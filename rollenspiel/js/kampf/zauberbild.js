// Zauberbild: wie Zauber, Treffer und Ulti aussehen und klingen, in der Richtung „Schwarzes Feuer“ (Effekte-Paket 08.12.):
// Feuer wie brennendes Öl (fast schwarzer Leib, nur die heißesten Stellen glühen karmesin bis rotorange), viel Ruß,
// schwarzer Rauch, der nur von unten angeglüht wird, Funken in Karmesin. Bausteine: Volumen-Feuer (feuer.js), Funken,
// Ballen, Brandflecken mit Glutrissen, Blitze, Trümmer, Klingen-Schweif (teilchen.js), Töne selbst erzeugt (toene.js).
// Treffer, Schaden und Flug bleiben in waffen.js; hier nur Bild und Ton, je Bild weitergerechnet.
// Jede öffentliche Methode nimmt nur Lagen, Zahlen und folgen-Funktionen: so spielt der Mitspieler sie genauso ab.
// Einfrieren (Ulti): bei gefroren stehen Welt-Teilchen still, die Teilchen der Ulti (…H) und das Feuer laufen weiter.
import * as T from 'drei';
import { feuerKoerper, rauschTextur, UMGEBUNG } from './feuer.js?v=n0.13';
import { Funken, Ballen, Flecken, Blitze, Truemmer, Schweif, FUNKEN_DECK, zuf, zw } from './teilchen.js?v=n0.13';
import { KLANG, ZKLANG, kette as tonKette } from './toene.js?v=n0.13';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
export { UMGEBUNG, FUNKEN_DECK };

// Werte der Richtung „Schwarzes Feuer“ (regie-blatt.md des Effekte-Threads)
const STIL = {
  pal: 'schatten', palGlut: 'schattenGlut', rauch: '#050304',
  funken: [5.5, 0.55, 0.42], glut: [3.6, 0.2, 0.16], funkenB: 0.026,
  russ: [0.012, 0.01, 0.011], fleck: '#a3121f', welle: '#c21a2a', licht: '#d2361e',
};

// ---------- Töne: eigener Ausgang mit Hall, erst nach dem ersten Klick oder Tastendruck ----------
let ctx = null, ein = null;
function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); ein = tonKette(ctx).ein; } catch (e) { ctx = null; }
  return ctx;
}
const entsperren = () => { const a = audio(); if (a && a.state === 'suspended') a.resume().catch(() => {}); };
addEventListener('pointerdown', entsperren, { capture: true, passive: true });
addEventListener('keydown', entsperren, { capture: true, passive: true });

export class Zauberbild {
  constructor(szene, { kamera, effekte = null, leicht = false } = {}) {
    this.szene = szene; this.kam = kamera; this.effekte = effekte;
    this.uhr = 0;
    this.laufend = []; this.ereignisse = [];
    this.dunkel = 1;          // dämpft das Umgebungslicht (start.js rechnet es auf Himmel und Sonne)
    this.blitzHell = 0;       // Blitze hellen den Himmel kurz auf
    this.laut = 0.7;
    this.gefroren = false;    // Ulti: Welt steht still (Welt-Teilchen), Ulti-Teilchen laufen
    this.nachbild = null;     // Leuchten, Hitzeflimmern, Blitz, Farbsäume (start.js hängt es an, wenn es läuft)
    this.puls = null;         // Bildrand-Puls (nur eigene Kamera)
    this.ascheMitte = null;   // Asche schwebt um diesen Punkt (Held)
    rauschTextur();
    this.funken = new Funken(szene, 900);
    this.funkenH = new Funken(szene, 500);
    this.ballen = new Ballen(szene, 260);
    this.ballenH = new Ballen(szene, 160);
    this.flecken = new Flecken(szene, 12);
    this.blitze = new Blitze(szene, 6);
    this.blitze.U.kern.value.setRGB(7, 2.2, 1.6); this.blitze.U.huelle.value.set('#b3182a');
    this.truemmer = new Truemmer(szene, 60);
    // Feuer-Volumen in Pools je Art und Farbe (alle Shader werden beim Laden gebaut)
    const S = n => Math.max(16, Math.round(n * (leicht ? 0.6 : 1)));
    this.POOL = {};
    const pool = (name, art, n, o) => {
      this.POOL[name] = Array.from({ length: n }, () => { const k = feuerKoerper(art, { ...o, schritte: S(o.schritte ?? 40) }); k.frei = true; k.gruppe.position.set(0, -500, 0); szene.add(k.gruppe); return k; });
    };
    pool('kugel', 'ball', 5, { radius: 0.2, schweif: 1, tempo: 1.6, palette: STIL.pal, rauchFarbe: STIL.rauch });
    pool('marke', 'ball', 8, { radius: 0.12, schweif: 0, tempo: 2.2, palette: 'hoelle', rauch: 0 });
    pool('expl', 'explosion', 8, { radius: 1, schritte: 44, palette: STIL.pal, rauchFarbe: STIL.rauch });
    pool('gross', 'explosion', 1, { radius: 1, schritte: 48, palette: STIL.pal, rauchFarbe: '#030203' });
    pool('saeule', 'flamme', 1, { radius: 0.9, hoehe: 4, tempo: 1.5, palette: STIL.pal, rauchFarbe: '#030203', schritte: 48 });
    pool('flamme', 'flamme', 16, { radius: 0.25, hoehe: 0.7, tempo: 1.3, palette: STIL.palGlut, rauchFarbe: STIL.rauch });
    pool('brand', 'flamme', 6, { radius: 0.14, hoehe: 0.5, tempo: 1.6, palette: STIL.palGlut, rauchFarbe: STIL.rauch, schritte: 26 });
    pool('ring', 'ring', 2, { radius: 1, hoehe: 1, breite: 0.32, tempo: 1.4, schritte: 40, palette: STIL.palGlut, rauchFarbe: STIL.rauch });
    // Klingen-Schweif: schwarzer Rauch mit Karmesin-Kante (Schwert, Hammer)
    this.schweifR = new Schweif(szene, 'rauch', { leben: 0.3, farbe: '#b3182a' });
    // Effekt-Lichter (fester Satz, damit sich die Shader nicht neu bauen); je Licht ein Halter, damit sich zwei Effekte nicht stören
    this.lichter = Array.from({ length: 6 }, () => { const l = new T.PointLight('#d2361e', 0, 12, 1.6); l.userData.halter = null; szene.add(l); return l; });
    this.lichtNr = 0;
    // Für das Vorab-Bauen der Shader einmal alle Teilchen anlegen
    const tief = v3(0, -480, 0);
    for (const F of [this.funken, this.funkenH]) F.setzen({ p: tief, v: v3(), leben: 0.01 });
    for (const B of [this.ballen, this.ballenH]) B.setzen({ p: tief, leben: 0.01 });
    this.flecken.setzen({ p: tief, dauer: 0.01 });
    this.truemmer.setzen({ p: tief, leben: 0.01 });
    this.blitze.setzen(tief, v3(0, -479, 0), { leben: 0.01 });
    this.schweifR.proben = [{ t: 0, f: tief.clone(), s: v3(0, -479, 0) }, { t: 0, f: v3(0.1, -480, 0), s: v3(0.1, -479, 0) }]; this.schweifR.probe(0, tief, tief, false);
    if (kamera) this.blitze.schritt(0.001, kamera);
  }

  // Nach dem Vorab-Bauen (compileAsync): alles verstecken
  bereit() {
    for (const n in this.POOL) for (const k of this.POOL[n]) this.gib(k);
    this.schweifR.leeren();
    this.bild(0.02);
  }

  // ---------- Werkzeuge ----------
  nimm(name) {
    const k = this.POOL[name].find(x => x.frei) || this.POOL[name].reduce((a, b) => (a.seit < b.seit ? a : b));
    k.frei = false; k.seit = this.uhr; k.gruppe.visible = true;
    k.U.deck.value = 1; k.U.kraft.value = 1; k.U.alter.value = 0; k.U.saat.value = zuf() * 7; k.U.rauch.value = 1;
    k.gruppe.rotation.set(0, 0, 0); k.gruppe.scale.setScalar(1);
    return k;
  }
  gib(k) { k.frei = true; k.gruppe.visible = false; k.gruppe.position.set(0, -500, 0); }
  // lauf: je Bild fn(e, dt); welt = true friert mit der Welt ein (Ulti), sonst läuft es immer
  lauf(fn, welt = false) { const e = { t: 0, fn, welt }; this.laufend.push(e); return e; }
  bei(zeit, fn) { this.ereignisse.push({ zeit: this.uhr + zeit, fn }); }
  // Licht mit Halter: freies zuerst, sonst das älteste
  licht(farbe, weite) {
    const frei = this.lichter.find(l => !l.userData.halter) || this.lichter[(this.lichtNr++) % this.lichter.length];
    const h = {};
    frei.userData.halter = h; frei.color.set(farbe); frei.distance = weite; frei.intensity = 0;
    return {
      setzen: (p, i) => { if (frei.userData.halter !== h) return; if (p) frei.position.copy(p); frei.intensity = i; },
      aus: () => { if (frei.userData.halter !== h) return; frei.intensity = 0; frei.userData.halter = null; },
    };
  }
  // Nachts sind die Lichter schwächer (sonst brennt das Bild aus), am Tag tragen sie die Farbe
  nachtF() { return 0.5 + 0.5 * klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1); }
  blitzLicht(p, farbe, spitze, ab, weite = 10) {
    const L = this.licht(farbe, weite), s = spitze * this.nachtF();
    this.lauf(e => { const k = Math.exp(-e.t * ab) * (0.85 + 0.15 * Math.sin(e.t * 60)); L.setzen(p, s * k); if (k < 0.01) { L.aus(); return false; } });
  }
  hitze(i, p, r, st) { this.nachbild?.hitze(i, p, r, st); }
  // Ton mit Abstand zur Kamera (ferne Zauber des Mitspielers leiser)
  ton(name, o = {}, p = null) {
    const a = ctx; if (!a || a.state !== 'running' || this.laut <= 0) return;
    let g = this.laut * 0.8;
    if (p && this.kam) { const d = p.distanceTo(this.kam.position); g *= klemm(1.15 - d / 60, 0, 1); }
    if (g < 0.02) return;
    const f = KLANG[name] || ZKLANG[name]; if (!f) return;
    try { const z = a.createGain(); z.gain.value = g; z.connect(ein); f(a, z, a.currentTime + 0.01, 1, o); } catch (e) { /* ohne Ton weiter */ }
  }
  wackeln(n, p) {
    if (!this.effekte) return;
    const d = p && this.kam ? p.distanceTo(this.kam.position) : 0;
    const k = klemm(1.2 - d / 40, 0, 1);
    if (k > 0.05) this.effekte.wucht({ wackeln: n * k });
  }
  // Anzahl je Bild aus einer Rate (gleich viele Teilchen bei jeder Bildrate)
  anzahl(e, key, rate, dt) { e[key] = (e[key] || 0) + rate * dt; const n = Math.floor(e[key]); e[key] -= n; return n; }
  // Staubfarbe nach Tageszeit
  staubFarbe() { const u = klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1); return [0.06 + 0.28 * u, 0.055 + 0.26 * u, 0.05 + 0.23 * u]; }
  funkeFarbe(anteil = 0.35) { return zuf() < anteil ? STIL.glut : STIL.funken; }

  explosion(name, p, R, dauer, o = {}) {
    const k = this.nimm(name); k.gruppe.position.copy(p);
    k.U.rauch.value = o.rauch ?? 1; k.U.kraft.value = o.kraft ?? 1; k.U.tempo.value = o.tempo ?? 1;
    k.form({ radius: R * 0.28 });
    this.lauf(e => {
      const a = klemm(e.t / dauer, 0, 1);
      k.U.alter.value = a * (o.alterMax ?? 1);
      k.form({ radius: R * (0.28 + 0.85 * aus(e.t * (o.schnell ?? 6)) + (o.wachsen ?? 0.45) * a) });
      k.gruppe.position.y = p.y + (o.steigen ?? 0) * a * a;
      k.U.deck.value = 1 - glatt((a - 0.75) / 0.25);
      if (a >= 1) { this.gib(k); return false; }
    }, !!o.welt);
    return k;
  }
  funkenRegen(p, n, o = {}) {
    const F = o.h ? this.funkenH : this.funken;
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(o.unten ?? -0.2, 1), zw(-1, 1)).normalize();
      if (o.richtung) d.lerp(o.richtung, o.buendel ?? 0.5).normalize();
      F.setzen({ p: p.clone().addScaledVector(d, o.r0 ?? 0.1), v: d.multiplyScalar(zw(o.v0 ?? 3, o.v1 ?? 11)), leben: zw(o.l0 ?? 0.4, o.l1 ?? 1.3), farbe: o.farbe ?? this.funkeFarbe(o.glutAnteil),
        breite: zw(0.01, o.breite ?? STIL.funkenB), schwer: o.schwer ?? 0.6, luft: o.luft ?? 1.6, auftrieb: o.auftrieb ?? 0, boden: o.boden });
    }
  }
  rauchWolke(p, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(0, 1), zw(-1, 1)).normalize();
      this.ballen.setzen({ p: p.clone().addScaledVector(d, zw(0, o.r ?? 0.6)), v: d.multiplyScalar(zw(0.2, o.v ?? 1.4)).add(v3(0, o.hoch ?? 0.6, 0)), leben: zw(o.l0 ?? 2, o.l1 ?? 4),
        groesse: [zw(0.25, 0.5) * (o.g ?? 1), zw(1.0, 1.8) * (o.g ?? 1)], deck: o.deck ?? 0.75, farbe: o.farbe ?? STIL.russ, glut: o.glut ?? 0.12, glutAb: o.glutAb ?? 1.2, auftrieb: o.auftrieb ?? 0.5, luft: 1.4,
        warte: zw(0, o.warte ?? 0.2), boden: o.boden });
    }
  }
  // Staubring: Ballen laufen am Boden nach außen (p = Bodenpunkt)
  staubRing(p, n, v, o = {}) {
    for (let i = 0; i < n; i++) {
      const w = (i / n) * Math.PI * 2 + zw(-0.15, 0.15), d = v3(Math.cos(w), 0, Math.sin(w));
      this.ballen.setzen({ p: v3(p.x, p.y + 0.15, p.z).addScaledVector(d, o.r0 ?? 0.3), v: d.multiplyScalar(v * zw(0.75, 1.2)).add(v3(0, zw(0.2, 0.9), 0)), leben: zw(1.2, 2.2),
        groesse: [0.25, zw(0.9, 1.5) * (o.g ?? 1)], deck: o.deck ?? 0.55, farbe: o.farbe ?? this.staubFarbe(), auftrieb: 0.15, luft: o.luft ?? 3.2, warte: o.warte ?? 0, boden: p.y });
    }
  }
  // Kleine Flammen am Boden, die eine Weile brennen und ausgehen
  bodenFlammen(p, n, r0, r1, dauer = 4.5) {
    for (let i = 0; i < n; i++) {
      const w = zuf() * 6.28, rr = zw(r0, r1), q = p.clone().add(v3(Math.cos(w) * rr, 0, Math.sin(w) * rr));
      const H = zw(0.6, 1.1), Wb = zw(0.2, 0.32), d = dauer * zw(0.8, 1.2);
      this.bei(zw(0.1, 0.6), () => {
        const f = this.nimm('flamme'); f.gruppe.position.copy(q);
        this.lauf(e => { const st = glatt(e.t / 0.35) * (1 - glatt((e.t - d + 1.2) / 1.2)); f.form({ radius: Wb * (0.5 + 0.5 * st), hoehe: H * st + 0.02 }); f.U.kraft.value = 0.8 + 0.5 * st; if (e.t > d) { this.gib(f); return false; } });
      });
    }
  }
  // Brennen am Gegner: eine Flamme hängt an der Brust, Rauchfäden steigen, Glut springt ab
  brennen({ folgen = null } = {}, dauer = 3.5) {
    if (!folgen) return;
    const f = this.nimm('brand'), q = v3();
    this.lauf((e, dt) => {
      q.copy(folgen());
      const st = glatt(e.t / 0.25) * (1 - glatt((e.t - dauer + 0.8) / 0.8));
      f.gruppe.position.set(q.x, q.y - 0.2, q.z); f.form({ radius: 0.14 + 0.03 * Math.sin(e.t * 5), hoehe: (0.45 + 0.15 * Math.sin(e.t * 3.1)) * st + 0.01 }); f.U.kraft.value = 1.3 + 0.5 * st;
      if (dt > 0 && zuf() < 0.25 * st) this.ballen.setzen({ p: q.clone().add(v3(0, 0.3, 0)), v: v3(zw(-0.1, 0.1), zw(0.5, 1.0), zw(-0.1, 0.1)), leben: zw(1.2, 2.2), groesse: [0.06, 0.4], deck: 0.7, farbe: STIL.russ, glut: 0.1, glutAb: 3, auftrieb: 0.5, luft: 1.2 });
      if (dt > 0 && zuf() < 0.2 * st) this.funken.setzen({ p: q.clone(), v: v3(zw(-0.4, 0.4), zw(0.6, 1.6), zw(-0.4, 0.4)), leben: zw(0.5, 1.1), farbe: STIL.funken, breite: 0.012, schwer: -0.05, luft: 1 });
      if (e.t > dauer) { this.gib(f); return false; }
    }, true);
  }

  // ---------- Treffer (Nahkampf und Zauber am Ziel) ----------
  // Tintenstoß aus schwarzem Rauch, Glutfunken in Schlagrichtung, kurzes Licht. staerke ~0,5 … 1,5
  treffer(p, richtung = v3(0, 0, 1), staerke = 1) {
    const st = klemm(staerke, 0.3, 1.8), r = richtung.clone().normalize();
    this.blitzLicht(p, STIL.licht, 5 * st, 12, 3.5);
    for (let i = 0; i < 14 * st; i++) {
      const d = r.clone().add(v3(zw(-0.8, 0.8), zw(-0.6, 0.8), zw(-0.8, 0.8))).normalize();
      this.ballen.setzen({ p: p.clone(), v: d.multiplyScalar(zw(1.5, 5)), leben: zw(0.6, 1.4), groesse: [0.08, zw(0.25, 0.5)], deck: 0.85, farbe: STIL.russ, glut: 0.12, glutAb: 3, luft: 3.5, auftrieb: 0.4, ein: 0.02 });
    }
    this.funkenRegen(p, Math.round(30 * st), { richtung: r, buendel: 0.4, v0: 2, v1: 8, l0: 0.3, l1: 1.0, breite: 0.035, schwer: 0.5 });
  }
  // Wuchtschlag am Boden (Hammer geladen): Glutring läuft flach nach außen, Brandfleck, Staubring, Funken, kurzer Stoß im Bild
  bodenStoss(p, { radius = 2.5 } = {}) {
    const m = p.clone(), R = radius, D = 0.35;
    this.blitzLicht(m.clone().add(v3(0, 0.8, 0)), '#d2361e', 40, 5, 9);
    this.nachbild?.stoss(0.5);
    this.flecken.setzen({ p: m, ring: 1, innen: 0.82, radius: t => 0.3 + R * aus(t / D), dauer: D + 0.4, glut: 2.2, glutDauer: 0.35, deck: 0.7, farbe: STIL.welle, wachsen: 0.01 });
    this.flecken.setzen({ p: m, radius: 0.5 + R * 0.4, dauer: 9, glut: 1.4, glutDauer: 1.5, farbe: STIL.fleck });
    this.staubRing(m, 18, 4 + R * 1.2, { g: 0.7, r0: 0.3 });
    this.funkenRegen(m.clone().add(v3(0, 0.15, 0)), 70, { unten: 0, v0: 3, v1: 9, l1: 1.0, schwer: 0.6, boden: m.y, breite: 0.028 });
    this.rauchWolke(m, 4, { r: 0.5, v: 0.8, hoch: 0.5, g: 0.7, boden: m.y });
    this.ton('druck', {}, m); this.ton('rumpeln', { dauer: 0.8, gain: 0.5 }, m);
  }
  // Bildrand: dunkler Karmesin-Puls (nur die eigene Kamera; nicht gespiegelt)
  pulsen(st) { if (this.puls) this.puls.st.value = Math.max(this.puls.st.value, 0.8 * st); }

  // ---------- Klingen-Schweif (gleiche Schnittstelle wie effekte.schweif: an, farbe, lage, bild) ----------
  schweif() {
    const S = this.schweifR, zb = this;
    const sw = {
      an: false, w: null, s: null,
      farbe(c) { S.U.farbe.value.set(c); },
      lage(w, s) { this.w = w; this.s = s; },
      bild(dt) {
        const ok = this.an && this.w && this.s;
        S.probe(zb.uhr, ok ? this.w : v3(), ok ? this.s : v3(), ok && dt > 0);
        this.w = this.s = null;
      },
    };
    return sw;
  }

  // ---------- Zauber-Teile ----------
  // Feuer in der Hand: formt sich (wachsen s bis radius), folgt der Hand, bis weg gesetzt wird oder dauer um ist.
  // art: 'feuer' | 'irr' (Kette) | 'ulti'; saugen: Hitze wird angesaugt (Feuerball laden)
  handFeuer(p, { folgen = null, art = 'feuer', radius = 0.19, wachsen = 0.27, dauer = 60, saugen = false } = {}) {
    const feuer = art === 'feuer';
    const k = this.nimm(feuer ? 'kugel' : 'marke'); k.U.tempo.value = saugen ? 2.2 : 1.6; k.form({ radius: 0.01, schweif: 0 });
    if (!feuer) k.U.kraft.value = 1.4;
    const h = { weg: false, u: 0 }, q = p.clone();
    const L = this.licht(STIL.licht, saugen ? 9 : 6);
    let ende = -1;
    if (saugen) this.ton('laden', { dauer: wachsen, gain: 0.28 }, q);
    if (feuer) this.ton('feuer', { dauer: Math.min(dauer, 2), gain: 0.05, knister: 0.05 }, q);
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen());
      if (ende < 0 && (h.weg || e.t > dauer)) ende = e.t;
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.08, 0, 1);
      const u = klemm(e.t / wachsen, 0, 1);
      const r = (0.02 + radius * (saugen ? glatt(u) : aus(u))) * zu * (1 + (saugen && u >= 1 ? 0.06 * Math.sin(e.t * 30) : 0.04 * Math.sin(e.t * 17)));
      k.gruppe.position.copy(q); k.form({ radius: Math.max(0.001, r), schweif: feuer ? 0.05 : 0 });
      L.setzen(q, (saugen ? 3 + 14 * u : feuer ? 4 * u : 3 * u) * zu * this.nachtF());
      if (saugen) this.hitze(0, q, r * 2.6, 0.6 * u * zu);
      if (ende < 0) {
        if (saugen && u < 1) for (let i = this.anzahl(e, 'f', 120, dt); i > 0; i--) {
          const d = v3(zw(-1, 1), zw(-0.6, 1), zw(-1, 1)).normalize();
          this.funken.setzen({ p: q.clone().addScaledVector(d, zw(0.8, 1.3)), v: d.multiplyScalar(-zw(1, 2)), ziel: q.clone(), sog: 22, leben: 0.6, farbe: STIL.funken, breite: 0.014, schwer: 0, luft: 0.5 });
        } else if (feuer) for (let i = this.anzahl(e, 'f', 30, dt); i > 0; i--) {
          this.funken.setzen({ p: q.clone().add(v3(zw(-0.15, 0.15), zw(-0.1, 0.1), zw(-0.15, 0.15))), v: v3(zw(-0.3, 0.3), zw(0.5, 1.5), zw(-0.3, 0.3)), leben: 0.4, farbe: this.funkeFarbe(0.5), breite: 0.012, schwer: -0.1 });
        } else for (let i = this.anzahl(e, 'f', art === 'ulti' ? 36 : 20, dt); i > 0; i--) {
          this.funken.setzen({ p: q.clone().add(v3(zw(-0.4, 0.4), zw(-0.2, 0.5), zw(-0.4, 0.4))), v: v3(), ziel: q.clone(), sog: 14, leben: 0.5, farbe: this.funkeFarbe(0.5), breite: 0.01, schwer: 0, luft: 0.5 });
        }
        if ((saugen || feuer) && u > 0.2) for (let i = this.anzahl(e, 'r', saugen ? 30 : 8, dt); i > 0; i--) {
          this.ballen.setzen({ p: q.clone().add(v3(zw(-0.1, 0.1), 0.1, zw(-0.1, 0.1))), v: v3(0, zw(0.4, 0.9), 0), leben: zw(0.8, 1.4), groesse: [r * 0.6, r * 1.6], deck: 0.6, farbe: STIL.russ, glut: 0.4, glutAb: 2, auftrieb: 0.4, luft: 1 });
        }
      }
      if (zu <= 0) { this.gib(k); L.aus(); this.hitze(0, q, 0, 0); h.u = 1; return false; }
    });
    return h;
  }

  // Fliegende Kugel aus schwarzem Feuer: folgt der Spiel-Kugel, Schweif wächst, Funken und Ruß bleiben zurück
  geschoss(p, { folgen = null, radius = 0.2, gross = false } = {}) {
    const k = this.nimm('kugel'); k.U.tempo.value = gross ? 2.2 : 1.6;
    const h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), dir = v3(0, 0, 1), blick = v3();
    const L = this.licht('#c42030', gross ? 9 : 7);
    this.ton('wusch', { schwer: gross ? 0.85 : 0.25, dauer: gross ? 0.32 : 0.2 }, q);
    this.ton('feuer', { dauer: gross ? 0.6 : 0.35, gain: gross ? 0.08 : 0.06, knister: 0.05 }, q);
    this.lauf((e, dt) => {
      if (h.weg || e.t > 6) { this.gib(k); L.aus(); if (gross) this.hitze(0, q, 0, 0); h.u = 1; return false; }
      alt.copy(q); if (folgen) q.copy(folgen());
      const d = blick.subVectors(q, alt); if (d.lengthSq() > 1e-6) dir.copy(d).normalize();
      k.gruppe.position.copy(q); k.gruppe.lookAt(blick.copy(q).add(dir));
      k.form({ radius, schweif: gross ? Math.min(2.4, 0.4 + e.t * 12) : Math.min(1.3, 0.3 + e.t * 10) });
      L.setzen(q, (gross ? 16 : 8) * this.nachtF());
      if (gross) this.hitze(0, q, 0.9, 0.8);
      for (let i = this.anzahl(e, 'f', gross ? 200 : 120, dt); i > 0; i--) {
        const s = gross ? 0.3 : 0.1;
        this.funken.setzen({ p: q.clone().add(v3(zw(-s, s), zw(-s, s), zw(-s, s))), v: v3(zw(-1.5, 1.5), zw(0, 2), zw(-1.5, 1.5)), leben: zw(0.4, gross ? 0.9 : 0.7), farbe: this.funkeFarbe(0.4), breite: 0.016, schwer: 0.3, luft: 2.5 });
      }
      for (let i = this.anzahl(e, 'r', gross ? 40 : 14, dt); i > 0; i--) this.ballen.setzen({ p: q.clone(), v: v3(zw(-0.3, 0.3), zw(0.2, 0.6), zw(-0.3, 0.3)), leben: zw(0.9, 1.6), groesse: gross ? [0.25, 0.7] : [0.1, 0.35], deck: 0.65, farbe: STIL.russ, glut: 0.15, glutAb: 3, auftrieb: 0.3, luft: 1.2 });
    });
    return h;
  }

  // Einschlag der Feuerkugel (klein) oder des Feuerballs (gross). boden: Bodenpunkt darunter (oder null),
  // brand: so viele Sekunden brennt der Boden nach (Feuerball)
  einschlag(p, r, { gross = false, radius = 1.8, boden = null, brand = 0 } = {}) {
    const by = boden ? boden.y : -1e9;
    if (!gross) {
      const s = klemm(radius / 1.8, 0.7, 1.4) * 1.2;   // im Spiel steht die Kamera weiter weg als in der Ansicht
      this.explosion('expl', p.clone().addScaledVector(r, -0.15), 0.62 * s, 1.5, { rauch: 1.5, schnell: 9, steigen: 0.6 });
      this.blitzLicht(p.clone().addScaledVector(r, -0.4), STIL.licht, 60, 4.5, 10);
      this.funkenRegen(p, 50, { richtung: r.clone().negate().setY(0.3), buendel: 0.35, v0: 3, v1: 10, boden: by, breite: 0.03 });
      this.rauchWolke(p, 6, { r: 0.4, v: 0.6, hoch: 0.6, g: 0.8, deck: 0.75, glut: 0.15, warte: 0.5, boden: by });
      if (boden && p.y - boden.y < 1.2) this.flecken.setzen({ p: boden, radius: 0.9 * s, dauer: 8, glut: 1.4, glutDauer: 2, farbe: STIL.fleck });
      this.ton('treffer', { wucht: 0.55 }, p); this.ton('puff', { gain: 0.3 }, p); this.ton('knistern', { n: 8, dauer: 0.7, gain: 0.12 }, p);
      return;
    }
    const s = klemm(radius / 5, 0.7, 1.35);
    const amBoden = boden && p.y - boden.y < 2.5;
    const b = amBoden ? v3(p.x, boden.y, p.z) : p.clone().setY(p.y - 0.55 * s);
    this.explosion('expl', b.clone().add(v3(0, 0.55 * s, 0)), 1.6 * s, 2.3, { rauch: 1.5, schnell: 7, wachsen: 0.5, steigen: 1.2 });
    this.bei(0.25, () => this.explosion('expl', b.clone().add(v3(0, 1.1 * s, 0)), 1.2 * s, 3.2, { rauch: 1.5, kraft: 0.6, schnell: 4, wachsen: 0.8, steigen: 3.0 }));
    this.hitze(1, b.clone().setY(b.y + 1.2), 2.2, 1);
    this.lauf(e => { this.hitze(1, b.clone().setY(b.y + 1.2 + e.t * 0.5), 2.2, Math.max(0, 1 - e.t / 3)); if (e.t > 3) { this.hitze(1, b, 0, 0); return false; } });
    for (let i = 0; i < 22; i++) this.ballen.setzen({ p: b.clone().add(v3(zw(-0.6, 0.6) * s, zw(0.6, 1.6) * s, zw(-0.6, 0.6) * s)), v: v3(zw(-0.4, 0.4), zw(1.4, 2.8), zw(-0.4, 0.4)), leben: zw(3, 5),
      groesse: [zw(0.5, 0.8) * s, zw(1.5, 2.4) * s], deck: 0.75, farbe: [0.01, 0.008, 0.009], glut: 0.15, glutAb: 1.5, auftrieb: 0.3, luft: 0.6, warte: zw(0.4, 1.6), ein: 0.4, boden: by });
    this.blitzLicht(b.clone().add(v3(0, 1, 0)), STIL.licht, 140, 2.6, 18);
    this.nachbild?.stoss(0.6);
    this.funkenRegen(b.clone().add(v3(0, 0.3, 0)), 180, { v0: 4, v1: 15, l1: 1.8, schwer: 0.55, unten: 0.05, boden: by, breite: 0.032 });
    if (amBoden) {
      this.staubRing(b, 26, 9 * s, { g: 1.1 * s, r0: 0.6 });
      this.flecken.setzen({ p: b, radius: 3.1 * s, dauer: 14, glut: 1.6, glutDauer: 5, farbe: STIL.fleck });
      this.bodenFlammen(b, 5, 0.4 * s, 2.2 * s, Math.max(1.5, brand + 1));
      const dauer = Math.max(1.5, brand + 1), L = this.licht('#c42030', 7);
      this.lauf(e => { L.setzen(b.clone().add(v3(0, 0.6, 0)), 6 * this.nachtF() * (1 - glatt((e.t - dauer + 1.5) / 1.5)) * (0.8 + 0.2 * Math.sin(e.t * 17) * Math.sin(e.t * 7.3))); if (e.t > dauer) { L.aus(); return false; } });
    }
    this.ton('treffer', { wucht: 1.4 }, b); this.ton('druck', {}, b); this.ton('rumpeln', { dauer: 1.5, gain: 0.8 }, b); this.ton('feuer', { dauer: 4.5, gain: 0.07, knister: 0.08 }, b);
  }

  // Kette (Q): Blitz aus schwarzem Feuer springt Punkt für Punkt (punkte[0] = Hand), an jedem Ziel ein Einschlag,
  // danach kreist eine Glut um das Ziel (ziele[i].folgen liefert seine Brust)
  kette(punkte, { ziele = [] } = {}) {
    const h = { weg: false, u: 0 }; let offen = 0;
    for (let i = 1; i < punkte.length; i++) {
      this.bei((i - 1) * 0.07, () => {
        const a = punkte[i - 1].clone(), b = punkte[i].clone().add(v3(zw(-0.05, 0.05), zw(0, 0.2), 0));
        this.blitze.setzen(a, b, { leben: 0.5, breite: i === 1 ? 1.2 : 1, wild: 0.16 });
        this.blitzLicht(b, '#e04a2a', 60, 7, 10); this.blitzLicht(a.clone().lerp(b, 0.5), '#d2361e', 10, 14, 9);
        this.lauf(e => { this.blitzHell = Math.max(this.blitzHell, 0.6 * Math.exp(-e.t * 18)); if (e.t > 0.25) return false; });
        this.ton('blitz', { saat: i, pan: 0 }, b);
        this.funkenRegen(b, 28, { v0: 2, v1: 8, schwer: 0.4, l1: 0.8 });
        this.explosion('expl', b, 0.42, 0.9, { rauch: 1.4, schnell: 12, wachsen: 0.3 });
        const z = ziele[i - 1]; if (!z) return;
        offen++;
        const w = this.nimm('marke'); w.form({ radius: 0.07, schweif: 0 }); w.U.kraft.value = 1.5;
        const L = this.licht('#c42030', 4), mitte = b.clone();
        this.lauf((e, dt) => {
          if (z.folgen) mitte.copy(z.folgen());
          const ph = e.t * 4.5 + i;
          const p = mitte.clone().add(v3(Math.cos(ph) * 0.45, 0.15 + Math.sin(e.t * 3) * 0.2, Math.sin(ph) * 0.45));
          const st = (1 - glatt((e.t - 1.2) / 0.4)) * glatt(e.t / 0.15);
          w.gruppe.position.copy(p); w.form({ radius: 0.075 * st + 0.001, schweif: 0 }); L.setzen(p, 2.5 * st * this.nachtF());
          for (let n = this.anzahl(e, 'f', 20, dt); n > 0; n--) this.funken.setzen({ p, v: v3(zw(-0.3, 0.3), zw(0.2, 0.8), zw(-0.3, 0.3)), leben: 0.5, farbe: this.funkeFarbe(0.5), breite: 0.01, schwer: -0.05 });
          for (let n = this.anzahl(e, 'r', 6, dt); n > 0; n--) this.ballen.setzen({ p: p.clone(), v: v3(0, zw(0.3, 0.6), 0), leben: 0.9, groesse: [0.05, 0.22], deck: 0.6, farbe: STIL.russ, glut: 0.3, glutAb: 3, auftrieb: 0.3, luft: 1 });
          if (e.t > 1.6 || h.weg) { this.gib(w); L.aus(); if (--offen <= 0) h.u = 1; return false; }
        });
      });
    }
    if (!ziele.length) this.bei(0.5, () => { h.u = 1; });
    return h;
  }

  // Glutring (E): Wand aus schwarzem Feuer läuft als Ring bis radius m nach außen, Brandring mit Glutrissen,
  // Staub vor der Front, schwarzer Rauch steigt auf
  glutring(mitte, { radius = 6 } = {}) {
    const RMAX = radius, DAUER = 0.55, AUSKLANG = 1.1, m = mitte.clone();
    const ring = this.nimm('ring'); ring.gruppe.position.copy(m);
    this.blitzLicht(m.clone().add(v3(0, 3, 0)), STIL.licht, 30, 3.5, 12);
    this.nachbild?.stoss(0.5);
    const L = this.licht('#c42030', 14);
    this.funkenRegen(m.clone().add(v3(0, 0.5, 0)), 140, { richtung: v3(0, 0.12, 0), buendel: 0.0, unten: 0.0, v0: 6, v1: 16, l1: 1.0, schwer: 0.35, luft: 1.2, boden: m.y });
    this.flecken.setzen({ p: m, ring: 1, innen: 0.86, radius: t => 0.4 + RMAX * aus(t / DAUER) * 1.04, dauer: 9, glut: 1.8, glutDauer: 3, wachsen: 0.01, farbe: STIL.welle });
    this.lauf((e, dt) => {
      const u = klemm(e.t / DAUER, 0, 1), R = 0.35 + (RMAX - 0.35) * aus(u);
      const abkl = klemm((e.t - DAUER * 0.75) / AUSKLANG, 0, 1);
      ring.form({ radius: R, hoehe: (0.7 + 1.3 * aus(u * 1.4)) * (1 - abkl * 0.7), breite: 0.28 + 0.2 * u });
      ring.U.kraft.value = 1.8 * (1 - glatt(abkl)); ring.U.rauch.value = 0.3 + abkl * 0.8; ring.U.deck.value = 1 - glatt((abkl - 0.6) / 0.4);
      L.setzen(m.clone().add(v3(0, 3.2, 0)), 24 * (1 - glatt(abkl)) * this.nachtF());   // über dem Kopf, sonst überstrahlt der Held
      if (u < 1) for (let n = this.anzahl(e, 's', 54, dt); n > 0; n--) {
        const w = zuf() * Math.PI * 2, d = v3(Math.cos(w), 0, Math.sin(w));
        this.ballen.setzen({ p: m.clone().addScaledVector(d, R + 0.3).setY(m.y + 0.2), v: d.multiplyScalar(zw(2, 5)).add(v3(0, 0.6, 0)), leben: zw(1, 1.8), groesse: [0.3, 1.1], deck: 0.45, farbe: this.staubFarbe(), auftrieb: 0.2, luft: 3, boden: m.y });
      }
      if (e.t > DAUER + AUSKLANG) { this.gib(ring); L.aus(); return false; }
    });
    this.bei(DAUER * 0.8, () => {
      for (let i = 0; i < 26; i++) {
        const w = (i / 26) * Math.PI * 2, d = v3(Math.cos(w), 0, Math.sin(w));
        this.ballen.setzen({ p: m.clone().addScaledVector(d, RMAX * zw(0.9, 1.02)).setY(m.y + 0.5), v: v3(0, zw(0.6, 1.4), 0).addScaledVector(d, 0.4), leben: zw(2.2, 3.5), groesse: [0.4, zw(1.2, 1.8)],
          deck: 0.7, farbe: STIL.russ, glut: 0.4, auftrieb: 0.5, warte: zw(0, 0.4), boden: m.y });
      }
    });
    this.ton('druck', {}, m); this.ton('wusch', { schwer: 0.95, dauer: 0.5 }, m); this.ton('feuer', { dauer: 1.6, gain: 0.1, knister: 0.06 }, m);
  }

  // ---------- Ulti „Schwarzes Feuer“ ----------
  // held.folgen: Fußpunkt des Helden; mitte: Bodenpunkt am Fadenkreuz; ziele: [{ folgen (Brust) }] im Wirkkreis.
  // Zeiten (s ab Start): frost = Welt friert ein (Riss im Clip), kerbe/kerbeAb = Kerben je Ziel, los = Entladung (Ruck),
  // welle = Tempo der Druckwelle (m/s). Auftakt am Helden, Kranz aus schwarzen Flammen, dann bricht es bei mitte los.
  ulti(mitte, { held = null, ziele = [], r = 10, frost = 0.47, kerbe = 1.0, kerbeAb = 0.24, los = 2.93, welle = 26 } = {}) {
    const M = mitte.clone(), fuss = () => (held?.folgen ? held.folgen() : M);
    const Z = { aura: [], marken: [], entladen: false, h: { weg: false, u: 0 } };
    const F0 = fuss().clone();
    // Auftakt: Glutstoß an den Füßen, Staub und Funken fliegen los (und bleiben gleich mitten in der Luft hängen)
    this.ton('oeffnen', {}, F0);
    this.blitzLicht(F0.clone().add(v3(0, 1.25, 0)), STIL.licht, 10, 4, 6);
    this.funkenRegen(F0.clone().add(v3(0, 0.3, 0)), 60, { v0: 2, v1: 7, l0: 1.5, l1: 3, unten: 0.1, schwer: 0.4, luft: 1.2, boden: F0.y });
    this.staubRing(F0, 22, 5, { g: 0.8, r0: 0.3 });
    this.flecken.setzen({ p: F0, ring: 1, innen: 0.8, radius: tt => 0.4 + 2.6 * aus(tt / 0.5), dauer: 0.9, glut: 3, glutDauer: 0.6, deck: 0.5, farbe: STIL.fleck, wachsen: 0.01 });
    const glutL = this.licht('#c21a2a', 5), kanteL = this.licht('#a9bdd4', 7);
    this.bei(frost, () => {
      this.ton('stille'); this.ton('pochen'); this.ton('feuer', { dauer: 2.2, gain: 0.05 }); this.ton('laden', { dauer: los - frost, gain: 0.22 });
      // Boden unter dem Helden reißt glühend auf, schwarze Flammen steigen im Kreis um ihn auf
      this.flecken.setzen({ p: fuss().clone(), radius: 1.6, dauer: los - frost + 2.5, glut: 2.2, glutDauer: los - frost + 1, farbe: STIL.fleck, wachsen: 0.5 });
      for (let i = 0; i < 6; i++) this.bei(0.06 * i, () => Z.aura.push({ f: this.nimm('flamme'), w: i / 6 * Math.PI * 2 + 0.3, i, t0: this.uhr, r: 0.62 }));
    });
    // Kerben: je Ziel eine glühende Kerbe an der Brust (zum Helden hin)
    ziele.forEach((z, i) => this.bei(kerbe + i * kerbeAb, () => {
      if (Z.entladen || !z.folgen) return;
      const m = this.nimm('marke'), bp = z.folgen().clone(), f = fuss();
      const zuMir = v3(f.x - bp.x, 0, f.z - bp.z).normalize();
      m.gruppe.position.copy(bp).addScaledVector(zuMir, 0.16); m.form({ radius: 0.05, schweif: 0 }); m.U.kraft.value = 1.6;
      Z.marken.push({ m, z, t0: this.uhr, i });
      this.ton('schnitt', { hoch: 0.55 }, bp); this.ton('pochen', {}, bp);
      this.funkenRegen(bp, 14, { h: true, v0: 0.6, v1: 2, l0: 0.5, l1: 1, schwer: 0, luft: 2, breite: 0.012 });
    }));
    this.bei(los, () => {
      Z.entladen = true;
      for (const a of Z.aura) a.aus = this.uhr;
      this.ton('treffer', { wucht: 1.6 }, M); this.ton('druck', {}, M); this.ton('aufriss', {}, M); this.ton('rumpeln', { dauer: 2.2, gain: 0.9 }, M);
      this.nachbild?.blitz(1); this.nachbild?.stoss(1);
      this.wackeln(22, M);
      this.blitzLicht(M.clone().add(v3(0, 1.4, 0)), '#e04a2a', 90, 4, 20);
      // Druckwelle läuft von der Mitte über den Boden, jede Kerbe explodiert, wenn sie ankommt
      const R = r * 1.3, dauer = R / welle;
      this.flecken.setzen({ p: M, ring: 1, innen: 0.9, radius: tt => 0.8 + R * aus(tt / dauer), dauer: dauer + 0.35, glut: 2.4, glutDauer: 0.45, deck: 0.7, farbe: STIL.welle, wachsen: 0.01 });
      this.staubRing(M, 40, R * 0.9, { g: 1.3, r0: 1 });
      for (const mk of Z.marken) {
        const bp = mk.z.folgen().clone();
        this.bei(Math.hypot(bp.x - M.x, bp.z - M.z) / welle + mk.i * 0.05, () => {
          this.gib(mk.m);
          this.explosion('expl', bp.clone().add(v3(0, 0.1, 0)), 1.1, 1.6, { rauch: 2.0, schnell: 10, wachsen: 0.45, steigen: 0.8, kraft: 0.95 });
          this.blitzLicht(bp, STIL.licht, 40, 3.6, 8);
          const weg = v3(bp.x - M.x, 0, bp.z - M.z); if (weg.lengthSq() < 1e-4) weg.set(0, 0, 1); weg.normalize().setY(0.35).normalize();
          this.funkenRegen(bp, 50, { richtung: weg, buendel: 0.35, v0: 4, v1: 12, l1: 1.5, schwer: 0.55, breite: 0.03 });
          this.rauchWolke(bp, 5, { r: 0.35, v: 1.4, hoch: 1.1, l0: 1.8, l1: 3.2 });
          this.brennen(mk.z, 4);
          this.ton('treffer', { wucht: 1.1 }, bp);
        });
      }
      // Säule aus schwarzem Feuer in der Mitte, darüber Rauch, am Boden Brandfleck und Flammen
      this.bei(0.22, () => {
        this.explosion('gross', M.clone().add(v3(0, 1.2, 0)), 2.6, 3.2, { rauch: 1.6, kraft: 1.15, schnell: 7, wachsen: 0.6, steigen: 2.6 });
        const s = this.nimm('saeule'); s.gruppe.position.copy(M); s.U.kraft.value = 1.6;
        this.lauf(e => { const st = aus(e.t / 0.3) * (1 - glatt((e.t - 1.6) / 1.4)); s.form({ radius: 0.5 + 0.7 * st, hoehe: 0.2 + 5.2 * st }); this.hitze(1, M.clone().setY(M.y + 2), 2.6, st); if (e.t > 3) { this.gib(s); this.hitze(1, M, 0, 0); return false; } });
        this.funkenRegen(M.clone().setY(M.y + 0.5), 200, { v0: 5, v1: 18, l1: 2.2, schwer: 0.5, luft: 1.2, unten: 0.2, breite: 0.035, auftrieb: 1.5, boden: M.y });
        this.rauchWolke(M.clone().setY(M.y + 2.5), 16, { r: 1.4, v: 2.5, hoch: 2.2, l0: 3.5, l1: 6, g: 1.8, deck: 0.8, warte: 0.5, boden: M.y });
        this.flecken.setzen({ p: M, radius: 4.2, dauer: 14, glut: 1.8, glutDauer: 5, farbe: STIL.fleck, wachsen: 0.25 });
        this.bodenFlammen(M, 5, 1.2, 3.6);
      });
    });
    // je Bild: Flammen-Kranz, Glut-Spirale am Helden, Lichter, Hitzeflimmern, Kerben pulsieren
    this.lauf(e => {
      const t = e.t, f = fuss();
      const lk = !Z.entladen ? glatt((t - frost) / 0.3) : 1 - glatt((t - los) / 0.5);
      glutL.setzen(v3(f.x, f.y + 0.06, f.z), 2.6 * lk * (0.85 + 0.15 * Math.sin(this.uhr * 23)));
      if (this.kam) { const hinter = v3(f.x - this.kam.position.x, 0, f.z - this.kam.position.z).normalize(); kanteL.setzen(v3(f.x + hinter.x * 1.4, f.y + 2.1, f.z + hinter.z * 1.4), 30 * lk * this.nachtF()); }
      for (const a of Z.aura) {
        const alt = this.uhr - a.t0, st = glatt(alt / 0.35) * (a.aus ? 1 - glatt((this.uhr - a.aus) / 0.25) : 1);
        const w = a.w + alt * 1.1, rr = a.r + 0.08 * Math.sin(alt * 3 + a.i);
        a.f.gruppe.position.set(f.x + Math.cos(w) * rr, f.y, f.z + Math.sin(w) * rr);
        a.f.form({ radius: 0.2 + 0.06 * Math.sin(alt * 4 + a.i), hoehe: (0.9 + 0.5 * Math.sin(alt * 2.3 + a.i * 1.7)) * st + 0.02 });
        a.f.U.kraft.value = 2.0 + 0.8 * st;
        if (a.aus && this.uhr - a.aus > 0.3) { this.gib(a.f); a.weg = true; }
      }
      Z.aura = Z.aura.filter(a => !a.weg);
      if (t >= frost && !Z.entladen) {
        this.hitze(2, v3(f.x, f.y + 1.1, f.z), 1.3, 0.9);
        for (let i = 0; i < 3; i++) { const w = zuf() * 6.28, rr = zw(0.3, 0.9); this.funkenH.setzen({ p: v3(f.x + Math.cos(w) * rr, f.y + zw(0, 0.4), f.z + Math.sin(w) * rr), v: v3(-Math.sin(w) * 1.6, zw(1.2, 2.6), Math.cos(w) * 1.6), leben: zw(0.8, 1.6), farbe: this.funkeFarbe(0.5), breite: zw(0.01, 0.022), schwer: -0.05, luft: 0.6, auftrieb: 0.8 }); }
        if (zuf() < 0.35) { const w = zuf() * 6.28; this.ballenH.setzen({ p: v3(f.x + Math.cos(w) * 0.55, f.y + 0.15, f.z + Math.sin(w) * 0.55), v: v3(-Math.sin(w) * 0.7, zw(0.7, 1.3), Math.cos(w) * 0.7), leben: zw(1.2, 2), groesse: [0.15, 0.5], deck: 0.85, farbe: [0.008, 0.006, 0.007], glut: 0.5, glutAb: 2, auftrieb: 0.5, luft: 0.8 }); }
        for (const mk of Z.marken) { const st = 0.8 + 0.2 * Math.sin((this.uhr - mk.t0) * 14); mk.m.form({ radius: 0.05 + 0.05 * glatt((this.uhr - mk.t0) / 0.25) * st, schweif: 0 }); }
      } else if (Z.entladen) this.hitze(2, v3(f.x, f.y + 1.1, f.z), 1.3, Math.max(0, 0.9 - (t - los) * 1.5));
      if (Z.h.weg && !Z.entladen) { for (const a of Z.aura) this.gib(a.f); for (const mk of Z.marken) this.gib(mk.m); glutL.aus(); kanteL.aus(); return false; }
      if (t > los + 3.5) { glutL.aus(); kanteL.aus(); Z.h.u = 1; return false; }
    });
    return Z.h;
  }

  // ---------- Asche in der Luft (zeigt das Einfrieren: alles bleibt hängen) ----------
  asche(dt) {
    const m = this.ascheMitte; if (!m || dt <= 0) return;
    const n = dt * 10, tag = UMGEBUNG.value > 0.6;
    for (let i = 0; i < n || zuf() < n - i; i++) {
      const p = m.clone().add(v3(zw(-7, 7), zw(0.2, 4.5), zw(-7, 7)));
      const glut = zuf() < 0.25;
      this.funken.setzen({ p, v: v3(zw(-0.25, 0.25), glut ? zw(0.2, 0.6) : zw(-0.35, -0.1), zw(-0.25, 0.25)), leben: zw(3, 6), farbe: glut ? [3.5, 0.5, 0.25] : (tag ? [0.35, 0.33, 0.31] : [0.55, 0.52, 0.5]), breite: glut ? 0.012 : 0.016, schwer: 0, luft: 0.2, streck: 0.02, boden: m.y - 2 });
      if (i > 3) break;
    }
  }

  // ---------- je Bild ----------
  bild(dt) {
    this.uhr += dt;
    if (this.ereignisse.length) {
      const jetzt = this.ereignisse.filter(e => e.zeit <= this.uhr);
      if (jetzt.length) { this.ereignisse = this.ereignisse.filter(e => e.zeit > this.uhr); for (const e of jetzt) e.fn(); }
    }
    this.blitzHell = 0;
    const welt = this.gefroren ? 0 : dt;
    this.laufend = this.laufend.filter(e => { const d = e.welt ? welt : dt; e.t += d; return e.fn(e, d) !== false; });
    const kam = this.kam;
    this.asche(welt);
    this.funken.schritt(welt, kam); this.ballen.schritt(welt, kam); this.truemmer.schritt(welt); this.blitze.schritt(dt, kam);
    this.funkenH.schritt(dt, kam); this.ballenH.schritt(dt, kam); this.flecken.schritt(dt);
    if (this.puls) this.puls.st.value = Math.max(0, this.puls.st.value - dt * 1.6);
    for (const n in this.POOL) for (const k of this.POOL[n]) if (!k.frei) k.U.zeit.value = this.uhr;
  }
}
