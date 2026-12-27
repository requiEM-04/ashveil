// Klingen-Bild (Mixin KLINGENBILD): die großen Krieger-Hiebe aus dem gleichen Stoff wie der Klingen-Schweif (schwarzer Rauch,
// der sich in feine Fäden auffrisst, Fresskante in der Element-Farbe). Je Stufe dichter, heißer und länger:
//   normaler Hieb  – nur der Klingen-Schweif (zauberbild.schweif), keine Glut (Rückmeldung 09.12.)
//   Rundschlag     – Sichel in Hüfthöhe bis an den Rand der Trefferfläche, zweite Sichel als Nachbild, Glut fliegt tangential
//   Sturmschritt   – schräges Band zwischen Knie und Schulter entlang des Weges, Glut und Ruß an den Füßen, Brandmal
//   Klingenwelle   – Ulti mit Schwert in fünf Schichten: Kern (stehender Bogen fliegt WELLE.weite m), Bodenzeichen (Brandmal,
//                    Glutring, Brandspur der Spitzen), zwei Bänder als Spirale hinter dem Bogen, Aufprall am Ende, schwebende Glut
//   Aufladen       – im Einfrieren (Held-Zeit): zwei Rauchbänder wirbeln um den Helden nach oben, Glut wird angesaugt
//   Unbeugsam      – 6 s: Rauchband kreist an den Füßen, Glut steigt vom Körper (kein Leuchten am Körper)
// Berserker und Schurke (gleiche Regeln: Schweif ruhig, keine Flämmchen, keine roten Kästen, kein Licht am Helden):
//   Raserei        – Ausbruch (Rauchring läuft weg), dann Puls: alle 0,8 s zwei flache Rauchringe an den Füßen, Glut an den Schultern
//   Hammer-Ulti    – Aufschlag (Risse, Brocken, dunkles Brandmal) und stehender Rauchring, der bis 7 m läuft
//   Ausfall        – schmales Band auf der Schwertseite, am Ende zwei Druckringe quer zum Stich
//   Schattenschritt– Rauchring am Start, flaches Rauchband zum Ziel, dort schließt sich ein Ring um ihn
//   Schattentanz   – 6 s: kurze Klingenschnitte aus Rauch zucken um ihn, Rauch löst sich vom Körper
// Farben nur aus dem Element-Blatt (E.schweif, E.glut, E.funken, E.funkenB, E.rauchT, E.licht, E.fleck, E.fleckRing), Zeiten in WELLE.
//
// Einbau (zauberbild.js): import { KLINGENBILD } …; Object.assign(Zauberbild.prototype, …, KLINGENBILD);
// Konstruktor: this._klingenPools(szene) (nach schweifR); elementSetzen: this._klingenElement(E); bereit: this._klingenLeeren();
// Öffentlich (gespiegelt, netz/spiegel.js ZAUBERBILD): rundschlag, sturmspur, klingenwelle, ultiAufladen, unbeugsam, raserei, hammerStoss,
// stichspur, schattenweg, schattentanz (rundschlag, sturmspur, klingenwelle, ultiAufladen, raserei, hammerStoss mit Option ton: false, wenn
// das Spiel Datei-Töne spielt). Intern: _wellenFront für formen.elementWelle (Feuer) und hammerStoss, _ringBand für Ringe am Boden.
// Regeln wie in gift.js: öffentliche Methoden nehmen nur Punkte, Zahlen und { folgen } und rufen keine andere öffentliche
// Methode auf, nur Werkzeuge und _Helfer. Welt-Zeit: lauf(fn, true) mit funken/ballen/flecken. Held-Zeit (läuft im Einfrieren):
// ultiAufladen mit funkenH/ballenH. Im Einfrieren nie Welt-Teilchen setzen.
import * as T from 'drei';
import { Schweif, zuf, zw } from './teilchen.js?v=n0.132';
import { WAFFENBILD } from './waffenbild.js?v=n0.132';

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
    // 8 Bänder (Ausfall braucht 6): Klingenwelle braucht 4 (Kern, Nachbild, 2 Spiralen), Aufladen 2, die noch auslaufen, wenn die Welle startet
    this.sicheln = Array.from({ length: 8 }, () => { const S = new Schweif(szene, { leben: 1, farbe: E.schweif }); S.frei = true; S.seit = -1; S.nr = 0; return S; });
    for (const S of this.sicheln) { S.proben = [{ t: 0, f: tief.clone(), s: v3(0, -479, 0) }, { t: 0, f: v3(0.1, -480, 0), s: v3(0.1, -479, 0) }]; S.probe(0, tief, tief, false); }
    this._klingenElement(E);
    this._waffenPools(szene);
  },
  _klingenElement(E) { for (const S of this.sicheln || []) this._schwungElement(S, E); },
  _schwungElement(S, E) { const U = S.U; U.farbe.value.set(E.schweif); U.glutFarbe.value.setRGB(...E.glut); U.grund.value.setRGB(...(E.schweifGrund ?? [0.01, 0.006, 0.008])); U.staub.value = E.art === 'erde' ? 0.8 : 0.012; },
  _klingenLeeren() { this._waffenLeeren(); for (const S of this.sicheln) { S.leeren(); S.frei = true; S.nr++; } },

  // Band aus dem Pool (freies zuerst, sonst das älteste). Wer es verliert, schreibt nicht mehr hinein (nr).
  _sichel({ leben = 0.8, glut = 1, deck = 1, enden = 0.1, reif = 0, kante = 1 } = {}) {
    const P = this.sicheln, S = P.find(x => x.frei) || P.reduce((a, b) => (a.seit < b.seit ? a : b));
    const nr = ++S.nr;
    S.frei = false; S.seit = this.uhr; S.leben = leben; S.leeren(); S.fest = false;
    this._schwungElement(S, this.element); S.U.glut.value = glut * glutAnteil(this.element); S.U.saat.value = zuf(); S.U.deck.value = deck; S.U.enden.value = enden; S.U.reif.value = reif; S.U.kante.value = kante;
    const mein = () => S.nr === nr;
    // Blut: flüssiger Bogen (blutbild._blutSichel) statt Rauch; die Sichel rechnet weiter ihre Proben, zeigt sich aber nicht
    const blut = this.element.art === 'wasser' && this._blutSichel ? this._blutSichel(leben) : null;   // Wasser und Blut
    if (blut) S.U.deck.value = 0;
    return {
      S, mein,
      rein(t, f, s) { if (mein()) S.proben.push({ t, f, s }); },
      setzen(L) { if (mein()) { S.fest = true; S.proben = L; } },
      deck(x) { if (mein() && !blut) S.U.deck.value = x; },
      bild(t) { if (mein()) { S.probe(t, null, null, false); blut?.bild(t, S.proben); } },
      weg() { if (mein()) { S.leeren(); S.frei = true; S.nr++; } blut?.weg(); },
    };
  },

  // ---------- Rundschlag (aufgeladenes Schwert) ----------
  // m: Boden unter dem Helden, blick: Blickrichtung, r: Rand der Trefferfläche, halb: halber Bogen der Trefferfläche, seite 1 = Schwung
  // von links nach rechts (von hinten gesehen), hoehe: Hüfte über m, st: Stärke (0,8 … 1,3).
  // ton: false, wenn ein Ton aus Datei den Moment schon trägt (Krieger-Tonpaket, Bass in der Datei)
  // Rückmeldung 11.12. (Effekt zu schwach, Reichweite nicht zu sehen), drei Schichten:
  //   Fächer – dicker Schwung direkt an der Klinge (0,6 … 2,4 m), läuft mit dem Schwung, Glut fliegt tangential
  //   Sichel – löst sich aus dem Fächer und fliegt bis an den Rand der Trefferfläche (so sieht man die Reichweite): innen tief,
  //            außen hoch (von hinten lesbar), Mitte dick, Enden dünn und älter; ein Nachbild folgt; am Rand Glut nach außen
  //   Boden  – Ruß und Glut schleifen unter der Sichel über den Boden, Druck am Fuß flach nach vorn (kein Brandfleck, kein Licht)
  rundschlag(m, { blick = 0, r = 3, halb = 1.2, seite = 1, hoehe = 1.0, st = 1, ton = true } = {}) {
    const E = this.element, R = Math.max(2.6, r), fa = funkenAnteil(E), ga = glutAnteil(E), y0 = m.y, tag = this._tagAnteil();
    const SW = 0.1, N = 30, R0 = 2.0, T0 = 0.04, FLUG = 0.05 + 0.025 * (R - R0), AUS = 0.34;
    const A = this._sichel({ leben: 0.4 + 0.1 * st, glut: 1.1, enden: 0.12 });
    const K = this._sichel({ leben: 1, glut: 1.15, enden: 0.05 });
    const K2 = this._sichel({ leben: 1, glut: 0.75, deck: 0.65, enden: 0.08 });
    const W = Math.min(2.0, halb * 1.3);   // Bild etwas weiter als die Trefferfläche
    const winkel = u => seite * W * (1 - 2 * u);
    const punkt = (a, rr, y) => v3(m.x + Math.sin(blick + a) * rr, y0 + y, m.z + Math.cos(blick + a) * rr);
    const radial = a => v3(Math.sin(blick + a), 0, Math.cos(blick + a));
    // Fächer: schräg (innen tiefer, außen höher), zum Ende des Schwungs etwas tiefer
    const facher = u => { const a = winkel(u), sink = 0.15 * u; return { f: punkt(a, 0.6, hoehe - 0.4 - sink), s: punkt(a, 2.4, hoehe + 0.3 - sink) }; };
    const rBei = tt => (tt < FLUG ? R0 + (R - R0) * tt / FLUG : R + 0.5 * aus((tt - FLUG) / AUS));
    const skBei = tt => (tt < FLUG ? 0.7 + 0.3 * aus(tt / 0.06) : 1 + 0.1 * glatt((tt - FLUG) / AUS));
    const alterBei = tt => (tt < FLUG ? 0.05 + 0.15 * tt / FLUG : 0.2 + 0.78 * glatt((tt - FLUG) / AUS));
    // Sichel bei Radius rr: Mitte radial 1,1 m tief und 0,75 m hoch, Enden dünn, tiefer und älter
    const sichel = (B, t, rr, alter, sk) => {
      if (!B.mein()) return;
      const L = [];
      for (let i = 0; i < N; i++) {
        const k = -1 + 2 * i / (N - 1), cs = Math.sqrt(Math.max(0, 1 - k * k)), a = seite * k * W;
        const dick = (0.2 + 0.9 * Math.pow(cs, 0.8)) * sk, hoch = (0.25 + 0.5 * cs) * sk, ym = hoehe - 0.3 * (1 - cs);
        L.push({ t: t - klemm(alter + 0.22 * Math.abs(k), 0, 0.985), f: punkt(a, Math.max(0.4, rr - dick), ym - 0.45 * hoch), s: punkt(a, rr, ym + 0.55 * hoch) });
      }
      B.setzen(L); B.bild(t);
    };
    // Druck am Fuß: Ruß flach nach vorn in den Bogen, etwas Glut
    for (let i = 0; i < 14; i++) {
      const a = zw(-1, 1) * W, dd = radial(a);
      this.ballen.setzen({ p: m.clone().addScaledVector(dd, 0.6).setY(y0 + 0.1), v: dd.clone().multiplyScalar(zw(3.5, 6.5)).add(v3(0, zw(0.1, 0.5), 0)), leben: zw(0.5, 0.9) * (1 - 0.4 * tag),
        groesse: [0.12, zw(0.35, 0.55) * (1 - 0.25 * tag)], deck: 0.8 + 0.2 * tag, farbe: E.rauchT, glut: 0.3 * ga, glutAb: 3, auftrieb: 0.1, luft: 3.4, boden: y0 });
      for (let k = 0; k < Math.round(2 * fa); k++) this.funken.setzen({ p: m.clone().addScaledVector(dd, 0.5).setY(y0 + 0.08), v: dd.clone().multiplyScalar(zw(5, 9)).add(v3(0, zw(0.3, 1.2), 0)), leben: zw(0.3, 0.6),
        farbe: funkeF(E, 0.5), breite: zw(0.012, E.funkenB), schwer: 0.5, luft: 2.4, boden: y0 });
    }
    let iA = 0, rand = false;
    if (ton) this.ton('sichel', { st }, m);
    this.wackeln(3.5 * st, m);
    this.nachbild?.stoss(0.25 * st);
    this.lauf((e, dt) => {
      const t = e.t, tt = t - T0;
      // Fächer: Proben fein bis zum Stand des Schwungs (der Bogen bleibt rund, auch bei 30 Bildern/s)
      while (dt > 0 && iA <= N && iA / N <= t / SW) {   // dt 0: Einfrieren (fremde Ulti), dann keine Welt-Teilchen
        const u = iA / N, p = facher(u), a = winkel(u);
        A.rein(u * SW, p.f, p.s); iA++;
        const rad = radial(a), tan = v3(-Math.cos(blick + a), 0, Math.sin(blick + a)).multiplyScalar(seite);
        const nf = Math.round(2.2 * st * fa + zuf() * 0.6);
        for (let k = 0; k < nf; k++) this.funken.setzen({ p: punkt(a, zw(1.2, 2.4), hoehe + zw(-0.2, 0.35)), v: tan.clone().multiplyScalar(zw(4, 10)).addScaledVector(rad, zw(1, 4)).add(v3(0, zw(0.3, 2.2), 0)),
          leben: zw(0.35, 0.9), farbe: funkeF(E), breite: zw(0.012, E.funkenB * 1.1), schwer: 0.5, luft: 1.6, boden: y0 });
        if (E.art === 'blitz' && iA % 6 === 0) this._bogen(punkt(a, 2.2, hoehe + 0.2), punkt(a + seite * 0.25, 2.0, hoehe + 0.35), { leben: 0.12, breite: 0.28 });
      }
      A.bild(t);
      // Sichel und Nachbild
      if (tt >= 0) {
        const rr = rBei(tt), sk = skBei(tt), al = alterBei(tt);
        sichel(K, t, rr, al, sk);
        if (tt > 0.05) sichel(K2, t, Math.max(R0, rBei(tt - 0.05)), Math.min(0.985, al + 0.22), sk * 0.88);
        // unter der Front schleifen Glut und Ruß über den Boden
        if (dt > 0 && tt < FLUG) {
          const nf = this.anzahl(e, 'nf', 80 * st * fa, dt);
          for (let j = 0; j < nf; j++) {
            const a = seite * zw(-1, 1) * W, p = punkt(a, rr * zw(0.85, 1), 0); p.y = this._bodenY(p.x, p.z, y0) + zw(0.05, 0.25);
            this.funken.setzen({ p, v: radial(a).multiplyScalar(zw(3, 7)).add(v3(zw(-0.5, 0.5), zw(0.6, 2.4), zw(-0.5, 0.5))), leben: zw(0.3, 0.7), farbe: funkeF(E, 0.5), breite: zw(0.012, E.funkenB), schwer: 0.6, luft: 1.8, boden: y0 });
          }
          const nb = this.anzahl(e, 'nb', 60 * st, dt);
          for (let j = 0; j < nb; j++) {
            const a = seite * zw(-1, 1) * W, p = punkt(a, Math.max(0.6, rr - 0.4), 0); p.y = this._bodenY(p.x, p.z, y0) + 0.12;
            this.ballen.setzen({ p, v: radial(a).multiplyScalar(zw(0.8, 1.8)).add(v3(0, zw(0.2, 0.5), 0)), leben: zw(0.6, 1.1) * (1 - 0.4 * tag), groesse: [0.1, zw(0.3, 0.5) * st],
              deck: 0.78, farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0.25, luft: 2.2, boden: y0 });
          }
        }
        // am Rand: Glut springt nach außen weiter
        if (!rand && tt >= FLUG && dt > 0) {
          rand = true;
          for (let j = 0, n = Math.round(45 * fa * st); j < n; j++) {
            const a = seite * zw(-1, 1) * W;
            this.funken.setzen({ p: punkt(a, R, hoehe + zw(-0.3, 0.4)), v: radial(a).multiplyScalar(zw(2, 6)).add(v3(0, zw(0.4, 2), 0)), leben: zw(0.3, 0.8), farbe: funkeF(E, 0.5), breite: zw(0.012, E.funkenB), schwer: 0.6, luft: 1.8, boden: y0 });
          }
          this.wackeln(1.5 * st, punkt(0, R, 0));
        }
      }
      if (t > T0 + FLUG + AUS + 0.02 && t > SW + 0.12 + A.S.leben) { A.weg(); K.weg(); K2.weg(); return false; }
    }, true);
  },

  // ---------- Welle der Fähigkeiten (Feuer) ----------
  // Statt Flämmchen und roter Brandflecken (Rückmeldung 09.12.: passen nicht zum Schwung) eine kleine Klingenwelle aus dem
  // Schweif-Stoff: stehender Bogen (Spitzen am Boden, Scheitel kniehoch bis hüfthoch, Mitte voraus) läuft im Kegel nach außen,
  // ein Nachbild folgt, am Ende frisst er sich auf. Die Spitzen schleifen Glut und Ruß über den Boden. Gleiche Front wie
  // formen.elementWelle: 0,5 + (weite − 0,5) · t / dauer. Welt-Zeit. Aufruf aus formen.elementWelle (Feuer, ohne Feuerring).
  // halb: halber Kegel (Math.PI = Ring: dann ein gleich hoher Saum rundum)
  _wellenFront(m, richtung, halb, weite, st, dauer) {
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), y0 = m.y, ring = halb >= Math.PI - 0.01, N = ring ? 40 : 22, AUS = 0.35;
    const K = this._sichel({ leben: 1, glut: 1.0, enden: ring ? 0 : 0.06 });
    const K2 = this._sichel({ leben: 1, glut: 0.7, deck: 0.65, enden: ring ? 0 : 0.08 });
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
    const B = this._sichel({ leben: 0.5, glut: 0.7, deck: 0.8, enden: 0.1, reif: 1, kante: 0.15 });
    const start = folgen().clone();
    let alt = null, ende = false;
    if (ton) this.ton('sturm', { dauer }, start);   // ton: false, wenn das Spiel den Datei-Ton sturmschritt spielt
    // Brandmal nur dunkel, ohne rote Glutsprenkel (Rückmeldung 09.12.: rote Bodenflecken zu einfach)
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
        // Flammen schlagen aus der Spur (nur Feuer), dahinter schließt sich der Rauch
        const nh = E.art === 'feuer' ? this.anzahl(e, 'nh', 110 * st, dt) : 0;
        for (let i = 0; i < nh; i++) {
          const c = alt ? alt.clone().lerp(c1, zuf()) : c1;
          this.feuerballen.setzen({ p: c.clone().addScaledVector(q, zw(-0.35, 0.35)).setY(c.y + zw(0.08, 0.3)), v: d.clone().multiplyScalar(zw(0.5, 2.5)).add(v3(zw(-0.4, 0.4), zw(0.6, 1.6), zw(-0.4, 0.4))), groesse: [zw(0.08, 0.14), zw(0.24, 0.4)], leben: zw(0.3, 0.5), kraft: 0.95, von: zw(0.28, 0.4), luft: 3.5, auftrieb: 2.6, boden: c.y });
        }
        const nr = this.anzahl(e, 'nr', 40, dt);
        for (let i = 0; i < nr; i++) this.ballen.setzen({ p: c1.clone().addScaledVector(q, zw(-0.4, 0.4)).setY(c1.y + 0.15), v: d.clone().multiplyScalar(-zw(0.3, 1)).add(v3(zw(-0.4, 0.4), zw(0.3, 0.7), zw(-0.4, 0.4))),
          leben: zw(0.8, 1.4), groesse: [0.12, zw(0.4, 0.65)], deck: 0.55, farbe: E.rauchT, glut: 0.6 * ga, glutAb: 3, auftrieb: 0.35, luft: 2, boden: c1.y });
        alt = c1;
      }
      if (!ende && t > dauer) {
        ende = true;
        this.flecken.setzen({ p: p.clone(), radius: 0.6, dauer: 6, glut: 0, glutDauer: 0, farbe: E.fleck, wachsen: 0.12 });
        this.funkenRegen(p.clone().setY(p.y + 0.9), Math.round(26 * fa * st), { richtung: d, buendel: 0.45, v0: 2, v1: 7, l1: 0.8, boden: p.y, breite: 0.024 });
        this.rauchWolke(p, 2, this._rauchTag({ r: 0.3, v: 0.8, hoch: 0.5, g: 0.6, boden: p.y, farbe: E.rauchT }));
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
    const K = this._sichel({ leben: 1, glut: 1.2, enden: 0.06 }), K2 = this._sichel({ leben: 1, glut: 0.8, deck: 0.7, enden: 0.08 });
    const BD = [0, 1].map(() => this._sichel({ leben: 0.42, glut: 0.8, deck: 0.8 }));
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
    // Am Tag kürzer und dichter (Rückmeldung 10.12.: keine graubraune Wolke beim Aufschlag), siehe _rauchTag
    const tag = this._tagAnteil();
    this.flecken.setzen({ p: m, radius: 1.5, dauer: 10, glut: 1.6 * ga, glutDauer: 1.4, farbe: E.fleck, wachsen: 0.2 });
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + zw(-0.1, 0.1), dd = v3(Math.cos(a), 0, Math.sin(a));
      if (i % 2 === 0) this.ballen.setzen({ p: m.clone().addScaledVector(dd, 0.4).setY(y0 + 0.12), v: dd.clone().multiplyScalar(zw(1.5, 6)).add(v3(0, zw(0.2, 0.6), 0)), leben: zw(0.7, 1.1) * (1 - 0.4 * tag),   // Weite und Größe streuen, sonst liest sich der Ring als Perlenkette
        groesse: [0.2, zw(0.4, 0.95) * (1 - 0.25 * tag)], deck: zw(0.55, 0.8) + 0.2 * tag, farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0.1, luft: 3.4, boden: y0 });
      for (let k = 0; k < Math.round(2 * fa); k++) this.funken.setzen({ p: m.clone().addScaledVector(dd, 0.3).setY(y0 + 0.08), v: dd.clone().multiplyScalar(zw(5, 9)).add(v3(0, zw(0.3, 1.2), 0)), leben: zw(0.3, 0.6),
        farbe: funkeF(E, 0.5), breite: zw(0.012, E.funkenB), schwer: 0.5, luft: 2.4, boden: y0 });
    }
    this.funkenRegen(m.clone().setY(y0 + 0.15), Math.round(50 * fa * st), { unten: 0, v0: 3, v1: 9, l1: 1.0, schwer: 0.6, boden: y0, breite: 0.026 });
    this.rauchWolke(m, 3, this._rauchTag({ r: 0.5, v: 0.8, hoch: 0.5, g: 0.7, boden: y0, farbe: E.rauchT }));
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
          // Ruß in dichter Reihe flach am Boden (nach Weg, nicht nach Zeit) und kurz: einzelne Ballen in Abständen lasen sich als Perlenkette in der Luft
          const RW = globalThis.HANDY?.an ? 0.7 : 0.45, RS = sd < 0 ? 'rl' : 'rr'; e[RS] ??= 0.6;
          for (; e[RS] < z; e[RS] += RW) {
            const p = m.clone().addScaledVector(d, e[RS]).addScaledVector(q, sd * breite * sk * zw(0.93, 1.05)); p.y = this._bodenY(p.x, p.z, y0) + 0.05;
            this.ballen.setzen({ p, v: v3(zw(-0.2, 0.2), zw(0.05, 0.3), zw(-0.2, 0.2)).addScaledVector(q, sd * zw(0.3, 0.9)), leben: zw(0.35, 0.7), groesse: [0.16, zw(0.26, 0.4) * (RW > 0.6 ? 1.25 : 1)], deck: 0.7, farbe: E.rauchT, glut: 0.3 * ga, glutAb: 3, auftrieb: 0.05, luft: 2.4, boden: p.y - 0.05 });
          }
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
        this.rauchWolke(p.clone().setY(p.y + 0.2), 6, this._rauchTag({ r: 1.2, v: 2.4, hoch: 0.35, g: 0.7, l0: 1, l1: 1.9, boden: p.y, farbe: E.rauchT }));   // flach am Boden, kein Ballen in der Luft
        this.flecken.setzen({ p, radius: 1.2, dauer: 9, glut: 1.5 * ga, glutDauer: 1.2, farbe: E.fleck, wachsen: 0.2 });
        this.wackeln(3 * st, p);
      }
      if (!Lw && z > 2.5) Lw = this.licht(E.licht, 4);
      Lw?.setzen(c.clone().setY(y0 + hoehe * 0.7 * sk), Ls * (1 - alter));
      if (t > flug + AUS + 0.05) { K.weg(); K2.weg(); for (const B of BD) B.weg(); Lw?.aus(); return false; }
    }, true);
  },

  // ---------- Werkzeug: Rauchring um m (Raserei-Puls, Ausbruch) ----------
  // stehender Ring aus dem Schweif-Stoff: untere Kante h0, obere h1 über dem Boden, oben etwas weiter (öffnet sich nach außen)
  // Windung: ein Rauchfaden schraubt sich um m hoch und zieht sich zusammen. u 0..1 Fortschritt, w0 Startwinkel; der Kopf läuft vorn, das Ende zerfasert
  _windung(B, t, m, u, w0, { r0 = 1.25, r1 = 0.32, hoch = 1.55, weit = 5, lang = 2.8, breit = 0.42, N = 24 } = {}) {
    if (!B.mein()) return;
    const L = [], g = aus(u), weg = glatt((u - 0.4) / 0.6);
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), gk = aus(klemm(u - (1 - k) * 0.22, 0, 1)), w = w0 + weit * g - (1 - k) * lang * Math.min(1, u * 5), r = r0 + (r1 - r0) * gk;
      const y = m.y + 0.12 + hoch * gk * (0.35 + 0.65 * k), b = breit * (0.35 + 0.65 * Math.sin(Math.PI * (0.15 + 0.7 * k)));
      const f = v3(m.x + Math.cos(w) * r, y, m.z + Math.sin(w) * r), s = v3(m.x + Math.cos(w) * (r + 0.05), y + b, m.z + Math.sin(w) * (r + 0.05));
      L.push({ t: t - klemm((1 - k) * 0.55 + weg, 0.03, 0.985), f, s });
    }
    B.setzen(L); B.bild(t);
  },
  _ringBand(B, t, m, r, h0, h1, alter, N = 36, weit = 0.18) {
    if (!B.mein()) return;
    const L = [], ro = r + weit * (h1 - h0), a0 = (m.x * 7.3 + m.z * 3.1) % 6.283;
    for (let i = 0; i < N; i++) {
      const a = a0 + (i / (N - 1)) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      const f = v3(m.x + c * r, 0, m.z + sn * r), s = v3(m.x + c * ro, 0, m.z + sn * ro);
      f.y = this._bodenY(f.x, f.z, m.y) + h0; s.y = this._bodenY(s.x, s.z, m.y) + h1;
      L.push({ t: t - klemm(alter, 0, 0.985), f, s });
    }
    B.setzen(L); B.bild(t);
  },

  // ---------- Raserei (Berserker R, Ulti-Wirkung Wutausbruch) ----------
  // folgen: Fuß des Helden, dauer s. stoss: Ausbruch am Anfang (Rauchring läuft weg, Ruß flach nach außen, Glut springt hoch).
  // Danach schlägt der Puls: alle 0,8 s zwei kurze Rauchringe an den Füßen (ba-bumm), Glut steigt von Schultern und Armen,
  // Rauchfähnchen an den Schultern. Kein Leuchten am Körper, keine Flämmchen. Welt-Zeit.
  raserei({ folgen = null } = {}, dauer = 6, { st = 1, stoss = true, ton = true } = {}) {
    if (!folgen) return;
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), m0 = folgen().clone(), y0 = m0.y;
    if (ton) { this.ton('knurren', { dauer: 1.0, gain: 0.32 }, m0); this.ton('druck', {}, m0); }
    if (stoss) {
      const R = this._sichel({ leben: 1, glut: 0.7, enden: 0, reif: 1, kante: 0.5 });
      this.flecken.setzen({ p: m0, radius: 1.1, dauer: 6, glut: 0, glutDauer: 0, farbe: E.fleck, wachsen: 0.15 });
      // Ruß flach nach außen, langsam genug, dass er vor der Kamera liegen bleibt (rote Schlieren im Bild)
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2 + zw(-0.25, 0.25), dd = v3(Math.cos(a), 0, Math.sin(a)); if (i % 4 === 3) continue;
        this.ballen.setzen({ p: m0.clone().addScaledVector(dd, zw(0.2, 0.5)).setY(y0 + zw(0.1, 0.3)), v: dd.clone().multiplyScalar(zw(0.7, 3.3)).add(v3(0, zw(0.2, 0.5), 0)), leben: zw(0.7, 1.0),
          groesse: [0.2, zw(0.4, 0.85)], deck: zw(0.5, 0.8), farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0.15, luft: 3.2, boden: y0 });
      }
      this.funkenRegen(m0.clone().setY(y0 + 1.0), Math.round(40 * fa * st), { unten: -0.3, v0: 2, v1: 6, l1: 0.9, schwer: 0.5, boden: y0, breite: 0.022 });
      this.wackeln(6 * st, m0);
      this.lauf(e => {
        const t = e.t, u = aus(t / 0.32);
        this._ringBand(R, t, m0, 0.45 + 2.1 * u, 0.02, 0.85 - 0.45 * u, 0.06 + 0.92 * glatt((t - 0.1) / 0.4), 36, 0.5);
        if (t > 0.6) { R.weg(); return false; }
      }, true);
    }
    const PULS = 0.8, pulse = [];
    let naechster = stoss ? 0.55 : 0.1;
    this.lauf((e, dt) => {
      const t = e.t, f = folgen(), k = glatt(t / 0.3) * (1 - glatt((t - dauer + 0.6) / 0.6));
      // Puls: zwei Ringe kurz nacheinander, flach an den Füßen
      if (dt > 0 && t >= naechster && t < dauer - 0.4) {
        pulse.push({ B: this._sichel({ leben: 1, glut: 0.6, deck: 0.75, enden: 0, reif: 1, kante: 0.5 }), t0: t, gross: 1 });
        this.bei(0.17, () => { if (e.t < dauer) pulse.push({ B: this._sichel({ leben: 1, glut: 0.45, deck: 0.55, enden: 0, reif: 1, kante: 0.5 }), t0: e.t, gross: 0.75 }); });
        naechster += PULS;
      }
      for (let i = pulse.length - 1; i >= 0; i--) {
        const P = pulse[i], tp = t - P.t0, u = aus(tp / 0.24);
        this._ringBand(P.B, t, f, 0.4 + 1.1 * u * P.gross * st, 0.02, (0.32 - 0.12 * u) * P.gross, 0.15 + 0.83 * glatt(tp / 0.34), 28, 0.9);
        if (tp > 0.36) { P.B.weg(); pulse.splice(i, 1); }
      }
      if (dt > 0 && t < dauer) {
        // Glut steigt von Schultern und Armen, Rauchfähnchen an den Schultern
        const ng = this.anzahl(e, 'ng', 16 * fa * k * st, dt);
        for (let i = 0; i < ng; i++) {
          const a = zuf() * 6.28, rr = zw(0.18, 0.38);
          this.funken.setzen({ p: v3(f.x + Math.cos(a) * rr, f.y + zw(0.9, 1.6), f.z + Math.sin(a) * rr), v: v3(Math.cos(a) * 0.3, zw(0.8, 1.8), Math.sin(a) * 0.3), leben: zw(0.6, 1.1), farbe: funkeF(E, 0.5),
            breite: zw(0.008, 0.016), schwer: -0.05, luft: 0.8, auftrieb: 0.5 });
        }
        const nr = this.anzahl(e, 'nr', 4 * k * (ga > 0 ? 1 : 0.5), dt);
        for (let i = 0; i < nr; i++) {
          const sd = zuf() < 0.5 ? -1 : 1, a = zuf() * 6.28;
          this.ballen.setzen({ p: v3(f.x + Math.cos(a) * 0.22 * sd, f.y + 1.45, f.z + Math.sin(a) * 0.22 * sd), v: v3(Math.cos(a) * 0.25, zw(0.5, 0.9), Math.sin(a) * 0.25), leben: zw(0.8, 1.3), groesse: [0.06, zw(0.2, 0.3)],
            deck: 0.7, farbe: E.rauchT, glut: 0.3 * ga, glutAb: 2.5, auftrieb: 0.4, luft: 1.2 });
        }
      }
      if (t > dauer + 0.5) { for (const P of pulse) P.B.weg(); return false; }
    }, true);
  },

  // ---------- Hammer-Ulti (Wutausbruch mit Hammer) ----------
  // m: Boden unter dem Helden, radius/tempo: die Front läuft mit tempo m/s bis radius (Treffer nach Abstand / tempo).
  // Mitte: Risse, Splitter, Brocken, Krumen (Werkzeuge aus nahkampf.js), dunkles Brandmal ohne Glut, Ruß flach nach außen;
  // Front: stehender Rauchring (_wellenFront, Ring). Kein Licht (färbte Held und Boden rot), kein gemalter Ring. Welt-Zeit.
  hammerStoss(m, { radius = 7, tempo = 20, st = 2, ton = true } = {}) {
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), y0 = m.y, N = this.nah;
    N?.risse.setzen({ p: m.clone(), radius: 2.8, dauer: 9, auf: 0.1, flaeche: 0.5 });
    this._splitter?.(m.clone().setY(y0 + 0.12), Math.round(10 * st), { v0: 2, v1: 9, g: 1, boden: y0 });
    for (let i = 0; i < 3; i++) N?.brocken.setzen({ p: m.clone().add(v3(zw(-0.4, 0.4), 0.15, zw(-0.4, 0.4))), v: v3(zw(-2.5, 2.5), zw(3, 5), zw(-2.5, 2.5)), groesse: zw(0.07, 0.12), leben: zw(2.5, 3.5), sinken: 0.6, prall: 0.3, boden: y0 });
    this._krumen?.(m.clone().setY(y0 + 0.08), Math.round(30 * st), { richtung: v3(0, 1, 0), buendel: 0.35, v0: 2, v1: 9, boden: y0 });
    this.flecken.setzen({ p: m, radius: 2.4, dauer: 10, glut: 0, glutDauer: 0, farbe: E.fleck, wachsen: 0.12 });
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + zw(-0.08, 0.08), dd = v3(Math.cos(a), 0, Math.sin(a));
      if (i % 4 !== 3) this.ballen.setzen({ p: m.clone().addScaledVector(dd, zw(0.3, 0.7)).setY(y0 + 0.15), v: dd.clone().multiplyScalar(zw(1.2, 5.2)).add(v3(0, zw(0.3, 0.7), 0)), leben: zw(0.8, 1.1),
        groesse: [0.22, zw(0.5, 1.05)], deck: zw(0.55, 0.8), farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0.1, luft: 3.4, boden: y0 });
      for (let k = 0; k < Math.round(2 * fa); k++) this.funken.setzen({ p: m.clone().addScaledVector(dd, 0.4).setY(y0 + 0.1), v: dd.clone().multiplyScalar(zw(6, 12)).add(v3(0, zw(0.5, 2), 0)), leben: zw(0.3, 0.7),
        farbe: funkeF(E, 0.5), breite: zw(0.012, E.funkenB), schwer: 0.5, luft: 2.2, boden: y0 });
    }
    this.funkenRegen(m.clone().setY(y0 + 0.2), Math.round(50 * fa * st), { unten: 0, v0: 3, v1: 10, l1: 1.0, schwer: 0.6, boden: y0, breite: 0.026 });
    this.rauchWolke(m, 4, this._rauchTag({ r: 0.6, v: 1.0, hoch: 0.6, g: 0.8, boden: y0, farbe: E.rauchT }));
    this.nachbild?.stoss(0.35);
    this.wackeln(8 * st, m);
    if (ton) { this.ton('druck', {}, m); this.ton('fels', { gross: 1, gain: 0.5 }, m); this.ton('rumpeln', { dauer: 0.8, gain: 0.45 }, m); }
    this._wellenFront(m, 0, Math.PI, radius, st, radius / tempo);
  },

  // ---------- Ausfall (Schurke, gehaltenes Schwert) ----------
  // folgen: Fuß des Helden, dauer: Ausfall in s, richtung: Blickwinkel, weiter: so weit läuft der Stich über das Ende hinaus (m).
  // Rückmeldung 11.12. (Effekt zu schwach): breites schräges Band auf der Schwertseite (Hüfte bis Schulter, verdeckt weder Held noch
  // Ziel) und ein Rußstreif am Boden entlang des Weges; am Ende drei Druckringe quer zum Stich (von hinten als Ringe zu sehen), die
  // wachsend bis weiter m nach vorn laufen (zeigen die Reichweite des Nachstichs), Glut nach vorn (nie zur Kamera). Welt-Zeit.
  stichspur({ folgen = null } = {}, dauer = 0.16, { richtung = 0, st = 1, weiter = 0 } = {}) {
    if (!folgen) return;
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), oben = v3(0, 1, 0), tag = this._tagAnteil();
    const d = v3(Math.sin(richtung), 0, Math.cos(richtung)), q = v3(-d.z, 0, d.x);
    const B = this._sichel({ leben: 0.38, glut: 0.8, deck: 0.9, enden: 0.12, reif: 1, kante: 0.12 });
    const G = this._sichel({ leben: 0.55, glut: 0.5, deck: 0.8, enden: 0.15, reif: 1, kante: 0.12 });
    const SP = this._sichel({ leben: 0.42, glut: 0.9, deck: 0.85, enden: 0.1, reif: 1, kante: 0.6 });
    const start = folgen().clone(), ringe = [], LAUF = 0.24;
    let alt = null, ende = null;
    this.lauf((e, dt) => {
      const t = e.t, p = folgen();
      if (dt > 0 && t <= dauer + 0.04) {
        const c1 = p.clone().addScaledVector(d, 0.1), weg = (c1.x - start.x) * d.x + (c1.z - start.z) * d.z;
        const n = alt ? Math.max(1, Math.ceil(alt.distanceTo(c1) / 0.25)) : 1;
        if (weg > 0.3) for (let i = 1; i <= n; i++) {
          const c = alt ? alt.clone().lerp(c1, i / n) : c1, tt = t - dt * (1 - i / n), by = this._bodenY(c.x, c.z, c.y);
          B.rein(tt, c.clone().addScaledVector(q, 0.15).setY(c.y + 0.65), c.clone().addScaledVector(q, 0.5).setY(c.y + 1.4));
          G.rein(tt, c.clone().addScaledVector(q, -0.35).setY(by + 0.06), c.clone().addScaledVector(q, 0.45).setY(by + 0.06));
          // Spirale um den Weg in Brusthöhe (von hinten als kreisende Bögen zu sehen)
          const wk = ((c.x - start.x) * d.x + (c.z - start.z) * d.z) * 2.4, rad = q.clone().multiplyScalar(Math.cos(wk)).addScaledVector(oben, Math.sin(wk)), mitte = c.clone().setY(c.y + 1.05);
          SP.rein(tt, mitte.clone().addScaledVector(rad, 0.3), mitte.clone().addScaledVector(rad, 0.78));
        }
        const nf = this.anzahl(e, 'nf', 70 * fa * st, dt);
        for (let i = 0; i < nf; i++) {
          const c = alt ? alt.clone().lerp(c1, zuf()) : c1;
          this.funken.setzen({ p: c.clone().addScaledVector(q, zw(0.2, 0.5)).setY(c.y + zw(0.7, 1.35)), v: d.clone().multiplyScalar(zw(0.5, 2.5)).addScaledVector(q, zw(0.2, 1.2)).add(v3(0, zw(0.2, 1.2), 0)),
            leben: zw(0.25, 0.55), farbe: funkeF(E), breite: zw(0.008, E.funkenB * 0.9), schwer: 0.4, luft: 2, boden: c.y });
        }
        // Ruß reißt an den Füßen auf
        const nb = this.anzahl(e, 'nb', 40 * st, dt);
        for (let i = 0; i < nb; i++) {
          const c = alt ? alt.clone().lerp(c1, zuf()) : c1;
          this.ballen.setzen({ p: c.clone().addScaledVector(q, zw(-0.3, 0.3)).setY(this._bodenY(c.x, c.z, c.y) + 0.12), v: d.clone().multiplyScalar(zw(-0.5, 0.8)).addScaledVector(q, zw(-0.8, 0.8)).add(v3(0, zw(0.2, 0.6), 0)),
            leben: zw(0.5, 0.9) * (1 - 0.4 * tag), groesse: [0.1, zw(0.25, 0.4)], deck: 0.78, farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0.25, luft: 2.4, boden: c.y });
        }
        alt = c1;
      }
      if (!ende && t > dauer) {
        ende = { t0: t, spitze: p.clone().addScaledVector(d, 1.2).addScaledVector(q, 0.2).setY(p.y + 1.15) };
        // [warte, Größe, Anteil des Laufs nach vorn, Glut, Deckung]
        for (const [warte, gross, lauf, glut, deck] of [[0, 1.3, 1, 0.9, 0.9], [0.035, 1.05, 0.7, 0.7, 0.75], [0.07, 0.85, 0.4, 0.55, 0.6]])
          ringe.push({ B: this._sichel({ leben: 1, glut, deck, enden: 0, reif: 1, kante: 0.5 }), warte, gross, lauf });
        this.funkenRegen(ende.spitze, Math.round(40 * fa * st), { richtung: d, buendel: 0.35, v0: 4, v1: 12, l1: 0.6, boden: p.y, breite: 0.02 });
        for (let i = 0; i < 8; i++) this.ballen.setzen({ p: ende.spitze.clone().add(v3(zw(-0.1, 0.1), zw(-0.1, 0.1), zw(-0.1, 0.1))), v: d.clone().multiplyScalar(zw(1.5, 3.5)).add(v3(zw(-0.4, 0.4), zw(0, 0.4), zw(-0.4, 0.4))),
          leben: zw(0.4, 0.7) * (1 - 0.3 * tag), groesse: [0.08, zw(0.2, 0.35)], deck: 0.75, farbe: E.rauchT, glut: 0.2 * ga, glutAb: 3, auftrieb: 0.1, luft: 3, boden: p.y });
        this.wackeln(3 * st, ende.spitze);
        this.nachbild?.stoss(0.2 * st);
      }
      // Druckringe: Ebene quer zum Stich, wachsen und laufen nach vorn (der erste bis weiter m), fressen sich auf
      if (ende) for (const R of ringe) {
        const tp = t - ende.t0 - R.warte;
        if (tp < 0 || !R.B.mein()) continue;
        const u = aus(tp / LAUF), r = (0.15 + 0.75 * u) * R.gross * st, w = 0.26 * (1 - 0.4 * u) + 0.08, alter = klemm(0.1 + 0.88 * glatt(tp / 0.4), 0, 0.985);
        const c = ende.spitze.clone().addScaledVector(d, (0.3 + weiter) * R.lauf * u), L = [], N = 28;
        for (let i = 0; i < N; i++) {
          const a = (i / (N - 1)) * Math.PI * 2, rad = q.clone().multiplyScalar(Math.cos(a)).addScaledVector(oben, Math.sin(a));
          L.push({ t: t - alter, f: c.clone().addScaledVector(rad, r - w), s: c.clone().addScaledVector(rad, r + w) });
        }
        R.B.setzen(L); R.B.bild(t);
      }
      B.bild(t); G.bild(t); SP.bild(t);
      if (t > dauer + 0.5) { B.weg(); G.weg(); SP.weg(); for (const R of ringe) R.B.weg(); return false; }
    }, true);
  },

  // ---------- Geschoss-Spur (Schütze, Wunsch 09.12.) ----------
  // Kugel von a nach b mit tempo m/s: heller Kopf (Leuchtspur des Elements), dahinter ein dünnes Band aus dem Schweif-Stoff,
  // zur Kamera gedreht, das sich von der Mündung her auffrisst. st: Breite (1 Pistole/Muskete, 1,6 Ladeschuss). Welt-Zeit.
  kugelSpur(a, b, tempo = 170, o = {}) { return this._kugelBand(a, b, tempo, o); },
  _kugelBand(a, b, tempo, { st = 1, leben = 0.5, glut = 0.9, doppel = false } = {}) {
    const E = this.element, fa = funkenAnteil(E), d = b.clone().sub(a), weit = d.length();
    if (weit < 0.3) return;
    d.normalize();
    const flug = Math.max(0.03, weit / tempo), halb = 0.035 * st, kam = this.kam;
    // doppel: zwei Bänder, die sich in der Mitte treffen. Die helle Schneide liegt dann als Kern in der Bahn, Rauch zu beiden Seiten
    const B = this._sichel({ leben, glut, deck: 0.9, enden: 0.06 }), B2 = doppel ? this._sichel({ leben, glut, deck: 0.9, enden: 0.06 }) : null;
    this.funken.setzen({ p: a.clone(), v: d.clone().multiplyScalar(tempo), leben: flug, farbe: E.leuchtspur || E.funken, breite: 0.014 * st + 0.006, schwer: 0, luft: 0, streck: 0.05 });
    const seite = c => { const zu = kam ? kam.position.clone().sub(c) : v3(0, 1, 0), q = d.clone().cross(zu); return q.lengthSq() > 1e-6 ? q.normalize() : v3(-d.z, 0, d.x); };
    let gemacht = 0;
    this.lauf((e, dt) => {
      const t = e.t, u = Math.min(1, t / flug), bis = weit * u;
      // Proben alle 0,35 m bis zum Kopf, jede mit der Zeit, zu der die Kugel dort war (das Band altert von hinten)
      while (gemacht < bis) {
        gemacht = Math.min(bis, gemacht + 0.35);
        const c = a.clone().addScaledVector(d, gemacht), q = seite(c);
        B.rein(gemacht / tempo, c.clone().addScaledVector(q, -halb), doppel ? c.clone() : c.clone().addScaledVector(q, halb));
        B2?.rein(gemacht / tempo, c.clone().addScaledVector(q, halb), c.clone());
        if (dt > 0 && zuf() < 0.25 * fa * st) this.funken.setzen({ p: c.clone(), v: d.clone().multiplyScalar(zw(0.3, 1.2)).add(v3(zw(-0.3, 0.3), zw(0, 0.5), zw(-0.3, 0.3))), leben: zw(0.2, 0.45), farbe: funkeF(E), breite: 0.008, schwer: 0.3, luft: 2 });
      }
      B.bild(t); B2?.bild(t);
      if (t > flug + leben) { B.weg(); B2?.weg(); return false; }
    }, true);
    return flug;
  },

  // ---------- Schattenschritt (Schurke Q) ----------
  // von/nach: Boden am Start und am Ziel, dauer: bis er am Ziel steht. Am Start bricht er in Rauch auf (Rauchring läuft weg),
  // ein flaches Rauchband (Knöchel bis Knie) zieht in dauer zum Ziel, dort schließt sich ein Rauchring um ihn und er steht.
  // Kein Licht. Welt-Zeit.
  schattenweg(von, nach, { dauer = 0.12 } = {}) {
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), A = von.clone(), Z = nach.clone();
    const d = v3(Z.x - A.x, 0, Z.z - A.z), L = Math.max(0.01, d.length()); d.divideScalar(L);
    const q = v3(-d.z, 0, d.x);
    const B = this._sichel({ leben: 0.5, glut: 0.55, deck: 0.85, enden: 0.12, reif: 1, kante: 0.12 });
    const RA = this._sichel({ leben: 1, glut: 0.6, deck: 0.8, enden: 0, reif: 1, kante: 0.5 });
    let RZ = null;
    // Aufbrechen am Start: Rauch aus dem Körper, in den Weg gezogen; wenig Glut, seitlich und nach oben
    for (let i = 0; i < 14; i++) {
      const h = zw(0.3, 1.7), a = zuf() * 6.28;
      this.ballen.setzen({ p: A.clone().add(v3(Math.cos(a) * 0.2, h, Math.sin(a) * 0.2)), v: v3(Math.cos(a) * zw(0.4, 1), zw(-0.2, 0.3), Math.sin(a) * zw(0.4, 1)).addScaledVector(d, zw(1, 3)), leben: zw(0.5, 0.8),
        groesse: [0.12, zw(0.3, 0.42)], deck: 0.85, farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0.2, luft: 3, boden: A.y });
    }
    this.funkenRegen(A.clone().setY(A.y + 1.0), Math.round(10 * fa), { richtung: v3(0, 1, 0).addScaledVector(d, 0.6).normalize(), buendel: 0.6, v0: 1.5, v1: 4, l1: 0.6, boden: A.y, breite: 0.014 });
    this.flecken.setzen({ p: A, radius: 0.5, dauer: 5, glut: 0, glutDauer: 0, farbe: E.fleck, wachsen: 0.1 });
    let gezogen = 0, tZ = -1;
    this.lauf((e, dt) => {
      const t = e.t, u = klemm(t / dauer, 0, 1);
      // Ring am Start läuft flach weg
      if (t < 0.45) this._ringBand(RA, t, A, 0.3 + 1.0 * aus(t / 0.2), 0.03, 0.42 - 0.22 * aus(t / 0.2), 0.08 + 0.9 * glatt(t / 0.4), 28, 0.9);
      else RA.weg();
      if (dt > 0 && gezogen < 1) {
        const bis = u, n = Math.max(1, Math.ceil((bis - gezogen) * L / 0.3));
        for (let i = 1; i <= n; i++) {
          const uu = gezogen + (bis - gezogen) * i / n, c = A.clone().addScaledVector(d, L * uu); c.y = this._bodenY(c.x, c.z, A.y + (Z.y - A.y) * uu);
          if (L * uu > 0.6) B.rein(t - dt * (1 - i / n), c.clone().addScaledVector(q, -0.3).setY(c.y + 0.08), c.clone().addScaledVector(q, 0.3).setY(c.y + 0.55));
        }
        gezogen = bis;
      }
      if (tZ < 0 && t >= dauer) {
        tZ = t;
        RZ = [0, 1].map(() => this._sichel({ leben: 1, glut: 1.3, deck: 1, enden: 0.3, reif: 0.6, kante: 0.3 }));
        // am Ziel zieht sich der Rauch zusammen (von außen zur Brust)
        for (let i = 0; i < 12; i++) {
          const a = zuf() * 6.28, rr = zw(0.8, 1.2), p = Z.clone().add(v3(Math.cos(a) * rr, zw(0.3, 1.6), Math.sin(a) * rr)), ziel = Z.clone().setY(Z.y + 1.0);
          this.ballen.setzen({ p, v: ziel.sub(p).multiplyScalar(zw(2.2, 3)), leben: zw(0.3, 0.45), groesse: [0.35, zw(0.12, 0.2)], deck: 0.85, farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0, luft: 1, boden: Z.y });
        }
        this.funkenRegen(Z.clone().setY(Z.y + 0.4), Math.round(12 * fa), { richtung: v3(0, 1, 0), buendel: 0.5, v0: 1.5, v1: 4, l1: 0.7, boden: Z.y, breite: 0.016 });
        this.flecken.setzen({ p: Z, radius: 0.6, dauer: 5, glut: 0, glutDauer: 0, farbe: E.fleck, wachsen: 0.1 });
      }
      // am Ziel winden sich zwei Rauchfäden um ihn hoch und ziehen sich zusammen
      if (RZ) {
        const u2 = (t - tZ) / 0.6;
        if (u2 < 1) RZ.forEach((R, i) => this._windung(R, t, Z, u2, i * Math.PI)); else { RZ.forEach(R => R.weg()); RZ = null; }
      }
      B.bild(t);
      if (t > dauer + 0.05 + B.S.leben && t > 0.5) { B.weg(); RA.weg(); RZ?.forEach(R => R.weg()); return false; }
    }, true);
  },

  // ---------- Schattentanz (Ulti-Wirkung des Schurken) ----------
  // folgen: Fuß des Helden, dauer s. Kurze Klingenschnitte aus Rauch zucken um ihn (Bogen ~100°, schräg, Hüfte bis Schulter),
  // Rauch löst sich von Körper und Füßen, wenig Glut. Kein Leuchten am Körper. Welt-Zeit.
  // Nahkampf-Schweife Runde 2: der Schweif ist glatt (ohne Rauchfasern), dazu je Element eine kleine Zugabe an der Klinge, Rate nach
  // Klingen-Tempo: Feuer Glutfunken, Blitz kurze Bögen, Gift Gasfetzen, Erde Krumen. Wasser und Blut: blutbild._blutKlinge
  _klingeZugabe(w, s, an, dt) {
    const K = this._zug ??= { q: null };
    if (!an || !w || !s || dt <= 0 || this.gefroren) { K.q = null; return; }
    const E = this.element, q = w.clone().lerp(s, 0.9), vor = K.q; K.q = q.clone();
    if (!vor) return;
    const v = q.clone().sub(vor).divideScalar(dt), sp = v.length();
    if (sp < 3) return;
    for (let i = this.anzahl(K, 'n', Math.min(80, sp * (E.art === 'erde' ? 7 : 4)), dt); i > 0; i--) {
      const p = q.clone().lerp(vor, zuf());
      if (E.art === 'blitz') { if (zuf() < 0.12) this._bogen(p, p.clone().add(v3(zw(-0.3, 0.3), zw(-0.2, 0.3), zw(-0.3, 0.3))), { leben: 0.08, breite: 0.1 }); }
      else if (E.art === 'gift') { if (zuf() < 0.4) this._gas(p, { v: v.clone().multiplyScalar(0.1), leben: zw(0.4, 0.7), groesse: [0.04, 0.16], deck: 0.45, glut: 0.6, luft: 2, ein: 0.03 }); }
      else if (E.art === 'erde') this.erd?.krumen?.setzen({ p, v: v.clone().multiplyScalar(zw(0.1, 0.3)).add(v3(0, zw(0, 0.6), 0)), leben: zw(0.4, 0.8), farbe: E.funken, breite: zw(0.012, 0.02), schwer: 1.4, luft: 0.6, streck: 0.02 });
      else this.funken.setzen({ p, v: v.clone().multiplyScalar(zw(0.15, 0.35)).add(v3(zw(-0.3, 0.3), zw(0, 0.8), zw(-0.3, 0.3))), leben: zw(0.25, 0.45), farbe: zuf() < 0.5 ? E.glut : E.funken, breite: 0.012, schwer: 0.4, luft: 1.4 });
    }
  },

  // Schurke R Verbergen (Rückmeldung 10.12.): der Held zerfließt in Schatten. Rauch sinkt vom Körper zum Boden und läuft aus,
  // flacher Ring an den Füßen, Schattenlache, wenige Funken fallen. Farben aus dem Element-Blatt. p: Fuß
  verschwinden(p) {
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), A = p.clone();
    for (let i = 0; i < 15; i++) {
      const h = zw(0.2, 1.8), a = zuf() * 6.28, r = zw(0.1, 0.35);
      this.ballen.setzen({ p: A.clone().add(v3(Math.cos(a) * r, h, Math.sin(a) * r)), v: v3(Math.cos(a) * zw(0.3, 0.9), -zw(0.6, 1.6) * h * 0.6, Math.sin(a) * zw(0.3, 0.9)), leben: zw(0.6, 1.1),
        groesse: [0.16, zw(0.4, 0.65)], deck: 0.6, farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0, luft: 2.5, boden: A.y });
    }
    this.funkenRegen(A.clone().setY(A.y + 1.2), Math.round(8 * fa), { richtung: v3(0, -1, 0), buendel: 0.9, v0: 0.5, v1: 2, l1: 0.6, boden: A.y, breite: 0.012 });
    this.flecken.setzen({ p: A, radius: 0.9, dauer: 3, glut: 0, glutDauer: 0, farbe: E.fleck, wachsen: 0.2 });
    const R = this._sichel({ leben: 1, glut: 0.5, deck: 0.85, enden: 0, reif: 1, kante: 0.5 });
    this.lauf((e) => { const t = e.t; if (t < 0.6) this._ringBand(R, t, A, 0.25 + 1.3 * aus(t / 0.35), 0.03, 0.5 - 0.3 * aus(t / 0.3), 0.08 + 0.9 * glatt(t / 0.55), 28, 0.6); else { R.weg(); return false; } }, true);
  },
  // Wiederauftauchen: kurzer Ausbruch aus dem Körper nach außen, schneller Ring, Funken nach vorn und oben. Kein Licht am Helden
  auftauchen(p, d = v3(0, 0, 1)) {
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), A = p.clone();
    for (let i = 0; i < 18; i++) {
      const h = zw(0.3, 1.7), a = zuf() * 6.28;
      this.ballen.setzen({ p: A.clone().add(v3(Math.cos(a) * 0.15, h, Math.sin(a) * 0.15)), v: v3(Math.cos(a) * zw(2, 4), zw(0, 1), Math.sin(a) * zw(2, 4)).addScaledVector(d, zw(0.5, 1.5)), leben: zw(0.4, 0.7),
        groesse: [0.1, zw(0.3, 0.45)], deck: 0.85, farbe: E.rauchT, glut: 0.25 * ga, glutAb: 3, auftrieb: 0.2, luft: 4, boden: A.y });
    }
    this.funkenRegen(A.clone().setY(A.y + 1.1), Math.round(22 * fa), { richtung: d.clone().add(v3(0, 0.6, 0)).normalize(), buendel: 0.9, v0: 2, v1: 6, l1: 0.6, boden: A.y, breite: 0.016 });
    const R = this._sichel({ leben: 0.6, glut: 0.8, deck: 0.9, enden: 0, reif: 1, kante: 0.5 });
    this.lauf((e) => { const t = e.t; if (t < 0.35) this._ringBand(R, t, A, 0.3 + 1.8 * aus(t / 0.2), 0.05, 0.9 - 0.5 * aus(t / 0.2), 0.1 + 0.9 * glatt(t / 0.3), 28, 0.6); else { R.weg(); return false; } }, true);
    this.wackeln(4, A);
  },
  // Erster Treffer aus dem Verbergen (doppelter Schaden): Prall in doppelter Stärke, Funken- und Rauchstoß durch das Ziel
  hinterhalt(p, d = v3(0, 0, 1)) {
    const E = this.element, fa = funkenAnteil(E);
    this.elementPrall(p.clone(), d.clone(), 2.4);
    this.funkenRegen(p.clone(), Math.round(26 * fa) + 6, { richtung: d.clone(), buendel: 0.5, v0: 3, v1: 8, l1: 0.5, breite: 0.016 });
    for (let i = 0; i < 8; i++) this.ballen.setzen({ p: p.clone(), v: d.clone().multiplyScalar(zw(2, 5)).add(v3(zw(-0.8, 0.8), zw(-0.3, 0.8), zw(-0.8, 0.8))), leben: zw(0.4, 0.7), groesse: [0.08, zw(0.25, 0.4)], deck: 0.85, farbe: E.rauchT, glut: 0.2, glutAb: 3, auftrieb: 0.2, luft: 4 });
    this.wackeln(6, p);
  },

  schattentanz({ folgen = null } = {}, dauer = 6) {
    if (!folgen) return;
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), TAKT = 0.38, ZIEH = 0.09;
    const schnitte = [];
    let naechster = 0.05, seite = 1;
    this.lauf((e, dt) => {
      const t = e.t, f = folgen(), k = glatt(t / 0.3) * (1 - glatt((t - dauer + 0.6) / 0.6));
      if (dt > 0 && t >= naechster && t < dauer - 0.3) {
        seite = -seite;
        schnitte.push({ B: this._sichel({ leben: 0.3, glut: 0.9, deck: 0.85 * k + 0.1, enden: 0.16 }), t0: t, a0: zuf() * 6.28, sd: seite, hc: zw(0.7, 1.5), kipp: zw(-0.5, 0.5), r: zw(0.7, 0.85), u: 0 });
        naechster += TAKT * zw(0.8, 1.2);
      }
      for (let i = schnitte.length - 1; i >= 0; i--) {
        const S = schnitte[i], tp = t - S.t0, bis = klemm(tp / ZIEH, 0, 1);
        if (dt > 0 && S.u < 1) {
          const n = Math.max(1, Math.ceil((bis - S.u) * 10));
          for (let j = 1; j <= n; j++) {
            const uu = S.u + (bis - S.u) * j / n, a = S.a0 + S.sd * 1.75 * uu, h = S.hc + S.kipp * (uu - 0.5), c = Math.cos(a), sn = Math.sin(a);
            S.B.rein(t - dt * (1 - j / n), v3(f.x + c * (S.r - 0.05), f.y + h - 0.07, f.z + sn * (S.r - 0.05)), v3(f.x + c * (S.r + 0.08), f.y + h + 0.09, f.z + sn * (S.r + 0.08)));
          }
          S.u = bis;
        }
        S.B.bild(t);
        if (tp > ZIEH + 0.34) { S.B.weg(); schnitte.splice(i, 1); }
      }
      if (dt > 0 && t < dauer) {
        // Rauch löst sich vom Körper (bleibt zurück, wenn er läuft), Glut selten
        const nr = this.anzahl(e, 'nr', 9 * k, dt);
        for (let i = 0; i < nr; i++) {
          const a = zuf() * 6.28, rr = zw(0.1, 0.3);
          this.ballen.setzen({ p: v3(f.x + Math.cos(a) * rr, f.y + zw(0.15, 1.6), f.z + Math.sin(a) * rr), v: v3(Math.cos(a) * 0.2, zw(0.2, 0.5), Math.sin(a) * 0.2), leben: zw(0.6, 1.0), groesse: [0.08, zw(0.2, 0.32)],
            deck: 0.65, farbe: E.rauchT, glut: 0.4 * ga, glutAb: 3, auftrieb: 0.3, luft: 1.4 });
        }
        const ng = this.anzahl(e, 'ng', 6 * fa * k, dt);
        for (let i = 0; i < ng; i++) {
          const a = zuf() * 6.28;
          this.funken.setzen({ p: v3(f.x + Math.cos(a) * 0.6, f.y + zw(0.6, 1.6), f.z + Math.sin(a) * 0.6), v: v3(-Math.sin(a) * 1.2, zw(0.2, 0.6), Math.cos(a) * 1.2), leben: zw(0.4, 0.8), farbe: funkeF(E, 0.5),
            breite: zw(0.008, 0.014), schwer: 0, luft: 1.2 });
        }
      }
      if (t > dauer + 0.5) { for (const S of schnitte) S.B.weg(); return false; }
    }, true);
  },

  // ---------- Ulti-Aufladen im Einfrieren (Held-Zeit) ----------
  // folgen: Fuß des Helden, dauer: bis zur Entladung (s). Zwei Rauchbänder wirbeln um den Helden nach oben, Glut wird angesaugt.
  ultiAufladen({ folgen = null } = {}, dauer = 1.15, { st = 1, ton = true } = {}) {
    if (!folgen) return;
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E);
    const BD = [0, 1].map(() => this._sichel({ leben: 0.26, glut: 1.0, enden: 0.2 }));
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

  // Tag-Anteil 0 (Nacht) … 1 (heller Tag), aus der Umgebungshelligkeit (nachtF: 0,5 … 1)
  _tagAnteil() { return klemm((this.nachtF() - 0.5) * 2, 0, 1); },
  // Rauch am Tag (Rückmeldung 10.12.): schwarzer Rauch, der 2–4 s langsam ausblendet, wird vor hellem Boden graubraun.
  // Tags kürzer, kleiner, flacher und dichter: er bleibt dunkel und ist weg, bevor er grau wird. Nachts unverändert.
  _rauchTag(o) {
    const tag = this._tagAnteil();
    if (tag <= 0) return o;
    const m = (a, b) => a + (b - a) * tag;
    return { ...o, l0: m(o.l0 ?? 2, 0.6), l1: m(o.l1 ?? 4, 1.1), g: (o.g ?? 1) * m(1, 0.7), deck: m(o.deck ?? 0.75, 0.95), hoch: (o.hoch ?? 0.6) * m(1, 0.6) };
  },
  // ---------- Unbeugsam (Ulti-Wirkung des Kriegers) ----------
  // folgen: Fuß des Helden, dauer s. Rauchband kreist an den Füßen, Glut steigt vom Körper, Rauchfähnchen an den Schultern.
  unbeugsam({ folgen = null } = {}, dauer = 6) {
    if (!folgen) return;
    const E = this.element, fa = funkenAnteil(E), ga = glutAnteil(E), tag = this._tagAnteil();
    const B = this._sichel({ leben: 0.9, glut: 0.7, deck: 0, enden: 0.25, reif: 1 });
    let w = 0;
    this.lauf((e, dt) => {
      const t = e.t, f = folgen(), k = glatt(t / 0.3) * (1 - glatt((t - dauer + 0.6) / 0.6));
      B.deck((0.75 + 0.25 * tag) * k);   // am Tag deckender, sonst wirkt das Band grau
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
        const nr = this.anzahl(e, 'nr', 3 * k * (ga > 0 ? 1 : 0.5) * (1 - tag), dt);   // aufsteigender Rauch nur nachts (am Tag graue Fahnen)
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
Object.assign(KLINGENBILD, WAFFENBILD);   // Zugaben der Elemente bei Krieger, Schurke und Schütze (waffenbild.js)
