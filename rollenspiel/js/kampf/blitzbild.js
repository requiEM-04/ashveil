// Dunkle Blitze der Zauber: der Blitz brennt einen schwarzen Riss in die Luft. Beim Einschlag weißglühend, gleich danach ist seine Mitte
// schwarz und nur die Ränder glühen violett (Blitze in teilchen.js, blitzDunkel im Element-Blatt), dann zerfällt der Riss.
//   Laden   ein kleines schwarzes Loch vor der Hand, Funken stürzen hinein, Bögen schlagen rundum in den Boden, Steine heben ab;
//           voll geladen fährt ein Blitz aus dem Himmel hinein
//   Flug    das Loch zieht eine Spur aus Rissen hinter sich her und schlägt nach unten in den Boden
//   Einschlag  das Loch reißt auf und verschluckt das Licht, eine Zehntelsekunde später zerspringt es in einen Stern aus Rissen
//   Ulti    über den Zielen reißt der Himmel auf, beim Rückschlag schlägt jedes Ziel dort hinein (rueckschlag.js)
// Alles aus dem Vorrat und beim Laden gebaut, Farben nur aus dem Element-Blatt.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, BLITZBILD); Konstruktor: this._blitzPools(szene); bereit(): this._blitzLeeren().
// Öffentlich (gespiegelt, netz/spiegel.js): blitz, figur, funke, blitzTreffer, ueberladung, betaeubt, ladung, kugelblitz, kugelEnde, gabelAst,
// sprungLaden, sprung, sprungEntladung, blitzEinschlag. Alles mit _ ist intern.
import * as T from 'drei';
import { Blitze, zuf, zw } from './teilchen.js?v=n0.130';
import * as toeneDatei from './toene_datei.js?v=n0.130';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
// Punkt am Körper um die Brust m (für Bögen über den Körper)
const koerperPunkt = m => v3(m.x + zw(-0.22, 0.22), m.y + zw(-0.7, 0.45), m.z + zw(-0.22, 0.22));

export const BLITZBILD = {
  _blitzPools(szene) { this.blitzeR = new Blitze(szene, 9, { element: true }); this.blitzeR.setzen(v3(0, -480, 0), v3(0, -479, 0), { leben: 0.01 }); if (this.kam) this.blitzeR.schritt(0.001, this.kam); },   // Riss am Himmel
  _blitzLeeren() { this.blitzeR.leeren(); this._rissWem = null; },

  // ---------- Helfer ----------
  // Strahl (Welt-Zeit, held: Held-Zeit), kurzer Bogen (höchstens 0,9 m), Figur am Boden, Funken
  _strahl(a, b, o = {}) { return (o.held ? this.blitze : this.blitzeW).setzen(a, b, { leben: o.leben ?? 0.3, breite: o.breite ?? 1, wild: o.wild ?? 0.2, neu: o.neu ?? [0, 0.06, 0.15] }); },
  _bogen(a, b, o = {}) { const d = a.distanceTo(b); if (d > 0.9) b = a.clone().lerp(b, 0.9 / d); return (o.held ? this.blitze : this.blitzeK).setzen(a, b, { leben: o.leben ?? 0.14, breite: o.breite ?? 0.24, wild: 0.38, neu: o.neu ?? [0] }); },
  _figur(p, r, o = {}) { this.figuren.setzen({ p: p.clone(), radius: r, dauer: o.dauer ?? 9, glut: o.glut ?? 1, glutDauer: o.glutDauer ?? 1.4 }); },
  _funkenB(p, n, o = {}) { this.funkenRegen(p, n, { v0: 3, v1: 11, l0: 0.12, l1: 0.55, schwer: 0.35, breite: 0.016, glutAnteil: 0.25, ...o }); },
  _bodenBoegen(m, n, r0, r1, o = {}) {
    for (let i = 0; i < n; i++) {
      const w = i / n * Math.PI * 2 + zw(-0.2, 0.2), r = zw(r0, r1);
      this._strahl(v3(m.x, m.y + 0.08, m.z), v3(m.x + Math.cos(w) * r, m.y + 0.04, m.z + Math.sin(w) * r), { breite: o.breite ?? 0.6, leben: o.leben ?? 0.34, wild: 0.16, neu: [0, 0.08, 0.17] });
    }
  },
  _blitzKnall(p, st = 1) {
    this.blitzLicht(p, this.element.lichtHell, 200 * st, 3, 15);
    this.komboBlitz(0.45 * st);
    this.lauf(e => { this.blitzHell = Math.max(this.blitzHell, 0.8 * st * Math.exp(-e.t * 14)); if (e.t > 0.3) return false; });
    this.wackeln(5 * st, p);
    this.bei(zw(0.25, 0.7), () => this.ton('rumpeln', { dauer: 1.4, gain: 0.5 * st }, p));
  },
  // Schwarzes Loch reißt bei p auf R m auf und fällt in sich zusammen; Funken stürzen hinein
  _loch(p, R, dauer = 0.24) {
    const k = this.nimm('kugel'), E = this.element; k.U.tempo.value = 3; k.gruppe.position.copy(p); k.form({ radius: 0.02 }); k.U.kraft.value = 1.3;
    for (let i = Math.round(10 + 22 * R); i > 0; i--) {
      const r = v3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).normalize(), d = R * zw(1.8, 3.2), t = zw(0.07, 0.14);
      this.funken.setzen({ p: p.clone().addScaledVector(r, d), v: r.multiplyScalar(-d / t * 0.9), leben: t, farbe: zuf() < 0.5 ? E.funken : E.glut, breite: 0.016, schwer: 0, luft: 0, streck: 0.05 });
    }
    this.lauf(e => {
      const u = e.t / dauer; if (u >= 1) { this.gib(k); return false; }
      k.form({ radius: R * (u < 0.4 ? glatt(u / 0.4) : Math.sqrt(1 - (u - 0.4) / 0.6)) });
    });
  },
  // Stern aus n Rissen um p, R m lang; oben: nur über der Waagerechten (am Boden)
  _rissStern(p, R, n, { breite = 1, leben = 0.4, oben = false } = {}) {
    const dreh = zuf() * 6.28;
    for (let i = 0; i < n; i++) {
      const y = oben ? 0.08 + 0.85 * (i + 0.5) / n : 1 - 2 * (i + 0.5) / n, q = Math.sqrt(1 - y * y), w = dreh + i * 2.39996, r = v3(Math.cos(w) * q, y, Math.sin(w) * q);
      this._leit(p.clone().addScaledVector(r, R * 0.06), p.clone().addScaledVector(r, R * zw(0.7, 1.15)), { breite: breite * zw(0.85, 1.25), leben, wild: 0.17, neu: i % 2 ? [0, 0.1] : [0, 0.06, 0.16], spitz: true });
    }
  },
  // Steine springen aus dem Boden b
  _steineLos(b, n, v = 5, r = 1) {
    for (let i = 0; i < n; i++) { const w = zuf() * 6.28, d = zw(0.2, 1) * r; this.truemmer.setzen({ p: v3(b.x + Math.cos(w) * d, b.y + 0.06, b.z + Math.sin(w) * d), v: v3(Math.cos(w) * zw(0.4, 1) * v * 0.6, zw(0.5, 1) * v, Math.sin(w) * zw(0.4, 1) * v * 0.6), leben: zw(1.1, 1.9), groesse: zw(0.02, 0.06), schwer: 1, boden: b.y }); }
  },

  // ---------- Zauber ----------
  // Ein Blitz von a nach b (o: breite, leben, neu, wild); Welt-Zeit
  blitz(a, b, o = {}) { this._strahl(a.clone(), b.clone(), o); },
  // Lichtenberg-Figur am Bodenpunkt p
  figur(p, r = 1.5, o = {}) { this._figur(p, r, o); },
  // Funke (Links tippen): trifft sofort; a = Hand, b = Ziel. ende: ohne Ziel Funken am Aufschlag
  funke(a, b, { ende = false } = {}) {
    const E = this.element;
    this._strahl(a.clone(), b.clone(), { breite: 1.05, leben: 0.26, neu: [0, 0.05] });
    this._rissStern(b, 0.55, 4, { breite: 0.6, leben: 0.22 });
    this.blitzLicht(a, E.lichtFunke, 25, 8, 5); this._funkenB(a, 10, { v1: 5, l1: 0.3 });
    if (ende) { this.blitzLicht(b, E.lichtHell, 40, 8, 6); this._funkenB(b, 24, { v1: 7 }); }
    this.ton('blitz', { saat: 1 + Math.floor(zuf() * 9), pan: 0 }, a);
  },
  // Blitztreffer am Körper (p = Brust): Licht, Funken, zwei Bögen über den Körper, Knistern
  blitzTreffer(p, st = 1) {
    this.blitzLicht(p, this.element.lichtHell, 70 * st, 5, 8);
    this._funkenB(p, Math.round(26 * st));
    for (let i = 0; i < 2; i++) this._bogen(koerperPunkt(p), koerperPunkt(p), { leben: 0.16, breite: 0.28 });
    this.ton('blitz', { saat: 1 + Math.floor(zuf() * 9), pan: 0 }, p);
  },
  // Überladung: das Loch reißt im Körper auf, Entladung in den Boden (fuss) und als Stern nach außen
  ueberladung(p, fuss) {
    this.nachbild?.stoss(0.3); this.komboBlitz(0.3);
    this._loch(p, 0.42);
    this._strahl(p, v3(fuss.x + zw(-0.4, 0.4), fuss.y, fuss.z + zw(-0.4, 0.4)), { breite: 1, leben: 0.32 });
    this.bei(0.08, () => { this._rissStern(p, 1.5, 6, { breite: 0.9 }); this._funkenB(p, 60, { v1: 14 }); });
    this._figur(fuss, 1.4, { glut: 1.4 });
    this.explosion('expl', p, 0.32, 0.45, { rauch: 0.3, schnell: 22, wachsen: 0.2, steigen: 0.1, kraft: 1.6 });
    this.blitzLicht(p, this.element.lichtHell, 160, 3, 12);
    this.ton('blitz', { saat: 7 }, p); this.ton('druck', {}, p); this.ton('rumpeln', { dauer: 1.2, gain: 0.45 }, p);
  },
  // Betäubt: kleine Bögen kriechen dauer s über den Körper (folgen: Brust), Welt-Zeit
  betaeubt({ folgen = null } = {}, dauer = 1) {
    if (!folgen) return;
    const h = { weg: false, u: 0 }; let zuck = 0;
    this.lauf((e, dt) => {
      if (h.weg || e.t > dauer) { h.u = 1; return false; }
      zuck -= dt;
      if (dt > 0 && zuck <= 0) {
        zuck = zw(0.06, 0.15); const m = folgen();
        this._bogen(koerperPunkt(m), koerperPunkt(m));
        if (zuf() < 0.35) this._funkenB(koerperPunkt(m), 4, { v1: 4, l1: 0.3 });
      }
    }, true);
    return h;
  },
  // Ladung (1 bis 3): so viele Funken kreisen an der Brust; hält halten s, danach eine je Sekunde weniger
  ladung({ folgen = null } = {}, n = 1, halten = 4) {
    if (!folgen) return null;
    const h = { weg: false, u: 0 };
    this.lauf((e, dt) => {
      const k = Math.ceil(n - Math.max(0, e.t - halten));
      if (h.weg || k <= 0) { h.u = 1; return false; }
      if (dt <= 0) return;
      const c = folgen();
      for (let i = 0; i < k; i++) {
        const w = this.uhr * 6.5 + i * (Math.PI * 2 / k), r = 0.42;
        const p = v3(c.x + Math.cos(w) * r, c.y + 0.1 + 0.08 * Math.sin(this.uhr * 3 + i), c.z + Math.sin(w) * r);
        this.funken.setzen({ p, v: v3(-Math.sin(w) * 2.6, 0.1, Math.cos(w) * 2.6), leben: 0.13, farbe: this.element.funken, breite: 0.014, schwer: 0, luft: 0 });
      }
    }, true);
    return h;
  },
  // Kugelblitz: kleines schwarzes Loch; folgen liefert seine Lage (erst vor der Hand, dann im Flug). wachsen: s bis voll geladen.
  // Der Kern bleibt klein (Rückmeldung 09.12.), die Wucht liegt in den Bögen, Steinen und Rissen darum
  kugelblitz(p, { folgen = null, wachsen = 1.2 } = {}) {
    const k = this.nimm('kugel'), E = this.element; k.U.tempo.value = 2.2;
    const h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), dir = v3(0, 0, 1), blick = v3(), spur = p.clone();
    const L = this.licht(E.licht, 5);
    this.ton('surren', { dauer: wachsen, gain: 0.1 }, q);
    this._ballRing(folgen, h, 0.3);   // erscheint erst im Flug
    let flug = false, rad = 0.05, schnell = 0, naechster = 0.3, voll = false;
    const amBoden = r => { const w = zuf() * 6.28, x = q.x + Math.cos(w) * r, z = q.z + Math.sin(w) * r; return v3(x, this._bodenY(x, z, q.y), z); };
    this.lauf((e, dt) => {
      if (h.weg || e.t > 12) { this.gib(k); L.aus(); this.hitze(0, q, 0, 0); h.u = 1; return false; }
      alt.copy(q); if (folgen) q.copy(folgen());
      const d = blick.subVectors(q, alt);
      if (d.lengthSq() > 1e-6) dir.copy(d).normalize();
      // Flug erst nach 4 Bildern in Folge, die waagerecht schnell sind (der Arm reißt die Kugel beim Ausholen nach oben,
      // vorher galt das schon als Flug: sie blieb klein, Flug-Ton und lange Bögen kamen in der Hand)
      schnell = dt > 0 && Math.hypot(d.x, d.z) / dt > 5 ? schnell + 1 : 0;
      if (!flug && schnell >= 4 && e.t > 0.15) { flug = true; spur.copy(q); if (!toeneDatei.spiele('blitz_wurf', { p: q })) { this.ton('blitz', { saat: 3 }, q); this.ton('wusch', { schwer: 0.6, dauer: 0.4 }, q); } }
      const l = klemm(e.t / wachsen, 0, 1);
      if (!flug) rad = 0.045 + 0.095 * glatt(l);
      const zit = flug ? 0.12 * Math.sin(e.t * 40) : (0.03 + 0.05 * l) * Math.sin(e.t * 30);
      k.gruppe.position.copy(q); k.gruppe.lookAt(blick.copy(q).add(dir)); k.form({ radius: rad * 1.3 * (1 + zit) });
      L.setzen(q, (flug ? 11 * (0.6 + 0.4 * Math.sin(e.t * 70)) : (1.5 + 5 * l) * (0.7 + 0.3 * Math.sin(e.t * 50))) * this.nachtF());
      this.hitze(0, q, flug ? 0.7 : 0.3 + 0.4 * l, flug ? 0.6 : 0.5 * l);
      if (dt <= 0) return;
      if (zuf() < (flug ? 0.45 : 0.3 + 0.2 * l)) this.blitze.setzen(q.clone(), q.clone().add(v3(zw(-1, 1), zw(-0.6, 1), zw(-1, 1)).multiplyScalar(flug ? 0.7 : 0.16 + rad * 2.4)), { leben: 0.08, breite: 0.24, wild: 0.38, neu: [0] });
      if (flug) {
        // Spur aus Rissen, dazu Schläge nach unten
        if (spur.distanceTo(q) > 0.55) { this._leit(spur.clone(), q.clone(), { breite: 0.95, leben: 0.2, wild: 0.24, neu: [0, 0.07] }); spur.copy(q); }
        if (zuf() < 0.6) this.funken.setzen({ p: q.clone(), v: v3(zw(-1, 1), zw(-0.5, 1), zw(-1, 1)), leben: zw(0.2, 0.5), farbe: E.funken, breite: 0.012, schwer: 0.2, luft: 2 });
        if ((naechster -= dt) <= 0) { naechster = zw(0.17, 0.28); const b = amBoden(zw(0.2, 1)); if (q.y - b.y < 3) { this._leit(q.clone(), b, { breite: 0.6, leben: 0.14, wild: 0.26 }); this._figur(b, zw(0.35, 0.55), { dauer: 1.7, glut: 1.3, glutDauer: 0.5 }); this._funkenB(b, 5, { v1: 4, l1: 0.3, unten: 0.05, boden: b.y }); } }
        return;
      }
      // Laden: Funken stürzen in Spiralen hinein, Bögen schlagen rundum in den Boden, Steine heben ab
      for (let i = this.anzahl(e, 'f', 14 + 40 * l, dt); i > 0; i--) { const w = zuf() * 6.28, r = zw(0.35, 0.9) * (0.7 + 0.5 * l), y = zw(-0.5, 0.5); this.funkenH.setzen({ p: v3(q.x + Math.cos(w) * r, q.y + y, q.z + Math.sin(w) * r), v: v3(-Math.sin(w) * 2.2, zw(-0.3, 0.3), Math.cos(w) * 2.2), ziel: q, sog: 26, leben: 0.45, farbe: zuf() < 0.4 ? E.glut : E.funken, breite: zw(0.008, 0.016), schwer: 0, luft: 0.8 }); }
      if (l > 0.25) for (let i = this.anzahl(e, 's', 9 * l, dt); i > 0; i--) { const b = amBoden(zw(0.4, 1.5)); this.truemmer.setzen({ p: b.clone().setY(b.y + 0.02), v: v3(0, zw(0.25, 0.5), 0), leben: zw(0.9, 1.5), groesse: zw(0.012, 0.035), ziel: q.clone(), sog: 0.9, drall: 1.4 }); }
      if ((naechster -= dt) <= 0) {
        naechster = zw(0.3, 0.42) - 0.2 * l; const b = amBoden(zw(0.6, 1) * (0.8 + 1.1 * l));
        this._leit(q.clone(), b, { breite: 0.4 + 0.4 * l, leben: 0.13, wild: 0.24 });
        if (zuf() < 0.5) this._figur(b, zw(0.25, 0.4) + 0.2 * l, { dauer: 1.6, glut: 1.3, glutDauer: 0.45 });
        this._funkenB(b, 4, { v1: 3.5, l1: 0.3, unten: 0.05, boden: b.y });
        if (zuf() < 0.5) this.ton('knistern', { dauer: 0.12, gain: 0.08 + 0.08 * l }, b);
      }
      // voll: ein Blitz fährt aus dem Himmel in das Loch
      if (!voll && l >= 1) {
        voll = true; this._leit(q.clone().add(v3(zw(-1.5, 1.5), 13, zw(-1.5, 1.5))), q.clone(), { breite: 1.7, leben: 0.32, wild: 0.12, neu: [0, 0.07] });
        this._rissStern(q, 0.8, 5, { breite: 0.5, leben: 0.2 }); this.blitzLicht(q, E.lichtHell, 60, 6, 8); this.wackeln(2.5, q); this.ton('blitz', { saat: 4, gain: 0.45 }, q);
      }
    });
    return h;
  },
  // Ende des Kugelblitzes: das Loch reißt auf, dann der Stern aus Rissen und die Entladung in den Boden (boden: Bodenpunkt oder null), Figur r m
  kugelEnde(p, { boden = null, r = 3 } = {}) {
    const b = boden || v3(p.x, p.y - 1, p.z), st = klemm((r - 2.5) / 2, 0, 1), E = this.element;
    this._loch(p, (0.45 + 0.5 * st) * this._ms(0.4), 0.26 + 0.06 * this.macht); this.hitze(1, p, 2 + 2 * st, 1);
    this.lauf(e => { const u = e.t / 0.5; this.hitze(1, p, 2 + 2 * st, Math.max(0, 1 - u)); if (u > 1) return false; });
    this.bei(0.09, () => {
      this._rissStern(p, r * 0.72 * this._ms(0.55), this._mz(6 + Math.round(4 * st), 7), { breite: (1.25 + 0.5 * st) * this._ms(0.4), leben: 0.46, oben: p.y - b.y < 0.5 });
      this._bodenBoegen(b, this._mz(6, 4), r * 0.55, r * 1.05, { breite: 0.8, leben: 0.4 });
      if (boden) { this._figur(b, r, { glut: 1.9, glutDauer: 1.8 }); this._steineLos(b, 8 + Math.round(12 * st), 5 + 2 * st, r * 0.4); }
      this._funkenB(p, 90 + Math.round(60 * st), { v1: 15, l1: 0.9, boden: boden ? b.y : undefined });
      if (st > 0.7) this._leit(p.clone().add(v3(zw(-2, 2), 15, zw(-2, 2))), p.clone(), { breite: 2.6, leben: 0.42, wild: 0.11, neu: [0, 0.06, 0.15] });
      // hohe Stufe: der Himmel schlägt rundum nach, je Riss ohne eigenes Licht (sonst zu viele Lichtblitze)
      if (boden) for (let i = 0, n = this._mz(0, 6), w0 = zuf() * 6.28; i < n; i++) this.bei(0.08 + 0.055 * i, () => { const w = w0 + i * 2.4, x = b.x + Math.cos(w) * r * 0.75, z = b.z + Math.sin(w) * r * 0.75, f = v3(x, this._bodenY(x, z, b.y + 1), z); this._leit(f.clone().add(v3(zw(-1.5, 1.5), 11, zw(-1.5, 1.5))), f, { breite: 1.8, leben: 0.36, wild: 0.13, neu: [0, 0.08, 0.18] }); this._figur(f, 0.9, { glut: 1.4, glutDauer: 0.7 }); this._steineLos(f, 3, 4, 0.2); });
      this.komboBlitz(0.45); this.nachbild?.stoss(0.3 + 0.2 * st);
      this.blitzLicht(p, E.lichtHell, 240, 3, 14);
    });
    this.explosion('expl', p.clone(), 0.6, 0.55, { rauch: 0.3, schnell: 20, wachsen: 0.25, steigen: 0.2, kraft: 1.7 });
    this.wackeln(6 + 3 * st, p);
    if (!toeneDatei.spiele('blitz_explosion', { p }) && !toeneDatei.spiele('blitz_einschlag', { p })) { this.ton('druck', {}, p); this.ton('blitz', { saat: 6 }, p); this.ton('rumpeln', { dauer: 1.8, gain: 0.7 }, p); }
  },
  // Gabelblitz: ein Ast von a nach b (st 1 → 0,62 je Stufe), am Ziel reißt ein kleines Loch auf
  gabelAst(a, b, st = 1) {
    this._strahl(a.clone(), b.clone(), { breite: 1.7 * st * this._ms(0.35), leben: 0.44, neu: [0, 0.07, 0.16], wild: Math.min(0.16, 0.55 / a.distanceTo(b)) });
    this._strahl(a.clone(), b.clone(), { breite: 0.65 * st, leben: 0.3, neu: [0.03, 0.11], wild: Math.min(0.3, 1.2 / a.distanceTo(b)) });
    this._loch(b, 0.3 * st * this._ms(0.3), 0.2); this._rissStern(b, 0.95 * st * this._ms(0.35), this._mz(4, 4), { breite: 0.8 * st, leben: 0.3 });
    toeneDatei.spiele('blitz_gabel', { p: b, pegel: 0.6 + 0.4 * Math.min(1, st) });   // je Ast (Q Gabelblitz)
    this.blitzLicht(a.clone().lerp(b, 0.5), this.element.lichtBlitzMitte, 14, 12, 9);
    this.lauf(e => { this.blitzHell = Math.max(this.blitzHell, 0.4 * st * Math.exp(-e.t * 18)); if (e.t > 0.25) return false; });
  },
  // Blitzsprung laden: Bögen über den Helden (folgen: Brust), Held-Zeit
  sprungLaden({ folgen = null } = {}, dauer = 0.45) {
    if (!folgen) return;
    this.ton('surren', { dauer, gain: 0.09 });
    this.lauf(e => {
      if (e.t > dauer) return false; const m = folgen(), u = e.t / dauer;
      if (zuf() < 0.7 * u) this._bogen(koerperPunkt(m), koerperPunkt(m), { held: true, leben: 0.1 });
      if (zuf() < 0.5 * u) { const w = zuf() * 6.28, r = zw(0.5, 1.2), x = m.x + Math.cos(w) * r, z = m.z + Math.sin(w) * r; this._leit(v3(x, this._bodenY(x, z, m.y), z), koerperPunkt(m), { breite: 0.35, leben: 0.1 }); }
    });
  },
  // Blitzsprung: der Held fährt als Blitz von a nach b (Brusthöhe), spuren = Bodenpunkte für kleine Figuren. Wo er stand, bleibt ein Loch.
  // Ohne spuren (Bahn einer Klinge, Krieger und Schurke): der Held steht noch dort, das Loch bleibt klein
  sprung(a, b, spuren = null) {
    const g = spuren ? 1 : 0.3;
    this._strahl(a.clone(), b.clone(), { breite: 2.3, leben: 0.44, neu: [0, 0.05, 0.12, 0.2], wild: 0.08 });
    this._strahl(a.clone().add(v3(0, -0.45, 0)), b.clone().add(v3(0, -0.55, 0)), { breite: 1.1, leben: 0.34, neu: [0.02, 0.1], wild: 0.12 });
    this._loch(a, 0.75 * g, 0.3 * g + 0.05); this._rissStern(a, spuren ? 1.2 : 0.8, spuren ? 5 : 3, { breite: spuren ? 0.9 : 0.6, leben: 0.3 });
    this.komboBlitz(0.6); this.nachbild?.stoss(0.3); this.wackeln(5, a);
    this.blitzLicht(a.clone().lerp(b, 0.5), this.element.lichtHell, 160, 4, 14);
    this._funkenB(a, 50, { v1: 9 });
    for (const q of spuren || []) this._figur(q, 0.8, { glut: 0.9, glutDauer: 1 });
    this.bei(0.1, () => this._funkenB(b, 40, { v1: 8 }));
    // Datei blitz_sprung: Riss und Landung in einem, dann auch ohne gebauten Ton bei der Entladung (sprungEntladung)
    this._sprungDatei = toeneDatei.spiele('blitz_sprung', { p: a });
    if (!this._sprungDatei) { this.ton('blitz', { saat: 5 }, a); this.ton('wusch', { schwer: 1, dauer: 0.3 }, a); }
  },
  // Landung nach dem Sprung: Entladung r m um m (Bodenpunkt), ein Kranz aus Rissen schlägt rundum aus dem Boden hoch
  sprungEntladung(m, { r = 3, held = null } = {}) {
    this._figur(m, r, { glut: 1.8, glutDauer: 1.6 });
    this._bodenBoegen(m, 7, r * 0.73, r * 1.07, { breite: 0.75 });
    const dreh = zuf() * 6.28;
    const n = this._mz(8, 5), H = this._ms(0.4);
    for (let i = 0; i < n; i++) {
      const w = dreh + i / n * 6.28 + zw(-0.15, 0.15), d = r * zw(0.5, 0.85), x = m.x + Math.cos(w) * d, z = m.z + Math.sin(w) * d, y = this._bodenY(x, z, m.y + 1), hoch = zw(1.5, 3) * H;
      this.bei(0.02 + 0.012 * i, () => this._leit(v3(x, y + 0.03, z), v3(x + Math.cos(w) * hoch * 0.35, y + hoch, z + Math.sin(w) * hoch * 0.35), { breite: zw(1.1, 1.7), leben: 0.4, wild: 0.15, neu: [0, 0.08, 0.17], spitz: true }));
    }
    this._steineLos(m, 16, 5.5, r * 0.6);
    this.explosion('expl', m.clone().add(v3(0, 0.5, 0)), 0.9, 0.7, { rauch: 0.5, schnell: 18, wachsen: 0.3, steigen: 0.3, kraft: 1.9 });
    this._funkenB(m.clone().add(v3(0, 0.3, 0)), 120, { v1: 14, l1: 0.9, unten: 0.05, boden: m.y });
    this.blitzLicht(m.clone().add(v3(0, 0.8, 0)), this.element.lichtHell, 180, 3, 12);
    this.komboBlitz(0.8); this.nachbild?.stoss(0.3); this.wackeln(8, m);
    this.staubRing(m, 24, 5, { g: 0.9, r0: 0.5 });
    if (!this._sprungDatei) { this.ton('blitz', { saat: 8 }, m); this.ton('druck', {}, m); this.ton('rumpeln', { dauer: 1.6, gain: 0.7 }, m); }
    this._sprungDatei = false;
    if (held?.folgen) this.lauf(e => { if (e.t < 0.8 && zuf() < 0.5) { const c = held.folgen(); this._bogen(koerperPunkt(c), koerperPunkt(c), { held: true, leben: 0.1 }); } if (e.t > 1.5) return false; });
  },
  // Gewitter: ein Einschlag aus der Wolke (von) in ziel; boden: Bodenpunkt für Figur und Funken (Einschlag ins Leere)
  blitzEinschlag(von, ziel, { st = 1, boden = null, figur = 0 } = {}) {
    this._strahl(von.clone(), ziel.clone(), { breite: 1.8 * st * this._ms(0.4), leben: 0.42, neu: [0, 0.06, 0.14, 0.24], wild: 0.15 });
    this._rissStern(ziel, 1.1 * st * this._ms(0.35), this._mz(4, 4), { breite: 0.8 * st, leben: 0.32 });
    this._blitzKnall(ziel, st);
    this.ton('blitz', { saat: 1 + Math.floor(zuf() * 9), pan: 0 }, ziel);
    if (boden) {
      this._figur(boden, (figur || 1.5) * this._ms(0.3), { glut: 1.6 });
      if (ziel.y - boden.y < 0.6) {
        this._funkenB(boden.clone().add(v3(0, 0.2, 0)), 70, { unten: 0.05, boden: boden.y });
        this.explosion('expl', boden.clone().add(v3(0, 0.3, 0)), 0.6, 0.6, { rauch: 0.5, schnell: 18, wachsen: 0.3, steigen: 0.2, kraft: 1.8 });
      }
    }
  },

  // ---------- Ulti: der Himmel reißt auf ----------
  // Im Einfrieren wächst der Riss über den Zielen (f = Fuß des Helden), dauer s bis zur Entladung. Z.riss.ort: dorthin schlagen die Rückschläge ein
  _himmelRiss(Z, f, ziele, dauer) {
    const m = v3(); let n = 0;
    for (const z of ziele) if (z.folgen) { m.add(z.folgen()); n++; }
    const dir = n ? m.divideScalar(n).sub(f).setY(0) : v3(), weit = dir.length();
    if (weit < 1.5) { if (this.kam) this.kam.getWorldDirection(dir); else dir.set(0, 0, 1); dir.setY(0); }
    dir.normalize();
    const d = klemm(weit + 7, 14, 24), S = Z.riss = { ort: v3(f.x + dir.x * d, f.y + 3 + d * 0.3, f.z + dir.z * d), los: 0 }, wem = this._rissWem = {}, B = this.blitzeR, L = []; B.leeren();
    // Sprünge gehen von der Mitte aus, die beiden langen quer über den Himmel; sie platzen nacheinander auf
    const N = this._mz(7, 2), G = this._ms(0.45), sprung = i => {   // hohe Stufe: der Himmel reißt weiter auf (Vorrat blitzeR: 9)
      const gross = i < 2, w = gross ? i * Math.PI + 0.32 + zw(-0.1, 0.1) : [1.35, 4.35, 2.3, 5.5, 3.6, 0.85, 3.95][i - 2] + zw(-0.2, 0.2), l = d * G * (gross ? zw(0.72, 0.85) : zw(0.3, 0.45)), x = Math.cos(w) * l, y = Math.sin(w) * l * (gross ? 1 : 0.75);
      const q = B.setzen(S.ort.clone(), S.ort.clone().add(v3(-dir.z * x + dir.x * zw(0, 2), y, dir.x * x + dir.z * zw(0, 2))), { breite: (gross ? 11 : zw(5, 7)) * G, leben: dauer + 3, wild: gross ? 0.09 : 0.13, neu: [0], spitz: true }); L.push(q);
      this.ton('blitz', { saat: 3 + i, gain: 0.16 + 0.03 * i }, S.ort);
    };
    let n1 = 0;
    this.lauf((e, dt) => {
      if (this._rissWem !== wem) return false;
      if (!S.los && !S.zu) {
        while (n1 < N && e.t > dauer * (0.12 + 0.74 * n1 / N)) sprung(n1++);
        if (Z.h.weg) { S.zu = 1; for (const q of L) q.leben = Math.min(q.leben, q.t + 0.2); }
      }
      // Entladung: alle Sprünge flammen auf ihrem Weg noch einmal auf, werden breiter und zerfallen dann
      if (S.los && !S.auf) { S.auf = 1; while (n1 < N) sprung(n1++); for (const q of L) { q.t = 0; q.ni = q.zweige ? 1 : 0; q.leben = 1.25; q.nach = 0.7; q.breite *= 1.45; } }
      B.schritt(dt, this.kam);
      if (e.t > dauer + 6 || ((S.los || S.zu) && L.every(q => q.frei))) { B.leeren(); this._rissWem = null; return false; }
    });
  },
};
