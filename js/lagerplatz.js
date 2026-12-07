// Der Lagerplatz: die eigene Bande rund ums Feuer, daneben der Wagen des Händlers.
// Jeder Kämpfer steht auf seinem Platz, freie Plätze zeigen ein Plus zum Anwerben. Fährt der Zeiger über den Wagen
// oder einen Kämpfer, bekommt er einen Umriss im Irrlicht-Grün; ein Klick öffnet den Händler oder die Ausrüstung.
import * as T from '../vendor/drei.js?v=2.12.0';
import { Figur, glanzSprite, geladen, istBereit } from './zeichnen.js?v=2.12.0';
import { zufall, mats, toterBaum, ruine, banner, feuerkorb } from './feld.js?v=2.12.0';
import { glut } from './ruestung.js?v=2.12.0';
import { statischBacken } from './backen.js?v=2.12.0';

// Plätze im Halbkreis hinter dem Feuer: die ersten in der Mitte, dann nach außen. 7 und 8 nur für ältere Spielstände.
const WINKEL = [-15, 15, -43, 43, -70, 70, -97, 97];
const RADIUS = 2.5;
function platzPos(i) {
  const w = WINKEL[i] * Math.PI / 180, r = RADIUS + (i >= 6 ? 0.35 : 0);
  return new T.Vector3(Math.sin(w) * r, 0, -Math.cos(w) * r);
}
// Wohin die Kämpfer schauen: zwischen Feuer und Betrachter
const BLICK_ZIEL = new T.Vector3(0.2, 0, 2.2);
// Haltungen am Feuer, sobald es dafür eigene Animationen gibt (sonst die gewohnte Grundhaltung). Sitzen nur auf den
// Plätzen mit Baumstamm; die Figur rückt dann auf den Stamm.
const HALTUNG = ['Lager_Waermen', 'Lager_Stehen', 'Lager_Sitzen', 'Lager_Sitzen', 'Lager_Lehnen', 'Lager_Wache', 'Lager_Stehen', 'Lager_Stehen'];
const SITZPLAETZE = new Set([2, 3]);  // hier sitzt man auf einem Stamm (sonst nur Verwundete)
const SITZ = 0.45;                    // Sitzhöhe der Lager-Clips im Maß der Blender-Figur
const WAGEN_POS = new T.Vector3(4.35, 0, -3.0), WAGEN_DREH = -0.32, WAGEN_GROESSE = 1.15;
const GRUEN = new T.Vector3(0xcd / 255, 0xd6 / 255, 0x9c / 255);

const V = (x, y, z) => new T.Vector3(x, y, z);
function teil(geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = null) {
  const m = new T.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r);
  if (s != null) Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
  m.castShadow = m.receiveShadow = true; return m;
}
// Stab von a nach b
function stab(a, b, r, mat, seiten = 6) {
  const d = b.clone().sub(a), l = d.length();
  const m = new T.Mesh(new T.CylinderGeometry(r, r, l, seiten), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  m.castShadow = m.receiveShadow = true; return m;
}
const st = (farbe, rau = 0.9, metall = 0, extra = {}) => new T.MeshStandardMaterial({ color: farbe, roughness: rau, metalness: metall, flatShading: true, ...extra });

let M = null;
function material() {
  if (M) return M;
  M = {
    rot: st('#5e2b22', 0.8), rotDunkel: st('#3f1d18', 0.85), ocker: st('#a07a36', 0.7), messing: st('#b8954f', 0.38, 0.8),
    holz: st('#4b3a2b', 0.9), holzHell: st('#6a5440', 0.9), holzDunkel: st('#2c231c', 0.95), verkohlt: st('#1b1714', 1),
    dach: st('#2b2723', 0.95, 0, { side: T.DoubleSide }), eisen: st('#3a3835', 0.5, 0.75), speiche: st('#7a4526', 0.8),
    innen: st('#140f0c', 1), plane: st('#6b6252', 1, 0, { side: T.DoubleSide }), planeDunkel: st('#3b352d', 1, 0, { side: T.DoubleSide }),
    seil: st('#8a7a5e', 1), stein: st('#5a5750', 0.95), steinHell: st('#6d6961', 0.95), knochen: st('#c9bfa9', 0.8),
    flasche: [st('#2f5a46', 0.25), st('#6b3a1e', 0.25), st('#3b4c63', 0.25), st('#7a6a3a', 0.3)],
    buch: [st('#5a2320'), st('#2c3b2a'), st('#3a2c4a'), st('#6a5230')],
    sack: st('#625a4b', 1), erde: st('#3a3229', 1),
  };
  return M;
}

// ---------- Boden ----------
const rauschen = new T.ImprovedNoise();
const n2 = (x, z) => rauschen.noise(x, 0.37, z);
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function bodenHoehe(x, z) {
  const r = Math.hypot(x - 0.6, z + 0.8);
  return glatt(8, 22, r) * (0.9 + n2(x * 0.07, z * 0.07) * 2.2) + n2(x * 0.6, z * 0.6) * 0.05 * glatt(3.5, 6, r);
}
function boden() {
  const geo = new T.PlaneGeometry(80, 80, 160, 160); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, farben = new Float32Array(p.count * 3);
  const erde = new T.Color('#3b342b'), gras = new T.Color('#3c4130'), grasHell = new T.Color('#4a4a36'), asche = new T.Color('#191614'), getreten = new T.Color('#4a4034'), c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, bodenHoehe(x, z));
    const r = Math.hypot(x, z), g = n2(x * 0.35, z * 0.35), f = n2(x * 2.1, z * 2.1);
    c.copy(erde).lerp(gras, glatt(-0.15, 0.25, g)).lerp(grasHell, glatt(0.25, 0.5, f) * 0.5);
    c.lerp(getreten, (1 - glatt(2.6, 4.2, r)) * 0.75);                       // festgetretener Kreis ums Feuer
    const w = Math.hypot(x - WAGEN_POS.x, z - WAGEN_POS.z);
    c.lerp(getreten, (1 - glatt(1.5, 3.2, w)) * 0.6);                        // um den Wagen
    c.lerp(asche, 1 - glatt(0.55, 1.25, r + f * 0.15));                      // Asche am Feuer
    c.multiplyScalar(0.9 + f * 0.12);
    farben.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(farben, 3));
  geo.computeVertexNormals();
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.receiveShadow = true;
  return m;
}
// Gras, Steine und Kiesel, nicht auf dem Platz ums Feuer und nicht unter dem Wagen
function bewuchs(rnd) {
  const g = new T.Group(), mt = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  const frei = (x, z) => Math.hypot(x, z) > 3.7 && Math.hypot(x - WAGEN_POS.x, z - WAGEN_POS.z) > 2.6;
  const halm = new T.ConeGeometry(0.035, 0.32, 3); halm.translate(0, 0.16, 0);
  const halme = [];
  for (let i = 0; i < 520; i++) {
    const w = rnd() * Math.PI * 2, r = 3.6 + Math.pow(rnd(), 0.8) * 17, x = Math.cos(w) * r + 0.6, z = Math.sin(w) * r - 1.5;
    if (!frei(x, z) || n2(x * 0.35, z * 0.35) < -0.2) continue;
    for (let k = 0; k < 5; k++) {
      const hx = x + (rnd() - 0.5) * 0.25, hz = z + (rnd() - 0.5) * 0.25;
      q.setFromEuler(e.set((rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7));
      halme.push(mt.clone().compose(V(hx, bodenHoehe(hx, hz) - 0.02, hz), q, V(1, 0.6 + rnd() * 0.9, 1)));
    }
  }
  const im = new T.InstancedMesh(halm, st('#55553c', 1), halme.length); halme.forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; g.add(im);
  const steinG = new T.DodecahedronGeometry(0.12, 0), steine = [];
  for (let i = 0; i < 140; i++) {
    const w = rnd() * Math.PI * 2, r = 1.6 + Math.pow(rnd(), 0.7) * 16, x = Math.cos(w) * r + 0.6, z = Math.sin(w) * r - 1.2;
    if (Math.hypot(x - WAGEN_POS.x, z - WAGEN_POS.z) < 2.2) continue;
    const s = 0.25 + rnd() * (r > 5 ? 1.2 : 0.5);
    q.setFromEuler(e.set(rnd() * 3, rnd() * 3, rnd() * 3));
    steine.push(mt.clone().compose(V(x, bodenHoehe(x, z) + 0.02, z), q, V(s, s * (0.5 + rnd() * 0.4), s)));
  }
  const is = new T.InstancedMesh(steinG, mats().stein, steine.length); steine.forEach((m, i) => is.setMatrixAt(i, m)); is.castShadow = is.receiveShadow = true; g.add(is);
  return g;
}

// ---------- Feuer ----------
function feuerBauen() {
  const W = material(), g = new T.Group(), fest = new T.Group(); g.add(fest);
  // Steinring
  const steinG = new T.DodecahedronGeometry(0.15, 0);
  for (let i = 0; i < 12; i++) { const w = i / 12 * Math.PI * 2; fest.add(teil(steinG, i % 3 ? W.stein : W.steinHell, [Math.cos(w) * 0.62, 0.06, Math.sin(w) * 0.62], [i, i * 2, 0], [1, 0.7 + (i % 2) * 0.2, 1])); }
  // Scheite, zum Zelt gestellt, und zwei quer
  for (let i = 0; i < 5; i++) { const w = i / 5 * Math.PI * 2 + 0.3; fest.add(stab(V(Math.cos(w) * 0.42, 0.04, Math.sin(w) * 0.42), V(Math.cos(w) * 0.05, 0.5, Math.sin(w) * 0.05), 0.055, i % 2 ? W.verkohlt : W.holzDunkel)); }
  fest.add(stab(V(-0.5, 0.06, 0.1), V(0.45, 0.08, -0.15), 0.06, W.verkohlt), stab(V(-0.2, 0.07, 0.45), V(0.15, 0.07, -0.48), 0.05, W.holzDunkel));
  // Kessel neben dem Feuer (bleibt, auch wenn die Feuerstelle aus Blender kommt)
  const kesselG = new T.Group(); g.add(kesselG);
  const kessel = new T.LatheGeometry([V(0, -0.2, 0), V(0.14, -0.19, 0), V(0.2, -0.1, 0), V(0.2, 0.02, 0), V(0.17, 0.06, 0), V(0.18, 0.08, 0)].map(v => new T.Vector2(v.x, v.y)), 12);
  kesselG.add(teil(kessel, W.eisen, [0.82, 0.2, 0.38]));
  kesselG.add(teil(new T.TorusGeometry(0.17, 0.008, 4, 16, Math.PI), W.eisen, [0.82, 0.28, 0.38], [0, 0.4, 0]));
  // Glut und Flammen
  const glutAlt = teil(new T.SphereGeometry(0.4, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), glut('#ff4a10', 1.6), [0, 0, 0], [0, 0, 0], [1, 0.22, 1]); g.add(glutAlt);
  const flammen = [];
  for (let i = 0; i < 7; i++) {
    const w = i * 2.4, r = i ? 0.13 : 0;
    const f = teil(new T.ConeGeometry(0.11 + (i % 3) * 0.03, 0.55 - (i % 3) * 0.1, 6), glut(['#ffa04a', '#ff6a1e', '#ffc070'][i % 3], [1.5, 1.8, 1.2][i % 3]), [Math.cos(w) * r, 0.22, Math.sin(w) * r], [0, i, 0]);
    f.castShadow = f.receiveShadow = false; f.geometry.translate(0, 0.2, 0);
    f.userData.phase = i * 1.7; flammen.push(f); g.add(f);
  }
  const schein = glanzSprite('#ff7a2c', 2.4, 0.3); schein.position.set(0, 0.5, 0); g.add(schein);
  const licht = new T.PointLight('#ff8a3c', 20, 14, 1.3); licht.position.set(0, 0.85, 0.1); g.add(licht);
  // Funken und Rauch
  const N = 44, pos = new Float32Array(N * 3), funken = [];
  for (let i = 0; i < N; i++) funken.push({ t: Math.random() * 2.2, v: 0.6 + Math.random() * 0.8, w: Math.random() * 6.3, r: Math.random() * 0.25 });
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
  const punkte = new T.Points(pg, new T.PointsMaterial({ color: '#ffb36a', size: 0.07, map: schein.material.map, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  punkte.frustumCulled = false; g.add(punkte);
  const rauch = [];
  for (let i = 0; i < 7; i++) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: schein.material.map, color: '#77736d', transparent: true, opacity: 0, depthWrite: false }));
    s.userData.t = i / 7 * 4.5; rauch.push(s); g.add(s);
  }
  statischBacken(fest); statischBacken(kesselG);
  // Die Feuerstelle aus Blender ersetzt Steinring, Scheite, Glut und Flammenkegel; Licht, Funken und Rauch bleiben
  g.userData.ersetzen = (stelle) => {
    fest.visible = false; glutAlt.visible = false; for (const f of flammen) f.visible = false;
    g.add(stelle);
    const zungen = stelle.getObjectByName('flammen');
    if (zungen) { zungen.userData.basis = zungen.scale.clone(); g.userData.zungen = zungen; }
  };
  let zeit = 0;
  g.userData.update = dt => {
    zeit += dt;
    const flacker = 0.82 + 0.1 * Math.sin(zeit * 13.1) + 0.06 * Math.sin(zeit * 7.3 + 1) + 0.05 * rauschen.noise(zeit * 4, 0, 0);
    licht.intensity = 20 * flacker; schein.material.opacity = 0.22 + flacker * 0.1;
    const zg = g.userData.zungen;
    if (zg) zg.scale.set(zg.userData.basis.x * (1 + Math.sin(zeit * 9.7) * 0.05), zg.userData.basis.y * (0.9 + 0.12 * Math.sin(zeit * 8.3) + 0.1 * rauschen.noise(zeit * 3, 0.5, 0)), zg.userData.basis.z * (1 + Math.cos(zeit * 8.9) * 0.05));
    for (const f of flammen) { if (!f.visible) continue; const p = f.userData.phase; f.scale.set(1 + Math.sin(zeit * 11 + p) * 0.12, 0.85 + Math.sin(zeit * 8.3 + p * 2) * 0.22 + rauschen.noise(zeit * 3, p, 0) * 0.3, 1 + Math.cos(zeit * 9 + p) * 0.12); f.rotation.y += dt * (0.8 + (p % 1)); }
    for (let i = 0; i < N; i++) {
      const k = funken[i]; k.t += dt;
      if (k.t > 2.2) { k.t = 0; k.v = 0.6 + Math.random() * 0.9; k.w = Math.random() * 6.3; k.r = Math.random() * 0.22; }
      const h = 0.3 + k.t * k.v, sw = Math.sin(k.t * 3 + k.w) * 0.12 * k.t;
      pos[i * 3] = Math.cos(k.w) * k.r + sw; pos[i * 3 + 1] = k.t > 1.8 ? -5 : h; pos[i * 3 + 2] = Math.sin(k.w) * k.r + sw * 0.6;
    }
    pg.attributes.position.needsUpdate = true;
    for (const s of rauch) {
      const t = (s.userData.t = (s.userData.t + dt) % 4.5), f = t / 4.5;
      s.position.set(Math.sin(t * 0.7) * 0.15 + f * 0.6, 1.1 + f * 3.2, -f * 0.3);
      s.scale.setScalar(0.5 + f * 2.4); s.material.opacity = Math.sin(f * Math.PI) * 0.13;
    }
  };
  return g;
}

// ---------- Zelte, Kisten, Fässer ----------
function zelt(x, z, ry, s = 1, mat = material().plane) {
  const W = material(), g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s);
  const L = 2.3, B = 1.9, H = 1.65;
  const form = new T.Shape(); form.moveTo(-B / 2, 0); form.lineTo(0, H); form.lineTo(B / 2, 0); form.lineTo(-B / 2, 0);
  const huelle = new T.ExtrudeGeometry(form, { depth: L, bevelEnabled: false }); huelle.translate(0, 0, -L / 2);
  // leicht durchhängende Plane
  const p = huelle.attributes.position;
  for (let i = 0; i < p.count; i++) { const zz = p.getZ(i), yy = p.getY(i); if (yy > 0.05 && yy < H - 0.05) p.setY(i, yy - Math.cos(zz / L * Math.PI) * 0.05); }
  huelle.computeVertexNormals();
  g.add(teil(huelle, mat));
  // Eingang: dunkles Dreieck, eine Bahn zurückgeschlagen
  const tor = new T.Shape(); tor.moveTo(-0.45, 0); tor.lineTo(0, 1.25); tor.lineTo(0.45, 0); tor.lineTo(-0.45, 0);
  g.add(teil(new T.ShapeGeometry(tor), W.innen, [0, 0.01, L / 2 + 0.01]));
  const bahn = new T.Shape(); bahn.moveTo(0, 0); bahn.lineTo(0.05, 1.25); bahn.lineTo(0.62, 0.05); bahn.lineTo(0, 0);
  g.add(teil(new T.ShapeGeometry(bahn), mat, [0.42, 0.02, L / 2 + 0.06], [0, -0.5, 0]));
  // Stangen, Firststange, Seile und Heringe
  for (const e of [-1, 1]) {
    g.add(stab(V(0, 0, e * (L / 2 + 0.05)), V(0, H + 0.15, e * (L / 2 + 0.05)), 0.03, W.holz));
    for (const sx of [-1, 1]) { const a = V(0, H + 0.05, e * (L / 2 + 0.05)), b = V(sx * 0.6, 0, e * (L / 2 + 0.95)); g.add(stab(a, b, 0.008, W.seil, 4), teil(new T.BoxGeometry(0.04, 0.16, 0.04), W.holz, [b.x, 0.05, b.z], [0.3 * e, 0, 0])); }
  }
  g.add(stab(V(0, H + 0.02, -L / 2 - 0.1), V(0, H + 0.02, L / 2 + 0.1), 0.025, W.holz));
  for (const sx of [-1, 1]) for (const zz of [-0.7, 0, 0.7]) { const a = V(sx * B / 2, 0.02, zz), b = V(sx * (B / 2 + 0.35), 0, zz); g.add(teil(new T.BoxGeometry(0.04, 0.14, 0.04), W.holz, [b.x, 0.05, b.z], [0, 0, -0.3 * sx]), stab(a, b, 0.006, W.seil, 4)); }
  return g;
}
function kiste(x, z, ry, s = 1, y = 0) {
  const W = material(), g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s);
  g.add(teil(new T.BoxGeometry(0.62, 0.48, 0.46), W.holzHell, [0, 0.24, 0]));
  for (const yy of [0.04, 0.44]) for (const zz of [-0.235, 0.235]) g.add(teil(new T.BoxGeometry(0.64, 0.06, 0.02), W.holz, [0, yy, zz]));
  for (const xx of [-0.3, 0.3]) for (const zz of [-0.235, 0.235]) g.add(teil(new T.BoxGeometry(0.04, 0.48, 0.03), W.holz, [xx, 0.24, zz]));
  g.add(teil(new T.BoxGeometry(0.03, 0.02, 0.5), W.eisen, [0, 0.49, 0]));
  return g;
}
function fass(x, z, s = 1, liegend = false) {
  const W = material(), g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  const profil = []; for (let i = 0; i <= 8; i++) { const t = i / 8; profil.push(new T.Vector2(0.24 + Math.sin(t * Math.PI) * 0.05, t * 0.72)); }
  const f = new T.Group(); f.add(teil(new T.LatheGeometry(profil, 14), W.holz));
  f.add(teil(new T.CircleGeometry(0.245, 14), W.holzDunkel, [0, 0.715, 0], [-Math.PI / 2, 0, 0]));
  for (const t of [0.12, 0.36, 0.6]) f.add(teil(new T.TorusGeometry(0.24 + Math.sin(t / 0.72 * Math.PI) * 0.05 + 0.006, 0.012, 4, 18), W.eisen, [0, t + 0.02, 0], [Math.PI / 2, 0, 0]));
  if (liegend) { f.rotation.z = Math.PI / 2; f.position.set(0.36, 0.28, 0); }
  g.add(f); return g;
}
function sack(x, z, ry, s = 1) {
  const geo = new T.SphereGeometry(0.25, 10, 7), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, y < 0 ? y * 0.5 : y * 1.4); p.setX(i, p.getX(i) * (y > 0.2 ? 0.6 : 1)); }
  geo.computeVertexNormals();
  const m = teil(geo, material().sack, [x, 0.13 * s, z], [0, ry, (Math.random() - 0.5) * 0.2], s); return m;
}
// Gestell mit Speeren und einer Hellebarde
function waffenGestell(x, z, ry) {
  const W = material(), g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  for (const sx of [-0.7, 0.7]) { g.add(stab(V(sx - 0.25, 0, 0), V(sx + 0.05, 1.05, 0), 0.03, W.holz), stab(V(sx + 0.25, 0, 0), V(sx - 0.05, 1.05, 0), 0.03, W.holz)); }
  g.add(stab(V(-0.85, 0.95, 0), V(0.85, 0.95, 0), 0.03, W.holz));
  for (let i = 0; i < 5; i++) {
    const xx = -0.55 + i * 0.27, fuss = V(xx + 0.05, 0, 0.35), oben = V(xx, 2.0 + (i % 2) * 0.2, -0.12);
    g.add(stab(fuss, oben, 0.02, W.holzHell));
    const spitze = teil(new T.ConeGeometry(0.035, 0.22, 4), W.eisen); spitze.position.copy(oben).add(V(0, 0.1, -0.012)); spitze.quaternion.setFromUnitVectors(V(0, 1, 0), oben.clone().sub(fuss).normalize()); g.add(spitze);
  }
  return g;
}
// Ständer mit Brustpanzer und Helm, neben dem Wagen
const STAHL = st('#8d8f90', 0.35, 0.85);
function ruestungsStaender(x, z, ry) {
  const W = { ...material(), eisen: STAHL }, g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
  g.add(teil(new T.CylinderGeometry(0.22, 0.26, 0.06, 8), W.holz, [0, 0.03, 0]));
  g.add(stab(V(0, 0, 0), V(0, 1.55, 0), 0.03, W.holz), stab(V(-0.26, 1.32, 0), V(0.26, 1.32, 0), 0.025, W.holz));
  const brust = new T.CylinderGeometry(0.2, 0.17, 0.5, 12, 1, true, -Math.PI / 2, Math.PI); brust.scale(1, 1, 0.75);
  g.add(teil(brust, W.eisen, [0, 1.08, 0.01]), teil(new T.CylinderGeometry(0.21, 0.2, 0.05, 12, 1, true, -Math.PI / 2, Math.PI), W.messing, [0, 1.32, 0.01], [0, 0, 0], [1, 1, 0.78]));
  g.add(teil(new T.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), W.eisen, [0, 1.56, 0], [0, 0, 0], [1, 0.9, 1.1]), teil(new T.CylinderGeometry(0.22, 0.23, 0.015, 14), W.eisen, [0, 1.56, 0]));
  return g;
}

// ---------- Der Wagen des Händlers ----------
// Ein alter Kastenwagen, wie ihn fahrende Händler mit Kram und Altertümern hatten: bemalter Kasten, gewölbtes Dach,
// große Speichenräder, an der Seite eine aufgeklappte Ladenklappe mit Regalen. Vorn (lokal +x) die Deichsel, die
// Ladenseite zeigt nach lokal +z.
// Nur im Umriss: füllt Lücken (zwischen Speichen, unter dem Kasten), damit der Umriss außen herum läuft
function nurMaske(geo, p, r = [0, 0, 0]) {
  const m = new T.Mesh(geo, new T.MeshBasicMaterial()); m.position.set(...p); m.rotation.set(...r);
  m.layers.set(1); m.userData.nurMaske = true; return m;
}
function rad(R, speichen) {
  const W = material(), g = new T.Group();
  g.add(teil(new T.TorusGeometry(R - 0.03, 0.045, 5, 30), W.speiche), teil(new T.TorusGeometry(R, 0.022, 4, 30), W.eisen));
  g.add(teil(new T.CylinderGeometry(0.08, 0.1, 0.22, 10), W.holzDunkel, [0, 0, 0], [Math.PI / 2, 0, 0]), teil(new T.CylinderGeometry(0.045, 0.045, 0.28, 8), W.eisen, [0, 0, 0], [Math.PI / 2, 0, 0]));
  const l = R - 0.1, sp = new T.BoxGeometry(0.032, l, 0.04); sp.translate(0, l / 2 + 0.06, 0);
  for (let i = 0; i < speichen; i++) g.add(teil(sp, W.speiche, [0, 0, 0], [0, 0, i / speichen * Math.PI * 2]));
  g.add(nurMaske(new T.CylinderGeometry(R, R, 0.1, 24), [0, 0, 0], [Math.PI / 2, 0, 0]));
  return g;
}
function schildTextur(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = '#3f1d18'; g.fillRect(0, 0, 512, 112);
  g.strokeStyle = '#a07a36'; g.lineWidth = 6; g.strokeRect(9, 9, 494, 94);
  g.fillStyle = '#c99a48'; g.font = '64px Fell, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 60);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  // Die Schrift lädt eventuell erst später: dann noch einmal malen
  document.fonts?.load('64px Fell').then(() => { g.fillStyle = '#3f1d18'; g.fillRect(12, 12, 488, 88); g.fillStyle = '#c99a48'; g.font = '64px Fell, Georgia, serif'; g.fillText(text, 256, 60); t.needsUpdate = true; }).catch(() => {});
  return t;
}
function wagenBauen(rnd) {
  const W = material(), g = new T.Group(), kasten = new T.Group(); g.add(kasten);
  const RH = 0.6, RV = 0.47, XH = -0.82, XV = 0.86, ZR = 0.88;
  const y0 = 0.74, y1 = 1.96, xl = 1.25, zt = 0.72;
  // Räder, Achsen, Rahmen
  for (const s of [-1, 1]) {
    const h = rad(RH, 12); h.position.set(XH, RH, s * ZR); h.rotation.z = rnd(); kasten.add(h);
    const v = rad(RV, 10); v.position.set(XV, RV, s * ZR); v.rotation.z = rnd(); kasten.add(v);
  }
  kasten.add(teil(new T.BoxGeometry(0.1, 0.1, 2 * ZR + 0.12), W.holzDunkel, [XH, RH, 0]), teil(new T.BoxGeometry(0.1, 0.1, 2 * ZR + 0.12), W.holzDunkel, [XV, RV, 0]));
  kasten.add(teil(new T.BoxGeometry(0.22, 0.2, 1.1), W.holzDunkel, [XV, RV + 0.15, 0]));
  for (const s of [-1, 1]) kasten.add(teil(new T.BoxGeometry(2.9, 0.1, 0.1), W.holzDunkel, [0.05, 0.68, s * 0.45]));
  // Kasten: hinterer Teil voll, vorn ein Rahmen um die Ladenöffnung
  const zb = 0.28, oy0 = 1.12, oy1 = 1.76, ox = 0.72;
  kasten.add(teil(new T.BoxGeometry(2 * xl, y1 - y0, zb + zt), W.rot, [0, (y0 + y1) / 2, (zb - zt) / 2]));
  const tiefe = zt - zb, zm = (zt + zb) / 2;
  kasten.add(teil(new T.BoxGeometry(2 * xl, oy0 - y0, tiefe), W.rot, [0, (y0 + oy0) / 2, zm]), teil(new T.BoxGeometry(2 * xl, y1 - oy1, tiefe), W.rot, [0, (oy1 + y1) / 2, zm]));
  for (const s of [-1, 1]) kasten.add(teil(new T.BoxGeometry(xl - ox, oy1 - oy0, tiefe), W.rot, [s * (xl + ox) / 2, (oy0 + oy1) / 2, zm]));
  // Innen: dunkle Rückwand, zwei Regale mit Ware
  kasten.add(teil(new T.BoxGeometry(2 * ox, oy1 - oy0, 0.01), W.innen, [0, (oy0 + oy1) / 2, zb + 0.006]));
  for (const s of [-1, 1]) kasten.add(teil(new T.BoxGeometry(0.01, oy1 - oy0, tiefe), W.rotDunkel, [s * (ox - 0.006), (oy0 + oy1) / 2, zm]));
  kasten.add(teil(new T.BoxGeometry(2 * ox, 0.01, tiefe), W.rotDunkel, [0, oy1 - 0.006, zm]));
  for (const ry of [1.13, 1.42]) {
    kasten.add(teil(new T.BoxGeometry(2 * ox - 0.02, 0.025, 0.3), W.holz, [0, ry, zb + 0.16]));
    let x = -ox + 0.06;
    while (x < ox - 0.08) {
      const art = Math.floor(rnd() * 4), zz = zb + 0.12 + rnd() * 0.08;
      if (art === 0) { const h = 0.12 + rnd() * 0.08, m = W.flasche[Math.floor(rnd() * 4)]; kasten.add(teil(new T.CylinderGeometry(0.035, 0.04, h, 7), m, [x, ry + h / 2 + 0.012, zz]), teil(new T.CylinderGeometry(0.012, 0.018, 0.06, 5), m, [x, ry + h + 0.04, zz])); x += 0.1; }
      else if (art === 1) { const n = 2 + Math.floor(rnd() * 4); for (let k = 0; k < n; k++) { const h = 0.14 + rnd() * 0.06; kasten.add(teil(new T.BoxGeometry(0.035, h, 0.13), W.buch[Math.floor(rnd() * 4)], [x + k * 0.038, ry + h / 2 + 0.012, zz], [0, 0, k === n - 1 ? -0.25 : 0])); } x += n * 0.04 + 0.06; }
      else if (art === 2) { kasten.add(teil(new T.BoxGeometry(0.16, 0.1, 0.12), W.holzHell, [x + 0.06, ry + 0.06, zz]), teil(new T.BoxGeometry(0.17, 0.02, 0.13), W.messing, [x + 0.06, ry + 0.115, zz])); x += 0.2; }
      else { kasten.add(teil(new T.LatheGeometry([[0, 0], [0.05, 0.005], [0.065, 0.05], [0.045, 0.12], [0.05, 0.14]].map(([a, b]) => new T.Vector2(a, b)), 8), rnd() < 0.5 ? W.messing : W.knochen, [x + 0.03, ry + 0.012, zz])); x += 0.13; }
    }
  }
  // Leisten und Beschläge an den Seiten, Ecken aus Messing
  for (const s of [-1, 1]) {
    const z = s * (zt + 0.012);
    kasten.add(teil(new T.BoxGeometry(2 * xl + 0.04, 0.06, 0.03), W.ocker, [0, y0 + 0.03, z]), teil(new T.BoxGeometry(2 * xl + 0.04, 0.06, 0.03), W.ocker, [0, y1 - 0.03, z]));
    if (s > 0) {
      kasten.add(teil(new T.BoxGeometry(2 * ox + 0.1, 0.05, 0.03), W.ocker, [0, oy0 - 0.02, z]), teil(new T.BoxGeometry(2 * ox + 0.1, 0.05, 0.03), W.ocker, [0, oy1 + 0.02, z]));
      for (const sx of [-1, 1]) kasten.add(teil(new T.BoxGeometry(0.05, oy1 - oy0 + 0.1, 0.03), W.ocker, [sx * (ox + 0.025), (oy0 + oy1) / 2, z]));
      // Felder links und rechts der Öffnung
      for (const sx of [-1, 1]) kasten.add(teil(new T.BoxGeometry(0.34, 0.72, 0.02), W.rotDunkel, [sx * 0.985, 1.36, z - 0.004]), teil(new T.BoxGeometry(0.03, 0.03, 0.03), W.messing, [sx * 0.985, 1.36, z + 0.01]));
    } else {
      for (const xx of [-0.85, 0, 0.85]) kasten.add(teil(new T.BoxGeometry(0.62, 0.9, 0.02), W.rotDunkel, [xx, 1.36, z - 0.004]));
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kasten.add(teil(new T.BoxGeometry(0.07, y1 - y0 + 0.04, 0.07), W.ocker, [sx * xl, (y0 + y1) / 2, sz * zt]), teil(new T.BoxGeometry(0.09, 0.09, 0.09), W.messing, [sx * xl, y1 + 0.02, sz * zt]));
  // Dach: flacher Bogen mit Überstand, Giebel, Ofenrohr
  const dach = new T.CylinderGeometry(0.86, 0.86, 2 * xl + 0.42, 20, 1, true, Math.PI, Math.PI);
  dach.rotateZ(-Math.PI / 2); dach.scale(1, 0.46, 1); dach.translate(0, y1, 0);
  kasten.add(teil(dach, W.dach));
  for (const sx of [-1, 1]) {
    const gieb = new T.CircleGeometry(0.8, 18, 0, Math.PI); gieb.scale(1, 0.46, 1); gieb.rotateY(Math.PI / 2);
    kasten.add(teil(gieb, W.rotDunkel, [sx * (xl + 0.005), y1, 0]));
    kasten.add(teil(new T.TorusGeometry(0.86, 0.025, 4, 20, Math.PI), W.ocker, [sx * (xl + 0.21), y1, 0], [0, Math.PI / 2, 0], [1, 0.46, 1]));
  }
  for (const sz of [-1, 1]) kasten.add(teil(new T.BoxGeometry(2 * xl + 0.44, 0.05, 0.05), W.holzDunkel, [0, y1 + 0.01, sz * 0.86]));
  kasten.add(teil(new T.CylinderGeometry(0.05, 0.055, 0.62, 8), W.eisen, [0.62, y1 + 0.52, -0.4]), teil(new T.ConeGeometry(0.11, 0.1, 8), W.eisen, [0.62, y1 + 0.88, -0.4]));
  // Ladenklappen: unten als Tresen heruntergeklappt, oben als Vordach hochgestellt
  kasten.add(teil(new T.BoxGeometry(2 * ox + 0.06, 0.045, 0.42), W.holz, [0, oy0 - 0.02, zt + 0.21]));
  for (const sx of [-1, 1]) kasten.add(stab(V(sx * (ox - 0.02), oy0 + 0.42, zt), V(sx * (ox - 0.02), oy0, zt + 0.41), 0.007, W.eisen, 4));
  const klappe = new T.Group(); klappe.position.set(0, oy1 + 0.03, zt); klappe.rotation.x = -0.38;
  klappe.add(teil(new T.BoxGeometry(2 * ox + 0.06, 0.035, 0.62), W.rot, [0, 0, 0.31]), teil(new T.BoxGeometry(2 * ox + 0.08, 0.05, 0.04), W.ocker, [0, -0.01, 0.62]));
  kasten.add(klappe);
  const kante = V(0, oy1 + 0.03 + Math.sin(0.38) * 0.62, zt + Math.cos(0.38) * 0.62);
  for (const sx of [-1, 1]) kasten.add(stab(V(sx * ox, oy0, zt + 0.4), V(sx * ox, kante.y - 0.02, kante.z - 0.02), 0.018, W.holz));
  // Ware auf dem Tresen: ein Säbel, Münzen, ein Krug, eine Schatulle
  kasten.add(teil(new T.BoxGeometry(0.62, 0.012, 0.045), W.eisen, [-0.25, oy0 + 0.01, zt + 0.26], [0, 0.2, 0]), teil(new T.BoxGeometry(0.04, 0.03, 0.16), W.messing, [0.08, oy0 + 0.015, zt + 0.19], [0, 0.2, 0]), teil(new T.BoxGeometry(0.15, 0.03, 0.035), W.holzDunkel, [0.17, oy0 + 0.015, zt + 0.17], [0, 0.2, 0]));
  for (let k = 0; k < 5; k++) kasten.add(teil(new T.CylinderGeometry(0.03, 0.03, 0.01, 8), W.messing, [0.38 + (k % 2) * 0.004, oy0 + 0.006 + k * 0.011, zt + 0.12]));
  kasten.add(teil(new T.LatheGeometry([[0, 0], [0.06, 0], [0.075, 0.06], [0.06, 0.14], [0.04, 0.16], [0.045, 0.18]].map(([a, b]) => new T.Vector2(a, b)), 9), W.holzHell, [0.55, oy0, zt + 0.25]));
  kasten.add(teil(new T.BoxGeometry(0.18, 0.09, 0.12), W.rotDunkel, [0.2, oy0 + 0.045, zt + 0.32], [0, -0.3, 0]));
  // Am Vordach hängen eine Pfanne, ein Bund Kräuter und Ketten mit Töpfen
  for (const [xx, art] of [[-0.55, 0], [-0.15, 1], [0.3, 0], [0.62, 1]]) {
    const oben = V(xx, kante.y - 0.03, kante.z - 0.05), unten = oben.clone().add(V(0, -0.26, 0));
    kasten.add(stab(oben, unten, 0.004, W.seil, 3));
    if (art === 0) kasten.add(teil(new T.CylinderGeometry(0.09, 0.07, 0.08, 10), W.eisen, [unten.x, unten.y - 0.04, unten.z]));
    else kasten.add(teil(new T.ConeGeometry(0.05, 0.2, 5), st('#4d5a33', 1), [unten.x, unten.y - 0.08, unten.z], [Math.PI, 0, 0]));
  }
  // Tür und Kutschbock vorn, Fensterchen hinten, Kasten unter dem Wagen
  kasten.add(teil(new T.BoxGeometry(0.03, 0.98, 0.62), W.rotDunkel, [xl + 0.02, y0 + 0.55, 0]), teil(new T.BoxGeometry(0.035, 1.04, 0.05), W.ocker, [xl + 0.03, y0 + 0.55, 0.33]), teil(new T.BoxGeometry(0.035, 1.04, 0.05), W.ocker, [xl + 0.03, y0 + 0.55, -0.33]), teil(new T.SphereGeometry(0.025, 6, 4), W.messing, [xl + 0.06, y0 + 0.5, 0.22]));
  kasten.add(teil(new T.BoxGeometry(0.5, 0.05, 1.45), W.holz, [xl + 0.27, y0 + 0.02, 0]), teil(new T.BoxGeometry(0.3, 0.04, 0.6), W.holz, [xl + 0.5, 0.42, 0]));
  for (const sz of [-1, 1]) kasten.add(stab(V(xl + 0.5, 0.4, sz * 0.25), V(xl + 0.4, y0, sz * 0.25), 0.02, W.holz), stab(V(xl + 0.5, y0, sz * 0.7), V(xl + 0.5, y0 + 0.55, sz * 0.7), 0.02, W.holz));
  kasten.add(stab(V(xl + 0.5, y0 + 0.55, -0.7), V(xl + 0.5, y0 + 0.55, 0.7), 0.02, W.holz));
  kasten.add(teil(new T.BoxGeometry(0.02, 0.36, 0.42), st('#2b3b3b', 0.2, 0.2), [-xl - 0.01, 1.45, 0]), teil(new T.BoxGeometry(0.03, 0.42, 0.48), W.ocker, [-xl - 0.005, 1.45, 0]));
  kasten.add(teil(new T.BoxGeometry(1.05, 0.32, 0.95), W.holzDunkel, [-0.05, 0.5, -0.08]));
  // Deichsel auf dem Boden
  for (const sz of [-1, 1]) kasten.add(stab(V(XV + 0.15, RV + 0.12, sz * 0.4), V(XV + 2.0, 0.07, sz * 0.32), 0.04, W.holz));
  kasten.add(stab(V(XV + 1.7, 0.13, -0.33), V(XV + 1.7, 0.13, 0.33), 0.03, W.holz));
  kasten.add(nurMaske(new T.BoxGeometry(2 * xl, y0 - 0.2, 2 * ZR), [0.05, (y0 + 0.2) / 2 + 0.05, 0]));
  // Schild auf dem Dach
  kasten.add(teil(new T.BoxGeometry(1.84, 0.44, 0.04), W.rotDunkel, [0, y1 + 0.5, 0.52], [-0.12, 0, 0]));
  for (const sx of [-0.7, 0.7]) kasten.add(stab(V(sx, y1 + 0.22, 0.42), V(sx, y1 + 0.62, 0.47), 0.02, W.holz));
  statischBacken(kasten, o => o.userData.nurMaske);
  // Schrift aufs Schild und eine Laterne an der Ecke (nicht gebacken)
  const schild = new T.Mesh(new T.PlaneGeometry(1.76, 0.38), new T.MeshStandardMaterial({ map: schildTextur('Händler'), roughness: 0.85 }));
  schild.position.set(0, y1 + 0.5 + Math.sin(0.12) * 0.022, 0.52 + Math.cos(0.12) * 0.022); schild.rotation.x = -0.12; schild.receiveShadow = true; g.add(schild);
  g.userData.schild = schild;
  const laterne = new T.Group(); laterne.position.set(xl + 0.16, 1.66, zt + 0.12); g.add(laterne);
  laterne.add(stab(V(-0.17, 0.32, -0.1), V(0, 0.32, 0), 0.012, W.eisen), stab(V(0, 0.32, 0), V(0, 0.2, 0), 0.004, W.eisen, 3));
  laterne.add(teil(new T.BoxGeometry(0.12, 0.18, 0.12), glut('#ffb35a', 2.2), [0, 0.08, 0]), teil(new T.ConeGeometry(0.1, 0.08, 4), W.eisen, [0, 0.21, 0], [0, Math.PI / 4, 0]), teil(new T.BoxGeometry(0.13, 0.02, 0.13), W.eisen, [0, -0.02, 0]));
  const lglanz = glanzSprite('#ffb35a', 0.9, 0.55); lglanz.position.set(0, 0.08, 0); laterne.add(lglanz);
  const licht = new T.PointLight('#ffb466', 7, 6, 1.5); licht.position.set(0, 0.05, 0.1); laterne.add(licht);
  // Unsichtbare Trefferfläche für den Zeiger
  const treffer = new T.Mesh(new T.BoxGeometry(2 * xl + 0.6, 2.75, 2.2), new T.MeshBasicMaterial()); treffer.position.set(0.15, 1.38, 0.18); treffer.visible = false; g.add(treffer);
  g.userData.treffer = treffer;
  g.userData.licht = licht;
  return g;
}

// ---------- Requisiten aus Blender ----------
// Feuerstelle, Sitzstamm, Kiste, Fass, Laternenpfahl, Zelt und Händlerwagen, texturiert. Sie stehen mit +Y oben und
// dem Ursprung am Boden, im Maß der Blender-Figur; im Spiel wie die neuen Körper verkleinert (Mann 2,06 → 1,73).
// Bis sie geladen sind (oder falls eine fehlt), bleiben die gebauten Teile stehen.
const FIGURMASS = 0.841;
const REQUISITEN = ['feuerstelle', 'sitzstamm', 'kiste', 'fass', 'laternenpfahl', 'zelt', 'haendlerwagen'];
let requisitenVersprechen = null;
function requisiten() {
  if (!requisitenVersprechen) {
    const lader = new T.GLTFLoader(), basis = new URL('../modelle/lager/', import.meta.url).href;
    requisitenVersprechen = Promise.all(REQUISITEN.map(n => lader.loadAsync(basis + n + '.glb').then(g => [n, aufbereiten(g.scene)], e => { console.warn('Requisit fehlt:', n, e?.message || e); return [n, null]; })))
      .then(Object.fromEntries);
  }
  return requisitenVersprechen;
}
// Glut und Kerzen leuchten, Glas ist durchsichtig, alles andere wirft und fängt Schatten
function aufbereiten(szene) {
  szene.traverse(o => {
    if (!o.isMesh) return;
    const n = o.material?.name;
    if (n === 'glut' || n === 'glutHell') { o.material = glut(n === 'glut' ? '#ff6a1e' : '#ffc070', n === 'glut' ? 2.2 : 2.6); o.castShadow = o.receiveShadow = false; }
    else if (n === 'glas') { o.material = o.material.clone(); Object.assign(o.material, { transparent: true, opacity: 0.4, depthWrite: false }); o.castShadow = false; }
    else {
      o.castShadow = o.receiveShadow = true;
      // In der Nacht am Feuer wirken helle Steine und Segeltuch sonst fast weiß
      const dunkler = { tex_feuerstelle: 0.32, tex_zelt: 0.68, tex_laternenpfahl: 0.9 }[n];
      if (dunkler && !o.material.userData.gedunkelt) { o.material.color.multiplyScalar(dunkler); o.material.userData.gedunkelt = true; }
    }
  });
  return szene;
}
// Ein Requisit hinstellen: Position am Boden, Drehung um die Hochachse, Größe relativ zur Figur
function stellen(vorlage, x, z, ry = 0, s = 1, y = null) {
  const g = vorlage.clone(); g.position.set(x, y ?? bodenHoehe(x, z), z); g.rotation.y = ry; g.scale.setScalar(FIGURMASS * s);
  g.userData.geteilt = true;  // Geometrie und Texturen gehören der Vorlage
  return g;
}
// Lampenlicht an einem leeren Knoten „licht“ aus Blender
function lampe(obj, staerke = 5, weite = 4) {
  const k = obj.getObjectByName('licht'); if (!k) return null;
  const l = new T.PointLight(k.userData.farbe || '#ffb35a', staerke, weite, 1.6); k.add(l);
  const s = glanzSprite('#ffb35a', 0.8, 0.5); k.add(s);
  return l;
}

// ---------- Die Szene ----------
export class Lagerplatz {
  // an: { figur(uid), plus(platz), wagen() } – was ein Klick auslöst
  constructor(canvas, ui, an) {
    this.c = canvas; this.ui = ui; this.an = an;
    this.r = new T.WebGLRenderer({ canvas, antialias: true });
    this.r.outputColorSpace = T.SRGBColorSpace; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.25;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap;
    const s = this.szene = new T.Scene();
    s.background = new T.Color('#14181b'); s.fog = new T.Fog('#14181b', 12, 30);
    s.environment = new T.PMREMGenerator(this.r).fromScene(new T.RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.22;
    s.add(new T.HemisphereLight('#5d6873', '#1e1a15', 1.0));
    // Mond von hinten links: kühles Streiflicht mit Schatten
    const mond = new T.DirectionalLight('#9db3cf', 1.7); mond.position.set(-7, 10, -8); mond.castShadow = true; mond.shadow.mapSize.set(2048, 2048);
    Object.assign(mond.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 34 }); mond.shadow.bias = -0.0006; mond.shadow.normalBias = 0.02; s.add(mond);
    // Etwas Licht von vorn, damit Gesichter und Ausrüstung lesbar bleiben
    const vorn = new T.DirectionalLight('#d9ccb6', 0.75); vorn.position.set(3, 6, 9); s.add(vorn);
    this.kam = new T.PerspectiveCamera(34, 1, 0.1, 80);
    this.figuren = new Map(); this.zeit = 0; this.laeuft = false; this.ruht = false;
    this.zeiger = null; this.ueber = null; this.umrissStaerke = 0; this.parallax = { x: 0, y: 0, sx: 0, sy: 0 };
    this.erdeMat = new T.MeshStandardMaterial({ color: '#4a4236', roughness: 1 });
    this.bauen();
    this.umrissAnlegen();
    this.ereignisse();
  }
  bauen() {
    const s = this.szene, rnd = zufall(1913);
    s.add(boden(), bewuchs(rnd));
    this.feuer = feuerBauen(); s.add(this.feuer);
    this.wagen = wagenBauen(rnd); this.wagen.position.copy(WAGEN_POS); this.wagen.rotation.y = WAGEN_DREH; this.wagen.scale.setScalar(WAGEN_GROESSE); s.add(this.wagen);
    // Was zum Lager gehört: Zelte, Kisten, Fässer, Stämme zum Sitzen, Waffen, ein Ständer mit Rüstung beim Wagen
    const deko = new T.Group(), kram = this.kram = new T.Group();
    kram.add(zelt(-4.6, -2.6, 0.75), zelt(-2.6, -5.3, 0.25, 1.1), zelt(1.4, -6.2, -0.15, 0.95, material().planeDunkel));
    kram.add(kiste(1.9, -4.5, 0.3), kiste(2.05, -4.4, 0.9, 0.8, 0.48), kiste(6.4, -1.2, -0.5, 0.9), fass(6.8, -2.0, 0.9), fass(7.1, -1.2, 0.85, true), fass(2.7, -5.0, 1));
    kram.add(kiste(-5.6, -0.6, -0.4, 0.95), fass(-5.2, 0.2, 0.9));
    statischBacken(kram); s.add(kram);
    deko.add(sack(-4.9, 0.6, 0.4), sack(-5.5, 0.4, 1.4, 0.9));
    deko.add(sack(5.6, -0.9, 0.2, 0.9), sack(5.2, -0.6, 1.2, 0.8));
    deko.add(waffenGestell(-3.4, -4.6, 0.55), ruestungsStaender(5.5, 0.45, -0.5));
    // Brennholz neben dem Feuer
    for (let k = 0; k < 6; k++) deko.add(stab(V(-3.15 + (k % 3) * 0.16, 0.08 + Math.floor(k / 3) * 0.14, 0.25), V(-2.95 + (k % 3) * 0.16, 0.08 + Math.floor(k / 3) * 0.14, 0.95), 0.07, k % 2 ? material().holz : material().holzHell, 7));
    statischBacken(deko);
    s.add(deko);
    // Banner in der Farbe der Bande, Feuerkorb bei den Zelten
    this.bannerMat = st('#7a2a22', 0.95, 0, { side: T.DoubleSide });
    const b = banner(-1.6, -4.6, this.bannerMat, rnd); b.position.y = 0; s.add(b);
    this.korb = feuerkorb(-4.1, 0, -3.5, true); this.korb.userData.licht.intensity = 6; s.add(this.korb);
    // Ruinen einer verlassenen Stadt und tote Bäume im Nebel
    for (const [x, z, ry] of [[-8.5, -10, 0.35], [5.5, -12.5, -0.3], [12, -6, -1.1], [-13, -4, 1.2]]) { const r = ruine(x, z, ry, rnd); r.position.y = bodenHoehe(x, z) - 0.15; s.add(r); }
    for (const [x, z, h] of [[-7.2, -5.5, 4.2], [9.5, -3.2, 3.6], [-2.5, -11.5, 4.8], [8.3, 3.5, 3.0], [-10.5, 1.5, 3.4], [15, -11, 4.5]]) { const t = toterBaum(x, z, h, rnd); t.position.y = bodenHoehe(x, z); s.add(t); }
    // Die Requisiten aus Blender ersetzen die gebauten, sobald sie geladen sind
    requisiten().then(r => { if (!this.weg) this.requisitenEinsetzen(r); });
  }
  requisitenEinsetzen(r) {
    const s = this.szene;
    this.req = r;
    if (r.feuerstelle) this.feuer.userData.ersetzen(stellen(r.feuerstelle, 0, 0, 0.4, 1, 0));
    // Zelte, Kisten und Fässer: dieselben Stellen wie die gebauten
    if (r.zelt && r.kiste && r.fass) {
      this.kram.removeFromParent(); this.kram.traverse(o => o.geometry?.dispose());
      const k = this.kram = new T.Group();
      k.add(stellen(r.zelt, -4.9, -2.8, 0.75, 0.95), stellen(r.zelt, -2.7, -5.7, 0.25, 1), stellen(r.zelt, 1.3, -6.7, -0.15, 0.95));
      const kiste = stellen(r.kiste, 1.9, -4.5, 0.3, 0.9); k.add(kiste);
      const kh = new T.Box3().setFromObject(kiste).max.y;
      k.add(stellen(r.kiste, 2.0, -4.45, 0.85, 0.72, kh - 0.01), stellen(r.kiste, 6.4, -1.2, -0.5, 0.85), stellen(r.kiste, -5.6, -0.6, -0.4, 0.9));
      k.add(stellen(r.fass, 6.8, -2.0, 0, 0.92), stellen(r.fass, 2.75, -5.05, 0.6, 0.95), stellen(r.fass, -5.2, 0.2, 1.2, 0.9));
      // ein Fass liegt
      const liegt = stellen(r.fass, 7.2, -1.15, 0.2, 0.88, 0); liegt.rotation.set(0, 0.2, Math.PI / 2, 'YXZ'); liegt.position.y = 0.63 / 2 * FIGURMASS * 0.88; liegt.position.x += 0.95 / 2 * FIGURMASS * 0.88; k.add(liegt);
      s.add(k);
    }
    // Laternenpfahl vor dem Wagen, er leuchtet auf den Laden
    if (r.laternenpfahl) {
      const lp = stellen(r.laternenpfahl, 3.75, -0.85, -1.9, 1); s.add(lp);
      this.laternenLicht = lampe(lp, 5, 4.5);
    }
    // Der Händlerwagen: Licht an die Laterne aus Blender, Trefferfläche und Schild an die neue Form
    if (r.haendlerwagen) {
      const w = this.wagen, alt = w.userData;
      for (const c of [...w.children]) if (c !== alt.treffer) c.visible = false;
      const neu = stellen(r.haendlerwagen, 0, 0, 0, 1 / WAGEN_GROESSE, 0); neu.position.y = 0; w.add(neu);
      neu.updateMatrixWorld(true);
      const l = neu.getObjectByName('licht');
      if (l) { const licht = alt.licht; licht.removeFromParent(); licht.position.set(0, 0, 0); licht.distance = 6; l.add(licht); l.add(glanzSprite('#ffb35a', 0.9, 0.55)); }
      // Trefferfläche: der Kasten ohne Deichsel, im Maß der Gruppe
      const box = new T.Box3().setFromObject(neu), inv = w.matrixWorld.clone().invert();
      box.applyMatrix4(inv);
      const t = alt.treffer, gr = box.getSize(new T.Vector3()), mi = box.getCenter(new T.Vector3());
      t.geometry.dispose(); t.geometry = new T.BoxGeometry(gr.x * 0.72, gr.y, gr.z * 0.8); t.position.set(mi.x - gr.x * 0.12, mi.y, mi.z);
      alt.dachHoehe = box.max.y;
    }
    // Sitzende, die schon da sind, bekommen den Stamm aus Blender
    if (r.sitzstamm) for (const e of this.figuren.values()) if (e.stamm && !e.stamm.userData.geteilt) {
      const neu = this.stammBauen(e.f, e.f.gruppe.position);
      e.stamm.removeFromParent(); e.stamm.traverse(o => o.geometry?.dispose()); e.stamm = neu; s.add(neu);
    }
  }
  // Ein Stamm genau unter einer sitzenden Figur, quer zur Blickrichtung und so hoch, wie die Figur groß ist
  stammBauen(f, p) {
    f.gruppe.updateMatrixWorld(true);
    const innen = f.obj.getObjectByName('neuerKoerper')?.children[0], ws = innen ? innen.getWorldScale(new T.Vector3()).y : 1;
    let stamm;
    if (this.req?.sitzstamm) { stamm = stellen(this.req.sitzstamm, p.x, p.z, f.blick, ws / FIGURMASS, 0); }
    else {
      const quer = V(Math.cos(f.blick), 0, -Math.sin(f.blick)), r = 0.17, mitte = p.clone().setY(SITZ * ws - r);
      stamm = stab(mitte.clone().addScaledVector(quer, 0.72), mitte.clone().addScaledVector(quer, -0.72), r, material().holz, 9);
      stamm.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    }
    return stamm;
  }
  // ---------- Umriss: Maske des gewählten Dings, dann ein grüner Rand darum ----------
  umrissAnlegen() {
    this.maske = new T.WebGLRenderTarget(1, 1, { samples: 4 });
    this.weiss = new T.MeshBasicMaterial({ color: '#ffffff', fog: false });
    this.umriss = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: { maske: { value: this.maske.texture }, px: { value: new T.Vector2(1, 1) }, farbe: { value: GRUEN }, staerke: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D maske; uniform vec2 px; uniform vec3 farbe; uniform float staerke; varying vec2 vUv;
        void main() {
          float innen = texture2D(maske, vUv).r, linie = 0.0, schein = 0.0;
          for (int i = 0; i < 16; i++) {
            float w = float(i) * 0.39269908;
            vec2 d = vec2(cos(w), sin(w)) * px;
            linie = max(linie, max(texture2D(maske, vUv + d * 1.4).r, texture2D(maske, vUv + d * 2.6).r));
            schein = max(schein, max(texture2D(maske, vUv + d * 5.0).r * 0.32, texture2D(maske, vUv + d * 9.0).r * 0.14));
          }
          float a = max(clamp(linie - innen, 0.0, 1.0), clamp(schein - innen, 0.0, 1.0)) * staerke;
          if (a < 0.003) discard;
          gl_FragColor = vec4(farbe, a);
        }`,
      transparent: true, depthTest: false, depthWrite: false,
    }));
    this.umriss.frustumCulled = false;
    this.umrissSzene = new T.Scene(); this.umrissSzene.add(this.umriss);
    this.flach = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  // Ebene 1 = gehört zum Umriss. Nur echte Meshes, keine Sprites und keine Trefferflächen.
  umrissFuer(ding, an) {
    if (!ding) return;
    const wurzel = ding.art === 'wagen' ? this.wagen : this.figuren.get(ding.uid)?.f.obj;
    wurzel?.traverse(o => { if (o.isMesh && o.visible && o !== this.wagen.userData.treffer) an ? o.layers.enable(1) : o.layers.disable(1); });
  }
  maskeRendern(b, h) {
    const r = this.r, s = this.szene;
    if (this.maske.width !== b || this.maske.height !== h) this.maske.setSize(b, h);
    const hg = s.background; s.background = null; s.overrideMaterial = this.weiss;
    this.kam.layers.set(1); r.shadowMap.autoUpdate = false;
    r.setRenderTarget(this.maske); r.setClearColor(0x000000, 0); r.clear(); r.render(s, this.kam); r.setRenderTarget(null);
    r.shadowMap.autoUpdate = true; this.kam.layers.set(0);
    s.background = hg; s.overrideMaterial = null;
    this.umriss.material.uniforms.px.value.set(1 / b, 1 / h);
  }
  // ---------- Zeiger ----------
  ereignisse() {
    const c = this.c, ray = new T.Raycaster(), ndc = new T.Vector2();
    this.treffen = (x, y) => {
      const r = c.getBoundingClientRect();
      ndc.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
      ray.setFromCamera(ndc, this.kam);
      let best = null, d = Infinity;
      const w = ray.intersectObject(this.wagen.userData.treffer, false)[0];
      if (w) { best = { art: 'wagen' }; d = w.distance; }
      for (const [uid, e] of this.figuren) { const t = ray.intersectObject(e.f.treffer, true)[0]; if (t && t.distance < d) { best = { art: 'figur', uid }; d = t.distance; } }
      return best;
    };
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect();
      this.parallax.x = ((e.clientX - r.left) / r.width - 0.5) * 2; this.parallax.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (e.pointerType !== 'touch') this.zeiger = { x: e.clientX, y: e.clientY };
    });
    c.addEventListener('pointerleave', () => { this.zeiger = null; });
    c.addEventListener('pointerdown', e => { this.druck = { x: e.clientX, y: e.clientY }; });
    c.addEventListener('pointerup', e => {
      if (!this.druck || Math.hypot(e.clientX - this.druck.x, e.clientY - this.druck.y) > 8) return;
      this.druck = null;
      const t = this.treffen(e.clientX, e.clientY);
      if (t?.art === 'wagen') this.an.wagen();
      else if (t?.art === 'figur') this.an.figur(t.uid);
    });
  }
  hover(ding) {
    const gleich = (a, b) => a?.art === b?.art && a?.uid === b?.uid;
    if (gleich(ding, this.ueber)) return;
    this.umrissFuer(this.ueber, false);
    this.ueber = ding; this.umrissStaerke = ding ? Math.min(this.umrissStaerke, 0.35) : this.umrissStaerke;
    this.umrissFuer(ding, true);
    this.c.style.cursor = ding ? 'pointer' : '';
    this.ui.querySelectorAll('.lp-schild').forEach(el => el.classList.toggle('an', ding?.art === 'figur' && +el.dataset.uid === ding.uid));
    this.wagenSchild?.classList.toggle('an', ding?.art === 'wagen');
  }
  // ---------- Die Bande ----------
  // liste: [{ uid, id, ausr, schild (HTML) }], frei: Zahl freier Plätze mit Plus (nach der Bande), plusHtml(i)
  setzen({ liste, unter, farbe, frei, plusHtml, wagenHtml }) {
    this.daten = { liste, unter, frei, plusHtml };
    if (farbe) this.bannerMat.color.set(farbe);
    const bauen = () => {
      if (this.daten.liste !== liste) return;
      const da = new Set();
      liste.forEach((m, i) => {
        if (i >= WINKEL.length) return;
        const schluessel = m.id + '|' + unter + '|' + JSON.stringify(m.ausr || {}) + (m.wund ? '|wund' : '');
        let e = this.figuren.get(m.uid);
        if (e && (e.schluessel !== schluessel || e.platz !== i)) { if (this.ueber?.uid === m.uid) this.hover(null); this.figurWeg(e); this.figuren.delete(m.uid); e = null; }
        if (!e) {
          const f = new Figur({ id: m.id, ausr: m.ausr, unter, team: 'a' }, this.erdeMat);
          f.sockel.visible = false; f.ring.visible = false; f.obj.position.y = 0;
          f.obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
          const p = platzPos(i);
          // Eigene Haltung fürs Lager, falls vorhanden. Sitzen nur auf einem der Stämme; Verwundete sitzen
          // zusammengesunken auf einem eigenen Stamm, wo immer ihr Platz ist.
          const wund = m.wund && f.aktion('Lager_Verwundet'), halt = wund ? 'Lager_Verwundet' : HALTUNG[i];
          const sitzt = !!(wund || (halt === 'Lager_Sitzen' && SITZPLAETZE.has(i) && f.aktion(halt)));
          if (halt && (sitzt || !halt.includes('Sitzen')) && f.aktion(halt)) f.spiele(halt);
          else if (f.aktion('Lager_Stehen')) f.spiele('Lager_Stehen');
          f.gruppe.position.copy(p);
          f.blick = Math.atan2(BLICK_ZIEL.x - p.x, BLICK_ZIEL.z - p.z); f.obj.rotation.y = f.blick;
          // Die Lager-Clips halten jede Waffe aufrecht an Griff_R, auch Gewehre und Pistolen
          if (f.neu && f.basisName?.startsWith('Lager_')) {
            const r = f.obj.getObjectByName('Griff_R'), um = [];
            f.obj.traverse(o => { if (o.name.startsWith('gehalten_') && ['Griff_Gewehr_spiel', 'Griff_Pistole_spiel'].includes(o.parent?.name)) um.push(o); });
            if (r && um.length) {
              // Spielrahmen an Griff_R wie in figurBauen (gedreht auf die Spielachsen, Körperskalierung aufgehoben)
              let ziel = r.getObjectByName('Griff_R_spiel');
              if (!ziel) { ziel = new T.Group(); ziel.name = 'Griff_R_spiel'; ziel.rotation.x = -Math.PI / 2; ziel.scale.copy(um[0].parent.scale); r.add(ziel); }
              for (const o of um) ziel.add(o);
            }
          }
          // Wer sitzt, bekommt einen Stamm genau unter sich
          let stamm = null;
          if (sitzt) { stamm = this.stammBauen(f, p); this.szene.add(stamm); }
          f.mixer.update(Math.random() * 3);
          this.szene.add(f.gruppe);
          e = { f, schluessel, platz: i, auftritt: 0, stamm };
          this.figuren.set(m.uid, e);
        }
        da.add(m.uid);
      });
      for (const [uid, e] of this.figuren) if (!da.has(uid)) { if (this.ueber?.uid === uid) this.hover(null); this.figurWeg(e); this.figuren.delete(uid); }
      this.hover(null);
    };
    // Schilder und Plus-Felder (HTML über dem Bild)
    this.ui.innerHTML = liste.map((m, i) => i < WINKEL.length ? `<div class="lp-schild" data-uid="${m.uid}" data-platz="${i}">${m.schild}</div>` : '').join('')
      + Array.from({ length: frei }, (_, k) => { const i = liste.length + k; return i < WINKEL.length ? `<button class="lp-plus" data-platz="${i}" aria-label="Kämpfer anwerben">${plusHtml(i)}</button>` : ''; }).join('')
      + `<div class="lp-wagen-schild">${wagenHtml || ''}</div>`;
    this.wagenSchild = this.ui.querySelector('.lp-wagen-schild');
    this.ui.querySelectorAll('.lp-plus').forEach(b => b.onclick = () => this.an.plus(+b.dataset.platz));
    this.ui.querySelectorAll('.lp-schild').forEach(el => {
      el.onclick = () => this.an.figur(+el.dataset.uid);
      el.onmouseenter = () => this.hover({ art: 'figur', uid: +el.dataset.uid });
      el.onmouseleave = () => this.hover(null);
    });
    if (istBereit()) bauen(); else geladen.then(bauen);
  }
  figurWeg(e) { e.f.entsorgen(); if (e.stamm) { e.stamm.removeFromParent(); if (!e.stamm.userData.geteilt) e.stamm.traverse(o => o.geometry?.dispose()); } }
  // Schon vor dem ersten Zeigen alles bauen und die Shader übersetzen lassen
  vorwaermen() { geladen.then(() => this.r.compileAsync?.(this.szene, this.kam).catch(() => {})); }
  start() { if (this.laeuft) return; this.laeuft = true; let alt = performance.now(); const tick = t => { if (!this.laeuft) return; this.bild(Math.min(0.1, (t - alt) / 1000)); alt = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  stopp() { this.laeuft = false; }
  // ruhen: das Bild bleibt stehen (etwa während der Laden offen ist)
  ruhen(an) { this.ruht = an; if (an) this.hover(null); }
  bild(dt) {
    const b = this.c.clientWidth, h = this.c.clientHeight;
    if (!b || !h || !this.c.offsetParent || this.ruht) return;
    const dpr = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(3.6e6 / (b * h)));
    if (this.c.width !== Math.round(b * dpr) || this.c.height !== Math.round(h * dpr)) { this.r.setPixelRatio(dpr); this.r.setSize(b, h, false); }
    this.zeit += dt;
    // Kamera: alles vom linken Zelt bis zum Wagen im Bild, leicht der Maus nachgeführt
    const P = this.parallax, k = Math.min(1, dt * 3);
    P.sx += (P.x - P.sx) * k; P.sy += (P.y - P.sy) * k;
    const asp = b / h, tan = Math.tan(T.MathUtils.degToRad(this.kam.fov / 2));
    // Bei schmalen Bildern dürfen Zelt und Deichsel an den Rand rutschen, die Bande bleibt groß genug
    const halbB = asp >= 1.6 ? 5.5 : 4.4 + (Math.max(1, asp) - 1) / 0.6 * 1.1;
    const abst = Math.max(halbB / (tan * asp), 2.6 / tan, 8);
    const ziel = V(1.2 + P.sx * 0.12, 0.85, -1.65);
    this.kam.aspect = asp; this.kam.position.set(ziel.x + P.sx * 0.45, ziel.y + abst * 0.38 - P.sy * 0.15, ziel.z + abst * 0.92); this.kam.lookAt(ziel);
    // Das Bild etwas nach unten schieben: oben liegt die Kopfleiste, unten wäre sonst nur leerer Boden
    this.kam.setViewOffset(b, h, 0, -h * 0.06, b, h);
    // Feuer, Feuerkorb, Figuren
    this.feuer.userData.update(dt);
    this.korb.traverse(o => { if (o.userData.flamme) { o.scale.y = 0.85 + Math.sin(this.zeit * 9 + o.rotation.y * 3) * 0.2; } });
    this.korb.userData.licht.intensity = 6 * (0.88 + Math.sin(this.zeit * 11.7) * 0.08);
    this.wagen.userData.licht.intensity = 7 * (0.94 + Math.sin(this.zeit * 5.3) * 0.04);
    if (this.laternenLicht) this.laternenLicht.intensity = 5 * (0.93 + Math.sin(this.zeit * 6.1 + 1) * 0.05);
    for (const e of this.figuren.values()) {
      e.f.update(dt);
      e.auftritt = Math.min(1, e.auftritt + dt * 2.2);
      e.f.obj.position.y = (1 - e.auftritt) ** 2 * -0.4;
    }
    // Zeiger: was liegt darunter?
    if (this.zeiger && !document.querySelector('dialog[open]')) { const el = document.elementFromPoint(this.zeiger.x, this.zeiger.y); if (el === this.c) this.hover(this.treffen(this.zeiger.x, this.zeiger.y)); }
    else if (!this.zeiger && this.ueber && !this.ui.querySelector(':hover')) this.hover(null);
    this.umrissStaerke = Math.max(0, Math.min(1, this.umrissStaerke + (this.ueber ? dt * 7 : -dt * 9)));
    this.r.render(this.szene, this.kam);
    if (this.umrissStaerke > 0 && this.ueber) {
      this.maskeRendern(this.c.width, this.c.height);
      this.umriss.material.uniforms.staerke.value = this.umrissStaerke;
      this.r.autoClear = false; this.r.render(this.umrissSzene, this.flach); this.r.autoClear = true;
    }
    this.schilderSetzen(b, h);
  }
  // HTML über dem Bild an die Füße der Figuren, auf die freien Plätze und über den Wagen
  schilderSetzen(b, h) {
    const proj = v => { const p = v.clone().project(this.kam); return { x: (p.x + 1) / 2 * b, y: (1 - p.y) / 2 * h }; };
    for (const el of this.ui.children) {
      if (el.classList.contains('lp-wagen-schild')) {
        const p = proj(this.wagen.localToWorld(V(0, (this.wagen.userData.dachHoehe ?? 2.6) + 0.4, 0.5)));
        p.y = Math.max(p.y, (this.kopf ||= document.querySelector('#s-lager .kopfleiste')?.offsetHeight || 70) + el.offsetHeight + 10);
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
        continue;
      }
      const i = +el.dataset.platz, e = el.dataset.uid ? this.figuren.get(+el.dataset.uid) : null;
      const fuss = e ? e.f.gruppe.position.clone() : platzPos(i);
      if (el.classList.contains('lp-plus')) {
        const a = proj(fuss), o = proj(fuss.clone().add(V(0, 1.85, 0)));
        const hoehe = Math.max(40, a.y - o.y);
        el.style.height = hoehe.toFixed(1) + 'px'; el.style.width = (hoehe * 0.46).toFixed(1) + 'px';
        el.style.transform = `translate(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px) translate(-50%, -100%)`;
      } else {
        // Schilder wachsen und schrumpfen mit der Figur, damit sie sich bei kleinem Bild nicht überdecken
        const p = proj(fuss.clone().add(V(0, -0.05, 0.35))), o = proj(fuss.clone().add(V(0, 1.85, 0.35)));
        const s = Math.min(1.05, Math.max(0.7, (p.y - o.y) / 235));
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, 0) scale(${s.toFixed(3)})`;
      }
    }
  }
}
