// Zauberbild: wie Zauber, Treffer und Ulti aussehen und klingen, je Element (Effekte-Paket 08.12., Blatt in elemente.js).
// Schwarzes Feuer: Feuer wie brennendes Öl (fast schwarzer Leib, nur die heißesten Stellen glühen karmesin bis rotorange),
// viel Ruß, schwarzer Rauch, der nur von unten angeglüht wird. Dunkle Blitze: violette Blitze, die sofort treffen und
// springen, Lichtenberg-Figuren am Boden, Bögen über den Körper statt Plasma-Puff. Pesthauch: schweres Gas, Tropfen, Stapel
// (gift.js). Schwarzwasser: Wasser-Körper (wasserbild.js). Grabeserde: Fels, Risse, Krumen (erdbild.js). Farben nie fest: alles aus dem Blatt.
// Bausteine: Volumen-Feuer (feuer.js), Funken, Ballen, Brandflecken mit Glutrissen, Blitze, Trümmer, Klingen-Schweif, große Hiebe (klingenbild.js)
// (teilchen.js), Blitzfiguren (blitzfiguren.js), Töne selbst erzeugt (toene.js).
// Treffer, Schaden und Flug bleiben in waffen.js; hier nur Bild und Ton, je Bild weitergerechnet.
// Jede öffentliche Methode nimmt nur Lagen, Zahlen und folgen-Funktionen: so spielt der Mitspieler sie genauso ab.
// Öffentliche Methoden (spiegel.js) rufen keine anderen öffentlichen auf, nur die Helfer mit _ (sonst kämen sie doppelt an).
// Einfrieren (Ulti): bei gefroren stehen Welt-Teilchen still, die Teilchen der Ulti (…H) und das Feuer laufen weiter.
import * as T from 'drei';
import { feuerKoerper, rauschTextur, UMGEBUNG } from './feuer.js?v=n0.125';
import { elementJetzt } from './elementfarben.js?v=n0.125';
import { RUHE } from '../ruhe.js?v=n0.125';
import { Funken, Flocken, Ballen, Flecken, Blitze, Truemmer, Schweif, FUNKEN_DECK, Lichtkugeln, LICHT_GRUND, Feuerballen, zuf, zw } from './teilchen.js?v=n0.125';
import { Blitzfiguren } from './blitzfiguren.js?v=n0.125';
import { Faeden } from './faden.js?v=n0.125';
import { plasmaKoerper, PLASMA } from './plasma.js?v=n0.125';
import { GlutBrocken } from './glutbrocken.js?v=n0.125';
import { VERKOHLEN } from './verkohlen.js?v=n0.125';
import { RUECKSCHLAG } from './rueckschlag.js?v=n0.125';
import { NAHKAMPF } from './nahkampf.js?v=n0.125';
import { FORMEN } from './formen.js?v=n0.125';
import { GIFT } from './gift.js?v=n0.125';
import { WASSERBILD } from './wasserbild.js?v=n0.125';
import { ERDBILD } from './erdbild.js?v=n0.125';
import { KLINGENBILD } from './klingenbild.js?v=n0.125';
import { BLUTBILD } from './blutbild.js?v=n0.125';
import { RAILBILD } from './railbild.js?v=n0.125';
import { FEUERBILD } from './feuerbild.js?v=n0.125';
import { KUGELBILD, KUGEL_ARTEN } from './kugelbild.js?v=n0.125';
import { ELEMENTE } from './elemente.js?v=n0.125';
import { KLANG, ZKLANG, ZPEGEL, kette as tonKette } from './toene.js?v=n0.125';
import * as toeneDatei from './toene_datei.js?v=n0.125';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
export { UMGEBUNG, FUNKEN_DECK };

// Werte des aktiven Elements (elementSetzen); Paletten und Rauch als Uniforms, damit kein Shader neu gebaut wird
const STIL = {};
const BILD = new WeakMap();   // Element-Blatt → Bild-Blatt (Blut mit art 'wasser')
const _blitzF = new T.Color(), _mischF = new T.Color();   // Blitzlicht mit Mischfarbe aus dem Element-Blatt (lichtMisch)
// Gilt auch kurz für einen Effekt in einem anderen Element (Zauber eines Mitspielers, _mitElement)
function stilFelder(E) {
  elementJetzt(E);   // neue Körper und Teilchen tragen ab jetzt die Farben dieses Elements (elementfarben.js)
  Object.assign(STIL, { E, blitz: E.art === 'blitz', gift: E.art === 'gift', wasser: E.art === 'wasser', erde: E.art === 'erde', funken: E.funken, glut: E.glut, funkenB: E.funkenB, russ: E.rauchT,
    fleck: E.fleck, welle: E.fleckRing, licht: E.licht, hell: E.lichtHell, funke: E.lichtFunke, mitteL: E.lichtBlitzMitte, grund: E.lichtGrund });
}
// Element-Blatt je Kennung (Blut mit den Flüssig-Bildern) und umgekehrt die Kennung je Blatt (für den Spiegel im Mehrspieler)
const KENNUNG = new Map(Object.entries(ELEMENTE).map(([id, E]) => [E, id]));
export function bildBlatt(id) {
  const E0 = ELEMENTE[id] || ELEMENTE.schwarzfeuer;
  if (!E0.bild) return E0;
  let E = BILD.get(E0);
  if (!E) { E = { ...E0, art: E0.bild }; BILD.set(E0, E); KENNUNG.set(E, id); }
  return E;
}
stilFelder(ELEMENTE.schwarzfeuer);
// Punkt am Körper um die Brust m (für Bögen über den Körper)
const koerperPunkt = m => v3(m.x + zw(-0.22, 0.22), m.y + zw(-0.7, 0.45), m.z + zw(-0.22, 0.22));

// ---------- Töne: eigener Ausgang mit Hall, erst nach dem ersten Klick oder Tastendruck ----------
let ctx = null, ein = null;
function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ctx = new AC(); ein = tonKette(ctx).ein; } catch (e) { ctx = null; }
  return ctx;
}
const entsperren = () => { const a = audio(); if (a && a.state !== 'running' && a.state !== 'closed') a.resume().catch(() => {}); };
addEventListener('pointerdown', entsperren, { capture: true, passive: true });
// mit dem Finger zählt erst das Abheben als Nutzer-Geste (iPhone)
for (const t of ['touchend', 'pointerup']) addEventListener(t, entsperren, { capture: true, passive: true });
addEventListener('keydown', entsperren, { capture: true, passive: true });
// nach Alt+Tab sofort wieder an (sonst bleibt es bis zum nächsten Klick still)
const zurueck = () => { if (ctx && document.visibilityState === 'visible') entsperren(); };
addEventListener('focus', zurueck);
document.addEventListener('visibilitychange', zurueck);

// Alter der Öl-Bildfolge über die Dauer: Stützstellen [Anteil der Dauer, Anteil der Folge]
const OEL_WEG = [[0, 0.02], [0.035, 0.085], [0.24, 0.2], [0.5, 0.48], [1, 1]];
const OEL_ALTER = a => { let i = 1; while (i < OEL_WEG.length - 1 && a > OEL_WEG[i][0]) i++; const [x0, y0] = OEL_WEG[i - 1], [x1, y1] = OEL_WEG[i]; return y0 + (y1 - y0) * Math.min(1, (a - x0) / (x1 - x0)); };

export class Zauberbild {
  constructor(szene, { kamera, effekte = null, stufe = 'mittel' } = {}) {
    const leicht = stufe === 'leicht';
    // Effekt-Budget (Review 3.3) zum Vergleichen abschaltbar: ?ohnesparen = alter Stand ohne Spar-Volumen
    const sparen = !new URLSearchParams(location.search).has('ohnesparen');
    // klein: kleine Volumen (Kugel, Marke, Flamme, Brand) brauchen auf „leicht“ nur 10 Strahlschritte (Vergleich mit gleicher Saat: kaum Unterschied)
    // Leistung je Grafikstufe: Strahlschritte im Volumen-Feuer, wie viele Volumen gleichzeitig, wie viele Effekt-Lichter
    // weit: Feuer-Volumen weiter weg als das bleiben unsichtbar; brand: Flammen-Volumen an brennenden Gegnern (sonst nur Glut und Rauch)
    const Q = { leicht: { schritte: 0.5, anzahl: 0.35, lichter: 2, weit: 45, brand: false }, mittel: { schritte: 0.7, anzahl: 0.6, lichter: 3, weit: 60, brand: true }, hoch: { schritte: 1, anzahl: 1, lichter: 5, weit: 100, brand: true } }[stufe] || { schritte: 0.7, anzahl: 0.6, lichter: 3, weit: 50, brand: true };
    this.Q = Q;
    this.szene = szene; this.kam = kamera; this.effekte = effekte;
    if (effekte) effekte.bilder = this;   // Effekte der Gegner und der Welt leihen sich Teilchen, Gestein und Lichter (effekte.js)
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
    this.funken = new Funken(szene, 900, { nah: 1.2 });
    this.funkenH = new Funken(szene, 500, { nah: 1.2 });
    this.flocken = new Flocken(szene, 80);     // Asche in der Luft
    this.ballen = new Ballen(szene, 260);
    this.ballenH = new Ballen(szene, 160);
    this.feuerballen = new Feuerballen(szene, leicht ? 70 : 130);
    this.flecken = new Flecken(szene, 12);
    this.blitze = new Blitze(szene, 12, { element: true });       // Held-Zeit (laufen im Einfrieren weiter)
    this.blitzeW = new Blitze(szene, 24, { element: true });      // Welt-Zeit: hängen im Einfrieren in der Luft
    this.blitzeK = new Blitze(szene, 18, { element: true });      // kurze Bögen über Körper und Boden (Welt-Zeit)
    this.figuren = new Blitzfiguren(szene, 14);
    // Schwarzes Feuer (E1): Kette als glühender Faden, Feuerball als Glutbrocken mit Splittern
    this.faeden = new Faeden(szene, 6, { element: true });
    this.glutB = new GlutBrocken(szene, 12);
    this.truemmer = new Truemmer(szene, 60);
    { // Aufprall-Rückruf der Trümmer läuft mit dem Element vom Wurf und ohne das Bild mitzureißen
      const setzen = this.truemmer.setzen.bind(this.truemmer);
      this.truemmer.setzen = o => { if (o.auf) { const E = this.element, f = o.auf; o = { ...o, auf: (b, t) => this._sicher({ E }, () => f(b, t)) }; } return setzen(o); };
    }
    // Feuer-Volumen in Pools je Art und Farbe (alle Shader werden beim Laden gebaut)
    const S = n => Math.max(16, Math.round(n * Q.schritte));
    this.POOL = {};
    const pool = (name, art, n, o) => {
      this.POOL[name] = Array.from({ length: Math.max(1, Math.round(n * Q.anzahl)) }, () => { const k = feuerKoerper(art, { ...o, schritte: sparen && leicht && o.klein ? 10 : S(o.schritte ?? 40) }); k.frei = true; k.gruppe.position.set(0, -500, 0); szene.add(k.gruppe); return k; });
    };
    pool('kugel', 'ball', 5, { klein: true, radius: 0.2, schweif: 1, tempo: 1.6, element: 'palette' });
    pool('marke', 'ball', 8, { klein: true, radius: 0.12, schweif: 0, tempo: 2.2, element: 'paletteMarke', rauch: 0 });
    pool('expl', 'explosion', 8, { radius: 1, schritte: 44, element: 'palette' });
    pool('luft', 'explosion', 8, { luft: true, radius: 1, element: 'palette' });
    pool('oel', 'explosion', 8, { oel: true, radius: 1, element: 'palette', schimmer: 0.5 });
    pool('oelluft', 'explosion', 8, { oel: true, luft: true, radius: 1, element: 'palette', schimmer: 0.5 });
    pool('gross', 'explosion', 1, { radius: 1, schritte: 48, element: 'palette', russ: 'rauchTief' });
    pool('saeule', 'flamme', 1, { radius: 0.9, hoehe: 4, tempo: 1.5, element: 'palette', russ: 'rauchTief', schritte: 48 });
    pool('flamme', 'flamme', 20, { klein: true, radius: 0.25, hoehe: 0.7, tempo: 1.3, element: 'paletteKoerper' });
    pool('brand', 'flamme', 6, { klein: true, radius: 0.14, hoehe: 0.5, tempo: 1.6, element: 'paletteKoerper', schritte: 26 });
    pool('strahl', 'strahl', 3, { radius: 0.5, schweif: 4, tempo: 1.5, element: 'paletteKoerper' });
    pool('ring', 'ring', 2, { radius: 1, hoehe: 1, breite: 0.32, tempo: 1.4, schritte: 40, element: 'paletteKoerper' });
    // Dunkle Blitze: statt der Flammenkugel eine Blitzkugel (nimm tauscht 'kugel' und 'marke' aus)
    this.POOL.plasma = Array.from({ length: 8 }, () => { const k = plasmaKoerper(); k.frei = true; k.gruppe.position.set(0, -500, 0); szene.add(k.gruppe); return k; });
    // Spar-Volumen (Review 3.3: nie unsichtbar, wenn es Schaden macht): gleiche Form, 8–10 Strahlschritte, feste kleine Anzahl.
    // nimm() greift darauf zurück, wenn der volle Pool belegt ist, statt einem laufenden Effekt das Volumen zu stehlen.
    const spar = (name, art, n, o) => { if (!sparen) return; this.POOL[name] = Array.from({ length: n }, () => { const k = feuerKoerper(art, o); k.frei = true; k.gruppe.position.set(0, -500, 0); szene.add(k.gruppe); return k; }); };
    spar('kugelS', 'ball', 4, { radius: 0.2, schweif: 1, tempo: 1.6, element: 'palette', schritte: 8 });
    spar('markeS', 'ball', 4, { radius: 0.12, schweif: 0, tempo: 2.2, element: 'paletteMarke', rauch: 0, schritte: 8 });
    spar('explS', 'explosion', 4, { radius: 1, element: 'palette', schritte: 10 });
    spar('flammeS', 'flamme', 6, { radius: 0.25, hoehe: 0.7, tempo: 1.3, element: 'paletteKoerper', schritte: 8 });
    spar('brandS', 'flamme', leicht ? 6 : 3, { radius: 0.14, hoehe: 0.5, tempo: 1.6, element: 'paletteKoerper', schritte: 8 });
    // Klingen-Schweif: schwarzer Rauch mit Kante in der Farbe des Elements (Schwert, Hammer)
    // Rückmeldung 09.12.: bei normalen Hieben weniger (blasser, etwas kürzer), damit man den Weg der Klinge sieht; weiche Enden, nichts abgeschnitten
    this.schweifR = new Schweif(szene, { leben: 0.42, farbe: STIL.E.schweif, nach: 0.14 });
    this.schweifR.U.enden.value = 0.12;
    this._klingenPools(szene);  // große Krieger-Hiebe: Rauch-Sicheln aus dem gleichen Stoff (klingenbild.js)
    this._blutPools(szene);    // Blut: Blutmond-Scheibe (blutbild.js)
    this._railPools(szene);    // Railgun-Strahl (Schütze Ulti): Kern mit Wendeln, Nachglühen, Rauchband (railbild.js)
    this.lichter = new Lichtkugeln(szene, 16);   // Effekt-Lichter: Lichtkugeln über der Szenentiefe, keine Punktlichter in den Materialien
    // Für das Vorab-Bauen der Shader einmal alle Teilchen anlegen
    const tief = v3(0, -480, 0);
    for (const F of [this.funken, this.funkenH]) F.setzen({ p: tief, v: v3(), leben: 0.01 });
    for (const B of [this.ballen, this.ballenH]) B.setzen({ p: tief, leben: 0.01 });
    this.feuerballen.setzen({ p: tief, leben: 0.01 }); this.flocken.setzen({ p: tief.clone(), v: v3(), leben: 0.01, groesse: 0.01 });
    this.flecken.setzen({ p: tief, dauer: 0.01 });
    this.truemmer.setzen({ p: tief, leben: 0.01 });
    this._rueckPools(szene);   // Blitz-Ulti Rückschlag: Leitpfade in Held-Zeit
    this._nahPools(szene);     // Nahkampf: Steinsplitter, Risse, Krumen, Fasern
    this._formPools(szene);    // Klassen-Kits: Vorwarnung (Kontur und Füllung)
    this._ringPool(szene);     // feiner Ring um fliegende Kugeln (Mehrspieler 11.12.: Bälle besser verfolgen)
    this._giftPools(szene);    // Pesthauch: Gas in Welt-Zeit, Stapel-Striche
    this._wasserPools(szene);  // Schwarzwasser: Wasser-Körper, Tropfen in Welt- und Held-Zeit
    this._erdPools(szene);     // Grabeserde: Brocken, Splitter, Spitzen, Platten, Risse, Krumen (nach _nahPools)
    this._feuerPools(szene);   // Schwarzes Feuer: Ölfäden (feuerbild.js)
    this._kugelPools(szene);   // Magier-Kugel (geladener Wurf): Glaskugeln mit Streifen im Element (kugelbild.js)
    for (const B of [this.blitze, this.blitzeW, this.blitzeK, this.faeden]) B.setzen(tief, v3(0, -479, 0), { leben: 0.01 });
    this.glutB.vorwaermen();
    this.figuren.setzen({ p: tief, dauer: 0.01 });
    this.schweifR.proben = [{ t: 0, f: tief.clone(), s: v3(0, -479, 0) }, { t: 0, f: v3(0.1, -480, 0), s: v3(0.1, -479, 0) }]; this.schweifR.probe(0, tief, tief, false);
    if (kamera) for (const B of [this.blitze, this.blitzeW, this.blitzeK, this.faeden]) B.schritt(0.001, kamera);
    this.elementSetzen('schwarzfeuer');
  }

  // Element tauschen: Farben neuer Körper und Teilchen, Schweif, Bildrand und Frost-Akzent. Was schon fliegt, behält sein Element
  elementSetzen(id) {
    // Bild-Art: Blut zeigt die Flüssig-Bilder (bild: 'wasser'); die Mechanik (waffen.js) behält ihre eigene Art
    const E = this._eigenE = bildBlatt(id);
    stilFelder(E);
    VERKOHLEN.glut.value.setRGB(...E.koerperGlut); VERKOHLEN.dunkel.value = E.verkohlen ?? 0.5; VERKOHLEN.kruste.value = E.art === 'feuer' ? 1 : 0;
    this._schwungElement(this.schweifR, E); this.schweifR.U.deck.value = E.art === 'wasser' ? 0 : E.schweifDeck ?? 0.8; this.schweifR.U.glut.value = { feuer: 0.5, blitz: 0.5, gift: 0.35 }[E.art] ?? 0;   // Wasser und Blut: flüssiges Band (blutbild.js)
    if (this.puls?.farbe) this.puls.farbe.value.set(E.bildrand);
    this.nachbild?.akzent?.(E.einfrieren.akzent, E.einfrieren.weite);
    this._wasserElement?.(E);
    this._erdElement?.(E);
    this._klingenElement?.(E);
  }
  // Während ein Effekt läuft, gilt sein eigenes Element (beim Start gemerkt): wechselt man das Element, während ein Erd-Stein
  // noch fliegt, sucht der sonst Staubfarben im Wasser-Blatt (Fehler, Seite lud neu, Rückmeldung 09.12.)
  // Auch die STIL-Werte folgen dem Element des Effekts (Mehrspieler 11.12.: ein Erd-Stein des Mitspielers kam beim Wasser-Magier
  // als Wasser an). Körper und Teilchen, die dabei entstehen, behalten die Farben seines Elements (elementfarben.js).
  get element() { return this._elementJetzt || STIL.E; }
  elementKennung() { return KENNUNG.get(this.element) ?? 'schwarzfeuer'; }
  elementBlatt(id) { return bildBlatt(id); }
  // Ulti eines Mitspielers: im Einfrieren bleibt die Farbe seines Elements stehen (vorher die eigene, sein Feuer war grau). null = wieder die eigene
  akzentVon(id) { const E = id ? bildBlatt(id) : this._eigenE; if (E) this.nachbild?.akzent?.(E.einfrieren.akzent, E.einfrieren.weite); }
  _mitElement(E, fn) {
    const alt = this._elementJetzt, stil = E && E !== STIL.E ? { ...STIL } : null;
    this._elementJetzt = E;
    if (stil) { stilFelder(E); if (E.art === 'wasser') this._wasserBis = Math.max(this._wasserBis ?? 0, this.uhr + 4); }
    try { return fn(); } finally { this._elementJetzt = alt; if (stil) { Object.assign(STIL, stil); elementJetzt(STIL.E); } }
  }

  // Nach dem Vorab-Bauen (compileAsync): alles verstecken
  bereit() {
    for (const n in this.POOL) for (const k of this.POOL[n]) this.gib(k);
    this.schweifR.leeren();
    for (const B of [this.blitzeW, this.blitzeK, this.blitzeL, this.faeden]) B.leeren();
    this.glutB.leeren();
    this.figuren.leeren();
    for (const W of this.warnPool) W.gr.visible = false;
    this._giftLeeren();
    this._wasserLeeren();
    this._erdLeeren();
    this._klingenLeeren(); this._blutLeeren(); this._railLeeren();
    this._kugelLeeren(); this._feuerLeeren();
    for (const r of this.ringe) { r.visible = false; r.userData.frei = true; }
    this.bild(0.02);
  }

  // ---------- Werkzeuge ----------
  nimm(name) {
    if (STIL.blitz && (name === 'kugel' || name === 'marke')) name = 'plasma';
    const L = this.POOL[name], S = this.POOL[name + 'S'];
    const k = L.find(x => x.frei) || S?.find(x => x.frei) || L.reduce((a, b) => (a.seit < b.seit ? a : b));
    k.frei = false; k.seit = this.uhr; k.gruppe.visible = true; k.faerben?.(STIL.E);
    k.U.deck.value = 1; k.U.kraft.value = 1; k.U.alter.value = 0; k.U.saat.value = zuf() * 7; k.U.rauch.value = 1;
    k.gruppe.rotation.set(0, 0, 0); k.gruppe.scale.setScalar(1);
    return k;
  }
  gib(k) { k.frei = true; k.gruppe.visible = false; k.gruppe.position.set(0, -500, 0); }
  // lauf: je Bild fn(e, dt); welt = true friert mit der Welt ein (Ulti), sonst läuft es immer
  lauf(fn, welt = false) { const e = { t: 0, fn, welt, E: this.element }; this.laufend.push(e); return e; }
  bei(zeit, fn) { this.ereignisse.push({ zeit: this.uhr + zeit, fn, E: this.element }); }
  // Ein Effekt mit Fehler endet still (einmal gemeldet), statt das ganze Bild und die anderen Effekte mitzureißen
  _sicher(e, fn) {
    try { return this._mitElement(e.E, fn); }
    catch (f) { if (!this._gemeldet) { this._gemeldet = true; console.error('Effekt abgebrochen:', f); } return false; }
  }
  // Licht mit Halter: freies zuerst, sonst das schwächste
  licht(farbe, weite) {
    const L = this.lichter.nimm(), h = {};
    L.halter = h; L.farbe.set(farbe); L.weite = weite; L.st = 0;
    return {
      setzen: (p, i) => { if (L.halter !== h) return; if (p) L.p.copy(p); L.st = i; },
      aus: () => { if (L.halter !== h) return; L.st = 0; L.halter = null; },
    };
  }
  // Nachts sind die Lichter schwächer (sonst brennt das Bild aus), am Tag tragen sie die Farbe
  nachtF() { return 0.5 + 0.5 * klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1); }
  blitzLicht(p, farbe, spitze, ab, weite = 10) {
    // Dunkle Blitze (Review 3.3): Violett nur als Akzent in Bögen und Glut. Das Blitzlicht auf Boden und Körpern ist kalt-hell
    // (Anteil Richtung lichtMisch.farbe aus dem Element-Blatt), reicht gut halb so weit und ist schwächer, damit nicht der ganze Boden violett wird
    const LM = STIL.E.lichtMisch;
    if (LM) { farbe = _blitzF.set(farbe).lerp(_mischF.set(LM.farbe), LM.anteil).getHex(); weite *= LM.weite; spitze *= LM.spitze; }
    // Blitze gedämpft: schwächer, weich an (0,08 s), halb so schnell aus, ohne Flimmern
    const sanft = RUHE.sanft, L = this.licht(farbe, weite), s = spitze * this.nachtF() * (sanft ? 0.4 : 1), ab2 = sanft ? ab * 0.5 : ab;
    this.lauf(e => { const k = Math.exp(-e.t * ab2) * (sanft ? Math.min(1, e.t / 0.08) : 0.85 + 0.15 * Math.sin(e.t * 60)); L.setzen(p, s * k); if (k < 0.01 && e.t > 0.08) { L.aus(); return false; } });
  }
  // Vollbild-Blitz außerhalb der Ulti (Review: keine vollflächigen hellen Bilder in Standard-Kombos): höchstens 0,15,
  // die Entladung liest man an Bögen, Glut und Licht am Ziel. Die Ulti ruft nachbild.blitz direkt.
  komboBlitz(st) { this.nachbild?.blitz(Math.min(0.15, st * 0.3)); }
  hitze(i, p, r, st) { this.nachbild?.hitze(i, p, r, st); }
  // Ton mit Abstand zur Kamera (ferne Zauber des Mitspielers leiser)
  // Ton aus Datei (toene_datei.js) für die Bild-Module (gift, wasserbild, erdbild, blutbild): true, wenn er spielt
  datei(name, o = {}) { return toeneDatei.spiele(name, o); }
  ton(name, o = {}, p = null) {
    const a = ctx; if (!a || a.state !== 'running' || this.laut <= 0) return;
    let g = this.laut * 0.8;
    if (p && this.kam) { const d = p.distanceTo(this.kam.position); g *= toeneDatei.abstandsPegel(d); }
    if (g < 0.02) return;
    name = STIL.E.ton?.ersatz?.[name] || name;
    const f = KLANG[name] || ZKLANG[name]; if (!f) return;
    g *= ZPEGEL[name] ?? 1.6;   // lineare Kette ab n0.73: Abstand zu den Datei-Tönen wie vorher (toene.js)
    // gibt den Regler zurück: wer früher aufhört (Aufladen losgelassen), blendet ihn aus
    try { const z = a.createGain(); z.gain.value = g; z.connect(ein); f(a, z, a.currentTime + 0.01, 1, o); return z; } catch (e) { /* ohne Ton weiter */ }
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
  staubFarbe() { const u = klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1); return [0.06 + 0.115 * u, 0.054 + 0.09 * u, 0.047 + 0.066 * u]; }
  funkeFarbe(anteil = 0.35) { return zuf() < anteil ? STIL.glut : STIL.funken; }

  // Explosion aus dem Bilderbuch: Wachsen, Aufrollen und Verrauchen stecken in der Bildfolge, hier nur Ort, Größe und Tempo.
  // Nah am Boden die Fassung mit flachem Fuß, sonst die freie. R = Radius der Feuerkugel, p = ihre Mitte
  explosion(name, p, R, dauer, o = {}) {
    const by = this._bodenY(p.x, p.z, p.y), boden = name === 'gross' || p.y - by < R * 0.8 + 0.25;
    const oel = !!STIL.E.oel, k = this.nimm(oel ? (boden ? 'oel' : 'oelluft') : boden ? name : 'luft'); k.gruppe.position.set(p.x, boden ? by - 0.04 * R : p.y, p.z);
    k.U.rauch.value = Math.min(1.3, o.rauch ?? 1); k.form({ radius: R * (1 + (o.wachsen ?? 0.45) * 0.3) });
    const ende = o.alterMax ?? 1, kr = o.kraft ?? 1;
    this.ballen.vertreiben(p, R * 1.8);
    this.lauf(e => {
      const a = klemm(e.t / dauer, 0, 1);
      // Öl platzt in 0,1 s auf, brennt dann eine halbe Sekunde heiß und verraucht
      k.U.alter.value = (oel ? OEL_ALTER(a) : 0.04 + 0.96 * Math.pow(a, 0.82)) * ende; k.U.kraft.value = kr;
      if (o.steigen && !boden) k.gruppe.position.y = p.y + o.steigen * 0.4 * a;
      k.U.deck.value = 1 - glatt(oel ? (a - 0.32) / 0.42 : (a - 0.8) / 0.2);
      if (a >= 1) { this.gib(k); return false; }
    }, !!o.welt);
    return k;
  }
  funkenRegen(p, n, o = {}) {
    const F = o.h ? this.funkenH : this.funken;
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(o.unten ?? -0.2, 1), zw(-1, 1)).normalize();
      if (o.richtung) d.lerp(o.richtung, o.buendel ?? 0.5).normalize();
      // nicht alle aus einem Punkt (sonst ein Stern aus Strichen): Start über eine Kugel verteilt
      F.setzen({ p: p.clone().addScaledVector(d, (o.r0 ?? 0.1) + zw(0, 0.35)).add(v3(zw(-0.12, 0.12), zw(0, 0.15), zw(-0.12, 0.12))), v: d.multiplyScalar(zw(o.v0 ?? 3, o.v1 ?? 11)), leben: zw(o.l0 ?? 0.4, o.l1 ?? 1.3), farbe: o.farbe ?? this.funkeFarbe(o.glutAnteil),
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
        groesse: [0.25, zw(0.9, 1.5) * (o.g ?? 1)], deck: o.deck ?? 0.38, farbe: o.farbe ?? this.staubFarbe(), auftrieb: 0.15, luft: o.luft ?? 3.2, warte: o.warte ?? 0, boden: p.y });
    }
  }
  // Kleine Flammen am Boden, die eine Weile brennen und ausgehen
  bodenFlammen(p, n, r0, r1, dauer = 4.5) {
    if (STIL.E.oel) { this._brand(p, r1, dauer, { n: Math.round(n * 1.6), r0, warte: 0.1 }); return; }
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
    if (STIL.gift) { this._giftDampf(folgen, dauer); return; }   // Gift brennt nicht: Dunst und Tropfen
    if (STIL.wasser) { this._wasserTropft(folgen, dauer); return; }   // Wasser brennt nicht: Tropfen laufen ab
    if (STIL.erde) { this._erdBroeckelt(folgen, dauer); return; }     // Erde brennt nicht: Krumen rieseln vom Körper
    // auf „leicht“ eine Spar-Flamme statt gar keiner (brennende Gegner sollen erkennbar brennen)
    const f = this.Q.brand ? this.nimm('brand') : (this.POOL.brandS?.find(x => x.frei) ? this.nimm('brandS') : null), q = v3();
    this.lauf((e, dt) => {
      q.copy(folgen());
      const st = glatt(e.t / 0.25) * (1 - glatt((e.t - dauer + 0.8) / 0.8));
      if (f) { f.gruppe.position.set(q.x, q.y - 0.2, q.z); f.form({ radius: 0.14 + 0.03 * Math.sin(e.t * 5), hoehe: (0.45 + 0.15 * Math.sin(e.t * 3.1)) * st + 0.01 }); f.U.kraft.value = 1.3 + 0.5 * st; }
      // Review 3.3: nach der ersten Trefferphase (0,8 s) nur noch eine dünne Fahne statt schwarzer Säule über dem Kopf
      const frisch = e.t < 0.8;
      if (dt > 0 && zuf() < (frisch ? 0.22 : 0.08) * st) this.ballen.setzen({ p: q.clone().add(v3(0, 0.25, 0)), v: v3(zw(-0.15, 0.15), zw(0.4, 0.8), zw(-0.15, 0.15)), leben: zw(0.9, 1.5), groesse: [0.05, 0.3], deck: frisch ? 0.6 : 0.4, farbe: STIL.russ, glut: 0.1, glutAb: 3, auftrieb: 0.45, luft: 1.4 });
      if (dt > 0 && zuf() < 0.2 * st) this.funken.setzen({ p: q.clone(), v: v3(zw(-0.4, 0.4), zw(0.6, 1.6), zw(-0.4, 0.4)), leben: zw(0.5, 1.1), farbe: STIL.funken, breite: 0.012, schwer: -0.05, luft: 1 });
      if (e.t > dauer) { if (f) this.gib(f); return false; }
    }, true);
  }

  // ---------- Treffer (Nahkampf und Zauber am Ziel) ----------
  // Flammen und schwarzer Rauch schlagen in Schlagrichtung heraus, Glutfunken, kurzes Licht. staerke ~0,5 … 1,5
  treffer(p, richtung = v3(0, 0, 1), staerke = 1) {
    const st = klemm(staerke, 0.3, 1.8), r = richtung.clone().normalize();
    if (STIL.gift) { this._giftTreffer(p, r, st); return; }
    if (STIL.wasser) { this._wasserTreffer(p, r, st); return; }
    if (STIL.erde) { this._erdTreffer(p, r, st); return; }
    if (STIL.blitz) {
      // Blitz: kein Tintenstoß, kurze Bögen über die Trefferstelle, Funken in Schlagrichtung
      this.blitzLicht(p, STIL.hell, 6 * st, 12, 3.5);
      for (let i = 0; i < 2 + Math.round(st); i++) this._bogen(p.clone().add(v3(zw(-0.15, 0.15), zw(-0.2, 0.2), zw(-0.15, 0.15))), koerperPunkt(p), { leben: 0.14, breite: 0.26 });
      this._funkenB(p, Math.round(26 * st), { richtung: r, buendel: 0.4 });
      return;
    }
    this.blitzLicht(p, STIL.licht, 5 * st, 12, 3.5);
    this._stichflamme(p, r, st);
    this.funkenRegen(p, Math.round(30 * st), { richtung: r, buendel: 0.4, v0: 2, v1: 8, l0: 0.3, l1: 1.0, breite: 0.035, schwer: 0.5 });
  }
  // Wuchtschlag am Boden (Hammer geladen): Glutring läuft flach nach außen, Brandfleck, Staubring, Funken, kurzer Stoß im Bild
  // ton: false, wenn das Spiel den Ton aus einer Datei spielt (Berserker-Ulti erdstoss)
  bodenStoss(p, { radius = 2.5, ton = true } = {}) {
    const m = p.clone(), R = radius, D = 0.35;
    this.blitzLicht(m.clone().add(v3(0, 0.8, 0)), STIL.licht, 40, 5, 9);
    this.nachbild?.stoss(0.3);
    if (STIL.blitz) {
      // Blitz: Lichtenberg-Figur und Bodenbögen statt Glutring
      this._figur(m, R * 0.85, { glut: 1.6, glutDauer: 1.2 });
      this._bodenBoegen(m, 7, R * 0.6, R, { breite: 0.6, leben: 0.3 });
      this.staubRing(m, 18, 4 + R * 1.2, { g: 0.7, r0: 0.3 });
      this._funkenB(m.clone().add(v3(0, 0.15, 0)), 70, { unten: 0, v1: 12, boden: m.y });
      this.komboBlitz(0.3);
      if (ton) { this.ton('blitz', { saat: 4 }, m); this.ton('druck', {}, m); this.ton('rumpeln', { dauer: 0.8, gain: 0.5 }, m); }
      return;
    }
    this.flecken.setzen({ p: m, ring: 1, innen: 0.82, radius: t => 0.3 + R * aus(t / D), dauer: D + 0.4, glut: 2.2, glutDauer: 0.35, deck: 0.7, farbe: STIL.welle, wachsen: 0.01 });
    this.flecken.setzen({ p: m, radius: 0.5 + R * 0.4, dauer: 9, glut: 1.4, glutDauer: 1.5, farbe: STIL.fleck });
    this.staubRing(m, 18, 4 + R * 1.2, { g: 0.7, r0: 0.3 });
    this.funkenRegen(m.clone().add(v3(0, 0.15, 0)), 70, { unten: 0, v0: 3, v1: 9, l1: 1.0, schwer: 0.6, boden: m.y, breite: 0.028 });
    this.rauchWolke(m, 4, { r: 0.5, v: 0.8, hoch: 0.5, g: 0.7, boden: m.y });
    if (ton) { this.ton('druck', {}, m); this.ton('rumpeln', { dauer: 0.8, gain: 0.5 }, m); }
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
        // Lage auch nach dem Ausgehen weiterreichen: der Schweif läuft dann kurz aus (Nachlauf, blendet aus)
        const da = this.w && this.s && dt > 0;
        S.probe(zb.uhr, da ? this.w : null, da ? this.s : null, this.an && da);
        if (STIL.E.art === 'wasser') zb._blutKlinge(this.w, this.s, this.an && da, dt);   // Wasser und Blut: flüssiges Band (blutbild.js)
        else zb._klingeZugabe?.(this.w, this.s, this.an && da, dt);   // je Element Glut, Bögen, Gas oder Krumen an der Klinge (klingenbild.js)
        // (keine Glut beim normalen Hieb: Rückmeldung 09.12., der Schweif bleibt wie vorher)
        this.w = this.s = null;
      },
    };
    return sw;
  }

  // ---------- Zauber-Teile ----------
  // Feuer in der Hand: formt sich (wachsen s bis radius), folgt der Hand, bis weg gesetzt wird oder dauer um ist.
  // art: 'feuer' | 'irr' (Kette) | 'ulti'; saugen: Hitze wird angesaugt (Feuerball laden)
  handFeuer(p, { folgen = null, art = 'feuer', radius = 0.19, wachsen = 0.27, dauer = 60, saugen = false } = {}) {
    // Geladener Wurf bei Feuer und Pesthauch: kleine Glaskugel (kugelbild.js, Feuer mit Rissen im alten Volumen-Feuer)
    if (STIL.E.oel) return this._feuerHand(p, { folgen, radius, wachsen, dauer, klein: !saugen });
    if (saugen && KUGEL_ARTEN.has(STIL.E.art)) return this._kugelHand(p, { folgen, radius, wachsen, dauer });
    if (STIL.gift) return this._giftHand(p, { folgen, art, radius, wachsen, dauer, saugen });   // Pesthauch (gift.js)
    if (STIL.wasser) return this._wasserHand(p, { folgen, art, radius, wachsen, dauer, saugen });   // Schwarzwasser (wasserbild.js)
    if (STIL.erde) return this._erdHand(p, { folgen, art, radius, wachsen, dauer, saugen });       // Grabeserde (erdbild.js)
    const feuer = art === 'feuer';
    const k = this.nimm(feuer ? 'kugel' : 'marke'); k.U.tempo.value = saugen ? 2.2 : 1.6; k.form({ radius: 0.01, schweif: 0 });
    if (!feuer) k.U.kraft.value = 1.4;
    const h = { weg: false, u: 0 }, q = p.clone();
    // E1: beim Laden des Feuerballs sitzt ein schwarzer Stein mit Glutrissen im Feuer, wächst mit und dreht sich.
    // Sein Licht höchstens 6 auf 4 m (sonst färbt es Boden und Held stark rot)
    const steinArt = saugen && feuer && !STIL.blitz;
    const L = this.licht(STIL.licht, steinArt ? 4 : saugen ? 9 : 6);
    let ende = -1;
    const stein = steinArt ? this.glutB.setzen({ p: v3(0, -40, 0), groesse: 0.01, glut: 0, halt: true, leben: 99, w: v3(1.2, 2.2, 0.7) }) : null;
    if (saugen) this.ton(STIL.blitz ? 'surren' : 'glimmen', { dauer: wachsen, gain: 0.1 }, q);   // Rückmeldung 10.12.: wie das Gift-Laden
    if (feuer) this.ton('feuer', { dauer: Math.min(dauer, 2), gain: 0.05, knister: 0.05 }, q);
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen());
      if (ende < 0 && (h.weg || e.t > dauer)) ende = e.t;
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.08, 0, 1);
      const u = klemm(e.t / wachsen, 0, 1);
      const r = (0.02 + radius * (saugen ? glatt(u) : aus(u))) * zu * (1 + (saugen && u >= 1 ? 0.06 * Math.sin(e.t * 30) : 0.04 * Math.sin(e.t * 17)));
      k.gruppe.position.copy(q); k.form({ radius: Math.max(0.001, r), schweif: feuer ? 0.05 : 0 });
      if (stein) { stein.p.copy(q); stein.groesse = r * 0.6; stein.glut = (0.25 + 0.95 * u) * zu; }
      // Licht klein halten, wenn der Stein selbst glüht (der Held soll nicht rot angemalt werden)
      L.setzen(q, (saugen ? (stein ? 1 + 5 * u : 3 + 14 * u) : feuer ? 4 * u : 3 * u) * zu * this.nachtF());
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
        // Blitz: kleine Bögen springen aus der Kugel (kein Rauch)
        if (STIL.blitz && zuf() < (saugen ? 0.7 : 0.4) * u) { const d = v3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).normalize(); this.blitze.setzen(q.clone().addScaledVector(d, r * 0.8), q.clone().addScaledVector(d, r + zw(0.12, 0.35)).add(v3(zw(-0.1, 0.1), zw(-0.1, 0.1), zw(-0.1, 0.1))), { leben: 0.08, breite: 0.16, wild: 0.4, neu: [0] }); }
        if (!STIL.blitz && (saugen || feuer) && u > 0.2) for (let i = this.anzahl(e, 'r', saugen ? 30 : 8, dt); i > 0; i--) {
          this.ballen.setzen({ p: q.clone().add(v3(zw(-0.1, 0.1), 0.1, zw(-0.1, 0.1))), v: v3(0, zw(0.4, 0.9), 0), leben: zw(0.8, 1.4), groesse: [r * 0.6, r * 1.6], deck: 0.6, farbe: STIL.russ, glut: 0.4, glutAb: 2, auftrieb: 0.4, luft: 1 });
        }
      }
      if (zu <= 0) { this.gib(k); L.aus(); this.hitze(0, q, 0, 0); if (stein) this.glutB.gib(stein); h.u = 1; return false; }
    });
    return h;
  }

  // Feiner Ring um jede fliegende Kugel in der hellen Kante des Elements (beim Mitspieler im Element des Werfers):
  // so sieht man die Bälle auch weit weg und im Getümmel. Immer gleich zur Kamera, wird mit dem Abstand mitgroß (mind. ~14 px).
  _ringPool(szene) {
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), R = N / 2 - 4;
    g.strokeStyle = '#fff';
    for (const [a, b] of [[0.16, 5.5], [0.4, 2.5], [0.9, 1.2]]) { g.globalAlpha = a; g.lineWidth = b; g.beginPath(); g.arc(N / 2, N / 2, R, 0, Math.PI * 2); g.stroke(); }
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;   // klein und ohne Stufen: wird erst beim ersten Wurf hochgeladen
    this.ringe = Array.from({ length: 10 }, () => {
      const r = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 }));
      r.renderOrder = 32; r.position.set(0, -480, 0); r.userData.frei = true; szene.add(r);   // sichtbar bis bereit(): Shader mit bauen
      return r;
    });
  }
  _ballRing(folgen, h, radius) {
    const r = folgen && h && this.ringe.find(x => x.userData.frei);
    if (!r) return;
    const E = this.element;
    r.userData.frei = false; r.visible = true; r.material.color.set(E.kanteHell ?? E.kante); r.material.opacity = 0;
    const weg = () => { r.visible = false; r.userData.frei = true; r.position.set(0, -480, 0); return false; };
    let start = null, flug = -1;   // erst sichtbar, wenn die Kugel fliegt (2,5 m vom Start), nicht wenn der Arm sie beim Ausholen mitreißt
    this.lauf((e, dt) => {
      if (h.weg || (h.u ?? 0) >= 1 || e.t > 14) return weg();
      const p = folgen(); if (!p) return weg();
      start ??= p.clone(); if (flug < 0 && p.distanceTo(start) > 2.5) flug = e.t;
      r.position.copy(p);
      const d = this.kam ? this.kam.position.distanceTo(p) : 6;
      r.scale.setScalar(Math.max(radius * 1.9, d * 0.026));
      r.material.opacity = flug < 0 ? 0 : 0.55 * glatt((e.t - flug) / 0.12) * glatt((d - 1) / 1.5);
    });
  }

  // Fliegende Kugel: Bild je Element (_geschossBild) und dazu der feine Ring
  geschoss(p, o = {}) {
    const h = this._geschossBild(p, o);
    this._ballRing(o.folgen, h, o.radius ?? 0.2);
    return h;
  }
  // Fliegende Kugel aus schwarzem Feuer: folgt der Spiel-Kugel, Schweif wächst, Funken und Ruß bleiben zurück
  _geschossBild(p, { folgen = null, radius = 0.2, gross = false } = {}) {
    // Geladener Wurf bei Feuer und Pesthauch fliegt als Glaskugel (kugelbild.js)
    if (STIL.E.oel) return this._feuerFlug(p, { folgen, radius, klein: !gross });
    if (gross && KUGEL_ARTEN.has(STIL.E.art)) return this._kugelFlug(p, { folgen, radius });
    if (STIL.gift) return this._giftGeschoss(p, { folgen, radius, gross });
    if (STIL.wasser) return this._wasserGeschoss(p, { folgen, radius, gross });
    if (STIL.erde) return this._erdGeschoss(p, { folgen, radius, gross });
    const k = this.nimm('kugel'); k.U.tempo.value = gross ? 2.2 : 1.6;
    const h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), dir = v3(0, 0, 1), blick = v3();
    // E1: der große Ball fliegt als Glutbrocken, der schneller dreht; zieht eine lange Rußspur und zerbricht beim Einschlag
    const stein = gross && !STIL.blitz ? this.glutB.setzen({ p: p.clone(), groesse: radius * 0.6, glut: 1.25, halt: true, leben: 99, w: v3(7, 3, 9) }) : null;
    const L = this.licht(STIL.licht, stein ? 4 : gross ? 9 : 7);
    let start = null;
    // Feuer: Wurf aus der Datei (10.12., Bass drin), dann ohne Wusch und Fauchen; sonst die gebauten Töne
    if (!(STIL.E.art === 'feuer' && toeneDatei.spiele('feuer_wurf', { p: q, pegel: gross ? 1 : 0.65 }))) {
      this.ton('wusch', { schwer: gross ? 0.85 : 0.25, dauer: gross ? 0.32 : 0.2 }, q);
      this.ton('feuer', { dauer: gross ? 0.6 : 0.35, gain: gross ? 0.08 : 0.06, knister: 0.05 }, q);
    }
    this.lauf((e, dt) => {
      if (h.weg || e.t > 6) {
        this.gib(k); L.aus(); if (gross) this.hitze(0, q, 0, 0); h.u = 1;
        if (stein) {
          this.glutB.gib(stein);
          const ri = start ? q.clone().sub(start).setY(0).normalize() : v3();
          for (let i = 0; i < 7; i++) { const w = zuf() * 6.28; this.glutB.setzen({ p: q.clone().add(v3(0, 0.15, 0)), v: v3(Math.cos(w) * zw(2, 4.5), zw(2.5, 5), Math.sin(w) * zw(2, 4.5)).addScaledVector(ri, 1.5), groesse: zw(0.035, 0.09), glut: 1.4, abkuehlen: zw(0.5, 0.8), leben: zw(3, 4.5), sinken: 0.7, boden: this._bodenY(q.x, q.z, q.y - 1) }); }
        }
        return false;
      }
      alt.copy(q); if (folgen) q.copy(folgen());
      if (!start) start = q.clone();
      const d = blick.subVectors(q, alt); if (d.lengthSq() > 1e-6) dir.copy(d).normalize();
      k.gruppe.position.copy(q); k.gruppe.lookAt(blick.copy(q).add(dir));
      k.form({ radius, schweif: gross ? Math.min(2.4, 0.4 + e.t * 12) : Math.min(1.3, 0.3 + e.t * 10) });
      L.setzen(q, (stein ? 6 : gross ? 16 : 8) * this.nachtF());
      if (gross) this.hitze(0, q, 0.9, 0.8);
      for (let i = this.anzahl(e, 'f', gross ? 200 : 120, dt); i > 0; i--) {
        const s = gross ? 0.3 : 0.1;
        this.funken.setzen({ p: q.clone().add(v3(zw(-s, s), zw(-s, s), zw(-s, s))), v: v3(zw(-1.5, 1.5), zw(0, 2), zw(-1.5, 1.5)), leben: zw(0.4, gross ? 0.9 : 0.7), farbe: this.funkeFarbe(0.4), breite: 0.016, schwer: 0.3, luft: 2.5 });
      }
      if (stein) {
        stein.p.copy(q);
        // lange Rußspur: dichte Ballen auf der ganzen Strecke seit dem letzten Bild (alle 12 cm), bleiben stehen und quellen auf
        const weg = q.distanceTo(alt), m = Math.min(6, Math.max(1, Math.round(weg / 0.34)));
        for (let i = 0; i < m; i++) {
          const o = alt.clone().lerp(q, (i + zuf()) / m).add(v3(zw(-0.08, 0.08), zw(-0.08, 0.08), zw(-0.08, 0.08)));
          this.feuerballen.setzen({ p: o, v: dir.clone().multiplyScalar(4).add(v3(zw(-0.4, 0.4), zw(0, 0.7), zw(-0.4, 0.4))), leben: zw(0.35, 0.6), groesse: [radius * 0.5, radius * zw(1.1, 1.6)], kraft: 1, von: 0.16, auftrieb: 1.2, luft: 3 });
          if (zuf() < 0.5) this.ballen.setzen({ p: o, v: v3(zw(-0.15, 0.15), zw(0.05, 0.3), zw(-0.15, 0.15)), leben: zw(1.0, 1.8), groesse: [radius * 0.35, radius * zw(1.0, 1.4)], deck: 0.35, farbe: STIL.russ, glut: 0.3, glutAb: 5, auftrieb: 0.15, luft: 2.2, warte: 0.15 });
        }
      } else for (let i = this.anzahl(e, 'r', gross ? 40 : 14, dt); i > 0; i--) this.ballen.setzen({ p: q.clone(), v: v3(zw(-0.3, 0.3), zw(0.2, 0.6), zw(-0.3, 0.3)), leben: zw(0.9, 1.6), groesse: gross ? [0.25, 0.7] : [0.1, 0.35], deck: 0.65, farbe: STIL.russ, glut: 0.15, glutAb: 3, auftrieb: 0.3, luft: 1.2 });
    });
    return h;
  }

  // Einschlag der Feuerkugel (klein) oder des Feuerballs (gross). boden: Bodenpunkt darunter (oder null),
  // brand: so viele Sekunden brennt der Boden nach (Feuerball)
  einschlag(p, r, { gross = false, radius = 1.8, boden = null, brand = 0 } = {}) {
    if (STIL.gift) return this._giftEinschlag(p, r, { gross, radius, boden });   // Gasbombe: die Wolke setzt waffen.js (giftWolke)
    if (STIL.wasser) return this._wasserEinschlag(p, r, { gross, radius, boden });   // Flutkugel: Krone, Ringwelle, Pfütze (Stoß und Nässe: waffen.js)
    if (STIL.erde) return this._erdEinschlag(p, r, { gross, radius, boden });       // Felsbrocken: Aufschlag, rollt rollen m weiter (rollWeg)
    const by = boden ? boden.y : -1e9;
    if (!gross) {
      const s = klemm(radius / 1.8, 0.7, 1.4) * 1.2;   // im Spiel steht die Kamera weiter weg als in der Ansicht
      if (STIL.E.oel) return this._feuerTreffer(p, r, { s, boden, by });
      this.explosion('expl', p.clone().addScaledVector(r, -0.15), 0.62 * s, 1.5, { rauch: 1.5, schnell: 9, steigen: 0.6 });
      this.blitzLicht(p.clone().addScaledVector(r, -0.4), STIL.licht, 60, 4.5, 10);
      this.funkenRegen(p, 50, { richtung: r.clone().negate().setY(0.3), buendel: 0.35, v0: 3, v1: 10, boden: by, breite: 0.03 });
      this.rauchWolke(p, 2, { r: 0.4, v: 0.6, hoch: 0.6, g: 0.8, deck: 0.6, glut: 0.15, warte: 0.5, boden: by });
      if (boden && p.y - boden.y < 1.2) this.flecken.setzen({ p: boden, radius: 0.9 * s, dauer: 8, glut: 1.4, glutDauer: 2, farbe: STIL.fleck });
      if (!(STIL.E.art === 'feuer' && toeneDatei.spiele('feuer_einschlag', { p, pegel: 0.6 }))) { this.ton('treffer', { wucht: 0.55 }, p); this.ton('puff', { gain: 0.3 }, p); this.ton('knistern', { n: 8, dauer: 0.7, gain: 0.12 }, p); }
      return;
    }
    const s = klemm(radius / 3.5, 0.9, 1.9);   // Rückmeldung 11.12.: Einschlag viel größer (vorher radius / 5, höchstens 1,35)
    const amBoden = boden && p.y - boden.y < 2.5;
    const b = amBoden ? v3(p.x, boden.y, p.z) : p.clone().setY(p.y - 0.55 * s);
    if (STIL.E.oel) return this._feuerEinschlag(p, r, { s, b, amBoden, by, brand });
    this.explosion('expl', b.clone().add(v3(0, 0.55 * s, 0)), 1.6 * s, 2.3, { rauch: 1.5, schnell: 7, wachsen: 0.5, steigen: 1.2 });
    this.bei(0.25, () => this.explosion('expl', b.clone().add(v3(0, 1.1 * s, 0)), 1.2 * s, 3.2, { rauch: 1.5, kraft: 0.6, schnell: 4, wachsen: 0.8, steigen: 3.0 }));
    this.hitze(1, b.clone().setY(b.y + 1.2), 2.2, 1);
    this.lauf(e => { this.hitze(1, b.clone().setY(b.y + 1.2 + e.t * 0.5), 2.2, Math.max(0, 1 - e.t / 3)); if (e.t > 3) { this.hitze(1, b, 0, 0); return false; } });
    for (let i = 0; i < 6; i++) this.ballen.setzen({ p: b.clone().add(v3(zw(-0.8, 0.8) * s, zw(0.8, 1.8) * s, zw(-0.8, 0.8) * s)), v: v3(zw(-0.4, 0.4), zw(1.2, 2.2), zw(-0.4, 0.4)), leben: zw(3, 5),
      groesse: [zw(0.5, 0.8) * s, zw(1.3, 2.0) * s], deck: 0.6, farbe: STIL.russ, glut: 0.1, glutAb: 1.5, auftrieb: 0.3, luft: 0.6, warte: zw(0.9, 1.8), ein: 0.6, boden: by });
    this.blitzLicht(b.clone().add(v3(0, 1, 0)), STIL.licht, 140, 2.6, 18);
    this.nachbild?.stoss(0.3);
    this.funkenRegen(b.clone().add(v3(0, 0.3, 0)), 180, { v0: 4, v1: 15, l1: 1.8, schwer: 0.55, unten: 0.05, boden: by, breite: 0.032 });
    if (amBoden) {
      this.staubRing(b, 26, 9 * s, { g: 1.1 * s, r0: 0.6 });
      this.flecken.setzen({ p: b, radius: 3.1 * s, dauer: 14, glut: 1.6, glutDauer: 5, farbe: STIL.fleck });
      this.bodenFlammen(b, 5, 0.4 * s, 2.2 * s, Math.max(1.5, brand + 1));
      const dauer = Math.max(1.5, brand + 1), L = this.licht(STIL.licht, 7);
      this.lauf(e => { L.setzen(b.clone().add(v3(0, 0.6, 0)), 6 * this.nachtF() * (1 - glatt((e.t - dauer + 1.5) / 1.5)) * (0.8 + 0.2 * Math.sin(e.t * 17) * Math.sin(e.t * 7.3))); if (e.t > dauer) { L.aus(); return false; } });
    }
    // Feuerball: Einschlag aus der Datei (10.12., Bass drin), dann ohne Treffer/Druck/Rumpeln; Knistern nach 0,7 s bleibt
    if (STIL.E.art === 'feuer' && toeneDatei.spiele('feuerball_einschlag', { p: b })) toeneDatei.spiele('feuer_knistern', { p: b, nach: 0.7, pegel: 0.8 });
    else { this.ton('treffer', { wucht: 1.4 }, b); this.ton('druck', {}, b); this.ton('rumpeln', { dauer: 1.5, gain: 0.8 }, b); this.ton('feuer', { dauer: 4.5, gain: 0.07, knister: 0.08 }, b); }
  }

  // Kette (Q): Blitz aus schwarzem Feuer springt Punkt für Punkt (punkte[0] = Hand), an jedem Ziel ein Einschlag,
  // danach kreist eine Glut um das Ziel (ziele[i].folgen liefert seine Brust)
  kette(punkte, { ziele = [] } = {}) {
    if (STIL.E.blut) return this._blutKette(punkte, { ziele });   // Blut: Fäden springen von Ziel zu Ziel (blutbild.js)
    const h = { weg: false, u: 0 }; let offen = 0;
    for (let i = 1; i < punkte.length; i++) {
      this.bei((i - 1) * 0.07, () => {
        const a = punkte[i - 1].clone(), b = punkte[i].clone().add(v3(zw(-0.05, 0.05), zw(0, 0.2), 0));
        if (STIL.blitz) {
          this.blitze.setzen(a, b, { leben: 0.5, breite: i === 1 ? 1.2 : 1, wild: 0.16 });
          this.blitzLicht(b, STIL.hell, 60, 7, 10); this.blitzLicht(a.clone().lerp(b, 0.5), STIL.licht, 10, 14, 9);
          this.lauf(e => { this.blitzHell = Math.max(this.blitzHell, 0.6 * Math.exp(-e.t * 18)); if (e.t > 0.25) return false; });
          this.ton('blitz', { saat: i, pan: 0 }, b);
          this.funkenRegen(b, 28, { v0: 2, v1: 8, schwer: 0.4, l1: 0.8 });
          this.explosion('expl', b, 0.42, 0.9, { rauch: 1.4, schnell: 12, wachsen: 0.3 });
        } else {
          // Feuer: eine Flammenpeitsche schießt von Ziel zu Ziel und verbrennt vom Anfang her
          this._feuerPeitsche(a, b, i === 1 ? 1 : 0.8);
          if (STIL.E.oel) this._oelStrang(a, b, i === 1 ? 1 : 0.85);
          this.bei(0.07, () => {
            this.blitzLicht(b, STIL.licht, 7, 3, 14);
            if (!(STIL.E.art === 'feuer' && toeneDatei.spiele('feuer_kette', { p: b }))) this.ton('blitz', { saat: i, pan: 0 }, b);
            const ri = b.clone().sub(a).normalize();
            for (let j = 0; j < 14; j++) { const d = ri.clone().multiplyScalar(0.8).add(v3(zw(-1, 1), zw(-0.7, 1), zw(-1, 1))).normalize(); this.funken.setzen({ p: b.clone().addScaledVector(d, 0.1), v: d.multiplyScalar(zw(3, 7)), leben: zw(0.1, 0.2), farbe: STIL.funken, breite: 0.018, schwer: 0.2, luft: 4 }); }
            this.funkenRegen(b, 14, { v0: 1.5, v1: 5, schwer: 0.6, l1: 0.7 });
            if (STIL.E.oel) { this.explosion('expl', b, 0.7, 1, { rauch: 1.4, steigen: 0.5 }); return; }
            for (let j = 0; j < 4; j++) this.feuerballen.setzen({ p: b.clone().addScaledVector(ri, 0.1), v: ri.clone().multiplyScalar(zw(0.4, 1.8)).add(v3(zw(-0.8, 0.8), zw(0.2, 1.4), zw(-0.8, 0.8))), leben: zw(0.35, 0.65), groesse: [0.1, zw(0.3, 0.5)], kraft: 1.1, von: 0.08, auftrieb: 1.6, luft: 3 });
          });
        }
        const z = ziele[i - 1]; if (!z) return;
        offen++;
        const w = this.nimm('marke'); w.form({ radius: 0.07, schweif: 0 }); w.U.kraft.value = 1.5;
        const L = this.licht(STIL.licht, 4), mitte = b.clone();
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

  // Flammenpeitsche: brennende Ballen auf einem leicht durchhängenden Bogen von a nach b, der Kopf läuft in 0,07 s durch,
  // Funken bleiben zurück (ohne Glutfaden: die gerade helle Linie mitten im Feuer sah nach Laser aus)
  _feuerPeitsche(a, b, st = 1) {
    const len = a.distanceTo(b), ri = b.clone().sub(a).normalize(), quer = v3().crossVectors(ri, v3(0, 1, 0)).normalize();
    const durch = 0.06 + len * 0.02, seite = zw(-1, 1) * len * 0.035, n = Math.min(28, Math.max(7, Math.round(len / 0.2)));
    for (let i = 0; i < n; i++) {
      const u = (i + zuf()) / n, w = u * (1 - u) * 4;
      const p = a.clone().lerp(b, u).addScaledVector(quer, Math.sin(u * 7) * seite * w + zw(-0.03, 0.03)); p.y -= durch * w * 0.8;
      const dick = (0.09 + 0.11 * Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.6)) * st * zw(0.8, 1.25);
      this.feuerballen.setzen({ p, v: ri.clone().multiplyScalar(zw(1, 3)).add(v3(zw(-0.3, 0.3), zw(0.1, 0.8), zw(-0.3, 0.3))), leben: zw(0.28, 0.5), groesse: [dick * 0.7, dick * zw(1.7, 2.6)], kraft: 1.1, von: 0.1, auftrieb: 2.2, luft: 3, warte: 0.07 * u });
      if (i % 2) this.funken.setzen({ p: p.clone(), v: ri.clone().multiplyScalar(zw(1, 4)).add(v3(zw(-1, 1), zw(0, 1.6), zw(-1, 1))), leben: zw(0.3, 0.7), farbe: this.funkeFarbe(0.4), breite: 0.012, schwer: 0.25, luft: 2.4 });
    }
  }

  // Glutring (E): Wand aus schwarzem Feuer läuft als Ring bis radius m nach außen, Brandring mit Glutrissen,
  // Staub vor der Front, schwarzer Rauch steigt auf
  glutring(mitte, { radius = 6 } = {}) {
    if (STIL.E.blut) return this._blutRing(mitte, { radius });   // Blut: Ringwelle mit Spritzkrone (blutbild.js)
    const RMAX = radius, DAUER = 0.55, AUSKLANG = 1.1, m = mitte.clone();
    const ring = this.nimm('ring'); ring.gruppe.position.copy(m);
    this.blitzLicht(m.clone().add(v3(0, 3, 0)), STIL.licht, 30, 3.5, 12);
    this.nachbild?.stoss(0.3);
    const L = this.licht(STIL.licht, 14);
    this.funkenRegen(m.clone().add(v3(0, 0.25, 0)), 80, { r0: 1.0, richtung: v3(0, 1, 0), buendel: 0.25, unten: 0.0, v0: 1.5, v1: 9, l1: 1.2, schwer: 0.35, luft: 1.2, boden: m.y });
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
    if (!(STIL.E.art === 'feuer' && toeneDatei.spiele('glutring', { p: m }))) { this.ton('druck', {}, m); this.ton('wusch', { schwer: 0.95, dauer: 0.5 }, m); this.ton('feuer', { dauer: 1.6, gain: 0.1, knister: 0.06 }, m); }
  }

  // ---------- Ulti „Schwarzes Feuer“ ----------
  // held.folgen: Fußpunkt des Helden; mitte: Bodenpunkt am Fadenkreuz; ziele: [{ folgen (Brust) }] im Wirkkreis.
  // Zeiten (s ab Start): frost = Welt friert ein (Riss im Clip), kerbe/kerbeAb = Kerben je Ziel, los = Entladung (Ruck),
  // welle = Tempo der Druckwelle (m/s). Auftakt am Helden, Kranz aus schwarzen Flammen, dann bricht es bei mitte los.
  // Bei Dunklen Blitzen (Gewitter): Auftakt mit Lichtenberg-Figur und Bodenbögen, im Einfrieren wächst über mitte eine
  // Gewitterzelle, drei Blitze hängen in der Luft, am Helden kriechen Bögen hoch; die Einschläge setzt waffen.js (blitzEinschlag).
  // Pesthauch (Pestwolke): im Einfrieren wird Gas in einen Kern über der Hand gesogen (hand.folgen, sonst 1,95 m über dem Fuß),
  // beim Ruck rollt ein Schwall zur Mitte, 0,22 s später Ausbruch und Wolke (E.zauber.f: dauer, wind); sie liegt an Z.h.wolke.
  ulti(mitte, { held = null, hand = null, ziele = [], r = 10, frost = 0.47, kerbe = 1.0, kerbeAb = 0.24, los = 2.93, welle = 26, gewitter = 3, nach = [0.18, 0.4] } = {}) {
    const M = mitte.clone(), fuss = () => (held?.folgen ? held.folgen() : M);
    const Z = { aura: [], marken: [], entladen: false, h: { weg: false, u: 0, wolke: null } };
    const F0 = fuss().clone(), BL = STIL.blitz, GI = STIL.gift, WA = STIL.wasser, ER = STIL.erde, Ein = STIL.E.einfrieren, LEISE = GI || WA || ER;
    const handP = () => (hand?.folgen ? hand.folgen().clone() : fuss().clone().add(v3(0, 1.95, 0)));
    // Auftakt: Glutstoß an den Füßen, Staub und Funken fliegen los (und bleiben gleich mitten in der Luft hängen)
    this.ton('oeffnen', {}, F0);
    this.blitzLicht(F0.clone().add(v3(0, 1.25, 0)), STIL.licht, 10, 4, 6);
    if (!ER) this.funkenRegen(F0.clone().add(v3(0, 0.3, 0)), 60, { v0: 2, v1: 7, l0: 1.5, l1: 3, unten: 0.1, schwer: 0.4, luft: 1.2, boden: F0.y });
    if (!LEISE) this.staubRing(F0, 22, 5, { g: 0.8, r0: 0.3 });   // Gift/Wasser/Erde: Gasring, Ringwelle bzw. Erdring ersetzt den grauen Staub
    if (BL) { this._figur(F0, 2.2, { glut: 1.5, glutDauer: 0.7, dauer: 6 }); this._bodenBoegen(F0, 5, 1.2, 2.2, { breite: 0.5, leben: 0.25 }); this.ton('blitz', { saat: 1 }, F0); }
    else if (GI) { this._gasStoss(F0, 22, 3.5, { l0: 1.2, l1: 2.2, g: 0.8 }); this.ton('blubb', { gain: 0.4 }, F0); }
    else if (WA) this._flutAuftakt(F0);
    else if (ER) this._grabAuftakt(F0);
    else this.flecken.setzen({ p: F0, ring: 1, innen: 0.8, radius: tt => 0.4 + 2.6 * aus(tt / 0.5), dauer: 0.9, glut: 3, glutDauer: 0.6, deck: 0.5, farbe: STIL.fleck, wachsen: 0.01 });
    const glutL = this.licht(Ein.heldLicht, 5), kanteL = this.licht(Ein.heldKante, 3);
    this.bei(frost, () => {
      this.ton('stille'); this.ton('pochen'); this.ton('feuer', { dauer: 2.2, gain: 0.05 }); this.ton('laden', { dauer: los - frost, gain: 0.22 });
      if (BL) {
        // Figur unter dem Helden glüht, Leitpfade kriechen über den Boden zu jedem Ziel (Rückschlag)
        this._figur(fuss().clone(), 1.8, { glut: 1.6, glutDauer: los - frost + 1, dauer: los - frost + 6 });
        this._leitStart(fuss().clone(), ziele, Z);
        return;
      }
      if (GI) { this._pestSog(handP, Z, los - frost); return; }   // Gift: kein Bodenriss, keine Flammen
      if (WA) { this._flutFrost(Z, fuss().clone(), M, r, handP, los - frost); return; }   // Wasser: Wand wächst hinter der Mitte (Sturzflut)
      if (ER) { this._grabFrost(Z, fuss, los - frost); return; }   // Erde: Steine heben sich und kreisen um den Helden (Grabeinsturz)
      // Boden unter dem Helden reißt glühend auf, schwarze Flammen steigen im Kreis um ihn auf, über ihm wächst die schwarze Sonne
      if (STIL.E.oel) this._schwarzeSonne(Z, fuss, M, los - frost);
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
      // Ulti-Ton aus Datei je Element (Bass drin): Feuer hier, die anderen in ihrem Los (_pestLos, _flutLos, _grabLos, _rueckschlagLos)
      const uf = BL ? 'blitz_ulti' : GI ? 'gift_ulti' : WA ? 'wasser_ulti' : ER ? 'erde_ulti' : 'feuer_ulti';
      if (!(uf === 'feuer_ulti' ? this.datei(uf, { p: M }) : toeneDatei.hat(uf))) { this.ton('treffer', { wucht: 1.6 }, M); this.ton('druck', {}, M); this.ton('aufriss', {}, M); this.ton('rumpeln', { dauer: 2.2, gain: 0.9 }, M); }
      // Review 3.3: beim Blitz liegt die Entladung auf den Zielen, kein Vollbild-Weiß
      // Gift: kein Vollbild-Weiß (Gas leuchtet nicht), Licht klein, sonst färbt es nachts den ganzen Boden
      this.nachbild?.blitz(BL || GI || LEISE ? 0.15 : 0.7); this.nachbild?.stoss(BL ? 0.3 : ER ? 0.6 : GI || WA ? 0.5 : 1);
      this.wackeln(22, M);
      if (!ER) this.blitzLicht(M.clone().add(v3(0, 1.4, 0)), STIL.hell, LEISE ? 14 : 90, 4, LEISE ? 8 : 20);   // Erde leuchtet nicht
      if (GI) { for (const mk of Z.marken) this.gib(mk.m); this._pestLos(Z, M, r, handP()); return; }   // Gift: Schaden und Stapel aus waffen.js
      if (WA) { for (const mk of Z.marken) this.gib(mk.m); this._flutLos(Z); return; }   // Wasser: Treffer über Z.h.flut.zeit(d) in waffen.js
      if (ER) { for (const mk of Z.marken) this.gib(mk.m); this._grabLos(Z, M, r, ziele); return; }   // Erde: Gruben und Einsinken über Z.h.grab.zeit(i) in waffen.js
      if (BL) { for (const mk of Z.marken) this.gib(mk.m); this._rueckschlagLos(Z, fuss().clone(), { nach }); return; }   // Blitz: Schaden kommt aus waffen.js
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
          this.rauchWolke(bp, STIL.E.oel ? 2 : 5, { r: 0.35, v: 1.4, hoch: 1.1, l0: 1.8, l1: 3.2, deck: STIL.E.oel ? 0.4 : 0.75 });
          this.brennen(mk.z, 4);
          this.ton('treffer', { wucht: 1.1 }, bp);
        });
      }
      // Säule aus schwarzem Feuer in der Mitte, darüber Rauch, am Boden Brandfleck und Flammen
      if (STIL.E.oel) { this._sonneLos(M, r, welle); return; }
      this.bei(0.22, () => {
        this.explosion('gross', M.clone().add(v3(0, 1.2, 0)), 2.6, 3.2, { rauch: 1.6, kraft: 1.15, schnell: 7, wachsen: 0.6, steigen: 2.6 });
        const s = this.nimm('saeule'); s.gruppe.position.copy(M); s.U.kraft.value = 1.6;
        this.lauf(e => { const st = aus(e.t / 0.3) * (1 - glatt((e.t - 1.6) / 1.4)); s.form({ radius: 0.5 + 0.7 * st, hoehe: 0.2 + 5.2 * st }); this.hitze(1, M.clone().setY(M.y + 2), 2.6, st); if (e.t > 3) { this.gib(s); this.hitze(1, M, 0, 0); return false; } });
        this.funkenRegen(M.clone().setY(M.y + 0.5), 200, { v0: 5, v1: 18, l1: 2.2, schwer: 0.5, luft: 1.2, unten: 0.2, breite: 0.035, auftrieb: 1.5, boden: M.y });
        this.rauchWolke(M.clone().setY(M.y + 2.5), 6, { r: 1.4, v: 2.5, hoch: 2.2, l0: 3.5, l1: 6, g: 1.8, deck: 0.8, warte: 0.5, boden: M.y });
        this.flecken.setzen({ p: M, radius: 4.2, dauer: 14, glut: 1.8, glutDauer: 5, farbe: STIL.fleck, wachsen: 0.25 });
        this.bodenFlammen(M, 5, 1.2, 3.6);
      });
    });
    // je Bild: Flammen-Kranz, Glut-Spirale am Helden, Lichter, Hitzeflimmern, Kerben pulsieren
    this.lauf(e => {
      const t = e.t, f = fuss();
      const lk = !Z.entladen ? glatt((t - frost) / 0.3) : 1 - glatt((t - los) / 0.5);
      // Gift: kein glühender Riss am Boden, also Licht höher und schwächer (sonst heller Fleck unter den Füßen)
      glutL.setzen(v3(f.x, f.y + (LEISE ? 0.7 : 0.06), f.z), (LEISE ? 0.9 : 2.6) * lk * (0.85 + 0.15 * Math.sin(this.uhr * 23)));
      // Kantenlicht nah hinter dem Rücken, kurze Reichweite: Rand am Helden ohne hellen Bodenfleck im Einfrieren (vorher 7 m, 1,4 m hinter, 2,1 m hoch)
      if (this.kam) { const hinter = v3(f.x - this.kam.position.x, 0, f.z - this.kam.position.z).normalize(); kanteL.setzen(v3(f.x + hinter.x * 0.9, f.y + 1.9, f.z + hinter.z * 0.9), 14 * lk * this.nachtF()); }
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
        if (!LEISE) this.hitze(2, v3(f.x, f.y + 1.1, f.z), 1.3, 0.9);
        // Gift: dünne giftige Fäden steigen langsam statt Funken-Spirale
        if (GI) { if (zuf() < 0.6) { const w = zuf() * 6.28, rr = zw(0.3, 0.9); this.funkenH.setzen({ p: v3(f.x + Math.cos(w) * rr, f.y + zw(0, 0.3), f.z + Math.sin(w) * rr), v: v3(0, zw(0.4, 0.8), 0), leben: zw(1.2, 2), farbe: STIL.funken.map(x => x * 0.6), breite: 0.008, schwer: -0.08, luft: 0.6, streck: 0.06 }); } }
        else if (!WA && !ER) for (let i = 0; i < 3; i++) { const w = zuf() * 6.28, rr = zw(0.3, 0.9); this.funkenH.setzen({ p: v3(f.x + Math.cos(w) * rr, f.y + zw(0, 0.4), f.z + Math.sin(w) * rr), v: v3(-Math.sin(w) * 1.6, zw(1.2, 2.6), Math.cos(w) * 1.6), leben: zw(0.8, 1.6), farbe: this.funkeFarbe(0.5), breite: zw(0.01, 0.022), schwer: -0.05, luft: 0.6, auftrieb: 0.8 }); }
        // Feuer: dunkler Rauch kriecht am Helden hoch; Blitz: Bögen vom Boden in den Körper (Held-Zeit)
        if (BL && zuf() < 0.55) { const w = zuf() * 6.28, rr = zw(0.5, 0.9); this.blitze.setzen(v3(f.x + Math.cos(w) * rr, f.y + 0.03, f.z + Math.sin(w) * rr), koerperPunkt(v3(f.x, f.y + 1.15, f.z)), { leben: 0.12, breite: 0.3, wild: 0.35, neu: [0] }); }
        if (GI && zuf() < 0.35) { const w = zuf() * 6.28; this._gas(v3(f.x + Math.cos(w) * 0.9, f.y + 0.1, f.z + Math.sin(w) * 0.9), { b: this.ballenH, v: v3(Math.cos(w) * 0.3 - Math.sin(w) * 0.6, zw(0.25, 0.6), Math.sin(w) * 0.3 + Math.cos(w) * 0.6), leben: zw(1.2, 2), groesse: [0.15, 0.45], deck: 0.38, glut: 0.35, glutAb: 2, auftrieb: 0.2, luft: 0.8, ein: 0.12 }); }   // Gift: weiter weg und dünner, sonst wirken die Beine grün angemalt
        if (!BL && !LEISE && zuf() < 0.35) { const w = zuf() * 6.28; this.ballenH.setzen({ p: v3(f.x + Math.cos(w) * 0.55, f.y + 0.15, f.z + Math.sin(w) * 0.55), v: v3(-Math.sin(w) * 0.7, zw(0.7, 1.3), Math.cos(w) * 0.7), leben: zw(1.2, 2), groesse: [0.15, 0.5], deck: 0.5, farbe: STIL.russ, glut: 0.5, glutAb: 2, auftrieb: 0.5, luft: 0.8 }); }
        for (const mk of Z.marken) { const st = 0.8 + 0.2 * Math.sin((this.uhr - mk.t0) * 14); mk.m.form({ radius: 0.05 + 0.05 * glatt((this.uhr - mk.t0) / 0.25) * st, schweif: 0 }); }
      } else if (Z.entladen && !LEISE) this.hitze(2, v3(f.x, f.y + 1.1, f.z), 1.3, Math.max(0, 0.9 - (t - los) * 1.5));
      if (Z.h.weg && !Z.entladen) { for (const a of Z.aura) this.gib(a.f); for (const mk of Z.marken) this.gib(mk.m); if (Z.kern) { this.gib(Z.kern); Z.kern = null; } if (WA) this._flutAbbruch(Z); if (ER) this._grabAbbruch(Z); glutL.aus(); kanteL.aus(); return false; }
      if (t > los + (BL ? gewitter + 1 : 3.5)) { glutL.aus(); kanteL.aus(); Z.h.u = 1; return false; }
    });
    return Z.h;
  }

  // ---------- Dunkle Blitze (Effekte-Paket „Zweites Element“) ----------
  // Helfer (nicht gespiegelt): Strahl (Welt-Zeit, held: Held-Zeit), kurzer Bogen (höchstens 0,9 m), Figur am Boden, Funken
  _strahl(a, b, o = {}) { return (o.held ? this.blitze : this.blitzeW).setzen(a, b, { leben: o.leben ?? 0.3, breite: o.breite ?? 1, wild: o.wild ?? 0.2, neu: o.neu ?? [0, 0.06, 0.15] }); }
  _bogen(a, b, o = {}) { const d = a.distanceTo(b); if (d > 0.9) b = a.clone().lerp(b, 0.9 / d); return (o.held ? this.blitze : this.blitzeK).setzen(a, b, { leben: o.leben ?? 0.14, breite: o.breite ?? 0.24, wild: 0.38, neu: o.neu ?? [0] }); }
  _figur(p, r, o = {}) { this.figuren.setzen({ p: p.clone(), radius: r, dauer: o.dauer ?? 9, glut: o.glut ?? 1, glutDauer: o.glutDauer ?? 1.4 }); }
  _funkenB(p, n, o = {}) { this.funkenRegen(p, n, { v0: 3, v1: 11, l0: 0.12, l1: 0.55, schwer: 0.35, breite: 0.016, glutAnteil: 0.25, ...o }); }
  _bodenBoegen(m, n, r0, r1, o = {}) {
    for (let i = 0; i < n; i++) {
      const w = i / n * Math.PI * 2 + zw(-0.2, 0.2), r = zw(r0, r1);
      this._strahl(v3(m.x, m.y + 0.08, m.z), v3(m.x + Math.cos(w) * r, m.y + 0.04, m.z + Math.sin(w) * r), { breite: o.breite ?? 0.6, leben: o.leben ?? 0.34, wild: 0.16, neu: [0, 0.08, 0.17] });
    }
  }
  _blitzKnall(p, st = 1) {
    this.blitzLicht(p, STIL.hell, 200 * st, 3, 15);
    this.komboBlitz(0.45 * st);
    this.lauf(e => { this.blitzHell = Math.max(this.blitzHell, 0.8 * st * Math.exp(-e.t * 14)); if (e.t > 0.3) return false; });
    this.wackeln(5 * st, p);
    this.bei(zw(0.25, 0.7), () => this.ton('rumpeln', { dauer: 1.4, gain: 0.5 * st }, p));
  }

  // Ein Blitz von a nach b (o: breite, leben, neu, wild); Welt-Zeit
  blitz(a, b, o = {}) { this._strahl(a.clone(), b.clone(), o); }
  // Lichtenberg-Figur am Bodenpunkt p
  figur(p, r = 1.5, o = {}) { this._figur(p, r, o); }
  // Funke (Links tippen): trifft sofort; a = Hand, b = Ziel. ende: ohne Ziel Funken am Aufschlag
  funke(a, b, { ende = false } = {}) {
    this._strahl(a.clone(), b.clone(), { breite: 0.75, leben: 0.24, neu: [0, 0.05] });
    this.blitzLicht(a, STIL.funke, 25, 8, 5); this._funkenB(a, 10, { v1: 5, l1: 0.3 });
    if (ende) { this.blitzLicht(b, STIL.hell, 40, 8, 6); this._funkenB(b, 24, { v1: 7 }); }
    this.ton('blitz', { saat: 1 + Math.floor(zuf() * 9), pan: 0 }, a);
  }
  // Blitztreffer am Körper (p = Brust): Licht, Funken, zwei Bögen über den Körper, Knistern
  blitzTreffer(p, st = 1) {
    this.blitzLicht(p, STIL.hell, 70 * st, 5, 8);
    this._funkenB(p, Math.round(26 * st));
    for (let i = 0; i < 2; i++) this._bogen(koerperPunkt(p), koerperPunkt(p), { leben: 0.16, breite: 0.28 });
    this.ton('blitz', { saat: 1 + Math.floor(zuf() * 9), pan: 0 }, p);
  }
  // Überladung: Entladung über den ganzen Körper in den Boden (fuss), Figur, Plasma, greller Blitz
  ueberladung(p, fuss) {
    this.nachbild?.stoss(0.3); this.komboBlitz(0.3);
    for (let i = 0; i < 5; i++) this._bogen(p, koerperPunkt(p), { leben: 0.3, breite: 0.42, neu: [0, 0.1] });
    this._strahl(p, v3(fuss.x + zw(-0.4, 0.4), fuss.y, fuss.z + zw(-0.4, 0.4)), { breite: 0.8, leben: 0.3 });
    this._figur(fuss, 1.4, { glut: 1.4 });
    this.explosion('expl', p, 0.32, 0.45, { rauch: 0.3, schnell: 22, wachsen: 0.2, steigen: 0.1, kraft: 1.6 });
    this._funkenB(p, 60, { v1: 14 });
    this.blitzLicht(p, STIL.hell, 160, 3, 12);
    this.ton('blitz', { saat: 7 }, p); this.ton('druck', {}, p); this.ton('rumpeln', { dauer: 1.2, gain: 0.45 }, p);
  }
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
  }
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
        this.funken.setzen({ p, v: v3(-Math.sin(w) * 2.6, 0.1, Math.cos(w) * 2.6), leben: 0.13, farbe: STIL.funken, breite: 0.014, schwer: 0, luft: 0 });
      }
    }, true);
    return h;
  }
  // Kugelblitz: Plasmakugel mit Kern; folgen liefert ihre Lage (erst vor der Hand, dann im Flug). ladung 0..1 = Größe.
  // Klein (Rückmeldung 09.12.: so klein wie vorher, nur etwas besser zu erkennen): höchstens 0,12 m
  kugelblitz(p, { folgen = null, wachsen = 1.2 } = {}) {
    const k = this.nimm('kugel'); k.U.tempo.value = 2.2;
    const h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), dir = v3(0, 0, 1), blick = v3();
    const L = this.licht(STIL.licht, 8);
    this.ton('surren', { dauer: wachsen, gain: 0.1 }, q);
    this._ballRing(folgen, h, 0.3);   // erscheint erst im Flug
    let flug = false, rad = 0.05, schnell = 0;
    this.lauf((e, dt) => {
      if (h.weg || e.t > 12) { this.gib(k); L.aus(); this.hitze(0, q, 0, 0); h.u = 1; return false; }
      alt.copy(q); if (folgen) q.copy(folgen());
      const d = blick.subVectors(q, alt);
      if (d.lengthSq() > 1e-6) dir.copy(d).normalize();
      // Flug erst nach 4 Bildern in Folge, die waagerecht schnell sind (der Arm reißt die Kugel beim Ausholen nach oben,
      // vorher galt das schon als Flug: sie blieb klein, Flug-Ton und lange Bögen kamen in der Hand)
      schnell = dt > 0 && Math.hypot(d.x, d.z) / dt > 5 ? schnell + 1 : 0;
      if (!flug && schnell >= 4 && e.t > 0.15) { flug = true; if (!toeneDatei.spiele('blitz_wurf', { p: q })) { this.ton('blitz', { saat: 3 }, q); this.ton('wusch', { schwer: 0.6, dauer: 0.4 }, q); } }
      if (!flug) rad = 0.04 + 0.08 * glatt(e.t / wachsen);
      const zit = flug ? 0.12 * Math.sin(e.t * 40) : 0.05 * Math.sin(e.t * 30);
      k.gruppe.position.copy(q); k.gruppe.lookAt(blick.copy(q).add(dir)); k.form({ radius: rad * 1.3 * (1 + zit) });
      L.setzen(q, (flug ? 40 * (0.6 + 0.4 * Math.sin(e.t * 70)) : (4 + 30 * rad / 0.29) * (0.7 + 0.3 * Math.sin(e.t * 50))) * this.nachtF());
      if (flug) this.hitze(0, q, 0.6, 0.4);
      if (dt <= 0) return;
      if (zuf() < (flug ? 0.55 : 0.4)) this.blitze.setzen(q.clone(), q.clone().add(v3(zw(-1, 1), zw(-0.6, 1), zw(-1, 1)).multiplyScalar(flug ? 0.8 : rad * 2.4)), { leben: 0.08, breite: 0.24, wild: 0.38, neu: [0] });
      if (flug && zuf() < 0.6) this.funken.setzen({ p: q.clone(), v: v3(zw(-1, 1), zw(-0.5, 1), zw(-1, 1)), leben: zw(0.2, 0.5), farbe: STIL.funken, breite: 0.012, schwer: 0.2, luft: 2 });
    });
    return h;
  }
  // Ende des Kugelblitzes: Entladung in den Boden (boden: Bodenpunkt oder null), Figur r m
  kugelEnde(p, { boden = null, r = 3 } = {}) {
    const b = boden || v3(p.x, p.y - 1, p.z);
    this._bodenBoegen(b, 6, r * 0.55, r * 1.05);
    for (let i = 0; i < 3; i++) this._strahl(p.clone(), v3(b.x + zw(-1.5, 1.5), b.y, b.z + zw(-1.5, 1.5)), { breite: 1, leben: 0.32 });
    if (boden) this._figur(b, r, { glut: 1.6, glutDauer: 1.6 });
    this.explosion('expl', p.clone(), 0.6, 0.55, { rauch: 0.3, schnell: 20, wachsen: 0.25, steigen: 0.2, kraft: 1.7 });
    this._funkenB(p, 140, { v1: 15, l1: 0.9, boden: boden ? b.y : undefined });
    this.blitzLicht(p, STIL.hell, 240, 3, 14);
    this.komboBlitz(0.45); this.nachbild?.stoss(0.3); this.wackeln(6, p);
    if (!toeneDatei.spiele('blitz_explosion', { p }) && !toeneDatei.spiele('blitz_einschlag', { p })) { this.ton('druck', {}, p); this.ton('blitz', { saat: 6 }, p); this.ton('rumpeln', { dauer: 1.8, gain: 0.7 }, p); }
  }
  // Gabelblitz: ein Ast von a nach b (st 1 → 0,62 je Stufe)
  gabelAst(a, b, st = 1) {
    this._strahl(a.clone(), b.clone(), { breite: 1.3 * st, leben: 0.42, neu: [0, 0.07, 0.16] });
    toeneDatei.spiele('blitz_gabel', { p: b, pegel: 0.6 + 0.4 * Math.min(1, st) });   // je Ast (Q Gabelblitz)
    this.blitzLicht(a.clone().lerp(b, 0.5), STIL.mitteL, 14, 12, 9);
    this.lauf(e => { this.blitzHell = Math.max(this.blitzHell, 0.4 * st * Math.exp(-e.t * 18)); if (e.t > 0.25) return false; });
  }
  // Blitzsprung laden: Bögen über den Helden (folgen: Brust), Held-Zeit
  sprungLaden({ folgen = null } = {}, dauer = 0.45) {
    if (!folgen) return;
    this.ton('surren', { dauer, gain: 0.09 });
    this.lauf(e => { if (e.t > dauer) return false; if (zuf() < 0.7 * e.t / dauer) { const m = folgen(); this._bogen(koerperPunkt(m), koerperPunkt(m), { held: true, leben: 0.1 }); } });
  }
  // Blitzsprung: der Held fährt als Blitz von a nach b (Brusthöhe), spuren = Bodenpunkte für kleine Figuren
  sprung(a, b, spuren = []) {
    this._strahl(a.clone(), b.clone(), { breite: 1.9, leben: 0.42, neu: [0, 0.05, 0.12, 0.2], wild: 0.08 });
    this._strahl(a.clone().add(v3(0, -0.45, 0)), b.clone().add(v3(0, -0.55, 0)), { breite: 0.9, leben: 0.3, neu: [0.02, 0.1], wild: 0.12 });
    this.komboBlitz(0.6); this.nachbild?.stoss(0.3); this.wackeln(5, a);
    this.blitzLicht(a.clone().lerp(b, 0.5), STIL.hell, 160, 4, 14);
    this._funkenB(a, 50, { v1: 9 });
    for (const q of spuren) this._figur(q, 0.8, { glut: 0.9, glutDauer: 1 });
    this.bei(0.1, () => this._funkenB(b, 40, { v1: 8 }));
    // Datei blitz_sprung: Riss und Landung in einem, dann auch ohne gebauten Ton bei der Entladung (sprungEntladung)
    this._sprungDatei = toeneDatei.spiele('blitz_sprung', { p: a });
    if (!this._sprungDatei) { this.ton('blitz', { saat: 5 }, a); this.ton('wusch', { schwer: 1, dauer: 0.3 }, a); }
  }
  // Landung nach dem Sprung: Entladung r m um m (Bodenpunkt), danach Bögen über den Helden (held.folgen: Brust)
  sprungEntladung(m, { r = 3, held = null } = {}) {
    this._figur(m, r, { glut: 1.8, glutDauer: 1.6 });
    this._bodenBoegen(m, 7, r * 0.73, r * 1.07);
    this.explosion('expl', m.clone().add(v3(0, 0.5, 0)), 0.9, 0.7, { rauch: 0.5, schnell: 18, wachsen: 0.3, steigen: 0.3, kraft: 1.9 });
    this._funkenB(m.clone().add(v3(0, 0.3, 0)), 120, { v1: 14, l1: 0.9, unten: 0.05, boden: m.y });
    this.blitzLicht(m.clone().add(v3(0, 0.8, 0)), STIL.hell, 180, 3, 12);
    this.komboBlitz(0.8); this.nachbild?.stoss(0.3); this.wackeln(8, m);
    this.staubRing(m, 24, 5, { g: 0.9, r0: 0.5 });
    if (!this._sprungDatei) { this.ton('blitz', { saat: 8 }, m); this.ton('druck', {}, m); this.ton('rumpeln', { dauer: 1.6, gain: 0.7 }, m); }
    this._sprungDatei = false;
    if (held?.folgen) this.lauf(e => { if (e.t < 0.8 && zuf() < 0.5) { const c = held.folgen(); this._bogen(koerperPunkt(c), koerperPunkt(c), { held: true, leben: 0.1 }); } if (e.t > 1.5) return false; });
  }
  // Gewitter: ein Einschlag aus der Wolke (von) in ziel; boden: Bodenpunkt für Figur und Funken (Einschlag ins Leere)
  blitzEinschlag(von, ziel, { st = 1, boden = null, figur = 0 } = {}) {
    this._strahl(von.clone(), ziel.clone(), { breite: 1.6 * st, leben: 0.42, neu: [0, 0.06, 0.14, 0.24], wild: 0.15 });
    this._blitzKnall(ziel, st);
    this.ton('blitz', { saat: 1 + Math.floor(zuf() * 9), pan: 0 }, ziel);
    if (boden) {
      this._figur(boden, figur || 1.5, { glut: 1.6 });
      if (ziel.y - boden.y < 0.6) {
        this._funkenB(boden.clone().add(v3(0, 0.2, 0)), 70, { unten: 0.05, boden: boden.y });
        this.explosion('expl', boden.clone().add(v3(0, 0.3, 0)), 0.6, 0.6, { rauch: 0.5, schnell: 18, wachsen: 0.3, steigen: 0.2, kraft: 1.8 });
      }
    }
  }
  // Gewitterzelle über m (Held-Zeit: wächst auch im Einfrieren), dunkle Ballen und flackerndes Licht; drei Blitze hängen in der Luft
  _gewitterZelle(m, dauer) {
    const W = v3(m.x, m.y + 7.2, m.z), punkt = () => W.clone().add(v3(zw(-2.6, 2.6), zw(-0.4, 0.2), zw(-2.2, 2.2)));
    const L = this.licht(STIL.licht, 14), farbe = STIL.russ.map(x => x * 1.4);
    let li = 0;
    this.lauf(e => {
      if (e.t < dauer - 1 && zuf() < 0.9) this.ballenH.setzen({ p: punkt().add(v3(0, zw(-0.3, 0.5), 0)), v: v3(zw(-0.3, 0.3), zw(-0.05, 0.1), zw(-0.3, 0.3)), leben: zw(4, 6), groesse: [zw(0.8, 1.2), zw(1.8, 2.8)], deck: 0.88, farbe, glut: 0.35, glutAb: 0.3, auftrieb: 0, luft: 0.6, ein: 0.6 });
      li = e.t < dauer ? (zuf() < 0.08 ? zw(60, 160) : li * 0.8) : 0;
      L.setzen(W, li * this.nachtF());
      if (e.t > dauer + 2) { L.aus(); return false; }
    });
    for (let i = 0; i < 3; i++) this._strahl(punkt(), v3(m.x + zw(-3, 3), m.y + zw(1.2, 3.4), m.z + zw(-3, 3)), { breite: 1.1, leben: 0.7, neu: [0], wild: 0.22 });
    this.ton('rumpeln', { dauer: 2.4, gain: 0.35 }, W);
  }

  // ---------- Asche in der Luft (zeigt das Einfrieren: alles bleibt hängen) ----------
  asche(dt) {
    const m = this.ascheMitte; if (!m || dt <= 0) return;
    const n = dt * 10;
    for (let i = 0; i < n || zuf() < n - i; i++) {
      const p = m.clone().add(v3(zw(-7, 7), zw(0.2, 4.5), zw(-7, 7)));
      if (zuf() < 0.25) this.funken.setzen({ p, v: v3(zw(-0.25, 0.25), zw(0.2, 0.6), zw(-0.25, 0.25)), leben: zw(3, 6), farbe: STIL.glut, breite: 0.012, schwer: 0, luft: 0.2, streck: 0.02 });
      else this.flocken.setzen({ p, v: v3(zw(-0.25, 0.25), zw(-0.35, -0.1), zw(-0.25, 0.25)), leben: zw(3, 6), groesse: zw(0.014, 0.034) });
      if (i > 3) break;
    }
  }

  // ---------- je Bild ----------
  bild(dt) {
    this.uhr += dt;
    if (this.ereignisse.length) {
      const jetzt = this.ereignisse.filter(e => e.zeit <= this.uhr);
      if (jetzt.length) { this.ereignisse = this.ereignisse.filter(e => e.zeit > this.uhr); for (const e of jetzt) this._sicher(e, () => e.fn()); }
    }
    this.blitzHell = 0;
    const welt = this.gefroren ? 0 : dt;
    // was während des Durchlaufs neu dazukommt (lauf in einem lauf, z. B. Gift-Seuche, Wolke), läuft ab dem nächsten Bild
    const alt = this.laufend; this.laufend = [];
    const bleibt = alt.filter(e => { const d = e.welt ? welt : dt; e.t += d; return this._sicher(e, () => e.fn(e, d)) !== false; });
    this.laufend = this.laufend.length ? bleibt.concat(this.laufend) : bleibt;
    const kam = this.kam;
    this.asche(welt);
    PLASMA.zeit.value = (PLASMA.zeit.value + dt) % 600;
    this.funken.schritt(welt, kam); this.flocken.schritt(welt); this.ballen.schritt(welt, kam); this.feuerballen.schritt(welt, kam); this.feld.schritt(welt); this.truemmer.schritt(welt); this.blitze.schritt(dt, kam);
    this.blitzeW.schritt(welt, kam); this.blitzeK.schritt(welt, kam); this.blitzeL.schritt(dt, kam); this.figuren.schritt(welt);
    this.faeden.schritt(welt, kam); this.glutB.schritt(welt);
    this._nahSchritt(welt, kam);
    this._giftSchritt(welt, kam);
    this._wasserSchritt(welt, dt, kam);
    this._erdSchritt(welt, dt, kam);
    this.funkenH.schritt(dt, kam); this.ballenH.schritt(dt, kam); this.flecken.schritt(dt);
    LICHT_GRUND.value = 0.5 + 3.5 * klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1); this.lichter.schritt();
    if (this.puls) this.puls.st.value = Math.max(0, this.puls.st.value - dt * 1.6);
    // Feuer-Volumen: Zeit weiter, weit entfernte nicht zeichnen (ein Volumen kostet je Bildpunkt viele Schritte)
    const W2 = this.Q.weit * this.Q.weit, kp = kam?.position;
    for (const n in this.POOL) for (const k of this.POOL[n]) if (!k.frei) { k.U.zeit.value = this.uhr; if (kp) k.gruppe.visible = kp.distanceToSquared(k.gruppe.position) < W2; }
  }
}
Object.assign(Zauberbild.prototype, RUECKSCHLAG, NAHKAMPF, FORMEN, GIFT, WASSERBILD, ERDBILD, KLINGENBILD, KUGELBILD, RAILBILD, BLUTBILD, FEUERBILD);
