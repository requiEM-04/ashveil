// Würfel in 3D: acht Designs und ein kleines Brett, auf dem die Würfel eines Wurfs hereinrollen, aufschlagen und liegen bleiben.
// Würfel, die nicht zählen, zittern kurz, werden dunkel und sinken weg; die zählenden heben sich und leuchten auf.
// Alle Designs stehen frei zur Wahl (Einstellungen › Würfel).
import * as T from '../vendor/drei.js?v=2.11.0';
import * as klang from './klang.js?v=2.11.0';

// ---------- Designs ----------
// form: r = Rundung, k = Stufen der Kante (1 = facettiert, low poly). koerper/augen: Material. kern: leuchtender Kern im Glas.
// schein: Lichthof um den Würfel. licht: farbiges Licht aufs Brett. partikel: siehe PARTIKEL. akzent: Ring und Zahlen.
export const DESIGNS = [
  { id: 'irrlicht', name: 'Irrlicht', text: 'Schwarzes Rauchglas, grün glimmende Augen, aus dem Glas steigen Irrlichter.',
    form: { r: 0.14, k: 5 },
    koerper: { color: '#ffffff', map: 'rauch', roughness: 0.12, clearcoat: 1, opacity: 0.95, emissive: '#7fae48', emissiveMap: 'rauch_leucht', emissiveIntensity: 1.1, envMapIntensity: 0.55 },
    augen: { color: '#e6ffb0', emissive: '#a6e64e', emissiveIntensity: 3.2, roughness: 0.35 },
    kern: { farbe: '#b6f070', gr: 0.13 }, schein: { farbe: '#9fdc4a', staerke: 0.32 }, licht: { farbe: '#9fdc4a', staerke: 2.4 },
    partikel: 'irrlicht', akzent: '#cdd69c' },
  { id: 'blutstein', name: 'Blutstein', text: 'Schwarzes Glas mit roten Adern, die Augen glühen wie Glut im Blut.',
    form: { r: 0.09, k: 5 },
    koerper: { color: '#ffffff', map: 'adern', roughness: 0.08, clearcoat: 1, opacity: 0.95, envMapIntensity: 0.6, emissive: '#ff2418', emissiveMap: 'adern_leucht', emissiveIntensity: 1.4 },
    augen: { color: '#ffb2a6', emissive: '#ff2a1a', emissiveIntensity: 3, roughness: 0.3 },
    kern: { farbe: '#ff5040', gr: 0.11 }, schein: { farbe: '#ff3324', staerke: 0.28 }, licht: { farbe: '#ff3a2a', staerke: 2.4 },
    partikel: 'blut', akzent: '#e8695c' },
  { id: 'kristall', name: 'Kristall', text: 'Geschliffenes Klarglas mit schillernden Kanten und einem Licht im Kern.',
    form: { r: 0.1, k: 1 }, flach: true,
    koerper: { color: '#a6ceff', roughness: 0.02, clearcoat: 1, opacity: 0.26, iridescence: 0.45, iridescenceIOR: 1.3, emissive: '#1d4a70', emissiveIntensity: 0.3, envMapIntensity: 2.4, specularIntensity: 1 },
    augen: { color: '#ffffff', emissive: '#e6f6ff', emissiveIntensity: 2.4, metalness: 0.2, roughness: 0.2 },
    kern: { farbe: '#d8f2ff', gr: 0.2, form: 'oktaeder' }, schein: { farbe: '#a8dcff', staerke: 0.42 }, licht: { farbe: '#b0e0ff', staerke: 3 },
    partikel: 'glitzer', akzent: '#bfe4ff' },
  { id: 'bernstein', name: 'Bernstein', text: 'Facettierter Bernstein mit Einschlüssen, warm von innen beleuchtet.',
    form: { r: 0.13, k: 1 }, flach: true,
    koerper: { color: '#ffffff', map: 'bernstein', roughness: 0.16, clearcoat: 0.8, opacity: 0.84, emissive: '#c25a00', emissiveMap: 'bernstein', emissiveIntensity: 0.55 },
    augen: { color: '#2a1406', roughness: 0.55 },
    kern: { farbe: '#ffb54a', gr: 0.2 }, schein: { farbe: '#ffa22a', staerke: 0.26 }, licht: { farbe: '#ffa030', staerke: 1.8 },
    partikel: 'gold', akzent: '#f0b347' },
  { id: 'knochen', name: 'Knochen', text: 'Alter Knochen mit Goldeinlagen in den Augen, Staub fliegt beim Aufschlag.',
    form: { r: 0.17, k: 5 },
    koerper: { color: '#d9cfbb', map: 'knochen', roughness: 0.66 },
    augen: { color: '#d8ac4c', metalness: 1, roughness: 0.26, emissive: '#3a2600', emissiveIntensity: 0.3 },
    schein: { farbe: '#f0d79a', staerke: 0 }, licht: { farbe: '#ffd890', staerke: 0 },
    partikel: 'staub', akzent: '#e3d3ad' },
  { id: 'eisen', name: 'Schmiedeeisen', text: 'Gehämmertes Eisen mit Messingnieten, beim Aufschlag fliegen Funken.',
    form: { r: 0.07, k: 4 },
    koerper: { color: '#ffffff', map: 'eisen', metalness: 0.85, roughness: 0.42, clearcoat: 0.25 },
    augen: { color: '#dcaa58', metalness: 1, roughness: 0.22 },
    schein: { farbe: '#ffb45a', staerke: 0 }, licht: { farbe: '#ff9a40', staerke: 0 },
    partikel: 'funken', akzent: '#d9aa60' },
  { id: 'glut', name: 'Glut', text: 'Verkohltes Holz, facettiert, mit glühenden Rissen und Funkenflug.',
    form: { r: 0.11, k: 1 }, flach: true,
    koerper: { color: '#ffffff', map: 'kohle', roughness: 0.92, emissive: '#ff6a1a', emissiveMap: 'risse', emissiveIntensity: 2.2 },
    augen: { color: '#ffd9a0', emissive: '#ff7a1e', emissiveIntensity: 2.8, roughness: 0.5 },
    schein: { farbe: '#ff7024', staerke: 0.26 }, licht: { farbe: '#ff7a2a', staerke: 2.6 },
    partikel: 'glut', akzent: '#ff9a4a' },
  { id: 'eis', name: 'Eis', text: 'Klares Eis mit Frost an den Kanten, Reif rieselt um den Würfel.',
    form: { r: 0.12, k: 5 },
    koerper: { color: '#9fcdec', map: 'frost', roughness: 0.24, clearcoat: 1, opacity: 0.72, emissive: '#3a6a90', emissiveIntensity: 0.25, envMapIntensity: 1.2 },
    augen: { color: '#0f4f86', emissive: '#1f7fd0', emissiveIntensity: 1.1, roughness: 0.3 },
    kern: { farbe: '#d6f0ff', gr: 0.12 }, schein: { farbe: '#bfe6ff', staerke: 0.2 }, licht: { farbe: '#a8d8ff', staerke: 1.6 },
    partikel: 'eis', akzent: '#a8d8f0' },
];
export const STANDARD_DESIGN = 'irrlicht';
export const design = id => DESIGNS.find(d => d.id === id) || DESIGNS[0];

// Teilchen je Design: umgebung = steigt dauernd auf, aufprall = beim Aufschlagen, halten = wenn der Würfel zählt
const PARTIKEL = {
  irrlicht: { umgebung: { rate: 9, farbe: ['#d6f78a', '#9fdc4a'], tempo: [0.12, 0.32], auf: 0.45, gr: [0.05, 0.11], leben: [1.3, 2.3], wellen: 0.5 },
    aufprall: { n: 7, farbe: ['#d6f78a'], tempo: [0.4, 1], auf: 0.5, gr: [0.04, 0.08], leben: [0.5, 0.9] } },
  blut: { umgebung: { rate: 7, farbe: ['#ff5a40', '#ff2a1a', '#ffa080'], tempo: [0.2, 0.5], auf: 0.6, gr: [0.035, 0.075], leben: [0.8, 1.5], flackern: 1 },
    aufprall: { n: 9, farbe: ['#ff4a30', '#ff9070'], tempo: [0.8, 1.8], auf: 1, schwere: -4, gr: [0.03, 0.06], leben: [0.4, 0.8] } },
  glitzer: { umgebung: { rate: 8, farbe: ['#ffffff', '#cfeeff', '#ffe6fa'], tempo: [0.02, 0.12], auf: 0.05, gr: [0.04, 0.1], leben: [0.5, 1.1], funkeln: 1, aussen: 0.75 },
    aufprall: { n: 8, farbe: ['#ffffff', '#cfeeff'], tempo: [0.5, 1.2], auf: 0.6, gr: [0.04, 0.08], leben: [0.4, 0.8], funkeln: 1 } },
  gold: { umgebung: { rate: 5, farbe: ['#ffd27a', '#ffb54a'], tempo: [0.06, 0.2], auf: 0.25, gr: [0.03, 0.07], leben: [1.4, 2.4], wellen: 0.3, aussen: 0.7 },
    aufprall: { n: 6, farbe: ['#ffd27a'], tempo: [0.3, 0.8], auf: 0.5, gr: [0.03, 0.06], leben: [0.5, 0.9] } },
  staub: { aufprall: { n: 10, farbe: ['#bdb19a', '#8f8574'], tempo: [0.3, 0.9], auf: 0.25, gr: [0.12, 0.26], wachsen: 2.2, leben: [0.6, 1.1], zug: 2.5, normal: 1 },
    funken: { n: 5, farbe: ['#ffe2a0'], tempo: [0.6, 1.4], auf: 0.8, schwere: -5, gr: [0.025, 0.045], leben: [0.3, 0.6] } },
  funken: { aufprall: { n: 16, farbe: ['#ffd38a', '#ff9a40', '#fff2d0'], tempo: [1.4, 3.2], auf: 0.9, schwere: -9, gr: [0.02, 0.04], leben: [0.25, 0.6] },
    blitz: 1 },
  glut: { umgebung: { rate: 10, farbe: ['#ffb060', '#ff7a2a', '#ffd090'], tempo: [0.3, 0.7], auf: 0.8, gr: [0.03, 0.06], leben: [0.7, 1.4], flackern: 1, wellen: 0.4 },
    aufprall: { n: 12, farbe: ['#ffb060', '#ff7a2a'], tempo: [0.8, 2], auf: 1.1, schwere: -3, gr: [0.03, 0.055], leben: [0.4, 0.9], flackern: 1 },
    rauch: { rate: 2.5, farbe: ['#3a3532'], tempo: [0.15, 0.3], auf: 0.6, gr: [0.25, 0.4], wachsen: 2.2, leben: [1.2, 1.8], normal: 1, deckung: 0.32 } },
  eis: { umgebung: { rate: 7, farbe: ['#ffffff', '#d6f0ff'], tempo: [0.05, 0.2], auf: -0.25, gr: [0.03, 0.06], leben: [1.2, 2], wellen: 0.6, funkeln: 1, aussen: 0.8 },
    aufprall: { n: 10, farbe: ['#eaf6ff', '#bfe6ff'], tempo: [0.4, 1], auf: 0.3, gr: [0.1, 0.2], wachsen: 1.8, leben: [0.5, 0.9], zug: 3, deckung: 0.45 } },
};

// ---------- Zufall und Texturen ----------
function quelle(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const TEX = {};
function textur(name) {
  if (TEX[name]) return TEX[name];
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), R = quelle([...name].reduce((s, z) => s * 31 + z.charCodeAt(0), 7));
  const kreis = (px, py, r, innen, aussen) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, innen); g.addColorStop(1, aussen); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
  const kurve = (farbe, breite, schritte, glanz = 0) => {
    x.strokeStyle = farbe; x.lineWidth = breite; x.lineCap = 'round'; x.shadowColor = farbe; x.shadowBlur = glanz;
    let px = R() * n, py = R() * n, w = R() * 6.3; x.beginPath(); x.moveTo(px, py);
    for (let i = 0; i < schritte; i++) { w += (R() - 0.5) * 0.9; px += Math.cos(w) * 9; py += Math.sin(w) * 9; x.lineTo(px, py); }
    x.stroke(); x.shadowBlur = 0;
  };
  const rand = (farbe, staerke) => { // Kanten dunkler: gealtert, abgegriffen
    const g = x.createRadialGradient(n / 2, n / 2, n * 0.3, n / 2, n / 2, n * 0.74); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, farbe); x.globalAlpha = staerke; x.fillStyle = g; x.fillRect(0, 0, n, n); x.globalAlpha = 1;
  };
  switch (name) {
    case 'schein': kreis(n / 2, n / 2, n / 2, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'); { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.clearRect(0, 0, n, n); x.fillStyle = g; x.fillRect(0, 0, n, n); } break;
    case 'ring': { x.clearRect(0, 0, n, n); const g = x.createRadialGradient(n / 2, n / 2, n * 0.3, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.72, 'rgba(255,255,255,1)'); g.addColorStop(0.82, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); break; }
    case 'filz': { x.fillStyle = '#000'; x.fillRect(0, 0, n, n); const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#999'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, n, n); break; }
    case 'rauch': case 'rauch_leucht': {
      const leucht = name === 'rauch_leucht';
      x.fillStyle = leucht ? '#000' : '#0b0f0c'; x.fillRect(0, 0, n, n);
      for (let i = 0; i < 26; i++) kurve(leucht ? `rgba(160,220,110,${0.05 + R() * 0.12})` : `rgba(90,120,84,${0.06 + R() * 0.1})`, 4 + R() * 12, 30, 14);
      for (let i = 0; i < 40; i++) kurve(leucht ? 'rgba(190,240,130,.16)' : 'rgba(130,160,110,.08)', 1 + R() * 1.5, 14, 4);
      if (!leucht) rand('rgba(0,0,0,1)', 0.5);
      break;
    }
    case 'adern': case 'adern_leucht': {
      const leucht = name === 'adern_leucht';
      x.fillStyle = leucht ? '#000' : '#0d0405'; x.fillRect(0, 0, n, n);
      if (!leucht) for (let i = 0; i < 18; i++) kreis(R() * n, R() * n, 20 + R() * 50, 'rgba(60,8,10,.5)', 'rgba(60,8,10,0)');
      for (let i = 0; i < 14; i++) kurve(leucht ? `rgba(255,60,40,${0.25 + R() * 0.45})` : `rgba(140,18,18,${0.4 + R() * 0.4})`, 0.8 + R() * 2.2, 22 + R() * 20, leucht ? 6 : 3);
      break;
    }
    case 'bernstein': {
      const g = x.createLinearGradient(0, 0, n, n); g.addColorStop(0, '#f6b44a'); g.addColorStop(0.5, '#d97f14'); g.addColorStop(1, '#a95406'); x.fillStyle = g; x.fillRect(0, 0, n, n);
      for (let i = 0; i < 14; i++) kurve(`rgba(110,48,0,${0.12 + R() * 0.15})`, 3 + R() * 9, 26, 10);
      for (let i = 0; i < 9; i++) { const px = R() * n, py = R() * n, r = 2 + R() * 6; x.strokeStyle = 'rgba(255,240,200,.45)'; x.lineWidth = 1; x.beginPath(); x.arc(px, py, r, 0, 6.3); x.stroke(); }
      for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(50,20,0,.55)'; x.fillRect(R() * n, R() * n, 1 + R() * 2.5, 1 + R() * 2.5); }
      break;
    }
    case 'knochen': {
      x.fillStyle = '#e9ddc2'; x.fillRect(0, 0, n, n);
      for (let i = 0; i < 16; i++) kreis(R() * n, R() * n, 20 + R() * 60, 'rgba(176,146,90,.14)', 'rgba(176,146,90,0)');
      for (let i = 0; i < 420; i++) { const px = R() * n, py = R() * n, l = 6 + R() * 22; x.strokeStyle = `rgba(140,116,80,${0.05 + R() * 0.12})`; x.lineWidth = 0.6 + R() * 0.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px + l, py + (R() - 0.5) * 3); x.stroke(); }
      for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(100,80,50,${0.15 + R() * 0.25})`; x.fillRect(R() * n, R() * n, 1, 1 + R()); }
      for (let i = 0; i < 4; i++) kurve('rgba(90,70,45,.35)', 0.7, 6 + R() * 6);
      rand('rgba(96,72,40,1)', 0.55);
      break;
    }
    case 'eisen': {
      x.fillStyle = '#5c5f63'; x.fillRect(0, 0, n, n);
      for (let i = 0; i < 110; i++) { const px = R() * n, py = R() * n, r = 6 + R() * 12; kreis(px, py, r, `rgba(${R() < 0.5 ? '140,145,150' : '30,32,35'},.35)`, 'rgba(0,0,0,0)'); }
      for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(200,205,210,${0.05 + R() * 0.12})`; x.lineWidth = 0.6; const px = R() * n, py = R() * n; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - 0.5) * 40, py + (R() - 0.5) * 40); x.stroke(); }
      for (let i = 0; i < 10; i++) kreis(R() * n, R() * n, 6 + R() * 16, 'rgba(120,62,28,.35)', 'rgba(120,62,28,0)');
      rand('rgba(10,10,10,1)', 0.6);
      break;
    }
    case 'kohle': {
      x.fillStyle = '#1b1816'; x.fillRect(0, 0, n, n);
      for (let i = 0; i < 900; i++) { const v = 20 + R() * 40; x.fillStyle = `rgba(${v},${v * 0.9},${v * 0.8},.6)`; x.fillRect(R() * n, R() * n, 1 + R() * 2, 1 + R() * 2); }
      for (let i = 0; i < 30; i++) { x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 1 + R() * 2; const py = R() * n; x.beginPath(); x.moveTo(0, py); x.lineTo(n, py + (R() - 0.5) * 20); x.stroke(); }
      break;
    }
    case 'risse': {
      x.fillStyle = '#000'; x.fillRect(0, 0, n, n);
      for (let i = 0; i < 9; i++) {
        let px = R() * n, py = R() * n, w = R() * 6.3; const st = 10 + R() * 18;
        x.strokeStyle = '#ffcf8a'; x.shadowColor = '#ff7a2a'; x.shadowBlur = 8; x.lineWidth = 1 + R() * 2.2; x.beginPath(); x.moveTo(px, py);
        for (let j = 0; j < st; j++) { w += (R() - 0.5) * 1.6; px += Math.cos(w) * 7; py += Math.sin(w) * 7; x.lineTo(px, py); }
        x.stroke(); x.shadowBlur = 0;
      }
      rand('rgba(255,110,30,1)', 0.35);
      break;
    }
    case 'frost': {
      x.fillStyle = '#cbe4f2'; x.fillRect(0, 0, n, n);
      for (let i = 0; i < 70; i++) { const px = R() * n, py = R() * n; for (let a = 0; a < 3; a++) { const w = R() * 6.3, l = 6 + R() * 22; x.strokeStyle = `rgba(255,255,255,${0.2 + R() * 0.4})`; x.lineWidth = 0.6 + R(); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(w) * l, py + Math.sin(w) * l); x.stroke(); } }
      for (let i = 0; i < 20; i++) kreis(R() * n, R() * n, 2 + R() * 5, 'rgba(255,255,255,.7)', 'rgba(255,255,255,0)');
      const g = x.createRadialGradient(n / 2, n / 2, n * 0.28, n / 2, n / 2, n * 0.72); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.85)'); x.fillStyle = g; x.fillRect(0, 0, n, n);
      break;
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = ['filz', 'ring', 'schein'].includes(name) ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 4;
  return TEX[name] = t;
}

// ---------- Geometrie ----------
// Seiten des Würfels mit ihrer Zahl (Gegenseiten ergeben 7) und zwei Achsen in der Fläche
const V = (x, y, z) => new T.Vector3(x, y, z);
const SEITEN = [
  { w: 1, n: V(0, 1, 0), u: V(1, 0, 0), v: V(0, 0, 1) }, { w: 6, n: V(0, -1, 0), u: V(1, 0, 0), v: V(0, 0, -1) },
  { w: 2, n: V(1, 0, 0), u: V(0, 0, -1), v: V(0, 1, 0) }, { w: 5, n: V(-1, 0, 0), u: V(0, 0, 1), v: V(0, 1, 0) },
  { w: 3, n: V(0, 0, 1), u: V(1, 0, 0), v: V(0, 1, 0) }, { w: 4, n: V(0, 0, -1), u: V(-1, 0, 0), v: V(0, 1, 0) },
];
const A = 0.24;
const MUSTER = { 1: [[0, 0]], 2: [[-A, -A], [A, A]], 3: [[-A, -A], [0, 0], [A, A]], 4: [[-A, -A], [A, -A], [-A, A], [A, A]],
  5: [[-A, -A], [A, -A], [-A, A], [A, A], [0, 0]], 6: [[-A, -A], [0, -A], [A, -A], [-A, A], [0, A], [A, A]] };
const GEO = {};
// Abgerundeter Würfel: Box mit 2k+1 Teilen je Kante, die Ecken auf eine Kugel um den inneren Würfel geschoben
function koerperGeo(r, k) {
  const key = r + '_' + k; if (GEO[key]) return GEO[key];
  const s = 2 * k + 1, g = new T.BoxGeometry(1, 1, 1, s, s, s), p = g.attributes.position, nr = g.attributes.normal, innen = 0.5 - r;
  const um = x => { const i = Math.round((x + 0.5) * s); return i <= k ? -innen - r * (k - i) / k : innen + r * (i - (s - k)) / k; };
  const v = V(0, 0, 0), c = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    v.set(um(p.getX(i)), um(p.getY(i)), um(p.getZ(i)));
    c.set(Math.max(-innen, Math.min(innen, v.x)), Math.max(-innen, Math.min(innen, v.y)), Math.max(-innen, Math.min(innen, v.z)));
    v.sub(c).normalize(); nr.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  return GEO[key] = g;
}
function augenGeo() {
  if (GEO.augen) return GEO.augen;
  const teile = [], z = V(0, 0, 1);
  for (const f of SEITEN) for (const [a, b] of MUSTER[f.w]) {
    const gr = f.w === 1 ? 0.125 : 0.078, g = new T.SphereGeometry(gr, 18, 10);
    g.scale(1, 1, 0.3); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(z, f.n));
    const p = f.n.clone().multiplyScalar(0.5 - 0.008).addScaledVector(f.u, a).addScaledVector(f.v, b);
    g.translate(p.x, p.y, p.z); teile.push(g);
  }
  return GEO.augen = T.mergeGeometries(teile);
}
// Drehung, mit der die Seite mit Zahl w nach oben zeigt und ihre u-Achse nach rechts
function oben(w, gier) {
  const f = SEITEN.find(s => s.w === w), wa = f.u.clone().cross(f.n);
  const m = new T.Matrix4().makeBasis(f.u, f.n, wa).transpose();
  return new T.Quaternion().setFromAxisAngle(V(0, 1, 0), gier).multiply(new T.Quaternion().setFromRotationMatrix(m));
}

function materialien(d) {
  const k = { ...d.koerper }, a = { ...d.augen };
  for (const o of [k, a]) for (const m of ['map', 'emissiveMap']) if (typeof o[m] === 'string') o[m] = textur(o[m]);
  const durch = k.opacity != null && k.opacity < 1;
  const koerper = new T.MeshPhysicalMaterial({ ...k, transparent: durch, flatShading: !!d.flach, clearcoatRoughness: 0.08 });
  const augen = new T.MeshStandardMaterial({ ...a });
  // Glas: Durchsichtiges verliert mit der Deckkraft auch seine Spiegelungen. Darum spiegelt eine zweite Hülle
  // (schwarz, nur Glanz) additiv darüber, so bleibt das Glas klar und glänzt trotzdem voll.
  let glanz = null;
  if (durch) {
    glanz = new T.MeshPhysicalMaterial({ color: 0x000000, roughness: Math.max(0.02, k.roughness ?? 0.1), metalness: 0, clearcoat: k.clearcoat ?? 1, clearcoatRoughness: 0.05,
      iridescence: k.iridescence || 0, iridescenceIOR: k.iridescenceIOR || 1.3, envMapIntensity: k.envMapIntensity ?? 1, specularIntensity: 1,
      flatShading: !!d.flach, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
    koerper.clearcoat = 0; koerper.envMapIntensity = 0.25; koerper.iridescence = 0;
  }
  return { koerper, augen, glanz };
}

// ---------- Teilchen ----------
const PUNKT_VS = `attribute vec3 farbe; attribute float alpha; attribute float groesse; uniform float uSkala; varying vec3 vF; varying float vA;
void main() { vF = farbe; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = groesse * uSkala / -mv.z; gl_Position = projectionMatrix * mv; }`;
const PUNKT_FS = `varying vec3 vF; varying float vA;
void main() { vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard; float a = vA * pow(1.0 - r, 1.5); gl_FragColor = vec4(vF, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
class Teilchen {
  constructor(max, additiv) {
    this.max = max; this.liste = [];
    const g = new T.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.far = new Float32Array(max * 3); this.alp = new Float32Array(max); this.gr = new Float32Array(max);
    for (const [n, arr, k] of [['position', this.pos, 3], ['farbe', this.far, 3], ['alpha', this.alp, 1], ['groesse', this.gr, 1]]) g.setAttribute(n, new T.BufferAttribute(arr, k).setUsage(T.DynamicDrawUsage));
    this.mat = new T.ShaderMaterial({ uniforms: { uSkala: { value: 300 } }, vertexShader: PUNKT_VS, fragmentShader: PUNKT_FS, transparent: true, depthWrite: false, blending: additiv ? T.AdditiveBlending : T.NormalBlending });
    this.punkte = new T.Points(g, this.mat); this.punkte.frustumCulled = false; this.punkte.renderOrder = 4;
  }
  neu(o) { if (this.liste.length >= this.max) this.liste.shift(); this.liste.push(o); }
  leeren() { this.liste.length = 0; }
  update(dt, zeit) {
    this.liste = this.liste.filter(p => (p.t += dt) < p.leben);
    let i = 0;
    for (const p of this.liste) {
      const zug = Math.exp(-(p.zug || 0) * dt);
      p.v[1] += (p.schwere || 0) * dt; p.v[0] *= zug; p.v[1] *= zug; p.v[2] *= zug;
      p.p[0] += p.v[0] * dt; p.p[1] += p.v[1] * dt; p.p[2] += p.v[2] * dt;
      if (p.p[1] < 0.01 && (p.schwere || 0) < 0) { p.p[1] = 0.01; p.v[1] *= -0.3; p.v[0] *= 0.6; p.v[2] *= 0.6; }
      const u = p.t / p.leben, w = p.wellen ? Math.sin(zeit * 2.2 + p.ph) * p.wellen * 0.12 : 0;
      let a = Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.45) * (p.deckung ?? 1);
      if (p.flackern) a *= 0.55 + 0.45 * Math.sin(zeit * 31 + p.ph * 7);
      if (p.funkeln) a *= Math.pow(0.5 + 0.5 * Math.sin(zeit * 9 + p.ph * 5), 2) * 1.6;
      this.pos[i * 3] = p.p[0] + w; this.pos[i * 3 + 1] = p.p[1]; this.pos[i * 3 + 2] = p.p[2] + w * 0.6;
      this.far[i * 3] = p.f.r; this.far[i * 3 + 1] = p.f.g; this.far[i * 3 + 2] = p.f.b;
      this.alp[i] = Math.max(0, a); this.gr[i] = p.gr * (1 + (p.wachsen || 0) * u);
      i++;
    }
    const g = this.punkte.geometry; g.setDrawRange(0, i);
    for (const n of ['position', 'farbe', 'alpha', 'groesse']) g.attributes[n].needsUpdate = true;
  }
}

// ---------- Das Brett ----------
const BOGEN = [0.36, 0.64, 0.83, 1];     // Aufschläge (Anteil der Flugzeit)
const HOEHE = [0.62, 0.24, 0.07];          // Höhe der Sprünge danach
const zw = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const qAchse = (achse, w) => new T.Quaternion().setFromAxisAngle(achse, w);

export class Wuerfelbrett {
  // canvas: Zeichenfläche. zahlen (optional): Element, in das unter jeden Würfel seine Zahl kommt.
  constructor(canvas, zahlen = null, { standbild = false } = {}) {
    this.c = canvas; this.zahlen = zahlen;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: standbild, powerPreference: 'high-performance' });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.setClearColor(0x000000, 0);
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    const s = this.szene = new T.Scene();
    s.environment = new T.PMREMGenerator(r).fromScene(new T.RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.6;
    s.add(new T.HemisphereLight('#d9dee2', '#2a2520', 0.75));
    const l = new T.DirectionalLight('#fff0da', 2.5); l.position.set(-2.5, 6, 3.5); l.castShadow = true; l.shadow.mapSize.set(1024, 1024);
    Object.assign(l.shadow.camera, { left: -6, right: 6, top: 4, bottom: -4, near: 1, far: 16 }); l.shadow.radius = 5; l.shadow.bias = -0.0006; s.add(l);
    const k = new T.DirectionalLight('#a9bfd0', 1.4); k.position.set(3, 2.5, -4); s.add(k);
    this.glimm = new T.PointLight('#ffffff', 0, 5, 1.6); this.glimm.position.set(0, 0.35, 0.5); s.add(this.glimm);
    // Filz unter den Würfeln: läuft zum Rand hin aus, so hat das Bild keine Kanten
    const filz = this.filz = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ color: '#1c1e1b', roughness: 1, transparent: true, alphaMap: textur('filz'), depthWrite: false }));
    filz.rotation.x = -Math.PI / 2; filz.receiveShadow = true; s.add(filz);
    this.kam = new T.PerspectiveCamera(28, 2, 0.1, 40);
    this.add = new Teilchen(520, true); this.norm = new Teilchen(160, false); s.add(this.norm.punkte, this.add.punkte);
    this.ringe = [];
    for (let i = 0; i < 6; i++) {
      const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: textur('ring'), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2; m.position.y = 0.015; m.visible = false; m.renderOrder = 2; s.add(m); this.ringe.push({ m, t: 9, dauer: 0.6, gr: 2 });
    }
    this.wuerfel = []; this.d = null; this.wurf = null; this.laeuft = false; this.zeit = 0; this.blitz = 0;
    this.schleife = this.schleife.bind(this);
  }

  designSetzen(id) {
    const d = design(id); if (this.d === d) return;
    for (const w of this.wuerfel) { w.obj.removeFromParent(); for (const m of [w.koerper, w.augen, w.kern, w.glanz, w.schein]) m?.material.dispose(); }
    this.wuerfel = []; this.d = d; this.mats = materialien(d); this.p = PARTIKEL[d.partikel] || {};
    this.glimm.color.set(d.licht.farbe); this.add.leeren(); this.norm.leeren();
  }
  wuerfelBauen() {
    const d = this.d, obj = new T.Group(), dreh = new T.Group();
    const koerper = new T.Mesh(koerperGeo(d.form.r, d.form.k), this.mats.koerper.clone()); koerper.castShadow = true; koerper.receiveShadow = true; koerper.renderOrder = 1;
    const augen = new T.Mesh(augenGeo(), this.mats.augen.clone()); augen.castShadow = false; augen.receiveShadow = true;
    // Glas: Augen nach dem Körper zeichnen, damit nur die vorderen Augen zu sehen sind und die Zahl lesbar bleibt
    if (koerper.material.transparent) { augen.material.transparent = true; augen.renderOrder = 2; }
    dreh.add(koerper, augen);
    let glanz = null;
    if (this.mats.glanz) { glanz = new T.Mesh(koerper.geometry, this.mats.glanz.clone()); glanz.renderOrder = 3; dreh.add(glanz); }
    let kern = null;
    if (d.kern) { kern = new T.Mesh(d.kern.form === 'oktaeder' ? new T.OctahedronGeometry(d.kern.gr) : new T.IcosahedronGeometry(d.kern.gr, 1), new T.MeshBasicMaterial({ color: d.kern.farbe, toneMapped: false })); dreh.add(kern); }
    const schein = new T.Sprite(new T.SpriteMaterial({ map: textur('schein'), color: d.schein.staerke ? d.schein.farbe : d.akzent, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    schein.scale.setScalar(2.3); schein.renderOrder = 0;
    obj.add(dreh, schein); this.szene.add(obj);
    const w = { obj, dreh, koerper, augen, kern, schein, glanz,
      basis: { kFarbe: koerper.material.color.clone(), kEm: koerper.material.emissiveIntensity, kOp: koerper.material.opacity, kEnv: koerper.material.envMapIntensity, kCc: koerper.material.clearcoat, aFarbe: augen.material.color.clone(), aEm: augen.material.emissiveIntensity } };
    this.wuerfel.push(w); return w;
  }
  // Shader vorab übersetzen, damit der erste Wurf im Gefecht nicht ruckelt
  vorbereiten(id) { this.designSetzen(id); const w = this.wuerfel[0] || this.wuerfelBauen(); w.obj.visible = true; try { this.r.compile(this.szene, this.kam); } catch { /* egal */ } w.obj.visible = false; }
  // Leuchten und Farbe eines Würfels: dunkel 0..1 (1 = ausgedunkelt), hell = zusätzliches Aufleuchten
  toenen(w, dunkel, hell = 0) {
    const b = w.basis, km = w.koerper.material, am = w.augen.material;
    km.color.copy(b.kFarbe).multiplyScalar(1 - 0.9 * dunkel);   // linear gerechnet: 0,1 ist im Bild etwa ein Drittel
    km.emissiveIntensity = b.kEm * (1 - dunkel) * (1 + hell * 0.6);
    if (km.transparent) km.opacity = b.kOp + (Math.max(b.kOp, 0.94) - b.kOp) * dunkel;
    km.envMapIntensity = b.kEnv * (1 - 0.75 * dunkel); km.clearcoat = b.kCc * (1 - 0.6 * dunkel);
    if (w.glanz) w.glanz.material.opacity = 1 - 0.85 * dunkel;
    am.color.copy(b.aFarbe).multiplyScalar(1 - 0.88 * dunkel);
    am.emissiveIntensity = b.aEm * (1 - 0.94 * dunkel) * (1 + hell * 1.4);
    if (w.kern) w.kern.scale.setScalar(Math.max(0.001, 1 - dunkel) * (1 + hell * 0.4));
  }

  groesse() {
    const b = Math.max(1, this.c.clientWidth), h = Math.max(1, this.c.clientHeight);
    if (b !== this.b || h !== this.h) { this.b = b; this.h = h; this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.r.setSize(b, h, false); }
    this.kam.aspect = b / h;
  }
  kameraFuer(spanne, hoehe = 52, ziel = V(0, 0.32, 0.08)) {
    const el = hoehe * Math.PI / 180, d = spanne / (2 * Math.tan(this.kam.fov * Math.PI / 360) * this.kam.aspect);
    this.filz.scale.set(spanne * 1.08, spanne * 0.66, 1); this.filz.position.set(ziel.x, 0, ziel.z);
    this.kam.position.set(ziel.x, ziel.y + Math.sin(el) * d, ziel.z + Math.cos(el) * d); this.kam.lookAt(ziel); this.kam.updateProjectionMatrix(); this.kam.updateMatrixWorld();
    const skala = this.r.getDrawingBufferSize(new T.Vector2()).y / 2 * this.kam.projectionMatrix.elements[5];
    this.add.mat.uniforms.uSkala.value = this.norm.mat.uniforms.uSkala.value = skala;
  }

  // Ein Wurf. werte: Augen je Würfel, behalten: Indizes der zählenden. f: Zeitmaß (1 = normal, kleiner = schneller).
  // Gibt zurück, wann (in Sekunden) die Würfel liegen, markiert sind und das Ergebnis steht.
  // bei(art): wird mit 'markiert' und 'fertig' gerufen, sobald die Würfel so weit sind (für Zahlen und Ergebnis daneben)
  werfen({ werte, behalten = null, design: id, f = 1, krit = false, patzer = false, bei = null }) {
    this.designSetzen(id); this.groesse();
    const n = werte.length, gap = n > 1 ? Math.min(1.45, 6.2 / (n - 1)) : 0;
    this.kameraFuer(Math.max(4.6, (n - 1) * gap + 2.6));
    while (this.wuerfel.length < n) this.wuerfelBauen();
    this.wuerfel.forEach((w, i) => { w.obj.visible = i < n; });
    this.add.leeren(); this.norm.leeren();
    const halten = new Set(behalten ?? werte.map((_, i) => i));
    const R = Math.random, liste = [];
    let tL = 0;
    for (let i = 0; i < n; i++) {
      const w = this.wuerfel[i], ziel = V((i - (n - 1) / 2) * gap, 0.5, (R() - 0.5) * 0.24);
      const D = 0.64 + i * 0.05 + R() * 0.05;
      const achse = V((R() - 0.5) * 0.7, (R() - 0.5) * 0.7, -1).normalize();
      Object.assign(w, {
        ziel, D, start: V(ziel.x - 4.2 - R() * 0.7, 2.5 + R() * 0.5, ziel.z - 0.5 + R()), achse, wackel: V(1, 0, (R() - 0.5)).normalize(),
        dreh0: (2.4 + R() * 1.4) * Math.PI * 2, qZiel: oben(werte[i], (R() - 0.5) * 0.4 + (R() < 0.5 ? Math.PI : 0)),
        halten: halten.has(i), treffer: [false, false, false], markiert: false, rauchGemacht: false, zuUmgebung: 0, wert: werte[i],
      });
      w.dreh.quaternion.identity(); w.dreh.rotation.set(0, 0, 0); w.obj.scale.setScalar(1); this.toenen(w, 0); w.schein.material.opacity = 0;
      tL = Math.max(tL, D + 0.12); liste.push(w);
    }
    const tM = tL + 0.02;
    this.wurf = { t0: performance.now(), f, liste, tM, krit, patzer, tE: tM + 0.4, bei };
    for (const r of this.ringe) { r.t = 9; r.m.visible = false; }
    this.zahlenSetzen(liste, f);
    this.starten();
    return { gelandet: tL * f, markiert: tM * f, fertig: (tM + 0.4) * f };
  }
  zahlenSetzen(liste, f) {
    if (!this.zahlen) return;
    const p = V(0, 0, 0), b = this.c.clientWidth, h = this.c.clientHeight;
    this.zahlen.style.setProperty('--akzent', this.d.akzent);
    this.zahlen.innerHTML = liste.map(w => {
      p.set(w.ziel.x, 0, w.ziel.z + 0.8).project(this.kam);
      const x = (p.x + 1) / 2 * b, y = Math.min(h - 12, (1 - p.y) / 2 * h);
      return `<span class="wurf-zahl ${w.halten ? 'zaehlt' : 'weg'}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--v:${((w.halten ? 0.06 : 0.16) * f).toFixed(2)}s">${w.wert}</span>`;
    }).join('');
  }

  starten() { if (this.laeuft) return; this.laeuft = true; this.letzt = performance.now(); requestAnimationFrame(this.schleife); }
  ruhen() { this.laeuft = false; }
  schleife() {
    if (!this.laeuft) return;
    const jetzt = performance.now(), dt = Math.min(0.05, (jetzt - this.letzt) / 1000); this.letzt = jetzt; this.zeit += dt;
    this.groesse();
    const w = this.wurf;
    if (w) {
      const t = (jetzt - w.t0) / 1000 / w.f;
      for (const x of w.liste) this.wuerfelZeit(x, t, dt, w);
      if (!w.m1 && t >= w.tM) { w.m1 = true; this.zahlen?.querySelectorAll('.wurf-zahl').forEach(z => z.classList.add('an')); w.bei?.('markiert'); klang.wurfErgebnis({ krit: w.krit, patzer: w.patzer }); }
      if (!w.m2 && t >= w.tE) { w.m2 = true; w.bei?.('fertig'); }
    }
    for (const r of this.ringe) {
      if (r.t > r.dauer) { r.m.visible = false; continue; }
      r.t += dt; const u = Math.min(1, r.t / r.dauer);
      r.m.visible = true; r.m.scale.setScalar(0.9 + r.gr * (1 - Math.pow(1 - u, 2.4))); r.m.material.opacity = 0.9 * (1 - u);
    }
    // Licht aufs Brett: flackert bei Glut, blitzt bei Funken
    const d = this.d;
    if (d) {
      this.blitz = Math.max(0, this.blitz - dt * 5);
      const fl = d.partikel === 'glut' || d.partikel === 'blut' ? 0.8 + 0.2 * Math.sin(this.zeit * 17) * Math.sin(this.zeit * 7.3) : 1;
      this.glimm.intensity = d.licht.staerke * 0.55 * fl + this.blitz * 6;
      if (this.blitz > 0 && !d.licht.staerke) this.glimm.color.set('#ffb060');
      if (d.partikel === 'glut') for (const x of this.wuerfel) if (!x.dunkel) x.koerper.material.emissiveIntensity = x.basis.kEm * (0.75 + 0.25 * Math.sin(this.zeit * 3 + x.obj.position.x));
      if (w) { let sx = 0, n = 0; for (const x of w.liste) if (!x.dunkel) { sx += x.obj.position.x; n++; } if (n) this.glimm.position.x = sx / n; }
    }
    this.add.update(dt, this.zeit); this.norm.update(dt, this.zeit);
    this.r.render(this.szene, this.kam);
    requestAnimationFrame(this.schleife);
  }

  wuerfelZeit(w, t, dt, wurf) {
    const u = Math.min(1, Math.max(0, t / w.D)), e = 1 - Math.pow(1 - u, 2.2);
    let x = w.start.x + (w.ziel.x - w.start.x) * e, z = w.start.z + (w.ziel.z - w.start.z) * e, y;
    if (u < BOGEN[0]) y = w.start.y + (0.5 - w.start.y) * Math.pow(u / BOGEN[0], 2);
    else { let j = 0; while (j < 2 && u >= BOGEN[j + 1]) j++; const s = Math.min(1, (u - BOGEN[j]) / (BOGEN[j + 1] - BOGEN[j])); y = 0.5 + 4 * HOEHE[j] * s * (1 - s) * (u >= 1 ? 0 : 1); }
    const q = qAchse(w.achse, w.dreh0 * Math.pow(1 - u, 2.4)).multiply(w.qZiel);
    if (t > w.D) { const s = t - w.D; q.premultiply(qAchse(w.wackel, 0.11 * Math.exp(-s * 12) * Math.sin(s * 34))); }
    // Aufschläge
    for (let j = 0; j < 3; j++) if (!w.treffer[j] && u >= BOGEN[j]) { w.treffer[j] = true; this.aufprall(w, x, z, [1, 0.5, 0.22][j]); }
    // Markieren: zählt oder fällt weg
    const tm = t - wurf.tM; let sc = 1, hell = 0, dunkel = 0;
    if (tm > 0) {
      if (!w.markiert) { w.markiert = true; if (w.halten) this.zaehlt(w, wurf); }
      if (w.halten) {
        y += 0.2 * Math.sin(Math.PI * Math.min(1, tm / 0.32));
        hell = Math.exp(-tm * 3.2) * (wurf.krit ? 1.8 : 1);
        if (wurf.patzer) q.premultiply(qAchse(V(0, 1, 0), 0.1 * Math.sin(tm * 50) * Math.exp(-tm * 5)));
      } else {
        if (tm < 0.24) q.premultiply(qAchse(V(0, 1, 0), 0.16 * Math.sin(tm * 58) * (1 - tm / 0.24)));
        dunkel = zw(0.1, 0.5, tm);
        y -= 0.1 * dunkel; z -= 0.28 * dunkel; sc = 1 - 0.16 * dunkel;
        q.premultiply(qAchse(V(1, 0, 0), -0.1 * dunkel));
        if (!w.rauchGemacht && tm > 0.14) { w.rauchGemacht = true; this.rauch(w); }
      }
    }
    w.dunkel = dunkel > 0.5;
    // Aufsetzen: der tiefste Punkt der gedrehten Form liegt auf dem Brett
    const m = new T.Matrix4().makeRotationFromQuaternion(q).elements, innen = 0.5 - this.d.form.r;
    y += (innen * (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9])) + this.d.form.r - 0.5) * sc;
    w.obj.position.set(x, y - 0.5 * (1 - sc), z); w.obj.scale.setScalar(sc); w.dreh.quaternion.copy(q);
    w.schein.position.copy(this.kam.position).sub(w.obj.position).normalize().multiplyScalar(-0.75 / sc);
    this.toenen(w, dunkel, hell);
    const st = this.d.schein.staerke, flug = Math.min(1, t * 3);
    w.schein.material.opacity = Math.max(0, (st * flug * (1 + hell * 1.2) + (st ? 0 : hell * 0.45)) * (1 - dunkel));
    if (wurf.patzer && w.halten && tm > 0) w.schein.material.color.set('#ff3a2a');
    else if (wurf.krit && w.halten && tm > 0) w.schein.material.color.set('#ffd36e');
    else w.schein.material.color.set(st ? this.d.schein.farbe : this.d.akzent);
    // Dauernde Teilchen
    const p = this.p;
    if (t > 0.05 && !w.dunkel) {
      if (p.umgebung) { w.zuUmgebung += dt * p.umgebung.rate; while (w.zuUmgebung >= 1) { w.zuUmgebung--; this.teilchen(p.umgebung, w.obj.position, 'umgebung'); } }
      if (p.rauch) { w.zuRauch = (w.zuRauch || 0) + dt * p.rauch.rate; while (w.zuRauch >= 1) { w.zuRauch--; this.teilchen(p.rauch, w.obj.position, 'umgebung'); } }
    }
  }
  // Ein Teilchen nach Vorgabe o an Ort p
  teilchen(o, p, art, faktor = 1) {
    const R = Math.random, pick = a => a[Math.floor(R() * a.length)], lerp = (a, b) => a + (b - a) * R();
    const w = R() * Math.PI * 2, rad = art === 'umgebung' ? (o.aussen ?? 0.4) * (0.6 + R() * 0.5) : 0.1 + R() * 0.3;
    const pos = [p.x + Math.cos(w) * rad, art === 'umgebung' ? p.y + (R() - 0.3) * 0.6 : 0.06, p.z + Math.sin(w) * rad];
    const tempo = lerp(...o.tempo) * faktor, wr = R() * Math.PI * 2;
    const v = art === 'umgebung' ? [Math.cos(wr) * tempo * 0.4, tempo * Math.sign(o.auf || 1) + (o.auf || 0) * 0.2, Math.sin(wr) * tempo * 0.4]
      : [Math.cos(w) * tempo, tempo * (o.auf ?? 0.5) + R() * 0.3, Math.sin(w) * tempo];
    (o.normal ? this.norm : this.add).neu({ p: pos, v, t: 0, leben: lerp(...o.leben), gr: lerp(...o.gr), f: new T.Color(pick(o.farbe)),
      schwere: o.schwere || 0, zug: o.zug || 0.6, wachsen: o.wachsen || 0, wellen: o.wellen || 0, flackern: o.flackern, funkeln: o.funkeln, deckung: o.deckung, ph: R() * 10 });
  }
  aufprall(w, x, z, staerke) {
    const p = this.p, ort = V(x, 0.05, z);
    klang.wuerfel(staerke);
    if (p.aufprall) for (let i = 0; i < Math.round(p.aufprall.n * staerke); i++) this.teilchen(p.aufprall, ort, 'aufprall', 0.5 + staerke * 0.5);
    if (p.funken) for (let i = 0; i < Math.round(p.funken.n * staerke); i++) this.teilchen(p.funken, ort, 'aufprall');
    if (p.blitz) this.blitz = Math.max(this.blitz, staerke * 0.8);
  }
  rauch(w) {
    const o = { farbe: ['#4a4743', '#5a5650'], tempo: [0.2, 0.5], auf: 0.6, gr: [0.22, 0.36], wachsen: 1.6, leben: [0.6, 1], zug: 2, normal: 1, deckung: 0.55 };
    for (let i = 0; i < 9; i++) this.teilchen(o, V(w.obj.position.x, 0.4, w.obj.position.z), 'aufprall');
  }
  zaehlt(w, wurf) {
    const r = this.ringe.find(x => x.t > x.dauer) || this.ringe[0];
    r.t = 0; r.dauer = wurf.krit ? 0.8 : 0.6; r.gr = wurf.krit ? 2.6 : 1.9;
    r.m.position.set(w.ziel.x, 0.015, w.ziel.z); r.m.material.color.set(wurf.patzer ? '#ff4a3a' : wurf.krit ? '#ffd36e' : this.d.akzent);
    const o = { farbe: wurf.krit ? ['#ffe9a8', '#ffd36e'] : wurf.patzer ? ['#ff6a5a'] : [this.d.akzent, '#ffffff'], tempo: [0.5, 1.3], auf: 0.9, gr: [0.04, 0.08], leben: [0.4, 0.8], zug: 1.5 };
    for (let i = 0; i < (wurf.krit ? 22 : 10); i++) this.teilchen(o, V(w.ziel.x, 0.3, w.ziel.z), 'aufprall');
  }

  // Standbild eines Würfels (Vorschau in der Auswahl), als Daten-URL
  standbild(id) {
    this.designSetzen(id); this.groesse();
    const w = this.wuerfel[0] || this.wuerfelBauen();
    this.wuerfel.forEach((x, i) => { x.obj.visible = i === 0; });
    w.obj.position.set(0, 0.5, 0); w.obj.scale.setScalar(1);
    w.dreh.quaternion.copy(oben(5, 0.62)).premultiply(qAchse(V(1, 0, 0), 0.12));
    this.toenen(w, 0, 0.15); w.schein.material.opacity = this.d.schein.staerke * 0.9;
    this.glimm.intensity = this.d.licht.staerke; this.glimm.position.set(0, 0.35, 0.6);
    this.kam.aspect = 1; this.kameraFuer(2.5, 34, V(0, 0.5, 0));
    this.r.render(this.szene, this.kam);
    return this.c.toDataURL('image/png');
  }
  weg() { this.laeuft = false; this.r.dispose(); this.r.forceContextLoss?.(); }
}

// Vorschaubilder aller Designs (einmal erzeugt, danach aus dem Speicher)
let VORSCHAU = null;
export function vorschauBilder() {
  if (VORSCHAU) return VORSCHAU;
  VORSCHAU = {};
  try {
    const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:-9999px;top:0;width:160px;height:160px'; document.body.appendChild(c);
    const b = new Wuerfelbrett(c, null, { standbild: true });
    for (const d of DESIGNS) VORSCHAU[d.id] = b.standbild(d.id);
    b.weg(); c.remove();
  } catch { /* ohne WebGL keine Vorschau */ }
  return VORSCHAU;
}
