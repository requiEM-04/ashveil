// Rüstkammer: setzt Figuren aus Körperteilen zusammen und hängt Ausrüstung an die Knochen.
import * as T from './drei.js';
import { figurBacken, statischBacken } from './backen.js';

const V = (x, y, z) => new T.Vector3(x, y, z);

// ---------- Farben ----------
export const PALETTEN = {
  eisen: { haut: '#a3968a', haar: '#2b2724', auge: '#121110', eisen: '#8a8b87', eisenDunkel: '#47484a', dunkel: '#232323', messing: '#86704a', stoff: '#5a5b52', stoff2: '#776e5e', leder: '#3d3026', akzent: '#6a2b23', glas: '#1d2222', knochen: '#c9c0ae', holz: '#4b3b2d', ring: '#cfc6b2' },
  asche: { haut: '#8d8780', haar: '#1d1b1a', auge: '#0f0f0f', eisen: '#615d58', eisenDunkel: '#2d2b29', dunkel: '#1c1a19', messing: '#77623f', stoff: '#2e2b29', stoff2: '#7b7266', leder: '#4a3628', akzent: '#87461d', glas: '#2b1a10', knochen: '#d0c7b4', holz: '#3b3027', ring: '#9a5a32' },
  moor: { haut: '#9a9080', haar: '#2a2621', auge: '#111', eisen: '#6c6e66', eisenDunkel: '#34362f', dunkel: '#21221e', messing: '#7a6b46', stoff: '#3d4334', stoff2: '#5f5b47', leder: '#3e3427', akzent: '#566240', glas: '#1d2420', knochen: '#c4bca6', holz: '#43382a', ring: '#8fa078' },
  salz: { haut: '#aaa196', haar: '#3a3633', auge: '#111', eisen: '#9a9c97', eisenDunkel: '#4a4d4c', dunkel: '#2a2c2c', messing: '#8f8466', stoff: '#7f8482', stoff2: '#b5b2a7', leder: '#4b4036', akzent: '#3e6566', glas: '#22302f', knochen: '#d8d2c4', holz: '#5a4c3d', ring: '#7fa8ad' },
};
const ART = { haut: [0.72, 0], haar: [0.9, 0], auge: [0.35, 0], eisen: [0.4, 0.82], eisenDunkel: [0.5, 0.75], dunkel: [0.85, 0.05], messing: [0.36, 0.88], stoff: [0.96, 0], stoff2: [0.96, 0], leder: [0.66, 0], akzent: [0.92, 0], glas: [0.12, 0.5], knochen: [0.78, 0], holz: [0.88, 0], ring: [0.8, 0] };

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
  const p = PALETTEN[bande] || PALETTEN.eisen;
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
  mantel(m, f, opt = {}) { // lange Schöße an beiden Beinen + Rückenteil
    const l = opt.laenge || 0.62;
    f.anOberschenkel('L', schoss(m, 1, l, opt.rolle));
    f.anOberschenkel('R', schoss(m, -1, l, opt.rolle));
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
  umhang(m, f, opt = {}) {
    const geo = zyl(0.2, 0.36, 0.95, 12, true, Math.PI - 1.25, 2.5);
    const g = teil(geo, m(opt.rolle || 'akzent', 'doppelt'), [0, -0.42, -0.02]);
    f.an('Chest', gruppe(g, teil(zyl(0.21, 0.21, 0.05, 12, true, Math.PI - 1.4, 2.8), m('leder', 'doppelt'), [0, 0.06, -0.02])), V(0, 0.1, -0.02), [0.08, 0, 0]);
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
    g.userData.licht = V(0, 0.12, 0.45);
    return g;
  },
  weihrauch(m) { // Rauchfass an Kette
    const g = gruppe(teil(zyl(0.012, 0.012, 0.22, 5), m('holz'), [0, 0, 0.05], [Math.PI / 2, 0, 0]));
    g.add(teil(rohr([[0, 0, 0.15], [0, -0.1, 0.17], [0, -0.22, 0.18]], 0.005, 6, 3), m('eisenDunkel')));
    g.add(teil(kugel(0.07, 8, 6), m('messing'), [0, -0.27, 0.18]));
    g.add(teil(kegel(0.05, 0.06, 8), m('messing'), [0, -0.2, 0.18]));
    g.add(teil(kugel(0.04, 6, 4), glut('#ff6a1a', 2.5), [0, -0.27, 0.215]));
    g.userData.licht = V(0, -0.27, 0.2);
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
};
const GRIFF = { gewehr: 'pistole', pistole: 'pistole' };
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
    g.userData.licht = V(0, -0.12, 0);
    return g;
  },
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
  const bande = rz.bande || 'eisen';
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
    const rolle = (rz.farben && rz.farben[n]) || ROLLEN[n] || 'stoff';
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
    if (SCHILD[name] && name !== 'buch' && name !== 'laterne') {
      // Schild am Unterarm, Vorderseite zeigt in der T-Pose nach oben
      const a = new T.Vector3(), b = new T.Vector3();
      knochen['LowerArm' + s].getWorldPosition(a); knochen['Wrist' + s].getWorldPosition(b);
      w = SCHILD[name](m);
      const g = new T.Group(); g.position.copy(a.lerp(b, 0.5)).add(V(0, 0.07, 0)); g.rotation.set(0, Math.PI / 2, 0);
      g.add(w); wurzel.add(g); g.updateMatrixWorld(true); knochen['LowerArm' + s].attach(g);
    } else {
      w = (WAFFE[name] || SCHILD[name])(m);
      if (GRIFF[name] === 'pistole') griff = pistolenGriff(s);
      else griff = s === 'R' ? griffR : spiegel(griffR, 'Middle1L');
      griff.add(w);
    }
    if (w.userData.licht) lichter.push([w, w.userData.licht]);
  };
  if (rz.rechts) halte(rz.rechts, 'R');
  if (rz.links) halte(rz.links, 'L');
  if (rz.backen !== false) figurBacken(wurzel, skelett);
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
export function sockel(r, bande, erdeMat) {
  const p = PALETTEN[bande];
  const g = new T.Group();
  g.add(teil(drehk([[0, 0], [r, 0], [r, 0.05], [r - 0.035, 0.085], [0, 0.085]], 20), material('rand', 'dunkel')));
  const ring = teil(new T.TorusGeometry(r - 0.004, 0.012, 4, 24), new T.MeshStandardMaterial({ color: p.ring, roughness: 0.6, metalness: 0.2 }), [0, 0.03, 0], [Math.PI / 2, 0, 0]);
  g.add(ring);
  const deckel = teil(new T.CircleGeometry(r - 0.035, 20), erdeMat, [0, 0.087, 0], [-Math.PI / 2, 0, 0]);
  g.add(deckel);
  // Grasbüschel und Steinchen
  const gras = material('rand', 'stoff2');
  for (let i = 0; i < 3; i++) {
    const a = i * 2.3 + r * 7, d = r * (0.55 + (i % 2) * 0.25);
    const b = new T.Group(); b.position.set(Math.cos(a) * d, 0.085, Math.sin(a) * d);
    for (let j = 0; j < 4; j++) b.add(teil(kegel(0.012, 0.09 + j * 0.015, 3), gras, [Math.cos(j * 1.7) * 0.02, 0.045, Math.sin(j * 1.7) * 0.02], [Math.cos(j) * 0.35, 0, Math.sin(j) * 0.35]));
    g.add(b);
  }
  g.add(teil(new T.DodecahedronGeometry(0.035, 0), material('rand', 'eisenDunkel'), [r * 0.5, 0.1, -r * 0.45], [0.4, 0.2, 0], [1, 0.6, 1]));
  return statischBacken(g);
}
