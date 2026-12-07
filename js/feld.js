// Schlachtfeld: Schlammgelände mit Hexraster, Gräben hinter beiden Seiten, Gelände pro Feld (Graben, Krater,
// Sandsäcke, Stacheldraht, Mauern), Blutsteine, Gas und Rauch, dazu Nebel, Asche und Feuerkörbe.
import * as T from '../vendor/drei.js?v=2.11.0';
import { glut } from './ruestung.js?v=2.11.0';
import { statischBacken } from './backen.js?v=2.11.0';
import { SPALTEN, REIHEN, nachbarn, GAS } from './regeln.js?v=2.11.0';

export const W = 2, H = Math.sqrt(3), R = W / Math.sqrt(3);
export function weltPos(c, r) { return [(c + (r & 1 ? 0.5 : 0) - (SPALTEN - 0.5) / 2) * W, (r - (REIHEN - 1) / 2) * H]; }
const BX = ((SPALTEN - 0.5) / 2 + 0.5) * W + 0.25, BZ = ((REIHEN - 1) / 2) * H + R + 0.2;   // halbe Ausdehnung des Rasters
const GRABEN_EIGEN = BZ + 1.9, GRABEN_FEIND = -BZ - 2.1;

// ---------- Zufall und Rauschen ----------
export function zufall(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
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
  { x: -BX - 2.8, z: -2.5, r: 1.9, t: 0.9 }, { x: BX + 3, z: 1.8, r: 2.3, t: 1.0 }, { x: -BX - 3.6, z: 4.5, r: 1.4, t: 0.7 },
  { x: BX + 2, z: -5.2, r: 1.6, t: 0.8 }, { x: -BX - 1.5, z: -7.2, r: 1.2, t: 0.6 }, { x: BX + 5.5, z: -1.5, r: 1.6, t: 0.7 }, { x: -BX - 6, z: 0.5, r: 2.2, t: 0.9 },
  { x: 5, z: GRABEN_FEIND - 4, r: 1.8, t: 0.8 }, { x: -4, z: GRABEN_FEIND - 4.5, r: 2.4, t: 0.9 },
];
// Gelände des aktuellen Gefechts: Graben- und Kraterfelder senken den Boden
let HEXE = { graben: [], krater: [], grabenPaare: [], grube: [], grubePaare: [], huegel: [], huegelPaare: [] };
function hexInfo(felder) {
  const graben = [], krater = [], paare = [], grube = [], gp = [], huegel = [], hp = [];
  const istGrube = t => t === 'grube' || t === 'bruecke';
  for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) {
    const t = felder[r][c].typ, [x, z] = weltPos(c, r);
    const spaeter = (nc, nr) => nr > r || (nr === r && nc > c);
    if (t === 'graben') { graben.push([x, z]); for (const [nc, nr] of nachbarn(c, r)) if (felder[nr][nc].typ === 'graben' && spaeter(nc, nr)) paare.push([[x, z], weltPos(nc, nr)]); }
    if (t === 'krater') krater.push([x, z]);
    if (istGrube(t)) {
      grube.push([x, z]);
      for (const [nc, nr] of nachbarn(c, r)) if (istGrube(felder[nr][nc].typ) && spaeter(nc, nr)) gp.push([[x, z], weltPos(nc, nr)]);
      // Am Rand läuft die Grube aus dem Bild hinaus
      if (c === 0) gp.push([[x, z], [x - 3.4, z + Math.sin(r * 1.7) * 0.5], true]);
      if (c === SPALTEN - 1) gp.push([[x, z], [x + 3.4, z - Math.sin(r * 1.3) * 0.5], true]);
    }
    if (t === 'hoehe') { huegel.push([x, z]); for (const [nc, nr] of nachbarn(c, r)) if (felder[nr][nc].typ === 'hoehe' && spaeter(nc, nr)) hp.push([[x, z], weltPos(nc, nr)]); }
  }
  return { graben, krater, grabenPaare: paare, grube, grubePaare: gp, huegel, huegelPaare: hp };
}
function segAbstand(px, pz, [ax, az], [bx, bz], mitT = false) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  const d = Math.hypot(px - ax - dx * t, pz - az - dz * t);
  return mitT ? [d, t] : d;
}
export const WASSER = -0.66, GRABEN_TIEFE = -0.5, KRATER_TIEFE = -0.3, GRUBE_TIEFE = -1.7, HUEGEL_HOEHE = 0.9, BRUECKE_HOEHE = 0.1;
// Wie stark ein Punkt in einer Grube liegt (0 = gar nicht, 1 = am Grund)
export function grubeAnteil(x, z) {
  let g = 0;
  for (const [gx, gz] of HEXE.grube) { const d = Math.hypot(x - gx, z - gz); if (d < 1.3) g = Math.max(g, 1 - glatt(0.82, 1.12, d)); }
  for (const p of HEXE.grubePaare) {
    const [d, t] = segAbstand(x, z, p[0], p[1], true);
    // Ausläufer über den Rand werden schmaler und schließen rund ab
    const breite = p[2] ? 1 - t * 0.45 : 1;
    if (d < 1.2 * breite) g = Math.max(g, 1 - glatt(0.7 * breite, 1.02 * breite, d));
  }
  return g;
}
export function hoehe(x, z) {
  const dx = Math.max(0, Math.abs(x) - BX), dz = Math.max(0, Math.abs(z) - BZ);
  const aussen = glatt(0, 1.6, Math.hypot(dx, dz));
  let h = (fbm(x * 0.16, z * 0.16) * 0.7 + fbm(x * 0.8, z * 0.8, 3) * 0.08) * aussen;
  for (const k of KRATER) {
    const d = Math.hypot(x - k.x, z - k.z) / k.r;
    if (d < 1) h -= k.t * (1 - d * d);
    h += k.t * 0.28 * Math.exp(-((d - 1.05) ** 2) / 0.05);
  }
  // Gräben hinter beiden Seiten
  {
    const zc = GRABEN_EIGEN + (Math.abs(x) > BX + 1 ? Math.sin(x * 0.7) * 0.6 : 0);
    const d = Math.abs(z - zc), t = 1 - glatt(0.82, 1.05, d);
    h = h * (1 - t) - 0.55 * t;
    h += 0.18 * Math.exp(-((z - (zc - 1.25)) ** 2) / 0.04) * (Math.abs(x) < BX + 3 ? 1 : 0.5);
  }
  {
    const zc = GRABEN_FEIND + Math.sin(x * 0.42 + 1) * 0.7;
    const d = Math.abs(z - zc), t = 1 - glatt(0.75, 1.0, d);
    h = h * (1 - t) - 0.78 * t;
  }
  // Gräben und Krater auf dem Raster
  if (!aussen || aussen < 1) {
    let tief = 0;
    for (const [gx, gz] of HEXE.graben) { const d = Math.hypot(x - gx, z - gz); if (d < 1.2) tief = Math.min(tief, GRABEN_TIEFE * (1 - glatt(0.72, 1.08, d))); }
    for (const p of HEXE.grabenPaare) { const d = segAbstand(x, z, p[0], p[1]); if (d < 1.0) tief = Math.min(tief, GRABEN_TIEFE * (1 - glatt(0.62, 0.95, d))); }
    for (const [kx, kz] of HEXE.krater) { const d = Math.hypot(x - kx, z - kz); if (d < 0.95) tief = Math.min(tief, KRATER_TIEFE * (1 - (d / 0.95) ** 2)); else if (d < 1.25) h += 0.07 * Math.sin((d - 0.95) / 0.3 * Math.PI); }
    h += tief;
  }
  // Grube (auch außerhalb des Rasters) und Anhöhen
  if (HEXE.grube.length) {
    const g = grubeAnteil(x, z);
    if (g > 0) h = h * (1 - g) + (GRUBE_TIEFE + fbm(x * 1.3, z * 1.3, 2) * 0.35) * g + 0.12 * Math.exp(-((g - 0.04) ** 2) / 0.002);
  }
  if (HEXE.huegel.length) {
    let u = 0;
    for (const [hx, hz] of HEXE.huegel) { const d = Math.hypot(x - hx, z - hz); if (d < 1.4) u = Math.max(u, 1 - glatt(0.8, 1.25, d)); }
    for (const p of HEXE.huegelPaare) { const d = segAbstand(x, z, p[0], p[1]); if (d < 1.3) u = Math.max(u, 1 - glatt(0.7, 1.15, d)); }
    if (u > 0) h += HUEGEL_HOEHE * u + fbm(x * 2.1, z * 2.1, 2) * 0.05 * u;
  }
  return h;
}
function grabenZ(seite, x) { return seite > 0 ? GRABEN_EIGEN + (Math.abs(x) > BX + 1 ? Math.sin(x * 0.7) * 0.6 : 0) : GRABEN_FEIND + Math.sin(x * 0.42 + 1) * 0.7; }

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
export function mats() {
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

export function toterBaum(x, z, h, rnd) {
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

export function ruine(x, z, ry, rnd) {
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

export function feuerkorb(x, y, z, mitLicht = true) {
  const M = mats();
  const g = new T.Group(); g.position.set(x, y, z);
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.add(m3(new T.CylinderGeometry(0.02, 0.02, 0.9, 4), M.eisen, Math.cos(a) * 0.14, 0.42, Math.sin(a) * 0.14, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3)); }
  g.add(m3(new T.CylinderGeometry(0.24, 0.14, 0.2, 8, 1, true), new T.MeshStandardMaterial({ color: '#2b2926', roughness: 0.6, metalness: 0.6, side: T.DoubleSide, flatShading: true }), 0, 0.92, 0));
  g.add(m3(new T.SphereGeometry(0.2, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), glut('#ff5a14', 2.2), 0, 0.92, 0, 0, 0, 0, [1, 0.5, 1]));
  for (let i = 0; i < 4; i++) { const f = m3(new T.ConeGeometry(0.08 + i * 0.015, 0.35 - i * 0.04, 5), glut(i % 2 ? '#ffb15a' : '#ff6a1c', 3.5), Math.cos(i * 2) * 0.06, 1.12, Math.sin(i * 2) * 0.06, 0, i, 0); f.castShadow = false; f.userData.flamme = true; g.add(f); }
  if (mitLicht) { const l = new T.PointLight('#ff8a3c', 14, 7, 1.6); l.position.set(0, 1.35, 0); g.add(l); g.userData.licht = l; }
  return g;
}

export function banner(x, z, mat, rnd) {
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
    const [x, z] = weltPos(cc, r), mx = (x + sx / 2) * k, mz = (z + sz / 2) * k, rr = R * 0.95 * k;
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(mx + Math.cos(a) * rr, mz + Math.sin(a) * rr); }
    g.closePath();
    const eigen = r >= REIHEN - 2, feind = r <= 1;
    g.fillStyle = eigen ? 'rgba(214,204,182,0.06)' : feind ? 'rgba(140,60,50,0.07)' : 'rgba(0,0,0,0)'; g.fill();
    g.lineWidth = 3; g.strokeStyle = eigen ? 'rgba(222,212,190,0.32)' : feind ? 'rgba(200,150,135,0.25)' : 'rgba(215,205,185,0.2)'; g.stroke();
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

// ---------- Gelände-Teile pro Feld ----------
function hexEcke(i, rad = R) { const a = Math.PI / 6 + i * Math.PI / 3; return [Math.cos(a) * rad, Math.sin(a) * rad]; }
// Kantenmitte i liegt zwischen Ecke i und i+1; Nachbar in Richtung dieser Kante
function kanteMitte(i, rad = R * 0.86) { const a = Math.PI / 3 + i * Math.PI / 3; return [Math.cos(a) * rad, Math.sin(a) * rad, a]; }

function sandsackNest(x, y, z, rnd) {
  const geo = new T.SphereGeometry(1, 10, 6);
  { const q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const f = v => Math.sign(v) * Math.pow(Math.abs(v), 0.4); q.setXYZ(i, f(q.getX(i)), f(q.getY(i)) * 0.9, f(q.getZ(i))); } geo.computeVertexNormals(); }
  geo.scale(0.24, 0.09, 0.13);
  const ms = [];
  for (const kante of [0, 1, 3, 4]) {
    const [mx, mz, a] = kanteMitte(kante, R * 0.78);
    for (let lage = 0; lage < 2; lage++) for (let j = -1; j <= 1; j += 2) {
      const off = j * 0.25 + (lage ? 0.12 : 0);
      ms.push(MT(x + mx - Math.sin(a) * off * -1, y + 0.08 + lage * 0.16, z + mz + Math.cos(a) * off * -1, (rnd() - 0.5) * 0.15, -a + Math.PI / 2 + (rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.1, 1, 1 + rnd() * 0.2, 1));
    }
  }
  return instanzen(geo, mats().sack, ms);
}
function grabenWaende(x, y, z, frei, rnd) {
  // Bretterverschalung vom Grabenboden bis zur Kante, oben eine Lage Sandsäcke als Brustwehr
  const M = mats(), tief = -y + 0.06, bretter = [], saecke = [];
  const brett = new T.BoxGeometry(0.19, 1, 0.045), sack = new T.BoxGeometry(0.34, 0.13, 0.2);
  for (const kante of frei) {
    const [mx, mz, a] = kanteMitte(kante, R * 0.8), [sx, sz] = kanteMitte(kante, R * 0.93);
    for (let j = -2; j <= 2; j++) bretter.push(MT(x + mx + Math.sin(a) * j * 0.2, y + tief / 2, z + mz - Math.cos(a) * j * 0.2, (rnd() - 0.5) * 0.08 - 0.06, -a + Math.PI / 2 + (rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.06, 1, tief * (0.92 + rnd() * 0.14), 1));
    for (let j = -1; j <= 1; j++) saecke.push(MT(x + sx + Math.sin(a) * j * 0.33, 0.04, z + sz - Math.cos(a) * j * 0.33, (rnd() - 0.5) * 0.1, -a + Math.PI / 2 + (rnd() - 0.5) * 0.25, (rnd() - 0.5) * 0.1, 1, 1 + rnd() * 0.25, 1));
  }
  const g = new T.Group();
  if (bretter.length) g.add(instanzen(brett, M.holz, bretter));
  if (saecke.length) g.add(instanzen(sack, M.sack, saecke));
  for (let i = -3; i <= 3; i++) g.add(m3(new T.BoxGeometry(0.09, 0.03, 0.7), M.holzHell, x + i * 0.14, y + 0.02, z, 0, (rnd() - 0.5) * 0.1, 0));
  return g;
}
function ruinenStueck(x, y, z, rnd) {
  const g = new T.Group(), M = mats(), a = Math.floor(rnd() * 3) * Math.PI / 3, stein = new T.BoxGeometry(0.34, 0.22, 0.3), ms = [];
  const hoehen = [3, 5, 7, 6, 4, 2];
  for (let i = 0; i < 6; i++) for (let j = 0; j < hoehen[i] + Math.floor(rnd() * 2); j++) {
    const t = (i - 2.5) * 0.33 + (j % 2) * 0.12;
    ms.push(MT(x + Math.cos(a) * t, y + 0.11 + j * 0.22, z + Math.sin(a) * t, 0, -a + (rnd() - 0.5) * 0.08, 0, 1, 1, 1 + rnd() * 0.15));
  }
  g.add(instanzen(stein, M.stein, ms));
  const tr = [];
  for (let k = 0; k < 7; k++) tr.push(MT(x + (rnd() - 0.5) * 1.4, y + 0.06, z + (rnd() - 0.5) * 1.4, rnd() * 3, rnd() * 3, rnd() * 3, 0.6 + rnd() * 0.5, 0.6 + rnd() * 0.4, 0.6 + rnd() * 0.5));
  g.add(instanzen(stein, M.steinDunkel, tr));
  return g;
}
function drahtHex(gr, x, z, rnd) {
  const a = Math.floor(rnd() * 3) * Math.PI / 3, d = 0.75;
  stacheldraht(gr, new T.Vector3(x - Math.cos(a) * d, 0, z - Math.sin(a) * d), new T.Vector3(x + Math.cos(a) * d, 0, z + Math.sin(a) * d), rnd);
}
let dunstT = null;
const dunstTex = () => dunstT || (dunstT = nebelTextur());
// Grube: Felsbrocken am Rand, unten glimmen Blutsteine
function grubenRand(gr, felder, c, r, rnd) {
  const [x, z] = weltPos(c, r), M = mats(), steine = [], geo = new T.DodecahedronGeometry(0.18, 0);
  for (const [nc, nr] of nachbarn(c, r)) {
    const t = felder[nr][nc].typ; if (t === 'grube' || t === 'bruecke') continue;
    const [nx, nz] = weltPos(nc, nr), dx = (nx - x) / W, dz = (nz - z) / W;
    for (let i = 0; i < 2; i++) {
      const px = x + dx * (1.0 + rnd() * 0.2) + (rnd() - 0.5) * 0.6 * dz, pz = z + dz * (1.0 + rnd() * 0.2) + (rnd() - 0.5) * 0.6 * dx;
      const s = 0.6 + rnd() * 0.9;
      steine.push(MT(px, hoehe(px, pz) + 0.04, pz, rnd() * 3, rnd() * 3, rnd() * 3, s, s * 0.7, s));
    }
  }
  if (steine.length) gr.add(instanzen(geo, M.stein, steine));
  if (rnd() < 0.55) { const px = x + (rnd() - 0.5) * 0.8, pz = z + (rnd() - 0.5) * 0.8, k = kristall(px, hoehe(px, pz) - 0.05, pz, rnd); k.scale.setScalar(1.3 + rnd() * 0.6); gr.add(k); }
  // Geröll auf dem Grund
  const gerroell = [];
  for (let i = 0; i < 5; i++) { const px = x + (rnd() - 0.5) * 1.4, pz = z + (rnd() - 0.5) * 1.4, sk = 0.5 + rnd() * 1.2; gerroell.push(MT(px, hoehe(px, pz) + 0.05, pz, rnd() * 3, rnd() * 3, rnd() * 3, sk, sk * 0.7, sk)); }
  gr.add(instanzen(geo, M.steinDunkel, gerroell));
  // Dunst über dem Grund, damit man die Tiefe sieht
  if (rnd() < 0.6) { const sp = new T.Sprite(new T.SpriteMaterial({ map: dunstTex(), color: '#a49c8c', transparent: true, opacity: 0.3, depthWrite: false })); sp.position.set(x + (rnd() - 0.5) * 0.6, GRUBE_TIEFE + 0.55, z + (rnd() - 0.5) * 0.6); sp.scale.set(2.6, 1.0, 1); gr.add(sp); }
  // ein paar Pfähle, die in die Tiefe ragen
  if (rnd() < 0.5) { const px = x + (rnd() - 0.5) * 0.9, pz = z + (rnd() - 0.5) * 0.9; gr.add(m3(new T.ConeGeometry(0.05, 1.4, 5), M.holz, px, hoehe(px, pz) + 0.5, pz, (rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 0.6)); }
}
// Anhöhe: Steine an den Hängen, ab und zu ein toter Baum oder ein Kreuz
function huegelDeko(gr, felder, c, r, rnd) {
  const [x, z] = weltPos(c, r), M = mats(), steine = [], geo = new T.DodecahedronGeometry(0.16, 0);
  for (const [nc, nr] of nachbarn(c, r)) {
    if (felder[nr][nc].typ === 'hoehe' || rnd() < 0.4) continue;
    const [nx, nz] = weltPos(nc, nr), dx = (nx - x) / W, dz = (nz - z) / W;
    const px = x + dx * (0.85 + rnd() * 0.2), pz = z + dz * (0.85 + rnd() * 0.2), s = 0.7 + rnd() * 0.8;
    steine.push(MT(px, hoehe(px, pz) + 0.03, pz, rnd() * 3, rnd() * 3, rnd() * 3, s, s * 0.6, s));
  }
  if (steine.length) gr.add(instanzen(geo, M.steinDunkel, steine));
  const w = rnd();
  if (w < 0.18) { const px = x + 0.55, pz = z - 0.35, b = toterBaum(px, pz, 2.0 + rnd(), rnd); gr.add(b); }
  else if (w < 0.32) gr.add(kreuz(x + 0.6, z + 0.4, rnd, rnd() < 0.5));
}
// Zusammenhängende Brückenfelder
function brueckenGruppen(felder) {
  const gesehen = new Set(), gruppen = [];
  for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) {
    if (felder[r][c].typ !== 'bruecke' || gesehen.has(c + ',' + r)) continue;
    const g = [], q = [[c, r]]; gesehen.add(c + ',' + r);
    while (q.length) { const [x, y] = q.shift(); g.push([x, y]); for (const [nx, ny] of nachbarn(x, y)) if (felder[ny][nx].typ === 'bruecke' && !gesehen.has(nx + ',' + ny)) { gesehen.add(nx + ',' + ny); q.push([nx, ny]); } }
    gruppen.push(g);
  }
  return gruppen;
}
// Eine Holzbrücke genau über den Mitten ihrer Felder, von Brückenkopf zu Brückenkopf
function bruecke(felder, alle, rnd) {
  const M = mats(), g = new T.Group();
  const reihe = [...felder].sort((p, q) => p[1] - q[1]);
  const erste = reihe[0], letzte = reihe[reihe.length - 1];
  const [x1, z1] = weltPos(...erste), [x2, z2] = weltPos(...letzte);
  // Schritt entlang der Hexrichtung: aus den Feldern selbst oder, bei einem Feld, zum Ufer-Nachbarn darunter
  let sx, sz;
  if (reihe.length > 1) { sx = (x2 - x1) / (reihe.length - 1); sz = (z2 - z1) / (reihe.length - 1); }
  else { const unten = nachbarn(...erste).find(([c, r]) => r > erste[1] && !['grube', 'bruecke'].includes(alle[r][c].typ)) || [erste[0], erste[1] + 1]; const [ux, uz] = weltPos(...unten); sx = ux - x1; sz = uz - z1; }
  const a = new T.Vector3(x1 - sx * 0.66, BRUECKE_HOEHE, z1 - sz * 0.66), b = new T.Vector3(x2 + sx * 0.66, BRUECKE_HOEHE, z2 + sz * 0.66);
  const d = b.clone().sub(a), laenge = d.length(), richt = d.clone().normalize(), quer = new T.Vector3(-richt.z, 0, richt.x);
  const winkel = Math.atan2(richt.x, richt.z);
  const bretter = [];
  for (let t = 0.1; t < laenge; t += 0.23) {
    if (rnd() < 0.06) continue;
    const p = a.clone().addScaledVector(richt, t);
    bretter.push(MT(p.x + (rnd() - 0.5) * 0.04, p.y + (rnd() - 0.5) * 0.02, p.z, (rnd() - 0.5) * 0.05, winkel + (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.05, 1, 1, 1));
  }
  g.add(instanzen(new T.BoxGeometry(1.15, 0.055, 0.19), M.holzHell, bretter));
  for (const s of [-0.42, 0.42]) {
    const m = a.clone().lerp(b, 0.5).addScaledVector(quer, s);
    g.add(m3(new T.BoxGeometry(0.11, 0.13, laenge + 0.3), M.holz, m.x, BRUECKE_HOEHE - 0.09, m.z, 0, winkel, 0));
  }
  const pfosten = [];
  const stuetzen = Math.max(2, Math.round(laenge / 1.4));
  for (let i = 0; i <= stuetzen; i++) {
    const t = i / stuetzen;
    for (const s of [-0.6, 0.6]) { const p = a.clone().lerp(b, t).addScaledVector(quer, s); pfosten.push(MT(p.x, BRUECKE_HOEHE + 0.33, p.z, (rnd() - 0.5) * 0.12, 0, (rnd() - 0.5) * 0.12)); }
  }
  g.add(instanzen(new T.CylinderGeometry(0.04, 0.05, 0.75, 5), M.holz, pfosten));
  for (const s of [-0.6, 0.6]) {
    const punkte = [];
    for (let i = 0; i <= stuetzen * 6; i++) { const t = i / (stuetzen * 6), lokal = (t * stuetzen) % 1; punkte.push(a.clone().lerp(b, t).addScaledVector(quer, s).setY(BRUECKE_HOEHE + 0.62 - Math.sin(lokal * Math.PI) * 0.16)); }
    g.add(m3(new T.TubeGeometry(new T.CatmullRomCurve3(punkte), stuetzen * 8, 0.014, 4), M.draht));
  }
  return g;
}

let kristallGeo = null, kristallMat = null;
// Nachschubkiste für die Bergung: Holzkiste mit Eisenbändern, halb im Schlamm, eine zweite kleine daneben
function kristall(x, y, z, rnd) {
  const M = mats();
  if (!kristallGeo) { kristallGeo = new T.BoxGeometry(0.5, 0.34, 0.36); kristallMat = new T.MeshStandardMaterial({ color: '#2b2a27', roughness: 0.6, metalness: 0.5 }); }
  const g = new T.Group(); g.position.set(x + 0.25, y - 0.04, z + 0.18); g.rotation.y = rnd() * Math.PI;
  const kiste = new T.Mesh(kristallGeo, M.holz); kiste.position.y = 0.17; kiste.rotation.z = (rnd() - 0.5) * 0.12; kiste.castShadow = true; g.add(kiste);
  for (const bx of [-0.17, 0.17]) { const b = new T.Mesh(new T.BoxGeometry(0.04, 0.36, 0.38), kristallMat); b.position.set(bx, 0, 0); kiste.add(b); }
  const deckel = new T.Mesh(new T.BoxGeometry(0.52, 0.04, 0.38), M.holzHell); deckel.position.y = 0.19; kiste.add(deckel);
  const klein = new T.Mesh(new T.BoxGeometry(0.28, 0.2, 0.22), M.holz); klein.position.set(-0.36, 0.1, 0.12); klein.rotation.y = 0.5 + rnd(); klein.castShadow = true; g.add(klein);
  return g;
}

// Feldzeichen: Stange mit zerfetztem Tuch, Steinhaufen am Fuß, Hexring am Boden. Farbe zeigt, wem es gehört.
function feldzeichen(x, y, z, rnd) {
  const M = mats(), g = new T.Group();
  const px = x + 0.42, pz = z - 0.3;
  g.add(m3(new T.CylinderGeometry(0.035, 0.045, 2.1, 6), M.holz, px, y + 1.05, pz, (rnd() - 0.5) * 0.06, 0, (rnd() - 0.5) * 0.06));
  g.add(m3(new T.CylinderGeometry(0.022, 0.022, 0.75, 5), M.holz, px + 0.36, y + 1.98, pz, 0, 0, Math.PI / 2));
  g.add(m3(new T.ConeGeometry(0.05, 0.16, 5), M.steinDunkel, px, y + 2.17, pz));
  // Tuch: hängt an der Querstange, unten in Fetzen
  const tg = new T.PlaneGeometry(0.66, 0.95, 6, 6), tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const u = tp.getX(i), v = tp.getY(i);
    let yy = v; if (v < -0.3) yy -= (Math.sin(u * 23 + rnd() * 2) * 0.5 + 0.5) * 0.18;
    tp.setXYZ(i, u + 0.33, yy - 0.48, Math.sin(u * 7) * 0.035);
  }
  tg.computeVertexNormals();
  const tuchMat = new T.MeshStandardMaterial({ color: '#7d776b', roughness: 0.95, side: T.DoubleSide, emissive: '#000000' });
  const tuch = new T.Mesh(tg, tuchMat); tuch.position.set(px + 0.02, y + 1.97, pz); tuch.castShadow = true; g.add(tuch);
  const steine = [];
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + rnd(); steine.push(MT(px + Math.cos(a) * 0.14, y + 0.06 + (i > 4 ? 0.1 : 0), pz + Math.sin(a) * 0.14, rnd() * 3, rnd() * 3, rnd() * 3, 0.7 + rnd() * 0.5, 0.6, 0.7 + rnd() * 0.5)); }
  g.add(instanzen(new T.DodecahedronGeometry(0.11, 0), M.stein, steine));
  const ringMat = new T.MeshBasicMaterial({ color: '#cfc6b2', transparent: true, opacity: 0.22, depthWrite: false });
  const ring = new T.Mesh(new T.RingGeometry(R * 0.8, R * 0.9, 6, 1, Math.PI / 6), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.set(x, y + 0.035, z); g.add(ring);
  g.userData = { tuch, tuchMat, ringMat, ph: rnd() * 6 };
  return g;
}

// ---------- Aufbau ----------
export function feldBauen(renderer, szene) {
  const rnd = zufall(4242);
  const M = mats();
  const gr = new T.Group(); szene.add(gr);
  szene.environment = umgebung(renderer); szene.environmentIntensity = 0.55;
  szene.background = new T.Color('#1d2023');
  szene.fog = new T.Fog('#1f2326', 27, 58);
  const G = 76, N = 230;
  const tex = erdTexturen();
  for (const t of Object.values(tex)) t.repeat.set(G / 2.2, G / 2.2);
  const erde = new T.MeshStandardMaterial({ vertexColors: true, map: tex.map, normalMap: tex.normalMap, normalScale: new T.Vector2(1.1, 1.1), roughnessMap: tex.roughnessMap, roughness: 1 });
  const sockelErde = new T.MeshStandardMaterial({ color: '#4a4236', map: tex.map, normalMap: tex.normalMap, roughness: 1 });
  let gelaendeMesh = null, rasterMesh = null, rasterAn = true;
  function raster(an) { rasterAn = an; if (rasterMesh) rasterMesh.visible = an; }
  const { t: rt, sx, sz } = rasterTextur();
  const rasterMat = new T.MeshStandardMaterial({ map: rt, transparent: true, depthWrite: false, roughness: 1, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
  function gelaendeNetz() {
    if (gelaendeMesh) { gelaendeMesh.geometry.dispose(); gr.remove(gelaendeMesh); }
    const geo = new T.PlaneGeometry(G, G, N, N); geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position, farben = new Float32Array(p.count * 3);
    const schlamm = new T.Color('#4a4235'), nass = new T.Color('#2d2923'), trocken = new T.Color('#625849'), moos = new T.Color('#45483a'), brett = new T.Color('#595144'), grubenGrund = new T.Color('#5a4336'), felsHell = new T.Color('#6e685d'), felsDunkel = new T.Color('#4a453e'), anhoehe = new T.Color('#6a604d');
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
      if (h < -0.1) c.lerp(nass, Math.min(0.9, (-h - 0.1) * 3));
      if (h < -0.6) {
        // Wände: helle und dunkle Gesteinsschichten, unten Geröll und rötlicher Schlamm
        const schicht = 0.5 + 0.5 * Math.sin(h * 11 + fbm(x * 0.9, z * 0.9, 2) * 3);
        c.lerp(schicht > 0.55 ? felsHell : felsDunkel, Math.min(0.85, (-h - 0.6) * 1.6));
        if (h < -1.35) c.lerp(grubenGrund, Math.min(0.8, (-h - 1.35) * 2.2));
      }
      if (h > 0.22) c.lerp(anhoehe, Math.min(0.75, (h - 0.22) * 1.6));
      farben.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new T.BufferAttribute(farben, 3));
    geo.computeVertexNormals();
    gelaendeMesh = new T.Mesh(geo, erde); gelaendeMesh.receiveShadow = true; gr.add(gelaendeMesh);
    // Kreideraster folgt dem Boden
    if (rasterMesh) { rasterMesh.geometry.dispose(); gr.remove(rasterMesh); }
    const rg = new T.PlaneGeometry(sx, sz, 110, 100); rg.rotateX(-Math.PI / 2);
    const q = rg.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); q.setY(i, HEXE.grube.length && grubeAnteil(x, z) > 0.04 ? -6 : hoehe(x, z) + 0.012); }
    rg.computeVertexNormals();
    rasterMesh = new T.Mesh(rg, rasterMat); rasterMesh.receiveShadow = true; rasterMesh.renderOrder = 1; rasterMesh.visible = rasterAn; gr.add(rasterMesh);
  }
  gelaendeNetz();

  // Wasser in Senken; über einer Grube taucht es unter den Grund ab, damit man hineinsieht
  const wasserGeo = new T.PlaneGeometry(G, G, N, N); wasserGeo.rotateX(-Math.PI / 2);
  const wasser = new T.Mesh(wasserGeo, new T.MeshStandardMaterial({ color: '#15191b', roughness: 0.06, metalness: 0.35, envMapIntensity: 1.2 }));
  wasser.position.y = WASSER; wasser.receiveShadow = true; gr.add(wasser);
  function wasserAnpassen() {
    const p = wasserGeo.attributes.position;
    // In der Grube liegt das Wasser knapp unter dem Boden (unsichtbar), sonst auf fester Höhe
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, HEXE.grube.length && grubeAnteil(x, z) > 0.01 ? Math.min(0, hoehe(x, z) - 0.12 - WASSER) : 0); }
    p.needsUpdate = true; wasserGeo.computeVertexNormals();
  }

  // ---------- feste Kulisse ----------
  const kulisse = new T.Group(); gr.add(kulisse);
  const bretter = [], latten = [], pfosten = [];
  for (let x = -BX - 3; x <= BX + 3; x += 0.21) {
    for (const seite of [-1, 1]) bretter.push(MT(x, -0.33, grabenZ(1, x) + seite * 0.86, seite * 0.12 + (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.04, 1, 0.9 + rnd() * 0.25, 1));
    if (Math.round(x / 0.21) % 7 === 0) for (const seite of [-1, 1]) pfosten.push(MT(x, -0.25, grabenZ(1, x) + seite * 0.8, 0, 0, 0));
  }
  for (let x = -BX - 2.8; x <= BX + 2.8; x += 0.16) latten.push(MT(x, -0.51, grabenZ(1, x), 0, (rnd() - 0.5) * 0.04, 0));
  kulisse.add(instanzen(new T.BoxGeometry(0.2, 0.62, 0.035), M.holz, bretter));
  kulisse.add(instanzen(new T.BoxGeometry(0.1, 0.035, 0.95), M.holzHell, latten));
  kulisse.add(instanzen(new T.CylinderGeometry(0.045, 0.05, 0.85, 5), M.holz, pfosten));
  const sack = [];
  for (let x = -BX - 2.4; x <= BX + 2.4; x += 0.58) { const z = grabenZ(1, x) - 1.12; sack.push([x, hoehe(x, z) - 0.05, z, 0, 2]); }
  for (let x = -BX - 4; x <= BX + 4; x += 0.58) { const z = grabenZ(-1, x) + 1.05; sack.push([x, hoehe(x, z) - 0.05, z, 0, 2 + (Math.abs(Math.sin(x * 3)) > 0.6 ? 1 : 0)]); }
  kulisse.add(sandsaecke(sack, rnd));
  const fb = [];
  for (let x = -BX - 4; x <= BX + 4; x += 0.24) for (const seite of [-1, 1]) { const zc = grabenZ(-1, x); fb.push(MT(x, -0.5, zc + seite * 0.74, seite * 0.14, 0, (rnd() - 0.5) * 0.06, 1, 1 + rnd() * 0.3, 1)); }
  kulisse.add(instanzen(new T.BoxGeometry(0.22, 0.75, 0.035), M.holz, fb));
  const pfaehle = [];
  for (let x = -BX - 3; x <= BX + 3; x += 1.1 + rnd() * 0.8) { const z = grabenZ(-1, x) + 1.75 + rnd() * 0.3; pfaehle.push(MT(x, hoehe(x, z) + 0.2, z, 1.0, (rnd() - 0.5) * 0.5, 0, 1, 0.8, 1)); }
  kulisse.add(instanzen(new T.ConeGeometry(0.05, 1.0, 5), M.holz, pfaehle));
  const V3 = (x, z) => new T.Vector3(x, 0, z);
  // Was über einer Grube schweben würde, bleibt lose und wird je nach Schlachtfeld ausgeblendet
  const lose = new T.Group(); gr.add(lose);
  const drahtL = new T.Group(), drahtR = new T.Group(); drahtL.userData.seite = -1; drahtR.userData.seite = 1;
  stacheldraht(drahtL, V3(-BX - 0.9, -BZ + 1), V3(-BX - 1.2, BZ - 1), rnd);
  stacheldraht(drahtR, V3(BX + 0.9, -BZ + 1.2), V3(BX + 1.1, BZ - 1.2), rnd);
  lose.add(drahtL, drahtR);
  stacheldraht(kulisse, V3(-BX - 8, -BZ - 0.4), V3(-BX - 2.5, -BZ), rnd);
  stacheldraht(kulisse, V3(BX + 2.5, BZ - 0.2), V3(BX + 8, BZ + 0.3), rnd);
  for (const [x, z, h] of [[-BX - 4.5, -BZ - 2.2, 4.2], [BX + 5, -BZ - 1, 3.4], [-BX - 6, 3.2, 3.0], [BX + 4.5, 4.8, 2.6], [-BX - 2.8, BZ + 0.6, 2.4], [6.5, GRABEN_FEIND - 4.5, 4.5], [-3, GRABEN_FEIND - 6, 3.8], [BX + 8, -3.5, 3.8]]) kulisse.add(toterBaum(x, z, h, rnd));
  kulisse.add(ruine(-BX - 4.5, -5.2, 0.5, rnd));
  kulisse.add(ruine(BX + 5, GRABEN_FEIND - 2.5, -0.3, rnd));
  for (const [x, z, h] of [[BX + 2.4, 2.6, 1], [BX + 3.1, 3.4, 0], [BX + 1.9, 3.8, 1], [-BX - 2.2, 1.6, 1], [-BX - 3, 0.8, 0], [-BX - 2.6, 2.6, 0]]) { const k = kreuz(x, z, rnd, h); k.userData.kreuz = true; lose.add(k); }
  const feuer = [];
  for (const [x, z] of [[-6.4, grabenZ(-1, -6.4)], [1.8, grabenZ(-1, 1.8)], [7.6, grabenZ(-1, 7.6)], [-BX - 1.6, GRABEN_EIGEN + 0.9], [BX + 1.8, GRABEN_EIGEN + 0.7]]) {
    const y = z < 0 ? -0.62 : hoehe(x, z);
    const f = feuerkorb(x, y, z, z < 0); kulisse.add(f); feuer.push(f);
  }
  kulisse.add(banner(-3.6, GRABEN_FEIND + 1, M.tuchAsche, rnd), banner(4.4, GRABEN_FEIND + 1.1, M.tuchAsche, rnd), banner(-BX - 0.6, GRABEN_EIGEN + 1.1, M.tuch, rnd));
  statischBacken(kulisse, o => o.userData.flamme);

  // Nebel am Rand und Asche
  const nt = nebelTextur();
  const nebel = new T.Group(); gr.add(nebel);
  for (let i = 0; i < 34; i++) {
    let x, z;
    do { x = (rnd() - 0.5) * 50; z = (rnd() - 0.5) * 44 - 2; } while (Math.abs(x) < BX + 1.0 && z > -BZ - 3.5);
    const s = new T.Sprite(new T.SpriteMaterial({ map: nt, color: '#6b7174', transparent: true, opacity: 0.2 + rnd() * 0.2, depthWrite: false, fog: true }));
    s.position.set(x, hoehe(x, z) + 0.3 + rnd() * 0.5, z); s.scale.set(8 + rnd() * 7, 2.2 + rnd() * 1.8, 1);
    s.userData.v = (rnd() - 0.5) * 0.15;
    nebel.add(s);
  }
  const n = 500, ap = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) ap.set([(rnd() - 0.5) * 38, rnd() * 7, (rnd() - 0.5) * 34], i * 3);
  const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.BufferAttribute(ap, 3));
  const asche = new T.Points(ag, new T.PointsMaterial({ color: '#b9b2a6', size: 0.04, transparent: true, opacity: 0.55, depthWrite: false }));
  gr.add(asche);

  // Licht
  szene.add(new T.HemisphereLight('#a3abb1', '#3a332b', 1.05));
  const sonne = new T.DirectionalLight('#e2e2dc', 3.1);
  sonne.position.set(-9, 16, -7); sonne.target.position.set(0, 0, 0.5);
  sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048);
  Object.assign(sonne.shadow.camera, { left: -BX - 3, right: BX + 3, top: BZ + 5, bottom: -BZ - 5, near: 1, far: 55 });
  sonne.shadow.bias = -0.0004; sonne.shadow.normalBias = 0.02;
  szene.add(sonne, sonne.target);
  const gegen = new T.DirectionalLight('#b59a82', 0.35); gegen.position.set(8, 5, 10); szene.add(gegen);
  const kante = new T.DirectionalLight('#9fb4c4', 1.1); kante.position.set(4, 9, -14); szene.add(kante);

  // ---------- Gelände des Gefechts ----------
  const hexGruppe = new T.Group(); gr.add(hexGruppe);
  const kristalle = new Map(), gasObj = new Map();
  const gasTex = nt;
  let aktuelleFelder = null;
  const fahnen = new Map();
  // ---------- Frontlinie: Gebiet leicht eingefärbt, an der Grenze ein Band in beiden Farben ----------
  const frontGruppe = new T.Group(); gr.add(frontGruppe);
  const hexEcken = (c, r) => { const [x, z] = weltPos(c, r); return Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return [x + Math.cos(a) * R, z - Math.sin(a) * R]; }); };
  // Höhe des Bodens an einem Punkt innerhalb von Feld (c, r): Brücken sind flach, sonst das Gelände selbst
  const bodenAn = (x, z, c, r) => aktuelleFelder?.[r]?.[c]?.typ === 'bruecke' ? BRUECKE_HOEHE : hoehe(x, z);
  function frontZeigen(besitz, farben) {
    for (const o of [...frontGruppe.children]) { frontGruppe.remove(o); o.geometry.dispose(); o.material.dispose(); }
    if (!besitz || !aktuelleFelder) return;
    // Getönte Felder: jedes Feld als feines Netz, das auf dem Gelände liegt (an Hügeln und Gräben steht nichts ab)
    const RINGE = 4, TEILE = 4, rand = R * 0.98;
    for (const team of ['a', 'b']) {
      const pos = [];
      for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) {
        if (besitz(c, r) !== team || aktuelleFelder[r][c].typ === 'grube') continue;
        const [x0, z0] = weltPos(c, r);
        // Punkt im Feld: Ring k (0 = Mitte), Stelle j auf dem Umfang (6 Seiten zu je TEILE Stücken)
        const punkt = (k, j) => {
          const seite = Math.floor(j / TEILE) % 6, t = (j % TEILE) / TEILE, f = k / RINGE * rand;
          const a1 = Math.PI / 6 + seite * Math.PI / 3, a2 = a1 + Math.PI / 3;
          const x = x0 + (Math.cos(a1) * (1 - t) + Math.cos(a2) * t) * f, z = z0 - (Math.sin(a1) * (1 - t) + Math.sin(a2) * t) * f;
          return [x, bodenAn(x, z, c, r) + 0.04, z];
        };
        for (let k = 0; k < RINGE; k++) for (let j = 0; j < 6 * TEILE; j++) {
          const p00 = punkt(k, j), p01 = punkt(k, j + 1), p10 = punkt(k + 1, j), p11 = punkt(k + 1, j + 1);
          pos.push(...p00, ...p10, ...p11);
          if (k > 0) pos.push(...p00, ...p11, ...p01);
        }
      }
      if (!pos.length) continue;
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: farben[team], transparent: true, opacity: team === 'a' ? 0.04 : 0.1, depthWrite: false, side: T.DoubleSide }));
      m.renderOrder = 2; frontGruppe.add(m);
    }
    // Grenzband: für jede Kante zwischen zwei Feldern verschiedener Seiten zwei Streifen, je einer auf jeder Seite.
    // Die Streifen sind der Länge nach unterteilt und folgen dem Gelände, statt flach in der Luft zu hängen.
    const pos = [], col = [], tmp = new T.Color(), STUECKE = 8;
    const streifen = (p1, p2, innen, c, r, breite, farbe, alpha) => {
      const [ix, iz] = innen;
      const P = (t, w) => { const x = p1[0] + (p2[0] - p1[0]) * t + ix * w, z = p1[1] + (p2[1] - p1[1]) * t + iz * w; return [x, bodenAn(x, z, c, r) + 0.06, z]; };
      tmp.set(farbe);
      for (let i = 0; i < STUECKE; i++) {
        const t1 = i / STUECKE, t2 = (i + 1) / STUECKE;
        const a = P(t1, 0), b = P(t2, 0), d = P(t2, breite), e = P(t1, breite);
        for (const p of [a, b, d, a, d, e]) { pos.push(...p); col.push(tmp.r, tmp.g, tmp.b, alpha); }
      }
    };
    for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) {
      const t = besitz(c, r);
      for (const [nc, nr] of nachbarn(c, r)) {
        const u = besitz(nc, nr); if (!t || !u || t === u) continue;
        const [x, z] = weltPos(c, r), [nx, nz] = weltPos(nc, nr);
        const ecken = hexEcken(c, r).sort((p, q) => Math.hypot(p[0] - nx, p[1] - nz) - Math.hypot(q[0] - nx, q[1] - nz)).slice(0, 2);
        const l = Math.hypot(x - nx, z - nz), innen = [(x - nx) / l, (z - nz) / l];
        streifen(ecken[0], ecken[1], innen, c, r, 0.09, farben[t], 0.95);
        streifen([ecken[0][0] + innen[0] * 0.09, ecken[0][1] + innen[1] * 0.09], [ecken[1][0] + innen[0] * 0.09, ecken[1][1] + innen[1] * 0.09], innen, c, r, 0.22, farben[t], 0.22);
      }
    }
    if (pos.length) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 4));
      const band = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide }));
      band.renderOrder = 3; frontGruppe.add(band);
    }
  }
  // Besitz eines Feldzeichens anzeigen (farbe null = niemand)
  function feldzeichenFarbe(c, r, farbe) {
    const fz = fahnen.get(c + ',' + r); if (!fz) return;
    veraendert();
    fz.userData.tuchMat.color.set(farbe || '#7d776b'); fz.userData.ringMat.color.set(farbe || '#cfc6b2');
    fz.userData.ringMat.opacity = farbe ? 0.5 : 0.22; fz.userData.blitz = 1;
  }
  // Dasselbe Gelände, frisch aufgebaut (im Hintergrund vorbereitet) und seitdem unverändert: nichts neu bauen
  let gebaut = null;
  const signatur = felder => felder.map(z => z.map(f => f.typ + (f.kristall ? 'k' : '') + (f.stellung ? 's' : '')).join(',')).join(';');
  const veraendert = () => { if (gebaut) gebaut.frisch = false; };
  function gelaende(felder) {
    const sig = signatur(felder);
    if (gebaut?.frisch && gebaut.sig === sig) { aktuelleFelder = felder; HEXE = hexInfo(felder); return; }
    gebaut = { sig, frisch: true };
    aktuelleFelder = felder;
    HEXE = hexInfo(felder);
    gelaendeNetz();
    wasserAnpassen();
    for (const o of [...hexGruppe.children]) { hexGruppe.remove(o); o.traverse(m => { if (m.geometry && !m.isInstancedMesh) m.geometry.dispose?.(); }); }
    kristalle.clear(); fahnen.clear(); for (const o of gasObj.values()) o.removeFromParent(); gasObj.clear();
    const r2 = zufall(felder.length * 977 + felder[0].length);
    const statisch = new T.Group();
    for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) {
      const f = felder[r][c], [x, z] = weltPos(c, r), y = boden(c, r);
      if (f.typ === 'deckung') statisch.add(sandsackNest(x, y, z, r2));
      else if (f.typ === 'wand') statisch.add(ruinenStueck(x, y, z, r2));
      else if (f.typ === 'draht') drahtHex(statisch, x, z, r2);
      else if (f.typ === 'graben') {
        const frei = [];
        const nb = nachbarnRichtung(c, r);
        for (let i = 0; i < 6; i++) { const q = nb[i]; if (!q || felder[q[1]][q[0]].typ !== 'graben') frei.push(i); }
        statisch.add(grabenWaende(x, y + 0.02, z, frei, r2));
      }
      else if (f.typ === 'grube') grubenRand(statisch, felder, c, r, r2);
      else if (f.typ === 'hoehe') huegelDeko(statisch, felder, c, r, r2);
      if (f.kristall) { const k = kristall(x, y, z, r2); hexGruppe.add(k); kristalle.set(c + ',' + r, k); }
      if (f.stellung) { const fz = feldzeichen(x, y, z, r2); hexGruppe.add(fz); fahnen.set(c + ',' + r, fz); }
    }
    for (const b of brueckenGruppen(felder)) statisch.add(bruecke(b, felder, r2));
    hexGruppe.add(statisch);
    // Lose Kulisse: über der Grube ausblenden
    const links = felder.some(z => z[0].typ === 'grube' || z[0].typ === 'bruecke'), rechts = felder.some(z => z[SPALTEN - 1].typ === 'grube' || z[SPALTEN - 1].typ === 'bruecke');
    for (const o of lose.children) {
      if (o.userData.seite) o.visible = !(o.userData.seite < 0 ? links : rechts);
      if (o.userData.kreuz) { const h = hoehe(o.position.x, o.position.z); o.visible = h > -0.25; o.position.y = h; }
    }
  }
  // Nachbarn in Kantenreihenfolge (Kante 0 = rechts oben … wie kanteMitte)
  function nachbarnRichtung(c, r) {
    const [x, z] = weltPos(c, r), out = new Array(6).fill(null);
    for (const [nc, nr] of nachbarn(c, r)) {
      const [nx, nz] = weltPos(nc, nr), a = Math.atan2(nz - z, nx - x);
      const i = ((Math.round((a - Math.PI / 3) / (Math.PI / 3)) % 6) + 6) % 6;
      out[i] = [nc, nr];
    }
    return out;
  }
  function boden(c, r) {
    const [x, z] = weltPos(c, r);
    if (aktuelleFelder && aktuelleFelder[r]?.[c]?.typ === 'bruecke') return BRUECKE_HOEHE;
    return hoehe(x, z);
  }
  function kristallWeg(c, r) { veraendert(); const k = kristalle.get(c + ',' + r); if (k) { k.removeFromParent(); kristalle.delete(c + ',' + r); } }
  function kristallHin(c, r) { if (kristalle.has(c + ',' + r)) return; veraendert(); const [x, z] = weltPos(c, r), k = kristall(x, boden(c, r), z, Math.random); hexGruppe.add(k); kristalle.set(c + ',' + r, k); }
  const mauerTeile = new Map();
  function mauer(c, r) { veraendert(); const [x, z] = weltPos(c, r), m = ruinenStueck(x, boden(c, r), z, Math.random); hexGruppe.add(m); mauerTeile.set(c + ',' + r, m); }
  // Eine Barriere vergeht: die Mauer verschwindet wieder
  // Lebendes Banner des Anführers: ein Feldzeichen in der Farbe der Bande, solange es steht
  const bannerTeile = new Map();
  function lebendesBanner(c, r, farbe) {
    const [x, z] = weltPos(c, r), b = feldzeichen(x - 0.42, boden(c, r), z + 0.3, Math.random);
    b.userData.tuchMat.color.set(farbe || '#E3B95A'); b.userData.tuchMat.emissive.set('#3a2a08'); b.userData.ringMat.color.set('#E3B95A'); b.userData.ringMat.opacity = 0.55;
    hexGruppe.add(b); bannerTeile.set(c + ',' + r, b);
  }
  function lebendesBannerWeg(c, r) { const b = bannerTeile.get(c + ',' + r); if (!b) return; b.removeFromParent(); bannerTeile.delete(c + ',' + r); }
  function mauerWeg(c, r) { const m = mauerTeile.get(c + ',' + r); if (!m) return; veraendert(); m.removeFromParent(); mauerTeile.delete(c + ',' + r); }
  // Gas und Rauch: Wolken pro Feld, wird mit dem Zustand der Felder abgeglichen
  function wolken(zustand) {
    const soll = new Map();
    for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) {
      const f = zustand[r][c];
      if (f.gas) soll.set(c + ',' + r + ':' + f.gas.art, GAS[f.gas.art]?.farbe || '#B9B24A');
      if (f.rauch > 0) soll.set(c + ',' + r + ':rauch', '#8a8f91');
    }
    if (soll.size || gasObj.size) veraendert();
    for (const [k, o] of gasObj) if (!soll.has(k)) { o.userData.weg = true; }
    for (const [k, farbe] of soll) {
      if (gasObj.has(k) && !gasObj.get(k).userData.weg) continue;
      const [c, r] = k.split(':')[0].split(',').map(Number), [x, z] = weltPos(c, r), y = boden(c, r);
      const g = new T.Group(); g.position.set(x, y, z); g.userData.zeit = 0;
      // Sprites werden nicht beleuchtet: Farbe abdunkeln, sonst leuchten die Wolken in der Nacht
      const ton = new T.Color(farbe).multiplyScalar(k.endsWith('rauch') ? 0.55 : 0.5);
      for (let i = 0; i < 6; i++) {
        const s = new T.Sprite(new T.SpriteMaterial({ map: gasTex, color: ton, transparent: true, opacity: 0, depthWrite: false }));
        s.position.set((Math.random() - 0.5) * 1.1, 0.25 + Math.random() * 0.4, (Math.random() - 0.5) * 1.1); s.scale.set(1.5 + Math.random() * 0.8, 0.8 + Math.random() * 0.4, 1);
        s.userData.ph = Math.random() * 6; g.add(s);
      }
      hexGruppe.add(g); gasObj.set(k, g);
    }
  }
  function update(dt, zeit) {
    for (const f of feuer) if (f.userData.licht) f.userData.licht.intensity = 14 * (0.85 + Math.sin(zeit * 11 + f.position.x) * 0.1 + Math.sin(zeit * 5.7) * 0.05);
    for (const nb of nebel.children) { nb.position.x += nb.userData.v * dt; nb.material.rotation += nb.userData.v * dt * 0.1; }
    const ap2 = asche.geometry.attributes.position;
    for (let i = 0; i < ap2.count; i += 2) { let y = ap2.getY(i) - dt * 0.18; if (y < 0) y += 7; ap2.setY(i, y); }
    ap2.needsUpdate = true;
    for (const [k, g] of gasObj) {
      g.userData.zeit += dt;
      const ziel = g.userData.weg ? 0 : 0.34;
      for (const s of g.children) {
        s.material.opacity += (ziel - s.material.opacity) * Math.min(1, dt * 2);
        s.position.y = 0.3 + Math.sin(zeit * 0.7 + s.userData.ph) * 0.1; s.material.rotation += dt * 0.15;
      }
      if (g.userData.weg && g.children[0].material.opacity < 0.02) { g.removeFromParent(); gasObj.delete(k); }
    }
    for (const fz of fahnen.values()) {
      const u = fz.userData; u.tuch.rotation.y = Math.sin(zeit * 1.1 + u.ph) * 0.22 + 0.1; u.tuch.rotation.x = Math.sin(zeit * 1.7 + u.ph) * 0.05;
      if (u.blitz > 0) { u.blitz = Math.max(0, u.blitz - dt * 1.5); u.tuchMat.emissive.copy(u.tuchMat.color).multiplyScalar(u.blitz * 0.6); }
    }
  }
  // ---------- Irrlichter (nur in der Titelszene) ----------
  const irrlichter = new T.Group(); irrlichter.visible = false; gr.add(irrlichter);
  {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g2 = c.getContext('2d'), grad = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(240,248,210,1)'); grad.addColorStop(0.18, 'rgba(214,226,160,.85)'); grad.addColorStop(0.5, 'rgba(170,190,120,.18)'); grad.addColorStop(1, 'rgba(150,170,110,0)');
    g2.fillStyle = grad; g2.fillRect(0, 0, 64, 64);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const zr = zufall(4242);
    for (let i = 0; i < 9; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.9 }));
      sp.userData = { x: (zr() - 0.5) * 2 * (BX + 4), z: (zr() - 0.5) * 2 * (BZ + 3), ph: zr() * 10, sp: 0.15 + zr() * 0.25, r: 0.8 + zr() * 1.6 };
      sp.scale.setScalar(0.42 + zr() * 0.3);
      irrlichter.add(sp);
    }
  }
  const updateAlt = update;
  update = (dt, zeit) => {
    updateAlt(dt, zeit);
    if (!irrlichter.visible) return;
    for (const sp of irrlichter.children) {
      const u = sp.userData, t = zeit * u.sp + u.ph;
      const x = u.x + Math.sin(t) * u.r + Math.sin(t * 2.3) * 0.3, z = u.z + Math.cos(t * 0.8) * u.r;
      sp.position.set(x, hoehe(x, z) + 0.7 + Math.sin(t * 1.7) * 0.25, z);
      sp.material.opacity = 0.55 + Math.sin(t * 5.1) * 0.2 + Math.sin(t * 13.7) * 0.1;
    }
  };
  const irrlichterZeigen = an => { irrlichter.visible = an; };
  return { gruppe: gr, sockelErde, feuer, sonne, gelaende, boden, kristallWeg, kristallHin, feldzeichenFarbe, frontZeigen, mauer, mauerWeg, banner: lebendesBanner, bannerWeg: lebendesBannerWeg, wolken, get update() { return update; }, raster, irrlichterZeigen };
}
export { BX, BZ };
