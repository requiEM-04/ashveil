// Klingen-Bild (Mixin KLINGENBILD): die großen Krieger-Hiebe aus dem gleichen Stoff wie der Klingen-Schweif (schwarzer Rauch,
// der sich in feine Fäden auffrisst, Fresskante in der Element-Farbe). Je Stufe dichter, heißer und länger:
//   normaler Hieb  – nur der Klingen-Schweif (zauberbild.schweif), keine Glut (Colini 09.12.)
//   Rundschlag     – Sichel in Hüfthöhe bis an den Rand der Trefferfläche, zweite Sichel als Nachbild, Glut fliegt tangential
//   Sturmschritt   – schräges Band zwischen Knie und Schulter entlang des Weges, Glut und Ruß an den Füßen, Brandmal
//   Klingenwelle   – Ulti mit Schwert in fünf Schichten: Kern (stehender Bogen fliegt WELLE.weite m), Bodenzeichen (Brandmal,
//                    Glutring, Brandspur der Spitzen), zwei Bänder als Spirale hinter dem Bogen, Aufprall am Ende, schwebende Glut
//   Aufladen       – im Einfrieren (Held-Zeit): zwei Rauchbänder wirbeln um den Helden nach oben, Glut wird angesaugt
//   Unbeugsam      – 6 s: Rauchband kreist an den Füßen, Glut steigt vom Körper (kein Leuchten am Körper)
// Farben nur aus dem Element-Blatt (E.schweif, E.glut, E.funken, E.funkenB, E.rauchT, E.licht, E.fleck, E.fleckRing), Zeiten in WELLE.
//
// Einbau (zauberbild.js): import { KLINGENBILD } …; Object.assign(Zauberbild.prototype, …, KLINGENBILD);
// Konstruktor: this._klingenPools(szene) (nach schweifR); elementSetzen: this._klingenElement(E); bereit: this._klingenLeeren();
// Öffentlich (gespiegelt, netz/spiegel.js ZAUBERBILD): rundschlag, sturmspur, klingenwelle, ultiAufladen, unbeugsam (rundschlag, sturmspur und
// klingenwelle mit Option ton: false, wenn das Spiel Datei-Töne spielt). Intern: _wellenFront für formen.elementWelle (Feuer).
// Regeln wie in gift.js: öffentliche Methoden nehmen nur Punkte, Zahlen und { folgen } und rufen keine andere öffentliche
// Methode auf, nur Werkzeuge und _Helfer. Welt-Zeit: lauf(fn, true) mit funken/ballen/flecken. Held-Zeit (läuft im Einfrieren):
// ultiAufladen mit funkenH/ballenH. Im Einfrieren nie Welt-Teilchen setzen.
import * as T from 'drei';
import { Schweif, zuf, zw } from './teilchen.js?v=n0.42';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);

// Zeiten für die Treffer (klassen.js): die Klingenwelle fliegt mit tempo m/s bis weite m, Treffer nach entlang / tempo s
export const WELLE = { tempo: 30, weite: 12 };

// Heiße Kante und Glut je Element-Art: Erde leuchtet nie, Wasser kaum; Funken voll nur bei Feuer und Blitz
const GLUT = { feuer: 1, blitz: 0.9, gift: 0.45, wasser: 0.25, erde: 0 };
const glutAnteil = E => GLUT[E.art] ?? 0.5;
const funkenAnteil = E => (E.art === 'feuer' || E.art === 'blitz' ? 1 : E.art === 'gift' ? 0.5 : 0.25);
const funkeF = (E, anteil = 0.4) => (zuf() < anteil ? E.glut : E.funken);

export const KLINGENBILD = {
  _klingenPools(szene) {
    const E = this.element, tief = v3(0, -480, 0);
    // 6 Bänder: Klingenwelle braucht 4 (Kern, Nachbild, 2 Spiralen), Aufladen 2, die noch auslaufen, wenn die Welle startet
    this.sicheln = Array.from({ length: 6 }, () => { const S = new Schweif(szene, 'rauch', { leben: 1, farbe: E.schweif }); S.frei = true; S.seit = -1; S.nr = 0; return S; });
    for (const S of this.sicheln) { S.proben = [{ t: 0, f: tief.clone(), s: v3(0, -479, 0) }, { t: 0, f: v3(0.1, -480, 0), s: v3(0.1, -479, 0) }]; S.probe(0, tief, tief, false); }
    this._klingenElement(E);
  },
  _klingenElement(E) { for (const S of this.sicheln || []) { S.U.farbe.value.set(E.schweif); S.U.glutFarbe.value.setRGB(...E.glut); } },
  _klingenLeeren() { for (const S of this.sicheln) { S.leeren(); S.frei = true; S.nr++; } },

  // Band aus dem Pool (freies zuerst, sonst das älteste). Wer es verliert, schreibt nicht mehr hinein (nr).
  _sichel({ leben = 0.8, glut = 1, dichte = [1, 1], deck = 1, enden = 0.1 } = {}) {
    const P = this.sicheln, S = P.find(x => x.frei) || P.reduce((a, b) => (a.seit < b.seit ? a : b));
    const nr = ++S.nr;
    S.frei = false; S.seit = this.uhr; S.leben = leben; S.proben = []; S.mesh.visible = false;
    S.U.glut.value = glut * glutAnteil(this.element); S.U.dichte.value.set(dichte[0], dichte[1]); S.U.deck.value = deck; S.U.enden.value = enden;
    const mein = () => S.nr === nr;
    return {
      S, mein,
      rein(t, f, s) { if (mein()) S.proben.push({ t, f, s }); },
      setzen(L) { if (mein()) S.proben = L; },
      deck(x) { if (mein()) S.U.deck.value = x; },
      bild(t) { if (mein()) S.probe(t, null, null, false); },
      weg() { if (mein()) { S.leeren(); S.frei = true; S.nr++; } },
    };
  },

  // ---------- Rundschlag (aufgeladenes Schwert) ----------
  // m: Boden unter dem Helden, blick: Blickrichtung, r: Rand der Trefferfläche, halb: halber Bogen, seite 1 = Schwung von links
  // nach rechts (von hinten gesehen), hoehe: Hüfte über m, st: Stärke (0,8 … 1,3)
  // ton: false, wenn ein Ton aus Datei den Moment schon trägt (Krieger-Tonpaket, Bass in der Datei)
  rundschlag(m, { blick = 0, r = 3, halb = 1.2, seite = 1, hoehe = 1.0, st = 1, ton = true } = {}) {
    const E = this.element, R = Math.max(1.6, r), fa = funkenAnteil(E), SW = 0.12, N = 30, y0 = m.y;
    const A = this._sichel({ leben: 0.75 + 0.15 * st, glut: 1.0, dichte: [1.2, 0.9], enden: 0.14 });
    const B = this._sichel({ leben: 0.5, glut: 0.7, dichte: [1.5, 0.9], deck: 0.7, enden: 0.18 });
    const winkel = u => seite * Math.min(2.0, halb * 1.55) * (1 - 2 * u);   // Bild etwas weiter als die Trefferfläche, die Enden krümmen sich zur Seite
    const punkt = (a, rr, y) => v3(m.x + Math.sin(blick + a) * rr, y0 + y, m.z + Math.cos(blick + a) * rr);
    // schräg stehendes Band am Rand der Fläche (innen tiefer, außen höher): von hinten liest man es als gekrümmte Sichel, zum Ende etwas tiefer
    const lage = (u, r0, r1, dy) => { const a = winkel(u), sink = 0.2 * u; return { f: punkt(a, r0, hoehe - 0.3 - sink + dy), s: punkt(a, r1, hoehe + 0.45 - sink + dy) }; };
    // kein eigenes Licht: es färbte den Boden nachts rosa; die Glut trägt die Hitze
    let iA = 0, iB = 0;
    if (ton) this.ton('sichel', { st }, m);
    this.wackeln(2.5 * st, m);
    this.lauf((e, dt) => {
      const t = e.t;
      // Proben fein bis zum Stand des Schwungs (der Bogen bleibt rund, auch bei 30 Bildern/s)
      while (dt > 0 && iA <= N && iA / N <= t / SW) {   // dt 0: Einfrieren (fremde Ulti), dann keine Welt-Teilchen
        const u = iA / N, p = lage(u, R * 0.9, R, 0), a = winkel(u);
        A.rein(u * SW, p.f, p.s); iA++;
        const rad = v3(Math.sin(blick + a), 0, Math.cos(blick + a)), tan = v3(-Math.cos(blick + a), 0, Math.sin(blick + a)).multiplyScalar(seite);
        const nf = Math.round(1.7 * st * fa + zuf() * 0.6);
        for (let k = 0; k < nf; k++) this.funken.setzen({ p: punkt(a, R * zw(0.7, 1.02), hoehe + zw(-0.05, 0.4)), v: tan.clone().multiplyScalar(zw(4, 10)).addScaledVector(rad, zw(1, 4)).add(v3(0, zw(0.3, 2.2), 0)),
          leben: zw(0.35, 0.95), farbe: funkeF(E), breite: zw(0.012, E.funkenB * 1.1), schwer: 0.5, luft: 1.6, boden: y0 });
        if (zuf() < 0.3 * st) this.ballen.setzen({ p: punkt(a, R * zw(0.6, 0.95), hoehe + 0.15), v: tan.clone().multiplyScalar(zw(0.8, 2)).addScaledVector(rad, 0.5).add(v3(0, 0.4, 0)), leben: zw(0.8, 1.4),
          groesse: [0.12, zw(0.35, 0.6)], deck: 0.8, farbe: E.rauchT, glut: 0.3 * glutAnteil(E), glutAb: 3, auftrieb: 0.35, luft: 2.2, boden: y0 });
        if (E.art === 'blitz' && iA % 6 === 0) this._bogen(punkt(a, R * 0.95, hoehe + 0.2), punkt(a + seite * 0.25, R * 0.9, hoehe + 0.35), { leben: 0.12, breite: 0.28 });
      }
      const tB = t - 0.035;
      while (dt > 0 && iB <= N && tB >= 0 && iB / N <= tB / SW) { const u = iB / N, p = lage(u, R * 1.0, R * 1.1, 0.3); B.rein(0.035 + u * SW, p.f, p.s); iB++; }
      A.bild(t); B.bild(t);
      if (t > SW + 0.12 + A.S.leben) { A.weg(); B.weg(); return false; }
    }, true);
  },

  // ---------- Welle der Fähigkeiten (Feuer) ----------
  // Statt Flämmchen und roter Brandflecken (Colini 09.12.: passen nicht zum Schwung) eine kleine Klingenwelle aus dem
  // Schweif-Stoff: stehender Bogen (Spitzen am Boden, Scheitel kniehoch bis hüfthoch, Mitte voraus) läuft im Kegel nach außen,
  // ein Nachbild folgt, am Ende frisst er sich auf. Die Spitzen schleifen Glut und Ruß über den Boden. Gleiche Front wie
  // formen.elementWelle: 0,5 + (weite − 0,5) · t / dauer. Welt-Zeit. Aufruf aus formen.elementWelle (Feuer, ohne Feuerring).
  // halb: halber Kegel (Math.PI = Ring: dann ein gleich hoher Saum rundum)
  _wellenFront(m, richtung, halb, weite, st, dauer) {
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), y0 = m.y, ring = halb >= Math.PI - 0.01, N = ring ? 40 : 22, AUS = 0.35;
    const K = this._sichel({ leben: 1, glut: 1.0, dichte: [ring ? 2.2 : 1.1, 0.9], enden: ring ? 0 : 0.06 });
    const K2 = this._sichel({ leben: 1, glut: 0.7, dichte: [ring ? 2.6 : 1.4, 0.9], deck: 0.65, enden: ring ? 0 : 0.08 });
    const d = v3(Math.sin(richtung), 0, Math.cos(richtung)), q = v3(d.z, 0, -d.x), H = 0.75 + 0.35 * st, BMIN = 0.6;
    const auf = (x, z) => this._bodenY?.(x, z, y0) ?? y0;
    // Punkt k (−1 … 1) quer über die Front bei Radius r: Bogen im Kegel; ist der Kegel schmal (Linie), gerade quer, halbe Breite BMIN
    const pkt = (k, r) => {
      if (ring || r * halb >= BMIN) { const a = richtung + k * (ring ? Math.PI : halb); return { p: v3(m.x + Math.sin(a) * r, 0, m.z + Math.cos(a) * r), rad: v3(Math.sin(a), 0, Math.cos(a)) }; }
      return { p: v3(m.x + d.x * r, 0, m.z + d.z * r).addScaledVector(q, k * BMIN), rad: d.clone() };
    };
    const breiteBei = r => (ring ? Math.PI * r : Math.max(BMIN, r * Math.sin(Math.min(halb, 1.5))));
    const rBei = t => (t < dauer ? 0.5 + (weite - 0.5) * t / dauer : weite + 0.8 * aus((t - dauer) / AUS));
    const skBei = t => (t < dauer ? 0.6 + 0.4 * aus(t / 0.08) : 1 + 0.1 * glatt((t - dauer) / AUS));
    const alterBei = t => (t < dauer ? 0.06 + 0.2 * t / dauer : 0.26 + 0.72 * glatt((t - dauer) / AUS));
    // stehender Bogen bei Radius r: am Scheitel hoch und dick, an den Spitzen am Boden, dünn und älter (Ring: gleich hoch rundum)
    const bogen = (B, t, r, alter, sk) => {
      if (!B.mein()) return;
      const L = [], W = breiteBei(r);
      for (let i = 0; i < N; i++) {
        const k = ring ? (i / (N - 1)) * 2 - 1 : Math.sin(-Math.PI / 2 + Math.PI * i / (N - 1)), cs = ring ? 0.6 : Math.sqrt(Math.max(0, 1 - k * k));
        const hh = cs * H * sk, dick = (0.12 + 0.45 * Math.pow(cs, 0.8)) * sk, vor = ring ? 0 : 0.3 * cs * sk;
        const { p, rad } = pkt(k, r), s = p.addScaledVector(rad, vor); s.y = auf(s.x, s.z) + hh;
        const { p: pf, rad: rf } = pkt(k * Math.max(0, 1 - dick / W), r), f = pf.addScaledVector(rf, vor - 0.15); f.y = auf(f.x, f.z) + Math.max(0, hh - dick);
        L.push({ t: t - klemm(alter + (ring ? 0 : 0.18 * Math.abs(k)), 0, 0.985), f, s });
      }
      B.setzen(L); B.bild(t);
    };
    this.lauf((e, dt) => {
      const t = e.t, r = rBei(t), sk = skBei(t), al = alterBei(t);
      bogen(K, t, r, al, sk);
      if (t > 0.05) bogen(K2, t, Math.max(0.5, rBei(t - 0.05)), Math.min(0.985, al + 0.22), sk * 0.88);
      if (dt > 0 && t < dauer) {
        // die Spitzen schleifen über den Boden: Glut fliegt nach außen, Ruß bleibt liegen (Ring: rundum)
        const n = this.anzahl(e, 'nf', (ring ? 60 : 40) * st * fa, dt);
        for (let j = 0; j < n; j++) {
          const { p, rad } = pkt(ring ? zw(-1, 1) : (zuf() < 0.5 ? -1 : 1) * zw(0.7, 1), r); p.y = auf(p.x, p.z) + zw(0.04, 0.2);
          this.funken.setzen({ p, v: rad.multiplyScalar(zw(2, 5)).add(v3(zw(-0.6, 0.6), zw(0.5, 2), zw(-0.6, 0.6))), leben: zw(0.3, 0.7), farbe: funkeF(E, 0.5), breite: zw(0.012, E.funkenB), schwer: 0.6, luft: 1.8, boden: y0 });
        }
        const nb = this.anzahl(e, 'nb', (ring ? 12 : 6) * st, dt);
        for (let j = 0; j < nb; j++) {
          const { p, rad } = pkt(ring ? zw(-1, 1) : (zuf() < 0.5 ? -1 : 1) * zw(0.6, 1), r - 0.3); p.y = auf(p.x, p.z) + 0.12;
          this.ballen.setzen({ p, v: rad.multiplyScalar(zw(0.6, 1.4)).add(v3(0, zw(0.2, 0.5), 0)), leben: zw(0.7, 1.2), groesse: [0.1, zw(0.3, 0.5) * st], deck: 0.75, farbe: E.rauchT, glut: 0.08 * ga, glutAb: 3, auftrieb: 0.3, luft: 2, boden: y0 });
        }
      }
      if (t > dauer + AUS) { K.weg(); K2.weg(); return false; }
    }, true);
  },

  // ---------- Sturmschritt ----------
  // folgen: Fuß des Helden, dauer: Ansturm in s, richtung: Blickwinkel des Ansturms
  sturmspur({ folgen = null } = {}, dauer = 0.24, { richtung = 0, st = 1, ton = true } = {}) {
    if (!folgen) return;
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E);
    const d = v3(Math.sin(richtung), 0, Math.cos(richtung)), q = v3(-d.z, 0, d.x);
    const B = this._sichel({ leben: 0.4, glut: 0.8, dichte: [2.2, 1.5] });
    const start = folgen().clone();
    let alt = null, ende = false;
    if (ton) this.ton('sturm', { dauer }, start);   // ton: false, wenn das Spiel den Datei-Ton sturmschritt spielt
    // Brandmal nur dunkel, ohne rote Glutsprenkel (Colini 09.12.: rote Bodenflecken zu einfach)
    this.flecken.setzen({ p: start, radius: 0.5, dauer: 6, glut: 0, glutDauer: 0, farbe: E.fleck, wachsen: 0.1 });
    this.funkenRegen(start.clone().setY(start.y + 0.2), Math.round(14 * fa * st), { richtung: v3(-d.x, 0.8, -d.z).normalize(), buendel: 0.5, v0: 2, v1: 6, l1: 0.7, boden: start.y, breite: 0.02 });
    this.lauf((e, dt) => {
      const t = e.t, p = folgen();
      if (dt > 0 && t <= dauer + 0.05) {
        // das Band beginnt eine halbe Schulterbreite hinter dem Helden (er bleibt frei sichtbar), Zwischenschritte alle 0,3 m
        // flaches, schräges Band in Kniehöhe (von hinten gesehen eine Schleifspur, verdeckt weder Held noch Ziel),
        // erst ab 1 m vom Start, damit es nicht direkt vor der Kamera liegt
        const c1 = p.clone().addScaledVector(d, -0.45), weg = (c1.x - start.x) * d.x + (c1.z - start.z) * d.z;
        const n = alt ? Math.max(1, Math.ceil(alt.distanceTo(c1) / 0.3)) : 1;
        if (weg > 1) for (let i = 1; i <= n; i++) {
          const c = alt ? alt.clone().lerp(c1, i / n) : c1, tt = t - dt * (1 - i / n);
          B.rein(tt, c.clone().addScaledVector(q, -0.45).setY(c.y + 0.15), c.clone().addScaledVector(q, 0.45).setY(c.y + 0.8));
        }
        const nf = this.anzahl(e, 'nf', 170 * fa * st, dt);
        for (let i = 0; i < nf; i++) {
          const c = alt ? alt.clone().lerp(c1, zuf()) : c1, h = zw(0.4, 1);
          this.funken.setzen({ p: c.clone().addScaledVector(q, -0.45 + 0.9 * h).setY(c.y + 0.15 + 0.65 * h), v: d.clone().multiplyScalar(-zw(1, 4)).addScaledVector(q, zw(-1, 1.5)).add(v3(0, zw(0.4, 2), 0)),
            leben: zw(0.3, 0.8), farbe: funkeF(E), breite: zw(0.01, E.funkenB), schwer: 0.45, luft: 1.8, boden: c.y });
        }
        const nr = this.anzahl(e, 'nr', 40, dt);
        for (let i = 0; i < nr; i++) this.ballen.setzen({ p: c1.clone().addScaledVector(q, zw(-0.4, 0.4)).setY(c1.y + 0.15), v: d.clone().multiplyScalar(-zw(0.3, 1)).add(v3(zw(-0.4, 0.4), zw(0.3, 0.7), zw(-0.4, 0.4))),
          leben: zw(0.8, 1.4), groesse: [0.12, zw(0.35, 0.55)], deck: 0.8, farbe: E.rauchT, glut: 0.3 * ga, glutAb: 3, auftrieb: 0.35, luft: 2, boden: c1.y });
        alt = c1;
      }
      if (!ende && t > dauer) {
        ende = true;
        this.flecken.setzen({ p: p.clone(), radius: 0.6, dauer: 6, glut: 0, glutDauer: 0, farbe: E.fleck, wachsen: 0.12 });
        this.funkenRegen(p.clone().setY(p.y + 0.9), Math.round(26 * fa * st), { richtung: d, buendel: 0.45, v0: 2, v1: 7, l1: 0.8, boden: p.y, breite: 0.024 });
        this.rauchWolke(p, 2, { r: 0.3, v: 0.8, hoch: 0.5, g: 0.6, boden: p.y, farbe: E.rauchT });
      }
      B.bild(t);
      if (t > dauer + 0.1 + B.S.leben) { B.weg(); return false; }
    }, true);
  },

  // ---------- Klingenwelle (Ulti mit Schwert) ----------
  // m: Boden unter dem Helden, richtung: Blickwinkel, weite/tempo: Flug (Treffer nach entlang / tempo), breite/hoehe: halbe
  // Spannweite und Höhe des Bogens. Schichten: Kern, Bodenzeichen, Bänder, Aufprall, Glut (Bauplan Reel 145).
  klingenwelle(m, { richtung = 0, weite = WELLE.weite, tempo = WELLE.tempo, breite = 1.7, hoehe = 2.3, st = 1, ton = true } = {}) {
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), y0 = m.y;
    const d = v3(Math.sin(richtung), 0, Math.cos(richtung)), q = v3(-d.z, 0, d.x);
    const flug = weite / tempo, AUS = 0.55, N = 24;
    const K = this._sichel({ leben: 1, glut: 1.2, dichte: [1.3, 1.0], enden: 0.06 }), K2 = this._sichel({ leben: 1, glut: 0.8, dichte: [1.6, 1.0], deck: 0.7, enden: 0.08 });
    const BD = [0, 1].map(() => this._sichel({ leben: 0.42, glut: 0.8, dichte: [2.4, 1], deck: 0.8 }));
    const zBei = t => (t < flug ? 0.6 + (weite - 0.6) * t / flug : weite + 1.6 * aus((t - flug) / AUS));
    const skBei = t => (t < flug ? 0.72 + 0.28 * aus(t / 0.1) : 1 + 0.15 * glatt((t - flug) / AUS));
    const alterBei = t => (t < flug ? 0.05 + 0.2 * t / flug : 0.25 + 0.74 * glatt((t - flug) / AUS));
    // stehender Bogen bei Abstand z: Spitzen am Boden, Scheitel führt, am Scheitel dick, an den Spitzen dünn und älter
    const bogen = (B, t, z, alter, sk) => {
      if (!B.mein()) return;
      const c = m.clone().addScaledVector(d, z), L = [], H = hoehe * sk, W = breite * sk;
      for (let i = 0; i < N; i++) {
        const ph = -Math.PI / 2 + Math.PI * i / (N - 1), sn = Math.sin(ph), cs = Math.max(0, Math.cos(ph));
        const dick = (0.22 + 0.95 * Math.pow(cs, 0.8)) * sk, vor = 0.55 * cs * sk;
        const s = c.clone().addScaledVector(q, sn * W).addScaledVector(d, vor); s.y = y0 + cs * H;
        const f = c.clone().addScaledVector(q, sn * (W - dick)).addScaledVector(d, vor - 0.15); f.y = y0 + cs * Math.max(0, H - dick);
        L.push({ t: t - klemm(alter + 0.18 * Math.abs(sn), 0, 0.985), f, s });
      }
      B.setzen(L); B.bild(t);
    };
    // Schicht 2: Bodenzeichen am Absprung (Brandmal, Glutring läuft auseinander), Druck im Bild
    this.flecken.setzen({ p: m, radius: 1.5, dauer: 10, glut: 1.6 * ga, glutDauer: 1.4, farbe: E.fleck, wachsen: 0.2 });
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + zw(-0.1, 0.1), dd = v3(Math.cos(a), 0, Math.sin(a));
      if (i % 2 === 0) this.ballen.setzen({ p: m.clone().addScaledVector(dd, 0.4).setY(y0 + 0.12), v: dd.clone().multiplyScalar(zw(4, 6)).add(v3(0, zw(0.2, 0.6), 0)), leben: zw(0.7, 1.1),
        groesse: [0.15, zw(0.4, 0.6)], deck: 0.8, farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0.1, luft: 3.4, boden: y0 });
      for (let k = 0; k < Math.round(2 * fa); k++) this.funken.setzen({ p: m.clone().addScaledVector(dd, 0.3).setY(y0 + 0.08), v: dd.clone().multiplyScalar(zw(5, 9)).add(v3(0, zw(0.3, 1.2), 0)), leben: zw(0.3, 0.6),
        farbe: funkeF(E, 0.5), breite: zw(0.012, E.funkenB), schwer: 0.5, luft: 2.4, boden: y0 });
    }
    this.funkenRegen(m.clone().setY(y0 + 0.15), Math.round(50 * fa * st), { unten: 0, v0: 3, v1: 9, l1: 1.0, schwer: 0.6, boden: y0, breite: 0.026 });
    this.rauchWolke(m, 3, { r: 0.5, v: 0.8, hoch: 0.5, g: 0.7, boden: y0, farbe: E.rauchT });
    this.nachbild?.stoss(0.3);
    this.wackeln(5 * st, m);
    if (ton) this.ton('welle', { flug }, m);
    // ein kleines Licht am Scheitel, erst 2,5 m vor dem Helden (kein rot angestrahlter Held, kein roter Boden)
    let Lw = null; const Ls = 4 * st * this.nachtF() * ga;
    let zAlt = 0.6, mal = 0, prall = false;
    const bandAlt = [null, null];
    this.lauf((e, dt) => {
      const t = e.t, z = zBei(t), sk = skBei(t), alter = alterBei(t), c = m.clone().addScaledVector(d, z);
      // Schicht 1: Kern und Nachbild (läuft 0,06 s hinterher, älter, schmaler)
      bogen(K, t, z, alter, sk);
      if (t > 0.06) bogen(K2, t, Math.max(0.4, zBei(t - 0.06)), Math.min(0.985, alter + 0.22), sk * 0.9);
      // Schicht 3: zwei Bänder als Spirale um den Weg, hinter dem Scheitel
      if (dt > 0 && t <= flug) {
        for (let j = 0; j < 2; j++) {
          const B = BD[j], von = bandAlt[j] ?? 0.6, n = Math.max(1, Math.ceil((z - von) / 0.35));
          for (let i = 1; i <= n; i++) {
            const zz = von + (z - von) * i / n, w = j * Math.PI + zz * 1.1, rr = 0.95 * skBei(t), cc = m.clone().addScaledVector(d, zz - 0.4);
            const rad = q.clone().multiplyScalar(Math.cos(w)).add(v3(0, Math.sin(w), 0)), mitte = cc.setY(y0 + 1.15 * sk);
            B.rein(t - dt * (1 - i / n), mitte.clone().addScaledVector(rad, rr - 0.09), mitte.clone().addScaledVector(rad, rr + 0.09));
          }
          bandAlt[j] = z;
        }
      }
      for (const B of BD) B.bild(t);
      // Brandspur der Spitzen: Funken und Ruß reißen aus dem Boden, alle 3 m ein Brandmal (abwechselnd links und rechts)
      if (dt > 0 && t <= flug) {
        for (const sd of [-1, 1]) {
          const tip = c.clone().addScaledVector(q, sd * breite * sk); tip.y = this._bodenY(tip.x, tip.z, y0);
          const nf = this.anzahl(e, sd < 0 ? 'fl' : 'fr', 70 * fa * st, dt);
          for (let i = 0; i < nf; i++) this.funken.setzen({ p: tip.clone().addScaledVector(d, -zw(0, z - zAlt)).add(v3(0, 0.05, 0)), v: v3(0, zw(1.5, 4.5), 0).addScaledVector(q, sd * zw(0.3, 2)).addScaledVector(d, -zw(0.5, 3)),
            leben: zw(0.3, 0.8), farbe: funkeF(E, 0.5), breite: zw(0.012, E.funkenB), schwer: 0.6, luft: 1.4, boden: tip.y });
          const nr = this.anzahl(e, sd < 0 ? 'rl' : 'rr', 16, dt);
          for (let i = 0; i < nr; i++) this.ballen.setzen({ p: tip.clone().addScaledVector(d, -zw(0, z - zAlt)).setY(tip.y + 0.12), v: v3(zw(-0.3, 0.3), zw(0.3, 0.8), zw(-0.3, 0.3)).addScaledVector(q, sd * 0.4),
            leben: zw(0.9, 1.6), groesse: [0.12, zw(0.35, 0.6)], deck: 0.82, farbe: E.rauchT, glut: 0.35 * ga, glutAb: 2.5, auftrieb: 0.3, luft: 1.8, boden: tip.y });
        }
        while (mal * 3 + 3 <= z) {
          mal++;
          const sd = mal % 2 ? -1 : 1, p = m.clone().addScaledVector(d, mal * 3).addScaledVector(q, sd * breite * 0.9); p.y = this._bodenY(p.x, p.z, y0);
          this.flecken.setzen({ p, radius: 0.55, dauer: 7, glut: 1.3 * ga, glutDauer: 1.0, farbe: E.fleck, wachsen: 0.15 });
        }
        // Schicht 5: Glut schwebt im Kielwasser
        const ns = this.anzahl(e, 'ns', 45 * fa, dt);
        for (let i = 0; i < ns; i++) this.funken.setzen({ p: c.clone().addScaledVector(d, -zw(0, 1.5)).addScaledVector(q, zw(-1.4, 1.4) * sk).setY(y0 + zw(0.3, 2.2) * sk), v: d.clone().multiplyScalar(zw(0.5, 2)).add(v3(zw(-0.3, 0.3), zw(0.2, 0.8), zw(-0.3, 0.3))),
          leben: zw(0.8, 1.8), farbe: funkeF(E, 0.6), breite: zw(0.008, 0.016), schwer: -0.05, luft: 0.9, auftrieb: 0.4 });
        zAlt = z;
      }
      // Schicht 4: Aufprall am Ende des Flugs
      if (!prall && t >= flug) {
        prall = true;
        const p = c.clone(); p.y = this._bodenY(p.x, p.z, y0);
        this.blitzLicht(p.clone().setY(p.y + 1.2), E.licht, 8 * st * ga, 6, 5);
        this.funkenRegen(p.clone().setY(p.y + 1.1), Math.round(60 * fa * st), { richtung: d, buendel: 0.3, v0: 3, v1: 12, l1: 1.2, boden: p.y, breite: 0.028 });
        this.rauchWolke(p.clone().setY(p.y + 0.6), 5, { r: 0.8, v: 1.6, hoch: 0.8, g: 0.9, boden: p.y, farbe: E.rauchT });
        this.flecken.setzen({ p, radius: 1.2, dauer: 9, glut: 1.5 * ga, glutDauer: 1.2, farbe: E.fleck, wachsen: 0.2 });
        this.wackeln(3 * st, p);
      }
      if (!Lw && z > 2.5) Lw = this.licht(E.licht, 4);
      Lw?.setzen(c.clone().setY(y0 + hoehe * 0.7 * sk), Ls * (1 - alter));
      if (t > flug + AUS + 0.05) { K.weg(); K2.weg(); for (const B of BD) B.weg(); Lw?.aus(); return false; }
    }, true);
  },

  // ---------- Ulti-Aufladen im Einfrieren (Held-Zeit) ----------
  // folgen: Fuß des Helden, dauer: bis zur Entladung (s). Zwei Rauchbänder wirbeln um den Helden nach oben, Glut wird angesaugt.
  ultiAufladen({ folgen = null } = {}, dauer = 1.15, { st = 1, ton = true } = {}) {
    if (!folgen) return;
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E);
    const BD = [0, 1].map(() => this._sichel({ leben: 0.26, glut: 1.0, dichte: [1.0, 1], enden: 0.2 }));
    if (ton) this.ton('aufladen', { dauer }, folgen());
    let w = 0;
    this.lauf((e, dt) => {
      const t = e.t, f = folgen(), u = klemm(t / dauer, 0, 1);
      if (dt > 0 && t < dauer) {
        const om = 8 + 8 * u, r = 0.72 - 0.25 * u, h = 0.25 + 1.2 * u, n = Math.max(1, Math.ceil(om * dt / 0.18));
        for (let i = 1; i <= n; i++) {
          const ww = w + om * dt * i / n, tt = t - dt * (1 - i / n);
          for (let j = 0; j < 2; j++) {
            const a = ww + j * Math.PI, hh = h + 0.35 * Math.sin(a * 0.5 + j);
            const p = v3(f.x + Math.cos(a) * r, 0, f.z + Math.sin(a) * r);
            BD[j].rein(tt, p.clone().setY(f.y + hh - 0.16), v3(f.x + Math.cos(a) * (r + 0.1), f.y + hh + 0.16, f.z + Math.sin(a) * (r + 0.1)));
          }
        }
        w += om * dt;
        // Glut wird von außen in den Helden gesaugt (Held-Zeit), dichter gegen Ende
        const ng = this.anzahl(e, 'ng', (30 + 60 * u) * fa * st, dt);
        for (let i = 0; i < ng; i++) {
          const a = zuf() * 6.28, rr = zw(1.4, 2.4), p = v3(f.x + Math.cos(a) * rr, f.y + zw(0.2, 2.0), f.z + Math.sin(a) * rr), ziel = v3(f.x, f.y + 1.1, f.z);
          const v = ziel.sub(p); const L = v.length(); v.multiplyScalar(zw(2.2, 3.2) / L).add(v3(-Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2));
          this.funkenH.setzen({ p, v, leben: Math.min(0.9, L / 3), farbe: funkeF(E, 0.5), breite: zw(0.01, E.funkenB * 0.9), schwer: 0, luft: 0.2 });
        }
        if (ga > 0 && zuf() < 0.25) this.ballenH.setzen({ p: v3(f.x + zw(-0.5, 0.5), f.y + 0.1, f.z + zw(-0.5, 0.5)), v: v3(zw(-0.2, 0.2), zw(0.5, 1.1), zw(-0.2, 0.2)), leben: zw(0.8, 1.3), groesse: [0.12, 0.4], deck: 0.85, farbe: E.rauchT, glut: 0.4 * ga, glutAb: 2, auftrieb: 0.4, luft: 1 });
      }
      for (const B of BD) B.bild(t);
      if (t > dauer + 0.5) { for (const B of BD) B.weg(); return false; }
    }, false);
  },

  // ---------- Unbeugsam (Ulti-Wirkung des Kriegers) ----------
  // folgen: Fuß des Helden, dauer s. Rauchband kreist an den Füßen, Glut steigt vom Körper, Rauchfähnchen an den Schultern.
  unbeugsam({ folgen = null } = {}, dauer = 6) {
    if (!folgen) return;
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E);
    const B = this._sichel({ leben: 0.9, glut: 0.7, dichte: [1.6, 1], deck: 0, enden: 0.25 });
    let w = 0;
    this.lauf((e, dt) => {
      const t = e.t, f = folgen(), k = glatt(t / 0.3) * (1 - glatt((t - dauer + 0.6) / 0.6));
      B.deck(0.75 * k);
      if (dt > 0 && t < dauer) {
        const n = Math.max(1, Math.ceil(3.4 * dt / 0.2));
        for (let i = 1; i <= n; i++) {
          const a = w + 3.4 * dt * i / n, r = 0.8 + 0.05 * Math.sin(a * 2.3), hh = 0.25 + 0.08 * Math.sin(a * 1.7);
          B.rein(t - dt * (1 - i / n), v3(f.x + Math.cos(a) * r, f.y + hh - 0.22, f.z + Math.sin(a) * r), v3(f.x + Math.cos(a) * (r + 0.06), f.y + hh + 0.22, f.z + Math.sin(a) * (r + 0.06)));
        }
        w += 3.4 * dt;
        const ng = this.anzahl(e, 'ng', 12 * fa * k, dt);
        for (let i = 0; i < ng; i++) {
          const a = zuf() * 6.28, rr = zw(0.15, 0.35);
          this.funken.setzen({ p: v3(f.x + Math.cos(a) * rr, f.y + zw(0.3, 1.6), f.z + Math.sin(a) * rr), v: v3(zw(-0.2, 0.2), zw(0.6, 1.4), zw(-0.2, 0.2)), leben: zw(0.8, 1.4), farbe: funkeF(E, 0.5),
            breite: zw(0.008, 0.016), schwer: -0.05, luft: 0.8, auftrieb: 0.5 });
        }
        const nr = this.anzahl(e, 'nr', 3 * k * (ga > 0 ? 1 : 0.5), dt);
        for (let i = 0; i < nr; i++) {
          const a = zuf() * 6.28;
          this.ballen.setzen({ p: v3(f.x + Math.cos(a) * 0.25, f.y + 1.45, f.z + Math.sin(a) * 0.25), v: v3(Math.cos(a) * 0.2, zw(0.4, 0.8), Math.sin(a) * 0.2), leben: zw(0.9, 1.5), groesse: [0.06, zw(0.2, 0.32)],
            deck: 0.7, farbe: E.rauchT, glut: 0.3 * ga, glutAb: 2.5, auftrieb: 0.4, luft: 1.2 });
        }
      }
      B.bild(t);
      if (t > dauer + B.S.leben) { B.weg(); return false; }
    }, true);
  },
};
