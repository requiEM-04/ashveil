// Feuer-Körper (Zauber, Explosionen, Lagerfeuer): Bildfolgen aus der Strömungs-Simulation (bilderbuch.js), je Körper ein Aufruf.
// Die Farbe kommt aus der Glut (dunkel → Körper → heiß → Kern), Ruß schluckt Licht und dunkelt den Hintergrund ab, dadurch
// liest sich das Feuer auch vor hellem Himmel. Weich an Boden und Figuren über die Szenentiefe. Vormultipliziert, HDR (Bloom).
// Dazu Paletten, Umgebungslicht und das kachelbare 3D-Rauschen für die anderen Bausteine. TSL-Knoten: WebGPU, Rückfall WebGL 2.
import * as T from 'drei';
import { bildFolge, glutHell, vormult, tafel, kameraHoch, clip, sichtTiefe, BLAETTER } from './bilderbuch.js?v=n0.118';

const { Fn, float, vec2, vec3, vec4, uniform, uv, attribute, varying, length, smoothstep, mix, clamp, max, min, exp, fract, sin, cos, normalize, cross, dot, abs, pow,
  cameraPosition, modelWorldMatrix, viewportDepthTexture, perspectiveDepthToViewZ, cameraNear, cameraFar } = T.TSL;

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
  feuer: ['#140301', '#5c1004', '#e23a08', '#ff8a24', '#ffd27a'],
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
// fünfte Farbe: der heißeste Kern; fehlt sie, wird sie aus der vierten aufgehellt
const fuenf = f => (f.length > 4 ? f.slice(0, 5) : [...f, '#' + new T.Color(f[3]).lerp(new T.Color(1, 1, 1), 0.45).getHexString()]);
export function paletteU(name) {
  if (!PAL_U[name]) PAL_U[name] = fuenf(FEUER_PALETTEN[name] || FEUER_PALETTEN.feuer).map(h => uniform(new T.Color(h)));
  return PAL_U[name];
}
export function paletteSetzen(name, farben) {
  FEUER_PALETTEN[name] = farben.slice();
  const U = paletteU(name); fuenf(farben).forEach((h, i) => U[i].value.set(h));
}
// Umgebungslicht für den Rauch (Tag 1, Nacht dunkel): Rauch wird nur von der Glut selbst angeleuchtet
export const UMGEBUNG = uniform(1);

// ---------- Feuer-Körper ----------
// art: 'ball' (fliegt nach −Z der Gruppe, Schweif dahinter; ohne Schweif züngelt sie nach oben), 'flamme' (Fuß unten),
//      'ring' (Flammen im Kreis), 'strahl' (faucht laenge = schweif m nach +Z der Gruppe, radius = halbe Dicke am Ende), 'explosion' (Fuß am Boden; luft: true = frei in der Luft, ohne flachen Boden)
// Je Körper mehrere Tafeln in einem Aufruf; lage je Tafel: x, z (Anteil am Radius) bzw. Winkel, Größe, Zeitversatz; art2: 1 = Glutkern
const TAFELN = {
  ball: [[0, 0, 1, 0, 0], [0, 0, 1, 0, 1]],
  flamme: [[0, 0, 1, 0, 0], [0.42, -0.25, 0.72, 0.37, 0], [-0.4, -0.18, 0.8, 0.71, 0], [0, 0, 1, 0, 1]],
  explosion: [[0, 0, 1, 0, 0], [0, 0, 1, 0, 1]],
  ring: Array.from({ length: 54 }, (_, i) => [(i + 0.6 * ((i * 0.733) % 1)) / 54 * Math.PI * 2, 0, 0.55 + 0.7 * ((i * 0.618) % 1), (i * 0.377) % 1, 0]),
  strahl: [[0, 0, 1, 0, 0], [0, 0, 0.8, 0.45, 0], [0, 0, 1, 0, 1]],
};
const GEO = {};
function geometrie(art) {
  if (GEO[art]) return GEO[art];
  const L = TAFELN[art], e = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry();
  g.index = e.index; g.setAttribute('position', e.attributes.position); g.setAttribute('uv', e.attributes.uv);
  g.setAttribute('lage', new T.InstancedBufferAttribute(new Float32Array(L.flatMap(l => l.slice(0, 4))), 4));
  g.setAttribute('kern', new T.InstancedBufferAttribute(new Float32Array(L.map(l => l[4])), 1));
  g.instanceCount = L.length;
  return (GEO[art] = g);
}

export function feuerMaterial(art, o = {}) {
  const U = {
    zeit: uniform(0), radius: uniform(o.radius ?? 0.3), hoehe: uniform(o.hoehe ?? 1), schweif: uniform(o.schweif ?? 0), breite: uniform(o.breite ?? 0.25),
    kraft: uniform(o.kraft ?? 1), rauch: uniform(o.rauch ?? 1), alter: uniform(0), deck: uniform(1), tempo: uniform(o.tempo ?? 1), saat: uniform(o.saat ?? Math.random() * 7),
  };
  const pal = paletteU(o.palette ?? 'feuer');
  const rauchFarbe = o.rauchFarbe?.isNode ? vec3(o.rauchFarbe) : LIN(o.rauchFarbe ?? '#2a2622');   // Hex oder Uniform (Element)
  const lage = attribute('lage', 'vec4'), kern = attribute('kern', 'float');
  const folge = art === 'strahl' ? 'strahl' : art === 'ball' ? 'komet' : art === 'explosion' ? (o.luft ? 'luft' : 'explosion') : 'flamme';
  const D = BLAETTER[folge], n = D.sp * D.ze;
  const w = fract(U.saat.mul(3.17).add(lage.w.mul(5.3)));                  // Zufall je Tafel
  const spiegel = w.greaterThan(0.5).select(float(-1), float(1));

  // Lage der Tafel in der Welt
  const p = uv().sub(0.5);
  const welt = Fn(() => {
    const M = modelWorldMatrix, m0 = M.mul(vec4(0, 0, 0, 1)).xyz, R = U.radius, H = U.hoehe;
    const steil = normalize(mix(vec3(0, 1, 0), kameraHoch(), 0.45));
    if (art === 'ball') {
      // Achse: im Flug entlang der Bahn, in der Hand nach oben. Von hinten gesehen wird der Schweif zur runden Flammenkugel verkürzt
      const flug = smoothstep(0.08, 0.4, U.schweif), hinten = normalize(M.mul(vec4(0, 0, -1, 0)).xyz);
      const ax = normalize(mix(vec3(0, BALL_AUF, 0.001), hinten, flug)), zu = normalize(cameraPosition.sub(m0));
      const quer = ax.sub(zu.mul(dot(ax, zu))), s = length(quer).add(1e-3), laengs = quer.div(s), re = normalize(cross(laengs, zu));
      const dick = R.mul(mix(4.6, 5.8, flug)), lang = mix(dick.mul(0.8), R.mul(4.5).add(U.schweif.mul(1.5)).max(dick.mul(1.15)), s), anker = mix(0.36, 0.2, s);
      const q = vec2(p.x.add(0.5).sub(anker).mul(lang), p.y.mul(dick));    // Bild liegt: x = entlang der Achse
      const flamme = m0.add(laengs.mul(q.x)).add(re.mul(q.y)).add(zu.mul(R.mul(0.6)));
      const glanz = m0.add(kameraHoch().mul(p.y.mul(R.mul(6)))).add(normalize(cross(kameraHoch(), zu)).mul(p.x.mul(R.mul(6)))).add(zu.mul(R));
      return mix(flamme, glanz, kern);
    }
    if (art === 'strahl') {
      const ax = normalize(M.mul(vec4(0, 0, 1, 0)).xyz), mi = m0.add(ax.mul(U.schweif.mul(0.5))), zu = normalize(cameraPosition.sub(mi));
      const quer = ax.sub(zu.mul(dot(ax, zu))), s = length(quer).add(1e-3), re = normalize(cross(ax, zu));
      // von hinten gesehen schmaler am Anfang (Düse), am Ende voll: Trapez statt Rechteck
      const b = R.mul(mix(mix(1.1, 2.6, p.x.add(0.5)), 2.6, smoothstep(0.3, 0.8, s))).mul(lage.z);
      const fl = m0.add(ax.mul(p.x.add(0.5).mul(U.schweif))).add(re.mul(p.y.mul(spiegel).mul(b))).add(zu.mul(0.1));
      return mix(fl, m0.add(kameraHoch().mul(p.y.mul(R.mul(1.1)))).add(normalize(cross(kameraHoch(), zu)).mul(p.x.mul(R.mul(1.1)))).add(zu.mul(0.15)), kern);
    }
    if (art === 'explosion') {
      const S = R.mul(mix(4.1, 3.4, kern)), y = o.luft ? 0.0 : 0.46;
      const m = m0.add(vec3(0, 1, 0).mul(mix(S.mul(y), R.mul(0.55), kern)));
      return tafel(m, steil, vec2(p.x.mul(spiegel), p.y), vec2(S, S), R.mul(0.35));
    }
    const ring = art === 'ring';
    const r = ring ? R.add(lage.w.sub(0.5).mul(U.breite)) : R.mul(0.62);
    const ort = ring ? vec3(cos(lage.x.add(U.saat)).mul(r), 0, sin(lage.x.add(U.saat)).mul(r)) : vec3(lage.x.mul(r), 0, lage.y.mul(r));
    const hoch = H.mul(1.42).mul(lage.z);
    const br = ring ? max(hoch.mul(0.55), R.mul(0.3)).min(hoch.mul(1.0)) : clamp(R.mul(4.6).mul(lage.z), hoch.mul(0.38), hoch.mul(0.95));
    const m = M.mul(vec4(ort, 1)).xyz;
    const fl = tafel(m.add(steil.mul(hoch.mul(0.46))), steil, vec2(p.x.mul(spiegel), p.y), vec2(br, hoch), ring ? float(0) : R.mul(0.5));
    if (ring) return fl;
    return mix(fl, tafel(m0.add(vec3(0, 1, 0).mul(H.mul(0.3))), kameraHoch(), p, vec2(H.mul(1.3).max(R.mul(3)), H.mul(1.3)), R.mul(0.5)), kern);
  })();
  const vTiefe = varying(sichtTiefe(welt)), vKern = varying(kern), vPhase = varying(lage.w);

  const m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true }));
  m.vertexNode = clip(welt);
  m.colorNode = Fn(() => {
    const q = uv(), kraft = U.kraft;
    const bild = art === 'explosion' ? U.alter.mul(n - 1) : U.zeit.mul(U.tempo).mul(24).add(vPhase.mul(n)).add(U.saat.mul(11.3));
    const s = bildFolge(folge, q, bild);
    // Ruß nur so viel wie verlangt (rauch 0: reine Flamme), die heißen Stellen decken trotzdem
    const heiss = clamp(s.y.mul(1.8), 0, 1), russ = clamp(U.rauch, 0, 1.6);
    const a = min(s.x, heiss.mul(s.x).add(s.x.mul(float(1).sub(heiss)).mul(russ)));
    const anteil = a.div(max(s.x, 1e-3));
    const glut = glutHell(s.y, pal, kraft);
    const rauch = rauchFarbe.mul(UMGEBUNG).mul(s.z.mul(2.4).add(s.x.mul(0.25))).add(vec3(pal[2]).mul(s.w).mul(0.16).mul(kraft)).mul(anteil);
    // Kern: weiches, helles Leuchten ohne Kante (nur Licht, deckt nichts)
    const r = length(q.sub(0.5)).mul(2), hof = exp(r.mul(r).mul(-7)).sub(0.0009).max(0);
    const kernSt = art === 'explosion' ? exp(U.alter.mul(-9)).mul(1.5) : art === 'ball' ? float(0.3) : art === 'strahl' ? float(0.5) : float(0.1).add(sin(U.zeit.mul(9).add(U.saat)).mul(0.015)).add(sin(U.zeit.mul(23.7)).mul(0.01));
    const licht = vec3(pal[2]).add(vec3(pal[3]).mul(pow(hof, 3).mul(1.6))).mul(hof).mul(kernSt).mul(kraft);
    const c = mix(glut.add(rauch), licht, vKern), d = mix(a, float(0), vKern);
    // weich an Boden und Figuren, dicht vor der Kamera ausgeblendet
    const abst = o.tiefe === false ? float(1) : smoothstep(0, max(U.radius.mul(0.7), 0.06).min(0.9), szeneTiefe().sub(vTiefe));
    const f = abst.mul(smoothstep(0.25, 0.9, vTiefe)).mul(U.deck);
    return vec4(c.mul(f), d.mul(f));
  })();
  m.depthTest = o.tiefe === false;
  return { material: m, U };
}

// Gruppe = Ursprung der Form (Kugelmitte bzw. Fuß); form() setzt die Maße in Metern
// In der Hand steigt die Flamme (1); Pesthauch ist schwer und fließt nach unten (-1)
export const BALL_AUF = uniform(1);
export function feuerKoerper(art, o = {}) {
  const { material, U } = feuerMaterial(art, o);
  const gruppe = new T.Group();
  const mesh = new T.Mesh(geometrie(art), material);
  mesh.frustumCulled = false; mesh.renderOrder = o.renderOrder ?? 20;
  gruppe.add(mesh);
  const K = { gruppe, mesh, U, art };
  K.form = (f = {}) => { for (const k of ['radius', 'hoehe', 'schweif', 'breite']) if (f[k] !== undefined) U[k].value = f[k]; };
  K.form(o);
  return K;
}
