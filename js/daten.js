// Alle festen Daten des Spiels: Kriegsbanden, Klassen, Kämpfer, Anführer, Relikte und ihre Boni.
// Werte gelten für ★1; ★2 und ★3 werden in kampf.js hochgerechnet.

export const BANDEN = {
  eisen: { name: 'Eisenbund', kurz: 'Schmiede und Schildwälle', farbe: '#C46B4E', text: 'Rüstung über alles. Der Eisenbund hält die Linie, bis der Gegner müde wird.' },
  asche: { name: 'Aschenschwur', kurz: 'Eingeschworene des Feuers', farbe: '#E08A3C', text: 'Wer schwört, brennt. Ihre Angriffe setzen Gegner in Brand.' },
  moor: { name: 'Moorwacht', kurz: 'Jäger aus dem Nebelmoor', farbe: '#8FAE78', text: 'Man sieht sie selten und trifft sie noch seltener. Ausweichen und Gift.' },
  salz: { name: 'Salzkrone', kurz: 'Korsaren und Söldner', farbe: '#5FA3B0', text: 'Für Gold kämpfen sie, und sie treffen gut. Kritische Treffer und Beute.' },
};
export const BANDEN_REIHE = ['eisen', 'asche', 'moor', 'salz'];

export const KLASSEN = {
  waechter: { name: 'Wächter', text: 'Stehen vorne und halten viel aus.' },
  klinge: { name: 'Klinge', text: 'Nahkämpfer mit viel Schaden.' },
  schuetze: { name: 'Schütze', text: 'Greifen aus der Ferne an.' },
  mystiker: { name: 'Mystiker', text: 'Starke Fähigkeiten, wenig Leben.' },
};

// Boni für 2, 4 und 6 verschiedene Kämpfer derselben Bande bzw. 2 und 4 derselben Klasse
export const BONI = {
  eisen: { stufen: [2, 4, 6], text: ['Eisenbund +25 Rüstung', 'Eisenbund +50 Rüstung, wirft 15 % des Nahkampfschadens zurück', 'Alle +30 Rüstung, Eisenbund +90'] },
  asche: { stufen: [2, 4, 6], text: ['Angriffe des Aschenschwurs brennen (20 % mehr Schaden über 3 Sekunden)', 'Brand 40 %, Aschenschwur heilt sich um einen Teil davon', 'Brennende Gegner nehmen 25 % mehr Schaden'] },
  moor: { stufen: [2, 4, 6], text: ['Moorwacht weicht 15 % der Angriffe aus', '30 % Ausweichen, Angriffe vergiften', '45 % Ausweichen, alle Verbündeten 15 %'] },
  salz: { stufen: [2, 4, 6], text: ['Salzkrone trifft zu 20 % kritisch', '35 % kritisch, +1 Gold nach jedem Sieg', '50 % kritisch mit doppeltem Schaden, +3 Gold nach jedem Sieg'] },
  waechter: { stufen: [2, 4], text: ['Wächter +250 Leben', 'Wächter +500 Leben, alle anderen +150'] },
  klinge: { stufen: [2, 4], text: ['Klingen schlagen 20 % schneller zu', 'Klingen 40 % schneller und 15 % Lebensraub'] },
  schuetze: { stufen: [2, 4], text: ['Schützen +20 % Schaden', 'Schützen +40 % Schaden und +1 Reichweite'] },
  mystiker: { stufen: [2, 4], text: ['Mystiker beginnen mit 30 Mana', 'Mystiker-Fähigkeiten +40 %, alle beginnen mit 20 Mana'] },
};

const W = { leben: 720, angriff: 52, tempo: 0.62, reichweite: 1, ruestung: 35, mana: 80 };
const K = { leben: 580, angriff: 66, tempo: 0.8, reichweite: 1, ruestung: 20, mana: 70 };
const S = { leben: 470, angriff: 60, tempo: 0.75, reichweite: 4, ruestung: 10, mana: 70 };
const M = { leben: 480, angriff: 38, tempo: 0.62, reichweite: 3, ruestung: 10, mana: 60 };
const BASIS = { waechter: W, klinge: K, schuetze: S, mystiker: M };

// f: Fähigkeit. art bestimmt das Verhalten (kampf.js), wert ist die Stärke bei ★1.
function k(id, name, bande, klasse, stufe, f, extra = {}) {
  const b = BASIS[klasse], t = 1 + (stufe - 1) * 0.16;
  return { id, name, bande, klasse, stufe, kosten: stufe, leben: Math.round(b.leben * t), angriff: Math.round(b.angriff * t), tempo: b.tempo, reichweite: b.reichweite, ruestung: b.ruestung, mana: b.mana, f, ...extra };
}

export const KAEMPFER = Object.fromEntries([
  // Eisenbund
  k('schildknecht', 'Schildknecht', 'eisen', 'waechter', 1, { art: 'schild', wert: 260, name: 'Schildwall', text: 'Schirmt sich mit {w} Schild ab.' }),
  k('hammer', 'Hammerträger', 'eisen', 'klinge', 1, { art: 'betaeuben', wert: 140, dauer: 1.5, name: 'Schädelbrecher', text: '{w} Schaden, betäubt 1,5 s.' }),
  k('armbrust', 'Armbrustschütze', 'eisen', 'schuetze', 1, { art: 'hieb', wert: 220, name: 'Schwerer Bolzen', text: 'Ein Bolzen mit {w} Schaden.' }),
  k('schmiedin', 'Schmiedin', 'eisen', 'mystiker', 2, { art: 'bollwerk', wert: 30, name: 'Glühende Platten', text: 'Verbündete daneben +{w} Rüstung für den Kampf.' }),
  k('bastion', 'Bastionswart', 'eisen', 'waechter', 2, { art: 'schildreihe', wert: 200, name: 'Bastion', text: 'Gibt sich und Verbündeten daneben {w} Schild.' }),
  k('gardist', 'Eisengardist', 'eisen', 'klinge', 3, { art: 'wirbel', wert: 240, name: 'Eisenwirbel', text: '{w} Schaden an allen Gegnern daneben.' }),
  k('belagerer', 'Belagerungsschütze', 'eisen', 'schuetze', 3, { art: 'flaeche', wert: 280, name: 'Steingeschoss', text: '{w} Schaden am Ziel und daneben.' }),
  k('runenschmied', 'Runenschmied', 'eisen', 'mystiker', 4, { art: 'kette', wert: 300, ziele: 4, name: 'Funkenbogen', text: 'Ein Funke springt zu 4 Gegnern, je {w} Schaden.' }),
  k('amboss', 'Der Amboss', 'eisen', 'waechter', 5, { art: 'erdstoss', wert: 260, dauer: 2, name: 'Erdstoß', text: '{w} Schaden an allen daneben, betäubt 2 s.' }),
  // Aschenschwur
  k('aschenlaeufer', 'Aschenläufer', 'asche', 'klinge', 1, { art: 'brand', wert: 210, name: 'Glutstich', text: 'Setzt das Ziel in Brand: {w} Schaden über 3 s.' }),
  k('glutwaechter', 'Glutwächter', 'asche', 'waechter', 1, { art: 'schild', wert: 240, name: 'Glutpanzer', text: 'Schirmt sich mit {w} Schild ab.' }),
  k('funkenwerfer', 'Funkenwerfer', 'asche', 'schuetze', 1, { art: 'flaeche', wert: 150, name: 'Funkentopf', text: '{w} Schaden am Ziel und daneben.' }),
  k('flammenruferin', 'Flammenruferin', 'asche', 'mystiker', 2, { art: 'flaeche', wert: 230, brennt: true, name: 'Feuersäule', text: '{w} Schaden am Ziel und daneben, alle brennen.' }),
  k('kohlenbrecher', 'Kohlenbrecher', 'asche', 'waechter', 2, { art: 'wirbel', wert: 170, name: 'Kohlenschlag', text: '{w} Schaden an allen Gegnern daneben.' }),
  k('schwurklinge', 'Schwurklinge', 'asche', 'klinge', 3, { art: 'raserei', wert: 0.5, name: 'Glutschwur', text: 'Schlägt 50 % schneller zu, bis zum Ende des Kampfs.' }),
  k('pechschleuder', 'Pechschleuderer', 'asche', 'schuetze', 3, { art: 'flaeche', wert: 300, brennt: true, name: 'Brennendes Pech', text: '{w} Schaden am Ziel und daneben, alle brennen.' }),
  k('glutweberin', 'Glutweberin', 'asche', 'mystiker', 4, { art: 'kette', wert: 330, ziele: 3, brennt: true, name: 'Glutfaden', text: 'Springt zu 3 Gegnern, je {w} Schaden, alle brennen.' }),
  k('aschenfuerst', 'Aschenfürst', 'asche', 'klinge', 5, { art: 'sprung', wert: 620, brennt: true, name: 'Aschensturz', text: 'Springt zum entferntesten Gegner, {w} Schaden, setzt ihn in Brand.' }),
  // Moorwacht
  k('nebelgaenger', 'Nebelgänger', 'moor', 'klinge', 1, { art: 'sprung', wert: 170, name: 'Aus dem Nebel', text: 'Springt zum entferntesten Gegner, {w} Schaden.' }),
  k('moorbogner', 'Moorbogner', 'moor', 'schuetze', 1, { art: 'gift', wert: 170, name: 'Giftpfeil', text: 'Eine Giftwolke: {w} Schaden über 3 s am Ziel und daneben.' }),
  k('schilfwaechter', 'Schilfwächter', 'moor', 'waechter', 1, { art: 'betaeuben', wert: 90, dauer: 1.3, name: 'Wurzelgriff', text: '{w} Schaden, hält das Ziel 1,3 s fest.' }),
  k('kraeuterfrau', 'Kräuterfrau', 'moor', 'mystiker', 2, { art: 'heilen', wert: 280, name: 'Moorsalbe', text: 'Heilt den schwächsten Verbündeten um {w}.' }),
  k('torfhuene', 'Torfhüne', 'moor', 'waechter', 2, { art: 'schild', wert: 340, name: 'Torfhaut', text: 'Schirmt sich mit {w} Schild ab.' }),
  k('irrlichtjaegerin', 'Irrlichtjägerin', 'moor', 'schuetze', 3, { art: 'salve', wert: 140, ziele: 4, name: 'Irrlichter', text: '4 Lichter auf zufällige Gegner, je {w} Schaden.' }),
  k('nebelweberin', 'Nebelweberin', 'moor', 'mystiker', 3, { art: 'gift', wert: 300, name: 'Würgender Nebel', text: 'Eine Giftwolke: {w} Schaden über 3 s am Ziel und daneben.' }),
  k('stilleklinge', 'Stille Klinge', 'moor', 'klinge', 4, { art: 'sprung', wert: 460, name: 'Lautloser Tod', text: 'Springt zum entferntesten Gegner, {w} Schaden.' }),
  k('graue_mutter', 'Die Graue Mutter', 'moor', 'mystiker', 5, { art: 'nebelwand', wert: 260, name: 'Nebelwand', text: 'Heilt alle Verbündeten um {w}, vergiftet alle Gegner.' }),
  // Salzkrone
  k('deckmatrose', 'Deckmatrose', 'salz', 'klinge', 1, { art: 'hieb', wert: 230, name: 'Entersäbel', text: 'Ein Hieb mit {w} Schaden.' }),
  k('pistolier', 'Pistolier', 'salz', 'schuetze', 1, { art: 'hieb', wert: 200, name: 'Doppelschuss', text: 'Ein Schuss mit {w} Schaden.' }),
  k('bootsmann', 'Bootsmann', 'salz', 'waechter', 1, { art: 'schild', wert: 220, name: 'Taurolle', text: 'Schirmt sich mit {w} Schild ab.' }),
  k('navigatorin', 'Navigatorin', 'salz', 'mystiker', 2, { art: 'kette', wert: 170, ziele: 3, name: 'Sturmlinie', text: 'Springt zu 3 Gegnern, je {w} Schaden.' }),
  k('entermeister', 'Entermeister', 'salz', 'klinge', 2, { art: 'sprung', wert: 270, name: 'Entern', text: 'Springt zum entferntesten Gegner, {w} Schaden.' }),
  k('kanonier', 'Kanonier', 'salz', 'schuetze', 3, { art: 'flaeche', wert: 330, name: 'Kartätsche', text: '{w} Schaden am Ziel und daneben.' }),
  k('quartiermeister', 'Quartiermeister', 'salz', 'waechter', 3, { art: 'beute', wert: 260, name: 'Zoll', text: '{w} Schaden. Fällt das Ziel, gibt es 1 Gold.' }),
  k('schatzmeisterin', 'Schatzmeisterin', 'salz', 'mystiker', 4, { art: 'salve', wert: 160, ziele: 5, name: 'Goldregen', text: '5 Münzen auf zufällige Gegner, je {w} Schaden.' }),
  k('salzkoenigin', 'Die Salzkönigin', 'salz', 'schuetze', 5, { art: 'salve', wert: 190, ziele: 8, name: 'Breitseite', text: '8 Kugeln auf zufällige Gegner, je {w} Schaden.' }),
].map(x => [x.id, x]));

// Anführer: stehen von Anfang an auf dem Feld, werden nach jedem Akt stärker, haben eine Gabe für den ganzen Feldzug
function a(id, bande, klasse, name, titel, f, gabe, gabeText) {
  const x = k(id, name, bande, klasse, 3, f, { anfuehrer: true, titel, gabe, gabeText });
  x.leben = Math.round(x.leben * 1.25); x.angriff = Math.round(x.angriff * 1.15);
  return x;
}
export const ANFUEHRER = Object.fromEntries([
  a('harrick', 'eisen', 'waechter', 'Harrick', 'Vogt', { art: 'erdstoss', wert: 200, dauer: 1.5, name: 'Halt die Linie', text: '{w} Schaden an allen daneben, betäubt 1,5 s.' }, 'ruestung', 'Alle deine Kämpfer +15 Rüstung.'),
  a('brenna', 'eisen', 'mystiker', 'Brenna Thal', 'Schmiedemeisterin', { art: 'bollwerk', wert: 45, heilt: 150, name: 'Neue Platten', text: 'Verbündete daneben +{w} Rüstung und 150 Leben.' }, 'gold', 'Jede Runde 1 Gold mehr.'),
  a('kael', 'asche', 'klinge', 'Kael', 'der Glutschwur', { art: 'raserei', wert: 0.6, brennt: true, name: 'Flammenschwur', text: 'Schlägt 60 % schneller zu, jeder Treffer brennt.' }, 'tempo', 'Alle deine Kämpfer schlagen 10 % schneller zu.'),
  a('ysra', 'asche', 'mystiker', 'Ysra', 'Ascheweberin', { art: 'flaeche', wert: 320, brennt: true, gross: true, name: 'Feuersturm', text: '{w} Schaden in einem großen Umkreis, alle brennen.' }, 'mana', 'Alle deine Kämpfer beginnen mit 15 Mana.'),
  a('iven', 'moor', 'schuetze', 'Iven Schilf', 'Fährtenleser', { art: 'salve', wert: 150, ziele: 5, giftig: true, name: 'Pfeilhagel', text: '5 vergiftete Pfeile, je {w} Schaden.' }, 'ausweichen', 'Alle deine Kämpfer weichen 8 % der Angriffe aus.'),
  a('hedda', 'moor', 'mystiker', 'Hedda Moorgrund', 'Torfmutter', { art: 'nebelwand', wert: 200, name: 'Moorruhe', text: 'Heilt alle Verbündeten um {w}, vergiftet alle Gegner.' }, 'leben', 'Ein Leben mehr im Feldzug.'),
  a('maren', 'salz', 'mystiker', 'Maren Hollweg', 'Kontorherrin', { art: 'salve', wert: 170, ziele: 5, name: 'Wechselkurs', text: '5 Münzen auf zufällige Gegner, je {w} Schaden.' }, 'zins', 'Zinsen bis 7 Gold statt 5.'),
  a('jorin', 'salz', 'klinge', 'Jorin Ast', 'Kapitän', { art: 'sprung', wert: 380, name: 'Über die Reling', text: 'Springt zum entferntesten Gegner, {w} Schaden.' }, 'wuerfeln', 'Neu würfeln kostet nur 1 Gold.'),
].map(x => [x.id, x]));
export const ANFUEHRER_VON = { eisen: ['harrick', 'brenna'], asche: ['kael', 'ysra'], moor: ['iven', 'hedda'], salz: ['jorin', 'maren'] };

export const RELIKTE = {
  helm: { name: 'Eisenhelm', text: '+25 Rüstung', ruestung: 25 },
  schwert: { name: 'Langschwert', text: '+20 Angriff', angriff: 20 },
  fell: { name: 'Bärenfell', text: '+280 Leben', leben: 280 },
  wetzstein: { name: 'Wetzstein', text: 'Schlägt 20 % schneller zu', tempo: 0.2 },
  runenstein: { name: 'Runenstein', text: 'Beginnt mit 30 Mana', startMana: 30 },
  blutklinge: { name: 'Blutklinge', text: '18 % Lebensraub', raub: 0.18 },
  dornen: { name: 'Dornenpanzer', text: 'Wirft 25 % des Nahkampfschadens zurück', dornen: 0.25 },
  glut: { name: 'Glutamulett', text: 'Angriffe brennen', brand: 0.3 },
  mantel: { name: 'Nebelmantel', text: '20 % Ausweichen', ausweichen: 0.2 },
  fokus: { name: 'Fokuskristall', text: 'Fähigkeit 30 % stärker', fokus: 0.3 },
  fernrohr: { name: 'Fernrohr', text: '+1 Reichweite, +10 Angriff', reichweite: 1, angriff: 10 },
  trommel: { name: 'Kriegstrommel', text: 'Verbündete daneben schlagen 10 % schneller zu', trommel: 0.1 },
};

// Laden: Wahrscheinlichkeit je Kostenstufe nach Heerstufe
export const LADEN_ODDS = {
  1: [100, 0, 0, 0, 0], 2: [100, 0, 0, 0, 0], 3: [75, 25, 0, 0, 0], 4: [55, 30, 15, 0, 0], 5: [45, 33, 20, 2, 0],
  6: [30, 40, 25, 5, 0], 7: [19, 30, 35, 15, 1], 8: [16, 20, 35, 25, 4], 9: [9, 15, 30, 30, 16],
};
export const STUFE_XP = { 1: 0, 2: 2, 3: 6, 4: 10, 5: 20, 6: 36, 7: 56, 8: 80, 9: 110 };

export const ERFOLGE = [
  { id: 'erster', name: 'Erster Sieg', text: 'Einen Kampf gewinnen.' },
  { id: 'stern2', name: 'Verschmolzen', text: 'Einen Kämpfer auf ★2 bringen.' },
  { id: 'stern3', name: 'Legende', text: 'Einen Kämpfer auf ★3 bringen.' },
  { id: 'bonus6', name: 'Ganze Bande', text: 'Einen Bonus für 6 Kämpfer einer Bande auslösen.' },
  { id: 'akt1', name: 'Erster Boss', text: 'Den ersten Akt eines Feldzugs schaffen.' },
  { id: 'sieg', name: 'Feldzug gewonnen', text: 'Einen ganzen Feldzug gewinnen.' },
  { id: 'alle', name: 'Vier Banner', text: 'Mit jeder Bande einen Feldzug gewinnen.' },
  { id: 'haerte3', name: 'Abgehärtet', text: 'Einen Feldzug auf Härte 3 gewinnen.' },
  { id: 'ohne', name: 'Unversehrt', text: 'Einen Feldzug ohne verlorenen Kampf gewinnen.' },
  { id: 'buch', name: 'Chronist', text: '30 Kämpfer im Kämpferbuch.' },
  { id: 'gold50', name: 'Kriegskasse', text: '50 Gold auf einmal besitzen.' },
  { id: 'fuenfer', name: 'Teure Freunde', text: 'Einen Kämpfer der Stufe 5 kaufen.' },
];
