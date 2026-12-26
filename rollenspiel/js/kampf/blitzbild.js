// Dunkle Blitze der Zauber: der Blitz wird zu Glas. Einschlag weißglühend, gleich danach steht an seiner Stelle ein schwarzer Zacken aus Glas
// mit violetten Kanten, hängt einen Augenblick still in der Luft und zerspringt (Körper: gestalten.js, Bausteine: ideen.js, ideenwurf.js).
//   Laden   über der Hand wächst ein Kristall, in vier Rucken, jeder von einem Schlag aus dem Boden
//   Flug    ein Speer mit angelegten Spitzen, seine Bahn bleibt als Glas stehen
//   Einschlag  eine Blüte aus Glas schießt aus dem Boden, steht und zerspringt
//   Ulti    ideen.js (_glasUlti)
// Alles aus dem Vorrat und beim Laden gebaut, Farben nur aus dem Element-Blatt.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, BLITZBILD).
// Öffentlich (gespiegelt, netz/spiegel.js): blitz, figur, funke, blitzTreffer, ueberladung, betaeubt, ladung, kugelblitz, kugelEnde, gabelAst,
// sprungLaden, sprung, sprungEntladung, blitzEinschlag. Alles mit _ ist intern.
import * as T from 'drei';
import { zuf, zw } from './teilchen.js?v=n0.132';
import * as toeneDatei from './toene_datei.js?v=n0.132';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
// Punkt am Körper um die Brust m (für Bögen über den Körper)
const koerperPunkt = m => v3(m.x + zw(-0.22, 0.22), m.y + zw(-0.7, 0.45), m.z + zw(-0.22, 0.22));

export const BLITZBILD = {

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
  // Funke (Links tippen): trifft sofort; a = Hand, b = Ziel. ende: ohne Ziel Funken am Aufschlag. Der Blitz bleibt kurz als Glas stehen
  funke(a, b, { ende = false } = {}) {
    const E = this.element, l = a.distanceTo(b), von = a.clone().lerp(b, Math.min(0.5, 1.1 / Math.max(0.1, l)));
    this._strahl(a.clone(), b.clone(), { breite: 1.05, leben: 0.2, neu: [0, 0.05] });
    if (l > 2) this._glasblitz(von, b.clone(), { dick: 0.055 * this._ms(0.4), n: Math.round(klemm(l * 0.6, 3, 7)), wild: Math.min(0.12, 0.5 / l), aeste: this._ab(6) ? 1 : 0, steht: 0.16, blitz: 0, kraft: 1.8 });
    this._glasstern(b, 0.42 * this._ms(0.5), { n: this._mz(4, 4), steht: 0.14 });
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
  // Überladung: Scherben brechen aus dem Körper, zerspringen, die Entladung fährt in den Boden (fuss)
  ueberladung(p, fuss) {
    this.nachbild?.stoss(0.3); this.komboBlitz(0.3);
    this._glasstern(p, 0.85 * this._ms(0.3), { n: this._mz(7, 5), steht: 0.12, wild: 1.6 });
    this._strahl(p, v3(fuss.x + zw(-0.4, 0.4), fuss.y, fuss.z + zw(-0.4, 0.4)), { breite: 1, leben: 0.32 });
    this.bei(0.08, () => { this._rissStern(p, 1.3, 3, { breite: 0.8 }); this._funkenB(p, 60, { v1: 14 }); });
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
  // Kugelblitz: über der Hand wächst ein Kristall, in vier Rucken, jeder von einem Schlag aus dem Boden. folgen liefert die Lage (erst vor der Hand,
  // dann im Flug). wachsen: s bis voll geladen. Im Flug legt er die Spitzen an, hinter ihm bleibt die Bahn als Glas stehen und zerspringt
  kugelblitz(p, { folgen = null, wachsen = 1.2 } = {}) {
    const E = this.element, h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), dir = v3(0, 0, 1), zeigt = v3(0, 1, 0), blick = v3(), spur = p.clone(), L = this.licht(E.licht, 5), hb = { weg: false }; this._begleiter(hb, () => q, 0.13);
    this.ton('surren', { dauer: wachsen, gain: 0.1 }, q);
    this._ballRing(folgen, h, 0.3);   // erscheint erst im Flug
    let flug = false, schnell = 0, naechster = 0.3, l = 0, stand = 0, ruck = 0, ff = 0, wo = this._schlicht(0.85) * this._ms(0.45);
    const ort = v3(), K = this._kristall(() => (flug ? ort.copy(q) : this._ueberHand(q, ort, 0.2)), () => zeigt, () => stand, { g: 0.5 * wo, n: this._mz(5, 4), flug: () => ff });
    const amBoden = r => { const w = zuf() * 6.28, x = q.x + Math.cos(w) * r, z = q.z + Math.sin(w) * r; return v3(x, this._bodenY(x, z, q.y), z); };
    this.lauf((e, dt) => {
      if (h.weg || e.t > 12) { K.platzen(flug ? 4 : 2); L.aus(); this.hitze(0, q, 0, 0); h.u = 1; hb.weg = true; return false; }
      alt.copy(q); if (folgen) q.copy(folgen());
      const d = blick.subVectors(q, alt);
      if (d.lengthSq() > 1e-6) dir.copy(d).normalize();
      // Flug erst nach 4 Bildern in Folge, die waagerecht schnell sind (der Arm reißt die Kugel beim Ausholen nach oben)
      schnell = dt > 0 && Math.hypot(d.x, d.z) / dt > 5 ? schnell + 1 : 0;
      if (!flug && schnell >= 4 && e.t > 0.15) { flug = hb.weg = true; spur.copy(q); this._begleiter(h, () => q, 0.13, { flug: true }); this._waechter(q, Math.atan2(dir.x, dir.z)); if (!toeneDatei.spiele('blitz_wurf', { p: q })) { this.ton('blitz', { saat: 3 }, q); this.ton('wusch', { schwer: 0.6, dauer: 0.4 }, q); } }
      l = klemm(e.t / wachsen, 0, 1);
      if (flug) { ff = Math.min(1, ff + dt * 7); zeigt.lerp(dir, Math.min(1, dt * 14)).normalize(); stand = Math.max(stand, 0.5 + 0.5 * ff); K.dreh += dt * 7; K.hell = 0.5 + 0.3 * Math.sin(e.t * 50); }
      else {
        zeigt.copy(this._blick()).multiplyScalar(0.75).setY(0.8).normalize(); const s = l * 4, k = Math.min(3, Math.floor(s)); stand = l >= 1 ? 1 : (k + glatt((s - k) / 0.3)) / 4 * 0.98 + 0.02; K.hell = Math.max(0, K.hell - dt * 3); K.dreh += dt * 0.35;
        // jeder Ruck: ein Schlag aus dem Boden in den Kristall, er wächst um ein Viertel
        if (dt > 0 && l > 0.02 && ruck < Math.min(4, Math.floor(s) + (l >= 1 ? 1 : 1))) { ruck++; K.hell = 1.3; const a = amBoden(zw(0.5, 0.9) * (0.8 + 0.2 * ruck)); this._leit(a, q.clone(), { breite: 0.45 + 0.18 * ruck, leben: 0.16, wild: 0.2, neu: [0, 0.07] }); this._figur(a, 0.2 + 0.11 * ruck, { dauer: 1.6, glut: 1.3, glutDauer: 0.45 }); this._funkenB(a, 5, { v1: 3.5, l1: 0.3, unten: 0.05, boden: a.y }); this.ton('knistern', { dauer: 0.14, gain: 0.1 + 0.03 * ruck }, q); if (ruck > 2) this._steineLos(a, ruck, 2.4, 0.4); }
      }
      L.setzen(q, (flug ? 9 * (0.7 + 0.3 * Math.sin(e.t * 70)) : (1 + 3 * l) * (0.7 + 0.5 * K.hell)) * this.nachtF()); this.hitze(0, q, flug ? 0.6 : 0.3, flug ? 0.5 : 0.3 * l);
      if (dt <= 0) return;
      if (zuf() < (flug ? 0.3 : 0.14 + 0.12 * l)) this.blitze.setzen(q.clone(), q.clone().add(v3(zw(-1, 1), zw(-0.6, 1), zw(-1, 1)).multiplyScalar(flug ? 0.6 : 0.16 + 0.24 * l)), { leben: 0.08, breite: 0.24, wild: 0.38, neu: [0] });
      if (flug) {
        // die Bahn bleibt als Glas in der Luft stehen, dazu Schläge nach unten
        if (spur.distanceTo(q) > 0.8) { this._glasspur(spur.clone(), q.clone(), 0.085 * wo, 0.3); spur.copy(q); }
        if (zuf() < 0.6) this.funken.setzen({ p: q.clone(), v: v3(zw(-1, 1), zw(-0.5, 1), zw(-1, 1)), leben: zw(0.2, 0.5), farbe: E.funken, breite: 0.012, schwer: 0.2, luft: 2 });
        if ((naechster -= dt) <= 0) { naechster = zw(0.2, 0.3); const a = amBoden(zw(0.2, 1)); if (q.y - a.y < 3) { this._leit(q.clone(), a, { breite: 0.6, leben: 0.14, wild: 0.26 }); this._figur(a, zw(0.35, 0.55), { dauer: 1.7, glut: 1.3, glutDauer: 0.5 }); this._funkenB(a, 5, { v1: 4, l1: 0.3, unten: 0.05, boden: a.y }); } }
        return;
      }
      // Laden: Splitter und Funken steigen auf und fliegen in den Kristall
      for (let i = this.anzahl(e, 'f', 10 + 26 * l, dt); i > 0; i--) { const w = zuf() * 6.28, r = zw(0.35, 0.9) * (0.7 + 0.5 * l), y = zw(-0.6, 0.4); this.funkenH.setzen({ p: v3(q.x + Math.cos(w) * r, q.y + y, q.z + Math.sin(w) * r), v: v3(0, zw(0.2, 0.8), 0), ziel: q, sog: 20, leben: 0.45, farbe: zuf() < 0.4 ? E.glut : E.funken, breite: zw(0.006, 0.013), schwer: 0, luft: 0.8 }); }
      if (l > 0.25) for (let i = this.anzahl(e, 's', 7 * l, dt); i > 0; i--) { const a = amBoden(zw(0.4, 1.5)); this.truemmer.setzen({ p: a.clone().setY(a.y + 0.02), v: v3(0, zw(0.25, 0.5), 0), leben: zw(0.9, 1.5), groesse: zw(0.012, 0.035), ziel: q.clone(), sog: 0.9, drall: 1.4 }); }
    });
    return h;
  },
  // Ende des Kugelblitzes: der Speer schlägt ein, aus dem Boden schießt eine Blüte aus Glas, steht einen Wimpernschlag und zerspringt
  // (boden: Bodenpunkt oder null), Figur r m
  kugelEnde(p, { boden = null, r = 3 } = {}) {
    const b = boden || v3(p.x, p.y - 1, p.z), st = klemm((r - 2.5) / 2, 0, 1), E = this.element, G = this._ms(0.55) * this._schlicht(0.8), tief = p.y - b.y < 1.5; this.hitze(1, p, 2 + 2 * st, 1);
    if (boden && tief) this._glasblume(b, (1.35 + 0.5 * st) * G, { n: this._mz(9, 9), steht: 0.42 + 0.12 * this.macht }); else this._glasstern(p, (0.95 + 0.4 * st) * G, { n: this._mz(9, 7), steht: 0.24 });
    this.lauf(e => { const u = e.t / 0.5; this.hitze(1, p, 2 + 2 * st, Math.max(0, 1 - u)); if (u > 1) return false; });
    this.bei(0.05, () => {
      this._rissStern(p, r * 0.6 * G, this._mz(3, 3), { breite: 1 + 0.4 * st, leben: 0.4, oben: tief });
      this._bodenBoegen(b, this._mz(6, 4), r * 0.55, r * 1.05, { breite: 0.8, leben: 0.4 });
      if (boden) { this._figur(b, r, { glut: 1.9, glutDauer: 1.8 }); this._steineLos(b, 8 + Math.round(12 * st), 5 + 2 * st, r * 0.4); }
      this._funkenB(p, 90 + Math.round(60 * st), { v1: 15, l1: 0.9, boden: boden ? b.y : undefined });
      if (boden) this._zeichen(b, klemm(r / 3.4, 0.75, 1.2));   // je Stufe mehr (stufenbild.js), ohne eigenes Licht (sonst zu viele Lichtblitze)
      this.komboBlitz(0.45); this.nachbild?.stoss(0.3 + 0.2 * st);
      this.blitzLicht(p, E.lichtHell, 240, 3, 14);
    });
    this.explosion('expl', p.clone(), 0.5, 0.45, { rauch: 0.3, schnell: 20, wachsen: 0.25, steigen: 0.2, kraft: 1.7 });
    this.wackeln(6 + 3 * st, p);
    if (!toeneDatei.spiele('blitz_explosion', { p }) && !toeneDatei.spiele('blitz_einschlag', { p })) { this.ton('druck', {}, p); this.ton('blitz', { saat: 6 }, p); this.ton('rumpeln', { dauer: 1.8, gain: 0.7 }, p); }
  },
  // Gabelblitz: ein Ast von a nach b (st 1 → 0,62 je Stufe). Er bleibt als Glas zwischen beiden stehen und zerspringt
  gabelAst(a, b, st = 1) {
    this._strahl(a.clone(), b.clone(), { breite: 1.7 * st * this._ms(0.35), leben: 0.44, neu: [0, 0.07, 0.16], wild: Math.min(0.16, 0.55 / a.distanceTo(b)) });
    { const l = a.distanceTo(b); if (l > 1.6) this._glasblitz(a.clone().lerp(b, Math.min(0.45, 1.1 / l)), b.clone(), { dick: 0.09 * st * this._ms(0.5), n: Math.round(klemm(l * 0.7, 3, 7)), wild: Math.min(0.14, 0.6 / l), aeste: this._mz(1, 2), steht: 0.3 + 0.1 * this.macht, blitz: 0, kraft: 2.6 }); }
    this._glasstern(b, 0.7 * st * this._ms(0.5), { n: this._mz(5, 6), steht: 0.26 }); if (a.y - b.y < 4) { this._waechterZu(a, b); this._zeichenUnter(b, 0.4 + 0.25 * st); }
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
  // Blitzsprung: der Held fährt als Blitz von a nach b (Brusthöhe), spuren = Bodenpunkte für kleine Figuren. Wo er stand, bleiben Scherben stehen.
  // Ohne spuren (Bahn einer Klinge, Krieger und Schurke): der Held steht noch dort, der Stern bleibt klein
  sprung(a, b, spuren = null) {
    const g = spuren ? 1 : 0.3;
    this._strahl(a.clone(), b.clone(), { breite: 2.3, leben: 0.44, neu: [0, 0.05, 0.12, 0.2], wild: 0.08 });
    this._strahl(a.clone().add(v3(0, -0.45, 0)), b.clone().add(v3(0, -0.55, 0)), { breite: 1.1, leben: 0.34, neu: [0.02, 0.1], wild: 0.12 });
    if (spuren) this._glasstern(a, 0.95 * this._ms(0.4), { n: this._mz(8, 6), steht: 0.3 }); this._rissStern(a, 0.8 * (0.7 + 0.5 * g), 3, { breite: spuren ? 0.9 : 0.6, leben: 0.3 });
    this.komboBlitz(0.3); this.nachbild?.stoss(0.3); this.wackeln(5, a);
    this.blitzLicht(a.clone().lerp(b, 0.5), this.element.lichtHell, 80, 3.4, 14);
    this._funkenB(a, 50, { v1: 9 });
    for (const q of spuren || []) this._figur(q, 0.8, { glut: 0.9, glutDauer: 1 });
    this.bei(0.1, () => this._funkenB(b, 40, { v1: 8 }));
    // Datei blitz_sprung: Riss und Landung in einem, dann auch ohne gebauten Ton bei der Entladung (sprungEntladung)
    this._sprungDatei = toeneDatei.spiele('blitz_sprung', { p: a });
    if (!this._sprungDatei) { this.ton('blitz', { saat: 5 }, a); this.ton('wusch', { schwer: 1, dauer: 0.3 }, a); }
  },
  // Landung nach dem Sprung: Entladung r m um m (Bodenpunkt), ein Kranz aus Glas schießt rundum aus dem Boden, steht und zerspringt
  sprungEntladung(m, { r = 3, held = null } = {}) {
    this._figur(m, r, { glut: 1.8, glutDauer: 1.6 });
    this._bodenBoegen(m, 7, r * 0.73, r * 1.07, { breite: 0.75 });
    // der Kranz lässt die Seite zur Kamera offen, sonst steht Glas vor dem Helden
    const n = this._mz(5, 3), H = this._schlicht(0.7) * this._ms(0.35); this._ringStufe(m, r * 1.25, 0.12);
    this._rund(m, n, r * 0.68, (p, i, w) => {
      const hoch = zw(0.75, 1.15) * H;
      this.bei(0.02 + 0.012 * i, () => { this._glasblume(p, hoch, { n: this._mz(5, 2), steht: 0.34 + 0.03 * i }); if (i % 2) this._leit(p.clone().setY(p.y + 0.03), v3(p.x + Math.sin(w) * hoch * 0.7, p.y + 2 * hoch, p.z + Math.cos(w) * hoch * 0.7), { breite: zw(1.1, 1.7), leben: 0.3, wild: 0.15, neu: [0, 0.08], spitz: true }); });
    }, true);
    this._steineLos(m, 16, 5.5, r * 0.6);
    this.explosion('expl', m.clone().add(v3(0, 0.5, 0)), 0.9, 0.7, { rauch: 0.5, schnell: 18, wachsen: 0.3, steigen: 0.3, kraft: 1.9 });
    this._funkenB(m.clone().add(v3(0, 0.3, 0)), 120, { v1: 14, l1: 0.9, unten: 0.05, boden: m.y });
    this.blitzLicht(m.clone().add(v3(0, 0.8, 0)), this.element.lichtHell, 90, 2.6, 12);
    this.komboBlitz(0.4); this.nachbild?.stoss(0.3); this.wackeln(8, m);
    this.staubRing(m, 24, 5, { g: 0.9, r0: 0.5 });
    if (!this._sprungDatei) { this.ton('blitz', { saat: 8 }, m); this.ton('druck', {}, m); this.ton('rumpeln', { dauer: 1.6, gain: 0.7 }, m); }
    this._sprungDatei = false;
    if (held?.folgen) this.lauf(e => { if (e.t < 0.8 && zuf() < 0.5) { const c = held.folgen(); this._bogen(koerperPunkt(c), koerperPunkt(c), { held: true, leben: 0.1 }); } if (e.t > 1.5) return false; });
  },
  // Gewitter: ein Einschlag aus der Wolke (von) in ziel; boden: Bodenpunkt für Figur und Funken (Einschlag ins Leere)
  blitzEinschlag(von, ziel, { st = 1, boden = null, figur = 0 } = {}) {
    this._strahl(von.clone(), ziel.clone(), { breite: 1.8 * st * this._ms(0.4), leben: 0.42, neu: [0, 0.06, 0.14, 0.24], wild: 0.15 });
    if (boden && ziel.y - boden.y < 0.6) this._glasblume(boden, 0.8 * st * this._ms(0.5), { n: this._mz(5, 5), steht: 0.35 }); else this._glasstern(ziel, 0.6 * st * this._ms(0.4), { n: this._mz(5, 4), steht: 0.2 });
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

};
