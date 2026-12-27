// Das Wadi Zahir (zweiter Akt), Insel 11: Aufbruch im Lager, Reise, Yahya, der Wächter der Stiftung und die Karawane.
// ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: die Legion Beelzebubs verdirbt Wasserstellen entlang des
// Wadi Zahir und sät Misstrauen zwischen den Oasen, die Wächter der Stiftungen halten die Brunnen offen (neunte Wacht, „Zur selben Zeit“).
import { wohin } from './rat.js?v=n0.132';

const nach = (L, o) => o[wohin(L) || 'ohne'];
const klar = L => L.merke('w11_brunnen');

// ---------- Insel 1, wenn der erste Akt zu Ende ist: Yahya hat Nachricht aus dem Süden ----------
export const aufbruch = {
  name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit',
  anfang: [[L => L.merke('wadi_zusage'), 'bereit'], [L => L.gesagt('yahya.brief'), 'wieder'], 'brief'],
  knoten: {
    brief: {
      tu: { merke: 'kennt_yahya', stufe: { brunnen: 'gehoert' } },
      z: [['senken', L => nach(L, { rom: 'Ein Schloss ist auch eine Art Feuer. Aber hört zu.', stadt: 'Sie drucken schon. Aber deshalb rufe ich Euch nicht.', weisheit: 'Ich habe die Nacht durch gelesen. Dann kam das hier.', collegium: 'Jost rechnet noch. Lasst ihn. Hier ist etwas anderes.',
        feuer: 'Ich wollte nicht mehr mit Euch reden. Jetzt muss ich.', geteilt: 'Die Tinte ist noch nass. Und schon kommt das hier.', ohne: 'Ohne die Bücher weiß ich weniger, als ich möchte.' })],
      ['anbieten', 'Ein Brief von den Häusern der Weisheit. Aus dem Wadi Zahir.'], ['reden', 'Dort verderben die Brunnen. Einer nach dem anderen.'], ['mahnen', 'Das war kein Sommer. Das war jemand.']],
      zu: 'frage',
    },
    wieder: { z: [['anbieten', 'Der Brief liegt noch hier. Habt Ihr es Euch überlegt?']], zu: 'frage' },
    frage: {
      a: [
        { t: 'Ich komme mit.', zu: 'ja', tu: { merke: 'wadi_zusage', gunst: { yahya: 1 }, chronik: 'Yahya hat einen Brief aus dem Wadi Zahir. Dort verderben die Brunnen.' } },
        { t: 'Wo liegt das?', zu: 'wo', einmal: true },
        { t: 'Hat das mit dem Tor zu tun?', zu: 'tor', einmal: true },
        { t: 'Ich habe hier noch zu tun.', zu: 'spaeter' },
      ],
    },
    wo: { z: [['zeigen', 'Weit im Süden. Über das Meer, und dann landeinwärts.'], ['offen', 'Nehmt etwas gegen die Sonne mit. Und etwas gegen die Fliegen.']], zu: 'frage' },
    tor: { z: [['nein', 'Das weiß ich nicht. Der Brief spricht von Siegeln aus Wachs.'], ['reden', 'Wer Siegel setzt, will, dass etwas zu bleibt. Oder krank.']], zu: 'frage' },
    spaeter: { z: [['nicken', 'Dann bringt es zu Ende. Aber Wasser wartet nicht.']] },
    ja: { z: [['nicken', 'Ich fahre voraus und sage ihnen, dass jemand kommt.'], ['zeigen', 'Am Reisewagen, die Straße hinunter. Sagt Bescheid, wenn Ihr so weit seid.']] },
    bereit: { z: [['zeigen', L => L.merke('besucht_11') ? 'Der Wagen fährt, wann immer Ihr wollt.' : 'Der Wagen steht an der Straße. Ich bin vor Euch dort.']] },
  },
};

// ---------- Reise über die Lore-Karte: { ort, titel, zeilen, ende } je Richtung ----------
export const REISE = {
  'elbfurt-wadi': L => ({
    ort: 'Von der Elbfurt ins Wadi Zahir', titel: 'Nach Süden', zeilen: [
      nach(L, { rom: 'Die Bücher liegen in Rom. Du reist ohne sie.', stadt: 'Hinter dir läuft in der Stadt die Presse.', weisheit: 'Die Bücher sind vor dir aufgebrochen.', collegium: 'Jost hat dir eine Zeichnung mitgegeben. Nur eine.',
        feuer: 'Von den Büchern blieb nur der Geruch.', geteilt: 'Im Wagen liegt eine von vier Abschriften.', ohne: 'Die Bücher blieben im Kloster.' }),
      'Dann das Meer, und dahinter Mersa.', 'Von dort dem trockenen Flussbett nach.'], ende: 'Zweiter Akt',
  }),
  'wadi-elbfurt': L => ({ ort: 'Vom Wadi Zahir an die Elbfurt', titel: 'Nach Norden', zeilen: ['Das Meer liegt jetzt vor dir.', L.merke('akt2_ende') && !L.merke('akt3_ende') ? 'Hinter den Bergen fällt der erste Schnee.' : 'Im Lager brennen noch die Feuer.'], ende: 'Zurück an der Elbfurt' }),
};

// ---------- Insel 11 ----------
export const yahya_wadi = {
  name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit',
  anfang: [[klar, 'danach'], [L => L.gesagt('yahya_wadi.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: 'kennt_yahya', stufe: { brunnen: 'gehoert' } },
      z: [['feierlich', 'Da seid Ihr. Willkommen im Wadi Zahir.'],
        ['reden', L => nach(L, { rom: 'Die Bücher sind weggeschlossen. Also müssen wir selbst nachsehen.', stadt: 'Ein Druck aus der Stadt lag im Wagen. Voller Fehler. Er hilft trotzdem.', weisheit: 'In den Büchern steht etwas von Siegeln. Jetzt sehen wir sie.', collegium: 'Jost hat mir nur die Seiten ohne Zeichnungen gelassen.',
          feuer: 'Ich habe nur noch, was ich im Kopf behalten habe.', geteilt: 'Meine Abschrift habe ich dabei. Auf jeder Seite ist Kerzenwachs.', ohne: 'Ohne die Bücher müssen wir eben hinsehen.' })],
        ['zeigen', 'Der Brunnen liegt hinter der Schlucht. Man riecht ihn früher, als man ihn sieht.']],
      zu: 'nabe',
    },
    wieder: { z: [['anbieten', 'Und? Was habt Ihr gesehen?']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Was ist mit dem Brunnen?', zu: 'brunnen' },
        { t: 'Wer tut so etwas?', zu: 'wer' },
        { t: 'Wie bricht man ein solches Siegel?', zu: 'siegel' },
        { t: 'Wem gehört das Wasser?', zu: 'wem' },
        { t: 'Ich gehe.', zu: 'ende' },
      ],
    },
    brunnen: { z: [['reden', 'Das Wasser steht. Über Nacht wurde es gelb.'], ['senken', 'Wer davon trank, liegt jetzt in der Schlucht. Manche stehen wieder auf.']], zu: 'nabe' },
    wer: { z: [['weg', 'Auf dem Wachs ist eine Krone aus Fliegen.'], ['mahnen', 'So zeichnet die Legion Beelzebubs.'], ['reden', 'Sie stürmt keine Mauer. Sie wartet, bis alle Durst haben.']], zu: 'nabe' },
    siegel: { z: [['haende', 'Es ist Wachs. Schlagt zu.'], ['zeigen', 'Eins hängt oben am Wasserturm, eins liegt auf der Zisterne.'], ['mahnen', 'Das dritte sitzt im Zulauf. Das gibt erst nach, wenn die anderen fort sind.']], zu: 'nabe' },
    wem: { z: [['offen', 'Allen. Eine Stiftung hält ihn offen, für jeden, der vorbeikommt.'], ['senken', 'Jetzt sagt jede Oase, die andere hätte ihn vergiftet.'], ['reden', 'Das ist billiger als ein Heer.']], zu: 'nabe' },
    ende: { z: [['mahnen', 'Trinkt nichts. Auch nicht, wenn es klar aussieht.']] },
    danach: {
      z: [['nicken', 'Hört Ihr das? Es läuft.'], ['haende', L => L.merke('wadi_wachs') ? 'Ich habe das Wachs abgezeichnet. Dieselbe Hand, dreimal.' : 'Hebt ein Stück von dem Wachs auf. Ich will es ansehen.'], ['mahnen', 'Es war der erste Brunnen. Das Wadi ist lang.']],
    },
  },
};

export const waechter = {
  name: 'Wächter des Brunnens', rolle: 'Wächter der Stiftung',
  anfang: [[L => L.merke('w11_bericht'), 'fertig'], [klar, 'danach'], [L => L.gesagt('waechter.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: 'kennt_waechter', stufe: { brunnen: 'gehoert' } },
      z: [['drohen', 'Halt. Dieser Brunnen ist zu.'], ['streng', 'Wer trinkt, stirbt. Wer fragt, will meistens trinken.']],
      a: [
        { t: 'Yahya schickt mich.', wenn: L => L.gesagt('yahya_wadi.erst'), zu: 'yahya' },
        { t: 'Ich will nicht trinken. Ich will die Siegel brechen.', zu: 'siegel' },
        { t: 'Seit wann steht Ihr hier allein?', zu: 'allein' },
      ],
    },
    yahya: { tu: { ruf: { weisheit: 1 } }, z: [['nicken', 'Der mit den Heften. Dann seid Ihr der, der ein Tor geschlossen hat.']], zu: 'nabe' },
    allein: { tu: { ruf: { weisheit: 1 } }, z: [['senken', 'Seit die anderen getrunken haben.'], ['reden', 'Ein Wächter geht nicht, solange der Brunnen steht.']], zu: 'nabe' },
    siegel: { z: [['arme', 'Das haben vor Euch schon zwei gesagt. Sie gehen jetzt unten im Kreis.']], zu: 'nabe' },
    wieder: { z: [['streng', 'Er ist noch immer faul. Ich rieche es bis hier.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Wie komme ich auf den Turm?', zu: 'turm' },
        { t: 'Was ist mit den Fliegen?', zu: 'fliegen' },
        { t: 'Wer war zuletzt hier, bevor es faul wurde?', zu: 'zuletzt', einmal: true },
        { t: 'Lasst mich machen.', zu: 'los' },
      ],
    },
    turm: { z: [['zeigen', 'Hinten am Fels liegen Blöcke. Von dort springt Ihr auf die Wasserrinne.'], ['mahnen', 'Die Rinne hat ein Loch. Seht nicht hinunter.']], zu: 'nabe' },
    fliegen: { z: [['weg', 'Erst summt es. Dann ist die Luft schwarz.'], ['mahnen', 'Bleibt nie stehen, wo es summt.']], zu: 'nabe' },
    zuletzt: { tu: { merke: 'wadi_pilger' }, z: [['reden', 'Pilger. Mit Masken gegen den Staub, sagten sie.'], ['senken', 'Ich habe ihnen noch die Schläuche gefüllt.']], zu: 'nabe' },
    los: { z: [['nicken', 'Dann schlagt das Wachs herunter. Alles.']] },
    danach: {
      tu: { merke: 'kennt_waechter' },
      z: [['senken', 'Es ist klar. Ich habe es nicht mehr geglaubt.'], ['reden', 'Morgen kommen Leute aus zwei Oasen. Beide sagen, es waren die anderen.'], ['offen', 'Was soll ich ihnen sagen?']],
      a: [
        { t: 'Zeigt ihnen das Wachs. Es war keine von beiden.', probe: ['wille', 9], dazu: [['Die Pilger', 1, L => L.merke('wadi_pilger')]], marke: 'wachs_zeigen', gut: 'wachs', schlecht: 'zweifel' },
        { t: 'Erst sollen alle trinken. Dann redet.', zu: 'alle' },
        { t: 'Lasst nur ein, wer sein Messer abgibt.', zu: 'messer' },
      ],
    },
    wachs: { tu: { merke: ['w11_bericht', 'wadi_wachs'], stufe: { brunnen: 'frei' }, ruf: { weisheit: 2 }, geben: { xp: 220, taler: 60 }, chronik: 'Der erste Brunnen im Wadi Zahir ist frei. Zwei Oasen wissen, wer ihn verdorben hat.' }, z: [['nicken', 'Eine Krone aus Fliegen. Das versteht jeder, der einmal hier war.'], ['feierlich', 'Dann hassen sie wenigstens die Richtigen.']], zu: 'fertig' },
    zweifel: { tu: { merke: ['w11_bericht', 'wadi_zweifel'], stufe: { brunnen: 'frei' }, ruf: { weisheit: 1 }, geben: { xp: 180, taler: 60 }, chronik: 'Der erste Brunnen im Wadi Zahir ist frei. Die Oasen trauen einander trotzdem nicht.' }, z: [['nein', 'Wachs kann jeder gießen, werden sie sagen.'], ['nicken', 'Aber trinken werden sie.']], zu: 'fertig' },
    alle: { tu: { merke: ['w11_bericht', 'wadi_alle'], stufe: { brunnen: 'frei' }, ruf: { weisheit: 2 }, geben: { xp: 200, taler: 60 }, chronik: 'Der erste Brunnen im Wadi Zahir ist frei. Alle trinken zuerst und streiten danach.' }, z: [['nicken', 'So steht es auch über dem Tor. Es liest nur keiner mehr.']], zu: 'fertig' },
    messer: { tu: { merke: ['w11_bericht', 'wadi_messer'], stufe: { brunnen: 'frei' }, ruf: { weisheit: 1 }, geben: { xp: 200, taler: 80 }, chronik: 'Der erste Brunnen im Wadi Zahir ist frei. Wer trinken will, legt sein Messer ab.' }, z: [['streng', 'Das wird ein großer Haufen Messer.'], ['nicken', 'Gut. Ich zähle gern.']], zu: 'fertig' },
    fertig: { z: [['zeigen', L => L.merke('wadi_zweifel') ? 'Hinter dem Hof liegen die Palmengärten. Dort zählt man schon die Schläuche.' : 'Hinter dem Hof liegen die Palmengärten. Seht dort nach dem Rechten.']] },
  },
};

export const karawane = {
  name: 'Karawanenführer', rolle: 'Zwischen Mersa und dem Landesinneren',
  anfang: [[L => L.gesagt('karawane.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { z: [['offen', 'Wasser habe ich keins. Alles andere schon.'], ['weg', 'Und meine Tiere gehen keinen Schritt weiter.']], zu: 'nabe' },
    wieder: { z: [['hueften', L => klar(L) ? 'Die Tiere trinken wieder. Fragt nicht, was ich dafür geboten hätte.' : 'Noch da? Gut. Wer umkehrt, kauft nichts.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Zeigt mir, was Ihr habt.', dann: 'markt_wadi', zu: null },
        { t: 'Was hört man auf dem Weg?', zu: 'weg' },
        { t: 'Bringt mich zurück in den Norden.', zu: 'norden' },
        { t: 'Ein andermal.', zu: null },
      ],
    },
    weg: { z: [['reden', 'Früher grüßte man sich am Brunnen. Jetzt zählt man die Schläuche der anderen.'], ['weg', L => klar(L) ? 'Vielleicht wird das ja wieder.' : 'Die Grenzritter suchen, wer es war. Bisher finden sie nur Leute mit Durst.']], zu: 'nabe' },
    norden: { z: [['nicken', 'Über Mersa, mit dem nächsten Schiff. Seid Ihr sicher?']], a: [{ t: 'Ja. Zurück an die Elbfurt.', dann: 'reise_nord', zu: null }, { t: 'Nein, noch nicht.', zu: null }] },
  },
};

// Gedanken des Helden, je einmal
export const GEDANKEN = {
  ankunft: 'Kein Vogel. Und die Fliegen fliegen alle in dieselbe Richtung.',
  rand: 'Drei Siegel. Oben am Turm, drüben auf der Zisterne, unten im Zulauf.',
  schwarm: 'Es summt. Nicht stehen bleiben.',
  eins: 'Das Wasser findet seinen Weg.',
  zwei: 'Bleibt das unten im Hof.',
  klar: 'So sieht Wasser aus. Fast vergessen.',
};
