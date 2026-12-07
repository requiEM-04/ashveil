// Einstellbare Werte für Bewegung, Sprung und Kamera. Die Regler-Tafel setzt sie später im Spiel,
// gespeichert im Browser unter 'ashveil.werte'. Einheiten: Meter, Sekunden, Grad.
export const STANDARD = {
  gehen: 1.7,            // m/s mit C
  laufen: 4.4,           // m/s normal
  rennen: 7.0,           // m/s mit Umschalt
  beschleunigung: 28,    // m/s² am Boden
  bremsen: 34,           // m/s² am Boden ohne Eingabe
  luftkontrolle: 0.35,   // Anteil der Beschleunigung in der Luft
  drehen: 13,            // wie schnell sich die Figur zur Laufrichtung dreht
  sprunghoehe: 1.2,      // m bei gehaltener Leertaste
  kurzsprung: 0.45,      // Anteil der Steiggeschwindigkeit, der beim frühen Loslassen bleibt
  schwerkraft: 26,       // m/s² beim Steigen
  fallfaktor: 1.55,      // so viel stärker zieht es beim Fallen
  maxfall: 34,           // m/s
  kojote: 0.12,          // s: Springen geht kurz nach dem Verlassen einer Kante noch
  puffer: 0.14,          // s: zu früh gedrückt zählt noch
  kamAbstand: 3.6,
  kamHoehe: 1.55,
  kamSchulter: 0.42,
  sichtfeld: 64,
  maus: 1.0,
  mausYUmkehren: false,
  breite: 0.88,          // Figurenbreite (bis die schlankere Statur aus Blender kommt)
};

const SCHLUESSEL = 'ashveil.werte';
export const W = { ...STANDARD };
try { Object.assign(W, JSON.parse(localStorage.getItem(SCHLUESSEL) || '{}')); } catch (e) { /* ohne Speicher */ }
for (const k of Object.keys(W)) if (!(k in STANDARD)) delete W[k];

export function speichern() {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(W)); } catch (e) { /* ohne Speicher */ }
}
export function zuruecksetzen() {
  Object.assign(W, STANDARD);
  speichern();
}
