// Profilbild im Hauptmenü (Tafel „Profil“): der aktuelle Held in 3D, dreht sich langsam.
// Gleiche Figur wie im Spiel (held.js): schmaler Mann, Kleidung v2 in den Rollenfarben, die gewählte Waffe am Griffrahmen,
// dazu die Haltung dieser Waffe (Garde, Bereit). Eigener kleiner WebGL-Zeichner in .held-bild mit durchsichtigem Grund,
// der Verlauf in Klassenfarbe kommt weiter aus menue.css. Licht im Menü-Ton: Altgold von vorn, Teal und Klassenfarbe als Kanten.
// Läuft nur, solange die Tafel sichtbar ist (30 Bilder/s); Ruhig = stehendes Bild in Dreiviertel-Ansicht. Ziehen dreht von Hand.
// Kein Ton. Lädt die Spieldateien selbst (liegen durch das Vorausladen des Menüs meist schon im Zwischenspeicher).
// Klassisches three (wie das Menü), weil das Menü ColorManagement für diese Instanz abschaltet: Farben hier von Hand linear.
import * as THREE from '../../vendor/drei.js?v=2.13.1';

const MODELLE = new URL('../../modelle/', import.meta.url).href;
const KOERPER = 'schmal/koerper/mann.glb';
const KLEIDUNG = ['wams2', 'hose2', 'stiefel2', 'guertel2'].map(t => 'schmal/kleidung/mann/' + t + '_m.glb');
// wie held.js: Farben der Materialrollen der Kleidung, Karten kacheln, obere Hälfte
const ROLLEN = { stoff: '#4b4740', leder: '#4a3424', akzent: '#6e1d24', metall: '#77736a', holz: '#5a4330', fell: '#5b5045', seil: '#776a52' };
const KARTEN = ['map', 'normalMap', 'roughnessMap', 'aoMap'];
const OBEN = /^(Torso|Chest|Neck|Head|Shoulder|UpperArm|LowerArm|Wrist|Index|Middle|Ring|Pinky|Thumb|Knick_|Griff|Kopf|Hutsitz|Ruecken)/;
// Waffe → Modell, Griffrahmen und Haltung im Stand (wie kampf/waffen.js: haltung, voll = die Haltung trägt auch die Beine)
export const PROFIL_WAFFEN = {
  schwert: { modell: 'waffen/schwert.glb', rahmen: 'Griff_R', haltung: ['clips/nahkampf_clips_v2.glb', 'Schwert_Garde'], voll: true },
  hammer: { modell: 'waffen/dampfhammer.glb', rahmen: 'Griff_R', haltung: ['clips/nahkampf_clips_v2.glb', 'Hammer_Garde'], voll: true },
  pistole: { modell: 'waffen/pistole_v3.glb', rahmen: 'Griff_Pistole', haltung: ['clips/pistole_clips_v3.glb', 'Pistole_Bereit'] },
  muskete: { modell: 'waffen/muskete.glb', rahmen: 'Griff_Gewehr', haltung: [KOERPER, 'Gewehr_Bereit'] },
  buch: { modell: 'waffen/zauberbuch_v2.glb', rahmen: 'Griff_L', haltung: ['clips/zauber_clips_v2.glb', 'Zauber_Bereit'] },
};
const STAND = ['clips/bewegung_clips_v2.glb', 'Idle'];   // Beine (und ohne Waffe der ganze Körper)
const BLICK_OHNE = 0.5;   // Dreiviertel: Brust so weit aus der Kamerachse gedreht (rad, + = nach rechts im Bild)

// Bildausschnitt (Meter, Figur auf 1,78 m wie im Spiel): vom Scheitel (plus Luft) 1,55 m nach unten, leicht von oben.
// Die Mitte folgt der Haltung (Garde steht tiefer und seitlich), siehe ausrichten().
const BLICK = { hoehe: 1.22, luft: 0.12, fov: 24, ueber: 0.22 };
const UMLAUF = 22;        // Sekunden je Umdrehung
const BILDZEIT = 1000 / 30;
// Licht (Stärken): Altgold von vorn oben links, Teal-Kante hinten rechts, Klassenfarbe hinten links, Glut von unten
const LICHT = { himmel: 0.08, haupt: 3.8, teal: 7.0, klasse: 9.0, glut: 1.0, umgebung: 0.25 };

// Farbe in den Arbeitsraum (linear), egal ob ColorManagement an oder aus ist
const lin = hex => { const c = new THREE.Color(hex); if (!THREE.ColorManagement.enabled) c.convertSRGBToLinear(); return c; };

// Texturen ohne blob:-Adressen (manche Vorschau-Viewer sperren blob:), wie das Logo im Menü
function bildLaden(src) {
  return new Promise((ok, fehl) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fehl; i.src = src; });
}
function laderBauen() {
  const lader = new THREE.GLTFLoader();
  lader.register(parser => {
    parser.loadImageSource = function (nr) {
      if (this.sourceCache[nr] !== undefined) return this.sourceCache[nr].then(t => t.clone());
      const def = this.json.images[nr];
      const p = this.getDependency('bufferView', def.bufferView).then(buf => {
        const u8 = new Uint8Array(buf); let s = '';
        for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
        return bildLaden('data:' + (def.mimeType || 'image/png') + ';base64,' + btoa(s));
      }).then(img => { const t = new THREE.Texture(img); t.needsUpdate = true; t.userData.mimeType = def.mimeType; return t; });
      this.sourceCache[nr] = p;
      return p;
    };
    return { name: 'ashveil_ohne_blob' };
  });
  return lader;
}

// Umgebung für Spiegelungen (Metall der Waffen, Leder): dunkler Raum mit Altgold-Fläche vorn oben, Teal hinten, Glut unten
function umgebungBauen(r) {
  const s = new THREE.Scene();
  const raum = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: lin('#0c0d0d'), side: THREE.BackSide }));
  raum.scale.setScalar(24); s.add(raum);
  const flaeche = (farbe, staerke, pos, gr) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: lin(farbe).multiplyScalar(staerke), side: THREE.DoubleSide }));
    m.position.set(...pos); m.scale.set(gr[0], gr[1], 1); m.lookAt(0, 1, 0); s.add(m);
  };
  flaeche('#e9c27a', 5, [-4, 6, 6], [6, 3]);
  flaeche('#4f9e93', 2.2, [7, 3, -5], [3, 7]);
  flaeche('#c4521f', 1.4, [0, -4, 5], [8, 1.5]);
  const pm = new THREE.PMREMGenerator(r);
  const t = pm.fromScene(s, 0.035).texture;
  pm.dispose();
  s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return t;
}

export class ProfilHeld {
  // huelle: .held-bild; holen(pfad) → ArrayBuffer (Standard: fetch aus modelle/); ruhig() → true = stehendes Bild; pixel: höchstes Pixelverhältnis
  constructor(huelle, { holen = null, ruhig = () => false, pixel = 2 } = {}) {
    this.huelle = huelle;
    this.holen = holen || (p => fetch(MODELLE + p).then(a => { if (!a.ok) throw new Error(p + ' ' + a.status); return a.arrayBuffer(); }));
    this.ruhig = ruhig;
    this.pixelMax = pixel;
    this.dateien = new Map();
    this.messung = [];
    this.lader = laderBauen();
    this.start0 = 0;         // Dreiviertel-Ansicht der aktuellen Haltung (Ruhig und Start)
    this.winkel = 0;
    this.ziel = 1.2;
    this.zeit = 0;
    this.laeuft = false;
    this.raf = 0;
    this.letzt = 0;
    this.ziehen = null;
    this.pause = 0;          // nach dem Ziehen kurz stehen, dann wieder anlaufen
    this.anlauf = 1;
    this.nr = 0;             // jüngster zeigen()-Aufruf gewinnt

    const c = this.canvas = document.createElement('canvas');
    c.className = 'held-3d';
    c.setAttribute('aria-hidden', 'true');
    huelle.appendChild(c);
    const r = this.r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, powerPreference: 'low-power' });
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;

    const sz = this.szene = new THREE.Scene();
    sz.environment = umgebungBauen(r);
    sz.environmentIntensity = LICHT.umgebung;
    this.kam = new THREE.PerspectiveCamera(BLICK.fov, 0.8, 0.1, 30);
    this.drehteller = new THREE.Group();
    sz.add(this.drehteller);

    // Licht fest zur Kamera (der Held dreht sich darunter)
    const L = this.licht = {
      himmel: new THREE.HemisphereLight(lin('#2c3537'), lin('#0b0907'), LICHT.himmel),
      haupt: new THREE.DirectionalLight(lin('#f4e4c8'), LICHT.haupt),
      teal: new THREE.DirectionalLight(lin('#5fb3a6'), LICHT.teal),
      klasse: new THREE.DirectionalLight(lin('#8e9b6c'), LICHT.klasse),
      glut: new THREE.PointLight(lin('#d0662c'), LICHT.glut, 4, 2),
    };
    L.haupt.position.set(-2.0, 3.2, 3.8);
    L.teal.position.set(3.4, 2.4, -2.6);
    L.klasse.position.set(-3.6, 1.4, -2.2);
    L.glut.position.set(0.3, 0.1, 1.5);
    for (const l of Object.values(L)) sz.add(l);

    this.groesse();
    this.beobachter = new ResizeObserver(() => { this.groesse(); this.zeichnen(); });
    this.beobachter.observe(huelle);

    // Ziehen dreht den Helden (waagerecht), senkrechtes Wischen bleibt der Tafel zum Scrollen
    c.addEventListener('pointerdown', e => {
      this.ziehen = { x: e.clientX, w: this.winkel, id: e.pointerId };
      c.setPointerCapture(e.pointerId);
      c.classList.add('zieht');
    });
    c.addEventListener('pointermove', e => {
      if (!this.ziehen || e.pointerId !== this.ziehen.id) return;
      this.winkel = this.ziehen.w + (e.clientX - this.ziehen.x) * 0.014;
      if (!this.laeuft) this.zeichnen();
    });
    const los = e => {
      if (!this.ziehen || e.pointerId !== this.ziehen.id) return;
      this.ziehen = null; this.pause = 1.6; this.anlauf = 0;
      c.classList.remove('zieht');
    };
    c.addEventListener('pointerup', los);
    c.addEventListener('pointercancel', los);
  }

  groesse() {
    const b = Math.max(1, this.huelle.clientWidth), h = Math.max(1, this.huelle.clientHeight);
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.pixelMax));
    this.r.setSize(b, h, false);
    this.kamera(b / h);
  }
  kamera(seite) {
    const k = this.kam;
    k.aspect = seite; k.fov = BLICK.fov;
    const abstand = (BLICK.hoehe / 2) / Math.tan(THREE.MathUtils.degToRad(BLICK.fov / 2));
    const neig = Math.atan2(BLICK.ueber, abstand);
    k.position.set(0, this.ziel + Math.sin(neig) * abstand, Math.cos(neig) * abstand);
    k.lookAt(0, this.ziel, 0);
    k.updateProjectionMatrix();
  }

  // Haltung vermessen (Bild 0): Figur mittig auf den Drehteller (Hüfte, Brust, Kopf), Ausschnitt nach der Scheitelhöhe,
  // Startwinkel so, dass die Brust dreiviertel zur Kamera steht
  ausrichten(blick) {
    const f = this.figur, v = n => f.innen.getObjectByName(n)?.getWorldPosition(new THREE.Vector3());
    this.drehteller.rotation.y = 0;
    f.innen.position.set(0, 0, 0);
    f.mixer.setTime(0);
    f.innen.updateMatrixWorld(true);
    const mitte = new THREE.Vector3();
    for (const n of ['Hips', 'Chest', 'Head']) mitte.add(v(n) || new THREE.Vector3());
    mitte.multiplyScalar(1 / 3);
    f.innen.position.set(-mitte.x, 0, -mitte.z);
    const l = v('UpperArmL') || v('UpperArm.L'), r = v('UpperArmR') || v('UpperArm.R'), oben = v('Kopf_Oben') || v('Head');
    // Brust zeigt nach oben × (rechte Schulter − linke Schulter)
    const sx = r.x - l.x, sz = r.z - l.z;
    this.start0 = blick - Math.atan2(sz, -sx);
    this.ziel = oben.y + BLICK.luft - BLICK.hoehe / 2;
    this.kamera(this.kam.aspect);
  }

  // Datei laden und lesen (je Pfad nur einmal); messung: Zeiten je Datei in ms (laden, lesen) zum Nachsehen
  datei(p) {
    if (!this.dateien.has(p)) {
      const t0 = performance.now();
      this.dateien.set(p, this.holen(p).then(buf => {
        const t1 = performance.now();
        return new Promise((ok, fehl) => this.lader.parse(buf, MODELLE, ok, fehl)).then(g => { this.messung.push([p, Math.round(t1 - t0), Math.round(performance.now() - t1)]); return g; });
      }));
    }
    return this.dateien.get(p);
  }
  async clip(quelle) {
    const g = await this.datei(quelle[0]);
    return g.animations.find(a => a.name === quelle[1]) || null;
  }

  // Körper mit Kleidung einmal bauen (wie Held.laden)
  async figurBauen() {
    if (this.figur) return this.figur;
    const [koerper, ...teile] = await Promise.all([this.datei(KOERPER), ...KLEIDUNG.map(p => this.datei(p).catch(() => null))]);
    const innen = koerper.scene;
    const knochen = {}, bereiche = {};
    let ziel = null;
    innen.traverse(o => {
      if (o.isBone) knochen[o.name] = o;
      if (o.isMesh && o.name.startsWith('Koerper_')) bereiche[o.name.slice(8)] = o;
      if (!ziel && o.isSkinnedMesh) ziel = o.parent;
    });
    for (const g of teile) {
      if (!g) continue;
      let netz = null;
      g.scene.traverse(o => { if (!netz && o.userData.verdeckt) netz = o; });
      if (!netz) g.scene.traverse(o => { if (!netz && o.isSkinnedMesh) netz = o; });
      if (!netz) continue;
      netz.traverse(o => {
        if (!o.isSkinnedMesh) return;
        o.bind(new THREE.Skeleton(o.skeleton.bones.map(b => knochen[b.name] || b), o.skeleton.boneInverses), o.bindMatrix.clone());
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          const rolle = Object.keys(ROLLEN).find(r => (m.name || '').toLowerCase().includes(r));
          if (rolle) m.color?.copy(lin(ROLLEN[rolle]));
          for (const k of KARTEN) if (m[k]) { m[k].wrapS = m[k].wrapT = THREE.RepeatWrapping; m[k].needsUpdate = true; }
          m.flatShading = false;
          m.roughness = Math.max(m.roughness ?? 0.8, 0.7);
          m.needsUpdate = true;
        }
      });
      ziel.add(netz);
      for (const b of netz.userData.verdeckt || []) if (bereiche[b]) bereiche[b].visible = false;
    }
    innen.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
    // Größe wie im Spiel: Kopfknochen auf 1,62 m
    innen.updateMatrixWorld(true);
    const kopf = innen.getObjectByName('Head');
    const hy = kopf ? kopf.getWorldPosition(new THREE.Vector3()).y : 1.62;
    innen.scale.setScalar(1.62 / Math.max(0.1, hy));
    innen.updateMatrixWorld(true);
    // Ruhelage aller Knochen merken (vor jedem Haltungswechsel zurücksetzen)
    const ruhe = [];
    innen.traverse(o => { if (o.isBone) ruhe.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
    this.drehteller.add(innen);
    this.figur = { innen, ruhe, mixer: new THREE.AnimationMixer(innen), halter: {} };
    return this.figur;
  }

  // Halter am Griffrahmen wie Held.halterBauen: um X gedreht, Größe gegen die Weltgröße des Rahmens
  async waffeHolen(name) {
    const w = PROFIL_WAFFEN[name], f = this.figur;
    if (!w) return null;
    if (f.halter[name]) return f.halter[name];
    const g = await this.datei(w.modell);
    const r = f.innen.getObjectByName(w.rahmen);
    if (!r) return null;
    const halter = new THREE.Group();
    halter.rotation.x = -Math.PI / 2;
    const ws = r.getWorldScale(new THREE.Vector3());
    halter.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z);
    g.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.envMapIntensity = 1.4; } });
    halter.add(g.scene);
    r.add(halter);
    halter.visible = false;
    f.halter[name] = halter;
    return halter;
  }

  // held: { waffe, farbe } (wie ashveil.held + Klassenfarbe) oder null = noch kein Held (Schattenfigur)
  async zeigen(held) {
    const nr = ++this.nr;
    const w = held ? PROFIL_WAFFEN[held.waffe] : null;
    // anderer Held, während das Bild schon steht: kurz abblenden, dann wieder auf
    const schluessel = held ? held.waffe + held.farbe : '-';
    if (this.huelle.classList.contains('mit-3d') && schluessel !== this.schluessel) this.canvas.classList.add('wechselt');
    this.schluessel = schluessel;
    const f = await this.figurBauen();
    const [halter, haltung, stand] = await Promise.all([
      w ? this.waffeHolen(held.waffe) : null,
      w ? this.clip(w.haltung) : null,
      this.clip(STAND),
    ]);
    if (nr !== this.nr) return;
    for (const h of Object.values(f.halter)) h.visible = h === halter;
    // Haltung: mit voll trägt die Waffen-Haltung den ganzen Körper, sonst oben die Haltung, unten der Stand
    f.mixer.stopAllAction();
    f.mixer.uncacheRoot(f.innen);
    for (const [k, p, q, s] of f.ruhe) { k.position.copy(p); k.quaternion.copy(q); k.scale.copy(s); }
    const teil = (c, oben) => new THREE.AnimationClip(c.name + (oben ? '_oben' : '_unten'), c.duration, c.tracks.filter(t => OBEN.test(t.name.split('.')[0]) === oben));
    const clips = !haltung ? [stand] : w.voll ? [haltung] : [teil(haltung, true), teil(stand, false)];
    for (const c of clips) if (c) f.mixer.clipAction(c).setLoop(THREE.LoopRepeat, Infinity).play();
    this.dauer = Math.max(...clips.filter(Boolean).map(c => c.duration), 0.1);
    const altStart = this.start0;
    this.ausrichten(w?.blick ?? BLICK_OHNE);
    this.winkel += this.start0 - altStart;   // beim Wechsel die Drehung mitnehmen, Ruhig setzt unten auf Dreiviertel
    // Licht: Klassenfarbe als Kante; ohne Held nur Kanten (Umriss im Dunkeln)
    const L = this.licht, schatten = !held;
    L.klasse.color.copy(lin(held?.farbe || '#8e9b6c'));
    L.haupt.intensity = schatten ? 0 : LICHT.haupt;
    L.himmel.intensity = schatten ? 0.05 : LICHT.himmel;
    L.glut.intensity = schatten ? 0 : LICHT.glut;
    this.szene.environmentIntensity = schatten ? 0.04 : LICHT.umgebung;
    this.huelle.classList.toggle('schatten-held', schatten);
    if (this.ruhig() || !this.gezeigt) { this.winkel = this.start0; this.zeit = 0; }
    this.gezeigt = true;
    this.zeichnen();
    requestAnimationFrame(() => { this.huelle.classList.add('mit-3d'); this.canvas.classList.remove('wechselt'); });
    this.start();
  }

  zeichnen() {
    const f = this.figur;
    if (!f) return;
    f.mixer.setTime(this.ruhig() ? 0 : this.zeit % this.dauer);
    this.drehteller.rotation.y = this.winkel;
    this.r.render(this.szene, this.kam);
  }

  start() {
    if (this.laeuft || this.ruhig() || !this.figur) return;
    this.laeuft = true;
    this.letzt = performance.now();
    const schritt = t => {
      if (!this.canvas.isConnected) { this.weg(); return; }
      // Tafel zu (display: none): anhalten, das nächste zeigen() startet wieder
      if (!this.huelle.getClientRects().length) { this.laeuft = false; return; }
      if (this.ruhig()) { this.laeuft = false; this.winkel = this.start0; this.zeichnen(); return; }
      this.raf = requestAnimationFrame(schritt);
      const dt = t - this.letzt;
      if (dt < BILDZEIT - 3) return;
      this.letzt = t;
      const s = Math.min(dt, 100) / 1000;
      this.zeit += s;
      if (!this.ziehen) {
        if (this.pause > 0) this.pause -= s;
        else { this.anlauf = Math.min(1, this.anlauf + s / 1.2); this.winkel += s * (Math.PI * 2 / UMLAUF) * this.anlauf * this.anlauf; }
      }
      this.zeichnen();
    };
    this.raf = requestAnimationFrame(schritt);
  }
  stop() { cancelAnimationFrame(this.raf); this.laeuft = false; }

  // Standbild für Spielerlisten (wie netz/profilbild.js: 144 × 176, webp) mit dunklem Grund
  schnappschuss(b = 144, h = 176) {
    if (!this.figur) return null;
    const pr = this.r.getPixelRatio(), alt = new THREE.Vector2();
    this.r.getSize(alt);
    this.r.setPixelRatio(1); this.r.setSize(b, h, false); this.kamera(b / h);
    this.r.setClearColor(lin('#121313'), 1);
    this.zeichnen();
    const url = this.canvas.toDataURL('image/webp', 0.86);
    this.r.setClearColor(0x000000, 0);
    this.r.setPixelRatio(pr); this.r.setSize(alt.x, alt.y, false); this.kamera(alt.x / alt.y);
    this.zeichnen();
    return url;
  }

  weg() {
    this.stop();
    this.beobachter?.disconnect();
    this.szene.traverse(o => {
      o.geometry?.dispose();
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { for (const k of KARTEN) m[k]?.dispose(); m.dispose(); }
    });
    this.szene.environment?.dispose();
    this.r.dispose();
    this.r.forceContextLoss();
    this.canvas.remove();
    this.huelle.classList.remove('mit-3d', 'schatten-held');
  }
}
