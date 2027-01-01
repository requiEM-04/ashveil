// Klassen: Waffen-Pool, drei Fähigkeiten (Q, E, R) und Ulti (F). Alle Namen sind Vorschläge.
// Magier: Q, E und F kommen aus dem Element-Blatt (Zauber in waffen.js), R Strahl von hier.
// Ulti: die Klasse gibt die Wirkung, die Waffe die Form. Jede Ulti friert die Welt kurz ein und färbt sie grau (auch beim Mitspieler).
// Farben der Wirkungen kommen aus dem Element-Blatt (kante); nur Heilung und Segen leuchten golden.
import * as T from 'drei';
import { R, NUR_WELT } from '../physik.js?v=n0.136';
import { BLUT } from './formen.js?v=n0.136';
import { KLASSEN } from './klassen_daten.js?v=n0.136';
import * as toene from './toene_datei.js?v=n0.136';
import { WELLE } from './klingenbild.js?v=n0.136';
import { FAEHIG_NEU, ABLAUF, STICHE } from './faehig_neu.js?v=n0.136';
import { Gaben } from '../feldzug/gaben.js?v=n0.136';
import { WaffenElement } from './waffenelement.js?v=n0.136';
import { Eigenarten } from './eigenarten.js?v=n0.136';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const GOLD = '#e2b85a';

// Linke Maus je Klasse (Klassen-Kits: Links tippen, Links halten). Heiler und Hexer tragen das Buch wie der Magier, greifen aber
// eigen an; der Magier behält Feuerkugel und Feuerball aus dem Element-Blatt. Namen und Zahlen sind Vorschläge.
// Nahkampf je Klasse: Schurke vier schnelle Hiebe, Berserker (Hammer) Hieb 1 und 2 im Wechsel; Halten: Ausfall bzw. Wuchtschlag.
// Anführer: nach dem dritten Hieb ein Befehl (Puls durch den Körper, 2 s × 1,1 Schaden).
export const HALTEN_KLASSE = {
  // Ausfall (Schurke, Schwert gehalten): geduckt laden (1 s bis voll), loslassen = Stich nach vorn, Weite und Schaden nach Ladung l
  ausfall: { titel: 'Ausfall', laden: 1.0, weite: l => 3.5 + 2.5 * l, dauer: 0.18, schaden: l => Math.round(20 + 22 * l), wucht: 1.0, nachstich: l => 1.5 + 1.5 * l },
  // Wuchtschlag (Berserker, Hammer gehalten): lädt wie beim Krieger, Länge und Schaden nach Ladung l (0…1)
  wucht: { titel: 'Wuchtschlag', weite: l => 3.5 + 3 * l, schaden: l => Math.round(22 + 22 * l), wucht: l => 1.1 + 0.2 * l },
  befehl: { dauer: 2, mal: 1.1 },
  // Ladeschuss (Schütze, Muskete, Wunsch 09.12.): Schaden wächst mit der Ladung von normal (Körper 55, Kopf 96) bis voll.
  // Balance 11.12.: kein Treffer außer der Ulti wirft 100 Leben + 50 Schild auf einmal um; voll höchstens Kopf 120, Körper 85.
  ladeschuss: {
    titel: 'Ladeschuss', laden: 1.2, koerper: [55, 85], kopf: [96, 120],
    element: {   // kopf: voller Kopftreffer je Element (Rückmeldung 09.12.: Gift-Kopf 160 plus Stapel war zu viel)
      feuer: { koerper: 85, kopf: 120, brand: 3 },   // brennt 3 s nach (Brand-Ticks aus dem Element-Blatt, etwa 12)
      blitz: { koerper: 80, kopf: 115, ladung: 2 },   // zwei Ladungen: mit einer dritten Überladung (Betäubung, springt weiter)
      gift: { koerper: 72, kopf: 105, stapel: 2 },    // weniger direkt, dafür zwei Gift-Stapel (etwa 16 über 6 s)
      wasser: { koerper: 80, kopf: 115, schub: 3 },   // durchnässt (langsamer) und 3 m zurückgestoßen
      erde: { koerper: 80, kopf: 115 },               // erschüttert (+25 % Schaden für 6 s)
      blut: { koerper: 80, kopf: 115, blut: 3 },      // drei Blutungs-Stapel (der Treffer selbst und zwei dazu)
    },
  },
};
// Railgun (Ulti des Schützen): Modus s, Laden bis voll s, Reichweite m, Schaden ungeladen … voll (voll tötet: Hauptmann 190)
// breite: halbe Trefferbreite (m) ab der Bahnmitte; der Strahl wird genau so breit gezeichnet (railbild.js, Rückmeldung 10.12.)
export const RAIL = { modus: 12, laden: 1.4, weite: 60, breite: 0.6, schaden: [120, 260],
  // je Element (Rückmeldung 10.12.): Schaden ungeladen … voll und was der Strahl mitbringt. Voll geladen tötet bei jedem Element
  // jeden Gegner (Hauptmann 190), die Unterschiede liegen im ungeladenen Schuss und in der Wirkung
  element: {
    feuer: { schaden: [100, 220], brand: 5 },              // mittlerer Schaden, brennt 5 s nach
    blitz: { schaden: [90, 210], ladung: 2, umkreis: 2, zap: 0.35 },   // leicht bis mittel, zwei Ladungen; zappt alle bis 2 m neben dem Strahl (Anteil zap), auch knapp daneben
    gift: { schaden: [80, 200], stapel: 2, laenger: 4 },   // leicht bis mittel, zwei Gift-Stapel, die 4 s länger halten
    wasser: { schaden: [110, 220], schub: 4 },             // durchnässt (langsamer, kommt über den Treffer) und 4 m zurück
    erde: { schaden: [160, 320] },                         // hoher Sofortschaden, erschüttert (kommt über den Treffer)
    blut: { schaden: [110, 220], blut: 3 },                // drei Blutungs-Stapel
  },
};
export const LINKS = {
  hexer: {
    tippen: { titel: 'Blutnadeln', n: 4, schaden: 3, heil: 0.8, abkling: 0.5 },
    halten: { titel: 'Fluchkugel', laden: 1.2, takt: 0.3, kosten: 2, r: 2.4, schaden: [8, 22], fluch: 3 },
    hinweis: 'Linke Maus: vier Blutnadeln, holen Blut zurück · halten: Fluchkugel, Laden kostet Blut, verflucht im Kreis',
  },
};
const HINWEIS_NAH = {
  schurke: { schwert: 'Säbel: schneller laufen und schlagen, Ulti lädt schneller · Linke Maus: drei Hiebe als Kombo, die letzten zwei mit Vorstoß · halten: geduckt laden · loslassen: Ausfall, Stich bis 4 m nach vorn' },
  berserker: { hammer: 'Linke Maus: Hiebe im Wechsel · halten: Axt hoch, lädt auf · loslassen: Wuchtschlag, Linie bis 6,5 m nach vorn' },
  schuetze: { muskete: 'Linke Maus: Schuss, dann lädt er lange nach · im Zielen links halten: Ladeschuss, voll nach 1,2 s, loslassen schießt · voller Kopftreffer: 105 bis 120 je Element' },
};

// KLASSEN (reine Daten) liegen in klassen_daten.js, damit auch das Hauptmenü sie ohne Grafik-Module lesen kann
export { KLASSEN };

// Fähigkeiten: titel, zeichen (Bild im HUD, anzeige.js), abkling (s), Zahlen
export const FAEHIG = {
  sturmschritt: { titel: 'Sturmschritt', zeichen: 'dash', abkling: 12, weite: 7, dauer: 0.24, schaden: 10, wucht: 0.9, text: 'Stürmt 7 m vor, trifft alles auf dem Weg' },
  schildwall: { titel: 'Schildwall', zeichen: 'schild', abkling: 20, dauer: 4, text: '4 s halber Schaden, etwas langsamer' },
  herausfordern: { titel: 'Herausfordern', zeichen: 'ruf', abkling: 24, r: 8, betaeubung: 0.8, dauer: 6, mal: 1.25, text: 'Gegner im Umkreis stocken und nehmen 6 s mehr Schaden' },
  // Krieger (Rückmeldung 09.12.: statt Schildwall und Herausfordern)
  konter: { titel: 'Konter', zeichen: 'konter', abkling: 10, fenster: 0.7, schaden: 40, betaeubung: 1.0, wucht: 1.3, text: 'Parade 0,7 s: wer dich trifft, kriegt sofort einen harten Gegenhieb' },
  sprungschlag: { titel: 'Sprungschlag', zeichen: 'sprungschlag', abkling: 16, weite: 8, r: 3.2, schaden: 38, betaeubung: 0.8, text: 'Sprung bis 8 m zum Fadenkreuz, der Aufschlag wirft Gegner um' },
  durchschlag: { titel: 'Durchschlag', zeichen: 'schlag', abkling: 14, r: 3, schaden: 30, betaeubung: 0.6, text: 'Sprung und Schlag von oben mit Aufschlag' },
  schattenschritt: { titel: 'Schattenschritt', zeichen: 'schatten', abkling: 13, weite: 12, schaden: 12, text: 'Hinter das Ziel am Fadenkreuz und zustechen, nächster Treffer kritisch' },
  tieferSchnitt: { titel: 'Tiefer Schnitt', zeichen: 'schnitt', abkling: 11, schaden: 14, blutung: 4, dauer: 6, text: 'Schnitt nach vorn, Blutung 6 s' },
  verbergen: { titel: 'Verbergen', zeichen: 'nebel', abkling: 16, dauer: 3, lauf: 1.3, text: '3 s unsichtbar und schneller, erster Treffer doppelt' },
  gezielt: { titel: 'Gezielter Schuss', zeichen: 'zielen', abkling: 16, weite: 22, schaden: 45, text: 'Ziellinie, dann ein Schuss durch alle auf 22 m' },
  streuladung: { titel: 'Streuladung', zeichen: 'streu', abkling: 12, weite: 9, winkel: 0.74, schaden: 32, text: 'Sieben Geschosse im Kegel 9 m, stößt zurück' },
  festnageln: { titel: 'Festnageln', zeichen: 'nagel', abkling: 20, schaden: 22, betaeubung: 2.5, text: 'Schuss am Fadenkreuz hält das Ziel 2,5 s fest' },
  wundnaht: { titel: 'Wundnaht', zeichen: 'heil', abkling: 14, heil: 30, text: 'Heilt 30 Leben' },
  segen: { titel: 'Segen', zeichen: 'segen', abkling: 26, dauer: 5, r: 3.2, heil: 3, text: 'Kreis 3,2 m für 5 s: darin schneller, stärker, heilt' },
  schutzwort: { titel: 'Schutzwort', zeichen: 'huelle', abkling: 22, dauer: 6, huelle: 45, text: 'Hülle fängt 45 Schaden ab' },
  strahl: { titel: 'Strahl', zeichen: 'strahl', abkling: 15, weite: 18, schaden: 6, dauer: 2, text: 'Strahl 2 s zum Fadenkreuz, schwenkt mit' },
  blutschuld: { titel: 'Blutschuld', zeichen: 'blut', abkling: 12, weite: 14, schaden: 4, ticks: 6, dauer: 2, heil: 0.6, text: 'Saugt das Ziel 2 s aus, heilt dich' },
  fluch: { titel: 'Fluch', zeichen: 'fluch', abkling: 16, dauer: 6, mal: 1.3, blutung: 5, text: 'Ziel nimmt 6 s mehr Schaden, siecht und ist halb so schnell' },
  entfesselt: { titel: 'Entfesselter Schlag', zeichen: 'spitzen', abkling: 5, kosten: 15, weite: 10.5, schaden: 25, text: 'Kostet 15 Leben statt Abklingzeit: Linie 10 m, wirft um' },
  sammeln: { titel: 'Sammeln', zeichen: 'sammeln', abkling: 15, r: 6, schaden: 13, heil: 12, text: 'Druckwelle 6 m um dich, heilt 12' },
  nochEinmal: { titel: 'Noch einmal!', zeichen: 'zurueck', abkling: 28, text: 'Q und R sofort wieder bereit' },
  feuerleitung: { titel: 'Feuerleitung', zeichen: 'zone', abkling: 22, r: 5, dauer: 6, mal: 1.35, text: 'Zone am Fadenkreuz: Gegner darin nehmen mehr Schaden' },
  ...FAEHIG_NEU,   // zum Tauschen, Ablauf in faehig_neu.js
};

// Ulti: Wirkung je Klasse, Form je Waffe
export const ULTI_WIRKUNG = {
  unbeugsam: { titel: 'Unbeugsam', text: '6 s kaum Schaden, heilt 25' },
  wutausbruch: { titel: 'Wutausbruch', text: '8 s Raserei, heilt 20' },
  schattentanz: { titel: 'Schattentanz', text: '6 s jeder Treffer kritisch' },
  railgun: { titel: 'Railgun', text: '12 s Modus: der nächste Schuss ist ein aufladbarer Strahl durch alle in der Reihe' },
  wiedergeburt: { titel: 'Wiedergeburt', text: 'Volles Leben, 8 s Segen' },
  pakt: { titel: 'Pakt', text: '8 s ohne Abklingzeit, Fähigkeiten kosten Leben' },
  banner: { titel: 'Lebendes Banner', text: 'Banner 10 s: mehr Schaden und Leben, drei Stöße' },
};
export const ULTI_FORM = {
  schwert: { titel: 'Klingenwelle', zeichen: 'klinge', clip: 'Schwert_Sprung', treff: 35 / 30 },
  hammer: { titel: 'Erdstoß', zeichen: 'erde', clip: 'Hammer_Hieb3', treff: 25 / 30 },
  pistole: { titel: 'Schnellfeuer', zeichen: 'salve', clip: 'Pistole_Zielen', treff: 0 },
  muskete: { titel: 'Strahl', zeichen: 'durchschuss', clip: 'Muskete_Zielen', treff: 0 },
  buch: { titel: 'Siegel', zeichen: 'siegel', clip: 'Zauber_Glutring', treff: 23 / 30 },
};
// Eigene Ulti-Bewegung je Klasse (treff = Bild der Entladung ÷ 30)
const ULTI_CLIP = { krieger: { waffe: 'schwert', clip: 'Krieger_Ulti', treff: 35 / 30 }, schurke: { waffe: 'schwert', clip: 'Schurke_Ulti', treff: 35 / 30 }, schuetze: { waffe: 'muskete', clip: 'Schuetze_Ulti', treff: 35 / 30 } };
const U = { frost: 0.12, los: 1.15 };   // Ulti der Klassen: Einfrieren ab frost, Entladung bei los (s ab F)
const AUFLADEN = new Set(['krieger', 'berserker', 'schurke']);   // Ulti-Aufladen aus Rauchbändern (klingenbild.js) statt Ring in der Klassenfarbe

// Schaden durch Talente und Ausrüstung: ein einzelner Treffer außerhalb der Ulti kommt damit nie über diese Zahl
// (Balance 11.12.: nichts außer der Ulti wirft 100 Leben + 50 Schild auf einmal um)
const TREFFER_DECKEL = 140;

export class Faehigkeiten {
  constructor(w) {
    this.w = w;
    this.gaben = new Gaben();   // Talente und Ausrüstung (feldzug/), leer = Grundwerte
    this.cd = { q: 0, e: 0, r: 0 };
    this.nun = null;          // laufende Fähigkeit (sperrt die Waffe)
    this.ultiNun = null;      // laufende Ulti der Klasse
    this.buff = {};           // Name → Rest (s)
    this.huelle = 0;          // Schutzwort: fängt so viel Schaden ab
    this.marken = new Map();  // Ziel → { gefordert, fluch, zone } bis (Welt-Zeit)
    this.dots = [];           // Blutung, Fluch: { ziel, rest, proS, takt }
    this.zonen = [];          // Feuerleitung, Banner
    this.naechster = null;    // nächster Treffer stärker: { mal, krit, bis }
    this.takt = 0;
    this.bis = {};            // Talente: Zeitfenster in Welt-Zeit (opfer, kette, vorrat …)
    this.eigenart = new Eigenarten(this);   // was die Beute großer Gegner tut (eigenarten.js)
    this.we = new WaffenElement(this);   // Krieger, Schurke, Schütze: das Element prägt Hiebe, Schüsse, Q, E, R und Ulti (waffenelement.js)
    this.elementFrei = new Set(['tipp', 'halten', 'q', 'e', 'r', 'f']);   // Plätze, auf denen das Element schon wirkt (Aufstieg)
  }
  get K() { return KLASSEN[this.w.klasse]; }
  get magier() { return this.K?.ulti === 'element'; }
  // Was auf der Taste liegt: die Fähigkeit der Klasse oder die, gegen die er sie getauscht hat (feldzug/weg.js)
  kennung(k) { return this.gaben.kit[k] || this.K?.kit['qer'.indexOf(k)]; }
  // Element zuerst (Name, Text, Zahlen aus waffenelement_daten.js), dann Talente. el: Platz, dessen Element-Wirkung die Fähigkeit auslöst
  def(k) { const id = this.kennung(k); if (!id || !FAEHIG[id]) return null; const el = this.we.platz(k, id); return this.gaben.faehig(id, { id, ...FAEHIG[id], ...(el ? { ...el, el: k } : null) }); }
  // Noch nicht gelernt: ab welcher Stufe die Taste aufgeht (0 = offen). Gedrückt sagt sie es
  zuAb(k) { return this.gaben.zu[k] || 0; }
  gesperrt(k, gedrueckt) { const ab = this.zuAb(k); if (ab && gedrueckt) this.w.zuFrueh(k, 'Ab Stufe ' + ab); return ab > 0; }
  // Magier: liegt auf der Taste der Zauber des Elements (waffen.js) und ist sie offen?
  elementTaste(k, gedrueckt) { return !this.gesperrt(k, gedrueckt) && !FAEHIG[this.kennung(k)]; }
  // Was das Element bei einem Treffer der Stärke st tut (Brand, Sprung, Stapel, Schub, Leben), auch für Fähigkeiten aus anderen Dateien.
  // Nur Klassen mit Waffe: ein Treffer des Magiers (art zauber) bringt sein Element schon mit
  elementFolge(t, st = 1, o) { if (this.we.an) this.we.folge(t, st, o); }
  get verborgen() { return (this.buff.verborgen || 0) > 0; }
  get farbe() { return this.w.E.kante; }

  // ---------- Werte für Waffen, Steuerung und Treffer ----------
  get hiebMal() { return (this.buff.rausch > 0 ? 1.15 : 1) * (this.buff.raserei > 0 ? 1.35 : 1) * (this.buff.segen > 0 ? 1.15 : 1) * (this.K?.hieb ?? 1) * this.we.grund.hieb; }
  // Lauf-Tempo der Klasse (Schurke schneller), verborgen noch schneller
  get laufMal() { return (1 + this.gaben.wert('lauf')) * (this.buff.rausch > 0 ? 1.15 : 1) * (this.K?.lauf ?? 1) * (this.verborgen ? this.verbLauf ?? FAEHIG.verbergen.lauf ?? 1 : 1) * (this.buff.segen > 0 ? 1.3 : 1) * (this.buff.schildwall > 0 ? 0.75 : 1); }
  imBanner() { const f = this.w.steuerung.fuss; return this.zonen.some(z => z.art === 'banner' && Math.hypot(f.x - z.p.x, f.z - z.p.z) < z.r); }
  // Schaden des Helden an ziel (art: hieb, schuss, zauber, dot)
  mal(ziel, art) {
    let m = 1, krit = false, deckel = 0;
    const nach = art === 'dot' || art === 'brand' || art === 'gift' || art === 'blut';   // läuft nach (Brand, Gift, Bluten): verbraucht nichts und deckt nicht auf
    if (this.buff.segen > 0) m *= 1.25;
    if (this.buff.raserei > 0) m *= 1.15;
    if (this.buff.befehl > 0) m *= HALTEN_KLASSE.befehl.mal;
    if (this.imBanner()) m *= 1.4;
    if (this.buff.schatten > 0 && !nach) { m *= 1.5; krit = true; }
    const mk = this.marken.get(ziel), jetzt = this.w.weltZeit;
    if (mk) {
      if (mk.gefordert > jetzt) m *= FAEHIG.herausfordern.mal;
      if (mk.fluch > jetzt) { m *= FAEHIG.fluch.mal; deckel = TREFFER_DECKEL; }
    }
    if (this.zonen.some(z => z.art === 'leitung' && Math.hypot(ziel.p.x - z.p.x, ziel.p.z - z.p.z) < z.r)) m *= FAEHIG.feuerleitung.mal;
    if (!nach && this.naechster && (!this.naechster.art || this.naechster.art === art)) { m *= this.naechster.mal; krit = krit || this.naechster.krit; deckel = TREFFER_DECKEL; this.naechster = null; }
    if (this.verborgen && !nach) { m *= 2; krit = true; this.buff.verborgen = 0; this.zb.hinterhalt((ziel.rumpf ?? ziel.p).clone(), this.vorne()); this.verbergenEnde(ziel);   // erster Treffer doppelt, auch im Bild
      if (this.gaben.hat('sc_dunkel')) this.w.spaeter(0.02, () => { if (!ziel.tot) this.w.puppen.betaeuben(ziel, 1.5, 0.5); }); }
    return { m, krit, deckel: this.w.ultiNun || this.ultiNun || this.buff.schatten > 0 ? 0 : deckel };   // deckel: so hoch darf der verstärkte Treffer höchstens werden (0 = Ulti, frei)
  }
  // Schaden n durch Talente, Ausrüstung und Heldenwerte (ohne: genau n). Gegen Mitspieler zählt nichts davon, der Zweikampf bleibt gleich
  mehr(n, ziel, art) {
    const F = this.w.steuerung.fuss, Z = this.w.zustand;
    let f = this.gaben.schaden({ art, weite: Math.hypot(F.x - ziel.p.x, F.z - ziel.p.z), gross: !!(ziel.w?.boss || ziel.w?.standhaft), leben: Z ? Z.leben / Z.max : 1, wen: ziel.art });
    if (this.gaben.hat('sc_ruecken') && art === 'hieb' && ziel.blick != null) {
      const p = this.w.steuerung.fuss, dx = p.x - ziel.p.x, dz = p.z - ziel.p.z;
      if (Math.sin(ziel.blick) * dx + Math.cos(ziel.blick) * dz < -0.5 * Math.hypot(dx, dz)) f *= 1.3;
    }
    if (this.marken.get(ziel)?.abschuss > this.w.weltZeit) f *= 1.25;
    if (ziel.w?.leben && ziel.leben >= ziel.w.leben) f *= 1 + this.gaben.wert('erster');   // Erbstück „Haut des Verfolgers“
    f *= this.eigenart.mehr(ziel, art);
    if (f === 1 || ziel.mitspieler) return n;
    return this.deckeln(n, n * f);
  }
  // Verstärkter Schaden (vor: ohne Verstärkung): nur eine Ulti darf über den Deckel, sonst fiele jemand mit vollem Leben durch einen Treffer
  deckeln(vor, nach) {
    const ulti = this.ultiNun || this.w.ultiNun || this.buff.schatten > 0 || this.nun?.id === 'railgun';
    return Math.round(ulti || nach <= vor ? nach : Math.max(vor, Math.min(nach, TREFFER_DECKEL)));
  }
  // nach einem Treffer: Raserei heilt; Talente, die auf einen Treffer oder einen besiegten Gegner warten
  nachTreffer(ziel, n, art = 'hieb', folge = null) {
    if (this.buff.raserei > 0) this.heilen(n * (this.rasereiHeil ?? 0.2), false);
    const G = this.gaben, jetzt = this.w.weltZeit, zauber = art === 'zauber' || art === 'blitz'; if (folge?.besiegt || ziel.tot) { if (G.wert('sieg')) this.heilen(G.wert('sieg')); if (G.wert('glutherz')) this.glutherz(ziel); if (G.wert('bereit')) this.torscherbe(ziel); }
    this.eigenart.treffer(ziel, n, art, !!(folge?.besiegt || ziel.tot));
    if (!G.talente.size) return;
    if (G.hat('sc_blutbad') && this.buff.schatten > 0 && art !== 'dot' && !ziel.tot && !this.dots.some(x => x.t === ziel)) this.dot(ziel, 4, 5, { bild: true });
    if (zauber && G.hat('ma_nachhall') && this.bis.kurz > jetzt && !(this.bis.nachhall > jetzt)) {   // höchstens alle 0,25 s
      this.bis.nachhall = jetzt + 0.25; const cd = this.w.cd;
      for (const c of [cd, this.cd]) for (const k in c) c[k] = Math.max(0, c[k] - 0.4);
    }
    if (zauber && this.bann && this.bis.bann > jetzt && !ziel.tot && !this.bann.has(ziel)) { this.bann.add(ziel); this.w.puppen.betaeuben(ziel, 1, 0.5); }
    if (!(folge?.besiegt || ziel.tot)) return;
    if (G.hat('sc_opfer') && this.bis.opfer > jetzt) { this.bis.opfer = 0; this.cd.q = 0; }
    if (G.hat('sc_weiter') && this.marken.get(ziel)?.fluch > jetzt) this.cd.e = 0;
    if (G.hat('ma_kette') && this.bis.kette > jetzt) { this.bis.kette = 0; this.w.cd.q = 0; }
    if (G.hat('sc_tanz') && this.buff.schatten > 0) { const rest = this.buff.schatten; this.buff.schatten = Math.min(12, rest + 2); this.w.spaeter(Math.max(0, rest - 0.5), () => { if (this.buff.schatten > 0) this.zb.schattentanz(this.heldF(), 2.5); }); }
    if (G.hat('ma_seele')) this.heilen(8);
  }
  // Erbstück „Gezähmtes Glutherz“ (sachen.js): wer durch den Helden fällt, platzt kurz darauf im Element des Helden, auch reihum
  glutherz(ziel) {
    const w = this.w, M = this.geplatzt ||= new WeakMap(); if (!ziel.p || ziel.mitspieler || M.get(ziel) > w.weltZeit) return; M.set(ziel, w.weltZeit + 4);
    this.zb.elementPrall((ziel.rumpf ?? ziel.p).clone(), V(0, 1, 0), 0.6);
    w.spaeter(0.7, () => this.we.knall(ziel.p.clone(), 2.6, this.gaben.wert('glutherz'), { wucht: 0.9, reaktion: 'leicht', brand: 1.2, st: 0.85 }));
  }
  // Erbstück „Scherbe aus dem Tor“: wer durch den Helden fällt, macht Q, E und R früher bereit, jeder Gegner einmal
  torscherbe(ziel) {
    const M = this.gezaehlt ||= new WeakMap(), s = this.gaben.wert('bereit'); if (ziel.mitspieler || M.get(ziel) > this.w.weltZeit) return; M.set(ziel, this.w.weltZeit + 4);
    for (const c of [this.w.cd, this.cd]) for (const k of ['q', 'e', 'r']) if (c[k] > 0) c[k] = Math.max(0, c[k] - s);
  }
  // Schaden am Helden: Schildwall, Unbeugsam, Hülle
  // richtung: woher der Schlag kommt (zeigt vom Angreifer zum Helden); Konter fängt ganz ab und schlägt zurück
  abfangen(n, { richtung = null, von = null } = {}) {
    if (this.buff.konter > 0) { this.konterLos(richtung); return 0; }
    if (this.buff.fluss > 0) return 0;      // Zerfließen, Eingraben (Schurke R): nichts trifft
    if (this.buff.panzer > 0) n *= 0.5;     // Rammstoß (Krieger Q, Grabeserde): Stein fängt die Hälfte
    n = this.eigenart.faengt(n);
    n *= (1 - this.gaben.wert('schutz')) * (1 - (this.K?.schutz ?? 0)) * this.gaben.schwer.nimmt * this.gaben.heim.nimmt;
    if (this.buff.bann > 0 || (this.w.angriff?.laden && this.gaben.hat('kr_standfest'))) n *= 0.5;
    if (this.buff.unbeugsam > 0) n *= 0.4;
    if (this.buff.schildwall > 0) { n *= 0.5; this.zb.elementPrall(this.brust().addScaledVector(this.vorne(), 0.95), this.vorne().negate(), 0.9); }
    if (this.huelle > 0) { const a = Math.min(this.huelle, n); this.huelle -= a; n -= a; this.zb.elementPrall(this.brust().addScaledVector(this.vorne(), 0.85), this.vorne().negate(), 0.8); if (this.huelle <= 0) this.buff.schutzwort = 0; }
    this.eigenart.getroffen(n, von);
    return Math.round(n);
  }
  heilen(n, zahl = true) {
    const z = this.w.zustand; if (!z || z.tot) return;
    const vorher = z.leben;
    z.leben = Math.min(z.max, z.leben + n);
    if (zahl && z.leben - vorher >= 1) this.w.zahlen.zeige(this.brust(), z.leben - vorher, { text: '+' + Math.round(z.leben - vorher), farbe: '#9be07a' });
  }
  schildGeben(n) { const z = this.w.zustand; if (!z || z.tot || !(n > 0)) return; const vorher = z.schild; z.schild = Math.min(z.schildMax, z.schild + n); if (z.schild - vorher >= 1) this.w.zahlen.zeige(this.brust(), n, { text: '+' + Math.round(z.schild - vorher), farbe: '#d5d3ca' }); }
  kosten(n) { const z = this.w.zustand; if (z && !z.tot) { z.leben = Math.max(1, z.leben - n); this.w.zahlen.zeige(this.brust(), n, { eigen: true }); } }
  brust() { return this.w.steuerung.fuss.clone().setY(this.w.steuerung.fuss.y + 1.3); }
  fuss() { return this.w.steuerung.fuss.clone(); }
  blick() { return this.w.kam.gier + Math.PI; }
  vorne() { const b = this.blick(); return V(Math.sin(b), 0, Math.cos(b)); }
  ziele(p, r, dy = 2) { return this.w.puppen.liste.filter(t => Math.hypot(t.p.x - p.x, t.p.z - p.z) < r + (t.radius ?? 0.3) && Math.abs(t.p.y - p.y) < dy); }
  // Ziele entlang einer Linie ab p in Richtung d (eben), bis weite, halbe Breite b
  linie(p, d, weite, b = 1) {
    const out = [];
    for (const t of this.w.puppen.liste) {
      const rx = t.p.x - p.x, rz = t.p.z - p.z, entlang = rx * d.x + rz * d.z, quer = Math.abs(rx * d.z - rz * d.x);
      if (entlang > -0.3 && entlang < weite + 0.5 && quer < b + (t.radius ?? 0.3) && Math.abs(t.p.y - p.y) < 2.5) out.push({ t, entlang });
    }
    return out.sort((a, b2) => a.entlang - b2.entlang);
  }
  fadenkreuz(max = 30) { const z = this.w.zielpunkt(max); return { punkt: z.punkt, richtung: z.richtung, ziel: this.w.zielFuer(z, 0.12, max) }; }
  // Bändigen-Gesten: Zauber kommen aus der Mitte zwischen beiden Händen
  hand() { const h = this.w.held; if (this.w.gesten) { const l = h.punkt('Middle1L'), r = h.punkt('Middle1R'); if (l && r) return l.add(r).multiplyScalar(0.5); }
    return h.punkt(this.w.waffe.art === 'zauber' ? 'Middle1L' : 'Middle1R') || this.brust(); }
  // Treffer einer Fähigkeit: Bild aus kitTreffer, Reaktion nach Wucht (unter 1 zuckt, ab 1 taumelt, 'um' nur wo zugesagt),
  // Trefferstopp nur bei echtem Treffer (leicht 55 ms, schwer 95 ms; stopp: false bei Strahlen im Takt)
  hieb(t, n, o = {}) {
    if (t.tot) return;
    const reaktion = o.reaktion ?? ((o.wucht ?? 0.6) >= 1 ? 'schwer' : 'leicht');
    this.w.treffer(t, Math.round(n), { punkt: t.rumpf.clone(), art: 'hieb', wucht: 0.6, ...o, reaktion, bild: 'kit' });
    // Bass unter Treffern von Schlägen (nicht unter Zaubern und Strahlen im Takt)
    // (in der Feuer-Ulti nicht: die Entladung trägt den Bass schon)
    if ((o.art ?? 'hieb') === 'hieb' && !(this.ultiNun && this.w.E.art === 'feuer')) this.w.bassKit('schlag', reaktion === 'leicht' ? 0.6 : reaktion === 'um' ? 1.15 : 0.95);
    if (o.stopp !== false) this.w.stopp = Math.max(this.w.stopp > 0.12 ? 0 : this.w.stopp, reaktion === 'leicht' ? 0.055 : 0.095);
  }

  // Ton einer Fähigkeit mit Bass-Unterbau (wie Schwung und Treffer der Waffe): Druck = Aufschlag, Wusch = Schwung
  tonBass(name, o = {}, p) {
    this.zb.ton(name, o, p);
    if (name === 'druck') this.w.bassKit('schlag', 1.15);
    else if (name === 'wusch') this.w.bassKit('schwung', 0.55 + (o.schwer ?? 0.5) * 0.6);
  }

  // Clip passend zur Waffe: hieb (schneller Schlag), boden (Schlag in den Boden), schuss, zauber
  clip(art, o = {}) {
    const w = this.w.waffe, h = this.w.held;
    const g = this.w.gesten;   // Buch am Gürtel: Gesten statt Buch-Clips (Bodenschlag trifft wie der Glutring bei Bild 23)
    const name = art === 'schuss' ? (w.name === 'muskete' ? 'Muskete_Schuss' : 'Pistole_Schuss')
      : art === 'zauber' ? (g ? 'Geste_Stoss' : 'Zauber_Feuerkugel')
      : art === 'boden' && g ? 'Geste_Bodenschlag'
      : art === 'boden' ? (w.name === 'hammer' ? 'Hammer_Hieb3' : w.art === 'nah' ? 'Schwert_Sprung' : 'Zauber_Glutring')
      : w.art === 'nah' ? (w.name === 'hammer' ? 'Hammer_Hieb1' : 'Schwert_Hieb1') : w.art === 'fern' ? (w.name === 'muskete' ? 'Muskete_Schuss' : 'Pistole_Schuss') : 'Zauber_Feuerkugel';
    if (!h.hat(name)) return { name, dauer: 0.4 };
    return { name, dauer: h.spiele(name, { voll: true, ein: 0.05, aus: 0.2, ...o }) };
  }

  // ---------- Je Schritt ----------
  // gibt true zurück, solange eine Fähigkeit oder die Ulti die Waffe sperrt
  bild(dt, e) {
    this.e = e;
    const w = this.w, dW = w.gefroren ? 0 : dt;
    for (const k of ['q', 'e', 'r']) this.cd[k] = Math.max(0, this.cd[k] - dt);
    if (this.magier) this.nachUlti();
    this.eigenart.bild(dW);
    if (this.sichtbarAb > 0 && (this.sichtbarAb -= dt) <= 0 && !this.verborgen) w.held.huelle.visible = true;
    for (const b of Object.keys(this.buff)) { const vorher = this.buff[b]; this.buff[b] = Math.max(0, this.buff[b] - dW); if (vorher > 0 && this.buff[b] <= 0) this.buffEnde(b); }
    if (this.naechster && this.naechster.bis < w.weltZeit) this.naechster = null;
    this.dotsBild(dW);
    this.we.bild(dW);
    this.zonenBild(dW);
    this.auraBild(dW);
    const K = this.K;
    // Taste während eines laufenden Angriffs oder Zaubers: 0,5 s vormerken, dann auslösen
    if (this.vorgemerkt && (this.vorgemerkt.t -= dt) <= 0) this.vorgemerkt = null;
    // Nachladen zählt nicht als Angriff: Q/E/R unterbrechen es (die Ladezeit läuft weiter, danach lädt er zu Ende)
    // Fähigkeiten dürfen den Ausschwung (_Ende) eines Hiebs abbrechen, nicht den Hieb selbst
    const frei = !this.nun && !this.ultiNun && (!w.angriff || w.angriff.art === 'laden' || w.angriff.aus) && !w.zauberNun;
    if (K && e && !frei) for (const [k, code] of [['q', 'KeyQ'], ['e', 'KeyE'], ['r', 'KeyR']]) if (e.neu(code) && !this.zuAb(k) && this.def(k)) this.vorgemerkt = { k, t: 0.5 };
    if (K && e && frei) {
      for (const [k, code] of [['q', 'KeyQ'], ['e', 'KeyE'], ['r', 'KeyR']]) {
        if (!e.neu(code) && this.vorgemerkt?.k !== k) continue;
        this.vorgemerkt = null;
        const d = this.def(k); if (!d || this.gesperrt(k, true)) continue;
        if (this.buff.pakt > 0) { if (d.id !== 'entfesselt') this.kosten(6); }
        else if (this.cd[k] > 0) { w.zuFrueh(k); continue; }
        this.start(k, d);
        break;
      }
      if (!this.magier && !this.nun && e.neu('KeyF') && !this.gesperrt('f', true)) { if (w.ulti >= 1) { if (w.ultiFrei()) this.ultiStart(); } else w.zuFrueh('f'); }
    }
    if (this.ultiNun) { this.ultiBild(dt, e); if (this.ultiNun?.sperrt) return true; }
    if (this.nun) {
      const n = this.nun;
      n.t += dt;
      if (n.blick != null) { w.steuerung.mod.blick = n.blick; w.steuerung.mod.tempo = n.tempo ?? 0.5; }
      n.schritt?.(n, dt);
      if (n.t >= n.dauer) this.nun = null;
      return !!this.nun && !n.frei;
    }
    return false;
  }

  start(k, d) {
    const w = this.w;
    if (w.angriff?.art === 'laden' || w.angriff?.aus) { w.angriff = null; w.held.einmalStop(); w.held.umhaengen(w.waffe.name); }
    this.cd[k] = d.nochmal ? this.we.nochmal(k, d) : d.abkling;
    const n = { id: d.id, t: 0, dauer: 0.3, d };
    this.nun = n;
    const f = this[d.id];
    if (f) f.call(this, n, d); else this.nun = null;
  }

  // ---------- Fähigkeiten (Klassen-Kits, Effekte-Paket 08.12.) ----------
  // Drei Phasen: Vorwarnung (dünne Kontur, 0,18–0,2 s vor Flächenschaden), Kontakt (kurzer heller Kern, Trefferstopp nur bei
  // echtem Treffer), Nachwirkung. Bild aus den Element-Formen (zauberbild FORMEN), Farben aus dem Element-Blatt.
  get zb() { return this.w.zauberbild; }
  heldF() { return { folgen: () => this.fuss() }; }
  brustF() { return { folgen: () => this.brust() }; }
  handF(links = false) { return { folgen: () => (links ? this.w.held.punkt('Middle1L') : this.hand()) || this.brust() }; }
  zielF(t) { return { folgen: () => t.rumpf.clone() }; }
  aufBoden(p, tief = 5) { return this.w.boden(p.clone().setY(p.y + 2), tief) || p.clone(); }
  // freie Sicht von a zum Ziel (nicht durch Wände)
  sicht(a, t) { const b = t.rumpf, d = b.clone().sub(a), l = d.length(); if (l < 0.5) return true; d.normalize(); const h = this.w.strahl(a, d, l, true); return !h || h.t > l - 0.45; }
  // Welle: Treffer, wenn die Front das Ziel erreicht (Front 0,5 + (weite − 0,5) · t / dauer), nur mit freier Sicht
  welleTreffer(m, richtung, halb, weite, tempo, fn, { schmal = 0.9 } = {}) {
    const dauer = weite / tempo, ring = halb >= Math.PI - 0.01, d = V(Math.sin(richtung), 0, Math.cos(richtung)), von = m.clone().setY(m.y + 1);
    for (const t of this.w.puppen.liste) {
      const q = V(t.p.x - m.x, 0, t.p.z - m.z), dist = q.length(), r = t.radius ?? 0.3;
      if (dist > weite + r || Math.abs(t.p.y - m.y) > 2.5) continue;
      if (!ring) {
        let a = Math.atan2(q.x, q.z) - richtung; a = ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const entlang = q.x * d.x + q.z * d.z, quer = Math.abs(q.x * d.z - q.z * d.x);
        if (Math.abs(a) > halb + 0.12 && !(entlang > 0 && quer < schmal + r)) continue;
      }
      if (!this.sicht(von, t)) continue;
      const u = klemm((dist - r - 0.5) / Math.max(0.1, weite - 0.5), 0, 1);
      this.w.spaeter(u * dauer, () => { if (!t.tot) fn(t, dist > 0.05 ? q.normalize() : d.clone()); });
    }
  }
  // Wind-up: n steht still, in Blickrichtung; nach vor s läuft los(n)
  warte(n, vor, los) { n.schritt = (n2, dt) => { if (!n2.los && n2.t >= vor) { n2.los = true; los(n2); } n2.weiter?.(n2, dt); }; }

  // warn: Vorwarnung (Linie des Weges, Kegel am Ende) zeigen; vor: Ausholpause bis zum Ansturm
  // spur: Rauchband entlang des Weges (sturmspur, Stärke spurSt); stich: schmales Band und Druckring (stichspur, Ausfall)
  // datei: Name eines Tons aus Datei (ansturm, ausfall), der beim Losrennen statt Wusch, Sturm-Ton und Bass spielt
  // anim: eigener Clip über den ganzen Ansturm ({ name, tempo, ein }), sonst Hieb langsam vorher und schnell am Ende
  // breite: halbe Breite der Trefferlinie; nachstich: { weite, anteil } Stoß läuft am Ende weiter (Ausfall, trifft mit anteil)
  dashTreffer(n, d, { kegel = null, um = false, vor = 0.18, krit = false, spur = false, warn = true, stich = false, spurSt = 1, datei = null, anim = null, breite = 1.1, nachstich = null } = {}) {
    const w = this.w, s = w.steuerung, dir = this.vorne(), p = this.fuss(), blick = Math.atan2(dir.x, dir.z);
    const frei = Math.max(0, Math.min(d.weite, w.weltWeg(p.clone().setY(p.y + 1), dir, d.weite, 0.3) - 0.4));
    const VOR = vor;
    n.blick = blick; n.tempo = 0; n.dauer = VOR + d.dauer + 0.3;
    // Vorwarnung: Linie des Ansturms (und Kegel am Ende)
    if (warn) this.zb.warnung('linie', { m: p.clone().addScaledVector(dir, 0.2), richtung: blick, breite: 1.1, laenge: frei + 0.4, vor: VOR, wirkt: d.dauer + 0.1 });
    if (kegel && warn) this.zb.warnung('kegel', { m: this.aufBoden(p.clone().addScaledVector(dir, frei)), richtung: blick, halb: kegel.halb, r: kegel.r, vor: VOR + d.dauer - 0.02, wirkt: 0.35 });
    if (anim) w.held.spiele(anim.name, { von: anim.von ?? 0, tempo: anim.tempo, ein: anim.ein, aus: 0.2, voll: true }); else this.clip('hieb', { tempo: 0.6 });
    this.warte(n, VOR, () => {
      s.dashStart(dir, frei, d.dauer);
      // Ton aus Datei: eigener (ansturm, ausfall) oder beim Sturmschritt sturmschritt (Antritt, Zug, Aufsetzen, Bass); sonst gebaute Töne
      const dateiTon = !!datei && toene.spiele(datei, { p: this.brust() });
      const sturmTon = spur && !datei && toene.spiele('sturmschritt', { p: this.brust() });
      // Rauchband entlang des Weges (klingenbild.js)
      if (spur) this.zb.sturmspur({ folgen: () => this.fuss() }, d.dauer, { richtung: blick, st: spurSt, ton: !sturmTon && !dateiTon });
      if (stich) this.zb.stichspur({ folgen: () => this.fuss() }, d.dauer, { richtung: blick, st: krit ? 1.3 : 1, weiter: nachstich?.weite ?? 0 });
      // mit eigenem Bild ohne Prall (Funken flogen in die Kamera) und ohne Aura am Körper (wirkte angemalt)
      if (!spur && !stich) {
        this.zb.elementPrall(this.brust().addScaledVector(dir, -0.3), dir.clone().negate(), 1.2);
        this.zb.elementAura(this.brustF(), d.dauer + 0.3, 1.4, { n: 6 });
      }
      // mit Sturmspur trägt deren Ton (sturm, Bass) den Druck: dann der Wusch ohne zweiten Bass
      if (spur) { if (!sturmTon && !dateiTon) this.zb.ton('wusch', { schwer: 0.6, dauer: 0.3 }, this.brust()); } else if (!dateiTon) this.tonBass('wusch', { schwer: 0.6, dauer: 0.3 }, this.brust());
      w.effekte.wucht?.({ wackeln: 4 });
      if (d.el) this.we.tun(d.el, { d: d.elD ?? d, von: p, dir, blick, weite: frei, dauer: d.dauer, krit, ziele: this.linie(p, dir, frei, breite) });
      const getroffen = new Set();
      for (const { t, entlang } of this.linie(p, dir, frei, breite)) { getroffen.add(t); w.spaeter(Math.max(0, entlang / Math.max(0.1, frei) * d.dauer), () => { this.hieb(t, d.schaden, { wucht: d.wucht, richtung: dir.clone(), reaktion: um ? 'um' : 'schwer', krit }); this.schildGeben(d.schildJe); if (d.blutung && !t.tot) this.dot(t, d.blutung, d.blutDauer, { bild: true }); }); }
      w.spaeter(d.dauer, () => {
        const ende = this.fuss();
        // Nachstich: die Druckringe laufen weiter, wer davor steht, bekommt anteil des Schadens, wenn der erste Ring ankommt
        if (nachstich) for (const { t, entlang } of this.linie(ende, dir, nachstich.weite + 0.8, 0.9)) {
          if (getroffen.has(t)) continue;
          w.spaeter(0.24 * Math.max(0, Math.min(1, entlang / (nachstich.weite + 1.5))), () => { this.hieb(t, Math.round(d.schaden * nachstich.anteil), { wucht: d.wucht * 0.8, richtung: dir.clone(), reaktion: 'schwer', krit }); });
        }
        if (!anim) this.clip('hieb', { tempo: 1.4 });
        if (kegel) {
          const b = this.aufBoden(ende.clone().addScaledVector(dir, 0.3));
          this.zb.bodenSchlag(b, { st: 1.2, r: 1.6, licht: 0 });
          this.zb.elementWelle(b, blick, kegel.halb, kegel.r, 1.1, { tempo: 14 });
          this.welleTreffer(b, blick, kegel.halb, kegel.r, 14, (t, r) => this.hieb(t, d.schaden * 0.8, { wucht: 1.3, richtung: r, reaktion: um ? 'um' : 'schwer' }));
        }
      });
    });
  }
  // Sturmschritt: ohne roten Kasten und ohne Ausholpause, sofort nach vorn (Rückmeldung 09.12.)
  // Mit krieger_kampf.glb eigener Clip: Ausfall mit Hieb quer, Kontakt Bild 7 = Ende des Wegs
  sturmschritt(n, d) { this.dashTreffer(n, d, { spur: true, warn: false, vor: 0, anim: this.eigen('Krieger_Sturm') ? { name: 'Krieger_Sturm', tempo: 7 / 30 / d.dauer, ein: 0.05 } : null }); }
  // Ansturm: wie der Sturmschritt ohne roten Kasten und ohne Ausholpause, schwereres Rauchband; am Ende Aufschlag und Welle (Rückmeldung 09.12.)
  // Ton aus Datei (ansturm: Knurren, Antritt, Aufprall bei 0,3 s), sonst Knurren vorn und Sturm-Ton
  ansturm(n, d) { if (!toene.hat('ansturm')) this.zb.ton('knurren', { dauer: 0.6, gain: 0.25 }, this.brust()); this.dashTreffer(n, d, { kegel: { halb: 0.6, r: 4 }, um: true, spur: true, spurSt: 1.3, warn: false, vor: 0, datei: 'ansturm', anim: this.eigen('Krieger_Ansturm') ? { name: 'Krieger_Ansturm', tempo: 9 / 30 / d.dauer, ein: 0.05 } : null }); }

  // Konter: Parade-Haltung (Schwert erhoben, Hammer hoch), wer in dem Fenster trifft, macht keinen Schaden und kriegt
  // sofort den Rest des Schlags von oben ab (konterLos). Ohne Treffer endet die Haltung einfach.
  // Eigener Clip der Klasse? (nur mit der passenden Waffe in der Hand)
  eigen(name, waffe = 'schwert') { return this.w.waffe.name === waffe && this.w.held.hat(name); }
  // hieb: eigener Clip für den Gegenhieb (sonst läuft der Clip der Parade ab halt weiter)
  konterPose() { if (this.eigen('Krieger_Konter') && this.w.held.hat('Krieger_Konterhieb')) return { clip: 'Krieger_Konter', halt: 1, tempo: 1.25, hieb: 'Krieger_Konterhieb', kontakt: 1 + 7 / 30 }; return this.w.waffe.name === 'hammer' ? { clip: 'Hammer_Hieb3', halt: 17 / 30, kontakt: 25 / 30 } : { clip: 'Schwert_Hieb3_1', halt: 6 / 30, kontakt: 13 / 30 }; }
  konter(n, d) {
    const w = this.w, h = w.held, P = this.konterPose();
    n.dauer = d.fenster; n.tempo = 0.3; n.blick = this.blick();
    this.buff.konter = d.fenster; this.konterD = d;
    if (h.hat(P.clip)) h.spiele(P.clip, { von: 0, bis: P.halt, tempo: P.tempo ?? 1.4, halten: true, ein: 0.08 });
    this.zb.elementAura(this.brustF(), d.fenster, 0.9, { n: 3 });
    this.tonBass('wusch', { schwer: 0.3, dauer: 0.2 }, this.brust());
    n.schritt = (n2, dt) => { if (!n2.aus && n2.t + dt >= n2.dauer) { n2.aus = true; this.buff.konter = 0; h.einmalStop(0.4); } };
  }
  konterLos(richtung) {
    const w = this.w, h = w.held, d = this.konterD ?? this.gaben.faehig('konter', FAEHIG.konter), P = this.konterPose();
    this.schildGeben(d.schildPlus);
    this.buff.konter = 0;
    const zu = richtung && (richtung.x || richtung.z) ? V(-richtung.x, 0, -richtung.z).normalize() : this.vorne(), blick = Math.atan2(zu.x, zu.z);
    const tempo = 1.7, treff = Math.max(0.05, (P.kontakt - P.halt) / tempo);
    const n = { id: 'konterHieb', t: 0, dauer: treff + 0.3, d, blick, tempo: 0 };
    this.nun = n;
    w.steuerung.blick = blick;
    if (P.hieb) h.spiele(P.hieb, { von: 0, tempo, ein: 0.04, aus: 0.25 }); else if (h.hat(P.clip)) h.spiele(P.clip, { von: P.halt, tempo, ein: 0.04, aus: 0.2 });
    // Klirren der Parade, Funken zwischen den Klingen, dann der Gegenhieb
    // Datei konter: Parade und Gegenhieb in einem (Zeit 0 = Parade); ohne Datei wie bisher block + krieger_treffer
    const kf = toene.spiele('konter', { p: this.brust() });
    if (!kf) toene.spiele('block', { pegel: 1.1 });
    this.zb.elementPrall(this.brust().addScaledVector(zu, 0.7), zu.clone().negate(), 1.3);
    w.effekte.wucht?.({ wackeln: 6 });
    this.cd.e = Math.min(this.cd.e, 3);   // gelungener Konter: gleich wieder bereit
    this.warte(n, treff, () => {
      const vor = w.puppen.imBogen(this.fuss(), blick, d.rund ?? 2.8, d.rund ? Math.PI : 1.0).map(x => x.puppe).filter(t => !t.tot);
      if (d.rund) this.zb.elementWelle(this.aufBoden(this.fuss()), 0, Math.PI, d.rund, 0.7, { tempo: 14 });
      if (!kf && !toene.spiele('krieger_treffer', { p: this.brust(), pegel: 1.1 })) this.tonBass('druck', {}, this.brust());
      w.effekte.wucht?.({ wackeln: 12 }); w.zauberbild.nachbild?.blitz(0.15);
      for (const t of vor) { this.hieb(t, d.schaden, { wucht: d.wucht, richtung: d.rund ? V(t.p.x - w.steuerung.fuss.x, 0, t.p.z - w.steuerung.fuss.z).normalize() : zu.clone(), reaktion: 'schwer', krit: true }); w.puppen.betaeuben(t, d.betaeubung, 0.5); }
      if (d.el) this.we.tun(d.el, { d, ziele: vor, dir: zu, blick, m: this.aufBoden(this.fuss()) });
    });
  }
  // Sprungschlag: Sprung zum Fadenkreuz (bis weite m, vor einem Ziel), in der Luft der Schlag von oben, Aufschlag im Kreis r
  sprungschlag(n, d) {
    const w = this.w, s = w.steuerung, von = this.fuss(), fk = this.fadenkreuz(d.weite + 3);
    const ziel = fk.ziel ? fk.ziel.p.clone() : fk.punkt.clone();
    const dir = V(ziel.x - von.x, 0, ziel.z - von.z);
    let weite = dir.length();
    if (weite < 0.5) { dir.copy(this.vorne()); weite = d.weite * 0.5; } else dir.divideScalar(weite);
    if (fk.ziel) weite -= 1.1;
    weite = Math.max(1.5, Math.min(d.weite, weite));
    weite = Math.max(0, Math.min(weite, w.weltWeg(von.clone().setY(von.y + 1.2), dir, weite, 0.3) - 0.4));
    // Eigener Clip (krieger_kampf.glb): bleibt am Boden, den Flug macht die Steuerung; Aufschlag Bild 28. Der alte sprang im Clip noch einmal
    const eigen = this.eigen('Krieger_Sprungschlag'), blick = Math.atan2(dir.x, dir.z), tempo = eigen ? 1.12 : 1.4;
    const c = eigen ? { name: 'Krieger_Sprungschlag', dauer: w.held.spiele('Krieger_Sprungschlag', { voll: true, ein: 0.05, aus: 0.25, tempo }) } : this.clip('boden', { tempo });
    const treff = (eigen ? 28 / 30 : c.name === 'Schwert_Sprung' ? 35 / 30 : c.name === 'Hammer_Hieb3' ? 25 / 30 : 23 / 30) / tempo;
    n.blick = blick; n.tempo = 0; n.dauer = treff + 3;   // endet 0,35 s nach dem Aufprall (unten)
    // Flugzeit ≈ treff: hoch mit Schwerkraft, runter 1,3-mal so stark (werte.js) → vy ≈ treff / 0,11
    s.dashStart(dir, weite, treff * 0.92, true);
    s.vy = Math.max(s.vy || 0, Math.min(9, treff / 0.11));
    this.tonBass('wusch', { schwer: 0.8, dauer: 0.4 }, this.brust());
    this.zb.elementAura(this.brustF(), treff, 1.2, { n: 5 });
    // Explosion erst beim Aufprall (Rückmeldung 11.12.): kommt der Held später auf als der Schlag im Clip (tiefer Boden,
    // langer Bogen), hält der Clip kurz vor dem Kontakt an, bis er steht. Höchstens 2,5 s nach dem Kontakt-Bild.
    const h = w.held;
    n.schritt = n2 => {
      if (!s.amBoden) n2.luft = true;
      if (n2.fertig) return;
      const steht = s.amBoden && (n2.luft || n2.t >= treff), notfall = n2.t >= treff + 2.5;
      if (!steht && !notfall) {
        if (n2.t >= treff - 0.06 && h.einmal) { n2.halt ??= { e: h.einmal, t: h.einmal.t }; if (h.einmal === n2.halt.e) h.einmal.t = n2.halt.t; }
        return;
      }
      if (n2.t < treff * 0.75) return;
      n2.fertig = true; n2.dauer = n2.t + 0.35;
      const b = this.aufBoden(this.fuss().addScaledVector(dir, 0.9));
      this.zb.bodenSchlag(b, { st: 1.8, r: d.r });
      this.zb.elementWelle(b, 0, Math.PI, d.r, 1.1, { tempo: 12 });
      if (toene.spiele('sprungschlag', { p: b })) { /* Bass steckt in der Datei */ }
      else if (!toene.spiele('hammer_boden', { p: b, pegel: 1.1 })) this.tonBass('druck', {}, b); else w.bassKit?.('schlag', 1.3);
      w.effekte.wucht?.({ wackeln: 16 }); w.beiEinschlag?.(1);
      for (const t of this.ziele(b, d.r)) {
        const r = V(t.p.x - b.x, 0, t.p.z - b.z), ab = r.length(); r.divideScalar(ab || 1);
        this.hieb(t, Math.round(d.schaden * (1 - 0.35 * Math.min(1, ab / d.r))), { wucht: 1.5, richtung: r, reaktion: ab < d.r * 0.6 ? 'um' : 'schwer' });
        w.puppen.betaeuben(t, d.betaeubung, 0.5);
      }
      if (d.el) this.we.tun(d.el, { d, m: b, r: d.r, dir, blick, ziele: this.ziele(b, d.r) });
    };
  }
  schildwall(n, d) {
    this.buff.schildwall = d.dauer; n.dauer = 0.15;
    const f = this.heldF(), vor = { folgen: () => this.fuss().add(this.vorne()) };
    this.zb.elementSchild(f, vor, d.dauer);
    this.zb.elementAura(this.brustF(), d.dauer, 0.7, { n: 2 });
    this.tonBass('druck', {}, this.brust());
    if (this.w.held.hat('Schwert_Garde')) this.w.held.spiele('Schwert_Garde', { voll: false, ein: 0.12, aus: 0.3, tempo: 1.2, bis: 0.8 });
  }
  herausfordern(n, d) {
    const w = this.w, p = this.fuss(), VOR = 0.18;
    n.dauer = VOR + 0.2; n.blick = this.blick(); n.tempo = 0.3;
    this.zb.warnung('kreis', { m: p, r: d.r, vor: VOR, wirkt: 0.65 });
    if (w.held.hat('Schwert_Garde')) w.held.spiele('Schwert_Garde', { von: 0.4, bis: 1.2, tempo: 1.2, ein: 0.1, aus: 0.25 });
    this.warte(n, VOR, () => {
      this.zb.ton('knurren', { dauer: 0.7, gain: 0.25 }, this.brust());
      this.zb.elementWelle(p, 0, Math.PI, d.r, 0.6, { tempo: 13 });
      w.effekte.wucht?.({ wackeln: 6 });
      this.welleTreffer(p, 0, Math.PI, d.r, 13, t => {
        w.puppen.betaeuben(t, d.betaeubung, 0.5);
        this.marke(t, 'gefordert', d.dauer);
        this.zb.fluchMal(this.zielF(t), 4, { blut: false, ueber: 0.75 });
      });
    });
  }
  durchschlag(n, d) {
    const w = this.w, dir = this.vorne(), nah = w.waffe.art === 'nah', blick = Math.atan2(dir.x, dir.z);
    const c = this.clip('boden', { tempo: nah ? 1.15 : 1.2 });
    const treff = (c.name === 'Schwert_Sprung' ? 35 / 30 : c.name === 'Hammer_Hieb3' ? 25 / 30 : 23 / 30) / (nah ? 1.15 : 1.2);
    n.blick = blick; n.tempo = 0; n.dauer = treff + 0.3;
    const weg = Math.max(0, Math.min(2.5, w.weltWeg(this.fuss().setY(this.fuss().y + 1), dir, 2.5, 0.3) - 0.4));
    w.steuerung.dashStart(dir, weg, treff * 0.8, true);
    n.schritt = n2 => {
      // ohne roten Kreis und ohne Aura am Körper (Rückmeldung 09.12.: keine roten Kästen)
      if (!n2.warn && n2.t >= treff - 0.2) { n2.warn = true; this.tonBass('wusch', { schwer: 1, dauer: 0.45 }, this.brust()); }
      if (n2.fertig || n2.t < treff) return;
      n2.fertig = true;
      const b = this.aufBoden(this.fuss().addScaledVector(dir, 1.4));
      this.zb.bodenSchlag(b, { st: 1.5, r: d.r, licht: 0 });
      this.zb.elementWelle(b, 0, Math.PI, d.r, 1.0, { tempo: 10, stoff: true });
      w.effekte.wucht?.({ wackeln: 14 });
      // direkt vor ihm: durch Block und Rüstung, wirft um; der Rest des Rings taumelt
      const vorn = w.puppen.imBogen(this.fuss(), blick, 2.2, 0.7)[0]?.puppe;
      if (vorn && this.sicht(this.brust(), vorn)) { this.hieb(vorn, d.schaden, { wucht: 1.6, richtung: dir.clone(), reaktion: 'um' }); w.puppen.betaeuben(vorn, d.betaeubung, 0.5); }
      this.welleTreffer(b, 0, Math.PI, d.r, 10, (t, r) => { if (t === vorn) return; this.hieb(t, d.schaden * 0.6, { wucht: 1.1, richtung: r, reaktion: 'schwer' }); });
    };
  }
  raserei(n, d) {
    this.buff.raserei = d.dauer; this.rasereiHeil = d.heil; n.dauer = 0.3; n.tempo = 0.4;
    // Ausbruch und Puls aus dem Schweif-Stoff (klingenbild.js), kein Hauch am Körper; Ton aus Datei, sonst Knurren und Druck
    const rTon = toene.spiele('raserei', { p: this.brust() });
    this.zb.raserei({ folgen: () => this.fuss() }, d.dauer, { ton: !rTon });
    this.w.effekte.wucht?.({ wackeln: 8 });
    if (this.eigen('Krieger_Raserei')) this.w.held.spiele('Krieger_Raserei', { voll: true, ein: 0.04, aus: 0.25 });   // krümmt sich und reißt sich brüllend auf
  }
  // Platz am Ziel, auf dem der Held wirklich stehen kann: hinter ihm (r: vom Helden zum Ziel), sonst schräg dahinter, daneben, zuletzt davor.
  // Steht das Ziel an einer Mauer oder am Rand, landet er so nie in der Mauer, dahinter oder in der Tiefe. Ziele mit wand (Siegel) kleben
  // an der Wand, dort bleibt er davor
  platzAm(t, r, weit) {
    const w = this.w, K = w.kapsel, von = this.fuss(), mitte = V(t.p.x, t.rumpf.y, t.p.z);
    const form = new R.Capsule(K.halb, K.radius), pred = c => !w.puppen.handles.has(c.handle) && !w.wallH.has(c.handle);
    const frei = b => !w.welt.intersectionWithShape({ x: b.x, y: b.y + K.halb + K.radius + 0.12, z: b.z }, { x: 0, y: 0, z: 0, w: 1 }, form, undefined, NUR_WELT, K.collider, undefined, pred);
    const seiten = [0, 0.7, -0.7, 1.3, -1.3, 2, -2, 2.6, -2.6, Math.PI]; if (t.wand) seiten.reverse();
    for (const g of seiten) {
      const c = Math.cos(g), s = Math.sin(g), q = V(t.p.x + (r.x * c + r.z * s) * weit, mitte.y, t.p.z + (r.z * c - r.x * s) * weit), b = w.boden(q, 4);
      if (!b || b.y < t.p.y - 1.8 || b.y > t.p.y + 0.9) continue;
      const brust = b.clone().setY(b.y + 1.1), d = brust.sub(mitte), l = d.length(); if (w.strahl(mitte, d.normalize(), l, true)) continue;   // Wand dazwischen
      if (frei(b)) return b;
    }
    // nirgends Platz: so nah heran, wie der Weg frei ist, sonst bleibt er stehen
    const l = Math.hypot(t.p.x - von.x, t.p.z - von.z), q = von.clone().addScaledVector(r, Math.max(0, w.weltWeg(von.clone().setY(von.y + 1), r, Math.max(0, l - 1), 0.3) - 0.4)), b = w.boden(q.setY(q.y + 1), 4);
    return b && frei(b) ? b : von;
  }
  // kette: { t, war } nächster Sprung des Blitzsprungs (Ziel und die schon getroffenen)
  schattenschritt(n, d, kette = null) {
    const w = this.w, s = w.steuerung, fk = kette ? { ziel: kette.t } : this.fadenkreuz(d.weite);
    if (d.el && !kette && this.we.schrittVor(n, d, fk)) return;   // Element geht einen eigenen Weg (heranziehen, eingraben)
    const VOR = kette ? 0.06 : 0.12, STICH = kette ? 0.16 : 0.22;
    const von = this.fuss();
    let ziel, blick;
    if (fk.ziel) {
      const t = fk.ziel, r = V(t.p.x - von.x, 0, t.p.z - von.z).normalize();
      ziel = this.platzAm(t, r, 1.25); blick = Math.atan2(t.p.x - ziel.x, t.p.z - ziel.z);
    } else {
      const dir = this.vorne(), frei = Math.max(0, Math.min(8, w.weltWeg(von.clone().setY(von.y + 1), dir, 8, 0.3) - 0.4));
      ziel = von.clone().addScaledVector(dir, frei); blick = Math.atan2(dir.x, dir.z);
    }
    const b = fk.ziel ? ziel : this.aufBoden(ziel, 6);
    // Rauch bricht am Start auf, ein flaches Rauchband zieht zum Ziel, dort zieht sich der Rauch zusammen (klingenbild.js)
    this.zb.schattenweg(von, b, { dauer: VOR });
    if (!toene.spiele('schattenschritt', { p: this.brust() })) this.tonBass('wusch', { schwer: 0.5, dauer: 0.25 }, this.brust());
    this.unsichtbar(0.18);
    n.dauer = 0.6; n.tempo = 0; n.blick = blick;
    this.warte(n, VOR, () => {
      s.zurueck(b, blick);
      w.kam.gier = blick - Math.PI;
      this.naechster = { mal: 1.5, krit: true, bis: w.weltZeit + 4 }; this.bis.opfer = w.weltZeit + 4;
      // gleich zustechen, wenn ein Ziel da ist
      if (fk.ziel) {
        const t = fk.ziel;
        // Eigener Clip: von oben zustechen, Kontakt Bild 7
        // im Blitzsprung jeder Stich anders (alle treffen bei Bild 7)
        const [stich, danach] = STICHE[kette ? kette.war.length % STICHE.length : 0];
        if (this.eigen(stich)) w.held.spiele(stich, { voll: true, ein: 0.02, aus: 0.2, tempo: 7 / 30 / STICH, danach }); else this.clip('hieb', { tempo: 1.3 });
        w.spaeter(STICH, () => { if (!t.tot && t.p.distanceTo(this.fuss()) < 2.6) { this.hieb(t, d.schaden, { richtung: V(Math.sin(blick), 0, Math.cos(blick)), wucht: 1.0, reaktion: 'schwer' }); if (d.blutung && !t.tot) this.dot(t, d.blutung, d.blutDauer, { bild: true }); }
          if (d.el) this.we.tun(d.el, { d, t, von, m: b.clone(), blick, dir: V(Math.sin(blick), 0, Math.cos(blick)), war: kette?.war ?? [] }); });
      } else {
        // Ohne Ziel bricht er mit einem Stich ins Leere aus dem Rauch
        if (this.eigen('Schurke_Schatten')) w.held.spiele('Schurke_Schatten', { voll: true, ein: 0.02, aus: 0.25, tempo: 7 / 30 / STICH });
        if (d.el) this.we.tun(d.el, { d, t: null, von, m: b.clone(), blick, dir: V(Math.sin(blick), 0, Math.cos(blick)), war: [] });
      }
    });
  }
  tieferSchnitt(n, d) {
    const w = this.w, dir = this.vorne(), p = this.fuss();
    n.blick = Math.atan2(dir.x, dir.z); n.tempo = 0.4; n.dauer = 0.4;
    // Eigener Clip: aus der Hocke auf Kniehöhe durchziehen, Kontakt Bild 7
    if (this.eigen('Schurke_Schnitt')) w.held.spiele('Schurke_Schnitt', { voll: true, ein: 0.05, aus: 0.2, tempo: 7 / 30 / 0.2 }); else this.clip('hieb', { tempo: 1.6 });
    // Im Vorbeigehen (Talent): schnellt d.vor m vor, trifft auch alle auf dem Weg
    const vor = d.vor ? Math.max(0, Math.min(d.vor, w.weltWeg(p.clone().setY(p.y + 1), dir, d.vor, 0.3) - 0.4)) : 0, weg = vor ? this.linie(p, dir, vor, 1.3).map(x => x.t) : [];
    if (vor) { n.tempo = 0; w.steuerung.dashStart(dir, vor, 0.2); this.zb.sturmspur(this.heldF(), 0.2, { richtung: n.blick, st: 0.7, ton: false }); }
    w.spaeter(0.2, () => {
      toene.spiele('tiefer_schnitt', { p: this.brust() });
      const fern = d.el ? this.we.schnittFern(d, { p: vor ? this.fuss() : p, dir, blick: n.blick }) : null;   // fliegender Schnitt: trifft, wenn er ankommt
      const ziele = fern ?? [...new Set([...weg, ...w.puppen.imBogen(vor ? this.fuss() : p, n.blick, d.weite ?? 2.6, d.bogen ?? 1.0).map(x => x.puppe)])].filter(t => this.sicht(this.brust(), t));
      if (d.el && !fern) this.we.tun(d.el, { d, ziele, dir: dir.clone(), blick: n.blick, m: this.fuss() });
      if (!fern) for (const t of ziele) {
        this.hieb(t, d.schaden, { richtung: dir.clone(), wucht: 1.0, reaktion: 'schwer' });
        if (d.blutung) { this.dot(t, d.blutung, d.dauer, { bild: true }); this.zb.fluchMal(this.zielF(t), Math.min(3.4, d.dauer), { blut: false }); }
      }
    });
  }
  unsichtbar(dauer) { const h = this.w.held.huelle; h.visible = false; this.sichtbarAb = Math.max(this.sichtbarAb || 0, dauer); }
  verbergen(n, d) {
    this.buff.verborgen = d.dauer; this.verbLauf = d.lauf; n.dauer = 0.15;
    this.zb.verschwinden(this.fuss());   // zerfließt in Schatten (klingenbild.js)
    if (!toene.spiele('verbergen', { p: this.brust() })) this.tonBass('wusch', { schwer: 0.4, dauer: 0.3 }, this.brust());
    this.zb.geist(this.brustF(), d.dauer);
    // Duckt sich in den Rauch, dann erst ist er weg
    if (this.eigen('Schurke_Ulti')) {
      this.w.held.spiele('Schurke_Ulti', { bis: 9 / 30, voll: true, ein: 0.03, aus: 0.1, tempo: 2.4 });
      this.w.spaeter(0.11, () => { if (this.buff.verborgen > 0) this.unsichtbar(this.buff.verborgen); });
    } else this.unsichtbar(d.dauer);
    document.body.classList.add('verborgen');
    if (d.heil) this.heilen(d.heil);
    this.we.verborgenAn(d.el ? d : null);
  }
  // ziel: der Treffer, der ihn aufgedeckt hat (null: Zeit um)
  verbergenEnde(ziel = null) {
    document.body.classList.remove('verborgen');
    this.sichtbarAb = 0; this.w.held.huelle.visible = true;
    this.zb.auftauchen(this.fuss(), this.vorne());   // Ausbruch beim Wiederauftauchen (klingenbild.js)
    this.we.verborgenAus(ziel);
  }
  // Schütze Q: Ziellinie, dann ein Schuss durch die ganze Linie (22 m), trifft jeden darauf
  gezielt(n, d) {
    const w = this.w, h = w.held, fk = this.fadenkreuz(d.weite), VOR = 0.32;
    n.blick = Math.atan2(fk.richtung.x, fk.richtung.z); n.tempo = 0.2; n.dauer = VOR + 0.4;
    // Eigener Clip: Ausfallschritt in den tiefen Anschlag, Schuss Bild 10, schwerer Rückstoß
    const zw = w.waffe.ziel, eigen = this.eigen('Schuetze_Gezielt', 'muskete');
    if (eigen) { if (h.zielKorrektur) h.zielKorrektur.an = false; h.spiele('Schuetze_Gezielt', { voll: true, ein: 0.06, aus: 0.25, tempo: 10 / 30 / VOR }); }
    else if (zw && h.hat(zw)) h.halte(zw, { schleife: true, voll: true, ein: 0.08 });
    const eben = V(fk.richtung.x, 0, fk.richtung.z).normalize();
    this.zb.warnung('linie', { m: this.fuss().addScaledVector(eben, 0.4), richtung: Math.atan2(eben.x, eben.z), breite: 1.2, laenge: d.weite, vor: VOR, wirkt: 0.3 });
    this.warte(n, VOR, () => {
      const a = this.hand(), z2 = this.fadenkreuz(d.weite), r = z2.punkt.clone().sub(a).normalize();
      const wand = w.strahl(a, r, d.weite, true), L = wand ? wand.t : d.weite, ende = a.clone().addScaledVector(r, L);
      if (!eigen) this.clip('schuss', { tempo: 1.2 });
      this.zb.kitMuendung(a, r, 0.6); this.zb.durchschuss(a.clone(), ende, 1.2); toene.spiele('schuss_ladung', { p: a });
      w.effekte.wucht?.({ wackeln: 7 }); w.kam.nick = Math.min(0.85, w.kam.nick + 0.05);
      const reihe = [];
      for (const t of w.puppen.liste) { const q = t.rumpf.clone().sub(a), s = q.dot(r); if (s > 0 && s < L + 0.3 && q.clone().addScaledVector(r, -s).length() < 0.6 + (t.radius ?? 0.3) * 0.5) reihe.push({ t, s }); }
      reihe.sort((x, y) => x.s - y.s);
      // Element: Linie, die liegen bleibt, Sprünge, Schub; true: die Treffer macht das Element (Querschläger, Felsspieß)
      if (d.el && this.we.tun(d.el, { d, a, r, L, ende, dir: eben, blick: Math.atan2(eben.x, eben.z), ziele: reihe })) return;
      for (const { t, s } of reihe) {
        w.spaeter(s / 90, () => { this.hieb(t, d.schaden, { art: 'schuss', richtung: eben.clone(), wucht: 1.0, reaktion: 'schwer' }); if (d.langsam) w.puppen.langsam?.(t, d.langsam, 0.5); });
      }
    });
    // Brust aufs Fadenkreuz, sobald das Gewehr oben ist; ab dem Schuss bleibt sie stehen (Rückstoß), danach löst sie sich
    if (eigen) n.weiter = n2 => { if (n2.t > VOR + 0.25) { if (h.zielKorrektur) h.zielKorrektur.an = false; } else if (n2.t > 0.17) w.zielAuf(w.waffe, n2.los); };
  }
  streuladung(n, d) {
    const w = this.w, dir = this.vorne(), p = this.fuss(), blick = Math.atan2(dir.x, dir.z), halb = d.winkel / 2, VOR = 0.18;
    n.blick = blick; n.tempo = 0.3; n.dauer = VOR + 0.35;
    this.zb.warnung('kegel', { m: p.clone().addScaledVector(dir, 0.2), richtung: blick, halb, r: d.weite, vor: VOR, wirkt: 0.3 });
    // Eigener Clip: aus der Hüfte, Schuss Bild 6, der Rückstoß wirft ihn einen halben Schritt zurück
    const eigen = this.eigen('Schuetze_Streu', 'muskete');
    if (eigen) { if (w.held.zielKorrektur) w.held.zielKorrektur.an = false; w.held.spiele('Schuetze_Streu', { voll: true, ein: 0.05, aus: 0.25, tempo: 6 / 30 / VOR }); }
    this.warte(n, VOR, () => {
      const a = this.hand();
      if (!eigen) this.clip('schuss', { tempo: 1.3 });
      this.zb.kitMuendung(a, dir, 0.8); if (!toene.spiele('streuladung', { p: a })) toene.spiele('schuss_muskete', { p: a, tief: 2 });
      w.effekte.wucht?.({ wackeln: 8 });
      const ziele = w.puppen.imBogen(p, blick, d.weite, halb).filter(x => this.sicht(a, x.puppe));
      const eigenes = d.el && this.we.tun(d.el, { d, a, m: p, dir, blick, halb, ziele });   // true: Bild und Treffer kommen vom Element
      if (!eigenes) for (let i = 0; i < 7; i++) {
        const wi = (i / 6 - 0.5) * 2 * halb, rd = dir.clone().applyAxisAngle(V(0, 1, 0), wi);
        const g = ziele[i % Math.max(1, ziele.length)]?.puppe;
        const b = g && i < ziele.length * 2 ? g.rumpf.clone().add(V((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.5, 0)) : a.clone().addScaledVector(rd, d.weite).setY(p.y + 0.3 + Math.random());
        this.zb.elementGeschoss(a.clone(), b, 45, 0.7, { nadel: true, prall: !g });
      }
      if (!eigenes) for (const { puppe: t, d: ab } of ziele) w.spaeter(ab / 45, () => this.hieb(t, d.schaden * (1 - 0.5 * ab / d.weite), { art: 'schuss', wucht: ab < d.umNah ? 1.4 : 0.8, richtung: dir.clone(), reaktion: ab < d.umNah ? 'um' : 'leicht' }));
      // Absprung (Talent): der Rückstoß wirft ihn d.zurueck m nach hinten
      if (d.zurueck) { const ab = dir.clone().negate(), weg = Math.max(0, Math.min(d.zurueck, w.weltWeg(p.clone().setY(p.y + 1), ab, d.zurueck, 0.3) - 0.4)); if (weg > 0.3) w.steuerung.dashStart(ab, weg, 0.3, true); }
    });
  }
  festnageln(n, d) {
    const w = this.w, fk = this.fadenkreuz(40), a = this.hand();
    n.blick = Math.atan2(fk.richtung.x, fk.richtung.z); n.tempo = 0.3; n.dauer = 0.4;
    // Eigener Clip: schneller Schuss mit Schritt nach vorn (Schuss Bild 0)
    if (this.eigen('Schuetze_Nagel', 'muskete')) { w.held.spiele('Schuetze_Nagel', { voll: true, ein: 0.03, aus: 0.25, tempo: 1.1 }); if (w.held.zielKorrektur) w.held.zielKorrektur.fest = true; }
    else this.clip('schuss', { tempo: 1.3 });
    const t = fk.ziel && this.sicht(a, fk.ziel) ? fk.ziel : null;
    const b = t ? t.rumpf.clone() : fk.punkt;
    this.zb.kitMuendung(a, b.clone().sub(a).normalize(), 0.5); if (!toene.spiele('festnageln', { p: a })) toene.spiele('schuss_pistole', { p: a });
    const flug = this.zb.elementGeschoss(a.clone(), b, 60, 1.0, { prall: !t });
    if (!t) return;
    w.spaeter(flug, () => {
      if (t.tot) return;
      this.hieb(t, d.schaden, { art: 'schuss', wucht: 1.0, richtung: fk.richtung.clone().setY(0).normalize(), reaktion: 'schwer' });
      w.puppen.betaeuben(t, d.betaeubung, 0.6);
      this.zb.elementZone(t.p.clone(), 0.9, d.betaeubung);
      this.zb.fluchMal(this.zielF(t), d.betaeubung, { blut: false });
      if (d.mal) this.marke(t, 'abschuss', d.mal);
      if (d.netz) { this.zb.elementZone(t.p.clone(), d.netz, 1.5); for (const x of this.ziele(t.p, d.netz)) if (x !== t) w.puppen.betaeuben(x, 1.5, 0.6); }
      if (d.el) this.we.tun(d.el, { d, t, von: a, dir: fk.richtung.clone().setY(0).normalize() });
    });
  }
  wundnaht(n, d) {
    this.heilen(d.heil); n.dauer = 0.5; n.tempo = 0; n.blick = this.blick();
    const h = this.w.held; if (h.hat('Zauber_Feuerball_Start')) h.spiele('Zauber_Feuerball_Start', { voll: false, ein: 0.1, aus: 0.3 });
    this.zb.heilFunken(this.heldF(), 1.4, 1.6);
    this.zb.einstroemen(this.heldF(), 1.2);
  }
  // Heiler E: Kreis am Boden, darin schneller, stärker und heilt (Altgold-Kontur außen um die Element-Kontur)
  segen(n, d) {
    const p = this.fuss(); n.dauer = 0.3; n.tempo = 0.3;
    const h = this.w.held; if (h.hat('Zauber_Glutring')) h.spiele('Zauber_Glutring', { voll: false, ein: 0.06, aus: 0.25, tempo: 1.5 });
    this.zb.elementZone(p, d.r, d.dauer, { heil: true });
    this.zb.heilFunken(this.heldF(), 0.7, 1.2);
    this.zonen.push({ art: 'segen', p: p.clone(), r: d.r, rest: d.dauer, takt: 0, heil: d.heil });
  }
  schutzwort(n, d) {
    this.buff.schutzwort = d.dauer; this.huelle = d.huelle; n.dauer = 0.15;
    this.zb.huelle(this.heldF(), d.dauer);
    this.zb.heilFunken(this.heldF(), 0.6, 0.5);
  }
  // Magier R: Strahl 2 s aus der Hand zum Fadenkreuz, schwenkt mit der Kamera, trifft jedes Ziel höchstens alle 0,4 s
  strahl(n, d) {
    const w = this.w, h = w.held;
    w.handSeite = null;
    const neu = w.magierNeu;   // eigene Bewegungen (magier_kampf.glb)
    // Grabeserde: statt des Strahls Steinhagel auf die Fläche am Fadenkreuz (waffen.steinhagel)
    if (w.E.zauber?.r?.form === 'steinhagel') {
      n.blick = this.blick(); n.tempo = 0.6; n.dauer = 0.55;
      // Bändigen-Gesten: Erdblock (Kontakt Bild 19), sonst der Wurf aus dem Buch
      if (neu) { h.spiele('Magier_Hagel', { voll: true, ein: 0.06, aus: 0.25, tempo: 1 }); this.warte(n, 10 / 30, () => w.steinhagel()); return; }
      if (w.gesten) { h.spiele('Geste_Erdblock', { von: 6 / 30, voll: true, ein: 0.05, aus: 0.2, tempo: 1.3 }); this.warte(n, 13 / 30 / 1.3, () => w.steinhagel()); return; }
      if (h.hat('Zauber_Feuerkugel')) h.spiele('Zauber_Feuerkugel', { von: 5 / 30, voll: true, ein: 0.05, aus: 0.2, tempo: 1.3 });
      this.warte(n, 9 / 30 / 1.3, () => w.steinhagel());
      return;
    }
    n.blick = this.blick(); n.tempo = 0.3; n.dauer = 0.18 + d.dauer + 0.15;
    // Bändigen-Gesten: Doppel-Stoß nach vorn und halten, solange der Strahl läuft
    // neue Clips: Stoß, dann stemmt er sich zitternd gegen den Rückstoß des Strahls
    if (neu) { h.spiele('Magier_Strahl', { voll: true, ein: 0.05, aus: 0.08 }); h.halte('Magier_Strahl_Halten', { schleife: true, voll: true, ein: 0.1 }); }
    else if (w.gesten) h.spiele('Geste_Stoss', { von: 6 / 30, bis: 19 / 30, voll: true, halten: true, ein: 0.06, tempo: 1.3 });
    else if (h.hat('Zauber_Feuerball_Start')) { h.spiele('Zauber_Feuerball_Start', { voll: true, ein: 0.08, aus: 0.15 }); h.halte('Zauber_Feuerball_Halten', { schleife: true, voll: true, ein: 0.12 }); }
    const ende = V(), getroffen = new Map();
    const zielEnde = () => { const a = this.hand(), fk = this.fadenkreuz(d.weite), r = fk.punkt.clone().sub(a).normalize(), wand = w.strahl(a, r, d.weite, true); return a.clone().addScaledVector(r, wand ? wand.t : d.weite); };
    ende.copy(zielEnde());
    // ohne Kasten am Boden (Rückmeldung 09.12.): der Strahl selbst zeigt, wohin er geht
    this.warte(n, 0.18, () => { this.zb.elementStrahl(this.handF(), { folgen: () => ende.clone() }, d.dauer, 1.0, { held: true }); });
    // Schwarzwasser: der Strahl schiebt jeden auf der Linie mit schub m/s vom Helden weg (nass macht jeder Treffer)
    const schub = w.E.art === 'wasser' ? w.E.zauber.r?.schub ?? 0 : 0;
    // Schwarzwasser: der erste Gegner, den der Strahl berührt, bleibt angeheftet (Rückmeldung 09.12.), der Strahl folgt ihm
    // statt dem Fadenkreuz, bis er tot ist oder weiter als weite m wegtreibt
    let haft = null;
    n.weiter = (n2, dt = 0) => {
      n2.blick = this.blick();
      if (!n2.los || n2.t > 0.18 + d.dauer) { if (n2.t > 0.18 + d.dauer && !n2.aus) { n2.aus = true; h.halte(w.waffe.haltung.name, w.waffe.haltung); if (neu) h.spiele('Magier_Strahl_Ende', { voll: true, ein: 0.05, aus: 0.2 }); else if (w.gesten) h.weiter({ tempo: 1.2 }); } return; }
      if (haft && (haft.tot || haft.rumpf.distanceTo(this.hand()) > d.weite + 2)) haft = null;
      ende.copy(haft ? haft.rumpf : zielEnde());
      const a = this.hand(), r = ende.clone().sub(a), L = r.length(); r.normalize();
      const eben = V(r.x, 0, r.z).normalize();
      let naechst = null, naechstS = Infinity;
      for (const t of w.puppen.liste) {
        const q = t.rumpf.clone().sub(a), s = q.dot(r);
        const auf = s > 0 && s < L + 0.4 && q.clone().addScaledVector(r, -s).length() < 0.6 + (t.radius ?? 0.3) * 0.5;
        if (auf && schub && !haft && !t.tot && s < naechstS) { naechst = t; naechstS = s; }
        if (auf && schub && dt > 0 && !w.gefroren) w.puppen.zug?.(t, eben.clone().multiplyScalar(schub * dt));
        if (auf && (w.weltZeit - (getroffen.get(t) ?? -9)) > 0.4) {
          getroffen.set(t, w.weltZeit);
          this.hieb(t, w.E.zauber?.r?.tick ?? d.schaden, { art: 'zauber', wucht: 0.4, richtung: V(r.x, 0, r.z).normalize(), reaktion: 'leicht', stopp: false });
          if (d.langsam) w.puppen.langsam?.(t, d.langsam, 0.5);
        }
      }
      if (naechst) haft = naechst;   // der nächste auf dem Strahl
    };
  }
  // Hexer Q: Saugstrahl 2 s, Blut fließt vom Ziel zu ihm
  blutschuld(n, d) {
    const w = this.w, h = w.held, fk = this.fadenkreuz(d.weite);
    const t = fk.ziel && this.sicht(this.hand(), fk.ziel) ? fk.ziel : null;
    n.blick = this.blick(); n.tempo = 0.3; n.dauer = d.dauer + 0.2;
    if (!t) { n.dauer = 0.3; this.cd.q = 1; return; }
    if (h.hat('Zauber_Feuerball_Start')) { h.spiele('Zauber_Feuerball_Start', { voll: true, ein: 0.08, aus: 0.15 }); h.halte('Zauber_Feuerball_Halten', { schleife: true, voll: true, ein: 0.12 }); }
    const strahl = { folgen: () => t.rumpf.clone() };
    this.zb.elementStrahl(this.handF(), strahl, d.dauer, 0.7, { held: true });
    let tick = 0;
    n.schritt = n2 => {
      n2.blick = this.blick();
      const weg = t.tot || t.p.distanceTo(this.fuss()) > d.weite + 4 || !this.sicht(this.hand(), t);
      if ((weg || n2.t >= d.dauer) && !n2.aus) { n2.aus = true; strahl.weg = true; h.halte(w.waffe.haltung.name, w.waffe.haltung); if (weg) n2.dauer = n2.t + 0.1; }
      if (n2.aus || tick >= d.ticks || n2.t < 0.15 + tick * (d.dauer / d.ticks)) return;
      tick++;
      this.hieb(t, d.schaden, { art: 'zauber', wucht: 0.15, reaktion: 'leicht', stopp: false });
      this.heilen(d.schaden * d.heil, false);
      this.zb.lebenFluss(t.rumpf.clone(), this.brustF(), BLUT, 7);
    };
  }
  // Hexer E: Geschoss, das Ziel nimmt mehr Schaden, siecht und ist halb so schnell
  fluch(n, d) {
    const w = this.w, fk = this.fadenkreuz(30), a = this.hand();
    n.dauer = 0.35; n.blick = this.blick(); n.tempo = 0.5;
    this.clip('zauber', { tempo: 1.3 });
    const t = fk.ziel && this.sicht(a, fk.ziel) ? fk.ziel : null;
    if (!t) { this.cd.e = 1; return; }
    const flug = this.zb.elementGeschoss(a.clone(), t.rumpf.clone(), 26, 1.0);
    w.spaeter(flug, () => {
      if (t.tot) return;
      this.hieb(t, 6, { art: 'zauber', wucht: 0.4, reaktion: 'leicht' });
      this.marke(t, 'fluch', d.dauer); this.dot(t, d.blutung, d.dauer);
      w.puppen.langsam?.(t, d.dauer, 0.5);
      this.zb.fluchMal(this.zielF(t), d.dauer);
    });
  }
  // Hexer R: kostet Leben, die Hand schlägt auf den Boden, eine Linie aus dem Element bricht nach vorn und wirft um
  entfesselt(n, d) {
    const w = this.w, dir = this.vorne(), p = this.fuss(), blick = Math.atan2(dir.x, dir.z);
    this.kosten(d.kosten);
    n.blick = blick; n.tempo = 0.2;
    const c = this.clip('boden', { tempo: 1.3 });
    const treff = (c.name === 'Zauber_Glutring' || c.name === 'Geste_Bodenschlag' ? 23 / 30 : c.name === 'Hammer_Hieb3' ? 25 / 30 : 35 / 30) / 1.3;
    n.dauer = treff + 0.3;
    const L = Math.max(1, Math.min(d.weite, w.weltWeg(p.clone().setY(p.y + 1), dir, d.weite, 0.4)));
    this.zb.lebenFluss(this.brust(), { folgen: () => this.fuss().add(V(0, 0.1, 0)) }, BLUT, 8);
    this.warte(n, Math.max(0, treff - 0.2), () => this.zb.warnung('kegel', { m: p.clone().addScaledVector(dir, 0.6), richtung: blick, halb: 0.14, r: L, vor: 0.2, wirkt: 0.7 }));
    w.spaeter(treff, () => {
      const m = this.aufBoden(p.clone().addScaledVector(dir, 0.6));
      this.tonBass('druck', {}, m); w.effekte.wucht?.({ wackeln: 7 });
      this.zb.elementWelle(m, blick, 0.14, L, 1.2, { tempo: 15 });
      this.welleTreffer(m, blick, 0.14, L, 15, (t, r) => this.hieb(t, d.schaden, { art: 'zauber', wucht: 1.2, richtung: V(r.x, 0.4, r.z).normalize(), reaktion: 'um' }), { schmal: 0.8 });
    });
  }
  // Anführer Q: Ruf als Druckwelle (Ring), heilt ihn, Befehl
  sammeln(n, d) {
    const w = this.w, p = this.fuss(), VOR = 0.18;
    n.dauer = VOR + 0.2; n.blick = this.blick(); n.tempo = 0.3;
    this.zb.warnung('kreis', { m: p, r: d.r, vor: VOR, wirkt: 0.45 });
    if (w.held.hat('Schwert_Garde')) w.held.spiele('Schwert_Garde', { von: 0.4, bis: 1.2, tempo: 1.2, ein: 0.1, aus: 0.25 });
    this.warte(n, VOR, () => {
      this.zb.ton('knurren', { dauer: 0.7, gain: 0.25 }, this.brust());
      this.zb.elementWelle(p, 0, Math.PI, d.r, 0.9, { tempo: 13 });
      w.effekte.wucht?.({ wackeln: 7 });
      this.welleTreffer(p, 0, Math.PI, d.r, 13, (t, r) => this.hieb(t, d.schaden, { wucht: 0.8, richtung: r, reaktion: 'leicht' }));
      this.heilen(d.heil);
      this.zb.heilFunken(this.heldF(), 0.9, 1.0);
      this.zb.befehl(this.heldF(), 0.6);
    });
  }
  nochEinmal(n, d) {
    this.cd.q = 0; this.cd.r = 0; n.dauer = 0.2;
    this.zb.ton('pochen', {}, this.brust()); this.tonBass('druck', {}, this.brust());
    this.zb.elementPrall(this.brust().addScaledVector(this.vorne(), 0.2), V(0, -1, 0), 1.2);
    this.zb.befehl(this.heldF(), 1.4);
    this.zb.elementSammeln(this.handF(), 1.6, 0.8);
    this.zb.elementSammeln(this.handF(true), 1.6, 0.8);
  }
  feuerleitung(n, d) {
    const fk = this.fadenkreuz(30);
    const b = this.aufBoden(fk.punkt, 6);
    this.zb.elementZone(b, d.r, d.dauer);
    this.zb.befehl(this.heldF(), 1.0);
    this.tonBass('druck', {}, b);
    this.zonen.push({ art: 'leitung', p: b.clone(), r: d.r, rest: d.dauer, takt: 0 });
    n.dauer = 0.2;
  }

  // ---------- Zustände ----------
  marke(t, art, dauer) { const m = this.marken.get(t) || {}; m[art] = this.w.weltZeit + dauer; this.marken.set(t, m); }
  dot(t, proS, dauer, { bild = false } = {}) { this.dots.push({ t, rest: dauer, proS, takt: 0, bild }); }
  dotsBild(dW) {
    if (!dW) return;
    for (const x of this.dots) {
      x.rest -= dW; x.takt -= dW;
      if (x.takt <= 0 && !x.t.tot) {
        x.takt = 1; this.w.treffer(x.t, x.proS, { punkt: x.t.rumpf.clone(), art: 'dot', wucht: 0, reaktion: x.bild ? 'leicht' : 'keine' });
        if (x.bild) this.zb.kitTreffer(this.zielF(x.t), V(Math.random() - 0.5, 0.3, Math.random() - 0.5).normalize(), 0.45);
      }
    }
    this.dots = this.dots.filter(x => x.rest > 0 && !x.t.tot);
    for (const [t, m] of this.marken) if (t.tot || Object.values(m).every(b => b < this.w.weltZeit)) this.marken.delete(t);
  }
  zonenBild(dW) {
    if (!dW && this.zonen.length === 0) return;
    for (const z of this.zonen) {
      z.rest -= dW; z.takt -= dW;
      if (z.art === 'banner' && z.takt <= 0) { z.takt = 0.8; this.w.effekte.ring(z.p, this.farbe, z.r, 0.6); }
      if (z.art === 'segen') {
        const f = this.w.steuerung.fuss;
        if (Math.hypot(f.x - z.p.x, f.z - z.p.z) < z.r) { this.buff.segen = Math.max(this.buff.segen || 0, 0.25); this.heilen(z.heil * dW, false); }
      }
      if (z.art === 'banner') {
        const f = this.w.steuerung.fuss;
        if (Math.hypot(f.x - z.p.x, f.z - z.p.z) < z.r) this.heilen(6 * dW, false);
        while (z.stoesse < 3 && z.alter() >= z.stoesse * 1.5) { z.stoesse++; this.bannerStoss(z); }
      }
    }
    for (const z of this.zonen) if (z.rest <= 0 && z.obj) this.w.effekte.entfernen(z.obj);
    this.zonen = this.zonen.filter(z => z.rest > 0);
  }
  // Leuchten am Helden, solange ein Buff wirkt
  auraBild(dW) {
    this.takt -= dW; if (this.takt > 0) return;
    this.takt = 0.18;
    const w = this.w, f = this.fuss();
    const um = r => f.clone().add(V((Math.random() - 0.5) * r, 0.3 + Math.random() * 1.4, (Math.random() - 0.5) * r));
    // Raserei, Schildwall, Schutzwort, Verbergen und Marken zeigen die Element-Formen selbst (Aura, Schild, Hülle, Geist, Mal)
    if (this.buff.segen > 0) w.effekte.funken(um(0.7), GOLD, 2, 1.5, 0.6);
    // Unbeugsam zeigt zauberbild.unbeugsam (Rauchband an den Füßen, Glut), kein gemalter Ring
    // Schattentanz zeigt zauberbild.schattentanz (Rauchschnitte um ihn), kein Hauch am Körper
  }
  buffEnde(b) { if (b === 'railgun' && this.railAura) this.railAura.weg = true; if (b === 'verborgen') this.verbergenEnde(); if (b === 'schutzwort') this.huelle = 0; }

  // ---------- Linke Maus je Klasse ----------
  linksArt() { const k = this.w.klasse; return this.w.waffe?.name === 'buch' && LINKS[k] ? k : null; }
  linksHinweis(x) {
    const k = this.w.klasse, tipp = this.we.platz('tipp'), halten = this.we.platz('halten');
    if (x.name === 'buch' && LINKS[k]) return LINKS[k].hinweis;
    if (!tipp || !halten) return HINWEIS_NAH[k]?.[x.name] || null;
    // Element der Waffe: Name des dritten Hiebs (der Kugel) und des Ladens, was sie tun, steht in der Pause beim Helden
    return k === 'schuetze' ? `Linke Maus: ${tipp.titel} · im Zielen links halten: ${halten.titel}` : `Linke Maus: drei Hiebe, der dritte: ${tipp.titel} · halten und loslassen: ${halten.titel}`;
  }
  // Hiebfolge je Klasse (sonst die der Waffe aus waffen.js)
  hiebe(w, alle) {
    const k = this.w.klasse;
    this._hiebe ??= {};
    const wucht = this.gaben.hat('kr_wucht'), schluessel = k + w.name + (wucht ? '+' : '');
    if (this._hiebe[schluessel] !== undefined) return this._hiebe[schluessel];
    const A = alle[w.name] || [];
    const umbau = (schritte, tempo, schaden) => schritte.map(sch => sch.map(d => ({ ...d, tempo: d.tempo * tempo, kontakte: d.kontakte.map(kt => ({ ...kt, schaden: Math.round(kt.schaden * schaden) })) })));
    let liste = null;
    // Kombos aus einem Guss (Rückmeldung 10.12.): drei eigene Hiebe K1 → K2 → K3 je Klasse, jeder beginnt in der Endpose des vorigen;
    // ein Klick vor dem Ende schließt direkt an (direkt: ohne _Ende). Vorstoß aus dem Clip (extras.wurzel): Schurke 0,6 und 0,7 m,
    // Krieger ein Schritt 0,3 und 0,45 m. Rückmeldung 11.12.: mehr Schaden (etwa × 1,6) und großzügigere Trefferflächen: mehr Reichweite,
    // breiterer Bogen, und jeder Hieb trifft mehrere (ziele: K1/K2 die zwei nächsten, der dritte alle im Bogen).
    const K = (clip, ende, tempo, bild, schaden, mehr = {}) => ({ clip, ende, tempo, direkt: true, kontakte: [{ t: bild / 30, schaden, wucht: mehr.wucht, ziele: mehr.ziele ?? 2 }], reichweite: mehr.reichweite ?? 2.7, bogen: mehr.bogen ?? 1.25 });
    const hat = n => this.w.held.hat(n + '_K1') && this.w.held.hat(n + '_K2') && this.w.held.hat(n + '_K3');
    // Neue Folge (schurke_kampf.glb): flacher Hieb, Rückhand im Nachsetzen, Drehung mit weitem Fegen; Kontakte früher als vorher
    if (k === 'schurke' && w.name === 'schwert' && hat('Schurke') && this.w.held.hat('Schurke_Garde'))
      liste = [[K('Schurke_K1', 'Schurke_K1_Ende', 1.25, 9, 14)], [K('Schurke_K2', 'Schurke_K2_Ende', 1.25, 7, 15, { reichweite: 2.9, bogen: 1.3 })], [K('Schurke_K3', null, 1.4, 15, 24, { wucht: 0.9, reichweite: 3.0, bogen: 1.6, ziele: 6 })]];
    else if (k === 'schurke' && w.name === 'schwert' && hat('Schurke'))
      liste = [[K('Schurke_K1', 'Schurke_K1_Ende', 1.55, 16, 14)], [K('Schurke_K2', 'Schurke_K2_Ende', 1.55, 11, 15, { reichweite: 2.9, bogen: 1.3 })], [K('Schurke_K3', null, 1.55, 13, 24, { wucht: 0.9, reichweite: 3.0, bogen: 1.6, ziele: 6 })]];
    else if (k === 'krieger' && w.name === 'schwert' && hat('Krieger'))
      liste = [[K('Krieger_K1', 'Krieger_K1_Ende', 1.15, 12, 20, { reichweite: 2.8, bogen: 1.3 })], [K('Krieger_K2', 'Krieger_K2_Ende', 1.15, 6, 23, { reichweite: 2.8, bogen: 1.4 })], [K('Krieger_K3', null, this.w.held.hat('Krieger_Sturm') ? 1.25 : 1.15, this.w.held.hat('Krieger_Sturm') ? 17 : 13, 33, { wucht: 0.9, reichweite: 3.0, bogen: 1.7, ziele: 6 })]];
    else if (k === 'schurke' && w.name === 'schwert' && A.length >= 2) liste = umbau([A[0], A[1], A[0], A[1]], 1.55, 0.7);
    if (k === 'berserker' && w.name === 'hammer' && A.length >= 2) liste = umbau([A[0], A[1], A[0], A[1]], 1.0, 1.3);
    if (wucht && liste?.[2]) liste[2] = liste[2].map(d => ({ ...d, reichweite: d.reichweite * 1.2, kontakte: d.kontakte.map(kt => ({ ...kt, schaden: Math.round(kt.schaden * 1.33), wucht: 1.1 })) }));
    return (this._hiebe[schluessel] = liste);
  }
  // Schütze mit Muskete: links halten = Ladeschuss. Das Element sammelt sich 1,2 s an der Mündung; voll bleibt es dort, bis
  // losgelassen wird (Wunsch 09.12.: kein Schuss von selbst). Der Schuss kommt beim Loslassen, Schaden nach Ladung (ladeWerte).
  ladeschussArt(w) { return this.w.klasse === 'schuetze' && w.name === 'muskete'; }
  railgunBereit(w) { return this.buff.railgun > 0 && w.name === 'muskete'; }
  ladeschuss(w) {
    const L = HALTEN_KLASSE.ladeschuss, laden = L.laden * (this.gaben.hat('sz_atem') ? 0.67 : 1), ww = this.w, n = { id: 'ladeschuss', t: 0, dauer: 99 };
    this.nun = n;
    let mu = ww.anschlag(w, true);
    const sammeln = { folgen: () => (mu ? mu.getWorldPosition(V()) : this.hand()), weg: false };
    this.zb.elementSammeln(sammeln, laden, 1.0);
    // kein Ladebalken: man sieht das Element an der Mündung und hört das Aufladen (Bass-Ladeton, bei vorzeitigem Loslassen ausgeblendet)
    const tonG = this.zb.ton('aufladen', { dauer: laden + 0.15, gain: 0.42 }, ww.steuerung.fuss);
    n.schritt = n2 => {
      mu = ww.anschlag(w, true); ww.steuerung.mod.tempo = this.gaben.hat('sz_lauf') ? 0.9 : 0.45;
      const l = Math.min(1, n2.t / laden);
      if (l >= 1 && !n2.voll) {   // voll: kurzer Ruck, das Element hält sich weiter an der Mündung
        n2.voll = true; ww.effekte.wucht?.({ wackeln: 3 }); ww.bassKit?.('schlag', 0.6);
        this.zb.elementSammeln(sammeln, 60, 2.6);
      }
      if (this.e?.taste('Maus0')) return;
      sammeln.weg = true; n2.dauer = 0;
      if (tonG && l < 1) { try { tonG.gain.setTargetAtTime(0, tonG.context.currentTime, 0.06); } catch (e) { /* schon aus */ } }
      ww.schiessen(w, mu, this.ladeWerte(l));
    };
  }
  // Railgun (Ulti des Schützen): halten lädt mit schwerem Bass-Ladeton, loslassen schießt einen Strahl durch die ganze Reihe.
  // Schaden wächst mit der Ladung, voll tötet jeden Gegner und jede Puppe mit einem Körpertreffer. Danach ist der Modus vorbei.
  railgun(w) {
    const ww = this.w, n = { id: 'railgun', t: 0, dauer: 99 };
    this.nun = n;
    let mu = ww.anschlag(w, true);
    const sammeln = { folgen: () => (mu ? mu.getWorldPosition(V()) : this.hand()), weg: false };
    this.zb.elementSammeln(sammeln, RAIL.laden, 1.6);
    const tonG = this.zb.ton('aufladen', { dauer: RAIL.laden + 0.2, gain: 0.9 }, ww.steuerung.fuss); ww.bassKit?.('schwung', 1.2);
    n.schritt = n2 => {
      mu = ww.anschlag(w, true); ww.steuerung.mod.tempo = 0.35;
      const l = Math.min(1, n2.t / RAIL.laden);
      if (l >= 1 && !n2.voll) { n2.voll = true; ww.effekte.wucht?.({ wackeln: 4 }); ww.bassKit?.('schlag', 1.2); this.zb.elementSammeln(sammeln, 60, 3.2); }
      if (this.e?.taste('Maus0')) return;
      sammeln.weg = true; n2.dauer = 0;
      if (tonG && l < 1) { try { tonG.gain.setTargetAtTime(0, tonG.context.currentTime, 0.06); } catch (e) { /* schon aus */ } }
      this.railSchuss(w, mu, l);
    };
  }
  // Bahn der Railgun: ab der Mündung genau zum Punkt unter dem Fadenkreuz, auch nach oben und unten (Rückmeldung 11.12.: vorher nur
  // waagerecht, traf nicht, wohin man zielte), bis zur ersten Wand oder RAIL.weite. Strahl und Trefferprüfung nutzen dieselbe Bahn.
  // Kein Ziel-Laser mehr im Railgun-Modus (Rückmeldung 11.12.), sichtbar bleibt nur die Aura der Ulti.
  _railBahn() {
    const ww = this.w, mu = ww.held.waffen[ww.waffe?.name]?.obj.getObjectByName('muendung');
    const a = mu ? mu.getWorldPosition(V()) : this.hand(), z = ww.vorAb(ww.zielpunkt(RAIL.weite), a);
    const r = z.punkt.clone().sub(a);
    if (r.lengthSq() < 1e-6) r.copy(z.richtung);
    r.normalize();
    const wand = ww.strahl(a, r, RAIL.weite, true), L = wand ? Math.max(1, wand.t) : RAIL.weite;
    return { a, r, L, b: a.clone().addScaledVector(r, L) };
  }
  // Ziele entlang eines Strahls im Raum (a, Einheitsrichtung r, Länge L): seitlich bis breite neben dem Strahl, der Körper zählt
  // als Säule von den Füßen bis 1,9 m. entlang = Weg auf dem Strahl bis zum Ziel
  // zurueck: so weit hinter a zählt noch (Gegner zwischen Körper und Mündung)
  linieRaum(a, r, L, breite, zurueck = 0.3) {
    const out = [], hl = Math.hypot(r.x, r.z);
    if (hl < 1e-3) return out;
    const hx = r.x / hl, hz = r.z / hl;
    for (const t of this.w.puppen.liste) {
      const rx = t.p.x - a.x, rz = t.p.z - a.z, s = (rx * hx + rz * hz) / hl, quer = Math.abs(rx * hz - rz * hx);
      if (s < -zurueck || s > L + 0.5 || quer > breite + (t.radius ?? 0.3)) continue;
      const y = a.y + r.y * s;
      if (y < t.p.y - 0.3 - breite || y > t.p.y + 1.9 + breite) continue;
      out.push({ t, entlang: s, quer });
    }
    return out.sort((x, y) => x.entlang - y.entlang);
  }
  railSchuss(w, mu, l) {
    const ww = this.w, h = ww.held;
    const { a, r, L, b } = this._railBahn(), eben = V(r.x, 0, r.z);
    if (eben.lengthSq() < 1e-6) eben.set(Math.sin(ww.steuerung.blick), 0, Math.cos(ww.steuerung.blick));
    eben.normalize();
    h.spiele(ww.beineMit(w) ? 'Schuetze_Wucht' : w.schuss, { voll: ww.beineMit(w), ein: 0.02, aus: 0.15, tempo: 1 });
    if (h.zielKorrektur) h.zielKorrektur.fest = true;
    ww.angriff = { art: 'schuss', t: 0, ende: w.schussEnde };
    const zwei = this.gaben.hat('sz_zwei') && !this.railZwei, halb = this.railZwei ? 0.5 : 1;   // Zweite Ladung (Talent): gleich noch ein Strahl
    if (this.gaben.hat('sz_fieber')) this.buff.fieber = 8;
    ww.ladeNeu(w); if (zwei) ww.ladeGesamt[w.name] = ww.laden[w.name] = w.schussEnde;
    const E = RAIL.element[ww.blutArt ? 'blut' : ww.E.art] || {}, S = E.schaden || RAIL.schaden;
    const n = (S[0] + (S[1] - S[0]) * l) * halb;
    const f = ww.steuerung.fuss, reihe = this.linieRaum(a, r, L, RAIL.breite, Math.max(0.3, Math.hypot(a.x - f.x, a.z - f.z)));
    // Strahl mit Nacheffekt (railbild.js): Kern, Glutlagen, Ionenspur, Rauchband, Austritt an jedem Gegner
    this.zb.kitMuendung(a.clone(), r, 1); this.zb.durchschuss(a.clone(), b, 1.6 + l);
    this.zb.railStrahl(a.clone(), b, l, { treffer: reihe.map(({ t }) => (t.rumpf ?? t.p).clone()), breite: RAIL.breite });
    ww.effekte.wucht?.({ wackeln: 10 + 10 * l });
    // railgun-Datei: Anlauf bis zum Knall 0,48 s, der Knall muss mit dem Loslassen kommen (Rückmeldung 11.12.): Anlauf überspringen
    if (!toene.spiele('railgun', { p: a, ab: 0.4 })) { ww.bassKit?.('schlag', 1.6); toene.spiele('schuss_ladung', { p: a }); }
    for (const { t } of reihe) {
      this.hieb(t, n, { art: 'schuss', wucht: 1.6, krit: l >= 1, richtung: eben.clone(), reaktion: 'um', stapel: E.stapel ?? null });
      if (t.tot) continue;
      this.ladeWirkung(t, eben, E);
      if (E.laenger && t.gift) t.gift.seit += E.laenger;
    }
    // Blitz: zappt alle bis umkreis m neben dem Strahl (nicht direkt getroffen), ein Bogen vom Strahl zum Ziel, plus eine Ladung
    if (E.umkreis) for (const { t, entlang, quer } of this.linieRaum(a, r, L, RAIL.breite + E.umkreis)) {
      if (t.tot || quer < RAIL.breite + (t.radius ?? 0.3)) continue;
      const auf = a.clone().addScaledVector(r, entlang);
      ww.effekte.strahl(auf, t.rumpf.clone(), ww.E.kante, 0.12, 0.25, true);
      this.hieb(t, n * E.zap, { art: 'zauber', wucht: 0.5, richtung: eben.clone(), reaktion: 'leicht' });
      if (!t.tot) ww.ladungGeben(t, 1);
    }
    const el = this.we.platz('f');
    if (el) this.we.tun('f', { d: el, a, r, L, ende: b, dir: eben, blick: Math.atan2(eben.x, eben.z), l, ziele: reihe.map(({ t, entlang }) => ({ t, s: entlang })) });
    this.railZwei = zwei;
    if (zwei) this.buff.railgun = Math.max(6, this.buff.railgun);
    else if (this.buff.railgun > 0) { this.buff.railgun = 0; this.buffEnde('railgun'); }
  }
  // Schaden und Wirkung nach Ladung l (0…1); Element-Geschoss, Umwerfen und Wirkung nur voll geladen
  ladeWerte(l) {
    const L = HALTEN_KLASSE.ladeschuss, E = L.element[this.w.blutArt ? 'blut' : this.w.E.art] || {}, voll = l >= 1, k1 = E.koerper ?? L.koerper[1], h1 = E.kopf ?? L.kopf[1];
    return {
      schaden: L.koerper[0] + (k1 - L.koerper[0]) * l, kopf: L.kopf[0] + (h1 - L.kopf[0]) * l,
      um: voll, element: voll, stapel: voll ? E.stapel ?? null : null, wirkung: voll ? (t, r) => this.ladeWirkung(t, r, E) : null,
    };
  }
  ladeWirkung(t, r, E) {
    const ww = this.w;
    if (E.brand) this.brandAuf(t, E.brand);
    if (E.ladung) ww.ladungGeben(t, E.ladung);
    if (E.schub) ww.puppen.schub?.(t, r, E.schub);
    for (let i = 1; i < (E.blut || 0); i++) ww.blutTreffer?.(t, 0);   // blut: Stapel gesamt, einen gibt der Treffer selbst
  }
  // Getroffener brennt dauer s: Flamme am Körper, Brand-Ticks wie im Element-Blatt (Feuer: 2 je 0,5 s)
  brandAuf(t, dauer) {
    const ww = this.w, Z = ww.E.zustand?.art === 'brand' ? ww.E.zustand : { tick: 0.5, schaden: 2 };
    t.verkohlen?.brennen(2.5);
    this.zb.brennen({ folgen: () => t.rumpf }, dauer);
    let zeit = 0, tick = 0;
    ww.laeufe.push(dW => {
      if (t.tot) return false;
      zeit += dW; tick += dW;
      if (tick >= Z.tick) { tick -= Z.tick; ww.treffer(t, Z.schaden, { punkt: t.rumpf.clone(), wucht: 0, art: 'brand', reaktion: 'keine' }); }
      return zeit < dauer;
    });
  }
  // Schurke mit Schwert: gehalten geduckt laden, loslassen = Ausfall (Ansturm mit Stich).
  // Mit aufladen_v2.glb: Schurke_Laden (30 Bilder = 1 s bis voll), dann Schurke_Laden_Voll als Schleife (Bild auf Bild, ohne Überblendung);
  // ohne die Datei wie bisher Schwert_Hieb3_1 Bild 4,5 (tief, Klinge zurück)
  ladenDef(w) {
    if (this.w.klasse !== 'schurke' || w.name !== 'schwert') return null;
    const A = HALTEN_KLASSE.ausfall, los = l => this.ausfall(this.w.waffe, l), gross = l => 1 + 0.25 * l;
    if (this.w.held.hat('Schurke_Laden')) return this._ausfallNeu ??= { clip: 'Schurke_Laden', von: 0, halt: null, ladeTempo: 1, voll: 'Schurke_Laden_Voll', spitze: 0.88, ein: 0.1, laden: A.laden, gross, los };
    return this._ausfallDef ??= { clip: 'Schwert_Hieb3_1', halt: 0.15, spitze: 0.88, ein: 0.1, laden: A.laden, gross, los };
  }
  // Halten mit Talent: schneller laden (der Clip läuft im selben Maß schneller), Rundschlag weiter. Ohne Talent bleibt das Blatt, wie es ist
  ladenMit(def) {
    const [mal0, plus] = this.gaben.hat('kr_schwung') ? [0.67, 1] : this.gaben.hat('sc_gleiten') ? [0.6, 0] : [1, 0], mal = mal0 * (this.we.platz('halten')?.laden ?? 1);
    if (!def || mal === 1) return def;
    return { ...def, laden: (def.laden ?? this.w.LADEN_NAH) * mal, ladeTempo: (def.ladeTempo ?? 1) / mal, ...(plus && def.flaeche ? { flaeche: l => def.flaeche(l) + plus } : {}) };
  }
  // Mit Schurke_Ausfall: Stich aus der Ladehaltung; der Ansturm läuft von Bild 8 bis zum Stich (Bild 16), so trifft er, wenn die
  // Klinge vorn ist. Rückmeldung 11.12. (Loslassen muss sofort wirken): ab Bild 4 und schneller, der Ansturm beginnt nach 0,07 s
  ausfall(w, l) {
    const A = HALTEN_KLASSE.ausfall, n = { id: 'ausfall', t: 0, dauer: 0.3 }, T = 1.8, VON = 4, el = this.we.platz('halten');
    const anim = this.w.held.hat('Schurke_Ausfall') ? { name: 'Schurke_Ausfall', tempo: T, von: VON / 30, ein: 0.06 } : null;
    this.nun = n;
    this.dashTreffer(n, { ...(el ? { el: 'halten', elD: el } : null), weite: A.weite(l) + (this.gaben.hat('sc_gleiten') ? 1.5 : 0) + (el?.weiter ?? 0), dauer: A.dauer, schaden: Math.round(A.schaden(l) * this.we.grund.schaden * (el?.faktor ?? 1)), wucht: A.wucht, blutung: l >= 1 && this.gaben.hat('sc_aufschlitzen') ? 4 : 0, blutDauer: 5 }, { vor: anim ? (8 - VON) / 30 / T : 0.07, krit: l >= 1, warn: false, stich: true, datei: 'ausfall', anim,
      breite: 1.3, nachstich: { weite: A.nachstich(l), anteil: 0.6 } });
  }
  // Berserker mit Hammer: der gehaltene Hieb läuft über das Aufladen der Waffe (waffen.js ausholen/aufladen: Hammer hoch über dem Kopf,
  // Glut und Größe nach Ladung). Loslassen: Hammer von oben, eine Linie aus dem Element bricht nach vorn (taumeln, nicht umwerfen).
  wuchtArt(w) { return this.w.klasse === 'berserker' && w.name === 'hammer'; }
  wuchtWeite(l) {
    const d = HALTEN_KLASSE.wucht, p = this.fuss(), dir = this.vorne();
    return Math.max(1, Math.min(d.weite(l), this.w.weltWeg(p.clone().setY(p.y + 1), dir, d.weite(l), 0.4)));
  }
  // Beim Loslassen (bis: s bis zum Kontakt): kein roter Kasten mehr (Rückmeldung 09.12.), die Welle aus dem Aufschlag zeigt den Weg
  wuchtLos(l, bis) {}
  // Am Kontakt: Aufschlag vor der Figur, Linie aus dem Element, Treffer wenn die Front das Ziel erreicht
  wuchtSchlag(w, l) {
    const d = HALTEN_KLASSE.wucht, dir = this.vorne(), p = this.fuss(), blick = Math.atan2(dir.x, dir.z), L = this.wuchtWeite(l);
    const m = this.aufBoden(p.clone().addScaledVector(dir, 0.6));
    this.zb.bodenSchlag(m, { st: 1.1 + 0.3 * l, r: 1.4 + 0.4 * l, licht: 0 });
    const wTon = toene.spiele('wuchtschlag', { p: m });
    if (!wTon) this.tonBass('druck', {}, m);
    this.w.effekte.wucht?.({ wackeln: 6 + 5 * l });
    this.zb.elementWelle(m, blick, 0.16, L, 1.1 + 0.3 * l, { tempo: 15 });
    let erster = true;
    this.welleTreffer(m, blick, 0.16, L, 15, (t, r) => {
      if (erster) { erster = false; if (!wTon) this.w.tonTreffer(w, t, l >= 1, 1.0 + 0.3 * l); }
      this.hieb(t, d.schaden(l), { wucht: d.wucht(l), richtung: r, reaktion: 'schwer', krit: l >= 1 });
    }, { schmal: 0.8 });
  }
  // Nach jedem Kontakt eines Hiebs: der Anführer gibt nach dem dritten einen Befehl
  // n: wie viele der Hieb getroffen hat
  nachKontakt(w, an, n = 0) {
    if (an.folge === 2 && n > 0) {
      if (this.gaben.hat('kr_atem')) this.heilen(4 * Math.min(3, n));
      if (this.gaben.hat('sc_rausch')) this.buff.rausch = 3;
    }
    // nach dem dritten Hieb und nach dem Rundschlag (gehalten, folge null)
    if (this.w.klasse !== 'anfuehrer' || (an.folge != null && an.folge !== 2)) return;
    this.zb.befehl(this.heldF(), 0.8);
    this.buff.befehl = HALTEN_KLASSE.befehl.dauer;
  }
  linksAbkling() { return LINKS[this.linksArt()]?.tippen.abkling ?? 0.4; }
  linksTippen() {
    const art = this.linksArt(), L = LINKS[art].tippen, w = this.w;
    const n = { id: 'links', t: 0, dauer: art === 'hexer' ? 0.42 : 0.32, blick: this.blick(), tempo: 0.75 };
    this.nun = n;
    this.clip('zauber', { tempo: 1.35 });
    const fk = this.fadenkreuz(30), t = fk.ziel && this.sicht(this.hand(), fk.ziel) ? fk.ziel : null, b = t ? t.rumpf.clone() : fk.punkt.clone();
    let i = 0;
    const anzahl = art === 'hexer' ? L.n : 1;
    n.schritt = n2 => {
      n2.blick = this.blick();
      while (i < anzahl && n2.t >= 0.08 + i * 0.07) {
        i++;
        const ziel = t && !t.tot ? t.rumpf.clone().add(V((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.3, 0)) : b.clone();
        const flug = art === 'hexer' ? this.zb.elementGeschoss(this.hand(), ziel, 44, 0.45, { nadel: true }) : this.zb.elementGeschoss(this.hand(), ziel, 34, 0.7);
        if (!t) continue;
        w.spaeter(flug, () => {
          if (t.tot) return;
          this.hieb(t, L.schaden, { art: 'zauber', wucht: art === 'hexer' ? 0.2 : 0.3, reaktion: 'leicht', stopp: art !== 'hexer' });
          this.heilen(L.heil, false);
          this.zb.lebenFluss(t.rumpf.clone(), this.brustF(), art === 'hexer' ? BLUT : undefined, art === 'hexer' ? 2 : 5);
        });
      }
    };
  }
  linksHalten() {
    const art = this.linksArt(), L = LINKS[art].halten, w = this.w, h = w.held;
    const n = { id: 'linksHalten', t: 0, dauer: 9, blick: this.blick(), tempo: 0.35 };
    this.nun = n;
    if (h.hat('Zauber_Feuerball_Start')) { h.spiele('Zauber_Feuerball_Start', { voll: true, ein: 0.08, aus: 0.15 }); h.halte('Zauber_Feuerball_Halten', { schleife: true, voll: true, ein: 0.12 }); }
    const haelt = () => !!this.e?.taste('Maus0');
    const ende = () => { if (!n.aus) { n.aus = true; n.dauer = n.t + 0.25; h.halte(w.waffe.haltung.name, w.waffe.haltung); } };
    if (art === 'heiler') {
      // Heilstrahl: folgt dem Fadenkreuz, trifft alle auf der Linie im Takt, jeder Treffer heilt (Altgold fließt zurück)
      const endP = V(), getroffen = new Map(), strahlB = { folgen: () => endP.clone() };
      const zielEnde = () => { const a = this.hand(), fk = this.fadenkreuz(L.weite), r = fk.punkt.clone().sub(a).normalize(), wand = w.strahl(a, r, L.weite, true); return a.clone().addScaledVector(r, wand ? wand.t : L.weite); };
      endP.copy(zielEnde());
      this.zb.elementStrahl(this.handF(), strahlB, L.dauer, 0.75, { held: true });
      n.schritt = n2 => {
        n2.blick = this.blick();
        if (n2.aus) return;
        if (!haelt() || n2.t >= L.dauer) { strahlB.weg = true; return ende(); }
        endP.copy(zielEnde());
        const a = this.hand(), r = endP.clone().sub(a), lang = r.length(); r.normalize();
        for (const t of w.puppen.liste) {
          if (t.tot) continue;
          const q = t.rumpf.clone().sub(a), s2 = q.dot(r);
          if (s2 > 0 && s2 < lang + 0.4 && q.clone().addScaledVector(r, -s2).length() < 0.6 + (t.radius ?? 0.3) * 0.5 && (w.weltZeit - (getroffen.get(t) ?? -9)) > L.takt) {
            getroffen.set(t, w.weltZeit);
            this.hieb(t, L.schaden, { art: 'zauber', wucht: 0.2, richtung: V(r.x, 0, r.z).normalize(), reaktion: 'leicht', stopp: false });
            this.heilen(L.heil, false);
            this.zb.lebenFluss(t.rumpf.clone(), this.brustF(), undefined, 3);
          }
        }
      };
    } else {
      // Fluchkugel: wächst vor der Hand, das Laden kostet Blut; loslassen (oder voll + 0,4 s) wirft sie, am Ziel Prall,
      // Kreis mit Vorwarnung, Schaden nach Ladung, alle darin verflucht und halb so schnell
      const kugel = { weg: false, folgen: () => this.hand().addScaledVector(this.vorne(), 0.35) };
      this.zb.elementSammeln(kugel, L.laden + 0.5, 1.0, { farbe: BLUT });
      let kost = L.takt;
      n.schritt = n2 => {
        n2.blick = this.blick();
        if (n2.los) return;
        const l = Math.min(1, n2.t / L.laden);
        while (kost <= Math.min(n2.t, L.laden)) { this.kosten(L.kosten); kost += L.takt; }
        if (haelt() && n2.t < L.laden + 0.4) return;
        n2.los = true; kugel.weg = true; ende();
        this.clip('zauber', { tempo: 1.3 });
        const a = this.hand(), fk = this.fadenkreuz(30), b = fk.ziel && this.sicht(a, fk.ziel) ? fk.ziel.rumpf.clone() : fk.punkt.clone();
        const flug = this.zb.elementGeschoss(a, b, 26, 0.8 + 0.6 * l);
        w.bassKit('schwung', 0.5 + 0.6 * l);
        const m = this.aufBoden(b);
        this.zb.warnung('kreis', { m, r: L.r, vor: Math.min(0.2, flug), wirkt: 0.5 });
        w.spaeter(flug, () => {
          this.zb.elementPrall(b, b.clone().sub(a).normalize(), 1 + l);
          w.bassKit('schlag', 0.9 + 0.5 * l);
          for (const t of this.ziele(m, L.r)) {
            this.hieb(t, Math.round(L.schaden[0] + (L.schaden[1] - L.schaden[0]) * l), { art: 'zauber', wucht: 0.5 + 0.4 * l, richtung: V(t.p.x - m.x, 0, t.p.z - m.z).normalize() });
            this.marke(t, 'fluch', L.fluch); w.puppen.langsam?.(t, L.fluch, 0.5);
            this.zb.fluchMal(this.zielF(t), L.fluch);
          }
        });
      };
    }
  }

  // ---------- Ulti der Klassen ----------
  ultiTitel() { const W = ULTI_WIRKUNG[this.K?.ulti], F = ULTI_FORM[this.w.waffe.name]; return W ? W.titel + ' · ' + (F?.titel || '') : ''; }
  ultiStart() {
    const w = this.w, h = w.held, F0 = ULTI_FORM[w.waffe.name], eigen = ULTI_CLIP[w.klasse];
    const F = F0 && eigen && w.waffe.name === eigen.waffe && h.hat(eigen.clip) ? { ...F0, clip: eigen.clip, treff: eigen.treff } : F0;
    const fk = this.fadenkreuz(32), dir = this.vorne();
    const blick = Math.atan2(dir.x, dir.z);
    // Nachladen sauber abbrechen (Rückmeldung 10.12.: F im Nachladen ließ den Schützen in der Ladepose hängen)
    if (w.angriff?.art === 'laden' || w.angriff?.aus) { w.angriff = null; h.einmalStop(); h.umhaengen(w.waffe.name); }
    let clipT = 0;
    if (F && h.hat(F.clip)) {
      if (F.treff) { const tempo = F.treff / U.los; h.spiele(F.clip, { voll: true, ein: 0.08, aus: 0.3, tempo }); clipT = tempo; }
      else h.halte(F.clip, { schleife: true, voll: true, ein: 0.1 });
    }
    this.ultiNun = { t: 0, blick, dir, mitte: fk.punkt, ziel: fk.ziel, sperrt: true, los: false, F, clipT };
    w.ulti = 0;
    const fz = w.zeit.anmelden(U.frost, U.los);
    w.beiUlti?.({ frost: U.frost, los: U.los, id: fz.id, von: fz.von });
    w.held.zielKorrektur && (w.held.zielKorrektur.an = false);
    // Kamera: von vorn seitlich um den Helden, kurz vor der Entladung hinter ihn
    // Er bleibt dabei die ganze Zeit im Bild; der Schnitt nach hinten kommt erst, wenn der Schlag sitzt
    const A = [-1.6, 1.1, 2.6], B = [1.6, 1.3, 2.4], S = [2.9, 1.7, 0.2], C = [1.5, 2.2, -2.7], D = [-0.6, 2.3, -4.2];
    w.kam.kinoStart([[0, A, [0, 1.4, 0]], [U.los * 0.42, B, [0, 1.5, 0]], [U.los * 0.75, S, [0, 1.45, 0.8]], [U.los + 0.04, C, [0, 1.2, 5]], [U.los + 0.12, C, [0, 1.2, 5], 'halten'], [U.los + 0.14, D, [0, 1, 10], 'halten'], [U.los + 1.1, D, [0, 1, 10]]],
      () => ({ p: w.steuerung.fuss, blick }));
    // Krieger, Berserker, Schurke: Rauchbänder wirbeln im Einfrieren um ihn, Glut wird angesaugt (klingenbild.js); andere Klassen noch der Ring
    // Ton im Einfrieren: der gebaute Aufladen-Ton (gewünscht), bei allen Klassen und Elementen
    if (AUFLADEN.has(w.klasse)) this.zb.ultiAufladen({ folgen: () => this.fuss() }, U.los);
    else { w.effekte.ring(this.fuss(), this.farbe, 1.6, U.los); this.zb.ton('aufladen', { dauer: U.los }, this.fuss()); }
  }
  ultiBild(dt, e) {
    const u = this.ultiNun, w = this.w;
    u.t += dt;
    w.gefroren = (u.t >= U.frost && u.t < U.los) || w.fremdSteht;
    w.frost = Math.max(u.t < U.los ? glatt((u.t - U.frost) / 0.16) : 1 - glatt((u.t - U.los) / 0.12), w.fremdFrost);
    if (u.sperrt) { w.steuerung.mod.tempo = 0; w.steuerung.mod.blick = u.blick; }
    if (!AUFLADEN.has(w.klasse) && u.t < U.los && u.t > 0.2 && Math.random() < 0.3) w.effekte.funken(this.brust(), this.farbe, 2, 2, 0.4);
    // Ton der Entladung im Feuer (Krieger-Paket, Bass in der Datei)
    const feuer = w.E.art === 'feuer';
    if (!u.los && u.t >= U.los) {
      u.los = true;
      // Entladung aus Datei: Krieger im Feuer, Berserker mit Hammer (erdstoss), Schurke (schattentanz)
      if (w.klasse === 'krieger' && feuer) toene.spiele('ulti_entladung');
      else if (w.klasse === 'berserker' && w.waffe.name === 'hammer') u.erdTon = toene.spiele('erdstoss');
      else if (w.klasse === 'schurke') toene.spiele('schattentanz');
      w.effekte.wucht?.({ wackeln: 20 }); w.stopp = 0; w.beiEinschlag?.(2);
      this.form(u); this.wirkung(u);
    }
    if (u.los && u.t >= U.los + 0.3) { u.sperrt = false; if (w.kam.kino) w.kam.kino.frei = true; }
    if (u.t >= U.los + 0.6) { this.ultiNun = null; if (!w.ultiNun) { w.gefroren = w.fremdSteht; w.frost = w.fremdFrost; } }
  }
  // Form je Waffe
  form(u) {
    const w = this.w, p = this.fuss(), dir = u.dir, name = w.waffe.name;
    if (name === 'schwert') {
      // Klingenwelle: stehender Bogen aus Rauch fliegt WELLE.weite m nach vorn (klingenbild.js), Treffer, wenn er ankommt
      // Ton aus Datei (Abschuss, Aufprall nach der Flugzeit, Bass in der Datei), sonst der gebaute Ton welle
      const welleTon = toene.spiele('klingenwelle', { p });
      if (welleTon) toene.spiele('klingenwelle_aufprall', { nach: WELLE.weite / WELLE.tempo });
      const welle = (schaden, ton) => {
        w.zauberbild.klingenwelle(this.aufBoden(p), { richtung: u.blick, weite: WELLE.weite, tempo: WELLE.tempo, ton });
        for (const { t, entlang } of this.linie(p, dir, WELLE.weite, 1.6)) w.spaeter(entlang / WELLE.tempo, () => this.hieb(t, schaden, { wucht: 1.3, krit: true, richtung: dir.clone() }));
      };
      welle(60, !welleTon);
      const el = w.klasse === 'krieger' && this.we.platz('f');
      if (el) this.we.tun('f', { d: el, m: this.aufBoden(p), dir, blick: u.blick, weite: WELLE.weite, tempo: WELLE.tempo, ziele: this.linie(p, dir, WELLE.weite, 1.6) });
      if (this.gaben.hat('kr_zweite')) w.spaeter(0.6, () => { if (welleTon) toene.spiele('klingenwelle', { p, pegel: 0.7 }); welle(30, !welleTon); });
    } else if (name === 'hammer') {
      // Aufschlag und stehender Rauchring, der mit 20 m/s bis 7 m läuft (klingenbild.js); Ton aus Datei (erdstoss), sonst gebaut
      w.zauberbild.hammerStoss(this.aufBoden(p), { radius: 7, tempo: 20, st: 2, ton: !u.erdTon });
      for (const t of this.ziele(p, 7)) {
        const ab = Math.hypot(t.p.x - p.x, t.p.z - p.z);
        w.spaeter(ab / 20, () => { this.hieb(t, 70 * (1 - 0.5 * ab / 7), { wucht: 1.4, krit: ab < 3, richtung: V(t.p.x - p.x, 0, t.p.z - p.z).normalize() }); w.puppen.betaeuben(t, 1.2, 0.5); });
      }
    } else if (name === 'pistole') {
      const vorn = this.w.puppen.imBogen(p, u.blick, 25, 0.9).map(x => x.puppe);
      for (let i = 0; i < 6; i++) w.spaeter(i * 0.12, () => {
        const a = this.hand(), t = vorn.filter(x => !x.tot)[i % Math.max(1, vorn.filter(x => !x.tot).length)];
        const b = t ? t.rumpf.clone() : a.clone().addScaledVector(dir, 20);
        w.effekte.strahl(a, b, this.farbe, 0.12, 0.15, false); w.effekte.blitz(a, '#ffe2b0', 0.9, 0.08);
        if (t) this.hieb(t, 20, { art: 'schuss', wucht: 0.5, richtung: dir.clone() });
        if (w.held.hat('Pistole_Schuss')) w.held.spiele('Pistole_Schuss', { voll: false, ein: 0.02, aus: 0.1, tempo: 2 });
      });
    } else if (name === 'muskete' && this.K?.ulti === 'railgun') {
      // Railgun: F schaltet nur den Modus an (wirkung), geschossen wird mit der linken Maus
      w.effekte.funken(this.hand(), this.farbe, 12, 3, 0.4);
    } else if (name === 'muskete') {
      const a = this.hand(), fk = this.fadenkreuz(45), r = fk.punkt.clone().sub(a).normalize(), b = a.clone().addScaledVector(r, 45);
      w.effekte.strahl(a, b, this.farbe, 0.6, 0.45, false); w.effekte.strahl(a, b, '#ffffff', 0.15, 0.3, false);
      w.effekte.blitz(a, '#ffe2b0', 2.4, 0.15); w.effekte.funken(a, this.farbe, 20, 8, 0.4);
      if (w.held.hat('Muskete_Schuss')) w.held.spiele('Muskete_Schuss', { voll: true, ein: 0.02, aus: 0.2, tempo: 1.2 });
      const eben = V(r.x, 0, r.z).normalize();
      for (const { t } of this.linie(p, eben, 45, 0.9)) this.hieb(t, 110, { art: 'schuss', wucht: 1.4, krit: true, richtung: eben.clone() });
    } else {
      // Buch: Siegel am Fadenkreuz; ist ein Gegner eingerastet, unter ihm
      const m0 = u.ziel && !u.ziel.tot ? u.ziel.p : u.mitte;
      const m = w.boden(m0.clone().setY(m0.y + 2), 8) || m0;
      w.zauberbild.bodenStoss(m, { radius: 6 }); w.effekte.ring(m, this.farbe, 6, 0.7); w.effekte.ring(m, '#ffffff', 3, 0.5);
      w.effekte.strahl(m, m.clone().setY(m.y + 8), this.farbe, 1.2, 0.5, false);
      for (const t of this.ziele(m, 6)) this.hieb(t, 55, { art: 'zauber', wucht: 1.1, richtung: V(t.p.x - m.x, 0, t.p.z - m.z).normalize() });
    }
  }
  // Wirkung je Klasse
  wirkung(u) {
    const w = this.w, art = this.K?.ulti;
    if (art === 'unbeugsam') { const fels = this.gaben.hat('kr_fels'), s = fels ? 9 : 6; this.buff.unbeugsam = s; this.heilen(fels ? 45 : 25); this.zb.unbeugsam({ folgen: () => this.fuss() }, s); }
    else if (art === 'wutausbruch') { this.buff.raserei = 8; this.rasereiHeil = 0.2; this.heilen(20); if (!u?.erdTon) toene.spiele('raserei', { p: this.brust() }); this.zb.raserei({ folgen: () => this.fuss() }, 8, { st: 1.3, stoss: false, ton: false }); }
    else if (art === 'schattentanz') { this.buff.schatten = 6; this.zb.schattentanz({ folgen: () => this.fuss() }, 6); this.we.tanzAn(this.we.platz('f')); }
    else if (art === 'railgun') {   // Rückmeldung 09.12.: Modus mit kleiner Aura, der nächste Schuss ist die Railgun (klassen.js railgun)
      this.buff.railgun = RAIL.modus; this.railZwei = false; w.laden.muskete = 0;
      if (w.angriff?.art === 'laden') { w.angriff = null; w.held.einmalStop(); w.held.umhaengen(w.waffe.name); }
      this.railAura = { folgen: () => this.brust(), weg: false }; this.zb.elementAura(this.railAura, RAIL.modus, 0.7, { n: 2 });
    }
    else if (art === 'wiedergeburt') { this.heilen(999); this.buff.segen = 8; w.effekte.ring(this.fuss(), GOLD, 4, 0.8); w.effekte.funken(this.brust(), GOLD, 30, 4, 1); }
    else if (art === 'pakt') { this.buff.pakt = 8; this.cd.q = this.cd.e = this.cd.r = 0; }
    else if (art === 'banner') {
      const p = this.fuss();
      const kreis = w.effekte.bodenKreis(GOLD, 7, 0.08, 0.1); kreis.position.copy(p).y += 0.05;
      w.effekte.strahl(p, p.clone().setY(p.y + 3.2), this.farbe, 0.3, 10, false);
      const t0 = w.weltZeit;
      this.zonen.push({ art: 'banner', p: p.clone(), r: 7, rest: 10, obj: kreis, takt: 0, stoesse: 0, alter: () => w.weltZeit - t0 });
    }
  }
  // ---------- Talente des Magiers (Q, E und linke Maus laufen in waffen.js) ----------
  // Abklingzeit nach Q oder E: s = Wert aus dem Element-Blatt
  zauberAb(k, s) {
    const G = this.gaben, jetzt = this.w.weltZeit; s *= G.abkling('element_' + k);
    if (k === 'e') {
      if (G.hat('ma_vorrat')) this.bis.vorrat = jetzt + 10;
      if (G.hat('ma_huelle')) { this.buff.schutzwort = 5; this.huelle = Math.max(this.huelle, 25); this.zb.huelle(this.heldF(), 5); }
      return s;
    }
    this.bis.kette = jetzt + 3;
    if (!G.hat('ma_doppel')) return s;
    if (this.bis.doppel > jetzt) { this.bis.doppel = 0; return s * 1.4; }   // der zweite in der Reihe
    this.bis.doppel = jetzt + s; return 0.4;
  }
  // s bis die große Kugel voll ist (voll = Wert ohne Talent)
  kugelLaden(voll) {
    if (this.bis.vorrat > this.w.weltZeit) { this.bis.vorrat = 0; return 0.2; }
    return voll * (this.gaben.hat('ma_schnell') ? 0.67 : 1);
  }
  // Wurf der linken Maus: kurz oder lang mit Ladung l
  zauberWurf(art, l = 0) {
    const jetzt = this.w.weltZeit;
    if (art === 'kurz') this.bis.kurz = jetzt + 1.2;
    else if (l >= 1 && this.gaben.hat('ma_bann')) { this.bann = new Set(); this.bis.bann = jetzt + 4; }
  }
  // Ulti des Magiers verbraucht (Element-Ulti und Blutmond): was danach bleibt, sobald die Welt wieder läuft
  nachUlti() {
    const w = this.w, voll = w.ulti >= 1;
    if (this._ultiVoll && !voll && w.ulti < 0.5) this.bis.ulti = w.weltZeit + 0.3;
    this._ultiVoll = voll;
    if (!this.bis.ulti || w.weltZeit < this.bis.ulti || w.ultiNun) return;
    this.bis.ulti = 0;
    if (this.gaben.hat('ma_rest')) { w.cd.q = w.cd.e = this.cd.q = this.cd.e = this.cd.r = 0; w.ulti = Math.min(1, w.ulti + 0.25); }
    if (this.gaben.hat('ma_unantastbar')) { this.buff.bann = 6; this.heilen(25); this.zb.huelle(this.heldF(), 6); }
  }
  // Nachladen (Muskete): Tempo-Faktor aus Talenten, 1 = Grundwert
  get ladeMal() { return (this.gaben.hat('sz_finger') ? 1.25 : 1) * (this.buff.fieber > 0 ? 2 : 1) * this.we.grund.laden; }
  bannerStoss(z) {
    const w = this.w;
    w.zauberbild.bodenStoss(z.p, { radius: 6 }); w.effekte.ring(z.p, this.farbe, 6, 0.5);
    for (const t of this.ziele(z.p, 6)) this.hieb(t, 25, { wucht: 0.9, richtung: V(t.p.x - z.p.x, 0, t.p.z - z.p.z).normalize() });
  }

  // Klasse gewechselt oder Held zurückgesetzt: alles Laufende weg
  zuruecksetzen() {
    for (const z of this.zonen) if (z.obj) this.w.effekte.entfernen(z.obj);
    this.sichtbarAb = 0; this.w.held.huelle.visible = true;
    this.zonen = []; this.dots = []; this.marken.clear(); this.buff = {}; this.huelle = 0; this.naechster = null; this.nun = null; this.ultiNun = null; this.bis = {}; this.bann = null; this.railZwei = false;
    this.cd = { q: 0, e: 0, r: 0 }; this.verbLauf = null; this.konterD = null; this.we.leeren();
    document.body.classList.remove('verborgen');
  }

  // Der Weg des Helden im HUD: noch nicht gelernte Tasten tragen zu = Stufe, beim Magier getauschte Zauber stehen statt denen des Elements
  imWeg(liste) {
    return liste?.map(f => {
      const zu = this.zuAb(f.k), d = this.magier && 'qe'.includes(f.k) ? this.def(f.k) : null;
      if (d) f = { k: f.k, taste: f.taste, titel: d.titel, rest: this.cd[f.k], max: Math.max(d.abkling, this.cd[f.k]), zeichen: d.zeichen, text: d.text };
      return zu ? { ...f, zu } : f;
    });
  }

  // Für das HUD: Q, E, R und F
  stand() {
    const w = this.w, K = this.K; if (!K) return null;
    const out = [];
    for (const k of ['q', 'e', 'r']) {
      const d = this.def(k); if (!d) continue;
      const hagel = d.id === 'strahl' && w.E.zauber?.r?.form === 'steinhagel';   // Magier R bei Grabeserde
      out.push({ k, taste: k.toUpperCase(), titel: hagel ? 'Steinhagel' : d.titel, rest: this.buff.pakt > 0 ? 0 : this.cd[k], max: Math.max(d.abkling, this.cd[k]), zeichen: hagel ? 'steinhagel' : d.zeichen, text: hagel ? '' : d.text });
    }
    const F = ULTI_FORM[w.waffe.name];
    out.push({ k: 'f', taste: 'F', titel: this.we.platz('f')?.titel || this.ultiTitel(), ladung: w.ulti, zeichen: F?.zeichen || 'siegel', ulti: true, farbe: w.E.kante, text: this.we.platz('f')?.text || ULTI_WIRKUNG[K.ulti]?.text || '' });
    return out;
  }
}
Object.assign(Faehigkeiten.prototype, ABLAUF);
