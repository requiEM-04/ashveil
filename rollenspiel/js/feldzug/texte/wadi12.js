// Das Wadi Zahir, Insel 12: die Palmengärten. Zwei Oasen teilen sich einen Kanal und geben einander die Schuld; Maskierte haben die Schieber
// versiegelt. ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js. Aus der Lore: die Legion Beelzebubs verdirbt Wasserstellen und sät
// Misstrauen zwischen den Oasen. Die Oasen haben hier absichtlich keine Namen.
const offen = L => L.merke('w12_gaerten'), fertig = L => L.merke('w12_bericht');
// Wie der Streit am ersten Brunnen ausging (Insel 11, der Wächter)
const brunnen = (L, o) => o[['wachs', 'zweifel', 'alle', 'messer'].find(k => L.merke('wadi_' + k)) || 'ohne'];

export const yahya_garten = {
  name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit',
  anfang: [[fertig, 'fertig'], [L => L.gesagt('yahya_garten.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: 'kennt_yahya', stufe: { gaerten: 'gehoert' } },
      z: [['zeigen', 'Zwei Gärten, ein Kanal. Und beide sind trocken.'], ['senken', 'Der im Westen sagt, der im Osten war es. Der im Osten sagt es andersherum.'], ['reden', 'Seit gestern reden sie nur noch mit mir. Laut.']],
      zu: 'nabe',
    },
    wieder: { z: [['weg', 'Sie zählen wieder ihre Palmen. Beeilt Euch.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Wer von beiden hat recht?', zu: 'recht', einmal: true },
        { t: 'Was hält das Wasser auf?', zu: 'schieber' },
        { t: 'Was ist das dort oben für eine Burg?', zu: 'burg' },
        { t: 'Ich sehe mir die Schieber an.', zu: 'ende' },
      ],
    },
    recht: { z: [['nein', 'Keiner. Auf den Schiebern klebt dasselbe Wachs wie am Brunnen.'], ['senken', 'Ich habe es ihnen gesagt. Jeder nickte und zeigte auf den anderen.']], zu: 'nabe' },
    schieber: { z: [['zeigen', 'Drei Stück. Einer im ummauerten Garten im Westen, einer auf der Rinne im Osten.'], ['mahnen', 'Der große sitzt in der Burg. Den hebt niemand, solange die anderen beiden zu sind.'], ['haende', 'Erst das Wachs herunter. Dann an die Haspel, und nicht loslassen.']], zu: 'nabe' },
    burg: { z: [['offen', 'Ein Speicher. Jede Familie hat dort eine Kammer für ihr Korn, aus beiden Oasen.'], ['weg', 'Seit ein paar Nächten schlafen Leute mit Masken davor.']], zu: 'nabe' },
    ende: { z: [['mahnen', 'Das erste Wasser ist trüb. Lasst es laufen, es ist nur Staub.']] },
    fertig: {
      z: [['nicken', L => L.merke('w12_streit') ? 'Sie streiten noch. Aber jetzt mit nassen Füßen.' : 'Hört Ihr das Rad? Es war drei Wochen still.'], ['zeigen', 'Der mit der Maske ist hinter der Burg die Schlucht hinauf. Dort liegt die Quelle.'], ['reden', 'Ich suche uns jemanden, der den Weg kennt.']],
    },
  },
};

export const gaertner_west = {
  name: 'Gärtner aus dem Westen', rolle: 'Er bewacht, was von seinen Palmen übrig ist',
  anfang: [[fertig, 'danach'], [L => L.gesagt('gaertner_west.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { stufe: { gaerten: 'gehoert' } },
      z: [['drohen', 'Bleibt auf meiner Seite. Der da drüben wirft mit Steinen.'],
        ['reden', L => brunnen(L, { wachs: 'Am Brunnen gab es Wachs zu sehen, heißt es. Gut. Und wer hat es bezahlt?', zweifel: 'Vom Brunnen hört man, es war Wachs. Wachs kann jeder gießen.', alle: 'Am Brunnen haben die von drüben vor uns getrunken. Vor uns!', messer: 'Mein Messer liegt am Brunnen. Seins auch. Darum die Steine.', ohne: 'Kommt Ihr vom Brunnen? Dann habt Ihr sicher schon seine Lügen gehört.' })]],
      zu: 'nabe',
    },
    wieder: { z: [['arme', 'Immer noch trocken. Er grinst schon.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Was ist hier passiert?', zu: 'was', einmal: true },
        { t: 'Wie komme ich in Euren Garten?', zu: 'rein' },
        { t: 'Habt Ihr Leute mit Masken gesehen?', zu: 'masken' },
        { t: 'Lasst die Steine liegen.', zu: 'ende' },
      ],
    },
    was: { z: [['reden', 'Abends lief das Wasser noch. Morgens lagen Fische im Kanal.'], ['drohen', 'Und wer stand am Teiler und zählte meine Palmen? Der da!']], zu: 'nabe' },
    rein: { z: [['weg', 'Die Tür ist von innen verrammelt. Das waren nicht wir.'], ['zeigen', 'Am Kanal liegt eine Palme schräg auf der Mauer. Mein Sohn läuft da einfach hinauf.']], zu: 'nabe' },
    masken: { tu: { merke: 'wadi_weg' }, z: [['weg', 'Pilger. Sie haben nach dem Weg zum Wasser gefragt.'], ['senken', 'Ich habe ihn gezeigt. Man zeigt Pilgern das Wasser.'], ['mahnen', 'Das muss der da drüben nicht wissen.']], zu: 'nabe' },
    ende: { z: [['hueften', 'Wenn das Wasser kommt. Vorher nicht.']] },
    danach: { z: [['nicken', L => L.merke('w12_wache') ? 'Heute Nacht wache ich mit ihm. Er schnarcht im Stehen.' : L.merke('w12_schuld') ? 'Wir haben beide geredet. Es war schrecklich. Jetzt ist es besser.' : L.merke('w12_streit') ? 'Es läuft. Aber ich zähle trotzdem mit.' : 'Es läuft. Ich habe heute noch nicht zu ihm hinübergesehen.']] },
  },
};

export const gaertner_ost = {
  name: 'Gärtner aus dem Osten', rolle: 'Er hütet das Wasserrad',
  anfang: [[fertig, 'danach'], [L => L.gesagt('gaertner_ost.erst'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: { stufe: { gaerten: 'gehoert' } },
      z: [['streng', 'Habt Ihr mit dem da geredet? Dann wascht Euch die Ohren. Ach nein. Womit denn.'],
        ['reden', L => brunnen(L, { wachs: 'Das Wachs vom Brunnen habe ich gesehen. Ich glaube es. Er nicht.', zweifel: 'Am Brunnen glaubt keiner dem anderen. Warum sollte ich damit anfangen?', alle: 'Am Brunnen haben wir alle zugleich getrunken. Das war ein guter Tag. Einer.', messer: 'Sie haben mir am Brunnen das Messer abgenommen. Ich schneide Datteln mit den Zähnen.', ohne: 'Mein Rad steht. Mehr muss ich nicht wissen.' })]],
      zu: 'nabe',
    },
    wieder: { z: [['senken', 'Hört Ihr das? Nein. Genau das meine ich.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Seit wann steht das Rad?', zu: 'rad', einmal: true },
        { t: 'Wie komme ich auf die Rinne?', zu: 'rinne' },
        { t: 'Habt Ihr Leute mit Masken gesehen?', zu: 'masken' },
        { t: 'Es wird sich wieder drehen.', zu: 'ende' },
      ],
    },
    rad: { z: [['reden', 'Drei Wochen. Vorher stand es ein einziges Mal, da kam mein Großvater zur Welt.'], ['weg', 'Und drüben stehen die Palmen gerade wie Kerzen. Das soll Zufall sein?']], zu: 'nabe' },
    rinne: { z: [['zeigen', 'Am Rad steht noch das Gerüst. Drei Bretter hoch, dann auf die Rinne.'], ['mahnen', 'Oben ist sie so breit wie Eure Schultern. Geht wie eine Katze, nicht wie ein Held.']], zu: 'nabe' },
    masken: { tu: { merke: 'wadi_lohn' }, z: [['senken', 'Sie wollten eine Nacht im Speicher schlafen. Sie haben gut bezahlt.'], ['weg', 'Aus einer Nacht wurden viele. Ich habe es ihm nicht gesagt.'], ['mahnen', 'Ihr sagt es ihm auch nicht.']], zu: 'nabe' },
    ende: { z: [['nicken', 'Dann höre ich es. Bis dahin höre ich nur ihn.']] },
    danach: { z: [['nicken', L => L.merke('w12_wache') ? 'Wir wachen zusammen. Er redet die ganze Nacht.' : L.merke('w12_schuld') ? 'Das Geld von den Maskierten liegt jetzt im Speicher. Für neue Bretter.' : 'Sie dreht sich wieder, die alte Dame. Hört nur.']] },
  },
};

// ---------- Am Teiler, wenn das Wasser läuft: der Held entscheidet, wie es geteilt wird ----------
export const teiler = {
  name: 'Am Wasserteiler', rolle: 'Zwei Gärten, ein Kanal', 
  leute: { yahya_wadi: { name: 'Yahya ibn Rashid', rolle: 'Übersetzer der Häuser der Weisheit' }, gaertner_west: { name: 'Gärtner aus dem Westen', rolle: 'Palmengärten' }, gaertner_ost: { name: 'Gärtner aus dem Osten', rolle: 'Palmengärten' } },
  anfang: ['anfang'],
  knoten: {
    anfang: {
      z: [['nicken', 'Es läuft. Und keine drei Atemzüge später …', 'yahya_wadi'], ['drohen', 'Links läuft mehr! Seht hin!', 'gaertner_ost'], ['drohen', 'Rechts läuft mehr, du blinder Esel!', 'gaertner_west'], ['offen', 'Auf mich hören sie nicht mehr. Versucht Ihr es.', 'yahya_wadi']],
      a: [
        { t: 'Seht Euch diese Maske an. Es war keiner von Euch.', zu: 'maske' },
        { t: 'Halb und halb. Dafür steht der Teiler da.', zu: 'halb' },
        { t: 'Ab heute haltet Ihr zusammen Wache.', zu: 'wache' },
        { t: 'Ihr habt sie beide hereingelassen. Beide.', wenn: L => L.merke('wadi_weg', 'wadi_lohn'), zu: 'schuld' },
        { t: 'Schwört auf das Wasser, dass Ihr es nicht wart.', probe: ['wille', 9], dazu: [['Das Wachs vom Brunnen', 1, L => L.merke('wadi_wachs')]], marke: 'eid', gut: 'eid', schlecht: 'streit' },
      ],
    },
    maske: {
      tu: { merke: ['w12_bericht', 'w12_maske'], stufe: { gaerten: 'frei' }, ruf: { weisheit: 1 }, geben: { xp: 240, taler: 70 }, chronik: 'In den Palmengärten läuft das Wasser. Eine Maske hat zwei Oasen gezeigt, wer es gestohlen hat.' },
      z: [['senken', 'So eine trug der Pilger, dem ich …', 'gaertner_west'], ['weg', 'Der hat auch bei mir …', 'gaertner_ost'], ['nicken', 'Seht Ihr. Jetzt schweigen sie. Das ist ein Anfang.', 'yahya_wadi']], zu: 'schluss',
    },
    halb: {
      tu: { merke: ['w12_bericht', 'w12_halb'], stufe: { gaerten: 'frei' }, ruf: { weisheit: 1 }, geben: { xp: 220, taler: 90 }, chronik: 'In den Palmengärten läuft das Wasser wieder, zur Hälfte nach Westen und zur Hälfte nach Osten.' },
      z: [['hueften', 'Acht Platten, vier und vier. Das habe ich schon immer gesagt.', 'gaertner_ost'], ['arme', 'Das habe ich gesagt!', 'gaertner_west'], ['reden', 'Sie sind sich einig. Sagt es ihnen nicht.', 'yahya_wadi']], zu: 'schluss',
    },
    wache: {
      tu: { merke: ['w12_bericht', 'w12_wache'], stufe: { gaerten: 'frei' }, ruf: { weisheit: 2 }, geben: { xp: 240, taler: 60 }, chronik: 'In den Palmengärten läuft das Wasser. Zwei Gärtner halten seitdem gemeinsam Wache am großen Schieber.' },
      z: [['nein', 'Mit dem? Die ganze Nacht?', 'gaertner_ost'], ['weg', 'Er schläft doch sofort ein.', 'gaertner_west'], ['feierlich', 'Einer schläft, einer wacht. So hält man einen Schieber.', 'yahya_wadi']], zu: 'schluss',
    },
    schuld: {
      tu: { merke: ['w12_bericht', 'w12_schuld'], stufe: { gaerten: 'frei' }, ruf: { weisheit: 2 }, geben: { xp: 280, taler: 80 }, chronik: 'In den Palmengärten läuft das Wasser. Zwei Gärtner haben zugegeben, dass sie den Maskierten geholfen haben.' },
      z: [['senken', 'Ich habe ihnen den Weg gezeigt.', 'gaertner_west'], ['senken', 'Und ich habe ihr Geld genommen.', 'gaertner_ost'], ['ruhig', 'Du auch?', 'gaertner_west'], ['nicken', 'So klingt ein Frieden. Man erkennt ihn nur nicht gleich.', 'yahya_wadi']], zu: 'schluss',
    },
    eid: {
      tu: { merke: ['w12_bericht', 'w12_eid'], stufe: { gaerten: 'frei' }, ruf: { weisheit: 2 }, geben: { xp: 260, taler: 70 }, chronik: 'In den Palmengärten läuft das Wasser. Beide Oasen haben auf das Wasser geschworen.' },
      z: [['feierlich', 'Bei dem Wasser, das meine Kinder trinken.', 'gaertner_west'], ['feierlich', 'Bei dem Wasser, das mein Rad dreht.', 'gaertner_ost'], ['senken', 'Wer hier falsch schwört, trinkt nie wieder ruhig. Sie wissen das.', 'yahya_wadi']], zu: 'schluss',
    },
    streit: {
      tu: { merke: ['w12_bericht', 'w12_streit'], stufe: { gaerten: 'frei' }, geben: { xp: 200, taler: 60 }, chronik: 'In den Palmengärten läuft das Wasser. Gestritten wird dort immer noch.' },
      z: [['drohen', 'Schwören? Vor dem? Der schwört auch auf Sand.', 'gaertner_ost'], ['weg', 'Lasst sie. Sie haben Wasser. Der Rest dauert länger.', 'yahya_wadi']], zu: 'schluss',
    },
    schluss: { z: [['mahnen', 'Einer der Maskierten ist entkommen. Hinter der Burg hinauf, in die Schluchten.', 'yahya_wadi'], ['reden', 'Dort liegt die Quelle. Und jetzt wissen sie, dass jemand kommt.', 'yahya_wadi']] },
  },
};

// Gedanken des Helden, je einmal
export const GEDANKEN12 = {
  ankunft: 'So viel Grün. Und nirgends ein Tropfen Wasser.',
  hof: 'Die Tür ist verrammelt. Die Palme nicht.',
  rad: 'Das Rad steht. Vom Gerüst käme man auf die Rinne.',
  haspel: 'Das Brett klemmt noch. An der Haspel geht es.',
  eins: 'Erst kommt der Staub. Dann das Wasser.',
  zwei: 'Beide Gärten sind offen. Jetzt die Burg.',
  dach: 'Auf den Dächern stehen Leute. Sie sehen nur zu.',
  klar: 'Fünf Masken lagen auf dem Pflaster. Eine fehlt.',
};
