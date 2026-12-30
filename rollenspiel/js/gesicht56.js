// Eigene Gesichter für Leute aus derselben Datei: Nase, Kiefer, Kinn, Wangen, Augen, Mund werden am Netz verschoben, dazu Bart, Haar- und Hautton.
// Alle Köpfe der Figuren 5.6 kommen aus demselben Bau, die Augenmitte liegt immer an derselben Stelle. Es wird nichts nachgeladen: je Gesicht ein paar
// tausend Punkte (Lage und Richtung), Bilder, Gewichte und der Rest der Netze bleiben geteilt. Hut, Haube, Helm und alles über den Brauen bleibt unberührt.
import * as T from 'drei';

const MASS = [0.85, 0.834, 0.832], AUGE = { mann: [0, 1.924, 0.152], frau: [0, 1.9353, 0.1499] }, FRAU = /^(margarete|ilka)$/;
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const glocke = (a, b, c = 0) => Math.exp(-a * a - b * b - c * c);

// Werte: Längen in Millimetern, breit, kiefer, mund, nasebreit als Anteil. bart: ohne, kinn, schnurr (nur wo die Haut darunter hell gemalt ist: yahya, knecht),
// oder eine Zahl für die Länge: 0 anliegend, 1 wie in der Datei, 2 doppelt so lang.
// haar und haut: Farbfaktor [rot, grün, blau]; ohne Angabe gilt die Zeile in FIGUR (elbfurt.js).
export const GESICHTER = {
  // Lager und Stadt (Händler, Heiler, Jost, Konrad, Margarete, Ilka, Yahya tragen das Gesicht ihrer Datei)
  wache_sued: { kiefer: 0.08, breit: 0.03, krumm: 3, nase: 2, bart: 0.6 }, wache_westtor: { bart: 0.3, breit: -0.05, lang: 4, wange: -4, hoecker: 3, haar: [1.35, 1.2, 1.05] }, stadtwache_2: { lang: 5, breit: -0.05, nase: 5, hoecker: 3, kinn: 3 },
  posten: { kiefer: 0.08, nase: 4, hoecker: 3.5, breit: 0.02 }, posten_b: { bart: 0.35, breit: 0.07, nase: -2, nasebreit: 0.18, wange: 3, haar: [2.6, 2.7, 2.4], haut: [0.95, 0.84, 0.78] },
  steht_b: { bart: 0.15, lang: 4, kinn: 4, nase: 3, nasenspitze: -2, breit: -0.04 }, sitzt_b: { breit: 0.07, wange: 5, nase: -2, nasenspitze: 1.5, nasebreit: 0.16 },
  steht_a: { lang: 5, wange: -5, nase: 5, hoecker: 3.5, breit: -0.05 }, tross: { breit: -0.06, hoecker: 4, nase: 4, nasenspitze: -3, bart: 'schnurr' },
  rottmeister: { bart: 0.45, breit: 0.07, nase: 3, nasebreit: 0.18, krumm: 3, kiefer: 0.05, haar: [1.7, 1.9, 2.1] }, wachtmeister: { breit: 0.08, wange: 5, kiefer: 0.07, nase: 3, nasebreit: 0.22, braue: 2.5 },
  buergerin: { breit: 0.05, wange: 5, nase: -2, nasenspitze: 1.5, nasebreit: 0.08, lippen: 3, kinn: -3, augen: 1.5, haut: [0.98, 0.91, 0.87] },
  // Wadi Zahir. Der Karawanenführer und sein Bruder sehen sich ähnlich
  karawane: { bart: 1.35, breit: 0.09, wange: 3, nase: 6, hoecker: 4, nasebreit: 0.24, braue: 3, haar: [0.42, 0.5, 0.62], haut: [0.82, 0.66, 0.56] }, bruder: { bart: 0.35, breit: -0.05, lang: 3, nase: 6, hoecker: 4, nasebreit: 0.12, haar: [0.4, 0.47, 0.6], haut: [0.80, 0.65, 0.55] },
  gaertner_west: { bart: 0.6, breit: -0.09, lang: 5, wange: -8, nase: 5, nasenspitze: -5, haar: [2.2, 4.8, 9.5], haut: [0.76, 0.61, 0.51] }, gaertner_ost: { bart: 1.9, haar: [1.7, 1.8, 1.9], breit: -0.07, lang: 4, wange: -4, nase: 4, augen: -1.5 },
  waechter: { bart: 2.4, kiefer: 0.12, breit: 0.05, nase: -2, nasebreit: 0.18, braue: 3, haar: [0.35, 0.35, 0.38] }, ritter: { bart: 'schnurr', kiefer: 0.06, kinn: 5, nase: 3, hoecker: 3.5, haar: [0.3, 0.3, 0.33] },
  ritter_wund: { bart: 'ohne', breit: -0.04, nase: -2, nasenspitze: 1.5, lippen: 2.5, lang: -3 },
  vorsteherin: { joch: 5, hoecker: 4, nase: 6, lang: 3, breit: -0.05, wange: -5, braue: 2, haut: [0.74, 0.61, 0.52] }, geheilt_a: { wange: -5, breit: -0.05, nase: 5, nasenspitze: -4, lang: 4, haut: [0.84, 0.72, 0.63] },
  geheilt_b: { breit: 0.06, wange: 3, nase: -2, nasebreit: 0.22, lippen: 3, haut: [0.74, 0.61, 0.52] },
  // Kaltfjord. Mikkel hat Kiefer und Wangenknochen seiner Mutter Torunn
  torunn: { kiefer: 0.11, kinn: 4, braue: 3, nase: 3, wange: -5, joch: 5, lippen: -1, haut: [1.0, 0.92, 0.87] }, mikkel: { kiefer: 0.13, joch: 5, nase: 2, lang: -2, wange: -3, haut: [1.03, 0.95, 0.90] },
  eskil: { bart: 1.6, kiefer: 0.14, kinn: 4, lang: 3, nase: -2, krumm: 4, tief: 3, braue: 3, haar: [2.7, 3.9, 3.2], haut: [1.02, 0.93, 0.88] }, sprecherin: { breit: 0.10, wange: 8, nase: -2.5, nasebreit: 0.22, mund: 0.10, lippen: 1.5, haut: [1.05, 0.95, 0.90] },
  sitzt_pelz: { breit: 0.06, nase: 4, nasebreit: 0.2, wange: 3, haar: [1.6, 1.7, 1.9] }, wartet_frau: { breit: -0.09, lang: 6, nase: 6, nasenspitze: -5, wange: -6, haut: [0.98, 0.93, 0.90] }, wartet_mann: { kiefer: 0.10, kinn: 4, nasebreit: 0.18, braue: 3 },
  ragna: { joch: 5, kiefer: 0.08, breit: -0.03, nase: -1.5, nasenspitze: 1.2, hoecker: 1.5, krumm: 3, lippen: 1.5, augen: 2 }, hedda: { hoecker: 5, nase: 7, nasenspitze: -5, wange: -8, lang: 4, lippen: -2.5, winkel: -2, tief: 2, haut: [0.98, 0.90, 0.84] },
  deserteur: { bart: 0.2, breit: -0.07, wange: -6, nase: 3, krumm: -3, haar: [2.0, 1.3, 0.9] }, weberin: { breit: 0.05, nase: -3, lippen: 2, wange: 4, augen: 1, haar: [2.7, 1.5, 0.8] }, berend: { breit: 0.09, wange: 7, nase: 2, nasebreit: 0.28, lippen: 2, haut: [1.08, 0.96, 0.92] },
  letzter: { lang: 3, wange: -6, nase: 3, tief: 3 },
};

// Mehrere aus derselben Rolle nebeneinander (Runde am Feuer): 'steht_a#2' bekommt ein gewürfeltes, aber immer gleiches Gesicht
function gewuerfelt(name) {
  let q = 7; for (const c of name) q = (q * 31 + c.charCodeAt(0)) % 2147483647;
  const w = (a, b) => { q = q * 48271 % 2147483647; return a + (b - a) * q / 2147483647; }, ton = w(0.6, 1.9), h = w(0.88, 1.04);
  return { breit: w(-0.06, 0.07), kiefer: w(-0.03, 0.10), lang: w(-3, 5), kinn: w(-2, 4), wange: w(-5, 5), joch: w(-1, 4), nase: w(-2, 5), nasenspitze: w(-4, 1.5), hoecker: w(0, 3.5), nasebreit: w(-0.05, 0.2), krumm: w(-2.5, 2.5),
    lippen: w(-1.5, 2), braue: w(0, 2.5), bart: w(0.15, 0.9), haar: [ton, ton * w(0.8, 1.05), ton * w(0.65, 1.05)], haut: [h, h * w(0.90, 0.99), h * w(0.84, 0.97)] };
}

/** Verschiebung eines Punktes p = [quer, hoch, vor] in Metern, gemessen ab der Augenmitte */
function schieben(g, x, y, z, haar, raus) {
  const s = x < 0 ? -1 : 1, a = Math.abs(x), vorn = glatt(-0.075, -0.02, z), hals = glatt(-0.165, -0.122, y), mm = 0.001;
  let dx = 0, dy = 0, dz = 0;
  const unten = glatt(0.030, -0.015, y) * hals * glatt(-0.13, -0.06, z);
  if (g.breit) dx += x * g.breit * unten;
  if (g.kiefer) dx += x * g.kiefer * glocke((y + 0.085) / 0.032, 0) * hals * glatt(-0.12, -0.055, z);
  if (g.lang) dy -= g.lang * mm * glatt(-0.045, -0.105, y) * hals * glatt(-0.10, -0.03, z);
  if (g.kinn) dz += g.kinn * mm * glocke(x / 0.026, (y + 0.108) / 0.018) * vorn;
  if (g.kinnbreit) dx += s * g.kinnbreit * mm * glocke((a - 0.020) / 0.014, (y + 0.106) / 0.018) * vorn;
  if (g.wange) { const w = g.wange * mm * glocke((a - 0.047) / 0.017, (y + 0.050) / 0.022) * vorn; dx += s * w * 0.8; dz += w * 0.6; }
  if (g.joch) { const w = g.joch * mm * glocke((a - 0.053) / 0.015, (y + 0.018) / 0.012) * vorn; dx += s * w * 0.7; dz += w * 0.7; }
  if (g.mund) dx += x * g.mund * glocke(a / 0.040, (y + 0.071) / 0.014) * vorn;
  if (g.lippen) dz += g.lippen * mm * glocke(x / 0.024, (y + 0.071) / 0.010) * vorn;
  if (g.winkel) dy += g.winkel * mm * glocke((a - 0.026) / 0.010, (y + 0.071) / 0.012) * vorn;
  if (!haar) {
    const n = glatt(-0.012, 0.012, z);
    if (g.nase) dz += g.nase * mm * glocke(x / 0.013, (y + 0.034) / 0.015) * n;
    if (g.nasenspitze) dy += g.nasenspitze * mm * glocke(x / 0.014, (y + 0.037) / 0.012) * n;
    if (g.hoecker) dz += g.hoecker * mm * glocke(x / 0.009, (y + 0.012) / 0.011) * n;
    if (g.nasebreit) dx += x * g.nasebreit * glocke(a / 0.021, (y + 0.038) / 0.014) * n;
    if (g.krumm) dx += g.krumm * mm * glocke(x / 0.013, (y + 0.024) / 0.013) * n;
  }
  // Augen: um den Augapfel herum überall gleich viel, sonst träte er aus den Lidern
  const rx = (a - 0.031) / 0.025, ry = y / 0.022, auge = Math.exp(-((rx * rx + ry * ry) ** 2)) * vorn;
  if (g.augen) dx += s * g.augen * mm * auge;
  if (g.tief) dz -= g.tief * mm * auge;
  if (g.braue) { const w = glocke((a - 0.026) / 0.024, (y - 0.018) / 0.010) * vorn; dz += g.braue * mm * w; dy -= g.braue * mm * 0.4 * w; }
  raus[0] = dx; raus[1] = dy; raus[2] = dz;
}

const fertig = new WeakMap();   // Netz -> { Gesicht -> Netzstufen }, damit mehrere Klone derselben Person teilen
function netzBauen(stufen, name, g, auge, haar, haut) {
  const alt = stufen[0], da = fertig.get(alt) || {}; fertig.set(alt, da);
  if (da[name]) return da[name];
  const P = alt.attributes.position, N = alt.attributes.normal, n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), d = [0, 0, 0], e = [0, 0, 0], H = 0.0015, kurz = haar && typeof g.bart === 'number' ? kuerzer(haut, auge, g.bart) : null;
  for (let i = 0; i < n; i++) {
    let X = P.getX(i), Y = P.getY(i), Z = P.getZ(i); if (kurz) [X, Y, Z] = kurz(X, Y, Z);
    const x = (X - auge[0]) * MASS[0], y = (Y - auge[1]) * MASS[1], z = (Z - auge[2]) * MASS[2];
    let nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), ox = X, oy = Y, oz = Z;
    if (y > -0.18 && y < 0.05 && z > -0.14 && Math.abs(x) < 0.11) {
      schieben(g, x, y, z, haar, d); ox += d[0] / MASS[0]; oy += d[1] / MASS[1]; oz += d[2] / MASS[2];
      if (!haar && (d[0] || d[1] || d[2])) {   // Richtung mitdrehen: n' = n - (Ableitung der Verschiebung)ᵀ n
        const r = [0, 0, 0];
        for (let k = 0; k < 3; k++) { schieben(g, x + (k === 0 ? H : 0), y + (k === 1 ? H : 0), z + (k === 2 ? H : 0), haar, e); r[k] = ((e[0] - d[0]) * nx + (e[1] - d[1]) * ny + (e[2] - d[2]) * nz) / H; }
        nx -= r[0]; ny -= r[1]; nz -= r[2]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      }
    }
    p.set([ox, oy, oz], i * 3); q.set([nx, ny, nz], i * 3);
  }
  const lage = new T.BufferAttribute(p, 3), richtung = new T.BufferAttribute(q, 3);
  return da[name] = stufen.map(s => {
    const neu = new T.BufferGeometry(); for (const [k, a] of Object.entries(s.attributes)) neu.setAttribute(k, k === 'position' ? lage : k === 'normal' ? richtung : a);
    neu.setIndex(haar && typeof g.bart === 'string' ? bartWeg(s.index, P, auge, g.bart) : s.index); for (const gr of s.groups) neu.addGroup(gr.start, gr.count, gr.materialIndex);
    neu.boundingBox = s.boundingBox; neu.boundingSphere = s.boundingSphere; neu.userData = s.userData; neu.name = s.name;
    return neu;
  });
}

// Bart kürzer oder länger: jeden Punkt an die nächste Stelle der Haut heranholen oder von ihr wegziehen, längs ihrer Richtung
function kuerzer(haut, auge, laenge) {
  const P = haut.attributes.position, N = haut.attributes.normal, S = [];
  const drin = (x, y, z) => { y = (y - auge[1]) * MASS[1]; z = (z - auge[2]) * MASS[2]; return y < -0.020 && y > -0.20 && z > -0.10; };
  for (let i = 0; i < P.count; i++) if (drin(P.getX(i), P.getY(i), P.getZ(i)) && Math.abs(P.getX(i)) < 0.13) S.push([P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)]);
  return (X, Y, Z) => {
    if (!drin(X, Y, Z)) return [X, Y, Z];
    let b = 1, s = null; for (const q of S) { const d = (q[0] - X) ** 2 + (q[1] - Y) ** 2 + (q[2] - Z) ** 2; if (d < b) { b = d; s = q; } }
    const h = s ? Math.max(0, (X - s[0]) * s[3] + (Y - s[1]) * s[4] + (Z - s[2]) * s[5]) * (1 - laenge) : 0;
    return h ? [X - s[3] * h, Y - s[4] * h, Z - s[5] * h] : [X, Y, Z];
  };
}

// Bart: Dreiecke unter der Nase weglassen, ganz oder bis auf Kinn oder Oberlippe
function bartWeg(index, P, auge, art) {
  const I = index.array, raus = [];
  for (let i = 0; i < I.length; i += 3) {
    let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += Math.abs(P.getX(I[i + k]) - auge[0]) / 3; y += P.getY(I[i + k]) / 3; z += P.getZ(I[i + k]) / 3; }
    x *= MASS[0]; y = (y - auge[1]) * MASS[1]; z = (z - auge[2]) * MASS[2];
    const bart = y < -0.030 && z > -0.075, bleibt = art === 'kinn' ? x < 0.030 && y < -0.076 : art === 'schnurr' ? x < 0.034 && y > -0.076 && z > -0.01 : false;
    if (!bart || bleibt) raus.push(I[i], I[i + 1], I[i + 2]);
  }
  return new T.BufferAttribute(new (I.constructor)(raus), 1);
}

/** Einer Figur (Klon mit eigenen Werkstoffen) das Gesicht einer Rolle geben. datei: Name ihrer GLB, sagt Mann oder Frau */
export function gesichtGeben(k, name, datei = '') {
  const g = GESICHTER[name] || (name.includes('#') ? gewuerfelt(name) : null);
  if (!g || !k.netze56) return;
  const auge = FRAU.test(datei) ? AUGE.frau : AUGE.mann;
  const haut = k.netze56.find(e => /^Haut/.test(e.n.name))?.stufen[0];   // vor dem Verschieben
  for (const e of k.netze56) {
    const haar = /^Haar/.test(e.n.name);
    if (!haar && !/^Haut/.test(e.n.name)) continue;
    e.stufen = netzBauen(e.stufen, name, g, auge, haar, haut); e.n.geometry = e.stufen[Math.min(k.lod || 0, e.stufen.length - 1)];
    const ton = haar ? g.haar : g.haut;
    if (ton) for (const m of [].concat(e.n.material)) m.color.setRGB(...ton);
  }
}
