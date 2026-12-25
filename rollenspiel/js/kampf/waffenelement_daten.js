// Waffen-Elemente (reine Daten, ohne Grafik-Module, damit auch Menüs und Tafeln sie lesen können): was das Element aus den Hieben,
// Schüssen und Fähigkeiten von Krieger, Schurke und Schütze macht. Der Magier hat seine Zauber im Element-Blatt (elemente.js).
// Klasse und Waffe bleiben: Der Krieger stürmt, pariert und springt, der Schurke kommt von hinten, der Schütze zielt. Das Element
// bestimmt, wie weit, wie schnell, was liegen bleibt und was mit dem Gegner passiert:
//   Schwarzes Feuer  brennt nach: Boden, Wege und Gegner stehen in Flammen
//   Dunkle Blitze    schnell und weit, schwächster Einzelschlag, springt auf Nachbarn, betäubt jeden dritten Treffer
//   Pesthauch        Wolken und Geduld: Stapel, die ticken, Nebel, der blendet
//   Schwarzwasser    schiebt, zieht und wirft um
//   Grabeserde       langsam und schwer: kurze Wege, härteste Treffer, Deckung
//   Blut             nimmt und gibt Leben: Fähigkeiten kosten Leben statt Zeit, Wunden heilen den Helden
// Plätze: tipp (dritter Hieb, jeder Schuss), halten, q, e, r, f. titel und text ersetzen die Namen aus klassen.js FAEHIG, alle anderen
// Felder überschreiben dort gleichnamige Zahlen oder werden in waffenelement.js gelesen. Namen und Zahlen sind Vorschläge.
// grund: Faktoren auf die Grundangriffe (hieb = Schlagtempo, schaden, reichweite in m dazu; schuss = Schaden, laden = Nachladetempo, flug in m/s)
export const WAFFEN_ELEMENT = {
  schwarzfeuer: {
    grund: { hieb: 1, schaden: 0.85, reichweite: 0, schuss: 0.8, laden: 1, flug: 170 },
    krieger: {
      tipp: { titel: 'Flammenhieb', text: 'Der dritte Hieb wirft eine Flammensichel 5 m nach vorn', weite: 5, breite: 1.1, schaden: 12 },
      halten: { titel: 'Feuerkranz', text: 'Der Rundschlag setzt den Boden vor dir 3 s in Brand', brand: 3 },
      q: { titel: 'Glutspur', text: 'Stürmt 7 m vor, der Weg brennt hinter dir', brand: 2.5 },
      e: { titel: 'Glutkonter', text: 'Parade: wer dich trifft, löst eine Explosion von 3,5 m aus', r: 3.5, schaden: 32, brand: 3 },
      r: { titel: 'Aschefall', text: 'Sprung bis 8 m, der Krater brennt 3 s weiter', schaden: 28, brand: 3 },
      f: { titel: 'Flammenwelle', text: 'Die Klingenwelle zieht eine Feuerspur, dazu 6 s kaum Schaden', brand: 3.5 },
    },
    schurke: {
      tipp: { titel: 'Zunder', text: 'Hiebe stecken an, wer brennend fällt, explodiert', r: 2.4, schaden: 16 },
      halten: { titel: 'Brennender Ausfall', text: 'Der Weg des Stichs brennt 2 s', brand: 2 },
      q: { titel: 'Aschenbild', text: 'Hinter das Ziel, am Start bleibt ein Abbild aus Asche und explodiert', r: 3, schadenBild: 20, nach: 0.8 },
      e: { titel: 'Brandschnitt', text: 'Die Wunde brennt und greift auf Nachbarn über', brand: 5, sprung: 3.5, blutung: 0 },
      r: { titel: 'Rauchgestalt', text: '3 s unsichtbar, endet mit einem Feuerstoß von 3 m', rStoss: 3, schadenStoss: 22 },
      f: { titel: 'Feuertanz', text: '6 s kritisch, jeder Treffer zündet eine kleine Explosion', r: 2.2, schaden: 9 },
    },
    schuetze: {
      tipp: { titel: 'Brandkugel', text: 'Die Kugel explodiert 2 m weit und steckt an', r: 2, schaden: 12, brand: 2 },
      halten: { titel: 'Brandladung', text: 'Voll geladen brennt das Ziel 3 s, der Einschlag 3 m weit', r: 3, schaden: 20 },
      q: { titel: 'Feuerlanze', text: 'Schuss durch alle auf 22 m, die Linie brennt', schaden: 32, brand: 2.5 },
      e: { titel: 'Drachenatem', text: 'Feuerkegel 7 m, danach brennt der Boden', weite: 7, winkel: 0.95, schaden: 22, brand: 2.5 },
      r: { titel: 'Zündnagel', text: 'Hält das Ziel fest und explodiert nach 1,6 s', betaeubung: 1.8, schaden: 14, r: 3.5, nach: 1.6, schadenNach: 24 },
      f: { titel: 'Feuerstrahl', text: 'Der Strahl lässt 4 s lang eine Feuerwand stehen', brand: 4 },
    },
  },
  dunkelblitz: {
    grund: { hieb: 1.14, schaden: 0.84, reichweite: 0.1, schuss: 0.78, laden: 1.25, flug: 0 },
    krieger: {
      tipp: { titel: 'Funkenschlag', text: 'Der dritte Hieb springt auf zwei weitere Gegner', n: 2, weite: 5.5, schaden: 11 },
      halten: { titel: 'Donnerkreis', text: 'Der Rundschlag trifft rings um dich', ring: true, faktor: 0.95 },
      q: { titel: 'Doppelschritt', text: '9 m in einem Augenblick, gleich noch einmal möglich', weite: 9, dauer: 0.15, schaden: 9, nochmal: 2.5 },
      e: { titel: 'Rückschlag', text: 'Parade: der Blitz trifft bis zu vier Gegner auf 8 m', n: 4, weite: 8, schaden: 24 },
      r: { titel: 'Donnerschlag', text: 'Sprung bis 11 m, ein Blitz schlägt mit ein', weite: 11, r: 4, schaden: 32, ladung: 2 },
      f: { titel: 'Kettenwelle', text: 'Die Welle springt auf jeden Gegner in 6 m, dazu 6 s kaum Schaden', weite: 6, schaden: 22 },
    },
    schurke: {
      tipp: { titel: 'Funkenklinge', text: 'Der dritte Hieb springt auf den nächsten Gegner', n: 1, weite: 5, schaden: 9 },
      halten: { titel: 'Blitzstoß', text: 'Ausfall 3 m weiter, durch alle hindurch', weiter: 3, faktor: 1.2 },
      q: { titel: 'Blitzsprung', text: 'Springt nacheinander zu bis zu drei Zielen', ziele: 3, sprung: 7, schaden: 11 },
      e: { titel: 'Blitzklinge', text: 'Der Schnitt fliegt 8 m durch alle hindurch', weite: 8, schaden: 28, ladung: 2, blutung: 0 },
      r: { titel: 'Flimmern', text: '3 s unsichtbar und viel schneller, der erste Treffer überlädt', lauf: 1.65 },
      f: { titel: 'Gewittertanz', text: '6 s kritisch, der dritte Hieb setzt dich zum nächsten Gegner', weite: 8 },
    },
    schuetze: {
      tipp: { titel: 'Blitzkugel', text: 'Trifft sofort, springt auf zwei Nachbarn, lädt schneller', n: 2, weite: 5, schaden: 12 },
      halten: { titel: 'Blitzladung', text: 'Zwei Ladungen, voll geladen springt der Schuss auf drei Nachbarn', n: 3, weite: 6, schaden: 18 },
      q: { titel: 'Querschläger', text: 'Springt vom Ziel auf bis zu vier weitere', n: 4, sprung: 7, schaden: 34, faktor: 0.8 },
      e: { titel: 'Suchfunken', text: 'Sieben Funken suchen sich Ziele bis 14 m', weite: 14, winkel: 1.5, schadenJe: 5 },
      r: { titel: 'Blitzableiter', text: 'Das Ziel hält still und entlädt sich 2,5 s auf alle in 5 m', r: 5, takt: 0.5, schadenJe: 5, schaden: 12 },
      f: { titel: 'Blitzstrahl', text: 'Der Strahl zappt alle bis 2 m daneben und lädt sie auf' },
    },
  },
  pesthauch: {
    grund: { hieb: 1, schaden: 0.75, reichweite: 0, schuss: 0.75, laden: 1, flug: 120 },
    krieger: {
      tipp: { titel: 'Faulhieb', text: 'Hiebe vergiften, der dritte lässt eine Wolke stehen', r: 1.8, dauer: 2.5 },
      halten: { titel: 'Schwadenkreis', text: 'Der Rundschlag gibt zwei Stapel und lässt Nebel stehen', stapel: 2, r: 2.6, dauer: 3 },
      q: { titel: 'Pestspur', text: 'Stürmt 7 m vor und zieht drei Giftwolken hinter sich her', wolken: 3, r: 1.7, dauer: 2.4 },
      e: { titel: 'Pestatem', text: 'Parade: der Angreifer ist 3 s blind und schwer vergiftet', stapel: 3, blind: 3, schaden: 24, r: 2.4, dauer: 3 },
      r: { titel: 'Seuchensturz', text: 'Sprung bis 8 m, der Aufschlag füllt 4 m mit Gift', schaden: 18, stapel: 2, rWolke: 4, dauer: 4 },
      f: { titel: 'Pestwelle', text: 'Die Welle lässt 12 m Giftnebel stehen, dazu 6 s kaum Schaden', wolken: 4, r: 2.4, dauer: 4 },
    },
    schurke: {
      tipp: { titel: 'Giftklinge', text: 'Jeder Hieb vergiftet, der dritte doppelt', stapel: 2 },
      halten: { titel: 'Pestdorn', text: 'Voll geladen setzt der Stich vier Stapel auf einmal', stapel: 4 },
      q: { titel: 'Giftstich', text: 'Hinter das Ziel: drei Stapel, und Gas nimmt den anderen die Sicht', stapel: 3, r: 2.4, dauer: 2.4, blind: 1.5, schaden: 8 },
      e: { titel: 'Faulschnitt', text: 'Alle Stapel wirken auf einmal und springen auf Nachbarn', jeStapel: 5, sprung: 4, schaden: 14, blutung: 0 },
      r: { titel: 'Nebelgestalt', text: 'Nebel für 5 s: solange du darin stehst, wirst du wieder unsichtbar', rNebel: 3.5, dauerNebel: 5 },
      f: { titel: 'Pesttanz', text: '6 s kritisch, eine Giftwolke wandert mit dir', r: 3, jeS: 1.5 },
    },
    schuetze: {
      tipp: { titel: 'Pestkugel', text: 'Der Einschlag vergiftet und lässt eine Wolke stehen', r: 1.7, dauer: 2.5, stapel: 1 },
      halten: { titel: 'Pestladung', text: 'Zwei Stapel und eine große Wolke', r: 2.8, dauer: 4 },
      q: { titel: 'Pestlanze', text: 'Zwei Stapel für alle auf 22 m, Gas bleibt auf der Linie', schaden: 20, stapel: 2, wolken: 3, r: 1.5, dauer: 3 },
      e: { titel: 'Gasstoß', text: 'Stößt eine Giftwolke vor sich her, die blendet', weite: 7, schaden: 10, stapel: 2, r: 3, dauer: 4, blind: 2 },
      r: { titel: 'Seuchennagel', text: 'Drei Stapel, nach 2,5 s springen sie auf alle in 5 m', schaden: 10, stapel: 3, r: 5 },
      f: { titel: 'Giftstrahl', text: 'Der Strahl lässt auf ganzer Länge Gas stehen', wolken: 5, r: 2, dauer: 5 },
    },
  },
  schwarzwasser: {
    grund: { hieb: 0.96, schaden: 1, reichweite: 0.4, schuss: 1, laden: 1, flug: 140 },
    krieger: {
      tipp: { titel: 'Brandungshieb', text: 'Der dritte Hieb schiebt eine Welle 5 m vor, Nasse fallen um', weite: 5, halb: 0.5, schaden: 11, stoss: 2.5 },
      halten: { titel: 'Strudelschlag', text: 'Zieht beim Laden alle in 6 m heran, dann der Schlag', r: 6, tempo: 3.2 },
      q: { titel: 'Flutritt', text: 'Reitet 8 m auf einer Welle und reißt Gegner mit', weite: 8, dauer: 0.32, schaden: 16 },
      e: { titel: 'Brandung', text: 'Parade: wirft alle vor dir 5 m zurück', weite: 6, halb: 0.9, stoss: 5, schaden: 28 },
      r: { titel: 'Sturzwelle', text: 'Sprung bis 8 m, eine Ringwelle wirft Nasse um', r: 5.5, schaden: 33, stoss: 3 },
      f: { titel: 'Springflut', text: 'Eine breite Flut reißt 12 m weit alles um, dazu 6 s kaum Schaden', halb: 0.55, stoss: 4 },
    },
    schurke: {
      tipp: { titel: 'Wellenklinge', text: 'Hiebe durchnässen, der dritte wirft Nasse um', stoss: 1.2 },
      halten: { titel: 'Sogstich', text: 'Der Ausfall reißt Getroffene mit' },
      q: { titel: 'Flutgriff', text: 'Zieht das Ziel aus 12 m vor deine Klinge und wirft es um', schaden: 16 },
      e: { titel: 'Peitschenklinge', text: 'Schnitt aus Wasser, reicht 6 m und stößt zurück', weite: 6, stoss: 2.5, schaden: 28, blutung: 0 },
      r: { titel: 'Zerfließen', text: '3 s Wasser: erst unverwundbar, macht nass, wen du durchläufst', lauf: 1.45, unverwundbar: 1, r: 1.6 },
      f: { titel: 'Strudeltanz', text: '6 s kritisch, zieht alle in 5 m zu dir', r: 5, tempo: 2.4 },
    },
    schuetze: {
      tipp: { titel: 'Stoßkugel', text: 'Schiebt 2,5 m zurück, Nasse fallen um', stoss: 2.5 },
      halten: { titel: 'Flutladung', text: 'Wirft das Ziel 5 m zurück und alle daneben mit', stoss: 5, r: 2.5, schaden: 14 },
      q: { titel: 'Wasserlanze', text: 'Drückt alle auf der Linie 7 m zurück', schaden: 42, stoss: 7 },
      e: { titel: 'Druckwelle', text: 'Wirft alle im Kegel um und trägt dich 4 m zurück', weite: 8, winkel: 1.1, schaden: 26, stoss: 5, zurueck: 4 },
      r: { titel: 'Strudelnagel', text: 'Hält das Ziel fest und zieht alle in 6 m zu ihm', r: 6, schaden: 22 },
      f: { titel: 'Wasserstrahl', text: 'Reißt alle auf der Bahn 6 m weit mit', stoss: 6 },
    },
  },
  grabeserde: {
    grund: { hieb: 0.88, schaden: 1.12, reichweite: 0.3, schuss: 1, laden: 0.88, flug: 95 },
    krieger: {
      tipp: { titel: 'Spitzenhieb', text: 'Der dritte Hieb treibt 4,5 m Steinspitzen vor dir her', weite: 4.5, breite: 1.6, schaden: 13, hoch: 0.5 },
      halten: { titel: 'Felsschlag', text: 'Lädt länger, schlägt härter und wirft um', laden: 1.2, faktor: 1.25 },
      q: { titel: 'Rammstoß', text: 'Rammt 5,5 m vor, danach fängt Stein 3 s lang halben Schaden ab', weite: 5.5, dauer: 0.26, schaden: 16, panzer: 3 },
      e: { titel: 'Steinwehr', text: 'Längere Parade, bei Erfolg steht eine Mauer vor dir', fenster: 1.0, schaden: 40, wall: 4 },
      r: { titel: 'Grabsturz', text: 'Sprung bis 6 m, Getroffene sinken 1,5 s ein', weite: 6, r: 3.6, schaden: 40, sinken: 1.5 },
      f: { titel: 'Grabwelle', text: 'Steinspitzen 12 m weit werfen alles hoch, dazu 6 s kaum Schaden', hoch: 1.4 },
    },
    schurke: {
      tipp: { titel: 'Steinklinge', text: 'Der dritte Hieb erschüttert: ein Viertel mehr Schaden' },
      halten: { titel: 'Felsdorn', text: 'Der Ausfall endet in 4 m Steinspitzen', weite: 4, schaden: 14 },
      q: { titel: 'Grabschritt', text: 'Taucht unter dem Ziel auf und wirft es hoch', r: 2.2, hoch: 1.1, schaden: 18, dauerWeg: 0.35 },
      e: { titel: 'Knochenbrecher', text: 'Hält 1,2 s fest und erschüttert', halten: 1.2, schaden: 32, blutung: 0 },
      r: { titel: 'Eingraben', text: '3 s unter der Erde, taucht mit einem Stoß von 3 m auf', lauf: 1.05, rStoss: 3, schadenStoss: 26, hoch: 0.7 },
      f: { titel: 'Grabtanz', text: '6 s kritisch, unter jedem Getroffenen bricht Stein auf', r: 2, schaden: 10 },
    },
    schuetze: {
      tipp: { titel: 'Steinkugel', text: 'Langsamer und härter, Splitter treffen 2 m weit', r: 2, schaden: 13 },
      halten: { titel: 'Felsladung', text: 'Wirft um, Splitter 3 m weit', r: 3, schaden: 22 },
      q: { titel: 'Felsspieß', text: 'Der Schuss reißt 14 m Steinspitzen aus dem Boden', weite: 14, schaden: 42, breite: 1.8, hoch: 1 },
      e: { titel: 'Splitterhagel', text: 'Nur 6 m weit, aber sehr hart, wirft um', weite: 6, winkel: 0.85, schaden: 46, umNah: 4 },
      r: { titel: 'Grabnagel', text: 'Das Ziel versinkt 2,5 s, Nachbarn 1 s', r: 3, nachbar: 1, schaden: 24 },
      f: { titel: 'Steinstrahl', text: 'Der härteste Strahl, Spitzen brechen auf der Bahn auf' },
    },
  },
  blut: {
    grund: { hieb: 1.04, schaden: 0.85, reichweite: 0, schuss: 0.85, laden: 1.05, flug: 170 },
    krieger: {
      tipp: { titel: 'Aderhieb', text: 'Der dritte Hieb reißt zwei Wunden und heilt je Getroffenem', blut: 2, heil: 3 },
      halten: { titel: 'Blutsichel', text: 'Der Rundschlag reicht 1 m weiter, jede Wunde fließt zu dir', flaeche: 1, heil: 4 },
      q: { titel: 'Blutspur', text: 'Stürmt 7 m vor, zwei Wunden und 3 Leben je Getroffenem', blut: 2, heil: 3 },
      e: { titel: 'Blutschwur', text: 'Parade: harter Gegenhieb, der 12 Leben holt', heil: 12, blut: 3, schaden: 34 },
      r: { titel: 'Blutsturz', text: 'Sprung bis 8 m, alle Wunden platzen auf einmal', jeStapel: 7, schaden: 26 },
      f: { titel: 'Blutmondwelle', text: 'Die Welle kehrt zurück und trifft zweimal, dazu 6 s kaum Schaden', heil: 5 },
    },
    schurke: {
      tipp: { titel: 'Aderklinge', text: 'Der dritte Hieb reißt zwei Wunden', blut: 2, heil: 2 },
      halten: { titel: 'Blutdorn', text: 'Der Ausfall heilt 6 je Blutendem', heil: 6, faktor: 1.1 },
      q: { titel: 'Blutschritt', text: 'Hinter das Ziel: zwei Wunden, blutet es schon, heilt es dich', blut: 2, heil: 8 },
      e: { titel: 'Aderschnitt', text: 'Drei Wunden auf einmal, im weiten Bogen', blut: 3, bogen: 1.6, weite: 3.4, blutung: 1.5, dauer: 3 },
      r: { titel: 'Blutnebel', text: '3 s unsichtbar, saugt allen in 4 m Leben aus', r: 4, schadenJe: 3, heilJe: 2 },
      f: { titel: 'Bluttanz', text: '6 s kritisch, jeder Treffer heilt ein Fünftel', raub: 0.2 },
    },
    schuetze: {
      tipp: { titel: 'Blutkugel', text: 'Reißt zwei Wunden, an Blutenden heilt der Schuss', blut: 2 },
      halten: { titel: 'Blutladung', text: 'Drei Wunden, voll geladen heilt der Treffer 8', heil: 8 },
      q: { titel: 'Blutlanze', text: 'Durch alle auf 22 m, jeder Getroffene gibt dir 4 Leben', schaden: 36, blut: 2, heil: 4 },
      e: { titel: 'Nadelkranz', text: 'Sieben Blutnadeln, jede reißt eine Wunde', weite: 9, winkel: 0.9, schadenJe: 4 },
      r: { titel: 'Blutsband', text: 'Was das Ziel trifft, trifft zu einem Drittel alle in 6 m', r: 6, anteil: 0.35, dauer: 5, schaden: 14 },
      f: { titel: 'Blutstrahl', text: 'Drei Wunden, jeder Getroffene gibt dir 6 Leben', heil: 6 },
    },
  },
};
export const PLAETZE = ['tipp', 'halten', 'q', 'e', 'r', 'f'];
export const waffenElement = (element, klasse, platz) => WAFFEN_ELEMENT[element]?.[klasse]?.[platz] || null;
