// Einstellbare Werte für Bewegung, Sprung und Kamera. Die Regler-Tafel setzt sie später im Spiel,
// gespeichert im Browser unter 'ashveil.werte'. Einheiten: Meter, Sekunden, Grad.
export const STANDARD = {
  gehen: 2.0,            // m/s mit X (Rückmeldung 13.12.: noch langsamer, vorher 2,4 / 5,6 / 8,8, davor 3 / 7 / 11)
  laufen: 4.6,           // m/s normal
  rennen: 7.2,           // m/s mit Umschalt
  rueckwaerts: 1.2,      // m/s rückwärts beim Zielen (Walk_Back passt zu 0,73 m/s)
  beschleunigung: 30,    // m/s² beim Anlaufen: die Figur hat Gewicht, voll im Lauf nach 0,2 s (vorher 70: aus dem Stand sofort)
  bremsen: 20,           // m/s² beim Loslassen: ein Bremsschritt, aus dem Lauf 0,5 m (vorher 70)
  wenden: 36,            // m/s² beim Richtungswechsel
  greifen: 70,           // m/s² im Kampf, in der Luft und wo es vorn hinuntergeht: dort zählt jeder Schritt
  wach: 0.7,             // 0..1: so weit gilt greifen auch beim Laufen, solange ein Gegner hinter dem Helden her ist
  luftkontrolle: 1.0,    // Anteil der Beschleunigung in der Luft
  drehen: 15,            // wie schnell sich die Figur zur Laufrichtung dreht (Feder, weicher Anfang; vorher 30, in einem Ruck)
  sprunghoehe: 2.15,     // m bei gehaltener Leertaste (Rückmeldung 10.12.)
  doppelsprung: 2.5,     // m, zweiter Sprung in der Luft (0 = aus; Regler-Wert 10.12.)
  luftdash: 6,           // m/s über dem Renntempo beim Luft-Dash (Umschalt in der Luft, 0 = aus)
  dashPause: 1.2,        // s: so lange nach einem Luft-Dash oder Slide kein neuer (Rückmeldung 13.12.: kleiner Cooldown)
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
const STAND = 7;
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
