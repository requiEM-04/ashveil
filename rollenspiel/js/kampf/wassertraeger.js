// Der Wasserträger (Insel 14, das Hospiz): aufgedunsener, gebeugter Riese, fünf Meter, der den Hof mit faulem Wasser versorgt.
// Auf dem Rücken drei Ziegenschläuche: jeder ist eine Schwachstelle. Platzt einer, taumelt er, und wo er steht, bleibt eine faule Lache,
// die jedem schadet, der darin steht, auch ihm. Seine Waffe ist der Brunneneimer am Seil: weit nach vorn geschleudert oder im Kreis geschwungen
// (dicht bei ihm ist man dabei sicher). Wirft er sich auf den Bauch, liegen die Schläuche tief genug für jede Klinge. Unter der halben Kraft
// reißt ihm der Bauch auf (kern). Hat er einen Schlauch verloren, geht er an ein Becken und trinkt; wer ihn dabei hart genug trifft, verdirbt es ihm.
// Gerüst, Netz und Gang: riese.js. Der Körper ist ein Netz mit Gelenken, die Teile auf dem Rücken sind starr.
// marker.boss: { art, p, blick, mitte: [x, z], radius (Hof), wach, saeulen: [[x, z, r], …], becken: [[x, y, z, r], …] (Wasser zum Trinken, darf fehlen) }
// Zustände: ruht → steigt → gehen ↔ hieb | kreisel | strahl | platsch | regen | holen → trinken; taumeln, bricht; tot
import * as T from 'drei';
import { R, OHNE_GEGNER } from '../physik.js?v=n0.122';
import { Riese, V, r2, wd, klemm, glatt } from './riese.js?v=n0.122';
import { RiesenPose, kurvenFuellen, feder } from './riesenpose.js?v=n0.122';
import { Wasser, wasserSorte } from './wasser.js?v=n0.122';

export const W = {
  titel: 'Der Wasserträger', ruht: 'beugt sich wieder über seinen Eimer', leben: 1800, mehrSpieler: 0.6, zweite: 0.45, xp: 500, gross: 1.15, trab: 9,
  schlauch: 250, schlauchTeil: 0.05, leib: 0.5, kern: 1.2, kernTief: 1.5, gift: 0.75, kugel: 1.25, zauber: 1.3, brand: 0.9,
  reicht: 3.0, gehen: 1.75, leichter: 0.14, drehen: 1.15, nah: 3.0, trittTon: 'wtraeger_tritt', trittTief: 0,
  steigt: { dauer: 3.8, schrei: 2.0 },
  hieb: { min: 2.8, weite: 8.6, warn: 1.2, ziel: 0.55, r: 1.9, schaden: 21, wucht: 2.4, dauer: 2.7, pause: 4, lache: [1.5, 6] },
  kreisel: { weite: 6.2, warn: 1.55, schwung: 1.15, innen: 2.7, aussen: 6.0, schaden: 23, wucht: 2.8, dauer: 3.7, pause: 8 },
  strahl: { min: 3.2, weite: 13, warn: 1.55, dauer: 4.3, laeuft: 1.75, bogen: 0.36, laenge: 12.5, breite: 0.75, schaden: 5, takt: 0.26, wucht: 0.5, pause: 11, lache: [1.7, 7] },
  platsch: { weite: 5.6, warn: 1.25, vor: 1.5, ort: 1.7, r: 2.9, schaden: 28, wucht: 2.8, welle: 9, tempo: 9, von: 2.2, bis: 11.5, breite: 1.0, liegt: 2.9, dauer: 4.3, pause: 12 },
  regen: { min: 5, warn: 1.3, dauer: 3.2, fall: 0.85, takt: 0.26, r: 1.5, schaden: 14, wucht: 1.2, tropfen: 4, pause: 14, lache: [1.2, 4.5] },
  trinken: { ab: 0.8, dauer: 5.4, von: 1.0, bis: 4.6, heilt: 0.028, stoert: 75, pause: 24, mal: 3, weg: 7 },
  taumeln: 2.9, bricht: { dauer: 3.6, auf: 1.35 }, platzen: { r: 2.6, schaden: 9, lache: [3.0, 13] }, lache: { schaden: 4, takt: 0.5, ihm: 15 },
};
const ZUSTAND = ['ruht', 'steigt', 'gehen', 'hieb', 'kreisel', 'strahl', 'platsch', 'regen', 'holen', 'trinken', 'taumeln', 'bricht', 'tot'];
const SCHLAEUCHE = ['schlauch_l', 'schlauch_r', 'schlauch_h'], TIEFE = { schlauch_l: 0.78, schlauch_r: 0.73, schlauch_h: 0.85 };
const zw = (a, b) => a + (b - a) * Math.random();
const BRUEHE = { tief: '#0d0e04', mitte: '#3f3f16', gischt: '#a39c70', himmelTag: '#5f6054', licht: '#efeccb', kalt: '#a39a4a' };   // faules Wasser, Farben für wasser.js
const FAUL = '#6f7a22', GISCHT = '#9aa04a', STEIN = '#8f8878', DUNST = '#8f8a58';

// ---------- Kurven ----------
// Zusätzliche Kanäle: bn bg br Nicken, Drehen, Rollen der Brust über dem Becken; kn kg Nicken und Drehen des Kopfs; ki Kiefer offen 0…1;
// bs Bauch gebläht; fz Füße zurück (m, beim Knien und Liegen), fh Fußspitze nach unten; sw Schwenk des Strahls −1…1
const STAND = { x: 0, h: 1.9, z: 0, n: 0.06, r: 0, g: 0, bn: 0.34, bg: 0, br: 0, lf: 1, lx: 1.25, ly: 1.95, lz: 0.95, rf: 1, rx: -1.35, ry: 1.95, rz: 0.55, kn: -0.22, kg: 0, ki: 0.12, bs: 0, fz: 0, fh: 0, sw: 0 };
const L = (x, y, z) => ({ lx: x, ly: y, lz: z }), R_ = (x, y, z) => ({ rx: -x, ry: y, rz: z }), beide = (x, y, z) => ({ ...L(x, y, z), ...R_(x, y, z) });
const HOCKE = { h: 1.2, z: -0.25, n: 0.3, bn: 0.6, kn: 0.25, ki: 0.3, ...beide(0.52, 1.35, 1.35) }, KNIET = { h: 1.08, fz: 0.85, fh: 1.1, n: 0.16 };
export const KURVEN = kurvenFuellen({
  ruht: [[0, HOCKE]],
  steigt: [[0, HOCKE], [0.5, { h: 1.15, bn: 0.66 }], [1.2, { h: 1.6, n: 0.16, bn: 0.3, kn: -0.1, z: 0, ...beide(1.0, 1.5, 1.2) }], [1.95, { h: 1.98, n: -0.06, bn: -0.04, kn: -0.5, ki: 0.9, ...L(1.7, 2.7, 0.5), ...R_(1.6, 2.3, 0.4) }, 'aus'], [2.9, { bn: -0.08, ki: 1 }], [W.steigt.dauer, { ...STAND }]],
  gehen: [[0, {}]],
  hieb: [[0, {}], [0.35, { bg: -0.32, ...R_(1.7, 2.5, 0.1) }], [0.8, { h: 1.98, n: -0.02, bn: 0.06, bg: -0.5, ...R_(1.15, 4.75, 0.15), ...L(1.2, 2.5, 1.0) }], [1.0, { bn: 0.02, bg: -0.52 }], [W.hieb.warn, { h: 1.72, n: 0.16, bn: 0.62, bg: 0.28, z: 0.15, ...R_(0.7, 2.6, 2.05) }, 'in'], [1.45, { bn: 0.66 }], [1.75, { h: 1.8, ...R_(0.8, 2.2, 1.6) }], [2.15, { bn: 0.3, bg: -0.25, ...R_(1.4, 2.6, 0.9) }], [W.hieb.dauer, { ...STAND }]],
  kreisel: [[0, {}], [0.55, { h: 1.85, bg: -0.3, ...R_(1.6, 2.7, 0.5) }], [1.0, { h: 1.98, n: -0.02, bn: 0.06, bg: -0.1, kn: -0.35, ...R_(0.55, 5.0, 0.55), ...L(1.75, 2.8, 0.4) }], [W.kreisel.warn, { h: 1.9, bn: 0.12 }], [W.kreisel.warn + W.kreisel.schwung, { h: 1.86, bn: 0.18 }], [3.1, { bg: 0.15, bn: 0.4, ...R_(1.3, 2.8, 1.1) }], [W.kreisel.dauer, { ...STAND }]],
  strahl: [[0, {}], [0.55, { h: 1.8, bn: 0.5, kn: 0.15, ...L(0.85, 2.0, 1.35), ...R_(0.95, 2.0, 1.25) }], [0.95, { h: 1.72, bs: 0.6 }], [1.3, { h: 1.96, n: -0.1, bn: -0.1, kn: -0.35, ki: 0.35, bs: 1, sw: -1 }], [W.strahl.warn, { h: 1.78, n: 0.1, bn: 0.5, kn: -0.18, ki: 1, bs: 0.7, z: 0.1 }, 'in'], [W.strahl.warn + W.strahl.laeuft, { bs: -0.5, sw: 1 }, 'lin'], [3.55, { h: 1.66, bn: 0.66, kn: 0.2, ki: 0.6, bs: -0.4, sw: 0 }], [W.strahl.dauer, { ...STAND }]],
  platsch: [[0, {}], [0.45, { h: 1.42, n: 0.12, bn: 0.4, ...L(1.6, 2.1, 0.5), ...R_(1.6, 2.1, 0.5) }], [0.95, { h: 2.0, n: -0.08, bn: -0.05, kn: -0.4, ki: 0.6, ...beide(1.9, 3.9, 0.6) }, 'aus'], [W.platsch.warn, { h: 0.7, n: 1.28, bn: 0.12, kn: -0.7, z: 0.35, fz: 1.35, fh: 1.35, ki: 1, bs: -0.6, ...beide(1.55, 0.5, 2.5) }, 'in'], [1.6, { bs: 0.4, h: 0.76 }], [2.2, { bs: 0, h: 0.7, bn: 0.16, ki: 0.5 }], [W.platsch.liegt, { h: 0.74, bn: 0.05 }], [3.5, { h: 1.2, n: 0.62, bn: 0.4, z: 0.15, fz: 0.7, fh: 0.7, kn: -0.2, ...beide(1.05, 0.5, 1.75) }], [W.platsch.dauer, { ...STAND }]],
  regen: [[0, {}], [0.6, { h: 1.98, bn: 0.0, n: -0.04, ...beide(1.7, 3.0, 0.7) }], [W.regen.warn, { h: 1.5, n: 0.3, bn: 0.86, kn: 0.2, ...beide(1.0, 1.35, 1.75) }, 'in'], [1.75, { h: 1.58, bn: 0.8 }], [2.2, { h: 1.52, bn: 0.86 }], [W.regen.dauer, { ...STAND }]],
  holen: [[0, {}]],
  trinken: [[0, {}], [W.trinken.von, { ...KNIET, bn: 0.86, kn: 0.55, ki: 0.6, z: 0.1, ...beide(0.75, 0.62, 1.7) }], [W.trinken.bis, { bs: 0.8 }], [W.trinken.dauer, { ...STAND }]],
  taumeln: [[0, {}], [0.22, { h: 1.78, n: -0.16, bn: -0.05, kn: -0.6, ki: 1, x: -0.15, ...beide(1.8, 3.0, 0.9) }, 'aus'], [0.75, { h: 1.2, n: 0.3, bn: 0.55, br: 0.1, x: 0, fz: 0.3, kn: 0.1, ...L(1.1, 0.55, 1.7), ...R_(1.3, 1.2, 1.0) }], [1.5, { h: 1.26, br: 0.05 }], [2.1, { h: 1.2, br: 0.1 }], [W.taumeln, { ...STAND }]],
  bricht: [[0, {}], [0.5, { h: 1.45, n: 0.15, bn: 0.7, kn: 0.3, bs: 0.8, ...beide(0.95, 1.7, 1.3) }], [1.1, { h: 1.4, bs: 1.3 }], [W.bricht.auf, { h: 1.98, n: -0.1, bn: -0.12, kn: -0.55, ki: 1, bs: 0.5, ...beide(2.0, 3.5, 0.5) }, 'aus'], [2.5, { bn: -0.14 }], [W.bricht.dauer, { ...STAND }]],
  tot: [[0, {}], [0.35, { h: 1.95, n: -0.1, bn: -0.1, kn: -0.5, ki: 1, bs: 1.4, ...beide(1.0, 2.0, 1.2) }, 'aus'], [0.8, { bs: 1.6 }], [1.0, { bs: -0.6 }, 'in'], [1.7, { ...KNIET, bn: 0.3, kn: 0.2, bs: -1.2, ...beide(1.35, 0.9, 1.0) }, 'in'], [2.3, { bn: 0.42 }], [2.9, { h: 0.62, n: 1.34, bn: 0.12, kn: -0.35, z: 0.8, fz: 1.0, fh: 1.35, bs: -1.4, ...beide(1.75, 0.45, 2.2) }, 'in'], [3.2, { h: 0.66 }], [3.5, { h: 0.6 }], [9, {}]],
}, STAND);
const AUFPRALL = { hieb: [[W.hieb.warn, 0.8, 0.5, 0.03]], platsch: [[W.platsch.warn, 1.0, 0.1, 0.05]], taumeln: [[0.72, 1.4, 0.3, 0.03]], bricht: [[W.bricht.auf, -0.6, -0.3, 0.04]], tot: [[1.68, 1.6, 0.3, 0.05], [2.88, 1.2, 0.1, 0.05]] };

const ART = {
  W, zustaende: ZUSTAND, teile: { leib: 1.2, kern: 0.7, schlauch_l: 0.75, schlauch_r: 0.75, schlauch_h: 0.85 }, vorsatz: 'wt_', modell: new URL('../../../modelle/figuren56/wassertraeger.glb', import.meta.url).href,
  glanz: {}, huelle: /zeug/, lose: ['schalen'], punkte: 'Schläuche <q data-t="schlauch_l"></q><q data-t="schlauch_h"></q><q data-t="schlauch_r"></q>',
};
// Vorderseite des Bauchs, vom Bauchknoten aus: Tiefe z an der Stelle x, y
const bauchTiefe = (x, y) => { const q = 1 - (x / 0.62) ** 2 - ((y + 0.08) / (y > -0.08 ? 0.68 : 0.7)) ** 2; return q > 0 ? 0.02 + 0.68 * Math.sqrt(q) : null; };
const X = V(1, 0, 0), HOCH = V(0, 1, 0), UNTEN = V(0, -1, 0);
const FINGER = V(0, 0, -1).applyEuler(new T.Euler(0, -0.28, 0)).applyAxisAngle(V(0, 0, 1), -0.99).applyAxisAngle(HOCH, -0.21);   // Achse, um die sich die Finger der linken Hand schließen

export class Wassertraeger extends Riese {
  constructor(o) {
    const M = o.marker, m = M.mitte ||= [M.p[0], M.p[2]], r = M.radius ||= 14; M.feld ||= { x0: m[0] - r, x1: m[0] + r, z0: m[1] - r, z1: m[1] + r };
    super(o, ART);
    this.haltung = new RiesenPose({ stand: STAND, kurven: KURVEN, aufprall: AUFPRALL, hart: ['taumeln', 'tot', 'bricht'], atem: { ruht: [1.1, 0.03], gehen: [1.7, 0.03], platsch: [3, 0.02], taumeln: [3.4, 0.03], trinken: [3.6, 0.035], tot: [1, 0] },
      zittern: (Z, t) => (Z === 'strahl' ? (t > 0.8 && t < W.strahl.warn + W.strahl.laeuft ? 0.7 : 0) : Z === 'taumeln' ? Math.max(0, 1.2 - t) : Z === 'bricht' ? (t < 1.3 ? 1 : 0.3) : Z === 'tot' ? (t < 1 ? 1.2 : 0) : 0) });
  }
  async laden(loader) {
    await super.laden(loader); const N = this.N; N.tuch_v.position.set(0, -0.2, 0.74);   // der Schurz hängt vorn am Seilgurt, vor den Schenkeln
    N.schlauch_l_leer.position.z = N.schlauch_r_leer.position.z = -0.7; N.schlauch_h_leer.position.z = -0.89;   // leere Häute fallen gegen das Gestell zurück
    // Netze mit Gelenken nicht nach ihrer Ruhelage aussortieren. Haut und Schläuche leuchten bei Treffern je für sich
    this.obj.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; if (o.isMesh && /haut/.test(o.material.name)) { this.haut = o.material; } });
    this.haut.side = T.DoubleSide; this.haut.emissive.set('#ffffff'); this.haut.emissiveIntensity = 0;
    this.balg = {}; for (const n of SCHLAEUCHE) N[n].traverse(o => { if (o.isMesh) { const m = o.material = this.balg[n] || o.material.clone(); m.emissive = new T.Color(FAUL); m.emissiveMap = m.map; m.emissiveIntensity = 0.05; this.balg[n] = m; } }); return this;
  }
  gliederBauen() {
    const G = (n, fuss, o) => this.glied({ n, fuss, ...o });
    return [G('bein_l', 'fuss_l', { heim: [0.6, 0.05], sohle: 0.22, pol: [0.4, -0.5, 1], vorn: false }), G('bein_r', 'fuss_r', { heim: [-0.6, 0.05], sohle: 0.22, pol: [-0.4, -0.5, 1], vorn: false }),
      G('arm_l', 'hand_l', { heim: [1.25, 0.9], sohle: 1.9, pol: [0.8, -0.35, -0.6], vorn: true, hand: 'l' }), G('arm_r', 'hand_r', { heim: [-1.25, 0.9], sohle: 1.9, pol: [-0.8, -0.35, -0.6], vorn: true, hand: 'r' })];
  }
  colliderBauen() {
    const N = this.N, wach = () => this.zustand !== 'ruht', F = (z, k, r, a, b, wenn) => this.form(z, k, r, a, b, wenn ? () => wach() && wenn() : wach), p = n => N[n].position.toArray();
    F('leib', N.koerper, 0.5, [0, 0.1, 0.1], null); F('leib', N.koerper, 0.56, [0, 0.2, 0.32], null, () => !this.phase2); F('kern', N.koerper, 0.6, [0, 0.2, 0.34], null, () => this.phase2); F('leib', N.brust, 0.42, [-0.16, 0.8, 0.05], [0.16, 1.2, 0.05]); F('leib', N.kopf, 0.36, [0, 0.35, 0.05]);
    for (const s of ['l', 'r']) { F('leib', N['arm_' + s + '_o'], 0.2, [0, 0, 0], p('arm_' + s + '_u')); F('leib', N['arm_' + s + '_u'], 0.19, [0, 0, 0], p('hand_' + s)); F('leib', N['bein_' + s + '_o'], 0.27, [0, 0, 0], p('bein_' + s + '_u')); F('leib', N['bein_' + s + '_u'], 0.24, [0, 0, 0], p('fuss_' + s)); }
    for (const [n, r, a, b] of [['schlauch_l', 0.4, -0.45, -0.85], ['schlauch_r', 0.42, -0.42, -0.8], ['schlauch_h', 0.55, -0.45, -0.95]]) F(n, N[n], r, [0, a, 0], [0, b, 0]);
  }
  warnBauen() {
    this.seilBauen(); this.lachenBauen(); this.brueheBauen(); this.wundeBauen(); const Z = this.fx.zeichen;
    this.warn = { kreis: Z.neu({ art: 'warn', r: 2 }), innen: Z.neu({ art: 'welle', farbe: '#c9a96a' }), ring: Z.neu({ art: 'welle', farbe: '#a8b04a' }), bahn: Z.neu({ art: 'bahn', breite: W.strahl.breite * 2 + 0.5 }), tropfen: Array.from({ length: 8 }, () => Z.neu({ art: 'warn', r: W.regen.r })) };
  }
  neu() {
    Object.assign(this, { ziel_: null, ring: null, getroffen: null, strahlW: null, strahlT: 0, regenO: [], lachen: [], lacheT: 0, becken_: null, getrunken: 0, gestoert: 0, vGeh: 0, krampfBis: 0, klarBis: 0, eimer: null, sanft: 0 });
    this.T = { hieb: 1.2, kreisel: 4, strahl: 3, platsch: 5, regen: 6, trinken: 10 }; this.weg = {}; this.bauchF = [[0, 0], [0, 0]]; this.hVor = null;
    for (const n of SCHLAEUCHE) { this.ziel[n].wert = this.ziel[n].voll = W.schlauch; this.N[n].visible = true; this.N[n + '_leer'].visible = false; } for (const n of ['leib', 'kern']) this.ziel[n].wert = this.ziel[n].voll = 1;
    if (this.haut) this.haut.emissiveIntensity = 0; if (this.wunde) this.wunde.visible = false; for (const q of this.lachenBild || []) q.m.visible = false;
  }
  get heil() { return SCHLAEUCHE.filter(n => !this.ziel[n].tot).length; }
  get offen() { return this.phase2 && !this.tot; }
  get unverwundbar() { return (this.zustand === 'steigt' && this.zt < 1.2) || (this.zustand === 'bricht' && this.zt < W.bricht.auf); }
  get tief() { return this.p && Object.values(this.ziel).some(z => !z.tot && !z.zu && z.name !== 'leib' && z.p.y < z.rumpf.y - 0.1); }

  // ---------- Ablauf ----------
  erwachen() {
    if (this.zustand !== 'ruht' || this.tot || this.gast) return;
    this.kampf = true; this.setze('steigt'); this.p.copy(this.start); this.p.y = this.boden(this.p.x, this.p.z); this.blick = this.startBlick; this.ton('wtraeger_gurgeln', { pegel: 1.1 }); this.melden(W.titel, 'Aus seinen Schläuchen läuft faules Wasser');
  }
  schieben(vor) { const m = this.M.mitte, x = this.p.x + vor.x - m[0], z = this.p.z + vor.z - m[1], l = Math.hypot(x, z), g = this.M.radius - 3.2, k = l > g ? g / l : 1; this.p.x = m[0] + x * k; this.p.z = m[1] + z * k; this.p.y = this.boden(this.p.x, this.p.z); }
  naechstesBecken() { return (this.M.becken || []).map(b => ({ b, d: Math.hypot(b[0] - this.p.x, b[2] - this.p.z) })).sort((a, b) => a.d - b.d)[0]?.b || null; }
  denken(dt, { lebend, ziel, d, winkel }) {
    const t = this.zt, ohne = 3 - this.heil, wild = 1 + 0.1 * ohne + (this.phase2 ? 0.18 : 0), f = dt * wild * (1 + 0.1 * (this.spieler - 1)); for (const k in this.T) this.T[k] -= f;
    const w = Math.abs(winkel), los = (n, ton) => { this.T[n] = W[n].pause; this.setze(n); this.getroffen = null; if (ton) this.ton(...ton); }; this.lachenRechnen(dt, lebend); if (this.tot) return; if (this.zustand !== 'gehen' && this.zustand !== 'holen') this.vGeh = 0;
    const tempo = W.gehen * (1 + W.leichter * ohne) * (this.phase2 ? 1.12 : 1) * (this.langsamBis > this.uhr ? 0.6 : 1), geh = v => { this.vGeh += (v - this.vGeh) * Math.min(1, dt * 2.6); if (Math.abs(this.vGeh) > 0.02) this.schieben(this.vorn().multiplyScalar(this.vGeh * dt)); };
    switch (this.zustand) {
      case 'steigt': if (t > 1) this.drehen(dt, this.zu(ziel.fuss)); if (t > W.steigt.dauer) this.setze('gehen'); break;
      case 'gehen': {
        const F = this.T; this.drehen(dt, this.zu(ziel.fuss));
        if (F.trinken < 0 && ohne > 0 && this.getrunken < W.trinken.mal && this.leben < this.lebenMax * W.trinken.ab) { this.T.trinken = W.trinken.pause; this.getrunken++; this.becken_ = this.naechstesBecken(); if (this.becken_) { this.setze('holen'); this.melden('Er will trinken', 'Haltet ihn auf'); this.ton('wtraeger_gurgeln', { pegel: 1 }); } else this.trinkenLos(); break; }
        if (F.platsch < 0 && d < W.platsch.weite && w < 0.7) { los('platsch', ['wtraeger_gurgeln', { pegel: 1 }]); this.ring = null; break; }
        if (F.kreisel < 0 && d < W.kreisel.weite) { los('kreisel', ['wtraeger_gurgeln', { pegel: 0.8 }]); break; }
        if (F.strahl < 0 && d > W.strahl.min && d < W.strahl.weite && w < 0.5) { los('strahl', ['wtraeger_wuergen', { pegel: 1.2 }]); this.strahlW = null; this.strahlT = 0; break; }
        if (F.regen < 0 && this.heil && d > W.regen.min) { los('regen', ['wtraeger_gurgeln', { pegel: 0.9 }]); this.regenO = []; break; }
        if (F.hieb < 0 && d > W.hieb.min && d < W.hieb.weite && w < 0.8) { los('hieb', ['wtraeger_schleifen', { pegel: 0.8 }]); this.ziel_ = this.hiebOrt(ziel.fuss); break; }
        geh(tempo * (d > W.nah ? klemm((d - W.nah) / 2, 0.25, 1) * Math.max(0, Math.cos(winkel)) : d < 1.6 ? -0.5 : 0)); break;
      }
      case 'hieb': {
        const S = W.hieb; if (t < S.ziel) { this.drehen(dt, this.zu(ziel.fuss) + 0.12, 1.1); this.ziel_ = this.hiebOrt(ziel.fuss); }
        if (t >= S.warn && !this.getroffen) { this.getroffen = new Set(); this.kreis(this.ziel_, S.r, S.schaden, S.wucht, lebend); this.lache(this.ziel_, ...S.lache); }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'kreisel': {
        const S = W.kreisel; if (t < S.warn - 0.4) this.drehen(dt, this.zu(ziel.fuss), 0.6);
        if (t >= S.warn && t < S.warn + S.schwung) {
          this.getroffen ||= new Set(); const a = this.kreiselWinkel(t), a0 = this.kreiselWinkel(Math.max(S.warn, t - dt));
          for (const h of lebend) { const k = h.id ?? 'ich', l = this.ab(h); if (this.getroffen.has(k) || l < S.innen || l > S.aussen + 0.2 || h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > 1.5) continue; const q = wd(wd(this.zu(h.fuss), this.blick), a), weit = a0 - a + 0.35; if (q > weit || q < -0.3) continue; this.getroffen.add(k); const r = V(h.fuss.x - this.p.x, 0, h.fuss.z - this.p.z).normalize(); this.treffen(h, S.schaden, V(-r.z, 0, r.x).add(r.multiplyScalar(0.7)), S.wucht); }
        }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'strahl': {
        const S = W.strahl; if (t < S.warn - 0.35) { this.drehen(dt, this.zu(ziel.fuss), 1); this.strahlW = this.blick; }
        if (t >= S.warn && t < S.warn + S.laeuft) {
          const q = this.strahlBahn(); if ((this.strahlT -= dt) <= 0) { this.strahlT = S.takt; this.streifen(q.a, q.r, q.l, S.breite, S.schaden, S.wucht, lebend); }
          if (!this.getroffen && t > S.warn + S.laeuft * 0.5) { this.getroffen = new Set(); this.lache(q.a.clone().addScaledVector(q.r, Math.min(q.l, Math.max(4, d))), ...S.lache); }
        }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'platsch': {
        const S = W.platsch; if (t < 0.75) this.drehen(dt, this.zu(ziel.fuss), 1); if (t > S.warn - 0.4 && t < S.warn) this.schieben(this.vorn().multiplyScalar(Math.min(S.vor, Math.max(0, d - 1.2)) / 0.4 * dt));
        if (t >= S.warn) {
          if (!this.ring) { const m = this.welt2(0, S.ort); m.y = this.boden(m.x, m.z); this.ring = { mitte: m, getroffen: new Set() }; for (const h of lebend) if (Math.hypot(h.fuss.x - m.x, h.fuss.z - m.z) < S.r + 0.3 && this.amBoden(h)) this.ring.getroffen.add(h.id ?? 'ich'); this.kreis(m, S.r, S.schaden, S.wucht, lebend); }
          const r = S.von + (t - S.warn) * S.tempo; if (r < S.bis) this.welle(this.ring, r, S.breite, S.welle, 1.2, lebend);
        }
        if (t > S.dauer) { this.ring = null; this.setze('gehen'); } break;
      }
      case 'regen': {
        const S = W.regen; if (t < S.warn - 0.3) this.drehen(dt, this.zu(ziel.fuss), 0.6); const n = S.tropfen + this.spieler - 1 + (this.phase2 ? 1 : 0), i = this.regenO.length;
        if (i < n && t > S.warn + i * S.takt) { const h = lebend[i % lebend.length], weit = i < lebend.length ? 0 : 4.2, a = Math.random() * 6.28, q = h.fuss.clone().add(V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(weit * (0.55 + 0.45 * Math.random()))); q.y = this.boden(q.x, q.z); this.regenO.push({ p: q, t: t + S.fall, da: false }); }
        for (const q of this.regenO) if (!q.da && t >= q.t) { q.da = true; this.kreis(q.p, S.r, S.schaden, S.wucht, lebend); this.lache(q.p, ...S.lache); }
        if (t > S.dauer) { this.regenO = []; this.setze('gehen'); } break;
      }
      case 'holen': {
        const b = this.becken_; if (!b) { this.setze('gehen'); break; } const q = { x: b[0], z: b[2] }, weit = Math.hypot(b[0] - this.p.x, b[2] - this.p.z); this.drehen(dt, this.zu(q), 1.4);
        if (weit < (b[3] ?? 1.2) + 1.5 && Math.abs(wd(this.zu(q), this.blick)) < 0.3) { this.trinkenLos(); break; } if (t > W.trinken.weg) { this.setze('gehen'); break; }
        geh(tempo * 1.35 * Math.max(0, Math.cos(wd(this.zu(q), this.blick)))); break;
      }
      case 'trinken': {
        const S = W.trinken; if (t > S.von && t < S.bis) this.leben = Math.min(this.lebenMax, this.leben + this.lebenMax * S.heilt * dt);
        if (this.gestoert > S.stoert * (1 + 0.5 * (this.spieler - 1)) && t < S.bis) { this.taumeln('Er verschluckt sich', 'Jetzt!'); this.ton('wtraeger_wuergen', { pegel: 1.2 }); break; } if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'taumeln': if (t > W.taumeln) this.setze('gehen'); break;
      case 'bricht': if (t > W.bricht.dauer) { this.T.strahl = 0.3; this.T.kreisel = Math.min(this.T.kreisel, 4); this.setze('gehen'); } break;
    }
  }
  trinkenLos() { this.setze('trinken'); this.gestoert = 0; }
  taumeln(text, unter) { this.ring = null; this.regenO = []; this.setze('taumeln'); this.zt = 0; if (text) this.melden(text, unter); }
  hiebOrt(q) { const dx = q.x - this.p.x, dz = q.z - this.p.z, l = klemm(Math.hypot(dx, dz), 3, W.hieb.weite - 0.4), w = this.blick + klemm(wd(Math.atan2(dx, dz), this.blick), -0.7, 0.5), p = V(this.p.x + Math.sin(w) * l, 0, this.p.z + Math.cos(w) * l); p.y = this.boden(p.x, p.z); return p; }
  // Winkel des Eimers um ihn herum (0 vorn, läuft über seine rechte Seite nach hinten): erst kreist er über dem Kopf, dann anderthalb Runden tief
  kreiselWinkel(t) { const S = W.kreisel, u = klemm((t - 0.55) / (S.warn - 0.55), 0, 1), v = klemm((t - S.warn) / S.schwung, 0, 1.25); return -0.9 - 2.2 * Math.PI * u * u - (t > S.warn ? 3.1 * Math.PI * v : 0); }
  strahlBahn() {
    const S = W.strahl, u = klemm((this.zt - S.warn) / S.laeuft, 0, 1), w = (this.strahlW ?? this.blick) + S.bogen * (this.phase2 ? 1.35 : 1) * Math.sin(Math.PI * (u * 2 - 0.5) * 0.5 * 1.0) * (this.zt < S.warn ? 0 : 1), r = V(Math.sin(w), 0, Math.cos(w)), a = this.welt2(0, 0.9); a.y = this.boden(a.x, a.z);
    const h = this.welt.castRay(new R.Ray({ x: a.x, y: a.y + 1.1, z: a.z }, { x: r.x, y: 0, z: r.z }), S.laenge, true, undefined, OHNE_GEGNER); return { a, r, w, l: h ? Math.max(1, h.timeOfImpact ?? h.toi) : S.laenge };
  }

  // ---------- Faule Lachen ----------
  lache(p, r, dauer) { const q = { x: p.x, z: p.z, r, t: 0, dauer }; this.lachen.push(q); if (this.lachen.length > 10) this.lachen.shift(); }
  lachenRechnen(dt, lebend) {
    if (!this.lachen.length) return; for (const q of this.lachen) q.t += dt; this.lachen = this.lachen.filter(q => q.t < q.dauer); const im = (x, z, m = 0) => this.lachen.some(q => q.t > 0.35 && q.dauer - q.t > 0.5 && Math.hypot(x - q.x, z - q.z) < q.r * 0.88 + m);
    if (['gehen', 'holen', 'taumeln', 'trinken'].includes(this.zustand) && im(this.p.x, this.p.z, 0.3)) { this.leben -= W.lache.ihm * dt; this.langsamBis = Math.max(this.langsamBis, this.uhr + 0.3); if (this.pruefen()) return; }
    if ((this.lacheT -= dt) > 0) return; this.lacheT = W.lache.takt; for (const h of lebend) if (this.amBoden(h) && im(h.fuss.x, h.fuss.z)) this.gegner.beiTreffer?.({ schaden: W.lache.schaden, richtung: V(0, 0, 0.01), wucht: 0, schwer: false, von: null, ziel: h.id ?? null });
  }

  // ---------- Treffer ----------
  teilSchaden(z, n, info, element, gift) {
    if (gift) n *= W.gift; else if (info.art === 'zauber') n *= W.zauber; else if (info.art === 'schuss' && z.name !== 'leib') n *= W.kugel; else if (info.art === 'brand') n *= W.brand;
    if (z.name === 'kern') n *= z.p.y < z.rumpf.y - 0.1 ? W.kernTief : W.kern; else if (z.name === 'leib') n *= W.leib; return [n, SCHLAEUCHE.includes(z.name) ? n / (1 + W.mehrSpieler * (this.spieler - 1)) : 0];
  }
  beiSchaden(z, n) { if (this.zustand === 'trinken') this.gestoert += n; }
  bricht(z) {
    if (z.tot || !SCHLAEUCHE.includes(z.name)) return; z.tot = true; z.wert = 0; this.leben -= this.lebenMax * W.schlauchTeil; const p = this.N[z.name].getWorldPosition(V()), o = V(p.x, this.boden(p.x, p.z), p.z).lerp(this.p, 0.35), S = W.platzen;
    this.ton('wtraeger_platzt', { p, pegel: 1.4 }); this.ton('wtraeger_schrei', { pegel: 1.1, nach: 0.2 }); for (const h of this.gegner._helden || []) if (!h.tot && Math.hypot(h.fuss.x - o.x, h.fuss.z - o.z) < S.r && this.amBoden(h)) this.treffen(h, S.schaden, V(h.fuss.x - o.x, 0, h.fuss.z - o.z), 1);
    this.lache(o, ...S.lache); if (this.leben <= 0) return; if (this.zustand !== 'bricht') this.taumeln('Ein Schlauch platzt', this.heil ? 'Lockt ihn durch die Lache' : 'Seine Last ist weg, er wird schneller');
  }
  phaseZwei() { this.ring = null; this.regenO = []; this.setze('bricht'); this.zt = 0; this.ton('wtraeger_wuergen', { pegel: 1.3 }); this.ton('wtraeger_schrei', { pegel: 1.4, nach: W.bricht.auf - 0.1 }); this.melden('Sein Bauch reißt auf', 'Trefft ihn dort'); }
  beiBlitz() { if (this.uhr < this.krampfBis || !['gehen', 'holen', 'trinken', 'hieb', 'kreisel', 'strahl', 'regen'].includes(this.zustand)) return; this.krampfBis = this.uhr + 17; this.taumeln('Das Wasser leitet', 'Er verkrampft'); this.ton('wtraeger_gurgeln', { pegel: 1.2 }); }
  beiWasser() { if (this.uhr < this.klarBis || !this.lachen.length) return; this.klarBis = this.uhr + 9; for (const q of this.lachen) q.t = Math.max(q.t, q.dauer - 0.8); this.melden('Klares Wasser', 'Die Lachen laufen ab'); }
  festhalten() { this.langsamBis = Math.max(this.langsamBis, this.uhr + 2.5); }
  sterben() { this.ring = null; this.regenO = []; this.ton('wtraeger_schrei', { pegel: 1.3 }); this.ton('wtraeger_platzt', { pegel: 1.5, nach: 0.85 }); this.ton('wtraeger_sturz', { pegel: 1.4, nach: 2.8 }); this.melden('Der Wasserträger fällt', 'Das Wasser läuft klar'); }

  // Was gerade droht, für den Testspieler
  gefahren() {
    if (this.tot) return []; const Z = this.zustand, t = this.zt, L_ = []; this.gefahrId = Z === this.gefahrZ && t >= (this.gefahrT ?? 0) ? this.gefahrId : {}; this.gefahrZ = Z; this.gefahrT = t; const id = this.gefahrId, kreis = (p, r, bis, i = id) => { if (p && bis > t) L_.push({ id: i, form: 'kreis', p, r: r + 0.3, t: bis - t }); };
    if (Z === 'hieb') kreis(this.ziel_, W.hieb.r, W.hieb.warn); else if (Z === 'kreisel') kreis(this.p, W.kreisel.aussen, W.kreisel.warn + 0.4); else if (Z === 'regen') for (const q of this.regenO) kreis(q.p, W.regen.r, q.t, q);
    else if (Z === 'platsch') { if (!this.ring) kreis(this.welt2(0, W.platsch.ort + W.platsch.vor * 0.6), W.platsch.r, W.platsch.warn); else L_.push({ id: this.ring, form: 'ring', p: this.ring.mitte, r: W.platsch.von + (t - W.platsch.warn) * W.platsch.tempo, v: W.platsch.tempo }); }
    else if (Z === 'strahl' && t < W.strahl.warn + W.strahl.laeuft) { const q = this.strahlBahn(); L_.push({ id, form: 'bahn', p: q.a, dir: q.r, l: q.l, b: W.strahl.breite + 0.6, t: Math.max(0.05, W.strahl.warn - t) }); }
    for (const q of this.lachen) if (q.t < q.dauer - 0.5) L_.push({ id: q, form: 'kreis', p: q, r: q.r - 0.3, t: 0.9 });
    return L_;
  }

  // ---------- Stand für die Gäste ----------
  standMehr() {
    const e = {}, z = this.zustand; if (z === 'hieb' && this.ziel_) e.o = [r2(this.ziel_.x), r2(this.ziel_.y), r2(this.ziel_.z)]; if (z === 'strahl' && this.strahlW != null) e.w = r2(this.strahlW); if (this.ring) e.m = [r2(this.ring.mitte.x), r2(this.ring.mitte.y), r2(this.ring.mitte.z)];
    if (this.regenO.length) e.r = this.regenO.flatMap(q => [r2(q.p.x), r2(q.p.y), r2(q.p.z), r2(q.t)]); if (this.lachen.length) e.q = this.lachen.flatMap(q => [r2(q.x), r2(q.z), r2(q.r), r2(q.t), q.dauer]); return e;
  }
  standLesen(e) {
    if (e.o) this.ziel_ = V(...e.o); if (e.w != null) this.strahlW = e.w; this.ring = e.m ? { mitte: V(...e.m) } : null; this.regenO = []; for (let i = 0; i < (e.r?.length || 0); i += 4) this.regenO.push({ p: V(e.r[i], e.r[i + 1], e.r[i + 2]), t: e.r[i + 3] });
    this.lachen = []; for (let i = 0; i < (e.q?.length || 0); i += 5) this.lachen.push({ x: e.q[i], z: e.q[i + 1], r: e.q[i + 2], t: e.q[i + 3], dauer: e.q[i + 4] });
  }

  // ---------- Bild ----------
  schritte(dt) {
    const Z = this.zustand, G = this.glieder, fz = this.Q?.fz || 0; if (this.gast || this.tot) { for (const q of this.lachen) q.t += dt; if (!this.gast) this.lachen = this.lachen.filter(q => q.t < q.dauer); }
    if (fz > 0.03 || Z === 'tot') { this.hub = this.schwer = 0; for (const g of G) { if (g.hand) continue; g.heim[1] = 0.05 - fz; const q = this.heim(g, V()); g.p.lerp(q, 1 - Math.exp(-dt * 14)); g.p.y = this.boden(g.p.x, g.p.z); g.t = 1; } return; }
    for (const g of G) if (!g.hand) g.heim[1] = 0.05; if (Z === 'ruht') { for (const g of G) if (!g.hand) this.heim(g, g.p); this.hub = this.schwer = 0; return; } this.gang(dt, true);
    // Beine nie überkreuz: jeder Fuß bleibt auf seiner Seite
    if (dt > 0) for (const [g, s] of [[G[0], 1], [G[1], -1]]) { const q = this.obj.worldToLocal(g.p.clone()), f = 0.34 - q.x * s; if (f > 0) { const c = Math.cos(this.blick), n = Math.sin(this.blick), w = s * f * Math.min(1, dt * 14); g.p.x += c * w; g.p.z -= n * w; } }
  }
  poseAendern(P) {
    const Z = this.zustand, t = this.zt; if (Z === 'strahl' && this.strahlW != null && t > 0.6) { const u = klemm((t - 0.9) / 0.4, 0, 1) * klemm((W.strahl.dauer - 0.5 - t) / 0.4, 0, 1); P.bg += wd(this.strahlBahn().w, this.blick) * u * 0.8; }
    if (Z === 'trinken' && t > W.trinken.von && t < W.trinken.bis) { const s = Math.sin((t - W.trinken.von) * 5.2); P.kn += 0.12 * s; P.ki += 0.25 * s; }
    if (Z === 'gehen' || Z === 'holen') { const s = Math.sin(this.uhr * 1.3); P.br += 0.04 * s; P.ly += 0.08 * s; }
    if (Z === 'regen' && t > W.regen.warn) P.h += 0.05 * Math.sin((t - W.regen.warn) * 17) * klemm(2.4 - t, 0, 1);
  }
  vorGliedern(dt, Q) {
    const N = this.N; N.brust.rotation.set(Q.bn, Q.bg, Q.br, 'YXZ'); const wohin = this.zielP && !this.tot && !['ruht', 'trinken', 'platsch'].includes(this.zustand) ? klemm(wd(this.zu(this.zielP), this.blick) - Q.g - Q.bg, -0.8, 0.8) : 0; this.kopfG = (this.kopfG || 0) + (wohin - (this.kopfG || 0)) * Math.min(1, dt * 4);
    N.kopf.rotation.set(Q.kn + 0.03 * Math.sin(this.uhr * 1.7), this.kopfG * 0.8, 0.05 * Math.sin(this.uhr * 0.9), 'YXZ'); N.kiefer.rotation.x = klemm(Q.ki, 0, 1.1) * 0.5; N.koerper.updateMatrixWorld(true);
    // Bauch: schwer und weich, hinkt der Hüfte nach
    if (dt > 0) { const v = this.hVor == null ? 0 : (Q.h - this.hVor) / dt; this.hVor = Q.h; const a = (v - (this.vVor || 0)) / Math.max(dt, 1 / 90); this.vVor = v; feder(this.bauchF[0], 11, 0.16, dt, klemm(-a * 0.55, -14, 14)); feder(this.bauchF[1], 9, 0.18, dt, klemm(-(this.dreh || 0) * 6 - (this.haltung.f.x[1] || 0) * 9, -9, 9)); }
    const b = klemm(this.bauchF[0][0], -0.13, 0.13), s = 1 + 0.10 * Q.bs; N.bauch.position.copy(this.bauchR ||= N.bauch.position.clone()); N.bauch.position.y += b; N.bauch.rotation.set(-b * 0.5, klemm(this.bauchF[1][0], -0.16, 0.16), 0); N.bauch.scale.set(s, s * (1 - b * 0.4), s * (1 + 0.04 * Q.bs));
  }
  teilePosieren(dt, Q) {
    const N = this.N, Z = this.zustand, t = this.zt, A = this.weg;
    if (dt > 0) { for (const n of SCHLAEUCHE) if (this.ziel[n].tot && !A[n] && !this.tot) { A[n] = true; this.platztBild(n); } if (this.phase2 && !A.bauch && !this.tot && (Z !== 'bricht' || t > W.bricht.auf)) { A.bauch = true; this.bauchBild(); this.abfallen('schalen', this.vorn(this.blick + 0.9), 1.9, 2.7, 0.10, { bogen: 0.8, dreh: 1.2, ton: 'wtraeger_schalen' }); } }
    for (const n of SCHLAEUCHE) { this.wehen(n, dt, { traeg: 0.05, max: 0.32, nur: 1 }); if (N[n + '_leer'].visible) this.wehen(n + '_leer', dt, { traeg: 0.2, max: 1.1, nur: 1 }); if (N[n].visible) { const u = 1 - this.ziel[n].wert / this.ziel[n].voll, p = Z === 'regen' && t > W.regen.warn ? 0.06 * Math.sin(t * 17) : 0, a = 1 + 0.05 * u + p + this.ziel[n].leuchten * 0.05; N[n].scale.set(a, 1 - p * 0.6, a); } }
    // Schurz und Schalen liegen auf den Beinen und auf dem Bauch auf, sie gehen nicht hindurch
    const bein = []; for (const s of ['l', 'r']) { const a = N['bein_' + s + '_o'].position, k = N['bein_' + s + '_u'].getWorldPosition(V()), f = N['fuss_' + s].getWorldPosition(V()); N.koerper.worldToLocal(k); N.koerper.worldToLocal(f); for (const u of [0.15, 0.3, 0.55, 0.8, 1]) bein.push([...a.clone().lerp(k, u).toArray(), 0.25 - 0.04 * u]); for (const u of [0.2, 0.4, 0.6]) bein.push([...k.clone().lerp(f, u).toArray(), 0.19]); }
    this.wehen('tuch_v', dt, { max: 0.9, nur: -1 }); this.auflegen(N.tuch_v, -1, 0.37, 0.76, bein); this.wehen('tuch_h', dt, { max: 0.9, nur: 1 }); this.auflegen(N.tuch_h, 1, 0.46, 0.97, bein);
    if (!N.schalen.userData.fall) { this.wehen('schalen', dt, { traeg: 0.14, max: 0.6, nur: -1 }); const o = N.bauch.worldToLocal(N.schalen.getWorldPosition(V())), P = []; for (const dx of [-0.15, 0, 0.15]) for (const y of [0.5, 0.36, 0.22, 0.08, -0.08, -0.24, -0.4]) { const z = bauchTiefe(o.x + dx, y); if (z != null) P.push([...N.brust.worldToLocal(N.bauch.localToWorld(V(o.x + dx, y, z))).toArray(), 0.08]); } for (const b of bein) if (b[0] > 0) P.push([...N.brust.worldToLocal(N.koerper.localToWorld(V(b[0], b[1], b[2]))).toArray(), b[3]]); this.auflegen(N.schalen, -1, 0.35, 0.78, P); }

    const zu = Z === 'hieb' || Z === 'kreisel' ? 0.5 : Z === 'platsch' || Z === 'steigt' || Z === 'bricht' ? -0.35 : 0.12 + 0.1 * Math.sin(this.uhr * 1.1); this.finger = (this.finger ?? 0) + (zu - (this.finger ?? 0)) * Math.min(1, dt * 8); N.finger_l.quaternion.setFromAxisAngle(FINGER, this.finger);
    this.eimerBild(dt); this.lachenZeichnen(dt); this.strahlBild(dt); this.tropfenBild(dt); this.wellenBild(dt); this.wa.kronen.schritt(dt, dt); this.wa.schlaege.schritt(dt, dt);
  }

  // Hängendes Teil so weit anheben (sinn −1 nach vorn, 1 nach hinten), dass es auf den Punkten [x, y, z, r] aufliegt (Lage im Eltern-Knoten); halb und lang: seine Maße
  auflegen(k, sinn, halb, lang, punkte) {
    let a = 0; const o = k.position; for (const [x, y, z, r] of punkte) { const u = o.y - y; if (Math.abs(x - o.x) > halb + r * 0.8 || u < 0.08 || u > lang + r) continue; const vor = -sinn * (z - o.z) + r; if (vor > 0) a = Math.max(a, Math.atan2(vor, klemm(u, 0.3, lang))); }
    a = Math.min(a, 1.35); k.rotation.x = sinn < 0 ? Math.min(k.rotation.x, -a) : Math.max(k.rotation.x, a);
  }

  // ---------- Bild: Eimer und Seil ----------
  faust() { return this.N.hand_r.localToWorld(this.N.finger_r.position.clone().add(this.N.daumen_r.position).multiplyScalar(0.5)); }
  seilBauen() {
    const g = new T.CylinderGeometry(0.036, 0.036, 1, 7, 1, true); g.translate(0, 0.5, 0); const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#6b5638'; x.fillRect(0, 0, 32, 32); x.strokeStyle = '#33281a'; x.lineWidth = 3; for (let i = -32; i < 64; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 20, 32); x.stroke(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1, 3);
    this.seil = new T.InstancedMesh(g, new T.MeshStandardMaterial({ map: t, roughness: 0.9 }), 14); this.seil.frustumCulled = false; this.seil.castShadow = true; this.szene.add(this.seil);
  }
  // Wo der Eimer (sein Bügel) hinwill und wohin er hängt; am Boden schleift er am Seil hinter ihm her
  eimerBild(dt) {
    const K = this.N.eimer, H = this.faust(), Z = this.zustand, t = this.zt, STEHT = 1.40, S = this.eimer ||= { p: this.welt2(-1.7, 0.3), v: V(), q: new T.Quaternion(), kipp: V(), neu: true }; if (S.neu) { S.neu = false; S.p.y = this.boden(S.p.x, S.p.z) + STEHT; }
    const alt = S.p.clone(); let soll = null, haengt = null, schnell = 12, straff = 0;
    if (Z === 'ruht' || (Z === 'steigt' && t < 0.7)) { soll = this.welt2(0, 1.5); soll.y = this.boden(soll.x, soll.z) + STEHT; schnell = 40; }
    else if (Z === 'hieb' && this.ziel_) {
      const B = W.hieb, z = this.ziel_.clone(); z.y = this.boden(z.x, z.z) + STEHT; straff = 1;
      if (t < B.warn + 0.05) { const P = [this.welt2(-2.1, 0.0).setY(this.p.y + 1.6), this.welt2(-2.7, -0.5).setY(this.p.y + 3.4), this.welt2(-2.0, -0.2).setY(this.p.y + 6.0), z.clone().lerp(this.p, 0.45).setY(this.p.y + 6.6), z], T_ = [0.15, 0.6, 0.95, 1.08, B.warn]; if (t > T_[0]) { let i = 0; while (i < 3 && t >= T_[i + 1]) i++; const u = klemm((t - T_[i]) / (T_[i + 1] - T_[i]), 0, 1); soll = P[i].clone().lerp(P[i + 1], i === 3 ? u * u : u); schnell = t > 0.9 ? 60 : 14; haengt = soll.clone().sub(H).normalize(); if (i === 3) haengt.lerp(UNTEN, u * 0.8).normalize(); } }
      else if (t < 1.75) { soll = z; schnell = 60; haengt = UNTEN.clone(); }
    } else if (Z === 'kreisel' && t > 0.3 && t < W.kreisel.warn + W.kreisel.schwung + 0.1) {
      const B = W.kreisel, a = this.blick + this.kreiselWinkel(t), hoch = klemm((t - 0.4) / 0.5, 0, 1), tief = glatt((t - B.warn + 0.28) / 0.3), r = 1.9 + 1.9 * tief, y = this.p.y + 2.4 + 2.9 * glatt(hoch) - 2.75 * tief; soll = V(this.p.x + Math.sin(a) * r, y, this.p.z + Math.cos(a) * r); schnell = 45; straff = 1; haengt = V(Math.sin(a), -0.12 - 0.5 * tief + 0.2 * (1 - tief), Math.cos(a)).normalize();
    }
    if (soll) { S.p.lerp(soll, 1 - Math.exp(-Math.max(dt, 0) * schnell)); if (dt > 0) S.v.copy(S.p).sub(alt).divideScalar(dt).clampLength(0, 30); S.schleift = 0; }
    else if (dt > 0) {   // frei: fällt, steht, wird am Seil nachgezogen, bleibt neben ihm
      S.v.y -= 16 * dt; S.p.addScaledVector(S.v, dt); const b = this.boden(S.p.x, S.p.z) + STEHT; if (S.p.y < b) { if (S.v.y < -3 && Z !== 'tot') this.staub(S.p.clone().setY(b - STEHT), 5, 0.9); S.p.y = b; S.v.y = Math.max(0, S.v.y); const r = Math.exp(-dt * 9); S.v.x *= r; S.v.z *= r; }
      const lang = 2.3, dx = S.p.x - H.x, dz = S.p.z - H.z, l = Math.hypot(dx, dz), zieh = Math.max(0, l - lang * 0.72); if (zieh > 0) { S.p.x -= dx / l * zieh * Math.min(1, dt * 5); S.p.z -= dz / l * zieh * Math.min(1, dt * 5); }
      const q = this.obj.worldToLocal(S.p.clone()), liegt = Z === 'platsch' || Z === 'tot', w = Math.atan2(q.x, q.z), f = Math.hypot(q.x, q.z), rand = liegt ? 2.5 : 1.9; if (f < rand) { q.x += Math.sin(w) * (rand - f) * Math.min(1, dt * 9); q.z += Math.cos(w) * (rand - f) * Math.min(1, dt * 9); } const seit = wd(w, -1.9); if (Math.abs(seit) > 0.9 && f < 3.2) { const n = w - Math.sign(seit) * Math.min(Math.abs(seit) - 0.9, 2.2 * dt), g = Math.max(f, rand); q.x = Math.sin(n) * g; q.z = Math.cos(n) * g; }
      { const y = S.p.y, n = this.obj.localToWorld(q); S.p.set(n.x, y, n.z); } S.schleift = Math.hypot(S.p.x - alt.x, S.p.z - alt.z) / dt;
    }
    // Lage: in der Luft zieht das Seil, am Boden kippt er ein wenig in Zugrichtung
    const z = new T.Quaternion(); if (haengt) z.setFromUnitVectors(UNTEN, haengt); else { const am = S.p.y - this.boden(S.p.x, S.p.z) - STEHT < 0.05, k = am ? klemm((S.schleift || 0) * 0.16, 0, 0.3) : 0.2, r = H.clone().sub(S.p).setY(0).normalize(); z.setFromAxisAngle(V(r.z, 0, -r.x), k); }
    S.q.slerp(z, 1 - Math.exp(-Math.max(dt, 0) * (haengt ? 30 : 7))); const e = this.obj.worldToLocal(S.p.clone()); K.position.copy(e); K.quaternion.copy(this.obj.getWorldQuaternion(new T.Quaternion()).invert().multiply(S.q)); this.seilLegen(H, S.p, straff);
    if (dt > 0 && (S.schleift || 0) > 0.8 && Math.random() < dt * 5) this.fx.splitter?.(S.p.clone().setY(S.p.y - STEHT + 0.05), { n: 5, farbe: FAUL, tempo: 1.6, dauer: 0.5, groesse: 0.05, stoff: 'wasser' });
    this.schleifTon = (this.schleifTon ?? 0) - dt; if (dt > 0 && (S.schleift || 0) > 0.7 && !soll && this.schleifTon < 0) { this.schleifTon = 1.5; this.ton2('wtraeger_schleifen', { p: S.p, pegel: 0.55 }); }
  }
  seilLegen(a, b, straff) {
    const n = this.seil.count, d = b.clone().sub(a), l = d.length(), los = straff ? 0.05 * l : Math.max(0.05, 0.55 * Math.sqrt(Math.max(0, 2.6 - l))), m = new T.Matrix4(), q = new T.Quaternion(), bo = this.boden((a.x + b.x) / 2, (a.z + b.z) / 2) + 0.05, pkt = i => { const u = i / n, p = a.clone().addScaledVector(d, u); p.y = Math.max(Math.min(p.y, b.y - 0.04 - (b.y - 0.04 - bo) * glatt((Math.hypot(p.x - b.x, p.z - b.z) - 0.42) / 0.8)), p.y - los * 4 * u * (1 - u)); return p; };   // schlaff hängt es durch, aber nie in den Eimer
    for (let i = 0, p = pkt(0); i < n; i++) { const z = pkt(i + 1), e = z.clone().sub(p), h = e.length(); q.setFromUnitVectors(HOCH, e.divideScalar(h || 1)); this.seil.setMatrixAt(i, m.compose(p, q, V(1, h * 1.03, 1))); p = z; } this.seil.instanceMatrix.needsUpdate = true;
  }

  // ---------- Bild: Lachen, Strahl, Regen ----------
  lachenBauen() {
    const B = globalThis.HANDY ? 256 : 512, c = document.createElement('canvas'); c.width = c.height = B; const x = c.getContext('2d'), m = B / 2; let sd = 7; const z = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const rand = (k, f) => { x.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * 6.2832, r = m * k * (0.86 + 0.06 * Math.sin(a * 3 + 1) + 0.045 * Math.sin(a * 5 + 2.2) + 0.03 * Math.sin(a * 9 + 0.6) + 0.018 * Math.sin(a * 17)); i ? x.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r) : x.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } x.fillStyle = f; x.fill(); };
    x.filter = `blur(${B / 90}px)`; rand(1.0, 'rgba(30,30,14,.55)'); x.filter = 'none'; rand(0.955, 'rgba(38,42,16,.94)'); rand(0.90, '#20260d'); x.save(); rand(0.88, '#1b210b'); x.clip();
    // trübe Schlieren, dünner Algenbelag, Schaum am Rand und in Nestern
    x.filter = `blur(${B / 42}px)`; for (let i = 0; i < 40; i++) { const a = z() * 6.28, r = m * 0.8 * z() ** 0.5, w = (0.03 + 0.08 * z()) * B; x.fillStyle = z() < 0.5 ? `rgba(84,82,34,${0.25 + 0.3 * z()})` : `rgba(12,14,5,${0.3 + 0.3 * z()})`; x.beginPath(); x.ellipse(m + Math.cos(a) * r, m + Math.sin(a) * r, w, w * (0.25 + 0.4 * z()), a + 1.3 + z(), 0, 7); x.fill(); }
    x.filter = `blur(${B / 300}px)`; for (let i = 0; i < 900; i++) { const g = i % 9, a = g * 0.7 + (z() - 0.5) * 1.1, r = m * (0.18 + 0.075 * g + (z() - 0.5) * 0.16), w = (0.002 + 0.006 * z()) * B; x.fillStyle = `rgba(${104 + 40 * z() | 0},${110 + 30 * z() | 0},${46 + 20 * z() | 0},${0.25 + 0.4 * z()})`; x.beginPath(); x.ellipse(m + Math.cos(a) * r, m + Math.sin(a) * r, w * 1.6, w, z() * 3, 0, 7); x.fill(); }
    x.filter = 'none'; for (let i = 0; i < 1100; i++) { const nest = i > 620, g = i % 7, a = nest ? g * 0.95 + 0.4 + (z() + z() - 1) * 0.34 : z() * 6.28, r = nest ? m * (0.24 + 0.08 * g + (z() + z() - 1) * 0.10) : m * (0.845 + 0.035 * Math.sin(a * 5 + 2.2) + 0.05 * Math.sin(a * 3 + 1) - 0.07 * z() ** 2), w = (0.0016 + 0.0052 * z() ** 3) * B; x.fillStyle = `rgba(196,190,140,${0.18 + 0.35 * z()})`; x.beginPath(); x.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, w, 0, 7); x.fill(); x.fillStyle = 'rgba(40,40,16,.4)'; x.beginPath(); x.arc(m + Math.cos(a) * r + w * 0.25, m + Math.sin(a) * r + w * 0.25, w * 0.6, 0, 7); x.fill(); } x.restore();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const n = this.lacheN = [6, 26]; this.lachenBild = Array.from({ length: 10 }, (_, k) => {
      const g = new T.BufferGeometry(), P = new Float32Array((n[0] * n[1] + 1) * 3), U = new Float32Array((n[0] * n[1] + 1) * 2), N = new Float32Array(P.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), I = []; U[0] = U[1] = 0.5; const w0 = k * 2.4; for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) { const a = j / n[1] * 6.2832, r = (i + 1) / n[0], q = 1 + i * n[1] + j; U[q * 2] = 0.5 + Math.cos(a + w0) * r * 0.5; U[q * 2 + 1] = 0.5 + Math.sin(a + w0) * r * 0.5; const j2 = 1 + i * n[1] + (j + 1) % n[1]; if (!i) I.push(0, j2, q); else { const u = q - n[1], v = j2 - n[1]; I.push(u, v, q, v, j2, q); } }
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I); const o = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.3, envMapIntensity: 0.5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: T.DoubleSide })); o.frustumCulled = false; o.receiveShadow = true; o.renderOrder = 2; o.visible = false; this.szene.add(o); return { m: o, k: '' };
    });
  }
  lachenZeichnen(dt) {
    const M = this.lachenBild; if (!M) return; const [nr, na] = this.lacheN, da = this.tot && this.zt > 0.95 ? [...this.lachen, { x: this.welt2(0, 1.2).x, z: this.welt2(0, 1.2).z, r: 4.2, t: this.zt - 0.95, dauer: 60 }] : this.lachen, belegt = new Set();
    for (const q of da) {
      const k = [r2(q.x), r2(q.z)].join(); let b = M.find(e => e.k === k); if (!b) { b = M.find(e => !e.k); if (!b) continue; b.k = k; b.neu = true; } belegt.add(b);
      const auf = 1 - (1 - klemm(q.t / 0.55, 0, 1)) ** 3, ab = klemm((q.dauer - q.t) / 1.4, 0, 1), r = q.r * (0.25 + 0.75 * auf) * (0.75 + 0.25 * ab); b.m.visible = true; b.m.material.opacity = Math.min(1, auf * 1.6) * ab;
      if (b.neu || q.t < 0.7 || ab < 1) { b.neu = false; const p = b.m.geometry.attributes.position; p.setXYZ(0, q.x, this.boden(q.x, q.z) + 0.03, q.z); for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = j / na * 6.2832, x = q.x + Math.cos(a) * r * (i + 1) / nr, z = q.z + Math.sin(a) * r * (i + 1) / nr; p.setXYZ(1 + i * na + j, x, this.boden(x, z) + 0.03, z); } p.needsUpdate = true; }
      if (dt > 0 && ab >= 1 && Math.random() < dt * 1.6 * q.r) { const a = Math.random() * 6.28, f = q.r * 0.75 * Math.random() ** 0.5, o = V(q.x + Math.cos(a) * f, 0, q.z + Math.sin(a) * f); o.y = this.boden(o.x, o.z) + 0.06; if (Math.random() < 0.6) this.fx.splitter?.(o, { n: 3, farbe: GISCHT, tempo: 1.3, dauer: 0.4, groesse: 0.035, stoff: 'wasser', richtung: HOCH }); else this.fx.rauch?.(o, { n: 1, farbe: DUNST, groesse: 0.55, dauer: 1.8, tempo: 0.25 }); }
    }
    for (const b of M) if (!belegt.has(b) && b.k) { b.k = ''; b.m.visible = false; }
  }
  // Der Riss im Bauch (Phase 2): ein Stück der Bauchhaut als eigenes Netz an denselben Gelenken, darauf die gezeichnete Wunde
  wundeBauen() {
    let L_; this.obj.traverse(o => { if (o.isSkinnedMesh && o.name === 'leib_netz') L_ = o; }); if (!L_) return; const G = L_.geometry, P = G.attributes.position, N = G.attributes.normal, X0 = -0.36, Y0 = 1.92, B = 0.72, H = 0.96, idx = [], I = G.index.array;
    const drin = i => { const x = P.getX(i), y = P.getY(i); return P.getZ(i) > 0.2 && N.getZ(i) > -0.1 && x > X0 && x < X0 + B && y > Y0 && y < Y0 + H; }; for (let i = 0; i < I.length; i += 3) if (drin(I[i]) && drin(I[i + 1]) && drin(I[i + 2])) idx.push(I[i], I[i + 1], I[i + 2]);
    const g = new T.BufferGeometry(), p = new Float32Array(P.count * 3), u = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { p[i * 3] = P.getX(i) + N.getX(i) * 0.008; p[i * 3 + 1] = P.getY(i) + N.getY(i) * 0.008; p[i * 3 + 2] = P.getZ(i) + N.getZ(i) * 0.008; u[i * 2] = (P.getX(i) - X0) / B; u[i * 2 + 1] = (P.getY(i) - Y0) / H; }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', N); g.setAttribute('uv', new T.BufferAttribute(u, 2)); g.setAttribute('skinIndex', G.attributes.skinIndex); g.setAttribute('skinWeight', G.attributes.skinWeight); g.setIndex(idx);
    const b = 384, h = 512, bild = leucht => {
      const c = document.createElement('canvas'); c.width = b; c.height = h; const x = c.getContext('2d'); let sd = 11; const z = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; if (leucht) { x.fillStyle = '#000'; x.fillRect(0, 0, b, h); }
      // Mittellinie von oben nach unten, links und rechts gezackt
      const n = 26, L1 = [], R1 = []; for (let i = 0; i <= n; i++) { const t = i / n, y = h * (0.14 + 0.72 * t), m = b * (0.5 + 0.05 * Math.sin(t * 5.2) + 0.03 * Math.sin(t * 13)), w = b * 0.175 * Math.sin(Math.PI * t ** 0.85) ** 0.75; L1.push([m - w * (0.72 + 0.55 * z()), y + 5 * z()]); R1.push([m + w * (0.72 + 0.55 * z()), y + 5 * z()]); }
      const form = k => { x.beginPath(); const M = i => (L1[i][0] + R1[i][0]) / 2; L1.forEach((q, i) => { const X_ = M(i) + (q[0] - M(i)) * k - (k > 1 ? 3 : 0); i ? x.lineTo(X_, q[1]) : x.moveTo(X_, q[1]); }); [...R1].reverse().forEach((q, i) => { const j = n - i; x.lineTo(M(j) + (q[0] - M(j)) * k + (k > 1 ? 3 : 0), q[1]); }); x.closePath(); };
      // Adern, die vom Riss ausgehen
      for (let i = 0; i < 26; i++) { const j = 2 + (z() * (n - 3) | 0), s = z() < 0.5 ? -1 : 1, q = (s < 0 ? L1 : R1)[j]; let X_ = q[0], Y_ = q[1], a = (s < 0 ? Math.PI : 0) + (z() - 0.5) * 1.6, w = 3.2 + 2 * z(); for (let k = 0; k < 14 && w > 0.4; k++) { const X2 = X_ + Math.cos(a) * 9, Y2 = Y_ + Math.sin(a) * 9; x.strokeStyle = leucht ? `rgba(120,150,30,${0.5 * w / 5})` : `rgba(28,34,12,${0.75 * w / 5 + 0.1})`; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(X_, Y_); x.lineTo(X2, Y2); x.stroke(); X_ = X2; Y_ = Y2; a += (z() - 0.5) * 0.9; w *= 0.86; } }
      if (!leucht) { x.filter = 'blur(9px)'; form(1.75); x.fillStyle = 'rgba(58,38,30,.75)'; x.fill(); x.filter = 'blur(2px)'; form(1.28); x.fillStyle = 'rgba(96,60,48,.95)'; x.fill(); x.filter = 'none'; form(1.12); x.fillStyle = '#20140e'; x.fill(); form(0.95); x.fillStyle = '#2c3208'; x.fill(); }
      x.save(); form(leucht ? 0.92 : 0.95); x.clip(); if (leucht) { const v = x.createLinearGradient(0, h * 0.1, 0, h * 0.9); v.addColorStop(0, '#1c2406'); v.addColorStop(0.5, '#5f7a1c'); v.addColorStop(1, '#a4b83a'); x.fillStyle = v; x.fillRect(0, 0, b, h); } for (let i = 0; i < 90; i++) { const X_ = b * (0.3 + 0.4 * z()), Y_ = h * (0.12 + 0.78 * z()), l = 14 + 50 * z(); x.fillStyle = z() < 0.6 ? `rgba(10,12,2,${0.25 + 0.45 * z()})` : (leucht ? `rgba(214,224,110,${0.25 + 0.4 * z()})` : `rgba(120,130,40,${0.3 + 0.3 * z()})`); x.beginPath(); x.ellipse(X_, Y_, 1.5 + 5 * z(), l / 2, (z() - 0.5) * 0.4, 0, 7); x.fill(); } x.restore();
      if (leucht) { x.filter = 'blur(5px)'; x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.35; x.drawImage(c, 0, 0); }
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
    };
    const m = new T.MeshStandardMaterial({ map: bild(false), emissiveMap: bild(true), emissive: '#ffffff', emissiveIntensity: 1, roughness: 0.35, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), w = this.wunde = new T.SkinnedMesh(g, m); w.frustumCulled = false; w.receiveShadow = true; w.position.copy(L_.position); w.quaternion.copy(L_.quaternion); w.scale.copy(L_.scale); L_.parent.add(w); w.bind(L_.skeleton, L_.bindMatrix); w.visible = false;
  }
  mund(vor = 0.42) { return this.N.kopf.localToWorld(V(0, 0.36, vor)); }
  // Eigene Körper aus faulem Wasser (wasser.js): zwei Stränge für den Strahl, eine Ringwelle, sieben Ballen für den Regen, Kronen und Spritzer
  brueheBauen() {
    const B = this.wa = new Wasser(this.szene, { eigen: wasserSorte(BRUEHE, 0.45), straenge: 2, wellen: 1, strudel: 0, kugeln: 7, naesse: 1, kronen: 18, schlaege: globalThis.HANDY ? 40 : 70 }), tief = V(0, -40, 0);
    // einmal tief unter der Welt zeigen, damit die Shader beim Laden gebaut werden
    B.straenge[0].frei = B.wellen[0].frei = B.kugeln[0].frei = false; B.straenge[0].form([tief, V(0, -39, 0), V(0, -38, 0)], 0.1); B.wellen[0].form({ m: tief, r: 1, h: 0.5 }); B.wellen[0].mesh.position.y = -40; B.kugeln[0].form({ p: tief, r: 0.3 });
    B.kronen.setzen({ p: tief, dauer: 0.01 }); B.schlaege.setzen({ p: tief, dauer: 0.01 }); B.kronen.schritt(0, 0); B.schlaege.schritt(0, 0);
  }
  // Wasser spritzt: Krone vom Boden (hoch, m), Ballen Gischt nach allen Seiten oder in eine Richtung, dazu Tropfen
  spritzen(p, { krone = 0, n = 8, gross = 1.2, tempo = 3, richtung = null, tropfen = 24 } = {}) {
    const B = this.wa, bo = this.boden(p.x, p.z), wenig = globalThis.HANDY ? 0.6 : 1; if (krone) { B.kronen.setzen({ p: V(p.x, bo, p.z), groesse: krone, breit: 1.5, dauer: 0.8 + 0.12 * krone, deck: 1 }); }
    for (let i = 0; i < n * wenig; i++) { const v = V(zw(-1, 1), zw(0.1, 1.3), zw(-1, 1)).normalize().multiplyScalar(tempo * zw(0.5, 1.2)); if (richtung) v.addScaledVector(richtung, tempo * 0.9); B.schlaege.setzen({ p: p.clone().add(V(zw(-0.2, 0.2), zw(-0.1, 0.2), zw(-0.2, 0.2)).multiplyScalar(gross)), v, groesse: gross * zw(0.7, 1.25), dauer: zw(0.4, 0.7), fall: 7, ab: 0.05, deck: 0.95, dreh: 6, frei: true }); }
    if (tropfen) this.fx.splitter?.(p, { n: tropfen * wenig | 0, farbe: GISCHT, tempo: tempo * 1.7, dauer: 0.9, groesse: 0.16, stoff: 'wasser', richtung });
  }
  strahlBild(dt) {
    const S = W.strahl, B = this.wa.straenge, t = this.zt - S.warn, an = this.zustand === 'strahl' && t > -0.02 && t < S.laeuft + 0.35; if (!an) { if (this.strahlAn) { this.strahlAn = false; for (const k of B) this.wa.gib(k); } return; }
    if (!this.strahlAn) { this.strahlAn = true; for (const k of B) { k.frei = false; k.U.fluss.value = 8; k.U.kante.value = 0.35; k.U.kopf.value = 0.8; k.U.schaum.value = 1; k.U.saat.value = Math.random() * 7; k.U.alpha.value = 1; } }
    const q = this.strahlBahn(), a = this.mund(0.36), e = q.a.clone().addScaledVector(q.r, q.l), wand = q.l < S.laenge - 0.1; e.y = this.boden(e.x, e.z) + (wand ? 1.3 : 0.05); const vorn = klemm(t / 0.2, 0.04, 1), aus = klemm((t - S.laeuft) / 0.3, 0, 1), seit = V(q.r.z, 0, -q.r.x), z = this.uhr, zieh = (this.wa.zugW ??= q.w); this.wa.zugW += wd(q.w, zieh) * Math.min(1, dt * 9); const lag = -wd(q.w, this.wa.zugW);
    // Bogen aus dem Mund: nach vier Metern trifft er den Boden und schießt flach weiter
    const lang = Math.max(0.5, q.l - 0.9), hoch = a.y - this.p.y, fall = Math.min(4.1, lang * 0.75), punkt = (u, k = 0) => { const f = u * lang, p = a.clone().addScaledVector(q.r, f), bo = this.boden(p.x, p.z) + 0.22, v = klemm(f / fall, 0, 1); p.y = bo + hoch * (1 - v ** 1.45) + 0.10 * u * (1 + Math.sin(u * 13 - z * 19 + k * 2)); return p.addScaledVector(seit, lag * 1.2 * u * u * q.l * 0.4 + (0.10 + 0.14 * k) * u * Math.sin(u * 9 - z * 23 + k * 3.1)); };
    B.forEach((s, k) => { s.form(Array.from({ length: 12 }, (_, i) => punkt(Math.min(1, vorn) * i / 11, k)), u => (k ? 0.05 + 0.16 * u : 0.09 + 0.30 * u) * (1 - 0.6 * aus) + 0.01); s.U.von.value = aus; s.U.bis.value = 1; });
    if (!(dt > 0)) return; const M = this.wa.schlaege, viel = globalThis.HANDY ? 0.5 : 1, r = q.r.clone();
    for (let i = this.zahl('gischt', 60 * viel, dt); i > 0 && t < S.laeuft; i--) { const u = zw(0.12, vorn); M.setzen({ p: punkt(u), v: r.clone().multiplyScalar(zw(5, 9)).add(V(zw(-0.7, 0.7), zw(-0.6, 0.5), zw(-0.7, 0.7))), groesse: zw(0.6, 1.1) * (0.5 + 1.1 * u), dauer: zw(0.24, 0.42), fall: 3, ab: 0.12, dreh: 6, deck: 0.85 }); }
    if (vorn >= 1 && t < S.laeuft) { for (let i = this.zahl('prall', 15 * viel, dt); i > 0; i--) M.setzen({ p: e.clone().add(V(zw(-0.4, 0.4), zw(0.1, 0.5), zw(-0.4, 0.4))), v: V(zw(-2.5, 2.5), zw(1, 3.4), zw(-2.5, 2.5)).addScaledVector(q.r, wand ? -2 : 1), groesse: zw(1, 1.8), dauer: zw(0.35, 0.6), fall: 7, ab: 0.05, dreh: 6, deck: 0.9, frei: true }); if (!wand) for (let i = this.zahl('krone', 6, dt); i > 0; i--) this.wa.kronen.setzen({ p: V(e.x + zw(-0.4, 0.4), e.y - 0.05, e.z + zw(-0.4, 0.4)), groesse: zw(1.1, 1.7), breit: 1.3, dauer: 0.6 }); this.fx.splitter?.(e, { n: 3, farbe: GISCHT, tempo: 6, dauer: 0.7, groesse: 0.14, stoff: 'wasser' }); }
  }
  // wie viele Teilchen in diesem Bild bei n je Sekunde
  zahl(k, n, dt) { const Z = this.zaehler ||= {}; Z[k] = Math.min(8, (Z[k] || 0) + n * dt); const g = Math.floor(Z[k]); Z[k] -= g; return g; }
  tropfenBild(dt) {
    const K = this.wa.kugeln, da = this.zustand === 'regen' ? this.regenO.filter(q => this.zt < q.t && q.t - this.zt < W.regen.fall) : [];
    K.forEach((k, i) => { const q = da[i]; if (!q) { if (!k.frei) this.wa.gib(k); return; } if (k.frei) { k.frei = false; k.U.kante.value = 0.4; k.U.schaum.value = 1.2; k.U.wackel.value = 1.6; k.U.alpha.value = 1; k.U.saat.value = Math.random() * 7; } const u = (q.t - this.zt) / W.regen.fall, p = q.p.clone().add(V(0, 0.5 + 15 * u, 0)); k.form({ p, r: 0.4 }); k.mesh.scale.set(0.34, 0.56, 0.34);
      for (let n = this.zahl('r' + i, 60, dt); n > 0; n--) this.wa.schlaege.setzen({ p: p.clone().add(V(zw(-0.3, 0.3), zw(0, 1.8), zw(-0.3, 0.3))), v: V(zw(-0.5, 0.5), -14, zw(-0.5, 0.5)), groesse: zw(0.9, 1.5), dauer: zw(0.2, 0.32), ab: 0.08, dreh: 6, deck: 1 }); });
  }
  // Die Welle nach dem Bauchklatscher ist wirklich Wasser: ein Ring, der mit der Gefahr nach außen läuft
  wellenBild(dt) {
    const S = W.platsch, w = this.wa.wellen[0], r = this.ring ? S.von + (this.zt - S.warn) * S.tempo : 0, an = this.zustand === 'platsch' && r > S.von && r < S.bis; if (!an) { if (!w.frei) this.wa.gib(w); return; }
    if (w.frei) { w.frei = false; w.U.fluss.value = 2.2; w.U.kante.value = 0.3; w.U.schaum.value = 0.9; w.U.saat.value = Math.random() * 7; } const u = (r - S.von) / (S.bis - S.von); w.form({ m: this.ring.mitte, r, h: 0.85 * (1 - 0.45 * u), kipp: 0.7 }); w.mesh.position.y = 0; w.U.alpha.value = klemm((1 - u) / 0.3, 0, 1);
    { const m = this.ring.mitte, P = w.pos.array, z = w.NP + 1; for (let i = 0; i <= w.NA; i++) { const a = (i / w.NA - 0.5) * 2 * Math.PI, b = this.boden(m.x + Math.sin(a) * r, m.z + Math.cos(a) * r); for (let j = 0; j < z; j++) P[(i * z + j) * 3 + 1] += b; } }   // auf den Boden legen
    for (let i = this.zahl('kamm', 40, dt); i > 0; i--) { const a = zw(0, 6.28), p = V(this.ring.mitte.x + Math.sin(a) * r, 0, this.ring.mitte.z + Math.cos(a) * r); p.y = this.boden(p.x, p.z) + 0.6 * (1 - 0.4 * u); this.wa.schlaege.setzen({ p, v: V(Math.sin(a) * 7, 1, Math.cos(a) * 7), groesse: zw(0.7, 1.1), dauer: 0.35, fall: 4, ab: 0.1, dreh: 6, deck: 0.8 }); }
  }
  platztBild(n) {
    const N = this.N, p = N[n].localToWorld(V(0, -TIEFE[n], 0)), aus = p.clone().sub(this.p).setY(0).normalize(); N[n].visible = false; N[n + '_leer'].visible = true; this.spritzen(p, { krone: 3.4, n: 26, gross: 2.7, tempo: 5, tropfen: 80 }); this.spritzen(p, { n: 8, gross: 1.3, tempo: 5, richtung: aus, tropfen: 24 });
    this.fx.rauch?.(p, { n: 12, farbe: DUNST, groesse: 1.5, dauer: 1.9, tempo: 2 }); this.wackeln(p, 9, 28);
  }
  bauchBild() { const p = this.N.bauch.localToWorld(V(0, -0.1, 0.55)); this.spritzen(p, { krone: 2.2, n: 14, gross: 1.5, tempo: 5, richtung: this.vorn(), tropfen: 50 }); this.fx.blitz?.(p, '#b8c43a', 2.0, 0.28); this.fx.rauch?.(p, { n: 9, farbe: DUNST, groesse: 1.3, dauer: 1.8, tempo: 1.5 }); this.wackeln(p, 8, 28); }

  // Spritzer, Staub und Töne an festen Stellen der Bewegung (läuft bei jedem Spieler selbst)
  aufschlag(dt) {
    const Z = this.zustand, t = this.zt, vor = this.ztVor?.[0] === Z ? this.ztVor[1] : -1, bei = s => vor < s && t >= s && t - s < 0.3; this.ztVor = [Z, t]; if (!(dt > 0)) return; const o = { p: this.p };
    const platsch = (p, krone, n, gross, tempo) => this.spritzen(p.clone().setY(this.boden(p.x, p.z) + 0.3), { krone, n, gross, tempo, tropfen: n * 4 });
    if (Z === 'steigt') { if (bei(W.steigt.schrei)) { this.ton2('wtraeger_schrei', { ...o, pegel: 1.3 }); this.wackeln(this.p, 5, 26); } if (t > 1.6 && t < 3 && Math.random() < dt * 14) this.spritzen(this.mund(), { n: 1, gross: 0.55, tempo: 2.2, richtung: this.vorn(), tropfen: 4 }); }
    else if (Z === 'hieb') { if (bei(0.95)) this.ton2('wtraeger_schwung', { ...o, pegel: 1 }); if (bei(W.hieb.warn) && this.ziel_) { platsch(this.ziel_, 2.6, 9, 1.3, 4); this.fx.splitter?.(this.ziel_.clone().setY(this.ziel_.y + 0.15), { n: 18, farbe: STEIN, tempo: 5, dauer: 1, groesse: 0.1, stoff: 'stein' }); this.ton2('wtraeger_schlag', { p: this.ziel_, pegel: 1.4 }); this.wackeln(this.ziel_, 9, 26); } }
    else if (Z === 'kreisel') { for (const s of [0.95, 1.35, W.kreisel.warn + 0.25, W.kreisel.warn + 0.75]) if (bei(s)) this.ton2('wtraeger_schwung', { ...o, pegel: s > W.kreisel.warn ? 1.25 : 0.7, tief: s > W.kreisel.warn ? 2 : 0 }); if (t > W.kreisel.warn && t < W.kreisel.warn + W.kreisel.schwung && this.eimer) { const p = this.eimer.p.clone().addScaledVector(UNTEN.clone().applyQuaternion(this.eimer.q), 0.9); for (let i = this.zahl('eimer', 26, dt); i > 0; i--) this.spritzen(p, { n: 1, gross: 0.9, tempo: 2.4, tropfen: 3 }); } }
    else if (Z === 'strahl') { if (bei(W.strahl.warn - 0.05)) this.ton2('wtraeger_strahl', { ...o, pegel: 1.2 }); if (bei(W.strahl.warn)) this.wackeln(this.p, 4, 22); if (t > W.strahl.warn + W.strahl.laeuft && t < W.strahl.dauer - 0.3 && Math.random() < dt * 9) this.spritzen(this.mund(), { n: 1, gross: 0.4, tempo: 0.7, tropfen: 2 }); }
    else if (Z === 'platsch') { if (bei(W.platsch.warn)) { const m = this.welt2(0, W.platsch.ort); platsch(m, 3.6, 16, 1.8, 6); this.staub(m, 14, 2.2); this.ton2('wtraeger_platsch', { p: m, pegel: 1.5 }); this.wackeln(m, 13, 32); } if (bei(3.0)) this.ton2('wtraeger_gurgeln', { ...o, pegel: 0.8 }); }
    else if (Z === 'regen') { if (t > W.regen.warn && t < W.regen.warn + 1.1) for (const n of SCHLAEUCHE) if (!this.ziel[n].tot && Math.random() < dt * 26) this.wa.schlaege.setzen({ p: this.N[n].localToWorld(V(0, 0.4, 0.05)), v: V(zw(-1.2, 1.2), zw(9, 13), zw(-1.2, 1.2)), groesse: zw(0.7, 1.2), dauer: zw(0.4, 0.6), fall: 8, ab: 0.05, dreh: 6, deck: 0.95 }); if (bei(W.regen.warn)) this.ton2('wtraeger_spritzer', { ...o, pegel: 1.2 }); (this.regenO || []).forEach(q => { if (vor < q.t && t >= q.t && t - q.t < 0.3) { platsch(q.p, 2.1, 5, 1.1, 3.4); this.ton2('wtraeger_spritzer', { p: q.p, pegel: 0.9, tief: 2 }); this.wackeln(q.p, 3, 10); } }); }
    else if (Z === 'trinken') { if (bei(W.trinken.von)) this.ton2('wtraeger_trinken', { ...o, pegel: 1.1 }); if (bei(W.trinken.von + 1.9)) this.ton2('wtraeger_trinken', { ...o, pegel: 1.1 }); if (t > W.trinken.von && t < W.trinken.bis && Math.random() < dt * 6) this.spritzen(this.mund(), { n: 1, gross: 0.7, tempo: 1.8, tropfen: 4 }); }
    else if (Z === 'taumeln') { if (bei(0.72)) { this.staub(this.p, 8, 1.5); this.ton2('wtraeger_tritt', { ...o, pegel: 1.3, tief: 3 }); this.wackeln(this.p, 6, 22); } }
    else if (Z === 'tot') { if (bei(0.95)) { const p = this.N.bauch.localToWorld(V(0, -0.1, 0.5)); this.spritzen(p, { krone: 3.2, n: 22, gross: 2.1, tempo: 6, tropfen: 80 }); this.spritzen(p, { n: 10, gross: 1.5, tempo: 6, richtung: this.vorn(), tropfen: 30 }); this.fx.rauch?.(p, { n: 14, farbe: DUNST, groesse: 1.8, dauer: 2.2, tempo: 2 }); this.wackeln(p, 12, 34); } if (bei(1.68)) { platsch(this.p, 1.8, 6, 1.2, 3); this.wackeln(this.p, 8, 28); } if (bei(2.88)) { const q = this.welt2(0, 1.6); platsch(q, 3, 12, 1.7, 5); this.staub(q, 12, 2); this.wackeln(q, 12, 34); } }
    if (this.weg.bauch && !this.tot && Math.random() < dt * 5) this.fx.splitter?.(this.N.bauch.localToWorld(V(zw(-0.05, 0.05), zw(-0.35, 0), 0.5)), { n: 3, farbe: '#8d9a2c', tempo: 0.6, dauer: 0.9, groesse: 0.12, stoff: 'wasser' });
    if (this.heil && (Z === 'gehen' || Z === 'holen') && Math.random() < dt * 1.6) { const n = SCHLAEUCHE.filter(k => !this.ziel[k].tot)[Math.random() * this.heil | 0]; this.fx.splitter?.(this.N[n].localToWorld(V(0, -TIEFE[n] * 1.5, 0)), { n: 3, farbe: FAUL, tempo: 0.5, dauer: 0.9, groesse: 0.05, stoff: 'wasser' }); }
  }
  // Ton, den jeder selbst aus der Bewegung auslöst (reist nicht im Stand)
  ton2(n, o) { const e = this.ev; this.ev = []; const N = this.netz; this.netz = null; this.ton(n, o); this.netz = N; this.ev = e; }
  zieleNachfuehren() {
    const N = this.N, z = this.ziel, ruht = this.zustand === 'ruht'; for (const q of this.alle) q.zu = ruht; z.kern.zu ||= !this.offen;
    z.leib.p.copy(this.p); N.koerper.localToWorld(z.leib.rumpf.set(0, 0.3, 0.05)); N.brust.localToWorld(z.leib.kopf.set(0, 1.4, 0));
    const stelle = (q, k, a) => { k.localToWorld(q.rumpf.copy(a)); q.kopf.copy(q.rumpf); const y = this.boden(q.rumpf.x, q.rumpf.z); if (q.rumpf.y - y < W.reicht) q.p.set(q.rumpf.x, y, q.rumpf.z); else q.p.copy(q.rumpf); };
    for (const n of SCHLAEUCHE) stelle(z[n], N[n], V(0, -TIEFE[n], 0)); stelle(z.kern, N.koerper, V(0, 0.2, 0.6));
  }
  zeichnen(dt) {
    this.aufschlag(dt); const Z = this.zustand, t = this.zt, w = this.warn, K = w.kreis; K.an = false; w.innen.an = false;
    const kreis = (p, r, u) => { K.an = u >= 0 && u < 1.1; K.p.copy(p); K.r = r; K.u = klemm(u, 0, 1); };
    if (Z === 'hieb' && this.ziel_) kreis(this.ziel_, W.hieb.r, t / W.hieb.warn); else if (Z === 'platsch' && !this.ring) kreis(this.welt2(0, W.platsch.ort + (t < W.platsch.warn - 0.4 ? W.platsch.vor * 0.7 : 0)), W.platsch.r, t / W.platsch.warn); else if (Z === 'kreisel' && t < W.kreisel.warn + W.kreisel.schwung) { kreis(this.p, W.kreisel.aussen, t / (W.kreisel.warn + 0.1)); w.innen.an = true; w.innen.p.copy(this.p); w.innen.r = W.kreisel.innen; w.innen.kraft = 1.1; }
    const R0 = w.ring; R0.an = Z === 'platsch' && !!this.ring; if (R0.an) { R0.r = W.platsch.von + (t - W.platsch.warn) * W.platsch.tempo; if (R0.r > W.platsch.bis) R0.an = false; R0.p.copy(this.ring.mitte); R0.kraft = 1.3 * (1 - glatt((R0.r - W.platsch.bis + 3) / 3)); }
    const B = w.bahn; B.an = Z === 'strahl' && t > 0.35 && t < W.strahl.warn + W.strahl.laeuft; if (B.an) { const q = this.strahlBahn(); B.p.copy(q.a); B.blick = q.w; B.laenge = q.l; B.u = klemm((t - 0.35) / (W.strahl.warn - 0.35), 0, 1); }
    w.tropfen.forEach((k, i) => { const q = Z === 'regen' && this.regenO[i]; k.an = !!q && t < q.t; if (k.an) { k.p.copy(q.p); k.r = W.regen.r; k.u = klemm(1 - (q.t - t) / W.regen.fall, 0, 1); } });
    // Leuchten: der aufgerissene Bauch pocht gelbgrün, die Schläuche glimmen schwach und werden heller, je näher sie dem Platzen sind
    const puls = 0.82 + 0.18 * Math.sin(this.uhr * 2.2), lauf = Math.max(this.ziel.leib.leuchten, this.ziel.kern.leuchten), soll = this.tot ? Math.max(0, 1 - t) : this.weg.bauch ? 4.5 * puls + (Z === 'strahl' ? 0.8 : 0) : (Z === 'strahl' && t < W.strahl.warn ? 0.7 * t / W.strahl.warn : 0) + (this.phase2 ? 0.6 : 0.07); this.hell = (this.hell ?? 0) + (soll - (this.hell ?? 0)) * Math.min(1, dt * 7); if (this.haut) this.haut.emissiveIntensity = this.hell + lauf * 0.6;
    if (this.wunde) { this.wunde.visible = !!this.weg.bauch; this.wunde.material.emissiveIntensity = 0.25 + this.hell * 0.17 + this.ziel.kern.leuchten * 1.2; }
    if (this.balg) for (const n of SCHLAEUCHE) { const q = this.ziel[n]; this.balg[n].emissiveIntensity = Z === 'ruht' ? 0.04 : 0.10 + 0.45 * (1 - q.wert / q.voll) * puls + q.leuchten * 1.2; }
    this.leisteZeichnen(dt);
  }
}
