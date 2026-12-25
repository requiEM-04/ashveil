// Magier, zweite Fähigkeiten (faehig_neu.js): Bodenriss, Druckwelle, Himmelssturz in den Bildern der sechs Elemente.
// Bis n0.126 liefen sie über elementWelle und bodenSchlag wie bei den Kriegern und wirkten neben den übrigen Zaubern klein.
// Nur Bild und Ton, alles in Welt-Zeit. Treffer rechnet faehig_neu.js: Riss und Welle laufen mit tempo m/s, der Sturz trifft nach fall s.
// Öffentlich (gespiegelt, netz/spiegel.js): bodenriss, druckwelle, himmelsturz. Nichts wird neu angelegt, alles kommt aus den Vorräten der Elemente.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, MAGIEBILD)
import * as T from 'drei';
import { zuf, zw } from './teilchen.js?v=n0.129';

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
        for (const k of [s, -s]) { const f = neben(p, k * zw(0.3, 0.95)), h = zw(1.3, 2.6) * gr; this._leit(f, f.clone().add(v3(Math.sin(quer) * k * h * 0.35, h, Math.cos(quer) * k * h * 0.35)), { breite: zw(0.9, 1.4), leben: 0.38, wild: 0.15, neu: [0, 0.08, 0.17], spitz: true }); }
      });
      if (!this.datei('blitz_einschlag', { p: M })) this.ton('blitz', { saat: 5 }, M);
    } else if (E.art === 'gift') {
      reihe(1.7, p => { this._faeule(p, 1.7, { dauer: 8, tempo: 2.4, glut: 0.2 }); });
      reihe(0.7, (p, i, s) => {
        for (let k = 0; k < 2; k++) this._gas(neben(p, zw(-0.6, 0.6)).setY(p.y + 0.15), { v: v3(Math.sin(quer) * s * zw(0.3, 1.4), zw(1.2, 3), Math.cos(quer) * s * zw(0.3, 1.4)), luft: 1.6, leben: zw(1.3, 2.2), groesse: [0.25, zw(0.8, 1.25)], deck: 0.55, glut: 0.7, ein: 0.05, boden: p.y });
        this.funkenRegen(p.clone().setY(p.y + 0.2), 7, { richtung: HOCH, buendel: 0.45, v0: 2, v1: 6, schwer: 1.3, boden: p.y, breite: 0.016 });
      });
      reihe(weite / 3.2, (p, i, s) => this._gasSchaedel(neben(p, s * 0.35).setY(p.y + 0.75), { groesse: 1.9 + 0.3 * i, dauer: 1.15, v: v3(dir.x * 0.8, 1.1, dir.z * 0.8) }), weite * 0.24);
      if (!this.datei('gift_einschlag', { p: M })) this.ton('brodeln', { dauer: 1, gain: 0.25 }, M);
    } else if (E.art === 'wasser') {
      if (E.blut) {
        reihe(0.85, (p, i, s) => { this._lanze(neben(p, s * zw(0.15, 0.85)), quer + (s < 0 ? Math.PI : 0) + zw(-0.6, 0.6), { neig: zw(0.2, 0.6), L: zw(1.7, 2.9) * gr, r: 0.12 * gr, halten: zw(0.4, 0.7) }); if (i % 2) this._krone(p, 0.35, 0.8, { n: 10, g: 0.7 }); });
        reihe(3, p => { this._blutadern(p, 2.2, { dauer: 5, glut: 0.2 }); this._pfuetze(p, 1.1, 9); });
      } else {
        reihe(1.5, (p, i, s) => { this._arm(neben(p, s * 0.7), richtung + s * zw(0.4, 1.2), { L: zw(2.0, 3.0) * gr, r: 0.15 * gr, auf: 0.16, halten: 0.1, ende: 0.45 }); this._krone(p, 0.45, 1.0, { n: 16, g: 0.9 }); });
        reihe(2.6, p => this._pfuetze(p, 1.3, 9));
      }
      if (!this.datei(E.blut ? 'blut_ring' : 'wasser_einschlag', { p: M })) this.ton('platsch', { gross: 1, gain: 0.5 }, M);
    } else if (E.art === 'erde') {
      // der Boden klappt zu beiden Seiten auf, aus der Spalte greifen Hände
      reihe(2.4, p => this.erd.risse.setzen({ p, radius: 2.0, dauer: 9, auf: 0.12, flaeche: 0.9, glut: 1.9, kuehl: 1.6 }));
      reihe(1.1, (p, i, s) => { for (const k of [s, -s]) this._spitzeAus(neben(p, k * zw(0.75, 1.0)), { platte: true, richtung: v3(Math.sin(quer) * k, 0, Math.cos(quer) * k), kipp: zw(0.5, 0.85), dreh: quer + (k < 0 ? Math.PI : 0), breite: zw(0.8, 1.2) * gr, h: zw(0.7, 1.15) * gr, an: 0.09, halt: 1.2, ab: 0.5, stoss: k === s ? 0.8 : 0, staub: k === s ? 1 : 0, krumen: 8, splitter: 2, ohneRiss: true, leise: i % 3 !== 0, leucht: 1.3, glut: 1.4 }); });
      reihe(2.2, (p, i, s) => this._krallenhand(p, richtung + s * zw(0.6, 1.5), { g: zw(0.36, 0.5) * gr, halten: 0.75, nackt: true, leise: i > 1, leucht: 1.9 }), 1.4);
      if (!this.datei('erde_einschlag', { p: M })) this.ton('fels', { gross: 1, gain: 0.5 }, M); this.ton('rumpeln', { dauer: 1.2, gain: 0.5 }, M);
    } else {
      const L = this.licht(E.licht, 8), dauer = weite / tempo + 1.6;
      this.lauf(e => { const u = Math.min(1, e.t * tempo / weite); L.setzen(this._umPunkt(M, richtung, u * weite * 0.8).setY(M.y + 0.9), 6 * this.nachtF() * (1 - glatt((e.t - dauer + 1) / 1)) * (0.85 + 0.15 * Math.sin(e.t * 23))); if (e.t > dauer) { L.aus(); return false; } }, true);
      reihe(1.5, p => this.flecken.setzen({ p, radius: 1.35, dauer: 9, glut: 1.7, glutDauer: 3, farbe: E.fleck, wachsen: 0.12 }));
      reihe(0.8, (p, i, s, u) => {
        for (const k of [s, -s * 0.5]) this.feld.setzen({ p: neben(p, k * zw(0.1, 0.9)), hoehe: zw(1.3, 2.6) * gr * (1 - 0.3 * u), breit: zw(0.6, 0.95), dauer: zw(1.1, 2.1), ein: 0.07, aus: 0.6 });
        this.funkenRegen(p.clone().setY(p.y + 0.2), 9, { richtung: HOCH, buendel: 0.5, v0: 3, v1: 9, l1: 1.2, schwer: 0.5, boden: p.y, breite: 0.026 });
        if (i % 3 === 1) this.glutB.setzen({ p: p.clone().setY(p.y + 0.3), v: v3(Math.sin(quer) * s * zw(1.5, 3), zw(4, 6.5), Math.cos(quer) * s * zw(1.5, 3)), groesse: zw(0.05, 0.09), glut: 0.8, abkuehlen: 1.6, leben: 3, sinken: 0.7, boden: p.y });
      });
      if (E.oel) reihe(weite / 3.3, (p, i) => this._oelKrone(p.clone().setY(p.y + 0.35), (1.5 + 0.25 * i) * gr, 0.4, { dick: 1.2, dreh: 0.8 }), 1);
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
      this._figur(M, r * 0.75, { glut: 0.9, glutDauer: 1.1 }); this._bodenBoegen(M, mehr(7), r * 0.6, r * 0.95, { breite: 0.9, leben: 0.42 });
      ringe([[0.42, mehr(7)], [0.85, mehr(9)]], (p, w, i, a) => {
        const h = zw(1.4, 2.6) * gr * (1.15 - 0.4 * a); this._leit(p.clone(), p.clone().add(v3(Math.sin(w) * h * 0.55, h, Math.cos(w) * h * 0.55)), { breite: zw(1, 1.6), leben: 0.4, wild: 0.15, neu: [0, 0.08, 0.17], spitz: true });
        if (a > 0.5) { const q = this._umPunkt(M, w + 0.62, a * r); this._strahl(p.clone().setY(p.y + 0.2), q.setY(q.y + 0.2), { breite: 1.0, leben: 0.26, wild: 0.22, neu: [0, 0.08] }); this._steineLos(p, 2, 4, 0.3); }
      });
      this._funkenB(M.clone().setY(M.y + 0.2), 90, { v0: 5, v1: 14, l1: 0.8, unten: 0.02, boden: M.y }); this.blitzLicht(M.clone().setY(M.y + 0.8), E.lichtHell, 120, 4, 11); this.nachbild?.stoss(0.25);
      if (!this.datei('blitz_explosion', { p: M })) this.ton('blitz', { saat: 6 }, M);
    } else if (E.art === 'gift') {
      this._gasStoss(M, HY ? 16 : Math.round(22 + 18 * this.Q.anzahl), 7.5 * r / 6, { luft: 1.5, l0: 1.6, l1: 2.8, g: 1.25 }); this._faeule(M, r * 0.9, { dauer: 9, tempo: 2.2, glut: 0.1 });
      this._rundum(M, 6, (w, i) => { if (i % 2 === 0 || this.macht > 0.5) this._gasSchaedel(this._umPunkt(M, w, r * 0.28).add(v3(0, 0.95, 0)), { groesse: 1.7, mehr: 0.15, dauer: 1.1, v: v3(Math.sin(w) * r * 0.85, 0.2, Math.cos(w) * r * 0.85), wachsen: 0.5 }); }, 0.2);
      this._schwarm({ p: M.clone().setY(M.y + 0.8), r: t => 0.6 + (r - 0.6) * glatt(t / 0.6), hoehe: 0.25, n: 1, tempo: 2, dauer: 0.9, ein: 0.05, ab: 0.8 });
      ringe([[0.5, 8], [0.95, 10]], p => this.funkenRegen(p.clone().setY(p.y + 0.2), 6, { richtung: HOCH, buendel: 0.5, v0: 1.5, v1: 5, schwer: 1.3, boden: p.y, breite: 0.016 }));
      if (!this.datei('gift_einschlag', { p: M })) this.ton('brodeln', { dauer: 1, gain: 0.25 }, M);
    } else if (E.art === 'wasser') {
      this._krone(M, 0.9, 1.1, { n: 60, schaum: HY ? 1 : 4, g: 0.9 }); this._ringWelle(M, 0.9, r, E.blut ? 0.7 : 1.15, r / tempo + 0.12, { kante: E.blut ? 0.12 : 0.3 }); this._pfuetze(M, r * 0.4, 10);
      if (E.blut) { ringe([[0.36, mehr(9)], [0.62, mehr(12)], [0.9, mehr(13)]], (p, w, i, a) => this._lanze(p, w + zw(-0.2, 0.2), { neig: zw(0.55, 0.9), L: zw(1.6, 2.4) * gr * (1.15 - 0.45 * a), r: 0.11 * gr, auf: 0.09, halten: 0.3, ende: 0.35 })); this._blutadern(M, r * 0.95, { dauer: 6, glut: 0.11 }); }
      else { this._rundum(M, mehr(9), w => this._arm(this._umPunkt(M, w, r * 0.24), w, { L: r * zw(0.42, 0.58) * gr, r: 0.17 * gr, auf: 0.17, halten: 0.03, ende: 0.5 }), -0.1); if (!HY) this._spruehnebel(M, r * 0.35, 4); }
      if (!this.datei(E.blut ? 'blut_ring' : 'wasser_einschlag', { p: M })) { this.ton('platsch', { gross: 1, gain: 0.5 }, M); this.ton('woge', { dauer: 0.7, gain: 0.3 }, M); }
    } else if (E.art === 'erde') {
      this.erd.risse.setzen({ p: M, radius: r * 0.75, dauer: 9, auf: 0.2, flaeche: 0.8, glut: 0.8, kuehl: 0.9 }); this._stoss(M, 1.4, { breit: 1.6, staub: 0.8 });
      ringe(HY ? [[0.42, 4], [0.9, 7]] : [[0.42, mehr(8)], [0.9, mehr(12)]], (p, w, i, a) => this._spitzeAus(p, { ...(i % 3 === 1 && !HY ? { platte: true, dreh: w, breite: zw(0.8, 1.2) * gr } : {}), richtung: v3(Math.sin(w), 0, Math.cos(w)), kipp: zw(0.45, 0.75), r: zw(0.26, 0.4) * gr, h: zw(1.0, 1.6) * gr, an: 0.09, halt: 0.65, ab: 0.5, stoss: HY ? 0 : 0.8, staub: HY ? 0 : i % 2, krumen: HY ? 3 : 7, splitter: HY ? 1 : 2, leise: i > 1, ohneRiss: a < 0.6, leucht: 1.2, glut: 1.3 }));
      ringe([[0.66, HY ? 3 : mehr(5)]], (p, w, i) => this._krallenhand(p, w, { g: zw(0.38, 0.5) * gr, halten: 0.45, nackt: true, leise: i > 0, leucht: 1.8 }));
      this._erdRing(M, HY ? 6 : 16, 7, { g: 1.1, r0: r * 0.3 });
      if (!this.datei('erde_explosion', { p: M })) this.ton('fels', { gross: 1, gain: 0.6 }, M); this.ton('rumpeln', { dauer: 1, gain: 0.5 }, M);
    } else {
      if (E.oel) { this._oelKrone(M.clone().setY(M.y + 0.5), r * 0.5 * gr, 0.44, { dick: 1.4, dreh: 0.9, glut: 1.8 }); }
      this.flecken.setzen({ p: M, ring: 1, innen: 0.86, radius: t => 0.5 + Math.min(r, t * tempo), dauer: r / tempo + 0.3, glut: 1.9, glutDauer: r / tempo + 0.15, deck: 0.5, farbe: E.fleckRing, wachsen: 0.01 }); this.flecken.setzen({ p: M, radius: r * 0.7, dauer: 10, glut: 0.9, glutDauer: 2.6, farbe: E.fleck, wachsen: 0.3 });
      ringe([[0.36, mehr(8)], [0.62, mehr(13)], [0.92, mehr(18)]], (p, w, i, a) => this.feld.setzen({ p, hoehe: zw(0.9, 1.9) * gr * (1.2 - 0.45 * a), breit: zw(0.85, 1.4), dauer: zw(0.7, 1.1) + 0.7 * a, ein: 0.06, aus: 0.5 }));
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
      // ein Loch reißt im Himmel auf, Leitfäden tasten nach unten, dann schlägt alles auf einmal ein
      const O = M.clone().add(v3(-flach.x * 2.5, 9.5, -flach.z * 2.5)), k = this.nimm('kugel'); k.U.tempo.value = 3; let n = 0;
      this.lauf((e, dt) => {
        const u = Math.min(1, e.t / fall); if (e.t > fall + 0.18) { this.gib(k); return false; }
        const R = (0.15 + 0.85 * glatt(u)) * gr * (e.t > fall ? 1 - (e.t - fall) / 0.18 : 1); k.gruppe.position.copy(O); k.form({ radius: Math.max(0.01, R * (1 + 0.08 * Math.sin(e.t * 40))) });
        if (dt > 0 && u < 1 && e.t > n * fall / 7) { n++; this._rissStern(O, (1.2 + 2 * u) * gr, 2, { breite: 1.1, leben: 0.24 }); this._leit(O.clone(), O.clone().lerp(this._umPunkt(M, zuf() * 6.28, r * zuf() * 0.7), 0.25 + 0.7 * u), { breite: 0.5 + 0.5 * u, leben: 0.16, wild: 0.18, neu: [0, 0.07] }); }
      }, true);
      this._weltBei(fall, () => { this._strahl(O, M.clone(), { breite: 3.2 * gr, leben: 0.5, neu: [0, 0.06, 0.14, 0.24], wild: 0.12 }); for (let i = 0; i < 3; i++) this._strahl(O, this._umPunkt(M, i * 2.09 + zuf(), r * 0.6), { breite: 1.5, leben: 0.4, neu: [0, 0.08, 0.17], wild: 0.15 }); this.kugelEnde(M.clone().setY(M.y + 0.5), { boden: M, r }); });
    } else if (E.art === 'gift') {
      // ein riesiger Schädel fällt mit offenem Maul, zieht Gas hinter sich her und zerplatzt
      const q = A.clone(), alt = A.clone(); this._gasSchaedel(A, { groesse: 4.6, mehr: 0.35, dauer: fall / 0.62, v: zu.clone().divideScalar(fall * 0.814), glut: 1.4, wachsen: 0.15 });
      const S = this._schwarm({ folgen: () => q, r: 1.6, n: 1, tempo: 2, ein: 0.05, ab: 0.4 });
      this.lauf((e, dt) => { alt.copy(q); lage(e.t, q); if (e.t >= fall) { S.weg = true; return false; } if (dt > 0) for (let i = 0; i < 3; i++) this._gas(alt.clone().lerp(q, zuf()).add(v3(zw(-0.5, 0.5), zw(0, 0.8), zw(-0.5, 0.5))), { v: v3(zw(-0.4, 0.4), zw(-1, 0.5), zw(-0.4, 0.4)), leben: zw(0.8, 1.5), groesse: [0.5, zw(1.2, 1.9)], deck: 0.5, glut: 0.8, ein: 0.04 }); }, true);
      this._weltBei(fall, () => this.einschlag(aufprall, dir, { gross: true, radius: r * 1.25, boden: M }));
    } else if (E.art === 'wasser') {
      const k = this.wasser.nimm('kugeln'), q = A.clone(), alt = A.clone(), R = 0.95 * gr; if (k) { k.U.fluss.value = 3; k.U.kante.value = 0.22; k.U.schaum.value = E.blut ? 0.4 : 0.9; k.U.wackel.value = 2; }
      this.lauf((e, dt) => {
        alt.copy(q); lage(e.t, q); if (e.t >= fall) { if (k) this.wasser.gib(k); return false; }
        k?.form({ p: q, r: R * glatt(e.t / 0.18) * (1 + 0.08 * Math.sin(e.t * 24)) });
        if (dt > 0) for (let i = this.anzahl(e, 'tr', 260, dt); i > 0; i--) this.tropfen.setzen({ p: alt.clone().lerp(q, zuf()).add(v3(zw(-0.6, 0.6), zw(0, 0.9), zw(-0.6, 0.6)).multiplyScalar(R)), v: dir.clone().multiplyScalar(zw(2, 7)).add(v3(zw(-0.8, 0.8), 0, zw(-0.8, 0.8))), leben: zw(0.5, 0.9), farbe: E.funken, breite: zw(0.014, 0.03), schwer: 1.4, luft: 0.4, streck: 0.06, boden: M.y });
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
        this._krallenkreis(M, this._mz(4, 3), { ring: r * 0.42, g: 0.62 * gr, halten: 0.8, nackt: true, leucht: 1.9 }); this._rundum(M, this._mz(5, 3), (w, i) => this._spitzeAus(this._umPunkt(M, w, r * 0.72), { grab: i % 3, richtung: v3(Math.sin(w), 0, Math.cos(w)), kipp: zw(0.3, 0.6), dreh: w, breite: 0.85, dicke: 0.35, h: zw(1.1, 1.5) * gr, an: 0.1, halt: 1.6, ab: 0.6, staub: 1, leise: true, ohneRiss: true, leucht: 1.2 }), 0.8);
        this.nachbild?.stoss(0.35); if (!this.datei('erde_explosion', { p: M })) this.ton('fels', { gross: 1, gain: 0.8 }, M);
      });
    } else {
      // eine schwarze Sonne mit brennendem Schweif
      const k = this._kugelNimm(), fl = this.nimm('kugel'), oel = E.oel ? this._oelNimm() : null, wem = oel?.wem, L = this.licht(E.licht, 12), q = A.clone(), alt = A.clone(), blick = v3(), zur = dir.clone().negate(), R = 0.62 * gr;
      fl.U.tempo.value = 2.2; fl.U.kraft.value = 1.05; fl.U.rauch.value = 1.6; k.U.laden.value = 1; if (oel) { oel.U.flug.value = 1; oel.U.glut.value = 1.4; oel.U.dick.value = 1.3; }
      this.lauf((e, dt) => {
        alt.copy(q); lage(e.t, q); if (e.t >= fall) { this._kugelGib(k); this.gib(fl); if (oel) this._oelGib(oel, wem); L.aus(); return false; }
        const rr = R * glatt(e.t / 0.2) + 0.01; k.setzen(q, rr); k.U.zeit.value += dt * 2.6; fl.gruppe.position.copy(q); fl.gruppe.lookAt(blick.copy(q).add(dir)); fl.form({ radius: rr * 1.5, schweif: Math.min(1.9, e.t * 6) });
        if (oel?.wem === wem && oel) { oel.mesh.position.copy(q); oel.U.zeit.value += dt * 1.25; oel.U.radius.value = rr * 1.1; oel.U.zur.value.copy(zur); oel.U.laenge.value = Math.min(4, e.t * 9); oel.U.deck.value = glatt(e.t / 0.1); }
        L.setzen(q, 9 * this.nachtF());
        if (dt > 0) { for (let i = this.anzahl(e, 'f', 130, dt); i > 0; i--) this.funken.setzen({ p: alt.clone().lerp(q, zuf()).add(v3(zw(-0.5, 0.5), zw(-0.2, 0.6), zw(-0.5, 0.5))), v: v3(zw(-1, 1), zw(0, 3), zw(-1, 1)), leben: zw(0.5, 1.1), farbe: this.funkeFarbe(0.6), breite: zw(0.012, 0.026), schwer: 0.3, luft: 1 }); if (zuf() < 0.5) this.ballen.setzen({ p: q.clone().addScaledVector(zur, zw(0.8, 1.8)), v: v3(zw(-0.2, 0.2), zw(0.1, 0.5), zw(-0.2, 0.2)), leben: zw(1.2, 2), groesse: [0.6, zw(1.3, 1.9)], deck: 0.4, farbe: E.rauchT, glut: 0.35, glutAb: 0.6, luft: 0.8, ein: 0.08 }); }
      }, true);
      this._weltBei(fall, () => this.einschlag(aufprall, dir, { gross: true, radius: r * 1.2, boden: M, brand: 1.6 }));
    }
  },
};
