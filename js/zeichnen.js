// Das Schlachtfeld in 3D: Hexkacheln auf einer kleinen Insel, animierte Figuren, Geschosse und Effekte.
// Leben, Mana, Sterne und Schadenszahlen liegen auf einer 2D-Ebene darüber.
import * as T from '../vendor/drei.js?v=1.0.0';
import { BANDEN } from './daten.js?v=1.0.0';
import { SPALTEN, REIHEN, defVon } from './kampf.js?v=1.0.0';
import { hash } from './hex.js?v=1.0.0';

const W = 2, H = Math.sqrt(3);          // Abstand der Hexmitten (Kacheln aus dem Paket: Breite 2)
const DT = 0.05;
export const FARBEN = { eisen: {}, asche: {}, moor: {}, salz: {} };
const TEAM = { a: '#E8C77A', b: '#E0675C' };

// Welche Figur, welche Waffen
const MODELL = {
  schildknecht: ['Knight', ['1H_Sword', 'Rectangle_Shield']], hammer: ['Barbarian', ['2H_Axe']], armbrust: ['Rogue', ['2H_Crossbow']], schmiedin: ['Mage', ['1H_Wand', 'Spellbook']],
  bastion: ['Knight', ['1H_Sword', 'Spike_Shield']], gardist: ['Knight', ['2H_Sword']], belagerer: ['Rogue_Hooded', ['2H_Crossbow']], runenschmied: ['Mage', ['2H_Staff']], amboss: ['Knight', ['1H_Sword', 'Badge_Shield']],
  aschenlaeufer: ['Rogue', ['Knife', 'Knife_Offhand']], glutwaechter: ['Barbarian', ['1H_Axe', 'Barbarian_Round_Shield']], funkenwerfer: ['Rogue', ['Throwable']], flammenruferin: ['Mage', ['1H_Wand']],
  kohlenbrecher: ['Barbarian', ['2H_Axe']], schwurklinge: ['Barbarian', ['1H_Axe', '1H_Axe_Offhand']], pechschleuder: ['Rogue_Hooded', ['Throwable']], glutweberin: ['Mage', ['2H_Staff']], aschenfuerst: ['Barbarian', ['2H_Axe']],
  nebelgaenger: ['Rogue_Hooded', ['Knife', 'Knife_Offhand']], moorbogner: ['Rogue_Hooded', ['2H_Crossbow']], schilfwaechter: ['Barbarian', ['1H_Axe', 'Barbarian_Round_Shield']], kraeuterfrau: ['Mage', ['Spellbook_open']],
  torfhuene: ['Knight', ['1H_Sword', 'Round_Shield']], irrlichtjaegerin: ['Rogue_Hooded', ['1H_Crossbow']], nebelweberin: ['Mage', ['2H_Staff']], stilleklinge: ['Rogue_Hooded', ['Knife']], graue_mutter: ['Mage', ['2H_Staff', 'Spellbook']],
  deckmatrose: ['Rogue', ['Knife']], pistolier: ['Rogue', ['1H_Crossbow']], bootsmann: ['Barbarian', ['1H_Axe', 'Barbarian_Round_Shield']], navigatorin: ['Mage', ['1H_Wand']], entermeister: ['Rogue', ['Knife', 'Knife_Offhand']],
  kanonier: ['Rogue', ['2H_Crossbow']], quartiermeister: ['Knight', ['1H_Sword', 'Round_Shield']], schatzmeisterin: ['Mage', ['Spellbook_open', '1H_Wand']], salzkoenigin: ['Rogue', ['1H_Crossbow', 'Knife_Offhand']],
  harrick: ['Knight', ['1H_Sword', 'Spike_Shield']], brenna: ['Mage', ['2H_Staff']], kael: ['Barbarian', ['2H_Axe']], ysra: ['Mage', ['2H_Staff']],
  iven: ['Rogue_Hooded', ['2H_Crossbow']], hedda: ['Mage', ['Spellbook_open']], maren: ['Mage', ['1H_Wand', 'Spellbook']], jorin: ['Rogue', ['Knife', '1H_Crossbow']],
};
const WAFFEN = new Set(['1H_Sword_Offhand', 'Badge_Shield', 'Rectangle_Shield', 'Round_Shield', 'Spike_Shield', '1H_Sword', '2H_Sword', '1H_Axe_Offhand', 'Barbarian_Round_Shield', '1H_Axe', '2H_Axe', 'Mug', 'Spellbook', 'Spellbook_open', '1H_Wand', '2H_Staff', 'Knife_Offhand', '1H_Crossbow', '2H_Crossbow', 'Knife', 'Throwable']);
const UMFAERBEN = { eisen: { h: 6, sf: 0.85, lf: 0.95, mix: 0.85 }, asche: { h: 24, sf: 1, lf: 0.72, mix: 0.9 }, moor: { h: 100, sf: 0.6, lf: 0.9, mix: 0.85 }, salz: { h: 192, sf: 0.85, lf: 0.95, mix: 0.85 } };
const ORB = { eisen: '#BFE3F0', asche: '#FFA040', moor: '#A8F07A', salz: '#7FE8F0' };

function bewegungVon(d, w, art) {
  const zwei = w.includes('2H_Axe') || w.includes('2H_Sword'), wurf = w.includes('Throwable'), arm = w.find(x => x.includes('Crossbow')), dual = w.includes('Knife_Offhand') || w.includes('1H_Axe_Offhand');
  if (art === 'idle') return zwei ? '2H_Melee_Idle' : 'Idle';
  if (art === 'angriff') {
    if (d.klasse === 'mystiker') return 'Spellcast_Shoot';
    if (wurf) return 'Throw';
    if (arm) return arm.startsWith('2H') ? '2H_Ranged_Shoot' : '1H_Ranged_Shoot';
    if (zwei) return '2H_Melee_Attack_Chop';
    if (dual) return 'Dualwield_Melee_Attack_Chop';
    return '1H_Melee_Attack_Chop';
  }
  const f = d.f.art;
  if (f === 'wirbel' || f === 'erdstoss') return '2H_Melee_Attack_Spin';
  if (f === 'sprung') return 'Jump_Full_Short';
  if (f === 'schild' || f === 'schildreihe') return 'Block';
  if (d.klasse === 'mystiker') return f === 'heilen' || f === 'nebelwand' || f === 'bollwerk' ? 'Spellcast_Raise' : 'Spellcast_Long';
  if (f === 'raserei') return 'Cheer';
  return bewegungVon(d, w, 'angriff');
}

// ---------- Laden der Modelle ----------
const lader = new T.GLTFLoader();
const laden = url => new Promise((ok, nein) => lader.load(url, ok, undefined, nein));
const A = { bereit: false, figuren: {}, clips: {}, welt: {}, texturen: new Map() };
const NAMEN = ['Knight', 'Barbarian', 'Mage', 'Rogue', 'Rogue_Hooded'];
export const geladen = (async () => {
  const [bew, welt, ...fig] = await Promise.all([laden('modelle/bewegungen.glb'), laden('modelle/welt.glb'), ...NAMEN.map(n => laden(`modelle/figuren/${n}.glb`))]);
  for (const c of bew.animations) A.clips[c.name] = c;
  NAMEN.forEach((n, i) => { A.figuren[n] = fig[i].scene; fig[i].scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); });
  for (const o of welt.scene.children) A.welt[o.name] = o;
  A.bereit = true;
})();

// Farben einer Bande auf die Textur einer Figur legen (Haut bleibt)
function textur(modell, bande, karte) {
  const key = modell + bande;
  if (A.texturen.has(key)) return A.texturen.get(key);
  const bild = karte.image, c = document.createElement('canvas');
  c.width = bild.width; c.height = bild.height;
  const g = c.getContext('2d'); g.drawImage(bild, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data, z = UMFAERBEN[bande];
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i] / 255, gr = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, gr, b), mn = Math.min(r, gr, b), l = (mx + mn) / 2, dd = mx - mn;
    const s = dd ? dd / (1 - Math.abs(2 * l - 1)) : 0;
    let h = 0;
    if (dd) h = mx === r ? 60 * (((gr - b) / dd) % 6) : mx === gr ? 60 * ((b - r) / dd + 2) : 60 * ((r - gr) / dd + 4);
    if (h < 0) h += 360;
    const haut = h > 5 && h < 50 && s > 0.12 && l > 0.45 && l < 0.97;
    if (haut || s < 0.16) continue;
    let dh = z.h - h; dh = ((dh + 540) % 360) - 180;
    const nh = ((h + dh * z.mix) % 360 + 360) % 360, ns = Math.min(1, s * z.sf), nl = Math.min(0.95, l * z.lf);
    const cc = (1 - Math.abs(2 * nl - 1)) * ns, x = cc * (1 - Math.abs(((nh / 60) % 2) - 1)), m = nl - cc / 2;
    const [rr, g2, bb] = nh < 60 ? [cc, x, 0] : nh < 120 ? [x, cc, 0] : nh < 180 ? [0, cc, x] : nh < 240 ? [0, x, cc] : nh < 300 ? [x, 0, cc] : [cc, 0, x];
    p[i] = (rr + m) * 255; p[i + 1] = (g2 + m) * 255; p[i + 2] = (bb + m) * 255;
  }
  g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c);
  t.flipY = false; t.colorSpace = T.SRGBColorSpace;
  A.texturen.set(key, t);
  return t;
}

// ---------- Eine Figur ----------
class Figur {
  constructor(def, stern, team) {
    const [modell, waffen] = MODELL[def.id] || ['Knight', ['1H_Sword']];
    this.def = def; this.waffen = waffen; this.team = team; this.stern = stern;
    this.obj = T.skelettKlonen(A.figuren[modell]);
    this.mats = [];
    this.obj.traverse(o => {
      if (!o.isMesh) return;
      if (WAFFEN.has(o.name)) o.visible = waffen.includes(o.name);
      o.material = o.material.clone();
      if (o.material.map) o.material.map = textur(modell, def.bande, o.material.map);
      o.material.emissive = new T.Color(0); o.material.roughness = 0.85; o.material.metalness = 0;
      o.castShadow = true;
      this.mats.push(o.material);
    });
    const gr = (1 + (def.kosten - 1) * 0.04) * (def.anfuehrer ? 1.12 : 1) * [0, 1, 1.12, 1.26][stern || 1];
    this.obj.scale.setScalar(1.1 * gr);
    this.gruppe = new T.Group();
    this.gruppe.add(this.obj);
    const ring = new T.Mesh(new T.RingGeometry(0.62, 0.74, 40), new T.MeshBasicMaterial({ color: TEAM[team], transparent: true, opacity: 0.8, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.renderOrder = 1;
    this.ring = ring; this.gruppe.add(ring);
    this.mixer = new T.AnimationMixer(this.obj);
    this.aktionen = {};
    this.basis = null; this.einmalBis = 0; this.tot = false;
    this.spiele('idle');
    this.blick = team === 'a' ? Math.PI : 0;
    this.obj.rotation.y = this.blick;
  }
  aktion(name) {
    if (!this.aktionen[name] && A.clips[name]) this.aktionen[name] = this.mixer.clipAction(A.clips[name]);
    return this.aktionen[name];
  }
  spiele(art) {
    if (this.tot) return;
    const name = art === 'lauf' ? 'Running_A' : bewegungVon(this.def, this.waffen, 'idle');
    if (this.basisName === name) return;
    const neu = this.aktion(name); if (!neu) return;
    neu.reset().setLoop(T.LoopRepeat).fadeIn(0.18).play();
    neu.time = Math.random() * neu.getClip().duration;
    if (this.basis && this.basis !== neu) this.basis.fadeOut(0.18);
    this.basis = neu; this.basisName = name;
  }
  einmal(name, tempo = 1) {
    if (this.tot) return;
    const a = this.aktion(name); if (!a) return;
    if (this.einmalAkt && this.einmalAkt !== a) this.einmalAkt.fadeOut(0.08);
    a.reset().setLoop(T.LoopOnce, 1); a.clampWhenFinished = false; a.timeScale = tempo; a.setEffectiveWeight(1).fadeIn(0.06).play();
    this.einmalAkt = a;
    this.einmalBis = a.getClip().duration / tempo;
  }
  sterben() {
    if (this.tot) return;
    this.mixer.stopAllAction();
    const a = this.aktion('Death_A'); a.reset().setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.play();
    this.tot = true; this.todZeit = 0;
  }
  update(dt) {
    this.mixer.update(dt);
    if (this.einmalBis > 0) { this.einmalBis -= dt; if (this.einmalBis <= 0.12 && this.einmalAkt) { this.einmalAkt.fadeOut(0.15); this.einmalAkt = null; } }
    if (this.blitz > 0) { this.blitz -= dt; const v = Math.max(0, this.blitz) * 3; for (const m of this.mats) m.emissive.setRGB(v, v * 0.9, v * 0.8); }
    if (this.tot) { this.todZeit += dt; if (this.todZeit > 1.3) this.gruppe.position.y = -(this.todZeit - 1.3) * 0.9; this.ring.material.opacity = Math.max(0, 0.8 - this.todZeit); }
  }
  entsorgen() { this.mixer.stopAllAction(); this.gruppe.removeFromParent(); for (const m of this.mats) m.dispose(); this.ring.geometry.dispose(); this.ring.material.dispose(); }
}

// Weiche runde Partikeltextur
function partikelTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.35, 'rgba(255,255,255,.6)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export class Buehne {
  constructor(canvas) {
    this.c = canvas;
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; this.r.outputColorSpace = T.SRGBColorSpace;
    this.szene = new T.Scene();
    this.szene.background = new T.Color('#141B1F');
    this.szene.fog = new T.Fog('#141B1F', 38, 80);
    this.kamera = new T.PerspectiveCamera(30, 1, 0.5, 200);
    this.szene.add(new T.HemisphereLight('#DCE8F2', '#36352E', 1.35));
    const sonne = new T.DirectionalLight('#FFF1DC', 2.3);
    sonne.position.set(-9, 20, 7); sonne.castShadow = true;
    sonne.shadow.mapSize.set(2048, 2048); Object.assign(sonne.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 }); sonne.shadow.bias = -0.0006; sonne.shadow.normalBias = 0.02;
    this.szene.add(sonne, sonne.target);
    const gegen = new T.DirectionalLight('#8FB4D8', 0.45); gegen.position.set(10, 6, -12); this.szene.add(gegen);
    // 2D-Ebene für Leisten und Zahlen
    this.ueber = document.createElement('canvas');
    this.ueber.className = 'ueber'; this.ueber.setAttribute('aria-hidden', 'true');
    canvas.after(this.ueber);
    this.g = this.ueber.getContext('2d');
    this.dpr = 1; this.b = 0; this.h = 0; this.s = 30;
    this.rand = { oben: 80, unten: 200, links: 20, rechts: 20 };
    this.figuren = new Map(); this.effekte = []; this.zahlen = []; this.geschossObj = new Map();
    this.partikelTex = partikelTextur();
    this.ray = new T.Raycaster(); this.ebene = new T.Plane(new T.Vector3(0, 1, 0), 0);
    this.bankZeigen = true; this.welt = null; this.letzteZeit = 0; this.kampf = null; this.tempoWert = 1; this.markierungen = [];
    geladen.then(() => { this.weltBauen(); this.layout(); }).catch(e => console.error('[Wisp] Modelle', e));
  }

  // ---------- Welt ----------
  weltPos(c, r) { return [(c + (r & 1 ? 0.5 : 0) - (SPALTEN - 0.5) / 2) * W, (r - (REIHEN - 1) / 2) * H]; }
  bankWelt(i) { return [(i - 3.5) * 1.95, (REIHEN - (REIHEN - 1) / 2) * H + 0.9]; }
  kachel(name, x, z, ry = 0, s = 1, y = 0) {
    const v = A.welt[name]; if (!v) return null;
    const o = v.clone(); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s);
    o.traverse(m => { if (m.isMesh) { m.receiveShadow = true; m.castShadow = !name.startsWith('hex_'); } });
    this.welt.add(o); return o;
  }
  weltBauen() {
    this.welt = new T.Group(); this.szene.add(this.welt);
    const feind = new Map();
    for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) {
      const [x, z] = this.weltPos(c, r), o = this.kachel('hex_grass', x, z, 0, 0.985);
      o.traverse(m => { if (m.isMesh) { const k = (r < 4 ? 'f' : 'e') + m.material.uuid; if (!feind.has(k)) { const n = m.material.clone(); if (r < 4) n.color.setRGB(0.8, 0.6, 0.47); else n.color.setRGB(0.55, 0.8, 0.46); feind.set(k, n); } m.material = feind.get(k); } });
    }
    const [, zBank] = this.bankWelt(0);
    for (let r = -7; r < REIHEN + 7; r++) for (let c = -7; c < SPALTEN + 7; c++) {
      if (c >= 0 && c < SPALTEN && r >= 0 && r < REIHEN) continue;
      const [x, z] = this.weltPos(c, r), d = Math.max(c < 0 ? -c : c >= SPALTEN ? c - SPALTEN + 1 : 0, r < 0 ? -r : r >= REIHEN ? r - REIHEN + 1 : 0);
      const land = d + (hash(c + 20, r + 20, 3) < 0.4 ? -1 : 0) + (hash(c + 40, r + 40, 5) < 0.2 ? 1 : 0);
      if (land > 2) { if (d <= 7) { const w = this.kachel('hex_water', x, z, 0, 1, -0.5); w.traverse(m => { if (m.isMesh) { if (!this.wasserMat) { this.wasserMat = m.material.clone(); this.wasserMat.color.setRGB(0.42, 0.56, 0.66); } m.material = this.wasserMat; } }); } continue; }
      const y = -0.32 - d * 0.1;
      const rk = this.kachel('hex_grass', x, z, 0, 1, y);
      rk.traverse(m => { if (m.isMesh) { if (!this.randMat) { this.randMat = m.material.clone(); this.randMat.color.setRGB(0.34, 0.48, 0.32); } m.material = this.randMat; } });
      if (Math.abs(z - zBank) < 2.4 && Math.abs(x) < 9.5) continue;
      const h = hash(c + 50, r + 50, 7), rot = h * 9;
      if (d >= 2 && h < 0.55) this.kachel(h < 0.14 ? 'mountain_A_grass_trees' : h < 0.28 ? 'hills_A_trees' : h < 0.42 ? 'trees_A_large' : 'trees_B_large', x, z, rot, 1, y);
      else if (h < 0.32) this.kachel(h < 0.1 ? 'trees_A_medium' : h < 0.2 ? 'tree_single_A' : h < 0.26 ? 'tree_single_B' : 'rock_single_A', x, z, rot, 1, y);
    }
    // Lager hinter beiden Seiten
    const [, zo] = this.weltPos(0, -1), [, zu] = this.weltPos(0, REIHEN + 1);
    this.kachel('building_castle_red', 0, zo - 3.2, 0, 1, -0.08); this.kachel('building_tower_A_red', -6.2, zo - 1.4, 0.4, 1, -0.08); this.kachel('building_tower_catapult_red', 6.2, zo - 1.6, -0.3, 1, -0.08);
    this.kachel('flag_red', -3.5, zo + 0.2, 0, 1, -0.03); this.kachel('flag_red', 3.5, zo + 0.2, 0, 1, -0.03);
    this.kachel('building_tower_A_yellow', -10.6, zu + 1.2, 0.3, 1, -0.1); this.kachel('building_barracks_yellow', 10.4, zu + 1, -0.5, 1, -0.1);
    this.kachel('tent', -9.4, zu - 1.4, 0.6, 1, -0.06); this.kachel('weaponrack', 9.2, zu - 2.4, -0.2, 1, -0.06); this.kachel('flag_yellow', -8.6, zu - 3, 0, 1, -0.06); this.kachel('barrel', 8.8, zu - 3.4, 0, 1, -0.06);
    // Bank: kleine Holzplatten
    this.bankObj = new T.Group();
    const holz = new T.MeshStandardMaterial({ color: '#7A6048', roughness: 0.9 }), seite = new T.MeshStandardMaterial({ color: '#4E3D2E', roughness: 0.9 });
    for (let i = 0; i < 8; i++) {
      const [x, z] = this.bankWelt(i), p = new T.Mesh(new T.CylinderGeometry(0.8, 0.86, 0.18, 6), [seite, holz, seite]);
      p.position.set(x, 0.02, z); p.rotation.y = Math.PI / 6; p.receiveShadow = true; p.castShadow = true; this.bankObj.add(p);
    }
    this.welt.add(this.bankObj);
    this.wolken = [];
    this.markGeo = new T.RingGeometry(0.8, 0.98, 6); this.markGeo.rotateX(-Math.PI / 2); this.markGeo.rotateY(Math.PI / 6);
  }

  // ---------- Größe und Kamera ----------
  groesse() {
    const dpr = Math.min(2, window.devicePixelRatio || 1), b = this.c.clientWidth, h = this.c.clientHeight;
    if (b !== this.b || h !== this.h || dpr !== this.dpr) {
      this.b = b; this.h = h; this.dpr = dpr;
      this.r.setPixelRatio(dpr); this.r.setSize(b, h, false);
      this.ueber.width = Math.round(b * dpr); this.ueber.height = Math.round(h * dpr);
      this.layout();
    }
  }
  setzeRand(r) { this.rand = r; this.layout(); }
  layout() {
    if (!this.b) return;
    const R = this.rand, frei = { x: R.links, y: R.oben, b: Math.max(50, this.b - R.links - R.rechts), h: Math.max(50, this.h - R.oben - R.unten) };
    const [, zb] = this.bankWelt(0), ziel = new T.Vector3(0, 0, this.bankZeigen ? 1.1 : 0), richtung = new T.Vector3(0, 1.3, 1).normalize();
    const ecken = [];
    for (const x of [-7.4, 7.4]) for (const z of [-7.2, this.bankZeigen ? zb + 0.9 : 7.2]) for (const y of [0, 1.5]) ecken.push(new T.Vector3(x, y, z));
    this.kamera.aspect = this.b / this.h; this.kamera.clearViewOffset();
    const stellen = d => { this.kamera.position.copy(ziel).addScaledVector(richtung, d); this.kamera.lookAt(ziel); this.kamera.updateProjectionMatrix(); this.kamera.updateMatrixWorld(); };
    const rahmenVon = () => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const e of ecken) { const p = e.clone().project(this.kamera), sx = (p.x + 1) / 2 * this.b, sy = (1 - p.y) / 2 * this.h; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); } return { x0, x1, y0, y1 }; };
    let lo = 8, hi = 160;
    for (let k = 0; k < 28; k++) { const d = (lo + hi) / 2; stellen(d); const q = rahmenVon(); if (q.x1 - q.x0 <= frei.b && q.y1 - q.y0 <= frei.h) hi = d; else lo = d; }
    stellen(hi);
    this.szene.fog.near = hi * 1.05; this.szene.fog.far = hi * 2.6;
    const q = rahmenVon();
    this.kamera.setViewOffset(this.b, this.h, (q.x0 + q.x1) / 2 - (frei.x + frei.b / 2), (q.y0 + q.y1) / 2 - (frei.y + frei.h / 2), this.b, this.h);
    this.kamera.updateProjectionMatrix();
    const [ax] = this.hexPos(0, 5), [bx] = this.hexPos(1, 5);
    this.s = Math.abs(bx - ax) / Math.sqrt(3);
  }
  bildschirm(x, y, z) { const p = new T.Vector3(x, y, z).project(this.kamera); return [(p.x + 1) / 2 * this.b, (1 - p.y) / 2 * this.h, p.z]; }
  hexPos(c, r) { const [x, z] = this.weltPos(c, r); return this.bildschirm(x, 0, z); }
  bankPos(i) { const [x, z] = this.bankWelt(i); return this.bildschirm(x, 0.1, z); }
  bodenUnter(sx, sy) {
    this.ray.setFromCamera(new T.Vector2(sx / this.b * 2 - 1, -(sy / this.h) * 2 + 1), this.kamera);
    const p = new T.Vector3(); return this.ray.ray.intersectPlane(this.ebene, p) ? p : null;
  }
  hexUnter(sx, sy) {
    const p = this.bodenUnter(sx, sy); if (!p) return null;
    let best = null, bd = Infinity;
    for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) { const [x, z] = this.weltPos(c, r), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = { c, r }; } }
    return bd < 1.12 ? best : null;
  }
  bankUnter(sx, sy) {
    if (!this.bankZeigen) return null;
    const p = this.bodenUnter(sx, sy);
    if (p) for (let i = 0; i < 8; i++) { const [x, z] = this.bankWelt(i); if (Math.hypot(p.x - x, p.z - z) < 0.95) return i; }
    const k = this.figurUnter(sx, sy);
    return k?.startsWith('b:') ? +k.split(':')[1] : null;
  }
  // Figur unter dem Zeiger: Schlüssel ('e<uid>', 'g<i>:<id>', 'b:<i>:<uid>', 'k<n>')
  figurUnter(sx, sy) {
    let best = null, bd = Infinity;
    for (const [k, f] of this.figuren) {
      if (f.tot || f.schwebt || !f.gesehen) continue;
      const p = f.gruppe.position, [x, yf] = this.bildschirm(p.x, p.y, p.z), [, yk] = this.bildschirm(p.x, p.y + 1.6 * f.obj.scale.x, p.z);
      if (sx < x - this.s * 0.6 || sx > x + this.s * 0.6 || sy < yk - 4 || sy > yf + this.s * 0.3) continue;
      const d = Math.abs(sx - x) + Math.abs(sy - (yf + yk) / 2) * 0.4;
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  }

  // ---------- Bild ----------
  figurFuer(key, def, stern, team) {
    let f = this.figuren.get(key);
    if (f && (f.def !== def || f.stern !== stern || f.team !== team)) { f.entsorgen(); f = null; this.figuren.delete(key); }
    if (!f) { f = new Figur(def, stern, team); this.szene.add(f.gruppe); this.figuren.set(key, f); }
    f.gesehen = true;
    return f;
  }
  zeichnen(zeit, sicht) {
    this.groesse();
    const dt = this.letzteZeit ? Math.min(0.1, zeit - this.letzteZeit) : 0; this.letzteZeit = zeit;
    const bank = !!sicht.z;
    if (bank !== this.bankZeigen) { this.bankZeigen = bank; this.layout(); }
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); this.g.clearRect(0, 0, this.b, this.h);
    if (!A.bereit || !this.welt) { this.r.render(this.szene, this.kamera); this.ladeText(); return; }
    this.bankObj.visible = this.bankZeigen;
    for (const w of this.wolken) { w.position.x += dt * 0.3; if (w.position.x > 30) w.position.x = -30; }
    const { z, kampf } = sicht, tempo = sicht.tempo || 1;
    this.tempoWert = tempo;
    if (kampf !== this.kampf) {
      for (const [k, f] of this.figuren) if (k.startsWith('k')) { f.entsorgen(); this.figuren.delete(k); }
      for (const o of this.geschossObj.values()) o.removeFromParent();
      this.geschossObj.clear(); this.kampf = kampf;
    }
    for (const f of this.figuren.values()) f.gesehen = false;
    const leisten = [];
    if (kampf) {
      const a = sicht.alpha || 0;
      for (const u of kampf.einheiten) {
        const f = this.figurFuer('k' + u.n, u.def, u.stern, u.team);
        const bt = u.bt < 1 ? Math.min(1, u.bt + a * DT / u.bd) : 1;
        const [x1, z1] = this.weltPos(u.vc, u.vr), [x2, z2] = this.weltPos(u.c, u.r);
        const x = x1 + (x2 - x1) * bt, zz = z1 + (z2 - z1) * bt, y = u.sprung && bt < 1 ? Math.sin(bt * Math.PI) * 2.2 : 0;
        if (!f.tot) f.gruppe.position.set(x, y, zz);
        if (u.tot && !f.tot) f.sterben();
        if (!u.tot) {
          f.spiele(bt < 1 && !u.sprung ? 'lauf' : 'idle');
          const ziel = kampf.einheiten[u.ziel];
          let blick = f.blick;
          if (bt < 1) blick = Math.atan2(x2 - x1, z2 - z1); else if (ziel && !ziel.tot) { const [zx, zz2] = this.weltPos(ziel.c, ziel.r); blick = Math.atan2(zx - x, zz2 - zz); }
          f.blick = blick;
          const d = Math.atan2(Math.sin(blick - f.obj.rotation.y), Math.cos(blick - f.obj.rotation.y));
          f.obj.rotation.y += d * Math.min(1, dt * 10);
          leisten.push({ f, u, team: u.team, stern: u.stern, items: u.items });
          this.zustandEffekte(f, u, zeit, dt * tempo);
        }
        f.update(dt * tempo);
      }
      this.geschosse(kampf, a);
    } else if (z) {
      for (const e of z.feld) {
        if (sicht.drag?.e === e) continue;
        const f = this.figurFuer('e' + e.uid, defVon(e.id), e.stern, 'a'), [x, zz] = this.weltPos(e.c, e.r);
        f.gruppe.position.set(x, 0, zz); f.spiele('idle'); f.obj.rotation.y = Math.PI;
        f.ring.material.opacity = sicht.auswahl === e.uid ? 1 : 0.8; f.ring.scale.setScalar(sicht.auswahl === e.uid ? 1.15 : 1);
        leisten.push({ f, e, team: 'a', stern: e.stern, items: e.items }); f.update(dt);
      }
      if (z.gegner && sicht.zeigeGegner !== false) z.gegner.einheiten.forEach((e, i) => {
        const f = this.figurFuer(`g${i}:${e.id}`, defVon(e.id), e.stern, 'b'), [x, zz] = this.weltPos(e.c, e.r);
        f.gruppe.position.set(x, 0, zz); f.spiele('idle'); f.obj.rotation.y = 0;
        leisten.push({ f, e, team: 'b', stern: e.stern, items: e.items }); f.update(dt);
      });
    }
    if (z) z.bank.forEach((e, i) => {
      if (!e || sicht.drag?.e === e) return;
      const f = this.figurFuer(`b:${i}:${e.uid}`, defVon(e.id), e.stern, 'a'), [x, zz] = this.bankWelt(i);
      f.gruppe.position.set(x, 0.11, zz); f.spiele('idle'); f.obj.rotation.y = Math.PI;
      f.ring.material.opacity = sicht.auswahl === e.uid ? 1 : 0.35;
      leisten.push({ f, e, team: 'a', stern: e.stern, items: e.items, bank: true }); f.update(dt);
    });
    if (sicht.drag) {
      const d = sicht.drag, p = this.bodenUnter(d.x, d.y + this.s * 0.4) || new T.Vector3();
      const f = this.figurFuer('ziehen' + d.e.uid, defVon(d.e.id), d.e.stern, 'a'); f.schwebt = true;
      f.gruppe.position.set(p.x, 0.6 + Math.sin(zeit * 6) * 0.08, p.z); f.obj.rotation.y = Math.PI; f.spiele('idle'); f.update(dt);
    }
    for (const m of this.markierungen) { m.removeFromParent(); m.material.dispose(); }
    this.markierungen = [];
    if (sicht.drag || sicht.auswahl) {
      for (let r = 4; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) this.markieren(c, r, '#EBC77E', 0.25);
      if (sicht.hover?.c != null) this.markieren(sicht.hover.c, sicht.hover.r, sicht.hover.r >= 4 ? '#FFF1C9' : '#E0675C', 0.95);
    }
    for (const [k, f] of this.figuren) if (!f.gesehen) { f.entsorgen(); this.figuren.delete(k); }
    this.effekteBewegen(dt);
    this.r.render(this.szene, this.kamera);
    for (const l of leisten) this.leiste(l);
    this.zahlenZeichnen();
  }
  markieren(c, r, farbe, alpha) {
    const [x, z] = this.weltPos(c, r), m = new T.Mesh(this.markGeo, new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: alpha, depthWrite: false }));
    m.position.set(x, 0.05, z); this.szene.add(m); this.markierungen.push(m);
  }
  ladeText() {
    const g = this.g; g.fillStyle = 'rgba(231,234,230,.55)'; g.font = '600 14px Figtree, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('Das Schlachtfeld wird geladen …', this.rand.links + (this.b - this.rand.links - this.rand.rechts) / 2, this.h / 2);
  }

  // Leben, Mana, Sterne über einer Figur (2D)
  leiste({ f, u, team, stern, items, bank }) {
    const g = this.g, p = f.gruppe.position, hoehe = 1.75 * f.obj.scale.x;
    const [x, y] = this.bildschirm(p.x, p.y + hoehe + 0.25, p.z);
    const bw = Math.max(28, Math.min(48, this.s * 1.0));
    if (!bank) {
      const hp = u ? Math.max(0, u.hp / u.max) : 1, mana = u ? u.mana / u.maxMana : 0;
      g.fillStyle = 'rgba(12,14,15,.82)'; g.beginPath(); g.roundRect(x - bw / 2 - 1.5, y - 1.5, bw + 3, 8.5, 2.5); g.fill();
      g.fillStyle = team === 'a' ? '#8FCB76' : '#E0675C'; g.fillRect(x - bw / 2, y, bw * hp, 3.8);
      if (u?.schild > 0) { g.fillStyle = 'rgba(225,238,248,.95)'; g.fillRect(x - bw / 2 + bw * hp, y, Math.min(bw * (1 - hp), bw * u.schild / u.max), 3.8); }
      g.fillStyle = '#6FAEE0'; g.fillRect(x - bw / 2, y + 4.6, bw * mana, 1.9);
    }
    const sy = bank ? y + 6 : y - 7;
    for (let k = 0; k < stern; k++) sternZeichnen(g, x + (k - (stern - 1) / 2) * 9, sy, 3.7, stern === 3 ? '#F3D07A' : stern === 2 ? '#DCE2E6' : '#B8905E');
    (items || []).forEach((it, k) => { g.fillStyle = '#E8C77A'; g.beginPath(); g.arc(x + bw / 2 + 6, y + 2 + k * 6, 2.5, 0, Math.PI * 2); g.fill(); });
  }

  // ---------- Kampf: Ereignisse ----------
  ereignisse(kampf) {
    if (!A.bereit) { kampf.ereignisse.length = 0; return; }
    for (const e of kampf.ereignisse) {
      const u = e.an != null && e.an >= 0 ? kampf.einheiten[e.an] : null, von = e.von != null ? kampf.einheiten[e.von] : null;
      const fu = u && this.figuren.get('k' + u.n), fv = von && this.figuren.get('k' + von.n);
      const pos = x => { const [wx, wz] = this.weltPos(x.c, x.r); return new T.Vector3(wx, 0, wz); };
      if (e.art === 'treffer' && u) {
        if (fu) fu.blitz = 0.18;
        const farbe = e.typ === 'brand' ? '#F5A04A' : e.typ === 'gift' ? '#A6D47A' : e.typ === 'magie' ? '#C3B2FF' : e.typ === 'dornen' ? '#C9C2B8' : e.krit ? '#FFD36E' : '#F6F2E8';
        this.zahl(pos(u), String(e.wert), farbe, e.krit ? 1.4 : e.typ === 'brand' || e.typ === 'gift' ? 0.8 : 1);
        if (e.typ === 'hieb' || e.krit) this.funken(pos(u).setY(1), e.krit ? '#FFD36E' : '#F2E6CF', e.krit ? 12 : 6, 2.2);
      } else if (e.art === 'heilung' && u) { this.zahl(pos(u), '+' + e.wert, '#8FE08A', 0.95); this.funken(pos(u).setY(0.4), '#8FE08A', 10, 1.2, -1.6); }
      else if (e.art === 'ausweichen' && u) { this.zahl(pos(u), 'ausgewichen', '#B5BEC1', 0.7); if (fu && fu.einmalBis <= 0) fu.einmal('Dodge_Left', 1.6); }
      else if (e.art === 'angriff' && fv) fv.einmal(bewegungVon(von.def, fv.waffen, 'angriff'), von.reich > 1 ? 1.6 : 1.5);
      else if (e.art === 'tod' && u) this.funken(pos(u).setY(0.5), '#C8C2B6', 16, 2.5);
      else if (e.art === 'zauber' && fv) {
        const farbe = ORB[von.def.bande], p = pos(von);
        fv.einmal(bewegungVon(von.def, fv.waffen, 'zauber'), 1.4);
        this.ring(p, farbe, 1.4, 0.55);
        this.zahl(p, von.def.f.name, farbe, 0.8, true);
        if (e.f === 'flaeche' || e.f === 'erdstoss' || e.f === 'wirbel') { const q = e.f === 'flaeche' && u ? pos(u) : p, gross = von.def.f.gross ? 4.2 : 2.6; this.ring(q, e.f === 'erdstoss' ? '#E0C690' : farbe, gross, 0.7); this.funken(q.clone().setY(0.4), e.f === 'erdstoss' ? '#C9B48A' : farbe, 26, 4); }
        if (['heilen', 'nebelwand', 'bollwerk', 'schildreihe'].includes(e.f)) this.ring(p, farbe, 3.2, 0.9);
        if (e.f === 'raserei') this.funken(p.clone().setY(0.8), '#FFB060', 18, 2.5);
      } else if (e.art === 'wolke') { const [x, z] = this.weltPos(e.c, e.r); this.wolke(new T.Vector3(x, 0, z)); }
      else if (e.art === 'nebel') for (const v of kampf.einheiten) if (!v.tot && v.team !== e.team) this.wolke(pos(v), 0.6);
    }
    kampf.ereignisse.length = 0;
  }
  zustandEffekte(f, u, zeit, dt) {
    if (!dt) return;
    const p = f.gruppe.position;
    if (u.dots.some(d => d.art === 'brand') && Math.random() < dt * 14) this.partikel(new T.Vector3(p.x + (Math.random() - 0.5) * 0.5, 0.5 + Math.random() * 0.6, p.z + (Math.random() - 0.5) * 0.5), Math.random() < 0.5 ? '#FF9A3C' : '#FFD27A', new T.Vector3(0, 1.4, 0), 0.6, 0.28);
    if (u.dots.some(d => d.art === 'gift') && Math.random() < dt * 9) this.partikel(new T.Vector3(p.x + (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.8, p.z + (Math.random() - 0.5) * 0.6), '#9DD46E', new T.Vector3(0, 0.6, 0), 0.9, 0.22);
    if (u.stun > 0 && Math.random() < dt * 8) { const a = zeit * 6; this.partikel(new T.Vector3(p.x + Math.cos(a) * 0.35, 1.9, p.z + Math.sin(a) * 0.35), '#F6DE8A', new T.Vector3(0, 0, 0), 0.4, 0.18); }
    if (u.schild > 0) {
      if (!f.schild) { f.schild = new T.Mesh(new T.SphereGeometry(0.85, 20, 14), new T.MeshBasicMaterial({ color: '#A8D4F0', transparent: true, opacity: 0.18, depthWrite: false })); f.schild.position.y = 0.85; f.gruppe.add(f.schild); }
      f.schild.visible = true; f.schild.material.opacity = 0.14 + 0.05 * Math.sin(zeit * 5);
    } else if (f.schild) f.schild.visible = false;
  }

  // ---------- Effekte ----------
  partikel(pos, farbe, v, dauer, gr = 0.3, schwer = 0) {
    const m = new T.Sprite(new T.SpriteMaterial({ map: this.partikelTex, color: farbe, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    m.position.copy(pos); m.scale.setScalar(gr); this.szene.add(m);
    this.effekte.push({ art: 'p', o: m, v: v.clone(), t: 0, dauer, gr, schwer });
  }
  funken(pos, farbe, n, kraft, schwer = 4) {
    for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2, s = kraft * (0.4 + Math.random() * 0.6); this.partikel(pos, farbe, new T.Vector3(Math.cos(a) * s, 1 + Math.random() * kraft, Math.sin(a) * s), 0.5 + Math.random() * 0.4, 0.22 + Math.random() * 0.18, schwer); }
  }
  ring(pos, farbe, gross, dauer) {
    const m = new T.Mesh(new T.RingGeometry(0.75, 1, 48), new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos).setY(0.07); this.szene.add(m);
    this.effekte.push({ art: 'r', o: m, t: 0, dauer, gross });
  }
  wolke(pos, gross = 1) {
    for (let k = 0; k < 7; k++) {
      const m = new T.Sprite(new T.SpriteMaterial({ map: this.partikelTex, color: k % 2 ? '#7FAE58' : '#9CC86E', transparent: true, opacity: 0, depthWrite: false }));
      m.position.set(pos.x + (Math.random() - 0.5) * 2.2 * gross, 0.4 + Math.random() * 0.5, pos.z + (Math.random() - 0.5) * 2.2 * gross); m.scale.setScalar(1.4 * gross); this.szene.add(m);
      this.effekte.push({ art: 'w', o: m, t: 0, dauer: 2.4 + Math.random() * 0.5 });
    }
  }
  effekteBewegen(dt) {
    const t = dt * (this.kampf ? Math.min(2, this.tempoWert) : 1);
    this.effekte = this.effekte.filter(e => {
      e.t += t; const p = e.t / e.dauer;
      if (p >= 1) { e.o.removeFromParent(); e.o.material.dispose(); if (e.art === 'r') e.o.geometry.dispose(); return false; }
      if (e.art === 'p') { e.o.position.addScaledVector(e.v, t); e.v.y -= e.schwer * t; e.o.material.opacity = 1 - p; e.o.scale.setScalar(e.gr * (1 - p * 0.4)); }
      else if (e.art === 'r') { e.o.scale.setScalar(0.3 + e.gross * p); e.o.material.opacity = 0.9 * (1 - p); }
      else if (e.art === 'w') { e.o.material.opacity = Math.sin(p * Math.PI) * 0.42; e.o.position.y += t * 0.15; }
      return true;
    });
  }
  geschosse(kampf, a) {
    const t = kampf.zeit + a * DT, aktiv = new Set();
    for (const x of kampf.geschosse) {
      if (x.fertig || t < x.start || x.aussehen === 'hieb') continue;
      aktiv.add(x);
      let o = this.geschossObj.get(x);
      const von = kampf.einheiten[x.von], an = kampf.einheiten[x.an];
      if (!o) {
        if (x.aussehen === 'pfeil' || x.aussehen === 'bolzen') {
          o = new T.Group();
          const schaft = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.7, 5), new T.MeshStandardMaterial({ color: '#8A6A48' })); schaft.rotation.x = Math.PI / 2;
          const spitze = new T.Mesh(new T.ConeGeometry(0.06, 0.16, 6), new T.MeshStandardMaterial({ color: '#D8D4CC', metalness: 0.6, roughness: 0.4 })); spitze.rotation.x = Math.PI / 2; spitze.position.z = 0.42;
          o.add(schaft, spitze);
        } else {
          const farbe = x.brennt ? '#FF9A3C' : x.giftig ? '#A6E070' : x.aussehen === 'salve' && von.def.bande === 'salz' ? '#F5D27A' : ORB[von.def.bande];
          o = new T.Sprite(new T.SpriteMaterial({ map: this.partikelTex, color: farbe, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); o.scale.setScalar(0.75); o.userData.farbe = farbe;
        }
        this.szene.add(o); this.geschossObj.set(x, o);
      }
      const p = Math.min(1, (t - x.start) / (x.ankunft - x.start));
      const [x1, z1] = this.weltPos(x.vc, x.vr), [x2, z2] = this.weltPos(an.c, an.r);
      const pos = new T.Vector3(x1 + (x2 - x1) * p, 1.1 + Math.sin(p * Math.PI) * (x.aussehen === 'pfeil' ? 0.9 : 0.35), z1 + (z2 - z1) * p);
      o.position.copy(pos);
      if (o.isGroup) o.lookAt(x2, 1.1, z2);
      else if (Math.random() < 0.5) this.partikel(pos, o.userData.farbe, new T.Vector3(0, 0.3, 0), 0.25, 0.34);
      if (p >= 1 && !x.einschlag) { x.einschlag = true; if (!o.isGroup) this.funken(pos, o.userData.farbe, 8, 2); }
    }
    for (const [x, o] of this.geschossObj) if (!aktiv.has(x)) { o.removeFromParent(); this.geschossObj.delete(x); }
  }
  zahl(pos, text, farbe, gross = 1, name = false) { this.zahlen.push({ pos: pos.clone().setY(name ? 2.5 : 2.1), dx: (Math.random() - 0.5) * 14, text, farbe, gross, name, t0: performance.now() / 1000, dauer: name ? 1.2 : 0.95 }); }
  zahlenZeichnen() {
    const g = this.g, jetzt = performance.now() / 1000;
    this.zahlen = this.zahlen.filter(z => jetzt - z.t0 < z.dauer);
    for (const z of this.zahlen) {
      const p = (jetzt - z.t0) / z.dauer, [x, y] = this.bildschirm(z.pos.x, z.pos.y, z.pos.z);
      g.globalAlpha = p < 0.12 ? p / 0.12 : 1 - Math.max(0, (p - 0.6) / 0.4);
      const gr = (z.name ? 13 : 15) * z.gross * (p < 0.15 ? 1 + (0.15 - p) * 2.5 : 1);
      g.font = `${z.name ? 700 : 800} ${Math.round(gr)}px ${z.name ? 'Alegreya, Georgia, serif' : 'Figtree, system-ui, sans-serif'}`;
      g.textAlign = 'center'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(10,12,13,.85)'; g.lineJoin = 'round';
      const yy = y - p * (z.name ? 12 : 30);
      g.strokeText(z.text, x + z.dx, yy); g.fillStyle = z.farbe; g.fillText(z.text, x + z.dx, yy);
    }
    g.globalAlpha = 1;
  }
}

function sternZeichnen(g, x, y, r, farbe) {
  g.fillStyle = farbe; g.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill(); g.strokeStyle = 'rgba(20,16,10,.6)'; g.lineWidth = 0.8; g.stroke();
}

// ---------- Porträts für Karten und Dialoge ----------
let pr = null;
const portraetCache = new Map(), warteschlange = [];
function portraetBild(def) {
  if (portraetCache.has(def.id)) return portraetCache.get(def.id);
  if (!pr) {
    const c = document.createElement('canvas'); c.width = 192; c.height = 224;
    const r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.setClearColor(0x000000, 0);
    const szene = new T.Scene(); szene.add(new T.HemisphereLight('#E6EEF4', '#4A3E32', 1.6));
    const l = new T.DirectionalLight('#FFE6C4', 2.4); l.position.set(-2, 3, 4); szene.add(l);
    const kam = new T.PerspectiveCamera(26, 192 / 224, 0.1, 50); kam.position.set(0.9, 1.45, 4.2); kam.lookAt(0, 0.95, 0);
    pr = { c, r, szene, kam };
  }
  const f = new Figur(def, 1, 'a');
  f.ring.visible = false; f.obj.scale.setScalar(0.72); f.obj.rotation.y = 0.35;
  pr.szene.add(f.gruppe); f.mixer.update(0.4);
  pr.r.render(pr.szene, pr.kam);
  const bild = document.createElement('canvas'); bild.width = 192; bild.height = 224; bild.getContext('2d').drawImage(pr.c, 0, 0);
  f.entsorgen();
  portraetCache.set(def.id, bild);
  return bild;
}
function portraetMalen(canvas, def) {
  const bild = portraetBild(def), dpr = Math.min(2, window.devicePixelRatio || 1), b = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
  canvas.width = Math.round(b * dpr); canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d'), sk = Math.min(canvas.width / bild.width, canvas.height / bild.height);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bild, (canvas.width - bild.width * sk) / 2, canvas.height - bild.height * sk, bild.width * sk, bild.height * sk);
}
export function portraet(canvas, def) {
  if (!def) return;
  if (A.bereit) { portraetMalen(canvas, def); return; }
  warteschlange.push([canvas, def]);
}
geladen.then(() => { for (const [c, d] of warteschlange.splice(0)) if (c.isConnected) portraetMalen(c, d); });
export const bandenFarbe = b => BANDEN[b]?.farbe;
