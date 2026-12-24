// Der Rat am Kartentisch des Feldherrn, wenn das Tor zu ist: wer bekommt die Bücher aus dem Kloster? Danach, was die Leute dazu sagen, und die
// Schlussworte des ersten Akts. ENTWURF, noch nicht von Toto geprüft. Aufbau: siehe gespraech.js
const da = L => L.merke('kennt_ilka') && !L.merke('ilka_weg');
// Ein gebrochenes Wort wiegt schwerer als eine Absage, und doppelt bei einem, der auf sein Wort geschworen hat
const wort = (L, wer) => L.merke('versprochen_' + wer) ? (L.schwur('wort') ? -4 : -2) : 0;
const gunst = o => Object.fromEntries(Object.entries(o).filter(([, n]) => n));
const fertig = (wie, mehr) => ({ stufe: { archiv: wie }, ...mehr, merke: ['archiv_fertig', 'archiv_' + wie] });
const enttaeuscht = (L, z) => [
  ...(L.merke('versprochen_yahya') && z !== 'yahya' ? [['senken', 'Ihr gabt mir Euer Wort. Ich habe es aufgeschrieben.', 'yahya']] : []),
  ...(L.merke('versprochen_margarete') && z !== 'margarete' ? [['arme', 'Ihr habt es mir versprochen. Vor Zeugen.', 'margarete']] : []),
].slice(0, 1);

export const rat = {
  name: 'Bruder Konrad Asch', rolle: 'Ordensritter',
  leute: { konrad: { name: 'Bruder Konrad Asch', rolle: 'Ordensritter' }, margarete: { name: 'Margarete Holl', rolle: 'Predigerin der Stadt' }, yahya: { name: 'Yahya ibn Rashid', rolle: 'Häuser der Weisheit' },
    jost: { name: 'Jost Wendel', rolle: 'Collegium Ballisticum' }, ilka: { name: 'Ilka', rolle: 'Überläuferin der Ersten Nacht' } },
  anfang: [[L => L.gesagt('rat.erst'), 'nochmal'], 'erst'],
  knoten: {
    erst: {
      tu: { merke: ['kennt_konrad', 'kennt_margarete', 'kennt_yahya', 'kennt_jost'], stufe: { archiv: 'gesichert' } },
      z: L => [['', 'Ein Stapel Bücher. Dafür sind heute Leute gestorben.', 'du', 'tisch'], ['streng', 'Da sind sie also. Die Bücher des Zirkels.', 'konrad'], ['arme', 'Die Bücher des Klosters, Bruder.', 'margarete'],
        ['offen', 'Sie gehören keinem von uns. Das ist ja das Gute daran.', 'yahya'], ['hueften', 'Mir reichen die Pläne.', 'jost'],
        ...(da(L) ? [['drohen', 'Und was will die hier?', 'konrad'], ['arme', 'Zuhören.', 'ilka']] : []), ['nicken', 'Ihr habt sie geholt. Also entscheidet Ihr.', 'konrad']],
      zu: 'frage',
    },
    nochmal: { z: [['streng', 'Wir warten. Wer bekommt sie?', 'konrad']], zu: 'frage' },
    frage: {
      a: [
        { t: 'Was würdet Ihr damit tun?', einmal: true, zu: 'angebote' },
        { t: 'Ich habe mich entschieden.', zu: 'wahl' },
        { t: 'Gebt mir noch einen Moment.', zu: null },
      ],
    },
    angebote: {
      z: L => [['streng', 'Wegschließen. Und den Schlüssel gleich mit.', 'konrad'], ['mahnen', 'Drucken. Jeder soll lesen, was hier geschah.', 'margarete'], ['haende', 'Vergleichen. Dieses Tor war nicht das erste.', 'yahya'],
        ['offen', 'Nachbauen. Nur mit weniger Geschrei.', 'jost'], ...(da(L) ? [['ruhig', 'Verbrennen. Dann friert heute Nacht keiner.', 'ilka']] : [])],
      zu: 'frage',
    },
    wahl: {
      z: [['', 'Es gibt nur diesen einen Stapel.', 'du', 'tisch']],
      a: [
        { t: 'Rom bekommt sie.', zu: 'rom' },
        { t: 'Die Stadt bekommt sie.', zu: 'stadt' },
        { t: 'Die Häuser der Weisheit bekommen sie.', zu: 'weisheit' },
        { t: 'Das Collegium bekommt sie.', zu: 'collegium' },
        { t: 'Ins Feuer damit.', zu: 'feuer' },
        { t: 'Schreibt sie ab. Heute Nacht, alle zusammen.', wenn: L => L.merke('bruecke_zusammen'), probe: ['wille', 10], dazu: [['Ruf', 1, L => ['rom', 'stadt', 'weisheit', 'collegium'].filter(m => L.ruf(m) >= 2).length >= 2], ['Die Brücke', 1, L => L.merke('bruecke_fertig')]], marke: 'teilen', gut: 'geteilt', schlecht: 'streit' },
      ],
    },
    rom: {
      tu: L => fertig('rom', { geben: { xp: 250, sache: 'reliquie' }, ruf: { rom: 3, stadt: -1 }, gunst: gunst({ konrad: 2, margarete: -1 + wort(L, 'margarete'), yahya: -1 + wort(L, 'yahya') }), chronik: 'Rom hat die Bücher des Klosters bekommen.' }),
      z: L => [['feierlich', 'Rom vergisst Euch das nicht. Und ich auch nicht.', 'konrad'], ['nein', 'Dann liest sie nie wieder jemand.', 'margarete'], ...enttaeuscht(L), ['anbieten', 'Das trug mein Bruder. Jetzt tragt Ihr es.', 'konrad']], zu: 'morgen',
    },
    stadt: {
      tu: L => fertig('stadt', { geben: { xp: 250, sache: 'stadtbrief' }, ruf: { stadt: 3, rom: -1 }, gunst: gunst({ margarete: 2, konrad: -2, yahya: wort(L, 'yahya') }), chronik: 'Die Stadt hat die Bücher des Klosters bekommen.' }),
      z: L => [['feierlich', 'Dann lesen wir. Alle.', 'margarete'], ['weg', 'Und morgen legt jeder die Hölle selbst aus.', 'konrad'], ...enttaeuscht(L, 'margarete'), ['anbieten', 'Dieser Brief öffnet Euch jede Tür der Stadt.', 'margarete']], zu: 'morgen',
    },
    weisheit: {
      tu: L => fertig('weisheit', { geben: { xp: 250, sache: 'schutzzeichen' }, ruf: { weisheit: 3, rom: -1 }, gunst: gunst({ yahya: 2, konrad: -1, margarete: wort(L, 'margarete') }), chronik: 'Yahya bringt die Bücher zu den Häusern der Weisheit.' }),
      z: L => [['haende', 'Euer Name kommt auf die erste Seite.', 'yahya'], ['arme', 'Ihr gebt sie dem Kalifen. Das wird Rom nicht gefallen.', 'konrad'], ...enttaeuscht(L, 'yahya'), ['mahnen', 'Hier steht es schon. Dieses Tor war nicht das einzige.', 'yahya']], zu: 'morgen',
    },
    collegium: {
      tu: L => fertig('collegium', { geben: { xp: 250, sache: 'geschuetzplaene' }, ruf: { collegium: 3, stadt: -1, weisheit: -1 }, gunst: gunst({ jost: 2, yahya: -1 + wort(L, 'yahya'), margarete: -1 + wort(L, 'margarete'), konrad: -1 }), chronik: 'Das Collegium hat die Bücher und Pläne bekommen.' }),
      z: L => [['offen', 'Ernsthaft? Schnell, bevor es sich einer überlegt!', 'jost'], ['haende', 'Hier, seht. Das ist kein Gebet. Das ist ein Geschütz.', 'jost'], ...enttaeuscht(L), ['arme', 'Und auf wen zielt es zuerst?', 'margarete']], zu: 'morgen',
    },
    feuer: {
      tu: L => fertig('feuer', { geben: { xp: 250 }, ruf: { nacht: 2, weisheit: -2, collegium: -1 }, gunst: gunst({ ilka: 2, konrad: 1, yahya: -3 + wort(L, 'yahya') / 2, jost: -2, margarete: -1 + wort(L, 'margarete') }), chronik: 'Du hast die Bücher des Klosters verbrannt.' }),
      z: L => [['', 'Trocken sind sie. Das geht schnell.', 'du', 'feuer'], ['senken', 'Fragt mich nie wieder, was darin stand.', 'yahya'], ['weg', 'Wisst Ihr, was Papier kostet?', 'jost'], ...(da(L) ? [['nicken', 'Endlich gibt einer etwas her.', 'ilka']] : [['feierlich', 'Amen.', 'konrad']])], zu: 'morgen',
    },
    geteilt: {
      tu: L => fertig('geteilt', { geben: { xp: 500, taler: 150, sache: ['schutzzeichen', 'stadtbrief'] }, ruf: { rom: 1, stadt: 2, weisheit: 2, collegium: 1 }, gunst: { konrad: 1, margarete: 2, yahya: 2, jost: 1 }, chronik: 'In einer Nacht entstanden vier Abschriften. Eine für jeden.' }),
      z: [['haende', 'Vier Abschriften. Eine Nacht. Ich brauche Kerzen.', 'yahya'], ['nicken', 'Kerzen habe ich.', 'margarete'], ['weg', 'Rom wird fragen, wer das erlaubt hat.', 'konrad'], ['hueften', 'Sagt, es war dunkel.', 'jost']], zu: 'morgen',
    },
    streit: {
      tu: { gunst: { konrad: -1, margarete: -1 } },
      z: [['drohen', 'Kein Blatt davon geht über die Mauer!', 'konrad'], ['mahnen', 'Dann holen wir es uns eben.', 'margarete'], ['nein', 'So wird das nichts. Gebt sie einem. Irgendeinem.', 'jost']], zu: 'wahl_allein',
    },
    wahl_allein: { z: [['streng', 'Also. Wer?', 'konrad']], zu: 'wahl' },
    morgen: {
      z: L => [
        ...(L.merke('bruecke_zusammen') ? [['ruhig', 'Auf der Brücke stehen sie noch nebeneinander.', 'margarete'], ['weg', 'Bis es hell wird.', 'konrad']]
          : L.merke('bruecke_auf') ? [['senken', 'In der Vorstadt zählen wir noch, wer fehlt.', 'margarete']]
            : L.merke('bruecke_heer') ? [['arme', 'Gebt uns unsere Brücke zurück.', 'margarete'], ['nein', 'Morgen vielleicht.', 'konrad']]
              : L.merke('bruecke_stadt') ? [['streng', 'Eure Leute stehen noch auf der Brücke.', 'konrad'], ['nicken', 'Da bleiben sie auch.', 'margarete']] : []),
        ['ruhig', 'Morgen stehen wir wieder vor den Mauern.', 'konrad'], ['ruhig', 'Und wir dahinter.', 'margarete']],
    },
  },
};

// Danach: je Person ein Satz, je nachdem, wohin die Bücher gingen
const WIE = ['rom', 'stadt', 'weisheit', 'collegium', 'feuer', 'geteilt'];
export const wohin = L => WIE.find(w => L.merke('archiv_' + w)) || null;
export const NACH_RAT = {
  konrad: { rom: 'Die Bücher sind unter Verschluss. Schlaft jetzt.', stadt: 'Ihr habt gewählt. Ich auch.', weisheit: 'Ich hoffe, Ihr wisst, was Ihr da hergegeben habt.', collegium: 'Ein Kanonier mit Höllenbüchern. Gott steh uns bei.', feuer: 'Asche liest keiner mehr. Gut so.', geteilt: 'Ich habe mitgeschrieben. Erzählt es keinem.' },
  margarete: { rom: 'Wir hätten sie gelesen. Das war ihnen Grund genug.', stadt: 'Sobald es hell wird, läuft die Presse.', weisheit: 'Weit weg von Rom sind sie wenigstens.', collegium: 'Bücher, aus denen Kugeln werden.', feuer: 'Verbrannte Bücher. Das kenne ich sonst von der anderen Seite.', geteilt: 'Eine Nacht lang ging es. Merkt Euch das.' },
  yahya: { rom: 'Ein Schloss ist auch eine Art Feuer.', stadt: 'Sie werden es falsch drucken. Aber oft.', weisheit: 'Ich lese bis zum Morgen. Stört mich ruhig.', collegium: 'Er sucht die Formel. Den Satz davor liest er nicht.', feuer: 'Lasst mich bitte allein.', geteilt: 'Vier Schreiber, vier Fehler. Trotzdem: danke.' },
  jost: { rom: 'Schade um die Zeichnungen.', stadt: 'Sie drucken das? Dann kaufe ich es mir eben.', weisheit: 'Yahya zeigt mir die Zeichnungen. Hat er versprochen.', collegium: 'Nicht stören. Ich rechne.', feuer: 'Drei Jahre Arbeit. Für einmal warme Hände.', geteilt: 'Ich habe die Seiten mit den Kanonen.' },
  ilka: { rom: 'Rom sammelt jetzt also Höllenbücher. Gut zu wissen.', stadt: 'Ihr habt sie verschenkt. Ich hätte sie verkauft.', weisheit: 'Ihr habt sie verschenkt. Ich hätte sie verkauft.', collegium: 'Jetzt baut es eben ein anderer.', feuer: 'Das war das Klügste heute Nacht.', geteilt: 'Alle haben sie. Also hat sie auch der Zirkel bald wieder.' },
};

// Schlussbild: eine Zeile je Entscheidung
export const SCHLUSS = L => [
  L.merke('bruecke_zusammen', 'bruecke_fertig') ? 'Eine Nacht lang hielten Heer und Stadt dieselbe Brücke.' : L.merke('bruecke_auf') ? 'Die Brücke ist verloren. Die Vorstadt hat es bezahlt.' : L.merke('bruecke_heer', 'bruecke_fertig') ? 'Die Brücke gehört jetzt dem Heer.'
    : L.merke('bruecke_stadt', 'bruecke_fertig') ? 'Die Brücke gehört jetzt der Stadt.' : L.merke('bruecke_fertig') ? 'Auf der Brücke kämpfte einer allein.' : 'Auf der Brücke wird noch gekämpft.',
  { rom: 'Die Bücher liegen in Rom, hinter einem Schloss.', stadt: 'Die Bücher werden gedruckt, für jeden, der lesen kann.', weisheit: 'Die Bücher reisen nach Süden, zu den Häusern der Weisheit.', collegium: 'Im Collegium wird aus den Büchern etwas gebaut.', feuer: 'Die Bücher sind Asche.', geteilt: 'Die Bücher gibt es jetzt viermal.' }[wohin(L)] || 'Die Bücher blieben im Kloster.',
  L.merke('nicht_zufaellig') ? 'Und das Tor stand nicht zufällig an diesem Ort.' : null,
  L.eins('verraeter', 'phiole_getrunken') ? 'Im Lager verteilt noch immer jemand das Blut.' : null,
].filter(Boolean);
