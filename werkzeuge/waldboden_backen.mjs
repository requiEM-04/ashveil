// Waldboden (Laubstreu) als Kachel backen: Farbe + Höhe, je 1024², nahtlos. Selbst gezeichnet (Canvas), keine fremden Bilder.
// Aufruf: node werkzeuge/waldboden_backen.mjs <Ordner>, dann PNG → JPG (Farbe q86, Höhe q88) nach rollenspiel/texturen/.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const aus = process.argv[2] || '/tmp/claude-0/werk/boden';
const b = await chromium.launch(); const page = await b.newPage();
const daten = await page.evaluate(() => {
  const S = 1024;
  let s = 1234567; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); const R = (a, b) => a + rnd() * (b - a);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const farbe = mk(), hoehe = mk(), g = farbe.getContext('2d'), h = hoehe.getContext('2d');
  // überall, wo eine Form über den Rand ragt, auch gegenüber zeichnen (nahtlos)
  const kachel = (x, y, r, f) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) f(x + dx, y + dy); };
  // Humus
  g.fillStyle = '#1b1510'; g.fillRect(0, 0, S, S); h.fillStyle = '#202020'; h.fillRect(0, 0, S, S);
  for (let i = 0; i < 3200; i++) { const x = R(0, S), y = R(0, S), r = R(4, 34), v = R(16, 40) | 0;
    kachel(x, y, r, (x, y) => { g.fillStyle = `rgba(${v + 6},${v},${v - 8},0.22)`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); h.fillStyle = `rgba(${v + 10},${v + 10},${v + 10},0.18)`; h.beginPath(); h.arc(x, y, r, 0, 7); h.fill(); }); }
  // Erdkrumen und kleine Steine
  for (let i = 0; i < 2600; i++) { const x = R(0, S), y = R(0, S), r = R(0.8, 3.2), v = R(30, 70) | 0;
    kachel(x, y, r, (x, y) => { g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); h.fillStyle = `rgb(${90 + v},${90 + v},${90 + v})`; h.beginPath(); h.arc(x, y, r, 0, 7); h.fill(); }); }
  // Nadeln (alte Fichtenstreu)
  const nadeln = n => { for (let i = 0; i < n; i++) { const x = R(0, S), y = R(0, S), w = R(0, 7), l = R(7, 16), v = R(0, 1);
    const fa = v < 0.5 ? `rgb(${R(70, 105) | 0},${R(44, 62) | 0},${R(22, 32) | 0})` : `rgb(${R(42, 60) | 0},${R(30, 40) | 0},${R(18, 26) | 0})`;
    kachel(x, y, l, (x, y) => { for (const [c, st] of [[g, fa], [h, `rgb(${R(120, 170) | 0},${R(120, 170) | 0},${R(120, 170) | 0})`]]) { c.strokeStyle = st; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(w) * l, y + Math.sin(w) * l); c.stroke(); } }); } };
  nadeln(2400);
  // Blätter: Eiche (gelappt) und Buche (oval), braun, rostrot, dunkel vermodert, wenige oliv
  const FARBEN = [[78, 48, 26], [96, 58, 28], [62, 38, 22], [110, 66, 30], [84, 40, 24], [52, 34, 22], [120, 74, 36], [70, 34, 26], [58, 56, 32], [44, 30, 20]];
  const blatt = (x, y, l, w, eiche, rgb, hv) => {
    const b = l * (eiche ? 0.42 : 0.33);
    const form = c => { c.beginPath(); c.moveTo(0, -l / 2);
      if (eiche) { for (let k = 0; k <= 8; k++) { const t = k / 8, yy = -l / 2 + t * l, br = b * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (0.75 + 0.25 * Math.cos(k * Math.PI)); c.lineTo(br, yy); } for (let k = 8; k >= 0; k--) { const t = k / 8, yy = -l / 2 + t * l, br = b * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (0.75 + 0.25 * Math.cos(k * Math.PI)); c.lineTo(-br, yy); } }
      else { c.quadraticCurveTo(b * 1.25, -l * 0.1, 0, l / 2); c.quadraticCurveTo(-b * 1.25, -l * 0.1, 0, -l / 2); }
      c.closePath(); };
    kachel(x, y, l, (x, y) => {
      g.save(); g.translate(x, y); g.rotate(w); form(g);
      const gr = g.createLinearGradient(-b, 0, b, 0), [r0, g0, b0] = rgb, d = R(0.75, 1.1);
      gr.addColorStop(0, `rgb(${r0 * d * 0.7 | 0},${g0 * d * 0.7 | 0},${b0 * d * 0.7 | 0})`); gr.addColorStop(0.5, `rgb(${r0 * d | 0},${g0 * d | 0},${b0 * d | 0})`); gr.addColorStop(1, `rgb(${r0 * d * 0.62 | 0},${g0 * d * 0.62 | 0},${b0 * d * 0.62 | 0})`);
      g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(15,10,6,0.55)'; g.lineWidth = 0.9; g.stroke();
      g.strokeStyle = `rgba(${r0 * 0.55 | 0},${g0 * 0.55 | 0},${b0 * 0.55 | 0},0.9)`; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, -l / 2); g.lineTo(0, l / 2 + 4); g.stroke();
      g.lineWidth = 0.6; for (let k = 1; k < 5; k++) { const yy = -l / 2 + k * l / 5; g.beginPath(); g.moveTo(0, yy + l * 0.06); g.lineTo(b * 0.7, yy - l * 0.04); g.moveTo(0, yy + l * 0.06); g.lineTo(-b * 0.7, yy - l * 0.04); g.stroke(); }
      // Löcher und Fraß bei manchen
      if (rnd() < 0.25) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(20,14,9,0.85)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(R(-b * 0.5, b * 0.5), R(-l * 0.35, l * 0.35), R(1, 3.5), 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; }
      g.restore();
      h.save(); h.translate(x, y); h.rotate(w); form(h); h.fillStyle = `rgb(${hv},${hv},${hv})`; h.fill(); h.strokeStyle = `rgb(${hv + 25},${hv + 25},${hv + 25})`; h.lineWidth = 1.2; h.beginPath(); h.moveTo(0, -l / 2); h.lineTo(0, l / 2 + 4); h.stroke(); h.restore();
    });
  };
  const N = 4200;
  for (let i = 0; i < N; i++) { const eiche = rnd() < 0.45, l = R(22, 46) * (eiche ? 1.05 : 0.9); blatt(R(0, S), R(0, S), l, R(0, 7), eiche, FARBEN[(rnd() * FARBEN.length) | 0], (70 + 150 * i / N) | 0); }
  nadeln(900);
  // Zweige
  for (let i = 0; i < 180; i++) { const x = R(0, S), y = R(0, S), w = R(0, 7), l = R(30, 110), d = R(1.5, 4.5);
    kachel(x, y, l, (x, y) => { for (const [c, st] of [[g, `rgb(${R(28, 46) | 0},${R(22, 34) | 0},${R(16, 24) | 0})`], [h, 'rgb(255,255,255)']]) { c.strokeStyle = st; c.lineCap = 'round'; c.lineWidth = d; c.beginPath(); c.moveTo(x, y); const mx = x + Math.cos(w) * l * 0.5 + R(-6, 6), my = y + Math.sin(w) * l * 0.5 + R(-6, 6); c.quadraticCurveTo(mx, my, x + Math.cos(w) * l, y + Math.sin(w) * l); c.stroke(); if (rnd() < 0.5) { c.lineWidth = d * 0.6; c.beginPath(); c.moveTo(mx, my); c.lineTo(mx + Math.cos(w + 0.7) * l * 0.3, my + Math.sin(w + 0.7) * l * 0.3); c.stroke(); } } }); }
  // Verwischen der Höhe ein wenig, dann beide als Bild
  const h2 = mk(), hh = h2.getContext('2d'); hh.filter = 'blur(1.2px)'; for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) hh.drawImage(hoehe, dx, dy);
  return { farbe: farbe.toDataURL('image/png'), hoehe: h2.toDataURL('image/png') };
});
const fs = await import('fs');
for (const k of ['farbe', 'hoehe']) fs.writeFileSync(`${aus}/waldboden_${k}.png`, Buffer.from(daten[k].split(',')[1], 'base64'));
await b.close();
console.log('ok');
