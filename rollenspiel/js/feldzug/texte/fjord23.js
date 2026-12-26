// Der Kaltfjord, Insel 23: der Rabenstieg. Der Weg, den die Küstenkrieger 1548 nahmen, zwei Wachhütten und ganz oben das zweite Leuchtfeuer.
// ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: der Steig und der Küstenhof. Ragna, das Wachbuch, die Raben und die
// Schneewand sind erfunden (namen.js).
import { NAMEN } from '../namen.js?v=n0.131';
const { ragna: RA } = NAMEN;
const fertig = L => L.merke('w23_bericht'), brennt = L => L.merke('w23_feuer'), beide = L => L.merke('w22_feuer', 'w23_feuer');

// In der ersten Wachhütte: Der Tisch ist gedeckt, und niemand hat sich gewehrt
export const wachbuch = {
  name: 'Du', allein: true,
  anfang: ['erst'],
  knoten: {
    erst: { z: [['', 'Vier Schalen Brei. Gefroren, die Löffel stecken noch.', 'du'], ['', 'Kein Blut. Nicht einmal ein umgefallener Stuhl.', 'du']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Das Wachbuch lesen', zu: 'buch', einmal: true },
        { t: 'Die Mäntel am Haken ansehen', zu: 'maentel', einmal: true },
        { t: 'Weitergehen', zu: null },
      ],
    },
    buch: { tu: { geben: { xp: 40 }, merke: 'w23_buch' }, z: [['', '„Elfter Tag Schnee. Von Norden her riecht es nach Brot.“', 'du'], ['', '„Zwölfter Tag. Ragna geht nur kurz nachsehen.“', 'du'], ['', '„Dreizehnter Tag. Wir gehen Ragna suchen.“ Danach ist das Buch leer.', 'du']], zu: 'nabe' },
    maentel: { z: [['', 'Fünf Haken, vier Mäntel. Alle ordentlich aufgehängt.', 'du'], ['', 'Wer geht bei dieser Kälte ohne Mantel hinaus? Und wer als Einziger mit?', 'du']], zu: 'nabe' },
  },
};

// ---------- Ragna ----------
const folge = (merke, chronik, geben, ruf = {}) => ({ merke: ['w23_bericht', ...[].concat(merke)], stufe: { steig: 'frei', linie: 'gehoert' }, ruf, geben, chronik });
export const waechterin = {
  name: RA.name, rolle: 'Wache vom Rabenstieg. Fünf sind zum Hof gegangen, sie allein trägt noch ihren Mantel',
  anfang: [[fertig, 'nachher'], [L => brennt(L) && L.gesagt('waechterin.oben'), 'oben_wieder'], [brennt, 'oben'], [L => L.gesagt('waechterin.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: {}, z: [['senken', 'Nicht noch einmal das Seil.'], ['ruhig', 'Und lasst die Raben. Sie bleiben nur, weil ich sie füttere.']], zu: 'nabe' },
    wieder: { z: [['ruhig', 'Ich sitze noch hier. Das ist mehr, als ich heute früh vorhatte.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Warum seid Ihr zum Hof gegangen?', zu: 'warum', einmal: true },
        { t: 'Wen haltet Ihr hier auf?', zu: 'wen', einmal: true },
        { t: 'Eure Leute wollten Euch suchen.', wenn: L => L.merke('w23_buch'), zu: 'leute', einmal: true },
        { t: 'Ich zünde jetzt das Feuer an.', zu: 'feuer' },
      ],
    },
    warum: { z: [['weg', 'Es roch nach Brot.'], ['reden', 'Elf Tage Schnee, und dann riecht es nach Brot. Ihr wärt auch gegangen.'], ['senken', 'Dort gab mir jemand eine Kette in die Hand. Nur kurz halten, hat sie gesagt.']], zu: 'nabe' },
    wen: { z: [['zeigen', 'Wer hinaufwill. Und wer hinunterwill.'], ['ruhig', 'Hinunter wollten mehr. Neun in diesem Winter.'], ['senken', 'Ich habe sie alle zurückgebracht. An diesem Seil.']], zu: 'nabe' },
    leute: { tu: { geben: { xp: 60 } }, z: [['weg', 'Sie haben mich gefunden.'], ['senken', 'Der Tisch war gedeckt. Jetzt sitzen sie jeden Abend daran.']], zu: 'nabe' },
    feuer: { z: [['nicken', 'Tut das. Ich sehe so lange weg.']] },

    oben: { tu: {}, z: [['ruhig', L => beide(L) ? 'Zwei Feuer. Genau übereinander.' : 'Es brennt. Das hat es seit dem Angriff nicht mehr.'], ['zeigen', L => beide(L) ? 'Seht Ihr die Laternen unten in der Rinne? Da kommen Boote.' : 'Fehlt nur das andere, unten im Hafen. Dann finden Boote die Rinne.']], zu: 'steig' },
    oben_wieder: { z: [['ruhig', 'Der Schnee hängt noch. Ich habe nachgesehen.']], zu: 'steig' },
    steig: {
      z: [['reden', 'Über der Rinne hängt der Schnee von drei Wintern. Ein Keil hält ihn. Wer ihn löst, begräbt den Steig.']],
      a: [
        { t: 'Löst ihn. Hier kommt keiner mehr herauf.', dann: 'schneewand', zu: 'zu' },
        { t: 'Der Steig bleibt offen.', zu: 'offen' },
        { t: 'Was würdet Ihr tun?', zu: 'rat', einmal: true },
        { t: 'Lasst mir noch einen Augenblick.', zu: null },
      ],
    },
    rat: { z: [['ruhig', 'Verschütten. Dann muss ich mich nie wieder entscheiden.'], ['nein', 'Und deshalb solltet Ihr nicht auf mich hören.']], zu: 'steig2' },
    steig2: {
      a: [
        { t: 'Löst ihn. Hier kommt keiner mehr herauf.', dann: 'schneewand', zu: 'zu' },
        { t: 'Der Steig bleibt offen.', zu: 'offen' },
        { t: 'Lasst mir noch einen Augenblick.', zu: null },
      ],
    },
    zu: { tu: folge('w23_verschuettet', 'Der Rabenstieg liegt unter dem Schnee von drei Wintern. Vom Hof kommt hier keiner mehr herauf und keiner mehr heraus.', { xp: 520, taler: 130 }, { nacht: 1 }), z: [['nicken', 'Tretet von der Kante zurück. Noch ein Stück.'], ['ruhig', 'Meine Großmutter hat die Stufen gezählt. Vierhundertelf.'], ['senken', 'Ich bleibe beim Feuer. Einer muss Holz nachlegen.']], zu: 'schluss' },
    offen: {
      z: [['ruhig', 'Offen also. Dann kommt auch herauf, was Ihr nicht mögt.'], ['offen', 'Und ich?']],
      a: [
        { t: 'Geht zu Torunn. Ihr fehlen Wachen.', zu: 'torunn' },
        { t: 'Geht zum Hof und holt heraus, wer will.', zu: 'hof' },
        { t: 'Bleibt hier und haltet das Feuer.', zu: 'bleibt' },
      ],
    },
    torunn: { tu: folge(['w23_offen', 'w23_ragna_torunn'], 'Der Rabenstieg bleibt offen. Ragna geht zurück zur Sperre, zu Torunn.', { xp: 500, taler: 120 }, { stadt: 1 }), z: [['senken', 'Sie wird fragen, wo ich war.'], ['ruhig', 'Ich übe die Antwort unterwegs.']], zu: 'schluss' },
    hof: { tu: folge(['w23_offen', 'w23_ragna_hof'], 'Der Rabenstieg bleibt offen. Ragna geht noch einmal zum Küstenhof, um herauszuholen, wer mitkommen will.', { xp: 540, taler: 100 }), z: [['weg', 'Noch einmal da hinein.'], ['nicken', 'Gut. Diesmal esse ich vorher.']], zu: 'schluss' },
    bleibt: { tu: folge(['w23_offen', 'w23_ragna_feuer'], 'Der Rabenstieg bleibt offen. Ragna hält oben das Feuer und lässt vorbei, wer hinunterwill.', { xp: 500, taler: 120 }, { stadt: 1 }), z: [['nicken', 'Holz nachlegen kann ich. Das hier ist sogar mein Dienst.'], ['ruhig', 'Und wer hinunterwill, dem halte ich das Seil. Diesmal andersherum.']], zu: 'schluss' },
    schluss: {
      z: [['zeigen', 'Nach Norden geht es zum Hof. Folgt einfach dem warmen Licht.'], ['mahnen', 'Und wenn man Euch etwas in die Hand gibt: Lasst los, solange Ihr noch darüber nachdenkt.'], ['anbieten', 'Hinunter nehmt Ihr am besten den Korb. Die Winde läuft wieder.']],
    },
    nachher: { z: [['ruhig', L => L.merke('w23_verschuettet') ? 'Hört Ihr das? Nichts. Der Berg hat aufgehört zu reden.' : L.merke('w23_ragna_hof') ? 'Ich gehe gleich. Ich füttere nur noch die Raben.' : L.merke('w23_ragna_torunn') ? '„Ich war kurz nachsehen.“ So fange ich an. Was meint Ihr?' : 'Zwei sind heute hinunter. Ich habe nicht einmal gefragt, wohin.']] },
  },
};

export const GEDANKEN23 = {
  ankunft: 'Ganz oben steht ein Feuerkorb. Natürlich ganz oben.',
  huette: 'Eine Wachhütte. Kein Licht, aber drinnen ist gedeckt.',
  raben: 'Raben. Sie fliegen auf, lange bevor ich da bin. Dort wartet also jemand.',
  lawine: 'Das war kein Donner. Das war der Berg.',
  mit: 'Der Schnee unterscheidet nicht. Gut zu wissen.',
  sims: 'Schmal. Und der Wind hat hier viel Zeit.',
  dunkel: 'Kein Licht im Fenster. Zu Hause ist trotzdem jemand.',
  kamin: 'Warm. Fast vergisst man, wo man ist. Das sollte man nicht.',
  fall: 'Ein Wasserfall, der stehen geblieben ist. Zwei der Stufen sehen müde aus.',
  fels: 'Pfähle, Seile, Raben. Und dazwischen ein roter Wachrock.',
  frei: 'Sie lebt. Und dort oben wartet noch ein Feuer.',
  zwei: 'Unten brennt das andere. Eine gerade Linie, mitten durchs Eis.',
  eins: 'Eines brennt. Das andere fehlt noch, unten im Hafen.',
  hof: 'Dort im Norden. Ein warmes Licht, das einzige weit und breit.',
  ring: 'Ein eiserner Ring mit einer Kerbe. Die Raben haben ihn gut bewacht.',
};
// Wer sich mit Dämonen eingelassen hat, hört sie auch hier
export const STIMME23 = 'Sie roch Brot. Was riechst du?';
