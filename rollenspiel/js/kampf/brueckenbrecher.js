// Der Brückenbrecher (Insel 8): wandelnder Käfig aus Balken und Eisen auf vier Beinen, vorn ein Rammbock an zwei Ketten, oben das Blutgefäß.
// Er steigt nach der zweiten Welle aus der Lücke der Brücke. Gerüst, Netz und Gang: riese.js. Hier stehen Werte, Angriffe, Kurven und Teile.
// Schwachstellen: kette_l, kette_r (Glasbolzen, an denen der Rammbock hängt), gefaess (Blutglas; steht er, nur aus der Ferne, liegt er
// vorn, auch für die Klinge), leib (Holz und Eisen, gepanzert).
// Eine Kette ab: der Rammbock hängt schief und trifft nur noch halb. Beide ab: er fällt, der Brecher bricht vorn ein (knien).
// Zweite Hälfte (halbes Leben): er reißt sich los, wirft Gitter und Schulterplatten ab und kämpft mit den Fäusten: Pranke, Pflasterwurf, Sprung.
// Zustände: ruht → steigt → gehen ↔ hieb | stampf | ansturm → stecken | pranke | wurf | sprung | knien | taumeln | phase; tot
import * as T from 'drei';
import { Riese, V, r2, wd, klemm, glatt } from './riese.js?v=n0.121';
import { RiesenPose, kurvenFuellen } from './riesenpose.js?v=n0.121';

export const W = {
  titel: 'Der Brückenbrecher', ruht: 'sinkt zurück in die Lücke', leben: 1100, mehrSpieler: 0.6, zweite: 0.5, xp: 420,
  panzer: 0.3, panzerOffen: 0.75, giftPanzer: 0.7, brandPanzer: 0.5,               // Holz: Gift zieht ein, Feuer frisst
  gefaess: 1.0, gefaessTief: 1.5, kette: 95, ketteAnteil: 0.5,
  gift: 0.85, kugel: 1.25, zauber: 1.0,
  gehen: 2.1, drehen: 1.25, nah: 3.4, trittTon: 'brecher_tritt', trittTief: 0,
  steigt: { dauer: 4.5, schlag: 0.95, radius: 2.8, schaden: 15, wucht: 2.4 },
  hieb: { weite: 5.0, winkel: 0.42, warn: 1.12, breite: 1.75, laenge: 3.7, vor: 1.3, schaden: 28, wucht: 2.6, dauer: 2.1, pause: 2.6, schief: 22 },
  stampf: { weite: 6.5, warn: 1.08, r: 2.3, schaden: 22, welle: 13, tempo: 9.5, von: 1.4, bis: 14, breite: 0.9, wucht: 2.0, dauer: 2.2, pause: 11 },
  ansturm: { min: 6, warn: 1.05, ziel: 0.4, tempo: 10.5, max: 17, breite: 1.9, schaden: 32, wucht: 3.0, stecken: 3.1, pause: 10 },
  pranke: { weite: 4.3, warn: 0.92, ziel: 0.36, r: 1.6, schaden: 14, wucht: 1.4, dauer: 1.85, pause: 4.6 },
  wurf: { min: 6, fern: 14, warn: 1.15, flug: 0.85, r: 2.3, schaden: 23, wucht: 1.8, dauer: 2.45, pause: 7 },
  sprung: { min: 4.5, dicht: 4, max: 14, warn: 0.85, ziel: 0.6, flug: 0.62, r: 2.9, schaden: 28, wucht: 2.6, dauer: 3.5, pause: 11 },
  knien: 6.0, taumeln: 3.0, taumelPause: 16, phase: 2.6,
};
const ZUSTAND = ['ruht', 'steigt', 'gehen', 'hieb', 'stampf', 'ansturm', 'stecken', 'pranke', 'wurf', 'sprung', 'knien', 'taumeln', 'phase', 'tot'];
const LAND = W.sprung.warn + W.sprung.flug;
const TIEF = { stecken: [0.15, W.ansturm.stecken - 0.4], knien: [0.4, W.knien - 0.7], sprung: [LAND + 0.1, W.sprung.dauer - 0.35], taumeln: [0.3, W.taumeln - 0.4] };   // Gefäß vorn unten: auch der Nahkampf erreicht es
const HOCH = new T.Vector3(0, 1, 0);
const GRIFF = 4.9, FORT = 5.09;   // knien: da greift er den abgefallenen Rammbock, da lässt er ihn fliegen
const FL = 0.898, GH = 0.22;   // Rammbock: Pendellänge, halbe Dicke
// Vorderseite von Käfig und Fallgitter im Raum des Körpers [y, z], von unten nach oben: davor bleibt der Rammbock in jeder Haltung liegen
const FRONT = [[-1.17, 0.3], [-0.95, 0.58], [-0.81, 0.75], [-0.35, 0.77], [-0.33, 0.88], [0.02, 0.88], [0.2, 0.77], [1.1, 0.66]];
// Wie weit ein Punkt (y, z) im Raum des Körpers heraus muss, damit r m Platz zur Vorderseite bleiben: [dy, dz] oder null
const vorDieFront = (y, z, r) => {
  let best = 1e9, by = 0, bz = 0, innen = false;
  for (let i = 1; i < FRONT.length; i++) {
    const [y0, z0] = FRONT[i - 1], [y1, z1] = FRONT[i], ey = y1 - y0, ez = z1 - z0, u = klemm(((y - y0) * ey + (z - z0) * ez) / (ey * ey + ez * ez), 0, 1), qy = y0 + ey * u, qz = z0 + ez * u, d = Math.hypot(y - qy, z - qz);
    if (y > y0 && y <= y1) innen = z < z0 + (z1 - z0) * (y - y0) / ey; if (d < best) { best = d; by = qy; bz = qz; }
  }
  if (!innen && best >= r) return null; const l = best || 1, s = innen ? -(r + best) / l : (r - best) / l; return best < 1e-6 ? [0, r] : [(y - by) * s, (z - bz) * s];
};

// ---------- Kurven ----------
// Zusätzliche Kanäle: ra Winkel des Rammbocks (rad, vor +), rk wie fest er geführt wird (1/s², 0 = hängt frei), hf/hu/hr für die Pranke
// (frei, ausgeholt → unten, Rolle zur Seite), wf/wu für die Hand, die den losen Rammbock wegwischt (frei, innen → außen)
const STAND = { x: 0, h: 2.12, z: 0, n: 0.03, r: 0, g: 0, lf: 0, lx: -1.7, ly: 1.4, lz: 1.6, rf: 0, rx: 1.7, ry: 1.4, rz: 1.6, ra: 0, rk: 0, hf: 0, hu: 0, wf: 0, wu: 0 };
const beide = (x, y, z, f = 1) => ({ lf: f, lx: -x, ly: y, lz: z, rf: f, rx: x, ry: y, rz: z });
const TIEFE = { h: 1.07, n: 0.7, z: 0.35 };
export const KURVEN = kurvenFuellen({
  ruht: [[0, { h: -4.5, z: -5 }]],
  steigt: [[0, { h: -5, z: -5.2, n: -0.2, ...beide(1.5, -1.2, -3.4) }], [0.62, { h: -3.4, rf: 1, ry: 2.0, rz: -3.0, ly: 0.4, lz: -3.2 }], [0.95, { h: -2.6, ry: 0.42, rz: -1.9 }, 'in'],
    [1.12, { ly: 2.1, lz: -2.9, r: 0.12 }], [1.42, { h: -2.0, ly: 0.42, lz: -1.8, r: -0.04 }, 'in'], [1.8, { h: -1.9, n: 0.1, r: 0 }], [2.55, { h: 0.5, z: -3.5, n: 0.34 }], [3.0, { h: 1.35, z: -1.9, n: 0.3 }],
    [3.3, { h: 1.7, z: -0.6, n: 0.12, lf: 0, rf: 0 }], [3.6, { h: 2.0, z: 0, n: 0.15 }], [3.85, { h: 2.42, n: -0.24 }], [4.3, { h: 2.36, n: -0.2 }], [4.5, { h: 2.12, n: 0.03 }]],
  gehen: [[0, {}]],
  hieb: [[0, {}], [0.35, { h: 1.96, n: 0.1, ra: 0.6, rk: 60 }], [0.86, { h: 2.36, n: -0.36, z: -0.3, ra: -0.3, rk: 40 }], [W.hieb.warn, { h: 1.86, n: 0.34, z: 0.8, ra: 1.3, rk: 260 }, 'in'], [1.35, { h: 1.9, n: 0.26, z: 0.7, ra: 0.9, rk: 40 }, 'aus'], [1.75, { h: 2.1, n: 0.05, z: 0.1, ra: 0, rk: 0 }], [2.1, {}]],
  stampf: [[0, {}], [0.3, { h: 1.92, n: 0.16, z: -0.1 }], [0.72, { h: 2.52, n: -0.6, z: -0.72, ...beide(1.8, 3.5, 1.25) }], [0.88, { h: 2.6, n: -0.64, ly: 3.75, ry: 3.75 }], [W.stampf.warn, { h: 1.72, n: 0.3, z: 0.25, ra: 0.7, rk: 160, ...beide(1.94, 0.4, 1.5) }, 'in'], [1.45, { h: 1.74, n: 0.28, ra: 0.3, rk: 30 }], [1.8, { h: 1.95, n: 0.12, z: 0.1, lf: 0, rf: 0, ra: 0, rk: 0 }], [2.2, { h: 2.12, n: 0.03, z: 0 }]],
  ansturm: [[0, {}], [0.45, { h: 1.86, n: 0.02, z: -0.3, ra: 0.6, rk: 60 }], [0.95, { h: 1.78, n: -0.06, z: -0.42, ra: 0.95, rk: 120 }], [1.25, { h: 1.92, n: 0.24, z: 0.25, ra: 1.12, rk: 160 }], [3.5, {}]],
  stecken: [[0, { h: 1.7, n: 0.35, z: 0.4, ra: 1.3, rk: 160 }], [0.16, { ...TIEFE, h: 0.98, n: 0.78, ra: 1.5, rk: 120 }, 'in'], [0.5, { ...TIEFE }], [1.6, { ...TIEFE, n: 0.66, r: 0.03 }], [2.5, { ...TIEFE, r: -0.03 }], [W.ansturm.stecken, { h: 2.0, n: 0.05, z: 0, r: 0, ra: 0, rk: 0 }]],
  knien: [[0, {}], [0.32, { ...TIEFE, h: 0.96, n: 0.8 }, 'in'], [0.7, { ...TIEFE }], [2.4, { ...TIEFE, r: 0.05, n: 0.66 }], [4.2, { ...TIEFE, r: -0.04 }], [4.75, { ...TIEFE, wf: 1, h: 1.12 }], [4.9, { n: 0.62 }], [5.2, { ...TIEFE, h: 1.2, n: 0.56, wu: 1 }, 'in'], [5.6, { h: 1.7, n: 0.25, wf: 0 }], [W.knien, { h: 2.0, n: 0.03, z: 0, r: 0 }]],
  taumeln: [[0, {}], [0.3, { h: 1.5, n: 0.35, r: 0.12 }], [0.8, { h: 1.2, n: 0.62, z: 0.3, r: -0.08 }], [1.6, { r: 0.08 }], [2.4, { r: -0.04 }], [W.taumeln, { h: 2.05, n: 0.03, z: 0, r: 0 }]],
  phase: [[0, {}], [0.4, { h: 1.7, n: 0.34, r: 0.1, ...beide(0.95, 2.3, 1.7) }], [0.95, { h: 2.55, n: -0.42, z: -0.45, r: -0.08, ...beide(1.95, 3.6, 0.9) }, 'aus'], [1.9, { h: 2.6, n: -0.46, r: 0.03, ...beide(2.0, 3.7, 0.8) }], [2.25, { h: 1.9, n: 0.2, z: 0.1, lf: 0, rf: 0 }, 'in'], [W.phase, { h: 2.12, n: 0.03, z: 0, r: 0 }]],
  pranke: [[0, {}], [0.52, { h: 2.36, n: -0.24, z: -0.25, hf: 1, hu: 0, r: 0.13, g: 0.28 }], [0.74, { h: 2.4, n: -0.27 }], [W.pranke.warn, { h: 1.86, n: 0.24, z: 0.35, hu: 1, r: -0.08, g: -0.2 }, 'in'], [1.3, { h: 1.86, n: 0.26 }], [1.6, { h: 2.05, n: 0.08, z: 0.05, hf: 0, r: 0, g: 0 }], [1.85, { h: 2.12, n: 0.03, z: 0 }]],
  wurf: [[0, {}], [0.4, { h: 1.72, n: 0.4, z: 0.3, ...beide(0.74, 0.42, 1.95) }], [0.55, { n: 0.42 }], [0.98, { h: 2.5, n: -0.42, z: -0.5, ...beide(0.80, 3.95, 1.0) }], [W.wurf.warn, { h: 2.1, n: 0.12, z: 0.45, ...beide(0.74, 3.45, 2.3) }, 'in'], [1.32, { h: 1.92, n: 0.26, ...beide(0.8, 1.9, 2.4) }], [1.7, { h: 2.0, n: 0.12, z: 0.1, lf: 0, rf: 0 }], [2.45, { h: 2.12, n: 0.03, z: 0 }]],
  sprung: [[0, {}], [0.4, { h: 1.62, n: 0.12, z: -0.4 }], [0.74, { h: 1.42, n: 0.04, z: -0.6 }], [W.sprung.warn, { h: 2.1, n: -0.3, z: 0 }, 'in'], [1.1, { h: 2.4, n: -0.42, ...beide(1.4, 3.4, 1.3) }], [1.32, { h: 2.3, n: 0 }], [LAND, { h: 1.3, n: 0.5, z: 0.1, ...beide(1.55, 0.42, 1.35) }, 'in'], [1.75, { ...TIEFE, h: 1.0 }], [2.4, { ...TIEFE, r: 0.03 }], [3.05, { ...TIEFE, r: 0, lf: 0, rf: 0 }], [W.sprung.dauer, { h: 2.05, n: 0.05, z: 0 }]],
  tot: [[0, {}], [0.3, { h: 2.36, n: -0.3, r: 0.06, z: -0.1 }, 'aus'], [0.75, { h: 1.9, n: -0.1, r: 0.1 }], [1.35, { h: 0.86, n: 0.24, r: 0.09, z: 0.35 }, 'in'], [1.6, { h: 0.92, n: 0.22 }], [1.85, { h: 0.84, n: 0.25, r: 0.1 }, 'in'], [9, {}]],
}, STAND);
const AUFPRALL = { hieb: [[W.hieb.warn, 0.7, 0.9, 0.02]], stampf: [[W.stampf.warn, 2.0, 0.5, 0.045]], stecken: [[0.02, 1.8, 0.9, 0.05]], knien: [[0.3, 1.8, 0.4, 0.035]], pranke: [[W.pranke.warn, 1.0, 0.4, 0.025]], sprung: [[LAND, 2.4, 0.6, 0.05]], tot: [[1.34, 1.8, 0.3, 0.05], [1.84, 0.8, 0.1, 0.02]], steigt: [[0.95, 0.8, 0, 0.02], [1.42, 0.8, 0, 0.02], [3.55, 1.2, 0.3, 0.02]] };

const TEILE = { leib: 1.6, gefaess: 0.75, kette_l: 0.55, kette_r: 0.55 };
const ART = {
  W, zustaende: ZUSTAND, teile: TEILE, vorsatz: 'bb_', modell: new URL('../../../modelle/figuren56/brueckenbrecher.glb', import.meta.url).href,
  glanz: { gefaess: 'gefaess', kette_l: 'kette_l', kette_r: 'kette_r' }, huelle: /holz/, lose: ['ramme', 'tor', 'schild_l', 'schild_r', 'kette_l', 'kette_r'],
  punkte: 'Ketten <q data-t="kette_l"></q><q data-t="kette_r"></q>',
};

export class Brueckenbrecher extends Riese {
  constructor(o) {
    super(o, ART);
    this.haltung = new RiesenPose({ stand: STAND, kurven: KURVEN, aufprall: AUFPRALL, hart: ['stecken', 'knien', 'tot', 'phase'], atem: { gehen: [1.7, 0.02], knien: [4.2, 0.022], stecken: [4.4, 0.02], taumeln: [5, 0.02], tot: [1, 0] },
      zittern: (Z, t) => (Z === 'taumeln' ? 2.2 * Math.max(0, 1 - t / 2.6) : Z === 'phase' ? (t < 1.9 ? 1 : 0) : Z === 'steigt' ? (t > 1.5 && t < 3 ? 0.7 : 0) : Z === 'tot' ? (t < 0.8 ? 1.6 : 0) : Z === 'ansturm' && t < W.ansturm.warn ? 0.6 : 0) });
    this.rm = { p: V(), v: V(), da: false, s: 0, gier: 0, aus: { x: 0, z: 0, g: 0 } };
  }
  gliederBauen() {
    const L = [];
    for (const [s, v] of [['l', -1], ['r', 1]]) {
      L.push(this.glied({ n: 'arm_' + s, fuss: 'hand_' + s, l1: 1.5, l2: 1.42, heim: [1.88 * v, 0.4], sohle: 0.384, pol: [0.75 * v, 0, -1], vorn: true, hand: s }),
        this.glied({ n: 'bein_' + s, fuss: 'fuss_' + s, l1: 0.86, l2: 0.86, heim: [1.06 * v, -0.95], sohle: 0.326, pol: [0.5 * v, 0, 1], vorn: false }));
    }
    return L;
  }
  colliderBauen() {
    const N = this.N, F = (...a) => this.form(...a);
    F('leib', N.koerper, 0.52, [-0.45, 0.3, 0], [0.45, 0.3, 0]); F('leib', N.koerper, 0.5, [-0.45, -0.18, 0], [0.45, -0.18, 0]);
    for (const s of ['l', 'r']) {
      F('leib', N['arm_' + s + '_o'], 0.25, [0, -0.1, 0], [0, -1.4, 0]); F('leib', N['arm_' + s + '_u'], 0.27, [0, 0, 0], [0, -1.35, 0]);
      F('leib', N['bein_' + s + '_o'], 0.22, [0, -0.1, 0], [0, -0.8, 0]); F('leib', N['bein_' + s + '_u'], 0.24, [0, 0, 0], [0, -0.85, 0]);
      F('kette_' + s, N['kette_' + s], 0.27, [0, 0, 0.05]); F('kette_' + s, N['kette_' + s], 0.13, [0, -0.2, 0], [0, -0.8, 0]);
    }
    F('leib', N.ramme, 0.24, [-1.1, 0, 0], [1.1, 0, 0], () => !N.ramme.userData.fall); F('gefaess', N.gefaess, 0.5, [0, 0.40, 0]);
  }
  warnBauen() {
    const Z = this.fx.zeichen; this.warn = { kreis: Z.neu({ art: 'warn', r: 2 }), ring: Z.neu({ art: 'welle', farbe: '#e0a050' }), hieb: Z.neu({ art: 'bahn' }), bahn: Z.neu({ art: 'bahn', breite: W.ansturm.breite * 2 }) };
  }
  neu() {
    Object.assign(this, { ziel_: null, sturm: null, ring: null, getroffen: null, seite: 1, stein: null, luft: 0, taumelBis: 0, ansage: false, geborsten: false });
    this.aus = { l: false, r: false, ramme: false, fort: false, phase: false }; this.T = { hieb: 0.6, stampf: 6, ansturm: 4, pranke: 0.5, wurf: 2.5, sprung: 5 }; this.schrittAus = [0, 0, 0, 0]; this.rm.da = false; this.rm.s = 0; this.rm.gier = 0; this.rm.aus = { x: 0, z: 0, g: 0 };
    for (const z of this.alle) z.wert = z.voll = z.name.startsWith('kette') ? W.kette : 1; this.N.stein.visible = false;
    this.N.gefaess.traverse(o => { if (o.isMesh && /glas|ader/.test(o.material.name)) o.visible = true; });
  }
  get sichtbar() { return !(this.zustand === 'ruht' || this.zustand === 'fertig' || (this.zustand === 'steigt' && this.zt < 0.4)); }
  get unverwundbar() { return this.zustand === 'steigt' && this.zt < 2.4; }
  get ramme() { return !this.phase2 && !(this.ziel.kette_l.tot && this.ziel.kette_r.tot); }
  get tief() { const t = TIEF[this.zustand]; return !!t && this.zt > t[0] && this.zt < t[1]; }
  get zahl() { return +this.ziel.kette_l.tot + +this.ziel.kette_r.tot; }

  // ---------- Ablauf ----------
  erwachen() {
    if (this.zustand !== 'ruht' || this.tot || this.gast) return;
    this.kampf = true; this.setze('steigt'); this.haltung.neu(); this.getroffen = null; this.p.copy(this.start); this.blick = this.startBlick;
    this.ton('brecher_stein', { pegel: 0.8, tief: 3 }); this.ton('brecher_aechzen', { nach: 0.3, pegel: 0.9 }); this.melden(W.titel, 'Etwas steigt aus der Lücke');
  }
  denken(dt, { lebend, ziel, d, winkel }) {
    const t = this.zt, f = dt * (this.phase2 ? 1.25 : 1) * (1 + 0.1 * (this.spieler - 1)); for (const k in this.T) this.T[k] -= f;
    const w = Math.abs(winkel), bald = (n, s) => { this.T[n] = W[n].pause; this.setze(n); this.getroffen = null; if (s) this.ton(...s); };
    switch (this.zustand) {
      case 'steigt': {
        const S = W.steigt; if (t >= S.schlag && !this.getroffen) { this.getroffen = new Set(); this.kreis(V(this.p.x, this.p.y, this.p.z - 1.9), S.radius, S.schaden, S.wucht, lebend, V(0, 0, 1.2)); }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'gehen': {
        this.drehen(dt, this.zu(ziel.fuss)); const F = this.T, hinten = w > 1.5;
        if (this.ramme && F.ansturm < 0 && d > W.ansturm.min && w < 0.6 && this.sturmPlanen(ziel)) { bald('ansturm', ['brecher_aechzen', { pegel: 1.1 }]); break; }
        if (this.phase2 && F.sprung < 0 && d < W.sprung.max && (d > W.sprung.min || F.sprung < -W.sprung.dicht)) {   // steht der Held dicht an ihm, springt er etwas später trotzdem: danach liegt das Gefäß auch für den Nahkampf offen
          bald('sprung', ['brecher_aechzen', { pegel: 1.2 }]); this.von = this.p.clone(); this.ziel_ = this.landeplatz(ziel); break; }
        if (F.stampf < 0 && (d < W.stampf.weite || (hinten && d < 6))) { bald('stampf', ['brecher_aechzen', { pegel: 1 }]); this.ring = null; break; }
        if (this.ramme && F.hieb < 0 && d < W.hieb.weite && w < W.hieb.winkel) { bald('hieb', ['brecher_kette', { pegel: 1 }]); break; }
        if (F.wurf < 0 && w < 0.8 && d > W.wurf.min && (!this.ramme || d > W.wurf.fern || !this.imFeld(ziel.fuss.x, ziel.fuss.z, -1))) { bald('wurf', ['brecher_stein', { pegel: 0.9, nach: 0.35 }]); this.ziel_ = ziel.fuss.clone(); break; }
        if (F.pranke < 0 && F.hieb < 1.6 && d < W.pranke.weite && (!this.ramme || w > W.hieb.winkel) && w < 2.0) { bald('pranke', ['brecher_aechzen', { pegel: 0.7 }]); this.seite = Math.sin(winkel) > 0 ? 1 : -1; if (Math.abs(winkel) < 0.3) this.seite = this.uhr % 2 < 1 ? 1 : -1; this.ziel_ = this.greifbar(ziel.fuss); break; }
        // gehen: heran, solange er weit weg ist; steht der Held unter ihm, weicht er einen Schritt
        const v = W.gehen * (this.phase2 ? 1.25 : 1) * (this.langsamBis > this.uhr ? 0.6 : 1) * (d > W.nah ? klemm((d - W.nah) / 1.5, 0.3, 1) * Math.max(0, Math.cos(winkel)) : d < 2 ? -0.5 : 0);
        if (v) this.schieben(this.vorn().multiplyScalar(v * dt), 2.2, 1.6); break;
      }
      case 'hieb': {
        const S = W.hieb; if (t < 0.5) this.drehen(dt, this.zu(ziel.fuss), 0.7); else if (t > S.warn - 0.24 && t < S.warn) this.schieben(this.vorn().multiplyScalar(S.vor / 0.24 * dt), 2.2, 1.6);   // wirft sich hinein
        if (t >= S.warn && !this.getroffen) { this.getroffen = new Set(); const s = this.schief; this.streifen(this.welt2(s, 0), this.vorn(), S.laenge, s ? 1.05 : S.breite, s ? S.schief : S.schaden, S.wucht, lebend, this.getroffen); }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'stampf': {
        const S = W.stampf; if (t < 0.5) this.drehen(dt, this.zu(ziel.fuss), 0.7);
        if (t >= S.warn) {
          if (!this.ring) { const m = this.welt2(0, 1.5); this.ring = { mitte: m, getroffen: new Set() }; for (const h of lebend) if (Math.hypot(h.fuss.x - m.x, h.fuss.z - m.z) < S.r && this.amBoden(h)) this.ring.getroffen.add(h.id ?? 'ich'); this.kreis(m, S.r, S.schaden, S.wucht, lebend); }
          const r = S.von + (t - S.warn) * S.tempo; if (r < S.bis) this.welle(this.ring, r, S.breite, S.welle, 1.2, lebend);
        }
        if (t > Math.max(S.dauer, S.warn + (S.bis - S.von) / S.tempo)) { this.ring = null; this.setze('gehen'); } break;
      }
      case 'ansturm': {
        const S = W.ansturm, B = this.sturm; if (!B) { this.setze('gehen'); break; }
        if (t < S.warn) { if (t < S.ziel) this.sturmPlanen(ziel); this.drehen(dt, Math.atan2(B.r.x, B.r.z), 2.2); break; }
        const l = B.weg, v = S.tempo * klemm((t - S.warn) / 0.25, 0.25, 1), s = Math.min(v * dt, B.weite - l); B.weg += s; this.p.addScaledVector(B.r, s); this.p.y = this.boden(this.p.x, this.p.z); this.blick += wd(Math.atan2(B.r.x, B.r.z), this.blick) * Math.min(1, dt * 12);
        this.getroffen ||= new Set(); this.streifen(this.p, B.r, 2.5, S.breite, S.schaden, S.wucht, lebend, this.getroffen);
        if (B.weg >= B.weite - 0.01) { this.sturm = null; this.setze('stecken'); } break;
      }
      case 'stecken': if (t > W.ansturm.stecken) this.setze('gehen'); break;
      case 'pranke': {
        const S = W.pranke; if (t < S.ziel) this.ziel_ = this.greifbar(ziel.fuss);
        if (t >= S.warn && !this.getroffen) { this.getroffen = new Set(); this.kreis(this.ziel_, S.r, S.schaden, S.wucht, lebend, this.vorn().multiplyScalar(0.6)); }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'wurf': {
        const S = W.wurf; if (t < S.warn - 0.2) { this.drehen(dt, this.zu(ziel.fuss), 0.8); this.ziel_.copy(ziel.fuss); this.ziel_.y = this.boden(ziel.fuss.x, ziel.fuss.z); }
        if (t >= S.warn + S.flug && !this.getroffen) { this.getroffen = new Set(); this.kreis(this.ziel_, S.r, S.schaden, S.wucht, lebend); }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'sprung': {
        const S = W.sprung; if (t < S.ziel) { this.ziel_ = this.landeplatz(ziel); this.drehen(dt, this.zu(this.ziel_), 1.6); }
        const u = klemm((t - S.warn) / S.flug, 0, 1), a = this.von; if (u > 0) { this.p.x = a.x + (this.ziel_.x - a.x) * u; this.p.z = a.z + (this.ziel_.z - a.z) * u; this.p.y = this.boden(this.p.x, this.p.z); }
        if (u >= 1 && !this.getroffen) { this.getroffen = new Set(); this.kreis(this.p, S.r, S.schaden, S.wucht, lebend); }
        if (t > S.dauer) this.setze('gehen'); break;
      }
      case 'knien': if (t > W.knien) this.setze('gehen'); break;
      case 'taumeln': if (t > W.taumeln) this.setze('gehen'); break;
      case 'phase': if (t > W.phase) { this.setze('gehen'); this.T.sprung = 1.5; this.T.wurf = 0.8; } break;
    }
  }
  // Seitlicher Versatz des schief hängenden Rammbocks (eine Kette ab)
  get schief() { return this.ziel.kette_l.tot !== this.ziel.kette_r.tot ? (this.ziel.kette_l.tot ? 0.7 : -0.7) : 0; }
  sturmPlanen(ziel) {
    const F = this.feld, r = V(ziel.fuss.x - this.p.x, 0, ziel.fuss.z - this.p.z).normalize(), l = Math.min(W.ansturm.max, this.ab(ziel) + 4.5), e = V(klemm(this.p.x + r.x * l, F.x0 + 2.2, F.x1 - 2.2), 0, klemm(this.p.z + r.z * l, F.z0 + 1.7, F.z1 - 1.7)).sub(this.p).setY(0), w = e.length();
    if (w < 4) return false; this.sturm = { r: e.divideScalar(w), weite: w, weg: 0 }; return true;
  }
  landeplatz(ziel) { const F = this.feld; const p = V(klemm(ziel.fuss.x, F.x0 + 2.2, F.x1 - 2.2), 0, klemm(ziel.fuss.z, F.z0 + 1.7, F.z1 - 1.7)); p.y = this.boden(p.x, p.z); return p; }
  greifbar(q) {
    const dx = q.x - this.p.x, dz = q.z - this.p.z, d = Math.hypot(dx, dz) || 1, w = klemm(wd(Math.atan2(dx, dz), this.blick), -1.5, 1.5), l = klemm(d, 1.7, 3.5); let x = Math.sin(w) * l, z = Math.cos(w) * l;
    if (this.ramme && z < 1.8 && Math.abs(x) < 1.9) { if (1.8 - z < 1.9 - Math.abs(x)) z = 1.8; else x = 1.9 * (Math.sign(x) || 1); }   // nicht auf den eigenen Rammbock
    const p = this.welt2(x, z); p.y = this.boden(p.x, p.z); return p;
  }

  // Mitkämpfer (feldzug/helfer.js): eine Stelle am Leib je Mann, solange er unten liegt
  fuerHelfer(nr) { const q = (this.helferZiel ||= {})[nr] ||= { boss: this, name: 'leib', p: V(), leuchten: 0, wert: 1 }; q.p.copy(this.welt2(nr % 2 ? 1.3 : -1.3, 1.2 - (nr >> 1) * 1.1)); return q; }

  // ---------- Treffer ----------
  teilSchaden(z, n, info, element, gift) {
    if (gift) n *= W.gift; else if (info.art === 'zauber') n *= W.zauber; if (info.art === 'schuss' && z.name !== 'leib') n *= W.kugel;
    if (z.name === 'gefaess') return [n * (this.tief ? W.gefaessTief : W.gefaess), 0]; if (z.name.startsWith('kette')) return [n * W.ketteAnteil, n / (1 + 0.4 * (this.spieler - 1))];   // zu mehreren halten die Bolzen länger
    return [n * (gift ? W.giftPanzer : info.art === 'brand' ? W.brandPanzer : this.phase2 ? W.panzerOffen : W.panzer), 0];
  }
  bricht(z) {
    if (!z.name.startsWith('kette')) return; z.tot = true; z.wert = 0; this.ton('brecher_kettenriss', { p: z.rumpf, pegel: 1.2 });
    if (this.zahl === 2) { this.sturm = null; this.setze('knien'); this.ton('koerper_faellt', { tief: 5, pegel: 1.2, nach: 0.2 }); this.melden('Der Rammbock fällt', 'Jetzt an das Gefäß'); }
    else this.melden('Eine Kette reißt', 'Der Rammbock hängt schief');
  }
  // Blitz: das Blut im Gefäß krampft
  beiBlitz() { if (['gehen', 'hieb', 'pranke', 'wurf', 'stampf'].includes(this.zustand) && this.uhr > this.taumelBis) { this.taumelBis = this.uhr + W.taumelPause; this.ring = null; this.setze('taumeln'); this.ton('brecher_aechzen', { pegel: 1.1 }); this.melden('Das Blut krampft', 'Er taumelt'); } }
  festhalten() { this.langsamBis = Math.max(this.langsamBis, this.uhr + 2.5); }
  phaseZwei() {
    for (const s of ['l', 'r']) { const z = this.ziel['kette_' + s]; z.tot = true; z.wert = 0; } this.sturm = null; this.ring = null; this.setze('phase');
    this.ton('brecher_bruell', { pegel: 1.2, nach: 0.45 }); this.ton('brecher_kettenriss', { pegel: 1.1, nach: 0.85 }); this.melden('Er reißt sich los', 'Achte auf seine Fäuste');
  }
  sterben() { this.sturm = this.ring = null; this.ton('brecher_glas', { pegel: 1.3 }); this.ton('brecher_aechzen', { pegel: 1.3, nach: 0.5 }); this.ton('koerper_faellt', { pegel: 1.3, tief: 7, nach: 1.3 }); this.ton('brecher_stein', { pegel: 0.9, nach: 1.35 }); this.melden('Der Brückenbrecher fällt', 'Die Brücke ist wieder euer'); }

  // Was gerade droht, für den Testspieler: { id, form 'kreis' | 'bahn' | 'ring', p, r, t (s bis zum Schlag) … }
  gefahren() {
    const Z = this.zustand, t = this.zt, L = []; this.gefahrId = Z === this.gefahrZ && t >= (this.gefahrT ?? 0) ? this.gefahrId : {}; this.gefahrZ = Z; this.gefahrT = t; const id = this.gefahrId, kreis = (p, r, bis) => { if (p && bis > t) L.push({ id, form: 'kreis', p, r: r + 0.3, t: bis - t }); };
    if (Z === 'steigt') kreis(V(this.p.x, this.p.y, this.p.z - 1.9), W.steigt.radius, W.steigt.schlag); else if (Z === 'pranke') kreis(this.ziel_, W.pranke.r, W.pranke.warn); else if (Z === 'wurf' && t > 0.4) kreis(this.ziel_, W.wurf.r, W.wurf.warn + W.wurf.flug); else if (Z === 'sprung') kreis(this.ziel_, W.sprung.r, LAND);
    else if (Z === 'hieb' && t < W.hieb.warn) { const s = this.schief, r = this.vorn(); L.push({ id, form: 'bahn', p: this.welt2(s, 0), dir: r, l: W.hieb.laenge + W.hieb.vor + 0.5, b: (s ? 1.05 : W.hieb.breite) + 0.3, t: W.hieb.warn - t }); }
    else if (Z === 'ansturm' && this.sturm) L.push({ id, form: 'bahn', p: this.p, dir: this.sturm.r, l: this.sturm.weite - this.sturm.weg + 3, b: W.ansturm.breite + 0.4, t: Math.max(0.1, W.ansturm.warn - t) });
    else if (Z === 'stampf') { if (!this.ring) kreis(this.welt2(0, 1.5), W.stampf.r, W.stampf.warn); else L.push({ id: this.ring, form: 'ring', p: this.ring.mitte, r: W.stampf.von + (t - W.stampf.warn) * W.stampf.tempo, v: W.stampf.tempo }); }
    return L;
  }

  // ---------- Stand für die Gäste ----------
  standMehr() {
    const e = {}, S = this.sturm, z = this.zustand; if (S) e.r = [r2(S.r.x), r2(S.r.z), r2(S.weite), r2(S.weg)];
    if (this.ziel_ && (z === 'pranke' || z === 'wurf' || z === 'sprung')) { e.o = [r2(this.ziel_.x), r2(this.ziel_.y), r2(this.ziel_.z)]; if (this.seite < 0) e.h = 1; } if (this.ring) e.m = [r2(this.ring.mitte.x), r2(this.ring.mitte.y), r2(this.ring.mitte.z)];
    return e;
  }
  standLesen(e) { this.sturm = e.r ? { r: V(e.r[0], 0, e.r[1]), weite: e.r[2], weg: e.r[3] } : null; if (e.o) this.ziel_ = V(...e.o); this.seite = e.h ? -1 : 1; this.ring = e.m ? { mitte: V(...e.m) } : null; }

  // ---------- Bild ----------
  // Füße: beim Heraussteigen hängen die Beine erst unter ihm, im Sprung nimmt er alle vier mit; sonst Gang
  schritte(dt) {
    const Z = this.zustand, t = this.zt, Q = this.Q; this.hub = this.schwer = 0;
    if (Z === 'steigt' && Q) {
      this.glieder.forEach((g, i) => { const h = this.heim(g, V()); if (g.vorn) { g.p.copy(h); g.t = 1; return; } const u = glatt((t - 2.45 - (i > 1 ? 0.35 : 0)) / 0.5), a = this.welt2(g.heim[0] * 0.9, Q.z - 0.75); a.y = this.p.y + Q.h - 2.15; g.p.lerpVectors(a, h, u); g.p.y += Math.sin(Math.PI * u) * 0.5; g.t = 1; this.aufsetzen(g, i, u); }); return;
    }
    if (Z === 'sprung' && t > W.sprung.warn) {
      const u = klemm((t - W.sprung.warn) / W.sprung.flug, 0, 1), w = W.sprung.dauer; this.luft = Math.sin(Math.PI * Math.min(1, u * 1.04)) * 1.9;
      if (u < 1) { for (const g of this.glieder) { this.heim(g, g.p); g.p.addScaledVector(this.vorn(), g.vorn ? 0 : -0.45 * Math.sin(Math.PI * u)); g.p.y += Math.max(0, this.luft - (g.vorn ? 0 : 0.12)); g.t = 1; } return; }
      if (!this.gelandet && t < w) { this.gelandet = true; for (const g of this.glieder) { this.heim(g, g.p); g.t = 1; } }
    } else { this.luft = 0; this.gelandet = false; }
    if (Z === 'tot') { this.glieder.forEach((g, i) => { const u = glatt((t - 0.7 - i * 0.08) / 0.6); this.welt2(g.heim[0] * (1 + 0.32 * u), g.heim[1] + (g.vorn ? 0.75 : -0.35) * u).setY(g.p.y); const h = this.welt2(g.heim[0] * (1 + 0.32 * u), g.heim[1] + (g.vorn ? 0.75 : -0.35) * u); g.p.x += (h.x - g.p.x) * Math.min(1, dt * 9) * u; g.p.z += (h.z - g.p.z) * Math.min(1, dt * 9) * u; g.p.y += (this.boden(g.p.x, g.p.z) - g.p.y) * Math.min(1, dt * 9); g.t = 1; }); return; }
    // Rammstoß: er wirft sich nach vorn und fängt sich genau zum Schlag auf beiden Händen ab, die Beine setzen nach
    if (Z !== 'hieb') this.ausfall = 0;
    else for (const [i, ab, vorn, weit, dauer] of [[1, W.hieb.warn - 0.3, true, W.hieb.vor + 0.35, 0.3], [2, W.hieb.warn - 0.12, false, 0.75, 0.36]]) if (t >= ab && t < ab + 0.2 && this.ausfall < i) {
      this.ausfall = i; for (const g of this.glieder) if (g.vorn === vorn) { g.von.copy(g.p); this.heim(g, g.nach, this.vorn().multiplyScalar(weit)); g.t = 0; g.dauer = dauer; }
    }
    this.gang(dt, Z === 'gehen' || (Z === 'ansturm' && t > W.ansturm.warn - 0.05) || t > 0.25);
  }
  aufsetzen(g, i, u) { if (u >= 1 && !this.schrittAus[i]) { this.schrittAus[i] = 1; this.tritt(g, 2); this.haltung.tritt(g.seite, 1, 0); } }
  // Kanäle, die vom Kampf abhängen: Sprunghöhe, die Faust auf ihren Ort
  poseAendern(P) {
    if (this.zustand === 'knien' && P.wf > 0) {
      if (this.zt < 4.6 || !this.wisch) this.wisch = Math.sign(this.hinaus().r.dot(this.vorn(this.blick + Math.PI / 2))) || 1; const s = this.wisch, S = s < 0 ? 'l' : 'r', u = P.wu;
      P[S + 'f'] = P.wf; if (this.zt < GRIFF) this.griff = this.N.ramme.userData.fall ? this.obj.worldToLocal(this.N.ramme.localToWorld(V(s * 0.45, 0, 0))) : V(s * 0.45, 0.2, 1.5); const G = this.griff || V(s * 0.45, 0.2, 1.5);
      P[S + 'x'] = G.x + s * 2.1 * u; P[S + 'y'] = G.y + 0.62 + 1.5 * u + 0.5 * (1 - P.wf); P[S + 'z'] = G.z + 0.5 * Math.sin(Math.PI * u); P.r -= s * 0.1 * P.wf * (1 - 2 * u); P.g += s * 0.22 * u * P.wf;
    }
    P.h += this.luft; if (this.luft) { P.ly += this.luft; P.ry += this.luft; }
    if (this.zustand === 'pranke' && this.ziel_) {
      const s = this.seite, S = s < 0 ? 'l' : 'r', o = this.obj.worldToLocal(this.ziel_.clone()), u = P.hu, w = Math.atan2(o.x, o.z), aus = V(s * 1.55 + Math.sin(w) * 0.5, 3.7, 0.5 + Math.cos(w) * 0.6); P.r *= s; P.g *= s;
      const x = aus.x + (o.x - aus.x) * u, y = aus.y + (0.42 - aus.y) * u, z = aus.z + (o.z - aus.z) * u + Math.sin(Math.PI * u) * 0.5; P[S + 'f'] = P.hf; P[S + 'x'] = x; P[S + 'y'] = y; P[S + 'z'] = z;
    }
  }
  teilePosieren(dt, Q) {
    const N = this.N, z = this.ziel, A = this.aus;
    // Teile fallen, sobald der Stand es sagt (beim Gastgeber wie beim Gast)
    if (dt > 0) {
      for (const s of ['l', 'r']) if (z['kette_' + s].tot && !A[s] && !(this.zustand === 'phase' && this.zt < 0.86) && !(this.tot && this.zt < 0.1)) { A[s] = true; this.kettenBild(s); }
      if (A.l && A.r && !A.ramme) { A.ramme = true; this.abfallen('ramme', this.vorn(), 0.4, this.zustand === 'phase' ? 1.8 : 0.55, GH, { ton: 'brecher_ramme', bogen: 0.05, flach: true }); }
      // der lose Balken liegt ihm sonst im Weg: er wischt ihn beim Aufstehen über die Brüstung, beim Losreißen schleudert er ihn davon
      if (A.ramme && !A.fort && !this.tot && (this.zustand === 'knien' ? this.zt > FORT : this.zustand !== 'phase' || this.zt > 0.88)) { A.fort = true; this.rammeWerfen(); }
      if (this.phase2 && !A.phase && !this.tot && (this.zustand !== 'phase' || this.zt > 0.9)) { A.phase = true; this.phasenBild(); }
      if (this.tot && !this.geborsten && this.zt > 0.12) { this.geborsten = true; this.berstenBild(); }
    }
    if (!N.ramme.userData.fall) this.rammePosieren(dt, Q); else if (!A.fort && N.ramme.userData.fall.t > 0.6) {
      const h = this.zustand === 'knien' && this.zt > GRIFF ? N['hand_' + (this.wisch < 0 ? 'l' : 'r')].getWorldPosition(V()) : null; if (h && this.griffVor) N.ramme.position.add(h).sub(this.griffVor); this.griffVor = h; this.rammeDavor();   // der Balken geht mit der Hand mit
    } else this.griffVor = null;
    for (const s of ['l', 'r']) { this.wehen('tuch_' + s, dt, { max: 0.8 }); this.wehen('tuch_' + s + '2', dt, { dreh: Math.PI, max: 0.8 }); this.wehen('fetzen_' + s, dt, { dreh: 3.49, max: 0.9, traeg: 0.2 }); }
    // Pflasterstein: erst in den Händen, dann im Flug
    const S = N.stein, t = this.zt, B = W.wurf; S.visible = this.zustand === 'wurf' && t > 0.52 && t < B.warn + B.flug;
    if (S.visible) {
      const m = N.hand_l.localToWorld(V(0, -0.5, 0.05)).add(N.hand_r.localToWorld(V(0, -0.5, 0.05))).multiplyScalar(0.5); if (t < B.warn) { S.position.copy(this.obj.worldToLocal(m)); this.abwurf = null; S.rotation.set(0.3, 0.4, 0); }
      else { this.abwurf ||= m; const u = (t - B.warn) / B.flug, p = this.abwurf.clone().lerp(this.ziel_, u); p.y = this.abwurf.y + (this.ziel_.y + 0.3 - this.abwurf.y) * u + 4 * 1.5 * u * (1 - u); S.position.copy(this.obj.worldToLocal(p)); S.rotation.set(0.3 + u * 7, 0.4 + u * 2, u * 2.4); }
    }
  }
  // Rammbock: Pendel an zwei Ketten. Ein Punkt (Mitte der Ringe) schwingt um die Mitte der Haken, die Führung (ra, rk) zieht ihn beim Schlag
  rammePosieren(dt, Q) {
    const N = this.N, R_ = this.rm, K = N.koerper, qk = K.getWorldQuaternion(new T.Quaternion()), qi = qk.clone().invert(), al = this.obj.worldToLocal(K.localToWorld(V(-0.8, -0.18, 0.8))), ar = this.obj.worldToLocal(K.localToWorld(V(0.8, -0.18, 0.8))), am = al.clone().add(ar).multiplyScalar(0.5), M = this.obj.localToWorld(am.clone()), vor = this.vorn();
    if (!R_.da) { R_.da = true; R_.p.copy(M).y -= FL; R_.v.set(0, 0, 0); R_.m = M.clone(); }
    if (dt > 0) {
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, m0 = R_.m, soll = V(), alt = V(), va = M.clone().sub(m0).divideScalar(dt); if (va.lengthSq() > 900) { R_.p.add(M).sub(m0); m0.copy(M); va.set(0, 0, 0); }   // versetzt
      for (let i = 1; i <= n; i++) {
        const a = m0.clone().lerp(M, i / n); alt.copy(R_.p); R_.v.y -= 9.81 * h * 1.3; if (Q.rk > 0.5) { soll.copy(a).addScaledVector(vor, Math.sin(Q.ra) * FL).setY(a.y - Math.cos(Q.ra) * FL); const d = 2 * 0.7 * Math.sqrt(Q.rk) * h; R_.v.addScaledVector(soll.sub(R_.p), Q.rk * h).sub(va).multiplyScalar(1 / (1 + d)).add(va); } R_.v.sub(va).multiplyScalar(1 - 0.5 * h).add(va);
        R_.p.addScaledVector(R_.v, h); for (let k = 0; k < 3; k++) { const d = R_.p.clone().sub(a), l = d.length() || 1; if (l > FL) { R_.p.copy(a).addScaledVector(d, FL / l); d.multiplyScalar(FL / l); } const e = d.applyQuaternion(qi), w = 1 + 0.262 / Math.min(l, FL), f = vorDieFront(-0.18 + e.y * w, 0.8 + e.z * w, GH); if (!f) break; R_.p.add(V(0, f[0], f[1]).applyQuaternion(qk)); }
        const b = this.boden(R_.p.x, R_.p.z) + GH + 0.262; if (this.zustand !== 'steigt' && R_.p.y < b) R_.p.y = b; R_.v.copy(R_.p).sub(alt).divideScalar(h).clampLength(0, 16);
      }
    }
    R_.m = M.clone(); const dir = this.obj.worldToLocal(R_.p.clone()).sub(am), l = dir.length() || 1; dir.divideScalar(l);
    const y = dir.clone().negate(), s = this.schief; let x = ar.clone().sub(al).normalize();
    // schief: das freie Ende sinkt bis auf den Boden und schleift nach
    let tief = 0; if (s) { const ring = (s > 0 ? ar : al).clone().addScaledVector(dir, l); tief = Math.asin(klemm((ring.y - GH - 0.03) / 2.05, 0, 0.92)); }
    R_.s += (tief - R_.s) * Math.min(1, dt * 6); R_.gier += ((s ? klemm(this.vGlatt.dot(vor) * 0.12, -0.35, 0.35) * Math.sign(s) : 0) - R_.gier) * Math.min(1, dt * 4);
    y.y = Math.max(y.y, 0.45); const z = V().crossVectors(x, y).normalize(); y.crossVectors(z, x).normalize(); const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
    if (s) q.premultiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), -R_.gier)).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), s > 0 ? R_.s : -R_.s));
    const ring = s ? (s > 0 ? ar : al).clone().addScaledVector(dir, l) : am.clone().addScaledVector(dir, l), arm = s ? V(s > 0 ? 0.8 : -0.8, 0.262, 0) : V(0, 0.262, 0); N.ramme.quaternion.copy(q); N.ramme.position.copy(ring.sub(arm.applyQuaternion(q))); N.ramme.updateMatrixWorld(true);
    // zuletzt über die ganze Länge: auch schief hängend, am Boden oder unter dem vorgebeugten Käfig bleibt er davor
    if (dt > 0) this.rammeWeicht(dt); this.rammeDavor();
    // Ketten zeigen vom Haken zu ihrem Ring
    for (const [c, sx] of [['l', -0.8], ['r', 0.8]]) { const k = N['kette_' + c]; if (k.userData.fall) continue; const e = N.ramme.localToWorld(V(sx, 0.262, 0)).sub(K.localToWorld(V(sx, -0.18, 0.8))), L = e.length(); k.quaternion.setFromUnitVectors(V(0, -1, 0), e.divideScalar(L || 1).applyQuaternion(qi)); }
    if (s && dt > 0 && this.vGlatt.lengthSq() > 0.8 && Math.random() < dt * 22) this.fx.funken?.(N.ramme.localToWorld(V(s > 0 ? -1.3 : 1.3, -0.2, 0)), '#ffb060', 2, 1.4, 0.35);
  }
  // Er hängt an Ketten: stößt er an Arm, Hand oder Bein, gibt er zur Seite nach (Versatz x, z und Drehung g) und pendelt danach zurück
  rammeWeicht(dt) {
    const N = this.N, R = N.ramme, A = this.rm.aus, k = Math.exp(-dt * 5), L = [], c = V(), a = V(), u = V(), n = V(); for (const c in A) A[c] *= k;
    for (const g of this.glieder) { const p = q => this.obj.worldToLocal(q.getWorldPosition(V())), e = p(g.u), f = p(g.f), u0 = f.clone().setY(f.y - g.sohle + 0.2); L.push([e, f, 0.3], [f, u0, 0.36], [u0, u0.clone().setZ(u0.z + 0.2), 0.32]); }
    const p0 = R.position.clone(), q0 = R.quaternion.clone(), legen = () => { R.position.set(p0.x + A.x, p0.y, p0.z + A.z); R.quaternion.setFromAxisAngle(HOCH, A.g).multiply(q0); };
    legen();
    for (let i = 0; i < 6; i++) {
      let ruhig = true;
      for (const [f, t, r] of L) {
        c.copy(R.position); a.set(1, 0, 0).applyQuaternion(R.quaternion); u.copy(t).sub(f); const w = f.clone().sub(c), uu = u.lengthSq(), au = a.dot(u), wa = w.dot(a), wu = w.dot(u), nen = uu - au * au;
        let v = nen > 1e-5 ? klemm((au * wa - wu) / nen, 0, 1) : 0.5; const s = klemm(wa + v * au, -1.26, 1.26); v = uu > 1e-6 ? klemm((s * au - wu) / uu, 0, 1) : 0;
        n.copy(c).addScaledVector(a, s).sub(f).addScaledVector(u, -v); const d = n.length(), tief = r + 0.19 - d; if (tief < 0.004) continue;
        ruhig = false; n.y = 0; const h = n.length(); if (h < 0.02) n.set(0, 0, 1); else n.divideScalar(h); const m = tief / klemm(h / (d || 1), 0.4, 1) * 0.7, rx = a.x * s, rz = a.z * s, hebel = rz * n.x - rx * n.z;
        A.x = klemm(A.x + n.x * m, -0.55, 0.55); A.z = klemm(A.z + n.z * m, -0.3, 0.9); A.g = klemm(A.g + hebel * m * 0.55, -0.6, 0.6); legen();
      }
      if (ruhig) break;
    }
    R.updateMatrixWorld(true);
  }
  // Der Rammbock liegt oder hängt nie im Käfig: steckt er über seine Länge irgendwo dahinter, rückt er waagrecht nach vorn
  rammeDavor() {
    const R = this.N.ramme, K = this.N.koerper, vor = this.vorn();
    for (let k = 0; k < 4; k++) {
      let weit = 0; for (const x of [-1.1, -0.8, -0.4, 0, 0.4, 0.8, 1.1]) { const p = K.worldToLocal(R.localToWorld(V(x, 0, 0))), f = Math.abs(p.x) < 1.05 && vorDieFront(p.y, p.z, GH - 0.015); if (f) weit = Math.max(weit, Math.hypot(...f)); }
      if (weit < 0.004) return; R.position.add(R.parent === this.szene ? vor.clone().multiplyScalar(weit) : V(0, 0, weit)); R.updateMatrixWorld(true);
    }
  }
  // Wohin er den losen Rammbock wirft: über die Brüstung an der näheren Längsseite des Felds, aber nie hinter sich
  hinaus() {
    const F = this.feld, laengs = F.z1 - F.z0 > F.x1 - F.x0, vor = this.vorn(), L = laengs ? [[V(-1, 0, 0), this.p.x - F.x0], [V(1, 0, 0), F.x1 - this.p.x]] : [[V(0, 0, -1), this.p.z - F.z0], [V(0, 0, 1), F.z1 - this.p.z]];
    L.sort((a, b) => a[1] - 6 * Math.min(0, a[0].dot(vor) + 0.25) - b[1] + 6 * Math.min(0, b[0].dot(vor) + 0.25)); return { r: L[0][0], weit: L[0][1] };
  }
  rammeWerfen() {
    const k = this.N.ramme, { r, weit } = this.hinaus(), vor = this.vorn(); k.userData.fall = null;
    this.abfallen('ramme', r.clone().multiplyScalar(weit + 4).addScaledVector(vor, (this.zustand === 'phase' ? 4 : 1) * (1 - Math.abs(r.dot(vor)))), 2.2, 1, -7, { ton: 'brecher_ramme', bogen: 2.3, dreh: 1.1 * (Math.sign(r.x * vor.z - r.z * vor.x) || 1), fort: true });
    const p = k.position.clone(); this.ton2('brecher_stein', { p, pegel: 0.8 }); this.ton2('wasser_einschlag', { p: p.clone().addScaledVector(r, weit + 3), pegel: 0.7, tief: 5, nach: 1.05 }); this.staub(p, 5, 1.1);
  }
  kettenBild(s) {
    const k = this.N['kette_' + s], p = k.getWorldPosition(V()), v = s === 'l' ? -1 : 1; this.fx.splitter?.(p.clone(), { n: 22, farbe: '#ff3a2c', tempo: 4.4, dauer: 0.8, groesse: 0.05, stoff: 'glut' }); this.fx.funken?.(p, '#ffb060', 10, 3, 0.5); this.fx.blitz?.(p, '#ff5a4a', 1.3, 0.2);
    k.quaternion.identity(); this.abfallen('kette_' + s, this.vorn().multiplyScalar(0.8).add(this.welt2(v, 0).sub(this.p).setY(0).multiplyScalar(0.6)).normalize(), -1.5, 0.5, 0.08, { ton: 'brecher_kette', bogen: 0.1 });
  }
  phasenBild() {
    const N = this.N, seit = v => this.welt2(v, 0.25).sub(this.p).setY(0).normalize(); this.abfallen('tor', this.vorn(), 1.45, 1.7, 0.07, { ton: 'brecher_kette', bogen: 0.9 }); this.abfallen('schild_l', seit(-1), 1.2, 1.3, 0.16, { ton: 'einschlag_stein', bogen: 0.7 }); this.abfallen('schild_r', seit(1), -1.2, 1.3, 0.16, { ton: 'einschlag_stein', bogen: 0.7 });
    const p = N.gefaess.localToWorld(V(0, 0.4, 0)); this.fx.blitz?.(p, '#ff4a3a', 3.4, 0.3); this.fx.ring?.(this.p.clone().setY(this.p.y + 0.12), '#c8281e', 6, 0.55); this.staub(N.koerper.getWorldPosition(V()), 12, 1.6, '#8f8472'); this.wackeln(this.p, 8);
    this.fx.splitter?.(N.koerper.localToWorld(V(0, 0, 0.6)), { n: 26, farbe: '#6a4a30', tempo: 4.5, dauer: 1.1, groesse: 0.1, stoff: 'holz' });
  }
  berstenBild() {
    const p = this.N.gefaess.localToWorld(V(0, 0.4, 0)); this.N.gefaess.traverse(o => { if (o.isMesh && /glas|ader/.test(o.material.name)) o.visible = false; });
    this.fx.blitz?.(p, '#ff4030', 4.2, 0.35); this.fx.splitter?.(p.clone(), { n: 60, farbe: '#ff2a1e', tempo: 6.5, dauer: 1.3, groesse: 0.075, stoff: 'glut' }); this.fx.splitter?.(p.clone(), { n: 34, farbe: '#7a0d10', tempo: 4.5, dauer: 1.4, groesse: 0.09, stoff: 'wasser' }); this.fx.rauch?.(p, { n: 14, farbe: '#3a1412', groesse: 1.8, dauer: 2.4, tempo: 2.4 }); this.wackeln(p, 9, 26);
  }
  // Staub, Splitter und Töne an festen Stellen der Bewegung (läuft bei jedem Spieler selbst)
  aufschlag(dt) {
    const Z = this.zustand, t = this.zt, vor = this.ztVor?.[0] === Z ? this.ztVor[1] : -1, bei = s => vor < s && t >= s && t - s < 0.3, hand = s => this.N['hand_' + s].getWorldPosition(V()).setY(this.p.y); this.ztVor = [Z, t]; if (!(dt > 0)) return;
    const stein = (p, n = 18, tempo = 4) => { this.fx.splitter?.(p.clone().setY(p.y + 0.15), { n, farbe: '#8a8072', tempo, dauer: 1.0, groesse: 0.1, stoff: 'stein' }); this.staub(p, 8); }, o = { p: this.p };
    if (Z === 'steigt') {
      const k = this.welt2(0, -3.4); if (t < 2.4 && Math.random() < dt * 9) this.fx.rauch?.(V(k.x + (Math.random() - 0.5) * 4, k.y - 0.6, k.z - Math.random() * 1.5), { n: 2, farbe: '#8f8474', groesse: 1.5, dauer: 1.6, tempo: 1.6 });
      for (const [s, c] of [[W.steigt.schlag, 'r'], [1.42, 'l']]) if (bei(s)) { stein(hand(c), 22); this.ton2('brecher_tritt', { p: hand(c), pegel: 1.1 }); this.wackeln(hand(c), 6, 26); }
      if (bei(3.6)) this.ton2('brecher_bruell', { ...o, pegel: 1.2 }); if (bei(3.55)) { this.wackeln(this.p, 6, 24); this.fx.blitz?.(this.N.gefaess.localToWorld(V(0, 0.4, 0)), '#ff4a3a', 2.6, 0.3); }
    } else if (Z === 'hieb') {
      if (bei(0.62)) this.ton2('brecher_kette', { ...o, pegel: 0.7 }); if (bei(W.hieb.warn)) { const s = this.schief, p = this.welt2(s, 2.7); this.ton2('brecher_ramme', { p, pegel: 1.1 }); stein(p, 16, 4.5); this.fx.rauch?.(p.setY(p.y + 0.9), { n: 7, farbe: '#8f8474', groesse: 1.2, dauer: 0.9, tempo: 2.6 }); this.wackeln(p, 6); }
    } else if (Z === 'stampf') {
      if (bei(W.stampf.warn)) { for (const s of ['l', 'r']) stein(hand(s), 16); this.ton2('brecher_tritt', { ...o, pegel: 1.4 }); this.ton2('erdstoss', { ...o, pegel: 0.9, tief: 4 }); this.wackeln(this.p, 10, 24); }
    } else if (Z === 'ansturm') {
      if (bei(W.ansturm.warn)) { this.ton2('ansturm', { ...o, pegel: 1.1, tief: 3 }); this.ton2('brecher_kette', { ...o, pegel: 0.8 }); } if (t > W.ansturm.warn && Math.random() < dt * 18) this.staub(this.welt2((Math.random() - 0.5) * 3, -1), 2, 1.1);
    } else if (Z === 'stecken') {
      if (bei(0.02)) { const p = this.welt2(0, 2.3); stein(p, 34, 5.5); this.ton2('brecher_ramme', { p, pegel: 1.3 }); this.ton2('brecher_stein', { p, pegel: 1.1 }); this.wackeln(p, 11, 26); } if (bei(1.0) || bei(1.9)) this.ton2('brecher_aechzen', { ...o, pegel: 0.7 });
    } else if (Z === 'knien') { if (bei(0.3)) { stein(hand('l'), 10); stein(hand('r'), 10); this.wackeln(this.p, 9); } if (bei(5.0)) this.ton2('brecher_aechzen', { ...o, pegel: 0.9 });
    } else if (Z === 'pranke') { if (bei(W.pranke.warn) && this.ziel_) { stein(this.ziel_, 18); this.ton2('brecher_tritt', { p: this.ziel_, pegel: 1.2 }); this.wackeln(this.ziel_, 6); }
    } else if (Z === 'wurf') {
      const S = W.wurf; if (bei(0.5)) { stein(this.welt2(0, 1.9), 20, 3); this.ton2('brecher_stein', { ...o, pegel: 1 }); this.wackeln(this.p, 4); } if (bei(S.warn)) this.ton2('wuchtschlag', { ...o, pegel: 0.7, tief: 3 });
      if (bei(S.warn + S.flug) && this.ziel_) { stein(this.ziel_, 40, 6); this.ton2('einschlag_stein', { p: this.ziel_, pegel: 1.3, tief: 4 }); this.ton2('brecher_stein', { p: this.ziel_, pegel: 0.9 }); this.wackeln(this.ziel_, 8); }
    } else if (Z === 'sprung') {
      if (bei(W.sprung.warn)) { stein(this.p, 14); this.ton2('ansturm', { ...o, pegel: 1, tief: 4 }); } if (bei(LAND)) { stein(this.p, 40, 6); this.staub(this.welt2(0, 1.2), 12, 2); this.ton2('brecher_tritt', { ...o, pegel: 1.5 }); this.ton2('brecher_stein', { ...o, pegel: 1 }); this.fx.ring?.(this.p.clone().setY(this.p.y + 0.1), '#b8a080', W.sprung.r + 1, 0.45); this.wackeln(this.p, 12, 26); }
    } else if (Z === 'tot') { if (bei(1.34)) { stein(this.p, 26); this.staub(this.p, 16, 2.2); this.wackeln(this.p, 11, 26); } }
  }
  // Ton, den jeder selbst aus der Bewegung auslöst (reist nicht im Stand)
  ton2(n, o) { const e = this.ev; this.ev = []; const N = this.netz; this.netz = null; this.ton(n, o); this.netz = N; this.ev = e; }
  zieleNachfuehren() {
    const N = this.N, z = this.ziel, K = N.koerper, vor = this.vorn(), tief = this.tief;
    z.leib.p.copy(this.p); K.localToWorld(z.leib.rumpf.set(0, 0.05, 0)); K.localToWorld(z.leib.kopf.set(0, 0.7, 0));
    const G = z.gefaess; N.gefaess.localToWorld(G.rumpf.set(0, 0.4, 0)); G.kopf.copy(G.rumpf); if (tief) G.p.set(G.rumpf.x + vor.x * 0.5, this.p.y, G.rumpf.z + vor.z * 0.5); else G.p.copy(G.rumpf);
    for (const s of ['l', 'r']) { const k = z['kette_' + s]; if (k.tot) continue; N['kette_' + s].localToWorld(k.rumpf.set(0, -0.05, 0)); k.kopf.copy(k.rumpf); k.p.set(k.rumpf.x + vor.x * 0.4, this.p.y, k.rumpf.z + vor.z * 0.4); }
  }
  zeichnen(dt) {
    this.aufschlag(dt); const Z = this.zustand, t = this.zt, w = this.warn, K = w.kreis; K.an = false; let glut = 0;
    const kreis = (p, r, u) => { K.an = u < 1.12; K.p.copy(p); K.r = r; K.u = klemm(u, 0, 1); glut = K.u; };
    if (Z === 'steigt') kreis(V(this.p.x, this.p.y, this.p.z - 1.9), W.steigt.radius, t / W.steigt.schlag); else if (Z === 'pranke' && this.ziel_) kreis(this.ziel_, W.pranke.r, t / W.pranke.warn); else if (Z === 'wurf' && this.ziel_ && t > 0.4) kreis(this.ziel_, W.wurf.r, (t - 0.4) / (W.wurf.warn + W.wurf.flug - 0.4)); else if (Z === 'sprung' && this.ziel_) kreis(this.ziel_, W.sprung.r, t / LAND); else if (Z === 'stampf') kreis(this.welt2(0, 1.5), W.stampf.r, t / W.stampf.warn);
    const R_ = w.ring; R_.an = Z === 'stampf' && !!this.ring && t >= W.stampf.warn; if (R_.an) { R_.r = W.stampf.von + (t - W.stampf.warn) * W.stampf.tempo; R_.p.copy(this.ring.mitte); R_.kraft = 1.3 * (1 - glatt((R_.r - W.stampf.bis + 3) / 3)); }
    const H = w.hieb; H.an = Z === 'hieb' && t < W.hieb.warn + 0.12; if (H.an) { const s = this.schief; const v = W.hieb.vor * klemm((t - W.hieb.warn) / 0.24 + 1, 0, 1); H.p.copy(this.welt2(s, 0.6 - v)); H.blick = this.blick; H.breite = s ? 2.1 : W.hieb.breite * 2; H.laenge = W.hieb.laenge + W.hieb.vor - 0.6; H.u = glut = klemm(t / W.hieb.warn, 0, 1); }
    const B = w.bahn, S = this.sturm; B.an = Z === 'ansturm' && !!S && t < W.ansturm.warn; if (B.an) { B.p.copy(this.p); B.blick = Math.atan2(S.r.x, S.r.z); B.laenge = S.weite + 2.3; B.u = glut = klemm(t / W.ansturm.warn, 0, 1); }
    // Leuchten: das Gefäß pocht, steigt vor jedem Schlag und brennt hell, solange es vorn unten liegt. Kein schnelles Flackern
    const puls = 0.82 + 0.18 * Math.sin(this.uhr * 2.4), soll = this.tot ? 0.05 : (this.tief ? 1.9 : 0.85 + 0.75 * glut) * puls + this.ziel.gefaess.leuchten * 0.9; this.hell = (this.hell ?? soll) + (soll - (this.hell ?? soll)) * Math.min(1, dt * 9); this.setzGlanz('gefaess', this.hell);
    for (const s of ['l', 'r']) { const k = this.ziel['kette_' + s]; this.setzGlanz('kette_' + s, k.tot ? 0.03 : (0.55 + 0.6 * k.wert / k.voll) * puls + k.leuchten); }
    this.leisteZeichnen(dt);
  }
}
