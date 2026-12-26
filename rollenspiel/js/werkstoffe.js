// Werkstoffe der Elbfurt: eine gemeinsame Bibliothek für alle Bausätze und Kulissen statt eingebetteter Texturen je GLB
// (vorher steckten dieselben sechs Texturen 20-fach in den Dateien, 28 MB). Zugeordnet wird über den Materialnamen der GLB.
// Je Stoff zwei Bilder in modelle/elbfurt/stoffe/: <name>_f.webp Farbe + Höhe (Alpha), <name>_n.webp Normale XY + Rauheit (Blau).
// Der Shader ist für alle gleich (ein Programm, nur andere Werte und Bilder): grobe Farbflecken und Regenfahnen in Weltlage brechen die
// Wiederholung, unten zieht Nässe und Schmutz hoch, auf waagerechten Flächen und in Fugen sitzt Moos. Rohmaterial: Poly Haven (CC0).
import * as T from 'drei';
import { rauschTextur } from './rauschen.js?v=n0.132';
import { LUFT, GEGENLICHT, laubLicht } from './himmel.js?v=n0.132';
import { bildHolen } from './handy_bilder.js?v=n0.132';
import { DURCHGANG } from './durchgang.js?v=n0.132';

const ORDNER = new URL('../../modelle/elbfurt/stoffe/', import.meta.url).href;

// tex: Bildpaar · uv: Meter je UV-Einheit im Bausatz · gross: Kachel in Metern (Zahl oder [quer, hoch]) · ton: Farbfaktor (linear)
// norm: Stärke der Normale · moos: 0…1 · oben: Zuschlag auf waagerechten Flächen · fuss: Nässe/Schmutz am Fuß 0…1 · flecken: grobe Farbflecken · fahnen: Regenfahnen · metall
// leuchte: Anteil der eigenen Farbe, der von selbst leuchtet (Kirchenglas)
// wind: weht (UV.y = Abstand von der festen Kante) · durch: so viel Sonne scheint durch Tuch · licht: Farbe, mit der ein Stoff von innen leuchtet · dreck: Schlamm, der die Fugen füllt und in Lachen darüber steht (Straßen)
const W0 = { uv: 1, gross: 2, ton: [1, 1, 1], norm: 1.1, moos: 0.35, fuss: 0.6, flecken: 0.5, fahnen: 0.35, metall: 0, rauh: 1, oben: 0.24, dreck: 0 };
const STOFFE = {
  mauer:        { tex: 'mauer', uv: 2, gross: 3.1, norm: 1.35, moos: 0.55, fuss: 0.7 },
  mauer_kloster:{ tex: 'quader', uv: 2, gross: 2.9, norm: 1.3, moos: 0.4, ton: [1.08, 1.04, 0.98] },
  mauer_k:      { tex: 'quader', uv: 2, gross: 2.9, norm: 1.3, moos: 0.25 },
  bossen:       { tex: 'bossen', uv: 1, gross: 3.4, norm: 1.3, moos: 0.4 },
  bruch:        { tex: 'bruch', uv: 1, gross: 3.2, norm: 1.4, moos: 0.6, fuss: 0.5 },
  stein:        { tex: 'stein', gross: 2.1, norm: 1.2, moos: 0.36, oben: 0.2 },
  brocken:      { tex: 'stein', uv: 2, gross: 1.7, norm: 1.4, moos: 0.24, fuss: 0.3 },
  stein_k:      { tex: 'stein', gross: 2.1, norm: 1.2, moos: 0.2, ton: [0.95, 0.93, 0.92] },
  boden_k:      { tex: 'stein', uv: 1.2, gross: 1.9, norm: 1.3, moos: 0.3, oben: 0.12, fuss: 0, fahnen: 0, ton: [0.92, 0.89, 0.85], flecken: 0.7 },
  platten:      { tex: 'platten', uv: 1, gross: 2.6, norm: 1.2, moos: 0.35, fuss: 0, fahnen: 0 },
  pflaster:     { tex: 'pflaster', uv: 1, gross: 2.4, norm: 1.4, moos: 0.2, oben: 0.12, fuss: 0, fahnen: 0, ton: [0.62, 0.6, 0.58], dreck: 0.75, schnee: 0.34 },
  putz:         { tex: 'putz', gross: 3.4, norm: 0.9, moos: 0.12, fuss: 0.8, flecken: 0.35, fahnen: 0.5, ton: [1.4, 1.34, 1.24] },
  lehm:         { tex: 'lehm', gross: 2.6, norm: 1, moos: 0.1, fuss: 0.7, fahnen: 0.4, ton: [1.1, 1.04, 0.98] },
  holz:         { tex: 'holz', gross: 0.95, norm: 1.1, moos: 0.18, fuss: 0.4, flecken: 0.35 },
  holz_geruest: { tex: 'holz', uv: 1.5, gross: 0.95, norm: 1, moos: 0.05, fuss: 0.2, ton: [1.35, 1.25, 1.1] },
  treibholz:    { tex: 'holz', gross: 0.8, norm: 1.2, moos: 0.3, ton: [1.15, 1.25, 1.35] },
  eiche_truhe:  { tex: 'bretter', uv: 0.6, gross: 1.1, norm: 1, moos: 0, fuss: 0.2, fahnen: 0, ton: [1.05, 0.88, 0.7] },
  bretter:      { tex: 'bretter', gross: 1.7, norm: 1.1, moos: 0.12, fuss: 0.5 },
  kohle:        { tex: 'kohle', gross: 1.15, norm: 1.3, moos: 0, fuss: 0, flecken: 0.4, fahnen: 0, rauh: 1.45 },
  eisen:        { tex: 'eisen', gross: 1.4, norm: 0.7, moos: 0, fuss: 0.1, flecken: 0.4, metall: 0.55 },
  // Glocken und Geschütze: Grünspan in den Mulden kommt aus der Geometrie
  bronze:       { tex: 'eisen', gross: 1.1, norm: 0.55, moos: 0, fuss: 0.15, flecken: 0.5, fahnen: 0.5, metall: 0.6, rauh: 0.78, oben: 0, ton: [2.1, 1.5, 0.76] },
  schiefer:     { tex: 'schiefer', uv: 1.5, gross: 5.2, norm: 1.5, moos: 0.38, oben: 0, fuss: 0, flecken: 0.6 },
  schindel:     { tex: 'schindel', gross: 3.6, norm: 1.4, moos: 0.45, oben: 0, fuss: 0, flecken: 0.6 },
  ziegel:       { tex: 'ziegel', uv: 1.2, gross: 2.9, norm: 1.2, moos: 0.38, oben: 0, fuss: 0, flecken: 0.6 },
  stroh:        { tex: 'stroh', gross: 1.1, norm: 1.2, moos: 0.3, oben: 0.05, fuss: 0.4 },
  leinen:       { tex: 'leinen', gross: 0.3, norm: 0.3, ton: [0.94, 0.96, 1.0], moos: 0.05, fuss: 0.6, flecken: 0.45, fahnen: 0.15, durch: 0.34 },
  rinde:        { tex: 'rinde', gross: [1.2, 2.4], norm: 1.3, moos: 0.35, fuss: 0.3 },
  // Zelt mit Licht darin: leuchtet warm durch den Stoff, unten stärker
  leinen_licht: { tex: 'leinen', gross: 0.3, norm: 0.3, ton: [0.94, 0.96, 1.0], moos: 0.05, fuss: 0.6, flecken: 0.45, fahnen: 0.15, durch: 0.34, licht: [0.32, 0.115, 0.024] },
  // Banner und Wäsche: wie Leinen, weht im Wind; UV.y ist der Abstand von der oberen Kante in Metern
  tuch:         { tex: 'leinen', gross: 0.3, norm: 0.3, ton: [0.94, 0.96, 1.0], moos: 0, fuss: 0, flecken: 0.45, fahnen: 0.2, durch: 0.42, wind: 1 },
  // Bäume (baum_*.glb, wald_fern.glb): UV in Metern, längs des Stamms
  eiche_rinde:  { tex: 'rinde', gross: [1.2, 2.2], norm: 1.7, moos: 0.5, fuss: 0.6, fahnen: 0.3, flecken: 0.8, ton: [0.62, 0.6, 0.58] },
  buche_rinde:  { tex: 'rinde_buche', gross: [1.2, 2.0], norm: 1.3, moos: 0.42, fuss: 0.7, fahnen: 0.6, flecken: 0.9, ton: [0.46, 0.47, 0.47] },
  tanne_rinde:  { tex: 'rinde_tanne', gross: [1.2, 1.8], norm: 1.5, moos: 0.36, fuss: 0.5, fahnen: 0.2, flecken: 0.7, ton: [0.7, 0.68, 0.66] },
  totholz_rinde:{ tex: 'rinde', gross: [1.2, 2.2], norm: 1.4, moos: 0.46, oben: 0.2, fuss: 0.25, fahnen: 0, ton: [0.92, 0.88, 0.82] },
  tot_rinde:    { tex: 'holz', gross: [1.2, 1.2], norm: 1.4, moos: 0.3, fuss: 0.5, fahnen: 0.4, ton: [1.05, 1.08, 1.1] },
  erde:         { tex: 'erde', gross: 2.4, norm: 1.2, moos: 0.3, fuss: 0, fahnen: 0 },
  // Reste von Bleiglas in den Kirchenfenstern: Farbe je Scheibe aus der Geometrie, dahinter glimmt es schwach (leuchte: Anteil der eigenen Farbe)
  kirchenglas:  { tex: 'eisen', gross: 0.9, norm: 0.35, moos: 0, fuss: 0, flecken: 0.3, fahnen: 0.2, rauh: 0.45, ton: [5.5, 5.8, 6.2], leuchte: 0.42 },
  // Erleuchtete Fenster der fernen Stadt (Kulisse): Scheibe dunkel, dahinter Kerzenlicht in der Eckfarbe
  fensterlicht: { tex: 'eisen', gross: 0.9, norm: 0.2, moos: 0, fuss: 0, flecken: 0, fahnen: 0, rauh: 0.5, oben: 0, ton: [0.4, 0.4, 0.4], leuchte: 0.55 },
  // Bücher: Leder und Pergament bekommen ihre Farbe aus der Geometrie
  leder:        { tex: 'lehm', gross: 0.42, norm: 0.55, moos: 0, fuss: 0, flecken: 0.4, fahnen: 0, rauh: 0.8, oben: 0, ton: [1.15, 1.2, 1.3] },
  pergament:    { tex: 'leinen', gross: 0.5, norm: 0.12, moos: 0, fuss: 0, flecken: 0.3, fahnen: 0, oben: 0, ton: [0.95, 0.95, 0.95] },
  // Gebeine der Krypta: vergilbt und fleckig, die Farbe je Knochen kommt aus der Geometrie
  knochen:      { tex: 'putz', gross: 0.42, norm: 0.55, moos: 0, fuss: 0.25, flecken: 0.55, fahnen: 0, rauh: 0.72, oben: 0, ton: [1.42, 1.36, 1.22] },
  schaedel:     { tex: 'schaedel', gross: 1, norm: 1, moos: 0, fuss: 0, flecken: 0.3, fahnen: 0, oben: 0, ton: [1.12, 1.1, 1.04] },
  altartuch:    { tex: 'leinen', gross: 0.4, norm: 0.35, moos: 0, fuss: 0, flecken: 0.35, fahnen: 0, oben: 0, ton: [0.72, 1.05, 1.15] },
  blut:         { tex: 'putz', gross: 0.8, norm: 0.05, moos: 0, fuss: 0, flecken: 0.2, fahnen: 0, rauh: 0.18, oben: 0, ton: [0.22, 0.012, 0.012] },
  sack:         { tex: 'leinen', gross: 0.34, norm: 0.8, moos: 0, fuss: 0.5, fahnen: 0, ton: [0.62, 0.52, 0.4] },
  // Region 2, Wadi Zahir: alles trocken, kein Moos; unten zieht Staub statt Nässe hoch (Bilder in modelle/wadi/stoffe/)
  ...Object.fromEntries(Object.entries({
    sandfels:    { gross: [6.4, 5.2], norm: 1.5, flecken: 0.55, fahnen: 0.25 },
    sandquader:  { gross: 3.0, norm: 1.3, flecken: 0.6, fahnen: 0.4 },
    sandplatten: { gross: 2.6, norm: 1.1, flecken: 0.6 },
    sandstein:   { gross: 2.4, norm: 1.1, flecken: 0.5, fahnen: 0.2 },
    lehmbau:     { gross: 2.2, norm: 1.0, flecken: 0.7, fahnen: 0.12, ton: [1.02, 0.98, 0.92] },
    kalk:        { gross: 3.2, norm: 0.8, flecken: 0.4, fahnen: 0.6, ton: [1.08, 1.02, 0.92] },
    palmrinde:   { gross: [1.0, 1.0], norm: 1.4, flecken: 0.5 },
    // Insel 14, das Hospiz: geweißte Wand und Fliesen aus Sternen und Kreuzen, beide selbst gerechnet (region2/werkzeug/stoffe14.py)
    kalkwand:    { gross: 4.0, norm: 0.9, flecken: 0.35, fahnen: 0.32, ton: [1.0, 0.97, 0.91] },
    mosaik:      { gross: 1.2, norm: 0.9, flecken: 0.3, fahnen: 0.12, fuss: 0.08 },
  }).map(([n, s]) => [n, { tex: '../../wadi/stoffe/' + n, sand: n.startsWith('sand'), moos: 0, oben: 0, fuss: 0.12, fahnen: 0, ...s }])),
  // Region 3, Kaltfjord (Bilder in modelle/fjord/stoffe/): Schnee legt sich hier auf jeden Stoff (schneeSetzen), schnee je Stoff: wie leicht er liegen bleibt (sonst 1, 0 nie)
  fjordfels:    { tex: '../../fjord/stoffe/fjordfels', gross: [7.5, 7.0], norm: 1.5, moos: 0, oben: 0, fuss: 0.15, flecken: 0.6, fahnen: 0.55 },
  hoehlenfels:  { tex: '../../fjord/stoffe/fjordfels', gross: [7.0, 6.4], norm: 1.25, moos: 0, oben: 0, fuss: 0.2, flecken: 0.5, fahnen: 0.3, rauh: 0.82, ton: [0.98, 0.92, 1.2], ganz: true },   // Insel 25: dunkler, feuchter Fels im Berg. ganz: rastert vor der Linse nicht auf (durchsicht.js), dahinter ist nichts
  fjordblock:   { tex: '../../fjord/stoffe/fjordblock', gross: 3.6, norm: 1.4, moos: 0, oben: 0, fuss: 0.2, flecken: 0.5, fahnen: 0.2 },
  // Eisblöcke, Eisrand und Eiszapfen: milchig, glatt, das Licht dringt ein (leuchte: Anteil der eigenen Farbe)
  milcheis:     { tex: '../../fjord/stoffe/milcheis', gross: 2.6, norm: 0.9, moos: 0, oben: 0, fuss: 0, flecken: 0.4, fahnen: 0, eis: 0.5, schnee: 0.8 },
  // Schnee als Körper (Wächten, Lawinenkegel) und Rabenfedern, auf denen keiner liegen bleibt
  firn:         { tex: '../../fjord/stoffe/milcheis', gross: 5.2, norm: 0.4, moos: 0, oben: 0, fuss: 0, flecken: 0.25, fahnen: 0, rauh: 1.6, ton: [1.5, 1.42, 1.36], schnee: 2.2 },
  gefieder:     { tex: 'lehm', gross: 0.3, norm: 0.5, moos: 0, oben: 0, fuss: 0, flecken: 0.2, fahnen: 0, rauh: 0.55, ton: [0.16, 0.17, 0.21], schnee: 0 },
  // Geteertes Holz der Boote und der Sperre, Tauwerk, Felle
  teerholz:     { tex: 'holz', gross: 1.0, norm: 1.25, moos: 0, oben: 0, fuss: 0.25, flecken: 0.45, fahnen: 0.4, ton: [0.60, 0.54, 0.50] },
  tauwerk:      { tex: 'stroh', gross: 0.35, norm: 1.0, moos: 0, oben: 0, fuss: 0, flecken: 0.4, fahnen: 0, ton: [0.72, 0.66, 0.6], schnee: 0.4 },
  fell:         { tex: 'stroh', gross: 0.5, norm: 1.4, moos: 0, oben: 0, fuss: 0.1, flecken: 0.7, fahnen: 0, ton: [0.62, 0.52, 0.45], schnee: 0.5 },
  segeltuch:    { tex: 'leinen', gross: 0.42, norm: 0.6, moos: 0, oben: 0, fuss: 0.2, flecken: 0.6, fahnen: 0.3, durch: 0.3, ton: [0.62, 0.6, 0.6], schnee: 0.7 },
  haartuch:     { tex: 'leinen', gross: 0.42, norm: 0.7, moos: 0, fuss: 0.1, flecken: 0.4, fahnen: 0, oben: 0, durch: 0.2, ton: [0.2, 0.155, 0.12] },
  tuch_bunt:    { tex: 'leinen', gross: 0.34, norm: 0.4, moos: 0, fuss: 0, flecken: 0.35, fahnen: 0, oben: 0, durch: 0.3 },
  fliesen:      { tex: 'eisen', gross: 0.9, norm: 0.2, moos: 0, fuss: 0.1, flecken: 0.35, fahnen: 0.2, oben: 0, rauh: 0.42, ton: [9, 9.6, 10.4] },
  // Palmwedel und Schilf: Farbe aus der Geometrie, UV.y = Abstand von der Krone (weht)
  palmblatt:    { tex: 'stroh', gross: 0.7, norm: 0.35, moos: 0, fuss: 0, flecken: 0.3, fahnen: 0, oben: 0, durch: 0.5, wind: 0.35, ton: [1.5, 1.6, 1.9] },
  brunnenschilf: { tex: 'stroh', gross: 0.7, norm: 0.3, moos: 0, fuss: 0, flecken: 0.3, fahnen: 0, oben: 0, durch: 0.4, wind: 0.5, ton: [1.3, 1.25, 1.2] },
  tonkrug:      { tex: 'lehm', gross: 0.6, norm: 0.4, moos: 0, fuss: 0.1, flecken: 0.5, fahnen: 0.1, oben: 0, ton: [1.9, 1.35, 0.95] },
  // faules Wachs der Siegel: speckig, glimmt in den Mulden
  faulwachs:    { tex: 'putz', gross: 1.1, norm: 1.1, moos: 0, fuss: 0, flecken: 0.7, fahnen: 0, oben: 0, rauh: 0.42, ton: [0.62, 0.52, 0.2] },
};
// Farbton von Fels und Sand auf der Insel (regionen.js sand), elbfurt.js setzt ihn beim Laden: ein Stoff, je Schlucht eine andere Farbe
export const SANDTON = T.TSL.uniform(new T.Vector3(1, 1, 1));
// Winter (regionen.js schnee): auf allen Stoffen liegt oben Schnee statt Moos. elbfurt.js setzt es vor dem Laden; verschneite Stoffe sind eigene Materialien,
// die übrigen Regionen rechnen nichts davon. Alpha der Eckfarbe: wie offen die Stelle zum Himmel liegt (fjord_lib.py), unter Dächern bleibt es frei
let SCHNEE = false;
export const schneeSetzen = an => { SCHNEE = !!an; };
// Klosterbauten haben Quader statt Bruchstein
const KLOSTER = /^(kreuzgang|kirchdach|apsis|krypta)/;

let STUFE = 'mittel';
// start.js meldet die Stufe vor dem ersten Laden: der Wald kam sonst vor der Insel und holte Holz, Stein und Rinde in voller Größe
export const stoffStufe = stufe => { STUFE = stufe; };
const BILDER = new Map(), MATERIAL = new Map(), warten = [];

const klein = datei => datei.replace('.webp', '_k.webp');
function bild(datei, farbe, voll = false) {
  let t = BILDER.get(datei);
  if (t) return t;
  t = new T.Texture();
  t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = farbe ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = STUFE === 'leicht' ? (farbe ? 2 : 1) : STUFE === 'hoch' ? 8 : 4;
  t.name = datei;
  BILDER.set(datei, t);
  if (globalThis.HANDY?.an) {   // Handy: Kante der Sparstufe, Normalen halb so fein
    warten.push(bildHolen(ORDNER + klein(datei), voll || farbe ? undefined : HANDY.werte.bild / 2).then(b => { t.image = b; t.needsUpdate = true; }).catch(e => console.warn('Werkstoff fehlt:', e.message)));
    return t;
  }
  const wahl = { premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'none' };
  // „leicht“: halbe Kante (ein Viertel Speicher), dort zählt die Bandbreite. Farben liegen schon klein bereit (werkzeuge/bilder_klein.py)
  if (STUFE === 'leicht' && !voll) Object.assign(wahl, { resizeWidth: 512, resizeHeight: 512, resizeQuality: 'medium' });
  warten.push(fetch(ORDNER + (STUFE === 'leicht' && !voll && farbe ? klein(datei) : datei)).then(r => { if (!r.ok) throw new Error(datei + ' ' + r.status); return r.blob(); })
    .then(b => createImageBitmap(b, wahl)).then(b => { t.image = b; t.needsUpdate = true; })
    .catch(e => console.warn('Werkstoff fehlt:', e.message)));
  return t;
}

// Bilder für elbfurt.js. Das Modul wird je Insel frisch geladen, hier bleiben sie liegen: vorher lud jeder Inselwechsel die zehn Bodenbilder
// neu und die alten blieben im Grafikspeicher (rund 50 MB je Wechsel). machen() liefert das Bild oder ein Versprechen darauf.
const DAUERBILD = new Map();   // name → { wert, lauf: zuletzt gebraucht in diesem Durchgang }
export function dauerBild(name, machen) {
  let e = DAUERBILD.get(name); if (!e) DAUERBILD.set(name, e = { wert: machen() });
  e.lauf = DURCHGANG.nummer; return e.wert;
}
// Böden, die diese Insel nicht braucht: start.js nimmt sie von der Grafikkarte. Das Bild selbst bleibt, three.js lädt es bei Bedarf neu hoch
export const dauerBilderAlt = () => [...DAUERBILD.values()].filter(e => e.lauf < DURCHGANG.nummer && e.wert?.isTexture).map(e => e.wert);
// Was nur zu einer Insel gehört (Bodenmaske, Flusstiefe): start.js gibt es frei, sobald die nächste Insel steht
export const INSEL_BILDER = new Set();

// Ein Bild für alles Laub: Bäume (wald.js) und der Efeu an den Mauern (Material efeu_laub, UV zeigt in dasselbe Bild)
export const laubBild = () => bild('../../wald/laub.webp', true, true);
let EFEU = null;
function efeu() {
  if (EFEU) return EFEU;
  const { float, mix, smoothstep, positionView, normalViewGeometry } = T.TSL;
  EFEU = new T.MeshStandardNodeMaterial({ name: 'efeu_laub', map: laubBild(), alphaTest: 0.45, side: T.DoubleSide, roughness: 0.8, metalness: 0, vertexColors: true });
  EFEU.alphaTestNode = mix(float(0.45), float(0.2), smoothstep(8, 70, positionView.z.negate()));   // ferne Mipmap-Stufen verwischen die Lücken
  EFEU.normalNode = normalViewGeometry;
  return laubLicht(EFEU, { durch: 0.25 });
}

let RAUSCH = null;
const kulisseBau = name => name === 'fensterlicht' || name === 'leinen_licht';   // leuchtet von innen, dort bleibt kein Schnee liegen
function bauen(name, s, { bunt, kulisse, seite }) {
  const { texture, uniform, uv, vec2, vec3, float, mix, smoothstep, max, sqrt, dot, normalMap, positionWorld, positionGeometry, normalWorldGeometry, varying, vertexColor, clamp, select, faceDirection, positionLocal, sin, time } = T.TSL;
  RAUSCH ||= rauschTextur();
  const m = new T.MeshStandardNodeMaterial({ name, side: seite });
  const g = Array.isArray(s.gross) ? s.gross : [s.gross, s.gross];
  const U = {
    mal: uniform(new T.Vector2(s.uv / g[0], s.uv / g[1])), ton: uniform(new T.Vector3(...s.ton)),
    moos: uniform(s.moos), fuss: uniform(kulisse ? 0 : s.fuss), flecken: uniform(s.flecken), fahnen: uniform(s.fahnen), rauh: uniform(s.rauh), oben: uniform(s.oben), dreck: uniform(s.dreck),
  };
  const q = uv().mul(U.mal);
  const f = texture(bild(s.tex + '_f.webp', true), q), n = texture(bild(s.tex + '_n.webp', false), q);
  const h = f.a.sub(0.2).mul(1.25);
  // grobe Flecken und Fahnen aus dem gebackenen Rauschen, in Weltlage: benachbarte gleiche Teile sehen verschieden aus
  const p = positionWorld, quer = p.x.add(p.z);
  // Rampen, Dächer und Böden von oben, Wände von der Seite (eine Abbildung für alles zog auf Schrägen Streifen)
  const r1 = texture(RAUSCH, select(normalWorldGeometry.y.greaterThan(0.6), p.xz, vec2(quer.add(p.y.mul(0.6)), p.z.sub(p.x).mul(0.5).add(p.y))).mul(0.045));
  // „leicht“: Stoffe ohne Regenfahnen oder ohne Moos rechnen beides gar nicht erst (sonst zählt ein Programm für alle mehr)
  const spar = STUFE === 'leicht', mitFahnen = !spar || s.fahnen > 0 && !kulisse, mitMoos = !spar || s.moos > 0;
  const r2 = mitFahnen ? texture(RAUSCH, vec2(quer.mul(0.31), p.y.mul(0.028))) : null;
  const oben = smoothstep(0.45, 0.85, normalWorldGeometry.y);
  const hoch = varying(positionGeometry.y);
  const fuss = float(1).sub(smoothstep(0.05, 1.5, hoch.add(r1.g.sub(0.5).mul(1.6)))).mul(U.fuss).mul(float(1).sub(oben));
  const fleck = r1.r.sub(0.5).mul(2.6).mul(U.flecken);
  const fahne = r2 ? smoothstep(0.5, 0.72, r2.b).mul(U.fahnen).mul(float(1).sub(oben)) : null;
  let c = f.rgb.mul(U.ton).mul(fleck.mul(0.55).add(1));
  c = mix(c, c.mul(vec3(1.1, 1.0, 0.84)), clamp(r1.b.sub(0.45).mul(3), 0, 1).mul(U.flecken));   // warme Stellen
  if (fahne) c = c.mul(float(1).sub(fahne.mul(0.5)));
  if (s.sand) c = c.mul(SANDTON);
  c = c.mul(float(1).sub(fuss.mul(0.45)));
  if (bunt) c = c.mul(vertexColor().rgb);
  const dr = smoothstep(0.38, 0.62, r1.g.mul(0.55).add(r1.r.mul(0.35)).add(float(1).sub(h).mul(0.42)).add(U.dreck.mul(0.3)).sub(0.4)).mul(smoothstep(0, 0.1, U.dreck));
  if (s.dreck) c = mix(c, mix(vec3(0.020, 0.0145, 0.0095), vec3(0.046, 0.034, 0.023), r1.a), dr.mul(0.92));
  // Moos: auf Oberseiten, am Fuß und zuerst in den Fugen
  const mo = mitMoos && !SCHNEE ? smoothstep(0.42, 0.72, r1.g.mul(0.75).add(oben.mul(U.oben)).add(fuss.mul(0.28)).add(float(1).sub(h).mul(0.16)).add(U.moos.mul(0.42)).sub(0.34)).mul(smoothstep(0, 0.12, U.moos)) : null;
  if (mo) c = mix(c, mix(vec3(0.030, 0.038, 0.014), vec3(0.085, 0.098, 0.034), h.mul(0.6).add(r1.a.mul(0.5))), mo.mul(0.85));
  const liegt = SCHNEE && !kulisseBau(name) ? s.schnee ?? 1 : 0;   // Tuch zählt nach der Seite, die man sieht: von innen liegt am Zeltdach kein Schnee
  const sn = liegt ? smoothstep(0.44, 0.74, (s.durch ? normalWorldGeometry.y.mul(faceDirection) : normalWorldGeometry.y).add(r1.g.sub(0.5).mul(0.55)).add(h.sub(0.5).mul(0.16)).sub((1 - liegt) * 0.3)).mul(bunt ? smoothstep(0.25, 0.75, vertexColor().a) : 1) : null;
  if (sn) c = mix(c.mul(0.92), vec3(0.62, 0.675, 0.75).mul(r1.r.mul(0.22).add(0.86)), sn.mul(0.97));
  m.colorNode = c;
  let rau = clamp(n.b.mul(U.rauh).sub(fuss.mul(0.12)).add(mo ? mo.mul(0.2) : 0).sub(s.dreck ? dr.mul(0.28) : 0), 0.05, 1);   // Schlamm glänzt nass
  if (sn) rau = mix(rau, float(0.92), sn);
  m.roughnessNode = rau;
  m.metalnessNode = sn ? sn.oneMinus().mul(s.metall) : float(s.metall);
  m.aoNode = mix(float(0.55), float(1), smoothstep(0.02, 0.5, h));
  // Tuch: die Sonne scheint hindurch (von innen deutlich, durch das ganze Zelt schwach), im Zelt brennt vielleicht ein Licht
  let schein = null;
  if (s.durch) schein = c.mul(vec3(1.1, 0.95, 0.72)).mul(GEGENLICHT).mul(max(dot(normalWorldGeometry, LUFT.gestirn).mul(faceDirection).negate(), 0)).mul(faceDirection.mul(-0.3).add(0.7)).mul(s.durch / Math.PI);
  if (s.licht) schein = c.mul(vec3(...s.licht)).mul(smoothstep(4.0, 0.9, hoch).pow(1.7).mul(0.95).add(0.05)).mul(smoothstep(-0.4, 0.9, hoch)).mul(r1.g.mul(1.1).add(0.45)).mul(2.6).add(schein || 0);
  if (s.leuchte) schein = (bunt ? vertexColor().rgb : c).mul(s.leuchte).mul(r1.g.mul(1.4).add(0.3)).add(schein || 0);
  if (s.eis) schein = c.mul(vec3(0.42, 0.86, 1.0)).mul(LUFT.horizont).mul(sn ? sn.oneMinus() : 1).mul(s.eis).add(schein || 0);   // Licht im Eis: kommt aus der Luft ringsum
  if (schein) m.emissiveNode = schein;
  if (s.wind) {   // Lage nach dem Instancing, also in Weltmetern: jedes Banner weht für sich
    const v = uv().y.max(0), phase = positionLocal.x.mul(0.43).add(positionLocal.z.mul(0.29)), welle = sin(time.mul(2.1).add(phase).sub(v.mul(1.5))).mul(0.035).add(sin(time.mul(0.7).add(phase.mul(0.31))).mul(0.045)).add(0.03);
    m.positionNode = positionLocal.add(vec3(0.35, 0.05, 1).mul(welle.mul(v).mul(s.wind)));
  }
  if (!kulisse || STUFE !== 'leicht') {
    const xy = n.rg.mul(2).sub(1), z = sqrt(max(float(1).sub(dot(xy, xy)), 0.05));
    const tief = sn ? sn.mul(0.75).oneMinus() : 1;   // Schnee füllt die Zeichnung auf
    m.normalNode = normalMap(vec3(sn ? xy.mul(tief) : xy, z).mul(0.5).add(0.5), vec2(s.norm, -s.norm));
  }
  m.userData.werkstoff = name; if (s.ganz) m.userData.ganz = true;
  return m;
}

// Ein Material der GLB gegen den Werkstoff gleichen Namens tauschen; unbekannte Namen bleiben, wie sie sind
export function werkstoff(alt, { datei = '', kulisse = false, bunt = alt?.vertexColors, als = null, stein = false } = {}) {
  if (!alt) return alt;
  let name = als || alt.name.replace(/\.\d+$/, '');
  if (stein && /^mauer/.test(name)) name = 'brocken';
  if (name === 'efeu_laub') return efeu();
  if (name === 'mauer' && KLOSTER.test(datei)) name = 'mauer_kloster';
  const s = STOFFE[name];
  if (!s) return alt;
  const key = [name, bunt ? 1 : 0, kulisse ? 1 : 0, alt.side, SCHNEE ? 1 : 0].join('|');
  let m = MATERIAL.get(key);
  if (!m) MATERIAL.set(key, m = bauen(name, { ...W0, ...s }, { bunt, kulisse, seite: alt.side }));
  return m;
}
// Gepackte Bausätze (Lage und UV als Int16, Knoten mit extras.q): beim Laden auspacken, damit Fußhöhe, Kamera-Wände und
// Instanz-Matrizen mit echten Metern rechnen; in der Datei halbiert das die Größe
const auspacken = (attr, mal = 1) => { const n = attr.count, k = attr.itemSize, f = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) f[i * k + j] = attr.getComponent(i, j) * mal; return new T.BufferAttribute(f, k); };
function entpacken(szene) {
  for (const k of [...szene.children]) {
    if (!k.userData.q) continue;
    k.updateMatrix();
    k.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry, a = g.attributes;
      g.setAttribute('position', auspacken(a.position));
      if (a.normal) g.setAttribute('normal', auspacken(a.normal));
      if (a.uv) g.setAttribute('uv', auspacken(a.uv, k.userData.uv || 1));
      const p = g.attributes.position, s = k.scale.x, t = k.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * s + t.x, p.getY(i) * s + t.y, p.getZ(i) * s + t.z);
      g.boundingBox = g.boundingSphere = null; g.computeBoundingSphere();
    });
    k.scale.setScalar(1); k.position.set(0, 0, 0); k.updateMatrix(); k.userData.q = 0;
  }
}
// Alle Netze einer geladenen Szene umhängen (Bausatz oder Kulisse); gibt die Szene zurück, passt also in .then()
export function werkstoffe(szene, datei = '', { stufe, kulisse = false } = {}) {
  if (stufe) STUFE = stufe;
  entpacken(szene);
  szene.traverse(o => {
    if (!o.isMesh || /^koll|^marker/i.test(o.name)) return;
    const wahl = { datei, kulisse, bunt: !!o.geometry.attributes.color };
    if (/^pflaster_fuge/.test(o.name)) wahl.als = 'erde';                            // fehlt eine Platte, liegt Erde darunter
    else if (/^(brocken|schutt|truemmer)/.test(o.name)) wahl.stein = true;             // einzelne Steine ohne Fugenmuster
    o.material = Array.isArray(o.material) ? o.material.map(m => werkstoff(m, wahl)) : werkstoff(o.material, wahl);
  });
  return szene;
}
// Wartet, bis alle bis jetzt angeforderten Bilder da sind (sonst blitzen graue Flächen auf)
export async function werkstoffeBereit() { for (let n = -1; n !== warten.length;) { n = warten.length; await Promise.all(warten); } }
