// Reine Daten der Klassen und Waffen (ohne Grafik-Module), damit auch das Hauptmenü sie lesen kann (Profil).
// klassen.js und heldenwahl.js reichen sie weiter.
// Entscheidung 10.12.: eine Waffe je Klasse, fünf Klassen. Pistole raus, Hexer vorerst raus (zu nah am Magier, Code bleibt in
// klassen.js), der Hammer ist die Axt des Berserkers (Modell bis zur eigenen Axt), der Schurke führt das Schwert als Säbel.
// Entscheidung 10.12. mittags: vier Klassen, zwei im Nahkampf (Krieger, Schurke), zwei auf Distanz (Schütze, Magier). Der Berserker
// ist vorerst raus wie der Hexer: Eintrag unten auskommentiert, Kit (ansturm, durchschlag, raserei, wutausbruch) bleibt in klassen.js.
// Ein gespeicherter Berserker gilt als kein Held, die Heldenerschaffung öffnet sich dann neu.
export const KLASSEN = {
  krieger: { titel: 'Krieger', farbe: '#c4303b', rolle: 'Hält stand, stößt vor', waffen: ['schwert'],
    schutz: 0.15,   // Rüstung: 15 % weniger Schaden (steht als Einziger dauernd vor dem Gegner)
    kit: ['sturmschritt', 'konter', 'sprungschlag'], ulti: 'unbeugsam',
    zeichen: '<path d="M16 3v19M10 21h12M16 22v6M13.5 28h5M16 3l-2.2 3.6v15.4h4.4V6.6z"/>' },
  // berserker: { titel: 'Berserker', farbe: '#d0662c', rolle: 'Ansturm und Raserei', waffen: ['hammer'], kit: ['ansturm', 'durchschlag', 'raserei'], ulti: 'wutausbruch',
  //   zeichen: '<path d="M8 27l12-12M17 6l9 9-4 2-7-7zM6 20l6 6"/><path d="M24 22c2 1 3 3 3 5M21 25c1 1 1 2 1 3"/>' },
  schurke: { titel: 'Schurke', farbe: '#7d8c94', rolle: 'Aus dem Schatten, Blutung', waffen: ['schwert'], waffeTitel: { schwert: 'Säbel' },
    lauf: 1.12, hieb: 1.2, ultiLaden: 1.5, schutz: 0.08,   // Säbel (Wunsch 10.12.): läuft 12 % schneller, Hiebe 20 % schneller, Ulti lädt 1,5-mal so schnell
    kit: ['schattenschritt', 'tieferSchnitt', 'verbergen'], ulti: 'schattentanz',
    zeichen: '<path d="M6 26L22 6l3 3L9 26z"/><path d="M5 9c4-3 9-3 12 0M18 25c3 2 7 2 9-1"/>' },
  schuetze: { titel: 'Schütze', farbe: '#bfa168', rolle: 'Zielen, Streuen, Festnageln', waffen: ['muskete'], kit: ['gezielt', 'streuladung', 'festnageln'], ulti: 'railgun',
    zeichen: '<circle cx="16" cy="16" r="9"/><circle cx="16" cy="16" r="2.4"/><path d="M16 3v6M16 23v6M3 16h6M23 16h6"/>' },
  magier: { titel: 'Magier', farbe: '#2fb39a', rolle: 'Zauber des Elements', waffen: ['buch'], kit: ['element_q', 'element_e', 'strahl'], ulti: 'element',
    zeichen: '<path d="M16 9c-3-2.2-7-2.6-11-1.6v16c4-1 8-.6 11 1.6 3-2.2 7-2.6 11-1.6v-16c-4-1-8-.6-11 1.6zM16 9v16"/><path d="M21 4.5l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z"/>' },
  // zum Testen (nicht in der Heldenwahl): alle Waffen, Zauber wie beim Magier
  alle: { titel: 'Alle Waffen', farbe: '#a49d8e', rolle: 'zum Testen', test: true, waffen: ['schwert', 'hammer', 'muskete', 'buch'], kit: ['element_q', 'element_e', 'strahl'], ulti: 'element', zeichen: '<path d="M6 6h8v8H6zM18 6h8v8h-8zM6 18h8v8H6zM18 18h8v8h-8z"/>' },
};

export const WAFFEN_TEXT = {
  schwert: { titel: 'Schwert', text: 'Drei Hiebe, halten: Rundschlag', zeichen: '<path d="M16 3v19M10 21h12M16 22v6M13.5 28h5M16 3l-2.2 3.6v15.4h4.4V6.6z"/>' },
  hammer: { titel: 'Axt', text: 'Schwere Schläge, halten: Wuchtschlag', zeichen: '<path d="M16 12v17"/><path d="M7 5h18v8H7z"/>' },
  pistole: { titel: 'Pistole', text: 'Schnell, kurz, lädt rasch nach', zeichen: '<path d="M4 11h20v5H12l-2 9H6l2-9H4z"/><path d="M24 12h3"/>' },
  muskete: { titel: 'Muskete', text: 'Weit und hart, langes Nachladen', zeichen: '<path d="M2 15h22l5-2v4H14l-3 6H7l2-6H2z"/>' },
  buch: { titel: 'Zauberbuch', text: 'Zauber des Elements', zeichen: '<path d="M16 9c-3-2.2-7-2.6-11-1.6v16c4-1 8-.6 11 1.6 3-2.2 7-2.6 11-1.6v-16c-4-1-8-.6-11 1.6zM16 9v16"/>' },
};
// Name der Waffe für eine Klasse (der Schurke nennt sein Schwert Säbel)
export const waffeTitel = (klasse, w) => KLASSEN[klasse]?.waffeTitel?.[w] || WAFFEN_TEXT[w]?.titel || w;
