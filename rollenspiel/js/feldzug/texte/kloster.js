// Texte auf dem Weg zum Kloster und darin (Inseln 2, 3 und 4). ENTWURF, noch nicht geprüft. Aufbau: siehe gespraech.js
const paktiert = L => L.merke('ilka_pakt'), weiss = L => L.merke('kryptaWissen');
const haeretiker = L => L.herkunft === 'nacht' || L.rubrik === 'haeretiker';
const ZIRKEL = ['Schwarzer Zirkel', 1, L => L.bande === 'baphomet'];

export const ilka = {
  name: 'Ilka', rolle: 'Überläuferin der Ersten Nacht',
  anfang: [[weiss, 'wieder'], [L => L.merke('kennt_ilka'), 'nochmal'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: 'kennt_ilka' },
      z: [['arme', 'Ihr seid laut. Selbst die Toten haben Euch gehört.'], ['ruhig', 'Ilka. Von der Ersten Nacht. Ja, von der.'], ['offen', 'Zieht die Waffe, oder hört zu.']],
      a: [
        { t: 'Ich höre.', zu: 'angebot' },
        { t: L => L.bande === 'lilith' ? 'Ich auch. Von der.' : 'Dann kennen wir dieselben Leute.', wenn: haeretiker, tu: L => ({ gunst: { ilka: L.bande === 'lilith' ? 2 : 1 } }), zu: 'gleiche' },
        { t: 'Leute wie Euch hängt man in Rom.', wenn: L => !haeretiker(L), tu: { gunst: { ilka: -1 } }, zu: 'haengen' },
      ],
    },
    gleiche: { z: [['nicken', 'Dann lügt Ihr besser als ich.']], zu: 'angebot' },
    haengen: { z: [['weg', 'Das sagen alle. Danach fragen sie nach dem Weg.']], zu: 'angebot' },
    nochmal: { z: [['arme', 'Ihr schon wieder. Habt Ihr es Euch überlegt?']], zu: 'handel' },
    angebot: { z: [['mahnen', 'Der Zirkel hat jetzt sein eigenes Tor. Das gönnen wir ihm nicht.'], ['zeigen', 'Unter dem Friedhof liegt eine Krypta. Ich kenne das Zeichen für die Pforte.']], zu: 'handel' },
    handel: {
      a: [
        { t: 'Was verlangt Ihr dafür?', zu: 'preis' },
        { t: 'Wir wollen beide, dass es zugeht. Das muss reichen.', probe: ['wille', 8], marke: 'ohne_preis', gut: 'ohne_gut', schlecht: 'ohne_schlecht' },
        { t: 'Verschwindet. Solange ich Euch lasse.', tu: { merke: 'ilka_weg', gunst: { ilka: -2, konrad: 1 }, ruf: { nacht: -1 }, chronik: 'Du hast Ilka fortgeschickt.' }, zu: 'verjagt' },
        { t: 'Ich denke darüber nach.', zu: 'spaeter' },
      ],
    },
    preis: {
      z: [['ruhig', 'Nichts, was Ihr heute spürt.'], ['mahnen', 'Sagt nur, dass Ihr mit mir geht. Laut.']],
      a: [
        { t: 'Ich gehe mit Euch.', wenn: L => !L.schwur('wacht'), tu: { merke: ['kryptaWissen', 'ilka_pakt'], gunst: { ilka: 2, konrad: -2, margarete: -1 }, ruf: { nacht: 2 }, verderbnis: 1, chronik: 'Du hast dich mit Ilka von der Ersten Nacht verbündet.' }, zu: 'pakt' },
        { t: 'Das ist mir zu teuer.', zu: 'zu_teuer' },
        { t: 'Das verbietet mir mein Schwur.', eigen: true, wenn: L => L.schwur('wacht'), zu: 'schwur' },
      ],
    },
    schwur: { z: [['nicken', 'Ein Schwur. Wie viele von Euch haben ihn überlebt?']], zu: 'handel' },
    pakt: { z: [['nicken', 'So schnell geht das.'], ['haende', 'Zwei Striche und ein Kreis. Merkt es Euch.']], zu: 'fragen' },
    zu_teuer: { z: [['arme', 'Dann nehmt die Vordertür. Viel Vergnügen.']], zu: 'handel' },
    ohne_gut: { tu: { merke: 'kryptaWissen', gunst: { ilka: 1 }, chronik: 'Ilka hat dir das Zeichen der Krypta verraten, ohne Preis.' }, z: [['weg', 'Ihr hättet Händler werden sollen.'], ['haende', 'Zwei Striche und ein Kreis. Von mir habt Ihr das nicht.']], zu: 'fragen' },
    ohne_schlecht: { z: [['nein', 'Euch reicht es. Mir nicht.']], zu: 'handel' },
    verjagt: { z: [['offen', 'Wie Ihr wollt.'], ['weg', 'Wenn Ihr gewinnt, hängt Ihr mich sowieso.']] },
    spaeter: { z: [['nicken', 'Denkt schnell. Die Nacht wird nicht besser.']] },
    wieder: { z: [['arme', L => paktiert(L) ? 'Noch hier? Das Zeichen läuft Euch nicht weg. Der Zirkel schon.' : 'Ihr habt, was Ihr wolltet.']], zu: 'fragen' },
    fragen: {
      a: [
        { t: 'Warum helft Ihr mir?', zu: 'warum' },
        { t: 'Was wird aus Euch, wenn es vorbei ist?', einmal: true, zu: 'danach' },
        { t: 'Ihr kennt so eine Phiole.', wenn: L => L.hat('phiole'), zu: 'phiole' },
        { t: 'Ich gehe.', zu: 'ende' },
      ],
    },
    warum: { z: [['ruhig', 'Ihr fürchtet die Hölle. Ich kenne ihre Preise.'], ['mahnen', 'Der Zirkel will über uns stehen. Das will bei uns niemand mehr.']], zu: 'fragen' },
    danach: {
      z: [['senken', 'Dann hängt Ihr mich als Nächstes. Ich weiß.']],
      a: [
        { t: 'Nicht, solange ich dabei bin.', wenn: L => !L.schwur('gnade'), tu: { merke: 'ilka_schutz', gunst: { ilka: 1 } }, zu: 'danach_ja' },
        { t: 'Das entscheide nicht ich.', zu: 'danach_nein' },
        { t: 'Ich lasse niemanden hängen. Auch Euch nicht.', eigen: true, wenn: L => L.schwur('gnade'), tu: { merke: 'ilka_schutz', gunst: { ilka: 2 } }, zu: 'danach_ja' },
      ],
    },
    danach_ja: { z: [['weg', 'Sagt so etwas nicht. Ich könnte es glauben.']], zu: 'fragen' },
    danach_nein: { z: [['nicken', 'Wenigstens lügt Ihr nicht.']], zu: 'fragen' },
    phiole: {
      z: [['haende', 'Ein Geschenk vom Zirkel. Trinkt es, und ein Stück von Euch gehört ihm.']],
      a: [
        { t: 'Nehmt Ihr sie.', tu: { nehmen: 'phiole', merke: 'phiole_ilka', gunst: { ilka: 1 }, ruf: { nacht: 1 }, chronik: 'Ilka hat die Phiole. Sie wollte nicht sagen, wofür.' }, zu: 'phiole_da' },
        { t: 'Ich behalte sie.', zu: 'fragen' },
      ],
    },
    phiole_da: { z: [['nicken', 'Fragt nicht, was ich damit mache.']], zu: 'fragen' },
    ende: { z: [['ruhig', 'Leise, wenn Ihr unten seid.']] },
  },
};

// Die Pforte zur Krypta auf dem Friedhof. Es gibt keine Sackgasse: misslingt die Probe, geht sie trotzdem auf, nur laut
export const pforte = {
  name: 'Du', allein: true, anfang: ['erst'],
  knoten: {
    erst: {
      z: [['', 'Kein Schloss. Nur Zeichen im Stein.', 'du']],
      a: [
        { t: 'Zwei Striche und einen Kreis ziehen', wenn: weiss, zu: 'zeichen' },
        { t: 'Die Zeichen lesen', probe: ['wille', 10], dazu: [['Zeichenkunde', 1, L => L.merke('zeichenkunde')], ['Siegel', 1, L => L.merke('siegel_erkannt')], ['Schriftkunde', 1, L => L.kann('schrift')]], marke: 'lesen', gut: 'gelesen', schlecht: 'laut' },
        { t: 'Die Hand auf den Stein legen', wenn: L => L.verderbnis > 0, zu: 'blut' },
        { t: 'Zurücktreten', zu: null },
      ],
    },
    zeichen: { tu: L => ({ merke: 'kryptaWeg', geben: { xp: 60 }, ruf: { nacht: 1 }, chronik: 'Ilkas Zeichen hat die Krypta geöffnet.' }), z: [['', 'Der Stein gibt nach. Ohne einen Laut.', 'du']] },
    gelesen: { tu: { merke: 'kryptaWeg', geben: { xp: 120 }, chronik: 'Du hast die Zeichen gelesen und die Krypta geöffnet.' }, z: [['', 'Auf. Zu. Fort. Dieses hier heißt „auf“.', 'du']] },
    blut: { tu: { merke: 'kryptaWeg', chronik: 'Die Pforte der Krypta hat dein Blut erkannt.' }, z: [['', 'Der Stein ist warm. Er kennt mich.', 'du']] },
    laut: { tu: { merke: ['kryptaWeg', 'kryptaLaut'], chronik: 'Die Krypta ist offen, und alle darin haben es gehört.' }, z: [['', 'Das war das falsche Zeichen.', 'du'], ['', 'Offen ist sie. Aber das hat da unten jeder gehört.', 'du']] },
  },
};

export const magister = {
  name: 'Der Zirkelmagister', rolle: 'Schwarzer Zirkel', anfang: ['erst'],
  knoten: {
    erst: {
      tu: { merke: 'magister_gesprochen' },
      z: L => L.bande === 'baphomet' ? [['offen', 'Ihr. Wir hatten Euer Bett schon vergeben.'], ['weg', 'Fasst trotzdem nichts an.']] : [['offen', 'Besuch. Fasst nichts an, das meiste ist unersetzlich.'], ['weg', 'Ihr nicht.']],
      a: [
        { t: 'Warum gerade dieses Kloster?', probe: ['wille', 10], dazu: [['Zeichenkunde', 1, L => L.merke('zeichenkunde')], ['Verderbnis', 1, L => L.verderbnis > 0], ZIRKEL], marke: 'warum', gut: 'warum_gut', schlecht: 'warum_schlecht' },
        { t: 'Lauft. Noch könnt Ihr.', probe: ['nah', 10], marke: 'lauft', gut: 'lauft_gut', schlecht: 'lauft_schlecht' },
        { t: L => L.schwur('neugier') && !L.merke('phiole_getrunken') ? 'Ich habe Euer Blut gekostet. Früher einmal.' : 'Ich habe Euer Blut getrunken.', wenn: L => L.verderbnis > 0, zu: 'blut' },
        { t: 'Genug geredet.', dann: 'magister_kampf', zu: null },
      ],
    },
    warum_gut: {
      tu: { merke: 'nicht_zufaellig', geben: { xp: 150 }, gunst: { yahya: 1 }, chronik: 'Der Magister hat sich verraten: Das Tor ist nicht zufällig in diesem Kloster aufgebrochen.' },
      z: [['mahnen', 'Ihr glaubt, das war Zufall? Hier?'], ['feierlich', 'Dieser Ort wurde ausgesucht. Lange vor uns.'], ['nein', 'Das hätte ich nicht sagen sollen.']],
      a: [{ t: 'Ich habe es gehört.', dann: 'magister_offen', zu: null }],
    },
    warum_schlecht: { z: [['nein', 'Ihr versteht nicht einmal die Frage.']], a: [{ t: 'Dann eben anders.', dann: 'magister_kampf', zu: null }] },
    lauft_gut: { tu: { geben: { xp: 80 } }, z: [['senken', 'Ihr meint das ernst.'], ['weg', 'Bleibt zurück! Bleibt, wo Ihr seid!']], a: [{ t: 'Zu spät.', dann: 'magister_angst', zu: null }] },
    lauft_schlecht: { z: [['drohen', 'Vor wem? Vor Euch?']], a: [{ t: 'Vor mir.', dann: 'magister_kampf', zu: null }] },
    blut: { tu: { merke: 'magister_blut' }, z: [['offen', 'Dann gehört Ihr längst zu uns.'], ['anbieten', 'Kommt näher. Lasst Euch ansehen.']], a: [{ t: 'Gern.', dann: 'magister_nah', zu: null }] },
  },
};
