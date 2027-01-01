// Wer im Totenbuch steht (totenbuch.js, gezeigt im Tagebuch). Je Gegner eine Zeile, das Bild liegt in menue/totenbuch/<id>.webp (480 × 600).
//   id      Art aus gegner.js, bei großen Gegnern ihr eigener Name        gross  marker.boss.art der Insel, zählt, sobald der große Gegner gefallen ist
//   viele   so viele Siege, bis er studiert ist (fehlt bei denen, die es nur einmal gibt)
//   wer     was man über ihn weiß, rat: wie man ihm beikommt (steht erst nach dem ersten Sieg da). Alle Texte sind Entwürfe.
export const STUDIERT = 0.08;   // so viel härter trifft man, wen man studiert hat
const e = (id, name, viele, wer, rat, mehr = {}) => ({ id, name, viele, wer, rat, ...mehr });
export const BUCH = [
  { region: 'elbfurt', liste: [
    e('leib', 'Bewegter Leib', 40, 'Ein Toter. Etwas anderes steckt in ihm und zieht an den Gliedern wie an Fäden.', 'Er holt lange aus. Tritt zur Seite, dann schlag zu.'),
    e('adept', 'Adept', 20, 'Lernt beim Schwarzen Zirkel und schießt aus der Deckung.', 'Nach jedem Schuss lädt er lange. Geh dann auf ihn zu.'),
    e('magister', 'Zirkelmagister', 2, 'Einer der Meister des Zirkels. Was um ihn liegt, steht wieder auf.', 'Brich zuerst seinen Schild. Danach taumelt er.'),
    e('konstrukt', 'Das Konstrukt', 2, 'Ein Toter in einem Eisengeschirr. Das Blut in den Flaschen treibt ihn an.', 'Von vorn hält das Eisen viel ab. Ziel auf die Flaschen am Rücken.'),
    e('besessener', 'Höllengefäß', 4, 'Ein Mensch, für einen Dämon hergerichtet. Der Dämon ist schon eingezogen.', 'Er fällt erst beim zweiten Mal. Dreh ihm nicht zu früh den Rücken zu.'),
    e('glockenleib', 'Der Glockenleib', 0, 'Eine Klosterglocke, Kirchenbalken und eine Kanone, mit Ketten und zwei Toten zusammengebunden.', 'Brich ihm beide Knie. Dann liegt der Kern in der Glocke tief genug.', { gross: 'glockenleib' }),
    e('gefaess', 'Das Gefäß', 0, 'Der Zirkelmeister. Der Dämon aus dem Tor ist in ihn gefahren.', 'Das Siegel sitzt über dem Herzen. Zerbrich die Fläschchen an seinem Arm, dann taumelt er.', { gross: 'apsis' }),
    e('brueckenbrecher', 'Der Brückenbrecher', 0, 'Ein wandelnder Käfig auf vier Beinen, gebaut, um Mauern zu rammen.', 'Der Rammbock hängt an zwei Ketten. Schlag sie ab, dann bricht er ein.', { gross: 'brueckenbrecher' }),
    e('kanonentraeger', 'Der Kanonenträger', 0, 'Fünf Meter Balken und Eisen. Oben sitzt der Geschützmeister und zielt auf das Stadttor.', 'Nach jedem Schuss kniet er zum Laden. Dann erreichst du alles, auch das Pulver am Rücken.', { gross: 'kanonentraeger' }),
  ] },
  { region: 'wadi', liste: [
    e('krieger', 'Kämpfer', 40, 'Kämpft für die Maskierten und zeigt sein Gesicht nicht.', 'Allein ist er schnell besiegt. Lass dich nicht von mehreren einkreisen.'),
    e('hauptmann', 'Hauptmann', 5, 'Führt die Kämpfer der Maskierten an. Man hört ihn, bevor man ihn sieht.', 'Sein schwerer Hieb dauert. Weich aus und triff ihn danach.'),
    e('krugwerfer', 'Maskierter Pfleger', 12, 'Gibt sich im Hospiz als Pfleger aus. Sein Krug ist voll faulem Wasser.', 'Triff ihn, solange er den Krug über den Kopf hebt.'),
    e('laeufer', 'Maskierter Läufer', 6, 'Zwei krumme Klingen und Augen aus Glas. Er läuft im Kreis, bis er stürmt.', 'Geh aus der Bahn. Danach ist er außer Atem, und alles trifft ihn härter.'),
    e('siecher', 'Aufgedunsener Siecher', 8, 'Ein Kranker aus dem Hospiz, prall von faulem Wasser.', 'Glüht sein Bauch, geh weg. Er platzt, auch zwischen den eigenen Leuten.'),
    e('wassertraeger', 'Der Wasserträger', 0, 'Ein gebeugter Riese. Er bringt dem Hospiz das Wasser, das die Leute krank macht.', 'Die Schläuche auf dem Rücken platzen. Wirft er sich auf den Bauch, kommst du mit der Klinge heran.', { gross: 'hospiz' }),
    e('fliegenmaske', 'Die Fliegenmaske', 0, 'Eine geschnitzte Maske. Der Schwarm darum nimmt jede Gestalt an.', 'Als Wolke triffst du sie nicht. Hält sie eine Gestalt, ziel auf Augen und Rüssel.', { gross: 'sturmbruecke' }),
    e('siegelkoloss', 'Der Siegelkoloss', 0, 'Dachbalken, Eisenringe und eingenähte Tote, acht Meter hoch.', 'Vier Wachssiegel halten ihn zusammen. Brich sie, dann springt die Brust auf.', { gross: 'quelle' }),
  ] },
  { region: 'fjord', liste: [
    e('erfroren', 'Erfrorener', 25, 'Ein bewegter Toter, um den der Fjord zugefroren ist.', 'Erst muss das Eis ab. Feuer frisst es doppelt so schnell.'),
    e('losgerissener', 'Losgerissener', 25, 'Er hing an der Kette vor dem Tor und hat sie aus der Mauer gerissen.', 'Geh aus der Bahn. Liegt seine Kette am Boden, trifft ihn alles härter.'),
    e('kettenmeister', 'Der Kettenmeister', 3, 'Größer als die anderen Losgerissenen, und seine Kette ist schwerer.', 'Kämpft wie ein Losgerissener, nur härter. Warte, bis die Kette am Boden liegt.'),
    e('harpunier', 'Harpunier', 12, 'Wirft eine Harpune am Seil und holt ein, was daran hängt.', 'Lauf quer zur Bahn. Steckt die Harpune fest, ist er offen.'),
    e('nachtgaenger', 'Nachtgänger', 20, 'Grau und fast lautlos. Er kommt immer von hinten.', 'Hörst du ihn, dreh dich um. Angesehen ist er wehrlos, und Feuer meidet er.'),
    e('rabenwaechterin', 'Die Rabenwächterin', 0, 'Eine Wache im roten Rock, zum Hof übergelaufen. Die Raben hören auf ihren Pfiff.', 'Trifft dich ihre Harpune, lauf um einen Pfahl. Das Seil reißt sie um.', { lebt: true }),
    e('entfesselter', 'Der Entfesselte', 0, 'Mikkel, Torunns Sohn. Vier Ringe trägt er noch, und die Kette, die daran hing.', 'Weich dem schweren Hieb aus. Steckt die Kette fest, brechen seine Ringe.', { lebt: true }),
    e('ankertraeger', 'Der Ankerträger', 0, 'Ein Hüne, der den Anker eines Schiffs über das Eis schleift.', 'Zwischen den Schulterblättern ist er offen. Lock ihn auf dünnes Eis, dann bricht er ein.', { gross: 'anker' }),
    e('kettenzug', 'Der Kettenzug', 0, 'Acht Tote, aneinandergeschmiedet. Sie kriechen wie ein einziges Tier durch den Berg.', 'Das hinterste Glied glüht. Schlag dort zu, dann wird er kürzer.', { gross: 'gang' }),
    e('langekette', 'Die lange Kette', 0, 'Drei Ketten laufen aus dem Tor in die Nacht. An der letzten hängt eine Stimme.', 'Schlägt sie auf, glüht ein Glied. Lock sie vor die Lochsteine, dann springen die Ringe.', { gross: 'steingang', lebt: true }),
  ] },
];
export const EINTRAG = Object.fromEntries(BUCH.flatMap(r => r.liste.map(x => [x.id, x])));
// Großer Gegner einer Insel (marker.boss.art) → Eintrag
export const GROSS = Object.fromEntries(Object.values(EINTRAG).filter(x => x.gross).map(x => [x.gross, x.id]));
