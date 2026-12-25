// Wasserfäden um die Kugel von Schwarzwasser (Laden und Flug, wasserbild.js). Die Kugeln der anderen Elemente sind eigene Gestalten
// geworden (Rabe, Knospe, Herz: ideenwurf.js).
// Einbau (zauberbild.js): import { KUGELBILD } …; Object.assign(Zauberbild.prototype, …, KUGELBILD). Nicht gespiegelt.
import * as T from 'drei';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };

export const KUGELBILD = {
  // Wasser-Schwaden: n dünne Wasserfäden kreisen schräg um die Kugel (mitte(), radius()); mit zurueck() (Flug) als Wendel
  // nach hinten gezogen. Held-Zeit, endet mit h.weg (blendet in 0,12 s aus)
  _kugelSchwaden(mitte, radius, { n = 2, zurueck = null } = {}) {
    const S = Array.from({ length: n }, () => this.wasser.nimm('straenge')), h = { weg: false };
    for (const s of S) { s.U.fluss.value = -8; s.U.kante.value = 0.35; s.U.alpha.value = 0; s.U.von.value = 0; s.U.bis.value = 1; }
    const a1 = v3(), a2 = v3(), ach = v3();
    this.lauf((e, dt) => {
      if (h.weg && h.wegT == null) h.wegT = e.t;
      const zu = h.wegT != null ? Math.max(0, 1 - (e.t - h.wegT) / 0.12) : glatt(e.t / 0.25), M = mitte(), R = radius();
      S.forEach((s, i) => {
        const pts = [], w0 = e.t * (zurueck ? 9 : 5.5) + i * Math.PI;
        if (zurueck) {
          // Wendel: beginnt am Rand der Kugel, läuft 5 Radien nach hinten und wird enger
          const z = zurueck(); ach.set(-z.z, 0, z.x); if (ach.lengthSq() < 1e-6) ach.set(1, 0, 0); ach.normalize(); a2.crossVectors(z, ach).normalize();
          for (let k = 0; k <= 8; k++) { const v = k / 8, w = w0 - v * 7, rr = R * (1.15 - 0.6 * v); pts.push(M.clone().addScaledVector(z, R * (0.3 + 5 * v)).addScaledVector(ach, Math.cos(w) * rr).addScaledVector(a2, Math.sin(w) * rr)); }
        } else {
          // schräger Ring (je Faden andere Neigung), offen: drei Viertel des Umfangs
          const kipp = 0.55 + 0.5 * i, dreh = i * 1.9 + e.t * 0.7;
          a1.set(Math.cos(dreh), 0, Math.sin(dreh)); a2.set(-Math.sin(dreh) * Math.cos(kipp), Math.sin(kipp), Math.cos(dreh) * Math.cos(kipp));
          for (let k = 0; k <= 8; k++) { const v = k / 8, w = w0 + v * 4.7, rr = R * (1.3 + 0.12 * Math.sin(v * 9 + e.t * 4)); pts.push(M.clone().addScaledVector(a1, Math.cos(w) * rr).addScaledVector(a2, Math.sin(w) * rr)); }
        }
        s.form(pts, v => (0.002 + 0.009 * Math.pow(Math.sin(v * Math.PI), 0.7)) * Math.max(0.6, R / 0.2)); s.U.alpha.value = 0.75 * zu;
      });
      if (zu <= 0 && h.wegT != null) { S.forEach(s => this.wasser.gib(s)); return false; }
    });
    return h;
  },
};
