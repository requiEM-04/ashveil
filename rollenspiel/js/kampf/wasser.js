// Schwarzwasser: Wasser als Körper statt als Teilchen. Stränge (Peitsche, Strom, Säule), Wellen (Bogen oder Ring),
// Strudel (Scheibe am Boden), Kugeln (wabernde Flutkugel). Fast schwarzes Wasser, Glanzlicht vom Mond/der Sonne,
// helle Gischt an Kämmen, Enden und überall dort, wo das Wasser Boden oder Figur berührt.
// Feste Pools, Shader beim Start gebaut. Farben über WASSER.* (je Element tauschbar), Zeit über schritt(dt) (Welt-Zeit).
import * as T from 'drei';
import { rauschTextur, UMGEBUNG, szeneTiefe } from './feuer.js?v=n0.102';
import { zuf } from './teilchen.js?v=n0.102';
const { Fn, uniform, float, vec3, vec4, uv, texture3D, select, normalize, dot, pow, max, mix, smoothstep, clamp, length, atan, log, sin,
  normalWorld, positionWorld, cameraPosition, positionLocal, normalLocal,
  positionView } = T.TSL;

export const WASSER = {
  tief: uniform(new T.Color('#020507')), mitte: uniform(new T.Color('#142530')), gischt: uniform(new T.Color('#c6d0d5')),
  himmel: uniform(new T.Color('#1a232c')), himmelTag: uniform(new T.Color('#56626a')), licht: uniform(new T.Color('#cfe0ee')),
  lichtDir: uniform(new T.Vector3(-5.5, 10, 2.5).normalize()), zeit: uniform(0),
  // kalte Kantenreflexe (Review 3.3): Rand des Wasserkörpers fängt kaltes Licht; nachts stärker (Ansicht: 0,55 Nacht, 0,12 Tag)
  kalt: uniform(new T.Color('#a8c4e0')), kaltSt: uniform(0.12),
  // dicht (0..1): 0 = Wasser (glasig, Himmel spiegelt), 1 = dickflüssig und deckend (Blut, Rückmeldung 10.12.)
  dicht: uniform(0),
};
// licht (Glanzpunkt) und kalt (Umrisskante) sind optional: fehlen sie im Blatt, gelten die Wasser-Werte (Blut färbt beide rot)
const GRUND = { licht: '#cfe0ee', kalt: '#a8c4e0' };
export function wasserFarben(o = {}) {
  for (const k of ['tief', 'mitte', 'gischt', 'himmel', 'himmelTag']) if (o[k]) WASSER[k].value.set(o[k]);
  for (const k in GRUND) WASSER[k].value.set(o[k] || GRUND[k]);
  WASSER.dicht.value = o.dicht ?? 0;
}
// Deckkraft: Wasser lässt am Rand etwas durch (Fresnel), dicht deckt voll
const deckt = (glas, g) => mix(mix(glas, 1.0, g), 1.0, WASSER.dicht);

const TEX = rauschTextur();
const ZWEIPI = 6.283185;

// gemeinsame Schattierung: Körper tintenschwarz, Himmel spiegelt sich zum Rand hin (am Tag hell, damit die Form lesbar bleibt),
// scharfe Glanzpunkte, weißer Schaum: an Kämmen/Enden/Berührung (`kante`) und als feine Schaumschlieren im Körper (U.schaum)
function schatten(N0, q, kante, U, o = {}) {
  // Normale immer zur Kamera drehen: faceDirection ist hinter der Nachbearbeitung (WebGL-Ziel) nicht verlässlich,
  // eine verkehrte Normale machte die ganze Wand zur Kante (hellblau, Fresnel voll)
  const Vg = normalize(cameraPosition.sub(positionWorld));
  const N = normalize(select(dot(N0, Vg).lessThan(0), N0.negate(), N0));
  const a = texture3D(TEX, q).r, b = texture3D(TEX, q.mul(2.3).add(vec3(0.37, 0.11, 0.73))).b;
  const n = a.mul(0.6).add(b.mul(0.4));
  const st = texture3D(TEX, q.mul(1.7).add(vec3(0.5, 0.2, 0.9)));
  const fein = texture3D(TEX, q.mul(4.1).add(vec3(0.13, 0.71, 0.29)));
  const Np = normalize(N.add(vec3(st.r.sub(0.5), st.b.sub(0.5), st.g.sub(0.5)).mul(o.wellig ?? 1.2)).add(vec3(fein.r.sub(0.5), fein.g.sub(0.5), fein.b.sub(0.5)).mul(0.5)));
  const V = normalize(cameraPosition.sub(positionWorld));
  const ndv = clamp(dot(Np, V), 0, 1);
  const fres = pow(float(1).sub(ndv), 4.0).mul(0.8).add(0.03);
  const H = normalize(WASSER.lichtDir.add(V));
  const nh = max(dot(Np, H), 0.0);
  const spec = pow(nh, 260.0).mul(7.0).add(pow(nh, 40.0).mul(0.35));
  const tag = UMGEBUNG;
  // dicht: Körper bekommt Eigenschattierung zum Licht (wirkt zäh und deckend statt glasig), weniger Himmelsspiegelung
  const diffus = mix(float(1), max(dot(Np, WASSER.lichtDir), 0.0).mul(0.9).add(0.45), WASSER.dicht);
  const koerper = mix(WASSER.tief, WASSER.mitte, n.mul(0.5).add(ndv.mul(0.3))).mul(tag.mul(0.3).add(0.6)).mul(diffus);
  const himmel = mix(WASSER.himmel, WASSER.himmelTag, tag);
  const refl = himmel.mul(fres).mul(0.75).mul(float(1).sub(WASSER.dicht.mul(0.6)));
  const glanz = WASSER.licht.mul(spec).mul(tag.mul(0.6).add(0.7)).mul(float(1).sub(WASSER.dicht.mul(0.6)));
  // Berührung mit Boden oder Figur: weich auslaufen und eine Gischtlinie ziehen
  let weich = float(1), kontakt = float(0);
  if (!o.boden) {
    const abst = szeneTiefe().sub(positionView.z.negate());
    weich = smoothstep(0.0, 0.1, abst); kontakt = float(1).sub(smoothstep(0.02, 0.32, abst));
  }
  // Schaum: dichter Schaum wo kante hoch ist, sonst Schlieren (Netz aus zwei Rauschlagen, längs der Strömung gezogen)
  const g0 = smoothstep(0.48, 0.66, kante.add(kontakt.mul(0.6)).add(n.sub(0.5).mul(0.9)).add(fres.mul(0.15)));
  const netz = float(1).sub(smoothstep(0.0, 0.06, a.sub(0.5).abs().mul(0.7).add(b.sub(0.5).abs().mul(0.3)).sub(0.012))).mul(smoothstep(0.35, 0.65, fein.g));
  const schlieren = netz.mul(U.schaum).mul(smoothstep(0.1, 0.5, kante.add(0.25))).mul(float(1).sub(WASSER.dicht.mul(0.75)));   // dicht: kaum Schaumnetz
  const g = clamp(g0.add(schlieren.mul(0.85)), 0, 1).mul(U.gischt);
  const gF = WASSER.gischt.mul(tag.mul(0.45).add(0.55)).mul(mix(0.8, 1.1, b)).add(glanz.mul(0.25));
  // nur die Umrisskante (glatte Normale, enger Saum), sonst färbt flaches Hinsehen ganze Wände hellblau
  const ndvG = clamp(dot(N, V), 0, 1);
  const kalt = WASSER.kalt.mul(pow(float(1).sub(ndvG), 5.0)).mul(WASSER.kaltSt).mul(o.boden ? 0.5 : 1);
  const farbe = mix(koerper.add(refl).add(glanz).add(kalt), gF, g);
  return { farbe, n, g, weich, fres };
}

function material(seite) {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: seite, fog: true });
  return m;
}
function uniforms() {
  return { alpha: uniform(1), gischt: uniform(1), kante: uniform(0), fluss: uniform(1), von: uniform(0), bis: uniform(1), saat: uniform(0), laenge: uniform(4), enden: uniform(1), wackel: uniform(1), tiefe: uniform(1), kopf: uniform(0.75), schaum: uniform(0.5), vskala: uniform(1.3), kamm: uniform(0.55) };
}
const standard = (U) => { U.alpha.value = 1; U.gischt.value = 1; U.kante.value = 0; U.fluss.value = 1; U.von.value = 0; U.bis.value = 1; U.saat.value = zuf() * 7; U.enden.value = 1; U.wackel.value = 1; U.tiefe.value = 1; U.kopf.value = 0.75; U.schaum.value = 0.5; };

// ---------- Strang: Röhre entlang einer Kurve (Peitsche, Strom, Säule) ----------
class Strang {
  constructor(szene, S = 64, R = 10) {
    this.S = S; this.R = R; const n = (S + 1) * (R + 1);
    const g = new T.BufferGeometry();
    this.pos = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    this.nor = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    const uvs = new Float32Array(n * 2), idx = [];
    for (let i = 0; i <= S; i++) for (let j = 0; j <= R; j++) { const k = i * (R + 1) + j; uvs[k * 2] = i / S; uvs[k * 2 + 1] = j / R; }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('uv', new T.BufferAttribute(uvs, 2)); g.setIndex(idx);
    const U = this.U = uniforms(); const m = material(T.FrontSide);
    m.colorNode = Fn(() => {
      const u = uv().x, v = uv().y;
      const q = vec3(u.mul(U.laenge).mul(0.5).sub(WASSER.zeit.mul(U.fluss)), v, U.saat.add(WASSER.zeit.mul(0.06)));
      const kopf = float(1).sub(smoothstep(0.0, 0.14, U.bis.sub(u)));
      const s = schatten(normalWorld, q, kopf.mul(U.kopf).add(U.kante), U);
      const r = s.n.sub(0.5).mul(0.09);
      const ende = smoothstep(U.von, U.von.add(0.05), u.add(r)).mul(float(1).sub(smoothstep(U.bis.sub(0.05), U.bis, u.sub(r))));
      return vec4(s.farbe, U.alpha.mul(ende).mul(s.weich).mul(deckt(s.fres.mul(0.06).add(0.94), s.g)));
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 22; szene.add(this.mesh);
    this._v = new T.Vector3(); this._n = new T.Vector3();
  }
  // pts: Liste von Vector3, radius: Zahl oder fn(u)
  form(pts, radius) {
    const S = this.S, R = this.R, kurve = new T.CatmullRomCurve3(pts, false, 'centripetal');
    const fr = kurve.computeFrenetFrames(S, false), P = this.pos.array, N = this.nor.array, v = this._v, n = this._n;
    for (let i = 0; i <= S; i++) {
      const u = i / S, c = kurve.getPointAt(u), r = typeof radius === 'function' ? radius(u) : radius;
      for (let j = 0; j <= R; j++) {
        const w = (j / R) * ZWEIPI, k = (i * (R + 1) + j) * 3;
        n.copy(fr.normals[i]).multiplyScalar(Math.cos(w)).addScaledVector(fr.binormals[i], Math.sin(w));
        v.copy(c).addScaledVector(n, r);
        P[k] = v.x; P[k + 1] = v.y; P[k + 2] = v.z; N[k] = n.x; N[k + 1] = n.y; N[k + 2] = n.z;
      }
    }
    this.pos.needsUpdate = true; this.nor.needsUpdate = true; this.U.laenge.value = kurve.getLength(); if (!this.frei) this.mesh.visible = true;
  }
}

// ---------- Welle: gekrümmtes Blatt mit Kamm und überschlagender Lippe (Bogen oder voller Ring) ----------
class Welle {
  constructor(szene, NA = 72, NP = 14) {
    this.NA = NA; this.NP = NP; const n = (NA + 1) * (NP + 1);
    const g = new T.BufferGeometry();
    this.pos = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    const uvs = new Float32Array(n * 2), idx = [];
    for (let i = 0; i <= NA; i++) for (let j = 0; j <= NP; j++) { const k = i * (NP + 1) + j; uvs[k * 2] = i / NA; uvs[k * 2 + 1] = j / NP; }
    for (let i = 0; i < NA; i++) for (let j = 0; j < NP; j++) { const a = i * (NP + 1) + j, b = a + NP + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    g.setAttribute('position', this.pos); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(uvs, 2)); g.setIndex(idx);
    this.g = g;
    const U = this.U = uniforms(); const m = material(T.DoubleSide);
    m.colorNode = Fn(() => {
      const u = uv().x, v = uv().y;
      const q = vec3(u.mul(U.laenge).mul(0.32), v.mul(U.vskala).sub(WASSER.zeit.mul(U.fluss)), U.saat);
      const kante = smoothstep(U.kamm, 0.97, v).mul(0.95).add(float(1).sub(smoothstep(0.0, 0.12, v)).mul(0.4)).add(U.kante);
      const s = schatten(normalWorld, q, kante, U);
      const r = s.n.sub(0.5);
      const enden = smoothstep(0.0, 0.12, u.add(r.mul(0.12))).mul(float(1).sub(smoothstep(0.88, 1.0, u.sub(r.mul(0.12)))));
      const lippe = float(1).sub(smoothstep(0.88, 0.98, v.add(r.mul(0.5))));
      return vec4(s.farbe, U.alpha.mul(mix(1.0, enden, U.enden)).mul(lippe).mul(s.weich).mul(deckt(s.fres.mul(0.06).add(0.94), s.g)));
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 23; szene.add(this.mesh);
    this.prof = new T.SplineCurve([new T.Vector2(), new T.Vector2(), new T.Vector2(), new T.Vector2(), new T.Vector2()]);
    this._p = new T.Vector2();
  }
  // (U.kamm: Schaumkamm bleibt etwa 1 m breit, hohe Wände bleiben dunkel)
  // m: Mitte am Boden, richtung: Winkel um Y (0 = +Z), breite: halber Öffnungswinkel (Math.PI = Ring), r: Abstand des Kamms, h: Höhe, kipp: Überschlag 0..1,
  // seite: 1 = Welle läuft von m weg, -1 = läuft auf m zu (Lippe zeigt nach innen)
  form({ m, richtung = 0, breite = Math.PI, r, h, kipp = 0.6, dicke = 1, seite = 1 }) {
    const NA = this.NA, NP = this.NP, P = this.pos.array, pr = this.prof.points, ring = breite >= Math.PI - 1e-3;
    pr[0].set(-1.3 * h * dicke, 0); pr[1].set(-0.6 * h * dicke, 0.42 * h); pr[2].set(-0.06 * h, 0.94 * h); pr[3].set(0.32 * h * kipp, h * (1 - 0.02 * kipp)); pr[4].set(0.6 * h * kipp, h * (1 - 0.45 * kipp));
    for (let i = 0; i <= NA; i++) {
      const u = i / NA, w = richtung + (u - 0.5) * 2 * breite, sx = Math.sin(w), sz = Math.cos(w);
      const hk = ring ? 1 : 0.3 + 0.7 * Math.sin(u * Math.PI);
      for (let j = 0; j <= NP; j++) {
        this.prof.getPoint(j / NP, this._p); const k = (i * (NP + 1) + j) * 3;
        const x = Math.max(0.02 - r, this._p.x * hk * seite), y = this._p.y * hk;
        P[k] = m.x + sx * (r + x); P[k + 1] = Math.max(0.01, y); P[k + 2] = m.z + sz * (r + x);
      }
    }
    this.pos.needsUpdate = true; this.g.computeVertexNormals(); this.U.laenge.value = Math.max(1, 2 * breite * r); this.U.vskala.value = 1.3 * Math.max(1, h / 1.5); this.U.kamm.value = Math.min(0.86, Math.max(0.55, 1 - 0.68 / Math.max(h, 0.1))); this.U.enden.value = ring ? 0 : 1; if (!this.frei) this.mesh.visible = true;
  }
}

// ---------- Strudel: Scheibe am Boden, Spiralen ziehen nach innen, Mitte dunkel wie ein Trichter ----------
class Strudel {
  constructor(szene) {
    const g = new T.RingGeometry(0.001, 1, 96, 16); g.rotateX(-Math.PI / 2);
    const U = this.U = uniforms(); const m = material(T.FrontSide);
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2), r = length(p), a = atan(p.y, p.x).div(ZWEIPI);
      const s = a.mul(3).add(log(r.add(0.04)).mul(0.9)).add(WASSER.zeit.mul(U.fluss));
      const q = vec3(s, r.mul(1.4).sub(WASSER.zeit.mul(0.3)), U.saat);
      const N0 = normalize(vec3(p.x.mul(-0.5).mul(U.tiefe), 1, p.y.mul(0.5).mul(U.tiefe)));
      const kante = smoothstep(0.75, 0.97, r).mul(0.35).add(U.kante);
      const sh = schatten(N0, q, kante, U, { boden: true });
      const trichter = mix(0.25, 1.0, smoothstep(0.0, 0.65, r).mul(U.tiefe).add(float(1).sub(U.tiefe)));
      const farbe = mix(sh.farbe.mul(trichter), sh.farbe, sh.g.mul(smoothstep(0.08, 0.3, r)));
      const rand = float(1).sub(smoothstep(0.8, 1.0, r.add(sh.n.sub(0.5).mul(0.3))));
      return vec4(farbe, U.alpha.mul(rand).mul(deckt(0.88, sh.g)));
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 21; szene.add(this.mesh);
  }
  form({ m, r }) { this.mesh.position.set(m.x, 0.035, m.z); this.mesh.scale.setScalar(Math.max(0.01, r)); if (!this.frei) this.mesh.visible = true; }
}

// ---------- Kugel: wabernde Wasserkugel (Flutkugel, Tropfen im Großen) ----------
class Kugel {
  constructor(szene) {
    const g = new T.IcosahedronGeometry(1, 4);
    const U = this.U = uniforms(); const m = material(T.FrontSide);
    m.positionNode = Fn(() => {
      const p = positionLocal, t = WASSER.zeit.mul(3);
      const w = sin(p.x.mul(5).add(t)).mul(sin(p.y.mul(4).sub(t.mul(0.8)))).mul(sin(p.z.mul(4.5).add(t.mul(0.9)))).mul(0.06)
        .add(sin(p.y.mul(9).add(t.mul(1.7))).mul(0.02));
      return p.add(normalLocal.mul(w.mul(U.wackel)));
    })();
    m.colorNode = Fn(() => {
      const q = positionLocal.mul(0.8).add(vec3(WASSER.zeit.mul(0.3), WASSER.zeit.mul(U.fluss).negate(), U.saat));
      const s = schatten(normalWorld, q, U.kante.add(0.12), U, { boden: true, wellig: 0.45 });
      return vec4(s.farbe, U.alpha.mul(deckt(s.fres.mul(0.15).add(0.85), s.g)));
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 24; szene.add(this.mesh);
  }
  form({ p, r }) { this.mesh.position.copy(p); this.mesh.scale.setScalar(Math.max(0.005, r)); if (!this.frei) this.mesh.visible = true; }
}

export class Wasser {
  constructor(szene, o = {}) {
    this.straenge = Array.from({ length: o.straenge ?? 10 }, () => new Strang(szene));
    this.wellen = Array.from({ length: o.wellen ?? 4 }, () => new Welle(szene));
    this.strudel = Array.from({ length: o.strudel ?? 2 }, () => new Strudel(szene));
    this.kugeln = Array.from({ length: o.kugeln ?? 4 }, () => new Kugel(szene));
    for (const L of [this.straenge, this.wellen, this.strudel, this.kugeln]) for (const k of L) k.frei = true;
  }
  // sichtbar erst mit dem ersten form(), sonst blitzt die alte Form des letzten Einsatzes auf
  nimm(art) { const L = this[art]; const k = L.find(x => x.frei) || L[0]; k.frei = false; k.mesh.visible = false; standard(k.U); return k; }
  gib(k) { if (!k) return; k.frei = true; k.mesh.visible = false; }
  schritt(dt) { WASSER.zeit.value += dt; }
  leeren() { for (const L of [this.straenge, this.wellen, this.strudel, this.kugeln]) for (const k of L) this.gib(k); }
  // einmal zeichnen lassen, damit alle Shader vor dem ersten Einsatz gebaut sind
  vorwaermen() {
    const s = this.nimm('straenge'); s.form([new T.Vector3(0, -40, 0), new T.Vector3(0, -39, 0), new T.Vector3(0, -38, 0)], 0.1);
    const w = this.nimm('wellen'); w.form({ m: new T.Vector3(0, -40, 0), r: 1, h: 0.5 });
    const d = this.nimm('strudel'); d.form({ m: new T.Vector3(0, -40, 0), r: 1 }); d.mesh.position.y = -40;
    const k = this.nimm('kugeln'); k.form({ p: new T.Vector3(0, -40, 0), r: 0.3 });
    return () => { this.gib(s); this.gib(w); this.gib(d); this.gib(k); };
  }
}
