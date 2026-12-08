// Die Lichtung: düsterer, lichter Wald auf sanften Hügeln (ersetzt das graue Testgelände, das bleibt unter ?karte=test).
// Wenige große Bäume mit hohen Kronen, dazwischen viel Freifläche. Übungsplatz, Kampfplatz und Start liegen eben auf Höhe 0,
// sonst wellt sich der Boden; am Rand steigt er zu einem steilen Wall an (nicht begehbar), dahinter verschwindet alles im Nebel.
// Bäume und Felsen sind vorerst eigene einfache Formen; die Bäume aus Blender ersetzen sie (gleiche Plätze, gleiche Kollision).
// Zufällige Wiederkehr-Punkte: spawns (Lichtungen ohne Baum in der Nähe, Blick zur Mitte).
import * as T from 'drei';
import { festesNetz, festeSaeule, R } from './physik.js?v=n0.16c';

export const START = new T.Vector3(0, 0, 6);
export const TITEL = 'Lichtung', UNTER = 'Hügel und dunkler Wald, Übungsplatz und Kampfplatz';
export const NACHT_HELL = 3.4;              // Waldboden ist dunkel: nachts mehr Mondlicht, sonst sieht man nichts
export const START_BLICK = 0;              // Kamera schaut nach -Z

const MITTE = { x: 6, z: 28 };              // Mitte der begehbaren Fläche
const RAND = 96;                            // ab hier steigt der Wall an
const GROESSE = 280, TEILE = 140;           // Bodennetz: 280 m, 2-m-Raster

// Ebene Plätze: Kreise [x, z, r] und Rechtecke [x0, z0, x1, z1]; weicher Übergang über UEBERGANG m
const KREISE = [[0, 6, 9], [-16, 50, 12.5]];
const RECHTECKE = [[-4, 24, 30, 70]];
const UEBERGANG = 12;

// ---------- feste Zufallszahlen (gleich bei jedem Laden und für beide Spieler zu zweit) ----------
function zufall(saat) { let s = saat >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const glatt = t => t * t * (3 - 2 * t);
function rauschen(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = glatt(x - i), fz = glatt(z - j);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

// 0 auf ebenen Plätzen, 1 im freien Gelände
function frei(x, z) {
  let f = 1;
  for (const [cx, cz, r] of KREISE) { const d = Math.hypot(x - cx, z - cz) - r; f = Math.min(f, glatt(Math.max(0, Math.min(1, d / UEBERGANG)))); }
  for (const [x0, z0, x1, z1] of RECHTECKE) { const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1); f = Math.min(f, glatt(Math.max(0, Math.min(1, Math.hypot(dx, dz) / UEBERGANG)))); }
  return f;
}

// Bodenhöhe an (x, z)
export function hoehe(x, z) {
  const h = (rauschen(x / 38 + 11, z / 38 + 5) - 0.5) * 9 + (rauschen(x / 17 + 3, z / 17 + 17) - 0.5) * 3.2 + (rauschen(x / 7, z / 7) - 0.5) * 0.5;
  const d = Math.hypot(x - MITTE.x, z - MITTE.z);
  const wall = d > RAND ? Math.min(30, ((d - RAND) / 10) ** 2 * 3) : 0;   // Wall, oben flach (sonst ragen die Ecken in den Himmel)
  return h * frei(x, z) + wall;
}

// ---------- Materialien ----------
function bodenMaterial() {
  const { positionWorld, normalWorld, mix, color, smoothstep, mx_fractal_noise_float, vec3, float } = T.TSL;
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.96, metalness: 0 });
  const p = positionWorld.xz;
  const gross = mx_fractal_noise_float(vec3(p.mul(0.045), 0.3), 3, 2.0, 0.5);
  const fein = mx_fractal_noise_float(vec3(p.mul(0.7), 1.7), 2, 2.0, 0.5);
  const steil = float(1).sub(normalWorld.y);
  // Moos, nackte Erde, Nadelstreu; an steilen Stellen Fels
  let c = mix(color('#1c2619'), color('#2a2118'), smoothstep(-0.15, 0.3, gross));
  c = mix(c, color('#352a1d'), smoothstep(0.15, 0.55, fein).mul(0.45));
  c = mix(c, color('#34342f'), smoothstep(0.1, 0.32, steil));
  m.colorNode = c.mul(fein.mul(0.22).add(0.92));
  m.roughnessNode = float(0.9).add(fein.mul(0.08));
  return m;
}
function rindeMaterial() {
  const { positionLocal, mix, color, smoothstep, mx_fractal_noise_float, vec3, atan } = T.TSL;
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.93, metalness: 0 });
  // Längsrillen: Rauschen gestreckt entlang des Stamms
  const w = atan(positionLocal.z, positionLocal.x);
  const n = mx_fractal_noise_float(vec3(w.mul(3.2), positionLocal.y.mul(0.35), 0.5), 3, 2.0, 0.55);
  m.colorNode = mix(color('#17130f'), color('#3a3128'), smoothstep(-0.25, 0.35, n));
  return m;
}
function kroneMaterial() {
  const { positionWorld, mix, color, smoothstep, mx_fractal_noise_float, vec3 } = T.TSL;
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0, flatShading: true });
  const n = mx_fractal_noise_float(vec3(positionWorld.mul(0.35)), 2, 2.0, 0.5);
  m.colorNode = mix(color('#0f1a12'), color('#233522'), smoothstep(-0.3, 0.4, n));
  return m;
}
function felsMaterial() {
  const { positionWorld, mix, color, smoothstep, mx_fractal_noise_float, vec3 } = T.TSL;
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0, flatShading: true });
  const n = mx_fractal_noise_float(vec3(positionWorld.mul(1.3)), 2, 2.0, 0.5);
  m.colorNode = mix(color('#2b2b27'), color('#4a4840'), smoothstep(-0.3, 0.5, n));
  return m;
}

// ---------- Formen ----------
// Stamm mit Wurzelanlauf: Höhe 1, Radius 1 in Brusthöhe (wird je Baum skaliert)
function stammForm() {
  const p = [];
  const stufen = [[0, 2.1], [0.012, 1.7], [0.03, 1.3], [0.06, 1.08], [0.12, 1.0], [0.4, 0.86], [0.7, 0.66], [0.92, 0.5], [1, 0.38]];
  for (const [y, r] of stufen) p.push(new T.Vector2(r, y));
  const g = new T.LatheGeometry(p, 14);
  // Wurzelanlauf leicht unregelmäßig (Brettwurzeln)
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), w = Math.atan2(z, x);
    const unten = Math.max(0, 1 - y / 0.08);
    const f = 1 + unten * (0.35 * Math.max(0, Math.sin(w * 5)) ** 3) + (1 - unten) * 0.03 * Math.sin(w * 7 + y * 40);
    pos.setX(i, x * f); pos.setZ(i, z * f);
  }
  g.computeVertexNormals();
  return g;
}
// Kronen-Ballen: verbeulte Kugel
function ballenForm(r, saat) {
  const g = new T.IcosahedronGeometry(1, 2);
  const pos = g.attributes.position, z = zufall(saat);
  const beule = Array.from({ length: 6 }, () => new T.Vector3(z() - 0.5, z() - 0.5, z() - 0.5).normalize());
  const v = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let f = 1;
    for (const b of beule) f += 0.28 * Math.max(0, v.dot(b)) ** 3;
    f += (hash(Math.round(v.x * 9), Math.round(v.z * 9 + v.y * 5)) - 0.5) * 0.22;
    v.multiplyScalar(f * r); v.y *= 0.62;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
function felsForm(saat) {
  const g = new T.IcosahedronGeometry(1, 1);
  const pos = g.attributes.position, z = zufall(saat);
  for (let i = 0; i < pos.count; i++) {
    const f = 0.78 + z() * 0.4;
    pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * 0.62, pos.getZ(i) * f);
  }
  g.computeVertexNormals();
  return g;
}

export function gelaendeBauen(szene, welt) {
  const gruppe = new T.Group();
  szene.add(gruppe);

  // ---------- Boden ----------
  const geo = new T.PlaneGeometry(GROESSE, GROESSE, TEILE, TEILE);
  geo.rotateX(-Math.PI / 2);
  geo.translate(MITTE.x, 0, MITTE.z);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hoehe(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const boden = new T.Mesh(geo, bodenMaterial());
  boden.receiveShadow = true;
  gruppe.add(boden);
  festesNetz(welt, geo, true);

  // ---------- Bäume: wenige, groß, mit Abstand; am Rand dichter ----------
  const zz = zufall(4711);
  const baeume = [];
  const eben = (x, z, rand) => frei(x, z) > 0.98 && Math.hypot(x - MITTE.x, z - MITTE.z) < RAND + 14 && frei(x - rand, z) > 0.9 && frei(x + rand, z) > 0.9 && frei(x, z - rand) > 0.9 && frei(x, z + rand) > 0.9;
  for (let versuch = 0; versuch < 6000 && baeume.length < 80; versuch++) {
    const x = MITTE.x + (zz() - 0.5) * 2 * (RAND + 12), z = MITTE.z + (zz() - 0.5) * 2 * (RAND + 12);
    const d = Math.hypot(x - MITTE.x, z - MITTE.z);
    if (!eben(x, z, 4)) continue;
    const abstand = d > RAND - 16 ? 11 : 21;
    if (baeume.some(b => Math.hypot(b.x - x, b.z - z) < Math.min(abstand, b.abstand))) continue;
    const r = 0.5 + zz() * 0.45, h = 24 + zz() * 12;
    baeume.push({ x, z, r, h, abstand, y: Math.min(hoehe(x - r, z), hoehe(x + r, z), hoehe(x, z - r), hoehe(x, z + r)) - 0.15, dreh: zz() * Math.PI * 2 });
  }
  const stamm = new T.InstancedMesh(stammForm(), rindeMaterial(), baeume.length);
  stamm.castShadow = true; stamm.receiveShadow = true;
  const m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), achse = new T.Vector3(0, 1, 0);
  baeume.forEach((b, i) => {
    m4.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(achse, b.dreh), s.set(b.r, b.h, b.r));
    stamm.setMatrixAt(i, m4);
    festeSaeule(welt, { x: b.x, y: b.y + b.h * 0.25, z: b.z }, b.h * 0.25, b.r * 0.95);
  });
  gruppe.add(stamm);
  // Kronen: 5 Ballen je Baum, hoch oben (unten bleibt der Blick frei)
  const ballen = [0, 1, 2].map(k => ballenForm(1, 90 + k));
  const JE = 9;
  const kronen = ballen.map(g => { const m = new T.InstancedMesh(g, kroneMaterial(), baeume.length * 4); m.castShadow = true; m.receiveShadow = true; m.count = 0; gruppe.add(m); return m; });
  baeume.forEach((b, i) => {
    for (let k = 0; k < JE; k++) {
      // ein Kern oben, darum Ballen in zwei Lagen; unten bleibt der Stamm lang frei
      const a = b.dreh + k * 2.39996, weit = k === 0 ? 0 : b.r * (3.5 + zz() * 6.5);
      const gr = (k === 0 ? 4.6 : 2.4 + zz() * 2.2) * (0.85 + b.r * 0.35);
      const y = b.y + b.h * (k === 0 ? 0.95 : 0.74 + zz() * 0.2);
      const ziel = kronen[(i + k) % 3];
      if (ziel.count >= baeume.length * 4) continue;
      m4.compose(p.set(b.x + Math.cos(a) * weit, y, b.z + Math.sin(a) * weit), q.setFromAxisAngle(achse, a), s.set(gr * (1 + zz() * 0.4), gr * 0.8, gr));
      ziel.setMatrixAt(ziel.count++, m4);
    }
  });

  // ---------- Felsen ----------
  const felsen = [];
  for (let versuch = 0; versuch < 800 && felsen.length < 26; versuch++) {
    const x = MITTE.x + (zz() - 0.5) * 2 * RAND, z = MITTE.z + (zz() - 0.5) * 2 * RAND;
    if (!eben(x, z, 3) || baeume.some(b => Math.hypot(b.x - x, b.z - z) < 4) || felsen.some(f => Math.hypot(f.x - x, f.z - z) < 10)) continue;
    felsen.push({ x, z, r: 0.6 + zz() ** 2 * 1.8, dreh: zz() * 6.3 });
  }
  const felsGeo = felsForm(7);
  const fels = new T.InstancedMesh(felsGeo, felsMaterial(), Math.max(1, felsen.length));
  fels.castShadow = true; fels.receiveShadow = true;
  felsen.forEach((f, i) => {
    const y = hoehe(f.x, f.z) + f.r * 0.12;
    m4.compose(p.set(f.x, y, f.z), q.setFromAxisAngle(achse, f.dreh), s.set(f.r * 1.3, f.r, f.r));
    fels.setMatrixAt(i, m4);
    welt.createCollider(R.ColliderDesc.ball(f.r * 0.85).setTranslation(f.x, y, f.z));
  });
  fels.count = felsen.length;
  gruppe.add(fels);

  // ---------- Übungsplatz: Puppen (aufgestellt in start.js), gleiche Plätze wie im Testgelände ----------
  const puppen = [];
  for (const x of [12, 15, 18]) puppen.push([x, 30, Math.PI]);
  for (const [x, zz2] of [[2.5, 36], [5.5, 51], [3.5, 66]]) puppen.push([x, zz2, Math.PI]);
  for (const [x, zz2] of [[24, 34], [25.5, 35.1], [23, 35.7], [24.8, 36.8]]) puppen.push([x, zz2, Math.PI]);

  // ---------- Kampfplatz für den Testkampf: roter Kreis ----------
  const kampfplatz = { mitte: new T.Vector3(-16, 0, 50), radius: 9 };
  {
    const m = kampfplatz.mitte, r = kampfplatz.radius;
    const kreis = new T.Mesh(new T.RingGeometry(r - 0.09, r + 0.09, 128), new T.MeshBasicMaterial({ color: '#9e1c26' }));
    kreis.rotation.x = -Math.PI / 2; kreis.position.set(m.x, 0.014, m.z); gruppe.add(kreis);
    const innen = new T.Mesh(new T.RingGeometry(r - 0.5, r - 0.42, 128), new T.MeshBasicMaterial({ color: '#9e1c26', transparent: true, opacity: 0.45 }));
    innen.rotation.x = -Math.PI / 2; innen.position.set(m.x, 0.013, m.z); gruppe.add(innen);
    kampfplatz.eingang = new T.Vector3(m.x, 0, m.z - r - 2.6);
  }

  // ---------- Wiederkehr-Punkte: freie Stellen ohne Baum und Fels in der Nähe, nicht zu steil, Blick zur Mitte ----------
  const spawns = [{ p: START.clone(), blick: START_BLICK + Math.PI }];
  for (let versuch = 0; versuch < 3000 && spawns.length < 10; versuch++) {
    const w = zz() * Math.PI * 2, d = 26 + zz() * 50;
    const x = MITTE.x + Math.cos(w) * d, z = MITTE.z + Math.sin(w) * d;
    if (baeume.some(b => Math.hypot(b.x - x, b.z - z) < 6) || felsen.some(f => Math.hypot(f.x - x, f.z - z) < 4)) continue;
    if (spawns.some(s2 => Math.hypot(s2.p.x - x, s2.p.z - z) < 18)) continue;
    if (Math.hypot(x - kampfplatz.mitte.x, z - kampfplatz.mitte.z) < kampfplatz.radius + 4) continue;
    const y = hoehe(x, z), steil = Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => Math.abs(hoehe(x + a, z + b) - y)));
    if (steil > 0.35) continue;
    spawns.push({ p: new T.Vector3(x, y + 0.05, z), blick: Math.atan2(MITTE.x - x, MITTE.z - z) });
  }

  gruppe.updateMatrixWorld(true);
  return { gruppe, plattformen: [], parkour: null, puppen, kampfplatz, spawns, baeume };
}
