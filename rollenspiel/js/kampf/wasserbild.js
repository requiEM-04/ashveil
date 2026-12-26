// Schwarzwasser im Zauberbild (Mixin WASSERBILD): Wasser als Körper (wasser.js: Stränge, Wellen, Strudel, Kugeln),
// Tropfen und Klumpen als deckende Streifen (eigener Funken-Pool, kühlt nicht ins Braune), weiße Schaumballen, die fallen,
// kaum Dunst (sonst wirkt es grau). Zustand durchnässt: Tropfen laufen ab, Körper dunkler (Verkohlen-Material, Mechanik in waffen.js).
// Farben nur aus dem Element-Blatt (E.wasser, E.schaum, E.funken, E.ausbruchFunken, E.fleck …), Zahlen aus E.zauber.
//
// Einbau (zauberbild.js): import { WASSERBILD } …; Object.assign(Zauberbild.prototype, …, WASSERBILD);
// Konstruktor: this._wasserPools(szene); elementSetzen: this._wasserElement(E); bereit: this._wasserLeeren();
// bild: this._wasserSchritt(welt, dt, kam). Verzweigt aus handFeuer, geschoss, einschlag, treffer, brennen und ulti.
//
// Regeln wie bei gift.js: öffentliche Methoden (gespiegelt, netz/spiegel.js ZAUBERBILD) nehmen nur Punkte, Zahlen und
// { folgen } und rufen keine andere öffentliche Methode auf, nur Werkzeuge und _Helfer. Welt-Zeit: lauf(fn, true),
// Pools tropfen / ballen. Held-Zeit (läuft im Einfrieren): tropfenH / ballenH. Im Einfrieren nie Welt-Teilchen setzen.
import * as T from 'drei';
import { Funken, zuf, zw } from './teilchen.js?v=n0.132';
import { Wasser, WASSER, wasserFarben } from './wasser.js?v=n0.132';
import { UMGEBUNG } from './feuer.js?v=n0.132';
import { JETZT } from './elementfarben.js?v=n0.132';
import { herz } from './blitzfiguren.js?v=n0.132';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
const tagAnteil = () => klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1);

// Zeiten, die waffen.js für Treffer braucht (Bild und Wirkung kommen gleich an)
export const FLUT = {
  peitsche: 0.15,                    // s bis der Strang am Ziel knallt
  welle: { dauer: 1.0, vorn: 0.3 },  // Welle (E): Front läuft in dauer s bis weite, trifft wer vor r + vorn steht
  sturz: { dauer: 1.25, r1: 4.0, vorn: 0.6, halbMax: 0.85 },   // Sturzflut (F): Wand rollt in dauer s bis r1 vor den Helden
};
// Welle: Radius der Front nach t s (weite in m) und umgekehrt die Zeit, bis sie d m erreicht
export function welleRadius(t, weite) { return 0.6 + (weite - 0.6) * aus(t / FLUT.welle.dauer); }
export function welleZeit(d, weite) {
  const u = klemm((d - FLUT.welle.vorn - 0.6) / Math.max(0.1, weite - 0.6), 0, 1);
  return FLUT.welle.dauer * (1 - Math.cbrt(1 - u));
}

export const WASSERBILD = {
  // ---------- Pools und Schritt ----------
  _wasserPools(szene) {
    const Q = this.Q, k = 0.5 + 0.5 * Q.anzahl;
    this.wasser = new Wasser(szene, { straenge: Math.round(12 + 4 * k), wellen: 8, strudel: 2, kugeln: 7 });
    wasserFarben(0, this.elementBlatt('schwarzwasser').wasser); wasserFarben(1, this.elementBlatt('blut').wasser);
    this.tropfenHell = T.TSL.uniform(0.5); const stufe = () => JETZT.E.wasser?.tropfenHell ?? 1;   // Blut: dunklere Tropfen
    this.tropfen = new Funken(szene, Math.round(1200 * k), { deck: T.TSL.uniform(1), hell: this.tropfenHell, kuehl: false, nah: 2.5, stufe });    // Welt-Zeit
    this.tropfenH = new Funken(szene, Math.round(500 * k), { deck: T.TSL.uniform(1), hell: this.tropfenHell, kuehl: false, nah: 2.5, stufe });    // Held-Zeit
    const tief = v3(0, -480, 0);
    for (const F of [this.tropfen, this.tropfenH]) F.setzen({ p: tief, v: v3(), leben: 0.01 });
    this._wasserZurueck = this.wasser.vorwaermen();
  },
  _wasserLeeren() { this._wasserZurueck?.(); this._wasserZurueck = null; this.wasser.leeren(); },
  _wasserElement(E) { if (!E.wasser) this._wasserBis = this.uhr + 4; },   // nach dem Wechsel noch 4 s weiter, bis alle Tropfen fallen
  _wasserSchritt(welt, dt, kam) {
    if (this.element.art !== 'wasser' && !this._wasserZurueck && !(this.uhr < (this._wasserBis ?? 0))) return;
    const tag = tagAnteil();
    this.tropfenHell.value = (0.14 + 0.7 * UMGEBUNG.value);
    WASSER.kaltSt.value = 0.55 + (0.12 - 0.55) * tag;   // kaltes Kantenlicht nachts stärker (Element-Pass Review 3.3)
    this.wasser.schritt(welt, dt);
    this.tropfen.schritt(welt, kam); this.tropfenH.schritt(dt, kam);
  },

  // ---------- Helfer (nicht gespiegelt) ----------
  _boden(p) { return v3(p.x, this._bodenY(p.x, p.z, p.y + 0.5), p.z); },
  // Tropfen sprühen: schwer, schmal, Wasserfarbe (o.f: anderer Pool, z. B. tropfenH)
  _tropfenRegen(p, n, o = {}) {
    const E = this.element, F = o.f ?? this.tropfen;
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(o.unten ?? -0.1, 1), zw(-1, 1)).normalize();
      if (o.richtung) d.lerp(o.richtung, o.buendel ?? 0.5).normalize();
      F.setzen({ p: p.clone().addScaledVector(d, o.r0 ?? 0.1), v: d.multiplyScalar(zw(o.v0 ?? 2, o.v1 ?? 7)), leben: zw(o.l0 ?? 0.5, o.l1 ?? 1.1), farbe: zuf() < 0.3 ? E.glut : E.funken, breite: zw(0.006, o.breite ?? E.funkenB), schwer: o.schwer ?? 1.7, luft: o.luft ?? 0.6, streck: o.streck ?? 0.06, boden: o.boden });
    }
  },
  // Klumpen: dicke, kurze Wasserbrocken (breite Streifen, kaum gestreckt)
  _wKlumpen(p, n, o = {}) {
    const E = this.element, F = o.f ?? this.tropfen;
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(o.unten ?? 0, 1), zw(-1, 1)).normalize();
      if (o.richtung) d.lerp(o.richtung, o.buendel ?? 0.5).normalize();
      F.setzen({ p: p.clone().addScaledVector(d, o.r0 ?? 0.1), v: d.multiplyScalar(zw(o.v0 ?? 2, o.v1 ?? 6)), leben: zw(o.l0 ?? 0.5, o.l1 ?? 1.0), farbe: zuf() < 0.5 ? E.ausbruchFunken : E.funken, breite: zw(0.025, o.breite ?? 0.055), schwer: 1.8, luft: 0.4, streck: zw(0.02, 0.035), boden: o.boden });
    }
  },
  // Gischt: kleine Spritzer (gerechnete Bildfolge, wasser.js), die mitfliegen und fallen, dazu je drei feine Tropfen
  _schaum(p, n, o = {}) {
    const E = this.element, held = o.b === this.ballenH, Ft = o.f ?? (held ? this.tropfenH : this.tropfen), g = o.g ?? 1;
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(o.unten ?? 0, 1), zw(-1, 1)).normalize();
      if (o.richtung) d.lerp(o.richtung, o.buendel ?? 0.5).normalize();
      const q = p.clone().addScaledVector(d, o.r0 ?? 0.12), v = d.multiplyScalar(zw(o.v0 ?? 1, o.v1 ?? 4));
      this.wasser.schlaege.setzen({ p: q, v: v.clone().multiplyScalar(0.6), groesse: zw(0.9, 1.7) * g, breit: zw(0.8, 1.25), dauer: zw(o.l0 ?? 0.4, o.l1 ?? 0.7), deck: o.deck ?? 0.9, fall: -(o.fall ?? -5) * 0.6, ab: 0.2, dreh: 6, held, warte: o.warte ?? 0 });
      for (let k = 0; k < 3; k++) Ft.setzen({ p: q.clone(), v: v.clone().multiplyScalar(zw(0.8, 1.4)).add(v3(zw(-1, 1), zw(-0.5, 1), zw(-1, 1))), leben: zw(0.3, 0.6), farbe: E.ausbruchFunken, breite: zw(0.006, 0.011), schwer: 1.4, luft: 1.2, streck: 0.05 });
    }
  },
  // Gischt vom Kamm: kleine Krone, die mit der Welle mitläuft (v) und nach oben abreißt. g Höhe (m)
  _kammSpritzer(p, v, g, o = {}) { this.wasser.kronen.setzen({ p, v, groesse: g * zw(0.75, 1.25), breit: zw(0.9, 1.5), dauer: zw(0.45, 0.7), deck: o.deck ?? 0.9, ab: 0.12, fall: o.fall ?? 4, frei: true, held: !!o.held }); },
  // Sprühnebel: wenige weiche Schwaden, die über dem Wasser stehen bleiben (nur große Momente)
  _spruehnebel(p, r, n, o = {}) {
    if (this.element.blut) n = Math.ceil(n / 2);
    const F = this.element.gischtDunst, B = o.held ? this.ballenH : this.ballen;
    for (let i = 0; i < n; i++) { const a = zuf() * 6.28, rr = r * Math.sqrt(zuf()); B.setzen({ p: p.clone().add(v3(Math.sin(a) * rr, zw(0.1, 0.7), Math.cos(a) * rr)), v: v3(Math.sin(a) * zw(0.3, 1.2), zw(0.1, 0.7), Math.cos(a) * zw(0.3, 1.2)), leben: zw(1.1, 2.0), groesse: [r * 0.35, r * zw(0.7, 1)], deck: o.deck ?? 0.22, farbe: F, glut: 0, auftrieb: 0.05, luft: 1.4, ein: 0.25 }); }
  },
  // Nässe am Boden: dunkler, spiegelnder Fleck, darauf ein Schaumnetz, das zerfällt
  _pfuetze(p, r, dauer = 12, o = {}) { this.wasser.naesse.setzen({ p: this._boden(p), radius: r * 1.15, dauer, schaum: this.element.blut ? 0.1 : 0.62, schaumDauer: 2.2, ...o }); },
  // Spritzkrone: gerechnete Bildfolge (steht aufrecht), davor echte Tropfen und Klumpen für die Tiefe. r Fußradius, h Höhe (m)
  _krone(m, r, h, o = {}) {
    h *= this._platz(m, h); const E = this.element, F = o.f ?? this.tropfen, n = Math.round((o.n ?? 70) * 0.5);
    for (let i = 0; i < n; i++) {
      const a = zuf() * 6.28, rr = r * zw(0.6, 1.1), dick = zuf() < 0.3;
      F.setzen({ p: m.clone().add(v3(Math.cos(a) * rr, 0.05, Math.sin(a) * rr)), v: v3(Math.cos(a) * zw(0.6, 2.4) * (0.6 + r), zw(0.6, 1) * Math.sqrt(2 * 9.8 * 1.8 * h), Math.sin(a) * zw(0.6, 2.4) * (0.6 + r)), leben: zw(0.7, 1.2), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: dick ? zw(0.03, 0.055) : zw(0.008, 0.016), schwer: 1.8, luft: 0.3, streck: dick ? 0.03 : 0.07, boden: m.y });
    }
    // Die Folge füllt ihr Bild in der Höhe zu gut drei Vierteln; Flugzeit wie die Tropfen (Fall 1,8-fach)
    const hoch = h * 1.3 + 0.25, breit = klemm((r * 2.2 + h * 0.75) / hoch, 0.6, 2.2);
    // um: die Krone steht um den Helden. Die Tafel rückt hinter ihn, sonst liegt sie als farbiger Fleck vor seinem Körper
    const ort = m.clone(); if (o.um && this.kam) ort.addScaledVector(v3(m.x - this.kam.position.x, 0, m.z - this.kam.position.z).normalize(), o.um);
    this.wasser.kronen.setzen({ p: ort, groesse: hoch, breit, dauer: o.dauer ? Math.max(o.dauer * 1.5, 0.6) : 0.5 + 0.42 * Math.sqrt(h), held: !!o.held });
  },
  // Fontäne: Säule schießt hoch, Schaumkopf, fällt in sich zusammen (Welt-Zeit)
  _fontaene(p, hoehe, rad, dauer) {
    const E = this.element, s = this.wasser.nimm('straenge'), b = p.clone();
    s.U.fluss.value = -7; s.U.kante.value = 0.55; s.U.kopf.value = 0.9; s.U.schaum.value = 1;
    this.lauf((e, dt) => {
      const t = e.t, hh = hoehe * aus(Math.min(1, t / 0.22)) * (1 - 0.5 * glatt((t - dauer * 0.6) / (dauer * 0.4))), zerfall = glatt((t - dauer * 0.55) / (dauer * 0.45));
      s.form([b.clone().setY(b.y - 0.2), b.clone().setY(b.y + hh * 0.4), b.clone().setY(b.y + hh * 0.8), b.clone().setY(b.y + Math.max(0.2, hh))], v => (rad * 0.42 * (1 - 0.6 * v)) * (1 - 0.35 * zerfall) * (0.93 + 0.07 * Math.sin(v * 17 - t * 20)));
      s.U.alpha.value = 1 - zerfall; s.U.von.value = zerfall * 0.85;
      if (dt > 0 && t < dauer * 0.8) for (let i = this.anzahl(e, 'tr', 240, dt); i > 0; i--) { const a = zuf() * 6.28, dick = zuf() < 0.3; this.tropfen.setzen({ p: b.clone().add(v3(Math.cos(a) * rad * 0.6, hh * zw(0.75, 1), Math.sin(a) * rad * 0.6)), v: v3(Math.cos(a) * zw(0.8, 3), zw(1.5, 4.5), Math.sin(a) * zw(0.8, 3)), leben: zw(0.9, 1.5), farbe: dick ? E.ausbruchFunken : E.funken, breite: dick ? zw(0.03, 0.05) : 0.013, schwer: 1.8, luft: 0.35, streck: dick ? 0.03 : 0.06, boden: b.y }); }
      // zwei schmale Kronen übereinander machen aus der Röhre einen zerrissenen Strahl
      if (!e.k) { e.k = 1; for (const [g, w, b2] of [[1.4, 0, 0.62], [1.15, 0.09, 0.75], [0.8, 0.02, 1.15], [1.0, 0.24, 0.7]]) this.wasser.kronen.setzen({ p: b, groesse: hoehe * g, breit: b2 + rad * 0.2, dauer: dauer * 0.95, warte: w }); }
      if (t > dauer) { this.wasser.gib(s); return false; }
    }, true);
  },
  // Ringwelle um m (Aufschlag, Auftakt, Ende des Sogs): Welt-Zeit, außer o.held
  // Boden rund um M gegen M.y als Funktion (Winkel gegen richtung, Abstand); null, wo er eben ist. Einmal beim Wurf abgetastet, von innen nach außen:
  // so folgt der Strahl einer Treppe hinab, deren Decke mit abfällt. Wände und Kanten zählen nicht, dort bleibt die Höhe davor
  _hang(M, richtung, halb, weite) {
    const ring = halb >= Math.PI - 0.01, NW = ring ? 8 : 4, tast = (a, r, y) => this._bodenY(M.x + Math.sin(richtung + a) * r, M.z + Math.cos(richtung + a) * r, y + 0.3);
    if (weite < 1.2 || ![-0.75, -0.25, 0.25, 0.75].some(k => [0.5, 1].some(q => Math.abs(tast(k * halb, weite * q, M.y) - M.y) > 0.12))) return null;
    const NR = Math.max(2, Math.ceil(weite / 1.1)), dr = weite / NR, H = [];
    for (let i = 0; i <= NW; i++) { const a = (i / NW * 2 - 1) * halb, z = [0]; let y = M.y; for (let j = 1; j <= NR + 1; j++) { const n = tast(a, j * dr, y); if (n < y + 0.9 * dr && n > y - 1.3 * dr) y = n; z.push(y - M.y); } H.push(z); }
    if (ring) H[NW] = H[0];
    return (a, r) => {
      const u = klemm((a / halb + 1) / 2, 0, 1) * NW, i = Math.min(NW - 1, Math.floor(u)), v = klemm(r / dr, 0, NR + 0.999), j = Math.floor(v), f = v - j, g = u - i;
      return (H[i][j] * (1 - f) + H[i][j + 1] * f) * (1 - g) + (H[i + 1][j] * (1 - f) + H[i + 1][j + 1] * f) * g;
    };
  },
  _ringWelle(m, r0, r1, h0, dauer, o = {}) {
    const E = this.element, w = this.wasser.nimm('wellen'), F = o.held ? this.tropfenH : this.tropfen;
    const hang = this._hang(m, o.richtung ?? 0, o.breite ?? Math.PI, r1), hoch = (a, r) => (hang ? hang(a, r) : 0);
    w.U.fluss.value = 0.8; w.U.kante.value = o.kante ?? 0.1;
    // Schaumteppich hängt an der Front und bleibt danach als Netz auf dem nassen Boden liegen
    // (teppich: false, wo schon ein nasser Boden liegt: jede große Lage am Boden kostet am Handy)
    if (!o.breite && o.teppich !== false) this.wasser.naesse.setzen({ p: m, radius: t => (r0 + (r1 - r0) * aus(t / dauer)) * 1.06 + 0.3, dauer: dauer + (o.liegt ?? 5), nass: 0.8, schaum: this.element.blut ? 0.15 : 0.72, schaumDauer: dauer + 1.8, ring: 1 });
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / dauer), uu = aus(u), r = r0 + (r1 - r0) * uu;
      w.form({ m, richtung: o.richtung ?? 0, breite: o.breite ?? Math.PI, r, h: h0 * (1 - 0.8 * u) + 0.04, kipp: 0.4 + 0.5 * u, dicke: o.dicke ?? 1, hang });
      w.U.alpha.value = 1 - glatt((u - 0.7) / 0.3);
      if (dt > 0 && u < 0.85) for (let i = this.anzahl(e, 'g', 9 * r * (1 - u), dt); i > 0; i--) { const a0 = zw(-1, 1) * (o.breite ?? Math.PI), a = (o.richtung ?? 0) + a0, hh = h0 * (1 - 0.8 * u); this.wasser.schlaege.setzen({ p: v3(m.x + Math.sin(a) * (r + 0.2), m.y + hoch(a0, r) + hh * 0.8, m.z + Math.cos(a) * (r + 0.2)), v: v3(Math.sin(a) * 2.2, 0.9, Math.cos(a) * 2.2), groesse: zw(0.8, 1.5) * Math.max(0.45, hh), dauer: 0.5, fall: 5, ab: 0.05, dreh: 6, deck: 0.85, held: !!o.held }); }
      if (dt > 0 && zuf() < 0.8 * (1 - u)) { const a0 = zw(-1, 1) * (o.breite ?? Math.PI), a = (o.richtung ?? 0) + a0, yb = m.y + hoch(a0, r); F.setzen({ p: v3(m.x + Math.sin(a) * r, yb + h0 * (1 - 0.8 * u), m.z + Math.cos(a) * r), v: v3(Math.sin(a) * 2, zw(1, 3), Math.cos(a) * 2), leben: 0.7, farbe: E.funken, breite: 0.012, schwer: 1.7, luft: 0.6, boden: yb }); }
      if (u >= 1) { this.wasser.gib(w); return false; }
    }, !o.held);
    return w;
  },
  // Aufschlag am Körper: Wasser zerspritzt nach vorn, ein Teil zurück, Klumpen und Schaum, kurzer Stopp
  _wasserSchlag(p, d, st = 1) {
    const vor = v3(d.x, 0.3, d.z).normalize(), by = this._bodenY(p.x, p.z, p.y);
    this._tropfenRegen(p, Math.round(50 * st), { richtung: vor, buendel: 0.35, v0: 1.5, v1: 6, l1: 1.0, boden: by });
    this._tropfenRegen(p, Math.round(16 * st), { richtung: d.clone().negate().setY(0.5).normalize(), buendel: 0.6, v0: 1, v1: 3, boden: by });
    this._wKlumpen(p, Math.round(18 * st), { richtung: v3(d.x, 0.45, d.z).normalize(), buendel: 0.5, v0: 1.5, v1: 5, boden: by });
    this.wasser.schlaege.setzen({ p: p.clone().addScaledVector(vor, 0.15), v: vor.clone().multiplyScalar(1.4), groesse: 1.5 + 0.9 * st, dauer: 0.55, fall: 2.5, ab: 0.04 });
    this._schaum(p, Math.round(2 * st), { richtung: v3(d.x, 0.3, d.z).normalize(), buendel: 0.4, v0: 0.8, v1: 2.2, g: 0.8 * st });
    this.ton('platsch', { gain: 0.32 * st }, p); this.ton('treffer', { wucht: 0.25 * st }, p);
  },
  // Wasserschuss: kurzer Strang fliegt von a nach b (Kits, Banner, Mündung); an(p, d) am Ziel
  _wasserSchuss(a, b, tempo, an, o = {}) {
    const E = this.element, s = this.wasser.nimm('straenge'), L = a.distanceTo(b), flug = Math.max(0.06, L / tempo), lang = Math.min(1, (o.laenge ?? 2.2) / Math.max(L, 0.1));
    s.U.fluss.value = 4; s.U.kante.value = 0.15;
    const pts = [0, 1, 2, 3].map(i => a.clone().lerp(b, i / 3));
    pts[1].y += 0.12 * L / 6; pts[2].y += 0.1 * L / 6;
    s.form(pts, u => (o.r ?? 0.05) * (0.6 + 0.6 * u));
    this.lauf((e, dt) => {
      const u = e.t / flug; s.U.bis.value = Math.min(1.05, u); s.U.von.value = Math.max(0, u - lang);
      if (dt > 0 && zuf() < 0.6) this.tropfen.setzen({ p: a.clone().lerp(b, Math.min(1, u)), v: v3(zw(-0.5, 0.5), zw(-0.4, 0.4), zw(-0.5, 0.5)), leben: 0.5, farbe: E.funken, breite: 0.01, schwer: 1.6, luft: 0.6 });
      if (u >= 1 && !e.an) { e.an = true; an?.(b.clone(), b.clone().sub(a).normalize()); }
      if (u >= 1 + lang + 0.05) { this.wasser.gib(s); return false; }
    }, true);
  },

  // ---------- Zweige aus zauberbild.js ----------
  // Hand beim Laden: kleine Wasserkugel wächst, Tropfen fallen; saugen (Flutkugel halten): Wasser steigt in der Spirale in die Hand
  _wasserHand(p, { folgen = null, art = 'feuer', radius = 0.19, wachsen = 0.27, dauer = 60, saugen = false } = {}) {
    const E = this.element, k = this.wasser.nimm('kugeln'); k.U.fluss.value = 3; k.U.kante.value = 0.22; k.U.schaum.value = 0.9; k.U.wackel.value = 1.6;
    const h = { weg: false, u: 0 }, q = p.clone();
    const rMax = saugen ? Math.min(0.22, radius * 0.5) : Math.min(0.09, radius * 0.6);
    // Laden (Rückmeldung 09.12.): die alte Kugel bleibt, zwei dünne Schwaden kreisen um sie
    let rJetzt = 0.02;
    const sw = saugen ? this._kugelSchwaden(() => this._ueberHand(q, v3(), 0.12 + rJetzt), () => Math.max(0.03, rJetzt), { n: 2 }) : null;
    if (saugen) this.ton('gurgeln', { dauer: Math.min(2.4, wachsen + 0.4), gain: 0.07 }, q);   // Laden leise im Hintergrund (Rückmeldung 09.12.)
    let ende = -1, boden = null;
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen());
      if (ende < 0 && (h.weg || e.t > dauer)) { ende = e.t; if (sw) sw.weg = true; }
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.08, 0, 1), u = klemm(e.t / wachsen, 0, 1);
      const r = (0.02 + rMax * glatt(u)) * zu; rJetzt = r;
      k.form({ p: saugen ? this._ueberHand(q, v3(), 0.12 + r) : q.clone().add(v3(0, 0.06 + r, 0)), r: Math.max(0.005, r * (E.blut ? 0.92 + 0.26 * herz(e.t * (1.1 + 0.9 * u)) : 1 + 0.06 * Math.sin(e.t * 22))) });   // Blut schlägt wie ein Herz, schneller je voller
      // Laden: rundum regnet es nach oben, die Tropfen lösen sich vom Boden und fallen in die Kugel hinauf
      if (saugen && ende < 0 && dt > 0) { boden ??= this._boden(q); for (let i = this.anzahl(e, 'auf', 24 + 46 * u, dt); i > 0; i--) { const w = zuf() * 6.28, R = zw(0.35, 1.15), dick = zuf() < 0.25; this.tropfenH.setzen({ p: v3(q.x + Math.cos(w) * R, boden.y + 0.03, q.z + Math.sin(w) * R), v: v3(0, zw(1.2, 2.4), 0), ziel: q, sog: 5 + 5 * u, leben: zw(0.6, 0.85), farbe: dick ? E.ausbruchFunken : E.funken, breite: dick ? zw(0.014, 0.024) : zw(0.006, 0.011), schwer: -0.35, luft: 0.5, streck: 0.07 }); } }
      if (ende < 0 && dt > 0) for (let i = this.anzahl(e, 'tr', saugen ? 6 + 14 * u : 6, dt); i > 0; i--) { const w = zuf() * 6.28; this.tropfenH.setzen({ p: q.clone().add(v3(Math.cos(w) * r, 0.06 + r * zw(0, 1.6), Math.sin(w) * r)), v: v3(-Math.sin(w) * 1.2 * u, zw(-0.3, 0.4), Math.cos(w) * 1.2 * u), leben: 0.45, farbe: E.funken, breite: 0.01, schwer: 1.4, luft: 0.6 }); }
      if (zu <= 0) { this.wasser.gib(k); h.u = 1; return false; }
    });
    return h;
  },
  // Geschoss: Wasserkugel (gross = Flutkugel) folgt der Spiel-Kugel, Schweif aus Gischt reißt nach hinten ab
  _wasserGeschoss(p, { folgen = null, radius = 0.2, gross = false } = {}) {
    const E = this.element, k = this.wasser.nimm('kugeln'); k.U.fluss.value = 3; k.U.kante.value = 0.22; k.U.schaum.value = gross ? 0.9 : 0.6; k.U.wackel.value = 1.6;
    const h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), zur = v3(0, 0, -1), R = gross ? Math.min(0.24, 0.08 + radius * 0.4) : Math.min(0.1, radius * 0.5);
    if (!this.datei(this.element.blut ? 'blut_wurf' : 'wasser_wurf', { p: q, pegel: gross ? 1 : 0.65 })) this.ton('wusch', { schwer: gross ? 0.6 : 0.25, dauer: gross ? 0.35 : 0.2 }, q);
    // Flutkugel: eine dünne Schwade windet sich hinter ihr her (kugelbild.js)
    const sw = gross ? this._kugelSchwaden(() => q, () => R, { n: 1, zurueck: () => zur }) : null;
    this.lauf((e, dt) => {
      alt.copy(q); if (folgen) q.copy(folgen());
      if (q.distanceToSquared(alt) > 1e-6) zur.copy(alt).sub(q).normalize();
      k.form({ p: q, r: R * (E.blut ? 0.95 + 0.25 * herz(e.t * 2.2) : 1 + 0.12 * Math.sin(e.t * 22)) });
      if (dt > 0 && !this.gefroren) {
        for (let i = this.anzahl(e, 'tr', gross ? 180 : 70, dt); i > 0; i--) this.tropfen.setzen({ p: q.clone().addScaledVector(zur, R * 0.8).add(v3(zw(-0.06, 0.06), zw(-0.06, 0.06), zw(-0.06, 0.06))), v: zur.clone().multiplyScalar(zw(1, 3)).add(v3(zw(-0.5, 0.5), zw(-0.3, 0.5), zw(-0.5, 0.5))), leben: zw(0.4, 0.8), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.02, 0.04) * (gross ? 1.2 : 0.7) : 0.011, schwer: 1.6, luft: 0.6, streck: 0.04 });
        if (gross && zuf() < 21 * dt) this._schaum(q.clone().addScaledVector(zur, R), 1, { richtung: zur, buendel: 0.8, v0: 0.5, v1: 1.5, g: 0.5, fall: -3, l0: 0.25, l1: 0.45 });
      }
      if (h.weg) { this.wasser.gib(k); if (sw) sw.weg = true; h.u = 1; return false; }
    });
    return h;
  },
  // Einschlag: klein = Platsch mit Pfütze; gross = Spritzkrone, Ringwelle radius m, Klumpen, Schaumkranz, Pfütze
  _wasserEinschlag(p, r, { gross = false, radius = 1.8, boden = null } = {}) {
    const E = this.element, b = boden ? v3(p.x, boden.y, p.z) : this._boden(p), amBoden = p.y - b.y < 2.2;
    if (!gross) {
      this._tropfenRegen(p, 40, { richtung: r.clone().negate().setY(0.4).normalize(), buendel: 0.4, v0: 1.5, v1: 5, l1: 0.9, boden: b.y });
      this._wKlumpen(p, 10, { richtung: v3(0, 1, 0), buendel: 0.3, v0: 1.2, v1: 3.5, boden: b.y });
      this.wasser.schlaege.setzen({ p: p.clone(), v: r.clone().multiplyScalar(-0.8), groesse: 1.7, dauer: 0.5, fall: 2.5, ab: 0.04 });
      if (amBoden) { this._saeule(b, 1.25 * this._schlicht(0.85) * this._ms(0.4), 0.3 * this._ms(0.3), { haengt: 0.2 }); this._zeichen(b, 0.6, { klein: true }); } if (amBoden) this._pfuetze(b, Math.min(1.2, 0.5 + radius * 0.3), 10);
      this.blitzLicht(p, E.lichtHell, 6, 10, 4);
      if (!this.datei(this.element.blut ? 'blut_einschlag' : 'wasser_einschlag', { p, pegel: 0.6 })) this.ton('platsch', { gain: 0.3 }, p);
      return;
    }
    const m = amBoden ? b : p.clone();
    // Größe nach Radius (Rückmeldung 11.12.: Einschlag viel größer; vorher feste Größe)
    const s = Math.min(1.7, Math.max(0.9, radius / 3.5));
    // eine Säule schießt hoch, reißt unten ab, hängt als riesiger Tropfen in der Luft und stürzt (ideenwurf.js); Blut: das Herz platzt und die Fäden ziehen es heim
    const W = this._schlicht(0.75) * this._ms(0.4);
    if (E.blut) { if (!this._rang()) this._herzPlatzt(m.clone().setY(m.y + 0.75 * s), 0.9 * s * W, { n: 1, stein: 0.16 }); this._blutHeim(m.clone().setY(m.y + 0.6), this._mz(2, 2), { nach: 0.35 }); }
    if (amBoden) this._saeule(m, (E.blut ? 2 : 3.1) * s * W, (E.blut ? 0.5 : 0.8) * s * W, { haengt: 0.34, warte: E.blut ? 0.12 : 0 }); else this._krone(m, 0.9 * s, 2.4 * s, { n: Math.round(140 * s), dauer: 0.6 });
    const HY = globalThis.HANDY?.an ? 1 : 0, KR = 3 - HY;
    if (amBoden) for (let i = 0; i < KR; i++) { const a = i * 6.283 / KR + zuf(); this._weltBei(0.05 + i * 0.02, () => this._krone(m.clone().add(v3(Math.cos(a) * 1.5 * s, 0, Math.sin(a) * 1.5 * s)), 0.5 * s, zw(0.9, 1.5) * s, { n: 10 })); }
    this.wasser.schlaege.setzen({ p: m.clone().setY(m.y + 0.9 * s), groesse: (E.blut ? 3.4 : 4.2) * s, dauer: 0.6, ab: 0.03, fall: 1.5 }); this._spruehnebel(m, 1.8 * s, 3 - HY);
    if (amBoden) this._ringWelle(m, 0.4, Math.max(1.5, radius), 1.0, 0.85, { kante: 0.3, liegt: 12 });   // der Teppich ist zugleich die Pfütze
    if (amBoden) this._zeichen(m, s);   // je Stufe mehr (stufenbild.js)
    this._tropfenRegen(m.clone().setY(m.y + 0.3), Math.round(160 * s), { richtung: v3(0, 1, 0), buendel: 0.5, v0: 3 * s, v1: 9 * s, l1: 1.3, boden: b.y });
    this._wKlumpen(m.clone().setY(m.y + 0.4), Math.round(50 * s), { richtung: v3(0, 1, 0), buendel: 0.3, v0: 3 * s, v1: 8 * s, boden: b.y });
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; this._schaum(m.clone().add(v3(Math.cos(a) * 1.6 * s, 0.3, Math.sin(a) * 1.6 * s)), 1, { richtung: v3(Math.cos(a), 0.4, Math.sin(a)), buendel: 0.8, v0: 2, v1: 4, g: 1.1, warte: 0.05 }); }
    this.blitzLicht(m.clone().setY(m.y + 1), E.lichtHell, 25, 4, 8); this.wackeln(5, m); this.nachbild?.stoss(0.2);
    const bl = this.element.blut;
    if (!this.datei(bl ? 'blut_explosion' : 'wasser_explosion', { p: m }) && !this.datei(bl ? 'blut_einschlag' : 'wasser_einschlag', { p: m })) { this.ton('platsch', { gross: 1, gain: 0.6 }, m); this.ton('woge', { dauer: 0.9, gain: 0.3 }, m); }
  },
  _wasserTreffer(p, r, st) { this._wasserSchlag(p, r, Math.max(0.5, st)); },
  // durchnässt (statt Brennen): Tropfen laufen am Körper ab
  _wasserTropft(folgen, dauer) {
    const E = this.element;
    this.lauf((e, dt) => {
      if (e.t > dauer) return false;
      if (dt <= 0) return;
      const c = folgen();
      for (let i = this.anzahl(e, 'tr', 9, dt); i > 0; i--) this.tropfen.setzen({ p: v3(c.x + zw(-0.2, 0.2), c.y + zw(-0.55, 0.4), c.z + zw(-0.2, 0.2)), v: v3(zw(-0.1, 0.1), -0.3, zw(-0.1, 0.1)), leben: zw(0.4, 0.7), farbe: E.funken, breite: 0.008, schwer: 1.8, luft: 0.3, streck: 0.08 });
    }, true);
  },

  // ---------- Kit-Formen (aus formen.js, verzweigen bei E.art === 'wasser') ----------
  // Welle der Kits: Ring = Ringwelle; Kegel = Wellenblatt, Front linear wie im Spiel (0,5 + (weite − 0,5) · u), Pfütze am Ende
  _kitWelle(m, richtung, halb, weite, st, dauer) {
    const E = this.element, M = this._boden(m), ring = halb >= Math.PI - 0.01, hoch = 0.35 + 0.45 * st;
    if (!this.datei('wasser_welle', { p: M, pegel: Math.min(1, st) })) { this.ton('woge', { dauer: dauer + 0.5, gain: 0.3 * st }, M); this.ton('platsch', { gain: 0.25 * st }, M); }
    if (ring) { this._ringWelle(M, 0.5, weite, hoch, dauer + 0.25, { kante: 0.35 }); this._pfuetze(M, weite * 0.6, 10); return; }
    const w = this.wasser.nimm('wellen'); w.U.fluss.value = 1.6; w.U.kante.value = 0.28; w.U.schaum.value = 1;
    const hang = this._hang(M, richtung, halb + 0.1, weite), punkt = (a, rr, y) => { const ww = richtung + a; return v3(M.x + Math.sin(ww) * rr, M.y + y + (hang ? hang(a, rr) : 0), M.z + Math.cos(ww) * rr); };
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / dauer), r = 0.5 + (weite - 0.5) * u, h = hoch * glatt(e.t / 0.12) * (1 - 0.6 * glatt((u - 0.6) / 0.4)) + 0.03;
      w.form({ m: M, richtung, breite: halb + 0.1, r, h, kipp: 0.5 + 0.5 * u, dicke: 0.8, hang });
      w.U.alpha.value = 1 - glatt((e.t - dauer) / 0.2);
      if (dt > 0 && u < 1) {
        for (let i = this.anzahl(e, 'k', 150 * st, dt); i > 0; i--) { const a = zw(-halb, halb) * 0.95, ww = richtung + a; const kamm = punkt(a, r + 0.25 * h, h * 0.95); this.tropfen.setzen({ p: kamm, v: v3(Math.sin(ww) * zw(2, 4), zw(0.5, 2), Math.cos(ww) * zw(2, 4)), leben: 0.6, farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.025, 0.04) : 0.012, schwer: 1.8, luft: 0.4, streck: 0.04, boden: kamm.y - h * 0.95 }); }
        for (let i = this.anzahl(e, 's', 34 * st, dt); i > 0; i--) { const a = zw(-halb, halb) * 0.95, ww = richtung + a, tempo = (weite - 0.5) / dauer; this._kammSpritzer(punkt(a, r, h * 0.55), v3(Math.sin(ww) * tempo * 0.8, 0, Math.cos(ww) * tempo * 0.8), 0.5 + h * 0.8); }
      }
      if (e.t >= dauer && !e.ende) { e.ende = true; this._pfuetze(punkt(0, weite * 0.6, 0), weite * 0.45, 10); }
      if (e.t > dauer + 0.2) { this.wasser.gib(w); return false; }
    }, true);
  },
  // Wasserstrahl (R, Kits): dicker Strang von a nach b ({ folgen } oder Punkt), am Ende spritzt es zurück. held: Strang in Held-Zeit
  _wasserStrahl(a, b, dauer, st, held) {
    const E = this.element, s = this.wasser.nimm('straenge'), P = x => (x?.folgen ? x.folgen() : x).clone();
    s.U.fluss.value = 9; s.U.kante.value = 0.5; s.U.kopf.value = 0.9; s.U.schaum.value = 1;
    if (!this._strahlDatei) { this.ton('woge', { dauer: dauer + 0.2, gain: 0.25 }, P(a)); this.ton('platsch', { gain: 0.2 }, P(b)); }
    this.lauf((e, dt) => {
      const t = e.t, A = P(a), B = P(b), d = B.clone().sub(A), L = Math.max(0.1, d.length()); d.normalize();
      const vor = Math.min(1, t / 0.12), k = glatt(t / 0.12) * (1 - glatt((t - dauer) / 0.15)), ende = A.clone().addScaledVector(d, L * vor);
      const quer = v3(-d.z, 0, d.x), pts = [0, 1, 2, 3, 4].map(i => { const v = i / 4, q = A.clone().lerp(ende, v); q.addScaledVector(quer, Math.sin(v * 9 - t * 30) * 0.04 * Math.sin(v * Math.PI)); q.y += Math.sin(v * Math.PI) * 0.06 * L / 8; return q; });
      s.form(pts, v => (0.05 + 0.1 * v) * st * k + 0.01);
      s.U.von.value = glatt((t - dauer) / 0.15);
      if (dt > 0 && t < dauer && vor >= 1) {
        for (let i = this.anzahl(e, 'tr', 220 * st, dt); i > 0; i--) this.tropfen.setzen({ p: ende.clone(), v: d.clone().multiplyScalar(-zw(1, 3)).add(v3(zw(-2, 2), zw(0, 2.5), zw(-2, 2))), leben: zw(0.4, 0.8), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.02, 0.035) : 0.011, schwer: 1.7, luft: 0.5, streck: 0.04 });
        // Gischt reißt vom Strahl ab und fliegt mit, am Ende zerplatzt er
        for (let i = this.anzahl(e, 'gi', 11 * L, dt); i > 0; i--) { const v = zuf(); this.wasser.schlaege.setzen({ p: A.clone().lerp(ende, v), v: d.clone().multiplyScalar(zw(5, 9)).add(v3(zw(-0.5, 0.5), zw(-0.2, 0.6), zw(-0.5, 0.5))), groesse: zw(0.45, 0.8) * (0.6 + 0.7 * v) * (0.7 + 0.3 * st), dauer: zw(0.22, 0.36), fall: 4, ab: 0.12, dreh: 6, deck: 0.8, held: !!held }); }
        for (let i = this.anzahl(e, 'pl', 15, dt); i > 0; i--) this.wasser.schlaege.setzen({ p: ende.clone().addScaledVector(d, -0.15), v: d.clone().multiplyScalar(-1.2).add(v3(zw(-0.6, 0.6), zw(0, 0.9), zw(-0.6, 0.6))), groesse: zw(1.1, 1.8) * (0.7 + 0.3 * st), dauer: zw(0.35, 0.5), fall: 3, ab: 0.05, dreh: 6, deck: 0.85, held: !!held });
      }
      if (t > dauer + 0.16) { this.wasser.gib(s); return false; }
    }, !held);
  },
  // Zone: Pfütze, flacher Strudel und eine niedrige Randwelle nach innen, Tropfen am Rand (Welt-Zeit)
  _wasserZone(b, r, dauer) {
    const E = this.element, d = this.wasser.nimm('strudel'), rand = this.wasser.nimm('wellen'), hang = this._hang(b, 0, Math.PI, r);
    d.U.fluss.value = 0.9; d.U.kante.value = 0.1; d.U.schaum.value = 0.7; rand.U.fluss.value = 1.4; rand.U.kante.value = 0.15; rand.U.schaum.value = 0.7;
    this._pfuetze(b, r, dauer + 6); this.ton('gurgeln', { dauer: Math.min(3, dauer), gain: 0.15 }, b);
    this.lauf((e, dt) => {
      const k = glatt(e.t / 0.35) * (1 - glatt((e.t - dauer) / 0.4));
      d.form({ m: b, r: Math.max(0.01, r * 0.92 * k) }); d.U.alpha.value = 0.55 * k;
      rand.form({ m: b, breite: Math.PI, r: Math.max(0.05, r * (0.97 + 0.02 * Math.sin(e.t * 3))), h: 0.16 * k + 0.01, kipp: 0.7, dicke: 0.5, seite: -1, hang });
      if (dt > 0) for (let i = this.anzahl(e, 'tr', 40 * k, dt); i > 0; i--) { const w = zuf() * 6.28; this.tropfen.setzen({ p: v3(b.x + Math.sin(w) * r, b.y + 0.12, b.z + Math.cos(w) * r), v: v3(Math.cos(w) * 0.6, zw(0.6, 1.6), -Math.sin(w) * 0.6), leben: 0.5, farbe: E.funken, breite: 0.011, schwer: 1.7, luft: 0.6, boden: b.y }); }
      if (e.t > dauer + 0.45) { this.wasser.gib(d); this.wasser.gib(rand); return false; }
    }, true);
  },
  // Schild: Wasservorhang im Bogen vor dem Helden (Welle, 1,6 m hoch, steht), Held-Zeit; lage() = { m, w }
  _wasserVorhang(lage, R, B, dauer, held) {
    const E = this.element, w = this.wasser.nimm('wellen'); w.U.fluss.value = -1.2; w.U.kante.value = 0.3; w.U.schaum.value = 0.8;
    this.ton('woge', { dauer: Math.min(2, dauer), gain: 0.2 }, lage().m);
    this.lauf((e, dt) => {
      const t = e.t, k = glatt(t / 0.2) * (1 - glatt((t - dauer + 0.35) / 0.35)), L = lage();
      w.form({ m: L.m, richtung: L.w, breite: B, r: R, h: 1.6 * k + 0.02, kipp: 0.1, dicke: 0.35 });
      if (dt > 0) for (let i = this.anzahl(e, 'tr', 60 * k, dt); i > 0; i--) { const a = L.w + zw(-B, B); this.tropfenH.setzen({ p: v3(L.m.x + Math.sin(a) * R, L.m.y + 1.6 * k * zw(0.85, 1), L.m.z + Math.cos(a) * R), v: v3(0, zw(-0.5, 0.2), 0), leben: 0.6, farbe: E.funken, breite: 0.01, schwer: 1.6, luft: 0.4, boden: L.m.y }); }
      if (t > dauer || held?.weg) { this.wasser.gib(w); return false; }
    });
  },

  // ---------- Ulti Sturzflut (aus zauberbild.ulti) ----------
  // Auftakt: Platsch an den Füßen statt Glutstoß
  _flutAuftakt(F0) {
    this._ringWelle(F0, 0.3, 2.2, 0.5, 0.6, { kante: 0.3, held: true }); this._tropfenRegen(F0.clone().setY(F0.y + 0.2), 50, { richtung: v3(0, 1, 0), buendel: 0.4, v0: 2, v1: 5, boden: F0.y, f: this.tropfenH });
    this.ton('platsch', { gain: 0.4 }, F0);
  },
  // ---------- öffentlich (gespiegelt) ----------
  // Kurzer Wurf (Links tippen): a = Hand, b = Brust des Ziels ({ folgen } = Ziel). Drei schwere Wasserkugeln schießen hintereinander in
  // FLUT.peitsche s im flachen Bogen hin und zerplatzen, unter dem Ziel fällt Wasser nach oben. Gibt { weg, u, an } zurück (an = Treffer-Zeit)
  peitsche(a, b, { folgen = null, seite = 1 } = {}) {
    const E = this.element, A = a.clone(), B = b.clone(), FLUG = FLUT.peitsche, h = { weg: false, u: 0, an: FLUG }, quer = v3(B.z - A.z, 0, A.x - B.x).normalize(), r = 0.15 * this._schlicht(0.85) * this._ms(0.5), alt = A.clone(), d = B.clone().sub(A).normalize(), L = A.distanceTo(B);
    this.ton('wusch', { schwer: 0.25, dauer: 0.22 }, A);
    this.gest.saeule.neu({ p: A, g: 0.001, leben: FLUG + 0.16, leucht: 1, d: [1, 0, zuf() * 6, E.blut ? 1 : 0], tu: (s, dt) => {
      if (folgen && !s.an) B.copy(folgen()); const u = Math.min(1, s.t / FLUG), q = Math.max(0, (s.t - FLUG) / 0.14);
      alt.copy(s.p); s.p.copy(A).lerp(B, u).addScaledVector(quer, Math.sin(u * Math.PI) * 0.05 * L * seite); s.p.y += Math.sin(u * Math.PI) * 0.04 * L; if (u > 0 && u < 1 && s.p.distanceToSquared(alt) > 1e-6) d.subVectors(s.p, alt).normalize();
      this._achse(s.q, alt.copy(d).negate(), s.t * 9); const k = glatt(s.t / 0.05); s.g.set(r * k * (1 + 0.8 * q), 1.3 * this._ms(0.3) * k * (1 - 0.8 * Math.min(1, q)), r * k * (1 + 0.8 * q)); s.d[1] = 1.05 * q;
      if (dt > 0 && u < 1) for (let i = this.anzahl(s, 'tr', 200, dt); i > 0; i--) this.tropfen.setzen({ p: s.p.clone().addScaledVector(d, -zw(0, 1.2)).add(v3(zw(-0.08, 0.08), zw(-0.08, 0.08), zw(-0.08, 0.08))), v: d.clone().multiplyScalar(zw(1, 4)).add(v3(zw(-0.6, 0.6), zw(0, 1.4), zw(-0.6, 0.6))), leben: zw(0.4, 0.8), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.25 ? 0.026 : zw(0.008, 0.014), schwer: 0.9, luft: 0.8, streck: 0.05 });
      if (u >= 1 && !s.an) { s.an = true; h.u = 1; this._wasserSchlag(B, B.clone().sub(A).setY(0).normalize(), 1); if (!E.blut) { const y = this._bodenY(B.x, B.z, B.y); if (B.y - y < 2.4) this._saeule(v3(B.x, y, B.z), 1.7 * this._ms(0.4), 0.24 * this._ms(0.3), { haengt: 0.24 }); this._zeichenUnter(B, 0.36); } }
    } });
    return h;
  },
  // Sog (Q): Strudel mit Schaumrand r m bei m (Bodenpunkt), Gischt dreht mit; nach dauer s schießt eine Fontäne hoch,
  // Spritzkrone und Ringwelle. ziele = [{ folgen }] bekommen beim Ziehen Tropfen. Ziehen und Hochwerfen macht waffen.js.
  sog(m, { r = 6, dauer = 1.4, ziele = [] } = {}) {
    const E = this.element, P = this._boden(m), RS = Math.min(3.6, r * 0.6), h = { weg: false, u: 0 };
    const d = this.wasser.nimm('strudel'); d.U.fluss.value = 1.8; d.U.kante.value = 0.12; d.U.schaum.value = 0.6;
    const rand = this.wasser.nimm('wellen'), hang = this._hang(P, 0, Math.PI, RS); rand.U.fluss.value = 2.5; rand.U.kante.value = 0.2; rand.U.schaum.value = 0.35;
    if (!this.datei('wasser_sog', { p: P })) { this.ton('gurgeln', { dauer: dauer + 0.4, gain: 0.32 }, P); this.ton('platsch', { gain: 0.3 }, P); }
    this._krone(P, 0.4, 1.0, { n: 40, schaum: 3 });
    // im Strudel jagen Wale im Kreis, je Stufe mehr und größer; am Ende springt der größte heraus
    const RG = this._rang(), GW = [0.5, 0.62, 0.75, 0.95][RG]; if (!E.blut) this._walKreis(P, [1, 2, 3, 4][RG], t => RS * (0.95 - 0.35 * glatt(t / dauer)), dauer + 0.1, GW, hang);
    // schon beim Ziehen steigen rundum Säulen und hängen als Kugeln in der Luft: das Wasser fällt nach oben
    this._rund(P, 4 + RG, RS * 0.8, (p, i) => this._saeule(p, zw(1.1, 1.5) * (1 + 0.15 * RG), 0.26 + 0.04 * RG, { warte: 0.25 + (dauer - 0.7) * i / (4 + RG), haengt: 0.42 }), true);
    this.lauf((e, dt) => {
      const auf = glatt(e.t / 0.3), zu = 1 - glatt((e.t - dauer) / 0.25), rr = RS * auf * zu;
      d.form({ m: P, r: Math.max(0.01, rr) });
      rand.form({ m: P, breite: Math.PI, r: Math.max(0.05, rr * 0.95), h: 0.24 * auf * zu + 0.02, kipp: 0.7, dicke: 0.6, seite: -1, hang });
      if (dt > 0 && e.t < dauer) {
        for (let i = this.anzahl(e, 'tr', 180, dt); i > 0; i--) { const w = zuf() * 6.28, q = P.clone().add(v3(Math.sin(w) * rr, 0.35, Math.cos(w) * rr)); this.tropfen.setzen({ p: q, v: v3(Math.cos(w) * 2.4 - Math.sin(w) * 0.8, zw(0.8, 2.2), -Math.sin(w) * 2.4 - Math.cos(w) * 0.8), leben: 0.6, farbe: E.funken, breite: zuf() < 0.3 ? 0.03 : 0.012, schwer: 1.7, luft: 0.5, streck: 0.04, boden: P.y }); }
        if (zuf() < 15 * dt * zu) { const w = zuf() * 6.28; this._schaum(P.clone().add(v3(Math.sin(w) * rr, 0.25, Math.cos(w) * rr)), 1, { richtung: v3(Math.cos(w), 0.3, -Math.sin(w)), buendel: 0.9, v0: 1, v1: 2, g: 0.6, fall: -2 }); }
        for (const z of ziele) if (z.folgen && zuf() < 42 * dt) { const g = z.folgen(); this.tropfen.setzen({ p: v3(g.x + zw(-0.3, 0.3), g.y - 1.0, g.z + zw(-0.3, 0.3)), v: v3(zw(-1, 1), zw(1, 2.5), zw(-1, 1)), leben: 0.5, farbe: E.funken, breite: 0.012, schwer: 1.7, luft: 0.6 }); }
      }
      if (e.t >= dauer && !e.zu) {
        e.zu = true;
        this._saeule(P, 3.3 * this._schlicht(0.7) * this._ms(0.4), 0.8 * this._ms(0.35), { haengt: 0.4 }); if (RG > 1) this._rund(P, [0, 0, 4, 6][RG], RS * 0.75, (p, i) => this._saeule(p, zw(2, 2.8), 0.45, { warte: 0.06 + 0.04 * i, haengt: 0.34 }), true);
        if (RG && !E.blut) this._walSprung(P, { g: [0, 0.95, 1.35, 1.9][RG], h: this._sicht(P, [0, 2, 2.8, 3.8][RG]), weit: [0, 1.4, 1.9, 2.5][RG], seite: zuf() < 0.5 ? 1 : -1, warte: 0.05 });
        this._krone(P, 0.8, 1.6, { n: 80 });
        this._ringWelle(P, 0.5, RS, 0.7, 0.6, { kante: 0.3 }); this._pfuetze(P, RS, 12);
        this.blitzLicht(P.clone().setY(P.y + 1.5), E.lichtHell, 14, 4, 7); this.wackeln(6, P);
        this.ton('platsch', { gross: 1, gain: 0.5 }, P); this.ton('woge', { dauer: 0.8, gain: 0.3 }, P);
      }
      if (e.t > dauer + 0.3 || h.weg) { this.wasser.gib(d); this.wasser.gib(rand); h.u = 1; return false; }
    }, true);
    return h;
  },
  // Welle (E): Schaumwelle bäumt sich bei m auf und rollt in Richtung richtung (0 = +Z) als Kegel ±halb bis weite m;
  // Kamm kippt mit Klumpen und Schaum nach vorn, Schaumsaum am Fuß, am Ende bricht sie in 5 Kronen.
  // Front: welleRadius(t, weite) (Treffer in waffen.js über welleZeit(d, weite)). Gibt { weg, u, r } zurück (r = Front jetzt)
  welle(m, { richtung = 0, halb = 0.61, weite = 9, hoehe = 2 } = {}) {
    const E = this.element, M = this._boden(m), w = this.wasser.nimm('wellen'), hang = this._hang(M, richtung, halb + 0.12, weite), h = { weg: false, u: 0, r: 0.6, hang };
    w.U.fluss.value = 1.6; w.U.kante.value = 0.28; w.U.schaum.value = 1;
    const T0 = FLUT.welle.dauer, punkt = (a, rr, y) => { const ww = richtung + a; return v3(M.x + Math.sin(ww) * rr, M.y + y + (hang ? hang(a, rr) : 0), M.z + Math.cos(ww) * rr); };
    this._krone(punkt(0, 0.7, 0), 0.5, 0.45, { n: 40, schaum: 2, g: 0.6 });
    this._tropfenRegen(punkt(0, 0.4, 0.2), 60, { richtung: v3(Math.sin(richtung), 0.6, Math.cos(richtung)).normalize(), buendel: 0.6, v0: 2, v1: 6, boden: M.y });
    // Wale springen mit der Front aus der Welle, je Stufe mehr und größer
    const RG = this._rang(), AN = E.blut ? 0 : [1, 2, 3, 4][RG], gw = [0.6, 0.75, 0.95, 1.35][RG]; if (RG > 2) this._waechter(M, richtung);
    for (let i = 0; i < AN; i++) { const x = AN > 1 ? 2 * i / (AN - 1) - 1 : 0, a = x * halb * 0.75, ww = richtung + a, warte = 0.08 + 0.13 * ((i * 2) % AN), T1 = 0.85 + 0.1 * gw, r0 = welleRadius(warte, weite), r1 = welleRadius(Math.min(T0, warte + T1), weite), mitte = (r0 + r1) / 2 + 0.6; this._walSprung(this._boden(punkt(a, mitte, 0.4)), { g: gw * hoehe / 2, h: 1.1 * hoehe * (0.8 + 0.25 * RG), weit: Math.max(0.8, (r1 - r0) / 2), quer: v3(Math.sin(ww), 0, Math.cos(ww)), seite: -1, warte, leben: T1, laut: 0.3 }); }
    if (!this.datei('wasser_welle', { p: M })) { this.ton('woge', { dauer: 1.5, gain: 0.45 }, M); this.ton('platsch', { gain: 0.35 }, M); } this.wackeln(6, M);
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / T0), r = welleRadius(e.t, weite);
      const hh = hoehe * (1 - 0.55 * glatt((u - 0.55) / 0.45)) * glatt(e.t / 0.18);
      h.r = r;
      w.form({ m: M, richtung, breite: halb + 0.12, r, h: hh, kipp: 0.45 + 0.6 * u, dicke: 1.1, hang });
      w.U.alpha.value = 1 - glatt((u - 0.8) / 0.2);
      if (dt > 0) {
        for (let i = this.anzahl(e, 'k', 230 * (1 - u * 0.6), dt); i > 0; i--) {
          const a = zw(-halb, halb) * 0.95, ww = richtung + a, kamm = punkt(a, r + 0.3 * hh, hh * 0.95);
          this.tropfen.setzen({ p: kamm, v: v3(Math.sin(ww) * zw(3, 5), zw(0.5, 2.5), Math.cos(ww) * zw(3, 5)), leben: 0.7, farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.03, 0.05) : 0.013, schwer: 1.8, luft: 0.4, streck: 0.04, boden: kamm.y - hh * 0.95 });
          if (zuf() < 0.3) this.tropfen.setzen({ p: kamm, v: v3(-Math.sin(ww) * zw(0.5, 1.5), zw(1.5, 3), -Math.cos(ww) * zw(0.5, 1.5)), leben: 0.6, farbe: E.funken, breite: 0.009, schwer: 1.4, luft: 1.2, boden: kamm.y - hh * 0.95 });
        }
        const tempo = Math.max(0, (r - (e.r0 ?? r)) / dt); e.r0 = r;
        for (let i = this.anzahl(e, 's', 40 * (1 - u * 0.4), dt); i > 0; i--) { const a = zw(-halb, halb) * 0.95, ww = richtung + a; this._kammSpritzer(punkt(a, r + 0.3 * hh, hh * 0.55), v3(Math.sin(ww) * tempo * 0.8, 1.2, Math.cos(ww) * tempo * 0.8), 0.5 + hh * 0.5); }
        for (let i = this.anzahl(e, 'f', 16, dt); i > 0; i--) { const a = zw(-halb, halb) * 0.9, ww = richtung + a; this._schaum(punkt(a, r + 0.5, 0.15), 1, { richtung: v3(Math.sin(ww), 0.1, Math.cos(ww)), buendel: 0.9, v0: 2.5, v1: 4, g: 0.8, fall: 0, l0: 0.3, l1: 0.5 }); }
      }
      if (Math.floor(e.t / 0.12) !== e.fl) { e.fl = Math.floor(e.t / 0.12); this._pfuetze(punkt(0, r * 0.85, 0), 1.0 + r * 0.25, 10); }
      if (u > 0.82 && !e.bricht) {
        e.bricht = true;
        for (let i = 0; i < 5; i++) { const q = punkt((i / 4 - 0.5) * 2 * halb * 0.9, r, 0); this._weltBei(i * 0.03, () => this._krone(q, 0.5, 1.2, { n: 30, schaum: 3, g: 1.1, dauer: 0.5 })); }
        this.ton('platsch', { gross: 1, gain: 0.35 }, punkt(0, r, 0));
      }
      if (u >= 1 || h.weg) { this.wasser.gib(w); h.u = 1; return false; }
    }, true);
    return h;
  },
  // durchnässt: Tropfen laufen am Körper ab, solange halten s (neu rufen, wenn der Zustand erneuert wird). Gibt { weg } zurück
  nass({ folgen = null } = {}, halten = 5) {
    const E = this.element, h = { weg: false, u: 0 };
    if (!folgen) { h.u = 1; return h; }
    this.lauf((e, dt) => {
      if (h.weg || e.t > halten) { h.u = 1; return false; }
      if (dt <= 0) return;
      const c = folgen(), st = 1 - glatt((e.t - halten + 1) / 1);
      for (let i = this.anzahl(e, 'tr', 10 * st, dt); i > 0; i--) this.tropfen.setzen({ p: v3(c.x + zw(-0.2, 0.2), c.y + zw(-0.55, 0.45), c.z + zw(-0.2, 0.2)), v: v3(zw(-0.1, 0.1), -0.3, zw(-0.1, 0.1)), leben: zw(0.4, 0.7), farbe: E.funken, breite: 0.008, schwer: 1.8, luft: 0.3, streck: 0.08 });
    }, true);
    return h;
  },
  // Platsch am Boden bei p (ein Nasser schlägt hin, Wasser schwappt aus einer Pfütze)
  platsch(p, { st = 1 } = {}) {
    const b = this._boden(p);
    this._tropfenRegen(b.clone().setY(b.y + 0.2), Math.round(30 * st), { v0: 1.5, v1: 4, unten: 0.2, boden: b.y });
    this._wKlumpen(b.clone().setY(b.y + 0.15), Math.round(8 * st), { richtung: v3(0, 1, 0), buendel: 0.4, v0: 1, v1: 3, boden: b.y });
    this._krone(b, 0.3 * st, 0.35 * st, { n: 0, schaum: 0, dauer: 0.4 });   // niedriger Schwapp, damit es auch nachts zu sehen ist
    this._schaum(b.clone().setY(b.y + 0.15), 2, { v0: 0.4, v1: 1.2, g: 0.5 * st });
    this._pfuetze(b, 0.8 * st, 8);
    this.ton('platsch', { gain: 0.25 * st }, b);
  },
};
