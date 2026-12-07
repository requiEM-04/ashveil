// Rüstkammer: setzt Figuren aus Körperteilen zusammen und hängt Ausrüstung an die Knochen.
import * as T from '../vendor/drei.js?v=2.13.3';
import { figurBacken, statischBacken } from './backen.js?v=2.13.3';
import { STOFFE } from './kacheln.js?v=2.13.3';
import { baumBauen, baumStrahl } from './trefferbaum.js?v=2.13.3';
import { CHARAKTERE, AUSRUESTUNG, UNTER } from './welt.js?v=2.13.3';
import { koerperNeu, KOERPER_DATEIEN, BEZUG, RAHMEN, kopfHoehe, skalieren, clipsFuer, rolleNeu, posieren, KLEIDUNG, kleidungDatei, KLEIDUNG_KACHEL, kleidungFuer, kleidungAnziehen, UEBER, ueberFuer } from './koerper.js?v=2.13.3';

const V = (x, y, z) => new T.Vector3(x, y, z);

// ---------- Farben ----------
export const PALETTEN = {
  kirche: { fleck: '#5d5634', russ: '#2e2a26', haut: '#8a8070', haar: '#3a332c', haarGrau: '#8f8b84', auge: '#151413', eisen: '#80817c', eisenDunkel: '#45464a', dunkel: '#1e1d1f', messing: '#a08a50', stoff: '#2e2c30', stoff2: '#b9b2a2', leder: '#3e3127', akzent: '#7a1f1c', glas: '#1d2222', knochen: '#cfc6b3', holz: '#4a3a2c', leiche: '#8c9496' },
  kalifat: { fleck: '#6a5a3a', russ: '#2e2a26', haut: '#8a6e56', haar: '#231e1a', haarGrau: '#8a847c', auge: '#141312', eisen: '#86847c', eisenDunkel: '#4a4842', dunkel: '#232120', messing: '#a8894e', stoff: '#5a4c3c', stoff2: '#c2b49a', leder: '#4a3626', akzent: '#7a2a22', glas: '#2a2420', knochen: '#d2c9b6', holz: '#4e3c2a', leiche: '#8c9496' },
  freistaat: { fleck: '#5d5634', russ: '#2e2a26', haut: '#86765f', haar: '#2b2622', haarGrau: '#878079', auge: '#131212', eisen: '#73716b', eisenDunkel: '#3a3835', dunkel: '#1e1d1c', messing: '#9a7d4a', stoff: '#3a4048', stoff2: '#8a8678', leder: '#4a3a2c', akzent: '#5a6e4a', glas: '#1f2526', knochen: '#cdc3ae', holz: '#4c3c2d', leiche: '#8c9496' },
  haeretiker: { fleck: '#5a6430', russ: '#2e2a26', haut: '#8a857a', haar: '#2a2621', haarGrau: '#878278', auge: '#121211', eisen: '#6f716a', eisenDunkel: '#3a3c36', dunkel: '#1c1d1a', messing: '#8a7a48', stoff: '#34352e', stoff2: '#6e6a58', leder: '#3d3226', akzent: '#7a7a2a', glas: '#3a3418', knochen: '#cec4ae', holz: '#4a3d2e', leiche: '#8a9290' },
  rand: { dunkel: '#1d1c1b', stoff2: '#5b5544', eisenDunkel: '#3c3b38' },
};
const palette = new Map();
function paletteVon(bande) {
  if (palette.has(bande)) return palette.get(bande);
  const [ober, unter] = bande.split(':'), p = { ...(PALETTEN[ober] || PALETTEN.kirche) };
  if (unter && UNTER[unter]?.akzent) p.akzent = UNTER[unter].akzent;
  palette.set(bande, p); return p;
}
const ART = { fleck: [0.95, 0], russ: [1, 0], haarGrau: [0.9, 0], leiche: [0.8, 0], haut: [0.72, 0], haar: [0.9, 0], auge: [0.35, 0], eisen: [0.4, 0.82], eisenDunkel: [0.5, 0.75], dunkel: [0.85, 0.05], messing: [0.36, 0.88], stoff: [0.96, 0], stoff2: [0.96, 0], leder: [0.66, 0], akzent: [0.92, 0], glas: [0.12, 0.5], knochen: [0.78, 0], holz: [0.88, 0], ring: [0.8, 0] };
const ART_ROLLEN = new Set(Object.keys(ART));

const ROLLEN = {
  Skin: 'haut', Skin_Darker: 'haut', Hair: 'haar', Hair_Brown: 'haar', Hair_Black: 'haar', Hair_Blond: 'haar', Hair_White: 'haar', Eyebrows: 'haar', Moustache: 'haar', Eye: 'auge',
  Metal: 'eisen', Grey: 'eisenDunkel', Visor: 'glas', Metal_Dark: 'eisenDunkel', Black: 'dunkel', Swat_Black: 'dunkel', SciFi_MainDark: 'dunkel', Gold: 'messing', Earrings: 'messing',
  Blue: 'stoff', Green: 'stoff', Swat: 'stoff', Suit: 'stoff', Purple: 'stoff', LightBlue: 'stoff', LimeGreen: 'stoff', Pink: 'stoff', Red: 'akzent', Red_Dark: 'akzent', Tie: 'dunkel', Orange: 'stoff', Worker_Vest: 'stoff', SciFi_Main: 'stoff',
  LightGreen: 'stoff2', Beige: 'stoff2', White: 'stoff2', LightBrown: 'stoff2', Worker_Yellow: 'stoff2', SciFi_Light: 'stoff2', SciFi_Light_Accent: 'akzent',
  Brown: 'leder', Brown2: 'leder', Brown_02: 'leder', DarkBrown: 'leder',
};

const matCache = new Map();
// kachel: eigene Oberfläche statt der nach der Rolle (js/kacheln.js), etwa Fischgrat für Mäntel
export function material(bande, rolle, extra, kachel) {
  const k = bande + ':' + rolle + (extra ? ':' + extra : '') + (kachel ? '#' + kachel : '');
  if (matCache.has(k)) return matCache.get(k);
  const p = paletteVon(bande);
  const [r, m] = ART[rolle] || [0.9, 0];
  const mat = new T.MeshStandardMaterial({ color: p[rolle] || '#777', roughness: r, metalness: m, flatShading: true });
  mat.userData.rolle = rolle; if (kachel) mat.userData.kachel = kachel;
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
      // Schatten im Gesicht: nur beim alten Kopf, beim neuen bliebe er als Band über den Augen stehen
      Object.assign(teil(kugel(0.12, 8, 6), m('dunkel'), [0, 0.13, -0.02], [0, 0, 0], [0.9, 1.15, 0.9]), { userData: { nurAlt: true } }),
    );
  },
  gasmaske: Object.assign((m, f) => {
    // Ohne Körper (Bild im Laden): einfache Form
    if (!f) {
      const g = gruppe(teil(kugel(0.11, 10, 8), m('leder'), [0, 0.11, 0.06], [0, 0, 0], [1, 1.1, 0.7]), teil(zyl(0.045, 0.045, 0.08, 10), m('eisenDunkel'), [0, 0.03, 0.17], [1.2, 0, 0]));
      for (const s of [-1, 1]) g.add(teil(new T.TorusGeometry(0.03, 0.009, 5, 10), m('messing'), [s * 0.045, 0.15, 0.13], [0, s * 0.3, 0]));
      return g;
    }
    const k = f.pos('Head'), mitte = V(k.x, 0, k.z + 0.01);
    const strahl = (w, y, r0 = 0.45) => { const d = V(Math.sin(w), 0, Math.cos(w)), c = V(mitte.x, y, mitte.z); return f.treffer(c.clone().addScaledVector(d, r0), c); };
    // Gesichtsteil aus gummiertem Stoff: von Kinn bis Stirn, um die Wangen herum
    const sp = 11, zl = 8, zeilen = [];
    for (let r = 0; r <= zl; r++) {
      const y = k.y + 0.005 + 0.215 * r / zl, breit = 1.25 - Math.abs(r / zl - 0.55) * 0.5, zeile = [];
      for (let i = 0; i < sp; i++) {
        const w = -breit + 2 * breit * i / (sp - 1), h = strahl(w, y);
        const c = V(mitte.x, y, mitte.z), rad = h ? Math.hypot(h.p.x - c.x, h.p.z - c.z) + 0.014 : 0.1;
        zeile.push({ w, y, rad });
      }
      for (let t = 0; t < 2; t++) for (let i = 1; i < sp - 1; i++) zeile[i].rad = Math.max(zeile[i].rad, (zeile[i - 1].rad + zeile[i + 1].rad) / 2);
      zeilen.push(zeile.map(q => V(mitte.x + Math.sin(q.w) * q.rad, q.y, mitte.z + Math.cos(q.w) * q.rad)));
    }
    const g = new T.Group();
    g.add(new T.Mesh(netzAus(zeilen), m('leder', 'doppelt')));
    // Augengläser mit Messingrand
    const auf = (w, y, abst) => { const h = strahl(w, y); if (!h) return null; const c = V(mitte.x, y, mitte.z), rad = Math.hypot(h.p.x - c.x, h.p.z - c.z) + abst, d = V(Math.sin(w), 0, Math.cos(w)); return { p: c.addScaledVector(d, rad), n: d }; };
    for (const s of [-1, 1]) {
      const q = auf(s * 0.38, k.y + 0.15, 0.02); if (!q) continue;
      const rand = teil(new T.TorusGeometry(0.031, 0.009, 6, 14), m('messing')), glas = teil(new T.CircleGeometry(0.029, 14), m('glas'));
      for (const o of [rand, glas]) { o.quaternion.setFromUnitVectors(V(0, 0, 1), q.n); o.position.copy(q.p); g.add(o); }
      glas.position.addScaledVector(q.n, 0.002);
    }
    // Filterbüchse vor dem Mund, leicht nach unten geneigt, mit Rillen
    const mund = auf(0, k.y + 0.055, 0.02);
    if (mund) {
      const ach = mund.n.clone().add(V(0, -0.45, 0)).normalize(), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), ach);
      const teile = [[zyl(0.03, 0.036, 0.04, 10), 'leder', 0.02], [zyl(0.044, 0.044, 0.075, 12), 'eisenDunkel', 0.075], [zyl(0.047, 0.047, 0.01, 12), 'messing', 0.05], [zyl(0.047, 0.047, 0.01, 12), 'messing', 0.1], [zyl(0.02, 0.02, 0.01, 8), 'dunkel', 0.115]];
      for (const [geo, rolle, ab] of teile) { const o = teil(geo, m(rolle)); o.quaternion.copy(q); o.position.copy(mund.p).addScaledVector(ach, ab); g.add(o); }
    }
    // Riemen um den Hinterkopf
    const riemen = [];
    for (let i = 0; i <= 12; i++) { const w = 1.15 + (Math.PI * 2 - 2.3) * i / 12, h = strahl(w, k.y + 0.17, 0.5); if (h) riemen.push(h); }
    if (riemen.length > 4) g.add(new T.Mesh(bandGeo(riemen, 0.028, 0.008), m('dunkel', 'doppelt')));
    f.fest('Head', g);
  }, { mitKoerper: true }),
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
  turban(m) { // gewickelter Turban mit Schmuckstein
    const g = gruppe(teil(kugel(0.135, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m('stoff2'), [0, 0.25, -0.03], [0, 0, 0], [1.05, 0.85, 1.12]));
    for (let i = 0; i < 4; i++) g.add(teil(new T.TorusGeometry(0.15 - i * 0.012, 0.03, 5, 14), m('stoff2'), [0, 0.2 + i * 0.035, -0.03], [Math.PI / 2 + (i % 2 ? 0.12 : -0.12), 0, 0], [1, 1.12, 1]));
    g.add(teil(kugel(0.022, 6, 4), m('akzent'), [0, 0.26, 0.135]), teil(new T.TorusGeometry(0.026, 0.006, 4, 10), m('messing'), [0, 0.26, 0.13]));
    return g;
  },
  spitzhelm(m) { // Spitzhelm mit Kettenbehang und Nasal
    return gruppe(
      teil(kegel(0.158, 0.24, 10), m('eisen'), [0, 0.33, -0.03], [0, 0, 0], [1, 1, 1.12]),
      teil(zyl(0.16, 0.162, 0.06, 10), m('eisen'), [0, 0.2, -0.03], [0, 0, 0], [1, 1, 1.12]),
      teil(zyl(0.015, 0.006, 0.08, 5), m('messing'), [0, 0.48, -0.03]),
      teil(box(0.022, 0.1, 0.014), m('eisen'), [0, 0.15, 0.155]),
      teil(zyl(0.165, 0.2, 0.17, 12, true, Math.PI * 0.62, Math.PI * 0.76), m('eisenDunkel', 'doppelt'), [0, 0.1, -0.035], [0, 0, 0], [1, 1, 1.1]),
    );
  },
  heiligenschein(m) { // vergoldeter Ring hinter dem Kopf
    return gruppe(teil(new T.TorusGeometry(0.2, 0.014, 5, 24), m('messing'), [0, 0.24, -0.17]), teil(new T.TorusGeometry(0.16, 0.005, 4, 24), m('messing'), [0, 0.24, -0.17]));
  },
  fliegen(m) { // kreisender Fliegenschwarm
    const g = new T.Group();
    for (let i = 0; i < 26; i++) {
      const w = i * 2.39996, h = 0.05 + (i % 7) * 0.06, r = 0.2 + (i % 4) * 0.05;
      const f = teil(kugel(0.02, 4, 3), m('dunkel'), [Math.cos(w) * r, h, Math.sin(w) * r - 0.03], [0, w, 0], [1.5, 0.8, 1]);
      f.add(teil(box(0.05, 0.004, 0.02), m('glas'), [0, 0.012, 0]));
      g.add(f);
    }
    return g;
  },
  hoernchen(m) { // kurze, nach hinten gebogene Hörner aus der Stirn
    const g = new T.Group();
    for (const s of [-1, 1]) {
      g.add(teil(rohr([[s * 0.055, 0.19, 0.08], [s * 0.1, 0.25, 0.06], [s * 0.145, 0.29, 0.0], [s * 0.16, 0.27, -0.07]], 0.026, 8, 5), m('knochen')));
      g.add(teil(kegel(0.022, 0.07, 5), m('knochen'), [s * 0.16, 0.25, -0.1], [-2.2, 0, 0]));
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
  russ: Object.assign((m, f) => { // Rußflecken flach auf der Haut
    const g = new T.Group();
    const flecken = [[0.055, 0.07, 0.026, 0.55], [0.068, 0.085, 0.016, 0.7], [-0.05, 0.055, 0.02, 0.7], [0.025, 0.215, 0.02, 0.45], [0.0, 0.205, 0.014, 0.6]];
    if (!f) { for (const [x, y, r] of flecken) g.add(teil(new T.CircleGeometry(r, 9), m('russ'), [x, y, 0.105])); return g; }
    const k = f.pos('Head');
    for (const [x, y, r, sy] of flecken) {
      const h = f.treffer(V(k.x + x, k.y + y, k.z + 0.6), V(k.x + x, k.y + y, k.z), q => q === 'haut');
      if (!h) continue;
      const fl = new T.Mesh(new T.CircleGeometry(r, 9), RUSS_MAT);
      fl.scale.set(1.25, sy, 1); fl.quaternion.setFromUnitVectors(V(0, 0, 1), h.n); fl.position.copy(h.p).addScaledVector(h.n, 0.004);
      g.add(fl);
    }
    f.fest('Head', g);
  }, { mitKoerper: true }),
};

// ---------- Anpassen an die Körperform ----------
// Der Grundkörper in der Ruhepose als einfache Netze: in der Ruhepose liegt jeder Punkt dort, wo die Geometrie ihn hat.
// Für jedes Körperteil gibt es einmal einen Trefferbaum (je Geometrie und Lage), danach kosten Strahltests fast nichts.
const baeume = new WeakMap();
function baumFuer(o) {
  const g = o.geometry, lage = o.matrixWorld.elements.map(x => x.toFixed(6)).join(',');
  let jeLage = baeume.get(g);
  if (!jeLage) baeume.set(g, jeLage = new Map());
  if (!jeLage.has(lage)) {
    const p = g.attributes.position, ix = g.index, n = (ix ? ix.count : p.count) / 3, pos = new Float32Array(n * 9), v = new T.Vector3();
    for (let i = 0; i < n * 3; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z; }
    jeLage.set(lage, baumBauen(pos));
  }
  return jeLage.get(lage);
}
function huelleBauen(wurzel) {
  const huelle = [];
  wurzel.traverse(o => {
    if (!o.isSkinnedMesh || !o.visible) return;
    huelle.push({ baum: baumFuer(o), rolle: o.userData.rolle, m: o.matrixWorld.clone() });
  });
  // nur(rolle): der erste Treffer muss diese Rolle haben; durch(rolle): solche Treffer überspringen (z. B. Haare)
  return (von, nach, nur, durch) => {
    const d = nach.clone().sub(von), l = d.length(); if (!l) return null;
    d.divideScalar(l);
    let best = null, weit = l;
    for (const h of huelle) {
      if (durch && durch(h.rolle)) continue;
      const t = baumStrahl(h.baum, von.x, von.y, von.z, d.x, d.y, d.z, weit);
      if (t) { best = { h, ...t }; weit = t.t; }
    }
    if (!best || (nur && !nur(best.h.rolle))) return null;
    // Flächennormale nach außen (dem Strahl entgegen)
    const q = best.h.baum.pos, i = best.tri * 9;
    const a = new T.Vector3(q[i], q[i + 1], q[i + 2]), b = new T.Vector3(q[i + 3], q[i + 4], q[i + 5]), c = new T.Vector3(q[i + 6], q[i + 7], q[i + 8]);
    const n = c.sub(b).cross(a.sub(b)).normalize();
    if (n.dot(d) > 0) n.negate();
    return { p: von.clone().addScaledVector(d, best.t), n };
  };
}
// Ein Band, das über Punkte auf der Körperoberfläche läuft (beidseitig sichtbar)
function bandGeo(punkte, breite, abstand = 0.007) {
  const pos = [], idx = [];
  punkte.forEach((q, i) => {
    const a = punkte[Math.max(0, i - 1)].p, b = punkte[Math.min(punkte.length - 1, i + 1)].p;
    const t = b.clone().sub(a).normalize();
    const s = new T.Vector3().crossVectors(t, q.n).normalize().multiplyScalar(breite / 2);
    const mitte = q.p.clone().addScaledVector(q.n, abstand);
    pos.push(...mitte.clone().add(s).toArray(), ...mitte.clone().sub(s).toArray());
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Punkte einer Linie (in x/y) von vorn oder hinten auf den Körper werfen
const HAAR = r => r === 'haar';
function aufKoerper(f, a, b, n, z0, vorn = true, nur, durch) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    const h = f.treffer(V(x, y, z0 + (vorn ? 1 : -1)), V(x, y, z0), nur, durch);
    if (h) out.push(h);
  }
  return out;
}
// Ring um eine Körperachse (Arm, Hals): Punkte von außen auf die Oberfläche
function ringUm(f, a, b, t, n = 16, r0 = 0.3) {
  const c = a.clone().lerp(b, t), ax = b.clone().sub(a).normalize();
  const u = Math.abs(ax.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
  const e1 = new T.Vector3().crossVectors(ax, u).normalize(), e2 = new T.Vector3().crossVectors(ax, e1);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const w = i / n * Math.PI * 2, d = e1.clone().multiplyScalar(Math.cos(w)).addScaledVector(e2, Math.sin(w));
    const h = f.treffer(c.clone().addScaledVector(d, r0), c);
    if (h) pts.push(h);
  }
  return { pts, ax };
}
// Stoffbahn um eine senkrechte Achse: je Zeile und Winkel ein Strahl von außen auf den Körper.
// Nach unten fällt der Stoff glatt: was einmal weit draußen ist, geht nicht mehr nach innen. Gibt Zeilen von Punkten zurück.
function stoffUm(f, { mitte, winkel, yOben, yUnten, zeilen, abstand = 0.03, ausstellen = 0.012, rMin = 0.08, glatt = 2 }) {
  const out = [];
  let vorher = null;
  for (let r = 0; r <= zeilen; r++) {
    const y = yOben + (yUnten - yOben) * r / zeilen, zeile = [];
    winkel.forEach((w, i) => {
      const d = V(Math.sin(w), 0, Math.cos(w)), c = V(mitte.x, y, mitte.z);
      const h = f.treffer(c.clone().addScaledVector(d, 0.7), c, null, HAAR);
      let rad = h ? Math.hypot(h.p.x - c.x, h.p.z - c.z) + abstand : rMin;
      if (vorher) rad = Math.max(rad, vorher[i] + ausstellen * (r > 1 ? 1 : 0.3));
      zeile.push(rad);
    });
    // Falten glätten: Nachbarn angleichen, nur nach außen
    for (let k = 0; k < glatt; k++) for (let i = 1; i < zeile.length - 1; i++) zeile[i] = Math.max(zeile[i], (zeile[i - 1] + zeile[i + 1]) / 2);
    vorher = zeile;
    out.push(zeile.map((rad, i) => V(mitte.x + Math.sin(winkel[i]) * rad, y, mitte.z + Math.cos(winkel[i]) * rad)));
  }
  return out;
}
function netzAus(zeilen) {
  const pos = [], idx = [], sp = zeilen[0].length;
  zeilen.forEach((z, r) => { for (const p of z) pos.push(p.x, p.y, p.z); if (r) for (let c = 0; c < sp - 1; c++) { const a = (r - 1) * sp + c, b = a + 1, d = r * sp + c, e = d + 1; idx.push(a, d, b, b, d, e); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Naht: Linie mit Querstichen über Oberflächenpunkte
function nahtGruppe(m, pts, stiche, laengs = null) {
  const g = new T.Group(), d = m('dunkel');
  if (pts.length < 2) return g;
  g.add(new T.Mesh(bandGeo(pts, 0.009, 0.004), m('dunkel', 'doppelt')));
  for (let i = 0; i < stiche; i++) {
    const q = pts[Math.round((i + 0.5) / stiche * (pts.length - 1))];
    const j = pts.indexOf(q), a = pts[Math.max(0, j - 1)].p, b = pts[Math.min(pts.length - 1, j + 1)].p;
    const tang = laengs || b.clone().sub(a).normalize();
    const quer = laengs ? laengs : new T.Vector3().crossVectors(tang, q.n).normalize();
    const st = new T.Mesh(box(0.007, 0.032, 0.007), d);
    st.quaternion.setFromUnitVectors(V(0, 1, 0), quer);
    st.position.copy(q.p).addScaledVector(q.n, 0.005);
    g.add(st);
  }
  return g;
}

// ---------- Körperteile (Modellraum, relativ zum Knochen) ----------
// Mantelschöße: offene Kegelschale um den Oberschenkel, Spalt zur Innenseite.
function schoss(m, seite, laenge = 0.62, rolle = 'stoff') {
  const innen = seite > 0 ? -Math.PI / 2 : Math.PI / 2; // linkes Bein liegt bei +x
  const spalt = 0.55;
  const geo = zyl(0.125, 0.19, laenge, 10, true, innen + spalt, Math.PI * 2 - spalt * 2);
  return teil(geo, m(rolle, 'doppelt'), [0, -laenge / 2 + 0.05, -0.01]);
}

const KOERPER = {
  mantel(m, f, opt = {}) { // Mantelrock: liegt an der Hüfte an, fällt glatt, vorn offen; folgt Hüfte und Oberschenkeln
    const hu = f.pos('Hips'), ol = f.pos('UpperLegL'), or = f.pos('UpperLegR');
    const oben = Math.max(ol.y, or.y) + 0.1, laenge = (opt.laenge || 0.62) * 1.02, unten = oben - laenge;
    const offen = 0.42, n = 22, winkel = Array.from({ length: n + 1 }, (_, i) => offen + (Math.PI * 2 - offen * 2) * i / n);
    const zeilen = stoffUm(f, { mitte: hu, winkel, yOben: oben, yUnten: unten, zeilen: 8, abstand: 0.022, ausstellen: 0.011 });
    const L = f.knochen.UpperLegL, R = f.knochen.UpperLegR, H = f.knochen.Hips;
    f.weich(new T.Mesh(netzAus(zeilen), m(opt.rolle || 'stoff', 'doppelt')), (x, y, z) => {
      const t = Math.min(1, Math.max(0, (oben - y) / laenge)), bein = Math.min(0.9, Math.max(0, (t - 0.08) / 0.5));
      const seite = Math.min(1, Math.max(0, 0.5 + (x - hu.x) / 0.14));
      // hinten hängt der Stoff mehr an der Hüfte, vorn mehr an den Beinen
      const hinten = z < hu.z ? 0.55 : 1;
      return [[H, 1 - bein * hinten], [L, bein * hinten * seite], [R, bein * hinten * (1 - seite)]];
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
  umhang(m, f, opt = {}) { // Umhang: liegt auf Schultern und Rücken, fällt ab der Hüfte frei
    const br = f.pos('Chest'), hu = f.pos('Hips'), ne = f.pos('Neck');
    const oben = ne.y - 0.02, unten = Math.max(0.42, hu.y - 0.45);
    const n = 16, winkel = Array.from({ length: n + 1 }, (_, i) => Math.PI / 2 + 0.15 + (Math.PI - 0.3) * i / n);
    const zeilen = stoffUm(f, { mitte: V(br.x, 0, br.z), winkel, yOben: oben, yUnten: unten, zeilen: 9, abstand: 0.025, ausstellen: 0.008 });
    const C = f.knochen.Chest, H = f.knochen.Hips, laenge = oben - unten;
    f.weich(new T.Mesh(netzAus(zeilen), m(opt.rolle || 'akzent', 'doppelt')), (x, y) => { const t = Math.min(1, Math.max(0, (oben - y) / laenge)); return [[C, 1 - t * 0.75], [H, t * 0.75]]; });
    // Spange vorn am Hals
    const h = f.treffer(V(ne.x, oben - 0.03, ne.z + 0.6), V(ne.x, oben - 0.03, ne.z));
    if (h) { const sp = teil(zyl(0.022, 0.022, 0.012, 8), m('messing')); sp.quaternion.setFromUnitVectors(V(0, 1, 0), h.n); sp.position.copy(h.p).addScaledVector(h.n, 0.012); f.fest('Chest', sp); }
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
    // Über der linken Schulter und leicht nach außen geneigt: mittig hinter dem Kopf sah die Stange von vorn aus,
    // als wüchse sie aus dem Kopf
    ), V(0.17, 0, -0.22), [0, 0, -0.06]);
  },
  kragen(m, f) {
    f.an('Chest', teil(zyl(0.13, 0.19, 0.1, 9, true), m('eisen', 'doppelt'), [0, 0, 0]), V(0, 0.15, 0.01));
  },
  kreuzgurt(m, f) { // zwei Riemen von der Schulter zur Hüfte, vorn und hinten eng am Körper, über die Schulter verbunden
    const ne = f.pos('Neck'), ch = f.pos('Chest'), hu = f.pos('Hips');
    const C = f.knochen.Chest, H = f.knochen.Hips, oben = ch.y + 0.18;
    const gewicht = (x, y) => { const t = Math.min(1, Math.max(0, (oben - y) / (oben - hu.y))); return [[C, 1 - t * 0.8], [H, t * 0.8]]; };
    const kreuze = [];
    for (const seite of [1, -1]) {
      const arm = f.pos(seite > 0 ? 'UpperArmL' : 'UpperArmR');
      const xo = ne.x + (arm.x - ne.x) * 0.55, yo = arm.y + 0.03, xu = hu.x - seite * 0.14, yu = hu.y + 0.03;
      const vorn = aufKoerper(f, [xu, yu], [xo, yo], 12, ch.z, true, null, HAAR), hinten = aufKoerper(f, [xo, yo], [xu, yu], 12, ch.z, false, null, HAAR);
      if (vorn.length < 4 || hinten.length < 4) continue;
      // Riemen spannen: Mulden (offenes Revers, Hemd dahinter) werden überbrückt statt durchtaucht
      for (const [pfadS, dir] of [[vorn, 1], [hinten, -1]]) for (let k = 0; k < 8; k++) for (let i = 1; i < pfadS.length - 1; i++) {
        const mz = (pfadS[i - 1].p.z + pfadS[i + 1].p.z) / 2;
        if (dir * (mz - pfadS[i].p.z) > 0) pfadS[i].p.z = mz;
      }
      // über die Schulter: von oben auf den Körper
      const za = vorn[vorn.length - 1].p.z, zb = hinten[0].p.z, schulter = [];
      // nur Kleidung auf der Schulter zählt: Haut und Haare (Kopf, Hals, Perücke) werden übersprungen, und nichts über Schulterhöhe
      for (let i = 1; i < 5; i++) { const z = za + (zb - za) * i / 5, h = f.treffer(V(xo, yo + 0.2, z), V(xo, yo - 0.25, z), null, r => r === 'haar' || r === 'haut'); if (h && h.p.y < yo + 0.1) schulter.push(h); }
      const pfad = [...vorn, ...schulter, ...hinten];
      const band = new T.Mesh(bandGeo(pfad, 0.05, seite > 0 ? 0.011 : 0.016), m('stoff2', 'doppelt'));
      f.weich(band, gewicht);
      kreuze.push([xo, yo, xu, yu]);
    }
    // Messingplatte, wo sich die Riemen vorn kreuzen
    if (kreuze.length === 2) {
      const [[a1, b1, c1, d1], [a2, b2, c2, d2]] = kreuze;
      const den = (a1 - c1) * (b2 - d2) - (b1 - d1) * (a2 - c2);
      if (Math.abs(den) > 1e-6) {
        const t = ((a1 - a2) * (b2 - d2) - (b1 - b2) * (a2 - c2)) / den, x = a1 + (c1 - a1) * t, y = b1 + (d1 - b1) * t;
        const h = f.treffer(V(x, y, ch.z + 1), V(x, y, ch.z));
        if (h) {
          const p = teil(box(0.065, 0.065, 0.016), m('messing'));
          p.quaternion.setFromUnitVectors(V(0, 0, 1), h.n); p.position.copy(h.p).addScaledVector(h.n, 0.018);
          f.fest('Chest', p);
        }
      }
    }
  },
  schuerze(m, f) { // Kittel: Latz liegt eng auf der Brust, Schurz fällt von der Hüfte glatt bis übers Knie
    const br = f.pos('Chest'), hu = f.pos('Hips'), z0 = br.z;
    const C = f.knochen.Chest, H = f.knochen.Hips, L = f.knochen.UpperLegL, R = f.knochen.UpperLegR;
    const spalten = 7, xs = Array.from({ length: spalten }, (_, i) => -1 + 2 * i / (spalten - 1));
    const netz = (zeilen, bauen) => {
      const pos = [], idx = [];
      zeilen.forEach((z, r) => { for (const p of z) pos.push(p.x, p.y, p.z); if (r) for (let c = 0; c < spalten - 1; c++) { const a = (r - 1) * spalten + c, b = a + 1, d = r * spalten + c, e = d + 1; idx.push(a, d, b, b, d, e); } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    // Latz: jede Ecke einzeln auf die Brust geworfen
    const lo = hu.y + 0.1, ob = br.y + 0.17, latzZeilen = [];
    for (let r = 0; r <= 5; r++) {
      const y = lo + (ob - lo) * r / 5, breite = 0.15 - r * 0.012, zeile = [];
      for (const u of xs) {
        const x = br.x + u * breite, h = f.treffer(V(x, y, z0 + 1), V(x, y, z0 - 0.05));
        const z = h ? h.p.z + 0.014 : (zeile.length ? zeile[zeile.length - 1].z : z0 + 0.16);
        zeile.push(V(x, y, z));
      }
      latzZeilen.push(zeile);
    }
    f.weich(new T.Mesh(netz(latzZeilen), m('leder', 'doppelt')), (x, y) => { const t = Math.min(1, Math.max(0, (ob - y) / (ob - lo))); return [[C, 1 - t * 0.7], [H, t * 0.7]]; });
    // Schurz: oben am Bauch anliegend, darunter glatt vor den Beinen; was einmal vorsteht, geht nicht mehr zurück
    const oben = lo, laenge = 0.62, zeilen = 8, schurz = [];
    let vorher = -Infinity;
    for (let r = 0; r <= zeilen; r++) {
      const y = oben - laenge * r / zeilen, breite = 0.17 + r * 0.006, strahl = tief => xs.map(u => { const x = hu.x + u * breite; return f.treffer(V(x, y, z0 + 1), V(x, y, z0 - tief)); });
      let treffer = strahl(0.1);
      // Liegt der Bauch weiter hinten als die Brust (neue Körper), reicht der kurze Strahl nicht: dann tiefer suchen
      if (vorher === -Infinity && treffer.every(h => !h)) treffer = strahl(0.4);
      const vorn = Math.max(...treffer.map(h => h ? h.p.z : -Infinity));
      let zeileZ = Math.max(vorn + 0.02, vorher === -Infinity ? -Infinity : vorher - 0.004);
      if (zeileZ === -Infinity) zeileZ = Math.max(...latzZeilen[0].map(p => p.z));
      if (zeileZ > -Infinity) vorher = zeileZ;
      const nah = Math.max(0, 1 - r / 2); // die obersten Zeilen schmiegen sich an
      schurz.push(xs.map((u, c) => {
        const x = hu.x + u * breite, h = treffer[c];
        const flach = vorher - u * u * 0.035 + r * 0.004;
        const z = h && nah > 0 ? Math.max(h.p.z + 0.014, flach * (1 - nah) + (h.p.z + 0.014) * nah) : flach;
        return V(x, y, z);
      }));
    }
    f.weich(new T.Mesh(netz(schurz), m('leder', 'doppelt')), (x, y) => {
      const t = Math.min(1, Math.max(0, (oben - y) / laenge)), bein = Math.min(0.8, t * 0.9), seite = Math.min(1, Math.max(0, 0.5 + (x - hu.x) / 0.2));
      return [[H, 1 - bein], [L, bein * seite], [R, bein * (1 - seite)]];
    });
  },
  naehte(m, f) { // Nahtringe um Oberarme und Hals (Flickwerk), eng um den Körper
    for (const s of ['L', 'R']) {
      const { pts, ax } = ringUm(f, f.pos('UpperArm' + s), f.pos('LowerArm' + s), 0.4, 16, 0.25);
      if (pts.length < 8) continue;
      const g = nahtGruppe(m, [...pts, pts[0]], 9, ax);
      f.fest('UpperArm' + s, g);
    }
    const { pts, ax } = ringUm(f, f.pos('Neck'), f.pos('Head'), 0.2, 18, 0.28);
    if (pts.length >= 8) f.fest('Neck', nahtGruppe(m, [...pts, pts[0]], 10, ax));
  },
  naehteGesicht(m, f) { // Narben im Gesicht, nur auf Haut (nicht auf Haaren oder Kapuze)
    const k = f.pos('Head'), haut = r => r === 'haut';
    for (const [a, b, stiche] of [[[-0.03, 0.2], [-0.08, 0.07], 5], [[-0.05, 0.235], [0.075, 0.25], 4]]) {
      const pts = aufKoerper(f, [k.x + a[0], k.y + a[1]], [k.x + b[0], k.y + b[1]], 10, k.z, true, haut);
      if (pts.length >= 4) f.fest('Head', nahtGruppe(m, pts, stiche));
    }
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
    // Neuer Körper: Halterahmen aus Blender (Lauf entlang +Z, Oberseite +Y)
    const r = f.rahmen('Ruecken'); if (r) { r.add(w); return; }
    const h = new T.Group(); h.add(w); w.rotation.set(0, Math.PI / 2, 0.9); w.position.set(0, 0, 0);
    f.an('Chest', h, V(-0.02, -0.05, -0.2));
  },
  verband(m, f) {
    f.an('LowerArmL', gruppe(teil(zyl(0.055, 0.05, 0.08, 7), m('stoff2'), [0, 0, 0], [0, 0, Math.PI / 2]), teil(zyl(0.052, 0.05, 0.05, 7), m('stoff2'), [0.08, 0, 0], [0.3, 0, Math.PI / 2])), V(0.06, 0, 0));
    f.an('UpperArmR', teil(zyl(0.065, 0.062, 0.07, 7), m('stoff2'), [0, 0, 0], [0, 0, Math.PI / 2]), V(-0.12, 0, 0));
  },
  brustkreuz(m, f) { // Kreuz an einer Kette auf der oberen Brust
    const c = f.pos('Chest'), y = c.y + 0.1, h = f.treffer(V(c.x, y, c.z + 0.5), V(c.x, y, c.z));
    if (!h) return;
    const g = gruppe(teil(box(0.024, 0.1, 0.012), m('messing'), [0, -0.01, 0]), teil(box(0.068, 0.022, 0.012), m('messing'), [0, 0.016, 0]));
    g.quaternion.setFromUnitVectors(V(0, 0, 1), V(h.n.x, 0, h.n.z).normalize());
    g.position.copy(h.p).addScaledVector(h.n, 0.045);
    f.fest('Chest', g);
  },
  schaerpe(m, f) { // breite Schärpe um die Hüfte mit herabhängendem Ende
    const { pts } = ringUm(f, f.pos('Hips'), f.pos('Abdomen'), 0.7, 22, 0.4);
    if (pts.length < 10) return;
    const mesh = new T.Mesh(bandGeo([...pts, pts[0]], 0.1, 0.034), m('akzent', 'doppelt'));
    const g = new T.Group(); g.add(mesh);
    const seite = pts.reduce((a, q) => (q.p.x > a.p.x ? q : a), pts[0]);
    for (const [dx, dl] of [[0, 0.26], [0.035, 0.2]]) g.add(teil(box(0.07, dl, 0.012), m('akzent', 'doppelt'), [seite.p.x - 0.02 + dx, seite.p.y - dl / 2 - 0.02, seite.p.z + 0.03], [0, 0.9, 0.06]));
    f.fest('Hips', g);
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
  kreuzstab(m) { // Pilgerstab mit Kreuz
    return gruppe(
      teil(zyl(0.02, 0.024, 1.7, 6), m('holz'), [0, 0, 0.3], [Math.PI / 2, 0, 0]),
      teil(box(0.026, 0.026, 0.22), m('messing'), [0, 0, 1.24]),
      teil(box(0.15, 0.026, 0.026), m('messing'), [0, 0, 1.27]),
      teil(new T.TorusGeometry(0.03, 0.007, 4, 10), m('messing'), [0, 0, 1.12]),
    );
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
      teil(box(0.16, 0.05, 0.22), m('knochen'), [0.014, 0, 0]),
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
  constructor() { this.gltf = {}; this.loader = new T.GLTFLoader(); this.neu = {}; this.waffen = {}; this.kleidung = {}; }
  async laden(namen, pfad, mitNeuen = koerperNeu()) {
    await Promise.all(namen.map(n => new Promise((ok, f) => this.loader.load(pfad + n + '.glb', g => { this.gltf[n] = g; ok(); }, undefined, f))));
    if (mitNeuen) await this.neueLaden(new URL('../koerper/', new URL(pfad, location.href)).href);
  }
  // Neue Grundkörper laden; fehlt eine Datei, bleibt es für dieses Geschlecht bei den alten Figuren
  async neueLaden(pfad) {
    await Promise.all(Object.entries(KOERPER_DATEIEN).map(([art, datei]) => new Promise(ok => this.loader.load(pfad + datei, g => {
      const alt = this.gltf[BEZUG[art]] ? kopfHoehe(this.gltf[BEZUG[art]].scene) : null, neu = kopfHoehe(g.scene);
      this.neu[art] = { gltf: g, skala: alt && neu ? alt / neu : 1 };
      ok();
    }, undefined, e => { console.warn('Neuer Körper fehlt:', datei, e?.message || e); ok(); }))));
    // In Blender tragen die Clips der Frau die Endung _F (Faustschlag_F): im Spiel gelten die Namen ohne Endung
    if (this.neu.frau) for (const c of this.neu.frau.gltf.animations) if (c.name.endsWith('_F')) c.name = c.name.slice(0, -2);
    // Ohne eigene Clips (Frau noch nicht gebacken) nimmt die Frau die des Mannes: gleiche Knochennamen
    if (this.neu.frau && !this.neu.frau.gltf.animations.length && this.neu.mann) this.neu.frau.clipsVon = 'mann';
    // Waffen aus Blender für die neuen Körper (texturiert, im Maß der Blender-Figur). Fehlt eine, bleibt die gebaute.
    if (Object.keys(this.neu).length) await Promise.all(WAFFEN_GLB.map(n => new Promise(ok => this.loader.load(new URL('../waffen/' + n + '.glb', pfad).href, g => { this.waffen[n] = g.scene; ok(); }, undefined, () => ok()))));
    // Kleidung aus Blender je Geschlecht. Fehlt ein Teil, trägt die Figur es eben nicht.
    await Promise.all(Object.keys(this.neu).flatMap(art => [...KLEIDUNG[art], ...UEBER].map(teil => new Promise(ok => this.loader.load(new URL('../kleidung/' + kleidungDatei(art, teil), pfad).href, g => {
      let netz = null; g.scene.traverse(o => { if (!netz && o.userData.verdeckt) netz = o; });
      if (!netz) g.scene.traverse(o => { if (!netz && o.isSkinnedMesh) netz = o; });
      if (netz) (this.kleidung[art] ||= {})[teil] = { netz, verdeckt: netz.userData.verdeckt || [] };
      ok();
    }, undefined, () => ok())))));
  }
  // Neuer Körper für ein Rezept oder null (dann der alte)
  neuFuer(rz) {
    if (rz.koerperArt === 'alt') return null;
    return this.neu[rz.basis.startsWith('F_') ? 'frau' : 'mann'] || null;
  }
  clips(n) { return this.gltf[n].animations; }
}

// Besondere Oberflächen für einzelne Teile: gilt nur für Stoff (beim Fell für das Haar)
const KACHEL_TEILE = { mantel: 'fischgrat', kapuze: 'sackleinen', kapuze_stoff: 'sackleinen', baerenfell: 'fell' };
const kachelPasst = (kachel, rolle) => kachel === 'fell' ? rolle === 'haar' || rolle === 'haarGrau' : STOFFE.has(rolle);

const SLOT = /_(Body|Legs|Pants|Feet|Head)$/;
function slotVon(name) { const t = SLOT.exec(name); if (!t) return null; return t[1] === 'Pants' ? 'Legs' : t[1]; }

// rezept: { basis:'King', teile:{Body:'Swat',Legs:'King',...}, ohne:['Hair',...], kopf:['stahlteller','gasmaske'], koerper:[['mantel',{}],...], rechts:'gewehr', links:'rund', bande:'eisen', farben:{Swat:'stoff'} }
export function figurBauen(bs, rz) {
  const bande = rz.bande || 'kirche';
  // rz.kacheln: Oberfläche je Rolle für die ganze Figur (Bußgänger in Sackleinen)
  const m = (rolle, extra) => material(bande, rolle, extra, rz.kacheln?.[rolle]);
  const mitKachel = name => {
    const kachel = KACHEL_TEILE[name];
    return kachel ? (rolle, extra) => material(bande, rolle, extra, rz.kacheln?.[rolle] || (kachelPasst(kachel, rolle) ? kachel : undefined)) : m;
  };
  const basisG = bs.gltf[rz.basis];
  const nk = bs.neuFuer(rz), nkArt = rz.basis.startsWith('F_') ? 'frau' : 'mann';
  let wurzel, ueber = null;
  if (nk) {
    // Neuer Körper: in eine Hülle gesetzt und auf die bisherige Figurengröße gebracht
    wurzel = new T.Group(); wurzel.name = 'neuerKoerper';
    const innen = T.skelettKlonen(nk.gltf.scene);
    // Mitexportierte Waffen in den Halterahmen fallen weg, die Rüstkammer hängt ihre eigenen an
    for (const n of RAHMEN) { const r = innen.getObjectByName(n); if (r) for (const c of [...r.children]) c.removeFromParent(); }
    // Der Wurzelknoten der Frau steht in Blender seitlich versetzt (neben dem Mann): die Figur gehört auf ihren Platz
    for (const c of innen.children) if (!c.isBone && !c.isMesh) { c.position.x = 0; c.position.z = 0; }
    wurzel.add(innen);
    // Kleidung aus Blender vor dem Skalieren anziehen, damit sie mitwächst
    // Mantel, Umhang und Kapuze aus Blender statt der gebauten Teile, wo es sie gibt
    ueber = ueberFuer(rz, bs.kleidung[nkArt]);
    kleidungAnziehen(innen, bs.kleidung[nkArt], [...(rz.kleidung || kleidungFuer(rz, nkArt)), ...ueber.teile]);
    skalieren(innen, nk.skala);
  } else wurzel = T.skelettKlonen(basisG.scene);
  const knochen = {};
  wurzel.traverse(o => { if (o.isBone) knochen[o.name] = o; });
  const armatur = wurzel.getObjectByName('CharacterArmature') || wurzel;
  // vorhandene Teile einsammeln
  const teile = {};
  for (const k of nk ? [] : [...armatur.children]) {
    const s = slotVon(k.name);
    if (s) teile[s] = k;
    else if (!k.isBone) k.removeFromParent(); // Pistole, Rucksack
  }
  const lose = [];
  wurzel.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) lose.push(o); }); // Schwert an der Hand
  if (!nk) for (const o of lose) o.removeFromParent();
  for (const [slot, quelle] of Object.entries(nk ? {} : rz.teile || {})) {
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
    if (!nk && ohne.has(n)) { o.visible = false; return; }
    let rolle = (rz.farben && rz.farben[n]) || (nk ? rolleNeu(n, ART_ROLLEN) : ROLLEN[n]) || 'stoff';
    if (rolle === 'haar' && rz.haar === 'grau') rolle = 'haarGrau';
    if (o.userData.rollenTausch?.[rolle]) rolle = o.userData.rollenTausch[rolle];
    o.material = m(rolle); o.userData.rolle = rolle;
    // Hosen der Männer aus Cord (Röcke der Frauen bleiben Wolle)
    if (!nk && !rz.basis.startsWith('F_') && STOFFE.has(rolle) && !rz.kacheln?.[rolle]) {
      let slot = null; for (let p = o; p && !slot; p = p.parent) slot = slotVon(p.name);
      if (slot === 'Legs') o.userData.kachel = 'cord';
    }
    const kk = o.userData.kleidKachel || (o.userData.kleidung && KLEIDUNG_KACHEL[nkArt][o.userData.kleidung]);
    if (kk && STOFFE.has(rolle) && !rz.kacheln?.[rolle]) o.userData.kachel = kk;
    o.castShadow = true; o.receiveShadow = true;
    o.frustumCulled = false;
    if (o.isSkinnedMesh && !skelett) skelett = o.skeleton;
  });
  // Ruhepose für das Anbringen
  if (nk) posieren(skelett); else skelett.pose();
  wurzel.updateMatrixWorld(true);
  const lichter = [];
  const treffer = huelleBauen(wurzel);
  const f = {
    knochen,
    // Strahl von "von" nach "nach" gegen den Grundkörper: { p, n } (Punkt und Normale nach außen) oder null
    treffer,
    // Ein Objekt mit Koordinaten im Modellraum fest an einen Knochen hängen, ohne es zu verschieben
    fest(knochenName, obj) { wurzel.add(obj); obj.updateMatrixWorld(true); knochen[knochenName].attach(obj); return obj; },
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
    // Halterahmen aus Blender (nur neue Körper), umgerechnet auf die Spielkonvention: Klinge/Lauf +Z, Oberseite +Y.
    // Blender exportiert mit +Y oben, dabei wird lokal +Z zu +Y und +Y zu -Z; eine Drehung um -90° um X hebt das auf.
    rahmen(name) {
      if (!nk) return null;
      const r = wurzel.getObjectByName(name); if (!r) return null;
      let g = r.getObjectByName(name + '_spiel');
      if (!g) {
        // Waffen sind in Spielmaßen gebaut: die Skalierung des Körpers darf sie nicht mitverkleinern
        g = new T.Group(); g.name = name + '_spiel'; g.rotation.x = -Math.PI / 2; r.add(g);
        const ws = r.getWorldScale(new T.Vector3()); g.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z); g.updateMatrixWorld(true);
      }
      return g;
    },
  };
  // Kopfteile sind für den alten, größeren Kopf gebaut: ihr Hutband liegt bei KOPF_BAND über dem Kopfknochen.
  // Beim neuen Körper sitzt dieser Punkt auf dem Knoten Hutsitz, verkleinert auf die gemessene Kopfbreite.
  const hutsitz = nk && wurzel.getObjectByName('Hutsitz');
  for (const k of rz.kopf || []) {
    if (ueber?.ersetzt.kopf.has(k)) continue;
    const mk = mitKachel(Array.isArray(k) ? k[0] : k);
    if (!Array.isArray(k) && KOPF[k]?.mitKoerper) { KOPF[k](mk, f); continue; }
    const t = Array.isArray(k) ? KOPF[k[0]](mk, ...k.slice(1)) : KOPF[k](mk);
    if (hutsitz && k === 'augenschatten') augenschattenNeu(m, wurzel, knochen.Head, treffer);
    else if (hutsitz) aufHutsitz(t, Array.isArray(k) ? k.join(':') : k, nk, hutsitz, wurzel, knochen.Head, treffer);
    else f.an('Head', t, V(0, 0, 0));
  }
  for (const k of rz.koerper || []) {
    if (ueber?.ersetzt.koerper.has(k)) continue;
    const [n, opt] = Array.isArray(k) ? k : [k, {}];
    KOERPER[n](mitKachel(n), f, opt);
  }
  let griffR = f.rahmen('Griff_R');
  if (!griffR) {
    griffR = new T.Group();
    griffR.position.set(0, 0.091, -0.025); griffR.quaternion.set(0.497, -0.503, -0.503, 0.496);
    knochen.Middle1R.add(griffR);
    griffR.updateMatrixWorld(true);
  }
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
  const pistolenGriff = (s, name) => {
    if (s === 'R' && name === 'pistole' && f.rahmen('Griff_Pistole')) return f.rahmen('Griff_Pistole');
    if (s === 'R' && f.rahmen('Griff_Gewehr')) return f.rahmen('Griff_Gewehr');
    const g = new T.Group();
    const w = new T.Vector3(); knochen['Middle1' + s].getWorldPosition(w);
    const sx = s === 'R' ? 1 : -1;
    g.position.set(w.x - sx * 0.035, w.y - 0.02, w.z + 0.05);
    g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0, -sx, 0), V(0, 0, 1), V(-sx, 0, 0)));
    wurzel.add(g); g.updateMatrixWorld(true);
    knochen['Middle1' + s].attach(g);
    return g;
  };
  // Waffe aus Blender: eigenes Material mit Texturen bleibt, nur die Quasten (akzent) tragen die Bandenfarbe.
  // Sie ist im Maß der Blender-Figur gebaut, der Halterahmen hebt die Körperskalierung aber auf: also wieder hinein.
  const glbWaffe = vorlage => {
    const w = vorlage.clone(true), r = wurzel.getObjectByName('Griff_R');
    w.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      const n = o.material?.name;
      if (n === 'akzent') o.material = m('akzent');
      // Flammen und Glut leuchten wie bei den gebauten Waffen, Glas scheint durch
      else if (n === 'glut' || n === 'glutHell') { o.material = glut(n === 'glut' ? '#ff7a2a' : '#ffd08a'); o.castShadow = false; }
      else if (n === 'glas') { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.45; o.material.depthWrite = false; o.castShadow = false; }
    });
    if (r) w.scale.multiplyScalar(r.getWorldScale(new T.Vector3()).x);
    w.userData.blender = true;
    return w;
  };
  let faustL = false;   // hält die linke Hand etwas (Schild, Laterne, Trommelstock)? Dann schließt sie sich zur Faust
  const halte = (name, s) => {
    let w, griff;
    if (SCHILD[name] && !['buch', 'laterne', 'klemmbrett'].includes(name)) {
      // Schild am Unterarm, Vorderseite zeigt in der T-Pose nach oben
      const a = new T.Vector3(), b = new T.Vector3();
      knochen['LowerArm' + s].getWorldPosition(a); knochen['Wrist' + s].getWorldPosition(b);
      w = (nk && bs.waffen[name] && glbWaffe(bs.waffen[name])) || SCHILD[name](m);
      if (w.userData.blender) w.userData.ungebacken = true;   // eigene Texturen und Bandenfarbe bleiben
      const g = new T.Group(); g.position.copy(a.lerp(b, 0.5)).add(V(0, 0.07, 0)); g.rotation.set(0, Math.PI / 2, 0);
      g.add(w); wurzel.add(g); g.updateMatrixWorld(true); knochen['LowerArm' + s].attach(g);
      if (s === 'L') faustL = true;
    } else {
      w = (nk && bs.waffen[name] && glbWaffe(bs.waffen[name])) || (WAFFE[name] || SCHILD[name])(m);
      // Bretter und Bücher an der oberen Kante greifen, der Rest hängt nach unten
      // Bretter und Bücher in der linken Hand: unter den Arm geklemmt, flach an der Seite
      if (['klemmbrett', 'buch'].includes(name) && s === 'L') {
        const ch = f.pos('Chest'), y = ch.y - 0.13, h = f.treffer(V(ch.x + 1, y, ch.z + 0.03), V(ch.x, y, ch.z + 0.03), null, HAAR);
        if (h) {
          const g = new T.Group(); g.add(w);
          g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0, -0.34, 0.94), V(1, 0, 0), V(0, 0.94, 0.34)));
          g.position.copy(h.p).add(V(0.022, -0.02, 0.02));
          f.fest('Chest', g);
          return;
        }
      }
      if (['klemmbrett', 'buch'].includes(name)) w.position.z += KANTE_Z;
      w.name = 'gehalten_' + name;
      w.userData.ungebacken = true;
      // Stielwerkzeug in der Rechten: in Ruhe hängt es nach unten, beim Zuschlagen wird es geführt wie eine Klinge
      // Beim neuen Körper bleibt es in der Faust: dessen Clips führen die Hand so, dass der Griff durch die Finger läuft
      if (s === 'R' && STIEL.has(name) && !nk) { w.userData.kampf = w.quaternion.toArray(); w.userData.ruhe = [...RUHE_R]; w.quaternion.fromArray(RUHE_R); }
      // Schusswaffen ohne eigene Mündung bekommen eine am vorderen Ende
      if (GRIFF[name]) w.userData.schusswaffe = true;
      if (GRIFF[name] && !w.getObjectByName('muendung')) {
        const box = new T.Box3().setFromObject(w), mu = new T.Object3D(); mu.name = 'muendung';
        mu.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2 + 0.01, box.max.z); w.add(mu);
      }
      if (GRIFF[name] === 'pistole') griff = pistolenGriff(s, name);
      else if (s === 'R') griff = (GRIFFART[name] && f.rahmen('Griff_R_' + GRIFFART[name])) || griffR;
      else { griff = f.rahmen('Griff_L') || spiegel(griffR, 'Middle1L'); faustL = true; }
      griff.add(w);
    }
  };
  if (rz.rechts) halte(rz.rechts, 'R');
  if (rz.links) halte(rz.links, 'L');
  if (rz.backen !== false) figurBacken(wurzel, skelett, rz.schmutz);
  const mixer = new T.AnimationMixer(wurzel);
  let clips;
  if (nk) {
    const eigene = nk.clipsVon ? bs.neu[nk.clipsVon].gltf.animations : nk.gltf.animations;
    const klinge = !!(rz.rechts && WAFFE[rz.rechts] && !GRIFF[rz.rechts]);
    const pistole = rz.rechts === 'pistole' && !!wurzel.getObjectByName('Griff_Pistole');
    clips = clipsFuer(eigene, klinge, klinge ? GRIFFART[rz.rechts] || null : pistole ? 'Pistole' : null, klinge && STIEL.has(rz.rechts));
  } else clips = basisG.animations.length ? basisG.animations : bs.gltf[rz.basis.startsWith('F_') ? 'F_Witch' : 'King'].animations;
  // Linke Faust aus dem 1-Bild-Clip Hand_L_Griff: nur die 19 linken Fingerknochen, nach mixer.update() gesetzt (Figur.update)
  let handL = null;
  if (nk && faustL) {
    const c = (nk.clipsVon ? bs.neu[nk.clipsVon].gltf.animations : nk.gltf.animations).find(c => c.name === 'Hand_L_Griff');
    if (c) handL = c.tracks.filter(t => FINGER_L.test(t.name)).map(t => [t.name.slice(0, t.name.lastIndexOf('.')), new T.Quaternion().fromArray(t.values, 0)]);
  }
  return { wurzel, mixer, knochen, lichter, clips, bande, neu: !!nk, handL };
}
export function spiele(fig, name, zeit = 0, tempo = 1) {
  const c = fig.clips.find(c => c.name === name);
  if (!c) { console.log('fehlt', name); return null; }
  const a = fig.mixer.clipAction(c); a.reset(); a.timeScale = tempo; a.play();
  fig.mixer.update(zeit);
  for (const [n, q] of fig.handL || []) fig.wurzel.getObjectByName(n)?.quaternion.copy(q);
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
const KOPF_BILD = { dreispitz: ['dreispitz'], grenadiermuetze: ['grenadiermuetze'], baerenfell: ['baerenfell'], pferdeschaedel: ['pferdeschaedel'], stahlhelm: ['stahlteller'], gasmaske: ['gasmaske'], schnabelmaske: ['pestmaske', 'krempenhut'], haube: ['haube'], zylinder: ['zylinder'], melone: ['melone'], topfhelm: ['topfhelm'], turban: ['turban'], spitzhelm: ['spitzhelm'], hoerner: ['hoerner'] };
const HUT = new Set(['dreispitz', 'grenadiermuetze', 'baerenfell', 'pferdeschaedel', 'stahlteller', 'kammhelm', 'topfhelm', 'kessel', 'schaufelhelm', 'kapuze', 'kapuze_leder', 'kapuze_stoff', 'krempenhut', 'haube', 'zylinder', 'melone', 'schweisshelm', 'grubenlampe', 'schirmmuetze', 'dornenkrone', 'turban', 'spitzhelm']);
const MASKE = new Set(['gasmaske', 'pestmaske', 'knochenmaske', 'schleier']);
// Erkennungszeichen jeder Oberrubrik, immer sichtbar
const ZEICHEN = { kirche: { kopf: [], koerper: ['brustkreuz'] }, kalifat: { kopf: [], koerper: ['schaerpe'] }, freistaat: { kopf: [], koerper: ['nummer'] }, haeretiker: { kopf: ['augenschatten'], koerper: [] } };
const KOERPER_BILD = { leder: [], kettenhemd: [['mantel', { laenge: 0.42, rolle: 'eisenDunkel' }]], kuerass: ['brustpanzer'], kesselblech: ['kesselblech'], grabenpanzer: ['brustpanzer', ['schulterplatten', {}]] };
const KANTE_Z = 0.11;
// Werkzeuge mit Stiel und ihre Ruhehaltung in der rechten Hand (aus der Grundhaltung gemessen: Stiel nach unten, leicht nach vorn)
// Hutband der alten Kopfteile relativ zum Kopfknochen und Höhe des alten Scheitels darüber
const KOPF_BAND = V(0, 0.18, -0.03), KOPF_SCHEITEL = 0.07;
// Kopfteile, die im Kopf stecken oder frei um ihn schweben: keine Passung, nur verkleinert
const KOPF_FREI = new Set(['hoernchen', 'hoerner', 'heiligenschein', 'fliegen', 'zopf', 'augenschatten']);
const KOPF_FREI_S = 0.62;
// Hüte und Helme, die auf dem alten Kopf hoch saßen: auf dem neuen sitzt der Rand tiefer, an der Stirn (Maß im alten Kopfraum)
const KOPF_SENKEN = { zylinder: 0.06, melone: 0.06, krempenhut: 0.05, dreispitz: 0.03, kammhelm: 0.03, stahlteller: 0.035, kessel: 0.02, schirmmuetze: 0.03, turban: 0.035, grubenlampe: 0.035, grenadiermuetze: 0.02 };
const KOPF_LUFT = 0.008; // Abstand zwischen Kopf und Innenseite eines Kopfteils
// Kapuzen und Schleier fallen weiter: nicht enger als dieser Faktor
const KOPF_WEIT = { kapuze: 0.68, kapuze_stoff: 0.68, kapuze_leder: 0.68, schleier: 0.68 };
const kopfMasse = new WeakMap();
// Ein altes Kopfteil auf den neuen Kopf bringen. Es wird stückweise verzogen: über dem Hutband auf die Höhe des neuen
// Scheitels, darunter auf den Abstand Hutband–Kopfknochen. Waagrecht wird es so weit verkleinert, wie es geht, ohne
// dass der neue Kopf irgendwo durch das Teil stößt (Strahlen von der Kopfachse zu Punkten auf dem Kopf).
// So sitzen Hüte eng, und Topfhelme, Kapuzen und Masken umschließen trotzdem Nase und Kinn.
function aufHutsitz(teil, name, nk, hutsitz, wurzel, kopf, treffer) {
  const p = new T.Vector3(), q = new T.Quaternion(), w = new T.Vector3();
  hutsitz.matrixWorld.decompose(p, q, w);
  const oben = V(0, 1, 0).applyQuaternion(q);
  const unten = p.clone().sub(kopf.getWorldPosition(new T.Vector3())).dot(oben) / KOPF_BAND.y;
  const sOben = (hutsitz.userData.scheitel_ueber_hutsitz || 0.045) * w.x / KOPF_SCHEITEL;
  const art = name.split(':')[0], senken = KOPF_SENKEN[art] || 0;
  let je = kopfMasse.get(nk); if (!je) kopfMasse.set(nk, je = { proben: kopfProben(p, q, treffer), s: new Map() });
  let s = je.s.get(name);
  for (const o of teilListe(teil)) if (o.userData.nurAlt) o.removeFromParent();
  if (s === undefined) { s = KOPF_FREI.has(art) ? KOPF_FREI_S : Math.max(KOPF_WEIT[art] || 0, kopfPassung(teil, je.proben, sOben, unten, senken)); je.s.set(name, s); }
  const verziehen = v => { v.sub(KOPF_BAND); v.y -= senken; v.x *= s; v.z *= s; v.y *= v.y > 0 ? sOben : unten; return v; };
  const h = new T.Group(); h.add(teil); h.updateMatrixWorld(true);
  const alle = []; teil.traverse(o => alle.push(o));
  const v = new T.Vector3(), n = new T.Vector3();
  for (const o of alle) {
    if (o.isMesh) {
      const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      const pos = g.attributes.position, nor = g.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        if (nor) { const sy = v.y - senken > KOPF_BAND.y ? sOben : unten; n.fromBufferAttribute(nor, i); n.set(n.x / s, n.y / sy, n.z / s).normalize(); nor.setXYZ(i, n.x, n.y, n.z); }
        verziehen(v); pos.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeBoundingSphere(); g.computeBoundingBox();
      o.geometry = g;
    } else if (o !== teil) o.userData.ziel = verziehen(o.getWorldPosition(new T.Vector3()));
  }
  // Alles flach unter das Teil: Netze ohne eigene Lage (die steckt jetzt in der Geometrie), Marker auf ihren neuen Punkt
  for (const o of alle) {
    if (o === teil) continue;
    if (o.isMesh) { teil.add(o); o.position.set(0, 0, 0); o.quaternion.identity(); o.scale.setScalar(1); }
    else if (o.userData.ziel) { teil.add(o); o.position.copy(o.userData.ziel); o.quaternion.identity(); o.scale.setScalar(1); delete o.userData.ziel; }
  }
  teil.removeFromParent();
  teil.position.copy(p); teil.quaternion.copy(q); teil.scale.setScalar(1);
  wurzel.add(teil); teil.updateMatrixWorld(true);
  kopf.attach(teil);
}
// Dunkle Augenhöhlen beim neuen Körper: je ein flacher dunkler Fleck vor den Augen, so groß wie das Auge und etwas mehr
function augenschattenNeu(m, wurzel, kopf, treffer) {
  const augen = []; wurzel.traverse(o => { if (o.isMesh && o.userData.rolle === 'auge') augen.push(o); });
  for (const a of augen) {
    if (!a.geometry.boundingBox) a.geometry.computeBoundingBox();
    const b = a.geometry.boundingBox.clone().applyMatrix4(a.matrixWorld), c = b.getCenter(new T.Vector3()), r = (b.max.x - b.min.x) / 2;
    const h = treffer(c.clone().add(V(0, 0, 0.3)), c), p = h ? h.p : c.clone().add(V(0, 0, r));
    const fleck = teil(kugel(1, 8, 6), m('dunkel'), [p.x, p.y + r * 0.1, p.z - r * 0.25], [0, 0, 0], [r * 1.8, r * 1.25, r * 0.5]);
    wurzel.add(fleck); fleck.updateMatrixWorld(true); kopf.attach(fleck);
  }
}
const teilListe = t => { const l = []; t.traverse(o => l.push(o)); return l; };
// Punkte auf dem neuen Kopf (im Rahmen des Hutsitzes), vom Kinn bis über den Scheitel, ringsum
function kopfProben(p, q, treffer) {
  const qi = q.clone().invert(), proben = [];
  for (let hy = -0.13; hy <= 0.06; hy += 0.01) for (let i = 0; i < 20; i++) {
    const a = i / 20 * Math.PI * 2, d = V(Math.sin(a), 0, Math.cos(a)).applyQuaternion(q);
    const c = p.clone().add(V(0, hy, 0).applyQuaternion(q));
    const t = treffer(c.clone().addScaledVector(d, 0.35), c);
    if (t) proben.push(t.p.sub(p).applyQuaternion(qi));
  }
  return proben;
}
// Kleinste waagrechte Verkleinerung, bei der kein Kopfpunkt durch das Teil stößt
function kopfPassung(teil, proben, sOben, unten, senken) {
  teil.updateMatrixWorld(true);
  const tri = [], v = new T.Vector3();
  teil.traverse(o => {
    if (!o.isMesh) return;
    const pa = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : pa.count;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pa, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); tri.push(v.x, v.y, v.z); }
  });
  // Nur Seitenwände zählen: flache Flächen (Krempen, Deckel, Böden voller Zylinder) liegen quer zu den waagrechten Strahlen,
  // und ein voller Mützenkörper würde sonst den Kopf schon von innen „treffen"
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), wand = [];
  for (let i = 0; i < tri.length; i += 9) {
    a.fromArray(tri, i); b.fromArray(tri, i + 3); c.fromArray(tri, i + 6);
    const nrm = c.sub(b).cross(a.sub(b)); const l = nrm.length();
    if (l > 1e-12 && Math.abs(nrm.y / l) < 0.6) for (let k = 0; k < 9; k++) wand.push(tri[i + k]);
  }
  tri.length = 0; tri.push(...wand);
  if (!tri.length) return KOPF_FREI_S;
  const baum = baumBauen(new Float32Array(tri));
  const stoesst = s => {
    let n = 0;
    for (const pr of proben) {
      const y = KOPF_BAND.y + senken + (pr.y > 0 ? pr.y / sOben : pr.y / unten);
      const dx = pr.x / s, dz = pr.z / s, l = Math.hypot(dx, dz); if (!l) continue;
      const t = baumStrahl(baum, KOPF_BAND.x, y, KOPF_BAND.z, dx / l, 0, dz / l, l + KOPF_LUFT / s);
      if (t && ++n > proben.length * 0.01) return true;
    }
    return false;
  };
  let lo = 0.5, hi = 0.95;
  if (!stoesst(lo)) return lo;
  if (stoesst(hi)) return hi;
  for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (stoesst(m)) lo = m; else hi = m; }
  return hi;
}
// Griffart der Nahkampfwaffen für die neuen Körper: Hand und Clip passen sich der Griffstärke an (sonst mittel)
const FINGER_L = /^(Thumb[1-3]|Index[1-4]|Middle[1-4]|Ring[1-4]|Pinky[1-4])L\.quaternion$/;
const GRIFFART = { dolch: 'Duenn', beil: 'Duenn', trommelstock: 'Duenn', axt: 'Dick', spitzhacke: 'Dick' };
// Waffen, die es als Datei aus Blender gibt (modelle/waffen/<name>.glb), nur für die neuen Körper
const WAFFEN_GLB = ['axt', 'beil', 'dolch', 'flegel', 'gewehr', 'hellebarde', 'keule', 'knochensaege', 'kreuzstab', 'muskete', 'nagelkeule', 'pistole', 'saebel', 'schwert', 'speer', 'spitzhacke', 'stab', 'streitkolben', 'totschlaeger', 'zweihaender',
  // Teil 3: Schusswaffen, Werkzeuge, Flammen, Schilde und was die linke Hand trägt
  'schrotflinte', 'donnerbuechse', 'nietbuechse', 'gaswerfer', 'flammenwerfer', 'dampfhammer', 'giesskelle', 'weihrauch', 'flammenschwert', 'fackel', 'trommelstock',
  'rund', 'turm', 'buch', 'laterne', 'klemmbrett'];
const STIEL = new Set(['spitzhacke', 'axt', 'beil', 'keule', 'nagelkeule', 'streitkolben', 'dampfhammer', 'totschlaeger', 'flegel']);
const RUHE_R = [0.4131, -0.5677, -0.4494, 0.5522];
// Figuren werden gebacken (Vertexfarben, deckend): Ruß deshalb als dunkles Graubraun statt Schwarz
const RUSS_MAT = new T.MeshStandardMaterial({ color: '#4b4038', roughness: 1, side: T.DoubleSide });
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
    schmutz: { art: { kirche: 'russ', kalifat: null, freistaat: 'russ', haeretiker: 'blut' }[d.ober], seed },
    basis: a.basis, teile: a.teile, ohne: a.ohne, farben: a.farben, kopf, koerper, rechts, links, haar: a.haar, kacheln: a.kacheln, kleidung: a.kleidung,
    bande: d.ober + ':' + unter, groesse: a.groesse || 1,
    anim: { idle: gewehr ? 'Idle_Gun' : d.rolle === 'mystiker' ? 'Idle' : 'Idle_Sword', nah: 'Sword_Slash', fern: 'Gun_Shoot', zauber: d.rolle === 'mystiker' || d.rolle === 'hauptmann' ? 'Interact' : 'Sword_Slash' },
  };
}


// ---------- Einzelne Ausrüstungsteile als Modell (für Symbole im Inventar) ----------
// Liefert null, wenn das Teil nur am Körper gebaut werden kann (Mäntel, Taschen); dann nimmt die Oberfläche ein Zeichen.
export function teilModell(id, bande = 'freistaat:corpus') {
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
    const ersatz = { leder: 'ledermantel' }[i.bild] || i.bild;
    if (EINZEL[ersatz]) return EINZEL[ersatz](m);
  } catch (e) { console.warn('[Wisp] Teil nicht baubar', id, e); }
  return null;
}

// Teile, die am Körper anders gebaut werden, als Einzelstück
const EINZEL = {
  kettenhemd(m) {
    const g = gruppe(teil(zyl(0.19, 0.24, 0.6, 12, true), m('eisenDunkel', 'doppelt'), [0, 0, 0]));
    for (let i = 0; i < 7; i++) g.add(teil(new T.TorusGeometry(0.2 + i * 0.0065, 0.006, 3, 16), m('eisen'), [0, 0.26 - i * 0.085, 0], [Math.PI / 2, 0, 0]));
    return g;
  },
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
  // Wundsalbe: offene Blechdose mit heller Salbe, der Deckel lehnt daneben
  salbe(m) { return gruppe(teil(zyl(0.075, 0.075, 0.05, 16), m('eisenDunkel'), [0, 0, 0]), teil(zyl(0.077, 0.077, 0.024, 16), m('stoff'), [0, -0.004, 0]), teil(zyl(0.069, 0.069, 0.006, 16), m('knochen'), [0, 0.024, 0]), teil(zyl(0.08, 0.08, 0.016, 16), m('messing'), [0.075, 0.035, -0.07], [1.05, 0, 0.25])); },
  rauchtopf(m) { return gruppe(teil(zyl(0.07, 0.08, 0.14, 10), m('eisenDunkel'), [0, 0, 0]), teil(zyl(0.02, 0.02, 0.05, 6), m('messing'), [0, 0.09, 0]), teil(new T.TorusGeometry(0.05, 0.008, 4, 10, Math.PI), m('eisen'), [0, 0.08, 0], [0, 0, 0])); },
};
