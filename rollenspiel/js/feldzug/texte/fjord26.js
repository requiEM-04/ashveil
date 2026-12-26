// Der Kaltfjord, Insel 26: der Steingang. Ein Tor aus Nacht, drei Ketten, zwölf Leute, die sie freiwillig festhalten. Gewonnen ist erst, wenn sie loslassen.
// ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: das Tor im Steingang, Veyra, der Fjord bleibt danach umkämpft (das Tor fällt nur zu, und keiner weiß,
// auf welcher Seite sie steht). Torunn, Eskil, Mikkel, Ragna und Hedda sind erfunden (namen.js). Wer die Stimme ist, hat der erste Akt entschieden: Ilka, wenn man sie fortgeschickt hat, sonst Hedda.
import { NAMEN } from '../namen.js?v=n0.130';
import { pakt } from './fjord25.js?v=n0.130';
const { torunn: TO, eskil: ES, mikkel: MI, ragna: RA, hedda: HE } = NAMEN, person = P => ({ name: P.name, rolle: P.rolle });
const zu = L => L.merke('w26_tor'), fertig = L => L.merke('w26_bericht'), ilkaIst = L => L.merke('ilka_weg');
// Wer im ganzen Akt losgelassen hat, hilft am Ende mit (kampf/langekette.js: ab 2 springt ein Ring früher auf, ab 4 auch der zweite)
export const HAENDE = [L => L.eins('w21_durch', 'w21_orte'), L => L.eins('w22_eskil', 'w22_torunn', 'w22_verbrannt'), L => L.merke('w23_offen'), L => L.merke('w24_widersprochen'), L => L.merke('w24_mikkel_frei'), L => L.eins('w25_gefragt', 'w25_erloest'), L => L.eins('ilka_schutz')];
export const haende = L => HAENDE.filter(f => f(L)).length;

// ---------- Das Lager am Ufer ----------
export const torunn26 = {
  ...person(TO), anfang: [[fertig, 'r_ende'], [zu, 'r_zu'], [L => L.gesagt('torunn.ufer'), 'ufer_wieder'], 'ufer'],
  knoten: {
    ufer: {
      tu: { stufe: { steingang: 'gehoert' } },
      z: [['ruhig', L => L.merke('w24_mikkel_frei') ? 'Wir haben Eure Feuer gezählt. Beim vierten stand mein Sohn vor der Sperre.' : 'Wir haben Eure Feuer gezählt. Beim fünften habe ich die Sperre zugeschlossen und bin losgegangen.'],
        ['zeigen', 'Da steht es. Drei Ketten, und an jeder halten vier Leute fest.'], ['senken', 'Ich habe sie gerufen. Sie hören mich. Sie lassen nur nicht los.']], zu: 'u_nabe',
    },
    ufer_wieder: { z: [['weg', 'Sie halten immer noch. Mir tun schon vom Hinsehen die Hände weh.']], zu: 'u_nabe' },
    u_nabe: {
      a: [
        { t: 'Wie bekommt man die Ringe auf?', zu: 'u_ringe' },
        { t: 'Warum schlagt Ihr sie nicht einfach ab?', zu: 'u_warum', einmal: true },
        { t: 'Was soll ich mit den Leuten machen?', zu: 'u_leute', einmal: true },
        { t: 'Bleibt am Feuer.', zu: 'u_geht' },
      ],
    },
    u_ringe: { z: [['zeigen', 'Die Ketten schlagen nach allem, was sich bewegt. Auch vor ihren eigenen Stein.'], ['nicken', 'Stellt Euch vor einen und geht rechtzeitig weg. Dreimal, dann ist der Ring auf.'], ['ruhig', L => haende(L) >= 2 ? 'Und wenn sie nach Euch schlägt, sieht sie uns nicht. Wir haben Hämmer mitgebracht.' : 'Wir sind zu wenige, um Euch dabei zu helfen. Seht mich nicht so an, ich habe gefragt.']], zu: 'u_nabe' },
    u_warum: { z: [['nein', 'Weil dann einer die Hand am Eisen hat. Und die nimmt er nicht weg.']], zu: 'u_nabe' },
    u_leute: { z: [['ruhig', 'Nichts. Fasst sie nicht an. Ist der Ring auf, merken sie es von allein.'], ['senken', 'Dann werden sie frieren. Dafür ist das Feuer da.']], zu: 'u_nabe' },
    u_geht: { z: [['nicken', 'Das kann ich. Ich habe zwanzig Jahre lang nichts anderes gemacht.']] },
    r_zu: { z: [['', 'Sie sieht zum Tor. Da ist keines mehr.', 'du'], ['ruhig', 'Kommt aufs Eis. Zwölf Leute stehen da und wissen nicht, wohin mit den Händen.']] },
    r_ende: { z: [['ruhig', L => L.merke('w26_wacht') ? 'Zwei Wachen, eine Wand. Und dazwischen Licht. Das hätten wir früher haben können.' : 'Die Sperre bleibt stehen. Aber ich glaube, ich lasse das Tor offen.'], ['weg', L => L.merke('w24_mikkel_frei') ? 'Mein Sohn hat Hunger. Entschuldigt mich. Das habe ich lange nicht gesagt.' : 'Ich lasse heute Nacht noch einmal Licht an. Man weiß nie.']] },
  },
};

export const eskil26 = {
  ...person(ES), anfang: [[fertig, 'r_ende'], [zu, 'r_zu'], [L => L.gesagt('eskil.ufer'), 'ufer_wieder'], 'ufer'],
  knoten: {
    ufer: { tu: {}, z: [['zeigen', 'Schwarzes Eis. Seht Ihr die hellen Scheiben? Die tragen Euch, bis drei.'], ['mahnen', 'Die dicken tragen alles. Bis die Kette daraufschlägt.'], ['weg', L => L.merke('w22_behalten') ? 'Bis hierher fuhr ich. Jeden Monat ein Fass. Jetzt wisst Ihr es ganz.' : 'Bis hierher bin ich gefahren. Weiter hat es keiner bezahlt.']], zu: 'u_nabe' },
    ufer_wieder: { z: [['reden', 'Ich habe Tran, ich habe Verbände, und ich habe Angst. Zwei davon verkaufe ich.']], zu: 'u_nabe' },
    u_nabe: { a: [{ t: 'Zeigt mir, was Ihr habt.', dann: 'markt_fjord', immer: true, zu: null }, { t: 'Was macht das Tor?', zu: 'u_tor', einmal: true }, { t: 'Passt auf Euch auf.', zu: null }] },
    u_tor: { z: [['zeigen', 'Es holt Luft. Etwa so oft wie ein großer Schläfer.'], ['mahnen', 'Dann stellt Euch hinter einen Stein. Ich habe einmal ein Ruder losgelassen. Ich sehe es noch fliegen.']], zu: 'u_nabe' },
    r_zu: { z: [['senken', 'Es atmet nicht mehr.'], ['ruhig', 'Ich auch nicht, merke ich gerade.']] },
    r_ende: { z: [['reden', L => L.merke('w26_sueden') ? 'Zwölf Leute, ein Boot, und keiner kann schwimmen. Ich freue mich darauf.' : 'Das Eis bekommt Risse, hört Ihr? Das ist kein schlechtes Geräusch. So klingt Frühling.']], zu: 'e_nabe' },
    e_nabe: { a: [{ t: 'Zeigt mir, was Ihr habt.', dann: 'markt_fjord', immer: true, zu: null }, { t: 'Bis bald.', zu: null }] },
  },
};

export const mikkel26 = {
  ...person(MI), anfang: [[fertig, 'r_ende'], [zu, 'r_zu'], [L => L.gesagt('mikkel.ufer'), 'ufer_wieder'], 'ufer'],
  knoten: {
    ufer: { tu: {}, z: [['senken', 'Der Platz ganz außen, am mittleren Stein. Da stand ich.'], ['ruhig', L => L.merke('w24_weiss') ? 'Sie hat mich nicht gefragt, wo ich war. Sie hat mir Suppe gegeben.' : 'Die Frau da drüben sagt, ich hätte ihre Nase. Ich habe nachgefühlt.'], ['mahnen', 'Seht ihnen nicht in die Augen, solange sie halten. Sie sehen dann nur durch Euch durch.']] },
    ufer_wieder: { z: [['ruhig', 'Man hört auf, die Kälte zu merken. Das ist das Schlimmste daran.']] },
    r_zu: { z: [['', 'Er hält jemandem die Hände, der sie von allein nicht aufbekommt. Finger für Finger.', 'du']] },
    r_ende: { z: [['nicken', 'Ich habe morgen Wache. Bei Licht. Weckt mich, wenn ich einschlafe.']] },
  },
};

export const ragna26 = {
  ...person(RA), anfang: [[fertig, 'r_ende'], [zu, 'r_zu'], 'ufer'],
  knoten: {
    ufer: { tu: {}, z: [['ruhig', L => L.merke('w23_ragna_hof') ? 'Ich war noch einmal am Hof. Er war leer. Sie sind alle hierher gegangen.' : L.merke('w23_ragna_torunn') ? '„Ich war kurz nachsehen.“ Sie hat gelacht. Ich wusste nicht, dass sie das kann.' : 'Oben brennt es allein weiter. Ich habe genug Holz nachgelegt für zwei Nächte.'], ['zeigen', 'Die Zweite am linken Stein war meine Bettnachbarin. Sie heißt Solveig. Falls Ihr sie ruft.']] },
    r_zu: { z: [['nicken', 'Solveig hat Aua gesagt. Das ist das Beste, was ich seit einem Jahr gehört habe.']] },
    r_ende: { z: [['ruhig', 'Die Raben sind wieder da. Sie wollten wohl erst sehen, wer gewinnt.']] },
  },
};

export const ilka26 = {
  name: 'Ilka', rolle: 'Überläuferin der Ersten Nacht', anfang: [[L => L.merke('ilka_weg') && L.merke('w26_stimme_frei'), 'g_frei'], [L => L.merke('ilka_weg'), 'g_haelt'], [fertig, 'r_ende'], [zu, 'r_zu'], [L => L.gesagt('ilka.ufer'), 'ufer_wieder'], 'ufer'],
  knoten: {
    ufer: {
      tu: { stufe: { steingang: 'gehoert' } },
      z: [['arme', 'Ihr seid immer noch laut. Ich höre Euch seit der Sperre.'], ['ruhig', L => pakt(L) ? 'Vier Worte habe ich Euch damals sagen lassen. Ich wusste, wohin sie führen. Ich war zu feige für den Rest.' : 'Ich habe die vier Worte zuerst hier gesagt. Lange vor dem Friedhof.'], ['zeigen', L => L.merke('kennt_hedda') ? 'Die da vorn am Tor ist Hedda. Sie wird gleich nicht mehr Hedda sein.' : 'Da vorn am Tor steht eine Frau. Sie wird gleich nicht mehr sie selbst sein.']], zu: 'u_nabe',
    },
    ufer_wieder: { z: [['weg', 'Ich gehe nicht näher. Mein Ring hängt da noch irgendwo.']], zu: 'u_nabe' },
    u_nabe: {
      a: [
        { t: 'Was ist Veyra?', zu: 'u_veyra', einmal: true },
        { t: 'Wie trifft man eine, die geführt wird?', zu: 'u_treffen' },
        { t: 'Ihr hättet es mir sagen können.', zu: 'u_sagen', einmal: true, wenn: pakt },
        { t: 'Bleibt hier.', zu: null },
      ],
    },
    u_veyra: { z: [['ruhig', 'Sie kommt nie selbst. Sie leiht sich jemanden, und man leiht sich gern her.'], ['mahnen', 'Seht auf die Schatten. Einer kommt immer zu spät. Das ist ihrer.']], zu: 'u_nabe' },
    u_treffen: { z: [['nein', 'Gar nicht. Ihr trefft das Eisen hinter ihr. Da, wo es glüht.'], ['mahnen', 'Und was sie tut, tut ihr Schatten gleich danach noch einmal. Geht also zweimal weg.']], zu: 'u_nabe' },
    u_sagen: { z: [['senken', 'Ja.'], ['ruhig', 'Das war schon die ganze Entschuldigung. Ich übe noch.']], zu: 'u_nabe' },
    r_zu: { z: [['', 'Sie steht zum ersten Mal da, ohne sich umzusehen.', 'du'], ['ruhig', 'Still ist es. Ich dachte immer, das wäre meine eigene Stimme gewesen.']] },
    r_ende: { z: [['arme', 'Ich weiß nicht, wo ich hinsoll. Das ist neu. Ich glaube, das ist gut.']] },
    g_frei: { z: [['ruhig', 'Auf dem Friedhof habt Ihr gesagt, ich soll verschwinden.'], ['senken', 'Ich bin sehr weit gekommen, wie Ihr seht.'], ['nicken', L => fertig(L) ? 'Jetzt frage ich Euch nicht mehr, ob ich bleiben darf.' : 'Ihr seid mir trotzdem nachgegangen. Auch wenn Ihr es nicht wusstet.']] },
    g_haelt: { z: [['', 'Sie sieht dich lange an und sagt nichts. Dann nickt sie.', 'du']] },
  },
};

export const yahya26 = {
  name: 'Yahya', rolle: 'Von den Häusern der Weisheit', anfang: [[fertig, 'r_ende'], [zu, 'r_zu'], [L => L.gesagt('yahya_wadi.ufer'), 'ufer_wieder'], 'ufer'],
  knoten: {
    ufer: { tu: {}, z: [['arme', 'Ich habe gelesen, was Schnee ist. Man hat mir einiges verschwiegen.'], ['zeigen', L => L.merke('w25_abdruck') ? 'Vier Kreise in einem Quadrat, sagt Ihr. Dann sind es drei Tore und eine Hand, die sie gesetzt hat.' : 'Drei Tore an drei Orten. Kloster, Quelle, Fjord. Das hat jemand ausgemessen.'], ['ruhig', 'Schließt es, wenn Ihr könnt. Zerstören könnt Ihr es nicht. Das steht sogar in den schlechten Büchern.']] },
    ufer_wieder: { z: [['ruhig', 'Ich schreibe alles auf. Die Tinte friert, ich halte sie unter dem Arm.']] },
    r_zu: { z: [['nicken', 'Zu. Nicht fort. Ich schreibe beides auf.']] },
    r_ende: { z: [['reden', 'Ich habe noch zwei Orte auf meiner Karte. Aber das hat Zeit bis nach dem Essen.']] },
  },
};
export const hedda26 = {
  ...person(HE), anfang: [[L => L.merke('w26_stimme_frei') && !ilkaIst(L), 'g_frei'], 'g_haelt'],
  knoten: {
    g_frei: { z: [['ruhig', 'Meine Hände sind warm. Ich hatte vergessen, dass das wehtut.'], ['senken', L => fertig(L) ? 'Einer von den Zwölf hat gefragt, ob ich noch weiß, wie man Kinder holt. Ich glaube, ja.' : 'Sagt mir nicht, was ich gesagt habe. Noch nicht.']] },
    g_haelt: { z: [['ruhig', 'Ihr habt gehalten, damit ich loslassen kann. Ich war Hebamme. Ich weiß, was das ist.']] },
  },
};

// ---------- Die Stimme, wenn die Kette schlaff ist ----------
const frei = (L, los) => ({ merke: ['w26_stimme', 'w26_stimme_frei'], stufe: { steingang: 'los' }, ruf: { stadt: 1 }, geben: { xp: 700, taler: 160 }, chronik: `${ilkaIst(L) ? 'Ilka' : 'Hedda'} hat die Kette losgelassen und deine Hand genommen.` });
export const stimme = {
  name: 'Die Stimme', rolle: 'An der letzten Kette', anfang: [[L => L.gesagt('stimme.erst'), 'nabe'], 'erst'],
  knoten: {
    erst: {
      tu: {}, z: [['', L => ilkaIst(L) ? 'Unter der Kapuze steckt Ilka. Ich habe sie auf dem Friedhof fortgeschickt.' : L.merke('kennt_hedda') ? 'Hedda. Sie hat mir einen Becher angeboten, und jetzt hat sie Eisen in den Händen.' : 'Eine Frau, älter als ihre Stimme. In den Händen hält sie Eisen.', 'du'],
        ['', L => ilkaIst(L) ? 'Ihr habt gesagt, ich soll verschwinden. Hier hat man mich gefragt, ob mir kalt ist.' : 'Seht Ihr. Keiner hat uns gezwungen.', 'stimme'], ['', 'Ihr Schatten ist still geworden. Zum ersten Mal liegt er dort, wo er hingehört.', 'du']], zu: 'nabe',
    },
    nabe: {
      a: [
        { t: 'Der Letzte hat mir gesagt, wie es geht: Macht die Hand auf.', eigen: true, wenn: L => L.merke('w25_gefragt'), zu: 'offen_letzter' },
        { t: 'Macht die Hand auf. Mehr ist es nicht.', wenn: L => !L.merke('w25_gefragt') && !L.gesagt('stimme.zu_fest'), probe: ['wille', 11], dazu: [['Du kennst die Betten', 1, L => L.merke('w24_betten')], ['Du hast am Hof widersprochen', 1, L => L.merke('w24_widersprochen')], ['Mikkel hat losgelassen', 1, L => L.merke('w24_mikkel_frei')], ['Dein eigener Ring ist gebrochen', 1, L => L.merke('w25_ring_gebrochen')]], marke: 'hand', gut: 'offen', schlecht: 'zu_fest' },
        { t: 'Gebt mir die Kette. Ich halte, bis alle fort sind.', eigen: true, wenn: L => pakt(L) || L.merke('w25_ring_gelassen') || L.verderbnis >= 2, zu: 'halten' },
        { t: 'Dann geht mit ihr.', zu: 'mit_ihr' },
      ],
    },
    zu_fest: { tu: {}, z: [['', 'Ihre Finger zittern, und keiner davon bewegt sich.', 'du'], ['', 'Ich kann nicht. Ich weiß nicht mehr, wie das geht.', 'stimme']], zu: 'nabe' },
    offen_letzter: { z: [['', 'Der Letzte? Er lebt?', 'stimme'], ['', L => L.merke('w25_erloest') ? 'Nicht mehr. Aber er ist als er selbst gegangen.' : 'Er sitzt auf der Bank und wartet, dass ihn einer fragt.', 'du']], zu: 'offen' },
    offen: { tu: L => frei(L), z: [['', 'Ein Finger. Dann noch einer. Beim dritten schreit sie, und beim vierten lacht sie.', 'du'], ['', 'Das ist ja warm. Eure Hand ist warm.', 'stimme'], ['', 'Hinter ihr rutscht das Eisen über das Eis, als hätte es sie nie gebraucht.', 'du']] },
    mit_ihr: { z: [['', 'Ihr meint das ernst.', 'stimme'], ['', 'Sie sieht zum Tor, wie man zu einer Tür sieht, hinter der jemand Licht angelassen hat.', 'du']], a: [{ t: 'Geht.', zu: 'geht' }, { t: 'Nein. Wartet.', zu: 'nabe' }] },
    geht: { tu: L => ({ merke: ['w26_stimme', 'w26_stimme_tor'], stufe: { steingang: 'los' }, ruf: { nacht: 1 }, geben: { xp: 620, taler: 160 }, chronik: `${ilkaIst(L) ? 'Ilka' : 'Hedda'} ist mit der Kette durch das Tor gegangen.` }), z: [['', 'Dann halte ich ihr die Tür auf. Und danach zu.', 'stimme'], ['', 'Sie steht allein auf. Keiner zieht an ihr.', 'du']] },
    halten: { z: [['', 'Das könnt Ihr nicht. Es ist schwerer, als es aussieht.', 'stimme'], ['', L => pakt(L) ? 'Ich habe die vier Worte gesagt. Für irgendetwas müssen sie gut sein.' : L.merke('w25_ring_gelassen') ? 'Mein Ring hängt noch da oben. Für irgendetwas muss er gut sein.' : 'In mir ist genug von ihr. Sie wird den Unterschied nicht merken.', 'du']], a: [{ t: 'Die Kette nehmen.', zu: 'haelt' }, { t: 'Doch nicht.', zu: 'nabe' }] },
    haelt: { tu: L => ({ merke: ['w26_stimme', 'w26_gehalten'], stufe: { steingang: 'los' }, verderbnis: 2, ruf: { stadt: 1 }, geben: { xp: 700, taler: 160 }, chronik: 'Du hast die letzte Kette selbst gehalten, bis alle anderen losgelassen hatten.' }), z: [['', 'Es ist gar nicht schwer. Das ist das Schlimme. Es fühlt sich an, als hielte mich jemand.', 'du'], ['', 'Ich zähle zwölf Leute, die vom Eis gehen. Dann dreizehn.', 'du'], ['', 'Dann mache ich die Hand auf. Sie geht beim zweiten Versuch.', 'du']] },
  },
};

// ---------- Was aus den Leuten wird ----------
const folge = (merke, chronik, geben, ruf = {}) => ({ merke: ['w26_bericht', merke], stufe: { steingang: 'frei' }, ruf, geben, chronik });
export const leute = {
  name: TO.name, rolle: TO.rolle, anfang: ['rat'], leute: { torunn: person(TO), eskil: person(ES), ilka: { name: 'Ilka', rolle: 'Überläuferin der Ersten Nacht' }, mikkel: person(MI), ragna: person(RA), yahya_wadi: { name: 'Yahya', rolle: 'Von den Häusern der Weisheit' }, hedda: person(HE) },
  knoten: {
    rat: {
      z: [['zeigen', 'Zwölf Leute. Und am Berg sitzen noch dreißig. Alle ohne Mantel, und keiner weiß, wem er jetzt gehört.', 'torunn'], ['ruhig', 'Euch hören sie zu. Mir nicht, ich habe sie jahrelang ausgesperrt.', 'torunn'], ['', 'Sie sehen alle her. Es ist noch zu früh, um jemandem in die Augen zu sehen.', 'du']],
      a: [
        { t: 'In die Küstenorte. Da fehlen Hände, und keiner fragt lange.', zu: 'orte' },
        { t: 'Der Hof bleibt offen. Aber wer dort sitzt, hält Wache.', zu: 'wacht' },
        { t: 'In den Süden. Dort gibt es wieder Wasser und genug zu tun.', eigen: true, wenn: L => L.merke('w16_bericht'), zu: 'sueden' },
        { t: 'Das entscheide nicht ich. Fragt sie.', zu: 'selbst' },
      ],
    },
    orte: { tu: folge('w26_orte', 'Die Leute vom Küstenhof ziehen in die Orte an der Küste.', { xp: 900, taler: 260 }, { stadt: 2 }), z: [['nicken', 'Netze, Kühe, Kinder. Da bleibt keine Zeit zum Knien.', 'torunn'], ['ruhig', 'Und wer nachts aufwacht, klopft bei mir. Das sage ich ihnen dazu.', 'torunn']] },
    wacht: { tu: folge('w26_wacht', 'Der Küstenhof ist jetzt eine Wacht. Wer dort sitzt, passt auf, dass die Wand zu bleibt.', { xp: 900, taler: 200 }, { stadt: 1, nacht: 1 }), z: [['weg', 'Ausgerechnet die.', 'torunn'], ['nicken', 'Gut. Keiner weiß besser, wie es klingt, wenn da drinnen einer ruft.', 'torunn']] },
    sueden: { tu: folge('w26_sueden', 'Eskil fährt die Leute vom Küstenhof in den Süden.', { xp: 900, taler: 220 }, { weisheit: 1 }), z: [['reden', 'Zweiundvierzig Leute und mein Boot. Ich fahre dreimal. Viermal, wenn sie singen.', 'eskil'], ['ruhig', 'Wo es warm ist, sagt Ihr. Sie haben gerade alle zugleich genickt.', 'torunn']] },
    selbst: { tu: folge('w26_frei', 'Du hast nicht entschieden. Die Leute vom Küstenhof entscheiden zum ersten Mal selbst.', { xp: 960, taler: 160 }), z: [['', 'Lange sagt keiner etwas. Dann hebt eine Frau die Hand, als müsste sie um Erlaubnis bitten.', 'du'], ['ruhig', 'Das kann dauern. Gut. Heute hat niemand mehr etwas vor.', 'torunn']] },
  },
};

export const GEDANKEN26 = {
  ankunft: L => haende(L) >= 2 ? 'Unten brennt ein Feuer. Und diesmal habe nicht ich es angezündet.' : 'Unten brennt ein kleines Feuer. Viele sind es nicht.',
  tor: 'Das ist kein Loch im Fels. Das ist eine Nacht, die nicht hierher gehört.',
  eis: 'Schwarzes Eis. Ich sehe das Tor zweimal.',
  schuhe: 'Schuhe, in einer Reihe. Sie wollten barfuß festhalten.',
  halten: 'Vier Leute an jeder Kette. Sie sehen durch mich durch.',
  kommt: 'Die Kette spannt sich. Sie hat mich bemerkt.',
  eins: 'Einer sieht seine Hände an. Dann friert er. Dann weint er.',
  stimme: L => ilkaIst(L) ? 'Ilka. Ich habe sie fortgeschickt. Hierher also.' : L.merke('kennt_hedda') ? 'Hedda. Aber das ist nicht ihre Stimme.' : 'Da hängt jemand an der Kette. Der Schatten daneben gehört nicht dazu.',
  schlaff: 'Es ist still. Sie kniet auf dem Eis und hält immer noch fest.',
  zu: 'Nur eine Felswand.',
  sonne: 'Das ist die Sonne. Ich hatte sie größer in Erinnerung. Und nicht so schön.',
  rat: 'Torunn winkt. Es sieht nach einer Frage aus.',
};
// Veyra spricht durch die Stimme: bei Beginn, wenn sie herabkommt, wenn sie den Ring des Helden ruft und am Ende
export const STIMME26 = {
  beginn: L => L.merke('w24_gesagt') || L.merke('ilka_pakt') ? 'Da bist du. Vier Worte, und du kommst wirklich.' : 'Du bist weit gelaufen, um jemandem wehzutun, der nur gefragt hat.',
  eins: 'Einer weniger. Zähl ruhig mit. Ich habe es nie getan.',
  herab: L => ilkaIst(L) ? 'Sie hat gebeten, bleiben zu dürfen. Bei dir. Weißt du noch?' : 'Sie hat mir ihre Stimme geliehen. Frag sie, wer sie sonst haben wollte.',
  ruf: 'Dein Ring hängt noch. Komm, ich helfe dir tragen.',
  ende: 'Behalte sie. Es wird jeden Winter wieder kalt.',
};
const wahl = (L, m) => { for (const k in m) if (L.merke(k)) return m[k]; return null; };
export const SCHLUSS26 = L => [
  L.merke('torZu') ? wahl(L, { archiv_feuer: 'An der Elbfurt liegt ein Tor unter Mauern, und die Bücher sind Asche.', nicht_zufaellig: 'An der Elbfurt liegt ein Tor unter Mauern. Man weiß jetzt, dass es dort stehen sollte.' }) || 'An der Elbfurt liegt ein Tor unter Mauern begraben.' : null,
  wahl(L, { w16_schluessel: 'Im Wadi Zahir läuft das Wasser, und zwei Schlüssel bewachen einander.', w16_stiftung: 'Im Wadi Zahir läuft das Wasser, und das Tor davor steht offen.', w16_hospiz: 'Im Wadi Zahir läuft das Wasser, und die Kranken trinken zuerst.', w16_keinem: 'Im Wadi Zahir läuft das Wasser, und es gehört keinem.' }),
  wahl(L, { w24_mikkel_frei: 'An der Sperre brennt jede Nacht ein Licht. Mikkel findet trotzdem immer etwas zu lesen.', w24_mikkel_fort: 'An der Sperre brennt jede Nacht ein Licht. Manchmal steht einer davor und geht wieder.', w24_mikkel_tot: 'An der Sperre brennt jede Nacht ein Licht. Torunn macht es nicht mehr aus.' }),
  wahl(L, { w26_stimme_frei: ilkaIst(L) ? 'Ilka hat ihren alten Ring behalten. Sie trägt ihn in der Tasche.' : 'Hedda holt wieder Kinder auf die Welt. Sie schreien alle.', w26_stimme_tor: ilkaIst(L) ? 'Wo Ilka ist, weiß niemand. Du weißt, wer sie fortgeschickt hat.' : 'Heddas Stuhl am Hof bleibt leer. Keiner setzt sich.', w26_gehalten: 'Alle sind heimgekommen. Und du machst abends die Hand auf und zu, um nachzusehen.' }),
  wahl(L, { w26_orte: 'In den Küstenorten fragt man am ersten Abend, woher einer kommt. Am zweiten nicht mehr.', w26_wacht: 'Am Küstenhof steht jetzt eine Wacht. Die Suppe ist dieselbe.', w26_sueden: 'Im Süden lernen zweiundvierzig Leute, was Schatten ist.', w26_frei: 'Zweiundvierzig Leute haben sich entschieden. Zweiundvierzig Mal verschieden.' }),
  'Auf welcher Seite Veyra stand, als das Tor zufiel, hat niemand gesehen.',
  'Fünf Feuer brennen den Fjord hinunter. Und auf Yahyas Karte sind noch zwei Orte.',
].filter(Boolean);
