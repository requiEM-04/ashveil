// Die Lichtung: düsterer, lichter Wald auf sanften Hügeln (ersetzt das graue Testgelände, das bleibt unter ?karte=test).
// Wenige große Bäume mit hohen Kronen, dazwischen viel Freifläche. Übungsplatz, Kampfplatz und Start liegen eben auf Höhe 0,
// sonst wellt sich der Boden; am Rand steigt er zu einem steilen Wall an (nicht begehbar), dahinter verschwindet alles im Nebel.
// Bäume, Felsen, Totholz und Bodendecker kommen aus dem Blender-Bausatz (wald.js); hier stehen nur ihre Plätze und die
// Kollision. Lädt der Bausatz nicht, zeichnen einfache eigene Formen an denselben Plätzen.
// Zufällige Wiederkehr-Punkte: spawns (Lichtungen ohne Baum in der Nähe, Blick zur Mitte).
import * as T from 'drei';
import { festesNetz, festeSaeule, R } from './physik.js?v=n0.106';
import { Wald } from './wald.js?v=n0.106';
import { rauschTextur } from './rauschen.js?v=n0.106';

export const START = new T.Vector3(0, 0, 6);
export const TITEL = 'Lichtung', UNTER = 'Hügel und dunkler Wald, Abgang zur Krypta, Übungsplatz und Kampfplatz';
export const BODEN_TON = 'erde';            // Schritte und Einschläge: Waldboden
export const NACHT_HELL = 3.4;              // Waldboden ist dunkel: nachts mehr Mondlicht, sonst sieht man nichts
export const START_BLICK = 0;              // Kamera schaut nach -Z

const MITTE = { x: 6, z: 28 };              // Mitte der begehbaren Fläche
const RAND = 96;                            // ab hier steigt der Wall an
const GROESSE = 280, TEILE = 140;           // Bodennetz: 280 m, 2-m-Raster

// Ebene Plätze: Kreise [x, z, r] und Rechtecke [x0, z0, x1, z1]; weicher Übergang über UEBERGANG m
const KREISE = [[0, 6, 9], [-16, 50, 12.5]];
const RECHTECKE = [[-4, 24, 30, 70]];
const UEBERGANG = 12;
// Abgang zur Krypta (krypta.js): Tor nach +Z, 24 m vor dem Start. Die Rückseite der Mauer (lokal z = −0,42) liegt genau auf
// einer Rasterlinie des Bodennetzes (z = −18), dahinter ist es unter dem Hügel ausgeschnitten (loch: x0, z0, x1, z1), sonst
// schnitte der Boden auf Höhe 0 durch Treppe und Gewölbe. Eben im Umkreis eben, ohne Bäume, Felsen und Gras im Bereich bereich.
export const KRYPTA = { x: 0, y: 0, z: -17.58, dreh: 0, loch: [-2, -24, 2, -18], eben: [0, -20, 11], bereich: [-8.5, -29, 8.5, -13] };
const imKryptaBereich = (x, z, r = 0) => { const [x0, z0, x1, z1] = KRYPTA.bereich; return x > x0 - r && x < x1 + r && z > z0 - r && z < z1 + r; };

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

// eben um die Krypta (eigener Faktor, damit Bäume und Felsen ihre alten Plätze behalten)
function kryptaFrei(x, z) { const [cx, cz, r] = KRYPTA.eben, d = Math.hypot(x - cx, z - cz) - r; return glatt(Math.max(0, Math.min(1, d / UEBERGANG))); }
// Bodenhöhe an (x, z)
export function hoehe(x, z) {
  const h = (rauschen(x / 38 + 11, z / 38 + 5) - 0.5) * 9 + (rauschen(x / 17 + 3, z / 17 + 17) - 0.5) * 3.2 + (rauschen(x / 7, z / 7) - 0.5) * 0.5;
  const d = Math.hypot(x - MITTE.x, z - MITTE.z);
  const wall = d > RAND ? Math.min(30, ((d - RAND) / 10) ** 2 * 3) : 0;   // Wall, oben flach (sonst ragen die Ecken in den Himmel)
  return h * frei(x, z) * kryptaFrei(x, z) + wall;
}

// ---------- Materialien ----------
// Waldboden: Laubstreu als Kachel (rollenspiel/texturen/, selbst gezeichnet, Werkzeug werkzeuge/waldboden_backen.mjs),
// zwei Lagen in verschiedener Größe und Drehung gegen sichtbare Wiederholung; dazu Moosflecken und an steilen Stellen Fels.
// Höhe der Blätter und Zweige als Bump (nicht auf „leicht“).
// Rauschen gebacken wie auf Insel 1 (rauschen.js, gleiche Frequenzen): sieben Rausch-Oktaven je Bildpunkt kosteten im Messlauf
// gut ein Viertel der Bildzeit. Anisotrope Filterung je Stufe (8 nur auf „hoch“).
const TEXTUREN = new URL('../texturen/', import.meta.url).href;
function bodenMaterial(stufe) {
  const { positionWorld, normalWorld, mix, color, smoothstep, vec2, float, texture, bumpMap } = T.TSL;
  const aniso = stufe === 'hoch' ? 8 : stufe === 'mittel' ? 4 : 2;
  const lade = (name, farbe) => {
    const t = new T.TextureLoader().load(TEXTUREN + name);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso;
    if (farbe) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const laubT = lade('waldboden_farbe.jpg', true), hoeheT = lade('waldboden_hoehe.jpg', false);
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const p = positionWorld.xz;
  const KACHEL = 2.6;                                   // m je Kachel (Eichenblatt gut 10 cm)
  const uv1 = p.div(KACHEL);
  const uv2 = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8))).div(KACHEL * 1.73).add(0.37);
  const rausch = (frequenz, periode, kanal) => texture(rauschTextur(), p.mul(frequenz / periode))[kanal].sub(0.5).mul(2);
  const gross = rausch(0.045, 8, 'r'), mittel = rausch(0.16, 16, 'g'), fein = rausch(0.7, 16, 'b');
  const steil = float(1).sub(normalWorld.y);
  const lage = smoothstep(-0.12, 0.12, mittel);
  const laub = mix(texture(laubT, uv1).rgb, texture(laubT, uv2).rgb, lage);
  // Laub mal dichter und heller, mal feucht und dunkel; Moosflecken; an steilen Stellen Fels
  let c = laub.mul(mix(float(0.78), float(1.05), smoothstep(-0.3, 0.35, gross)));
  const moos = smoothstep(0.08, 0.38, gross.negate()).mul(smoothstep(-0.2, 0.3, fein).mul(0.5).add(0.45));
  c = mix(c, color('#1c2619').mul(fein.mul(0.3).add(0.9)), moos.mul(0.8));
  c = mix(c, color('#34342f').mul(fein.mul(0.22).add(0.92)), smoothstep(0.1, 0.32, steil));
  m.colorNode = c;
  m.roughnessNode = float(0.9).add(fein.mul(0.06));
  if (stufe !== 'leicht') m.normalNode = bumpMap(texture(hoeheT, uv1), float(0.03).mul(float(1).sub(moos.mul(0.6))));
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

export function gelaendeBauen(szene, welt, { stufe = 'mittel' } = {}) {
  const gruppe = new T.Group();
  szene.add(gruppe);

  // ---------- Boden ----------
  const geo = new T.PlaneGeometry(GROESSE, GROESSE, TEILE, TEILE);
  geo.rotateX(-Math.PI / 2);
  geo.translate(MITTE.x, 0, MITTE.z);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hoehe(pos.getX(i), pos.getZ(i)));
  // unter dem Krypta-Hügel ausschneiden (Bild und Kollision; der Hügel aus dem Modell deckt das Loch)
  {
    const [x0, z0, x1, z1] = KRYPTA.loch, alt = geo.index.array, neu = [];
    for (let i = 0; i < alt.length; i += 3) {
      const cx = (pos.getX(alt[i]) + pos.getX(alt[i + 1]) + pos.getX(alt[i + 2])) / 3, cz = (pos.getZ(alt[i]) + pos.getZ(alt[i + 1]) + pos.getZ(alt[i + 2])) / 3;
      if (cx > x0 && cx < x1 && cz > z0 && cz < z1) continue;
      neu.push(alt[i], alt[i + 1], alt[i + 2]);
    }
    geo.setIndex(neu);
  }
  geo.computeVertexNormals();
  const boden = new T.Mesh(geo, bodenMaterial(stufe));
  boden.receiveShadow = true;
  gruppe.add(boden);
  festesNetz(welt, geo, true);

  // ---------- Bäume: wenige, groß, mit Abstand; am Rand dichter und mehr Tannen ----------
  const zz = zufall(4711);
  const wahl = (tabelle) => { let r = zz(); for (const [n, w] of tabelle) { if ((r -= w) < 0) return n; } return tabelle[0][0]; };
  const INNEN = [['buche', 0.4], ['eiche', 0.4], ['tot', 0.2]], AUSSEN = [['tanne', 0.55], ['buche', 0.2], ['eiche', 0.15], ['tot', 0.1]];
  const baeume = [];
  const eben = (x, z, rand) => frei(x, z) > 0.98 && Math.hypot(x - MITTE.x, z - MITTE.z) < RAND + 14 && frei(x - rand, z) > 0.9 && frei(x + rand, z) > 0.9 && frei(x, z - rand) > 0.9 && frei(x, z + rand) > 0.9;
  const tief = (x, z, r) => Math.min(hoehe(x - r, z), hoehe(x + r, z), hoehe(x, z - r), hoehe(x, z + r), hoehe(x, z));
  for (let versuch = 0; versuch < 6000 && baeume.length < 80; versuch++) {
    const x = MITTE.x + (zz() - 0.5) * 2 * (RAND + 12), z = MITTE.z + (zz() - 0.5) * 2 * (RAND + 12);
    const d = Math.hypot(x - MITTE.x, z - MITTE.z);
    if (!eben(x, z, 4)) continue;
    const abstand = d > RAND - 16 ? 12 : 21;
    if (baeume.some(b => Math.hypot(b.x - x, b.z - z) < Math.min(abstand, b.abstand))) continue;
    const sorte = wahl(d > RAND - 16 ? AUSSEN : INNEN), gr = 0.85 + zz() * 0.3, dreh = zz() * Math.PI * 2;
    if (imKryptaBereich(x, z, 6)) continue;   // nach dem Ziehen, sonst verschiebt sich der ganze Wald
    baeume.push({ x, z, sorte, gr, abstand, y: tief(x, z, 1) - 0.05, dreh, r: 0.75 * gr, h: 30 * gr });
  }
  const STAMM = { eiche: 0.95, buche: 0.69, tanne: 0.6, tot: 0.8 };   // Kollisions-Radius aus den Extras der Bausatz-Dateien
  for (const b of baeume) festeSaeule(welt, { x: b.x, y: b.y + 4 * b.gr, z: b.z }, 4 * b.gr, STAMM[b.sorte] * b.gr);

  // ---------- Felsen ----------
  const felsen = [];
  const FELS = [['fels_gross', 2.1], ['fels_mittel', 1.25], ['fels_flach', 1.55]];   // Art, halbe Breite in der Datei
  for (let versuch = 0; versuch < 800 && felsen.length < 26; versuch++) {
    const x = MITTE.x + (zz() - 0.5) * 2 * RAND, z = MITTE.z + (zz() - 0.5) * 2 * RAND;
    if (!eben(x, z, 3) || baeume.some(b => Math.hypot(b.x - x, b.z - z) < 4) || felsen.some(f => Math.hypot(f.x - x, f.z - z) < 10)) continue;
    const r = 0.6 + zz() ** 2 * 1.8, [art, halb] = FELS[Math.floor(zz() * 3)];
    const dreh = zz() * 6.3;
    if (imKryptaBereich(x, z, r + 1)) continue;
    felsen.push({ x, z, r, art, gr: r / halb, y: tief(x, z, r * 0.6) - 0.1, dreh, koll: r * 0.75 });
  }
  for (const f of felsen) welt.createCollider(R.ColliderDesc.ball(f.koll).setTranslation(f.x, f.y + f.koll * 0.35, f.z));

  // ---------- Totholz: Stümpfe, Liegestämme (außerhalb der Plätze), Astbruch ----------
  const holz = [];
  const frei2 = (x, z, r) => !baeume.some(b => Math.hypot(b.x - x, b.z - z) < r + 2) && !felsen.some(f => Math.hypot(f.x - x, f.z - z) < r + f.r) && !holz.some(h => Math.hypot(h.x - x, h.z - z) < r + 4);
  for (const [art, n, r, ab] of [['liegestamm', 5, 5, 40], ['stumpf_hoch', 5, 2, 20], ['stumpf_niedrig', 6, 1.8, 16], ['astbruch', 7, 2, 12]]) {
    let k = 0;
    for (let versuch = 0; versuch < 600 && k < n; versuch++) {
      const w = zz() * Math.PI * 2, d = ab + zz() * (RAND - ab - 4), x = MITTE.x + Math.cos(w) * d, z = MITTE.z + Math.sin(w) * d;
      if (!eben(x, z, r) || !frei2(x, z, r)) continue;
      const gr = 0.85 + zz() * 0.3, dreh = zz() * 6.3;
      if (imKryptaBereich(x, z, r)) continue;
      holz.push({ x, z, art, gr, y: tief(x, z, r * 0.5) - 0.04, dreh });
      if (art.startsWith('stumpf')) festeSaeule(welt, { x, y: holz.at(-1).y + 0.6 * gr, z }, 0.6 * gr, 0.55 * gr);
      if (art === 'liegestamm') {
        const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), holz.at(-1).dreh);
        welt.createCollider(R.ColliderDesc.cuboid(4.4 * gr, 0.42 * gr, 0.45 * gr).setTranslation(x, holz.at(-1).y + 0.42 * gr, z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
      }
      k++;
    }
  }

  // ---------- Bodendecker: Farn, Laubstreu, Gestrüpp an den Stämmen, Gras frei verteilt ----------
  const bodenTeile = [];
  const kampf = { x: -16, z: 50, r: 10 };
  const setze = (art, x, z, gr) => { if (Math.hypot(x - kampf.x, z - kampf.z) < kampf.r) return; const dreh = zz() * 6.3; if (imKryptaBereich(x, z)) return; bodenTeile.push({ art, x, z, y: hoehe(x, z) - 0.02, dreh, gr }); };
  for (const b of baeume) {
    if (b.sorte === 'tanne') continue;
    for (let k = 0; k < 9; k++) {
      const w = zz() * 6.28, d = 1.6 + zz() * 5.5, art = k < 4 ? 'farn' : k < 7 ? 'laubstreu' : 'gestruepp';
      setze(art, b.x + Math.cos(w) * d, b.z + Math.sin(w) * d, 0.8 + zz() * 0.6);
    }
  }
  for (const f of felsen) for (let k = 0; k < 3; k++) { const w = zz() * 6.28, d = f.r + 0.3 + zz() * 1.2; setze(k ? 'farn' : 'gestruepp', f.x + Math.cos(w) * d, f.z + Math.sin(w) * d, 0.7 + zz() * 0.5); }
  for (let k = 0; k < 1500; k++) {
    // Gras in Büscheln: ein Mittelpunkt, darum 3 Halme
    const w = zz() * 6.28, d = Math.sqrt(zz()) * (RAND + 6), x = MITTE.x + Math.cos(w) * d, z = MITTE.z + Math.sin(w) * d;
    if (Math.hypot(x, z - 6) < 4) continue;
    for (let j = 0; j < 3; j++) setze('gras', x + (zz() - 0.5) * 1.4, z + (zz() - 0.5) * 1.4, 0.7 + zz() * 0.7);
  }

  const wald = new Wald(gruppe, welt, { baeume, felsen, holz, boden: bodenTeile }, { stufe });
  wald.platzhalter = () => platzhalter(gruppe, baeume, felsen);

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
    if (baeume.some(b => Math.hypot(b.x - x, b.z - z) < 6) || felsen.some(f => Math.hypot(f.x - x, f.z - z) < 4) || holz.some(h => Math.hypot(h.x - x, h.z - z) < 6)) continue;
    if (spawns.some(s2 => Math.hypot(s2.p.x - x, s2.p.z - z) < 18)) continue;
    if (Math.hypot(x - kampfplatz.mitte.x, z - kampfplatz.mitte.z) < kampfplatz.radius + 4) continue;
    const y = hoehe(x, z), steil = Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => Math.abs(hoehe(x + a, z + b) - y)));
    if (steil > 0.35) continue;
    spawns.push({ p: new T.Vector3(x, y + 0.05, z), blick: Math.atan2(MITTE.x - x, MITTE.z - z) });
  }

  // ---------- Strohmänner (sterbliche Übungsgegner, kampf/strohmann.js): freie, flache Stellen rund um die Lichtung ----------
  // Mehr Stellen als Strohmänner: wer umfällt, steigt an einer anderen wieder aus der Erde
  const stroh = [];
  for (let versuch = 0; versuch < 4000 && stroh.length < 24; versuch++) {
    const w = zz() * Math.PI * 2, d = 9 + zz() * 46;
    const x = MITTE.x + Math.cos(w) * d, z = MITTE.z + Math.sin(w) * d;
    if (baeume.some(b2 => Math.hypot(b2.x - x, b2.z - z) < 3.2) || felsen.some(f => Math.hypot(f.x - x, f.z - z) < (f.r || 1) + 2) || holz.some(h => Math.hypot(h.x - x, h.z - z) < 3.5)) continue;
    if (puppen.some(([px, pz]) => Math.hypot(px - x, pz - z) < 5) || Math.hypot(x - START.x, z - START.z) < 9) continue;
    if (Math.hypot(x - kampfplatz.mitte.x, z - kampfplatz.mitte.z) < kampfplatz.radius + 3 || imKryptaBereich(x, z, 4)) continue;
    if (stroh.some(q => Math.hypot(q.x - x, q.z - z) < 7) || spawns.some(s2 => Math.hypot(s2.p.x - x, s2.p.z - z) < 3)) continue;
    const y = hoehe(x, z), steil = Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b2]) => Math.abs(hoehe(x + a, z + b2) - y)));
    if (steil > 0.3) continue;
    stroh.push({ x, y: y - 0.03, z, blick: Math.atan2(MITTE.x - x, MITTE.z - z) + (zz() - 0.5) * 1.2 });
  }

  gruppe.updateMatrixWorld(true);
  return { gruppe, plattformen: [], parkour: null, puppen, kampfplatz, spawns, baeume, wald, boden: boden.material, strohmaenner: { plaetze: stroh, anzahl: 7 } };
}

// Ersatz, falls der Bausatz nicht lädt: einfache Stämme, Kronen-Ballen und Felsen an denselben Plätzen (ohne Kollision, die steht schon)
function platzhalter(gruppe, baeume, felsen) {
  const stamm = new T.InstancedMesh(stammForm(), rindeMaterial(), Math.max(1, baeume.length));
  stamm.castShadow = true; stamm.receiveShadow = true;
  const m4 = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3(), achse = new T.Vector3(0, 1, 0);
  const zz = zufall(99);
  baeume.forEach((b, i) => { m4.compose(p.set(b.x, b.y, b.z), q.setFromAxisAngle(achse, b.dreh), s.set(b.r, b.h, b.r)); stamm.setMatrixAt(i, m4); });
  stamm.count = baeume.length;
  gruppe.add(stamm);
  const ballen = [0, 1, 2].map(k => ballenForm(1, 90 + k));
  const JE = 9;
  const kronen = ballen.map(g => { const m = new T.InstancedMesh(g, kroneMaterial(), baeume.length * 4); m.castShadow = true; m.receiveShadow = true; m.count = 0; gruppe.add(m); return m; });
  baeume.forEach((b, i) => {
    for (let k = 0; k < JE; k++) {
      const a = b.dreh + k * 2.39996, weit = k === 0 ? 0 : b.r * (3.5 + zz() * 6.5);
      const gr = (k === 0 ? 4.6 : 2.4 + zz() * 2.2) * (0.85 + b.r * 0.35);
      const y = b.y + b.h * (k === 0 ? 0.95 : 0.74 + zz() * 0.2);
      const ziel = kronen[(i + k) % 3];
      if (ziel.count >= baeume.length * 4) continue;
      m4.compose(p.set(b.x + Math.cos(a) * weit, y, b.z + Math.sin(a) * weit), q.setFromAxisAngle(achse, a), s.set(gr * (1 + zz() * 0.4), gr * 0.8, gr));
      ziel.setMatrixAt(ziel.count++, m4);
    }
  });
  const fels = new T.InstancedMesh(felsForm(7), felsMaterial(), Math.max(1, felsen.length));
  fels.castShadow = true; fels.receiveShadow = true;
  felsen.forEach((f, i) => { m4.compose(p.set(f.x, f.y + f.r * 0.22, f.z), q.setFromAxisAngle(achse, f.dreh), s.set(f.r * 1.3, f.r, f.r)); fels.setMatrixAt(i, m4); });
  fels.count = felsen.length;
  gruppe.add(fels);
}
