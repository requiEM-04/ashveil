// Gestalten der Elemente: jedes Element nimmt einen eigenen Körper an, statt dieselbe Kugel in anderer Farbe zu werfen.
//   rabe     Schwarzes Feuer: Vogel aus brennender Asche. Federn glühen an den Spitzen und verbrennen wie Papier zur Wurzel hin
//   glas     Dunkle Blitze: Scherbe. Ein Blitz aus Scherben bleibt in der Luft stehen und zerspringt
//   blatt    Pesthauch: Blütenblatt der Aasblume mit Zähnen am Rand (öffnen, zuschnappen), pilz: drei Pilze mit glimmenden Lamellen
//   wal      Schwarzwasser: Buckelwal aus schwarzem Wasser, himmel: Meer, das kopfüber in der Luft hängt
//   herz     Blut: Herz mit Gefäßen, zieht sich im Schlag zusammen
// Die Grabeserde baut ihre Kathedrale aus Fels (erde.js, Vorrat gotik), hier nur das glühende Glas der Fenster.
// Alles feste, deckende Körper in einem Aufruf je Art: am Handy billiger als Rauch und Feuer-Volumen. Formen selbst gerechnet
// (Werkzeug: ueberarbeitung-56/effekte/werkzeug/sim/gestalten.py) oder hier gebaut. Shader entstehen beim Laden.
// Wer die Körper bewegt, steht in ideen.js.
import * as T from 'drei';
import { UMGEBUNG, rauschTextur } from './feuer.js?v=n0.130';
import { zuf } from './teilchen.js?v=n0.130';
import { JETZT, elementFarbe } from './elementfarben.js?v=n0.130';
import { felsForm } from './erde.js?v=n0.130';
import { WASSER, oberflaeche, wasserStoff, wasserMisch, wasserWerte } from './wasser.js?v=n0.130';
import { vormult } from './bilderbuch.js?v=n0.130';
const { Fn, uniform, float, vec2, vec3, vec4, uv, texture3D, attribute, varying, select, normalize, cross, dot, pow, max, min, mix, smoothstep, clamp, length, abs, floor, sin, exp, sqrt, positionGeometry, normalGeometry, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, frontFacing, Discard } = T.TSL;

const cos = x => sin(x.add(1.5708)), TAG = clamp(UMGEBUNG.sub(0.3).div(0.7), 0, 1), HELL = mix(float(0.3), float(1.05), TAG);
const drehen = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
const step = (a, x) => smoothstep(a, a + 0.001, x);
export const ZEIT = uniform(0);   // Held-Zeit, läuft auch im Einfrieren

// ---------- Vorrat gleicher Körper ----------
// Je Körper s: p, q (Quaternion), g (Größe je Achse), leucht, d (vier freie Werte für den Stoff), t, leben, held (läuft im Einfrieren weiter),
// warte, form, tu(s, dt) je Bild (false = weg)
export class Schar {
  constructor(szene, formen, stoff, n, { ordnung = 0 } = {}) {
    this.n = n; this.liste = [];
    this.netze = formen.map(f => {
      const g = new T.InstancedBufferGeometry(), A = {}; g.index = f.index; for (const k in f.attributes) g.setAttribute(k, f.attributes[k]);
      for (const k of ['ort', 'dreh', 'mass', 'dat']) { A[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(k, A[k]); }
      g.instanceCount = 0; g.boundingSphere = new T.Sphere(new T.Vector3(), 2);
      const mesh = new T.Mesh(g, stoff); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = ordnung; szene.add(mesh); return { mesh, g, A, i: 0 };
    });
  }
  get frei() { return this.n - this.liste.length; }
  // voll: der neue Körper entfällt (null), damit kein stehender verschwindet
  neu(o) {
    if (this.liste.length >= this.n) return null;
    const g = o.g ?? 1, s = { nr: JETZT.nr, q: new T.Quaternion(), leucht: 1, leben: 1, held: false, form: 0, tu: null, saat: zuf() * 9, ...o, p: (o.p ?? new T.Vector3()).clone(), g: typeof g === 'number' ? new T.Vector3(g, g, g) : g.clone(), d: o.d ? [...o.d] : [0, 0, 0, 0], t: -(o.warte ?? 0) };
    if (o.q) s.q = o.q.clone(); this.merken?.(s); this.liste.push(s); return s;
  }
  schritt(welt, held) {
    if (!this.liste.length && !this.an) return;
    this.liste = this.liste.filter(s => { const dt = s.held ? held : welt; s.t += dt; if (s.weg || s.t > s.leben) return false; return s.t < 0 || !s.tu || (this.ruf ? this.ruf(s, dt) : s.tu(s, dt)) !== false; });
    for (const N of this.netze) N.i = 0;
    for (const s of this.liste) {
      if (s.t < 0) continue; const N = this.netze[s.form], i = N.i++;
      N.A.ort.setXYZW(i, s.p.x, s.p.y, s.p.z, s.saat + 16 * s.nr); N.A.dreh.setXYZW(i, s.q.x, s.q.y, s.q.z, s.q.w); N.A.mass.setXYZW(i, s.g.x, s.g.y, s.g.z, s.leucht); N.A.dat.setXYZW(i, s.d[0], s.d[1], s.d[2], s.d[3]);
    }
    this.an = false; for (const N of this.netze) { N.g.instanceCount = N.i; N.mesh.visible = N.i > 0; this.an ||= N.i > 0; if (N.i) for (const k in N.A) N.A[k].needsUpdate = true; }
  }
  leeren() { this.liste = []; this.an = true; this.schritt(0, 0); }
}
// gemeinsame Teile der Stoffe
const teile = () => {
  const ort = attribute('ort', 'vec4'), dreh = attribute('dreh', 'vec4'), mass = attribute('mass', 'vec4'), dat = attribute('dat', 'vec4'), nr = floor(ort.w.div(16));
  return { ort, dreh, mass, dat, nr, saat: varying(ort.w.sub(nr.mul(16))), d: varying(dat), leucht: varying(mass.w) };
};
// form: Ort im Körper, normale: dazu; setzt Eckpunkt und gibt Ort und Normale in der Welt zurück
const stellen = (m, K, form, normale) => {
  const welt = drehen(K.dreh, form.mul(K.mass.xyz)).add(K.ort.xyz), wp = varying(welt), wn = varying(drehen(K.dreh, normale.div(K.mass.xyz)));
  m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(welt, 1)); return { wp, wn };
};
const deckend = (o = {}) => new T.MeshBasicNodeMaterial({ side: T.FrontSide, fog: false, ...o });
// weiches Umgebungslicht und eine Lichtrichtung (Mond oder Sonne) für die unbeleuchteten Stoffe
const licht = N => dot(N, WASSER.lichtDir).mul(0.5).add(0.5).mul(0.8).add(N.y.mul(0.12).add(0.2)).mul(HELL);

// ---------- Rabe ----------
// Spannweite 2 (je Flügel 1), Schnabel +Z, Rücken +Y. fed: Lage entlang der Feder 0..1, Kennzahl, quer −1..1; fl: Seite, Lage am Flügel 0..1
function rabenForm() {
  const P = [], N = [], F = [], G = [], tri = (a, b, c, n, f, g) => { [a, b, c].forEach((x, i) => { P.push(...x); N.push(...(n[i].length ? n[i] : n)); F.push(...f[i]); G.push(...g[i]); }); };
  const kreuz = (a, b, c) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]); const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); };
  // Leib: Ringe von der Schnabelspitze zum Schwanz
  const R = [[0.47, -0.02, 0.003], [0.36, 0.0, 0.026], [0.33, 0.012, 0.055], [0.25, 0.02, 0.068], [0.16, 0.0, 0.07], [0.02, -0.015, 0.1], [-0.16, -0.01, 0.082], [-0.32, 0.01, 0.03]], M = 7;
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < M; j++) {
    const p = (k, l) => { const w = l / M * 6.2832, [z, y, r] = R[k]; return [Math.sin(w) * r, y + Math.cos(w) * r * 0.92, z]; }, n = (k, l) => { const w = l / M * 6.2832; return [Math.sin(w), Math.cos(w), 0]; };
    const a = p(i, j), b = p(i, j + 1), c = p(i + 1, j), d = p(i + 1, j + 1), f = [[0.05 + 0.04 * i, 0, 0], [0.05 + 0.04 * i, 0, 0], [0.09 + 0.04 * i, 0, 0]], g = [[0, 0], [0, 0], [0, 0]];
    tri(a, c, b, [n(i, j), n(i + 1, j), n(i, j + 1)], f, g); tri(b, c, d, [n(i, j + 1), n(i + 1, j), n(i + 1, j + 1)], f, g);
  }
  // Feder: von b in Richtung r, Länge l, Breite w, Fläche leicht gekippt; anteil: Lage am Flügel an der Wurzel und an der Spitze
  let nr = 0;
  const feder = (b, r, l, w, hoch, s, a0, a1) => {
    nr++; const lr = Math.hypot(...r), d = r.map(x => x / lr), q = [d[2], hoch * 0.35, -d[0]], lq = Math.hypot(...q), Q = q.map(x => x / lq), S = [[0, 0.55], [0.3, 0.95], [0.68, 1], [0.9, 0.62], [1, 0.08]];
    const pk = (i, k) => { const [v, br] = S[i]; return b.map((x, j) => x + d[j] * l * v + Q[j] * k * w * br * 0.5 + (j === 1 ? -0.03 * l * v * v * 4 * hoch : 0)); };
    for (let i = 0; i < S.length - 1; i++) {
      const A = pk(i, -1), B = pk(i, 1), C = pk(i + 1, -1), D = pk(i + 1, 1), n = kreuz(A, C, B), nn = n[1] < 0 ? n.map(x => -x) : n, f = (k, x) => [S[k][0], nr, x], g = k => [s, a0 + (a1 - a0) * S[k][0]];
      tri(A, C, B, nn, [f(i, -1), f(i + 1, -1), f(i, 1)], [g(i), g(i + 1), g(i)]); tri(B, C, D, nn, [f(i, 1), f(i + 1, -1), f(i + 1, 1)], [g(i), g(i + 1), g(i + 1)]);
    }
  };
  for (const s of [-1, 1]) {
    const O = [0.06, 0.03, 0.14], H = [0.42, 0.035, 0.21], E = [0.58, 0.03, 0.13], x = (a, b, u) => a.map((v, i) => (v + (b[i] - v) * u) * (i === 0 ? s : 1));
    for (let i = 0; i < 7; i++) { const u = i / 6, w = 0.12 + 1.15 * (1 - u), l = 0.36 + 0.2 * Math.sin((0.35 + 0.65 * u) * 2.2); feder(x(H, E, u), [s * Math.cos(w), 0, -Math.sin(w)], l, 0.092, 1 - i * 0.02, s, 0.42 + 0.16 * u, Math.min(1, 0.5 + 0.16 * u + l * Math.cos(w))); }   // Handschwingen: gefingert
    for (let i = 0; i < 7; i++) { const u = i / 6.5; feder(x(O, H, u), [s * 0.16 * u, 0, -1], 0.27 + 0.1 * u, 0.1, 0.9 + i * 0.02, s, 0.06 + 0.36 * u, 0.08 + 0.4 * u); }   // Armschwingen
    // Arm und Deckfedern: geschlossenes Band an der Vorderkante
    const B = [[O, 0.12, 0.05], [x(O, H, 0.5).map((v, i) => (i ? v : v * s)), 0.13, 0.24], [H, 0.13, 0.42], [E, 0.1, 0.58], [[0.72, 0.026, 0.05], 0.03, 0.72]];
    for (let i = 0; i < 4; i++) {
      const [p0, b0, a0] = B[i], [p1, b1, a1] = B[i + 1], v = (p, dz, dy) => [p[0] * s, p[1] + dy, p[2] + dz], A = v(p0, 0.035, 0), C = v(p1, 0.025, 0), D = v(p0, -b0, 0.012), E2 = v(p1, -b1, 0.012), f = [0.02, 50 + i, 0], h = [0.5, 50 + i, 0];
      tri(A, C, D, [0, 1, 0.2], [f, f, h], [[s, a0], [s, a1], [s, a0]]); tri(C, E2, D, [0, 1, 0], [f, h, h], [[s, a1], [s, a1], [s, a0]]);
    }
  }
  for (let i = 0; i < 5; i++) { const w = (i - 2) * 0.17; feder([Math.sin(w) * 0.03, 0.01 + 0.004 * Math.abs(i - 2), -0.24], [Math.sin(w), 0, -Math.cos(w)], 0.36 - 0.025 * Math.abs(i - 2), 0.085, 0.5, 0, 0, 0); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('fed', new T.Float32BufferAttribute(F, 3)); g.setAttribute('fl', new T.Float32BufferAttribute(G, 2)); return g;
}
// d: verbrannt 0..1 (0,12 = Spitzen glühen), Flügelschlag (Winkel in rad), Nachlauf der Spitze (rad), angelegt 0..1
function rabenStoff() {
  const m = deckend({ side: T.DoubleSide }), K = teile(), fed = attribute('fed', 'vec3'), fl = attribute('fl', 'vec2'), P = positionGeometry, a = fl.y, TEX = rauschTextur();
  // Flügel: Schlag um die Schulter, die Spitze läuft nach; angelegt schwenkt er nach hinten
  const w = K.dat.y.add(K.dat.z.mul(a).mul(a)), zur = K.dat.w.mul(a.mul(0.5).add(0.75)), x0 = P.x.sub(fl.x.mul(0.06)), z0 = P.z.sub(0.14), c = cos(zur), s = sin(zur).mul(fl.x);
  const xf = x0.mul(c).add(z0.mul(s).mul(fl.x).mul(fl.x)), zf = z0.mul(c).sub(x0.mul(s)), fluegel = vec3(xf.mul(cos(w)).add(fl.x.mul(0.06)), P.y.add(abs(xf).mul(sin(w))), zf.add(0.14)), an = abs(fl.x);
  const form = mix(P, fluegel, an), nor = mix(normalGeometry, normalize(vec3(fl.x.mul(sin(w)).negate(), cos(w), 0).add(normalGeometry.mul(0.35))), an);
  const { wp, wn } = stellen(m, K, form, nor), f = varying(fed), leib = varying(P), p1 = elementFarbe(K.nr, 'p1').xyz, p2 = elementFarbe(K.nr, 'p2').xyz, p3 = elementFarbe(K.nr, 'p3').xyz, p4 = elementFarbe(K.nr, 'p4').xyz;
  m.colorNode = Fn(() => {
    const n = texture3D(TEX, mix(leib.mul(1.7).add(K.saat), vec3(f.x.mul(0.55).sub(ZEIT.mul(0.5)), f.y.mul(0.137).add(f.z.mul(0.09)), K.saat.mul(0.31).add(ZEIT.mul(0.11))), step(0.5, f.y))).toVar();
    // Brandkante wandert von der Spitze zur Wurzel, dahinter ist nichts mehr
    const rand = float(1.12).sub(K.d.x.mul(1.25)).add(n.r.sub(0.5).mul(mix(float(1.1), float(0.42), step(0.5, f.y)))).toVar(), ab = rand.sub(f.x).toVar();
    Discard(ab.lessThan(0));
    const N = normalize(wn), NN = select(frontFacing, N, N.negate()), V = normalize(cameraPosition.sub(wp));
    const glut = exp(ab.mul(-9)).add(smoothstep(0.62, 0.8, n.g.mul(0.6).add(n.r.mul(0.4))).mul(smoothstep(0.02, 0.4, f.x)).mul(0.5)).mul(K.leucht).toVar();
    const feuer = mix(mix(p2.mul(0.8), p3, smoothstep(0.1, 0.5, glut)), p4, smoothstep(0.65, 1.25, glut)).mul(glut).mul(2.6);
    const kiel = smoothstep(0.16, 0.0, abs(f.z)).mul(step(0.5, f.y)), glanz = pow(max(dot(normalize(WASSER.lichtDir.add(V)), NN), 0), 18).mul(0.35).add(pow(float(1).sub(abs(dot(NN, V))), 4).mul(0.12));
    return vec4(vec3(0.012, 0.012, 0.015).mul(licht(NN)).add(vec3(0.22, 0.25, 0.32).mul(glanz).mul(HELL)).mul(float(1).sub(kiel.mul(0.5))).add(p1.mul(0.2)).add(feuer), 1);
  })();
  return m;
}

// ---------- Glas: Scherbe, Achse +Y, Länge 1 (−0,5 … 0,5), Dicke 1 ----------
function scherbenForm(saat) {
  const Z = i => { const x = Math.sin((i + 1) * 127.1 + saat * 311.7) * 43758.5453; return x - Math.floor(x); }, M = 5, R = [[-0.5, 0], [-0.34, 0.36], [0.27, 0.5], [0.5, 0]], P = [], N = [];
  const p = (k, j) => { j %= M; const w = (j + 0.25 * (Z(j) - 0.5)) / M * 6.2832, r = R[k][1] * (0.75 + 0.5 * Z(j + 7 * k)); return [Math.cos(w) * r, R[k][0] + (k === 1 || k === 2 ? (Z(j + 31 * k) - 0.5) * 0.16 : 0), Math.sin(w) * r]; };
  const tri = (a, b, c) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (const x of [a, b, c]) { P.push(...x); N.push(...n.map(y => y / l)); } };
  for (let j = 0; j < M; j++) { tri(p(0, j), p(1, j), p(1, j + 1)); tri(p(1, j), p(2, j), p(1, j + 1)); tri(p(1, j + 1), p(2, j), p(2, j + 1)); tri(p(2, j), p(3, j), p(2, j + 1)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
}
// leucht: Strom im Kern. d: Lage in der Kette (der Puls läuft daran entlang), Riss 0..1 (kurz vor dem Zerspringen), dunkel 0..1 (erkaltet)
function glasStoff() {
  const m = deckend(), K = teile(), TEX = rauschTextur(), hoch = varying(positionGeometry.y), { wp, wn } = stellen(m, K, positionGeometry, normalGeometry);
  const vor = varying(positionGeometry.mul(vec3(1, 2.4, 1)).add(K.ort.xyz.mul(0.7)));
  m.colorNode = Fn(() => {
    const N = normalize(wn), V = normalize(cameraPosition.sub(wp)), ndv = clamp(dot(N, V), 0, 1).toVar(), R = V.negate().reflect(N);
    const n = texture3D(TEX, vor.mul(0.5)).toVar(), puls = pow(sin(K.d.x.mul(0.9).sub(ZEIT.mul(26))).mul(0.5).add(0.5), 3), strom = K.leucht.mul(puls.mul(0.55).add(0.75)).toVar();
    // Rissfläche im Glas, darin steht der Blitz: hell in der Mitte, zu den Kanten violett, außen dunkles Glas
    const ader = smoothstep(0.16, 0.0, abs(n.r.sub(0.5))).mul(0.6).add(smoothstep(0.08, 0.0, abs(n.g.sub(0.52))).mul(K.d.y.mul(1.6).add(0.25)));
    const kern = pow(ndv, 1.7).mul(smoothstep(0.62, 0.1, abs(hoch))).mul(0.85).add(ader.mul(0.7));
    const farbe = mix(vec3(0.27, 0.075, 0.95), vec3(0.88, 0.8, 1.2), smoothstep(0.5, 1.7, kern.mul(strom)));
    const spiegel = pow(max(dot(R, WASSER.lichtDir), 0), 26).mul(1.1).add(smoothstep(-0.1, 0.9, R.y).mul(0.16)).add(pow(float(1).sub(ndv), 3).mul(0.32));
    const glas = vec3(0.018, 0.012, 0.045).add(vec3(0.5, 0.46, 0.85).mul(spiegel).mul(HELL)).mul(float(1).sub(K.d.z.mul(0.6)));
    const st = kern.mul(strom); return vec4(glas.add(farbe.mul(st.div(st.mul(0.28).add(0.85)))), 1);   // weiche Decke: viele Scherben dicht beisammen werden nicht zur weißen Fläche
  })();
  return m;
}

// ---------- Aasblume: Blütenblatt, Fuß bei 0, Länge 1, wächst nach +Y und öffnet sich nach +Z ----------
// d: offen (−0,35 zugeschnappt, 0 Knospe, 1 weit offen), Fäulnis 0..1, Glut im Schlund 0..1, Lage im Kranz
function blattStoff() {
  const m = deckend({ side: T.DoubleSide }), K = teile(), TEX = rauschTextur(), u = uv().x.sub(0.5).mul(2), v = uv().y, of = K.dat.x;
  const w0 = mix(float(0.12), float(0.62), of), k0 = mix(float(-0.55), float(1.55), of), k = select(abs(k0).lessThan(0.03), float(0.03), k0), we = w0.add(k.mul(v));
  const br = pow(sin(pow(v.mul(0.97).add(0.03), 0.72).mul(3.1416)).max(0), 0.7).mul(0.32).add(float(1).sub(v).mul(0.05)), welle = sin(v.mul(17).add(K.ort.w.mul(5))).mul(u.mul(u)).mul(0.035).mul(of.max(0)).add(sin(ZEIT.mul(3.1).add(v.mul(4)).add(K.dat.w)).mul(0.012).mul(v));
  const nor0 = vec3(0, sin(we), cos(we).negate()), mulde = u.mul(u).mul(br).mul(mix(float(0.75), float(0.32), of.max(0)));   // Innenseite −Z beim geschlossenen Blatt: dort liegt die Mitte
  const form = vec3(u.mul(br), sin(we).sub(sin(w0)).div(k), cos(w0).sub(cos(we)).div(k)).add(nor0.mul(mulde.add(welle))), nor = normalize(nor0.sub(vec3(u.mul(1.3), 0, 0)));
  const { wp, wn } = stellen(m, K, form, nor), U = varying(u), Vv = varying(v);
  m.colorNode = Fn(() => {
    // Zähne am Rand: die Kante ist gezackt, zur Spitze hin länger
    const zahn = abs(Vv.mul(15).fract().sub(0.5)).mul(2), rand = float(0.8).add(zahn.mul(zahn).mul(0.2)); Discard(abs(U).greaterThan(rand));
    const n = texture3D(TEX, vec3(U.mul(0.35), Vv.mul(0.6), K.saat.mul(0.3))).toVar(), n2 = texture3D(TEX, vec3(U.mul(1.4), Vv.mul(2.2), K.saat.mul(0.3).add(0.4))).toVar();
    const faul = K.d.y; Discard(n.r.lessThan(faul.mul(0.75).sub(0.08)));
    const N = normalize(wn), innen = dot(N, cameraPosition.sub(wp)).greaterThan(0), NN = select(innen, N, N.negate()), V = normalize(cameraPosition.sub(wp)), L = licht(NN);
    // Adern laufen fächerförmig vom Schlund nach außen
    const ad = abs(sin(U.mul(9).div(Vv.mul(0.8).add(0.35)).add(n.r.sub(0.5).mul(5)))), ader = smoothstep(0.35, 0.02, ad).mul(smoothstep(1.0, 0.25, Vv)), schlund = smoothstep(0.55, 0.0, Vv), fleck = smoothstep(0.56, 0.62, n2.r);
    const fleisch = mix(vec3(0.17, 0.022, 0.06), vec3(0.36, 0.2, 0.13), fleck.mul(0.75)).mul(n.g.mul(0.9).add(0.45)), aussen = mix(vec3(0.028, 0.03, 0.018), vec3(0.09, 0.02, 0.05), n.g).mul(n2.r.add(0.5)), spitze = smoothstep(0.72, 0.86, abs(U));
    const gruen = vec3(0.42, 0.85, 0.06), glut = select(innen, ader.mul(0.55).add(schlund.mul(schlund).mul(1.5)), ader.mul(0.12).add(schlund.mul(0.15))).mul(K.d.z).mul(K.leucht);
    const glanz = pow(max(dot(normalize(WASSER.lichtDir.add(V)), NN), 0), 30).mul(0.5).mul(HELL);
    return vec4(select(innen, fleisch, aussen).mul(mix(float(1), float(0.35), faul)).mul(L).add(vec3(0.5, 0.44, 0.3).mul(spitze).mul(L).mul(0.5)).add(glanz.mul(0.4)).add(gruen.mul(glut)).add(gruen.mul(exp(n.r.sub(faul.mul(0.75)).mul(-22))).mul(smoothstep(0.02, 0.1, faul)).mul(0.5)), 1);
  })();
  return m;
}
// ---------- Pilz ---------- d: verfault 0..1, Blähen des Hutes 0..1 (kurz vor dem Platzen)
function pilzStoff() {
  const m = deckend(), K = teile(), TEX = rauschTextur(), P = positionGeometry, hut = smoothstep(0.5, 0.8, P.y), form = P.add(vec3(P.x, 0.1, P.z).mul(hut).mul(K.dat.y).mul(0.45)), { wp, wn } = stellen(m, K, form, normalGeometry), rand = varying(attribute('rand', 'vec2')), hh = varying(P.y), pp = varying(P);
  m.colorNode = Fn(() => {
    const n = texture3D(TEX, pp.mul(0.7).add(K.saat)).toVar(), n2 = texture3D(TEX, pp.mul(2.6).add(K.saat)).toVar(), faul = K.d.x; Discard(n.r.lessThan(faul.mul(0.8).sub(0.08)));
    const N = normalize(wn), V = normalize(cameraPosition.sub(wp)), L = licht(N), unten = smoothstep(0.1, -0.35, N.y).mul(smoothstep(0.42, 0.6, hh)), oben = smoothstep(0.2, 0.6, N.y).mul(smoothstep(0.35, 0.6, hh)), warze = smoothstep(0.58, 0.64, n2.g).mul(oben);
    const stiel = mix(vec3(0.16, 0.15, 0.1), vec3(0.06, 0.055, 0.03), n2.r), kappe = mix(vec3(0.075, 0.015, 0.045), vec3(0.03, 0.035, 0.015), n.g), farbe = mix(mix(stiel, kappe, smoothstep(0.45, 0.62, hh)), vec3(0.4, 0.38, 0.22), warze);
    const gruen = vec3(0.4, 0.86, 0.07), weit = length(pp.xz), lam = smoothstep(-0.5, 0.75, sin(pp.z.atan(pp.x).mul(34).add(n.g.mul(5)))).mul(0.85).add(0.15), glut = unten.mul(lam).mul(smoothstep(0.62, 0.12, weit).mul(0.85).add(0.1)).mul(1.15).add(warze.mul(0.2)).add(K.d.y.mul(oben).mul(smoothstep(0.42, 0.62, n2.r)).mul(0.75)).mul(K.leucht), glanz = pow(max(dot(normalize(WASSER.lichtDir.add(V)), N), 0), 24).mul(0.3).mul(HELL);
    return vec4(farbe.mul(L).mul(rand.x.mul(0.7).add(0.3)).add(glanz).add(gruen.mul(glut)).add(gruen.mul(exp(n.r.sub(faul.mul(0.8)).mul(-60))).mul(smoothstep(0.02, 0.1, faul)).mul(0.3)), 1);
  })();
  return m;
}

// ---------- Herz ---------- d: zusammengezogen 0..1, prall 0..1 (Glut in den Furchen), geplatzt 0..1
function herzStoff() {
  const m = deckend({ side: T.DoubleSide }), K = teile(), TEX = rauschTextur(), P = positionGeometry, zug = K.dat.x, unten = smoothstep(0.35, -0.35, P.y), w = zug.mul(unten).mul(0.4), c = cos(w), s = sin(w);
  // im Schlag dreht und staucht sich die Kammer, die Vorhöfe blähen sich
  const eng = float(1).sub(zug.mul(unten).mul(0.24)).add(zug.mul(smoothstep(0.05, 0.25, P.y)).mul(smoothstep(0.6, 0.3, P.y)).mul(0.13)), q = vec3(P.x.mul(c).sub(P.z.mul(s)).mul(eng), P.y.mul(float(1).add(zug.mul(unten).mul(-0.1))), P.x.mul(s).add(P.z.mul(c)).mul(eng)).mul(K.dat.y.mul(0.1).add(1));
  const { wp, wn } = stellen(m, K, q.add(normalGeometry.mul(K.dat.z.mul(0.22))), normalGeometry), rand = varying(attribute('rand', 'vec2')), pp = varying(P);
  m.colorNode = Fn(() => {
    const n = texture3D(TEX, pp.mul(0.6).add(0.2)).toVar(), n2 = texture3D(TEX, pp.mul(vec3(1.4, 3.2, 1.4)).add(0.5)).toVar(), pl = K.d.z; Discard(n.r.lessThan(pl.mul(0.9).sub(0.05)));
    const N0 = normalize(wn), N1 = select(frontFacing, N0, N0.negate()), N = normalize(N1.add(n2.xyz.sub(0.5).mul(0.55))), V = normalize(cameraPosition.sub(wp)), ndv = clamp(dot(N1, V), 0, 1), L = licht(N);
    const faser = smoothstep(0.35, 0.7, n2.r), fett = smoothstep(0.6, 0.72, n.g).mul(smoothstep(-0.05, 0.2, pp.y)), gef = smoothstep(0.3, 0.5, pp.y);
    const farbe = mix(mix(vec3(0.075, 0.004, 0.008), vec3(0.24, 0.016, 0.022), faser), vec3(0.3, 0.13, 0.08), fett.mul(0.5)).mul(mix(float(1), float(0.75), gef));
    const glanz = pow(max(dot(normalize(WASSER.lichtDir.add(V)), N), 0), 46).mul(1.5).add(pow(max(dot(normalize(V.add(vec3(0, 0.6, 0))), N), 0), 24).mul(0.22)).mul(HELL.mul(0.7).add(0.3));
    const furche = smoothstep(0.85, 0.25, rand.x), rot = vec3(1.1, 0.03, 0.03), ader = smoothstep(0.035, 0.0, abs(n.r.sub(0.5))).add(smoothstep(0.03, 0.0, abs(n2.g.sub(0.5))).mul(0.45)), glut = furche.mul(furche).mul(0.55).add(pow(float(1).sub(ndv), 3).mul(0.12)).add(ader.mul(0.75)).mul(K.d.y.mul(0.4).add(K.d.x.mul(0.9)).add(0.06)).mul(K.leucht);
    return vec4(farbe.mul(L.mul(0.9).add(0.25)).mul(rand.x.mul(0.65).add(0.35)).add(vec3(1, 0.75, 0.75).mul(glanz)).add(rot.mul(glut)).add(rot.mul(exp(n.r.sub(pl.mul(0.9)).mul(-26))).mul(smoothstep(0.01, 0.08, pl)).mul(0.28)), 1);
  })();
  return m;
}

// ---------- Wal: Nase +Z, Länge etwa 2 ---------- d: Biegung (rad je Länge, + = Nase nach unten), Schwanzschlag (rad), zerfällt zu Gischt 0..1, Licht aus der Tiefe
function walStoff() {
  const m = deckend(), K = teile(), P = positionGeometry, k0 = K.dat.x.add(K.dat.y.mul(smoothstep(0.1, -1, P.z)).mul(1.4)), k = select(abs(k0).lessThan(0.02), float(0.02), k0), w = k.mul(P.z), s = sin(w), c = cos(w);
  const form = vec3(P.x, float(0).sub(float(1).sub(c).div(k)).add(P.y.mul(c)), s.div(k).add(P.y.mul(s))), nor = vec3(normalGeometry.x, normalGeometry.y.mul(c).sub(normalGeometry.z.mul(s)), normalGeometry.y.mul(s).add(normalGeometry.z.mul(c)));
  const { wp, wn } = stellen(m, K, form, nor), pp = varying(P), rand = varying(attribute('rand', 'vec2'));
  m.colorNode = Fn(() => {
    const N = normalize(wn), q = vec2(pp.z.mul(0.5).sub(ZEIT.mul(0.12)), pp.y.add(abs(pp.x).mul(0.8)).mul(0.6).add(K.saat)), weg = K.d.z, bauch = smoothstep(-0.02, -0.12, pp.y).mul(smoothstep(-0.1, 0.25, pp.z));
    const o = oberflaeche(N, q, weg.mul(1.1).add(smoothstep(0.35, 0.95, N.y).mul(0.32)).add(0.12), float(0.85), null, { boden: true, ort: wp, wellig: 0.8, sorte: wasserStoff(0) });
    Discard(o.netz.lessThan(weg.mul(1.2).sub(0.12)));
    // helle Kehlfurchen, darin und am Rand kaltes Licht aus der Tiefe
    const V = normalize(cameraPosition.sub(wp)), rim = pow(float(1).sub(clamp(dot(N, V), 0, 1)), 2.6), furche = smoothstep(0.95, 0.5, rand.x);
    return vec4(o.farbe.mul(1.15).add(vec3(0.17, 0.21, 0.23).mul(bauch).mul(licht(N)).mul(rand.x)).add(vec3(0.05, 0.5, 0.62).mul(rim.mul(0.26).add(furche.mul(bauch).mul(0.22)).add(0.006)).mul(K.d.w)), 1);
  })();
  return m;
}

// ---------- Himmelsmeer: Wasserfläche, die kopfüber hängt. Wellen und Zapfen wachsen nach unten, in der Mitte zieht sich ein Trichter ----------
class Himmelsmeer {
  constructor(szene) {
    const NR = globalThis.HANDY?.an ? 32 : 40, NW = globalThis.HANDY?.an ? 110 : 150, P = [], I = [];
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NW; j++) { const w = j / NW * 6.28319, r = Math.pow(i / NR, 0.85); P.push(Math.cos(w) * r, 0, Math.sin(w) * r); }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NW; j++) { const a = i * (NW + 1) + j, b = a + NW + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const U = this.U = { ...wasserWerte(), mitte: uniform(new T.Vector3()), radius: uniform(4), tief: uniform(1), trichter: uniform(0), sturz: uniform(0), zeit: ZEIT, licht: uniform(1), unruhe: uniform(1) }, m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true, fog: false }));
    const cosw = x => sin(x.add(1.5708)), t = U.zeit;
    // Tiefe der Fläche an (x, z) in m unter der Ebene
    const hoehe = Fn(([p]) => {
      const q = p.mul(U.radius), r = length(p), a = sin(q.x.mul(1.3).add(t.mul(1.1))).add(cosw(q.y.mul(1.7).sub(t.mul(0.9)).add(q.x.mul(0.6)))), b = sin(q.x.mul(2.9).sub(t.mul(1.9)).add(q.y.mul(1.1))).mul(cosw(q.y.mul(3.3).add(t.mul(1.4)))), z = sin(q.x.mul(2.1).add(3.1)).mul(cosw(q.y.mul(2.3).add(q.x.mul(0.7))));
      const wellen = a.mul(0.17).add(b.mul(0.13)).mul(U.unruhe), zapfen = pow(z.mul(0.5).add(0.5), 3.4).mul(1.35).mul(U.tief), schale = float(1).sub(r.mul(r)).max(0);
      return wellen.add(zapfen).mul(smoothstep(1.02, 0.72, r)).add(schale.mul(0.9).mul(U.tief)).add(exp(r.mul(r).mul(-34)).mul(U.trichter)).add(U.sturz.mul(schale.mul(1.4)));
    });
    const p = positionGeometry.xz, e = 0.03, h = hoehe(p), hx = hoehe(p.add(vec2(e, 0))), hz = hoehe(p.add(vec2(0, e)));
    const form = vec3(p.x.mul(U.radius), h.negate(), p.y.mul(U.radius)), welt = U.mitte.add(form), n0 = normalize(vec3(hx.sub(h).div(U.radius.mul(e)), 1, hz.sub(h).div(U.radius.mul(e))).negate());
    const wp = varying(welt), wn = varying(n0), pp = varying(p), vh = varying(h);
    m.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(welt, 1));
    m.colorNode = Fn(() => {
      const r = length(pp), q = pp.mul(U.radius).mul(0.13).add(vec2(t.mul(0.03), 0)), steil = smoothstep(0.95, 0.4, abs(wn.y).div(length(wn).add(1e-4)));
      const o = oberflaeche(normalize(wn), q, smoothstep(0.62, 1.0, r).mul(0.8).add(steil.mul(0.22)).add(U.sturz.mul(0.5)).add(0.06), clamp(vh.mul(0.5).add(0.25), 0.2, 1), null, { boden: true, ort: wp, wellig: 1.5, sorte: wasserStoff(0) });
      const da = smoothstep(1.0, 0.86, r.add(o.netz.sub(0.5).mul(0.28))).mul(U.alpha);
      // Mondlicht fällt von oben hindurch: laufende helle Linien wie am Grund eines Beckens
      const l1 = abs(sin(q.x.mul(21).add(o.a.y.mul(6)).add(t.mul(1.3)))), l2 = abs(sin(q.y.mul(23).sub(o.b.z.mul(6)).sub(t.mul(1.1)))), kaus = pow(float(1).sub(min(l1, l2)), 7).mul(o.netz.mul(0.7).add(0.3));
      return vec4(o.farbe.add(vec3(0.07, 0.62, 0.74).mul(kaus.mul(0.34).add(0.045)).mul(smoothstep(1, 0.35, r)).mul(U.licht)), max(o.deck, 0.93)).mul(da);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 19; szene.add(this.mesh); this.frei = true;
  }
}

// ---------- Fenster: glühendes Glas der Kathedrale ---------- Scheibe 1 × 1 in der Ebene XY, d: zersprungen 0..1, Art (0 Rosette, 1 Spitzbogen)
function fensterStoff() {
  const m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true, fog: false })), K = teile(), TEX = rauschTextur(), { wp: _wp } = stellen(m, K, positionGeometry, normalGeometry), q = uv().sub(0.5).mul(2);
  m.colorNode = Fn(() => {
    // Rauten im Bogen, Blütenkranz in der Rosette, dazwischen dunkles Blei
    const bogen = K.d.y.greaterThan(0.5), r = length(q), Y = q.y.mul(2.17), A = select(bogen, vec2(q.x.mul(1.9).add(Y.mul(1.3)), q.x.mul(1.9).sub(Y.mul(1.3))), vec2(q.y.atan(q.x).div(6.28319).mul(12), r.mul(3.2))), Z = floor(A), Fr = abs(A.sub(Z).sub(0.5)), blei = smoothstep(0.03, 0.13, float(0.5).sub(max(Fr.x, Fr.y)));
    const ton = sin(dot(Z, vec2(12.99, 78.23)).add(K.saat)).mul(0.5).add(0.5), ton2 = sin(dot(Z, vec2(39.35, 11.14)).add(K.saat.mul(2))).mul(0.5).add(0.5), n = texture3D(TEX, vec3(q.mul(0.8), K.saat.mul(0.2))).toVar(); Discard(n.r.lessThan(K.d.x));
    const aussen = select(bogen, max(abs(q.x), length(vec2(abs(q.x).add(0.738), q.y.sub(0.277).max(0).mul(2.173))).div(1.738)), r);
    const farbe = mix(mix(vec3(0.16, 0.006, 0.01), vec3(0.72, 0.1, 0.014), ton.mul(ton).mul(smoothstep(0.25, 0.65, n.b))), vec3(0.008, 0.055, 0.062), step(0.93, ton2)), flack = sin(ZEIT.mul(9).add(K.saat.mul(3))).mul(0.08).add(sin(ZEIT.mul(23)).mul(0.05)).add(1), zurMitte = float(1.15).sub(r.mul(0.6)).max(0.25);
    const f = farbe.mul(n.g.mul(1.1).add(0.3)).mul(zurMitte).mul(flack).mul(K.leucht).mul(blei.mul(0.95).add(0.05)), da = smoothstep(1.0, 0.95, aussen); return vec4(f, 0.92).mul(da);
  })();
  return m;
}

// ---------- Brennende Feder ---------- Kiel bei 0, Länge 1 nach +Y, biegt sich nach +Z. d: verbrannt 0..1, Biegung (rad), Verdrehung (rad)
function federStoff() {
  const m = deckend({ side: T.DoubleSide }), K = teile(), TEX = rauschTextur(), u = uv().x.sub(0.5).mul(2), v = uv().y, k = select(abs(K.dat.y).lessThan(0.03), float(0.03), K.dat.y), w = k.mul(v);
  const br = pow(sin(pow(v.mul(0.95).add(0.04), 0.8).mul(3.1416)).max(0), 0.55).mul(smoothstep(0.03, 0.2, v)).mul(mix(float(0.15), float(0.1), step(0, u))).add(0.012), dr = K.dat.z.mul(v), x = u.mul(br);
  const form = vec3(x.mul(cos(dr)), sin(w).div(k), float(1).sub(cos(w)).div(k).add(x.mul(sin(dr))).sub(abs(u).mul(br).mul(0.3))), { wp, wn } = stellen(m, K, form, normalize(vec3(u.mul(0.5), sin(w).negate(), cos(w)))), U = varying(u), V0 = varying(v);
  const p1 = elementFarbe(K.nr, 'p1').xyz, p2 = elementFarbe(K.nr, 'p2').xyz, p3 = elementFarbe(K.nr, 'p3').xyz, p4 = elementFarbe(K.nr, 'p4').xyz;
  m.colorNode = Fn(() => {
    // Äste der Fahne laufen schräg zur Spitze, hier und da klafft ein Spalt
    const n = texture3D(TEX, vec3(V0.mul(0.8).sub(ZEIT.mul(0.35)), U.mul(0.3).add(K.saat), K.saat.mul(0.37))).toVar(), lage = V0.sub(abs(U).mul(0.16)), spalt = smoothstep(0.45, 0.5, sin(lage.mul(47).add(K.saat.mul(5))).mul(0.5).mul(texture3D(TEX, vec3(lage.mul(1.3), K.saat, 0.3)).g.add(0.35))).mul(smoothstep(0.35, 0.8, abs(U)));
    Discard(spalt.greaterThan(0.5)); const ab = float(1.1).sub(K.d.x.mul(1.32)).add(n.r.sub(0.5).mul(0.55)).sub(V0).sub(abs(U).mul(0.12)).toVar(); Discard(ab.lessThan(0));
    const N = normalize(wn), NN = select(frontFacing, N, N.negate()), V = normalize(cameraPosition.sub(wp)), kiel = smoothstep(0.14, 0.04, abs(U)), ast = sin(lage.mul(190)).mul(0.5).add(0.5);
    const glut = exp(ab.mul(-11)).add(kiel.mul(smoothstep(0.55, 0.75, n.g)).mul(0.35)).add(smoothstep(0.66, 0.8, n.g).mul(0.3)).mul(K.leucht).toVar(), feuer = mix(mix(p2.mul(0.8), p3, smoothstep(0.1, 0.5, glut)), p4, smoothstep(0.65, 1.25, glut)).mul(glut).mul(2.6);
    const glanz = pow(max(dot(normalize(WASSER.lichtDir.add(V)), NN), 0), 14).mul(0.35).add(pow(float(1).sub(abs(dot(NN, V))), 4).mul(0.12));
    return vec4(vec3(0.012, 0.012, 0.015).mul(licht(NN)).mul(ast.mul(0.7).add(0.5)).add(vec3(0.22, 0.25, 0.32).mul(glanz).mul(HELL)).add(p1.mul(0.2)).add(feuer), 1);
  })();
  return m;
}

// ---------- Wassersäule ---------- Fuß bei 0, Höhe 1, Radius um 0,4. d: von unten abgerissen 0..1 (oben hängt ein Tropfen), zerfallen 0..1, Drall, Blut 0/1
function saeulenForm() { const R = 9, H = 26, P = [], N = [], U = [], I = []; for (let i = 0; i <= H; i++) for (let j = 0; j <= R; j++) { const w = j / R * 6.28319; P.push(Math.sin(w), i / H, Math.cos(w)); N.push(Math.sin(w), 0, Math.cos(w)); U.push(j / R, i / H); }
  for (let i = 0; i < H; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g; }
function saeulenStoff() {
  const m = deckend({ side: T.DoubleSide }), K = teile(), v = uv().y, wi = uv().x.mul(6.28319), los = K.dat.x, dreh = v.mul(4.2).add(K.dat.z).sub(ZEIT.mul(6)), P = positionGeometry;
  // schlanker Leib mit Fuß und zerrissener Krone; reißt er ab, ziehen sich je neun Reihen zu einer schweren Kugel zusammen, drei Kugeln hängen übereinander
  const reihe = v.mul(26).add(0.01), nr = floor(reihe.div(9)), th = reihe.sub(nr.mul(9)).div(8).min(1).mul(3.14159), sa = K.ort.w.mul(5).add(nr.mul(2.4)), beben = sin(ZEIT.mul(13).add(sa)).mul(0.13);
  const kr = float(0.78).sub(nr.mul(0.17)).add(sin(sa).mul(0.09)), ky = float(0.2).add(nr.mul(0.31)).add(sin(sa.mul(1.7)).mul(0.04)), flach = K.mass.x.div(K.mass.y.max(0.01));
  const steht = float(0.3).sub(v.mul(0.1)).add(exp(v.mul(-13)).mul(0.5)).add(smoothstep(0.62, 0.92, v).mul(0.22)), wulst = sin(wi.mul(3).add(dreh.mul(1.6))).mul(0.13).add(sin(wi.mul(2).sub(dreh.mul(2.3)).add(K.ort.w)).mul(0.11)).add(sin(v.mul(19).sub(ZEIT.mul(17)).add(wi)).mul(0.07));
  const r = mix(steht.mul(wulst.add(1)).mul(sqrt(float(1).sub(pow(v, 9)).max(0))), sin(th).max(0).mul(kr).mul(float(1).sub(beben)).mul(sin(wi.mul(2).add(cos(th).mul(3)).add(ZEIT.mul(9)).add(sa)).mul(0.06).add(1)), los);
  const zipf = smoothstep(0.75, 1, v).mul(sin(wi.mul(4).add(K.ort.w.mul(3))).mul(0.09)), krumm = sin(v.mul(2.6).add(K.ort.w)).mul(0.1).mul(v), y = mix(v.add(zipf), ky.sub(cos(th).mul(kr).mul(beben.add(1.12)).mul(flach)), los), schief = mix(krumm, sin(sa.mul(2.3)).mul(0.22), los);
  const { wp, wn } = stellen(m, K, vec3(P.x.mul(r).add(schief), y, P.z.mul(r).add(schief.mul(0.6))), normalize(mix(vec3(P.x, 0.12, P.z), vec3(P.x.mul(sin(th)), cos(th).negate().div(flach), P.z.mul(sin(th))), los))), Vv = varying(v), Wi = varying(uv().x), Lo = varying(los);
  m.colorNode = Fn(() => {
    const weg = K.d.y, o = oberflaeche(normalize(wn), vec2(Wi.mul(0.55).add(Vv.mul(0.35)), Vv.mul(0.5).sub(ZEIT.mul(0.75)).add(K.saat)), weg.mul(0.9).add(smoothstep(0.7, 1, Vv).mul(0.34).add(smoothstep(0.16, 0, Vv).mul(0.5)).mul(float(1).sub(Lo))).add(mix(float(0.2), float(0.06), Lo)), float(0.55), null, { boden: true, ort: wp, wellig: 1.5, sorte: wasserMisch(K.d.w) });
    Discard(o.netz.lessThan(weg.mul(1.2).sub(0.12)));
    const N0 = normalize(wn), N = select(frontFacing, N0, N0.negate()), V = normalize(cameraPosition.sub(wp)), rand = pow(float(1).sub(clamp(dot(N, V), 0, 1)), 3), blank = pow(max(dot(normalize(WASSER.lichtDir.add(V)), N), 0), 60).mul(2.2).add(pow(max(dot(normalize(V.add(vec3(0.35, 0.8, 0))), N), 0), 34).mul(0.5)).mul(HELL.mul(0.7).add(0.3));
    return vec4(o.farbe.mul(1.25).mul(mix(float(1), clamp(N.y.mul(0.5).add(0.75), 0.25, 1.25), Lo)).add(o.farbe.mul(rand.mul(2.4)).add(vec3(0.85, 0.92, 1).mul(blank)).mul(Lo)), 1);
  })();
  return m;
}

// Alle Vorräte. k: Anteil je Grafikstufe
export function gestaltenPools(szene) {
  const blatt = new T.PlaneGeometry(1, 1, 6, 12), scheibe = new T.PlaneGeometry(1, 1);
  return {
    rabe: new Schar(szene, [rabenForm()], rabenStoff(), 90),
    glas: new Schar(szene, [scherbenForm(1), scherbenForm(5), scherbenForm(9)], glasStoff(), 360),
    blatt: new Schar(szene, [blatt], blattStoff(), 90),
    pilz: new Schar(szene, [0, 1, 2].map(i => felsForm('pilz', i)), pilzStoff(), 60),
    herz: new Schar(szene, [felsForm('herz', 0)], herzStoff(), 8),
    wal: new Schar(szene, [felsForm('wal', 0)], walStoff(), 14),
    feder: new Schar(szene, [new T.PlaneGeometry(1, 1, 2, 7)], federStoff(), 110),
    saeule: new Schar(szene, [saeulenForm()], saeulenStoff(), 24),
    fenster: new Schar(szene, [scheibe], fensterStoff(), 14, { ordnung: 5 }),
    meer: new Himmelsmeer(szene),
  };
}
