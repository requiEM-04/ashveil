// Grabeserde im Zauberbild (Mixin ERDBILD): Fels und Erde als Körper (erde.js: Brocken, Splitter, Spitzen, Platten, Risse),
// Krumen als deckende Streifen (eigener Funken-Pool, kühlt nicht ab), Staub erdbraun und schwer, nie grau, kein Leuchten.
// Zustand erschüttert: Krumen rieseln vom Körper, Körper dunkler (Verkohlen-Material, Mechanik in waffen.js).
// Farben nur aus dem Element-Blatt (E.erde, E.staub, E.staubHell, E.funken, E.glut, E.licht …), Zahlen aus E.zauber.
//
// Einbau (zauberbild.js): import { ERDBILD } …; Object.assign(Zauberbild.prototype, …, ERDBILD);
// Konstruktor: this._erdPools(szene) (nach _nahPools, braucht this.krumenHell); elementSetzen: this._erdElement(E);
// bereit: this._erdLeeren(); bild: this._erdSchritt(welt, dt, kam). Verzweigt aus handFeuer, geschoss, einschlag, treffer,
// brennen und ulti (STIL.erde), dazu aus den Kit-Formen (formen.js) und den Nahkampf-Schlägen (nahkampf.js).
//
// Regeln wie bei gift.js und wasserbild.js: öffentliche Methoden (gespiegelt, netz/spiegel.js ZAUBERBILD) nehmen nur Punkte,
// Zahlen und { folgen } und rufen keine andere öffentliche Methode auf, nur Werkzeuge und _Helfer. Welt-Zeit: lauf(fn, true),
// Pools erd.brocken/splitter/spitzen/platten/risse/krumen. Held-Zeit (läuft im Einfrieren): erd.krumenH, erd.risseH, ballenH.
// Im Einfrieren nie Welt-Teilchen setzen (Steine, die im Einfrieren schweben, sind Brocken mit halt, Lage aus der Held-Zeit).
import * as T from 'drei';
import { Funken, zuf, zw } from './teilchen.js?v=n0.128';
import { Fels, Risse, Erdstoss, erdeFarben, ERDE } from './erde.js?v=n0.128';
import { ERDE_GRUND } from './nahkampf.js?v=n0.128';
import { UMGEBUNG } from './feuer.js?v=n0.128';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
const tagAnteil = () => klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1);
const OBEN = v3(0, 1, 0);

// Zeiten und Wege, die waffen.js für Treffer braucht (Bild und Wirkung kommen gleich an)
export const FELS = {
  dreck: 20,                                                   // m/s: Dreckwurf, Treffer nach Abstand / 20 s
  rollen: { dauer: 1.6 },                                      // Felsbrocken rollt nach dem Aufschlag in dauer s die Strecke E.zauber.lang.rollen aus
  spitzen: { start: 1.0, abstand: 0.62, takt: 0.032, hebt: 0.12, halt: 1.0 },   // Q: Spitze i steht bei start + i · abstand m nach i · takt s; Ziel hebt in hebt s, hält halt s
  wall: { abstand: 3.4, platten: 6, an: 0.16 },                // E: Platten im Bogen abstand m vor dem Fuß, stehen nach an s
  hagel: { takt: 0.07, fall: 0.36 },                           // R: alle takt s fällt ein Stein, braucht fall s bis zum Boden
  grab: { auf: 0.25, takt: 0.06, sinken: 0.3, tief: 0.95, raus: 0.4, hoch: 1.4 },   // F: siehe grabZeit
};
// Felsbrocken: Weg (m) nach t s Rollen (weite = E.zauber.lang.rollen)
export function rollWeg(t, weite) { return weite * aus(t / FELS.rollen.dauer); }
// Spitzen: Sekunden nach dem Aufschlag der Hand, bis die Spitze in d m vor dem Helden steht
export function spitzenZeit(d) { const S = FELS.spitzen; return Math.max(0, (d - S.start) / S.abstand) * S.takt; }
// Grabeinsturz, Sekunden nach dem Ruck: Ziel i (Reihenfolge wie ziele) sackt ab sinken in FELS.grab.sinken s um tief m ein,
// bei raus stößt eine Spitze alle wieder heraus (hoch m, umwerfen). gefangen = E.zauber.f.gefangen
export function grabZeit(i, gefangen) { const G = FELS.grab; return { sinken: G.auf + i * G.takt, raus: G.auf + gefangen + G.raus }; }

export const ERDBILD = {
  // ---------- Pools und Schritt ----------
  _erdPools(szene) {
    // Krumen eigener Helligkeit: nachts heller als die Nahkampf-Krumen, sonst sind Erd-Treffer im Dunkeln nicht zu lesen
    const k = 0.5 + 0.5 * this.Q.anzahl, hell = this.erdKrumenHell = T.TSL.uniform(0.16);
    const handy = !!globalThis.HANDY?.an;   // am Handy eine statt drei Projektionen je Stein und kein eigener Schatten
    this.erd = {
      brocken: new Fels(szene, 'brocken', 48),
      splitter: new Fels(szene, 'splitter', Math.round(360 * k), { schatten: false, erde: 0.3 }),
      spitzen: new Fels(szene, 'spitze', 64),
      platten: new Fels(szene, 'platte', 36),
      hand: new Fels(szene, 'hand', 200, { erde: 0.4, massstab: 0.36, hell: 1.3, fugen: 0.4, klein: handy, schatten: !handy }),   // Hände aus Fels (erdhand.js)
      graeber: new Fels(szene, 'grab', 18, { massstab: 0.5, hell: 1.35, relief: 0.6, erde: 0.7, fugen: 0.12, klein: handy, schatten: !handy }),              // Grabsteine und Kreuze
      stoss: new Erdstoss(szene, 48),                           // Dreck, der hochgeschleudert wird (Welt-Zeit, held: true läuft im Einfrieren)
      risse: new Risse(szene, 22),                              // Welt-Zeit
      risseH: new Risse(szene, 4),                              // Held-Zeit (Ulti-Auftakt, Steine heben sich im Einfrieren)
      krumen: new Funken(szene, Math.round(900 * k), { deck: T.TSL.uniform(1), hell, kuehl: false }),    // Welt-Zeit
      krumenH: new Funken(szene, Math.round(360 * k), { deck: T.TSL.uniform(1), hell, kuehl: false }),   // Held-Zeit
    };
    const A = this.erd, tief = v3(0, -480, 0);
    for (const F of [A.brocken, A.splitter, A.spitzen, A.platten, A.hand, A.graeber]) F.vorwaermen();
    for (const R of [A.risse, A.risseH]) { R.setzen({ p: tief, dauer: 0.01 }); R.schritt(0.001); }
    A.stoss.setzen({ p: tief, dauer: 0.01 }); A.stoss.schritt(0.001, 0.001);
    for (const F of [A.krumen, A.krumenH]) F.setzen({ p: tief, v: v3(), leben: 0.01 });
  },
  _erdLeeren() { const A = this.erd; for (const F of [A.brocken, A.splitter, A.spitzen, A.platten, A.hand, A.graeber, A.risse, A.risseH, A.stoss, A.krumen, A.krumenH]) F.leeren(); },
  // Stein- und Bodenfarben gelten auch für die Nahkampf-Splitter: andere Elemente bekommen wieder den neutralen Stein
  _erdElement(E) { erdeFarben(E.erde ?? ERDE_GRUND); },
  _erdSchritt(welt, dt, kam) {
    const A = this.erd; if (!A) return;
    this.erdKrumenHell.value = 0.16 - 0.03 * tagAnteil();
    { const u = tagAnteil(), c = this.element.staubHell ?? [0.18, 0.15, 0.12], l = (c[0] + c[1] + c[2]) / 3, k = 0.6 * (1 - u); ERDE.staub.value.setRGB(...c.map(x => (x + (l - x) * k) * (1.2 + 0.2 * u))); }
    for (const F of [A.brocken, A.splitter, A.spitzen, A.platten, A.hand, A.graeber, A.risse]) F.schritt(welt);
    A.risseH.schritt(dt); A.stoss.schritt(welt, dt);
    if (A.krumen.liste.length || A.krumen.mesh.count) A.krumen.schritt(welt, kam);
    if (A.krumenH.liste.length || A.krumenH.mesh.count) A.krumenH.schritt(dt, kam);
  },

  // ---------- Helfer (nicht gespiegelt) ----------
  _erdBoden(p) { return v3(p.x, this._bodenY(p.x, p.z, p.y + 0.5), p.z); },
  // Staubfarbe aus dem Blatt (hell = frisch aufgewirbelt). Nachts halb entsättigt und gedämpft (sonst liegt ein oranger Schleier
  // über Puppen und Boden), am Tag trocken und heller
  _staubFarbe(hell = false) {
    // ?? E.funken: läuft noch ein Erd-Effekt, nachdem das Element gewechselt wurde, hat das neue Blatt keinen Staub
    const E = this.element, c = (hell ? E.staubHell : E.staub) ?? E.staub ?? E.funken, u = tagAnteil(), l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], k = 0.55 * (1 - u), f = 0.85 + 0.55 * u;
    return c.map(x => (x + (l - x) * k) * f);
  },
  // Krumen sprühen: schwere, kurze, dunkle Streifen (Erde, Kies). o.f: anderer Pool (krumenH), o.hell: Anteil heller Krumen (E.glut)
  _krumenRegen(p, n, o = {}) {
    const E = this.element, F = o.f ?? this.erd.krumen, by = o.boden ?? this._bodenY(p.x, p.z, p.y + 0.3);
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(o.unten ?? -0.1, 1), zw(-1, 1)).normalize();
      if (o.richtung) d.lerp(o.richtung, o.buendel ?? 0.5).normalize();
      F.setzen({ p: p.clone().addScaledVector(d, o.r0 ?? 0.08), v: d.multiplyScalar(zw(o.v0 ?? 2, o.v1 ?? 6)), leben: zw(o.l0 ?? 0.6, o.l1 ?? 1.3), farbe: zuf() < (o.hell ?? 0.3) ? E.glut : E.funken, breite: zw(0.008, o.breite ?? E.funkenB), schwer: o.schwer ?? 1.6, luft: o.luft ?? 0.5, streck: o.streck ?? 0.02, boden: by });
    }
  },
  // kleine Steine fliegen, prallen ab, bleiben kurz liegen und sinken ein (Welt-Zeit)
  _splitterRegen(p, n, o = {}) {
    const by = o.boden ?? this._bodenY(p.x, p.z, p.y + 0.3);
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(o.unten ?? 0.1, 1), zw(-1, 1)).normalize();
      if (o.richtung) d.lerp(o.richtung, o.buendel ?? 0.5).normalize();
      this.erd.splitter.setzen({ p: p.clone().addScaledVector(d, 0.05), v: d.multiplyScalar(zw(o.v0 ?? 2, o.v1 ?? 6)), groesse: zw(0.025, 0.07) * (o.g ?? 1), leben: zw(o.l0 ?? 1.4, o.l1 ?? 2.6), sinken: 0.5, prall: 0.3, w: v3(zw(-12, 12), zw(-12, 12), zw(-12, 12)), boden: by });
    }
  },
  // erdbrauner Staub: schwer, bleibt unten, kurz (nie grau). o.b: Pool (ballenH in Held-Zeit), o.v: Grundgeschwindigkeit
  _staubWolke(p, n, o = {}) {
    const B = o.b ?? this.ballen, b = o.breit ?? 1, by = o.boden ?? this._bodenY(p.x, p.z, p.y + 0.3);
    for (let i = 0; i < n; i++) {
      const f = this._staubFarbe(zuf() < 0.4);
      B.setzen({ p: v3(p.x + zw(-0.3, 0.3) * b, Math.max(by + 0.12, p.y + zw(0, 0.2)), p.z + zw(-0.3, 0.3) * b), v: (o.v ?? v3()).clone().add(v3(zw(-0.7, 0.7), zw(0.1, 0.6), zw(-0.7, 0.7))), leben: zw(0.7, 1.2) * (o.l ?? 1),
        groesse: [zw(0.2, 0.32), zw(0.7, 1.05) * (o.g ?? 1)], deck: o.deck ?? 0.5, farbe: f, glut: 0, auftrieb: 0.04, luft: 2.6, ein: 0.05, warte: o.warte ?? 0, boden: by });
    }
  },
  // Dreckfontäne: Fuß bei p, hoch m hoch, entlang achse (Standard: nach oben). Siehe Erdstoss
  _stoss(p, hoch, o = {}) { this.erd.stoss.setzen({ p: o.achse ? p : this._erdBoden(p), groesse: hoch * zw(0.9, 1.12), breit: zw(0.95, 1.2), dauer: 0.62 + 0.16 * hoch, ...o }); },
  // Staubring am Boden (Aufschlag, Ulti), in Staubfarbe des Blatts
  _erdRing(p, n, v, o = {}) { this.staubRing(this._erdBoden(p), n, v, { farbe: this._staubFarbe(), deck: 0.42, g: 0.9, ...o }); },
  // Neigung: Achse kippt um winkel in Richtung d, dazu eine zufällige Drehung um die eigene Achse
  _kippQ(d, winkel, dreh = zuf() * 6.28) {
    const a = v3(d.z, 0, -d.x); if (a.lengthSq() < 1e-6) a.set(1, 0, 0);
    return new T.Quaternion().setFromAxisAngle(a.normalize(), winkel).multiply(new T.Quaternion().setFromAxisAngle(OBEN, dreh));
  },
  // Spitze (oder Platte) bricht aus dem Boden (Fuß bei p), steht, sinkt bröckelnd zurück. Welt-Zeit
  _spitzeAus(p, o = {}) {
    const A = this.erd, b = this._erdBoden(p);
    const d = o.richtung ? v3(o.richtung.x, 0, o.richtung.z).normalize() : v3(zw(-1, 1), 0, zw(-1, 1)).normalize();
    const r = o.r ?? zw(0.22, 0.38), h = o.h ?? zw(1.0, 1.7), an = o.an ?? 0.1, halt = o.halt ?? 1.2, ab = o.ab ?? 0.5;
    const stein = o.grab !== undefined, P = stein ? A.graeber : o.platte ? A.platten : A.spitzen;   // grab: 0 Rundbogen, 1 Kreuz, 2 Spitzbogen
    const gr = o.platte || stein ? [o.breite ?? r * 2.6, h, o.dicke ?? r * 1.1] : [r, h, r * zw(0.8, 1.1)];
    const s = P.setzen({ p: b, form: o.grab, leucht: o.leucht ?? 0, kuehl: o.kuehl ?? 0, q: this._kippQ(d, o.kipp ?? zw(0.1, 0.32), o.dreh), groesse: gr, steig: { an, halt, ab }, leben: an + halt + ab, warte: o.warte ?? 0, zitter: o.zitter ?? 0.025 });
    const los = () => {
      if (o.stoss !== 0) this._stoss(b, (o.stoss ?? 1) * (0.55 + 0.6 * h), { staub: o.staub === 0 ? 0.45 : 0.75, breit: zw(0.9, 1.1) * (o.platte ? 1.25 : 1) });
      if (!o.ohneRiss) A.risse.setzen({ p: b, radius: Math.max(gr[0], gr[2]) * 2.2 + 0.7, dauer: an + halt + ab + 3.5, auf: 0.1, flaeche: 0.75, glut: o.glut ?? 0.9, kuehl: 0.7 });
      this._krumenRegen(b.clone().setY(b.y + 0.1), Math.ceil((o.krumen ?? 14) * 0.6), { richtung: v3(d.x * 0.4, 1, d.z * 0.4).normalize(), buendel: 0.5, v0: 2, v1: 5.5, boden: b.y });
      this._splitterRegen(b.clone().setY(b.y + 0.15), o.splitter ?? 4, { v0: 2, v1: 5, g: 0.7, boden: b.y });
      if (o.staub !== 0) this._staubWolke(b, o.staub ?? 2, { g: 0.7, boden: b.y });
      if (!o.leise) this.ton('bersten', { gain: o.laut ?? 0.22 }, b);
      this._weltBei(an + halt, () => { if (s.t >= s.leben) return; this._splitterRegen(b.clone().setY(b.y + h * 0.4), 3, { v0: 0.5, v1: 2, g: 0.8, boden: b.y }); this._krumenRegen(b.clone().setY(b.y + h * 0.5), 8, { v0: 0.3, v1: 1.5, boden: b.y }); if (o.staub !== 0) this._staubWolke(b, 1, { g: 0.6, deck: 0.35, boden: b.y }); });
    };
    if (o.warte) this._weltBei(o.warte, los); else los();
    return s;
  },
  // Spitzen/Platten vorzeitig zurücksinken lassen (Wall bricht, Schild endet)
  _erdSenken(liste) {
    for (const s of liste) { const St = s?.steig; if (!St || s.t >= s.leben) continue; if (s.t < St.an + St.halt) { St.halt = Math.max(0, s.t - St.an); s.leben = Math.max(s.t, St.an) + St.ab; } }
  },
  // Aufschlag eines Brockens: Boden reißt, Steine und Krumen springen, Staubring
  _aufschlag(p, st = 1, o = {}) {
    const b = this._erdBoden(p), dn = globalThis.HANDY?.an ? 0.6 : 1;   // am Handy weniger Staub und Krumen, dafür greifen die Hände
    this.erd.risse.setzen({ p: b, radius: 1.1 + 1.5 * st, dauer: o.dauer ?? 10, auf: 0.12, flaeche: 0.85, glut: 1.1 + 0.5 * st, kuehl: 0.6 + 0.5 * st });
    this._stoss(b, 0.7 + 1.5 * st, { breit: zw(1.05, 1.25), staub: 0.85 });
    if (st > 1.2) for (const seite of [-1, 1]) this._stoss(b.clone().add(v3(seite * zw(0.4, 0.8), 0, zw(-0.5, 0.5))), 1.5 * st * zw(0.6, 0.8), { warte: zw(0.03, 0.08), achse: v3(seite * 0.45, 1, zw(-0.3, 0.3)).normalize() });
    this._splitterRegen(b.clone().setY(b.y + 0.15), Math.round(9 * st * dn), { v0: 2, v1: 4 + 3 * st, g: 0.9, boden: b.y });
    this._krumenRegen(b.clone().setY(b.y + 0.1), Math.round(26 * st * dn), { richtung: OBEN, buendel: 0.35, v0: 2, v1: 4 + 3 * st, l1: 1.4, boden: b.y });
    this._erdRing(b, Math.round(9 * st * dn), 2.2 * st, { g: 0.7 * st + 0.3 });
    this._staubWolke(b, Math.round(2 * st), { g: 0.8, boden: b.y });
    if (!o.leise) this.ton('fels', { gross: st > 1.2 ? 1 : 0, gain: 0.3 * st }, b);
    this.wackeln(3 * st, b);
  },
  // Aufprall am Körper (nur Bild und Ton): Steine zerspringen, Krumen und Staub in Schlagrichtung
  _steinTreffer(p, d, st = 1) {
    const by = this._bodenY(p.x, p.z, p.y);
    this._splitterRegen(p, Math.round(8 * st), { richtung: v3(d.x, 0.45, d.z).normalize(), buendel: 0.45, v0: 2, v1: 5.5, g: 1.15, boden: by });
    this._krumenRegen(p, Math.round(18 * st), { richtung: v3(d.x, 0.3, d.z).normalize(), buendel: 0.4, v0: 1.5, v1: 5, boden: by, hell: 0.65 });   // mehr helle Krumen: auf dunklen Körpern nachts lesbar
    this._stoss(p, 0.75 + 0.55 * st, { achse: v3(-d.x * 0.7, 0.75, -d.z * 0.7).normalize(), dauer: 0.5, staub: 0.8 });
    this._staubWolke(p, Math.max(1, Math.round(2 * st)), { v: d.clone().multiplyScalar(1.2), g: 0.8, deck: 0.5, boden: by });
    this.ton('fels', { gain: 0.28 * st }, p); this.ton('treffer', { wucht: 0.5 * st }, p);
  },
  // Steinwurf: ein Brocken fliegt (gerade oder im Bogen) von a nach b und dreht sich; an(p, d) beim Ziel. Welt-Zeit
  _steinWurf(a, b, tempo, an, o = {}) {
    const E = this.element, gr = o.g ?? 0.09, s = (o.kreuz ? this.erd.graeber : this.erd.brocken).setzen({ p: a, form: o.kreuz ? 1 : undefined, groesse: o.kreuz ? [gr, gr * 1.45, gr * 0.5] : [gr, gr * 0.8, gr * (o.lang ?? 1.25)], halt: true, leben: 30, sinken: 0.01, leucht: o.leucht ?? 0 });
    if (o.lage) s.q.copy(o.lage);
    const L = a.distanceTo(b), flug = Math.max(0.05, L / tempo), dreh = v3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).normalize(), dq = new T.Quaternion();
    const by = o.boden ?? this._bodenY(b.x, b.z, b.y + 0.5);
    if (!o.leise) this.ton('wusch', { schwer: 0.35 + gr, dauer: 0.2 }, a);
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / flug); s.p.lerpVectors(a, b, u); s.p.y += Math.sin(u * Math.PI) * (o.bogen ?? 0);
      if (dt > 0) {
        dq.setFromAxisAngle(dreh, (o.drall ?? 16) * dt); s.q.premultiply(dq);
        if (zuf() < (o.spur ?? 0.7)) this.erd.krumen.setzen({ p: s.p.clone(), v: v3(zw(-0.4, 0.4), zw(-0.3, 0.3), zw(-0.4, 0.4)), leben: 0.5, farbe: E.funken, breite: 0.01, schwer: 1.4, luft: 0.6, streck: 0.02, boden: by });
        if (o.staub && zuf() < o.staub) this._staubWolke(s.p, 1, { g: 0.35 + gr, deck: 0.3, l: 0.6 });
      }
      if (u >= 1) { if (!o.bleiben) s.t = s.leben; an?.(b.clone(), b.clone().sub(a).normalize(), s); return false; }
    }, true);
    return s;
  },
  // Steine lösen sich aus dem Boden und schweben um den Helden (Held-Zeit, fuss() = Fußpunkt). Liefert die Liste, damit sie danach fliegen
  _steineHeben(fuss, n, dauer, o = {}) {
    const A = this.erd, E = this.element, L = [], F0 = fuss().clone();
    for (let i = 0; i < n; i++) {
      const w = (i / n) * 6.28 + zw(-0.2, 0.2), r = zw(o.r0 ?? 1.2, o.r1 ?? 2.0), hoch = zw(o.h0 ?? 0.9, o.h1 ?? 2.1), gr = zw(o.g0 ?? 0.09, o.g1 ?? 0.2);
      const by = this._bodenY(F0.x + Math.cos(w) * r, F0.z + Math.sin(w) * r, F0.y + 0.5);
      const s = A.brocken.setzen({ p: v3(F0.x + Math.cos(w) * r, by - gr, F0.z + Math.sin(w) * r), groesse: gr, halt: true, leben: 60, leucht: o.leucht ?? 0 });
      L.push({ s, w, r, hoch, gr, by, t0: i * 0.06, dreh: v3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).normalize(), frei: false });
      this.bei(i * 0.06, () => {
        const q = v3(F0.x + Math.cos(w) * r, by, F0.z + Math.sin(w) * r);
        A.risseH.setzen({ p: q, radius: 0.6 + gr * 2, dauer: dauer + 4, auf: 0.1, flaeche: 0.8 });
        this._krumenRegen(q.clone().setY(by + 0.05), 8, { f: A.krumenH, richtung: OBEN, buendel: 0.6, v0: 1, v1: 3, boden: by });
      });
    }
    const dq = new T.Quaternion(), h = { L, weg: false };
    this.lauf((e, dt) => {
      let alle = true; const f = fuss();
      for (const k of L) {
        if (k.frei) continue; alle = false;
        const t = e.t - k.t0; if (t < 0) continue;
        const u = aus(Math.min(1, t / 0.6)), w = k.w + e.t * (o.dreh ?? 0.5);
        k.s.p.set(f.x + Math.cos(w) * k.r, k.by - k.gr + (k.hoch + k.gr) * u + 0.06 * Math.sin(e.t * 2.3 + k.w * 3), f.z + Math.sin(w) * k.r);
        if (dt > 0) { dq.setFromAxisAngle(k.dreh, 0.9 * dt); k.s.q.premultiply(dq); }
        if (dt > 0 && zuf() < 0.25) A.krumenH.setzen({ p: k.s.p.clone(), v: v3(0, -0.3, 0), leben: 0.6, farbe: E.funken, breite: 0.008, schwer: 1.5, luft: 0.4, streck: 0.02, boden: k.by });
      }
      if (alle || h.weg || e.t > dauer + 6) { for (const k of L) if (!k.frei) k.s.t = k.s.leben; return false; }
    });
    return h;
  },
  // Brocken rollt von p in Richtung d (eben) weite m aus (rollWeg), Krumen und Staub am Boden. s = Brocken aus dem Pool oder neu
  _felsRollen(p, d, weite, gr, s = null) {
    const A = this.erd, E = this.element, D = v3(d.x, 0, d.z); if (D.lengthSq() < 1e-6) D.set(0, 0, 1); D.normalize();
    const k = s ?? A.brocken.setzen({ p, groesse: [gr, gr * 0.86, gr * 1.05], halt: true, leben: 30 });
    k.halt = true; k.leben = 30; k.t = 0;
    const achse = v3(D.z, 0, -D.x), dq = new T.Quaternion(), q = v3();
    let alt = 0;
    this.lauf((e, dt) => {
      const w = rollWeg(e.t, weite), ds = w - alt; alt = w;
      q.copy(p).addScaledVector(D, w); q.y = this._bodenY(q.x, q.z, q.y + 1) + gr * 0.85;
      k.p.copy(q);
      if (dt > 0) {
        dq.setFromAxisAngle(achse, ds / gr); k.q.premultiply(dq);
        const v = ds / dt;
        if (v > 0.6 && zuf() < 0.6) this.erd.krumen.setzen({ p: q.clone().setY(q.y - gr * 0.8), v: v3(zw(-1, 1), zw(0.8, 2), zw(-1, 1)), leben: 0.6, farbe: E.funken, breite: 0.012, schwer: 1.6, luft: 0.5, streck: 0.02, boden: q.y - gr * 0.85 });
        if (v > 0.6 && zuf() < 0.15) this._staubWolke(q.clone().setY(q.y - gr * 0.6), 1, { g: 0.5, deck: 0.35, l: 0.7 });
        if (v > 1 && Math.floor(e.t / 0.22) !== e.fl) { e.fl = Math.floor(e.t / 0.22); this.ton('geroell', { dauer: 0.3, gain: 0.12 }, q); }
      }
      // liegt danach kurz und sinkt ein
      if (e.t >= FELS.rollen.dauer) { k.halt = false; k.v.set(0, 0, 0); k.w.set(0, 0, 0); k.boden = q.y - gr * 0.85; k.t = 0; k.leben = 3; k.sinken = 1.2; return false; }
    }, true);
    return k;
  },

  // ---------- Zweige aus zauberbild.js ----------
  // Hand beim Laden: ein Klumpen Erde über der Hand, Krumen rieseln. saugen (Felsbrocken halten): vor dem Helden reißt der Boden,
  // Steine und Krumen steigen zur Hand, der Brocken wächst. Held-Zeit
  _erdHand(p, { folgen = null, art = 'feuer', radius = 0.19, wachsen = 0.27, dauer = 60, saugen = false } = {}) {
    const A = this.erd, E = this.element, h = { weg: false, u: 0 }, q = p.clone();
    const rMax = saugen ? 0.3 : art === 'ulti' ? 0.12 : 0.07;
    const k = A.brocken.setzen({ p: q, groesse: 0.02, halt: true, leben: 999 }), achse = v3(0.3, 1, 0.2).normalize(), dq = new T.Quaternion();
    // geladener Brocken: feine Adern glimmen auf, während er wächst (ganz leicht, Rückmeldung 09.12.)
    const LEUCHT = saugen ? 1.5 : 0;
    // Splitter lösen sich und kreisen um den Brocken, solange er hält
    const mond = saugen ? Array.from({ length: 7 }, (_, i) => ({ s: A.splitter.setzen({ p: v3(0, -40, 0), groesse: zw(0.028, 0.055), halt: true, leben: 999 }), w: i * 0.9, r: zw(1.35, 1.9), v: zw(2.2, 3.6) * (i % 2 ? 1 : -1), n: zw(-0.5, 0.5) })) : [];
    let quelle = null, ende = -1;
    if (saugen) {
      const vor = v3(0, 0, 1); if (this.kam) { this.kam.getWorldDirection(vor); vor.y = 0; if (vor.lengthSq() < 1e-6) vor.set(0, 0, 1); vor.normalize(); }
      quelle = this._erdBoden(q.clone().addScaledVector(vor, 0.9));
      this.bei(0.15, () => {
        if (h.weg) return;
        A.risseH.setzen({ p: quelle, radius: 1.4, dauer: 9, auf: 0.5, flaeche: 0.8, glut: 1.1, kuehl: 1.4 });
        this.ton('grollen', { dauer: Math.min(2, wachsen + 0.6), gain: 0.22 }, quelle); this.ton('bersten', { gain: 0.2 }, quelle);
        this._staubWolke(quelle, 3, { g: 0.6, b: this.ballenH, boden: quelle.y });
      });
    }
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen());
      if (ende < 0 && (h.weg || e.t > dauer)) ende = e.t;
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.06, 0, 1), u = klemm((e.t - (saugen ? 0.2 : 0)) / Math.max(0.1, wachsen), 0, 1);
      const r = (0.02 + (rMax - 0.02) * glatt(u)) * zu;
      k.p.copy(q).add(v3(0, 0.06 + r * 0.9, 0.04)); k.g.set(r, r * 0.86, r * 1.05); k.leucht = LEUCHT * glatt(u);
      if (dt > 0) { dq.setFromAxisAngle(achse, 1.2 * dt); k.q.premultiply(dq); }
      for (const x of mond) { const w = x.w + e.t * x.v, R = r * x.r * (1 + 1.5 * (1 - glatt(u))) + 0.02; x.s.p.set(k.p.x + Math.cos(w) * R, k.p.y + Math.sin(w * 0.7 + x.w) * r * 0.5 + Math.sin(w) * R * x.n, k.p.z + Math.sin(w) * R); if (u <= 0) x.s.p.y = -40; }
      if (ende < 0 && dt > 0) {
        for (let i = this.anzahl(e, 'kr', saugen ? 10 : 5, dt); i > 0; i--) { const w = zuf() * 6.28; A.krumenH.setzen({ p: k.p.clone().add(v3(Math.cos(w) * r * 0.8, -r * 0.5, Math.sin(w) * r * 0.8)), v: v3(zw(-0.15, 0.15), zw(-0.4, 0.1), zw(-0.15, 0.15)), leben: zw(0.4, 0.7), farbe: zuf() < 0.4 ? E.glut : E.funken, breite: 0.01, schwer: 1.3, luft: 0.5, streck: 0.02, boden: this._bodenY(q.x, q.z, q.y) }); }
        if (saugen && u > 0 && u < 1) {
          for (let i = this.anzahl(e, 'sg', 42, dt); i > 0; i--) A.krumenH.setzen({ p: quelle.clone().add(v3(zw(-0.5, 0.5), 0.05, zw(-0.5, 0.5))), v: v3(0, 1.5, 0), ziel: k.p.clone(), sog: 14, leben: 0.8, farbe: zuf() < 0.4 ? E.glut : E.funken, breite: 0.012, schwer: 0, luft: 0.6, streck: 0.02 });
          if (zuf() < 12 * dt) {   // kleine Steine fliegen aus dem Riss in den Brocken (Lage in Held-Zeit)
            const sp = A.splitter.setzen({ p: quelle.clone().add(v3(zw(-0.4, 0.4), 0.05, zw(-0.4, 0.4))), groesse: zw(0.03, 0.06), halt: true, leben: 30 }), a0 = sp.p.clone();
            this.lauf(f => { const v = Math.min(1, f.t / 0.45); sp.p.lerpVectors(a0, k.p, v * v); if (v >= 1 || h.weg) { sp.t = sp.leben; return false; } });
          }
        }
      }
      if (zu <= 0) { k.t = k.leben; for (const x of mond) x.s.t = x.s.leben; h.u = 1; return false; }
    });
    return h;
  },
  // Geschoss: Stein (gross = Felsbrocken) folgt der Spiel-Kugel und dreht sich, Krumen fallen ab, gross wirbelt Staub
  _erdGeschoss(p, { folgen = null, radius = 0.2, gross = false } = {}) {
    const A = this.erd, E = this.element, h = { weg: false, u: 0 }, q = p.clone(), gr = gross ? 0.3 : Math.min(0.09, 0.05 + radius * 0.2);
    const k = A.brocken.setzen({ p: q, groesse: [gr, gr * 0.86, gr * 1.05], halt: true, leben: 999, leucht: gross ? 1.5 : 0 }), achse = v3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).normalize(), dq = new T.Quaternion();
    h.fels = k; h.gr = gr;   // einschlag(gross) rollt diesen Brocken weiter
    if (!this.datei('erde_wurf', { p: q, pegel: gross ? 1 : 0.65 })) this.ton('wusch', { schwer: gross ? 0.9 : 0.35, dauer: gross ? 0.4 : 0.2 }, q);
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen());
      k.p.copy(q);
      if (dt > 0) {
        dq.setFromAxisAngle(achse, (gross ? 7 : 16) * dt); k.q.premultiply(dq);
        for (let i = this.anzahl(e, 'kr', gross ? 48 : 30, dt); i > 0; i--) A.krumen.setzen({ p: q.clone().add(v3(zw(-1, 1) * gr * 0.5, zw(-1, 1) * gr * 0.5, zw(-1, 1) * gr * 0.5)), v: v3(zw(-0.4, 0.4), zw(-0.3, 0.2), zw(-0.4, 0.4)), leben: 0.7, farbe: zuf() < 0.3 ? E.glut : E.funken, breite: 0.012, schwer: 1.6, luft: 0.5, streck: 0.02 });
        if (gross && zuf() < 9 * dt) this._staubWolke(q, 1, { g: 0.5, deck: 0.4, l: 0.8 });
        if (gross) for (let i = this.anzahl(e, 'sp', 26, dt); i > 0; i--) A.splitter.setzen({ p: q.clone().add(v3(zw(-1, 1) * gr, zw(-1, 1) * gr, zw(-1, 1) * gr)), v: v3(zw(-0.8, 0.8), zw(-0.3, 1), zw(-0.8, 0.8)), groesse: zw(0.025, 0.06), leben: 1.2, sinken: 0.3, boden: this._bodenY(q.x, q.z, q.y) });
      }
      if (h.weg) { if (!h.behalten) k.t = k.leben; h.u = 1; return false; }
    }, true);
    return h;
  },
  // Einschlag: klein = Steine zerspringen, kleiner Riss; gross = Felsbrocken schlägt auf (Riss, Staubring) und rollt E.zauber.lang.rollen m
  // in Flugrichtung r weiter (rollWeg; wen er überrollt, rechnet waffen.js)
  _erdEinschlag(p, r, { gross = false, radius = 1.8, boden = null } = {}) {
    const E = this.element, b = boden ? v3(p.x, boden.y, p.z) : this._erdBoden(p), amBoden = p.y - b.y < 1.6;
    if (!gross) {
      if (amBoden) { this.erd.risse.setzen({ p: b, radius: 1.0, dauer: 6, auf: 0.1, flaeche: 0.8 }); this._stoss(b, 1.05); }
      else this._stoss(p, 0.9, { achse: r.clone().negate().setY(0.6).normalize(), dauer: 0.5 });
      this._splitterRegen(p, 6, { richtung: r.clone().negate().setY(0.5).normalize(), buendel: 0.4, v0: 1.5, v1: 4, g: 0.7, boden: b.y });
      this._krumenRegen(p, 14, { richtung: r.clone().negate().setY(0.4).normalize(), buendel: 0.4, v0: 1.5, v1: 4.5, boden: b.y });
      this._staubWolke(amBoden ? b : p, 2, { g: 0.6, boden: b.y });
      if (!this.datei('erde_einschlag', { p, pegel: 0.6 })) this.ton('fels', { gain: 0.22 }, p);
      return;
    }
    const m = amBoden ? b : p.clone();
    this._aufschlag(m, 1.6 * Math.min(1.7, Math.max(0.9, radius / 2.5)));   // Größe nach Radius (11.12.); kein Licht: Erde leuchtet nicht (ein Punktlicht malt Puppen und Boden gelb an)
    this.nachbild?.stoss(0.3); this.wackeln(8, m);
    if (!this.datei('erde_explosion', { p: m }) && !this.datei('erde_einschlag', { p: m })) { this.ton('fels', { gross: 1, gain: 0.6 }, m); this.ton('rumpeln', { dauer: 0.8, gain: 0.5 }, m); }
    if (amBoden) {   // Tote greifen aus dem Krater: in der Mitte eine große Faust, ringsum kleine Krallen
      const k = Math.min(4.2, Math.max(2.2, radius));
      this._krallenhand(m.clone().addScaledVector(v3(r.x, 0, r.z).normalize(), 0.3), Math.atan2(-r.x, -r.z), { g: 0.34 * k * this._ms(0.7), auf: 0.18, griff: 0.45, halten: 0.4, ende: 0.55, warte: 0.04, neig: 0.1, tief: 0.16, faust: 0.5, leucht: 1.8, nackt: true });
      this._krallenkreis(m, this._mz(globalThis.HANDY?.an ? 2 : 3, 5), { ring: 0.42 * k * this._ms(0.35), g: 0.14 * k * this._ms(0.8), halten: 0.5, warte: 0.1, nackt: true });
    }
    if (amBoden) this._felsRollen(m.clone().setY(m.y + 0.3), r, E.zauber?.lang?.rollen ?? 5, 0.3);
  },
  _erdTreffer(p, r, st) { this._steinTreffer(p, r, Math.max(0.5, st)); },
  // erschüttert (statt Brennen): Krumen rieseln vom Körper, ab und zu ein Hauch Staub (Welt-Zeit)
  _erdBroeckelt(folgen, dauer) {
    const E = this.element;
    this.lauf((e, dt) => {
      if (e.t > dauer) return false;
      if (dt <= 0) return;
      const c = folgen(), st = 1 - glatt((e.t - dauer + 0.8) / 0.8), by = this._bodenY(c.x, c.z, c.y);
      for (let i = this.anzahl(e, 'kr', 7 * st, dt); i > 0; i--) this.erd.krumen.setzen({ p: v3(c.x + zw(-0.2, 0.2), c.y + zw(-0.55, 0.4), c.z + zw(-0.2, 0.2)), v: v3(zw(-0.1, 0.1), -0.2, zw(-0.1, 0.1)), leben: zw(0.4, 0.7), farbe: E.funken, breite: 0.009, schwer: 1.8, luft: 0.3, streck: 0.02, boden: by });
      if (zuf() < 0.5 * dt * st) this._staubWolke(v3(c.x, c.y - 0.9, c.z), 1, { g: 0.35, deck: 0.3, l: 0.7, boden: by });
    }, true);
  },

  // ---------- Kit-Formen (aus formen.js, verzweigen bei E.art === 'erde') ----------
  // Welle der Kits: Spitzen brechen entlang der Front aus (Ring: weiter auseinander und größer)
  _kitErdWelle(m, richtung, halb, weite, st, dauer) {
    const M = this._erdBoden(m), ring = halb >= Math.PI - 0.01;
    this.erd.risse.setzen({ p: M, radius: 1.3, dauer: 8, auf: 0.12 });
    this.ton('bersten', { gain: 0.35 * st }, M); this.ton('rumpeln', { dauer: dauer + 0.5, gain: 0.4 * st }, M);
    let letzt = 0, k = 0;
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / dauer), r = 0.5 + (weite - 0.5) * u;
      if (dt > 0 && r - letzt > (ring ? 1.4 : 0.75)) {
        letzt = r;
        const n = Math.min(ring ? 7 : 6, Math.max(1, Math.round((ring ? Math.PI * 2 : halb * 2) * r / (ring ? 2.2 : 1.1))));
        for (let j = 0; j < n; j++, k++) {
          const a = ring ? (j / n) * Math.PI * 2 + zw(-0.15, 0.15) : (n === 1 ? 0 : (j / (n - 1) - 0.5) * 2 * halb) + zw(-0.08, 0.08), dir = v3(Math.sin(richtung + a), 0, Math.cos(richtung + a));
          const p = M.clone().addScaledVector(dir, r);
          this._spitzeAus(p, { richtung: dir, kipp: zw(0.3, 0.5), r: zw(0.16, 0.24) * st * (ring ? 1.4 : 1), h: zw(0.6, 1.0) * st * (ring ? 1.3 : 1) * (1 - 0.3 * u), an: 0.07, halt: 0.45, ab: 0.4, leise: true, staub: k % 3 === 0 ? 1 : 0, ohneRiss: true, krumen: 6, splitter: 1 });
        }
      }
      if (u >= 1) return false;
    }, true);
  },
  // Strahl der Kits (Magier R): Krumenstrom, alle 0,09 s ein Stein, Staub am Ende. held: läuft im Einfrieren weiter
  _erdStrahl(a, b, dauer, st, held) {
    const E = this.element, P = x => (x?.folgen ? x.folgen() : x).clone();
    if (!this._strahlDatei) this.ton('geroell', { dauer: dauer + 0.2, gain: 0.3 }, P(a));
    this.lauf((e, dt) => {
      const t = e.t, A = P(a), B = P(b), d = B.clone().sub(A), L = Math.max(0.1, d.length()); d.normalize();
      const vor = Math.min(1, t / 0.12), ende = A.clone().addScaledVector(d, L * vor);
      if (dt > 0 && t < dauer) {
        for (let i = this.anzahl(e, 'kr', 150 * st, dt); i > 0; i--) this.erd.krumen.setzen({ p: A.clone().add(v3(zw(-0.06, 0.06), zw(-0.06, 0.06), zw(-0.06, 0.06))), v: d.clone().multiplyScalar(zw(14, 20)).add(v3(zw(-0.6, 0.6), zw(-0.3, 0.6), zw(-0.6, 0.6))), leben: L / 17, farbe: zuf() < 0.3 ? E.glut : E.funken, breite: zw(0.015, 0.03), schwer: 0.4, luft: 0.2, streck: 0.025 });
        if (Math.floor(t / 0.09) !== e.st) { e.st = Math.floor(t / 0.09); this._steinWurf(A.clone(), ende.clone().add(v3(zw(-0.25, 0.25), zw(-0.2, 0.25), zw(-0.2, 0.2))), 26, (q, dd) => this._splitterRegen(q, 2, { richtung: dd.clone().negate().setY(0.4).normalize(), buendel: 0.5, v0: 1, v1: 3, g: 0.6 }), { g: zw(0.035, 0.06), leise: true, drall: 20 }); }
        if (zuf() < 18 * dt) this._staubWolke(ende, 1, { g: 0.4, deck: 0.45, l: 0.6 });
      }
      if (t > dauer + 0.16) return false;
    }, !held);
  },
  // Zone: Boden reißt im Kreis, Krumen springen, alle 0,5 s bricht am Rand eine kleine Spitze aus (Welt-Zeit)
  _erdZone(b, r, dauer) {
    const E = this.element, B = this._erdBoden(b);
    this.erd.risse.setzen({ p: B, radius: r, dauer: dauer + 2, auf: 0.3, flaeche: 0.9 });
    this.ton('rumpeln', { dauer: Math.min(3, dauer), gain: 0.25 }, B);
    const innen = () => { const w = zuf() * 6.28, rr = Math.sqrt(zuf()) * r, x = B.x + Math.cos(w) * rr, z = B.z + Math.sin(w) * rr; return v3(x, this._bodenY(x, z, B.y + 0.5) + 0.05, z); };
    this.lauf((e, dt) => {
      const t = e.t, k = glatt(t / 0.35) * (1 - glatt((t - dauer) / 0.4));
      if (dt > 0) for (let i = this.anzahl(e, 'kr', 48 * k, dt); i > 0; i--) { const q = innen(); this.erd.krumen.setzen({ p: q, v: v3(zw(-0.3, 0.3), zw(0.8, 1.8), zw(-0.3, 0.3)), leben: zw(0.3, 0.5), farbe: zuf() < 0.3 ? E.glut : E.funken, breite: 0.014, schwer: 1.6, luft: 0.4, streck: 0.02, boden: q.y - 0.05 }); }
      if (Math.floor(t / 0.5) !== e.sp && k > 0.5 && t < dauer) { e.sp = Math.floor(t / 0.5); const w = zuf() * 6.28; this._spitzeAus(v3(B.x + Math.cos(w) * r * 0.95, B.y, B.z + Math.sin(w) * r * 0.95), { richtung: v3(Math.cos(w), 0, Math.sin(w)), kipp: zw(0.2, 0.4), r: 0.16, h: zw(0.4, 0.7), an: 0.1, halt: 0.5, ab: 0.4, leise: true, staub: 0, ohneRiss: true, krumen: 4, splitter: 1 }); }
      if (t > dauer + 0.45) return false;
    }, true);
  },
  // Schild: drei Platten stehen im Bogen vor dem Helden (lage() = { m, w }), Krumen rieseln; folgt dem Helden nicht (Welt-Zeit)
  _erdPlatten(lage, R, B, dauer) {
    const L = lage(), pl = [];
    for (let i = 0; i < 3; i++) { const a = (i - 1) * B * 0.75, w = L.w + a; pl.push(this._spitzeAus(v3(L.m.x + Math.sin(w) * R, L.m.y, L.m.z + Math.cos(w) * R), { grab: i === 1 ? 0 : 2, richtung: v3(Math.sin(w), 0, Math.cos(w)), kipp: 0.12, dreh: w + Math.PI, breite: 0.8, dicke: 0.4, h: zw(1.15, 1.35), an: 0.12, halt: Math.max(0.2, dauer - 0.5), ab: 0.4, leise: i !== 1, staub: 1, krumen: 10, splitter: 2 })); }
    return pl;
  },

  // ---------- Ulti Grabeinsturz (aus zauberbild.ulti) ----------
  // Auftakt: Krumen und Splitter springen von den Füßen (bleiben gleich in der Luft hängen), der Boden reißt (Held-Zeit).
  // Kein Staubring: er hinge im Einfrieren als blasser, grauer Schleier um den Helden
  _grabAuftakt(F0) {
    this._krumenRegen(F0.clone().setY(F0.y + 0.2), 50, { v0: 2, v1: 5, l0: 1.0, l1: 2.0, unten: 0.2, schwer: 0.5, luft: 1.0, boden: F0.y });
    this._splitterRegen(F0.clone().setY(F0.y + 0.15), 10, { v0: 2, v1: 4.5, g: 0.8, boden: F0.y });
    this.erd.risseH.setzen({ p: F0, radius: 3.2, dauer: 9, auf: 0.35, flaeche: 0.8 });
    this.ton('bersten', { gain: 0.3 }, F0);
  },
  // Einfrieren (Held-Zeit): Steine lösen sich aus dem Boden und kreisen um den Helden, Krumen steigen
  _grabFrost(Z, fuss, M, dauer) {
    const E = this.element;
    const G = FELS.grab; Z.hand = this._riesenhand(fuss(), M, dauer, { schlag: G.auf, halten: (E.zauber?.f?.gefangen ?? 2) + G.raus });
    Z.steine = this._steineHeben(fuss, this._mz(9, 7), dauer + 0.5, { r0: 1.3, r1: 2.3, h0: 0.8, h1: 2.4, g0: 0.1, g1: 0.24, leucht: 1.9 });
    this.ton('grollen', { dauer: dauer + 0.3, gain: 0.3 }); this.ton('geroell', { dauer: Math.min(2, dauer), gain: 0.15 });
    this.lauf((e, dt) => {
      if (Z.entladen || Z.h.weg) return false;
      if (dt > 0 && zuf() < 30 * dt) { const f = fuss(), w = zuf() * 6.28, rr = zw(0.4, 1.2); this.erd.krumenH.setzen({ p: f.clone().add(v3(Math.cos(w) * rr, 0.05, Math.sin(w) * rr)), v: v3(-Math.sin(w) * 0.3, zw(0.5, 1.1), Math.cos(w) * 0.3), leben: zw(0.9, 1.5), farbe: zuf() < 0.4 ? E.glut : E.funken, breite: 0.011, schwer: -0.02, luft: 0.8, streck: 0.02 }); }
    });
  },
  // Ruck (Welt-Zeit): die Steine stürzen auf die Ziele, der Boden reißt bei M auf, unter jedem Ziel öffnet sich eine Grube
  // (grabZeit), Brocken regnen E.zauber.f.brocken s lang, am Ende stoßen Spitzen alle heraus. Schaden und Einsinken: waffen.js
  _grabLos(Z, M, r, ziele) {
    const E = this.element, A = this.erd, F = E.zauber?.f ?? {}, G = FELS.grab, gef = F.gefangen ?? 2, dauerR = F.brocken ?? 2;
    const brust = z => (z?.folgen ? z.folgen().clone() : null);
    const steine = Z.steine?.L ?? [];
    steine.forEach((k, i) => this._weltBei(i * 0.04, () => {
      if (k.frei) return; k.frei = true;
      const a = k.s.p.clone(); k.s.t = k.s.leben;
      const z = ziele.length ? ziele[i % ziele.length] : null, b = brust(z) ?? M.clone().setY(M.y + 0.3);
      this._steinWurf(a, b, 30, (p, d) => { if (z) this._steinTreffer(p, d, 0.7); else this._aufschlag(p, 0.6, { leise: true }); }, { g: k.gr, drall: 10, staub: 0.4, leise: i % 3 !== 0, leucht: 2.1 });
    }));
    Z.hand?.schlagen();
    Z.h.grab = { zeit: i => grabZeit(i, gef) };
    this._weltBei(G.auf, () => {
      const Mb = this._erdBoden(M);
      // ein weiter, ruhiger Aufbruch, darin mehrere kleine: so bleiben die Schollen überall handgroß bis kniehoch
      A.risse.setzen({ p: Mb, radius: r * 0.8, dauer: 12, auf: 0.4, flaeche: 0.35, glut: 1.1, kuehl: 1.6 });
      for (let k = 0; k < 6; k++) { const w = k * 1.047 + zw(-0.25, 0.25), d = r * zw(0.42, 0.75), q = this._erdBoden(v3(Mb.x + Math.sin(w) * d, Mb.y + 1.5, Mb.z + Math.cos(w) * d)); this._weltBei(0.05 + k * 0.05, () => { A.risse.setzen({ p: q, radius: zw(2.6, 3.8), dauer: 11, auf: 0.2, flaeche: 0.75, glut: 1.2, kuehl: 1.4 }); this._stoss(q, zw(1.4, 2.2)); }); }
      if (!this.datei('erde_ulti', { p: Mb })) { this.ton('bersten', { gain: 0.8 }, Mb); this.ton('rumpeln', { dauer: 2.6, gain: 0.9 }, Mb); this.ton('geroell', { dauer: 2.2, gain: 0.4 }, Mb); }
      this.wackeln(16, Mb); this.nachbild?.stoss(0.4);
      this._erdRing(Mb, 26, 7, { g: 1.4, r0: 1.5 });
      // Gruben unter jedem Ziel, Schollen kippen am Rand hoch
      const gruben = [];
      ziele.forEach((z, i) => this._weltBei(i * G.takt, () => {
        const bp = brust(z); if (!bp) return;
        const p = this._erdBoden(bp.clone().setY(bp.y - 0.6)); gruben.push(p);
        A.risse.setzen({ p, radius: 2.6, dauer: gef + 4, auf: 0.12, flaeche: 0.9, grube: 0.46, grubeAuf: 0.2, grubeZu: gef + 0.6 });
        if (i < 4) this._krallenkreis(p, this._mz(2, 1), { ring: 0.85, innen: true, g: 0.4 * this._ms(0.2), halten: gef - 0.2, neig: 0.5, nackt: true });   // zerren ihr Opfer in die Grube
        for (let k = 0; k < 4; k++) { const w = k * 1.57 + zw(-0.3, 0.3), d = v3(Math.sin(w), 0, Math.cos(w)); this._spitzeAus(p.clone().addScaledVector(d, zw(0.95, 1.2)), { platte: true, richtung: d, kipp: zw(0.5, 0.8), dreh: w, breite: zw(0.7, 1.0), h: zw(0.5, 0.8), dicke: 0.3, an: 0.12, halt: gef + 0.3, ab: 0.4, leise: true, staub: 1, ohneRiss: true }); }
        for (let k = 0; k < 3; k++) { const w = k * 2.09 + zw(-0.4, 0.4); this._stoss(p.clone().add(v3(Math.sin(w) * 0.9, 0, Math.cos(w) * 0.9)), zw(1.7, 2.4), { achse: v3(Math.sin(w) * 0.4, 1, Math.cos(w) * 0.4).normalize(), warte: k * 0.03 }); }
        this._splitterRegen(p.clone().setY(p.y + 0.2), 10, { v0: 2, v1: 6, boden: p.y }); this._krumenRegen(p.clone().setY(p.y + 0.1), 24, { richtung: OBEN, buendel: 0.4, v0: 2, v1: 6, boden: p.y }); this._staubWolke(p, 4, { g: 1.1, boden: p.y });
        this.ton('fels', { gain: 0.3 }, p);
      }));
      // Brocken regnen, bevorzugt auf die Gruben (Welt-Zeit, Physik aus erde.js)
      for (let k = 0; k < dauerR / 0.07; k++) this._weltBei(0.1 + k * 0.07, () => {
        const g = gruben.length && zuf() < 0.55 ? gruben[Math.floor(zuf() * gruben.length)] : null;
        const zx = g ? g.x + zw(-0.6, 0.6) : M.x + zw(-1, 1) * r * 0.8, zz = g ? g.z + zw(-0.6, 0.6) : M.z + zw(-1, 1) * r * 0.8;
        const ziel = v3(zx, this._bodenY(zx, zz, M.y + 3), zz), gr = zw(0.18, 0.42), a = ziel.clone().add(v3(zw(-1.5, 1.5), zw(6, 8.5), zw(-1.5, 1.5)));   // Video 16.12.: aus 9–13 m hingen sie lange als Punkte am Himmel
        A.brocken.setzen({ p: a, groesse: gr, v: ziel.clone().sub(a).setY(0).multiplyScalar(0.8).setY(-10), leben: zw(3, 4.5), sinken: 0.7, prall: 0.28, reib: 2.2, boden: ziel.y, leucht: zuf() < 0.7 ? zw(1.5, 2.2) : 0, kuehl: 1.6,
          auf: (b, tempo) => { if (b.gelandet) { if (tempo > 3) this._splitterRegen(b.p, 2, { v0: 1, v1: 2.5, boden: ziel.y }); return; } b.gelandet = true; this._aufschlag(b.p, 0.7 + gr, { leise: zuf() < 0.4 }); } });
      });
      // am Ende stößt die Erde alle heraus: Spitze unter jedem Ziel
      this._weltBei(gef + G.raus, () => {
        this.ton('bersten', { gain: 0.7 }, Mb); this.ton('fels', { gross: 1, gain: 0.6 }, Mb); this.wackeln(10, Mb);
        ziele.forEach(z => {
          const bp = brust(z); if (!bp) return;
          const p = this._erdBoden(bp.clone().setY(bp.y + 0.5));
          this._spitzeAus(p, { richtung: p.clone().sub(Mb).setY(0), kipp: 0.2, r: 0.42, h: 1.6, an: 0.1, halt: 0.8, ab: 0.5, leise: true, staub: 3 });
          this._steinTreffer(bp, v3(0, 1, 0), 0.9);
        });
      });
    });
  },
  _grabAbbruch(Z) { if (Z.steine) Z.steine.weg = true; if (Z.hand) Z.hand.weg = true; },

  // ---------- öffentlich (gespiegelt) ----------
  // Dreckwurf (Links tippen): a = Hand, b = Brust des Ziels ({ folgen } = Ziel). Eine Handvoll Erde und Kies streut wie Schrot
  // (krumen Stücke ±streuung°), trifft nach a.distanceTo(b) / FELS.dreck s; treffer: Erde ins Gesicht, Staub um den Kopf.
  // Gibt { an } zurück (Treffer-Zeit)
  dreckwurf(a, b, { folgen = null, treffer = true, krumen = 7, streuung = 12, weite = 10 } = {}) {
    const A = a.clone(), B = b.clone(), d0 = B.clone().sub(A).normalize(), quer = v3(d0.z, 0, -d0.x).normalize(), streu = streuung * Math.PI / 180;
    const an = A.distanceTo(B) / FELS.dreck, by = this._bodenY(B.x, B.z, B.y);
    this.ton('wusch', { schwer: 0.2, dauer: 0.18 }, A); this.ton('geroell', { dauer: 0.35, gain: 0.18 }, A);
    this._krumenRegen(A, 60, { richtung: d0, buendel: 0.85, v0: 9, v1: 18, l0: 0.35, l1: 0.8, schwer: 0.8, breite: 0.03, streck: 0.035, boden: by });
    this._stoss(A.clone().addScaledVector(d0, 0.15), 1.9, { achse: d0.clone(), breit: 0.6, dauer: 0.42, staub: 0.55 });
    for (let i = 0; i < 4; i++) this._staubWolke(A.clone().addScaledVector(d0, 0.5 + i * 0.9), 1, { v: d0.clone().multiplyScalar(5 - i), g: 0.45 + i * 0.12, deck: 0.42, l: 0.8, warte: i * 0.04 });
    for (let i = 0; i < krumen; i++) {
      const abw = (zuf() - 0.5) * 2 * streu, hoch = (zuf() - 0.5) * streu, d = d0.clone().applyAxisAngle(OBEN, abw).addScaledVector(OBEN, hoch).normalize();
      const trifft = treffer && Math.abs(abw) < streu * 0.55 && Math.abs(hoch) < streu * 0.4;
      const e = trifft ? B.clone().addScaledVector(quer, abw * 2).add(v3(0, hoch * 2 + zw(-0.1, 0.25), 0)) : A.clone().addScaledVector(d, weite * zw(0.7, 1));
      const tempo = trifft ? A.distanceTo(e) / an : zw(18, 22);
      this._steinWurf(A.clone(), e, tempo, trifft
        ? (p, dd) => { this._splitterRegen(p, 2, { richtung: dd.clone().negate().setY(0.4).normalize(), buendel: 0.4, v0: 1, v1: 3, g: 0.6 }); this._krumenRegen(p, 8, { richtung: dd.clone().negate().setY(0.3).normalize(), buendel: 0.5, v0: 1, v1: 3 }); }
        : (p, dd) => { this.erd.splitter.setzen({ p, v: dd.multiplyScalar(tempo * 0.5).setY(-1), groesse: 0.05, leben: 2, sinken: 0.5, prall: 0.3, boden: this._bodenY(p.x, p.z, p.y) }); },
        { g: zw(0.03, 0.05), leise: true, drall: 24, spur: 0.3 });
    }
    if (treffer) this._weltBei(an, () => {
      const Z = folgen ? folgen().clone() : B;
      this._steinTreffer(Z, d0, 0.55);
      const k = Z.clone().add(v3(0, 0.42, 0));
      this._krumenRegen(k, 30, { richtung: d0.clone().negate().setY(0.4).normalize(), buendel: 0.4, v0: 1, v1: 3.5, breite: 0.025 });
      this._krumenRegen(Z, 24, { richtung: v3(0, -1, 0), buendel: 0.3, v0: 0.5, v1: 2, breite: 0.022 });
      this._staubWolke(k, 3, { g: 0.55, deck: 0.5, l: 0.9 });
    });
    return { an };
  },
  // Spitzen (Q): von m (Fuß des Helden) in Richtung richtung (0 = +Z) brechen Steinspitzen in einer Linie bis weite m aus
  // (spitzenZeit). ziele = [{ folgen }]: wer darauf steht, bekommt eine dicke Spitze unter sich (Anheben macht waffen.js)
  spitzen(m, { richtung = 0, weite = 14, breite = 1.6, ziele = [] } = {}) {
    const S = FELS.spitzen, M = this._erdBoden(m), dir = v3(Math.sin(richtung), 0, Math.cos(richtung)), quer = v3(dir.z, 0, -dir.x);
    // Datei erde_spitzen (Brüche in Folge): dann bersten die einzelnen Spitzen leise
    const df = this.datei('erde_spitzen', { p: M });
    if (!df) { this.ton('bersten', { gain: 0.5 }, M); this.ton('rumpeln', { dauer: 1.2, gain: 0.6 }, M); } this.wackeln(5, M);
    this.erd.risse.setzen({ p: M.clone().addScaledVector(dir, 0.9), radius: 1.6, dauer: 9, auf: 0.15 });
    for (let i = 0; S.start + i * S.abstand < weite + 0.4; i++) {
      const z = S.start + i * S.abstand, seite = i % 2 ? 1 : -1, warte = i * S.takt;
      const q = M.clone().addScaledVector(dir, z).addScaledVector(quer, seite * zw(0.15, breite * 0.35));
      const gross = (0.75 + 0.45 * Math.sin(Math.min(1, z / weite) * Math.PI)) * this._ms(0.3);   // höhere Stufe: größere Spitzen, Hände und Steine
      const sd = dir.clone().addScaledVector(quer, seite * 0.5).normalize();
      this._spitzeAus(q, { richtung: sd, kipp: zw(0.18, 0.42), r: zw(0.32, 0.46) * gross, h: zw(0.95, 1.45) * gross, warte, halt: 1.3 - warte * 0.5, ab: 0.45, leise: df || i % 3 !== 0, staub: i % 2 ? 1 : 0, krumen: 10 });
      if (i % 5 === 2) this._krallenhand(q.clone().addScaledVector(quer, -seite * zw(0.7, 1.0)), richtung + seite * 1.2, { g: 0.36 * gross, warte: warte + 0.03, halten: 0.8, leise: true });
      else if (i % 5 === 4) this._spitzeAus(q.clone().addScaledVector(quer, -seite * zw(0.7, 0.95)), { grab: 1, richtung: sd, kipp: zw(0.2, 0.45), dreh: richtung + Math.PI + zw(-0.5, 0.5), breite: 0.8 * gross, dicke: 0.4, h: 1.25 * gross, warte: warte + 0.02, halt: 1.2, ab: 0.45, leise: true, staub: 0, ohneRiss: true, krumen: 4, splitter: 2 });
      if (i % 2) { const q2 = q.clone().addScaledVector(quer, -seite * zw(0.4, 0.6)).addScaledVector(dir, 0.2); this._spitzeAus(q2, { richtung: dir.clone().addScaledVector(quer, -seite * 0.6).normalize(), kipp: zw(0.3, 0.55), r: zw(0.12, 0.2) * gross, h: zw(0.6, 1.0) * gross, warte: warte + 0.015, halt: 1.2, ab: 0.4, leise: true, staub: 0, ohneRiss: true, krumen: 4, splitter: 2 }); }
    }
    // dicke Spitze unter jedem Getroffenen, wenn die Linie bei ihm ankommt
    for (const z of ziele) {
      if (!z?.folgen) continue;
      const g0 = z.folgen(), d = Math.max(0, (g0.x - M.x) * dir.x + (g0.z - M.z) * dir.z);
      this._weltBei(spitzenZeit(d) + 0.02, () => {
        const g = z.folgen().clone(), p = this._erdBoden(g.clone().setY(g.y + 0.5)).addScaledVector(dir, -0.1);
        this._spitzeAus(p, { richtung: dir, kipp: 0.12, r: 0.36, h: 1.2 + (this.element.zauber?.q?.hoch ?? 1.2) * 0.4, an: S.hebt * 0.8, halt: S.halt, ab: 0.45, laut: 0.4 });
        this._steinTreffer(g.clone().setY(g.y - 0.3), v3(dir.x * 0.3, 1, dir.z * 0.3).normalize(), 1);
      });
    }
  },
  // Erdwall (E): Platten stellen sich im Bogen FELS.wall.abstand m vor m (Fuß des Helden) in Richtung richtung auf, laenge m breit,
  // hoehe m hoch, stehen dauer s und zerbröckeln. Gibt { weg } zurück (weg = true: bricht sofort zusammen). Abprallen: elementPrall
  erdwall(m, { richtung = 0, laenge = 5, hoehe = 2.2, dauer = 6 } = {}) {
    const W = FELS.wall, M = this._erdBoden(m), R = W.abstand, n = W.platten, schritt = laenge / R / n, h = { weg: false, u: 0 }, platten = [], fuesse = [];
    if (!this.datei('erdwall', { p: M })) { this.ton('grollen', { dauer: 0.4, gain: 0.2 }, M); this.ton('bersten', { gain: 0.55 }, M); this.ton('rumpeln', { dauer: 1.4, gain: 0.7 }, M); this.ton('geroell', { dauer: 1.0, gain: 0.3 }, M); } this.wackeln(6, M);
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * schritt, w = richtung + a, p = v3(M.x + Math.sin(w) * R, M.y, M.z + Math.cos(w) * R), warte = Math.abs(i - (n - 1) / 2) * 0.05;
      fuesse.push(p);
      platten.push(this._spitzeAus(p.clone().add(v3(zw(-0.12, 0.12), 0, zw(-0.12, 0.12))), { grab: i % 2 ? 2 : 0, leucht: 1.2, kuehl: 0.7, glut: 1.2, richtung: v3(Math.sin(w), 0, Math.cos(w)), kipp: zw(-0.12, 0.16), dreh: w + Math.PI + zw(-0.2, 0.2), breite: zw(0.9, 1.12), h: hoehe * zw(0.78, 1.02), dicke: zw(0.55, 0.7), an: W.an, halt: dauer - warte, ab: 0.7, warte, laut: 0.3, staub: 3, krumen: 22, splitter: 6, zitter: 0.04, stoss: 1.15 }));
      // Geröll und kleine Spitzen am Fuß, zwischen den Platten
      if (i < n - 1) { const w2 = w + schritt / 2, kreuz = i % 2 === 0, q = v3(M.x + Math.sin(w2) * (kreuz ? R + 0.5 : R - 0.35), M.y, M.z + Math.cos(w2) * (kreuz ? R + 0.5 : R - 0.35)); platten.push(this._spitzeAus(q, { ...(kreuz ? { grab: 1, dreh: w2 + Math.PI + zw(-0.3, 0.3), kipp: zw(-0.1, 0.25), breite: zw(1.1, 1.3), dicke: 0.6, h: hoehe * zw(1.15, 1.35), leucht: 1.2, kuehl: 0.7 } : { kipp: zw(0.25, 0.5), r: zw(0.2, 0.3), h: zw(0.5, 0.9) }), richtung: v3(Math.sin(w2), 0, Math.cos(w2)), an: 0.12, halt: dauer - warte - 0.1, ab: 0.6, warte: warte + 0.04, leise: true, staub: 0, krumen: 8, splitter: 2, ohneRiss: true })); }
    }
    const zerfall = () => {
      this.ton('geroell', { dauer: 1.0, gain: 0.35 }, M); this.ton('rumpeln', { dauer: 0.8, gain: 0.4 }, M);
      for (const p of fuesse) { this._splitterRegen(p.clone().setY(p.y + 1.2), 5, { v0: 0.5, v1: 2.5, g: 1.1, boden: p.y }); this._staubWolke(p, 2, { g: 0.8, boden: p.y }); }
    };
    this.lauf(e => {
      if (h.weg && !e.weg) {   // vorzeitig: alle Platten sinken jetzt
        e.weg = true; this._erdSenken(platten); zerfall(); h.u = 1; return false;
      }
      if (e.t >= dauer) { zerfall(); h.u = 1; return false; }
    }, true);
    return h;
  },
  // Steinhagel (Magier R, Fläche): dauer s lang fällt alle FELS.hagel.takt s ein Stein in den Kreis r m um m
  steinhagel(m, { r = 3, dauer = 2 } = {}) {
    const H = FELS.hagel, M = this._erdBoden(m), h = { weg: false, u: 0 };
    if (!this.datei('erde_strahl', { p: M })) this.ton('grollen', { dauer: dauer + 0.5, gain: 0.3 }, M);
    this.lauf(e => {
      if (e.t > dauer || h.weg) { h.u = 1; return false; }
      if (Math.floor(e.t / H.takt) === e.n) return; e.n = Math.floor(e.t / H.takt);
      const w = zuf() * 6.28, rr = Math.sqrt(zuf()) * r, x = M.x + Math.cos(w) * rr, z = M.z + Math.sin(w) * rr, zi = v3(x, this._bodenY(x, z, M.y + 2) + 0.05, z);
      const a = zi.clone().add(v3(zw(-1.5, 1.5), zw(7, 9), zw(-1.5, 1.5))), tempo = a.distanceTo(zi) / H.fall;
if (e.n % 6 === 3) {   // dazwischen stürzen Grabkreuze herab, bleiben schief stecken und sinken ein
        const lage = this._kippQ(v3(zw(-1, 1), 0, zw(-1, 1)), zw(0.12, 0.4), zuf() * 6.28);
        this._steinWurf(a, zi.clone().setY(zi.y - 0.35), tempo, (p, d, s) => { s.t = 0; s.leben = zw(1.6, 2.2); s.sinken = 0.5; s.kuehl = 0.6; this._aufschlag(p, 0.9, { dauer: 6 }); }, { kreuz: true, lage, g: zw(0.95, 1.25), drall: 0, leise: true, spur: 0.6, leucht: 1.6, bleiben: true });
        return;
      }
      this._steinWurf(a, zi, tempo, p => this._aufschlag(p, zw(0.45, 0.85), { leise: zuf() < 0.6, dauer: 6 }), { g: zw(0.13, 0.27), drall: 8, leise: true, spur: 0.6, leucht: 1.7, staub: 0.15 });
    }, true);
    return h;
  },
  // erschüttert: Krumen rieseln vom Körper, solange halten s (neu rufen, wenn der Zustand erneuert wird). Gibt { weg } zurück
  erschuettert({ folgen = null } = {}, halten = 6) {
    const E = this.element, h = { weg: false, u: 0 };
    if (!folgen) { h.u = 1; return h; }
    this.lauf((e, dt) => {
      if (h.weg || e.t > halten) { h.u = 1; return false; }
      if (dt <= 0) return;
      const c = folgen(), st = 1 - glatt((e.t - halten + 1) / 1), by = this._bodenY(c.x, c.z, c.y);
      for (let i = this.anzahl(e, 'kr', 6 * st, dt); i > 0; i--) this.erd.krumen.setzen({ p: v3(c.x + zw(-0.2, 0.2), c.y + zw(-0.55, 0.45), c.z + zw(-0.2, 0.2)), v: v3(zw(-0.1, 0.1), -0.2, zw(-0.1, 0.1)), leben: zw(0.4, 0.7), farbe: E.funken, breite: 0.009, schwer: 1.8, luft: 0.3, streck: 0.02, boden: by });
    }, true);
    return h;
  },
  // Ein Erschütterter fällt um (p = Bodenpunkt): Staub, Krumen, dumpfer Schlag
  hinfallen(p, { st = 1 } = {}) {
    const b = this._erdBoden(p);
    this._stoss(b, 1.0 * st + 0.3, { breit: 1.5, staub: 1, dauer: 0.8 });
    this._staubWolke(b, Math.round(2 * st), { g: 0.8 * st, boden: b.y });
    this._krumenRegen(b.clone().setY(b.y + 0.15), Math.round(12 * st), { v0: 1, v1: 3, unten: 0.2, boden: b.y });
    this.ton('fels', { gain: 0.16 * st }, b);
  },
};
