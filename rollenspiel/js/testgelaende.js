// Das Testgelände: graues Schachbrett wie eine Entwickler-Karte. Ebene Fläche, ein Hügel, ein Steilhang, Kisten,
// Rampen, eine Wand für die Kamera, eine Laufbahn mit Metermarken und ein kleiner Parkour mit Treppe, Lücken,
// Balken, Säulen und Turm. Jede Fläche bekommt ihren festen Körper in der Physik.
import * as T from 'drei';
import { schachMaterial } from './grafik.js?v=n0.2';
import { festerQuader, festeSaeule, festesNetz, Plattform } from './physik.js?v=n0.2';

export const START = new T.Vector3(0, 0, 6);
export const START_BLICK = 0; // Kamera schaut nach -Z, zum Parkour

export function gelaendeBauen(szene, welt) {
  const boden = schachMaterial('#eeeeee', '#bdbdbd', 1);
  const block = schachMaterial('#dedede', '#9c9c9c', 1);
  const huegelMat = schachMaterial('#e6e6e6', '#ababab', 2);
  const gruppe = new T.Group();
  szene.add(gruppe);

  const netz = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; gruppe.add(m); return m; };

  // Quader mit Unterkante auf y0 (Standard 0): x, z = Mitte, b/t = Breite (x) und Tiefe (z), h = Höhe
  const quader = (x, z, b, h, t, { y0 = 0, drehY = 0, mat = block } = {}) => {
    const m = netz(new T.BoxGeometry(b, h, t), mat);
    m.position.set(x, y0 + h / 2, z);
    m.rotation.y = drehY;
    m.updateMatrixWorld();
    festerQuader(welt, m.position, { x: b / 2, y: h / 2, z: t / 2 }, m.quaternion);
    return m;
  };

  // ---------- Boden ----------
  const flaeche = netz(new T.PlaneGeometry(400, 400), boden);
  flaeche.rotation.x = -Math.PI / 2;
  flaeche.castShadow = false;
  festerQuader(welt, { x: 0, y: -0.5, z: 0 }, { x: 200, y: 0.5, z: 200 });

  // ---------- Hügel (sanft, begehbar) und Steilhang (zu steil zum Hochlaufen) ----------
  huegel(-38, 22, 26, 7);
  huegel(-30, -26, 8, 7);
  function huegel(cx, cz, R, H) {
    const ringe = 36, teile = 96, pos = [], idx = [];
    const hoehe = r => H * (Math.cos(Math.PI * Math.min(r / R, 1)) + 1) / 2 - (r >= R ? 0.06 : 0);
    pos.push(cx, hoehe(0), cz);
    for (let i = 1; i <= ringe; i++) {
      const r = R * i / ringe;
      for (let j = 0; j < teile; j++) { const a = j / teile * Math.PI * 2; pos.push(cx + Math.cos(a) * r, hoehe(r), cz + Math.sin(a) * r); }
    }
    for (let j = 0; j < teile; j++) idx.push(0, 1 + (j + 1) % teile, 1 + j);
    for (let i = 1; i < ringe; i++) {
      const a0 = 1 + (i - 1) * teile, a1 = 1 + i * teile;
      for (let j = 0; j < teile; j++) {
        const j1 = (j + 1) % teile;
        idx.push(a0 + j, a0 + j1, a1 + j, a0 + j1, a1 + j1, a1 + j);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    netz(geo, huegelMat);
    festesNetz(welt, geo);
  }

  // ---------- Kisten nahe am Start: wie hoch komme ich? (bis 1,5 m mit einem Sprung, darüber mit Doppelsprung) ----------
  [[0.5, '0,5 m'], [1.0, '1 m'], [1.5, '1,5 m'], [2.0, '2 m']].forEach(([h, t], i) => {
    const x = -7 - i * 3.2;
    quader(x, 6, 2, h, 2);
    schild(t, x, 7.6, 0);
  });
  [[2.5, '2,5 m'], [3.0, '3 m']].forEach(([h, t], i) => {
    const x = -7 - i * 3.2;
    quader(x, 10.5, 2, h, 2);
    schild(t + ' (Doppelsprung)', x, 12.1, 0);
  });

  // ---------- Rampen: 20°, 35° (noch begehbar), 50° (zu steil) ----------
  [[20, '20°'], [35, '35°'], [50, '50°']].forEach(([grad, t], i) => {
    const w = grad * Math.PI / 180, laenge = 9, x = 14 + i * 5;
    const m = netz(new T.BoxGeometry(3.4, 0.4, laenge), block);
    const h = Math.sin(w) * laenge / 2;
    m.position.set(x, h - 0.2 * Math.cos(w), 12);
    m.rotation.x = w;
    m.updateMatrixWorld();
    festerQuader(welt, m.position, { x: 1.7, y: 0.2, z: laenge / 2 }, m.quaternion);
    // Plattform oben, damit man von der flachen Rampe aus weiterkommt
    const oben = Math.sin(w) * laenge;
    if (grad < 50) quader(x, 12 - Math.cos(w) * laenge / 2 - 1.5, 3.4, oben, 3);
    schild(t, x, 12 + Math.cos(w) * laenge / 2 + 1.2, 0);
  });

  // ---------- Wand für die Kamera (Rücken an die Wand, Kamera darf nicht hindurch) ----------
  quader(30, -6, 0.6, 3.5, 22);
  quader(26, -17, 8, 3.5, 0.6);

  // ---------- Laufbahn mit Metermarken (für Tempo und Sprungweite) ----------
  for (let m = 0; m <= 50; m += 5) {
    const strich = new T.Mesh(new T.PlaneGeometry(3, m % 10 === 0 ? 0.12 : 0.06), new T.MeshBasicMaterial({ color: m % 10 === 0 ? '#9e1c26' : '#555' }));
    strich.rotation.x = -Math.PI / 2;
    strich.position.set(-3, 0.012, 2 + m);
    gruppe.add(strich);
    if (m % 10 === 0) schild(m + ' m', -5.6, 2 + m, Math.PI / 2, true);
  }

  // ---------- Parkour ----------
  // Treppe hoch auf 1,5 m (Stufen 25 cm), dann Plattformen mit Lücken von 1,5 bis 3,5 m
  for (let i = 0; i < 6; i++) quader(6, -4 - i * 0.45, 3, 0.25 * (i + 1), 0.45);
  let z = -4 - 6 * 0.45 - 1.25;
  quader(6, z, 3, 1.5, 2.5);
  schild('Treppe 25 cm', 8.4, -4.8, 0);
  z -= 1.25;
  for (const luecke of [1.5, 2, 2.5, 3, 3.5]) {
    schild(String(luecke).replace('.', ',') + ' m', 6, z - luecke / 2, 0, true, 0.01);
    z -= luecke + 1;
    quader(6, z, 2, 1.5, 2);
    z -= 1;
  }
  // Balken (30 cm breit) auf 1,5 m Höhe
  quader(6, z - 4, 0.3, 1.5, 8);
  schild('Balken 30 cm', 7.4, z - 1, 0);
  z -= 8;
  quader(6, z - 1, 2.4, 1.5, 2);
  z -= 2;
  // Säulen, jede 60 cm höher
  const saeulen = [[6, 2.1], [8.2, 2.7], [10.4, 3.3], [12.6, 3.9], [14.8, 4.5]];
  saeulen.forEach(([x, h], i) => {
    const zz = z - 2 - (i % 2) * 1.6;
    const m = netz(new T.CylinderGeometry(0.55, 0.55, h, 28), block);
    m.position.set(x, h / 2, zz);
    festeSaeule(welt, m.position, h / 2, 0.55);
  });
  // Turm mit Fahne
  quader(18.6, z - 2.6, 4, 5, 4);
  schild('Turm 5 m', 18.6, z - 0.2, 0);
  const stange = netz(new T.CylinderGeometry(0.04, 0.04, 2.4, 8), new T.MeshStandardMaterial({ color: '#555' }));
  stange.position.set(19.8, 6.2, z - 3.8);
  const fahne = netz(new T.PlaneGeometry(1.1, 0.7), new T.MeshStandardMaterial({ color: '#9e1c26', side: T.DoubleSide }));
  fahne.position.set(20.35, 7.0, z - 3.8);

  // ---------- Fahrende Plattform zwischen zwei Blöcken und ein Aufzug ----------
  const plattformen = [];
  const fahrMat = schachMaterial('#e9dcc8', '#b39a78', 1);
  quader(40, 2, 3, 2, 3);
  quader(40, -16, 3, 2, 3);
  schild('fahrende Plattform', 42.2, 3.6, 0);
  plattform({ x: 40, y: 1.8, z: -2.2 }, { x: 40, y: 1.8, z: -11.8 }, { x: 1.4, y: 0.2, z: 1.4 }, 4.5);
  quader(46, -16, 3, 6, 3);
  plattform({ x: 46, y: 0.2, z: -12.6 }, { x: 46, y: 5.8, z: -12.6 }, { x: 1.3, y: 0.2, z: 1.3 }, 3.5);
  schild('Aufzug 6 m', 48.2, -11, 0);
  function plattform(a, e, halb, dauer) {
    const pl = new Plattform(welt, a, e, halb, dauer);
    pl.netz = netz(new T.BoxGeometry(halb.x * 2, halb.y * 2, halb.z * 2), fahrMat);
    pl.netz.position.set(a.x, a.y, a.z);
    plattformen.push(pl);
  }

  // ---------- Mauer mit Tor und niedrige Deckung (zum Prüfen von Schüssen und Sichtlinien) ----------
  const mauer = schachMaterial('#d9d6d0', '#8f8c86', 1);
  quader(-26.6, -14, 10.8, 4, 0.8, { mat: mauer });
  quader(-11.4, -14, 15.2, 4, 0.8, { mat: mauer });
  quader(-19, -14, 4.4, 0.8, 0.8, { y0: 3.2, mat: mauer });
  schild('Tor', -19, -12.8, 0);
  quader(-12, -21, 4, 1, 0.5, { mat: mauer });
  quader(-5, -23, 4, 1.4, 0.5, { mat: mauer });
  schild('Deckung 1 m', -12, -19.8, 0);

  // ---------- Schilder ----------
  function schild(text, x, zz, drehY, liegend = false, hoch = 0) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = liegend ? 'rgba(0,0,0,0)' : '#2b2d2c';
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = liegend ? '#2b2d2c' : '#f2f0ea';
    g.font = '600 64px Figtree, system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 68);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: liegend, toneMapped: false });
    const m = new T.Mesh(new T.PlaneGeometry(2, 0.5), mat);
    if (liegend) { m.rotation.set(-Math.PI / 2, 0, drehY); m.position.set(x, 0.015 + hoch, zz); }
    else {
      m.position.set(x, 1.1, zz); m.rotation.y = drehY;
      const pfahl = new T.Mesh(new T.BoxGeometry(0.06, 0.85, 0.06), new T.MeshStandardMaterial({ color: '#444' }));
      pfahl.position.set(x, 0.42, zz); gruppe.add(pfahl);
      const rueck = m.clone(); rueck.rotation.y = drehY + Math.PI; gruppe.add(rueck);
    }
    gruppe.add(m);
  }

  gruppe.updateMatrixWorld(true);
  return { gruppe, plattformen };
}
