// Die Welt: Oberrubriken, Unterrubriken, Charaktere und Ausrüstung. Nur Daten, keine Regeln.
// Werte: bew (Felder), nah und fern (Bonus auf 2W6), ruest (zieht Schaden ab), leben, wille (Bonus auf Willensproben).

export const WELT_TEXT = 'Im großen Frost von 1709 riss zwischen den Ländern ein Stück Erde auf, das auf keiner Karte steht. Nachts tanzen dort Irrlichter über dem Schlamm, und wer ihnen folgt, kommt selten wieder heraus, manchmal in einem anderen Jahrhundert. Deshalb stehen im Niemandsland Perückenregimenter gegen Gasmasken und Dampfhämmer gegen Bajonette. Und alle bringen sich gegenseitig um, wegen der Blutsteine: rote Kristalle, die im Schlamm wachsen, wo viele gestorben sind.';

export const OBER = {
  trommel: {
    name: 'Regiment der Stillen Trommel', jahr: 1757, farbe: '#7E8DA6',
    text: 'Seit 1757 marschieren sie durch das Niemandsland: Regimenter, die in den Nebel gezogen und nie angekommen sind. Ihre Röcke sind verblichen, die Perücken grau vor Schimmel, und der Drill hält sie zusammen, wenn ihre Körper es längst nicht mehr tun. Totes Fleisch spürt wenig, deshalb tragen sie alle 1 Rüstung mehr.',
    regel: { name: 'Der Takt', text: 'Solange ein Trommler steht, darf jede Figur, die auf 0 Leben fällt, eine Willensprobe ablegen. Gelingt sie, bleibt sie mit 1 Leben stehen (einmal pro Kampf).' },
  },
  lazarus: {
    name: 'Die Feldscher von St. Lazarus', jahr: 1812, farbe: '#A8574A',
    text: 'Ein Orden von Wundärzten, der im Niemandsland gelernt hat, dass man Tote nicht begraben muss, solange man sie noch gebrauchen kann. Sie sägen, nähen und flicken und nehmen als Bezahlung, was gerade übrig ist. Jede ihrer Banden folgt einer anderen Lehre davon, was ein Körper aushält.',
    regel: { name: 'Feldscherkunst', text: 'Wer höchstens noch halbes Leben hat, flickt sich zu Beginn seiner Aktivierung 1 Leben zusammen. Nach dem Kampf würfeln ihre Verwundeten mit +2.' },
  },
  hallgrund: {
    name: 'Hallgrund & Söhne', jahr: 1889, farbe: '#B08A4E',
    text: 'Ein Bergbaukonzern, der Schächte ins Niemandsland treibt, weil die Kohle dort nie ausgeht und die Arbeiter nie kündigen. Hallgrund schickt Schuldner, Eintreiber und Schmelzer in den Schlamm, und jeder von ihnen hat einen Vertrag unterschrieben, der über den Tod hinaus gilt.',
    regel: { name: 'Akkordlohn', text: 'Jeder Gegner, den sie niederstrecken, bringt 15 Taler.' },
  },
  atem: {
    name: 'Der Gelbe Atem', jahr: 1917, farbe: '#B5A24A',
    text: 'Was in den Gasnächten am Graufeld geboren wurde, hat sich ausgebreitet. Manche beten das Gas an, manche sind darin gestorben und singen trotzdem weiter, und manche haben es erfunden und messen nur noch. Gemeinsam sind ihnen der gelbe Nebel und die Masken, die sie nie mehr abnehmen.',
    regel: { name: 'Kinder des Atems', text: 'Immun gegen Gas.' },
  },
};
export const OBER_REIHE = ['trommel', 'lazarus', 'hallgrund', 'atem'];

export const UNTER = {
  // Regiment der Stillen Trommel
  grenadiere: {
    ober: 'trommel', name: 'Das Dritte Grenadierregiment', akzent: '#6B2A23',
    text: 'Das Dritte Grenadierregiment marschierte im Herbst 1757 in den Nebel und kam nie an. Seitdem schlägt ihr Trommler denselben Takt. Solange er schlägt, fällt keiner von ihnen um, auch die nicht, deren Herz längst stillsteht. Sie wissen nicht, dass sie tot sind, und keiner traut sich, es ihnen zu sagen.',
    regel: { name: 'Linienfeuer', text: 'Wer schießt und direkt neben sich einen Verbündeten mit Schusswaffe hat, bekommt +1 Würfel.' },
  },
  husaren: {
    ober: 'trommel', name: 'Die Abgesessenen Husaren', akzent: '#4F5B3C',
    text: 'Im ersten Winter haben sie ihre Pferde gegessen. Die Sättel tragen sie noch, auf dem Kopf die Pferdeschädel, und wenn sie angreifen, wiehern sie. Niemand lacht darüber. Wer gelacht hat, liegt im Schlamm.',
    regel: { name: 'Ohne Pferd', text: 'Alle +1 Bewegung, +1 Nahkampf und +1 Leben, Sturmangriffe mit +2 statt +1 Würfel. Als Fernkampfwaffen nur Pistole und Revolver.' },
    tausch: { schuetze: 'pistolenhusar', waechter: 'satteltraeger' },
  },
  taube: {
    ober: 'trommel', name: 'Die Taubgewordenen', akzent: '#5A5148',
    text: 'Ein paar Grenadiere haben sich die Ohren abgeschnitten, damit sie den Takt nicht mehr hören. Seitdem verfaulen sie, langsam und bei vollem Bewusstsein. Aber sie sind frei, und sie haben nicht vor, das noch einmal herzugeben.',
    regel: { name: 'Taub', text: 'Kein Takt. Dafür +2 Wille, Willensproben gelingen immer, und im Nahkampf würfeln sie mit +1 Würfel.' },
    tausch: { mystiker: 'feldwebel' },
  },
  // Die Feldscher von St. Lazarus
  lazarett: {
    ober: 'lazarus', name: 'Das Lazarett', akzent: '#5E1F1A',
    text: 'Als im Lazarett von St. Lazarus die Betten ausgingen, fingen die Feldscher an, die Verwundeten mit den Resten der Toten zu flicken. Es hat funktioniert, und seitdem hören sie nicht mehr auf. Ihre Soldaten tragen fremde Arme, fremde Augen und Nähte quer übers Gesicht.',
    regel: { name: 'Flickwerk', text: 'Alle +1 Leben.' },
  },
  aderlass: {
    ober: 'lazarus', name: 'Die Aderlass-Brüder', akzent: '#7A1C22',
    text: 'Für die Aderlass-Brüder ist das Niemandsland ein kranker Körper, und die Kur heißt Aderlass. Viel Aderlass. Sie sammeln das Blut in Glasflaschen, beschriften jede einzelne und trinken die besten Jahrgänge selbst.',
    regel: { name: 'Aderlass', text: 'Jeder Nahkampftreffer heilt den Angreifer um 1. Nach jedem Sieg 1 Blutstein extra.' },
    tausch: { mystiker: 'schroepferin' },
  },
  kordon: {
    ober: 'lazarus', name: 'Der Kordon von 1721', akzent: '#3F4A3A',
    text: 'Im Pestjahr 1721 haben sie die Kranken einer ganzen Stadt eingemauert. Dann ist die Mauer mit ihnen ins Niemandsland weitergezogen, und sie mauern bis heute. Wer hinter der Mauer landet, ist krank. Das steht fest, bevor jemand nachsieht.',
    regel: { name: 'Seuche', text: 'Ihre Treffer verbreiten die Seuche: 1 Schaden und −1 Würfel bei den nächsten 3 Aktivierungen. Selbst immun dagegen.' },
    tausch: { schuetze: 'kordonbrenner', waechter: 'maurer' },
  },
  // Hallgrund & Söhne
  grube: {
    ober: 'hallgrund', name: 'Die Grube', akzent: '#7A4A2A',
    text: 'Hallgrund & Söhne fördern Kohle aus dem Niemandsland, weil sie dort nie ausgeht und weil die Arbeiter nie kündigen. Wer bei Hallgrund unterschreibt, unterschreibt mit Blut. Die Schuldner tragen Kesselbleche auf der Brust und Nummern statt Namen. Die Vorarbeiter tragen Zylinder, Peitschen und sehr gute Laune.',
    regel: { name: 'Billig und zäh', text: 'Anwerben kostet 20 % weniger. Alle außer dem Hauptmann +2 Leben.' },
  },
  inkasso: {
    ober: 'hallgrund', name: 'Das Inkasso', akzent: '#3A3F4A',
    text: 'Stirbt ein Schuldner, erbt die Familie die Schuld. Stirbt die Familie, kommt das Inkasso ins Niemandsland und holt sich das Geld eben von den Toten zurück. Sie tragen Melonen, Schrotflinten und Quittungsblöcke, und sie haben noch nie etwas vergessen.',
    regel: { name: 'Eintreiben', text: 'Alle +1 Leben. Gegen angeschlagene Figuren (nicht mehr voll bei Leben) +1 Würfel und +1 Schaden. Nach jedem Sieg 60 Taler extra.' },
    tausch: { schuetze: 'inkassomann', klinge: 'pfaender' },
  },
  schmelze: {
    ober: 'hallgrund', name: 'Schmelze 7', akzent: '#9A4A1E',
    text: 'In Schmelze 7 gab es einen Unfall, über den keiner spricht. Die Arbeiter kamen trotzdem zur nächsten Schicht, und sie glühen bis heute. Wo sie stehen, dampft der Schlamm. Wo sie lange stehen, wird er zu Glas.',
    regel: { name: 'Glühend', text: 'Nahkampftreffer setzen kurz in Brand. Alle −1 Bewegung. Selbst immun gegen Brand.' },
    tausch: { schuetze: 'giesser' },
  },
  // Der Gelbe Atem
  graufeld: {
    ober: 'atem', name: 'Die Gemeinde vom Graufeld', akzent: '#A8913A',
    text: 'In der dritten Gasnacht am Graufeld erstickte die halbe Kompanie. Die andere Hälfte hörte im gelben Nebel eine Stimme, die sie seitdem Mutter nennt. Sie tragen das Gas in Kesseln auf dem Rücken und atmen es, um ihr näher zu sein. Dabei singen sie. Ihre Lungen sind längst gelb.',
    regel: { name: 'Dichter Nebel', text: 'Alle +1 Leben. Ihre Gaswolken halten 1 Runde länger. Eigene Figuren im Gas haben Deckung und heilen zu Beginn ihrer Aktivierung 3 Leben.' },
  },
  chor: {
    ober: 'atem', name: 'Der Chor der Erstickten', akzent: '#5C6A7A',
    text: 'Die, die im Gas gestorben sind, singen einfach weiter. Ihre Lippen sind blau, ihre Augen milchig, und sie atmen nicht mehr, was ihnen das Singen merkwürdig leicht macht. Wenn einer von ihnen fällt, entweicht aus ihm, was er die ganze Zeit in sich getragen hat.',
    regel: { name: 'Erstickte', text: 'Alle +1 Leben. Wer niedergestreckt wird, hinterlässt eine Gaswolke.' },
    tausch: { klinge: 'erstickter' },
  },
  gasabteilung: {
    ober: 'atem', name: 'Die Gasabteilung', akzent: '#6E7A5A',
    text: 'Die Offiziere, die das Gas erfunden haben. Geglaubt haben sie nie, sie haben gemessen. Wer im Nebel eine Mutter sieht, ist für sie Versuchsperson Nummer 214, und Nummer 215 steht schon bereit.',
    regel: { name: 'Drei Gase', text: 'Gas-Fähigkeiten wählen die Sorte: Chlor (in der Runde, in der es ausgebracht wird, 3 statt 2 Schaden), Senf (Blutung) oder Tränengas (−2 Bewegung, −1 Würfel).' },
    tausch: { mystiker: 'gasoffizier' },
  },
};
export const UNTER_VON = { trommel: ['grenadiere', 'husaren', 'taube'], lazarus: ['lazarett', 'aderlass', 'kordon'], hallgrund: ['grube', 'inkasso', 'schmelze'], atem: ['graufeld', 'chor', 'gasabteilung'] };

export const ROLLEN = {
  hauptmann: { name: 'Hauptmann', text: 'Führt die Bande. Kostet Blutsteine.' },
  waechter: { name: 'Wächter', text: 'Steht vorne und hält viel aus.' },
  klinge: { name: 'Klinge', text: 'Nahkampf mit viel Schaden.' },
  schuetze: { name: 'Schütze', text: 'Kämpft aus der Ferne.' },
  mystiker: { name: 'Mystiker', text: 'Unterstützt, heilt oder verflucht.' },
};
export const ROLLEN_REIHE = ['hauptmann', 'waechter', 'klinge', 'schuetze', 'mystiker'];

// Fähigkeiten: einmal pro Kampf, kostet die Aktion. art bestimmt das Verhalten in regeln.js.
// ziel: 'selbst' | 'verbuendet' | 'gegner' | 'feld' | 'nieder' (niedergestreckter Verbündeter); rw: Reichweite in Feldern
const c = (id, name, ober, rolle, werte, kosten, start, faehigkeit, aussehen, text, extra = {}) =>
  [id, { id, name, ober, rolle, werte, kosten, blut: rolle === 'hauptmann' ? 2 : 0, start, faehigkeit, aussehen, text, ...extra }];
const W = (bew, nah, fern, ruest, leben, wille) => ({ bew, nah, fern, ruest, leben, wille });

export const CHARAKTERE = Object.fromEntries([
  // ---------- Regiment der Stillen Trommel ----------
  c('oberst', 'Oberst von Galt', 'trommel', 'hauptmann', W(4, 2, 2, 1, 14, 4), 120, { nah: 'saebel', fern: 'pistole' },
    { name: 'Feuer frei!', art: 'befehl_fern', ziel: 'selbst', text: 'Alle verbündeten Figuren in 3 Feldern schießen bis Rundenende mit +1 Würfel.' },
    { basis: 'Suit', teile: { Legs: 'King', Feet: 'King' }, farben: { Suit: 'stoff', Tie: 'stoff2', White: 'stoff2' }, koerper: [['mantel', { laenge: 0.7 }], ['umhang', { rolle: 'akzent' }], 'kreuzgurt', 'kragen'], haar: 'grau' },
    'Hat 1757 den Befehl zum Abmarsch gegeben. Wartet seitdem auf den Gegenbefehl.'),
  c('grenadier', 'Grenadier', 'trommel', 'waechter', W(3, 2, 1, 2, 14, 3), 95, { fern: 'muskete' },
    { name: 'Bajonettwall', art: 'wall', ziel: 'selbst', text: 'Bis zu seiner nächsten Aktivierung +1 Rüstung, und wer ihn im Nahkampf angreift, würfelt mit −1 Würfel.' },
    { basis: 'King', teile: { Head: 'Adventurer', Body: 'Suit', Legs: 'Swat' }, farben: { Suit: 'stoff', Tie: 'stoff2', White: 'stoff2', Swat: 'stoff2', Swat_Black: 'leder' }, koerper: [['mantel', { laenge: 0.6 }], 'kreuzgurt'], haar: 'grau' },
    'Groß, stumm und mit Bajonett. Was er einmal festhält, lässt er nicht mehr los.'),
  c('pionier', 'Pionier', 'trommel', 'klinge', W(4, 3, 0, 1, 11, 2), 85, { nah: 'axt', ruestung: 'ledermantel' },
    { name: 'Bresche', art: 'durchschlag', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff, der Rüstung ignoriert.' },
    { basis: 'Farmer', teile: { Head: 'Adventurer', Legs: 'Swat', Feet: 'King' }, farben: { LightBlue: 'stoff', Beige: 'stoff2', Brown: 'leder', Swat: 'stoff2', Swat_Black: 'leder' }, koerper: ['schuerze', 'guertel'], haar: 'grau' },
    'Mit Lederschürze und Axt. Hat Gräben geschaufelt, Tore eingeschlagen und Kameraden begraben, in genau dieser Reihenfolge.'),
  c('musketier', 'Musketier', 'trommel', 'schuetze', W(4, 1, 2, 1, 9, 2), 80, { fern: 'muskete' },
    { name: 'Gezielter Schuss', art: 'schuss_gezielt', ziel: 'gegner', text: 'Ein Schuss mit +1 Würfel und +2 Schaden.' },
    { basis: 'Suit', teile: { Legs: 'Swat', Feet: 'Worker' }, farben: { Suit: 'stoff', Tie: 'stoff2', White: 'stoff2', Swat: 'stoff2', Swat_Black: 'leder' }, koerper: [['mantel', { laenge: 0.55 }], 'kreuzgurt', 'tornister'], haar: 'grau' },
    'Lädt, zielt, schießt. Hat seit 1757 nicht mehr geblinzelt.'),
  c('trommler', 'Trommler', 'trommel', 'mystiker', W(4, 0, 1, 1, 9, 4), 100, { nah: 'messer', zweit: 'trommel' },
    { name: 'Sturmmarsch', art: 'befehl_marsch', ziel: 'selbst', text: 'Alle Verbündeten bekommen bis Rundenende +1 Bewegung und +1 Würfel im Nahkampf.' },
    { basis: 'Suit', teile: { Head: 'Hoodie', Legs: 'Swat', Feet: 'Worker' }, farben: { Suit: 'stoff', Tie: 'akzent', White: 'stoff2', Swat: 'stoff2', Swat_Black: 'leder' }, koerper: ['kreuzgurt', 'kragen'], haar: 'grau' },
    'Niemand hat je gesehen, dass er die Stöcke absetzt. Solange er schlägt, fällt keiner.', { takt: true }),
  c('pistolenhusar', 'Husar ohne Pferd', 'trommel', 'schuetze', W(5, 2, 2, 1, 10, 2), 85, { nah: 'saebel', fern: 'pistole' },
    { name: 'Attacke', art: 'attacke', ziel: 'gegner', rw: 4, text: 'Stürmt bis zu 4 Felder auf einen Gegner zu und greift ihn mit +1 Würfel im Nahkampf an.' },
    { basis: 'Adventurer', teile: { Legs: 'King', Feet: 'King' }, farben: { Green: 'stoff', LightGreen: 'akzent', Brown: 'leder' }, koerper: ['kreuzgurt', ['umhang', { rolle: 'stoff' }]] },
    'Hat sein Pferd im ersten Winter gegessen und trägt seitdem dessen Schädel.', { nur: 'husaren' }),
  c('satteltraeger', 'Sattelträger', 'trommel', 'waechter', W(4, 2, 0, 2, 13, 3), 95, { nah: 'saebel', zweit: 'schild' },
    { name: 'Niederreiten', art: 'stoss', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff. Bei Treffer wird das Ziel zurückgestoßen und kann sich bei seiner nächsten Aktivierung nicht bewegen.' },
    { basis: 'King', ohne: ['Gold'], koerper: ['sattel', ['mantel', { laenge: 0.5 }]], haar: 'grau' },
    'Trägt seinen Sattel auf dem Rücken wie einen Panzer. Hat ihn nie abgelegt.', { nur: 'husaren' }),
  c('feldwebel', 'Feldwebel ohne Ohren', 'trommel', 'mystiker', W(4, 2, 1, 1, 11, 5), 100, { nah: 'sponton' },
    { name: 'Brüllen', art: 'bruellen', ziel: 'selbst', text: 'Gegner in 2 Feldern legen eine Willensprobe ab. Wer sie nicht schafft, verliert seine nächste Aktion.' },
    { basis: 'Suit', teile: { Head: 'Worker', Legs: 'Swat', Feet: 'King' }, farben: { Suit: 'stoff', Tie: 'stoff2', White: 'stoff2', Swat: 'stoff2', Swat_Black: 'leder' }, ohne: ['Worker_Yellow'], koerper: [['mantel', { laenge: 0.6 }], 'kreuzgurt'], verband: true },
    'Hat sich als Erster die Ohren abgeschnitten. Hört seitdem nur noch seine eigene Stimme, und die sagt: weiter.', { nur: 'taube' }),

  // ---------- Die Feldscher von St. Lazarus ----------
  c('oberfeldscher', 'Oberfeldscher Haller', 'lazarus', 'hauptmann', W(4, 2, 2, 0, 13, 4), 120, { nah: 'knochensaege', fern: 'pistole', ruestung: 'ledermantel' },
    { name: 'Amputation', art: 'amputation', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff mit +2 Schaden. Wer davon niedergestreckt wird, steht in diesem Kampf nicht mehr auf.' },
    { basis: 'Suit', teile: { Legs: 'King', Feet: 'King' }, farben: { Suit: 'stoff', Tie: 'dunkel', White: 'stoff2' }, koerper: [['mantel', { laenge: 0.75 }], 'schuerze', 'kragen'] },
    'Hat mehr Gliedmaßen abgenommen, als er Patienten hatte.'),
  c('koloss', 'Flickwerk-Koloss', 'lazarus', 'waechter', W(3, 2, 0, 1, 16, 2), 100, { nah: 'fleischerbeil', zweit: 'schild' },
    { name: 'Fremde Haut', art: 'selbstheilung', ziel: 'selbst', wert: 5, text: 'Heilt sich um 5 Leben.' },
    { basis: 'King', teile: { Head: 'Worker', Body: 'Farmer' }, farben: { LightBlue: 'stoff', Beige: 'stoff2', Brown: 'leder' }, ohne: ['Worker_Yellow'], koerper: ['naehte', 'schuerze'], groesse: 1.12 },
    'Aus drei Grenadieren und einem Ochsen zusammengenäht. Die Nähte halten. Meistens.'),
  c('amputeur', 'Amputeur', 'lazarus', 'klinge', W(4, 3, 0, 0, 10, 2), 85, { nah: 'knochensaege', zweit: 'messer_links' },
    { name: 'Aderpresse', art: 'blutung_hieb', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff. Bei Treffer blutet das Ziel: 1 Schaden bei seinen nächsten 3 Aktivierungen.' },
    { basis: 'Farmer', teile: { Head: 'Worker', Legs: 'Worker', Feet: 'Worker' }, farben: { LightBlue: 'stoff2', Beige: 'stoff2', Brown: 'leder' }, ohne: ['Worker_Yellow'], koerper: ['schuerze', 'guertel'] },
    'Arbeitet schnell, weil die Patienten im Niemandsland nicht stillhalten.'),
  c('nagelschuetze', 'Nagelbüchsenschütze', 'lazarus', 'schuetze', W(4, 1, 2, 0, 9, 2), 80, { fern: 'nagelbuechse' },
    { name: 'Nagelhagel', art: 'flaeche_fern', ziel: 'gegner', text: 'Ein Schuss mit −1 Würfel auf das Ziel und alle Gegner direkt daneben.' },
    { basis: 'Swat', teile: { Head: 'Adventurer', Body: 'Suit' }, farben: { Suit: 'stoff', Tie: 'dunkel', White: 'stoff2', Swat: 'stoff', Swat_Black: 'leder' }, koerper: [['mantel', { laenge: 0.65 }], 'tornister'] },
    'Seine Büchse schießt Sargnägel. Die gibt es im Lazarett reichlich.'),
  c('schwester', 'Schwester der Stillen Hand', 'lazarus', 'mystiker', W(4, 0, 1, 0, 9, 3), 105, { nah: 'messer', zweit: 'laterne' },
    { name: 'Zusammennähen', art: 'naehen', ziel: 'nieder', rw: 1, wert: 5, text: 'Eine niedergestreckte Verbündete daneben steht mit 5 Leben wieder auf. Oder eine Verbündete daneben heilt 5 Leben.' },
    { basis: 'F_Medieval', farben: { DarkBrown: 'stoff', LightBrown: 'stoff2', Black: 'dunkel', Brown: 'stoff2' }, ohne: ['White'], koerper: ['schuerze'] },
    'Spricht nie. Näht schnell. Ihre Patienten stehen wieder auf, ob sie wollen oder nicht.'),
  c('schroepferin', 'Schröpferin', 'lazarus', 'mystiker', W(4, 0, 1, 0, 9, 3), 105, { nah: 'messer', zweit: 'laterne' },
    { name: 'Aderlass', art: 'saugen', ziel: 'gegner', rw: 4, wert: 3, text: 'Ein Gegner in 4 Feldern verliert 3 Leben, der schwächste Verbündete in 4 Feldern bekommt sie.' },
    { basis: 'F_Witch', teile: { Head: 'F_Medieval' }, farben: { Purple: 'akzent', Brown2: 'leder', DarkBrown: 'stoff', Brown: 'stoff2' }, ohne: ['White'], koerper: ['schuerze', 'egelglaeser'] },
    'Hält Blutegel in Gläsern am Gürtel und nennt jeden einzelnen beim Namen.', { nur: 'aderlass' }),
  c('kordonbrenner', 'Kordonbrenner', 'lazarus', 'schuetze', W(3, 1, 2, 1, 10, 2), 90, { fern: 'flammenwerfer', ruestung: 'ledermantel' },
    { name: 'Ausräuchern', art: 'flaeche_brand', ziel: 'feld', rw: 3, text: 'Ein Flammenstoß auf ein Feld in 3 Feldern und alle daneben. Alles darin brennt.' },
    { basis: 'Swat', teile: { Head: 'Worker' }, farben: { Swat: 'stoff', Swat_Black: 'leder' }, ohne: ['Worker_Yellow'], koerper: [['mantel', { laenge: 0.7 }]] },
    'Was hinter der Mauer ist, wird verbrannt. Was davor ist, auch.', { nur: 'kordon' }),
  c('maurer', 'Kordonmaurer', 'lazarus', 'waechter', W(3, 2, 0, 1, 14, 3), 95, { nah: 'keule', zweit: 'schild' },
    { name: 'Einmauern', art: 'mauer', ziel: 'feld', rw: 1, text: 'Ein freies Feld daneben wird zur Mauer. Sie versperrt Weg und Sicht.' },
    { basis: 'King', teile: { Head: 'Hoodie', Body: 'Worker', Legs: 'Worker' }, farben: { Worker_Vest: 'leder', Worker_Yellow: 'stoff2', LightBrown: 'stoff' }, koerper: ['schuerze'] },
    'Mauert seit 1721. Hat noch nie gefragt, wer auf der anderen Seite ist.', { nur: 'kordon' }),

  // ---------- Hallgrund & Söhne ----------
  c('direktor', 'Direktor Hallgrund', 'hallgrund', 'hauptmann', W(4, 2, 2, 0, 13, 4), 120, { nah: 'saebel', fern: 'revolver' },
    { name: 'Antreiben', art: 'antreiben', ziel: 'verbuendet', rw: 3, text: 'Ein Verbündeter in 3 Feldern, der in dieser Runde schon dran war, darf noch einmal.' },
    { basis: 'Suit', teile: { Legs: 'Suit', Feet: 'Suit' }, farben: { Suit: 'stoff', Tie: 'akzent', White: 'stoff2' }, koerper: [['mantel', { laenge: 0.68 }], 'kragen'] },
    'Der jüngste Sohn. Kommt persönlich, wenn die Quote nicht stimmt.'),
  c('kesselmann', 'Kesselmann', 'hallgrund', 'waechter', W(3, 2, 0, 0, 15, 2), 95, { nah: 'dampfhammer', ruestung: 'kesselblech' },
    { name: 'Überdruck', art: 'wirbel', ziel: 'selbst', wert: 4, text: 'Dampf schießt aus allen Ventilen: 4 Schaden an allen Gegnern direkt daneben.' },
    { basis: 'Worker', teile: { Head: 'Worker', Legs: 'King', Feet: 'King' }, farben: { Worker_Vest: 'leder', Worker_Yellow: 'stoff2', LightBrown: 'stoff' }, ohne: ['Worker_Yellow'], koerper: ['guertel'], groesse: 1.08 },
    'Steckt in einem Dampfkessel mit Armlöchern. Die Firma nennt es Schutzausrüstung.'),
  c('hauer', 'Hauer Nr. 4417', 'hallgrund', 'klinge', W(4, 3, 0, 0, 11, 2), 85, { nah: 'spitzhacke' },
    { name: 'Durchschlag', art: 'durchschlag', ziel: 'gegner', rw: 1, bonus: 1, text: 'Ein Nahkampfangriff, der Rüstung ignoriert und +1 Schaden macht.' },
    { basis: 'Farmer', teile: { Head: 'Worker', Legs: 'Worker', Feet: 'Worker' }, farben: { LightBlue: 'stoff', Beige: 'stoff2', Brown: 'leder' }, ohne: ['Worker_Yellow'], koerper: ['guertel'] },
    'Hatte mal einen Namen. Steht jetzt im Vertrag unter Sonstiges.'),
  c('nieter', 'Nieter', 'hallgrund', 'schuetze', W(4, 1, 2, 0, 10, 2), 80, { fern: 'nietbuechse' },
    { name: 'Festnieten', art: 'nieten', ziel: 'gegner', text: 'Ein Schuss. Bei Treffer kann sich das Ziel bei seiner nächsten Aktivierung nicht bewegen.' },
    { basis: 'Worker', teile: { Head: 'Hoodie', Feet: 'King' }, farben: { Worker_Vest: 'leder', Worker_Yellow: 'stoff2', LightBrown: 'stoff' }, koerper: ['schuerze', 'tornister'] },
    'Nietet Kesselbleche. Und Leute an Kesselbleche.'),
  c('buchhalter', 'Der Buchhalter', 'hallgrund', 'mystiker', W(4, 0, 1, 0, 9, 4), 100, { fern: 'pistole', zweit: 'kontorbuch' },
    { name: 'Pfändung', art: 'pfaenden', ziel: 'gegner', rw: 5, text: 'Ein Gegner in 5 Feldern verliert seine Fähigkeit und sein Hilfsmittel für diesen Kampf. Bringt 20 Taler.' },
    { basis: 'Suit', teile: { Head: 'Suit' }, farben: { Suit: 'stoff', Tie: 'dunkel', White: 'stoff2' }, ohne: ['Hair'], koerper: ['aermelschoner'] },
    'Führt über jeden Toten Buch. Die Schulden gehen auf die Erben über, und die Erben sind wir.'),
  c('inkassomann', 'Inkassomann', 'hallgrund', 'schuetze', W(4, 1, 2, 0, 10, 3), 85, { fern: 'schrotflinte' },
    { name: 'Letzte Mahnung', art: 'schuss_nah', ziel: 'gegner', rw: 3, text: 'Ein Schuss auf höchstens 3 Felder mit +2 Würfeln.' },
    { basis: 'Suit', teile: { Feet: 'King' }, farben: { Suit: 'stoff', Tie: 'akzent', White: 'stoff2' }, koerper: [['mantel', { laenge: 0.68 }]] },
    'Melone, Schrotflinte, Quittungsblock. Kommt immer zweimal.', { nur: 'inkasso' }),
  c('pfaender', 'Pfänder', 'hallgrund', 'klinge', W(4, 3, 0, 0, 11, 2), 85, { nah: 'totschlaeger', zweit: 'messer_links' },
    { name: 'Pfand nehmen', art: 'stehlen', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff. Bei Treffer nimmt er dem Ziel sein Hilfsmittel ab. Bringt nach dem Kampf 20 Taler.' },
    { basis: 'Worker', teile: { Head: 'Worker', Body: 'Suit' }, farben: { Suit: 'stoff', Tie: 'dunkel', White: 'stoff2', Worker_Vest: 'leder', LightBrown: 'stoff' }, ohne: ['Worker_Yellow'], koerper: ['guertel'] },
    'Nimmt, was nicht festgenagelt ist, und hat eine Zange für alles andere.', { nur: 'inkasso' }),
  c('giesser', 'Gießer', 'hallgrund', 'schuetze', W(3, 1, 2, 1, 11, 2), 90, { fern: 'giesskelle', ruestung: 'ledermantel' },
    { name: 'Abstich', art: 'flaeche_brand', ziel: 'feld', rw: 3, text: 'Flüssiges Eisen auf ein Feld in 3 Feldern und alle daneben. Alles darin brennt.' },
    { basis: 'Farmer', teile: { Head: 'Worker', Legs: 'King', Feet: 'King' }, farben: { LightBlue: 'stoff', Beige: 'stoff2', Brown: 'leder' }, ohne: ['Worker_Yellow'], koerper: ['schuerze'] },
    'Trägt eine Kelle mit flüssigem Eisen. Hat keine Augenbrauen mehr, und auch sonst wenig.', { nur: 'schmelze' }),

  // ---------- Der Gelbe Atem ----------
  c('atemprior', 'Der Atemprior', 'atem', 'hauptmann', W(4, 2, 2, 0, 13, 5), 120, { nah: 'rauchfass', fern: 'pistole' },
    { name: 'Segen des Atems', art: 'segen', ziel: 'selbst', wert: 3, text: 'Alle Verbündeten in 2 Feldern heilen 3 Leben und würfeln bis Rundenende mit +1 Würfel.' },
    { basis: 'Swat', teile: { Head: 'Worker', Body: 'Suit' }, farben: { Suit: 'stoff', Tie: 'akzent', White: 'stoff2', Swat: 'stoff', Swat_Black: 'leder' }, ohne: ['Worker_Yellow'], koerper: [['mantel', { laenge: 0.8 }], ['umhang', { rolle: 'akzent' }]] },
    'Trägt das Rauchfass, aus dem die Mutter spricht. Was sie sagt, übersetzt er großzügig.'),
  c('kesseltraeger', 'Kesselträger', 'atem', 'waechter', W(3, 2, 0, 1, 15, 3), 95, { nah: 'keule', zweit: 'schild' },
    { name: 'Ablassen', art: 'gas_um', ziel: 'selbst', text: 'Öffnet das Ventil: Gaswolke auf allen Feldern direkt neben ihm.' },
    { basis: 'Swat', teile: { Head: 'Worker' }, farben: { Swat: 'stoff', Swat_Black: 'leder' }, ohne: ['Worker_Yellow'], koerper: [['mantel', { laenge: 0.6 }], 'gaskessel'], groesse: 1.05 },
    'Schleppt einen Gaskessel auf dem Rücken. Wenn er stolpert, beten alle.'),
  c('grabenkeiler', 'Grabenkeiler', 'atem', 'klinge', W(4, 3, 0, 0, 11, 3), 85, { nah: 'nagelkeule' },
    { name: 'Wüten', art: 'doppel', ziel: 'gegner', rw: 1, text: 'Zwei Nahkampfangriffe hintereinander.' },
    { basis: 'Swat', teile: { Head: 'Worker', Body: 'Adventurer' }, farben: { Green: 'stoff', LightGreen: 'stoff2', Swat: 'stoff', Swat_Black: 'leder' }, ohne: ['Worker_Yellow'], koerper: [['mantel', { laenge: 0.5 }], 'guertel'] },
    'Geht als Erster über die Brustwehr, singend, mit einer Keule voller Hufnägel.'),
  c('spruehler', 'Sprüher', 'atem', 'schuetze', W(4, 1, 2, 0, 10, 2), 85, { fern: 'gaswerfer' },
    { name: 'Dauerstrahl', art: 'gas_feld', ziel: 'feld', rw: 4, text: 'Gaswolke auf ein Feld in 4 Feldern und alle daneben.' },
    { basis: 'Swat', teile: { Head: 'Worker' }, farben: { Swat: 'stoff', Swat_Black: 'leder' }, ohne: ['Worker_Yellow'], koerper: [['mantel', { laenge: 0.66 }]] },
    'Füllt Gräben mit Gas wie andere Leute Badewannen.'),
  c('saengerin', 'Die Sängerin', 'atem', 'mystiker', W(4, 0, 1, 0, 9, 4), 105, { nah: 'messer' },
    { name: 'Gelbes Lied', art: 'gas_feld', ziel: 'feld', rw: 5, text: 'Gaswolke auf ein Feld in 5 Feldern und alle daneben.' },
    { basis: 'F_Witch', teile: { Head: 'F_Medieval' }, farben: { Purple: 'stoff', Brown2: 'leder', DarkBrown: 'stoff', Brown: 'stoff2' }, ohne: ['White'], koerper: [['umhang', { rolle: 'akzent' }]] },
    'Singt im Gas, und das Gas hört zu. Ihre Maske hat kein Mundstück mehr, nur ein Loch.'),
  c('erstickter', 'Erstickter', 'atem', 'klinge', W(3, 3, 0, 0, 14, 5), 85, { nah: 'bajonett' },
    { name: 'Letzter Atem', art: 'hieb_plus', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff mit +1 Würfel und +1 Schaden.' },
    { basis: 'Swat', teile: { Head: 'Worker', Body: 'Adventurer' }, farben: { Green: 'stoff', LightGreen: 'stoff2', Swat: 'stoff', Swat_Black: 'leder', Skin: 'leiche' }, ohne: ['Worker_Yellow'], koerper: [['mantel', { laenge: 0.55 }]] },
    'Ist im Gas gestorben und hat es nicht gemerkt. Singt mit blauen Lippen weiter.', { nur: 'chor' }),
  c('gasoffizier', 'Gasoffizier Dr. Lenz', 'atem', 'mystiker', W(4, 1, 2, 0, 10, 4), 105, { fern: 'pistole', zweit: 'klemmbrett' },
    { name: 'Versuchsreihe', art: 'gas_feld', ziel: 'feld', rw: 5, wahl: true, text: 'Gaswolke nach Wahl auf ein Feld in 5 Feldern und alle daneben.' },
    { basis: 'Suit', teile: { Head: 'Worker', Legs: 'King', Feet: 'King' }, farben: { Suit: 'stoff2', Tie: 'dunkel', White: 'stoff2' }, ohne: ['Worker_Yellow'], koerper: [['mantel', { laenge: 0.75, rolle: 'stoff2' }]] },
    'Hat das Gas erfunden, nie daran geglaubt und notiert jede Wirkung auf einem Klemmbrett.', { nur: 'gasabteilung' }),
]);

// Grundcharaktere je Oberrubrik und Rolle
export const GRUND = {
  trommel: { hauptmann: 'oberst', waechter: 'grenadier', klinge: 'pionier', schuetze: 'musketier', mystiker: 'trommler' },
  lazarus: { hauptmann: 'oberfeldscher', waechter: 'koloss', klinge: 'amputeur', schuetze: 'nagelschuetze', mystiker: 'schwester' },
  hallgrund: { hauptmann: 'direktor', waechter: 'kesselmann', klinge: 'hauer', schuetze: 'nieter', mystiker: 'buchhalter' },
  atem: { hauptmann: 'atemprior', waechter: 'kesseltraeger', klinge: 'grabenkeiler', schuetze: 'spruehler', mystiker: 'saengerin' },
};
// Die 5 Charaktere, die eine Unterrubrik anwerben kann
export function listeVon(unter) {
  const u = UNTER[unter], g = GRUND[u.ober];
  return ROLLEN_REIHE.map(r => (u.tausch && u.tausch[r]) || g[r]);
}

// ---------- Ausrüstung ----------
// platz: nah, fern, ruestung, kopf, zweit, hilfs. taler/blut: Preis. nur: auf Oberrubriken beschränkt.
// Nah/Fern: schaden, rw (Reichweite), wuerfel (+/−), zweihand. Besonderes: brand, blutung, gas, panzerbrechend.
const a = (id, name, platz, taler, werte = {}, extra = {}) => [id, { id, name, platz, taler, blut: 0, ...werte, ...extra }];
export const AUSRUESTUNG = Object.fromEntries([
  // Nahkampf
  a('messer', 'Messer', 'nah', 10, { schaden: 3 }, { bild: 'dolch' }),
  a('bajonett', 'Bajonett', 'nah', 10, { schaden: 3 }, { bild: 'dolch' }),
  a('saebel', 'Säbel', 'nah', 25, { schaden: 4 }, { bild: 'saebel' }),
  a('keule', 'Keule', 'nah', 15, { schaden: 4 }, { bild: 'keule' }),
  a('totschlaeger', 'Totschläger', 'nah', 20, { schaden: 4, wuerfel: 1 }, { bild: 'totschlaeger', text: '+1 Würfel' }),
  a('nagelkeule', 'Nagelkeule', 'nah', 25, { schaden: 4, blutung: true }, { bild: 'nagelkeule', text: 'Treffer bluten', nur: ['atem'] }),
  a('axt', 'Pionieraxt', 'nah', 30, { schaden: 5, zweihand: true }, { bild: 'axt', text: 'Zweihändig' }),
  a('knochensaege', 'Knochensäge', 'nah', 25, { schaden: 4, blutung: true }, { bild: 'knochensaege', text: 'Treffer bluten', nur: ['lazarus'] }),
  a('fleischerbeil', 'Fleischerbeil', 'nah', 30, { schaden: 5 }, { bild: 'beil', nur: ['lazarus'] }),
  a('spitzhacke', 'Spitzhacke', 'nah', 30, { schaden: 5, zweihand: true, panzerbrechend: 1 }, { bild: 'spitzhacke', text: 'Zweihändig, ignoriert 1 Rüstung', nur: ['hallgrund'] }),
  a('dampfhammer', 'Dampfhammer', 'nah', 70, { schaden: 6, zweihand: true, panzerbrechend: 1 }, { bild: 'dampfhammer', text: 'Zweihändig, ignoriert 1 Rüstung', nur: ['hallgrund'] }),
  a('sponton', 'Sponton', 'nah', 35, { schaden: 5, zweihand: true }, { bild: 'hellebarde', text: 'Zweihändig', nur: ['trommel'] }),
  a('rauchfass', 'Rauchfass', 'nah', 40, { schaden: 3, gas: true }, { bild: 'weihrauch', text: 'Treffer hinterlassen Gas', nur: ['atem'] }),
  a('zweihaender', 'Zweihänder', 'nah', 55, { schaden: 6, zweihand: true }, { bild: 'zweihaender', text: 'Zweihändig' }),
  a('reliquienklinge', 'Reliquienklinge', 'nah', 0, { schaden: 6, brand: true }, { bild: 'flammenschwert', blut: 2, text: 'Treffer setzen in Brand' }),
  // Fernkampf
  a('pistole', 'Pistole', 'fern', 30, { schaden: 4, rw: 4 }, { bild: 'pistole' }),
  a('revolver', 'Revolver', 'fern', 45, { schaden: 4, rw: 5, wuerfel: 1 }, { bild: 'pistole', text: '+1 Würfel' }),
  a('muskete', 'Muskete mit Bajonett', 'fern', 40, { schaden: 5, rw: 8, zweihand: true, bajonett: 4 }, { bild: 'muskete', text: 'Zweihändig, im Nahkampf 4 Schaden', nur: ['trommel'] }),
  a('gewehr', 'Repetiergewehr', 'fern', 60, { schaden: 5, rw: 10, zweihand: true, bajonett: 3 }, { bild: 'gewehr', text: 'Zweihändig' }),
  a('schrotflinte', 'Schrotflinte', 'fern', 45, { schaden: 5, rw: 5, wuerfel: 1, zweihand: true }, { bild: 'schrotflinte', text: 'Zweihändig, +1 Würfel' }),
  a('nagelbuechse', 'Nagelbüchse', 'fern', 40, { schaden: 4, rw: 6, zweihand: true, blutung: true }, { bild: 'donnerbuechse', text: 'Zweihändig, Treffer bluten', nur: ['lazarus'] }),
  a('nietbuechse', 'Nietbüchse', 'fern', 45, { schaden: 4, rw: 6, zweihand: true, panzerbrechend: 1 }, { bild: 'nietbuechse', text: 'Zweihändig, ignoriert 1 Rüstung', nur: ['hallgrund'] }),
  a('gaswerfer', 'Gaswerfer', 'fern', 55, { schaden: 3, rw: 3, zweihand: true, gas: true }, { bild: 'gaswerfer', text: 'Zweihändig, hinterlässt Gas', nur: ['atem'] }),
  a('flammenwerfer', 'Flammenwerfer', 'fern', 70, { schaden: 4, rw: 3, zweihand: true, brand: true }, { bild: 'flammenwerfer', text: 'Zweihändig, setzt in Brand', nur: ['lazarus', 'atem'] }),
  a('giesskelle', 'Gießkelle', 'fern', 40, { schaden: 4, rw: 3, zweihand: true, brand: true }, { bild: 'giesskelle', text: 'Zweihändig, setzt in Brand', nur: ['hallgrund'] }),
  a('scharfschuetzengewehr', 'Scharfschützengewehr', 'fern', 0, { schaden: 6, rw: 14, wuerfel: 1, zweihand: true }, { bild: 'gewehr', blut: 2, text: 'Zweihändig, +1 Würfel' }),
  // Rüstung
  a('ledermantel', 'Ledermantel', 'ruestung', 15, { ruest: 1 }, { bild: 'leder' }),
  a('kuerass', 'Kürass', 'ruestung', 45, { ruest: 2 }, { bild: 'kuerass' }),
  a('kesselblech', 'Kesselblech', 'ruestung', 35, { ruest: 2, bew: -1 }, { bild: 'kesselblech', text: '−1 Bewegung' }),
  a('grabenpanzer', 'Grabenpanzer', 'ruestung', 0, { ruest: 3, bew: -1 }, { bild: 'grabenpanzer', blut: 2, text: '−1 Bewegung' }),
  // Kopf
  a('dreispitz', 'Dreispitz', 'kopf', 10, { wille: 1 }, { bild: 'dreispitz', nur: ['trommel'] }),
  a('grenadiermuetze', 'Grenadiermütze', 'kopf', 15, { wille: 1 }, { bild: 'grenadiermuetze', nur: ['trommel'] }),
  a('baerenfell', 'Bärenfellmütze', 'kopf', 15, { wille: 1 }, { bild: 'baerenfell', nur: ['trommel'] }),
  a('pferdeschaedel', 'Pferdeschädel', 'kopf', 20, { wille: 2 }, { bild: 'pferdeschaedel', nur: ['trommel'] }),
  a('stahlhelm', 'Stahlhelm', 'kopf', 20, { ruest: 1 }, { bild: 'stahlhelm', text: '+1 Rüstung' }),
  a('gasmaske', 'Gasmaske', 'kopf', 20, { gasimmun: true }, { bild: 'gasmaske', text: 'Immun gegen Gas', nicht: ['atem'] }),
  a('schnabelmaske', 'Schnabelmaske', 'kopf', 25, { gasimmun: true, seucheimmun: true }, { bild: 'schnabelmaske', text: 'Immun gegen Gas und Seuche', nur: ['lazarus'] }),
  a('haube', 'Schwesternhaube', 'kopf', 10, { wille: 1 }, { bild: 'haube', nur: ['lazarus'] }),
  a('zylinder', 'Zylinder', 'kopf', 15, { wille: 1 }, { bild: 'zylinder', nur: ['hallgrund'] }),
  a('melone', 'Melone', 'kopf', 10, { wille: 1 }, { bild: 'melone', nur: ['hallgrund'] }),
  // Zweite Hand
  a('schild', 'Schild', 'zweit', 25, { ruest: 1 }, { bild: 'schild', text: '+1 Rüstung, nicht mit Zweihandwaffen' }),
  a('laterne', 'Laterne', 'zweit', 10, { laterne: true }, { bild: 'laterne', text: 'Verbündete daneben +1 Wille' }),
  a('fackel', 'Fackel', 'zweit', 10, { brand: true }, { bild: 'fackel', text: 'Nahkampftreffer setzen in Brand' }),
  a('messer_links', 'Zweites Messer', 'zweit', 10, { wuerfelNah: 1 }, { bild: 'dolch', text: '+1 Würfel im Nahkampf' }),
  a('trommel', 'Stille Trommel', 'zweit', 0, {}, { bild: 'trommel', fest: true }),
  a('kontorbuch', 'Kontorbuch', 'zweit', 0, {}, { bild: 'buch', fest: true }),
  a('klemmbrett', 'Klemmbrett', 'zweit', 0, {}, { bild: 'klemmbrett', fest: true }),
  // Hilfsmittel (einmal pro Kampf, kostet die Aktion)
  a('granate', 'Granate', 'hilfs', 25, { art: 'granate', rw: 4, schaden: 4 }, { bild: 'granaten', text: 'Wurf auf 4 Felder: 4 Schaden am Ziel und daneben' }),
  a('verband', 'Verband', 'hilfs', 10, { art: 'verband', wert: 4 }, { bild: 'tasche', text: 'Heilt 4 Leben bei sich oder daneben' }),
  a('schnaps', 'Schnaps', 'hilfs', 5, { art: 'schnaps' }, { bild: 'flasche', text: 'Bis Rundenende +1 Würfel und +2 Wille' }),
  a('rauchtopf', 'Rauchtopf', 'hilfs', 15, { art: 'rauch', rw: 3 }, { bild: 'tasche', text: 'Rauch auf ein Feld in 3 Feldern und daneben, versperrt 2 Runden die Sicht' }),
]);
export const PLAETZE = ['nah', 'fern', 'ruestung', 'kopf', 'zweit', 'hilfs'];

// Ausrüstung wird gekauft: Charaktere kommen nur mit ihren festen Stücken (Trommel, Kontorbuch, Klemmbrett).
// Die bisherige Grundausrüstung bleibt als Empfehlung; ihr Wert ist aus dem Preis herausgerechnet.
const wertVon = ausr => Object.values(ausr).reduce((t, i) => t + (AUSRUESTUNG[i]?.fest ? 0 : AUSRUESTUNG[i]?.taler || 0), 0);
for (const d of Object.values(CHARAKTERE)) {
  d.empfohlen = d.start;
  d.start = Object.fromEntries(Object.entries(d.start).filter(([, i]) => AUSRUESTUNG[i]?.fest));
  d.kosten = Math.max(30, Math.round((d.kosten - wertVon(d.empfohlen)) / 5) * 5) + (d.ober === 'atem' ? 10 : 0);
}
export const ausruestungsWert = wertVon;
export const PLATZ_NAME = { nah: 'Nahkampf', fern: 'Fernkampf', ruestung: 'Rüstung', kopf: 'Kopf', zweit: 'Zweite Hand', hilfs: 'Hilfsmittel' };

// Startkapital und Bandengröße
export const START = { taler: 1000, blut: 4 };
export const MAX_BANDE = 8, MAX_IM_KAMPF = 6, MIN_IM_KAMPF = 3;
export const ERFAHRUNG = [2, 5, 9, 14, 20];   // Gesamt-Erfahrung für Stufe 2, 3, ...

// Kosten eines Charakters in einer Unterrubrik
export function kostenVon(id, unter) {
  const d = CHARAKTERE[id];
  return { taler: Math.round(d.kosten * (unter === 'grube' ? 0.8 : 1)), blut: d.blut };
}
export function darfTragen(item, ober, unter) {
  const i = AUSRUESTUNG[item];
  if (!i) return false;
  if (i.nur && !i.nur.includes(ober)) return false;
  if (i.nicht && i.nicht.includes(ober)) return false;
  if (unter === 'husaren' && i.platz === 'fern' && !['pistole', 'revolver'].includes(item)) return false;
  return true;
}
