// Magier, zweite Fähigkeiten (faehig_neu.js): Bodenriss, Druckwelle, Himmelssturz in den Bildern der sechs Elemente.
// Bis n0.126 liefen sie über elementWelle und bodenSchlag wie bei den Kriegern und wirkten neben den übrigen Zaubern klein.
// Nur Bild und Ton, alles in Welt-Zeit. Treffer rechnet faehig_neu.js: Riss und Welle laufen mit tempo m/s, der Sturz trifft nach fall s.
// Öffentlich (gespiegelt, netz/spiegel.js): bodenriss, druckwelle, himmelsturz. Nichts wird neu angelegt, alles kommt aus den Vorräten der Elemente.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, MAGIEBILD)
import * as T from 'drei';
import { zuf, zw } from './teilchen.js?v=n0.130';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const HOCH = v3(0, 1, 0), glatt = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

export const MAGIEBILD = {
  // Punkt am Boden, weg m von m in Richtung w (Bogenmaß)
  _umPunkt(m, w, weg) { const x = m.x + Math.sin(w) * weg, z = m.z + Math.cos(w) * weg; return v3(x, this._bodenY(x, z, m.y + 1), z); },
  // n Richtungen im Kreis. Zur Kamera hin bleibt der Kreis offen, sonst verdeckt der Zauber den Helden
  _rundum(m, n, fn, offen = 0.55) {
    const w0 = zuf() * 6.283, kw = this.kam ? Math.atan2(this.kam.position.x - m.x, this.kam.position.z - m.z) : null;
    for (let i = 0; i < n; i++) { const w = w0 + (i + zw(-0.2, 0.2)) / n * 6.283; if (kw === null || Math.cos(w - kw) < offen) fn(w, i); }
  },

  // ---------- Q: der Boden reißt von m in Richtung richtung weite m auf ----------
  bodenriss(m, { richtung = 0, weite = 12, tempo = 18 } = {}) {
    const E = this.element, M = v3(m.x, this._bodenY(m.x, m.z, m.y + 1), m.z), quer = richtung + Math.PI / 2, dir = v3(Math.sin(richtung), 0, Math.cos(richtung)), gr = this._ms(0.3);
    // alle abstand m ein Schritt, wenn die Front dort ist: fn(Punkt, Nummer, Seite −1/1, Anteil 0..1)
    const reihe = (abstand, fn, start = 0.5) => { for (let i = 0, d = start; d < weite; d += abstand, i++) { const n = i, z = d; this._weltBei(z / tempo, () => fn(this._umPunkt(M, richtung, z), n, n % 2 ? 1 : -1, z / weite)); } };
    const neben = (p, weg) => this._umPunkt(p, quer, weg);
    this.wackeln(6, M);
    if (E.art === 'blitz') {
      let alt = M.clone(); const L = this.licht(E.lichtHell, 9), dauer = weite / tempo + 0.35;
      this.lauf(e => { const u = Math.min(1, e.t * tempo / weite); L.setzen(this._umPunkt(M, richtung, u * weite).setY(M.y + 1), 9 * this.nachtF() * (1 - glatt((e.t - dauer + 0.3) / 0.3))); if (e.t > dauer) { L.aus(); return false; } }, true);
      reihe(1.5, (p, i, s) => {
        this._strahl(alt.clone().setY(alt.y + 0.12), p.clone().setY(p.y + 0.12), { breite: 1.9 * gr, leben: 0.45, wild: 0.2, neu: [0, 0.08, 0.17] }); alt = p;
        this._figur(p, zw(1.1, 1.5) * gr, { dauer: 6, glut: 1.7, glutDauer: 1.1 }); this._steineLos(p, 4, 4.5, 0.6); this._funkenB(p.clone().setY(p.y + 0.15), 10, { boden: p.y });
        for (const k of [s, -s]) this._glasblume(neben(p, k * zw(0.35, 0.9)), zw(0.8, 1.2) * gr, { n: this._mz(4, 3), steht: zw(0.4, 0.6) });   // Spitzen aus Glas zu beiden Seiten
      });
      if (!this.datei('blitz_einschlag', { p: M })) this.ton('blitz', { saat: 5 }, M);
    } else if (E.art === 'gift') {
      reihe(1.7, p => { this._faeule(p, 1.7, { dauer: 8, tempo: 2.4, glut: 0.2 }); });
      reihe(0.7, (p, i, s) => {
        for (let k = 0; k < 2; k++) this._gas(neben(p, zw(-0.6, 0.6)).setY(p.y + 0.15), { v: v3(Math.sin(quer) * s * zw(0.3, 1.4), zw(1.2, 3), Math.cos(quer) * s * zw(0.3, 1.4)), luft: 1.6, leben: zw(1.3, 2.2), groesse: [0.25, zw(0.8, 1.25)], deck: 0.55, glut: 0.7, ein: 0.05, boden: p.y });
        this.funkenRegen(p.clone().setY(p.y + 0.2), 7, { richtung: HOCH, buendel: 0.45, v0: 2, v1: 6, schwer: 1.3, boden: p.y, breite: 0.016 });
      });
      reihe(0.8, (p, i, s) => this._pilz(neben(p, s * zw(0.25, 0.75)), zw(0.7, 1.15) * gr, { steht: zw(0.7, 1), platzt: true }));   // eine Reihe Pilze schießt auf und platzt
      if (this._ab(4)) reihe(weite / 3.2, (p, i, s) => this._pilz(neben(p, s * 1.1), (1.5 + 0.25 * i) * gr, { steht: 1, platzt: true }), weite * 0.24);
      if (!this.datei('gift_einschlag', { p: M })) this.ton('brodeln', { dauer: 1, gain: 0.25 }, M);
    } else if (E.art === 'wasser') {
      if (E.blut) {
        reihe(1.15, (p, i, s, u) => this._saeule(neben(p, s * zw(0.6, 0.8) * (1 + u)), zw(1.5, 2.1) * gr, 0.36 * gr, { haengt: 0.32 }));   // links und rechts der Linie, sonst verdeckt der Held sie
        reihe(3.4, (p, i) => this._herzPlatzt(p.clone().setY(p.y + 1.1), (0.6 + 0.12 * i) * gr, { n: 1, stein: 0.3 }), 2.2); this._weltBei(weite / tempo + 0.5, () => this._blutHeim(this._umPunkt(M, richtung, weite * 0.6).setY(M.y + 0.8), this._mz(2, 3)));
        reihe(3, p => { this._blutadern(p, 2.2, { dauer: 5, glut: 0.2 }); this._pfuetze(p, 1.1, 9); });
      } else {
        reihe(1.2, (p, i, s, u) => this._saeule(neben(p, s * 0.7 * (1 + u)), (1.8 + 1.0 * u) * gr, 0.44 * gr, { haengt: 0.3 }));   // eine Säule nach der anderen schießt hoch, hängt und stürzt
        if (this._ab(8)) this._weltBei(0.1, () => this._walSprung(this._umPunkt(M, richtung, weite * 0.62), { g: 1.2 * gr, h: 2.4 * gr, weit: weite * 0.26, quer: dir.clone(), seite: -1 }));
        reihe(2.6, p => this._pfuetze(p, 1.3, 9));
      }
      if (!this.datei(E.blut ? 'blut_ring' : 'wasser_einschlag', { p: M })) this.ton('platsch', { gross: 1, gain: 0.5 }, M);
    } else if (E.art === 'erde') {
      // der Boden klappt zu beiden Seiten auf, aus der Spalte wachsen Fialen, je Stufe Bögen darüber
      reihe(2.4, p => this.erd.risse.setzen({ p, radius: 2.0, dauer: 9, auf: 0.12, flaeche: 0.9, glut: 1.9, kuehl: 1.6 }));
      reihe(1.1, (p, i, s) => { for (const k of [s, -s]) this._spitzeAus(neben(p, k * zw(0.75, 1.0)), { platte: true, richtung: v3(Math.sin(quer) * k, 0, Math.cos(quer) * k), kipp: zw(0.5, 0.85), dreh: quer + (k < 0 ? Math.PI : 0), breite: zw(0.8, 1.2) * gr, h: zw(0.7, 1.15) * gr, an: 0.09, halt: 1.2, ab: 0.5, stoss: k === s ? 0.8 : 0, staub: k === s ? 1 : 0, krumen: 8, splitter: 2, ohneRiss: true, leise: i % 3 !== 0, leucht: 1.3, glut: 1.4 }); });
      reihe(1.5, (p, i, s) => this._fialen(neben(p, s * 0.7), 1, 0, zw(1.3, 1.8) * gr, { kipp: 0.12, offen: false }), 1.2);
      const RG = this._rang(); if (RG) reihe([0, 5, 3.4, 2.7][RG], p => this._bogenAuf(p, 3 * gr, { dreh: richtung, halt: 1.1 }), 2.6);
      if (!this.datei('erde_einschlag', { p: M })) this.ton('fels', { gross: 1, gain: 0.5 }, M); this.ton('rumpeln', { dauer: 1.2, gain: 0.5 }, M);
    } else {
      // ein Rabe jagt tief über den Boden, hinter ihm reißt die Erde glühend auf, zu beiden Seiten stecken seine Federn
      const L = this.licht(E.licht, 8), T1 = weite / tempo, dauer = T1 + 1.6;
      this._rabe({ leben: T1 + 0.5, spann: 0.85 * gr, schweif: 40, glut: 1.7, gleiten: () => 0.35, brand: t => 0.12 + 0.95 * glatt((t - T1) / 0.5), bahn: (t, x) => { const u = t / T1; return x.copy(this._umPunkt(M, richtung, Math.min(1.3, u) * weite)).setY(M.y + 0.75 + 0.15 * Math.sin(t * 9) + 5 * Math.max(0, u - 1)); } });
      if (this._ab(6)) this._rabenStieben(M.clone().setY(M.y + 0.8), this._mz(2, 5), { weit: weite, hoch: 1.4, spann: 0.32 * gr, leben: T1 + 0.5, r0: 0.4, richtung: dir.clone().multiplyScalar(5) });
      this.lauf(e => { const u = Math.min(1, e.t * tempo / weite); L.setzen(this._umPunkt(M, richtung, u * weite * 0.8).setY(M.y + 0.9), 6 * this.nachtF() * (1 - glatt((e.t - dauer + 1) / 1)) * (0.85 + 0.15 * Math.sin(e.t * 23))); if (e.t > dauer) { L.aus(); return false; } }, true);
      reihe(1.5, p => this.flecken.setzen({ p, radius: 1.35, dauer: 9, glut: 1.7, glutDauer: 3, farbe: E.fleck, wachsen: 0.12 }));
      reihe(0.8, (p, i, s, u) => {
        if (i % 2) this.feld.setzen({ p: neben(p, s * zw(0, 0.3)), hoehe: zw(0.9, 1.5) * gr * (1 - 0.3 * u), breit: zw(0.6, 0.95), dauer: zw(0.8, 1.4), ein: 0.07, aus: 0.6 });
        this._federnStecken(p, 1 + (i % 2 && this._ab(4) ? 1 : 0), { r0: 0.45, r1: 1.05, h: zw(0.7, 1.05) * gr, dauer: 1.7, flug: 0.1 });
        this.funkenRegen(p.clone().setY(p.y + 0.2), 9, { richtung: HOCH, buendel: 0.5, v0: 3, v1: 9, l1: 1.2, schwer: 0.5, boden: p.y, breite: 0.026 });
      });
      if (!this.datei('feuer_einschlag', { p: M })) this.ton('treffer', { wucht: 0.8 }, M); this.ton('feuer', { dauer: 1.8, gain: 0.12, knister: 0.08 }, this._umPunkt(M, richtung, weite * 0.5));
    }
  },

  // ---------- E: ein Ring bricht um den Helden los und läuft r m nach außen ----------
  druckwelle(m, { r = 6, tempo = 16 } = {}) {
    const E = this.element, M = v3(m.x, this._bodenY(m.x, m.z, m.y + 1), m.z), gr = this._ms(0.3), HY = !!globalThis.HANDY?.an, mehr = n => this._mz(HY ? Math.ceil(n * 0.65) : n, Math.ceil(n * 0.4));   // am Handy weniger Stücke, kaum Staub
    // Ringe bei den Anteilen von r, jeder, wenn die Welle dort ist: fn(Punkt, Richtung, Nummer im Ring, Anteil)
    const ringe = (liste, fn) => { for (const [a, n] of liste) this._weltBei(a * r / tempo, () => this._rundum(M, n, (w, i) => fn(this._umPunkt(M, w, a * r), w, i, a), a < 0.5 ? 0.35 : 0.75)); };
    this.wackeln(8, M);
    if (E.art === 'blitz') {
      this._figur(M, r * 0.6, { glut: 0.5, glutDauer: 0.7 }); this._bodenBoegen(M, mehr(7), r * 0.6, r * 0.95, { breite: 0.9, leben: 0.42 });
      ringe([[0.42, mehr(5)], [0.85, mehr(8)]], (p, w, i, a) => {
        this._glasblume(p, zw(0.8, 1.15) * gr * (1.15 - 0.3 * a), { n: this._mz(4, 3), steht: 0.36 + 0.03 * i });
        if (a > 0.5) { const q = this._umPunkt(M, w + 0.62, a * r); this._strahl(p.clone().setY(p.y + 0.2), q.setY(q.y + 0.2), { breite: 1.0, leben: 0.26, wild: 0.22, neu: [0, 0.08] }); this._steineLos(p, 2, 4, 0.3); }
      });
      this._funkenB(M.clone().setY(M.y + 0.2), 90, { v0: 5, v1: 14, l1: 0.8, unten: 0.02, boden: M.y }); this.blitzLicht(M.clone().setY(M.y + 0.8), E.lichtHell, 120, 4, 11); this.nachbild?.stoss(0.25);
      if (!this.datei('blitz_explosion', { p: M })) this.ton('blitz', { saat: 6 }, M);
    } else if (E.art === 'gift') {
      this._gasStoss(M, HY ? 16 : Math.round(22 + 18 * this.Q.anzahl), 7.5 * r / 6, { luft: 1.5, l0: 1.6, l1: 2.8, g: 1.25 }); this._faeule(M, r * 0.9, { dauer: 9, tempo: 2.2, glut: 0.1 });
      ringe([[0.4, mehr(5)], [0.72, mehr(8)], [0.97, mehr(10)]], (p, w, i, a) => this._pilz(p, zw(0.65, 0.95) * gr * (0.8 + 0.6 * a), { steht: 0.5 + 0.05 * (i % 4) + 0.3 * a, platzt: true }));   // drei Pilzkreise schießen auf und platzen reihum
      this._schwarm({ p: M.clone().setY(M.y + 0.8), r: t => 0.6 + (r - 0.6) * glatt(t / 0.6), hoehe: 0.25, n: 1, tempo: 2, dauer: 0.9, ein: 0.05, ab: 0.8 });
      ringe([[0.5, 8], [0.95, 10]], p => this.funkenRegen(p.clone().setY(p.y + 0.2), 6, { richtung: HOCH, buendel: 0.5, v0: 1.5, v1: 5, schwer: 1.3, boden: p.y, breite: 0.016 }));
      if (!this.datei('gift_einschlag', { p: M })) this.ton('brodeln', { dauer: 1, gain: 0.25 }, M);
    } else if (E.art === 'wasser') {
      this._krone(M, 0.9, 1.1, { n: 60, schaum: HY ? 1 : 4, g: 0.9 }); this._ringWelle(M, 0.9, r, E.blut ? 0.7 : 1.15, r / tempo + 0.12, { kante: E.blut ? 0.12 : 0.3 }); this._pfuetze(M, r * 0.4, 10);
      if (E.blut) { this._ringWelle(M, 0.9, r * 0.8, 0.5, 0.5, { kante: 0.1 }); this._weltBei(0.3, () => this._ringWelle(M, 0.9, r, 0.7, 0.55, { kante: 0.12 })); ringe([[0.5, mehr(5)], [0.9, mehr(9)]], (p, w, i, a) => this._saeule(p, zw(1.3, 1.9) * gr * (0.8 + 0.4 * a), 0.34 * gr, { haengt: 0.3 })); this._blutadern(M, r * 0.95, { dauer: 6, glut: 0.11 }); this._weltBei(r / tempo + 0.35, () => this._rundum(M, this._mz(3, 3), w => this._blutHeim(this._umPunkt(M, w, r * 0.7).setY(M.y + 0.5), 1, { nach: 0 }))); }
      else { ringe([[0.45, mehr(5)], [0.92, mehr(8)]], (p, w, i, a) => this._saeule(p, zw(1.5, 2.1) * gr * (0.75 + 0.45 * a), 0.42 * gr, { haengt: 0.28 })); if (this._ab(8)) this._rund(M, this._ab(12) ? 3 : 2, r * 0.75, (p, i, w) => this._walSprung(p, { g: 0.85 * gr, h: 1.7 * gr, weit: 1.3 * gr, quer: v3(Math.cos(w), 0, -Math.sin(w)), warte: 0.1 + 0.1 * i, laut: 0.3 }), true); if (!HY) this._spruehnebel(M, r * 0.35, 4); }
      if (!this.datei(E.blut ? 'blut_ring' : 'wasser_einschlag', { p: M })) { this.ton('platsch', { gross: 1, gain: 0.5 }, M); this.ton('woge', { dauer: 0.7, gain: 0.3 }, M); }
    } else if (E.art === 'erde') {
      this.erd.risse.setzen({ p: M, radius: r * 0.75, dauer: 9, auf: 0.2, flaeche: 0.8, glut: 0.8, kuehl: 0.9 }); this._stoss(M, 1.4, { breit: 1.6, staub: 0.8 });
      ringe(HY ? [[0.42, 4], [0.9, 7]] : [[0.42, mehr(8)], [0.9, mehr(12)]], (p, w, i, a) => this._spitzeAus(p, { ...(i % 3 === 1 && !HY ? { platte: true, dreh: w, breite: zw(0.8, 1.2) * gr } : {}), richtung: v3(Math.sin(w), 0, Math.cos(w)), kipp: zw(0.45, 0.75), r: zw(0.26, 0.4) * gr, h: zw(1.0, 1.6) * gr, an: 0.09, halt: 0.65, ab: 0.5, stoss: HY ? 0 : 0.8, staub: HY ? 0 : i % 2, krumen: HY ? 3 : 7, splitter: HY ? 1 : 2, leise: i > 1, ohneRiss: a < 0.6, leucht: 1.2, glut: 1.3 }));
      ringe([[0.66, HY ? 4 : mehr(6)]], (p, w, i) => (i % 2 && this._ab(4) ? this._bogenAuf(p, 2.5 * gr, { dreh: w, halt: 0.7 }) : this._fialen(p, 1, 0, 1.9 * gr, { offen: false, halt: 0.7 })));
      this._erdRing(M, HY ? 6 : 16, 7, { g: 1.1, r0: r * 0.3 });
      if (!this.datei('erde_explosion', { p: M })) this.ton('fels', { gross: 1, gain: 0.6 }, M); this.ton('rumpeln', { dauer: 1, gain: 0.5 }, M);
    } else {
      this._rabenStieben(M.clone().setY(M.y + 0.6), mehr(9), { weit: r * 1.05, hoch: 1.7, spann: 0.36 * gr, leben: 1.2, r0: 0.5 }); if (this._ab(8)) this._rund(M, this._ab(12) ? 3 : 2, r * 0.7, (p, i) => this._rabeAuf(p, 1.35 * gr, { hoch: 1.8, warte: 0.2 + 0.07 * i }), true);   // der Schwarm bricht nach allen Seiten aus
      this._federnStecken(M, this._mz(12, 12), { r0: r * 0.35, r1: r * 0.97, h: 0.8 * gr, dauer: 1.6, flug: r / tempo, offen: true });
      this.flecken.setzen({ p: M, ring: 1, innen: 0.86, radius: t => 0.5 + Math.min(r, t * tempo), dauer: r / tempo + 0.3, glut: 1.9, glutDauer: r / tempo + 0.15, deck: 0.5, farbe: E.fleckRing, wachsen: 0.01 }); this.flecken.setzen({ p: M, radius: r * 0.7, dauer: 10, glut: 0.9, glutDauer: 2.6, farbe: E.fleck, wachsen: 0.3 });
      ringe([[0.4, mehr(6)], [0.85, mehr(9)]], (p, w, i, a) => this.feld.setzen({ p, hoehe: zw(0.7, 1.3) * gr * (1.2 - 0.45 * a), breit: zw(0.85, 1.4), dauer: zw(0.6, 0.9) + 0.4 * a, ein: 0.06, aus: 0.5 }));
      this.funkenRegen(M.clone().setY(M.y + 0.3), 130, { v0: 5, v1: 15, l1: 1.5, schwer: 0.6, unten: 0.02, boden: M.y, breite: 0.028 }); this.staubRing(M, 12, 8, { g: 1, r0: r * 0.3, farbe: E.rauchT, deck: 0.35 });
      this.blitzLicht(M.clone().setY(M.y + 0.9), E.licht, 70, 3.4, 12); this.nachbild?.stoss(0.25);
      if (!this.datei('feuer_einschlag', { p: M })) this.ton('treffer', { wucht: 1 }, M); this.ton('feuer', { dauer: 1.6, gain: 0.14, knister: 0.08 }, M);
    }
  },

  // ---------- R: etwas Großes stürzt aus dem Himmel (von) in fall s auf m und trifft r m weit ----------
  himmelsturz(m, von, { r = 4.2, fall = 0.75 } = {}) {
    const E = this.element, M = v3(m.x, this._bodenY(m.x, m.z, m.y + 1), m.z), A = von.clone(), zu = M.clone().sub(A), dir = zu.clone().normalize(), flach = v3(dir.x, 0, dir.z), gr = this._ms(0.35), aufprall = M.clone().setY(M.y + 0.35);
    if (flach.lengthSq() < 1e-4) flach.set(0, 0, 1); flach.normalize();
    const lage = (t, q) => { const u = Math.min(1, t / fall); return q.copy(A).addScaledVector(zu, u * (0.55 + 0.45 * u)); };   // wird schneller
    this.ton('wusch', { schwer: 1, dauer: fall, gain: 0.5 }, M);
    if (E.art === 'blitz') {
      // hoch über dem Ziel wächst in Rucken ein riesiger Speer aus Glas, hängt, stürzt, bleibt stecken und zerspringt
      const O = M.clone().add(v3(-flach.x * 3, 7.5, -flach.z * 3)), q = O.clone(), runter = M.clone().sub(O).normalize(), G = 1.9 * gr, WART = fall * 0.72, spur = O.clone(); let u = 0, n = 0, f = 0;
      const K = this._kristall(() => q, () => runter, () => u, { g: G, n: this._mz(7, 5), flug: () => f * 0.8, welt: true });
      this.lauf((e, dt) => {
        u = Math.min(1, e.t / (WART * 0.85)); K.dreh += dt * (0.8 + 12 * f); K.hell = 0.4 + 0.6 * f; f = Math.max(0, Math.min(1, (e.t - WART) / (fall - WART)));
        q.copy(O).lerp(M, f * f * (1 - 0.3 * G / O.distanceTo(M))); if (dt > 0 && u < 1 && e.t > n * WART / 5) { n++; this._leit(q.clone(), q.clone().add(v3(zw(-1, 1), zw(-0.6, 0.6), zw(-1, 1)).multiplyScalar(1.6 * gr)), { breite: 1.2, leben: 0.2, wild: 0.2, neu: [0, 0.07] }); this._leit(q.clone(), q.clone().lerp(this._umPunkt(M, zuf() * 6.28, r * zuf() * 0.7), 0.3 + 0.7 * u), { breite: 0.4 + 0.4 * u, leben: 0.16, wild: 0.18, neu: [0, 0.07] }); }
        if (f > 0 && spur.distanceTo(q) > 1) { this._glasspur(spur.clone(), q.clone(), 0.15 * gr, 0.35); spur.copy(q); }
        if (e.t >= fall) return false;
      }, true);
      this._weltBei(fall, () => { this._strahl(O, M.clone(), { breite: 2.6 * gr, leben: 0.4, neu: [0, 0.06, 0.14], wild: 0.12 }); this.kugelEnde(M.clone().setY(M.y + 0.5), { boden: M, r }); this._weltBei(0.4, () => K.platzen(6)); });
    } else if (E.art === 'gift') {
      // eine riesige Knospe fällt, geht im Fallen auf und schlägt als Aasblume ein
      const q = A.clone(), alt = A.clone(), K = this._knospe(() => q, () => dir, 1.7 * gr, { held: false, n: 8, innen: 4 }); K.g = 0.05; K.glut = 1.4; this._weltBei(fall * 0.45, () => { K.offen = 0.55; });
      const S = this._schwarm({ folgen: () => q, r: 1.6, n: 1, tempo: 2, ein: 0.05, ab: 0.4 });
      this.lauf((e, dt) => { alt.copy(q); lage(e.t, q); K.g = glatt(e.t / 0.2); K.dreh = e.t * 5; if (e.t >= fall) { S.weg = K.weg = true; return false; } if (dt > 0) for (let i = this.anzahl(e, 'rauch', 30, dt); i > 0; i--) this._gas(alt.clone().lerp(q, zuf()).add(v3(zw(-0.9, 0.9), zw(0, 1), zw(-0.9, 0.9))), { v: v3(zw(-0.4, 0.4), zw(-1, 0.5), zw(-0.4, 0.4)), leben: zw(0.8, 1.5), groesse: [0.5, zw(1.2, 1.9)], deck: 0.5, glut: 0.8, ein: 0.04 }); }, true);
      this._weltBei(fall, () => this.einschlag(aufprall, dir, { gross: true, radius: r * 1.25, boden: M }));
    } else if (E.art === 'wasser') {
      // Blut: ein riesiges Herz fällt und schlägt dabei. Schwarzwasser: ein Wal stürzt aus dem Himmel und taucht in den Boden ein
      const q = A.clone(), alt = A.clone(), R = 0.95 * gr, H = E.blut ? this._herzAn(() => q, t => 1.35 * gr * glatt(t / 0.2), () => 1 / 0.36, { held: false, prall: () => 1 }) : null;
      if (!H) this._wal({ p: q, g: 1.7 * gr, leben: fall + 0.22, d: [0.15, 0, 0, 1], tu: s => { s.p.copy(q).addScaledVector(dir, 5 * Math.max(0, s.t - fall)); s.g.setScalar(1.7 * gr * (0.3 + 0.7 * glatt(s.t / 0.22))); this._nachVorn(s.q, dir, 0.8 - s.t * 1.2); s.d[1] = 0.4 * Math.sin(s.t * 13); } });
      this.lauf((e, dt) => {
        alt.copy(q); lage(e.t, q); if (e.t >= fall) { if (H) H.weg = true; return false; }
        if (dt > 0) for (let i = this.anzahl(e, 'tr', 220, dt); i > 0; i--) this.tropfen.setzen({ p: alt.clone().lerp(q, zuf()).add(v3(zw(-0.6, 0.6), zw(0, 0.9), zw(-0.6, 0.6)).multiplyScalar(R)), v: dir.clone().multiplyScalar(zw(2, 7)).add(v3(zw(-0.8, 0.8), 0, zw(-0.8, 0.8))), leben: zw(0.5, 0.9), farbe: E.funken, breite: zw(0.014, 0.03), schwer: 1.4, luft: 0.4, streck: 0.06, boden: M.y });
      }, true);
      this._weltBei(fall, () => this.einschlag(aufprall, dir, { gross: true, radius: r * 1.25, boden: M }));
    } else if (E.art === 'erde') {
      // ein Grabhügel aus dem Himmel: ein Felsblock mit Glut in den Rissen, drei Trümmer hinterher
      const S = this.erd.brocken, steine = [[0, 0, 0, 1.05 * gr], [0.9, 1.4, -0.7, 0.42], [-1.0, 2.1, 0.5, 0.36], [0.3, 2.9, 0.9, 0.3]].map(([x, y, z, g]) => ({ s: S.setzen({ p: A.clone().add(v3(x, y, z)), groesse: g, halt: true, leben: 999, leucht: 3 }), ab: v3(x, y, z), w: v3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).normalize(), t: y / 16 })), dq = new T.Quaternion(), q = v3();
      this.lauf((e, dt) => {
        let da = false;
        for (const x of steine) {
          if (x.los) continue; da = true; lage(e.t, q); x.s.p.copy(q).add(x.ab); if (dt > 0) { x.s.q.premultiply(dq.setFromAxisAngle(x.w, dt * 5)); if (e.t < fall) this._krumenRegen(x.s.p, 1, { v0: 0.2, v1: 1.2, l1: 0.8 }); }
          x.s.p.y = Math.max(M.y + 0.1, x.s.p.y - Math.max(0, e.t - fall) * 16); if (e.t >= fall + x.t) { x.los = true; x.s.t = x.s.leben; this._aufschlag(x.s.p, x.t ? 0.7 : 2.1, { leise: x.t > 0 }); }
        }
        return da ? undefined : false;
      }, true);
      this._weltBei(fall + 0.02, () => {
        // um den Einschlag wächst ein Chor: Bögen im Kreis, dazwischen Fialen, auf 12 der Giebel
        const n = this._mz(4, 3), RG = this._rang(); this._rundum(M, n, w => this._bogenAuf(this._umPunkt(M, w, r * 0.62), 2.7 * gr, { dreh: w, halt: 1.3, warte: 0.06, kipp: 0.05 }), 0.6); this._fialen(M, n, r * 0.8, 2.1 * gr, { warte: 0.14, halt: 1.3 }); if (RG > 2) this._giebel(M.clone().addScaledVector(flach, r * 0.5), this._sicht(M, 6), { warte: 0.12, halt: 1.3 });
        this.nachbild?.stoss(0.35); if (!this.datei('erde_explosion', { p: M })) this.ton('fels', { gross: 1, gain: 0.8 }, M);
      });
    } else {
      // der große Rabe stürzt mit angelegten Schwingen aus dem Himmel und zieht Glut und Rauch hinter sich her
      const fl = this.nimm('kugel'), L = this.licht(E.licht, 12), q = A.clone(), alt = A.clone(), blick = v3(), zur = dir.clone().negate(), S = 1.35 * gr;
      fl.U.tempo.value = 2.2; fl.U.kraft.value = 0.9; fl.U.rauch.value = 1.6;
      this.gest.rabe.neu({ p: q, g: 0.05, leben: fall + 0.02, leucht: 1.8, d: [0.14, 0, 0, 0], tu: s => { const an = glatt((s.t - fall * 0.3) / (fall * 0.35)); s.p.copy(q); s.g.setScalar(S * glatt(s.t / 0.2) + 0.01); this._nachVorn(s.q, dir, 0.25 * Math.sin(s.t * 5)); s.d[1] = 0.45 - 0.35 * an + 0.35 * Math.sin(s.t * 17) * (1 - an); s.d[2] = 0.3 * (1 - an); s.d[3] = 0.75 * an; } });
      if (this._ab(6)) this._rabenStieben(A, this._mz(2, 6), { weit: 7, hoch: -6, spann: 0.3 * gr, leben: fall + 0.3, r0: 0.7, richtung: flach.clone().multiplyScalar(2) });
      this.lauf((e, dt) => {
        alt.copy(q); lage(e.t, q); if (e.t >= fall) { this.gib(fl); L.aus(); return false; }
        const rr = 0.2 * S * glatt(e.t / 0.2) + 0.01; fl.gruppe.position.copy(q).addScaledVector(zur, S * 0.6); fl.gruppe.lookAt(blick.copy(fl.gruppe.position).add(dir)); fl.form({ radius: rr, schweif: Math.min(1.9, e.t * 6) });
        L.setzen(q, 9 * this.nachtF());
        if (dt > 0) { for (let i = this.anzahl(e, 'f', 150, dt); i > 0; i--) this.funken.setzen({ p: alt.clone().lerp(q, zuf()).add(v3(zw(-1, 1), zw(-0.3, 0.6), zw(-1, 1)).multiplyScalar(0.7 * S)), v: v3(zw(-1, 1), zw(0, 3), zw(-1, 1)), leben: zw(0.5, 1.1), farbe: this.funkeFarbe(0.6), breite: zw(0.01, 0.022), schwer: 0.3, luft: 1 }); if (zuf() < 14 * dt) this._federnFallen(q, 1, { weit: 0.8, h: 0.5, leben: 1.5 }); if (zuf() < 0.4) this.ballen.setzen({ p: q.clone().addScaledVector(zur, zw(0.8, 1.8)), v: v3(zw(-0.2, 0.2), zw(0.1, 0.5), zw(-0.2, 0.2)), leben: zw(1.2, 2), groesse: [0.5, zw(1.1, 1.6)], deck: 0.35, farbe: E.rauchT, glut: 0.35, glutAb: 0.6, luft: 0.8, ein: 0.08 }); }
      }, true);
      this._weltBei(fall, () => this.einschlag(aufprall, dir, { gross: true, radius: r * 1.2, boden: M, brand: 1.6 }));
    }
  },
};
