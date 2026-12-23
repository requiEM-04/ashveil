// Staub an den Füßen: harte Landung wirbelt einen flachen Kranz auf, der Doppelsprung stößt einen Hauch nach unten weg.
// Gerechnete Schwaden (kampf/bilderbuch.js) aus dem Teilchen-Vorrat des Zauberbilds statt eines flachen Rings.
import * as T from 'drei';

const zw = (a, b) => a + Math.random() * (b - a);
export const STAUB = [0.105, 0.088, 0.072];   // trockenes Laub und Erde, linear

export class Staub {
  constructor() { this.bilder = null; }   // bilder: Zauberbild (start.js), solange es fehlt, staubt nichts
  vorwaermenEnde() {}
  // p: Boden unter den Füßen, radius: so weit läuft der Kranz (m), staerke: Dichte
  ring(p, { radius = 1.2, dauer = 0.45, staerke = 0.55 } = {}) {
    const B = this.bilder?.ballen; if (!B) return;
    const n = Math.round(5 + 7 * radius);
    for (let i = 0; i < n; i++) {
      const a = (i + Math.random()) / n * 6.283, x = Math.cos(a), z = Math.sin(a), v = radius * zw(1.6, 2.6) / Math.max(0.3, dauer);
      B.setzen({ p: new T.Vector3(p.x + x * 0.18, p.y + 0.1, p.z + z * 0.18), v: new T.Vector3(x * v, zw(0.1, 0.5), z * v), leben: dauer * zw(1.3, 2.2), groesse: [0.1, zw(0.22, 0.34) * (0.6 + 0.4 * radius)],
        deck: Math.min(0.55, 0.1 + staerke * 0.6), farbe: STAUB, auftrieb: 0.15, luft: 4.5, ein: 0.05, boden: p.y });
    }
  }
  bild() {}
}
