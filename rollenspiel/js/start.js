// Ashveil, Testgelände (N0). Startet Grafik und Physik, baut das Gelände, lädt den Helden und läuft dann im Takt der Anzeige.
// Im Hintergrund-Tab hält der Browser die Schleife an; ein langer Aussetzer wird auf 1/20 s begrenzt.
import { DURCHGANG } from './durchgang.js?v=n0.136';   // zuerst: merkt sich ab dem ersten Durchgang Lauscher, Zeitgeber, Elemente
import { SICHT } from './sicht.js?v=n0.136';
import * as T from 'drei';
import { Grafik, STUFEN, gewaehlteStufe, stufeMerken, autoStufeMerken } from './grafik.js?v=n0.136';
import { physikStart, Kapsel } from './physik.js?v=n0.136';
import * as testKarte from './testgelaende.js?v=n0.136';
import * as lichtung from './lichtung.js?v=n0.136';
const STANDARD_KARTE = 'elbfurt';   // ohne ?karte: die erste spielbare Karte
import { Eingabe } from './eingabe.js?v=n0.136';
import { PAD } from './pad.js?v=n0.136';
import { Verfolger } from './kamera.js?v=n0.136';
import { Held, FIGURSICHT } from './held.js?v=n0.136';
import { klasseAnziehen, elementStufe, figurDa, figurenStufe } from './figuren56.js?v=n0.136';
import { schrittVon } from './element56_daten.js?v=n0.136';
import { Steuerung } from './steuerung.js?v=n0.136';
import { Pruefstand } from './pruefstand.js?v=n0.136';
import { Regler } from './regler.js?v=n0.136';
import { W } from './werte.js?v=n0.136';
import { Staub } from './staub.js?v=n0.136';
import { Druckwelle } from './druckwelle.js?v=n0.136';
import { Windschweif } from './windschweif.js?v=n0.136';
import * as toene from './kampf/toene_datei.js?v=n0.136';
import { tonLesen, tonAnwenden, tonZeile } from './ton_einstellung.js?v=n0.136';
import { RUHE, ruheSetzen } from './ruhe.js?v=n0.136';
import { hieb as klangHieb, raumSetzen } from '../../js/klang.js?v=n0.136';
import { Parkour } from './parkour.js?v=n0.136';
import { Effekte } from './kampf/effekte.js?v=n0.136';
import { Aufstieg } from './kampf/aufstieg.js?v=n0.136';
import { Puppen } from './kampf/puppen.js?v=n0.136';
import { Strohmaenner } from './kampf/strohmann.js?v=n0.136';
import { Zahlen } from './kampf/zahlen.js?v=n0.136';
import { Waffen, KLASSEN } from './kampf/waffen.js?v=n0.136';
import { Kampfanzeige, ZEICHEN } from './kampf/anzeige.js?v=n0.136';
import { Gegner } from './kampf/gegner.js?v=n0.136';
import { Gezeichnet } from './kampf/gezeichnet.js?v=n0.136';
import { Zauberbild, UMGEBUNG, FUNKEN_DECK } from './kampf/zauberbild.js?v=n0.136';
import { blattStufe } from './kampf/bilderbuch.js?v=n0.136';
import { Nachbild } from './kampf/nachbild.js?v=n0.136';
import { randPuls } from './kampf/teilchen.js?v=n0.136';
import { Tageszeit } from './tageszeit.js?v=n0.136';
import { INSEL_BILDER, dauerBilderAlt, stoffStufe } from './werkstoffe.js?v=n0.136';
import { Netz, Mitspieler } from './netz/netz.js?v=n0.136';
import { Ziele } from './kampf/ziele.js?v=n0.136';
import { grosserGegner } from './kampf/grosse.js?v=n0.136';
import { Zustand } from './kampf/zustand.js?v=n0.136';
import { Heldenwahl, heldLesen, heldBild, ELEMENT_ZEICHEN } from './heldenwahl.js?v=n0.136';
import { profilbildMachen } from './netz/profilbild.js?v=n0.136';
import { ELEMENTE } from './kampf/elemente.js?v=n0.136';
import { Messlauf } from './messlauf.js?v=n0.136';
import { Krypta } from './krypta.js?v=n0.136';
import { Arena } from './arena.js?v=n0.136';
import { zurueckHaken, verlassenErlauben } from './browser_tasten.js?v=n0.136';
import { pruefen, neuere, sauberLaden, laedtNeu, direktZiel } from './fassung.js?v=n0.136';
import { Windstreifen } from './windstreifen.js?v=n0.136';
import { Bewegungston } from './bewegungston.js?v=n0.136';
import { KameraWaende } from './kamerawand.js?v=n0.136';
import { durchsichtBild, DURCHSICHT } from './durchsicht.js?v=n0.136';
import { kanteBild } from './gespraechslicht.js?v=n0.136';
import { allesZeigen } from './vorzeigen.js?v=n0.136';
import { HAENGER } from './haenger.js?v=n0.136';
import { Ansprechen } from './feldzug/ansprechen.js?v=n0.136';
import { Tafeln } from './feldzug/tafel.js?v=n0.136';
import { anschliessen } from './feldzug/anschluss.js?v=n0.136';
import { offenerOrt } from './feldzug/ort.js?v=n0.136';
import { traumSetzen } from './feldzug/stand.js?v=n0.136';
import { heimWert } from './feldzug/heim_daten.js?v=n0.136';
// Stufe links neben der Lebensleiste (Rückmeldung 09.12.: wieder an), je Stufe +10 Leben; Aufstiegs-Meldung
const STUFE_ZEIGEN = true;
if (!STUFE_ZEIGEN) document.body.classList.add('ohneStufe');

// Fehlt ein Element (alte Seite aus dem Browser-Speicher, neues Skript), läuft das Spiel mit einem stummen Ersatz weiter
const $ = s => document.querySelector(s) || (console.warn('Element fehlt:', s), document.createElement('div'));
// Ladeschritte mit Zeit (Messung Inselwechsel: __tg.ladePhasen, Millisekunden je Schritt)
let ladeT0 = 0, ladePhasen = [];
const fortschritt = (anteil, text) => {
  const t = performance.now(); if (ladePhasen.length) ladePhasen[ladePhasen.length - 1].ms = Math.round(t - ladeT0);
  ladeT0 = t; ladePhasen.push({ schritt: text, ms: 0 });
  globalThis.HANDY?.schritt(text.replace(' …', ''));   // Ladezettel (handy.js): so weiß der nächste Start, wo das Handy abgebrochen hat
  $('#ladeBalken').style.width = Math.round(anteil * 100) + '%'; $('#ladeText').textContent = text;
};

// Geht mit WebGPU etwas schief (Treiber, Gerät verloren), einmal mit WebGL 2 neu laden statt eine Fehlertafel zu zeigen.
// Läuft das Spiel schon, ist ein einzelner Skriptfehler (z. B. in einem Effekt) kein Grund zum Neuladen: melden, weiterspielen.
// Nur eine Grafikstörung (grafik.beiStoerung) lädt dann noch neu.
// Kommen sehr viele Fehler hintereinander (dann hängt etwas in jedem Bild), doch die Fehlertafel.
let spielLaeuft = false, fehlerZeiten = [], WECHSEL = null, IM_MENUE = false;
const fehlerKurz = e => {
  const text = String((e && e.message) || e).slice(0, 160);
  const wo = String((e && e.stack) || '').split('\n').map(z => z.trim()).find(z => /rollenspiel\/js|vendor/.test(z)) || '';
  return text + (wo ? ' · ' + wo.replace(/^at\s+/, '').replace(/https?:\/\/[^/]+\/(.*?\/)?(rollenspiel|vendor)\//, '$2/').replace(/\?v=[^:]+/, '').slice(0, 120) : '');
};
function fehler(e, { grafikStoerung = false } = {}) {
  console.error(e);
  // Inselwechsel im Tab: ein Fehler aus einem Rest des alten Durchgangs lädt nicht die Seite neu (Vollbild bliebe nicht);
  // scheitert der Aufbau selbst, fängt inselWechseln das ab (Neuversuch im Tab)
  if (WECHSEL && !grafikStoerung) { WECHSEL.fehler.push(fehlerKurz(e)); return; }
  // Hauptmenü im Tab (das Spiel ist abgebaut): Fehler aus dem Menü oder aus Resten des Spiels laden nichts neu
  if (IM_MENUE && !grafikStoerung) return;
  if (spielLaeuft && !grafikStoerung) {
    const t = performance.now(); fehlerZeiten = fehlerZeiten.filter(x => t - x < 3000); fehlerZeiten.push(t);
    if (fehlerZeiten.length < 40) return;
  }
  // Beim Laden: Liegt es nur an einem Update mitten im Laden, holt sich die Seite die neue Fassung, statt einen Fehler zu zeigen (fassung.js)
  if (laedtNeu()) return;
  if (!spielLaeuft && !grafikStoerung) pruefen(direktZiel()).then(neu => neu || fehlerZeigen(e, false)); else fehlerZeigen(e, grafikStoerung);
}
function fehlerZeigen(e, grafikStoerung) {
  const p = new URLSearchParams(location.search);
  if (globalThis.HANDY?.an) { handyFehler(e, grafikStoerung); return; }
  if (!p.has('webgl') && !p.has('ohnerueckfall')) {
    p.set('webgl', '');
    verlassenErlauben();
    location.replace(location.pathname + '?' + p.toString().replace('webgl=', 'webgl') + location.hash);
    return;
  }
  $('#laden').hidden = true; $('#pause').hidden = true;
  $('#fehler').hidden = false;
  $('#fehlerText').textContent = (e && (e.stack || e.message)) || String(e);
}
// Handy: kein Neustart mit WebGL (läuft dort schon damit). Ging die Grafik verloren, war es fast immer der Speicher: kleiner neu laden.
// Im Spiel von selbst (der Stand ist gesichert, höchstens einmal in zwei Minuten), beim Laden mit Meldung und Grund.
let handyGemeldet = false;
function handyFehler(e, grafikStoerung) {
  if (handyGemeldet) return; handyGemeldet = true;
  HANDY.weg();
  const direkt = () => { const q = new URLSearchParams(location.search); q.set('direkt', ''); verlassenErlauben(); location.replace(location.pathname + '?' + String(q).replace(/=(&|$)/g, '$1') + location.hash); };
  if (grafikStoerung) {
    HANDY.sparsamer();
    let zuletzt = 0; try { zuletzt = +sessionStorage.getItem('ashveil.handyNeu') || 0; sessionStorage.setItem('ashveil.handyNeu', String(Date.now())); } catch (x) { /* ohne Speicher */ }
    if (spielLaeuft && Date.now() - zuletzt > 120000) { direkt(); return; }
  }
  const schritt = ladePhasen.at(-1)?.schritt?.replace(' …', '') || 'Beginn';
  HANDY.melden(grafikStoerung ? 'Die Grafik ist ausgefallen' : 'Das hat nicht geklappt',
    (spielLaeuft ? '' : `Beim Schritt „${schritt}“: `) + (grafikStoerung ? 'Dem Handy ging vermutlich der Grafikspeicher aus. Der nächste Versuch lädt kleinere Bilder.' : fehlerKurz(e) + '. Ein Bildschirmfoto hiervon hilft beim Beheben.'),
    [['Nochmal versuchen', direkt], ['Hauptmenü', () => { verlassenErlauben(); location.href = location.pathname; }]]);
}
addEventListener('error', ev => fehler(ev.error || ev.message));
addEventListener('unhandledrejection', ev => fehler(ev.reason));

// Texturen eines Materials (auch Arrays), samt Texturen in seinen Knoten (TSL): nur einfache Bild-Texturen, nicht die von Renderzielen.
// Object.keys statt for…in: for…in lief auch die Prototypen der Knoten ab und brauchte je Inselwechsel über eine Sekunde (jetzt ~5 ms,
// gleiche Texturen).
function texturenSammeln(m, set, gesehen = new Set(), tiefe = 0) {
  if (!m || typeof m !== 'object' || tiefe > 14 || gesehen.has(m)) return;
  gesehen.add(m);
  if (Array.isArray(m)) { if (m.length <= 512) for (let i = 0; i < m.length; i++) { const x = m[i]; if (x && typeof x === 'object') texturenSammeln(x, set, gesehen, tiefe + 1); } return; }
  if (m.isTexture === true) { if (!m.isRenderTargetTexture && !m.isDepthTexture && !m.isFramebufferTexture && !m.isStorageTexture) set.add(m); return; }
  if (!(m.isMaterial === true || m.isNode === true || tiefe === 0)) return;
  const ks = Object.keys(m);
  for (let i = 0; i < ks.length; i++) {
    const k = ks[i]; if (k === 'parent' || k.charCodeAt(0) === 95) continue;   // 95: „_“
    const v = m[k];
    if (v && typeof v === 'object' && !ArrayBuffer.isView(v) && v.isObject3D !== true && v.isBufferGeometry !== true && v.isBufferAttribute !== true
      && v.isRenderTarget !== true && v.isCamera !== true) texturenSammeln(v, set, gesehen, tiefe + 1);
  }
}

// Was über alle Durchgänge bleibt (Inselwechsel ohne Neuladen): Renderer mit seinen Shadern, Nachbild, die festen Teile der Szene
let DAUER = null;
const nichts = () => {};   // steht hier draußen: eine Funktion aus start() hielte die ganze erste Insel im Speicher fest
// Gemeinsam spielen über einen Wechsel im Tab: NETZ ist das Netz des laufenden Durchgangs (beim Abbau trennen, auch nach einem
// halben Aufbau), RAUM_WEITER der Raum, den der nächste Durchgang gleich wieder betritt (Inselwechsel im Raum)
let NETZ = null, RAUM_WEITER = null;
function netzTrennen() {
  const n = NETZ; NETZ = null; if (!n) return;
  try { n.lobby?.stop(); } catch (e) { /* weiter */ }
  // wie beim Neuladen: Kanal und Verbindungen zu, der Raum bleibt gemerkt (Reihenfolge, „Zurück in Raum“)
  if (n.raum?.kanal || n.raum?.code) try { n.raum.verlassen(); } catch (e) { /* weiter */ }
}

// Szene bis auf ihre festen Teile leeren, Geometrien freigeben, Physik-Welt des Durchgangs freigeben. tex sammelt die Texturen
// der entfernten Teile (freigegeben erst, wenn die neue Insel steht). Auch für den Neuversuch nach einem gescheiterten Aufbau.
function szeneLeeren(tex = null) {
  const grafik = DAUER.grafik;
  const weg = grafik.szene.children.filter(o => !DAUER.basis.has(o));
  for (const o of weg) grafik.szene.remove(o);
  for (const o of [...grafik.kamera.children]) if (!DAUER.kameraBasis.has(o)) { grafik.kamera.remove(o); weg.push(o); }
  const geos = new Set(), gesehen = new Set();
  for (const o of weg) o.traverse(k => {
    if (k.geometry) geos.add(k.geometry);
    if (tex) texturenSammeln(k.material, tex, gesehen);
    if (k.isInstancedMesh || k.isBatchedMesh) k.dispose();
    else if (k.isSkinnedMesh) k.skeleton?.dispose?.();
    if (k.isLight && k.shadow?.map) k.shadow.dispose();
  });
  for (const g of geos) g.dispose();
  zeichenteileLoesen(grafik);
  if (DAUER.welt) { try { DAUER.welt.free(); } catch (e) { /* schon frei */ } DAUER.welt = null; }
  if (DAUER.kamWelt) { try { DAUER.kamWelt.free(); } catch (e) { /* schon frei */ } DAUER.kamWelt = null; }
  return { objekte: weg.length, geometrien: geos.size };
}

// three.js führt je gezeichnetem Teil eine Zeichenanweisung in einer Liste, die Teil und damit die ganze alte Insel (Welt, Gegner,
// Figuren, Netz) im Speicher hält, bis ihr Werkstoff freigegeben wird. Werkstoffe leben hier über die Inseln hinweg, also hier lösen,
// was nicht mehr in der Szene hängt. Shader und Pipelines bleiben (siehe unten, _releasePipeline).
function zeichenteileLoesen(grafik) {
  const liste = grafik.r?._objects?._renderObjects; if (!liste) return 0;
  let n = 0;
  for (const z of [...liste]) {
    if (z.scene !== grafik.szene) continue;   // Nachbild und eigene kleine Szenen bleiben
    let o = z.object; while (o.parent) o = o.parent;
    if (o !== grafik.szene && o !== grafik.kamera) { z.dispose(); n++; }
  }
  return n;
}

// Nach einem Neuladen wegen eines gescheiterten Wechsels: was schiefging, kurz unten links zeigen (Bildschirmfoto hilft beim Beheben)
function wechselFehlerZeigen() {
  let f = null; try { f = JSON.parse(sessionStorage.getItem('ashveil.wechselFehler') || 'null'); sessionStorage.removeItem('ashveil.wechselFehler'); } catch (e) { /* ohne Speicher */ }
  if (!f || Date.now() - f.zeit > 120000) return;
  console.warn('Inselwechsel ohne Neuladen ging schief:', f);
  const el = document.createElement('p'); el.id = 'wechselFehler';
  el.textContent = 'Wechsel im Tab ging schief, Seite neu geladen. ' + f.text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 25000);
}

async function start() {
  ladePhasen = [{ schritt: 'Beginn', ms: 0 }]; ladeT0 = performance.now();
  const canvas = $('#welt');
  const gewaehlt = gewaehlteStufe(), eigen = gewaehlt.eigen;
  if (!DAUER) {
    wechselFehlerZeigen();
    fortschritt(0.05, 'Grafik …');
    const g = new Grafik();
    await g.start(canvas, gewaehlt.stufe, eigen);
    DAUER = { grafik: g, basis: new Set(g.szene.children), kameraBasis: new Set(g.kamera.children) };
    // Inselwechsel im Tab: Shader-Programme und Pipelines nicht freigeben, wenn die Teile der alten Insel gehen. three.js gab sie
    // frei, sobald keine Figur sie mehr nutzte, und die nächste Insel übersetzte dieselben Shader noch einmal (im Spielvideo
    // 7–8 s eingefrorenes Ladebild je Wechsel). Programme sind nach ihrem Code gemerkt, Pipelines nach Programm und Zustand:
    // was wieder vorkommt, ist sofort da. Es bleiben höchstens die Shader aller Inseln (einige hundert).
    const pl = g.r._pipelines;
    if (pl && typeof pl._releasePipeline === 'function' && typeof pl._releaseProgram === 'function') { pl._releasePipeline = nichts; pl._releaseProgram = nichts; }
  }
  const grafik = DAUER.grafik;
  // beim Inselwechsel die Stufe, die gerade gilt (auch wenn sie im ersten Durchgang automatisch auf „leicht“ ging)
  const stufe = grafik.stufe; figurenStufe(stufe); stoffStufe(stufe);
  blattStufe(stufe);   // vor den ersten Zaubern: auf „leicht“ kleinere Bildblätter
  grafik.beiStoerung = grund => fehler(new Error('Grafik gestört (' + grund + ')'), { grafikStoerung: true });
  fortschritt(0.2, 'Physik …');
  const welt = await physikStart();
  DAUER.welt = welt;   // gibt szeneLeeren beim Abbau frei
  DURCHGANG.beginnen();
  SICHT.zuruecksetzen();
  fortschritt(0.35, 'Gelände …');
  try { await document.fonts.load('600 64px Figtree'); } catch (e) { /* Schild nimmt Ersatzschrift */ }
  // Karte: das Spiel beginnt auf der ersten spielbaren Karte (Akt I, Elbfurt, ohne ?insel Insel 1). Das Testgelände, die Lichtung
  // mit Puppen, Strohmännern, Krypta und Arena, bleibt unter ?karte=lichtung, das graue mit Parkour unter ?karte=test. Der Messlauf
  // (?messen) läuft immer auf der Lichtung, damit die Messungen vergleichbar bleiben. Weitere Karten als eigenes Modul js/<name>.js,
  // nur bei Bedarf geladen. Ein Modul mit laden() holt vorher seine Daten (Höhe, Plätze), damit hoehe() und gelaendeBauen() danach
  // ohne Warten laufen.
  const loader = new T.GLTFLoader();
  const kq = new URLSearchParams(location.search);
  const karteName = kq.get('karte') || (kq.has('messen') ? 'lichtung' : STANDARD_KARTE);
  if (karteName === 'lichtung' || karteName === 'test') document.title = 'Ashveil · Testgelände';   // Ort und Zeile im Ladebild: js/ladebild.js
  let KARTE = karteName === 'test' ? testKarte : lichtung;
  if (karteName && karteName !== 'test' && karteName !== 'lichtung' && /^[a-z0-9_]{1,24}$/.test(karteName)) {
    try { KARTE = await import(`./${karteName}.js?v=n0.136${DURCHGANG.nummer > 1 ? '&d=' + DURCHGANG.nummer : ''}`); await KARTE.laden?.(loader, stufe); }   // je Durchgang frisch (Insel, Fortschritt)
    catch (e) { console.warn('Karte fehlt oder lädt nicht:', karteName, e); KARTE = lichtung; }
  }
  if (!KARTE.HEIM) traumSetzen(null);
  const { START, START_BLICK } = KARTE;
  if (KARTE.TITEL) { document.querySelector('#pause h1').textContent = KARTE.TITEL; document.querySelector('#pause .unter').textContent = (KARTE.UNTER || '').replace(' (Entwurf)', ''); }
  const { plattformen, parkour, puppen: puppenPlaetze, kampfplatz, spawns = [], wald = null, boden = null, strohmaenner: strohPlan = null, bild: karteBild = null, marker = null, gegnerGruppen = [], figuren = null, uebergang = null, innen = null, beute = null, spreng = null, rituale = [], stellen = null } = KARTE.gelaendeBauen(grafik.szene, welt, { stufe });
  if (!spawns.length) spawns.push({ p: START.clone(), blick: START_BLICK + Math.PI });
  const puppen = new Puppen(grafik.szene, welt);
  for (const [x, z, blick, bahn] of puppenPlaetze) { const p = puppen.setzen(x, z, blick); if (bahn) p.bahn = { ...bahn, u: bahn.start ?? 0, r: 1 }; }
  // Sterbliche Strohmänner (nur auf Karten, die Stellen dafür haben); den Helden kennen sie erst ab der Steuerung
  let heldFuss = () => null;
  const strohmaenner = new Strohmaenner(grafik.szene, welt, { ...(strohPlan || { plaetze: [], anzahl: 0 }), held: () => heldFuss(), kamera: grafik.kamera });

  fortschritt(0.45, 'Figur …');
  const TESTKARTE = KARTE === testKarte || KARTE === lichtung;
  const held = await new Held().laden(loader, 'mann', !TESTKARTE && await figurDa(loader, heldLesen()?.klasse, heldLesen()?.element) ? { kleidung: [] } : {});
  FIGURSICHT.kamera = grafik.kamera;   // Netzstufen der Figuren nach Abstand
  grafik.szene.add(held.huelle);
  if (wald) {
    fortschritt(0.52, 'Wald …');
    try { await wald.laden(loader); } catch (e) { console.warn('Wald-Bausatz fehlt, einfache Bäume', e); wald.platzhalter(); }
  }
  // Abgang zur Krypta (nur auf der Lichtung): begehbar bis zum Riss
  let krypta = null;
  if (KARTE.KRYPTA) {
    fortschritt(0.56, 'Krypta …');
    try { krypta = await new Krypta(grafik.szene, welt, KARTE.KRYPTA).laden(loader, stufe, { boden }); } catch (e) { console.warn('Krypta fehlt', e); krypta = null; }
  }

  welt.step();
  const kapsel = new Kapsel(welt, START);
  const steuerung = new Steuerung(kapsel);
  if (KARTE.glatt) steuerung.glattBei = KARTE.glatt;   // blankes Eis (dritte Region)
  if (KARTE.wasserSpiegel) steuerung.tiefeBei = (x, z) => { const ws = KARTE.wasserSpiegel(x, z); return ws == null ? 0 : ws - KARTE.hoehe(x, z); };
  steuerung.zurueck(START, START_BLICK + Math.PI);
  const eingabe = new Eingabe(canvas);
  const kam = new Verfolger(grafik.kamera, welt, kapsel.collider);
  kam.gier = START_BLICK;
  // Kamera-Wände: Sichtform der Bausatz-Teile (Brückenpfeiler, Bögen, Mauern), stößt nur die Kamera; Abbau gibt sie frei
  let kamWaende = null;
  if (KARTE.kameraTeile) try { kamWaende = new KameraWaende(KARTE.kameraTeile()); kam.zweite = kamWaende.welt; DAUER.kamWelt = kamWaende.welt; } catch (e) { console.warn('Kamera-Wände fehlen', e); }
  const pruef = new Pruefstand($('#messwerte'));
  let tastenRest = 25; document.body.classList.add('anfang');
  let ankunft = KARTE.TITEL ? { ort: true, text: KARTE.TITEL, unter: (KARTE.UNTER || '').split(' · ').pop().replace(/\s*\(.*\)/, '') } : null;
  if (ankunft && ankunft.unter === ankunft.text) ankunft.unter = '';
  // HUD wächst mit dem Fenster: 1280×720 = 1, 1920×1080 = 1,35 (über CSS zoom an den HUD-Teilen)
  // auf dem Handy fest: dort legt handy.css die Größen fest
  const hudGroesse = () => globalThis.HANDY?.an ? document.documentElement.style.setProperty('--hud', '0.8') : document.documentElement.style.setProperty('--hud', Math.min(1.35, Math.max(1, Math.min(innerHeight / 800, innerWidth / 1422))).toFixed(3));
  hudGroesse(); addEventListener('resize', hudGroesse);
  const staub = new Staub();
  // Staub, Laub und Erde bei harter Landung, Aschekranz beim Luft-Dash
  const druck = new Druckwelle();
  // Wind-Schweife an Händen und Füßen im schnellen Flug und beim Luft-Dash
  const windSchweif = new Windschweif(grafik.szene, held, KARTE === testKarte ? { farbe: '#4a4038', staerke: 1.4 } : { farbe: '#b3a89a' });
  const lauf = parkour ? new Parkour(parkour, $('#parkour')) : null;
  fortschritt(0.6, 'Waffen …');
  const effekte = new Effekte(grafik.szene, { hell: true });   // graues Testgelände: Effekte deckend statt additiv
  const aufstieg = new Aufstieg(grafik.szene, effekte);   // Stufenaufstieg: Lichtsäule, Ringe, Funken
  // Tag und Nacht (Pause: Tag, Nacht, Wechsel an/aus). Nachts leuchten die Effekte additiv.
  const tageszeit = new Tageszeit(grafik, { beiHell: h => effekte.hellSetzen(h) });
  tageszeit.nachtHell = KARTE.NACHT_HELL || 1;
  // Grafik-Ziel: Grundfarbe und Dunst je Insel (nur Karten, die eine Stimmung haben; ?stimmung=aus wie vorher)
  if (KARTE.STIMMUNG) { tageszeit.stimmung = KARTE.STIMMUNG; }
  if (KARTE.HEIM) tageszeit.festhalten(0);   // Heimsuchung: Mitternacht, bis sie gebrochen ist
  grafik.talnebel(KARTE.STIMMUNG?.tal);
  tageszeit.anwenden();
  const zahlen = new Zahlen(grafik.kamera);
  // Arena hinter dem Krypta-Riss (arena.js) mit eigenen Strohmännern; Leisten in derselben Ebene wie die der Lichtung
  const arena = krypta ? new Arena(grafik.szene, welt, { krypta, stufe, effekte, druck }) : null;
  if (arena) for (const [x, z, blick, bahn] of arena.puppenPlaetze) { const p = puppen.setzen(x, z, blick, arena.mitte.y); if (bahn) p.bahn = { ...bahn, u: bahn.start ?? 0, r: 1 }; }
  const arenaStroh = arena ? new Strohmaenner(grafik.szene, welt, { plaetze: arena.plaetze, anzahl: 8, held: () => heldFuss(), kamera: grafik.kamera, ebene: strohmaenner.ebene }) : null;
  // Gegner zuerst: sie klonen den Helden, bevor er seine Waffen in die Hand bekommt
  fortschritt(0.65, 'Gegner …');
  const gegner = new Gegner({ szene: grafik.szene, welt, kamera: grafik.kamera, vorlage: held, effekte, platz: kampfplatz, gruppen: gegnerGruppen });
  await gegner.laden(loader);
  kam.imWeg = () => gegner.liste.filter(g => g.aktiv && !g.tot).map(g => g.p);   // Ulti-Kamera weicht ihnen aus
  for (const r of rituale) effekte.zeichen.neu({ art: 'bann', an: true, farbe: '#9e1c26', u: 0.58, kraft: 0.42, dreh: 0, ...r });   // eingebranntes Zeichen des Schwarzen Zirkels, glimmt dauernd
  fortschritt(0.68, 'Leute …');
  // Figuren der Karte (Elbfurt: Leute im Lager, der Verwundete) nach dem Vorbild des Helden; Takt über karteBild
  try { await figuren?.(held, loader, grafik.r); } catch (e) { console.warn('Figuren der Karte:', e); }
  fortschritt(0.7, 'Rüstzeug …');
  // Zu zweit: der andere Held, gebaut wie die Gegner vor dem Anhängen der Waffen; ist ein Ziel wie Puppen und Gegner
  const mitspieler = new Mitspieler({ szene: grafik.szene, welt, kamera: grafik.kamera, vorlage: held, effekte, loader });
  // Großer Gegner der Insel (marker.boss, kampf/grosse.js): eigene Ziele-Gruppe mit Schwachstellen
  const boss = await grosserGegner({ szene: grafik.szene, welt, gegner, effekte, marker: marker?.boss, karte: marker, hoehe: (x, z) => KARTE.hoehe(x, z), stufe: grafik.stufe }, loader, KARTE.gemerkt);
  const ziele = new Ziele(...[puppen, strohmaenner, arenaStroh, gegner, boss, mitspieler].filter(Boolean));
  const gezeichnet = new Gezeichnet(grafik.szene, grafik.kamera);
  // Zauber mit echtem Feuer (Volumen), Funken, Rauch, Blitz und Schlund; auf „leicht“ mit weniger Schritten im Feuer
  const zauberbild = new Zauberbild(grafik.szene, { kamera: grafik.kamera, effekte, stufe: grafik.stufe });
  staub.bilder = druck.bilder = zauberbild;   // Staub der Bewegung kommt aus demselben Teilchen-Vorrat
  for (const S of [stellen, arena?.stellen]) if (S) S.bilder = zauberbild;   // Funken und Rauch der Feuerstellen ebenso
  strohmaenner.zb = zauberbild; heldFuss = () => steuerung.fuss;
  if (arenaStroh) arenaStroh.zb = zauberbild;
  // Nachbild (Leuchten, Hitzeflimmern, Frost, Blitz) und Bildrand-Puls bei Treffern (hängt an der Kamera)
  const nachbild = grafik.nachbild || new Nachbild(grafik);   // bleibt über die Durchgänge (seine Shader sind gebaut)
  if (KARTE.STIMMUNG) nachbild.toenung(KARTE.STIMMUNG.farbe, KARTE.STIMMUNG.schatten, KARTE.STIMMUNG.saett);
  if (!grafik.nachbild) grafik.nachbildSetzen(nachbild);
  zauberbild.nachbild = nachbild;
  grafik.szene.add(grafik.kamera);
  zauberbild.puls = randPuls(grafik.kamera);
  const waffen = new Waffen({ held, steuerung, kam, welt, kapsel, effekte, gezeichnet, puppen: ziele, zahlen, zauberbild });
  zahlen.held = () => waffen.fk.brust();
  // Ulti über den Inselwechsel (Spielvideo 16.12.: nach jedem Wechsel wieder voll): beim Verlassen gemerkt, beim Ankommen gelesen
  const ULTI_MERKEN = 'ashveil.ulti';
  const ultiMerken = () => { try { sessionStorage.setItem(ULTI_MERKEN, String(waffen.ulti)); } catch (e) { /* ohne Speicher */ } };
  if (kq.has('von')) { try { const u = parseFloat(sessionStorage.getItem(ULTI_MERKEN)); if (Number.isFinite(u)) waffen.ulti = Math.max(0, Math.min(1, u)); } catch (e) { /* ohne Speicher */ } }
  // Effekt-Töne aus Dateien (Schritte, Sprünge, Treffer, Feuer); bis sie geladen sind, die Synth-Töne
  toene.ohr.kamera = grafik.kamera; toene.laden();
  // Töne: Aus-Schalter und Lautstärke (Pause und Hauptmenü), gilt auch für die Zauber-Töne mit eigenem Ausgang
  tonAnwenden(tonLesen(), zauberbild);
  waffen.bodenTon = KARTE.BODEN_TON || 'stein';
  // Warnflächen und Bodenformen der Kits folgen dem Gelände (Strahl von oben auf die Welt)
  zauberbild.bodenHoehe = (x, z, y) => waffen.boden(new T.Vector3(x, y + 3, z), 7)?.y;
  // Freie Höhe über einem Bodenpunkt (Gewölbe, Gänge), höchstens max m: hohe Zauberformen passen sich an
  zauberbild.freieHoehe = (p, max) => { const h = waffen.strahl(new T.Vector3(p.x, p.y + 0.3, p.z), new T.Vector3(0, 1, 0), max, true); return h ? h.t + 0.3 : max; };
  // Enge Räume (Ego-Sicht, z. B. Krypta): Wolken messen den Abstand zu Wänden und Decke und bleiben davor (bilderbuch.js, wandMessen)
  zauberbild.engerRaum = () => kam.eng;
  zauberbild.freieWeite = (p, r, max) => waffen.strahl(p, r, max, true)?.t ?? max;
  zauberbild.gangRichtung = (p, w) => waffen.gangRichtung(p, w);
  // Held aus der Heldenerschaffung (Klasse, Waffe, gewürfeltes Element). Er steht fest (Wunsch 15.12., im Konto oder als Gast
  // im Browser); ohne Helden öffnet sich die Wahl. Nur auf dem Testgelände (?karte=lichtung, test) lassen sich Klasse und
  // Element ausprobieren: das gilt bis zum Neuladen des Tabs (sessionStorage ashveil.test) und ändert den Helden nicht.
  const held0 = heldLesen();
  let heldJetzt = held0;
  let test = null;
  if (TESTKARTE) { try { test = JSON.parse(sessionStorage.getItem('ashveil.test')) || null; } catch (e) { /* keiner */ } }
  let klasse = test?.klasse || held0?.klasse || 'krieger';
  // ohne Helden (automatische Prüfungen mit ?ohnefang): Klasse und Element wie bisher aus dem Speicher
  try { const k = localStorage.getItem('ashveil.klasse'); if (!held0 && !test?.klasse && KLASSEN[k]) klasse = k; } catch (e) { /* ohne Speicher */ }
  waffen.klasseSetzen(klasse, (test?.klasse ? test.waffe : held0?.waffe) || null);
  let element = test?.element || held0?.element || 'schwarzfeuer';
  try { if (!held0 && !test?.element) element = localStorage.getItem('ashveil.element') || element; } catch (e) { /* ohne Speicher */ }
  waffen.elementSetzen(element);
  const testMerken = t => { test = { ...(test || {}), ...t }; try { sessionStorage.setItem('ashveil.test', JSON.stringify(test)); } catch (e) { /* ohne Speicher */ } };
  // Konto im Hintergrund prüfen (angemeldet: eine Heldenerschaffung hier im Spiel landet im Konto, Werte gehen ans Konto)
  const kontoModul = import('./konto/konto.js?v=n0.136').then(K => (K.sitzung().catch(() => null), K)).catch(e => { console.warn('Konto nicht geladen', e); return null; });
  await waffen.laden_(loader, TESTKARTE);
  // Figur und Waffe der Klasse im Element (figuren56.js), nachdem Gegner, Leute und Mitspieler ihre Klone haben
  await klasseAnziehen(loader, held, klasse, element, klasse === held0?.klasse ? held0.stufe : 1);
  // Ein normaler Kampf zählt nur, solange ein Gegner nah ist (22 m, wie bei den Ausgängen) oder den Helden sieht: Sonst blieb die Pforte
  // auf dem Friedhof ohne Hinweis, weil 30 m weiter noch ein Adept in seiner Deckung stand
  const bedraengt = g => g.aktiv && !g.tot && g.zustand !== 'lauern' && (g.sicht || Math.hypot(g.p.x - steuerung.fuss.x, g.p.z - steuerung.fuss.z) < 22);
  waffen.imKampf = () => gegner.gruppen.some(G => G.zustand === 'kampf' && (G.titel || G.welle || G.boss || G.glieder.some(bedraengt))) || (!!boss?.kampf && !['ruht', 'tot', 'fertig'].includes(boss.zustand));
  fortschritt(0.74, 'Welt …');
  mitspieler.waffenVon(held);
  // Impact-Bild: ein bis zwei Bilder in Schwarz-Weiß umgekehrt, nur noch bei der Ulti (n = 2) und höchstens alle 4 s.
  // Spielvideo 16.12.: bei jedem kritischen Treffer und jeder vollen Ladung (Felsbrocken) blitzte das Bild 19-mal in 6 Minuten
  // weiß auf und las sich wie ein Grafikfehler; Treffer und volle Ladung behalten Wackeln und Bass. Bei gedämpften Blitzen nie.
  let einschlagZuletzt = -1e9;
  waffen.beiEinschlag = (n = 1) => {
    const jetzt = performance.now();
    if (n < 2 || RUHE.sanft || jetzt - einschlagZuletzt < 4000) return;
    einschlagZuletzt = jetzt;
    document.body.classList.add('einschlag');
    setTimeout(() => { document.body.classList.remove('einschlag'); if (n > 1) { document.body.classList.add('einschlag2'); setTimeout(() => document.body.classList.remove('einschlag2'), 60); } }, 55);
  };
  const anzeige = new Kampfanzeige();
  const zustand = new Zustand();
  zauberbild.machtVon = () => schrittVon(zustand.stufe) / 7;   // die Zauber wachsen in denselben Schritten wie das Aussehen des Helden
  waffen.zustand = zustand;
  // Stufe und Erfahrung des Helden bleiben (Konto bzw. Browser), solange er mit seiner eigenen Klasse spielt
  const heldGilt = () => !!heldJetzt && waffen.klasse === heldJetzt.klasse;
  if (heldGilt() && (heldJetzt.stufe > 1 || heldJetzt.xp > 0)) { zustand.stufe = Math.max(1, Math.min(99, heldJetzt.stufe | 0)); zustand.xp = Math.max(0, +heldJetzt.xp || 0); }
  let feldzug = null;
  let werte = null, werteSichern = null;   // Werte fürs Profil (konto/spiel_werte.js), angeschlossen vor der Schleife
  // Erfahrung: Schaden an Gegnern zählt voll (Sieg gibt mehr), an Puppen ein Viertel
  waffen.beiSchaden = (ziel, n, folge) => zustand.erfahrung(folge ? folge.xp : n * 0.25);
  waffen.beiTreffer = (ziel, folge) => anzeige.treffer(!!folge?.besiegt);
  // Held getroffen: Leben, rote Zahl, roter Rand, Wackeln, kleiner Stoß; schwere Hiebe lassen ihn zucken
  let schlagVon = null;   // letzter Schlag auf den Helden (Richtung, Zeit): bestimmt, wohin er fällt
  gegner.beiTreffer = ({ schaden, richtung, wucht, schwer, von = null }) => {
    if (zustand.schutz > 0 || zustand.tot) return;   // Schutz nach der Wiederkehr
    const roh = schaden;
    schaden = waffen.fk.abfangen(schaden, { richtung, von });   // Konter, Unbeugsam, Schutzwort
    // Ton: aufgefangen (Schild, Hülle) klingt wie ein Block, sonst Schlag in den Körper
    if (schaden < roh * 0.6) toene.spiele('block');
    else if (!toene.spiele('held_getroffen', { pegel: schwer ? 1.1 : 0.9 })) klangHieb({ waffe: 'schwert', krit: schwer });
    zustand.schaden(schaden);
    const brust = steuerung.fuss.clone(); brust.y += 1.35;
    zahlen.zeige(brust, schaden, { eigen: true });
    anzeige.schmerz(0.55 + wucht * 0.4);
    effekte.wucht({ wackeln: schwer ? 14 : 8 });
    // Kopf und Kamera geben in Schlagrichtung nach
    { const quer = richtung.x * Math.cos(kam.gier) - richtung.z * Math.sin(kam.gier), vor = -richtung.x * Math.sin(kam.gier) - richtung.z * Math.cos(kam.gier), s = schwer ? 1.6 : 0.9;
      kam.ruck({ gier: -quer * s * 0.6, nick: -vor * s * 0.7, neig: -quer * s }); }
    zauberbild.trefferStoff(brust.addScaledVector(richtung, -0.2), richtung, 0.5, { puppe: false });
    steuerung.v.addScaledVector(richtung, wucht * 3.2);
    schlagVon = { r: richtung.clone(), t: performance.now() };
    held.zucken(richtung, schwer ? 1.1 : 0.7);   // Stoß im Rumpf auch mitten im Hieb oder Zauber
    if (!zustand.tot && !waffen.beschaeftigt) {
      // leichter Treffer je Richtung (woher der Schlag kommt), schwerer wie bisher
      const fx = Math.sin(steuerung.blick), fz = Math.cos(steuerung.blick), vorn = -(fx * richtung.x + fz * richtung.z), rechts = -(-fz * richtung.x + fx * richtung.z);
      const seite = vorn > 0.707 ? 'Vorn' : vorn < -0.707 ? 'Hinten' : rechts > 0 ? 'Rechts' : 'Links';
      const name = schwer ? (held.hat('Treffer_Schwer_' + seite) ? 'Treffer_Schwer_' + seite : 'Treffer_Schwer') : held.hat('Treffer_Leicht_' + seite) ? 'Treffer_Leicht_' + seite : 'Treffer_Leicht';
      held.spiele(name, { voll: false, ein: 0.04, aus: 0.2, tempo: 1.3 });
    }
  };
  // Gemeinsam spielen: Raum, Einladelink, Freunde; Treffer vom Mitspieler wirken wie ein Gegner-Hieb
  // Raum bis vier: der Ersteller rechnet die Gegner für alle (netz/gegnernetz.js), auf den Inseln und während einer Welle treffen sich Spieler nicht
  const netz = NETZ = new Netz({ grafik, held, steuerung, waffen, zustand, effekte, gezeichnet, zauberbild, mitspieler, tageszeit, gegner, raumWeiter: RAUM_WEITER });
  netz.beiStufe = f => { if (aufstieg.t < 0) aufstieg.los(f.z.p, () => f.gesehen ? f.z.p : null); };
  netz.beiTreffer = gegner.beiTreffer;
  // Fäden der gestärkten Gegner zeichnet jeder Spieler selbst aus dem Stand: ohne Netz-Spiegel
  { const o = netz.abtaster.original.e; gegner.lokalFx = Object.fromEntries(['strahl', 'ring', 'rauch', 'funken'].map(n => [n, o[n] || effekte[n].bind(effekte)])); }
  // Glockenleib: Schritte, Staub und Wackeln zeichnet jeder selbst (ohne Spiegel); rechnet allein oder als Gastgeber, Stand über gegnerNetz
  if (boss) {
    const o = netz.abtaster.original.e;
    boss.fx = Object.fromEntries(['strahl', 'ring', 'rauch', 'funken', 'splitter', 'blitz', 'feuer', 'feuerspur', 'muendung', 'leuchtspur', 'wucht'].map(n => [n, o[n] || effekte[n].bind(effekte)]));
    boss.element = () => waffen.E?.art || null;
    boss.steuerung = steuerung; boss.tageszeit = tageszeit;   // Sturm (kampf/sturmbruecke.js): schiebt den eigenen Helden und färbt die Luft
    boss.netz = netz.gegnerNetz;
    if (netz.gegnerNetz) netz.gegnerNetz.boss = boss;
  }
  // Gemeinsam: alle auf der Karte und Insel des Erstellers. Er meldet seinen Ort (netz.ortSenden); ein Gast an einem anderen Ort lädt
  // dorthin neu. Übergänge zwischen Inseln öffnet nur der Ersteller, die Gäste kommen mit. Gegner-Nachrichten tragen den Ort.
  const ORT = { karte: KARTE === testKarte ? 'test' : KARTE === lichtung ? 'lichtung' : karteName, insel: KARTE.INSEL || '', heim: heimWert(KARTE.HEIM || 0, KARTE.NACHT) };   // heim: Rang und Vorzeichen in einer Zahl (feldzug/heim_daten.js)
  netz.ort = ORT;
  if (netz.gegnerNetz) netz.gegnerNetz.ort = ORT.karte + ':' + ORT.insel + (ORT.heim ? ':' + ORT.heim : '');
  netz.beiOrt = m => {
    const karte = m.karte || STANDARD_KARTE, insel = m.insel || '', heim = +m.heim || 0;
    if (karte === ORT.karte && insel === ORT.insel && heim === ORT.heim) return;
    netz.ortWechselt = true;
    if (uebergang && karte === ORT.karte) { uebergang.folgen(insel, '', m.an, heim); return; }
    const q = new URLSearchParams(location.search);
    q.set('karte', karte);
    insel ? q.set('insel', insel) : q.delete('insel');
    q.delete('von'); q.delete('an'); heim ? q.set('heim', heim) : q.delete('heim'); q.set('direkt', '');
    const url = location.pathname + '?' + String(q).replace(/=(&|$)/g, '$1') + location.hash;
    if (!kq.has('neuladen')) { inselWechseln(url); return; }   // im Tab, das Vollbild bleibt
    verlassenErlauben();
    location.replace(url);
  };
  if (uebergang) {
    // Ausgänge zu, solange ein Bosskampf läuft (Rückmeldung 15.12.: beim Ausweichen im Kampf versehentlich zur Krypta): großer Gegner
    // wach (nicht ruhend, tot oder fertig) oder eine Gruppe mit boss/titel/welle im Kampf (Zirkelmagister, Wellen der Brücke, Besessener)
    // Ist der Magister tot, hält nur noch auf, wer nahe ist: sonst versperrt ein Adept in seiner Deckung am anderen Ende den Ausgang
    const verfolgt = g => g.aktiv && !g.tot && g.zustand !== 'lauern' && (g.w.magier || Math.hypot(g.p.x - steuerung.fuss.x, g.p.z - steuerung.fuss.z) < 22);
    uebergang.gesperrt = () => (!!boss?.kampf && !['ruht', 'tot', 'fertig'].includes(boss.zustand))
      || gegner.gruppen.some(G => G.zustand === 'kampf' && (G.titel || G.welle || (G.boss && G.glieder.some(verfolgt))));
    uebergang.darf = () => netz.fuehrt;
    uebergang.beiWechsel = (ziel, an, heim = 0) => netz.ortMelden({ karte: ORT.karte, insel: ziel, an, heim });
    uebergang.vorWechsel = ultiMerken;
    // Inselwechsel ohne Neuladen der Seite (Wunsch 15.12.: Vollbild und gefangene Maus bleiben, Renderer, Shader und Module sind
    // schon da). Seit n0.116 auch im Raum: Verbindung trennen, die Insel im Tab aufbauen und denselben Raum gleich wieder betreten
    // (wie beim Neuladen, nur ohne Seitenwechsel; die anderen folgen dem Ersteller ebenso im Tab). Nur ?neuladen geht über die Adresse.
    uebergang.ohneNeuladen = url => {
      if (kq.has('neuladen')) return false;
      inselWechseln(url);
      return true;
    };
  }
  // Sprengstelle (Insel 6, Bresche): wer anlegt, meldet es; die anderen am selben Ort zünden dieselbe Lunte (Knall rechnet jeder selbst)
  if (spreng) {
    spreng.beiAnlegen = i => netz.karteSenden?.({ k: 'spreng', i });
    netz.beiKarte = m => {
      if (m.o?.karte !== ORT.karte || m.o?.insel !== ORT.insel || (+m.o?.heim || 0) !== ORT.heim) return;
      if (m.k === 'spreng') spreng.ausloesen(m.i);
      else if (m.k === 'spreng_offen') spreng.oeffnen(m.i);
    };
    // wer später dazukommt, kennt die offene Bresche sonst nur aus dem eigenen Tab: der Ersteller nennt bei jeder neuen Verbindung,
    // was bei ihm schon offen ist (still, ohne Knall)
    netz.karteNeu = () => { if (netz.raum?.binErsteller) for (const s of spreng.liste) if (s.zustand === 'offen') netz.karteSenden?.({ k: 'spreng_offen', i: s.i }); };
  }
  // Knall der Sprengstelle: jeder zeichnet ihn selbst (Effekte ohne Netz-Spiegel), trifft nur den eigenen Helden; weckt (Gastgeber/allein)
  // den großen Gegner. Lunte: Funken am Fass bis zum Knall.
  let lunten = [], weckenT = 0;
  const lokalFx = n => netz.abtaster?.original?.e?.[n] || effekte[n].bind(effekte);
  const sprengKnall = (k) => {
    const p = new T.Vector3(...k.p), m = new T.Vector3(...(k.mauer || k.p));
    lokalFx('feuer')(p.clone(), 3, { dauer: 2.4, welle: 0 });
    lokalFx('rauch')(p.clone(), { n: 14, farbe: '#3b3631', groesse: 2.2, dauer: 2.6, tempo: 2.8 });
    for (let j = -2; j <= 2; j++) {
      const q = m.clone(); q.x += j * 1.6 * Math.cos(k.dreh || 0); q.z -= j * 1.6 * Math.sin(k.dreh || 0); q.y += (j % 2) * 1.2;
      lokalFx('rauch')(q, { n: 6, farbe: '#5f574e', groesse: 2.6, dauer: 3.2, tempo: 2.2 });
      lokalFx('splitter')?.(q, { n: 14, farbe: '#8d8070', tempo: 7, dauer: 1.2, groesse: 0.12 });
    }
    lokalFx('ring')(p.clone().setY(p.y - 0.5), '#ff8a3c', k.r || 5, 0.5);
    lokalFx('wucht')?.({ wackeln: 24 });
    toene.spiele('feuerball_einschlag', { p, pegel: 1.6, tief: 3 }); toene.spiele('erde_explosion', { p, pegel: 1.2, tief: 5, nach: 0.05 });
    toene.spiele('einschlag_stein', { p: m, pegel: 1.5, tief: 8, nach: 0.12 });
    const f = steuerung.fuss, d = Math.hypot(f.x - p.x, f.z - p.z);
    if (d < (k.r || 5) && Math.abs(f.y - p.y) < 4) gegner.beiTreffer({ schaden: Math.round((k.schaden ?? 40) * (1 - 0.5 * d / (k.r || 5))), richtung: new T.Vector3(f.x - p.x, 0, f.z - p.z + 0.01).normalize(), wucht: k.wucht ?? 2.2, schwer: true });
    if (k.weckt) weckenT = 1.6;   // erst die Meldung der Mauer, dann hört ihn der große Gegner
  };
  let fallZeit = 0, irrZeit = 0;
  // Tod je Richtung des letzten Schlags (treffer_varianten.glb); ohne Schlag (Sturz) nach vorn. Ton, wenn die Hüfte am Boden ist
  const todClip = () => {
    const s = schlagVon && performance.now() - schlagVon.t < 600 ? schlagVon.r : null, fx = Math.sin(steuerung.blick), fz = Math.cos(steuerung.blick);
    const l = s ? Math.hypot(s.x, s.z) || 1 : 1, vorn = s ? -(fx * s.x + fz * s.z) / l : -1, rechts = s ? (fz * s.x - fx * s.z) / l : 0;
    const [name, ton] = vorn > 0.707 ? ['Tod_Rueckwaerts', 0.85] : vorn < -0.707 ? ['Tod_Vorwaerts', 1.2] : rechts > 0 ? ['Tod_Links', 0.8] : ['Tod_Rechts', 1.1];
    return held.hat(name) ? { name, ton } : { name: held.hat('Tod') ? 'Tod' : 'Treffer_Umgeworfen', ton: 0.8 };
  };
  // Wiederkehr: zufälliger Punkt (nicht derselbe wie zuletzt, möglichst weit weg von den Mitspielern)
  const SCHUTZ = 3;
  let letzterPunkt = -1, schutzT = 0;
  const wiederkehrPunkt = () => {
    const mp = mitspieler.punkte;
    const fern = s => mp.length ? Math.min(1, Math.min(...mp.map(p => s.p.distanceTo(p))) / 40) : 0;
    const rang = s => s.ab == null ? 0 : gegner.gruppen?.[s.ab]?.zustand === 'besiegt' && (!s.oben || boss?.oben) ? s.ab + (s.oben ? 1.5 : 1) : -1, hoch = Math.max(...spawns.map(rang)), da = spawns.map((s, i) => ({ s, i })).filter(x => rang(x.s) === hoch);   // ab: erst, wenn diese Gruppe besiegt ist, dann statt der früheren; oben: erst, wenn der Held schon einmal dort war (Hülle der Insel)
    let wahl = da.map(({ s, i }) => ({ s, i, w: Math.random() + fern(s) })).filter(x => x.i !== letzterPunkt || da.length === 1);
    wahl.sort((a, b) => b.w - a.w);
    const { s, i } = wahl[0];
    letzterPunkt = i;
    steuerung.zurueck(s.p, s.blick); kam.gier = s.blick - Math.PI; kam.nick = -0.18;
  };
  // Schutz sichtbar machen: Ring am Boden und Hinweis, der Held flackert leicht
  const schutzZeigen = () => {
    schutzT = 0;
    effekte.ring(steuerung.fuss.clone().setY(steuerung.fuss.y + 0.05), waffen.E.kante, 1.6, 0.8);
    anzeige.meldung({ text: 'Zurück', unter: SCHUTZ + ' s geschützt' });
  };
  const schutzBild = dt => {
    schutzT += dt;
    held.huelle.visible = zustand.schutz <= 0.05 || Math.sin(schutzT * 28) > -0.6;
    if (zustand.schutz <= dt) held.huelle.visible = true;
  };
  // Für automatische Prüfungen (nur mit ?ohnefang): Zugriff auf Figur und Steuerung
  // ?tg: Prüf-Zugriff wie bei ?ohnefang, aber sonst wie im echten Spiel (Pause, Maus, Konto)
  if (kq.has('ohnefang') || kq.has('tg')) window.__tg = { klasseAnziehen: (k, e, s) => klasseAnziehen(loader, held, k, e, s), elementStufe: (e, s) => elementStufe(held, e, s), steuerung, kapsel, held, kam, welt, plattformen, waffen, puppen, strohmaenner, ziele, effekte, gezeichnet, zauberbild, zahlen, eingabe, gegner, boss, zustand, kampfplatz, tageszeit, grafik, netz, mitspieler, krypta, innen, druck, windSchweif, aufstieg, kamWaende };

  // Erste Bilder vorab zeichnen, damit die Shader fertig sind, bevor der Spieler klickt
  fortschritt(0.8, 'Shader …');
  // Zauberbilder und Rauschen kommen aus dem Nebenprozess: vor dem Vorwärmen da sein, sonst wandern sie im ersten Kampf zur Grafikkarte
  await Promise.race([import('./kampf/bilderbuch.js?v=n0.136').then(m => m.blaetterFertig()), new Promise(r => setTimeout(r, 6000))]);
  welt.step();
  steuerung.nachher();
  held.huelle.position.copy(steuerung.fuss);
  held.huelle.rotation.y = steuerung.blick;
  held.bild(0.016, { tempo: 0, amBoden: true, steigt: false });
  kamWaende?.bild(steuerung.fuss, true);
  kam.folgen(0.016, steuerung.fuss, true);
  grafik.sonneFolgen(steuerung.fuss);
  effekte.vorwaermen(steuerung.fuss.clone().setY(-60)); aufstieg.vorwaermen(steuerung.fuss.clone().setY(-60));
  // Gegner knapp unter dem Boden beim Helden: so liegen sie auch im Sonnenschatten und dessen Shader entstehen jetzt statt bei der
  // ersten Welle (der Ladeschirm deckt das Bild noch ab)
  gegner.vorwaermen(steuerung.fuss.clone().setY(steuerung.fuss.y - 4));
  // Alles andere einmal mitzeichnen, auch was fern, außer Sicht oder ausgeblendet ist (vorzeigen.js): sonst entstehen Shader, Puffer und
  // Textur-Uploads erst, wenn es ins Bild kommt (Hängermessung 17.12., am Handy 25.12.). Freie Mitspieler-Plätze nur im Raum
  held.ladestockBauen();
  const wieder = allesZeigen(grafik.szene, { ohne: netz.raum?.code || RAUM_WEITER || kq.has('raum') ? [] : mitspieler.plaetze.map(f => f.held.huelle) });
  grafik._leere = []; grafik._leereT = 0;   // solange keine leeren Netze ausblenden
  // Beim Vorwärmen nichts aus dem Bildpuffer kopieren: die Szenentiefe fürs Feuer (viewportDepthTexture) läse sonst die Tiefe der
  // Leinwand statt des Bildziels (unter WebGL „glBlitFramebuffer: Depth/stencil buffer format combination not allowed“ nach
  // einem Inselwechsel auf „leicht“). Zum Übersetzen der Shader braucht es die Kopie nicht, das erste echte Bild kopiert richtig.
  if (grafik.r.compileAsync) {
    const be = grafik.r.backend, kopie = be?.copyFramebufferToTexture;
    if (kopie) be.copyFramebufferToTexture = () => {};
    try { await grafik.vorwaermen(); } catch (e) { /* zeichnet dann beim ersten Bild */ }
    finally { if (kopie) be.copyFramebufferToTexture = kopie; }
  }
  grafik.bild(); grafik.bild();   // zweimal: auf „leicht“ zeichnet erst das zweite Bild den Schatten (und baut dessen Shader)
  wieder(); grafik._leere = null;
  // Inselwechsel ohne Neuladen: Texturen der alten Insel freigeben, die die neue nicht mehr nutzt (Held, Gegner und Effekte sind
  // neu geladen; was in Modulen zwischengespeichert ist und wieder vorkommt, bleibt)
  if (DAUER.alteTex) {
    const jetzt = new Set(), gesehen = new Set(); grafik.szene.traverse(o => texturenSammeln(o.material, jetzt, gesehen));
    let frei = 0; for (const t of DAUER.alteTex) if (!jetzt.has(t)) { t.dispose(); frei++; }
    for (const t of dauerBilderAlt()) if (!jetzt.has(t)) { t.dispose(); frei++; }
    DAUER.alteTex = null;
    if (window.__tg) window.__tg.texFrei = frei;
  }
  effekte.vorwaermenEnde(); aufstieg.vorwaermenEnde(); staub.vorwaermenEnde(); druck.vorwaermenEnde(); gegner.vorwaermenEnde();
  zauberbild.bereit();   // Feuer-Shader sind gebaut: Pools verstecken
  fortschritt(1, 'Fertig'); globalThis.HANDY?.fertig();
  if (window.__tg) window.__tg.ladePhasen = ladePhasen.filter(x => x.ms).map(x => x.schritt + ' ' + x.ms).join(' · ');
  spielLaeuft = true;

  // ---------- Pause-Tafel ----------
  const pause = $('#pause');
  HAENGER.anhaengen(grafik); HAENGER.knopf(); HAENGER.ort = () => [ORT.insel ? 'Insel ' + ORT.insel : ORT.karte, waffen.klasse, waffen.element].join(' ');   // schreibt mit, wann es hakt (Handy, sonst ?haenger)
  anzeige.zustand(zustand, 0);   // Stufe und Leben schon richtig, bevor das Ladebild geht (sonst kurz „Stufe 1“)
  $('#laden').hidden = true;
  // Nach dem Laden kein Pausenmenü (15.12.): das Bild läuft schon, ein Hinweis bittet um den Klick (oder eine Taste), der die Maus
  // fängt. Prüfungen (?ohnefang) und der Messlauf bleiben bei der Pause mit „Spielen“.
  const ohnePause = !kq.has('ohnefang') && !kq.has('messen');
  // Nach einem Inselwechsel ohne Neuladen ist die Maus meist noch gefangen: dann gleich weiter, ohne Hinweis
  pause.hidden = ohnePause || eingabe.gefangen;
  const klickHinweis = $('#klickHinweis');
  if (klickHinweis && globalThis.HANDY?.an) klickHinweis.textContent = 'Tippe ins Bild, um zu spielen';
  if (klickHinweis) klickHinweis.hidden = !ohnePause || eingabe.gefangen;
  $('#technik').textContent = `Technik: ${grafik.backend} · three.js r${T.REVISION} · Rapier`;
  const stufenKnoepfe = [...document.querySelectorAll('#stufen button')];
  const stufeZeigen = () => stufenKnoepfe.forEach(b => b.classList.toggle('an', b.dataset.stufe === grafik.stufe));
  stufeZeigen();
  let eigeneStufe = eigen;
  stufenKnoepfe.forEach(b => b.onclick = () => { grafik.stufeSetzen(b.dataset.stufe); stufeMerken(b.dataset.stufe); eigeneStufe = true; stufeZeigen(); });
  // (Töne: Regler weiter unten, ohne Klick-Ton beim Umschalten)
  // Blitze (Voll, Gedämpft) und Wackeln (Voll, Halb, Aus): Barrierefreiheit, gilt sofort
  let himmelBlitz = 0;
  for (const art of ['blitze', 'wackeln']) {
    const knoepfe = [...document.querySelectorAll(`#${art} button`)];
    const zeigen = () => knoepfe.forEach(b => b.classList.toggle('an', b.dataset.wert === RUHE[art]));
    knoepfe.forEach(b => b.onclick = () => { ruheSetzen(art, b.dataset.wert); zeigen(); });
    zeigen();
  }
  // Töne: Aus-Knopf und stufenloser Regler
  { const z = document.querySelector('#toene');
    if (z?.querySelector('[data-ton-regler]')) tonZeile({ knopf: z.querySelector('[data-ton-aus]'), regler: z.querySelector('[data-ton-regler]'), zahl: z.querySelector('[data-ton-zahl]'), zauberbild: () => zauberbild }); }
  // Tageszeit: Tag oder Nacht (dreht im Zeitraffer dorthin), Wechsel an oder aus
  const zeitKnoepfe = [...document.querySelectorAll('#tageszeit button')], laufKnoepfe = [...document.querySelectorAll('#zeitlauf button')];
  let zeitAlt = '';
  // Zu zweit bestimmt der Ersteller des Raums die Zeit: beim Gast sind die Knöpfe gesperrt
  const zeitZeigen = () => {
    const z = tageszeit.ziel, ziel = z != null ? (z >= 6 && z < 18 ? 'tag' : 'nacht') : tageszeit.stand;
    const gast = netz.gast, fest = tageszeit.fest;
    const k = ziel + tageszeit.lauf + tageszeit.uhrzeit.slice(0, 2) + gast + fest;
    if (k === zeitAlt) return; zeitAlt = k;
    zeitKnoepfe.forEach(b => b.classList.toggle('an', b.dataset.zeit === ziel));
    laufKnoepfe.forEach(b => b.classList.toggle('an', (b.dataset.lauf === 'an') === tageszeit.lauf));
    for (const b of [...zeitKnoepfe, ...laufKnoepfe]) b.disabled = gast || fest;
    $('#uhrzeit').textContent = tageszeit.uhrzeit.slice(0, 2) + ' Uhr';
    const hin = $('#zeitGast');
    hin.hidden = !gast && !fest;
    if (fest) hin.textContent = 'Der Blutmond steht still, solange die Insel heimgesucht ist';
    else if (gast) hin.textContent = 'Bestimmt ' + (netz.raum.ersteller?.name || 'der Ersteller') + ' (hat den Raum erstellt)';
  };
  zeitKnoepfe.forEach(b => b.onclick = () => { if (netz.gast) return; tageszeit.waehlen(b.dataset.zeit); netz.zeitSenden(); zeitZeigen(); });
  laufKnoepfe.forEach(b => b.onclick = () => { if (netz.gast) return; tageszeit.laufSetzen(b.dataset.lauf === 'an'); netz.zeitSenden(); zeitZeigen(); });
  netz.beiZeit = zeitZeigen;
  zeitZeigen();
  $('#los').onclick = () => eingabe.fangen();
  // Zum Testkampf: an den Rand des Kampfplatzes, Blick hinein
  const zumKampf = () => { steuerung.zurueck(kampfplatz.eingang, 0); kam.gier = -Math.PI; kam.nick = -0.18; };
  // kein Knopf „Zum Testkampf“ mehr in der Pause (Rückmeldung 11.12.): der Kampfplatz ist zu Fuß erreichbar, Prüfungen nehmen __tg.zumKampf
  if (window.__tg) Object.assign(window.__tg, { zumKampf, arena, arenaStroh, marker, karte: KARTE, uebergang, durchgang: DURCHGANG });
  // ?arena: gleich am Riss-Tor der Arena beginnen (Prüfungen)
  if (arena && new URLSearchParams(location.search).has('arena')) { steuerung.zurueck(arena.torPunkt(), Math.PI * 1.5); kam.gier = Math.PI / 2; kam.nick = -0.1; arena.zuendT = 0; arena.pruefen(steuerung.fuss); }
  // Bild des Helden, wie er jetzt aussieht (Element, Stufe, Verderbnis): erst in der Pause aufgenommen und nur, wenn sich etwas geändert hat
  let abbild = '', abbildVon = '';
  const heldAbbild = async () => {
    const jetzt = [waffen.klasse, waffen.element, zustand.stufe, held.verfall || 0].join(), kasten = $('#heldKasten .held-bild-gross'), zeigen = () => { kasten.style.backgroundImage = `url(${abbild})`; };
    if (abbild && abbildVon === jetzt) { zeigen(); return; }
    if ($('#pause').hidden) return;
    await new Promise(r => setTimeout(r, 120));
    const bild = await profilbildMachen(grafik, held, 400, 640).catch(() => null);
    if (bild) { abbild = bild; abbildVon = jetzt; zeigen(); }
  };
  // Held (Pause): Klasse, Waffe, Element; „Neuen Helden erschaffen“ öffnet die Heldenwahl
  const heldZeigen = () => {
    const K = KLASSEN[waffen.klasse], kasten = $('#heldKasten'), gilt = heldGilt();
    $('#heldKasten .wer').textContent = K ? K.titel : '';
    $('#heldKasten .was').textContent = [waffen.stand().waffen[0]?.titel, waffen.E?.name, !gilt && TESTKARTE && test ? 'zum Testen' : ''].filter(Boolean).join(' · ');
    kasten.style.setProperty('--k', K?.farbe || '#a49d8e');
    $('#heldKasten svg').innerHTML = K?.zeichen || '';
    $('#heldKasten .held-bild-gross').style.backgroundImage = K && !K.test ? `url(${heldBild(waffen.klasse, waffen.element)})` : '';
    heldAbbild();
    // Stufe mit Erfahrung bis zur nächsten, darunter die Fähigkeiten mit Wirkung und Abklingzeit
    const st = $('#heldKasten .held-stufe'); st.hidden = !gilt;
    st.firstElementChild.textContent = 'Stufe ' + zustand.stufe;
    st.querySelector('i b').style.transform = `scaleX(${Math.min(1, zustand.xp / zustand.noetig()).toFixed(3)})`;
    st.querySelector('small').textContent = Math.floor(zustand.xp) + ' / ' + zustand.noetig();
    $('#heldKasten .held-kit').innerHTML = (waffen.stand().faehig || []).map(f => `<li class="${f.ulti ? 'ulti' : ''}${f.zu ? ' zu' : ''}">${ZEICHEN[f.zeichen] || ''}<span><b>${f.titel}</b>${f.text ? `<small>${f.text}</small>` : ''}</span><kbd>${f.taste}</kbd><em>${f.zu ? 'ab Stufe ' + f.zu : f.ulti ? 'lädt durch Schaden' : f.max ? f.max + ' s' : ''}</em></li>`).join('');
  };
  const wahl = new Heldenwahl(h => {
    waffen.klasseSetzen(h.klasse, h.waffe);
    klasseAnziehen(loader, held, h.klasse, h.element, Math.max(1, h.stufe || 1));
    waffen.elementSetzen(h.element);
    if (wahl.test) testMerken({ klasse: h.klasse, waffe: h.waffe, element: h.element });
    else { heldJetzt = h; zustand.stufe = Math.max(1, h.stufe || 1); zustand.xp = h.xp || 0; }   // neu erschaffen (Einladelink ohne Helden)
    heldZeigen(); elementZeigenSpaeter();
    eingabe.fangen();
  });
  let elementZeigenSpaeter = () => {};
  // Der Held steht fest: kein „Neuen Helden erschaffen“ mehr. Auf dem Testgelände „Klasse testen“ (gilt bis zum Neuladen).
  $('#heldNeu').hidden = !TESTKARTE;
  $('#heldNeu').textContent = 'Klasse testen';
  $('#heldNeu').onclick = () => wahl.oeffnen({ abbrechbar: true, test: true, vorher: { klasse: waffen.klasse, waffe: waffen.waffe?.name } });
  // Gäste wechseln Klasse und Element frei: das geschieht auf der Bühne im Hauptmenü (js/auftakt/), der Feldzug geht danach hier weiter
  if (!TESTKARTE) kontoModul.then(K => {
    if (!K?.gastGewaehlt?.() || K.angemeldet() || !K.heldImBrowser()) return; const b = $('#heldNeu'); b.hidden = false; b.textContent = 'Klasse und Element wechseln';   // steht schon in index.html an seinem Platz: was hier verschoben wird, hält durchgang.js für neu und räumt es beim Inselwechsel weg
    b.onclick = () => { try { sessionStorage.setItem('ashveil.wechsel', '1'); } catch (e) { /* dann über das Profil */ } $('#zumMenue').click(); };
  });
  heldZeigen();
  if (!held0 && !new URLSearchParams(location.search).has('ohnefang')) { if (klickHinweis) klickHinweis.hidden = true; kontoModul.then(() => wahl.oeffnen({ abbrechbar: false })); }
  // Taste statt Klick: eine Taste zählt als Nutzer-Geste, damit darf die Seite die Maus fangen (nur solange der Hinweis steht)
  addEventListener('keydown', e => {
    if (!klickHinweis || klickHinweis.hidden || eingabe.gefangen || e.code === 'Escape' || e.code === 'Tab' || e.code === 'F11') return;
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    eingabe.fangen();
  });
  // Element wechseln (Pause): Zauber, Effekte und Farben folgen sofort
  // Fehlt ein spielbares Element in der Seite (alte, zwischengespeicherte index.html), Knopf aus dem Element-Blatt ergänzen
  const ELEMENT_KURZ = { schwarzfeuer: 'Brand, Fläche', dunkelblitz: 'Ladung, Betäubung', pesthauch: 'Gift-Stapel, Gas', schwarzwasser: 'Nässe, Stoß, Sog', grabeserde: 'Erschüttern, Wall, Gruben', blut: 'Bluten, Lebensraub, Blutpreis' };
  const elementReihe = document.querySelector('#elemente .reihe');
  if (elementReihe) for (const [id, E] of Object.entries(ELEMENTE)) {
    if (E.spielbar === false || elementReihe.querySelector(`button[data-element="${id}"]`)) continue;
    const b = document.createElement('button'); b.dataset.element = id; b.style.setProperty('--k', E.kanteHell ?? E.kante);
    b.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${ELEMENT_ZEICHEN[id] ?? ''}</svg><b></b><small></small>`;
    b.querySelector('b').textContent = E.name; b.querySelector('small').textContent = ELEMENT_KURZ[id] ?? '';
    elementReihe.append(b);
  }
  const elementKnoepfe = [...document.querySelectorAll('#elemente button[data-element]')];
  const elementZeigen = () => elementKnoepfe.forEach(b => b.classList.toggle('an', b.dataset.element === waffen.element));
  elementKnoepfe.forEach(b => b.onclick = () => {
    if (!TESTKARTE) return;
    waffen.elementSetzen(b.dataset.element); elementStufe(held, b.dataset.element, zustand.stufe);
    testMerken({ element: b.dataset.element });
    elementZeigen(); heldZeigen();
  });
  // Element wechseln nur auf dem Testgelände; in der Elbfurt bleibt das gewürfelte Element des Helden
  { const box = document.querySelector('#elemente'); if (box) box.hidden = !TESTKARTE; }
  elementZeigen();
  elementZeigenSpaeter = elementZeigen;
  // Messlauf (Pause: „Leistung messen“, oder ?messen[=leerlauf,gegner,feuer,ulti] mit &messdauer=s): vier Szenarien, Bericht zum Kopieren
  const messQ = new URLSearchParams(location.search);
  const messlauf = new Messlauf({
    steuerung, kam, waffen, gegner, kampfplatz, zustand, eingabe, grafik,
    version: new URL(import.meta.url).searchParams.get('v') || '',
    meldung: (text, unter) => anzeige.meldung({ text, unter }),
    fertig: bericht => {
      $('#messText').textContent = bericht; $('#messbericht').hidden = false; $('#messen').textContent = 'Leistung messen (etwa 6 Min.)';
      if (eingabe.gefangen) { eingabe.loesen(); if (messQ.has('ohnefang')) { eingabe.gefangen = false; document.body.classList.remove('gefangen'); pause.hidden = false; } }
      if (window.__tg) window.__tg.messbericht = bericht;
      // ?messen aus der Adresse nehmen (sonst startet F5 den Lauf wieder); die Zeitstempel bleiben für diese Seite an
      if (!messQ.has('ohnefang')) { try { const q = new URLSearchParams(location.search); q.delete('messen'); q.delete('messdauer'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q.toString().replace(/=(&|$)/g, '$1') : '')); } catch (e) { /* bleibt */ } }
    },
  }, { dauer: +messQ.get('messdauer') || 90, anlauf: messQ.has('messdauer') ? 2 : 5, nur: (messQ.get('messen') || '').split(',').filter(Boolean) });
  if (window.__tg) window.__tg.messlauf = messlauf;
  $('#messen').onclick = () => {
    if (messlauf.aktiv) { messlauf.abbrechen(); return; }
    // Grafikkarten-Zeit braucht Zeitstempel im Renderer (nur beim Laden einstellbar): einmal mit ?messen neu laden,
    // der Lauf beginnt dann mit dem Klick ins Bild (frischer Stand, gleiche Bedingungen bei jedem Lauf)
    if (grafik.backend === 'WebGPU' && !messQ.has('messen')) {
      verlassenErlauben();
      const q = new URLSearchParams(location.search); q.set('direkt', ''); q.set('messen', '');
      if (!['lichtung', 'test'].includes(q.get('karte'))) { q.set('karte', 'lichtung'); q.delete('insel'); q.delete('an'); q.delete('von'); }
      location.search = q.toString().replace(/=(&|$)/g, '$1');
      return;
    }
    $('#messen').textContent = 'Messlauf abbrechen'; messlauf.starten(); eingabe.fangen();
  };
  $('#messKopieren').onclick = async () => {
    try { await navigator.clipboard.writeText($('#messText').textContent); $('#messKopieren').textContent = 'Kopiert'; }
    catch (e) { getSelection().selectAllChildren($('#messText')); $('#messKopieren').textContent = 'Markiert: Strg+C'; }
    setTimeout(() => { $('#messKopieren').textContent = 'Kopieren'; }, 2000);
  };
  $('#messZu').onclick = () => { $('#messbericht').hidden = true; };
  let messAuto = messQ.has('messen');
  // Zurück ins Hauptmenü, seit n0.116 ohne Neuladen (Rückmeldung 16.12.: das Vollbild soll nie von allein enden): der Durchgang
  // geht wie beim Inselwechsel, einstieg.js baut das Menü im Tab neu auf, „Feldzug beginnen“ startet das Spiel wieder im Tab
  // (wiederStarten). Die Adresse verliert ?direkt, ?raum und ?gruppe (Rückmeldung 11.12.: F5 im Menü führte sonst wieder in den
  // Raum; Grafik-Schalter wie ?webgl bleiben). Der Raum bleibt für die anderen offen, das Hauptmenü bietet „Zurück in Raum“ an
  // (netz.js merkt ihn sich im Tab). F5 im Spiel lädt nur neu und bleibt im Raum.
  $('#zumMenue').onclick = () => {
    const q = new URLSearchParams(location.search); for (const k of ['direkt', 'ohnefang', 'raum', 'gruppe']) q.delete(k);
    if (ORT.karte === 'elbfurt' && offenerOrt(ORT.insel)) for (const k of ['karte', 'insel', 'von', 'an', 'heim']) q.delete(k);   // das Menü weiß selbst, wo der Held steht (feldzug/ort.js)
    const ziel = q.toString().replace(/=(&|$)/g, '$1');
    if (WECHSEL || typeof window.hauptmenueZeigen !== 'function' || kq.has('neuladen')) { verlassenErlauben(); location.search = ziel; return; }
    try { eingabe.loesen(); } catch (e) { /* weiter */ }
    try { abbauen(); } catch (e) { console.error('Abbau', e); try { netzTrennen(); DURCHGANG.abbauen(); szeneLeeren(); } catch (x) { /* weiter */ } }
    for (const id of ['#pause', '#klickHinweis', '#messbericht', '#laden']) $(id).hidden = true;
    history.replaceState(history.state, '', location.pathname + (ziel ? '?' + ziel : '') + location.hash);
    IM_MENUE = true;
    window.hauptmenueZeigen();
  };
  canvas.addEventListener('click', () => { if (!eingabe.gefangen && !tafeln.offen) eingabe.fangen(); });
  $('#pause').addEventListener('click', e => { if (e.target === $('#pause')) eingabe.fangen(); });
  // Regler-Tafel: Tab öffnet sie (Maus wird frei), Tab oder Klick ins Bild spielt weiter
  const wind = new Windstreifen();   // Wind-Streifen am Bildrand beim Rennen
  const bewTon = new Bewegungston();   // Fahrtwind, Absprung, Landung, Slide (gebaut, zusätzlich zu den Schritt-Dateien)
  if (window.__tg) window.__tg.bewTon = bewTon;
  if (window.__tg) window.__tg.wind = wind;
  const regler = new Regler(k => { if (k === 'breite' || k === 'alles') held.breiteSetzen(W.breite); });
  // Feldzug (Aufträge, Gespräche, Talente, Ausrüstung): Ansprechen mit G und große Tafeln, die Bausteine stehen in feldzug/anschluss.js
  const tafeln = new Tafeln({ eingabe });
  const ansprechen = new Ansprechen({ eingabe, steuerung, kamera: grafik.kamera, imKampf: () => waffen.imKampf() });
  eingabe.beiFang = (an, abgelehnt) => {
    if (an && messAuto) { messAuto = false; $('#messen').textContent = 'Messlauf abbrechen'; messlauf.starten(); }
    if (!an) messlauf.pausiert();
    if (an) { regler.umschalten(false); tafeln.zu(false); }
    const nachTafel = !!abgelehnt && performance.now() - tafeln.zuUm < 2500;   // Esc auf einer Tafel, der Browser gibt die Maus nicht her: Hinweis statt Pause
    if (klickHinweis) klickHinweis.hidden = !nachTafel;
    pause.hidden = an || nachTafel || regler.offen || !!tafeln.offen;
    if (!an) heldZeigen();   // Stufe auf dem neuesten Stand
    if (abgelehnt && !nachTafel) $('#los').textContent = 'Maus nicht gefangen, bitte noch einmal klicken';
  };
  // Maus-Zurück (browser_tasten.js) wie Esc: Regler zu und weiterspielen, Messbericht zu, aus der Pause zurück ins Spiel
  const hakenWeg = zurueckHaken(() => {
    if (tafeln.offen) { if (tafeln.offen.esc) tafeln.zu(); return true; }
    if (regler.offen) { eingabe.fangen(); return true; }
    if (!$('#messbericht').hidden) { $('#messbericht').hidden = true; return true; }
    if (!pause.hidden) { eingabe.fangen(); return true; }
    return false;
  });
  addEventListener('keydown', e => {
    if (e.code !== 'Tab') return;
    e.preventDefault();
    if (tafeln.offen) return;
    if (eingabe.gefangen) { regler.umschalten(true); eingabe.loesen(); if (new URLSearchParams(location.search).has('ohnefang')) { eingabe.gefangen = false; document.body.classList.remove('gefangen'); } }
    else if (regler.offen) eingabe.fangen();
  });

  // ---------- Schleife ----------
  // Fester Takt: Steuerung, Physik und Kampf rechnen immer in Schritten von 1/60 s, egal wie viele Bilder der Bildschirm zeigt
  // (gleiche Sprunghöhe und gleiches Tempo bei 30, 60 oder 144 Hz; Grundlage fürs Mehrspieler). Die Grafik zeigt Held, Gegner,
  // Plattformen und Geschosse zwischen den letzten zwei Schritten, so bleibt es auch bei 144 Hz weich.
  const DT = 1 / 60;
  let vorher = performance.now(), rest = 0, tempo = 0;
  let messStart = 0, messBilder = 0, messDauer = 0;
  // Auflösung nachführen: alle 2 s die mittlere Bildrate prüfen (nur im Spiel, nicht in der Pause oder im Hintergrund)
  // Auflösung nach Bildrate. Video 16.12.: fiel im Brückenkampf auf 57 % und blieb über eine Minute unten, weil sie erst über 57 B/s
  // wieder stieg, die Szene danach aber mit 45–56 B/s lief. Jetzt: senken unter 40 B/s, aber nur, solange Senken auch hilft (bringt
  // ein Schritt keine 8 %, rechnet der Prozessor und nicht die Grafik: zurück und 20 s Ruhe); steigen ab 50 B/s, und drückt ein
  // Schritt nach oben unter 44 B/s, zurück und diese Stufe 30 s nicht wieder versuchen
  // Jeder Wechsel legt die Bildziele neu an, das ist am Handy als Ruck zu sehen. Dort senkt die Automatik darum erst nach zwei langsamen
  // Messungen, wartet nach jedem vergeblichen Versuch dreimal so lange wie vorher (1, 3, 10 min; sonst sprang sie mit gedeckelten
  // 30 B/s im Stromsparmodus alle 20 s hin und her) und geht nicht mitten im Zauber oder Kampf wieder hinauf
  const HANDY_AN = !!globalThis.HANDY?.an; let aufGeduld = HANDY_AN ? 3 : 1, aufTief = 0;
  const geduldiger = () => { if (HANDY_AN) aufGeduld = Math.min(30, aufGeduld * 3); };
  let aufT = 0, aufN = 0, aufRuhe = 0, aufSperre = 0, aufDeckel = 1, aufDeckelT = 0, aufLetzt = null, aufVor = 0, aufSchritt = 0;
  const fussAlt = steuerung.fuss.clone(), fussZ = new T.Vector3();
  let figurY = steuerung.fuss.y;
  let kinoKlasse = false;   // body.kino während der Kamerafahrt (Fadenkreuz aus)
  for (const pl of plattformen) pl.pAlt = pl.p;

  let zuruckWarte = 0;
  const schritt = dt => {
    if (eingabe.gefangen) {
      // T: zum letzten Kontrollpunkt des Parkours, sonst zum Start; danach 10 s Pause (R ist jetzt eine Fähigkeit)
      zuruckWarte = Math.max(0, zuruckWarte - dt);
      if (eingabe.neu('KeyT') && zuruckWarte > 0) anzeige.meldung({ text: 'Noch nicht', unter: 'Zurücksetzen wieder in ' + Math.ceil(zuruckWarte) + ' s' });
      else if (eingabe.neu('KeyT')) {
        zuruckWarte = 10;
        const kp = lauf?.zurueckPunkt();
        if (kp) { steuerung.zurueck(kp.p, kp.blick); kam.gier = kp.blick - Math.PI; kam.nick = -0.18; }
        else wiederkehrPunkt();
      }
      if (eingabe.neu('F3')) pruef.umschalten();
      if (eingabe.neu('F4')) waffen.zonenZeigen = !waffen.zonenZeigen;   // Prüfhilfe: Trefferzonen der Hiebe
    }
    // Zeit-Vertrag (kampf/zeit.js): Plattformen gehören zur Welt und stehen im Einfrieren
    const uhr0 = waffen.zeit.uhren(dt, { gefroren: waffen.gefroren });
    for (const pl of plattformen) { pl.pAlt = pl.p; pl.bild(uhr0.welt); }   // bild() legt eine neue Lage an, die alte bleibt für die Grafik
    // Gefallen: keine Eingabe, nach 3,5 s am Rand des Kampfplatzes weiter
    const spielt = eingabe.gefangen && !zustand.tot && !waffen.fremdHalt && !uebergang?.unterwegs;   // Ulti des Mitspielers: alle halten inne
    if (zustand.tot) {
      fallZeit += uhr0.welt;
      // Tod: nach kurzer Zeit an einem zufälligen Wiederkehr-Punkt, 3 s Schutz
      // Zu mehreren bleiben die Gegner stehen, solange noch jemand kämpft (der Ersteller rechnet sie)
      if (fallZeit > 2.5) { fallZeit = 0; zustand.zurueck(SCHUTZ); held.neuStellen(); if (!netz.gegnerBleiben) gegner.allesZurueck(); wiederkehrPunkt(); schutzZeigen(); }
    }
    ansprechen.bild(spielt && !kam.kino);
    feldzug?.schritt(dt, spielt);
    // Waffen zuerst: sie setzen Lauftempo, Blickrichtung und Zielen für diesen Schritt
    waffen.bild(dt, spielt ? eingabe : LEER);
    // Ego-Sicht: die Figur schaut immer dorthin, wohin die Kamera schaut (Laufen wird zum seitlichen Schreiten)
    if (kam.egoIst > 0.5 && steuerung.mod.blick == null && !kam.kino) steuerung.mod.blick = kam.gier + Math.PI;
    // Treffer-Stopp: Figur und Gegner halten kurz an. Ulti friert die Welt ein: Gegner stehen ganz still
    const uhr = waffen.zeit.uhren(dt, { stopp: waffen.stopp, gefroren: waffen.gefroren, gehalten: waffen.fremdHalt });
    const dtTreffer = uhr.welt;
    // blick und angriff: Gegner lesen den Hieb des Helden (Zurücktreten) und greifen lieber von vorn an
    gegner.bewegen(dtTreffer, { fuss: steuerung.fuss, heldTot: zustand.tot || waffen.fk.verborgen, blick: steuerung.blick, angriff: waffen.angriff });
    boss?.bewegen(dtTreffer, { fuss: steuerung.fuss, heldTot: zustand.tot || waffen.fk.verborgen });
    // Ulti des Mitspielers: der eigene Held steht als echter Physikstopp (kein Fallen, keine Landung, kein Fallschaden)
    if (uhr.spieler > 0) tempo = steuerung.bild(dt, spielt ? eingabe : LEER, kam, plattformen);
    else steuerung.ereignis = null;
    welt.timestep = dt;
    welt.step();
    if (uhr.spieler > 0) steuerung.nachher();
    gegner.lesen(dtTreffer);
    irrZeit = KARTE.verirrt?.(steuerung.fuss) ? irrZeit + dt : 0;   // jenseits der Grenze gelandet: zurück auf die Insel
    if (steuerung.fuss.y < -30 || irrZeit > 1.2) { irrZeit = 0; wiederkehrPunkt(); }
    // Harte Landung kostet Leben (ab etwa 6 m freiem Fall)
    // Im vollen Lauf federt die Figur ab und rollt weiter (Reel 192): Schaden erst ab 20 m/s statt 16
    const abfedern = Math.hypot(steuerung.v.x, steuerung.v.z) >= W.laufen * 0.8;
    if (steuerung.ereignis === 'landung' && steuerung.fallTempo > (abfedern ? 20 : 16)) { const n = Math.round((steuerung.fallTempo - (abfedern ? 20 : 16)) * 5); if (zustand.schaden(n) > 0) { zahlen.zeige(steuerung.fuss.clone().setY(steuerung.fuss.y + 1.3), n, { eigen: true }); anzeige.schmerz(0.6); } }
    zustand.bild(uhr.spieler);
    for (const ev of zustand.abholen()) {
      werte?.ereignis(ev); feldzug?.ereignis(ev);
      if (ev === 'stufe') elementStufe(held, waffen.element, zustand.stufe);   // das Aussehen wächst mit
      if (ev === 'tod') { const tc = todClip(); toene.spiele('koerper_faellt', { nach: tc.ton }); waffen.waehlen(waffen.wahl, true); held.spiele(tc.name, { voll: true, halten: true, ein: 0.08 }); fallZeit = 0; }
      // Stufenaufstieg (16.12.: sichtbar und hörbar): Lichtsäule, Ton, Tafel in der Mitte, Raute der Stufe leuchtet (anzeige.js).
      // Mehrere Stufen in einem Bild zeigen nur einen Aufstieg.
      if (ev === 'stufe' && STUFE_ZEIGEN && aufstieg.t < 0) {
        aufstieg.los(steuerung.fuss);
        toene.spiele('aufstieg');
        if (netz.verbunden) netz.raum.senden({ a: 'stufe' }, true);   // die Mitspieler sehen den Aufstieg auch
        anzeige.meldung({ text: 'Stufe ' + zustand.stufe, unter: 'Aufgestiegen' });
      }
    }
    // Beute der Karte (Elbfurt: Truhe im Dachstuhl, Bücher und Pläne im Archiv) und Meldung nach dem Ankommen (Lager nach der Apsis):
    // Erfahrung, goldener Ring wie beim Stufenaufstieg
    for (const b of beute?.abholen() || []) {
      werte?.beute(b); feldzug?.beute(b);
      zustand.erfahrung(b.xp);
      anzeige.meldung({ text: b.text, unter: b.unter || (b.xp ? '+' + b.xp + ' Erfahrung' : '') });
      if (b.p) effekte.ring(new T.Vector3(b.p[0], b.p[1] + 0.05, b.p[2]), '#e8cf94', 1.6, 0.5);
    }
    for (const b of spreng?.abholen() || []) {
      if (b.text) anzeige.meldung({ text: b.text, unter: b.unter || '' });
      if (b.lunte) lunten.push({ p: new T.Vector3(...b.lunte.p), t: b.lunte.dauer, f: 0 });
      if (b.knall) sprengKnall(b.knall);
    }
    for (const l of lunten) if ((l.f -= dt) <= 0) { l.f = 0.12; lokalFx('funken')(l.p.clone(), '#ffb060', 5, 2.2, 0.35); }
    lunten = lunten.filter(l => (l.t -= dt) > 0);
    if (weckenT > 0 && (weckenT -= dt) <= 0 && boss?.zustand === 'ruht' && boss.netz?.rolle !== 'gast') boss.erwachen?.();
    lauf?.bild(dt, steuerung.fuss);
    if (zustand.schutz > 0) schutzBild(dt);
    if (steuerung.ereignis === 'doppel') staub.ring(steuerung.fuss, { radius: 0.7, farbe: '#7d766c', dauer: 0.22, staerke: 0.1 });   // Video 16.12.: weißer Ring wirkte flach
    if (steuerung.ereignis === 'landung' && steuerung.fallTempo > 9 && steuerung.fallTempo <= 13) staub.ring(steuerung.fuss, { radius: Math.min(2.2, steuerung.fallTempo * 0.1) });
    // Landung aus großer Höhe (ab 13 m/s, etwa 5 m): Druckring und Staub-Strahlen, Kamera sackt kurz ab
    if (steuerung.ereignis === 'landung' && steuerung.fallTempo > 13) {
      const st = Math.min(1, (steuerung.fallTempo - 13) / 11);
      druck.landung(steuerung.fuss, st); kam.stoss({ delle: 0.08 + 0.12 * st });
    }
    // Luft-Dash: Wind-Ring bleibt zurück, Sichtfeld kurz weiter, Figur kippt nach vorn
    if (steuerung.ereignis === 'luftdash') {
      const v = steuerung.luftDash; druck.dash(steuerung.fuss, { x: v.x, z: v.z }); kam.stoss({ sicht: 6 }); held.ruck = 0.24; if (!toene.spiele('dash') && !toene.spiele('luft_dash')) bewTon.dash();
    }
    // Töne: Absprung, Landung (hart ab 12 m/s), Schritte am Fußaufsatz (lauter beim Laufen)
    raumSetzen(Math.max(krypta?.drinnen || 0, innen?.drinnen || 0));   // Krypta, Kirche: langer Nachhall
    const bodenArt = waffen.bodenTon === 'erde' && !(krypta?.drinnen > 0.5) && !(innen?.drinnen > 0.3) && !arena?.drin ? 'erde' : 'stein';
    bewTon.bild(dt, { tempo: Math.hypot(steuerung.v.x, steuerung.v.z), vy: steuerung.vy || 0, luft: !steuerung.amBoden, slide: !!steuerung.slide, boden: bodenArt, laufen: W.laufen, rennen: W.rennen, an: eingabe.gefangen && !zustand.tot });
    if (steuerung.ereignis === 'slide') toene.spiele('rutschen');   // Datei nur zum Start, das Schleifen läuft gebaut weiter (bewTon)
    if (steuerung.ereignis === 'sprung' || steuerung.ereignis === 'doppel') { toene.spiele('absprung', { pegel: steuerung.ereignis === 'doppel' ? 0.7 : 1 }); bewTon.absprung(steuerung.ereignis === 'doppel'); }
    if (steuerung.ereignis === 'landung' && steuerung.fallTempo > 3) { toene.spiele(steuerung.fallTempo > 12 ? 'landung_hart' : 'landung_weich', { pegel: Math.min(1.1, 0.45 + steuerung.fallTempo / 16) }); bewTon.landung(steuerung.fallTempo, bodenArt); }
    else if (held.tritt && !steuerung.slide && !zustand.tot) toene.spiele(bodenArt !== 'erde' || steuerung.glatt > 0.5 ? 'schritt_stein' : KARTE.SCHNEE ? 'schritt_schnee' : 'schritt_erde', { pegel: Math.min(1.1, 0.5 + Math.hypot(steuerung.v.x, steuerung.v.z) / 12) });
  };

  // Werte fürs Profil: nicht bei automatischen Prüfungen (?ohnefang, außer mit &werte) und nicht im Messlauf (?messen)
  if ((!kq.has('ohnefang') || kq.has('werte')) && !kq.has('messen')) {
    try {
      const { werteAnschliessen } = await import('./konto/spiel_werte.js?v=n0.136');
      werteSichern = (await import('./konto/zaehler.js?v=n0.136')).sichern;   // vor einem Inselwechsel ohne Neuladen: Stufe in den Browser
      werte = werteAnschliessen({ waffen, zustand, steuerung, gegner, boss, bossArt: marker?.boss?.art || null, mitspieler, netz, ort: ORT, heldGilt });
      if (window.__tg) window.__tg.werte = werte;
      (await import('./konto/feldzug_konto.js?v=n0.136')).starten(() => anzeige.meldung({ ort: true, text: 'Dein Feldzug ging woanders weiter', unter: 'Im Hauptmenü wählst du, welcher Stand gilt.' }));
    } catch (e) { console.warn('Werte werden nicht gezählt', e); }
  }

  const kartenGruppe = grafik.szene.children.find(o => /^elbfurt_insel/.test(o.name)) || null;
  feldzug = anschliessen({
    karte: ORT.karte, insel: ORT.insel, heim: KARTE.HEIM || 0, nacht: KARTE.NACHT || 0, heimWert: ORT.heim, von: kq.get('von'), an: kq.get('an'), marker, gruppe: kartenGruppe, figuren: kartenGruppe?.userData.figuren || [], test: TESTKARTE,
    held, steuerung, waffen, zustand, gegner, boss, netz, mitspieler, anzeige, effekte, toene, kam, grafik, welt, tageszeit, eingabe, beute, spreng, ansprechen, tafeln, uebergang, lokalFx,
  });
  if (window.__tg) Object.assign(window.__tg, { feldzug, ansprechen, tafeln });
  // Handy: Stick, Knöpfe und Blick mit den Fingern (nach dem Feldzug, der Heiltrank gehört zu den Knöpfen)
  const finger = globalThis.HANDY?.an ? new (await import('./touch.js?v=n0.136')).Finger({ eingabe, kam, waffen, steuerung, tafeln, anzeige }) : null;
  if (finger && boss?.nischenBlick) finger.hinaus = p => boss.nischenBlick(p);   // eigener Name: brueckenbrecher.js hat ein hinaus() für etwas anderes
  if (window.__tg) window.__tg.finger = finger;
  DURCHGANG.beimAbbau(PAD.verbinden({ eingabe, kam, waffen, steuerung, ansprechen, zustand, W }));   // Controller

  grafik.r.setAnimationLoop(() => {
    const jetzt = performance.now();
    const dtEcht = Math.max(0.0001, (jetzt - vorher) / 1000);
    vorher = jetzt;
    // Automatische Prüfungen (nur mit ?ohnefang): Spielzeit mitzählen; mit festDt läuft je Aufruf genau ein Bild (für Filme)
    const tg = window.__tg;
    if (tg && tg.festDt) { if (!(tg.schritte > 0)) return; tg.schritte--; }
    HAENGER.beginn(jetzt, eingabe.gefangen && !messlauf.aktiv);
    // Bildzeit höchstens 0,1 s: nach einem Hänger wird nicht alles nachgeholt (höchstens 6 Schritte)
    // Fotomodus: die Zeit steht fast still (kam.kino.zeit, feldzug/foto.js)
    const dt = tg && tg.festDt ? tg.festDt : kam.kino?.zeit ? kam.kino.zeit(dtEcht) : Math.min(dtEcht, 0.1);
    if (tg) tg.zeit = (tg.zeit || 0) + dt;

    // Messlauf: steuert Held und Kamera selbst, die Maus ruht
    if (messlauf.aktiv) { if (eingabe.gefangen) messlauf.steuern(dt); }
    else if (eingabe.gefangen) { finger?.bild(dtEcht); eingabe.rand(dtEcht); kam.maus(eingabe.dx, eingabe.dy, eingabe.rad); }
    // Feste Schritte nachholen; neue Tasten gelten nur im ersten Schritt (und bleiben stehen, wenn dieses Bild keinen hat)
    rest += dt;
    let ereignis = null;
    while (rest >= DT - 1e-6) {
      rest -= DT;
      fussAlt.copy(steuerung.fuss);
      schritt(DT);
      if (steuerung.ereignis) ereignis = steuerung.ereignis;
      eingabe.schrittEnde();
      if (tg) tg.takt = (tg.takt || 0) + 1;
    }
    steuerung.ereignis = ereignis;   // was in den Schritten dieses Bildes geschah (für Figur und Mitspieler)
    werte?.bild(dtEcht, eingabe.gefangen && !messlauf.aktiv);
    // Arena: Übertritt durch einen Riss (Held und Kamera wandern mit, Tempo und Blick bleiben)
    const sprung = arena?.pruefen(steuerung.fuss);
    if (sprung) {
      steuerung.versetzen(sprung); kam.versetzen(sprung); arena.angekommen(steuerung.fuss, { kam });
      // zurück in der Krypta: sofort Ego-Sicht und Dunkel (sonst stünde die Kamera erst hinter dem Helden, außerhalb der Kammer)
      if (!arena.hin && krypta) { kam.egoIst = 1; kam._augeDa = false; krypta.drinnen = 1; steuerung.vy = Math.min(0, steuerung.vy); }
    }
    if (steuerung.versetzt) { steuerung.versetzt = false; fussAlt.copy(steuerung.fuss); figurY = steuerung.fuss.y; }
    const alpha = Math.min(1, Math.max(0, rest / DT));
    const fz = fussZ.lerpVectors(fussAlt, steuerung.fuss, alpha);
    for (const pl of plattformen) pl.netz.position.set(pl.pAlt.x + (pl.p.x - pl.pAlt.x) * alpha, pl.pAlt.y + (pl.p.y - pl.pAlt.y) * alpha, pl.pAlt.z + (pl.p.z - pl.pAlt.z) * alpha);
    // Zeit-Vertrag (kampf/zeit.js): Held-Bild, Welt und Welt-Effekte; Kamera, HUD und Tageszeit laufen in echter Zeit
    const uhrBild = waffen.zeit.uhren(dt, { stopp: waffen.stopp, gefroren: waffen.gefroren, gehalten: waffen.fremdHalt });
    const dtHeld = uhrBild.spielerBild, dtTreffer = uhrBild.welt, dtFx = uhrBild.darstellung;

    // Die Figur folgt den Füßen; auf Stufen gleitet sie weich hoch statt zu springen
    const dy = fz.y - figurY;
    figurY = fz.y;
    if (steuerung.amBoden && !steuerung.traeger && dy > 0 && dy < 0.5 && !steuerung.klettern && steuerung.senke < 0.01) figurY = fz.y - dy * Math.max(0, 1 - dt * 16);
    held.huelle.position.set(fz.x, figurY - steuerung.senke, fz.z);   // beim Rutschen liegt der Hang unter der Kapselmitte tiefer als ihr Fußpunkt
    const steht = steuerung.amBoden && !steuerung.klettern && steuerung.tempoEcht < 0.3;
    // gefallen: der Clip trägt die Figur ein Stück weiter, sonst rutschten die Füße unter ihr weg
    const wl = zustand.tot && held.wurzelLage();
    if (wl) { const c = Math.cos(steuerung.blick), s = Math.sin(steuerung.blick); held.huelle.position.x += wl.x * c + wl.z * s; held.huelle.position.z += -wl.x * s + wl.z * c; }
    held.huelle.rotation.y = held.blickFuer(dtHeld, steuerung.blick, steht);
    // Kopf schaut dorthin, wohin die Kamera schaut (held.kopfBlick: bis 40° zur Seite, 20° hoch und runter)
    held.kopfZiel = grafik.kamera.getWorldDirection(held.kopfZiel || new T.Vector3());
    // Wassertiefe an den Füßen (Waten im Fluss); die Steuerung liest sie im nächsten Schritt (langsamer, kein Rennen, nicht zu tief)
    { const ws = KARTE.wasserSpiegel?.(fz.x, fz.z); steuerung.wasser = ws == null || steuerung.klettern ? 0 : Math.max(0, ws - fz.y); }
    // Fester Blick (Zielen, Zuschlagen, Ich-Sicht): Laufrichtung gegen den Blick, damit die Beine in diese Richtung laufen (Kampfgang)
    const festBlick = steuerung.mod.blick != null && steuerung.tempoEcht > 0.3, sbl = Math.sin(steuerung.blick), cbl = Math.cos(steuerung.blick);
    const richtung = festBlick ? Math.atan2(steuerung.v.x * cbl - steuerung.v.z * sbl, steuerung.v.x * sbl + steuerung.v.z * cbl) : null;
    held.bild(dtHeld, { tempo: steuerung.tempoEcht, richtung, amBoden: steuerung.amBoden || steuerung.rutscht, rutscht: !!steuerung.rutschBild, steigt: steuerung.vy > 0, ereignis: steuerung.ereignis, fall: steuerung.fallTempo, rueck: steuerung.rueck || 0, haelt: steuerung.haelt, will: steuerung.will,
      dash: !!steuerung.luftDash, wasser: steuerung.wasser,
      grund: { welt, ohne: kapsel.collider, fuss: fz }, klettert: !!steuerung.klettern });
    staub.bild(dt); druck.bild(dt);
    // Wind-Schweife: im Flug ab Lauftempo (voll bei Renntempo) und beim Luft-Dash; nicht in der Ich-Sicht
    { const vh = Math.hypot(steuerung.v.x, steuerung.v.z), flug = !steuerung.amBoden && !steuerung.klettern && !zustand.tot;
      const st = steuerung.luftDash ? 1 : flug ? Math.max(0, Math.min(1, (vh - W.laufen) / Math.max(1, W.rennen - W.laufen))) : 0;
      windSchweif.bild(dt, (kam.egoIst || 0) < 0.5 ? st : 0, kam.k, steuerung.fuss.y); }
    puppen.bild(dtTreffer);
    strohmaenner.bild(dtTreffer); arenaStroh?.bild(dtTreffer);
    waffen.nachher(dt, alpha);
    gegner.nachher(dtTreffer, innerWidth, innerHeight, alpha);
    strohmaenner.nachher(dtTreffer, innerWidth, innerHeight); arenaStroh?.nachher(dtTreffer, innerWidth, innerHeight);
    mitspieler.nachher(waffen.fremdHalt ? dt : dtHeld, innerWidth, innerHeight);   // wer die Ulti wirkt, bewegt sich weiter
    netz.bild(dt);
    effekte.bild(dtFx);
    aufstieg.bild(dtFx, steuerung.fuss);
    gezeichnet.bild(dtFx);
    zauberbild.gefroren = waffen.gefroren;
    zauberbild.ascheMitte = fz;
    zauberbild.bild(dt);
    grafik.kuppel.bild(dt);
    tageszeit.bild(dt, eingabe.gefangen);
    // Rauch im Feuer: am Tag vom Himmel beleuchtet, nachts fast nur von der Glut; der Schlund dämpft das Licht, Blitze hellen auf
    const tagAnteil = Math.max(0, Math.min(1, (tageszeit.hoehe + 0.1) / 0.3));
    UMGEBUNG.value = 0.3 + 0.7 * tagAnteil;
    gegner.dunkel = 1 - tagAnteil;     // Gegner-Umriss in Elementfarbe nachts und in der Dämmerung
    // Funken: am Tag deckend in eigener Farbe, nachts leuchtend; beim Einfrieren deckend (sie hängen sichtbar in der Luft)
    FUNKEN_DECK.value = Math.max(tagAnteil, waffen.frost);
    nachbild.frost = waffen.frost;
    if (KARTE.STIMMUNG && tageszeit.tonFarbe) nachbild.toenung(tageszeit.tonFarbe, KARTE.STIMMUNG.schatten, KARTE.STIMMUNG.saett);
    nachbild.bild(dt, tagAnteil);
    // Blitze gedämpft: Himmel hellt höchstens 0,15 auf und folgt weich (kein Zucken bei schnellen Blitzfolgen)
    himmelBlitz = RUHE.sanft ? himmelBlitz + (Math.min(0.15, zauberbild.blitzHell) - himmelBlitz) * (1 - Math.exp(-dt / 0.3)) : zauberbild.blitzHell;
    if (zauberbild.dunkel < 1 || himmelBlitz > 0.002) {
      grafik.himmel.intensity = grafik.himmel.intensity * zauberbild.dunkel + himmelBlitz * 1.2;
      grafik.sonne.intensity *= zauberbild.dunkel * zauberbild.dunkel;
    }
    // Krypta: steigt der Held hinab, dunkelt die Welt ab (innen leuchten nur Fackel und Riss)
    if (krypta) {
      krypta.bild(dt, fz, 1 - tagAnteil, grafik.kamera);
      const k = krypta.drinnen;
      if (k > 0.001) { grafik.himmel.intensity *= 1 - 0.85 * k; grafik.sonne.intensity *= 1 - k; }
      arena?.bild(dt, fz);
    }
    // Innenräume einer Insel (Elbfurt, Krypta): genauso dunkel und in der Ego-Sicht
    if (innen) {
      innen.bild(dt, fz, grafik.kamera.position);
      const k = innen.drinnen;
      if (k > 0.001) { const h = grafik.himmel; h.intensity += (Math.max(h.intensity * (1 - innen.dunkel), innen.fuell) - h.intensity) * k; grafik.sonne.intensity *= 1 - Math.max(k, innen.zu); }
    }
    // Krypta: wer durchs Tor geht, sieht in der Ego-Sicht (enge Treppe und Gänge), draußen wieder über die Schulter
    kam.ego = (krypta?.drin || innen?.drin) && !zustand.tot ? 1 : 0; kam.eng = kam.egoIst > 0.5 || !!innen?.eng;
    if (kam.egoIst > 0) { held.auge(kam.auge); kam.augeWurzel = held.huelle.position; kam.augeDreh = held.huelle.rotation.y; }
    if (!pause.hidden) zeitZeigen();
    kam.tempo = Math.hypot(steuerung.v.x, steuerung.v.z); kam.inLuft = !steuerung.amBoden;
    kamWaende?.bild(fz);
    kam.folgen(dt, fz); feldzug?.kamera(dt);
    wind.bild(dt, eingabe.gefangen && !kam.kino ? Math.min(1, ((kam.tempoSicht || 0) + (kam.stossSicht || 0)) / 8) : 0);
    held.kopfZeigen(!(kam.egoIst > 0.6 && !kam.kino) && !(kam.kopfNah && !kam.kino));
    durchsichtBild(grafik.kamera, fz, !kam.kino && kam.egoIst < 0.3 && !zustand.tot && (!kam.eng || kam.saeule), kam.egoIst > 0.05, !!kam.kino && !kam.eng, kam.saeule);   // enge Räume (Krypta): Wände bleiben ganz, dahinter läge das Freie
    kanteBild(grafik.kamera, fz, grafik.himmel, kam.egoIst > 0.3 || DURCHSICHT.aus ? 0 : 1);
    if (!!kam.kino !== kinoKlasse) { kinoKlasse = !!kam.kino; document.body.classList.toggle('kino', kinoKlasse); }
    grafik.sonneFolgen(fz);
    karteBild?.(dt, !!waffen.imKampf?.());                       // Karten mit eigenem Takt (Elbfurt: Flammen, Lichtflackern, Nebel)
    feldzug?.bild(dt);
    SICHT.bild(grafik.kamera);              // Sichtfeld für die Verteiler von Bäumen und Lager-Teilen
    wald?.bild?.(grafik.kamera.position);
    grafik.bild();
    zahlen.bild(dt, innerWidth, innerHeight);
    const fangen = document.body.classList.contains('gefangen');
    // Tastenliste: die ersten 25 s im Spiel, danach nur mit F3
    // Ankommen auf einer Insel: Name des Orts, sobald man spielt
    if (fangen && ankunft) { anzeige.meldung(ankunft); ankunft = null; }
    if (fangen && tastenRest > 0) { tastenRest -= dtEcht; if (tastenRest <= 0) document.body.classList.remove('anfang'); }
    const wStand = waffen.stand();
    anzeige.bild(wStand, kam.zielIst > 0.5, fangen ? waffen.blockPunkt(innerWidth, innerHeight) : null);
    HAENGER.stand(waffen, wStand, { tempo: kam.tempo, amBoden: steuerung.amBoden, gier: kam.gier, dt: dtEcht });
    anzeige.zustand(zustand, dt);
    anzeige.meldung(gegner.abholen());

    pruef.bild(dtEcht, {
      technik: grafik.backend, stufe: grafik.stufe + ((grafik.skala ?? 1) < 0.995 ? ` · Auflösung ${Math.round(grafik.skala * 100)} %` : ''),
      aufrufe: grafik.r.info.render.drawCalls ?? grafik.r.info.render.calls ?? 0,
      dreiecke: grafik.r.info.render.triangles ?? 0,
      tempo, amBoden: steuerung.amBoden, sprung: steuerung.letzterSprung, hoehe: steuerung.fuss.y,
    });
    messlauf.bild(dtEcht, performance.now() - jetzt, eingabe.gefangen);
    if (!eingabe.gefangen) finger?.bild(dtEcht);
    eingabe.bildEnde();

    if (eingabe.gefangen && dtEcht < 0.25) {
      aufT += dtEcht; aufN++; aufRuhe -= dtEcht; aufSperre -= dtEcht; aufDeckelT -= dtEcht;
      if (aufT >= 2) {
        const fps = aufN / aufT, s = grafik.skala ?? 1, war = aufLetzt;
        aufLetzt = null;
        if (war === 'ab' && fps < aufVor * 1.08) { grafik.aufloesung(Math.min(1, s + aufSchritt)); aufSperre = 20 * aufGeduld; aufRuhe = 4; geduldiger(); }
        else if (war === 'auf' && fps < 44) { grafik.aufloesung(s - 0.05); aufDeckel = s - 0.05; aufDeckelT = 30 * aufGeduld; aufRuhe = 4; geduldiger(); }
        else if (fps < 40 && s > grafik.skalaMin + 0.02 && aufSperre <= 0 && (!HANDY_AN || ++aufTief >= 2)) {
          aufTief = 0;
          aufVor = fps; aufSchritt = Math.min(s - grafik.skalaMin, fps < 28 ? 0.15 : 0.08);
          grafik.aufloesung(s - aufSchritt); aufLetzt = 'ab'; aufRuhe = 4;
        } else if (fps > 50 && s < 1 && aufRuhe <= 0 && (aufDeckelT <= 0 || s + 0.05 <= aufDeckel + 0.001) && !(HANDY_AN && (waffen.beschaeftigt || waffen.imKampf?.()))) {
          grafik.aufloesung(Math.min(1, s + 0.05)); aufLetzt = 'auf';
        }
        if (fps >= 40) aufTief = 0;
        aufT = 0; aufN = 0;
      }
    }
    // Grafikstufe automatisch: in den ersten Sekunden messen, bei zu wenig Bildern auf "leicht"
    if (!eigeneStufe && eingabe.gefangen) {
      if (!messStart) messStart = jetzt;
      else if (jetzt - messStart > 1500) {
        messBilder++; messDauer += dtEcht;
        if (messDauer > 3) {
          const fps = messBilder / messDauer;
          if (fps < 42 && grafik.stufe !== 'leicht') { grafik.stufeSetzen('leicht'); stufeZeigen(); autoStufeMerken('leicht'); }
          eigeneStufe = true;
        }
      }
    }
    HAENGER.ende();
  });

  // ---------- Durchgang abbauen (Inselwechsel ohne Neuladen) ----------
  // Schleife anhalten, Töne und Treffpunkt beenden, Lauscher, Zeitgeber und Elemente des Durchgangs lösen (durchgang.js),
  // die Szene bis auf ihre festen Teile (Himmel, Sonne) leeren, die Physik-Welt freigeben. Geometrien werden freigegeben,
  // Materialien und Texturen nicht: die nächste Insel nutzt viele davon wieder (Held, Gegner, Effekte), ihre Shader bleiben.
  function abbauen() {
    spielLaeuft = false;
    grafik.r.setAnimationLoop(null);
    try { bewTon.stumm(); } catch (e) { /* weiter */ }
    netzTrennen();   // Treffpunkt und Raum (die nächste Insel betritt ihn wieder, RAUM_WEITER)
    try { if (messlauf.aktiv) messlauf.abbrechen(); } catch (e) { /* weiter */ }
    try { werteSichern?.(); } catch (e) { /* weiter */ }   // Stufe und Erfahrung: die nächste Insel liest sie aus dem Browser
    hakenWeg();
    const geloest = DURCHGANG.abbauen();
    const tex = new Set();
    const leer = szeneLeeren(tex);
    for (const t of INSEL_BILDER) tex.add(t);
    INSEL_BILDER.clear();
    DAUER.alteTex = tex;   // freigegeben, sobald die neue Insel steht (start: nach den ersten Bildern)
    grafik._leere = null;
    nachbild.frost = nachbild.blitzW = nachbild.wuchtW = 0;
    for (const h of nachbild.quellen) h.st = 0;
    if (window.__tg) window.__tg.abgebaut = { ...geloest, ...leer };
  }
  async function inselWechseln(url) {
    if (WECHSEL) return;   // schon unterwegs (Ausgang und Ort-Nachricht des Erstellers zugleich)
    const vorher = performance.now();
    $('#ladeBalken').style.width = '0%'; $('#ladeText').textContent = 'Weiter …';
    window.ladebild?.zeigen(url);   // Bild, Ort und Tipp der neuen Insel, bevor das Ladebild aufgeht
    $('#laden').hidden = false;
    const tg = window.__tg, frage = neuere();   // gab es ein Update, seit die Seite offen ist, geht es über die Adresse weiter: neue Module neben alten vertragen sich nicht
    WECHSEL = { url, fehler: [] };
    RAUM_WEITER = netz.raum?.code || null;   // im Raum: die neue Insel betritt ihn gleich wieder
    try { abbauen(); } catch (e) { console.error('Abbau', e); WECHSEL.fehler.push('Abbau: ' + fehlerKurz(e)); try { netzTrennen(); DURCHGANG.abbauen(); szeneLeeren(); } catch (x) { /* weiter */ } }
    history.replaceState(history.state, '', url);
    if (await frage && sauberLaden()) return;
    if (!await neuAufbauen(url)) return;
    if (WECHSEL.fehler.length) console.warn('Inselwechsel mit Fehlern unterwegs:', WECHSEL.fehler);
    if (tg && window.__tg) { window.__tg.wechselZeit = performance.now() - vorher; window.__tg.wechselFehler = WECHSEL.fehler; }
    WECHSEL = null;
  }
}

// Durchgang im Tab aufbauen (Inselwechsel, Spielstart nach dem Hauptmenü). Scheitert der Aufbau, die Reste des halben Durchgangs
// abbauen und einmal im Tab neu versuchen (Vollbild bleibt). Erst wenn auch das scheitert, über die Adresse laden; den Fehler
// merken und nach dem Neuladen kurz zeigen.
async function neuAufbauen(url) {
  for (let versuch = 1; ; versuch++) {
    try { await start(); RAUM_WEITER = null; return true; }
    catch (e) {
      console.error('Aufbau ohne Neuladen gescheitert (Versuch ' + versuch + ')', e);
      WECHSEL.fehler.push(fehlerKurz(e));
      if (await pruefen(direktZiel())) return false;
      if (versuch >= 2) {
        try { sessionStorage.setItem('ashveil.wechselFehler', JSON.stringify({ zeit: Date.now(), text: WECHSEL.fehler.join(' / ').slice(0, 400), url })); } catch (x) { /* ohne Speicher */ }
        verlassenErlauben(); location.reload(); return false;
      }
      try { DAUER.grafik.r.setAnimationLoop(null); } catch (x) { /* weiter */ }
      try { netzTrennen(); DURCHGANG.abbauen(); szeneLeeren(); } catch (x) { console.error('Reste abbauen', x); }
      $('#ladeBalken').style.width = '0%'; $('#ladeText').textContent = 'Weiter … (zweiter Versuch)';
    }
  }
}

// „Feldzug beginnen“ nach „Hauptmenü“ (einstieg.js): das Spiel im Tab wieder aufbauen. Grafik, Shader und Module sind noch da.
// Eine im Menü geänderte Grafikstufe gilt gleich; Held, Tageszeit, Töne und der Raum (?raum aus „Zurück in Raum“) liest der
// Durchgang ohnehin frisch.
export async function wiederStarten() {
  if (!DAUER) { start().catch(fehler); return; }
  if (WECHSEL || await pruefen(direktZiel())) return;
  const g = gewaehlteStufe();
  if (g.eigen && STUFEN[g.stufe] && g.stufe !== DAUER.grafik.stufe) try { DAUER.grafik.stufeSetzen(g.stufe); } catch (e) { console.warn('Grafikstufe', e); }
  $('#ladeBalken').style.width = '0%'; $('#ladeText').textContent = 'Starte …';
  WECHSEL = { url: location.href, fehler: [] };
  IM_MENUE = false; RAUM_WEITER = null;
  if (!await neuAufbauen(location.href)) return;
  if (WECHSEL.fehler.length) console.warn('Spielstart im Tab mit Fehlern unterwegs:', WECHSEL.fehler);
  WECHSEL = null;
}

const LEER = { taste: () => false, neu: () => false, los: () => false };

start().catch(fehler);
export { STUFEN };
