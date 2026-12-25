// Das Wadi Zahir, Insel 14: das Hospiz von Safra. Die Maskierten kamen als Pfleger und brachten jeden Abend frisches Wasser. ENTWURF, noch nicht
// geprüft. Aufbau: siehe gespraech.js. Aus der Lore: die Stiftungen halten Hospize, das Hospiz von Safra bewahrt das Fragment eines alten Schreins,
// in dessen Nähe manche Besessene unsicher werden; in der Nähe steht die Brücke von Safra. Die Vorsteherin hat hier absichtlich keinen Namen.
const fertig = L => L.merke('w14_bericht'), saal = L => L.merke('w14_hospiz_saal'), hof = L => L.merke('w14_hospiz_hof');

export const vorsteherin = {
  name: 'Die Vorsteherin', rolle: 'Hospiz von Safra',
  anfang: [[L => fertig(L) && L.gesagt('vorsteherin.fertig') && L.verderbnis > 0 && !L.merke('hospiz_ruhe'), 'krank'], [fertig, 'fertig'], [saal, 'saal'], [hof, 'hof'], [L => L.gesagt('vorsteherin.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { stufe: { hospiz: 'gehoert' } },
      z: [['senken', 'Das Tor ist zu. Von innen. In diesem Haus wurde noch nie abgeschlossen.'], ['zeigen', 'Dahinter liegen achtunddreißig Kranke. Und die Leute, die sie pflegen wollten.']], zu: 'nabe',
    },
    wieder: { z: [['weg', 'Ich höre sie nicht mehr. Sonst höre ich immer jemanden.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Was haben die Kranken getrunken?', zu: 'wasser', einmal: true },
        { t: 'Warum ist es drinnen dunkel?', zu: 'dunkel' },
        { t: 'Wie komme ich hinein?', zu: 'weg' },
        { t: 'Ich hole sie heraus.', zu: 'ende' },
      ],
    },
    wasser: { z: [['reden', 'Frisches Wasser, sagten sie. Unser Träger holte es jeden Abend mit ihnen.'], ['senken', 'Er trank immer als Erster. Damit die anderen keine Angst haben.']], zu: 'nabe' },
    dunkel: { z: [['senken', 'Sie haben die vier Leuchter im Saal gelöscht. Im Licht sitzen die Fliegen still.'], ['mahnen', 'Im Dunkeln nicht. Bleibt unter einem Leuchter stehen, bis er brennt.']], zu: 'nabe' },
    weg: { z: [['zeigen', 'Links ums Haus steht ein Karren am Schuppen. Von dort kommt man auf die Dächer.'], ['reden', 'Am Lichtschacht müsst Ihr springen. Dahinter führt die Treppe hinunter zum Saal.'], ['weg', 'Ich habe die Kinder dort oben immer ausgeschimpft.']], zu: 'nabe' },
    ende: { z: [['mahnen', 'Im Hof sitzt unser Wasserträger. Er war der Freundlichste im ganzen Haus.'], ['senken', 'Denkt daran, wenn er vor Euch steht.']] },
    saal: { z: [['nicken', 'Es brennt wieder Licht. Ich sehe es unter dem Tor.'], ['senken', 'Jetzt fehlt nur noch der Hof.']] },
    hof: { z: [['senken', 'Im Hof ist es still geworden. Ihr müsst mir nichts erzählen.'], ['mahnen', 'Aber der Saal ist noch dunkel.']] },
    // Verderbnis: hier geht eine Stufe weg, solange das Bruchstück im Haus ist
    krank: {
      z: [['senken', 'Zeigt mir Eure Hände. Das ist kein Schmutz.']],
      a: [
        { t: 'Könnt Ihr das heilen?', wenn: L => !L.merke('w14_mitgenommen'), tu: { merke: 'hospiz_ruhe', verderbnis: -1, heilen: true, chronik: 'Eine Nacht im Hospiz von Safra. Das Schwarz in deinen Adern ist blasser geworden.' }, zu: 'ruhe' },
        { t: 'Könnt Ihr das heilen?', wenn: L => L.merke('w14_mitgenommen'), zu: 'ohne' },
        { t: 'Es geht schon.', zu: 'geht' },
      ],
    },
    ruhe: { z: [['zeigen', 'Das Bett unter dem zweiten Leuchter. Eine Nacht.'], ['nicken', 'Es ist blasser geworden. Ihr habt im Schlaf gezählt. Rückwärts.']] },
    ohne: { z: [['senken', 'Mit dem Bruchstück vielleicht. Das habt Ihr in der Tasche.'], ['ruhig', 'In der Tasche hilft es nicht. Es braucht ein Haus, in dem geschlafen wird.']] },
    geht: { z: [['nicken', 'Das sagen hier alle, die liegen.']] },
    fertig: {
      tu: {}, z: [['nicken', 'Achtunddreißig. Ich habe zweimal gezählt.'], ['reden', L => L.merke('w14_mitgenommen') ? 'Bringt es zurück, wenn Ihr könnt. Wenn nicht, bringt Euch zurück.' : L.merke('w14_versteckt') ? 'Fragt mich nicht, wo es ist. Ich habe geübt, dumm zu schauen.' : 'Es liegt jetzt mitten im Saal. Heute Nacht hat keiner geschrien.'], ['weg', 'Das Wasser hole ich vorerst selbst.']],
    },
  },
};

export const yahya_hospiz = {
  name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit',
  anfang: [[fertig, 'fertig'], [L => L.gesagt('yahya_hospiz.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { tu: { merke: 'kennt_yahya', stufe: { hospiz: 'gehoert' } }, z: [['reden', 'Ich habe geklopft. Erst höflich, dann mit dem Fuß.'], ['weg', 'Sprecht mit der Vorsteherin. Sie kennt jeden Stein hier.']], zu: 'nabe' },
    wieder: { z: [['senken', 'Mein Fuß tut noch weh.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Was ist das für ein Haus?', zu: 'haus', einmal: true },
        { t: 'Was wollen die Leute mit den Masken hier?', zu: 'masken' },
        { t: 'Wo ist unser Gefangener?', zu: 'gefangener', wenn: L => L.merke('w13_fuehrt') },
        { t: 'Bleibt bei ihr.', zu: 'ende' },
      ],
    },
    haus: { z: [['offen', 'Eine Stiftung. Wer krank ist, bekommt ein Bett. Niemand fragt, wo er geboren ist.'], ['ruhig', 'Ich kenne es aus drei Büchern. In allen dreien ist es lauter.']], zu: 'nabe' },
    masken: { z: [['reden', 'Unter der großen Kuppel liegt ein Stück von einem alten Schrein.'], ['senken', 'Besessene gehen nicht gern daran vorbei. Vielleicht soll es deshalb verschwinden.'], ['weg', 'Ich glaube an Bücher. Aber ich frage inzwischen vorsichtiger.']], zu: 'nabe' },
    gefangener: { z: [['zeigen', 'Er sitzt im Schatten und zählt Schritte. Er ist bei viertausend.'], ['ruhig', 'Hier will er nicht hinein. Er kennt das Wasser, das sie gebracht haben.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Sie bleibt eher bei mir. Ich halte die Leiter, falls jemand eine findet.']] },
    fertig: { z: [['zeigen', 'Nach Osten führt die Straße zur Brücke von Safra. Dahinter liegt die Quelle.'], ['senken', L => L.merke('w14_mitgenommen') ? 'Haltet das Bruchstück warm. Nein, ich weiß auch nicht, warum ich das sage.' : 'Der Himmel dort drüben gefällt mir nicht. Er ist zu gelb.']] },
  },
};

// ---------- In der Kammer unter der großen Kuppel: Was wird aus dem Bruchstück des Schreins? ----------
const folge = (merke, chronik, geben, ruf = 1) => ({ merke: ['w14_bericht'].concat(merke), stufe: { hospiz: 'frei' }, ...(ruf ? { ruf: { weisheit: ruf } } : {}), geben, chronik });
export const schrein = {
  name: 'In der Kammer', rolle: 'Unter der großen Kuppel',
  leute: { yahya_wadi: { name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit' }, vorsteherin: { name: 'Die Vorsteherin', rolle: 'Hospiz von Safra' } },
  anfang: ['erst'],
  knoten: {
    erst: {
      z: [['zeigen', 'Jedes Zimmer haben sie durchwühlt. Nur vor dieser Tür sind sie stehen geblieben.', 'vorsteherin'], ['ruhig', 'Die Tür war nicht einmal abgeschlossen.', 'yahya_wadi'], ['senken', 'Der Träger stand jeden Abend davor. Dann wurde er für eine Weile still.', 'vorsteherin'], ['offen', 'Ihr habt das Haus befreit. Ich höre auf Euch. Wohin damit?', 'vorsteherin']], zu: 'nabe',
    },
    nabe: {
      a: [
        { t: 'Was ist das für ein Stück?', zu: 'was', einmal: true, marke: 'was' },
        { t: 'Ein Splitter genügt mir. Darf ich?', wenn: L => L.gesagt('schrein.was'), probe: ['bew', 9], marke: 'splitter', gut: 'geteilt', schlecht: 'riss' },
        { t: 'Ich nehme es mit zur Brücke.', zu: 'mit' },
        { t: 'Es bleibt bei den Kranken.', zu: 'bleibt' },
        { t: 'Versteckt es. Sagt niemandem, wo. Auch mir nicht.', zu: 'versteckt' },
      ],
    },
    was: { z: [['reden', 'Die Ecke eines Schreins. Älter als das Haus. Den Rest kennt keiner mehr.', 'vorsteherin'], ['senken', 'Es heilt niemanden. Aber wer hier schläft, schläft ruhiger.', 'vorsteherin'], ['reden', 'Drei Bücher erwähnen es. Jedes behauptet etwas anderes, und alle drei sehr sicher.', 'yahya_wadi']], zu: 'nabe' },
    riss: { z: [['nein', 'Nein. Hört Ihr das Knirschen? Hände weg.', 'vorsteherin'], ['ruhig', 'Es ist noch ganz. Atmet aus.', 'yahya_wadi']], zu: 'nabe' },
    geteilt: { tu: folge(['w14_geblieben', 'w14_splitter'], 'Im Hospiz von Safra brennt wieder Licht. Das Bruchstück des Schreins blieb bei den Kranken, ein Splitter davon ging mit.', { xp: 340, taler: 80 }, 2), z: [['offen', 'Ein sauberer Bruch. So groß wie ein Fingernagel.', 'yahya_wadi'], ['nicken', 'Dann hat es jetzt zwei Aufgaben.', 'vorsteherin']], zu: 'schluss' },
    mit: { tu: folge('w14_mitgenommen', 'Im Hospiz von Safra brennt wieder Licht. Das Bruchstück des Schreins ging mit zur Brücke.', { xp: 300, taler: 80 }), z: [['senken', 'Dann schlafen wir ein paar Nächte schlechter. Das können wir.', 'vorsteherin'], ['mahnen', 'Bringt es zurück.', 'vorsteherin']], zu: 'schluss' },
    bleibt: { tu: folge('w14_geblieben', 'Im Hospiz von Safra brennt wieder Licht. Das Bruchstück des Schreins steht jetzt mitten im Krankensaal.', { xp: 320, taler: 80, trank: 1 }, 2), z: [['nicken', 'Mitten in den Saal, unter den zweiten Leuchter. Danke.', 'vorsteherin'], ['reden', 'Nehmt das hier dafür. Es schmeckt furchtbar und hilft.', 'vorsteherin']], zu: 'schluss' },
    versteckt: { tu: folge('w14_versteckt', 'Im Hospiz von Safra brennt wieder Licht. Wo das Bruchstück des Schreins liegt, weiß nur noch eine.', { xp: 300, taler: 110 }), z: [['nicken', 'Ich kenne einen Ort. Dort sucht keiner freiwillig.', 'vorsteherin'], ['ruhig', 'Ich will es auch nicht wissen. Fast nicht.', 'yahya_wadi']], zu: 'schluss' },
    schluss: { z: [['mahnen', 'Einer von ihnen kam nie ins Haus. Er stand nachts drüben auf der Brücke und wartete.', 'vorsteherin'], ['ruhig', L => L.merke('w13_bericht') ? 'Der ohne Gesicht unter der Maske. Wir hören jetzt zum zweiten Mal von ihm.' : 'Dann hat er uns kommen sehen.', 'yahya_wadi'], ['zeigen', 'Die Straße nach Osten ist frei.', 'yahya_wadi']] },
  },
};

// Am Weg zur Brücke: der Bruder des Karawanenführers von Insel 11. Er führt Waren des Südens (sachen.js, markt: 'sueden')
const frei = L => L.merke('w15_bericht');
export const bruder = {
  name: 'Der Bruder des Karawanenführers', rolle: 'Er war zuerst da, sagt er',
  anfang: [[L => L.gesagt('bruder.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: { z: [['offen', L => L.gesagt('karawane.erst') ? 'Ihr kommt von meinem Bruder! Er verkauft alles, was ich nicht haben wollte.' : 'Seht Ihr am ersten Brunnen einen Händler, ist das mein Bruder. Kauft nichts bei ihm.'], ['anbieten', 'Das Gute habe ich.']], zu: 'nabe' },
    wieder: { z: [['anbieten', L => frei(L) ? 'Die Brücke ist frei, höre ich. Einen Tag noch. Hier zahlen sie gerade so gut.' : fertig(L) ? 'Klares Wasser im Hospiz! Jetzt feilschen die Leute wieder. Ein gutes Zeichen.' : 'Alles noch da. Leider.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Zeigt mir das Gute.', dann: 'markt_sueden', zu: null },
        { t: 'Euer Bruder war billiger.', wenn: L => !L.merke('w14_feilschen_gut'), probe: ['wille', 9], marke: 'feilschen', gut: 'billiger', schlecht: 'teurer' },
        { t: 'Warum steht Ihr hier?', wenn: L => !frei(L), zu: 'warum' },
        { t: 'Bringt mich zurück in den Norden.', wenn: frei, zu: 'norden' },
        { t: 'Ein andermal.', zu: null },
      ],   // höchstens vier, sonst passt es am Handy quer nicht ins Bild
    },
    billiger: { tu: { merke: 'w14_feilschen_gut' }, z: [['nein', 'Mein Bruder? Niemals. Niemand ist billiger als ich.'], ['nicken', 'Ab jetzt.']], zu: 'nabe' },
    teurer: { tu: { merke: 'w14_feilschen_schlecht' }, z: [['arme', 'Dann hat er Euch Sand verkauft. Bei mir kostet gute Ware ab jetzt auch gutes Geld.']], zu: 'nabe' },
    warum: { z: [['zeigen', 'Dort drüben liegt die Brücke von Safra. Seit Tagen steht dort eine Wand aus Sand.'], ['weg', 'Und nachts tönt es. Drei Hörner. Ich zähle mit, wenn ich nicht schlafen kann.']], a: [{ t: 'Ich sehe mir das an.', zu: 'nabe' }, { t: 'Dann bringt mich zurück in den Norden.', zu: 'norden' }] },
    norden: { z: [['nicken', 'Meine Leute bringen Euch nach Mersa, von dort geht ein Schiff. Seid Ihr sicher?']], a: [{ t: 'Ja. Zurück an die Elbfurt.', dann: 'reise_nord', zu: null }, { t: 'Nein, noch nicht.', zu: null }] },
  },
};

// Gedanken des Helden, je einmal
export const GEDANKEN14 = {
  ankunft: 'Weiße Mauern, eine Kuppel. Und niemand am Tor.',
  dach: 'Von hier oben sieht man in den Hof. Da hockt etwas.',
  schacht: 'Ein Schacht. Mit Anlauf komme ich hinüber.',
  unten: 'Da unten stapelt sich Brennholz. Da komme ich wieder hinauf.',
  dunkel: 'Es summt. Von allen Seiten.',
  eins: 'Im Licht lassen sie mich in Ruhe.',
  hell: 'Vier Leuchter. Und achtunddreißig Betten.',
  traeger: 'Der Eimer ist noch voll. Er hat ihn bis zuletzt getragen.',
  klar: 'Das Wasser wird klar. Unter der großen Kuppel ist eine Tür aufgegangen.',
};
