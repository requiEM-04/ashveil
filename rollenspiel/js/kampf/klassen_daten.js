// Reine Daten der Klassen und Waffen (ohne Grafik-Module), damit auch das Hauptmenü sie lesen kann (Profil).
// klassen.js und heldenwahl.js reichen sie weiter.
export const KLASSEN = {
  krieger: { titel: 'Krieger', farbe: '#c4303b', rolle: 'Hält stand, stößt vor', waffen: ['schwert', 'hammer'], kit: ['sturmschritt', 'schildwall', 'herausfordern'], ulti: 'unbeugsam',
    zeichen: '<path d="M16 3v19M10 21h12M16 22v6M13.5 28h5M16 3l-2.2 3.6v15.4h4.4V6.6z"/>' },
  berserker: { titel: 'Berserker', farbe: '#d0662c', rolle: 'Ansturm und Raserei', waffen: ['hammer', 'schwert'], kit: ['ansturm', 'durchschlag', 'raserei'], ulti: 'wutausbruch',
    zeichen: '<path d="M8 27l12-12M17 6l9 9-4 2-7-7zM6 20l6 6"/><path d="M24 22c2 1 3 3 3 5M21 25c1 1 1 2 1 3"/>' },
  schurke: { titel: 'Schurke', farbe: '#7d8c94', rolle: 'Aus dem Schatten, Blutung', waffen: ['schwert', 'pistole'], kit: ['schattenschritt', 'tieferSchnitt', 'verbergen'], ulti: 'schattentanz',
    zeichen: '<path d="M6 26L22 6l3 3L9 26z"/><path d="M5 9c4-3 9-3 12 0M18 25c3 2 7 2 9-1"/>' },
  schuetze: { titel: 'Schütze', farbe: '#bfa168', rolle: 'Zielen, Streuen, Festnageln', waffen: ['muskete', 'pistole'], kit: ['gezielt', 'streuladung', 'festnageln'], ulti: 'feuerFrei',
    zeichen: '<circle cx="16" cy="16" r="9"/><circle cx="16" cy="16" r="2.4"/><path d="M16 3v6M16 23v6M3 16h6M23 16h6"/>' },
  heiler: { titel: 'Heiler', farbe: '#d9b25a', rolle: 'Heilt und stärkt sich selbst', waffen: ['buch', 'hammer'], kit: ['wundnaht', 'segen', 'schutzwort'], ulti: 'wiedergeburt',
    zeichen: '<path d="M13 5h6v8h8v6h-8v8h-6v-8H5v-6h8z"/>' },
  magier: { titel: 'Magier', farbe: '#2fb39a', rolle: 'Zauber des Elements', waffen: ['buch'], kit: ['element_q', 'element_e', 'strahl'], ulti: 'element',
    zeichen: '<path d="M16 9c-3-2.2-7-2.6-11-1.6v16c4-1 8-.6 11 1.6 3-2.2 7-2.6 11-1.6v-16c-4-1-8-.6-11 1.6zM16 9v16"/><path d="M21 4.5l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z"/>' },
  hexer: { titel: 'Hexer', farbe: '#8d47b0', rolle: 'Leben statt Abklingzeit, Flüche', waffen: ['buch'], kit: ['blutschuld', 'fluch', 'entfesselt'], ulti: 'pakt',
    zeichen: '<path d="M16 4c5 5 8 9 8 14a8 8 0 0 1-16 0c0-5 3-9 8-14z"/><path d="M12 19c1 2 3 3 5 2"/>' },
  anfuehrer: { titel: 'Anführer', farbe: '#9e1c26', rolle: 'Befehle, Zonen, Banner', waffen: ['schwert', 'pistole'], kit: ['sammeln', 'nochEinmal', 'feuerleitung'], ulti: 'banner',
    zeichen: '<path d="M8 29V4"/><path d="M8 5h16l-4 5 4 5H8"/>' },
  // zum Testen (nicht in der Heldenwahl): alle Waffen, Zauber wie beim Magier
  alle: { titel: 'Alle Waffen', farbe: '#a49d8e', rolle: 'zum Testen', test: true, waffen: ['schwert', 'hammer', 'pistole', 'muskete', 'buch'], kit: ['element_q', 'element_e', 'strahl'], ulti: 'element', zeichen: '<path d="M6 6h8v8H6zM18 6h8v8h-8zM6 18h8v8H6zM18 18h8v8h-8z"/>' },
};

export const WAFFEN_TEXT = {
  schwert: { titel: 'Schwert', text: 'Drei Hiebe, halten: Schlag von oben', zeichen: '<path d="M16 3v19M10 21h12M16 22v6M13.5 28h5M16 3l-2.2 3.6v15.4h4.4V6.6z"/>' },
  hammer: { titel: 'Hammer', text: 'Schwere Schläge, halten: Wuchtschlag', zeichen: '<path d="M16 12v17"/><path d="M7 5h18v8H7z"/>' },
  pistole: { titel: 'Pistole', text: 'Schnell, kurz, lädt rasch nach', zeichen: '<path d="M4 11h20v5H12l-2 9H6l2-9H4z"/><path d="M24 12h3"/>' },
  muskete: { titel: 'Muskete', text: 'Weit und hart, langes Nachladen', zeichen: '<path d="M2 15h22l5-2v4H14l-3 6H7l2-6H2z"/>' },
  buch: { titel: 'Zauberbuch', text: 'Zauber des Elements', zeichen: '<path d="M16 9c-3-2.2-7-2.6-11-1.6v16c4-1 8-.6 11 1.6 3-2.2 7-2.6 11-1.6v-16c-4-1-8-.6-11 1.6zM16 9v16"/>' },
};
