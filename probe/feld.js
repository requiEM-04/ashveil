// Schlachtfeld: Schlammgelände mit Hexraster, Gräben, Stacheldraht, Ruinen und Nebel.
import * as T from './drei.js';
import { material, glut } from './ruestung.js';
import { statischBacken } from './backen.js';

export const SPALTEN = 7, REIHEN = 8, W = 2, H = Math.sqrt(3), R = W / Math.sqrt(3);
export function weltPos(c, r) { return [(c + (r & 1 ? 0.5 : 0) - (SPALTEN - 0.5) / 2) * W, (r - (REIHEN - 1) / 2) * H]; }
export function bankWelt(i) { return [(i - 3.5) * 1.95, (REIHEN - (REIHEN - 1) / 2) * H + 0.9]; }
const BX = 7.75, BZ = 7.35;             // halbe Ausdehnung des Rasters
const GRABEN_EIGEN = 8.7, GRABEN_FEIND = -9.6;
export const BODEN_BANK = -0.42;

// ---------- Zufall und Rauschen ----------
function zufall(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rauschen = new T.ImprovedNoise();
function fbm(x, z, o = 4) { let a = 0, f = 1, s = 0.5; for (let i = 0; i < o; i++) { a += rauschen.noise(x * f, z * f, 1.7 + i * 3.1) * s; f *= 2.03; s *= 0.5; } return a; }
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// periodisches Wertrauschen für kachelbare Texturen
function periodisch(n, perioden, seed) {
  const z = zufall(seed), out = new Float32Array(n * n);
  let amp = 1, summe = 0;
  for (const P of perioden) {
    const g = new Float32Array(P * P).map(() => z());
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x / n * P, fy = y / n * P, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[(iy % P) * P + ix % P], b = g[(iy % P) * P + (ix + 1) % P], c = g[((iy + 1) % P) * P + ix % P], d = g[((iy + 1) % P) * P + (ix + 1) % P];
      out[y * n + x] += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
    }
    summe += amp; amp *= 0.55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= summe;
  return out;
}

function erdTexturen(n = 512) {
  const h = periodisch(n, [4, 8, 16, 32, 64, 128], 7);
  const z = zufall(11);
  // Steinchen als kleine Hügel
  for (let k = 0; k < 900; k++) {
    const cx = z() * n, cy = z() * n, r = 1.5 + z() * 3.5;
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x, y) / r; if (d > 1) continue;
      const i = ((Math.floor(cy + y) + n) % n) * n + (Math.floor(cx + x) + n) % n;
      h[i] += (1 - d * d) * 0.07;
    }
  }
  const farbe = new Uint8ClampedArray(n * n * 4), normale = new Uint8ClampedArray(n * n * 4), rau = new Uint8ClampedArray(n * n * 4);
  const fein = periodisch(n, [64, 128, 256], 21);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, v = h[i];
    const l = h[y * n + (x + n - 1) % n], r = h[y * n + (x + 1) % n], o = h[((y + n - 1) % n) * n + x], u = h[((y + 1) % n) * n + x];
    const st = 7.5, nx = (l - r) * st, ny = (o - u) * st, nz = 1, len = Math.hypot(nx, ny, nz);
    normale.set([(nx / len * 0.5 + 0.5) * 255, (ny / len * 0.5 + 0.5) * 255, (nz / len * 0.5 + 0.5) * 255, 255], i * 4);
    const g = 168 + (v - 0.5) * 90 + (fein[i] - 0.5) * 50;
    farbe.set([g, g * 0.985, g * 0.96, 255], i * 4);
    const nass = v < 0.36 ? 0.78 : 0.96;
    rau.set([0, nass * 255, 0, 255], i * 4);
  }
  const tex = (daten, srgb) => {
    const t = new T.DataTexture(daten, n, n, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.needsUpdate = true; return t;
  };
  return { map: tex(farbe, true), normalMap: tex(normale), roughnessMap: tex(rau) };
}

// ---------- Höhenfeld ----------
const KRATER = [
  { x: -11.5, z: -2.5, r: 1.9, t: 0.9 }, { x: 11.8, z: 1.8, r: 2.3, t: 1.0 }, { x: -12.5, z: 4.5, r: 1.4, t: 0.7 },
  { x: 10.6, z: -5.2, r: 1.6, t: 0.8 }, { x: -9.4, z: -7.2, r: 1.2, t: 0.6 }, { x: 14.5, z: -1.5, r: 1.6, t: 0.7 }, { x: -15, z: 0.5, r: 2.2, t: 0.9 },
  { x: 5, z: -13, r: 1.8, t: 0.8 }, { x: -4, z: -14, r: 2.4, t: 0.9 },
];
export function hoehe(x, z) {
  const dx = Math.max(0, Math.abs(x) - BX), dz = Math.max(0, Math.abs(z) - BZ);
  const aussen = glatt(0, 1.6, Math.hypot(dx, dz));
  let h = (fbm(x * 0.16, z * 0.16) * 0.7 + fbm(x * 0.8, z * 0.8, 3) * 0.08) * aussen;
  for (const k of KRATER) {
    const d = Math.hypot(x - k.x, z - k.z) / k.r;
    if (d < 1) h -= k.t * (1 - d * d);
    h += k.t * 0.28 * Math.exp(-((d - 1.05) ** 2) / 0.05);
  }
  // eigener Graben: gerade hinter dem Raster, außen mit Zickzack
  {
    const zc = GRABEN_EIGEN + (Math.abs(x) > 9.5 ? Math.sin(x * 0.7) * 0.6 : 0);
    const d = Math.abs(z - zc), t = 1 - glatt(0.82, 1.05, d);
    h = h * (1 - t) + BODEN_BANK * t;
    h += 0.18 * Math.exp(-((z - (zc - 1.25)) ** 2) / 0.04) * (1 - aussen * 0.5) * (Math.abs(x) < 12 ? 1 : 0.5);
  }
  {
    const zc = GRABEN_FEIND + Math.sin(x * 0.42 + 1) * 0.7;
    const d = Math.abs(z - zc), t = 1 - glatt(0.75, 1.0, d);
    h = h * (1 - t) - 0.78 * t;
  }
  return h;
}
function grabenZ(seite, x) { return seite > 0 ? GRABEN_EIGEN + (Math.abs(x) > 9.5 ? Math.sin(x * 0.7) * 0.6 : 0) : GRABEN_FEIND + Math.sin(x * 0.42 + 1) * 0.7; }

// ---------- Einzelteile ----------
function m3(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
  const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  if (s) Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s);
  o.castShadow = true; o.receiveShadow = true; return o;
}
function instanzen(geo, mat, matrizen) {
  const im = new T.InstancedMesh(geo, mat, matrizen.length);
  matrizen.forEach((m, i) => im.setMatrixAt(i, m));
  im.castShadow = true; im.receiveShadow = true; return im;
}
const MT = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));

const MAT = {};
function mats() {
  if (MAT.holz) return MAT;
  const st = (c, r = 0.9, m = 0, extra = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, flatShading: true, ...extra });
  Object.assign(MAT, {
    holz: st('#3d3127'), holzHell: st('#433a30'), sack: st('#615a4d'), stein: st('#57554f', 0.95), steinDunkel: st('#45433e', 0.95),
    draht: st('#2c2a27', 0.5, 0.6), rinde: st('#2c2925', 1), eisen: st('#3a3936', 0.55, 0.7), knochen: st('#bdb5a3', 0.8), tuch: st('#3a1d17', 0.95, 0, { side: T.DoubleSide }),
    tuchAsche: st('#2b2725', 0.95, 0, { side: T.DoubleSide }),
  });
  return MAT;
}

function sandsaecke(punkte, rnd) {
  const geo = new T.SphereGeometry(1, 10, 6);
  { const q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const f = v => Math.sign(v) * Math.pow(Math.abs(v), 0.4); q.setXYZ(i, f(q.getX(i)), f(q.getY(i)) * 0.9, f(q.getZ(i))); } geo.computeVertexNormals(); }
  geo.scale(0.27, 0.1, 0.15);
  const ms = [];
  for (const [x, y, z, ry, lagen] of punkte) for (let l = 0; l < lagen; l++) {
    const v = (l % 2) * 0.3;
    ms.push(MT(x + Math.cos(ry) * v + (rnd() - 0.5) * 0.06, y + 0.1 + l * 0.2, z - Math.sin(ry) * v + (rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.15, ry + (rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.12, 1, 1 + rnd() * 0.25, 1));
  }
  return instanzen(geo, mats().sack, ms);
}

function stacheldraht(gr, a, b, rnd) {
  const M = mats();
  const len = a.distanceTo(b), richt = b.clone().sub(a).normalize(), quer = new T.Vector3(-richt.z, 0, richt.x);
  const pfosten = Math.max(2, Math.round(len / 1.7) + 1);
  for (let i = 0; i < pfosten; i++) {
    const p = a.clone().lerp(b, i / (pfosten - 1)); p.y = hoehe(p.x, p.z);
    for (const s of [-1, 1]) { const o = m3(new T.CylinderGeometry(0.025, 0.03, 0.85, 5), M.holz, p.x + quer.x * s * 0.1, p.y + 0.33, p.z + quer.z * s * 0.1); o.rotation.set(quer.z * s * 0.45, 0, -quer.x * s * 0.45); gr.add(o); }
  }
  const pts = [], windungen = len * 3.2;
  for (let i = 0; i <= windungen * 10; i++) {
    const t = i / (windungen * 10), w = t * windungen * Math.PI * 2;
    const p = a.clone().lerp(b, t);
    const r = 0.2 + Math.sin(t * 40) * 0.015;
    p.addScaledVector(quer, Math.cos(w) * r); p.y = hoehe(p.x, p.z) + 0.24 + Math.sin(w) * r;
    p.x += (rnd() - 0.5) * 0.02; p.z += (rnd() - 0.5) * 0.02;
    pts.push(p);
  }
  const t = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length, 0.008, 3), M.draht); t.castShadow = true;
  gr.add(t);
}

function toterBaum(x, z, h, rnd) {
  const geos = [];
  const ast = (start, richt, laenge, dicke, tiefe) => {
    const ende = start.clone().addScaledVector(richt, laenge);
    const g = new T.CylinderGeometry(dicke * 0.62, dicke, laenge, 5); g.translate(0, laenge / 2, 0);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), richt)); g.translate(start.x, start.y, start.z);
    geos.push(g);
    if (tiefe <= 0 || dicke < 0.025) return;
    const n = tiefe > 2 ? 2 : 2 + (rnd() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const r2 = richt.clone().add(new T.Vector3((rnd() - 0.5) * 1.5, 0.15 + rnd() * 0.5, (rnd() - 0.5) * 1.5)).normalize();
      ast(ende.clone(), r2, laenge * (0.55 + rnd() * 0.2), dicke * 0.6, tiefe - 1);
    }
    if (rnd() < 0.6) ast(ende.clone(), richt.clone().add(new T.Vector3((rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4)).normalize(), laenge * 0.7, dicke * 0.7, tiefe - 1);
  };
  ast(new T.Vector3(0, -0.2, 0), new T.Vector3((rnd() - 0.5) * 0.25, 1, (rnd() - 0.5) * 0.25).normalize(), h * 0.45, 0.14 + h * 0.02, 4);
  const geo = T.mergeGeometries(geos.map(g => g.toNonIndexed()));
  geo.computeVertexNormals();
  const o = m3(geo, mats().rinde, x, hoehe(x, z), z);
  return o;
}

function ruine(x, z, ry, rnd) {
  const g = new T.Group(); g.position.set(x, hoehe(x, z) - 0.1, z); g.rotation.y = ry;
  const M = mats();
  const stein = new T.BoxGeometry(0.42, 0.24, 0.36);
  const ms = [];
  const breite = 9, hoeheMax = [5, 7, 9, 8, 6, 3, 2, 4, 1];
  for (let i = 0; i < breite; i++) {
    const hm = hoeheMax[i] + Math.floor(rnd() * 2);
    for (let j = 0; j < hm; j++) {
      if (i > 2 && i < 5 && j > 2 && j < 7) continue; // Fensteröffnung
      ms.push(MT(i * 0.44 - breite * 0.22 + (j % 2) * 0.2, 0.12 + j * 0.245, (rnd() - 0.5) * 0.05, 0, (rnd() - 0.5) * 0.06, 0, 1, 1, 1 + rnd() * 0.1));
    }
  }
  g.add(instanzen(stein, M.stein, ms));
  // Spitzbogen über dem Fenster
  const bogen = new T.TorusGeometry(0.5, 0.11, 4, 8, Math.PI);
  g.add(m3(bogen, M.steinDunkel, 1.76 - breite * 0.22 + 0.1, 1.7, 0, 0, 0, 0, [0.95, 1.25, 1.6]));
  // Trümmer
  const tr = [];
  for (let k = 0; k < 16; k++) tr.push(MT((rnd() - 0.5) * 4.5, 0.08, 0.5 + rnd() * 1.4, rnd() * 3, rnd() * 3, rnd() * 3, 0.8 + rnd() * 0.6, 0.8 + rnd() * 0.5, 0.8 + rnd() * 0.6));
  g.add(instanzen(stein, M.steinDunkel, tr));
  return g;
}

function kreuz(x, z, rnd, helm) {
  const M = mats();
  const g = new T.Group(); g.position.set(x, hoehe(x, z), z); g.rotation.set((rnd() - 0.5) * 0.3, rnd() * 3, (rnd() - 0.5) * 0.35);
  g.add(m3(new T.BoxGeometry(0.07, 1.0, 0.06), M.holz, 0, 0.4, 0));
  g.add(m3(new T.BoxGeometry(0.45, 0.07, 0.06), M.holz, 0, 0.66, 0));
  if (helm) g.add(m3(new T.SphereGeometry(0.15, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), M.eisen, 0, 0.88, 0, 0.3, 0, 0, [1, 0.7, 1.1]), m3(new T.CylinderGeometry(0.23, 0.24, 0.015, 12), M.eisen, 0, 0.88, 0, 0.3, 0, 0));
  return g;
}

function feuerkorb(x, y, z, mitLicht = true) {
  const M = mats();
  const g = new T.Group(); g.position.set(x, y, z);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.add(m3(new T.CylinderGeometry(0.02, 0.02, 0.9, 4), M.eisen, Math.cos(a) * 0.14, 0.42, Math.sin(a) * 0.14, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3)); }
  g.add(m3(new T.CylinderGeometry(0.24, 0.14, 0.2, 8, 1, true), new T.MeshStandardMaterial({ color: '#2b2926', roughness: 0.6, metalness: 0.6, side: T.DoubleSide, flatShading: true }), 0, 0.92, 0));
  g.add(m3(new T.SphereGeometry(0.2, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), glut('#ff5a14', 2.2), 0, 0.92, 0, 0, 0, 0, [1, 0.5, 1]));
  for (let i = 0; i < 4; i++) { const f = m3(new T.ConeGeometry(0.08 + i * 0.015, 0.35 - i * 0.04, 5), glut(i % 2 ? '#ffb15a' : '#ff6a1c', 3.5), Math.cos(i * 2) * 0.06, 1.12, Math.sin(i * 2) * 0.06, 0, i, 0); f.castShadow = false; f.userData.flamme = true; g.add(f); }
  if (mitLicht) { const l = new T.PointLight('#ff8a3c', 14, 7, 1.6); l.position.set(0, 1.35, 0); g.add(l); g.userData.licht = l; }
  return g;
}

function banner(x, z, mat, rnd) {
  const M = mats();
  const g = new T.Group(); g.position.set(x, hoehe(x, z), z); g.rotation.z = (rnd() - 0.5) * 0.15;
  g.add(m3(new T.CylinderGeometry(0.035, 0.045, 3.4, 6), M.holz, 0, 1.6, 0));
  g.add(m3(new T.BoxGeometry(1.1, 0.06, 0.06), M.holz, 0, 3.15, 0));
  const tuch = new T.PlaneGeometry(1.0, 1.7, 6, 10), p = tuch.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), py = p.getY(i);
    p.setZ(i, Math.sin(px * 4 + py * 2) * 0.06 + (py < 0 ? py * py * 0.05 : 0));
    if (py < -0.6) p.setY(i, py + Math.abs(Math.sin(px * 13)) * 0.35); // ausgefranst
  }
  tuch.computeVertexNormals();
  g.add(m3(tuch, mat, 0, 2.28, 0.04));
  g.add(m3(new T.TorusGeometry(0.18, 0.03, 4, 10), M.knochen, 0, 2.45, 0.09));
  g.add(m3(new T.ConeGeometry(0.05, 0.18, 4), M.eisen, 0, 3.4, 0));
  return g;
}

function nebelTextur() {
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), img = g.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - n / 2, y - n / 2) / (n / 2);
    const v = Math.max(0, 1 - d) ** 1.6 * (0.6 + 0.4 * (rauschen.noise(x * 0.05, y * 0.05, 3) * 0.5 + 0.5));
    img.data.set([255, 255, 255, v * 255], (y * n + x) * 4);
  }
  g.putImageData(img, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

function rasterTextur() {
  const px = 2048, sx = (BX + 0.4) * 2, sz = (BZ + 0.4) * 2, k = px / sx;
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(sz * k);
  const g = c.getContext('2d');
  for (let r = 0; r < REIHEN; r++) for (let cc = 0; cc < SPALTEN; cc++) {
    const [x, z] = weltPos(cc, r), mx = (x + sx / 2) * k, mz = (z + sz / 2) * k, rr = R * 0.94 * k;
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(mx + Math.cos(a) * rr, mz + Math.sin(a) * rr); }
    g.closePath();
    g.fillStyle = r >= 4 ? 'rgba(214,204,182,0.035)' : 'rgba(0,0,0,0.04)'; g.fill();
    g.lineWidth = 3; g.strokeStyle = r >= 4 ? 'rgba(222,212,190,0.26)' : 'rgba(200,180,160,0.18)'; g.stroke();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return { t, sx, sz };
}

function umgebung(renderer) {
  const s = new T.Scene();
  const geo = new T.SphereGeometry(50, 32, 16);
  const farben = [], p = geo.attributes.position;
  const oben = new T.Color('#8f979d'), mitte = new T.Color('#4a4f52'), unten = new T.Color('#1e1c1a');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 50; const c = y > 0 ? mitte.clone().lerp(oben, Math.pow(y, 0.6)) : mitte.clone().lerp(unten, Math.min(1, -y * 4)); farben.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new T.Float32BufferAttribute(farben, 3));
  s.add(new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
  const pm = new T.PMREMGenerator(renderer);
  return pm.fromScene(s, 0.02).texture;
}

// ---------- Aufbau ----------
export function feldBauen(renderer, szene) {
  const rnd = zufall(4242);
  const M = mats();
  const gr = new T.Group(); szene.add(gr);
  szene.environment = umgebung(renderer); szene.environmentIntensity = 0.55;
  szene.background = new T.Color('#1d2023');
  szene.fog = new T.Fog('#1f2326', 27, 58);

  // Gelände
  const G = 72, N = 220;
  const geo = new T.PlaneGeometry(G, G, N, N); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, farben = new Float32Array(p.count * 3);
  const schlamm = new T.Color('#4a4235'), nass = new T.Color('#2d2923'), trocken = new T.Color('#625849'), moos = new T.Color('#45483a'), brett = new T.Color('#595144');
  const c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = hoehe(x, z);
    p.setY(i, h);
    const innen = Math.abs(x) < BX + 0.2 && Math.abs(z) < BZ + 0.2;
    c.copy(innen ? brett : schlamm);
    const v = fbm(x * 0.35 + 9, z * 0.35, 3);
    c.lerp(v > 0 ? trocken : nass, Math.min(1, Math.abs(v) * (innen ? 0.6 : 1.4)));
    const mo = fbm(x * 0.22 - 4, z * 0.22 + 7, 3);
    if (mo > 0.12) c.lerp(moos, Math.min(0.7, (mo - 0.12) * 3));
    if (h < -0.2) c.lerp(nass, Math.min(1, (-h - 0.2) * 2));
    farben.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(farben, 3));
  geo.computeVertexNormals();
  const tex = erdTexturen();
  for (const t of Object.values(tex)) t.repeat.set(G / 2.2, G / 2.2);
  const erde = new T.MeshStandardMaterial({ vertexColors: true, map: tex.map, normalMap: tex.normalMap, normalScale: new T.Vector2(1.1, 1.1), roughnessMap: tex.roughnessMap, roughness: 1 });
  const gelaende = new T.Mesh(geo, erde); gelaende.receiveShadow = true; gr.add(gelaende);
  const sockelErde = new T.MeshStandardMaterial({ color: '#4a4236', map: tex.map, normalMap: tex.normalMap, roughness: 1 });

  // Wasser in Senken
  const wasser = new T.Mesh(new T.PlaneGeometry(G, G), new T.MeshStandardMaterial({ color: '#15191b', roughness: 0.06, metalness: 0.35, envMapIntensity: 1.2 }));
  wasser.userData.bleibt = true; wasser.rotation.x = -Math.PI / 2; wasser.position.y = -0.5; wasser.receiveShadow = true; gr.add(wasser);

  // Hexraster als Kreidelinien
  const { t: rt, sx, sz } = rasterTextur();
  const raster = new T.Mesh(new T.PlaneGeometry(sx, sz), new T.MeshStandardMaterial({ map: rt, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
  raster.rotation.x = -Math.PI / 2; raster.position.y = 0.01; raster.receiveShadow = true; gr.add(raster);

  // eigener Graben: Bretterwände, Lattenrost, Brustwehr
  const bretter = [], latten = [], pfosten = [];
  for (let x = -12; x <= 12; x += 0.21) {
    for (const seite of [-1, 1]) {
      const zc = grabenZ(1, x), zw = zc + seite * 0.86;
      bretter.push(MT(x, BODEN_BANK + 0.22, zw, seite * 0.12 + (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.04, 1, 0.9 + rnd() * 0.25, 1));
    }
    if (Math.round(x / 0.21) % 7 === 0) for (const seite of [-1, 1]) pfosten.push(MT(x, BODEN_BANK + 0.3, grabenZ(1, x) + seite * 0.8, 0, 0, 0));
  }
  for (let x = -11.8; x <= 11.8; x += 0.16) latten.push(MT(x, BODEN_BANK + 0.04, grabenZ(1, x), 0, (rnd() - 0.5) * 0.04, 0));
  gr.add(instanzen(new T.BoxGeometry(0.2, 0.62, 0.035), M.holz, bretter));
  gr.add(instanzen(new T.BoxGeometry(0.1, 0.035, 0.95), M.holzHell, latten));
  gr.add(instanzen(new T.CylinderGeometry(0.045, 0.05, 0.85, 5), M.holz, pfosten));
  const sack = [];
  for (let x = -11.4; x <= 11.4; x += 0.58) { const z = grabenZ(1, x) - 1.12; sack.push([x, hoehe(x, z) - 0.05, z, 0, Math.abs(x) < 8 ? 2 : 3]); }
  // feindlicher Graben: Brustwehr Richtung Raster, Pfähle
  for (let x = -13; x <= 13; x += 0.58) { const z = grabenZ(-1, x) + 1.05; sack.push([x, hoehe(x, z) - 0.05, z, 0, 2 + (Math.abs(Math.sin(x * 3)) > 0.6 ? 1 : 0)]); }
  gr.add(sandsaecke(sack, rnd));
  const fb = [];
  for (let x = -13; x <= 13; x += 0.24) for (const seite of [-1, 1]) {
    const zc = grabenZ(-1, x); fb.push(MT(x, -0.5, zc + seite * 0.74, seite * 0.14, 0, (rnd() - 0.5) * 0.06, 1, 1 + rnd() * 0.3, 1));
  }
  gr.add(instanzen(new T.BoxGeometry(0.22, 0.75, 0.035), M.holz, fb));
  const pfaehle = [];
  for (let x = -12; x <= 12; x += 1.1 + rnd() * 0.8) { const z = grabenZ(-1, x) + 1.75 + rnd() * 0.3; pfaehle.push(MT(x, hoehe(x, z) + 0.2, z, 1.0, (rnd() - 0.5) * 0.5, 0, 1, 0.8, 1)); }
  const pfahl = new T.ConeGeometry(0.05, 1.0, 5); pfahl.translate(0, 0, 0);
  gr.add(instanzen(pfahl, M.holz, pfaehle));

  // Stacheldraht an den Flanken
  const V3 = (x, z) => new T.Vector3(x, 0, z);
  stacheldraht(gr, V3(-8.6, -6.6), V3(-9.0, 6.6), rnd);
  stacheldraht(gr, V3(8.7, -6.4), V3(8.9, 6.4), rnd);
  stacheldraht(gr, V3(-16, -7.8), V3(-10.5, -7.4), rnd);
  stacheldraht(gr, V3(10.5, 7.0), V3(16, 7.5), rnd);

  // tote Bäume, Ruinen, Kreuze
  for (const [x, z, h] of [[-12.4, -9.5, 4.2], [13.2, -8.2, 3.4], [-14.2, 3.2, 3.0], [12.6, 4.8, 2.6], [-10.6, 8.4, 2.4], [6.5, -14, 4.5], [-3, -15.5, 3.8], [16.5, -3.5, 3.8]]) gr.add(toterBaum(x, z, h, rnd));
  gr.add(ruine(-12.5, -5.2, 0.5, rnd));
  gr.add(ruine(13.4, -11.8, -0.3, rnd));
  for (const [x, z, h] of [[10.4, 2.6, 1], [11.1, 3.4, 0], [9.9, 3.8, 1], [-10.2, 1.6, 1], [-11.0, 0.8, 0], [-10.6, 2.6, 0]]) gr.add(kreuz(x, z, rnd, h));
  // Wagenrad
  const rad = new T.Group(); rad.position.set(-9.6, hoehe(-9.6, 5.4) + 0.06, 5.4); rad.rotation.set(-Math.PI / 2 + 0.15, 0, 0.5);
  rad.add(m3(new T.TorusGeometry(0.45, 0.05, 4, 14), M.holz));
  for (let i = 0; i < 6; i++) if (i !== 2) rad.add(m3(new T.BoxGeometry(0.04, 0.88, 0.04), M.holz, 0, 0, 0, 0, 0, i / 6 * Math.PI));
  gr.add(rad);

  // Feuerkörbe und Banner
  const feuer = [];
  for (const [x, z] of [[-6.4, grabenZ(-1, -6.4)], [1.8, grabenZ(-1, 1.8)], [7.6, grabenZ(-1, 7.6)], [-9.6, 9.6], [9.8, 9.4]]) {
    const y = x > -9 && x < 9 && z < 0 ? -0.62 : hoehe(x, z);
    const f = feuerkorb(x, y, z, z < 0); gr.add(f); feuer.push(f);
  }
  gr.add(banner(-3.6, -8.6, M.tuchAsche, rnd), banner(4.4, -8.5, M.tuchAsche, rnd));
  gr.add(banner(-8.9, 9.8, M.tuch, rnd));

  // Bodennebel am Rand
  const nt = nebelTextur();
  const nebel = new T.Group(); gr.add(nebel);
  for (let i = 0; i < 34; i++) {
    let x, z;
    do { x = (rnd() - 0.5) * 46; z = (rnd() - 0.5) * 40 - 2; } while (Math.abs(x) < BX + 1.0 && z > -BZ - 3.5);
    const s = new T.Sprite(new T.SpriteMaterial({ map: nt, color: '#6b7174', transparent: true, opacity: 0.2 + rnd() * 0.2, depthWrite: false, fog: true }));
    s.position.set(x, hoehe(x, z) + 0.3 + rnd() * 0.5, z); s.scale.set(8 + rnd() * 7, 2.2 + rnd() * 1.8, 1);
    s.userData.v = (rnd() - 0.5) * 0.15;
    nebel.add(s);
  }
  // Asche in der Luft
  const n = 500, ap = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) ap.set([(rnd() - 0.5) * 34, rnd() * 7, (rnd() - 0.5) * 30], i * 3);
  const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.BufferAttribute(ap, 3));
  const asche = new T.Points(ag, new T.PointsMaterial({ color: '#b9b2a6', size: 0.04, transparent: true, opacity: 0.55, depthWrite: false }));
  gr.add(asche);

  // Licht
  const himmel = new T.HemisphereLight('#a3abb1', '#3a332b', 1.05); szene.add(himmel);
  const sonne = new T.DirectionalLight('#e2e2dc', 3.1);
  sonne.position.set(-9, 16, -7); sonne.target.position.set(0, 0, 0.5);
  sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048);
  Object.assign(sonne.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 50 });
  sonne.shadow.bias = -0.0004; sonne.shadow.normalBias = 0.02; sonne.shadow.radius = 3;
  szene.add(sonne, sonne.target);
  const gegen = new T.DirectionalLight('#b59a82', 0.35); gegen.position.set(8, 5, 10); szene.add(gegen);
  const kante = new T.DirectionalLight('#9fb4c4', 1.1); kante.position.set(4, 9, -14); szene.add(kante);

  statischBacken(gr, o => o.userData.flamme || o.userData.bleibt);
  return { gruppe: gr, sockelErde, feuer, nebel, asche, sonne };
}
