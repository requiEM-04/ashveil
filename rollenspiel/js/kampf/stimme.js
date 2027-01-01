// Die Stimme (Kaltfjord, Insel 26): ein Mensch, der an der letzten Kette hängt wie eine Puppe an Fäden. Hedda, oder Ilka, wenn man sie fortgeschickt hat.
// Ihr Schatten liegt nicht dort, wo sie ist, sondern wo sie vor S.spaeter Sekunden war. In ihm stehen Sterne. Er macht alles nach, auch die Hiebe.
//   await laden(loader)     bild(dt, { p, blick, art, haken, kopf })   p: Punkt auf dem Eis unter ihr (y = Höhe der Füße), haken: wo die Fäden an der Kette hängen, kopf: hebt (−) oder senkt den Blick
//   art: 'haengt' | 'holt' | 'hieb' | 'flug' | 'steigt' | 'sturz' | 'ruft' | 'kniet'          zeigen(an), schattenAn (0 … 1)
// Körper: kriecher.js, Fäden: kette.js. Der Schatten ist ein zweiter Körper mit derselben Haltung von vorhin, flach aufs Eis gelegt.
import * as T from 'drei';
import { Kriecher } from './kriecher.js?v=n0.136';
import { Ketten } from './kette.js?v=n0.136';
import { einfaerben } from './ueberzug.js?v=n0.136';
import { figurAnziehen } from '../figuren56.js?v=n0.136';
import { gesichtGeben } from '../gesicht56.js?v=n0.136';
import { rauschen } from './brunnen.js?v=n0.136';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), OBEN = V(0, 1, 0);
export const S = { spaeter: 1.15, groesse: 1.02 };
const WER = { hedda: ['margarete', { Kleidung: [0.45, 0.62, 0.40, 0.20], Haar: [0.6, 0.6, 0.62, 0.7] }], ilka: ['ilka', { Kleidung: [0.55, 0.42, 0.16, 0.20] }] };
// Haltungen: Hände und Füße gegen die Hüfte [links, hoch, vorn] in Metern, neig: Rumpf nach vorn (rad), kopf: Kinn auf die Brust
const POSE = {
  haengt: { h: [[0.50, 0.98, 0.10], [-0.54, 0.90, 0.02]], f: [[0.10, -0.92, -0.04], [-0.12, -0.86, -0.18]], neig: 0.16, kopf: 0.75, hoch: 0 },
  holt:   { h: [[0.42, 1.06, -0.26], [-0.46, 1.10, -0.32]], f: [[0.16, -0.84, 0.22], [-0.14, -0.86, -0.34]], neig: -0.22, kopf: -0.1, hoch: 0.12 },
  hieb:   { h: [[0.30, 0.12, 0.70], [-0.20, 0.02, 0.74]], f: [[0.16, -0.90, 0.26], [-0.16, -0.78, -0.48]], neig: 0.62, kopf: -0.35, hoch: -0.16 },
  flug:   { h: [[0.52, 0.55, 0.44], [-0.52, 0.55, 0.44]], f: [[0.12, -0.72, -0.56], [-0.14, -0.62, -0.68]], neig: 0.92, kopf: -0.75, hoch: 0.05 },
  steigt: { h: [[0.36, 1.16, 0.0], [-0.36, 1.16, 0.0]], f: [[0.08, -0.95, -0.06], [-0.08, -0.93, -0.12]], neig: 0.02, kopf: 0.45, hoch: 0 },
  sturz:  { h: [[0.62, 0.46, 0.34], [-0.62, 0.46, 0.34]], f: [[0.26, -0.62, 0.26], [-0.26, -0.58, -0.10]], neig: 0.55, kopf: 0.0, hoch: -0.24 },
  ruft:   { h: [[0.62, 0.72, 0.40], [-0.62, 0.72, 0.40]], f: [[0.10, -0.92, 0.04], [-0.12, -0.86, -0.14]], neig: -0.12, kopf: -0.25, hoch: 0.25 },
  kniet:  { h: [[0.17, 0.10, 0.34], [-0.17, 0.08, 0.34]], f: [[0.13, -0.40, -0.40], [-0.13, -0.40, -0.44]], neig: 0.20, kopf: 0.35, hoch: -0.45 },
};
const TEMPO = { hieb: 26, flug: 14, sturz: 22, haengt: 5, holt: 9, steigt: 6, ruft: 6, kniet: 2.6 };

export class Stimme {
  constructor({ szene, vorlage, wer = 'hedda' }) { Object.assign(this, { szene, vorlage, wer, uhr: 0, da: false, schattenAn: 0, spur: [], q: null }); }
  async laden(loader) {
    const [datei, farben] = WER[this.wer] || WER.hedda, bauen = async () => { const h = this.vorlage.klon(); await figurAnziehen(loader, h, datei); h.innen.traverse(o => { if (o.isMesh) o.material = [].concat(o.material).map(m => m.clone())[0]; }); gesichtGeben(h, this.wer, datei); h.stufenMass = 1.2; h.glattBis = 0; return h; };
    this.held = await bauen(); einfaerben(this.held, farben); this.augen = []; this.held.innen.traverse(o => { if (!o.isMesh) return; const m = o.material; if (/^(auge|pupille)/i.test(m.name || '') || (/^Haut/.test(m.name || '') && m.emissiveMap)) { m.emissive.set('#ff5a4a'); m.emissiveIntensity = 1.6; this.augen.push(m); } }); this.K = new Kriecher(this.held, S.groesse); this.szene.add(this.held.huelle);
    // Schatten: derselbe Leib, flach auf dem Eis, ohne Licht, voller Sterne
    this.schatten = await bauen(); const st = this.schattenStoff(); this.schatten.innen.traverse(o => { if (o.isMesh) { o.material = st; o.castShadow = o.receiveShadow = false; o.renderOrder = 3; o.frustumCulled = false; } }); this.SK = new Kriecher(this.schatten, S.groesse * 1.12); this.flach = new T.Group(); this.flach.matrixAutoUpdate = false; this.flach.add(this.schatten.huelle); this.szene.add(this.flach);
    const { uv, float, length, color, smoothstep } = T.TSL, hm = new T.MeshBasicNodeMaterial({ name: 'schattenhof', transparent: true, depthWrite: false, fog: false }), r = length(uv().sub(0.5)).mul(2); hm.colorNode = color('#c0202c').mul(0.8); this.hofU = T.TSL.uniform(0); hm.opacityNode = float(1).sub(smoothstep(0.1, 1, r)).pow(1.6).mul(0.55).mul(this.hofU);
    this.hof = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), hm); this.hof.renderOrder = 2; this.szene.add(this.hof);
    this.faeden = new Ketten(this.szene, { glied: 0.17, dick: 0.85, reihen: [{ n: 11 }, { n: 11 }, { n: 8 }, { n: 9 }], farbe: '#3a2a2c' }); this.zeigen(false); return this;
  }
  schattenStoff() {
    const { positionWorld, texture, vec2, vec3, fract, floor, sin, dot, length, smoothstep, uniform, color, mix } = T.TSL, m = new T.MeshBasicNodeMaterial({ name: 'sternschatten', fog: false, side: T.DoubleSide, transparent: true }), u = this.schU = uniform(0), z = this.zeitU = uniform(0), p = positionWorld.xz, N = rauschen();
    const stern = (d, s) => { const c = p.mul(d).add(z.mul(vec2(0.05, -0.03))), i = floor(c), h = fract(sin(dot(i.add(s), vec2(127.1, 311.7))).mul(43758.5)); return smoothstep(0.16, 0.02, length(fract(c).sub(0.5).sub(vec2(h.sub(0.5), fract(h.mul(17)).sub(0.5)).mul(0.6)))).mul(smoothstep(0.6, 0.97, h)); };
    m.colorNode = vec3(0.004, 0.003, 0.010).add(mix(color('#4a0a18'), color('#2a1c5a'), texture(N, p.mul(0.05)).g).mul(smoothstep(0.42, 0.8, texture(N, p.mul(0.16).add(z.mul(0.02))).r)).mul(0.5)).add(vec3(1, 0.82, 0.78).mul(stern(2.6, 3).mul(1.6).add(stern(4.7, 11)))); m.opacityNode = u; m.polygonOffset = true; m.polygonOffsetFactor = -6; m.polygonOffsetUnits = -6; m.depthWrite = false; return m;
  }
  zeigen(an) { this.da = an; this.held.huelle.visible = an; this.flach.visible = this.hof.visible = an; this.faeden.netz.visible = an; if (!an) { this.spur = []; this.q = null; } }
  // Haltung aus Werten: Hüfte, Rumpf, Glieder. Die Bewegung ruckt ein wenig, als zöge jemand an den Fäden
  setzen(K, p, blick, q, roll = 0) {
    const g = K.groesse, vorn = V(Math.sin(blick), 0, Math.cos(blick)), links = V(vorn.z, 0, -vorn.x), H = V(p.x, p.y + K.hoch * g * 0.97 + q.hoch * g, p.z), an = ([l, h, v]) => H.clone().addScaledVector(links, l * g).addScaledVector(OBEN, h * g).addScaledVector(vorn, v * g), c = Math.cos(q.neig), s = Math.sin(q.neig);
    const f = OBEN.clone().multiplyScalar(c).addScaledVector(vorn, s).addScaledVector(links, roll).normalize(), n = vorn.clone().multiplyScalar(-c).addScaledVector(OBEN, s).normalize(); n.addScaledVector(f, -n.dot(f)).normalize(); const hd = q.h.map(an), fs = q.f.map(an), kp = q.neig + q.kopf;
    const zu = i => hd[i].clone().sub(H).setY(hd[i].y - H.y - 0.5).normalize(); K.stellen({ p: H, f, n, haende: hd, fuesse: fs, haltN: [n, n, OBEN, OBEN], schau: vorn.clone().multiplyScalar(Math.cos(kp)).addScaledVector(OBEN, -Math.sin(kp)).addScaledVector(links, 0.2 * roll), kruemm: 0.10 + 0.12 * Math.max(0, q.neig), roll: 0, seite: roll, finger: [zu(0), zu(1)], stand: { vorn: q.kniet > 0.5 ? OBEN.clone().multiplyScalar(-0.4).addScaledVector(vorn, 0.6).normalize() : vorn, hoch: OBEN, zehen: -0.9 * (1 - q.kniet) } }); return hd;
  }
  bild(dt, { p, blick, art = 'haengt', haken = null, kopf = 0 }) {
    if (!this.da) return; this.uhr += dt; this.zeitU.value += dt; const Z = POSE[art] || POSE.haengt, u = this.uhr, k = 1 - Math.exp(-dt * (TEMPO[art] || 8)), kopie = a => a.map(x => [...x]);
    const q = this.q ||= { h: kopie(Z.h), f: kopie(Z.f), neig: Z.neig, kopf: Z.kopf, hoch: Z.hoch, kniet: art === 'kniet' ? 1 : 0 }; for (const n of ['h', 'f']) q[n].forEach((a, i) => a.forEach((x, j) => { a[j] += (Z[n][i][j] - x) * k; })); for (const n of ['neig', 'kopf', 'hoch']) q[n] += (Z[n] + (n === 'kopf' ? kopf : 0) - q[n]) * k; q.kniet += ((art === 'kniet' ? 1 : 0) - q.kniet) * k;
    const los = 1 - q.kniet, ruck = Math.sin(u * 2.1) + 0.5 * Math.sin(u * 5.3 + 1), w = { ...q, h: q.h.map(([l, h, v], i) => [l + 0.03 * los * Math.sin(u * 3.1 + i * 2), h + 0.05 * los * Math.sin(u * 2.3 + i * 1.7) + 0.02 * los * Math.sign(Math.sin(u * 4.7 + i)), v]), f: q.f.map(([l, h, v], i) => [l + 0.03 * los * Math.sin(u * 1.7 + i), h, v + 0.10 * los * Math.sin(u * 1.9 + i * 2.6)]), kopf: q.kopf + 0.07 * ruck * los };
    const ort = V(p.x, p.y + 0.05 * los * Math.sin(u * 1.6), p.z), hd = this.setzen(this.K, ort, blick, w, 0.06 * ruck * los); this.held.stufeWaehlen?.(); if (dt > 0) this.held.tuchBild(dt); this.haende = hd;
    // Schatten von vorhin
    if (dt > 0) { this.spur.push({ t: u, p: ort.clone(), blick, q: { h: kopie(w.h), f: kopie(w.f), neig: w.neig, kopf: w.kopf, hoch: w.hoch, kniet: w.kniet } }); while (this.spur.length > 2 && this.spur[1].t <= u - S.spaeter) this.spur.shift(); }
    const a = this.spur[0], sch = this.schattenAn * (1 - 0.0); this.schU.value += (sch - this.schU.value) * Math.min(1, dt * 3 + (dt ? 0 : 1)); const an = this.schU.value > 0.01 && !!a; this.flach.visible = this.hof.visible = an; this.hofU.value = this.schU.value;
    if (an) { this.setzen(this.SK, V(a.p.x, 0, a.p.z), a.blick, a.q); const b = a.blick, l = 1.25, kx = -Math.sin(b) * l * 0.25, kz = l; this.flach.matrix.set(1, kx, 0, 0, 0, 0.004, 0, 0.045, 0, kz, 1, 0, 0, 0, 0, 1); this.flach.matrixWorldNeedsUpdate = true; this.flach.updateMatrixWorld(true); this.schattenP = V(a.p.x, 0, a.p.z); this.hof.position.set(a.p.x + kx * 0.9, 0.034, a.p.z + kz * 0.9); this.hof.scale.set(2.6, 1, 4.6); }
    // Fäden von der Kette zu Handgelenken, Nacken und Gürtel
    const zeigt = !!haken; for (let i = 0; i < 4; i++) this.faeden.zeigen(i, zeigt); if (zeigt) this.faeden.schritt(dt, [{ a: haken, b: hd[0] }, { a: haken, b: hd[1] }, { a: haken, b: this.K.ort('Neck', 0, 0.02, -0.1, V()) }, { a: haken, b: this.K.ort('Hips', 0, 0.1, -0.16, V()) }]); else this.faeden.zeichnen();
  }
  // Der letzte Ring ist offen: Die Fäden fallen ab, das Rot geht aus den Augen
  frei() { this.schattenAn = 0; for (const m of this.augen) m.emissiveIntensity = 0; }
}
