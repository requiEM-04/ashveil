// Waffen und Zauber auf dem Testgelände (Tasten 1 bis 5): Schwert, Hammer, Pistole, Muskete, Zauberbuch.
// Linke Maus greift an (gehalten: schwer oder aufladen), rechte Maus zielt. Geschosse und Strahlen prüfen die Sichtlinie
// gegen die Welt (Rapier-Strahl), Kopftreffer und volle Ladung sind kritisch. Keine Würfel: Schaden kommt aus Waffe und Ladung.
import * as T from 'drei';
import { R, festerQuader, NUR_WELT } from '../physik.js?v=n0.136';
import * as klang from '../../../js/klang.js?v=n0.136';
import { Zeitvertrag } from './zeit.js?v=n0.136';
import * as toene from './toene_datei.js?v=n0.136';
import { AKTIV, elementAktiv } from './elemente.js?v=n0.136';
import { KLASSEN, Faehigkeiten } from './klassen.js?v=n0.136';
import { FLUT, welleZeit } from './wasserbild.js?v=n0.136';
import { FELS, rollWeg, spitzenZeit } from './erdbild.js?v=n0.136';
import { Locker } from './locker.js?v=n0.136';
export { KLASSEN };

const MODELLE = new URL('../../../modelle/waffen/', import.meta.url).href;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const wd = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const HALTEN = 0.22;   // so lange gedrückt = schwerer Angriff oder Aufladen
const LADEN_NAH = 1.8, LADEN_ZAUBER = 2.0;   // Sekunden bis voll aufgeladen (Schwert/Hammer, Feuerball/Kugelblitz)
// Zauber höchstens so lange gehalten (s ab Ladebeginn), dann verpufft er (Rückmeldung 09.12.: der Kugelblitz verschwand nach 12 s still)
const HALTEN_ZAUBER = 10;
const STOPP = 0.08;    // Tempo während des Treffer-Stopps

export const WAFFEN = [
  // Nahkampf v2 aus Motion Capture (Blender): Garde als Schleife, Hieb1 → Hieb2 → Hieb3 schließen nahtlos aneinander an,
  // ohne weiteren Klick führt das passende _Ende zurück in die Garde. lauf: Anteil der Haltung beim Laufen
  // (Schwert: beim Laufen schwingt der Arm frei, der Hammer bleibt in beiden Händen; linke Hand am Stiel ist eingebacken)
  { name: 'schwert', titel: 'Schwert', modell: 'schwert56', rahmen: 'R', art: 'nah', schweif: true, klinge: [0.28, 0.88],
    gang: { stand: 'Idle_Sword', gehen: 'Walk_Schwert', laufen: 'Run_Schwert', rennen: 'Sprint_Schwert' }, haltung: { name: 'Schwert_Garde', schleife: true, lauf: 0, luft: 0.5, voll: true },
    hinweis: 'Linke Maus: Hieb, weiter klicken: drei Hiebe · halten: aufladen, loslassen: Rundschlag' },
  { name: 'hammer', titel: 'Axt', modell: 'dampfhammer', rahmen: 'R', art: 'nah', schweif: true, klinge: [0.55, 0.8],
    gang: { stand: 'Idle_Sword', gehen: 'Walk_Schwert', laufen: 'Run_Schwert' }, haltung: { name: 'Hammer_Garde', schleife: true, lauf: 1, voll: true },
    hinweis: 'Linke Maus: Schlag, weiter klicken: drei Schläge · halten: aufladen, loslassen: Wuchtschlag mit Druckwelle' },
  // Schuss und Nachladen aus Blender (Schuss in Bild 1, beide enden in der Zielhaltung); schussEnde = ab da wieder im Anschlag.
  // v3 (09.12.): Griff schräg in der Faust, Mündung als Kindknoten mit eigener Drehung; das alte pistole.glb bleibt fürs alte Spiel.
  // pistole56 (23.12.): Radschloss-Faustrohr in derselben Lage, gleicher Knoten muendung.
  { name: 'pistole', titel: 'Pistole', modell: 'pistole56', rahmen: 'Griff_Pistole', art: 'fern', schaden: 15, rueck: 0.035,
    gang: { stand: 'Idle', gehen: 'Walk', laufen: 'Run' }, haltung: { name: 'Pistole_Bereit', schleife: true },
    ziel: 'Pistole_Zielen', schuss: 'Pistole_Schuss', schussEnde: 0.5, nachladen: 'Pistole_Nachladen', ladeTempo: 1.25,
    hinweis: 'Rechte Maus: zielen · Linke Maus: Schuss, dann lädt er nach · Kopf = doppelter Schaden' },
  // Beim Laden trägt die linke Hand die Muskete (bis Bild 81): dafür hängt sie so lange an Griff_L
  { name: 'muskete', titel: 'Muskete', modell: 'muskete56', rahmen: 'Griff_Gewehr', art: 'fern', schaden: 55, kopf: 1.75, rueck: 0.06, flug: 170,   // Balance 11.12.: Körper 55, Kopf 96 (vorher 49/90)
    // Laufen mit der Muskete (16.12.): eigene Gang-Clips halten sie in beiden Händen, die Bereit-Haltung gilt nur im Stand
    gang: { stand: 'Idle', gehen: 'Walk_Muskete', laufen: 'Run_Muskete', rennen: 'Sprint_Muskete' }, haltung: { name: 'Gewehr_Bereit', schleife: true, lauf: 0, luft: 0.9 },
    ziel: 'Muskete_Zielen', schuss: 'Muskete_Schuss', schussEnde: 0.67, nachladen: 'Muskete_Nachladen', ladeTempo: 1.3,
    handwechsel: { von: 0, bis: 82 / 30, rahmen: 'L', lage: [0, -0.018, -0.62] },
    hinweis: 'Rechte Maus: zielen · Linke Maus: Schuss, dann lädt er lange nach · Kopf fast doppelter Schaden' },
  // Zauber v2 aus Motion Capture (Blender): Bereit als Schleife, Feuerkugel, Feuerball (Start, Halten, Wurf), Glutring, Ulti
  { name: 'buch', titel: 'Zauberbuch', modell: 'zauberbuch_v2', rahmen: 'L', art: 'zauber',
    gang: { stand: 'Idle', gehen: 'Walk', laufen: 'Run' }, haltung: { name: 'Zauber_Bereit', schleife: true, nurStand: true }, ziel: 'Zauber_Bereit', buchArm: true,
    hinweis: 'Linke Maus: Feuerkugel · halten: Feuerball · rechte Maus: zielen, gehalten lenkt sie die geworfene Kugel',
    hinweisBlitz: 'Linke Maus: Funke · halten: Kugelblitz · rechte Maus: zielen, gehalten lenkt sie die geworfene Kugel',
    hinweisGift: 'Linke Maus: Giftspritzer · halten: Gasbombe · rechte Maus: zielen, gehalten lenkt sie die geworfene Kugel',
    hinweisWasser: 'Linke Maus: Peitsche · halten: Flutkugel · rechte Maus: zielen, gehalten lenkt sie die geworfene Kugel',
    hinweisErde: 'Linke Maus: Dreckwurf · halten: Felsbrocken · rechte Maus: zielen, gehalten lenkt sie die geworfene Kugel',
    hinweisBlut: 'Linke Maus: Blutgeschoss · halten: Blutball, hinterlässt eine Lache · rechte Maus: zielen, gehalten lenkt sie die geworfene Kugel' },
];
// Eigene Bewegung je Klasse bei gleicher Waffe: der Schurke läuft tief, der Säbel schleppt hinten rechts, und steht in eigener Garde.
// Gilt nur, wenn die Clips geladen sind (schurke_gang.glb, schurke_kampf.glb), sonst bleibt es bei Gang und Garde der Waffe.
const KLASSEN_BEWEGUNG = { schurke: { schwert: {
  gang: { stand: 'Idle_Sword', gehen: 'Walk_Schurke', laufen: 'Run_Schurke', rennen: 'Sprint_Schurke' },
  haltung: { name: 'Schurke_Garde', schleife: true, lauf: 0, luft: 0.5, voll: true } } },
  // Schütze: Muskete quer vor der Brust, beide Beine im Kampfstand (schuetze_kampf.glb)
  schuetze: { muskete: { gang: { stand: 'Idle', gehen: 'Walk_Muskete', laufen: 'Run_Muskete', rennen: 'Sprint_Muskete' },
    haltung: { name: 'Schuetze_Bereit', schleife: true, lauf: 0, luft: 0.9, voll: true } } } };
// Abklingzeiten der Fähigkeiten stehen im Element-Blatt (zauber.q/e.abkling); die Ulti lädt sich durch Schaden auf
// (so viel Schaden für eine volle Ladung)
const ULTI_SCHADEN = 1000;
// Ulti Schwarzes Feuer: F löst sofort am Fadenkreuz aus (Boden dort, höchstens reich m vom Helden, Gegner rasten ein), wirkt im Umkreis r.
// Ablauf (s ab F): Einfrieren ab frost, Kerben an jedem Gegner im Kreis ab kerbe (je kerbeAb später), Entladung bei los.
// Der Zauber_Ulti-Clip (Riss Bild 14, Ruck Bild 88) läuft mit tempo so, dass der Ruck genau auf die Entladung fällt.
export const ULTI = { reich: 32, r: 10, nah: 2, frost: 0.32, kerbe: 1.0, kerbeAb: 0.24, los: 2.68, welle: 26, tempo: (88 / 30) / 2.68 };
// Bändigen-Gesten (gesten_magier.glb, 30 Bilder/s, alle starten und enden im Bereit-Stand, Abbruch ab 8 Bildern nach dem Kontakt):
// Stoss (Kontakt Bild 19), Erdblock (19), Peitsche (15), Bodenschlag (23). Je Zauber: ab Bild von, Tempo; der Zauber geht beim
// Kontakt los, also nach (kontakt − von) / 30 / tempo Sekunden (Ziel 0,3 bis 0,5 s nach dem Druck).
export const GESTE = {
  kurz: { clip: 'Geste_Stoss', von: 6, kontakt: 19, tempo: 1.3 },        // linke Maus: Kugel
  laden: { clip: 'Geste_Stoss', von: 0, bis: 13 },                       // gehalten: ausholen und halten
  wurf: { clip: 'Geste_Stoss', von: 15, kontakt: 19, tempo: 1.5 },       // losgelassen: Doppel-Stoß
  q: { clip: 'Geste_Erdblock', von: 6, kontakt: 19, tempo: 1.4 },        // Q (Kette, Gabelblitz, Seuche, Sog, Spitzen)
  e: { clip: 'Geste_Peitsche', von: 3, kontakt: 15, tempo: 1.2 },        // E (Glutring, Faulnebel, Welle, Erdwall)
  sprung: { clip: 'Geste_Bodenschlag', von: 0, bis: 14 },                // Blitzsprung laden
  landung: { clip: 'Geste_Bodenschlag', von: 17, kontakt: 23, tempo: 1.1 },
  ulti: { clip: 'Geste_Bodenschlag', von: 0, bis: 12, kontakt: 23 },     // Arm über dem Kopf halten, beim Ruck auf den Boden
  blutmond: { clip: 'Geste_Bodenschlag', von: 6, kontakt: 23, tempo: 1.3 },
};
// Eigene Zauber-Bewegungen des Magiers (magier_kampf.glb), gleiche Zeiten bis zum Auslösen wie bei den Gesten darüber.
// folge: linke Maus je Element, wechselnd rechte Hand (R), linke Hand (L), beide; der nächste Zauber schließt ab Bild 18 an
const MAGIER = {
  folge: { sonst: [['Magier_K1', 'R'], ['Magier_K2', 'L'], ['Magier_K3', null]], blitz: [['Magier_Funke1', 'R'], ['Magier_Funke2', 'L'], ['Magier_K3', null]],
    wasser: [['Magier_Peitsche1', 'R'], ['Magier_Peitsche2', 'L']], erde: [['Magier_Faust1', 'R'], ['Magier_Faust2', 'L'], ['Magier_Schaufel', 'R']] },
  wurf: { clip: 'Magier_Wurf', von: 0, kontakt: 4, tempo: 1.5 },                             // Kugel zwischen den Händen loslassen
  q: { clip: 'Magier_Ruf', von: 0, kontakt: 10, tempo: 1.08, erholt: 6 },                    // Kette, Gabelblitz, Seuche, Sog: Arme hoch, dann aufs Ziel
  heben: { clip: 'Magier_Heben', von: 0, kontakt: 10, tempo: 1, erholt: 6 },                 // Spitzen, Erdwall: aus dem Boden reißen
  e: { clip: 'Magier_Ring', von: 0, kontakt: 10, tempo: 1, erholt: 7 },                      // Glutring, Faulnebel: sammeln, Arme aufreißen
  welle: { clip: 'Magier_Welle', von: 0, kontakt: 10, tempo: 1, erholt: 7 },
  sprung: { clip: 'Magier_Sprung', von: 0, bis: 20 },
  landung: { clip: 'Magier_Landung', von: 0, kontakt: 6, tempo: 1.1 },
  ulti: { clip: 'Magier_Ulti', kontakt: 80 },                                                // läuft durch: Boden, Himmel, Schlag beim Ruck
  blutmond: { clip: 'Magier_Blutmond', von: 0, kontakt: 4, tempo: 1 },
};
const ERHOLT = 8;   // Bilder nach dem Kontakt, ab denen die Geste abgebrochen werden darf
// Buch am Gürtel: geschlossenes Buch (Blender 03.12.) links an der Hüfte unter dem Gürtel, Deckel nach außen, Rücken nach hinten,
// unten 10° nach hinten und 6° vom Körper weg. Lage/Drehung im Halter des Rahmens Hips (aus dem Bereit-Stand ausgerechnet).
export const GUERTEL = { modell: 'buch_guertel', rahmen: 'Hips', lage: [0.219, 0.103, 0.084], dreh: [0.401, -0.06, -1.324], groesse: 0.72 };

// Schaden 08.12. gesenkt (war zu hoch). Nahkampf: Hiebfolge je Waffe. clip, ende (zurück in die Garde, wenn kein weiterer Klick kommt), Tempo,
// Kontakte (Clip-Sekunden aus den Treffer-Bildern von Blender), Reichweite, halber Bogen (rad).
// Der Schritt nach vorn kommt aus dem Clip selbst (extras.wurzel), so rutscht die Figur nicht.
// Je Schritt mehrere Varianten (nahkampf_varianten.glb, _1 = bisheriger Clip); das Spiel wählt zufällig, nie zweimal dieselbe hintereinander.
// Nach Variante v folgt immer deren eigenes Ende (Hieb<n>_Ende_<v>).
const H = (clip, ende, tempo, t, schaden, mehr = {}) => ({ clip, ende, tempo, kontakte: [{ t: t / 30, schaden, wucht: mehr.wucht }], reichweite: mehr.reichweite ?? 2.2, bogen: mehr.bogen ?? 1.0 });
export const ANGRIFFE = {
  schwert: [
    [H('Schwert_Hieb1_1', 'Schwert_Hieb1_Ende_1', 1.2, 16, 10), H('Schwert_Hieb1_2', 'Schwert_Hieb1_Ende_2', 1.15, 12, 10, { reichweite: 2.3 })],
    [H('Schwert_Hieb2_1', 'Schwert_Hieb2_Ende_1', 1.2, 11, 11, { bogen: 1.1 }), H('Schwert_Hieb2_2', 'Schwert_Hieb2_Ende_2', 1.15, 6, 11, { bogen: 1.1, reichweite: 2.3 }),
      H('Schwert_Hieb2_3', 'Schwert_Hieb2_Ende_3', 1.15, 8, 11, { bogen: 1.0 })],
    [H('Schwert_Hieb3_1', null, 1.15, 13, 16, { wucht: 0.9, reichweite: 2.4, bogen: 1.5 }), H('Schwert_Hieb3_2', null, 1.1, 11, 16, { wucht: 0.95, reichweite: 2.4, bogen: 1.4 }),
      H('Schwert_Hieb3_3', null, 1.1, 7, 16, { wucht: 0.9, reichweite: 2.7, bogen: 1.2 })],
  ],
  hammer: [
    [H('Hammer_Hieb1_1', 'Hammer_Hieb1_Ende_1', 1.05, 11, 13, { wucht: 0.7, reichweite: 2.4, bogen: 1.1 }), H('Hammer_Hieb1_2', 'Hammer_Hieb1_Ende_2', 1.05, 14, 14, { wucht: 0.75, reichweite: 2.4, bogen: 1.0 }),
      H('Hammer_Hieb1_3', 'Hammer_Hieb1_Ende_3', 1.1, 20, 15, { wucht: 0.85, reichweite: 2.5, bogen: 0.9 })],
    [H('Hammer_Hieb2_1', 'Hammer_Hieb2_Ende_1', 1.0, 8, 16, { wucht: 0.85, reichweite: 2.4, bogen: 0.9 })],
    [H('Hammer_Hieb3_1', null, 1.05, 25, 22, { wucht: 1.0, reichweite: 2.6, bogen: 1.6 })],
  ],
};
// Gehalten: ausholen (Schwert tief nach hinten, Hammer hoch), aufladen; die Waffe wächst und glüht im Element.
// Loslassen, Schwert: waagerechter Rundschlag aus der tiefen Ausholhaltung (Schwert_Hieb2_2: Bild 3 halten, Kontakt Bild 7),
// Fächer an der Klinge und eine Sichel, die bis an den Rand der Fläche fliegt (klingenbild.rundschlag), trifft alle im Bogen vor der Figur
// (Fläche, Schaden, Größe nach Ladung).
// Der Schlag von oben bleibt beim dritten Hieb der Folge. Hammer: Hieb3 weiter, Aufschlag am Boden.
const LADEN = {
  schwert: { clip: 'Schwert_Hieb2_2', von: 2 / 30, halt: 3 / 30, kontakt: 7 / 30, bis: 14 / 30, spitze: 0.88, rund: true, ein: 0.16,
    schaden: l => Math.round(30 + 35 * l), wucht: l => 0.85 + l * 0.45, flaeche: l => 2.8 + l * 2.2, gross: l => 1 + 0.75 * l,
    tempo: 0.9, reichweite: 2.6, bogen: 1.3 },
  hammer: { clip: 'Hammer_Hieb3', halt: 17 / 30, kontakt: 25 / 30, bis: 63 / 30, spitze: 0.7,
    schaden: l => Math.round(20 + 25 * l), wucht: l => 0.7 + l * 0.5, flaeche: l => l >= 0.3 ? 1.6 + l * 1.6 : 0, gross: l => 1 + 0.45 * l,
    tempo: 1.1, reichweite: 2.6, bogen: 1.4 },
};
// Krieger mit den Clips aus aufladen_v2.glb: Krieger_Laden holt über die ganze Ladezeit aus (54 Bilder = 1,8 s = LADEN_NAH),
// danach Krieger_Laden_Voll als Schleife; Loslassen = Krieger_Rundschlag (Schritt 0,3 m aus dem Clip, Kontakt etwa Bild 10).
// Die Clips schließen Bild auf Bild aneinander (Laden Ende = Voll Bild 0 = Rundschlag Bild 0), deshalb ohne Überblendung.
// frei: ab hier ist der Schlag vorbei (der Rest des Clips führt zurück in die Garde, Laufen geht schon)
// Rückmeldung 11.12.: Loslassen muss sofort schlagen: ab Bild 2 und schneller, Kontakt nach 0,16 s (vorher 0,30 s)
LADEN.schwert.neu = { ...LADEN.schwert, clip: 'Krieger_Laden', von: 0, halt: null, ladeTempo: 1, ein: 0.12, voll: 'Krieger_Laden_Voll', tempo: 1.7,
  schlag: { clip: 'Krieger_Rundschlag', von: 2 / 30, kontakt: 10 / 30, bis: null, direkt: true, frei: 26 / 30 } };

// Anteil des Ausschwungs (_Ende), der läuft, bevor ein gepufferter Klick den nächsten Hieb startet
const AUS_FENSTER = 0.5;
// Aufgeladenes Schwert, in der Luft losgelassen: Schlag von oben (Kontakt Bild 13)
const LUFT_SCHLAG = { clip: 'Schwert_Hieb3_1', von: 5 / 30, kontakt: 13 / 30, bis: null };
// Mit krieger_kampf.glb: eigener Schlag von oben aus dem Sprung (Kontakt Bild 8)
const LUFT_SCHLAG_NEU = { clip: 'Schwert_Luft', von: 0, kontakt: 8 / 30, bis: null };
const LUFT_HIEB = H('Schwert_Luft', null, 1.1, 8, 16, { wucht: 0.9, reichweite: 2.4, bogen: 1.4 });

export class Waffen {
  constructor({ held, steuerung, kam, welt, kapsel, effekte, gezeichnet, puppen, zahlen, zauberbild }) {
    held.adern ??= { kraft: 0, weg: 0.1, puls: 0 };   // glühende Adern beim Zaubern (koerperglut.js)
    Object.assign(this, { held, steuerung, kam, welt, kapsel, effekte, gezeichnet, puppen, zahlen, zauberbild });
    this.cd = { q: 0, e: 0 }; this.locker = new Locker();
    this.ulti = /[?&]karte=(?!elbfurt)/.test(location.search) ? 1 : 0;   // lädt durch Schaden; nur auf dem Testgelände gleich voll
    this.braende = [];
    this.wartet = null;       // Taste zu früh gedrückt (Kreis blinkt kurz)
    this.erlaubt = WAFFEN.map((_, i) => i);
    this.klasse = 'alle';
    this.LADEN_NAH = LADEN_NAH;   // für klassen.js ladenMit
    this.wahl = 0;
    this.geschosse = [];
    this.stopp = 0;           // Treffer-Stopp (s): Figur und Puppen laufen dann fast stehend
    this.laden = {};          // Nachladen je Schusswaffe (s übrig)
    this.ladeGesamt = {};
    this.angriff = null;      // laufender Nahkampf-Angriff oder Schuss
    this.zauberNun = null;    // laufender Zauber
    this.ultiNun = null;      // laufende Ulti (Einfrieren, Kamerafahrt, Entladung)
    this.gefroren = false;    // Welt steht (Gegner, Puppen, Geschosse, Teilchen der Welt)
    this.frost = 0;           // 0..1 für das Nachbild (fahle Welt)
    this.druck = null;        // linke Maus gedrückt seit (s)
    this.puffer = 0;          // Klick während eines Hiebs: nächster Hieb folgt
    this.folge = 0;           // Nummer in der Hiebfolge
    this.folgeZeit = 0;
    this.zielenZeit = 0;      // kurzes Anheben zum Schuss aus der Hüfte
    this.schussWunsch = false;
    this.ladung = 0;          // Aufladen (Hammer, Feuerball) 0..1
    this.abklingen = 0;
    this.E = AKTIV.E;         // Element-Blatt (Farben, Zustand, Zauber je Taste)
    this.element = AKTIV.id;
    this.weltZeit = 0;        // läuft nicht im Einfrieren (Ladung, Betäubung, verzögerte Treffer)
    this.zeit = new Zeitvertrag();   // Zeit-Vertrag: Uhren und Einfrier-Instanzen (zeit.js)
    this.fremdSteht = false; this.fremdFrost = 0;
    this.spaet = [];          // verzögerte Schritte in Welt-Zeit
    this.kugeln = [];         // fliegende Kugelblitze
    this.wolken = [];         // Gaswolken (Pesthauch): wer darin steht, bekommt Stapel
    this.laeufe = [];         // Abläufe je Bild in Welt-Zeit (Schwarzwasser: Sog zieht, Welle rollt); fn(dW) → false = fertig
    this.waelle = [];         // Erdwälle (Grabeserde): feste Quader, die Gegner aufhalten; eigene Schüsse und Strahlen gehen durch
    this.wallH = new Set();   // Collider-Handles der Wälle
    this._brust = V();
    this.fk = new Faehigkeiten(this);   // Q, E, R und Ulti der Klasse (klassen.js)
  }

  // Element (zum Testen in der Pause; später bei der Heldenerschaffung gewürfelt): Bild und Zauber folgen sofort
  elementSetzen(id) {
    this.E = elementAktiv(id); this.element = AKTIV.id;
    const z = this.zauberNun;
    if (z && z.art !== 'ulti') {
      if (z.kugel) z.kugel.weg = true;
      if (z.hand) z.hand.weg = true;
      this.zauberNun = null; this.held.einmalStop(); this.held.huelle.visible = true; this.ladung = 0;
    }
    this.zauberbild.elementSetzen(this.element);
    if (this.schweif) this.schweif.farbe(this.waffe.schweif ? this.E.schweif : '#ffffff');
    for (const t of this.puppen.liste) { t.ladung = 0; t.ueberladen = false; this.ladungBild(t); this.giftWeg(t); this.nassWeg(t); this.erdeWeg(t); }
    this.wallWeg(); this.fk.we.leeren();
    for (const w of this.wolken) w.W.weg = true;
    this.wolken = [];
  }
  get blitzArt() { return this.E.art === 'blitz'; }
  get giftArt() { return this.E.art === 'gift'; }
  brustF() { return { folgen: () => this.steuerung.fuss.clone().setY(this.steuerung.fuss.y + 1.3) }; }
  get blutArt() { return this.E.zustand?.art === 'blutung'; }   // Blut: Bilder wie Feuer (art 'feuer'), eigene Mechanik
  get wasserArt() { return this.E.art === 'wasser'; }
  get erdArt() { return this.E.art === 'erde'; }
  brust() { return this._brust.copy(this.steuerung.fuss).setY(this.steuerung.fuss.y + 1.15); }

  // alle: auch Waffen, die keine Klasse mehr trägt (nur zum Testen auf der Lichtung)
  async laden_(loader, alle = false) {
    const liste = WAFFEN.filter(w => alle || Object.values(KLASSEN).some(K => !K.test && K.waffen.includes(w.name)));
    const dateien = liste.map(w => loader.loadAsync(MODELLE + w.modell + '.glb').then(g => ({ g }), e => ({ e })));   // alle zugleich holen
    for (const [i, w] of liste.entries()) {
      try {
        const { g, e } = await dateien[i]; if (e) throw e;
        w.obj = g.scene;
        this.held.waffeAn(w.name, w.obj, w.rahmen);
      } catch (e) { console.warn('Waffe fehlt', w.modell, e); }
    }
    // Bändigen-Gesten (15.12.): der Magier zaubert mit beiden Händen und ganzem Körper, das Buch hängt am Gürtel.
    // Nur wenn gesten_magier.glb geladen ist, sonst bleibt alles beim Buch in der Hand.
    // Das Buch am Gürtel ist ein eigenes, geschlossenes Modell in einer Hülle (Größe der Hülle bleibt 1, die setzt waehlen zurück).
    // Der Hüft-Halter wird der Halter der Waffe, so führt umhaengen() ohne Rahmen auch zurück an den Gürtel.
    const buch = WAFFEN.find(w => w.name === 'buch'), alt = this.held.waffen.buch;
    if (buch?.obj && alt && this.held.hat('Geste_Stoss') && this.held.hat('Baendigen_Bereit')) {
      const huelle = new T.Group(), halter = this.held.halterBauen(GUERTEL.rahmen);
      try {
        const innen = (await loader.loadAsync(MODELLE + GUERTEL.modell + '.glb')).scene;
        innen.position.fromArray(GUERTEL.lage); innen.rotation.set(...GUERTEL.dreh); innen.scale.setScalar(GUERTEL.groesse); innen.name = 'guertelbuch';   // HueftHand (gewehrhand.js) führt die linke Hand daran vorbei
        innen.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        huelle.add(innen);
      } catch (e) { console.warn('Buch am Gürtel fehlt', e); }
      if (halter) {
        alt.halter.remove(alt.obj); alt.halter.visible = false;
        halter.add(huelle); halter.visible = false;
        this.held.waffen.buch = { obj: huelle, halter, neben: {} };
        buch.obj = huelle;
        const bereit = this.held.hat('Magier_Bereit') ? 'Magier_Bereit' : 'Baendigen_Bereit';
        Object.assign(buch, { haltung: { name: bereit, schleife: true, nurStand: true, voll: bereit === 'Magier_Bereit' }, ziel: bereit, buchArm: false, guertel: true });
      }
    }
    // Klingen-Schweif aus schwarzem Feuer (gleiche Schnittstelle wie effekte.schweif)
    this.schweif = this.zauberbild.schweif?.() || this.effekte.schweif('#ffffff');
    this.waehlen(this.erlaubt[0], true);
  }

  // Klasse: legt fest, welche Waffen in der Leiste liegen (Tasten 1, 2, … der Reihe nach)
  // waffe: die gewählte Waffe aus dem Pool (Heldenwahl); ohne liegt der ganze Pool in der Leiste
  klasseSetzen(k, waffe = null) {
    if (!KLASSEN[k]) return;
    this.fk.zuruecksetzen();
    if (this.zauberNun?.kugel) this.zauberNun.kugel.weg = true;
    if (this.zauberNun?.hand) this.zauberNun.hand.weg = true;
    this.angriff = null; this.zauberNun = null; this.held.einmalStop(); this.schweif && (this.schweif.an = false);
    this.klasse = k;
    const pool = waffe && KLASSEN[k].waffen.includes(waffe) ? [waffe] : KLASSEN[k].waffen;
    this.erlaubt = pool.map(n => WAFFEN.findIndex(w => w.name === n)).filter(i => i >= 0);
    if (this.schweif) this.waehlen(this.erlaubt[0], true);
  }

  get waffe() { return WAFFEN[this.wahl]; }
  // Buch mit Bändigen-Gesten (gesten_magier.glb geladen): Zauber mit beiden Händen statt der Buch-Clips
  get gesten() { return !!this.waffe?.guertel; }
  // Eigene Zauber-Bewegungen (magier_kampf.glb geladen)
  get magierNeu() { return this.gesten && this.held.hat('Magier_Bereit'); }
  // Bewegung zu einem Zauber: neue Clips, sonst die Gesten, ohne Gürtelbuch null
  geste(k) {
    if (!this.gesten) return null;
    // Ulti: jedes Element hat seine eigene Bewegung, alle mit derselben Entladung (Bild 80)
    const eigen = k === 'ulti' && this.magierNeu && 'Magier_Ulti_' + this.zauberbild.elementKennung();
    if (eigen && this.held.hat(eigen)) return { ...MAGIER.ulti, clip: eigen };
    return (this.magierNeu && MAGIER[k]) || GESTE[k] || null;
  }
  // Linke Maus: rechte Hand, linke Hand, beide (je Element eigene); nach einer Pause beginnt die Folge von vorn
  kurzGeste() {
    this.handSeite = null;
    if (!this.magierNeu) return this.gesten ? GESTE.kurz : null;
    const F = MAGIER.folge[this.E.art] || MAGIER.folge.sonst, seit = this.weltZeit - (this.zauberFolgeAb ?? -9);
    this.zauberFolge = seit < 1.1 ? ((this.zauberFolge ?? -1) + 1) % F.length : 0; this.zauberFolgeAb = this.weltZeit;
    const [clip, seite] = F[this.zauberFolge]; this.handSeite = seite;
    return { clip, von: 0, kontakt: 10, tempo: 1, ein: this.zauberFolge && seit < 0.75 ? 0.05 : 0.1 };
  }
  // Zauberhand: mit Gesten die Mitte zwischen beiden Händen (oder die Hand, die gerade zaubert), sonst die rechte Hand
  zauberHand() {
    const h = this.held;
    if (this.gesten && this.handSeite) { const p = h.punkt('Middle1' + this.handSeite); if (p) return p; }
    if (this.gesten) { const l = h.punkt('Middle1L'), r = h.punkt('Middle1R'); if (l && r) return l.add(r).multiplyScalar(0.5); }
    return h.punkt('Middle1R') || this.steuerung.fuss.clone().setY(this.steuerung.fuss.y + 1.4);
  }
  get beschaeftigt() { return !!(this.angriff || this.zauberNun || this.fk.nun || this.fk.ultiNun); }

  waehlen(i, sofort = false) {
    // Nachladen darf man abbrechen (die Waffe lädt im Hintergrund fertig), alles andere läuft erst zu Ende
    const sperre = this.zauberNun || (this.angriff && this.angriff.art !== 'laden' && !this.angriff.aus);
    if (!WAFFEN[i] || (!sofort && (sperre || i === this.wahl || !this.erlaubt.includes(i)))) return;
    if (this.angriff?.art === 'laden' || this.angriff?.aus) { this.held.einmalStop(); this.held.umhaengen(this.waffe.name); this.angriff = null; }
    this.wahl = i;
    for (const ws of Object.values(this.held.waffen || {})) ws.obj?.scale.setScalar(1);
    this.gross = null;
    const w = this.waffe;
    if (Object.values(KLASSEN_BEWEGUNG).some(k => k[w.name])) {
      const std = w.std ||= { gang: w.gang, haltung: w.haltung }, k = KLASSEN_BEWEGUNG[this.klasse]?.[w.name];
      w.gang = k && this.held.hat(k.gang.laufen) ? k.gang : std.gang;
      w.haltung = k && this.held.hat(k.haltung.name) ? k.haltung : std.haltung;
    }
    this.held.waffeZeigen([w.name]);
    this.held.gangSetzen(w.gang);
    this.held.halte(w.haltung?.name || null, w.haltung || {});
    this.held.buchArm = !!w.buchArm;
    if (w.name === 'buch' && !sofort) toene.spiele('buch_auf', { nach: 0.2 });
    this.held.zielKorrektur = null;
    this.schweif.farbe(w.schweif ? this.E.schweif : '#ffffff');
    this.druck = null; this.ladung = 0; this.schussWunsch = false; this.puffer = 0; this.folge = 0; this.ladeVor = this.ladeTipp = false;
  }

  // ---------- Zielen über das Fadenkreuz ----------
  // Strahl aus der Kamera durch die Bildmitte: Punkt in der Welt (oder auf einer Puppe), höchstens max Meter
  zielpunkt(max = 120) {
    const k = this.kam.k;
    const a = k.position.clone(), r = V(0, 0, -1).applyQuaternion(k.quaternion);
    // Erst ab Höhe der Figur zählen, sonst trifft der Strahl Dinge zwischen Kamera und Held
    const vor = Math.max(0, a.distanceTo(this.steuerung.fuss) - 1.6);
    a.addScaledVector(r, vor);
    const h = this.strahl(a, r, max);
    return { punkt: a.addScaledVector(r, h ? h.t : max), richtung: r, info: h?.info || null, traf: !!h };
  }
  // Fadenkreuz-Punkt mindestens min m vor dem Abschuss (entlang der Kamera). Steht ein Ziel dicht neben dem Helden, läge der
  // Punkt sonst neben oder hinter der Mündung: die Richtung kippt, die Brust dreht hin und her und der Schuss geht seitwärts.
  vorAb(ziel, von, min = 4) {
    const d = ziel.punkt.clone().sub(von).dot(ziel.richtung);
    if (d < min) ziel.punkt.addScaledVector(ziel.richtung, min - d);
    return ziel;
  }
  // Schuss aus nächster Nähe (Mündung m, ziel = zielpunkt()): Liegt der Gegner unter dem Fadenkreuz näher als min vor der Mündung,
  // zielt vorAb an ihm vorbei; dann trifft der Schuss genau die Stelle unter dem Fadenkreuz. Sonst zählt ein Gegner zwischen Körper
  // und Mündung (Strahl von der Achse des Helden auf Höhe der Mündung). null = normaler Schuss ab der Mündung
  naherTreffer(ziel, m, min = 4) {
    const a = this.steuerung.fuss.clone().setY(m.y);
    if (ziel.info && ziel.punkt.clone().sub(m).dot(ziel.richtung) < min) {
      const d = ziel.punkt.clone().sub(a), l = d.length();
      if (l < 0.3 || !this.strahl(a, d.divideScalar(l), l - 0.2, true)) return { info: ziel.info, punkt: ziel.punkt.clone(), t: l };
    }
    const d = m.clone().sub(a), l = d.length();
    if (l < 0.3) return null;
    const h = this.strahl(a, d.divideScalar(l), l);
    return h?.info ? { info: h.info, punkt: a.addScaledVector(d, h.t), t: h.t } : null;
  }
  // Zauber auf einen Gegner, an dem die Hand p schon vorbei oder in dem sie schon drin ist: Start am Körper statt an der Hand
  ausDerBrust(p, ziel) {
    const f = this.steuerung.fuss, r = ziel.punkt.clone().sub(f).setY(0), l = r.length();
    if (l < 0.05) return;
    r.divideScalar(l);
    if ((p.x - f.x) * r.x + (p.z - f.z) * r.z > l - 0.3) p.set(f.x + r.x * Math.min(0.2, l), p.y, f.z + r.z * Math.min(0.2, l));
  }
  // Fadenkreuz blockiert: liegt zwischen Abschuss (Mündung oder Hand) und Fadenkreuz-Punkt eine Wand, endet der Schuss dort.
  // Gibt die Bildschirm-Stelle (px) dieses Endpunkts zurück, sonst null. Je Bild ein Strahl, nur Fernkampf und Zauber.
  blockPunkt(breite, hoehe) {
    const w = this.waffe;
    if (!w || w.art === 'nah' || this.kam.kino) return null;
    const h = this.held, mu = h.waffen[w.name]?.obj.getObjectByName('muendung'), s = this.steuerung;
    const von = mu ? mu.getWorldPosition(V()) : (h.punkt('Middle1R') || s.fuss.clone().setY(s.fuss.y + 1.4));
    const z = this.vorAb(this.zielpunkt(60), von, w.art === 'fern' ? 4 : 2.5);
    const d = z.punkt.clone().sub(von), l = d.length();
    if (l < 0.8) return null;
    d.divideScalar(l);
    const wand = this.strahl(von, d, l, true);
    // Nur zeigen, wenn die Wand deutlich vor dem Ziel liegt: streift die Linie nur den Boden kurz vor dem Zielpunkt
    // (Hügel, unebener Boden), ist das kein echtes Hindernis (Rückmeldung 09.12.: „was ist dieses X“)
    if (!wand || wand.t > l - Math.max(2.5, l * 0.15)) return null;
    const b = von.addScaledVector(d, wand.t).project(this.kam.k);
    if (b.z > 1) return null;
    return { x: (b.x * 0.5 + 0.5) * breite, y: (0.5 - b.y * 0.5) * hoehe };
  }
  // Rapier-Strahl, ohne den Helden. Gibt { t, info } (info: Puppe und Teil) oder null. nurWelt: Puppen zählen nicht.
  // gruppen: Filter der Abfrage (boden(): NUR_WELT, sonst lagen Risse und Brandflecken auf Köpfen von Gegnern und Leuten)
  strahl(a, r, max, nurWelt = false, gruppen = undefined) {
    const ray = new R.Ray({ x: a.x, y: a.y, z: a.z }, { x: r.x, y: r.y, z: r.z });
    const w = this.wallH.size ? this.wallH : null;
    const pred = nurWelt ? (c => !this.puppen.handles.has(c.handle) && !(w && w.has(c.handle))) : w ? (c => !w.has(c.handle)) : undefined;
    const h = this.welt.castRayAndGetNormal(ray, max, true, undefined, gruppen, this.kapsel.collider, undefined, pred);
    if (!h) return null;
    return { t: h.timeOfImpact, normal: h.normal, info: this.puppen.handles.get(h.collider.handle, a.clone().addScaledVector(r, h.timeOfImpact)) || null };
  }

  // ---------- Treffer ----------
  // bild: 'kit' = Treffer der Klassen-Kits (kitTreffer: Feuer ohne Ball und ohne Aufleuchten); reaktion: leicht, schwer, um, keine
  // stapel (Pesthauch): Gift-Stapel dieses Treffers; ohne Angabe gibt jeder Zauber- und Kit-Treffer einen, Gift-Schaden selbst keinen
  // nass (Schwarzwasser): macht durchnässt; ohne Angabe jeder Zauber- und Kit-Treffer. liegen: so lange am Boden, wenn er umfällt
  // erde (Grabeserde): erschüttert; ohne Angabe jeder Zauber- und Kit-Treffer. kippen: ein schwerer Treffer wirft Erschütterte um
  treffer(puppe, schaden, { krit = false, punkt = null, richtung = V(0, 0, 1), wucht = 0.5, art = 'hieb', bild = null, reaktion = null, stapel = null, nass = null, liegen = null, erde = null, kippen = true } = {}) {
    const p = punkt || puppe.rumpf.clone();
    // Brand-Spuren am Körper (E1): Zauber zünden an, Brand am Boden hält es am Glühen (Kruste nur im Feuer, sonst leicht dunkler)
    if (art === 'zauber' || art === 'brand') puppe.verkohlen?.brennen(art === 'brand' ? 1.2 : 2.5);
    const mk = this.fk.mal(puppe, art);   // Buffs, Marken, Zonen, nächster Treffer
    if (mk.m !== 1) schaden = mk.deckel ? Math.max(schaden, Math.min(Math.round(schaden * mk.m), mk.deckel)) : Math.round(schaden * mk.m);
    schaden = this.fk.mehr(schaden, puppe, art);   // Talente und Ausrüstung
    krit = krit || mk.krit;
    // Grabeserde: Erschütterte nehmen bonus mehr Schaden; ein Treffer ab schwer wirft sie um (Hauptmann × boss), danach kurz Schutz
    let erdUm = false;
    if (this.erdArt && art !== 'brand' && this.istErschuettert(puppe)) {
      const Z = this.E.zustand;
      schaden = this.fk.deckeln(schaden, schaden * (1 + Z.bonus));
      if (kippen && schaden >= Z.schwer && reaktion !== 'keine' && reaktion !== 'um' && this.umFrei(puppe)) {
        erdUm = true; reaktion = 'um'; liegen = Z.umwerfen * (puppe.w?.standhaft ? Z.boss : 1); puppe.umSchutz = this.weltZeit + liegen + 1.5;
      }
    }
    const zahl = Math.round(schaden * (puppe.w?.eigen?.faktor(puppe.gruppe, puppe, { richtung, punkt, krit, reaktion }) ?? 1)); if (zahl > 0) this.zahlen.zeige(p, zahl, { krit });
    // Wasser leuchtet nicht: getroffene Körper nur schwach (die Kante ist hellgrau, voll wirkte es angemalt); Erde gar nicht
    const blitz = this.E.art === 'blitz', leuchten = art === 'gift' ? 0.2 : bild === 'kit' ? (blitz ? 0.35 : 0) : this.wasserArt || this.blutArt ? 0.25 : this.erdArt ? 0 : 1;
    this.puppen.stoss(puppe, richtung, reaktion === 'um' ? Math.max(wucht, 1.4) : wucht, leuchten);
    const folge = this.puppen.schaden?.(puppe, schaden, { richtung, punkt, wucht, krit, art, reaktion, leuchten, liegen });
    this.beiSchaden?.(puppe, schaden, folge);
    if (art !== 'brand' && art !== 'gift') this.beiTreffer?.(puppe, folge);
    if (!this.ultiNun && !this.fk.ultiNun) this.ulti = Math.min(1, this.ulti + schaden / ULTI_SCHADEN * (this.fk.K?.ultiLaden ?? 1) * (1 + this.fk.gaben.wert('ulti')));
    this.fk.nachTreffer(puppe, schaden, art, folge);
    if (this.blutArt && art !== 'blut' && art !== 'brand') this.blutTreffer(puppe, schaden);
    if (this.giftArt && art !== 'gift') {
      const n = stapel ?? (art === 'zauber' || bild === 'kit' || this.fk.we.haftet(art) ? 1 : 0);
      if (puppe.tot) this.giftTod(puppe, n); else if (n > 0) this.stapelGeben(puppe, n);
    }
    if (this.wasserArt) { if (puppe.tot) this.nassWeg(puppe); else if (nass ?? (art === 'zauber' || bild === 'kit' || this.fk.we.haftet(art))) this.nassMachen(puppe); }
    if (this.erdArt) {
      if (puppe.tot) this.erdeWeg(puppe);
      else {
        if (erde ?? (art === 'zauber' || bild === 'kit')) this.erschuettern(puppe);
        if (erdUm && puppe.w) this.spaeter(0.45, () => this.zauberbild.hinfallen(puppe.p.clone(), { st: 1 }));
      }
    }
    this.fk.we.anTreffer(puppe, schaden, art, { bild, folge });   // Krieger, Schurke, Schütze: was das Element am Getroffenen tut (waffenelement.js)
    // Stoff statt Plättchen: Puppe = Leinenstaub + Strohfasern, Gegner = Staub aus der Kleidung
    if (art === 'hieb' || art === 'schuss') this.zauberbild.trefferStoff(p, richtung, (art === 'schuss' ? 0.4 : 0.6) + wucht * 0.6, { puppe: !puppe.art });
    if (bild === 'kit') { const st = 0.6 + wucht * 0.5 + (krit ? 0.3 : 0); this.zauberbild.kitTreffer({ folgen: () => puppe.rumpf.clone() }, richtung, st, { schwer: reaktion !== 'leicht' }); }
    // Schwarzes Feuer: Tintenstoß aus Ruß und karmesin Funken in Schlagrichtung (Nahkampf und Schüsse; Zauber haben ihr eigenes Bild)
    else if (art === 'hieb' || art === 'schuss') this.zauberbild.treffer(p, richtung, (art === 'schuss' ? 0.5 : 0.6) + wucht * 0.6 + (krit ? 0.3 : 0));
    this.zaehler = (this.zaehler || 0) + 1;
  }

  // ---------- Bild für Bild ----------
  // dt: echte Zeit. Während des Treffer-Stopps laufen Angriffe (wie Figur und Puppen) fast stehend.
  bild(dt, e) {
    this.zeit.schritt();
    const dtA = this.stopp > 0 ? dt * STOPP : dt;
    this.stopp = Math.max(0, this.stopp - dt);
    for (const k of Object.keys(this.laden)) this.laden[k] = Math.max(0, this.laden[k] - dtA);
    this.abklingen = Math.max(0, this.abklingen - dt);
    this.puffer = Math.max(0, this.puffer - dt);
    this.folgeZeit = Math.max(0, this.folgeZeit - dt);
    if (this.erlaubt.length > 1) for (let i = 0; i < this.erlaubt.length; i++) if (e.neu('Digit' + (i + 1))) this.waehlen(this.erlaubt[i]);
    this.cd.q = Math.max(0, this.cd.q - dt); this.cd.e = Math.max(0, this.cd.e - dt);
    // Welt-Zeit (steht im Einfrieren): verzögerte Treffer, Kugelblitze, Ladung und Betäubung
    const dW = this.gefroren ? 0 : dt;
    this.weltZeit += dW;
    if (this.spaet.length) { const jetzt = this.spaet.filter(x => x.t <= this.weltZeit); if (jetzt.length) { this.spaet = this.spaet.filter(x => x.t > this.weltZeit); for (const x of jetzt) x.fn(); } }
    if (this.laeufe.length && dW > 0) this.laeufe = this.laeufe.filter(fn => fn(dW) !== false);
    if (this.waelle.length) this.waelle = this.waelle.filter(w => { if (this.weltZeit < w.bis && !w.h.weg) return true; this.wallAbbau(w); return false; });
    this.kugelnBild(dW);
    this.blitzZustand(dW);
    this.toteAufraeumen(); this.giftZustand(dW); this.blutZustand(dW);
    if (this.blutArt) this.blutPreis();
    if (this.wartet) { this.wartet.t -= dt; if (this.wartet.t <= 0) this.wartet = null; }

    const w = this.waffe;
    const links = e.taste('Maus0'), rechts = e.taste('Maus2');
    const gedrueckt = e.neu('Maus0'), losgelassen = !!e.los?.('Maus0');
    if (gedrueckt) this.druck = 0;
    else if (this.druck != null && links) this.druck += dt;
    this.locker.bild(dt, this, !!(links || rechts || gedrueckt || this.druck != null || this.angriff || this.zauberNun || this.fk.nun || this.ultiNun || this.fk.ultiNun), !!this.imKampf?.());
    this.steuerung.kampf = !this.locker.an;

    const s = this.steuerung;
    s.mod.tempo = 1; s.mod.blick = null; s.mod.schub = 0; s.mod.weg = 0; s.mod.locker = false;
    this.kam.ziel = 0; this.kam.bremse = 1;   // Zielhilfe setzt die Bremse jedes Bild neu
    // Fähigkeiten der Klasse (Q, E, R, Ulti) zuerst; solange eine läuft, ruht die Waffe
    // Fähigkeiten mit Waffen-Clips (Sturmschritt, Klingenwelle, Wuchtschlag): Schweif, solange die Klinge schnell schwingt
    if (this.fk.bild(dt, e)) { this.schweif && (this.schweif.an = this.schwungSchweif(w, dtA)); }
    else if (w.art === 'nah') this.nahkampf(dtA, w, links, gedrueckt, losgelassen);
    else if (w.art === 'fern') this.fernkampf(dtA, w, rechts, gedrueckt, links, losgelassen);
    else this.zauber(dtA, w, links, rechts, gedrueckt, losgelassen, e);
    if (losgelassen) this.druck = null;

    this.ultiBild(dt);
    this.fremdBild(dt);
    this.groesseBild(dt);
    // Kamerafahrt der Ulti nach dem Wirken: Laufen oder Angreifen holt die Kamera zurück
    if (this.kam.kino?.frei && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Maus0', 'Maus2'].some(k => e.taste(k))) this.kam.kinoEnde();
    this.geschosseBild(this.gefroren ? 0 : dt);
    this.braendeBild(this.gefroren ? 0 : dtA);
    s.mod.tempo *= this.fk.laufMal;
  }

  // Je Bild (nicht je Schritt): Geschosse zwischen den letzten zwei Schritten zeigen, Schweif an der Klinge, Wackeln
  nachher(dt, alpha = 1) {
    for (const g of this.geschosse) g.pz.lerpVectors(g.pAlt, g.p, alpha);
    const w = this.waffe;
    if (this.schweif) {
      const ws = this.held.waffen[w.name];
      // Lage auch, wenn der Schweif gerade aus ist (er läuft dann kurz nach und blendet aus); nicht im Ansturm (würde über die Strecke schmieren)
      if (ws && w.klinge && ws.obj.visible && (this.schweif.an || !this.steuerung.dash)) {
        ws.obj.updateWorldMatrix(true, false);
        this.schweif.lage(ws.obj.localToWorld(V(0, 0, w.klinge[0])), ws.obj.localToWorld(V(0, 0, w.klinge[1])));
      }
      this.schweif.bild(dt);
    }
    this.kam.wackeln = this.effekte.wackeln;
  }

  // locker (Fernkampf, Zauber): im Stand nimmt der Oberkörper kleine Abweichungen, die Beine drehen erst bei größerem Winkel nach
  blickNachKamera(locker = false) { this.steuerung.mod.blick = this.kam.gier + Math.PI; this.steuerung.mod.locker = locker; }

  // ---------- Nahkampf ----------
  // Klick: Hieb 1, weitere Klicks während eines Hiebs: Hieb 2 und 3 schließen nahtlos an (jeder beginnt in der Endpose des vorigen),
  // ohne Klick führt das _Ende zurück in die Garde. Gehalten: Schwert springt mit schwerem Hieb, Hammer holt aus und lädt.
  nahkampf(dt, w, links, gedrueckt, losgelassen) {
    const h = this.held, an = this.angriff;
    if (an) {
      this.blickNachKamera();
      this.steuerung.mod.tempo = an.lauf ?? 0.6;
      if (an.laden) { this.schweif.an = false; this._swAlt = null; return this.aufladen(dt, w, an, links); }
      // Ausschwung (_Ende): läuft mindestens bis zum Kombo-Fenster; ein Klick davor wird nur gepuffert, dann folgt der nächste Hieb
      if (an.aus) {
        an.t += dt; this.schweif.an = false;
        if (losgelassen && this.druck != null && this.druck < HALTEN) this.puffer = 0.7;
        if (an.t >= an.fenster && this.puffer > 0) {
          const liste = this.hiebListe(w), n = an.folge != null && an.folge + 1 < liste.length ? an.folge + 1 : 0;
          // Kombo aus einem Guss (Schurke): das Ende beginnt in derselben Pose wie der nächste Hieb, je früher, desto kürzer die Überblendung
          this.puffer = 0; this.angriff = null; this.hieb(w, n, an.direkt ? klemm(0.04 + an.t * 0.6, 0.04, 0.16) : 0.1); return;
        }
        if (an.t >= an.ende) { this.angriff = null; this.puffer = 0; }
        return;
      }
      an.t += dt;
      const ct = h.clipZeit(an.clip);
      if (losgelassen && this.druck != null && this.druck < HALTEN) this.puffer = 0.7;
      this.wurzelSchub(an, ct, dt);
      // Schweif über den ganzen Schwung: solange die Klinge schnell läuft, dazu rund um die Kontakte mit Nachschwung
      // (vorher nur das Fenster um den Kontakt: Anfang und Ende des Schwungs fehlten)
      // Nach dem letzten Kontakt (+0,42 s) zählt das Tempo nicht mehr: das Zurückführen in die Garde zieht keinen Schweif
      // Rückmeldung 09.12.: der Slash soll kurz wirken. Schweif nur im schnellen Teil rund um die Kontakte (0,35 s davor bis 0,18 s danach),
      // am Kontakt selbst immer; danach läuft er kurz aus (Schweif.nach) statt abzureißen
      const schnell = this.schwungSchweif(w, dt), letzter = Math.max(...an.kontakte.map(k => k.t)), erster = Math.min(...an.kontakte.map(k => k.t));
      this.schweif.an = ct != null && ((schnell && ct > erster - 0.35 && ct < letzter + 0.18) || an.kontakte.some(k => ct > k.t - 0.1 && ct < k.t + 0.06));
      // Prüfhilfe (F4): Bahn der Klingenspitze rund um den Kontakt (gelb), am Kontakt ein rotes Kreuz; dazu die Trefferzone am Boden
      const spitze = this.zonenZeigen ? this.klingenSpitze(w) : null;
      if (spitze && this.schweif.an) { if (an.spurAlt) this.effekte.strahl(an.spurAlt, spitze, '#ffd84a', 0.07, 1.2, false); an.spurAlt = spitze; }
      if (an.wusch != null && ct != null && ct >= an.wusch) { const k0 = an.kontakte[0]; an.wusch = null; this.tonWusch(w, k0?.flaeche || k0?.linie ? 1.2 + 0.4 * (k0.ladung ?? 1) : undefined, !!k0?.rund); }
      for (const k of an.kontakte) {
        if (k.erledigt || ct == null || ct < k.t) continue;
        k.erledigt = true;
        if (spitze) for (const d of [V(0.12, 0, 0), V(0, 0.12, 0), V(0, 0, 0.12)]) this.effekte.strahl(spitze.clone().sub(d), spitze.clone().add(d), '#ff3b2f', 0.035, 0.9, false);
        this.fk.nachKontakt?.(w, an, this.nahTreffer(w, an, k));
      }
      if (an.t >= an.ende - 0.02) {
        this.angriff = null; this.schweif.an = false;
        if (an.gross) this.groesse(w, 1, 0.3);
        // Hieb mit _Ende: der Ausschwung läuft immer an (kein Abbruch beim Klick-Spam, Spam schlägt nicht schneller als sauberes Klicken);
        // der nächste Hieb der Folge erst ab AUS_FENSTER des Endes. Ohne _Ende (Hieb 3) ist der Ausschwung schon im Clip.
        // Kombo aus einem Guss: liegt schon ein Klick vor, folgt der nächste Hieb direkt aus der Endpose, ohne Ausschwung
        if (an.direkt && an.folge != null && this.puffer > 0 && an.folge + 1 < this.hiebListe(w).length) { this.puffer = 0; this.hieb(w, an.folge + 1, 0.03); return; }
        if (an.zurueck) {
          const et = Math.max(1.15, (an.tempo ?? 1.15) * this.fk.hiebMal), d = h.spiele(an.zurueck, { tempo: et, ein: 0.05, aus: 0.25 });
          this.angriff = { aus: true, clip: an.zurueck, t: 0, ende: d, fenster: an.direkt ? 0 : Math.min(d, Math.max(0.1, d * AUS_FENSTER)), folge: an.folge, direkt: an.direkt, kontakte: [], lauf: 0.75 };
          return;
        }
        const liste = this.hiebListe(w);
        if (an.folge != null && this.puffer > 0 && an.folge + 1 < liste.length) { this.puffer = 0; this.hieb(w, an.folge + 1); return; }
        this.puffer = 0;
      }
      return;
    }
    // Gehalten: ausholen und laden. Klassen mit eigener Haltung (Schurke: geduckt, loslassen = Ausfall) geben ihr Blatt aus klassen.js ladenDef;
    // der Berserker lädt den Hammer wie alle, loslassen = Wuchtschlag (klassen.js wuchtArt)
    let ladeDef = this.fk.ladenDef?.(w) || LADEN[w.name];
    if (ladeDef?.neu && this.held.hat(ladeDef.neu.clip)) ladeDef = ladeDef.neu;
    ladeDef = this.fk.ladenMit(ladeDef);
    if (this.druck != null && links && this.druck >= HALTEN && ladeDef) {
      this.ausholen(ladeDef, HALTEN);
      this.druck = null;
      return;
    }
    // In der Luft (Sprung): ein Schlag von oben statt Hieb 1
    if (losgelassen && this.druck != null && this.druck < HALTEN) { if (this.steuerung.amBoden || !this.luftHieb(w)) this.hieb(w, 0); }
  }

  // Schlag von oben in der Luft: der dritte Schritt der Waffe (Schwert_Hieb3, Hammer_Hieb3), ohne Folge, zurück in die Garde
  luftHieb(w) {
    const alle = (ANGRIFFE[w.name]?.[2] || []).filter(d => this.held.hat(d.clip));
    if (w.name === 'schwert' && this.held.hat(LUFT_HIEB.clip)) { this.nahStart(LUFT_HIEB, { lauf: 0.8, folge: null, ein: 0.06 }); return true; }
    if (!alle.length) return false;
    this.nahStart(alle[Math.floor(Math.random() * alle.length)], { lauf: 0.8, folge: null, ein: 0.06 });
    return true;
  }

  // Hiebfolge: je Klasse (klassen.js hiebe) oder die der Waffe
  hiebListe(w) { return this.fk.hiebe?.(w, ANGRIFFE) || ANGRIFFE[w.name] || []; }
  // ein: Überblendung (aus dem halben Ausschwung etwas länger, sonst springt die Klinge)
  hieb(w, i, ein = i ? 0.06 : 0.1) {
    const def = this.variante(w, i); if (!def) return;
    this.nahStart(def, { lauf: 0.55, folge: i, ein });
  }
  // Zufällige Variante für Schritt i, nicht dieselbe wie beim letzten Mal (nur Clips, die der Held hat)
  variante(w, i) {
    const alle = (this.hiebListe(w)[i] || []).filter(d => this.held.hat(d.clip));
    if (!alle.length) return null;
    this.zuletzt ??= {};
    const wahl = alle.length > 1 ? alle.filter(d => d.clip !== this.zuletzt[w.name + i]) : alle;
    const d = wahl[Math.floor(Math.random() * wahl.length)];
    this.zuletzt[w.name + i] = d.clip;
    return d;
  }

  // Größe der Waffe (aufgeladener Schlag): weich zum Ziel in dauer s
  groesse(w, ziel, dauer = 0) {
    const obj = this.held.waffen[w.name]?.obj; if (!obj) return;
    if (dauer <= 0) { obj.scale.setScalar(ziel); this.gross = null; return; }
    this.gross = { obj, von: obj.scale.x, ziel, t: 0, dauer };
  }
  groesseBild(dt) {
    // Aufladen abgebrochen (Fähigkeit, Waffenwechsel): Waffe wieder normal groß
    if (!this.gross && !this.angriff?.gross) { const obj = this.held.waffen[this.waffe.name]?.obj; if (obj && obj.scale.x !== 1) this.groesse(this.waffe, 1, 0.2); }
    const g = this.gross; if (!g) return;
    g.t += dt; const u = Math.min(1, g.t / g.dauer), e = u * u * (3 - 2 * u);
    g.obj.scale.setScalar(g.von + (g.ziel - g.von) * e);
    if (u >= 1) this.gross = null;
  }

  nahStart(def, { lauf = 0.3, folge = null, ein = 0.1 } = {}) {
    // halten: am Ende stehen bleiben, bis der nächste Hieb oder das _Ende übernimmt (kein Zwischenbild der Garde)
    const tempo = def.tempo * this.fk.hiebMal;
    const dauer = this.held.spiele(def.clip, { von: 0, tempo, ein, aus: 0.2, halten: !!def.ende });
    // Schwung-Ton am Clip (0,12 s vor dem ersten Kontakt), nicht per Zeitgeber: bleibt im Takt bei Trefferstopp und Zeitlupe
    this.angriff = { ...def, kontakte: def.kontakte.map(k => ({ ...k })), t: 0, ende: dauer, lauf, folge, zurueck: def.ende || null, wz: null, wusch: def.kontakte[0].t - 0.12 * tempo };
  }

  // Schritt aus dem Clip: extras.wurzel (z = vorwärts, je Bild bei 30 Bildern/s) als Tempo auf die Steuerung
  wurzelSchub(an, ct, dt) {
    const w = this.held.clips.get(an.clip)?.userData?.wurzel;
    if (!w || !w.length || ct == null || dt <= 0) return;
    const f = klemm(ct * 30, 0, w.length - 1), i = Math.floor(f), j = Math.min(w.length - 1, i + 1);
    const z = w[i][2] + (w[j][2] - w[i][2]) * (f - i);
    // Kombo-Dash (Schurke): kurzer, steiler Ruck im Clip. Als Weg statt als Tempo, damit er ganz ankommt
    // (übers Tempo fehlte der Anlauf, und bei zwei Schritten in einem Bild stand der Clip im zweiten still)
    if (an.direkt) {
      if (an.wz == null) an.wz = f < 1 ? w[0][2] : z;   // später im Clip begonnen: ab hier, kein Sprung
      const d = z - an.wz; an.wz = z;
      const nah = d > 0 && this.puppen.imBogen(this.steuerung.fuss, this.steuerung.blick, 1.1, 0.8).length > 0;
      this.steuerung.mod.weg = nah ? 0 : klemm(d, -0.3, 0.4);
      return;
    }
    // Die Clipzeit läuft je Bild, die Steuerung je Schritt (1/60 s): Tempo nur neu, wenn sich die Clipzeit bewegt hat
    // (bei zwei Schritten in einem Bild stand der Clip im zweiten still und der Schub fiel auf 0)
    if (an.wz == null) { an.wz = z; an.wct = ct; an.wdt = 0; an.wv = 0; }
    an.wdt += dt;
    if (ct !== an.wct) { an.wv = (z - an.wz) / Math.max(an.wdt, 1e-3); an.wz = z; an.wct = ct; an.wdt = 0; }
    const v = an.wv;
    // Steht schon ein Ziel direkt vor der Klinge, nicht hineinlaufen
    const nah = v > 0 && this.puppen.imBogen(this.steuerung.fuss, this.steuerung.blick, 1.1, 0.8).length > 0;
    this.steuerung.mod.schub = nah ? 0 : klemm(v, -3, 12);
  }

  // Ausholen bis zum Haltebild; vorher: wie lange schon gedrückt (zählt zum Aufladen)
  ausholen(def, vorher) {
    this.held.spiele(def.clip, { von: def.von ?? 0, bis: def.halt, tempo: def.ladeTempo ?? (def.von != null ? 0.5 : 1.1), halten: true, ein: def.ein ?? 0.08 });
    this.ladung = 0; this.gross = null;
    this.angriff = { laden: true, def, clip: def.clip, t: vorher, glut: null, kontakte: [], lauf: 0.55, wz: null, gross: true };
  }

  aufladen(dt, w, an, links) {
    const h = this.held, def = an.def;
    an.t += dt;
    // Ausholen zu Ende: weiter mit der Schleife der vollen Ladung (beginnt im letzten Bild des Ausholens, daher ohne Überblendung)
    if (def.voll && !an.schleife) {
      const ct = h.clipZeit(def.clip);
      if (ct != null && ct >= h.dauer(def.clip) - 1e-4) { h.spiele(def.voll, { schleife: true, halten: true, ein: 1e-3 }); an.schleife = true; an.clip = def.voll; }
    }
    const kopf = h.waffen[w.name]?.obj.localToWorld(V(0, 0, def.spitze));
    if (an.t > HALTEN) {
      // Aufladen hört man am Grollen der Ulti (der Ton ist gewünscht), statt am Balken (der ist beim Nahkampf weg);
      // es läuft bis zur vollen Ladung und blendet beim Loslassen aus
      if (!an.glut) {
        an.glut = this.effekte.glut(this.E.kante);
        an.tonG = this.zauberbild.ton('aufladen', { dauer: Math.max(0.3, (1 - this.ladung) * (def.laden ?? LADEN_NAH)) + 0.15, gain: 0.42 }, this.steuerung.fuss);
      }
      this.ladung = Math.min(1, this.ladung + dt / (def.laden ?? LADEN_NAH));
      if (def.rund) this.fk.we.beimLaden(dt, this.ladung);
      // Glut an der Klinge: klein (vorher bis 0,55 m, eine große Leuchtkugel), die Waffe selbst wächst und glüht
      if (kopf) { an.glut.position.copy(kopf); an.glut.userData.groesse(0.06 + this.ladung * 0.16 + Math.sin(an.t * 30) * 0.012 * this.ladung); }
      if (kopf && Math.random() < dt * 25 * this.ladung) this.zauberbild.funkenRegen(kopf, 1, { v0: 0.6, v1: 1.6, l1: 0.5, schwer: -0.1 });
      if (this.ladung >= 1 && !an.voll) { an.voll = true; if (kopf) this.zauberbild.treffer(kopf, V(0, 1, 0), 0.5); this.effekte.wucht({ wackeln: 3 }); this.bassKit('schlag', 0.7); this.zauberbild.elementAura?.({ folgen: () => this.steuerung.fuss.clone().setY(this.steuerung.fuss.y + 1.2) }, 0.35, 1.1, { n: 4 }); }
      // Die Waffe wächst mit der Ladung (Größe aus dem Blatt), leicht pulsierend wenn voll
      const obj = h.waffen[w.name]?.obj;
      if (obj && def.gross) obj.scale.setScalar(def.gross(this.ladung) * (an.voll ? 1 + Math.sin(an.t * 18) * 0.015 : 1));
    }
    if (links) return;
    // Loslassen: aufgeladener Schlag; noch nicht ganz ausgeholt? weiter läuft ab der jetzigen Stelle
    const l = an.t > HALTEN ? this.ladung : 0;
    an.laden = false;
    if (an.glut) { this.effekte.weg(an.glut); an.glut = null; }
    if (an.tonG) { try { an.tonG.gain.setTargetAtTime(0, an.tonG.context.currentTime, 0.06); } catch (e) { /* schon aus */ } an.tonG = null; }
    // Eigener Abschluss der Klasse (Schurke: Ausfall als Ansturm): Waffe zurück auf normale Größe, die Fähigkeit übernimmt
    if (def.los) { this.angriff = null; this.groesse(w, 1, 0.25); this.ladung = 0; def.los(l); return; }
    // Schwert in der Luft losgelassen: Schlag von oben (Schwert_Hieb3_1 ab Bild 5) statt Rundschlag, Schaden nach Ladung, keine Fläche
    const luftClip = h.hat(LUFT_SCHLAG_NEU.clip) ? LUFT_SCHLAG_NEU : LUFT_SCHLAG;
    const luft = !!def.rund && !this.steuerung.amBoden && h.hat(luftClip.clip);
    const tempo = def.tempo, S = luft ? luftClip : def.schlag;
    const jetzt = S ? S.von : (h.clipZeit(def.clip) ?? def.halt);
    const kontakt = S ? S.kontakt : def.kontakt;
    // Clip läuft ab der jetzigen Stelle weiter (Schwert: Rundschlag, Hammer: Hieb3); mit schlag: anderer Clip ab schlag.von
    // Aus der Schleife der vollen Ladung (schließt an Bild 0 des Schlags an) nur ein Hauch Überblendung, aus halbem Ausholen mehr
    const ein = S?.direkt ? (an.schleife ? 0.04 : 0.1) : 0.12;
    const rest = S ? h.spiele(S.clip, { von: S.von, bis: S.bis, tempo, ein, aus: 0.25 }) : h.weiter({ bis: def.bis, tempo });
    if (S) { an.clip = S.clip; an.wz = null; an.direkt = !!S.direkt; }
    // Berserker mit Hammer: Wuchtschlag (Linie aus dem Element, klassen.js), Vorwarnung bis zum Aufschlag
    const linie = !!this.fk.wuchtArt?.(w);
    if (linie) this.fk.wuchtLos(l, Math.max(0, kontakt - jetzt) / tempo);
    an.kontakte = [{ t: kontakt, schaden: def.schaden(l), wucht: def.wucht(l), krit: l >= 1, flaeche: luft ? 0 : def.flaeche(l), rund: !luft && !!def.rund, linie, ladung: l }];
    an.reichweite = def.reichweite; an.bogen = def.bogen; an.ende = (S?.frei != null ? Math.min(rest, (S.frei - S.von) / tempo) : rest) + 0.05; an.t = 0; an.lauf = luft ? 0.8 : S ? 0 : 0.3;
    an.folge = null;
    an.wusch = Math.max(jetzt, kontakt - 0.11 * tempo);
    this.ladung = 0;
  }

  // Klingenspitze schneller als 5,5 m/s relativ zum Helden (in seiner Blickrichtung gerechnet, Laufen und Drehen zählen nicht):
  // Schweif an, danach 0,16 s Nachlauf. dt 0 (Einfrieren): Zustand bleibt.
  schwungSchweif(w, dt) {
    if (dt <= 0) return !!this.schweif?.an;
    const ws = this.held.waffen[w.name];
    // Im Ansturm (dash) kein Schweif: das Band liegt in der Welt und würde über die ganze Strecke schmieren
    if (w.art !== 'nah' || !w.klinge || !ws?.obj.visible || this.steuerung.dash || this.fk.verborgen) { this._swAlt = null; this._swZeit = 0; return false; }
    ws.obj.updateWorldMatrix(true, false);
    const f = this.steuerung.fuss, b = this.steuerung.blick, p = ws.obj.localToWorld(V(0, 0, w.klinge[1])).sub(f);
    const c = Math.cos(b), sn = Math.sin(b), lok = V(p.x * c - p.z * sn, p.y, p.x * sn + p.z * c);
    const v = this._swAlt ? lok.distanceTo(this._swAlt) / dt : 0;
    this._swAlt = lok;
    this._swZeit = v > 5.5 ? 0.16 : Math.max(0, (this._swZeit || 0) - dt);
    return this._swZeit > 0;
  }

  // Spitze der Klinge in der Welt (Schwert, Hammerkopf), null ohne Waffe
  klingenSpitze(w) {
    const ws = this.held.waffen[w.name];
    if (!ws || !w.klinge) return null;
    ws.obj.updateWorldMatrix(true, false);
    return ws.obj.localToWorld(V(0, 0, w.klinge[1]));
  }
  // Prüfhilfe (F4): Trefferzone des Hiebs am Kontakt als Linien am Boden, 0,5 s. Bogen: Reichweite und halber Winkel
  // wie imBogen (+0,3 m Spiel), Wuchtschlag: Kreis vor der Figur
  zoneZeigen(fuss, blick, reichweite, halb, flaeche) {
    const y = fuss.y + 0.06, linie = (a, b) => this.effekte.strahl(a, b, '#58e0ff', 0.05, 0.5, false);
    if (flaeche) {
      const m = V(fuss.x + Math.sin(blick) * 1.3, y, fuss.z + Math.cos(blick) * 1.3), r = flaeche + 0.5;
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, b = (i + 1) / 24 * Math.PI * 2; linie(V(m.x + Math.sin(a) * r, y, m.z + Math.cos(a) * r), V(m.x + Math.sin(b) * r, y, m.z + Math.cos(b) * r)); }
      return;
    }
    const r = reichweite + 0.3, c = V(fuss.x, y, fuss.z), pkt = w => V(fuss.x + Math.sin(blick + w) * r, y, fuss.z + Math.cos(blick + w) * r);
    linie(c, pkt(-halb)); linie(c, pkt(halb));
    for (let i = 0; i < 10; i++) linie(pkt(-halb + 2 * halb * i / 10), pkt(-halb + 2 * halb * (i + 1) / 10));
  }

  // Effekt-Töne aus Dateien (Sound-Paket), sonst der alte Synth-Ton aus klang.js
  // st: Stärke des Bass-Unterbaus (aufgeladen 1,5)
  // Schwert von Krieger und Anführer: Töne aus dem Krieger-Paket (Bass in der Datei), im Feuer dazu das Fauchen des Schweifs
  kriegerTon(w) { return w.name === 'schwert' && this.klasse !== 'schurke'; }
  tonWusch(w, st, rund = false) {
    if (this.kriegerTon(w) && toene.spiele(rund ? 'rundschlag_wusch' : 'krieger_wusch')) {
      if (this.E.art === 'feuer') toene.spiele('feuer_schweif', { pegel: rund ? 1 : 0.55 });
      return;
    }
    // Axt und Säbel: eigene Töne (10.12., Bass in der Datei)
    const eigen = w.name === 'hammer' ? 'axt_wusch' : this.klasse === 'schurke' && w.name === 'schwert' ? 'saebel_wusch' : null;
    if (eigen && toene.spiele(eigen, { pegel: st > 1 ? 1.15 : 1 })) return;
    const schwer = w.name === 'hammer';
    if (!toene.spiele('wusch', { tief: schwer ? 2 : 0, pegel: schwer ? 1.1 : 1 })) klang.daneben();
    this.bassKit('schwung', st ?? (schwer ? 0.9 : 0.65));
  }
  tonTreffer(w, ziel, krit, st) {
    const stumpf = w.name === 'hammer';
    const name = ziel?.wipp ? 'treffer_puppe' : stumpf ? 'treffer_stumpf' : 'treffer_klinge';
    if (this.kriegerTon(w) && toene.spiele('krieger_treffer', { p: ziel?.rumpf, pegel: krit ? 1.15 : 1 })) {
      if (ziel?.wipp) toene.spiele('treffer_puppe', { p: ziel.rumpf, pegel: 0.45 });   // Übungspuppe: dazu leise das Holz
      return;
    }
    const eigenT = w.name === 'hammer' ? 'axt_treffer' : this.klasse === 'schurke' && w.name === 'schwert' ? 'saebel_treffer' : null;
    if (eigenT && toene.spiele(eigenT, { p: ziel?.rumpf, pegel: krit ? 1.15 : 1 })) { if (ziel?.wipp) toene.spiele('treffer_puppe', { p: ziel.rumpf, pegel: 0.45 }); return; }
    this.bassKit('schlag', st ?? (krit ? 1.25 : stumpf ? 1.05 : 0.85));
    if (!toene.spiele(name, { p: ziel?.rumpf })) { klang.hieb({ waffe: w.modell, krit }); return; }
    if (krit && name === 'treffer_klinge') toene.spiele('treffer_stumpf', { pegel: 0.6 });
  }

  // Bass-Unterbau, je Art höchstens einer in 0,12 s Spielzeit: mehrere Treffer im selben Augenblick (Welle, Ansturm durch eine Gruppe)
  // würden sich sonst zu einem übersteuerten Dröhnen stapeln
  bassKit(art, st) {
    this._bassZeit ??= {};
    if (this.weltZeit - (this._bassZeit[art] ?? -1) < 0.12) return;
    this._bassZeit[art] = this.weltZeit; toene.bass(art, { st });
  }

  nahTreffer(w, an, k) {
    const s = this.steuerung, we = this.fk.we, G = we.grund, H = k.rund ? we.platz('halten') : null;   // Element: Reichweite, Schaden, Rundschlag
    const flaeche = k.flaeche ? k.flaeche + (H?.flaeche || 0) : 0, reichweite = an.reichweite + G.reichweite;
    let getroffen, rundTon = false;
    if (k.linie) {
      // Wuchtschlag des Berserkers: Aufschlag und Linie in klassen.js (trifft, wenn die Front ankommt), Bass nach Ladung
      const l = k.ladung ?? 0;
      this.bassKit('schlag', 1.15 + 0.5 * l);
      if (!toene.spiele('hammer_boden', { pegel: 0.6 + 0.35 * l, tief: 2 })) klang.boden();
      this.fk.wuchtSchlag(w, l);
      return;
    }
    if (flaeche && k.rund) {
      // Rundschlag (aufgeladenes Schwert): Bogen aus dem Element in Hüfthöhe, Feuerfächer am Boden vor der Figur,
      // trifft alle im Bogen bis flaeche m (Rückmeldung 11.12.: weiter und breiter, voll bis 3,2 … 5,3 m, halber Bogen 72° … 89°;
      // innere 60 % voller Schaden, außen 75 %)
      const l = k.ladung ?? 1, halb = H?.ring ? Math.PI : 1.25 + 0.3 * l;
      const b = this.boden(s.fuss.clone().setY(s.fuss.y + 0.5), 3) || s.fuss.clone();
      // Rauch-Sichel aus dem Stoff des Klingen-Schweifs bis an den Rand der Fläche (klingenbild.js)
      // Ton: rundschlag_treffer aus Datei (Schlag und Bass), sonst die Sichel aus zauberbild (Bass) und leise der Aufschlag
      rundTon = toene.spiele('rundschlag_treffer', { pegel: 0.8 + 0.2 * l });
      this.zauberbild.rundschlag(b, { blick: s.blick, r: flaeche + 0.3, halb, st: 0.8 + 0.5 * l, ton: !rundTon });
      // (keine Element-Welle am Boden mehr: die kleinen Flammen und Brandflecken passten nicht zur Sichel, Rückmeldung 09.12.)
      if (!rundTon && !toene.spiele('hammer_boden', { pegel: 0.3 + 0.25 * l, tief: 3 })) klang.boden();
      getroffen = this.puppen.imBogen(s.fuss, s.blick, flaeche + 0.3, halb).map(z => z.puppe).filter(p => Math.abs(p.p.y - s.fuss.y) < 1.8);
    } else if (flaeche) {
      // Wuchtschlag: Druckwelle am Boden vor der Figur, trifft alle im Kreis
      // Steht der Held, Bodenschlag am echten Boden vor ihm; ist er in der Luft, Luftstoß an der Waffe, kein Bodenbild
      const vorn = V(s.fuss.x + Math.sin(s.blick) * 1.3, s.fuss.y, s.fuss.z + Math.cos(s.blick) * 1.3);
      const b = this.boden(vorn.clone().setY(s.fuss.y + 0.5), 3);
      const unten = s.amBoden && b && Math.abs(s.fuss.y - b.y) < 0.4;
      if (unten) { this.zauberbild.bodenSchlag(b, { st: k.wucht ?? 1, r: flaeche + 0.6 }); if (!toene.spiele('hammer_boden', { pegel: Math.min(1, 0.6 + 0.3 * (k.wucht ?? 1)) })) klang.boden(); }
      else {
        const ws = this.held.waffen[w.name]; ws?.obj.updateWorldMatrix(true, false);
        const kopf = ws && w.klinge ? ws.obj.localToWorld(V(0, 0, w.klinge[1])) : vorn.clone().setY(s.fuss.y + 1);
        this.zauberbild.luftSchlag(kopf, V(Math.sin(s.blick), -0.5, Math.cos(s.blick)), k.wucht ?? 1);
      }
      getroffen = this.puppen.liste.filter(p => Math.hypot(p.p.x - vorn.x, p.p.z - vorn.z) < flaeche + 0.5 && Math.abs(p.p.y - s.fuss.y) < 1.5);
    } else {
      getroffen = this.puppen.imBogen(s.fuss, s.blick, reichweite, an.bogen).slice(0, k.ziele ?? 1).map(z => z.puppe);
    }
    if (this.zonenZeigen) this.zoneZeigen(s.fuss, s.blick, flaeche ? null : reichweite, flaeche ? an.bogen : an.bogen, flaeche);
    // nicht durch Wände: Sichtlinie von der Brust zum Rumpf des Ziels (nur Welt)
    const brust = V(s.fuss.x, s.fuss.y + 1.3, s.fuss.z);
    getroffen = getroffen.filter(p => { const d = p.rumpf.clone().sub(brust), l = d.length(); return l < 0.3 || !this.strahl(brust, d.divideScalar(l), Math.max(0, l - 0.25), true); });
    if (!getroffen.length) { we.kontakt(an, k, getroffen, flaeche); return; }
    const mal = G.schaden * (H?.faktor ?? 1);
    for (const p of getroffen) {
      const zu = V(p.p.x - s.fuss.x, 0, p.p.z - s.fuss.z).normalize();
      const punkt = p.rumpf.clone().addScaledVector(zu, -0.25);
      punkt.y += 0.1;
      const nah = p.p.distanceTo(s.fuss) <= (k.rund ? flaeche * 0.6 : reichweite) + 0.3;
      const schaden = Math.round((flaeche && !nah ? k.schaden * (k.rund ? 0.75 : 0.6) : k.schaden) * mal);
      this.treffer(p, schaden, { krit: !!k.krit, punkt, richtung: zu, wucht: k.wucht ?? 0.5, ...(H || an.folge === 2 ? we.hiebArt(p, H) : null) });
    }
    // Rundschlag aus dem Krieger-Paket: rundschlag_treffer trägt Schlag und Bass schon, kein zweiter Treffer-Ton
    if (!rundTon) this.tonTreffer(w, getroffen[0], !!k.krit, k.rund ? 0.6 : undefined);
    const schwer = (k.wucht ?? 0.5) >= 0.8;
    // Treffer-Stopp nur bei echtem Treffer: leicht 55 ms, schwer 95 ms, kritisch 105 ms; Bildrand pulsiert karmesin
    const st = k.krit ? 1.5 : schwer ? 1.2 : 0.8;
    this.stopp = k.krit ? 0.105 : schwer ? 0.095 : 0.055;
    this.zauberbild.pulsen(st);
    this.effekte.wucht({ wackeln: k.krit ? 16 : schwer ? 9 : 5 });
    // Die Kamera geht mit dem Hieb mit: quer zur Seite, bei schweren nach unten
    const q = (this.hiebSeite = -(this.hiebSeite || 1)) * st;
    this.kam.ruck(flaeche || schwer ? { nick: -0.7 * st, neig: 0.25 * q } : { gier: 0.35 * q, neig: -0.4 * q });
    we.kontakt(an, k, getroffen, flaeche);
    return getroffen.length;
  }

  // ---------- Fernkampf ----------
  // Ablauf: zielen (rechte Maus, oder kurz anheben beim Schuss aus der Hüfte), Schuss, dann Nachladen aus Blender
  fernkampf(dt, w, rechts, gedrueckt, links = false, losgelassen = false) {
    const h = this.held;
    const ws = h.waffen[w.name];
    const mu = ws?.obj.getObjectByName('muendung');
    let an = this.angriff;
    if (an?.art !== 'laden') h.umhaengen(w.name);   // Nachladen abgebrochen (Tod, Neustart): Gewehr zurück in die Schusshand
    // Laufender Schuss oder Nachladen
    if (an) {
      an.t += dt;
      if (an.art === 'schuss' && an.t >= an.ende && !(this.laden[w.name] > 0.05)) { this.angriff = an = null; this.laden[w.name] = 0; }   // nichts nachzuladen (Zweite Ladung)
      else if (an.art === 'schuss' && an.t >= an.ende) {
        const dauer = h.spiele(w.nachladen, { voll: this.beineMit(w), ein: 0.15, aus: 0.25, tempo: this.ladeTempo(w) });
        an = this.angriff = { art: 'laden', t: 0, ende: dauer };   // kein Hahn-Ton am Ende mehr (Rückmeldung 09.12.)
      } else if (an.art === 'laden') {
        const hw = w.handwechsel, ct = h.clipZeit(w.nachladen);
        if (hw && ct != null && ct >= hw.von && ct < hw.bis) h.umhaengen(w.name, hw.rahmen, hw.lage);
        else h.umhaengen(w.name);
        if (an.t >= an.ende) { this.angriff = an = null; h.umhaengen(w.name); }
      }
    }
    // Nachladen fortsetzen, wenn eine Fähigkeit oder ein Waffenwechsel es unterbrochen hat (Ladezeit lief weiter)
    if (!an && this.laden[w.name] > 0.2 && h.hat(w.nachladen)) {
      const rest = this.laden[w.name], tempo = this.ladeTempo(w), ganz = h.dauer(w.nachladen) / tempo;
      const dauer = h.spiele(w.nachladen, { von: Math.max(0, ganz - rest) * tempo, voll: this.beineMit(w), ein: 0.15, aus: 0.25, tempo });
      an = this.angriff = { art: 'laden', t: 0, ende: dauer };
    }
    const bereit = !an && !this.laden[w.name];
    // Schütze mit Muskete im Zielen (rechte Maus): links halten lädt den Ladeschuss (klassen.js), Tippen schießt beim Loslassen.
    // Aus der Hüfte bleibt der Schuss sofort beim Drücken. Im Nachladen gedrückt und gehalten: lädt auf, sobald die Waffe
    // bereit ist, auch aus der Hüfte (Rückmeldung 09.12.: schoss dann sofort normal); vorher losgelassen = gemerkter Schuss.
    const ladeArt = this.fk.ladeschussArt?.(w);
    // Railgun-Modus (Ulti): gedrückt hält die Railgun, aus der Hüfte wie im Zielen
    if (bereit && links && this.druck != null && this.fk.railgunBereit?.(w)) {   // auch wenn schon in der Ulti-Bewegung gedrückt
      this.druck = null; this.ladeVor = this.ladeTipp = false; this.fk.railgun(w); return; }
    if (ladeArt && !bereit && gedrueckt) { this.ladeVor = true; gedrueckt = false; }
    if (this.ladeVor && !links) { this.ladeVor = false; if (bereit) gedrueckt = true; else this.schussPuffer = 0.5; }
    if (ladeArt && bereit) {
      if (this.ladeVor) { this.ladeVor = false; this.ladeTipp = true; }
      if (gedrueckt && rechts) { this.ladeTipp = true; gedrueckt = false; }
      if (this.ladeTipp && links && this.druck >= HALTEN) { this.ladeTipp = false; this.druck = null; this.fk.ladeschuss(w); return; }
      if (this.ladeTipp && (!links || losgelassen)) { this.ladeTipp = false; gedrueckt = true; }
    } else { this.ladeTipp = false; if (!ladeArt) this.ladeVor = false; }
    // Klick merken: auch ein Klick kurz vor Ende des Nachladens löst den Schuss aus (sonst musste man zweimal drücken)
    if (gedrueckt) this.schussPuffer = 0.5;
    this.schussPuffer = Math.max(0, (this.schussPuffer || 0) - dt);
    if (this.schussPuffer > 0 && bereit && !this.schussWunsch) { this.schussWunsch = true; this.schussPuffer = 0; this.zielenZeit = 0.55; this.schussWarte = 0; }
    this.zielenZeit = Math.max(0, this.zielenZeit - dt);
    const laedt = an?.art === 'laden';
    const zielt = !laedt && (rechts || this.zielenZeit > 0 || an?.art === 'schuss');
    if (zielt || laedt || rechts) {
      this.blickNachKamera(true);
      this.steuerung.mod.tempo = laedt ? 1 : rechts ? 0.8 : 0.9;
      this.kam.ziel = rechts ? (laedt ? 0.6 : 1) : laedt ? 0.15 : 0.45;
    }
    this.zielhilfe(dt, rechts && zielt && w.name === 'muskete');
    // Haltung oben: im Anschlag zielen, sonst bereit; das Nachladen liegt als Bewegung darüber
    const ruhe = this.locker.haltung(this) || w.haltung;
    h.halte(zielt || (laedt && rechts) ? w.ziel : ruhe.name, zielt || (laedt && rechts) ? { schleife: true, voll: true, ein: 0.17 } : ruhe);
    if (zielt) {
      const ziel = mu ? this.vorAb(this.zielpunkt(), mu.getWorldPosition(V())) : this.zielpunkt();
      h.zielKorrektur = {
        an: true, fest: an?.art === 'schuss',
        richtung: mu ? ziel.punkt.clone().sub(mu.getWorldPosition(V())) : ziel.richtung,
        vorwaerts: v => mu ? mu.getWorldPosition(v).sub(ws.obj.getWorldPosition(V())) : null,
      };
    } else if (h.zielKorrektur) h.zielKorrektur.an = false;
    // Schuss, sobald die Waffe oben ist (spätestens nach 0,3 s, damit kein Klick verloren geht)
    if (this.schussWunsch) this.schussWarte = (this.schussWarte || 0) + dt;
    if (this.schussWunsch && bereit && (h.zielAnteil > 0.8 || this.schussWarte > 0.3)) {
      this.schussWunsch = false;
      this.schiessen(w, mu);
    }
  }

  // Nachladen beginnt mit dem Schuss: Tempo der Waffe mal Talente (klassen.js ladeMal, ohne Talent 1)
  ladeTempo(w) { return w.ladeTempo * (this.ladeMal ?? 1); }
  ladeNeu(w) { this.ladeMal = this.fk.ladeMal; this.ladeKopf = false; this.ladeGesamt[w.name] = this.laden[w.name] = w.schussEnde + this.held.dauer(w.nachladen) / this.ladeTempo(w); }
  // Kalter Kopf (Talent): nach einem Kopftreffer läuft der Rest dieses Nachladens doppelt so schnell
  ladeKopftreffer(w) {
    if (this.ladeKopf || !(this.laden[w.name] > 0) || !this.fk.gaben.hat('sz_kopf')) return;
    this.ladeKopf = true; this.ladeMal *= 2; this.laden[w.name] /= 2; this.ladeGesamt[w.name] /= 2;
    if (this.angriff?.art === 'laden') this.angriff = null;   // fernkampf setzt mit dem neuen Tempo fort
  }

  // Im Anschlag halten (Ladeschuss): Blick und Brust zum Fadenkreuz, Kamera nah. Gibt die Mündung zurück.
  // Zielhilfe (Wunsch 11.12.): im Zielen mit der Muskete zieht das Fadenkreuz ganz leicht und weich zum Ziel nahe der Mitte
  // (bis 1,4 m daneben, aus der Nähe enger), folgt einem wandernden Ziel ein Stück mit und bremst die Maus dort etwas.
  // Senkrecht nur, wenn das Kreuz über oder unter dem Körper liegt (Kopf bleibt frei wählbar).
  zielhilfe(dt, an) {
    const k = this.kam, H = this._hilfe ??= { z: null, g: 0, n: 0 };
    const aus = () => { H.z = null; k.bremse = 1; };
    if (!an || dt <= 0 || k.kino) return aus();
    const o = k.k.position, g = k.gier, n = k.nick, cn = Math.cos(n);
    const fx = -Math.sin(g) * cn, fy = Math.sin(n), fz = -Math.cos(g) * cn;
    let best = null, bs = 0;
    for (const z of this.puppen.liste) {
      const r = z.rumpf ?? z.p, kopf = z.kopf ?? r;
      const dx = r.x - o.x, dz = r.z - o.z, h = Math.hypot(dx, dz);
      if (h < 2 || h > 90) continue;
      // Höhe des Strahls über dem Ziel, auf den Körper (Rumpf bis Kopf) geklemmt
      const strahlY = o.y + fy * (h / Math.max(0.2, cn));
      const ty = Math.max(r.y - 0.4, Math.min(kopf.y + 0.1, strahlY)), dy = ty - o.y;
      const d = Math.hypot(h, dy), vor = dx * fx + dy * fy + dz * fz;
      if (vor <= 0) continue;
      const quer = Math.sqrt(Math.max(0, d * d - vor * vor)), weit = Math.min(1.4, d * 0.12);
      const s = 1 - quer / weit;
      if (s > bs) { bs = s; best = { z, dx, dy, dz, h }; }
    }
    if (!best) return aus();
    const { z, dx, dy, dz, h } = best, s = bs * bs;
    const wd = a => Math.atan2(Math.sin(a), Math.cos(a));
    const gz = Math.atan2(-dx, -dz), nz = Math.atan2(dy, h);
    // Mitführen: wie schnell wandert das Ziel vom Auge aus gesehen (Ziel fährt, Held läuft seitlich)? Davon bis zur Hälfte
    let mg = 0, mn = 0;
    if (H.z === z) { mg = Math.max(-0.8, Math.min(0.8, wd(gz - H.g) / dt)); mn = Math.max(-0.5, Math.min(0.5, (nz - H.n) / dt)); }
    H.z = z; H.g = gz; H.n = nz;
    const zug = Math.min(1, 3 * s * dt), mit = 0.6 * bs * dt;
    k.gier += wd(gz - g) * zug + mg * mit;
    k.nick = Math.max(-1.25, Math.min(0.85, k.nick + (nz - n) * zug + mn * mit));
    k.bremse = 1 - 0.3 * s;
  }

  // Neue Schützen-Clips (schuetze_kampf.glb): Schuss und Nachladen nehmen im Stand die Beine mit
  beineMit(w) { return w.name === 'muskete' && this.held.hat('Schuetze_Bereit'); }
  // Brust zum Fadenkreuz, während ein eigener Clip das Gewehr führt; fest: Rückstoß läuft, Korrektur bleibt stehen (held.zielen)
  zielAuf(w, fest = false) {
    const h = this.held, ws = h.waffen[w.name], mu = ws?.obj.getObjectByName('muendung'); if (!mu) return;
    const ziel = this.vorAb(this.zielpunkt(), mu.getWorldPosition(V()));
    h.zielKorrektur = { an: true, fest, richtung: ziel.punkt.clone().sub(mu.getWorldPosition(V())), vorwaerts: v => mu.getWorldPosition(v).sub(ws.obj.getWorldPosition(V())) };
  }
  // spannen: Ladeschuss und Railgun, tiefer Stand mit zitternden Armen
  anschlag(w, spannen = false) {
    const h = this.held, ws = h.waffen[w.name], mu = ws?.obj.getObjectByName('muendung');
    this.blickNachKamera(true); this.kam.ziel = 1;
    h.halte(spannen && w.name === 'muskete' && h.hat('Schuetze_Spannen') ? 'Schuetze_Spannen' : w.ziel, { schleife: true, voll: true, ein: 0.17 });
    const ziel = mu ? this.vorAb(this.zielpunkt(), mu.getWorldPosition(V())) : this.zielpunkt();
    h.zielKorrektur = { an: true, richtung: mu ? ziel.punkt.clone().sub(mu.getWorldPosition(V())) : ziel.richtung, vorwaerts: v => mu ? mu.getWorldPosition(v).sub(ws.obj.getWorldPosition(V())) : null };
    return mu;
  }

  // Ladeschuss (klassen.js ladeWerte): schaden/kopf statt der Werte der Waffe, um: wirft um, element: Geschoss aus dem Element
  // fliegt mit, stapel: Gift-Stapel, wirkung(t, richtung): Wirkung des Elements am Getroffenen
  schiessen(w, mu, { schaden = null, kopf = null, um = false, element = false, stapel = null, wirkung = null } = {}) {
    const h = this.held;
    // voll geladen: schwerer Rückstoß mit eigenem Clip
    h.spiele(element && this.beineMit(w) ? 'Schuetze_Wucht' : w.schuss, { voll: this.beineMit(w), ein: 0.02, aus: 0.15, tempo: 1 });
    if (h.zielKorrektur) h.zielKorrektur.fest = true;
    this.angriff = { art: 'schuss', t: 0, ende: w.schussEnde };
    this.ladeNeu(w);
    const m = mu ? mu.getWorldPosition(V()) : this.steuerung.fuss.clone().setY(this.steuerung.fuss.y + 1.4);
    const ziel = this.zielpunkt(), nah = mu ? this.naherTreffer(ziel, m) : null;
    this.vorAb(ziel, m);
    const r = ziel.punkt.clone().sub(m); const l = r.length(); r.normalize();
    const hit = nah || this.strahl(m, r, l + 0.5);
    const end = nah ? nah.punkt : m.clone().addScaledVector(r, hit ? hit.t : l);
    const gross = w.name === 'muskete';
    // Schuss-Töne v2 aus Dateien (alter Knall als Kern, leiser echter Knall und Ausrollen, Bass schon drin); sonst der gebaute
    // Knall mit Bass (Pistole leicht, Muskete schwer, Ladeschuss am stärksten)
    if (!toene.spiele(element ? 'schuss_ladung' : gross ? 'schuss_muskete' : 'schuss_pistole', { p: m })) {
      klang.schuss({ waffe: w.modell, pulver: gross });
      this.bassKit('schlag', element ? 1.5 : gross ? 1.0 : 0.6);
    }
    this.kam.nick = Math.min(0.85, this.kam.nick + w.rueck);
    this.effekte.wucht({ wackeln: gross ? 8 : 4 });
    this.kam.ruck({ nick: gross ? 1.3 : 0.6, neig: gross ? 0.4 : 0.2 }); if (gross) this.kam.stoss({ sicht: 2.5 });
    const a0 = m.clone().addScaledVector(r, 0.4), weg = Math.max(0, a0.distanceTo(end));
    const we = this.fk.we, tempo = we.an ? we.grund.flug : w.flug, G = element ? 1 : we.grund.schuss;   // Element: Tempo der Kugel (0 = trifft sofort) und Schaden
    // Muskete: die Kugel fliegt (w.flug m/s), Leuchtspur in Stücken hinterher, Treffer bei Ankunft. Pistole trifft sofort.
    const flug = tempo ? weg / tempo : 0;
    if (element) this.effekte.wucht({ wackeln: 10 });
    // Mündungsfeuer, Pulverrauch und Spur ein Bild später: dann steht das Gewehr im Anschlag, und das Feuer sitzt am Lauf statt daneben
    this.spaeter(0.001, () => {
      const m = mu ? mu.getWorldPosition(V()) : a0, rf = nah ? r : end.clone().sub(m).normalize(), a = nah ? m.clone() : m.clone().addScaledVector(rf, 0.4);
      this.effekte.muendung(m, rf, we.an && (this.blutArt || this.E.art !== 'feuer') ? 0.5 : gross ? 1.35 : 0.9);   // Pulverblitz klein, wo das Element selbst aus dem Lauf kommt
      if (element) { this.zauberbild.kitMuendung(m, rf, 1.0); this.zauberbild.elementGeschoss(a.clone(), end.clone(), Math.max(20, tempo || 300), 1.6, { prall: !hit?.info }); }
      we.schussBild(m, end, element);
      // Geschoss-Spur (Wunsch 09.12.): heller Kopf und ein Band aus dem Schweif-Stoff hinter der Kugel (klingenbild.kugelSpur).
      // Die Pistole trifft sofort, ihre Spur fliegt trotzdem sichtbar (420 m/s). Ohne kugelSpur die alte Leuchtspur in Stücken.
      if (nah && a.distanceTo(end) < 1) return;   // der Lauf berührt ihn fast: keine Flugspur
      if (this.zauberbild?.kugelSpur) this.zauberbild.kugelSpur(a.clone(), end.clone(), tempo || 420, { st: element ? 1.6 : gross ? 1 : 0.75, leben: gross ? 0.55 : 0.35 });
      else if (!flug) this.effekte.strahl(a, end, '#ffe2b0', 0.04, 0.07, false);
      else for (let i = 0; i < 4; i++) {
        const s0 = a.clone().lerp(end, i / 4), s1 = a.clone().lerp(end, (i + 1) / 4);
        const zeig = () => this.effekte.strahl(s0, s1, '#ffe2b0', 0.045, 0.06, false);
        if (i === 0) zeig(); else this.spaeter(flug * i / 4, zeig);
      }
    });
    const ankunft = () => {
      if (hit?.info) {
        const t = hit.info.puppe, krit = hit.info.teil === 'kopf';
        if (flug && t.tot) return;
        const n = krit ? (kopf ?? w.schaden * (w.kopf ?? 2)) : (schaden ?? w.schaden), rw = r.clone().setY(0).normalize();
        this.treffer(t, Math.round(n * G), { krit, punkt: end, richtung: rw, wucht: um ? 1.6 : gross ? 0.9 : 0.6, art: 'schuss', reaktion: um ? 'um' : we.schussReaktion(t), bild: element ? 'kit' : null, stapel, erde: we.an || null });
        if (wirkung && !t.tot) wirkung(t, rw);
        we.einschlag({ t, p: end, r: rw, von: m, voll: element });
        if (krit) this.ladeKopftreffer(w);
        const holz = !!t.wipp && toene.hat('einschlag_holz');   // Übungspuppe: Holz
        if (holz) toene.spiele('einschlag_holz', { p: end, nach: flug ? 0 : 0.03 + weg * 0.003 });
        else if (flug) klang.einschlag({ krit }); else setTimeout(() => klang.einschlag({ krit }), 30 + weg * 3);
        this.stopp = krit ? 0.08 : 0.04;
      } else if (hit) {
        this.effekte.funken(end, '#ffc890', 6, 3, 0.3);
        this.effekte.splitter(end, { n: gross ? 9 : 5, tempo: 2.8, richtung: r.clone().negate(), groesse: 0.035 });
        this.effekte.rauch(end, { n: 4, farbe: '#b8b2a6', groesse: 0.35, dauer: 0.9 });
        // senkrechte Fläche auf der Lichtung = Baum oder Totholz, sonst Stein und Boden
        const holz = this.bodenTon === 'erde' && Math.abs(hit.normal?.y ?? 1) < 0.5;
        toene.spiele(holz ? 'einschlag_holz' : 'einschlag_stein', { p: end, pegel: holz ? 0.8 : 0.6, nach: flug ? 0 : 0.03 + weg * 0.003 });
        we.einschlag({ t: null, p: end, r: r.clone().setY(0).normalize(), von: m, voll: element });
      }
    };
    if (flug) this.spaeter(flug, ankunft); else ankunft();
  }

  // ---------- Zauber aus dem Buch (Magier) ----------
  // Linke Maus: Feuerkugel, gehalten: Feuerball aufladen. Rechte Maus: zielen (Kamera näher, ruhiger).
  // Q: Irrlicht-Kette (springt auf bis zu vier Ziele), E: Glutring um den Helden, F: Ulti Schwarzes Feuer (lädt sich durch Schaden auf).
  // Clips v2: Feuerkugel (Freigabe Bild 14), Feuerball Start, Halten, Wurf (Freigabe Bild 11), Glutring (Bild 23), Ulti (Riss 14, Ruck 88).
  // Geschosse fliegen aufs Fadenkreuz, haben eine Trefferkugel statt eines dünnen Strahls
  // und lenken leicht nach, wenn beim Abschuss ein Ziel unter dem Fadenkreuz lag.
  zauber(dt, w, links, rechts, gedrueckt, losgelassen, e) {
    const h = this.held;
    const hand = () => this.zauberHand();
    // Ladekugel vor der Hand (in Blickrichtung), damit man sie von hinten sieht
    // neue Clips: die Kugel schwebt zwischen den Händen, die mit ihr aufgehen
    const neu = this.magierNeu;
    const vorHand = () => { const v = neu ? 0.16 + 0.1 * this.ladung : 0.3 + 0.35 * this.ladung; return hand().add(V(Math.sin(this.steuerung.blick) * v, neu ? 0.03 : 0.12 + 0.2 * this.ladung, Math.cos(this.steuerung.blick) * v)); };
    const zb = this.zauberbild;
    const z = this.zauberNun;
    const B = this.blitzArt, G = this.giftArt, W = this.wasserArt, Er = this.erdArt, ZE = this.E.zauber;
    // Lenken nach dem Wurf: solange die rechte Maus gehalten wird, fliegen die geworfenen Kugeln zum Punkt unter dem Fadenkreuz
    // (Boden, Wand oder Gegner); losgelassen fliegen sie zum zuletzt gezeigten Punkt weiter (geschosseBild, kugelnBild).
    // Rückmeldung 11.12.: vorher drehte die Kugel nur waagerecht und behielt ihren Wurfbogen, flog dadurch komisch (v. a. Blut)
    this.lenkt = !!rechts;
    if (this.lenkt) this.lenkNeu();
    // Bereit-Haltung der Bändigen-Gesten (erhobene Hand) nur im Kampf: Gegner im Kampf (imKampf, start.js) oder 4 s nach dem
    // letzten Zauber; sonst steht der Magier normal (Spielvideo 16.12.: „erhobene Hand“ im Lager)
    this.zauberUhr = links || rechts || gedrueckt || z || this.druck != null || this.angriff ? 4 : Math.max(0, (this.zauberUhr || 0) - dt);
    // Fähigkeiten (nur ohne laufenden Zauber); welche Form, sagt das Element
    if (!z && e && this.fk.magier) {
      if (e.neu('KeyQ') && this.fk.elementTaste('q', true)) { if (this.cd.q <= 0) return this.zauberStart(B ? 'gabel' : G ? 'seuche' : W ? 'sog' : Er ? 'spitzen' : 'kette'); this.zuFrueh('q'); }
      if (e.neu('KeyE') && this.fk.elementTaste('e', true)) { if (this.cd.e <= 0) return this.zauberStart(B ? 'sprung' : G ? 'faul' : W ? 'welle' : Er ? 'erdwall' : 'glut'); this.zuFrueh('e'); }
      // F: bricht sofort dort los, wo das Fadenkreuz hinzeigt (kein Zielkreis)
      if (e.neu('KeyF') && !this.fk.gesperrt('f', true)) { if (this.ulti >= 1) { if (this.ultiFrei()) return this.ultiStart(); } else this.zuFrueh('f'); }
    }
    if (z) {
      z.t += dt;
      if (z.art === 'ulti') {
        // Held steht fest und schaut zum Zielpunkt, der Clip schiebt ihn beim Ruck ein Stück zurück.
        // Kurz nach dem Ruck ist er frei: Laufen, Springen oder Angreifen beendet die Pose, die Ulti wirkt allein weiter.
        const frei = z.t >= ULTI.los + 0.3;
        if (frei && this.kam.kino) this.kam.kino.frei = true;
        const will = e && (e.taste('KeyW') || e.taste('KeyA') || e.taste('KeyS') || e.taste('KeyD') || e.neu('Space') || e.neu('KeyC') || gedrueckt || rechts);
        if (frei && will) { this.zauberNun = null; h.einmalStop(0.4); this.kam.kinoEnde(); return; }
        this.steuerung.mod.tempo = 0; this.steuerung.mod.blick = z.blick;
        if (z.schlag != null && z.t >= z.schlag) { z.schlag = null; h.spiele(GESTE.ulti.clip, { von: GESTE.ulti.bis / 30, voll: true, ein: 0.04, aus: 0.35 }); }
        this.wurzelSchub(z, h.clipZeit(z.clip), dt);
        if (z.t >= z.dauer) { this.zauberNun = null; if (this.kam.kino) this.kam.kino.frei = true; }
        return;
      }
      if (z.art === 'sprung') return this.sprungBild(z);
      this.blickNachKamera(true);
      this.steuerung.mod.tempo = z.art === 'lang' ? 0.7 : 0.85;
      this.kam.ziel = rechts ? 1 : z.art === 'kette' || z.art === 'gabel' || z.art === 'seuche' || z.art === 'sog' ? 0.8 : 0.6;
      if (z.kp && !z.fertig) z.kp.copy(vorHand());   // Kugelblitz bleibt bis zum Wurf vor der Hand
      if (z.art === 'lang' && z.phase === 'laden') {
        // Feuerball laden: die Kugel vor der Hand wächst von selbst mit (zauberbild.handFeuer, LADEN_ZAUBER)
        this.ladung = Math.min(1, this.ladung + dt / z.ladeZeit);
        if (this.ladung >= 1 && !z.voll) { z.voll = true; this.effekte.wucht({ wackeln: 3 }); }
        if (z.t >= HALTEN_ZAUBER) return this.verpuffen(z, vorHand());
        if (!links) {
          z.phase = 'wurf'; z.t = 0;
          this.bassKit('schwung', 0.5 + 0.7 * this.ladung);
          // Rückmeldung 11.12.: Loslassen muss sofort werfen. Der Wurf beginnt kurz vor dem Abwurf (Bild 7 statt 0), schneller:
          // die Kugel fliegt nach 0,09 s (vorher 0,33 s)
          const g = this.geste('wurf');
          const d = g ? h.spiele(g.clip, { von: g.von / 30, voll: true, ein: 0.05, aus: 0.25, tempo: g.tempo })
            : h.spiele('Zauber_Feuerball_Wurf', { von: 7 / 30, voll: true, ein: 0.05, aus: 0.25, tempo: 1.5 });
          z.frei = g ? (g.kontakt - g.von) / 30 / g.tempo : 4 / 30 / 1.5; z.dauer = g ? (g.kontakt - g.von + ERHOLT) / 30 / g.tempo : d * 0.8; z.ladung = this.ladung;
          h.halte(w.haltung.name, w.haltung); this.fk.zauberWurf('lang', this.ladung);
        }
        return;
      }
      if (!z.fertig && z.t >= z.frei) {
        z.fertig = true;
        if (z.hand) { z.hand.weg = true; z.hand = null; }
        const p = z.art === 'kurz' || z.art === 'lang' ? vorHand() : hand(), ziel = this.zielpunkt(), nah = this.naherTreffer(ziel, p, 2.5);
        if (nah) this.ausDerBrust(p, Object.assign(ziel, { punkt: nah.punkt, info: nah.info })); else this.vorAb(ziel, p, 2.5);
        const r = ziel.punkt.clone().sub(p).normalize();
        const lock = this.zielFuer(ziel);
        if (z.art === 'kurz') this.fk.zauberWurf('kurz');
        if (z.art === 'kurz' && B) this.blitzFunke(p, ziel);
        else if (z.art === 'kurz' && W) this.peitsche(p, ziel, lock);
        else if (z.art === 'kurz' && Er) this.dreckwurf(p, ziel, lock);
        // Feuer: Kugel mit Fläche; Pesthauch: Giftspritzer ohne Fläche, +Stapel, fliegt höchstens weite m
        else if (z.art === 'kurz') { const K = ZE.kurz; this.feuerkugel(p, r, { tempo: K.tempo, groesse: 0.42, kugel: G ? 0.16 : 0.24, radius: K.flaeche?.r ?? 1, schaden: K.schaden, splash: K.flaeche?.schaden ?? 0, treff: 0.24, lock, lenkbar: true, ziel: ziel.punkt, schwere: 7, stapel: K.stapel, weite: K.weite }); }
        else if (z.art === 'lang' && B) this.kugelblitzLos(z, p, ziel);
        else if (z.art === 'gabel') this.gabelblitz(p, ziel, lock);
        else if (z.art === 'lang') {
          if (z.kugel) { z.kugel.weg = true; z.kugel = null; }
          const l = z.ladung, L = ZE.lang, zw = ([a, b]) => a + (b - a) * l;
          // Pesthauch: Gasbombe, platzt zu einer Wolke (Größe und Dauer nach Ladung), die mit dem Wind treibt
          // Schwarzwasser: Flutkugel im Bogen, Ringwelle bis r m schiebt und macht nass (flutWelle)
          // Grabeserde: Felsbrocken im Bogen (höchstens weite m), Aufschlag r m, rollt rollen m weiter und wirft um (felsAufschlag)
          if (Er) {
            const zp = ziel.punkt.clone(), zl = zp.distanceTo(p);
            if (zl > L.weite) zp.sub(p).multiplyScalar(L.weite / zl).add(p);
            this.feuerkugel(p, r, { tempo: L.tempo, groesse: 0.6 + l * 0.6, kugel: 0.16 + 0.24 * l, radius: zw(L.r), schaden: Math.round(zw(L.schaden)), splash: 0, krit: l >= 1, gross: true,
              treff: 0.35 + l * 0.3, lock: null, lenkbar: true, ziel: zp, schwere: 9, fels: { rollen: L.rollen, umwerfen: L.umwerfen } });
          } else if (W) {
            // Fadenkreuz weiter als weite m (oder am Himmel): Ziel weite m entlang des Blicks (feuerkugel kürzt), die Kugel folgt der
            // Neigung (Rückmeldung 11.12.: nach oben gezielt flog sie vorher immer im flachen Bogen nach vorn auf den Boden)
            const zp = ziel.punkt.clone();
            this.feuerkugel(p, r, { tempo: L.tempo, groesse: 0.6 + l * 0.6, kugel: 0.14 + 0.3 * l, radius: zw(L.r), schaden: Math.round(zw(L.schaden)), splash: 0, krit: l >= 1, gross: true,
              treff: 0.35 + l * 0.35, lock: null, lenkbar: true, ziel: zp, schwere: 9, weite: L.weite, flut: { stoss: L.stoss, welle: L.welle, ring: L.ring ?? 0.4 } });
          }
          else if (G) this.feuerkugel(p, r, { tempo: L.tempo, groesse: 0.6 + l * 0.5, kugel: 0.12 + 0.25 * l, radius: zw(L.wolke.r), schaden: Math.round(zw(L.schaden)), splash: 0, krit: l >= 1, gross: true,
            treff: 0.3 + l * 0.3, lock: null, lenkbar: true, ziel: ziel.punkt, schwere: 9, stapel: L.stapel, weite: L.weite, wolke: { r: zw(L.wolke.r), dauer: zw(L.wolke.dauer), wind: L.wolke.wind, stapelJeS: L.wolke.stapelJeS } });
          else this.feuerkugel(p, r, { tempo: L.tempo, groesse: 0.6 + l * 0.7, kugel: 0.12 + 0.33 * l, radius: zw(L.flaeche.r), schaden: Math.round(zw(L.schaden)), splash: Math.round(zw(L.flaeche.schaden)),
            krit: l >= 1, gross: true, treff: 0.35 + l * 0.4, lock: null, lenkbar: true, brand: zw(L.brand), ziel: ziel.punkt, schwere: 9 });
        } else if (z.art === 'kette') this.irrlichtKette(p, ziel, lock);
        else if (z.art === 'seuche') this.seuche(p, ziel, lock);
        else if (z.art === 'sog') this.sog(ziel, lock);
        else if (z.art === 'welle') this.welle();
        else if (z.art === 'glut') this.glutring();
        else if (z.art === 'faul') this.faulnebel();
        else if (z.art === 'spitzen') this.spitzen();
        else if (z.art === 'erdwall') this.erdwall();
      }
      if (z.t >= z.dauer) { this.zauberNun = null; this.ladung = 0; }
      return;
    }
    // Rechte Maus: zielen (Kamera rückt näher, Figur schaut in Blickrichtung)
    if (rechts) {
      this.blickNachKamera(true);
      this.steuerung.mod.tempo = 0.8;
      this.kam.ziel = 1;
      h.halte(w.ziel, { schleife: true, voll: true, ein: 0.1 });
    } else if (!this.locker.haltung(this)) h.halte(!w.guertel || this.zauberUhr > 0 || this.imKampf?.() || this.locker.wach(this) ? w.haltung.name : null, w.haltung);
    if (this.druck == null || this.abklingen > 0) return;
    // Heiler und Hexer: eigene linke Maus (klassen.js LINKS), der Magier behält Feuerkugel und Feuerball
    if (this.fk.linksArt?.()) {
      if (links && this.druck >= HALTEN) { this.druck = null; this.fk.linksHalten(); }
      else if (losgelassen && this.druck < HALTEN) { this.fk.linksTippen(); this.abklingen = this.fk.linksAbkling(); }
      return;
    }
    if (links && this.druck >= HALTEN) {
      this.handSeite = null;
      // Kugel zwischen den Händen: sie gehen auf, während sie wächst (2 s), danach halten sie zitternd
      if (neu) { h.spiele('Magier_Laden', { voll: true, ein: 0.08, aus: 0.1 }); h.halte('Magier_Laden_Voll', { schleife: true, voll: true, ein: 0.12 }); }
      else if (this.gesten) { const g = GESTE.laden; h.spiele(g.clip, { von: g.von / 30, bis: g.bis / 30, voll: true, halten: true, ein: 0.08 }); }
      else { h.spiele('Zauber_Feuerball_Start', { voll: true, ein: 0.06, aus: 0.15 }); h.halte('Zauber_Feuerball_Halten', { schleife: true, voll: true, ein: 0.12 }); }
      this.ladung = 0; const ladeZeit = this.fk.kugelLaden(LADEN_ZAUBER);
      if (B) {
        // Kugelblitz: wächst vor der Hand, fliegt nach dem Wurf weiter (folgt z.kp, dann der Flugbahn)
        const kp = vorHand().clone();
        this.zauberNun = { art: 'lang', phase: 'laden', t: 0, ladeZeit, kp, kugel: zb.kugelblitz(kp, { folgen: () => kp, wachsen: ladeZeit }) };
      } else this.zauberNun = { art: 'lang', phase: 'laden', t: 0, ladeZeit, kugel: zb.handFeuer(vorHand(), { folgen: vorHand, radius: 0.45, wachsen: ladeZeit, saugen: true }) };
      this.druck = null;
    } else if (losgelassen && this.druck < HALTEN) {
      // Feuerkugel ab Bild 5 (Ausholen schon drin), Freigabe bei Bild 14 (Funke: gleicher Clip, etwas schneller)
      const g = this.kurzGeste(), tempo = g ? g.tempo : B ? 1.35 : 1.3;
      const dauer = g ? h.spiele(g.clip, { von: g.von / 30, voll: true, ein: g.ein ?? 0.05, aus: 0.2, tempo }) : h.spiele('Zauber_Feuerkugel', { von: 5 / 30, voll: true, ein: 0.05, aus: 0.2, tempo });
      const frei = g ? (g.kontakt - g.von) / 30 / tempo : 9 / 30 / tempo;
      this.zauberNun = { art: 'kurz', t: 0, frei, dauer: g ? frei + ERHOLT / 30 / tempo : dauer * 0.75, hand: zb.handFeuer(vorHand(), { folgen: vorHand, radius: B ? 0.12 : 0.19, wachsen: 0.22 }) };
      this.abklingen = ZE.kurz.abkling ?? 0.32;
    }
  }

  zauberStart(art) {
    const h = this.held, zb = this.zauberbild, ZE = this.E.zauber;
    this.handSeite = null;
    const hand = () => this.zauberHand().add(V(Math.sin(this.steuerung.blick) * 0.2, 0.08, Math.cos(this.steuerung.blick) * 0.2));
    if (art === 'kette' || art === 'gabel' || art === 'seuche' || art === 'sog') {
      // schneller Wurf aus dem Feuerkugel-Clip (Freigabe Bild 14)
      const g = this.geste('q');
      if (g) { h.spiele(g.clip, { von: g.von / 30, voll: true, ein: g.erholt ? 0.06 : 0.03, aus: g.erholt ? 0.25 : 0.15, tempo: g.tempo }); this.zauberNun = { art, t: 0, frei: (g.kontakt - g.von) / 30 / g.tempo, dauer: (g.kontakt - g.von + (g.erholt ?? ERHOLT)) / 30 / g.tempo }; }
      else { const dauer = h.spiele('Zauber_Feuerkugel', { von: 5 / 30, voll: true, ein: 0.03, aus: 0.15, tempo: 1.4 }); this.zauberNun = { art, t: 0, frei: 9 / 30 / 1.4, dauer: dauer * 0.7 }; }
      zb.handFeuer(hand(), { folgen: hand, art: 'irr', radius: 0.11, wachsen: 0.1, dauer: 0.25 });
      this.cd.q = this.fk.zauberAb('q', ZE.q.abkling);
    } else if (art === 'glut' || art === 'faul' || art === 'welle' || art === 'spitzen' || art === 'erdwall') {
      // Glutring (Faulnebel, Welle, Spitzen und Erdwall ebenso): Buch hoch, Hand in den Boden (Bild 23), dann läuft der Ring los
      // mit Gesten: Spitzen (Q der Erde) als Erdblock, die übrigen als Peitschen-Schwung, der den Ring auslöst
      const g = this.geste(this.magierNeu ? (art === 'spitzen' || art === 'erdwall' ? 'heben' : art === 'welle' ? 'welle' : 'e') : art === 'spitzen' ? 'q' : 'e');
      if (g) { h.spiele(g.clip, { von: g.von / 30, voll: true, ein: 0.05, aus: 0.25, tempo: g.tempo }); this.zauberNun = { art, t: 0, frei: (g.kontakt - g.von) / 30 / g.tempo, dauer: (g.kontakt - g.von + (g.erholt ?? ERHOLT)) / 30 / g.tempo }; }
      else { const dauer = h.spiele('Zauber_Glutring', { voll: true, ein: 0.05, aus: 0.25, tempo: 1.25 }); this.zauberNun = { art, t: 0, frei: 23 / 30 / 1.25, dauer: dauer * 0.62 }; }
      if (art === 'spitzen') this.cd.q = this.fk.zauberAb('q', ZE.q.abkling); else this.cd.e = this.fk.zauberAb('e', ZE.e.abkling);
      zb.handFeuer(hand(), { folgen: hand, radius: 0.14, wachsen: 0.45, dauer: 0.6 });
    } else if (art === 'sprung') {
      // Blitzsprung: Glutring-Clip bis Bild 12 (laden, Bögen über den Helden), dann fährt er als Blitz los
      const g = this.geste('sprung');
      if (g) h.spiele(g.clip, { von: g.von / 30, bis: g.bis / 30, tempo: 1.1, voll: true, halten: true, ein: 0.1 });
      else h.spiele('Zauber_Glutring', { von: 2 / 30, bis: 12 / 30, tempo: 1.1, voll: true, halten: true, ein: 0.1 });
      this.zauberNun = { art, t: 0, phase: 'laden', T0: 0.45, blick: this.kam.gier + Math.PI };
      zb.sprungLaden({ folgen: () => this.brust() }, 0.45);
      this.cd.e = this.fk.zauberAb('e', ZE.e.abkling);
    }
    this.druck = null;
  }
  zuFrueh(k, grund = null) { this.wartet = { k, t: 0.35, grund }; }
  // Zu lange gehalten: Kugel weg, kurzer Hauch des Elements und ein leises Pfff; neu laden erst nach erneutem Drücken
  verpuffen(z, p) {
    if (z.kugel) z.kugel.weg = true;
    this.zauberbild.kitMuendung(p.clone(), new T.Vector3(0, 1, 0), 0.45);
    this.zauberbild.ton('puff', { gain: 0.2, dauer: 0.45 }, p);
    this.zauberNun = null; this.ladung = 0; this.held.einmalStop(); this.held.huelle.visible = true;
    this.druck = null; this.abklingen = 0.4;
  }
  // Ulti frei? Läuft oder kommt die Ulti eines Mitspielers, ist die eigene gesperrt (Zeit-Vertrag)
  ultiFrei(k = 'f') { if (!this.zeit.fremdBelegt()) return true; this.zuFrueh(k, 'Die Ulti des Mitspielers läuft'); return false; }

  // Ziel unter dem Fadenkreuz (oder nahe daran), für Nachlenken und Kette
  zielFuer(ziel, kegel = 0.1, max = 45) {
    if (ziel.info?.puppe) return ziel.info.puppe;
    const k = this.kam.k, a = k.position;
    let best = null, bw = kegel;
    for (const t of this.puppen.liste) {
      const d = t.rumpf.clone().sub(a); const l = d.length();
      if (l > max) continue;
      const wkl = d.normalize().angleTo(ziel.richtung);
      if (wkl < bw && !this.strahl(a, d, l - 0.4, true)) { best = t; bw = wkl; }
    }
    return best;
  }

  feuerkugel(p, r, o) {
    const g = { ...o, p: p.clone(), pAlt: p.clone(), pz: p.clone(), start: p.clone(), v: r.clone().multiplyScalar(o.tempo), t: 0, spur: 0 };
    // Bogen: Abwurf etwas höher, so dass die Kugel trotz Schwere genau am Fadenkreuz ankommt (bis 45 m; weiter fällt sie ab).
    // Mit weite zielt der Bogen höchstens weite m weit (Fadenkreuz am Himmel oder weit weg: sonst steiler Bogen hoch in die Luft)
    if (o.schwere && o.ziel) {
      const zp = o.ziel.clone(), zl = zp.distanceTo(p);
      if (o.weite && zl > o.weite) zp.sub(p).multiplyScalar(o.weite / zl).add(p);
      const d = zp.sub(p), l = d.length(), t = Math.min(l, 45) / o.tempo;
      g.v.copy(d).normalize().multiplyScalar(o.tempo);
      g.v.y += 0.5 * o.schwere * t;
    }
    g.kern = this.zauberbild.geschoss(p, { folgen: () => g.pz, radius: o.kugel ?? 0.2, gross: !!o.gross });
    this.geschosse.push(g);
  }

  // Kugel-Abtastung entlang der Flugbahn (Trefferkugel mit Radius statt eines dünnen Strahls)
  formStrahl(a, r, max, radius) {
    this._kugeln ||= new Map();
    const k = Math.round(radius * 100);
    if (!this._kugeln.has(k)) this._kugeln.set(k, new R.Ball(k / 100));
    const w = this.wallH.size ? this.wallH : null;
    const h = this.welt.castShape({ x: a.x, y: a.y, z: a.z }, { x: 0, y: 0, z: 0, w: 1 }, { x: r.x, y: r.y, z: r.z }, this._kugeln.get(k), 0, max, true,
      undefined, undefined, this.kapsel.collider, undefined, w ? (c => !w.has(c.handle)) : undefined);
    if (!h) return null;
    const t = h.time_of_impact ?? h.timeOfImpact;
    return { t, info: this.puppen.handles.get(h.collider.handle, a.clone().addScaledVector(r, t + radius)) || null };
  }

  // Rechte Maus nach dem Wurf: Ziel unter dem Fadenkreuz für alle lenkbaren Kugeln in der Luft (Gegner: folgt ihm, sonst der Punkt)
  lenkNeu() {
    const offen = this.geschosse.filter(g => g.lenkbar && !g.weg && g.t < 4), kb = this.kugeln.filter(k => !k.fertig);
    if (!offen.length && !kb.length) return;
    const z = this.zielpunkt(), puppe = z.info?.puppe && !z.info.puppe.tot ? z.info.puppe : null;
    const ziel = { punkt: z.punkt.clone(), puppe };
    for (const g of offen) { g.lenkZiel = ziel; g.schwere = 0; g.lock = null; g.basis ??= g.v.length(); }
    for (const k of kb) k.lenkZiel = ziel;
  }
  lenkOrt(ziel) { return ziel.puppe && !ziel.puppe.tot ? ziel.puppe.rumpf : ziel.punkt; }
  // Richtung v (Länge bleibt) höchstens um max rad zur Einheitsrichtung soll drehen
  drehZu(v, soll, max) {
    const l = v.length(); if (l < 1e-6) return;
    const ist = v.clone().divideScalar(l), wkl = ist.angleTo(soll);
    if (wkl < 1e-4) return;
    const q = new T.Quaternion().setFromUnitVectors(ist, soll);
    if (wkl > max) q.slerp(new T.Quaternion(), 1 - max / wkl);
    v.copy(ist.applyQuaternion(q).multiplyScalar(l));
  }
  geschosseBild(dt) {
    this.zeitBild = (this.zeitBild ?? 0) + 1;
    for (const g of this.geschosse) {
      g.t += dt;
      g.pAlt.copy(g.p);
      // Gelenkt (rechte Maus): ohne Schwere auf den gewählten Punkt zu, Drehung bis 9 rad/s. Liegt der Punkt seitlich oder hinter
      // der Kugel, bremst sie für die Kurve ab (sonst kreist sie um den Punkt), danach wieder volles Tempo
      if (g.lenkZiel) {
        // auf einen Bodenpunkt: um den Kugelradius höher zielen, sonst streift die Kugel den Boden schon vorher
        const ort = this.lenkOrt(g.lenkZiel), soll = ort.clone().setY(ort.y + (g.lenkZiel.puppe ? 0 : (g.treff || 0.2) * 0.9)).sub(g.p), l = soll.length();
        if (l > 0.05) {
          soll.divideScalar(l);
          const wkl = g.v.clone().normalize().angleTo(soll), v0 = g.v.length(), vSoll = g.basis * klemm(0.55 + 0.45 * Math.cos(wkl), 0.3, 1);
          this.drehZu(g.v, soll, 9 * dt);
          g.v.setLength(v0 + (vSoll - v0) * Math.min(1, dt * 10));
        }
      }
      // Nachlenken auf das Ziel, das beim Abschuss unter dem Fadenkreuz lag
      if (g.lock && !g.lock.tot) {
        const soll = g.lock.rumpf.clone().sub(g.p).normalize(), ist = g.v.clone().normalize();
        const wkl = ist.angleTo(soll), max = (g.gross ? 1.6 : 2.4) * dt;
        if (wkl > 1e-4 && wkl < 1.3) { const q = new T.Quaternion().setFromUnitVectors(ist, soll); q.slerp(new T.Quaternion(), 1 - Math.min(1, max / wkl)); g.v.applyQuaternion(q); }
      }
      if (g.schwere) g.v.y -= g.schwere * dt;
      const schritt = g.v.length() * dt, r = g.v.clone().normalize();
      const hit = this.formStrahl(g.p, r, schritt + 0.05, g.treff || 0.2);
      if (hit) {
        const end = g.p.clone().addScaledVector(r, hit.t + (g.treff || 0) * 0.5);
        this.explosion(end, g, hit.info, r);
        g.weg = true;
      } else g.p.addScaledVector(r, schritt);
      // Kugeln platzen nur bei Kontakt (Gegner, Baum, Boden), nie nach Zeit oder Weg (Rückmeldung 09.12.): über weite m hinaus
      // fällt eine Kugel ohne Schwere ab, bis sie aufschlägt; nach 8 s ohne Kontakt (in den Himmel) verschwindet sie still
      if (!g.weg && g.weite && !g.schwere && g.p.distanceTo(g.start) > g.weite) g.schwere = 9;
      if (g.t > 8) g.weg = true;
      // Spur (Funken, Rauch) zeichnet zauberbild.geschoss
      if (g.weg) g.kern.weg = true;
    }
    this.geschosse = this.geschosse.filter(g => !g.weg);
  }

  // Bodenpunkt unter p (nur Welt), sonst null
  boden(p, tief = 4) {
    const h = this.strahl(p.clone().setY(p.y + 0.3), V(0, -1, 0), tief + 0.3, true, NUR_WELT);
    return h ? p.clone().setY(p.y + 0.3 - h.t) : null;
  }
  // Boden an einem Zielpunkt q, von der Höhe oben aus gesucht. Unter einer Decke träfe das deren Oberseite (Krypta, Gänge): dort knapp vor q beginnen,
  // auf der Linie vom Kopf des Helden, also sicher im Raum. So landet der Zauber auch am Boden, wenn das Fadenkreuz auf Wand oder Gewölbe zeigt
  bodenBei(q, oben, tief) {
    const f = this.steuerung.fuss, z = V(f.x, f.y + 1.5, f.z), r = q.clone().sub(z), l = r.length();
    if (l > 0.5) { r.divideScalar(l); const h = this.strahl(z, r, l, true); z.addScaledVector(r, Math.max(0, (h ? h.t : l) - 0.4)); }
    return (this.strahl(z, V(0, 1, 0), 3.5, true) && this.boden(z.setY(z.y - 0.3), 12)) ||   // boden() beginnt 0,3 m höher
      this.boden(q.clone().setY(oben), tief);
  }

  explosion(p, g, info, r) {
    const rad = g.radius, gross = !!g.gross;
    // Echtes Feuer: Explosion als Volumen, Funken, Rauch, Brandfleck; beim Feuerball Rauchsäule, Staubring und Bodenfeuer
    const b = this.boden(p, Math.max(rad, 3));
    this.zauberbild.einschlag(p, r, { gross, radius: rad, boden: b, brand: g.brand || 0 });
    // Bass unter dem Einschlag (Feuerball nach Ladung, Feuerkugel leicht; Spritzer ohne Fläche ohne Bass)
    // Einschlag aus der Datei (Feuer, Gift, Wasser, Erde, Blut; 10.12.) trägt den Bass schon: dann kein bassKit dazu
    const stamm = this.blutArt ? 'blut' : this.E.art;
    const datei = gross ? toene.hat(stamm === 'feuer' ? 'feuerball_einschlag' : stamm + '_explosion') || toene.hat(stamm + '_einschlag') : toene.hat(stamm + '_einschlag');
    if (datei) { /* Bass in der Datei */ }
    else if (gross) this.bassKit('schlag', 1.1 + 0.5 * klemm(((g.groesse ?? 0.6) - 0.6) / 0.6, 0, 1));
    else if (rad > 0.3) this.bassKit('schlag', 0.7);
    // Wackeln nach Abstand (Rückmeldung 10.12.): nah voll, weit weg (auch außer Sicht) noch ein kurzer kleiner Ruck
    const fern = klemm((p.distanceTo(this.kam.k.position) - 12) / 50, 0, 1);
    this.effekte.wucht({ wackeln: (gross ? 14 : 4) * (1 - fern) + (gross ? 3.5 : 1.5) * fern });
    if (g.krit) this.beiEinschlag?.(1);
    // Brand am Boden (Feuerball): Flammen, die eine Weile Schaden machen
    if (g.brand && b) this.braende.push({ p: b, r: rad * 0.65, t: 0, dauer: g.brand, tick: 0.25, lache: this.blutArt && !!this.E.zauber.lang?.lache });
    if (g.brand && b && this.blutArt && this.E.zauber.lang?.lache) this.zauberbild.blutLache(b.clone(), rad * 0.65, g.brand);   // sichtbare Lache (blutbild.js)
    // Gasbombe (Pesthauch): Wolke am Boden, treibt in Wurfrichtung mit dem Wind
    if (g.wolke) this.wolkeNeu(this.zauberbild.giftWolke(b || this.boden(p, 30) || p.clone(), { r: g.wolke.r, dauer: g.wolke.dauer, wind: g.wolke.wind, richtung: Math.atan2(r.x, r.z) }), g.wolke.stapelJeS);
    // Direkter Treffer
    const direkt = info?.puppe;
    if (direkt) {
      const krit = !!g.krit || info.teil === 'kopf';
      const n = Math.round(info.teil === 'kopf' ? g.schaden * 1.5 : g.schaden);
      if (g.flut) this.wasserStoss(direkt, n, r.clone().setY(0), g.flut.stoss, { krit, wucht: 1 });
      else if (g.fels) this.erdStoss(direkt, n, r.clone().setY(0), 1.2, { krit, liegen: g.fels.umwerfen, wucht: 1.2 });
      else this.treffer(direkt, n, { krit, punkt: p, richtung: r.clone().setY(0).normalize(), wucht: gross ? 1 : 0.6, art: 'zauber', stapel: g.stapel });
      this.stopp = gross ? 0.1 : 0.04;
    }
    if (g.flut) this.flutWelle(b || p, g, direkt);
    if (g.fels) this.felsAufschlag(p, b, g, direkt, r);
    // Druckwelle: alle anderen in Reichweite mit freier Sicht, am Rand noch gut die Hälfte
    if (g.splash > 0) for (const pu of this.puppen.liste) {
      if (pu === direkt) continue;
      const d = Math.min(pu.rumpf.distanceTo(p), pu.p.distanceTo(p));
      if (d > rad + 0.4) continue;
      const zu = pu.rumpf.clone().sub(p); const l = zu.length(); zu.normalize();
      if (l > 0.4 && this.strahl(p.clone().addScaledVector(zu, 0.05), zu, l - 0.35, true)) continue;
      const fall = klemm(1 - d / (rad + 0.4), gross ? 0.5 : 0.3, 1);
      this.treffer(pu, Math.round(g.splash * fall), { krit: !!g.krit, punkt: pu.rumpf.clone().addScaledVector(zu, -0.3), richtung: zu.clone().setY(0).normalize(), wucht: 0.5 * fall + (gross ? 0.4 : 0), art: 'zauber' });
    }
  }

  // Brände am Boden: Flammen und alle halbe Sekunde Schaden für jeden darin
  braendeBild(dt) {
    for (const b of this.braende) {
      b.t += dt; b.tick -= dt;
      if (b.tick <= 0) {
        const Zs = this.E.zustand;
        b.tick = Zs.tick ?? 0.5;
        for (const t of this.puppen.liste) {
          if (Math.hypot(t.p.x - b.p.x, t.p.z - b.p.z) >= b.r + 0.3 || Math.abs(t.p.y - b.p.y) >= 1.2 || t.tot) continue;
          // Blutlache (Blutball): statt Brand-Schaden je Takt ein Blutungs-Stapel
          if (b.lache) this.blutTreffer(t, 0); else this.treffer(t, Zs.schaden ?? 3, { punkt: t.rumpf.clone(), wucht: 0.05, art: 'brand' });
        }
      }
    }
    this.braende = this.braende.filter(b => b.t < b.dauer);
  }

  // Q: Irrlicht-Kette. Erstes Ziel unter dem Fadenkreuz (oder nahe daran), dann springt sie zum nächsten in 7 m, bis zu viermal.
  irrlichtKette(p, ziel, lock) {
    const punkte = [p.clone()];
    const Q = this.E.zauber.q;
    let jetzt = lock || this.zielFuer(ziel, 0.3, Q.weite ?? 32);
    const getroffen = [];
    let schaden = Q.schaden ?? 22;
    while (jetzt && getroffen.length < (Q.ziele ?? 4)) {
      getroffen.push(jetzt);
      punkte.push(jetzt.rumpf.clone());
      const von = jetzt;
      jetzt = this.puppen.liste.filter(t => !getroffen.includes(t) && t.rumpf.distanceTo(von.rumpf) < (Q.sprung ?? 7) && !this.strahl(von.rumpf, t.rumpf.clone().sub(von.rumpf).normalize(), t.rumpf.distanceTo(von.rumpf) - 0.4, true))
        .sort((a, b) => a.rumpf.distanceTo(von.rumpf) - b.rumpf.distanceTo(von.rumpf))[0] || null;
    }
    if (!getroffen.length) {
      const r = ziel.punkt.clone().sub(p); const l = Math.min(Q.weite ?? 30, r.length()); r.normalize();
      const hit = this.strahl(p, r, l, true);
      punkte.push(p.clone().addScaledVector(r, hit ? hit.t : l));
    }
    // Blitz springt von Ziel zu Ziel, grüner Einschlag, danach kreist an jedem ein Irrlicht
    this.zauberbild.kette(punkte, { ziele: getroffen.map(t => ({ folgen: () => t.rumpf })) });
    getroffen.forEach((t, i) => {
      const r = t.rumpf.clone().sub(punkte[i]).setY(0).normalize();
      this.treffer(t, Math.round(schaden), { punkt: t.rumpf.clone(), richtung: r, wucht: 0.55, art: 'zauber' });
      if (this.blutArt && !t.tot) for (let k = 1; k < (Q.blut || 0); k++) this.blutTreffer(t, 0);   // Blutfaden: blut Stapel je Ziel
      schaden *= Q.faktor ?? 0.8;
    });
    this.effekte.wucht({ wackeln: 4 });
    this.stopp = getroffen.length ? 0.05 : 0;
  }

  // E: Glutring. Feuerwelle um den Helden (6 m), Schaden nimmt nach außen ab, stößt weg und lässt taumeln.
  glutring() {
    const Rg = this.E.zauber.e, f = this.steuerung.fuss.clone(), R6 = Rg.r ?? 6;
    this.zauberbild.glutring(f, { radius: R6 });
    this.effekte.wucht({ wackeln: 10 });
    for (const t of this.puppen.liste) {
      const d = Math.hypot(t.p.x - f.x, t.p.z - f.z);
      if (d > R6 + 0.3 || Math.abs(t.p.y - f.y) > 2) continue;
      const r = V(t.p.x - f.x, 0, t.p.z - f.z).normalize();
      this.treffer(t, Math.round(Rg.schaden * (1 - (Rg.abfall ?? 0.4) * d / R6)), { punkt: t.rumpf.clone().addScaledVector(r, -0.3), richtung: r, wucht: 1.0, art: 'zauber' });
      if (this.blutArt && Rg.heilJe) { this.fk.heilen(Rg.heilJe, false); this.zauberbild.blutFaden(t.rumpf.clone(), this.brustF(), { dick: 1.6, immer: true }); }   // Aderlass: heilt je Ziel, Blutfaden zum Helden (blutbild.js)
    }
    this.stopp = 0.06;
  }

  // ---------- Dunkle Blitze (Element-Blatt dunkelblitz) ----------
  // Zustand Ladung: jeder Blitztreffer gibt 1 (max 3, verfliegt nach halten s); bei 3 Überladung: Schaden, Betäubung,
  // Entladung in den Boden, springt auf den Nächsten in 5 m. Danach Schutz vor neuer Betäubung. Alles in Welt-Zeit.
  spaeter(t, fn) { this.spaet.push({ t: this.weltZeit + t, fn }); }

  // Nächste Ziele um a (Sichtlinie frei), ohne die in ausser
  naechste(a, weite, ausser = [], n = 1) {
    return this.puppen.liste.filter(t => !ausser.includes(t) && t.rumpf.distanceTo(a) < weite)
      .filter(t => { const d = t.rumpf.clone().sub(a), l = d.length(); return l < 0.5 || !this.strahl(a, d.normalize(), l - 0.4, true); })
      .sort((x, y) => x.rumpf.distanceTo(a) - y.rumpf.distanceTo(a)).slice(0, n);
  }

  blitzTreffer(t, schaden, { st = 1, betaeubung = 0, ladung = 1, richtung = null, krit = false } = {}) {
    if (!t || t.tot) return;
    const r = richtung ? richtung.clone().setY(0) : V(t.p.x - this.steuerung.fuss.x, 0, t.p.z - this.steuerung.fuss.z);
    if (r.lengthSq() < 1e-6) r.set(0, 0, 1);
    r.normalize();
    this.zauberbild.blitzTreffer(t.rumpf.clone(), st);
    if (schaden > 0) this.treffer(t, Math.round(schaden), { krit, punkt: t.rumpf.clone(), richtung: r, wucht: 0.2 + 0.3 * st, art: 'blitz' });
    else t.leuchten = Math.max(t.leuchten || 0, 0.8);
    this.stopp = Math.max(this.stopp, 0.03 * st);
    this.zauberbild.pulsen(0.5 * st);
    if (t.tot) { if (t.ladungH) { t.ladungH.weg = true; t.ladungH = null; } return; }
    if (betaeubung) this.betaeuben(t, betaeubung);
    if (ladung) this.ladungGeben(t, ladung);
  }
  ladungGeben(t, n = 1) {
    const Z = this.E.zustand;
    if (Z.art !== 'ladung' || t.tot) return;
    t.ladung = Math.min(Z.max, (t.ladung || 0) + n); t.ladungT = this.weltZeit;
    this.ladungBild(t);
    if (t.ladung >= Z.max && !t.ueberladen) { t.ueberladen = true; this.spaeter(0.14, () => this.ueberladung(t)); }
  }
  // Funken an der Brust zeigen die Ladung (neu, sobald sich die Zahl ändert)
  ladungBild(t) {
    const n = t.tot ? 0 : Math.ceil(t.ladung || 0);
    if (n === (t.ladungN || 0) && (n === 0 || t.ladungH)) return;
    t.ladungN = n;
    if (t.ladungH) t.ladungH.weg = true;
    const halten = Math.max(0.2, (t.ladungT ?? this.weltZeit) + (this.E.zustand.halten ?? 4) - this.weltZeit);
    t.ladungH = n > 0 ? this.zauberbild.ladung({ folgen: () => t.rumpf }, n, halten) : null;
  }
  ueberladung(t, { betaeubung = null, springen = true, schaden = null } = {}) {
    t.ladung = 0; t.ueberladen = false; this.ladungBild(t);
    if (t.tot) return;
    const U = this.E.zustand.ueberladung || { schaden: 25, betaeubung: 1.2, boss: 0.5, sprung: 5, schutz: 3 };
    const von = t.rumpf.clone();
    this.zauberbild.ueberladung(von, t.p.clone());
    this.treffer(t, schaden ?? U.schaden, { krit: true, punkt: von.clone(), richtung: V(t.p.x - this.steuerung.fuss.x, 0, t.p.z - this.steuerung.fuss.z).normalize(), wucht: 0.5, art: 'blitz' });
    this.effekte.wucht({ wackeln: 7 });
    if (t.tot) return;
    this.betaeuben(t, betaeubung ?? (this.fk.we.an ? this.fk.we.ueberladung : U.betaeubung), true);
    if (!springen) return;
    const n = this.naechste(von, U.sprung, [t])[0];
    if (n) this.spaeter(0.08, () => { if (n.tot) return; this.zauberbild.blitz(von, n.rumpf.clone(), { breite: 0.6, leben: 0.25 }); this.blitzTreffer(n, 0, { st: 0.6 }); });
  }
  // Betäubung mit Schutz danach (sonst ließe sich ein Gegner dauerhaft festhalten); immer: Schutz zählt nicht
  betaeuben(t, s, immer = false) {
    const U = this.E.zustand.ueberladung || { boss: 0.5, schutz: 3 }, jetzt = this.weltZeit;
    if (!immer && t.schutzBis > jetzt && !(t.betaeubtBis > jetzt)) return;
    t.betaeubtBis = Math.max(t.betaeubtBis || 0, jetzt + s); t.schutzBis = t.betaeubtBis + U.schutz;
    this.puppen.betaeuben?.(t, s, U.boss);
    this.zauberbild.betaeubt({ folgen: () => t.rumpf }, s * (t.w?.standhaft ? U.boss : 1));
  }
  // je Bild (Welt-Zeit): Ladung verfliegt nach halten s ohne neuen Treffer
  blitzZustand(dW) {
    if (dW <= 0) return;
    const halten = this.E.zustand.halten ?? 4;
    for (const t of this.puppen.liste) {
      if (t.ladung > 0 && this.weltZeit - t.ladungT > halten) { t.ladung = Math.max(0, t.ladung - dW); if (Math.ceil(t.ladung) !== t.ladungN) { t.ladungN = Math.ceil(t.ladung); } }
    }
  }

  // Links tippen: Funke trifft sofort (Ziel unter dem Fadenkreuz, bis weite m) und springt auf einen Nachbarn
  blitzFunke(p, ziel) {
    const Z = this.E.zauber.kurz;
    const t = this.zielFuer(ziel, 0.1, Z.weite + 4);
    if (t && t.rumpf.distanceTo(p) <= Z.weite + 1) {
      this.zauberbild.funke(p, t.rumpf.clone().add(V(0, 0.05, 0)));
      this.blitzTreffer(t, Z.schaden, { st: 0.75 });
      const sp = Z.sprung;
      for (const n of sp ? this.naechste(t.rumpf, sp.weite, [t], sp.n) : []) {
        this.spaeter(0.06, () => { if (n.tot) return; this.zauberbild.blitz(t.rumpf.clone(), n.rumpf.clone(), { breite: 0.45, leben: 0.2, neu: [0] }); this.blitzTreffer(n, Z.schaden * sp.faktor, { st: 0.45 }); });
      }
    } else {
      const r = ziel.punkt.clone().sub(p); const l = Math.min(Z.weite, r.length()); r.normalize();
      const hit = this.strahl(p, r, l, true);
      this.zauberbild.funke(p, p.clone().addScaledVector(r, hit ? hit.t : l), { ende: !!hit });
    }
    this.effekte.wucht({ wackeln: 2 });
  }

  // Links halten: Kugelblitz fliegt langsam zum Fadenkreuz, zappt unterwegs jeden in zapp.r, entlädt am Ende (Fläche nach Ladung)
  kugelblitzLos(z, p, ziel) {
    const Z = this.E.zauber.lang;
    const r = ziel.punkt.clone().sub(p).normalize();
    this.kugeln.push({ p: p.clone(), r, weg: 0, max: Z.weite, zapp: Z.zapp.alle * 0.5, ladung: z.ladung ?? this.ladung, kp: z.kp, h: z.kugel });
    z.kugel = null;
    this.effekte.wucht({ wackeln: 3 });
  }
  kugelnBild(dW) {
    if (!this.kugeln.length || dW <= 0) return;
    const Z = this.E.zauber.lang;
    this.zeitBild = (this.zeitBild ?? 0) + 1;
    for (const k of this.kugeln) {
      // Gelenkt (rechte Maus): Kugelblitz dreht zum gewählten Punkt (bis 5 rad/s)
      if (k.lenkZiel) {
        const soll = this.lenkOrt(k.lenkZiel).clone().sub(k.p), l = soll.length();
        if (l > 0.05) { this.drehZu(k.r, soll.divideScalar(l), 5 * dW); k.r.normalize(); }
      }
      const s = (Z.tempo ?? 9) * dW;
      const hit = this.formStrahl(k.p, k.r, s + 0.05, 0.25);
      let ende = false;
      if (hit) { k.p.addScaledVector(k.r, Math.max(0, hit.t)); ende = true; }
      // Kugelblitz platzt nur bei Kontakt (Rückmeldung 09.12.); nach max × 3 m ohne Kontakt verpufft er still
      else { k.p.addScaledVector(k.r, s); k.weg += s; if (k.weg >= k.max * 3) { k.fertig = true; if (k.h) k.h.weg = true; this.zauberbild.ton?.('puff', { gain: 0.15 }, k.p); continue; } }
      k.kp.copy(k.p);
      k.zapp -= dW;
      if (k.zapp <= 0 && Z.zapp) {
        k.zapp = Z.zapp.alle;
        for (const t of this.naechste(k.p, Z.zapp.r, [], 6)) { this.zauberbild.blitz(k.p, t.rumpf.clone(), { breite: 0.55, leben: 0.14, neu: [0, 0.05] }); this.blitzTreffer(t, Z.zapp.schaden, { st: 0.45 }); }
      }
      if (ende) { k.fertig = true; this.kugelEnde(k); }
    }
    this.kugeln = this.kugeln.filter(k => !k.fertig);
  }
  kugelEnde(k) {
    const Z = this.E.zauber.lang, l = klemm(k.ladung, 0, 1), E = Z.ende || { r: [2, 4], schaden: [20, 60] };
    const R = E.r[0] + (E.r[1] - E.r[0]) * l, S = E.schaden[0] + (E.schaden[1] - E.schaden[0]) * l;
    if (k.h) k.h.weg = true;
    const b = this.boden(k.p, 3);
    this.zauberbild.kugelEnde(k.p.clone(), { boden: b, r: R });
    if (!toene.hat('blitz_einschlag')) this.bassKit('schlag', 1.0 + 0.5 * l);   // die Datei trägt den Bass schon
    this.effekte.wucht({ wackeln: 6 + 6 * l });
    if (l >= 1) this.beiEinschlag?.(1);
    for (const t of this.naechste(k.p, R + 0.3, [], 12)) {
      const d = t.rumpf.distanceTo(k.p);
      this.spaeter(0.03, () => this.blitzTreffer(t, S * klemm(1 - 0.5 * d / R, 0.5, 1), { st: 1, krit: l >= 1 }));
    }
  }

  // Q: Gabelblitz. Erstes Ziel unter dem Fadenkreuz, jeder Treffer gabelt auf die nächsten (gabel) in sprung m, stufen tief
  gabelblitz(p, ziel, lock) {
    const Z = this.E.zauber.q;
    const erst = lock || this.zielFuer(ziel, 0.3, Z.weite);
    if (!erst || erst.rumpf.distanceTo(p) > Z.weite + 2) {
      const r = ziel.punkt.clone().sub(p); const l = Math.min(Z.weite, r.length()); r.normalize();
      const hit = this.strahl(p, r, l, true), end = p.clone().addScaledVector(r, hit ? hit.t : l);
      this.zauberbild.gabelAst(p, end, 1);
      if (hit) { const b = this.boden(end, 1.5); if (b) this.zauberbild.figur(b, 1.2, { glut: 1.2 }); }
      return;
    }
    const getroffen = [erst], stufen = [[{ von: null, t: erst }]];
    for (let s = 1; s < (Z.stufen ?? 3); s++) {
      const neu = [];
      for (const { t } of stufen[s - 1]) for (const n of this.naechste(t.rumpf, Z.sprung, getroffen, Z.gabel ?? 2)) { getroffen.push(n); neu.push({ von: t, t: n }); }
      if (!neu.length) break;
      stufen.push(neu);
    }
    const ST = [1, 0.8, 0.62];
    stufen.forEach((liste, s) => this.spaeter(s * 0.11, () => {
      for (const { von, t } of liste) {
        const a = von ? von.rumpf.clone() : p.clone();
        this.zauberbild.gabelAst(a, t.rumpf.clone(), ST[s] ?? 0.55);
        this.blitzTreffer(t, Z.schaden * Math.pow(Z.faktor ?? 0.75, s), { st: ST[s] ?? 0.55, richtung: t.rumpf.clone().sub(a) });
      }
    }));
    this.effekte.wucht({ wackeln: 5 });
  }

  // ---------- Pesthauch (Element-Blatt pesthauch) ----------
  // Zustand Gift: jeder Treffer legt Stapel an (bis stapelMax), je Stapel proStapel Schaden je Sekunde (Tick alle tick s).
  // Ohne neuen Stapel bleibt alles dauer s, danach fällt je Sekunde einer weg. Ab schwaechung.ab Stapeln macht ein Gegner
  // weniger Schaden (gegner.js), stirbt er mit mindestens platzen.ab Stapeln, platzt er zu einer kleinen Wolke. Alles in Welt-Zeit.
  stapelGeben(t, n = 1) {
    const Z = this.E.zustand;
    if (Z.art !== 'gift' || !t || t.tot || n <= 0) return;
    const g = t.gift ||= { n: 0, seit: 0, tick: 0, h: null };
    g.n = Math.min(Z.stapelMax, Math.ceil(g.n) + n); g.seit = this.weltZeit; t.geplatzt = false;
    // Bild neu (Dunst, Striche über dem Kopf): die Haltezeit läuft im Bild wie in der Mechanik von vorn
    if (g.h) g.h.weg = true;
    g.h = this.zauberbild.vergiftet({ folgen: () => t.rumpf }, Math.ceil(g.n), Z.dauer);
    t.schwaechung = Math.ceil(g.n) >= Z.schwaechung.ab ? Z.schwaechung.schaden : 0;
  }
  // Zustände eines Ziels löschen (Gift, Blutung, Ladung, nass, erschüttert, Schwächung)
  zustaendeWeg(t) {
    if (t.ladung || t.ueberladen) { t.ladung = 0; t.ueberladen = false; this.ladungBild(t); }
    if (t.gift || t.schwaechung) this.giftWeg(t);
    if (t.nassH || t.nassBis) this.nassWeg(t);
    if (t.erschH || t.erschBis || t.versenkt) this.erdeWeg(t);
    t.blut = null; t.brennt = null;
  }
  // Tote verlieren ihre Zustände (Rückmeldung 11.12.: ein besiegter Mitspieler hatte nach der Wiederkehr noch Gift). Die Zustände
  // laufen nur über lebende Ziele (puppen.liste); wer stirbt, fiel heraus und kam mit den alten Stapeln zurück. Gilt auch für
  // Strohmänner und Gegner, die wieder aufstehen.
  toteAufraeumen() {
    for (const t of this.puppen.alle ?? []) if (t.tot && (t.gift || t.blut || t.ladung || t.ueberladen || t.schwaechung || t.nassH || t.nassBis || t.erschH || t.erschBis || t.versenkt || t.brennt)) this.zustaendeWeg(t);
  }
  giftWeg(t) {
    if (t.gift?.h) t.gift.h.weg = true;
    t.gift = null; t.schwaechung = 0;
  }
  // Tod mit Gift (n = Stapel des tödlichen Treffers): ab platzen.ab Stapeln platzt er, die Wolke treibt vom Helden weg
  giftTod(t, n = 0) {
    const Z = this.E.zustand, k = Math.min(Z.stapelMax, Math.ceil(t.gift?.n || 0) + n);
    this.giftWeg(t);
    if (t.geplatzt || k < Z.platzen.ab) return;
    t.geplatzt = true;
    const P = Z.platzen, f = this.steuerung.fuss;
    this.wolkeNeu(this.zauberbild.platzen(t.p.clone(), { r: P.r, dauer: P.dauer, wind: 0.2, richtung: Math.atan2(t.p.x - f.x, t.p.z - f.z) }), P.stapelJeS);
  }
  // Gaswolke W (zauberbild: giftWolke, faulnebel, platzen, Pestwolke): je Sekunde jeS Stapel für jeden darin.
  // start: Anteil des ersten Stapels beim Betreten (0,5 = nach einer halben Sekunde); blind: Gegner darin verlieren den Helden
  wolkeNeu(W, jeS = 1, { start = 0.5, blind = 0 } = {}) {
    if (W) this.wolken.push({ W, jeS, start, blind, acc: new Map() });
  }
  wolkenBild(dW) {
    for (const w of this.wolken) {
      const W = w.W;
      if (W.weg || W.u >= 1) { w.fertig = true; continue; }
      for (const t of this.puppen.liste) {
        if (t.tot || Math.hypot(t.p.x - W.m.x, t.p.z - W.m.z) > W.r + 0.3 || Math.abs(t.p.y - W.m.y) > 2) continue;
        const a = (w.acc.get(t) ?? w.start) + dW * w.jeS;
        if (a >= 1) { this.stapelGeben(t, 1); w.acc.set(t, a - 1); } else w.acc.set(t, a);
        if (w.blind && t.w) t.blind = Math.max(t.blind || 0, w.blind);
      }
    }
    this.wolken = this.wolken.filter(w => !w.fertig);
  }
  // ---------- Blut (Element-Blatt blut) ----------
  // Treffer des Helden: Lebensraub, wenn das Ziel schon blutet; dann ein Stapel, bei max platzt die Fontäne
  blutTreffer(t, schaden) {
    const Z = this.E.zustand;
    if (t.blut?.n > 0 && schaden > 0) { this.fk.heilen(schaden * Z.raub); this.zauberbild.blutFaden(t.rumpf.clone(), this.brustF()); }
    if (t.tot) { t.blut = null; return; }
    const b = t.blut ||= { n: 0, seit: 0, tick: 0 };
    b.n++; b.seit = this.weltZeit;
    if (b.n < Z.max) this.zauberbild.blutung(t.rumpf.clone(), b.n);   // Tropfen je Stapel, ab 3 ein Rinnsal (blutbild.js)
    if (b.n >= Z.max) {
      t.blut = null;
      this.zauberbild.blutFontaene(t.rumpf.clone(), { boden: t.p.y });
      this.treffer(t, Z.fontaene, { punkt: t.rumpf.clone(), wucht: 0.6, art: 'blut', krit: true });
    }
  }
  // je Bild (Welt-Zeit): Blutungs-Schaden im Takt, Stapel verfallen nach dauer s ohne neuen Treffer
  blutZustand(dW) {
    if (dW <= 0) return;
    const Z = this.E.zustand, blut = Z.art === 'blutung';
    for (const t of this.puppen.liste) {
      const b = t.blut; if (!b) continue;
      if (t.tot || !blut || this.weltZeit - b.seit > Z.dauer) { t.blut = null; continue; }
      b.tick += dW;
      if (b.tick >= Z.tick) { b.tick -= Z.tick; this.treffer(t, Math.round(b.n * Z.proStapel), { punkt: t.rumpf.clone(), wucht: 0, art: 'blut', reaktion: 'keine' }); }
    }
  }
  // Blutpreis: wird eine Abklingzeit (Q/E/R der Klasse, Q/E des Magiers) neu gesetzt, kostet das Leben, dafür ist sie kürzer
  blutPreis() {
    const P = this.E.zustand.preis, alt = this._cdAlt ||= {};
    for (const [quelle, cd] of [['w', this.cd], ['k', this.fk.cd]]) for (const k of Object.keys(cd || {})) {
      const id = quelle + k;
      if (cd[k] > (alt[id] ?? 0) + 0.5) { cd[k] *= P.abkling; this.fk.kosten(P.leben); }
      alt[id] = cd[k];
    }
  }
  // je Bild (Welt-Zeit): Wolken, Gift-Schaden im Takt, Stapel verfallen, Schwächung
  giftZustand(dW) {
    if (dW <= 0) return;
    const Z = this.E.zustand, gift = Z.art === 'gift';
    if (gift) this.wolkenBild(dW);
    for (const t of this.puppen.liste) {
      const g = t.gift; if (!g) continue;
      if (t.tot || !gift || g.n <= 0) { this.giftWeg(t); continue; }
      g.tick += dW;
      if (g.tick >= Z.tick) {
        g.tick -= Z.tick;
        const n = Math.ceil(g.n), s = Math.round(n * Z.proStapel * Z.tick);
        // faulen: dunkelt nach (verkohlen ohne Kruste, Stärke aus dem Blatt)
        t.verkohlen?.brennen(0.3 * n * Z.tick);
        if (s > 0) this.treffer(t, s, { punkt: t.rumpf.clone(), wucht: 0, art: 'gift', reaktion: 'keine' });
        if (t.tot) { this.giftTod(t); continue; }
      }
      if (this.weltZeit - g.seit > Z.dauer) g.n = Math.max(0, g.n - dW);
      t.schwaechung = Math.ceil(g.n) >= Z.schwaechung.ab ? Z.schwaechung.schaden : 0;
    }
  }
  // Q: Seuche. Klumpen aufs Ziel unter dem Fadenkreuz (Schaden, +stapel), dann springen seine Stapel als Schwaden auf bis zu
  // ziele − 1 Nachbarn in sprung m (Anteil weitergabe, mindestens 1). Wirkung, wenn das Bild ankommt (zeiten aus gift.js).
  seuche(p, ziel, lock) {
    const Q = this.E.zauber.q;
    const erst = lock || this.zielFuer(ziel, 0.3, Q.weite);
    if (!erst || erst.rumpf.distanceTo(p) > Q.weite + 2) {
      const r = ziel.punkt.clone().sub(p); const l = Math.min(Q.weite, r.length()); r.normalize();
      const hit = this.strahl(p, r, l, true);
      this.zauberbild.seuche([p.clone(), p.clone().addScaledVector(r, hit ? hit.t : l)]);
      return;
    }
    const kette = [erst];
    while (kette.length < Q.ziele) { const n = this.naechste(kette.at(-1).rumpf, Q.sprung, kette)[0]; if (!n) break; kette.push(n); }
    const h = this.zauberbild.seuche([p.clone(), ...kette.map(t => t.rumpf.clone())], { ziele: kette.map(t => ({ folgen: () => t.rumpf })) });
    kette.forEach((t, i) => this.spaeter(h.zeiten?.[i] ?? 0.1 + i * 0.35, () => {
      if (t.tot) return;
      if (!i) { this.treffer(t, Q.schaden, { punkt: t.rumpf.clone(), richtung: V(t.p.x - p.x, 0, t.p.z - p.z).normalize(), wucht: 0.5, art: 'zauber', stapel: Q.stapel }); return; }
      const vor = Math.ceil(kette[i - 1].gift?.n || Q.stapel);
      this.stapelGeben(t, Math.max(1, Math.round(vor * Q.weitergabe)));
    }));
    this.effekte.wucht({ wackeln: 4 });
  }
  // E: Faulnebel. Gas bricht um den Helden aus (+stapel), der Nebel liegt dauer s, darin stapelJeS je Sekunde;
  // Gegner darin verlieren den Helden blind s aus den Augen (gegner.js)
  faulnebel() {
    const Z = this.E.zauber.e, f = this.steuerung.fuss.clone();
    const W = this.zauberbild.faulnebel(f, { r: Z.r, dauer: Z.dauer });
    for (const t of this.puppen.liste) {
      if (t.tot || Math.hypot(t.p.x - f.x, t.p.z - f.z) > Z.r + 0.3 || Math.abs(t.p.y - f.y) > 2) continue;
      this.stapelGeben(t, Z.stapel);
      if (t.w) t.blind = Math.max(t.blind || 0, Z.blind);
    }
    this.wolkeNeu(W, Z.stapelJeS, { start: 0, blind: Z.blind });
  }

  // ---------- Schwarzwasser (Element-Blatt schwarzwasser) ----------
  // Zustand durchnässt: jeder Zauber- und Kit-Treffer macht nass (zustand.dauer s, erneuert sich), Gegner sind langsamer
  // (langsamer, der Hauptmann × boss). Ein Stoß aus Wasser auf einen Nassen wirft ihn umwerfen s um, danach kurz Schutz,
  // damit sich keiner dauerhaft am Boden halten lässt. Alles in Welt-Zeit.
  nassMachen(t) {
    const Z = this.E.zustand;
    if (Z.art !== 'nass' || !t || t.tot) return;
    t.nassBis = this.weltZeit + Z.dauer;
    if (t.nassH) t.nassH.weg = true;
    t.nassH = this.zauberbild.nass({ folgen: () => t.rumpf }, Z.dauer);
    this.puppen.nass?.(t, Z.dauer, 1 - Z.langsamer * (t.w?.standhaft ? Z.boss : 1));
  }
  istNass(t) { return (t.nassBis ?? 0) > this.weltZeit; }
  nassWeg(t) {
    if (t.nassH) t.nassH.weg = true;
    t.nassH = null; t.nassBis = 0; t.umSchutz = 0;
    this.puppen.nass?.(t, 0, 1);
  }
  // Treffer aus Wasser: Schaden, Schub m Meter in r, macht nass. Fällt um, wenn er schon nass war oder um gilt
  // (ohne Schutz, sonst taumelt er nur); hoch: wird so hoch geworfen. Wer fällt, schlägt mit einem Platsch auf.
  wasserStoss(t, schaden, r, m, { wucht = 0.6, krit = false, reaktion = 'leicht', um = false, liegen = null, hoch = 0 } = {}) {
    if (!t || t.tot) return;
    const Z = this.E.zustand, lg = liegen ?? Z.umwerfen ?? 1.2;
    const faellt = (um || this.istNass(t)) && !((t.umSchutz ?? 0) > this.weltZeit);
    if (faellt) t.umSchutz = this.weltZeit + lg + 1.5;
    const rr = V(r.x, 0, r.z); if (rr.lengthSq() < 1e-6) rr.set(0, 0, 1); rr.normalize();
    this.treffer(t, Math.round(schaden), { krit, punkt: t.rumpf.clone(), richtung: rr, wucht, art: 'zauber', reaktion: faellt ? 'um' : um ? 'schwer' : reaktion, liegen: faellt ? lg : null });
    if (t.tot) return;
    if (m > 0) this.puppen.schub?.(t, rr, m);
    if (hoch > 0) this.puppen.hoch?.(t, hoch);
    if (faellt && t.w) this.spaeter(Math.max(0.45, hoch > 0 ? 2 * Math.sqrt(2 * hoch / 22) : 0), () => this.zauberbild.platsch(t.p.clone(), { st: 0.8 + 0.2 * Math.min(2, hoch) }));
  }
  // Links tippen: Peitsche aufs Ziel unter dem Fadenkreuz (höchstens weite m), Hieb im Wechsel links und rechts.
  // Knall nach FLUT.peitsche s: Schaden, Stoß stoss m vom Helden weg, nass (war es schon nass, fällt es um)
  peitsche(p, ziel, lock) {
    const K = this.E.zauber.kurz, zb = this.zauberbild;
    this.peitschSeite = this.peitschSeite === 1 ? -1 : 1;
    const t = lock && !lock.tot ? lock : this.zielFuer(ziel, 0.25, K.weite);
    if (!t || t.rumpf.distanceTo(p) > K.weite + 1) {
      const r = ziel.punkt.clone().sub(p); const l = Math.min(K.weite, r.length()); r.normalize();
      const hit = this.strahl(p, r, l, true);
      zb.peitsche(p, p.clone().addScaledVector(r, hit ? hit.t : l), { seite: this.peitschSeite });
      return;
    }
    const h = zb.peitsche(p, t.rumpf.clone(), { folgen: () => t.rumpf, seite: this.peitschSeite });
    this.spaeter(h?.an ?? FLUT.peitsche, () => {
      if (t.tot) return;
      const f = this.steuerung.fuss;
      this.wasserStoss(t, K.schaden, V(t.p.x - f.x, 0, t.p.z - f.z), K.stoss, { wucht: 0.5 });
      this.stopp = Math.max(this.stopp, 0.04);
    });
  }
  // Flutkugel: die Ringwelle läuft mit welle m/s bis radius; wen sie erreicht: Schaden (Anteil ring, nach Abstand),
  // Stoß bis stoss m nach außen, nass; Nasse fallen um
  flutWelle(m, g, direkt) {
    const F = g.flut, R = g.radius;
    for (const t of this.puppen.liste) {
      if (t === direkt || t.tot) continue;
      const d = Math.hypot(t.p.x - m.x, t.p.z - m.z);
      if (d > R + 0.4 || Math.abs(t.p.y - m.y) > 2) continue;
      const fall = klemm(1 - d / (R + 0.4), 0.3, 1);
      this.spaeter(d / F.welle, () => this.wasserStoss(t, g.schaden * F.ring * fall, V(t.p.x - m.x, 0, t.p.z - m.z), F.stoss * fall, { wucht: 0.3 + 0.4 * fall, krit: !!g.krit }));
    }
  }
  // Q: Sog. Strudel am Boden unter dem Fadenkreuz (so weit es reicht, weite = Strahl des Fadenkreuzes; ein Gegner dort: unter ihm), zieht dauer s lang
  // alle in r m zur Mitte, dann Fontäne: Schaden, hoch m hochgeworfen, fällt um, nass
  sog(ziel, lock) {
    const Q = this.E.zauber.q, f = this.steuerung.fuss;
    const t0 = lock && !lock.tot ? lock : this.zielFuer(ziel, 0.08, Q.weite + 2);
    const q = t0 ? t0.p.clone() : ziel.punkt.clone();
    const r = V(q.x - f.x, 0, q.z - f.z), l = r.length();
    // Reichweite = Sichtweite des Fadenkreuzes (Rückmeldung 10.12.: keine Grenze); nur ohne Treffer (Himmel) am Ende des Strahls
    if (l > Q.weite) { r.multiplyScalar(Q.weite / l); q.set(f.x + r.x, ziel.traf ? q.y : f.y, f.z + r.z); }
    this.sogAuf(this.bodenBei(q, Math.max(q.y, f.y) + 3, 30) || q.setY(ziel.traf ? q.y : f.y), Q);
  }
  // Strudel am Bodenpunkt m mit den Zahlen Q { r, dauer, schaden, hoch } (Magier Q, Strudelnagel des Schützen)
  sogAuf(m, Q) {
    const zb = this.zauberbild;
    const drin = () => this.puppen.liste.filter(t => !t.tot && Math.hypot(t.p.x - m.x, t.p.z - m.z) < Q.r + 0.3 && Math.abs(t.p.y - m.y) < 2.5);
    zb.sog(m, { r: Q.r, dauer: Q.dauer, ziele: drin().map(t => ({ folgen: () => t.rumpf })) });
    let tt = 0;
    this.laeufe.push(dW => {
      tt += dW;
      if (tt < Q.dauer) {
        // ziehen: bis etwa 1,2 m an die Mitte, so dass jeder zum Ende der Zeit dort ankommt (höchstens 8 m/s)
        for (const t of drin()) {
          const dx = m.x - t.p.x, dz = m.z - t.p.z, d = Math.hypot(dx, dz), rest = d - 1.2;
          this.puppen.halten?.(t, 0.15);   // im Strudel gefangen: läuft nicht gegen den Zug an
          if (rest <= 0) continue;
          const s = Math.min(rest, Math.min(8, rest / Math.max(0.12, Q.dauer - tt)) * dW);
          this.puppen.zug?.(t, V(dx / d * s, 0, dz / d * s));
        }
        return true;
      }
      for (const t of drin()) this.wasserStoss(t, Q.schaden, V(t.p.x - m.x, 0, t.p.z - m.z), 0, { um: true, hoch: Q.hoch, wucht: 0.8 });
      this.effekte.wucht({ wackeln: 6 });
      return false;
    });
  }
  // E: Welle. Rollt vom Helden in Blickrichtung als Kegel kegel° bis weite m (Front wie im Bild: welleZeit); wen sie
  // erreicht: Schaden, Stoß stoss m nach außen, wirft um, nass
  // Z: eigene Zahlen (Brandung, Brandungshieb, Druckwelle der Waffenklassen, waffenelement.js) { kegel, weite, hoehe, schaden, stoss, um };
  // ausser: schon getroffen
  welle(Z = this.E.zauber.e, { m = null, richtung = this.kam.gier + Math.PI, ausser = [] } = {}) {
    const f = (m || this.steuerung.fuss).clone(), halb = Z.kegel / 2 * Math.PI / 180;
    const bild = this.zauberbild.welle(f, { richtung, halb, weite: Z.weite, hoehe: Z.hoehe });
    this.effekte.wucht({ wackeln: 6 });
    const getroffen = new Set(ausser);
    let tt = 0;
    this.laeufe.push(dW => {
      tt += dW;
      for (const t of this.puppen.liste) {
        if (t.tot || getroffen.has(t)) continue;
        const dx = t.p.x - f.x, dz = t.p.z - f.z, d = Math.hypot(dx, dz);
        if (d > Z.weite + 0.6 || Math.abs(t.p.y - f.y - (bild?.hang?.(wd(Math.atan2(dx, dz), richtung), d) ?? 0)) > 2.5) continue;   // die Welle läuft Treppen hinab, die Treffer mit ihr
        if (d > 0.8 && Math.abs(wd(Math.atan2(dx, dz), richtung)) > halb + Math.atan2(t.radius ?? 0.35, d)) continue;
        if (tt < welleZeit(d, Z.weite)) continue;
        getroffen.add(t);
        this.wasserStoss(t, Z.schaden, V(dx, 0, dz), Z.stoss, { um: Z.um ?? true, wucht: 0.9 });
      }
      return tt < FLUT.welle.dauer + 0.1;
    });
  }

  // ---------- Grabeserde (Element-Blatt grabeserde) ----------
  // Zustand erschüttert: jeder Zauber- und Kit-Treffer erschüttert (zustand.dauer s, erneuert sich). Erschütterte nehmen bonus mehr
  // Schaden, ein Treffer ab schwer wirft sie umwerfen s um (Hauptmann × boss, siehe treffer), danach kurz Schutz. Alles in Welt-Zeit.
  erschuettern(t) {
    const Z = this.E.zustand;
    if (Z.art !== 'erschuettert' || !t || t.tot) return;
    t.erschBis = this.weltZeit + Z.dauer;
    if (t.erschH) t.erschH.weg = true;
    t.erschH = this.zauberbild.erschuettert({ folgen: () => t.rumpf }, Z.dauer);
  }
  istErschuettert(t) { return (t.erschBis ?? 0) > this.weltZeit; }
  erdeWeg(t) {
    if (t.erschH) t.erschH.weg = true;
    t.erschH = null; t.erschBis = 0; t.umSchutz = 0;
    if (t.versenkt) { t.versenkt = false; this.puppen.versenken?.(t, 0, 0.1); }
  }
  umFrei(t) { return !((t.umSchutz ?? 0) > this.weltZeit); }
  // Erd-Treffer, der umwirft (Felsbrocken, Rollen): Schaden, Schub m in r, fällt liegen s um (danach Schutz), hoch: so hoch geworfen.
  // um = false: nur schwer getroffen (ein Erschütterter fällt trotzdem, wenn der Treffer schwer genug ist)
  erdStoss(t, schaden, r, m, { wucht = 0.8, krit = false, um = true, liegen = null, hoch = 0, reaktion = 'schwer' } = {}) {
    if (!t || t.tot) return;
    const Z = this.E.zustand, lg = (liegen ?? Z.umwerfen ?? 1.2) * (t.w?.standhaft ? Z.boss ?? 1 : 1);
    const faellt = um && this.umFrei(t);
    if (faellt) t.umSchutz = this.weltZeit + lg + 1.5;
    const rr = V(r.x, 0, r.z); if (rr.lengthSq() < 1e-6) rr.set(0, 0, 1); rr.normalize();
    this.treffer(t, Math.round(schaden), { krit, punkt: t.rumpf.clone(), richtung: rr, wucht, art: 'zauber', reaktion: faellt ? 'um' : reaktion, liegen: faellt ? lg : null, kippen: !faellt });
    if (t.tot) return;
    if (m > 0) this.puppen.schub?.(t, rr, m);
    if (hoch > 0) this.puppen.hoch?.(t, hoch);
    if (faellt && t.w) this.spaeter(Math.max(0.45, hoch > 0 ? 2 * Math.sqrt(2 * hoch / 22) : 0), () => this.zauberbild.hinfallen(t.p.clone(), { st: 1 }));
  }
  // Links tippen: Dreckwurf aufs Ziel unter dem Fadenkreuz (höchstens weite m), streut wie Schrot. Treffer, wenn die Erde ankommt
  // (Abstand / FELS.dreck s): Schaden, erschüttert, blenden s geblendet (verliert den Helden wie im Faulnebel)
  dreckwurf(p, ziel, lock) {
    const K = this.E.zauber.kurz, zb = this.zauberbild, o = { krumen: K.krumen, streuung: K.streuung, weite: K.weite };
    const t = lock && !lock.tot ? lock : this.zielFuer(ziel, 0.25, K.weite);
    if (!t || t.rumpf.distanceTo(p) > K.weite + 1) {
      const r = ziel.punkt.clone().sub(p); const l = Math.min(K.weite, r.length()); r.normalize();
      const hit = this.strahl(p, r, l, true);
      zb.dreckwurf(p, p.clone().addScaledVector(r, hit ? hit.t : l), { ...o, treffer: false });
      return;
    }
    const h = zb.dreckwurf(p, t.rumpf.clone(), { ...o, folgen: () => t.rumpf });
    this.spaeter(h?.an ?? t.rumpf.distanceTo(p) / FELS.dreck, () => {
      if (t.tot) return;
      const f = this.steuerung.fuss;
      this.treffer(t, K.schaden, { punkt: t.rumpf.clone(), richtung: V(t.p.x - f.x, 0.001, t.p.z - f.z).setY(0).normalize(), wucht: 0.35, art: 'zauber', reaktion: 'leicht' });
      if (!t.tot && t.w) t.blind = Math.max(t.blind || 0, K.blenden);
      this.stopp = Math.max(this.stopp, 0.03);
    });
  }
  // Felsbrocken: wer in r m um den Aufschlag steht, bekommt die Hälfte (nach Abstand) und wird weggestoßen. Liegt der Aufschlag
  // am Boden, rollt der Brocken rollen m in Flugrichtung weiter (rollWeg, wie im Bild): wen er erreicht, Schaden (0,4) und umwerfen
  felsAufschlag(p, b, g, direkt, r) {
    const R0 = g.radius, m = b || p, getroffen = new Set(direkt ? [direkt] : []);
    for (const t of this.puppen.liste) {
      if (getroffen.has(t) || t.tot) continue;
      const d = Math.hypot(t.p.x - m.x, t.p.z - m.z);
      if (d > R0 + 0.4 || Math.abs(t.p.y - m.y) > 2) continue;
      const fall = klemm(1 - d / (R0 + 0.4), 0.3, 1);
      getroffen.add(t);
      this.erdStoss(t, g.schaden * 0.5 * fall, V(t.p.x - m.x, 0, t.p.z - m.z), 1.2 * fall, { um: false, krit: !!g.krit, wucht: 0.4 + 0.5 * fall });
    }
    if (!b || p.y - b.y >= 1.6) return;
    const D = V(r.x, 0, r.z); if (D.lengthSq() < 1e-6) return; D.normalize();
    const start = b.clone(), weite = g.fels.rollen, q = V();
    let tt = 0;
    this.laeufe.push(dW => {
      tt += dW;
      q.copy(start).addScaledVector(D, rollWeg(tt, weite));
      for (const t of this.puppen.liste) {
        if (t.tot || getroffen.has(t)) continue;
        if (Math.hypot(t.p.x - q.x, t.p.z - q.z) > 0.6 + (t.radius ?? 0.35) || Math.abs(t.p.y - q.y) > 2.5) continue;
        getroffen.add(t);
        this.erdStoss(t, g.schaden * 0.4, D, 1.5, { liegen: g.fels.umwerfen, wucht: 1 });
      }
      return tt < FELS.rollen.dauer;
    });
  }
  // Q: Spitzen. Vom Helden in Blickrichtung bricht eine Linie aus Steinspitzen bis weite m auf (breite m). Wen sie erreicht
  // (spitzenZeit nach Abstand, wie im Bild): Schaden, hoch m angehoben, hält FELS.spitzen.halt s fest
  // Q: eigene Zahlen { weite, breite, schaden, hoch }, ausser: schon getroffen (Waffenklassen, waffenelement.js)
  spitzen(Q = this.E.zauber.q, { m = null, richtung = this.kam.gier + Math.PI, ausser = [], art = 'zauber' } = {}) {
    const S = FELS.spitzen, f = (m || this.steuerung.fuss).clone();
    const D = V(Math.sin(richtung), 0, Math.cos(richtung));
    const lage = t => { const dx = t.p.x - f.x, dz = t.p.z - f.z; return { d: dx * D.x + dz * D.z, q: Math.abs(dx * D.z - dz * D.x) }; };
    const auf = t => { const { d, q } = lage(t); return !t.tot && d > 0.3 && d < Q.weite + 0.5 && q < Q.breite / 2 + (t.radius ?? 0.35) && Math.abs(t.p.y - f.y) < 2.5; };
    this.zauberbild.spitzen(f, { richtung, weite: Q.weite, breite: Q.breite, ziele: this.puppen.liste.filter(auf).map(t => ({ folgen: () => t.rumpf })) });
    this.effekte.wucht({ wackeln: 5 });
    const getroffen = new Set(ausser), ende = spitzenZeit(Q.weite) + 0.3;
    let tt = 0;
    this.laeufe.push(dW => {
      tt += dW;
      for (const t of this.puppen.liste) {
        if (getroffen.has(t) || !auf(t)) continue;
        const zt = spitzenZeit(lage(t).d) + 0.02;
        if (tt < zt || tt > zt + 0.3) continue;
        getroffen.add(t);
        this.treffer(t, Q.schaden, { punkt: t.rumpf.clone(), richtung: D.clone(), wucht: 0.8, art, reaktion: 'schwer' });
        if (t.tot) continue;
        this.puppen.hoch?.(t, Q.hoch);
        this.puppen.halten?.(t, S.halt + 2 * Math.sqrt(2 * Q.hoch / 22));
      }
      return tt < ende;
    });
  }
  // E: Erdwall. Platten stellen sich im Bogen FELS.wall.abstand m vor dem Helden (Blickrichtung) auf, laenge m breit, hoehe m hoch,
  // stehen dauer s. Feste Quader halten Gegner auf, eigene Schüsse und Strahlen gehen durch (wallH). Wer auf der Linie steht:
  // Schaden, stoss m nach außen (wer innen steht, so weit, dass er hinter der Wand landet). Ein neuer Wall ersetzt den alten.
  erdwall(Z = this.E.zauber.e, { richtung = this.kam.gier + Math.PI } = {}) {
    const W = FELS.wall, f = this.steuerung.fuss.clone(), R0 = W.abstand;
    this.wallWeg();
    const h = this.zauberbild.erdwall(f, { richtung, laenge: Z.laenge, hoehe: Z.hoehe, dauer: Z.dauer });
    const schritt = Z.laenge / R0 / W.platten, halb = schritt * W.platten / 2;
    for (const t of this.puppen.liste) {
      const dx = t.p.x - f.x, dz = t.p.z - f.z, d = Math.hypot(dx, dz);
      if (Math.abs(d - R0) > 0.9 + (t.radius ?? 0.35) * 0.5 || Math.abs(t.p.y - f.y) > 2) continue;
      if (Math.abs(wd(Math.atan2(dx, dz), richtung)) > halb + 0.15) continue;
      this.treffer(t, Z.schaden, { punkt: t.rumpf.clone(), richtung: V(dx, 0, dz).normalize(), wucht: 0.9, art: 'zauber', reaktion: 'schwer' });
      if (!t.tot) this.puppen.schub?.(t, V(dx, 0, dz), Z.stoss + Math.max(0, R0 + 0.4 - d));
    }
    this.effekte.wucht({ wackeln: 6 });
    const w = { h, cs: [], bis: this.weltZeit + Z.dauer };
    this.waelle.push(w);
    // Quader je Platte, wenn sie steht (etwas überlappend, damit keine Lücken bleiben)
    this.spaeter(W.an, () => {
      if (w.weg) return;
      const q = new T.Quaternion();
      for (let i = 0; i < W.platten; i++) {
        const a = richtung + (i - (W.platten - 1) / 2) * schritt, x = f.x + Math.sin(a) * R0, z = f.z + Math.cos(a) * R0;
        const b = this.bodenBei(V(x, f.y, z), f.y + 3, 8) || V(x, f.y, z);
        q.setFromAxisAngle(V(0, 1, 0), a);
        const c = festerQuader(this.welt, { x, y: b.y + Z.hoehe / 2 - 0.3, z }, { x: R0 * schritt / 2 + 0.12, y: Z.hoehe / 2 + 0.3, z: 0.32 }, q);
        w.cs.push(c); this.wallH.add(c.handle);
      }
    });
  }
  wallAbbau(w) {
    w.weg = true; w.h.weg = true;
    for (const c of w.cs) { this.wallH.delete(c.handle); this.welt.removeCollider(c, false); }
    w.cs = [];
  }
  wallWeg() { for (const w of this.waelle) this.wallAbbau(w); this.waelle = []; }
  // R (Magier, Grabeserde): Steinhagel auf den Boden am Fadenkreuz (höchstens weite m; ein Gegner dort: unter ihm). Die Steine
  // brauchen FELS.hagel.fall s, dann trifft der Hagel dauer s lang alle 0,4 s jeden im Kreis r m (dps je Sekunde)
  steinhagel() {
    const R0 = this.E.zauber.r, d = this.fk.def('r'), Rr = d?.laenger ? { ...R0, dauer: R0.dauer + d.laenger } : R0, f = this.steuerung.fuss, ziel = this.zielpunkt(), takt = 0.4;
    const t0 = this.zielFuer(ziel, 0.08, Rr.weite + 2);
    const q = t0 ? t0.p.clone() : ziel.punkt.clone();
    const v = V(q.x - f.x, 0, q.z - f.z), l = v.length();
    if (l > Rr.weite) { v.multiplyScalar(Rr.weite / l); q.set(f.x + v.x, ziel.traf ? q.y : f.y, f.z + v.z); }
    const m = this.bodenBei(q, Math.max(q.y, f.y) + 3, 30) || q.setY(ziel.traf ? q.y : f.y);
    this.zauberbild.steinhagel(m, { r: Rr.r, dauer: Rr.dauer });
    let tt = 0, tick = takt;
    this.laeufe.push(dW => {
      tt += dW;
      if (tt < FELS.hagel.fall) return true;
      tick += dW;
      if (tick >= takt) {
        tick -= takt;
        for (const t of this.puppen.liste) {
          if (t.tot || Math.hypot(t.p.x - m.x, t.p.z - m.z) > Rr.r + 0.3 || Math.abs(t.p.y - m.y) > 2.5) continue;
          this.treffer(t, Math.max(1, Math.round(Rr.dps * takt)), { punkt: t.kopf?.clone() ?? t.rumpf.clone(), richtung: V(t.p.x - f.x, 0, t.p.z - f.z).normalize(), wucht: 0.3, art: 'zauber', reaktion: 'leicht' });
          if (d?.langsam && !t.tot) this.puppen.langsam?.(t, d.langsam, 0.5);
        }
      }
      return tt < FELS.hagel.fall + Rr.dauer;
    });
    return m;
  }
  // F: Grabeinsturz (Ulti, nach dem Ruck in Welt-Zeit): Ziel i sackt bei grab.zeit(i).sinken um FELS.grab.tief m ein (Schaden f.schaden),
  // bleibt gefangen, bei raus stößt eine Spitze es FELS.grab.hoch m heraus und es fällt um
  grabBild(u, tl) {
    const F = this.E.zauber.f, G = FELS.grab, Z = this.E.zustand;
    for (const g of u.grab) {
      const t = g.t;
      if (!g.sank && tl >= g.zeit.sinken) {
        g.sank = true;
        if (t.tot) { g.raus = true; continue; }
        const r = V(t.p.x - u.mitte.x, 0, t.p.z - u.mitte.z);
        this.treffer(t, F.schaden, { krit: true, punkt: t.rumpf.clone(), richtung: r.lengthSq() > 1e-4 ? r.normalize() : V(0, 0, 1), wucht: 0.6, art: 'zauber', reaktion: 'keine', kippen: false });
        if (t.tot) { g.raus = true; continue; }
        t.versenkt = true;
        this.puppen.versenken?.(t, G.tief, G.sinken);
        this.puppen.halten?.(t, g.zeit.raus - g.zeit.sinken + 0.1);
      }
      if (g.sank && !g.raus && tl >= g.zeit.raus) {
        g.raus = true;
        if (t.tot) continue;
        t.versenkt = false;
        this.puppen.versenken?.(t, 0, 0.12);
        const lg = Z.umwerfen * (t.w?.standhaft ? Z.boss : 1);
        t.umSchutz = this.weltZeit + lg + 1.5;
        this.puppen.schaden?.(t, 0, { richtung: V(t.p.x - u.mitte.x, 0, t.p.z - u.mitte.z).normalize(), wucht: 1, reaktion: 'um', leuchten: 0, liegen: lg });
        this.puppen.hoch?.(t, G.hoch);
        this.puppen.stoss(t, V(0, 0, 1), 0.8, 0);
        if (t.w) this.spaeter(2 * Math.sqrt(2 * G.hoch / 22), () => this.zauberbild.hinfallen(t.p.clone(), { st: 1.2 }));
      }
    }
  }
  // Freier Weg für eine Kugel (nur Welt, keine Ziele): Strecke bis zum ersten Hindernis
  weltWeg(a, r, max, radius = 0.3) {
    this._kugeln ||= new Map();
    const k = Math.round(radius * 100);
    if (!this._kugeln.has(k)) this._kugeln.set(k, new R.Ball(k / 100));
    const pred = c => !this.puppen.handles.has(c.handle) && !this.wallH.has(c.handle);
    const h = this.welt.castShape({ x: a.x, y: a.y, z: a.z }, { x: 0, y: 0, z: 0, w: 1 }, { x: r.x, y: r.y, z: r.z }, this._kugeln.get(k), 0, max, true,
      undefined, undefined, this.kapsel.collider, undefined, pred);
    return h ? (h.time_of_impact ?? h.timeOfImpact) : max;
  }
  // E: Blitzsprung. Laden (Bögen über den Helden), dann fährt er als Blitz bis weite m in Blickrichtung (vor Wänden halt),
  // trifft alles auf der Linie, landet und entlädt sich (Fläche, Betäubung)
  sprungBild(z) {
    const s = this.steuerung, h = this.held, Z = this.E.zauber.e;
    s.mod.tempo = 0; s.mod.blick = z.blick;
    if (z.phase === 'laden' && z.t >= z.T0) {
      z.phase = 'flug'; z.t = 0;
      const dir = V(Math.sin(z.blick), 0, Math.cos(z.blick));
      const f = s.fuss.clone(), a = f.clone().setY(f.y + 1.0);
      const d = Math.max(0, Math.min(Z.weite, this.weltWeg(a, dir, Z.weite, 0.32) - 0.35));
      const q = a.clone().addScaledVector(dir, d);
      const land = this.boden(q, 6) || q.clone().setY(f.y);
      z.land = land;
      const spuren = [];
      for (let i = 1; i <= 4; i++) { const b = this.boden(f.clone().addScaledVector(dir, d * i / 5).setY(f.y + 1), 3); if (b) spuren.push(b); }
      this.zauberbild.sprung(a, land.clone().setY(land.y + 1.0), spuren);
      h.huelle.visible = false;
      for (const t of this.puppen.liste) {
        const rx = t.p.x - f.x, rz = t.p.z - f.z, entlang = rx * dir.x + rz * dir.z, quer = Math.abs(rx * dir.z - rz * dir.x);
        if (entlang > 0 && entlang < d + 0.6 && quer < 1.0 && Math.abs(t.p.y - f.y) < 2) this.spaeter(entlang / 70, () => this.blitzTreffer(t, Z.schaden, { st: 0.8, richtung: dir }));
      }
      this.effekte.wucht({ wackeln: 5 });
    } else if (z.phase === 'flug' && z.t >= 0.1) {
      z.phase = 'landung'; z.t = 0;
      s.zurueck(z.land, z.blick);
      h.huelle.visible = true;
      const g = this.geste('landung');
      const dauer = h.spiele(g ? g.clip : 'Zauber_Glutring', { von: (g ? g.von : 17) / 30, tempo: 1.1, voll: true, ein: 0.02, aus: 0.25 });
      z.frei = (23 - 17) / 30 / 1.1; z.dauer = Math.min(dauer, 0.6);
    } else if (z.phase === 'landung') {
      if (!z.fertig && z.t >= z.frei) {
        z.fertig = true;
        const m = s.fuss.clone(), E = Z.ende;
        this.zauberbild.sprungEntladung(m, { r: E.r, held: { folgen: () => this.brust() } });
        this.effekte.wucht({ wackeln: 10 }); this.stopp = 0.08;
        for (const t of this.puppen.liste) if (Math.hypot(t.p.x - m.x, t.p.z - m.z) < E.r + 0.3 && Math.abs(t.p.y - m.y) < 2) this.blitzTreffer(t, E.schaden, { st: 1, betaeubung: E.betaeubung });
      }
      if (z.t >= z.dauer) this.zauberNun = null;
    }
  }

  // ---------- F: Ulti „Schwarzes Feuer“ ----------
  // Sofort am Fadenkreuz: Boden dort (höchstens ULTI.reich m weit, Gegner unter dem Fadenkreuz rasten ein), kein Zielkreis.
  // Die Welt friert ein (Riss im Clip), die Kamera fährt um den Helden, jeder Gegner im Umkreis bekommt eine glühende Kerbe,
  // beim Ruck bricht es am Zielpunkt los: Druckwelle, Säule aus schwarzem Feuer, jede Kerbe explodiert, wenn die Welle ankommt.
  ultiPunkt() {
    const s = this.steuerung.fuss, ziel = this.zielpunkt(ULTI.reich + 60);
    const t = this.zielFuer(ziel, 0.08, ULTI.reich + 4);
    const p = t ? t.p.clone() : ziel.punkt;
    const r = V(p.x - s.x, 0, p.z - s.z), l = r.length();
    if (l > 1e-3) r.divideScalar(l); else r.set(Math.sin(this.steuerung.blick), 0, Math.cos(this.steuerung.blick));
    // Gegner: genau dort. Boden oder Wand: etwas davor. Himmel oder zu weit: am Rand der Reichweite.
    const d = Math.max(ULTI.nah, Math.min(ULTI.reich, t ? l : ziel.traf ? l - 0.5 : ULTI.reich));
    const q = V(s.x + r.x * d, 0, s.z + r.z * d);
    // Von dort nach unten suchen, Start knapp über dem Blickstrahl (höchstens 10 m über dem Helden)
    const c = this.kam.k.position, rh = Math.hypot(ziel.richtung.x, ziel.richtung.z);
    let y = c.y + (rh > 1e-3 ? ziel.richtung.y * Math.hypot(q.x - c.x, q.z - c.z) / rh : 0);
    if (t) y = Math.max(y, p.y + 0.5);
    y = Math.min(Math.max(y, s.y - 4), s.y + 10) + 1;
    return this.bodenBei(q.setY(y - 1), y, 30);   // unter einer Decke der Boden darunter: sonst lag die Ulti auf dem Gewölbe und traf niemanden
  }

  ultiStart() {
    const h = this.held, s = this.steuerung, U = ULTI, blut = this.blutArt;
    let mitte = this.ultiPunkt() || s.fuss.clone();
    // Blut: das Herz hängt höchstens 9 m vor dem Helden, getroffen wird wie bisher rund um ihn
    if (blut) { const v = V(mitte.x - s.fuss.x, 0, mitte.z - s.fuss.z), l = v.length(); if (l > 9) mitte = this.boden(V(s.fuss.x + v.x / l * 9, s.fuss.y + 2, s.fuss.z + v.z / l * 9), 30) || s.fuss.clone().addScaledVector(v, 9 / l); }
    const um = blut ? s.fuss.clone() : mitte, ab = t => Math.hypot(t.p.x - um.x, t.p.z - um.z);
    const R = this.E.zauber.f.r ?? U.r;
    const ziele = this.puppen.liste.filter(t => !t.tot && ab(t) < R && Math.abs(t.p.y - mitte.y) < 3).sort((a, b) => ab(a) - ab(b));
    const weit = Math.hypot(mitte.x - s.fuss.x, mitte.z - s.fuss.z);
    const blick = weit > 0.5 ? Math.atan2(mitte.x - s.fuss.x, mitte.z - s.fuss.z) : s.blick;
    // viele Ziele: Kerben enger setzen, damit alle vor der Entladung glühen
    const kerbeAb = Math.min(U.kerbeAb, (U.los - 0.3 - U.kerbe) / Math.max(1, ziele.length - 1));
    // mit Gesten: Arm über dem Kopf halten (Bodenschlag bis Bild 12), der Rest startet so, dass die Hände beim Ruck (los) den Boden treffen
    const g = this.geste('ulti'), ganz = !!g && g.bis == null;   // ganz: der neue Clip läuft durch, Kontakt genau beim Ruck
    const dauer = ganz ? h.spiele(g.clip, { voll: true, ein: 0.08, aus: 0.35, tempo: g.kontakt / 30 / U.los }) : g ? h.spiele(g.clip, { von: g.von / 30, bis: g.bis / 30, voll: true, halten: true, ein: 0.1 }) : h.spiele('Zauber_Ulti', { voll: true, ein: 0.08, aus: 0.35, tempo: U.tempo });
    this.zauberNun = { art: 'ulti', t: 0, dauer: g ? U.los + 0.4 : Math.max(U.los + 0.4, dauer - 0.3), clip: g ? g.clip : 'Zauber_Ulti', blick, wz: null,
      schlag: g && !ganz ? U.los - (g.kontakt - g.bis) / 30 : null };
    const blitz = this.blitzArt, gift = this.giftArt, wasser = this.wasserArt, erde = this.erdArt, F = this.E.zauber.f;
    // Pesthauch: Gas wird im Einfrieren in die Hand gesogen, die Wolke liegt danach an griff.wolke
    // Schwarzwasser: Wasser steigt in die Hand, hinter der Mitte wächst die Wand (griff.flut)
    const hand = gift || wasser ? { folgen: () => h.punkt('Middle1R') || s.fuss.clone().setY(s.fuss.y + 1.4) } : null;
    const griff = this.zauberbild.ulti(mitte, { held: { folgen: () => s.fuss }, hand, ziele: ziele.map(t => ({ folgen: () => t.rumpf, y: t.p.y })), r: R,
      frost: U.frost, kerbe: U.kerbe, kerbeAb, los: U.los, welle: U.welle, gewitter: blitz ? 1.2 : 0, nach: blitz ? F.nach : undefined });
    // Feuer: Treffer, sobald die Welle ankommt (wie die Explosion der Kerbe im Bild).
    // Blitz (Gewitter): Kerben laden jeden auf 2, nach dem Ruck schlägt es dauer s lang alle alle s ein, dann Schluss-Entladung.
    // Pesthauch: Ausbruch 0,22 s nach dem Ruck, das Gas rollt mit 8 m/s nach außen
    // Schwarzwasser (Sturzflut): Treffer in ultiBild, wenn die Wand ankommt (griff.flut.zeit)
    // Grabeserde (Grabeinsturz): Einsinken und Herausstoßen in grabBild nach griff.grab.zeit(i)
    const treffer = blitz || wasser && !blut || erde ? [] : ziele.map((t, i) => ({ t: blut ? U.los + 0.12 + i * 0.04 : gift ? U.los + 0.22 + ab(t) / 8 : U.los + ab(t) / U.welle + i * 0.05, puppe: t, d: ab(t) }));
    const marken = blitz ? ziele.map((t, i) => ({ t: U.kerbe + i * kerbeAb, puppe: t })) : [];
    this.ultiNun = { t: 0, mitte, blick, weit, treffer, marken, ziele, kino: false, los: false, rs: blitz ? { los: false, i: 0 } : null, griff, gift, blut, wolke: false, wasser, geflutet: new Set(),
      grab: erde ? ziele.map((t, i) => ({ t, zeit: griff?.grab?.zeit(i) ?? { sinken: 0.4 + i * 0.06, raus: 2.8 } })) : null };
    this.ulti = 0;
    const fz = this.zeit.anmelden(U.frost, U.los);
    this.beiUlti?.({ frost: U.frost, los: U.los, id: fz.id, von: fz.von });   // Mitspieler frieren mit ein
    this.druck = null;
    this.held.zielKorrektur && (this.held.zielKorrektur.an = false);
  }

  // Ulti eines Mitspielers: auch hier steht die Welt samt eigenem Helden, alles wird grau, bis er entlädt
  // Kommt sie, während die eigene läuft (fast gleichzeitig angekündigt), hält sie den eigenen Helden bis zu ihrem Ende nicht an
  fremdeUlti(frost = ULTI.frost, los = ULTI.los, id = null, von = 'anderer', el = null) { if (el && !this.eigeneUlti()) this.zauberbild.akzentVon?.(el); this.fremd = { t: 0, frost, los, parallel: this.eigeneUlti() }; this.zeit.anmelden(frost, los, von, id); }
  // Eigene Ulti läuft (Magier oder Klasse): dann steht die Welt in der Vereinigung beider Fenster, der eigene Held wird nicht gehalten
  eigeneUlti() { return !!(this.ultiNun || this.fk?.ultiNun); }
  fremdBild(dt) {
    const f = this.fremd; if (!f) { this.fremdSteht = false; this.fremdFrost = 0; return; }
    f.t += dt;
    const halt = f.t >= f.frost && f.t < f.los;
    const fr = f.t < f.los ? glatt((f.t - f.frost) / 0.16) : 1 - glatt((f.t - f.los) / 0.12);
    this.fremdSteht = halt; this.fremdFrost = fr;
    if (this.eigeneUlti() || f.parallel) { this.gefroren = this.eigeneUlti() ? this.gefroren || halt : halt; this.frost = this.eigeneUlti() ? Math.max(this.frost, fr) : fr; this.fremdHalt = false; }
    else { this.gefroren = halt; this.frost = fr; this.fremdHalt = halt; }
    if (f.t > f.los + 0.15) { this.fremd = null; this.fremdHalt = false; this.fremdSteht = false; this.fremdFrost = 0; this.zauberbild.akzentVon?.(null); if (!this.eigeneUlti()) { this.gefroren = false; this.frost = 0; } }
  }

  // je Schritt (echte Zeit): Einfrieren, Kamerafahrt, Entladung, Treffer
  ultiBild(dt) {
    const u = this.ultiNun; if (!u) return;
    const U = ULTI;
    u.t += dt;
    this.gefroren = (u.t >= U.frost && u.t < U.los) || this.fremdSteht;
    this.frost = Math.max(u.t < U.los ? glatt((u.t - U.frost) / 0.16) : 1 - glatt((u.t - U.los) / 0.12), this.fremdFrost);
    if (!u.kino && u.t >= U.frost) { u.kino = true; u.sicht = this.gangRichtung(this.steuerung.fuss, u.blick); this.kam.kinoStart(this.ultiFahrt(u), () => ({ p: this.steuerung.fuss, blick: u.sicht })); }
    if (!u.los && u.t >= U.los) { u.los = true; this.stopp = 0; this.beiEinschlag?.(2); this.effekte.wucht({ wackeln: 22 }); }
    for (const m of u.marken) if (!m.erledigt && u.t >= m.t) { m.erledigt = true; const t = m.puppe; if (!t.tot) { t.ladung = 2; t.ladungT = this.weltZeit + 6; this.ladungBild(t); } }
    // Blitz (Rückschlag): beim Ruck alle Ziele zugleich, dann zwei Nachschläge
    if (u.rs && u.los) {
      const Rs = u.rs, F = this.E.zauber.f;
      if (!Rs.los) { Rs.los = true; for (const t of u.ziele) if (!t.tot) this.blitzTreffer(t, F.schaden, { st: 1.3, betaeubung: F.betaeubung, richtung: V(t.p.x - u.mitte.x, 0, t.p.z - u.mitte.z) }); this.stopp = 0.12; this.beiEinschlag?.(2); }
      while (Rs.i < F.nach.length && u.t >= U.los + F.nach[Rs.i]) { for (const t of u.ziele) if (!t.tot) this.treffer(t, F.nachSchaden, { punkt: t.rumpf.clone(), richtung: V(0, 1, 0), wucht: 0.4, art: 'zauber' }); Rs.i++; }
    }
    const RA = (this.E.zauber.f.r ?? U.r) + 1;
    for (const z of u.treffer) {
      if (z.erledigt || u.t < z.t) continue;
      z.erledigt = true;
      const t = z.puppe; if (t.tot) continue;
      const r = V(t.p.x - u.mitte.x, 0, t.p.z - u.mitte.z); if (r.lengthSq() < 1e-4) r.set(0, 0, 1); r.normalize();
      if (u.gift) { const F = this.E.zauber.f; this.treffer(t, F.schaden, { krit: z.d < 3, punkt: t.rumpf.clone(), richtung: r, wucht: 0.7, art: 'zauber', stapel: F.stapel }); continue; }
      // Blut: Blutende je Stapel mehr, der Held bekommt einen Teil als Leben zurück
      if (u.blut) { const F = this.E.zauber.f, s = F.platzen + F.jeStapel * (t.blut?.n || 0); t.blut = null; this.treffer(t, s, { punkt: t.rumpf.clone(), richtung: r, wucht: 1.0, art: 'blut', krit: true }); this.fk.heilen(Math.round(s * F.saugen)); continue; }
      this.treffer(t, Math.round((this.E.zauber.f.ausbruch ?? 75) * (1 - 0.5 * z.d / RA)), { krit: z.d < 3, punkt: t.rumpf.clone(), richtung: r, wucht: 1.2, art: 'zauber' });
    }
    // Sturzflut: wer im Bogen ±halb steht, wenn die Wand ihn erreicht: Schaden, Stoß zum Helden, hochgeworfen, liegt umwerfen s
    if (u.wasser && u.los && u.griff?.flut) {
      const W = u.griff.flut, F = this.E.zauber.f, tl = u.t - U.los;
      for (const t of this.puppen.liste) {
        if (t.tot || u.geflutet.has(t)) continue;
        const dx = t.p.x - W.m.x, dz = t.p.z - W.m.z, d = Math.hypot(dx, dz);
        if (d > W.r0 + 1 || Math.abs(t.p.y - W.m.y) > 4) continue;
        if (d > 0.8 && Math.abs(wd(Math.atan2(dx, dz), W.richtung)) > W.halb + Math.atan2(t.radius ?? 0.35, d)) continue;
        if (tl < W.zeit(d, t.p)) continue;
        u.geflutet.add(t);
        this.wasserStoss(t, F.schaden, V(-dx, 0, -dz), F.stoss, { um: true, liegen: F.umwerfen, hoch: F.hoch, wucht: 1.2 });
      }
    }
    if (u.grab && u.los) this.grabBild(u, u.t - U.los);
    // Pestwolke: wer in der Wolke steht, bekommt weiter Stapel (die Wolke treibt vom Helden weg)
    if (u.gift && !u.wolke && u.griff?.wolke) { u.wolke = true; this.wolkeNeu(u.griff.wolke, this.E.zauber.f.stapelJeS, { start: 0 }); }
    const ende = u.rs ? U.los + this.E.zauber.f.nach.at(-1) + 0.8 : u.wasser ? U.los + FLUT.sturz.dauer + 0.3 : U.los + 1.2;
    if (u.t > ende && u.treffer.every(z => z.erledigt) && (!u.grab || u.grab.every(g => g.raus)) && (!u.gift || u.wolke || u.t > ende + 2)) { this.ultiNun = null; this.gefroren = this.fremdSteht; this.frost = this.fremdFrost; }
  }

  // Gewitter: ein Einschlag aus der Zelle über dem Zielpunkt; meist in den Gegner mit der meisten Ladung, jeder vierte ins Leere
  wolkenPunkt(M) { return V(M.x + (Math.random() * 2 - 1) * 2.6, M.y + 7.2 + Math.random() * 0.6 - 0.4, M.z + (Math.random() * 2 - 1) * 2.2); }
  gewitterOpfer(u) {
    const M = u.mitte, F = this.E.zauber.f;
    return this.puppen.liste.filter(t => Math.hypot(t.p.x - M.x, t.p.z - M.z) < F.r + 1 && Math.abs(t.p.y - M.y) < 4);
  }
  gewitterSchlag(u, i) {
    const F = this.E.zauber.f, M = u.mitte, nah = this.gewitterOpfer(u);
    const t = i % 4 === 3 || !nah.length ? null : nah.sort((a, b) => (b.ladung || 0) - (a.ladung || 0) + (Math.random() - 0.5) * 1.2)[0];
    if (t) {
      this.zauberbild.blitzEinschlag(this.wolkenPunkt(M), t.rumpf.clone().add(V(0, 0.35, 0)), { st: 1, boden: t.p.clone(), figur: 1.3 });
      this.blitzTreffer(t, F.schaden, { st: 1.1, betaeubung: F.betaeubung, richtung: V(t.p.x - M.x, 0, t.p.z - M.z) });
    } else {
      const q = V(M.x + (Math.random() * 2 - 1) * 4.5, M.y + 2, M.z + (Math.random() * 2 - 1) * 4);
      const b = this.boden(q, 6) || q.setY(M.y);
      this.zauberbild.blitzEinschlag(this.wolkenPunkt(M), b.clone(), { st: 1, boden: b, figur: 1.7 });
    }
    this.effekte.wucht({ wackeln: 5 });
  }
  // Schluss: Blitze verbinden nahe Gegner, jeder wird aus der Zelle getroffen und überlädt (Schaden, lange Betäubung)
  gewitterSchluss(u) {
    const F = this.E.zauber.f, M = u.mitte, L = this.gewitterOpfer(u);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (L[i].p.distanceTo(L[j].p) < 6) this.zauberbild.blitz(L[i].rumpf.clone(), L[j].rumpf.clone(), { breite: 0.9, leben: 0.5, neu: [0, 0.08, 0.18] });
    for (const t of L) {
      this.zauberbild.blitzEinschlag(this.wolkenPunkt(M), t.rumpf.clone(), { st: 1.2 });
      this.ueberladung(t, { betaeubung: F.ende.betaeubung, springen: false, schaden: F.ende.schaden });
    }
    this.zauberbild.figur(M, 6, { glut: 1.4, glutDauer: 2 });
    this.effekte.wucht({ wackeln: 18 }); this.stopp = 0.12; this.beiEinschlag?.(2);
  }

  // Enge Räume: Blickwinkel entlang des Gangs, so nah wie möglich an w. Steht der Gegner direkt am Helden, zeigt w oft quer zum Gang: Die Kamera klebte
  // dann hinter ihm an der Wand und sah ins leere Gewölbe. Im Freien bleibt w. Nur für Kamera und Bild, Treffer und Körper bleiben beim Ziel
  gangRichtung(p, w) {
    if (!this.kam.eng) return w;
    const a = V(p.x, p.y + 1.5, p.z), weit = (x, max) => this.strahl(a, V(Math.sin(x), 0, Math.cos(x)), max, true)?.t ?? max; let b = null;
    for (let i = -10; i <= 10; i++) { const d = i * 0.157, n = weit(w + d, 6) + weit(w + d + Math.PI, 4) - 0.9 * Math.abs(d); if (!b || n > b.n) b = { n, w: w + d }; }
    return b.w;
  }

  // Kamerafahrt ab dem Einfrieren (Punkte im Rahmen des Helden: x links, y hoch, z vorn): vorn um ihn herum, seitlich an ihm vorbei, über
  // seine Schulter aufs Ziel und dort langsam näher, solange es wächst. Er bleibt bis zum Schlag im Bild, erst danach der Schnitt nach hinten oben.
  // hoch: Bildmitte über dem Boden am Ziel, je nachdem, wie hoch das Element dort wächst
  ultiFahrt(u) {
    const d = ULTI.los - ULTI.frost, my = u.mitte.y - this.steuerung.fuss.y, w = Math.max(4, u.weit), art = this.blutArt ? 'blut' : this.E.art;
    const eng = this.kam.eng, feuer = art === 'feuer';   // enge Räume: tiefer zielen, unter der Decke hängen Rabe und Herz auch tiefer (formen.js _gang)
    const hoch = Math.min({ feuer: 3.4, blitz: 2.6, gift: 0.9, wasser: 2.6, erde: 2.2, blut: 2.6 }[art] ?? 1.0, eng ? 1.9 : 9), weit = eng ? klemm(u.weit, 2.9, feuer ? 4 : 9) : feuer ? Math.min(5, w * 0.55) : Math.min(10, w);
    const A = [-1.7, 1.0, 2.3], B = [1.6, 1.15, 1.9], S = [2.75, 1.7, 0.2], oben = art === 'gift' ? 1.1 : 0, C = [1.5, 2.1 + oben, -3.0], C2 = [1.15, 2.05 + oben, -2.3], D = [-0.7, 2.6, -4.0];
    const vorn = [-0.4, hoch + my * 0.6, weit], ziel = [0, my + ({ blitz: 2.4, wasser: 1.8, erde: 1.8, blut: 1.8 }[art] ?? 0.8), w];
    return [[0, A, [0, 1.3, 0]], [d * 0.3, B, [0, 1.4, 0]], [d * 0.43, S, [0, 1.4, 0.9]], [d * 0.58, C, vorn], [d + 0.05, C2, vorn, 'halten'], [d + 0.07, D, ziel, 'halten'], [d + (art === 'blitz' ? 1.9 : 1.5), D, ziel]];
  }

  // Für die Anzeige: Waffen der Klasse (Nachladen 0..1 übrig), Ladung, Fähigkeiten des Magiers
  stand() {
    const B = this.blitzArt, G = this.giftArt, W = this.wasserArt, Er = this.erdArt, Bl = this.blutArt, Z = this.E.zauber;
    return {
      klasse: this.klasse, element: this.element, wahl: this.erlaubt.indexOf(this.wahl), ladung: this.waffe?.art === 'zauber' ? this.ladung : 0, platz: false,   // Ladebalken nur bei Zaubern; Waffen ohne (Rückmeldung 09.12.: man sieht und hört das Aufladen)
      waffen: this.erlaubt.map(i => WAFFEN[i]).map(x => ({ titel: KLASSEN[this.klasse]?.waffeTitel?.[x.name] || x.titel, hinweis: this.fk.linksHinweis?.(x) || (B && x.hinweisBlitz) || (G && x.hinweisGift) || (W && x.hinweisWasser) || (Er && x.hinweisErde) || (Bl && x.hinweisBlut) || x.hinweis, laden: this.laden[x.name] ? this.laden[x.name] / (this.ladeGesamt[x.name] || 1) : 0 })),
      // Namen der Fähigkeiten sind Vorschläge
      // Magier: Q, E und F aus dem Element, R von der Klasse; alle anderen ganz aus klassen.js
      faehig: this.fk.imWeg(this.fk.magier ? [
        { k: 'q', taste: 'Q', titel: B ? 'Gabelblitz' : G ? 'Seuche' : W ? 'Sog' : Er ? 'Spitzen' : Bl ? 'Blutfaden' : 'Irrlicht-Kette', rest: this.cd.q, max: Math.max(Z.q.abkling, this.cd.q), zeichen: B ? 'gabel' : G ? 'seuche' : W ? 'sog' : Er ? 'spitzen' : 'kette' },
        { k: 'e', taste: 'E', titel: B ? 'Blitzsprung' : G ? 'Faulnebel' : W ? 'Welle' : Er ? 'Erdwall' : Bl ? 'Aderlass' : 'Glutring', rest: this.cd.e, max: Z.e.abkling, zeichen: B ? 'sprung' : G ? 'faulnebel' : W ? 'welle' : Er ? 'erdwall' : Bl ? 'blut' : 'glut' },
        ...(this.fk.stand() || []).filter(f => f.k === 'r'),
        { k: 'f', taste: 'F', titel: B ? 'Rückschlag' : G ? 'Pestwolke' : W ? 'Sturzflut' : Er ? 'Grabeinsturz' : Bl ? 'Blutmond' : 'Schwarzes Feuer', ladung: this.ulti, zeichen: B ? 'gewitter' : G ? 'pest' : W ? 'sturzflut' : Er ? 'grabeinsturz' : Bl ? 'blut' : 'schlund', ulti: true, farbe: this.E.kante },
      ] : this.fk.stand()),
      wartet: this.wartet?.k || null,
      wartetGrund: this.wartet?.grund || null,
    };
  }
}
