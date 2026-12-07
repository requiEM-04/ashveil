// Klassen: was eine Figur kann. Die Rubrik sagt, woher ihre Kraft kommt.
// Jede Figur hat Kraft für jedes Gefecht; Fähigkeiten kosten 1 bis 3 Kraft und verbrauchen die Aktion.
// Nur Daten und kleine Rechnungen, die Regeln selbst stehen in regeln.js.

// Quelle der Kraft je Oberrubrik, mit ihrer kleinen Regel
export const QUELLE = {
  kirche: { name: 'Glaube und Reliquien', kraft: 'Kerze', icon: 'kerze', regel: 'Kontrolle gegen Häretiker: deren Willensprobe zusätzlich −1.' },
  kalifat: { name: 'Schutzzeichen und Wissen', kraft: 'Siegel', icon: 'siegel', regel: 'Wirkt eine eigene Fähigkeit, bekommen Verbündete in 2 Feldern bis Rundenende +1 Wille.' },
  freistaat: { name: 'Wissenschaft', kraft: 'Phiole', icon: 'phiole', regel: 'Gas und Brand aus eigenen Fähigkeiten halten 1 Runde länger.' },
  haeretiker: { name: 'Höllenmacht', kraft: 'Blutstropfen', icon: 'tropfen', regel: 'Jede Figur darf einmal pro Gefecht 1 fehlende Kraft mit 2 Leben bezahlen.' },
};

// Rüstungsklassen: 1 leicht, 2 mittel, 3 schwer
export const RUEST_KLASSE = { ledermantel: 1, wams: 1, bussgewand: 1, kettenhemd: 2, kuerass: 2, kesselblech: 2, plattenharnisch: 3, grabenpanzer: 3 };
const RUEST_NAME = ['', 'leichte', 'mittlere', 'alle'];

const fa = (id, name, kraft, art, ziel, text, extra = {}) => ({ id, name, kraft, art, ziel, text, ...extra });

export const KLASSEN = {
  anfuehrer: {
    name: 'Anführer', icon: 'anfuehrer', ruest: 3, kraft: [3, 4, 5],
    aufgabe: 'Führt die Bande, verstärkt sie und gibt Befehle. Nur einer je Bande.',
    kern: { name: 'Befehl', text: 'Verbündete in 3 Feldern um ihn haben +1 Wille.' },
    grund: fa('vorruecken', 'Vorrücken!', 0, 'vorruecken', 'verbuendet', 'Ein Verbündeter in 3 Feldern läuft sofort bis zu 2 Felder.', { rw: 3, zweit: 'feld' }),
    faeh: [
      fa('feuerleitung', 'Feuerleitung', 1, 'befehl_fern', 'selbst', 'Verbündete in 3 Feldern schießen bis Rundenende mit +1 Würfel.'),
      fa('noch_einmal', 'Noch einmal!', 2, 'antreiben', 'verbuendet', 'Ein Verbündeter in 3 Feldern, der in dieser Runde schon dran war, darf noch einmal.', { rw: 3 }),
      fa('sammeln', 'Sammeln', 1, 'sammeln', 'selbst', 'Verbündete in 2 Feldern heilen 2 Leben. Einschüchterung und Festnieten enden.'),
    ],
    meister: fa('banner', 'Lebendes Banner', 3, 'banner', 'feld', 'Ein Banner auf ein Feld in 2 Feldern. Verbündete bis 2 Felder darum würfeln mit +1 Würfel und fallen einmal nicht unter 1 Leben. Hält 2 Runden.', { rw: 2 }),
    wege: [
      { id: 'feldherr', name: 'Feldherr', talente: ['Befehle reichen 4 Felder.', '„Noch einmal!“ kostet 1 Kraft.', 'Das Lebende Banner hält 3 Runden.'] },
      { id: 'vorkaempfer', name: 'Vorkämpfer', talente: ['+1 Nahkampf. Verbündete in 2 Feldern um ihn würfeln im Nahkampf mit +1 Würfel.', 'Streckt er einen Gegner nieder, heilen Verbündete in 3 Feldern 2 Leben.', 'Einmal pro Gefecht darf er nach einer Fähigkeit noch angreifen.'] },
    ],
  },
  krieger: {
    name: 'Krieger', icon: 'krieger', ruest: 3, kraft: [2, 3, 4],
    aufgabe: 'Hält die Linie und schützt die anderen.',
    kern: { name: 'Stellung', text: 'Löst sich ein Gegner von ihm, schlägt er mit +1 Würfel statt −1 zu, und bei Treffer bleibt der Gegner stehen. Wer direkt neben ihm steht, wird aus der Ferne mit −1 Würfel beschossen.' },
    faeh: [
      fa('schildwall', 'Schildwall', 1, 'wall', 'selbst', 'Bis zu seiner nächsten Aktivierung +1 Rüstung, Nahkampf gegen ihn mit −1 Würfel.'),
      fa('stoss', 'Stoß', 1, 'stoss', 'gegner', 'Ein Nahkampfangriff. Bei Treffer wird das Ziel 1 Feld zurückgestoßen und kann sich bei seiner nächsten Aktivierung nicht bewegen.', { rw: 1 }),
      fa('herausfordern', 'Herausfordern', 1, 'herausfordern', 'gegner', 'Ein Gegner in 3 Feldern legt eine Willensprobe ab. Schafft er sie nicht, muss er bei seiner nächsten Aktivierung ihn angreifen oder auf ihn zugehen.', { rw: 3, kontrolle: true }),
    ],
    meister: fa('unbeugsam', 'Unbeugsam', 2, 'unbeugsam', 'selbst', 'Heilt 3 Leben und fällt bis zu seiner nächsten Aktivierung nicht unter 1 Leben.'),
    wege: [
      { id: 'bollwerk', name: 'Bollwerk', talente: ['Schildwall gilt auch gegen Fernkampf.', 'Neue Fähigkeit Barrikade (1 Kraft): ein freies Feld daneben wird zur Mauer.', 'Einmal pro Gefecht fällt er nicht unter 1 Leben.'] },
      { id: 'sturmbrecher', name: 'Sturmbrecher', talente: ['Der Hieb aus der Stellung macht +1 Schaden.', 'Vor dem Stoß darf er bis zu 3 Felder anstürmen, wenn er noch nicht gelaufen ist.', 'Trifft der Stoß, bekommt ihn auch ein Gegner direkt dahinter ab.'] },
    ],
  },
  berserker: {
    name: 'Berserker', icon: 'berserker', ruest: 2, kraft: [2, 3, 4],
    aufgabe: 'Bricht durch und macht im Nahkampf den meisten Schaden.',
    kern: { name: 'Wut', text: 'Jeder erlittene Treffer und jeder niedergestreckte Gegner gibt 1 Wut, höchstens 3. Bei einem Nahkampfangriff setzt er seine Wut ein: je Wut +1 Schaden.' },
    faeh: [
      fa('ansturm', 'Ansturm', 1, 'attacke', 'gegner', 'Bis zu 4 Felder auf einen Gegner zu, dann Nahkampf mit +1 Würfel.', { rw: 4 }),
      fa('durchschlag', 'Durchschlag', 1, 'durchschlag', 'gegner', 'Ein Nahkampfangriff, der Rüstung ignoriert.', { rw: 1 }),
      fa('raserei', 'Raserei', 0, 'doppel', 'gegner', 'Kostet 3 Wut statt Kraft: zwei Nahkampfangriffe hintereinander.', { rw: 1, wut: 3 }),
    ],
    meister: fa('wirbelhieb', 'Wirbelhieb', 2, 'wirbelhieb', 'selbst', 'Ein Nahkampfangriff gegen jeden Gegner direkt daneben.'),
    wege: [
      { id: 'blutrausch', name: 'Blutrausch', talente: ['Er sammelt 1 Wut mehr (meist bis 4).', 'Streckt er jemanden nieder, heilt er 2 Leben.', 'Raserei kostet nur 2 Wut.'] },
      { id: 'eisenhaut', name: 'Eisenhaut', talente: ['Ab 2 Wut +1 Rüstung.', 'Immun gegen Einschüchterung und Herausfordern.', 'Solange er volle Wut hat, fällt er nicht unter 1 Leben.'] },
    ],
  },
  schurke: {
    name: 'Schurke', icon: 'schurke', ruest: 1, kraft: [2, 3, 4],
    aufgabe: 'Fällt in die Flanke, schaltet aus und stiehlt.',
    kern: { name: 'Hinterhalt', text: '+1 Würfel und +2 Schaden, wenn er verborgen angreift oder im Nahkampf ein Ziel trifft, neben dem schon ein Verbündeter steht. Löst sich ohne Hieb aus dem Nahkampf.' },
    faeh: [
      fa('verbergen', 'Verbergen', 1, 'verbergen', 'selbst', 'Bis zu seiner nächsten Aktivierung kann man ihn nur aus höchstens 2 Feldern angreifen. Sein nächster Angriff gilt als Hinterhalt.'),
      fa('tiefer_schnitt', 'Tiefer Schnitt', 1, 'blutung_hieb', 'gegner', 'Ein Nahkampfangriff. Bei Treffer blutet das Ziel bei seinen nächsten 3 Aktivierungen.', { rw: 1 }),
      fa('abgreifen', 'Abgreifen', 1, 'stehlen', 'gegner', 'Ein Nahkampfangriff. Bei Treffer nimmt er dem Ziel sein Hilfsmittel ab. Bringt 10 Taler.', { rw: 1 }),
    ],
    meister: fa('schattenschritt', 'Schattenschritt', 2, 'schattenschritt', 'gegner', 'Versetzt sich bis zu 3 Felder weit neben einen Gegner, ohne Hieb beim Loslösen, und greift ihn als Hinterhalt an.', { rw: 4 }),
    wege: [
      { id: 'klingenlaeufer', name: 'Klingenläufer', talente: ['Nach einem Hinterhalt darf er noch 2 Felder laufen.', 'Mit einem zweiten Messer +1 Schaden im Nahkampf.', 'Hinterhalt +3 Schaden.'] },
      { id: 'giftmischer', name: 'Giftmischer', talente: ['Blutung und Fäulnis von ihm halten 1 Aktivierung länger.', 'Abgreifen nimmt auch 1 Kraft.', 'Einmal pro Gefecht: Verbergen ohne Kraft, die Aktion bleibt frei.'] },
    ],
  },
  schuetze: {
    name: 'Schütze', icon: 'schuetze', ruest: 2, kraft: [2, 3, 4],
    aufgabe: 'Kämpft aus der Ferne und markiert Ziele.',
    kern: { name: 'Zielen', text: 'Wer in seiner Aktivierung nicht gelaufen ist, schießt mit +1 Würfel. Wen er trifft, auf den schießen Verbündete bis Rundenende mit +1 Würfel.' },
    faeh: [
      fa('gezielt', 'Gezielter Schuss', 1, 'schuss_gezielt', 'gegner', 'Ein Schuss mit +1 Würfel und +1 Schaden.'),
      fa('streuladung', 'Streuladung', 1, 'flaeche_fern', 'gegner', 'Ein Schuss mit −1 Würfel auf das Ziel und alle Gegner direkt daneben.'),
      fa('festnageln', 'Festnageln', 1, 'nieten', 'gegner', 'Ein Schuss. Bei Treffer kann sich das Ziel bei seiner nächsten Aktivierung nicht bewegen.'),
    ],
    meister: fa('feuer_frei', 'Feuer frei', 2, 'feuer_frei', 'gegner', 'Zwei Schüsse mit je −1 Würfel. Fällt das Ziel, geht der zweite auf einen anderen Gegner in Reichweite.'),
    wege: [
      { id: 'scharfschuetze', name: 'Scharfschütze', talente: ['Reichweite +2.', 'Der gezielte Schuss ignoriert Deckung.', 'Kritischer Treffer schon bei 11.'] },
      { id: 'jaeger', name: 'Jäger', talente: ['Stacheldraht und Anhöhen kosten ihn keine Bewegung extra.', 'Zielen gilt auch nach höchstens 2 Feldern Laufen.', 'Feuer frei kostet 1 Kraft.'] },
    ],
  },
  heiler: {
    name: 'Heiler', icon: 'heiler', ruest: 2, kraft: [3, 4, 5],
    aufgabe: 'Heilt, schützt und löst Zustände.',
    kern: { name: 'Fürsorge', text: 'Jede Heilung von ihm löst beim Ziel auch einen Zustand: Brand, Blutung, Fäulnis, Blendung oder Festnieten.' },
    grund: fa('erste_hilfe', 'Erste Hilfe', 0, 'erste_hilfe', 'verbuendet', 'Er selbst oder ein Verbündeter direkt daneben heilt 2 Leben.', { rw: 1, wert: 2 }),
    faeh: [
      fa('wundnaht', 'Wundnaht', 2, 'naehen', 'nieder', 'Ein niedergestreckter Verbündeter daneben steht mit 5 Leben wieder auf. Oder ein Verbündeter daneben heilt 5 Leben.', { rw: 1, wert: 5 }),
      fa('segen', 'Segen', 1, 'segen', 'selbst', 'Verbündete in 2 Feldern heilen 3 Leben und würfeln bis Rundenende mit +1 Würfel.', { wert: 3 }),
      fa('schutzwort', 'Schutzwort', 1, 'schutzwort', 'verbuendet', 'Ein Verbündeter in 3 Feldern bekommt +1 Rüstung und ist gegen Kontrolle gefeit, bis der Heiler wieder dran ist.', { rw: 3 }),
    ],
    meister: fa('choral', 'Choral', 3, 'choral', 'selbst', 'Alle Verbündeten bekommen bis Rundenende +1 Bewegung und +1 Würfel im Nahkampf und heilen 2 Leben.'),
    wege: [
      { id: 'feldlazarett', name: 'Feldlazarett', talente: ['Jede Heilung von ihm +1.', 'Wundnaht kostet 1 Kraft.', 'Einmal pro Gefecht näht er auch jemanden wieder zusammen, der eigentlich liegen bleiben müsste.'] },
      { id: 'hueter', name: 'Hüter', talente: ['Schutzwort wirkt auch auf einen zweiten Verbündeten in Reichweite.', 'Häretiker in 2 Feldern um ihn greifen mit −1 Würfel an.', 'Choral kostet 2 Kraft.'] },
    ],
  },
  magier: {
    name: 'Magier', icon: 'magier', ruest: 1, kraft: [4, 5, 6],
    aufgabe: 'Fläche, Kontrolle und Schaden auf Abstand.',
    kern: { name: 'Formeln', text: 'Schaden aus Flächen trifft sicher. Kontrolle erlaubt dem Ziel eine Willensprobe mit −1, ab Stufe 5 mit −2.' },
    grund: fa('grundformel', 'Grundformel', 0, 'grundformel', 'gegner', 'Ein Gegner in 5 Feldern: 2W6 plus Wille −2, nötig 7. Ein Treffer macht 2 Schaden ohne Rüstung.', { rw: 5, wert: 2 }),
    faeh: [
      // Die Flächenformel richtet sich nach der Rubrik (Brand bei Kirche und Kalifat, Gas im Freistaat, Dunst bei den Häretikern)
      fa('flaechenformel', 'Flächenformel', 2, 'gas_feld', 'feld', 'Gas auf ein Feld in 4 Feldern und alle daneben.', { rw: 4, je: {
        kirche: { art: 'flaeche_brand', name: 'Weihfeuer', text: 'Feuer auf ein Feld in 4 Feldern und alle daneben: 3 Schaden, alles darin brennt.' },
        kalifat: { art: 'flaeche_brand', name: 'Naphtha', text: 'Feuer auf ein Feld in 4 Feldern und alle daneben: 3 Schaden, alles darin brennt.' },
        freistaat: { name: 'Gaswolke', text: 'Eine Gaswolke auf ein Feld in 4 Feldern und alle daneben.' },
        haeretiker: { name: 'Dunstformel', text: 'Höllendunst auf ein Feld in 4 Feldern und alle daneben.' },
      } }),
      fa('bann', 'Bann', 2, 'pfaenden', 'gegner', 'Ein Gegner in 5 Feldern legt eine Willensprobe ab. Schafft er sie nicht, kann er in diesem Gefecht nur noch seine erste Fähigkeit nutzen und verliert sein Hilfsmittel.', { rw: 5, taler: 0, kontrolle: true }),
      fa('strahl', 'Strahl', 2, 'strahl', 'feld', 'Ein Strahl in gerader Linie bis 5 Felder: jede Figur darauf, auch eine eigene, nimmt 3 Schaden ohne Rüstung.', { rw: 5, wert: 3 }),
    ],
    meister: fa('barriere', 'Barriere', 2, 'barriere', 'feld', 'Ein freies Feld in 3 Feldern und bis zu zwei dahinter in derselben Richtung werden für 2 Runden zur Wand.', { rw: 3 }),
    wege: [
      { id: 'formelmeister', name: 'Formelmeister', talente: ['+1 Kraft.', 'Die Grundformel macht 3 Schaden.', 'Flächenformeln treffen alles bis 2 Felder um das Zielfeld.'] },
      { id: 'bannkundiger', name: 'Bannkundiger', talente: ['Willensproben gegen seine Kontrolle zusätzlich −1.', 'Bann kostet 1 Kraft.', 'Barriere mit 4 Feldern.'] },
    ],
  },
  hexer: {
    name: 'Hexer', icon: 'hexer', ruest: 1, kraft: [3, 4, 5],
    aufgabe: 'Rohe Kraft, die einen Preis hat.',
    kern: { name: 'Entfesseln', text: 'Darf jede Fähigkeit statt mit Kraft mit 2 Leben je Kraft bezahlen. Jede solche Zahlung gibt 1 Verderbnis. Ab 3 Verderbnis legt er zu Beginn jeder Aktivierung eine Willensprobe ab. Misslingt sie, greift er die nächste Figur an, egal welcher Seite, danach fällt die Verderbnis auf 0.' },
    faeh: [
      fa('blutschuld', 'Blutschuld', 2, 'saugen', 'gegner', 'Ein Gegner in 4 Feldern verliert 3 Leben, der schwächste Verbündete in 4 Feldern bekommt sie.', { rw: 4, wert: 3 }),
      fa('fluch', 'Fluch', 1, 'fluch', 'gegner', 'Ein Gegner in 4 Feldern legt eine Willensprobe ab. Schafft er sie nicht, würfelt er bei seinen nächsten 2 Aktivierungen mit −1 auf alles.', { rw: 4, kontrolle: true }),
      fa('entfesselt', 'Entfesselter Schlag', 3, 'entfesselt', 'gegner', 'Ein Gegner in 4 Feldern nimmt 5 Schaden ohne Rüstung, alle direkt daneben 2, auch eigene.', { rw: 4, wert: 5 }),
    ],
    meister: fa('pakt', 'Pakt', 1, 'pakt', 'selbst', 'Bis Rundenende kosten seine Fähigkeiten keine Kraft, jede gibt aber 1 Verderbnis.'),
    wege: [
      { id: 'blutweg', name: 'Blutweg', talente: ['Fehlende Kraft kostet ihn nur 3 Leben je 2 Kraft.', 'Blutschuld heilt auch ihn selbst.', 'Verderbnis-Grenze 4.'] },
      { id: 'zuegel', name: 'Zügel', talente: ['Willensprobe gegen das Gefäß +2.', 'Der Fluch trifft auch einen zweiten Gegner in Reichweite.', 'Einmal pro Gefecht kostet seine teuerste Fähigkeit nichts.'] },
    ],
  },
};
// Bei Kirche und Kalifat heißt der Hexer Reliquienträger: gleicher Rahmen, die Kraft kommt aus einer Reliquie
export const RELIQUIE = {
  name: 'Reliquienträger', icon: 'reliquie', ruest: 1, kraft: [3, 4, 5],
  aufgabe: 'Trägt eine Reliquie, deren Wirkung niemand ganz in der Hand hat.',
  kern: { name: 'Reliquienwurf', text: 'Nach jeder Fähigkeit würfelt er 1W6. Bei 1 oder 2 kommt die Gegenreaktion: Gegner in 3 Feldern würfeln bis Rundenende mit +1 Würfel.' },
  faeh: [
    fa('reliquienstoss', 'Reliquienstoß', 1, 'stoss', 'gegner', 'Ein Nahkampfangriff mit +1 Schaden. Bei Treffer wird das Ziel zurückgestoßen und kann sich bei seiner nächsten Aktivierung nicht bewegen.', { rw: 1, bonus: 1 }),
    fa('reliquie_erheben', 'Reliquie erheben', 2, 'reliquie', 'selbst', 'Gegner in 3 Feldern legen eine Willensprobe ab, Häretiker mit −2. Wer sie nicht schafft, verliert seine nächste Aktion.', { kontrolle: true }),
    fa('prozession', 'Prozession', 2, 'prozession', 'selbst', 'Verbündete in 2 Feldern bekommen bis Rundenende +1 Wille und +1 Würfel.'),
  ],
  meister: fa('letzte_weihe', 'Letzte Weihe', 3, 'letzte_weihe', 'selbst', 'Alle Häretiker in 3 Feldern nehmen 4 Schaden ohne Rüstung. Die Gegenreaktion kommt schon bei 1 bis 3.', { wert: 4 }),
  wege: [
    { id: 'prozession', name: 'Prozession', talente: ['Darf einmal pro Gefecht 2 Kraft mit 3 Leben bezahlen.', 'Die Prozession wirkt auch auf ihn selbst.', 'Gegenreaktion nur noch bei 1 (Letzte Weihe 1 bis 2).'] },
    { id: 'schrein', name: 'Schrein', talente: ['Reliquie erheben reicht 4 Felder.', 'Der Reliquienstoß trifft auch einen zweiten Gegner direkt neben ihm.', 'Einmal pro Gefecht kostet seine teuerste Fähigkeit nichts.'] },
  ],
};
export const KLASSEN_REIHE = ['anfuehrer', 'krieger', 'berserker', 'schurke', 'schuetze', 'heiler', 'magier', 'hexer'];

// Welche Klasse jede Figur hat. Die heutige Fähigkeit wird zur Signatur und ersetzt eine Klassen-Fähigkeit (ersetzt),
// kraft ist ihr Preis.
export const ZUORDNUNG = {
  feldpraelat: ['anfuehrer', 'feuerleitung', 1], emir: ['anfuehrer', 'noch_einmal', 2], rektor: ['anfuehrer', 'feuerleitung', 1], prior: ['anfuehrer', 'sammeln', 1],
  kirchengardist: ['krieger', 'schildwall', 1], mamluk: ['krieger', 'unbeugsam', 2], dampfpanzer: ['krieger', 'stoss', 2], hoellengefaess: ['krieger', 'herausfordern', 1],
  kreuzritter: ['krieger', 'stoss', 1], brunnenwaechter: ['krieger', 'herausfordern', 1],
  bussgaenger: ['berserker', 'durchschlag', 1], mineur: ['berserker', 'durchschlag', 1], besessener: ['berserker', 'raserei', 0], versuchsperson: ['berserker', 'ansturm', 2],
  saebelfechter: ['schurke', 'tiefer_schnitt', 1], pluenderer: ['schurke', 'abgreifen', 1], brunnenvergifter: ['schurke', 'abgreifen', 1],
  gemeindeschuetze: ['schuetze', 'gezielt', 1], luntenschuetze: ['schuetze', 'streuladung', 1], buechsenmacher: ['schuetze', 'festnageln', 1], kultist: ['schuetze', 'streuladung', 1],
  reiterschuetze: ['schuetze', 'festnageln', 1], kanonier: ['schuetze', 'streuladung', 2], deserteur: ['schuetze', 'gezielt', 1],
  kaplan: ['heiler', 'choral', 3], heilkundige: ['heiler', 'wundnaht', 2], starez: ['heiler', 'segen', 1],
  feldchemikerin: ['magier', 'flaechenformel', 2], seherin: ['magier', 'flaechenformel', 2], prediger: ['magier', 'bann', 2], uebersetzer: ['magier', 'bann', 2], zirkelmagister: ['magier', 'flaechenformel', 2],
  nachtmahr: ['hexer', 'blutschuld', 2], reliquientraeger: ['hexer', 'reliquienstoss', 1],
  // Neue Varianten aus Phase 2
  grenzreiter: ['berserker', 'ansturm', 1],
  ordenskundschafter: ['schurke', 'abgreifen', 1], aufklaerer: ['schurke', 'abgreifen', 1], nachtgaenger: ['schurke', 'verbergen', 1],
  feldarzt: ['heiler', 'segen', 1], heilerin: ['heiler', 'schutzwort', 1],
  exorzist: ['magier', 'bann', 2], gelehrter: ['magier', 'flaechenformel', 2],
  schreinhueter: ['hexer', 'prozession', 2], veraenderter: ['hexer', 'blutschuld', 2], bluttrinker: ['hexer', 'entfesselt', 2],
};
// Besonderes einzelner Figuren zu ihrer Signatur
export const SIGNATUR_EXTRA = {
  besessener: { wut: 3, wutMax: 4, wutStart: 2 },     // Raserei bleibt Wut, dafür Wut bis 4 und 2 Wut zu Beginn
  versuchsperson: { wutDazu: 2 },         // Fremdes Blut: heilt 5 und +2 Wut
};

// Hexer-Klasse mit Reliquie statt Blut?
export const reliquie = (klasse, ober) => klasse === 'hexer' && (ober === 'kirche' || ober === 'kalifat');
export function klassenDaten(klasse, ober) { return reliquie(klasse, ober) ? RELIQUIE : KLASSEN[klasse]; }
export function klassenName(klasse, ober) { return klassenDaten(klasse, ober)?.name || klasse; }
export function klassenIcon(klasse, ober) { return klassenDaten(klasse, ober)?.icon || klasse; }
export const ruestErlaubt = (klasse, ober) => RUEST_NAME[klassenDaten(klasse, ober).ruest] + ' Rüstung';

// Fähigkeit für eine Rubrik zurechtlegen (Flächenformel je Rubrik)
function fuer(f, ober) {
  if (!f.je) return { ...f };
  const { je, ...rest } = f;
  return { ...rest, ...(je[ober] || {}) };
}

// Alle Fähigkeiten einer Figur in der Reihenfolge, in der sie dazukommen: Signatur und eine weitere auf Stufe 1,
// die dritte auf Stufe 3, die vierte (meist die Meisterfähigkeit) auf Stufe 5.
export function faehigkeitenVon(d, talente = []) {
  const kd = klassenDaten(d.klasse, d.ober), z = ZUORDNUNG[d.id] || [d.klasse, d.ersetzt, d.faehigkeit.kraft ?? 1];
  const [, ersetzt, kraft] = z, extra = SIGNATUR_EXTRA[d.id] || {};
  const sig = { ...d.faehigkeit, id: 'sig', kraft, signatur: true, ...(extra.wut ? { kraft: 0, wut: extra.wut } : {}), ...(extra.wutDazu ? { wutDazu: extra.wutDazu } : {}) };
  const alle = [...kd.faeh, { ...kd.meister, meister: true }].map(x => fuer(x, d.ober)).filter(x => x.id !== ersetzt);
  const reihe = [sig, ...alle].map((x, i) => talentAnpassen({ ...x, stufe: i <= 1 ? 1 : i === 2 ? 3 : 5 }, talente));
  // Bollwerk: Barrikade als zusätzliche Fähigkeit
  if (talente.includes('bollwerk2')) reihe.push(fa('barrikade', 'Barrikade', 1, 'mauer', 'feld', 'Ein freies Feld daneben wird zur Mauer. Sie versperrt Weg und Sicht.', { rw: 1, stufe: 1, talent: 'bollwerk2' }));
  return reihe;
}
export function grundtechnikVon(d, talente = []) {
  const kd = klassenDaten(d.klasse, d.ober), out = [];
  if (kd.grund) out.push(talentAnpassen({ ...kd.grund, grund: true, stufe: 1 }, talente));
  // Bußgänger: darf sich selbst geißeln und wird wütend
  if (d.id === 'bussgaenger') out.push(fa('geisseln', 'Geißeln', 0, 'geisseln', 'selbst', 'Fügt sich selbst 1 Schaden zu und bekommt 2 Wut.', { grund: true, stufe: 1 }));
  return out;
}
// Kraft nach Klasse und Stufe; zu schwere Rüstung kostet 1, der Formelmeister hat 1 mehr
export function kraftVon(d, stufe = 1, ausr = {}, talente = []) {
  const kd = klassenDaten(d.klasse, d.ober), k = kd.kraft[stufe >= 5 ? 2 : stufe >= 3 ? 1 : 0];
  return Math.max(0, k - (zuSchwer(d, ausr) ? 1 : 0) + (talente.includes('formelmeister1') ? 1 : 0));
}

// ---------- Wege und Talente ----------
// Auf Stufe 2 wählt jede Figur einen der beiden Wege ihrer Klasse und bekommt dessen erstes Talent.
// Auf Stufe 4 und 6 gibt es das nächste Talent des Weges oder +1 auf einen Wert. Talent-ids: Weg-id plus 1 bis 3.
export const wegeVon = d => klassenDaten(d.klasse, d.ober)?.wege || [];
export const talentId = (weg, i) => `${weg}${i + 1}`;
export const hatTalent = (f, id) => !!f?.talente?.includes(id);
export function talentInfo(d, id) {
  for (const w of wegeVon(d)) for (let i = 0; i < w.talente.length; i++) if (talentId(w.id, i) === id) return { weg: w, nr: i + 1, text: w.talente[i] };
  return null;
}
// Das nächste noch fehlende Talent eines Weges (null, wenn alle drei da sind)
export function naechstesTalent(weg, talente = []) {
  for (let i = 0; i < 3; i++) if (!talente.includes(talentId(weg, i))) return talentId(weg, i);
  return null;
}
// Talente, die Preis, Reichweite oder Wert einer Fähigkeit ändern (gilt auch für Signaturen derselben Art)
function talentAnpassen(x, t) {
  if (!t.length) return x;
  const y = { ...x }, has = id => t.includes(id), billiger = n => { if ((y.kraft || 0) > n) { y.kraft = n; y.talent = true; } };
  if (has('feldherr1') && (y.art === 'antreiben' || y.art === 'vorruecken')) y.rw = (y.rw || 3) + 1;
  if (has('feldherr2') && y.art === 'antreiben') billiger(1);
  if (has('sturmbrecher2') && y.art === 'stoss') y.anlauf = 3;
  if (has('blutrausch3') && y.art === 'doppel' && y.wut > 1) y.wut -= 1;
  if (has('jaeger3') && y.art === 'feuer_frei') billiger(1);
  if (has('feldlazarett2') && y.art === 'naehen') billiger(1);
  if (has('hueter3') && y.art === 'choral') billiger(2);
  if (has('formelmeister2') && y.art === 'grundformel') y.wert = Math.max(3, y.wert || 2);
  if (has('bannkundiger2') && y.art === 'pfaenden') billiger(1);
  if (has('schrein1') && y.art === 'reliquie') y.rw = 4;
  return y;
}
export function zuSchwer(d, ausr = {}) {
  const r = RUEST_KLASSE[ausr.ruestung] || 0;
  return r > klassenDaten(d.klasse, d.ober).ruest;
}
// Leben aus Stufen: +1 je Stufe ab 2, Krieger und Berserker auf Stufe 2 sogar +2
export function lebenAusStufe(klasse, stufe) {
  if (stufe < 2) return 0;
  return (stufe - 1) + (klasse === 'krieger' || klasse === 'berserker' ? 1 : 0);
}
