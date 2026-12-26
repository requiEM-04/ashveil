// Der Kaltfjord, Insel 22: der Ankerplatz. Ein Hafen, den die Angreifer zerstört haben, seitdem liegt hier alles im Eis, was sie überfallen.
// ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: der Ankerplatz hinter der Sperre, 1548 zerstört. Eskil, die Abgaben an den Hof, das
// Kerbholz und der Ankerträger sind erfunden (namen.js).
import { NAMEN } from '../namen.js?v=n0.131';
const { eskil: ES } = NAMEN;
const zwei = L => L.merke('w23_bericht');

// Im Bootshaus: An der Wand hängt für jeden, der zahlt, ein Kerbholz
export const kerbholz = {
  name: 'Du', allein: true,
  anfang: ['erst'],
  knoten: {
    erst: { z: [['', 'Eine Wand voller Kerbhölzer. Über jedem ein eingebranntes Zeichen.', 'du'], ['', 'Namen stehen keine da.', 'du']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Die Kerben zählen', zu: 'zaehlen', einmal: true },
        { t: 'Die Zeichen ansehen', zu: 'zeichen', einmal: true },
        { t: 'Das mit dem Haken mitnehmen', wenn: L => L.gesagt('kerbholz.zeichen'), zu: 'mit' },
        { t: 'Alles hängen lassen', zu: null },
      ],
    },
    zaehlen: { z: [['', 'Je Monat eine Kerbe. Je Kerbe ein Fass, die stehen gleich daneben.', 'du'], ['', 'Eine Reihe hört nach zwei Kerben auf. Das Holz darunter ist verkohlt.', 'du']], zu: 'nabe' },
    zeichen: { tu: { geben: { xp: 40 } }, z: [['', 'Ein Haken mit zwei Strichen. Den kenne ich.', 'du'], ['', 'Er ist in Eskils Ruder gebrannt.', 'du']], zu: 'nabe' },
    mit: { tu: { merke: 'w22_kerbholz' }, z: [['', 'Das hier nehme ich mit. Er wird es mir erklären wollen.', 'du']] },
  },
};

// ---------- Am Hafenfeuer: Eskil gibt es zu ----------
const folge = (merke, chronik, geben, ruf = {}) => ({ merke: ['w22_bericht', merke], stufe: { anker: 'frei', linie: 'gehoert' }, ruf, geben, chronik });
export const hafen = {
  name: ES.name, rolle: 'Lotse. Er sieht überall hin, nur nicht auf Eure Hände',
  anfang: [[L => !L.merke('w22_kerbholz') && L.gesagt('hafen.ohne'), 'ohne_wieder'], [L => !L.merke('w22_kerbholz'), 'ohne'], [L => L.gesagt('hafen.wahr'), 'nochmal'], 'erst'],
  knoten: {
    ohne: { tu: {}, z: [['nicken', 'Das Hafenfeuer. Das habe ich zuletzt als Junge gesehen.'], ['weg', 'Ihr wart nicht im Bootshaus, oder? Gut. Da ist auch gar nichts.']] },
    ohne_wieder: { z: [['weg', 'Das Bootshaus? Leer. Vollkommen leer. Geht da bloß nicht hin.']] },
    erst: { z: [['nicken', 'Das Hafenfeuer. Das habe ich zuletzt als Junge gesehen.'], ['senken', 'Und Ihr habt da ein Stück Holz.']], zu: 'raten' },
    nochmal: { z: [['ruhig', 'Ihr habt es noch. Ich hatte gehofft, es fällt Euch ins Wasser.']], zu: 'nabe' },
    raten: {
      a: [
        { t: 'Euer Zeichen. Eure Kerben.', zu: 'wahr' },
        { t: 'Sagt Ihr es mir, oder soll ich raten?', zu: 'ratet', einmal: true },
        { t: 'Schönes Holz. Birke?', zu: 'birke', einmal: true },
      ],
    },
    ratet: { z: [['weg', 'Ratet. Dann muss ich es wenigstens nicht sagen.']], zu: 'raten' },
    birke: { z: [['nein', 'Erle. Und ablenken ist sonst meine Aufgabe.']], zu: 'raten' },
    wahr: { tu: {}, z: [['senken', 'Ein Fass im Monat.'], ['ruhig', 'Mehl, Tran, was gerade da ist. Dafür kommen meine Leute nachts heim.'], ['reden', 'Sieben Leute, zwei Boote. Alle noch da. Rechnet selbst.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Wohin gehen die Fässer?', zu: 'wohin', einmal: true },
        { t: 'Und wer nicht zahlt?', zu: 'sonst', einmal: true },
        { t: 'Weiß Torunn davon?', zu: 'torunn_weiss', einmal: true },
        { t: 'Reden wir über Euer Holz.', zu: 'wahl' },
      ],
    },
    wohin: { z: [['zeigen', 'Zum Hof. Daraus kochen sie dort die Suppe, von der alle reden.'], ['weg', 'Ich habe die Leute also selbst dorthin gelockt. Mit Mehl. Daran denke ich nicht gern.']], zu: 'nabe' },
    sonst: { z: [['senken', 'Den ruft nachts jemand, den er kennt. Er geht hinaus.'], ['ruhig', 'Am Morgen liegt sein Boot da. Ordentlich vertäut.']], zu: 'nabe' },
    torunn_weiss: { z: [['ruhig', 'Sie fragt mich nie, warum gerade mein Boot durchkommt.'], ['senken', 'Es wäre leichter, wenn sie fragen würde.']], zu: 'nabe' },
    wahl: {
      z: [['offen', 'Sagt schon. Was macht Ihr damit?']],
      a: [
        { t: 'Nehmt es. Es gehört Euch.', zu: 'zurueck' },
        { t: 'Torunn soll es sehen.', zu: 'torunn' },
        { t: 'Ins Feuer damit.', zu: 'feuer' },
        { t: 'Ich behalte es. Für alle Fälle.', zu: 'behalten' },
      ],
    },
    zurueck: { tu: folge('w22_eskil', 'Eskil hat dem Hof jeden Monat ein Fass gegeben. Du hast ihm sein Kerbholz zurückgegeben.', { xp: 480, taler: 100 }, { stadt: 1 }), z: [['ruhig', 'Einfach so.'], ['senken', 'Ich hätte das an Eurer Stelle nicht getan.'], ['nicken', 'Das war das letzte Fass. Meine Leute erfahren es heute noch. Von mir.']], zu: 'schluss' },
    torunn: { tu: folge('w22_torunn', 'Eskil hat dem Hof jeden Monat ein Fass gegeben. Sein Kerbholz bekommt Torunn.', { xp: 460, taler: 120 }, { stadt: 1 }), z: [['nicken', 'Das habe ich verdient.'], ['weg', 'Sagt ihr, es waren nie Leute. Nur Fässer. Bitte sagt es ihr genau so.']], zu: 'schluss' },
    feuer: { tu: folge('w22_verbrannt', 'Eskil hat dem Hof jeden Monat ein Fass gegeben. Sein Kerbholz ist im Hafenfeuer verbrannt.', { xp: 500, taler: 90 }), z: [['zeigen', 'Erle brennt gut. Das wusste ich gar nicht.'], ['ruhig', 'Im Bootshaus hängen noch mehr. Die hole ich heute Nacht.'], ['nicken', 'Dann weiß keiner mehr, wer hier etwas schuldet. Nicht einmal der da drinnen.']], zu: 'schluss' },
    behalten: { tu: folge('w22_behalten', 'Eskil hat dem Hof jeden Monat ein Fass gegeben. Sein Kerbholz hast jetzt du.', { xp: 460, taler: 160 }, { nacht: 1 }), z: [['ruhig', 'Ein Pfand also.'], ['weg', 'Von Euch hätte ich mehr erwartet. Oder weniger. Ich bin nicht sicher.'], ['anbieten', 'Hier. Das ist, was ich dabeihabe. So macht man das doch.']], zu: 'schluss' },
    schluss: {
      z: [['zeigen', 'Hinter dem Kai geht es hinauf zum Rabenstieg. Dort oben stand das zweite Feuer.'], ['reden', L => zwei(L) ? 'Das brennt ja schon. Dann liegen beide in einer Linie, und zwischen ihnen die Rinne zum Küstenhof.' : 'Brennen beide, liegen sie in einer Linie. So hat man hier früher den Weg zum Küstenhof gefunden.'], ['anbieten', 'Die Kisten da drüben sind übrigens meine. Schon länger. Falls Ihr etwas braucht.']],
    },
  },
};

// Danach führt er seine Waren am Hafenfeuer (sachen.js, markt: 'fjord')
export const waren = {
  name: ES.name, rolle: 'Lotse und Händler',
  anfang: [[L => L.gesagt('waren.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: {}, z: [['anbieten', L => L.merke('w22_behalten') ? 'Für Euch alles billiger. Ihr habt ja mein Holz.' : 'Gute Ware. Und seit heute sogar ehrliche.']], zu: 'nabe' },
    wieder: { z: [['ruhig', L => zwei(L) ? 'Zwei Feuer, genau übereinander. Ich musste mich kurz hinsetzen.' : 'Noch hier. Am Feuer ist es wärmer als im Boot.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Zeigt mir, was Ihr habt.', dann: 'markt_fjord', zu: null },
        { t: 'Geht das auch billiger?', wenn: L => !L.eins('w22_feilschen_gut', 'w22_behalten'), probe: ['wille', 9], dazu: [['Er ist Euch etwas schuldig', 1, L => L.eins('w22_eskil', 'w22_verbrannt')]], marke: 'feilschen', gut: 'billiger', schlecht: 'teurer' },
        { t: 'Ich will weiter.', zu: 'weiter' },
        { t: 'Bis später.', zu: null },
      ],
    },
    // Zurück an die Elbe: die Fahrt macht nord.js
    weiter: { z: [['ruhig', 'Weiter hinein oder wieder hinaus? Bei mir geht beides. Eins davon ungern.']], a: [{ t: 'Wie komme ich zum Küstenhof?', zu: 'weg' }, { t: 'Bringt mich zurück an die Elbe.', dann: 'reise_lager', zu: null }, { t: 'Erst einmal nirgends.', zu: 'nabe' }] },
    billiger: { tu: { merke: 'w22_feilschen_gut' }, z: [['nicken', 'Weil Ihr es seid. Und weil mir gerade so leicht ums Herz ist.']], zu: 'nabe' },
    teurer: { tu: { merke: 'w22_feilschen_schlecht' }, z: [['nein', 'Ich habe heute aufgehört, zu allem Ja zu sagen. Ihr seid der Erste, der es merkt.']], zu: 'nabe' },
    weg: { z: [['zeigen', L => zwei(L) ? 'Am Hafenkopf vorbei nach Norden, immer beide Feuer im Rücken.' : 'Erst hinauf zum Rabenstieg. Ohne das zweite Feuer findet Ihr die Rinne nicht.'], ['mahnen', L => zwei(L) ? 'Und esst dort nichts.' : 'Aber die Rinne findet Euch.']], zu: 'nabe' },
  },
};

export const GEDANKEN22 = {
  ankunft: 'Masten, die schief im Eis stehen. Das war einmal ein Hafen.',
  rinne: 'Laternen an Stangen. Dazwischen trägt das Eis.',
  schiff: 'Der Rumpf ist aufgerissen. Drinnen ist es stockdunkel.',
  lampe: 'Jetzt sieht man, wer hier noch wohnt.',
  rahen: 'Die Rahen berühren sich fast. Dort oben käme man trocken hinüber.',
  loch: 'Das Eis hier ist dünn. Und darunter schimmert Licht.',
  kiel: 'Ein Kielraum, von unten. Und jemand hat seine Truhe vergessen.',
  haus: 'Mehl, Tran, Salz. Und keiner da, der es isst.',
  becken: 'Da kniet etwas im Eis. Ich hielt es für ein Schiff.',
  schwer: 'Er ist schwer. Und das Eis ringsum ist dünn.',
  klar: 'Still. Vorn auf dem Hafenkopf steht noch ein Feuerkorb.',
  eskil: 'Eskil. Ich habe ihn gar nicht kommen hören.',
};
// Wer sich mit Dämonen eingelassen hat, hört sie auch hier
export const STIMME22 = 'Er durfte immer loslassen. Er wollte nur nicht.';
