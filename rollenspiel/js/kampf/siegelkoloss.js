// Der Siegelkoloss (Insel 16, Die Quelle): acht Meter Dachbalken, Eisenringe und eingenähte Tote auf zwei Beinen und zwei sehr langen Armen.
// Vier schwefelgelbe Wachssiegel halten ihn zusammen: siegel_1 und _2 an der rechten und linken Schulter, _3 und _4 an der Hüfte. Bricht eins,
// hängt das Glied schlaff an ihm und der Tote, der darin steckte, fällt heraus. Ohne Arm keine Pranke auf der Seite, ohne Bein schleift er es
// nach und kommt tiefer herunter. Sind alle vier gebrochen, sinkt er zusammen, das Brustschild springt auf: dahinter das Gefäß mit dem Blut
// (kern). Das Blut zieht seine Glieder noch einmal zusammen, von da an ist die Brust offen. Gerüst, Netz und Gang: riese.js.
// Das Leben folgt den Siegeln: vier Siegel tragen 1 − kernAnteil, das Gefäß den Rest. Treffer am Leib rütteln nur ein wenig am schwächsten Siegel.
// Die Klinge erreicht eine Stelle, sobald sie tief genug hängt (W.reicht): nach dem Bodenriss, mit feststeckender Hand, nach jedem Bruch.
// Pfeiler halten Bodenriss und Würfe auf. Der Fliegenschwarm geht um sie herum; ein paar Treffer zerstreuen ihn.
// marker.boss: { art, p, blick, mitte: [x, z], radius (Arena), wach, saeulen: [[x, z, r], …], tote (Nummer der Gruppe mit ruf-Plätzen), wasser (Höhe des Spiegels) }
// Zustände: ruht → steigt → gehen ↔ riss | pranke → haken | fegen | schleudern | stampf | wurf | schwarm | bruch → zusammen → hoch; tot
import * as T from 'drei';
import { R, OHNE_GEGNER } from '../physik.js?v=n0.132';
import { Riese, V, r2, wd, klemm, glatt } from './riese.js?v=n0.132';
import { RiesenPose, kurvenFuellen } from './riesenpose.js?v=n0.132';
import { lebenEinmal } from './teiltreffer.js?v=n0.132';

export const W = {
  titel: 'Der Siegelkoloss', ruht: 'sinkt zurück ins Wasser', leben: 2070, mehrSpieler: 0.6, zweite: 0, xp: 620, gross: 1.9, trab: 0.1, greift: 2.5,   // greift: so hoch über dem Boden (Stufen, Beckenrand) trifft er noch
  siegel: 269, kernAnteil: 0.24, leib: 0.16, leibOffen: 0.55, kern: 1.05, kernTief: 1.6, gift: 0.9, kugel: 1.65, zauber: 1.45, brand: 1.1,
  reicht: 3.3, gehen: 2.1, umgehen: 1.7, drehen: 0.85, nah: 4.6, kreis: 7, trittTon: 'koloss_tritt', trittTief: 0,
  steigt: { dauer: 5.6, schlag: 4.55, r: 5, schaden: 16, wucht: 2.6 },
  riss: { min: 4.2, max: 24, warn: 2.0, ziel: 1.45, vor: 4.3, laenge: 21, breite: 0.95, tempo: 24, schaden: 50, wucht: 2.2, faecher: 0.40, los: 5.1, dauer: 5.9, pause: 9.5, glut: 3.2 },
  pranke: { min: 2.6, weite: 8.2, warn: 1.25, ziel: 0.7, r: 2.1, vor: 2.2, schaden: 38, wucht: 2.6, dauer: 2.3, pause: 5 }, haken: 3.1,
  fegen: { weite: 7.4, warn: 1.2, schwung: 0.5, mitte: 4.5, r: 3.9, schaden: 26, wucht: 3.0, dauer: 2.95, pause: 7 },
  schleudern: { weite: 6.4, warn: 1.45, schwung: 0.55, r: 5.6, schaden: 30, wucht: 2.8, dauer: 5.2, pause: 7.5 },
  stampf: { weite: 3.6, warn: 1.25, r: 2.2, schaden: 23, welle: 13, tempo: 9.5, von: 1.6, bis: 14, breite: 1.0, wucht: 2.2, dauer: 2.2, pause: 9 },
  wurf: { min: 8.5, warn: 1.65, flug: 0.95, r: 2.3, schaden: 42, wucht: 2.0, dauer: 2.8, pause: 8, weit: 4 },   // weit: Pause, wenn sonst nichts hinreicht (Galerie, Gang)
  schwarm: { min: 5, warn: 1.1, dauer: 1.9, leben: 34, lebt: 8, tempo: 3.5, r: 1.25, schaden: 8, takt: 0.5, pause: 17 },
  bruch: 3.2, zusammen: { dauer: 8.2, auf: 1.5 }, hoch: { dauer: 3.4, zieht: 0.9 }, tote: 2,
};
const ZUSTAND = ['ruht', 'steigt', 'gehen', 'riss', 'pranke', 'haken', 'fegen', 'schleudern', 'stampf', 'wurf', 'schwarm', 'bruch', 'zusammen', 'hoch', 'tot'];
const SIEGEL = ['siegel_1', 'siegel_2', 'siegel_3', 'siegel_4'], GLIED = { siegel_1: 'arm_r', siegel_2: 'arm_l', siegel_3: 'bein_r', siegel_4: 'bein_l' };
const GRUEN = '#c8d43a', BLUT = '#c8281e', STEIN = '#8a8072', OA = 2.7, UA = 2.6, HAND = 1.5;

// ---------- Kurven ----------
// Zusätzliche Kanäle: bn bg br Nicken, Drehen, Rollen der Brust über dem Becken; hu Hand auf ihrem Weg zum Ort des Schlags, sw Lauf des Fegens 0…1;
// fs gehobener Fuß beim Stampfen, kn kg Nicken und Drehen des Kopfs, fi Finger geschlossen, kni Knien (Füße hinter ihm), sl schlaffe Arme fliegen mit
// Alle Schläge sind für die linke Hand geschrieben, seite −1 spiegelt sie (poseAendern).
const STAND = { x: 0, h: 3.7, z: 0, n: 0.05, r: 0, g: 0, bn: 0.2, bg: 0, br: 0, lf: 0, lx: 2.8, ly: 1.6, lz: 0.9, rf: 0, rx: -2.8, ry: 1.6, rz: 0.9, hu: 0, sw: 0, fs: 0, kn: 0.12, kg: 0, fi: 0.15, kni: 0, sl: 0 };
const L = (x, y, z, f = 1) => ({ lf: f, lx: x, ly: y, lz: z }), R_ = (x, y, z, f = 1) => ({ rf: f, rx: -x, ry: y, rz: z }), beide = (x, y, z, f = 1) => ({ ...L(x, y, z, f), ...R_(x, y, z, f) });
const HAUFEN = { h: 2.15, n: 0.34, bn: 0.72, kni: 1, kn: 0.6, fi: 0.4, ...beide(1.75, 1.0, 2.3) }, TIEF = { h: 2.0, n: 0.42, bn: 0.62, z: -0.15 };
export const KURVEN = kurvenFuellen({
  ruht: [[0, HAUFEN]],
  steigt: [[0, HAUFEN], [1.1, { h: 2.1, n: 0.38, bn: 0.78 }], [1.9, { h: 2.5, n: 0.4, bn: 0.6, kni: 0.5, ...beide(2.1, 1.3, 2.4) }], [2.9, { h: 3.35, n: 0.16, bn: 0.3, kni: 0, kn: 0.3, ...beide(2.3, 1.5, 1.7) }],
    [3.3, beide(4.6, 4.6, 1.8)], [3.75, { h: 3.74, n: -0.12, bn: -0.3, kn: -0.35, z: -0.2, ...beide(4.6, 8.4, 0.7), fi: -0.2 }], [4.15, { bn: -0.34, kn: -0.4, ...beide(4.3, 8.9, 0.2) }], [4.42, { h: 3.3, n: 0.1, bn: 0.1, kn: -0.1, z: 0, ...beide(2.7, 6.6, 4.5) }, 'in'], [W.steigt.schlag, { h: 2.6, n: 0.36, bn: 0.56, kn: 0.2, z: 0.1, ...beide(2.1, 1.25, 3.9), fi: 0.1 }, 'lin'], [4.9, { h: 2.65 }], [W.steigt.dauer, { ...STAND }]],
  gehen: [[0, {}]],
  riss: [[0, {}], [0.45, { h: 3.6, bn: 0.12, ...beide(2.7, 4.6, 3.7), fi: 0.5 }], [0.95, { h: 3.76, n: -0.08, bn: -0.2, kn: -0.1, ...beide(2.0, 9.0, 2.0), fi: 0.7 }], [1.5, { h: 3.78, n: -0.12, bn: -0.27, kn: -0.18, z: -0.15, ...beide(1.6, 9.9, -0.3) }], [1.85, { h: 3.1, n: 0.12, bn: 0.12, kn: 0, z: 0, ...beide(2.0, 7.2, 4.6) }, 'in'], [W.riss.warn, { h: 2.35, n: 0.42, bn: 0.6, kn: 0.1, z: 0.1, ...beide(1.9, 1.15, W.riss.vor), fi: 0.3 }, 'lin'],
    [2.35, { ...TIEF }], [3.2, { h: 2.08, bn: 0.58, br: 0.04 }], [4.1, { h: 1.98, bn: 0.63, br: -0.04 }], [4.75, { h: 2.1, bn: 0.55, br: 0 }], [W.riss.los, { h: 2.9, n: 0.1, bn: 0.1, z: -0.2, ...beide(1.5, 2.6, 2.6) }, 'aus'], [W.riss.dauer, { ...STAND }]],
  pranke: [[0, {}], [0.3, { bg: 0.22, ...L(4.2, 3.6, -0.6), fi: 0.3 }], [0.62, { h: 3.7, n: -0.02, bn: -0.06, bg: 0.42, br: -0.06, ...L(3.6, 8.6, -1.4), fi: 0.5 }], [0.86, { bn: -0.12, bg: 0.5, ...L(3.0, 9.5, -1.4) }], [1.11, { h: 3.35, n: 0.12, bn: 0.14, bg: 0.05, br: 0, z: 0.15, ...L(2.1, 7.0, 4.6) }, 'in'], [W.pranke.warn, { h: 2.75, n: 0.3, bn: 0.46, bg: -0.22, br: 0.06, z: 0.3, hu: 1, fi: 0.2 }, 'lin'], [1.45, { h: 2.65 }], [1.65, { h: 2.9, n: 0.22, bn: 0.32 }], [1.95, { hu: 0, h: 3.4, bg: 0, ...L(2.6, 3.0, 3.2) }], [W.pranke.dauer, { ...STAND }]],
  haken: [[0, { h: 2.6, n: 0.34, bn: 0.5, bg: -0.24, br: 0.08, z: 0.25, hu: 1, ...L(2.4, 1.2, 4), fi: 0.5 }], [0.4, { h: 2.25, n: 0.42, bn: 0.6, br: 0.12 }], [1.05, { h: 2.5, bn: 0.46, br: 0.04, z: 0.0 }], [1.35, { h: 2.25, bn: 0.6, z: 0.2, br: 0.12 }, 'in'], [2.0, { h: 2.55, bn: 0.44, br: 0.0, z: -0.05 }], [2.3, { h: 2.3, bn: 0.56, z: 0.1 }, 'in'], [2.65, { h: 3.2, n: 0.02, bn: -0.05, hu: 0, bg: 0.1, z: -0.2, ...L(2.4, 2.9, 2.4) }, 'aus'], [W.haken, { ...STAND }]],
  fegen: [[0, {}], [0.6, { h: 3.25, n: 0.12, bn: 0.24, bg: 0.7, br: -0.1, ...L(4.6, 1.5, -0.6), fi: 0.3 }], [1.0, { h: 3.1, bg: 0.82, z: -0.1, ...L(4.7, 1.35, -1.3) }], [W.fegen.warn, { bg: 0.75, sw: 0.02 }], [W.fegen.warn + W.fegen.schwung, { h: 2.95, n: 0.2, bn: 0.34, bg: -0.72, br: 0.08, z: 0.15, sw: 1 }], [1.72, L(-4.42, 1.25, 2.74)], [1.95, { bg: -0.8, ...L(-4.0, 1.5, 3.3) }], [2.3, { bg: -0.35, h: 3.3, ...L(0.8, 3.0, 4.7) }], [2.65, { bg: 0, ...L(2.9, 2.3, 2.6) }], [W.fegen.dauer, { ...STAND, sw: 1 }]],
  schleudern: [[0, {}], [0.7, { h: 3.35, n: 0.06, bn: 0.15, bg: 0.9, g: 0.25, sl: 0.25, ...R_(3.5, 2.4, 2.0) }], [1.25, { h: 3.2, bg: 1.05, g: 0.35, sl: 0.4 }], [W.schleudern.warn, { bg: 0.9, sl: 0.7, sw: 0.02 }], [W.schleudern.warn + W.schleudern.schwung, { h: 3.0, n: 0.25, bn: 0.35, bg: -1.0, g: -0.35, sl: 1, sw: 1, z: 0.2, ...R_(3.6, 3.0, -1.6) }], [2.45, { ...TIEF, bg: -0.4, g: -0.1, sl: 0, kni: 0.6, br: 0.08, ...R_(3.0, 1.5, 0.6) }, 'in'], [3.2, { rf: 0, h: 2.12, bg: -0.2, g: 0, br: -0.04 }], [4.2, { ...TIEF, bg: 0, br: 0.03 }], [W.schleudern.dauer, { ...STAND }]],
  stampf: [[0, {}], [0.45, { h: 3.6, n: 0.1, x: 0.15 }], [1.0, { h: 3.78, n: -0.1, bn: 0.1, x: 0.5, r: -0.1, fs: 1 }], [1.1, { n: -0.12 }], [W.stampf.warn, { h: 3.3, n: 0.16, bn: 0.34, x: 0.05, r: 0.05, fs: 0 }, 'in'], [1.6, { h: 3.45, r: 0 }], [W.stampf.dauer, { ...STAND }]],
  wurf: [[0, {}], [0.6, { h: 2.85, n: 0.28, bn: 0.4, bg: 0.12, ...L(2.9, 1.45, 2.3), fi: -0.3 }], [0.78, { h: 2.8, fi: 0.75 }], [1.0, { h: 3.4, n: 0.05, bn: 0.05, bg: 0.4, ...L(4.6, 4.8, 0.3) }], [1.35, { h: 3.76, n: -0.12, bn: -0.22, bg: 0.55, z: -0.2, ...L(3.2, 9.0, -1.8) }], [W.wurf.warn, { h: 3.4, n: 0.16, bn: 0.24, bg: -0.3, z: 0.25, ...L(1.7, 8.6, 3.9) }, 'in'], [1.75, { fi: -0.3, bn: 0.34, ...L(1.5, 6.4, 4.9) }, 'lin'], [2.1, { h: 3.3, bn: 0.4, ...L(1.4, 3.0, 4.2) }], [W.wurf.dauer, { ...STAND }]],
  schwarm: [[0, {}], [0.6, { h: 3.76, n: -0.06, bn: -0.12, kn: -0.5 }], [0.95, { kn: -0.55 }], [W.schwarm.warn, { h: 3.5, n: 0.16, bn: 0.42, kn: 0.35, z: 0.15 }, 'in'], [1.4, {}], [W.schwarm.dauer, { ...STAND }]],
  bruch: [[0, {}], [0.3, { h: 2.9, n: 0.3, bn: 0.5, kn: 0.4, z: 0.15 }, 'in'], [0.8, { ...TIEF, h: 2.15, kn: 0.5 }], [1.6, { h: 2.22, br: 0.04 }], [2.4, { h: 2.12, br: -0.03 }], [W.bruch, { ...STAND }]],
  zusammen: [[0, {}], [0.45, { h: 3.5, n: -0.14, bn: -0.24, kn: -0.4, g: 0 }, 'aus'], [1.15, { h: 2.15, n: 0.05, bn: 0.12, kn: 0.2, kni: 1, z: 0.1 }, 'in'], [1.5, { bn: 0.02, kn: -0.1 }], [2.2, { h: 2.12, bn: 0.3, kn: 0.35, n: 0.16 }], [5.0, { bn: 0.36, br: 0.03 }], [7.4, { bn: 0.38, br: -0.02 }], [W.zusammen.dauer, { bn: 0.34, br: 0 }]],
  hoch: [[0, { h: 2.12, bn: 0.34, n: 0.16, kni: 1, kn: 0.35 }], [0.9, { h: 2.1, bn: 0.4, kn: 0.5 }], [1.7, { h: 3.2, n: 0.1, bn: 0.1, kni: 0.1, kn: 0, ...beide(2.6, 2.4, 1.4) }], [2.3, { h: 3.78, n: -0.12, bn: -0.3, kni: 0, kn: -0.45, ...beide(4.8, 7.6, 0.6), fi: -0.3 }, 'aus'], [2.8, { bn: -0.32, ...beide(4.6, 8.0, 0.3) }], [W.hoch.dauer, { ...STAND }]],
  tot: [[0, {}], [0.4, { h: 3.76, n: -0.12, bn: -0.3, kn: -0.5, ...beide(3.9, 3.2, 1.2) }, 'aus'], [1.1, { h: 3.4, n: 0.0, bn: 0.0, br: 0.1 }], [1.75, { h: 2.1, n: 0.12, bn: 0.3, kni: 1, kn: 0.4, br: 0 }, 'in'], [2.4, { h: 2.12, bn: 0.34 }], [2.7, { h: 1.9, n: 0.45, bn: 0.5, z: 0.5 }, 'in'], [3.1, { h: 0.95, n: 1.2, bn: 0.34, kn: -0.1, z: 1.5 }, 'lin'], [3.3, { h: 1.02, bn: 0.3 }], [3.6, { h: 0.95 }], [9, {}]],
}, STAND);
const AUFPRALL = { steigt: [[W.steigt.schlag, 1.6, 0.4, 0.03]], riss: [[W.riss.warn, 2.0, 0.5, 0.04]], pranke: [[W.pranke.warn, 1.4, 0.4, 0.03]], schleudern: [[2.44, 1.8, 0.4, 0.035]], stampf: [[W.stampf.warn, 2.2, 0.4, 0.04]], bruch: [[0.78, 1.4, 0.3, 0.03]], zusammen: [[1.14, 2.4, 0.3, 0.05]], tot: [[1.74, 2.2, 0.3, 0.05], [3.09, 1.8, 0.2, 0.05]] };

const ART = {
  W, zustaende: ZUSTAND, teile: { leib: 1.7, kern: 0.8, siegel_1: 0.75, siegel_2: 0.75, siegel_3: 0.75, siegel_4: 0.75, schwarm: 0.9 }, vorsatz: 'ks_', modell: new URL('../../../modelle/figuren56/siegelkoloss.glb', import.meta.url).href,
  glanz: { kern: 'kern' }, huelle: /holz/, lose: ['leib_arm_l', 'leib_arm_r', 'leib_bein_l', 'leib_bein_r', 'schild_r', 'scherbe_a', 'scherbe_b'],
  punkte: 'Siegel <q data-t="siegel_1"></q><q data-t="siegel_2"></q><q data-t="siegel_3"></q><q data-t="siegel_4"></q>',
};
const X = V(1, 0, 0), HOCH = V(0, 1, 0);
// Drehung, bei der die eigene −y-Achse nach r zeigt und die +z-Achse möglichst nach vorn
const haengend = (r, vorn) => { const y = r.clone().normalize().negate(), x = V().crossVectors(y, vorn); if (x.lengthSq() < 0.01) x.crossVectors(y, X); x.normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); };

export class Siegelkoloss extends Riese {
  constructor(o) {
    const M = o.marker, m = M.mitte ||= [M.p[0], M.p[2]], r = M.radius ||= 22; M.feld ||= { x0: m[0] - r, x1: m[0] + r, z0: m[1] - r, z1: m[1] + r };
    super(o, ART);
    this.haltung = new RiesenPose({ stand: STAND, kurven: KURVEN, aufprall: AUFPRALL, hart: ['haken', 'bruch', 'zusammen', 'tot'], atem: { ruht: [0.9, 0.02], gehen: [1.3, 0.03], haken: [3.4, 0.03], riss: [2.6, 0.02], zusammen: [2.2, 0.04], tot: [1, 0] },
      zittern: (Z, t) => (Z === 'steigt' ? (t > 0.4 && t < 2 ? 0.8 : 0) : Z === 'riss' ? (t > 0.8 && t < 1.7 ? 0.7 : 0) : Z === 'bruch' ? 1.6 * Math.max(0, 1 - t) : Z === 'hoch' ? (t > 0.6 && t < 2.8 ? 1 : 0) : Z === 'tot' ? (t < 1.4 ? 1.4 : 0) : Z === 'haken' ? 0.4 : 0) });
    this.schildW = [0, 0]; this.gruppeTote = M.tote != null ? o.gegner.gruppen[M.tote] : null;
  }
  async laden(loader) {
    await super.laden(loader); const N = this.N;
    // Wachs glimmt ein wenig, bei Treffern hell: eigener Werkstoff je Siegel
    this.wachs = {}; for (const n of SIEGEL) N[n].traverse(o => { if (o.isMesh) { const m = o.material = o.material.clone(); m.emissive = new T.Color(GRUEN); m.emissiveMap = m.map; m.emissiveIntensity = 0.1; this.wachs[n] = m; } });
    this.fliegenBauen(); this.rissBauen(); this.adernBauen(); return this;
  }
  gliederBauen() {
    const G = (n, fuss, o) => this.glied({ n, fuss, ...o });
    return [G('bein_l', 'fuss_l', { l1: 1.78, l2: 1.68, heim: [1.14, 0], sohle: 0.39, pol: [0.35, 0, 1], vorn: false }), G('bein_r', 'fuss_r', { l1: 1.78, l2: 1.68, heim: [-1.14, 0], sohle: 0.39, pol: [-0.35, 0, 1], vorn: false }),
      G('arm_l', 'hand_l', { l1: OA, l2: UA, heim: [2.8, 1.0], sohle: HAND, pol: [0.9, 0.2, -0.7], vorn: true, hand: 'l' }), G('arm_r', 'hand_r', { l1: OA, l2: UA, heim: [-2.8, 1.0], sohle: HAND, pol: [-0.9, 0.2, -0.7], vorn: true, hand: 'r' })];
  }
  colliderBauen() {
    const N = this.N, wach = () => this.zustand !== 'ruht', F = (z, k, r, a, b, wenn) => this.form(z, k, r, a, b, wenn ? () => wach() && wenn() : wach);
    F('leib', N.koerper, 0.42, [-0.7, 0, 0], [0.7, 0, 0]); F('leib', N.brust, 0.34, [-1.2, 1.78, 0], [1.2, 1.78, 0]); F('leib', N.brust, 0.62, [0, 0.45, -0.05], [0, 1.35, -0.05], () => !this.offen); F('leib', N.brust, 0.3, [0, 0.1, -0.45], [0, 1.7, -0.35]); F('leib', N.kopf, 0.4, [0, 0.35, 0.05], [0, 0.95, 0.12]);
    for (const s of ['l', 'r']) {
      F('leib', N['bein_' + s + '_o'], 0.32, [0, -0.2, 0], [0, -1.7, 0]); F('leib', N['bein_' + s + '_u'], 0.34, [0, 0, 0], [0, -1.6, 0]); F('leib', N['arm_' + s + '_o'], 0.31, [0, -0.1, 0], [0, -2.6, 0]); F('leib', N['arm_' + s + '_u'], 0.31, [0, 0, 0], [0, -2.5, 0]); F('leib', N['hand_' + s], 0.34, [0, -0.3, 0], [0, -1.1, 0]);
    }
    for (const n of SIEGEL) F(n, N[n], 0.42, [0, 0, 0.04]); F('kern', N.kern, 0.56, [0, -0.1, 0.12], [0, 0.25, 0.12], () => this.offen);
  }
  warnBauen() {
    const Z = this.fx.zeichen; this.warn = { kreis: Z.neu({ art: 'warn', r: 2 }), ring: Z.neu({ art: 'welle', farbe: '#b8bc6a' }), bahn: [0, 1, 2].map(() => Z.neu({ art: 'bahn', breite: W.riss.breite * 2 })) };
  }
  neu() {
    Object.assign(this, { ziel_: null, ring: null, risse: null, getroffen: null, seite: 1, wurfVon: null, wand: false, schwarm_: null, rufT: 0, vGeh: 0, umT: 0, umS: 1, vSeit: 0, hinter: 0, kippBis: 0, sinkt: null });
    this.T = { riss: 1.5, pranke: 0.5, fegen: 2.5, schleudern: 3, stampf: 4, wurf: 5, schwarm: 3 }; this.weg = {}; this.schildW = [0, 0]; this.fliegenWo = 0;
    for (const n of SIEGEL) { this.ziel[n].wert = this.ziel[n].voll = W.siegel; this.N[n].visible = true; } this.ziel.leib.wert = this.ziel.leib.voll = this.ziel.kern.wert = this.ziel.kern.voll = 1; Object.assign(this.ziel.schwarm, { voll: W.schwarm.leben, wert: 0, tot: true, huelle: false });
    this.N.stein.visible = this.N.scherbe_a.visible = this.N.scherbe_b.visible = false; for (const g of this.glieder) g.schlaff = null; if (this.rissNetz) this.rissNetz.visible = this.rissDunkel.visible = false;
  }
  get gebrochen() { return SIEGEL.reduce((n, k) => n + (this.ziel[k].tot ? 1 : 0), 0); }
  get offen() { return !this.tot && this.gebrochen === 4; }   // das Brustschild ist auf
  get blut() { return this.offen && !(this.zustand === 'bruch' || this.zustand === 'zusammen' || (this.zustand === 'hoch' && this.zt < W.hoch.zieht)); }   // das Blut hält die Glieder wieder
  lahm(n) { if (this.tot) return this.zt > 0.6; const s = SIEGEL.find(k => GLIED[k] === n); return this.ziel[s].tot && !this.blut; }
  get arme() { return [['arm_l', 1], ['arm_r', -1]].filter(a => !this.lahm(a[0])).map(a => a[1]); }
  get beine() { return (this.lahm('bein_l') ? 0 : 1) + (this.lahm('bein_r') ? 0 : 1); }
  get unverwundbar() { return (this.zustand === 'steigt' && this.zt < 4) || (this.zustand === 'hoch' && this.zt < 2.4); }
  get tief() { return this.p && Object.values(this.ziel).some(z => !z.tot && !z.zu && z.name !== 'leib' && z.name !== 'schwarm' && z.p.y < z.rumpf.y - 0.1); }

  // ---------- Ablauf ----------
  erwachen() {
    if (this.zustand !== 'ruht' || this.tot || this.gast) return;
    this.kampf = true; this.setze('steigt'); this.getroffen = null; this.p.copy(this.start); this.p.y = this.boden(this.p.x, this.p.z); this.blick = this.startBlick;
    this.ton('koloss_aechzen', { pegel: 1 }); this.melden(W.titel, 'Vier Siegel halten ihn zusammen');
  }
  // Er dreht sich nur so schnell, wie Füße und Hände nachkommen
  drehen(dt, w, k = 1) { let fern = 0; for (const g of this.glieder) if (!(g.frei > 0.3) && !this.lahm(g.n)) { const q = this.heim(g, V()); fern = Math.max(fern, Math.hypot(q.x - g.p.x, q.z - g.p.z)); } return super.drehen(dt, w, k * klemm((2.3 - fern) / 1.1, 0.1, 1)); }
  // Wohin Fuß und Hand als Nächstes treten. Seitwärts tritt das vordere Bein höchstens einen halben Meter nach außen, das hintere zieht nach, aber nie über das andere hinweg
  heim(g, aus = V(), vor = null) {
    if (!vor) return super.heim(g, aus);
    const r = this.rechts(), l = vor.dot(r), weg = l / (g.vorn ? 1.45 : 1.96), quer = l * g.seite > 0 ? weg + klemm(l - weg, -0.4, 0.4) : l, a = super.heim(g, aus, vor.clone().addScaledVector(r, quer - l));
    const an = (q, von, bis) => { if (!q || q.frei > 0.3 || this.lahm(q.n)) return; const b = ((a.x - q.p.x) * r.x + (a.z - q.p.z) * r.z) * g.seite; a.addScaledVector(r, g.seite * (klemm(b, von, bis) - b)); }, G = this.glieder;
    an(G.find(q => q !== g && q.seite === g.seite), g.vorn ? 0.9 : -9, g.vorn ? 9 : -0.9); an(G.find(q => q !== g && q.vorn === g.vorn), g.vorn ? 2.6 : 1.1, 9); a.y = this.boden(a.x, a.z); return a;
  }
  rechts() { return V(Math.cos(this.blick), 0, -Math.sin(this.blick)); }
  // Seitwärts um einen Pfeiler: nur so schnell, wie die Beine nachkommen. Ein Fuß steht höchstens gut einen Meter neben seiner Hüfte
  seitwaerts(dt, vor, w) {
    const l = vor.length() || 1; let k = klemm((1.2 - w) / 0.7, 0, 1);   // w: so weit ist er noch vom Helden weggedreht
    for (const g of this.glieder) if (!g.vorn && g.t >= 1 && !this.lahm(g.n)) { const h = this.welt2(0.5 * g.seite, 0), x = h.x - g.p.x, z = h.z - g.p.z; if (x * vor.x + z * vor.z > 0) k = Math.min(k, klemm((1.15 - Math.hypot(x, z)) / 0.4, 0.15, 1)); }
    this.vSeit += (l * k - this.vSeit) * Math.min(1, dt * (k < 0.3 ? 9 : 3)); this.schieben(vor.multiplyScalar(this.vSeit * dt / l));
  }
  // In der Mitte bleiben: seine Arme reichen sonst durch die Pfeiler
  schieben(vor) { const m = this.M.mitte, x = this.p.x + vor.x - m[0], z = this.p.z + vor.z - m[1], l = Math.hypot(x, z), k = l > W.kreis ? W.kreis / l : 1; this.p.x = m[0] + x * k; this.p.z = m[1] + z * k; this.p.y = this.boden(this.p.x, this.p.z); }
  // Steht ein Pfeiler so nah am Ort p, dass der Arm hineinfahren würde?
  pfeiler(p, r) { return (this.M.saeulen || []).some(([x, z, q]) => Math.hypot(p.x - x, p.z - z) < q + r); }
  // Steht ein Pfeiler zwischen ihm und q?
  verdeckt(q) {
    const dx = q.x - this.p.x, dz = q.z - this.p.z, l = Math.hypot(dx, dz) || 1; if (q.y - this.p.y > W.greift) return false;
    return (this.M.saeulen || []).some(([x, z, r]) => { const a = ((x - this.p.x) * dx + (z - this.p.z) * dz) / l; return a > 0 && a < l && Math.abs((x - this.p.x) * dz - (z - this.p.z) * dx) / l < r + 0.6; });
  }
  // Nach einem Schlag, den ein Pfeiler hätte aufhalten können: zu der Seite, zu der er ohnehin schon steht. Hält ihn das zweimal auf, schickt er den Schwarm
  umgehen(ziel) {
    if (!this.verdeckt(ziel.fuss)) { this.umT = this.hinter = 0; return; } this.hinter++; const m = this.M.mitte, h = V(ziel.fuss.x - m[0], 0, ziel.fuss.z - m[1]), s = (this.p.x - m[0]) * h.z - (this.p.z - m[1]) * h.x;
    this.vSeit = 0; this.umS = Math.abs(s) > 4 ? Math.sign(s) : this.seite; this.umT = 7;
  }
  denken(dt, { lebend, ziel, d, winkel }) {
    const t = this.zt, wild = 1 + 0.12 * this.gebrochen + (this.blut ? 0.1 : 0), f = dt * wild * (1 + 0.1 * (this.spieler - 1)); for (const k in this.T) this.T[k] -= f;
    const w = Math.abs(winkel), los = (n, ton) => { this.T[n] = W[n].pause; this.setze(n); this.getroffen = null; if (ton) this.ton(...ton); };
    this.schwarmRechnen(dt, lebend); if (this.zustand !== 'gehen') this.vGeh = 0;
    switch (this.zustand) {
      case 'steigt': {
        const S = W.steigt; if (t > 2.4) this.drehen(dt, this.zu(ziel.fuss));
        if (t >= S.schlag && !this.getroffen) { this.getroffen = new Set(); this.kreis(this.welt2(0, 2.4), S.r, S.schaden, S.wucht, lebend); }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'gehen': {
        const A = this.arme, F = this.T, B = this.beine, seite = A.length > 1 ? (winkel >= 0 ? 1 : -1) : A[0], weit = ziel.fuss.y - this.p.y > W.greift || d > W.riss.max, um = this.umT > 0 && this.verdeckt(ziel.fuss); this.drehen(dt, this.zu(ziel.fuss), B === 2 ? 1 : 0.8);
        if (F.stampf < 0 && B === 2 && d < W.stampf.weite) { los('stampf', ['koloss_aechzen', { pegel: 0.8 }]); this.ring = null; this.seite = Math.sin(winkel) > 0 ? 1 : -1; break; }
        if (F.riss < 0 && A.length && d > W.riss.min && !weit && !um && w < 0.45) { los('riss', ['koloss_schrei', { pegel: 0.9 }]); this.rissPlanen(ziel); break; }
        if (F.schleudern < 0 && A.length < 2 && d < W.schleudern.weite) { los('schleudern', ['koloss_aechzen', { pegel: 1 }]); this.seite = this.lahm('arm_l') ? 1 : -1; break; }
        if (F.pranke < 0 && A.length && d > W.pranke.min && d < W.pranke.weite && w < 0.9 && !this.pfeiler(ziel.fuss, 1.2)) { los('pranke', ['koloss_aechzen', { pegel: 0.7 }]); this.seite = seite; this.ziel_ = this.greifbar(ziel.fuss); break; }
        if (F.fegen < 0 && A.length && d < W.fegen.weite && w < 1.3 && !this.pfeiler(this.welt2(0, W.fegen.mitte), 3.6)) { los('fegen', ['koloss_schleifen', { pegel: 0.9 }]); this.seite = A.length > 1 ? (winkel >= 0 ? -1 : 1) : A[0]; break; }
        if (F.schwarm < 0 && (this.gebrochen > 0 || weit || this.hinter > 1) && this.ziel.schwarm.tot && (d > W.schwarm.min || !A.length)) { los('schwarm', ['koloss_schrei', { pegel: 0.8, tief: -2 }]); break; }
        if (F.wurf < (weit ? W.wurf.pause - W.wurf.weit : 0) && A.length && !um && d > W.wurf.min && w < 0.6) { los('wurf', ['brecher_stein', { pegel: 0.9, nach: 0.5 }]); this.seite = seite; this.wurfZiel(ziel); if (this.wand && A.length > 1) { this.seite = -seite; this.wurfZiel(ziel); if (this.wand) this.seite = seite; } break; }
        if (this.umT > 0) {   // hinter einem Pfeiler hielt ihn der Schlag auf: er geht um ihn herum, bis der Weg frei ist
          this.umT -= dt; if (this.verdeckt(ziel.fuss)) { const r = V(ziel.fuss.x - this.p.x, 0, ziel.fuss.z - this.p.z).normalize(); this.vGeh = 0; this.seitwaerts(dt, V(r.z, 0, -r.x).multiplyScalar(this.umS * W.umgehen * (0.55 + 0.225 * B)), w); break; } this.umT = 0;
        }
        const v = W.gehen * (0.55 + 0.225 * B) * (this.blut ? 1.2 : 1) * (this.langsamBis > this.uhr ? 0.6 : 1) * (d > W.nah ? klemm((d - W.nah) / 2.5, 0.25, 1) * Math.max(0, Math.cos(winkel)) : d < 2.4 ? -0.45 : 0);
        this.vGeh += (v - this.vGeh) * Math.min(1, dt * 1.7); if (Math.abs(this.vGeh) > 0.02) this.schieben(this.vorn().multiplyScalar(this.vGeh * dt)); break;   // acht Meter kommen langsam in Gang
      }
      case 'riss': {
        const S = W.riss; if (t < S.ziel) { this.drehen(dt, this.zu(ziel.fuss), 0.9); this.rissPlanen(ziel); }
        if (t >= S.warn) {
          if (!this.getroffen) { this.getroffen = new Set(); this.kreis(this.welt2(0, S.vor), 1.9, S.schaden * 0.7, S.wucht, lebend); }
          const bis = (t - S.warn) * S.tempo; if (bis < S.laenge + 2) for (const q of this.risse || []) this.rissTreffer(q, bis, lebend);
        }
        if (t > S.dauer) { this.umgehen(ziel); this.setze('gehen'); } break;
      }
      case 'pranke': {
        const S = W.pranke; if (t < S.ziel) { this.drehen(dt, this.zu(ziel.fuss) - this.seite * Math.asin(klemm(1.1 / Math.max(d, 1.2), 0, 0.5)), 1.1); this.ziel_ = this.greifbar(ziel.fuss); } else if (t > S.warn - 0.3 && t < S.warn) this.schieben(this.vorn().multiplyScalar(klemm(this.ab({ fuss: this.ziel_ }) - 5.4, 0, S.vor) / 0.3 * dt));
        if (t >= S.warn && !this.getroffen) { this.getroffen = new Set(); if (!this.kreis(this.ziel_, S.r, S.schaden, S.wucht, lebend)) this.getroffen.add('leer'); }
        if (t > S.warn + 0.2 && this.getroffen?.has('leer')) this.setze('haken'); else if (t > S.dauer) this.setze('gehen'); break;   // ins Leere: die Hand steckt im Stein
      }
      case 'haken': if (t > W.haken) this.setze('gehen'); break;
      case 'fegen': case 'schleudern': {
        const S = W[this.zustand], rund = this.zustand === 'schleudern'; if (t < S.warn - 0.45) this.drehen(dt, this.zu(ziel.fuss), 0.7);
        if (t >= S.warn && t < S.warn + S.schwung + 0.1) {
          this.getroffen ||= new Set(); const a = this.fegWinkel((t - S.warn) / S.schwung, rund), m = rund ? this.p : this.welt2(0, S.mitte);
          for (const h of lebend) {
            const k = h.id ?? 'ich', q = wd(this.zu(h.fuss), this.blick) * this.seite; if (this.getroffen.has(k) || (q < a && !(rund && !this.arme.length && q < 0 && q > a - 3.1)) || Math.hypot(h.fuss.x - m.x, h.fuss.z - m.z) > S.r + 0.3 || h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > 1.7 && !this.stehtErhoeht(h)) continue;
            this.getroffen.add(k); this.treffen(h, S.schaden, V(-Math.cos(this.blick), 0, Math.sin(this.blick)).multiplyScalar(this.seite).add(this.vorn().multiplyScalar(0.6)), S.wucht);
          }
        }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'stampf': {
        const S = W.stampf; if (t < 0.4) this.drehen(dt, this.zu(ziel.fuss), 0.5);
        if (t >= S.warn) {
          if (!this.ring) { const m = this.stampfOrt(); this.ring = { mitte: m, getroffen: new Set() }; for (const h of lebend) if (Math.hypot(h.fuss.x - m.x, h.fuss.z - m.z) < S.r && this.amBoden(h)) this.ring.getroffen.add(h.id ?? 'ich'); this.kreis(m, S.r, S.schaden, S.wucht, lebend); }
          const r = S.von + (t - S.warn) * S.tempo; if (r < S.bis) this.welle(this.ring, r, S.breite, S.welle, 1.2, lebend);
        }
        if (t > Math.max(S.dauer, S.warn + (S.bis - S.von) / S.tempo)) { this.ring = null; this.setze('gehen'); } break;
      }
      case 'wurf': {
        const S = W.wurf; if (t < S.warn - 0.3) { this.drehen(dt, this.zu(ziel.fuss), 0.9); this.wurfZiel(ziel); }
        if (t >= S.warn + S.flug && !this.getroffen) { this.getroffen = new Set(); if (!this.wand) for (const h of lebend) if (h.fuss.distanceTo(this.ziel_) < S.r + 0.3) this.treffen(h, S.schaden, V(h.fuss.x - this.ziel_.x, 0, h.fuss.z - this.ziel_.z), S.wucht); }
        if (t > S.dauer) { this.umgehen(ziel); this.setze('gehen'); } break;
      }
      case 'schwarm': if (t >= W.schwarm.warn && !this.getroffen) { this.getroffen = new Set(); this.schwarmLos(ziel); } if (t > W.schwarm.dauer) this.setze('gehen'); break;
      case 'bruch': if (t > 1.2 && this.rufT) { const n = this.rufT; this.rufT = 0; this.tote(n); } if (t > W.bruch) this.setze('gehen'); break;
      case 'zusammen': if (t > W.zusammen.dauer) { this.setze('hoch'); this.ton('koloss_schrei', { pegel: 1.3, nach: 1.6 }); this.melden('Das Blut zieht ihn hoch', 'Die Brust bleibt offen'); } break;
      case 'hoch': if (t > 1.9 && !this.weg.ruf) { this.weg.ruf = true; this.tote(W.tote); } if (t > W.hoch.dauer) { this.setze('gehen'); this.T.riss = 0.4; this.T.pranke = 1.5; } break;
    }
  }
  tote(n) { const G = this.gruppeTote; if (G) this.gegner.rufenVon?.(G, n + Math.floor((this.spieler - 1) / 2), this.N.kopf.getWorldPosition(V()), 2 + this.spieler); }
  // Ort des Schlags: vor der schlagenden Hand, sonst müsste der Arm durch den eigenen Rumpf
  greifbar(q) {
    const dx = q.x - this.p.x, dz = q.z - this.p.z, l = klemm(Math.hypot(dx, dz), 3.4, W.pranke.weite - 0.4), s = this.seite, a = Math.asin(klemm(0.5 / l, 0, 0.5)), w = klemm(wd(Math.atan2(dx, dz), this.blick) * s, a, 0.9) * s, p = this.welt2(Math.sin(w) * l, Math.cos(w) * l); p.y = this.boden(p.x, p.z); return p;
  }
  stampfOrt() { return this.welt2(1.14 * this.seite, 0.5); }
  fegWinkel(u, rund = false) { const v = glatt(klemm(u, 0, 1)); return rund ? 3.1 - 3.9 * v : 1.75 - 2.8 * v; }   // wohin der Arm zeigt (rad, zur schlagenden Seite +)
  // Riss: vom Aufschlag der Hände zum Helden, ab dem zweiten Bruch drei auf einmal; ein Pfeiler hält ihn auf
  rissPlanen(ziel) {
    const S = W.riss, a = this.welt2(0, S.vor), w0 = Math.atan2(ziel.fuss.x - a.x, ziel.fuss.z - a.z), mitte = this.blick + klemm(wd(w0, this.blick), -0.5, 0.5);
    this.risse = (this.gebrochen >= 2 ? [0, S.faecher, -S.faecher] : [0]).map(o => {
      const w = mitte + o, r = V(Math.sin(w), 0, Math.cos(w)), h = this.welt.castRay(new R.Ray({ x: a.x, y: a.y + 0.75, z: a.z }, { x: r.x, y: 0, z: r.z }), S.laenge, true, undefined, OHNE_GEGNER); return { a, w, l: h ? Math.max(1, h.timeOfImpact ?? h.toi) : S.laenge };
    });
  }
  rissTreffer(q, bis, lebend) {
    const S = W.riss, r = V(Math.sin(q.w), 0, Math.cos(q.w)); for (const h of lebend) {
      const k = h.id ?? 'ich', dx = h.fuss.x - q.a.x, dz = h.fuss.z - q.a.z, l = dx * r.x + dz * r.z, s = dx * r.z - dz * r.x; if (this.getroffen.has(k) || l < 0 || l > Math.min(bis, q.l + 0.3) || l < bis - 6 || Math.abs(s) > S.breite + 0.2 || !(this.amBoden(h) || this.stehtErhoeht(h))) continue;
      this.getroffen.add(k); this.treffen(h, S.schaden, V(r.z * Math.sign(s || 1), 0, -r.x * Math.sign(s || 1)).addScaledVector(r, 0.5), S.wucht);
    }
  }
  // Wurf: auch auf die Galerie, dort auf Kopfhöhe über die Brüstung. Steht ein Pfeiler dazwischen, zerschellt der Stein daran
  wurfZiel(ziel) {
    const a = this.welt2(1.4 * this.seite, 4).setY(this.p.y + 7.6), e = ziel.fuss.clone(), r = e.clone().setY(e.y + (e.y - this.p.y > W.greift ? 1.6 : 0.8)).sub(a), l = r.length(); r.divideScalar(l || 1);
    const h = this.welt.castRay(new R.Ray({ x: a.x, y: a.y, z: a.z }, { x: r.x, y: r.y, z: r.z }), Math.max(0.1, l - 1.2), true, undefined, OHNE_GEGNER); this.wand = !!h; this.ziel_ = h ? a.addScaledVector(r, h.timeOfImpact ?? h.toi) : e;
  }
  // Fliegenschwarm: folgt dem Helden um die Pfeiler, sticht im Takt; stirbt nach wenigen Treffern oder verfliegt
  schwarmLos(ziel) { const z = this.ziel.schwarm; z.tot = false; z.wert = z.voll; this.schwarm_ = { p: this.N.kopf.localToWorld(V(0, 0.6, 0.4)), v: V(), t: 0, id: ziel.id ?? null, takt: 0.4 }; this.ton('koloss_fliegen', { pegel: 1.1 }); }
  schwarmRechnen(dt, lebend) {
    const s = this.schwarm_, S = W.schwarm; if (!s || !lebend.length) return; s.t += dt; if (s.t > S.lebt) { this.schwarmEnde(); return; }
    const h = lebend.find(q => (q.id ?? null) === s.id) || lebend[0], hin = h.fuss.clone().setY(h.fuss.y + 1.1).sub(s.p), l = hin.length(); s.v.lerp(hin.multiplyScalar(Math.min(S.tempo * (s.t < 1 ? 2.2 : 1), l * 3) / (l || 1)), Math.min(1, dt * 3)); s.p.addScaledVector(s.v, dt);
    if ((s.takt -= dt) < 0) { s.takt = S.takt; for (const q of lebend) if (q.fuss.clone().setY(q.fuss.y + 1.1).distanceTo(s.p) < S.r) this.gegner.beiTreffer?.({ schaden: S.schaden, richtung: V(s.v.x, 0, s.v.z).normalize(), wucht: 0.1, schwer: false, von: null, ziel: q.id ?? null }); }
  }
  schwarmEnde() { this.schwarm_ = null; const z = this.ziel.schwarm; z.tot = true; z.wert = 0; }

  // ---------- Treffer ----------
  teilSchaden(z, n, info, element, gift) {
    if (gift) n *= W.gift; else if (info.art === 'zauber') n *= W.zauber; else if (info.art === 'schuss' && z.name !== 'leib') n *= W.kugel; else if (info.art === 'brand') n *= W.brand;   // Wachs und Tücher mögen kein Feuer
    if (z.name === 'schwarm') return n; if (this.offen) return n * (z.name === 'kern' ? (z.p.y < z.rumpf.y - 0.1 ? W.kernTief : W.kern) : W.leibOffen);
    return n * (z.name === 'leib' || z.name === 'kern' ? W.leib : 1);
  }
  // Ein Flächenzauber trifft mehrere Siegel: das erste ganz, jedes weitere zu einem Viertel. Leben = was an den Siegeln noch hält
  lebenAb(z, n, info, element, vorher) {
    const x = this.teilSchaden(z, n, info, element, info.art === 'gift' || (info.art === 'brand' && element === 'gift')); if (z.name === 'schwarm') { if (!vorher) z.wert -= x; return 0; }
    const ganz = lebenEinmal(this.gruppen, z.name, n, info.art, x, this.uhr); if (this.offen) return ganz;
    const q = SIEGEL.includes(z.name) ? z : SIEGEL.map(k => this.ziel[k]).filter(s => !s.tot).sort((a, b) => a.wert - b.wert)[0]; if (!q) return 0;
    const ab = Math.min(Math.max(0, q.wert), (ganz + (x - ganz) * 0.25) / (1 + W.mehrSpieler * (this.spieler - 1))); if (!vorher) q.wert -= ab; return ab * this.lebenMax * (1 - W.kernAnteil) / (4 * W.siegel);
  }
  schadenRechnen(z, n, info, element) {
    const r = super.schadenRechnen(z, n, info, element); if (r && !this.tot) for (const k of SIEGEL) if (!this.ziel[k].tot && this.ziel[k].wert <= 0.01) this.bricht(this.ziel[k]); return r;
  }
  bricht(z) {
    if (z.tot) return; if (z.name === 'schwarm') { this.schwarmEnde(); return; } if (!SIEGEL.includes(z.name)) return;
    z.tot = true; z.wert = 0; this.ring = null; const n = this.gebrochen, arm = GLIED[z.name].startsWith('arm'); this.ton('koloss_siegel', { p: z.rumpf, pegel: 1.3 }); this.ton('koloss_aechzen', { pegel: 1, nach: 0.25 }); if (n >= 2) this.phase2 = true;
    if (n === 4) { this.leben = Math.min(this.leben, W.kernAnteil * this.lebenMax); this.setze('zusammen'); this.ton('koloss_brust', { pegel: 1.4, nach: W.zusammen.auf - 0.1 }); this.melden('Das letzte Siegel bricht', 'Sein Brustschild springt auf'); return; }
    this.setze('bruch'); if (n >= 2) this.rufT = W.tote; this.melden(arm ? 'Der Arm hängt schlaff' : 'Das Bein knickt weg', n === 2 ? 'Zwei Siegel halten noch. Die Toten regen sich' : n === 3 ? 'Ein Siegel hält noch' : 'Drei Siegel halten noch');
  }
  beiBlitz() { if (['gehen', 'pranke', 'fegen', 'stampf', 'wurf', 'schwarm'].includes(this.zustand) && this.uhr > this.kippBis) { this.kippBis = this.uhr + 18; this.ring = null; this.setze('bruch'); this.ton('koloss_aechzen', { pegel: 1 }); this.melden('Die Eisenringe leiten', 'Er knickt ein'); } }
  festhalten() { this.langsamBis = Math.max(this.langsamBis, this.uhr + 2.5); }
  phaseZwei() {}
  sterben() { this.ring = null; this.schwarmEnde(); this.ton('koloss_glas', { p: this.ziel.kern.rumpf, pegel: 1.4 }); this.ton('koloss_schrei', { pegel: 1.3, tief: 3, nach: 0.2 }); this.ton('koloss_sturz', { pegel: 1.5, nach: 3.05 }); this.melden('Der Siegelkoloss zerfällt', 'Die Quelle ist frei'); }

  // Was gerade droht, für den Testspieler: { id, form 'kreis' | 'bahn' | 'ring', p, r, t (s bis zum Schlag) … }
  gefahren() {
    const Z = this.zustand, t = this.zt, L_ = []; this.gefahrId = Z === this.gefahrZ && t >= (this.gefahrT ?? 0) ? this.gefahrId : {}; this.gefahrZ = Z; this.gefahrT = t; const id = this.gefahrId, kreis = (p, r, bis) => { if (p && bis > t) L_.push({ id, form: 'kreis', p, r: r + 0.3, t: bis - t }); };
    if (Z === 'steigt') kreis(this.welt2(0, 2.4), W.steigt.r, W.steigt.schlag); else if (Z === 'pranke') kreis(this.ziel_, W.pranke.r, W.pranke.warn); else if (Z === 'fegen') kreis(this.welt2(0, W.fegen.mitte), W.fegen.r, W.fegen.warn + 0.3); else if (Z === 'schleudern') kreis(this.p, W.schleudern.r, W.schleudern.warn + 0.3); else if (Z === 'wurf' && t > 0.5 && !this.wand) kreis(this.ziel_, W.wurf.r, W.wurf.warn + W.wurf.flug);
    else if (Z === 'riss' && t < W.riss.warn + 0.5) for (const q of this.risse || []) L_.push({ id: q.id_ ||= id, form: 'bahn', p: q.a, dir: V(Math.sin(q.w), 0, Math.cos(q.w)), l: q.l, b: W.riss.breite + 0.3, t: Math.max(0.05, W.riss.warn - t) });
    else if (Z === 'stampf') { if (!this.ring) kreis(this.stampfOrt(), W.stampf.r, W.stampf.warn); else L_.push({ id: this.ring, form: 'ring', p: this.ring.mitte, r: W.stampf.von + (t - W.stampf.warn) * W.stampf.tempo, v: W.stampf.tempo }); }
    return L_;
  }

  // ---------- Stand für die Gäste ----------
  standMehr() {
    const e = {}, z = this.zustand; if (this.ziel_ && ['pranke', 'haken', 'wurf'].includes(z)) e.o = [r2(this.ziel_.x), r2(this.ziel_.y), r2(this.ziel_.z), this.wand ? 1 : 0];
    if (z === 'riss' && this.risse) e.r = [r2(this.risse[0].a.x), r2(this.risse[0].a.y), r2(this.risse[0].a.z), ...this.risse.flatMap(q => [r2(q.w), r2(q.l)])];
    if (this.ring) e.m = [r2(this.ring.mitte.x), r2(this.ring.mitte.y), r2(this.ring.mitte.z)]; if (this.seite < 0) e.h = 1; if (this.schwarm_) e.w = [r2(this.schwarm_.p.x), r2(this.schwarm_.p.y), r2(this.schwarm_.p.z)]; return e;
  }
  standLesen(e) {
    if (e.o) { this.ziel_ = V(...e.o.slice(0, 3)); this.wand = !!e.o[3]; } if (e.r) { const a = V(...e.r.slice(0, 3)); this.risse = []; for (let i = 3; i < e.r.length; i += 2) this.risse.push({ a, w: e.r[i], l: e.r[i + 1] }); }
    this.ring = e.m ? { mitte: V(...e.m) } : null; this.seite = e.h ? -1 : 1; if (e.w) { const p = V(...e.w); this.schwarm_ ? this.schwarm_.p.lerp(p, 0.4) : (this.schwarm_ = { p }); } else this.schwarm_ = null;
  }

  // ---------- Bild: Füße und Hände ----------
  schritte(dt) {
    const Z = this.zustand, fs = this.Q?.fs || 0, G = this.glieder, B = G.slice(0, 2), kni = this.Q?.kni || 0; this.hub = this.schwer = 0; const heil = [];
    for (const g of G) {
      const lahm = this.lahm(g.n); if (g.hand) { if (!lahm) heil.push(g); continue; }
      const kniet = kni > 0.02 || lahm; g.heim[1] = kniet ? -(Z === 'tot' || kni > 0.5 ? 1.75 : 1.95) * Math.max(kni, lahm ? 1 : 0) : Z === 'riss' || Z === 'pranke' || Z === 'haken' || Z === 'bruch' ? -0.35 : 0;   // schlaffes Bein und Knien: der Fuß schleift hinter ihm her
      if (kniet || Z === 'ruht') { const q = this.heim(g, V()); if (g.p.distanceToSquared(q) > 25) g.p.copy(q); else g.p.lerp(q, 1 - Math.exp(-dt * (kni > 0.02 ? 9 : 2.6))); g.p.y = this.boden(g.p.x, g.p.z); g.t = 1; } else heil.push(g);
    }
    if (Z === 'tot' || Z === 'ruht') return;
    const g = B[this.seite > 0 ? 0 : 1]; if (Z === 'stampf' && fs > 0.02) { const h = this.heim(g, V(), this.vorn().multiplyScalar(0.5 * Math.min(1, fs * 1.6))); g.p.set(h.x, h.y + fs * 1.5, h.z); g.t = 1; this.hebt = g; return; }
    if (this.hebt) { this.hebt.p.y = this.boden(this.hebt.p.x, this.hebt.p.z); this.hebt = null; }
    this.glieder = heil; this.gang(dt, true, 1 + 0.35 * Math.min(1, Math.abs(this.vGlatt.dot(this.rechts())))); this.glieder = G;
  }
  // Kanäle, die vom Kampf abhängen: Spiegeln für die rechte Hand, tiefer mit schlaffen Beinen, die Hand auf ihren Ort
  poseAendern(P) {
    const s = this.seite, Z = this.zustand;
    if (Z === 'stampf') { P.x *= -s; P.r *= -s; }
    if (s < 0 && ['pranke', 'haken', 'fegen', 'schleudern', 'wurf'].includes(Z)) { [P.lf, P.rf] = [P.rf, P.lf]; [P.lx, P.rx] = [-P.rx, -P.lx]; [P.ly, P.ry] = [P.ry, P.ly]; [P.lz, P.rz] = [P.rz, P.lz]; for (const k of ['x', 'r', 'g', 'bg', 'br', 'kg']) P[k] = -P[k]; }
    const h = s > 0 ? 'l' : 'r', o = this.obj;
    if (P.hu > 0 && this.ziel_ && (Z === 'pranke' || Z === 'haken')) { const q = o.worldToLocal(this.ziel_.clone()), l = Math.hypot(q.x, q.z) || 1, u = P.hu, z = V(q.x - q.x / l * 0.35, 1.3, q.z - q.z / l * 0.35); P[h + 'x'] += (z.x - P[h + 'x']) * u; P[h + 'y'] += (z.y - P[h + 'y']) * u + Math.sin(Math.PI * u) * 0.6; P[h + 'z'] += (z.z - P[h + 'z']) * u; }
    if (Z === 'fegen' && P.sw > 0 && this.zt < 1.74) { const a = this.fegWinkel((this.zt - W.fegen.warn) / W.fegen.schwung), u = klemm((this.zt - W.fegen.warn + 0.15) / 0.15, 0, 1), r = 5.1; P[h + 'x'] += (Math.sin(a) * r * s - P[h + 'x']) * u; P[h + 'y'] += (1.25 - P[h + 'y']) * u; P[h + 'z'] += (Math.cos(a) * r + 0.2 - P[h + 'z']) * u; }
    const lahmB = [this.lahm('bein_l'), this.lahm('bein_r')], n = lahmB[0] + lahmB[1], max = n === 2 ? 2.2 : n ? 2.72 : 9;
    if (n && Z !== 'tot') { const zuviel = Math.max(0, P.h - max); P.h = Math.min(P.h, max + zuviel * 0.12); P.r += (lahmB[0] - lahmB[1]) * -0.09; if (n === 2) P.n += 0.1; }
    const tiefe = klemm((3.3 - P.h) / 1.2, 0, 1); this.glieder[0].pol.x = 0.35 + 0.5 * tiefe; this.glieder[1].pol.x = -0.35 - 0.5 * tiefe;   // geht er in die Hocke, weichen die Knie nach außen
  }
  // Brust und Kopf vor den Gliedern; schlaffe Arme als Pendel: sie schleifen, fliegen beim Schleudern mit und meiden Rumpf und Beine
  vorGliedern(dt, Q) {
    const N = this.N, tot = this.tot; N.brust.rotation.set(Q.bn, Q.bg, Q.br, 'YXZ'); N.koerper.updateMatrixWorld(true);
    const wohin = this.zielP && !tot && this.zustand !== 'ruht' ? klemm(wd(this.zu(this.zielP), this.blick) - Q.g - Q.bg, -0.9, 0.9) : 0; this.kopfG = (this.kopfG || 0) + (wohin - (this.kopfG || 0)) * Math.min(1, dt * 3); N.kopf.rotation.set(Q.kn - Q.bn * 0.35 + 0.04 * Math.sin(this.uhr * 1.1), this.kopfG * 0.8, 0.06 * Math.sin(this.uhr * 0.7), 'YXZ');
    for (const g of this.glieder) { if (!g.hand) continue; if (!this.lahm(g.n)) { g.schlaff = null; continue; } const h = g.hand, p = this.schlaff(g, dt, Q), l = this.obj.worldToLocal(p.clone()); Q[h + 'f'] = 1; Q[h + 'x'] = l.x; Q[h + 'y'] = l.y; Q[h + 'z'] = l.z; }
  }
  schlaff(g, dt, Q) {
    const s = g.o.getWorldPosition(V()), L1 = (g.l1 + g.l2) * 0.985, S = g.schlaff ||= { p: g.f.getWorldPosition(V()), v: V() }; if (S.p.distanceToSquared(s) > 90) { S.p.copy(s).add(V(0, -4.5, 0)); S.v.set(0, 0, 0); }
    if (dt <= 0) return S.p;
    if (Q.sl > 0.02) {   // Schleudern: der Arm fliegt gestreckt um den Leib
      const u = klemm((this.zt - W.schleudern.warn) / W.schleudern.schwung, 0, 1), eig = g.hand === 'l' ? 1 : -1, a = Q.bg + Q.g + eig * 1.57 - this.seite * (-0.3 + (eig === this.seite ? 1.25 : 0.75) * glatt(u)), r = 2.2 + 2.9 * klemm(Q.sl * 1.4, 0, 1), k = 1 - Math.exp(-dt * (u <= 0 ? 5 : 18) * Math.min(1, Q.sl * 2)), alt = S.p.clone();
      const l = this.obj.worldToLocal(S.p.clone()), w = Math.atan2(l.x, l.z) + wd(a, Math.atan2(l.x, l.z)) * k, f = Math.max(2.1, Math.hypot(l.x, l.z)); S.p.copy(this.welt2(Math.sin(w) * (f + (r - f) * k), Math.cos(w) * (f + (r - f) * k))).setY(alt.y + (this.p.y + 1.9 + 0.5 * Q.sl - alt.y) * k); S.v.copy(S.p).sub(alt).divideScalar(dt).clampLength(0, 14);
      const m = S.p.clone().sub(s); if (m.length() > L1) S.p.copy(s).addScaledVector(m.normalize(), L1); return S.p;
    }
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, seite = g.hand === 'l' ? 1 : -1;
    for (let i = 0; i < n; i++) {
      S.v.y -= 13 * h; S.v.multiplyScalar(Math.exp(-h * 1.1)); S.p.addScaledVector(S.v, h); const b = this.boden(S.p.x, S.p.z) + 0.52 + 0.85 * (1 - glatt(g.weich ?? 1)); if (S.p.y < b) { S.p.y = b; S.v.y = Math.max(0, S.v.y); const r = Math.exp(-h * 7); S.v.x *= r; S.v.z *= r; }
      if (S.p.y < b + 0.05) {   // senkt sich die Schulter, rutscht die Hand am Boden nach außen, bis der Arm fast gestreckt liegt
        const dx = S.p.x - s.x, dz = S.p.z - s.z, l = Math.hypot(dx, dz) || 1, soll = 0.94 * Math.sqrt(Math.max(0, L1 * L1 - (s.y - S.p.y) ** 2)), a = this.welt2(seite * 0.9, 0.45).sub(this.p); if (l < soll) { const u = Math.min(3.4 * h, soll - l); S.p.x += (dx / l + a.x * 0.8) * u; S.p.z += (dz / l + a.z * 0.8) * u; }
      }
      // nicht durch Rumpf und Beine: kommt der Arm von der falschen Seite, geht er vorn herum zurück
      const l = this.obj.worldToLocal(S.p.clone()), w0 = Q.bg + Q.g, ab = wd(Math.atan2(l.x, l.z) - w0, seite * 1.57), weit = Math.max(1.95, Math.hypot(l.x, l.z)), um = Math.abs(ab) - 0.8;
      if (um > 0) { const w = w0 + seite * 1.57 + Math.sign(ab) * (Math.abs(ab) - Math.min(um, 3.2 * h)), f = Math.max(weit, Math.min(3.2, weit + 3 * h)); l.x = Math.sin(w) * f; l.z = Math.cos(w) * f; } if (Math.abs(ab) < 1.15 && l.x * seite < 2.4) l.x += (2.4 * seite - l.x) * Math.min(1, h * 20);
      { const w = this.obj.localToWorld(l); S.p.x = w.x; S.p.z = w.z; }
      const d = S.p.clone().sub(s), q = d.length(); if (q > L1) { d.divideScalar(q); S.p.copy(s).addScaledVector(d, L1); const aus = S.v.dot(d); if (aus > 0) S.v.addScaledVector(d, -aus); }
    }
    return S.p;
  }
  teilePosieren(dt, Q) {
    const N = this.N, z = this.ziel, A = this.weg, Z = this.zustand, t = this.zt;
    // schlaffe Füße und Hände: der Fuß schleift auf dem Spann, die Hand legt sich hin, wenn sie den Boden berührt
    for (const g of this.glieder) {
      const lahm = this.lahm(g.n); g.weich = klemm((g.weich ?? 0) + (lahm || (!g.hand && Q.kni > 0.3) ? dt : -dt) * 3, 0, 1); if (g.weich <= 0) continue;
      if (!g.hand) { g.f.quaternion.slerp(new T.Quaternion().setFromAxisAngle(X, 1.25), glatt(g.weich)); continue; }
      const p = g.f.getWorldPosition(V()), hoch = p.y - this.boden(p.x, p.z) - 0.2, a = Math.acos(klemm(hoch / HAND, 0.05, 1)), s = g.o.getWorldPosition(V()), r = V(p.x - s.x, 0, p.z - s.z); if (r.lengthSq() < 0.3) r.copy(this.vorn()).negate().multiplyScalar(0.6).add(this.welt2(g.seite, 0).sub(this.p).setY(0)); { const s2 = this.welt2(g.seite, 0).sub(this.p).setY(0).normalize(), q = r.normalize().dot(s2); if (q < 0.45) r.addScaledVector(s2, 0.45 - q).normalize(); }   // die Finger zeigen nie unter ihn
      const arm = V(0, -1, 0).applyQuaternion(g.u.getWorldQuaternion(new T.Quaternion())), ziel = hoch > HAND ? arm : r.multiplyScalar(Math.sin(a)).add(V(0, -Math.cos(a), 0)); g.f.quaternion.slerp(g.u.getWorldQuaternion(new T.Quaternion()).invert().multiply(haengend(ziel, this.vorn())), glatt(g.weich)); g.f.updateMatrixWorld(true);
    }
    const f = Q.fi; for (const s of ['l', 'r']) { const an = this.seite === (s === 'l' ? 1 : -1) || Z === 'riss' || Z === 'steigt' || Z === 'hoch' || Z === 'ruht', x = an ? f : 0.15, k = this.glieder[s === 'l' ? 2 : 3].frei > 0.5 ? x : 0; N['finger_' + s].rotation.x = k * 0.9; N['daumen_' + s].rotation.x = -k * 0.9; }
    if (dt > 0) {
      SIEGEL.forEach((n, i) => { if (z[n].tot && !A[n] && !this.tot) { A[n] = true; this.siegelBild(n, i); } });
      if (this.gebrochen === 4 && !A.schild && !this.tot && (Z !== 'zusammen' || t > W.zusammen.auf)) { A.schild = true; this.brustBild(); }
      for (const n of ['leib_arm_l', 'leib_arm_r', 'leib_bein_l', 'leib_bein_r']) { const k = N[n], F = k.userData.fall; if (F?.liegt && k.visible) { F.sinkt = (F.sinkt || 0) + dt; k.position.y -= dt * 0.35 * klemm(F.sinkt - 0.6, 0, 1); if (F.sinkt > 2.6) k.visible = false; } }   // der Tote versinkt im Wasser
    }
    // Brustschild: die rechte Hälfte reißt ab, die linke schwingt in der Angel
    const S = this.schildW; if (A.schild && dt > 0) { const n = Math.ceil(dt * 90), h = dt / n; for (let i = 0; i < n; i++) { S[1] += ((2.15 - S[0]) * 60 - S[1] * 5 + (this.haltung.f.n[1] || 0) * 8) * h; S[0] = klemm(S[0] + S[1] * h, 0, 2.6); } } N.schild_l.rotation.y = S[0]; if (!N.schild_r.userData.fall) N.schild_r.rotation.y = 0;
    this.wehen('tuch_v', dt, { max: 0.9, nur: -1 }); this.wehen('tuch_h', dt, { max: 1.1, nur: 1 });
    // Stein: erst in der Hand, dann im Flug
    const K = N.stein, B = W.wurf; K.visible = Z === 'wurf' && t > 0.72 && t < B.warn + B.flug; K.scale.setScalar(1.35);
    if (K.visible) {
      const hd = N[this.seite > 0 ? 'hand_l' : 'hand_r'].localToWorld(V(0, -1.05, 0)); if (t < B.warn) { K.position.copy(this.obj.worldToLocal(hd)); this.wurfVon = null; K.rotation.set(0.3, 0.4, 0); }
      else { this.wurfVon ||= hd; const u = (t - B.warn) / B.flug, p = this.wurfVon.clone().lerp(this.ziel_, u); p.y = this.wurfVon.y + (this.ziel_.y + 0.4 - this.wurfVon.y) * u + 4 * (this.wand ? 0.3 : 1.1) * u * (1 - u); K.position.copy(this.obj.worldToLocal(p)); K.rotation.set(0.3 + u * 6, 0.4 + u * 2, u * 2); }
    }
    this.rissBild(dt); this.adernBild(); this.fliegenBild(dt);
  }

  // ---------- Bild: Siegel, Brust, Adern, Riss, Fliegen ----------
  siegelBild(n, i) {
    const N = this.N, p = N[n].getWorldPosition(V()), aus = N[n].localToWorld(V(0, 0, 1)).sub(p).normalize(), g = GLIED[n], s = g.endsWith('l') ? 1 : -1, seit = this.welt2(s, 0).sub(this.p).setY(0).normalize(); N[n].visible = false;
    for (const [k, v] of [['scherbe_a', 1], ['scherbe_b', -1]]) { const K = N[k], r = this.ruheLage[k]; if (K.parent !== r.eltern) r.eltern.add(K); K.userData.fall = null; K.visible = true; N[n].getWorldPosition(K.position); N[n].getWorldQuaternion(K.quaternion); r.eltern.worldToLocal(K.position); K.quaternion.premultiply(r.eltern.getWorldQuaternion(new T.Quaternion()).invert()); K.updateMatrixWorld(true); this.abfallen(k, aus.clone().setY(0).normalize().addScaledVector(seit, v * 0.5).normalize(), 1.4 + 0.3 * v, 1.6 + 0.4 * v, 0.08, { bogen: 0.5, dreh: v, ton: 'koloss_wachs' }); }
    this.abfallen('leib_' + g, seit.clone().addScaledVector(this.vorn(), 0.5).normalize(), 1.45, 1.7, 0.3, { bogen: 0.15, flach: HOCH, ton: 'koerper_faellt' });
    this.fx.splitter?.(p.clone(), { n: 46, farbe: '#c9a52a', tempo: 5.5, dauer: 1.3, groesse: 0.12, stoff: 'stein', richtung: aus }); this.fx.blitz?.(p, GRUEN, 3.4, 0.35); this.fx.funken?.(p, GRUEN, 26, 6, 0.6); this.fx.rauch?.(p, { n: 9, farbe: '#7d7f3a', groesse: 1.2, dauer: 1.8, tempo: 1.4 }); this.wackeln(p, 9, 30);
  }
  brustBild() {
    const p = this.N.kern.getWorldPosition(V()), v = this.vorn(); this.abfallen('schild_r', this.vorn(this.blick - 0.35), 1.55, 3.4, 0.12, { bogen: 0.9, dreh: 0.6, ton: 'koloss_eisen' }); this.schildW[1] = 9;
    this.fx.funken?.(p.clone().addScaledVector(v, 0.8), '#ffb060', 26, 6, 0.6); this.fx.blitz?.(p.clone().addScaledVector(v, 0.6), BLUT, 4, 0.5); this.fx.rauch?.(p.clone().addScaledVector(v, 0.7), { n: 12, farbe: '#5a2420', groesse: 1.3, dauer: 2, richtung: v, tempo: 1.6 }); this.wackeln(p, 8, 30);
  }
  // Blut, das die Glieder nach dem letzten Bruch wieder hält: Stränge vom Gefäß zu Schultern und Hüften und weiter bis Ellbogen und Knie
  adernBauen() { const g = new T.CylinderGeometry(1, 1, 1, 7, 1, true); g.translate(0, 0.5, 0); this.adern = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: '#5c0a0f', emissive: '#7a0f12', emissiveIntensity: 0.5, roughness: 0.22 }), 60); this.adern.frustumCulled = false; this.adern.visible = false; this.szene.add(this.adern); }
  adernBild() {
    const M = this.adern, an = this.blut && !this.tot || (this.offen && this.zustand === 'hoch'); if (!M) return; M.visible = an; if (!an) return; const N = this.N, u = this.zustand === 'hoch' ? glatt(this.zt / W.hoch.zieht) : 1, k = N.kern.getWorldPosition(V()), m = new T.Matrix4(), q = new T.Quaternion(); let i = 0;
    const strang = (a, b, r) => {   // fünf Stücke je Strang: leicht geschwungen, ungleich dick, das Blut schiebt sich in Wellen hindurch
      const d = b.clone().sub(a), l = d.length(), s = V().crossVectors(d, HOCH).normalize(), k = i, pkt = j => { const v = j / 5, w = Math.sin(v * Math.PI) * l * 0.045; return a.clone().addScaledVector(d, v * u).addScaledVector(s, Math.sin(v * 7 + k * 1.7 + this.uhr * 0.8) * w).addScaledVector(HOCH, Math.cos(v * 5 + k * 2.3) * w); };
      for (let j = 0, p = pkt(0); j < 5; j++) { const n = pkt(j + 1), e = n.clone().sub(p), h = e.length(), f = r * (0.8 + 0.35 * Math.sin(j * 2.1 + k) ** 2 + 0.3 * Math.max(0, Math.sin(this.uhr * 4 - (k + j) * 0.55))); q.setFromUnitVectors(HOCH, e.divideScalar(h || 1)); M.setMatrixAt(i++, m.compose(p, q, V(f, h * 1.04, f))); p = n; }
    };
    for (const g of this.glieder) { const w = 0.05 * (1 + 0.18 * Math.sin(this.uhr * 3 + i)), a = g.o.localToWorld(V(-0.1 * g.seite, 0, 0.28)), b = g.o.localToWorld(V(0.02, -g.l1 * 0.5, 0.36)), c = g.u.localToWorld(V(0, -0.1, 0.3)); strang(k, a, w * 1.2); strang(a, b, w); strang(b, c, w * 0.9); }
    M.instanceMatrix.needsUpdate = true; M.material.emissiveIntensity = 0.55 + 0.2 * Math.sin(this.uhr * 2.4);
  }
  // Glühender Riss: einmal gezeichnet (dunkler Spalt mit Seitenrissen, darin die Glut), auf Streifen gelegt, die dem Boden folgen.
  // Er wächst über den Zeichenbereich; an einem Pfeiler ist Schluss
  rissBauen() {
    const n = this.rissN = 48, B = globalThis.HANDY ? 1024 : 2048, H = B / 8, bild = malen => { const c = document.createElement('canvas'); c.width = B; c.height = H; malen(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    let sd = 11; const zufall = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, m = B / W.riss.laenge;   // m: Bildpunkte je Meter
    const lauf = (x, y, w, l, dick) => { const P = [[x, y, dick]]; let d = 0; while (d < l) { const k = (0.18 + 0.32 * zufall()) * m; d += k; const a = w + (zufall() - 0.5) * 1.5; x += Math.cos(a) * k; y += Math.sin(a) * k; P.push([x, y, dick * (1 - 0.8 * d / l) * (0.55 + 0.9 * zufall())]); } P[P.length - 1][2] = 0.3; return P; };
    const haupt = lauf(0, H / 2, 0, B, 0.21 * m).map(([x, y, d], i) => [x, H / 2 + (y - H / 2) * 0.25 + (zufall() - 0.5) * 0.22 * m, d]), zweige = haupt.flatMap((p, i) => (i > 1 && i < haupt.length - 2 && zufall() < 0.6 ? [lauf(p[0], p[1], (zufall() < 0.5 ? -1 : 1) * (0.5 + 0.6 * zufall()), (0.4 + 0.75 * zufall()) * m, 0.08 * m)] : [])), alle = [haupt, ...zweige];
    const band = (c, P, f) => { const O = [], U = []; P.forEach(([x, y, d], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; O.push([x + nx * d * f, y + ny * d * f]); U.unshift([x - nx * d * f, y - ny * d * f]); }); c.beginPath(); [...O, ...U].forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.closePath(); c.fill(); };
    const dunkel = bild(c => { c.shadowColor = 'rgba(12,11,6,.85)'; c.shadowBlur = 0.16 * m; c.fillStyle = 'rgba(12,11,6,.9)'; for (const P of alle) band(c, P, 1); c.shadowBlur = 0; c.fillStyle = '#080805'; for (const P of alle) band(c, P, 0.92); });
    const glut = bild(c => { c.shadowColor = '#8f9a1c'; for (const [bl, f, farbe] of [[0.5, 0.3, 'rgba(150,160,30,.6)'], [0.16, 0.42, '#98a320'], [0.06, 0.15, '#ece98c']]) { c.shadowBlur = bl * m; c.fillStyle = farbe; for (const P of alle) band(c, P, f); } c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(0,0,0,${0.15 + 0.4 * zufall()})`; c.beginPath(); c.arc(zufall() * B, H / 2 + (zufall() - 0.5) * 0.7 * m, (0.03 + 0.1 * zufall()) * m, 0, 7); c.fill(); } });
    const g = this.rissForm = new T.BufferGeometry(), I = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * (n + 1) * 3 * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(3 * (n + 1) * 3 * 2), 2));
    for (let i = 0; i < n; i++) for (let b = 0; b < 3; b++) for (let q = 0; q < 2; q++) { const a = (b * (n + 1) + i) * 3 + q, d = a + 3; I.push(a, d, a + 1, a + 1, d, d + 1); } g.setIndex(I);
    const neu = (o, r) => { const k = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, ...o })); k.frustumCulled = false; k.renderOrder = r; k.visible = false; this.szene.add(k); return k; };
    this.rissDunkel = neu({ map: dunkel, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, 2); this.rissNetz = neu({ map: glut, blending: T.AdditiveBlending, fog: false, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, 3);
  }
  rissLegen() {
    const n = this.rissN, p = this.rissForm.attributes.position, uv = this.rissForm.attributes.uv, S = W.riss, breit = S.laenge / 16;
    for (let b = 0; b < 3; b++) { const q = this.risse[b]; for (let i = 0; i <= n; i++) for (let s = 0; s < 3; s++) { const k = (b * (n + 1) + i) * 3 + s; if (!q) { p.setXYZ(k, 0, -99, 0); continue; } const l = q.l * i / n, a = (s - 1) * breit, x = q.a.x + Math.sin(q.w) * l + Math.cos(q.w) * a, z = q.a.z + Math.cos(q.w) * l - Math.sin(q.w) * a; p.setXYZ(k, x, Math.max(this.boden(x, z), this.M.wasser ?? -99) + 0.035, z); uv.setXY(k, l / S.laenge, b === 1 ? 1 - s / 2 : s / 2); } }
    p.needsUpdate = uv.needsUpdate = true; this.rissSeit = 0; this.rissVorn = 0;
  }
  rissBild(dt) {
    const S = W.riss, K = this.rissNetz, D = this.rissDunkel; if (!K) return; const Z = this.zustand, t = this.zt;
    if (Z === 'riss' && t >= S.warn && t < S.warn + 0.4 && !this.rissDa && this.risse) { this.rissDa = true; this.rissLegen(); K.visible = D.visible = true; } if (Z !== 'riss' || t < S.warn) this.rissDa = false;
    if (!K.visible) return; this.rissSeit += dt; const lang = Math.max(...(this.risse || [{ l: S.laenge }]).map(q => q.l)), i = klemm(Math.floor(this.rissSeit * S.tempo / lang * this.rissN), 0, this.rissN); this.rissForm.setDrawRange(0, i * 36);
    const aus = klemm((this.rissSeit - 1) / S.glut, 0, 1); K.material.color.setScalar(1.35 * (1 - aus) ** 1.4); D.material.opacity = 0.95 * (1 - klemm((this.rissSeit - S.glut - 1.5) / 2, 0, 1)); if (D.material.opacity <= 0.01) K.visible = D.visible = false;
    if (dt > 0 && this.risse) while (this.rissVorn < i) { const j = ++this.rissVorn; if (j % 5) continue; for (const q of this.risse) { const l = q.l * j / this.rissN, p = V(q.a.x + Math.sin(q.w) * l, 0, q.a.z + Math.cos(q.w) * l); p.y = this.boden(p.x, p.z) + 0.15; this.fx.splitter?.(p, { n: 9, farbe: STEIN, tempo: 4.2, dauer: 0.9, groesse: 0.1, stoff: 'stein' }); this.fx.funken?.(p, GRUEN, 7, 4.5, 0.45); if (j % 10 === 0) this.fx.rauch?.(p, { n: 2, farbe: '#6d6f45', groesse: 0.9, dauer: 1.3, tempo: 1.6 }); } }
  }
  // Fliegen: ein Teil kreist immer um den Kopf, der Rest fliegt mit dem Schwarm
  fliegenBauen() {
    const n = this.fliegenN = globalThis.HANDY ? 90 : 170, g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0.5, -0.5, 0.18, -0.3, 0, -0.05, -0.35, 0, 0, 0.5, 0, -0.05, -0.35, 0.5, 0.18, -0.3]), 3));
    this.fliegen = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: '#0d0e08', side: T.DoubleSide }), n); this.fliegen.frustumCulled = false; this.fliegen.instanceMatrix.setUsage(T.DynamicDrawUsage); this.szene.add(this.fliegen); this.fliegenF = Array.from({ length: n }, () => [0.7 + Math.random() * 1.6, Math.random() * 6.28, 1.1 + Math.random() * 2.2, Math.random() * 6.28, 0.35 + Math.random() * 0.75, Math.random() * 6.28, 0.05 + Math.random() * 0.035]);
  }
  fliegenBild(dt) {
    const F = this.fliegen; if (!F) return; F.visible = !this.tot || this.zt < 5; if (!F.visible) return; const k = this.N.kopf.localToWorld(V(0, 0.75, 0.1)), s = this.schwarm_, u = this.uhr, m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = V(); if (s) (this.fliegenP ||= s.p.clone()).lerp(s.p, Math.min(1, dt * 9)); this.fliegenWo = klemm(this.fliegenWo + (s ? dt * 3 : -dt * 0.7), 0, 1); const weit = this.tot ? 1 + this.zt * 1.6 : 1, wo = glatt(this.fliegenWo); if (!s && this.fliegenWo <= 0) this.fliegenP = null;
    this.fliegenF.forEach((f, i) => {
      const w = u * f[0] * 1.7 + f[1], im = this.fliegenP && i % 3 ? wo : 0, r = (im > 0.5 ? 0.9 : 1.15) * f[4] * weit; p.copy(k); if (im) p.lerp(this.fliegenP, im);
      p.x += Math.sin(w) * r + Math.sin(u * 7.3 + f[3]) * 0.09; p.y += Math.sin(u * f[2] + f[3]) * 0.55 * r + Math.sin(u * 9.1 + f[5]) * 0.07; p.z += Math.cos(w * 0.93 + f[5]) * r + Math.cos(u * 6.1 + f[1]) * 0.09; e.set(Math.sin(u * 5 + f[1]) * 0.5, w + 1.57, Math.sin(u * 31 + f[3]) * 0.7); F.setMatrixAt(i, m.compose(p, q.setFromEuler(e), V(f[6], f[6], f[6]).multiplyScalar(im > 0.5 ? 1.35 : 1)));
    }); F.instanceMatrix.needsUpdate = true;
    if (s && dt > 0 && Math.random() < dt * 7) this.fx.rauch?.(this.fliegenP.clone().add(V((Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 1.2)), { n: 1, farbe: '#2b2d16', groesse: 0.9, dauer: 0.8, tempo: 0.3 });
  }

  // Staub, Splitter und Töne an festen Stellen der Bewegung (läuft bei jedem Spieler selbst)
  aufschlag(dt) {
    const Z = this.zustand, t = this.zt, vor = this.ztVor?.[0] === Z ? this.ztVor[1] : -1, bei = s => vor < s && t >= s && t - s < 0.3; this.ztVor = [Z, t]; if (!(dt > 0)) return; const o = { p: this.p }, N = this.N;
    const stein = (p, n = 24, tempo = 5) => { this.fx.splitter?.(p.clone().setY(p.y + 0.15), { n, farbe: STEIN, tempo, dauer: 1.2, groesse: 0.13, stoff: 'stein' }); this.staub(p, 10, 1.9); }, hand = (s = this.seite) => { const q = N[s > 0 ? 'hand_l' : 'hand_r'].localToWorld(V(0, -1.35, 0)); return q.setY(this.boden(q.x, q.z)); };
    if (Z === 'steigt') { if (bei(1.2)) { this.staub(this.p, 14, 2.4); this.ton2('koloss_aechzen', { ...o, pegel: 1.1 }); } if (t < 3 && Math.random() < dt * 14) { const q = this.welt2((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3).setY(this.p.y + 1 + Math.random() * 3); this.fx.rauch?.(q, { n: 1, farbe: '#9a8f78', groesse: 0.9, dauer: 1.3, tempo: 0.5 }); } if (bei(3.4)) this.ton2('koloss_schrei', { ...o, pegel: 1.4 }); if (bei(W.steigt.schlag)) { for (const s of [1, -1]) stein(hand(s), 30, 6); this.ton2('koloss_schlag', { ...o, pegel: 1.4 }); this.wackeln(this.p, 12, 34); } }
    else if (Z === 'riss') { if (bei(W.riss.warn)) { stein(this.welt2(0, W.riss.vor), 40, 7); this.ton2('koloss_riss', { p: this.welt2(0, 6), pegel: 1.5 }); this.wackeln(this.p, 12, 34); } if (bei(3.3) || bei(4.2)) this.ton2('koloss_aechzen', { ...o, pegel: 0.6 }); if (bei(W.riss.los - 0.1)) { for (const s of this.arme) stein(hand(s), 14, 3.5); this.ton2('brecher_stein', { ...o, pegel: 0.8 }); } }
    else if (Z === 'pranke') { if (bei(W.pranke.warn - 0.22)) this.ton2('koloss_schwung', { ...o, pegel: 1 }); if (bei(W.pranke.warn) && this.ziel_) { stein(this.ziel_, 38, 6.5); this.ton2('koloss_schlag', { p: this.ziel_, pegel: 1.4 }); this.wackeln(this.ziel_, 10, 28); } }
    else if (Z === 'haken') { if ((bei(1.0) || bei(1.95)) && this.ziel_) { this.staub(this.ziel_, 4, 1); this.ton2('koloss_aechzen', { ...o, pegel: 0.7 }); } if (bei(2.55) && this.ziel_) { stein(this.ziel_, 26, 5); this.ton2('brecher_stein', { p: this.ziel_, pegel: 0.9 }); } }
    else if (Z === 'fegen' || Z === 'schleudern') { const S = W[Z]; if (bei(S.warn - 0.1)) this.ton2('koloss_schwung', { ...o, pegel: 1.4, tief: 2 }); if (t > S.warn && t < S.warn + S.schwung) { const q = hand(Z === 'schleudern' ? (this.lahm('arm_l') ? 1 : -1) : this.seite); if (Math.random() < dt * 45) { this.fx.splitter?.(q.clone().setY(q.y + 0.2), { n: 7, farbe: STEIN, tempo: 6, dauer: 0.9, groesse: 0.11, stoff: 'stein' }); this.staub(q, 3, 1.5); } } if (bei(S.warn + 0.1)) this.wackeln(this.p, 6, 20); if (Z === 'schleudern' && bei(2.44)) { this.staub(this.p, 14, 2.2); this.ton2('koloss_schlag', { ...o, pegel: 1.1 }); this.wackeln(this.p, 9, 28); } }
    else if (Z === 'stampf') { if (bei(W.stampf.warn)) { const q = this.stampfOrt(); stein(q, 34, 6); this.ton2('koloss_schlag', { p: q, pegel: 1.4 }); this.ton2('erdstoss', { p: q, pegel: 0.9, tief: 5 }); this.wackeln(q, 12, 28); } }
    else if (Z === 'wurf') { const S = W.wurf; if (bei(0.7)) { stein(hand(), 26, 4); this.wackeln(this.p, 4); } if (bei(S.warn - 0.1)) this.ton2('koloss_schwung', { ...o, pegel: 1 }); if (bei(S.warn + S.flug) && this.ziel_) { stein(this.ziel_, 46, 7); this.ton2('einschlag_stein', { p: this.ziel_, pegel: 1.4, tief: 4 }); this.ton2('brecher_stein', { p: this.ziel_, pegel: 1 }); this.wackeln(this.ziel_, 9); } }
    else if (Z === 'schwarm') { if (bei(W.schwarm.warn)) { const q = N.kopf.localToWorld(V(0, 0.6, 0.5)); this.fx.rauch?.(q, { n: 12, farbe: '#33351a', groesse: 1, dauer: 1.2, richtung: this.vorn(), tempo: 3 }); } }
    else if (Z === 'bruch') { if (bei(0.78)) { this.staub(this.p, 12, 2); this.ton2('koloss_schlag', { ...o, pegel: 0.9 }); this.wackeln(this.p, 7, 26); } }
    else if (Z === 'zusammen') { if (bei(1.14)) { stein(this.p, 30); this.staub(this.p, 18, 2.6); this.ton2('koloss_schlag', { ...o, pegel: 1.5 }); this.wackeln(this.p, 13, 34); } }
    else if (Z === 'hoch') { if (bei(0.3)) this.ton2('koloss_aechzen', { ...o, pegel: 1.2 }); if (bei(2.25)) { const q = N.kern.getWorldPosition(V()); this.fx.blitz?.(q, BLUT, 4.5, 0.5); this.fx.ring?.(this.p.clone().setY(this.p.y + 0.12), BLUT, 9, 0.7); this.wackeln(this.p, 9, 30); } }
    else if (Z === 'tot') { if (bei(0.1)) { const q = N.kern.getWorldPosition(V()); this.fx.splitter?.(q, { n: 50, farbe: '#7a1218', tempo: 6, dauer: 1.3, groesse: 0.08, stoff: 'glut' }); this.fx.blitz?.(q, BLUT, 5, 0.5); } if (bei(1.74)) { stein(this.p, 26); this.ton2('koloss_schlag', { ...o, pegel: 1.2 }); this.wackeln(this.p, 10, 34); } if (bei(3.09)) { const q = this.welt2(0, 2); stein(q, 44, 6); this.staub(q, 24, 3); this.wackeln(q, 15, 40); } }
  }
  // Ton, den jeder selbst aus der Bewegung auslöst (reist nicht im Stand)
  ton2(n, o) { const e = this.ev; this.ev = []; const N = this.netz; this.netz = null; this.ton(n, o); this.netz = N; this.ev = e; }
  zieleNachfuehren() {
    const N = this.N, z = this.ziel, ruht = this.zustand === 'ruht'; for (const q of this.alle) q.zu = ruht; z.kern.zu ||= !this.offen; z.schwarm.zu ||= !this.schwarm_;
    z.leib.p.copy(this.p); N.koerper.localToWorld(z.leib.rumpf.set(0, 0.2, 0)); N.brust.localToWorld(z.leib.kopf.set(0, 1.5, 0));
    const stelle = (q, k, vor) => { k.localToWorld(q.rumpf.set(0, 0, vor)); q.kopf.copy(q.rumpf); const y = this.boden(q.rumpf.x, q.rumpf.z); if (q.rumpf.y - y < W.reicht) { q.p.set(q.rumpf.x, y, q.rumpf.z); } else q.p.copy(q.rumpf); };
    for (const n of SIEGEL) stelle(z[n], N[n], 0.05); stelle(z.kern, N.kern, 0.2); if (this.schwarm_) { const q = z.schwarm; q.rumpf.copy(this.schwarm_.p); q.kopf.copy(q.rumpf); q.p.copy(q.rumpf); q.p.y -= 1.1; }
  }
  zeichnen(dt) {
    this.aufschlag(dt); const Z = this.zustand, t = this.zt, w = this.warn, K = w.kreis; K.an = false; let glut = 0;
    const kreis = (p, r, u) => { K.an = u >= 0 && u < 1.1; K.p.copy(p); K.r = r; K.u = klemm(u, 0, 1); glut = K.u; };
    if (Z === 'steigt' && t > 2.6) kreis(this.welt2(0, 2.4), W.steigt.r, (t - 2.6) / (W.steigt.schlag - 2.6)); else if (Z === 'pranke' && this.ziel_) kreis(this.ziel_, W.pranke.r, t / W.pranke.warn); else if (Z === 'fegen') kreis(this.welt2(0, W.fegen.mitte), W.fegen.r, t / (W.fegen.warn + 0.12)); else if (Z === 'schleudern') kreis(this.p, W.schleudern.r, t / (W.schleudern.warn + 0.12)); else if (Z === 'stampf') kreis(this.stampfOrt(), W.stampf.r, t / W.stampf.warn); else if (Z === 'wurf' && this.ziel_ && t > 0.5 && !this.wand) kreis(this.ziel_, W.wurf.r, (t - 0.5) / (W.wurf.warn + W.wurf.flug - 0.5));
    const R0 = w.ring; R0.an = Z === 'stampf' && !!this.ring && t >= W.stampf.warn; if (R0.an) { R0.r = W.stampf.von + (t - W.stampf.warn) * W.stampf.tempo; R0.p.copy(this.ring.mitte); R0.kraft = 1.3 * (1 - glatt((R0.r - W.stampf.bis + 3) / 3)); }
    w.bahn.forEach((B, i) => { const q = this.risse?.[i]; B.an = Z === 'riss' && !!q && t > 0.3 && t < W.riss.warn + 0.12; if (B.an) { B.p.copy(q.a); B.blick = q.w; B.laenge = q.l; B.u = glut = klemm((t - 0.3) / (W.riss.warn - 0.3), 0, 1); } });
    // Leuchten: das Blut pocht im Gefäß, die Siegel glimmen und werden heller, je näher sie dem Bruch sind. Kein schnelles Flackern
    const puls = 0.84 + 0.16 * Math.sin(this.uhr * 2.0), soll = this.tot ? Math.max(0.02, 0.8 - t * 0.9) : Z === 'ruht' ? 0.35 * puls : (this.offen ? 1.7 : 0.7) * puls + 0.7 * glut + this.ziel.kern.leuchten * 0.9; this.hell = (this.hell ?? soll) + (soll - (this.hell ?? soll)) * Math.min(1, dt * 9); this.setzGlanz('kern', this.hell);
    if (this.wachs) for (const n of SIEGEL) { const q = this.ziel[n]; this.wachs[n].emissiveIntensity = Z === 'ruht' ? 0.06 : 0.16 + 0.35 * (1 - q.wert / q.voll) * puls + q.leuchten * 0.8; }
    this.leisteZeichnen(dt);
  }
}
