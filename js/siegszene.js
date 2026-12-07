// Sieg-Szene nach dem Gefecht: Die Bande steht auf einem Stück Schlachtfeld, das wie aus dem Boden geschnitten
// im Dunkel schwebt (Erdschichten an den Seiten, Wurzeln, Steine), wie der Block der Lore-Karte. Mond als kaltes
// Kantenlicht von hinten, ein Feuerkorb als warme Lichtinsel vorn, das Banner der Bande hinten, Nebel darunter.
// Die Schilder (HTML) hängen an den Füßen der Figuren. Ein Stufenaufstieg zeigt Blitz, Lichtsäule und Ring in der
// Farbe der Rubrik (gezeichneter Leucht-Stil der Zauber, Regie-Blatt spielmechanik/regie/sieg-szene.md).
import * as T from '../vendor/drei.js?v=2.13.1';
import { Figur, glanzSprite, geladen, istBereit } from './zeichnen.js?v=2.13.1';
import { zufall, mats, toterBaum, banner, feuerkorb } from './feld.js?v=2.13.1';
import { Zauber } from './zauber.js?v=2.13.1';

const V = (x, y, z) => new T.Vector3(x, y, z);
const TIEFE = 1.45;          // so weit reichen die Erdschichten nach unten
const ABSTAND = 1.2;         // Abstand der Figuren in der Reihe
const SITZ = 0.45;           // Sitzhöhe der Lager-Clips im Maß der Blender-Figur
const HALTUNG = ['Lager_Stehen', 'Lager_Wache', 'Lager_Stehen', 'Lager_Waermen', 'Lager_Wache', 'Lager_Stehen'];

// ---------- Rauschen und selbst gemalte Bilder ----------
function rauscher(saat) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(saat, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const glatt = (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return (h(ix, iy) * (1 - ux) + h(ix + 1, iy) * ux) * (1 - uy) + (h(ix, iy + 1) * (1 - ux) + h(ix + 1, iy + 1) * ux) * uy;
  };
  return (x, y, okt = 3) => { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < okt; i++) { s += glatt(x * f, y * f) * a; n += a; a *= 0.5; f *= 2.03; } return s / n; };
}
function bild(b, h, malen) {
  const c = document.createElement('canvas'); c.width = b; c.height = h; malen(c.getContext('2d'), b, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Erdschichten von oben nach unten: Humus mit Wurzeln, Lehm mit Kieseln, Ton, Geröll, Fels. Unten dunkler.
function schichtenBild() {
  return bild(1024, 512, (g, b, h) => {
    const n = rauscher(11), R = zufall(5);
    const SCH = [[0, '#231b14'], [0.13, '#3a2c20'], [0.42, '#57422a'], [0.66, '#463f35'], [0.84, '#2c2b28']];
    const img = g.createImageData(b, h), d = img.data;
    const farbe = SCH.map(([, c]) => new T.Color(c));
    for (let x = 0; x < b; x++) {
      // Grenzen wellen sich je Spalte (periodisch über die Breite, damit sich das Bild kacheln lässt)
      const u = x / b * 8;
      const grenzen = SCH.map(([v], i) => i ? v + (n(u + i * 3.1, i * 7.3, 3) - 0.5) * 0.09 : 0);
      for (let y = 0; y < h; y++) {
        const v = y / h; let k = 0; while (k + 1 < grenzen.length && v >= grenzen[k + 1]) k++;
        const c = farbe[k], kor = (n(x / 9, y / 9, 3) - 0.5) * 0.5 + (n(x / 2.5, y / 2.5, 1) - 0.5) * 0.25;
        const dunkel = 1 - Math.max(0, v - 0.55) * 1.35, streif = 1 - Math.max(0, n(x / 40, y / 400, 2) - 0.62) * 0.9;
        const s = Math.max(0, (1 + kor) * dunkel * streif), i = (y * b + x) * 4;
        d[i] = c.r * 255 * s; d[i + 1] = c.g * 255 * s; d[i + 2] = c.b * 255 * s; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // Kiesel und Steine im Lehm und Geröll
    for (let i = 0; i < 520; i++) {
      const y = h * (0.15 + R() * 0.8), x = R() * b, r = 1 + R() * (y > h * 0.6 ? 7 : 3.5), hell = 60 + R() * 70;
      g.fillStyle = `rgba(${hell + 10},${hell + 4},${hell - 6},${0.55 + R() * 0.4})`; g.beginPath(); g.ellipse(x, y, r * (1 + R()), r, R() * 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(x + r * 0.3, y + r * 0.45, r * (1 + R()) * 0.8, r * 0.5, 0, 0, Math.PI * 2); g.fill();
    }
    // Wurzeln im Humus
    g.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      let x = R() * b, y = R() * h * 0.08; g.strokeStyle = `rgba(${70 + R() * 30},${52 + R() * 20},${34},${0.5 + R() * 0.4})`; g.lineWidth = 0.8 + R() * 2.2; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (R() - 0.5) * 18; y += 4 + R() * 12; g.lineTo(x, y); }
      g.stroke();
    }
  });
}
// Schlamm oben: nass und trocken gefleckt, Spuren, Splitter
function schlammBild() {
  return bild(512, 512, (g, b, h) => {
    const n = rauscher(3), R = zufall(9), img = g.createImageData(b, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
      const u = x / b * 6, v = y / h * 6, nass = n(u * 0.7 + 10, v * 0.7, 3), fein = n(u * 5, v * 5, 2);
      const s = 0.75 + fein * 0.5 - Math.max(0, nass - 0.55) * 1.2, i = (y * b + x) * 4;
      d[i] = 74 * s; d[i + 1] = 63 * s; d[i + 2] = 50 * s; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 900; i++) { const x = R() * b, y = R() * h, r = 0.6 + R() * 2.2, l = 90 + R() * 70; g.fillStyle = `rgba(${l},${l - 8},${l - 20},${0.5 + R() * 0.4})`; g.fillRect(x, y, r, r * (0.6 + R())); }
    // Fußspuren: kleine dunkle Ovale in Paaren
    for (let i = 0; i < 40; i++) { const x = R() * b, y = R() * h, a = R() * Math.PI; g.fillStyle = 'rgba(20,15,10,.35)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + Math.cos(a) * s * 6, y + Math.sin(a) * s * 6, 4, 9, a, 0, Math.PI * 2); g.fill(); } }
  });
}
function weichBild(innen = 'rgba(255,255,255,1)') {
  return bild(128, 128, (g) => { const v = g.createRadialGradient(64, 64, 0, 64, 64, 64); v.addColorStop(0, innen); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 128, 128); });
}
function nebelBild(saat) {
  return bild(256, 256, (g) => {
    const R = zufall(saat);
    for (let i = 0; i < 46; i++) {
      const x = 128 + (R() - 0.5) * 150, y = 128 + (R() - 0.5) * 80, r = 30 + R() * 60, v = g.createRadialGradient(x, y, 0, x, y, r);
      v.addColorStop(0, `rgba(255,255,255,${0.1 + R() * 0.12})`); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 256, 256);
    }
  });
}
// Strahlenkranz für den Blitz: spitze Strahlen, harte Kanten
function strahlenBild() {
  return bild(256, 256, (g) => {
    const R = zufall(4); g.translate(128, 128); g.fillStyle = '#fff';
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * Math.PI * 2 + (R() - 0.5) * 0.1, l = 70 + R() * 56, w = 0.035 + R() * 0.04;
      g.beginPath(); g.moveTo(Math.cos(a - w) * 14, Math.sin(a - w) * 14); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + w) * 14, Math.sin(a + w) * 14); g.closePath(); g.fill();
    }
  });
}

// ---------- Farben des Aufstiegs ----------
// Aus der dunklen Bannerfarbe der Rubrik wird eine leuchtende; der Rand bekommt die Gegenfarbe (Teal oder Karmesin)
export function aufstiegFarben(hex) {
  const c = new T.Color(hex || '#7a6a4a'), hsl = {}; c.getHSL(hsl);
  const s = Math.max(0.45, Math.min(0.8, hsl.s + 0.35));
  const hell = new T.Color().setHSL(hsl.h, s, 0.6), band = new T.Color().setHSL(hsl.h, s, 0.74), kern = new T.Color().setHSL(hsl.h, 0.6, 0.93);
  const warm = hsl.h < 0.17 || hsl.h > 0.88;
  const x = f => '#' + f.getHexString();
  return { kern: x(kern), rand: x(hell), band: warm ? '#7fd8c4' : '#e0636b', funken: '#FFF4DA', rune: x(band), rauch: '#141819', licht: x(band), gegen: warm ? '#5fb3a3' : '#d2434b' };
}
// Der Moment selbst, für Sieg-Szene und Lager: Blitz auf der Figur mit Strahlenkranz, Lichtsäule, Ring über den Boden
export function aufstiegZeigen(zauber, f, P, { gross = 1, kurz = false } = {}) {
  const fuss = f.gruppe.position.clone(), g = f.rz?.groesse || 1, brust = fuss.clone().setY(fuss.y + 1.05 * g);
  f.blitzen(kurz ? 0.35 : 0.55, 1.1);
  zauber.blitz(brust, P, 0.9 * gross, { boden: fuss.y });
  zauber.saeule(fuss, P, kurz ? 1.0 : 1.6, { start: 0.04, hoch: 3.4 * gross, breit: 0.34 * gross, runen: true });
  zauber.welle(fuss, P, { start: 0.06, gross: 1.9 * gross, ringe: 2, staub: false });
  zauber.heilLicht(f, P, { start: 0.25, staerke: 1.5 });
  // Strahlenkranz: dreht sich auf, steht kurz, vergeht
  const X = strahlenX || (strahlenX = strahlenBild());
  const kranz = new T.Sprite(new T.SpriteMaterial({ map: X, color: P.kern, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
  const rand = new T.Sprite(new T.SpriteMaterial({ map: X, color: P.gegen, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
  kranz.renderOrder = rand.renderOrder = 9; zauber.szene.add(rand, kranz);
  zauber.teil(kurz ? 0.6 : 0.9, (t, dt, p) => {
    const e = 1 - (1 - Math.min(1, p * 3)) ** 3, a = (1 - p) ** 1.6;
    // 12 Bilder pro Sekunde: der Kranz springt in Schritten, wie gezeichnet
    const q = Math.floor(t * 12) / 12;
    kranz.position.copy(brust); rand.position.copy(brust).add(V(0.03, -0.02, -0.02));
    kranz.scale.setScalar((0.6 + 2.1 * e) * gross); rand.scale.setScalar((0.7 + 2.3 * e) * gross);
    kranz.material.rotation = q * 0.9; rand.material.rotation = -q * 0.6 + 0.12;
    kranz.material.opacity = 1.0 * a; rand.material.opacity = 0.55 * a;
  }, () => { kranz.removeFromParent(); rand.removeFromParent(); kranz.material.dispose(); rand.material.dispose(); });
}
let strahlenX = null;

// Bühne für die Zauber-Effekte (Kamera, Renderer, Blitzlicht, Termine)
export function effektBuehne(szene, kamera, r) {
  const termine = [], lichter = [];
  const b = {
    szene, kamera, r,
    blitzLicht(p, farbe, staerke, dauer) {
      const l = new T.PointLight(farbe, staerke * 2, 9, 1.6); l.position.copy(p); szene.add(l);
      lichter.push({ l, t: 0, dauer, staerke: staerke * 2 });
    },
    termin(t, fn) { termines(t, fn); },
    bewegen(dt) {
      for (let i = termine.length - 1; i >= 0; i--) { termine[i].t -= dt; if (termine[i].t <= 0) { const [x] = termine.splice(i, 1); x.fn(); } }
      for (let i = lichter.length - 1; i >= 0; i--) {
        const x = lichter[i]; x.t += dt; const p = x.t / x.dauer;
        if (p >= 1) { x.l.removeFromParent(); x.l.dispose?.(); lichter.splice(i, 1); } else x.l.intensity = x.staerke * (1 - p) ** 2;
      }
    },
    leeren() { termine.length = 0; for (const x of lichter) x.l.removeFromParent(); lichter.length = 0; },
  };
  const termines = (t, fn) => termine.push({ t, fn });
  return b;
}

// Der kurze Moment im Lager, wenn ein Weg oder Talent gewählt ist: in der Vitrine der Figur
export function vitrineAufstieg(v, P) {
  if (!v?.fig) return;
  if (!v.effekte) {
    const b = effektBuehne(v.szene, v.kam, v.r), z = new Zauber(b);
    v.effekte = { b, z }; v.vorRender = dt => { b.bewegen(dt); z.bewegen(dt); };
  }
  aufstiegZeigen(v.effekte.z, v.fig, P, { gross: 0.6, kurz: true });
}

// ---------- Der Block ----------
function erdblock(B, D, rnd) {
  const g = new T.Group(), n = rauscher(7), M = mats();
  // Höhe der Oberfläche: flache Buckel, zwei Radspuren, an der Bruchkante bröckelt es ab
  const kante = (x, z) => Math.min(B / 2 - Math.abs(x), D / 2 - Math.abs(z));
  const hoehe = (x, z) => {
    let y = (n(x * 0.55 + 3, z * 0.55 + 7, 3) - 0.5) * 0.2 + (n(x * 2.4, z * 2.4, 2) - 0.5) * 0.045;
    for (const s of [-0.75, 0.55]) y -= Math.exp(-(((z - s - x * 0.05) / 0.12) ** 2)) * 0.035;
    const k = kante(x, z); if (k < 0.25) y -= (0.25 - k) * (0.25 + n(x * 3, z * 3, 2) * 0.5);
    return y;
  };
  const SX = Math.round(B * 10), SZ = Math.round(D * 10);
  const top = new T.PlaneGeometry(B, D, SX, SZ); top.rotateX(-Math.PI / 2);
  const p = top.attributes.position, farbe = new Float32Array(p.count * 3), uv = top.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); p.setY(i, hoehe(x, z));
    const nass = n(x * 0.8 + 20, z * 0.8, 3), v = 0.78 + n(x * 1.7, z * 1.7, 2) * 0.35 - Math.max(0, nass - 0.56) * 1.1;
    farbe.set([v, v * 0.97, v * 0.93], i * 3);
    uv.setXY(i, x / 2.2, z / 2.2);
  }
  top.setAttribute('color', new T.BufferAttribute(farbe, 3)); top.computeVertexNormals();
  const schlamm = schlammBild(); schlamm.wrapS = schlamm.wrapT = T.RepeatWrapping;
  const oben = new T.Mesh(top, new T.MeshStandardMaterial({ map: schlamm, vertexColors: true, roughness: 0.93, metalness: 0 }));
  oben.receiveShadow = true; g.add(oben);

  // Seiten: entlang des Randes nach unten, unten ausgefranst, leicht gewölbt
  const schichten = schichtenBild(); schichten.wrapS = T.RepeatWrapping;
  const pos = [], uvs = [], idx = [], ZEILEN = 7;
  const rand = [];
  for (let i = 0; i <= SX; i++) rand.push([-B / 2 + B * i / SX, D / 2, 0, 1]);
  for (let i = 1; i <= SZ; i++) rand.push([B / 2, D / 2 - D * i / SZ, 1, 0]);
  for (let i = 1; i <= SX; i++) rand.push([B / 2 - B * i / SX, -D / 2, 0, -1]);
  for (let i = 1; i < SZ; i++) rand.push([-B / 2, -D / 2 + D * i / SZ, -1, 0]);
  rand.push(rand[0]);
  let s = 0;
  rand.forEach(([x, z, nx, nz], k) => {
    if (k) { const [px, pz] = rand[k - 1]; s += Math.hypot(x - px, z - pz); }
    const yo = hoehe(x, z), unten = -TIEFE * (0.8 + n(s * 1.3, 4, 3) * 0.45);
    for (let j = 0; j <= ZEILEN; j++) {
      const v = j / ZEILEN, y = yo + (unten - yo) * v;
      const bauch = (n(s * 2.1, v * 3.3 + 9, 3) - 0.5) * 0.09 * Math.sin(Math.PI * Math.min(1, v * 1.2)) - v * v * 0.08;
      pos.push(x + nx * bauch, y, z + nz * bauch); uvs.push(s / 3.2, 1 - v * 0.98);
    }
  });
  for (let k = 0; k < rand.length - 1; k++) for (let j = 0; j < ZEILEN; j++) {
    const a = k * (ZEILEN + 1) + j, b = a + 1, c = a + ZEILEN + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const seite = new T.BufferGeometry();
  seite.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); seite.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); seite.setIndex(idx); seite.computeVertexNormals();
  const seiten = new T.Mesh(seite, new T.MeshStandardMaterial({ map: schichten, roughness: 1, metalness: 0, side: T.DoubleSide }));
  seiten.receiveShadow = true; seiten.castShadow = true; g.add(seiten);

  // Steine oben und aus der Wand ragend
  const steinGeo = new T.DodecahedronGeometry(1, 0), mt = [], wand = [];
  const ms = (x, y, z, s, sy = s) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rnd() * 3, rnd() * 3, rnd() * 3)), V(s * (0.8 + rnd() * 0.5), sy, s * (0.8 + rnd() * 0.5)));
  for (let i = 0; i < 70; i++) { const x = (rnd() - 0.5) * B * 0.96, z = (rnd() - 0.5) * D * 0.96, s = 0.02 + rnd() ** 2 * 0.1; mt.push(ms(x, hoehe(x, z) + s * 0.2, z, s, s * 0.6)); }
  for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * B * 0.98, y = -0.15 - rnd() * TIEFE * 0.75, s = 0.04 + rnd() * 0.09; wand.push(ms(x, y, D / 2 + 0.01, s, s * 0.8)); }
  const steinMat = new T.MeshStandardMaterial({ color: '#5c5952', roughness: 0.9, flatShading: true });
  for (const liste of [mt, wand]) { const im = new T.InstancedMesh(steinGeo, steinMat, liste.length); liste.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; g.add(im); }

  // Wurzeln hängen vorn aus der Kante
  const wurzelMat = new T.MeshStandardMaterial({ color: '#3b2b1d', roughness: 1 });
  for (let i = 0; i < 14; i++) {
    const x = (rnd() - 0.5) * B * 0.95, z0 = D / 2 + 0.005, y0 = hoehe(x, D / 2 - 0.02) - 0.05 - rnd() * 0.15, l = 0.25 + rnd() * 0.7;
    const pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(V(x + Math.sin(t * 3 + i) * 0.05, y0 - t * l, z0 + Math.sin(t * Math.PI) * 0.06 + t * 0.03)); }
    const w = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 10, 0.006 + rnd() * 0.012, 4), wurzelMat); w.castShadow = true; g.add(w);
  }
  // Pfützen: dunkel und glatt, spiegeln das Mondlicht
  const pfMat = new T.MeshStandardMaterial({ color: '#0b0f11', roughness: 0.06, metalness: 0.2 });
  for (const [x, z, r] of [[-B * 0.33, D * 0.28, 0.32], [B * 0.24, D * 0.32, 0.24], [B * 0.08, -D * 0.3, 0.38]]) {
    const geo = new T.CircleGeometry(r, 18), q = geo.attributes.position;
    for (let i = 1; i < q.count; i++) { const f = 0.7 + n(q.getX(i) * 4 + x, q.getY(i) * 4 + z, 2) * 0.6; q.setXY(i, q.getX(i) * f, q.getY(i) * f * 0.7); }
    const m = new T.Mesh(geo, pfMat); m.rotation.x = -Math.PI / 2; m.position.set(x, hoehe(x, z) + 0.012, z); m.receiveShadow = true; g.add(m);
  }
  // Trockene Grasbüschel am Rand und hinten
  const halm = new T.ConeGeometry(0.008, 0.26, 3); halm.translate(0, 0.13, 0);
  const grasMat = new T.MeshStandardMaterial({ color: '#4a4632', roughness: 1 }), gras = [];
  for (let i = 0; i < 70; i++) {
    const hinten = rnd() < 0.55, x = (rnd() - 0.5) * B * 0.96, z = hinten ? -D / 2 + rnd() * D * 0.3 : (rnd() < 0.5 ? -1 : 1) * (D / 2 - rnd() * 0.25);
    if (!hinten && Math.abs(x) < B * 0.38 && z > 0) continue;
    for (let k = 0; k < 9; k++) { const a = rnd() * Math.PI * 2, r = rnd() * 0.08, xx = x + Math.cos(a) * r, zz = z + Math.sin(a) * r; gras.push(new T.Matrix4().compose(V(xx, hoehe(xx, zz), zz), new T.Quaternion().setFromEuler(new T.Euler((rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7)), V(1, 0.6 + rnd() * 0.9, 1))); }
  }
  const gi = new T.InstancedMesh(halm, grasMat, gras.length); gras.forEach((m, i) => gi.setMatrixAt(i, m)); gi.castShadow = true; g.add(gi);
  g.userData.hoehe = hoehe;
  void M;
  return g;
}

// Grabzeichen für Gefallene: schiefer Pfahl, ein Streifen Tuch in der Farbe der Bande, eine Kerze am Fuß
function grabzeichen(farbe, rnd) {
  const M = mats(), g = new T.Group();
  const pfahl = new T.Mesh(new T.BoxGeometry(0.07, 1.15, 0.06), M.holz); pfahl.position.y = 0.5; pfahl.castShadow = true;
  const quer = new T.Mesh(new T.BoxGeometry(0.42, 0.06, 0.05), M.holz); quer.position.set(0, 0.86, 0); quer.rotation.z = (rnd() - 0.5) * 0.3; quer.castShadow = true;
  const tuchGeo = new T.PlaneGeometry(0.12, 0.55, 2, 6), q = tuchGeo.attributes.position;
  for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setZ(i, Math.sin(y * 9) * 0.02); if (y < -0.2) q.setY(i, y + Math.abs(Math.sin(q.getX(i) * 40)) * 0.06); }
  tuchGeo.computeVertexNormals();
  const tuch = new T.Mesh(tuchGeo, new T.MeshStandardMaterial({ color: farbe, roughness: 0.95, side: T.DoubleSide })); tuch.position.set(0.12, 0.58, 0.04); tuch.rotation.z = 0.08; tuch.castShadow = true;
  const neig = new T.Group(); neig.add(pfahl, quer, tuch); neig.rotation.set((rnd() - 0.5) * 0.15, (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.25); g.add(neig);
  // Erdhügel davor
  const huegel = new T.Mesh(new T.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshStandardMaterial({ color: '#3a2e22', roughness: 1 }));
  huegel.scale.set(0.55, 0.16, 0.95); huegel.position.set(0, -0.02, 0.45); huegel.receiveShadow = huegel.castShadow = true; g.add(huegel);
  const kerze = new T.Mesh(new T.CylinderGeometry(0.025, 0.028, 0.12, 8), new T.MeshStandardMaterial({ color: '#d8cdb2', roughness: 0.7 })); kerze.position.set(-0.16, 0.06, 0.12);
  const flamme = glanzSprite('#ffb35a', 0.2, 0.95); flamme.position.set(-0.16, 0.15, 0.12);
  const l = new T.PointLight('#ff9a4a', 1.6, 2.6, 1.8); l.position.set(-0.16, 0.22, 0.14);
  g.add(kerze, flamme, l); g.userData.flamme = flamme; g.userData.licht = l;
  return g;
}

export class SiegSzene {
  constructor(canvas) {
    this.c = canvas;
    this.r = new T.WebGLRenderer({ canvas, antialias: true });
    this.r.outputColorSpace = T.SRGBColorSpace; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.3;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap;
    const s = this.szene = new T.Scene();
    s.background = new T.Color('#080b0c'); s.fog = new T.FogExp2('#0a0e0f', 0.045);
    s.environment = new T.PMREMGenerator(this.r).fromScene(new T.RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.2;
    s.add(new T.HemisphereLight('#4f5d66', '#17130f', 0.75));
    // Mond von hinten links oben: kaltes Kantenlicht mit Schatten nach vorn
    const mond = this.mond = new T.DirectionalLight('#a4bad4', 2.6); mond.position.set(-5, 8, -9); mond.castShadow = true; mond.shadow.mapSize.set(2048, 2048);
    Object.assign(mond.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 30 }); mond.shadow.bias = -0.0006; mond.shadow.normalBias = 0.02; s.add(mond);
    const vorn = new T.DirectionalLight('#d2c8b4', 0.7); vorn.position.set(2, 5, 10); s.add(vorn);
    // Lichtkegel von oben auf die Figur, die gerade dran ist
    this.kegel = new T.SpotLight('#f2e6c8', 0, 12, 0.3, 0.65, 1.2); this.kegel.position.set(0, 7, 1.5); s.add(this.kegel, this.kegel.target);
    this.kam = new T.PerspectiveCamera(30, 1, 0.1, 80);
    this.figuren = []; this.zeit = 0; this.laeuft = false; this.weg = false;
    this.maus = { x: 0, y: 0, sx: 0, sy: 0 }; this.auftritt = 0; this.fokusK = null; this.fokusW = 0;
    this.buehne = effektBuehne(s, this.kam, this.r);
    this.zauber = new Zauber(this.buehne);
    this.aufMaus = e => { this.maus.x = e.clientX / innerWidth * 2 - 1; this.maus.y = e.clientY / innerHeight * 2 - 1; };
    addEventListener('pointermove', this.aufMaus, { passive: true });
  }
  // figuren: [{ id, ausr, wund, tot }], farbe: Bannerfarbe der Bande
  setzen({ figuren, unter, farbe }) {
    const s = this.szene, rnd = zufall(4242), n = figuren.length;
    this.breite = Math.max(6.2, (n - 1) * ABSTAND + 3.4); this.tiefe = 3.6; this.n = n;
    const block = this.block = erdblock(this.breite, this.tiefe, rnd); s.add(block);
    const H = block.userData.hoehe; this.hoehe = H;
    // Schatten und Glimmen unter dem schwebenden Block, Nebel zieht darunter durch
    const weich = weichBild();
    const unterSchein = new T.Mesh(new T.PlaneGeometry(this.breite * 1.8, this.tiefe * 2.6), new T.MeshBasicMaterial({ map: weich, color: '#0d1513', transparent: true, opacity: 0.9, depthWrite: false }));
    unterSchein.rotation.x = -Math.PI / 2; unterSchein.position.y = -TIEFE - 0.6; s.add(unterSchein);
    this.nebel = [];
    for (let i = 0; i < 12; i++) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: nebelBild(i + 3), color: i % 3 ? '#4d6662' : '#5e6f73', transparent: true, opacity: 0.0, depthWrite: false, fog: false }));
      const unten = i < 7;
      sp.position.set((rnd() - 0.5) * this.breite * 1.6, unten ? -TIEFE * (0.3 + rnd() * 0.6) : 0.4 + rnd() * 1.6, unten ? (rnd() - 0.3) * this.tiefe * 1.4 : -this.tiefe * (0.6 + rnd() * 1.2));
      sp.scale.set(4 + rnd() * 4, 1.6 + rnd() * 1.4, 1); sp.userData = { v: (rnd() - 0.5) * 0.12, a: unten ? 0.34 : 0.16, x0: sp.position.x };
      s.add(sp); this.nebel.push(sp);
    }
    // Mond im Dunst hinter dem Banner
    const mondSchein = new T.Sprite(new T.SpriteMaterial({ map: weich, color: '#6f8790', transparent: true, opacity: 0.32, depthWrite: false, fog: false }));
    mondSchein.position.set(-this.breite * 0.32, 5.2, -12); mondSchein.scale.setScalar(9); s.add(mondSchein);
    // Staub im Mondlicht
    const STAUB = 260, sp = new Float32Array(STAUB * 3);
    for (let i = 0; i < STAUB; i++) sp.set([(rnd() - 0.5) * this.breite * 1.3, rnd() * 3.4, (rnd() - 0.5) * this.tiefe * 1.6], i * 3);
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    this.staub = new T.Points(sg, new T.PointsMaterial({ map: weich, color: '#c9d4cf', size: 0.035, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending }));
    s.add(this.staub);

    // Banner der Bande hinten, ein toter Baum, schiefe Pfähle, Feuerkorb vorn links
    const bMat = new T.MeshStandardMaterial({ color: farbe || '#7a2a22', roughness: 0.95, side: T.DoubleSide });
    const bx = -ABSTAND * 0.5, bz = -this.tiefe * 0.4;
    const ban = banner(bx, bz, bMat, rnd); ban.position.y = H(bx, bz) - 0.05; ban.traverse(o => { if (o.isMesh) o.castShadow = true; }); s.add(ban); this.banner = ban;
    const tx = this.breite * 0.38, tz = -this.tiefe * 0.38;
    const baum = toterBaum(tx, tz, 3.6, rnd); baum.position.y = H(tx, tz) - 0.05; baum.castShadow = true; s.add(baum);
    const M = mats();
    for (const [x, z, h, a] of [[this.breite * 0.12, -this.tiefe * 0.42, 1.1, 0.2], [this.breite * 0.2, -this.tiefe * 0.4, 0.8, -0.3], [-this.breite * 0.44, -this.tiefe * 0.1, 0.9, 0.35]]) {
      const pf = new T.Mesh(new T.CylinderGeometry(0.03, 0.045, h, 5), M.holz); pf.position.set(x, H(x, z) + h * 0.45, z); pf.rotation.set(0.1, 0, a); pf.castShadow = true; s.add(pf);
    }
    const kx = -this.breite / 2 + 0.75, kz = this.tiefe / 2 - 0.65;
    this.korb = feuerkorb(kx, H(kx, kz), kz, true); this.korb.userData.licht.intensity = 9; this.korb.userData.licht.distance = 9; s.add(this.korb);

    // Figuren in einem flachen Bogen, die Mitte etwas vorn
    const plaetze = figuren.map((_, i) => { const x = (i - (n - 1) / 2) * ABSTAND; return V(x, 0, 0.15 - Math.abs(x) * 0.14); });
    this.plaetze = plaetze.map(p => p.setY(H(p.x, p.z)));
    const erde = new T.MeshStandardMaterial({ color: '#4a4236', roughness: 1 });
    const bauen = () => {
      if (this.weg) return;
      figuren.forEach((m, i) => {
        const p = this.plaetze[i];
        if (m.tot) {
          const gz = grabzeichen(farbe || '#5a2a22', rnd); gz.position.copy(p); gz.rotation.y = -p.x * 0.08; s.add(gz);
          this.figuren.push({ tot: true, gz, p }); return;
        }
        const f = new Figur({ id: m.id, ausr: m.ausr || {}, unter, team: 'a' }, erde);
        f.sockel.visible = false; f.ring.visible = false; f.obj.position.y = 0;
        f.obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
        f.gruppe.position.copy(p);
        f.blick = Math.atan2(-p.x * 0.18, 1); f.obj.rotation.y = f.blick;
        const wund = m.wund && f.aktion('Lager_Verwundet');
        const halt = wund ? 'Lager_Verwundet' : HALTUNG[i % HALTUNG.length];
        if (f.aktion(halt)) f.spiele(halt); else if (f.aktion('Lager_Stehen')) f.spiele('Lager_Stehen');
        let stamm = null;
        if (wund) {
          f.gruppe.updateMatrixWorld(true);
          const innen = f.obj.getObjectByName('neuerKoerper')?.children[0], ws = innen ? innen.getWorldScale(new T.Vector3()).y : 1;
          const quer = V(Math.cos(f.blick), 0, -Math.sin(f.blick)), r = 0.17, mitte = p.clone().setY(p.y + SITZ * ws - r);
          const geo = new T.CylinderGeometry(r, r * 1.05, 1.3, 9); geo.rotateZ(Math.PI / 2);
          stamm = new T.Mesh(geo, M.holz); stamm.position.copy(mitte); stamm.rotation.y = f.blick; stamm.castShadow = stamm.receiveShadow = true; void quer; s.add(stamm);
        }
        f.mixer.update(i * 0.7);
        s.add(f.gruppe);
        this.figuren.push({ f, p, stamm });
      });
      this.bereit = true;
      this.beiBereit?.();
    };
    if (istBereit()) bauen(); else geladen.then(bauen);
  }
  // Die Figur k ist dran: Lichtkegel von oben, null = alle gleich
  fokus(k) { this.fokusK = k; }
  // Stufenaufstieg der Figur k
  aufstieg(k, P, opt = {}) {
    const e = this.figuren[k]; if (!e?.f) return;
    aufstiegZeigen(this.zauber, e.f, P, opt);
  }
  // Wo die Füße der Figur k auf dem Bild liegen (für die Schilder), in CSS-Pixeln des Canvas
  fussPunkt(k) {
    const p = this.plaetze?.[k]; if (!p) return null;
    const b = this.c.clientWidth, h = this.c.clientHeight, v = p.clone().add(V(0, -0.02, 0.32)).project(this.kam);
    return { x: (v.x + 1) / 2 * b, y: (1 - v.y) / 2 * h };
  }
  // Abstand zweier Figuren auf dem Bild (für die Breite der Schilder)
  pixelAbstand() {
    if (!this.plaetze || this.plaetze.length < 2) return 300;
    const a = this.fussPunkt(0), b = this.fussPunkt(1); return Math.abs(b.x - a.x);
  }
  start() { if (this.laeuft) return; this.laeuft = true; let alt = performance.now(); const tick = t => { if (!this.laeuft) return; this.bild(Math.min(0.1, (t - alt) / 1000)); alt = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  stopp() { this.laeuft = false; }
  // Platz für Kopf und Fußleiste: die Füße sollen bei fussY (Anteil der Höhe) liegen, die Reihe höchstens breitAnteil breit sein
  rahmen({ fussY = 0.62, breitAnteil = 0.86, hoehePx = 0.4 } = {}) { this.rahmenWerte = { fussY, breitAnteil, hoehePx }; }
  bild(dt) {
    const b = this.c.clientWidth, h = this.c.clientHeight;
    if (!b || !h || !this.c.offsetParent || this.weg) return;
    const dpr = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(3.6e6 / (b * h)));
    if (this.c.width !== Math.round(b * dpr) || this.c.height !== Math.round(h * dpr)) { this.r.setPixelRatio(dpr); this.r.setSize(b, h, false); }
    this.zeit += dt; this.auftritt = Math.min(1, this.auftritt + dt / 2.4);
    const M = this.maus, k = Math.min(1, dt * 2.5); M.sx += (M.x - M.sx) * k; M.sy += (M.y - M.sy) * k;
    // Kamera: Reihe der Figuren passt in die Breite, Figuren höchstens hoehePx der Bildhöhe groß
    const R = this.rahmenWerte || { fussY: 0.62, breitAnteil: 0.86, hoehePx: 0.4 };
    const asp = b / h, tan = Math.tan(T.MathUtils.degToRad(this.kam.fov / 2));
    const reihe = Math.max(ABSTAND * 2.2, (this.n - 1) * ABSTAND + ABSTAND * 1.15);
    const ppmBreit = b * R.breitAnteil / reihe, ppmHoch = h * R.hoehePx / 1.85, ppm = Math.min(ppmBreit, ppmHoch);
    const e = 1 - (1 - this.auftritt) ** 3;
    const abst = h / (2 * tan * ppm) * (1.14 - 0.14 * e);
    const richt = V(M.sx * 0.08, 0.36 + (1 - e) * 0.12 - M.sy * 0.03, 1).normalize();
    const ziel = V(M.sx * 0.12, 0.9, 0.1);
    this.kam.aspect = asp; this.kam.position.copy(ziel).addScaledVector(richt, abst); this.kam.lookAt(ziel);
    this.kam.clearViewOffset(); this.kam.updateProjectionMatrix(); this.kam.updateMatrixWorld();
    const fuss = V(0, this.plaetze?.[Math.floor((this.n - 1) / 2)]?.y ?? 0, 0.15).project(this.kam), fy = (1 - fuss.y) / 2 * h;
    this.kam.setViewOffset(b, h, 0, fy - h * R.fussY, b, h);
    // Feuer, Kerzen, Nebel, Staub
    this.korb.traverse(o => { if (o.userData.flamme) o.scale.y = 0.85 + Math.sin(this.zeit * 9 + o.rotation.y * 3) * 0.2; });
    this.korb.userData.licht.intensity = 9 * (0.88 + Math.sin(this.zeit * 11.7) * 0.07 + Math.sin(this.zeit * 4.3) * 0.05);
    for (const sp of this.nebel) { sp.position.x = sp.userData.x0 + Math.sin(this.zeit * sp.userData.v + sp.userData.x0) * 1.2; sp.material.opacity = sp.userData.a * e; }
    const sp = this.staub.geometry.attributes.position;
    for (let i = 0; i < sp.count; i++) { let y = sp.getY(i) - dt * 0.05; if (y < 0) y = 3.4; sp.setY(i, y); sp.setX(i, sp.getX(i) + Math.sin(this.zeit * 0.4 + i) * dt * 0.03); }
    sp.needsUpdate = true;
    // Lichtkegel folgt der Figur, die dran ist; die anderen treten etwas zurück
    this.fokusW += ((this.fokusK != null ? 1 : 0) - this.fokusW) * Math.min(1, dt * 4);
    const fz = this.fokusK != null ? this.plaetze?.[this.fokusK] : null;
    if (fz) { this.kegel.target.position.lerp(fz, Math.min(1, dt * 8)); this.kegel.position.set(this.kegel.target.position.x, 7, this.kegel.target.position.z + 1.2); }
    this.kegel.intensity = 38 * this.fokusW;
    this.mond.intensity = 2.6 * (1 - 0.25 * this.fokusW);
    for (const e2 of this.figuren) {
      if (e2.f) e2.f.update(dt);
      else if (e2.gz) { const fl = e2.gz.userData; fl.flamme.scale.setScalar(0.2 * (0.9 + Math.sin(this.zeit * 13 + e2.p.x) * 0.1)); fl.licht.intensity = 1.6 * (0.85 + Math.sin(this.zeit * 9.1 + e2.p.x) * 0.15); }
    }
    this.buehne.bewegen(dt); this.zauber.bewegen(dt);
    this.r.render(this.szene, this.kam);
    this.nachBild?.();
  }
  entsorgen() {
    this.weg = true; this.laeuft = false;
    removeEventListener('pointermove', this.aufMaus);
    for (const e of this.figuren) e.f?.entsorgen();
    this.zauber.leeren(); this.buehne.leeren();
    // Geteilte Materialien (Holz, Glut, Glanz) gehören auch dem Gefecht und dem Lager: nicht entsorgen.
    // Mit dem Renderer geht sein Kontext und damit alles, was auf der Grafikkarte lag.
    this.r.dispose(); this.r.forceContextLoss?.();
  }
}
