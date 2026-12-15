// Gebackenes Rauschen für Böden (Lichtung, Insel 1 und alle, die es brauchen): einmal beim Laden gerechnet, danach eine Textur-Abfrage
// statt mehrerer Rausch-Funktionen je Bildpunkt
import * as T from 'drei';

// Boden-Rauschen einmal beim Laden in eine Textur backen (statt vier Rausch-Funktionen je Bildpunkt, Messung 13.12.: Boden-Shader
// kostete ~40 % der Bildzeit). Gleiche Gradienten, Glättung und Skalierung wie mx_fractal_noise_float, Gitter mit Umlauf,
// je Kanal eigene Periode: R grob (8 Zellen, 3 Oktaven), G mittel, B fein, A Korn (je 16 Zellen, 2 Oktaven); ~0,3 s bei 512²
export function bodenRauschen(n = 512) {
  const perm = new Uint8Array(512);
  let saat = 1574;
  const zufall = () => ((saat = (saat * 16807) % 2147483647) / 2147483647);
  const p0 = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [p0[i], p0[j]] = [p0[j], p0[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p0[i & 255];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const perlin = (x, y, z, P, s) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    const u = fade(fx), v = fade(fy), w = fade(fz);
    const xi = ((X % P) + P) % P, xj = (xi + 1) % P, yi = ((Y % P) + P) % P, yj = (yi + 1) % P, zi = (Z + s) & 255, zj = (Z + 1 + s) & 255;
    const h = (a, b, c) => perm[perm[perm[a] + b] + c];
    return 0.982 * lerp(
      lerp(lerp(grad(h(xi, yi, zi), fx, fy, fz), grad(h(xj, yi, zi), fx - 1, fy, fz), u), lerp(grad(h(xi, yj, zi), fx, fy - 1, fz), grad(h(xj, yj, zi), fx - 1, fy - 1, fz), u), v),
      lerp(lerp(grad(h(xi, yi, zj), fx, fy, fz - 1), grad(h(xj, yi, zj), fx - 1, fy, fz - 1), u), lerp(grad(h(xi, yj, zj), fx, fy - 1, fz - 1), grad(h(xj, yj, zj), fx - 1, fy - 1, fz - 1), u), v), w);
  };
  // je Kanal: Perioden (Gitterzellen je Kachel), Oktaven, z wie im alten Shader
  const KANAL = [[8, 3, 0.3], [16, 2, 2.1], [16, 2, 1.7], [16, 2, 0.9]];
  const daten = new Uint8Array(n * n * 4);
  for (let k = 0; k < 4; k++) {
    const [P, okt, z0] = KANAL[k];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let v = 0, amp = 1, f = 1;
      for (let o = 0; o < okt; o++) { v += amp * perlin(i / n * P * f, j / n * P * f, z0 * f, P * f, k * 61 + o * 17); amp *= 0.5; f *= 2; }
      daten[(j * n + i) * 4 + k] = Math.max(0, Math.min(255, Math.round((v / 2 + 0.5) * 255)));
    }
  }
  return daten;
}

let textur = null;
// Eine gemeinsame Textur für alle Karten (512², RGBA, Umlauf, Mipmaps)
export function rauschTextur() {
  if (textur) return textur;
  const n = 512;
  textur = new T.DataTexture(bodenRauschen(n), n, n);
  textur.wrapS = textur.wrapT = T.RepeatWrapping; textur.magFilter = T.LinearFilter; textur.minFilter = T.LinearMipmapLinearFilter;
  textur.generateMipmaps = true; textur.needsUpdate = true;
  return textur;
}
