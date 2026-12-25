// Stufen am Zauber erkennen: auf Stufe 1 ist ein Zauber schlicht, danach kommt auf den Stufen mit neuen Rüstungsteilen (element56_daten.js) je ein Teil dazu.
//   4  Einschlag: erstes Zeichen des Elements (Federkranz, Glasblüten, Pilze, Säule, Fialen, Herz)
//   6  ein Begleiter kreist um die Kugel (Rabe, Scherbe, Pilz, Walkalb, Stein, Blutkugel; ab 10 zwei, ab 12 drei)
//   8  Einschlag: zweites Zeichen, ein weiter Kranz
//   10 zwei Wächter brechen neben dem Helden auf, wenn er zaubert (ab 12 doppelt so groß)
//   12 Einschlag: Meisterform (großer Rabe, Glasblitz aus dem Himmel, Sporenpilze, springender Wal, Kirchengiebel, großes Herz)
// Nur Bild: Radius, Schaden und Zeiten bleiben gleich. Fast alles sind feste Körper aus den Vorräten (gestalten.js): die kosten am Handy kaum Bildfläche.
// Nicht gespiegelt: gerufen aus Zaubern, die selbst gespiegelt werden, die Stufe reist mit (netz/spiegel.js).
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, STUFENBILD)
import * as T from 'drei';
import { zuf, zw } from './teilchen.js?v=n0.130';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
const SCHRITT = { 2: 1, 3: 2, 4: 3, 6: 4, 8: 5, 10: 6, 12: 7 };   // Stufe -> Schritt (schrittVon in element56_daten.js)

// Zeichen im Einschlag. b: Bodenpunkt, g: Größe (1 = geladene Kugel), R: 1 ab Stufe 4, 2 ab 8, 3 ab 12, klein: getippte Kugel und Kettenziele
const ZEICHEN = {
  schwarzfeuer(b, g, R, klein) {   // Federn im Boden, dann der Rabe, auf 12 der große mit seinem Schwarm
    this._federnStecken(b, klein ? 4 : 8, { r0: 1.2 * g, r1: 2.1 * g, h: 0.95 * g, dauer: 1.5, warte: 0.05 });
    if (R > 1) { this._federnStecken(b, klein ? 5 : 11, { r0: 2 * g, r1: 3.1 * g, h: 1.15 * g, dauer: 1.8, warte: 0.09, offen: true }); if (R < 3) this._rabeAuf(b, 1.7 * g, { hoch: 2.1 * g, warte: 0.08 }); }
    if (R > 2) {
      this._rabeAuf(b, 2.6 * g, { hoch: this._sicht(b, 2.9 * g), warte: 0.08, leben: 1.6 }); this._rabenStieben(b.clone().setY(b.y + 0.6 * g), klein ? 5 : 11, { weit: 4.4 * g, hoch: 3.4 * g, spann: 0.42 * g, leben: 1.6, r0: 0.4, warte: 0.1 });
      for (let i = 0; i < 2; i++) this.feld.setzen({ p: b.clone().add(v3(zw(-0.2, 0.2) * g, 0, zw(-0.2, 0.2) * g)), hoehe: (3.6 - 0.9 * i) * g, breit: zw(0.42, 0.52), dauer: 1 + 0.2 * i, ein: 0.1, aus: 0.5, warte: 0.06 * i });
    }
  },
  dunkelblitz(b, g, R, klein) {   // Glasblüten rundum, auf 12 steht ein Blitz aus Glas bis in den Himmel
    this._rund(b, klein ? 2 : 4, 1.15 * g, (p, i) => this._weltBei(0.05 + 0.03 * i, () => this._glasblume(p, 0.85 * g, { n: 5, steht: 0.4 })));
    if (R > 1) { this._rund(b, klein ? 3 : 6, 2.2 * g, (p, i) => this._weltBei(0.1 + 0.04 * i, () => { this._glasblume(p, 1.15 * g, { n: 6, steht: 0.5 }); this._figur(p, 0.8 * g, { glut: 1.3, glutDauer: 0.6 }); }), true); this._bodenBoegen(b, klein ? 3 : 6, 1.2 * g, 2.6 * g, { breite: 0.8, leben: 0.4 }); }
    if (R > 2) { const o = b.clone().add(v3(zw(-1.6, 1.6), 8.5 * Math.max(0.6, g), zw(-1.6, 1.6))); this._glasblitz(o, b, { dick: 0.42 * g, n: klein ? 6 : 8, wild: 0.13, aeste: klein ? 2 : 4, steht: 0.75, kraft: 4, leucht: 0.9 }); this._figur(b, 2.6 * g, { glut: 1.5, glutDauer: 1 }); }
  },
  pesthauch(b, g, R, klein) {   // Pilze schießen rundum auf und platzen, auf 12 hohe Sporenpilze
    this._pilzkranz(b, klein ? 3 : 6, 1.25 * g, 0.85 * g, { warte: 0.05, steht: 0.7 });
    if (R > 1) { this._pilzkranz(b, klein ? 4 : 9, 2.2 * g, 1.15 * g, { warte: 0.12, steht: 0.85, offen: true }); if (!klein) this._schwarm({ p: b.clone().setY(b.y + 1.4 * g), r: 1.5 * g, hoehe: 0.6, n: 0.6, tempo: 1.8, dauer: 1.6, ein: 0.1 }); }
    if (R > 2) this._rund(b, klein ? 1 : 3, klein ? 0 : 1.5 * g, (p, i) => { this._pilz(p, 2.7 * g, { warte: 0.14 + 0.1 * i, steht: 0.75, platzt: true }); this._weltBei(0.9 + 0.1 * i, () => this._sporenpilz(p, 2.1 * g, { n: klein ? 0.2 : 0.3 })); }, true);
  },
  schwarzwasser(b, g, R, klein) {   // Säulen schießen hoch, hängen und stürzen, auf 12 springt der Wal
    this._rund(b, klein ? 2 : 3, 1.1 * g, (p, i) => this._saeule(p, 2.1 * g, 0.42 * g, { warte: 0.05 + 0.05 * i, haengt: 0.3 }));
    if (R > 1) this._rund(b, klein ? 3 : 6, 2.2 * g, (p, i) => this._saeule(p, zw(2.6, 3.3) * g, 0.5 * g, { warte: 0.14 + 0.05 * i, haengt: 0.32 }), true);
    if (R > 2) this._walSprung(b, { g: 1.5 * g, h: this._sicht(b, 3.3 * g), weit: 1.9 * g, seite: zuf() < 0.5 ? 1 : -1, warte: 0.1 });
  },
  grabeserde(b, g, R, klein) {   // Fialen, dann Maßwerkbögen, auf 12 bricht ein ganzer Giebel mit Rosette aus dem Krater
    this._fialen(b, klein ? 2 : 4, 1.15 * g, 1.75 * g, { warte: 0.04 });
    if (R > 1) { this._rund(b, klein ? 2 : 4, 1.9 * g, (p, i, w) => this._bogenAuf(p, 2.5 * g, { dreh: w, warte: 0.1 + 0.05 * i }), true); this._fialen(b, klein ? 2 : 5, 2.6 * g, 2.3 * g, { warte: 0.18, kipp: 0.24 }); }
    if (R > 2) this._giebel(b.clone().addScaledVector(v3(Math.sin(this._zuKamera(b)), 0, Math.cos(this._zuKamera(b))), -0.9 * g), Math.min(this._sicht(b, 5.2 * g), 5.2 * g), { warte: 0.06, halt: 1.15 });
  },
  blut(b, g, R, klein) {   // ein Herz steigt auf und platzt, das Blut kehrt zum Helden zurück
    const H = b.clone().setY(b.y + (0.8 + 0.35 * R) * g); this._herzPlatzt(H, [0, 0.75, 1.05, 1.6][R] * g, { warte: 0.05, n: R > 1 && !klein ? 2 : 1, stein: 0.3 });
    if (R > 1) { this._rund(b, klein ? 3 : 6, 1.7 * g, (p, i) => this._saeule(p, zw(1.7, 2.3) * g, 0.34 * g, { warte: 0.1 + 0.05 * i, haengt: 0.3 }), true); this._blutadern(b, 3.2 * g, { dauer: 4, glut: 0.14, tempo: 3 }); }
    if (R > 2) this._rund(b, klein ? 3 : 7, 2.7 * g, (p, i) => this._saeule(p, zw(2.6, 3.4) * g, 0.44 * g, { warte: 0.2 + 0.04 * i, haengt: 0.34 }), true);
    this._blutHeim(H, Math.min(4, 1 + R), { nach: 0.45, r: 0.026 + 0.006 * R });
  },
};

// Wächter links und rechts vom Helden. p: Bodenpunkt, az: Blickrichtung, H: Höhe (m), s: -1 links, 1 rechts
const WAECHTER = {
  schwarzfeuer(p, az, H) { this._rabeAuf(p, H * 0.55, { hoch: H * 0.75, leben: 0.95 }); this._federnStecken(p, 3, { r0: 0.1, r1: 0.45, h: H * 0.3, dauer: 0.9 }); },
  dunkelblitz(p, az, H) { this._glasblume(p, H * 0.36, { n: 7, steht: 0.4 }); this._figur(p, H * 0.4, { glut: 1.4, glutDauer: 0.7 }); },
  pesthauch(p, az, H) { this._pilz(p, H * 0.85, { steht: 0.75, platzt: true }); this._pilzkranz(p, 3, H * 0.22, H * 0.35, { warte: 0.06, steht: 0.7 }); },
  schwarzwasser(p, az, H) { this._saeule(p, H * 1.35, H * 0.24, { haengt: 0.34 }); },
  grabeserde(p, az, H) { this._spitzeAus(p, { gotik: 2, richtung: v3(Math.sin(az), 0, Math.cos(az)), kipp: 0.05, dreh: az, breite: H * 0.24, dicke: H * 0.24, h: H * 1.3, leucht: 1.6, kuehl: 0.8, an: 0.15, halt: 0.7, ab: 0.5, leise: true, staub: 1, krumen: 6, splitter: 2, stoss: 0.6 }); },
  blut(p, az, H) { this._saeule(p, H * 1.2, H * 0.2, { haengt: 0.36 }); },
};

// Begleiter der Kugel. neu: Körper aus dem Vorrat (null: keiner frei), bild: x { p, d Flugrichtung, k }, r Größe (m), flug, weg
const BEGLEITER = {
  schwarzfeuer: {
    neu() { return this.gest.rabe.neu({ p: v3(0, -60, 0), g: 0.01, held: true, leben: 99, leucht: 1.5, d: [0.14, 0, 0, 0] }); },
    bild(x, e, dt, r, flug) { const s = x.k, w = e.t * (flug ? 24 : 15) + x.w; s.p.copy(x.p); s.g.setScalar(r * 2.2); if (x.d.lengthSq() > 1e-8) this._nachVorn(s.q, x.d, 0.5); s.d[1] = 0.15 + 0.6 * Math.sin(w); s.d[2] = 0.5 * Math.sin(w - 1.1); if (dt > 0) for (let i = this.anzahl(x, 'zf', flug ? 34 : 12, dt); i > 0; i--) (flug ? this.funken : this.funkenH).setzen({ p: x.p.clone(), v: v3(zw(-0.3, 0.3), zw(0.1, 0.7), zw(-0.3, 0.3)), leben: zw(0.25, 0.5), farbe: this.funkeFarbe(0.6), breite: flug ? 0.015 : 0.009, schwer: 0.1 }); },
    weg(x) { x.k.weg = true; },
  },
  dunkelblitz: {
    neu() { return this.gest.glas.neu({ p: v3(0, -60, 0), g: 0.01, held: true, leben: 99, form: 1, leucht: 1.1, d: [zuf() * 9, 0, 0, 0] }); },
    bild(x, e, dt, r, flug, mitte) { const s = x.k; s.p.copy(x.p); s.g.set(r * 0.55, r * (flug ? 3.6 : 2.6), r * 0.55); this._achse(s.q, flug && x.d.lengthSq() > 1e-8 ? x.d : A1.subVectors(x.p, mitte).setY(x.p.y - mitte.y + 0.12), e.t * 4); if (dt > 0 && zuf() < 0.1) this.blitze.setzen(mitte.clone(), x.p.clone(), { leben: 0.08, breite: 0.24, wild: 0.3, neu: [0] }); },
    weg(x) { this._springen(x.k, v3(zw(-2, 2), zw(0, 2), zw(-2, 2)), { leben: 0.8 }); },
  },
  pesthauch: {
    neu() { return this.gest.pilz.neu({ p: v3(0, -60, 0), g: 0.01, held: true, leben: 99, form: Math.floor(zuf() * 3), leucht: 1.2, d: [0, 0.3, 0, 0] }); },
    bild(x, e, dt, r, flug) { const s = x.k; s.p.copy(x.p); s.g.setScalar(r * 2.1); s.q.setFromAxisAngle(ACHSE, e.t * (flug ? 11 : 2.6) + x.w); if (dt > 0 && zuf() < (flug ? 24 : 7) * dt) this._gas(x.p.clone(), { b: flug ? undefined : this.ballenH, v: v3(zw(-0.1, 0.1), 0.05, zw(-0.1, 0.1)), leben: flug ? 0.6 : 0.3, groesse: [r * 0.7, r * (flug ? 2.6 : 1.3)], deck: 0.5, glut: 0.9, auftrieb: 0, ein: 0.03 }); },
    weg(x) { x.k.weg = true; },
  },
  schwarzwasser: {
    neu() { return this.gest.wal.neu({ p: v3(0, -60, 0), g: 0.01, held: true, leben: 99, leucht: 1, d: [0, 0, 0, 1] }); },
    bild(x, e, dt, r, flug) { const s = x.k; s.p.copy(x.p); s.g.setScalar(r * 1.9); if (x.d.lengthSq() > 1e-8) this._nachVorn(s.q, x.d, 0.4); s.d[0] = 0.18; s.d[1] = 0.5 * Math.sin(e.t * 10 + x.w); if (dt > 0) for (let i = this.anzahl(x, 'zt', flug ? 34 : 9, dt); i > 0; i--) (flug ? this.tropfen : this.tropfenH).setzen({ p: x.p.clone(), v: v3(zw(-0.3, 0.3), zw(-0.3, 0.3), zw(-0.3, 0.3)), leben: zw(0.3, 0.6), farbe: this.element.ausbruchFunken, breite: zw(0.008, 0.018), schwer: 1.4, luft: 0.6, streck: 0.05 }); },
    weg(x) { x.k.weg = true; },
  },
  grabeserde: {
    neu() { return this.erd.brocken.setzen({ p: v3(0, -60, 0), groesse: 0.01, halt: true, leben: 99, leucht: 1.7 }); },
    bild(x, e, dt, r) { x.k.p.copy(x.p); x.k.g.set(r, r * 0.85, r * 1.1); if (dt > 0) x.k.q.premultiply(DREH.setFromAxisAngle(ACHSE, 8 * dt)); },
    weg(x) { x.k.t = x.k.leben; },
  },
  blut: {
    neu() { return this.wasser.kugeln.some(k => k.frei) ? this.wasser.nimm('kugeln') : null; },
    bild(x, e, dt, r, flug) { x.k.form({ p: x.p, r }); if (dt > 0 && flug) for (let i = this.anzahl(x, 'zt', 40, dt); i > 0; i--) this.tropfen.setzen({ p: x.p.clone(), v: v3(zw(-0.4, 0.4), zw(-0.3, 0.4), zw(-0.4, 0.4)), leben: zw(0.3, 0.6), farbe: this.element.ausbruchFunken, breite: zw(0.014, 0.03), schwer: 1.6, luft: 0.6, streck: 0.05 }); },
    weg(x) { this.wasser.gib(x.k); },
  },
};
const DREH = new T.Quaternion(), ACHSE = v3(0.4, 0.8, 0.45).normalize(), A1 = v3();

export const STUFENBILD = {
  _ab(stufe) { return this.macht * 7 > SCHRITT[stufe] - 0.01; },
  _rang() { return this._ab(12) ? 3 : this._ab(8) ? 2 : this._ab(4) ? 1 : 0; },
  // Stufe 1 schlichter: a auf Stufe 1, ab Stufe 4 volle Größe
  _schlicht(a) { return a + (1 - a) * Math.min(1, this.macht * 7 / 3); },
  // n Bodenpunkte im Kreis um m: fn(p, i, winkel). offen: Lücke zur Kamera, sonst steht das Bild zwischen ihr und dem Helden
  _rund(m, n, ring, fn, offen = false) {
    const w0 = zuf() * 6.283, kw = offen && this.kam ? Math.atan2(this.kam.position.x - m.x, this.kam.position.z - m.z) : null;
    for (let i = 0; i < n; i++) { const w = kw === null ? w0 + (i + zw(-0.15, 0.15)) / n * 6.283 : kw + 1.15 + (i + 0.5 + zw(-0.15, 0.15)) / n * 3.983, x = m.x + Math.sin(w) * ring, z = m.z + Math.cos(w) * ring; fn(v3(x, this._bodenY(x, z, m.y + 1), z), i, w); }
  },
  // so hoch über b, dass es noch im Bild steht (höchstens max m)
  _sicht(b, max) { if (!this.kam) return max; const K = this.kam.position, d = Math.hypot(K.x - b.x, K.z - b.z); return klemm(K.y - b.y + d * 0.27, 2.2, max); },
  // nah an der Kamera kleiner, damit nichts das Bild zustellt (ab etwa 5,5 m volle Größe)
  _nah(b) { if (!this.kam) return 1; const K = this.kam.position; return klemm(Math.hypot(K.x - b.x, K.z - b.z) / 5.5, 0.4, 1); },
  _zuKamera(b) { return this.kam ? Math.atan2(this.kam.position.x - b.x, this.kam.position.z - b.z) : 0; },
  _quer(b) { const w = this._zuKamera(b); return v3(Math.cos(w), 0, -Math.sin(w)); },

  // hoechst: so weit geht das Zeichen höchstens (Nebenkrater)
  _zeichen(b, g = 1, { klein = false, hoechst = 3 } = {}) { const R = Math.min(hoechst, this._rang()); if (R > 0) ZEICHEN[this.elementKennung()]?.call(this, b.clone(), g, R, klein); },

  // Zeichen am Boden unter p (Brust eines Ziels), nichts, wenn es zu hoch in der Luft ist
  _zeichenUnter(p, g) { const y = this._bodenY(p.x, p.z, p.y + 0.3); if (p.y - y < 2.4) this._zeichen(v3(p.x, y, p.z), g, { klein: true }); },
  // Ring um den Helden (E), läuft in dauer s bis r m. Ab Stufe 4 steht am Rand ein Kranz des Elements, ab 8 dichter und höher, auf 12 dazu Riesen
  _ringStufe(m, r, dauer) {
    const R = this._rang(), id = this.elementKennung(); if (!R) return;
    const n = [0, 5, 7, 8][R], h = [0, 0.8, 1.05, 1.35][R], an = dauer * 0.55;
    if (id === 'schwarzfeuer') {
      if (R > 1) this._rabenStieben(m.clone().setY(m.y + 0.5), [0, 0, 6, 10][R], { weit: r * 1.05, hoch: 1.6 + R, spann: 0.3 * h, leben: 1.3, r0: 0.6, warte: 0.05 });
      if (R > 2) this._rund(m, 3, r * 0.75, (p, i) => this._rabeAuf(p, 1.5, { hoch: 1.9, warte: an + 0.08 * i, leben: 1.2 }), true);
    } else if (id === 'dunkelblitz') {
      this._rund(m, n, r * 0.92, (p, i) => this._weltBei(an + 0.03 * i, () => this._glasblume(p, h, { n: 5, steht: 0.45 })), true);
      if (R > 2) this._rund(m, 3, r, (p, i) => this._weltBei(0.12 + 0.07 * i, () => this._glasblitz(p.clone().add(v3(zw(-1, 1), 6, zw(-1, 1))), p, { dick: 0.26, n: 6, wild: 0.13, aeste: 2, steht: 0.6, kraft: 3.4 })), true);
    } else if (id === 'pesthauch') {
      this._pilzkranz(m, n, r * 0.86, h, { warte: an, steht: 0.9, offen: true });
      if (R > 2) this._rund(m, 3, r * 0.6, (p, i) => this._pilz(p, 2, { warte: 0.25 + 0.1 * i, steht: 1, platzt: true }), true);
    }
  },

  // f: Bodenpunkt oder Hand des Helden, az: Richtung des Zaubers
  _waechter(f, az) {
    if (!this._ab(10)) return;
    const H = this._ab(12) ? 2.9 : 1.6, m = v3(f.x, this._bodenY(f.x, f.z, f.y + 0.3), f.z), A = this._waechterOrt; if (A && this.uhr - A.t < 0.4 && A.p.distanceTo(m) < 1.5) return;
    this._waechterOrt = { t: this.uhr, p: m };
    for (const s of [-1, 1]) { const x = m.x + Math.cos(az) * s * (1.1 + 0.25 * H) + Math.sin(az) * 0.7, z = m.z - Math.sin(az) * s * (1.1 + 0.25 * H) + Math.cos(az) * 0.7; WAECHTER[this.elementKennung()]?.call(this, v3(x, this._bodenY(x, z, m.y + 1), z), az, H, s); }
  },
  // Wächter für einen Zauber von a nach b
  _waechterZu(a, b) { this._waechter(a, Math.atan2(b.x - a.x, b.z - a.z)); },

  // Begleiter der Kugel bei ort(). R: Radius der Kugel. Fliegt sie los, werden die Kreise weiter und schneller
  _begleiter(h, ort, R = 0.12, { flug = false, wirft = false } = {}) {
    const n = this._ab(12) ? 3 : this._ab(10) ? 2 : this._ab(6) ? 1 : 0, ART = BEGLEITER[this.elementKennung()]; if (!n || !ART) return;
    const L = []; for (let i = 0; i < n; i++) { const k = ART.neu.call(this); if (k) L.push({ k, w: i / n * 6.283, p: v3(), d: v3(), vor: v3() }); }
    const c = v3(), alt = v3(0, -999, 0), dir = v3(0, 0, 1), d = v3(), q = v3(), oben = v3(), r = klemm(R * 0.55, 0.045, 0.1); let w = 0, los = !wirft;
    this.lauf((e, dt) => {
      if (h.weg || (h.u ?? 0) >= 1 && !h.offen || e.t > 14) { for (const x of L) ART.weg.call(this, x); return false; }
      c.copy(ort()); if (alt.y > -900 && dt > 0) { d.copy(c).sub(alt); if (d.length() / dt > 4) { dir.lerp(d.normalize(), 0.5).normalize(); if (!los) { los = true; this._waechter(c, Math.atan2(dir.x, dir.z)); } } } alt.copy(c);
      const ein = glatt(e.t / (flug ? 0.12 : 0.5)); w += dt * (flug ? 13 : 5.5);
      if (flug) { q.set(dir.z, 0, -dir.x); if (q.lengthSq() < 0.01) q.set(1, 0, 0); q.normalize(); oben.crossVectors(dir, q); } else { q.set(1, 0, 0); oben.set(0, 0.4, 1); }
      const weit = (flug ? Math.min(0.62, 0.22 + e.t * 1.6) : R * 1.6 + 0.16) * ein;
      for (const x of L) { x.vor.copy(x.p); x.p.copy(c).addScaledVector(q, Math.cos(w + x.w) * weit).addScaledVector(oben, Math.sin(w + x.w) * weit); if (dt > 0 && x.vor.lengthSq() > 0) x.d.subVectors(x.p, x.vor); ART.bild.call(this, x, e, dt, r * (0.2 + 0.8 * ein) * (flug ? 1.35 : 1), flug, c); }
    });
  },


  // Strahl (R): ab Stufe 4 schlägt es am Ende immer wieder ein, ab 8 winden sich Begleiter um den Strahl, dazu die Wächter
  _strahlStufe(a, b, dauer) {
    if (this.element.blut && a?.folgen) this._blutZiel = a.folgen;
    if (!this._ab(4)) return;
    const P = x => (x?.folgen ? x.folgen() : x).clone(); let n = 0;
    this.bei(0.05, () => this._waechterZu(P(a), P(b)));
    this.lauf(e => {
      if (e.t > dauer) return false; if (e.t < 0.2 + 0.75 * n) return; n++;
      const p = P(b), y = this._bodenY(p.x, p.z, p.y + 0.3); if (p.y - y < 2.2) this._zeichen(p.setY(y), 0.42, { klein: true });
    }, true);
  },
};
