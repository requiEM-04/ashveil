// Nebenprozess fürs Laden: entpackt die Bildblätter der Zauber und rechnet das 3D-Rauschen, damit das Ladebild nicht stockt.
// Läuft als Worker (bilderbuch.js: arbeit); wo es keinen gibt, ruft bilderbuch.js dieselben Funktionen direkt auf.

// Vier Kanäle liegen als vier Graubilder nebeneinander im Blatt (2 × 2), hier wieder zu RGBA zusammengesetzt.
// B, H: gewünschte Größe; ist die Datei größer, wird flächentreu verkleinert (jeder Kanal für sich, nichts läuft über den Rand)
export async function packen({ url, B, H }) {
  const r = await fetch(url); if (!r.ok) throw new Error(url.replace(/.*\//, '') + ' ' + r.status);
  const bild = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const W = bild.width, Z = bild.height, b = W >> 1, h = Z >> 1;
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, Z) : Object.assign(document.createElement('canvas'), { width: W, height: Z });
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bild, 0, 0); bild.close?.();
  const q = new Uint32Array(g.getImageData(0, 0, W, Z).data.buffer), z = new Uint32Array(b * h), U = h * W;
  for (let y = 0; y < h; y++) for (let x = 0, a = y * W, o = y * b; x < b; x++, a++, o++)
    z[o] = (q[a] & 255) | (q[a + b] & 255) << 8 | (q[a + U] & 255) << 16 | (q[a + U + b] & 255) << 24;
  const d = new Uint8Array(z.buffer);
  return b === B && h === H ? d : verkleinern(d, b, h, B, H);
}

// RGBA flächentreu von b × h auf B × H (erst längs, dann quer)
function verkleinern(d, b, h, B, H) {
  const anteile = (n, m) => {
    const s = n / m, k = Math.ceil(s) + 1, von = new Uint32Array(m), w = new Float32Array(m * k);
    for (let i = 0; i < m; i++) { const a = i * s, e = a + s; von[i] = Math.min(Math.floor(a), n - k); for (let j = 0; j < k; j++) { const p = von[i] + j; w[i * k + j] = Math.max(0, Math.min(e, p + 1) - Math.max(a, p)) / s; } }
    return { k, von, w };
  };
  const X = anteile(b, B), Y = anteile(h, H), t = new Float32Array(B * h * 4), z = new Uint8Array(B * H * 4);
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < B; x++, o += 4) for (let j = 0, a = (y * b + X.von[x]) * 4; j < X.k; j++, a += 4) {
    const w = X.w[x * X.k + j]; if (!w) continue;
    t[o] += d[a] * w; t[o + 1] += d[a + 1] * w; t[o + 2] += d[a + 2] * w; t[o + 3] += d[a + 3] * w;
  }
  const n = B * 4, zeile = new Float32Array(n);
  for (let y = 0; y < H; y++) {
    zeile.fill(0.5);
    for (let j = 0; j < Y.k; j++) { const w = Y.w[y * Y.k + j]; if (!w) continue; for (let i = 0, a = (Y.von[y] + j) * n; i < n; i++, a++) zeile[i] += t[a] * w; }
    z.set(zeile, y * n);
  }
  return z;
}

// kachelbares 3D-Rauschen (R: Perlin grob, G: Ballen (Worley), B: Perlin fein, A: Ballen fein)
export function rausch({ n }) {
  let s = 1234567;
  const zufall = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const perm = new Uint16Array(512); { const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
  const G = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const perlin = (x, y, z, P) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    const u = fade(fx), v = fade(fy), w = fade(fz);
    const g = (i, j, k, dx, dy, dz) => { const h = perm[perm[perm[((X + i) % P + P) % P] + ((Y + j) % P + P) % P] + ((Z + k) % P + P) % P] % 12; const q = G[h]; return q[0] * dx + q[1] * dy + q[2] * dz; };
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(g(0, 0, 0, fx, fy, fz), g(1, 0, 0, fx - 1, fy, fz), u), l(g(0, 1, 0, fx, fy - 1, fz), g(1, 1, 0, fx - 1, fy - 1, fz), u), v),
      l(l(g(0, 0, 1, fx, fy, fz - 1), g(1, 0, 1, fx - 1, fy, fz - 1), u), l(g(0, 1, 1, fx, fy - 1, fz - 1), g(1, 1, 1, fx - 1, fy - 1, fz - 1), u), v), w);
  };
  const punkte = {};
  const zellen = C => punkte[C] ??= Float32Array.from({ length: C * C * C * 3 }, zufall);
  const worley = (x, y, z, C) => {
    const pk = zellen(C), X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let best = 9;
    for (let k = -1; k <= 1; k++) { const zk = ((Z + k) % C + C) % C;
      for (let j = -1; j <= 1; j++) { const yj = ((Y + j) % C + C) % C;
        for (let i = -1; i <= 1; i++) {
          const o = ((((X + i) % C + C) % C) + yj * C + zk * C * C) * 3;
          const dx = X + i + pk[o] - x, dy = Y + j + pk[o + 1] - y, dz = Z + k + pk[o + 2] - z, d = dx * dx + dy * dy + dz * dz;
          if (d < best) best = d;
        } } }
    return 1 - Math.min(1, Math.sqrt(best) * 1.15);
  };
  const d = new Uint8Array(n * n * n * 4);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, w = z / n, o = (x + y * n + z * n * n) * 4;
    let r = 0; for (const [P, a] of [[4, 0.55], [8, 0.3], [16, 0.15]]) r += a * perlin(u * P, v * P, w * P, P);
    let g = 0; for (const [C, a] of [[4, 0.62], [8, 0.27], [16, 0.11]]) g += a * worley(u * C, v * C, w * C, C);
    let b = 0; for (const [P, a] of [[8, 0.55], [16, 0.3], [32, 0.15]]) b += a * perlin(u * P, v * P, w * P, P);
    const a4 = worley(u * 12, v * 12, w * 12, 12);
    d[o] = Math.max(0, Math.min(255, (r * 0.9 + 0.5) * 255)); d[o + 1] = g * 255; d[o + 2] = Math.max(0, Math.min(255, (b * 0.9 + 0.5) * 255)); d[o + 3] = a4 * 255;
  }
  return d;
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = async ({ data: { nr, art, ...o } }) => {
  try { const d = await { packen, rausch }[art](o); self.postMessage({ nr, d }, [d.buffer]); } catch (e) { self.postMessage({ nr, fehler: e.message }); }
};
