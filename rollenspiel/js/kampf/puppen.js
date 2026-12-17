// Übungspuppen: Holzpfahl auf einem Kreuzfuß, Rumpf aus Sackleinen mit Seilbändern, Querholz als Arme, Kopf als Sack
// mit roter Zielmarke. Sie stehen fest, wippen bei Treffern nach und leuchten kurz auf. Kopftreffer zählen als Krit.
import * as T from 'drei';
import { R } from '../physik.js?v=n0.113';
import { AKTIV } from './elemente.js?v=n0.113';
import { Verkohlen } from './verkohlen.js?v=n0.113';

export function leinenTextur(grund = '#a08d66') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = grund; g.fillRect(0, 0, 128, 128);
  // Webmuster
  for (let i = 0; i < 128; i += 2) {
    g.fillStyle = `rgba(60,45,25,${0.08 + Math.random() * 0.08})`; g.fillRect(i, 0, 1, 128);
    g.fillStyle = `rgba(255,240,200,${0.04 + Math.random() * 0.05})`; g.fillRect(0, i, 128, 1);
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(50,35,20,${Math.random() * 0.12})`; g.fillRect(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 14, 2 + Math.random() * 5); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
export function kopfTextur(leinen, marke = '#9e1c26') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.drawImage(leinen.image, 0, 0, 256, 128);
  // Zielmarke vorn (Mitte der Textur liegt bei der Kugel vorn, wenn u = 0,25 nach vorn zeigt)
  g.strokeStyle = marke; g.lineWidth = 7; g.lineCap = 'round';
  const x = 64, y = 62;
  g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(x - 9, y - 9); g.lineTo(x + 9, y + 9); g.moveTo(x + 9, y - 9); g.lineTo(x - 9, y + 9); g.stroke();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

// Leinen und Kopf auf einer Textur: oben der Kopf (256×128), unten das Leinen (gestreckt). Die Teile bekommen ihre v-Koordinate
// in die jeweilige Hälfte gelegt (zusammen(..., { atlas: true })), so reicht ein Material für Rumpf, Wickel und Kopf.
function stoffAtlas(leinen, kopf) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.drawImage(kopf.image, 0, 0, 256, 128);
  g.drawImage(leinen.image, 0, 128, 256, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; return t;
}
// Teile ({ geo, mat, Lage }) zu einer Geometrie: farben = Materialfarbe als Vertex-Farbe, atlas = v in die Hälfte des Stoff-Atlas
const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
export function zusammen(teile, { farben = false, atlas = false } = {}) {
  const geos = teile.map(t => {
    const g = t.geo;
    g.applyMatrix4(_m4.compose(_p.set(t.px, t.py, t.pz), _q.setFromEuler(_e.set(t.rx, t.ry, t.rz)), _s.set(t.sx, t.sy, t.sz)));
    if (farben) {
      const n = g.attributes.position.count, c = t.mat.color, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new T.BufferAttribute(a, 3));
    }
    if (atlas) {
      const uv = g.attributes.uv, oben = t.mat === 'kopf';
      for (let i = 0; i < uv.count; i++) uv.setY(i, (oben ? 0.5 : 0) + uv.getY(i) * 0.5);
    }
    return g;
  });
  const g = T.mergeGeometries(geos, false);
  for (const x of geos) x.dispose();
  g.computeBoundingSphere();
  return g;
}

export class Puppen {
  constructor(szene, welt) {
    this.szene = szene; this.welt = welt;
    this.liste = [];
    this.handles = new Map();   // Collider-Handle → { puppe, teil: 'rumpf' | 'kopf' }
    const leinen = leinenTextur();
    this.mat = {
      holz: new T.MeshStandardMaterial({ color: '#6a5034', roughness: 0.85 }),
      holzDunkel: new T.MeshStandardMaterial({ color: '#4a3826', roughness: 0.9 }),
      seil: new T.MeshStandardMaterial({ color: '#6e5c40', roughness: 1 }),
      leinen, kopfTex: kopfTextur(leinen),
    };
  }

  // Puppe an x, z; blick: wohin sie schaut (Winkel um die Hochachse)
  // Leistung (Messlauf 15.12.): die Teile einer Puppe sind zu drei Netzen zusammengelegt (Fuß, Holz mit Seilen in Vertex-Farben,
  // Leinen mit Kopf auf einer gemeinsamen Textur). Vorher 12 Netze je Puppe, mit Schatten 24 Zeichenaufrufe; bei zehn Puppen
  // war das über die Hälfte aller Aufrufe eines Bildes.
  setzen(x, z, blick = 0, y = 0) {
    const m = this.mat;
    m.stoff ||= stoffAtlas(m.leinen, m.kopfTex);
    const wurzel = new T.Group(); wurzel.position.set(x, y, z); wurzel.rotation.y = blick;
    const teil = (geo, mat, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => ({ geo, mat, px, py, pz, rx, ry, rz, sx, sy, sz });
    // Fuß: zwei gekreuzte Balken
    const fuss = [0, Math.PI / 2].map(r => teil(new T.BoxGeometry(0.9, 0.1, 0.12), m.holzDunkel, 0, 0.05, 0, 0, r));
    // Alles ab dem Pfahl wippt um den Fußpunkt
    const wipp = new T.Group(); wurzel.add(wipp);
    const holz = [teil(new T.CylinderGeometry(0.055, 0.065, 1.75, 10), m.holz, 0, 0.875)];
    // Rumpf: gebauchter Sack
    const profil = [];
    for (let i = 0; i <= 10; i++) { const u = i / 10; profil.push(new T.Vector2(0.17 + Math.sin(u * Math.PI) * 0.1 - u * 0.02, u * 0.74)); }
    const stoff = [teil(new T.LatheGeometry(profil, 20), 'leinen', 0, 0.9)];
    for (const h of [0.08, 0.37, 0.66]) {
      const r = 0.17 + Math.sin((h / 0.74) * Math.PI) * 0.1 - (h / 0.74) * 0.02;
      holz.push(teil(new T.TorusGeometry(r + 0.005, 0.012, 6, 24), m.seil, 0, 0.9 + h, 0, Math.PI / 2));
    }
    // Arme: Querholz mit umwickelten Enden
    holz.push(teil(new T.CylinderGeometry(0.04, 0.04, 1.1, 8), m.holz, 0, 1.5, 0, 0, 0, Math.PI / 2));
    for (const s of [-1, 1]) stoff.push(teil(new T.CylinderGeometry(0.06, 0.06, 0.16, 10), 'leinen', s * 0.47, 1.5, 0, 0, 0, Math.PI / 2));
    // Kopf
    stoff.push(teil(new T.SphereGeometry(0.15, 20, 14), 'kopf', 0, 1.83, 0, 0, 0, 0, 1, 1.1, 1));
    holz.push(teil(new T.TorusGeometry(0.07, 0.014, 6, 16), m.seil, 0, 1.68, 0, Math.PI / 2));
    const fussNetz = new T.Mesh(zusammen(fuss), m.holzDunkel); wurzel.add(fussNetz);
    const holzNetz = new T.Mesh(zusammen(holz, { farben: true }), m.holzBunt ||= new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.92 })); wipp.add(holzNetz);
    const stoffMat = new T.MeshStandardMaterial({ map: m.stoff, roughness: 1, emissive: '#000000' });
    const stoffNetz = new T.Mesh(zusammen(stoff, { atlas: true }), stoffMat); wipp.add(stoffNetz);
    for (const o of [fussNetz, holzNetz, stoffNetz]) { o.castShadow = true; o.receiveShadow = true; }
    this.szene.add(wurzel);

    // Physik: Rumpf als Kapsel, Kopf als Kugel, Pfahl als dünner Zylinder (alles fest)
    const welt = this.welt;
    const c = desc => welt.createCollider(desc);
    const rumpfC = c(R.ColliderDesc.capsule(0.2, 0.26).setTranslation(x, y + 1.27, z));
    const kopfC = c(R.ColliderDesc.ball(0.17).setTranslation(x, y + 1.83, z));
    const pfahlC = c(R.ColliderDesc.cylinder(0.45, 0.07).setTranslation(x, y + 0.45, z));
    // Brand-Spuren (E1): eigene Material-Kopien je Puppe; Leinen und Kopf leuchten beim Treffer in der Kante des Elements
    const verkohlen = new Verkohlen(wurzel);
    const puppe = { gruppe: this, wurzel, wipp, verkohlen, ruhe: 0, mats: [stoffNetz.material], p: new T.Vector3(x, y, z), kipp: new T.Vector2(), kippV: new T.Vector2(), leuchten: 0, summe: 0, letzte: [] };
    this.handles.set(rumpfC.handle, { puppe, teil: 'rumpf' });
    this.handles.set(kopfC.handle, { puppe, teil: 'kopf' });
    this.handles.set(pfahlC.handle, { puppe, teil: 'rumpf' });
    puppe.rumpf = new T.Vector3(x, y + 1.27, z); puppe.kopf = new T.Vector3(x, y + 1.83, z);
    puppe.collider = [[rumpfC, 1.27], [kopfC, 1.83], [pfahlC, 0.45]];
    this.liste.push(puppe);
    return puppe;
  }

  // Treffer: Stoß in Richtung (waagrecht), Stärke 0..1
  stoss(puppe, richtung, staerke = 0.5, leuchten = 1) {
    puppe.kippV.x += richtung.x * staerke * 6;
    puppe.kippV.y += richtung.z * staerke * 6;
    puppe.leuchten = Math.max(puppe.leuchten, (0.6 + staerke * 0.4) * leuchten);
  }

  // Schießbahn: hin und her auf der Linie (u 0…1), an den Enden kurz weich abbremsen; Collider fahren mit
  fahren(p, dt) {
    const b = p.bahn, L = Math.max(0.1, b.bis - b.von);
    const rand = Math.min(b.u, 1 - b.u) * L, v = b.tempo * Math.min(1, 0.35 + rand / 1.5);
    b.u += b.r * v * dt / L;
    if (b.u >= 1) { b.u = 1; b.r = -1; } else if (b.u <= 0) { b.u = 0; b.r = 1; }
    const x = b.von + L * b.u;
    p.wurzel.position.x = x; p.p.x = x; p.rumpf.x = x; p.kopf.x = x;
    for (const [c, h] of p.collider) c.setTranslation({ x, y: p.p.y + h, z: p.p.z });
  }

  // Nächste Puppe in einem Bogen vor einem Punkt (für Nahkampf): Abstand bis reichweite, Winkel bis halb
  imBogen(p, blick, reichweite, halb = 1.0) {
    const fx = Math.sin(blick), fz = Math.cos(blick);
    const treffer = [];
    for (const pu of this.liste) {
      const dx = pu.p.x - p.x, dz = pu.p.z - p.z, d = Math.hypot(dx, dz);
      if (d > reichweite + 0.3 || Math.abs(pu.p.y - p.y) > 1.5) continue;
      const w = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / Math.max(0.01, d))));
      if (w <= halb || d < 0.6) treffer.push({ puppe: pu, d });
    }
    return treffer.sort((a, b) => a.d - b.d);
  }

  bild(dt) {
    for (const p of this.liste) {
      if (p.bahn && dt > 0) this.fahren(p, dt);
      // Verkohlen: läuft in Welt-Zeit; 20 s nach dem letzten Brand wird die Puppe in 4 s wieder hell (Übungsplatz bleibt lesbar)
      if (p.verkohlen && dt > 0) {
        p.verkohlen.schritt(dt);
        p.ruhe = p.verkohlen.brennt > 0 ? 0 : p.ruhe + dt;
        if (p.ruhe > 20 && p.verkohlen.kohle.value > 0) p.verkohlen.kohle.value = Math.max(0, p.verkohlen.kohle.value - dt * 0.22);
      }
      // Feder mit Dämpfung: wippt nach und kommt zur Ruhe
      p.kippV.addScaledVector(p.kipp, -dt * 90);
      p.kippV.multiplyScalar(Math.max(0, 1 - dt * 5));
      p.kipp.addScaledVector(p.kippV, dt);
      p.kipp.clampLength(0, 0.35);
      // Kippachse senkrecht zur Stoßrichtung, in Weltlage (die Wurzel ist gedreht)
      const r = p.wurzel.rotation.y, kx = p.kipp.x * Math.cos(r) - p.kipp.y * Math.sin(r), kz = p.kipp.x * Math.sin(r) + p.kipp.y * Math.cos(r);
      p.wipp.rotation.set(kz, 0, -kx);
      p.leuchten = Math.max(0, p.leuchten - dt * 4);
      const l = p.leuchten * p.leuchten;
      const [er, eg, eb] = AKTIV.trefferRGB;
      for (const m of p.mats) m.emissive.setRGB(l * er, l * eg, l * eb);   // Kante des Elements beim Treffer
    }
  }
}
