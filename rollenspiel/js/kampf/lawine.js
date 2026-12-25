// Eine Lawinenbahn (Kaltfjord, Insel 23). Oben an der Kante löst sich Schnee, stürzt die Felswand hinab und fährt die Rinne hinunter.
//   Zeit t:  0 … WARN  es knackt und staubt, die Bahn glüht am Rand;  bis WARN + FALL  stürzt der Schnee die Wand herab;  danach läuft die Front mit TEMPO talwärts (+z)
//   front()  liefert, wo sie gerade ist; wer getroffen wird, rechnet steig.js.
// Bild: Schneebrocken, die in der Front umlaufen wie in einer Walze (ein Aufruf), Pulverschnee als weiche Karten (ein Aufruf), das Band der Bahn (ein Aufruf).
import * as T from 'drei';
import { LUFT } from '../himmel.js?v=n0.129';
import { rauschen } from './brunnen.js?v=n0.129';
import { szeneTiefe } from './feuer.js?v=n0.129';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
export const LAWINE = { warn: 1.7, fall: 1.25, tempo: 17, lang: 7.5, hoch: 1.7, brocken: 84, pulver: 54 };
let KLUMPEN = null;
function klumpen() {   // unregelmäßiger Schneebrocken
  if (KLUMPEN) return KLUMPEN; const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const f = 0.80 + 0.17 * Math.sin(v.x * 3.1 + v.y * 1.7) * Math.cos(v.z * 2.7 - v.y) + 0.10 * Math.sin(v.y * 6.3 + v.z * 5.1 + v.x * 4.0); p.setXYZ(i, v.x * f, v.y * f * 0.86, v.z * f); } g.computeVertexNormals(); return KLUMPEN = g;
}
export class Lawine {
  // bahn: [Mitte x, halbe Breite]; oben: [z, y] der Kante; unten: z, wo sie ausläuft; hoehe(x, z)
  constructor({ szene, hoehe, bahn, oben, unten, saat = 1 }) {
    Object.assign(this, { hoehe, x: bahn[0], hw: bahn[1], zo: oben[0], yo: oben[1], unten }); this.t = null; this.zn = oben[0] + 3.4; this.s = saat * 7919; this.gruppe = new T.Group(); this.gruppe.name = 'lawine'; this.gruppe.visible = false; szene.add(this.gruppe);
    this.dauer = LAWINE.warn + LAWINE.fall + (unten - this.zn) / LAWINE.tempo; const z = () => (this.s = (this.s * 16807) % 2147483647) / 2147483647;
    this.B = Array.from({ length: LAWINE.brocken }, () => { const u = z() * 2 - 1; return { u: Math.sign(u) * Math.abs(u) ** 0.85, w: z() * 6.283, d: 0.55 + 0.45 * z(), gr: 0.20 + 0.62 * z() ** 2, a: z() * 6, b: z() * 6, v: 0.8 + 0.5 * z() }; });
    this.brockenBauen(); this.pulverBauen(); this.bandBauen(); this.z_ = z;
  }
  get an() { return this.t != null; }
  start(t = 0, gross = 1) { this.t = t; this.gross = gross; this.gruppe.visible = true; this.pT = 0; for (const p of this.P) p.t = 9; }
  // z der Front auf dem Hang, null solange sie noch nicht unten ist oder schon vorbei
  front() { if (this.t == null) return null; const t = this.t - LAWINE.warn - LAWINE.fall; return t < 0 || t > (this.unten - this.zn + LAWINE.lang) / LAWINE.tempo ? null : this.zn + t * LAWINE.tempo; }
  // Sekunden, bis sie bei z ist
  bis(z) { return this.t == null ? 99 : LAWINE.warn + LAWINE.fall + (z - this.zn) / LAWINE.tempo - this.t; }
  drin(p, rand = 0) { return Math.abs(p.x - this.x) < this.hw + rand && p.z > this.zo && p.z < this.unten; }

  brockenBauen() {
    const { positionLocal, normalWorld, texture, float, color, mix, smoothstep } = T.TSL, m = new T.MeshStandardNodeMaterial({ name: 'lawinenschnee', metalness: 0 }), n = texture(rauschen(), positionLocal.xz.mul(0.37).add(positionLocal.y.mul(0.21)));
    m.colorNode = mix(color('#8fa3bd'), color('#dfe8f2'), smoothstep(-0.5, 0.8, normalWorld.y).mul(0.7).add(n.b.mul(0.4)).clamp(0, 1)); m.roughnessNode = float(0.95);
    const o = this.im = new T.InstancedMesh(klumpen(), m, LAWINE.brocken); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; this.gruppe.add(o); this._o = new T.Object3D();
  }
  pulverBauen() {
    const n = LAWINE.pulver, g = new T.InstancedBufferGeometry(), k = new T.PlaneGeometry(1, 1); g.index = k.index; g.setAttribute('position', k.attributes.position); g.setAttribute('uv', k.attributes.uv); g.instanceCount = n;
    this.ort = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); this.dat = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('ort', this.ort); g.setAttribute('dat', this.dat);
    const { attribute, varying, uv, texture, vec2, vec3, float, positionGeometry, positionView, cameraPosition, normalize, cross, length, smoothstep, mix, cos, sin } = T.TSL, m = new T.MeshBasicNodeMaterial({ name: 'pulverschnee', transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }), N = rauschen();
    this.luft = T.TSL.uniform(new T.Color('#5a6f92')).setGroup(T.TSL.renderGroup);
    const ort = attribute('ort', 'vec4'), dat = attribute('dat', 'vec4'), zu = normalize(ort.xyz.sub(cameraPosition)), re = normalize(cross(vec3(0, 1, 0), zu)), ho = cross(zu, re), c = cos(dat.y), s = sin(dat.y), q = vec2(positionGeometry.x.mul(c).sub(positionGeometry.y.mul(s)), positionGeometry.x.mul(s).add(positionGeometry.y.mul(c)));
    m.positionNode = ort.xyz.add(re.mul(q.x.mul(ort.w))).add(ho.mul(q.y.mul(ort.w)));
    const d = varying(dat), w = uv().sub(0.5).mul(2), l = length(w), n1 = texture(N, uv().mul(0.42).add(d.z)), n2 = texture(N, uv().mul(1.05).add(vec2(d.z.mul(3.1), d.w.mul(0.12)))), ballen = n1.b.mul(0.62).add(n2.a.mul(0.38)), rund = smoothstep(1.0, 0.25, l.add(ballen.sub(0.5).mul(0.9)));
    m.colorNode = this.luft.mul(mix(float(0.62), float(1.35), smoothstep(-0.7, 0.8, w.y.mul(0.6).add(ballen.sub(0.5).mul(1.6)))));
    m.opacityNode = rund.mul(smoothstep(0.25, 0.6, ballen).mul(0.6).add(0.4)).mul(d.x).mul(smoothstep(0, 1.1, szeneTiefe().sub(positionView.z.negate()))).mul(smoothstep(0.6, 3, positionView.z.negate()));
    const o = this.pulver = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 25; this.gruppe.add(o); this.P = Array.from({ length: n }, () => ({ p: V(), v: V(), t: 9, d: 1, gr: 1, k: 1, a: 0, s: Math.random() })); this.pN = 0;
  }
  // Das Band der Bahn: folgt dem Hang, Rand glüht, Glut läuft mit der Zeit bergab
  bandBauen() {
    const nx = 8, z0 = this.zn - 0.6, nz = Math.round((this.unten - z0) / 0.8), g = new T.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position, u = g.attributes.uv;
    for (let j = 0, i = 0; j <= nz; j++) for (let k = 0; k <= nx; k++, i++) { const x = this.x + (k / nx * 2 - 1) * this.hw, z = z0 + (this.unten - z0) * j / nz; p.setXYZ(i, x, Math.max(this.hoehe(x, z), this.hoehe(x + 0.25, z), this.hoehe(x - 0.25, z)) + 0.07, z); u.setXY(i, (k / nx * 2 - 1) * this.hw, z); }
    const { uv, texture, float, vec2, color, mix, smoothstep, abs, exp, max } = T.TSL, U = this.U = { u: T.TSL.uniform(0), k: T.TSL.uniform(0), z: T.TSL.uniform(0), t: T.TSL.uniform(0) }, N = rauschen(), q = uv(), a = float(this.hw).sub(abs(q.x)), n1 = texture(N, q.mul(0.21)), n2 = texture(N, vec2(q.x.mul(0.5), q.y.mul(0.16).sub(U.t.mul(0.55))));
    const rand = exp(max(a.add(n1.r.sub(0.5).mul(0.5)), 0).mul(-2.6)), saum = smoothstep(0.10, 0.02, abs(a.sub(0.06))), lauf = smoothstep(0.60, 0.74, n2.g.mul(0.7).add(n2.b.mul(0.3))), voll = smoothstep(U.z.add(1.2), U.z.sub(3), q.y), kopf = exp(abs(q.y.sub(U.z)).mul(-0.55));
    const m = new T.MeshBasicNodeMaterial({ name: 'lawinenbahn', transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false }); m.polygonOffset = true; m.polygonOffsetFactor = -3; m.toneMapped = false;
    const h = rand.mul(n1.g.add(0.35)).mul(0.9).add(saum.mul(0.9)).add(lauf.mul(0.28)).add(voll.mul(n1.r).mul(0.35)).add(kopf.mul(0.45).mul(n1.g.add(0.3)));
    m.colorNode = mix(color('#c0202c'), color('#ff8a5a'), smoothstep(0.7, 1.6, h)).mul(h).mul(U.k); const o = this.band = new T.Mesh(g, m); o.renderOrder = 3; o.frustumCulled = false; this.gruppe.add(o);
  }
  stauben(p, v, gr, d, k) { const q = this.P[this.pN++ % this.P.length]; q.p.copy(p); q.v.copy(v); q.gr = gr; q.d = d; q.k = k; q.t = 0; q.a = Math.random() * 6.28; q.w = (Math.random() - 0.5) * 0.5; }

  // Je Bild. false, wenn sie ganz vorbei ist
  bild(dt) {
    if (this.t == null) return; const L = LAWINE; this.t += dt; const t = this.t, tf = t - L.warn, tl = tf - L.fall, G = this.gross || 1, h = LUFT.horizont.value, hell = 0.2126 * h.r + 0.7152 * h.g + 0.0722 * h.b; this.luft.value.copy(h).lerp(new T.Color(hell * 1.05, hell * 1.12, hell * 1.25), 0.55).multiplyScalar(1.5);
    const z = tl > 0 ? this.zn + tl * L.tempo : this.zn, ende = this.unten, aus = klemm((z - ende) / L.lang, 0, 1), O = this._o, r = () => Math.random();
    // Band: glüht auf, verlischt hinter der Front
    this.U.t.value = t; this.U.z.value = tl > 0 ? z : this.zn + (ende - this.zn) * klemm(t / (L.warn + L.fall), 0, 1) * 0.12; this.U.k.value = glatt(t / 0.35) * (tl > 0 ? 1 - glatt((z - ende + 6) / 8) : 0.75 + 0.25 * glatt(t / L.warn)); this.band.visible = this.U.k.value > 0.01;
    // Brocken
    this.im.visible = tf > 0 && aus < 1; if (this.im.visible) {
      for (let i = 0; i < this.B.length; i++) {
        const b = this.B[i]; let x = this.x + b.u * this.hw * 0.94, y, zz, s = b.gr * (0.8 + 0.35 * G);
        if (tl < 0) { const u = klemm(tf / L.fall - (1 - b.d) * 0.5, 0, 1); zz = this.zo + 0.5 + (this.zn - this.zo) * u ** 1.3; const yb = this.hoehe(x, this.zn); y = this.yo + (yb - this.yo) * u * u + (u < 0.05 ? -0.4 : 0); if (u <= 0) s = 0; }
        else {
          const w = b.w + t * 5.2 * b.v, vor = 0.5 - 0.5 * Math.cos(w), hub = Math.max(0, Math.sin(w)), dom = 1 - 0.75 * b.u * b.u; zz = z - vor * L.lang * b.d; if (zz < this.zn - 2) zz = this.zn - 2 * b.d; y = (zz < this.zo + 2 ? this.hoehe(x, this.zn) : this.hoehe(x, zz)) + s * 0.35 + hub * L.hoch * dom * (0.5 + 0.5 * b.d) * G; s *= 1 - aus * 0.9;
        }
        O.position.set(x, y, zz); O.rotation.set(b.a + t * 6 * b.v, b.b, b.a * 0.5 + t * 2); O.scale.setScalar(Math.max(0.0001, s)); O.updateMatrix(); this.im.setMatrixAt(i, O.matrix);
      } this.im.instanceMatrix.needsUpdate = true;
    }
    // Pulverschnee: rieselt erst an der Wand, dann wälzt er sich über der Front
    this.pT += dt; const rate = tf < 0 ? 0.11 : tl < 0 ? 0.045 : 0.032; if (aus < 1) while (this.pT > rate) {
      this.pT -= rate; const x = this.x + (r() * 2 - 1) * this.hw * 0.85;
      if (tf < 0) this.stauben(V(x, this.yo - 0.6, this.zo + 0.7), V(0, -5 - 5 * r(), 0.7), 1.1 + r(), 2.2, 0.5 * glatt(t / 0.8));
      else if (tl < 0) { const u = klemm(tf / L.fall, 0, 1); this.stauben(V(x, this.yo + (this.hoehe(x, this.zn) - this.yo) * u * u * (0.6 + 0.4 * r()) + 1, this.zo + 1 + 2 * u), V((r() - 0.5) * 3, -6, 2), 2.4 + 1.6 * r(), 1.9, 0.85); if (u > 0.85) for (let i = 0; i < 3; i++) this.stauben(V(x, this.hoehe(x, this.zn) + 0.8, this.zn + 1), V((r() - 0.5) * 9, 2 + 4 * r(), 5 + 5 * r()), 3, 2, 0.9); }
      else { const zz = z - r() * L.lang * 0.6 + 0.6, y = this.hoehe(x, Math.max(this.zn, zz)); this.stauben(V(x, y + 0.5 + 1.4 * r() * G, zz), V((r() - 0.5) * 3.5, 0.9 + 2.2 * r(), L.tempo * (0.45 + 0.35 * r())), (1.7 + 1.5 * r()) * G, 1.5 + 0.9 * r(), 0.9 * (1 - aus)); }
    }
    let lebt = 0; this.P.forEach((q, i) => { q.t += dt; const u = q.t / q.d; if (u < 1) { lebt++; const br = Math.exp(-1.7 * dt); q.v.x *= br; q.v.z *= br; if (q.v.y > 0) q.v.y *= br; q.p.addScaledVector(q.v, dt); q.a += q.w * dt; } this.ort.setXYZW(i, q.p.x, q.p.y, q.p.z, u < 1 ? q.gr * (1 + 1.7 * Math.sqrt(u)) : 0); this.dat.setXYZW(i, u < 1 ? q.k * glatt(u / 0.08) * (1 - glatt((u - 0.25) / 0.75)) : 0, q.a, q.s, q.t); }); this.ort.needsUpdate = this.dat.needsUpdate = true; this.pulver.visible = lebt > 0;
    if (aus >= 1 && !lebt) { this.t = null; this.gruppe.visible = false; return false; } return true;
  }
}
