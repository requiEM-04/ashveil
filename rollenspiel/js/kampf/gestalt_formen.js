// Rabe und Glasscherbe als reine Zahlen, ohne three: gestalten.js (Kampf, WebGPU-Fassung) und menue/gestalten_buehne.js (Heldenbühne,
// klassische Fassung) bauen daraus ihre Geometrie.

// ---------- Rabe ----------
// Spannweite 2 (je Flügel 1), Schnabel +Z, Rücken +Y. fed: Lage entlang der Feder 0..1, Kennzahl, quer −1..1; fl: Seite, Lage am Flügel 0..1
export function rabenEcken() {
  const P = [], N = [], F = [], G = [], tri = (a, b, c, n, f, g) => { [a, b, c].forEach((x, i) => { P.push(...x); N.push(...(n[i].length ? n[i] : n)); F.push(...f[i]); G.push(...g[i]); }); };
  const kreuz = (a, b, c) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]); const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); };
  // Leib: Ringe von der Schnabelspitze zum Schwanz
  const R = [[0.47, -0.02, 0.003], [0.36, 0.0, 0.026], [0.33, 0.012, 0.055], [0.25, 0.02, 0.068], [0.16, 0.0, 0.07], [0.02, -0.015, 0.1], [-0.16, -0.01, 0.082], [-0.32, 0.01, 0.03]], M = 7;
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < M; j++) {
    const p = (k, l) => { const w = l / M * 6.2832, [z, y, r] = R[k]; return [Math.sin(w) * r, y + Math.cos(w) * r * 0.92, z]; }, n = (k, l) => { const w = l / M * 6.2832; return [Math.sin(w), Math.cos(w), 0]; };
    const a = p(i, j), b = p(i, j + 1), c = p(i + 1, j), d = p(i + 1, j + 1), f = [[0.05 + 0.04 * i, 0, 0], [0.05 + 0.04 * i, 0, 0], [0.09 + 0.04 * i, 0, 0]], g = [[0, 0], [0, 0], [0, 0]];
    tri(a, c, b, [n(i, j), n(i + 1, j), n(i, j + 1)], f, g); tri(b, c, d, [n(i, j + 1), n(i + 1, j), n(i + 1, j + 1)], f, g);
  }
  // Feder: von b in Richtung r, Länge l, Breite w, Fläche leicht gekippt; anteil: Lage am Flügel an der Wurzel und an der Spitze
  let nr = 0;
  const feder = (b, r, l, w, hoch, s, a0, a1) => {
    nr++; const lr = Math.hypot(...r), d = r.map(x => x / lr), q = [d[2], hoch * 0.35, -d[0]], lq = Math.hypot(...q), Q = q.map(x => x / lq), S = [[0, 0.55], [0.3, 0.95], [0.68, 1], [0.9, 0.62], [1, 0.08]];
    const pk = (i, k) => { const [v, br] = S[i]; return b.map((x, j) => x + d[j] * l * v + Q[j] * k * w * br * 0.5 + (j === 1 ? -0.03 * l * v * v * 4 * hoch : 0)); };
    for (let i = 0; i < S.length - 1; i++) {
      const A = pk(i, -1), B = pk(i, 1), C = pk(i + 1, -1), D = pk(i + 1, 1), n = kreuz(A, C, B), nn = n[1] < 0 ? n.map(x => -x) : n, f = (k, x) => [S[k][0], nr, x], g = k => [s, a0 + (a1 - a0) * S[k][0]];
      tri(A, C, B, nn, [f(i, -1), f(i + 1, -1), f(i, 1)], [g(i), g(i + 1), g(i)]); tri(B, C, D, nn, [f(i, 1), f(i + 1, -1), f(i + 1, 1)], [g(i), g(i + 1), g(i + 1)]);
    }
  };
  for (const s of [-1, 1]) {
    const O = [0.06, 0.03, 0.14], H = [0.42, 0.035, 0.21], E = [0.58, 0.03, 0.13], x = (a, b, u) => a.map((v, i) => (v + (b[i] - v) * u) * (i === 0 ? s : 1));
    for (let i = 0; i < 7; i++) { const u = i / 6, w = 0.12 + 1.15 * (1 - u), l = 0.36 + 0.2 * Math.sin((0.35 + 0.65 * u) * 2.2); feder(x(H, E, u), [s * Math.cos(w), 0, -Math.sin(w)], l, 0.092, 1 - i * 0.02, s, 0.42 + 0.16 * u, Math.min(1, 0.5 + 0.16 * u + l * Math.cos(w))); }   // Handschwingen: gefingert
    for (let i = 0; i < 7; i++) { const u = i / 6.5; feder(x(O, H, u), [s * 0.16 * u, 0, -1], 0.27 + 0.1 * u, 0.1, 0.9 + i * 0.02, s, 0.06 + 0.36 * u, 0.08 + 0.4 * u); }   // Armschwingen
    // Arm und Deckfedern: geschlossenes Band an der Vorderkante
    const B = [[O, 0.12, 0.05], [x(O, H, 0.5).map((v, i) => (i ? v : v * s)), 0.13, 0.24], [H, 0.13, 0.42], [E, 0.1, 0.58], [[0.72, 0.026, 0.05], 0.03, 0.72]];
    for (let i = 0; i < 4; i++) {
      const [p0, b0, a0] = B[i], [p1, b1, a1] = B[i + 1], v = (p, dz, dy) => [p[0] * s, p[1] + dy, p[2] + dz], A = v(p0, 0.035, 0), C = v(p1, 0.025, 0), D = v(p0, -b0, 0.012), E2 = v(p1, -b1, 0.012), f = [0.02, 50 + i, 0], h = [0.5, 50 + i, 0];
      tri(A, C, D, [0, 1, 0.2], [f, f, h], [[s, a0], [s, a1], [s, a0]]); tri(C, E2, D, [0, 1, 0], [f, h, h], [[s, a1], [s, a1], [s, a0]]);
    }
  }
  for (let i = 0; i < 5; i++) { const w = (i - 2) * 0.17; feder([Math.sin(w) * 0.03, 0.01 + 0.004 * Math.abs(i - 2), -0.24], [Math.sin(w), 0, -Math.cos(w)], 0.36 - 0.025 * Math.abs(i - 2), 0.085, 0.5, 0, 0, 0); }
  return { position: P, normal: N, fed: F, fl: G };
}

// ---------- Glasscherbe: Achse +Y, Länge 1 (−0,5 … 0,5), Dicke 1 ----------
export function scherbenEcken(saat) {
  const Z = i => { const x = Math.sin((i + 1) * 127.1 + saat * 311.7) * 43758.5453; return x - Math.floor(x); }, M = 5, R = [[-0.5, 0], [-0.34, 0.36], [0.27, 0.5], [0.5, 0]], P = [], N = [];
  const p = (k, j) => { j %= M; const w = (j + 0.25 * (Z(j) - 0.5)) / M * 6.2832, r = R[k][1] * (0.75 + 0.5 * Z(j + 7 * k)); return [Math.cos(w) * r, R[k][0] + (k === 1 || k === 2 ? (Z(j + 31 * k) - 0.5) * 0.16 : 0), Math.sin(w) * r]; };
  const tri = (a, b, c) => { const u = b.map((x, i) => x - a[i]), v = c.map((x, i) => x - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; for (const x of [a, b, c]) { P.push(...x); N.push(...n.map(y => y / l)); } };
  for (let j = 0; j < M; j++) { tri(p(0, j), p(1, j), p(1, j + 1)); tri(p(1, j), p(2, j), p(1, j + 1)); tri(p(1, j + 1), p(2, j), p(2, j + 1)); tri(p(2, j), p(3, j), p(2, j + 1)); }
  return { position: P, normal: N };
}
