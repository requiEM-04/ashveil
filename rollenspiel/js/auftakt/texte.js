// Alle Texte des ersten Einstiegs an einer Stelle (Anmeldung, Vorspiel, Klasse, Element). ENTWURF nach der Weltgeschichte, noch nicht freigegeben.
// Wer etwas ändern will, ändert es hier: Der Ablauf (auftakt.js) liest nur.

// So kommt der Held zu seinem Element: 'waehlen' = der Spieler sucht es sich aus, 'wuerfeln' = das Irrlicht entscheidet (einmal, danach nur binden)
export const ELEMENT_WAHL_ART = 'waehlen';

// Vorspiel: Untertitel nach Sekunden im Film (die Töne dazu stehen in vorspiel.js)
export const VORSPIEL = {
  zeilen: [
    [0.9, 3.7, 'Vor fünfhundert Jahren betete ein Bischof zu den Engeln.'],
    [4.3, 6.1, 'Es waren keine.'],
    [6.9, 9.5, 'In den Karpaten riss die Erde auf.'],
    [10.0, 13.4, 'Sie hat sich nie wieder ganz geschlossen.'],
    [14.2, 17.9, 'Anno 1574. Roms Heer liegt vor der Stadt an der Elbfurt.'],
    [18.7, 21.9, 'Da geht im Kloster hinter dem Fluss ein Tor auf.'],
    [23.2, 26.4, 'Die Toten stehen auf.'],
    [27.4, 31.0, 'Der Schwarze Zirkel gießt ihnen neue Leiber.'],
    [31.9, 35.0, 'Und unten am Tor wartet etwas, das zuhört.'],
  ],
  ueberspringen: 'Überspringen', ansehen: 'Vorspiel ansehen',
};

export const FINDEN = ['Ein Irrlicht hat dich gefunden.', 'Wer bist du?'];

export const KLASSE = {
  titel: 'Wer bist du?', zeile: 'Noch trägst du kein Element.',
  weiter: 'Das bin ich',
  text: {
    krieger: 'Du stehst vorn, weil sonst keiner vorn steht.',
    schurke: 'Bis sie dich sehen, ist es vorbei.',
    schuetze: 'Eine Kugel, ein Atemzug, ein Gegner weniger.',
    magier: 'Das Buch hat dich gelesen, nicht umgekehrt.',
  },
};

export const ELEMENT = {
  titel: 'Was brennt in dir?', zeile: 'Das Irrlicht nimmt jede Gestalt an. Du behältst eine.',
  gewuerfelt: 'Das Irrlicht hat sich entschieden.',
  binden: 'Halten und binden', laedt: 'Das Irrlicht sammelt sich …', halten: 'Nicht loslassen …',
  fest: 'Mit Konto bleibt diese Wahl für immer.', frei: 'Als Gast kannst du später jederzeit wechseln.',
  text: {
    schwarzfeuer: 'Ein brennender Schwarm. Was er trifft, brennt weiter.',
    dunkelblitz: 'Schneller als der Blick. Er erstarrt zu Glas und betäubt.',
    pesthauch: 'Es eilt nicht. Es keimt, steckt an und wartet.',
    schwarzwasser: 'Es fällt nach oben und wirft um, was nass ist.',
    grabeserde: 'Langsam und schwer. Der härteste Schlag von allen.',
    blut: 'Kostet dich Leben und holt es sich doppelt zurück.',
  },
  meister: 'Das kannst du werden.', anfang: 'So fängst du an.',
};

export const ENDE = {
  vergangenheit: 'Vergangenheit erzählen', vergangenheitText: 'Ein paar Fragen am Spieltisch. Sie geben dir Vorteile und einen Namen.',
  aufbruch: 'Gleich aufbrechen', fertig: 'Fertig', nochmal: 'Noch einmal wählen',
  schonEiner: 'In deinem Konto wartet schon ein Held. Er bleibt.',
  gewechselt: 'Stufe, Ausrüstung und Feldzug gehen mit.',
};
