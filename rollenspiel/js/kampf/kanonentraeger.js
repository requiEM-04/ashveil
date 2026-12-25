// Der Kanonenträger (Insel 9, Vorstadt): fünf Meter Balken und Eisen auf zwei Beinen, auf der rechten Schulter ein Bronzegeschütz, links
// eine Eisenzange, oben der Geschützmeister, im Bauch hinter Gittertüren der glühende Kern. Er bricht aus dem ausgebrannten Gasthof,
// richtet sich auf und schießt zuerst auf das Stadttor. Gerüst, Netz und Gang: riese.js. Hier stehen Werte, Angriffe, Kurven und Teile.
// Schwachstellen: pulver (Kasten am Rücken: bricht er, brennt eine Zündschnur, dann fliegt er ihm um die Ohren und das Geschütz schweigt),
// halterung (rechte Schulter: bricht sie, reißt das Geschütz ab und rollt davon), kern (offen beim Laden, beim Taumeln und in der zweiten
// Hälfte), leib (Holz und Eisen, gepanzert). Nach jedem Schuss geht er zum Laden in die Knie: dann erreicht auch die Klinge alles.
// Mauern halten die Kugel auf. Schwarzwasser macht das Pulver nass: der nächste Schuss verpufft.
// Zustände: ruht → steigt → gehen ↔ schuss | kartaetsche → laden | greifen → haken | fegen | doppel | stampf | wurf | zuendet → taumeln | phase; tot
import * as T from 'drei';
import { R, OHNE_GEGNER } from '../physik.js?v=n0.125';
import { Riese, V, r2, wd, klemm, glatt } from './riese.js?v=n0.125';
import { RiesenPose, kurvenFuellen } from './riesenpose.js?v=n0.125';

export const W = {
  titel: 'Der Kanonenträger', ruht: 'sinkt zurück in die Glut', leben: 1120, mehrSpieler: 0.6, zweite: 0.5, xp: 460,
  panzer: 0.3, panzerOffen: 0.5, giftPanzer: 0.7, brandPanzer: 0.9,
  kern: 0.5, kernOffen: 1.1, kernTief: 1.5, pulver: 170, halterung: 210, teilAnteil: 0.5, feuerPulver: 1.6,
  gift: 0.9, kugel: 1.25, zauber: 1.1,
  gehen: 1.9, drehen: 1.1, nah: 3.3, trittTon: 'traeger_tritt', trittTief: 0,
  steigt: { dauer: 6.1, bricht: 1.75, r: 2.6, schaden: 15, wucht: 2.4, geht: 1.6, da: 3.5, schuss: 5.2 },
  schuss: { min: 5.5, max: 30, warn: 1.9, ziel: 1.3, tempo: 52, r: 2.5, schaden: 28, breite: 0.55, streif: 20, wucht: 2.8, dauer: 2.35, pause: 7 },
  kartaetsche: { min: 1.6, max: 8, warn: 1.2, ziel: 0.55, laenge: 8.5, breite: 2.1, schaden: 20, wucht: 2.2, dauer: 1.65, pause: 7 },
  laden: { dauer: 3.5, auf: 0.55, zu: 3.0 },
  greifen: { weite: 5.4, warn: 1.0, ziel: 0.45, r: 1.45, vor: 1.1, schaden: 20, wucht: 1.8, dauer: 1.9, pause: 5 }, haken: 2.7,
  fegen: { weite: 4.4, warn: 1.0, zweiter: 0.75, r: 2.7, mitte: 1.8, schaden: 14, wucht: 2.2, dauer: 1.9, doppelt: 2.6, pause: 5.5 },
  stampf: { weite: 4.6, warn: 1.05, r: 1.8, schaden: 13, welle: 11, tempo: 9, von: 1.2, bis: 13, breite: 0.9, wucht: 2.0, dauer: 1.9, pause: 10 },
  wurf: { min: 5, warn: 1.25, flug: 0.8, r: 2.2, schaden: 19, wucht: 1.8, dauer: 2.3, pause: 6.5 },
  zuendet: { dauer: 1.7, r: 4.0, schaden: 25, wucht: 3.4, anteil: 0.1 },
  taumeln: 4.2, taumelPause: 16, phase: 2.6, nass: 9, nassPause: 24,
};
const ZUSTAND = ['ruht', 'steigt', 'gehen', 'schuss', 'kartaetsche', 'laden', 'greifen', 'haken', 'fegen', 'doppel', 'stampf', 'wurf', 'zuendet', 'taumeln', 'phase', 'tot'];
const TIEF = { laden: [0.45, W.laden.zu + 0.1], haken: [0, W.haken - 0.35], taumeln: [0.5, W.taumeln - 0.45] };   // er kniet: auch der Nahkampf erreicht Kern, Pulver und Halterung
const ROHR = 1.62, DICK = 0.32;   // Mündung vor dem Lager, größter Halbmesser des Rohrs

// ---------- Kurven ----------
// Zusätzliche Kanäle: kw wie sehr das Rohr dem Ziel folgt, kp Neigung ohne Ziel (rad, Mündung hinab +), rk Rückstoß, lu Lunte brennt, gi Gitter auf,
// gz Zange auf, hu Zange auf ihrem Weg zum Ort des Griffs, fs gehobener Fuß beim Stampfen, kn und kg Nicken und Drehen des Geschützmeisters
const STAND = { x: 0, h: 2.22, z: 0, n: 0.04, r: 0, g: 0, lf: 1, lx: 1.86, ly: 1.72, lz: 0.42, kw: 0, kp: 0.02, rk: 0, lu: 0, gi: 0, gz: 0.3, hu: 0, fs: 0, kn: 0, kg: 0 };
const hand = (x, y, z) => ({ lx: x, ly: y, lz: z }), KNIE = { h: 1.28, n: 0.2 }, SITZT = { h: 1.12, n: 0.6, z: 0, ...hand(1.35, 1.12, 1.35), gz: 0.1, kn: 0.45, kp: 0.1 };
const RUECK = [{ rk: 1, lu: 0, n: -0.2, z: -0.34, h: 2.08, r: -0.07, g: -0.08, kn: -0.12 }, 'aus'];
export const KURVEN = kurvenFuellen({
  ruht: [[0, SITZT]],
  steigt: [[0, SITZT], [0.9, { h: 1.1, n: 0.64 }], [1.4, { h: 1.36, n: 0.42, kn: 0.1, ...hand(1.3, 2.5, 0.2), gz: 0.9 }], [W.steigt.bricht, { h: 1.42, n: 0.58, z: 0.3, ...hand(1.15, 1.7, 2.0), gz: 0.5 }, 'in'], [2.4, { h: 1.6, n: 0.5, z: 0.1, ...hand(1.75, 1.5, 1.0) }], [3.4, { h: 1.75, n: 0.34, z: 0 }],
    [4.1, { h: 2.32, n: -0.12, ...hand(2.0, 1.9, 0.1), gz: 0.6 }], [4.6, { h: 2.18, n: 0, kw: 1, lu: 1, kn: 0.05, ...hand(1.8, 1.5, 0.4) }], [W.steigt.schuss, {}], [W.steigt.schuss + 0.07, ...RUECK], [5.7, { rk: 0.2, n: 0.02, z: -0.05, r: 0, g: 0, kw: 0 }], [W.steigt.dauer, { ...STAND }]],
  gehen: [[0, {}]],
  schuss: [[0, {}], [0.45, { h: 2.06, n: 0.16, kw: 1, lu: 1, kn: 0.08, kg: -0.12, ...hand(2.0, 1.55, 0.35), gz: 0.15 }], [1.3, { h: 1.98, n: 0.21 }], [W.schuss.warn, { h: 1.96, n: 0.22 }], [W.schuss.warn + 0.07, ...RUECK], [W.schuss.dauer, { rk: 0.35, n: 0.02, z: -0.08, h: 1.9, r: 0, g: 0, kw: 0.2 }]],
  kartaetsche: [[0, {}], [0.4, { h: 1.72, n: 0.31, kw: 1, lu: 1, kn: 0.12, kg: -0.12, ...hand(2.05, 1.5, 0.3), gz: 0.15 }], [W.kartaetsche.warn, { h: 1.68, n: 0.35 }], [W.kartaetsche.warn + 0.07, ...RUECK], [W.kartaetsche.dauer, { rk: 0.35, n: 0.04, z: -0.08, h: 1.8, r: 0, g: 0, kw: 0.2 }]],
  laden: [[0, { rk: 0.35, h: 1.9, n: 0.02, ...hand(2.05, 1.4, 0.5) }], [0.5, { ...KNIE, rk: 0, kp: -0.2, gi: 0.6, kg: -0.55, kn: 0.12 }], [0.75, { gi: 1 }], [1.3, { n: 0.24, kn: 0.2 }], [1.8, { n: 0.19, kn: 0.05 }], [2.3, { n: 0.24, kn: 0.2 }], [W.laden.zu, { ...KNIE, gi: 1, kg: 0, kn: 0, kp: 0 }], [3.25, { h: 1.9, gi: 0 }, 'in'], [W.laden.dauer, { ...STAND }]],
  greifen: [[0, {}], [0.45, { h: 2.2, n: -0.1, g: 0.34, r: 0.05, ...hand(2.3, 2.5, -0.35), gz: 1 }], [0.76, { n: -0.14, g: 0.4, ...hand(2.35, 2.7, -0.55) }], [W.greifen.warn, { h: 1.74, n: 0.38, z: 0.35, g: -0.2, r: 0, hu: 1, gz: 0.8 }, 'in'], [1.1, { h: 1.7, n: 0.42, gz: 0 }], [1.35, {}], [1.62, { h: 1.95, n: 0.2, z: 0.1, hu: 0, ...hand(2.25, 2.0, 1.1) }], [W.greifen.dauer, { ...STAND }]],
  haken: [[0, { h: 1.66, n: 0.46, z: 0.4, g: -0.24, hu: 1, gz: 0 }], [0.5, { h: 1.68, n: 0.34, z: 0.2 }], [0.75, { h: 1.6, n: 0.47, z: 0.38 }, 'in'], [1.3, { h: 1.7, n: 0.33, z: 0.16, r: -0.05 }], [1.6, { h: 1.6, n: 0.47, z: 0.38, r: 0 }, 'in'], [2.25, { h: 1.7, n: 0.3, z: 0.05 }], [2.4, { h: 2.1, n: -0.12, z: -0.1, hu: 0, ...hand(2.2, 2.3, 0.9), gz: 0.6 }, 'aus'], [W.haken, { ...STAND }]],
  fegen: [[0, {}], [0.5, { h: 2.08, n: 0.02, g: 0.5, r: 0.06, ...hand(2.65, 2.1, -0.4), gz: 0.7 }], [0.8, { g: 0.56, ...hand(2.7, 2.2, -0.6) }], [W.fegen.warn, { h: 1.8, n: 0.24, g: -0.1, r: 0, ...hand(1.3, 1.34, 2.25) }, 'in'], [1.16, { g: -0.5, r: -0.06, ...hand(-0.35, 1.5, 2.3) }, 'aus'], [1.45, { g: -0.46 }], [W.fegen.dauer, { ...STAND }]],
  doppel: [[0, {}], [0.5, { h: 2.08, n: 0.02, g: 0.5, r: 0.06, ...hand(2.65, 2.1, -0.4), gz: 0.7 }], [0.8, { g: 0.56, ...hand(2.7, 2.2, -0.6) }], [W.fegen.warn, { h: 1.8, n: 0.24, g: -0.1, r: 0, ...hand(1.3, 1.34, 2.25) }, 'in'], [1.16, { g: -0.5, r: -0.06, ...hand(-0.35, 1.5, 2.3) }, 'aus'], [1.5, { g: -0.56, h: 1.9 }],
    [W.fegen.warn + W.fegen.zweiter, { h: 1.78, n: 0.26, g: 0.1, r: 0, ...hand(1.5, 1.34, 2.2) }, 'in'], [1.95, { g: 0.5, r: 0.06, ...hand(2.5, 1.5, 1.0) }, 'aus'], [2.2, { g: 0.44 }], [W.fegen.doppelt, { ...STAND }]],
  stampf: [[0, {}], [0.35, { h: 2.1, n: 0.08, x: 0.1, ...hand(2.25, 2.1, 0.2) }], [0.82, { h: 2.36, n: -0.16, x: 0.3, r: -0.13, fs: 1, ...hand(2.3, 2.7, 0.3), gz: 0.8 }], [0.92, { n: -0.18 }], [W.stampf.warn, { h: 1.9, n: 0.2, x: 0.02, r: 0.05, fs: 0, ...hand(2.0, 1.5, 0.7) }, 'in'], [1.4, { h: 1.98, n: 0.14, r: 0 }], [W.stampf.dauer, { ...STAND }]],
  wurf: [[0, {}], [0.42, { h: 1.56, n: 0.46, z: 0.2, g: -0.06, ...hand(1.5, 1.34, 1.9), gz: 1 }], [0.56, { h: 1.52, gz: 0.4 }], [0.98, { h: 2.28, n: -0.18, z: -0.15, g: 0.34, ...hand(1.95, 4.1, -0.4) }], [W.wurf.warn, { h: 2.05, n: 0.2, z: 0.25, g: -0.28, ...hand(1.05, 3.4, 2.2), gz: 0.5 }, 'in'], [1.32, { gz: 1 }], [1.6, { h: 1.95, n: 0.22, ...hand(0.9, 2.0, 2.1) }], [W.wurf.dauer, { ...STAND }]],
  zuendet: [[0, {}], [0.3, { h: 1.95, n: 0.26, r: 0.1, g: 0.25, ...hand(1.95, 3.3, -0.75), gz: 0.8, kn: 0.2, kg: 0.6 }], [0.8, { r: 0.02, g: 0.4, h: 2.02 }], [1.3, { r: 0.12, g: 0.22, ...hand(2.05, 3.5, -0.8) }], [W.zuendet.dauer, { h: 1.9, n: 0.3 }]],
  taumeln: [[0, {}], [0.25, { h: 1.7, n: 0.5, z: 0.35, r: 0.1, ...hand(1.9, 1.5, 1.2), gi: 0.8, kn: 0.4 }, 'in'], [0.8, { ...KNIE, h: 1.3, n: 0.42, z: 0.2, r: -0.05, ...hand(1.8, 1.2, 1.45), gi: 1 }], [2.0, { r: 0.04, n: 0.38, kn: 0.2 }], [3.2, { r: -0.03, n: 0.42 }], [3.75, { ...KNIE, r: 0, z: 0.05, gi: 1 }], [4.0, { h: 1.9, gi: 0 }, 'in'], [W.taumeln, { ...STAND }]],
  phase: [[0, {}], [0.45, { h: 1.7, n: 0.36, r: -0.06, ...hand(1.5, 1.5, 1.5), gz: 0.1, kn: 0.3 }], [0.92, { h: 2.36, n: -0.3, z: -0.2, r: 0.05, ...hand(2.4, 2.9, 0.4), gz: 1, gi: 1, kn: -0.2 }, 'aus'], [1.9, { h: 2.36, n: -0.32, r: -0.03, ...hand(2.45, 3.0, 0.3) }], [2.25, { h: 1.96, n: 0.14, z: 0.05, r: 0, ...hand(1.9, 1.7, 0.9) }, 'in'], [W.phase, { ...STAND, gi: 1 }]],
  tot: [[0, {}], [0.35, { h: 2.24, n: -0.24, r: 0.08, z: -0.12, ...hand(2.2, 2.2, 0.2), gz: 1, gi: 1, kn: -0.2 }, 'aus'], [0.85, { h: 1.95, n: 0.0, r: -0.08, kn: 0.1 }], [1.4, { h: 1.12, n: 0.42, z: 0.3, r: 0.05, ...hand(1.75, 1.15, 1.5), gz: 0.4, kn: 0.55 }, 'in'], [1.65, { h: 1.17, n: 0.4 }], [1.95, { h: 1.1, n: 0.44, r: 0.07, gz: 0.2, kn: 0.62 }, 'in'], [9, {}]],
}, STAND);
const AUFPRALL = { greifen: [[W.greifen.warn, 1.0, 0.5, 0.025]], fegen: [[W.fegen.warn, 0.4, 0.2, 0.012]], doppel: [[W.fegen.warn, 0.4, 0.2, 0.012], [W.fegen.warn + W.fegen.zweiter, 0.4, 0.2, 0.012]], stampf: [[W.stampf.warn, 2.0, 0.5, 0.04]], taumeln: [[0.24, 1.6, 0.4, 0.035]], steigt: [[W.steigt.bricht, 1.2, 0.5, 0.04]], tot: [[1.39, 1.9, 0.3, 0.05], [1.94, 0.7, 0.1, 0.02]], laden: [[0.48, 0.9, 0.1, 0.012]] };

const TEILE = { leib: 1.4, kern: 0.7, pulver: 0.75, halterung: 0.75 };
const ART = {
  W, zustaende: ZUSTAND, teile: TEILE, vorsatz: 'kt_', modell: new URL('../../../modelle/figuren56/kanonentraeger.glb', import.meta.url).href,
  glanz: { kern: 'kern', lunte: 'lunte' }, huelle: /holz/, lose: ['kanone', 'halterung', 'klappe', 'pulver', 'gitter_l'],
  punkte: 'Pulver <q data-t="pulver"></q> Halterung <q data-t="halterung"></q>',
};

export class Kanonentraeger extends Riese {
  constructor(o) {
    super(o, ART);
    this.haltung = new RiesenPose({ stand: STAND, kurven: KURVEN, aufprall: AUFPRALL, hart: ['haken', 'taumeln', 'tot', 'phase', 'laden'], atem: { ruht: [1.1, 0.02], gehen: [1.7, 0.02], laden: [3.6, 0.02], haken: [4.4, 0.02], taumeln: [4.6, 0.022], tot: [1, 0] },
      zittern: (Z, t) => (Z === 'taumeln' ? 2 * Math.max(0, 1 - t / 2) : Z === 'phase' ? (t < 1.9 ? 1 : 0) : Z === 'zuendet' ? 0.9 : Z === 'haken' ? 0.5 : Z === 'steigt' ? (t > 0.4 && t < 1.7 ? 0.8 : 0) : Z === 'tot' ? (t < 0.9 ? 1.5 : 0) : 0) });
    this.tor = [0, 0]; this.pendel = 0;
  }
  async laden(loader) {
    await super.laden(loader); this.kugel = new T.Mesh(new T.SphereGeometry(0.15, 14, 10), new T.MeshStandardMaterial({ color: '#17130f', roughness: 0.6, metalness: 0.5 })); this.kugel.visible = false; this.szene.add(this.kugel); return this;
  }
  gliederBauen() {
    return [this.glied({ n: 'bein_l', fuss: 'fuss_l', l1: 1.08, l2: 1.0, heim: [0.94, 0], sohle: 0.32, pol: [0.5, 0, 1], vorn: false }), this.glied({ n: 'bein_r', fuss: 'fuss_r', l1: 1.08, l2: 1.0, heim: [-0.94, 0], sohle: 0.32, pol: [-0.5, 0, 1], vorn: false }),
      this.glied({ n: 'arm_l', fuss: 'greifer', l1: 1.02, l2: 0.86, heim: [1.86, 0.4], sohle: 1.2, pol: [0.9, 0.1, -0.8], vorn: true, hand: 'l' })];
  }
  colliderBauen() {
    const N = this.N, wach = () => this.zustand !== 'ruht', F = (z, k, r, a, b, wenn) => this.form(z, k, r, a, b, wenn ? () => wach() && wenn() : wach);
    F('leib', N.koerper, 0.36, [-0.5, 0.1, 0], [0.5, 0.1, 0]); F('leib', N.koerper, 0.34, [-0.75, 1.3, 0], [0.75, 1.3, 0]); F('leib', N.koerper, 0.24, [-0.72, 0.3, 0], [-0.8, 1.15, 0]); F('leib', N.koerper, 0.24, [0.72, 0.3, 0], [0.8, 1.15, 0]); F('leib', N.koerper, 0.2, [0, 0.3, -0.45], [0, 1.0, -0.45]);
    for (const s of ['l', 'r']) { F('leib', N['bein_' + s + '_o'], 0.26, [0, -0.1, 0], [0, -1.0, 0]); F('leib', N['bein_' + s + '_u'], 0.28, [0, 0, 0], [0, -1.0, 0]); }
    F('leib', N.arm_l_o, 0.24, [0, -0.1, 0], [0, -0.95, 0]); F('leib', N.arm_l_u, 0.25, [0, 0, 0], [0, -0.85, 0]); F('leib', N.greifer, 0.32, [0, -0.3, 0], [0, -0.8, 0]); F('leib', N.arm_r_o, 0.2, [0, -0.1, 0], [0, -1.0, 0]); F('leib', N.schuetze, 0.24, [0, 1.2, 0], [0, 1.85, 0.08]);
    F('kern', N.kern, 0.52, [0, 0, 0.06]); F('pulver', N.pulver, 0.4, [-0.36, 0, 0], [0.36, 0, 0], () => this.N.pulver.visible); F('halterung', N.halterung, 0.36, [0, 0.05, -0.5], [0, 0.05, 0.5]); F('halterung', N.kanone, 0.27, [0, 0, -0.8], [0, 0, 1.45], () => !this.weg.rohr);
  }
  warnBauen() {
    const Z = this.fx.zeichen; this.warn = { kreis: Z.neu({ art: 'warn', r: 2 }), ring: Z.neu({ art: 'welle', farbe: '#e0a050' }), lauf: Z.neu({ art: 'bahn', breite: W.schuss.breite * 2 }), breit: Z.neu({ art: 'bahn', breite: W.kartaetsche.breite * 2 }) };
  }
  neu() {
    Object.assign(this, { ziel_: null, ring: null, getroffen: null, seite: 1, taumelBis: 0, pulverNass: 0, nassWieder: 0, verpufft: false, wurfVon: null, rollt: null, kern_: 0 });
    this.weg = { rohr: false, pulver: false, tuer: false }; this.T = { schuss: 0.4, kartaetsche: 2, greifen: 1.2, fegen: 2.5, stampf: 7, wurf: 2 }; this.tor = [0, 0];
    this.ziel.pulver.wert = this.ziel.pulver.voll = W.pulver; this.ziel.halterung.wert = this.ziel.halterung.voll = W.halterung; this.ziel.leib.wert = this.ziel.leib.voll = this.ziel.kern.wert = this.ziel.kern.voll = 1;
    this.N.stein.visible = false; if (this.kugel) this.kugel.visible = false;
  }
  get unverwundbar() { return this.zustand === 'steigt' && this.zt < 3.4; }
  get bereit() { return !this.ziel.pulver.tot && !this.ziel.halterung.tot; }   // das Geschütz kann schießen
  get tief() { const t = TIEF[this.zustand]; return !!t && this.zt > t[0] && this.zt < t[1]; }
  get offen() { return this.phase2 || (this.tief && this.zustand !== 'haken'); }

  // ---------- Ablauf ----------
  erwachen() {
    if (this.zustand !== 'ruht' || this.tot || this.gast) return;
    this.kampf = true; this.setze('steigt'); this.getroffen = null; this.gezielt = false; this.p.copy(this.start); this.blick = this.startBlick; this.ziel_ = V(...(this.M.salve || [this.p.x, this.p.y + 6, this.p.z + 20]));
    this.ton('traeger_aechzen', { pegel: 0.9 }); this.ton('traeger_kern', { nach: 0.5, pegel: 1 }); this.melden(W.titel, 'Etwas regt sich in der Glut');
  }
  denken(dt, { lebend, ziel, d, winkel }) {
    const t = this.zt, f = dt * (this.phase2 ? 1.25 : 1) * (1 + 0.1 * (this.spieler - 1)); for (const k in this.T) this.T[k] -= f;
    const w = Math.abs(winkel), bald = (n, ton, z = n) => { this.T[n] = W[n].pause; this.setze(z); this.getroffen = null; if (ton) this.ton(...ton); };
    switch (this.zustand) {
      case 'steigt': {
        const S = W.steigt, a = this.start, b = V(...(this.M.raus || [a.x, a.y, a.z + 7])), u = glatt((t - S.geht) / (S.da - S.geht)); this.p.set(a.x + (b.x - a.x) * u, 0, a.z + (b.z - a.z) * u); this.p.y = this.boden(this.p.x, this.p.z);
        if (t >= S.bricht && !this.getroffen) { this.getroffen = new Set(); this.kreis(this.welt2(0, 4.2, this.startBlick, a), S.r, S.schaden, S.wucht, lebend, this.vorn()); }
        if (t > 3.0 && t < S.schuss) this.drehen(dt, this.zu(this.ziel_), 1.5);
        if (t > S.dauer) { this.setze('gehen'); this.T.schuss = 1.6; } break;
      }
      case 'gehen': {
        this.drehen(dt, this.zu(ziel.fuss)); const F = this.T, hinten = w > 1.6, G = this.bereit;
        if (F.stampf < 0 && (d < W.stampf.weite || (hinten && d < 6))) { bald('stampf', ['traeger_aechzen', { pegel: 0.9 }]); this.ring = null; this.seite = Math.sin(winkel) > 0 ? 1 : -1; break; }
        if (G && F.schuss < 0 && d > W.schuss.min && d < W.schuss.max && w < 0.5) { bald('schuss', ['traeger_lunte', { nach: 0.3, pegel: 0.9 }]); this.zielen(ziel); break; }
        if (G && F.kartaetsche < 0 && d > W.kartaetsche.min && d < W.kartaetsche.max && w < 0.5) { bald('kartaetsche', ['traeger_lunte', { nach: 0.2, pegel: 0.9 }]); this.zielen(ziel); break; }
        if (F.fegen < 0 && d < W.fegen.weite && w < 1.2) { bald('fegen', ['traeger_zange', { pegel: 0.7 }], this.phase2 ? 'doppel' : 'fegen'); break; }
        if (F.greifen < 0 && d < W.greifen.weite && w < 1.0) { bald('greifen', ['traeger_zange', { pegel: 1 }]); this.ziel_ = this.greifbar(ziel.fuss); break; }
        if (F.wurf < 0 && (!G || this.phase2) && d > W.wurf.min && w < 0.7) { bald('wurf', ['brecher_stein', { pegel: 0.9, nach: 0.35 }]); this.ziel_ = ziel.fuss.clone(); break; }
        // gehen: heran; mit geladenem Geschütz bleibt er lieber auf Abstand stehen
        const v = W.gehen * (this.phase2 ? 1.3 : 1) * (this.langsamBis > this.uhr ? 0.6 : 1) * (d > W.nah ? klemm((d - W.nah) / 1.5, 0.3, 1) * Math.max(0, Math.cos(winkel)) * (G && d > 6 && d < 13 && F.schuss < 2 ? 0.3 : 1) : d < 1.9 ? -0.5 : 0);
        if (v) this.schieben(this.vorn().multiplyScalar(v * dt), 2.0, 1.9); break;
      }
      case 'schuss': {
        const S = W.schuss; if (t < S.ziel) { this.drehen(dt, this.zu(ziel.fuss)); this.zielen(ziel); }
        if (t >= S.warn && !this.getroffen) this.abfeuern(lebend);
        if (this.schlagT != null && t >= this.schlagT) { this.schlagT = null; if (!this.verpufft) this.einschlag(this.ziel_, S.r, S.schaden, S.wucht, lebend, this.getroffen); }
        if (t > S.dauer && this.schlagT == null) this.setze('laden'); break;
      }
      case 'kartaetsche': {
        const S = W.kartaetsche; if (t < S.ziel) { this.drehen(dt, this.zu(ziel.fuss), 1.2); this.ziel_ = this.welt2(0, 6); }
        if (t >= S.warn && !this.getroffen) {
          this.getroffen = new Set(); this.verpufft = this.pulverNass > this.uhr;
          if (!this.verpufft) { const m = this.muendung(), r = this.vorn(); this.streifen(this.welt2(0, 0.8), r, S.laenge, S.breite, S.schaden, S.wucht, lebend.filter(h => this.frei(m, h)), this.getroffen); }
        }
        if (t > S.dauer) this.setze('laden'); break;
      }
      case 'laden': if (t > W.laden.dauer) { this.pulverNass = 0; this.setze('gehen'); } break;
      case 'greifen': {
        const S = W.greifen; if (t < S.ziel) { this.drehen(dt, this.zu(ziel.fuss) - Math.asin(klemm(1.2 / d, 0, 0.5)), 1.2); this.ziel_ = this.greifbar(ziel.fuss); } else if (t > S.warn - 0.24 && t < S.warn) this.schieben(this.vorn().multiplyScalar(klemm(this.ab({ fuss: this.ziel_ }) - 2.6, 0, S.vor) / 0.12 * dt), 2.0, 1.9);   // wirft sich so weit hinein, wie es bis zum Ort fehlt
        if (t >= S.warn && !this.getroffen) { this.getroffen = new Set(); if (!this.kreis(this.ziel_, S.r, S.schaden, S.wucht, lebend, this.vorn().multiplyScalar(0.6))) this.getroffen.add('leer'); }
        if (t > S.warn + 0.2 && this.getroffen?.has('leer')) this.setze('haken');   // ins Leere: die Zange steckt im Pflaster
        else if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'haken': if (t > W.haken) this.setze('gehen'); break;
      case 'fegen': case 'doppel': {
        const S = W.fegen, n = this.zustand === 'doppel' ? 2 : 1; if (t < 0.55) this.drehen(dt, this.zu(ziel.fuss), 0.9);
        const i = this.getroffen?.n ?? 0; if (i < n && t >= S.warn + i * S.zweiter) { this.getroffen = { n: i + 1 }; this.kreis(this.welt2(0.2, S.mitte), S.r, S.schaden, S.wucht, lebend, V(Math.cos(this.blick), 0, -Math.sin(this.blick)).multiplyScalar(i ? 1.4 : -1.4)); }
        if (t > (n > 1 ? S.doppelt : S.dauer)) this.setze('gehen'); break;
      }
      case 'stampf': {
        const S = W.stampf; if (t < 0.4) this.drehen(dt, this.zu(ziel.fuss), 0.7);
        if (t >= S.warn) {
          if (!this.ring) { const m = this.stampfOrt(); this.ring = { mitte: m, getroffen: new Set() }; for (const h of lebend) if (Math.hypot(h.fuss.x - m.x, h.fuss.z - m.z) < S.r && this.amBoden(h)) this.ring.getroffen.add(h.id ?? 'ich'); this.kreis(m, S.r, S.schaden, S.wucht, lebend); }
          const r = S.von + (t - S.warn) * S.tempo; if (r < S.bis) this.welle(this.ring, r, S.breite, S.welle, 1.2, lebend);
        }
        if (t > Math.max(S.dauer, S.warn + (S.bis - S.von) / S.tempo)) { this.ring = null; this.setze('gehen'); } break;
      }
      case 'wurf': {
        const S = W.wurf; if (t < S.warn - 0.25) { this.drehen(dt, this.zu(ziel.fuss), 0.8); this.ziel_.copy(ziel.fuss); this.ziel_.y = this.boden(ziel.fuss.x, ziel.fuss.z); }
        if (t >= S.warn + S.flug && !this.getroffen) { this.getroffen = new Set(); this.kreis(this.ziel_, S.r, S.schaden, S.wucht, lebend); }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'zuendet': {
        const S = W.zuendet; if (t < S.dauer) break;
        this.kreis(this.p, S.r, S.schaden, S.wucht, lebend); this.leben -= S.anteil * this.lebenMax; this.setze('taumeln'); this.pruefen(); break;
      }
      case 'taumeln': if (t > W.taumeln) this.setze('gehen'); break;
      case 'phase': if (t > W.phase) { this.setze('gehen'); this.T.wurf = 1; this.T.fegen = 0.5; } break;
    }
  }
  stampfOrt() { return this.welt2(0.94 * this.seite, 0.35); }
  muendung() { return this.weg.rohr ? this.welt2(-1, 1.6).setY(this.p.y + 3.9) : this.N.kanone.localToWorld(V(0, 0, ROHR)); }
  // Bahn der Kugel: vom Rohr zum Helden, die erste Mauer hält sie auf. ziel_ = Ort des Einschlags am Boden, wand = Höhe an der Mauer
  zielen(ziel) {
    const m = this.muendung(), e = ziel.fuss.clone().setY(this.boden(ziel.fuss.x, ziel.fuss.z) + 0.25), r = e.clone().sub(m), l = r.length(); r.divideScalar(l || 1);
    const h = this.welt.castRay(new R.Ray({ x: m.x, y: m.y, z: m.z }, { x: r.x, y: r.y, z: r.z }), Math.max(0.1, l - 0.9), true, undefined, OHNE_GEGNER), w = h ? h.timeOfImpact ?? h.toi : l, p = m.addScaledVector(r, h ? Math.max(0, w - 0.3) : w);
    this.wand = h ? p.y - this.boden(p.x, p.z) : 0; if (this.wand < 0.6) this.wand = 0; this.ziel_ = V(p.x, this.boden(p.x, p.z), p.z);
  }
  // Sieht der Ort a den Helden, oder steht eine Mauer dazwischen?
  frei(a, h) {
    const e = h.fuss.clone().setY(h.fuss.y + 1), r = e.sub(a), l = r.length(); if (l < 1.2) return true; r.divideScalar(l);
    return !this.welt.castRay(new R.Ray({ x: a.x, y: a.y, z: a.z }, { x: r.x, y: r.y, z: r.z }), l - 0.8, true, undefined, OHNE_GEGNER);
  }
  einschlag(p, r, schaden, wucht, lebend, set) { const a = p.clone().setY(p.y + 0.7 + this.wand); this.kreis(p, r, schaden, wucht, lebend.filter(h => !set.has(h.id ?? 'ich') && this.frei(a, h))); }
  abfeuern(lebend) {
    const S = W.schuss, m = this.muendung(), z = this.ziel_; this.getroffen = new Set(); this.verpufft = this.pulverNass > this.uhr; this.schlagT = S.warn + m.distanceTo(z) / S.tempo; if (this.verpufft) return;
    const r = V(z.x - m.x, 0, z.z - m.z), l = r.length(); r.divideScalar(l || 1); if (l > 3) this.streifen(V(m.x, this.p.y, m.z).addScaledVector(r, l * 0.55), r, l * 0.45 - S.r * 0.6, S.breite, S.streif, S.wucht, lebend, this.getroffen);   // nur dort, wo sie schon tief fliegt
  }
  // Ort des Griffs: links vor ihm, sonst müsste der Arm durch den eigenen Rumpf
  greifbar(q) {
    const dx = q.x - this.p.x, dz = q.z - this.p.z, l = klemm(Math.hypot(dx, dz), 2.6, W.greifen.weite - 0.8), w = klemm(wd(Math.atan2(dx, dz), this.blick), Math.asin(1.0 / l), 0.95), p = this.welt2(Math.sin(w) * l, Math.cos(w) * l); p.y = this.boden(p.x, p.z); return p;
  }

  // ---------- Treffer ----------
  teilSchaden(z, n, info, element, gift) {
    if (gift) n *= W.gift; else if (info.art === 'zauber') n *= W.zauber; if (info.art === 'schuss' && z.name !== 'leib') n *= W.kugel;
    if (z.name === 'kern') return [n * (!this.offen ? W.kern : this.tief ? W.kernTief : W.kernOffen), 0];
    if (z.name !== 'leib') return [n * W.teilAnteil, n * (z.name === 'pulver' && (info.art === 'brand' || element === 'feuer') ? W.feuerPulver : 1) / (1 + 0.4 * (this.spieler - 1))];
    return [n * (gift ? W.giftPanzer : info.art === 'brand' ? W.brandPanzer : this.phase2 ? W.panzerOffen : W.panzer), 0];
  }
  bricht(z) {
    if (z.name !== 'pulver' && z.name !== 'halterung') return; z.tot = true; z.wert = 0; this.schlagT = null; this.ring = null;
    if (z.name === 'pulver') { this.setze('zuendet'); this.ton('traeger_lunte', { p: z.rumpf, pegel: 1.4, tief: -2 }); this.melden('Das Pulver brennt', 'Weg von ihm!'); }
    else { if (this.zustand !== 'zuendet') this.setze('taumeln'); this.ton('traeger_bersten', { p: z.rumpf, pegel: 1.2 }); this.melden('Das Geschütz reißt ab', 'Jetzt an den Kern'); }
  }
  // Blitz: der Kern krampft. Wasser: das Pulver wird nass, der nächste Schuss verpufft
  beiBlitz() { if (['gehen', 'greifen', 'fegen', 'doppel', 'stampf', 'wurf', 'schuss', 'kartaetsche'].includes(this.zustand) && this.uhr > this.taumelBis) { this.taumelBis = this.uhr + W.taumelPause; this.ring = null; this.schlagT = null; this.setze('taumeln'); this.ton('traeger_kern', { pegel: 1.1 }); this.melden('Der Kern krampft', 'Er taumelt'); } }
  beiWasser() { if (this.bereit && this.uhr > this.nassWieder) { this.pulverNass = this.uhr + W.nass; this.nassWieder = this.uhr + W.nassPause; this.melden('Das Pulver ist nass', 'Der nächste Schuss verpufft'); } }
  festhalten() { this.langsamBis = Math.max(this.langsamBis, this.uhr + 2.5); }
  phaseZwei() {
    if (this.zustand === 'zuendet') return;   // erst brennt die Lunte ab; das Gitter steht danach offen
    this.ring = null; this.schlagT = null; this.setze('phase'); this.ton('traeger_kern', { pegel: 1.4, nach: 0.4 }); this.ton('traeger_gitter', { pegel: 1.2, nach: 0.85 }); this.melden('Das Gitter bricht auf', 'Der Kern liegt frei');
  }
  sterben() { this.ring = null; this.schlagT = null; this.ton('traeger_kern', { pegel: 1.5, tief: 3 }); this.ton('traeger_aechzen', { pegel: 1.3, nach: 0.4 }); this.ton('koerper_faellt', { pegel: 1.3, tief: 7, nach: 1.35 }); this.melden('Der Kanonenträger fällt', 'Das Tor hat gehalten'); }

  // Was gerade droht, für den Testspieler: { id, form 'kreis' | 'bahn' | 'ring', p, r, t (s bis zum Schlag) … }
  gefahren() {
    const Z = this.zustand, t = this.zt, L = []; this.gefahrId = Z === this.gefahrZ && t >= (this.gefahrT ?? 0) ? this.gefahrId : {}; this.gefahrZ = Z; this.gefahrT = t; const id = this.gefahrId, kreis = (p, r, bis, i = id) => { if (p && bis > t) L.push({ id: i, form: 'kreis', p, r: r + 0.3, t: bis - t }); };
    if (Z === 'steigt') kreis(this.welt2(0, 4.2, this.startBlick, this.start), W.steigt.r, W.steigt.bricht); else if (Z === 'schuss') kreis(this.ziel_, W.schuss.r, this.schlagT ?? (this.getroffen ? 0 : W.schuss.warn + 0.25)); else if (Z === 'greifen') kreis(this.ziel_, W.greifen.r, W.greifen.warn); else if (Z === 'wurf' && t > 0.4) kreis(this.ziel_, W.wurf.r, W.wurf.warn + W.wurf.flug); else if (Z === 'zuendet') kreis(this.p, W.zuendet.r, W.zuendet.dauer);
    else if (Z === 'fegen' || Z === 'doppel') { const S = W.fegen, i = t < S.warn ? 0 : 1; if (i < (Z === 'doppel' ? 2 : 1)) kreis(this.welt2(0.2, S.mitte), S.r, S.warn + i * S.zweiter, i ? (this.gefahr2 = this.gefahr2?.von === id ? this.gefahr2 : { von: id }) : id); }
    else if (Z === 'kartaetsche' && t < W.kartaetsche.warn) L.push({ id, form: 'bahn', p: this.welt2(0, 0.8), dir: this.vorn(), l: W.kartaetsche.laenge + 0.3, b: W.kartaetsche.breite + 0.3, t: W.kartaetsche.warn - t });
    else if (Z === 'stampf') { if (!this.ring) kreis(this.stampfOrt(), W.stampf.r, W.stampf.warn); else L.push({ id: this.ring, form: 'ring', p: this.ring.mitte, r: W.stampf.von + (t - W.stampf.warn) * W.stampf.tempo, v: W.stampf.tempo }); }
    return L;
  }

  // ---------- Stand für die Gäste ----------
  standMehr() {
    const e = {}, z = this.zustand; if (this.ziel_ && ['steigt', 'schuss', 'kartaetsche', 'greifen', 'haken', 'wurf'].includes(z)) e.o = [r2(this.ziel_.x), r2(this.ziel_.y), r2(this.ziel_.z), r2(this.wand || 0)];
    if (this.ring) e.m = [r2(this.ring.mitte.x), r2(this.ring.mitte.y), r2(this.ring.mitte.z)]; if (this.seite < 0) e.h = 1; if (this.pulverNass > this.uhr) e.n = 1; return e;
  }
  standLesen(e) { if (e.o) { this.ziel_ = V(...e.o.slice(0, 3)); this.wand = e.o[3]; } this.ring = e.m ? { mitte: V(...e.m) } : null; this.seite = e.h ? -1 : 1; this.pulverNass = e.n ? this.uhr + 0.5 : 0; this.verpufft = !!e.n; }

  // ---------- Bild ----------
  // Beim Stampfen führt die Kurve den einen Fuß, sonst Gang
  schritte(dt) {
    const Z = this.zustand, t = this.zt, fs = this.Q?.fs || 0, g = this.glieder[this.seite > 0 ? 0 : 1]; this.hub = this.schwer = 0;
    if (Z === 'tot' || Z === 'ruht') { for (const q of this.glieder) if (q.hand) this.heim(q, q.p); else { q.p.y += (this.boden(q.p.x, q.p.z) - q.p.y) * Math.min(1, dt * 9); q.t = 1; } return; }
    if (Z === 'stampf' && fs > 0.02) { const h = this.heim(g, V(), this.vorn().multiplyScalar(0.35 * Math.min(1, fs * 1.6))); g.p.set(h.x, h.y + fs * 0.95, h.z); g.t = 1; this.hebt = g; return; }
    if (this.hebt) { this.hebt.p.y = this.boden(this.hebt.p.x, this.hebt.p.z); this.hebt = null; }
    const g2 = Z === 'greifen' || (Z === 'haken' && t < 2.3); this.glieder[0].heim[1] = g2 ? -0.5 : 0; this.glieder[1].heim[1] = g2 ? 0.12 : 0;   // Ausfallschritt: das Bein unter der Zange bleibt hinten
    this.gang(dt, Z === 'gehen' || Z === 'steigt' || t > 0.2);
  }
  // Kanäle, die vom Kampf abhängen: die Zange auf ihren Ort, der stampfende Fuß links oder rechts
  poseAendern(P) {
    if (this.zustand === 'stampf') { P.x *= -this.seite; P.r *= -this.seite; }
    const [L, R] = this.glieder, k = klemm((P.n - 0.28) * 4, 0, 1) * 0.8; L.pol.x = 0.5 + k; R.pol.x = -0.5 - k;   // beugt er sich tief, weichen die Knie nach außen, am Bauch vorbei
    if (P.hu > 0 && this.ziel_) { const o = this.obj.worldToLocal(this.ziel_.clone()), l = Math.hypot(o.x, o.z) || 1, u = P.hu, z = V(o.x - o.x / l * 0.5, 1.1, o.z - o.z / l * 0.5); P.lx += (z.x - P.lx) * u; P.ly += (z.y - P.ly) * u + Math.sin(Math.PI * u) * 0.35; P.lz += (z.z - P.lz) * u; }
  }
  teilePosieren(dt, Q) {
    const N = this.N, z = this.ziel, A = this.weg, Z = this.zustand, t = this.zt;
    // Teile fallen, sobald der Stand es sagt (beim Gastgeber wie beim Gast)
    if (dt > 0) {
      if (z.pulver.tot && !A.pulver && (this.tot ? t > 2.5 : Z !== 'zuendet')) { A.pulver = true; this.knallBild(); }
      if (z.halterung.tot && !A.rohr && !this.tot) { A.rohr = true; this.rohrFaellt(); }
      if (this.phase2 && !A.tuer && !this.tot && (Z !== 'phase' || t > 0.9) && Z !== 'zuendet') { A.tuer = true; this.abfallen('gitter_l', this.vorn(this.blick + 0.7), 7, 9, -2, { bogen: 3.2, dreh: 2, fort: true }); this.ton2('traeger_gitter', { p: this.p, pegel: 1.2 }); this.fx.funken?.(N.kern.getWorldPosition(V()), '#ffb060', 18, 5, 0.5); }   // die linke Tür fliegt davon, die rechte bleibt hängen
    }
    // Geschütz: folgt dem Ziel, soweit die Halterung es zulässt; Rückstoß im Lager
    if (!A.rohr) {
      let gier = 0, neig = Q.kp; if (Q.kw > 0 && this.ziel_) { const a = N.koerper.worldToLocal(this.ziel_.clone().setY(this.ziel_.y + 0.4 + (this.wand || 0))).sub(this.ruheLage.halterung.p); gier = klemm(Math.atan2(a.x, a.z), -0.1, 0.36) * Q.kw; neig += (klemm(Math.atan2(-a.y, Math.hypot(a.x, a.z)), -0.5, 0.17) * (1 - 0.7 * Q.rk) - neig) * Q.kw; }
      N.halterung.rotation.set(0, gier, 0); const K = N.kanone; K.rotation.set(neig, 0, 0); K.position.copy(this.ruheLage.kanone.p); K.position.y += Math.sin(neig) * 0.36 * Q.rk; K.position.z -= Math.cos(neig) * 0.36 * Q.rk;
    } else if (this.rollt) this.rollen(dt);
    N.lunte.visible = !A.rohr && !A.pulver && Q.lu > 0.05 && !z.pulver.tot;
    if (dt > 0 && N.lunte.visible && Math.random() < dt * 34) this.fx.funken?.(N.lunte.localToWorld(V(0, 0.13, -0.05)), '#ffc070', 2, 1.5, 0.3);
    if (dt > 0 && z.pulver.tot && !A.pulver && (Z === 'zuendet' || (this.tot && t > 1.2)) && Math.random() < dt * 40) { const q = N.pulver.localToWorld(V((Math.random() - 0.5) * 0.7, 0.32, (Math.random() - 0.5) * 0.3)); this.fx.funken?.(q, '#ffb050', 4, 2.4, 0.45); if (Math.random() < 0.3) this.fx.rauch?.(q, { n: 1, farbe: '#a8a298', groesse: 0.7, dauer: 1.1, tempo: 1.2 }); }
    // Gittertüren mit Schwung, Zange, Geschützmeister, Armstumpf, Tücher, Kastenklappe
    const T_ = this.tor, auf = Math.max(Q.gi, this.phase2 && Z !== 'phase' ? 1 - klemm(Q.n * 1.7, 0, 0.6) : 0); if (dt > 0) { const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { T_[1] += ((auf - T_[0]) * 190 - T_[1] * 11) * h; T_[0] += T_[1] * h; if (T_[0] < 0) { T_[0] = 0; T_[1] = Math.abs(T_[1]) * 0.25; } if (T_[0] > 1.12) { T_[0] = 1.12; T_[1] *= -0.3; } } }
    if (!A.tuer) N.gitter_l.rotation.y = T_[0] * 1.42; N.gitter_r.rotation.y = -T_[0] * 1.36; const zu = -0.13 + 0.55 * Q.gz; N.finger_1.rotation.z = N.finger_2.rotation.z = zu; N.daumen.rotation.z = -zu;
    const wohin = this.zielP && !this.tot ? klemm(wd(this.zu(this.zielP), this.blick), -0.9, 0.9) : 0; this.kopfG = (this.kopfG || 0) + (wohin - (this.kopfG || 0)) * Math.min(1, dt * 4); N.schuetze.rotation.set(Q.kn * 0.5, Q.kg * 0.35, this.tot ? 0.08 * Math.min(1, t) : 0, 'YXZ'); N.kopf.rotation.set(Q.kn * 0.6 + 0.05 * Math.sin(this.uhr * 1.3), this.kopfG * 0.8 + Q.kg * 0.6, 0, 'YXZ');
    this.wehen('arm_r_o', dt, { traeg: 0.09, max: 0.42 }); N.arm_r_o.rotation.z = Math.min(-0.3, N.arm_r_o.rotation.z - 0.38 - Q.r - 0.5 * Math.max(0, Q.n) - 1.4 * klemm(Q.n - 0.28, 0, 0.18)); N.arm_r_o.rotation.x -= 0.4 * Q.n; this.wehen('arm_r_u', dt, { traeg: 0.13, max: 0.5 }); N.arm_r_u.rotation.z = klemm(N.arm_r_u.rotation.z + 0.12, -0.25, 0.3);
    this.wehen('tuch_v', dt, { max: 0.8, nur: -1 }); this.wehen('tuch_h', dt, { max: 0.8, nur: 1 });
    if (!A.pulver) N.klappe.rotation.x = 0.24 + 0.10 * Math.max(-1, Math.min(1, -(this.haltung.f.n[1] || 0)));
    // Pflasterstein: erst in der Zange, dann im Flug
    const S = N.stein, B = W.wurf; S.visible = Z === 'wurf' && t > 0.5 && t < B.warn + B.flug;
    if (S.visible) {
      const m = N.greifer.localToWorld(V(0, -0.78, 0)); if (t < B.warn) { S.position.copy(this.obj.worldToLocal(m)); this.wurfVon = null; S.rotation.set(0.3, 0.4, 0); }
      else { this.wurfVon ||= m; const u = (t - B.warn) / B.flug, p = this.wurfVon.clone().lerp(this.ziel_, u); p.y = this.wurfVon.y + (this.ziel_.y + 0.3 - this.wurfVon.y) * u + 4 * 1.3 * u * (1 - u); S.position.copy(this.obj.worldToLocal(p)); S.rotation.set(0.3 + u * 7, 0.4 + u * 2, u * 2.4); }
    }
    this.kugelFliegt(dt);
  }
  // Eisenkugel vom Rohr zum Einschlag, beim ersten Schuss hoch an das Tor
  kugelFliegt(dt) {
    const Z = this.zustand, S = Z === 'schuss' ? W.schuss.warn : Z === 'steigt' ? W.steigt.schuss : null, K = this.kugel; if (!K) return; if (S == null || this.zt < S || this.verpufft || !this.ziel_) { K.visible = false; if (S == null || this.zt < S) this.flug = null; return; }
    if (!this.flug) { const a = this.muendung(), b = this.ziel_.clone().setY(this.ziel_.y + (Z === 'schuss' ? 0.25 + (this.wand || 0) : 0)); this.flug = { a, b, dauer: a.distanceTo(b) / W.schuss.tempo, da: false }; this.schussBild(a, b); }
    const F = this.flug, u = (this.zt - S) / F.dauer; K.visible = u < 1; if (u < 1) K.position.lerpVectors(F.a, F.b, u); else if (!F.da) { F.da = true; if (dt > 0 && u < 6) this.trefferBild(F.b, Z === 'steigt'); }
  }
  schussBild(a, b) {
    const r = b.clone().sub(a).normalize(); this.fx.muendung?.(a.clone(), r.clone(), 3.2); this.fx.leuchtspur?.(a.clone(), b.clone(), { farbe: '#ffb15a', tempo: W.schuss.tempo, breite: 0.07 }); this.fx.rauch?.(a.clone().addScaledVector(r, 0.7), { n: 16, farbe: '#a49d92', groesse: 1.5, dauer: 2.6, richtung: r, tempo: 2.6 });
    this.fx.rauch?.(this.N.kanone.localToWorld(V(0, 0.34, -0.42)), { n: 4, farbe: '#a49d92', groesse: 0.6, dauer: 1.2, tempo: 1.6 }); this.ton2('traeger_schuss', { p: a, pegel: 1.35 }); this.wackeln(a, 9, 30);
  }
  trefferBild(p, tor) {
    this.fx.feuer?.(p.clone(), tor ? 2.2 : 1.9, { stoff: 'pulver' }); this.fx.splitter?.(p.clone(), { n: 46, farbe: '#8a8072', tempo: 7, dauer: 1.3, groesse: 0.12, stoff: 'stein' }); this.staub(p, 14, 2.2); this.ton2('feuerball_einschlag', { p, tief: 5, pegel: 1.1 }); this.ton2('brecher_stein', { p, pegel: 1.1 }); this.wackeln(p, 9, tor ? 40 : 20);
  }
  // Das Pulver fliegt in die Luft: Kasten und Klappe sind weg
  knallBild() {
    const N = this.N, p = N.pulver.getWorldPosition(V()), r = this.vorn().negate(); this.abfallen('klappe', r, 4, 5, -2, { bogen: 5, fort: true }); N.pulver.visible = false;
    this.fx.feuer?.(p.clone(), 3.2, { stoff: 'pulver', erde: false }); this.fx.ring?.(this.p.clone().setY(this.p.y + 0.12), '#ff9a3c', W.zuendet.r + 1, 0.4); this.fx.splitter?.(p.clone(), { n: 60, farbe: '#5a3e26', tempo: 9, dauer: 1.5, groesse: 0.14, stoff: 'holz' }); this.fx.rauch?.(p.clone(), { n: 22, farbe: '#5c554c', groesse: 2.4, dauer: 3.2, tempo: 3 });
    this.ton2('traeger_knall', { p, pegel: 1.5 }); this.wackeln(p, 14, 34);
  }
  // Die Halterung splittert, das Rohr fällt ihm von der Schulter und rollt an den Rand des Felds: dort liegt es niemandem im Weg
  rohrFaellt() {
    const N = this.N, K = N.kanone, F = this.feld, h = N.halterung.getWorldPosition(V()); this.szene.attach(K); const von = K.position.clone(), q0 = K.quaternion.clone(), rechts = this.welt2(-1, 0).sub(this.p).setY(0), laengs = F.x1 - F.x0 > F.z1 - F.z0;
    const nah = laengs ? [[V(0, 0, -1), von.z - F.z0], [V(0, 0, 1), F.z1 - von.z]] : [[V(-1, 0, 0), von.x - F.x0], [V(1, 0, 0), F.x1 - von.x]]; nah.sort((a, b) => a[1] - 5 * a[0].dot(rechts) - b[1] + 5 * b[0].dot(rechts)); const [r, w] = nah[0];
    const achse = V(-r.z, 0, r.x), vorn = V(0, 0, 1).applyQuaternion(q0); if (achse.dot(vorn) < 0) achse.negate(); const y = V(0, 1, 0), x = V().crossVectors(y, achse), q1 = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, achse)), weit = Math.max(1.2, w + 0.2);
    this.rollt = { von, q0, q1, r, achse, weit, t: 0, erst: Math.min(1.1, weit * 0.4), sinn: Math.sign(V().crossVectors(V(0, 1, 0), r).dot(achse)) || 1, da: false }; N.halterung.visible = false; K.visible = true;
    this.fx.splitter?.(h.clone(), { n: 40, farbe: '#6a4a30', tempo: 5, dauer: 1.2, groesse: 0.13, stoff: 'holz' }); this.fx.funken?.(h, '#ffb060', 16, 4, 0.5); this.staub(h, 8, 1.3); this.wackeln(h, 7);
  }
  rollen(dt) {
    const L = this.rollt, K = this.N.kanone; if (L.t > 3.4) return; L.t += dt; const f = 0.72, u = Math.min(1, L.t / f), v = klemm((L.t - f) / 1.9, 0, 1), s = L.erst * u + (L.weit - L.erst) * (1 - (1 - v) ** 2.2), p = L.von.clone().addScaledVector(L.r, s), b = this.boden(p.x, p.z) + DICK, w = L.t - f;
    p.y = u < 1 ? L.von.y + (b - L.von.y) * u * u : b + (w < 0.5 ? Math.abs(Math.sin(w * 6.3)) * 0.22 * Math.exp(-w * 4) : 0); K.position.copy(p); K.quaternion.slerpQuaternions(L.q0, L.q1, glatt(u)); if (u >= 1) K.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(L.achse, L.sinn * (s - L.erst) / DICK));
    if (u >= 1 && !L.da) { L.da = true; this.ton2('traeger_rohr', { p, pegel: 1.3 }); this.staub(p, 14, 1.8); this.fx.splitter?.(p.clone().setY(p.y - 0.1), { n: 22, farbe: '#8a8072', tempo: 4.5, dauer: 1, groesse: 0.1, stoff: 'stein' }); this.wackeln(p, 9, 24); }
  }
  // Staub, Splitter und Töne an festen Stellen der Bewegung (läuft bei jedem Spieler selbst)
  aufschlag(dt) {
    const Z = this.zustand, t = this.zt, vor = this.ztVor?.[0] === Z ? this.ztVor[1] : -1, bei = s => vor < s && t >= s && t - s < 0.3, zange = () => this.N.greifer.localToWorld(V(0, -1.1, 0)).setY(this.p.y); this.ztVor = [Z, t]; if (!(dt > 0)) return;
    const stein = (p, n = 18, tempo = 4) => { this.fx.splitter?.(p.clone().setY(p.y + 0.15), { n, farbe: '#8a8072', tempo, dauer: 1.0, groesse: 0.1, stoff: 'stein' }); this.staub(p, 8); }, o = { p: this.p };
    const verpufft = () => { this.fx.rauch?.(this.muendung(), { n: 8, farbe: '#77736c', groesse: 0.9, dauer: 1.6, tempo: 0.9 }); this.ton2('traeger_verpufft', { ...o, pegel: 1 }); };
    if (Z === 'steigt') {
      const S = W.steigt, k = this.welt2(0, 3.2, this.startBlick, this.start); if (t < S.bricht && Math.random() < dt * 8) this.fx.rauch?.(V(k.x + (Math.random() - 0.5) * 3, k.y + 2.6, k.z - 1), { n: 2, farbe: '#8f8474', groesse: 0.9, dauer: 1.4, tempo: 0.5 });
      if (bei(S.bricht)) { for (const x of [-1.2, 0.1, 1.3]) { const q = this.welt2(x, 3.4, this.startBlick, this.start); this.fx.splitter?.(q.clone().setY(q.y + 1.8), { n: 30, farbe: '#5a4028', tempo: 6.5, dauer: 1.4, groesse: 0.15, stoff: 'holz', richtung: this.vorn() }); this.fx.splitter?.(q.clone().setY(q.y + 0.8), { n: 22, farbe: '#8a8072', tempo: 6, dauer: 1.3, groesse: 0.13, stoff: 'stein', richtung: this.vorn() }); this.staub(q, 14, 2.6); this.staub(q.clone().setY(q.y + 2), 10, 2.4); } this.ton2('traeger_bersten', { p: k, pegel: 1.4 }); this.ton2('brecher_stein', { p: k, pegel: 1.2 }); this.wackeln(k, 12, 30); }
      if (bei(3.9)) this.ton2('traeger_kern', { ...o, pegel: 1.3 }); if (bei(4.5)) this.ton2('traeger_lunte', { ...o, pegel: 0.9 });
    } else if (Z === 'schuss') { if (bei(W.schuss.warn) && this.verpufft) verpufft();
    } else if (Z === 'kartaetsche') {
      if (bei(W.kartaetsche.warn)) { if (this.verpufft) verpufft(); else { const a = this.muendung(), r = this.vorn(); this.fx.muendung?.(a.clone(), r.clone().setY(-0.35).normalize(), 3.4); for (let i = 0; i < 12; i++) { const q = this.welt2((Math.random() - 0.5) * W.kartaetsche.breite * 1.9, 3 + Math.random() * 6); q.y += 0.1; this.fx.leuchtspur?.(a.clone(), q, { farbe: '#ffb15a', tempo: 70, breite: 0.02 }); if (i < 6) this.fx.splitter?.(q.clone(), { n: 7, farbe: '#8a8072', tempo: 3.4, dauer: 0.8, groesse: 0.07, stoff: 'stein' }); } this.fx.rauch?.(a.clone().addScaledVector(r, 0.8), { n: 18, farbe: '#a49d92', groesse: 1.7, dauer: 2.4, richtung: r, tempo: 3 }); this.staub(this.welt2(0, 5), 10, 1.8); this.ton2('traeger_schuss', { p: a, pegel: 1.2, tief: -2 }); this.wackeln(a, 8, 24); } }
    } else if (Z === 'laden') { if (bei(0.5)) { this.ton2('traeger_tritt', { ...o, pegel: 0.8 }); this.staub(this.welt2(0, 0.4), 5, 1.1); } if (bei(0.6)) this.ton2('traeger_gitter', { ...o, pegel: 0.9 }); if (bei(1.25)) this.ton2('traeger_laden', { ...o, pegel: 1 }); if (bei(3.18) && !this.phase2) this.ton2('traeger_gitter', { ...o, pegel: 0.8, tief: 2 });
    } else if (Z === 'greifen') { if (bei(W.greifen.warn) && this.ziel_) { stein(this.ziel_, 22, 4.6); this.ton2('traeger_zange', { p: this.ziel_, pegel: 1.3, tief: 2 }); this.ton2('traeger_tritt', { p: this.ziel_, pegel: 1 }); this.wackeln(this.ziel_, 6); }
    } else if (Z === 'haken') { if (bei(0.75) || bei(1.6)) { this.ton2('traeger_aechzen', { ...o, pegel: 0.7 }); if (this.ziel_) this.staub(this.ziel_, 3, 0.8); } if (bei(2.3) && this.ziel_) { stein(this.ziel_, 24, 5); this.ton2('brecher_stein', { p: this.ziel_, pegel: 0.9 }); }
    } else if (Z === 'fegen' || Z === 'doppel') { for (const s of Z === 'doppel' ? [W.fegen.warn, W.fegen.warn + W.fegen.zweiter] : [W.fegen.warn]) { if (bei(s - 0.14)) this.ton2('konstrukt_schwung', { ...o, pegel: 1.3, tief: 4 }); if (bei(s)) { const q = zange(); this.fx.funken?.(q.clone().setY(q.y + 0.2), '#ffb060', 14, 4, 0.4); this.staub(q, 7, 1.4); this.wackeln(q, 3, 12); } }
    } else if (Z === 'stampf') { if (bei(W.stampf.warn)) { const q = this.stampfOrt(); stein(q, 30, 5); this.ton2('traeger_tritt', { p: q, pegel: 1.6 }); this.ton2('erdstoss', { p: q, pegel: 0.9, tief: 4 }); this.wackeln(q, 10, 24); }
    } else if (Z === 'taumeln') { if (bei(0.26)) { this.ton2('traeger_tritt', { ...o, pegel: 1.2 }); this.staub(this.p, 9, 1.5); this.wackeln(this.p, 6); } if (bei(0.7)) this.ton2('traeger_gitter', { ...o, pegel: 0.9 }); if (bei(1.6)) this.ton2('traeger_aechzen', { ...o, pegel: 0.8 });
    } else if (Z === 'phase') { if (bei(0.86)) { const q = this.N.kern.getWorldPosition(V()); this.fx.blitz?.(q, '#ff4a3a', 3.2, 0.3); this.fx.ring?.(this.p.clone().setY(this.p.y + 0.12), '#c8281e', 6, 0.55); this.fx.splitter?.(q.addScaledVector(this.vorn(), 0.6), { n: 24, farbe: '#ff5a2a', tempo: 5, dauer: 1, groesse: 0.06, stoff: 'glut' }); this.wackeln(this.p, 8); }
    } else if (Z === 'wurf') {
      const S = W.wurf; if (bei(0.5)) { stein(this.welt2(1.3, 2.3), 18, 3); this.wackeln(this.p, 3); } if (bei(S.warn)) this.ton2('wuchtschlag', { ...o, pegel: 0.7, tief: 3 }); if (bei(S.warn + S.flug) && this.ziel_) { stein(this.ziel_, 40, 6); this.ton2('einschlag_stein', { p: this.ziel_, pegel: 1.3, tief: 4 }); this.ton2('brecher_stein', { p: this.ziel_, pegel: 0.9 }); this.wackeln(this.ziel_, 8); }
    } else if (Z === 'tot') { if (bei(1.39)) { stein(this.p, 26); this.staub(this.p, 16, 2.2); this.wackeln(this.p, 11, 26); } if (bei(1.2) && !this.weg.pulver) this.ton2('traeger_lunte', { ...o, pegel: 1 }); }
  }
  // Ton, den jeder selbst aus der Bewegung auslöst (reist nicht im Stand)
  ton2(n, o) { const e = this.ev; this.ev = []; const N = this.netz; this.netz = null; this.ton(n, o); this.netz = N; this.ev = e; }
  zieleNachfuehren() {
    const N = this.N, z = this.ziel, K = N.koerper, tief = this.tief, unten = (q, x, zz) => { const o = V(x, 0, zz).applyAxisAngle(V(0, 1, 0), this.blick); q.p.set(q.rumpf.x + o.x, this.p.y, q.rumpf.z + o.z); }; for (const q of this.alle) q.zu = this.zustand === 'ruht';
    z.leib.p.copy(this.p); K.localToWorld(z.leib.rumpf.set(0, 0.35, 0)); K.localToWorld(z.leib.kopf.set(0, 1.3, 0));
    const k = z.kern; N.kern.localToWorld(k.rumpf.set(0, 0, 0.1)); k.kopf.copy(k.rumpf); if (tief) unten(k, 0, 0.5); else k.p.copy(k.rumpf);
    if (!z.pulver.tot) { const q = z.pulver; N.pulver.getWorldPosition(q.rumpf); q.kopf.copy(q.rumpf); if (tief) unten(q, 0, -0.5); else q.p.copy(q.rumpf); }
    if (!z.halterung.tot) { const q = z.halterung; N.halterung.localToWorld(q.rumpf.set(0, 0.05, 0)); q.kopf.copy(q.rumpf); if (tief) unten(q, -0.4, 0); else q.p.copy(q.rumpf); }
  }
  zeichnen(dt) {
    this.aufschlag(dt); const Z = this.zustand, t = this.zt, w = this.warn, K = w.kreis; K.an = false; let glut = 0;
    const kreis = (p, r, u) => { K.an = u >= 0 && u < 1.1; K.p.copy(p); K.r = r; K.u = klemm(u, 0, 1); glut = K.u; };
    if (Z === 'steigt') kreis(this.welt2(0, 4.2, this.startBlick, this.start), W.steigt.r, t / W.steigt.bricht); else if (Z === 'schuss' && this.ziel_) kreis(this.ziel_, W.schuss.r, (t - 0.25) / (W.schuss.warn - 0.15)); else if (Z === 'greifen' && this.ziel_) kreis(this.ziel_, W.greifen.r, t / W.greifen.warn); else if (Z === 'wurf' && this.ziel_ && t > 0.4) kreis(this.ziel_, W.wurf.r, (t - 0.4) / (W.wurf.warn + W.wurf.flug - 0.4)); else if (Z === 'stampf') kreis(this.stampfOrt(), W.stampf.r, t / W.stampf.warn); else if (Z === 'zuendet') kreis(this.p, W.zuendet.r, t / W.zuendet.dauer);
    else if (Z === 'fegen' || Z === 'doppel') { const S = W.fegen, zwei = Z === 'doppel' && t > S.warn + 0.12; kreis(this.welt2(0.2, S.mitte), S.r, zwei ? (t - S.warn) / S.zweiter : t / S.warn); }
    const R_ = w.ring; R_.an = Z === 'stampf' && !!this.ring && t >= W.stampf.warn; if (R_.an) { R_.r = W.stampf.von + (t - W.stampf.warn) * W.stampf.tempo; R_.p.copy(this.ring.mitte); R_.kraft = 1.3 * (1 - glatt((R_.r - W.stampf.bis + 3) / 3)); }
    const L = w.lauf; L.an = Z === 'schuss' && !!this.ziel_ && t > 0.25 && t < W.schuss.warn + 0.1; if (L.an) { const a = this.muendung(), dx = this.ziel_.x - a.x, dz = this.ziel_.z - a.z, l = Math.hypot(dx, dz) || 1; L.p.set(a.x, this.p.y, a.z); L.blick = Math.atan2(dx, dz); L.laenge = Math.max(0.5, l - W.schuss.r); L.u = klemm((t - 0.25) / (W.schuss.warn - 0.25), 0, 1); }
    const B = w.breit; B.an = Z === 'kartaetsche' && t < W.kartaetsche.warn + 0.1; if (B.an) { B.p.copy(this.welt2(0, 0.8)); B.blick = this.blick; B.laenge = W.kartaetsche.laenge; B.u = glut = klemm(t / W.kartaetsche.warn, 0, 1); }
    // Leuchten: der Kern pocht, steigt vor jedem Schlag und brennt hell, solange das Gitter offen steht. Kein schnelles Flackern
    const puls = 0.82 + 0.18 * Math.sin(this.uhr * 2.2), soll = this.tot ? Math.max(0.03, 0.9 - t * 0.8) : Z === 'ruht' ? 0.5 * puls : (this.offen ? (this.tief ? 2.3 : 1.8) : 1.15 + 0.8 * glut) * puls + this.ziel.kern.leuchten * 0.9; this.hell = (this.hell ?? soll) + (soll - (this.hell ?? soll)) * Math.min(1, dt * 9); this.setzGlanz('kern', this.hell); this.setzGlanz('lunte', 1);
    this.leisteZeichnen(dt);
  }
}
