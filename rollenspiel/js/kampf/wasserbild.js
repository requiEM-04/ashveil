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
import { Funken, zuf, zw } from './teilchen.js?v=n0.130';
import { Wasser, WASSER, wasserFarben } from './wasser.js?v=n0.130';
import { UMGEBUNG } from './feuer.js?v=n0.130';
import { JETZT } from './elementfarben.js?v=n0.130';
import { herz } from './blitzfiguren.js?v=n0.130';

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
// Sturzflut: Zeit nach dem Ruck, bis die Wand (Start r0) ein Ziel in d m vom Helden erreicht
export function sturzZeit(d, r0) {
  const S = FLUT.sturz, ziel = klemm(d + S.vorn, S.r1, r0), u = (r0 - ziel) / Math.max(0.1, r0 - S.r1);
  return S.dauer * (1 - Math.cbrt(1 - klemm(u, 0, 1)));
}

export const WASSERBILD = {
  // ---------- Pools und Schritt ----------
  _wasserPools(szene) {
    const Q = this.Q, k = 0.5 + 0.5 * Q.anzahl;
    this.wasser = new Wasser(szene, { straenge: Math.round(8 + 4 * k), wellen: 8, strudel: 2, kugeln: 3, arme: 44 });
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
    const E = this.element, F = o.f ?? this.tropfen, n = Math.round((o.n ?? 70) * 0.5);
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
  _ringWelle(m, r0, r1, h0, dauer, o = {}) {
    const E = this.element, w = this.wasser.nimm('wellen'), F = o.held ? this.tropfenH : this.tropfen;
    w.U.fluss.value = 0.8; w.U.kante.value = o.kante ?? 0.1;
    // Schaumteppich hängt an der Front und bleibt danach als Netz auf dem nassen Boden liegen
    this.wasser.naesse.setzen({ p: m, radius: t => (r0 + (r1 - r0) * aus(t / dauer)) * 1.06 + 0.3, dauer: dauer + 5, nass: 0.8, schaum: this.element.blut ? 0.15 : 0.72, schaumDauer: dauer + 1.8, ring: 1 });
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / dauer), uu = aus(u), r = r0 + (r1 - r0) * uu;
      w.form({ m, breite: Math.PI, r, h: h0 * (1 - 0.8 * u) + 0.04, kipp: 0.4 + 0.5 * u, dicke: o.dicke ?? 1 });
      w.U.alpha.value = 1 - glatt((u - 0.7) / 0.3);
      if (dt > 0 && u < 0.85) for (let i = this.anzahl(e, 'g', 9 * r * (1 - u), dt); i > 0; i--) { const a = zuf() * 6.28, hh = h0 * (1 - 0.8 * u); this.wasser.schlaege.setzen({ p: v3(m.x + Math.sin(a) * (r + 0.2), m.y + hh * 0.8, m.z + Math.cos(a) * (r + 0.2)), v: v3(Math.sin(a) * 2.2, 0.9, Math.cos(a) * 2.2), groesse: zw(0.8, 1.5) * Math.max(0.45, hh), dauer: 0.5, fall: 5, ab: 0.05, dreh: 6, deck: 0.85, held: !!o.held }); }
      if (dt > 0 && zuf() < 0.8 * (1 - u)) { const a = zuf() * 6.28; F.setzen({ p: v3(m.x + Math.sin(a) * r, m.y + h0 * (1 - 0.8 * u), m.z + Math.cos(a) * r), v: v3(Math.sin(a) * 2, zw(1, 3), Math.cos(a) * 2), leben: 0.7, farbe: E.funken, breite: 0.012, schwer: 1.7, luft: 0.6, boden: m.y }); }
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
  // Wasser steigt in einer Spirale vom Boden um den Helden in die Hand (Laden, Ulti); Held-Zeit.
  // kurz (Magier-Kugel laden, Rückmeldung 09.12.: Fäden hingen zu weit runter, zu breit, wirkten wie Gelee): drei dünne Fäden
  // aus kurzem Abstand (fuss = Punkt unter der Hand), schnellerer Fluss, hellere Kante, Tropfen reißen von den Fäden ab
  _wasserSpirale(fuss, hand, dauer, { kurz = false } = {}) {
    const E = this.element, S = [0, 1, 2].map(() => this.wasser.nimm('straenge'));
    for (const s of S) { s.U.fluss.value = kurz ? -7 : -3; s.U.kante.value = kurz ? 0.32 : 0.1; s.U.alpha.value = 0.9; }
    const R0 = kurz ? 0.42 : 1.4, h = { weg: false };
    this.lauf((e, dt) => {
      if (h.weg && h.wegT == null) h.wegT = e.t;
      const H = hand().add(v3(0, 0.05, 0)), F = fuss(), u = glatt(e.t / 0.5), zu = h.wegT != null ? Math.max(0, 1 - (e.t - h.wegT) / 0.2) : 1 - glatt((e.t - dauer + 0.25) / 0.25);
      S.forEach((s, i) => {
        const w0 = i * 2.094 + e.t * (kurz ? 4.5 : 3.2), pts = [];
        for (let k = 0; k <= 6; k++) { const v = k / 6, r = R0 * (1 - v) + 0.06, w = w0 + v * 2.6; pts.push(F.clone().add(v3(Math.cos(w) * r, 0.03 + v * 0.2, Math.sin(w) * r)).lerp(H, v * v)); }
        s.form(pts, kurz ? (v => 0.004 + 0.011 * Math.pow(Math.sin(v * Math.PI), 0.6)) : (v => 0.035 + 0.02 * Math.sin(v * Math.PI))); s.U.bis.value = u; s.U.alpha.value = (kurz ? 0.8 : 0.9) * zu;
      });
      if (dt > 0 && zuf() < (kurz ? 0.35 : 0.6) * zu) { const w = zuf() * 6.28; this.tropfenH.setzen({ p: F.clone().add(v3(Math.cos(w) * R0 * 0.93, 0.05, Math.sin(w) * R0 * 0.93)), v: v3(0, 1.2, 0), ziel: H, sog: 10, leben: 0.8, farbe: E.funken, breite: kurz ? 0.007 : 0.01, schwer: 0, luft: 0.6 }); }
      // kurz: kleine Tropfen lösen sich von den Fäden und fallen (liest sich als Wasser, nicht als Gelee)
      if (kurz && dt > 0 && zu > 0) for (let n = this.anzahl(e, 'ab', 14, dt); n > 0; n--) {
        const v = zw(0.15, 0.8), w = zuf() * 6.28, r = R0 * (1 - v) + 0.06;
        this.tropfenH.setzen({ p: F.clone().add(v3(Math.cos(w) * r, 0.03 + v * 0.2, Math.sin(w) * r)).lerp(H, v * v), v: v3(zw(-0.2, 0.2), zw(-0.6, -0.2), zw(-0.2, 0.2)), leben: zw(0.25, 0.45), farbe: E.funken, breite: 0.006, schwer: 1.6, luft: 0.4 });
      }
      if (zu <= 0 || e.t > dauer) { S.forEach(s => this.wasser.gib(s)); return false; }
    });
    return h;
  },

  // ---------- Zweige aus zauberbild.js ----------
  // Hand beim Laden: kleine Wasserkugel wächst, Tropfen fallen; saugen (Flutkugel halten): Wasser steigt in der Spirale in die Hand
  _wasserHand(p, { folgen = null, art = 'feuer', radius = 0.19, wachsen = 0.27, dauer = 60, saugen = false } = {}) {
    const E = this.element, k = this.wasser.nimm('kugeln'); k.U.fluss.value = 3; k.U.kante.value = 0.22; k.U.schaum.value = 0.9; k.U.wackel.value = 1.6;
    const h = { weg: false, u: 0 }, q = p.clone();
    const rMax = saugen ? Math.min(0.22, radius * 0.5) : Math.min(0.09, radius * 0.6);
    // Laden (Rückmeldung 09.12.): die alte Kugel bleibt, zwei dünne Schwaden kreisen um sie
    let rJetzt = 0.02;
    const sp = null;   // Rückmeldung 10.12.: die drei Fäden unter der Kugel sind weg, nur die Kugel bleibt
    const sw = saugen ? this._kugelSchwaden(() => q.clone().add(v3(0, 0.06 + rJetzt, 0)), () => Math.max(0.03, rJetzt), { n: 2 }) : null;
    if (saugen) this.ton('gurgeln', { dauer: Math.min(2.4, wachsen + 0.4), gain: 0.07 }, q);   // Laden leise im Hintergrund (Rückmeldung 09.12.)
    let ende = -1;
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen());
      if (ende < 0 && (h.weg || e.t > dauer)) { ende = e.t; if (sp) sp.weg = true; if (sw) sw.weg = true; }
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.08, 0, 1), u = klemm(e.t / wachsen, 0, 1);
      const r = (0.02 + rMax * glatt(u)) * zu; rJetzt = r;
      k.form({ p: q.clone().add(v3(0, 0.06 + r, 0)), r: Math.max(0.005, r * (E.blut ? 0.92 + 0.26 * herz(e.t * (1.1 + 0.9 * u)) : 1 + 0.06 * Math.sin(e.t * 22))) });   // Blut schlägt wie ein Herz, schneller je voller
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
      if (amBoden) { this._krone(b, 0.35, 0.7, { n: 16 }); } if (amBoden) this._pfuetze(b, Math.min(1.2, 0.5 + radius * 0.3), 10);
      this.blitzLicht(p, E.lichtHell, 6, 10, 4);
      if (!this.datei(this.element.blut ? 'blut_einschlag' : 'wasser_einschlag', { p, pegel: 0.6 })) this.ton('platsch', { gain: 0.3 }, p);
      return;
    }
    const m = amBoden ? b : p.clone();
    // Größe nach Radius (Rückmeldung 11.12.: Einschlag viel größer; vorher feste Größe)
    const s = Math.min(1.7, Math.max(0.9, radius / 3.5));
    // hohe Krone nur als Tropfen und Klumpen; die Wand bleibt niedrig (hoch wirkt sie wie ein Glas-Zylinder)
    this._krone(m, 0.9 * s, 2.4 * s, { n: Math.round(140 * s), schaum: 8, g: 1.2 * s, dauer: 0.6, blatt: false });
    const HY = globalThis.HANDY?.an ? 1 : 0, KR = (E.blut ? 3 : 5) - HY;   // am Handy eine Krone und zwei Nebel weniger, dafür kommen Arme und Lanzen
    if (amBoden) for (let i = 0; i < KR; i++) { const a = i * 6.283 / KR + zuf(); this._weltBei(0.05 + i * 0.02, () => this._krone(m.clone().add(v3(Math.cos(a) * 1.5 * s, 0, Math.sin(a) * 1.5 * s)), 0.5 * s, zw(0.9, 1.5) * s, { n: 10 })); }
    this.wasser.schlaege.setzen({ p: m.clone().setY(m.y + 0.9 * s), groesse: (E.blut ? 3.4 : 4.2) * s, dauer: 0.6, ab: 0.03, fall: 1.5 }); this._spruehnebel(m, 1.8 * s, (E.blut ? 3 : 5) - 2 * HY);
    if (amBoden) this._ringWelle(m, 0.4, Math.max(1.5, radius), 1.0, 0.85, { kante: 0.3 });
    if (amBoden && E.blut) { this._lanzenkranz(m, this._mz(8, 6), { ring: 0.5 * s, neig: 0.62, L: 2.7 * s, r: 0.13 * s }); this._lanzenkranz(m, this._mz(3, 2), { ring: 0.2 * s, neig: 0.14, L: 3.5 * s, r: 0.17 * s, warte: 0.05 }); }   // Lanzen aus Blut brechen auf
    if (amBoden && !E.blut) this._arme(m, this._mz(5, 3), { ring: 0.45 * s, L: 2.7 * s * this._ms(0.3), r: 0.17 * s * this._ms(0.25), auf: 0.22, halten: 0.16 });   // aus der Krone schlagen Fangarme nach außen
    this._tropfenRegen(m.clone().setY(m.y + 0.3), Math.round(160 * s), { richtung: v3(0, 1, 0), buendel: 0.5, v0: 3 * s, v1: 9 * s, l1: 1.3, boden: b.y });
    this._wKlumpen(m.clone().setY(m.y + 0.4), Math.round(50 * s), { richtung: v3(0, 1, 0), buendel: 0.3, v0: 3 * s, v1: 8 * s, boden: b.y });
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; this._schaum(m.clone().add(v3(Math.cos(a) * 1.6 * s, 0.3, Math.sin(a) * 1.6 * s)), 1, { richtung: v3(Math.cos(a), 0.4, Math.sin(a)), buendel: 0.8, v0: 2, v1: 4, g: 1.1, warte: 0.05 }); }
    if (amBoden) this._pfuetze(m, Math.max(1.2, radius * 0.7) + 0.5, 14);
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
    const punkt = (a, rr, y) => { const ww = richtung + a; return v3(M.x + Math.sin(ww) * rr, M.y + y, M.z + Math.cos(ww) * rr); };
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / dauer), r = 0.5 + (weite - 0.5) * u, h = hoch * glatt(e.t / 0.12) * (1 - 0.6 * glatt((u - 0.6) / 0.4)) + 0.03;
      w.form({ m: M, richtung, breite: halb + 0.1, r, h, kipp: 0.5 + 0.5 * u, dicke: 0.8 });
      w.U.alpha.value = 1 - glatt((e.t - dauer) / 0.2);
      if (dt > 0 && u < 1) {
        for (let i = this.anzahl(e, 'k', 150 * st, dt); i > 0; i--) { const a = zw(-halb, halb) * 0.95, ww = richtung + a; this.tropfen.setzen({ p: punkt(a, r + 0.25 * h, h * 0.95), v: v3(Math.sin(ww) * zw(2, 4), zw(0.5, 2), Math.cos(ww) * zw(2, 4)), leben: 0.6, farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.025, 0.04) : 0.012, schwer: 1.8, luft: 0.4, streck: 0.04, boden: M.y }); }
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
    const E = this.element, d = this.wasser.nimm('strudel'), rand = this.wasser.nimm('wellen');
    d.U.fluss.value = 0.9; d.U.kante.value = 0.1; d.U.schaum.value = 0.7; rand.U.fluss.value = 1.4; rand.U.kante.value = 0.15; rand.U.schaum.value = 0.7;
    this._pfuetze(b, r, dauer + 6); this.ton('gurgeln', { dauer: Math.min(3, dauer), gain: 0.15 }, b);
    this.lauf((e, dt) => {
      const k = glatt(e.t / 0.35) * (1 - glatt((e.t - dauer) / 0.4));
      d.form({ m: b, r: Math.max(0.01, r * 0.92 * k) }); d.U.alpha.value = 0.55 * k;
      rand.form({ m: b, breite: Math.PI, r: Math.max(0.05, r * (0.97 + 0.02 * Math.sin(e.t * 3))), h: 0.16 * k + 0.01, kipp: 0.7, dicke: 0.5, seite: -1 });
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
  // Einfrieren (Held-Zeit): Wasser steigt in die Hand, weit hinter der Mitte wächst eine Wand mit Schaumkrone
  _flutFrost(Z, F, M, r, handP, dauer) {
    const E0 = this.element, S = FLUT.sturz, zuM = v3(M.x - F.x, 0, M.z - F.z), dist = zuM.length();
    const R0 = klemm(dist + r * 0.9, 8, 34), HALB = Math.asin(Math.min(S.halbMax, (r + 1) / R0)), H = klemm(R0 * 0.42, 4, 8), RICHT = Math.atan2(zuM.x, zuM.z);
    const W = Z.flut = { m: F.clone(), richtung: RICHT, halb: HALB, r0: R0, r: R0, h: 0.3, zeit: d => sturzZeit(d, R0) };
    Z.h.flut = W;
    Z.kugel = this.wasser.nimm('kugeln'); Z.kugel.U.fluss.value = 3; Z.kugel.U.kante.value = 0.2; Z.kugel.U.schaum.value = 0.9;
    Z.spirale = this._wasserSpirale(() => F.clone(), handP, dauer + 0.05);
    Z.wand = this.wasser.nimm('wellen'); Z.wand.U.fluss.value = 1.2; Z.wand.U.kante.value = 0.3; Z.wand.U.schaum.value = 1.1;
    // Riesenarme brechen im Halbkreis hinter den Zielen aus dem Boden, beugen sich über sie und warten auf den Schlag
    const RA = klemm(r * 0.75, 3, 5.2);
    Z.arme = E0.blut ? [] : [0, -0.8, 0.8, -1.6, 1.6, -2.35, 2.35].slice(0, this._mz(5, 2)).map((x, i) => {
      const w = RICHT + x, p = v3(M.x + Math.sin(w) * RA, 0, M.z + Math.cos(w) * RA); p.y = this._bodenY(p.x, p.z, M.y + 0.5) - 0.1;
      return this._arm(p, w + Math.PI, { L: RA * (1.75 - 0.12 * Math.abs(x)) * this._ms(0.2), r: (0.46 - 0.08 * Math.abs(x)) * this._ms(0.25), auf: dauer * 0.6, warte: dauer * (0.1 + 0.07 * i), halten: 0, ende: 0.8, held: true, wucht: 1.5 });
    });
    this.ton('gurgeln', { dauer: 2.2, gain: 0.2 }); this.ton('woge', { dauer: 2.4, gain: 0.35 }); this.ton('rumpeln', { dauer: 2.4, gain: 0.35 });
    this.lauf((e, dt) => {
      if (Z.entladen || !Z.wand) return false;
      const u = Math.min(1, e.t / (dauer * 0.92)), hp = handP().add(v3(0, 0.16, 0));
      if (Z.kugel) Z.kugel.form({ p: hp, r: 0.05 + 0.18 * glatt(e.t / dauer) });
      W.h = 0.3 + (H - 0.3) * glatt(u); W.r = R0 - 1.2 * u;
      this._flutWand(Z, W.r, W.h, 0.15 + 0.25 * u);
      if (dt > 0) this._kammGischt(W, 0.4 + 0.6 * u, dt, true);
    });
  },
  _flutWand(Z, r, h, kipp) { const W = Z.flut; Z.wand.form({ m: W.m, richtung: W.richtung, breite: W.halb, r, h, kipp, dicke: 1.3, seite: -1 }); },
  // Gischt weht vom Kamm, Schaum am Fuß (held: Held-Pools, sonst Welt)
  _kammGischt(W, st, dt, held) {
    const E = this.element, F = held ? this.tropfenH : this.tropfen, m = W.m, r = W.r, h = W.h;
    const punkt = (a, rr, y) => { const w = W.richtung + a; return v3(m.x + Math.sin(w) * rr, m.y + y, m.z + Math.cos(w) * rr); };
    for (let i = this.anzahl(W, held ? 'gH' : 'gW', 360 * st, dt); i > 0; i--) {
      const a = zw(-W.halb, W.halb) * 0.9, w = W.richtung + a, k = punkt(a, r - 0.35 * h, h * zw(0.85, 1));
      F.setzen({ p: k, v: v3(Math.sin(w) * zw(0.5, 2), zw(1, 3.5), Math.cos(w) * zw(0.5, 2)), leben: zw(0.8, 1.4), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.25 ? zw(0.03, 0.05) : 0.012, schwer: 1.2, luft: 0.9, streck: 0.04, boden: m.y });
    }
    // Kamm reißt zu Gischt auf, am Fuß schäumt es; beides läuft mit der Wand mit
    const tempo = held || !dt ? 0 : klemm((r - (W.rAlt ?? r)) / dt, -14, 0); W.rAlt = r;
    for (let i = this.anzahl(W, held ? 'sH' : 'sW', 52 * st, dt); i > 0; i--) { const a = zw(-W.halb, W.halb) * 0.9, w = W.richtung + a; this._kammSpritzer(punkt(a, r + 0.1 * h, h * zw(0.78, 0.9)), v3(Math.sin(w) * tempo * 0.9, 1, Math.cos(w) * tempo * 0.9), 0.7 + h * 0.2, { held, fall: held ? 3 : 9 }); }
    for (let i = this.anzahl(W, held ? 'fH' : 'fW', 26 * st, dt); i > 0; i--) { const a = zw(-W.halb, W.halb) * 0.95, w = W.richtung + a; this._kammSpritzer(punkt(a, r - 0.2, 0), v3(Math.sin(w) * tempo * 0.9, 0, Math.cos(w) * tempo * 0.9), 0.8 + h * 0.12, { held }); }
  },
  // Ruck (Welt-Zeit): die Wand rollt auf den Helden zu, wird höher, kippt, bricht ab der Hälfte und läuft als Schaumteppich aus.
  // Treffer setzt waffen.js: Z.h.flut.zeit(d) = Sekunden nach dem Ruck, bis die Front ein Ziel in d m vom Helden erreicht
  _flutLos(Z) {
    const E = this.element, S = FLUT.sturz, W = Z.flut;
    if (Z.kugel) { this.wasser.gib(Z.kugel); Z.kugel = null; }
    if (Z.spirale) Z.spirale.weg = true;
    (Z.arme ?? []).forEach((h, i) => this._weltBei(0.12 + 0.07 * ((i * 2) % 5), () => { h.los = true; }));   // einer nach dem anderen klatscht auf die Ziele
    if (!W || !Z.wand) return;
    const r0 = W.r, h0 = W.h; W.r0 = r0; W.zeit = d => sturzZeit(d, r0);
    let gebrochen = false;
    // Datei wasser_ulti (Brandung, Sturz, Beben in einem): dann ohne gebaute Woge, Rumpeln und Bruch
    const df = this.datei('wasser_ulti', { p: W.m });
    if (!df) { this.ton('woge', { dauer: 1.8, gain: 0.55 }); this.ton('rumpeln', { dauer: 2.2, gain: 0.6 }); }
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / S.dauer), r = r0 + (S.r1 - r0) * aus(u);
      const h = (h0 + 1.0 * glatt(u / 0.35)) * (1 - 0.95 * glatt((u - 0.45) / 0.3)) + 0.08, kipp = 0.4 + 0.75 * glatt(u / 0.5);
      W.r = r; W.h = h;
      this._flutWand(Z, r, h, kipp);
      Z.wand.U.alpha.value = 1 - glatt((u - 0.7) / 0.3);   // läuft flach und dunkel aus (kein weißer Hügel vor dem Helden)
      if (dt > 0) this._kammGischt(W, u < 0.42 ? 1 : u < 0.6 ? 0.35 : 0.2, dt, false);
      if (!gebrochen && u > 0.5) {
        gebrochen = true; this.wackeln(18, W.m); this.nachbild?.stoss(0.4);
        if (!df) { this.ton('platsch', { gross: 1, gain: 0.9 }, W.m); this.ton('druck', {}, W.m); }
        const vorn = (a, rr, y = 0) => { const w = W.richtung + a; return v3(W.m.x + Math.sin(w) * rr, W.m.y + y, W.m.z + Math.cos(w) * rr); };
        this.blitzLicht(vorn(0, r + 2, 3), E.lichtHell, 14, 2.5, 8);   // schwächer: weiter weg standen die Puppen sonst weiß angemalt
        for (let i = 0; i < 7; i++) { const q = vorn((i / 6 - 0.5) * 2 * W.halb * 0.85, r + 1.5); this._weltBei(i * 0.025, () => this._krone(q, 1.2, 3.2, { n: 70, schaum: 2, g: 0.6, dauer: 0.8, blatt: false })); }
        for (let i = 0; i < 12; i++) { const a = zw(-W.halb, W.halb) * 0.9, w = W.richtung + a; this._schaum(vorn(a, r + 0.5, zw(0.5, 1.6)), 1, { richtung: v3(-Math.sin(w), 0.35, -Math.cos(w)), buendel: 0.6, v0: 3, v1: 7, g: 1.6, fall: -5, l0: 0.45, l1: 0.7 }); }
        for (let i = 0; i < 5; i++) this._spruehnebel(vorn(zw(-W.halb, W.halb) * 0.8, r), 2.4, 2);
        const zurueck = v3(-Math.sin(W.richtung), 0.6, -Math.cos(W.richtung)).normalize();
        // Wasser schlägt an der Bruchstelle auf und läuft von dort flach nach allen Seiten aus
        const bruch = vorn(0, r + 1.2); this._weltBei(0.12, () => this._ringWelle(bruch, 0.8, Math.max(4, W.halb * r * 0.9), 0.4, 1.1, { kante: 0.35 }));
        this._wKlumpen(vorn(0, r + 1, 1.5), 90, { richtung: zurueck, buendel: 0.35, v0: 4, v1: 11, breite: 0.07, l0: 0.8, l1: 1.4, boden: W.m.y });
      }
      if (u >= 1) {
        this.wasser.gib(Z.wand); Z.wand = null; W.u = 1;
        const vorn = rr => v3(W.m.x + Math.sin(W.richtung) * rr, W.m.y, W.m.z + Math.cos(W.richtung) * rr);
        this._pfuetze(vorn(Math.min(8, r0 * 0.45)), 9, 16); this._pfuetze(vorn(3.5), 4, 14);
        this.ton('woge', { dauer: 1.2, gain: 0.3 }, W.m);
        return false;
      }
    }, true);
  },
  _flutAbbruch(Z) {
    if (Z.kugel) { this.wasser.gib(Z.kugel); Z.kugel = null; }
    if (Z.wand) { this.wasser.gib(Z.wand); Z.wand = null; }
    if (Z.spirale) Z.spirale.weg = true;
    for (const h of Z.arme ?? []) if (h.arm) this.wasser.arme.gib(h.arm);
  },

  // ---------- öffentlich (gespiegelt) ----------
  // Peitsche (Links tippen): a = Hand, b = Brust des Ziels ({ folgen } = Ziel). Strang schnellt in FLUT.peitsche s hin,
  // knallt mit Klumpen und Schaum, reißt hinten ab und zerfällt. Gibt { weg, u, an } zurück (an = Treffer-Zeit)
  peitsche(a, b, { folgen = null, seite = 1 } = {}) {
    const E = this.element, A = a.clone(), B = b.clone(), s = this.wasser.nimm('straenge'), FLUG = FLUT.peitsche, h = { weg: false, u: 0, an: FLUG };
    s.U.fluss.value = 8; s.U.kante.value = 0.42; s.U.kopf.value = 1.1; s.U.schaum.value = 1;
    const quer = v3(B.z - A.z, 0, A.x - B.x).normalize(), pts = Array.from({ length: 9 }, () => v3());
    this.ton('wusch', { schwer: 0.25, dauer: 0.22 }, A);
    this.lauf((e, dt) => {
      if (folgen && !e.an) B.copy(folgen());
      const t = e.t, u = Math.min(1, t / FLUG), amp = 0.9 * (1 - u) + 0.1, zerfall = Math.max(0, (t - FLUG) / 0.32);
      for (let k = 0; k <= 8; k++) {
        const v = k / 8, q = pts[k].copy(A).lerp(B, v * Math.min(1, u * 1.1));
        q.addScaledVector(quer, Math.sin(v * Math.PI * 1.4 - t * 26) * amp * Math.sin(v * Math.PI) * seite);
        q.y += Math.sin(v * Math.PI) * (1.0 * (1 - u) + 0.22) - zerfall * zerfall * 0.9 * (0.3 + v);
      }
      s.form(pts, v => (0.035 + 0.06 * v) * (1 - 0.45 * zerfall));
      s.U.bis.value = 1.02; s.U.von.value = Math.min(1.02, Math.max(0, u * 0.45 - 0.05) + zerfall * 0.65);
      if (dt > 0) {
        for (let i = this.anzahl(e, 'tr', 240, dt); i > 0; i--) { const q = pts[Math.floor(zw(Math.max(1, s.U.von.value * 8), 8.99))]; this.tropfen.setzen({ p: q.clone(), v: quer.clone().multiplyScalar(zw(-2, 2)).add(v3(0, zw(-0.2, 1.2), 0)), leben: zw(0.4, 0.7), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.25 ? 0.03 : zw(0.008, 0.014), schwer: 1.7, luft: 0.6, streck: 0.04 }); }
        if (u < 1 && zuf() < 45 * dt) this._schaum(pts[8], 1, { richtung: B.clone().sub(A).normalize().negate(), buendel: 0.6, v0: 0.5, v1: 1.5, g: 0.6, fall: -3, l0: 0.25, l1: 0.4 });
        if (zerfall > 0 && zerfall < 0.6) for (let i = this.anzahl(e, 'zs', 26, dt); i > 0; i--) this._schaum(pts[Math.floor(zw(2, 8.9))], 1, { v0: 0.2, v1: 0.8, g: 0.55, fall: -5, l0: 0.3, l1: 0.45 });
        if (zerfall > 0) for (let i = this.anzahl(e, 'z', 120, dt); i > 0; i--) { const q = pts[Math.min(8, Math.floor((s.U.von.value + zuf() * 0.2) * 8))]; this.tropfen.setzen({ p: q.clone(), v: v3(zw(-0.6, 0.6), zw(-0.6, 0.4), zw(-0.6, 0.6)), leben: 0.7, farbe: E.ausbruchFunken, breite: zw(0.02, 0.04), schwer: 1.8, luft: 0.4, streck: 0.03 }); }
      }
      if (t >= FLUG && !e.an) { e.an = true; this._wasserSchlag(B, B.clone().sub(A).setY(0).normalize(), 1); }
      if (zerfall >= 1 || h.weg) { this.wasser.gib(s); h.u = 1; return false; }
    }, true);
    return h;
  },
  // Sog (Q): Strudel mit Schaumrand r m bei m (Bodenpunkt), Gischt dreht mit; nach dauer s schießt eine Fontäne hoch,
  // Spritzkrone und Ringwelle. ziele = [{ folgen }] bekommen beim Ziehen Tropfen. Ziehen und Hochwerfen macht waffen.js.
  sog(m, { r = 6, dauer = 1.4, ziele = [] } = {}) {
    const E = this.element, P = this._boden(m), RS = Math.min(3.6, r * 0.6), h = { weg: false, u: 0 };
    const d = this.wasser.nimm('strudel'); d.U.fluss.value = 1.8; d.U.kante.value = 0.12; d.U.schaum.value = 1;
    const rand = this.wasser.nimm('wellen'); rand.U.fluss.value = 2.5; rand.U.kante.value = 0.2; rand.U.schaum.value = 0.7;
    if (!this.datei('wasser_sog', { p: P })) { this.ton('gurgeln', { dauer: dauer + 0.4, gain: 0.32 }, P); this.ton('platsch', { gain: 0.3 }, P); }
    this._krone(P, 0.4, 1.0, { n: 40, schaum: 3 });
    if (!E.blut) this._arme(P, this._mz(6, 4), { ring: RS * 0.8, innen: true, L: 2.4 * this._ms(0.3), r: 0.15 * this._ms(0.2), auf: 0.35, halten: Math.max(0.2, dauer - 0.4), ende: 0.45 });   // greifen nach allem, was der Strudel zieht
    this.lauf((e, dt) => {
      const auf = glatt(e.t / 0.3), zu = 1 - glatt((e.t - dauer) / 0.25), rr = RS * auf * zu;
      d.form({ m: P, r: Math.max(0.01, rr) });
      rand.form({ m: P, breite: Math.PI, r: Math.max(0.05, rr * 0.95), h: 0.38 * auf * zu + 0.02, kipp: 0.7, dicke: 0.6, seite: -1 });
      if (dt > 0 && e.t < dauer) {
        for (let i = this.anzahl(e, 'tr', 180, dt); i > 0; i--) { const w = zuf() * 6.28, q = P.clone().add(v3(Math.sin(w) * rr, 0.35, Math.cos(w) * rr)); this.tropfen.setzen({ p: q, v: v3(Math.cos(w) * 2.4 - Math.sin(w) * 0.8, zw(0.8, 2.2), -Math.sin(w) * 2.4 - Math.cos(w) * 0.8), leben: 0.6, farbe: E.funken, breite: zuf() < 0.3 ? 0.03 : 0.012, schwer: 1.7, luft: 0.5, streck: 0.04, boden: P.y }); }
        if (zuf() < 15 * dt * zu) { const w = zuf() * 6.28; this._schaum(P.clone().add(v3(Math.sin(w) * rr, 0.25, Math.cos(w) * rr)), 1, { richtung: v3(Math.cos(w), 0.3, -Math.sin(w)), buendel: 0.9, v0: 1, v1: 2, g: 0.6, fall: -2 }); }
        for (const z of ziele) if (z.folgen && zuf() < 42 * dt) { const g = z.folgen(); this.tropfen.setzen({ p: v3(g.x + zw(-0.3, 0.3), g.y - 1.0, g.z + zw(-0.3, 0.3)), v: v3(zw(-1, 1), zw(1, 2.5), zw(-1, 1)), leben: 0.5, farbe: E.funken, breite: 0.012, schwer: 1.7, luft: 0.6 }); }
      }
      if (e.t >= dauer && !e.zu) {
        e.zu = true;
        this._fontaene(P, 3.6, 0.55, 1.1);
        this._krone(P, 0.8, 2.0, { n: 120, schaum: 8, g: 1.3 });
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
    const E = this.element, M = this._boden(m), w = this.wasser.nimm('wellen'), h = { weg: false, u: 0, r: 0.6 };
    w.U.fluss.value = 1.6; w.U.kante.value = 0.28; w.U.schaum.value = 1;
    const T0 = FLUT.welle.dauer, punkt = (a, rr, y) => { const ww = richtung + a; return v3(M.x + Math.sin(ww) * rr, M.y + y, M.z + Math.cos(ww) * rr); };
    this._krone(punkt(0, 0.7, 0), 0.5, 0.45, { n: 40, schaum: 2, g: 0.6 });
    this._tropfenRegen(punkt(0, 0.4, 0.2), 60, { richtung: v3(Math.sin(richtung), 0.6, Math.cos(richtung)).normalize(), buendel: 0.6, v0: 2, v1: 6, boden: M.y });
    // Fangarme reiten in der Welle mit und schlagen zu, wenn sie bricht
    const arme = E.blut ? [] : Array.from({ length: this._mz(4, 3) }, (_, i, n = this._mz(4, 3)) => 0.75 * (2 * i / (n - 1) - 1)).map((x, i) => this._arm(punkt(x * halb, 0.6, 0), richtung + x * halb, { L: hoehe * zw(1.9, 2.4), r: 0.18, auf: 0.4, halten: 0.05 + T0 * zw(0.38, 0.5), warte: 0.05 * i, ort: () => punkt(x * halb, h.r + 0.35, -0.05) }));
    if (!this.datei('wasser_welle', { p: M })) { this.ton('woge', { dauer: 1.5, gain: 0.45 }, M); this.ton('platsch', { gain: 0.35 }, M); } this.wackeln(6, M);
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / T0), r = welleRadius(e.t, weite);
      const hh = hoehe * (1 - 0.55 * glatt((u - 0.55) / 0.45)) * glatt(e.t / 0.18);
      h.r = r;
      w.form({ m: M, richtung, breite: halb + 0.12, r, h: hh, kipp: 0.45 + 0.6 * u, dicke: 1.1 });
      w.U.alpha.value = 1 - glatt((u - 0.8) / 0.2);
      if (dt > 0) {
        for (let i = this.anzahl(e, 'k', 230 * (1 - u * 0.6), dt); i > 0; i--) {
          const a = zw(-halb, halb) * 0.95, ww = richtung + a, kamm = punkt(a, r + 0.3 * hh, hh * 0.95);
          this.tropfen.setzen({ p: kamm, v: v3(Math.sin(ww) * zw(3, 5), zw(0.5, 2.5), Math.cos(ww) * zw(3, 5)), leben: 0.7, farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.03, 0.05) : 0.013, schwer: 1.8, luft: 0.4, streck: 0.04, boden: M.y });
          if (zuf() < 0.3) this.tropfen.setzen({ p: kamm, v: v3(-Math.sin(ww) * zw(0.5, 1.5), zw(1.5, 3), -Math.cos(ww) * zw(0.5, 1.5)), leben: 0.6, farbe: E.funken, breite: 0.009, schwer: 1.4, luft: 1.2, boden: M.y });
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
