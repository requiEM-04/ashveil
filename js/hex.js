// Hex-Raster: axiale Koordinaten (q, r), flache Oberkante.

export const NACHBARN = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

export const abstand = (aq, ar, bq, br) => (Math.abs(aq - bq) + Math.abs(aq + ar - bq - br) + Math.abs(ar - br)) / 2;

// Alle Felder bis Abstand n um die Mitte
export function spirale(n) {
  const out = [];
  for (let q = -n; q <= n; q++) {
    for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) out.push([q, r]);
  }
  return out;
}

// Zufall mit Zustand im Objekt (z.zs), damit ein Lauf immer gleich weiterläuft, auch nach dem Laden
export function zufall(z) {
  let t = z.zs = (z.zs + 0x6D2B79F5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Einfacher Zufallsgenerator für Dinge, die nur einmal gebraucht werden (Karte, Deko)
export function zufallVon(seed) {
  const s = { zs: seed >>> 0 };
  return () => zufall(s);
}

// Kleiner fester Hash für Deko (Grasbüschel, Steine), damit sie nicht flackert
export function hash(a, b, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
