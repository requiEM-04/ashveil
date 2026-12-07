// Die Welt: Oberrubriken, Unterrubriken, Charaktere und Ausrüstung. Nur Daten, keine Regeln.
import { ZUORDNUNG, KLASSEN_REIHE } from './klassen.js?v=2.13.0';
// Werte: bew (Felder), nah und fern (Bonus auf 2W6), ruest (zieht Schaden ab), leben, wille (Bonus auf Willensproben).

export const WELT_TEXT = 'Um das Jahr 1054 ließ sich Bischof Aurelian in den Karpaten von Gestalten aus Licht verführen, die sich Engel nannten. Es waren Dämonen. In der Nacht seines letzten Rituals brach unter einem Heiligtum der Boden auf, und aus dem Schlund stieg schwarzer Atem. Der Erzengel Michael schlug die Dämonen zurück und versiegelte die Öffnung, doch die Wunde blieb. Dämonenblut sickerte in die Erde und wächst dort bis heute als rote Kristalle nach: die Blutsteine. Rund um den Schlund liegt seither das Niemandsland, ein Landstrich, in dem die Zeit nicht mehr gerade läuft. Wer den Irrlichtern folgt, kommt in einem anderen Jahrhundert heraus, und so stehen dort Ordensritter neben Gasmasken und Musketen neben Dampfhämmern. Kirche, Kalifat, der Freistaat der Wissenschaft und die Häretiker kämpfen um die Blutsteine. Wer sie trägt, wird stärker und übersteht Wunden, die ihn hätten töten müssen. Doch das Blut bindet an die Hölle.';

export const OBER = {
  kirche: {
    name: 'Die Kirche', jahr: 1054, farbe: '#A8574A',
    text: 'Die Kirche hält die Gemeinden zusammen und bewahrt das Wissen über die erste Beschwörung. Ihre Heere kämpfen im Namen des Himmels, aber ihre Anführer müssen entscheiden, wann Gnade Leben rettet und wann sie weiteres Unheil ermöglicht.',
    regel: { name: 'Standhaft', text: 'Solange ein Heiler, Magier oder Reliquienträger der Kirche steht, darf jede Figur, die auf 0 Leben fällt, eine Willensprobe ablegen. Gelingt sie, bleibt sie mit 1 Leben stehen (einmal pro Kampf).' },
  },
  kalifat: {
    name: 'Das Kalifat', jahr: null, farbe: '#B08A4E',
    text: 'Das Kalifat ist kein einheitlicher Gegner der Kirche, sondern eine eigene Macht im selben Krieg. Seine Gelehrten, Richter und Feldherren streiten darüber, ob die übernatürlichen Feinde als Prüfung, Verführung oder sichtbare Gefahr zu verstehen sind. Manche schließen Bündnisse mit christlichen Mächten, andere verteidigen ihre Grenzen allein.',
    regel: { name: 'Heilkunst', text: 'Wer höchstens noch halbes Leben hat, heilt zu Beginn seiner Aktivierung 3 Leben. Nach dem Kampf würfeln ihre Verwundeten mit +2.' },
  },
  freistaat: {
    name: 'Der Freistaat der Wissenschaft', jahr: null, farbe: '#7E8DA6',
    text: 'Der Freistaat entsteht aus Städten, Werkstätten und Gelehrtenhäusern, die sich weigern, ihre Sicherheit ausschließlich religiösen Autoritäten anzuvertrauen. Er beobachtet, misst und baut. Seine Methoden retten Leben und fordern zugleich Opfer: Wer Menschen zu Material erklärt, kann bald nicht mehr unterscheiden, ob er sie schützt oder verbraucht.',
    regel: { name: 'Material', text: 'Jeder Gegner, den sie niederstrecken, bringt 10 Taler.' },
  },
  haeretiker: {
    name: 'Die Häretiker und Dämonen', jahr: 1054, farbe: '#7A9A5A',
    text: 'Dämonen, Besessene, Bluttrinker, Kultisten und wiedererweckte Tote. Nicht alle gehorchen derselben Macht, und manche menschlichen Anführer glauben noch immer, sie könnten die Hölle für eigene Zwecke benutzen. Sie irren sich: Die Dämonen müssen nicht gewinnen, solange ihre Anhänger aus freien Stücken immer weitergehen.',
    regel: { name: 'Schwarzer Atem', text: 'Immun gegen Höllendunst.' },
  },
};
export const OBER_REIHE = ['kirche', 'kalifat', 'freistaat', 'haeretiker'];

export const UNTER = {
  // Die Kirche
  katholisch: {
    ober: 'kirche', name: 'Katholische Kirche', akzent: '#7A1F1C',
    text: 'Organisiert, hierarchisch und geprägt von Orden, Reliquien und zentralen Kreuzzügen. Sie sucht Einheit unter Rom, auch wenn ihre Befehlshaber nicht immer einer Meinung sind.',
    regel: { name: 'Kreuzzug', text: 'Alle +1 Bewegung und +1 Nahkampf, Sturmangriffe mit +2 statt +1 Würfel. Als Fernkampfwaffen nur Pistole und Revolver, außer für Schützen.' },
    tausch: { krieger: 'kreuzritter' },
  },
  orthodox: {
    ober: 'kirche', name: 'Orthodoxe Kirche', akzent: '#6B5A2A',
    text: 'Getragen von Patriarchaten, Klöstern und lokalen Gemeinden. Sie schützt alte Liturgien und heilige Orte; ihre Kräfte handeln oft eigenständig und kennen das Land besser als die großen Heere.',
    regel: { name: 'Schweigegelübde', text: 'Kein Standhaft. Dafür gelingen Willensproben immer, und im Nahkampf würfeln sie mit +1 Würfel.' },
    tausch: { heiler: 'starez' },
  },
  protestanten: {
    ober: 'kirche', name: 'Protestanten', akzent: '#3A3F46',
    text: 'In dieser Geschichte entstehen reformatorische Bewegungen früher und unter dem Druck des langen Krieges. Sie betonen Schrift, Gewissen und die Verantwortung jedes Einzelnen. Ihre Verbände sind oft weniger zentralisiert und misstrauen religiöser Macht, auch wenn sie selbst für den Glauben kämpfen.',
    regel: { name: 'Gemeinsame Salve', text: 'Wer schießt und direkt neben sich einen Verbündeten mit Schusswaffe hat, bekommt +1 Würfel.' },
    tausch: { magier: 'prediger' },
  },
  // Das Kalifat
  grenzritter: {
    ober: 'kalifat', name: 'Die Grenzritter', akzent: '#7A2A22',
    text: 'Bewegliche Reiter und Grenztruppen, die Pässe, Karawanenwege und heilige Stätten sichern. Sie schlagen schnell zu und ziehen sich zurück, bevor eine größere Streitmacht sie einkreisen kann.',
    regel: { name: 'Zuschlagen und verschwinden', text: 'Alle +2 Bewegung, +1 Nahkampf und +1 Leben. Lösen sich ohne Hieb aus dem Nahkampf, auch beim Laufen.' },
    tausch: { schuetze: 'reiterschuetze' },
  },
  weisheit: {
    ober: 'kalifat', name: 'Die Häuser der Weisheit', akzent: '#2F5A5A',
    text: 'Gelehrte, Heiler und Übersetzer, die Berichte über Dämonen, Besessenheit und verdorbenes Blut sammeln. Sie unterstützen Armeen mit Wissen, Medizin und Schutzzeichen, geraten aber mit denen in Konflikt, die jedes Studium des Verbotenen untersagen wollen.',
    regel: { name: 'Schutzzeichen', text: 'Alle +1 Wille und +1 Leben. Immun gegen Höllendunst und Fäulnis.' },
    tausch: { magier: 'uebersetzer' },
  },
  waqf: {
    ober: 'kalifat', name: 'Die Wächter der Waqf-Stiftungen', akzent: '#3D5A3A',
    text: 'Hüter von Hospitälern, Brunnen, Schulen und Zufluchtsorten. Ihre Kämpfer verteidigen die Menschen und Versorgungslinien, auf denen ganze Feldzüge beruhen. Sie kämpfen aus Pflicht gegenüber den Lebenden, selbst wenn Herrscher oder Heerführer sie im Stich lassen.',
    regel: { name: 'Pflicht', text: 'Alle +3 Leben.' },
    tausch: { krieger: 'brunnenwaechter' },
  },
  // Der Freistaat der Wissenschaft
  corpus: {
    ober: 'freistaat', name: 'Corpus Humanae', akzent: '#5A6E4A',
    text: 'Ärzte und Experimentatoren, die Menschen durch Eingriffe, Arzneien und fremdes Blut stärker machen wollen. Ihre Erfolge sind real, aber nie ohne Preis.',
    regel: { name: 'Verstärkte Körper', text: 'Alle außer dem Hauptmann +2 Leben, aber −1 Wille.' },
    tausch: { berserker: 'versuchsperson' },
  },
  ballisticum: {
    ober: 'freistaat', name: 'Collegium Ballisticum', akzent: '#8A4A22',
    text: 'Artilleristen, Waffenschmiede und Erfinder, die neue Geschütze, Sprengstoffe und Belagerungsmaschinen entwickeln. Sie sehen jede dämonische Kreatur als Problem, das sich beobachten und mit der richtigen Waffe lösen lässt.',
    regel: { name: 'Brandgeschosse', text: 'Fernkampftreffer setzen kurz in Brand. Selbst immun gegen Brand.' },
    tausch: { schuetze: 'kanonier' },
  },
  recuperatoren: {
    ober: 'freistaat', name: 'Cohors Recuperatorum', akzent: '#5A5148',
    text: 'Eine improvisierte Miliz aus Plünderern, Deserteuren und Überläufern aller Fraktionen. Sie nehmen Waffen, Kleidung und Taktiken von jedem, der sie zurücklässt, und kämpfen mit dem, was sie finden.',
    regel: { name: 'Was andere zurücklassen', text: 'Dürfen Ausrüstung aller Fraktionen tragen. Gegen angeschlagene Figuren +1 Würfel und +1 Schaden. Nach jedem Sieg 30 Taler extra.' },
    tausch: { schurke: 'pluenderer', schuetze: 'deserteur' },
  },
  // Die Häretiker und Dämonen
  beelzebub: {
    ober: 'haeretiker', name: 'Legion des Beelzebub', akzent: '#7A7A2A',
    text: 'Die Fliegenkrone. Sie verdirbt Nahrung, Wasser und Gemeinschaften, bis Menschen ihre Nachbarn als Ursache des Elends verfolgen.',
    regel: { name: 'Fäulnis', text: 'Ihre Treffer verbreiten Fäulnis: 1 Schaden bei der nächsten Aktivierung. Selbst immun dagegen.' },
    tausch: { schurke: 'brunnenvergifter' },
  },
  lilith: {
    ober: 'haeretiker', name: 'Legion der Lilith', akzent: '#3A2A46',
    text: 'Die Erste Nacht. Sie sammelt Ausgestoßene und Rachsüchtige und verspricht ihnen Selbstbestimmung, bis Freiheit zur Grausamkeit wird.',
    regel: { name: 'Rachedurst', text: 'Jeder Nahkampftreffer heilt den Angreifer um 2. Nach jedem Sieg 1 Blutstein extra.' },
    tausch: { hexer: 'nachtmahr' },
  },
  baphomet: {
    ober: 'haeretiker', name: 'Legion des Baphomet', akzent: '#2A3A5A',
    text: 'Der Schwarze Zirkel. Er verspricht Erkenntnis und technische Macht und macht seine Diener zu Versuchsanordnungen für Kräfte, die sie nicht verstehen.',
    regel: { name: 'Versuchsanordnung', text: 'Ihre Dunst-Fähigkeiten wählen die Sorte: Schwefel (in der Runde des Ausbringens 3 statt 2 Schaden), Ätzdunst (Blutung) oder Blenddunst (−2 Bewegung, −1 Würfel).' },
    tausch: { magier: 'zirkelmagister' },
  },
};
export const UNTER_VON = { kirche: ['katholisch', 'orthodox', 'protestanten'], kalifat: ['grenzritter', 'weisheit', 'waqf'], freistaat: ['corpus', 'ballisticum', 'recuperatoren'], haeretiker: ['beelzebub', 'lilith', 'baphomet'] };

export const ROLLEN = {
  hauptmann: { name: 'Hauptmann', text: 'Führt die Bande. Kostet Blutsteine.' },
  waechter: { name: 'Wächter', text: 'Steht vorne und hält viel aus.' },
  klinge: { name: 'Klinge', text: 'Nahkampf mit viel Schaden.' },
  schuetze: { name: 'Schütze', text: 'Kämpft aus der Ferne.' },
  mystiker: { name: 'Mystiker', text: 'Unterstützt, heilt oder verflucht.' },
};
export const ROLLEN_REIHE = ['hauptmann', 'waechter', 'klinge', 'schuetze', 'mystiker'];

// Eigene Fähigkeit jeder Figur (Signatur): kostet Kraft und die Aktion. art bestimmt das Verhalten in regeln.js, die Klasse steht in klassen.js.
// ziel: 'selbst' | 'verbuendet' | 'gegner' | 'feld' | 'nieder' (niedergestreckter Verbündeter); rw: Reichweite in Feldern
const c = (id, name, ober, rolle, werte, kosten, start, faehigkeit, aussehen, text, extra = {}) =>
  [id, { id, name, ober, rolle, werte, kosten, blut: rolle === 'hauptmann' ? 2 : 0, start, faehigkeit, aussehen, text, ...extra }];
const W = (bew, nah, fern, ruest, leben, wille) => ({ bew, nah, fern, ruest, leben, wille });

export const CHARAKTERE = Object.fromEntries([
  // ---------- Die Kirche ----------
  c('feldpraelat', 'Feldprälat Severin', 'kirche', 'hauptmann', W(4, 2, 2, 1, 14, 4), 120, { nah: 'saebel', fern: 'pistole' },
    { name: 'Im Namen des Himmels', art: 'befehl_fern', ziel: 'selbst', text: 'Alle verbündeten Figuren in 3 Feldern schießen bis Rundenende mit +1 Würfel.' },
    { basis: 'Suit', teile: { Legs: 'King', Feet: 'King' }, farben: { Suit: 'stoff', Tie: 'akzent', White: 'stoff2' }, kopf: ['krempenhut'], koerper: [['mantel', { laenge: 0.85 }], ['umhang', { rolle: 'akzent' }], 'kragen', 'brustkreuz'], haar: 'grau' },
    'Segnet die Kanonen vor dem Gefecht und die Toten danach. Entscheidet jeden Tag neu, wem er Gnade schuldet.'),
  c('kirchengardist', 'Kirchengardist', 'kirche', 'waechter', W(3, 2, 1, 2, 14, 3), 95, { fern: 'muskete' },
    { name: 'Mauer aus Glauben', art: 'wall', ziel: 'selbst', text: 'Bis zu seiner nächsten Aktivierung +1 Rüstung, und wer ihn im Nahkampf angreift, würfelt mit −1 Würfel.' },
    { basis: 'King', teile: { Head: 'Adventurer', Body: 'Suit', Legs: 'Swat' }, farben: { Suit: 'stoff', Tie: 'akzent', White: 'stoff2', Swat: 'stoff2', Swat_Black: 'leder' }, kopf: ['kammhelm'], koerper: [['mantel', { laenge: 0.6 }], 'kreuzgurt'] },
    'Bewacht Altäre, Reliquien und den Feldprälaten, in dieser Reihenfolge.'),
  c('bussgaenger', 'Bußgänger', 'kirche', 'klinge', W(4, 3, 0, 1, 11, 2), 85, { nah: 'flegel' },
    { name: 'Bußhieb', art: 'durchschlag', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff, der Rüstung ignoriert.' },
    { basis: 'Farmer', teile: { Head: 'Adventurer', Legs: 'Swat', Feet: 'King' }, farben: { LightBlue: 'stoff2', Beige: 'stoff2', Brown: 'leder', Swat: 'stoff2', Swat_Black: 'leder' }, kopf: ['kapuze_stoff', 'dornenkrone'], koerper: ['guertel', 'verband'], kacheln: { stoff2: 'sackleinen' } },
    'Trägt seine Sünden als Narben und seinen Flegel als Gebet. Bittet um Vergebung, bevor er zuschlägt.'),
  c('gemeindeschuetze', 'Musketier der Gemeinde', 'kirche', 'schuetze', W(4, 1, 2, 1, 9, 2), 80, { fern: 'muskete' },
    { name: 'Gezielter Schuss', art: 'schuss_gezielt', ziel: 'gegner', schaden: 2, text: 'Ein Schuss mit +1 Würfel und +2 Schaden.' },
    { basis: 'Suit', teile: { Legs: 'Swat', Feet: 'Worker' }, farben: { Suit: 'stoff', Tie: 'stoff2', White: 'stoff2', Swat: 'stoff2', Swat_Black: 'leder' }, koerper: [['mantel', { laenge: 0.55 }], 'kreuzgurt', 'tornister'], haar: 'grau' },
    'Hat das Vaterunser und das Laden der Muskete am selben Tag gelernt. Beides dauert bei ihm gleich lang.'),
  c('kaplan', 'Feldkaplan', 'kirche', 'mystiker', W(4, 0, 1, 1, 9, 4), 100, { nah: 'messer', zweit: 'gebetbuch' },
    { name: 'Choral', art: 'befehl_marsch', ziel: 'selbst', text: 'Alle Verbündeten bekommen bis Rundenende +1 Bewegung und +1 Würfel im Nahkampf.' },
    { basis: 'Suit', teile: { Head: 'Hoodie', Legs: 'Suit', Feet: 'Worker' }, farben: { Suit: 'stoff', Tie: 'stoff2', White: 'stoff2' }, koerper: [['mantel', { laenge: 0.9 }], 'kragen', 'brustkreuz'] },
    'Singt, während die anderen sterben, und solange er singt, sterben weniger.'),
  c('kreuzritter', 'Kreuzritter', 'kirche', 'schuetze', W(5, 2, 2, 1, 10, 2), 85, { nah: 'saebel', fern: 'pistole' },
    { name: 'Sturm des Ordens', art: 'attacke', ziel: 'gegner', rw: 4, text: 'Stürmt bis zu 4 Felder auf einen Gegner zu und greift ihn mit +1 Würfel im Nahkampf an.' },
    { basis: 'King', ohne: ['Gold'], teile: { Legs: 'Swat' }, farben: { Blue: 'stoff2', Beige: 'stoff2', Swat: 'stoff', Swat_Black: 'leder' }, kopf: ['topfhelm'], koerper: ['wappenrock', 'brustkreuz', 'kreuzgurt'] },
    'Hat das Gelübde abgelegt, nie zurückzuweichen. Hat seitdem viele Wege nach vorn gefunden.', { nur: 'katholisch' }),
  c('reliquientraeger', 'Reliquienträger', 'kirche', 'waechter', W(4, 2, 0, 2, 13, 3), 95, { nah: 'streitkolben', zweit: 'schild' },
    { name: 'Reliquienstoß', art: 'stoss', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff. Bei Treffer wird das Ziel zurückgestoßen und kann sich bei seiner nächsten Aktivierung nicht bewegen.' },
    { basis: 'King', ohne: ['Gold'], farben: { Blue: 'stoff', Beige: 'stoff2' }, kopf: ['kammhelm'], koerper: ['rueckenbanner', ['mantel', { laenge: 0.5 }], 'brustkreuz'], haar: 'grau' },
    'Trägt den Knochen eines Heiligen auf dem Rücken. Wer ihn angreift, greift den Heiligen an.'),
  c('starez', 'Starez Ilarion', 'kirche', 'mystiker', W(4, 2, 1, 1, 11, 5), 100, { nah: 'pilgerstab' },
    { name: 'Segen des Starez', art: 'segen', ziel: 'selbst', wert: 3, text: 'Alle Verbündeten in 2 Feldern heilen 3 Leben und würfeln bis Rundenende mit +1 Würfel.' },
    { basis: 'Suit', teile: { Head: 'King', Legs: 'Suit' }, ohne: ['Gold'], farben: { Suit: 'stoff', Tie: 'stoff', White: 'stoff', Beige: 'stoff2' }, kopf: ['kapuze'], koerper: [['mantel', { laenge: 0.95 }], 'brustkreuz'] },
    'Hat dreißig Jahre in einer Felszelle am Pass geschwiegen. Kennt jeden Weg durch die Berge und jeden, der ihn gegangen ist.', { nur: 'orthodox' }),
  c('prediger', 'Wanderprediger', 'kirche', 'mystiker', W(4, 0, 1, 0, 10, 4), 100, { fern: 'pistole', zweit: 'gebetbuch' },
    { name: 'Donnerpredigt', art: 'bruellen', ziel: 'selbst', text: 'Gegner in 2 Feldern legen eine Willensprobe ab. Wer sie nicht schafft, verliert seine nächste Aktion.' },
    { basis: 'Suit', teile: { Legs: 'Suit', Feet: 'Suit' }, farben: { Suit: 'stoff', Tie: 'stoff2', White: 'stoff2' }, kopf: ['krempenhut'], koerper: [['mantel', { laenge: 0.8 }], 'kragen'] },
    'Braucht keinen Bischof, um zu wissen, was in der Schrift steht. Liest sie dem Feind trotzdem laut vor.', { nur: 'protestanten' }),

  // Neue Varianten (Phase 2, Namen sind Vorschläge)
  c('ordenskundschafter', 'Ordenskundschafter', 'kirche', 'klinge', W(5, 3, 1, 1, 10, 3), 90, { nah: 'saebel', fern: 'pistole' },
    { name: 'Fährte', art: 'faehrte', ziel: 'selbst', rw: 5, text: 'Deckt die Gegner in 5 Feldern auf: Verbergen und Deckung enden, und alle Verbündeten greifen sie bis Rundenende mit +1 Würfel an.' },
    { basis: 'Adventurer', teile: { Legs: 'Swat', Feet: 'King' }, farben: { Green: 'stoff', LightGreen: 'stoff2', Brown: 'leder', Swat: 'stoff2', Swat_Black: 'leder' }, kopf: ['kapuze_stoff'], koerper: [['mantel', { laenge: 0.6 }], 'brustkreuz', 'kreuzgurt'] },
    'Sucht Spuren und verborgene Zugänge. Durch solche Vorratsgänge fiel einst ein ganzer Wehrhof.'),
  c('exorzist', 'Exorzist', 'kirche', 'mystiker', W(4, 0, 1, 0, 9, 5), 100, { nah: 'messer', zweit: 'gebetbuch' },
    { name: 'Austreibung', art: 'austreibung', ziel: 'selbst', rw: 3, text: 'Gegner in 3 Feldern legen eine Willensprobe ab. Wer sie nicht schafft, verliert seine nächste Aktion, Häretiker nehmen dazu 3 Schaden ohne Rüstung.' },
    { basis: 'Suit', teile: { Head: 'Hoodie', Legs: 'Suit', Feet: 'Suit' }, farben: { Suit: 'stoff', Tie: 'stoff2', White: 'stoff2' }, kopf: ['kapuze'], koerper: [['mantel', { laenge: 0.95 }], 'kragen', 'brustkreuz', ['umhang', { rolle: 'akzent' }]] },
    'Treibt aus, was in die Besessenen gefahren ist, und weiß, dass nicht jeder Dämon zurückweicht.'),

  // ---------- Das Kalifat ----------
  c('emir', 'Emir Yusuf', 'kalifat', 'hauptmann', W(4, 2, 2, 0, 13, 4), 120, { nah: 'saebel', fern: 'pistole' },
    { name: 'Befehl des Emirs', art: 'antreiben', ziel: 'verbuendet', rw: 3, text: 'Ein Verbündeter in 3 Feldern, der in dieser Runde schon dran war, darf noch einmal.' },
    { basis: 'King', ohne: ['Gold'], teile: { Legs: 'King', Feet: 'King' }, farben: { Blue: 'akzent', Beige: 'stoff2' }, kopf: ['turban'], koerper: [['umhang', { rolle: 'stoff' }], 'schaerpe'] },
    'Hat mit Bischöfen verhandelt und gegen sie gekämpft, manchmal in derselben Woche.'),
  c('mamluk', 'Mamluk der Zitadelle', 'kalifat', 'waechter', W(3, 2, 0, 1, 16, 2), 100, { nah: 'streitkolben', zweit: 'schild' },
    { name: 'Zähigkeit', art: 'selbstheilung', ziel: 'selbst', wert: 5, text: 'Heilt sich um 5 Leben.' },
    { basis: 'King', ohne: ['Gold'], teile: { Head: 'Adventurer' }, farben: { Blue: 'stoff', Beige: 'stoff2' }, kopf: ['spitzhelm'], koerper: ['schulterplatten', 'schaerpe', ['mantel', { laenge: 0.55 }]], groesse: 1.06 },
    'Steht im Tor der Zitadelle, seit er denken kann. Das Tor steht noch.'),
  c('saebelfechter', 'Säbelfechter', 'kalifat', 'klinge', W(4, 3, 0, 0, 10, 2), 85, { nah: 'saebel', zweit: 'messer_links' },
    { name: 'Tiefer Schnitt', art: 'blutung_hieb', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff. Bei Treffer blutet das Ziel: 1 Schaden bei seinen nächsten 3 Aktivierungen.' },
    { basis: 'Adventurer', teile: { Legs: 'King', Feet: 'King' }, farben: { Green: 'stoff', LightGreen: 'stoff2', Brown: 'leder' }, kopf: ['turban'], koerper: ['schaerpe'] },
    'Ficht mit zwei Klingen und ohne ein Wort. Die Wunden schließen sich erst, wenn er gegangen ist.'),
  c('luntenschuetze', 'Luntenschütze', 'kalifat', 'schuetze', W(4, 1, 2, 0, 9, 2), 80, { fern: 'muskete' },
    { name: 'Streuladung', art: 'flaeche_fern', ziel: 'gegner', text: 'Ein Schuss mit −1 Würfel auf das Ziel und alle Gegner direkt daneben.' },
    { basis: 'Farmer', teile: { Head: 'Adventurer', Legs: 'King', Feet: 'King' }, farben: { LightBlue: 'stoff', Beige: 'stoff2', Brown: 'leder' }, kopf: ['turban'], koerper: ['kreuzgurt', 'schaerpe', 'tornister'] },
    'Lädt mit gehacktem Blei und Gebeten. Die Gebete treffen genauer.'),
  c('heilkundige', 'Heilkundige', 'kalifat', 'mystiker', W(4, 0, 1, 0, 9, 3), 105, { nah: 'messer', zweit: 'laterne' },
    { name: 'Wundnaht', art: 'naehen', ziel: 'nieder', rw: 1, wert: 5, text: 'Ein niedergestreckter Verbündeter daneben steht mit 5 Leben wieder auf. Oder ein Verbündeter daneben heilt 5 Leben.' },
    { basis: 'F_Medieval', farben: { DarkBrown: 'stoff', LightBrown: 'stoff2', Black: 'dunkel', Brown: 'stoff2' }, ohne: ['White', 'Metal', 'Metal_Dark'], kopf: ['kapuze_stoff'], koerper: ['schuerze'] },
    'Hat im Hospital von Aleppo gelernt, dass man jeden Kranken behandelt, auch den, der einen gestern noch töten wollte.'),
  c('reiterschuetze', 'Reiterschütze', 'kalifat', 'schuetze', W(5, 2, 2, 1, 10, 2), 85, { nah: 'saebel', fern: 'karabiner' },
    { name: 'Überfall', art: 'attacke', ziel: 'gegner', rw: 4, text: 'Stürmt bis zu 4 Felder auf einen Gegner zu und greift ihn mit +1 Würfel im Nahkampf an.' },
    { basis: 'Adventurer', teile: { Legs: 'King', Feet: 'King' }, farben: { Green: 'stoff', LightGreen: 'akzent', Brown: 'leder' }, kopf: ['spitzhelm'], koerper: ['kreuzgurt', ['umhang', { rolle: 'akzent' }]] },
    'Sein Pferd steht hinter dem nächsten Hügel. Er auch, bis du hinsiehst.', { nur: 'grenzritter' }),
  c('uebersetzer', 'Der Übersetzer', 'kalifat', 'mystiker', W(4, 0, 1, 0, 9, 4), 100, { fern: 'pistole', zweit: 'kodex' },
    { name: 'Bannzeichen', art: 'pfaenden', ziel: 'gegner', rw: 5, taler: 0, text: 'Ein Gegner in 5 Feldern legt eine Willensprobe ab. Schafft er sie nicht, kann er in diesem Kampf nur noch seine eigene Fähigkeit nutzen und verliert sein Hilfsmittel.' },
    { basis: 'Suit', teile: { Head: 'King', Legs: 'King', Feet: 'King' }, ohne: ['Gold'], farben: { Suit: 'stoff', Tie: 'akzent', White: 'stoff2', Beige: 'stoff2' }, kopf: ['turban'], koerper: [['mantel', { laenge: 0.9, rolle: 'akzent' }], 'aermelschoner'] },
    'Hat die Namen von dreihundert Dämonen in vier Sprachen aufgeschrieben. Spricht keinen davon laut aus.', { nur: 'weisheit' }),
  c('brunnenwaechter', 'Brunnenwächter', 'kalifat', 'waechter', W(3, 2, 0, 1, 14, 3), 95, { nah: 'speer', zweit: 'schild' },
    { name: 'Barrikade', art: 'mauer', ziel: 'feld', rw: 1, text: 'Ein freies Feld daneben wird zur Mauer. Sie versperrt Weg und Sicht.' },
    { basis: 'King', teile: { Head: 'Worker', Body: 'Farmer' }, farben: { LightBlue: 'stoff', Beige: 'stoff2', Brown: 'leder' }, ohne: ['Worker_Yellow', 'Gold'], kopf: ['turban'], koerper: ['schaerpe', 'schuerze'] },
    'Wer an seinem Brunnen trinken will, bekommt Wasser. Wer ihn vergiften will, bekommt den Speer.', { nur: 'waqf' }),

  // Neue Varianten (Phase 2, Namen sind Vorschläge)
  c('grenzreiter', 'Grenzreiter', 'kalifat', 'klinge', W(4, 3, 0, 0, 9, 2), 85, { nah: 'saebel' },
    { name: 'Schneller Überfall', art: 'attacke', ziel: 'gegner', rw: 5, loesen: 2, text: 'Stürmt bis zu 5 Felder auf einen Gegner zu und greift ihn mit +1 Würfel an. Danach darf er noch 2 Felder laufen und löst sich dabei ohne Hieb.' },
    { basis: 'Adventurer', teile: { Legs: 'King', Feet: 'King' }, farben: { Green: 'stoff2', LightGreen: 'akzent', Brown: 'leder' }, kopf: ['spitzhelm'], koerper: ['schaerpe', 'kreuzgurt', ['umhang', { rolle: 'stoff' }]] },
    'Sichert mit den Grenztruppen Pässe und Karawanenwege. Schlägt schnell zu und ist fort, bevor sich eine größere Streitmacht um ihn schließt.'),
  c('gelehrter', 'Gelehrter der Weisheit', 'kalifat', 'mystiker', W(4, 0, 1, 0, 9, 4), 100, { nah: 'messer', zweit: 'kodex' },
    { name: 'Zeichenkreis', art: 'zeichenkreis', ziel: 'feld', rw: 4, text: 'Ein Zeichenkreis auf ein Feld in 4 Feldern und alle daneben, für 2 Runden: Gegner darin würfeln mit −1 Würfel, Verbündete darin haben +1 Wille.' },
    { basis: 'Suit', teile: { Head: 'King', Legs: 'King', Feet: 'King' }, ohne: ['Gold'], farben: { Suit: 'stoff2', Tie: 'akzent', White: 'stoff', Beige: 'stoff2' }, kopf: ['turban'], koerper: [['mantel', { laenge: 0.95 }], 'schaerpe'] },
    'Sammelt Berichte über Dämonen, Besessenheit und verdorbenes Blut und stützt die Heere mit Schutzzeichen.'),
  c('schreinhueter', 'Schreinhüter', 'kalifat', 'waechter', W(4, 2, 0, 1, 12, 3), 95, { nah: 'speer' },
    { name: 'Reliquie aufstellen', art: 'feldzeichen', ziel: 'feld', rw: 1, text: 'Stellt die Reliquie auf sein Feld oder eins daneben, für 2 Runden: Verbündete bis 2 Felder darum bekommen +1 Wille und +1 Würfel, Häretiker darin würfeln mit −1 Würfel.' },
    { basis: 'King', ohne: ['Gold'], teile: { Head: 'Adventurer' }, farben: { Blue: 'stoff', Beige: 'stoff2' }, kopf: ['turban'], koerper: ['schulterplatten', 'schaerpe', 'tasche', ['mantel', { laenge: 0.6 }]] },
    'Hütet eine Reliquie wie die aus dem Hospiz von Safra, mit der die Waqf-Wächter den Grenzrittern zu Hilfe kamen.'),

  // ---------- Der Freistaat der Wissenschaft ----------
  c('rektor', 'Rektor Hieronymus Vogt', 'freistaat', 'hauptmann', W(4, 2, 2, 0, 13, 4), 120, { nah: 'saebel', fern: 'revolver' },
    { name: 'Feuerleitung', art: 'befehl_fern', ziel: 'selbst', text: 'Alle verbündeten Figuren in 3 Feldern schießen bis Rundenende mit +1 Würfel.' },
    { basis: 'Suit', teile: { Legs: 'Suit', Feet: 'Suit' }, farben: { Suit: 'stoff', Tie: 'akzent', White: 'stoff2' }, kopf: ['zylinder'], koerper: [['mantel', { laenge: 0.7 }], 'kragen'] },
    'Misst den Feind, bevor er ihn bekämpft, und die Verluste, bevor er sie bedauert.'),
  c('dampfpanzer', 'Dampfgepanzerter', 'freistaat', 'waechter', W(3, 2, 0, 0, 15, 2), 95, { nah: 'dampfhammer', ruestung: 'kesselblech' },
    { name: 'Überdruck', art: 'wirbel', ziel: 'selbst', wert: 4, text: 'Dampf schießt aus allen Ventilen: 4 Schaden an allen Gegnern direkt daneben.' },
    { basis: 'Worker', teile: { Head: 'Worker', Legs: 'King', Feet: 'King' }, farben: { Worker_Vest: 'leder', Worker_Yellow: 'stoff2', LightBrown: 'stoff' }, ohne: ['Worker_Yellow'], kopf: ['schweisshelm'], koerper: ['guertel'], groesse: 1.08 },
    'Steckt in einem Dampfkessel mit Armlöchern. Das Collegium nennt es einen Fortschritt.'),
  c('mineur', 'Mineur', 'freistaat', 'klinge', W(4, 3, 0, 0, 11, 2), 85, { nah: 'spitzhacke' },
    { name: 'Sprengladung', art: 'durchschlag', ziel: 'gegner', rw: 1, bonus: 1, text: 'Ein Nahkampfangriff, der Rüstung ignoriert und +1 Schaden macht.' },
    { basis: 'Farmer', teile: { Head: 'Worker', Legs: 'Worker', Feet: 'Worker' }, farben: { LightBlue: 'stoff', Beige: 'stoff2', Brown: 'leder' }, ohne: ['Worker_Yellow'], kopf: ['grubenlampe'], koerper: ['guertel'] },
    'Gräbt Stollen unter fremde Mauern und kommt meistens wieder heraus.'),
  c('buechsenmacher', 'Büchsenmacher', 'freistaat', 'schuetze', W(4, 1, 2, 0, 10, 2), 80, { fern: 'nietbuechse' },
    { name: 'Festnieten', art: 'nieten', ziel: 'gegner', text: 'Ein Schuss. Bei Treffer kann sich das Ziel bei seiner nächsten Aktivierung nicht bewegen.' },
    { basis: 'Worker', teile: { Head: 'Hoodie', Feet: 'King' }, farben: { Worker_Vest: 'leder', Worker_Yellow: 'stoff2', LightBrown: 'stoff' }, kopf: ['schirmmuetze'], koerper: ['schuerze', 'tornister'] },
    'Baut jede Woche eine bessere Büchse und probiert sie am lebenden Ziel aus.'),
  c('feldchemikerin', 'Feldchemikerin', 'freistaat', 'mystiker', W(4, 0, 1, 0, 9, 4), 100, { fern: 'pistole', zweit: 'klemmbrett', kopf: 'gasmaske' },
    { name: 'Reizgas', art: 'gas_feld', ziel: 'feld', rw: 4, text: 'Eine Gaswolke auf ein Feld in 4 Feldern und alle daneben.' },
    { basis: 'F_Soldier', farben: { Swat: 'stoff', Black: 'dunkel', Brown: 'leder' }, koerper: [['mantel', { laenge: 0.8, rolle: 'stoff2' }], 'aermelschoner'] },
    'Notiert jede Wirkung auf dem Klemmbrett. Was sie nicht messen kann, hält sie für Aberglauben.'),
  c('versuchsperson', 'Versuchsperson 31', 'freistaat', 'waechter', W(3, 2, 0, 1, 16, 2), 100, { nah: 'fleischerbeil', zweit: 'schild' },
    { name: 'Fremdes Blut', art: 'selbstheilung', ziel: 'selbst', wert: 5, text: 'Heilt sich um 5 Leben.' },
    { basis: 'King', teile: { Head: 'Worker', Body: 'Farmer' }, farben: { LightBlue: 'stoff2', Beige: 'stoff2', Brown: 'leder', Skin: 'leiche' }, ohne: ['Worker_Yellow', 'Gold'], koerper: ['naehte', 'verband', 'schulterplatten'], groesse: 1.14 },
    'Hat drei Arzneien, zwei Operationen und eine Transfusion überlebt. Die Ärzte notieren: vielversprechend.', { nur: 'corpus' }),
  c('kanonier', 'Kanonier', 'freistaat', 'schuetze', W(3, 1, 2, 1, 11, 2), 90, { fern: 'handmoerser', ruestung: 'ledermantel' },
    { name: 'Brandgranate', art: 'flaeche_brand', ziel: 'feld', rw: 4, text: 'Eine Brandgranate auf ein Feld in 4 Feldern und alle daneben. Alles darin brennt.' },
    { basis: 'Farmer', teile: { Head: 'Worker', Legs: 'King', Feet: 'King' }, farben: { LightBlue: 'stoff', Beige: 'stoff2', Brown: 'leder' }, ohne: ['Worker_Yellow'], kopf: ['schirmmuetze'], koerper: ['schuerze', 'tornister'] },
    'Hat keine Augenbrauen mehr und das beste Gehör im Collegium, jedenfalls auf dem linken Ohr.', { nur: 'ballisticum' }),
  c('pluenderer', 'Plünderer', 'freistaat', 'klinge', W(4, 3, 0, 0, 11, 2), 85, { nah: 'totschlaeger', zweit: 'messer_links' },
    { name: 'Abgreifen', art: 'stehlen', ziel: 'gegner', rw: 1, text: 'Ein Nahkampfangriff. Bei Treffer nimmt er dem Ziel sein Hilfsmittel ab. Bringt nach dem Kampf 10 Taler.' },
    { basis: 'Worker', teile: { Head: 'Worker', Body: 'Suit' }, farben: { Suit: 'stoff', Tie: 'dunkel', White: 'stoff2', Worker_Vest: 'leder', LightBrown: 'stoff' }, ohne: ['Worker_Yellow'], kopf: ['kapuze_leder'], koerper: ['guertel', 'tasche'] },
    'Trägt die Stiefel eines Kreuzritters, den Gürtel eines Mamluken und das Lächeln eines Mannes, der beide überlebt hat.', { nur: 'recuperatoren' }),
  c('deserteur', 'Deserteur', 'freistaat', 'schuetze', W(4, 1, 2, 0, 10, 3), 85, { fern: 'schrotflinte' },
    { name: 'Aus nächster Nähe', art: 'schuss_nah', ziel: 'gegner', rw: 3, text: 'Ein Schuss auf höchstens 3 Felder mit +2 Würfeln.' },
    { basis: 'Swat', teile: { Head: 'Adventurer', Body: 'Suit' }, farben: { Suit: 'stoff', Tie: 'dunkel', White: 'stoff2', Swat: 'stoff', Swat_Black: 'leder' }, kopf: ['stahlteller'], koerper: [['mantel', { laenge: 0.68 }], 'tornister'] },
    'Ist schon aus drei Armeen davongelaufen. Die Flinte hat er jedes Mal mitgenommen.', { nur: 'recuperatoren' }),

  // Neue Varianten (Phase 2, Namen sind Vorschläge)
  c('aufklaerer', 'Aufklärer', 'freistaat', 'schuetze', W(5, 2, 2, 0, 10, 2), 90, { nah: 'messer', fern: 'gewehr' },
    { name: 'Aufnahme', art: 'aufnahme', ziel: 'gegner', rw: 6, text: 'Nimmt einen Gegner in 6 Feldern auf, den er sieht: Verbergen und Deckung enden, und alle Verbündeten greifen ihn bis Rundenende mit +1 Würfel an.' },
    { basis: 'Worker', teile: { Head: 'Hoodie', Legs: 'King', Feet: 'King' }, farben: { Worker_Vest: 'leder', Worker_Yellow: 'stoff2', LightBrown: 'stoff' }, ohne: ['Worker_Yellow'], kopf: ['schirmmuetze'], koerper: ['tasche', 'kreuzgurt', ['mantel', { laenge: 0.6 }]] },
    'Fotografiert Befestigungen, damit die anderen wissen, worauf sie zielen.'),
  c('feldarzt', 'Feldarzt', 'freistaat', 'mystiker', W(4, 1, 1, 1, 10, 3), 100, { nah: 'knochensaege' },
    { name: 'Blutkonserve', art: 'blutkonserve', ziel: 'verbuendet', rw: 1, wert: 6, text: 'Ein Verbündeter daneben heilt 6 Leben, hat aber bis Gefechtsende −1 Wille.' },
    { basis: 'Suit', teile: { Legs: 'Suit', Feet: 'Worker' }, farben: { Suit: 'stoff', Tie: 'dunkel', White: 'stoff2' }, kopf: ['melone'], koerper: ['schuerze', 'aermelschoner', 'tasche'] },
    'Kommt aus den Feldlazaretten mit Röntgenapparaten und Blutkonserven. Die Zahl der Verwundeten bewältigt er trotzdem nie.'),
  c('veraenderter', 'Der Veränderte', 'freistaat', 'klinge', W(4, 3, 0, 0, 12, 2), 95, { nah: 'fleischerbeil' },
    { name: 'Übermenschlich', art: 'uebermensch', ziel: 'selbst', text: 'Kostet keine Aktion: bis Rundenende +2 Bewegung und +2 Schaden im Nahkampf.' },
    { basis: 'King', teile: { Head: 'Worker', Body: 'Farmer' }, farben: { LightBlue: 'stoff2', Beige: 'stoff2', Brown: 'leder', Skin: 'leiche' }, ohne: ['Worker_Yellow', 'Gold'], koerper: ['naehte', 'verband', 'nummer'], groesse: 1.1 },
    'Hat die Versuche des Corpus Humanae überlebt und verliert nach und nach sein Gedächtnis. Statt Verderbnis sammelt er Verfall, und als Gefäß erkennt er Freund und Feind nicht.', { verfall: true }),

  // ---------- Die Häretiker und Dämonen ----------
  c('prior', 'Prior der Bewahrten', 'haeretiker', 'hauptmann', W(4, 2, 2, 0, 13, 5), 120, { nah: 'rauchfass', fern: 'pistole' },
    { name: 'Falscher Segen', art: 'segen', ziel: 'selbst', wert: 3, text: 'Alle Verbündeten in 2 Feldern heilen 3 Leben und würfeln bis Rundenende mit +1 Würfel.' },
    { basis: 'Swat', teile: { Head: 'Worker', Body: 'Suit' }, farben: { Suit: 'stoff', Tie: 'akzent', White: 'stoff2', Swat: 'stoff', Swat_Black: 'leder' }, ohne: ['Worker_Yellow'], kopf: ['kapuze', 'heiligenschein'], koerper: [['mantel', { laenge: 0.85 }], ['umhang', { rolle: 'akzent' }]] },
    'Predigt noch immer Aurelians Lehre von den Engeln. Die Engel hören zu und lächeln.'),
  c('hoellengefaess', 'Höllengefäß', 'haeretiker', 'waechter', W(3, 2, 0, 1, 16, 3), 105, { nah: 'nagelkeule' },
    { name: 'Schwarzer Atem', art: 'gas_um', ziel: 'selbst', text: 'Aus ihm strömt schwarzer Atem: Höllendunst auf allen Feldern direkt neben ihm.' },
    { basis: 'King', teile: { Head: 'Worker' }, farben: { Blue: 'stoff', Beige: 'stoff2', Skin: 'leiche' }, ohne: ['Worker_Yellow', 'Gold'], kopf: ['hoernchen', 'augenschatten'], koerper: ['naehte', ['mantel', { laenge: 0.5 }]], groesse: 1.15 },
    'Der Dämon trägt ihn wie eine Rüstung. Manchmal weint er beim Zuschlagen.'),
  c('besessener', 'Besessener', 'haeretiker', 'klinge', W(4, 3, 0, 0, 11, 3), 85, { nah: 'fleischerbeil' },
    { name: 'Raserei', art: 'doppel', ziel: 'gegner', rw: 1, text: 'Zwei Nahkampfangriffe hintereinander. Er geht mit 2 Wut ins Gefecht und sammelt bis zu 4.' },
    { basis: 'Swat', teile: { Head: 'Worker', Body: 'Adventurer' }, farben: { Green: 'stoff', LightGreen: 'stoff2', Swat: 'stoff', Swat_Black: 'leder', Skin: 'leiche' }, ohne: ['Worker_Yellow'], kopf: ['augenschatten'], koerper: [['mantel', { laenge: 0.5 }], 'guertel'] },
    'Hat vom Blut aus dem Schlund getrunken, um stärker zu werden. Ist es geworden.'),
  c('kultist', 'Kultist', 'haeretiker', 'schuetze', W(4, 1, 2, 0, 10, 2), 85, { fern: 'gaswerfer' },
    { name: 'Schwefelstrahl', art: 'gas_feld', ziel: 'feld', rw: 4, text: 'Höllendunst auf ein Feld in 4 Feldern und alle daneben.' },
    { basis: 'Swat', teile: { Head: 'Worker' }, farben: { Swat: 'stoff', Swat_Black: 'leder' }, ohne: ['Worker_Yellow'], kopf: ['kapuze_leder'], koerper: [['mantel', { laenge: 0.66 }]] },
    'Füllt seinen Kessel am Rand des Schlunds. Was herauskommt, riecht nach Kirche und brennt nach Hölle.'),
  c('seherin', 'Seherin der Bewahrten', 'haeretiker', 'mystiker', W(4, 0, 1, 0, 9, 4), 105, { nah: 'messer' },
    { name: 'Atem des Schlunds', art: 'gas_feld', ziel: 'feld', rw: 5, text: 'Höllendunst auf ein Feld in 5 Feldern und alle daneben.' },
    { basis: 'F_Witch', teile: { Head: 'F_Medieval' }, farben: { Purple: 'stoff', Brown2: 'leder', DarkBrown: 'stoff', Brown: 'stoff2' }, ohne: ['White'], kopf: ['schleier'], koerper: [['umhang', { rolle: 'akzent' }]] },
    'Sieht Engel, wo andere Nebel sehen. Hat noch nicht verstanden, dass beides stimmt.'),
  c('brunnenvergifter', 'Brunnenvergifter', 'haeretiker', 'schuetze', W(3, 1, 2, 1, 10, 2), 90, { fern: 'nagelbuechse' },
    { name: 'Fliegenschwarm', art: 'flaeche_fern', ziel: 'gegner', text: 'Ein Schuss mit −1 Würfel auf das Ziel und alle Gegner direkt daneben.' },
    { basis: 'Swat', teile: { Head: 'Worker' }, farben: { Swat: 'stoff', Swat_Black: 'leder' }, ohne: ['Worker_Yellow'], kopf: ['kapuze_leder', 'fliegen'], koerper: [['mantel', { laenge: 0.7 }], 'tasche'] },
    'Kommt nachts ins Dorf und geht vor Sonnenaufgang. Am Morgen beschuldigen sich die Nachbarn gegenseitig.', { nur: 'beelzebub' }),
  c('nachtmahr', 'Nachtmahr', 'haeretiker', 'mystiker', W(4, 0, 1, 0, 10, 3), 105, { nah: 'messer', zweit: 'laterne' },
    { name: 'Blutschuld', art: 'saugen', ziel: 'gegner', rw: 4, wert: 3, text: 'Ein Gegner in 4 Feldern verliert 3 Leben, der schwächste Verbündete in 4 Feldern bekommt sie.' },
    { basis: 'F_Witch', teile: { Head: 'F_Medieval' }, farben: { Purple: 'akzent', Brown2: 'leder', DarkBrown: 'stoff', Brown: 'stoff2' }, ohne: ['White'], kopf: ['schleier'], koerper: [['umhang', { rolle: 'akzent' }]] },
    'Verspricht jedem Ausgestoßenen, dass er nie wieder um etwas bitten muss. Hält das Versprechen.', { nur: 'lilith' }),
  c('zirkelmagister', 'Zirkelmagister', 'haeretiker', 'mystiker', W(4, 1, 2, 0, 10, 4), 105, { fern: 'pistole', zweit: 'klemmbrett' },
    { name: 'Versuchsreihe', art: 'gas_feld', ziel: 'feld', rw: 4, wahl: true, text: 'Höllendunst nach Wahl auf ein Feld in 4 Feldern und alle daneben.' },
    { basis: 'Suit', teile: { Head: 'Worker', Legs: 'King', Feet: 'King' }, farben: { Suit: 'stoff', Tie: 'dunkel', White: 'stoff2' }, ohne: ['Worker_Yellow'], kopf: ['augenschatten'], koerper: [['mantel', { laenge: 0.75, rolle: 'akzent' }]] },
    'War einmal Professor im Freistaat. Hat dort gelernt, dass man alles messen kann, und im Zirkel, was es kostet.', { nur: 'baphomet' }),
  // Neue Varianten (Phase 2, Namen sind Vorschläge)
  c('nachtgaenger', 'Nachtgänger der Kluftmark', 'haeretiker', 'klinge', W(4, 3, 0, 0, 11, 3), 85, { nah: 'nagelkeule', zweit: 'messer_links' },
    { name: 'Aus dem Dunkel', art: 'verbergen', ziel: 'selbst', text: 'Er beginnt jedes Gefecht verborgen. Als Fähigkeit verbirgt er sich wieder: bis zu seiner nächsten Aktivierung nur aus höchstens 2 Feldern angreifbar, sein nächster Angriff gilt als Hinterhalt.' },
    { basis: 'Swat', teile: { Head: 'Worker', Body: 'Adventurer' }, farben: { Green: 'dunkel', LightGreen: 'stoff', Swat: 'stoff', Swat_Black: 'leder', Skin: 'leiche' }, ohne: ['Worker_Yellow'], kopf: ['kapuze_leder', 'augenschatten'], koerper: [['mantel', { laenge: 0.7 }], 'guertel'] },
    'In den Dörfern spricht man nur von den Leuten, die nachts kommen. Er ist einer von ihnen.', { startVerborgen: true }),
  c('heilerin', 'Heilerin der Bewahrten', 'haeretiker', 'mystiker', W(4, 0, 1, 0, 9, 4), 105, { nah: 'messer', zweit: 'laterne' },
    { name: 'Falsche Heilung', art: 'falsche_heilung', ziel: 'verbuendet', rw: 3, wert: 5, text: 'Sie selbst oder ein Verbündeter in 3 Feldern heilt 5 Leben. Die Wunde schließt sich schwarz.' },
    { basis: 'F_Medieval', farben: { DarkBrown: 'stoff', LightBrown: 'stoff2', Black: 'dunkel', Brown: 'stoff2' }, ohne: ['White', 'Metal', 'Metal_Dark'], kopf: ['schleier', 'heiligenschein'], koerper: ['schuerze', ['umhang', { rolle: 'akzent' }]] },
    'Heilt im Namen der Bewahrten, wie einst die Heilerin unter Aurelians ersten Vertrauten. Ihre Wunden schließen sich schwarz.'),
  c('bluttrinker', 'Bluttrinker', 'haeretiker', 'mystiker', W(4, 2, 1, 0, 12, 3), 105, { nah: 'nagelkeule' },
    { name: 'Marionette', art: 'marionette', ziel: 'leib', rw: 1, text: 'Eine niedergestreckte Figur daneben, egal welcher Seite, steht als bewegter Leib für seine Seite auf: 3 Leben, nur Nahkampf, 2 Runden. Danach fällt sie wieder.' },
    { basis: 'Swat', teile: { Head: 'Worker', Body: 'Suit' }, farben: { Suit: 'dunkel', Tie: 'akzent', White: 'stoff2', Swat: 'stoff', Swat_Black: 'leder', Skin: 'leiche' }, ohne: ['Worker_Yellow'], kopf: ['kapuze', 'augenschatten'], koerper: [['mantel', { laenge: 0.85, rolle: 'akzent' }], 'egelglaeser'] },
    'Aus der Kluftmark, wo man leere Leiber bewegt wie Marionetten. Was er niederstreckt, steht für ihn wieder auf.'),
]);

// Jede Figur bekommt ihre Klasse (klassen.js). rolle bleibt nur für Bild und Haltung.
for (const d of Object.values(CHARAKTERE)) d.klasse = ZUORDNUNG[d.id]?.[0] || d.klasse;
// Grundfiguren je Oberrubrik und Klasse (seit 2.13.0 alle acht Klassen besetzt).
export const GRUND = {
  kirche: { anfuehrer: 'feldpraelat', krieger: 'kirchengardist', berserker: 'bussgaenger', schurke: 'ordenskundschafter', schuetze: 'gemeindeschuetze', heiler: 'kaplan', magier: 'exorzist', hexer: 'reliquientraeger' },
  kalifat: { anfuehrer: 'emir', krieger: 'mamluk', berserker: 'grenzreiter', schurke: 'saebelfechter', schuetze: 'luntenschuetze', heiler: 'heilkundige', magier: 'gelehrter', hexer: 'schreinhueter' },
  freistaat: { anfuehrer: 'rektor', krieger: 'dampfpanzer', berserker: 'mineur', schurke: 'aufklaerer', schuetze: 'buechsenmacher', heiler: 'feldarzt', magier: 'feldchemikerin', hexer: 'veraenderter' },
  haeretiker: { anfuehrer: 'prior', krieger: 'hoellengefaess', berserker: 'besessener', schurke: 'nachtgaenger', schuetze: 'kultist', heiler: 'heilerin', magier: 'seherin', hexer: 'bluttrinker' },
};
// Die Figuren, die eine Unterrubrik anwerben kann: je Klasse die Grundfigur oder die Sonderfigur der Bande
export function listeVon(unter) {
  const u = UNTER[unter], g = GRUND[u.ober];
  return KLASSEN_REIHE.map(k => (u.tausch && u.tausch[k]) || g[k]).filter(Boolean);
}
export const klasseVon = id => CHARAKTERE[id]?.klasse;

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
  a('pilgerstab', 'Pilgerstab', 'nah', 10, { schaden: 3, wuerfel: 1 }, { bild: 'kreuzstab', text: '+1 Würfel', nur: ['kirche'] }),
  a('speer', 'Speer', 'nah', 20, { schaden: 4 }, { bild: 'speer', nur: ['kalifat', 'kirche'] }),
  a('streitkolben', 'Streitkolben', 'nah', 30, { schaden: 4, panzerbrechend: 1 }, { bild: 'streitkolben', text: 'Ignoriert 1 Rüstung', nur: ['kirche', 'kalifat'] }),
  a('flegel', 'Flegel', 'nah', 30, { schaden: 5, zweihand: true }, { bild: 'flegel', text: 'Zweihändig', nur: ['kirche'] }),
  a('nagelkeule', 'Nagelkeule', 'nah', 25, { schaden: 4, blutung: true }, { bild: 'nagelkeule', text: 'Treffer bluten', nur: ['haeretiker'] }),
  a('axt', 'Pionieraxt', 'nah', 30, { schaden: 5, zweihand: true }, { bild: 'axt', text: 'Zweihändig' }),
  a('knochensaege', 'Knochensäge', 'nah', 25, { schaden: 4, blutung: true }, { bild: 'knochensaege', text: 'Treffer bluten', nur: ['freistaat'] }),
  a('fleischerbeil', 'Fleischerbeil', 'nah', 30, { schaden: 5 }, { bild: 'beil', nur: ['freistaat', 'haeretiker'] }),
  a('spitzhacke', 'Spitzhacke', 'nah', 30, { schaden: 5, zweihand: true, panzerbrechend: 1 }, { bild: 'spitzhacke', text: 'Zweihändig, ignoriert 1 Rüstung', nur: ['freistaat'] }),
  a('dampfhammer', 'Dampfhammer', 'nah', 70, { schaden: 6, zweihand: true, panzerbrechend: 1 }, { bild: 'dampfhammer', text: 'Zweihändig, ignoriert 1 Rüstung', nur: ['freistaat'] }),
  a('sponton', 'Sponton', 'nah', 35, { schaden: 5, zweihand: true }, { bild: 'hellebarde', text: 'Zweihändig', nur: ['kirche'] }),
  a('rauchfass', 'Rauchfass', 'nah', 40, { schaden: 3, gas: true }, { bild: 'weihrauch', text: 'Treffer hinterlassen Höllendunst', nur: ['haeretiker'] }),
  a('zweihaender', 'Zweihänder', 'nah', 55, { schaden: 6, zweihand: true }, { bild: 'zweihaender', text: 'Zweihändig' }),
  // Mehr Auswahl, mit echten Vor- und Nachteilen
  a('knueppel', 'Knüppel', 'nah', 5, { schaden: 4, wuerfel: -1 }, { bild: 'keule', text: 'Schwer und plump: −1 Würfel' }),
  a('kampfstab', 'Kampfstab', 'nah', 10, { schaden: 3, wuerfel: 1, zweihand: true }, { bild: 'stab', text: 'Zweihändig, +1 Würfel' }),
  a('krummschwert', 'Krummschwert', 'nah', 35, { schaden: 5 }, { bild: 'saebel', nur: ['kalifat'] }),
  a('degen', 'Degen', 'nah', 45, { schaden: 4, wuerfel: 1, panzerbrechend: 1 }, { bild: 'schwert', text: '+1 Würfel, ignoriert 1 Rüstung', nur: ['kirche', 'freistaat'] }),
  a('kriegshammer', 'Kriegshammer', 'nah', 40, { schaden: 5, zweihand: true, panzerbrechend: 2, wuerfel: -1 }, { bild: 'streitkolben', text: 'Zweihändig, ignoriert 2 Rüstung, −1 Würfel', nur: ['kirche', 'kalifat'] }),
  a('reliquienklinge', 'Reliquienklinge', 'nah', 0, { schaden: 6, brand: true }, { bild: 'flammenschwert', blut: 2, text: 'Treffer setzen in Brand' }),
  // Fernkampf
  a('pistole', 'Pistole', 'fern', 30, { schaden: 4, rw: 4 }, { bild: 'pistole' }),
  a('revolver', 'Revolver', 'fern', 45, { schaden: 4, rw: 5, wuerfel: 1 }, { bild: 'pistole', text: '+1 Würfel' }),
  a('muskete', 'Muskete mit Bajonett', 'fern', 40, { schaden: 5, rw: 8, zweihand: true, bajonett: 4 }, { bild: 'muskete', text: 'Zweihändig, im Nahkampf 4 Schaden', nur: ['kirche', 'kalifat'] }),
  a('karabiner', 'Karabiner', 'fern', 40, { schaden: 4, rw: 7, zweihand: true, wuerfel: 1 }, { bild: 'gewehr', text: 'Zweihändig, +1 Würfel', nur: ['kalifat'] }),
  a('gewehr', 'Repetiergewehr', 'fern', 60, { schaden: 5, rw: 10, zweihand: true, bajonett: 3 }, { bild: 'gewehr', text: 'Zweihändig' }),
  a('schrotflinte', 'Schrotflinte', 'fern', 45, { schaden: 5, rw: 5, wuerfel: 1, zweihand: true }, { bild: 'schrotflinte', text: 'Zweihändig, +1 Würfel' }),
  a('nagelbuechse', 'Nagelbüchse', 'fern', 40, { schaden: 4, rw: 6, zweihand: true, blutung: true }, { bild: 'donnerbuechse', text: 'Zweihändig, Treffer bluten', nur: ['freistaat', 'haeretiker'] }),
  a('nietbuechse', 'Nietbüchse', 'fern', 45, { schaden: 4, rw: 6, zweihand: true, panzerbrechend: 1 }, { bild: 'nietbuechse', text: 'Zweihändig, ignoriert 1 Rüstung', nur: ['freistaat'] }),
  a('handmoerser', 'Handmörser', 'fern', 55, { schaden: 4, rw: 6, zweihand: true, brand: true }, { bild: 'donnerbuechse', text: 'Zweihändig, setzt in Brand', nur: ['freistaat'] }),
  a('gaswerfer', 'Schwefelwerfer', 'fern', 55, { schaden: 3, rw: 3, zweihand: true, gas: true }, { bild: 'gaswerfer', text: 'Zweihändig, hinterlässt Höllendunst', nur: ['haeretiker'] }),
  a('flammenwerfer', 'Flammenwerfer', 'fern', 70, { schaden: 4, rw: 3, zweihand: true, brand: true }, { bild: 'flammenwerfer', text: 'Zweihändig, setzt in Brand', nur: ['freistaat', 'haeretiker'] }),
  a('giesskelle', 'Gießkelle', 'fern', 40, { schaden: 4, rw: 3, zweihand: true, brand: true }, { bild: 'giesskelle', text: 'Zweihändig, setzt in Brand', nur: ['freistaat'] }),
  a('wurfspiess', 'Wurfspieß', 'fern', 10, { schaden: 3, rw: 4 }, { bild: 'speer' }),
  a('taschenpistole', 'Taschenpistole', 'fern', 15, { schaden: 3, rw: 3 }, { bild: 'pistole' }),
  a('steinschloss', 'Steinschlossflinte', 'fern', 20, { schaden: 4, rw: 6, zweihand: true, wuerfel: -1 }, { bild: 'muskete', text: 'Zweihändig, alt und unzuverlässig: −1 Würfel' }),
  a('vogelflinte', 'Vogelflinte', 'fern', 25, { schaden: 3, rw: 8, zweihand: true }, { bild: 'gewehr', text: 'Zweihändig, weit, aber schwach' }),
  a('elefantenbuechse', 'Elefantenbüchse', 'fern', 85, { schaden: 7, rw: 8, zweihand: true, wuerfel: -1, bew: -1 }, { bild: 'donnerbuechse', text: 'Zweihändig, schwer: −1 Würfel, −1 Bewegung', nur: ['freistaat', 'kalifat'] }),
  a('scharfschuetzengewehr', 'Scharfschützengewehr', 'fern', 0, { schaden: 6, rw: 14, wuerfel: 1, zweihand: true }, { bild: 'gewehr', blut: 2, text: 'Zweihändig, +1 Würfel' }),
  // Rüstung
  a('ledermantel', 'Ledermantel', 'ruestung', 15, { ruest: 1 }, { bild: 'leder' }),
  a('kettenhemd', 'Kettenhemd', 'ruestung', 35, { ruest: 2 }, { bild: 'kettenhemd', nur: ['kalifat', 'kirche'] }),
  a('kuerass', 'Kürass', 'ruestung', 45, { ruest: 2 }, { bild: 'kuerass' }),
  a('kesselblech', 'Kesselblech', 'ruestung', 35, { ruest: 2, bew: -1 }, { bild: 'kesselblech', text: '−1 Bewegung' }),
  a('wams', 'Wattierter Wams', 'ruestung', 5, { ruest: 1, bew: -1 }, { bild: 'leder', text: '−1 Bewegung' }),
  a('bussgewand', 'Bußgewand', 'ruestung', 10, { wille: 2 }, { bild: 'leder', text: 'Keine Rüstung, aber +2 Wille', nur: ['kirche'] }),
  a('plattenharnisch', 'Plattenharnisch', 'ruestung', 80, { ruest: 3, bew: -1 }, { bild: 'grabenpanzer', text: '−1 Bewegung', nur: ['kirche', 'kalifat'] }),
  a('grabenpanzer', 'Grabenpanzer', 'ruestung', 0, { ruest: 3, bew: -1 }, { bild: 'grabenpanzer', blut: 2, text: '−1 Bewegung' }),
  // Kopf
  a('dreispitz', 'Dreispitz', 'kopf', 10, { wille: 1 }, { bild: 'dreispitz', nur: ['kirche'] }),
  a('grenadiermuetze', 'Grenadiermütze', 'kopf', 15, { wille: 1 }, { bild: 'grenadiermuetze', nur: ['kirche'] }),
  a('baerenfell', 'Bärenfellmütze', 'kopf', 15, { wille: 1 }, { bild: 'baerenfell', nur: ['kirche'] }),
  a('topfhelm', 'Topfhelm', 'kopf', 25, { ruest: 1, wille: 1 }, { bild: 'topfhelm', text: '+1 Rüstung', nur: ['kirche'] }),
  a('haube', 'Schwesternhaube', 'kopf', 10, { wille: 1 }, { bild: 'haube', nur: ['kirche'] }),
  a('turban', 'Turban', 'kopf', 10, { wille: 1 }, { bild: 'turban', nur: ['kalifat'] }),
  a('spitzhelm', 'Spitzhelm', 'kopf', 20, { ruest: 1 }, { bild: 'spitzhelm', text: '+1 Rüstung', nur: ['kalifat'] }),
  a('stahlhelm', 'Stahlhelm', 'kopf', 20, { ruest: 1 }, { bild: 'stahlhelm', text: '+1 Rüstung' }),
  a('visierhelm', 'Visierhelm', 'kopf', 35, { ruest: 2, wille: -1 }, { bild: 'topfhelm', text: '+2 Rüstung, aber −1 Wille', nicht: ['haeretiker'] }),
  a('gasmaske', 'Gasmaske', 'kopf', 20, { gasimmun: true }, { bild: 'gasmaske', text: 'Immun gegen Gas und Höllendunst', nicht: ['haeretiker'] }),
  a('schnabelmaske', 'Schnabelmaske', 'kopf', 25, { gasimmun: true, seucheimmun: true }, { bild: 'schnabelmaske', text: 'Immun gegen Dunst und Fäulnis', nur: ['freistaat'] }),
  a('zylinder', 'Zylinder', 'kopf', 15, { wille: 1 }, { bild: 'zylinder', nur: ['freistaat'] }),
  a('melone', 'Melone', 'kopf', 10, { wille: 1 }, { bild: 'melone', nur: ['freistaat'] }),
  a('pferdeschaedel', 'Pferdeschädel', 'kopf', 20, { wille: 2 }, { bild: 'pferdeschaedel', nur: ['haeretiker'] }),
  a('hoerner', 'Hörnerkrone', 'kopf', 20, { wille: 2 }, { bild: 'hoerner', nur: ['haeretiker'] }),
  // Zweite Hand
  a('schild', 'Schild', 'zweit', 25, { ruest: 1, hand: true }, { bild: 'schild', text: '+1 Rüstung, nicht mit Zweihandwaffen' }),
  a('pavese', 'Pavese', 'zweit', 45, { ruest: 2, bew: -1, hand: true }, { bild: 'schild', text: '+2 Rüstung, −1 Bewegung, nicht mit Zweihandwaffen', nur: ['kirche', 'kalifat'] }),
  a('laterne', 'Laterne', 'zweit', 10, { laterne: true }, { bild: 'laterne', text: 'Verbündete daneben +1 Wille' }),
  a('fackel', 'Fackel', 'zweit', 10, { brand: true }, { bild: 'fackel', text: 'Nahkampftreffer setzen in Brand' }),
  a('messer_links', 'Zweites Messer', 'zweit', 10, { wuerfelNah: 1, hand: true }, { bild: 'dolch', text: '+1 Würfel im Nahkampf' }),
  a('gebetbuch', 'Gebetbuch', 'zweit', 0, {}, { bild: 'buch', fest: true }),
  a('kodex', 'Kodex der Namen', 'zweit', 0, {}, { bild: 'buch', fest: true }),
  a('klemmbrett', 'Klemmbrett', 'zweit', 0, {}, { bild: 'klemmbrett', fest: true }),
  // Hilfsmittel (einmal pro Kampf, kostet die Aktion)
  a('granate', 'Granate', 'hilfs', 25, { art: 'granate', rw: 4, schaden: 4 }, { bild: 'granaten', text: 'Wurf auf 4 Felder: 4 Schaden am Ziel und daneben' }),
  a('verband', 'Verband', 'hilfs', 10, { art: 'verband', wert: 4 }, { bild: 'tasche', text: 'Heilt 4 Leben bei sich oder daneben' }),
  a('schnaps', 'Schnaps', 'hilfs', 5, { art: 'schnaps' }, { bild: 'flasche', text: 'Bis Rundenende +1 Würfel und +2 Wille' }),
  a('salbe', 'Wundsalbe', 'hilfs', 30, { art: 'verband', wert: 8 }, { bild: 'tasche', text: 'Heilt 8 Leben bei sich oder daneben' }),
  a('rauchtopf', 'Rauchtopf', 'hilfs', 15, { art: 'rauch', rw: 3 }, { bild: 'tasche', text: 'Rauch auf ein Feld in 3 Feldern und daneben, versperrt 2 Runden die Sicht' }),
]);
export const PLAETZE = ['nah', 'fern', 'ruestung', 'kopf', 'zweit', 'hilfs'];

// Ausrüstung wird gekauft: Charaktere kommen nur mit ihren festen Stücken (Gebetbuch, Kodex, Klemmbrett).
// Die bisherige Grundausrüstung bleibt als Empfehlung; ihr Wert ist aus dem Preis herausgerechnet.
const wertVon = ausr => Object.values(ausr).reduce((t, i) => t + (AUSRUESTUNG[i]?.fest ? 0 : AUSRUESTUNG[i]?.taler || 0), 0);
for (const d of Object.values(CHARAKTERE)) {
  d.empfohlen = d.start;
  d.start = Object.fromEntries(Object.entries(d.start).filter(([, i]) => AUSRUESTUNG[i]?.fest));
  d.kosten = Math.max(30, Math.round((d.kosten - wertVon(d.empfohlen)) / 5) * 5) + (d.ober === 'haeretiker' ? 10 : 0);
}
export const ausruestungsWert = wertVon;
export const PLATZ_NAME = { nah: 'Nahkampf', fern: 'Fernkampf', ruestung: 'Rüstung', kopf: 'Kopf', zweit: 'Zweite Hand', hilfs: 'Hilfsmittel' };

// Startkapital und Bandengröße
export const START = { taler: 150, blut: 0 }; // Blutsteine gibt es erst über Ruf, Aufträge und starke Gegner
// Sechs Plätze am Lagerfeuer. Ältere Spielstände mit mehr Leuten behalten sie, es kommt nur niemand mehr dazu.
export const MAX_BANDE = 6, MAX_IM_KAMPF = 6, MIN_IM_KAMPF = 3;
export const ERFAHRUNG = [2, 5, 9, 14, 20];   // Gesamt-Erfahrung für Stufe 2, 3, ...

// Kosten eines Charakters in einer Unterrubrik
export function kostenVon(id, unter) {
  const d = CHARAKTERE[id];
  return { taler: d.kosten, blut: d.blut };
}
export function darfTragen(item, ober, unter, klasse = null) {
  const i = AUSRUESTUNG[item];
  if (!i) return false;
  // Die Recuperatoren tragen, was andere zurücklassen
  if (unter !== 'recuperatoren') {
    if (i.nur && !i.nur.includes(ober)) return false;
    if (i.nicht && i.nicht.includes(ober)) return false;
  }
  if (unter === 'katholisch' && i.platz === 'fern' && !['pistole', 'revolver'].includes(item) && (!klasse || klasse !== 'schuetze')) return false;
  return true;
}
