// Der Ankerträger (Insel 22, der Ankerplatz): ein Hüne, sechs Meter, der den Anker eines Schiffs an seiner Kette über das Eis schleift.
// Von vorn hält er viel aus, zwischen den Schulterblättern ist er offen (wunde). Er wirft den Anker weit und reißt ihn an der Kette zurück,
// dreht sich mit ihm im Kreis (dicht bei ihm ist man sicher), schlägt ihn vor sich ins Eis und bricht Schollen heraus, die er auf jeden schleudert,
// der weit weg oder oben steht. Im Gehen meidet er dünnes Eis, im Ansturm sieht er es nicht: Dann bricht er bis zur Hüfte ein und zeigt sechs
// Sekunden lang seinen Rücken. Im letzten Drittel schlägt er das dicke Eis am Rand auf, es bleibt offen und der Platz wird enger.
// Gerüst, Netz und Gang: riese.js. Der Körper ist ein Netz mit Gelenken, der Anker ein eigener Knoten an der Wurzel.
// marker.boss: { p, blick, mitte: [x, z], radius (freies Eis), wach, ausloeser }
// umfeld (kampf/anker.js): { eis (kampf/eis.js), kahn(p, r) → bricht ein Boot im Kreis, deckung(von, nach) → Boot dazwischen | null }
// Zustände: ruht → steigt → gehen ↔ wurf | schwung | hammer | brocken | ansturm → einbruch | taumeln; bricht; tot
import * as T from 'drei';
import { Riese, V, r2, wd, klemm, glatt } from './riese.js?v=n0.129';
import { RiesenPose, kurvenFuellen } from './riesenpose.js?v=n0.129';

export const W = {
  titel: 'Der Ankerträger', ruht: 'kniet wieder vor seinem Anker', leben: 3300, mehrSpieler: 0.6, zweite: 0.35, xp: 700, gross: 1.4, trab: 9, greift: 3.4,
  leib: 0.62, wunde: 1.35, steckt: 1.45, gift: 0.75, kugel: 0.95, zauber: 1.15, brand: 0.9,   // Schaden je Stelle; steckt: Zuschlag, solange er im Eis hängt
  reicht: 3.2, gehen: 2.0, schneller: 0.15, drehen: 1.05, nah: 3.6, trittTon: 'at_tritt', trittTief: 0,
  steigt: { dauer: 3.9, los: 1.25, schrei: 2.1 },
  wurf: { min: 5, weite: 17.5, wirft: 1.12, warn: 1.5, ziel: 0.85, r: 2.1, schaden: 28, wucht: 2.8, zieht: 2.65, da: 3.35, breite: 1.1, zugSchaden: 20, dauer: 4.3, pause: 6 },
  schwung: { weite: 7.6, warn: 1.55, dreht: 1.35, innen: 2.8, aussen: 7.1, hoch: 1.7, runden: 1.2, schaden: 27, wucht: 3.0, dauer: 4.0, pause: 9 },
  hammer: { min: 2, weite: 8.2, warn: 1.35, ort: 4.9, r: 2.5, schaden: 32, wucht: 3, welle: 11, tempo: 10, von: 2.4, bis: 13, breite: 1.1, dauer: 3.6, pause: 7.5 },
  brocken: { min: 8, warn: 1.35, fall: 1.0, takt: 0.16, r: 1.7, schaden: 17, wucht: 1.4, stueck: 4, dauer: 3.3, pause: 13, oben: 4.5, hoch: 2.4, weit: 34 },
  ansturm: { min: 7, weite: 22, warn: 1.2, tempo: 9, lang: 17, breite: 1.5, schaden: 30, wucht: 3.4, pause: 12.5, aus: 0.7 },
  einbruch: { faellt: 0.4, steckt: 6, letztes: 4.8, dauer: 7.9, warnt: 1.1, leben: 0.045, tief: 1.95 },
  taumeln: 2.5, bricht: { dauer: 4.3, schlag: 2.3 },
};
const ZUSTAND = ['ruht', 'steigt', 'gehen', 'wurf', 'schwung', 'hammer', 'brocken', 'ansturm', 'einbruch', 'taumeln', 'bricht', 'tot'];
const zw = (a, b) => a + (b - a) * Math.random();
const SCHNEE = '#dfe9f0';

// ---------- Kurven ----------
// Zusätzliche Kanäle: bn bg br Nicken, Drehen, Rollen der Brust; kn Nicken des Kopfs; ki Kiefer offen 0…1; fz Füße zurück (m, beim Knien und Liegen),
// fh Fußspitze nach unten; su wie tief er im Wasser steckt (m); w Lage des Ankers beim Schlagen (Grad über der Waagrechten nach vorn, 90 senkrecht nach oben)
const STAND = { x: 0, h: 2.28, z: 0, n: 0.05, r: 0, g: 0, bn: 0.2, bg: 0, br: 0, lf: 1, lx: 1.5, ly: 2.75, lz: 0.95, rf: 1, rx: -1.55, ry: 2.6, rz: 0.55, kn: -0.12, ki: 0.1, fz: 0, fh: 0, su: 0, w: -20 };
const L = (x, y, z) => ({ lx: x, ly: y, lz: z }), R_ = (x, y, z) => ({ rx: -x, ry: y, rz: z }), beide = (x, y, z) => ({ ...L(x, y, z), ...R_(x, y, z) });
const KNIET = { h: 1.06, n: 0.12, bn: 0.4, kn: 0.25, fz: 1.25, fh: 1.35, ...beide(0.22, 2.62, 1.45) }, TIEF = { su: W.einbruch.tief, h: 2.28 - W.einbruch.tief, n: 0.22, bn: 0.62, kn: -0.75, ...beide(1.5, 0.22, 2.1) };
export const KURVEN = kurvenFuellen({
  ruht: [[0, KNIET]],
  steigt: [[0, KNIET], [0.6, { h: 1.02, bn: 0.5 }], [W.steigt.los, { h: 2.0, n: 0.05, bn: 0.15, kn: -0.1, fz: 0.2, fh: 0.2, ...beide(0.3, 3.9, 1.35) }], [1.9, { h: 2.34, n: -0.05, bn: -0.16, kn: -0.5, ki: 1, fz: 0, fh: 0, ...L(1.95, 3.7, 0.5), ...R_(1.95, 3.0, 0.1) }, 'aus'], [3.0, { bn: -0.2 }], [W.steigt.dauer, { ...STAND }]],
  gehen: [[0, {}]],
  wurf: [[0, {}], [0.5, { bg: -0.5, bn: 0.12, ...R_(2.05, 2.4, -0.6), ...L(1.2, 3.5, 1.5) }], [0.98, { h: 2.34, n: -0.04, bg: -0.75, bn: -0.12, kn: 0, ...R_(1.6, 5.8, -0.9) }], [1.28, { h: 2.08, n: 0.14, bg: 0.5, bn: 0.55, z: 0.25, ki: 0.6, ...R_(0.3, 3.9, 2.0), ...L(1.8, 2.7, -0.2) }, 'in'], [1.6, { bn: 0.5 }], [2.15, { h: 2.05, bg: -0.1, bn: 0.3, ki: 0.1, ...R_(0.35, 3.1, 1.85), ...L(0.3, 3.2, 1.6) }], [W.wurf.zieht, { bn: 0.46, z: 0.3 }], [3.2, { h: 1.98, n: -0.1, bn: -0.16, bg: -0.45, z: -0.35, kn: 0.05, ki: 0.7, ...R_(1.4, 2.9, -0.1), ...L(0.7, 3.0, 0.9) }, 'aus'], [3.55, { bn: -0.1 }], [W.wurf.dauer, { ...STAND }]],
  schwung: [[0, {}], [0.6, { h: 2.15, bg: -0.4, bn: 0.3, ...R_(1.3, 2.7, 1.2), ...L(-0.1, 2.8, 1.75) }], [1.2, { h: 2.0, bg: -0.62, bn: 0.34 }], [W.schwung.warn, { h: 2.02, bg: -0.35, bn: 0.18, kn: 0, ki: 0.7, ...beide(0.22, 2.75, 1.95) }], [W.schwung.warn + 0.35, { h: 2.1, bg: 0, bn: -0.06, n: -0.08, z: -0.2 }], [W.schwung.warn + W.schwung.dreht, { bn: -0.02 }], [3.3, { h: 2.0, n: 0.12, bn: 0.5, bg: 0.3, z: 0, ki: 0.4, ...R_(0.9, 2.4, 1.6), ...L(1.6, 2.4, 0.9) }], [W.schwung.dauer, { ...STAND }]],
  hammer: [[0, {}], [0.45, { h: 2.15, bg: -0.12, bn: 0.3, w: 10, ...beide(0.24, 3.4, 1.8) }], [1.0, { h: 2.36, n: -0.08, bn: -0.24, bg: 0, kn: -0.25, ki: 0.5, w: 150, ...beide(0.28, 6.2, -0.05) }, 'aus'], [W.hammer.warn, { h: 1.75, n: 0.24, bn: 0.72, kn: -0.3, z: 0.3, w: -36, ...beide(0.25, 2.0, 2.45) }, 'in'], [1.65, { h: 1.82, bn: 0.66 }], [2.5, { h: 1.78, bn: 0.7, ki: 0.2 }], [3.0, { h: 2.1, n: 0.1, bn: 0.35, w: -25, ...beide(0.45, 2.7, 1.9) }], [W.hammer.dauer, { ...STAND }]],
  brocken: [[0, {}], [0.4, { h: 2.25, bn: 0.05, w: 60, ...beide(0.3, 4.3, 1.6) }], [0.72, { h: 1.85, n: 0.18, bn: 0.6, z: 0.15, w: -45, ...beide(0.3, 2.35, 2.15) }, 'in'], [1.1, { h: 1.78, bn: 0.66, w: -40 }], [W.brocken.warn, { h: 2.34, n: -0.08, bn: -0.2, kn: -0.35, ki: 0.9, z: -0.1, w: 55, ...beide(0.35, 4.6, 1.6) }, 'aus'], [2.3, { h: 2.3, bn: -0.1, w: 40 }], [W.brocken.dauer, { ...STAND }]],
  ansturm: [[0, {}], [0.45, { h: 1.98, n: 0.12, bn: 0.42, bg: 0.3, kn: -0.45, ...L(0.75, 3.0, 1.75), ...R_(1.75, 2.3, -0.5) }], [0.85, { h: 1.85, n: 0.05, bn: 0.5, z: -0.3, ki: 0.6 }], [W.ansturm.warn, { h: 2.0, n: 0.3, bn: 0.5, z: 0.25, ki: 1 }, 'in'], [9, {}]],
  einbruch: [[0, { n: 0.2, bn: 0.4 }], [W.einbruch.faellt, { ...TIEF, bn: 0.3, kn: -0.3, ki: 1, ...beide(1.9, 1.6, 1.2) }, 'in'], [0.85, { ...TIEF }, 'aus'], [2.0, { br: 0.08, bn: 0.56 }], [3.2, { br: -0.08, bn: 0.66 }], [4.6, { br: 0.06, bn: 0.58 }], [W.einbruch.steckt, { br: 0, bn: 0.7, ki: 0.5 }], [6.55, { su: 0.9, h: 1.05, n: 0.35, bn: 0.7, ...beide(1.3, 0.3, 2.1) }], [7.1, { su: 0, h: 1.12, fz: 1.15, fh: 1.25, n: 0.24, bn: 0.62, ...beide(1.1, 0.6, 1.9) }], [W.einbruch.dauer, { ...STAND }]],
  taumeln: [[0, {}], [0.22, { h: 2.1, n: -0.16, bn: -0.1, kn: -0.5, ki: 1, x: -0.2, ...beide(1.95, 3.6, 0.6) }, 'aus'], [0.75, { h: 1.6, n: 0.26, bn: 0.5, br: 0.1, x: 0, fz: 0.4, kn: 0, ...L(1.2, 0.9, 1.9), ...R_(1.4, 1.8, 1.1) }], [1.5, { h: 1.66, br: 0.04 }], [W.taumeln, { ...STAND }]],
  bricht: [[0, {}], [0.5, { h: 1.9, n: 0.14, bn: 0.55, kn: 0.2, w: 10, ...beide(0.4, 3.2, 1.5) }], [1.15, { h: 2.36, n: -0.08, bn: -0.24, kn: -0.6, ki: 1, w: 60, ...beide(1.0, 4.6, 0.9) }, 'aus'], [1.9, { h: 2.38, bn: -0.28, kn: -0.35, w: 160, ...beide(0.28, 6.25, -0.15) }], [W.bricht.schlag, { h: 1.6, n: 0.3, bn: 0.78, kn: -0.3, z: 0.3, w: -38, ...beide(0.25, 1.9, 2.5) }, 'in'], [3.1, { h: 1.7, bn: 0.7 }], [W.bricht.dauer, { ...STAND }]],
  tot: [[0, {}], [0.35, { h: 2.32, n: -0.1, bn: -0.2, kn: -0.55, ki: 1, ...beide(1.8, 4.0, 0.4) }, 'aus'], [1.25, { h: 1.04, n: 0.1, fz: 1.25, fh: 1.35, bn: 0.3, kn: 0.1, ...beide(1.4, 1.3, 0.9) }, 'in'], [1.95, { bn: 0.48, kn: 0.3 }], [2.65, { h: 0.78, n: 1.3, bn: 0.14, kn: -0.35, z: 0.7, fz: 1.2, fh: 1.35, ...beide(1.95, 0.4, 2.6) }, 'in'], [2.95, { h: 0.84 }], [3.25, { h: 0.78 }], [9, {}]],
}, STAND);
const AUFPRALL = { wurf: [[W.wurf.da - 0.1, -0.5, -0.3, 0.02]], hammer: [[W.hammer.warn, 1.2, 0.4, 0.05]], brocken: [[0.72, 0.8, 0.3, 0.03]], einbruch: [[W.einbruch.faellt, 1.4, 0.3, 0.04]], taumeln: [[0.72, 1.4, 0.3, 0.03]], bricht: [[W.bricht.schlag, 1.8, 0.4, 0.08]], tot: [[1.23, 1.6, 0.3, 0.05], [2.63, 1.2, 0.1, 0.06]] };
const ART = {
  W, zustaende: ZUSTAND, teile: { leib: 1.3, wunde: 0.8 }, vorsatz: 'at_', modell: new URL('../../../modelle/figuren56/ankertraeger.glb', import.meta.url).href,
  glanz: {}, huelle: /zeug/, lose: [], punkte: '',
};
const HOCH = V(0, 1, 0), UNTEN = V(0, -1, 0), SCHAFT = 3.05, LIEGT = 0.78, GLIED = 0.33;   // Anker: Länge vom Ring bis zur Spitze, Höhe des Schafts, wenn er liegt; ein Kettenglied
const FINGER = V(0, 0, -1).applyEuler(new T.Euler(0, -0.28, 0)).applyAxisAngle(V(0, 0, 1), -0.99).applyAxisAngle(HOCH, -0.21);

export class Ankertraeger extends Riese {
  constructor(o) {
    const M = o.marker, m = M.mitte ||= [M.p[0], M.p[2]], r = M.radius ||= 26; M.feld ||= { x0: m[0] - r, x1: m[0] + r, z0: m[1] - r, z1: m[1] + r };
    super(o, ART); this.umfeld = null;
    this.haltung = new RiesenPose({ stand: STAND, kurven: KURVEN, aufprall: AUFPRALL, hart: ['taumeln', 'tot', 'bricht', 'einbruch'], atem: { ruht: [1.0, 0.035], gehen: [1.5, 0.03], einbruch: [3.2, 0.03], taumeln: [3.2, 0.03], tot: [1, 0] },
      zittern: (Z, t) => (Z === 'einbruch' ? (t < 0.8 ? 1 : 0.35) : Z === 'taumeln' ? Math.max(0, 1.2 - t) : Z === 'wurf' ? (t > 2.2 && t < W.wurf.zieht ? 0.6 : 0) : Z === 'bricht' ? (t < W.bricht.schlag ? 0.6 : 0.2) : Z === 'tot' ? (t < 1 ? 1 : 0) : 0) });
  }
  async laden(loader) {
    await super.laden(loader); this.obj.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; if (o.isMesh && /haut/.test(o.material.name)) this.haut = o.material; });
    this.haut.emissive.set('#ffffff'); this.haut.emissiveIntensity = 0; return this;
  }
  gliederBauen() {
    const G = (n, fuss, o) => this.glied({ n, fuss, ...o });
    return [G('bein_l', 'fuss_l', { heim: [0.72, 0.1], sohle: 0.26, pol: [0.35, -0.4, 1], vorn: false }), G('bein_r', 'fuss_r', { heim: [-0.72, 0.1], sohle: 0.26, pol: [-0.35, -0.4, 1], vorn: false }),
      G('arm_l', 'hand_l', { heim: [1.5, 0.95], sohle: 2.6, pol: [0.8, -0.4, -0.55], vorn: true, hand: 'l' }), G('arm_r', 'hand_r', { heim: [-1.5, 0.95], sohle: 2.6, pol: [-0.8, -0.4, -0.55], vorn: true, hand: 'r' })];
  }
  colliderBauen() {
    const N = this.N, wach = () => this.zustand !== 'ruht', F = (z, k, r, a, b) => this.form(z, k, r, a, b, wach), p = n => N[n].position.toArray();
    F('leib', N.koerper, 0.62, [0, 0.15, 0], null); F('leib', N.brust, 0.6, [0, 0.45, 0.08], null); F('leib', N.brust, 0.58, [-0.34, 1.35, 0.12], [0.34, 1.35, 0.12]); F('leib', N.kopf, 0.4, [0, 0.45, 0.05]); F('wunde', N.brust, 0.42, [0, 1.6, -0.42]);
    for (const s of ['l', 'r']) { F('leib', N['arm_' + s + '_o'], 0.32, [0, 0, 0], p('arm_' + s + '_u')); F('leib', N['arm_' + s + '_u'], 0.25, [0, 0, 0], p('hand_' + s)); F('leib', N['bein_' + s + '_o'], 0.36, [0, 0, 0], p('bein_' + s + '_u')); F('leib', N['bein_' + s + '_u'], 0.28, [0, 0, 0], p('fuss_' + s)); }
  }
  warnBauen() {
    this.ketteBauen(); const Z = this.fx.zeichen;
    this.warn = { kreis: Z.neu({ art: 'warn', r: 2 }), innen: Z.neu({ art: 'welle', farbe: '#8fd0dc' }), ring: Z.neu({ art: 'welle', farbe: '#a9dbe6' }), bahn: Z.neu({ art: 'bahn', breite: W.ansturm.breite * 2 }), zug: Z.neu({ art: 'bahn', breite: W.wurf.breite * 2 }), stuecke: Array.from({ length: 8 }, () => Z.neu({ art: 'warn', r: W.brocken.r })) };
  }
  neu() {
    Object.assign(this, { ziel_: null, ring: null, getroffen: null, gezogen: null, laufR: null, stuecke: [], vGeh: 0, drehB: 0, platte_: null, anker: null, eingebrochen: 0, hinweis: false, krampfBis: 0 });
    this.umfeld?.neuerAnlauf?.(); this.T = { wurf: 1.0, schwung: 3.5, hammer: 2.5, brocken: 7, ansturm: 5 }; for (const z of this.alle) z.wert = z.voll = 1; if (this.haut) this.haut.emissiveIntensity = 0;
  }
  get eis() { return this.umfeld?.eis || null; }
  get steckt() { return this.zustand === 'einbruch' && this.zt > W.einbruch.faellt && this.zt < this.steckBis; }
  get steckBis() { return this.phase2 ? W.einbruch.letztes : W.einbruch.steckt; }
  get unverwundbar() { return (this.zustand === 'steigt' && this.zt < 1.2) || (this.zustand === 'bricht' && this.zt < W.bricht.schlag); }
  boden(x, z) { const h = this.hoehe(x, z); return h < 0 && Math.hypot(x - this.M.mitte[0], z - this.M.mitte[1]) < this.M.radius + 4 ? 0 : h; }   // über den Löchern liegt Eis

  // ---------- Ablauf ----------
  erwachen() {
    if (this.zustand !== 'ruht' || this.tot || this.gast) return;
    this.kampf = true; this.setze('steigt'); this.p.copy(this.start); this.p.y = this.boden(this.p.x, this.p.z); this.blick = this.startBlick; this.ton('at_aechzen', { pegel: 1.1 }); this.melden(W.titel, 'Sein Rücken ist offen');
  }
  // Am Rand des Beckens gleiten, um Löcher und dünnes Eis herum (blind: im Ansturm sieht er es nicht)
  schieben(vor, blind = false) {
    const m = this.M.mitte, g = this.M.radius - 3.4; let x = this.p.x + vor.x, z = this.p.z + vor.z;
    if (!blind) for (const o of this.eis?.P || []) { if (o.art > 1 || (o.art === 1 && o.z_ === 0)) continue; const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1e-3, r = o.r + 1.15; if (d < r) { const nx = dx / d, nz = dz / d, seit = Math.sign(-vor.x * nz + vor.z * nx) || 1, l = Math.hypot(vor.x, vor.z) * 0.8, u = Math.min(1, (r - d) / 0.1); x = o.x + nx * r - nz * seit * l * u; z = o.z + nz * r + nx * seit * l * u; } }
    const l = Math.hypot(x - m[0], z - m[1]), k = l > g ? g / l : 1; this.p.x = m[0] + (x - m[0]) * k; this.p.z = m[1] + (z - m[1]) * k; this.p.y = this.boden(this.p.x, this.p.z); return l >= g;
  }
  denken(dt, { lebend, ziel, d, winkel }) {
    const t = this.zt, wild = this.phase2 ? 1.25 : 1, f = dt * wild * (1 + 0.1 * (this.spieler - 1)); for (const k in this.T) this.T[k] -= f;
    const w = Math.abs(winkel), los = (n, ton) => { this.T[n] = W[n].pause; this.setze(n); this.getroffen = null; if (ton) this.ton(...ton); }; if (this.zustand !== 'gehen') this.vGeh = 0;
    const tempo = W.gehen * (this.phase2 ? 1 + W.schneller : 1) * (this.langsamBis > this.uhr ? 0.6 : 1), geh = v => { this.vGeh += (v - this.vGeh) * Math.min(1, dt * 2.6); if (Math.abs(this.vGeh) > 0.02) this.schieben(this.vorn().multiplyScalar(this.vGeh * dt)); };
    switch (this.zustand) {
      case 'steigt': if (t > 1.4) this.drehen(dt, this.zu(ziel.fuss)); if (t > W.steigt.dauer) this.setze('gehen'); break;
      case 'gehen': {
        const F = this.T, hoch = ziel.fuss.y - this.boden(ziel.fuss.x, ziel.fuss.z) > W.brocken.hoch || !this.imFeld(ziel.fuss.x, ziel.fuss.z); this.drehen(dt, this.zu(ziel.fuss));
        if (F.brocken < (hoch ? W.brocken.pause - W.brocken.oben : 0) && (d > W.brocken.min || hoch) && d < W.brocken.weit && w < 0.9) { los('brocken', ['at_aechzen', { pegel: 0.9 }]); this.stuecke = []; break; }
        if (F.ansturm < 0 && d > W.ansturm.min && d < W.ansturm.weite && w < 0.5 && !hoch) { los('ansturm', ['at_ruf', { pegel: 1, tief: 2 }]); this.laufR = null; break; }
        if (F.hammer < 0 && d > W.hammer.min && d < W.hammer.weite && w < 0.45) { los('hammer', ['at_aechzen', { pegel: 1 }]); this.ring = null; break; }
        if (F.schwung < 0 && d < W.schwung.weite) { los('schwung', ['kette_hebt', { pegel: 1, tief: 5 }]); this.drehB = this.blick; break; }
        if (F.wurf < 0 && d > W.wurf.min && d < W.wurf.weite && w < 0.7) { los('wurf', ['kette_hebt', { pegel: 1, tief: 4 }]); this.gezogen = null; this.ziel_ = this.wurfOrt(ziel); break; }
        geh(tempo * (d > W.nah ? klemm((d - W.nah) / 2, 0.25, 1) * Math.max(0, Math.cos(winkel)) : d < 1.8 ? -0.5 : 0)); break;
      }
      case 'wurf': {
        const S = W.wurf; if (t < S.ziel) { this.drehen(dt, this.zu(ziel.fuss) + 0.08, 1.2); this.ziel_ = this.wurfOrt(ziel); }
        if (t >= S.warn && !this.getroffen) { this.getroffen = new Set(); const z = this.ziel_; for (const h of lebend) if (Math.hypot(h.fuss.x - z.x, h.fuss.z - z.z) < S.r + 0.3 && Math.abs(h.fuss.y - z.y) < 1.3) { this.getroffen.add(h.id ?? 'ich'); this.treffen(h, S.schaden, V(h.fuss.x - z.x, 0, h.fuss.z - z.z).add(this.vorn().multiplyScalar(0.3)), S.wucht); } this.umfeld?.kahn(z, S.r); this.eis?.aufschlagen(z.x, z.z, 0.6); }
        if (t >= S.zieht && t < S.da) { this.gezogen ||= new Set(); const a = this.zugOrt(t), b = this.zugOrt(Math.max(S.zieht, t - dt)); for (const h of lebend) { const k = h.id ?? 'ich'; if (this.gezogen.has(k) || h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > 1.4) continue; const r = b.clone().sub(a), l = Math.max(1e-3, r.length()); r.divideScalar(l); const dx = h.fuss.x - a.x, dz = h.fuss.z - a.z, v = dx * r.x + dz * r.z, q = Math.abs(dx * r.z - dz * r.x); if (v < -1.2 || v > l + 1.6 || q > S.breite) continue; this.gezogen.add(k); this.treffen(h, S.zugSchaden, V(this.p.x - h.fuss.x, 0, this.p.z - h.fuss.z), 1.8); } }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'schwung': {
        const S = W.schwung; if (t < 0.9) this.drehB += klemm(wd(this.zu(ziel.fuss), this.drehB), -0.9 * dt, 0.9 * dt); const vor = this.blick; this.blick = this.drehB + this.schwungWinkel(t);
        if (t >= S.warn && t < S.warn + S.dreht) { this.getroffen ||= new Set(); const weit = Math.max(0, this.blick - vor) + 0.3; for (const h of lebend) { const k = h.id ?? 'ich', l = this.ab(h); if (this.getroffen.has(k) || l < S.innen || l > S.aussen + 0.2 || h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > S.hoch) continue; const q = wd(this.blick, this.zu(h.fuss)); if (q > weit || q < -0.25) continue; this.getroffen.add(k); const r = V(h.fuss.x - this.p.x, 0, h.fuss.z - this.p.z).normalize(); this.treffen(h, S.schaden, V(r.z, 0, -r.x).add(r.multiplyScalar(0.7)), S.wucht); } }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'hammer': {
        const S = W.hammer; if (t < 0.9) this.drehen(dt, this.zu(ziel.fuss), 1.15); if (t > S.warn - 0.4 && t < S.warn && d > 5.4) this.schieben(this.vorn().multiplyScalar(Math.min(1.8, d - 5) / 0.4 * dt));
        if (t >= S.warn) {
          if (!this.ring) { const m = this.schlagOrt(); this.ring = { mitte: m, getroffen: new Set() }; for (const h of lebend) if (Math.hypot(h.fuss.x - m.x, h.fuss.z - m.z) < S.r + 0.3 && (this.amBoden(h) || this.stehtErhoeht(h))) this.ring.getroffen.add(h.id ?? 'ich'); this.kreis(m, S.r, S.schaden, S.wucht, lebend); this.umfeld?.kahn(m, S.r); this.eis?.aufschlagen(m.x, m.z, 0.8); }
          const r = S.von + (t - S.warn) * S.tempo; if (r < S.bis) this.welle(this.ring, r, S.breite, S.welle, 1.3, lebend);
        }
        if (t > S.dauer) { this.ring = null; this.setze('gehen'); } break;
      }
      case 'brocken': {
        const S = W.brocken; if (t < S.warn - 0.2) this.drehen(dt, this.zu(ziel.fuss), 0.8); const n = Math.min(8, S.stueck + this.spieler - 1 + (this.phase2 ? 1 : 0)), i = this.stuecke.length;
        if (i < n && t > S.warn + i * S.takt) { const h = lebend[i % lebend.length], erst = i < lebend.length, a = Math.random() * 6.28, q = h.fuss.clone(); if (!erst) { const l = zw(2.2, 4.4); q.x += Math.sin(a) * l; q.z += Math.cos(a) * l; } const b = this.boden(q.x, q.z); q.y = erst || h.fuss.y - b > 1 ? h.fuss.y : b; if (this.amBoden(h) && erst) q.y = b; this.stuecke.push({ p: q, t: t + S.fall, da: false }); }
        for (const q of this.stuecke) if (!q.da && t >= q.t) { q.da = true; for (const h of lebend) if (Math.hypot(h.fuss.x - q.p.x, h.fuss.z - q.p.z) < S.r + 0.3 && Math.abs(h.fuss.y - q.p.y) < 1.2) this.treffen(h, S.schaden, V(h.fuss.x - q.p.x, 0, h.fuss.z - q.p.z), S.wucht); this.eis?.aufschlagen(q.p.x, q.p.z, 0.1); }
        if (t > S.dauer) { this.stuecke = []; this.setze('gehen'); } break;
      }
      case 'ansturm': {
        const S = W.ansturm; if (t < S.warn - 0.3) this.drehen(dt, this.zu(ziel.fuss), 1.5); if (t < S.warn) break; this.laufR ??= this.blick; this.blick = this.laufR; this.getroffen ||= new Set();
        const r = this.vorn(), v = S.tempo * klemm((t - S.warn) / 0.35, 0.3, 1), rand = this.schieben(r.clone().multiplyScalar(v * dt), true);
        for (const h of lebend) { const k = h.id ?? 'ich'; if (this.getroffen.has(k) || this.ab(h) > S.breite + 0.5 || h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > 2.4) continue; this.getroffen.add(k); const x = h.fuss.x - this.p.x, z = h.fuss.z - this.p.z; this.treffen(h, S.schaden, V(x, 0, z).normalize().add(r.clone().multiplyScalar(0.8)), S.wucht); }
        const p = this.eis?.platte(this.p.x, this.p.z, -0.5); if (p && p.art === 0) { this.einbrechen(p); break; }
        const loch = this.eis?.platte(this.p.x + r.x * 1.4, this.p.z + r.z * 1.4, 0, true);   // vor einem Loch bremst er
        if (this.umfeld?.kahn(this.p.clone().addScaledVector(r, 1.4), 1.2)) { this.taumeln('Das Boot zersplittert', 'Er taumelt'); break; }
        if (loch || rand || t > S.warn + S.lang / S.tempo) { this.T.ansturm = S.pause; this.setze('gehen'); this.vGeh = v * 0.5; } break;
      }
      case 'einbruch': {
        const S = W.einbruch, p = this.platte_; if (!p) { this.setze('gehen'); break; } const r = this.vorn();
        if (t < S.faellt) { const zx = p.x + r.x * 1.0 - this.p.x, zz = p.z + r.z * 1.0 - this.p.z, k = Math.min(1, dt / Math.max(dt, S.faellt - t)); this.p.x += zx * k; this.p.z += zz * k; }
        if (this.phase2 && t >= this.steckBis && t < S.steckt) { this.zt = S.steckt; break; }
        if (t >= S.steckt && t < 7.1) { const aus = p.r + 1.4 - 1.0; this.p.addScaledVector(r, aus / (7.1 - S.steckt) * dt); }
        if (t >= 7.05 && p.steckt) this.eis.freigeben(p);
        if (t > S.dauer) { this.platte_ = null; this.setze('gehen'); this.T.ansturm = Math.max(this.T.ansturm, 9); } break;
      }
      case 'taumeln': if (t > W.taumeln) this.setze('gehen'); break;
      case 'bricht': {
        const S = W.bricht; if (t >= S.schlag) {
          if (!this.ring) { const m = this.schlagOrt(); this.ring = { mitte: m, getroffen: new Set() }; this.eis?.aufschlagen(this.M.mitte[0], this.M.mitte[1], this.M.radius, true); this.kreis(m, W.hammer.r, W.hammer.schaden, W.hammer.wucht, lebend); }
          const r = W.hammer.von + (t - S.schlag) * W.hammer.tempo; if (r < W.hammer.bis + 5) this.welle(this.ring, r, W.hammer.breite, W.hammer.welle, 1.3, lebend);
        }
        if (t > S.dauer) { this.ring = null; this.T.ansturm = Math.min(this.T.ansturm, 3); this.setze('gehen'); } break;
      }
    }
  }
  einbrechen(p) {
    this.platte_ = p; this.eingebrochen++; this.eis.einbrechen(p); this.setze('einbruch'); this.zt = 0; this.ring = null; this.stuecke = []; this.ton('at_ruf', { pegel: 1.3 }); this.leben = Math.max(1, this.leben - this.lebenMax * W.einbruch.leben);
    this.melden('Er bricht ein', this.eingebrochen < 3 ? 'An seinen Rücken, bevor er sich befreit' : 'Jetzt an seinen Rücken'); this.pruefen();
  }
  taumeln(text, unter) { this.ring = null; this.stuecke = []; this.setze('taumeln'); this.zt = 0; if (text) this.melden(text, unter); }
  wurfOrt(h) {
    const q = h.fuss, dx = q.x - this.p.x, dz = q.z - this.p.z, l = klemm(Math.hypot(dx, dz), 4, W.wurf.weite - 0.4), w = this.blick + klemm(wd(Math.atan2(dx, dz), this.blick), -0.6, 0.6), p = V(this.p.x + Math.sin(w) * l, 0, this.p.z + Math.cos(w) * l), k = this.umfeld?.deckung(this.p, p); if (k) return k;
    const b = this.boden(p.x, p.z); p.y = q.y - b > 0.6 && this.stehtStill(h) ? q.y : b; return p;
  }
  schlagOrt() { const m = this.welt2(0, W.hammer.ort); m.y = this.boden(m.x, m.z); return m; }
  // Drehung mit dem Anker: erst holt er nach rechts aus, dann gut eine Runde
  schwungWinkel(t) { const S = W.schwung, a = glatt((t - 0.3) / (S.warn - 0.45)), u = klemm((t - S.warn) / S.dreht, 0, 1), v = u < 0.18 ? u * u / 0.36 : u - 0.09; return -0.9 * a + (0.9 + 2 * Math.PI * S.runden) * v / 0.91; }
  // Wo der Anker liegt, während er ihn an der Kette zurückreißt
  zugOrt(t) { const S = W.wurf, u = klemm((t - S.zieht) / (S.da - S.zieht), 0, 1) ** 1.6, e = this.welt2(-0.9, 3.4); return V(this.ziel_.x + (e.x - this.ziel_.x) * u, 0, this.ziel_.z + (e.z - this.ziel_.z) * u); }

  // ---------- Treffer ----------
  teilSchaden(z, n, info, element, gift) {
    if (gift) n *= W.gift; else if (info.art === 'zauber') n *= W.zauber; else if (info.art === 'schuss' && z.name !== 'leib') n *= W.kugel; else if (info.art === 'brand') n *= W.brand;
    n *= z.name === 'wunde' ? W.wunde * (this.phase2 ? 1.15 : 1) : W.leib; if (this.steckt) n *= W.steckt; return [n, 0];
  }
  bricht() {}
  phaseZwei() { if (this.platte_?.steckt) this.eis.freigeben(this.platte_); this.platte_ = null; this.ring = null; this.stuecke = []; this.setze('bricht'); this.zt = 0; this.ton('at_ruf', { pegel: 1.4, nach: 0.9 }); this.melden('Er zerschlägt das Eis', 'Spring über die Welle, der Rand bricht weg'); }
  beiBlitz() { if (this.uhr < this.krampfBis || !['gehen', 'wurf', 'schwung', 'hammer', 'brocken'].includes(this.zustand)) return; this.krampfBis = this.uhr + 18; this.taumeln('Der Blitz läuft durch die Kette', 'Er verkrampft'); }
  festhalten() { this.langsamBis = Math.max(this.langsamBis, this.uhr + 2.5); }
  sterben() { if (this.platte_?.steckt) this.platte_.steckt = false; this.ring = null; this.stuecke = []; this.ton('at_ruf', { pegel: 1.3, tief: 3 }); this.ton('at_sturz', { pegel: 1.4, nach: 2.55 }); this.melden('Der Ankerträger fällt', 'Der Ankerplatz ist frei'); }

  // Was gerade droht, für den Testspieler
  gefahren() {
    if (this.tot) return []; const Z = this.zustand, t = this.zt, L_ = []; this.gefahrId = Z === this.gefahrZ && t >= (this.gefahrT ?? 0) ? this.gefahrId : {}; this.gefahrZ = Z; this.gefahrT = t; const id = this.gefahrId, kreis = (p, r, bis, i = id) => { if (p && bis > t) L_.push({ id: i, form: 'kreis', p, r: r + 0.3, t: bis - t }); };
    const ring = (von, tempo) => L_.push({ id: this.ring, form: 'ring', p: this.ring.mitte, r: von, v: tempo });
    if (Z === 'wurf') { if (t < W.wurf.warn) kreis(this.ziel_, W.wurf.r, W.wurf.warn); else if (t < W.wurf.da && this.ziel_) { const e = this.welt2(-0.9, 3.4), r = e.clone().sub(this.ziel_).setY(0), l = r.length(); L_.push({ id: this.ziel_, form: 'bahn', p: this.ziel_, dir: r.normalize(), l, b: W.wurf.breite + 0.5, t: Math.max(0.05, W.wurf.zieht - t) }); } }
    else if (Z === 'schwung') kreis(this.p, W.schwung.aussen, W.schwung.warn + 0.5); else if (Z === 'brocken') for (const q of this.stuecke) kreis(q.p, W.brocken.r, q.t, q);
    else if (Z === 'hammer') { if (!this.ring) kreis(this.schlagOrt(), W.hammer.r, W.hammer.warn); else ring(W.hammer.von + (t - W.hammer.warn) * W.hammer.tempo, W.hammer.tempo); }
    else if (Z === 'bricht') { if (!this.ring) kreis(this.schlagOrt(), W.hammer.r, W.bricht.schlag); else ring(W.hammer.von + (t - W.bricht.schlag) * W.hammer.tempo, W.hammer.tempo); }
    else if (Z === 'ansturm') L_.push({ id, form: 'bahn', p: this.p, dir: this.vorn(), l: W.ansturm.lang, b: W.ansturm.breite + 0.7, t: Math.max(0.05, W.ansturm.warn - t) });
    if (this.steckt && this.platte_ && this.steckBis - t < W.einbruch.warnt + 0.5) L_.push({ id: this.platte_, form: 'kreis', p: V(this.platte_.x, 0, this.platte_.z), r: this.platte_.r + 0.2, t: 1.2 });
    return L_;
  }

  // ---------- Stand für die Gäste ----------
  standMehr() {
    const e = {}, z = this.zustand, p = q => [r2(q.x), r2(q.y), r2(q.z)]; if (z === 'wurf' && this.ziel_) e.o = p(this.ziel_); if (this.ring) e.m = p(this.ring.mitte); if (this.stuecke.length) e.r = this.stuecke.flatMap(q => [...p(q.p), r2(q.t)]); return e;
  }
  standLesen(e) { if (e.o) this.ziel_ = V(...e.o); this.ring = e.m ? { mitte: V(...e.m) } : null; this.stuecke = []; for (let i = 0; i < (e.r?.length || 0); i += 4) this.stuecke.push({ p: V(e.r[i], e.r[i + 1], e.r[i + 2]), t: e.r[i + 3] }); }

  // ---------- Bild ----------
  schritte(dt) {
    const Z = this.zustand, G = this.glieder, fz = this.Q?.fz || 0, su = this.Q?.su || 0;
    if (fz > 0.03 || su > 0.03 || Z === 'tot') { this.hub = this.schwer = 0; for (const g of G) { if (g.hand) continue; g.heim[1] = 0.1 - fz; const q = this.heim(g, V()); g.p.x += (q.x - g.p.x) * (1 - Math.exp(-dt * 14)); g.p.z += (q.z - g.p.z) * (1 - Math.exp(-dt * 14)); g.p.y = this.boden(g.p.x, g.p.z) - su; g.t = 1; } return; }
    for (const g of G) if (!g.hand) g.heim[1] = 0.1; if (Z === 'ruht') { for (const g of G) if (!g.hand) this.heim(g, g.p); this.hub = this.schwer = 0; return; } this.gang(dt, true, Z === 'ansturm' ? 1.5 : Z === 'schwung' ? 1.7 : 1);
    if (dt > 0) for (const [g, s] of [[G[0], 1], [G[1], -1]]) { const q = this.obj.worldToLocal(g.p.clone()), f = 0.42 - q.x * s; if (f > 0) { const c = Math.cos(this.blick), n = Math.sin(this.blick), w = s * f * Math.min(1, dt * 14); g.p.x += c * w; g.p.z -= n * w; } }   // Beine nie überkreuz
  }
  poseAendern(P) {
    const Z = this.zustand, t = this.zt; if (Z === 'gehen') { const s = Math.sin(this.uhr * 1.2); P.br += 0.04 * s; P.ly += 0.08 * s; }
    if (Z === 'ansturm' && t > W.ansturm.warn) { const s = Math.sin((t - W.ansturm.warn) * 11); P.br += 0.07 * s; P.h += 0.05 * Math.abs(s); P.rz += 0.4 * s; }
    if (Z === 'einbruch' && this.steckt) { const s = Math.sin(t * 4.2); P.ly += 0.25 * Math.max(0, s); P.ry += 0.25 * Math.max(0, -s); P.lz += 0.15 * s; P.rz -= 0.15 * s; }
  }
  vorGliedern(dt, Q) {
    const N = this.N; N.brust.rotation.set(Q.bn, Q.bg, Q.br, 'YXZ'); const wohin = this.zielP && !this.tot && !['ruht', 'schwung', 'einbruch'].includes(this.zustand) ? klemm(wd(this.zu(this.zielP), this.blick) - Q.g - Q.bg, -0.8, 0.8) : 0; this.kopfG = (this.kopfG || 0) + (wohin - (this.kopfG || 0)) * Math.min(1, dt * 4);
    N.kopf.rotation.set(Q.kn + 0.03 * Math.sin(this.uhr * 1.5), this.kopfG * 0.8, 0.05 * Math.sin(this.uhr * 0.8), 'YXZ'); N.kiefer.rotation.x = klemm(Q.ki, 0, 1.1) * 0.42;
  }
  teilePosieren(dt, Q) {
    const N = this.N, Z = this.zustand, bein = [];
    for (const s of ['l', 'r']) { const a = N['bein_' + s + '_o'].position, k = N['bein_' + s + '_u'].getWorldPosition(V()), f = N['fuss_' + s].getWorldPosition(V()); N.koerper.worldToLocal(k); N.koerper.worldToLocal(f); for (const u of [0.15, 0.3, 0.55, 0.8, 1]) bein.push([...a.clone().lerp(k, u).toArray(), 0.42 - 0.08 * u]); for (const u of [0.2, 0.4, 0.6]) bein.push([...k.clone().lerp(f, u).toArray(), 0.28]); }
    this.wehen('schurz_v', dt, { max: 0.9, nur: -1 }); this.auflegen(N.schurz_v, -1, 0.55, 1.4, bein); this.wehen('schurz_h', dt, { max: 0.9, nur: 1 }); this.auflegen(N.schurz_h, 1, 0.6, 1.5, bein);
    const brust = []; for (const [y, z, r] of [[2.0, 0.34, 0.24], [1.7, 0.42, 0.26], [1.35, 0.44, 0.26], [1.0, 0.36, 0.26]]) for (const x of [-0.2, 0.2]) brust.push([...N.kiefer.worldToLocal(N.brust.localToWorld(V(x, y, z))).toArray(), r]);
    this.wehen('bart', dt, { traeg: 0.05, max: 0.45 }); this.auflegen(N.bart, -1, 0.3, 1.3, brust);
    const zu = Z === 'wurf' || Z === 'schwung' || Z === 'hammer' || Z === 'brocken' || Z === 'ruht' ? 0.6 : Z === 'einbruch' || Z === 'steigt' ? -0.3 : 0.12; this.finger = (this.finger ?? 0) + (zu - (this.finger ?? 0)) * Math.min(1, dt * 8); N.finger_l.quaternion.setFromAxisAngle(FINGER, this.finger);
    this.ankerBild(dt, Q); this.stueckeBild(dt);
  }
  // Hängendes Teil so weit anheben (sinn −1 nach vorn, 1 nach hinten), dass es auf den Punkten [x, y, z, r] aufliegt (Lage im Eltern-Knoten); halb und lang: seine Maße
  auflegen(k, sinn, halb, lang, punkte) {
    let a = 0; const o = k.position; for (const [x, y, z, r] of punkte) { const u = o.y - y; if (Math.abs(x - o.x) > halb + r * 0.8 || u < 0.08 || u > lang + r) continue; const vor = -sinn * (z - o.z) + r; if (vor > 0) a = Math.max(a, Math.atan2(vor, klemm(u, 0.3, lang))); }
    a = Math.min(a, 1.35); k.rotation.x = sinn < 0 ? Math.min(k.rotation.x, -a) : Math.max(k.rotation.x, a);
  }

  // ---------- Bild: Anker und Kette ----------
  faust(s = 'r') { const N = this.N; return N['hand_' + s].localToWorld(N['finger_' + s].position.clone().add(N['daumen_' + s].position).multiplyScalar(0.5)); }
  ketteBauen() {
    const g = new T.TorusGeometry(0.088, 0.034, 6, 12).rotateX(Math.PI / 2).scale(1, 1, 1.75), m = new T.MeshStandardMaterial({ name: 'ankerkette', color: '#2b2e32', metalness: 0.55, roughness: 0.62 }); this.kette = new T.InstancedMesh(g, m, 72); this.kette.frustumCulled = false; this.kette.castShadow = true; this.szene.add(this.kette);
    const k = new T.DodecahedronGeometry(0.62, 0), P = k.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), s = 0.8 + 0.35 * Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7)); P.setXYZ(i, x * s, y * s * 0.8, z * s); } k.computeVertexNormals();
    this.brockenNetz = new T.InstancedMesh(k, new T.MeshStandardMaterial({ name: 'eisbrocken', color: '#86bccb', roughness: 0.18, metalness: 0, flatShading: true, emissive: '#17404c', emissiveIntensity: 0.4 }), 8); this.brockenNetz.frustumCulled = false; this.brockenNetz.castShadow = true; this.brockenNetz.visible = false; this.szene.add(this.brockenNetz);
  }
  // Lage aus der Richtung, in die der Schaft zeigt; der Stock bleibt dabei möglichst waagrecht, ein Arm gräbt sich ins Eis
  lage(h) { const y = h.clone().normalize().negate(), z = V().crossVectors(h, HOCH); if (z.lengthSq() < 0.03) z.copy(this.vorn(this.blick + Math.PI / 2)); z.addScaledVector(y, -y.dot(z)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(y, z), y, z)); }
  ankerBild(dt, Q) {
    const K = this.N.anker, H = this.faust(), Z = this.zustand, t = this.zt, S = this.anker ||= { p: this.welt2(0, 1.55).setY(this.p.y + 2.68), v: V(), q: this.lage(UNTEN), schleift: 0 }, alt = S.p.clone(), B = this.p.y; let soll = null, h = null, schnell = 14, hart = 22;
    const stelle = (x, y, z) => { const q = this.welt2(x, z); q.y = B + y; return q; }, faeuste = () => H.clone().add(this.faust('l')).multiplyScalar(0.5), schlag = () => { const w = Q.w * Math.PI / 180, r = this.vorn(this.blick + Q.g); return r.multiplyScalar(Math.cos(w)).setY(Math.sin(w)); };
    if (Z === 'ruht' || (Z === 'steigt' && t < W.steigt.los + 0.5)) { const u = Z === 'steigt' ? glatt((t - 0.8) / 0.9) : 0; soll = stelle(-0.4 * u, 2.68 + 1.5 * u, 1.55); h = UNTEN.clone(); schnell = 40; }
    else if (Z === 'wurf' && this.ziel_ && t < W.wurf.da + 0.05) {
      const F = W.wurf, z = this.ziel_, r = z.clone().sub(this.p).setY(0).normalize(), steht = z.clone().addScaledVector(r, -1.75); steht.y = z.y + 2.15;
      if (t < F.wirft) { const P = [stelle(-2.3, 1.0, -0.6), stelle(-2.8, 1.7, -2.2), stelle(-2.0, 6.3, -2.0), stelle(-1.0, 7.0, 0.2)], T_ = [0.1, 0.5, 0.95, F.wirft]; if (t > T_[0]) { let i = 0; while (i < 2 && t >= T_[i + 1]) i++; const u = klemm((t - T_[i]) / (T_[i + 1] - T_[i]), 0, 1); soll = P[i].lerp(P[i + 1], i === 2 ? u * u : glatt(u)); schnell = t > 0.9 ? 60 : 16; h = soll.clone().sub(H).normalize(); } }
      else if (t < F.warn) { const u = (t - F.wirft) / (F.warn - F.wirft), a = stelle(-1.0, 7.0, 0.2); soll = a.lerp(steht, u); soll.y += Math.sin(Math.PI * u) * 1.2 * klemm(z.distanceTo(this.p) / 12, 0.3, 1); schnell = 90; hart = 40; h = z.clone().sub(soll).normalize(); }
      else if (t < F.zieht) { soll = steht; schnell = 90; hart = 60; h = z.clone().sub(steht).add(V(0, -0.35, 0)).normalize(); }
      else { const q = this.zugOrt(t), u = klemm((t - F.zieht) / 0.25, 0, 1); q.y = this.boden(q.x, q.z) + LIEGT; soll = steht.lerp(q.addScaledVector(r, -SCHAFT * 0.5 * u), u); schnell = 60; hart = 16; h = r.clone().setY(-0.35 * (1 - u)); }
    } else if (Z === 'schwung' && t > 0.35 && t < W.schwung.warn + W.schwung.dreht + 0.12) {
      const u = glatt((t - 0.35) / (W.schwung.warn - 0.35)), los = klemm((t - W.schwung.warn) / 0.3, 0, 1); soll = stelle(-1.9 * (1 - los) - 0.1, 0.85 + 0.5 * los, 1.6 + 2.3 * los - 1.8 * u * (1 - los)); schnell = 30; hart = 26; h = this.vorn(this.blick - (1 - los) * 1.5).setY(0.02);
    } else if (Z === 'hammer' || Z === 'brocken' || Z === 'bricht') { const e = KURVEN[Z][KURVEN[Z].length - 1][0]; if (t > 0.2 && t < e - 0.55) { soll = faeuste(); schnell = 45; hart = 45; h = schlag(); } }
    else if (Z === 'einbruch' && t < W.einbruch.dauer - 0.4) { const q = stelle(-1.3, 0, 3.1); q.y = this.boden(q.x, q.z) + LIEGT; soll = q; schnell = 7; h = this.vorn(this.blick - 0.35); }
    if (soll) { S.p.lerp(soll, 1 - Math.exp(-Math.max(dt, 0) * schnell)); if (dt > 0) S.v.copy(S.p).sub(alt).divideScalar(dt).clampLength(0, 26); S.schleift = Z === 'wurf' && t > W.wurf.zieht ? 8 : 0; }
    else if (dt > 0) {   // frei: fällt, liegt, wird an der Kette nachgezogen und bleibt neben ihm
      S.v.y -= 16 * dt; S.p.addScaledVector(S.v, dt); const b = this.boden(S.p.x, S.p.z) + LIEGT; if (S.p.y < b) { if (S.v.y < -3) { this.staub(S.p.clone().setY(b - LIEGT), 6, 1.1, SCHNEE); this.ton2('at_schlag', { p: S.p, pegel: 0.5, tief: 2 }); } S.p.y = b; S.v.y = 0; const r = Math.exp(-dt * 9); S.v.x *= r; S.v.z *= r; }
      const dx = S.p.x - H.x, dz = S.p.z - H.z, l = Math.hypot(dx, dz) || 1, zieh = Math.max(0, l - 1.9); if (zieh > 0) { S.p.x -= dx / l * zieh * Math.min(1, dt * 7); S.p.z -= dz / l * zieh * Math.min(1, dt * 7); }
      const q = this.obj.worldToLocal(S.p.clone()), f = Math.hypot(q.x, q.z), w = Math.atan2(q.x, q.z), rand = Z === 'tot' ? 3.0 : 2.3; if (f < rand) { q.x += Math.sin(w) * (rand - f) * Math.min(1, dt * 9); q.z += Math.cos(w) * (rand - f) * Math.min(1, dt * 9); } const seit = wd(w, -2.0); if (Math.abs(seit) > 0.8 && f < 4) { const n = w - Math.sign(seit) * Math.min(Math.abs(seit) - 0.8, 1.8 * dt), g = Math.max(f, rand); q.x = Math.sin(n) * g; q.z = Math.cos(n) * g; }
      { const y = S.p.y, n = this.obj.localToWorld(q); S.p.set(n.x, y, n.z); } S.schleift = Math.hypot(S.p.x - alt.x, S.p.z - alt.z) / dt;
    }
    if (!h) { h = S.p.clone().sub(H).setY(0); const k = this.obj.worldToLocal(S.p.clone()); if (Math.hypot(k.x, k.z) < 3.5) h.add(this.vorn(this.blick - 2.3).multiplyScalar(1.5)); h.normalize().setY(S.p.y - this.boden(S.p.x, S.p.z) > LIEGT + 0.1 ? -0.5 : 0); hart = 5; }
    S.q.slerp(this.lage(h), 1 - Math.exp(-Math.max(dt, 0) * hart)); K.position.copy(this.obj.worldToLocal(S.p.clone())); K.quaternion.copy(this.obj.getWorldQuaternion(new T.Quaternion()).invert().multiply(S.q)); this.ketteLegen(H, S.p, Z === 'schwung' || (Z === 'wurf' && t > W.wurf.zieht - 0.35));
    if (dt > 0 && S.schleift > 0.8 && S.p.y - this.boden(S.p.x, S.p.z) < LIEGT + 0.2) {   // der Arm pflügt durch das Eis
      const o = S.p.clone().addScaledVector(UNTEN.clone().applyQuaternion(S.q), SCHAFT * 0.92); o.y = this.boden(o.x, o.z) + 0.08; const viel = S.schleift > 4; if (Math.random() < dt * (viel ? 40 : 9)) this.eis?.splitter.werfen(o, 0.4, viel ? 6 : 2, viel ? 0.8 : 0.4); if (viel && Math.random() < dt * 22) this.fx.rauch?.(o, { n: 2, farbe: SCHNEE, groesse: 1.1, dauer: 1.1, tempo: 1.4 });
      if ((this.schleifT = (this.schleifT ?? 0) - dt) < 0) { this.schleifT = 1.25; this.ton2('at_schleifen', { p: S.p, pegel: viel ? 0.9 : 0.4 }); }
    }
  }
  ketteLegen(a, b, straff) {
    const G = this.kette, d = b.clone().sub(a), l = d.length(), n = klemm(Math.round(l * (straff ? 1 : 1.06) / GLIED), 1, G.count), durch = straff ? 0.03 * l : Math.min(1.1, 0.1 * l + 0.25), m = new T.Matrix4(), q = new T.Quaternion(), dr = new T.Quaternion(), Z_ = V(0, 0, 1), pkt = i => { const u = i / n, p = a.clone().addScaledVector(d, u); p.y = Math.max(p.y - durch * 4 * u * (1 - u), Math.min(p.y, this.boden(p.x, p.z) + 0.07)); return p; };
    let p = pkt(0); for (let i = 0; i < n; i++) { const z = pkt(i + 1), e = z.clone().sub(p), h = e.length(); q.setFromUnitVectors(Z_, e.divideScalar(h || 1)); if (i % 2) q.multiply(dr.setFromAxisAngle(Z_, Math.PI / 2)); G.setMatrixAt(i, m.compose(p.clone().add(z).multiplyScalar(0.5), q, V(1, 1, Math.max(0.6, h / GLIED)))); p = z; } for (let i = n; i < (this.ketteN || 0); i++) G.setMatrixAt(i, m.makeScale(0, 0, 0)); this.ketteN = n; G.instanceMatrix.needsUpdate = true; G.visible = this.sichtbar;
  }
  stueckeBild() {
    const G = this.brockenNetz, S = W.brocken, an = this.zustand === 'brocken' && this.stuecke.length > 0; if (!an) { G.visible = false; return; } G.visible = true; const m = new T.Matrix4(), t = this.zt, a = this.welt2(0, 3.6).setY(this.p.y + 1.6);
    for (let i = 0; i < 8; i++) { const q = this.stuecke[i], u = q ? 1 - (q.t - t) / S.fall : 2; if (!q || u >= 1 || u < 0) { G.setMatrixAt(i, m.makeScale(0, 0, 0)); continue; } const p = a.clone().lerp(q.p, u), hoch = 4 + 0.18 * a.distanceTo(q.p); p.y += Math.sin(Math.PI * u) * hoch + 0.4 * (1 - u); G.setMatrixAt(i, m.compose(p, new T.Quaternion().setFromEuler(new T.Euler(u * 7 + i, u * 5 + i * 2, i)), V(1, 1, 1).multiplyScalar(1 + 0.15 * (i % 3)))); } G.instanceMatrix.needsUpdate = true;
  }
  // Splitter, Schnee und Töne an festen Stellen der Bewegung (läuft bei jedem Spieler selbst)
  aufschlag(dt) {
    const Z = this.zustand, t = this.zt, vor = this.ztVor?.[0] === Z ? this.ztVor[1] : -1, bei = s => vor < s && t >= s && t - s < 0.3; this.ztVor = [Z, t]; if (!(dt > 0)) return; const o = { p: this.p };
    const knall = (p, k = 1) => { const q = p.clone().setY(p.y + 0.1); this.staub(p, 14 * k | 0, 2.1 * Math.sqrt(k), SCHNEE); this.eis?.splitter.werfen(q, 1.6 * k, 60 * k | 0, 1.2); this.ton2('at_schlag', { p, pegel: 1.35 }); this.wackeln(p, 11 * k, 32); };
    if (Z === 'steigt') { if (bei(W.steigt.los)) { const p = this.welt2(0, 1.6); this.staub(p, 10, 1.6, SCHNEE); this.ton2('kette_hebt', { p, pegel: 1.2, tief: 4 }); } if (bei(W.steigt.schrei)) { this.ton2('at_ruf', { ...o, pegel: 1.35 }); this.wackeln(this.p, 6, 28); this.fx.rauch?.(this.mund(), { n: 7, farbe: '#cfe0ea', groesse: 0.5, dauer: 1.2, tempo: 1.8 }); } }
    else if (Z === 'wurf') { if (bei(0.75)) this.ton2('at_schwung', { ...o, pegel: 1 }); if (bei(W.wurf.warn) && this.ziel_) knall(this.ziel_, 0.8); if (bei(W.wurf.zieht)) { this.ton2('kette_schlag', { ...o, pegel: 1.2, tief: 5 }); this.ton2('at_aechzen', { ...o, pegel: 0.9 }); if (this.ziel_) this.staub(this.ziel_, 8, 1.5, SCHNEE); } }
    else if (Z === 'schwung') { for (const s of [0.9, W.schwung.warn + 0.15, W.schwung.warn + 0.7, W.schwung.warn + 1.15]) if (bei(s)) this.ton2('at_schwung', { ...o, pegel: s > W.schwung.warn ? 1.25 : 0.7, tief: s > W.schwung.warn ? 1 : 0 }); if (t > W.schwung.warn && t < W.schwung.warn + W.schwung.dreht && this.anker && Math.random() < dt * 26) { const p = this.anker.p.clone().addScaledVector(UNTEN.clone().applyQuaternion(this.anker.q), SCHAFT); this.fx.rauch?.(p.setY(this.p.y + 0.3), { n: 1, farbe: SCHNEE, groesse: 1.1, dauer: 0.8, tempo: 1 }); } }
    else if (Z === 'hammer') { if (bei(1.05)) this.ton2('at_schwung', { ...o, pegel: 1, tief: 3 }); if (bei(W.hammer.warn)) knall(this.schlagOrt(), 1.2); }
    else if (Z === 'brocken') { if (bei(0.72)) { const p = this.welt2(0, 4.2); knall(p.setY(this.boden(p.x, p.z)), 0.5); } if (bei(W.brocken.warn)) { const p = this.welt2(0, 4.0); this.staub(p, 12, 1.8, SCHNEE); this.eis?.splitter.werfen(p.clone().setY(0.05), 1.4, 30); this.ton2('eis_bricht', { p, pegel: 1.2 }); } for (const q of this.stuecke) if (vor < q.t && t >= q.t && t - q.t < 0.3) { this.eis?.splitter.werfen(q.p.clone().setY(q.p.y + 0.05), 0.8, 22); this.staub(q.p, 5, 1.2, SCHNEE); this.ton2('eis_bricht', { p: q.p, pegel: 0.7, tief: -2 }); this.wackeln(q.p, 4, 12); } }
    else if (Z === 'ansturm') { if (bei(0.5)) this.staub(this.welt2(-0.7, -0.6), 6, 1.2, SCHNEE); if (bei(W.ansturm.warn)) this.wackeln(this.p, 5, 26); if (t > W.ansturm.warn && Math.random() < dt * 18) this.staub(this.welt2(zw(-0.8, 0.8), -0.4), 2, 1.3, SCHNEE); }
    else if (Z === 'einbruch') { if (bei(W.einbruch.faellt - 0.05)) this.wackeln(this.p, 13, 34); if (t > 0.8 && t < this.steckBis && Math.random() < dt * 5) { const a = Math.random() * 6.28, p = V(this.p.x + Math.sin(a) * 1.2, 0.1, this.p.z + Math.cos(a) * 1.2); this.fx.splitter?.(p, { n: 7, farbe: '#9fcede', tempo: 2.6, dauer: 0.7, groesse: 0.09, stoff: 'wasser' }); } for (const s of [2.2, 4.0]) if (bei(s)) this.ton2('at_aechzen', { ...o, pegel: 0.9 }); if (bei(this.steckBis - W.einbruch.warnt)) this.ton2('eis_knackt', { ...o, pegel: 1.4 }); if (bei(7.1)) { this.staub(this.p, 8, 1.5, SCHNEE); this.ton2('wasser_wurf', { ...o, pegel: 0.9, tief: 3 }); } }
    else if (Z === 'taumeln') { if (bei(0.72)) { this.staub(this.p, 8, 1.6, SCHNEE); this.ton2('at_aechzen', { ...o, pegel: 1.1 }); this.wackeln(this.p, 6, 22); } }
    else if (Z === 'bricht') { if (bei(1.95)) this.ton2('at_schwung', { ...o, pegel: 1.2, tief: 3 }); if (bei(W.bricht.schlag)) { knall(this.schlagOrt(), 1.8); this.ton2('at_schlag', { ...o, pegel: 1.4, tief: 5, nach: 0.06 }); this.wackeln(this.p, 16, 50); } }
    else if (Z === 'tot') { if (bei(1.23)) { this.staub(this.p, 10, 1.8, SCHNEE); this.wackeln(this.p, 8, 30); this.ton2('at_tritt', { ...o, pegel: 1.4, tief: 3 }); } if (bei(2.63)) { const q = this.welt2(0, 2.2); this.staub(q, 18, 2.6, SCHNEE); this.wackeln(q, 14, 38); } }
    if (!this.tot && Z !== 'ruht' && (this.hauchT = (this.hauchT ?? 1) - dt) < 0) { this.hauchT = Z === 'gehen' ? 2.6 : 1.5; this.fx.rauch?.(this.mund(), { n: 2, farbe: '#cfe0ea', groesse: 0.26, dauer: 1.1, tempo: 0.5 }); }
  }
  mund() { return this.N.kopf.localToWorld(V(0, 0.34, 0.5)); }
  // Ton, den jeder selbst aus der Bewegung auslöst (reist nicht im Stand)
  ton2(n, o) { const e = this.ev; this.ev = []; const N = this.netz; this.netz = null; this.ton(n, o); this.netz = N; this.ev = e; }
  zieleNachfuehren() {
    const N = this.N, z = this.ziel, ruht = this.zustand === 'ruht'; for (const q of this.alle) q.zu = ruht;
    z.leib.p.copy(this.p); N.koerper.localToWorld(z.leib.rumpf.set(0, 0.6, 0.05)); N.brust.localToWorld(z.leib.kopf.set(0, 1.7, 0));
    const q = z.wunde; N.brust.localToWorld(q.rumpf.set(0, 1.62, -0.6)); q.kopf.copy(q.rumpf); const y = this.boden(q.rumpf.x, q.rumpf.z); if (q.rumpf.y - y < W.reicht) q.p.set(q.rumpf.x, y, q.rumpf.z); else q.p.copy(q.rumpf);
  }
  zeichnen(dt) {
    this.aufschlag(dt); const Z = this.zustand, t = this.zt, w = this.warn, K = w.kreis; K.an = false; w.innen.an = false;
    const kreis = (p, r, u) => { K.an = u >= 0 && u < 1.1; K.p.copy(p); K.r = r; K.u = klemm(u, 0, 1); };
    if (Z === 'wurf' && this.ziel_) kreis(this.ziel_, W.wurf.r, t / W.wurf.warn); else if (Z === 'hammer' && !this.ring) kreis(this.schlagOrt(), W.hammer.r, t / W.hammer.warn); else if (Z === 'bricht' && !this.ring) kreis(this.schlagOrt(), W.hammer.r, t / W.bricht.schlag); else if (Z === 'schwung' && t < W.schwung.warn + W.schwung.dreht) { kreis(this.p, W.schwung.aussen, t / (W.schwung.warn + 0.1)); w.innen.an = true; w.innen.p.copy(this.p); w.innen.r = W.schwung.innen; w.innen.kraft = 1.1; }
    const R0 = w.ring, bis = Z === 'bricht' ? W.hammer.bis + 5 : W.hammer.bis; R0.an = (Z === 'hammer' || Z === 'bricht') && !!this.ring; if (R0.an) { R0.r = W.hammer.von + (t - (Z === 'bricht' ? W.bricht.schlag : W.hammer.warn)) * W.hammer.tempo; if (R0.r > bis) R0.an = false; R0.p.copy(this.ring.mitte); R0.kraft = 1.3 * (1 - glatt((R0.r - bis + 3) / 3)); }
    const B = w.bahn; B.an = Z === 'ansturm' && t > 0.2 && t < W.ansturm.warn + 0.5; if (B.an) { B.p.copy(this.p); B.blick = this.blick; B.laenge = W.ansturm.lang; B.u = klemm(t / W.ansturm.warn, 0, 1); }
    const C = w.zug; C.an = Z === 'wurf' && t > W.wurf.warn + 0.1 && t < W.wurf.da && !!this.ziel_; if (C.an) { const e = this.welt2(-0.9, 3.4), r = e.clone().sub(this.ziel_); C.p.copy(this.ziel_); C.blick = Math.atan2(r.x, r.z); C.laenge = Math.hypot(r.x, r.z); C.u = klemm((t - W.wurf.warn) / (W.wurf.zieht - W.wurf.warn), 0, 1); }
    w.stuecke.forEach((k, i) => { const q = Z === 'brocken' && this.stuecke[i]; k.an = !!q && t < q.t; if (k.an) { k.p.copy(q.p); k.r = W.brocken.r; k.u = klemm(1 - (q.t - t) / W.brocken.fall, 0, 1); } });
    // Die offene Stelle und die Augen glühen rot, heller, solange er im Eis steckt
    const puls = 0.8 + 0.2 * Math.sin(this.uhr * 2.4), soll = this.tot ? Math.max(0, 1.6 - t) : Z === 'ruht' ? 0.5 : (this.steckt ? 5.5 : this.phase2 ? 4 : 2.4) * puls; this.hell = (this.hell ?? 0) + (soll - (this.hell ?? 0)) * Math.min(1, dt * 6); if (this.haut) this.haut.emissiveIntensity = this.hell + Math.max(this.ziel.wunde.leuchten * 3, this.ziel.leib.leuchten * 0.4);
    this.leisteZeichnen(dt);
  }
}
