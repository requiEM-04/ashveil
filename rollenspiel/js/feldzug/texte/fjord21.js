// Der Kaltfjord, Insel 21: die Sperre. Eine Holzwand quer über den zugefrorenen Fjord, drei erloschene Leuchtfeuer, davor neun Leute, die hinein wollen.
// ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: Die Küstenorte halten im Kaltfjord eine hölzerne Sperre besetzt, dahinter liegen Ankerplatz,
// Küstenhof und das Tor im Steingang. Torunn, Mikkel und Eskil sind erfunden (namen.js), ebenso die Wartenden.
import { NAMEN } from '../namen.js?v=n0.130';
const { torunn: TO, eskil: ES, mikkel: MI } = NAMEN, person = P => ({ name: P.name, rolle: P.rolle });
const fertig = L => L.merke('w21_bericht'), sperre = L => L.merke('w21_sperre');

export const lotse = {
  ...person(ES),
  anfang: [[fertig, 'fertig'], [sperre, 'hell'], [L => L.gesagt('eskil.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: 'kennt_eskil', stufe: { sperre: 'gehoert' } },
      z: [['reden', L => L.merke('w16_bericht') ? 'Ihr kommt aus dem Süden, ja? Das Weiße da ist Schnee.' : 'Weiter fahre ich nicht. Das Boot hat keine Angst. Ich schon.'], ['zeigen', 'Da vorn steht die Sperre, quer im Fjord. Oben müssten drei Feuer brennen.'], ['senken', 'Zählt selbst. Ich komme auf null.']], zu: 'nabe',
    },
    wieder: { z: [['weg', 'Ich bin noch da. Das Eis hat mich eingeladen.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Trägt das Eis?', zu: 'eis' },
        { t: 'Was lauert da draußen?', zu: 'nacht' },
        { t: 'Fahrt Ihr oft hierher?', zu: 'oft', einmal: true },
        { t: 'Wartet Ihr auf mich?', zu: 'ende' },
      ],
    },
    eis: { z: [['zeigen', 'Helles Eis trägt ein Pferd. Dunkles Eis trägt Euch, bis drei.'], ['mahnen', 'Das Eis lügt nicht. Es sagt nur nicht zweimal Bescheid.'], ['offen', 'Was für Euch gilt, gilt auch für alles, was hinter Euch herläuft.']], zu: 'nabe' },
    nacht: { z: [['zeigen', 'Erfrorene. Sie stehen da wie Pfähle, bis man vorbei ist. Am Feuer tauen sie auf.'], ['mahnen', 'Und welche, die nur im Dunkeln kommen. Die gehen in keinen Lichtschein. Nie.'], ['ruhig', 'Also bleibt am Licht. Oder macht welches.']], zu: 'nabe' },
    oft: { z: [['weg', 'Öfter, als mir lieb ist. Fisch hinein, Felle heraus.'], ['nein', 'Mit wem ich handle? Mit jedem, der noch Hände zum Tauschen hat.']], zu: 'nabe' },
    ende: { z: [['nein', 'Nein.'], ['senken', 'Doch. Das Boot sitzt fest.']] },
    hell: { z: [['nicken', 'Drei Feuer. Die sieht man bis weit aufs Meer hinaus.'], ['ruhig', 'Die da drinnen sehen sie auch. Nur damit Ihr es wisst.']], zu: 'fahrt' },
    fertig: { z: [['reden', 'Hinter der Sperre liegt der alte Ankerplatz. Ich kenne die Rinne im Eis.'], ['weg', 'Fragt mich nicht, woher.']], zu: 'fahrt' },
    // Zurück an die Elbe: die Fahrt macht nord.js
    fahrt: { a: [{ t: 'Bringt mich zurück an die Elbe.', zu: 'heim' }, { t: 'Ich bleibe noch.', zu: null }] },
    heim: { z: [['nicken', 'Das Boot ist frei. Das Eis hat es sich anders überlegt.'], ['ruhig', 'Setzt Euch in die Mitte. Und redet nicht mit dem Wasser.']], a: [{ t: 'Einsteigen', dann: 'reise_lager', zu: null }, { t: 'Doch noch nicht.', zu: null }] },
  },
};

// Vor dem Kampf ruft man zu ihr hinauf, sie steht im Erker über dem Tor. Danach steht sie unten davor
export const wache = {
  ...person(TO),
  anfang: [[L => L.merke('w24_entschieden') && L.stufe('sohn') && !L.merke('w24_torunn'), 'kind'], [L => L.merke('w24_torunn'), 'kind_wieder'], [L => L.merke('w22_torunn') && !L.gesagt('torunn.holz'), 'holz'], [L => fertig(L) && (L.merke('w21_versprochen') || L.gesagt('torunn.nein')), 'fertig'], [L => fertig(L) && L.stufe('sohn'), 'nochmal'], [fertig, 'sohn'], [L => L.gesagt('torunn.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: 'kennt_torunn', stufe: { sperre: 'gehoert' } },
      z: [['mahnen', 'Halt. Noch jemand, der hineinwill?'], ['nein', 'Das Tor bleibt zu. Das sage ich heute zum zehnten Mal.']], zu: 'nabe',
    },
    wieder: { z: [['weg', 'Das Tor ist noch zu. Ihr habt es bemerkt.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Ich will zu dem Höllentor im Fjord. Und es schließen.', zu: 'tor', einmal: true },
        { t: 'Warum haltet Ihr die Leute draußen?', zu: 'leute' },
        { t: 'Warum brennen die Feuer nicht?', zu: 'feuer' },
        { t: 'Wie komme ich zu Euch hinauf?', zu: 'weg' },
        { t: 'Ich zünde Eure Feuer an.', zu: 'ende' },
      ],
    },
    tor: { z: [['ruhig', 'Schließen. So. Das hat hier lange keiner mehr gesagt.'], ['reden', 'Mein halbes Leben halte ich zu, was drinnen ist.'], ['senken', 'Seit diesem Winter halte ich Leute draußen.']], zu: 'nabe' },
    leute: { z: [['zeigen', 'Neun sitzen da unten. Gestern waren es sechs.'], ['reden', 'Am Hof da drinnen gibt es Suppe, und keiner fragt etwas. So was spricht sich herum.'], ['nein', 'Eine Wand hält Dämonen ab. Gegen Einladungen hilft sie nicht.']], zu: 'nabe' },
    feuer: { z: [['zeigen', 'Vor vier Nächten gingen sie aus. Alle drei zugleich.'], ['senken', 'Ich habe Leute hinaufgeschickt. Einer kam zurück. Im Dunkeln rief ihn seine Mutter.'], ['weg', 'Seine Mutter ist seit Jahren tot. Und das Holz nimmt keinen Funken mehr an.']], zu: 'nabe' },
    weg: { z: [['nein', 'Durch das Tor nicht. Der Riegel ist festgefroren, bis hier wieder Feuer brennt.'], ['zeigen', 'Im Westen liegt ein Wrack an der Wand. Der Mast reicht bis zum Wehrgang.'], ['zeigen', 'Im Osten geht es über die Felsnase. Beides ist kein Spaziergang.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Dann tut das. Ist es hell, mache ich Euch auf.'], ['ruhig', 'Und ruft da oben jemand Euren Namen: So heißt Ihr heute nicht.']] },
    // nach der Entscheidung: die Bitte
    sohn: {
      tu: { stufe: { sohn: 'gehoert' } },
      z: [['ruhig', 'Eine Sache noch. Vor den anderen wollte ich nicht fragen.'], ['reden', `Vor drei Wochen ging ein Junge hinein. Freiwillig. ${MI.kurz}, neunzehn Jahre alt.`], ['senken', 'Er ist mein Sohn. Das hätte ich zuerst sagen sollen.']], zu: 'bitte',
    },
    nochmal: { z: [['ruhig', 'Ihr wollt noch etwas wissen. Das sehe ich Euch an.']], zu: 'bitte' },
    bitte: {
      a: [
        { t: 'Warum ist er gegangen?', zu: 'warum', marke: 'warum', wenn: L => !L.gesagt('torunn.warum') },
        { t: 'Das war nicht alles, oder?', zu: 'wahr', wenn: L => L.gesagt('torunn.warum') && !L.merke('w21_wahrheit') },
        { t: 'Ich suche ihn.', zu: 'ja' },
        { t: 'Ich verspreche nichts.', zu: 'nein', marke: 'nein' },
      ],
    },
    warum: { z: [['weg', 'Er war jung und hatte Hunger. Hier haben alle Hunger.']], zu: 'bitte' },
    wahr: { tu: { merke: 'w21_wahrheit', geben: { xp: 40 } }, z: [['senken', 'Er schlief auf Wache ein, neben dem Kohlebecken. Ein Boot ist verbrannt.'], ['ruhig', 'Ich sagte, er soll mir aus den Augen gehen.'], ['weg', 'Er hat gehorcht. Das hat er sonst nie getan.']], zu: 'bitte' },
    ja: { tu: { merke: 'w21_versprochen' }, z: [['nicken', 'Er hat meine Nase und zwei linke Hände. Ihr erkennt ihn.'], ['ruhig', 'Sagt ihm, sein Platz auf der Wache ist frei.']] },
    // Die Nachricht vom Küstenhof (Insel 24): Mikkel lebt, ist fort oder tot
    kind: {
      z: [['ruhig', 'Ihr kommt vom Hof. Und Ihr kommt allein.']],
      a: [
        { t: 'Er lebt. Er weiß nur nicht mehr, wer er ist.', wenn: L => L.merke('w24_mikkel_frei') && !L.merke('w24_weiss'), tu: { merke: 'w24_torunn', geben: { xp: 220 }, ruf: { stadt: 1 } }, zu: 'lebt' },
        { t: 'Er lebt. Und er weiß Euren Namen.', wenn: L => L.merke('w24_mikkel_frei', 'w24_weiss'), tu: { merke: 'w24_torunn', geben: { xp: 260 }, ruf: { stadt: 2 } }, zu: 'weiss' },
        { t: 'Ich habe ihn gehen lassen. Er wusste nicht, wohin.', wenn: L => L.merke('w24_mikkel_fort'), tu: { merke: 'w24_torunn', geben: { xp: 180 } }, zu: 'fort' },
        { t: 'Er ist tot. Durch meine Hand.', wenn: L => L.merke('w24_mikkel_tot'), tu: { merke: 'w24_torunn', geben: { xp: 180 }, ruf: { stadt: -1 } }, zu: 'tot' },
        { t: 'Ich habe ihn nicht gefunden.', wenn: L => L.merke('w24_mikkel_tot'), tu: { merke: ['w24_torunn', 'w24_gelogen'] }, zu: 'gelogen' },
        { t: 'Gleich. Gebt mir einen Augenblick.', zu: null },
      ],
    },
    lebt: { z: [['senken', 'Dann sage ich es ihm noch einmal. Alles, von vorn.'], ['ruhig', 'Den letzten Satz lasse ich diesmal weg.']] },
    weiss: { z: [['weg', 'Meinen Namen. Nicht das Boot?'], ['nicken', 'Gut. Dann lasse ich heute Nacht Licht an. Das kann er.']] },
    fort: { z: [['ruhig', 'Er lief schon als Kind einfach los. Wir fanden ihn immer am Wasser.'], ['senken', 'Ich sehe jeden Abend hinunter. Das tue ich sowieso.']] },
    tot: { z: [['ruhig', 'Danke, dass Ihr es selbst sagt.'], ['weg', 'Geht jetzt durch das Tor. Ich möchte es hinter Euch zumachen.']] },
    gelogen: { z: [['nicken', 'Nicht gefunden. Ja.'], ['ruhig', 'Ihr habt Schnee an den Knien. Aber gut. Nicht gefunden.']] },
    kind_wieder: { z: [['ruhig', L => L.eins('w24_mikkel_tot') ? 'Das Tor ist offen. Mehr brauchen wir beide nicht zu sagen.' : 'Sein Platz ist noch frei. Ich habe die Decke ausgeschüttelt.']] },
    // Eskils Kerbholz vom Ankerplatz (Insel 22)
    holz: { tu: { ruf: { stadt: 1 }, geben: { xp: 60 }, merke: 'w22_torunn_weiss' }, z: [['senken', 'Eskils Zeichen. Ich kannte es schon.'], ['ruhig', 'Sieben Leute, und alle leben. Dafür hätte ich auch ein Fass gegeben.'], ['nicken', 'Sagt ihm, er darf weiter hier durch. Und er soll aufhören, mir Fisch zu schenken.']] },
    nein: { z: [['nicken', 'Gut. Das ist die erste ehrliche Antwort heute.'], ['ruhig', 'Wenn Ihr ihn trotzdem seht: Sein Platz auf der Wache ist frei.']] },
    fertig: {
      z: [['zeigen', 'Die Feuer bleiben an. Heute Nacht stehe ich selbst oben.'], ['reden', L => L.merke('w21_durch') ? 'Neun gingen hinein. Ich habe die Namen aufgeschrieben. Die, die sie mir nannten.' : L.merke('w21_orte') ? 'Neun gehen in die Küstenorte. Einer hat sich sogar bedankt.' : 'Die neun sitzen noch da. Ich habe ihnen eine Decke gebracht. Eine für alle.']],
    },
  },
};

export const wartende = {
  name: 'Eine Wartende', rolle: 'Eine von neun vor dem Tor',
  anfang: [[fertig, 'fertig'], [L => L.gesagt('wartende.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: { stufe: { sperre: 'gehoert' } }, z: [['anbieten', 'Setzt Euch. Es ist kein großes Feuer, aber zehn gehen herum.'], ['reden', 'Wir warten, bis sie aufmacht. Irgendwann macht jeder auf.']], zu: 'nabe' },
    wieder: { z: [['ruhig', 'Euer Platz ist noch warm.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Worauf wartet Ihr?', zu: 'hof' },
        { t: 'Wer seid Ihr?', zu: 'wer' },
        { t: 'Habt Ihr keine Angst hier draußen?', zu: 'angst' },
        { t: 'Bleibt am Feuer.', zu: 'ende' },
      ],
    },
    hof: { z: [['offen', 'Auf den Hof. Hinten im Fjord gibt es Suppe, ein Bett und keine Fragen.'], ['weg', 'Gesehen habe ich ihn nicht. Aber ich kenne einen, der einen kennt.']], zu: 'nabe' },
    wer: { z: [['nein', 'Eine, die wartet.'], ['ruhig', 'Mehr weiß hier keiner vom anderen. Das ist das Schöne daran.']], zu: 'nabe' },
    angst: { z: [['senken', 'Doch. Aber die da draußen fragen wenigstens auch nichts.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Wo denn sonst?']] },
    fertig: { z: [['ruhig', 'Wir sitzen noch. Es ist heller geworden, das stimmt.'], ['weg', 'Heller ist nicht wärmer. Aber es ist etwas.']] },
  },
};

// ---------- Vor dem offenen Tor: Was wird aus den neun Leuten? ----------
const folge = (merke, chronik, geben, ruf = {}) => ({ merke: ['w21_bericht'].concat(merke), stufe: { sperre: 'frei' }, ruf, geben, chronik });
export const riegel = {
  name: 'Vor dem offenen Tor', rolle: 'Neun Leute und ein Riegel',
  leute: { torunn: person(TO), sprecherin: { name: 'Eine Wartende', rolle: 'Eine von neun vor dem Tor' } },
  anfang: ['erst'],
  knoten: {
    erst: {
      tu: { merke: 'kennt_torunn' },
      z: [['nicken', 'Drei Feuer. So hell war es hier seit dem Herbst nicht.', 'torunn'], ['offen', 'Und das Tor ist auf. Dann gehen wir jetzt hinein.', 'sprecherin'], ['nein', 'Für Euch habe ich es nicht aufgemacht.', 'torunn'], ['reden', 'Bei uns zu Hause weiß jeder, was ich getan habe.', 'sprecherin'], ['ruhig', 'Dort fragt keiner. Mehr will ich nicht.', 'sprecherin'], ['senken', 'Dämonen schicke ich zurück, ohne nachzudenken. Bei Leuten kann ich das nicht.', 'torunn'], ['zeigen', 'Ihr habt die Feuer angezündet. Dann sagt Ihr auch das.', 'torunn']], zu: 'nabe',
    },
    nabe: {
      a: [
        { t: 'Was habt Ihr denn getan?', zu: 'getan', marke: 'getan', einmal: true },
        { t: 'Kam schon einmal jemand vom Hof zurück?', zu: 'zurueck', marke: 'zurueck', einmal: true },
        { t: 'Geht mit der Wache in die Küstenorte, da kennt Euch keiner.', probe: ['wille', 9], dazu: [['Sie hat Euch nichts erzählt', -1, L => L.gesagt('riegel.getan')], ['Sie hat nachgedacht', 1, L => L.gesagt('riegel.zurueck')]], marke: 'orte', gut: 'orte', schlecht: 'sitzen' },
        { t: 'Lasst sie durch. Es ist ihre Entscheidung.', zu: 'durch' },
        { t: 'Das Tor bleibt für sie zu.', zu: 'bleiben' },
      ],
    },
    getan: { z: [['weg', 'Seht Ihr. Ihr fragt.', 'sprecherin']], zu: 'nabe' },
    zurueck: { z: [['nein', 'In elf Wochen kein Einziger.', 'torunn'], ['ruhig', 'Weil es ihnen gut geht. Warum denn sonst.', 'sprecherin']], zu: 'nabe' },
    orte: { tu: folge('w21_orte', 'Neun Leute wollten zum Küstenhof. Du hast sie überredet, es in den Küstenorten zu versuchen.', { xp: 460, taler: 100 }, { stadt: 1 }), z: [['ruhig', 'Und dort weiß wirklich keiner, wer ich bin?', 'sprecherin'], ['reden', 'Netze flicken muss dort jemand. Reden muss er dabei nicht.', 'torunn'], ['nicken', 'Dann gehen wir gleich. Bevor ich es mir überlege.', 'sprecherin']], zu: 'schluss' },
    sitzen: { tu: folge(['w21_bleiben', 'w21_am_feuer'], 'Neun Leute wollten zum Küstenhof. Sie sitzen weiter vor der Sperre, aber jetzt am Feuer.', { xp: 400, taler: 90 }), z: [['nein', 'Küstenorte. Da fragt man am ersten Abend, woher man kommt.', 'sprecherin'], ['weg', 'Wir bleiben hier sitzen. Hier ist es ja jetzt hell.', 'sprecherin'], ['nicken', 'Das ist mehr, als ich in elf Wochen erreicht habe.', 'torunn']], zu: 'schluss' },
    durch: { tu: folge('w21_durch', 'Neun Leute wollten zum Küstenhof. Du hast sie durch das Tor gehen lassen.', { xp: 400, taler: 90 }, { nacht: 1 }), z: [['nicken', L => L.gesagt('riegel.getan') ? 'Danke. Vielleicht erzähle ich es Euch auf dem Rückweg.' : 'Danke. Ihr habt nicht einmal gefragt.', 'sprecherin'], ['senken', 'Neun hinein. Ich schreibe es auf. Einer muss es ja tun.', 'torunn']], zu: 'schluss' },
    bleiben: { tu: folge('w21_bleiben', 'Neun Leute wollten zum Küstenhof. Du hast das Tor für sie zu gelassen.', { xp: 400, taler: 90 }, { stadt: 1 }), z: [['weg', 'Dann warten wir. Das können wir gut.', 'sprecherin'], ['nicken', 'Holz bekommen sie. Erfrieren soll hier keiner, auch nicht aus Trotz.', 'torunn']], zu: 'schluss' },
    schluss: { z: [['ruhig', 'Bleibt noch einen Augenblick, wenn die anderen fort sind.', 'torunn']] },
  },
};

export const GEDANKEN21 = {
  ankunft: 'Schnee. Und eine Wand aus Holz, quer über den ganzen Fjord.',
  dunkel: 'Drei Feuerkörbe da oben, alle kalt. Ich muss hinauf.',
  eis: 'Es knackt unter mir. Auf dem dunklen Eis bleibt man nicht stehen.',
  nass: 'Kalt. Sehr kalt. Nicht noch einmal.',
  wrack: 'Vom Mast aus reicht es bis zum Wehrgang.',
  nase: 'Von der Felsnase komme ich oben an die Wand.',
  ruf: 'Da ruft jemand nach mir. Mit meiner eigenen Stimme.',
  eins: 'Im Schein tauen sie auf. Und die anderen bleiben draußen.',
  zwei: 'Eins fehlt noch.',
  ansturm: 'Sie kommen über das Eis. Ich muss hinunter vor das Tor.',
  klar: 'Das Tor ist auf. Und neun Leute sehen mich an.',
};
// Wer sich mit Dämonen eingelassen hat, hört sie schon hier
export const STIMME21 = 'Du musst nicht da draußen stehen. Komm herein.';
