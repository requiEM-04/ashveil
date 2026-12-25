// Heldenerschaffung: Rubriken, Banden, Herkunft, Schwüre und Laster, Male. Nur Daten und Texte, gerechnet wird in wirkung.js.
// ENTWURF: Texte nach der Weltgeschichte (Mächte, Banden, die Zeit vor 1574), noch nicht freigegeben.
// Namen, Jahreszahl und Grundtext der Rubriken und Banden folgen js/welt.js (Kartenspiel); hier kürzer, mit der Wirkung im Rollenspiel.
// werte (Anteile, wirkung.js deckelt die Summe): immer = Schaden, nah/fern = Schaden bis bzw. über 4,5 m, gross = gegen große Gegner,
//   not = unter 40 % Leben, schutz, lauf, ulti, abkling, taler, rabatt, fund (öfter Beute), trank, sieg (Leben je besiegtem Gegner), leben
// probe: Zuschlag auf Würfelproben. ruf: was die Mächte der Region vom Helden halten, sobald er sich dem Feldherrn vorstellt.
export const RUBRIKEN = {
  kirche: { name: 'Die Kirche', farbe: '#a8574a', bild: 'ober_kirche', text: 'Sie hält die Gemeinden zusammen. Und sie weiß noch, wer das erste Tor geöffnet hat.',
    gabe: { name: 'Standhaft', text: 'Einmal je Ort überstehst du einen tödlichen Treffer mit 1 Leben.' }, werte: {} },
  kalifat: { name: 'Das Kaliphat', farbe: '#b08a4e', bild: 'ober_kalifat', text: 'Gelehrte, Richter und Reiter. Sie streiten über die Hölle, aber sie laufen nicht vor ihr weg.',
    gabe: { name: 'Heilkunst', text: 'Unter halbem Leben schließen sich deine Wunden, sobald es ruhig ist.' }, werte: {} },
  freistaat: { name: 'Der Freistaat', farbe: '#7e8da6', bild: 'ober_freistaat', text: 'Städte und Werkstätten ohne Herrn. Hier wird gemessen, gebaut und selten gebetet.',
    gabe: { name: 'Material', text: 'Ein Viertel mehr Taler, und Waren kosten dich weniger.' }, werte: { taler: 0.25, rabatt: 0.1 } },
  haeretiker: { name: 'Die Häretiker', farbe: '#7a9a5a', bild: 'ober_haeretiker', text: 'Sie glauben, man könne mit der Hölle handeln. Manche haben es überlebt.',
    gabe: { name: 'Schwarzer Atem', text: 'Unter 40 % Leben schlägst du 10 % härter zu.' }, werte: { not: 0.1 } },
};

// Je Bande: antwort = was der Held dem Feldherrn sagt, macht = wem er dort zugerechnet wird (Lage.herkunft)
export const BANDEN = {
  katholisch: { rubrik: 'kirche', name: 'Katholische Kirche', bild: 'unter_katholisch', farbe: '#9e2f2a', text: 'Orden, Reliquien und ein einziger Befehl. Rom steht gerade vor den Mauern der Elbfurt.',
    regel: { name: 'Kreuzzug', text: '5 % mehr Schaden aus der Nähe.' }, werte: { nah: 0.05 }, ruf: { rom: 2, stadt: -1 }, macht: 'rom', antwort: 'Rom. Ich gehöre zu Eurem Heer.' },
  orthodox: { rubrik: 'kirche', name: 'Orthodoxe Kirche', bild: 'unter_orthodox', farbe: '#a08a3e', text: 'Alte Klöster, alte Lieder. Sie trauen Rom nicht und den Reformatoren auch nicht.',
    regel: { name: 'Schweigegelübde', text: '+1 auf jede Willensprobe.' }, werte: {}, probe: { wille: 1 }, ruf: { rom: 1, stadt: 1 }, macht: 'orthodox', antwort: 'Die Gemeinden im Osten. Sie schicken Hilfe, kein Heer.' },
  protestanten: { rubrik: 'kirche', name: 'Protestanten', bild: 'unter_protestanten', farbe: '#7f8a96', text: 'Jeder liest selbst, jeder verantwortet selbst. Es ist ihre Stadt, die hier belagert wird.',
    regel: { name: 'Gemeinsame Salve', text: '5 % mehr Schaden auf Abstand.' }, werte: { fern: 0.05 }, ruf: { stadt: 2, rom: -1 }, macht: 'stadt', antwort: 'Die Stadt. Ich soll verhandeln.' },
  grenzritter: { rubrik: 'kalifat', name: 'Die Grenzritter', bild: 'unter_grenzritter', farbe: '#a84a3a', text: 'Kleine Verbände an den Pässen. Wer sie sieht, hat schon verloren.',
    regel: { name: 'Zuschlagen und verschwinden', text: 'Du läufst 4 % schneller.' }, werte: { lauf: 0.04 }, ruf: { weisheit: 1, stadt: 1 }, macht: 'grenzritter', antwort: 'Die Grenzritter. Wir jagen, was aus den Toren kommt.' },
  weisheit: { rubrik: 'kalifat', name: 'Die Häuser der Weisheit', bild: 'unter_weisheit', farbe: '#4f9490', text: 'Sie sammeln Berichte über jedes Tor. Die einen wollen sie verstehen, die anderen nur schließen.',
    regel: { name: 'Schutzzeichen', text: 'Du nimmst 4 % weniger Schaden.' }, werte: { schutz: 0.04 }, ruf: { weisheit: 2, rom: -1 }, macht: 'weisheit', antwort: 'Hier ist mein Geleitbrief. Häuser der Weisheit.' },
  waqf: { rubrik: 'kalifat', name: 'Die Wächter der Waqf', bild: 'unter_waqf', farbe: '#6f9a63', text: 'Sie hüten Brunnen, Hospitäler und alle, die sonst keiner hütet.',
    regel: { name: 'Pflicht', text: '10 Leben mehr.' }, werte: { leben: 10 }, ruf: { weisheit: 1, stadt: 1 }, macht: 'waqf', antwort: 'Die Stiftungen. Wo Verwundete liegen, sind wir auch.' },
  corpus: { rubrik: 'freistaat', name: 'Corpus Humanae', bild: 'unter_corpus', farbe: '#8aa06c', text: 'Ärzte, die Menschen stärker machen. Es klappt. Fragt nur nicht, wie oft.',
    regel: { name: 'Verstärkter Körper', text: '15 Leben mehr, aber −1 auf Willensproben.' }, werte: { leben: 15 }, probe: { wille: -1 }, ruf: { collegium: 1, weisheit: -1 }, macht: 'corpus', antwort: 'Das Corpus Humanae. Ich sehe mir Eure Toten an.' },
  ballisticum: { rubrik: 'freistaat', name: 'Collegium Ballisticum', bild: 'unter_ballisticum', farbe: '#c27a42', text: 'Kanonen, Pulver, Zahlen. Ein Dämon ist für sie ein Ziel mit unbekanntem Gewicht.',
    regel: { name: 'Gut gerechnet', text: 'Q, E und R sind 4 % schneller bereit.' }, werte: { abkling: 0.04 }, ruf: { collegium: 2 }, macht: 'collegium', antwort: 'Das Collegium Ballisticum. Hier ist mein Geleitbrief.' },
  recuperatoren: { rubrik: 'freistaat', name: 'Cohors Recuperatorum', bild: 'unter_recuperatoren', farbe: '#a08f78', text: 'Deserteure und Plünderer aus jedem Heer. Sie nehmen, was andere liegen lassen.',
    regel: { name: 'Was andere zurücklassen', text: 'Gegner lassen anderthalbmal so oft Ausrüstung fallen.' }, werte: { fund: 0.5 }, ruf: { collegium: 1, nacht: 1, rom: -1 }, macht: 'recuperatoren', antwort: 'Keiner. Ich räume auf, wenn Ihr fertig seid.' },
  beelzebub: { rubrik: 'haeretiker', name: 'Legion des Beelzebub', bild: 'unter_beelzebub', farbe: '#a3a23c', text: 'Die Fliegenkrone. Erst verdirbt das Wasser, dann das Dorf, zuletzt die Nachbarn.',
    regel: { name: 'Fäulnis', text: '3 % mehr Schaden, ganz gleich wie weit.' }, werte: { immer: 0.03 }, ruf: { nacht: 1, stadt: -1 }, macht: 'nacht', antwort: 'Der Hunger. Und der Geruch.' },
  lilith: { rubrik: 'haeretiker', name: 'Legion der Lilith', bild: 'unter_lilith', farbe: '#9a78b8', text: 'Die Erste Nacht. Sie nimmt alle, die man verstoßen hat, und fragt nur nach ihrem Zorn.',
    regel: { name: 'Rachedurst', text: 'Jeder besiegte Gegner heilt dich um 4.' }, werte: { sieg: 4 }, ruf: { nacht: 2, rom: -1 }, macht: 'nacht', antwort: 'Niemand schickt mich. Das ist ja das Schöne.' },
  baphomet: { rubrik: 'haeretiker', name: 'Legion des Baphomet', bild: 'unter_baphomet', farbe: '#6b86c4', text: 'Der Schwarze Zirkel. Du hast ihn verlassen. Er hat dich nicht verlassen.',
    regel: { name: 'Versuchsanordnung', text: 'Deine Ulti lädt 10 % schneller.' }, werte: { ulti: 0.1 }, ruf: { nacht: 1, weisheit: 1, rom: -1 }, macht: 'nacht', antwort: 'Ich kenne die, die das Tor geöffnet haben. Zu gut.' },
};
export const BANDEN_VON = rubrik => Object.keys(BANDEN).filter(b => BANDEN[b].rubrik === rubrik);

// Was der Held aus seinem alten Leben kann: öffnet eigene Antworten in Gesprächen
export const KOENNEN = {
  krieg: 'Kriegshandwerk', schrift: 'Schriftkunde', handwerk: 'Handwerk', wunden: 'Wundkunde', strasse: 'Straßenwissen', gebet: 'Gebete',
};
// Herkunft je Bande: [name, text, Probe +1, Können]
const H = (name, text, probe, kann) => ({ name, text, probe, kann });
export const HERKUNFT = {
  katholisch: [
    H('Ordenshaus', 'Mit neun gaben sie dich ins Ordenshaus. Das Schweigen dort war lauter als jeder Krieg.', 'wille', 'gebet'),
    H('Trosskind', 'Du bist im Tross eines Ordensheeres geboren. Deine Wiege stand auf einem Pulverwagen.', 'nah', 'krieg'),
    H('Reliquienkammer', 'Du hast Knochen gezählt und Namen dazugeschrieben. Nicht jeder Name stimmte.', 'fern', 'schrift')],
  orthodox: [
    H('Felsenkloster', 'Zwölf Winter in einer Zelle über dem Pass. Das Reden musstest du danach wieder lernen.', 'wille', 'gebet'),
    H('Gebirgssteig', 'Du kanntest jeden Steig im Gebirge. Und jeden, der nicht mehr herunterkam.', 'bew', 'krieg'),
    H('Siechenhaus', 'Du hast Männer festgehalten, die doppelt so schwer waren wie du. Bis das Fieber ging, oder sie.', 'nah', 'wunden')],
  protestanten: [
    H('Druckerei', 'Du hast die Bücher von Wittenbrück gesetzt, Buchstabe für Buchstabe. Nachts, mit verhängtem Fenster.', 'wille', 'schrift'),
    H('Stadtmauer', 'Du standest auf der Mauer, bevor sie jemand belagert hat. Damals war es noch langweilig.', 'fern', 'krieg'),
    H('Schmiede', 'Dein Vater war Schmied, seiner auch. Du hast lieber zugeschlagen als gehämmert.', 'nah', 'handwerk')],
  grenzritter: [
    H('Pass von Tlemcen', 'Du hast am Pass Wache geritten. Dort lernt man, zuerst zu sehen und zuletzt gesehen zu werden.', 'bew', 'krieg'),
    H('Karawane', 'Geboren zwischen Mersa und nirgendwo. Die Sterne konntest du vor den Buchstaben lesen.', 'fern', 'strasse'),
    H('Hufschmied', 'Ein Pferd ohne Eisen ist nur noch Fleisch. Du hast dafür gesorgt, dass es Pferde blieben.', 'nah', 'handwerk')],
  weisheit: [
    H('Schreibstube', 'Du hast Berichte aus Spanien abgeschrieben. Nach dem dritten hast du bei Licht geschlafen.', 'wille', 'schrift'),
    H('Hospital', 'Im Hospital hast du gelernt, schnell zu sein. Blut wartet nicht, bis Gelehrte sich einig sind.', 'bew', 'wunden'),
    H('Linsenschleifer', 'Du hast Gläser geschliffen für Leute, die in den Himmel sehen. Manchmal hast du selbst hindurchgesehen.', 'fern', 'handwerk')],
  waqf: [
    H('Brunnenwache', 'Eine Nacht lang hast du einen Brunnen gegen elf Männer gehalten. Das Wasser war es wert.', 'nah', 'krieg'),
    H('Armenküche', 'Du hast verteilt, was da war. Und denen ins Gesicht gesehen, für die nichts mehr blieb.', 'wille', 'gebet'),
    H('Findelkind', 'Eine Stiftung hat dich großgezogen. Bis dahin hast du von dem gelebt, was offen herumlag.', 'bew', 'strasse')],
  corpus: [
    H('Nummer Vier', 'So stand es auf deinem Bett. Eins bis Drei sind nicht mehr aufgewacht.', 'nah', 'wunden'),
    H('Protokoll', 'Du hast aufgeschrieben, was die Ärzte fanden. Einmal auch, was sie hineingelegt hatten.', 'wille', 'schrift'),
    H('Leichenkarren', 'Frische Körper wurden gut bezahlt. Du hast nie gefragt, woher sie kamen. Du wusstest es.', 'bew', 'strasse')],
  ballisticum: [
    H('Geschützgießerei', 'Du hast Rohre gegossen und zugesehen, wie sie platzten. Beim vierten hast du nur noch zugehört.', 'fern', 'handwerk'),
    H('Rechenstube', 'Winkel, Pulver, Wind. Du hast Städte auf Papier fallen sehen und danach in echt.', 'wille', 'schrift'),
    H('Rohrmannschaft', 'Du hast Kugeln geschleppt, bis du selbst wie eine gebaut warst.', 'nah', 'krieg')],
  recuperatoren: [
    H('Dreimal fahnenflüchtig', 'Drei Heere, drei Fahnen, dreimal fortgelaufen. Seitdem läufst du für dich selbst.', 'nah', 'krieg'),
    H('Schlachtfelder', 'Du gehst hin, wenn es still geworden ist. Die Toten haben dir nie widersprochen.', 'bew', 'strasse'),
    H('Altes Eisen', 'Du hörst am Klang, ob eine Klinge taugt. Und siehst von weitem, ob ihr Besitzer noch lebt.', 'fern', 'handwerk')],
  beelzebub: [
    H('Seuchendorf', 'Dein Dorf verdarb in einer Woche. Du bist geblieben, und die Fliegen haben dich in Ruhe gelassen.', 'wille', 'wunden'),
    H('Kornkammer', 'Du hast gezählt, wie viel noch da war. Und gelogen, wer es gegessen hat.', 'fern', 'schrift'),
    H('Brunnengeld', 'Jemand bezahlte dich für eine Nacht am Brunnen. Am Morgen wusstest du, wofür.', 'bew', 'strasse')],
  lilith: [
    H('Verstoßen', 'Sie haben dich aus der Stadt gejagt. Ein anderes Tor stand offen.', 'bew', 'strasse'),
    H('Offene Rechnung', 'Einer hat dir alles genommen. Er lebt noch. Das ist der Plan.', 'nah', 'krieg'),
    H('Jahrmarkt', 'Du hast den Leuten die Zukunft verkauft. Einmal hat sie gestimmt.', 'wille', 'gebet')],
  baphomet: [
    H('Entlaufener Adept', 'Du hast ihre Zeichen gezogen, bis eines zurücksah. In derselben Nacht bist du gegangen.', 'wille', 'schrift'),
    H('Werkstatt des Zirkels', 'Du hast gebaut, was sie gezeichnet haben. Dann hast du gesehen, was sie hineinsetzen.', 'fern', 'handwerk'),
    H('Vom Tisch gestiegen', 'Du lagst auf ihrem Tisch. Die Riemen waren alt, du warst es nicht.', 'nah', 'wunden')],
};

// Schwur oder Laster: ein Vorteil, ein Nachteil. Öffnet und schließt Antworten (wer es wissen will: texte/, L.schwur('…'))
export const SCHWUERE = {
  wacht: { art: 'schwur', name: 'Schwur der Wacht', text: 'Was aus einem Tor kommt, geht wieder hinein.', gut: '8 % mehr Schaden gegen große Gegner', schlecht: 'Kein Handel mit Häretikern, kein Dämonenblut', werte: { gross: 0.08 } },
  gnade: { art: 'schwur', name: 'Schwur der Gnade', text: 'Du gehst an keinem vorbei, der noch atmet.', gut: 'Heiltränke heilen dich um die Hälfte mehr', schlecht: '15 % weniger Taler, du gibst immer etwas ab', werte: { trank: 0.5, taler: -0.15 } },
  wort: { art: 'schwur', name: 'Schwur des Wortes', text: 'Was du sagst, das tust du.', gut: '+1 auf Willensproben, Versprechen zählen doppelt', schlecht: 'Du kannst nicht lügen, Wortbruch zählt doppelt', werte: {}, probe: { wille: 1 } },
  spiel: { art: 'laster', name: 'Spieler', text: 'Du hast noch nie einen Würfel liegen lassen.', gut: '20 % mehr Taler, der Marketender würfelt mit dir', schlecht: 'Die Frommen trauen dir nicht', werte: { taler: 0.2 } },
  zorn: { art: 'laster', name: 'Jähzorn', text: 'Erst schlagen, dann fragen. Fragen kann man auch Liegende.', gut: '6 % mehr Schaden, +1 auf Drohungen', schlecht: 'Du nimmst 6 % mehr Schaden, −1 auf Willensproben', werte: { immer: 0.06, schutz: -0.06 }, probe: { nah: 1, wille: -1 } },
  neugier: { art: 'laster', name: 'Verbotene Neugier', text: 'Du hast davon gekostet. Nur einmal. Nur um es zu wissen.', gut: 'Du kennst die Zeichen des Zirkels, Q, E und R 5 % schneller', schlecht: 'Deine Verderbnis beginnt bei 1', werte: { abkling: 0.05 } },
};

// Das Mal: kleine Wirkung, die mitwächst. je: woran, wert: [Name, Anfang, je Schritt, höchstens]
export const MALE = {
  brand: { name: 'Brandmal', ort: 'im Nacken', text: 'Es wird warm, wenn ein Tor in der Nähe ist.', wirkt: '2 % mehr Schaden', waechst: 'Wächst mit deiner Verderbnis.', je: 'verderbnis', wert: ['immer', 0.02, 0.02, 0.08] },
  narbe: { name: 'Drei Narben', ort: 'quer über der Brust', text: 'Du erzählst jedem eine andere Geschichte dazu.', wirkt: '4 Leben mehr', waechst: 'Wächst mit jeder Stufe.', je: 'stufe', wert: ['leben', 4, 1, 12] },
  linien: { name: 'Schwarze Linien', ort: 'um beide Handgelenke', text: 'Eine für jeden Ort, an dem man deinen Namen kennt.', wirkt: '2 % weniger Schaden', waechst: 'Wächst mit jeder Macht, die dich achtet.', je: 'ruf', wert: ['schutz', 0.02, 0.01, 0.06] },
  asche: { name: 'Aschefleck', ort: 'über dem Herzen', text: 'Er lässt sich nicht abwaschen. Du hast es versucht.', wirkt: 'Deine Ulti lädt 5 % schneller', waechst: 'Wächst mit jedem, der zu dir steht.', je: 'gunst', wert: ['ulti', 0.05, 0.02, 0.13] },
};

export const WERTE = {
  nah: { name: 'Nah', text: 'Schaden aus der Nähe' }, fern: { name: 'Fern', text: 'Schaden auf Abstand' }, bew: { name: 'Bewegung', text: 'Lauftempo' },
  wille: { name: 'Wille', text: 'Fähigkeiten und Ulti' }, leben: { name: 'Leben', text: 'Lebenspunkte' },
};
export const WERTE_REIHE = ['nah', 'fern', 'bew', 'wille', 'leben'];

// Vorschläge für den Namen, je Rubrik
export const NAMEN = {
  kirche: ['Aurel Brandt', 'Bertram Kolk', 'Edda Falk', 'Gerlind Asmus', 'Hanne Veit', 'Jorin Weid', 'Lorenz Ahl', 'Mechthild Rohr', 'Runa Harms', 'Tilman Grau'],
  kalifat: ['Amina Tahir', 'Badr al-Wadi', 'Farida Zahir', 'Harun Safi', 'Idris Marzuq', 'Layla Nuri', 'Malik Sahli', 'Nadira Rahal', 'Samir Qadri', 'Zaynab Idir'],
  freistaat: ['Aziza Kupfer', 'Bram Lotwurf', 'Cosima Ritz', 'Dario Salin', 'Elias Rohr', 'Marta Zirkelbruch', 'Nero Halden', 'Rafaela Stahl', 'Selma Tazrûn', 'Vito Mersa'],
  haeretiker: ['Alruna', 'Corvin Nacht', 'Dorn', 'Hesper Kahl', 'Irmin Ohneland', 'Lethe', 'Morwen Asch', 'Nox Weidner', 'Rabea Stumm', 'Viktor Hohl'],
};

// Was der Erzähler fragt, und worum es geht. Reihenfolge der Schritte
export const FRAGEN = {
  rubrik: ['Unter wessen Zeichen bist du geboren?', 'Die Rubrik bestimmt, was dir im Kampf bleibt, wenn sonst nichts mehr bleibt.'],
  bande: ['Wer hat dich aufgenommen?', 'Die Bande bestimmt, wer dir an der Elbfurt traut.'],
  herkunft: ['Was warst du, bevor du eine Waffe trugst?', 'Dein altes Leben öffnet dir eigene Antworten in Gesprächen.'],
  klasse: ['Und jetzt? Wie kämpfst du?', 'Klasse und Waffe gehören zusammen und bleiben.'],
  element: ['Sieh in den Spiegel. Was sieht zurück?', 'Ein Würfel, sechs Elemente. Es wird nur einmal geworfen.'],
  erste: ['Was konntest du zuerst?', 'Mit ihr beginnst du. Die beiden anderen lernst du unterwegs. Diese bleibt 12 % schneller bereit.'],
  schwur: ['Was bindet dich?', 'Ein Schwur oder ein Laster. Beides hat seinen Preis.'],
  mal: ['Woran erkennt man dich?', 'Ein Mal, das mit dir wächst.'],
  werte: ['Jetzt die Würfel.', 'Such dir welche aus. Dann wirfst du fünfmal zwei und verteilst sie selbst.'],
  name: ['Und wie heißt du?', 'So wird man dich ansprechen.'],
};

// Schlusssatz des Erzählers: drei kurze Sätze aus dem, was gewählt wurde
const ENDE_BANDE = {
  katholisch: 'Rom hat gerufen, und du bist gekommen.', orthodox: 'Die Gemeinden im Osten haben dich geschickt, ohne ein Wort zu viel.', protestanten: 'Hinter diesen Mauern liegt deine Stadt.',
  grenzritter: 'Du bist weit geritten, um etwas zu jagen, das keinen Namen hat.', weisheit: 'In deiner Tasche liegt ein leeres Buch.', waqf: 'Wo Menschen verdursten, stehst du am Brunnen.',
  corpus: 'Du bist stärker, als ein Mensch sein sollte.', ballisticum: 'Du hast die Entfernung zum Tor schon geschätzt.', recuperatoren: 'Drei Heere suchen dich, und du läufst mitten in ein viertes.',
  beelzebub: 'Die Fliegen sind schon da. Sie kennen dich.', lilith: 'Niemand hat dich gebeten zu kommen.', baphomet: 'Der Zirkel hat das Tor geöffnet. Du weißt, wie sie das machen.',
};
const ENDE_SCHWUR = {
  wacht: 'Einen Schwur hast du dabei, und er ist älter als du.', gnade: 'Du hast versprochen, keinen liegen zu lassen.', wort: 'Du hast dein Wort gegeben. Mehr besitzt du nicht.',
  spiel: 'Zwei Würfel klappern in deinem Ärmel.', zorn: 'Du hast dir vorgenommen, diesmal ruhig zu bleiben.', neugier: 'Auf der Zunge schmeckst du noch immer Eisen.',
};
export const schlusssatz = h => ['Elbfurt, im Jahr 1574. ' + (ENDE_BANDE[h.bande] || ''), ENDE_SCHWUR[h.schwur] || '', 'Merkt Euch den Namen: ' + (h.name || 'niemand') + '.'].filter(Boolean);

// Q und E des Magiers je Element (Namen wie waffen.js stand()), dazu, was seine Ulti tut (Heldtafel, feldzug/weg.js)
export const ZAUBER = {
  schwarzfeuer: ['Irrlicht-Kette', 'Springt von einem Gegner zum nächsten', 'Glutring', 'Ein Ring aus Feuer um dich'], dunkelblitz: ['Gabelblitz', 'Teilt sich zwischen mehreren Gegnern', 'Blitzsprung', 'Du bist weg, bevor es donnert'],
  pesthauch: ['Seuche', 'Steckt an, wer danebensteht', 'Faulnebel', 'Eine Wolke, in der keiner lange bleibt'], schwarzwasser: ['Sog', 'Zieht Gegner zusammen', 'Welle', 'Wirft zurück, was vor dir steht'],
  grabeserde: ['Spitzen', 'Stein bricht unter ihnen hervor', 'Erdwall', 'Eine Mauer, wo keine war'], blut: ['Blutfaden', 'Bindet dich an dein Opfer', 'Aderlass', 'Du gibst Blut und nimmst mehr'],
};
