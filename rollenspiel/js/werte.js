// Einstellbare Werte für Bewegung, Sprung und Kamera. Die Regler-Tafel setzt sie später im Spiel,
// gespeichert im Browser unter 'ashveil.werte'. Einheiten: Meter, Sekunden, Grad.
export const STANDARD = {
  gehen: 3.0,            // m/s mit X (Rückmeldung 10.12.: Colinis Regler-Werte, Bewegung alles auf Maximum)
  laufen: 7.0,           // m/s normal
  rennen: 11.0,          // m/s mit Umschalt
  rueckwaerts: 1.2,      // m/s rückwärts beim Zielen (Walk_Back passt zu 0,73 m/s)
  beschleunigung: 70,    // m/s² am Boden
  bremsen: 70,           // m/s² am Boden ohne Eingabe
  luftkontrolle: 1.0,    // Anteil der Beschleunigung in der Luft
  drehen: 30,            // wie schnell sich die Figur zur Laufrichtung dreht
  sprunghoehe: 2.15,     // m bei gehaltener Leertaste (Rückmeldung 10.12.)
  doppelsprung: 2.5,     // m, zweiter Sprung in der Luft (0 = aus; Colinis Regler-Wert 10.12.)
  luftdash: 7,           // m/s über dem Renntempo beim Luft-Dash (Umschalt in der Luft, 0 = aus)
  kurzsprung: 0.6,       // Anteil der Steiggeschwindigkeit, der beim frühen Loslassen bleibt
  schwerkraft: 17,       // m/s² beim Steigen
  fallfaktor: 1.3,       // so viel stärker zieht es beim Fallen
  maxfall: 34,           // m/s
  kojote: 0.14,          // s: Springen geht kurz nach dem Verlassen einer Kante noch
  puffer: 0.14,          // s: zu früh gedrückt zählt noch
  kamAbstand: 3.6,
  kamHoehe: 1.55,
  kamSchulter: 0.42,
  sichtfeld: 64,
  maus: 1.0,
  mausYUmkehren: false,
  breite: 1.0,           // Figurenbreite (die schlanke Statur aus Blender ist jetzt da)
};

const SCHLUESSEL = 'ashveil.werte';
// Stand der Standardwerte: ändern sie sich (neuer Sprung), gelten gespeicherte Bewegungswerte nicht mehr, Kamera und Maus bleiben
const STAND = 4;
const BLEIBEN = ['kamAbstand', 'kamHoehe', 'kamSchulter', 'sichtfeld', 'maus', 'mausYUmkehren'];
export const W = { ...STANDARD };
try {
  const alt = JSON.parse(localStorage.getItem(SCHLUESSEL) || '{}');
  if (alt._stand === STAND) Object.assign(W, alt);
  else for (const k of BLEIBEN) if (k in alt) W[k] = alt[k];
} catch (e) { /* ohne Speicher */ }
for (const k of Object.keys(W)) if (!(k in STANDARD)) delete W[k];

export function speichern() {
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify({ ...W, _stand: STAND })); } catch (e) { /* ohne Speicher */ }
}
export function zuruecksetzen() {
  Object.assign(W, STANDARD);
  speichern();
}
