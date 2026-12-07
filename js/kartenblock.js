// Kartenblock: die Lore-Weltkarte als Block, wie aus dem Boden geschnitten.
// Lädt weltkarte_block.glb (Licht und Schatten sind eingerechnet, darum unbeleuchtete Materialien),
// zeigt Marken als Beschriftungen, fliegt per Klick leicht heran, blendet Ebenen ein und aus
// und legt ein pulsierendes Glühen auf den Schlund und ziehenden Nebel über die Kluftmark.
//
// Verwendung:
//   import { kartenblock } from './kartenblock.js?v=2.13.3';
//   const karte = await kartenblock(canvas, { basis: 'karte', ebene: divFuerBeschriftungen });
//   karte.fliegeZu('graufurt'); karte.gesamt(); karte.ebene('Ebene_Siechenmauer', false);
//   karte.markiere(['schlund', 'kluftmark']); karte.beiKlick = id => { ... };
//   karte.setzeJahr(1472);   // Grenzen der Mächte und Marken für dieses Jahr (Standard 1927)
//   karte.grenzen(true);     // Grenzfärbung ein- und ausblenden (Start: Option grenzen, Standard aus)
import * as T from '../vendor/drei.js?v=2.13.3';

const START = { x: 0, y: -2, z: 5, abstand: 178, gier: 0, neigung: 0.66 };

function weichesBild(innen, aussen, groesse = 128) {
  const c = document.createElement('canvas'); c.width = c.height = groesse;
  const g = c.getContext('2d'), r = groesse / 2;
  const v = g.createRadialGradient(r, r, 0, r, r, r);
  v.addColorStop(0, innen); v.addColorStop(1, aussen);
  g.fillStyle = v; g.fillRect(0, 0, groesse, groesse);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

function wolkenBild(saat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  let s = saat; const zufall = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 40; i++) {
    const x = 128 + (zufall() - 0.5) * 120, y = 128 + (zufall() - 0.5) * 70, r = 30 + zufall() * 50;
    const v = g.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, 'rgba(150,172,138,0.13)'); v.addColorStop(1, 'rgba(150,172,138,0)');
    g.fillStyle = v; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

export async function kartenblock(canvas, { basis = '.', ebene = null, start = START, jahr: startJahr = 1927, grenzen: grenzenStart = false } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color('#161817');
  const kamera = new T.PerspectiveCamera(30, 1, 2, 1000);

  const [gltf, markenDaten, grenzDaten] = await Promise.all([
    new T.GLTFLoader().loadAsync(`${basis}/weltkarte_block.glb`),
    fetch(`${basis}/marken.json`).then(r => r.json()),
    grenzenLaden(basis),
  ]);
  scene.add(gltf.scene);
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const ebenen = {};
  gltf.scene.traverse(o => {
    if (o.isMesh && o.material.map) { o.material.map.anisotropy = Math.min(8, aniso); o.material.map.needsUpdate = true; }
    if (o.name.startsWith('Ebene_') && !o.name.endsWith('_Kreuze')) ebenen[o.name] = o;
  });

  // weicher Schatten unter dem Block
  const schatten = new T.Mesh(new T.PlaneGeometry(150, 135), new T.MeshBasicMaterial({ map: weichesBild('rgba(0,0,0,0.75)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false }));
  schatten.rotation.x = -Math.PI / 2; schatten.position.y = -7.2; scene.add(schatten);

  const marken = markenDaten.marken;
  const nach = Object.fromEntries(marken.map(m => [m.id, m]));
  let jahr = startJahr;
  const zuSehen = m => jahr == null || ((m.von == null || jahr >= m.von) && (m.bis == null || jahr < m.bis));

  // Grenzen der Mächte: eine durchsichtige Schicht auf der Oberseite, je Jahr neu gemalt
  let grenzSchicht = null, malen = null;
  if (grenzDaten) {
    let oben = null;
    gltf.scene.traverse(o => { if (o.isMesh && o.name.startsWith('Karte_Oben')) oben = oben || o; });
    if (oben) {
      ({ schicht: grenzSchicht, malen } = grenzenBauen(grenzDaten, renderer));
      grenzSchicht.geometry = oben.geometry;
      oben.add(grenzSchicht);
    }
  }

  // Schlund: pulsierendes Glühen und Irrlichter
  const s = nach.schlund;
  const glut = new T.Sprite(new T.SpriteMaterial({ map: weichesBild('rgba(170,255,140,1)', 'rgba(60,140,60,0)'), color: '#b8f5a0', blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
  glut.position.set(s.x, s.y + 0.3, s.z); glut.scale.set(3.2, 3.2, 1); scene.add(glut);
  const irrTex = weichesBild('rgba(230,255,200,1)', 'rgba(120,200,100,0)', 64);
  const irrlichter = [];
  for (let i = 0; i < 14; i++) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: irrTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.userData = { w: Math.random() * 6.28, r: 0.5 + Math.random() * 2.2, ph: Math.random() * 10, h: 0.3 + Math.random() * 0.7 };
    sp.scale.set(0.35, 0.35, 1); scene.add(sp); irrlichter.push(sp);
  }
  // Nebel über der Kluftmark
  const k = nach.kluftmark;
  const nebel = [];
  for (let i = 0; i < 9; i++) {
    const n = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: wolkenBild(7 + i * 13), transparent: true, depthWrite: false, opacity: 0.9 }));
    n.rotation.x = -Math.PI / 2;
    const w = (i / 9) * 6.28;
    n.userData = { x: k.x + Math.cos(w) * 1.6, z: k.z + Math.sin(w) * 1.2, ph: i * 1.7 };
    n.scale.set(5 + (i % 3) * 1.5, 3.2 + (i % 2), 1);
    n.position.set(n.userData.x, k.y + 0.35 + i * 0.04, n.userData.z);
    scene.add(n); nebel.push(n);
  }

  // Beschriftungen
  // Jede Marke hat einen Punkt (immer, solange im Bild) und einen Namen. Namen werden nach Rang gesetzt;
  // ein Name, der einen schon gesetzten überdecken würde, bleibt aus (der Punkt bleibt anklickbar).
  const RANG = { schlund: 1, macht: 2, stadt: 3, schlacht: 4, region: 5 };
  const ohnePunkt = new Set(['macht', 'region']);
  const schilder = [];
  if (ebene) {
    for (const m of marken) {
      if (m.art === 'ebene') continue;
      const klick = e => { e.stopPropagation(); fliegeZu(m.id); api.beiKlick && api.beiKlick(m.id); };
      const kl = `marke-${m.art}${m.vorschlag ? ' marke-vorschlag' : ''}`;
      const punkt = ohnePunkt.has(m.art) ? null : document.createElement('button');
      if (punkt) { punkt.className = `punkt ${kl}`; punkt.title = m.name; punkt.setAttribute('aria-label', m.name); punkt.addEventListener('click', klick); ebene.appendChild(punkt); }
      const d = document.createElement('button');
      d.className = `marke ${kl}`; d.textContent = m.name; d.dataset.id = m.id;
      d.addEventListener('click', klick);
      ebene.appendChild(d);
      schilder.push({ m, d, punkt, p: new T.Vector3(m.x, m.y + 0.12, m.z), rang: RANG[m.art] || 6, w: 0, h: 0 });
    }
  }

  // Kamera: Ziel, Abstand, Gier, Neigung; weich zum Soll
  const ist = { ziel: new T.Vector3(start.x, start.y, start.z), abstand: start.abstand, gier: start.gier, neigung: start.neigung };
  const soll = { ziel: ist.ziel.clone(), abstand: ist.abstand, gier: ist.gier, neigung: ist.neigung };
  const GRENZE = { abstand: [26, 600], gier: [-0.9, 0.9], neigung: [0.42, 1.3] };
  let amStart = true;   // bis zur ersten Bewegung passt sich die Gesamtansicht der Fenstergröße an
  function startAbstand() {
    const fw = breite - Math.min(rand.rechts, breite * 0.6), fh = hoehe - Math.min(rand.unten, hoehe * 0.6);
    if (!(fw > 0 && fh > 0)) return start.abstand;
    // der ganze Block soll in den freien Bereich passen (Breite rund 112, Tiefe schräg gesehen rund 72)
    const t = Math.tan(kamera.fov * Math.PI / 360), voll = hoehe + Math.min(rand.unten, hoehe * 0.6);
    return klemm(Math.max(start.abstand, 56 / (t * fw / voll), 36 / (t * fh / voll)), GRENZE.abstand);
  }
  const klemm = (v, [a, b]) => Math.min(b, Math.max(a, v));
  function kameraSetzen() {
    const c = Math.cos(ist.neigung);
    kamera.position.set(Math.sin(ist.gier) * c, Math.sin(ist.neigung), Math.cos(ist.gier) * c).multiplyScalar(ist.abstand).add(ist.ziel);
    kamera.lookAt(ist.ziel);
  }
  function fliegeZu(id, abstand) {
    const m = nach[id]; if (!m) return;
    if (abstand === undefined) abstand = m.art === 'macht' || m.art === 'stadt' ? 48 : m.art === 'region' || m.art === 'schlund' ? 40 : 32;
    amStart = false; soll.ziel.set(m.x, Math.max(m.y, 0), m.z); soll.abstand = abstand; soll.neigung = 0.9;
  }
  // mehrere Marken: auf ihre Mitte, Abstand nach Ausdehnung
  function zeige(ids) {
    const ms = ids.map(i => nach[i]).filter(Boolean); if (!ms.length) return;
    if (ms.length === 1) return fliegeZu(ms[0].id);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const m of ms) { x0 = Math.min(x0, m.x); x1 = Math.max(x1, m.x); z0 = Math.min(z0, m.z); z1 = Math.max(z1, m.z); }
    amStart = false; soll.ziel.set((x0 + x1) / 2, 0.2, (z0 + z1) / 2);
    soll.abstand = klemm(Math.max(x1 - x0, (z1 - z0) * 1.6) * 2.6 + 30, GRENZE.abstand); soll.neigung = 0.9;
  }
  // Neu ausrichten: Mitte, Drehung, Neigung und Abstand wie beim Öffnen; danach passt sich die Ansicht wieder der Fenstergröße an
  function gesamt() { amStart = true; soll.ziel.set(start.x, start.y, start.z); soll.abstand = startAbstand(); soll.gier = start.gier; soll.neigung = start.neigung; }

  // Maus: Ziehen dreht leicht, Rad zoomt, Ziehen mit Umschalt oder rechter Taste verschiebt.
  // Finger: einer dreht, zwei zoomen (Abstand) und drehen (Winkel), verschoben wird mit Fingern nicht.
  let zug = null;
  const finger = new Map();
  let zwei = null;   // Start der Zwei-Finger-Geste
  function zweiStart() {
    const [a, b] = [...finger.values()];
    zwei = { d: Math.hypot(b.x - a.x, b.y - a.y) || 1, w: Math.atan2(b.y - a.y, b.x - a.x), abstand: soll.abstand, gier: soll.gier };
  }
  canvas.addEventListener('pointerdown', e => {
    amStart = false; canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (finger.size === 2) zweiStart();
      zug = finger.size === 1 ? { x: e.clientX, y: e.clientY, schieben: false } : null;
      return;
    }
    zug = { x: e.clientX, y: e.clientY, schieben: e.shiftKey || e.button === 2 };
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && finger.has(e.pointerId)) {
      finger.get(e.pointerId).x = e.clientX; finger.get(e.pointerId).y = e.clientY;
      if (finger.size >= 2 && zwei) {
        const [a, b] = [...finger.values()];
        const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, w = Math.atan2(b.y - a.y, b.x - a.x);
        let dw = w - zwei.w; dw = Math.atan2(Math.sin(dw), Math.cos(dw));
        soll.abstand = klemm(zwei.abstand * zwei.d / d, GRENZE.abstand);
        soll.gier = klemm(zwei.gier - dw, GRENZE.gier);
        return;
      }
    }
    if (!zug) return;
    const dx = e.clientX - zug.x, dy = e.clientY - zug.y; zug.x = e.clientX; zug.y = e.clientY;
    if (zug.schieben) {
      const f = soll.abstand / 900;
      soll.ziel.x = klemm(soll.ziel.x - (dx * Math.cos(soll.gier) + dy * Math.sin(soll.gier)) * f, [-50, 50]);
      soll.ziel.z = klemm(soll.ziel.z - (dy * Math.cos(soll.gier) - dx * Math.sin(soll.gier)) * f, [-44, 44]);
    } else {
      const k = e.pointerType === 'touch' ? 0.005 : 0.003;
      soll.gier = klemm(soll.gier - dx * k, GRENZE.gier);
      soll.neigung = klemm(soll.neigung + dy * k, GRENZE.neigung);
    }
  });
  const los = e => {
    if (e.pointerType !== 'touch') { zug = null; return; }
    finger.delete(e.pointerId);
    if (finger.size >= 2) zweiStart();
    else { zwei = null; const f = [...finger.values()][0]; zug = f ? { x: f.x, y: f.y, schieben: false } : null; }
  };
  canvas.addEventListener('pointerup', los);
  canvas.addEventListener('pointercancel', los);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); amStart = false; soll.abstand = klemm(soll.abstand * Math.exp(e.deltaY * 0.001), GRENZE.abstand); }, { passive: false });

  function markiere(ids = []) {
    const set = new Set(ids);
    for (const sc of schilder) { const an = set.has(sc.m.id); sc.aktiv = an; sc.d.classList.toggle('aktiv', an); if (sc.punkt) sc.punkt.classList.toggle('aktiv', an); }
  }
  // Platz für Tafeln über der Karte: die Mitte rückt in den freien Bereich
  const rand = { rechts: 0, unten: 0 };
  function setzeRand(rechts = 0, unten = 0) { rand.rechts = rechts; rand.unten = unten; breite = -1; }
  function ebeneZeigen(name, an) { if (ebenen[name]) ebenen[name].visible = an; }

  let breite = 0, hoehe = 0, zeit = 0, letzt = performance.now(), lauf = true, pausiert = false;
  const v = new T.Vector3();
  function bild() {
    if (!lauf || pausiert) return;
    const jetzt = performance.now(), dt = Math.min(0.05, (jetzt - letzt) / 1000); letzt = jetzt; zeit += dt;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) { requestAnimationFrame(bild); return; }
    if (w !== breite || h !== hoehe) {
      breite = w; hoehe = h; renderer.setSize(w, h, false);
      for (const sc of schilder) sc.w = 0;   // Schriftgröße hängt an der Fensterbreite: neu messen
      const r = Math.min(rand.rechts, w * 0.6), u = Math.min(rand.unten, h * 0.6);
      kamera.aspect = (w + r) / (h + u);
      if (r || u) kamera.setViewOffset(w + r, h + u, r, u, w, h); else kamera.clearViewOffset();
      kamera.updateProjectionMatrix();
      if (amStart) ist.abstand = soll.abstand = startAbstand();
    }
    const a = 1 - Math.exp(-dt * 3.2);
    ist.ziel.lerp(soll.ziel, a); ist.abstand += (soll.abstand - ist.abstand) * a; ist.gier += (soll.gier - ist.gier) * a; ist.neigung += (soll.neigung - ist.neigung) * a;
    kameraSetzen();
    glut.material.opacity = 0.55 + 0.3 * Math.sin(zeit * 1.7) + 0.1 * Math.sin(zeit * 4.3);
    for (const sp of irrlichter) {
      const u = sp.userData, ww = u.w + zeit * 0.25 + Math.sin(zeit * 0.6 + u.ph) * 0.4;
      sp.position.set(s.x + Math.cos(ww) * u.r, s.y + u.h + Math.sin(zeit * 1.4 + u.ph) * 0.15, s.z + Math.sin(ww) * u.r * 0.8);
      sp.material.opacity = 0.35 + 0.65 * Math.abs(Math.sin(zeit * 2 + u.ph));
    }
    for (const n of nebel) {
      const u = n.userData;
      n.position.x = u.x + Math.sin(zeit * 0.05 + u.ph) * 0.8; n.position.z = u.z + Math.cos(zeit * 0.04 + u.ph) * 0.5;
      n.material.opacity = 0.32 + 0.14 * Math.sin(zeit * 0.2 + u.ph);
    }
    const nebelAn = zuSehen(k);
    for (const n of nebel) n.visible = nebelAn;
    renderer.render(scene, kamera);
    beschriften();
    requestAnimationFrame(bild);
  }
  requestAnimationFrame(bild);

  // fern: Mächte und der Schlund; mittel: Städte, Schlachten, Gebiet; nah: alle Orte
  let fern = true;
  const rang = sc => fern && sc.m.art === 'macht' ? 0 : sc.rang;
  function beschriften() {
    fern = ist.abstand > 95; const mittel = ist.abstand > 55;
    const gesetzt = [];
    const rechtsFrei = breite - Math.min(rand.rechts, breite * 0.6), untenFrei = hoehe - Math.min(rand.unten, hoehe * 0.6);
    const liste = schilder.map(sc => {
      v.copy(sc.p).project(kamera);
      sc.sx = (v.x + 1) / 2 * breite; sc.sy = (1 - v.y) / 2 * hoehe;
      sc.imBild = v.z < 1 && sc.sx > -40 && sc.sx < breite - Math.min(rand.rechts, breite * 0.6) + 10 && sc.sy > -40 && sc.sy < hoehe - Math.min(rand.unten, hoehe * 0.6) + 10;
      return sc;
    }).sort((a, b) => (b.aktiv ? 1 : 0) - (a.aktiv ? 1 : 0) || rang(a) - rang(b));
    for (const sc of liste) {
      const art = sc.m.art;
      if (!zuSehen(sc.m)) {
        if (sc.punkt) sc.punkt.style.display = 'none';
        sc.d.style.display = 'none'; continue;
      }
      const punktAn = sc.imBild && (sc.aktiv || (fern ? art !== 'macht' && !sc.m.vorschlag : art !== 'macht'));
      if (sc.punkt) {
        sc.punkt.style.display = punktAn ? '' : 'none';
        if (punktAn) sc.punkt.style.transform = `translate(${sc.sx.toFixed(1)}px, ${sc.sy.toFixed(1)}px)`;
      }
      let nameAn = sc.imBild && (sc.aktiv || (fern ? art === 'macht' || art === 'schlund' : mittel ? sc.rang <= 5 && art !== 'macht' : art !== 'macht'));
      if (nameAn) {
        if (!sc.w) { sc.d.style.display = ''; sc.w = sc.d.offsetWidth; sc.h = sc.d.offsetHeight; }
        // Lagen der Reihe nach probieren: über dem Punkt, darunter, rechts, links (Mächte und Gebiete: mittig, darüber, darunter)
        const { sx, sy, w, h } = { sx: sc.sx, sy: sc.sy, w: sc.w, h: sc.h };
        // Schilder bleiben ganz im freien Bild (auf dem Handy ragten lange Namen sonst über den Rand)
        const einpassen = ([x, y]) => [Math.max(4, Math.min(x, rechtsFrei - w - 4)), Math.max(4, Math.min(y, untenFrei - h - 4))];
        const lagen = (art === 'macht' || art === 'region'
          ? [[sx - w / 2, sy - h / 2], [sx - w / 2, sy - h * 1.6], [sx - w / 2, sy + h * 0.6], [sx - w / 2, sy - h * 2.7], [sx - w / 2, sy + h * 1.7], [sx + 8, sy - h / 2], [sx - w - 8, sy - h / 2], [sx + 8, sy + h * 0.6], [sx - w - 8, sy + h * 0.6]]
          : [[sx - w / 2, sy - 9 - h], [sx - w / 2, sy + 9], [sx + 10, sy - h / 2], [sx - 10 - w, sy - h / 2]]).map(einpassen);
        const frei = ([x, y]) => gesetzt.every(g => x + w + 4 < g.x || g.x + g.w + 4 < x || y + h + 2 < g.y || g.y + g.h + 2 < y);
        const lage = lagen.find(frei) || (sc.aktiv ? lagen[0] : null);
        if (lage) { gesetzt.push({ x: lage[0], y: lage[1], w, h }); sc.d.style.transform = `translate(${lage[0].toFixed(1)}px, ${lage[1].toFixed(1)}px)`; }
        else nameAn = false;
      }
      sc.d.style.display = nameAn ? '' : 'none';
    }
  }

  function setzeJahr(j) {
    jahr = j == null ? null : Math.floor(j);
    if (malen) { grenzSchicht.visible = grenzenAn && jahr != null; if (grenzenAn && jahr != null) malen(jahr); }
  }
  // Gemalt wird erst, wenn die Grenzen zu sehen sind
  let grenzenAn = grenzenStart;
  function grenzen(an) {
    grenzenAn = an;
    if (!grenzSchicht) return;
    grenzSchicht.visible = an && jahr != null;
    if (an && jahr != null) malen(jahr);
  }
  setzeJahr(jahr);

  const api = {
    fliegeZu, zeige, gesamt, markiere, setzeRand, ebene: ebeneZeigen, marken, kamera, renderer, scene, beiKlick: null,
    setzeJahr, grenzen, get jahr() { return jahr; }, maechte: grenzDaten ? grenzDaten.maechte : null,
    bildJetzt() { letzt = performance.now() - 16; },
    sofort() { ist.ziel.copy(soll.ziel); ist.abstand = soll.abstand; ist.gier = soll.gier; ist.neigung = soll.neigung; },
    // Solange die Karte nicht zu sehen ist, wird nichts gezeichnet
    pause() { pausiert = true; },
    weiter() { if (!pausiert) return; pausiert = false; letzt = performance.now(); requestAnimationFrame(bild); },
    zerstoeren() { lauf = false; if (grenzSchicht) { grenzSchicht.material.map.dispose(); grenzSchicht.material.dispose(); } renderer.dispose(); for (const sc of schilder) { sc.d.remove(); if (sc.punkt) sc.punkt.remove(); } },
  };
  return api;
}

// ---------------------------------------------------------------- Grenzen der Mächte
// grenzen.json: Gebiete mit Zeitabschnitten [von, bis, Macht], Zellen = Liste der Gebiete je Zelle.
// grenzen_zellen.bin: Zellnummer je Rasterpunkt (Zeile 0 = Norden), lauflängenkodiert als Uint16-Paare [Zelle, Anzahl].
// Fehlen die Dateien, bleibt die Karte ohne Grenzfärbung.
async function grenzenLaden(basis) {
  try {
    const [daten, puffer] = await Promise.all([
      fetch(`${basis}/grenzen.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }),
      fetch(`${basis}/grenzen_zellen.bin`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }),
    ]);
    const lauf = new Uint16Array(puffer), ids = new Uint16Array(daten.breite * daten.hoehe);
    for (let i = 0, p = 0; i < lauf.length; i += 2) { ids.fill(lauf[i], p, p + lauf[i + 1]); p += lauf[i + 1]; }
    daten.ids = ids;
    return daten;
  } catch (e) {
    console.warn('Grenzen nicht geladen:', e);
    return null;
  }
}

function grenzenBauen(daten, renderer) {
  const { breite: W, hoehe: H, ids, zellen, gebiete } = daten;
  const codes = { K: 1, I: 2, F: 3, H: 4 };
  const farbe = [null];
  for (const k of ['K', 'I', 'F', 'H']) {
    const f = daten.maechte[k].farbe;
    farbe.push([1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16)));
  }
  const leinwand = document.createElement('canvas'); leinwand.width = W; leinwand.height = H;
  const g = leinwand.getContext('2d');
  const bild = g.createImageData(W, H), px = bild.data;
  const textur = new T.CanvasTexture(leinwand);
  textur.colorSpace = T.SRGBColorSpace; textur.flipY = false;
  textur.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const schicht = new T.Mesh(undefined, new T.MeshBasicMaterial({
    map: textur, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
  }));
  schicht.name = 'Grenzen'; schicht.renderOrder = 1;
  const mz = new Uint8Array(zellen.length), sz = new Uint8Array(zellen.length), mp = new Uint8Array(W * H);
  function aktiv(ge, j) {
    for (const [von, bis, m] of ge.zeiten) if ((von == null || j >= von) && (bis == null || j < bis)) return m ? codes[m] : 0;
    return -1;
  }
  let zuletzt = null;
  function malen(j) {
    if (j === zuletzt) return; zuletzt = j;
    for (let z = 1; z < zellen.length; z++) {
      let m = 0, s = 0;
      for (const gi of zellen[z]) { const a = aktiv(gebiete[gi], j); if (a >= 0) { m = a; s = gebiete[gi].vorschlag ? 1 : 0; } }
      mz[z] = m; sz[z] = s;
    }
    for (let i = 0; i < ids.length; i++) mp[i] = mz[ids[i]];
    for (let y = 0, i = 0; y < H; y++) {
      for (let x = 0; x < W; x++, i++) {
        const o = i * 4, z = ids[i];
        if (!z) { px[o + 3] = 0; continue; }
        const m = mp[i];
        // Grenzlinie: ein Nachbar auf Land gehört zu einer anderen Macht
        const rand = (x + 1 < W && ids[i + 1] && mp[i + 1] !== m) || (x > 0 && ids[i - 1] && mp[i - 1] !== m)
          || (y + 1 < H && ids[i + W] && mp[i + W] !== m) || (y > 0 && ids[i - W] && mp[i - W] !== m);
        if (rand) {
          const f = farbe[m] || [40, 38, 34];
          px[o] = f[0] * 0.45; px[o + 1] = f[1] * 0.45; px[o + 2] = f[2] * 0.45; px[o + 3] = 200;
        } else if (m) {
          const f = farbe[m];
          px[o] = f[0]; px[o + 1] = f[1]; px[o + 2] = f[2];
          px[o + 3] = sz[z] && (x + y) % 10 < 4 ? 190 : 107;   // schraffiert: Ausdehnung vorläufig
        } else px[o + 3] = 0;
      }
    }
    g.putImageData(bild, 0, 0);
    textur.needsUpdate = true;
  }
  return { schicht, malen };
}
