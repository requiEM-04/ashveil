// Blitz-Ulti „Rückschlag“ (Effekte-Paket 08.12., ersetzt das Gewitter; Rückmeldung 13:00: Standbild hässlich, Gewitter nur okay).
// Wie ein echter Blitz, nur umgekehrt: Im Einfrieren kriechen Leitpfade vom Helden über den Boden zu jedem Ziel (zucken,
// verzweigen sich, Held-Zeit: nichts hängt still). Am Ziel tasten feine Fäden vom Kopf nach oben. Beim Ruck flammt das
// ganze Bodennetz auf und aus jedem Ziel schlägt ein Blitz senkrecht in den Himmel, zwei Nachschläge flackern nach,
// der Donner kommt 0,35 s später. Einhängen wie NAHKAMPF (siehe EINBAU.md, Teil „Blitz-Ulti Rückschlag“):
//   import { RUECKSCHLAG } from './rueckschlag.js?v=n0.15';  Object.assign(Zauberbild.prototype, RUECKSCHLAG);
//   Konstruktor (vor dem Vorab-Bauen): this._rueckPools(szene);  bild(dt): this.blitzeL.schritt(dt, kam);  (Held-Zeit!)
//   elementSetzen: blitzeL in die Liste der Blitz-Pools aufnehmen (kern/huelle/mitte), bereit(): this.blitzeL.leeren().
// Nur Helfer mit _ : sie werden aus ulti() aufgerufen, ulti() wird als Ganzes gespiegelt.
import * as T from 'drei';
import { Blitze, zuf, zw } from './teilchen.js?v=n0.128';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const koerperPunkt = m => v3(m.x + zw(-0.22, 0.22), m.y + zw(-0.7, 0.45), m.z + zw(-0.22, 0.22));

export const RUECKSCHLAG = {
  _rueckPools(szene) {
    this.blitzeL = new Blitze(szene, 48, { element: true });   // Leitpfade und Bodennetz (Held-Zeit: zucken auch im Einfrieren)
    this.blitzeL.setzen(v3(0, -480, 0), v3(0, -479, 0), { leben: 0.01 });
    if (this.kam) this.blitzeL.schritt(0.001, this.kam);
  },
  _leit(a, b, o = {}) { return this.blitzeL.setzen(a, b, { leben: o.leben ?? 0.1, breite: o.breite ?? 0.5, wild: o.wild ?? 0.3, neu: o.neu ?? [0], spitz: o.spitz }); },
  // Start im Einfrieren: f = Fuß des Helden, ziele = [{ folgen: () => rumpf, y: Bodenhöhe }], schritt = s je Pfad-Punkt
  _leitStart(f, ziele, Z, { schritt = 0.07, dauer = 2.4 } = {}) {
    Z.leit = ziele.map((z, i) => {
      const b = z.folgen(), ziel = v3(b.x, z.y ?? f.y, b.z), w = Math.atan2(ziel.x - f.x, ziel.z - f.z);
      return { z, ziel, pts: [v3(f.x + Math.sin(w) * 0.5, f.y + 0.04, f.z + Math.cos(w) * 0.5)], aeste: [], t: -(0.2 + i * 0.12), schritt, fertig: false };
    });
    this._himmelRiss(Z, f, ziele, dauer);   // darüber reißt der Himmel auf (blitzbild.js)
    this.ton('knistern', { dauer: 2.2, gain: 0.3 }, f);
    this.lauf((e, dt) => {
      if (Z.entladen || Z.h.weg) return false;
      for (const P of Z.leit) { this._leitWachsen(P, dt); if (P.t > 0) this._leitZucken(P); }
    });
  },
  _leitWachsen(P, dt) {
    P.t += dt;
    while (!P.fertig && P.t > P.pts.length * P.schritt) {
      const a = P.pts[P.pts.length - 1], zu = v3(P.ziel.x - a.x, 0, P.ziel.z - a.z), d = zu.length();
      if (d < 0.7) { P.pts.push(P.ziel.clone().setY(P.ziel.y + 0.04)); P.fertig = true; this.ton('blitz', { saat: 3, gain: 0.35 }, P.ziel); break; }
      const w = Math.atan2(zu.x, zu.z) + zw(-0.65, 0.65), l = zw(0.3, 0.55);
      P.pts.push(v3(a.x + Math.sin(w) * l, a.y, a.z + Math.cos(w) * l));
      if (zuf() < 0.22) { let q = a.clone(), wa = w + (zuf() < 0.5 ? -1 : 1) * zw(0.7, 1.3); const ast = [q.clone()]; for (let k = 0; k < 2 + Math.floor(zuf() * 3); k++) { wa += zw(-0.5, 0.5); q = q.clone().add(v3(Math.sin(wa) * zw(0.2, 0.4), 0, Math.cos(wa) * zw(0.2, 0.4))); ast.push(q); } P.aeste.push(ast); }
    }
  },
  _leitZucken(P) {
    const n = P.pts.length;
    if (n > 1 && zuf() < 0.8) this._leit(P.pts[Math.max(0, n - 4)], P.pts[n - 1], { breite: 0.9, leben: 0.08, wild: 0.35 });
    for (let j = 0; j + 1 < n; j += 4) if (zuf() < 0.3) this._leit(P.pts[j], P.pts[Math.min(n - 1, j + 4)], { breite: 0.6, leben: zw(0.08, 0.16), wild: 0.28 });
    if (zuf() < 0.15 && P.aeste.length) { const ast = P.aeste[Math.floor(zuf() * P.aeste.length)]; this._leit(ast[0], ast[ast.length - 1], { breite: 0.35, leben: 0.08, wild: 0.4 }); }
    if (!P.fertig && zuf() < 0.7) this.funkenH.setzen({ p: P.pts[n - 1].clone().setY(P.pts[n - 1].y + 0.02), v: v3(zw(-1.2, 1.2), zw(0.6, 1.8), zw(-1.2, 1.2)), leben: zw(0.15, 0.35), farbe: this.element.funken, breite: 0.014, schwer: 0.4, luft: 1 });
    if (P.fertig && P.z.folgen) {
      const k = P.z.folgen();
      if (zuf() < 0.45) { const a = v3(k.x + zw(-0.1, 0.1), k.y + 0.45, k.z + zw(-0.1, 0.1)); this.blitze.setzen(a, a.clone().add(v3(zw(-0.35, 0.35), zw(0.5, 1.3), zw(-0.35, 0.35))), { leben: 0.06, breite: 0.25, wild: 0.4, neu: [0] }); }
      if (zuf() < 0.3) this.blitze.setzen(koerperPunkt(k), koerperPunkt(k), { leben: 0.07, breite: 0.2, wild: 0.4, neu: [0] });
    }
  },
  // Ein Rückschlag aus Bodenpunkt f (st 1 = Hauptschlag, 0,6 / 0,4 = Nachschläge)
  // zu: Mitte des Himmelsrisses, sonst senkrecht nach oben
  _rueckschlag(f, k, st = 1, zu = null) {
    const oben = zu ? zu.clone().add(v3(zw(-1.8, 1.8), zw(-1, 1), zw(-1.8, 1.8))) : v3(f.x + zw(-1.2, 1.2), f.y + 24, f.z + zw(-1.2, 1.2));
    this.blitzeW.setzen(f.clone().setY(f.y + 0.05), oben, { breite: 3.4 * st, leben: 0.34 + 0.12 * st, neu: st >= 1 ? [0, 0.05, 0.11] : [0], wild: 0.1 });
    // Review 3.3: Licht klein, damit der Boden nicht violett flutet; die Kontur des Ziels leuchtet über den Treffer (gegner.leuchten)
    this.blitzLicht(f.clone().setY(f.y + 2.0), this.element.lichtHell, 40 * st, 3, 6);
    if (st >= 1 && k) for (let i = 0; i < 4; i++) this._bogen(koerperPunkt(k), koerperPunkt(k), { leben: 0.3, breite: 0.4, neu: [0, 0.1] });
    this._funkenB(f.clone().setY(f.y + 0.15), Math.round(40 * st), { unten: 0.1, v1: 10 });
  },
  // Entladung (aus ulti() bei los): Bodennetz flammt auf, Rückschläge, Nachschläge zu nach[] s, Donner verzögert
  _rueckschlagLos(Z, fuss, { nach = [0.18, 0.4] } = {}) {
    const L = Z.leit || [];
    if (Z.riss) { Z.riss.los = this.uhr; if (!L.length) for (let i = 0; i < 4; i++) { const w = i * 1.57 + zuf(), q = v3(Z.riss.ort.x + Math.cos(w) * 3, 0, Z.riss.ort.z + Math.sin(w) * 3); q.y = this._bodenY(q.x, q.z, fuss.y + 1); this._rueckschlag(q, null, 0.8, Z.riss.ort); this._figur(q, 1.3, { glut: 1.5 }); } }
    for (const P of L) {
      for (let j = 0; j + 1 < P.pts.length; j += 4) this.blitzeL.setzen(P.pts[j], P.pts[Math.min(P.pts.length - 1, j + 4)], { breite: 1.3, leben: 0.34, neu: [0, 0.09], wild: 0.25 });
      for (const ast of P.aeste.slice(0, 3)) this.blitzeL.setzen(ast[0], ast[ast.length - 1], { breite: 0.6, leben: 0.22, neu: [0], wild: 0.35 });
      this._figur(P.pts[Math.floor(P.pts.length * 0.5)], 1.3, { glut: 1.5, glutDauer: 1.6 });
      this._rueckschlag(P.ziel, P.z.folgen?.(), 1, Z.riss?.ort);
      this._figur(P.ziel, 1.4, { glut: 1.6, glutDauer: 1.4 });
    }
    this._figur(fuss, 2.4, { glut: 1.8, glutDauer: 1.8 });
    // Datei blitz_ulti (Schlag + Wucht, Bass drin): dann ohne die gebauten Schläge, Druck und Rumpeln
    const df = this.datei('blitz_ulti', { p: fuss });
    nach.forEach((t, i) => this.bei(t, () => { const st = i ? 0.4 : 0.6; for (const P of L) this._rueckschlag(P.ziel, null, st, Z.riss?.ort); this.nachbild?.blitz(0.12 * st); if (!df) this.ton('blitz', { saat: 6, gain: 0.5 * st }, fuss); }));
    this.nachbild?.blitz(0.15);
    this.lauf(e => { this.blitzHell = Math.max(this.blitzHell, 0.35 * Math.exp(-e.t * 8)); if (e.t > 0.6) return false; });
    if (!df) { this.ton('blitz', { saat: 7 }, fuss); this.ton('druck', {}, fuss); }
    this.bei(0.35, () => { if (!df) { this.ton('aufriss', {}, fuss); this.ton('rumpeln', { dauer: 3.2, gain: 1 }, fuss); } this.wackeln(8, fuss); });
  },
};
