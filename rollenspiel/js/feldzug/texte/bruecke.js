// Texte auf der Brücke und in der Vorstadt (Inseln 8 und 9). ENTWURF, noch nicht von Toto geprüft. Aufbau: siehe gespraech.js
const HEER = { merke: ['bruecke_heer', 'bruecke_klar'], gunst: { konrad: 1, margarete: -1 }, ruf: { rom: 2, stadt: -1 }, stufe: { bruecke: 'halten' }, chronik: 'Auf dein Wort hält das Heer die Brücke allein.' };
const STADT = { merke: ['bruecke_stadt', 'bruecke_klar'], gunst: { margarete: 1, konrad: -1 }, ruf: { stadt: 2, rom: -1 }, stufe: { bruecke: 'halten' }, chronik: 'Auf dein Wort hält die Stadtwache die Brücke allein.' };
const AUF = { merke: ['bruecke_auf', 'bruecke_klar', 'bruecke_fertig'], gunst: { konrad: -2, margarete: -2 }, ruf: { rom: -1, stadt: -1 }, stufe: { bruecke: 'verloren' }, chronik: 'Du hast die Brücke aufgegeben. Die Toten sind in der Vorstadt.' };
const BEIDE = { merke: ['bruecke_zusammen', 'bruecke_klar'], gunst: { konrad: 1, margarete: 1 }, ruf: { rom: 1, stadt: 1 }, stufe: { bruecke: 'halten' }, geben: { xp: 150 }, chronik: 'Heer und Stadtwache halten die Brücke zusammen.' };

const KRIEG = ['Kriegshandwerk', 1, L => L.kann('krieg')];

export const bruecke = {
  name: 'Der Rottmeister', rolle: 'Belagerungsheer',
  leute: { rottmeister: { name: 'Der Rottmeister', rolle: 'Belagerungsheer' }, wachtmeister: { name: 'Der Wachtmeister', rolle: 'Stadtwache' } },
  anfang: [[L => L.merke('bruecke_fertig'), 'danach'], [L => L.merke('bruecke_klar'), 'warten'], [L => L.gesagt('bruecke.erst'), 'nochmal'], 'erst'],
  knoten: {
    erst: {
      z: [['drohen', 'Keinen Schritt weiter, oder ich lasse schießen!', 'wachtmeister'], ['offen', 'Auf uns? Oder auf die Toten hinter Euch?', 'rottmeister'],
        ['zeigen', 'Einer von uns muss von der Brücke. Sie kommen.', 'wachtmeister'], ['streng', 'Ihr da. Sagt Ihr es ihm.', 'rottmeister']], zu: 'wahl',
    },
    nochmal: { z: [['streng', 'Wir haben keine Zeit. Wer hält die Brücke?', 'rottmeister']], zu: 'wahl' },
    wahl: {
      a: [
        { t: 'Ihr haltet sie zusammen. Oder gar nicht.', probe: ['wille', 9], dazu: [['Ruf', 1, L => L.ruf('rom') >= 2 || L.ruf('stadt') >= 2], KRIEG], marke: 'zusammen', gut: 'beide', schlecht: 'streit' },
        { t: L => L.schwur('zorn') ? 'Maul halten. Beide. Und stehen bleiben.' : 'Wer jetzt geht, den werfe ich in den Fluss.', probe: ['nah', 9], dazu: [KRIEG], marke: 'drohung', gut: 'beide_angst', schlecht: 'streit' },
        { t: 'Das Heer hält die Brücke.', tu: HEER, zu: 'heer' },
        { t: 'Die Stadt hält die Brücke.', tu: STADT, zu: 'stadt' },
        { t: 'Gebt sie auf. Rettet Eure Leute.', tu: AUF, zu: 'auf' },
      ],
    },
    beide: { tu: BEIDE, z: [['weg', 'Links wir, rechts ihr. Und keiner schießt zu früh.', 'wachtmeister'], ['nicken', 'Das Klügste, was heute einer gesagt hat.', 'rottmeister']] },
    beide_angst: { tu: BEIDE, z: [['senken', 'Schon gut. Schon gut!', 'wachtmeister'], ['nicken', 'Den will ich lieber neben mir als vor mir.', 'rottmeister']] },
    streit: {
      z: [['nein', 'Schöne Worte. Ich traue ihm trotzdem nicht.', 'wachtmeister'], ['arme', 'Einer muss weichen. Sagt Ihr, wer.', 'rottmeister']], zu: 'wahl',
    },
    heer: { z: [['senken', 'Dann seht zu, wie Ihr sie haltet.', 'wachtmeister'], ['streng', 'Schließt auf! Die Brücke gehört uns.', 'rottmeister']] },
    stadt: { z: [['weg', 'Wenn sie fällt, war es nicht meine Schuld.', 'rottmeister'], ['nicken', 'Sie fällt nicht. Es ist unsere.', 'wachtmeister']] },
    auf: { z: [['senken', 'Dann gnade Gott der Vorstadt.', 'wachtmeister'], ['weg', 'Rückzug! Alle von der Brücke!', 'rottmeister']] },
    warten: { z: L => L.merke('bruecke_stadt') ? [['mahnen', 'Bleibt in der Mitte. Sie kommen über das Pflaster.', 'wachtmeister']] : [['mahnen', 'Bleibt in der Mitte. Sie kommen über das Pflaster.', 'rottmeister']] },
    danach: {
      z: L => L.merke('bruecke_zusammen') ? [['nicken', 'Sie steht noch. Und wir darauf.', 'rottmeister'], ['ruhig', 'Morgen schießen wir wieder aufeinander.', 'wachtmeister'], ['weg', 'Morgen.', 'rottmeister']]
        : L.merke('bruecke_stadt') ? [['nicken', 'Sie steht noch. Sagt es drüben in der Stadt.', 'wachtmeister']] : [['nicken', 'Sie steht noch. Der Feldherr wird es hören.', 'rottmeister']],
    },
  },
};

export const margarete = {
  name: 'Margarete Holl', rolle: 'Predigerin der Stadt',
  anfang: [[L => L.merke('torZu'), 'danach'], [L => L.merke('kennt_margarete'), 'wieder'], 'erst'],
  knoten: {
    erst: {
      tu: L => ({ merke: 'kennt_margarete', ...(L.bande === 'protestanten' ? { gunst: { margarete: 1 } } : {}) }),
      z: L => [L.merke('bruecke_zusammen') ? ['feierlich', 'Ihr habt sie zusammen auf die Brücke gestellt. Das hat hier noch keiner geschafft.'] : L.merke('bruecke_heer') ? ['arme', 'Rom steht auf unserer Brücke. Euretwegen.']
        : L.merke('bruecke_stadt') ? ['nicken', 'Unsere Leute halten die Brücke. Euretwegen.'] : L.merke('bruecke_auf') ? ['senken', 'Ihr habt die Brücke aufgegeben. Wir zählen noch, wer fehlt.'] : ['mahnen', 'Wer von dieser Seite kommt, bringt selten Gutes.'],
        ['ruhig', L.herkunft === 'stadt' ? 'Ihr seid unsere Stimme im Lager. Gut, dass Ihr lebt.' : 'Margarete Holl. Ich predige hier. Und ich zähle die Betten.']],
      zu: 'nabe',
    },
    wieder: { z: [['nicken', L => L.gunst('margarete') < 0 ? 'Macht es kurz.' : 'Setzt Euch, wenn Ihr könnt.']], zu: 'nabe' },
    nabe: {
      a: [
        { t: 'Was braucht die Stadt?', zu: 'braucht' },
        { t: 'Wie kann ich helfen?', einmal: true, tu: { gunst: { margarete: 1 } }, zu: 'helfen' },
        { t: 'Traut Ihr dem Heer?', zu: 'heer' },
        { t: 'Ich muss weiter.', zu: 'ende' },
        { t: 'Darf ich heute mit Euch beten?', eigen: true, wenn: L => L.kann('gebet'), einmal: true, tu: { gunst: { margarete: 1 }, geben: { xp: 40 } }, zu: 'gebet' },
      ],
    },
    braucht: {
      tu: { stufe: { archiv: 'gehoert' } },
      z: [['offen', 'Zeit. Und die Bücher aus dem Kloster.'], ['mahnen', 'Bekommt Rom sie, liest sie nie wieder jemand.']],
      a: [
        { t: 'Ihr sollt sie haben.', wenn: L => !L.merke('versprochen_margarete'), tu: L => ({ merke: 'versprochen_margarete', gunst: { margarete: L.schwur('wort') ? 2 : 1 } }), zu: 'buecher_ja' },
        { t: 'Das kann ich nicht versprechen.', wenn: L => !L.merke('versprochen_margarete'), zu: 'buecher_nein' },
        { t: 'Ich habe es nicht vergessen.', wenn: L => L.merke('versprochen_margarete'), zu: 'nabe' },
      ],
    },
    buecher_ja: { z: [['feierlich', 'Dann bete ich heute für zwei.']], zu: 'nabe' },
    buecher_nein: { z: [['nicken', 'Dann denkt wenigstens daran.']], zu: 'nabe' },
    helfen: { z: [['senken', 'Bringt die Leute von der Straße.'], ['zeigen', 'Einer von ihnen ist kein Mensch mehr. Er wartet hinter den Häusern.']], zu: 'nabe' },
    gebet: { z: [['feierlich', 'Hier betet jeder, wie er es gelernt hat.'], ['nicken', 'Leise genügt.']], zu: 'nabe' },
    heer: { z: [['nein', 'Gott hat uns die Schrift gegeben, nicht den Bischöfen.'], ['arme', 'Wenn Rom das Tor schließt, wem gehört dann die Stadt?']], zu: 'nabe' },
    ende: { z: [['nicken', 'Die Brücke hält, solange wir sie halten.']] },
    danach: { z: [['feierlich', 'Die Säule ist weg. Die Kinder haben es zuerst gesehen.'], ['senken', 'Und morgen stehen sie wieder vor den Mauern.']] },
  },
};

export const STADTWACHE = L => L.merke('bruecke_auf') ? ['Zwei von uns sind nicht zurückgekommen.', 'Fragt nicht nach der Brücke.'] : L.merke('bruecke_zusammen') ? ['Ich stand neben einem von drüben. Er hat mir Wasser gegeben.'] : ['Das Tor bleibt zu. Befehl des Rats.', 'Redet mit der Predigerin, nicht mit mir.'];
