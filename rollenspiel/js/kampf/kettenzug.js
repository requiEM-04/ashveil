// Der Kettenzug (Insel 25, die Felsgänge): acht Tote, Hals an Hüfte aneinandergeschmiedet. Sie kriechen als ein einziges Tier auf Händen und Füßen durch den Berg,
// über Boden, Wand und Decke. Früher haben sie die Kette zum Tor getragen, jetzt schleift sie sie.
//   Glieder    Zwischen zwei Toten hängt ein schweres Glied. Das hinterste glüht, da ist das Eisen spröde (offen). Bricht es, ist einer frei und der Zug kürzer und schneller.
//              Hat er sich verfangen (nach dem Zuschnüren oder dem Sturz), glühen alle: Wer dann weit vorn trifft, trennt mehrere auf einmal ab. Das Stück kriecht noch kurz allein weiter.
//   Rennen     in gerader Bahn hindurch, man springt über die Leiber oder steht in einer Nische.          Aufbäumen   drei stehen aufeinander und schlagen auf den Kreis, danach läuft eine Welle.
//   Einkreisen er legt sich im Kreis um einen und zieht zu. Hinausspringen, solange er noch flach liegt.  Sturz       über die Wand an die Decke und von dort herab.
//   Hieb       Wer neben einem der Leiber steht, nach dem schlägt der. Schwanz: die letzten drei fegen nach hinten.
//   Greifen    Wer in einer Nische oder auf einem Stein bleibt, den holt nach W.greift_.nach Sekunden eine Kette heraus, wer vor dem Gitter stehen bleibt, schon früher (W.tuer).
//   Vorbei     Vor dem Kampf zieht er zweimal nur durch (vorbeiziehen(), kampf/gang.js): feste Bahn, unverwundbar, ohne Leiste. Wer darauf steht, wird überrollt.
// Alles folgt einer Spur: Der Kopf zieht sie, die anderen kriechen genau hindurch, Hände und Füße stehen fest auf ihr. Gäste ziehen dieselbe Spur aus dem Ort des Kopfs.
// Körper: kriecher.js, Ketten: kette.js, Ziele, Treffer, Leiste und Netz: riese.js.
// marker.boss: { p, blick, mitte: [x, y, z], fels: { Tabelle der Außenwand und der Decke, gang_marker.py rundum() }, feld, wach, ausloeser }     umfeld (kampf/gang.js): { teil(name), beginnt(), vorbei() }
import * as T from 'drei';
import { Riese, V, r2, wd, klemm, glatt } from './riese.js?v=n0.130';
import { Kriecher } from './kriecher.js?v=n0.130';
import { Ketten } from './kette.js?v=n0.130';
import { einfaerben } from './ueberzug.js?v=n0.130';
import { figurAnziehen } from '../figuren56.js?v=n0.130';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.130';

export const W = {
  titel: 'Der Kettenzug', ruht: 'schleift wieder durch den Berg', leben: 3800, mehrSpieler: 0.6, zweite: 0.45, xp: 850, greift: 1.6,
  leib: 0.5, glied: 0.32, offen: 1.3, allein: 1.25, gift: 0.75, kugel: 0.95, zauber: 1.6, brand: 0.9, ferne: 1.6,      // Schaden je Stelle; allein: wenn nur noch einer übrig ist; ferne: Kugel und Zauber auf einen Leib, solange er sich verfangen hat
  zaeh: [2.0, 1.7, 1.45, 1.25, 1.1, 1, 0.9], wert: 0.075, bruch: 0.035,                                     // so viel hält ein Glied (Anteil am ganzen Leben, vorn mehr), so viel verliert er dazu je Befreitem
  anzahl: 8, groesse: 1.32, erster: 1.5, abstand: 2.25, vorn: 1.45, schritt: 1.5, hoch: 0.62,
  gehen: 3.7, schneller: 0.34, wenden: 2.1, umkreist: 3.6,
  kommt: { tempo: 8.5, schrei: 1.9 },
  hieb: { warn: 0.6, r: 1.25, nah: 2.3, schaden: 10, wucht: 0.9, pause: 1.5, dauer: 0.95 },
  rennen: { min: 5, weite: 19, warn: 1.05, tempo: 11, lang: 17, breite: 0.85, schaden: 25, wucht: 2.6, dauer: 0.7, pause: 7.5, hoch: 0.95 },
  baeumen: { min: 2.2, weite: 8, warn: 1.45, r: 2.5, ort: 0.5, schaden: 30, wucht: 2.8, welle: 11, tempo: 9.5, von: 2.2, bis: 11, breite: 1.0, dauer: 2.7, pause: 8 },
  kreis: { weite: 11, r: 3.35, tempo: 11.5, zieht: 1.05, eng: 1.45, schaden: 34, wucht: 2.4, haelt: 0.8, pause: 17, ab: 5 },
  schwanz: { weite: 3.4, warn: 0.85, fegt: 0.45, schaden: 20, wucht: 2.4, dauer: 1.9, pause: 7, bogen: 1.35 },
  sturz: { klettert: 8.5, sucht: 7, hoechstens: 3.2, warn: 1.25, faellt: 0.58, tempo: 15, r: 2.5, schaden: 32, wucht: 2.8, welle: 11, pause: 22, aus: 8 },
  greift_: { nach: 4, warn: 1.1, weit: 15, breite: 0.75, schaden: 17, wucht: 3.6, dauer: 1.7, pause: 9 },
  tuer: { ab: 25, nach: 1.6, weit: 20, breite: 1.15, wucht: 6.5, pause: 2.6 },                               // wer im Zugang vor dem Gitter stehen bleibt, den zieht er herein
  verfangen: 3.4, benommen: 1.7, phase: 2.1,
  rest: { dauer: 7.5, erst: 0.9, tempo: 4.6, leben: 0.03 }, faellt: 1.1, tot: 3.2,
};
const ZUSTAND = ['ruht', 'kommt', 'jagt', 'rennen', 'baeumen', 'kreis', 'schnuert', 'verfangen', 'schwanz', 'steigt', 'decke', 'sturz', 'greift', 'benommen', 'phase', 'tot', 'vorbei'];
const HOCH = V(0, 1, 0), zw = (a, b) => a + (b - a) * Math.random(), PI = Math.PI, ORDNER = new URL('../../../modelle/fjord/', import.meta.url).href;
const R_HALLE = 12, R_IN = 15, MITTE_R = 19.4, DURCH = [PI / 6, PI * 5 / 6, PI * 3 / 2];
const TON = [[0.78, 0.82, 0.95], [0.62, 0.7, 0.85], [0.9, 0.84, 0.88], [0.7, 0.74, 0.8]];

// ---------- Die Spur des Kopfs ----------
class Spur {
  constructor() { this.ds = 0.14; this.P = []; this.N = []; this.s0 = 0; this.kopf = V(); this.n = V(0, 1, 0); this.f = V(0, 0, 1); }
  // gerade nach hinten ausgelegt, l Meter lang; boden(x, z) hält sie am Grund
  neu(p, f, n, l, boden = null) { this.P = []; this.N = []; this.s0 = 0; const m = Math.ceil(l / this.ds); for (let i = m; i >= 0; i--) { const q = p.clone().addScaledVector(f, -i * this.ds); if (boden) q.y = boden(q.x, q.z); this.P.push(q); this.N.push(n.clone()); } this.kopf.copy(p); this.n.copy(n); this.f.copy(f); }
  get ende() { return this.s0 + (this.P.length - 1) * this.ds; }
  get S() { return this.ende + this.kopf.distanceTo(this.P[this.P.length - 1]); }
  weiter(p, n) {
    const l = this.P[this.P.length - 1], d0 = p.distanceTo(l); this.kopf.copy(p); this.n.copy(n); let a = l, na = this.N[this.N.length - 1], d = d0;
    while (d >= this.ds) { const k = this.ds / d; a = a.clone().lerp(p, k); na = na.clone().lerp(n, k).normalize(); this.P.push(a); this.N.push(na); d = p.distanceTo(a); }
    const q = this.P[Math.max(0, this.P.length - 4)]; if (q.distanceToSquared(p) > 0.04) this.f.copy(p).sub(q).normalize(); while (this.P.length > 260) { this.P.shift(); this.N.shift(); this.s0 += this.ds; }
  }
  an(s, p, n = null) {
    const e = this.ende; if (s >= this.S) { p.copy(this.kopf).addScaledVector(this.f, s - this.S); n?.copy(this.n); return p; }
    if (s > e) { const l = this.P.length - 1, u = (s - e) / Math.max(1e-4, this.S - e); p.lerpVectors(this.P[l], this.kopf, u); n?.lerpVectors(this.N[l], this.n, u); return p; }
    const x = Math.max(0, (s - this.s0) / this.ds), i = Math.min(this.P.length - 2, Math.floor(x)), u = Math.min(1, x - i); p.lerpVectors(this.P[i], this.P[i + 1], u); n?.lerpVectors(this.N[i], this.N[i + 1], u); return p;
  }
  // Stück ab Bogenlänge s abtrennen, als eigene Spur
  kopie(s) { const n = new Spur(), k = klemm(Math.floor((s - this.s0) / this.ds), 3, this.P.length - 1); n.P = this.P.slice(0, k + 1).map(p => p.clone()); n.N = this.N.slice(0, k + 1).map(p => p.clone()); n.s0 = this.s0; this.an(s, n.kopf, n.n); n.n.normalize(); this.an(s - 0.5, n.f); n.f.copy(n.kopf).sub(n.f).normalize(); return n; }
}

export class Kettenzug extends Riese {
  constructor(o) {
    super(o, { W, zustaende: ZUSTAND, vorsatz: 'kz_', glanz: {}, huelle: /^$/, punkte: Array.from({ length: W.anzahl - 1 }, (_, i) => `<q data-t="glied${i}"></q>`).join(''),
      teile: { ...Object.fromEntries(Array.from({ length: W.anzahl }, (_, i) => ['leib' + i, 0.55])), ...Object.fromEntries(Array.from({ length: W.anzahl - 1 }, (_, i) => ['glied' + i, 0.5])) } });
    this.mitte = V(...o.marker.mitte); this.stufe = o.stufe; this.fels = o.marker.fels; this.karte = o.karte; this.umfeld = null; this.lage_ = {};
  }

  async laden(loader) {
    this.obj = new T.Group(); this.obj.name = 'kettenzug'; this.szene.add(this.obj); this.N = {}; this.glanz = {}; this.ruheLage = {}; this.glieder = []; this.haltung = { neu() {}, tritt() {}, ruck() {} }; this.huelle = [];
    if (!this.umfeld?.teil) { const s = werkstoffe((await loader.loadAsync(ORDNER + 'gang_spiel.glb')).scene, 'gang_spiel.glb'); await werkstoffeBereit(); this.teil = n => { const k = s.getObjectByName(n)?.clone(true); if (!k) return new T.Group(); k.position.set(0, 0, 0); k.quaternion.identity(); k.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return k; }; } else this.teil = n => this.umfeld.teil(n);
    this.F = await Promise.all(Array.from({ length: W.anzahl }, async (_, i) => {
      const held = this.gegner.vorlage.klon(); await figurAnziehen(loader, held, 'leib'); held.innen.traverse(o => { if (o.isMesh) o.material = [].concat(o.material).map(m => m.clone())[0]; });
      const c = TON[i % TON.length], augen = [], haut = []; einfaerben(held, { Kleidung: [0.55, ...c.map(x => x * 0.75)], Haut: [0.6, 0.8, 0.92, 1.1], Haar: [0.6, 0.6, 0.65, 0.8] });
      held.innen.traverse(o => { if (!o.isMesh) return; const m = o.material; if (/^(auge|pupille)/i.test(m.name || '') || (/^Haut/.test(m.name || '') && m.emissiveMap)) { m.emissive.set('#a9d4ff'); m.emissiveIntensity = 2.2; augen.push(m); } else if (m.emissive) haut.push(m); });
      const g = i ? W.groesse * (0.96 + 0.08 * ((i * 0.37) % 1)) : W.erster, K = new Kriecher(held, g); this.szene.add(held.huelle); held.stufenMass = 1.1; held.glattBis = 0;
      const F = { i, K, held, g, augen, haut, k: 0, frei: 0, roll: 0, p: V(), f: V(0, 0, 1), n: V(0, 1, 0), fall: null, hell: 1, ph: (i * 0.41) % 1, kragen: this.teil('zug_kragen'), gurt: this.teil('zug_gurt') };
      for (const o of [F.kragen, F.gurt]) { this.obj.add(o); o.scale.setScalar(g * 1.06); } if (!i) { F.maske = this.teil('zug_maske'); F.maske.scale.setScalar(g * 1.12); this.obj.add(F.maske); } return F;
    }));
    this.G = Array.from({ length: W.anzahl - 1 }, () => { const o = { netz: this.teil('zug_glied_kalt'), glut: 0, p: V(), q: new T.Quaternion(), los: false, leucht: [] }; o.netz.scale.setScalar(2.4); this.obj.add(o.netz); o.netz.traverse(k => { if (k.isMesh) { k.material = k.material.clone(); k.material.emissive = new T.Color('#ff4a0a'); k.material.emissiveMap = null; k.material.emissiveIntensity = 0; o.leucht.push(k.material); } }); return o; });
    this.schein = new T.InstancedMesh(new T.PlaneGeometry(1, 1), this.scheinStoff(), W.anzahl - 1); this.schein.frustumCulled = false; this.schein.renderOrder = 3; this.obj.add(this.schein);
    this.ketten = new Ketten(this.szene, { glied: 0.23, reihen: [...this.G.map(() => ({ n: 7 })), { n: 16, dick: 1.15 }, { n: 34, dick: 1.1 }], boden: (x, z) => this.boden(x, z) }); this.ketten.zeigen(W.anzahl, false);
    if (this.stufe !== 'leicht') { this.licht = new T.PointLight('#a8b8ff', 0, 15, 1.7); this.szene.add(this.licht); }   // kalter Schein über dem Vorderen, damit man die Leiber im Dunkeln sieht
    this.anker = Array.from({ length: W.anzahl }, () => new T.Object3D());
    this.zieleBauen(); this.coll = []; this.colliderBauen(); this.leisteBauen(); this.leiste.classList.add('glieder'); this.warnBauen(); this.zuruecksetzen(true); return this;
  }
  get wach_() { return this.zustand !== 'ruht' && this.zustand !== 'vorbei'; }
  colliderBauen() {
    for (let i = 0; i < W.anzahl; i++) this.form('leib' + i, this.anker[i], 0.42, [0, 0.05, -0.15], [0, 0.05, 1.05], () => this.wach_);
    this.gliedK = this.G.map((g, i) => { const o = new T.Object3D(); this.form('glied' + i, o, 0.48, [0, 0, 0], null, () => this.wach_ && !g.los); return o; });
  }
  warnBauen() { const Z = this.fx.zeichen, farbe = '#8fd0ff'; this.warn = { kreis: Z.neu({ art: 'warn', r: 2 }), ring: Z.neu({ art: 'welle', farbe }), bahn: Z.neu({ art: 'bahn', breite: W.rennen.breite * 2 }), hieb: Z.neu({ art: 'warn', r: W.hieb.r }), zug: Z.neu({ art: 'bahn', breite: W.greift_.breite * 2 }) }; }

  neu() {
    this.T = { rennen: 2.5, baeumen: 1.2, kreis: 9, sturz: 14, schwanz: 3, greift: 0, hieb: 1 }; Object.assign(this, { bei: Array.from({ length: W.anzahl }, (_, i) => i), reste: [], schiene: null, hieb: null, ring: null, getroffen: null, ort: null, zieh: 0, heb: 0, feg: 0, wegT: 0, wartT: 0, tempoG: 0, seite: 1, kopfHoch: 0 });
    for (const z of this.alle) z.wert = z.voll = 1; for (const F of this.F) Object.assign(F, { k: 0, frei: 0, fall: null, hell: 1, liegt: 0 }); for (const g of this.G) { g.los = false; g.glut = 0; } this.ketten?.reihen.forEach((r, i) => { r.neu = true; r.an = i !== W.anzahl; });
    this.spur = new Spur(); const p = this.start.clone(), f = this.vorn(this.startBlick), dr = this.M.oben === false ? null : this.amFels(this.start); if (dr) { this.spur.neu(dr.p, f, dr.n, 26); this.biegen(dr.w, this.startBlick); } else this.spur.neu(p, f, HOCH, 26, (x, z) => this.boden(x, z)); this.umfeld?.vorbei?.();
  }

  // ---------- Fels: Außenwand und Decke des Rundgangs ----------
  pol(p) { const x = p.x - this.mitte.x, z = p.z - this.mitte.z; return { r: Math.hypot(x, z), w: Math.atan2(z, x) }; }
  xz(r, w, y = this.mitte.y) { return V(this.mitte.x + r * Math.cos(w), y, this.mitte.z + r * Math.sin(w)); }
  tab(t, n1, a, b) { const F = this.fels, i0 = ((Math.floor(a) % F.nw) + F.nw) % F.nw, i1 = (i0 + 1) % F.nw, u = a - Math.floor(a), k = klemm(b, 0, n1 - 1.001), j = Math.floor(k), v = k - j, L = (i, m) => t[i * n1 + m]; return (L(i0, j) * (1 - u) + L(i1, j) * u) * (1 - v) + (L(i0, j + 1) * (1 - u) + L(i1, j + 1) * u) * v; }
  wandR(w, y) { const F = this.fels, a = w / (2 * PI) * F.nw; let s = 0; for (const d of [-1, 0, 1]) s = Math.max(s, 0) + klemm(this.tab(F.wand, F.ny, a + d, (y - F.y0) / F.dy), 20, 25.2) / 3; return s; }
  deckeY(w, r) { const F = this.fels, a = w / (2 * PI) * F.nw; let s = 1e3; for (const d of [-1, 0, 1]) for (const e of [-0.6, 0, 0.6]) s = Math.min(s, Math.max(29.5, this.tab(F.decke, F.nr, a + d, (r - F.r0) / F.dr + e))); return s; }
  amFels(p) { const { w } = this.pol(p); return { p: this.xz(MITTE_R, w, this.deckeY(w, MITTE_R) - 0.12), n: V(0, -1, 0), w }; }
  // Spur an der Decke im Bogen zurücklegen, damit der ruhende Zug dem Gang folgt
  biegen(w, blick) { const r = Math.sign(wd(blick, Math.atan2(-Math.sin(w), Math.cos(w)))) >= 0 ? 1 : -1, d = Math.sign(this.vorn(blick).dot(V(-Math.sin(w), 0, Math.cos(w)))) || r, P = this.spur.P, m = P.length - 1; P.forEach((p, i) => { const a = w - d * (m - i) * this.spur.ds / MITTE_R; p.copy(this.xz(MITTE_R, a, this.deckeY(a, MITTE_R) - 0.12)); }); this.spur.f.copy(P[m]).sub(P[m - 3]).normalize(); this.spur.kopf.copy(P[m]); this.seite = d; }
  // Kann der Kopf hier auf dem Boden kriechen?
  frei(x, z) {
    const dx = x - this.mitte.x, dz = z - this.mitte.z, r = Math.hypot(dx, dz), w = Math.atan2(dz, dx); if (r < R_HALLE - 1) return true; if (r > R_IN + 0.9 && r < this.wandR(w, 25) - 1.15) return true;
    return r < R_IN + 1.2 && r > 8 && DURCH.some(d => { const l = dx * Math.cos(d) + dz * Math.sin(d), q = Math.abs(-dx * Math.sin(d) + dz * Math.cos(d)); return l > 0 && q < 1.5; });
  }
  zone(p) { const { r } = this.pol(p); return r < R_HALLE - 0.4 ? 'halle' : r > R_IN ? 'rund' : 'durch'; }
  // Nächster Punkt auf dem Weg von a nach b: im Gang im Bogen, zwischen Halle und Gang durch den günstigsten Durchgang
  wegpunkt(a, b) {
    const A = this.pol(a), B = this.pol(b), za = this.zone(a), zb = this.zone(b); if ((za === 'halle' && zb === 'halle') || a.distanceTo(b) < 2.4) return b;
    const bogen = (w, r) => { const d = wd(w, A.w); if (Math.abs(d) < 0.32) return null; const s = klemm(d, -0.42, 0.42); return this.xz(klemm(A.r + (MITTE_R - A.r) * 0.6, R_IN + 1.6, 22.2), A.w + s); };
    if (za === 'rund' && zb === 'rund') return bogen(B.w) || b;
    let best = null, k = 1e9; for (const d of DURCH) { const l = (za === 'halle' ? a.distanceTo(this.xz(11, d)) : Math.abs(wd(d, A.w)) * MITTE_R) + (zb === 'halle' ? b.distanceTo(this.xz(11, d)) : Math.abs(wd(d, B.w)) * MITTE_R); if (l < k) { k = l; best = d; } }
    if (za === 'durch') return zb === 'rund' || (zb === 'durch' && B.r > A.r) ? this.xz(R_IN + 2.6, best) : this.xz(9, best);
    if (za === 'halle') return Math.abs(wd(best, A.w)) < 0.22 && A.r > 7.5 ? this.xz(R_IN + 1.5, best) : this.xz(9.2, best); return bogen(best) || this.xz(R_HALLE - 1.5, best);
  }
  // Wer in einer Nische, in einem Gang hinaus oder erhöht steht, den erreicht er nicht mit dem Leib
  vorTuer(p) { return this.pol(p).r > W.tuer.ab; }
  fern(h) { const { r, w } = this.pol(h.fuss); return r > this.wandR(w, 25) - 1.0 || r > 23.4 || h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > 1.0; }

  // ---------- Kriechen ----------
  get laenge() { return this.bei.length; }
  get kopf() { return this.spur.kopf; }
  // Kopf Z (Zug oder Reststück) mit Tempo v in Richtung ziel lenken
  lenken(Z, ziel, v, dt, wenden = W.wenden) {
    const s = Z.spur, k = s.kopf, soll = Math.atan2(ziel.x - k.x, ziel.z - k.z), ist = Math.atan2(s.f.x, s.f.z), m = wenden * dt; let b = ist + klemm(wd(soll, ist), -m, m), best = null;
    for (const a of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.1, -1.1, 1.5, -1.5, 2.1, -2.1, 2.8]) { const x = k.x + Math.sin(b + a) * 0.9, z = k.z + Math.cos(b + a) * 0.9; if (this.frei(x, z)) { best = b + a; break; } } b = best ?? soll;
    const p = V(k.x + Math.sin(b) * v * dt, 0, k.z + Math.cos(b) * v * dt); p.y = this.boden(p.x, p.z); s.f.set(Math.sin(b), 0, Math.cos(b)); s.weiter(p, HOCH); s.f.set(Math.sin(b), 0, Math.cos(b));
  }
  // Feste Bahn: Punkte { p, n }, geglättet; der Kopf fährt sie mit tempo ab. Gibt true, wenn er am Ende ist
  bahnLegen(P, tempo) { const A = [{ p: this.kopf.clone(), n: this.spur.n.clone() }, ...P], c = new T.CatmullRomCurve3(A.map(a => a.p), false, 'centripetal'); c.arcLengthDivisions = Math.max(200, P.length * 6); const l = c.getLength(), m = Math.max(8, Math.ceil(l / 0.3)), Q = []; const laengen = [0]; for (let i = 1; i < A.length; i++) laengen.push(laengen[i - 1] + A[i].p.distanceTo(A[i - 1].p)); for (let i = 0; i <= m; i++) { const p = c.getPointAt(i / m), s = i / m * laengen[laengen.length - 1]; let j = 0; while (j < A.length - 2 && laengen[j + 1] < s) j++; Q.push({ p, n: A[j].n.clone().lerp(A[j + 1].n, klemm((s - laengen[j]) / Math.max(1e-3, laengen[j + 1] - laengen[j]), 0, 1)).normalize() }); } this.schiene = { Q, l, s: 0, tempo }; return l; }
  fahren(dt, tempo = null) { const B = this.schiene; if (!B) return true; B.s = Math.min(B.l, B.s + (tempo ?? B.tempo) * dt); const x = B.s / B.l * (B.Q.length - 1), i = Math.min(B.Q.length - 2, Math.floor(x)), u = x - i; this.spur.weiter(B.Q[i].p.clone().lerp(B.Q[i + 1].p, u), B.Q[i].n.clone().lerp(B.Q[i + 1].n, u).normalize()); if (B.s >= B.l) { this.schiene = null; return true; } return false; }
  wandpunkt(w, y, ab = 0.12) { const r = this.wandR(w, y) - ab; return { p: this.xz(r, w, y), n: V(-Math.cos(w), 0, -Math.sin(w)) }; }
  deckenpunkt(w, r = MITTE_R) { return { p: this.xz(r, w, this.deckeY(w, r) - 0.12), n: V(0, -1, 0) }; }
  glatteWand(w) { return Math.max(...[24.6, 26, 27.4, 29].map(y => this.tab(this.fels.wand, this.fels.ny, w / (2 * PI) * this.fels.nw, (y - this.fels.y0) / this.fels.dy))) < 25.1; }
  // Vom Boden über die Außenwand an die Decke
  hinauf() {
    const A = this.pol(this.kopf), t = V(-Math.sin(A.w), 0, Math.cos(A.w)), d = this.seite = Math.sign(this.spur.f.dot(t)) || 1; let w = A.w + d * 0.2; for (let i = 0; i < 24 && !this.glatteWand(w); i++) w += d * 0.05; const P = []; const weit = Math.abs(w - A.w);
    for (let a = 0.18; a < weit - 0.1; a += 0.18) { const p = this.xz(klemm(A.r + (21.5 - A.r) * a / weit, R_IN + 1.3, 22), A.w + d * a); p.y = this.boden(p.x, p.z); P.push({ p, n: HOCH }); }
    const f = this.xz(this.wandR(w, 24.6) - 0.75, w); f.y = this.boden(f.x, f.z); P.push({ p: f, n: V(-Math.cos(w), 1, -Math.sin(w)).normalize() }); let y = f.y + 0.9, v = w + d * 0.02; for (; y < this.deckeY(v, 22) - 1; y += 1.1) { v += d * 0.018; P.push(this.wandpunkt(v, y)); } v += d * 0.03; const o = this.deckenpunkt(v, 22.1); o.p.y -= 0.35; o.n.set(-Math.cos(v), -1.2, -Math.sin(v)).normalize(); P.push(o); v += d * 0.05; P.push(this.deckenpunkt(v, 20.6)); v += d * 0.08; P.push(this.deckenpunkt(v)); return P;
  }
  // Von der Decke senkrecht auf ziel, unten ein Stück weiter
  hinab(ziel) {
    const A = this.pol(ziel), t = V(-Math.sin(A.w), 0, Math.cos(A.w)), d = this.seite, P = [], ob = this.deckeY(A.w, klemm(A.r, 16.5, 21.5)), b = this.boden(ziel.x, ziel.z), v = t.clone().multiplyScalar(d); P.push({ p: V(ziel.x, ob - 1.3, ziel.z), n: v.clone().multiplyScalar(1).setY(-0.5).normalize() });
    for (let y = ob - 2.6; y > b + 1.4; y -= 1.3) P.push({ p: V(ziel.x, y, ziel.z), n: v.clone() }); P.push({ p: V(ziel.x + v.x * 0.25, b + 0.35, ziel.z + v.z * 0.25), n: v.clone().setY(1).normalize() });
    for (let l = 1.2; l <= W.sturz.aus; l += 1.2) { const p = this.xz(klemm(A.r + (MITTE_R - A.r) * l / W.sturz.aus, 16.4, 22), A.w + d * l / A.r); p.y = this.boden(p.x, p.z); P.push({ p, n: HOCH }); } return P;
  }
  // Ein Punkt des Zugs liegt so nah an h (waagrecht, am Boden)
  beruehrt(h, breite, bis = 99) { const q = V(), l = Math.min(this.spur.S, W.vorn + Math.min(bis, this.laenge) * W.abstand); for (let s = 0; s < l; s += 0.55) { this.spur.an(this.spur.S - s, q); this.ziehen(q); const dx = h.fuss.x - q.x, dz = h.fuss.z - q.z; if (Math.hypot(dx, dz) < breite && Math.abs(q.y - h.fuss.y) < 1.1) return { dx, dz, y: q.y }; } return null; }

  // ---------- Ablauf ----------
  erwachen() {
    if (this.zustand !== 'ruht' || this.tot || this.gast) return; this.kampf = true; this.umfeld?.beginnt?.(); this.setze('kommt'); this.zt = 0; this.ton('kz_schleifen', { pegel: 1.1 }); this.melden(W.titel, 'Etwas schleift über die Decke');
    const h = (this.gegner._helden || []).find(h => !h.tot) || null, H = h ? this.pol(h.fuss) : { w: PI / 2 }, A = this.pol(this.kopf); let d = this.seite, weg = ((wd(H.w, A.w) * d) % (2 * PI) + 2 * PI) % (2 * PI), lang = Math.max(0.7, weg - 0.55), P = []; for (let a = 0.15; a < lang; a += 0.12) P.push(this.deckenpunkt(A.w + d * a));
    let w = A.w + d * lang; for (let i = 0; i < 12 && !this.glatteWand(w); i++) { w += d * 0.05; P.push(this.deckenpunkt(w)); } w += d * 0.06; P.push(this.deckenpunkt(w, 21)); w += d * 0.05; const o = this.deckenpunkt(w, 22.2); o.p.y -= 0.35; o.n.set(-Math.cos(w), -1, -Math.sin(w)).normalize(); P.push(o); for (let y = o.p.y - 0.9; y > 25.6; y -= 1.1) { w += d * 0.012; P.push(this.wandpunkt(w, y)); }
    w += d * 0.03; const f = this.xz(this.wandR(w, 24.6) - 0.8, w); f.y = this.boden(f.x, f.z); P.push({ p: f, n: V(-Math.cos(w), 1, -Math.sin(w)).normalize() }); for (const [a, r] of [[0.07, 21.6], [0.13, 20.6]]) { const p = this.xz(r, w + d * a); p.y = this.boden(p.x, p.z); P.push({ p, n: HOCH }); } this.bahnLegen(P, W.kommt.tempo);
  }
  // Er zieht nur vorbei: feste Bahn [[x, y, z, nx, ny, nz], …], ohne Kampf. Wer im Weg steht, wird überrollt. ende(): er ist fort
  vorbeiziehen(P, { tempo = 9, breite = 0.95, schaden = 25, wucht = 2.6, ende = null } = {}) {
    if (this.zustand !== 'ruht' || this.tot || this.gast) return false; const A = P.map(q => ({ p: V(q[0], q[1], q[2]), n: V(q[3], q[4], q[5]).normalize() }));
    this.spur.neu(A[0].p, A[1].p.clone().sub(A[0].p).normalize(), A[0].n, 26); for (const r of this.ketten.reihen) r.neu = true; this.setze('vorbei'); this.zt = 0; this.getroffen = new Set(); this.fahrt = { breite, hoch: W.rennen.hoch, schaden, wucht, ende }; this.bahnLegen(A.slice(1), tempo); return true;
  }
  rechnen(dt, ctx) {
    if (this.zustand !== 'vorbei') return super.rechnen(dt, ctx); this.zt += dt; const S = this.fahrt; if (this.fahren(dt)) { this.zuruecksetzen(true); S.ende?.(); return; }
    this.p.copy(this.kopf); this.blick = Math.atan2(this.spur.f.x, this.spur.f.z); this.ueberrollen(this.helden(ctx).filter(h => !h.tot), S);
  }
  // Weit weg von allen, die gerade spielen, schläft er ungezeichnet
  get fernab() { const h = this.gegner.kamera?.position; return this.zustand === 'ruht' && !!h && h.distanceTo(this.kopf) > 48; }
  get wild() { return (this.phase2 ? 1.2 : 1) * (1 + 0.05 * (W.anzahl - this.laenge)); }
  get tempo() { return (W.gehen + W.schneller * (W.anzahl - this.laenge)) * (this.phase2 ? 1.12 : 1) * (this.langsamBis > this.uhr ? 0.6 : 1); }
  denken(dt, { lebend, ziel }) {
    const t = this.zt, k = this.kopf, z = ziel.fuss, d = Math.hypot(z.x - k.x, z.z - k.z), Z = this.zustand, F = this.T, f = dt * this.wild * (1 + 0.1 * (this.spieler - 1)); for (const n in F) if (n !== 'hieb') F[n] -= f; F.hieb -= dt;
    this.p.copy(k); this.blick = Math.atan2(this.spur.f.x, this.spur.f.z); const los = n => { F[n] = W[n === 'greift' ? 'greift_' : n].pause; this.setze(n); this.zt = 0; this.getroffen = new Set(); this.ring = null; this.ort = null; }, jagen = () => { this.setze('jagt'); this.zt = 0; this.ring = null; }, winkel = Math.abs(wd(Math.atan2(z.x - k.x, z.z - k.z), this.blick));
    this.resteDenken(dt, lebend); this.hiebDenken(dt, lebend, ['jagt', 'schwanz', 'verfangen', 'kreis'].includes(Z)); this.wegT = this.fern(ziel) ? this.wegT + dt : Math.max(0, this.wegT - 2 * dt);
    switch (Z) {
      case 'kommt': if (this.schiene) { this.fahren(dt); if (!this.schiene) { this.zt = 0; this.ton('kz_schrei', { pegel: 1.2 }); this.melden(W.titel, 'Das hinterste Glied glüht, da ist das Eisen spröde'); } } else if (t > W.kommt.schrei) jagen(); break;
      case 'jagt': {
        const S = W, n = this.laenge, am = this.zone(k), bz = this.zone(z), gleich = am === bz && am !== 'durch';
        const vorTuer = this.vorTuer(z), G = vorTuer ? S.tuer : S.greift_;
        if (this.wegT > G.nach && F.greift < 0 && d < G.weit && this.sicht(k, z)) { los('greift'); if (vorTuer) F.greift = G.pause; break; }
        if (F.kreis < 0 && n >= S.kreis.ab && gleich && !this.fern(ziel) && d < S.kreis.weite && this.kreisOrt(z)) { los('kreis'); this.ort = this.kreisOrt(z); this.kreisLegen(); this.ton('kz_schleifen', { pegel: 1.2 }); break; }
        if (F.sturz < 0 && am === 'rund' && bz === 'rund' && this.spur.f.y < 0.1) { los('sturz'); this.setze('steigt'); this.zt = 0; this.bahnLegen(this.hinauf(), S.sturz.klettert); this.ton('kz_schleifen', { pegel: 1 }); break; }
        if (F.rennen < 0 && gleich && d > S.rennen.min && d < S.rennen.weite && winkel < 0.75 && !this.fern(ziel) && this.sicht(k, z)) { los('rennen'); this.ton('kz_schrei', { pegel: 0.9, tief: -2 }); break; }
        if (F.baeumen < 0 && gleich && d > S.baeumen.min && d < S.baeumen.weite && winkel < 0.6 && !this.fern(ziel)) { los('baeumen'); this.ton('kz_aechzen', { pegel: 1.1 }); break; }
        if (F.schwanz < 0 && n >= 5 && lebend.some(h => this.amSchwanz(h))) { los('schwanz'); const h = lebend.find(h => this.amSchwanz(h)); this.fegSeite = this.schwanzSeite(h); this.ton('kz_aechzen', { pegel: 0.9, tief: -3 }); break; }
        // Dicht dran umkreist er, sonst kommt er näher
        let q = this.fern(ziel) ? this.xz(21.2, this.pol(z).w) : z; if (gleich && d < S.umkreist + 1.6) { const a = Math.atan2(k.x - z.x, k.z - z.z), s = Math.sign(this.spur.f.x * Math.cos(a) - this.spur.f.z * Math.sin(a)) || 1; q = V(z.x + Math.sin(a + s * 0.75) * S.umkreist, 0, z.z + Math.cos(a + s * 0.75) * S.umkreist); } else q = this.wegpunkt(k, q);
        // Zum Rennen braucht er Anlauf: erst ein Stück fort, dann herum
        if (F.rennen < 0 && gleich && !this.fern(ziel) && (this.anlauf || d < S.rennen.min)) { this.anlauf = d < S.rennen.min + 2.5 && t < 60; const A = this.pol(k), B = this.pol(z), s = Math.sign(wd(A.w, B.w)) || this.seite; q = am === 'rund' ? this.xz(MITTE_R, A.w + s * 0.35) : V(k.x + (k.x - z.x), 0, k.z + (k.z - z.z)); } else this.anlauf = false;
        this.tempoG += (this.tempo - this.tempoG) * Math.min(1, dt * 3); this.lenken(this, q, this.tempoG, dt); break;
      }
      case 'rennen': {
        const S = W.rennen; if (t < S.warn) { if (t < S.warn - 0.25) this.lenken(this, z, 0.9, dt, 2.6); this.ort = null; break; } this.ort ||= { von: k.clone(), blick: this.blick };
        const lauf = (t - S.warn) * S.tempo; if (lauf < S.lang) { const v = S.tempo * klemm((t - S.warn) / 0.25, 0.35, 1); this.lenken(this, V(k.x + Math.sin(this.ort.blick) * 5, 0, k.z + Math.cos(this.ort.blick) * 5), v, dt, 1.2); this.ueberrollen(lebend, S); } else if (lauf > S.lang + S.dauer * S.tempo) { jagen(); this.tempoG = 2; } else { this.lenken(this, V(k.x + this.spur.f.x * 4, 0, k.z + this.spur.f.z * 4), S.tempo * 0.35, dt); this.ueberrollen(lebend, S); } break;
      }
      case 'baeumen': {
        const S = W.baeumen; if (t < S.warn - 0.4) this.lenken(this, z, d > 3 ? 1.9 : 0.4, dt, 2.2);
        if (t >= S.warn) { if (!this.ring) { const m = this.schlagOrt(); this.ring = { mitte: m, getroffen: new Set() }; for (const h of lebend) if (Math.hypot(h.fuss.x - m.x, h.fuss.z - m.z) < S.r + 0.3 && (this.amBoden(h) || this.stehtErhoeht(h))) this.ring.getroffen.add(h.id ?? 'ich'); this.kreis(m, S.r, S.schaden, S.wucht, lebend); } const r = S.von + (t - S.warn) * S.tempo; if (r < S.bis) this.welle(this.ring, r, S.breite, S.welle, 1.2, lebend); }
        if (t > S.dauer) jagen(); break;
      }
      case 'kreis': if (this.fahren(dt)) { this.setze('schnuert'); this.zt = 0; this.ton('kz_aechzen', { pegel: 1.2 }); } break;
      case 'schnuert': {
        const S = W.kreis; if (t >= S.zieht && !this.getroffen.has('zu')) { this.getroffen.add('zu'); const o = this.ort; for (const h of lebend) if (Math.hypot(h.fuss.x - o.x, h.fuss.z - o.z) < S.r - 0.35 && h.fuss.y - this.boden(h.fuss.x, h.fuss.z) < 1.2) { this.treffen(h, S.schaden, V(zw(-1, 1), 0, zw(-1, 1)), S.wucht); } this.ton('kz_schlag', { pegel: 1.2 }); this.wackeln(o, 9); }
        if (t > S.zieht + S.haelt) { this.setze('verfangen'); this.zt = 0; this.melden('Er hat sich verfangen', 'Jetzt glühen alle Glieder'); } break;
      }
      case 'verfangen': if (t > W.verfangen) { this.ort = null; jagen(); this.tempoG = 0; } break;
      case 'schwanz': { const S = W.schwanz; if (t >= S.warn && !this.getroffen.has('ja')) { this.getroffen.add('ja'); const a = this.schwanzAnker(); for (const h of lebend) if (this.amSchwanz(h, 0.6) && h.fuss.y - this.boden(h.fuss.x, h.fuss.z) < 1.0) this.treffen(h, S.schaden, V(h.fuss.x - a.x, 0, h.fuss.z - a.z), S.wucht); this.ton('kz_schlag', { p: a, pegel: 1 }); } if (t > S.dauer) jagen(); else if (t < S.warn) this.lenken(this, V(k.x + this.spur.f.x * 4, 0, k.z + this.spur.f.z * 4), 1.0, dt); break; }
      case 'steigt': if (this.fahren(dt)) { this.setze('decke'); this.zt = 0; } break;
      case 'decke': {
        const S = W.sturz, A = this.pol(k), B = this.pol(z), v = wd(B.w, A.w), da = Math.abs(v) * MITTE_R < 1.4 && this.zone(z) === 'rund'; if (da || t > S.hoechstens) { const w = da ? B.w : A.w + this.seite * 0.12, r = da ? klemm(B.r, 16.6, 22) : MITTE_R; this.ort = this.xz(r, w); this.ort.y = this.boden(this.ort.x, this.ort.z); this.setze('sturz'); this.zt = 0; this.getroffen = new Set(); this.ring = null; this.ton('kz_schrei', { pegel: 0.8, tief: -4 }); this.wartP = k.clone(); break; }
        const s = Math.sign(v) || 1; if (s !== this.seite && Math.abs(v) < 2.2) this.seite = s; const w = A.w + this.seite * 0.12, q = this.deckenpunkt(w, klemm(A.r + (MITTE_R - A.r) * 0.2, 17, 21.5)), r = q.p.clone().sub(k).normalize(), p = k.clone().addScaledVector(r, S.sucht * dt); this.spur.weiter(p, q.n); break;
      }
      case 'sturz': {
        const S = W.sturz; if (t < S.warn - S.faellt) { const q = this.deckenpunkt(this.pol(this.ort).w, klemm(this.pol(this.ort).r, 16.5, 21.5)), r = q.p.clone().sub(k), l = r.length(); if (l > 0.15) this.spur.weiter(k.clone().addScaledVector(r, Math.min(1, 6 * dt / l)), q.n); break; }
        if (!this.schiene && !this.ring) { this.bahnLegen(this.hinab(this.ort), S.tempo); this.ring = { mitte: this.ort.clone(), getroffen: new Set(), da: false }; } if (this.schiene) this.fahren(dt, S.tempo * klemm(0.35 + (t - S.warn + S.faellt) * 1.9, 0.35, 1.15));
        if (this.ring && !this.ring.da && (k.y < this.ort.y + 0.8 || t > S.warn + 0.4)) { this.ring.da = true; this.ring.t = t; for (const h of lebend) if (Math.hypot(h.fuss.x - this.ort.x, h.fuss.z - this.ort.z) < S.r + 0.3) this.ring.getroffen.add(h.id ?? 'ich'); this.kreis(this.ort, S.r, S.schaden, S.wucht, lebend); }
        if (this.ring?.da) { const r = W.baeumen.von + (t - this.ring.t) * W.baeumen.tempo; if (r < W.baeumen.bis) this.welle(this.ring, r, W.baeumen.breite, S.welle, 1.2, lebend); } if (!this.schiene && this.ring?.da && t > S.warn + 1.0) { this.ring = null; this.setze('verfangen'); this.zt = 0; this.melden('Er hat sich verfangen', 'Jetzt glühen alle Glieder'); } break;
      }
      case 'greift': {
        const S = this.ort && this.vorTuer(this.ort) ? { ...W.greift_, breite: W.tuer.breite, wucht: W.tuer.wucht } : W.greift_; if (t < S.warn * 0.75) { this.lenken(this, z, 0.3, dt, 3); this.ort = z.clone(); } if (t >= S.warn && !this.getroffen.has('ja') && this.ort) { this.getroffen.add('ja'); const r = this.ort.clone().sub(k).setY(0), l = r.length(); r.normalize(); for (const h of lebend) { const dx = h.fuss.x - k.x, dz = h.fuss.z - k.z, a = dx * r.x + dz * r.z; if (a > -0.3 && a < l + 1.4 && Math.abs(dx * r.z - dz * r.x) < S.breite + 0.25 && h.fuss.y - this.boden(h.fuss.x, h.fuss.z) < 3.2) { this.treffen(h, S.schaden, r.clone().negate(), S.wucht); this.wegT = 0; } } this.ton('kette_schlag', { p: this.ort, pegel: 1.1, tief: 3 }); } if (t > S.dauer) { this.wegT = Math.min(this.wegT, S.nach - 0.5); jagen(); } break;
      }
      case 'benommen': if (this.oben) { this.runter(); break; } if (t > W.benommen) jagen(); break;
      case 'phase': if (t > W.phase) { this.T.sturz = Math.min(this.T.sturz, 2); jagen(); } break;
    }
  }
  sicht(a, b) { const d = b.clone().sub(a).setY(0), l = d.length(), n = Math.ceil(l / 0.8); for (let i = 1; i < n; i++) { const x = a.x + d.x * i / n, z = a.z + d.z * i / n, r = Math.hypot(x - this.mitte.x, z - this.mitte.z); if (r > R_HALLE - 0.2 && r < R_IN + 0.1 && !this.frei(x, z)) return false; } return true; }
  get oben() { return this.spur.n.y < 0.5; }
  schlagOrt() { const q = this.kopf.clone().addScaledVector(this.spur.f, W.baeumen.ort); q.y = this.boden(q.x, q.z); return q; }
  ueberrollen(lebend, S) { for (const h of lebend) { const k = h.id ?? 'ich'; if (this.getroffen.has(k)) continue; const b = this.beruehrt(h, S.breite + 0.3); if (!b || h.fuss.y - b.y > S.hoch) continue; this.getroffen.add(k); const f = this.spur.f, s = Math.sign(b.dx * f.z - b.dz * f.x) || 1; this.treffen(h, S.schaden, V(f.z * s + f.x * 0.6, 0, -f.x * s + f.z * 0.6), S.wucht); this.ton('kz_schlag', { p: h.fuss, pegel: 0.9 }); } }
  // Einkreisen: Mitte so legen, dass der Kreis zwischen die Wände passt
  kreisOrt(z) { const { r, w } = this.pol(z), R0 = W.kreis.r; let q = r; if (r < R_HALLE) q = Math.min(r, R_HALLE - 1.1 - R0); else { const a = R_IN + 0.9 + R0, b = this.wandR(w, 25) - 1.1 - R0; q = klemm(r, Math.min(a, (a + b) / 2), Math.max(b, (a + b) / 2)); if (Math.abs(q - r) > 1.6) return null; } const p = this.xz(q, w); p.y = this.boden(p.x, p.z); return p; }
  kreisLegen() {
    const o = this.ort, k = this.kopf, R0 = W.kreis.r, dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz), f = this.spur.f, s = Math.sign(dx * f.z - dz * f.x) >= 0 ? -1 : 1; let a = Math.atan2(dz, dx); const P = [], ein = d > R0 ? Math.acos(klemm(R0 / d, 0, 1)) : 0; const dir = s; a += dir * ein; const n = Math.ceil((this.laenge * W.abstand + 1) / R0 / 0.22) + 3;
    for (let i = 0; i < n; i++) { const w = a + dir * i * 0.22, r = R0 * (d < R0 ? Math.min(1, (d + (R0 - d) * i / 5) / R0) : 1), p = V(o.x + Math.cos(w) * r, 0, o.z + Math.sin(w) * r); p.y = this.boden(p.x, p.z); P.push({ p, n: HOCH }); } if (P[0].p.distanceTo(k) < 0.4) P.shift(); this.bahnLegen(P, W.kreis.tempo);
  }
  // Beim Zuschnüren rücken alle Punkte zur Mitte
  ziehen(q) { if (!(this.zieh > 0.001) || !this.ort) return q; const dx = q.x - this.ort.x, dz = q.z - this.ort.z, r = Math.hypot(dx, dz) || 1e-3; if (r > W.kreis.r + 1.6) return q; const n = r + (Math.max(W.kreis.eng, r - (W.kreis.r - W.kreis.eng)) - r) * this.zieh; q.x = this.ort.x + dx / r * n; q.z = this.ort.z + dz / r * n; return q; }
  schwanzAnker() { return this.spur.an(this.spur.S - W.vorn - Math.max(0, this.laenge - 3.6) * W.abstand, V()); }
  amSchwanz(h, mehr = 0) { if (this.laenge < 5) return false; const a = this.schwanzAnker(), e = this.spur.an(this.spur.S - W.vorn - this.laenge * W.abstand, V()), d = Math.hypot(h.fuss.x - a.x, h.fuss.z - a.z), r = e.sub(a), w = Math.abs(wd(Math.atan2(h.fuss.x - a.x, h.fuss.z - a.z), Math.atan2(r.x, r.z))); return d < W.schwanz.weite + 1.6 + mehr && w < W.schwanz.bogen + 0.2; }
  schwanzSeite(h) { const a = this.schwanzAnker(), e = this.spur.an(this.spur.S - W.vorn - this.laenge * W.abstand, V()).sub(a); return Math.sign(wd(Math.atan2(h.fuss.x - a.x, h.fuss.z - a.z), Math.atan2(e.x, e.z))) || 1; }
  // Vom Fels herunterkommen, wenn ihn oben ein Bruch erwischt
  runter() { const q = this.xz(klemm(this.pol(this.kopf).r, 17, 21), this.pol(this.kopf).w + this.seite * 0.05); q.y = this.boden(q.x, q.z); this.ort = q; this.setze('sturz'); this.zt = W.sturz.warn - W.sturz.faellt - 0.35; this.ring = null; this.getroffen = new Set(); }

  // Hiebe der einzelnen Leiber
  hiebDenken(dt, lebend, darf) {
    const S = W.hieb, H = this.hieb; if (H) { H.t += dt; if (H.t >= S.warn && !H.da) { H.da = true; for (const h of lebend) if (Math.hypot(h.fuss.x - H.p.x, h.fuss.z - H.p.z) < S.r + 0.25 && Math.abs(h.fuss.y - H.p.y) < 1.3) this.treffen(h, S.schaden, V(h.fuss.x - this.F[H.i].p.x, 0, h.fuss.z - this.F[H.i].p.z), S.wucht); this.ton('kz_hieb', { p: H.p, pegel: 0.8 }); } if (H.t > S.dauer || this.F[H.i].k > 0.1) this.hieb = null; return; }
    if (this.T.hieb > 0) return; const an = [...(darf && !this.oben ? this.bei : []), ...this.reste.filter(r => r.t > W.rest.erst && !r.aus).flatMap(r => r.bei)]; let b = null, m = S.nah;
    for (const h of lebend) for (const i of an) { const F = this.F[i], x = F.p.x + F.f.x * 0.8, z = F.p.z + F.f.z * 0.8, d = Math.hypot(h.fuss.x - x, h.fuss.z - z); if (d < m && Math.abs(h.fuss.y - F.p.y) < 1.5) { m = d; b = { i, t: 0, p: h.fuss.clone(), da: false, s: (h.fuss.x - x) * F.f.z - (h.fuss.z - z) * F.f.x > 0 ? 0 : 1 }; } }
    if (b) { this.hieb = b; this.T.hieb = S.pause / Math.sqrt(this.wild) * (this.spieler > 1 ? 0.75 : 1); this.ton('kz_atem', { p: b.p, pegel: 0.7 }); }
  }

  // ---------- Abgetrennte Stücke ----------
  // Glied g bricht: alles hinter ihm gehört nicht mehr dazu
  teilen(g, still = false) {
    const j = this.bei.indexOf(g); if (j < 0 || j === this.bei.length - 1) return null; const hinten = this.bei.slice(j + 1); this.bei = this.bei.slice(0, j + 1); this.G[g].los = true;
    const s = this.spur.S - (j + 1) * W.abstand, R0 = { bei: hinten, spur: this.spur.kopie(s), t: 0, aus: false, ausT: 0, tempoG: 0, leben: W.rest.leben * this.lebenMax * hinten.length }; if (hinten.length < 2 || this.oben || R0.spur.n.y < 0.7) { R0.aus = true; }
    this.reste.push(R0); if (!still) { const p = this.G[g].p.clone(); this.fx.splitter?.(p, { n: 34, farbe: '#4a5058', tempo: 6, dauer: 1.2, groesse: 0.07 }); this.fx.funken?.(p, '#bfe4ff', 22, 4.2, 0.6); this.fx.ring?.(p.clone().setY(this.boden(p.x, p.z) + 0.04), '#cfe8ff', 2.8, 0.7); this.wackeln(p, 8); } return hinten;
  }
  bricht(z) {
    if (!z.name.startsWith('glied')) return; const g = +z.name.slice(5), n = this.teilen(g); z.tot = true; if (!n) return; for (const i of n) if (i < W.anzahl - 1 && i !== g) { const q = this.ziel['glied' + i]; q.tot = true; }
    this.leben = Math.max(1, this.leben - this.lebenMax * W.bruch * n.length); this.ton('ring_bricht', { p: this.G[g].p, pegel: 1.2 }); this.ton('kz_schrei', { pegel: 1.0, tief: 2 });
    this.melden(n.length > 1 ? `${['', '', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben'][n.length]} sind ab` : 'Einer ist frei', this.bei.length > 1 ? `Noch ${this.bei.length === 2 ? 'zwei' : ['', '', '', 'drei', 'vier', 'fünf', 'sechs', 'sieben'][this.bei.length]} an der Kette` : 'Nur der Vorderste ist noch übrig');
    this.schiene = null; this.ring = null; this.hieb = null; if (!this.tot) { this.setze('benommen'); this.zt = 0; }
  }
  resteDenken(dt, lebend) {
    for (const R0 of this.reste) { R0.t += dt; if (R0.aus) { R0.ausT += dt; continue; } if (R0.t > W.rest.dauer || R0.leben <= 0) { this.restEnde(R0); continue; } if (R0.t < W.rest.erst) continue;
      const k = R0.spur.kopf, h = lebend.reduce((a, b) => (a.fuss.distanceTo(k) < b.fuss.distanceTo(k) ? a : b)), z = h.fuss, d = Math.hypot(z.x - k.x, z.z - k.z); let q = this.wegpunkt(k, z); if (d < 3.4) { const a = Math.atan2(k.x - z.x, k.z - z.z); q = V(z.x + Math.sin(a - 0.9) * 2, 0, z.z + Math.cos(a - 0.9) * 2); } R0.tempoG += (W.rest.tempo - R0.tempoG) * Math.min(1, dt * 2.5); this.lenken(R0, q, R0.tempoG, dt, 2.8); }
  }
  restEnde(R0) { R0.aus = true; R0.ausT = 0; for (const i of R0.bei) { this.ziel['leib' + i].tot = true; } this.ton('kz_atem', { p: R0.spur.kopf, pegel: 0.9, tief: 3 }); }

  // ---------- Treffer ----------
  offen(g) { return this.bei.includes(g) && this.bei.length > 1 && g !== this.bei[this.bei.length - 1] && (g === this.bei[this.bei.length - 2] || ['verfangen', 'benommen'].includes(this.zustand)); }
  teilSchaden(z, n, info, element, gift) {
    const i = +z.name.slice(z.name.startsWith('glied') ? 5 : 4), glied = z.name.startsWith('glied'); if (gift) n *= W.gift; else if (info.art === 'zauber') n *= W.zauber; else if (info.art === 'schuss' && glied) n *= W.kugel; else if (info.art === 'brand') n *= W.brand;
    if (!glied) { const R0 = this.reste.find(r => r.bei.includes(i)); if (R0) { R0.leben -= n; return [n * 0.25, 0]; } const fern = this.zustand === 'verfangen' && (info.art === 'zauber' || info.art === 'schuss'); return [n * (this.laenge === 1 ? W.allein : fern ? W.ferne : W.leib), 0]; }
    if (!this.bei.includes(i)) return [n * 0.2, 0]; const offen = this.offen(i), l = n * (offen ? W.offen : W.glied); return [l, l / (this.lebenMax * W.wert * W.zaeh[i])];
  }
  get unverwundbar() { return this.zustand === 'kommt' && !!this.schiene; }
  phaseZwei() { if (this.oben || this.schiene) return; this.setze('phase'); this.zt = 0; this.ring = null; this.ton('kz_schrei', { pegel: 1.4 }); this.melden('Er bleibt nicht am Boden', 'Achte auf die Decke'); }
  beiBlitz() { if (this.uhr < (this.krampfBis || 0) || this.zustand !== 'jagt') return; this.krampfBis = this.uhr + 16; this.setze('benommen'); this.zt = 0; this.melden('Der Blitz läuft durch die Kette', 'Alle verkrampfen'); }
  festhalten() { this.langsamBis = Math.max(this.langsamBis, this.uhr + 2.5); }
  sterben() { for (const r of this.reste) if (!r.aus) this.restEnde(r); this.ring = null; this.hieb = null; this.schiene = null; this.ton('kz_schrei', { pegel: 1.1, tief: 5 }); this.ton('ring_bricht', { pegel: 1.2, nach: 0.5 }); this.melden('Der Kettenzug steht still', 'Acht Menschen, und keiner zieht mehr'); this.umfeld?.vorbei?.(true); }
  gastTot() { for (const r of this.reste) r.aus = true; }
  gastBricht(z) { if (z.name.startsWith('glied')) this.teilen(+z.name.slice(5)); }

  // Was gerade droht, für den Testspieler
  gefahren() {
    if (this.tot) return []; const Z = this.zustand, t = this.zt, L = []; if (this.gefahrZ !== Z || t < this.gefahrT) this.gefahrId = {}; this.gefahrZ = Z; this.gefahrT = t; const id = this.gefahrId;
    if (this.hieb && !this.hieb.da) L.push({ id: this.hieb, form: 'kreis', p: this.hieb.p, r: W.hieb.r + 0.2, t: Math.max(0.05, W.hieb.warn - this.hieb.t) });
    if (Z === 'rennen') L.push({ id, form: 'bahn', p: this.kopf, dir: this.spur.f.clone().setY(0).normalize(), l: W.rennen.lang, b: W.rennen.breite + 0.7, t: Math.max(0.05, W.rennen.warn - t) });
    if (Z === 'baeumen' || Z === 'sturz') { const S = W[Z]; if (!(Z === 'baeumen' ? this.ring : this.ring?.da)) { const p = Z === 'baeumen' ? this.schlagOrt() : this.ort; if (p) L.push({ id, form: 'kreis', p, r: S.r + 0.2, t: Math.max(0.05, S.warn - t) }); } else { const r = W.baeumen.von + (t - (this.ring.t ?? S.warn)) * W.baeumen.tempo; if (r < W.baeumen.bis) L.push({ id: this.ring, form: 'ring', p: this.ring.mitte, r, v: W.baeumen.tempo, bis: W.baeumen.bis }); } }
    if ((Z === 'kreis' || Z === 'schnuert') && this.ort && t < (Z === 'kreis' ? 9 : W.kreis.zieht)) L.push({ id: this.ort, form: 'kreis', p: this.ort, r: W.kreis.r + 0.4, t: Z === 'kreis' ? 1.1 : Math.max(0.05, W.kreis.zieht - t) });
    if (Z === 'schwanz' && t < W.schwanz.warn) L.push({ id, form: 'kreis', p: this.schwanzAnker(), r: W.schwanz.weite + 2, t: W.schwanz.warn - t });
    if (Z === 'greift' && this.ort && t < W.greift_.warn) { const r = this.ort.clone().sub(this.kopf).setY(0); L.push({ id, form: 'bahn', p: this.kopf, dir: r.clone().normalize(), l: r.length() + 1.4, b: W.greift_.breite + 0.3, t: W.greift_.warn - t }); } return L;
  }

  // ---------- Stand für die Gäste ----------
  standMehr() { const v = q => [r2(q.x), r2(q.y), r2(q.z)], e = { n: v(this.spur.n), f: v(this.spur.f), h: v(this.kopf) }; if (this.ort) e.o = v(this.ort.von || this.ort); if (this.ring) e.m = [...v(this.ring.mitte), this.ring.da === false ? 0 : 1, r2(this.ring.t ?? 0)]; if (this.hieb) e.i = [this.hieb.i, r2(this.hieb.t), ...v(this.hieb.p), this.hieb.s]; if (this.reste.length) e.r = this.reste.map(r => [r.aus ? 1 : 0, ...v(r.spur.kopf)]); if (this.zustand === 'schwanz') e.g = this.fegSeite; return e; }
  standLesen(e) {
    this.sollK = { p: V(...e.h), n: V(...e.n), f: V(...e.f) }; this.ort = e.o ? V(...e.o) : null; this.ring = e.m ? { mitte: V(e.m[0], e.m[1], e.m[2]), da: !!e.m[3], t: e.m[4], getroffen: new Set() } : null; this.fegSeite = e.g ?? 1;
    this.hieb = e.i ? { i: e.i[0], t: e.i[1], p: V(e.i[2], e.i[3], e.i[4]), s: e.i[5], da: e.i[1] >= W.hieb.warn } : null; (e.r || []).forEach((r, i) => { const R0 = this.reste[i]; if (!R0) return; if (r[0] && !R0.aus) { R0.aus = true; R0.ausT = 0; } R0.soll = V(r[1], r[2], r[3]); });
  }
  folgen(dt) {
    const vor = this.zustand; super.folgen(dt); if (vor === 'vorbei' && this.zustand === 'ruht') { this.neu(); return; } if (this.hieb) this.hieb.t += dt; const zu = (s, p, n, f) => { const d = s.kopf.distanceTo(p); if (d > 7) { s.neu(p, f || s.f, n || HOCH, 26); return; } if (d > 0.01) s.weiter(s.kopf.clone().lerp(p, Math.min(1, dt * 11)), n ? s.n.clone().lerp(n, Math.min(1, dt * 11)).normalize() : HOCH); };
    if (this.sollK) zu(this.spur, this.sollK.p, this.sollK.n, this.sollK.f); for (const r of this.reste) { r.t += dt; if (r.aus) r.ausT += dt; else if (r.soll) zu(r.spur, r.soll); }
  }

  // ---------- Bild ----------
  // Lage von Leib j im Zug Z: Hüfte, Richtung, Rücken. s ist seine Stelle auf der Spur
  rahmen(Z, j, zieh) {
    const s = Z.spur.S - W.vorn - j * W.abstand, a = V(), b = V(), c = V(), n = V(), n2 = V(); Z.spur.an(s + 0.45, a, n); Z.spur.an(s - 0.45, b, n2); n.add(n2); Z.spur.an(s, c, n2); n.add(n2).normalize(); if (zieh) { this.ziehen(a); this.ziehen(b); this.ziehen(c); } const f = a.clone().sub(b); if (f.lengthSq() < 1e-4) f.copy(Z.spur.f); f.addScaledVector(n, -f.dot(n)).normalize(); return { s, p: c.lerp(a.add(b).multiplyScalar(0.5), 0.35), f, n };
  }
  // Wo Hand oder Fuß auf der Spur steht: fest, bis der Leib vorbei ist, dann ein Schritt
  fest(Z, F, s, ab, off, quer, sohle, zieh, aus, breit = 1) {
    const L = W.schritt, x = s / L - off, k = Math.floor(x), u = x - k, v = u < 0.62 ? 0 : (u - 0.62) / 0.38, s0 = (k + off) * L + ab + 0.31 * L + L * glatt(v), n = V(), a = V(), b = V(); Z.spur.an(s0, aus, n); Z.spur.an(s0 + 0.3, a); Z.spur.an(s0 - 0.3, b); if (zieh) { this.ziehen(aus); this.ziehen(a); this.ziehen(b); } n.normalize();
    const f = a.sub(b).normalize(), q = b.crossVectors(n, f).normalize(); aus.addScaledVector(q, quer * breit); if (n.y > 0.85) aus.y = this.boden(aus.x, aus.z); aus.addScaledVector(n, sohle + Math.sin(PI * v) * 0.3 * (1 - F.k)); return aus;
  }
  posieren(dt) {
    const da = this.sichtbar && !(this.fernab && dt > 0); this.obj.visible = da; for (const F of this.F) F.held.huelle.visible = da; this.ketten.netz.visible = da; if (!da) { if (this.licht) this.licht.intensity = 0; return; } const Z = this.zustand, t = this.zt;
    const nach = (n, soll, v) => { this[n] += (soll - this[n]) * (1 - Math.exp(-dt * v)); }, S = W.baeumen;
    nach('zieh', Z === 'schnuert' ? glatt((t - W.kreis.zieht * 0.55) / (W.kreis.zieht * 0.45)) : Z === 'verfangen' && this.ort && this.zieh > 0.02 ? glatt(1 - t / W.verfangen * 0.4) : 0, Z === 'schnuert' ? 30 : 3);
    const heb = Z === 'baeumen' ? (t < S.warn - 0.16 ? glatt((t - 0.15) / 0.85) : t < S.warn + 0.02 ? 1 - ((t - S.warn + 0.16) / 0.18) ** 2 : 0) : (Z === 'kommt' && !this.schiene) ? 0.72 * glatt(t / 0.5) * glatt((W.kommt.schrei - t) / 0.4) : Z === 'phase' ? 0.8 * glatt(t / 0.5) * glatt((W.phase - t) / 0.4) : Z === 'rennen' && t < W.rennen.warn ? 0.22 * glatt(t / 0.4) * glatt((W.rennen.warn - t) / 0.2) : Z === 'greift' ? 0.45 * glatt(t / 0.5) * glatt((W.greift_.warn + 0.05 - t) / 0.15) : 0; this.heb = heb;
    const X = W.schwanz; this.feg = Z === 'schwanz' ? (this.fegSeite || 1) * (t < X.warn ? -0.55 * glatt(t / X.warn) : t < X.warn + X.fegt ? -0.55 + (X.bogen + 0.55) * glatt((t - X.warn) / X.fegt) : X.bogen * glatt((X.dauer - t) / (X.dauer - X.warn - X.fegt))) : 0;
    this.zugStellen(this, dt, this.tot ? klemm(t / 1.3, 0, 1) : 0, true); for (const r of this.reste) this.zugStellen(r, dt, r.aus ? klemm(r.ausT / 1.2, 0, 1) : 0, false);
    this.eisenStellen(dt); this.zeichnen(dt);
  }
  zugStellen(Z, dt, aus, haupt) {
    const n = Z.bei.length, zieh = haupt && this.zieh > 0.001, R0 = Z.bei.map((_, j) => this.rahmen(Z, j, zieh)), g = this.heb;
    if (haupt && g > 0.001 && n) {   // die vorderen drei stehen aufeinander
      const m = Math.min(3, n), B = R0[m - 1], F0 = B.f.clone(), N0 = B.n.clone(); const winkel = m === 3 ? [0.62, 1.38, 0.5] : m === 2 ? [0.9, 1.25] : [1.15]; let p = B.p.clone(), vor = null;
      for (let j = m - 1; j >= 0; j--) { const w = winkel[j] * g * (j === 0 && m === 3 ? 1.35 : 1), R1 = R0[j], f = F0.clone().multiplyScalar(Math.cos(w)).addScaledVector(N0, Math.sin(w)); if (vor) { const q = p.clone().addScaledVector(vor, W.abstand * 0.62); q.addScaledVector(N0, 0.1 * g); R1.p.lerp(q, glatt(g * 1.6)); R1.steht = glatt((g - 0.12) / 0.4); } R1.f = f; R1.n = N0.clone().multiplyScalar(Math.cos(w)).addScaledVector(F0, -Math.sin(w)); p = R1.p.clone(); vor = f; R1.heb = g; }
    }
    if (haupt && Math.abs(this.feg) > 0.001 && n >= 5) { const j0 = n - 4, A = R0[j0]; for (let j = j0 + 1; j < n; j++) { const w = this.feg * (j - j0) / 3, q = new T.Quaternion().setFromAxisAngle(A.n, w), r = R0[j]; r.p.sub(A.p).applyQuaternion(q).add(A.p); r.f.applyQuaternion(q); r.feg = { A: A.p, q }; } }
    Z.bei.forEach((i, j) => {
      const F = this.F[i], r = R0[j], G = F.g, up = r.n, k = F.k = Math.max(aus > 0 ? klemm(aus * 1.5 - 0.06 * j, 0, 1) : 0, 0), tot = glatt(k); const los = this.uhr * 1.3 + F.ph * 7;
      if (aus > 0 && up.y < 0.7) { F.fall ||= { y: 0, v: 0 }; } if (F.fall && dt > 0) { const b = this.boden(r.p.x, r.p.z), h = r.p.y - b; F.fall.v += 16 * dt; F.fall.y = Math.min(h, F.fall.y + F.fall.v * dt); } if (F.fall) { const b = this.boden(r.p.x, r.p.z), h = Math.max(0.1, r.p.y - b), u = glatt(F.fall.y / h * 1.2); r.p.y -= F.fall.y; r.n.lerp(HOCH, u).normalize(); r.f.addScaledVector(r.n, -r.f.dot(r.n)); if (r.f.lengthSq() < 0.05) r.f.set(Math.cos(i), 0, Math.sin(i)); r.f.normalize(); }
      const hoch = (W.hoch * G / W.groesse + 0.04 * Math.sin(los * 2.1)) * (1 - tot) + 0.19 * tot, links = V().crossVectors(r.n, r.f).normalize(), p = r.p.clone().addScaledVector(r.n, r.steht ? hoch * (1 - r.steht) + 0.12 : hoch);
      const zitt = Z.spur.S * 4.2 - j * 1.4, H = [V(), V()], B = [V(), V()], br = 1 + 0.45 * tot, frei = r.steht || 0; const ah = F.K.rumpf * G + 0.2;
      for (const s of [0, 1]) { const v = s ? -1 : 1, off = F.ph + j * 0.29; if (F.fall) { H[s].copy(p).addScaledVector(r.f, ah * 0.9).addScaledVector(links, v * 0.6); B[s].copy(p).addScaledVector(r.f, -0.7).addScaledVector(links, v * 0.42); H[s].y = Math.max(H[s].y - 0.1, this.boden(H[s].x, H[s].z) + 0.08); B[s].y = Math.max(B[s].y - 0.1, this.boden(B[s].x, B[s].z) + 0.12); continue; }
        this.fest(Z, F, r.s, ah - 0.25 * tot, off + s * 0.5, v * 0.42 * G / W.groesse, 0.08, zieh, H[s], br); this.fest(Z, F, r.s, -0.32 - 0.35 * tot, off + 0.52 + (s ? 0 : 0.5), v * 0.44 * G / W.groesse, 0.14, zieh, B[s], br * 0.95); if (r.feg) for (const q of [H[s], B[s]]) q.sub(r.feg.A).applyQuaternion(r.feg.q).add(r.feg.A); }
      if (r.heb) {   // aufgerichtet: Hände greifen, Füße stehen auf den Schultern des Nächsten
        const e = r.heb, u = Z.bei[j + 1] != null ? this.F[Z.bei[j + 1]] : null; for (const s of [0, 1]) { const v = s ? -1 : 1, c = Math.sin(this.uhr * 5 + s * 2 + j); const oben = j === 0 ? p.clone().addScaledVector(r.f, F.K.rumpf * G + 0.35 + 0.1 * c).addScaledVector(links, v * (0.75 + 0.1 * c)).addScaledVector(r.n, -0.45) : p.clone().addScaledVector(r.f, ah + 0.25).addScaledVector(links, v * 0.4).addScaledVector(r.n, -0.35); H[s].lerp(oben, glatt(e * 1.4)); if (frei && u) B[s].lerp(u.schulter ? u.schulter[s] : B[s], frei); else if (frei) B[s].lerp(p.clone().addScaledVector(r.f, -0.6).addScaledVector(links, v * 0.3), frei); } }
      const D = this.hieb; let schau = r.f.clone(); if (D && D.i === i) { const u = D.t / W.hieb.warn, s = D.s, aush = p.clone().addScaledVector(r.f, ah * 0.8).addScaledVector(links, (s ? -1 : 1) * 0.75).addScaledVector(r.n, 0.75), hin = D.p.clone().setY(D.p.y + 0.35); if (u < 0.8) H[s].lerp(aush, glatt(u / 0.6)); else if (u < 1) H[s].copy(aush.lerp(hin, ((u - 0.8) / 0.2) ** 2)); else H[s].lerp(hin, glatt((W.hieb.dauer - D.t) / (W.hieb.dauer - W.hieb.warn))); schau.lerp(D.p.clone().setY(D.p.y + 1).sub(p).normalize(), 0.7).normalize(); }
      else if (this.zielP && !aus && j < 2 && this.zustand !== 'ruht') { const zu = this.zielP.clone().setY(this.zielP.y + 1.2).sub(p).normalize(); if (zu.dot(r.f) > 0.1) schau.lerp(zu, j ? 0.45 : 0.8).normalize(); } schau.addScaledVector(links, 0.16 * Math.sin(los) * (1 - tot)).addScaledVector(r.n, (0.1 + 0.1 * Math.sin(los * 1.7 + 1)) * (1 - tot) - 0.42 * tot).normalize();
      F.K.stellen({ p, f: r.f, n: r.n, haende: H, fuesse: B, schau, kruemm: (0.16 + 0.05 * Math.sin(los * 1.9)) * (1 - tot) - (r.heb ? 0.35 * r.heb : 0), seite: 0.16 * Math.sin(zitt) * (1 - tot), roll: 0.09 * Math.cos(zitt) * (1 - tot) + (0.3 + 0.35 * F.ph) * (i % 2 ? 1 : -1) * tot, zehen: r.steht ? 0.8 : 0.35 + 0.9 * tot });
      F.p.copy(p); F.f.copy(r.f); F.n.copy(r.n); F.schulter = [V(), V()]; ['L', 'R'].forEach((s, q) => F.K.ort('UpperArm' + s, 0, 0.12, -0.02, F.schulter[q])); F.held.stufeWaehlen?.(); if (dt > 0 && r.n.y > 0.3) F.held.tuchBild(dt); const A = this.anker[i]; A.position.copy(p); A.quaternion.setFromRotationMatrix(M_.makeBasis(links, r.n, r.f)); A.updateMatrixWorld(true);
      const hell = aus > 0 ? 1 - tot : 1; F.hell += (hell - F.hell) * Math.min(1, dt * 5); for (const m of F.augen) m.emissiveIntensity = 2.2 * F.hell; const q = this.ziel['leib' + i].leuchten ** 2 * 0.32; for (const m of F.haut) m.emissive.setRGB(q * 0.7, q * 0.85, q);
    });
  }
  // Kragen, Gurte, Maske und Ketten
  eisenStellen(dt) {
    const q = new T.Quaternion(), setz = (o, F, n, x, y, z) => { F.K.ort(n, x, y, z, o.position); const k = F.K.K[n]; o.quaternion.copy(k.q).multiply(q.copy(k.q0).invert()); }; const enden = [], hint = i => this.F[i].K.ort('Hips', 0, 0.06, -0.25, V()), vorne = i => this.F[i].K.ort('Neck', 0, 0.02, -0.2, V());
    for (const F of this.F) { setz(F.kragen, F, 'Neck', 0, 0.03, 0); setz(F.gurt, F, 'Hips', 0, 0.06, 0); if (F.maske) setz(F.maske, F, 'Head', 0, 0.1, 0.02); }
    for (let i = 0; i < W.anzahl - 1; i++) enden.push(this.G[i].los ? { a: null, b: vorne(i + 1) } : { a: hint(i), b: vorne(i + 1) }); const letzter = this.F[W.anzahl - 1]; enden.push({ a: hint(letzter.i), b: null }); this.ketten.zeigen(W.anzahl - 1, true);
    const g = this.zustand === 'greift' && this.ort && this.zt > W.greift_.warn - 0.14, w = this.zt - W.greift_.warn + 0.14; this.ketten.zeigen(W.anzahl, !!g); if (g) { const a = this.F[0].K.ort('Neck', 0, 0, 0.2, V()), u = w < 0.16 ? w / 0.16 : 1 - glatt((w - 0.3) / 0.5), b = a.clone().lerp(this.ort.clone().setY(this.ort.y + 0.7), klemm(u, 0.03, 1)); enden.push({ a, b }); this.greifP = b; } else enden.push({});
    if (dt >= 0) this.ketten.schritt(dt, enden);
    this.G.forEach((G, i) => { this.ketten.mitte(i, G.p); const r = this.ketten.richtung(i), n = Math.abs(r.y) > 0.9 ? V(1, 0, 0) : HOCH, x = V().crossVectors(n, r).normalize(); q.setFromRotationMatrix(M_.makeBasis(x, V().crossVectors(r, x), r)); G.q.slerp(q, dt > 0 ? Math.min(1, dt * 12) : 1); const an = this.offen(i) && !this.tot && this.wach_; G.glut += ((an ? 1 : 0) - G.glut) * Math.min(1, dt * 5); G.netz.position.copy(G.p); G.netz.quaternion.copy(G.q); const l = this.ziel['glied' + i].leuchten, puls = 0.85 + 0.15 * Math.sin(this.uhr * 7 + i); for (const m of G.leucht) m.emissiveIntensity = (1.25 * puls + 3 * l) * G.glut; const kam = this.gegner.kamera; this.schein.setMatrixAt(i, M_2.compose(G.p, kam ? kam.quaternion : G.q, V(1, 1, 1).multiplyScalar(G.glut > 0.02 ? 1.9 * G.glut * puls : 1e-4))); this.gliedK[i].position.copy(G.p); this.gliedK[i].updateMatrixWorld(true); }); this.schein.instanceMatrix.needsUpdate = true;
  }
  // Glühen um ein Glied: weicher Fleck, der sich zur Kamera dreht
  scheinStoff() { const { uv, vec3, float, length, smoothstep } = T.TSL, m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, name: 'kettenglut' }), r = length(uv().sub(0.5)).mul(2); m.colorNode = vec3(1.0, 0.27, 0.05).mul(float(1).sub(smoothstep(0, 1, r)).pow(2.2)).mul(0.9); return m; }
  zieleNachfuehren() {
    const ruht = !this.wach_; for (const z of this.alle) z.zu = ruht;
    for (const F of this.F) { const z = this.ziel['leib' + F.i]; z.rumpf.copy(F.p).addScaledVector(F.f, 0.45); z.kopf.copy(F.p).addScaledVector(F.f, 1.0); const y = this.boden(z.rumpf.x, z.rumpf.z); z.p.set(z.rumpf.x, z.rumpf.y - y < 2.6 ? y : z.rumpf.y - 0.6, z.rumpf.z); }
    this.G.forEach((G, i) => { const z = this.ziel['glied' + i]; z.rumpf.copy(G.p); z.kopf.copy(G.p); const y = this.boden(G.p.x, G.p.z); z.p.set(G.p.x, G.p.y - y < 2.6 ? y : G.p.y - 0.5, G.p.z); });
  }
  endzustand() { this.tot = true; this.zustand = 'fertig'; for (const z of this.alle) z.tot = true; this.liste = []; for (const F of this.F) F.held.huelle.visible = false; this.obj.visible = false; this.ketten.netz.visible = false; if (this.licht) this.licht.intensity = 0; this.colliderNachfuehren(); }

  // Staub, Funken und Töne aus der Bewegung (läuft bei jedem Spieler selbst)
  zeichnen(dt) {
    const Z = this.zustand, t = this.zt, w = this.warn, K = w.kreis, vor = this.ztVor?.[0] === Z ? this.ztVor[1] : -1, bei = s => vor < s && t >= s && t - s < 0.3; this.ztVor = [Z, t]; K.an = false; w.ring.an = false;
    const kreis = (p, r, u) => { K.an = u >= 0 && u < 1.05; K.p.copy(p); K.r = r; K.u = klemm(u, 0, 1); }, S = W.baeumen;
    if (Z === 'baeumen' && t < S.warn) kreis(this.schlagOrt(), S.r, t / S.warn); else if (Z === 'sturz' && this.ort && !this.ring?.da) kreis(this.ort, W.sturz.r, t / W.sturz.warn); else if ((Z === 'kreis' || (Z === 'schnuert' && t < W.kreis.zieht)) && this.ort) kreis(this.ort, W.kreis.r - 0.2, Z === 'kreis' ? 0.02 : t / W.kreis.zieht);
    const R0 = this.ring; if (R0 && (Z === 'baeumen' || R0.da)) { const r = S.von + (t - (Z === 'baeumen' ? S.warn : R0.t)) * S.tempo; if (r < S.bis && r > 0) { w.ring.an = true; w.ring.p.copy(R0.mitte); w.ring.r = r; w.ring.kraft = 1.3 * (1 - glatt((r - S.bis + 3) / 3)); } }
    const B = w.bahn; B.an = Z === 'rennen' && t > 0.15 && t < W.rennen.warn + 0.4; if (B.an) { if (t < W.rennen.warn) { B.p.copy(this.kopf); B.blick = Math.atan2(this.spur.f.x, this.spur.f.z); } B.laenge = W.rennen.lang; B.u = klemm(t / W.rennen.warn, 0, 1); }
    const C = w.zug; C.an = Z === 'greift' && !!this.ort && t < W.greift_.warn; if (C.an) { const r = this.ort.clone().sub(this.kopf); C.p.copy(this.kopf); C.blick = Math.atan2(r.x, r.z); C.laenge = Math.hypot(r.x, r.z) + 1; C.u = klemm(t / W.greift_.warn, 0, 1); }
    const D = this.hieb, h = w.hieb; h.an = !!D && D.t < W.hieb.warn; if (h.an) { h.p.copy(D.p); h.r = W.hieb.r; h.u = D.t / W.hieb.warn; }
    if (this.licht) { const F = Z === 'vorbei' && this.gegner.kamera ? this.F.reduce((a, b) => (a.p.distanceToSquared(this.gegner.kamera.position) <= b.p.distanceToSquared(this.gegner.kamera.position) ? a : b)) : this.F[Math.min(2, this.laenge - 1)]; const auge = this.gegner.kamera?.position, zu = auge ? auge.clone().sub(F.p) : F.n.clone(); zu.addScaledVector(F.n, -zu.dot(F.n)); if (zu.lengthSq() > 0.01) zu.normalize(); this.licht.position.copy(F.p).addScaledVector(F.n, 1.7).addScaledVector(zu, 1.9); this.licht.intensity = Z === 'ruht' ? 0 : (Z === 'vorbei' ? 40 : 34) * (this.tot ? klemm(1 - t / 4, 0, 1) : 1); }   // auf der Seite, von der man ihn sieht: sonst bliebe er im Dunkeln ein Umriss
    if (dt > 0) this.spuren(dt, bei); this.leisteZeichnen(dt);
  }
  spuren(dt, bei) {
    const Z = this.zustand, S = this.spur.S, v = dt > 0 && this.sVor != null ? Math.max(0, S - this.sVor) / dt : 0; this.sVor = S; this.vZug = (this.vZug || 0) + (Math.min(v, 16) - (this.vZug || 0)) * Math.min(1, dt * 6); if (Z === 'ruht') return;
    if (bei(W.baeumen.warn) && Z === 'baeumen') { const p = this.schlagOrt(); this.staub(p, 14, 2, '#8d93ad'); this.fx.splitter?.(p.clone().setY(p.y + 0.1), { n: 26, farbe: '#4b4a5c', tempo: 5, dauer: 1, groesse: 0.12, stoff: 'stein' }); this.ton2('kz_schlag', { p, pegel: 1.3 }); this.wackeln(p, 11, 30); }
    if (Z === 'sturz' && this.ring?.da && !this.ring.bild) { this.ring.bild = true; const p = this.ort; if (this.bildT !== this.uhr) { this.staub(p, 18, 2.4, '#8d93ad'); this.fx.splitter?.(p.clone().setY(p.y + 0.1), { n: 34, farbe: '#4b4a5c', tempo: 6, dauer: 1.1, groesse: 0.13, stoff: 'stein' }); this.ton2('kz_schlag', { p, pegel: 1.4, tief: 2 }); this.wackeln(p, 13, 34); } }
    if ((Z === 'decke' || (Z === 'sturz' && !this.ring) || ((Z === 'kommt' || Z === 'vorbei') && this.oben)) && Math.random() < dt * 16) { const q = this.spur.an(S - Math.random() * this.laenge * W.abstand, V()); this.fx.splitter?.(q.setY(q.y - 0.2), { n: 3, tempo: 0.8, dauer: 1.5, ...(Z === 'vorbei' ? { farbe: '#d5e8f7', groesse: 0.04, stoff: 'wasser' } : { farbe: '#5a5870', groesse: 0.07, stoff: 'stein' }) }); }
    if (this.vZug > 1 && !this.oben) { if (Math.random() < dt * this.vZug * 1.4) { const q = this.spur.an(S - Math.random() * this.laenge * W.abstand, V()); this.ziehen(q); this.fx.rauch?.(q.setY(q.y + 0.12), { n: 1, farbe: '#7f86a6', groesse: 0.7, dauer: 0.9, tempo: 0.7 }); } if (this.vZug > 6 && Math.random() < dt * 14) { const g = this.G[Math.floor(Math.random() * Math.max(1, this.laenge - 1))]; this.fx.funken?.(g.p, '#ffd9a0', 3, 1.6, 0.3); } }
    this.schleifT = (this.schleifT ?? 0) - dt; if (this.vZug > 0.8 && this.schleifT < 0) { this.schleifT = 1.15; this.ton2('kz_schleifen', { p: this.spur.an(S - 3, V()), pegel: klemm(0.35 + this.vZug * 0.07, 0.4, 1.1) }); }
    const tritt = Math.floor(S / W.schritt * 4); if (tritt !== this.trittVor) { this.trittVor = tritt; if (this.vZug > 0.5) this.ton2('kz_tritt', { p: this.spur.an(S - Math.random() * this.laenge * W.abstand, V()), pegel: 0.35 + 0.03 * this.vZug }); }
  }
  ton2(n, o) { const e = this.ev; this.ev = []; const N = this.netz; this.netz = null; this.ton(n, o); this.netz = N; this.ev = e; }
}
const M_ = new T.Matrix4(), M_2 = new T.Matrix4();
