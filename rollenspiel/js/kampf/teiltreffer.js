// Große Gegner haben mehrere Trefferstellen (Leib, Herz, Knie, Flaschen). Ein Flächenzauber trifft sie alle, soll dem Gegner aber nur
// einmal Leben nehmen: Es zählt die Stelle mit dem höchsten Anteil. Jede Stelle verliert daneben weiter ihren eigenen Wert.
// Zauber und Blitze treffen die Stellen auch versetzt (Welle der Ulti, Kettenblitz): Solange jeweils eine noch nicht getroffene Stelle
// innerhalb von FOLGE Sekunden folgt, ist es derselbe Zauber. Derselbe Ort noch einmal ist immer ein neuer Treffer.
// Kugeln sind eigene Geschosse: nur gleicher Betrag im selben Bild gilt als ein Schuss.
const FOLGE = { zauber: 0.25, blitz: 0.25 };

// liefert, was vom Leben abgeht. merker = Objekt am Gegner (je Art die laufende Gruppe), uhr = seine Zeit in Sekunden
export function lebenEinmal(merker, stelle, n, art, leben, uhr) {
  const a = art || '', G = merker[a], betrag = a === 'schuss' ? Math.round(n) : 0;
  if (G && uhr - G.uhr <= (FOLGE[a] ?? 0) && G.betrag === betrag && !G.stellen.has(stelle)) {
    const mehr = Math.max(0, leben - G.leben);
    G.leben = Math.max(G.leben, leben); G.stellen.add(stelle); G.uhr = uhr;
    return mehr;
  }
  merker[a] = { uhr, betrag, leben, stellen: new Set([stelle]) };
  return leben;
}
