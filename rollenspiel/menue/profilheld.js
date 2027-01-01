// Profilbild im Hauptmenü (Tafel „Profil“): der aktuelle Held in 3D, fest in Dreiviertel-Ansicht (alle schauen gleich).
// Gleiche Figur wie im Spiel (held.js): schmaler Mann, Kleidung v2 in den Rollenfarben, die gewählte Waffe am Griffrahmen,
// dazu eine eigene Pose je Klasse und Waffe (Bilder aus den Spiel-Clips) und das Element als Licht und Teilchen.
// Eigener kleiner WebGL-Zeichner in .held-bild mit durchsichtigem Grund, der Verlauf in Klassenfarbe kommt weiter aus menue.css.
// Licht im Menü-Ton: Altgold von vorn, Teal und Klassenfarbe als Kanten. Läuft nur, solange die Tafel sichtbar ist (30 Bilder/s):
// Atmen und Element bewegen sich leicht; Ruhig = stehendes Bild. Kein Ton.
// Lädt die Spieldateien selbst (liegen durch das Vorausladen des Menüs meist schon im Zwischenspeicher).
// Klassisches three (wie das Menü), weil das Menü ColorManagement für diese Instanz abschaltet: Farben hier von Hand linear.
import * as THREE from '../../vendor/drei.js?v=2.13.1';
import { entpacken, kleinesBild } from '../js/entpacken.js?v=n0.136';
import { ELEMENT56, schrittVon } from '../js/element56_daten.js?v=n0.136';
import { HANDGROESSE, GRIFFLAGE, Griff, handGroesse } from '../js/griffe.js?v=n0.136';
import { elementVorbereiten, elementStellen, elementGlimmen } from './element_menue.js?v=n0.136';

const MODELLE = new URL('../../modelle/', import.meta.url).href;
const KOERPER = 'schmal/koerper/mann.glb';
const KLEIDUNG = ['wams2', 'hose2', 'stiefel2', 'guertel2'].map(t => 'schmal/kleidung/mann/' + t + '_m.glb');
// Figuren 5.6 (wie figuren56.js): je Klasse eine ganze Figur auf demselben Skelett, dazu ihre Größe; KLEIDUNG nur noch als Rückfall
export const FIGUR56 = { krieger: ['krieger', 1], schurke: ['schurkin', 0.94], schuetze: ['schuetze', 1], magier: ['magier', 1] };
// Mit Element die Fassung daneben (krieger_feuer.glb, schwert_feuer56.glb), so weit gewachsen wie der Held
export const imElement = (datei, element) => ELEMENT56[element] ? datei.replace(/(56)?(\.glb)$/, `_${ELEMENT56[element]}$1$2`) : datei;
// wie held.js: Farben der Materialrollen der Kleidung, Karten kacheln, obere Hälfte
const ROLLEN = { stoff: '#4b4740', leder: '#4a3424', akzent: '#6e1d24', metall: '#77736a', holz: '#5a4330', fell: '#5b5045', seil: '#776a52' };
const KARTEN = ['map', 'normalMap', 'roughnessMap', 'aoMap', 'emissiveMap'];
const OBEN = /^(Torso|Chest|Neck|Head|Shoulder|UpperArm|LowerArm|Wrist|Index|Middle|Ring|Pinky|Thumb|Knick_|Griff|Kopf|Hutsitz|Ruecken)/;
// Waffe → Modell und Griffrahmen (wie kampf/waffen.js)
export const PROFIL_WAFFEN = {
  schwert: { modell: 'waffen/schwert56.glb', rahmen: 'Griff_R', je: { schurke: 'waffen/saebel56.glb' } },
  hammer: { modell: 'waffen/dampfhammer.glb', rahmen: 'Griff_R' },
  pistole: { modell: 'waffen/pistole56.glb', rahmen: 'Griff_Pistole' },
  muskete: { modell: 'waffen/muskete56.glb', rahmen: 'Griff_Gewehr' },
  buch: { modell: 'waffen/zauberbuch_v2.glb', rahmen: 'Griff_L' },
};
const NK = 'clips/nahkampf_clips_v2.glb', ZB = 'clips/zauber_clips_v3.glb', PI = 'clips/pistole_clips_v3.glb',
  AN = 'clips/angriffe_clips.glb';
const STAND = ['clips/bewegung_clips_v2.glb', 'Idle'];
// Pose je „klasse:waffe“, sonst je Waffe: clip [Datei, Name], bild = festes Bild (Sekunden) oder null = Clip läuft als Schleife,
// voll = der Clip trägt auch die Beine (sonst Beine aus STAND), dreh = Feinkorrektur der Blickrichtung (rad).
// Jede Klasse hat ihre eigene Pose; gleiche Waffe heißt nicht gleiche Haltung.
export const PROFIL_POSEN = {
  'krieger:schwert': { clip: [NK, 'Schwert_Garde'], bild: null, voll: true },              // Garde, Klinge schräg vor dem Körper
  'berserker:hammer': { clip: [AN, 'Angriff_Berserker'], bild: 0.5, voll: true },          // Hammer auf der Schulter
  'schurke:schwert': { clip: ['clips/buehne_schurke.glb', 'Buehne_Schurke_Ruhe'], bild: null, voll: true },   // locker, Säbel gesenkt (die Hiebpose ragte aus dem Bild)
  'schuetze:muskete': { clip: ['clips/schuetze_kampf.glb', 'Schuetze_Bereit'], bild: null, voll: true },      // Gewehr in beiden Händen (im Anschlag griff die Linke daneben)
  'magier:buch': { clip: ['clips/buehne_magier.glb', 'Buehne_Magier_Ruhe'], bild: null, voll: true, frei: true },   // Hände frei, Buch am Gürtel
  schwert: { clip: [NK, 'Schwert_Garde'], bild: null, voll: true },
  hammer: { clip: [NK, 'Hammer_Garde'], bild: null, voll: true },
  pistole: { clip: [PI, 'Pistole_Bereit'], bild: null, voll: false },
  muskete: { clip: [KOERPER, 'Gewehr_Bereit'], bild: null, voll: false },
  buch: { clip: [ZB, 'Zauber_Bereit'], bild: null, voll: false },
};
// Element: Farbe wie kampf/elemente.js (licht, lichtFunke), art der Teilchen
export const PROFIL_ELEMENTE = {
  schwarzfeuer: { licht: '#d2361e', funke: '#ff6a2a', art: 'glut' },
  dunkelblitz: { licht: '#7a2cff', funke: '#b48cff', art: 'blitz' },
  pesthauch: { licht: '#8ac414', funke: '#b4e03a', art: 'gift' },
  schwarzwasser: { licht: '#9fb8c8', funke: '#dfeaf0', art: 'wasser' },
  grabeserde: { licht: '#a08060', funke: '#c0a080', art: 'erde' },
  blut: { licht: '#c42234', funke: '#d4283a', art: 'glut' },   // Teilchen vorerst wie Glut, in Karmesin
};

// Bildausschnitt (Meter, Figur auf 1,78 m wie im Spiel): vom Scheitel (plus Luft) nach unten, leicht von oben.
// Die Mitte folgt der Pose (Kopf, Hüfte, Hände), siehe ausrichten(); reichen die Hände weit hinaus, wird der Ausschnitt größer (bis maxHoehe).
const BLICK = { hoehe: 1.22, maxHoehe: 1.75, luft: 0.12, rand: 0.07, fov: 24, ueber: 0.22 };
const BLICK_WINKEL = 0.5;   // alle gleich: Brust dreiviertel nach rechts im Bild (rad)
const BILDZEIT = 1000 / 30;
// Licht (Stärken): Altgold von vorn oben links, Teal-Kante hinten rechts, Klassenfarbe hinten links, Element von unten und an der Hand
const LICHT = { himmel: 0.08, haupt: 3.8, teal: 7.0, klasse: 9.0, unten: 1.1, hand: 0.5, umgebung: 0.25 };

// Farbe in den Arbeitsraum (linear), egal ob ColorManagement an oder aus ist
const lin = hex => { const c = new THREE.Color(hex); if (!THREE.ColorManagement.enabled) c.convertSRGBToLinear(); return c; };
// fester Zufall (gleiche Teilchen bei jedem Öffnen, Ruhig zeigt immer dasselbe Bild)
const zufall = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

// Texturen ohne blob:-Adressen (manche Vorschau-Viewer sperren blob:), wie das Logo im Menü
function bildLaden(src) {
  return new Promise((ok, fehl) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fehl; i.src = src; });
}
function laderBauen(gross) {   // gross: die großen Bilder der Figuren (Heldenbühne am PC), sonst die kleinen
  const lader = new THREE.GLTFLoader();
  lader.register(parser => {
    parser.loadImageSource = function (nr) {
      if (this.sourceCache[nr] !== undefined) return this.sourceCache[nr].then(t => t.clone());
      const def = this.json.images[nr];
      const p = (def.uri ? bildLaden(gross ? this.options.path + def.uri : kleinesBild(this.options.path + def.uri)) : this.getDependency('bufferView', def.bufferView).then(buf => {
        const u8 = new Uint8Array(buf); let s = '';
        for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
        return bildLaden('data:' + (def.mimeType || 'image/png') + ';base64,' + btoa(s));
      })).then(img => { const t = new THREE.Texture(img); t.needsUpdate = true; t.userData.mimeType = def.mimeType; return t; });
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

// weicher runder Punkt als Textur (Canvas, kein Bild nötig); hart = kleiner fester Kern (Funken, Tropfen, Krumen)
function punktTextur(hart) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (hart) { v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.25, 'rgba(255,255,255,.9)'); v.addColorStop(0.5, 'rgba(255,255,255,.25)'); v.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { v.addColorStop(0, 'rgba(255,255,255,.9)'); v.addColorStop(0.4, 'rgba(255,255,255,.35)'); v.addColorStop(1, 'rgba(255,255,255,0)'); }
  g.fillStyle = v; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Element-Teilchen: steigen vom unteren Bildrand am Helden auf (Glut, Gift, Erde) oder fallen (Wasser), dazu ein Hauch an der Hand.
// Alles mit festem Zufall: Lage aus der Zeit berechnet, nichts sammelt sich an.
class ElementTeilchen {
  constructor(szene) {
    this.gruppe = new THREE.Group(); szene.add(this.gruppe);
    this.weich = punktTextur(false); this.hart = punktTextur(true);
    this.schichten = [];
    this.blitz = null;
    this.hand = new THREE.Vector3();
    this.art = null;
  }
  leeren() {
    for (const s of this.schichten) { s.punkte.geometry.dispose(); s.punkte.material.dispose(); this.gruppe.remove(s.punkte); }
    this.schichten = [];
    if (this.blitz) { this.blitz.geometry.dispose(); this.blitz.material.dispose(); this.gruppe.remove(this.blitz); this.blitz = null; }
  }
  // schicht: n Teilchen, bahn(i, t, out) setzt Lage und gibt Helligkeit 0..1 zurück
  schicht(n, farbe, groesse, hart, additiv, bahn, deck = 1) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.PointsMaterial({ size: groesse * 1.4, map: hart ? this.hart : this.weich, vertexColors: true, transparent: true, depthWrite: false,
      blending: additiv ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: deck, sizeAttenuation: true, toneMapped: false });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5;
    this.gruppe.add(p);
    this.schichten.push({ punkte: p, n, farbe: additiv ? lin(farbe).multiplyScalar(2.4) : lin(farbe), bahn, additiv });
  }
  setzen(element, unten, breite) {
    this.leeren();
    this.art = element?.art || null;
    if (!element) return;
    const R = zufall(7), z = Array.from({ length: 160 }, () => [R(), R(), R(), R(), R()]);
    const x0 = unten.x, y0 = unten.y, b = breite, hand = this.hand;
    // Aufsteigen vom unteren Bildrand: Höhe aus Phase, seitlich schwanken
    const steigen = (tempo, hoehe, wackel) => (i, t, o) => {
      const [a, c, d, e, f] = z[i];
      const ph = (t * tempo * (0.6 + 0.8 * c) + a) % 1;
      o.set(x0 + (d - 0.5) * b + Math.sin(t * (0.7 + e) + f * 6) * wackel, y0 + ph * hoehe, (e - 0.5) * 0.6 + 0.15);
      return Math.sin(ph * Math.PI) * (0.5 + 0.5 * f);
    };
    const hauch = (tempo, radius) => (i, t, o) => {
      const [a, c, d, e, f] = z[i + 80];
      const ph = (t * tempo * (0.7 + 0.6 * c) + a) % 1, w = d * Math.PI * 2 + t * (0.5 + e);
      o.set(hand.x + Math.cos(w) * radius * (0.4 + ph), hand.y + ph * radius * 1.6 - radius * 0.3, hand.z + Math.sin(w) * radius * (0.4 + ph));
      return Math.sin(ph * Math.PI) * (0.4 + 0.6 * f);
    };
    // Glimmen an der Hand: ein weicher Fleck, der leicht pulsiert
    const glimmen = (staerke, tempo) => (i, t, o) => { o.copy(hand); return Math.min(1, staerke * 1.3) * (0.75 + 0.25 * Math.sin(t * tempo) * Math.sin(t * tempo * 2.3 + 1)); };
    const E = element;
    if (E.art === 'glut') {
      this.schicht(1, E.licht, 0.2, false, true, glimmen(0.9, 7));
      this.schicht(40, E.funke, 0.045, true, true, steigen(0.2, 1.5, 0.05));
      this.schicht(10, E.licht, 0.3, false, true, steigen(0.1, 0.6, 0.08), 0.5);
      this.schicht(22, E.funke, 0.035, true, true, hauch(0.7, 0.1));
    } else if (E.art === 'blitz') {
      this.schicht(1, E.funke, 0.2, false, true, glimmen(0.8, 13));
      this.schicht(26, E.funke, 0.04, true, true, (i, t, o) => {
        const f = z[i][4], r = zufall(Math.floor(t * 9 + z[i][0] * 20) * 31 + i * 7 + 1);
        o.set(x0 + (r() - 0.5) * b * 1.1, y0 + r() * 1.3, (r() - 0.5) * 0.5 + 0.15);
        return r() < 0.45 ? 0 : 0.6 + 0.4 * f;
      });
      this.schicht(18, E.funke, 0.035, true, true, hauch(1.4, 0.1));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 2 * 8 * 3), 3));
      this.blitz = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: lin(E.funke).multiplyScalar(2.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      this.blitz.frustumCulled = false; this.blitz.renderOrder = 6;
      this.gruppe.add(this.blitz);
    } else if (E.art === 'gift') {
      this.schicht(1, E.licht, 0.22, false, true, glimmen(0.7, 3));
      this.schicht(9, E.licht, 0.55, false, true, steigen(0.04, 0.7, 0.12), 0.35);
      this.schicht(34, E.funke, 0.035, true, true, steigen(0.09, 1.3, 0.07));
      this.schicht(14, E.funke, 0.09, false, true, hauch(0.3, 0.11), 0.8);
    } else if (E.art === 'wasser') {
      this.schicht(1, E.licht, 0.18, false, true, glimmen(0.45, 2));
      this.schicht(9, '#3c5866', 0.55, false, false, steigen(0.03, 0.55, 0.1), 0.35);
      this.schicht(36, E.funke, 0.03, true, true, (i, t, o) => {
        const [a, c, d, e, f] = z[i];
        const ph = (t * 0.32 * (0.6 + 0.8 * c) + a) % 1;
        o.set(x0 + (d - 0.5) * b, y0 + 1.4 - ph * ph * 1.45, (e - 0.5) * 0.6 + 0.15);
        return Math.sin(ph * Math.PI) * (0.4 + 0.4 * f);
      });
      this.schicht(16, E.funke, 0.03, true, true, hauch(0.45, 0.09));
    } else if (E.art === 'erde') {
      this.schicht(9, '#5a4632', 0.55, false, false, steigen(0.03, 0.5, 0.1), 0.4);
      this.schicht(30, '#8a6c4a', 0.035, true, false, steigen(0.06, 1.1, 0.03));
      this.schicht(10, '#3a2c20', 0.05, true, false, steigen(0.05, 0.9, 0.02));
      this.schicht(14, '#9a7a56', 0.04, true, false, hauch(0.25, 0.1));
    }
  }
  zeichnen(t) {
    const o = new THREE.Vector3();
    for (const s of this.schichten) {
      const pos = s.punkte.geometry.attributes.position, col = s.punkte.geometry.attributes.color;
      for (let i = 0; i < s.n; i++) {
        const h = Math.max(0, s.bahn(i, t, o));
        // additiv: Helligkeit über die Farbe; sonst kleine Teilchen außer Sicht schieben, wenn sie ausblenden
        pos.setXYZ(i, o.x, s.additiv || h > 0.08 ? o.y : -9, o.z);
        const k = s.additiv ? h : 1;
        col.setXYZ(i, s.farbe.r * k, s.farbe.g * k, s.farbe.b * k);
      }
      pos.needsUpdate = true; col.needsUpdate = true;
    }
    // kurze Zickzack-Bögen an der Hand, wechseln 9-mal je Sekunde, ein Drittel der Zeit aus
    if (this.blitz) {
      const p = this.blitz.geometry.attributes.position, r = zufall(Math.floor(t * 9) * 13 + 5), h = this.hand;
      const an = r() > 0.33;
      let k = 0;
      for (let b = 0; b < 3; b++) {
        let x = h.x, y = h.y, zz = h.z;
        const w = r() * Math.PI * 2;
        for (let j = 0; j < 8; j++) {
          const nx = x + Math.cos(w) * 0.03 + (r() - 0.5) * 0.045, ny = y + (r() - 0.4) * 0.05, nz = zz + Math.sin(w) * 0.03 + (r() - 0.5) * 0.045;
          p.setXYZ(k++, x, y, zz); p.setXYZ(k++, an ? nx : x, an ? ny : y, an ? nz : zz);
          x = nx; y = ny; zz = nz;
        }
      }
      p.needsUpdate = true;
    }
  }
  weg() { this.leeren(); this.weich.dispose(); this.hart.dispose(); }
}

export class ProfilHeld {
  // huelle: .held-bild; holen(pfad) → ArrayBuffer (Standard: fetch aus modelle/); ruhig() → true = stehendes Bild; pixel: höchstes Pixelverhältnis
  constructor(huelle, { holen = null, ruhig = () => false, pixel = 2, gross = false } = {}) {
    this.huelle = huelle;
    this.holen = holen || (p => fetch(MODELLE + p).then(a => { if (!a.ok) throw new Error(p + ' ' + a.status); return a.arrayBuffer(); }));
    this.ruhig = ruhig;
    this.pixelMax = pixel;
    this.dateien = new Map();
    this.messung = [];
    this.lader = laderBauen(gross);
    this.winkel = 0;
    this.ziel = 1.2;
    this.hoehe = BLICK.hoehe;
    this.zeit = 0;
    this.laeuft = false;
    this.raf = 0;
    this.letzt = 0;
    this.nr = 0;             // jüngster zeigen()-Aufruf gewinnt
    this.aktionen = [];      // [Aktion, festes Bild oder null]
    this.handKnochen = null;
    this.kopfputz = 0;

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

    // Licht fest zur Kamera; unten und hand tragen die Elementfarbe
    const L = this.licht = {
      himmel: new THREE.HemisphereLight(lin('#2c3537'), lin('#0b0907'), LICHT.himmel),
      haupt: new THREE.DirectionalLight(lin('#f4e4c8'), LICHT.haupt),
      teal: new THREE.DirectionalLight(lin('#5fb3a6'), LICHT.teal),
      klasse: new THREE.DirectionalLight(lin('#8e9b6c'), LICHT.klasse),
      unten: new THREE.PointLight(lin('#d0662c'), LICHT.unten, 4, 2),
      hand: new THREE.PointLight(lin('#d0662c'), 0, 0.9, 2),
    };
    L.haupt.position.set(-2.0, 3.2, 3.8);
    L.teal.position.set(3.4, 2.4, -2.6);
    L.klasse.position.set(-3.6, 1.4, -2.2);
    L.unten.position.set(0.3, 0.1, 1.5);
    for (const l of Object.values(L)) sz.add(l);
    this.teilchen = new ElementTeilchen(sz);

    this.groesse();
    this.beobachter = new ResizeObserver(() => { this.groesse(); this.zeichnen(); });
    this.beobachter.observe(huelle);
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
    const abstand = (this.hoehe / 2) / Math.tan(THREE.MathUtils.degToRad(BLICK.fov / 2));
    const neig = Math.atan2(BLICK.ueber, abstand);
    k.position.set(0, this.ziel + Math.sin(neig) * abstand, Math.cos(neig) * abstand);
    k.lookAt(0, this.ziel, 0);
    k.updateProjectionMatrix();
  }

  // Datei laden und lesen (je Pfad nur einmal); messung: Zeiten je Datei in ms (laden, lesen) zum Nachsehen
  datei(p) {
    if (!this.dateien.has(p)) {
      const t0 = performance.now();
      this.dateien.set(p, this.holen(p).then(entpacken).then(buf => {
        const t1 = performance.now();
        return new Promise((ok, fehl) => this.lader.parse(buf, MODELLE + p.replace(/[^/]*$/, ''), ok, fehl)).then(g => { this.messung.push([p, Math.round(t1 - t0), Math.round(performance.now() - t1)]); return g; });
      }));
    }
    return this.dateien.get(p);
  }
  async clip(quelle) {
    const g = await this.datei(quelle[0]);
    return g.animations.find(a => a.name === quelle[1]) || null;
  }

  // Skelett einmal bauen; die sichtbare Figur setzt ankleiden() darauf. Fehlt sie, trägt der Körper die alte Kleidung (wie Held.laden)
  async figurBauen(neu) {
    if (this.figur) return this.figur;
    const [koerper, ...teile] = await Promise.all([this.datei(KOERPER), ...(neu ? [] : KLEIDUNG.map(p => this.datei(p).catch(() => null)))]);
    if (this.figur) return this.figur;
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
    // Ruhelage aller Knochen merken (vor jedem Posenwechsel zurücksetzen)
    const ruhe = [];
    innen.traverse(o => { if (o.isBone) ruhe.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
    this.drehteller.add(innen);
    const k = n => innen.getObjectByName(n);
    this.figur = { innen, ruhe, knochen, ziel, netze: null, skala: innen.scale.x, mixer: new THREE.AnimationMixer(innen), halter: {}, brust: k('Chest'), hals: k('Neck'), schulterL: k('ShoulderL'), schulterR: k('ShoulderR') };
    return this.figur;
  }

  // Netze einer Figur 5.6 auf das Skelett setzen (wie Held.kleiden, nur die nahe Stufe). stoff = js/tuch.js: damit fallen Umhang,
  // Rock und Kapuze wie im Spiel; ohne das Modul hängen die Stoffknochen still an ihrem Körperknochen. kontakt = js/kontakt56.js: Kleidung weicht Beinen und Armen aus
  ankleiden(g, groesse, stoff, kontakt) {
    const f = this.figur;
    if (f.netze?.g === g) return;
    if (!f.netze) { const alt = []; f.innen.traverse(o => { if (o.isSkinnedMesh) alt.push(o); }); for (const o of alt) o.parent.remove(o); }
    else for (const o of f.netze.liste) o.parent.remove(o);
    const neu = [], liste = [], knochen = { ...f.knochen };
    g.scene.traverse(o => { if (o.isSkinnedMesh && !/_LOD\d$/.test(o.name)) neu.push(o); });
    if (stoff) { stoff.tuchKnochen(neu[0].skeleton.bones, neu[0].skeleton.boneInverses, knochen); for (const n in knochen) if (knochen[n].userData.tuch) liste.push(knochen[n]); }
    else for (const b of neu[0].skeleton.bones) if (b.userData.tuch) {
      const k = new THREE.Bone(); k.name = b.name; k.position.copy(b.position); k.quaternion.copy(b.quaternion); k.scale.copy(b.scale);
      knochen[b.parent.name].add(k); knochen[b.name] = k; liste.push(k);
    }
    const sk = new THREE.Skeleton(neu[0].skeleton.bones.map(b => knochen[b.name]), neu[0].skeleton.boneInverses);
    f.kontakte = [];
    for (const o of neu) {
      const n = new THREE.SkinnedMesh(o.geometry, o.material);
      n.name = o.name; n.frustumCulled = false; n.bind(sk, o.bindMatrix.clone());
      f.ziel.add(n); liste.push(n);
      const k = kontakt?.kontaktFuer(n); if (k) f.kontakte.push(k);
      if (kontakt && o.geometry.attributes._lage) for (const m of [].concat(o.material)) kontakt.kontaktEinbauen(m, { value: (k || kontakt.NICHTS).wert });
    }
    f.netze = { g, liste };
    f.innen.scale.setScalar(f.skala * groesse);
    f.tuecher = stoff ? stoff.tuecherFinden(f.innen) : [];
  }

  // Hände in der Größe der Klasse (js/griffe.js); auch in der Ruhelage, die jeder Posenwechsel zurückholt
  handStellen(klasse) {
    const f = this.figur, g = handGroesse(f.innen, klasse);
    for (const [k, , , s] of f.ruhe) if (/^Wrist/.test(k.name)) s.setScalar(g);
  }

  // Halter am Griffrahmen wie Held.halterBauen: um X gedreht, Größe gegen die Weltgröße des Rahmens
  async waffeHolen(name, klasse, element) {
    const w = PROFIL_WAFFEN[name], f = this.figur;
    if (!w) return null;
    let modell = w.je?.[klasse] || w.modell;
    const imEl = /56\.glb$/.test(modell) ? imElement(modell, element) : modell;
    if (imEl !== modell && await this.datei(imEl).catch(() => null)) modell = imEl;
    if (f.halter[modell]) return f.halter[modell];
    const g = await this.datei(modell);
    if (f.halter[modell]) return f.halter[modell];
    const r = f.innen.getObjectByName(w.rahmen);
    if (!r) return null;
    const halter = new THREE.Group();
    halter.rotation.x = -Math.PI / 2;
    const ws = r.getWorldScale(new THREE.Vector3()).multiplyScalar(f.skala / f.innen.scale.x);   // unabhängig von der Größe der Figur
    if (/^Griff_/.test(w.rahmen)) ws.multiplyScalar((HANDGROESSE[klasse] || 1) / f.innen.getObjectByName('WristR').scale.x);   // und der Hände, die gerade zu sehen sind
    halter.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z);
    const lage = w.rahmen === 'Griff_R' && GRIFFLAGE[klasse];
    if (lage) halter.position.set(lage[0] / ws.x, lage[1] / ws.y, lage[2] / ws.z).applyQuaternion(halter.quaternion);
    g.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.envMapIntensity = 1.4; } });
    halter.add(g.scene);
    r.add(halter);
    halter.visible = false;
    f.halter[modell] = halter;
    return halter;
  }

  // Pose auf Bild 0 der Anzeige vermessen: Drehung so, dass die Brust bei allen gleich dreiviertel nach rechts schaut,
  // dann waagerecht mittig zwischen Kopf, Hüfte und Händen, oben am Scheitel; Hände bleiben im Bild
  ausrichten(dreh) {
    const f = this.figur, v = n => f.innen.getObjectByName(n)?.getWorldPosition(new THREE.Vector3());
    this.drehteller.rotation.y = 0;
    this.drehteller.position.set(0, 0, 0);
    f.innen.position.set(0, 0, 0);
    this.posieren(0);
    f.innen.updateMatrixWorld(true);
    const mitte = new THREE.Vector3();
    for (const n of ['Hips', 'Chest', 'Head']) mitte.add(v(n) || new THREE.Vector3());
    mitte.multiplyScalar(1 / 3);
    f.innen.position.set(-mitte.x, 0, -mitte.z);
    const l = v('UpperArmL') || v('UpperArm.L'), r = v('UpperArmR') || v('UpperArm.R'), oben = v('Kopf_Oben') || v('Head');
    // Brust zeigt nach oben × (rechte Schulter − linke Schulter)
    this.winkel = BLICK_WINKEL + dreh - Math.atan2(r.z - l.z, -(r.x - l.x));
    this.drehteller.rotation.y = this.winkel;
    this.drehteller.updateMatrixWorld(true);
    const pkt = ['Head', 'Hips', 'Chest', 'WristL', 'WristR'].map(v).filter(Boolean), xs = pkt.map(p => p.x);
    const lo = Math.min(...xs), hi = Math.max(...xs);
    this.drehteller.position.x = -(lo + hi) / 2;
    const seite = this.kam.aspect || 0.8;
    // oben: Scheitel oder erhobene Hand; Höhe so, dass Breite und Kopf bis Hüfte hineinpassen
    const top = Math.max(oben.y + BLICK.luft + this.kopfputz, ...pkt.slice(3).map(p => p.y + 0.18));
    const huefte = v('Hips').y;
    this.hoehe = Math.min(BLICK.maxHoehe, Math.max(BLICK.hoehe, ((hi - lo) / 2 + BLICK.rand) * 2 / seite, top - huefte + 0.4));
    this.ziel = top - this.hoehe / 2;
    this.kamera(seite);
  }

  // Stoff um dt Sekunden weiterrechnen (Umhang, Rock, Kapuze); nach jedem Stellen der Pose, vor dem Zeichnen
  stoffFallen(dt) {
    const f = this.figur;
    if (!f.tuecher?.length && !f.kontakte?.length) return;
    this.drehteller.updateMatrixWorld(true);
    for (const t of f.tuecher) for (let k = Math.max(1, Math.round(dt * 60)); k > 0; k--) t.bild(1 / 60);
    for (const k of f.kontakte) k.bild();
  }

  // Clips auf die Zeit stellen: feste Bilder bleiben stehen, Schleifen laufen; dazu leises Atmen (Brust hebt sich, Schultern gehen mit)
  posieren(t) {
    const f = this.figur;
    for (const [a, fest] of this.aktionen) a.time = fest ?? (t % a.getClip().duration);
    f.griff?.vor(); f.mixer.update(0); f.griff?.nach(1, true);
    if (t > 0) {
      const atem = Math.sin(t * Math.PI * 2 / 4.2);
      f.brust?.rotateX(-0.012 * atem);
      f.hals?.rotateX(0.008 * atem);
      f.schulterL?.rotateZ(0.01 * atem);
      f.schulterR?.rotateZ(-0.01 * atem);
    }
  }

  // held: { klasse, waffe, element, stufe, farbe } (wie ashveil.held + Klassenfarbe) oder null = noch kein Held (Schattenfigur).
  // pose: zum Ausprobieren eine eigene Pose statt der aus PROFIL_POSEN
  async zeigen(held) {
    const nr = ++this.nr;
    const waffe = held && PROFIL_WAFFEN[held.waffe] ? held.waffe : null;
    const pose = held?.pose || (held && (PROFIL_POSEN[held.klasse + ':' + held.waffe] || PROFIL_POSEN[held.waffe])) || { clip: STAND, bild: null, voll: true };
    const element = held ? PROFIL_ELEMENTE[held.element] || null : null;
    // anderer Held, während das Bild schon steht: kurz abblenden, dann wieder auf
    const schluessel = held ? [held.klasse, held.waffe, held.element, held.stufe, held.farbe, pose.clip[1], pose.bild].join(':') : '-';
    if (this.huelle.classList.contains('mit-3d') && schluessel !== this.schluessel) this.canvas.classList.add('wechselt');
    this.schluessel = schluessel;
    const [datei, groesse] = FIGUR56[held?.klasse] || FIGUR56.krieger;
    const grund = 'figuren56/' + datei + '.glb', kleid = held && ELEMENT56[held.element] && await this.datei(imElement(grund, held.element)).catch(() => null) || await this.datei(grund).catch(() => null);
    const [stoff, kontakt] = await Promise.all([import('../js/tuch.js?v=n0.136'), import('../js/kontakt56.js?v=n0.136')].map(p => p.catch(() => null)));   // rechnen mit den Matrizen beider three-Fassungen
    const f = await this.figurBauen(!!kleid);
    const [halter, haupt, stand] = await Promise.all([waffe && !pose.frei ? this.waffeHolen(waffe, held.klasse, held.element) : null, this.clip(pose.clip), this.clip(STAND)]);
    if (nr !== this.nr) return;
    this.leuchtet = [kleid?.scene, halter].filter(Boolean);
    this.kopfputz = ELEMENT56[held?.element] && schrittVon(held.stufe) >= 4 ? 0.15 : 0;   // Hut, Krone und Kamm sollen ins Bild passen
    for (const s of this.leuchtet) { elementVorbereiten(s); elementStellen(s, schrittVon(held?.stufe)); }
    if (halter && kontakt) halter.traverse(o => { if (o.isMesh) { o.geometry = kontakt.waffenLage(o.geometry, THREE); for (const m of [].concat(o.material)) kontakt.kontaktEinbauen(m, { value: kontakt.NICHTS.wert }); } });
    if (kleid) this.ankleiden(kleid, groesse, stoff, kontakt);
    for (const h of Object.values(f.halter)) h.visible = h === halter;
    // Pose: voll = der Clip trägt den ganzen Körper, sonst oben der Clip, unten der Stand
    f.mixer.stopAllAction();
    f.mixer.uncacheRoot(f.innen);
    if (held) this.handStellen(held.klasse);
    f.griff = waffe === 'schwert' || waffe === 'muskete' ? new Griff(f.innen, held.klasse) : null;
    for (const [k, p, q, s] of f.ruhe) { k.position.copy(p); k.quaternion.copy(q); k.scale.copy(s); }
    const teil = (c, oben) => new THREE.AnimationClip(c.name + (oben ? '_oben' : '_unten'), c.duration, c.tracks.filter(t => OBEN.test(t.name.split('.')[0]) === oben));
    const liste = !haupt ? [[stand, null]] : pose.voll ? [[haupt, pose.bild]] : [[teil(haupt, true), pose.bild], [teil(stand, false), null]];
    this.aktionen = liste.filter(([c]) => c).map(([c, fest]) => { const a = f.mixer.clipAction(c); a.setLoop(THREE.LoopRepeat, Infinity); a.play(); return [a, fest]; });
    this.ausrichten(pose.dreh || 0);
    this.stoffFallen(1.5);
    // Licht: Klassenfarbe als Kante, Element von unten und an der Hand; ohne Held nur Kanten (Umriss im Dunkeln)
    const L = this.licht, schatten = !held, leuchtet = element && (element.art === 'glut' || element.art === 'blitz' || element.art === 'gift');
    L.klasse.color.copy(lin(held?.farbe || '#8e9b6c'));
    L.haupt.intensity = schatten ? 0 : LICHT.haupt;
    L.himmel.intensity = schatten ? 0.05 : LICHT.himmel;
    L.unten.color.copy(lin(element?.licht || '#d0662c'));
    L.unten.intensity = schatten ? 0 : element ? LICHT.unten * (leuchtet ? 1 : 0.6) : 0.9;
    L.hand.color.copy(lin(element?.funke || '#ffffff'));
    L.hand.intensity = !schatten && leuchtet ? LICHT.hand : 0;
    this.szene.environmentIntensity = schatten ? 0.04 : LICHT.umgebung;
    // Teilchen: vom unteren Bildrand über die Breite der Figur; Hand = freie Hand beim Buch, sonst die Waffenhand
    this.handKnochen = f.innen.getObjectByName(waffe === 'muskete' ? 'WristL' : 'WristR');
    this.teilchen.setzen(schatten ? null : element, new THREE.Vector3(0, this.ziel - this.hoehe / 2 - 0.05, 0), 0.75);
    this.huelle.classList.toggle('schatten-held', schatten);
    if (this.ruhig()) this.zeit = 0;
    this.zeichnen();
    requestAnimationFrame(() => { this.huelle.classList.add('mit-3d'); this.canvas.classList.remove('wechselt'); });
    this.start();
  }

  zeichnen() {
    const f = this.figur;
    if (!f) return;
    const ruhig = this.ruhig(), t = ruhig ? 0 : this.zeit;
    this.drehteller.rotation.y = this.winkel;
    this.posieren(t);
    this.stoffFallen(ruhig ? 0 : BILDZEIT / 1000);
    // Teilchen in Weltlage; der Hauch folgt der Hand
    this.drehteller.updateMatrixWorld(true);
    if (this.handKnochen) { this.handKnochen.getWorldPosition(this.teilchen.hand); this.licht.hand.position.copy(this.teilchen.hand); }
    this.teilchen.zeichnen(t + 1.7);
    for (const s of this.leuchtet || []) elementGlimmen(s, 0.10 + 0.07 * Math.sin(t * 1.5));
    if (this.teilchen.art === 'blitz') this.licht.hand.intensity = (Math.floor((t + 1.7) * 9) % 3 === 0 ? 0.2 : 1.2) * LICHT.hand;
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
      if (this.ruhig()) { this.laeuft = false; this.zeichnen(); return; }
      this.raf = requestAnimationFrame(schritt);
      const dt = t - this.letzt;
      if (dt < BILDZEIT - 3) return;
      this.letzt = t;
      this.zeit += Math.min(dt, 100) / 1000;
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
    this.teilchen.weg();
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
