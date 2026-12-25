// Die Fliegenmaske (Insel 15, Die Brücke von Safra): eine geschnitzte Maske mit Facettenaugen aus Glas, um die ein Schwarm Gestalten annimmt.
// Als Wolke ist sie nicht zu treffen, nur der Schwarm wird dünner. Hält sie eine Gestalt, liegt die Maske frei: Augen und Rüssel sind ihre
// Schwachstellen, jedes für sich zerbricht. Reißt der Schwarm (Feuer und Wasser zehren am meisten an ihm), fällt die Maske zu Boden. Ohne Rüssel
// schickt sie keine Fliegenspeere mehr. Unter der halben Kraft bricht die Maske entzwei, dahinter liegt das Nest offen.
// Gestalten: Wolke (gehen), Riese (faust, fegen), Schlange, Wirbel; Speere aus der Wolke. Den Leib zeichnet schwarmleib.js.
// Zustände: ruht → steigt → gehen ↔ faust | fegen | schlange | wirbel | speere; faellt (liegt am Boden); bricht; tot
// marker.boss: { art, p, blick, feld: { x0, x1, z0, z1 } (Brücke, längs beliebig), wach, boden (feste Höhe in der Mitte, wenn die Karte das Flussbett zeigt), woelbung (Abfall je m² längs) }
import * as T from 'drei';
import * as toene from './toene_datei.js?v=n0.130';
import { Riese, V, r2, wd, klemm, glatt } from './riese.js?v=n0.130';
import { R, GRUPPE_GEGNER } from '../physik.js?v=n0.130';
import { RiesenPose, kurvenFuellen, feder } from './riesenpose.js?v=n0.130';
import { LICHT_GRUND } from './teilchen.js?v=n0.130';
import { Schwarmleib } from './schwarmleib.js?v=n0.130';

export const W = {
  titel: 'Die Fliegenmaske', ruht: 'sinkt zurück zwischen die toten Fliegen', leben: 2100, mehrSpieler: 0.6, zweite: 0.48, xp: 550, greift: 1.7,   // greift: auch wer auf der Brüstung steht (1 m), wird getroffen
  auge: 210, kiefer: 190, teilBruch: 0.05, schwarm: 300, holz: 0.45, anteil: 0.12, kern: 1.15, kernTief: 1.4, kugel: 1.25, zauber: 1.25, gift: 0.75, brand: 1.0,
  frisst: { feuer: 1.8, wasser: 1.7, gift: 0.9 }, reicht: 3.1, gehen: 2.7, fern: 5.2, drehen: 2.6, pause: [1.5, 0.9],
  blind: 0.6,   // ohne beide Augen steht ihr Ziel um so viel früher fest
  steigt: { dauer: 4.0, ruf: 2.6 },
  faust: { min: 1.5, weite: 7.8, ziel: 1.15, warn: 1.65, r: 2.1, schaden: 34, wucht: 2.6, dauer: 4.7, pause: 6 },
  fegen: { weite: 6.4, warn: 1.55, schwung: 0.8, bogen: 2.0, innen: 2.3, aussen: 6.4, hoch: 1.0, schaden: 31, wucht: 2.6, dauer: 4.5, pause: 8 },
  schlange: { min: 3.5, ziel: 1.0, warn: 1.4, tempo: 15, laenge: 15, breite: 1.1, schaden: 32, wucht: 2.6, danach: 3.0, pause: 9 },
  wirbel: { weite: 10, warn: 1.4, laeuft: 4.4, r: 2.1, schaden: 6, takt: 0.3, tempo: 2.0, ringe: [1.9, 3.3], ringe2: [1.7, 2.9, 4.1], welle: 19, wellenTempo: 8, von: 1.6, bis: 10, breite: 1.0, danach: 2.2, pause: 15 },
  speere: { min: 2, warn: 1.0, takt: 0.3, n: 3, n2: 5, r: 1.4, schaden: 18, wucht: 1.2, dauer: 3.3, pause: 10 },
  faellt: { dauer: 5.6, liegt: 0.55, hoch: 4.3, kurz: 2.6 }, bricht: { dauer: 3.8, auf: 1.5 },
};
const ZUSTAND = ['ruht', 'steigt', 'gehen', 'faust', 'fegen', 'schlange', 'wirbel', 'speere', 'faellt', 'bricht', 'tot'];
const STELLEN = ['auge_l', 'auge_r', 'kiefer'], AUGENROT = new T.Color('#c01018'), NESTGLUT = new T.Color('#c4a22a'), N_ = 24, SPEERE = 6;
const zw = (a, b) => a + (b - a) * Math.random(), HOCH = V(0, 1, 0);

// ---------- Kurven ----------
// Kanäle: x h z Ort der Maske (h Höhe ihrer Mitte), n g r Nicken, Drehen, Rollen; ki Rüssel gehoben; l… r… Hände des Riesen (Raum des Gegners)
const STAND = { x: 0, h: 2.7, z: 0, n: 0.05, r: 0, g: 0, ki: 0, lx: 2.5, ly: 2.2, lz: 1.2, rx: -2.5, ry: 2.2, rz: 1.2 };
const L = (x, y, z) => ({ lx: x, ly: y, lz: z }), R_ = (x, y, z) => ({ rx: -x, ry: y, rz: z }), LIEGT = { h: 0.72, n: -0.95, r: 0.34, z: 0.2 }, F_ = W.faust, G_ = W.fegen, S_ = W.speere;
export const KURVEN = kurvenFuellen({
  ruht: [[0, { h: 0.34, n: -1.32, r: 0.2, z: 0 }]],
  steigt: [[0, { h: 0.34, n: -1.32, r: 0.2 }], [0.8, { h: 0.36, r: 0.12 }], [2.2, { h: 3.0, n: 0.25, r: -0.1 }], [2.7, { h: 3.3, n: -0.3, r: 0, ki: 1 }, 'aus'], [3.4, { ki: 0.8 }], [W.steigt.dauer, { ...STAND }]],
  gehen: [[0, {}]],
  faust: [[0, {}], [0.75, { h: 5.0, z: 0.2, n: 0.15, ...L(2.9, 2.6, 1.0), ...R_(2.7, 4.4, 0.2) }], [1.3, { h: 5.2, z: -0.2, n: -0.05, ki: 0.6, ...R_(1.6, 6.6, -0.4) }], [F_.warn, { h: 3.3, z: 2.0, n: 0.45, ki: 0.2, ...R_(0.6, 0.5, 4.5) }, 'in'], [2.2, { h: 2.2, z: 2.4, n: 0.22, ki: 0, ...L(2.4, 1.0, 2.4) }], [3.9, { h: 2.1 }], [F_.dauer, { ...STAND }]],
  fegen: [[0, {}], [0.75, { h: 4.4, z: 0, n: 0.2, ...L(2.8, 2.6, 0.6), ...R_(2.8, 2.6, 0.6) }], [1.25, { h: 3.9, z: 0.3, n: 0.3, ki: 0.5 }], [G_.warn + G_.schwung, { h: 3.0, z: 0.9, n: 0.35 }], [G_.warn + G_.schwung + 0.4, { h: 2.1, z: 1.5, n: 0.18, ki: 0 }], [4.0, { h: 2.0 }], [G_.dauer, { ...STAND }]],
  schlange: [[0, {}], [0.6, { h: 1.4, n: 0.1 }], [1.05, { h: 2.6, z: -0.7, n: -0.15, ki: 0.9 }], [W.schlange.warn, { h: 1.0, z: 0.5, n: 0.2 }, 'in'], [2.4, { h: 1.05, n: 0.1, ki: 0.4 }]],
  windet: [[0, { h: 1.05, n: 0.1 }], [0.5, { h: 1.9, n: 0.05, ki: 0 }], [2.4, { h: 1.75 }], [W.schlange.danach, { ...STAND }]],   // Schlange nach dem Stoß: sie richtet sich auf und starrt
  wirbel: [[0, {}], [0.9, { h: 3.4, z: 1.4, n: 0.2 }], [W.wirbel.warn, { h: 3.6, z: 1.65, n: 0.25, ki: 0.7 }], [W.wirbel.warn + W.wirbel.laeuft, { ki: 0.4 }], [W.wirbel.warn + W.wirbel.laeuft + 0.6, { h: 1.6, z: 0.9, n: 0.2, ki: 0 }, 'in'], [W.wirbel.warn + W.wirbel.laeuft + W.wirbel.danach - 0.4, { h: 1.5 }], [W.wirbel.warn + W.wirbel.laeuft + W.wirbel.danach, { ...STAND }]],
  speere: [[0, {}], [0.55, { h: 2.9, z: 1.0, n: -0.35, ki: 1 }], [2.5, { h: 2.5, z: 1.3, n: 0.1, ki: 0.9 }], [S_.dauer, { ...STAND }]],
  faellt: [[0, {}], [W.faellt.liegt, { ...LIEGT }, 'in'], [0.8, { h: 0.80, r: 0.22 }, 'aus'], [1.05, { ...LIEGT }, 'in'], [W.faellt.hoch, {}], [W.faellt.dauer, { ...STAND }]],
  bricht: [[0, {}], [0.5, { h: 3.2, n: 0.1 }], [1.3, { h: 3.5, n: -0.1, ki: 1 }], [W.bricht.auf, { h: 3.6, n: -0.35, ki: 1 }, 'aus'], [2.6, { h: 3.2, n: 0, ki: 0 }], [W.bricht.dauer, { ...STAND }]],
  tot: [[0, {}], [0.5, { h: 3.2, n: -0.4 }, 'aus'], [1.0, { h: 3.0, n: -0.2 }], [1.65, { h: 0.78, n: -1.3, r: 0.3 }, 'in'], [1.85, { h: 0.94 }, 'aus'], [2.1, { h: 0.78 }, 'in']],
}, STAND);
const AUFPRALL = { faust: [[F_.warn, 0.7, 0.4, 0.03], [F_.warn + 1.1, 0.5, 0.3, 0.02]], faellt: [[W.faellt.liegt, 0.5, 0.3, 0.05]], bricht: [[W.bricht.auf, -0.8, -0.5, 0.06]], tot: [[1.65, 0.5, 0.4, 0.05]] };

const ART = {
  W, zustaende: ZUSTAND, teile: { schwarm: 1.5, holz: 0.8, kern: 0.6, auge_l: 0.45, auge_r: 0.45, kiefer: 0.35 }, vorsatz: 'fm_', modell: new URL('../../../modelle/figuren56/fliegenmaske.glb', import.meta.url).href,
  glanz: { augen: 'koerper' }, huelle: /maske/, lose: ['schale_l', 'schale_r', 'kiefer'], punkte: 'Maske <q data-t="auge_r"></q><q data-t="kiefer"></q><q data-t="auge_l"></q>',
};

export class Fliegenmaske extends Riese {
  constructor(o) {
    super(o, ART);
    this.haltung = new RiesenPose({ stand: STAND, kurven: KURVEN, aufprall: AUFPRALL, hart: ['faellt', 'tot', 'bricht'], atem: { ruht: [1, 0], gehen: [1.9, 0.07], faust: [2.2, 0.03], fegen: [2.2, 0.03], schlange: [3, 0.02], wirbel: [2.4, 0.08], faellt: [1, 0], tot: [1, 0] },
      zittern: (Z, t) => (Z === 'bricht' ? (t < W.bricht.auf ? 2.2 : 0.4) : Z === 'faellt' ? (t > 1.2 && t < W.faellt.hoch ? 0.35 : 0) : Z === 'steigt' ? (t < 2 ? 0.8 : 0) : Z === 'tot' ? (t < 1 ? 2.5 : 0) : 0.15) });
  }
  async laden(loader) {
    await super.laden(loader); this.obj.traverse(o => { if (o.isMesh && /auge|nest/.test(o.material.name)) o.castShadow = true; });
    // Augen und Nest leuchten je für sich
    this.licht = {}; for (const n of ['auge_l', 'auge_r', 'nest']) this.N[n].traverse(o => { if (o.isMesh) { const m = o.material = o.material.clone(); m.emissive.set('#ffffff'); this.licht[n] = m; } });
    for (const n of ['rest_l', 'rest_r']) this.N[n].traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissiveIntensity = 0; } }); return this;
  }
  gliederBauen() { return []; }
  // Fahrbahn einer Brücke: feste Höhe in der Mitte des Felds, längs leicht gewölbt (woelbung: Abfall je m²)
  boden(x, z) { const M = this.M, F = this.feld; if (M.boden == null) return this.hoehe(x, z); const l = F.z1 - F.z0 >= F.x1 - F.x0 ? z - (F.z0 + F.z1) / 2 : x - (F.x0 + F.x1) / 2; return M.boden - (M.woelbung || 0) * l * l; }
  amBoden(h) { const y = h.fuss.y - this.boden(h.fuss.x, h.fuss.z); return y < 0.45 && y > -1.5; }
  oben(h) { return h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > -1.5; }   // steht nicht unten im Flussbett
  colliderBauen() {
    const N = this.N, frei = () => this.offen, F = (z, k, r, a, b, wenn) => this.form(z, k, r, a, b, wenn ? () => frei() && wenn() : frei), heil = () => !this.weg.maske;
    F('auge_l', N.auge_l, 0.40, [0, 0, 0.0], null, heil); F('auge_r', N.auge_r, 0.40, [0, 0, 0.0], null, heil); F('kiefer', N.kiefer, 0.17, [0, -0.05, 0.05], [0, -0.75, 0.20], heil); F('holz', N.koerper, 0.62, [0, 0.25, -0.2], [0, -0.45, -0.2], heil); F('kern', N.nest, 0.58, [0, 0.15, 0], [0, -0.2, 0], () => this.weg.maske);
    // Schwarm: Kugeln auf den Kapseln des Leibs
    this.wolke = Array.from({ length: 9 }, () => { const c = this.welt.createCollider(R.ColliderDesc.ball(0.8).setTranslation(0, -60, 0).setCollisionGroups(GRUPPE_GEGNER)); this.handles.set(c.handle, { puppe: this.ziel.schwarm, teil: 'rumpf' }); return c; });
  }
  colliderNachfuehren() {
    super.colliderNachfuehren(); if (!this.leib || !this.wolke) return; const an = !this.tot && this.sichtbar && !this.ziel.schwarm.zu && this.zustand !== 'ruht', m = this.maskeP(), S = this.leib.S.filter(s => s.dicht > 0.35 && s.ra + s.rb > 0.7);
    this.wolke.forEach((c, i) => {
      const s = an && S.length ? S[Math.floor(i * S.length / this.wolke.length)] : null; let p = null, r = 0; if (s) { const u = (i * 0.37) % 1; p = s.a.clone().lerp(s.b, 0.25 + 0.5 * u); r = klemm((s.ra + (s.rb - s.ra) * u) * 0.92, 0.25, 1.4); }
      if (p && this.offen && p.distanceTo(m) < r + 1.25) { const w = p.clone().sub(m); if (w.dot(this.maskeVorn()) > -0.2) p = null; else r = Math.min(r, Math.max(0.2, w.length() - 0.95)); }   // vor der freien Maske schwirrt nichts, was Schüsse abfängt
      c.setEnabled(!!p); if (p) { c.setRadius(r); c.setTranslation({ x: p.x, y: p.y, z: p.z }); }
    });
  }
  warnBauen() {
    this.leib = new Schwarmleib(this.szene, { kapseln: N_ + SPEERE, fliegen: globalThis.HANDY?.an ? 220 : 620 }); const Z = this.fx.zeichen;
    this.warn = { kreis: Z.neu({ art: 'warn', r: 2 }), kreis2: Z.neu({ art: 'warn', r: 2 }), innen: Z.neu({ art: 'welle', farbe: '#c9a96a' }), bahn: Z.neu({ art: 'bahn', breite: W.schlange.breite * 2 }), ringe: [0, 1, 2].map(() => Z.neu({ art: 'welle', farbe: '#b8a24a' })), speere: Array.from({ length: SPEERE }, () => Z.neu({ art: 'warn', r: W.speere.r })) };
  }
  neu() {
    Object.assign(this, { ziel_: null, ziel2: null, getroffen: null, bahn_: null, ringe: [], speerO: [], seite: 1, vGeh: V(), letzte: '', wirr: 0, reissBis: 0, blitzBis: 0, wasserBis: 0, haeltFest: 0, kurz: 0, stossT: 0, ruheT: 1.2, schwenk: 1, gestalt: '' });
    this.T = { faust: 0, fegen: 3, schlange: 1, wirbel: 7, speere: 4 }; this.weg = {}; const z = this.ziel;
    for (const n of ['auge_l', 'auge_r']) z[n].wert = z[n].voll = W.auge; z.kiefer.wert = z.kiefer.voll = W.kiefer; z.schwarm.wert = z.schwarm.voll = W.schwarm; for (const n of ['holz', 'kern']) z[n].wert = z[n].voll = 1;
    for (const s of ['l', 'r']) { this.N['auge_' + s].visible = true; this.N['rest_' + s].visible = false; } this.leib?.leben();
  }
  // liegt oder hält sie eine Gestalt? Nur dann ist die Maske zu treffen
  get offen() {
    if (this.tot) return false; const Z = this.zustand, t = this.zt; if (Z === 'ruht' || Z === 'gehen') return false; if (this.weg.maske && Z !== 'bricht') return t > 0.5;
    return Z === 'faust' ? t > F_.warn + 0.1 && t < F_.dauer - 0.3 + this.nachschlag : Z === 'fegen' ? t > G_.warn + G_.schwung * 0.7 && t < G_.dauer - 0.3 : Z === 'schlange' ? (t > 0.7 && t < W.schlange.warn) || (this.stossT > 0 && t > this.stossT + 0.25) : Z === 'wirbel' ? t > 0.8 : Z === 'speere' ? t > 0.4 && t < 3.0 : Z === 'faellt' ? t > 0.15 && t < W.faellt.dauer - 0.5 : Z === 'steigt' ? t > 2.2 : false;
  }
  get unverwundbar() { return (this.zustand === 'steigt' && this.zt < 2.2) || (this.zustand === 'bricht' && this.zt < W.bricht.auf); }
  get nachschlag() { return this.phase2 && this.zustand === 'faust' && this.ziel2 !== null ? 1.1 : 0; }   // in der zweiten Hälfte schlägt der Riese zweimal
  get tief() { return this.p && Object.values(this.ziel).some(z => !z.tot && !z.zu && z.name !== 'schwarm' && z.p.y < z.rumpf.y - 0.1); }
  maskeP() { return this.N.koerper.getWorldPosition(V()); }
  maskeVorn() { return V(0, 0, 1).transformDirection(this.N.koerper.matrixWorld); }

  // ---------- Ablauf ----------
  erwachen() {
    if (this.zustand !== 'ruht' || this.tot || this.gast) return;
    this.kampf = true; this.setze('steigt'); this.p.copy(this.start); this.p.y = this.boden(this.p.x, this.p.z); this.blick = this.startBlick; this.ton('fmaske_formen', { pegel: 1.1 }); this.ton('fmaske_ruf', { pegel: 1.2, nach: W.steigt.ruf }); this.melden(W.titel, 'Der Schwarm sucht eine Gestalt');
  }
  denken(dt, o) {
    let { lebend, ziel, d, winkel } = o; lebend = lebend.filter(h => this.oben(h)); if (!lebend.length) { this.ruheT = Math.max(this.ruheT, 1.2); lebend = []; } else if (!lebend.includes(ziel)) { ziel = this.zielH = lebend.reduce((a, b) => (this.ab(a) <= this.ab(b) ? a : b)); this.zielP = ziel.fuss; d = this.ab(ziel); winkel = wd(this.zu(ziel.fuss), this.blick); }
    const t = this.zt, wild = this.phase2 ? 1.25 : 1, f = dt * wild * (1 + 0.1 * (this.spieler - 1)), F = this.T; for (const k in F) F[k] -= f;
    this.ringeRechnen(dt, lebend); const los = n => { F[n] = W[n].pause; this.letzte = n; this.setze(n); this.zt = 0; this.getroffen = new Set(); this.ziel_ = this.ziel2 = null; this.stossT = 0; this.ton('fmaske_formen', { pegel: 0.9 }); };
    if (this.zustand !== 'gehen') this.vGeh.multiplyScalar(Math.exp(-dt * 5));
    switch (this.zustand) {
      case 'steigt': if (t > 2) this.drehen(dt, this.zu(ziel.fuss)); if (t > W.steigt.dauer) this.wolkeWerden(); break;
      case 'gehen': {
        this.drehen(dt, this.zu(ziel.fuss)); if ((this.ruheT -= dt) < 0) {
          const kann = [];   // jede Gestalt, die passt, die zuletzt gezeigte möglichst nicht wieder
          if (F.faust < 0 && d < W.faust.weite && d > W.faust.min) kann.push(['faust', 3]); if (F.fegen < 0 && d < W.fegen.weite) kann.push(['fegen', 3]); if (F.schlange < 0 && d > W.schlange.min) kann.push(['schlange', 3]); if (F.wirbel < 0 && d < W.wirbel.weite) kann.push(['wirbel', 4]); if (F.speere < 0 && !this.ziel.kiefer.tot && d > W.speere.min) kann.push(['speere', 3]);
          const wahl = kann.map(([n, g]) => [n, n === this.letzte ? 0.2 : g]); let s = wahl.reduce((a, b) => a + b[1], 0) * Math.random(); for (const [n, g] of wahl) if ((s -= g) <= 0) { los(n); break; } if (this.zustand !== 'gehen') { if (this.zustand === 'speere') this.speereZielen(lebend, ziel); if (this.zustand === 'fegen') this.seite = winkel >= 0 ? 1 : -1; if (this.zustand === 'faust') this.seite = winkel >= 0 ? 1 : -1; break; }
        }
        // schwebt seitlich um ihr Ziel, nicht zu nah
        const r = V(ziel.fuss.x - this.p.x, 0, ziel.fuss.z - this.p.z).normalize(), s = V(r.z, 0, -r.x), v = W.gehen * wild * (this.langsamBis > this.uhr ? 0.5 : 1), soll = r.multiplyScalar(klemm((d - W.fern) / 2, -0.8, 1)).addScaledVector(s, 0.7 * this.schwenk).multiplyScalar(v);
        this.vGeh.lerp(soll, Math.min(1, dt * 2.2)); const vor = this.p.clone(); this.schieben(this.vGeh.clone().multiplyScalar(dt), 1.2); if (this.p.distanceToSquared(vor) < (v * dt * 0.25) ** 2) { if ((this.stehT = (this.stehT || 0) + dt) > 0.4) { this.schwenk *= -1; this.stehT = 0; } } else this.stehT = 0; break;
      }
      case 'faust': {
        const S = W.faust, zwei = S.warn + 1.1; if (t < S.ziel - this.blind) { this.drehen(dt, this.zu(ziel.fuss)); this.ziel_ = this.faustOrt(ziel.fuss); }
        if (t >= S.warn && !this.getroffen.has('a')) { this.getroffen.add('a'); this.schlag(this.ziel_, lebend); if (this.phase2) this.ziel2 = this.faustOrt(ziel.fuss); }
        if (this.phase2 && t >= S.warn && t < S.warn + 0.35) this.ziel2 = this.faustOrt(ziel.fuss); if (this.phase2 && t >= zwei && !this.getroffen.has('b')) { this.getroffen.add('b'); this.schlag(this.ziel2, lebend); }
        if (t > S.dauer + this.nachschlag) this.wolkeWerden(); break;
      }
      case 'fegen': {
        const S = W.fegen; if (t < S.warn - 0.45) this.drehen(dt, this.zu(ziel.fuss), 0.8);
        if (t >= S.warn && t < S.warn + S.schwung) {
          if (!this.getroffen.has('ton')) { this.getroffen.add('ton'); this.ton('fmaske_fegen', { pegel: 1.1 }); } const a = this.fegWinkel(t) * this.seite;
          for (const h of lebend) { const k = h.id ?? 'ich', l = this.ab(h), q = wd(this.zu(h.fuss), this.blick) * this.seite, von = this.fegWinkel(t - dt) * 1; if (this.getroffen.has(k) || l < S.innen - 0.2 || l > S.aussen + 0.2 || h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > S.hoch && !this.stehtErhoeht(h)) continue; const w = a * this.seite; if (q <= von + 0.12 && q >= w - 0.12) { this.getroffen.add(k); this.treffen(h, S.schaden, V(-Math.cos(this.blick), 0, Math.sin(this.blick)).multiplyScalar(this.seite).add(V(h.fuss.x - this.p.x, 0, h.fuss.z - this.p.z).normalize().multiplyScalar(0.6)), S.wucht); } }
        }
        if (t > S.warn + S.schwung + 0.4) this.drehen(dt, this.zu(ziel.fuss), 0.35); if (t > S.dauer) this.wolkeWerden(); break;
      }
      case 'schlange': {
        const S = W.schlange; if (t < S.ziel - this.blind) { this.drehen(dt, this.zu(ziel.fuss), 1.3); this.bahn_ = this.schlangenBahn(); }
        if (t >= S.warn && !this.stossT) {
          if (!this.getroffen.has('ton')) { this.getroffen.add('ton'); this.ton('fmaske_rasen', { pegel: 1.2 }); } const B = this.bahn_, weg = Math.min(B.l, (t - S.warn) * S.tempo); this.p.set(B.a.x + B.r.x * weg, 0, B.a.z + B.r.z * weg); this.p.y = this.boden(this.p.x, this.p.z);
          for (const h of lebend) { const k = h.id ?? 'ich', dx = h.fuss.x - B.a.x, dz = h.fuss.z - B.a.z, l = dx * B.r.x + dz * B.r.z, q = dx * B.r.z - dz * B.r.x; if (!this.getroffen.has(k) && l > -0.5 && l < weg + 1.2 && l > weg - 7 && Math.abs(q) < S.breite + 0.25 && h.fuss.y - this.boden(h.fuss.x, h.fuss.z) < 1.5) { this.getroffen.add(k); this.treffen(h, S.schaden, B.r.clone().add(V(B.r.z * Math.sign(q), 0, -B.r.x * Math.sign(q))), S.wucht); } }
          if (weg >= B.l) this.stossT = t;
        }
        if (this.stossT) { this.drehen(dt, this.zu(ziel.fuss), 1.1); if (t > this.stossT + S.danach) this.wolkeWerden(); } break;
      }
      case 'wirbel': {
        const S = W.wirbel, ende = S.warn + S.laeuft; if (t < ende) this.drehen(dt, this.zu(ziel.fuss), 0.5);
        if (t >= S.warn && t < ende) {
          if (!this.getroffen.has('ton')) { this.getroffen.add('ton'); this.ton('fmaske_wirbel', { pegel: 1.2 }); this.stichT = 0; } if (d > 0.4) this.schieben(V(ziel.fuss.x - this.p.x, 0, ziel.fuss.z - this.p.z).normalize().multiplyScalar(S.tempo * wild * dt), 1.0);
          if ((this.stichT -= dt) < 0) { this.stichT = S.takt; for (const h of lebend) if (this.ab(h) < S.r && h.fuss.y - this.p.y < 3) this.gegner.beiTreffer?.({ schaden: S.schaden, richtung: V(h.fuss.x - this.p.x, 0, h.fuss.z - this.p.z).normalize(), wucht: 0.5, schwer: false, von: null, ziel: h.id ?? null }); }
          (this.phase2 ? S.ringe2 : S.ringe).forEach((r, i) => { if (t >= r && !this.getroffen.has('r' + i)) { this.getroffen.add('r' + i); this.ringe.push({ mitte: this.p.clone(), getroffen: new Set(), t: 0 }); this.ton('fmaske_ring', { pegel: 1 }); } });
        }
        if (t > ende + 0.6) this.drehen(dt, this.zu(ziel.fuss), 0.4); if (t > ende + S.danach) this.wolkeWerden(); break;
      }
      case 'speere': {
        const S = W.speere; this.drehen(dt, this.zu(ziel.fuss), 0.8);
        for (const q of this.speerO) if (!q.ab && t >= q.t - 0.38) { q.ab = true; this.ton('fmaske_ring', { pegel: 0.55, tief: -5 }); } for (const q of this.speerO) if (!q.da && t >= q.t) { q.da = true; this.kreis(q.p, S.r, S.schaden, S.wucht, lebend); this.ton('fmaske_speer', { p: q.p, pegel: 0.9 }); }
        if (t > S.dauer + (this.phase2 ? 0.5 : 0)) this.wolkeWerden(); break;
      }
      case 'faellt': if (t > W.faellt.hoch - 0.2) this.drehen(dt, this.zu(ziel.fuss), 0.7); if (this.haeltFest > 0 && t > 1.2 && t < W.faellt.hoch) { this.haeltFest -= dt; this.zt -= dt; } else if (this.kurz && t > 1.1 && t < W.faellt.hoch) { this.zt += dt * (W.faellt.hoch - 1.1) / Math.max(0.3, this.kurz) - dt; }
        if (t > W.faellt.hoch && !this.getroffen?.has?.('auf')) { (this.getroffen ||= new Set()).add('auf'); this.ton('fmaske_formen', { pegel: 1 }); } if (t > W.faellt.dauer) { this.ziel.schwarm.wert = this.ziel.schwarm.voll; this.kurz = 0; this.wolkeWerden(); } break;
      case 'bricht': if (t > W.bricht.dauer) { this.ziel.schwarm.wert = this.ziel.schwarm.voll; this.wolkeWerden(); } break;
    }
  }
  wolkeWerden() { this.setze('gehen'); this.ruheT = W.pause[this.phase2 ? 1 : 0] * zw(0.8, 1.3) / (1 + 0.1 * (this.spieler - 1)); this.ziel_ = this.ziel2 = this.bahn_ = null; this.speerO = []; if (Math.random() < 0.5) this.schwenk *= -1; if (Math.random() < 0.5) this.ton('fmaske_summen', { pegel: 0.8 }); }
  get blind() { return !this.weg.maske && this.ziel.auge_l.tot && this.ziel.auge_r.tot ? W.blind : 0; }
  faustOrt(q) { const dx = q.x - this.p.x, dz = q.z - this.p.z, l = klemm(Math.hypot(dx, dz), 2.6, W.faust.weite - 0.6), w = this.blick + klemm(wd(Math.atan2(dx, dz), this.blick), -0.9, 0.9), p = V(this.p.x + Math.sin(w) * l, 0, this.p.z + Math.cos(w) * l); p.y = this.boden(p.x, p.z); return p; }
  schlag(p, lebend) { if (!p) return; this.kreis(p, W.faust.r, W.faust.schaden, W.faust.wucht, lebend); this.ton('fmaske_schlag', { p, pegel: 1.2 }); }
  // Winkel des fegenden Arms (seite 1: von links nach rechts)
  fegWinkel(t) { const S = W.fegen, u = klemm((t - S.warn) / S.schwung, 0, 1); return S.bogen * (1 - 2 * u * u * (3 - 2 * u)); }
  schlangenBahn() { const r = this.vorn(), F = this.feld, a = this.p.clone(); let l = W.schlange.laenge; for (const [k, lo, hi] of [['x', F.x0 + 1, F.x1 - 1], ['z', F.z0 + 1, F.z1 - 1]]) { if (r[k] > 1e-3) l = Math.min(l, (hi - a[k]) / r[k]); else if (r[k] < -1e-3) l = Math.min(l, (lo - a[k]) / r[k]); } return { a, r, l: Math.max(2, l) }; }
  speereZielen(lebend, ziel) {
    const S = W.speere, n = this.phase2 ? S.n2 : S.n; this.speerO = []; for (let i = 0; i < Math.min(SPEERE, Math.max(n, lebend.length)); i++) { const h = i < lebend.length ? lebend[i] : ziel, w = zw(0, 6.28), r = i < lebend.length ? 0 : zw(1.2, 3.2), p = V(h.fuss.x + Math.sin(w) * r, 0, h.fuss.z + Math.cos(w) * r); p.y = this.boden(p.x, p.z); this.speerO.push({ p, t: S.warn + 0.25 + i * S.takt, da: false }); }
  }
  ringeRechnen(dt, lebend) { const S = W.wirbel; for (const q of this.ringe) { q.t += dt; this.welle(q, S.von + q.t * S.wellenTempo, S.breite, S.welle, 1.6, lebend); } this.ringe = this.ringe.filter(q => S.von + q.t * S.wellenTempo < S.bis); }

  // ---------- Treffer ----------
  teilSchaden(z, n, info, element, gift) {
    const viele = 1 + W.mehrSpieler * (this.spieler - 1); if (z.name === 'schwarm') { if (z.zu) return [0, 0]; const x = n * (W.frisst[element] ?? 1); return [n * W.anteil, x / viele]; }
    if (gift) n *= W.gift; else if (info.art === 'zauber') n *= W.zauber; else if (info.art === 'schuss' && z.name !== 'holz') n *= W.kugel; else if (info.art === 'brand') n *= W.brand;
    if (z.name === 'kern') n *= z.p.y < z.rumpf.y - 0.1 ? W.kernTief : W.kern; else if (z.name === 'holz') n *= W.holz; return [n, STELLEN.includes(z.name) ? n / viele : 0];
  }
  // Auge oder Rüssel zerspringt: sie stürzt; der Schwarm reißt: sie stürzt länger
  bricht(z) {
    if (z.name === 'schwarm') { z.wert = 0; if (['faellt', 'bricht', 'tot'].includes(this.zustand)) return; this.stuerzen('Der Schwarm reißt', this.weg.maske ? 'Das Nest liegt frei' : 'Die Maske liegt frei'); return; }
    if (z.tot || !STELLEN.includes(z.name)) return; z.tot = true; z.wert = 0; this.leben -= this.lebenMax * W.teilBruch; this.stelleWeg(z.name); if (this.leben <= 0) return;
    const T_ = z.name === 'kiefer' ? ['Der Rüssel bricht', 'Keine Speere mehr'] : ['Ein Auge zerspringt', this.blind ? 'Sie ist blind' : 'Eins ist noch heil'];
    if (this.zustand === 'faellt') this.melden(...T_); else if (this.zustand !== 'bricht') this.stuerzen(...T_, W.faellt.kurz);   // am Boden zuckt sie nur, sie bleibt nicht länger liegen
  }
  stelleWeg(n) {
    const p = this.N[n].getWorldPosition(V()), r = this.maskeVorn().setY(0).normalize(); this.weg[n] = true;
    if (n === 'kiefer') { this.abfallen('kiefer', r, 1.2, 1.4, 0.12, { flach: V(0, 1, 0), ton: 'fmaske_sturz' }); this.ton2('fmaske_knackt', { p, pegel: 1.2 }); }
    else { this.N[n].visible = false; this.N[n.replace('auge', 'rest')].visible = true; this.ton2('fmaske_splittert', { p, pegel: 1.3 }); this.fx.splitter?.(p, { n: 30, farbe: '#e0141c', tempo: 5, richtung: r, dauer: 1.1, groesse: 0.13, stoff: 'glut' }); this.fx.funken?.(p, '#ff3a30', 12, 5, 0.5); }
  }
  gastBricht(z) { if (STELLEN.includes(z.name) && !this.weg[z.name]) this.stelleWeg(z.name); }
  stuerzen(text, unter, kurz = 0) { this.ringe = []; this.speerO = []; this.ziel_ = this.ziel2 = this.bahn_ = null; this.stossT = 0; this.getroffen = new Set(); this.haeltFest = 0; this.kurz = kurz; this.setze('faellt'); this.zt = 0; this.ton('fmaske_ruf', { pegel: 1, tief: -2 }); this.ton('fmaske_sturz', { pegel: 1.2, nach: W.faellt.liegt - 0.05 }); this.melden(text, unter); }
  phaseZwei() { this.ringe = []; this.speerO = []; this.setze('bricht'); this.zt = 0; this.ton('fmaske_knackt', { pegel: 1.2 }); this.ton('fmaske_ruf', { pegel: 1.4, nach: W.bricht.auf - 0.5 }); this.melden('Die Maske bricht entzwei', 'Dahinter liegt das Nest'); }
  zehren(teil, text, unter) { const z = this.ziel.schwarm; if (z.zu || this.zustand === 'faellt' || this.zustand === 'bricht' || this.zustand === 'steigt') return; z.wert -= z.voll * teil; if (z.wert <= 0) this.bricht(z); else this.melden(text, unter); }
  beiBlitz() { if (this.uhr < this.blitzBis) return; this.blitzBis = this.uhr + 14; this.zehren(0.4, 'Der Blitz springt durch den Schwarm', 'Er wird dünner'); }
  beiWasser() { if (this.uhr < this.wasserBis) return; this.wasserBis = this.uhr + 9; this.zehren(0.35, 'Nasse Flügel', 'Der Schwarm wird dünner'); }
  festhalten() { if (this.zustand === 'faellt' && !this.haeltFest) this.haeltFest = 1.4; this.langsamBis = Math.max(this.langsamBis, this.uhr + 2.5); }
  sterben() { this.ringe = []; this.speerO = []; this.ton('fmaske_ruf', { pegel: 1.4, tief: 2 }); this.ton('fmaske_knackt', { pegel: 1.3, nach: 0.85 }); this.ton('fmaske_stille', { pegel: 1.2, nach: 0.95 }); this.ton('fmaske_sturz', { pegel: 1.3, nach: 1.6 }); this.melden('Der Schwarm fällt', 'Die Brücke ist frei'); }

  // Was gerade droht, für den Testspieler
  gefahren() {
    if (this.tot) return []; const Z = this.zustand, t = this.zt, A = []; this.gefahrId = Z === this.gefahrZ && t >= (this.gefahrT ?? 0) ? this.gefahrId : {}; this.gefahrZ = Z; this.gefahrT = t; const id = this.gefahrId, kreis = (p, r, bis, i = id) => { if (p && bis > t) A.push({ id: i, form: 'kreis', p, r: r + 0.3, t: bis - t }); };
    if (Z === 'faust') { kreis(this.ziel_, W.faust.r, W.faust.warn); if (this.ziel2) kreis(this.ziel2, W.faust.r, W.faust.warn + 1.1, this.ziel2); } else if (Z === 'fegen') kreis(this.p, W.fegen.aussen, W.fegen.warn + W.fegen.schwung * 0.5);
    else if (Z === 'schlange' && this.bahn_ && !this.stossT) A.push({ id, form: 'bahn', p: this.bahn_.a, dir: this.bahn_.r, l: this.bahn_.l + 1, b: W.schlange.breite + 0.5, t: Math.max(0.05, W.schlange.warn - t) }); else if (Z === 'wirbel' && t < W.wirbel.warn + W.wirbel.laeuft) kreis(this.p, W.wirbel.r + 0.8, Math.max(W.wirbel.warn, t + 0.3)); else if (Z === 'speere') for (const q of this.speerO) if (!q.da) kreis(q.p, W.speere.r, q.t, q);
    for (const q of this.ringe) A.push({ id: q, form: 'ring', p: q.mitte, r: W.wirbel.von + q.t * W.wirbel.wellenTempo, v: W.wirbel.wellenTempo }); return A;
  }

  // ---------- Stand für die Gäste ----------
  standMehr() {
    const e = {}, o = p => [r2(p.x), r2(p.y), r2(p.z)]; if (this.ziel_) e.o = o(this.ziel_); if (this.ziel2) e.o2 = o(this.ziel2); if (this.bahn_) e.a = [...o(this.bahn_.a), r2(this.bahn_.r.x), r2(this.bahn_.r.z), r2(this.bahn_.l)]; if (this.stossT) e.v = r2(this.stossT); if (this.seite < 0) e.h = 1; if (this.weg.maske) e.z = 1;
    if (this.ringe.length) e.m = this.ringe.flatMap(q => [...o(q.mitte), r2(q.t)]); if (this.speerO.length) e.r = this.speerO.flatMap(q => [...o(q.p), r2(q.t)]); return e;
  }
  standLesen(e) {
    const v = (a, i = 0) => V(a[i], a[i + 1], a[i + 2]); this.ziel_ = e.o ? v(e.o) : null; this.ziel2 = e.o2 ? v(e.o2) : null; this.bahn_ = e.a ? { a: v(e.a), r: V(e.a[3], 0, e.a[4]), l: e.a[5] } : null; this.stossT = e.v || 0; this.seite = e.h ? -1 : 1; if (e.z && !this.weg.maske && this.zustand !== 'bricht') this.maskeWeg(true);
    this.ringe = []; for (let i = 0; i < (e.m?.length || 0); i += 4) this.ringe.push({ mitte: v(e.m, i), t: e.m[i + 3] }); this.speerO = []; for (let i = 0; i < (e.r?.length || 0); i += 4) this.speerO.push({ p: v(e.r, i), t: e.r[i + 3], da: this.zt > e.r[i + 3] });
  }

  // ---------- Bild ----------
  schritte() { this.hub = this.schwer = 0; }
  poseAendern(P) {
    const Z = this.zustand, t = this.zt, s = this.seite;
    if (Z === 'schlange' && this.stossT) { const Q = this.haltung.kurve('windet', t - this.stossT, {}); for (const k of ['h', 'z', 'n', 'ki']) P[k] = Q[k]; P.x += 0.35 * Math.sin((t - this.stossT) * 2.1); }
    if (Z === 'gehen') { P.x += 0.35 * Math.sin(this.uhr * 1.1); P.r += 0.10 * Math.sin(this.uhr * 1.4); P.g += 0.12 * Math.sin(this.uhr * 0.8); }
    if (Z === 'wirbel' && t > 0.6) { const u = klemm((t - 0.6) / 0.6, 0, 1) * klemm((W.wirbel.warn + W.wirbel.laeuft + 0.4 - t) / 0.4, 0, 1), a = Math.sin(t * 2.6) * 0.8; P.x += Math.sin(a) * 1.5 * u; P.z -= (1 - Math.cos(a)) * 1.5 * u; P.g += a * 0.8 * u; }
    if ((Z === 'faust' || Z === 'fegen') && s > 0) { [P.lx, P.rx] = [-P.rx, -P.lx]; [P.ly, P.ry] = [P.ry, P.ly]; [P.lz, P.rz] = [P.rz, P.lz]; }   // die Kurven schlagen mit rechts
    const griff = (k, p, u) => { const q = this.obj.worldToLocal(p.clone()); P[k + 'x'] += (q.x - P[k + 'x']) * u; P[k + 'y'] += (q.y + 0.45 - P[k + 'y']) * u; P[k + 'z'] += (q.z - P[k + 'z']) * u; };
    if (Z === 'faust') {
      const eins = s > 0 ? 'l' : 'r', zwei = s > 0 ? 'r' : 'l', S = W.faust; if (this.ziel_ && t > 1.3) griff(eins, this.ziel_, klemm((t - 1.3) / (S.warn - 1.3), 0, 1) ** 2 * glatt((S.warn + 1.15 - t) / 0.7));
      if (this.ziel2 && t > S.warn + 0.2) { const z = S.warn + 1.1, a = klemm((t - S.warn - 0.2) / 0.5, 0, 1), k = zwei; P[k + 'y'] += (6.0 - P[k + 'y']) * a * (t < z ? 1 : 0); if (t > z - 0.3) griff(k, this.ziel2, klemm((t - z + 0.3) / 0.3, 0, 1) ** 2 * glatt((z + 1.15 - t) / 0.7)); P.h += 1.0 * a * klemm((z + 0.2 - t) / 0.3, 0, 1); }
    }
    if (Z === 'fegen') { const S = W.fegen, k = s > 0 ? 'l' : 'r', a = this.fegWinkel(t) * s, u = klemm((t - 0.5) / 0.6, 0, 1) * klemm((S.dauer - 0.7 - t) / 0.6, 0, 1), r = t < S.warn ? 4.6 : 5.7; P[k + 'x'] += (Math.sin(a) * r - P[k + 'x']) * u; P[k + 'z'] += (Math.cos(a) * r - P[k + 'z']) * u; P[k + 'y'] += ((t < S.warn ? 2.4 - 1.7 * klemm((t - 1.1) / 0.4, 0, 1) : 0.7) - P[k + 'y']) * u; P.g += a * 0.25 * u; }
  }
  teilePosieren(dt, Q) {
    const N = this.N, wohin = this.zielP && !this.tot && !['ruht', 'faellt', 'bricht'].includes(this.zustand) ? klemm(wd(this.zu(this.zielP), this.blick) - Q.g, -0.6, 0.6) : 0; this.kopfG = (this.kopfG || 0) + (wohin - (this.kopfG || 0)) * Math.min(1, dt * 5); N.koerper.rotation.y += this.kopfG;
    if (this.zustand === 'bricht' && this.zt >= W.bricht.auf && !this.weg.maske) this.maskeWeg(false); if (this.zustand === 'tot' && this.zt > 0.9 && !this.leib.tot) { this.leib.sterben(); this.fx.rauch?.(this.maskeP(), { n: 7, farbe: '#57523f', groesse: 1.2, dauer: 1.1, tempo: 3.4 }); if (!this.weg.maske) this.maskeWeg(false); }
    if (!this.weg.kiefer && !this.weg.maske) { feder(this.kiS ||= [0, 0], 11, 0.28, dt, (Q.ki * 0.95 - 0.02) * 121); N.kiefer.rotation.set(-klemm(this.kiS[0], -0.3, 1.2), 0, 0.10 * Math.sin(this.uhr * 2.3)); }
    for (const s of ['l', 'r']) { N['fuehler_' + s].rotation.set(0.12 * Math.sin(this.uhr * 3.1 + (s === 'l' ? 0 : 2)) - 0.15 * Q.ki, 0, 0.10 * Math.sin(this.uhr * 2.3 + (s === 'l' ? 1 : 0))); if (!this.weg.maske) for (const i of [1, 2]) this.wehen(`band_${s}${i}`, dt, { traeg: 0.14, max: ['faellt', 'ruht', 'tot'].includes(this.zustand) && this.N.koerper.position.y < 1.4 ? 0.4 : 1.3 }); }
  }
  maskeWeg(gleich) {
    this.weg.maske = true; for (const n of STELLEN) this.ziel[n].tot = true; const v = this.maskeVorn().setY(0).normalize(), q = V(v.z, 0, -v.x); for (const [n, s] of [['schale_l', 1], ['schale_r', -1]]) this.abfallen(n, q.clone().multiplyScalar(s).addScaledVector(v, 0.5).normalize(), 1.42, 2.6, 0.60, { ton: 'fmaske_sturz', dreh: s * 0.5, bogen: 0.8 }); if (!this.weg.kiefer) { this.weg.kiefer = true; this.abfallen('kiefer', v, 1.2, 2.2, 0.12, { flach: V(0, 1, 0), ton: 'fmaske_sturz' }); }
    if (gleich) return; const p = this.maskeP(); this.ton2('fmaske_splittert', { p, pegel: 1 }); this.ton2('fmaske_knackt', { p, pegel: 1.4 }); this.fx.splitter?.(p, { n: 30, farbe: '#5a2a1c', tempo: 6, dauer: 1.2, groesse: 0.12, stoff: 'holz' }); this.fx.rauch?.(p, { n: 12, farbe: '#5c6a24', groesse: 1.5, dauer: 1.4, tempo: 3 });
  }
  ton2(n, o) { toene.spiele(n, { p: this.p, ...o }); }
  // ---------- Gestalten: N_ Kapseln in Metern ----------
  gestalten(dt, Q) {
    const Z = this.zustand, t = this.zt, u = this.uhr, z = this.leib.ziel, m = this.maskeP(), bo = this.p.y, lok = (x, y, zz) => { const q = this.welt2(x, zz); q.y = bo + y; return q; }, voll = this.ziel.schwarm.wert / this.ziel.schwarm.voll, satt = 0.55 + 0.45 * klemm(voll, 0, 1);
    const setze = (i, a, b, ra, rb, dicht = 1, dreh = 0.12) => { const k = z[i]; k.a.copy(a); k.b.copy(b); k.ra = ra; k.rb = rb; k.dicht = dicht * satt; k.dreh = dreh; k.starr = false; k.kappe = k.zug = 1; }; let art = 'wolke', tempo = 5;
    if (Z === 'ruht' || Z === 'faellt' || Z === 'tot' || (Z === 'steigt' && t < 0.7)) art = 'weg'; else if (Z === 'faust' && t < F_.dauer + this.nachschlag - 0.5) art = 'riese'; else if (Z === 'fegen' && t < G_.dauer - 0.5) art = 'riese'; else if (Z === 'schlange') art = 'schlange'; else if (Z === 'wirbel' && t < W.wirbel.warn + W.wirbel.laeuft + W.wirbel.danach - 0.4) art = 'wirbel'; if (Z === 'faellt' && t > W.faellt.hoch) art = 'wolke';
    if (art !== this.gestalt) { this.gestalt = art; this.gestaltT = 0; } this.gestaltT += dt; const fest = klemm((this.gestaltT - 0.5) / 0.4, 0, 1); tempo = 5 + 13 * fest;
    if (art === 'weg') for (let i = 0; i < N_; i++) z[i].dicht = 0;
    else if (art === 'wolke') {
      // sechs dichte Ballen verdecken das Gesicht, drei Bänder kreisen schräg darum und ziehen in Flugrichtung nach
      const v = this.vGlatt, frei = Z === 'speere' && t > 0.35 && t < 3.0 ? 1 : 0, vo = this.vorn(); this.freiK = (this.freiK || 0) + (frei - (this.freiK || 0)) * Math.min(1, dt * 6); const weg = this.freiK, mitte = m.clone().addScaledVector(vo, this.weg.maske ? -0.45 : 0), fern = Z === 'steigt' ? 1 - glatt((t - 0.7) / 1.5) : Z === 'faellt' ? 1 - glatt((t - W.faellt.hoch) / 0.8) : 0;
      for (let i = 0; i < 6; i++) { const a = i * 2.4 + u * (0.6 + 0.1 * i) * (i % 2 ? 1 : -1), c = mitte.clone().add(V(Math.cos(a) * 0.62, -0.62 + 0.25 * i + 0.14 * Math.sin(u * 1.9 + i), Math.sin(a) * 0.62)), q = V(-Math.sin(a), 0.4 * Math.sin(u * 1.3 + i), Math.cos(a)).multiplyScalar(0.34); c.addScaledVector(vo, -weg * (Math.max(0, c.clone().sub(m).dot(vo)) + 0.9)); setze(i, c.clone().sub(q), c.clone().add(q), 0.62, 0.50, 1, 0.25); }
      for (let b = 0; b < 3; b++) for (let j = 0; j < 6; j++) {
        const ort = k => { const a = b * 2.09 + u * (1.5 + 0.25 * b) * (b === 1 ? -1 : 1) - k * 0.52 * (b === 1 ? -1 : 1), r = (1.25 + 0.16 * k + 0.12 * Math.sin(u * 1.7 + b * 2)) * (1 + 3.2 * fern), n = 0.5 - 0.42 * b + 0.2 * Math.sin(u * 0.7 + b), q = V(Math.cos(a) * r, Math.sin(a + b) * n * r + 0.25 * Math.sin(u * 2.1 + k * 0.7 + b), Math.sin(a) * r); q.add(mitte).addScaledVector(v, -0.075 * k); q.addScaledVector(vo, -weg * Math.max(0, q.clone().sub(m).dot(vo) + 0.2)); q.y = Math.max(q.y, bo + 0.3); return q; }, d = k => 0.62 * (1 - k / 6.4) * (0.55 + 0.45 * Math.sin((k + 0.9) * 0.75) ** 2) + 0.05;
        setze(6 + b * 6 + j, ort(j), ort(j + 1), d(j), d(j + 1), 0.42, 0.6); z[6 + b * 6 + j].zug = 1.6;
      }
      tempo = 7;
    } else if (art === 'riese') {
      const q = this.obj.worldToLocal(m.clone()), nest = this.weg.maske ? 0.42 : 0; q.z -= nest; const hoch = q.y, H = [V(Q.lx, Q.ly, Q.lz), V(Q.rx, Q.ry, Q.rz)], w = p => lok(p.x, p.y, p.z), brust = V(q.x * 0.6, hoch - 0.85, q.z - 1.05), bauch = V(q.x * 0.35, Math.max(1.3, hoch * 0.52), (q.z - 1.0) * 0.45 - 0.35);
      setze(0, w(brust), w(bauch), 1.12, 0.86); const unten = i => w(V(bauch.x * (1 - i / 2) + Math.sin(u * 2.6 + i * 1.9) * 0.22, bauch.y + (0.1 - bauch.y) * (i / 2), bauch.z + (-0.2 - bauch.z) * (i / 2) + Math.cos(u * 2.2 + i * 1.7) * 0.18)); setze(1, w(bauch), unten(1), 0.82, 0.46, 1, 0.8); setze(2, unten(1), unten(2), 0.44, 0.20, 1, 1.6); setze(3, w(V(q.x - 0.25, hoch + 0.55, q.z - 0.95)), w(V(q.x + 0.25, hoch - 0.2, q.z - 1.0)), 0.78, 0.92, 1, 0.1);
      H.forEach((h, j) => {
        const s = j ? -1 : 1, sch = V(brust.x + 1.45 * s, brust.y + 0.42, brust.z), mitte = sch.clone().add(h).multiplyScalar(0.5), l = sch.distanceTo(h), beule = Math.max(0.15, 1.1 - 0.16 * l), ell = mitte.add(V(0.75 * s * beule, 0.55 * beule, -0.55 * beule)), r = h.clone().sub(ell).normalize(), k = 4 + j * 6;
        setze(k, w(brust.clone().add(V(0.35 * s, 0.3, 0))), w(sch), 0.80, 0.74); setze(k + 1, w(sch), w(ell), 0.62, 0.46, 1, 0.25); setze(k + 2, w(ell), w(h), 0.46, 0.52, 1, 0.3); setze(k + 3, w(h), w(h.clone().addScaledVector(r, 0.35)), 0.66, 0.60, 1, 0.4);
        const quer = r.clone().cross(HOCH); if (quer.lengthSq() < 0.05) quer.set(1, 0, 0); quer.normalize(); const auf = quer.clone().cross(r).normalize(); for (const f of [0, 1]) { const a = h.clone().addScaledVector(r, 0.55).addScaledVector(quer, f ? 0.34 : -0.34), b = a.clone().addScaledVector(r, 0.85).addScaledVector(quer, f ? 0.22 : -0.22).addScaledVector(auf, -0.25); setze(k + 4 + f, w(a), w(b), 0.30, 0.10, 1, 0.5); }
        // Fetzen, die von Schulter, Ellbogen und Rücken abwehen
        const fz = (n, von, hin, l, d) => { const q = u * 2.3 + n * 1.9, e = von.clone().addScaledVector(hin, l).add(V(0.22 * Math.sin(q), 0.18 * Math.sin(q * 1.3 + 1), 0.2 * Math.cos(q))); setze(n, w(von), w(e), d, 0.10, 0.44, 0.9); z[n].zug = 1.5; }; fz(16 + j, sch.clone().add(V(0.25 * s, 0.35, -0.2)), V(0.5 * s, 0.75, -0.75), 0.95, 0.42); fz(18 + j, ell.clone().add(V(0, -0.1, -0.2)), V(0.35 * s, -0.5, -0.8), 0.9, 0.30); fz(20 + j, brust.clone().add(V(0.5 * s, -0.3, -0.6)), V(0.35 * s, 0.15, -1), 1.25, 0.46); fz(22 + j, bauch.clone().add(V(0.45 * s, 0, -0.2)), V(0.5 * s, -0.75, -0.6), 0.85, 0.34);
      });
    } else if (art === 'schlange') {
      // hinter dem Kopf her auf der Bahn, davor als Knäuel am Boden
      const B = this.bahn_, weg = B && t >= W.schlange.warn ? B.r.clone().setY(0).dot(this.p.clone().sub(B.a)) : 0, kopf = m.clone().addScaledVector(this.maskeVorn(), this.weg.maske ? -1.2 : -0.75), P = [kopf], rauf = klemm((Q.h - 0.9) / 1.6, 0, 1), o = B ? B.a : this.p;
      for (let i = 1; i <= N_; i++) {
        const s = i * 0.52, ab = weg - s, w = i * 0.62 + u * 0.5, r = 0.75 + 0.05 * i, kn = V(o.x + Math.cos(w) * r, 0, o.z + Math.sin(w) * r); let p;
        if (B && ab > -0.4) { const e = Math.sin(s * 1.15 - u * (this.stossT ? 1.6 : 7)) * Math.min(0.75, s * 0.14); p = V(B.a.x + B.r.x * ab + B.r.z * e, 0, B.a.z + B.r.z * ab - B.r.x * e); if (ab < 1.2) p.lerp(kn, klemm((1.2 - ab) / 1.6, 0, 1)); } else p = kn;
        const y = this.boden(p.x, p.z) + 0.42 + 0.18 * Math.max(0, Math.sin(s * 1.7 - u * 3)); p.y = i < 7 ? y + (kopf.y - y) * (1 - glatt(i / 7)) * Math.max(rauf, 0.35) : y; if (i < 6) { p.x += (kopf.x - p.x) * (1 - i / 6) * 0.7; p.z += (kopf.z - p.z) * (1 - i / 6) * 0.7; } P.push(p);
      }
      for (let i = 0; i < N_; i++) { const r = j => (j < 1 ? 0.80 : 0.70 * (1 - (j / (N_ + 0.6)) ** 1.6) + 0.05 * Math.sin(j * 1.3 - u * 6)); setze(i, P[i], P[i + 1], r(i), r(i + 1), 1, 0.35); z[i].starr = i < 7 && this.gestaltT > 0.9; } tempo = 6 + 16 * fest;
    } else if (art === 'wirbel') {
      // Trichter aus flachen, schnell kreisenden Ringen, oben weit offen, darum lose Bänder; danach sackt alles zu einem Haufen hinter der Maske zusammen
      const ende = W.wirbel.warn + W.wirbel.laeuft, matt = glatt((t - ende) / 0.7), H = 5.6 * (1 - 0.70 * matt), da = glatt(t / 1.1), hin = this.vorn().multiplyScalar(-1.3 * matt), kern = 12;
      const c = q => { const y = q * H; return this.p.clone().add(hin).add(V(Math.sin(y * 1.0 + u * 3.4) * 0.09 * y, y + 0.05, Math.cos(y * 0.9 + u * 2.9) * 0.09 * y)); }, r = q => (0.24 + 0.35 * q + 1.75 * q ** 2.6 + 0.35 * matt * (1 - q)) * (0.45 + 0.55 * da) * (1 - 0.45 * matt);
      for (let i = 0; i < kern; i++) { const a = i / kern, b = (i + 1) / kern, st = 1 + 0.10 * (i % 2 ? 1 : -1) * (1 - matt); setze(i, c(a), c(b), r(a) * st, r(b) * st, 0.80, (3.0 - 1.7 * a) * (1 - 0.7 * matt)); z[i].kappe = 0.12 + 0.6 * matt; z[i].zug = 1 + 2.2 * (1 - matt); }
      for (let i = 0; i < 12; i++) { const st = i % 3, j = Math.floor(i / 3), q = 0.10 + 0.32 * st + 0.05 * Math.sin(u * 1.3 + st), ort = k => { const a = -u * (6.5 - st) * (1 - 0.6 * matt) + st * 2.1 + k * 0.62, R_ = r(q) * 1.25 + 0.35 + 0.05 * k; return c(q).add(V(Math.cos(a) * R_, 0.10 * k, Math.sin(a) * R_)); }, d = k => 0.34 * (1 - Math.abs(k - 1.6) / 3.2) * (1 - 0.4 * matt); setze(kern + i, ort(j), ort(j + 1), d(j), d(j + 1), 0.40, 0.8); z[kern + i].starr = this.gestaltT > 0.9; z[kern + i].zug = 2; } tempo = 9;
    }
    // Speere: Fliegen schießen in Bündeln auf die Kreise
    for (let i = 0; i < SPEERE; i++) { const k = z[N_ + i], q = Z === 'speere' ? this.speerO[i] : null, v = q ? (t - q.t + 0.38) / 0.38 : -1; if (!q || v < 0 || t > q.t + 0.45) { k.dicht = 0; continue; } const von = m.clone().add(V(0, 1.4, 0)), kopf = von.clone().lerp(q.p, klemm(v, 0, 1)), hinten = von.clone().lerp(q.p, klemm(v - 0.55, 0, 1)); kopf.y += 1.6 * Math.sin(Math.PI * klemm(v, 0, 1)) + 0.2; hinten.y += 1.6 * Math.sin(Math.PI * klemm(v - 0.55, 0, 1)) + 0.2; k.a.copy(hinten); k.b.copy(kopf); k.ra = 0.36; k.rb = 0.09; k.dicht = 0.62; k.dreh = 2.2; k.zug = 2; k.kappe = 1.8; const s = this.leib.S[N_ + i]; s.a.copy(hinten); s.b.copy(kopf); s.ra = 0.36; s.rb = 0.09; s.dicht = 0.62; s.kappe = 1.8; }
    this.leib.fliessen(dt, tempo);
  }
  zieleNachfuehren() {
    const N = this.N, z = this.ziel, ruht = this.zustand === 'ruht', frei = this.offen, weg = !!this.weg.maske; for (const n of STELLEN) z[n].zu = !frei || weg; z.holz.zu = !frei || weg; z.kern.zu = !frei || !weg; z.schwarm.zu = ruht || ['faellt', 'bricht', 'tot'].includes(this.zustand) || (this.zustand === 'steigt' && this.zt < 2.2);
    const stelle = (q, k, a) => { k.localToWorld(q.rumpf.copy(a)); q.kopf.copy(q.rumpf); const y = this.boden(q.rumpf.x, q.rumpf.z); if (q.rumpf.y - y < W.reicht) q.p.set(q.rumpf.x, y, q.rumpf.z); else q.p.copy(q.rumpf); };
    stelle(z.auge_l, N.auge_l, V(0, 0, 0.15)); stelle(z.auge_r, N.auge_r, V(0, 0, 0.15)); stelle(z.kiefer, N.kiefer, V(0, -0.45, 0.2)); stelle(z.holz, N.koerper, V(0, 0, 0)); stelle(z.kern, N.nest, V(0, 0, 0.2)); const m = this.maskeP(); z.schwarm.p.copy(this.p); z.schwarm.rumpf.copy(m).lerp(this.p, 0.25); z.schwarm.kopf.copy(m);
  }
  zeichnen(dt) {
    const Z = this.zustand, t = this.zt, w = this.warn; this.gestalten(dt, this.Q); this.aufschlag(dt); w.kreis.an = w.kreis2.an = w.innen.an = false;
    const kreis = (K, p, r, u) => { K.an = u >= 0 && u < 1.06; K.p.copy(p); K.r = r; K.u = klemm(u, 0, 1); };
    if (Z === 'faust') { if (this.ziel_) kreis(w.kreis, this.ziel_, W.faust.r, t / W.faust.warn); if (this.ziel2) kreis(w.kreis2, this.ziel2, W.faust.r, (t - W.faust.warn) / 1.1); } else if (Z === 'fegen' && t < W.fegen.warn + W.fegen.schwung) { kreis(w.kreis, this.p, W.fegen.aussen, t / (W.fegen.warn + 0.1)); w.innen.an = true; w.innen.p.copy(this.p); w.innen.r = W.fegen.innen; w.innen.kraft = 1.1; } else if (Z === 'wirbel' && t < W.wirbel.warn) kreis(w.kreis, this.p, W.wirbel.r, t / W.wirbel.warn);
    const B = w.bahn; B.an = Z === 'schlange' && !!this.bahn_ && !this.stossT && t > 0.2; if (B.an) { B.p.copy(this.bahn_.a); B.blick = Math.atan2(this.bahn_.r.x, this.bahn_.r.z); B.laenge = this.bahn_.l + 1; B.u = klemm((t - 0.2) / (W.schlange.warn - 0.2), 0, 1); }
    w.ringe.forEach((k, i) => { const q = this.ringe[i]; k.an = !!q; if (q) { k.r = W.wirbel.von + q.t * W.wirbel.wellenTempo; k.p.copy(q.mitte); k.kraft = 1.3 * (1 - glatt((k.r - W.wirbel.bis + 3) / 3)); } });
    w.speere.forEach((k, i) => { const q = Z === 'speere' && this.speerO[i]; k.an = !!q && t < q.t; if (k.an) { k.p.copy(q.p); k.r = W.speere.r; k.u = klemm(1 - (q.t - t) / Math.min(q.t, 1.25), 0, 1); } });
    // Augen und Nest: glimmen immer, heller vor einem Angriff und bei Treffern
    const puls = 0.85 + 0.15 * Math.sin(this.uhr * 2.4), wut = ['faust', 'fegen', 'schlange', 'wirbel', 'speere'].includes(Z) && t < 1.4 ? t / 1.4 : 0, L_ = this.licht; if (L_) { for (const n of ['auge_l', 'auge_r']) L_[n].emissiveIntensity = (Z === 'ruht' ? 0.25 : Z === 'faellt' ? 0.9 * puls : 1.7 * puls + 1.6 * wut) + this.ziel[n].leuchten * 3; L_.nest.emissiveIntensity = this.tot ? Math.max(0.05, 2.5 - t * 1.2) : (this.weg.maske ? 3.6 * puls + 2 * wut : 0.8 * puls) + this.ziel.kern.leuchten * 3; }
    const gl = this._gl ||= new T.Color(); gl.copy(this.weg.maske ? NESTGLUT : AUGENROT).multiplyScalar(this.tot ? Math.max(0, 0.5 - t * 0.5) : Z === 'ruht' ? 0 : (this.weg.maske ? 0.26 : 0.20) * puls * (1 + wut) + this.ziel.schwarm.leuchten * 0.10);
    const wirr = Z === 'faellt' ? klemm(t / 0.5, 0, 1) * klemm((W.faellt.hoch + 0.4 - t) / 0.6, 0, 1) : Z === 'bricht' ? 0.5 * klemm(1 - Math.abs(t - W.bricht.auf) / 0.8, 0, 1) : 0; this.wirr += (Math.max(wirr, this.ziel.schwarm.leuchten * 0.12) - this.wirr) * Math.min(1, dt * 9);
    this.leib.bild(dt, this.uhr, { wirr: this.wirr, mitte: this.maskeP(), boden: (x, z) => this.boden(x, z), licht: LICHT_GRUND.value, glut: gl, weit: this.weg.maske ? 1.5 : 1.3, sicht: this.sichtbar && (!this.tot || t < 14) }); this.leisteZeichnen(dt);
  }
  // Staub, Rauch und Wackeln im rechten Augenblick
  aufschlag(dt) {
    const Z = this.zustand, t = this.zt, vor = this.zVor === Z ? this.tVor ?? 0 : 0, bei = x => dt > 0 && vor < x && t >= x; this.zVor = Z; this.tVor = t; const staub = (p, n, g) => this.staub(p, n, g);
    if (Z === 'faust') { if (bei(W.faust.warn) && this.ziel_) { staub(this.ziel_, 9, 1.4); this.wackeln(this.ziel_, 9); } if (bei(W.faust.warn + 1.1) && this.ziel2) { staub(this.ziel2, 9, 1.4); this.wackeln(this.ziel2, 9); } }
    else if (Z === 'fegen' && t > W.fegen.warn && t < W.fegen.warn + W.fegen.schwung && dt > 0) { const a = this.blick + this.fegWinkel(t) * this.seite; for (const r of [3.4, 5.2]) if (Math.random() < 0.6) this.staub(V(this.p.x + Math.sin(a) * r, this.p.y, this.p.z + Math.cos(a) * r), 2, 1.1); if (bei(W.fegen.warn + 0.4)) this.wackeln(this.p, 5); }
    else if (Z === 'schlange' && t > W.schlange.warn && !this.stossT && dt > 0) { this.staub(this.p.clone(), 3, 1.2); if (bei(W.schlange.warn + 0.05)) this.wackeln(this.p, 6); } else if (Z === 'wirbel' && t > W.wirbel.warn && t < W.wirbel.warn + W.wirbel.laeuft && dt > 0 && Math.random() < dt * 14) { const a = zw(0, 6.28); this.staub(this.p.clone().add(V(Math.cos(a) * 1.7, 0, Math.sin(a) * 1.7)), 2, 1.3); }
    else if (Z === 'speere') { for (const q of this.speerO) if (bei(q.t)) { staub(q.p, 6, 1.0); this.wackeln(q.p, 3, 8); } } else if (Z === 'faellt' && bei(W.faellt.liegt)) { staub(this.maskeP().setY(this.p.y), 5, 1.0); this.wackeln(this.p, 6); }
    else if (Z === 'bricht' && bei(W.bricht.auf)) this.wackeln(this.p, 9); else if (Z === 'tot' && bei(1.65)) { staub(this.maskeP().setY(this.p.y), 12, 1.5); this.wackeln(this.p, 7); }
  }
}
