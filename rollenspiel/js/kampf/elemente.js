// Element-Blätter: alles, was ein Element ausmacht, an einer Stelle. Zauber, Schwünge und Ultis lesen nur diese Werte,
// nie feste Farben. Ein neues Element = ein neuer Eintrag hier, ohne den Code der Zauber anzufassen.
// Farben als Hex (sRGB) oder [r, g, b] in linearem Licht (Werte über 1 leuchten im Bloom).
export const ELEMENTE = {
  schwarzfeuer: {
    name: 'Schwarzes Feuer',
    // Volumen-Feuer: Temperatur kühl → heiß (Glut, Körper, heiß, Kern)
    palette: ['#000000', '#140203', '#8a0a0e', '#e8260e', '#ff5f22'],
    oel: [0.32, 0.5, 1.0],                                          // Ruß deckt, Glut erst im Kern (elementfarben.js oelig)
    glutStufen: [0.4, 0.85, 0.9, 1.35],                              // kein Gelb: nur die heißesten Stellen werden hell (bilderbuch.js glutHell)
    paletteKoerper: ['#000000', '#1c0304', '#9c0c0e', '#f2300f', '#ff6c2a'], // Flammen an Körpern, Wand, Ring
    paletteMarke: ['#1a0204', '#5c0a08', '#d8300e', '#ff7a2c', '#ffc868'],   // kleine Kerben/Marken an Gegnern
    rauch: '#050304', rauchTief: '#030203',                        // Rauch im Volumen-Feuer (normal / große Explosion)
    rauchT: [0.01, 0.008, 0.009],                                  // Rauch-Teilchen (Ballen)
    rauchGlut: [0.38, 0.03, 0.025],                                // Glimmen im Rauch
    funken: [5.2, 1.25, 0.22], glut: [3.6, 0.45, 0.1], funkenB: 0.022, ausbruchFunken: [6, 1.7, 0.35],
    leuchtspur: [6, 0.8, 0.5],                                     // Geschoss-Spur (Muskete, Pistole)
    linie: [4.0, 0.25, 0.2],                                       // Ziellinien im Einfrieren
    licht: '#d8401c', lichtHell: '#e04a2a', lichtFunke: '#ff6a2a', lichtBlitz: '#e0402a', lichtBlitzMitte: '#ff6a3a', lichtGrund: '#ff8a3a',
    trefferFarbe: '#ff5210',
    kante: '#c21a2a', kanteHell: '#ff4030',                         // Kante an Gegnern/Held, harter Treffer
    puppeGlut: '#ff7a2a',
    fleck: '#a3121f', fleckRing: '#c21a2a',                         // Glut im Brandfleck / Ring
    fleckHeiss: [1.0, 0.16, 0.035], fleckWeiss: [1.0, 0.33, 0.09],   // heißeste Stufen der Brandfleck-Glut
    fleckRuss: [0.011, 0.009, 0.008], fleckRand: [0.085, 0.055, 0.032], fleckAsche: [0.3, 0.29, 0.27], // Untergrund: Ruß, versengter Rand, Asche
    schweif: '#b3182a', bildrand: '#3a0208',                        // Waffen-Schweif, Bildrand-Puls
    blitzKern: [5, 1.5, 0.3], blitzHuelle: '#2a0604', blitzMitte: '#ff5a14',
    koerperGlut: [1.0, 0.22, 0.05], verkohlen: 0.82,                // Glutsprenkel und Verkohlen an getroffenen Körpern
    einfrieren: {
      akzent: '#c21a2a', weite: [0.87, 0.963],                      // diese Farbe bleibt im Einfrieren farbig, Rest wird grau
      blass: { nacht: '#59626c', tag: '#d9dee3' },                  // Himmel/Nebel im Einfrieren
      heldLicht: '#c21a2a', heldKante: '#a9bdd4',
    },
    ton: { hoehe: 0.8, ersatz: {} },                                // Tonhöhe; ersatz: { feuer: 'frost' } tauscht Töne je Element
    art: 'feuer',                                                   // Effekt-Art für gemeinsame Teile (Ulti-Auftakt, Kranz im Einfrieren)
    // Mechanik: Zustand am Gegner und je Taste eine Form mit Zahlen. Spiel liest die Zahlen von hier (waffen.js).
    // Schaden 08.12. zweimal gesenkt (Kämpfer 70 Leben, Hauptmann 190: nichts tötet in zwei Treffern), Abklingzeiten etwa doppelt
    zustand: { art: 'brand', tick: 0.5, schaden: 2, dauer: [2.4, 3.6] },
    zauber: {
      kurz: { form: 'geschoss', tempo: 36, schaden: 14, flaeche: { r: 1.8, schaden: 8 }, abkling: 0.5 },
      lang: { form: 'feuerball', tempo: 26, schaden: [14, 46], flaeche: { r: [3, 6], schaden: [8, 21] }, brand: [2.4, 3.6] },   // r: Rückmeldung 11.12. viel größer
      q: { form: 'kette', schaden: 22, faktor: 0.7, ziele: 3, sprung: 5.5, weite: 120, abkling: 14 },
      e: { form: 'ring', r: 4.5, schaden: 20, abfall: 0.4, abkling: 16 },
      r: { form: 'strahl', tick: 9 },   // Schaden je Strahl-Treffer (alle 0,4 s); ohne tick gilt der Wert aus klassen.js (Gift und Blut legen Stapel dazu)
      f: { form: 'schlund', weite: 32, r: 7, zug: 2.2, tick: 12, ausbruch: 95 },
    },
  },
  // Dunkle Blitze: trifft sofort, springt, lädt Gegner auf und betäubt (Plan: Claude Doc „Element Dunkle Blitze: Plan“, abgenommen 08.12.)
  dunkelblitz: {
    name: 'Dunkle Blitze',
    palette: ['#000000', '#08020f', '#2a0a66', '#8a50ff'],          // Plasma bei Einschlägen
    paletteKoerper: ['#000000', '#0a0216', '#3a1090', '#9a64ff'],
    paletteMarke: ['#0a0216', '#5a1ec4', '#a070ff', '#f0e6ff'],
    rauch: '#04020a', rauchTief: '#030108',
    rauchT: [0.008, 0.006, 0.012],
    rauchGlut: [0.16, 0.04, 0.42],
    funken: [2.8, 1.5, 6.5], glut: [1.6, 0.45, 4.2], funkenB: 0.02, ausbruchFunken: [3, 1.8, 6.5],
    leuchtspur: [3, 1.6, 6.5],
    linie: [2.2, 0.7, 4.5],
    licht: '#7a2cff', lichtHell: '#a070ff', lichtFunke: '#a070ff', lichtBlitz: '#8a4cff', lichtBlitzMitte: '#b48cff', lichtGrund: '#9a6cff',
    // Blitzlicht auf Boden und Körpern (Review 3.3): 35 % Richtung kaltes Weiß, Reichweite × 0,45, Spitze × 0,55; Violett bleibt Akzent
    lichtMisch: { farbe: '#e6e2ff', anteil: 0.35, weite: 0.45, spitze: 0.55 },
    kante: '#7a2cff', kanteHell: '#b484ff',
    puppeGlut: '#a070ff',
    fleck: '#5a1ec4', fleckRing: '#7a2cff',
    fleckHeiss: [0.55, 0.3, 1.0], fleckWeiss: [0.85, 0.78, 1.0],
    fleckRuss: [0.008, 0.007, 0.012], fleckRand: [0.05, 0.04, 0.065], fleckAsche: [0.24, 0.23, 0.27],
    schweif: '#5a20c0', schweifGrund: [0.008, 0.003, 0.022], bildrand: '#14042e',
    blitzKern: [2.2, 0.8, 5.6], blitzHuelle: '#07010f', blitzMitte: '#9a6cff', blitzHuelleDeck: 1.25, blitzHuelleWeich: 2.6, blitzDunkel: 1,   // schwarze Hülle kräftig und breiter (Rückmeldung 10.12.); blitzDunkel: nach dem Einschlag schwarze Mitte mit glühenden Rändern
    koerperGlut: [0.55, 0.25, 1.0], verkohlen: 0.35,
    einfrieren: {
      akzent: '#7a2cff', weite: [0.87, 0.963],
      blass: { nacht: '#59626c', tag: '#d9dee3' },
      heldLicht: '#7a2cff', heldKante: '#a9bdd4',
    },
    ton: { hoehe: 1.0, ersatz: { feuer: 'knistern' } },
    art: 'blitz',
    // Schaden 08.12. gesenkt wie beim Feuer (etwa 0,6×)
    zustand: { art: 'ladung', max: 3, halten: 4, ueberladung: { schaden: 10, betaeubung: 1.2, boss: 0.5, sprung: 4, schutz: 3 } },
    zauber: {
      kurz: { form: 'sofort', schaden: 11, weite: 26, abkling: 0.5, sprung: { n: 1, weite: 3, faktor: 0.4 } },
      lang: { form: 'kugelblitz', tempo: 9, weite: 24, zapp: { r: 2.2, alle: 0.25, schaden: 5 }, ende: { r: [2.5, 4.5], schaden: [20, 52] } },
      q: { form: 'gabel', schaden: 20, faktor: 0.65, stufen: 3, gabel: 2, sprung: 6, weite: 120, abkling: 15 },
      e: { form: 'sprung', weite: 16, schaden: 11, ende: { r: 2.5, schaden: 13, betaeubung: 0.6 }, abkling: 15 },
      r: { form: 'dauerstrahl', tick: 9, dauer: 2, dps: 12, sprung: { n: 2, weite: 5 } },
      // Rückschlag (Effekte-Paket 08.12., ersetzt Gewitter): 50 beim Ruck + 2 × 10 Nachschlag, alle betäubt
      f: { form: 'rueckschlag', weite: 32, r: 7, schaden: 70, nach: [0.18, 0.4], nachSchaden: 10, betaeubung: 2 },
    },
  },
  // Pesthauch: Gift und Gas. Trifft schwach, aber jeder Treffer legt Stapel an (bis 5), die in Welt-Zeit ticken; ab 3 Stapeln
  // ist der Gegner geschwächt. Gas liegt schwer am Boden, treibt langsam mit dem Wind und vergiftet, wer drinsteht.
  // Farben aus der Element-Ansicht (Effekte-Paket „Pesthauch“); Zahlen auf das Spiel gesenkt wie bei Feuer und Blitz.
  pesthauch: {
    name: 'Pesthauch',
    palette: ['#000000', '#0c1203', '#4a6a0c', '#c8e34a'],
    paletteKoerper: ['#000000', '#101804', '#5a7e10', '#d4ee5a'],
    glutStufen: [0.42, 0.95, 0.9, 1.5],                                    // schwarzgrün: nur die heißesten Stellen werden hell
    paletteMarke: ['#0c1203', '#3c5c0a', '#86b422', '#d4ee7a'],
    rauch: '#141c05', rauchTief: '#0c1203',
    rauchT: [0.03, 0.045, 0.007],
    rauchGlut: [0.22, 0.34, 0.02],
    gas: { farbe: [0.034, 0.042, 0.011], tag: [0.06, 0.068, 0.02], deck: 0.7, glut: 0.75 },          // Gasballen (Wolken, Dunst an Vergifteten)
    funken: [1.6, 2.6, 0.25], glut: [0.7, 1.3, 0.08], funkenB: 0.018, ausbruchFunken: [1.8, 2.8, 0.3],   // Tropfen und Fäden
    leuchtspur: [1.8, 2.8, 0.4],
    linie: [1.4, 2.4, 0.2],
    licht: '#8ac414', lichtHell: '#b4e03a', lichtFunke: '#b4e03a', lichtBlitz: '#9ad020', lichtBlitzMitte: '#c8f060', lichtGrund: '#a8d838',
    // Gas leuchtet kaum: Blitzlichter fahl (Anteil Richtung farbe), kürzer und schwächer, sonst werden Ziele und Boden gelbgrün angemalt
    lichtMisch: { farbe: '#dfe6cf', anteil: 0.4, weite: 0.7, spitze: 0.6 },
    kante: '#7aa810', kanteHell: '#c8f04a',
    puppeGlut: '#a8d838',
    fleck: '#5a7e10', fleckRing: '#7aa810',                            // Giftlache am Boden
    fleckHeiss: [0.45, 0.75, 0.05], fleckWeiss: [0.8, 1.0, 0.35],
    fleckRuss: [0.01, 0.013, 0.004], fleckRand: [0.035, 0.045, 0.012], fleckAsche: [0.16, 0.2, 0.05],
    schweif: '#5a8010', schweifGrund: [0.008, 0.016, 0.003], bildrand: '#0e1804',
    blitzKern: [1.6, 2.4, 0.3], blitzHuelle: '#0e1404', blitzMitte: '#c8f060',
    koerperGlut: [0.45, 0.8, 0.05], verkohlen: 0.5,                     // Vergiftete dunkeln nach (faulen), keine Kruste
    stapel: { voll: [1.45, 2.35, 0.22], leer: [0.05, 0.06, 0.04] },      // Stapel-Striche über dem Kopf
    einfrieren: {
      akzent: '#8ac414', weite: [0.87, 0.963],
      blass: { nacht: '#59626c', tag: '#d9dee3' },
      heldLicht: '#8ac414', heldKante: '#a9bdd4',
    },
    ton: { hoehe: 1.15, ersatz: { feuer: 'zisch' } },
    art: 'gift',
    // Zustand Gift (Mechanik in waffen.js, alles in Welt-Zeit): jeder Treffer +stapel (bis stapelMax). Je Stapel proStapel Schaden
    // je Sekunde (Tick alle tick s). Ohne neuen Stapel bleibt alles dauer s, danach fällt je Sekunde einer weg.
    // Ab schwaechung.ab Stapeln macht der Gegner schwaechung.schaden weniger Schaden. Stirbt er mit mindestens platzen.ab
    // Stapeln, platzt er zu einer kleinen Wolke (r m, dauer s, stapelJeS je Sekunde für jeden darin).
    // Rechnung: 5 Stapel = 10 Schaden/s; Links tippen hält etwa 18/s (Feuer etwa 20/s mit Fläche und Brand).
    zustand: { art: 'gift', stapelMax: 5, proStapel: 1.5, tick: 0.5, dauer: 4, schwaechung: { ab: 3, schaden: 0.2 }, platzen: { ab: 3, r: 2.5, dauer: 4, stapelJeS: 1 } },
    zauber: {
      // Links tippen: Giftspritzer, Geschoss im leichten Bogen, +1 Stapel
      kurz: { form: 'spritzer', tempo: 28, schaden: 6, stapel: 1, weite: 24, abkling: 0.5 },
      // Links halten: Gasbombe, wächst in der Hand (2 s), fliegt im Bogen, platzt zu einer Wolke, die mit dem Wind treibt
      lang: { form: 'gasbombe', tempo: 16, weite: 22, schaden: [8, 22], stapel: 1, wolke: { r: [3.5, 5.5], dauer: [3, 5], wind: 0.35, stapelJeS: 0.5 } },
      // Q Seuche: trifft ein Ziel (+stapel), dann springen seine Stapel als Schwaden auf bis zu ziele − 1 Nachbarn in sprung m
      // (weitergabe = Anteil der Stapel, mindestens 1)
      q: { form: 'seuche', schaden: 8, stapel: 2, ziele: 3, sprung: 5.5, weitergabe: 1.0, weite: 120, abkling: 14 },
      // E Faulnebel: Nebel quillt r m um den Helden (dauer s), +stapel beim Ausbruch, darin stapelJeS je Sekunde;
      // Gegner im Nebel verlieren den Helden blind s aus den Augen
      e: { form: 'faulnebel', r: 4.5, dauer: 4, stapel: 2, stapelJeS: 0.5, blind: 2, abkling: 16 },
      // R (Magier-Strahl aus klassen.js): jeder Strahl-Treffer +stapel
      r: { form: 'giftstrahl', stapel: 1 },
      // F Pestwolke: Wolke r m rollt über den Zielpunkt, alle darin sofort auf stapel (= voll), schaden beim Ausbruch,
      // Wolke bleibt dauer s, treibt mit wind m/s, stapelJeS je Sekunde
      f: { form: 'pestwolke', weite: 32, r: 7, dauer: 7, stapel: 5, schaden: 40, wind: 0.25, stapelJeS: 1 },
    },
  },
  // Schwarzwasser (Effekte-Paket 08.12., Runde 2 + Element-Pass): Wasser als Körper (wasser.js), tintenschwarz mit weißem Schaum.
  // Zustand durchnässt: langsamer, ein Stoß auf einen Nassen wirft ihn um. Namen sind Vorschläge.
  schwarzwasser: {
    name: 'Schwarzwasser',
    palette: ['#000000', '#03080b', '#1e2e36', '#c6d0d5'],
    paletteKoerper: ['#000000', '#04090c', '#24363f', '#cdd8dd'],
    paletteMarke: ['#03080b', '#2a3e48', '#8aa4b4', '#e4eef2'],
    rauch: '#0a1014', rauchTief: '#05080a',                         // kaum Dunst, nie grau
    rauchT: [0.02, 0.03, 0.035],
    rauchGlut: [0.04, 0.06, 0.07],
    wasser: { tief: '#010304', mitte: '#0c1a22', gischt: '#e4ecef', himmel: '#1a232c', himmelTag: '#56626a', kalt: '#5fa3ad' },   // kalt: Licht im dünnen Wasser am Kamm; wasser.js (wasserFarben)
    schaum: [0.86, 0.9, 0.92],                                      // weiße Schaumballen (fallen, kurz, nachts heller, nie grau)
    gischtDunst: [0.26, 0.3, 0.32],                                 // feiner Sprühnebel (sparsam)
    funken: [0.75, 0.86, 0.92], glut: [0.5, 0.6, 0.66], funkenB: 0.014, ausbruchFunken: [0.8, 0.9, 0.95],   // Tropfen, Klumpen
    leuchtspur: [0.8, 0.95, 1.05],
    railDicht: 0.7,                                                // Railgun als dichter Wasserstrahl statt Lichtstrahl
    linie: [0.7, 0.85, 0.95],
    licht: '#9fb8c8', lichtHell: '#c8dae4', lichtFunke: '#c8dae4', lichtBlitz: '#b4cad6', lichtBlitzMitte: '#dfeaf0', lichtGrund: '#8aa4b4',
    // Wasser leuchtet nicht: Blitzlichter fahl, kürzer und schwächer (wie Pesthauch)
    lichtMisch: { farbe: '#dfe6ea', anteil: 0.3, weite: 0.7, spitze: 0.6 },
    kante: '#76828a', kanteHell: '#b0bcc4',
    puppeGlut: '#8aa4b4',
    fleck: '#1a2a32', fleckRing: '#2a3e48',                         // Nässe am Boden: dunkler, glänzender Fleck
    fleckHeiss: [0.03, 0.045, 0.055], fleckWeiss: [0.16, 0.2, 0.22],
    fleckRuss: [0.004, 0.006, 0.008], fleckRand: [0.012, 0.016, 0.02], fleckAsche: [0.22, 0.26, 0.28],
    schweif: '#4a6070', bildrand: '#060a0d',
    blitzKern: [0.8, 1.0, 1.1], blitzHuelle: '#05080a', blitzMitte: '#c8dae4',
    koerperGlut: [0.1, 0.13, 0.15], verkohlen: 0.38,                // Nasse werden dunkler (ohne Kruste)
    einfrieren: {
      akzent: '#7d98a8', weite: [0.87, 0.963],
      blass: { nacht: '#59626c', tag: '#d9dee3' },
      heldLicht: '#4e6270', heldKante: '#a9bdd4',
    },
    ton: { hoehe: 1.0, ersatz: { feuer: 'woge', zisch: 'woge', puff: 'platsch' } },
    art: 'wasser',
    // durchnässt: dauer s lang langsamer (Anteil, Boss × boss); ein Stoß auf einen Nassen wirft ihn umwerfen s um
    zustand: { art: 'nass', dauer: 5, langsamer: 0.3, boss: 0.5, umwerfen: 1.2 },
    zauber: {
      // Links tippen: Peitsche, Strang knallt nach FLUT.peitsche (0,15 s) aufs Ziel, schiebt stoss m, macht nass
      kurz: { form: 'peitsche', schaden: 13, weite: 12, stoss: 1.2, abkling: 0.5 },
      // Links halten: Flutkugel im Bogen, Ringwelle r m läuft mit 7 m/s, schiebt bis stoss m (Nasse fallen um);
      // wen die Ringwelle erreicht (nicht der direkte Treffer): Anteil ring vom Schaden, nach außen weniger
      lang: { form: 'flutkugel', tempo: 18, weite: 22, schaden: [20, 55], r: [3.5, 6], stoss: 4, welle: 7, ring: 0.7 },
      // Q Sog: Strudel bei weite, zieht alle in r m in dauer s zur Mitte, dann Fontäne: schaden, hoch m hochgeworfen, nass
      q: { form: 'sog', weite: 120, r: 6, dauer: 1.4, schaden: 22, hoch: 1.1, abkling: 14 },
      // E Welle: Kegel kegel° vom Helden bis weite m in 1 s, schaden, schiebt stoss m, wirft immer um
      e: { form: 'welle', weite: 9, kegel: 70, hoehe: 2, schaden: 18, stoss: 4, abkling: 16 },
      // R (Magier-Strahl aus klassen.js): Wasserstrahl schiebt schub m/s, macht nass
      r: { form: 'wasserstrahl', tick: 8, schub: 3 },
      // F Sturzflut: Wand (bis 8 m hoch) wächst im Einfrieren hinter der Mitte (Abstand + 0,9 r), rollt beim Ruck in 1,25 s
      // bis 4 m vor den Helden (FLUT.sturz.r1); wen die Front erreicht: schaden, stoss m zum Helden, hoch m hochgeworfen, umwerfen s am Boden
      f: { form: 'sturzflut', weite: 32, r: 10, schaden: 90, stoss: 3, hoch: 1.4, umwerfen: 2 },
    },
  },
  grabeserde: {
    name: 'Grabeserde',
    palette: ['#000000', '#0c0805', '#3a2a1a', '#a88a66'],
    paletteKoerper: ['#000000', '#0e0906', '#40301e', '#b09070'],
    paletteMarke: ['#100a06', '#4a3424', '#8a6a48', '#d8c4a0'],
    rauch: '#0e0a07', rauchTief: '#070504',                         // kein grauer Rauch: Staub ist erdbraun und schwer
    rauchT: [0.03, 0.022, 0.016],
    rauchGlut: [0.02, 0.015, 0.01],
    erde: { stein: '#4a433a', steinDunkel: '#1a1612', erde: '#2a1d12', krume: '#4a3a2a', spalt: '#050302', nass: 0.55 },   // erde.js (erdeFarben)
    staub: [0.1, 0.07, 0.045], staubHell: [0.2, 0.14, 0.085],      // Staub (Ballen): normal / frisch aufgewirbelt, nie grau
    funken: [0.11, 0.08, 0.055], glut: [0.2, 0.15, 0.1], funkenB: 0.016, ausbruchFunken: [0.2, 0.15, 0.1],   // Krumen (Erde, Kies)
    kern: [2.2, 1.6, 1.0],                                          // Kontakt-Kern der Kit-Treffer (2–3 Bilder)
    leuchtspur: [0.5, 0.4, 0.3],
    railDicht: 0.8,                                                // Railgun als dichter Sandstrahl statt Lichtstrahl
    linie: [0.9, 0.7, 0.45],
    licht: '#a08060', lichtHell: '#c0a080', lichtFunke: '#c0a080', lichtBlitz: '#a08060', lichtBlitzMitte: '#d8c4a0', lichtGrund: '#8a6a48',
    // Erde leuchtet nicht: Blitzlichter fahl, kürzer und schwächer (wie Pesthauch und Schwarzwasser)
    lichtMisch: { farbe: '#e4ddd2', anteil: 0.35, weite: 0.6, spitze: 0.5 },
    kante: '#6a5440', kanteHell: '#a88a66',
    puppeGlut: '#8a6a48',
    fleck: '#2a1d12', fleckRing: '#3a2a1a',                         // aufgewühlte Erde
    fleckHeiss: [0.02, 0.015, 0.01], fleckWeiss: [0.06, 0.045, 0.03],
    fleckRuss: [0.02, 0.014, 0.009], fleckRand: [0.05, 0.035, 0.022], fleckAsche: [0.16, 0.13, 0.1],
    schweif: '#7a5a3a', schweifGrund: [0.009, 0.006, 0.004], schweifDeck: 1, bildrand: '#0c0805',   // Erde: dunkel und deckend, liest sich auch am Tag
    blitzKern: [0.9, 0.75, 0.55], blitzHuelle: '#0c0805', blitzMitte: '#d8c4a0',
    koerperGlut: [0.1, 0.075, 0.05], verkohlen: 0.42,               // Erschütterte: Erde haftet, Körper dunkler, Krumen rieseln
    einfrieren: {
      akzent: '#8a6a48', weite: [0.87, 0.963],
      blass: { nacht: '#59626c', tag: '#d9dee3' },
      heldLicht: '#5a4632', heldKante: '#b4aa9a',
    },
    ton: { hoehe: 0.9, ersatz: { feuer: 'geroell', zisch: 'geroell', puff: 'geroell' } },
    art: 'erde',
    // Erschüttert: dauer s lang nimmt der Gegner bonus mehr Schaden; ein schwerer Treffer (ab schwer) wirft ihn umwerfen s um (Boss × boss)
    zustand: { art: 'erschuettert', dauer: 6, bonus: 0.25, schwer: 25, umwerfen: 1.2, boss: 0.5 },
    zauber: {
      // Links tippen: Dreckwurf, schaden gilt für den ganzen Wurf (nicht je Stück), krumen Stücke streuen ±streuung° bis weite m (Schrot), Getroffene erschüttert, blenden s geblendet
      kurz: { form: 'dreckwurf', krumen: 7, schaden: 10, weite: 10, streuung: 12, blenden: 0.8, abkling: 0.45 },
      // Links halten: Felsbrocken wächst in der Hand, Bogenwurf mit tempo m/s, Aufschlag r m, rollt danach rollen m weiter (FELS.rollen), wirft um
      lang: { form: 'felsbrocken', tempo: 16, weite: 20, schaden: [24, 60], r: [2.5, 4], rollen: 5, umwerfen: 1.2 },
      // Q Spitzen: Linie bis weite m, breite m; wer darauf steht: schaden, hoch m angehoben (Zeit je Abstand: spitzenZeit)
      q: { form: 'spitzen', weite: 14, breite: 1.6, schaden: 28, hoch: 1.2, abkling: 8 },
      // E Erdwall: Platten im Bogen 3,4 m vor dem Helden, laenge m, hoehe m, stehen dauer s, halten Geschosse auf; zu Nahe: schaden, stoss m
      e: { form: 'erdwall', laenge: 5, hoehe: 2.2, dauer: 6, stoss: 1.5, schaden: 18, abkling: 12 },
      // R: Steinhagel (Fläche r m am Fadenkreuz bis weite m, dauer s, dps). Der Magier-Strahl aus klassen.js zeigt sonst Krumen und Steine
      r: { form: 'steinhagel', dauer: 2, weite: 14, r: 3, dps: 22 },
      // F Grabeinsturz: Steine heben sich im Einfrieren, beim Ruck Gruben unter allen in r m, gefangen s eingesunken (grabZeit in erdbild.js), Brocken regnen brocken s, schaden
      f: { form: 'grabeinsturz', weite: 32, r: 10, gefangen: 2, schaden: 105, brocken: 2 },
    },
  },
  // Blut (Entscheidung 10.12.): Ausbluten bis 5 Stapel, bei 5 platzt eine Blutfontäne; Lebensraub an Blutenden; Blutpreis: Fähigkeiten
  // kosten Leben statt Abklingzeit; Ulti Blutmond. Mechanik-Formen wie Feuer (art 'feuer'), Bild flüssig wie Schwarzwasser (bild 'wasser', blutbild.js).
  blut: {
    name: 'Blut',
    // Volumen-Feuer: Temperatur kühl → heiß (Glut, Körper, heiß, Kern)
    palette: ['#000000', '#140204', '#6a0812', '#b8142a'],
    paletteKoerper: ['#000000', '#1a0306', '#7e0a16', '#c81a2e'], // Flammen an Körpern, Wand, Ring
    paletteMarke: ['#2a0306', '#9e1c26', '#c8283a', '#ffc8d0'],   // kleine Kerben/Marken an Gegnern
    rauch: '#050304', rauchTief: '#030203',                        // Rauch im Volumen-Feuer (normal / große Explosion)
    rauchT: [0.03, 0.004, 0.006],                                  // Blutdunst (dunkelrot, nie grau)
    rauchGlut: [0.06, 0.004, 0.008],
    railRauch: [0.08, 0.005, 0.01],                                // Railgun-Nachdunst: dunkler Blutnebel statt glühender Rauch
    railKern: '#ff5058',                                           // Railgun-Kern: rot statt rosa
    blutBand: true,                                                // Durchschuss als Band wie beim Feuer statt Tropfenkette
    railDicht: 1,                                                  // Railgun-Strahl und Druckringe deckend und dunkel (Blut-Stil)
    // Bild wie Schwarzwasser (Flüssig-Körper, Tropfen, Lachen) in Blutfarben; Mechanik bleibt Blut (waffen.js blutArt)
    bild: 'wasser', blut: true,
    wasser: { tief: '#0c0002', mitte: '#570812', gischt: '#a41c2c', himmel: '#4e121c', himmelTag: '#5a2a30', licht: '#7a4a4e', kalt: '#8a1622', dicht: 1, tropfenHell: 0.6 },   // wasser.js (wasserFarben)
    schaum: [0.22, 0.012, 0.025],                                   // Klumpen statt Schaum (dunkel, zäh)
    gischtDunst: [0.1, 0.006, 0.012],
    funken: [0.3, 0.01, 0.025], glut: [0.16, 0.005, 0.014], funkenB: 0.02, ausbruchFunken: [0.5, 0.02, 0.05],   // Tropfen, Klumpen
    leuchtspur: [5, 0.35, 0.45],                                     // Geschoss-Spur (Muskete, Pistole)
    linie: [3.6, 0.15, 0.22],                                       // Ziellinien im Einfrieren
    // Blut leuchtet nicht: Blitzlichter dunkelrot, kürzer und schwächer
    lichtMisch: { farbe: '#c42234', anteil: 0.5, weite: 0.5, spitze: 0.22 },
    licht: '#a8182a', lichtHell: '#c42234', lichtFunke: '#d42a3c', lichtBlitz: '#b81e30', lichtBlitzMitte: '#e0344a', lichtGrund: '#c02a3a',
    kante: '#9e1c26', kanteHell: '#d4283a',                         // Kante an Gegnern/Held, harter Treffer
    puppeGlut: '#c42234',
    fleck: '#3a0509', fleckRing: '#5a0a12',                         // Blutlache am Boden: dunkel, glänzend
    fleckHeiss: [0.06, 0.004, 0.008], fleckWeiss: [0.2, 0.02, 0.03],
    fleckRuss: [0.03, 0.0015, 0.003], fleckRand: [0.05, 0.003, 0.006], fleckAsche: [0.06, 0.004, 0.007],   // am Tag rotbraun statt grau, nachts ohne Leuchten
    schweif: '#9e1c26', schweifGrund: [0.07, 0.003, 0.007], bildrand: '#3a0208',                        // Waffen-Schweif, Bildrand-Puls
    blitzKern: [3.4, 0.3, 0.36], blitzHuelle: '#5a060c', blitzMitte: '#ffffff',
    koerperGlut: [0.25, 0.01, 0.03], verkohlen: 0.45,               // Blutflecken an getroffenen Körpern (ohne Kruste)
    einfrieren: {
      akzent: '#9e1c26', weite: [0.87, 0.963],                      // diese Farbe bleibt im Einfrieren farbig, Rest wird grau
      blass: { nacht: '#59626c', tag: '#d9dee3' },                  // Himmel/Nebel im Einfrieren
      heldLicht: '#9e1c26', heldKante: '#a9bdd4',
    },
    ton: { hoehe: 0.8, ersatz: { feuer: 'woge', zisch: 'woge', puff: 'platsch' } },                                // Tonhöhe; ersatz: { feuer: 'frost' } tauscht Töne je Element
    art: 'feuer',                                                   // Effekt-Art für gemeinsame Teile (Ulti-Auftakt, Kranz im Einfrieren)
    // Mechanik: Zustand am Gegner und je Taste eine Form mit Zahlen. Spiel liest die Zahlen von hier (waffen.js).
    // Schaden 08.12. zweimal gesenkt (Kämpfer 70 Leben, Hauptmann 190: nichts tötet in zwei Treffern), Abklingzeiten etwa doppelt
    // Ausbluten: jeder Treffer des Helden ein Stapel (bis max), je Stapel proStapel Schaden je tick s, ohne neuen Stapel nach dauer s weg.
    // Bei max platzt eine Fontäne (fontaene Sofortschaden). raub: Anteil des Schadens an Blutenden, der heilt.
    // preis: Fähigkeiten kosten leben Leben, die Abklingzeit sinkt auf abkling (Anteil)
    zustand: { art: 'blutung', max: 5, tick: 1, proStapel: 1, dauer: 5, fontaene: 20, raub: 0.15, preis: { leben: 8, abkling: 0.3 } },
    zauber: {
      // Formen wie beim Feuer, Wirkung eigen (Wunsch 10.12.: Blut überall gleichwertig): Blutgeschoss, Blutball (lache s statt Brand:
      // wer in der Lache steht, kriegt je zustand.tick einen Stapel), Q Blutfaden (blut Stapel je Ziel), E Aderlass (heilJe Leben je Ziel)
      kurz: { form: 'geschoss', tempo: 36, schaden: 12, flaeche: { r: 1.2, schaden: 6 }, abkling: 0.5 },
      lang: { form: 'feuerball', tempo: 26, schaden: [10, 26], flaeche: { r: [3, 6], schaden: [8, 21] }, brand: [2.4, 3.6], lache: true },
      q: { form: 'kette', schaden: 18, faktor: 0.7, ziele: 3, sprung: 5.5, weite: 120, abkling: 14, blut: 2 },
      e: { form: 'ring', r: 4.5, schaden: 20, abfall: 0.4, abkling: 16, heilJe: 4 },
      // F Blutmond: alle in r m verlieren platzen Leben, Blutende dazu jeStapel je Stapel, der Held saugt saugen davon als Leben auf
      f: { form: 'blutmond', weite: 32, r: 15, platzen: 40, jeStapel: 9, saugen: 0.3 },
    },
  },
};

// ---------- Spiel: gerade aktives Element ----------
// Zum Testen in der Pause umschaltbar (später bei der Heldenerschaffung gewürfelt). trefferRGB: Aufleuchten getroffener
// Körper in der Kante des Elements (linear, hellster Kanal 0,7), damit Gegner, Puppen und Mitspieler es nicht fest eintragen.
export const AKTIV = { id: 'schwarzfeuer', E: ELEMENTE.schwarzfeuer, trefferRGB: [0.7, 0.1, 0.12] };
const linear = h => { const n = parseInt(h.slice(1), 16), k = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return [k(n >> 16 & 255), k(n >> 8 & 255), k(n & 255)]; };
export function elementAktiv(id) {
  if (!ELEMENTE[id]) id = 'schwarzfeuer';
  AKTIV.id = id; AKTIV.E = ELEMENTE[id];
  const c = linear(AKTIV.E.trefferFarbe ?? AKTIV.E.kante), m = Math.max(...c, 1e-3);
  AKTIV.trefferRGB = c.map(x => 0.55 * Math.max(x / m, 0.05));
  return AKTIV.E;
}
elementAktiv('schwarzfeuer');
