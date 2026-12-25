// Druckwellen der Bewegung (Reel 192): Landung aus großer Höhe drückt Staub, Laub und Erde flach nach außen, der Luft-Dash
// stößt einen Kranz aus Asche quer zur Flugrichtung weg, durch den die Figur bricht. Gerechnete Schwaden und Krumen aus dem
// Teilchen-Vorrat des Zauberbilds (kampf/bilderbuch.js): räumlich, von der Umgebung beleuchtet, keine flachen Kreise.
import * as T from 'drei';
import { STAUB } from './staub.js?v=n0.125';

const zw = (a, b) => a + Math.random() * (b - a), v3 = (x, y, z) => new T.Vector3(x, y, z);
const ASCHE = [0.3, 0.28, 0.26], LAUB = [[0.16, 0.07, 0.03], [0.1, 0.06, 0.035], [0.07, 0.05, 0.035]];

export class Druckwelle {
  constructor({ staerke = 1 } = {}) { this.bilder = null; this.staerke = staerke; }   // bilder: Zauberbild (start.js)
  vorwaermenEnde() {}

  // Landung aus großer Höhe: st 0..1 (Aufpralltempo)
  landung(p, st = 0.5) {
    const Z = this.bilder; if (!Z) return;
    const n = Math.round(16 + 12 * st), k = this.staerke;
    for (let i = 0; i < n; i++) {
      const a = (i + Math.random()) / n * 6.283, x = Math.cos(a), z = Math.sin(a), v = zw(4, 7) + 4 * st;
      Z.ballen.setzen({ p: v3(p.x + x * 0.3, p.y + 0.12, p.z + z * 0.3), v: v3(x * v, zw(0.2, 1), z * v), leben: zw(0.8, 1.5), groesse: [0.16, zw(0.5, 0.8) + 0.4 * st], deck: Math.min(0.7, 0.42 * k + 0.15 * st), farbe: STAUB, auftrieb: 0.25, luft: 3.6, ein: 0.04, boden: p.y });
    }
    for (let i = 0; i < 5; i++) Z.ballen.setzen({ p: v3(p.x, p.y + 0.15, p.z), v: v3(zw(-1, 1), zw(0.8, 1.8), zw(-1, 1)), leben: zw(0.8, 1.3), groesse: [0.15, zw(0.4, 0.6)], deck: 0.35 * k, farbe: STAUB, auftrieb: 0.2, luft: 2.5, boden: p.y });
    // aufgeworfenes Laub und Krumen
    const K = Z.erd?.krumen;
    if (K) for (let i = 0, m = Math.round(18 + 22 * st); i < m; i++) {
      const a = Math.random() * 6.283, v = zw(1.5, 5) * (0.7 + 0.5 * st);
      K.setzen({ p: v3(p.x + Math.cos(a) * 0.3, p.y + 0.05, p.z + Math.sin(a) * 0.3), v: v3(Math.cos(a) * v, zw(1.2, 3.6), Math.sin(a) * v), leben: zw(0.5, 1.1), farbe: LAUB[i % 3], breite: zw(0.012, 0.028), schwer: 0.9, luft: 1.6, streck: 0.012, boden: p.y });
    }
  }

  // Luft-Dash (d = waagerechte Einheitsrichtung): Kranz knapp vor der Brust, verweht, bevor die Kamera ihn erreicht
  dash(p, d) {
    const Z = this.bilder; if (!Z) return;
    const m = v3(p.x + d.x * 0.6, p.y + 1.05, p.z + d.z * 0.6), qx = -d.z, qz = d.x;
    for (let i = 0; i < 16; i++) {
      const a = (i + Math.random()) / 16 * 6.283, c = Math.cos(a), s = Math.sin(a), v = zw(3, 4.6);
      Z.ballen.setzen({ p: v3(m.x + qx * c * 0.3, m.y + s * 0.3, m.z + qz * c * 0.3), v: v3(qx * c * v - d.x * 1.2, s * v, qz * c * v - d.z * 1.2), leben: zw(0.25, 0.45), groesse: [0.1, zw(0.28, 0.42)], deck: 0.26 * this.staerke, farbe: ASCHE, auftrieb: 0, luft: 5, ein: 0.02 });
    }
  }
  bild() {}
}
