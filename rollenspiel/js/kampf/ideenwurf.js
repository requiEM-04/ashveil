// Dieselben sechs Ideen wie in den Ultis (ideen.js), hier für alles davor: Hand, Flug, Einschlag, Q, E, R. Jedes Element bewegt sich anders:
//   Schwarzes Feuer  jagt: ein brennender Rabe sitzt auf der Hand und stürzt sich los, im Einschlag stieben Raben, Federn stecken im Boden und verbrennen
//   Dunkle Blitze    stehen: ein Kristall wächst in Rucken zum Speer, die Bahn bleibt als Glas in der Luft stehen und zerspringt
//   Pesthauch        wächst: eine Knospe reift über der Hand, wo sie landet, öffnet sich eine Aasblume, ringsum schießen Pilze auf
//   Schwarzwasser    fällt nach oben: schwere Kugeln schießen aus dem Boden, hängen in der Luft und stürzen, Wale springen daraus
//   Grabeserde       erhebt sich: Fialen und Maßwerkbögen brechen aus dem Boden
//   Blut             schlägt: ein kleines Herz pocht in der Hand, hängt am Faden, platzt, und das Blut kehrt zurück
// Nur Bild. Trefferzeiten, Radius und Schaden stehen in waffen.js und elemente.js. Nicht gespiegelt: gerufen aus Zaubern, die selbst gespiegelt werden.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, IDEENWURF)
import * as T from 'drei';
import { zuf, zw } from './teilchen.js?v=n0.132';
import * as toeneDatei from './toene_datei.js?v=n0.132';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const mische = (a, b, u) => a + (b - a) * u;
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
const ueber = x => { x = klemm(x, 0, 1) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
const OBEN = v3(0, 1, 0), _q = new T.Quaternion(), _a = v3(), _b = v3();
// Herzschlag: zwei Schläge dicht hintereinander, dann Pause. t: Schläge seit Beginn
const doppelschlag = t => { const x = t - Math.floor(t), s = y => (y < 0 ? 0 : y < 0.07 ? glatt(y / 0.07) : Math.exp(-(y - 0.07) * 11)); return Math.max(s(x), 0.7 * s(x - 0.3)); };

export const IDEENWURF = {
  // Geladenes schwebt über und neben der Hand: dort verdeckt es der Kopf des Helden nicht. Gibt m zurück
  _ueberHand(q, m, hoch = 0.26) { m.copy(q); m.y += hoch; if (this.kam) { _a.set(1, 0, 0).applyQuaternion(this.kam.quaternion); m.addScaledVector(_a, 0.16); } return m; },
  // Blickrichtung der Kamera (für Körper in der Hand)
  _blick() { const r = v3(0, 0, 1); if (this.kam) this.kam.getWorldDirection(r); return r; },

  // ========== Schwarzes Feuer ==========
  // n brennende Federn schießen aus b, bleiben schräg im Boden stecken und verbrennen von der Spitze her. r0, r1: Ring (m), h: Länge (m)
  _federnStecken(b, n, { r0 = 0.6, r1 = 1.8, h = 0.7, dauer = 1.7, warte = 0, flug = 0.16, offen = false } = {}) {
    const w0 = zuf() * 6.283, kw = offen && this.kam ? Math.atan2(this.kam.position.x - b.x, this.kam.position.z - b.z) : null;
    for (let i = 0; i < n; i++) {
      const w = w0 + (i + zw(-0.3, 0.3)) / n * 6.283; if (kw !== null && Math.cos(w - kw) > 0.6) continue;
      const u = Math.sqrt((i * 0.618 + 0.2) % 1), R = r0 + (r1 - r0) * u, p = this._aufBoden(b.x + Math.sin(w) * R, b.y, b.z + Math.cos(w) * R), a = b.clone().setY(b.y + 0.35 * h), G = h * zw(0.7, 1.25), kipp = zw(0.15, 0.6), steht = v3(Math.sin(w) * Math.sin(kipp), Math.cos(kipp), Math.cos(w) * Math.sin(kipp)), dr = zuf() * 6.28, D = dauer * zw(0.7, 1.25), F = flug * (0.6 + 0.6 * u), v = p.clone().sub(a);
      this.gest.feder.neu({ p: a, g: G, warte: warte + zw(0, 0.05), leben: F + D, leucht: 1.5, d: [0.14, zw(-0.5, 0.5), zw(-0.4, 0.4), 0], tu: (s, dt) => {
        const k = klemm(s.t / F, 0, 1), f = klemm((s.t - F) / D, 0, 1);
        if (k < 1) { s.p.copy(a).addScaledVector(v, k); s.p.y += Math.sin(k * 3.14) * 0.5 * h; this._achse(s.q, _a.copy(v).multiplyScalar(-1).setY(-v.y + 0.6 * h), dr); }
        else { if (!s.da) { s.da = true; s.p.copy(p); s.p.y -= 0.05 * G; this._achse(s.q, steht, dr); s.b0 = s.d[1]; } s.d[1] = s.b0 + 0.22 * Math.sin((s.t - F) * 34) * Math.exp(-(s.t - F) * 7); s.d[0] = 0.14 + 0.92 * Math.pow(f, 1.3); }
        if (dt > 0 && s.da) for (let i = this.anzahl(s, 'zf', 7, dt); i > 0; i--) this.funken.setzen({ p: s.p.clone().addScaledVector(steht, G * (1.05 - s.d[0])), v: v3(zw(-0.2, 0.2), zw(0.3, 1.1), zw(-0.2, 0.2)), leben: zw(0.4, 0.9), farbe: this.funkeFarbe(0.6), breite: zw(0.007, 0.012), schwer: -0.04, luft: 1 });
      } });
    }
  },
  // Federn trudeln aus der Luft herab und verglühen. h: Fallhöhe steht in p
  _federnFallen(p, n, { weit = 1.2, h = 0.4, leben = 1.8, warte = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const w = zuf() * 6.28, a = p.clone().add(v3(Math.sin(w) * weit * zuf(), zw(-0.3, 0.3), Math.cos(w) * weit * zuf())), ph = zuf() * 6.28, L = leben * zw(0.75, 1.2), dr = zuf() * 6.28, sinkt = zw(0.7, 1.2);
      this.gest.feder.neu({ p: a, g: h * zw(0.6, 1.1), warte: warte + zw(0, 0.35), leben: L, leucht: 1.3, d: [0.2, zw(0.3, 0.9), 0, 0], tu: s => { const t = s.t, k = t / L; s.p.set(a.x + Math.sin(t * 3.1 + ph) * 0.24, a.y - sinkt * t, a.z + Math.cos(t * 2.6 + ph) * 0.24); this._achse(s.q, _a.set(Math.cos(t * 3.1 + ph), 0.45, -Math.sin(t * 2.6 + ph)), dr + t * 1.5); s.d[2] = Math.sin(t * 6 + ph) * 0.4; s.d[0] = 0.2 + 0.88 * k * k; } });
    }
  },
  // Ein großer Rabe bricht aus dem Feuer bei b, schlägt einmal mit den Schwingen und verbrennt. S: halbe Spannweite, hoch: m
  _rabeAuf(b, S, { hoch = 1.8, warte = 0, leben = 1.35 } = {}) {
    const zu = v3(0, 0, 1); if (this.kam) zu.set(b.x - this.kam.position.x, 0, b.z - this.kam.position.z).normalize();
    this._rabeSteigt(b.clone().addScaledVector(zu, -0.25 * S), S, { hub: hoch, leben, warte, zu });
    this._federnFallen(b.clone().setY(b.y + hoch), Math.round(3 + 3 * S), { weit: S, h: 0.3 + 0.14 * S, warte: warte + 0.45 * leben });
  },
  // Flug dazu: jeder Schlag hebt ihn ein Stück, dazwischen sackt er, der Leib wippt gegen die Schwingen. Im letzten Drittel dreht er seitlich ab,
  // schlägt schneller und fliegt davon, während er von den Spitzen her verbrennt. zu: Richtung von der Kamera weg, tempo: Schläge (rad/s), an: s bis er ganz da ist
  _rabeSteigt(b, S, { hub = 1.8, leben = 1.35, warte = 0, zu, tempo = 11 / Math.sqrt(Math.max(0.6, S)), funken = 34, an = 0.3 } = {}) {
    const bl = this._blick(), x = this.kam ? (b.z - this.kam.position.z) * bl.x - (b.x - this.kam.position.x) * bl.z : 0;   // rechts der Bildmitte nach rechts weg, links nach links
    const seite = Math.abs(x) > 0.3 ? -Math.sign(x) : zuf() < 0.5 ? -1 : 1, weg = v3(zu.z * seite, 0, -zu.x * seite).addScaledVector(zu, 0.55).normalize(), nase = v3(), ab0 = 0.5 * leben;
    this.gest.rabe.neu({ p: b, g: S * 0.3, leben, warte, leucht: 1.6, d: [0.1, 0, 0, 0], tu: (s, dt) => {
      const u = aus(s.t / (an * 1.35)), f = klemm(s.t / leben, 0, 1), los = klemm((s.t - ab0) / (leben - ab0), 0, 1), dreh = glatt(los * 1.7), w = Math.max(0, s.t - an * 0.55) * tempo * (1 + 0.25 * los), da = glatt((s.t - an * 0.55) / 0.22);
      const schlag = Math.cos(w), hebt = Math.sin(w - 0.35) * da;   // Schwingen oben bei cos = 1, der Abschlag trägt
      s.p.copy(b).addScaledVector(weg, S * (0.35 * dreh + 3.4 * los * los)); s.p.y = b.y + 0.2 + hub * (0.72 * u + 0.28 * glatt(f * 1.6)) + 0.13 * S * hebt * (1 - 0.4 * dreh) + S * 1.1 * los * los;
      nase.copy(zu).multiplyScalar(-0.42 * (1 - dreh)).addScaledVector(weg, 1.05 * dreh); nase.y = 1 - 0.55 * dreh - 0.14 * schlag * da; this._nachVorn(s.q, nase, seite * -0.55 * Math.sin(dreh * 3.14) + 0.05 * Math.sin(s.t * 3));
      s.g.setScalar(S * (0.3 + 0.7 * u)); s.d[0] = 0.12 + 0.98 * Math.pow(klemm((f - 0.34) / 0.66, 0, 1), 1.35); const am = 0.72 - 0.12 * dreh;
      s.d[1] = mische(-0.75 + 1.5 * glatt(s.t / (an * 0.8)), 0.12 + am * schlag, da); s.d[2] = mische(-0.5, am * 0.8 * Math.cos(w - 1), da); s.d[3] = mische(0.3 * (1 - u), 0.16 * Math.max(0, Math.sin(w - 3.4)) + 0.12 * dreh, da); s.leucht = 1.75 - 0.6 * f;
      if (dt > 0 && funken) for (let i = this.anzahl(s, 'zf', funken * S, dt); i > 0; i--) this.funken.setzen({ p: s.p.clone().add(v3(zw(-1, 1) * S * 0.8, zw(-0.2, 0.3) * S, zw(-0.2, 0.2) * S)), v: v3(zw(-0.4, 0.4), zw(-0.8, 0.6), zw(-0.4, 0.4)), leben: zw(0.4, 1), farbe: this.funkeFarbe(0.6), breite: zw(0.009, 0.018), schwer: 0.1, luft: 1 });
    } });
  },
  // Hand: ein Rabe aus Glut sitzt in der Luft über der Hand, wächst beim Laden, kleine Raben kreisen heran und verglühen in ihm. Held-Zeit
  _rabenHand(p, { folgen = null, radius = 0.45, wachsen = 1.2, dauer = 60, klein = false } = {}) {
    const E = this.element, h = { weg: false, u: 0 }, q = p.clone(), S1 = (klein ? 0.15 : 0.36) * this._ms(0.45) * this._schlicht(0.85), L = this.licht(E.licht, 3.5), v = v3(); let ende = -1, voll = -1, boden = null, naechster = 0.05;
    if (klein) this.ton('feuer', { dauer: Math.min(dauer, 2), gain: 0.05, knister: 0.05 }, q); else this.ton('glimmen', { dauer: wachsen, gain: 0.1 }, q);
    const R = this.gest.rabe.neu({ p: q, g: 0.02, held: true, leben: 90, leucht: 1.2, d: [0.8, 0, 0, 0] });
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen()); if (ende < 0 && (h.weg || e.t > dauer)) ende = e.t;
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.06, 0, 1), u = klemm(e.t / wachsen, 0, 1), S = S1 * (0.3 + 0.7 * glatt(u)) * zu;
      if (R) { const w = e.t * (klein ? 17 : 9 + 5 * u), am = klein ? 0.6 : 0.5 + 0.15 * u; this._ueberHand(q, R.p, klein ? 0.1 : 0.26); v.copy(this._blick()); v.y = v.y * 0.4 + 0.45; this._nachVorn(R.q, v, 0.08 * Math.sin(e.t * 3.3)); R.p.y += 0.03 * Math.sin(w - 1.2) * u; R.g.setScalar(Math.max(0.001, S));
        R.d[0] = 0.85 - 0.68 * glatt(u * 1.6) + (voll >= 0 ? 0.05 * Math.sin((e.t - voll) * 9) : 0); R.d[1] = 0.15 + Math.sin(w) * am; R.d[2] = Math.sin(w - 1.1) * am * 0.7; R.d[3] = 0.12; R.leucht = 1 + 0.7 * u; }
      if (u >= 1 && voll < 0 && !klein) { voll = e.t; if (boden && !this.gefroren) { this.flecken.setzen({ p: boden, ring: 1, innen: 0.86, radius: t => 0.25 + 1.3 * aus(t / 0.32), dauer: 0.45, glut: 1.5, glutDauer: 0.3, deck: 0.35, farbe: E.fleckRing, wachsen: 0.01 }); this.funkenRegen(boden.clone().setY(boden.y + 0.05), 26, { r0: 0.4, richtung: OBEN, buendel: 0.7, v0: 0.8, v1: 3, l0: 0.5, l1: 1.2, schwer: -0.05, luft: 1.4, breite: 0.016 }); } }
      L.setzen(q, (0.5 + 2.1 * u) * zu * this.nachtF()); this.hitze(0, q, S * 1.2, 0.5 * u * zu);
      if (ende < 0 && dt > 0) {
        for (let i = this.anzahl(e, 'f', klein ? 26 : 34 + 30 * u, dt); i > 0; i--) this.funkenH.setzen({ p: q.clone().add(v3(zw(-1, 1) * S, zw(0, 0.2), zw(-0.6, 0.6) * S)), v: v3(zw(-0.4, 0.4), zw(-0.6, 0.9), zw(-0.4, 0.4)), leben: zw(0.25, 0.6), farbe: this.funkeFarbe(0.5), breite: zw(0.007, 0.012), schwer: 0.1, luft: 1.2 });
        if (!klein && !this.gefroren) { boden ??= this._bodenPunkt(q);
          // die Kleinen steigen aus dem Boden auf und stürzen in ihn hinein
          if (u < 1 && (naechster -= dt) <= 0) { naechster = wachsen / this._mz(5, 7); const w0 = zuf() * 6.28, R0 = zw(0.8, 1.2), dir = zuf() < 0.7 ? 1 : -1, y0 = (boden ?? q).y, T = zw(0.55, 0.75); this._rabe({ held: true, leben: T, spann: zw(0.09, 0.14) * this._ms(0.4), schweif: 9, brand: t => 0.95 * (1 - glatt(t / 0.2)) + 0.12 + 0.85 * glatt((t - T * 0.75) / (T * 0.25)), bahn: (t, x) => { const k = t / T, w = w0 + dir * k * 5.4, r = R0 * (1 - k * k) + 0.04; return x.set(q.x + Math.sin(w) * r, y0 + 0.1 + (q.y + 0.12 - y0 - 0.1) * glatt(k * 1.15), q.z + Math.cos(w) * r); } }); }
        }
      }
      if (zu <= 0) { if (R) R.weg = true; L.aus(); this.hitze(0, q, 0, 0); h.u = 1; return false; }
    });
    return h;
  },
  // Flug: der Rabe jagt los, zwei Schläge, dann legt er die Schwingen an. Glut und Federn bleiben zurück. Endet mit h.weg
  _rabenFlug(p, { folgen = null, radius = 0.3, klein = false } = {}) {
    const E = this.element, h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), zur = v3(0, 0, -1), S = klemm(0.2 + radius * 0.6, 0.3, 0.44), G = (klein ? 0.24 : S * 1.35) * this._ms(0.5) * this._schlicht(0.85), fl = this.nimm('kugel'), L = this.licht(E.licht, 5), blick = v3(); let los = false;
    fl.U.tempo.value = 2.4; fl.U.kraft.value = 0.8; fl.U.rauch.value = 1.7;
    const R = this.gest.rabe.neu({ p: q, g: G, leben: 12, leucht: 1.5, d: [0.14, 0, 0, 0] });
    if (klein && !toeneDatei.spiele('feuer_wurf', { p: q, pegel: 0.65 })) { this.ton('wusch', { schwer: 0.25, dauer: 0.2 }, q); this.ton('feuer', { dauer: 0.35, gain: 0.06, knister: 0.05 }, q); }
    this.lauf((e, dt) => {
      if (h.weg || e.t > 9) { if (R) R.weg = true; this.gib(fl); L.aus(); this.hitze(0, q, 0, 0); h.u = 1; return false; }
      alt.copy(q); if (folgen) q.copy(folgen()); const weg = q.distanceTo(alt); if (weg > 1e-3) zur.copy(alt).sub(q).normalize();
      if (!los && weg > 1e-3) { los = true; if (!klein) { this.funkenRegen(p, 22, { richtung: zur.clone().negate(), buendel: 0.75, v0: 4, v1: 11, l0: 0.15, l1: 0.45, schwer: 0.25, luft: 2.5, breite: 0.018 }); this._federnFallen(p, 2, { weit: 0.3, h: 0.2 }); } }
      if (R) { const w = e.t * 21, an = glatt((e.t - 0.22) / 0.2), auf = 0.5 + 0.5 * Math.sin(e.t * 7); R.p.copy(q); this._nachVorn(R.q, blick.copy(zur).negate(), klein ? 0 : 0.5 * Math.sin(e.t * 4.2) * an); R.d[1] = 0.1 + Math.sin(w) * 0.75 * (1 - 0.8 * an); R.d[2] = Math.sin(w - 1.1) * 0.6 * (1 - 0.7 * an); R.d[3] = (0.55 + 0.35 * auf) * an; R.leucht = 1.5 + 0.2 * Math.sin(e.t * 31); }
      const r = G * (klein ? 0.2 : 0.17); fl.gruppe.position.copy(q).addScaledVector(zur, G * 0.35); fl.gruppe.lookAt(blick.copy(fl.gruppe.position).sub(zur)); fl.form({ radius: r, schweif: Math.min(1.5, 0.2 + e.t * 9) });
      this.hitze(0, q, 0.6, 0.6); L.setzen(q, 3.6 * this.nachtF());
      if (dt <= 0 || this.gefroren) return;
      for (let i = this.anzahl(e, 'f', klein ? 60 : 130, dt); i > 0; i--) this.funken.setzen({ p: alt.clone().lerp(q, zuf()).addScaledVector(zur, G * 0.3).add(v3(zw(-1, 1) * G * 0.6, zw(-0.1, 0.1), zw(-1, 1) * G * 0.6)), v: zur.clone().multiplyScalar(zw(0.5, 3)).add(v3(zw(-0.7, 0.7), zw(-0.3, 0.8), zw(-0.7, 0.7))), leben: zw(0.3, 0.9), farbe: this.funkeFarbe(0.55), breite: zw(0.008, 0.018), schwer: 0.2, luft: 2 });
      if (!klein) { const m = Math.min(4, Math.round(weg / 0.5)); for (let i = 0; i < m; i++) this.ballen.setzen({ p: alt.clone().lerp(q, (i + zuf()) / m).addScaledVector(zur, G * 0.6), v: v3(zw(-0.6, 0.6), zw(0.05, 0.6), zw(-0.6, 0.6)), leben: zw(0.7, 1.2), groesse: [0.1, zw(0.3, 0.45)], deck: 0.3, farbe: E.rauchT, glut: 0.7, glutAb: 5, auftrieb: 0.3, luft: 2.4, ein: 0.06 }); if (zuf() < 5 * dt) this._federnFallen(q, 1, { weit: 0.2, h: 0.22 }); }
    });
    return h;
  },
  // Glutring: der Schwarm bricht um den Helden aus und schraubt sich in dauer s bis r m nach außen, dabei legt er sich in die Kurve
  _rabenRing(m, r, dauer) {
    const n = this._mz(9, 11), S = 0.3 * this._schlicht(0.85) * this._ms(0.45), w0 = zuf() * 6.28;
    for (let i = 0; i < n; i++) {
      const ph = w0 + i / n * 6.283, dir = i % 4 === 3 ? -1 : 1, hoch = zw(0.35, 1.3), T = dauer + zw(0.35, 0.7), wx = zw(2.2, 3.4);
      this._rabe({ leben: T, spann: S * zw(0.75, 1.25), schweif: 16, glut: 1.5, gleiten: t => 0.3 * glatt(t / 0.2), brand: t => 0.14 + 0.92 * glatt((t - dauer) / (T - dauer)), bahn: (t, x) => { const u = Math.min(1, t / dauer), R = 0.55 + (r * 0.96 - 0.55) * aus(u) + 1.2 * Math.max(0, t - dauer), w = ph + dir * wx * aus(u * 0.8) + dir * 0.9 * Math.max(0, t - dauer); return x.set(m.x + Math.sin(w) * R, m.y + 0.5 + hoch * Math.sin(u * 2.4) + 1.8 * Math.max(0, t - dauer), m.z + Math.cos(w) * R); } });
    }
    this._federnStecken(m, this._mz(8, 8), { r0: r * 0.5, r1: r * 0.95, h: 0.65 * this._ms(0.4), dauer: 1.5, warte: 0.04, flug: dauer * 0.55, offen: true });
  },
  // Kette: ein Rabe schießt von a nach b (flug s), Glut zeichnet die Bahn
  _rabenSprung(a, b, st = 1, flug = 0.1) {
    const d = b.clone().sub(a), l = d.length(), quer = v3(-d.z, 0, d.x).normalize(), seite = zw(-0.5, 0.5) * Math.min(1, l / 5), S = 0.36 * st * this._ms(0.5) * this._schlicht(0.8);
    this._rabe({ leben: flug + 0.1, spann: S, schweif: 0, glut: 1.6, gleiten: () => 0.7, brand: t => 0.12 + 0.9 * glatt((t - flug) / 0.1), bahn: (t, x) => { const u = klemm(t / flug, 0, 1); return x.copy(a).addScaledVector(d, u + 0.0001 * t).addScaledVector(quer, Math.sin(u * 3.14) * seite); } });
    const n = Math.round(klemm(l * 9, 14, 70)); for (let i = 0; i < n; i++) { const u = (i + zuf()) / n, p = a.clone().addScaledVector(d, u).addScaledVector(quer, Math.sin(u * 3.14) * seite); this.funken.setzen({ p: p.add(v3(zw(-0.09, 0.09), zw(-0.09, 0.09), zw(-0.09, 0.09))), v: d.clone().multiplyScalar(zw(0.1, 0.5) / l).add(v3(zw(-0.5, 0.5), zw(-0.2, 0.9), zw(-0.5, 0.5))), leben: zw(0.25, 0.8), farbe: this.funkeFarbe(0.6), breite: zw(0.01, 0.022) * st, schwer: 0.12, luft: 1.8, warte: flug * u }); }
  },
  // Rabe kreist dauer s um folgen() und verbrennt
  _rabenKreis(folgen, dauer = 1.6, { spann = 0.17, r = 0.55, ph = 0, hoch = 0.35 } = {}) {
    const m = folgen().clone(); return this._rabe({ leben: dauer, spann, schweif: 12, bahn: (t, x) => { m.copy(folgen()); const w = ph + t * 6.2, k = 0.4 + 0.6 * glatt(t / 0.25) + 0.5 * glatt((t - dauer + 0.4) / 0.4); return x.set(m.x + Math.sin(w) * r * k, m.y + hoch + 0.14 * Math.sin(t * 5 + ph) + 0.7 * glatt((t - dauer + 0.5) / 0.5), m.z + Math.cos(w) * r * k); } });
  },
  // Schwarm als Strahl: Raben schießen dauer s lang von a nach b ({ folgen } oder Punkt). st: Größe
  _rabenStrom(a, b, dauer, st = 1) {
    const P = x => (x?.folgen ? x.folgen() : x).clone(), A = P(a), B = P(b); let n = 0;
    this.lauf((e, dt) => {
      A.copy(P(a)); B.copy(P(b)); if (e.t > dauer) return false;
      for (let i = this.anzahl(e, 'rn', (15 + 15 * this.macht), dt); i > 0; i--) {
        const w0 = (n++) * 2.4, weit = zw(0.12, 0.42) * st, T = Math.max(0.16, A.distanceTo(B) / zw(20, 26)), a0 = A.clone(), dir = v3(), q1 = v3(), q2 = v3();
        this._rabe({ leben: T + 0.22, spann: zw(0.13, 0.24) * st, schweif: 5, glut: 1.4, gleiten: t => 0.35 + 0.3 * Math.sin(t * 9 + w0), brand: t => 0.14 + 0.9 * glatt((t - T) / 0.22), bahn: (t, x) => { const u = Math.min(1, t / T), nach = Math.max(0, t - T); dir.copy(B).sub(a0).normalize(); q1.set(dir.z, 0, -dir.x).normalize(); q2.crossVectors(dir, q1); const w = w0 + t * 8, r = weit * Math.sin(Math.min(1, u * 1.1) * 2.6); x.copy(a0).lerp(B, u).addScaledVector(q1, Math.cos(w) * r + Math.sin(w0) * nach * 6).addScaledVector(q2, Math.sin(w) * r); x.y += nach * (4 + 2 * Math.cos(w0)); return x; } });
      }
    }, true);
  },

  // ========== Dunkle Blitze ==========
  // Scherben stechen von p nach allen Seiten (oben: nur über der Waagerechten), stehen steht s und zerspringen. R: Länge (m)
  _glasstern(p, R, { n = 7, steht = 0.22, dick = 0.1, oben = false, held = false, wild = 1 } = {}) {
    const L = [], dr = zuf() * 6.28;
    for (let i = 0; i < n; i++) { const y = oben ? 0.1 + 0.8 * (i + 0.5) / n : 1 - 2 * (i + 0.5) / n, k = Math.sqrt(1 - y * y), w = dr + i * 2.39996, d = v3(Math.cos(w) * k, y, Math.sin(w) * k), s = this._scherbe(p.clone().addScaledVector(d, R * 0.08), p.clone().addScaledVector(d, R * zw(0.65, 1.1)), dick * R * zw(0.9, 1.3), { held, lage: i, leucht: 1.1, ein: 0.05 }); if (s) { s.dir = d; L.push(s); } }
    this[held ? 'bei' : '_weltBei'](steht, () => { for (const s of L) this._springen(s, s.dir.clone().multiplyScalar(zw(2, 5) * wild).add(v3(zw(-0.8, 0.8), zw(0, 1.5), zw(-0.8, 0.8))), { leben: zw(0.6, 1.1) }); });
    return L;
  },
  // Kristall an ort(), zeigt nach dir(): ein langer Speer, darum kürzere Spitzen. stand(): 0..1 gewachsen, flug(): 0..1. Held-Zeit. Gibt { weg, platzen } zurück
  _kristall(ort, dir, stand, { g = 0.5, n = 6, flug = () => 0, welt = false } = {}) {
    const H = { weg: false, L: [], hell: 0 }, w0 = zuf() * 6.28, Q = new T.Quaternion(), r = v3(), d = v3();
    for (let i = 0; i <= n; i++) {
      const haupt = i === 0, w = w0 + i * 2.39996, kipp = haupt ? 0 : zw(0.5, 1.25), l = haupt ? 1 : zw(0.4, 0.62), ab = haupt ? 0 : (i - 1) / n;
      const s = this.gest.glas.neu({ p: ort(), g: 0.001, held: !welt, leben: 90, form: i % 3, leucht: 1, d: [i, 0, 0, 0], tu: s => {
        if (H.weg) return false; const k = klemm((stand() - ab * 0.7) / 0.3, 0, 1), f = flug(), kk = kipp * (1 - 0.45 * f) + (haupt ? 0 : 1.1 * f), dreh = w + H.dreh; if (k <= 0) { s.g.setScalar(0.001); return; }
        Q.setFromUnitVectors(OBEN, d.copy(dir()).normalize()); r.set(Math.sin(kk) * Math.sin(dreh), Math.cos(kk), Math.sin(kk) * Math.cos(dreh)); if (!haupt && f > 0) r.y = r.y * (1 - 2 * f) + 0; r.normalize().applyQuaternion(Q);
        const L = g * l * ueber(k) * (haupt ? 1 + 0.5 * f : 1); s.g.set(g * 0.17 * (haupt ? 1.15 : 0.7), L, g * 0.17 * (haupt ? 1.15 : 0.7)); this._achse(s.q, r, w); s.p.copy(ort()).addScaledVector(r, L * (haupt ? 0.12 : 0.42)); s.leucht = 0.75 + 0.35 * stand() + H.hell; s.dir = r.clone();
      } });
      if (s) H.L.push(s);
    }
    H.dreh = 0; H.platzen = v => { H.weg = true; for (const s of H.L) if (s.dir) { s.tu = null; this._springen(s, s.dir.clone().multiplyScalar(v * zw(0.6, 1.2)).add(v3(zw(-1, 1), zw(0, 2), zw(-1, 1))), { leben: zw(0.7, 1.2) }); } }; return H;
  },
  // Glasspur: hinter ort() bleibt alle abstand m ein Stück Blitz aus Glas stehen und zerspringt steht s später
  _glasspur(alt, neu, dick, steht = 0.32) { const s = this._scherbe(alt.clone().add(v3(zw(-0.07, 0.07), zw(-0.07, 0.07), zw(-0.07, 0.07))), neu.clone().add(v3(zw(-0.07, 0.07), zw(-0.07, 0.07), zw(-0.07, 0.07))), dick, { leucht: 0.55, ein: 0.04, lage: zuf() * 9 }); if (s) this._weltBei(steht, () => this._springen(s, v3(zw(-1, 1), zw(-0.4, 0.8), zw(-1, 1)), { leben: 0.8 })); },

  // ========== Pesthauch ==========
  // Knospe an ort(), Spitze nach dir(). H.offen 0..1 öffnet, H.g Größe 0..1, H.weg. L: Länge der Blätter (m)
  _knospe(ort, dir, L, { held = true, n = 7, innen = 4 } = {}) {
    const H = { offen: 0, ist: 0, g: 0, weg: false, dreh: 0, glut: 0.7 }, Q = new T.Quaternion(), d = v3();
    [[n, 1, 0.09], [innen, 0.72, 0.05]].forEach(([m, l, r0], k) => { for (let i = 0; i < m; i++) { const w = (i + 0.5 * k) / m * 6.283; this.gest.blatt.neu({ p: ort(), g: 0.001, held, leben: 90, leucht: 1, d: [0, 0, 0.5, w], tu: s => { if (H.weg) return false; const g = Math.max(0.001, L * l * H.g); Q.setFromUnitVectors(OBEN, d.copy(dir()).normalize()); s.q.copy(Q).multiply(_q.setFromAxisAngle(OBEN, w + H.dreh)); s.p.copy(ort()).add(_a.set(Math.sin(w + H.dreh) * r0 * g, -0.45 * g / l, Math.cos(w + H.dreh) * r0 * g).applyQuaternion(Q)); s.g.set(g * 1.25, g, g); s.d[0] = H.ist * (k ? 0.75 : 1); s.d[2] = H.glut * (k ? 1.4 : 1); } }); } });
    this.lauf((e, dt) => { if (H.weg) return false; H.ist += (H.offen - H.ist) * Math.min(1, dt * 9); }, !held);
    return H;
  },
  // Laden: die Knospe reift über der Hand, Sporen ziehen in sie hinein, voll geladen atmet sie. Held-Zeit
  _knospenHand(p, { folgen = null, radius = 0.45, wachsen = 1.2, dauer = 60 } = {}) {
    const E = this.element, h = { weg: false, u: 0 }, q = p.clone(), m = v3(), L1 = 0.3 * this._ms(0.4) * this._schlicht(0.85), L = this.licht(E.licht, 3.2), H = this._knospe(() => this._ueberHand(q, m), () => _b.copy(this._blick()).multiplyScalar(0.5).setY(1), L1, { n: 7 }), k = this.nimm('marke'); k.U.kraft.value = 0.55; k.form({ radius: 0.01, schweif: 0 });
    const S = this._ab(4) ? this._schwarm({ folgen: () => q, r: 0.9, n: 0.1, tempo: 1.4, hoehe: 0.8, ein: 0.15, ab: 0.2, welt: false }) : null; this.ton('brodeln', { dauer: wachsen, gain: 0.08 }, q); let ende = -1;
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen()); if (ende < 0 && (h.weg || e.t > dauer)) { ende = e.t; if (S) S.weg = true; }
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.06, 0, 1), u = klemm(e.t / wachsen, 0, 1), atmen = u >= 1 ? 0.16 * Math.sin(e.t * 7) : 0;
      H.g = (0.15 + 0.85 * glatt(u)) * zu; H.offen = 0.1 + 0.42 * glatt((u - 0.45) / 0.55) + atmen; H.dreh = e.t * 0.7; H.glut = 0.4 + 0.9 * u; if (S) S.n = 0.1 + 0.5 * u * this.macht;
      k.gruppe.position.copy(this._ueberHand(q, m)); k.form({ radius: Math.max(0.001, 0.055 * H.g * (1 + 0.1 * Math.sin(e.t * 11))), schweif: 0 }); L.setzen(q, (0.4 + 1.7 * u) * zu * this.nachtF());
      if (ende < 0 && dt > 0) { for (let i = this.anzahl(e, 'sp', 18 + 34 * u, dt); i > 0; i--) { const w = zuf() * 6.28, R = zw(0.4, 0.95); this.funkenH.setzen({ p: v3(q.x + Math.sin(w) * R, q.y + zw(-0.7, 0.5), q.z + Math.cos(w) * R), v: v3(Math.cos(w) * 0.7, zw(0, 0.6), -Math.sin(w) * 0.7), ziel: m.clone(), sog: 8, leben: zw(0.6, 0.9), farbe: E.funken, breite: zw(0.006, 0.012), schwer: 0, luft: 0.6 }); } if (u >= 1 && zuf() < 3 * dt) this._gas(m.clone(), { b: this.ballenH, v: v3(zw(-0.2, 0.2), zw(0.3, 0.6), zw(-0.2, 0.2)), leben: 0.8, groesse: [0.05, 0.22], deck: 0.4, glut: 0.8, auftrieb: 0.05, ein: 0.1 }); }
      if (zu <= 0) { H.weg = true; this.gib(k); L.aus(); h.u = 1; return false; }
    });
    return h;
  },
  // Flug: geschlossene Knospe, Spitze voran, sie dreht sich und verliert Sporen
  _knospenFlug(p, { folgen = null, radius = 0.3 } = {}) {
    const E = this.element, h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), dir = v3(0, 0, 1), L = this.licht(E.licht, 4.5), H = this._knospe(() => q, () => dir, 0.42 * this._ms(0.4) * this._schlicht(0.85), { held: false }); H.g = 1; H.glut = 1.3; H.offen = -0.1;
    const S = this._ab(8) ? this._schwarm({ folgen: () => q, r: 0.45, n: 0.7, tempo: 2.2, ein: 0.04, ab: 0.6 }) : null; if (!this.datei('gift_wurf', { p: q })) this.ton('wusch', { schwer: 0.6, dauer: 0.35 }, q);
    this.lauf((e, dt) => {
      if (h.weg || e.t > 6) { H.weg = true; if (S) S.weg = true; L.aus(); h.u = 1; return false; }
      alt.copy(q); if (folgen) q.copy(folgen()); const weg = q.distanceTo(alt); if (weg > 1e-3) dir.copy(q).sub(alt).normalize(); H.dreh = e.t * 9; L.setzen(q, 3.6 * this.nachtF()); if (dt <= 0 || this.gefroren) return;
      for (let i = this.anzahl(e, 'sp', 90, dt); i > 0; i--) this.funken.setzen({ p: alt.clone().lerp(q, zuf()).add(v3(zw(-0.1, 0.1), zw(-0.1, 0.1), zw(-0.1, 0.1))), v: v3(zw(-0.5, 0.5), zw(-0.2, 0.5), zw(-0.5, 0.5)), leben: zw(0.6, 1.4), farbe: E.funken, breite: zw(0.007, 0.015), schwer: 0.1, luft: 2 });
      const m = Math.min(5, Math.max(1, Math.round(weg / 0.34))); for (let i = 0; i < m; i++) if (zuf() < 0.7) this._gas(alt.clone().lerp(q, (i + zuf()) / m), { v: v3(zw(-0.1, 0.1), zw(0, 0.1), zw(-0.1, 0.1)), leben: zw(0.7, 1.2), groesse: [0.1, zw(0.35, 0.5)], deck: 0.42, glut: 0.6, auftrieb: 0.02, ein: 0.06 });
    });
    return h;
  },
  // Pilz an ort(), überschlägt sich. Griff: weg = true
  _pilzFlug(ort, h) { const k = this.gest.pilz.neu({ p: ort(), g: h, leben: 90, form: Math.floor(zuf() * 3), leucht: 1.2, d: [0, 0.35, 0, 0], tu: s => { s.q.setFromAxisAngle(_a.set(0.8, 0.25, 0.55).normalize(), s.t * 13); s.p.copy(ort()).sub(_b.set(0, 0.5 * h, 0).applyQuaternion(s.q)); s.d[1] = 0.35 + 0.25 * Math.sin(s.t * 17); } }); return k ?? {}; },
  // Kranz aus n Pilzen um b (ring m), jeder schießt auf und platzt nach steht s
  _pilzkranz(b, n, ring, h, { warte = 0, steht = 0.9, reihe = 0.03, platzt = true, offen = false } = {}) { const L = []; this._rund(b, n, ring, (p, i) => L.push(this._pilz(p, h * zw(0.7, 1.25), { warte: warte + reihe * i, steht: steht + 0.07 * (i % 5), platzt })), offen); return L; },
  // Aasblume am Boden: bricht auf, öffnet sich, schnappt zu und welkt. L: Blattlänge (m)
  _aasblume(b, L, { warte = 0, offen = 0.42, kraenze = 2 } = {}) { L *= this._nah(b); const H = this._bluete(b, L, { warte, kraenze, wachsen: 0.22, tempo: 14 }); H.offen = 1; H.glut = 1.3; this._weltBei(warte + offen, () => { H.zu = true; H.glut = 1.8; }); this._weltBei(warte + offen + 0.2, () => { H.welken = 0.8; }); return H; },
  // Myzel: vom Boden unter a zum Boden unter b schießen nacheinander Pilze auf. dauer: s bis b
  _myzel(a, b, dauer, h = 0.4) {
    const A = this._aufBoden(a.x, a.y - 1, a.z), B = this._aufBoden(b.x, b.y - 1, b.z), l = Math.hypot(B.x - A.x, B.z - A.z), n = Math.min(9, Math.floor(l / 0.85)); if (Math.abs(a.y - A.y) > 3) return;
    for (let i = 1; i < n; i++) { const u = i / n, p = v3(A.x + (B.x - A.x) * u + zw(-0.25, 0.25), A.y + (B.y - A.y) * u, A.z + (B.z - A.z) * u + zw(-0.25, 0.25)); this._pilz(p, h * zw(0.6, 1.2), { warte: dauer * u, steht: 0.7 + 0.1 * u }); if (i % 3 === 1) this._weltBei(dauer * u, () => this.figuren.setzen({ p: this._aufBoden(p.x, p.y, p.z), radius: 0.9, dauer: 3.5, glut: 0.2, glutDauer: 2 })); }
  },

  // ========== Schwarzwasser und Blut: Säulen ==========
  // Drei schwere Kugeln schießen bei b übereinander h m hoch, hängen haengt s in der Luft und stürzen. Nie als glatte Säule, das wirkte wie ein Fangarm. r: Dicke (1 = kräftig je Meter)
  _saeule(b, h, r = 0.5, { warte = 0, haengt = 0.26, auf = 0.16, spritz = true } = {}) {
    const B = this._aufBoden(b.x, b.y, b.z), nah = Math.min(this._nah(b), this._platz(B, h * 1.15)); h *= nah; r *= nah; const E = this.element, blut = E.blut ? 1 : 0, UN = 0.6 * h, heim = blut && this._blutZiel, TF = heim ? 0.42 : Math.sqrt(2 * UN / 24), ort = heim ? v3() : null;   // Blut fällt nicht zurück, es fliegt heim zum Helden
    if (spritz) { const los = () => { this._krone(B, r * 0.5, 0.3 * h, { n: 12, dauer: 0.4, blatt: false }); if (blut) this._pfuetze(B, r * 1.6, 8); }; if (warte) this._weltBei(warte, los); else los(); }
    this.gest.saeule.neu({ p: B, g: 0.001, warte, leben: auf + haengt + TF + 0.24, leucht: 1, d: [0, 0, zuf() * 6, blut], tu: (s, dt) => {
      const t = s.t, k = aus(t / auf), z = 0.74 + 0.26 * glatt((t - auf * 0.5) / (0.1 + haengt * 0.4)), f = Math.max(0, t - auf - haengt), da = f >= TF, q = klemm((f - TF) / 0.2, 0, 1); s.d[0] = z; s.g.set(r * (1 + 0.5 * q), h * k * (1 + 0.05 * Math.sin(t * 19) * z), r * (1 + 0.5 * q)); if (heim) { const u = klemm(f / TF, 0, 1), k2 = 1 - 0.85 * u * u; s.g.multiplyScalar(k2); s.p.copy(B).lerp(ort.copy(heim()), u * u); s.p.y += (0.08 * h * z - 0.04) * (1 - u) - 0.5 * h * k2 * u; } else s.p.y = B.y - 0.04 + 0.08 * h * z - Math.min(UN + 0.1, 12 * f * f); s.d[1] = 1.05 * q;
      if (dt > 0) for (let i = this.anzahl(s, 'tr', 70, dt); i > 0; i--) { const w = zuf() * 6.28; this.tropfen.setzen({ p: v3(B.x + Math.sin(w) * r * 0.4, s.p.y + h * zw(0.3, 1), B.z + Math.cos(w) * r * 0.4), v: v3(Math.sin(w) * zw(0.2, 1.4), t < auf ? zw(2, 6) : zw(-1, 1.5), Math.cos(w) * zw(0.2, 1.4)), leben: zw(0.5, 1), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.25 ? zw(0.02, 0.04) : zw(0.008, 0.014), schwer: 1.5, luft: 0.4, streck: 0.05, boden: B.y }); }
      if (da && !s.auf) { s.auf = true; if (spritz && !heim) { this._krone(B, r * 0.8, 0.34 * h, { n: 30, dauer: 0.55, blatt: false }); this.wasser.schlaege.setzen({ p: B.clone().setY(B.y + 0.25), groesse: 0.8 + r, dauer: 0.45, fall: 2, ab: 0.04 }); } }
    } });
  },
  // Ein Wal springt bei c aus dem Boden, dreht sich in der Luft und taucht wieder ein. g: Größe, h: Scheitel, weit: halbe Sprungweite, quer: Sprungrichtung
  _walSprung(c, { g = 1, h = 2, weit = 1.4, quer = null, seite = 1, warte = 0, leben = null, laut = 0.5 } = {}) {
    const pl = this._platz(c, h + 0.6 * g); h *= pl; g *= pl; const E = this.element, Q = quer ?? this._quer(c), v = v3(), a = v3(), alt = v3(), T1 = leben ?? 0.8 + 0.12 * h, by = c.y - 0.7 * g, ort = (u, q) => { q.copy(c).addScaledVector(Q, seite * (1 - 2 * u) * weit); q.y = by + (h + 0.7 * g) * 4 * u * (1 - u); return q; }; let platsch = false; ort(-0.02, alt);
    this._wal({ p: alt, g, warte, leben: T1 + 0.08, d: [0.2, 0, 0, 1], tu: (s, dt) => {
      const u = s.t / T1; ort(u, a); v.subVectors(a, alt); if (dt > 0 && v.lengthSq() > 1e-7) this._nachVorn(s.q, v, seite * -0.9 * glatt((u - 0.15) / 0.6)); alt.copy(a); s.p.copy(a); s.d[0] = 0.5 - 0.75 * glatt(u * 1.3) + 0.7 * glatt((u - 0.55) / 0.4); s.d[1] = 0.45 * Math.sin(s.t * 9);
      if (dt > 0) for (let i = this.anzahl(s, 'tr', 60 + 90 * g, dt); i > 0; i--) { const q = a.clone().addScaledVector(v, -zw(0, 1.1) * g / Math.max(1e-4, v.length()) * 0.9); this.tropfen.setzen({ p: q.add(v3(zw(-0.3, 0.3), zw(-0.35, 0.1), zw(-0.3, 0.3)).multiplyScalar(g)), v: v.clone().multiplyScalar(0.35 / dt).add(v3(zw(-0.8, 0.8), zw(-1, 0.4), zw(-0.8, 0.8))), leben: zw(0.6, 1.1), farbe: zuf() < 0.5 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.02, 0.05) : zw(0.01, 0.02), schwer: 1.3, luft: 0.4, streck: 0.05, boden: c.y }); }
      if (u > 0.86 && !platsch) { platsch = true; const b = this._aufBoden(a.x, c.y, a.z); this._krone(b, 0.55 * g, 1.3 * g, { n: 50 * Math.min(1, g), schaum: 1, g: 0.6, blatt: false }); if (g > 0.6) this._ringWelle(b, 0.9 * g, 2.4 * g, 0.38 * g, 0.7, { kante: 0.35 }); this.ton('platsch', { gross: g > 0.8 ? 1 : 0, gain: laut * Math.min(1, g) }, b); }
    } });
  },
  // n kleine Wale schwimmen im Kreis um m (rr(t): Radius), halb im Wasser
  _walKreis(m, n, rr, dauer, g, hang = null) { for (let i = 0; i < n; i++) { const alt = v3(), v = v3(), ph = i / n * 6.283, tief = zw(0.3, 0.9); this._wal({ p: m, g, leben: dauer, d: [0, 0, 0, 1], tu: (s, dt) => { const w = ph + s.t * 3.4, r = rr(s.t); alt.copy(s.p); s.p.set(m.x + Math.cos(w) * r, m.y + (hang ? hang(Math.atan2(Math.cos(w), -Math.sin(w)), r) : 0) + g * (0.02 + 0.3 * Math.max(0, Math.sin(s.t * 3.7 + ph * tief * 3))), m.z - Math.sin(w) * r); v.set(-Math.sin(w), (s.p.y - alt.y) * 6, -Math.cos(w)); this._nachVorn(s.q, v, 0.5); s.d[1] = 0.4 * Math.sin(s.t * 11 + ph); s.d[2] = glatt((s.t - dauer + 0.25) / 0.25); } }); } },

  // ========== Grabeserde ==========
  // Kranz aus n Fialen um b, nach außen geneigt. ring, h in m
  _fialen(b, n, ring, h, { warte = 0, halt = 1, kipp = 0.16, leucht = 1.5, form = 2, dick = 0.17, offen = true, leise = true } = {}) { this._rund(b, n, ring, (p, i, w) => { const H = h * zw(0.75, 1.2); this._spitzeAus(p, { gotik: form, richtung: v3(Math.sin(w), 0, Math.cos(w)), kipp: kipp * zw(0.5, 1.4), dreh: w, breite: H * dick, dicke: H * dick, h: H, leucht, kuehl: 0.8, an: 0.13, warte: warte + 0.025 * i, halt: halt * zw(0.85, 1.15), ab: 0.5, leise: leise || i > 0, staub: i % 2, ohneRiss: i % 2 === 1, krumen: 6, splitter: 2, stoss: 0.7 }); }, offen); },
  // Maßwerkbogen bricht bei b auf, Fläche quer zu dreh, h: Höhe (m). fenster: s, so lange steht glühendes Glas darin (0: keins)
  _bogenAuf(b, h, { dreh = 0, warte = 0, halt = 0.95, kipp = 0.02, fenster = 0, leise = true, an = 0.15, ab = 0.5, breite = 0.283 * h, ...o } = {}) {
    const pl = this._platz(b, h); h *= pl; breite *= pl; const s = this._spitzeAus(b, { gotik: 1, richtung: v3(Math.sin(dreh), 0, Math.cos(dreh)), kipp, dreh, breite, dicke: h * 0.16, h, leucht: 1.5, kuehl: 0.7, an, warte, halt, ab, leise, staub: 1, krumen: 8, splitter: 3, stoss: 0.7, ...o });
    if (fenster) this.gest.fenster.neu({ p: b, q: new T.Quaternion().setFromAxisAngle(OBEN, dreh), g: v3(1.5 * breite, 0.92 * h, 1), warte: warte + an * 0.7, leben: fenster + 0.6, leucht: 0, d: [0, 1, 0, 0], tu: f => { f.p.y = s.p.y + 0.46 * h; f.leucht = 1.3 * glatt((f.t - 0.05) / 0.25); f.d[0] = 1.2 * glatt((f.t - (s.fensterEnde ?? fenster)) / 0.35); if (s.fensterEnde !== undefined && f.t > s.fensterEnde + 0.6) return false; } });
    return s;
  },
  // Giebel mit Rosette bricht bei b auf, der Kamera zugewandt. h: Höhe (m)
  _giebel(b, h, { warte = 0, halt = 1.1, dreh = null } = {}) {
    const w = dreh ?? this._zuKamera(b), p = this._aufBoden(b.x, b.y, b.z); h *= this._platz(p, h); const s = this._spitzeAus(p, { gotik: 3, richtung: v3(Math.sin(w), 0, Math.cos(w)), kipp: 0.01, dreh: w, breite: h * 0.33, dicke: h * 0.13, h, leucht: 1.5, kuehl: 0.5, an: 0.22, warte, halt, ab: 0.6, staub: 3, krumen: 18, splitter: 6, stoss: 1.2, laut: 0.4 });
    for (const [y, sx, sy, art] of [[3.45 / 6, 0.334, 2.02 / 6, 0], [1.32 / 6, 0.25, 2.5 / 6, 1]]) this.gest.fenster.neu({ p, q: _q.clone().setFromAxisAngle(OBEN, w), g: v3(sx * h, sy * h, 1), warte: warte + 0.1, leben: 0.12 + halt + 0.6, leucht: 0, d: [0, art, 0, 0], tu: f => { f.p.y = s.p.y + y * h; f.leucht = 1.4 * glatt((f.t - 0.1) / 0.15); f.d[0] = 1.2 * glatt((f.t - halt) / 0.35); } });
  },

  // ========== Blut ==========
  // Herz an ort(): schlägt mit tempo(t) Schlägen je s, g(t) Größe. H.weg beendet
  _herzAn(ort, g, tempo, { held = true, lage = null, prall = () => 0.3 } = {}) { const H = { weg: false, puls: 0 }; let ph = 0; const az = this._zuKamera(ort()) + 0.35; H.s = this.gest.herz.neu({ p: ort(), q: new T.Quaternion().setFromAxisAngle(OBEN, az), g: 0.001, held, leben: 90, leucht: 0.6, d: [0, 0.3, 0, 0], tu: (s, dt) => { if (H.weg) return false; ph += dt * tempo(s.t); const z = doppelschlag(ph); H.puls = z; s.d[0] = z; s.d[1] = prall(s.t); s.p.copy(ort()); if (lage) lage(s.q, s.t); s.g.setScalar(Math.max(0.001, g(s.t) * (1 + 0.12 * z))); } }); return H; },
  // Laden: das Herz wächst über der Hand und schlägt schneller, je voller es ist; zwei Adern hängen daran
  _herzHand(p, { folgen = null, wachsen = 1.2, dauer = 60 } = {}) {
    const E = this.element, h = { weg: false, u: 0 }, q = p.clone(), m = v3(), G = 0.27 * this._ms(0.4) * this._schlicht(0.85), u = t => klemm(t / wachsen, 0, 1), H = this._herzAn(() => this._ueberHand(q, m, 0.24), t => G * (0.35 + 0.65 * glatt(u(t))), t => 1.1 + 1.5 * u(t), { prall: t => 0.2 + 0.7 * u(t) }), L = this.licht(E.lichtHell, 3.2), sw = this._kugelSchwaden(() => m, () => G * 0.42, { n: 2 }); this._blutZiel = folgen; let ende = -1, alt = 0;
    this.ton('gurgeln', { dauer: Math.min(2.4, wachsen + 0.4), gain: 0.05 }, q);
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen()); if (ende < 0 && (h.weg || e.t > dauer)) { ende = e.t; sw.weg = true; } const zu = ende < 0 ? 1 : 0; L.setzen(m, (0.4 + 0.8 * u(e.t) + 1.6 * H.puls * u(e.t)) * zu * this.nachtF());
      if (H.puls > 0.6 && alt <= 0.6 && ende < 0) { this.ton('pochen', { gain: 0.12 + 0.2 * u(e.t) }, m); for (let i = 0; i < 3 + 6 * u(e.t); i++) { const d = v3(zw(-1, 1), zw(-1, 0.4), zw(-1, 1)).normalize(); this.tropfenH.setzen({ p: m.clone().addScaledVector(d, G * 0.3), v: d.multiplyScalar(zw(0.4, 1.4)), leben: zw(0.4, 0.7), farbe: E.ausbruchFunken, breite: zw(0.007, 0.014), schwer: 1.2, luft: 0.5, streck: 0.04 }); } } alt = H.puls;
      if (!zu) { H.weg = true; L.aus(); h.u = 1; return false; }
    });
    return h;
  },
  // Flug: das Herz fliegt, schlägt und hängt am Faden, der zur Hand zurückreicht
  _herzFlug(p, { folgen = null } = {}) {
    const E = this.element, h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), zur = v3(0, 0, -1), G = 0.34 * this._ms(0.4) * this._schlicht(0.85), start = p.clone(), H = this._herzAn(() => q, () => G, () => 3.4, { held: false, prall: () => 1, lage: (o, t) => { o.setFromAxisAngle(OBEN, Math.atan2(zur.x, zur.z) + 0.4 + t * 3).premultiply(_q.setFromAxisAngle(_a.set(-zur.z, 0, zur.x).normalize(), 0.7)); } }), L = this.licht(E.lichtHell, 4), sw = this._kugelSchwaden(() => q, () => G * 0.4, { n: 1, zurueck: () => zur }), hand = this._blutZiel ?? (() => start), s = this.wasser.straenge.filter(x => x.frei).length > 2 ? this.wasser.nimm('straenge') : null; if (s) { s.U.fluss.value = -6; s.U.kante.value = 0.15; }
    if (!this.datei('blut_wurf', { p: q })) this.ton('wusch', { schwer: 0.6, dauer: 0.35 }, q);
    this.lauf((e, dt) => {
      if (h.weg || e.t > 9) { H.weg = true; L.aus(); sw.weg = true; if (s) this.wasser.gib(s); h.u = 1; return false; }
      alt.copy(q); if (folgen) q.copy(folgen()); if (q.distanceToSquared(alt) > 1e-6) zur.copy(alt).sub(q).normalize(); L.setzen(q, (1.6 + 2 * H.puls) * this.nachtF());
      if (s) { const a = hand(), l = a.distanceTo(q), pt = i => { const u = i / 5, x = a.clone().lerp(q, u); x.y -= Math.sin(u * 3.14) * 0.05 * l; x.x += Math.sin(u * 9 - e.t * 15) * 0.05; return x; }; s.form([0, 1, 2, 3, 4, 5].map(pt), u => 0.011 + 0.012 * Math.pow(Math.max(0, Math.sin(u * 10 + e.t * 26)), 3)); }
      if (dt > 0 && !this.gefroren) for (let i = this.anzahl(e, 'tr', 90, dt); i > 0; i--) this.tropfen.setzen({ p: alt.clone().lerp(q, zuf()).add(v3(zw(-0.1, 0.1), zw(-0.1, 0.1), zw(-0.1, 0.1))), v: zur.clone().multiplyScalar(zw(0.5, 2)).add(v3(zw(-0.4, 0.4), zw(-0.4, 0.3), zw(-0.4, 0.4))), leben: zw(0.4, 0.8), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.25 ? zw(0.018, 0.032) : 0.011, schwer: 1.6, luft: 0.6, streck: 0.04 });
    });
    return h;
  },
  // Herz steigt bei p auf, schlägt n-mal und platzt. g: Größe
  _herzPlatzt(p, g, { warte = 0, n = 1, stein = 0.34 } = {}) {
    g *= this._nah(p); const E = this.element, T0 = 0.1 + n * stein, L = this.licht(E.lichtHell, 5 + 2 * g), b = this._aufBoden(p.x, p.y - 2, p.z); this._weltBei(warte + T0 + 0.6, () => L.aus());
    this.gest.herz.neu({ p, q: new T.Quaternion().setFromAxisAngle(OBEN, this._zuKamera(p) + 0.35), g: 0.001, warte, leben: T0 + 0.2, leucht: 0.36, d: [0, 0.4, 0, 0], tu: s => {
      const t = s.t, k = t < T0 ? doppelschlag(Math.max(0, t - 0.1) / stein * 0.999) : 0, u = klemm((t - T0) / 0.18, 0, 1); s.d[0] = k; s.d[1] = 0.4 + 0.8 * Math.min(1, t / T0); s.g.setScalar(Math.max(0.001, g * ueber(t / 0.16) * (1 + 0.12 * k + 0.4 * aus(u)))); s.d[2] = u > 0 ? 0.25 + 0.85 * u : 0; L.setzen(p, (2 + 5 * k) * (1 - u) * this.nachtF());
      if (u > 0 && !s.auf) { s.auf = true; this.ton('platsch', { gross: g > 0.8 ? 1 : 0, gain: 0.35 }, p); for (let i = 0; i < 26 + 70 * g; i++) { const d = v3(zw(-1, 1), zw(-0.6, 1), zw(-1, 1)).normalize(); this.tropfen.setzen({ p: p.clone().addScaledVector(d, 0.25 * g), v: d.multiplyScalar(zw(1.5, 6.5)), leben: zw(0.6, 1.3), farbe: E.ausbruchFunken, breite: zuf() < 0.3 ? zw(0.03, 0.06) : zw(0.012, 0.026), schwer: 1.5, luft: 0.5, streck: 0.05, boden: b.y }); } for (let i = 0; i < 2 + 3 * g; i++) this.wasser.schlaege.setzen({ p: p.clone().add(v3(zw(-0.3, 0.3), zw(-0.3, 0.3), zw(-0.3, 0.3)).multiplyScalar(g)), groesse: zw(1.5, 2.4) * (0.4 + 0.6 * g), dauer: zw(0.4, 0.6), v: v3(zw(-1, 1), zw(-0.6, 1), zw(-1, 1)) }); }
    } });
  },
  // n Fäden ziehen das Blut von p zum Helden zurück
  _blutHeim(p, n, { nach = 0.1, r = 0.024 } = {}) { const f = this._blutZiel; if (!f) return; for (let i = 0; i < n; i++) this._weltBei(nach + 0.07 * i, () => this._blutStrang(p.clone().add(v3(zw(-0.5, 0.5), zw(0, 0.7), zw(-0.5, 0.5))), { folgen: f }, { r: r * zw(0.8, 1.2), flug: 0.38, lang: 0.6, bogen: 0.7 })); },
  // Gefäß zwischen zwei Punkten: steht dauer s, Bäuche laufen von b nach a
  _gefaess(a, b, dauer, r = 0.03) {
    if (this.wasser.straenge.filter(x => x.frei).length < 3) return; const s = this.wasser.nimm('straenge'); s.U.fluss.value = -5; s.U.kante.value = 0.12;
    this.lauf(e => { const A = a(), B = b(), l = A.distanceTo(B), k = glatt(e.t / 0.08) * (1 - glatt((e.t - dauer + 0.18) / 0.18)); if (e.t > dauer) { this.wasser.gib(s); return false; } s.form([0, 1, 2, 3, 4].map(i => { const u = i / 4, x = A.clone().lerp(B, u); x.y -= Math.sin(u * 3.14) * 0.05 * l; return x; }), u => r * (1 + 1.3 * Math.pow(Math.max(0, Math.sin(u * 7 + e.t * 17)), 4)) * k + 0.002); }, true);
  },
};
