// Eigene Idee je Element, mit eigenem Verhalten statt „dieselbe Kugel in anderer Farbe“ (25.12.: eigene Konzepte, unterschiedliches Verhalten):
//   Schwarzes Feuer  jagt: Raben aus brennender Asche steigen auf, sammeln sich, stürzen sich auf das Ziel und stieben auseinander
//   Dunkle Blitze    stehen: der Blitz gefriert in der Luft zu Glas, wächst in Rucken und zerspringt
//   Pesthauch        wächst: Pilze schießen auf, eine Aasblume öffnet sich unter den Zielen und schnappt zu
//   Schwarzwasser    fällt nach oben: Tropfen steigen, ein Meer hängt kopfüber in der Luft, dann stürzt es herab, ein Wal voran
//   Grabeserde       erhebt sich: eine versunkene Kathedrale bricht aus dem Boden und stürzt über den Zielen ein
//   Blut             schlägt: ein Herz hängt über den Zielen, pumpt sich voll, platzt, und alles Blut kehrt zum Helden zurück
// Körper und Stoffe: gestalten.js. Zeiten der Treffer kommen aus waffen.js (Ruck bei ULTI.los), hier nur Bild und Ton.
// Größe und Anzahl wachsen mit der Stufe (_rang, _schlicht, _ms, _mz). Nicht gespiegelt: gerufen aus ulti() und den Zaubern, die gespiegelt werden.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, IDEEN); Konstruktor: this._ideenPools(szene); bereit(): this._ideenLeeren(); bild(): this._ideenSchritt(welt, dt)
import * as T from 'drei';
import { gestaltenPools, ZEIT } from './gestalten.js?v=n0.136';
import { zuf, zw } from './teilchen.js?v=n0.136';
import * as toeneDatei from './toene_datei.js?v=n0.136';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
const ueber = x => { x = klemm(x, 0, 1) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };   // schießt leicht über und setzt sich
const OBEN = v3(0, 1, 0), _x = v3(), _y = v3(), _z = v3(), _M = new T.Matrix4(), _q = new T.Quaternion(), _p = v3();
const dreh = (achse, w) => new T.Quaternion().setFromAxisAngle(achse, w);

// Schläge des Herzens in der Ulti (s nach dem Einfrieren) und Rucke des Glasblitzes: dieselben Zeiten hat die Geste des Helden
export const TAKT = { herz: [0.28, 0.83, 1.33, 1.78, 2.13], glas: [0.28, 0.88, 1.48, 1.98] };

export const IDEEN = {
  _ideenPools(szene) {
    this.gest = gestaltenPools(szene);
    // jeder Körper läuft mit Element und Stufe seines Werfers weiter (wie lauf und bei)
    for (const k in this.gest) if (k !== 'meer') { const S = this.gest[k]; S.merken = s => { s.E = this.element; s.M = this._machtJetzt; }; S.ruf = (s, dt) => this._sicher(s, () => s.tu(s, dt)); }
  },
  _ideenLeeren() { const G = this.gest; for (const k in G) if (k !== 'meer') G[k].leeren(); this._meerWeg(); },
  _ideenSchritt(welt, held) { ZEIT.value = (ZEIT.value + held) % 900; const G = this.gest; for (const k in G) if (k !== 'meer') G[k].schritt(welt, held); },
  // Boden unter (x, z)
  _aufBoden(x, y, z) { return v3(x, this._bodenY(x, z, y + 1), z); },
  // Drehung: Nase (+Z) nach r, roll um die Längsachse
  _nachVorn(q, r, roll = 0) {
    _z.copy(r); if (_z.lengthSq() < 1e-8) return q; _z.normalize(); _x.crossVectors(Math.abs(_z.y) > 0.985 ? _y.set(0, 0, _z.y > 0 ? -1 : 1) : OBEN, _z).normalize(); _y.crossVectors(_z, _x);
    q.setFromRotationMatrix(_M.makeBasis(_x, _y, _z)); return roll ? q.multiply(_q.setFromAxisAngle(_z.set(0, 0, 1), roll)) : q;
  },
  // Drehung: Achse +Y nach r
  _achse(q, r, dr = 0) { q.setFromUnitVectors(OBEN, _p.copy(r).normalize()); return dr ? q.multiply(_q.setFromAxisAngle(OBEN, dr)) : q; },

  // ========== Schwarzes Feuer: Raben ==========
  // bahn(t, p): setzt den Ort zur Zeit t. spann: halbe Spannweite (m), brand(t) 0..1 verbrannt, gleiten(t) 0..1 Flügel angelegt, schweif: Funken je s
  _rabe({ bahn, leben, spann = 0.3, brand = null, gleiten = null, held = false, warte = 0, schweif = 14, glut = 1, schlag = 1 }) {
    const alt = v3(), v = v3(), F = held ? this.funkenH : this.funken, tempo = zw(8, 11) / Math.sqrt(Math.max(0.25, spann / 0.35)), ph = zuf() * 6.28, p0 = v3(); bahn(0, p0); alt.copy(p0); let roll = 0, neu = true, az = 0;
    return this.gest.rabe.neu({ p: p0, g: spann, leucht: glut, leben, held, warte, d: [0.12, 0, 0, 0], tu: (s, dt) => {
      if (dt <= 0) return; bahn(s.t, s.p); v.subVectors(s.p, alt); const l = v.length();
      if (l > 1e-5) { const a = Math.atan2(v.x, v.z); let da = a - az; da = Math.atan2(Math.sin(da), Math.cos(da)); az = a; if (neu) neu = false; else roll += (klemm(-da / dt * 0.16, -1, 1) - roll) * Math.min(1, dt * 8); this._nachVorn(s.q, v, roll); }
      alt.copy(s.p); const f = gleiten ? gleiten(s.t) : 0, auf = klemm(v.y / Math.max(l, 1e-4), -1, 1), w = s.t * tempo * (1 + 0.5 * Math.max(0, auf)) + ph, am = (0.75 + 0.25 * auf) * (1 - 0.92 * f) * schlag;
      s.d[0] = brand ? brand(s.t) : 0.12 + 0.95 * glatt((s.t - leben + 0.45) / 0.45); s.d[1] = Math.sin(w) * am * 0.75 + 0.14 * (1 - f); s.d[2] = Math.sin(w - 1.1) * am * 0.65; s.d[3] = f * 1.15;
      if (schweif) for (let i = this.anzahl(s, 'z', schweif * (1 + s.d[0]), dt); i > 0; i--) F.setzen({ p: s.p.clone().add(v3(zw(-1, 1) * spann * 0.6, zw(-0.05, 0.05), zw(-1, 1) * spann * 0.5)), v: v.clone().multiplyScalar(0.15 / dt).add(v3(zw(-0.3, 0.3), zw(0, 0.6), zw(-0.3, 0.3))), leben: zw(0.3, 0.8), farbe: this.funkeFarbe(0.6), breite: zw(0.007, 0.012) + 0.006 * spann, schwer: 0.05, luft: 1.4 });
    } });
  },
  // n Raben stieben von p auseinander und verbrennen. weit: m, hoch: m
  _rabenStieben(p, n, { weit = 4, hoch = 3, spann = 0.3, leben = 1.5, held = false, warte = 0, r0 = 0.3, richtung = null } = {}) {
    const w0 = zuf() * 6.28;
    for (let i = 0; i < n; i++) {
      const w = w0 + (i + zw(-0.3, 0.3)) / n * 6.283, dir = v3(Math.sin(w), 0, Math.cos(w)), kr = (zuf() < 0.5 ? -1 : 1) * zw(0.5, 1.3), W = weit * zw(0.7, 1.2), H = hoch * zw(0.55, 1.25), L = leben * zw(0.8, 1.2); if (richtung) dir.addScaledVector(richtung, 0.8).normalize();
      const quer = v3(dir.z, 0, -dir.x), a = p.clone().addScaledVector(dir, r0);
      this._rabe({ leben: L, spann: spann * zw(0.75, 1.25), held, warte: warte + zw(0, 0.08), schweif: 10, bahn: (t, q) => { const u = aus(t / L), f = t / L; q.copy(a).addScaledVector(dir, W * u).addScaledVector(quer, kr * Math.sin(f * 2.4) * W * 0.3); q.y += H * (0.35 * u + 0.65 * f * f) + Math.sin(f * 9 + i) * 0.08; }, brand: t => 0.14 + 0.95 * Math.pow(klemm((t / L - 0.35) / 0.65, 0, 1), 1.4) });
    }
  },
  // Ulti, Einfrieren: der Schwarm steigt um den Helden auf, strömt nach vorn und wird zu einem Riesenraben, der sich beim Ruck auf M stürzt
  _rabenUlti(Z, fuss, M, dauer) {
    const F = fuss().clone(), zu = v3(M.x - F.x, 0, M.z - F.z), dist = zu.length(), n = this._mz(16, 30), STURZ = 0.3; if (dist < 0.1) zu.set(0, 0, 1); zu.normalize(); const G = this._gang(F, M, 4); if (G) zu.copy(G.zu);
    const S = Math.min(2.9 * this._schlicht(0.8) * this._ms(0.5), G ? G.halb * 1.05 : 99);
    const quer = v3(zu.z, 0, -zu.x), C = G ? G.C.clone().setY(G.C.y + Math.min(3.1 + 0.32 * S, G.hoch - 0.5 * S - 0.1)) : F.clone().addScaledVector(zu, Math.min(4.6, dist * 0.55)).setY(F.y + 3.1 + 0.32 * S), SAMMELN = 1.0;
    const schweben = (t, q) => q.copy(C).add(_p.set(0, 0.16 * Math.sin(t * 2.3), 0));
    for (let i = 0; i < n; i++) {
      const u = i / n, t0 = 0.06 + 0.75 * u, w0 = i * 2.39996, R1 = zw(1.0, 1.9), T1 = zw(0.6, 0.85), T2 = 0.42, seite = zw(-1, 1), a = v3(), b = v3(), hier = zuf() < 0.5 ? 1 : 1.25;
      // Platz im Flügel des großen Raben: dort verglühen die kleinen in ihm
      const platz = C.clone().addScaledVector(quer, seite * S * 0.85).addScaledVector(zu, -0.2 * Math.abs(seite) * S).add(v3(0, 0.2 * Math.abs(seite) * S, 0));
      const spirale = (t, q) => { const k = t / T1, w = w0 + t * 5.2 * hier, r = 0.5 + (R1 - 0.5) * glatt(k * 1.4); return q.set(F.x + Math.sin(w) * r, F.y + 0.1 + 2.9 * k * k + 0.5 * k, F.z + Math.cos(w) * r); };
      this._rabe({ held: true, warte: t0, leben: T1 + T2, spann: zw(0.2, 0.34), schweif: 12, brand: t => (t < T1 ? 0.95 * (1 - glatt(t / 0.25)) + 0.13 : 0.13 + 0.9 * glatt((t - T1 - T2 * 0.55) / (T2 * 0.45))),
        bahn: (t, q) => { if (t <= T1) return spirale(t, q); const k = (t - T1) / T2, g = glatt(k); spirale(T1 + (t - T1) * 0.5, a); b.copy(platz); q.copy(a).lerp(b, g); q.y += Math.sin(g * 3.14) * 0.5; } });
    }
    // der große Rabe: Federn wachsen vom Leib nach außen aus der Glut, er schwebt, dann legt er die Flügel an und stürzt
    const los = dauer - STURZ, v = v3(), alt = v3(), L = this.licht(this.element.licht, 9); schweben(0, alt);
    Z.rabe = this.gest.rabe.neu({ p: C, g: S, held: true, leben: dauer + 0.02, warte: SAMMELN - 0.25, leucht: 1.25, d: [1, 0, 0, 0], tu: (s, dt) => {
      const t = s.t + SAMMELN - 0.25, da = glatt((t - SAMMELN + 0.25) / 0.75), k = klemm((t - los) / STURZ, 0, 1); if (Z.h.weg || t > dauer) { L.aus(); return false; }
      schweben(t, s.p); if (k > 0) { s.p.lerp(_x.copy(M).setY(M.y + 0.8), k * k); s.p.y += Math.sin(Math.min(1, k * 2.2) * 3.14) * 0.5 * (1 - k); }
      v.copy(zu).setY(1.15 - 2.1 * glatt(k * 1.6)); this._nachVorn(s.q, v);   // steht aufgerichtet in der Luft, die Schwingen breit zur Kamera
      const w = t * 4.4, am = 0.3 * (1 - k); s.d[0] = 1.0 - 0.88 * da + 0.1 * k; s.d[1] = 0.12 + Math.sin(w) * am - 0.1 * k; s.d[2] = 0.05 + Math.sin(w - 0.9) * am * 0.8; s.d[3] = 0.95 * glatt(k * 1.5) + 0.12 * Math.sin(t * 1.7) * (1 - k); s.leucht = 1.1 + 0.5 * Math.exp(-Math.pow((t - los + 0.12) / 0.12, 2)) + 0.6 * k;
      L.setzen(s.p, (3 + 5 * k) * da * this.nachtF());
      if (dt > 0) { for (let i = this.anzahl(s, 'zf', 130 * da, dt); i > 0; i--) { const x = zw(-1, 1), q = s.p.clone().addScaledVector(quer, x * S * 0.9 * (1 - 0.6 * k)).addScaledVector(zu, -zw(0, 0.45) * S); q.y += Math.abs(x) * S * Math.sin(s.d[1]) * 0.9; this.funkenH.setzen({ p: q, v: v3(zw(-0.4, 0.4), zw(-0.9, 0.5), zw(-0.4, 0.4)).addScaledVector(zu, -1.2 - 6 * k), leben: zw(0.5, 1.2), farbe: this.funkeFarbe(0.6), breite: zw(0.01, 0.022), schwer: 0.12, luft: 1 }); } }
    } });
    if (!Z.rabe) L.aus();
    // Boden unter dem Helden: er verbrennt wie Papier, eine glühende Kante läuft nach außen
    this.flecken.setzen({ p: F, ring: 1, innen: 0.86, radius: t => 0.3 + 2.6 * aus(t / 1.6), dauer: 2.4, glut: 2.2, glutDauer: 1.8, farbe: this.element.fleckRing, wachsen: 0.01 });
  },
  // Ruck: Aufschlag, die Schwingen schlagen noch einmal aus dem Feuer empor und verbrennen, der Schwarm stiebt auseinander
  _rabenLos(M, r, F, welle = 26) {
    { const hoch = this._ms(0.4); this.explosion('gross', M.clone(), 2.5 * this._schlicht(0.85) * this._ms(0.1), 2.4, { rauch: 2.1, kraft: 0.75, wachsen: 0.5 });
      this.funkenRegen(M.clone().setY(M.y + 0.5), 170, { v0: 6, v1: 20, l1: 2.2, schwer: 0.5, luft: 1.2, unten: 0.15, breite: 0.035, auftrieb: 1.2, boden: M.y });
      this._federnStecken(M, this._mz(14, 26), { r0: 2.6, r1: Math.min(8.2, r), h: 1.05 * hoch, dauer: 3.2, flug: 0.34, offen: true });
      for (const [R, n, h] of [[1.4, this._mz(4, 2), 2 * hoch], [2.6, this._mz(4, 4), 1.7 * hoch]]) for (let i = 0; i < n; i++) { const w = (i + zw(-0.35, 0.35)) / n * 6.2832, x = M.x + Math.cos(w) * R * zw(0.9, 1.1), z = M.z + Math.sin(w) * R * zw(0.9, 1.1); this.feld.setzen({ p: v3(x, this._bodenY(x, z, M.y + 1), z), hoehe: h * zw(0.55, 1.4), breit: zw(0.7, 1.25), dauer: R < 4 ? zw(2.4, 4) : zw(0.9, 2), ein: 0.08, aus: 0.7, warte: R / welle }); }
      this.flecken.setzen({ p: M, radius: 4.6, dauer: 14, glut: 1.8, glutDauer: 5, farbe: this.element.fleck, wachsen: 0.25 });
      this.lauf(e => { const st = 1 - glatt(e.t / 2.6); this.hitze(1, M.clone().setY(M.y + 2), 2.8, st); if (e.t > 2.6) { this.hitze(1, M, 0, 0); return false; } }); }
    const G = this._gang(F, M, 4), zu = G?.zu ?? v3(M.x - F.x, 0, M.z - F.z).normalize(), S = Math.min(3.3 * this._schlicht(0.8) * this._ms(0.5), G ? G.halb * 1.05 : 99), R = this._rang(), a = M.clone().setY(M.y + 0.5), E = this.element;
    // vor dem Feuer, dem Helden zugewandt: Bauch und offene Schwingen zur Kamera. Drei schwere Schläge heben ihn, dann dreht er ab und verbrennt im Flug
    this._rabeSteigt(a.clone().addScaledVector(zu, -1.1), S, { hub: Math.min(1.7 + 0.5 * S, G ? Math.max(0.4, G.hoch - 0.5 - 0.6 * S) : 99), leben: 2.5, zu, tempo: 5.6, funken: 0, an: 0.5 });
    this._rabenStieben(M.clone().setY(M.y + 0.8), this._mz(10, 14), { weit: Math.min(8, r * 0.95), hoch: 3.4, spann: 0.42 * this._ms(0.5), leben: 1.8, r0: 0.8 });
    if (R > 0) this._rabenStieben(M.clone().setY(M.y + 0.5), this._mz(4, 10), { weit: Math.min(6, r * 0.7), hoch: 6.5, spann: 0.34 * this._ms(0.4), leben: 2.3, warte: 0.18, r0: 0.4 });
    this.flecken.setzen({ p: M, ring: 1, innen: 0.88, radius: t => 0.6 + r * 0.95 * aus(t / 1.5), dauer: 3, glut: 2.6, glutDauer: 2.2, farbe: E.fleckRing, wachsen: 0.01 });
  },

  // ========== Dunkle Blitze: Glas ==========
  // Zacken zwischen a und b: Punkte mit seitlichen Sprüngen
  _zacken(a, b, n, wild = 0.16) {
    const d = b.clone().sub(a), L = d.length(), x = v3().crossVectors(d, Math.abs(d.y) > 0.9 * L ? v3(1, 0, 0) : OBEN).normalize(), y = v3().crossVectors(d, x).normalize(), P = [a.clone()]; let sx = 0, sy = 0;
    for (let i = 1; i < n; i++) { sx = sx * -0.35 + zw(-1, 1) * wild * L / Math.sqrt(n); sy = sy * -0.35 + zw(-1, 1) * wild * L / Math.sqrt(n); P.push(a.clone().addScaledVector(d, (i + zw(-0.22, 0.22)) / n).addScaledVector(x, sx).addScaledVector(y, sy)); }
    P.push(b.clone()); return P;
  },
  // eine Scherbe von a nach b (Achse). warte: s bis sie da ist. Gibt sie zurück (null, wenn der Vorrat leer ist)
  _scherbe(a, b, dick, { held = false, leben = 9, warte = 0, lage = 0, leucht = 0.6, ein = 0.06 } = {}) {
    const d = b.clone().sub(a), l = d.length(), q = this._achse(new T.Quaternion(), d, zuf() * 6.28), G = v3(dick, l * 1.3, dick);
    return this.gest.glas.neu({ p: a.clone().lerp(b, 0.5), q, g: 0.001, held, leben, warte, form: Math.floor(zuf() * 3), leucht: 2.2, d: [lage, 0, 0, 0], ziel: leucht, tu: (s, dt) => { if (s.frei) return; const k = ueber(s.t / ein); s.g.copy(G).multiplyScalar(Math.max(0.001, k)); s.leucht += (s.ziel - s.leucht) * Math.min(1, dt * 7); s.G = G; } });
  },
  // Scherbe löst sich: fliegt mit v, dreht sich, prallt am Boden ab, erkaltet. Danach läuft sie in Welt-Zeit
  _springen(s, v, { leben = 1.4, boden = null, schwer = 9.5 } = {}) {
    if (!s || s.frei) return; s.frei = true; s.held = false; const w = v3(zw(-9, 9), zw(-9, 9), zw(-9, 9)), wl = w.length(), achse = w.clone().divideScalar(wl), by = boden ?? this._bodenY(s.p.x, s.p.z, s.p.y), t0 = s.t, G = s.g.clone(); s.leben = s.t + leben;
    s.tu = (x, dt) => { if (dt <= 0) return; const t = x.t - t0; v.y -= schwer * dt; x.p.addScaledVector(v, dt); if (x.p.y < by + 0.06 && v.y < 0) { x.p.y = by + 0.06; v.y *= -0.32; v.x *= 0.6; v.z *= 0.6; w.multiplyScalar(0.55); } x.q.premultiply(_q.setFromAxisAngle(achse, w.length() * dt)); x.g.copy(G).multiplyScalar(1 - glatt((t - leben * 0.6) / (leben * 0.4))); x.g.y = Math.min(x.g.y, G.y * (1 - 0.45 * glatt(t / 0.1))); x.leucht = 2.6 * Math.exp(-t * 3.2) + 0.25; x.d[2] = glatt(t / leben); };
  },
  // Glasblitz a → b: erst zuckt der Blitz, dann steht an seiner Stelle Glas. Griff: springen(m) lässt ihn platzen
  _glasblitz(a, b, { dick = 0.16, n = 6, wild = 0.16, aeste = 1, held = false, steht = 0.35, von = 0, blitz = 1, kraft = 3, leucht = 0.7 } = {}) {
    const P = this._zacken(a, b, n, wild), L = [], d = b.clone().sub(a).normalize(); let lage = 0;
    for (let i = 0; i < P.length - 1; i++) { const u = i / (P.length - 1), s = this._scherbe(P[i], P[i + 1], dick * (1.15 - 0.75 * u) * zw(0.85, 1.15), { held, warte: von + 0.05 * u, lage: lage++, leucht }); if (s) { s.u = u; L.push(s); } }
    for (let k = 0; k < aeste; k++) { const i = 1 + Math.floor(zuf() * (P.length - 2)), q = P[i], r = v3(zw(-1, 1), zw(-0.4, 0.6), zw(-1, 1)).normalize().addScaledVector(d, 0.9).normalize(), l = a.distanceTo(b) * zw(0.12, 0.24); let x = q.clone(); for (let j = 0; j < 2; j++) { const y = x.clone().addScaledVector(r, l * (1 - 0.35 * j)).add(v3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).multiplyScalar(l * 0.28)), s = this._scherbe(x, y, dick * (0.55 - 0.2 * j), { held, warte: von + 0.05 * i / P.length + 0.02 * j, lage: i + j, leucht }); if (s) { s.u = i / P.length; L.push(s); } x = y; } }
    if (blitz) this.bei(von, () => this._leit(a, b, { breite: 6 * dick * blitz, leben: 0.16, wild: wild * 0.9, neu: [0, 0.06] }));
    const H = { L, frei: false, springen: (v = kraft, tempo = 0.16) => { if (H.frei) return; H.frei = true; for (const s of L) this._weltBei(tempo * s.u, () => this._springen(s, v3(zw(-1, 1), zw(-0.2, 1), zw(-1, 1)).multiplyScalar(v).addScaledVector(d, v * 0.35), { leben: zw(0.8, 1.5) })); this._weltBei(0, () => this._funkenB(a.clone().lerp(b, 0.6), 10 + 4 * n, { r0: a.distanceTo(b) * 0.2, v0: 1, v1: 6, l0: 0.25, l1: 0.7 })); } };
    if (steht < 50) this[held ? 'bei' : '_weltBei'](von + steht, () => H.springen());
    return H;
  },
  // Ulti, Einfrieren: über den Zielen wachsen Glasblitze in Rucken aus dem Himmel, kurz über dem Boden bleiben sie stehen
  _glasUlti(Z, F, M, ziele, r, dauer) {
    const n = [4, 5, 7, 9][this._rang()], hoch = klemm(M.distanceTo(F) * 0.5 + 3.4, 6.5, 9.5), dick = 0.21 * this._schlicht(0.8) * this._ms(0.6), NS = 12, B = Z.glas = [];
    for (let i = 0; i < n; i++) {
      const z = ziele[i]?.folgen?.(), w = i * 2.4 + 0.5, rr = i ? Math.min(5.2, r * 0.62) * Math.sqrt(i / n) : 0, b = z ? this._aufBoden(z.x, z.y, z.z) : this._aufBoden(M.x + Math.sin(w) * rr, M.y, M.z + Math.cos(w) * rr), a = v3(M.x + (b.x - M.x) * 0.8 + zw(-0.9, 0.9), M.y + hoch * zw(0.85, 1.2), M.z + (b.z - M.z) * 0.8 + zw(-0.9, 0.9));
      const P = this._zacken(a, b, NS, 0.15), G = { P, L: [], b, dick: dick * (i ? zw(0.55, 0.85) : 1.15) }; B.push(G);
    }
    // je Ruck ein Viertel des Weges, die letzten beiden Stücke fehlen bis zum Ruck
    TAKT.glas.forEach((t0, k) => this.bei(t0, () => {
      if (Z.entladen || Z.h.weg) return;
      B.forEach((G, i) => { const von = Math.round(k * (NS - 2) / 4), bis = Math.round((k + 1) * (NS - 2) / 4), v = 0.03 * (i % 4);
        for (let j = von; j < bis; j++) { const u = j / NS, s = this._scherbe(G.P[j], G.P[j + 1], G.dick * (1.35 - 0.95 * u), { held: true, warte: v + 0.03 * (j - von), lage: j, leucht: 0.55 }); if (s) { s.u = u; G.L.push(s); }
          if ((i + j) % 3 === 0) { let x = G.P[j + 1].clone(), l = zw(0.4, 0.75) * this._ms(0.5); const rt = v3(zw(-0.8, 0.8), zw(-1, -0.45), zw(-0.8, 0.8)).normalize(); for (let q = 0; q < 2 + (this._rang() > 1 ? 1 : 0); q++) { const y = x.clone().addScaledVector(rt, l).add(v3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).multiplyScalar(l * 0.35)), e = this._scherbe(x, y, G.dick * (0.45 - 0.12 * q), { held: true, warte: v + 0.05 + 0.03 * q, lage: j + q, leucht: 0.55 }); if (e) { e.u = u; G.L.push(e); } x = y; l *= 0.72; } } }
        this.bei(v, () => this._leit(G.P[von], G.P[bis], { breite: 3 + 9 * G.dick, leben: 0.2, wild: 0.12, neu: [0, 0.07] })); for (const s of G.L) { s.leucht = Math.max(s.leucht, 1.7); s.ziel = 0.5 + 0.12 * k; } });
      this.ton('blitz', { saat: 2 + k, gain: 0.35 + 0.08 * k }, M); this.ton('knistern', { dauer: 0.4, gain: 0.25 }, M); this.wackeln(4 + 2 * k, M);
      const L = this.licht(this.element.lichtHell, 10); this.lauf(e => { L.setzen(v3(M.x, M.y + 3, M.z), 16 * Math.exp(-e.t * 5) * this.nachtF()); if (e.t > 0.9) { L.aus(); return false; } });
    }));
    this.lauf(() => { if (Z.h.weg && !Z.entladen) { for (const G of B) for (const s of G.L) s.weg = true; return false; } if (Z.entladen) return false; });
  },
  _glasLos(Z, M, r, nach = [0.18, 0.4]) {
    const B = Z.glas ?? [], E = this.element, df = toeneDatei.hat('blitz_ulti'); this.datei('blitz_ulti', { p: M });
    nach.forEach((t, i) => this.bei(t, () => { const st = i ? 0.4 : 0.6; for (const G of B) this._leit(G.b.clone().add(v3(zw(-1.5, 1.5), 7, zw(-1.5, 1.5))), G.b, { breite: 5 * st, leben: 0.24, wild: 0.12, neu: [0, 0.09] }); if (!df) this.ton('blitz', { saat: 6, gain: 0.5 * st }, M); }));
    if (!df) { this.ton('blitz', { saat: 7 }, M); this.ton('druck', {}, M); this.bei(0.35, () => { this.ton('aufriss', {}, M); this.ton('rumpeln', { dauer: 3.2, gain: 1 }, M); }); } this.ton('knistern', { n: 14, dauer: 1.2, gain: 0.3 }, M);
    B.forEach((G, i) => {
      const n = G.P.length, a = G.P[0], k = G.P[n - 3];
      this._leit(a, G.b, { breite: 5 + 16 * G.dick, leben: 0.34, wild: 0.06, neu: [0, 0.08, 0.18] }); this._leit(k, G.b, { breite: 4 + 9 * G.dick, leben: 0.3, wild: 0.16, neu: [0, 0.07] });
      this._figur(G.b, 1.5 + 2.4 * G.dick, { glut: 1.7, glutDauer: 1.6 }); this._glasblume(G.b, 0.8 + 1.6 * G.dick, { n: i ? 6 : 9, steht: 0.45 + 0.03 * i }); this._funkenB(G.b.clone().setY(G.b.y + 0.2), 26, { v0: 4, v1: 14, l0: 0.2, l1: 0.8 }); this._steineLos(G.b, 3, 5, 0.3);
      for (const s of G.L) { s.leucht = 2.2; s.ziel = 1.5; this._weltBei(0.1 + 0.2 * (1 - s.u) + zw(0, 0.05), () => this._springen(s, v3(s.p.x - M.x, zw(-1, 2.5), s.p.z - M.z).multiplyScalar(0.35).add(v3(zw(-2.4, 2.4), zw(-1.5, 2.5), zw(-2.4, 2.4))), { leben: zw(1.3, 2.1), boden: M.y })); }
    });
    this._figur(M, 3.4 * this._ms(0.4), { glut: 1.7, glutDauer: 1.8 }); this._bodenBoegen(M, 9, 1.5, Math.min(5.5, r * 0.7), { breite: 0.9, leben: 0.4 });
    this.blitzLicht(M.clone().setY(M.y + 2.5), E.lichtHell, 60, 4, 22);
  },
  // Glasblume: gezackte Scherben stehen rund um b aus dem Boden, dann zerspringen sie
  _glasblume(b, g = 1, { n = 7, steht = 0.4, held = false, neig = 0.85 } = {}) {
    const w0 = zuf() * 6.28, L = []; if (!held) g *= this._nah(b);
    for (let i = 0; i < n; i++) {
      const w = w0 + (i + zw(-0.25, 0.25)) / n * 6.283, k = i % 3 === 0 ? 1.25 : 0.85, kipp = neig * zw(0.55, 1.15), d = v3(Math.sin(w) * Math.sin(kipp), Math.cos(kipp), Math.cos(w) * Math.sin(kipp)), p = b.clone().add(v3(Math.sin(w) * 0.16 * g, -0.05, Math.cos(w) * 0.16 * g)), m = p.clone().addScaledVector(d, 0.62 * g * k).add(v3(zw(-0.1, 0.1), zw(-0.05, 0.1), zw(-0.1, 0.1)).multiplyScalar(g)), e = m.clone().addScaledVector(d, 0.5 * g * k).add(v3(zw(-0.2, 0.2), zw(-0.05, 0.22), zw(-0.2, 0.2)).multiplyScalar(g));
      for (const [x, y, dk, j] of [[p, m, 0.2, 0], [m, e, 0.13, 1]]) { const s = this._scherbe(x, y, dk * g * k, { held, warte: 0.015 * i + 0.03 * j, lage: j, leucht: 0.9, ein: 0.05 }); if (s) { s.dir = d; L.push(s); } }
    }
    this._weltBei(steht, () => { for (const s of L) this._springen(s, s.dir.clone().multiplyScalar(zw(2, 5) * Math.sqrt(g)).add(v3(zw(-0.8, 0.8), zw(0.5, 2), zw(-0.8, 0.8))), { leben: zw(0.8, 1.4), boden: b.y }); this._funkenB(b.clone().setY(b.y + 0.3 * g), 14, { v0: 2, v1: 7 }); });
    return L;
  },

  // ========== Pesthauch: Pilze und Aasblume ==========
  // Pilz bei p: schießt auf, wippt nach, bläht sich und platzt (platzt: s, bis dahin; 0 = welkt nur)
  _pilz(p, h, { warte = 0, held = false, steht = 1.4, platzt = true, art = null, laut = 0 } = {}) {
    const b = this._aufBoden(p.x, p.y, p.z); if (!held) h *= this._nah(p); h *= this._platz(b, h) * this._seiten(b, h * 0.55); const G = v3(h * zw(0.85, 1.15), h, h * zw(0.85, 1.15)), q = this._achse(new T.Quaternion(), v3(zw(-0.25, 0.25), 1, zw(-0.25, 0.25)), zuf() * 6.28), H = { los: null };
    const s = this.gest.pilz.neu({ p: b.setY(b.y - 0.03), q, g: 0.001, warte, held, leben: 60, leucht: 1, form: art ?? (zuf() < 0.45 ? 0 : zuf() < 0.55 ? 1 : 2), tu: (s, dt) => {
      const k = ueber(s.t / 0.32), wo = 1 + 0.07 * Math.sin(s.t * 21) * Math.exp(-s.t * 5); s.g.set(G.x * k / wo, G.y * k * wo, G.z * k / wo); if (s.t > steht && H.los === null && steht < 50) H.los = s.t;
      if (H.los !== null) { const u = (s.t - H.los) / (platzt ? 0.16 : 0.7); s.d[1] = platzt ? glatt(u) * 0.9 : 0; s.leucht = 1 + (platzt ? 0.9 * glatt(u) : 0);
        if (platzt && u >= 1 && !s.auf) { s.auf = true; s.g.multiplyScalar(0.92); this._sporen(s.p.clone().setY(s.p.y + h * 0.85), h); }
        // danach: der leere Hut fällt zusammen, wird dunkel, sinkt auf den Boden und zerfällt erst dort
        if (u > 1) { const n = s.t - H.los - (platzt ? 0.16 : 0.7), z = glatt(n / (platzt ? 0.55 : 0.8)), br = 1 + 0.22 * z; s.d[1] = platzt ? 0.9 * Math.exp(-n * 16) : 0; s.leucht = (platzt ? 1.9 : 1) * Math.exp(-n * 5);
          s.g.set(G.x * br, G.y * Math.max(0.05, 1 - 0.8 * z - 0.15 * glatt((n - 0.5) / 0.8)), G.z * br); s.d[0] = 0.95 * glatt((n - 0.35) / 0.95); if (n > 1.35) return false; } } } });
    if (s && !held) this._krumenKlein(b, 3, h, warte);
    H.s = s; H.platzen = (t = 0) => { this._weltBei(t, () => { if (s && H.los === null) { s.held = false; H.los = s.t; } }); }; H.weg = () => { if (s) s.weg = true; }; return H;
  },
  _krumenKlein(b, n, h, warte) { const los = () => { for (let i = 0; i < n; i++) this._tropfen(b.clone().add(v3(zw(-0.1, 0.1) * h, 0.04, zw(-0.1, 0.1) * h)), v3(zw(-0.8, 0.8), zw(1, 2.4), zw(-0.8, 0.8)), { hell: 0.5, breite: 0.014, schwer: 1.4 }); }; if (warte) this._weltBei(warte, los); else los(); },
  // Sporenstoß
  _sporen(p, g = 1) {
    for (let i = this.Q.anzahl < 0.5 ? 2 : 0; i < 3; i++) this._gas(p.clone().add(v3(zw(-0.1, 0.1), zw(0, 0.15), zw(-0.1, 0.1)).multiplyScalar(g)), { v: v3(zw(-0.7, 0.7), zw(0.5, 1.5), zw(-0.7, 0.7)), leben: zw(0.8, 1.4), groesse: [0.2 * g, zw(0.6, 0.95) * g], deck: 0.6, glut: 1, auftrieb: 0.05, ein: 0.04 });
    for (let i = 0; i < 9; i++) this.funken.setzen({ p: p.clone(), v: v3(zw(-1, 1), zw(0.2, 1.4), zw(-1, 1)).multiplyScalar(2.6 * Math.sqrt(g)), leben: zw(0.6, 1.4), farbe: this.element.funken, breite: zw(0.008, 0.016), schwer: 0.12, luft: 2.2 });
  },
  // Blüte bei p, L: Länge der äußeren Blätter. Griff: offen (Ziel 0..1), schnapp(), weg(); offen läuft weich nach
  _bluete(p, L, { held = false, warte = 0, kraenze = 3, tempo = 5, wachsen = 0.9 } = {}) {
    const b = this._aufBoden(p.x, p.y, p.z); L *= this._platz(b, L * 1.1) * this._seiten(b, L * 0.8); const S = [], H = { offen: 0, ist: 0, glut: 0.5, faul: 0, S, b, L, tempo, frei: false }, w0 = zuf() * 6.28; b.y -= 0.06;
    [[8, 1, 1, 0.1], [7, 0.8, 0.78, 0.07], [5, 0.58, 0.5, 0.04]].slice(0, kraenze).forEach(([n, l, of, r0], k) => { for (let i = 0; i < n; i++) {
      const w = w0 + (i + 0.5 * k) / n * 6.283, G = v3(L * l * (k ? 1 : 1.12), L * l, L * l), s = this.gest.blatt.neu({ p: b.clone().add(v3(Math.sin(w) * r0 * L, 0, Math.cos(w) * r0 * L)), q: dreh(OBEN, w), g: 0.001, held, warte: warte + 0.05 * k, leben: 60, leucht: 1, d: [0, 0, 0.4, w], tu: (s, dt) => { s.held = H.welt ? false : held; const kr = ueber(s.t / wachsen); s.g.copy(G).multiplyScalar(Math.max(0.001, kr)); s.d[0] = H.ist < 0 ? H.ist : H.ist * of; s.d[1] = H.faul; s.d[2] = H.glut * (k === 2 ? 1.3 : 1); if (H.faul > 1.25) return false; } }); if (s) S.push(s); } });
    this.lauf((e, dt) => { if (H.aus) { for (const s of S) s.weg = true; return false; } if (H.faul > 1.3) return false; if (H.zu) H.ist += (-0.06 - H.ist) * Math.min(1, dt * 30); else H.ist += (H.offen - H.ist) * Math.min(1, dt * H.tempo); if (H.welken) { H.welkt = (H.welkt ?? 0) + (this.gefroren ? 0 : dt); H.faul = 1.35 * glatt(H.welkt / H.welken); } });
    return H;
  },
  _aasUlti(Z, F, M, r, dauer) {
    const zu = v3(M.x - F.x, 0, M.z - F.z), dist = zu.length(); if (dist > 0.1) zu.normalize(); else zu.set(0, 0, 1); const quer = v3(zu.z, 0, -zu.x), L = 3.3 * this._schlicht(0.8) * this._ms(0.5), R = this._rang(), P = Z.pilze = [];
    // der Boden fault vom Helden zum Ziel, am Weg schießen Pilze auf
    const n = Math.max(3, Math.round(dist / 0.95)); for (let i = 1; i < n; i++) { const u = i / n, q = this._aufBoden(F.x + zu.x * dist * u + quer.x * zw(-0.8, 0.8), F.y, F.z + zu.z * dist * u + quer.z * zw(-0.8, 0.8)); if (i % 2) this.bei(0.6 * u, () => this.figuren.setzen({ p: q, radius: 1.3, dauer: 5, glut: 0.22, glutDauer: 3 })); P.push(this._pilz(q, zw(0.35, 0.7), { held: true, warte: 0.1 + 0.6 * u, steht: 99 })); }
    this._rund(F, this._mz(7, 6), 0.95, (q, i) => P.push(this._pilz(q, zw(0.22, 0.5), { held: true, warte: 0.02 + 0.045 * i, steht: 99 })));   // rund um den Helden
    // Knospe am Ziel, sie öffnet sich zum Schlund und atmet, bis sie zuschnappt; rundum Ringe aus Pilzen
    Z.bluete = this._bluete(M, L, { held: true, warte: 0.45, wachsen: 0.8, tempo: 3.4 }); this.bei(1.3, () => { Z.bluete.offen = 0.72; Z.bluete.glut = 1; this.ton('blubb', { gain: 0.5 }, M); this.ton('wusch', { schwer: 0.7, dauer: 0.8 }, M); });
    [[0.5, [5, 7, 9, 11][R], 0.8], [0.74, [0, 7, 11, 14][R], 0.65]].forEach(([k, m, h], j) => this._rund(M, m, r * k, (q, i) => P.push(this._pilz(q, zw(0.7, 1.35) * h * this._schlicht(0.75) * this._ms(0.7), { held: true, warte: 0.7 + 0.4 * j + 0.05 * i, steht: 99 })), true));
    this.lauf((e, dt) => {
      if (Z.entladen) return false; if (Z.h.weg) { Z.bluete.aus = true; for (const p of P) p.weg(); return false; } if (e.t < 1.35 || dt <= 0) return; if (e.t > 1.7 && !Z.bluete.zu) { Z.bluete.offen = 0.6 + 0.13 * Math.sin((e.t - 1.7) * 9); Z.bluete.glut = 1.15 - 0.35 * Math.sin((e.t - 1.7) * 9); }
      for (let i = this.anzahl(e, 'g', 20, dt); i > 0; i--) { const w = zuf() * 6.28; this._gas(M.clone().add(v3(Math.sin(w) * 0.3, 0.35, Math.cos(w) * 0.3)), { b: this.ballenH, v: v3(Math.sin(w) * 0.7, zw(0.9, 1.8), Math.cos(w) * 0.7), leben: zw(1, 1.6), groesse: [0.25, zw(0.8, 1.2)], deck: 0.5, glut: 1.1, auftrieb: 0.05, ein: 0.15 }); }
      for (let i = this.anzahl(e, 'tr', 40, dt); i > 0; i--) { const w = zuf() * 6.28; this.funkenH.setzen({ p: M.clone().add(v3(Math.sin(w) * 0.3, 0.4, Math.cos(w) * 0.3)), v: v3(Math.sin(w) * zw(0.2, 1.2), zw(1.2, 3), Math.cos(w) * zw(0.2, 1.2)), leben: zw(0.8, 1.6), farbe: this.element.funken, breite: zw(0.008, 0.016), schwer: 0.05, luft: 1.2 }); }
    });
    const Li = this.licht(this.element.lichtHell, 6); this.lauf(e => { if (Z.entladen || Z.h.weg) { Li.aus(); return false; } Li.setzen(v3(M.x, M.y + 1.2, M.z), 7 * glatt((e.t - 1.2) / 0.6) * this.nachtF()); });
  },
  // Ruck: die Blüte schnappt zu, 0,22 s später platzt sie, die Pilze platzen reihum mit der Wolke nach außen
  _aasLos(Z, M) { const B = Z.bluete; if (B) { B.welt = true; B.zu = true; B.glut = 1.8; this._weltBei(0.24, () => { B.welken = 1.1; }); } for (const p of Z.pilze ?? []) if (p.s) p.platzen(0.2 + Math.hypot(p.s.p.x - M.x, p.s.p.z - M.z) / 8 + zw(0, 0.12)); this.ton('schnitt', { hoch: 0.3 }, M); },
  // Sporen schießen hoch und werden selbst zum Pilz: Stiel, darüber rollt sich ein Hut nach außen und fällt als Schleier. h: Höhe (m)
  _sporenpilz(M, h, { n = 1 } = {}) {
    const E = this.element, R = h * 0.62;
    for (let i = 0; i < 14 * n; i++) { const u = i / (14 * n), w = zuf() * 6.28; this._gas(M.clone().add(v3(Math.sin(w) * 0.25, 0.3, Math.cos(w) * 0.25)), { v: v3(Math.sin(w) * 0.25, h * zw(1.5, 2.1), Math.cos(w) * 0.25), luft: 1.9, leben: zw(1.6, 2.4), groesse: [0.35, h * zw(0.16, 0.22)], deck: 0.62, glut: zw(0.9, 1.3), glutAb: 1.3, auftrieb: 0.02, ein: 0.03, warte: 0.3 * u }); }
    for (let i = 0; i < 9; i++) { const u = i / 9; this._gas(M.clone().add(v3(zw(-0.12, 0.12), h * (0.1 + 0.8 * u), zw(-0.12, 0.12))), { v: v3(0, 0.35, 0), luft: 1, leben: zw(2.3, 3), groesse: [h * 0.07, h * (0.13 + 0.03 * Math.abs(u - 0.5))], deck: 0.8, glut: 1.1 - 0.4 * u, glutAb: 1.1, auftrieb: 0, ein: 0.1, warte: 0.05 + 0.2 * u, halt: true }); }   // Stiel steht so lange wie der Hut, sonst hängt der als abgeschnittene Wolke in der Luft
    const m = Math.round(20 * n); for (let i = 0; i < m; i++) { const w = (i + zw(-0.3, 0.3)) / m * 6.283, d = v3(Math.sin(w), 0, Math.cos(w)), innen = i % 3 === 0; this._gas(M.clone().addScaledVector(d, innen ? 0.2 : R * 0.35).setY(M.y + h * (innen ? 0.98 : zw(0.76, 0.9))), { v: d.clone().multiplyScalar(R * (innen ? 0.35 : 1.0)).setY(innen ? 0.8 : 0.15), luft: 1.5, leben: zw(1.9, 2.7), groesse: [h * 0.12, h * zw(0.24, 0.31)], deck: 0.7, glut: zw(0.8, 1.2), glutAb: 1.0, auftrieb: -0.12, ein: 0.16, warte: zw(0.2, 0.3), halt: true }); }
    this._weltBei(0.3, () => { for (let i = 0; i < 90 * n; i++) { const w = zuf() * 6.28, r = R * Math.sqrt(zuf()); this.funken.setzen({ p: M.clone().add(v3(Math.sin(w) * r, h * zw(0.75, 1), Math.cos(w) * r)), v: v3(Math.sin(w) * 1.2, zw(-0.6, 0.8), Math.cos(w) * 1.2), leben: zw(1.6, 3), farbe: E.funken, breite: zw(0.01, 0.02), schwer: 0.1, luft: 1.6 }); } });
  },

  // ========== Schwarzwasser: das Meer steht kopf ==========
  _meerWeg() { const m = this.gest.meer; m.frei = true; m.mesh.visible = false; m.wem = null; },
  // Wen die Flut trifft (Bogen vom Helden bis hinter die Mitte, wie bisher) und wann: zeit(d, p) s nach dem Ruck, die Welle läuft von M nach außen
  _meerZone(F, M, r) { const x = M.x - F.x, z = M.z - F.z, r0 = klemm(Math.hypot(x, z) + r * 0.9, 8, 34); return { richtung: Math.atan2(x, z), halb: Math.asin(Math.min(0.85, (r + 1) / r0)), r0, zeit: (d, p) => Math.min(1.2, MEER_FALL + (p ? Math.hypot(p.x - M.x, p.z - M.z) : 0) / MEER_TEMPO) }; },
  _wal(o) { return this.gest.wal.neu({ leben: 9, leucht: 1, d: [0, 0, 0, 1], ...o }); },
  _meerUlti(Z, F, M, r, dauer) {
    const S = this.gest.meer, U = S.U, wem = {}, dist = Math.hypot(M.x - F.x, M.z - F.z), G = this._gang(F, M, 9), C = G?.C ?? M, H = Math.min(klemm(dist * 0.36 + 2.2, 4.3, 6.2), G ? G.hoch - 0.7 : 99), R = Math.min(Math.min(7.5, r * 0.85) * this._schlicht(0.72) * this._ms(0.3), G ? 2.6 : 99), E = this.element; S.wem = wem; S.frei = false; S.mesh.visible = true;
    Z.h.flut = { m: F.clone(), ...this._meerZone(F, M, r) };
    Z.meer = { wem, H, R, C, G }; const L = this.licht('#2fb6cc', 12);
    this.lauf((e, dt) => {
      if (S.wem !== wem) { L.aus(); return false; } if (Z.h.weg && !Z.entladen) { L.aus(); this._meerWeg(); return false; } if (Z.entladen) { L.aus(); return false; }
      const u = glatt(e.t / (dauer * 0.8)); U.mitte.value.set(C.x, C.y + H + 0.5 - 0.5 * u, C.z); U.radius.value = Math.max(0.05, R * Math.pow(aus(e.t / (dauer * 0.75)), 0.8)); U.tief.value = 0.15 + 0.85 * u; U.trichter.value = 1.5 * glatt((e.t - 1.1) / 1.0); U.sturz.value = 0.35 * glatt((e.t - dauer + 0.35) / 0.35); U.alpha.value = glatt(e.t / 0.25); U.licht.value = 1; U.unruhe.value = 1 + 0.7 * u;
      L.setzen(v3(C.x, C.y + H * 0.55, C.z), 9 * u * this.nachtF());
      // Regen fällt nach oben: aus Boden und Pfützen, rund um den Helden und unter dem Meer
      if (dt > 0) for (let i = this.anzahl(e, 'r', 60 + 230 * u, dt); i > 0; i--) { const vorn = zuf() < 0.68, m = vorn ? C : F, rr = Math.sqrt(zuf()) * (vorn ? R * 0.95 : 3.4), w = zuf() * 6.28, q = this._aufBoden(m.x + Math.sin(w) * rr, m.y, m.z + Math.cos(w) * rr), h = vorn ? H - 0.4 : 3.2, v = zw(3.2, 6); this.tropfenH.setzen({ p: q.setY(q.y + 0.03), v: v3(vorn ? -Math.sin(w) * rr * 0.12 : 0, v, vorn ? -Math.cos(w) * rr * 0.12 : 0), leben: h / v, farbe: zuf() < 0.35 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.03, 0.05) : zw(0.012, 0.02), schwer: -0.25, luft: 0, streck: 0.06 }); }
      if (dt > 0) for (let i = this.anzahl(e, 'k', 5 * u, dt); i > 0; i--) { const rr = Math.sqrt(zuf()) * R, w = zuf() * 6.28, q = this._aufBoden(C.x + Math.sin(w) * rr, C.y, C.z + Math.cos(w) * rr); this.wasser.kronen.setzen({ p: q, groesse: zw(0.35, 0.7), breit: 1.1, dauer: 0.7, deck: 0.8, held: true }); }
    });
    this._pfuetze(C, R * 0.9, 4, { schaum: 0.3 }); this.ton('gurgeln', { dauer: 2.2, gain: 0.25 }); this.ton('woge', { dauer: 2.4, gain: 0.35 }); this.ton('rumpeln', { dauer: 2.2, gain: 0.3 });
  },
  // Ruck: der Wal bricht durch die Fläche, das Meer stürzt hinterher und läuft als Ringwelle aus. Aufschlag nach MEER_FALL s
  _meerLos(Z, M, F, r) {
    const S = this.gest.meer, U = S.U, m = Z.meer, E = this.element; if (!this.datei('wasser_ulti', { p: M })) { this.ton('woge', { dauer: 1.8, gain: 0.55 }, M); this.ton('rumpeln', { dauer: 2.2, gain: 0.6 }, M); this._weltBei(MEER_FALL, () => { this.ton('platsch', { gross: 1, gain: 0.9 }, M); this.ton('druck', {}, M); }); }
    if (!m || S.wem !== m.wem) return; M = m.C; const R = this._rang(), { H, R: R0, wem, G } = m, T0 = MEER_FALL, g = Math.min(1.9 * this._schlicht(0.8) * this._ms(0.7), G ? G.halb * 0.8 : 99), zu = G?.zu ?? v3(M.x - F.x, 0, M.z - F.z).normalize(), quer = G ? zu : v3(zu.z, 0, -zu.x);   // enge Räume: der Wal springt den Gang entlang, quer steckte er in den Wänden
    // Aus dem Aufschlag springt ein Wal: steil hoch, dreht sich in der Luft, fällt zurück. Quer zum Blick, damit man ihn im Profil sieht. h: Scheitel (m), weit: halbe Sprungweite
    const sprung = (gr, seite, warte, h, weit, vor) => {
      if (G) h = Math.min(h, Math.max(0.6, G.hoch - 0.5 * gr - 0.3)); if (Math.hypot(M.x - F.x, M.z - F.z) < 5) vor = Math.abs(vor) + 1.2;   // Ziel direkt am Helden: alle Wale dahinter, sonst springt einer dicht vor der Kamera
      const c = M.clone().addScaledVector(zu, vor), v = v3(), a = v3(), alt = v3(), T1 = 1.15 + 0.1 * h / 3, by = M.y - 0.7 * gr, ort = (u, q) => { q.copy(c).addScaledVector(quer, seite * (1 - 2 * u) * weit); q.y = by + (h + 0.7 * gr) * 4 * u * (1 - u); return q; }; let platsch = false; ort(-0.02, alt);
      this._wal({ p: alt, g: gr, warte, leben: T1 + 0.1, d: [0.2, 0, 0, 1], tu: (s, dt) => {
        const u = s.t / T1; ort(u, a); v.subVectors(a, alt); if (dt > 0 && v.lengthSq() > 1e-7) this._nachVorn(s.q, v, seite * -0.9 * glatt((u - 0.15) / 0.6)); alt.copy(a); s.p.copy(a); s.d[0] = 0.5 - 0.75 * glatt(u * 1.3) + 0.7 * glatt((u - 0.55) / 0.4); s.d[1] = 0.45 * Math.sin(s.t * 9);
        if (dt > 0) for (let i = this.anzahl(s, 'tr', 150 * gr, dt); i > 0; i--) { const q = a.clone().addScaledVector(v, -zw(0, 1.1) * gr / Math.max(1e-4, v.length()) * 0.9); this.tropfen.setzen({ p: q.add(v3(zw(-0.3, 0.3), zw(-0.35, 0.1), zw(-0.3, 0.3)).multiplyScalar(gr)), v: v.clone().multiplyScalar(0.35 / dt).add(v3(zw(-0.8, 0.8), zw(-1, 0.4), zw(-0.8, 0.8))), leben: zw(0.6, 1.1), farbe: zuf() < 0.5 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.03, 0.055) : zw(0.012, 0.022), schwer: 1.3, luft: 0.4, streck: 0.05, boden: M.y }); }
        if (u > 0.86 && !platsch) { platsch = true; const b = this._aufBoden(a.x, M.y, a.z); this._krone(b, 0.55 * gr, 1.5 * gr, { n: 60, schaum: 1, g: 0.5, blatt: false }); this._ringWelle(b, 0.9 * gr, 2.6 * gr, 0.4 * gr, 0.8, { kante: 0.35, teppich: false }); this.ton('platsch', { gross: 1, gain: 0.6 }, b); this.wackeln(6, b); }
      } });
    };
    sprung(g, 1, T0 - 0.06, 2.6 * this._schlicht(0.85) * this._ms(0.35), 1.9 * Math.sqrt(g / 2), 0.5); if (R > 1) sprung(g * 0.55, -1, T0 + 0.16, 2.2, 1.5, -1.8); if (R > 2) { sprung(g * 0.5, 1, T0 + 0.34, 2.8, 1.6, 2.6); sprung(g * 0.42, -1, T0 + 0.5, 1.9, 1.3, -2.6); }
    this.lauf((e, dt) => {
      if (S.wem !== wem) return false; const k = klemm((e.t - 0.06) / (T0 * 1.15), 0, 1); U.mitte.value.set(M.x, M.y + H - (H - 0.5) * k * k, M.z); U.radius.value = R0 * (1 - 0.12 * k); U.sturz.value = 0.35 + 2.4 * k * (1 - 0.6 * k); U.trichter.value = 1.5 + 2 * k; U.unruhe.value = 1.7 + 2 * k; U.alpha.value = 1 - glatt((k - 0.64) / 0.3);   // vergeht im Aufschlag: Am Boden schnitte das grobe Netz mit kantigem Rand ein
      if (dt > 0) for (let i = this.anzahl(e, 'g', 420, dt); i > 0; i--) { const w = zuf() * 6.28, rr = R0 * Math.sqrt(zuf()); this.tropfen.setzen({ p: v3(M.x + Math.sin(w) * rr, U.mitte.value.y - zw(0, 1), M.z + Math.cos(w) * rr), v: v3(0, -zw(6, 12), 0), leben: 0.5, farbe: E.funken, breite: zw(0.015, 0.04), schwer: 1.5, streck: 0.07, boden: M.y }); }
      if (k >= 1) { this._meerWeg(); return false; }
    }, true);
    this._weltBei(T0, () => {
      this.wackeln(20, M); this.nachbild?.stoss(0.5); this.blitzLicht(M.clone().setY(M.y + 2), '#49c6da', 22, 2.6, 10);
      { const h = Math.min(5.6 * this._schlicht(0.8) * this._ms(0.4), G ? G.hoch : 99); for (const [a, br, w] of [[1, 0.6, 0], [0.8, 0.9, 0.05], [0.62, 1.4, 0.1]]) this.wasser.kronen.setzen({ p: M, groesse: h * a, breit: br, dauer: 0.95, warte: w }); this._krone(M, 1.6 * this._ms(0.4), 0.55 * h, { n: 130, schaum: 3, g: 0.8, dauer: 1, blatt: false }); }
      this._ringWelle(M, 2.2, Math.max(6, r * 1.15), 1.15 * this._schlicht(0.8) * this._ms(0.4), 1.15, { kante: 0.4 }); { const dist = Math.hypot(M.x - F.x, M.z - F.z); if (dist > r * 1.1) this._ringWelle(M, 1, dist * 0.92, 1.1, 1.3, { kante: 0.35, richtung: Math.atan2(F.x - M.x, F.z - M.z), breite: 0.6 }); }   // zurück zum Helden
      if (R > 1) this._weltBei(0.22, () => this._ringWelle(M, 1.6, Math.max(4.5, r * 0.8), 0.8, 1, { kante: 0.4, teppich: false }));
      // wenig Nebel: große durchsichtige Ballen kosten am Handy am meisten
      const nk = 7;
      for (let i = 0; i < nk; i++) { const w = i / nk * 6.283 + zw(-0.2, 0.2), q = this._aufBoden(M.x + Math.sin(w) * R0 * 0.6, M.y, M.z + Math.cos(w) * R0 * 0.6); this._weltBei(0.02 * i, () => this._krone(q, 0.9, zw(1.8, 3), { n: 30, schaum: 0, g: 0.6, dauer: 0.8, blatt: false })); }
      this._wKlumpen(M.clone().setY(M.y + 0.6), 90, { richtung: OBEN, buendel: 0.35, v0: 4, v1: 12, breite: 0.07, l0: 0.8, l1: 1.5, boden: M.y }); for (let i = 0; i < 4; i++) this._spruehnebel(M.clone().add(v3(zw(-2, 2), 0.8, zw(-2, 2))), 1.8, 1); this._pfuetze(M, Math.min(9, r * 1.1), 16);
    });
  },

  // ========== Grabeserde: versunkene Kathedrale ==========
  // Bauteil: form 0 Pfeiler, 1 Bogen, 2 Fiale, 3 Giebel, 4 Rippe. p Fuß, q Drehung, g Größe, steigt um tief m aus dem Boden
  _bauteil(form, p, q, g, { warte = 0, held = false, auf = 0.45, tief = g[1], leucht = 1.3, leben = 60 } = {}) {
    const b = p.clone(), s = this.erd.gotik.setzen({ held, p: b.clone().setY(b.y - tief * 1.05), q, groesse: g, form, halt: true, leben, warte, leucht, sinken: 0.01, saat: 1 }); s.fuss = b; s.qa = q.clone(); s.tief = tief * 1.05; s.hoch = g[1]; s.auf = auf; return s;
  },
  // Kathedrale am Ort M, Blick vom Helden (dir) aus: Giebel hinter den Zielen, Pfeilerpaare davor, Rippen spannen sich darüber
  _dom(Z, F, M, dauer) {
    const gang = this._gang(F, M, 9, 5.2); if (gang) M = gang.C;   // enge Räume: mitten im Gang, schmaler, vor dem Helden und vor der Kamera, die anfangs 2,3 m vor ihm steht
    const zu = gang?.zu.clone() ?? v3(M.x - F.x, 0, M.z - F.z); if (zu.lengthSq() < 0.01) zu.set(0, 0, 1); zu.normalize(); const quer = v3(zu.z, 0, -zu.x), az = Math.atan2(zu.x, zu.z), k0 = Math.min(this._schlicht(0.92) * this._ms(0.32), Math.max(0.55, (Math.hypot(M.x - F.x, M.z - F.z) - 0.8) / 3)), k = Math.min(k0 * this._platz(this._aufBoden(M.x, M.y, M.z), 5.9 * k0), gang ? (gang.halb + 0.3) / 2.64 : 99), R = this._rang(), D = Z.dom = { L: [], fenster: [], M, zu, quer, k, held: true };
    const ort = (x, z) => this._aufBoden(M.x + quer.x * x + zu.x * z, M.y, M.z + quer.z * x + zu.z * z), qy = w => dreh(OBEN, w), dazu = (s, art, x, z) => { s.art = art; s.x = x; s.z = z; D.L.push(s); return s; };
    const gz = 2.9 * k, gh = 5.9 * k; D.giebel = dazu(this._bauteil(3, ort(0, gz), qy(az + Math.PI), [1.95 * k, gh, 0.75 * k], { held: true, warte: 0.35, auf: 1.0, leucht: 1.5 }), 'giebel', 0, gz);
    const reihen = [[0.6], [0.9, -1.7], [1.2, -0.7, -2.6], [1.4, -0.6, -2.6]][R], hb = 2.25 * k, ph = 3.3 * k;
    reihen.forEach((z, j) => { for (const s of [-1, 1]) {
      const w = 0.1 + 0.4 * (reihen.length - 1 - j) + 0.08 * (s + 1), P = ort(s * hb, z * k); dazu(this._bauteil(0, P, qy(az + zw(-0.06, 0.06)), [0.78 * k, ph, 0.78 * k], { held: true, warte: w, auf: 0.5 }), 'pfeiler', s, z);
      // Rippe: vom Kapitell zum Scheitel über der Mitte (Achse +X zeigt nach innen)
      const c = P.clone().setY(P.y + ph * 0.955), q = qy(az + (s > 0 ? Math.PI : 0)), r = dazu(this._bauteil(4, c, q, [hb, 1.75 * k, 0.42 * k], { held: true, warte: w + 0.28, auf: 0.5, tief: ph + 1.2 }), 'rippe', s, z); r.tief = ph + 1.4;
    } });
    if (R > 0) for (const s of [-1, 1]) dazu(this._bauteil(2, ort(s * 2.95 * k, gz - 0.2), qy(az), [0.62 * k, (4.4 + 0.8 * R) * k, 0.62 * k], { held: true, warte: 0.75 + 0.1 * s, auf: 0.7 }), 'fiale', s, gz);
    if (R > 1) for (const s of [-1, 1]) for (const z of R > 2 ? [0.4, -1.6] : [0.25]) dazu(this._bauteil(1, ort(s * (hb + 0.35), z * k), qy(az + Math.PI / 2), [0.95 * k, 3.5 * k, 0.5 * k], { held: true, warte: 1.0 + 0.1 * s, auf: 0.6 }), 'bogen', s, z);
    if (R > 2) for (const s of [-1, 1]) dazu(this._bauteil(2, ort(s * 2.6 * k, -3.4 * k), qy(az), [0.6 * k, 4.4 * k, 0.6 * k], { held: true, warte: 1.25, auf: 0.6 }), 'fiale', s, -3.4);
    for (const s of D.L) { const los = -s.t; this.bei(los, () => { const b = this._erdBoden(s.fuss.clone().setY(M.y + 0.5)); if (s.art === 'giebel' || s.art === 'pfeiler') this.erd.risseH.setzen({ p: b, radius: s.art === 'giebel' ? 2.6 * k : 1.3 * k, dauer: dauer + 3, auf: 0.3, flaeche: 0.6, glut: 1, kuehl: 3 }); if (s.art !== 'rippe') { this._stoss(b, (s.art === 'giebel' ? 2.2 : 1.3) * k, { held: true, staub: 0.6 }); this._krumenRegen(b.clone().setY(b.y + 0.1), 14, { f: this.erd.krumenH, richtung: OBEN, buendel: 0.5, v0: 2, v1: 6, boden: b.y }); } }); }
    // Rosette und Portal glühen von innen auf, sobald der Giebel steht
    const gl = this.gest.fenster, mitte = (y, sc, art, wh) => gl.neu({ p: ort(0, gz), q: qy(az + Math.PI), g: v3(sc[0], sc[1], 1), held: true, leben: 60, warte: 0.35, leucht: 0, d: [0, art, 0, 0], y, tu: s => { const G = D.giebel; s.p.y = G.p.y + y * gh; s.leucht = s.zu ? s.leucht : 1.15 * glatt((s.t - 0.8) / 0.7); } });
    D.fenster = [mitte(3.45 / 6, [2.02 * k * 0.975, 2.02 * gh / 6, 1], 0), mitte(1.32 / 6, [1.5 * k * 0.975, 2.5 * gh / 6, 1], 1)].filter(Boolean);
    const Li = this.licht('#ff6a22', 9 * k); this.ton('grollen', { dauer: dauer + 0.3, gain: 0.4 }); this.ton('geroell', { dauer: Math.min(2, dauer), gain: 0.25 });
    this.lauf((e, dt) => {
      if (Z.h.weg && !Z.entladen) { for (const s of D.L) s.t = s.leben; for (const f of D.fenster) f.weg = true; Li.aus(); return false; } if (Z.entladen) { Li.aus(); return false; }
      for (const s of D.L) { const t = Math.max(0, s.t), h = 1 - Math.pow(1 - klemm(t / s.auf, 0, 1), 2.2), ruck = t < s.auf ? 0.02 * Math.sin(t * 70) : 0; s.p.copy(s.fuss); s.p.y -= s.tief * (1 - h); s.p.x += quer.x * ruck; s.p.z += quer.z * ruck; }
      Li.setzen(ort(0, gz - 1.1 * k).add(v3(0, 2.6 * k, 0)), 10 * glatt((e.t - 1.2) / 0.7) * this.nachtF()); if (dt > 0 && zuf() < 24 * dt) { const q = ort(zw(-1, 1) * hb, zw(-2.4, 2.6) * k); this._staubWolke(q, 1, { b: this.ballenH, g: 0.8, boden: q.y }); }
      if (dt > 0 && zuf() < 0.2) this.wackeln(1.5, M);
    });
  },
  // Ruck: der Giebel kippt auf die Ziele, Pfeiler stürzen nach innen, Rippen fallen, alles zerbricht zu Brocken
  _domSturz(Z) {
    const D = Z.dom; if (!D) return; const { M, zu, quer, k } = D, A = this.erd;
    for (const f of D.fenster) { f.zu = true; f.held = false; f.tu = (s, dt) => { s.d[0] = 0.25 + s.x0 * 1.6; s.x0 += dt * 2.2; s.leucht = 3 * Math.exp(-s.x0 * 2); if (s.x0 > 0.6) return false; }; f.x0 = 0; }
    { const m = D.giebel.fuss.clone().setY(D.giebel.fuss.y + 3.4 * k); this.funkenRegen(m, 70, { richtung: zu.clone().negate(), buendel: 0.5, v0: 3, v1: 11, l0: 0.5, l1: 1.4, schwer: 0.7, breite: 0.026, boden: M.y }); }
    const brechen = (s, ende) => { for (let i = 0, n = s.art === 'giebel' ? 12 : s.art === 'rippe' ? 1 : 3; i < n; i++) { const q = s.fuss.clone().lerp(ende, (i + zuf()) / n).addScaledVector(quer, s.art === 'giebel' ? zw(-1.6, 1.6) * k : 0); q.y = Math.max(q.y, M.y) + 0.25; A.brocken.setzen({ p: q, v: v3(zw(-2.5, 2.5), zw(1.5, 4.5), zw(-2.5, 2.5)), groesse: zw(0.16, 0.4) * k, leben: zw(3, 4.5), sinken: 0.8, prall: 0.25, boden: this._bodenY(q.x, q.z, M.y + 1), leucht: zuf() < 0.5 ? zw(1, 2) : 0, kuehl: 1.4 }); }
      const b = this._erdBoden(ende.clone().setY(M.y + 1)); if (s.art !== 'rippe') this._stoss(b, (s.art === 'giebel' ? 2.6 : 1.4) * k); this._staubWolke(b, s.art === 'giebel' ? 7 : 2, { g: 1.5 * k, boden: b.y }); this._splitterRegen(b.clone().setY(b.y + 0.2), s.art === 'giebel' ? 22 : 5, { v0: 2, v1: 7, boden: b.y }); this.ton('fels', { gross: s.art === 'giebel' ? 1 : 0, gain: s.art === 'giebel' ? 0.7 : 0.25 }, b); };
    D.L.forEach((s, i) => {
      if (s.t >= s.leben) return; const n = s.art === 'giebel' ? v3(-zu.x, 0, -zu.z) : s.art === 'rippe' ? v3(0, 0, 0) : v3(M.x - s.fuss.x, 0, M.z - s.fuss.z).normalize(), achse = v3(n.z, 0, -n.x), T1 = s.art === 'giebel' ? DOM_FALL : s.art === 'rippe' ? 0.34 : zw(0.3, 0.42), warte = s.art === 'giebel' ? 0 : zw(0, 0.1), ruhe = zw(0.7, 1.1), q0 = s.q.clone(), p0 = s.p.clone(), w = v3(zw(-2, 2), 0, zw(-2, 2)); let da = false;
      this.lauf((e, dt) => {
        const t = e.t - warte; if (t < 0) return; const u = klemm(t / T1, 0, 1), f = u * u;
        if (s.art === 'rippe') { s.p.copy(p0); s.p.y = p0.y - (p0.y - M.y - 0.1) * f; s.q.copy(q0).premultiply(_q.setFromAxisAngle(_p.copy(w).normalize(), w.length() * f * 0.5)); }
        else s.q.copy(q0).premultiply(_q.setFromAxisAngle(achse, f * (s.art === 'giebel' ? 1.5 : 1.45)));
        if (u >= 1 && !da) { da = true; const ende = s.art === 'rippe' ? s.p.clone() : s.fuss.clone().addScaledVector(n, s.hoch * 0.75); brechen(s, ende); if (s.art === 'giebel') { this.wackeln(20, M); this.nachbild?.stoss(0.5); this._erdRing(M, 20, 7, { g: 1.4, r0: 1.5 }); } }
        if (u >= 1) { s.p.y -= dt * 0.9 * k * glatt((t - T1 - 0.25) / 0.3); if (t > T1 + ruhe) { s.t = s.leben; return false; } }
      }, true);
    });
  },

  // ========== Blut: das Herz ==========
  // Schlagkurve: 0..1 nach dem Schlag
  _schlag(t) { return t < 0 ? 0 : t < 0.09 ? glatt(t / 0.09) : Math.exp(-(t - 0.09) * 8); },
  _herzUlti(Z, F, M, ziele, dauer) {
    const G = this._gang(F, M, 9), S = Math.min(2.0 * this._schlicht(0.78) * this._ms(0.45), G ? Math.min(G.halb, 0.42 * G.hoch) : 99), zu = G?.zu ?? v3(M.x - F.x, 0, M.z - F.z); if (zu.lengthSq() < 0.01) zu.set(0, 0, 1); zu.normalize();
    const dist = Math.hypot(M.x - F.x, M.z - F.z), hC = klemm(dist * 0.18 + 1.6 + 0.55 * S, 2.6, 5), C = G ? G.C.clone().setY(G.C.y + Math.min(hC, G.hoch - 0.6 * S - 0.15)) : v3(M.x, M.y + hC, M.z), az = Math.atan2(zu.x, zu.z), TK = TAKT.herz, E = this.element, L = this.licht(E.lichtHell, 11), H = Z.herz = { C, S, az, U: 0, tubes: [] };
    const stand = (t, s) => { let z = 0, n = 0; for (const x of TK) if (t >= x) { n++; z = Math.max(z, this._schlag(t - x)); } H.voll = n / TK.length; const g = S * (0.42 + 0.12 * n) * glatt((t + 0.1) / 0.35); s.d[0] = z; s.d[1] = H.voll * 0.8; s.g.setScalar(Math.max(0.001, g * (1 + 0.06 * z))); s.p.copy(C); s.p.y += 0.08 * Math.sin(t * 2.1) + 0.05 * z; H.puls = z; H.g = g; };
    H.s = this.gest.herz.neu({ p: C, q: dreh(OBEN, az + Math.PI + 0.35), g: 0.001, held: true, leben: 60, leucht: 1, d: [0, 0, 0, 0], tu: s => { if (!Z.entladen) stand(s.t, s); if (Z.h.weg && !Z.entladen) return false; } });
    // Gefäße: aus den Zielen (sonst aus dem Boden) hinauf ins Herz, jeder Schlag schickt einen Bauch Blut nach oben
    const vorn = Z.vorn = ziele.filter(z => { const p = z.folgen(); return (p.x - F.x) * zu.x + (p.z - F.z) * zu.z > 1.5 && Math.hypot(p.x - M.x, p.z - M.z) < 8; }), enden = vorn.slice(0, 5).map(z => () => z.folgen().clone()); for (let i = enden.length; i < 3 + this._rang(); i++) { const w = i * 2.4 + 0.6, m = G?.C ?? M, r = G ? Math.min(2.6, G.halb * 0.85) : 2.6, q = this._aufBoden(m.x + Math.sin(w) * r, m.y, m.z + Math.cos(w) * r); enden.push(() => q); }
    enden.slice(0, 7).forEach((ende, i) => { if (this.wasser.straenge.filter(x => x.frei).length < 2) return; const s = this.wasser.nimm('straenge'), w = i * 1.9, r0 = 0.055 * this._ms(0.5) * this._schlicht(0.8); s.U.fluss.value = 4; s.U.kante.value = 0.1; H.tubes.push(s);
      this.lauf(e => { if (Z.entladen || Z.h.weg && !Z.entladen) { this.wasser.gib(s); return false; } const a = ende(), g = H.g ?? 0.1, b = C.clone().add(v3(Math.sin(w) * 0.16 * g, -0.28 * g, Math.cos(w) * 0.16 * g)), m = a.clone().lerp(b, 0.45).add(v3(Math.sin(w + e.t * 1.3) * 0.5, -0.35, Math.cos(w + e.t * 1.1) * 0.5)); let ph = 9; for (const x of TK) if (e.t >= x - 0.42) ph = (e.t - x + 0.42) / 0.42; s.form([a, a.clone().lerp(m, 0.55).add(v3(0, 0.25, 0)), m, b.clone().add(v3(0, -0.25 * g, 0)), b], u => r0 * (1 + 1.5 * Math.exp(-Math.pow((u - ph) / 0.075, 2)))); s.U.bis.value = Math.min(1.05, (e.t + 0.02) / 0.4 + i * -0.08); s.U.von.value = 0; }); });
    TK.forEach((t, i) => this.bei(t, () => { if (Z.entladen || Z.h.weg) return; this.ton('pochen', { gain: 0.5 + 0.12 * i }, C); this.wackeln(3 + 1.6 * i, M); const n = 10 + 5 * i; for (let j = 0; j < n; j++) { const d = v3(zw(-1, 1), zw(-1, 0.3), zw(-1, 1)).normalize(); this.tropfenH.setzen({ p: C.clone().addScaledVector(d, 0.35 * (H.g ?? 1)), v: d.multiplyScalar(zw(1, 3)), leben: zw(0.6, 1), farbe: E.ausbruchFunken, breite: zw(0.014, 0.034), schwer: 1.1, luft: 0.6, streck: 0.06, boden: M.y }); } this._blutadern(this._erdBoden(M), 1.8 + 0.8 * i, { dauer: 2.4, glut: 0.2, tempo: 5 }); }));
    this.lauf(e => { if (Z.entladen || Z.h.weg) { L.aus(); return false; } L.setzen(C.clone().addScaledVector(zu, -0.9 * (H.g ?? 1)), (3 + 9 * (H.puls ?? 0)) * glatt(e.t / 0.4) * this.nachtF()); });
    this._mondAuf(F, dauer + 1.6);
  },
  // Ruck: die Faust drückt zu, das Herz platzt, Blut regnet, Stränge kehren zum Helden zurück
  _herzLos(Z, M, F, ziele, zu) {
    const H = Z.herz, E = this.element; if (!this.datei('blut_ulti', { p: M })) { this.ton('woge', { dauer: 1.2, gain: 0.35 }, M); this.ton('druck', {}, M); this.ton('platsch', { gross: 1, gain: 0.7 }, M); } if (!H?.s) return; const { C, S, s } = H, R = this._rang(), g0 = s.g.x, t0 = s.t; s.held = false;
    s.tu = x => { const t = x.t - t0, k = glatt(t / 0.1); x.d[0] = 1; x.d[1] = 1.2 * k + 0.6; x.g.set(g0 * (1 - 0.3 * k), g0 * (1 + 0.12 * k), g0 * (1 - 0.3 * k)); if (t > 0.1) { const u = (t - 0.1) / 0.2; x.g.setScalar(g0 * (0.8 + 0.45 * aus(u))); x.d[2] = 0.3 + 0.8 * u; if (u > 1) return false; } };
    this._weltBei(0.1, () => {
      const b = this._erdBoden(M); this.wackeln(16, M); this.nachbild?.stoss(0.6); this.blitzLicht(C, E.lichtHell, 40, 4, 12);
      for (let i = 0; i < 220; i++) { const d = v3(zw(-1, 1), zw(-0.7, 1), zw(-1, 1)).normalize(); this.tropfen.setzen({ p: C.clone().addScaledVector(d, 0.3 * S), v: d.multiplyScalar(zw(2, 10)), leben: zw(0.8, 1.7), farbe: E.ausbruchFunken, breite: zuf() < 0.3 ? zw(0.045, 0.085) : zw(0.016, 0.035), schwer: 1.5, luft: 0.5, streck: 0.06, boden: M.y }); }
      for (let i = 0; i < 9 + 3 * R; i++) this.wasser.schlaege.setzen({ p: C.clone().add(v3(zw(-0.5, 0.5), zw(-0.5, 0.5), zw(-0.5, 0.5)).multiplyScalar(S * 0.7)), groesse: zw(1.8, 3.2) * S * 0.7, dauer: zw(0.45, 0.65), v: v3(zw(-1.5, 1.5), zw(-1, 1.5), zw(-1.5, 1.5)) });
      this._weltBei(0.2, () => { this._krone(b, 1.2 * this._ms(0.5), 2.4 * this._ms(0.4), { n: 70, schaum: 1, g: 0.7, dauer: 0.9, blatt: false }); this._ringWelle(b, 1.7, 4.2 * this._schlicht(0.7) * this._ms(0.5), 0.9 * this._ms(0.4), 0.9, {}); this._pfuetze(b, 3.4 * this._ms(0.4), 16); });
      this._blutadern(b, 6.5, { dauer: 5, glut: 0.24, tempo: 2.4 });
      const vorn = Z.vorn ?? [], n = Math.max(4 + 2 * R, Math.min(6, vorn.length)); for (let i = 0; i < n; i++) this.bei(0.12 + 0.07 * i, () => { const z = vorn[i]?.folgen?.() ?? C.clone().add(v3(zw(-1, 1), zw(-0.6, 0.6), zw(-1, 1)).multiplyScalar(S * 0.6)); this._blutStrang(z.clone(), zu, { r: 0.026 + 0.004 * R, flug: 0.5, lang: 0.6, bogen: 0.8, welt: false }); });
    });
    ziele.forEach((z, i) => this._weltBei(0.12 + i * 0.04, () => {
      const p = z.folgen().clone(), by = this._bodenY(p.x, p.z, p.y - 1.2), b = v3(p.x, by, p.z); this._krone(p.clone().setY(p.y - 0.1), 0.25, 1.3, { n: 40, schaum: 3, blatt: false, g: 0.5 }); this._wKlumpen(p, 16, { richtung: v3(0, 1, 0), buendel: 0.4, v0: 2.5, v1: 6.5, boden: by });
      this.wasser.schlaege.setzen({ p, groesse: zw(1.5, 2), dauer: 0.5, v: v3(0, 1.2, 0) }); this._pfuetze(b, 0.9, 12); this.ton('platsch', { gain: 0.3 }, p);
    }));
  },
};
// Schwarzwasser: vom Ruck bis das Meer aufschlägt; Grabeserde: bis der Giebel auf die Ziele kracht (Treffer in waffen.js richten sich danach)
export const MEER_FALL = 0.36, DOM_FALL = 0.4, MEER_TEMPO = 11;
