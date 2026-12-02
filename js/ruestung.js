// Rüstkammer: setzt Figuren aus Körperteilen zusammen und hängt Ausrüstung an die Knochen.
import * as T from '../vendor/drei.js?v=2.1.0';
import { figurBacken, statischBacken } from './backen.js?v=2.1.0';
import { CHARAKTERE, AUSRUESTUNG, UNTER } from './welt.js?v=2.1.0';

const V = (x, y, z) => new T.Vector3(x, y, z);

// ---------- Farben ----------
export const PALETTEN = {
  trommel: { fleck: '#5d5634', russ: '#2e2a26', haut: '#767a70', haar: '#3a332c', haarGrau: '#8f8b84', auge: '#151413', eisen: '#7f807c', eisenDunkel: '#45464a', dunkel: '#222223', messing: '#8e7a4e', stoff: '#3d4658', stoff2: '#b6b0a0', leder: '#3e3127', akzent: '#6b2a23', glas: '#1d2222', knochen: '#cfc6b3', holz: '#4a3a2c', leiche: '#8c9496' },
  lazarus: { fleck: '#5d5634', russ: '#2e2a26', haut: '#9a8a78', haar: '#2e2722', haarGrau: '#8a847c', auge: '#141312', eisen: '#7a7a76', eisenDunkel: '#3e3e3e', dunkel: '#1f1d1c', messing: '#7e6a45', stoff: '#2b2927', stoff2: '#b5ad99', leder: '#4b3a2b', akzent: '#5e1f1a', glas: '#2a2420', knochen: '#d2c9b6', holz: '#46382b', leiche: '#8c9496' },
  hallgrund: { fleck: '#5d5634', russ: '#2e2a26', haut: '#86735f', haar: '#2b2622', haarGrau: '#878079', auge: '#131212', eisen: '#6f6c67', eisenDunkel: '#3a3835', dunkel: '#1e1d1c', messing: '#9a7d4a', stoff: '#3b3630', stoff2: '#6f665a', leder: '#4a3a2c', akzent: '#7a4a2a', glas: '#1f2526', knochen: '#cdc3ae', holz: '#4c3c2d', leiche: '#8c9496' },
  atem: { fleck: '#6e6430', russ: '#2e2a26', haut: '#8e8676', haar: '#2a2621', haarGrau: '#878278', auge: '#121211', eisen: '#75776f', eisenDunkel: '#3d3f39', dunkel: '#22231f', messing: '#8a7a48', stoff: '#5a5641', stoff2: '#857c62', leder: '#4a3d2c', akzent: '#a8913a', glas: '#3a3418', knochen: '#cec4ae', holz: '#4a3d2e', leiche: '#8c9496' },
  rand: { dunkel: '#1d1c1b', stoff2: '#5b5544', eisenDunkel: '#3c3b38' },
};
const palette = new Map();
function paletteVon(bande) {
  if (palette.has(bande)) return palette.get(bande);
  const [ober, unter] = bande.split(':'), p = { ...(PALETTEN[ober] || PALETTEN.trommel) };
  if (unter && UNTER[unter]?.akzent) p.akzent = UNTER[unter].akzent;
  palette.set(bande, p); return p;
}
const ART = { fleck: [0.95, 0], russ: [1, 0], haarGrau: [0.9, 0], leiche: [0.8, 0], haut: [0.72, 0], haar: [0.9, 0], auge: [0.35, 0], eisen: [0.4, 0.82], eisenDunkel: [0.5, 0.75], dunkel: [0.85, 0.05], messing: [0.36, 0.88], stoff: [0.96, 0], stoff2: [0.96, 0], leder: [0.66, 0], akzent: [0.92, 0], glas: [0.12, 0.5], knochen: [0.78, 0], holz: [0.88, 0], ring: [0.8, 0] };

const ROLLEN = {
  Skin: 'haut', Skin_Darker: 'haut', Hair: 'haar', Hair_Brown: 'haar', Hair_Black: 'haar', Hair_Blond: 'haar', Hair_White: 'haar', Eyebrows: 'haar', Moustache: 'haar', Eye: 'auge',
  Metal: 'eisen', Grey: 'eisenDunkel', Visor: 'glas', Metal_Dark: 'eisenDunkel', Black: 'dunkel', Swat_Black: 'dunkel', SciFi_MainDark: 'dunkel', Gold: 'messing', Earrings: 'messing',
  Blue: 'stoff', Green: 'stoff', Swat: 'stoff', Suit: 'stoff', Purple: 'stoff', LightBlue: 'stoff', LimeGreen: 'stoff', Pink: 'stoff', Red: 'akzent', Red_Dark: 'akzent', Tie: 'dunkel', Orange: 'stoff', Worker_Vest: 'stoff', SciFi_Main: 'stoff',
  LightGreen: 'stoff2', Beige: 'stoff2', White: 'stoff2', LightBrown: 'stoff2', Worker_Yellow: 'stoff2', SciFi_Light: 'stoff2', SciFi_Light_Accent: 'akzent',
  Brown: 'leder', Brown2: 'leder', Brown_02: 'leder', DarkBrown: 'leder',
};

const matCache = new Map();
export function material(bande, rolle, extra) {
  const k = bande + ':' + rolle + (extra ? ':' + extra : '');
  if (matCache.has(k)) return matCache.get(k);
  const p = paletteVon(bande);
  const [r, m] = ART[rolle] || [0.9, 0];
  const mat = new T.MeshStandardMaterial({ color: p[rolle] || '#777', roughness: r, metalness: m, flatShading: true });
  if (extra === 'doppelt') mat.side = T.DoubleSide;
  matCache.set(k, mat);
  return mat;
}
const gluehMat = new Map();
export function glut(farbe = '#ff8a3a', staerke = 2.5) {
  const k = farbe + staerke;
  if (!gluehMat.has(k)) gluehMat.set(k, new T.MeshStandardMaterial({ color: '#000', emissive: farbe, emissiveIntensity: staerke, roughness: 1 }));
  return gluehMat.get(k);
}

// ---------- Geometrie-Helfer ----------
function teil(geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], skal) {
  const m = new T.Mesh(geo, mat);
  m.position.set(...pos); m.rotation.set(...rot);
  if (skal) Array.isArray(skal) ? m.scale.set(...skal) : m.scale.setScalar(skal);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const zyl = (rt, rb, h, s = 8, offen = false, ts = 0, tl = Math.PI * 2) => new T.CylinderGeometry(rt, rb, h, s, 1, offen, ts, tl);
const kugel = (r, ws = 9, hs = 6, ps = 0, pl = Math.PI * 2, ts = 0, tl = Math.PI) => new T.SphereGeometry(r, ws, hs, ps, pl, ts, tl);
const drehk = (pts, s = 10, ps = 0, pl = Math.PI * 2) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), s, ps, pl);
const kegel = (r, h, s = 6) => new T.ConeGeometry(r, h, s);
function gruppe(...kinder) { const g = new T.Group(); for (const k of kinder) if (k) g.add(k); return g; }
function rohr(punkte, r, seg = 12, rs = 5) { return new T.TubeGeometry(new T.CatmullRomCurve3(punkte.map(p => V(...p))), seg, r, rs, false); }

// ---------- Kopfteile (relativ zum Kopfknochen, Modellmaße) ----------
const KOPF = {
  stahlteller(m) { // flacher Tellerhelm
    return gruppe(
      teil(kugel(0.15, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), m('eisen'), [0, 0.19, -0.03], [0, 0, 0], [1, 0.72, 1.12]),
      teil(drehk([[0.13, 0.012], [0.235, -0.018], [0.25, -0.034], [0.24, -0.038], [0.12, 0.0]], 14), m('eisen', 'doppelt'), [0, 0.2, -0.03], [-0.05, 0, 0]),
    );
  },
  kammhelm(m) {
    return gruppe(
      teil(kugel(0.148, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), m('eisen'), [0, 0.18, -0.03], [0, 0, 0], [1, 0.9, 1.15]),
      teil(box(0.026, 0.06, 0.27), m('eisen'), [0, 0.31, -0.03]),
      teil(zyl(0.2, 0.21, 0.014, 14), m('eisen'), [0, 0.18, -0.03], [-0.08, 0, 0], [0.85, 1, 1.25]),
    );
  },
  topfhelm(m) { // Kübelhelm mit Sehschlitz
    return gruppe(
      teil(zyl(0.15, 0.165, 0.34, 8), m('eisen'), [0, 0.14, -0.02]),
      teil(zyl(0.06, 0.15, 0.04, 8), m('eisen'), [0, 0.33, -0.02]),
      teil(box(0.25, 0.024, 0.06), m('dunkel'), [0, 0.175, 0.13]),
      teil(box(0.035, 0.26, 0.03), m('messing'), [0, 0.12, 0.155]),
      teil(box(0.2, 0.03, 0.03), m('messing'), [0, 0.08, 0.152]),
    );
  },
  kessel(m) { // Eisenhut mit breiter Krempe
    return gruppe(
      teil(kugel(0.145, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), m('eisen'), [0, 0.18, -0.03], [0, 0, 0], [1, 0.95, 1.05]),
      teil(zyl(0.16, 0.28, 0.07, 12, true), m('eisen', 'doppelt'), [0, 0.16, -0.03]),
      teil(zyl(0.03, 0.03, 0.03, 6), m('eisenDunkel'), [0, 0.32, -0.03]),
    );
  },
  schaufelhelm(m) { // Helm mit ausgestelltem Nackenschutz
    return gruppe(
      teil(drehk([[0, 0.33], [0.09, 0.32], [0.14, 0.28], [0.158, 0.2], [0.162, 0.13], [0.2, 0.07], [0.205, 0.055], [0.15, 0.1]], 12), m('eisen', 'doppelt'), [0, 0, -0.035]),
      teil(box(0.02, 0.03, 0.02), m('eisenDunkel'), [0.15, 0.17, 0.04]),
      teil(box(0.02, 0.03, 0.02), m('eisenDunkel'), [-0.15, 0.17, 0.04]),
    );
  },
  kapuze(m, rolle = 'stoff') {
    return gruppe(
      teil(drehk([[0.0, 0.37], [0.1, 0.35], [0.17, 0.27], [0.19, 0.14], [0.18, 0.02], [0.2, -0.08], [0.26, -0.14]], 12, 0.75, Math.PI * 2 - 1.5), m(rolle, 'doppelt'), [0, 0, -0.03]),
      teil(kegel(0.07, 0.16, 6), m(rolle), [0, 0.36, -0.12], [-0.9, 0, 0]),
      teil(kugel(0.12, 8, 6), m('dunkel'), [0, 0.13, -0.02], [0, 0, 0], [0.9, 1.15, 0.9]),
    );
  },
  gasmaske(m) {
    const g = gruppe(
      teil(kugel(0.118, 10, 8), m('leder'), [0, 0.11, 0.075], [0, 0, 0], [1, 1.12, 0.72]),
      teil(zyl(0.04, 0.034, 0.09, 8), m('eisenDunkel'), [0, 0.045, 0.17], [1.15, 0, 0]),
      teil(zyl(0.048, 0.048, 0.075, 10), m('eisenDunkel'), [0, 0.0, 0.212], [1.15, 0, 0]),
      teil(zyl(0.05, 0.05, 0.012, 10), m('leder'), [0, -0.03, 0.232], [1.15, 0, 0]),
    );
    for (const s of [-1, 1]) {
      g.add(teil(new T.TorusGeometry(0.032, 0.009, 5, 10), m('messing'), [s * 0.048, 0.15, 0.148], [0, s * 0.25, 0]));
      g.add(teil(new T.CircleGeometry(0.03, 10), m('glas'), [s * 0.048, 0.15, 0.149], [0, s * 0.25, 0]));
    }
    return g;
  },
  pestmaske(m) {
    const g = gruppe(
      teil(kugel(0.118, 10, 8), m('leder'), [0, 0.12, 0.07], [0, 0, 0], [1, 1.1, 0.75]),
      teil(kegel(0.055, 0.24, 7), m('leder'), [0, 0.04, 0.24], [1.9, 0, 0]),
    );
    for (const s of [-1, 1]) {
      g.add(teil(new T.TorusGeometry(0.028, 0.008, 5, 10), m('messing'), [s * 0.046, 0.15, 0.148], [0, s * 0.3, 0]));
      g.add(teil(new T.CircleGeometry(0.026, 10), glut('#c8501c', 0.6), [s * 0.046, 0.15, 0.15], [0, s * 0.3, 0]));
    }
    return g;
  },
  knochenmaske(m) {
    const g = gruppe(teil(kugel(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), m('knochen'), [0, 0.12, 0.08], [1.4, 0, 0], [1, 0.75, 1.15]));
    for (const s of [-1, 1]) g.add(teil(kugel(0.026, 6, 4), m('dunkel'), [s * 0.045, 0.14, 0.17]));
    g.add(teil(box(0.012, 0.07, 0.012), m('dunkel'), [0, 0.06, 0.18]));
    return g;
  },
  dornenkrone(m) {
    const g = gruppe(teil(new T.TorusGeometry(0.135, 0.016, 4, 12), m('eisenDunkel'), [0, 0.25, -0.03], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      g.add(teil(kegel(0.02, 0.12 + (i % 2) * 0.06, 4), m('eisen'), [Math.sin(a) * 0.135, 0.31 + (i % 2) * 0.03, -0.03 + Math.cos(a) * 0.135], [Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25]));
    }
    return g;
  },
  hoerner(m) {
    const g = new T.Group();
    for (const s of [-1, 1]) g.add(teil(rohr([[s * 0.1, 0.26, -0.05], [s * 0.2, 0.33, -0.08], [s * 0.24, 0.45, -0.04], [s * 0.2, 0.55, 0.02]], 0.03, 10, 5), m('knochen')));
    return g;
  },
  schirmmuetze(m) {
    return gruppe(
      teil(zyl(0.15, 0.13, 0.09, 12), m('stoff'), [0, 0.22, -0.02], [-0.1, 0, 0], [1, 1, 1.1]),
      teil(zyl(0.135, 0.135, 0.02, 12), m('akzent'), [0, 0.185, -0.02], [-0.1, 0, 0], [1, 1, 1.1]),
      teil(zyl(0.1, 0.1, 0.012, 10, false, -Math.PI / 2, Math.PI), m('dunkel'), [0, 0.175, 0.08], [-0.25, 0, 0], [1, 1, 0.9]),
      teil(box(0.03, 0.03, 0.01), m('messing'), [0, 0.225, 0.135]),
    );
  },
  dreispitz(m) {
    const g = gruppe(
      teil(zyl(0.12, 0.135, 0.1, 10), m('dunkel'), [0, 0.25, -0.03]),
      teil(zyl(0.2, 0.17, 0.09, 3, true), m('dunkel', 'doppelt'), [0, 0.24, -0.03], [0, Math.PI, 0], [1.25, 1, 1.25]),
      teil(zyl(0.22, 0.22, 0.012, 3), m('dunkel'), [0, 0.2, -0.03], [0, Math.PI, 0], [1.2, 1, 1.2]),
      teil(kugel(0.022, 6, 4), m('stoff2'), [0.12, 0.28, 0.08]),
    );
    return g;
  },
  grenadiermuetze(m) {
    return gruppe(
      teil(kegel(0.13, 0.36, 8), m('stoff'), [0, 0.36, -0.05], [-0.18, 0, 0], [1, 1, 0.85]),
      teil(box(0.22, 0.3, 0.02), m('messing'), [0, 0.33, 0.07], [-0.2, 0, 0]),
      teil(zyl(0.14, 0.14, 0.05, 10), m('akzent'), [0, 0.2, -0.03]),
      teil(kugel(0.03, 6, 4), m('stoff2'), [0, 0.53, -0.1]),
    );
  },
  baerenfell(m) {
    return gruppe(teil(zyl(0.13, 0.15, 0.36, 9), m('haar'), [0, 0.33, -0.03], [-0.08, 0, 0], [1, 1, 1.05]), teil(kugel(0.135, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), m('haar'), [0, 0.5, -0.04], [0, 0, 0], [1, 0.5, 1]));
  },
  pferdeschaedel(m) {
    const k = m('knochen'), d = m('dunkel');
    const g = gruppe(
      teil(kugel(0.145, 10, 7), k, [0, 0.24, -0.04], [0, 0, 0], [0.95, 0.85, 1.15]),
      teil(zyl(0.045, 0.09, 0.34, 7), k, [0, 0.19, 0.19], [Math.PI / 2 + 0.42, 0, 0], [1, 1, 0.75]),
      teil(box(0.07, 0.025, 0.28), k, [0, 0.08, 0.2], [0.42, 0, 0]),
      teil(box(0.075, 0.012, 0.2), d, [0, 0.105, 0.24], [0.42, 0, 0]),
      teil(kugel(0.018, 5, 4), d, [0.02, 0.07, 0.35]), teil(kugel(0.018, 5, 4), d, [-0.02, 0.07, 0.35]),
    );
    for (const s of [-1, 1]) {
      g.add(teil(kugel(0.04, 6, 5), d, [s * 0.11, 0.26, 0.04], [0, 0, 0], [0.6, 1, 1]));
      g.add(teil(kegel(0.028, 0.1, 4), k, [s * 0.07, 0.38, -0.1], [-0.5, 0, s * 0.25]));
    }
    return g;
  },
  krempenhut(m) {
    return gruppe(teil(zyl(0.13, 0.15, 0.2, 10), m('dunkel'), [0, 0.33, -0.03]), teil(zyl(0.3, 0.32, 0.02, 14), m('dunkel'), [0, 0.24, -0.03], [-0.06, 0, 0]));
  },
  haube(m) {
    return gruppe(
      teil(drehk([[0.0, 0.34], [0.11, 0.33], [0.165, 0.25], [0.18, 0.12], [0.17, 0.0], [0.2, -0.12]], 12, 0.8, Math.PI * 2 - 1.6), m('stoff2', 'doppelt'), [0, 0, -0.03]),
      teil(box(0.2, 0.025, 0.16), m('stoff2'), [0.11, 0.33, -0.02], [0, 0, 0.45]),
      teil(box(0.2, 0.025, 0.16), m('stoff2'), [-0.11, 0.33, -0.02], [0, 0, -0.45]),
      teil(box(0.25, 0.05, 0.02), m('stoff2'), [0, 0.2, 0.13]),
    );
  },
  zylinder(m) {
    return gruppe(teil(zyl(0.13, 0.12, 0.32, 12), m('dunkel'), [0, 0.38, -0.03]), teil(zyl(0.2, 0.2, 0.015, 14), m('dunkel'), [0, 0.23, -0.03]), teil(zyl(0.125, 0.125, 0.04, 12), m('akzent'), [0, 0.26, -0.03]));
  },
  melone(m) {
    return gruppe(teil(kugel(0.14, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m('dunkel'), [0, 0.24, -0.03], [0, 0, 0], [1, 1.05, 1.08]), teil(zyl(0.19, 0.2, 0.015, 14), m('dunkel'), [0, 0.24, -0.03]));
  },
  schweisshelm(m) {
    return gruppe(
      teil(kugel(0.16, 9, 6), m('eisenDunkel'), [0, 0.14, 0.0], [0, 0, 0], [1, 1.1, 1.05]),
      teil(box(0.18, 0.05, 0.04), m('glas'), [0, 0.16, 0.16]),
      teil(zyl(0.03, 0.03, 0.06, 6), m('messing'), [0, 0.03, 0.17], [Math.PI / 2, 0, 0]),
    );
  },
  grubenlampe(m) {
    const mk = new T.Object3D(); mk.name = 'glut'; mk.userData.farbe = '#ffd08a'; mk.position.set(0, 0.29, 0.13);
    return gruppe(
      teil(kugel(0.15, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), m('leder'), [0, 0.19, -0.03], [0, 0, 0], [1, 0.9, 1.1]),
      teil(zyl(0.03, 0.035, 0.05, 8), m('messing'), [0, 0.28, 0.11], [Math.PI / 2, 0, 0]),
      teil(kugel(0.026, 6, 4), glut('#ffd08a', 3), [0, 0.28, 0.14]), mk,
    );
  },
  schleier(m) {
    return gruppe(teil(drehk([[0.0, 0.35], [0.12, 0.33], [0.18, 0.2], [0.2, 0.0], [0.24, -0.25]], 12, 0.9, Math.PI * 2 - 1.8), m('dunkel', 'doppelt'), [0, 0, -0.03]));
  },
  kapuze_leder(m) { return KOPF.kapuze(m, 'leder'); },
  kapuze_stoff(m) { return KOPF.kapuze(m, 'stoff'); },
  zopf(m) { return gruppe(teil(zyl(0.02, 0.012, 0.18, 5), m('haarGrau'), [0, 0.06, -0.15], [0.3, 0, 0]), teil(kugel(0.03, 5, 4), m('akzent'), [0, 0.15, -0.13])); },
  augenschatten(m) {
    const g = new T.Group();
    for (const s of [-1, 1]) g.add(teil(kugel(0.03, 6, 4), m('dunkel'), [s * 0.045, 0.15, 0.098], [0, 0, 0], [1.25, 0.8, 0.35]));
    return g;
  },
  naehteGesicht(m) {
    const g = new T.Group(), d = m('dunkel');
    g.add(teil(box(0.008, 0.15, 0.008), d, [-0.055, 0.12, 0.112], [0.25, 0, 0.5]));
    for (let i = 0; i < 5; i++) g.add(teil(box(0.03, 0.006, 0.008), d, [-0.083 + i * 0.014, 0.17 - i * 0.025, 0.112 + i * 0.002], [0.25, 0, 0.5]));
    g.add(teil(box(0.12, 0.007, 0.008), d, [0.02, 0.26, 0.098], [-0.35, 0, 0.12]));
    for (let i = 0; i < 4; i++) g.add(teil(box(0.006, 0.026, 0.008), d, [-0.025 + i * 0.03, 0.258 + i * 0.004, 0.1], [-0.35, 0, 0.12]));
    return g;
  },
  russ(m) {
    const g = new T.Group();
    for (const [x, y, z, s] of [[0.055, 0.06, 0.098, 1], [-0.045, 0.045, 0.1, 0.8]]) g.add(teil(kugel(0.028, 6, 4), m('russ'), [x, y, z], [0, 0, 0.4], [s * 1.2, s * 0.8, 0.28]));
    return g;
  },
};

// ---------- Körperteile (Modellraum, relativ zum Knochen) ----------
// Mantelschöße: offene Kegelschale um den Oberschenkel, Spalt zur Innenseite.
function schoss(m, seite, laenge = 0.62, rolle = 'stoff') {
  const innen = seite > 0 ? -Math.PI / 2 : Math.PI / 2; // linkes Bein liegt bei +x
  const spalt = 0.55;
  const geo = zyl(0.125, 0.19, laenge, 10, true, innen + spalt, Math.PI * 2 - spalt * 2);
  return teil(geo, m(rolle, 'doppelt'), [0, -laenge / 2 + 0.05, -0.01]);
}

const KOERPER = {
  mantel(m, f, opt = {}) { // weicher Mantelrock: folgt Hüfte und Oberschenkeln
    const hu = f.pos('Hips'), ol = f.pos('UpperLegL'), or = f.pos('UpperLegR');
    const oben = Math.max(ol.y, or.y) + 0.08, laenge = (opt.laenge || 0.62) * 1.05, unten = oben - laenge;
    const geo = new T.CylinderGeometry(0.175, 0.27, laenge, 18, 7, true, 0.4, Math.PI * 2 - 0.8);
    geo.translate(hu.x, (oben + unten) / 2, hu.z - 0.01);
    const L = f.knochen.UpperLegL, R = f.knochen.UpperLegR, H = f.knochen.Hips;
    f.weich(new T.Mesh(geo, m(opt.rolle || 'stoff', 'doppelt')), (x, y, z) => {
      const t = Math.min(1, Math.max(0, (oben - y) / laenge)), bein = Math.min(0.92, Math.max(0, (t - 0.05) / 0.5));
      const seite = Math.min(1, Math.max(0, 0.5 + (x - hu.x) / 0.14));
      return [[H, 1 - bein], [L, bein * seite], [R, bein * (1 - seite)]];
    });
  },
  wappenrock(m, f, opt = {}) {
    const vorne = gruppe(
      teil(box(0.27, 0.46, 0.022), m(opt.rolle || 'akzent'), [0, -0.25, 0]),
      teil(box(0.05, 0.3, 0.026), m('knochen'), [0, -0.22, 0.002]),
      teil(box(0.2, 0.05, 0.026), m('knochen'), [0, -0.14, 0.002]),
    );
    f.an('Hips', vorne, V(0, 0.12, 0.155), [0.06, 0, 0]);
    const brust = gruppe(
      teil(box(0.3, 0.3, 0.03), m(opt.rolle || 'akzent'), [0, 0, 0]),
      teil(box(0.05, 0.22, 0.034), m('knochen'), [0, 0, 0.002]),
      teil(box(0.16, 0.05, 0.034), m('knochen'), [0, 0.04, 0.002]),
    );
    f.an('Chest', brust, V(0, -0.02, 0.15), [-0.12, 0, 0]);
  },
  schulterplatten(m, f, opt = {}) {
    for (const s of ['L', 'R']) {
      const x = s === 'L' ? 1 : -1;
      const g = gruppe(
        teil(kugel(0.115, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), m('eisen'), [0, 0, 0], [0, 0, 0], [1.15, 0.75, 1.15]),
        teil(zyl(0.13, 0.15, 0.05, 9, true), m('eisen', 'doppelt'), [0, -0.035, 0], [0, 0, 0], [1.1, 1, 1.1]),
        opt.dornen ? teil(kegel(0.025, 0.09, 4), m('eisenDunkel'), [0, 0.1, 0]) : null,
      );
      f.an('UpperArm' + s, g, V(x * 0.06, 0.06, -0.005), [0, 0, x * -0.45]);
    }
  },
  umhang(m, f, opt = {}) { // weicher Umhang: oben an der Brust, unten folgt er der Hüfte
    const br = f.pos('Chest'), hu = f.pos('Hips');
    const oben = br.y + 0.14, unten = Math.max(0.42, hu.y - 0.45), laenge = oben - unten;
    const geo = new T.CylinderGeometry(0.2, 0.34, laenge, 14, 6, true, Math.PI - 1.2, 2.4);
    geo.translate(br.x, (oben + unten) / 2, br.z - 0.04);
    const C = f.knochen.Chest, H = f.knochen.Hips;
    f.weich(new T.Mesh(geo, m(opt.rolle || 'akzent', 'doppelt')), (x, y) => { const t = Math.min(1, Math.max(0, (oben - y) / laenge)); return [[C, 1 - t * 0.75], [H, t * 0.75]]; });
    f.an('Chest', teil(zyl(0.21, 0.21, 0.05, 12, true, Math.PI - 1.4, 2.8), m('leder', 'doppelt'), [0, 0, 0]), V(0, 0.16, -0.06));
  },
  tornister(m, f) {
    f.an('Chest', gruppe(
      teil(box(0.27, 0.3, 0.12), m('leder'), [0, 0, 0]),
      teil(zyl(0.06, 0.06, 0.32, 8), m('stoff2'), [0, 0.18, 0], [0, 0, Math.PI / 2]),
      teil(box(0.12, 0.08, 0.04), m('stoff2'), [0, -0.12, 0.07]),
    ), V(0, -0.02, -0.16));
  },
  guertel(m, f) {
    f.an('Hips', gruppe(
      teil(box(0.08, 0.09, 0.05), m('leder'), [0.15, 0, 0.08]),
      teil(box(0.08, 0.09, 0.05), m('leder'), [-0.15, 0, 0.08]),
      teil(zyl(0.035, 0.035, 0.12, 6), m('eisenDunkel'), [0.19, -0.02, -0.03], [0.2, 0, 0]),
    ), V(0, 0.1, 0));
  },
  schaedel(m, f) {
    f.an('Hips', gruppe(
      teil(kugel(0.05, 7, 5), m('knochen'), [0.17, -0.06, 0.06]),
      teil(kugel(0.045, 7, 5), m('knochen'), [-0.17, -0.07, 0.04]),
    ), V(0, 0.08, 0));
  },
  rueckenbanner(m, f, opt = {}) {
    const tuch = new T.PlaneGeometry(0.42, 0.6, 3, 4);
    const p = tuch.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setZ(i, Math.sin(x * 9 + y * 3) * 0.025); if (y < -0.25 && Math.abs(x) < 0.08) p.setY(i, y + 0.12); }
    tuch.computeVertexNormals();
    f.an('Chest', gruppe(
      teil(zyl(0.014, 0.014, 1.5, 5), m('holz'), [0, 0.55, 0]),
      teil(box(0.5, 0.025, 0.025), m('holz'), [0, 1.18, 0]),
      teil(tuch, m(opt.rolle || 'akzent', 'doppelt'), [0, 0.86, 0.01]),
      teil(box(0.05, 0.22, 0.012), m('knochen'), [0, 0.92, 0.03]),
      teil(box(0.15, 0.045, 0.012), m('knochen'), [0, 0.97, 0.03]),
      teil(kegel(0.03, 0.1, 4), m('messing'), [0, 1.33, 0]),
    ), V(0, 0, -0.2));
  },
  kragen(m, f) {
    f.an('Chest', teil(zyl(0.13, 0.19, 0.1, 9, true), m('eisen', 'doppelt'), [0, 0, 0]), V(0, 0.15, 0.01));
  },
  kreuzgurt(m, f) {
    f.an('Chest', gruppe(
      teil(box(0.05, 0.55, 0.012), m('stoff2'), [0, -0.05, 0.17], [0, 0, 0.62]),
      teil(box(0.05, 0.55, 0.012), m('stoff2'), [0, -0.05, 0.17], [0, 0, -0.62]),
      teil(box(0.05, 0.55, 0.012), m('stoff2'), [0, -0.05, -0.17], [0, 0, 0.62]),
      teil(box(0.05, 0.55, 0.012), m('stoff2'), [0, -0.05, -0.17], [0, 0, -0.62]),
      teil(box(0.06, 0.06, 0.02), m('messing'), [0, -0.05, 0.178]),
    ), V(0, 0, 0.0));
  },
  schuerze(m, f) { // Latz liegt am Körper an (folgt Brust), Schurz weich bis über die Knie
    const br = f.pos('Chest'), hu = f.pos('Hips');
    const lo = hu.y + 0.1, ob = br.y + 0.16;
    const latz = new T.CylinderGeometry(0.158, 0.165, ob - lo, 10, 3, true, -0.62, 1.24);
    latz.translate(br.x, (ob + lo) / 2, br.z - 0.035);
    const C = f.knochen.Chest, H = f.knochen.Hips;
    f.weich(new T.Mesh(latz, m('leder', 'doppelt')), (x, y) => { const t = Math.min(1, Math.max(0, (ob - y) / (ob - lo))); return [[C, 1 - t * 0.7], [H, t * 0.7]]; });
    const oben = hu.y + 0.12, laenge = 0.55;
    const geo = new T.PlaneGeometry(0.3, laenge, 3, 6); geo.translate(hu.x, oben - laenge / 2, hu.z + 0.15);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.max(0, (oben - p.getY(i))) * 0.12);
    const L = f.knochen.UpperLegL, R = f.knochen.UpperLegR;
    f.weich(new T.Mesh(geo, m('leder', 'doppelt')), (x, y) => { const t = Math.min(1, Math.max(0, (oben - y) / laenge)), bein = Math.min(0.8, t * 0.9), seite = Math.min(1, Math.max(0, 0.5 + (x - hu.x) / 0.2)); return [[H, 1 - bein], [L, bein * seite], [R, bein * (1 - seite)]]; });
  },
  naehte(m, f) { // Nahtringe um Oberarme und Hals (Flickwerk)
    const ring = (r) => { const g = new T.Group(); g.add(teil(new T.TorusGeometry(r, 0.008, 4, 14), m('dunkel'), [0, 0, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 10; i++) { const w = i / 10 * Math.PI * 2; g.add(teil(box(0.01, 0.03, 0.01), m('dunkel'), [Math.cos(w) * r, 0, Math.sin(w) * r])); } return g; };
    for (const k of ['UpperArmL', 'UpperArmR']) f.an(k, ring(0.062), V(0, 0.12, 0));
    f.an('Chest', ring(0.075), V(0, 0.26, 0.01));
  },
  egelglaeser(m, f) {
    const g = new T.Group();
    for (const x of [-0.17, 0.17, 0.12]) g.add(teil(zyl(0.035, 0.035, 0.09, 7), m('glas'), [x, -0.03, x === 0.12 ? -0.1 : 0.06]), teil(zyl(0.037, 0.037, 0.015, 7), m('messing'), [x, 0.02, x === 0.12 ? -0.1 : 0.06]));
    f.an('Hips', g, V(0, 0.08, 0));
  },
  sattel(m, f) {
    f.an('Chest', gruppe(
      teil(kugel(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), m('leder'), [0, 0, 0], [Math.PI / 2, 0, 0], [1, 0.6, 1.2]),
      teil(box(0.3, 0.05, 0.1), m('leder'), [0, 0.18, 0.02]),
      teil(zyl(0.04, 0.04, 0.06, 6), m('messing'), [0.16, -0.12, 0.03], [0, 0, Math.PI / 2]),
    ), V(0, 0, -0.2));
  },
  aermelschoner(m, f) {
    for (const s of ['L', 'R']) f.an('LowerArm' + s, teil(zyl(0.06, 0.055, 0.2, 8), m('dunkel'), [0, 0, 0], [0, 0, Math.PI / 2]), V(s === 'L' ? 0.1 : -0.1, 0, 0));
  },
  gaskessel(m, f) {
    f.an('Chest', gruppe(
      teil(zyl(0.11, 0.11, 0.42, 10), m('eisen'), [0.07, 0, 0]),
      teil(zyl(0.09, 0.09, 0.36, 10), m('eisenDunkel'), [-0.13, -0.02, 0]),
      teil(kugel(0.11, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), m('eisen'), [0.07, 0.21, 0]),
      teil(zyl(0.02, 0.02, 0.06, 6), m('messing'), [0.07, 0.29, 0]),
      teil(box(0.04, 0.45, 0.02), m('leder'), [0.15, 0, 0.12], [0.3, 0, 0]),
      teil(box(0.04, 0.45, 0.02), m('leder'), [-0.15, 0, 0.12], [0.3, 0, 0]),
    ), V(0, -0.02, -0.22));
  },
  brustpanzer(m, f) {
    f.an('Chest', gruppe(teil(kugel(0.21, 10, 6, 0, Math.PI, 0, Math.PI * 0.62), m('eisen'), [0, 0, 0], [0, Math.PI / 2, 0], [1, 1.25, 0.65]), teil(box(0.3, 0.03, 0.02), m('messing'), [0, -0.13, 0.12])), V(0, -0.03, 0.04));
  },
  kesselblech(m, f) {
    const g = gruppe(teil(zyl(0.24, 0.26, 0.5, 12, true), m('eisen', 'doppelt'), [0, 0, 0]), teil(zyl(0.25, 0.25, 0.03, 12, true), m('eisenDunkel', 'doppelt'), [0, 0.2, 0]), teil(zyl(0.27, 0.27, 0.03, 12, true), m('eisenDunkel', 'doppelt'), [0, -0.22, 0]));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(teil(kugel(0.014, 4, 3), m('messing'), [Math.sin(a) * 0.255, 0.2, Math.cos(a) * 0.255])); }
    g.add(teil(zyl(0.03, 0.03, 0.12, 6), m('messing'), [0.12, 0.3, -0.12]));
    f.an('Chest', g, V(0, -0.08, 0));
  },
  granaten(m, f) {
    const g = new T.Group();
    for (let i = 0; i < 3; i++) g.add(teil(zyl(0.012, 0.012, 0.16, 5), m('holz'), [0.14 + i * 0.03, -0.05, 0.09 - i * 0.05], [0.2, 0, 0.3]), teil(zyl(0.035, 0.035, 0.06, 7), m('eisenDunkel'), [0.14 + i * 0.03, 0.04, 0.11 - i * 0.05], [0.2, 0, 0.3]));
    f.an('Hips', g, V(0, 0.1, 0));
  },
  tasche(m, f) { f.an('Hips', teil(box(0.12, 0.1, 0.06), m('leder'), [0, 0, 0]), V(-0.17, 0.05, 0.05)); },
  flasche(m, f) { f.an('Hips', gruppe(teil(zyl(0.04, 0.045, 0.12, 7), m('glas'), [0, 0, 0]), teil(zyl(0.015, 0.02, 0.05, 6), m('glas'), [0, 0.08, 0])), V(0.17, 0.06, 0.03)); },
  trommelHuefte(m, f) {
    f.an('Hips', gruppe(
      teil(zyl(0.17, 0.17, 0.22, 12), m('akzent'), [0, 0, 0], [0, 0, Math.PI / 2 - 0.25]),
      teil(zyl(0.175, 0.175, 0.03, 12), m('messing'), [0.1, 0.03, 0], [0, 0, Math.PI / 2 - 0.25]),
      teil(zyl(0.175, 0.175, 0.03, 12), m('messing'), [-0.1, -0.03, 0], [0, 0, Math.PI / 2 - 0.25]),
      teil(zyl(0.165, 0.165, 0.005, 12), m('stoff2'), [0.11, 0.035, 0], [0, 0, Math.PI / 2 - 0.25]),
    ), V(0.24, 0.0, 0.16), [0, -0.5, 0]);
  },
  gewehrRuecken(m, f, opt = {}) {
    const w = (WAFFE[opt.waffe] || WAFFE.gewehr)(m);
    const h = new T.Group(); h.add(w); w.rotation.set(0, Math.PI / 2, 0.9); w.position.set(0, 0, 0);
    f.an('Chest', h, V(-0.02, -0.05, -0.2));
  },
  verband(m, f) {
    f.an('LowerArmL', gruppe(teil(zyl(0.055, 0.05, 0.08, 7), m('stoff2'), [0, 0, 0], [0, 0, Math.PI / 2]), teil(zyl(0.052, 0.05, 0.05, 7), m('stoff2'), [0.08, 0, 0], [0.3, 0, Math.PI / 2])), V(0.06, 0, 0));
    f.an('UpperArmR', teil(zyl(0.065, 0.062, 0.07, 7), m('stoff2'), [0, 0, 0], [0, 0, Math.PI / 2]), V(-0.12, 0, 0));
  },
  nummer(m, f) {
    f.an('Chest', gruppe(
      teil(box(0.12, 0.08, 0.012), m('eisen'), [0, 0, 0]),
      teil(box(0.012, 0.05, 0.014), m('dunkel'), [-0.035, 0, 0.001]), teil(box(0.012, 0.05, 0.014), m('dunkel'), [-0.01, 0, 0.001]),
      teil(box(0.012, 0.05, 0.014), m('dunkel'), [0.015, 0, 0.001]), teil(box(0.012, 0.05, 0.014), m('dunkel'), [0.04, 0, 0.001]),
      teil(box(0.006, 0.1, 0.006), m('eisenDunkel'), [0.04, 0.07, -0.01], [0, 0, 0.5]), teil(box(0.006, 0.1, 0.006), m('eisenDunkel'), [-0.04, 0.07, -0.01], [0, 0, -0.5]),
    ), V(0.07, 0.04, 0.19), [-0.15, 0, 0]);
  },
  gelbflecken(m, f) {
    const g = new T.Group();
    for (const [x, y, z, s] of [[0.07, -0.02, 0.165, 1], [-0.09, -0.16, 0.15, 0.8], [0.1, -0.18, -0.15, 1.1]]) g.add(teil(kugel(0.07, 7, 4), m('fleck'), [x, y, z], [0, 0, 0.6], [s * 1.3, s * 0.8, 0.18]));
    f.an('Chest', g, V(0, -0.05, 0));
  },
};

// ---------- Handwaffen (Griffrahmen: Klinge zeigt +Z) ----------
const WAFFE = {
  gewehr(m) {
    const mu = new T.Object3D(); mu.name = 'muendung'; mu.position.set(0, 0.025, 0.76);
    return gruppe(mu,
      teil(box(0.045, 0.1, 0.3), m('holz'), [0, -0.03, -0.15], [0.12, 0, 0]),
      teil(box(0.042, 0.055, 0.34), m('holz'), [0, 0.0, 0.16]),
      teil(zyl(0.012, 0.012, 0.6, 6), m('eisenDunkel'), [0, 0.025, 0.45], [Math.PI / 2, 0, 0]),
      teil(box(0.03, 0.035, 0.12), m('eisenDunkel'), [0, 0.035, 0.04]),
      teil(box(0.008, 0.025, 0.26), m('eisen'), [0, 0.0, 0.86]),
      teil(kegel(0.014, 0.06, 4), m('eisen'), [0, 0.0, 1.01], [Math.PI / 2, 0, 0]),
    );
  },
  schwert(m) {
    return gruppe(
      teil(zyl(0.018, 0.018, 0.14, 6), m('leder'), [0, 0, 0.03], [Math.PI / 2, 0, 0]),
      teil(box(0.16, 0.025, 0.03), m('messing'), [0, 0, 0.11]),
      teil(box(0.045, 0.012, 0.62), m('eisen'), [0, 0, 0.43]),
      teil(kegel(0.023, 0.06, 4), m('eisen'), [0, 0, 0.77], [Math.PI / 2, 0, Math.PI / 4], [1, 1, 0.3]),
      teil(kugel(0.025, 6, 4), m('messing'), [0, 0, -0.05]),
    );
  },
  zweihaender(m) {
    return gruppe(
      teil(zyl(0.02, 0.02, 0.3, 6), m('leder'), [0, 0, 0.0], [Math.PI / 2, 0, 0]),
      teil(box(0.28, 0.03, 0.035), m('eisenDunkel'), [0, 0, 0.16]),
      teil(box(0.06, 0.014, 1.0), m('eisen'), [0, 0, 0.67]),
      teil(kegel(0.03, 0.08, 4), m('eisen'), [0, 0, 1.2], [Math.PI / 2, 0, Math.PI / 4], [1, 1, 0.3]),
      teil(kugel(0.03, 6, 4), m('eisenDunkel'), [0, 0, -0.16]),
    );
  },
  streitkolben(m) {
    const g = gruppe(
      teil(zyl(0.02, 0.022, 0.62, 6), m('holz'), [0, 0, 0.2], [Math.PI / 2, 0, 0]),
      teil(kugel(0.07, 7, 5), m('eisenDunkel'), [0, 0, 0.52]),
    );
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(teil(box(0.012, 0.06, 0.13), m('eisen'), [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0.52], [0, 0, a])); }
    return g;
  },
  keule(m) { // Grabenkeule mit Nägeln
    const g = gruppe(teil(zyl(0.045, 0.02, 0.62, 6), m('holz'), [0, 0, 0.22], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 7; i++) { const a = i * 2.1; g.add(teil(zyl(0.005, 0.005, 0.11, 3), m('eisen'), [Math.cos(a) * 0.04, Math.sin(a) * 0.04, 0.36 + i * 0.025], [0, 0, a + Math.PI / 2])); }
    return g;
  },
  flegel(m) {
    const g = gruppe(teil(zyl(0.02, 0.022, 0.4, 6), m('holz'), [0, 0, 0.1], [Math.PI / 2, 0, 0]));
    const kette = [];
    for (let i = 0; i < 5; i++) kette.push(teil(new T.TorusGeometry(0.018, 0.005, 4, 6), m('eisenDunkel'), [0, -i * 0.04, 0.3 + i * 0.012], [0, i % 2 ? Math.PI / 2 : 0, 0]));
    g.add(...kette);
    const kugelG = teil(kugel(0.065, 7, 5), m('eisenDunkel'), [0, -0.24, 0.36]);
    g.add(kugelG);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(teil(kegel(0.018, 0.06, 4), m('eisen'), [Math.cos(a) * 0.07, -0.24 + Math.sin(a) * 0.07, 0.36], [0, 0, a - Math.PI / 2])); }
    return g;
  },
  hellebarde(m) {
    return gruppe(
      teil(zyl(0.018, 0.018, 1.9, 6), m('holz'), [0, 0, 0.35], [Math.PI / 2, 0, 0]),
      teil(box(0.012, 0.2, 0.16), m('eisen'), [0, 0.09, 1.18]),
      teil(kegel(0.025, 0.3, 4), m('eisen'), [0, 0, 1.43], [Math.PI / 2, 0, 0], [1, 1, 0.4]),
      teil(kegel(0.02, 0.12, 4), m('eisen'), [0, -0.08, 1.18], [Math.PI, 0, 0]),
    );
  },
  speer(m) {
    return gruppe(
      teil(zyl(0.016, 0.016, 1.8, 6), m('holz'), [0, 0, 0.4], [Math.PI / 2, 0, 0]),
      teil(kegel(0.035, 0.24, 4), m('eisen'), [0, 0, 1.42], [Math.PI / 2, 0, 0], [1, 1, 0.35]),
      teil(box(0.12, 0.012, 0.03), m('akzent'), [0, 0, 1.25]),
    );
  },
  fackel(m) {
    const g = gruppe(
      teil(zyl(0.022, 0.018, 0.5, 6), m('holz'), [0, 0, 0.12], [Math.PI / 2, 0, 0]),
      teil(zyl(0.04, 0.03, 0.09, 6), m('leder'), [0, 0, 0.38], [Math.PI / 2, 0, 0]),
      teil(kegel(0.05, 0.16, 5), glut('#ff7a2a', 3.2), [0, 0.07, 0.45]),
      teil(kegel(0.03, 0.1, 5), glut('#ffd08a', 4), [0, 0.06, 0.45]),
    );
    const mk = new T.Object3D(); mk.name = 'glut'; mk.userData.farbe = '#ff8a3c'; mk.position.set(0, 0.12, 0.45); g.add(mk);
    return g;
  },
  weihrauch(m) { // Rauchfass an Kette
    const g = gruppe(teil(zyl(0.012, 0.012, 0.22, 5), m('holz'), [0, 0, 0.05], [Math.PI / 2, 0, 0]));
    g.add(teil(rohr([[0, 0, 0.15], [0, -0.1, 0.17], [0, -0.22, 0.18]], 0.005, 6, 3), m('eisenDunkel')));
    g.add(teil(kugel(0.07, 8, 6), m('messing'), [0, -0.27, 0.18]));
    g.add(teil(kegel(0.05, 0.06, 8), m('messing'), [0, -0.2, 0.18]));
    g.add(teil(kugel(0.04, 6, 4), glut('#ff6a1a', 2.5), [0, -0.27, 0.215]));
    const mk = new T.Object3D(); mk.name = 'glut'; mk.userData.farbe = '#ff7a2a'; mk.position.set(0, -0.27, 0.2); g.add(mk);
    return g;
  },
  stab(m) {
    return gruppe(
      teil(zyl(0.02, 0.025, 1.7, 6), m('holz'), [0, 0, 0.3], [Math.PI / 2, 0, 0]),
      teil(kugel(0.07, 7, 5), m('knochen'), [0, 0, 1.2], [0, 0, 0], [1, 1.1, 1.1]),
      teil(kugel(0.02, 5, 4), m('dunkel'), [0.025, 0.06, 1.24]),
      teil(kugel(0.02, 5, 4), m('dunkel'), [-0.025, 0.06, 1.24]),
      teil(new T.TorusGeometry(0.09, 0.008, 4, 10), m('messing'), [0, 0, 1.12]),
    );
  },
  pistole(m) {
    return gruppe(
      teil(box(0.035, 0.1, 0.05), m('holz'), [0, -0.04, -0.01], [0.35, 0, 0]),
      teil(zyl(0.022, 0.022, 0.2, 7), m('eisenDunkel'), [0, 0.02, 0.1], [Math.PI / 2, 0, 0]),
      teil(zyl(0.03, 0.03, 0.03, 7), m('messing'), [0, 0.02, 0.2], [Math.PI / 2, 0, 0]),
    );
  },
  dolch(m) { return gruppe(teil(zyl(0.016, 0.016, 0.1, 6), m('holz'), [0, 0, 0.0], [Math.PI / 2, 0, 0]), teil(box(0.08, 0.02, 0.02), m('eisenDunkel'), [0, 0, 0.06]), teil(box(0.03, 0.008, 0.24), m('eisen'), [0, 0, 0.19]), teil(kegel(0.016, 0.05, 4), m('eisen'), [0, 0, 0.33], [Math.PI / 2, 0, Math.PI / 4], [1, 1, 0.3])); },
  saebel(m) {
    const g = gruppe(teil(zyl(0.017, 0.017, 0.12, 6), m('leder'), [0, 0, 0.02], [Math.PI / 2, 0, 0]), teil(new T.TorusGeometry(0.05, 0.008, 4, 8, Math.PI), m('messing'), [0, -0.03, 0.04], [0, Math.PI / 2, 0]));
    for (let i = 0; i < 5; i++) g.add(teil(box(0.035 - i * 0.003, 0.008, 0.14), m('eisen'), [0, -0.006 * i * i, 0.15 + i * 0.13], [0.06 * i, 0, 0]));
    return g;
  },
  totschlaeger(m) { return gruppe(teil(zyl(0.02, 0.016, 0.3, 6), m('leder'), [0, 0, 0.1], [Math.PI / 2, 0, 0]), teil(kugel(0.04, 6, 4), m('eisenDunkel'), [0, 0, 0.26])); },
  nagelkeule(m) { return WAFFE.keule(m); },
  axt(m) {
    return gruppe(teil(zyl(0.02, 0.022, 0.8, 6), m('holz'), [0, 0, 0.25], [Math.PI / 2, 0, 0]), teil(box(0.015, 0.2, 0.14), m('eisen'), [0, 0.09, 0.6]), teil(box(0.03, 0.06, 0.06), m('eisenDunkel'), [0, 0, 0.6]));
  },
  knochensaege(m) {
    const g = gruppe(teil(box(0.04, 0.09, 0.08), m('holz'), [0, 0, 0]), teil(box(0.008, 0.08, 0.36), m('eisen'), [0, 0.02, 0.24]));
    for (let i = 0; i < 9; i++) g.add(teil(kegel(0.008, 0.02, 3), m('eisen'), [0, -0.025, 0.09 + i * 0.033], [Math.PI, 0, 0]));
    return g;
  },
  beil(m) { return gruppe(teil(zyl(0.018, 0.02, 0.36, 6), m('holz'), [0, 0, 0.1], [Math.PI / 2, 0, 0]), teil(box(0.012, 0.16, 0.22), m('eisen'), [0, -0.04, 0.32])); },
  spitzhacke(m) {
    return gruppe(teil(zyl(0.02, 0.022, 0.85, 6), m('holz'), [0, 0, 0.28], [Math.PI / 2, 0, 0]),
      teil(rohr([[0, -0.28, 0.6], [0, -0.06, 0.68], [0, 0.06, 0.69], [0, 0.28, 0.62]], 0.022, 8, 4), m('eisen')), teil(kegel(0.022, 0.06, 4), m('eisen'), [0, -0.3, 0.59], [Math.PI, 0, 0]));
  },
  dampfhammer(m) {
    return gruppe(teil(zyl(0.025, 0.028, 0.9, 6), m('holz'), [0, 0, 0.3], [Math.PI / 2, 0, 0]), teil(box(0.16, 0.16, 0.26), m('eisenDunkel'), [0, 0, 0.75]), teil(zyl(0.05, 0.05, 0.2, 8), m('messing'), [0, 0.12, 0.72], [Math.PI / 2, 0, 0]), teil(zyl(0.015, 0.015, 0.25, 5), m('messing'), [0, 0.08, 0.55], [Math.PI / 2, 0, 0]));
  },
  muskete(m) {
    const mu = new T.Object3D(); mu.name = 'muendung'; mu.position.set(0, 0.025, 0.86);
    return gruppe(mu, teil(box(0.045, 0.1, 0.32), m('holz'), [0, -0.03, -0.16], [0.12, 0, 0]), teil(box(0.042, 0.05, 0.5), m('holz'), [0, 0.0, 0.22]),
      teil(zyl(0.013, 0.013, 0.72, 6), m('eisen'), [0, 0.025, 0.5], [Math.PI / 2, 0, 0]), teil(box(0.008, 0.025, 0.22), m('eisen'), [0, 0.0, 0.96]), teil(box(0.03, 0.04, 0.06), m('messing'), [0, 0.03, 0.02]));
  },
  schrotflinte(m) {
    const mu = new T.Object3D(); mu.name = 'muendung'; mu.position.set(0, 0.03, 0.6);
    return gruppe(mu, teil(box(0.045, 0.1, 0.28), m('holz'), [0, -0.03, -0.14], [0.15, 0, 0]),
      teil(zyl(0.016, 0.016, 0.5, 6), m('eisenDunkel'), [0.017, 0.03, 0.33], [Math.PI / 2, 0, 0]), teil(zyl(0.016, 0.016, 0.5, 6), m('eisenDunkel'), [-0.017, 0.03, 0.33], [Math.PI / 2, 0, 0]), teil(box(0.04, 0.04, 0.2), m('holz'), [0, 0.0, 0.18]));
  },
  donnerbuechse(m) {
    const mu = new T.Object3D(); mu.name = 'muendung'; mu.position.set(0, 0.03, 0.62);
    return gruppe(mu, teil(box(0.045, 0.1, 0.28), m('holz'), [0, -0.03, -0.14], [0.15, 0, 0]), teil(zyl(0.022, 0.03, 0.5, 7), m('messing'), [0, 0.03, 0.33], [Math.PI / 2, 0, 0]), teil(zyl(0.05, 0.03, 0.08, 8), m('messing'), [0, 0.03, 0.6], [Math.PI / 2, 0, 0]));
  },
  nietbuechse(m) {
    const mu = new T.Object3D(); mu.name = 'muendung'; mu.position.set(0, 0.03, 0.5);
    return gruppe(mu, teil(box(0.08, 0.12, 0.3), m('eisenDunkel'), [0, 0.0, 0.1]), teil(zyl(0.07, 0.07, 0.07, 10), m('messing'), [0, 0.09, 0.05], [0, 0, Math.PI / 2]), teil(zyl(0.02, 0.02, 0.25, 6), m('eisen'), [0, 0.03, 0.36], [Math.PI / 2, 0, 0]), teil(box(0.04, 0.12, 0.05), m('holz'), [0, -0.08, -0.02]));
  },
  gaswerfer(m) {
    const mu = new T.Object3D(); mu.name = 'muendung'; mu.position.set(0, 0.03, 0.55);
    return gruppe(mu, teil(zyl(0.03, 0.035, 0.42, 7), m('eisen'), [0, 0.03, 0.25], [Math.PI / 2, 0, 0]), teil(zyl(0.05, 0.03, 0.08, 8), m('messing'), [0, 0.03, 0.5], [Math.PI / 2, 0, 0]), teil(box(0.03, 0.1, 0.05), m('holz'), [0, -0.05, 0]),
      teil(rohr([[0, 0.0, -0.02], [0.05, -0.15, -0.1], [0.1, -0.1, -0.3]], 0.015, 8, 4), m('leder')));
  },
  flammenwerfer(m) {
    const g = WAFFE.gaswerfer(m), mk = new T.Object3D(); mk.name = 'glut'; mk.userData.farbe = '#ff8a3c'; mk.position.set(0, 0.03, 0.56);
    g.add(teil(kugel(0.025, 6, 4), glut('#ff7a2a', 3), [0, 0.03, 0.56]), mk);
    return g;
  },
  giesskelle(m) {
    const mk = new T.Object3D(); mk.name = 'glut'; mk.userData.farbe = '#ff7a2a'; mk.position.set(0, 0.06, 0.62);
    return gruppe(mk, teil(zyl(0.02, 0.02, 0.6, 6), m('eisenDunkel'), [0, 0, 0.25], [Math.PI / 2, 0, 0]), teil(kugel(0.1, 8, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m('eisenDunkel', 'doppelt'), [0, 0.04, 0.62]), teil(zyl(0.085, 0.085, 0.01, 8), glut('#ff6a14', 3.2), [0, 0.035, 0.62]));
  },
  flammenschwert(m) {
    const g = WAFFE.zweihaender(m);
    g.add(teil(box(0.07, 0.016, 0.9), glut('#ff7a2a', 1.6), [0, 0, 0.67]));
    const mk = new T.Object3D(); mk.name = 'glut'; mk.userData.farbe = '#ff8a3c'; mk.position.set(0, 0, 0.8); g.add(mk);
    return g;
  },
  trommelstock(m) { return gruppe(teil(zyl(0.01, 0.012, 0.32, 5), m('holz'), [0, 0, 0.12], [Math.PI / 2, 0, 0]), teil(kugel(0.018, 5, 4), m('stoff2'), [0, 0, 0.28])); },
};
export const GRIFF = { gewehr: 'pistole', pistole: 'pistole', muskete: 'pistole', schrotflinte: 'pistole', donnerbuechse: 'pistole', nietbuechse: 'pistole', gaswerfer: 'pistole', flammenwerfer: 'pistole' };
const SCHILD = {
  rund(m) {
    return gruppe(
      teil(zyl(0.27, 0.27, 0.035, 12), m('holz'), [0, 0, 0], [0, 0, 0]),
      teil(new T.TorusGeometry(0.27, 0.014, 4, 12), m('eisenDunkel'), [0, 0.018, 0], [Math.PI / 2, 0, 0]),
      teil(kugel(0.06, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), m('eisen'), [0, 0.018, 0]),
    );
  },
  turm(m) { // großer Schild mit Kreuz
    return gruppe(
      teil(box(0.42, 0.035, 0.66), m('eisen'), [0, 0, 0]),
      teil(box(0.07, 0.04, 0.5), m('akzent'), [0, 0.012, 0]),
      teil(box(0.32, 0.04, 0.07), m('akzent'), [0, 0.012, 0.1]),
    );
  },
  buch(m) {
    return gruppe(
      teil(box(0.18, 0.06, 0.24), m('leder'), [0, 0, 0]),
      teil(box(0.16, 0.065, 0.22), m('knochen'), [0.012, 0, 0]),
      teil(box(0.03, 0.07, 0.1), m('messing'), [0, 0, 0]),
    );
  },
  laterne(m) {
    const g = gruppe(
      teil(zyl(0.05, 0.06, 0.13, 6), m('eisenDunkel', 'doppelt'), [0, -0.12, 0]),
      teil(kegel(0.065, 0.06, 6), m('eisenDunkel'), [0, -0.03, 0]),
      teil(kugel(0.035, 6, 4), glut('#ffb35a', 3), [0, -0.12, 0]),
      teil(new T.TorusGeometry(0.03, 0.006, 4, 8), m('eisenDunkel'), [0, 0.02, 0]),
    );
    const mk = new T.Object3D(); mk.name = 'glut'; mk.userData.farbe = '#ffb35a'; mk.position.set(0, -0.12, 0); g.add(mk);
    return g;
  },
  klemmbrett(m) { return gruppe(teil(box(0.18, 0.02, 0.25), m('holz'), [0, 0, 0]), teil(box(0.16, 0.024, 0.2), m('stoff2'), [0, 0.003, -0.01]), teil(box(0.06, 0.03, 0.02), m('messing'), [0, 0.01, 0.11])); },
};

// ---------- Bausatz laden ----------
export class Bausatz {
  constructor() { this.gltf = {}; this.loader = new T.GLTFLoader(); }
  async laden(namen, pfad) {
    await Promise.all(namen.map(n => new Promise((ok, f) => this.loader.load(pfad + n + '.glb', g => { this.gltf[n] = g; ok(); }, undefined, f))));
  }
  clips(n) { return this.gltf[n].animations; }
}

const SLOT = /_(Body|Legs|Pants|Feet|Head)$/;
function slotVon(name) { const t = SLOT.exec(name); if (!t) return null; return t[1] === 'Pants' ? 'Legs' : t[1]; }

// rezept: { basis:'King', teile:{Body:'Swat',Legs:'King',...}, ohne:['Hair',...], kopf:['stahlteller','gasmaske'], koerper:[['mantel',{}],...], rechts:'gewehr', links:'rund', bande:'eisen', farben:{Swat:'stoff'} }
export function figurBauen(bs, rz) {
  const bande = rz.bande || 'trommel';
  const m = (rolle, extra) => material(bande, rolle, extra);
  const basisG = bs.gltf[rz.basis];
  const wurzel = T.skelettKlonen(basisG.scene);
  const knochen = {};
  wurzel.traverse(o => { if (o.isBone) knochen[o.name] = o; });
  const armatur = wurzel.getObjectByName('CharacterArmature') || wurzel;
  // vorhandene Teile einsammeln
  const teile = {};
  for (const k of [...armatur.children]) {
    const s = slotVon(k.name);
    if (s) teile[s] = k;
    else if (!k.isBone) k.removeFromParent(); // Pistole, Rucksack
  }
  const lose = [];
  wurzel.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) lose.push(o); }); // Schwert an der Hand
  for (const o of lose) o.removeFromParent();
  for (const [slot, quelle] of Object.entries(rz.teile || {})) {
    if (teile[slot]) teile[slot].removeFromParent();
    if (!quelle) continue;
    const q = T.skelettKlonen(bs.gltf[quelle].scene);
    const qa = q.getObjectByName('CharacterArmature') || q;
    const neu = qa.children.find(c => slotVon(c.name) === slot);
    if (!neu) continue;
    neu.traverse(o => {
      if (o.isSkinnedMesh) {
        const kn = o.skeleton.bones.map(b => knochen[b.name] || b);
        o.bind(new T.Skeleton(kn, o.skeleton.boneInverses), o.bindMatrix);
      }
    });
    armatur.add(neu);
    teile[slot] = neu;
  }
  // Materialien
  const ohne = new Set(rz.ohne || []);
  let skelett = null;
  wurzel.traverse(o => {
    if (!o.isMesh) return;
    const n = o.material.name;
    if (ohne.has(n)) { o.visible = false; return; }
    let rolle = (rz.farben && rz.farben[n]) || ROLLEN[n] || 'stoff';
    if (rolle === 'haar' && rz.haar === 'grau') rolle = 'haarGrau';
    o.material = m(rolle);
    o.castShadow = true; o.receiveShadow = true;
    o.frustumCulled = false;
    if (o.isSkinnedMesh && !skelett) skelett = o.skeleton;
  });
  // Ruhepose für das Anbringen
  skelett.pose();
  wurzel.updateMatrixWorld(true);
  const lichter = [];
  const f = {
    knochen,
    pos(name) { const p = new T.Vector3(); knochen[name].getWorldPosition(p); return p; },
    weich(mesh, gewichte) { mesh.userData.weich = gewichte; mesh.castShadow = true; wurzel.add(mesh); return mesh; },
    an(knochenName, obj, offset = V(0, 0, 0), rot = [0, 0, 0]) {
      const b = knochen[knochenName];
      const p = new T.Vector3(); b.getWorldPosition(p);
      obj.position.copy(p).add(offset);
      obj.rotation.set(...rot);
      wurzel.add(obj); obj.updateMatrixWorld(true);
      b.attach(obj);
      return obj;
    },
    anOberschenkel(s, obj) {
      const a = new T.Vector3(), b = new T.Vector3();
      knochen['UpperLeg' + s].getWorldPosition(a); knochen['LowerLeg' + s].getWorldPosition(b);
      const achse = a.clone().sub(b).normalize();
      const h = new T.Group();
      h.quaternion.setFromUnitVectors(V(0, 1, 0), achse);
      h.position.copy(a);
      h.add(obj);
      wurzel.add(h); h.updateMatrixWorld(true);
      knochen['UpperLeg' + s].attach(h);
    },
  };
  for (const k of rz.kopf || []) {
    const t = Array.isArray(k) ? KOPF[k[0]](m, ...k.slice(1)) : KOPF[k](m);
    f.an('Head', t, V(0, 0, 0));
  }
  for (const k of rz.koerper || []) {
    const [n, opt] = Array.isArray(k) ? k : [k, {}];
    KOERPER[n](m, f, opt);
  }
  const griffR = new T.Group();
  griffR.position.set(0, 0.091, -0.025); griffR.quaternion.set(0.497, -0.503, -0.503, 0.496);
  knochen.Middle1R.add(griffR);
  griffR.updateMatrixWorld(true);
  const spiegel = (quelle, knochenName) => {
    const S = new T.Matrix4().makeScale(-1, 1, 1);
    const mw = S.clone().multiply(quelle.matrixWorld).multiply(S);
    const g = new T.Group();
    mw.decompose(g.position, g.quaternion, g.scale);
    wurzel.add(g); g.updateMatrixWorld(true);
    knochen[knochenName].attach(g);
    return g;
  };
  // Pistolengriff: in der T-Pose zeigt der Lauf entlang -x, oben ist +z
  const pistolenGriff = (s) => {
    const g = new T.Group();
    const w = new T.Vector3(); knochen['Middle1' + s].getWorldPosition(w);
    const sx = s === 'R' ? 1 : -1;
    g.position.set(w.x - sx * 0.035, w.y - 0.02, w.z + 0.05);
    g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0, -sx, 0), V(0, 0, 1), V(-sx, 0, 0)));
    wurzel.add(g); g.updateMatrixWorld(true);
    knochen['Middle1' + s].attach(g);
    return g;
  };
  const halte = (name, s) => {
    let w, griff;
    if (SCHILD[name] && !['buch', 'laterne', 'klemmbrett'].includes(name)) {
      // Schild am Unterarm, Vorderseite zeigt in der T-Pose nach oben
      const a = new T.Vector3(), b = new T.Vector3();
      knochen['LowerArm' + s].getWorldPosition(a); knochen['Wrist' + s].getWorldPosition(b);
      w = SCHILD[name](m);
      const g = new T.Group(); g.position.copy(a.lerp(b, 0.5)).add(V(0, 0.07, 0)); g.rotation.set(0, Math.PI / 2, 0);
      g.add(w); wurzel.add(g); g.updateMatrixWorld(true); knochen['LowerArm' + s].attach(g);
    } else {
      w = (WAFFE[name] || SCHILD[name])(m);
      // Schusswaffen ohne eigene Mündung bekommen eine am vorderen Ende
      if (GRIFF[name]) w.userData.schusswaffe = true;
      if (GRIFF[name] && !w.getObjectByName('muendung')) {
        const box = new T.Box3().setFromObject(w), mu = new T.Object3D(); mu.name = 'muendung';
        mu.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2 + 0.01, box.max.z); w.add(mu);
      }
      if (GRIFF[name] === 'pistole') griff = pistolenGriff(s);
      else griff = s === 'R' ? griffR : spiegel(griffR, 'Middle1L');
      griff.add(w);
    }
  };
  if (rz.rechts) halte(rz.rechts, 'R');
  if (rz.links) halte(rz.links, 'L');
  if (rz.backen !== false) figurBacken(wurzel, skelett, rz.schmutz);
  const mixer = new T.AnimationMixer(wurzel);
  const clips = basisG.animations.length ? basisG.animations : bs.gltf[rz.basis.startsWith('F_') ? 'F_Witch' : 'King'].animations;
  return { wurzel, mixer, knochen, lichter, clips, bande };
}
export function spiele(fig, name, zeit = 0, tempo = 1) {
  const c = fig.clips.find(c => c.name === name);
  if (!c) { console.log('fehlt', name); return null; }
  const a = fig.mixer.clipAction(c); a.reset(); a.timeScale = tempo; a.play();
  fig.mixer.update(zeit);
  return a;
}

// ---------- Sockel ----------
export function sockel(r, ringFarbe, erdeMat) {
  const g = new T.Group();
  g.add(teil(drehk([[0, 0], [r, 0], [r, 0.05], [r - 0.035, 0.085], [0, 0.085]], 20), material('rand', 'dunkel')));
  g.add(teil(new T.TorusGeometry(r - 0.004, 0.014, 4, 28), new T.MeshStandardMaterial({ color: ringFarbe, roughness: 0.6, metalness: 0.2 }), [0, 0.03, 0], [Math.PI / 2, 0, 0]));
  // Grasbüschel und Steinchen
  const gras = material('rand', 'stoff2');
  for (let i = 0; i < 3; i++) {
    const a = i * 2.3 + r * 7, d = r * (0.55 + (i % 2) * 0.25);
    const b = new T.Group(); b.position.set(Math.cos(a) * d, 0.085, Math.sin(a) * d);
    for (let j = 0; j < 4; j++) b.add(teil(kegel(0.012, 0.09 + j * 0.015, 3), gras, [Math.cos(j * 1.7) * 0.02, 0.045, Math.sin(j * 1.7) * 0.02], [Math.cos(j) * 0.35, 0, Math.sin(j) * 0.35]));
    g.add(b);
  }
  g.add(teil(new T.DodecahedronGeometry(0.035, 0), material('rand', 'eisenDunkel'), [r * 0.5, 0.1, -r * 0.45], [0.4, 0.2, 0], [1, 0.6, 1]));
  statischBacken(g);
  const deckel = teil(new T.CircleGeometry(r - 0.035, 20), erdeMat, [0, 0.087, 0], [-Math.PI / 2, 0, 0]);
  deckel.castShadow = false; g.add(deckel);
  return g;
}

// ---------- Rezept aus Charakter und Ausrüstung ----------
const KOPF_BILD = { dreispitz: ['dreispitz'], grenadiermuetze: ['grenadiermuetze'], baerenfell: ['baerenfell'], pferdeschaedel: ['pferdeschaedel'], stahlhelm: ['stahlteller'], gasmaske: ['gasmaske'], schnabelmaske: ['pestmaske', 'krempenhut'], haube: ['haube'], zylinder: ['zylinder'], melone: ['melone'] };
const HUT = new Set(['dreispitz', 'grenadiermuetze', 'baerenfell', 'pferdeschaedel', 'stahlteller', 'kammhelm', 'topfhelm', 'kessel', 'schaufelhelm', 'kapuze', 'kapuze_leder', 'kapuze_stoff', 'krempenhut', 'haube', 'zylinder', 'melone', 'schweisshelm', 'grubenlampe', 'schirmmuetze', 'dornenkrone']);
const MASKE = new Set(['gasmaske', 'pestmaske', 'knochenmaske', 'schleier']);
// Erkennungszeichen jeder Oberrubrik, immer sichtbar
const ZEICHEN = { trommel: { kopf: ['augenschatten'], koerper: ['kreuzgurt'] }, lazarus: { kopf: ['naehteGesicht'], koerper: ['verband'] }, hallgrund: { kopf: ['russ'], koerper: ['nummer'] }, atem: { kopf: ['gasmaske'], koerper: [] } };
const KOERPER_BILD = { leder: [], kuerass: ['brustpanzer'], kesselblech: ['kesselblech'], grabenpanzer: ['brustpanzer', ['schulterplatten', {}]] };
const LINKS_BILD = { schild: 'rund', buch: 'buch', laterne: 'laterne', klemmbrett: 'klemmbrett', fackel: 'fackel', dolch: 'dolch' };
export function rezeptVon(id, ausr = {}, unter) {
  const d = CHARAKTERE[id], a = d.aussehen;
  const item = p => ausr[p] && AUSRUESTUNG[ausr[p]];
  const nah = item('nah'), fern = item('fern'), zweit = item('zweit'), kopfI = item('kopf'), rue = item('ruestung'), hilfs = item('hilfs');
  let kopf = [...(a.kopf || [])];
  const koerper = [...(a.koerper || [])];
  if (kopfI) {
    const neu = KOPF_BILD[kopfI.bild] || [];
    const hut = neu.some(x => HUT.has(x)), maske = neu.some(x => MASKE.has(x));
    kopf = kopf.filter(x => !(hut && HUT.has(x)) && !(maske && MASKE.has(x)));
    kopf.push(...neu);
  }
  if (a.haar === 'grau') kopf.push('zopf');
  const z = ZEICHEN[d.ober];
  if (z) {
    const verdeckt = kopf.some(x => MASKE.has(x) || x === 'schweisshelm');
    for (const k of z.kopf) if (!kopf.includes(k) && !(verdeckt && k !== 'gasmaske') && !(k === 'gasmaske' && kopf.includes('schweisshelm'))) kopf.push(k);
    for (const k of z.koerper) if (!koerper.includes(k)) koerper.push(k);
  }
  if (rue) koerper.push(...(KOERPER_BILD[rue.bild] || []));
  if (hilfs) koerper.push(hilfs.bild);
  if (fern && ['flammenwerfer', 'gaswerfer'].includes(fern.bild) && !koerper.includes('gaskessel')) koerper.push('gaskessel');
  let rechts = null, links = null;
  const schuetze = d.rolle === 'schuetze' || (!nah && fern);
  if (zweit?.bild === 'trommel') { koerper.push('trommelHuefte'); rechts = 'trommelstock'; links = 'trommelstock'; }
  else {
    if (fern && (schuetze || !nah)) rechts = fern.bild;
    else if (nah) { rechts = nah.bild; if (fern) { if (fern.zweihand) koerper.push(['gewehrRuecken', { waffe: fern.bild }]); else if (!zweit) links = fern.bild; } }
    if (zweit) links = LINKS_BILD[zweit.bild] || zweit.bild;
  }
  const gewehr = rechts && GRIFF[rechts] === 'pistole';
  let seed = 0; for (const ch of id + unter) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  return {
    schmutz: { art: { trommel: 'schimmel', lazarus: 'blut', hallgrund: 'russ', atem: 'gas' }[d.ober], seed },
    basis: a.basis, teile: a.teile, ohne: a.ohne, farben: a.farben, kopf, koerper, rechts, links, haar: a.haar,
    bande: d.ober + ':' + unter, groesse: a.groesse || 1,
    anim: { idle: gewehr ? 'Idle_Gun' : d.rolle === 'mystiker' ? 'Idle' : 'Idle_Sword', nah: 'Sword_Slash', fern: 'Gun_Shoot', zauber: d.rolle === 'mystiker' || d.rolle === 'hauptmann' ? 'Interact' : 'Sword_Slash' },
  };
}


// ---------- Einzelne Ausrüstungsteile als Modell (für Symbole im Inventar) ----------
// Liefert null, wenn das Teil nur am Körper gebaut werden kann (Mäntel, Taschen); dann nimmt die Oberfläche ein Zeichen.
export function teilModell(id, bande = 'hallgrund:grube') {
  const i = AUSRUESTUNG[id]; if (!i) return null;
  const m = (rolle, extra) => material(bande, rolle, extra);
  try {
    if (i.platz === 'nah' || i.platz === 'fern') return WAFFE[i.bild] ? WAFFE[i.bild](m) : null;
    if (i.platz === 'kopf') {
      const teile = (KOPF_BILD[i.bild] || [i.bild]).filter(k => KOPF[k]);
      return teile.length ? gruppe(...teile.map(k => KOPF[k](m))) : null;
    }
    if (i.platz === 'zweit') { const b = LINKS_BILD[i.bild] || i.bild; if (EINZEL[i.id]) return EINZEL[i.id](m); return SCHILD[b] ? SCHILD[b](m) : WAFFE[b] ? WAFFE[b](m) : null; }
    if (EINZEL[i.id]) return EINZEL[i.id](m);
  } catch (e) { console.warn('[Wisp] Teil nicht baubar', id, e); }
  return null;
}

// Teile, die am Körper anders gebaut werden, als Einzelstück
const EINZEL = {
  ledermantel(m) {
    const g = gruppe(teil(zyl(0.17, 0.26, 0.62, 10, true, 0.5, Math.PI * 2 - 1.0), m('leder', 'doppelt'), [0, 0, 0]));
    g.add(teil(box(0.06, 0.3, 0.02), m('leder'), [-0.06, 0.16, 0.2], [0.15, 0, 0.25]), teil(box(0.06, 0.3, 0.02), m('leder'), [0.06, 0.16, 0.2], [0.15, 0, -0.25]));
    g.add(teil(box(0.42, 0.04, 0.05), m('dunkel'), [0, 0.05, 0.02]));
    return g;
  },
  kuerass(m) {
    return gruppe(
      teil(zyl(0.17, 0.21, 0.42, 14, true, -Math.PI / 2, Math.PI), m('eisen', 'doppelt'), [0, 0, 0], [0, 0, 0], [1, 1, 0.75]),
      teil(new T.TorusGeometry(0.1, 0.014, 4, 12, Math.PI), m('messing'), [0, 0.2, 0.06], [0, 0, 0]),
      teil(box(0.012, 0.36, 0.02), m('eisenDunkel'), [0, 0, 0.16]),
    );
  },
  grabenpanzer(m) {
    const g = EINZEL.kuerass(m);
    for (const sx of [-1, 1]) g.add(teil(kugel(0.1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), m('eisenDunkel', 'doppelt'), [sx * 0.24, 0.2, 0], [0, 0, sx * 0.4]));
    g.add(teil(box(0.3, 0.05, 0.12), m('eisenDunkel'), [0, -0.24, 0.05]));
    return g;
  },
  kesselblech(m) {
    const g = gruppe(teil(zyl(0.2, 0.2, 0.42, 14, true), m('eisenDunkel', 'doppelt'), [0, 0, 0]), teil(new T.TorusGeometry(0.2, 0.012, 4, 16), m('messing'), [0, 0.18, 0], [Math.PI / 2, 0, 0]), teil(new T.TorusGeometry(0.2, 0.012, 4, 16), m('messing'), [0, -0.18, 0], [Math.PI / 2, 0, 0]));
    for (let i = 0; i < 8; i++) { const w = i / 8 * Math.PI * 2; g.add(teil(kugel(0.014, 4, 3), m('messing'), [Math.cos(w) * 0.205, 0.08, Math.sin(w) * 0.205])); }
    return g;
  },
  trommel(m) {
    const g = gruppe(teil(zyl(0.16, 0.16, 0.2, 14), m('akzent'), [0, 0, 0]), teil(zyl(0.165, 0.165, 0.025, 14), m('knochen'), [0, 0.1, 0]), teil(zyl(0.165, 0.165, 0.025, 14), m('holz'), [0, -0.1, 0]));
    for (let i = 0; i < 6; i++) { const w = i / 6 * Math.PI * 2; g.add(teil(box(0.008, 0.2, 0.008), m('messing'), [Math.cos(w) * 0.165, 0, Math.sin(w) * 0.165], [0.3 * Math.sin(w), 0, 0.3 * Math.cos(w)])); }
    g.add(teil(zyl(0.008, 0.01, 0.3, 5), m('holz'), [0.08, 0.2, 0.03], [0, 0, -0.9]), teil(zyl(0.008, 0.01, 0.3, 5), m('holz'), [-0.06, 0.2, 0.06], [0, 0, 0.9]));
    return g;
  },
  granate(m) { return gruppe(teil(zyl(0.05, 0.05, 0.1, 10), m('eisenDunkel'), [0, 0.12, 0]), teil(zyl(0.014, 0.014, 0.26, 6), m('holz'), [0, -0.06, 0]), teil(zyl(0.018, 0.018, 0.02, 6), m('messing'), [0, -0.19, 0])); },
  verband(m) { return gruppe(teil(zyl(0.06, 0.06, 0.08, 12), m('knochen'), [0, 0, 0], [Math.PI / 2, 0, 0]), teil(box(0.07, 0.004, 0.18), m('knochen'), [0.05, -0.05, 0.08], [0, 0.4, 0]), teil(kugel(0.03, 6, 4), m('akzent'), [0.0, 0.03, 0.035], [0, 0, 0], [1, 0.5, 0.3])); },
  schnaps(m) { return gruppe(teil(zyl(0.05, 0.05, 0.16, 10), m('glas'), [0, 0, 0]), teil(zyl(0.018, 0.04, 0.06, 8), m('glas'), [0, 0.11, 0]), teil(zyl(0.02, 0.02, 0.03, 6), m('holz'), [0, 0.155, 0]), teil(box(0.07, 0.06, 0.003), m('knochen'), [0, -0.01, 0.051])); },
  rauchtopf(m) { return gruppe(teil(zyl(0.07, 0.08, 0.14, 10), m('eisenDunkel'), [0, 0, 0]), teil(zyl(0.02, 0.02, 0.05, 6), m('messing'), [0, 0.09, 0]), teil(new T.TorusGeometry(0.05, 0.008, 4, 10, Math.PI), m('eisen'), [0, 0.08, 0], [0, 0, 0])); },
};
