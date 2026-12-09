// Realistisches Feuer als Volumen (Baustein für Zauber, Explosionen, Lagerfeuer; übernommen aus der Zauber-Ansicht).
// Jede Flamme ist ein Würfel, durch den pro Bildpunkt ein Strahl läuft. Die Dichte kommt aus kachelbarem 3D-Rauschen
// (einmal als Textur erzeugt), die Farbe aus der Temperatur wie bei glühendem Gas (dunkelrot → orange → gelb → weiß),
// Rauch schluckt Licht und dunkelt den Hintergrund ab. Dadurch liest sich das Feuer auch vor hellem Himmel.
// Ausgabe vormultipliziert (Rauch dunkelt, Glut leuchtet), eigene weiche Belichtung, damit es ohne Nachbearbeitung
// im Spiel (ACES, kein Bloom) gleich aussieht. TSL-Knoten: WebGPU, Rückfall WebGL 2.
import * as T from 'drei';

const { Fn, Loop, If, Break, float, vec2, vec3, vec4, uniform, texture3D, positionLocal, cameraPosition, modelWorldMatrixInverse,
  normalize, length, max, min, exp, mix, smoothstep, clamp, screenCoordinate, dot, pow, abs, fract, sin, select, sqrt, floor,
  viewportDepthTexture, perspectiveDepthToViewZ, cameraNear, cameraFar, modelViewMatrix } = T.TSL;

// ---------- kachelbares 3D-Rauschen (R: Perlin grob, G: Ballen (Worley), B: Perlin fein, A: Ballen fein) ----------
let RAUSCH = null;
export function rauschTextur(n = 64) {
  if (RAUSCH) return RAUSCH;
  let s = 1234567;
  const zufall = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const perm = new Uint16Array(512); { const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
  const G = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const perlin = (x, y, z, P) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    const u = fade(fx), v = fade(fy), w = fade(fz);
    const g = (i, j, k, dx, dy, dz) => { const h = perm[perm[perm[((X + i) % P + P) % P] + ((Y + j) % P + P) % P] + ((Z + k) % P + P) % P] % 12; const q = G[h]; return q[0] * dx + q[1] * dy + q[2] * dz; };
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(g(0, 0, 0, fx, fy, fz), g(1, 0, 0, fx - 1, fy, fz), u), l(g(0, 1, 0, fx, fy - 1, fz), g(1, 1, 0, fx - 1, fy - 1, fz), u), v),
      l(l(g(0, 0, 1, fx, fy, fz - 1), g(1, 0, 1, fx - 1, fy, fz - 1), u), l(g(0, 1, 1, fx, fy - 1, fz - 1), g(1, 1, 1, fx - 1, fy - 1, fz - 1), u), v), w);
  };
  const punkte = {};
  const zellen = C => punkte[C] ??= Float32Array.from({ length: C * C * C * 3 }, zufall);
  const worley = (x, y, z, C) => {
    const pk = zellen(C), X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let best = 9;
    for (let k = -1; k <= 1; k++) { const zk = ((Z + k) % C + C) % C;
      for (let j = -1; j <= 1; j++) { const yj = ((Y + j) % C + C) % C;
        for (let i = -1; i <= 1; i++) {
          const o = ((((X + i) % C + C) % C) + yj * C + zk * C * C) * 3;
          const dx = X + i + pk[o] - x, dy = Y + j + pk[o + 1] - y, dz = Z + k + pk[o + 2] - z, d = dx * dx + dy * dy + dz * dz;
          if (d < best) best = d;
        } } }
    return 1 - Math.min(1, Math.sqrt(best) * 1.15);
  };
  const d = new Uint8Array(n * n * n * 4);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, w = z / n, o = (x + y * n + z * n * n) * 4;
    let r = 0; for (const [P, a] of [[4, 0.55], [8, 0.3], [16, 0.15]]) r += a * perlin(u * P, v * P, w * P, P);
    let g = 0; for (const [C, a] of [[4, 0.62], [8, 0.27], [16, 0.11]]) g += a * worley(u * C, v * C, w * C, C);
    let b = 0; for (const [P, a] of [[8, 0.55], [16, 0.3], [32, 0.15]]) b += a * perlin(u * P, v * P, w * P, P);
    const a4 = worley(u * 12, v * 12, w * 12, 12);
    d[o] = Math.max(0, Math.min(255, (r * 0.9 + 0.5) * 255)); d[o + 1] = g * 255; d[o + 2] = Math.max(0, Math.min(255, (b * 0.9 + 0.5) * 255)); d[o + 3] = a4 * 255;
  }
  const t = new T.Data3DTexture(d, n, n, n);
  t.format = T.RGBAFormat; t.type = T.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return (RAUSCH = t);
}

// ---------- Farbe aus Temperatur ----------
// Paletten: [glut (kühl), körper, gelb, weiß] in linearem Licht; „irr“ = Irrlicht-/Schlundfeuer (grünlich-weiß)
const LIN = h => { const c = new T.Color(h); return vec3(c.r, c.g, c.b); };
export const FEUER_PALETTEN = {
  feuer: ['#5a0a02', '#ff4a0a', '#ffb43c', '#fff4dc'],
  irr: ['#03251c', '#14c79a', '#9dffe0', '#f2fffb'],
  hoelle: ['#2a0306', '#c4161e', '#ff7a2a', '#ffe7c0'],
  // schwarzes Feuer: Körper fast schwarz (schluckt Licht), nur die heißesten Stellen glühen karmesin, der Kern bleich grün
  schatten: ['#000000', '#1c0304', '#8c0f0c', '#f04a1e'],
  // schwarzes Feuer für Flammen am Körper: gleicher schwarzer Leib, Zungen glühen kräftiger
  schattenGlut: ['#000000', '#240405', '#a81410', '#ff5a26'],
};
// Paletten als Uniforms: ein Element tauscht seine Farben zur Laufzeit (paletteSetzen), ohne Shader neu zu bauen
const PAL_U = {};
// Szenen-Tiefe (Abstand zur Kamera) für alles, was weich an Boden und Figuren ausläuft (Feuer, Wasser). Nur EIN Knoten:
// jeder eigene viewportDepthTexture()-Knoten hat eine eigene Tiefen-Textur in voller Auflösung (mit Kantenglättung mehrfach
// abgetastet) und kopiert den Tiefenpuffer in jedem Bild noch einmal, wofür der Zeichengang jedes Mal unterbrochen wird.
// Auf „hoch“ brach das Bild damit ein. Gemeinsam: eine Kopie je Bild.
let TIEFE = null;
export const szeneTiefe = () => (TIEFE ??= perspectiveDepthToViewZ(viewportDepthTexture(), cameraNear, cameraFar).negate());
export function paletteU(name) {
  if (!PAL_U[name]) PAL_U[name] = (FEUER_PALETTEN[name] || FEUER_PALETTEN.feuer).map(h => uniform(new T.Color(h)));
  return PAL_U[name];
}
export function paletteSetzen(name, farben) {
  FEUER_PALETTEN[name] = farben.slice();
  const U = paletteU(name); farben.forEach((h, i) => U[i].value.set(h));
}
function glutFarbe(Tp, pal) {
  const p = paletteU(pal);
  let c = mix(p[0], p[1], smoothstep(0.0, 0.38, Tp));
  c = mix(c, p[2], smoothstep(0.38, 0.72, Tp));
  return mix(c, p[3], smoothstep(0.72, 1.05, Tp));
}

// Umgebungslicht für den Rauch (Tag 1, Nacht dunkel): Rauch wird nur von der Glut selbst angeleuchtet
export const UMGEBUNG = uniform(1);

// ---------- Volumen-Material ----------
// art: 'ball' (Kugel mit Schweif nach -Z), 'flamme' (Fuß unten, steigt nach +Y), 'wand' (Flammenwand entlang X, Fuß unten),
//      'explosion' (Feuerball, der wächst, steigt und zu Rauch wird)
export function feuerMaterial(art, o = {}) {
  const TEX = rauschTextur();
  const U = {
    zeit: uniform(0), groesse: uniform(new T.Vector3(1, 1, 1)), versatz: uniform(new T.Vector3()),
    radius: uniform(o.radius ?? 0.3), hoehe: uniform(o.hoehe ?? 1), schweif: uniform(o.schweif ?? 0),
    kraft: uniform(o.kraft ?? 1), rauch: uniform(o.rauch ?? 1), alter: uniform(0), deck: uniform(1),
    tempo: uniform(o.tempo ?? 1), saat: uniform(o.saat ?? Math.random() * 7), belichtung: uniform(o.belichtung ?? 1.0),
    dichte: uniform(o.dichte ?? 1), laenge: uniform(o.laenge ?? 1), offen: uniform(0), breite: uniform(o.breite ?? 0.25),
  };
  const N = o.schritte ?? 40;
  const rauschen = p => texture3D(TEX, p);

  // Feld: x = Feuer-Dichte, y = Temperatur, z = Rauch-Dichte (q in Weltmaß, Ursprung = Form-Mitte bzw. Fuß)
  const feld = (q, kamQ) => {
    const t = U.zeit, s = vec3(U.saat, U.saat.mul(1.7), U.saat.mul(0.6));
    if (art === 'ball') {
      const R = U.radius, L = U.schweif.add(1e-3);
      const zt = clamp(q.z.negate().div(L), 0, 1);
      const hinten = smoothstep(0.0, R.mul(0.8), q.z.negate());
      const d = mix(length(q), length(q.xy), hinten);
      const huelle = mix(R, R.mul(pow(float(1).sub(zt), 0.8)).add(R.mul(0.06)), hinten);
      const np = q.div(R.mul(2.2)).add(vec3(0, 0, t.mul(U.tempo).mul(1.6))).add(s);
      const n1 = rauschen(np.mul(0.55)).g, n2 = rauschen(np.mul(1.4).add(vec3(0.31, t.mul(0.35), 0))).r;
      const form = float(1).sub(d.div(huelle));
      const D = form.mul(1.35).add(n1.sub(0.55).mul(float(1.3).add(zt.mul(0.9)))).add(n2.sub(0.5).mul(0.7));
      const kern = float(1).sub(length(q).div(R)).max(0);
      const Tp = clamp(D.mul(0.95).mul(float(1).sub(zt.mul(0.85))).add(kern.mul(0.4)), 0, 1.15);
      const rauch = clamp(D.mul(1.3), 0, 1).mul(smoothstep(0.35, 0.95, zt)).mul(U.rauch);
      return vec3(smoothstep(0.0, 0.35, D).mul(float(1).sub(smoothstep(0.7, 1.0, zt))), Tp, rauch);
    }
    if (art === 'flamme' || art === 'wand' || art === 'ring') {
      const H = U.hoehe, W = art === 'ring' ? U.breite : U.radius;
      const h = q.y.div(H);
      // Wiegen: die obere Flamme weht leicht
      const weh = rauschen(vec3(U.saat, q.y.div(H).mul(0.35).sub(t.mul(0.32)), 0.5)).r.sub(0.5).mul(h).mul(W).mul(1.2);
      const qx = q.x.add(weh);
      const np = vec3(qx, q.y.sub(t.mul(U.tempo).mul(H).mul(1.15)), q.z).div(W.mul(2.4)).add(s);
      const n1 = rauschen(np.mul(vec3(0.37, 0.3, 0.45))).g, n2 = rauschen(np.mul(vec3(0.9, 0.75, 0.9)).add(vec3(0, t.mul(0.4), 0.17))).r;
      const n3 = rauschen(np.mul(vec3(2.1, 1.4, 2.1)).add(vec3(0.5, t.mul(0.9), 0))).b;
      const zunge = art === 'wand' ? rauschen(vec3(q.x.div(W.mul(3.0)).add(U.saat), t.mul(0.55), 0.3)).g
        : art === 'ring' ? rauschen(vec3(q.x.div(W.mul(3.0)).add(U.saat), t.mul(0.55), q.z.div(W.mul(3.0)))).g : float(0.6);
      const hz = h.div(float(0.45).add(zunge.mul(0.9)));
      const d = art === 'wand' ? abs(q.z) : art === 'ring' ? abs(length(q.xz).sub(U.radius).add(weh)) : length(vec2(qx, q.z));
      const huelle = W.mul(pow(clamp(float(1).sub(hz), 0, 1), 0.55)).mul(float(0.75).add(n1.mul(0.5)));
      const form = float(1).sub(d.div(huelle.add(1e-3)));
      const D = form.mul(1.25).add(n1.sub(0.5).mul(float(0.5).add(h.mul(1.5)))).add(n2.sub(0.5).mul(0.6)).add(n3.sub(0.5).mul(0.35)).sub(float(1).sub(smoothstep(0.0, 0.25, h)).mul(0.25).mul(n3));
      const unten = smoothstep(0.0, 0.06, h);
      const ende = art === 'wand' ? float(1).sub(smoothstep(U.laenge.mul(0.32), U.laenge.mul(0.48), abs(q.x))) : float(1);
      const feuer = smoothstep(0.0, 0.3, D).mul(unten).mul(float(1).sub(smoothstep(0.8, 1.02, hz))).mul(ende);
      const Tp = clamp(D.mul(0.95).mul(float(1.1).sub(hz.mul(0.85))).add(n3.sub(0.5).mul(0.2)), 0, 1.1);
      // Rauch steigt über der Flamme auf und wird breiter
      const rb = W.mul(float(0.55).add(clamp(h.sub(0.6), 0, 2).mul(0.9)));
      const rf = float(1).sub(d.div(rb)).add(n1.sub(0.62).mul(1.8)).add(n2.sub(0.5).mul(0.5));
      const rauch = clamp(rf.mul(1.6), 0, 1).mul(smoothstep(0.55, 1.0, h)).mul(float(1).sub(smoothstep(1.5, 2.1, h))).mul(U.rauch).mul(ende);
      return vec3(feuer, Tp, rauch);
    }
    if (art === 'korona') {
      const R = U.radius, d = length(q), dir = q.div(d.add(1e-4));
      const w = t.mul(U.tempo).mul(0.9);
      const cs = T.TSL.cos(w), sn = T.TSL.sin(w);
      const dr = vec3(dir.x.mul(cs).sub(dir.z.mul(sn)), dir.y, dir.x.mul(sn).add(dir.z.mul(cs)));
      const np = dr.mul(1.6).add(vec3(0, 0, d.div(R).mul(0.55).sub(t.mul(U.tempo).mul(0.9)))).add(s);
      const n1 = rauschen(np.mul(0.5)).g, n2 = rauschen(np.mul(1.3).add(vec3(0.4, t.mul(0.5), 0))).r;
      const aussen = d.sub(R).div(R.mul(0.9).mul(U.alter.mul(0.6).add(1)));
      const D = float(1).sub(aussen).mul(1.1).add(n1.sub(0.5).mul(1.6)).add(n2.sub(0.5).mul(0.6)).mul(smoothstep(R.mul(0.97), R.mul(1.04), d));
      // nur am Rand zur Kamera hin sichtbar (Korona wie bei einer Finsternis), vorne bleibt die Kugel schwarz
      const vorne = smoothstep(0.25, 0.75, dot(dir, normalize(kamQ)));
      const Tp = clamp(D.mul(0.72).add(float(1).sub(aussen).mul(0.25)), 0, 1.0);
      return vec3(smoothstep(0.0, 0.3, D).mul(float(1).sub(vorne)), Tp, float(0));
    }
    // explosion: Radius wächst, Mitte steigt, Hitze sinkt, Rauch nimmt zu
    const a = U.alter, R = U.radius;
    const p = q.sub(vec3(0, a.mul(R).mul(0.9), 0));
    const np = p.div(R.mul(1.7)).add(vec3(0, a.mul(-0.9), 0)).add(s);
    const n1 = rauschen(np.mul(0.6)).g, n2 = rauschen(np.mul(1.5).add(vec3(0.2, t.mul(0.3), 0))).r, n3 = rauschen(np.mul(0.35).add(0.5)).a;
    const form = float(1).sub(length(p).div(R));
    const D = form.mul(1.6).add(n1.sub(0.5).mul(1.1)).add(n2.sub(0.5).mul(0.55)).sub(a.mul(a).mul(0.9).mul(n3.add(0.4)));
    const kern = clamp(float(1).sub(length(p).div(R.mul(0.75))), 0, 1);
    const kuehl = exp(a.mul(-3.2));
    const Tp = clamp(D.mul(1.2).add(kern.mul(0.6)).mul(kuehl).add(n1.sub(0.5).mul(0.2)), 0, 1.25);
    const feuer = clamp(D.mul(2.2), 0, 1).mul(smoothstep(0.05, 0.3, Tp));
    const rauch = clamp(D.mul(1.4), 0, 1).mul(smoothstep(0.05, 0.45, a).mul(0.9).add(0.1)).mul(U.rauch);
    return vec3(feuer, Tp, rauch);
  };

  // Rückseiten zeichnen (geht auch, wenn die Kamera im Würfel steht); verdeckt wird über die Szenentiefe im Strahl
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: o.tiefe === false ? T.FrontSide : T.BackSide, depthTest: o.tiefe === false, fog: false });
  m.toneMapped = false;
  m.blending = T.CustomBlending;
  m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
  m.blendEquationAlpha = T.AddEquation; m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
  const pal = o.palette ?? 'feuer';
  const rauchFarbe = o.rauchFarbe?.isNode ? o.rauchFarbe : LIN(o.rauchFarbe ?? '#2a2622');   // Hex oder Uniform (Element)

  m.colorNode = Fn(() => {
    const ro = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
    const rd = normalize(positionLocal.sub(ro));
    const inv = vec3(1).div(rd);
    const t0 = vec3(-0.5).sub(ro).mul(inv), t1 = vec3(0.5).sub(ro).mul(inv);
    const tn = min(t0, t1), tf = max(t0, t1);
    const tN = max(max(tn.x, tn.y), max(tn.z, 0.0));
    let tF = min(min(tf.x, tf.y), tf.z);
    if (o.tiefe !== false) {
      // Szene (Boden, Figuren) begrenzt den Strahl, sonst scheint Feuer hinter dem Helden durch ihn hindurch
      const szZ = szeneTiefe();
      const B = modelViewMatrix.mul(vec4(rd, 0)).z.negate();
      tF = min(tF, szZ.div(max(B, 1e-5)));
    }
    const tEnde = tF.toVar(), kugelTreffer = float(0).toVar(), riss = float(0).toVar();
    if (art === 'korona') {
      const roq = ro.mul(U.groesse).add(U.versatz), rdq = rd.mul(U.groesse);
      const a = dot(rdq, rdq), b = dot(roq, rdq).mul(2), c = dot(roq, roq).sub(U.radius.mul(U.radius));
      const disk = b.mul(b).sub(a.mul(c).mul(4));
      If(disk.greaterThan(0), () => {
        const ts = b.negate().sub(T.TSL.sqrt(disk)).div(a.mul(2));
        If(ts.greaterThan(tN), () => {
          tEnde.assign(min(tF, ts)); kugelTreffer.assign(1);
          // Riss wie ein Auge: senkrechte Linse zur Kamera hin, öffnet sich mit U.offen
          const hp = roq.add(rdq.mul(ts));
          const v = normalize(roq), oy = normalize(vec3(0, 1, 0).sub(v.mul(v.y))), ox = T.TSL.cross(oy, v);
          const sx = dot(hp, ox).div(U.radius), sy = dot(hp, oy).div(U.radius);
          const breite = U.offen.mul(0.2).mul(clamp(float(1).sub(sy.mul(sy).mul(1.15)), 0, 1));
          riss.assign(clamp(float(1).sub(abs(sx).div(breite.add(1e-4))), 0, 1));
        });
      });
    }
    if (art === 'ring') {
      const roq = ro.mul(U.groesse).add(U.versatz), rdq = rd.mul(U.groesse);
      const Ro = U.radius.add(U.breite.mul(1.5)), Ri = max(U.radius.sub(U.breite.mul(1.5)), 0.0);
      const a = max(rdq.x.mul(rdq.x).add(rdq.z.mul(rdq.z)), 1e-6), b = roq.x.mul(rdq.x).add(roq.z.mul(rdq.z)).mul(2);
      const c0 = roq.x.mul(roq.x).add(roq.z.mul(roq.z));
      const dO = b.mul(b).sub(a.mul(c0.sub(Ro.mul(Ro))).mul(4)), dI = b.mul(b).sub(a.mul(c0.sub(Ri.mul(Ri))).mul(4));
      const sO = sqrt(max(dO, 0)), sI = sqrt(max(dI, 0));
      const tO0 = b.negate().sub(sO).div(a.mul(2)), tO1 = b.negate().add(sO).div(a.mul(2));
      const tI0 = b.negate().sub(sI).div(a.mul(2)), tI1 = b.negate().add(sI).div(a.mul(2));
      const hatO = dO.greaterThan(0), hatI = dI.greaterThan(0).and(Ri.greaterThan(0.02));
      const a0 = max(tN, tO0), a1 = select(hatO, min(tF, select(hatI, tI0, tO1)), a0);
      const b0 = max(tN, tI1), b1 = select(hatI.and(hatO), min(tF, tO1), b0);
      const H2 = N / 2;
      const zufR = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453));
      const durchR = float(1).toVar(), farbeR = vec3(0).toVar();
      Loop(N, ({ i }) => {
        const fi = float(i), inA = fi.lessThan(H2);
        const s0 = select(inA, a0, b0), s1 = select(inA, a1, b1), k = select(inA, fi, fi.sub(H2));
        const len = max(s1.sub(s0), 0);
        If(len.greaterThan(1e-4), () => {
          const tt = s0.add(len.mul(k.add(zufR)).div(H2));
          const q = ro.add(rd.mul(tt)).mul(U.groesse).add(U.versatz);
          const sw = len.div(H2).mul(length(rdq)).div(U.breite).mul(U.dichte);
          const f = feld(q, roq);
          const fe = f.x, Tp = f.y, ra = f.z;
          If(fe.add(ra).greaterThan(0.002), () => {
            const glanz = pow(Tp, 2.6).mul(U.kraft).mul(2.6);
            const em = glutFarbe(Tp, pal).mul(glanz).mul(fe);
            const rc = mix(rauchFarbe.mul(UMGEBUNG), glutFarbe(0.3, pal).mul(0.5), smoothstep(0.45, 0.9, Tp).mul(fe));
            const tr = exp(fe.mul(2.2).add(ra.mul(2.4)).mul(sw).negate());
            farbeR.addAssign(durchR.mul(em.add(rc.mul(ra).mul(0.9))).mul(sw));
            durchR.mulAssign(tr);
          });
        });
        If(durchR.lessThan(0.01), () => { Break(); });
      });
      return vec4(float(1).sub(exp(farbeR.mul(U.belichtung).negate())).mul(U.deck), float(1).sub(durchR).mul(U.deck));
    }
    const dt = max(tEnde.sub(tN), 0).div(N);
    const zuf = fract(sin(dot(screenCoordinate.xy, vec2(12.9898, 78.233))).mul(43758.5453));
    const pos = ro.add(rd.mul(tN.add(dt.mul(zuf)))).toVar();
    const schrittW = dt.mul(length(rd.mul(U.groesse))).div(U.radius).mul(U.dichte);   // Schritt in Radien (maßstabsfrei)
    const durch = float(1).toVar(), farbe = vec3(0).toVar();
    Loop(N, () => {
      const q = pos.mul(U.groesse).add(U.versatz);
      const f = feld(q, ro.mul(U.groesse).add(U.versatz));
      const fe = f.x, Tp = f.y, ra = f.z;
      If(fe.add(ra).greaterThan(0.002), () => {
        const glanz = pow(Tp, 2.6).mul(U.kraft).mul(2.6);
        const em = glutFarbe(Tp, pal).mul(glanz).mul(fe);
        // Rauch: dunkel, nahe der Glut von innen angeleuchtet
        const rc = mix(rauchFarbe.mul(pos.y.add(0.5).mul(0.9).add(0.6)).mul(UMGEBUNG), glutFarbe(0.3, pal).mul(0.5), smoothstep(0.45, 0.9, Tp).mul(fe));
        const sig = fe.mul(2.2).add(ra.mul(2.4));
        const tr = exp(sig.mul(schrittW).negate());
        farbe.addAssign(durch.mul(em.add(rc.mul(ra).mul(0.9))).mul(schrittW));
        durch.mulAssign(tr);
      });
      If(durch.lessThan(0.01), () => { Break(); });
      pos.addAssign(rd.mul(dt));
    });
    if (art === 'korona') {
      // dahinter die schwarze Kugel (deckt ganz ab), im Riss grünes Höllenlicht
      const rl = glutFarbe(riss.mul(1.1), 'irr').mul(pow(riss, 0.7).mul(4.0));
      farbe.addAssign(durch.mul(rl).mul(kugelTreffer));
      durch.mulAssign(float(1).sub(kugelTreffer));
    }
    const a = float(1).sub(durch).mul(U.deck);
    // weiche Belichtung: Glut wird hell, aber nicht hart weiß abgeschnitten (vormultipliziert)
    const c = float(1).sub(exp(farbe.mul(U.belichtung).negate())).mul(U.deck);
    if (o.toon) {
      // gezeichnet: Helligkeit in 4 harte Stufen, harte Kante mit dunklem Rand (flache Farben wie im Zeichentrick)
      const L = dot(c, vec3(0.3, 0.55, 0.15)).div(max(a, 1e-3));
      const st = clamp(floor(L.mul(4.2)).div(3.0), 0, 1);
      const flach = select(L.lessThan(0.07), LIN(o.toonRauch ?? '#4a4038'), glutFarbe(st.mul(0.62).add(0.3), pal).mul(1.15));
      const voll = smoothstep(0.62, 0.65, a), rand = smoothstep(0.5, 0.53, a).mul(float(1).sub(voll));
      const dunkelRand = LIN(o.toonRand ?? '#1a0a06');
      return vec4(flach.mul(voll).add(dunkelRand.mul(rand)), max(voll, rand).mul(U.deck));
    }
    return vec4(c, a);
  })();
  return { material: m, U };
}

// ---------- fertige Feuer-Körper ----------
const BOX = new T.BoxGeometry(1, 1, 1);
// Gruppe = Ursprung der Form (Kugelmitte bzw. Fuß), darin der Würfel passend versetzt und gestreckt
export function feuerKoerper(art, o = {}) {
  const { material, U } = feuerMaterial(art, o);
  const gruppe = new T.Group();
  const mesh = new T.Mesh(BOX, material);
  mesh.frustumCulled = false; mesh.renderOrder = o.renderOrder ?? 20;
  gruppe.add(mesh);
  const K = { gruppe, mesh, U, art };
  // Würfel an die Form anpassen (in Weltmaß)
  K.form = (f = {}) => {
    if (f.radius !== undefined) U.radius.value = f.radius;
    if (f.hoehe !== undefined) U.hoehe.value = f.hoehe;
    if (f.schweif !== undefined) U.schweif.value = f.schweif;
    if (f.breite !== undefined) U.breite.value = f.breite;
    const R = U.radius.value, H = U.hoehe.value, L = U.schweif.value;
    let gx, gy, gz, vx = 0, vy = 0, vz = 0;
    if (art === 'ball') { gx = gy = R * 2.5; gz = R * 2.5 + L; vz = -L / 2; }
    else if (art === 'flamme') { gx = gz = R * 2.8; gy = H * 2.15; vy = H * 1.075; }
    else if (art === 'wand') { gx = f.laenge ?? K.laenge ?? 1; K.laenge = gx; U.laenge.value = gx; gz = R * 2.8; gy = H * 2.1; vy = H * 1.05; }
    else if (art === 'ring') { const W = U.breite.value; gx = gz = 2 * (R + W * 1.6); gy = H * 2.1; vy = H * 1.05; }
    else if (art === 'korona') { gx = gy = gz = R * (2.2 + 1.9 * (1 + U.alter.value * 0.6)); }
    else { const a = U.alter.value; gx = gz = R * 2.6; gy = R * 2.6 + a * R * 1.8; vy = a * R * 0.9; }
    mesh.scale.set(gx, gy, gz); mesh.position.set(vx, vy, vz);
    U.groesse.value.set(gx, gy, gz); U.versatz.value.set(vx, vy, vz);
  };
  K.form(o);
  return K;
}
