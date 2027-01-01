// Testkampf: Schwertkämpfer mit dem Körper des Helden in dunkler Kleidung. Wer den Kampfplatz betritt, startet eine Welle.
// Dazu feste Gruppen der Karte (gruppen: [{ art, plaetze: [{ p: [x, y, z], blick }], radius, wiederkehr }]): sie lauern an ihren
// Plätzen, bis ein Held näher als radius kommt oder einer getroffen wird, dann greifen alle an. Besiegt bleiben sie liegen;
// mit wiederkehr (s) stehen sie wieder, wenn so lange kein Held in der Nähe war. Erste Art dafür: der bewegte Leib (Akt I).
// Ein Platz kann eine eigene Art tragen (plaetze: [{ art: 'adept', p, blick, deckung: [[x, y, z], …] }]), liegende Leiber auch
// im Wasser (wasser: true, stehen mit Gischt auf) oder in Gräbern (grab: true, brechen mit Erde auf). ausloeser { p, r } weckt
// die Gruppe zusätzlich, wenn ein Held dort ist. staerken { von, schaden, heilen, weite }: solange ein Glied der Art „von“ lebt
// (und näher als weite ist), nehmen die übrigen nur den Bruchteil schaden und heilen heilen Leben je Sekunde; karmesinrote
// Fäden zeigen die Bindung (erste Gruppe: zwei Adepten stärken zwei Leiber, Friedhof).
// Zirkelmagister (Art mit magier, Gruppe 5 im Kreuzgang): hält Abstand an der Leine um seinen Platz, legt Bannkreise unter den Helden
// (Vorwarnung am Boden, dann bricht er auf), trägt einen Schild (erst brechen, dann taumelt er; nach einer Weile steht er neu), stößt
// zu nahe Helden weg und ruft verscharrte Leiber (Platz ruf: true, liegen bis dahin) aus der Erde.
// Schleichen (Krypta): leise: f verkleinert den Weckradius auf radius·f, solange der Held geht (unter 3 m/s, X); hinterhalt: f
// vervielfacht den ersten Treffer auf eine noch lauernde Gruppe; hinweis { text, unter, r } erscheint einmal, wenn ein Held nah ist.
// Ein Platz mit wache { weg: [[x, y, z], …], tempo, halt, sicht, kegel, hoeren } geht lauernd seine Runde (ohne weg: steht und schaut
// umher), sieht Helden im Kegel (frei, nicht hinter Säulen), wird misstrauisch (dreht sich hin) und weckt nach kurzer Zeit die Gruppe;
// rennende Helden hört er schon in hoeren m. laterne: true hängt eine Laterne mit Licht an die linke Hand.
// trank: true: dieses Glied lässt sicher einen Heiltrank fallen (feldzug/beutel.js).
// Wellen (Brücke): nach: i wartet, bis Gruppe i besiegt ist, und kommt dann nach pause s von selbst (wenn ein Held näher als radius
// ist); ihr ausloeser weckt sie immer. welle { text, unter } erscheint beim Wecken. vorsicht: Glieder laufen nicht über Kanten
// (darunter mehr als 1,6 m frei) und fallen sie doch hinab (weggestoßen), ist der Leib verloren (Fluss).
// tief: so viele m tiefer darf der Boden hinter einer hüfthohen Mauer liegen, über die sie dem Helden nachsteigen (sonst 0,9).
// Höllengefäß (Art mit zaeh, Lore: seltene starke Besessene): standhaft, schnell, mit Schwert; übersteht den ersten tödlichen
// Treffer (steht mit zaeh × Leben wieder auf, der Dämon zwingt den Körper weiter).
// Vorstadt (Gruppe 6): wachsen { je, schaden, tempo, max }: alle je s im Kampf eine Stufe stärker (Schaden × (1 + schaden·Stufe),
// Lauf × (1 + tempo·Stufe), höchstens max Stufen), der Körper dunkelt nach, die Augen glühen heller; zerfall: nach so vielen s im
// Kampf zerfällt der Körper (zählt wie besiegt, ohne Erfahrung), kurz davor raucht er. zaeh: false nimmt der Art das Wiederaufstehen,
// titel ersetzt den Namen an der Leiste.
// Fernkämpfer (Art mit fern, erster: der Adept mit Pistole) laufen zwischen ihren Deckungen, zielen sichtbar (in den letzten
// Zehntelsekunden steht der Lauf fest, ein rotes Aufblitzen warnt: seitlich ausweichen) und laden lange nach.
// Die Gegner kreisen um den Helden und greifen nacheinander an (höchstens zwei zugleich), jeder Hieb kündigt sich mit
// einem roten Aufblitzen an der Klinge an. Treffer lassen sie zucken, schwere Treffer taumeln; bei null Leben fallen sie
// und versinken. Welle 1: drei Kämpfer, ab Welle 2 kommt ein Hauptmann dazu, der sich von leichten Treffern nicht stören lässt.
import * as T from 'drei';
import { Kapsel, GRUPPE_GEGNER, freieStrecke } from '../physik.js?v=n0.135';
import * as klang from '../../../js/klang.js?v=n0.135';
import * as toene from './toene_datei.js?v=n0.135';
import { AKTIV } from './elemente.js?v=n0.135';
import { Verkohlen } from './verkohlen.js?v=n0.135';
import { Held } from '../held.js?v=n0.135';
import { figurAnziehen } from '../figuren56.js?v=n0.135';
import { gesichtGeben } from '../gesicht56.js?v=n0.135';
import { FallWaffe, ENDEN } from './fallwaffe.js?v=n0.135';
import { setzStil, schalt } from './anzeige.js?v=n0.135';
import { feuerKoerper } from './feuer.js?v=n0.135';
import { MeshoptSimplifier } from '../../../vendor/gpu/meshopt_simplifier.js?v=1.3.0';
import { SCHATTEN_EBENE } from '../grafik.js?v=n0.135';
import { KONSTRUKT } from './konstrukt.js?v=n0.135';
import { KRUGWERFER } from './krugwerfer.js?v=n0.135';
import { SIECHER } from './siecher.js?v=n0.135';
import { LAEUFER } from './laeufer.js?v=n0.135';
import { LOSGERISSENER, KETTENMEISTER } from './losgerissen.js?v=n0.135';
import { HARPUNIER } from './harpunier.js?v=n0.135';
import { NACHTGAENGER } from './nachtgaenger.js?v=n0.135';
import { RABENWAECHTERIN } from './rabenwaechterin.js?v=n0.135';
import { ENTFESSELTER } from './entfesselter.js?v=n0.135';
import { erfroren } from './erfroren.js?v=n0.135';
// Rauschen der Brand-Kruste je Einheit im Mesh-Raum der Figur (Modell in Metern: 1)
const VERKOHLEN_MASS = 1;

const ROSTIG = [0.46, 0.39, 0.34];   // Klingen der Gegner: stumpf und angelaufen, sonst steht der Stahl als weißer Strich im Bild
const MODELLE = new URL('../../../modelle/waffen/', import.meta.url).href;
const GEGNER_MODELLE = new URL('../../../modelle/gegner/', import.meta.url).href;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Kleidung: Schwarzgrün und dunkles Leder, der Hauptmann schwarz mit Karmesin
const FARBEN = {
  krieger: { stoff: '#1f2a28', leder: '#241a13', akzent: '#16403a', metall: '#56534d', holz: '#3a2b1f', fell: '#38322c', seil: '#4c4434' },
  hauptmann: { stoff: '#161719', leder: '#1c1410', akzent: '#9e1c26', metall: '#8a7a55', holz: '#3a2b1f', fell: '#2e2a26', seil: '#4c4434' },
  // Bewegter Leib: fahle, graugrüne Haut, Kleidung verdreckt und verblichen, Augen glimmen karmesin (niederer Dämon darin)
  leib: { leinen: '#6a604f', stoff: '#33302a', leder: '#221c16', akzent: '#3b3128', metall: '#3a3935', holz: '#2e241b', fell: '#2c2822', seil: '#3a3328', haut: '#6f7a6a' },
  // Adept (Akt-1-Entwurf: Diener der Dämonen unter den Menschen): schwarzer Mantel mit Kapuze, dunkles Leder, Messingknöpfe
  adept: { stoff_wams: '#121314', stoff_hose: '#121212', strumpf: '#151516', leinen: '#2a2623', stoff: '#121314', leder: '#17110d', akzent: '#7e1820', metall: '#4a463e', holz: '#2a2119', fell: '#1d1a17', seil: '#2e2922' },
  // Zirkelmagister: schwarzer Talar, karmesinrote Stola, Messing
  // Höllengefäß: zerrissener Rock einer Stadtwache (verblichenes Schwarzgrün), Leder angesengt, Blut am Leinen
  besessener: { stoff_wams: '#1b2321', stoff_hose: '#161818', strumpf: '#141414', leinen: '#4a2a26', stoff: '#1b2321', leder: '#1a120d', akzent: '#7e1820', metall: '#4b4943', holz: '#2a2119', fell: '#24201c', seil: '#2e2922', haut: '#7d7f74' },
  magister: { stoff_wams: '#0e0f10', stoff_hose: '#111111', strumpf: '#141415', leinen: '#262020', stoff: '#0e0f10', leder: '#140e0b', akzent: '#9e1c26', metall: '#8a7a55', holz: '#2a2119', fell: '#1d1a17', seil: '#2e2922' },
};
// Angriffe langsamer als beim Helden, damit man sie lesen und ausweichen kann. kontakt in Clip-Sekunden.
// kette: Chance auf einen Folgehieb, solange der Held in Reichweite bleibt (ketteMax Hiebe am Stück, sonst 2); weichen: Chance, vor
// einem Hieb des Helden zurückzutreten (Abklingzeit WEICHEN_PAUSE); hast: so schnell holt ein langsamer Gegner auf, wenn der Held weit weg ist.
// Vorbereitung bis zum Kontakt (Review 4): kurzer Hieb 0,4–0,5 s, schwerer 0,7–0,9 s. Der schwere Hieb hält dafür am höchsten
// Punkt des Ausholens kurz an (apex in Clip-Sekunden, halt in s) statt in Zeitlupe zu laufen; Spitze der Klinge dort am langsamsten.
// clips: eigene Fassungen des Hiebs aus gegner_kampf.glb [Clip, Kontakt-Bild], zufällig gewählt. Die Zeiten bis Kontakt und Ende gelten
// weiter aus den alten Angaben (alle Fassungen gleich lang zu lesen); fehlt die Datei, spielt der alte Clip.
// fest: so viele s vor dem Kontakt halten leichte Treffer den Hieb nicht mehr auf (sonst 0,22); pause: [mindestens, dazu bis zu] s
// nach einem Hieb bis zum nächsten Angriffsrecht (sonst 1,1 + bis 1,6); wehr: siehe wehrtSich.
const WEHR_DAUER = 1.4;
// hüfthohe Mauern: Sprunghöhe, so weit dahinter muss Boden sein, m/s, s davor, so weit daneben sucht er eine Lücke
const STEIGEN = { hoch: 0.8, weit: 1.4, tempo: 2.4, warten: 0.4, seite: [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1] };
const ARTEN = {
  konstrukt: KONSTRUKT,   // eigene Datei: Hammerarm, Blutflaschen am Rücken als Schwachstelle
  krugwerfer: KRUGWERFER,   // eigene Datei: wirft Krüge mit faulem Wasser im Bogen, denkt selbst (eigen.denken)
  laeufer: LAEUFER,   // eigene Datei: umkreist den Helden, stürmt eine angezeigte Bahn entlang und ist danach außer Atem
  siecher: SIECHER,   // eigene Datei: aufgedunsen, speit, rennt schwer verletzt los und platzt (eigen.letzter)
  losgerissener: LOSGERISSENER, kettenmeister: KETTENMEISTER,   // Kaltfjord: Eisenkette als Peitsche und im Bogen
  harpunier: HARPUNIER,   // Kaltfjord: Harpune am Seil, wer getroffen wird, wird herangezogen
  nachtgaenger: NACHTGAENGER,   // Kaltfjord: schleicht im Dunkeln heran, meidet Feuerschein und brennt darin
  rabenwaechterin: RABENWAECHTERIN,   // Kaltfjord, Insel 23: leint den Helden an, ein Pfahl im Seil reißt sie um, ruft Raben
  entfesselter: ENTFESSELTER,   // Kaltfjord, Insel 24: Duell, vier Ringe, jeder ausgewichene schwere Hieb gibt einen frei
  krieger: { titel: 'Kämpfer', figur: 'kaempfer', leben: 70, lauf: 3.7, schaden: 11, groesse: 1.0, wucht: 0.5, xp: 30, standhaft: false, reichweite: 2.0,
    kette: 0.3, weichen: 0.25,
    angriffe: [{ clip: 'Schwert_Hieb', von: 0, bis: 1.2, tempo: 0.82, kontakt: 0.4, clips: [['Feind_Hieb', 15], ['Feind_Schnitt', 15]] },
      { clip: 'Sword_Slash', von: 0, bis: 0.8, tempo: 0.8, kontakt: 0.32, clips: [['Feind_Quer', 12], ['Feind_Rueckhand', 12]] }] },
  hauptmann: { titel: 'Hauptmann', figur: 'hauptmann', leben: 190, lauf: 3.3, schaden: 21, groesse: 1.1, wucht: 0.9, xp: 90, standhaft: true, reichweite: 2.3,
    kette: 0.35, weichen: 0.35, schrei: true,
    angriffe: [{ clip: 'Schwert_Hieb', von: 0, bis: 1.2, tempo: 0.66, kontakt: 0.4, schwer: true, apex: 0.2, halt: 0.15, clips: [['Feind_Wucht', 23]] },
      { clip: 'Sword_Slash', von: 0, bis: 0.8, tempo: 0.74, kontakt: 0.32, clips: [['Feind_Breit', 13], ['Feind_Rueckhand', 12]] }] },
  // Bewegter Leib (Lore: Tote, von niederen Dämonen bewegt wie Marionetten): langsam, zäh, ohne Waffe. Packt mit beiden Armen,
  // lange Vorwarnung. Eigene Clips (leib_clips.glb), solange sie fehlen: ersatz (Gehen, Idle, Hieb-Bewegung ohne Schwert).
  leib: { titel: 'Bewegter Leib', leben: 95, lauf: 1.5, hast: 2.9, schaden: 13, fest: 0.5, wehr: 2, pause: [0.7, 1.1], groesse: 1.0, wucht: 0.45, xp: 35, standhaft: false, reichweite: 1.6,
    waffe: false, dreh: 3.2, lauerAbstand: 2.6, augen: '#c4222e', ton: 'wusch', figur: 'leib', modell: 'leib.glb',   // eigener Körper: zerrissene Kleidung, verfallene Haut
    // gehen und laufen brauchen verschiedene Clips (eine Aktion je Clip: sonst setzt laufen das Gewicht von gehen auf 0, T-Pose)
    gang: { stand: 'Leib_Stand', gehen: 'Leib_Gang', laufen: 'Leib_Hast', stufen: [1.5, 2.2] },
    // leib_clips.glb (13.12.): Angriff 54 Bilder, Kontakt Bild 24, endet in Leib_Stand; Gang für 1,3 m/s mit schleifendem rechten Fuß
    angriffe: [{ clip: 'Leib_Angriff', von: 0, bis: 1.8, tempo: 1, kontakt: 0.8, schwer: true }],
    ersatz: { gang: { stand: 'Idle', gehen: 'Walk', laufen: 'Walk_1' }, angriffe: [{ clip: 'Schwert_Hieb', von: 0, bis: 1.2, tempo: 0.55, kontakt: 0.4, schwer: true, apex: 0.2, halt: 0.25 }] } },
  // Adept mit Radschlosspistole: hält Abstand, schießt aus der Deckung. fern: weite (m), zielen (s bis zum Schuss), sperre (s vor dem
  // Schuss steht der Lauf fest), laden (s), nah (m: darunter weicht er zur fernsten Deckung aus), treffer (m: so nah muss die Brust des
  // Helden am Schuss liegen), wechsel (Schüsse je Deckung). Clips wie beim Helden (pistole_clips_v3.glb), Modell pistole56.glb.
  adept: { titel: 'Adept', leben: 55, lauf: 3.6, schaden: 14, groesse: 1.0, wucht: 0.55, xp: 45, standhaft: false, reichweite: 1.6,
    waffe: 'pistole', dreh: 4.5, ton: 'schuss_pistole', figur: 'adept', modell: 'adept.glb',   // langer Mantel, Kapuze hochgeschlagen (adept_bau.py)
    fern: { weite: 30, zielen: 1.05, sperre: 0.3, laden: 2.6, nah: 5.5, treffer: 0.55, wechsel: 2 },
    gang: { stand: 'Idle', gehen: 'Walk', laufen: 'Run' }, angriffe: [] },
  // Zirkelmagister (kleiner Boss, Kreuzgang): magier.abstand (m zum Helden), leine (m um den Platz); bann: Kreis unter dem Helden,
  // bricht nach warn s auf (radius, schaden), alle pause s; schild: leben, nach dem Bruch taumel s betäubt, wieder s bis zum neuen;
  // stoss: Held näher als nah → nach warn s Wegstoß bis weite; ruf: ab erst s alle pause s bis zu zahl verscharrte Leiber wecken.
  // Höllengefäß (Brücke, Gruppe 3): Männerkörper (wie der Held) in zerrissener Wachen-Kleidung, Augen glimmen; schneller und zäher als ein
  // Kämpfer, leichte Treffer bringen ihn nicht aus dem Tritt (standhaft), den ersten tödlichen Treffer übersteht er (zaeh).
  besessener: { titel: 'Höllengefäß', leben: 280, lauf: 4.3, schaden: 22, groesse: 1.06, wucht: 1.0, xp: 180, standhaft: true, reichweite: 2.3,
    figur: 'besessener', augen: '#e0301a', zaeh: 0.45, gross: true, dreh: 4.2, kette: 0.45, ketteMax: 3, weichen: 0.3, schrei: true,
    angriffe: [{ clip: 'Schwert_Hieb', von: 0, bis: 1.2, tempo: 0.8, kontakt: 0.4, schwer: true, apex: 0.2, halt: 0.1, clips: [['Feind_Wild', 18], ['Feind_Wucht', 23]] },
      { clip: 'Sword_Slash', von: 0, bis: 0.8, tempo: 0.9, kontakt: 0.32, clips: [['Feind_Satz', 11], ['Feind_Quer', 12]] }] },
  magister: { titel: 'Zirkelmagister', leben: 240, lauf: 2.6, schaden: 18, groesse: 1.04, wucht: 0.8, xp: 160, standhaft: true, reichweite: 2.0,
    waffe: false, dreh: 3.2, ton: 'wusch', figur: 'magister', augen: '#d8201a', modell: 'magister.glb', gang: { stand: 'Magier_Bereit', gehen: 'Walk', laufen: 'Run' }, angriffe: [],
    magier: { abstand: 9, leine: 7, bann: { weite: 22, radius: 2.2, warn: 1.3, schaden: 18, pause: [3.4, 5.0], clip: 'Zauber_Glutring', neu: ['Magister_Bann', 38] },
      schild: { leben: 60, wieder: 9, taumel: 2.5 }, stoss: { nah: 2.8, weite: 3.6, schaden: 10, wucht: 2.0, warn: 0.45, pause: 5, clip: 'Zauber_Feuerball_Wurf', neu: ['Magister_Stoss', 14] },
      ruf: { erst: 4, pause: 12, zahl: 2, clip: 'Zauber_Ulti', neu: ['Magister_Ruf', 24] } } },
};
ARTEN.erfroren = erfroren(ARTEN.leib);   // Kaltfjord: Leib im Eispanzer
// Figuren 5.6: Farbfaktor für Kleidung (rot, grün, blau) und Helligkeit der Haut, reihum
const TOENE = [[[1, 1, 1], 1], [[0.78, 0.79, 0.84], 0.86], [[1.12, 1.04, 0.92], 1.06], [[0.88, 0.95, 0.86], 0.94], [[1.02, 0.9, 0.84], 0.9]];
// Zustände der Fernkämpfer (übrige wie bei allen)
const FERN = new Set(['jagen', 'zielen', 'laden', 'erholen']);
// Lauerring: wer in diesen Zuständen ist, bekommt einen Platz auf dem Ring um seinen Helden (ringVerteilen)
const RING = new Set(['jagen', 'erholen', 'taumeln', 'weichen']);
const RING_ABSTAND = 1.9;      // m Bogen zwischen zwei Nachbarn auf dem Ring
const FLANKE = 0.7;            // ab drei Gegnern verteilen sie sich über so viel vom ganzen Kreis (fallen dem Helden in die Seiten)
const WEICHEN_PAUSE = 3.2;     // s bis ein Gegner wieder zurücktreten kann
const NAH_WEICH = 1.8, NAH_KRAFT = 2.2;   // ab hier schieben sich Gegner sanft auseinander (m, m/s je m)
// Zustände des Magiers (wirken: Bannkreis oder Stoß, rufen: Leiber wecken)
const MAGIER = new Set(['jagen', 'wirken', 'rufen', 'erholen']);
// Umriss im Dunkeln: Rückseiten-Hülle in der Kantenfarbe des Elements, unbeleuchtet und ohne Nebel. Die Hülle wird mit der
// Entfernung dicker (im Bild etwa gleich breit). Stärke kommt von außen (Nacht und Dämmerung), am Tag aus.
const UMRISS_BREITE = 0.0012;    // Weltmaß je Meter Abstand zur Kamera: nur ein feiner Saum, das meiste macht das Randlicht auf dem Körper
const UMRISS_KRAFT = 0.16, RAND_KRAFT = 0.34;   // aus der Nähe schwächer, dort sieht man den Gegner selbst
function umrissMaterial() {
  const { positionLocal, normalLocal, uniform, cameraPosition, modelWorldMatrixInverse, vec4, normalize } = T.TSL;
  const u = { dicke: uniform(0.01), farbe: uniform(new T.Color('#c21a2a')), staerke: uniform(0) };
  const m = new T.MeshBasicNodeMaterial({ side: T.BackSide, transparent: true, depthWrite: false, fog: false });
  // Hülle nach außen und etwas von der Kamera weg: so verschwinden die Linien zwischen Kleidungsteilen, nur der Umriss bleibt
  const zurKamera = normalize(modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.sub(positionLocal));
  m.positionNode = positionLocal.add(normalLocal.mul(u.dicke)).sub(zurKamera.mul(u.dicke.mul(3.5)));
  m.colorNode = u.farbe;
  m.opacityNode = u.staerke;
  m.u = u;
  return m;
}
// Umriss als ein Netz je Figur, vereinfacht (Messlauf 15.12.: nachts je Gegner 7 Hüllen, bei fünf Gegnern 35 Aufrufe und
// 400 Tsd. Dreiecke, ein Drittel der Szene). Alle Hautteile hängen am selben Skelett (skelettTeilen); die Hülle braucht nur Lage,
// Normale und Gewichte. Nähte werden nach Lage verschweißt, dann auf UMRISS_ANTEIL der Dreiecke vereinfacht (meshoptimizer).
// Einmal je Vorlage (Klone teilen die Geometrie). Passt etwas nicht (andere Skelette, Lagen), bleibt es bei einer Hülle je Teil.
const UMRISS_ANTEIL = 0.22, UMRISS_FEHLER = 0.005;
const UMRISS_GEO = new Map();
const SCHATTEN_MAT = new T.MeshBasicNodeMaterial({ colorWrite: false, depthWrite: false });
function umrissGeometrie(teile) {
  const key = teile.map(o => o.geometry.uuid).join();
  if (UMRISS_GEO.has(key)) return UMRISS_GEO.get(key);
  let geo = null;
  try {
    const a = teile[0];
    // „attached“: die Lage des Netzes selbst zählt nicht (three rechnet mit dem Kehrwert der eigenen Weltmatrix), nur Skelett und bindMatrix
    const gleich = o => o.skeleton === a.skeleton && o.bindMatrix.equals(a.bindMatrix) && o.bindMode === a.bindMode && (o.bindMode === 'attached' || (o.parent === a.parent && o.matrix.equals(a.matrix)));
    if (!MeshoptSimplifier.supported) throw new Error('ohne WebAssembly');
    const anders = teile.find(o => !gleich(o));
    if (anders) throw new Error('Teile passen nicht (' + anders.name + ': ' + (anders.skeleton !== a.skeleton ? 'Skelett' : !anders.bindMatrix.equals(a.bindMatrix) ? 'bindMatrix' : 'Lage') + ')');
    const P = [], N = [], SI = [], SW = [], I = [];
    let basis = 0;
    for (const o of teile) {
      const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      if (!pos || !nor || !si || !sw) throw new Error('Attribute fehlen');
      const n = pos.count, lage = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { lage[i * 3] = pos.getX(i); lage[i * 3 + 1] = pos.getY(i); lage[i * 3 + 2] = pos.getZ(i); }
      const roh = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i);
      const zu = MeshoptSimplifier.generatePositionRemap(lage, 3);
      const idx = roh.map(i => zu[i]);
      const ziel = Math.max(36, Math.floor(idx.length * UMRISS_ANTEIL / 3) * 3);
      const [ein] = MeshoptSimplifier.simplify(idx, lage, 3, ziel, UMRISS_FEHLER, ['Prune']);
      // nur benutzte Ecken übernehmen
      const neu = new Map();
      for (const i of ein) {
        let k = neu.get(i);
        if (k === undefined) {
          k = basis + neu.size; neu.set(i, k);
          P.push(lage[i * 3], lage[i * 3 + 1], lage[i * 3 + 2]);
          N.push(nor.getX(i), nor.getY(i), nor.getZ(i));
          SI.push(si.getX(i), si.getY(i), si.getZ(i), si.getW(i));
          SW.push(sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i));
        }
        I.push(k);
      }
      basis += neu.size;
    }
    geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4));
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4));
    geo.setIndex(basis > 65535 ? new T.Uint32BufferAttribute(I, 1) : new T.Uint16BufferAttribute(I, 1));
    geo.computeBoundingSphere();
  } catch (e) { console.warn('Umriss bleibt je Teil:', e?.message || e); geo = null; }
  UMRISS_GEO.set(key, geo);
  return geo;
}

const MEHR_LEBEN = 0.35;   // Gruppen auf den Inseln: so viel mehr halten sie je weiterem Spieler im Raum aus (zaeh)
// Welle n: 2 + n Kämpfer (höchstens 5), ab Welle 2 einer davon der Hauptmann. Im Raum je weiterer Spieler ein Kämpfer mehr
// (Raum bis vier: bis 8 Gegner); dafür sind immer 7 Kämpfer vorgebaut, bei allen gleich (Gäste zeigen sie nach Nummer)
const WELLEN = (n, spieler = 1) => {
  const k = Math.min(5, 2 + n) + Math.min(3, Math.max(0, spieler - 1));
  const liste = Array(k).fill('krieger');
  if (n >= 2) liste[0] = 'hauptmann';
  return liste;
};
const KLINGE = [0.35, 0.88], HAND = [-0.12, 0.22];
const UNTEN = new T.Vector3(0, -1, 0);

export class Gegner {
  constructor({ szene, welt, kamera, vorlage, effekte, platz, gruppen = [] }) {
    Object.assign(this, { szene, welt, kamera, vorlage, effekte, platz });
    this.liste = [];
    // feste Gruppen der Karte: lauern | kampf | besiegt (Glieder hängen hinten an der Liste, bei allen Spielern gleich)
    this.gruppen = gruppen.map((G, id) => ({ art: 'leib', radius: 14, wiederkehr: 0, ...G, id, zustand: 'lauern', t: 0, glieder: [] }));
    this.handles = new Map();
    this.phase = 'ruhe';      // ruhe | start | kampf | pause
    this.phaseT = 0;
    this.welle = 0;
    this.meldung = null;      // { text, unter } für die Anzeige, je Bild abgeholt
    this.beiTreffer = null;   // ({ schaden, richtung, wucht, schwer, von, ziel }) → Held getroffen (ziel: Mitspieler-Kennung, sonst null)
    this.beiTon = null;       // (g, name): Ton eines Gegners (das Netz gibt ihn an die Mitspieler weiter)
    this.dunkel = 0;          // 0 Tag … 1 Nacht: so stark ist der Umriss
    this.umrissFarbe = null;  // sonst die Farbe des eigenen Elements (heim.js: Blutrot)
    this.leisten = document.createElement('div');
    this.leisten.id = 'gegnerleisten';
    document.body.appendChild(this.leisten);
    this._v = V();
  }

  // Figuren vorab bauen (sieben Kämpfer, ein Hauptmann; WELLEN), versteckt; Schwert aus derselben Datei wie beim Helden
  async laden(loader) {
    try { await MeshoptSimplifier.ready; } catch (e) { /* Umriss je Teil */ }
    let schwert = null;
    // eigene Körper je Art (gleiches Skelett wie der Held, Clips geteilt); fehlt die Datei, nimmt die Art den Helden als Vorbild
    this.vorlagen = {};
    const arten = new Set(this.gruppen.flatMap(G => [G.art, ...G.plaetze.map(pl => pl.art || G.art)]));
    if (this.platz.radius > 0) arten.add('krieger').add('hauptmann');   // Wellen der Lichtung
    const waffe = (datei, was) => loader.loadAsync(MODELLE + datei).then(g => g.scene, e => { console.warn(was + ' fehlt', e); return null; });
    await Promise.all([waffe('schwert56.glb', 'Gegner-Schwert').then(o => { schwert = o; o?.traverse(q => { if (q.isMesh) q.material.color.setRGB(...ROSTIG); }); }),
      ...[...arten].map(a => ARTEN[a]?.eigen?.laden?.(this, loader)),
      [...arten].some(a => ARTEN[a]?.waffe === 'pistole') && waffe('pistole56.glb', 'Gegner-Pistole').then(o => { if (o) this.pistole = o; }),
      ...[...arten].map(async art => {
        const figur = ARTEN[art]?.figur;
        if (figur) {   // fertige Figur 5.6 (modelle/figuren56/): Netze auf einen Klon des Helden, Skelett und Clips bleiben
          const v = this.vorlage.klon();
          if (await figurAnziehen(loader, v, figur)) { v.figur56 = figur; this.vorlagen[art] = v; return; }
        }
        const datei = ARTEN[art]?.modell; if (!datei) return;
        try { const gl = await loader.loadAsync(GEGNER_MODELLE + datei); this.vorlagen[art] = new Held().aufbauen(gl.scene, this.vorlage.clips, this.vorlage.skala); }
        catch (e) { console.warn('Gegner-Körper fehlt:', datei, e); }
      })]);
    // Wellen gibt es nur auf Karten mit Kampfplatz (Lichtung); auf den Inseln ist sein Radius 0, dort spart das acht Figuren
    if (this.platz.radius > 0) for (const art of ['krieger', 'krieger', 'krieger', 'krieger', 'hauptmann', 'krieger', 'krieger', 'krieger']) this.liste.push(this.bauen(art, schwert));
    for (const G of this.gruppen) {
      for (const pl of G.plaetze) {
        const g = this.bauen(pl.art || G.art, schwert);
        g.gr = G; g.platz = { p: V(...pl.p), blick: pl.blick ?? 0, liegt: !!pl.liegt, wasser: !!pl.wasser, grab: !!pl.grab, ruf: !!pl.ruf, trank: !!pl.trank, deckung: (pl.deckung || []).map(q => V(...q)),
          wache: pl.wache ? { tempo: 1.1, halt: 1.6, sicht: 9, kegel: 0.75, hoeren: 5, ...pl.wache, weg: (pl.wache.weg || []).map(q => V(...q)) } : null };
        if (pl.laterne) this.laterneAn(g);
        if (G.wachsen || G.zaeh === false || G.titel || G.staerke || G.hast) {   // eigene Werte je Glied (wachsen ändert sie im Kampf; staerke: Faktoren der Region, regionen.js; hast: feldzug/heim_daten.js)
          g.w = { ...g.w }; if (G.hast) for (const n of ['lauf', 'hast']) if (g.w[n]) g.w[n] *= G.hast; if (G.staerke) { g.w.leben = Math.round(g.w.leben * G.staerke.leben); g.w.schaden *= G.staerke.schaden; } g.w0 = { schaden: g.w.schaden, lauf: g.w.lauf };
          if (G.zaeh === false) g.w.zaeh = 0;
          if (G.titel) { g.w.titel = G.titel; g.leiste.querySelector('span').textContent = G.titel; }
        }
        G.glieder.push(g); this.liste.push(g);   // außer Sicht zeichnen sie nicht (Hülle in bauen)
      }
      this.lauern(G);
    }
  }

  bauen(art, schwert) {
    let w = ARTEN[art];
    const vorbild = this.vorlagen?.[art] || this.vorlage, held = vorbild.klon(vorbild.figur56 ? {} : FARBEN[art]);
    if (vorbild.figur56) {   // Kleidung und Haut sind fertig gemalt: nur leicht verschiedene Töne, damit eine Gruppe nicht aus Zwillingen besteht
      const [stoff, haut] = TOENE[this.liste.length % TOENE.length];
      held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { if (/^Kleidung/.test(m.name)) m.color.setRGB(...stoff); else if (/^Haut/.test(m.name)) m.color.setScalar(haut); } });
      if (/^(knecht|soeldner)$/.test(vorbild.figur56)) gesichtGeben(held, art + '#' + this.liste.length, vorbild.figur56);   // offene Gesichter: jedem sein eigenes
      held.stufenMass = 0.8; held.tuchBis = 0;   // zu mehreren im Bild: Netzstufen früher wechseln, Stoff schwingt nur aus der Nähe
    }
    // fehlen die eigenen Clips der Art (z. B. leib_clips.glb noch nicht geladen), nimmt sie die Ersatz-Clips
    if (w.ersatz && !held.hat(w.angriffe[0].clip)) w = { ...w, ...w.ersatz };
    const garde = held.hat('Schwert_Garde');   // Stand mit Klinge in Bereitschaft; die Hiebe beginnen und enden darin
    held.gangSetzen(w.gang || { stand: garde ? 'Schwert_Garde' : 'Idle_Sword', gehen: 'Walk_Schwert', laufen: 'Run_Schwert' });
    const mitSchwert = w.waffe === undefined;
    if (mitSchwert && !garde) held.halte('Schwert_Hieb', { zeit: 0, lauf: 0 });
    held.huelle.scale.setScalar(w.groesse);
    if (schwert && mitSchwert) { held.waffeAn('schwert', schwert.clone(true), 'R'); held.waffeZeigen(['schwert']); }
    if (w.waffe === 'pistole' && this.pistole) { held.waffeAn('pistole', this.pistole.clone(true), 'Griff_Pistole'); held.waffeZeigen(['pistole']); }
    held.huelle.visible = false;
    this.szene.add(held.huelle);
    // Brand-Spuren (E1): tauscht die Materialien gegen eigene Kopien, darum vor dem Sammeln (und vor der Umriss-Hülle)
    const verkohlen = new Verkohlen(held.innen, { massstab: VERKOHLEN_MASS });
    // glimmende Augen (Leib): eigenes Leuchten, nicht im Treffer-Aufleuchten (das setzt emissive je Bild). Erst hier:
    // Verkohlen hat die Materialien gerade gegen Kopien getauscht, die alten zu merken ließe die Augen dunkel
    const augen = [];
    if (w.augen) held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^(auge|pupille)/i.test(m.name || '') && m.emissive) { m.color.set('#140406'); m.emissive.set(w.augen); m.emissiveIntensity = 1.6; augen.push(m); } });
    if (w.augen) held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^Haut/.test(m.name) && m.emissiveMap) { m.emissive.set(w.augen); m.emissiveIntensity = 1.6; augen.push(m); } else if (/^Blutglas/.test(m.name)) augen.push(m); });   // glühende Adern (Leuchtbild in der Haut) und Blut im Glas gehen mit den Augen
    const mats = [];
    held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.emissive && !augen.includes(m)) mats.push(m); });
    const umriss = umrissMaterial(), haut = [];
    held.innen.traverse(o => { if (o.isSkinnedMesh && !/eye/i.test(o.name)) haut.push(o); });   // Augen liegen im Kopf: kein eigener Umriss (9 Aufrufe je Gegner)
    const geoU = haut.length ? umrissGeometrie(haut) : null;
    for (const o of geoU ? [haut[0]] : haut) {
      const h = new T.SkinnedMesh(geoU || o.geometry, umriss);
      h.bind(o.skeleton, o.bindMatrix); h.bindMode = o.bindMode;
      h.castShadow = false; h.receiveShadow = false;
      o.add(h);
    }
    // Schatten aus demselben vereinfachten Netz (Messlauf 15.12.: fünf Gegner warfen 440 Tsd. Dreiecke in die Schattenkarte).
    // Es liegt nur auf der Schatten-Ebene; die Körperteile selbst werfen keinen Schatten mehr.
    if (geoU) {
      const s = new T.SkinnedMesh(geoU, SCHATTEN_MAT);
      s.bind(haut[0].skeleton, haut[0].bindMatrix); s.bindMode = haut[0].bindMode;
      s.castShadow = true; s.receiveShadow = false; s.layers.set(SCHATTEN_EBENE);
      haut[0].add(s);
      for (const o of haut) o.castShadow = false;
    }
    // Außer Sicht nicht zeichnen (auch die Welle hinter der Kamera; Messlauf 15.12.): Hülle der Ruhe-Haltung, groß genug für
    // Ausfallschritte und die Rückenlage mit dem Kopf 1,8 m hinter dem Platz. Die Umriss-Hülle hat dieselbe Geometrie.
    held.innen.traverse(o => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      o.boundingSphere = o.geometry.boundingSphere.clone(); o.boundingSphere.radius *= 2.4;
      o.frustumCulled = true;
    });
    const kapsel = new Kapsel(this.welt, V(0, -50, 0), { radius: 0.3 * w.groesse, hoehe: 1.8 * w.groesse, gruppen: GRUPPE_GEGNER });
    kapsel.collider.setEnabled(false);
    const leiste = document.createElement('div');
    leiste.className = 'gleiste' + (art === 'hauptmann' || w.magier || w.gross ? ' gross' : '');
    leiste.innerHTML = `<span>${w.titel}</span><b><i class="nach"></i><i class="wert"></i></b>`;
    this.leisten.appendChild(leiste);
    const g = {
      gruppe: this, art, w, held, kapsel, mats, leiste, umriss, verkohlen, augen, wach: 1,
      p: V(), rumpf: V(), kopf: V(), kopfAb: 1.48 * w.groesse, radius: 0.3 * w.groesse,
      aktiv: false, tot: true, leben: 0, anzeige: 0, nach: 0, zeigen: 0,
      blick: 0, v: V(), vy: 0, stoss: V(), tempo: 0, zustand: 'aus', t: 0, angriff: null, pause: 0, token: false,
      winkel: 0, kreis: 1, folge: 0, leuchten: 0, samen: Math.random(),
      schweif: this.effekte.schweif('#ff5a4a'),
    };
    this.handles.set(kapsel.collider.handle, { puppe: g, teil: 'rumpf' });
    w.eigen?.bauen(this, g);
    return g;
  }

  // ---------- Wellen ----------
  aufstellen(n, fuss) {
    const arten = WELLEN(n, this.spieler || 1);
    const m = this.platz.mitte, r = this.platz.radius;
    const von = Math.atan2(fuss.x - m.x, fuss.z - m.z) + Math.PI;     // gegenüber vom Helden
    const frei = { krieger: this.liste.filter(g => g.art === 'krieger'), hauptmann: this.liste.filter(g => g.art === 'hauptmann') };
    arten.forEach((art, i) => {
      const g = frei[art].shift(); if (!g) return;
      const a = von + (i - (arten.length - 1) / 2) * 0.42;
      const p = V(m.x + Math.sin(a) * r * 0.85, m.y, m.z + Math.cos(a) * r * 0.85);
      this.wecken(g, p, Math.atan2(fuss.x - p.x, fuss.z - p.z));
      g.winkel = a; g.kreis = i % 2 ? 1 : -1;
      g.pause = 0.6 + i * 0.5;
    });
  }
  wecken(g, p, blick, leise = false) {
    g.verkohlen?.zuruecksetzen();
    g.zaehWeg = false;
    g.fall?.zurueck(); g.fall = null; g.schrei = !!g.w.schrei; g.drohT = 2 + Math.random() * 6;
    g.aktiv = true; g.tot = false; g.leben = g.w.leben; g.anzeige = g.nach = 1; g.zeigen = g.art === 'hauptmann' ? 99 : 0;
    g.blick = blick; g.v.set(0, 0, 0); g.vy = 0; g.stoss.set(0, 0, 0); g.zustand = 'jagen'; g.rand = null; g.t = 0; g.angriff = null; g.token = false; g.betaeubt = 0; g.blind = 0; g.schwaechung = 0; g.nass = 0; g.hochV = 0; g.sink = 0; g.sinkZiel = 0;
    if (g.w.magier) { const M = g.w.magier; g.schild = M.schild.leben; g.schildT = 0; g.bann = null; g.bannT = 2.0; g.rufT = M.ruf.erst; g.stossT = 0; g.mfx = null; }
    g.kapsel.collider.setEnabled(true);
    g.kapsel.setzen(p); g.kapsel.bodenfang(true);
    g.p.copy(p); (g.pAlt || (g.pAlt = V())).copy(p); g.langsam = 0; g.wurzel = null;
    g.held.neuStellen(); g.w.eigen?.wecken(this, g);
    g.held.huelle.visible = true;
    g.held.huelle.position.copy(p); g.held.huelle.rotation.y = blick;
    // Auftauchen: kurzer dunkler Rauch und ein Glimmen am Boden (Gruppen der Karte stehen schon da: leise)
    if (leise) return;
    this.effekte.rauch(p.clone().setY(p.y + 0.4), { n: 8, farbe: '#2b2a28', groesse: 0.9, dauer: 1.2, tempo: 1.4 });
    this.effekte.ring(p.clone().setY(p.y + 0.03), '#9e1c26', 1.4, 0.5);
  }
  // ---------- Feste Gruppen ----------
  // an die Plätze stellen, volles Leben, lauern (stehen, schwanken, schlurfen ein paar Schritte um den Platz)
  lauern(G) {
    G.zustand = 'lauern'; G.t = 0; G.nachT = 0; G.stufe = 0;
    for (const g of G.glieder) {
      this.wecken(g, g.platz.p.clone(), g.platz.blick, true);
      if (g.w0) Object.assign(g.w, g.w0);
      g.zustand = 'lauern'; g.t = Math.random() * 3; g.wander = null; g.zeigen = 0;
      // liegt wie ein Toter (erstes Bild von Leib_Aufstehen: auf dem Rücken, Kopf 1,8 m hinter dem Platz) und steht erst beim Wecken auf
      g.liegt = !!g.platz.liegt && g.held.hat(g.w.auf || 'Leib_Aufstehen');
      g.held.halte(g.liegt ? g.w.auf || 'Leib_Aufstehen' : null, { zeit: 0, voll: true, ein: 0.01 });
      g.wach = g.liegt ? 0 : 0.3;
      g.pose = null; g.deckungI = 0; g.schuesse = 0; g.sperre = null;
      g.wegI = 0; g.halt = 0; g.verdacht = 0;
    }
  }
  // Gruppe greift an (Held zu nah oder ein Glied getroffen): nacheinander, nicht alle im selben Augenblick
  gruppeWecken(G) {
    if (G.zustand !== 'lauern') return;
    G.zustand = 'kampf'; G.t = 0;
    if (G.glieder.some(g => g.w.magier && !g.tot)) this.meldung = { text: 'Der Zirkelmagister', unter: 'Erst den Schild brechen' };
    const neu = G.glieder.find(g => g.w.hinweis && !g.tot && !(this._gezeigt ||= new Set()).has(g.art)); if (neu) { this._gezeigt.add(neu.art); this.meldung = neu.w.hinweis; }   // Art mit eigener Schwachstelle: einmal je Besuch
    if (G.welle) this.meldung = { text: G.welle.text, unter: G.welle.unter || '' };
    G.glieder.forEach((g, i) => {
      if (g.tot || g.platz?.ruf) return;   // verscharrte Leiber (ruf) holt erst der Magier aus der Erde
      if (g.liegt) { g.zustand = 'aufstehen'; g.t = 0.2 + i * 0.45; g.auf = false; }
      else if (g.zustand === 'lauern') { g.zustand = 'taumeln'; g.t = 0.15 + i * 0.35; }
      g.pause = 0.8 + i * 0.6;
    });
  }
  // Vorstadt: der Besessene wird je Stufe stärker und zerfällt nach zerfall s (nur der Gastgeber rechnet; Gäste sehen Stand und Tod)
  wachsenBild(G, dt) {
    const lebend = G.glieder.filter(g => g.aktiv && !g.tot), W = G.wachsen;
    if (W) {
      const st = Math.min(W.max ?? 6, Math.floor(G.t / W.je));
      if (st > (G.stufe || 0)) {
        G.stufe = st;
        for (const g of lebend) {
          if (g.w0) { g.w.schaden = g.w0.schaden * (1 + W.schaden * st); g.w.lauf = g.w0.lauf * (1 + W.tempo * st); }
          if (g.verkohlen) g.verkohlen.kohle.value = Math.max(g.verkohlen.kohle.value, 0.09 * st);
          this.effekte.ring(g.p.clone().setY(g.p.y + 0.03), '#9e1c26', 1.2 + 0.1 * st, 0.45);
        }
        if (st === 1 && !W.still) this.meldung = { text: 'Er wird stärker', unter: 'Der Dämon treibt den Körper über seine Grenzen' };
      }
    }
    if (!G.zerfall || !lebend.length) return;
    const rest = G.zerfall - G.t;
    if (rest < 12) for (const g of lebend) if ((g.rauchT = (g.rauchT ?? 0) - dt) <= 0) {   // kurz vor dem Ende raucht er
      g.rauchT = 0.4 + Math.max(0, rest) * 0.08;
      this.effekte.rauch(g.p.clone().setY(g.p.y + 1.1), { n: 3, farbe: '#3a3532', groesse: 0.6, dauer: 1.2, tempo: 0.9 });
    }
    if (rest > 0) return;
    for (const g of lebend) {
      this.effekte.rauch(g.p.clone().setY(g.p.y + 0.8), { n: 14, farbe: '#4a4540', groesse: 1.2, dauer: 2.2, tempo: 1.0 });
      if (g.verkohlen) g.verkohlen.kohle.value = 0.85;
      g.rauchT = 0;
      this.sterben(g, V(0, 0, 1));
    }
    this.meldung = { text: 'Der Körper zerfällt', unter: 'Er hat es nicht ausgehalten' };
  }
  // Tempo je Held (aus den Fußpunkten, geglättet; Sprünge nach einem Übergang zählen nicht)
  heldTempo(dt, H) {
    const T0 = this._tempo || (this._tempo = new Map());
    for (const h of H) {
      const a = T0.get(h.id);
      if (!a) { T0.set(h.id, { x: h.fuss.x, z: h.fuss.z, v: 0, t: 0 }); continue; }
      // Mitspieler rücken nur mit jedem Netz-Stand weiter (fussNeu, ~10–20 Hz): Weg seit der letzten Änderung durch die Zeit seither,
      // sonst wechseln Bilder ohne Weg und Sprünge über 15 m/s, und ein rennender Gast gilt als gehend
      a.t += dt;
      const s = Math.hypot(h.fuss.x - a.x, h.fuss.z - a.z);
      if (s < 1e-4 && a.t < 0.4) continue;
      const v = a.t > 0 ? s / a.t : a.v;
      if (v < 15) a.v += (v - a.v) * Math.min(1, a.t * 6);
      a.x = h.fuss.x; a.z = h.fuss.z; a.t = 0;
    }
    return h => T0.get(h.id)?.v || 0;
  }
  // Wache einer lauernden Gruppe: sieht sie einen Helden (Kegel, frei) oder hört ihn rennen, wächst der Verdacht; bei 1 weckt sie die Gruppe
  wacheSieht(g, dt, H, tempo) {
    const W = g.platz.wache;
    let best = 0, wo = null;
    for (const h of H) {
      if (h.tot || Math.abs(h.fuss.y - g.p.y) > 2.5) continue;
      const dx = h.fuss.x - g.p.x, dz = h.fuss.z - g.p.z, d = Math.hypot(dx, dz);
      if (d > Math.max(W.sicht, W.hoeren)) continue;
      const imKegel = d < W.sicht && Math.abs(wd(Math.atan2(dx, dz), g.blick)) < W.kegel;
      const hoert = d < W.hoeren && tempo(h) > 3.2;
      if (!imKegel && !hoert && d > 1.4) continue;
      if (imKegel && !hoert && d > 1.4) {
        // frei? Strahl vom Auge zur Brust (Säulen, Wände und Tumben verdecken)
        const a = V(g.p.x, g.p.y + 1.6, g.p.z), b = V(h.fuss.x, h.fuss.y + 1.2, h.fuss.z), r = b.clone().sub(a), l = r.length();
        if (freieStrecke(this.welt, a, r.divideScalar(l), l, g.kapsel.collider) < l - 0.7) continue;
      }
      const rate = hoert || d < 1.4 ? 9 : d < 4 ? 2.2 : 0.9;   // nah ~0,5 s, fern ~1,1 s bis entdeckt
      if (rate > best) { best = rate; wo = h.fuss; }
    }
    g.verdacht = Math.max(0, (g.verdacht || 0) + (best ? best * dt : -0.35 * dt));
    if (wo) (g.verdachtP || (g.verdachtP = V())).copy(wo);
    return g.verdacht >= 1;
  }
  gruppenBild(dt, H) {
    const tempo = this.heldTempo(dt, H);
    for (const G of this.gruppen) {
      G.t += dt;
      const lebendG = G.glieder.filter(g => g.aktiv && !g.tot);
      const ruht = g => g.platz?.ruf && g.zustand === 'lauern';   // verscharrt und nie gerufen: zählt nicht zum Kampf
      // leise: wer geht, kommt näher heran
      const weite = h => G.leise && tempo(h) < 3.0 ? G.radius * G.leise : G.radius;
      const nah = r => H.some(h => !h.tot && lebendG.some(g => Math.hypot(h.fuss.x - g.p.x, h.fuss.z - g.p.z) < (r === G.radius ? weite(h) : r) && Math.abs(h.fuss.y - g.p.y) < 4));
      if (G.hinweis && !G.hinweisDa && G.zustand === 'lauern' && H.some(h => !h.tot && lebendG.some(g => Math.hypot(h.fuss.x - g.p.x, h.fuss.z - g.p.z) < G.hinweis.r && Math.abs(h.fuss.y - g.p.y) < 4))) {
        G.hinweisDa = true; this.meldung = { text: G.hinweis.text, unter: globalThis.HANDY?.an ? (G.hinweis.unter || '').replace('X: gehen.', 'Daumen nah der Mitte: gehen.') : G.hinweis.unter || '' };
      }
      if (G.zustand === 'lauern' && dt > 0) for (const g of lebendG) if (g.platz?.wache && this.wacheSieht(g, dt, H, tempo)) {
        this.meldung = { text: 'Entdeckt', unter: '' }; g.verdacht = 0; this.gruppeWecken(G); break;
      }
      const mitte = G.glieder[0]?.platz.p;
      const fern = (r) => !mitte || H.every(h => h.tot || Math.hypot(h.fuss.x - mitte.x, h.fuss.z - mitte.z) > r);
      const am = G.ausloeser && H.some(h => !h.tot && Math.hypot(h.fuss.x - G.ausloeser.p[0], h.fuss.z - G.ausloeser.p[2]) < G.ausloeser.r && Math.abs(h.fuss.y - G.ausloeser.p[1]) < 6);
      if (G.zustand === 'lauern' && G.sperre?.()) continue;   // wartet auf den großen Gegner (riese.js)
      if (G.zustand === 'lauern' && G.nach != null) {
        // Welle: wartet auf die vorige Gruppe, kommt nach pause s von selbst; der eigene Auslöser weckt sie immer
        if (am) this.gruppeWecken(G);
        else if (this.gruppen[G.nach]?.zustand === 'besiegt') { if ((G.nachT = (G.nachT || 0) + dt) > (G.pause ?? 2) && nah(G.radius)) this.gruppeWecken(G); }
        else G.nachT = 0;
      } else if (G.zustand === 'lauern') { if (am || nah(G.radius)) this.gruppeWecken(G); }
      else if (G.zustand === 'kampf') {
        if (!lebendG.some(g => !ruht(g))) { G.zustand = 'besiegt'; G.t = 0; }
        else if (fern(G.radius + 35)) { if ((G.fernT = (G.fernT || 0) + dt) > 4) { G.fernT = 0; this.lauern(G); } }   // alle weg: zurück an die Plätze
        else G.fernT = 0;
        if (G.zustand === 'kampf' && (G.wachsen || G.zerfall)) this.wachsenBild(G, dt);
      } else if (G.zustand === 'besiegt' && G.wiederkehr > 0) {
        if (fern(G.radius + 30)) { if ((G.fernT = (G.fernT || 0) + dt) > G.wiederkehr && G.glieder.every(g => !g.aktiv || ruht(g))) { G.fernT = 0; this.lauern(G); } }
        else G.fernT = 0;
      }
    }
  }
  schlafen(g) {
    g.aktiv = false; g.tot = true; g.zustand = 'aus'; g.token = false;
    g.kapsel.collider.setEnabled(false);
    g.kapsel.setzen(V(0, -50, 0));
    g.held.huelle.visible = false;
    g.held.huelle.position.y = -50;
    if (g.laterne) g.laterne.licht.intensity = 0;
    g.fall?.zurueck(); g.fall = null; g.w.eigen?.schlafen(this, g);
    g.schweif.an = false;
    g.leiste.classList.remove('an');
  }
  // Shader der Gegner beim Laden bauen (Messlauf 15.12.: sonst stockte das erste Auftauchen einer Art um 0,2 s): je Art eine Figur
  // aus dem Vorrat kurz sichtbar unter dem Boden, solange start.js vorab zeichnet
  vorwaermen(p) {
    this.kruege?.vorwaermen(p);
    const arten = new Set(); this._warm = [];
    for (const g of this.liste) if (!g.aktiv && !g.held.huelle.visible && !arten.has(g.art)) {
      arten.add(g.art); g.held.huelle.visible = true; g.held.huelle.position.copy(p); this._warm.push(g);
      g.held.innen.traverse(o => { if (o.isMesh) o.frustumCulled = false; });   // unter dem Boden außer Sicht: trotzdem bauen
    }
  }
  vorwaermenEnde() {
    this.kruege?.vorwaermenEnde();
    for (const g of this._warm || []) { if (!g.aktiv) g.held.huelle.visible = false; g.held.innen.traverse(o => { if (o.isMesh) o.frustumCulled = true; }); }
    this._warm = null;
  }
  allesZurueck() { for (const g of this.liste) if (!g.gr) this.schlafen(g); this.phase = 'ruhe'; this.welle = 0; }

  // ---------- Treffer am Gegner (von den Waffen über Ziele) ----------
  zug(g, v) { if (!g.tot && g.aktiv) g.zug = (g.zug || V()).add(v); }
  stoss(g, r, wucht) { if (!g.tot) g.stoss.addScaledVector(V(r.x, 0, r.z), wucht * (g.w.standhaft ? 1.6 : 3.4)); }
  // Schwarzwasser: Schub um etwa m Meter in r (klingt wie der Rückstoß ab: Weg = Tempo / 7; der Hauptmann knapp halb so weit)
  schub(g, r, m) { const l = Math.hypot(r.x, r.z); if (!g.tot && l > 1e-4 && m > 0) g.stoss.addScaledVector(V(r.x / l, 0, r.z / l), m * 7 * (g.w.standhaft ? 0.47 : 1)); }
  // festhalten (Sog): steht s lang still (bricht einen Angriff ab), läuft nicht gegen den Zug an
  halten(g, s) { if (g.tot || g.zustand === 'betaeubt' || g.w.eigen?.unbeirrt?.(g)) return; this.abbrechen(g); if (g.zustand !== 'taumeln') g.t = 0; g.zustand = 'taumeln'; g.t = Math.max(g.t, s); }
  // hochwerfen: Scheitel etwa m Meter über dem Boden (Schwerkraft 22 m/s²)
  hoch(g, m) { if (!g.tot && m > 0) g.hochV = Math.sqrt(2 * 22 * m); }
  // durchnässt: dauer s lang läuft alles am Gegner mit faktor (wie der Fluch, beides zusammen multipliziert); dauer 0 hebt auf
  nass(g, dauer, faktor = 0.7) { if (!g.tot || dauer <= 0) { g.nass = dauer; g.nassF = faktor; } }
  // Grabeserde (Grabeinsturz): sinkt in dauer s um tief m ein (Bild und Trefferpunkte; die Kapsel bleibt stehen), versenken(g, 0) holt ihn heraus
  versenken(g, tief, dauer = 0.3) { if (g.tot && tief > 0) return; g.sinkZiel = tief; g.sinkTempo = Math.max(0.05, Math.abs(tief - (g.sink || 0))) / Math.max(0.03, dauer); }
  // Woher der Schlag kommt (richtung = vom Angreifer zum Ziel), in vier Sektoren zu je 90° um den Blick des Gegners
  seite(g, r) {
    const fx = Math.sin(g.blick), fz = Math.cos(g.blick), sx = -r.x, sz = -r.z, l = Math.hypot(sx, sz) || 1;
    const vorn = (fx * sx + fz * sz) / l, rechts = (-fz * sx + fx * sz) / l;   // Figur schaut nach +z, ihre rechte Seite ist −x
    return vorn > 0.707 ? 'Vorn' : vorn < -0.707 ? 'Hinten' : rechts > 0 ? 'Rechts' : 'Links';
  }
  // Clip je Richtung (treffer_varianten.glb), sonst der alte ohne Richtung. Die Wurzel-Spur schiebt die Figur mit.
  reaktionClip(g, art, seite, o) {
    const eigener = art + '_' + seite + '_' + g.w.figur, name = g.held.hat(eigener) ? eigener : g.held.hat(art + '_' + seite) ? art + '_' + seite : art;   // eigene Fassung der Figur zuerst
    const dauer = g.held.spiele(name, o) || 0;
    g.wurzel = g.held.clips.get(name)?.userData?.wurzel ? { clip: name, alt: null } : null;
    return name === art ? 0 : dauer;
  }
  // reaktion (Klassen-Kits): leicht = zuckt und hält Stand, schwer = taumelt, um = wirft um, keine; sonst nach Wucht
  schaden(g, n, info = {}) {
    const { richtung = V(0, 0, 1), wucht = 0.5, reaktion = null, leuchten = 1, liegen = null } = info;
    if (g.tot) return null;
    const hinterhalt = g.gr?.hinterhalt && g.gr.zustand === 'lauern' ? g.gr.hinterhalt : 0;
    if (g.gr) this.gruppeWecken(g.gr);
    if (hinterhalt) { n *= hinterhalt; this.meldung = { text: 'Hinterhalt', unter: 'Der erste Treffer aus dem Dunkel zählt ' + hinterhalt.toString().replace('.', ',') + '-fach' }; }
    if (g.w.magier && g.schild > 0) return this.schildTreffer(g, n, richtung);   // Magier: erst der Schild
    if (g.gr || g.w.eigen) n *= this.schadenFaktor(g, info);   // gestärkte Glieder (staerken) nehmen weniger
    if (g.platz?.ruf && g.zustand === 'lauern' && g.liegt) { g.zustand = 'aufstehen'; g.t = 0.1; g.auf = false; }   // verscharrt und getroffen: steht auf
    const echt = Math.min(n, Math.max(0, g.leben));   // Erfahrung nur für Schaden, den das Leben wirklich trägt
    g.leben -= n;
    g.zeigen = Math.max(g.zeigen, 3.5);
    g.leuchten = Math.max(g.leuchten, leuchten);
    if (reaktion !== 'keine') g.held.zucken(richtung, Math.min(1.2, 0.45 + wucht * 0.6));   // Stoß im Rumpf, auch wenn er standhält oder gerade zuschlägt
    if (g.liegt && g.zustand !== 'aufstehen') { g.held.halte(null); g.liegt = false; }
    else if (this.phase === 'ruhe' && !g.gr) this.phase = 'kampf';   // nur Wellen-Gegner starten den Testkampf (sonst „Kampf abgebrochen“ auf den Inseln)
    if (g.leben <= 0 && g.w.zaeh && !g.zaehWeg) return this.wiederAuf(g, richtung, echt);
    // Art, die nach dem tödlichen Treffer noch etwas tut (Siecher: bläht sich auf und platzt): Sieg zählt sofort, sterben() ruft sie selbst
    if (g.leben <= 0 && g.w.eigen?.letzter) return g.w.eigen.letzter(this, g, info) ? { xp: echt + g.w.xp, besiegt: true } : { xp: 0 };
    const bricht = g.leben > 0 && g.w.eigen?.treffer(this, g, n, info), kniet = g.w.eigen && g.zustand === 'taumeln' && g.t > 1;
    if (g.leben <= 0 || bricht) { this.sterben(g, richtung); return { xp: echt + g.w.xp, besiegt: true }; }
    if (kniet || g.w.eigen?.unbeirrt?.(g)) return { xp: echt };   // geht gerade in die Knie: kein zweites Taumeln
    const fest = g.w.standhaft && n < (g.w.haelt ?? 45), seite = this.seite(g, richtung);
    const schwer = reaktion ? reaktion === 'schwer' || reaktion === 'um' : wucht >= 0.85 || n >= 30;
    if (g.zustand === 'betaeubt' || reaktion === 'keine') { /* betäubt: zuckt weiter, kein Taumeln */ }
    else if (reaktion === 'um' && !fest && g.w.kippt !== false && g.held.hat('Treffer_Umgeworfen')) {
      this.abbrechen(g);
      g.held.spiele('Treffer_Umgeworfen', { voll: true, ein: 0.04, aus: 0.3, tempo: 1.15 }); g.wurzel = null;
      g.zustand = 'taumeln'; g.t = liegen ?? 1.5;
    } else if (schwer && !fest) {
      this.abbrechen(g);
      const d = this.reaktionClip(g, 'Treffer_Schwer', seite, { voll: true, ein: 0.05, aus: 0.25, tempo: 1.35 });
      g.zustand = 'taumeln'; g.t = d ? Math.min(1.1, Math.max(0.8, d * 0.8)) : 0.8;   // mit Richtung: Taumelschritte ausspielen
    } else if (!g.w.standhaft && !(g.zustand === 'angriff' && g.angriff.t > g.angriff.kontakt - (g.w.fest ?? 0.22)) && !g.w.eigen?.steht?.(g) && !this.wehrtSich(g)) {
      this.abbrechen(g);
      this.reaktionClip(g, 'Treffer_Leicht', seite, { voll: true, ein: 0.04, aus: 0.18, tempo: 1.2 });
      g.zustand = 'taumeln'; g.t = 0.38;
    }
    return { xp: echt };
  }
  // wehr (je Art): so viele leichte Treffer in Folge (Abstand unter 1,6 s) lassen ihn zucken, danach hält er WEHR_DAUER s lang leichten
  // Treffern stand und schlägt zurück. Schwere Treffer (dritter Hieb, Rundschlag, Umwerfen) stoßen ihn weiter aus dem Tritt.
  wehrtSich(g) {
    if (!g.w.wehr) return false;
    const u = this.uhr || 0;
    if (u < (g.wehrBis ?? -9)) return true;
    g.wehrN = u - (g.wehrT ?? -9) < 1.6 ? (g.wehrN || 0) + 1 : 1; g.wehrT = u;
    if (g.wehrN <= g.w.wehr) return false;
    g.wehrN = 0; g.wehrBis = u + WEHR_DAUER; g.pause = 0;
    return true;
  }
  // Gruppe mit staerken: nächstes lebendes, waches Glied der Art „von“ in Reichweite (der Stärker), sonst null
  staerker(g) {
    const S = g.gr?.staerken;
    if (!S || g.art === S.von || g.tot || !g.aktiv) return null;
    let best = null, bd = S.weite ?? 22;
    for (const a of g.gr.glieder) {
      if (a.art !== S.von || a.tot || !a.aktiv || a.zustand === 'lauern') continue;
      const d = Math.hypot(a.p.x - g.p.x, a.p.z - g.p.z);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }
  // Zu mehreren halten die Gruppen der Inseln mehr aus: je weiterer Spieler MEHR_LEBEN, gerechnet als weniger Schaden (große Gegner: mehrSpieler)
  get zaeh() { return 1 / (1 + MEHR_LEBEN * Math.max(0, (this.spieler || 1) - 1)); }
  schadenFaktor(g, info) { return g.schild > 0 ? 0 : (g.gr ? this.zaeh : 1) * (this.staerker(g) ? g.gr.staerken.schaden ?? 0.5 : 1) * (g.schutz ?? 1) * (g.w.eigen?.faktor(this, g, info) ?? 1); }   // schutz: setzt der große Gegner der Insel (schluchten.js). Schild: nichts (Vorhersage der Gäste)
  // Fluch: halb so schnell (Laufen, Angriffe und Bewegung), dauer s
  langsam(g, dauer, faktor = 0.5) { if (!g.tot) { g.langsam = Math.max(g.langsam || 0, dauer); g.langsamF = faktor; } }
  // Schritt aus der Wurzel-Spur des laufenden Reaktions-Clips (Clip: +z vorn, +x links), in Weltmetern für dieses Bild
  wurzelSchritt(g) {
    const W = g.wurzel; if (!W) return null;
    const ct = g.held.clipZeit(W.clip), w = g.held.clips.get(W.clip)?.userData?.wurzel;
    if (ct == null || !w?.length) { g.wurzel = null; return null; }
    const f = Math.max(0, Math.min(w.length - 1, ct * 30)), i = Math.floor(f), j = Math.min(w.length - 1, i + 1), u = f - i;
    const x = w[i][0] + (w[j][0] - w[i][0]) * u, z = w[i][2] + (w[j][2] - w[i][2]) * u;
    const alt = W.alt || [x, z]; W.alt = [x, z];
    const dx = x - alt[0], dz = z - alt[1], c = Math.cos(g.blick), s = Math.sin(g.blick);
    return { x: dx * c + dz * s, z: -dx * s + dz * c };
  }
  // Betäubung (Dunkle Blitze): steht und zuckt, greift nicht an; der Hauptmann nur halb so lang (Element-Blatt boss)
  betaeuben(g, s, boss = 0.5) {
    if (g.tot || s <= 0 || g.w.eigen?.unbeirrt?.(g)) return;
    if (g.w.standhaft) s *= boss;
    this.abbrechen(g);
    g.betaeubt = Math.max(g.betaeubt || 0, s); g.zustand = 'betaeubt'; g.zuck = 0;
  }
  abbrechen(g) {
    if (g.zustand === 'angriff') { g.held.einmalStop(); g.angriff = null; g.schweif.an = false; }
    if (g.token) { g.token = false; g.pause = 0.8 + Math.random(); }
  }
  // Höllengefäß: der erste tödliche Treffer wirft ihn nieder, er steht mit zaeh × Leben wieder auf (Rauch, Glut am Boden)
  wiederAuf(g, r, echt) {
    g.zaehWeg = true; g.leben = g.w.leben * g.w.zaeh; g.anzeige = Math.max(g.anzeige, 0); g.zeigen = Math.max(g.zeigen, 4);
    this.abbrechen(g);
    if (g.held.hat('Treffer_Umgeworfen')) { g.held.spiele('Treffer_Umgeworfen', { voll: true, ein: 0.04, aus: 0.3, tempo: 0.9 }); g.wurzel = null; }
    g.zustand = 'taumeln'; g.t = 2.2; g.token = false; g.pause = Math.max(g.pause, 2.6); g.schrei = true;
    this.effekte.rauch(g.p.clone().setY(g.p.y + 0.5), { n: 10, farbe: '#2b1416', groesse: 1.1, dauer: 1.6, tempo: 1.2 });
    this.effekte.ring(g.p.clone().setY(g.p.y + 0.03), '#9e1c26', 1.8, 0.7);
    for (const m of g.augen) m.emissiveIntensity = 3.2;
    this.meldung = { text: 'Es steht wieder auf', unter: 'Der Dämon zwingt den Körper weiter' };
    return { xp: echt };
  }
  sterben(g, r) {
    this.abbrechen(g); g.w.eigen?.sterben(this, g, r);
    g.tot = true; g.zustand = 'tot'; g.t = 0; g.leben = 0; g.langsam = 0; g.nass = 0;
    g.kapsel.collider.setEnabled(false);
    // von vorn getroffen: nach hinten fallen, von hinten: nach vorn
    // Tod je Richtung (treffer_varianten.glb): von vorn auf den Rücken, von hinten aufs Gesicht, von rechts nach links
    const seite = this.seite(g, r), TOD = { Vorn: 'Tod_Rueckwaerts', Hinten: 'Tod_Vorwaerts', Rechts: 'Tod_Links', Links: 'Tod_Rechts' };
    const vorn = Math.sin(g.blick) * r.x + Math.cos(g.blick) * r.z > 0.2;
    const eigener = TOD[seite] + '_' + g.w.figur;   // eigene Fassung der Figur (Krugwerfer: die Arme weichen den Krügen aus)
    const clip = g.held.hat(eigener) ? eigener : g.held.hat(TOD[seite]) ? TOD[seite] : vorn && g.held.hat('Tod_vorn') ? 'Tod_vorn' : 'Tod';
    g.held.spiele(clip, { voll: true, halten: true, ein: 0.06 });
    g.wurzel = g.held.clips.get(clip)?.userData?.wurzel ? { clip, alt: null } : null;
    toene.spiele('koerper_faellt', { p: g.p, nach: { Tod_Links: 0.8, Tod_Rechts: 1.1, Tod_Rueckwaerts: 0.85, Tod_Vorwaerts: 1.2 }[clip === eigener ? TOD[seite] : clip] ?? 0.8 });   // wenn die Hüfte am Boden ist
    const wn = g.held.waffen.schwert ? 'schwert' : g.held.waffen.pistole ? 'pistole' : null;
    g.fall?.zurueck(); g.fall = wn ? new FallWaffe(this.szene, g.held.waffen[wn], this.welt, ENDEN[wn], { fuss: g.p.y, nach: 0.16 + Math.random() * 0.12 }) : null;
    g.zeigen = 0.6;
  }

  // ---------- Bild für Bild: vor dem Physikschritt bewegen ----------
  // ctx: { fuss, heldTot, helden, blick, angriff }. helden (Raum bis vier, vom Netz beim Gastgeber): [{ id, fuss, tot, blick?, angriff? }],
  // sonst nur der eigene Held. blick (Drehung des Helden) und angriff (laufender Hieb aus waffen.js) lesen die Gegner mit.
  // Jeder Gegner wählt den nächsten lebenden Helden; das Angriffsrecht (höchstens ein bis zwei zugleich) gilt je Held.
  bewegen(dt, { fuss, heldTot, helden = null, blick = null, angriff = null }) {
    const m = this.platz.mitte;
    const H = helden || [{ id: null, fuss, tot: heldTot, blick, angriff }];
    this.uhr = (this.uhr || 0) + dt;
    this.heldLauf(dt, H);
    this.spurBild(H);
    this.spieler = H.length;
    const ab = h => Math.hypot(h.fuss.x - m.x, h.fuss.z - m.z);
    const lebendH = H.filter(h => !h.tot);
    const drin = lebendH.find(h => ab(h) < this.platz.radius && Math.abs(h.fuss.y - m.y) < 3) || null;
    this.phaseT += dt;
    this.gruppenBild(dt, H);
    this._helden = H;
    this.magierBild(dt, H);
    // staerken: gebundene Glieder heilen (rechnet nur der Gastgeber, Gäste bekommen das Leben mit dem Stand)
    for (const G of this.gruppen) {
      if (!G.staerken?.heilen || G.zustand !== 'kampf') continue;
      for (const g of G.glieder) if (g.leben < g.w.leben && this.staerker(g)) g.leben = Math.min(g.w.leben, g.leben + G.staerken.heilen * dt);
    }
    const alle = this.liste.filter(g => g.aktiv && !g.tot), lebend = alle.filter(g => !g.gr);   // lebend: nur die Welle
    if (this.phase === 'ruhe' && drin) { this.phase = 'start'; this.phaseT = 0; this.welle++; this.meldung = { text: 'Welle ' + this.welle, unter: WELLEN(this.welle, this.spieler).length + ' Gegner' }; }
    else if (this.phase === 'start' && this.phaseT > 1.4) { this.aufstellen(this.welle, (drin || lebendH[0] || H[0]).fuss); this.phase = 'kampf'; this.phaseT = 0; }
    else if (this.phase === 'kampf' && !lebend.length && this.phaseT > 1) { this.phase = 'pause'; this.phaseT = 0; this.meldung = { text: 'Welle ' + this.welle + ' geschafft', unter: 'Die nächste kommt gleich' }; }
    else if (this.phase === 'pause' && this.phaseT > 5 && drin) { this.phase = 'start'; this.phaseT = 0; this.welle++; this.meldung = { text: 'Welle ' + this.welle, unter: WELLEN(this.welle, this.spieler).length + ' Gegner' + (this.welle === 2 ? ', mit Hauptmann' : '') }; }
    // Alle weit weg gelaufen: Kampf vorbei, alles zurück
    if (this.phase !== 'ruhe' && H.every(h => ab(h) > this.platz.radius + 18)) { this.allesZurueck(); this.meldung = { text: 'Kampf abgebrochen', unter: '' }; }

    // Ziel je Gegner, dann Angriffsrecht je Held: höchstens ein bis zwei zugleich, wer am nächsten ist und schon gewartet hat
    const zahl = new Map(lebendH.map(h => [h.id, 0]));     // wie viele Gegner schon auf jeden Helden gehen
    for (const g of alle) if (zahl.has(g.zielId)) zahl.set(g.zielId, zahl.get(g.zielId) + 1);
    for (const g of alle) this.zielWahl(g, lebendH, zahl);
    // Wie viele zugleich angreifen dürfen, wächst mit der Zahl der Nahkämpfer am Helden (ab sechs drei); wer vor dem Helden steht
    // (in seinem Blick), kommt eher dran als einer im Rücken: Angriffe bleiben lesbar
    for (const h of lebendH) {
      const nahK = alle.filter(g => g.zielId === h.id && !g.w.fern && !g.w.magier);
      const maxTok = nahK.length >= 6 ? 3 : this.welle >= 2 || nahK.length >= 3 || this.gruppen.some(G => G.zustand === 'kampf') ? 2 : 1;
      if (nahK.filter(g => g.token).length >= maxTok) continue;
      const hinten = g => h.blick != null && Math.abs(wd(Math.atan2(g.p.x - h.fuss.x, g.p.z - h.fuss.z), h.blick)) > 2.0 ? 1.5 : 0;
      const kand = nahK.filter(g => !g.token && g.zustand === 'jagen' && g.pause <= 0 && !(g.blind > 0))
        .map(g => ({ g, d: Math.hypot(h.fuss.x - g.p.x, h.fuss.z - g.p.z) })).filter(x => x.d < 9).map(x => ({ ...x, w: x.d + hinten(x.g) })).sort((a, b) => a.w - b.w);
      if (kand.length) kand[0].g.token = true;
    }
    this.ringVerteilen(lebendH, alle);
    this.weichenPruefen(lebendH, alle);

    for (const g of this.liste) {
      if (!g.aktiv) continue;
      g.pause = Math.max(0, g.pause - dt * (g.gr?.hast || 1));
      if (g.tot) { this.totBild(g, dt); continue; }
      const h = lebendH.find(x => x.id === g.zielId);
      this.denken(g, dt, (h || H[0]).fuss, !h, alle);
    }
  }

  // Tempo der Helden (m/s, geglättet) für den Vorhalt der Schützen
  heldLauf(dt, H) {
    const M = this._hv || (this._hv = new Map());
    for (const h of H) {
      let e = M.get(h.id); if (!e) M.set(h.id, e = { p: h.fuss.clone(), v: V() });
      if (dt > 0) {
        const vx = (h.fuss.x - e.p.x) / dt, vz = (h.fuss.z - e.p.z) / dt, k = Math.min(1, dt * 8);
        if (Math.hypot(vx, vz) > 25) e.v.set(0, 0, 0); else { e.v.x += (vx - e.v.x) * k; e.v.z += (vz - e.v.z) * k; }
      }
      e.p.copy(h.fuss);
    }
  }
  heldV(id) { return this._hv?.get(id)?.v || V(); }

  // Lauerring je Held: die Nahkämpfer ohne Angriffsrecht nach ihrem Winkel um den Helden sortieren und auseinanderschieben, bis
  // zwischen Nachbarn RING_ABSTAND m Bogen liegen (wer angreift, bleibt, wo er ist). Viele Gegner: der Ring wird weiter.
  // Zu zweit und mehr nehmen sie den Helden in die Zange (FLANKE). So kommen sie von verschiedenen Seiten statt in einer Reihe und
  // stehen nicht als Klumpen.
  ringVerteilen(H, alle) {
    for (const h of H) {
      const L = [];
      for (const g of alle) if (g.zielId === h.id && !g.w.fern && !g.w.magier && (RING.has(g.zustand) || g.zustand === 'angriff'))
        L.push({ g, a: Math.atan2(g.p.x - h.fuss.x, g.p.z - h.fuss.z), fest: g.token || g.zustand === 'angriff' });
      if (!L.length) continue;
      const n = L.length;
      const r = Math.max(...L.map(x => (x.g.w.lauerAbstand ?? 3.6) + (x.g.art === 'hauptmann' ? 0.6 : 0)));
      const R = Math.max(r, n * RING_ABSTAND / (2 * Math.PI));
      const D = Math.min(Math.max(RING_ABSTAND / R, n >= 2 ? FLANKE * 2 * Math.PI / n : 0), 2 * Math.PI / n);
      L.sort((a, b) => a.a - b.a);
      if (n > 1) for (let it = 0; it < 10; it++) for (let i = 0; i < n; i++) {
        const A = L[i], B = L[(i + 1) % n];
        const luecke = B.a - A.a + (i === n - 1 ? 2 * Math.PI : 0);
        if (luecke >= D || A.fest && B.fest) continue;
        const k = D - luecke;
        if (A.fest) B.a += k; else if (B.fest) A.a -= k; else { A.a -= k / 2; B.a += k / 2; }
      }
      for (const x of L) { x.g.ringA = x.a; x.g.ringR = R; }
    }
  }
  // Ringplatz hinter einer Mauer: näher an den Helden rücken (alle 0,3 s neu, Strahl in Hüfthöhe vom Helden aus)
  ringFrei(g, H, a, r) {
    if (!(g.ringT > this.uhr) || g.ringRF == null) {
      g.ringT = this.uhr + 0.3;
      const o = this._ro || (this._ro = V()), d = this._rd || (this._rd = V());
      d.set(Math.sin(a), 0, Math.cos(a)); o.set(H.x + d.x * 0.6, H.y + 1.0, H.z + d.z * 0.6);
      const f = freieStrecke(this.welt, o, d, r + 0.2, g.kapsel.collider) + 0.6;
      g.ringRF = f < r + 0.6 ? Math.max(1.4, f - 0.7) : r;
    }
    return Math.min(r, g.ringRF);
  }
  // Holt der Held zum Hieb aus und steht ein Gegner vor ihm in Reichweite, tritt dieser manchmal zurück (weichen je Art,
  // nicht mitten im eigenen Hieb, Abklingzeit). Der Hieb des Helden geht dann ins Leere, danach setzt der Gegner nach.
  weichenPruefen(H, alle) {
    for (const h of H) {
      const an = h.angriff;
      if (!an || an.aus || an.laden || an.art || !an.kontakte?.length || an.t > 0.14) continue;
      if (an === h._an) continue;
      h._an = an;
      for (const g of alle) {
        if (!g.w.weichen || g.zielId !== h.id || g.tot || !['jagen', 'erholen'].includes(g.zustand) || (g.weichenT || 0) > this.uhr) continue;
        const dx = g.p.x - h.fuss.x, dz = g.p.z - h.fuss.z, d = Math.hypot(dx, dz);
        if (d > 3.4 || d < 0.3 || (h.blick != null && Math.abs(wd(Math.atan2(dx, dz), h.blick)) > 0.8)) continue;
        if (Math.random() > g.w.weichen) { g.weichenT = this.uhr + 1.2; continue; }
        g.weichenT = this.uhr + WEICHEN_PAUSE;
        const seite = Math.random() < 0.5 ? -1 : 1, rx = dx / d, rz = dz / d;
        g.weichen = { x: rx * 0.85 - rz * 0.5 * seite, z: rz * 0.85 + rx * 0.5 * seite, t: 0.42, vorher: g.zustand };
        g.zustand = 'weichen';
      }
    }
  }

  // Ziel: nah und noch wenig bedrängt (je Gegner, der schon auf einen Helden geht, zählt er 3 m weiter weg), so verteilen
  // sie sich auf die Gruppe. Gewechselt wird erst, wenn ein anderer 1,5 m besser liegt, und nie mitten im Hieb.
  zielWahl(g, H, zahl = null) {
    const wert = h => Math.hypot(h.fuss.x - g.p.x, h.fuss.z - g.p.z) + 3 * Math.max(0, (zahl?.get(h.id) || 0) - (h.id === g.zielId ? 1 : 0));
    const alt = H.find(h => h.id === g.zielId);
    if (alt && g.zustand === 'angriff') return;
    let best = null, bw = Infinity;
    for (const h of H) { const x = wert(h); if (x < bw) { best = h; bw = x; } }
    if (alt && best !== alt && wert(alt) < bw + 1.5) best = alt;
    const id = best ? best.id : undefined;
    if (id === g.zielId) return;
    if (g.token) { g.token = false; g.pause = Math.max(g.pause, 0.4); }
    if (zahl?.has(g.zielId)) zahl.set(g.zielId, zahl.get(g.zielId) - 1);
    if (zahl?.has(id)) zahl.set(id, zahl.get(id) + 1);
    g.zielId = id;
  }

  denken(g, dt, H, heldTot, lebend) {
    // vorsicht: wer von der Brücke gestoßen wurde (3 m unter seinem Platz), ist verloren
    if (g.gr?.vorsicht && g.p.y < g.platz.p.y - 3) { this.sterben(g, V(0, 0, 1)); return; }
    if (g.langsam > 0) dt *= g.langsamF ?? 0.5;   // Fluch: alles am Gegner halb so schnell (läuft in nachher ab)
    if (g.nass > 0) dt *= g.nassF ?? 0.7;         // Schwarzwasser: durchnässt etwas langsamer
    // Faulnebel (Pesthauch): blind s lang hat er den Helden verloren, irrt im Kreis und greift nicht an
    const blind = g.blind > 0; if (blind) { g.blind = Math.max(0, g.blind - dt); g.token = false; }
    const dx = H.x - g.p.x, dz = H.z - g.p.z, d = Math.hypot(dx, dz);
    const zuHeld = Math.atan2(dx, dz);
    const w = g.w;
    let ziel = null, tempo = 0, blickZiel = zuHeld, dreh = w.dreh ?? 7;
    if (w.fern && FERN.has(g.zustand)) {
      ({ ziel, tempo, blick: blickZiel, dreh } = w.eigen?.denken ? w.eigen.denken(this, g, dt, H, d, zuHeld, heldTot || blind) : this.fernDenken(g, dt, H, d, zuHeld, heldTot || blind));
      if (g.tot) return;   // der Siecher ist geplatzt
    } else if (w.magier && MAGIER.has(g.zustand)) {
      ({ ziel, tempo, blick: blickZiel, dreh } = this.magierDenken(g, dt, H, d, zuHeld, heldTot || blind));
    } else if (g.zustand === 'lauern' && g.platz?.wache) {
      ({ ziel, tempo, blick: blickZiel, dreh } = this.wacheDenken(g, dt));
    } else if (g.zustand === 'lauern') {
      // steht und schwankt; ab und zu ein paar schlurfende Schritte um den Platz; kommt ein Held näher, dreht er sich zu ihm
      // (leise Gruppen nicht: sie verraten nicht, dass sie wach sind)
      // im Gespräch (g.redet, geschichte.js) bleibt er stehen und sieht den Helden an
      g.t -= dt; dreh = g.liegt ? 0 : g.redet ? 3.2 : 1.2;
      if (g.liegt || g.redet) g.t = Math.max(g.t, g.liegt ? 99 : 1.5);
      if (g.redet) g.wander = null;
      blickZiel = g.redet || d < (g.gr?.radius ?? 14) + (g.gr?.leise ? 0 : 10) ? zuHeld : g.wander ? Math.atan2(g.wander.x - g.p.x, g.wander.z - g.p.z) : g.blick;
      if (g.t <= 0) {
        g.t = 4 + Math.random() * 5;
        const a = Math.random() * Math.PI * 2, r = Math.random() * 2.5, P = g.platz.p;
        g.wander = Math.random() < 0.6 ? V(P.x + Math.sin(a) * r, P.y, P.z + Math.cos(a) * r) : null;
      }
      if (g.wander) { ziel = g.wander; tempo = 0.55; if (Math.hypot(g.wander.x - g.p.x, g.wander.z - g.p.z) < 0.35) g.wander = null; }
    } else if (g.zustand === 'aufstehen') {
      // steht nacheinander auf (Leib_Aufstehen), erst danach jagt er
      g.t -= dt; dreh = 0;
      if (!g.auf && g.t <= 0) {
        g.auf = true; g.held.halte(null); g.t = Math.max(0.5, (g.held.spiele(g.w.auf || 'Leib_Aufstehen', { voll: true, ein: 0.02, aus: 0.35 }) || 2) - 0.25); g.w.eigen?.erwacht(this, g);
        if (g.platz?.wasser) {   // bricht aus dem Kolk: Gischt und Wellenring auf der Wasserfläche
          const ob = V(g.p.x - Math.sin(g.blick) * 0.9, g.p.y + 0.9, g.p.z - Math.cos(g.blick) * 0.9);
          this.effekte.splitter(ob, { n: 46, farbe: '#8fa3a0', tempo: 3.2, richtung: V(0, 1, 0), dauer: 0.8, groesse: 0.07, stoff: 'wasser' });
          this.effekte.rauch(ob, { n: 9, farbe: '#9aa9a6', groesse: 0.8, dauer: 1.1, tempo: 1.4 });
          toene.spiele('wusch', { p: ob, tief: 1, pegel: 0.6 });
        } else if (g.platz?.grab) {   // bricht aus dem Grab: Erdbrocken und Staub
          const ob = V(g.p.x - Math.sin(g.blick) * 0.9, g.p.y + 0.15, g.p.z - Math.cos(g.blick) * 0.9);
          this.effekte.splitter(ob, { n: 16, farbe: '#3a2e24', tempo: 2.6, richtung: V(0, 1, 0), dauer: 0.8, groesse: 0.07 });
          this.effekte.rauch(ob, { n: 6, farbe: '#2f2924', groesse: 0.9, dauer: 1.3, tempo: 0.9 });
          toene.spiele('wusch', { p: ob, tief: 1, pegel: 0.45 });
        }
      }
      else if (g.auf && g.t <= 0) { g.zustand = 'jagen'; g.liegt = false; }
    } else if (g.zustand === 'betaeubt') {
      // zuckt in kurzen Stößen (Treffer_Leicht, schnell), Blick steht
      g.betaeubt -= dt; dreh = 0;
      g.zuck = (g.zuck || 0) - dt;
      if (dt > 0 && g.zuck <= 0) {
        g.zuck = 0.06 + Math.random() * 0.09;
        if (Math.random() < 0.5) g.held.spiele('Treffer_Leicht', { von: Math.random() * 0.06, voll: true, ein: 0.02, aus: 0.15, tempo: 1.7 });
        this.effekte.funken(V(g.rumpf.x + (Math.random() - 0.5) * 0.5, g.p.y + 0.4 + Math.random() * 1.2, g.rumpf.z + (Math.random() - 0.5) * 0.5), AKTIV.E.kante, 2, 1.4, 0.35);
      }
      g.leuchten = Math.max(g.leuchten, 0.24);   // schwaches Glimmen ohne Flackern (vorher eine flache, blinkende Farbfläche)
      if (g.betaeubt <= 0) { g.betaeubt = 0; g.zustand = 'jagen'; }
    } else if (g.zustand === 'weichen') {
      // Zurücktreten vor dem Hieb des Helden (weichenPruefen): schräg nach hinten, Blick bleibt beim Helden
      const W = g.weichen; W.t -= dt; dreh = 6;
      ziel = V(g.p.x + W.x * 2, g.p.y, g.p.z + W.z * 2); tempo = 2.6;
      if (W.t <= 0) { g.zustand = 'jagen'; g.weichen = null; if (g.token) g.pause = 0; }
    } else if (g.zustand === 'taumeln') {
      g.t -= dt;
      if (g.t <= 0) g.zustand = 'jagen';
      dreh = 2;
    } else if (g.zustand === 'angriff') {
      const a = g.angriff;
      a.t += dt;
      // bis kurz vor dem Kontakt zum Helden drehen, danach steht der Hieb fest
      dreh = a.t < a.kontakt - (a.def.fest ?? 0.15) ? a.def.dreh ?? 5 : 0;
      // Ausfallschritt, wenn der Held zurückweicht
      if (a.def.ausfall !== false && a.t > a.kontakt - 0.32 && a.t < a.kontakt - 0.04 && d > w.reichweite - 0.5) { ziel = H; tempo = Math.min(3.2, w.lauf * 2); }
      if (a.def.satz) w.eigen?.satz(this, g, a, H, dt);
      // Gehaltenes Ausholen (schwerer Hieb): nach der Pause weiterspielen
      if (a.halt && !a.halt.weiter && a.t >= a.halt.bis) { a.halt.weiter = true; g.held.weiter({ bis: a.def.bis, tempo: a.def.tempo }); }
      // Warnung an der Klinge: kurz 0,34 s vor dem Kontakt, schwer 0,6 s vorher und länger
      if (!a.warn && a.t >= a.kontakt - (a.def.warn ?? (a.def.schwer ? 0.6 : 0.34))) {
        a.warn = true;
        const spitze = this.spitze(g);
        if (spitze) { this.effekte.blitz(spitze, '#ff3b2f', (a.def.schwer ? 0.9 : 0.75) * w.groesse, a.def.schwer ? 0.4 : 0.22); this.effekte.funken(spitze, '#ff6a4a', a.def.schwer ? 8 : 5, 2, 0.3); }
      }
      if (!a.ton && a.t >= a.kontakt - 0.12) { a.ton = true; const ton = w.ton || 'wusch'; this.beiTon?.(g, ton); if (!toene.spiele(ton, { p: g.p, tief: 1, pegel: 0.85 })) klang.daneben(); }
      g.schweif.an = a.t > a.kontakt - 0.2 && a.t < a.kontakt + 0.08;
      if (!a.erledigt && a.t >= a.kontakt) {
        a.erledigt = true; w.eigen?.kontakt(this, g, a);
        // alle: jeder Held davor, sonst nur der, dem der Hieb galt
        for (const h of a.def.alle && this._helden || [{ id: g.zielId ?? null, fuss: H, tot: heldTot }]) {
          const mitte = a.mitte || g.p, hx = h.fuss.x - mitte.x, hz = h.fuss.z - mitte.z;   // a.mitte: Einschlag vor ihm (Sprungschlag), trifft rundum
          if (h.tot || !a.mitte && Math.abs(wd(Math.atan2(hx, hz), g.blick)) >= (a.def.bogen ?? 0.95) || Math.hypot(hx, hz) >= (a.def.weite ?? w.reichweite) + 0.25 || Math.abs(h.fuss.y - g.p.y) >= 1.0) continue;
          // Gift ab 3 Stapeln (Pesthauch): geschwächt, macht weniger Schaden (g.schwaechung aus waffen.js)
          this.beiTreffer?.({ schaden: Math.round(w.schaden * (a.def.schwer ? 1.5 : 1) * (0.9 + Math.random() * 0.2) * (1 - (g.schwaechung || 0))),
            richtung: V(hx, 0, hz).normalize(), wucht: a.def.schwer ? 1 : w.wucht, schwer: !!a.def.schwer, von: g, ziel: h.id ?? null });
        }
      }
      if (a.t >= a.ende) {
        g.angriff = null; g.schweif.an = false;
        // Folgehieb: bleibt der Held in Reichweite und vor ihm, setzt er manchmal sofort nach (höchstens ketteMax Hiebe am Stück)
        g.kette = (g.kette || 0) + 1;
        if (w.kette && g.kette < (w.ketteMax ?? 2) && !heldTot && d < w.reichweite + 0.3 && Math.abs(wd(zuHeld, g.blick)) < 0.6 && Math.random() < w.kette) this.angreifen(g);
        else { g.kette = 0; g.zustand = 'erholen'; g.t = 0.45 + Math.random() * 0.4; }
      }
    } else if (g.zustand === 'erholen') {
      g.t -= dt;
      if (g.t <= 0) { g.zustand = 'jagen'; g.token = false; g.pause = w.pause ? w.pause[0] + Math.random() * w.pause[1] : 1.1 + Math.random() * 1.6; }
    } else {
      // jagen: mit Angriffsrecht auf den Helden zu, sonst auf einem Kreis um ihn herum lauern
      if (!heldTot && !blind) this.gebaerde(g, d, dt);
      if (heldTot || blind) {
        g.token = false;
        g.winkel += dt * 0.15 * g.kreis;
        ziel = V(H.x + Math.sin(g.winkel) * 6, H.y, H.z + Math.cos(g.winkel) * 6);
      } else if (g.token) {
        // zwei Angreifer schlagen nicht im selben Augenblick zu: am selben Helden mindestens 0,5 s zwischen zwei Hieben
        const hieb = this._hieb || (this._hieb = new Map());
        if (w.eigen?.weit(this, g, H, d, wd(zuHeld, g.blick), dt)) this.angreifen(g, w.sprung);
        else if (d <= w.reichweite - 0.15 && Math.abs(wd(zuHeld, g.blick)) < 0.45) {
          if (this.uhr - (hieb.get(g.zielId) ?? -9) > 0.5) { hieb.set(g.zielId, this.uhr); this.angreifen(g); }
        } else ziel = H;
      } else {
        // Lauerring (ringVerteilen): eigener Platz, leicht pendelnd; ohne Recht weicht er zurück, hinter Mauern rückt er näher
        const a = (g.ringA ?? Math.atan2(g.p.x - H.x, g.p.z - H.z)) + Math.sin(this.uhr * 0.55 + g.samen * 6.28) * 0.12;
        const r = this.ringFrei(g, H, a, g.ringR ?? (w.lauerAbstand ?? 3.6) + (g.art === 'hauptmann' ? 0.6 : 0));
        ziel = V(H.x + Math.sin(a) * r, H.y, H.z + Math.cos(a) * r);
      }
    }
    // Mauer oder Karren zwischen ihm und dem Helden: außen herum (umweg)
    if (ziel && !blind && !heldTot && g.zustand === 'jagen' && !w.fern && !w.magier) { const um = this.umweg(g, H, ziel); if (um !== ziel) { ziel = um; tempo = w.hast && d > 4 ? w.hast : w.lauf; } }
    // An der Kante (kanteHalten) und der Held weit darunter oder darüber: Statt starr stehen zu bleiben, geht er am Rand auf und ab und
    // gibt sein Angriffsrecht frei, damit andere angreifen, die den Helden erreichen
    if (ziel && g.rand && g.zustand === 'jagen') {
      const R = g.rand;
      if (this.uhr > R.bis || Math.abs(H.y - g.p.y) < 1.6) g.rand = null;
      else {
        if (g.token) { g.token = false; g.pause = 1.5; }
        const s = Math.sin((this.uhr - R.seit) * 0.55 * g.kreis) * (1.4 + g.samen * 1.4), z = 0.9 + 0.5 * Math.sin(this.uhr * 0.31 + g.samen * 9);
        ziel = V(R.p.x - R.x * z + R.z * s, g.p.y, R.p.z - R.z * z - R.x * s); tempo = 1.25;
      }
    }
    // Wunschbewegung
    const wunsch = V();
    if (ziel) {
      const zx = ziel.x - g.p.x, zz = ziel.z - g.p.z, l = Math.hypot(zx, zz);
      const halt = g.token && g.zustand === 'jagen' && ziel === H ? w.reichweite - 0.35 : 0.25;
      if (!tempo) tempo = l > 5 ? (w.hast && d > 6 ? w.hast : w.lauf) : Math.min(w.lauf, l > 1.4 ? 2.2 : 1.4);
      if (l > halt) wunsch.set(zx / l, 0, zz / l).multiplyScalar(Math.min(tempo, (l - halt) * 4));
    }
    // Abstand zu den anderen: sanft ab NAH_WEICH m, und nie ineinander (die Kapseln der Gegner stoßen sich nicht, darum schiebt
    // jeder die Hälfte der Überlappung selbst beiseite; der Schritt läuft durch die Kapsel und bleibt an Wänden hängen)
    let ux = 0, uz = 0;
    for (const o of lebend) {
      if (o === g) continue;
      const ox = g.p.x - o.p.x, oz = g.p.z - o.p.z, ol = Math.hypot(ox, oz);
      if (ol > NAH_WEICH || Math.abs(g.p.y - o.p.y) > 1.6) continue;
      const nx = ol > 0.01 ? ox / ol : Math.sin(g.samen * 6.28), nz = ol > 0.01 ? oz / ol : Math.cos(g.samen * 6.28);
      wunsch.x += nx * (NAH_WEICH - ol) * NAH_KRAFT; wunsch.z += nz * (NAH_WEICH - ol) * NAH_KRAFT;
      const min = g.radius + o.radius + 0.12;
      if (ol < min) { const k = Math.min(0.06, (min - ol) * 0.5); ux += nx * k; uz += nz * k; }
    }
    const a = 16;
    const dv = wunsch.sub(g.v), sch = a * dt;
    if (dv.length() <= sch) g.v.add(dv); else g.v.addScaledVector(dv.normalize(), sch);
    // Blick: beim schnellen Laufen in Laufrichtung, sonst zum Helden
    const v2 = Math.hypot(g.v.x, g.v.z);
    if (v2 > 2.4 && d > 4 && g.zustand === 'jagen') blickZiel = Math.atan2(g.v.x, g.v.z);
    if (dreh) g.blick += klemm(wd(blickZiel, g.blick), -dreh * dt, dreh * dt);
    // Schwerkraft, Rückstoß, Bewegung
    g.vy = g.hochV ? g.hochV : g.kapsel.amBoden ? -1 : Math.max(-30, g.vy - 22 * dt); g.hochV = 0;   // hochV: hochgeworfen (Schwarzwasser)
    g.stoss.multiplyScalar(Math.max(0, 1 - dt * 7));
    const ws = this.wurzelSchritt(g);
    const zx = (g.zug ? g.zug.x : 0) + (ws ? ws.x : 0) + ux, zz = (g.zug ? g.zug.z : 0) + (ws ? ws.z : 0) + uz; g.zug = null;
    if ((g.gr?.vorsicht || w.eigen?.vorsichtig) && g.kapsel.amBoden) this.kanteHalten(g);
    if (g.seitT > 0 && g.zustand === 'jagen') { g.seitT -= dt; g.v.set(g.seitR.x * STEIGEN.tempo, 0, g.seitR.z * STEIGEN.tempo); if (g.seitT <= 0) this.absprung(g); }
    else if (g.steigT > 0) { g.steigT -= dt; g.v.set(g.steigR.x * STEIGEN.tempo, 0, g.steigR.z * STEIGEN.tempo); }
    const m = g.kapsel.bewegen({ x: (g.v.x + g.stoss.x) * dt + zx, y: g.vy * dt, z: (g.v.z + g.stoss.z) * dt + zz }, g.bauchC ?? null, null, dt);   // der eigene Bauch (Siecher) hält ihn nicht auf
    if (dt > 0 && !w.fern && !w.magier) this.mauerSteigen(g, m, dt);
  }
  // Hüfthohe Mauer im Weg (Brüstung im Kreuzgang, Beet, Bank): gangFrei blickt darüber hinweg, die Kapsel steigt aber nur 42 cm. Wer eine
  // Weile dagegenläuft, steigt hinüber, wenn darüber Platz und dahinter Boden ist, notfalls ein Stück daneben (zwischen zwei Säulen).
  // Sonst stand er dort für immer und der Held war sicher
  mauerSteigen(g, m, dt) {
    const v = Math.hypot(g.v.x, g.v.z);
    if (g.zustand !== 'jagen' || g.seitT > 0 || !g.kapsel.amBoden || v < 0.5 || Math.hypot(m.x, m.z) > v * dt * 0.4) { g.klemmT = Math.max(0, (g.klemmT || 0) - dt); return; }
    if ((g.klemmT = (g.klemmT || 0) + dt) < STEIGEN.warten) return;
    g.klemmT = 0;
    let r = V(g.v.x / v, 0, g.v.z / v), best = -0.5;   // gerade auf die Wand zu, die am meisten im Weg steht
    for (const n of g.kapsel.waende) { const k = (g.v.x * n.x + g.v.z * n.z) / v; if (k < best) { best = k; r = V(-n.x, 0, -n.z); } }
    const o = V(), strecke = (hoch, vor, seit, dir, l) => freieStrecke(this.welt, o.set(g.p.x + r.x * vor - r.z * seit, g.p.y + hoch, g.p.z + r.z * vor + r.x * seit), dir, l, g.kapsel.collider);
    if (strecke(0.5, 0, 0, r, 1) > 0.95) return;   // nichts Niedriges davor
    const h = STEIGEN.hoch + 0.3, frei = s => [-0.3, 0, 0.3].every(k => strecke(h, 0, s + k, r, STEIGEN.weit) > STEIGEN.weit - 0.05);
    for (const s of STEIGEN.seite) {
      if (!frei(s) || s && strecke(0.5, 0, 0, V(-r.z * Math.sign(s), 0, r.x * Math.sign(s)), Math.abs(s) + 0.3) < Math.abs(s) + 0.25) continue;
      const tief = g.gr?.tief ?? 0.9, boden = strecke(h, STEIGEN.weit, s, V(0, -1, 0), tief + 1.5) - h;   // so viel tiefer als hier liegt der Boden dahinter
      if (boden > tief || boden < -0.5) continue;
      g.steigR = r;
      if (s) { g.seitR = V(-r.z * Math.sign(s), 0, r.x * Math.sign(s)); g.seitT = Math.abs(s) / STEIGEN.tempo; } else this.absprung(g);
      return;
    }
    g.tiefBis = this.uhr + 4; g.umweg = null; g.umwegT = 0;   // hier geht es nicht hinüber: eine Weile auch niedrige Mauern als Hindernis sehen und außen herum
  }
  absprung(g) { g.hochV = Math.sqrt(2 * 22 * STEIGEN.hoch); g.steigT = 0.5; g.v.set(g.steigR.x * STEIGEN.tempo, 0, g.steigR.z * STEIGEN.tempo); }
  // Umweg: Ist der gerade Weg zum Helden versperrt, geht der Gegner dessen Spur nach (jüngster Punkt, den er geradeaus erreicht; dort
  // ist der Held gelaufen, also ist Platz). Sieht er keinen Punkt der Spur, sucht er rundum eine Stelle, von der aus es weitergeht.
  // Alle 0,3 s neu, solange der Weg versperrt ist
  umweg(g, H, ziel) {
    // Der Held ist von der Terrasse gesprungen (tief): führt drei Sekunden lang kein Umweg hinunter, gehen sie geradewegs über die Brüstung
    if (g.gr?.tief && H.y < g.p.y - 1) {
      if (!g.irrSeit || this.uhr - g.irrSeit > 6 || this.gangFrei(g.p, H, g)) g.irrSeit = this.uhr; else if (this.uhr - g.irrSeit > 3) { g.umweg = null; return ziel; }
    }
    if (!(g.umwegT > this.uhr)) {
      g.umwegT = this.uhr + 0.3;
      const da = g.umweg && Math.hypot(g.umweg.x - g.p.x, g.umweg.z - g.p.z) < 0.5;
      if (this.gangFrei(g.p, H, g)) g.umweg = null;
      else {
        const S = this._spur?.get(g.zielId) || [];
        let neu = null;
        for (let i = S.length - 1, n = 0; i >= 0 && n < 26 && !neu; i -= i > S.length - 12 ? 1 : 2, n++) if (Math.hypot(S[i].x - g.p.x, S[i].z - g.p.z) > 0.6 && this.gangFrei(g.p, S[i], g)) neu = S[i];
        if (!neu && (!g.umweg || da)) {
          let bw = Infinity; const o = this._uo || (this._uo = V());
          for (let i = 0; i < 24; i++) {
            const a = i * Math.PI / 6, l = i < 12 ? 2.5 : 5;
            o.set(g.p.x + Math.sin(a) * l, g.p.y, g.p.z + Math.cos(a) * l);
            const w = l + Math.hypot(H.x - o.x, H.z - o.z);
            if (w >= bw || !this.gangFrei(g.p, o, g)) continue;
            if (this.gangFrei(o, H, g) || S.slice(-24).some(q => this.gangFrei(o, q, g))) { bw = w; neu = o.clone(); }
          }
        }
        if (neu || da) g.umweg = neu;
      }
    }
    return g.umweg || ziel;
  }
  // Freie Bahn für einen Körper von a nach b (Fußpunkte): zwei Strahlen in Hüfthöhe, je 0,3 m neben der Mitte
  gangFrei(a, b, g) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz), e = Math.hypot(dx, dz);
    if (e < 0.4) return Math.abs(dy) < 1.2;
    if (g.gr?.tief && dy > 0.9 && dy > e) return false;   // so steil hinauf führt auf Terrassen kein Weg
    const o = this._go || (this._go = V()), r = this._gr || (this._gr = V());
    r.set(dx / l, dy / l, dz / l);
    for (const s of [-0.3, 0.3]) for (const h of g.tiefBis > this.uhr ? [0.75, 0.5] : [0.75]) {
      o.set(a.x - dz / e * s, a.y + h, a.z + dx / e * s);
      if (freieStrecke(this.welt, o, r, l, g.kapsel.collider) < l - 0.55) return false;
    }
    return true;
  }
  // Spur je Held: alle 0,7 m ein Punkt, höchstens 70; nach einem Sprung über 6 m (Übergang, Wiederkehr) von vorn
  spurBild(H) {
    const M = this._spur || (this._spur = new Map());
    for (const h of H) {
      let S = M.get(h.id); if (!S) M.set(h.id, S = []);
      const l = S[S.length - 1], d = l ? Math.hypot(h.fuss.x - l.x, h.fuss.y - l.y, h.fuss.z - l.z) : 9;
      if (d < 0.7) continue;
      if (d > 6) S.length = 0;
      S.push({ x: h.fuss.x, y: h.fuss.y, z: h.fuss.z });
      if (S.length > 70) S.shift();
    }
  }
  // vorsicht: vor der Figur (Laufrichtung) nach unten tasten; geht es dort tiefer als 1,6 m hinab, bleibt sie stehen
  kanteHalten(g) {
    const l = Math.hypot(g.v.x, g.v.z);
    if (l < 0.2) return;
    const d = g.radius + 0.5, o = this._kante || (this._kante = V());
    o.set(g.p.x + g.v.x / l * d, g.p.y + 0.6, g.p.z + g.v.z / l * d);
    if (freieStrecke(this.welt, o, UNTEN, 2.2, g.kapsel.collider) < 2.2) return;
    if (!g.rand) g.rand = { p: g.p.clone(), x: g.v.x / l, z: g.v.z / l, seit: this.uhr, bis: this.uhr + 7 + g.samen * 4 };   // danach noch einmal geradewegs versuchen
    g.v.set(0, 0, 0);
  }

  // ---------- Fernkämpfer (Adept) ----------
  // jagen: zur gewählten Deckung, dort mit Sicht auf den Helden zielen; zielen: Lauf folgt dem Helden, in den letzten sperre s steht er
  // fest (rotes Aufblitzen an der Mündung); dann Schuss und laden. Nach wechsel Schüssen, ohne Sicht oder wenn der Held zu nah kommt:
  // andere Deckung (die nächste mit Sicht in guter Entfernung, bei Nähe die fernste). Ohne Deckungen bleibt er am Platz.
  fernDenken(g, dt, H, d, zuHeld, verloren) {
    const F = g.w.fern, D = g.platz?.deckung?.length ? g.platz.deckung : [g.platz?.p || g.p];
    let ziel = null, tempo = 0, blick = zuHeld, dreh = g.w.dreh ?? 4.5;
    // Sicht auf die Brust des Helden (alle 0,2 s neu)
    g.sichtT = (g.sichtT || 0) - dt;
    if (g.sichtT <= 0) { g.sichtT = 0.2; g.sicht = !verloren && d < F.weite && this.freiZu(g.p, H, 1.45); }
    const pose = (name, o) => { if (g.pose !== name) { g.pose = name; g.held.spiele(name, o); } };
    if (g.zustand === 'zielen') {
      g.t += dt;
      const fest = g.t >= F.zielen - F.sperre;
      dreh = fest ? 0 : 6;
      if (fest && !g.sperre) {
        // Vorhalt: wohin der Held bis zum Schuss läuft (vier Fünftel davon). Wer die Richtung wechselt oder stehen bleibt, weicht aus
        const hv = this.heldV(g.zielId), vor = (F.sperre + 0.1) * 0.8;
        g.sperre = V(H.x + hv.x * vor, H.y, H.z + hv.z * vor);
        const m = this.muendung(g);
        this.effekte.blitz(m, '#ff3b2f', 1.0, 0.34); this.effekte.funken(m, '#ff6a4a', 6, 1.6, 0.3);   // auch auf 25 m gut zu sehen
      }
      if (!fest && (!g.sicht || d < 2.2)) { g.zustand = 'jagen'; g.t = 0; g.pose = null; g.wahlT = 0; }   // Ziel verloren: neu entscheiden
      else if (g.t >= F.zielen) {
        this.fernSchuss(g, H);
        g.zustand = 'laden'; g.t = 0; g.geladen = false; g.schuesse = (g.schuesse || 0) + 1;
        g.pose = 'Pistole_Schuss'; g.held.spiele('Pistole_Schuss', { voll: false, ein: 0.03, aus: 0.12 });
      }
    } else if (g.zustand === 'laden') {
      g.t += dt; dreh = 2.5;
      const schussD = Math.min(0.5, g.held.dauer('Pistole_Schuss') || 0.5);
      if (!g.geladen && g.t >= schussD) { g.geladen = true; const n = g.held.dauer('Pistole_Nachladen') || 2; g.pose = 'Pistole_Nachladen'; g.held.spiele('Pistole_Nachladen', { voll: false, tempo: n / Math.max(0.6, F.laden - schussD), ein: 0.12, aus: 0.2 }); }
      // zu nah: beim Laden zurückweichen (gehend, die Hände sind beschäftigt)
      if (d < F.nah && D.length > 1) { const z = this.fernsteDeckung(D, H); ziel = z; tempo = 1.8; blick = zuHeld; }
      if (g.t >= F.laden) { g.zustand = 'jagen'; g.t = 0; g.pose = null; g.sperre = null; if (g.schuesse >= F.wechsel) { g.schuesse = 0; g.wahlT = 0; g.wechseln = true; } }
    } else if (g.zustand === 'erholen') {
      g.t -= dt; if (g.t <= 0) { g.zustand = 'jagen'; g.t = 0; }
    } else {
      // jagen: Deckung wählen (alle 3 s neu prüfen, sofort bei Nähe oder nach dem Wechsel), hinlaufen, mit Sicht zielen
      pose('Pistole_Bereit', { schleife: true, voll: false, ein: 0.2 });
      g.wahlT = (g.wahlT ?? 0) - dt;
      const nahDran = !verloren && d < F.nah;
      // Nicht endlos fliehen: Bis 23.12. pendelte er zwischen zwei Deckungen, solange der Held nah war, und schoss nie. Jetzt lohnt der
      // Wechsel nur, wenn die andere Deckung klar weiter weg ist, und nach 3 s Flucht stellt er sich und schießt aus der Nähe.
      g.fluchtT = nahDran ? (g.fluchtT || 0) + dt : Math.max(0, (g.fluchtT || 0) - dt);
      const vomHelden = q => Math.hypot(q.x - H.x, q.z - H.z), fern = nahDran && this.fernsteDeckung(D, H), jetzt = D[g.deckungI];
      if (g.wahlT <= 0 || nahDran && D[g.deckungI] !== fern && (!jetzt || vomHelden(fern) > vomHelden(jetzt) + 2.5)) {
        g.wahlT = 3;
        if (nahDran) g.deckungI = D.indexOf(fern);
        else {
          // beste Deckung: Sicht auf den Helden, Abstand nahe 18 m (nicht unter nah + 2, nicht über weite − 2), kurzer Weg;
          // an der eigenen bleibt er, bis er wechsel Schüsse abgegeben hat, dann will er weg
          let best = g.deckungI || 0, bw = Infinity;
          D.forEach((q, i) => {
            const ab = Math.hypot(q.x - H.x, q.z - H.z), weg = Math.hypot(q.x - g.p.x, q.z - g.p.z);
            const w = Math.abs(ab - 18) * 0.5 + weg * 0.3 + (ab < F.nah + 2 ? 30 : 0) + (ab > F.weite - 2 ? 20 : 0)
              + (i === g.deckungI ? (g.wechseln ? 10 : -4) : 0) + (verloren || this.freiZu(q, H, 1.45) ? 0 : 12);
            if (w < bw) { bw = w; best = i; }
          });
          g.deckungI = best; g.wechseln = false;
        }
      }
      const q = D[g.deckungI] || D[0], ab = Math.hypot(q.x - g.p.x, q.z - g.p.z);
      const stellen = g.fluchtT > 3 && g.sicht && g.pause <= 0;
      if (ab > 0.6 && !stellen) { ziel = q; tempo = nahDran || ab > 4 ? g.w.lauf : 2.0; blick = ab > 3 ? Math.atan2(q.x - g.p.x, q.z - g.p.z) : zuHeld; }
      else if (g.sicht && g.pause <= 0) {
        g.zustand = 'zielen'; g.t = d < 6 ? F.zielen * 0.35 : 0; g.sperre = null; g.fluchtT = 0;   // ganz nah schneller im Anschlag
        g.pose = 'Pistole_Zielen'; g.held.spiele('Pistole_Zielen', { schleife: true, voll: false, ein: 0.17 });
      } else if (!g.sicht) {
        // an der Deckung ohne Sicht: kurz warten, dann die nächste versuchen
        g.ohneSicht = (g.ohneSicht || 0) + dt;
        if (g.ohneSicht > 1.6 && D.length > 1) { g.ohneSicht = 0; g.deckungI = (g.deckungI + 1) % D.length; g.wahlT = 3; }
      }
      if (g.sicht) g.ohneSicht = 0;
    }
    return { ziel, tempo, blick, dreh };
  }
  // freie Linie von Augenhöhe am Platz a zur Brust des Helden (Gegner zählen nicht, die Kapsel des Helden am Ende schon)
  freiZu(a, H, brust = 1.3) {
    const o = V(a.x, a.y + 1.5, a.z), z = V(H.x, H.y + brust, H.z), r = z.clone().sub(o), l = r.length();
    if (l < 0.5) return true;
    r.divideScalar(l);
    return freieStrecke(this.welt, o, r, l, null) >= l - 0.7;
  }
  fernsteDeckung(D, H) { let best = D[0], bw = -1; for (const q of D) { const ab = Math.hypot(q.x - H.x, q.z - H.z); if (ab > bw) { bw = ab; best = q; } } return best; }
  muendung(g) {
    const mu = g.held.waffen.pistole?.obj.getObjectByName('muendung');
    if (mu) { mu.updateWorldMatrix(true, false); return mu.getWorldPosition(V()); }
    return V(g.p.x + Math.sin(g.blick) * 0.5, g.p.y + 1.45, g.p.z + Math.cos(g.blick) * 0.5);
  }
  // Schuss auf den festgehaltenen Punkt (Brust, leicht gestreut). Trifft, wenn die Brust des Helden jetzt nah genug an der Linie liegt
  // und nichts davor ist. Mündungsfeuer, Rauch, Spur und Knall wie beim Helden, Einschlag sonst am Hindernis.
  fernSchuss(g, H) {
    const F = g.w.fern, m = this.muendung(g), S = g.sperre || V(H.x, H.y, H.z);
    const zielP = V(S.x + (Math.random() - 0.5) * 0.25, S.y + 1.25 + (Math.random() - 0.5) * 0.3, S.z + (Math.random() - 0.5) * 0.25);
    const r = zielP.clone().sub(m), l = r.length(); r.normalize();
    const frei = freieStrecke(this.welt, m, r, l + 6, null);
    const brust = V(H.x, H.y + 1.2, H.z), t = klemm(brust.clone().sub(m).dot(r), 0, frei + 0.3);
    const abLinie = brust.distanceTo(m.clone().addScaledVector(r, t));
    const trifft = abLinie < F.treffer && brust.distanceTo(m) <= frei + 0.8;
    const end = trifft ? m.clone().addScaledVector(r, t) : m.clone().addScaledVector(r, frei);
    this.effekte.muendung(m, r, 0.85);
    this.effekte.leuchtspur(m.clone().addScaledVector(r, 0.4), end);
    this.beiTon?.(g, 'schuss_pistole');
    if (!toene.spiele('schuss_pistole', { p: m })) klang.daneben();
    if (trifft) {
      this.beiTreffer?.({ schaden: Math.round(g.w.schaden * (0.9 + Math.random() * 0.2) * (1 - (g.schwaechung || 0))), richtung: r.clone().setY(0).normalize(),
        wucht: g.w.wucht, schwer: false, von: g, ziel: g.zielId ?? null });
    } else if (frei < l + 6 - 0.01) {
      this.effekte.funken(end, '#ffc890', 6, 3, 0.3);
      this.effekte.splitter(end, { n: 5, tempo: 2.4, richtung: r.clone().negate(), groesse: 0.03 });
      this.effekte.rauch(end, { n: 4, farbe: '#b8b2a6', groesse: 0.35, dauer: 0.9 });
    }
  }

  // ---------- Zirkelmagister ----------
  // jagen: Abstand halten (abstand m vom Helden, höchstens leine m vom Platz); der Reihe nach: Stoß (Held zu nah), Rufen (verscharrte
  // Leiber da), Bannkreis (Sicht, nicht schon einer offen). wirken/rufen spielen den Clip, nach los s wirkt es, danach kurz erholen.
  magierDenken(g, dt, H, d, zuHeld, verloren) {
    const M = g.w.magier, P = g.platz?.p || g.p;
    let ziel = null, tempo = 0, blick = zuHeld, dreh = g.w.dreh ?? 3;
    g.bannT -= dt; g.stossT -= dt; g.rufT -= dt;
    g.zeigen = Math.max(g.zeigen, 1);
    g.sichtT = (g.sichtT || 0) - dt;
    if (g.sichtT <= 0) { g.sichtT = 0.25; g.sicht = !verloren && d < M.bann.weite && this.freiZu(g.p, H, 1.0); }
    if (g.zustand === 'wirken' || g.zustand === 'rufen') {
      g.t += dt; dreh = g.wirk === 'bann' ? 2 : 0.6;
      const W = g.wirkDef;
      if (!W.los && g.t >= W.nach) { W.los = true; W.fn?.(); }
      if (g.t >= W.ende) { g.zustand = 'erholen'; g.t = 0.4; }
    } else if (g.zustand === 'erholen') {
      g.t -= dt; dreh = 2;
      if (g.t <= 0) g.zustand = 'jagen';
    } else {
      const ruf = (g.gr?.glieder || []).filter(a => a.platz?.ruf && a.aktiv && !a.tot && a.zustand === 'lauern');
      if (!verloren && d < M.stoss.nah && g.stossT <= 0) this.wirken(g, 'stoss');
      else if (ruf.length && g.rufT <= 0 && g.gr.zustand === 'kampf') this.wirken(g, 'rufen', ruf);
      else if (!verloren && g.sicht && g.bannT <= 0 && !g.bann) this.wirken(g, 'bann', H);
      else {
        const Z = verloren ? null : V(H.x, H.y, H.z);
        let zx = P.x, zz = P.z;
        if (Z) {
          const ax = g.p.x - Z.x, az = g.p.z - Z.z, l = Math.hypot(ax, az) || 1;
          zx = Z.x + ax / l * M.abstand; zz = Z.z + az / l * M.abstand;
          const lx = zx - P.x, lz = zz - P.z, ll = Math.hypot(lx, lz);
          if (ll > M.leine) { zx = P.x + lx / ll * M.leine; zz = P.z + lz / ll * M.leine; }
        }
        if (Math.hypot(zx - g.p.x, zz - g.p.z) > (Z ? 1.4 : 0.8)) { ziel = V(zx, g.p.y, zz); tempo = Z && d < 5 ? g.w.lauf : 1.5; }
      }
    }
    return { ziel, tempo, blick, dreh };
  }
  wirken(g, art, x) {
    const M = g.w.magier;
    g.zustand = art === 'rufen' ? 'rufen' : 'wirken'; g.t = 0; g.wirk = art;
    // eigene Geste (neu: [Clip, Bild der Wirkung]) so schnell, dass sie nach zeit s wirkt; fehlt sie, der alte Zauber-Clip
    const clip = (Z, zeit, ein, tempo = 1) => {
      const [n, b] = Z.neu || [];
      if (n && g.held.hat(n)) g.held.spiele(n, { voll: true, ein, aus: 0.35, tempo: b / 30 / zeit });
      else if (g.held.hat(Z.clip)) g.held.spiele(Z.clip, { voll: true, ein, aus: 0.3, tempo });
    };
    if (art === 'bann') {
      // Kreis dort, wo der Held jetzt steht; bricht nach warn s auf (magierBild), auch wenn der Magier gestört wird
      g.bann = { p: V(x.x, x.y, x.z), t: 0, dauer: M.bann.warn };
      g.bannT = M.bann.pause[0] + Math.random() * (M.bann.pause[1] - M.bann.pause[0]);
      clip(M.bann, M.bann.warn, 0.12, 1.1);
      g.wirkDef = { nach: 99, ende: 1.3 };
      this.effekte.funken(g.kopf.clone(), '#c0202c', 10, 2.2, 0.5);
      this.beiTon?.(g, 'glutring'); toene.spiele('glutring', { p: g.p, pegel: 0.6 });
    } else if (art === 'stoss') {
      g.stossT = M.stoss.pause;
      clip(M.stoss, M.stoss.warn, 0.08, 1.2);
      this.effekte.blitz(g.rumpf.clone(), '#ff3b2f', 1.5, M.stoss.warn);   // Vorwarnung: rotes Aufleuchten am Magier
      this.effekte.funken(g.rumpf.clone(), '#ff6a4a', 8, 1.6, M.stoss.warn);
      g.wirkDef = { nach: M.stoss.warn, ende: M.stoss.warn + 0.55, fn: () => this.stossWirken(g) };
    } else {
      g.rufT = M.ruf.pause;
      clip(M.ruf, 0.8, 0.12);
      this.effekte.blitz(g.kopf.clone().setY(g.p.y + 2.1), '#9e1c26', 1.8, 0.7);
      g.wirkDef = { nach: 0.8, ende: 1.8, fn: () => this.rufWirken(g, x) };
    }
  }
  stossWirken(g) {
    const S = g.w.magier.stoss;
    this.effekte.ring(g.p.clone().setY(g.p.y + 0.05), '#b01e2a', S.weite, 0.5);
    this.effekte.rauch(g.p.clone().setY(g.p.y + 0.35), { n: 14, farbe: '#3a0f12', groesse: 0.9, dauer: 0.9, tempo: 3.6 });
    this.effekte.funken(g.p.clone().setY(g.p.y + 0.3), '#ff6a4a', 22, 6, 0.4);
    this.beiTon?.(g, 'erdstoss'); toene.spiele('erdstoss', { p: g.p, pegel: 0.8 });
    for (const h of this._helden || []) {
      if (h.tot) continue;
      const dx = h.fuss.x - g.p.x, dz = h.fuss.z - g.p.z, d = Math.hypot(dx, dz) || 0.01;
      if (d > S.weite || Math.abs(h.fuss.y - g.p.y) > 2) continue;
      this.beiTreffer?.({ schaden: Math.round(S.schaden * (0.9 + Math.random() * 0.2)), richtung: V(dx / d, 0, dz / d), wucht: S.wucht, schwer: true, von: g, ziel: h.id ?? null });
    }
  }
  // Großer Gegner (glockenleib.js): bis zu n verscharrte Leiber der Gruppe G aus der Erde holen, höchstens max zugleich auf den Beinen.
  // Gefallene kommen vorher wieder unter die Erde an ihren Platz (wie lauern, nur sie). von: Punkt, von dem der Faden ausgeht.
  rufenVon(G, n, von, max = 4) {
    if (!G) return 0;
    const ruht = g => g.aktiv && !g.tot && g.platz?.ruf && g.zustand === 'lauern';
    const auf = G.glieder.filter(g => g.aktiv && !g.tot && !ruht(g)).length;
    const frei = Math.max(0, Math.min(n, max - auf));
    if (!frei) return 0;
    for (const g of G.glieder) {
      if (g.aktiv && !g.tot) continue;
      this.wecken(g, g.platz.p.clone(), g.platz.blick, true);
      g.zustand = 'lauern'; g.t = Math.random() * 3; g.wander = null; g.zeigen = 0;
      g.liegt = !!g.platz.liegt && g.held.hat(g.w.auf || 'Leib_Aufstehen');
      g.held.halte(g.liegt ? g.w.auf || 'Leib_Aufstehen' : null, { zeit: 0, voll: true, ein: 0.01 });
      g.wach = g.liegt ? 0 : 0.3; g.pose = null;
    }
    const wahl = G.glieder.filter(ruht).sort((a, b) => a.p.distanceToSquared(von) - b.p.distanceToSquared(von)).slice(0, frei);
    G.zustand = 'kampf'; G.t = 0; G.fernT = 0;
    wahl.forEach((a, k) => {
      a.zustand = 'aufstehen'; a.t = 0.2 + k * 0.55; a.auf = false; a.pause = 1.4 + k * 0.6;
      this.effekte.strahl(von.clone(), a.p.clone().setY(a.p.y + 0.15), '#b01e2a', 0.14, 0.6, true);
      this.effekte.ring(a.p.clone().setY(a.p.y + 0.05), '#9e1c26', 1.8, 0.8);
    });
    return wahl.length;
  }
  rufWirken(g, liste) {
    const R = g.w.magier.ruf;
    const wahl = liste.filter(a => a.aktiv && !a.tot && a.zustand === 'lauern').sort((a, b) => a.p.distanceToSquared(g.p) - b.p.distanceToSquared(g.p)).slice(0, R.zahl);
    wahl.forEach((a, k) => {
      a.zustand = 'aufstehen'; a.t = 0.2 + k * 0.55; a.auf = false; a.pause = 1.4 + k * 0.6;
      this.effekte.strahl(g.kopf.clone().setY(g.p.y + 1.9), a.p.clone().setY(a.p.y + 0.15), '#b01e2a', 0.12, 0.55, true);
      this.effekte.ring(a.p.clone().setY(a.p.y + 0.05), '#9e1c26', 1.8, 0.8);
    });
    this.beiTon?.(g, 'blut_ring'); toene.spiele('blut_ring', { p: g.p, pegel: 0.7 });
  }
  schildTreffer(g, n, r) {
    const S = g.w.magier.schild;
    g.schild -= n; g.schildBlitz = 1; g.zeigen = Math.max(g.zeigen, 3.5);
    this.effekte.funken(g.rumpf.clone().addScaledVector(r, -0.8), '#ff4a5a', 5, 2.2, 0.3);
    if (g.schild > 0) return { xp: 0 };
    // Schild bricht: Splitter, Ring, er steht betäubt (taumel s), nach wieder s baut er ihn neu auf
    g.schild = 0; g.schildT = S.wieder;
    this.effekte.splitter(g.rumpf.clone(), { n: 34, farbe: '#ff3a2c', tempo: 4.5, dauer: 0.9, groesse: 0.06, stoff: 'glut' });
    this.effekte.rauch(g.rumpf.clone(), { n: 7, farbe: '#3a0f12', groesse: 0.9, dauer: 1.1, tempo: 1.6 });
    this.effekte.ring(g.p.clone().setY(g.p.y + 0.06), '#b01e2a', 2.6, 0.6);
    this.effekte.blitz(g.rumpf.clone(), '#ff5a5a', 2.2, 0.2);
    this.beiTon?.(g, 'block'); toene.spiele('block', { p: g.p, pegel: 1 });
    if (g.zustand === 'wirken' || g.zustand === 'rufen') g.held.einmalStop();
    g.zustand = 'betaeubt'; g.betaeubt = S.taumel; g.zuck = 0;
    return { xp: 10 };
  }
  // Wer rechnet (allein oder Gastgeber): Schild neu aufbauen, offene Bannkreise aufbrechen lassen (Schaden an allen Helden im Kreis)
  magierBild(dt, H) {
    for (const g of this.liste) {
      if (!g.aktiv || !g.w.magier) continue;
      const M = g.w.magier;
      if (!g.tot && g.schild <= 0 && (g.schildT -= dt) <= 0) {
        g.schild = M.schild.leben;
        this.effekte.ring(g.p.clone().setY(g.p.y + 0.06), '#9e1c26', 1.6, 0.5);
        this.effekte.blitz(g.rumpf.clone(), '#c0202c', 1.6, 0.3);
      }
      const b = g.bann;
      if (!b || (b.t += dt) < b.dauer) continue;
      g.bann = null;
      const B = M.bann, p = b.p;
      this.effekte.feuer(p.clone().setY(p.y + 0.3), B.radius * 0.6, { stoff: 'zirkel', welle: B.radius + 0.5 });
      this.beiTon?.(g, 'blut_explosion'); toene.spiele('blut_explosion', { p, pegel: 0.9 });
      for (const h of H) {
        if (h.tot) continue;
        const dx = h.fuss.x - p.x, dz = h.fuss.z - p.z, d = Math.hypot(dx, dz);
        if (d > B.radius || Math.abs(h.fuss.y - p.y) > 1.6) continue;
        const r = d > 0.05 ? V(dx / d, 0, dz / d) : V(h.fuss.x - g.p.x, 0, h.fuss.z - g.p.z).normalize();
        this.beiTreffer?.({ schaden: Math.round(B.schaden * (0.9 + Math.random() * 0.2)), richtung: r, wucht: 0.9, schwer: true, von: g, ziel: h.id ?? null });
      }
    }
  }
  // Bei allen Spielern je Bild: Bannkreis am Boden (füllt sich bis zum Aufbrechen) und Schild-Hülle. Gäste nehmen beides aus dem Stand (mfx).
  magierZeichnen(dt) {
    for (const g of this.liste) {
      if (!g.w.magier) continue;
      const M = g.w.magier;
      if (g.mfx && performance.now() - (g.mfxT || 0) < 600) {   // Gast: Stand vom Gastgeber
        const m = g.mfx, b = m.b;
        if (g.mfxNeu) {
          g.mfxNeu = false;
          if (m.s < g.schildAnteil - 0.01) g.schildBlitz = 1;
          g.schild = m.s * M.schild.leben;
          g.bann = b ? { p: V(b[0], b[1], b[2]), t: b[3], dauer: b[4] } : null;
        } else if (g.bann) g.bann.t += dt;
      }
      g.schildAnteil = g.schild > 0 ? g.schild / M.schild.leben : 0;
      // Bannkreis: das Zeichen des Zirkels brennt sich in den Boden (zeichen.js), nach dem Aufbrechen glimmt es kurz nach
      const b = g.aktiv ? g.bann : null, z = g.bannZ ??= this.effekte.zeichen?.neu({ art: 'bann', farbe: '#c0202c', r: M.bann.radius });
      if (z && b) { if (!z.an) z.dreh = Math.random() * 6.28; z.an = true; z.kraft = 1; z.p.copy(b.p); z.u = Math.min(1, b.t / b.dauer); } else if (z?.an && (z.kraft -= dt * 1.8) <= 0) z.an = false;
      // Schild: ein Mantel aus schwarzem Feuer, der in einem Zeichen unter ihm brennt. Je weniger er hält, desto niedriger brennt er;
      // Treffer lassen ihn auflodern, neu aufgebaut wächst er aus dem Boden
      if (!g.schildM) {
        g.schildM = feuerKoerper('ring', { palette: 'zirkel', radius: 0.6, hoehe: 1.5, breite: 0.3, tempo: 1.15, rauchFarbe: '#120b0d', renderOrder: 3 });
        g.schildM.gruppe.visible = false; this.szene.add(g.schildM.gruppe);
        g.schildZ = this.effekte.zeichen?.neu({ art: 'bann', farbe: '#c0202c', r: 1.25, u: 0.5 });
      }
      const an = g.aktiv && !g.tot && g.schild > 0 && g.held.huelle.visible, S = g.schildM, U = S.U;
      const steht = g.schildSteht = klemm((g.schildSteht || 0) + (an ? dt * 1.8 : -dt * 5), 0, 1), k = g.w.groesse, hp = g.held.huelle.position;
      S.gruppe.visible = steht > 0;
      g.schildBlitz = Math.max(0, (g.schildBlitz || 0) - dt * 3);
      if (steht > 0) {
        if (an) g.schildH = (g.schildH ?? 1) + (g.schildAnteil - (g.schildH ?? 1)) * Math.min(1, dt * 6);
        const auf = steht * steht * (3 - 2 * steht), hoch = (0.42 + 0.62 * g.schildH + 0.6 * g.schildBlitz) * k * auf;
        S.gruppe.position.set(hp.x, hp.y - 0.02, hp.z); S.form({ radius: (0.58 + 0.06 * g.schildBlitz) * k, hoehe: Math.max(0.05, hoch) });
        U.zeit.value += dt; U.deck.value = auf; U.kraft.value = 0.55 + 0.7 * g.schildBlitz;
      }
      const sz = g.schildZ;
      if (sz) { sz.an = steht > 0; sz.p.copy(hp); sz.kraft = steht * (0.5 + 0.8 * g.schildBlitz); }
    }
  }

  // Runde der Wache (lauern): geht die Punkte ab, bleibt an jedem kurz stehen und schaut sich um; ohne Runde steht sie und schaut umher.
  // Misstrauisch (Verdacht über 0,25) bleibt sie stehen und dreht sich zu dem, was sie gesehen oder gehört hat.
  wacheDenken(g, dt) {
    const W = g.platz.wache, weg = W.weg;
    g.t += dt;
    if (g.verdacht > 0.25 && g.verdachtP) return { ziel: null, tempo: 0, blick: Math.atan2(g.verdachtP.x - g.p.x, g.verdachtP.z - g.p.z), dreh: 2.4 };
    if (weg.length < 2) return { ziel: null, tempo: 0, blick: g.platz.blick + 0.7 * Math.sin(g.t * 0.45) + 0.25 * Math.sin(g.t * 1.3), dreh: 1.2 };
    const z = weg[g.wegI % weg.length], n = weg[(g.wegI + 1) % weg.length];
    if (g.halt > 0) {
      g.halt -= dt;
      // erst in die alte Richtung, dann über die Schulter, dann zum nächsten Punkt
      const k = 1 - g.halt / W.halt, vor = Math.atan2(n.x - g.p.x, n.z - g.p.z);
      return { ziel: null, tempo: 0, blick: k < 0.5 ? vor + 1.0 * Math.sin(k * 2 * Math.PI) : vor, dreh: 2.0 };
    }
    if (Math.hypot(z.x - g.p.x, z.z - g.p.z) < 0.35) { g.wegI = (g.wegI + 1) % weg.length; g.halt = W.halt; return { ziel: null, tempo: 0, blick: g.blick, dreh: 2.0 }; }
    return { ziel: z, tempo: W.tempo, blick: Math.atan2(z.x - g.p.x, z.z - g.p.z), dreh: 2.6 };
  }
  // Laterne in der linken Hand (Wache in der Krypta): Gehäuse hängt immer senkrecht (nachher), Licht flackert leicht, aus mit dem Tod
  laterneAn(g) {
    const halter = g.held.halterBauen('L');
    if (!halter) return;
    const eisen = new T.MeshStandardMaterial({ color: '#1c1916', roughness: 0.55, metalness: 0.7 });
    const glas = new T.MeshBasicMaterial({ color: '#ffb866' });
    const obj = new T.Group();
    const teil = (geo, m, y) => { const o = new T.Mesh(geo, m); o.position.y = y; o.castShadow = false; obj.add(o); return o; };
    teil(new T.CylinderGeometry(0.075, 0.075, 0.025, 8), eisen, -0.3);
    teil(new T.CylinderGeometry(0.045, 0.05, 0.16, 8), glas, -0.21);
    for (let k = 0; k < 4; k++) { const o = teil(new T.BoxGeometry(0.012, 0.18, 0.012), eisen, -0.205); o.position.x = 0.07 * Math.cos(k * Math.PI / 2 + 0.78); o.position.z = 0.07 * Math.sin(k * Math.PI / 2 + 0.78); }
    teil(new T.ConeGeometry(0.085, 0.07, 8), eisen, -0.085);
    teil(new T.TorusGeometry(0.03, 0.006, 4, 10), eisen, -0.03);
    const licht = new T.PointLight('#ffa24a', 4.5, 11, 1.6);
    // Das Licht hängt an der Szene, nicht an der Figur: Verschwand der tote Träger, war ein Licht weniger in der Szene und alle
    // Shader der Insel entstanden neu (52 auf Insel 5, am Handy ein langer Hänger, 25.12.). Aus heißt hier nur Stärke 0
    this.szene.add(licht);
    halter.add(obj);
    g.laterne = { halter, obj, licht, grund: 4.5, t: Math.random() * 9 };
  }
  laterneBild(g, dt) {
    const L = g.laterne;
    L.t += dt;
    L.licht.intensity = g.tot || !g.aktiv ? Math.max(0, L.licht.intensity - dt * 3) : L.grund * (0.88 + 0.08 * Math.sin(L.t * 7.1) + 0.04 * Math.sin(L.t * 17.3));
    L.halter.updateWorldMatrix(true, false);
    L.halter.getWorldQuaternion(L.obj.quaternion).invert();
    L.licht.position.setFromMatrixPosition(L.halter.matrixWorld); L.licht.position.y -= 0.2;
  }
  // Drohen und Schreien (nur Bild): wer auf dem Lauerring steht, droht ab und zu mit der Klinge, nie zwei zugleich; Hauptmann und
  // Höllengefäß brüllen, wenn sie losstürmen (und nach dem Wiederaufstehen). Im Laufen bewegt sich nur der Oberkörper.
  gebaerde(g, d, dt) {
    if (g.w.waffe !== undefined || g.held.laeuft()) return;
    if (g.schrei && d > 4 && d < 26 && g.held.hat('Feind_Schrei')) { g.schrei = false; g.held.spiele('Feind_Schrei', { ein: 0.18, aus: 0.35 }); return; }
    g.drohT = (g.drohT ?? 3) - dt;
    if (g.token || g.drohT > 0 || d < 2.8 || d > 8 || g.tempo > 0.5 || this.uhr - (this._droh ?? -9) < 2.2 || !g.held.hat('Feind_Drohen')) return;
    this._droh = this.uhr; g.drohT = 7 + Math.random() * 8;
    g.held.spiele('Feind_Drohen', { ein: 0.2, aus: 0.35 });
  }
  angreifen(g, def = g.w.angriffe[g.folge++ % g.w.angriffe.length]) {
    const neu = (def.clips || []).filter(([n]) => g.held.hat(n));
    if (neu.length) {
      const h = def.halt && def.apex != null ? def.halt : 0, zeit = x => (x - def.von) / def.tempo + h, kontakt = zeit(def.kontakt);
      const [clip, bild] = neu[Math.floor(Math.random() * neu.length)];
      g.held.spiele(clip, { tempo: bild / 30 / kontakt, ein: 0.12, aus: 0.3 });   // schwingt nach dem Ende des Angriffs noch aus
      g.angriff = { def, t: 0, ende: zeit(def.bis), kontakt, warn: false, erledigt: false };
      g.zustand = 'angriff';
      return;
    }
    if (def.halt && def.apex != null) {
      // bis zum höchsten Punkt des Ausholens, dort halten, dann weiter (siehe Bild-Schleife)
      const bisApex = g.held.spiele(def.clip, { von: def.von, bis: def.apex, tempo: def.tempo, ein: 0.12, aus: 0.3, halten: true });
      const nach = bisApex + def.halt;
      g.angriff = { def, t: 0, ende: nach + (def.bis - def.apex) / def.tempo, kontakt: nach + (def.kontakt - def.apex) / def.tempo, warn: false, erledigt: false, halt: { bis: nach, weiter: false } };
    } else {
      const dauer = g.held.spiele(def.clip, { von: def.von, bis: def.bis, tempo: def.tempo, ein: 0.12, aus: 0.3 });
      g.angriff = { def, t: 0, ende: dauer, kontakt: (def.kontakt - def.von) / def.tempo, warn: false, erledigt: false };
    }
    g.zustand = 'angriff';
  }

  spitze(g) {
    const ws = g.held.waffen.schwert, S = g.w.spitze;
    if (g.w.eigen?.warnOrt) return g.w.eigen.warnOrt(this, g);
    if (S) { const k = g.arm ??= g.held.innen.getObjectByName(S[0]) || null; if (!k) return null; k.updateWorldMatrix(true, false); return k.localToWorld(V(0, (S[1] + S[2]) / 2, 0)); }
    if (!ws) {   // ohne Waffe (Leib): Warnung an der rechten Hand
      const hand = g.hand ??= g.held.innen.getObjectByName('WristR') || null;
      if (!hand) return null;
      hand.updateWorldMatrix(true, false);
      return hand.getWorldPosition(V());
    }
    ws.obj.updateWorldMatrix(true, false);
    return ws.obj.localToWorld(V(0, 0, KLINGE[1]));
  }

  totBild(g, dt) {
    g.t += dt;
    g.v.set(0, 0, 0);
    const w = this.wurzelSchritt(g); if (w) { g.p.x += w.x; g.p.z += w.z; g.held.huelle.position.x += w.x; g.held.huelle.position.z += w.z; }
    if (g.t > 3.2) g.held.huelle.position.y -= dt * 0.7;      // versinken
    g.fall?.bild(dt, g.t > 3.2 ? 0.7 : 0);
    if (g.t > 5) this.schlafen(g);
  }

  // ---------- Nach jedem Physikschritt: Lage lesen (für Treffer und Zielen) ----------
  lesen(dt) {
    for (const g of this.liste) {
      if (!g.aktiv) continue;
      if (!g.tot) {
        (g.pAlt || (g.pAlt = V())).copy(g.p);
        g.kapsel.fuss(g.p);
        // Neu aufgestellt oder versetzt: nicht von der alten Stelle herübergleiten
        if (g.pAlt.distanceToSquared(g.p) > 4) g.pAlt.copy(g.p);
        const echt = dt > 0 ? Math.hypot(g.p.x - g.pAlt.x, g.p.z - g.pAlt.z) / dt : 0;
        g.tempo += (Math.min(echt, 6) - g.tempo) * Math.min(1, dt * 12);
      }
      const s = g.tot ? 0 : g.sink || 0;
      g.rumpf.set(g.p.x, g.p.y - s + 1.15 * g.w.groesse, g.p.z);
      g.kopf.set(g.p.x, g.p.y - s + 1.62 * g.w.groesse, g.p.z);
    }
  }

  // ---------- Je Bild: Figur zwischen den letzten zwei Schritten zeigen, Leisten nachführen ----------
  nachher(dt, breite, hoehe, alpha = 1) {
    this.faedenBild(dt);
    this.magierZeichnen(dt);
    const zuSehen = [];
    for (const g of this.liste) {
      if (!g.aktiv) continue;
      g.verkohlen?.schritt(dt);
      if (!g.tot) {
        if (g.pAlt) g.held.huelle.position.lerpVectors(g.pAlt, g.p, alpha);
        else g.held.huelle.position.copy(g.p);
        if (g.sink || g.sinkZiel) {   // eingesunken (Grabeinsturz)
          const d = (g.sinkZiel || 0) - (g.sink || 0), sch = (g.sinkTempo || 3) * dt;
          g.sink = Math.abs(d) <= sch ? g.sinkZiel || 0 : g.sink + Math.sign(d) * sch;
          g.held.huelle.position.y -= g.sink;
        }
      }
      g.held.huelle.rotation.y = g.blick;
      if (g.langsam > 0) g.langsam -= dt;
      if (g.nass > 0) g.nass -= dt;
      // rückwärts (gegen die Blickrichtung, etwa beim Zurückweichen): Rückwärts-Gang, wo die Art ihn hat
      const vl = Math.hypot(g.v.x, g.v.z), rueck = vl > 0.4 ? klemm(-(g.v.x * Math.sin(g.blick) + g.v.z * Math.cos(g.blick)) / vl, 0, 1) : 0;
      g.held.bild(dt * (g.langsam > 0 ? g.langsamF ?? 0.5 : 1) * (g.nass > 0 ? g.nassF ?? 0.7 : 1), { tempo: g.tot || g.ganz || g.zustand === 'angriff' && g.tempo < 0.9 ? 0 : g.tempo, amBoden: true, steigt: false, rueck,
        richtung: vl > 0.25 && !g.tot && !(rueck < 0.02 && Math.abs(g.v.x * Math.cos(g.blick) - g.v.z * Math.sin(g.blick)) < 0.25 * vl) ? Math.atan2(g.v.x * Math.cos(g.blick) - g.v.z * Math.sin(g.blick), g.v.x * Math.sin(g.blick) + g.v.z * Math.cos(g.blick)) : null });
      // Schweif an der Klinge
      if (g.schweif.an) {
        const ws = g.held.waffen.schwert;
        // ohne sichtbare Klinge (Besessener schlägt mit der Hand) hängt der Schweif an der Hand statt an einem unsichtbaren Schwert
        const K = ws && !ws.halter.visible ? HAND : KLINGE;
        if (g.w.spitze && this.spitze(g)) g.schweif.lage(g.arm.localToWorld(V(0, g.w.spitze[1], 0)), g.arm.localToWorld(V(0, g.w.spitze[2], 0)));
        else if (ws) { ws.obj.updateWorldMatrix(true, false); g.schweif.lage(ws.obj.localToWorld(V(0, 0, K[0])), ws.obj.localToWorld(V(0, 0, K[1]))); }
      }
      g.schweif.bild(dt); g.w.eigen?.bild(this, g, dt);
      if (g.laterne) this.laterneBild(g, dt);
      // Aufleuchten bei Treffern
      g.leuchten = Math.max(0, g.leuchten - dt * 5);
      const l = g.leuchten * g.leuchten;
      const [er, eg, eb] = AKTIV.trefferRGB;
      for (const m of g.mats) m.emissive.setRGB(l * er, l * eg, l * eb);   // Kante des Elements beim Treffer
      // Umriss im Dunkeln (Tote verblassen mit)
      // Lauernde Leiber verraten sich nicht: kein Umriss, Augen dunkel (liegend) oder nur ein Glimmen (stehend); beim Erwachen glühen sie auf
      g.wach += ((g.zustand === 'lauern' ? (g.liegt ? 0 : 0.3) : 1) - g.wach) * Math.min(1, dt * 1.5);
      for (const m of g.augen) m.emissiveIntensity = 1.6 * g.wach * (1 + 0.25 * (g.gr?.stufe || 0));   // wachsen: heller je Stufe
      const um = g.umriss, st = this.dunkel * (g.tot ? Math.max(0, 1 - g.t * 0.8) : 1) * (g.zustand === 'lauern' ? 0 : g.wach);
      const ab = this.kamera.position.distanceTo(g.held.huelle.position), fern = 0.4 + 0.6 * klemm((ab - 4) / 14, 0, 1);
      um.visible = st > 0.02;
      if (g.verkohlen) g.verkohlen.rand.value.set(this.umrissFarbe || AKTIV.E.kante).multiplyScalar(st * RAND_KRAFT * fern);
      if (um.visible) {
        um.u.staerke.value = st * UMRISS_KRAFT * fern;
        um.u.farbe.value.set(this.umrissFarbe || AKTIV.E.kante);
        um.u.dicke.value = UMRISS_BREITE * Math.max(3, ab) / Math.max(0.05, g.held.innen.getWorldScale(this._v).x);
      }
      // Lebensleiste über dem Kopf
      g.anzeige = klemm(g.leben / g.w.leben, 0, 1);
      g.nach += (g.anzeige - g.nach) * Math.min(1, dt * (g.nach > g.anzeige ? 2.2 : 20));
      g.zeigen = Math.max(0, g.zeigen - dt);
      if (g.w.magier && g.leisteS !== g.schild > 0) {   // Magier: Schild an der Leiste
        g.leisteS = g.schild > 0;
        g.leiste.querySelector('span').textContent = g.w.titel + (g.leisteS ? ' · Schild' : '');
        g.leiste.querySelector('b').style.boxShadow = g.leisteS ? '0 0 0 1px rgba(0, 0, 0, .7), 0 0 7px 1px rgba(176, 30, 42, .95)' : '';
      }
      if (g.gr?.staerken && g.leisteS !== !!g.bindung) {   // gestärkt: Name und karmesinroter Schein an der Leiste
        g.leisteS = !!g.bindung;
        g.leiste.querySelector('span').textContent = g.w.titel + (g.leisteS ? ' · gestärkt' : '');
        g.leiste.querySelector('b').style.boxShadow = g.leisteS ? '0 0 0 1px rgba(0, 0, 0, .7), 0 0 7px 1px rgba(176, 30, 42, .95)' : '';
      }
      const v = this._v.copy(g.held.huelle.position); v.y += 1.62 * g.w.groesse + 0.42;
      v.project(this.kamera);
      const sichtbar = g.zeigen > 0 && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      schalt(g.leiste, 'an', sichtbar);
      if (sichtbar) {
        g.lx = (v.x + 1) / 2 * breite; g.ly = (1 - v.y) / 2 * hoehe; g.lw = this.kamera.position.distanceTo(g.held.huelle.position);
        zuSehen.push(g);
        setzStil(g.leisteWert ??= g.leiste.querySelector('.wert'), 'transform', `scaleX(${g.anzeige.toFixed(3)})`);
        setzStil(g.leisteNach ??= g.leiste.querySelector('.nach'), 'transform', `scaleX(${g.nach.toFixed(3)})`);
      } else g.hub = 0;
    }
    this.kruege?.schritt(dt);   // fliegende Krüge und Lachen (faulwasser.js)
    this.leistenOrdnen(zuSehen, dt, breite);
  }

  // Leisten im Getümmel: der nächste Gegner behält seinen Platz, dahinter stehende rücken weich nach oben, bis sich keine Namen
  // mehr überdecken; ferne werden kleiner und blasser.
  leistenOrdnen(zuSehen, dt, breite) {
    zuSehen.sort((a, b) => a.lw - b.lw);
    zuSehen.forEach((g, i) => {
      const text = g.leiste.textContent + breite;
      if (g.mass?.text !== text) g.mass = { text, b: g.leiste.offsetWidth / 2, h: g.leiste.offsetHeight };   // misst nur nach einer Änderung
      const s = klemm(1.12 - g.lw * 0.018, 0.66, 1), b = g.mass.b * s + 4, h = g.mass.h * s + 5;
      let ziel = 0;
      for (let n = 0; n < 6; n++) {
        const im = zuSehen.find((o, j) => j < i && Math.abs(o.lx - g.lx) < o.lb + b && g.ly - ziel > o.lo && g.ly - ziel - h < o.lu);
        if (!im) break;
        ziel = g.ly - im.lo;
      }
      g.lb = b; g.lu = g.ly - ziel; g.lo = g.lu - h;
      g.hub = (g.hub || 0) + (ziel - (g.hub || 0)) * Math.min(1, dt * 12);
      setzStil(g.leiste, 'transform', `translate(${g.lx.toFixed(1)}px, ${(g.ly - g.hub).toFixed(1)}px) translate(-50%, -100%) scale(${s.toFixed(2)})`);
      setzStil(g.leiste, 'opacity', klemm(1.35 - g.lw * 0.028, 0.55, 1).toFixed(2));
    });
  }

  // staerken: Fäden vom Stärker (Brust) zum gebundenen Glied, durchhängend und wehend, alle 0,12 s neu gezogen (läuft bei allen
  // Spielern aus dem Stand der Gegner). Reißt eine Bindung, weil der Stärker fällt: Ring und dunkler Rauch am Glied.
  // Nur lokal zeichnen (lokalFx aus start.js: die Effekt-Aufrufe ohne Netz-Spiegel), sonst sähe jeder die Fäden doppelt und sie
  // gingen in jedem Takt über das Netz.
  faedenBild(dt) {
    const E = this.lokalFx || this.effekte;
    for (const G of this.gruppen) {
      if (!G.staerken) continue;
      G.fadenT = (G.fadenT || 0) - dt; G.fadenW = (G.fadenW || 0) + dt;
      const neu = G.fadenT <= 0;
      if (neu) G.fadenT = 0.12;
      for (const [k, g] of G.glieder.entries()) {
        const a = g.zustand === 'lauern' || g.zustand === 'aufstehen' ? null : this.staerker(g);
        if (g.bindung && !a && !g.tot && g.zustand !== 'lauern') {
          E.ring(g.p.clone().setY(g.p.y + 0.05), '#9e1c26', 1.8, 0.55);
          E.rauch(g.rumpf.clone(), { n: 6, farbe: '#3a0f12', groesse: 0.8, dauer: 1.0, tempo: 1.0 });
        }
        g.bindung = a;
        if (!a || !neu) continue;
        const A = this._fa || (this._fa = V()), quer = this._fq || (this._fq = V());
        A.copy(a.rumpf); A.y += 0.12;
        quer.set(g.rumpf.z - A.z, 0, A.x - g.rumpf.x).normalize();
        const L = A.distanceTo(g.rumpf), n = 7, w = G.fadenW * 2.2 + k * 1.7;
        let p0 = A.clone();
        for (let i = 1; i <= n; i++) {
          const t = i / n, p1 = A.clone().lerp(g.rumpf, t);
          p1.y -= Math.sin(Math.PI * t) * L * 0.06;
          p1.addScaledVector(quer, Math.sin(Math.PI * t) * Math.sin(w + t * 5) * 0.18);
          E.strahl(p0, p1, '#b01e2a', 0.07, 0.17, false);
          p0 = p1;
        }
        if (g.leben < g.w.leben && Math.random() < 0.3) E.funken(g.rumpf, '#c0202c', 3, 1.4, 0.5);
      }
    }
  }

  // Meldung für die Anzeige abholen
  abholen() { const m = this.meldung; this.meldung = null; return m; }
}
