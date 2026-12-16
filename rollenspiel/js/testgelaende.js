// Das Testgelände: graues Schachbrett wie eine Entwickler-Karte. Ebene Fläche, ein Hügel, ein Steilhang, Kisten,
// Rampen, eine Wand für die Kamera, eine Laufbahn mit Metermarken und ein Parkour in acht Abschnitten (Treppe, Lücken,
// Balken, Säulen, Turm, weiter Sprung, fahrende Plattform, Ziel) mit Kontrollpunkten und Zeit. Jede Fläche hat ihren festen Körper.
import * as T from 'drei';
import { schachMaterial } from './grafik.js?v=n0.111';
import { festerQuader, festerBoden, festeSaeule, festesNetz, Plattform } from './physik.js?v=n0.111';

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
  festerBoden(welt, 0);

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

  // ---------- Parkour: Start am Bogen, acht Abschnitte, Kontrollpunkte, Ziel mit Fahne ----------
  const plattformen = [];
  const fahrMat = schachMaterial('#e9dcc8', '#b39a78', 0.7, { lokal: true });   // Muster fährt mit
  const parkour = { kontrollpunkte: [], startZ: -3.2, x: 6 };
  const X = 6;
  // Kontrollpunkt: schmale Säule mit leuchtendem Kopf; Berühren merkt den Punkt (R bringt dorthin zurück)
  const kpMat = new T.MeshStandardMaterial({ color: '#3a3a3a', roughness: 0.6 });
  const kpKopf = new T.MeshBasicMaterial({ color: '#9e1c26' });
  function kp(x, y, zz, name) {
    const s1 = netz(new T.CylinderGeometry(0.06, 0.06, 1.3, 10), kpMat); s1.position.set(x, y + 0.65, zz);
    const k = new T.Mesh(new T.OctahedronGeometry(0.16), kpKopf.clone()); k.position.set(x, y + 1.45, zz); gruppe.add(k);
    parkour.kontrollpunkte.push({ p: new T.Vector3(x, y, zz), blick: Math.PI, name, kopf: k });
  }
  // Startbogen
  for (const sx of [-2.1, 2.1]) quader(X + sx, -3.2, 0.3, 3.2, 0.3);
  quader(X, -3.2, 4.5, 0.5, 0.3, { y0: 3.2 });
  schild('Parkour · Start', X, -2.8, 0, false, 1.9);

  // 1 Treppe: 6 Stufen à 25 cm
  let z = -4;
  for (let i = 0; i < 6; i++) quader(X, z - 0.225 - i * 0.45, 3, 0.25 * (i + 1), 0.45);
  z -= 6 * 0.45;
  quader(X, z - 1.5, 3, 1.5, 3);
  z -= 3;
  // 2 Lücken: 2 und 3 m mit einem Sprung, 4 m mit Anlauf, 5,5 m mit Doppelsprung
  for (const [l, txt] of [[2, '2 m'], [3, '3 m'], [4, '4 m · rennen'], [5.5, '5,5 m · Doppelsprung']]) {
    schild(txt, X, z - l / 2, 0, true, 0.01);
    z -= l;
    quader(X, z - 1.2, 2.4, 1.5, 2.4);
    z -= 2.4;
  }
  kp(X + 0.8, 1.5, z + 1.6, 'Lücken');
  // 3 Balken: 8 m gerade, dann Zickzack (je 6 m, 30°)
  quader(X, z - 4, 0.3, 1.5, 8);
  schild('Balken 30 cm', X + 1.4, z - 1, 0, false, 0);
  z -= 8;
  quader(X, z - 0.5, 1, 1.5, 1); z -= 1;
  const balken = (x0, z0, l, w) => { const dx = Math.sin(w), dz = -Math.cos(w); quader(x0 + dx * l / 2, z0 + dz * l / 2, 0.3, 1.5, l, { drehY: -w }); return [x0 + dx * l, z0 + dz * l]; };
  let [bx, bz] = balken(X, z, 6, Math.PI / 6);
  quader(bx, bz - 0.5, 1, 1.5, 1);
  [bx, bz] = balken(bx, bz - 1, 6, -Math.PI / 6);
  z = bz;
  quader(X, z - 1.5, 3, 1.5, 3);
  kp(X + 0.9, 1.5, z - 1.5, 'Balken');
  z -= 3;
  // 4 Säulen: jede 90 cm höher, bis 6 m
  const saeulenMat = block;
  [2.4, 3.3, 4.2, 5.1, 6.0].forEach((h, i) => {
    const sx = X + (i % 2 ? 1.2 : -1.2), sz = z - 1.6 - i * 2.5;
    const m = netz(new T.CylinderGeometry(0.6, 0.6, h, 28), saeulenMat);
    m.position.set(sx, h / 2, sz);
    festeSaeule(welt, m.position, h / 2, 0.6);
  });
  schild('Säulen · je 90 cm höher', X + 3, z - 1, 0);
  z -= 1.6 + 4 * 2.5 + 0.6;
  // 5 Turm 8,5 m: vom letzten Säulenkopf mit Doppelsprung oder an der Kante hochziehen
  z -= 1.3;
  quader(X, z - 2, 4, 8.5, 4);
  schild('Turm 8,5 m · Doppelsprung oder Kante', X + 2.9, z + 0.4, 0);
  kp(X + 1.2, 8.5, z - 2.8, 'Turm');
  z -= 4;
  // 6 Weiter Sprung nach unten: 6 m Lücke auf eine Plattform in 7 m Höhe (rennen und Doppelsprung)
  schild('6 m · rennen + Doppelsprung', X, z - 3, 0, true, 0.01);
  z -= 6;
  quader(X, z - 1.5, 3, 7, 3);
  z -= 3;
  // 7 Fahrende Plattform über 12 m (warten, aufspringen, mitfahren)
  plattform({ x: X, y: 6.8, z: z - 1.6 }, { x: X, y: 6.8, z: z - 12.4 }, { x: 1.4, y: 0.2, z: 1.4 }, 4);
  schild('mitfahren', X, z - 7, 0, true, 0.01);
  z -= 14;
  // 8 Ziel
  quader(X, z - 2, 4, 7, 4);
  parkour.ziel = new T.Vector3(X, 7, z - 2);
  const stange = netz(new T.CylinderGeometry(0.05, 0.05, 2.6, 8), new T.MeshStandardMaterial({ color: '#555' }));
  stange.position.set(X + 1.2, 8.3, z - 2.8);
  const fahne = netz(new T.PlaneGeometry(1.2, 0.75), new T.MeshStandardMaterial({ color: '#9e1c26', side: T.DoubleSide }));
  fahne.position.set(X + 1.82, 9.2, z - 2.8);
  schild('Ziel', X - 1.2, z - 0.4, 0, false, 7);
  // Abstieg: Treppe an der Seite des Ziels hinunter
  for (let i = 0; i < 27; i++) quader(X - 2.6 - 0.3, z - 3.6 + i * 0.5, 1.6, 7 - 0.25 * (i + 1), 0.5);

  // ---------- Fahrende Plattform zwischen zwei Blöcken und ein Aufzug ----------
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
      m.position.set(x, 1.1 + hoch, zz); m.rotation.y = drehY;
      const pfahl = new T.Mesh(new T.BoxGeometry(0.06, 0.85, 0.06), new T.MeshStandardMaterial({ color: '#444' }));
      pfahl.position.set(x, 0.42 + hoch, zz); gruppe.add(pfahl);
      const rueck = m.clone(); rueck.rotation.y = drehY + Math.PI; gruppe.add(rueck);
    }
    gruppe.add(m);
  }

  // ---------- Übungsplatz: Plätze der Puppen (aufgestellt in start.js) und Schilder ----------
  // x, z, Blickrichtung (π: Vorderseite zum Start), Schilder liegen am Boden und sind vom Start aus lesbar
  const puppen = [];
  for (const x of [12, 15, 18]) puppen.push([x, 30, Math.PI]);
  schild('Nahkampf', 15, 32.4, Math.PI, true, 0.01);
  // Fernkampf: Schusslinie, Puppen in 10, 25 und 40 m
  const linie = new T.Mesh(new T.PlaneGeometry(8, 0.12), new T.MeshBasicMaterial({ color: '#9e1c26' }));
  linie.rotation.x = -Math.PI / 2; linie.position.set(4, 0.012, 26); gruppe.add(linie);
  schild('Schusslinie', 4, 25.2, Math.PI, true, 0.01);
  [[2.5, 36, '10 m'], [5.5, 51, '25 m'], [3.5, 66, '40 m']].forEach(([x, zz, t]) => { puppen.push([x, zz, Math.PI]); schild(t, x, zz - 1.6, Math.PI, true, 0.01); });
  // Gruppe für Flächenschaden (Wuchtschlag, Feuerball)
  for (const [x, zz] of [[24, 34], [25.5, 35.1], [23, 35.7], [24.8, 36.8]]) puppen.push([x, zz, Math.PI]);
  schild('Gruppe · Fläche', 24, 38.8, Math.PI, true, 0.01);
  // Schießbahn (Wunsch 09.12.): Puppen fahren auf Führungslinien quer zur Schusslinie hin und her, 15, 30 und 45 m weit,
  // je weiter, desto schneller. Vierter Eintrag = Bahn { von, bis (x), tempo m/s }, start.js gibt sie an die Puppen.
  for (const [zz, t, tempo, von] of [[41, '15 m · fährt', 2, 0.2], [56, '30 m · fährt', 3, 0.55], [71, '45 m · fährt', 4, 0.85]]) {
    const bahn = { von: -4, bis: 12, tempo, start: von };
    const lin = new T.Mesh(new T.PlaneGeometry(bahn.bis - bahn.von + 1, 0.08), new T.MeshBasicMaterial({ color: '#9e1c26' }));
    lin.rotation.x = -Math.PI / 2; lin.position.set((bahn.von + bahn.bis) / 2, 0.012, zz); gruppe.add(lin);
    for (const x of [bahn.von - 0.5, bahn.bis + 0.5]) { const e = new T.Mesh(new T.PlaneGeometry(0.08, 0.7), lin.material); e.rotation.x = -Math.PI / 2; e.position.set(x, 0.012, zz); gruppe.add(e); }
    puppen.push([bahn.von + (bahn.bis - bahn.von) * von, zz, Math.PI, bahn]);
    schild(t, bahn.bis + 2.6, zz - 0.6, Math.PI, true, 0.01);
  }
  // Hinter Deckung: Sichtlinie prüfen
  puppen.push([-12, -22.4, 0], [-19, -20, 0]);

  // ---------- Kampfplatz für den Testkampf: roter Kreis, Betreten startet die erste Welle ----------
  const kampfplatz = { mitte: new T.Vector3(-16, 0, 50), radius: 9 };
  {
    const m = kampfplatz.mitte, r = kampfplatz.radius;
    const kreis = new T.Mesh(new T.RingGeometry(r - 0.09, r + 0.09, 128), new T.MeshBasicMaterial({ color: '#9e1c26' }));
    kreis.rotation.x = -Math.PI / 2; kreis.position.set(m.x, 0.014, m.z); gruppe.add(kreis);
    const innen = new T.Mesh(new T.RingGeometry(r - 0.5, r - 0.42, 128), new T.MeshBasicMaterial({ color: '#9e1c26', transparent: true, opacity: 0.45 }));
    innen.rotation.x = -Math.PI / 2; innen.position.set(m.x, 0.013, m.z); gruppe.add(innen);
    schild('Testkampf', m.x, m.z - r - 1.4, Math.PI, true, 0.01);
    schild('Testkampf', m.x + 2.2, m.z - r - 2.2, Math.PI);
    kampfplatz.eingang = new T.Vector3(m.x, 0, m.z - r - 2.6);
  }

  gruppe.updateMatrixWorld(true);
  return { gruppe, plattformen, parkour, puppen, kampfplatz };
}
