// Das Niemandsland (karte.html): die Chronik als Scrollytelling über dem Kartenblock.
// Übernommen aus der Vorschau lore-scrolly (Stand 09.12.2026); Karte direkt aus modelle/weltkarte/weltkarte_block.glb,
// Szenen aus modelle/szenen/<id>/. Zurück (auch Esc) führt ins Hauptmenü des Spiels.
// Scrollen (Mausrad, Pfeile, Leertaste, Wischen) führt die Kamera frei von Ereignis zu Ereignis, in fester Abfolge der Chronik.
// Die Karte bleibt der Kartenblock (unverändert aus Blender), nur nachts: der Ort des Ereignisses liegt im Licht, der Rest im Dunkel.
// Hat ein Ereignis eine Szene, taucht die Kamera hinab und die Szene erscheint (leicht drehbar mit der Maus).
import * as T from '../vendor/drei.js';
import { szeneLaden } from './chronik-szene.js?v=chronik1';

const Q = '?v=chronik1';            // Anhang gegen alte Stände im Browser-Speicher (bei neuen Daten erhöhen)
const KARTE = 'modelle/weltkarte';
const MENUE = 'rollenspiel/';
// Szenen je Ereignis: pfad = Ordner der Tiefen-Ebenen, satz = Stelle im Text, die die Szene zeigt (Bildunterschrift)
const SZENEN = {
  erster_riss: { pfad: 'modelle/szenen/erster_riss', satz: 'Kirche ohne Dach', tafel: 'rechts' },
  graufurt: { pfad: 'modelle/szenen/graufurt', satz: 'verschwinden einige der Toten', tafel: 'rechts' },
  elbfurt: { pfad: 'modelle/szenen/elbfurt' },
  haeuser_der_weisheit: { pfad: 'modelle/szenen/haeuser_der_weisheit', satz: 'sammeln Berichte', tafel: 'rechts' },
  flucht_meer: { pfad: 'modelle/szenen/flucht_meer', satz: 'erreichen Tazrûn', tafel: 'rechts' },
};
const KAPITEL_ZEIT = {
  'Der erste Riss': 'um 1044 bis 1054', 'Die erste Wacht': '1054 bis 1096', 'Die zweite Wacht': '1096 bis 1104', 'Die dritte Wacht': '1105 bis 1142',
  'Die vierte Wacht': '1142 bis 1210', 'Die fünfte Wacht': '1210 bis 1302', 'Die siebte Wacht': '1396 bis 1472', 'Die achte Wacht': '1472 bis 1548',
  'Die neunte Wacht': '1548 bis 1668', 'Die zehnte Wacht': '1668 bis 1804', 'Die elfte Wacht': '1804 bis 1927',
};
const ROEMISCH = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];
const RUHIG = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);

// ------------------------------------------------------------------ Seite: Zurück, Text nie markierbar
// Im Spiel öffnet das Hauptmenü die Karte als Ebene (iframe, ?eingebettet): dann „Zurück“ als Nachricht an das Menü statt
// Seitenwechsel, sonst endet das Vollbild. Die Ebene blendet selbst aus.
const EINGEBETTET = window.parent !== window && new URLSearchParams(location.search).has('eingebettet');
const zumMenue = () => {
  if (EINGEBETTET) { parent.postMessage('niemandsland-zu', location.origin); return; }
  document.body.classList.add('geht'); setTimeout(() => location.assign(MENUE), 260);
};
$('zurueck').addEventListener('click', ev => { ev.stopPropagation(); zumMenue(); });
document.addEventListener('selectstart', ev => ev.preventDefault());
document.addEventListener('dragstart', ev => ev.preventDefault());
document.addEventListener('contextmenu', ev => { if (!ev.target.closest?.('#lesen')) ev.preventDefault(); });

// ------------------------------------------------------------------ Laden (Ladeschirm mit Balken für die große Kartendatei)
const GLB_GROESSE = 10385020;
const mb = b => (b / 1048576).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
let geladenFertig = false;
function ladeStand(geladen, gesamt) {
  const t = Math.min(1, geladen / gesamt);
  $('laden').classList.remove('warten');
  $('lade-balken').style.width = `${(t * 100).toFixed(1)}%`;
  $('lade-menge').textContent = t >= 1 ? 'wird aufgebaut …' : `${mb(geladen)} von ${mb(gesamt)} MB`;
}
function ladeFehler(grund) {
  if (geladenFertig) return;
  console.error(grund);
  $('laden').classList.add('fehler'); $('laden').classList.remove('warten');
  $('lade-text').textContent = 'Die Karte konnte nicht geladen werden.'; $('lade-menge').textContent = '';
  $('lade-neu').hidden = false;
}
$('lade-neu').addEventListener('click', () => location.reload());
addEventListener('error', ev => ladeFehler(ev.error || ev.message));
addEventListener('unhandledrejection', ev => ladeFehler(ev.reason));
async function json(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); }
async function glbHolen(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  // Gepackt geliefert (content-encoding) stimmt content-length nicht: dann die bekannte Größe
  const gesamt = (!r.headers.get('content-encoding') && +r.headers.get('content-length')) || GLB_GROESSE;
  if (!r.body?.getReader) { const b = await r.arrayBuffer(); ladeStand(1, 1); return b; }
  const leser = r.body.getReader(); const teile = []; let geladen = 0;
  ladeStand(0, gesamt);
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    teile.push(value); geladen += value.byteLength; ladeStand(Math.min(geladen, gesamt * 0.99), gesamt);
  }
  const alles = new Uint8Array(geladen); let o = 0; for (const t of teile) { alles.set(t, o); o += t.byteLength; }
  ladeStand(1, 1);
  return alles.buffer;
}
const [kartenGltf, markenDaten, zeit] = await Promise.all([
  glbHolen(`${KARTE}/weltkarte_block.glb${Q}`).then(buf => new Promise((ok, fehler) => new T.GLTFLoader().parse(buf, '', ok, fehler))),
  json(`${KARTE}/marken.json${Q}`), json(`${KARTE}/zeitleiste.json${Q}`),
]);

const canvas = $('buehne');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = T.SRGBColorSpace;
const scene = new T.Scene();
const kamera = new T.PerspectiveCamera(30, 1, 0.5, 1200);
scene.fog = new T.Fog(0x0a0f0e, 160, 420);


// ------------------------------------------------------------------ Karte bei Nacht
const U = { uFokus: { value: new T.Vector3() }, uRadius: { value: 30 }, uZeit: { value: 0 }, uNacht: { value: 1 }, uSchlund: { value: new T.Vector3() }, uPuls: { value: 0 } };
const GLSL_RAUSCH = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float rausch(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * rausch(p); p *= 2.03; a *= .5; } return s; }`;
// Nachtlicht der Karte als Funktion: gilt für die Karte und für alles, was auf ihr steht (Mauern, Straßen, Kreuze)
const GLSL_NACHT = `
  uniform vec3 uFokus; uniform float uRadius; uniform float uZeit; uniform float uNacht; uniform vec3 uSchlund; uniform float uPuls;
  ${GLSL_RAUSCH}
  vec3 nachtLicht(vec3 c, vec3 welt){
    float l = dot(c, vec3(.299, .587, .114));
    // Nacht: entsättigt, kühl (Teal), dunkel; im Mondlicht um den Ort warm und hell, Wolkenschatten ziehen
    vec3 nacht = mix(vec3(l) * vec3(.46, .66, .70), c * vec3(.7, .85, .9), .25) * .30;
    float dd = distance(welt.xz, uFokus.xz);
    float spot = 1. - smoothstep(uRadius * .18, uRadius, dd);
    float w = fbm(welt.xz * .07 + vec2(uZeit * .006, uZeit * .0025));
    float wolke = smoothstep(.35, .75, w);
    vec3 mond = mix(vec3(l) * vec3(.80, .86, .84), c, .62) * vec3(.98, .95, .88) * (.95 - .35 * wolke);
    return mix(nacht * (.8 + .4 * w), mond, spot * uNacht);
  }
  // Karmesinrotes Licht aus dem Schlund fällt auf das Relief ringsum (statt eines aufgesetzten Leuchtflecks)
  vec3 schlundGlut(vec3 c, vec3 welt){
    float r = distance(welt.xz, uSchlund.xz);
    float f = exp(-r * r / .45) * (.5 + .2 * uPuls) + exp(-r * r / 3.) * .06;
    float l = dot(c, vec3(.299, .587, .114));
    return c * (1. - .25 * f) + vec3(.62, .07, .10) * f * (.18 + 1.2 * l);
  }`;
function nachtMaterial(map, istRand) {
  // glTF-Texturen: Ursprung oben links (flipY bleibt aus), Rand nicht wiederholen
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping; map.needsUpdate = true;
  const m = new T.MeshBasicMaterial({ map });
  m.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWelt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWelt; ${GLSL_NACHT}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec3 c = nachtLicht(diffuseColor.rgb, vWelt);
        ${istRand ? '' : 'c = schlundGlut(c, vWelt);'}
        ${istRand ? 'c *= vec3(.42, .5, .5) * (.6 + .4 * smoothstep(-7., 2., vWelt.y));' : ''}
        float kante = smoothstep(50.2, 44., abs(vWelt.x)) * smoothstep(44.6, 38.5, abs(vWelt.z));
        ${istRand ? '' : 'c *= mix(.6, 1., kante);'}
        diffuseColor.rgb = c;
      }`);
  };
  return m;
}
// Zusätze auf der Karte (Siechenmauer, Marschstraße, Kreuze): gleiche Nacht- und Mondbeleuchtung wie das Relief,
// eigene Schattierung aus der Flächenneigung (Licht von Nordwesten wie im Relief), Stein-/Staubstruktur,
// etwas heller als der Grund; die roten Kreuze glimmen schwach in Karmesin.
function zusatzMaterial(name) {
  const art = name.includes('Kreuze') ? (name.includes('Siechen') ? 2 : 3) : (name.includes('Mauer') ? 0 : 1);
  const grund = [[0.20, 0.18, 0.15], [0.25, 0.19, 0.13], [0.36, 0.03, 0.04], [0.24, 0.15, 0.08]][art];
  return new T.ShaderMaterial({
    fog: true, side: T.DoubleSide,
    uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), U, { uFarbe: { value: new T.Color(...grund) }, uArt: { value: art } }),
    vertexShader: `varying vec3 vWelt;
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWelt = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uFarbe; uniform int uArt; varying vec3 vWelt; ${GLSL_NACHT}
      #include <fog_pars_fragment>
      void main(){
        vec3 n = normalize(cross(dFdx(vWelt), dFdy(vWelt)));
        if (dot(n, cameraPosition - vWelt) < 0.) n = -n;
        float lam = .42 + .85 * max(dot(n, normalize(vec3(-.45, .75, -.5))), 0.);
        float k = fbm(vWelt.xz * 11. + vec2(vWelt.y * 7.));
        vec3 c = uFarbe;
        if (uArt == 0) { float lage = 1. - smoothstep(.0, .06, abs(fract(vWelt.y * 24.) - .5) - .38); c *= (.7 + .6 * k) * (1. - .3 * lage); }
        else if (uArt == 1) c *= .75 + .55 * k;
        else c *= .85 + .3 * k;
        vec3 r = nachtLicht(c * lam, vWelt) * 1.25;
        if (uArt == 2) r = mix(r, uFarbe * (.75 + .35 * uPuls) * lam * 1.6, .55);
        r = schlundGlut(r, vWelt);
        float kante = smoothstep(50.2, 44., abs(vWelt.x)) * smoothstep(44.6, 38.5, abs(vWelt.z));
        gl_FragColor = vec4(r * mix(.6, 1., kante), 1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
const karte = new T.Group(); scene.add(karte);
kartenGltf.scene.updateMatrixWorld(true);
const kartenNetze = []; kartenGltf.scene.traverse(o => { if (o.isMesh) kartenNetze.push(o); });
for (const o of kartenNetze) {
  let mat;
  if (o.name === 'Karte_Oben') mat = nachtMaterial(o.material.map, false);
  else if (o.name === 'Karte_Rand') mat = nachtMaterial(o.material.map, true);
  else mat = zusatzMaterial(o.name);
  const m = new T.Mesh(o.geometry, mat); m.name = o.name; m.applyMatrix4(o.matrixWorld); karte.add(m);
}

// Weicher Schatten unter dem Block und Nebelmeer, aus dem der Block ragt
function verlauf(innen, aussen, n = 256) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = n / 2;
  const v = g.createRadialGradient(r, r, 0, r, r, r); v.addColorStop(0, innen); v.addColorStop(1, aussen); g.fillStyle = v; g.fillRect(0, 0, n, n);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
const schatten = new T.Mesh(new T.PlaneGeometry(170, 155), new T.MeshBasicMaterial({ map: verlauf('rgba(0,0,0,.85)', 'rgba(0,0,0,0)'), transparent: true, depthWrite: false, fog: false }));
schatten.rotation.x = -Math.PI / 2; schatten.position.y = -7.3; scene.add(schatten);

const nebelMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: { uZeit: U.uZeit, uDichte: { value: 0.5 } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uZeit; uniform float uDichte; varying vec3 vW; ${GLSL_RAUSCH}
    void main(){
      vec2 p = vW.xz * .018;
      float n = fbm(p + vec2(uZeit * .004, -uZeit * .002)) * .65 + fbm(p * 2.3 - vec2(uZeit * .007, uZeit * .003)) * .35;
      float r = length(vW.xz / vec2(260., 240.));
      float a = smoothstep(.32, .75, n) * (1. - smoothstep(.55, 1., r)) * uDichte;
      gl_FragColor = vec4(vec3(.26, .33, .33) * (.55 + .6 * n), a);
    }`,
});
for (const [y, s] of [[-5.6, 1], [-3.9, 1.15], [-2.4, 1.3]]) {
  const n = new T.Mesh(new T.PlaneGeometry(560, 520), nebelMat); n.rotation.x = -Math.PI / 2; n.position.y = y; n.scale.setScalar(s); n.renderOrder = 2; scene.add(n);
}
// Dunstschwaden über der Oberseite (sehr leicht), ziehen langsam
const schwadenMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: { uZeit: U.uZeit, uFokus: U.uFokus, uRadius: U.uRadius },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uZeit; uniform vec3 uFokus; uniform float uRadius; varying vec3 vW; ${GLSL_RAUSCH}
    void main(){
      vec2 p = vW.xz * .05;
      float n = fbm(p + vec2(uZeit * .01, uZeit * .004));
      float frei = smoothstep(uRadius * .15, uRadius * .7, distance(vW.xz, uFokus.xz));
      float a = smoothstep(.5, .85, n) * .32 * frei * smoothstep(52., 40., abs(vW.x)) * smoothstep(46., 36., abs(vW.z));
      gl_FragColor = vec4(vec3(.55, .64, .62), a);
    }`,
});
const schwaden = new T.Mesh(new T.PlaneGeometry(104, 92), schwadenMat); schwaden.rotation.x = -Math.PI / 2; schwaden.position.y = 4.2; schwaden.renderOrder = 3; scene.add(schwaden);

// Asche: langsam sinkende Flocken
const ASCHE = RUHIG ? 0 : 700;
const ascheGeo = new T.BufferGeometry(); const ap = new Float32Array(ASCHE * 3); const aph = new Float32Array(ASCHE);
for (let i = 0; i < ASCHE; i++) { ap[i * 3] = (Math.random() - .5) * 120; ap[i * 3 + 1] = Math.random() * 40 - 4; ap[i * 3 + 2] = (Math.random() - .5) * 110; aph[i] = Math.random() * 100; }
ascheGeo.setAttribute('position', new T.BufferAttribute(ap, 3)); ascheGeo.setAttribute('ph', new T.BufferAttribute(aph, 1));
const ascheMat = new T.ShaderMaterial({
  transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: { uZeit: U.uZeit, uPix: { value: 1 } },
  vertexShader: `uniform float uZeit; uniform float uPix; attribute float ph; varying float vA;
    void main(){ vec3 p = position; p.y = mod(p.y - uZeit * .35 - ph, 44.) - 4.; p.x += sin(uZeit * .2 + ph) * 1.5; p.z += cos(uZeit * .17 + ph * 1.3) * 1.2;
      vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = uPix * (1.4 + fract(ph) * 1.6) * 30. / -mv.z;
      vA = (.25 + .35 * fract(ph * 7.)) * smoothstep(-4., 2., p.y) * smoothstep(300., 30., -mv.z); }`,
  fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - .5; float a = smoothstep(.5, .1, length(d)) * vA; gl_FragColor = vec4(vec3(.86, .82, .74) * a, a); }`,
});
if (ASCHE) scene.add(new T.Points(ascheGeo, ascheMat));

// ------------------------------------------------------------------ Marken
const marken = markenDaten.marken.filter(m => m.art !== 'ebene');
const nachId = Object.fromEntries(markenDaten.marken.map(m => [m.id, m]));
// Schlund: karmesinrotes Glühen, pulsiert
const sl = nachId.schlund;
const glut = new T.Sprite(new T.SpriteMaterial({ map: verlauf('rgba(255,110,90,1)', 'rgba(158,28,38,0)', 128), color: 0xff5a50, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
glut.position.set(sl.x, sl.y + 0.12, sl.z); scene.add(glut); U.uSchlund.value.set(sl.x, sl.y, sl.z);

const ebene = $('schilder');
const schilder = marken.map(m => {
  const d = document.createElement('div'); d.className = 'marke' + (m.art === 'macht' ? ' macht' : ''); d.textContent = m.name; ebene.appendChild(d);
  return { m, d, p: new T.Vector3(m.x, m.y + 0.12, m.z), an: false, aktiv: false };
});

// ------------------------------------------------------------------ Stationen der Chronik
const GESAMT = { z: new T.Vector3(0, -2, 6), d: 132, a: 0, e: 0.78 };
const stationen = [{ typ: 'intro', kam: { ...GESAMT, d: 150, e: 0.7 }, jahr: 1044 }];
let kapAlt = null, kapNr = 0;
const kapitelListe = [];
for (const e of zeit.eintraege) {
  const orte = (e.orte || []).map(id => nachId[id]).filter(Boolean);
  if (e.kapitel !== kapAlt) {
    kapAlt = e.kapitel; kapNr++;
    // Kapitel: Blick über die Gegend der ersten Orte dieses Kapitels
    const ersteOrte = zeit.eintraege.filter(x => x.kapitel === e.kapitel).flatMap(x => (x.orte || []).map(id => nachId[id]).filter(Boolean));
    const kz = mitte(ersteOrte.length ? ersteOrte : null);
    stationen.push({ typ: 'kapitel', kapitel: e.kapitel, nr: kapNr, kam: kz ? { z: kz.z, d: Math.max(58, kz.r * 2.2 + 40), a: (kapNr % 2 ? -0.22 : 0.2), e: 0.92 } : { ...GESAMT }, jahr: e.sortierung });
    kapitelListe.push({ name: e.kapitel, i: stationen.length - 1, nr: kapNr });
  }
  const mz = mitte(orte.length ? orte : null);
  const i = stationen.length;
  const a = Math.sin(i * 2.399) * 0.42, el = 0.58 + 0.12 * Math.cos(i * 1.7);
  const kam = mz ? { z: mz.z, d: Math.min(64, Math.max(20, 18 + mz.r * 1.5)), a, e: el } : { ...GESAMT, a: a * 0.5 };
  stationen.push({ typ: 'ereignis', e, orte: orte.map(o => o.id), kam, jahr: e.sortierung });
  if (SZENEN[e.id] && mz) stationen.push({ typ: 'szene', e, orte: orte.map(o => o.id), szene: e.id, kam: { z: mz.z.clone(), d: 9, a: a + 0.08, e: 0.5 }, jahr: e.sortierung });
}
function mitte(orte) {
  if (!orte) return null;
  const z = new T.Vector3(); for (const o of orte) z.add(new T.Vector3(o.x, o.y, o.z)); z.divideScalar(orte.length);
  let r = 0; for (const o of orte) r = Math.max(r, Math.hypot(o.x - z.x, o.z - z.z));
  return { z, r };
}
const N = stationen.length;

// ------------------------------------------------------------------ Ablauf
// frei:  Scrollen schiebt das Ziel, die Kamera folgt weich. Eine Szene hält das Ziel an (Hineinzoomen nicht überspringbar).
// fahrt: feste Kamerafahrt (Eintauchen, Sprung). Eingaben ruhen, bis sie durchgelaufen ist (Eintauchen kurz, 1,5 s).
// szene: Halt in der Szene. Nach kurzer Ruhe (gegen Nachlauf des Mausrads) geht es mit normalem Scrollen frei weiter.
let ziel = 0, p = 0, ruheSeit = 0, lesenOffen = false;
let modus = 'frei', fahrt = null, szeneIdx = -1, ankunft = 0, austritt = 0, verlassen = -1;
let tempo = 1, virt = 0, virtLetzt = performance.now();
const jetzt = () => { const n = performance.now(); virt += (n - virtLetzt) / 1000 * tempo; virtLetzt = n; return virt; };
const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const SZ_IDX = stationen.map((s, i) => (s.typ === 'szene' ? i : -1)).filter(i => i >= 0);
const VERWEILEN = 0.6, AUSTRITT = 0.7, EIN_DAUER = 1.5, AUS_DAUER = 3.2;

function sperre(von, nach) {
  if (nach > von) { for (const s of SZ_IDX) if (s > von + 1e-3 && s <= nach) return s; }
  else for (let k = SZ_IDX.length - 1; k >= 0; k--) { const s = SZ_IDX[k]; if (s < von - 1e-3 && s >= nach) return s; }
  return nach;
}
function schieben(d) {
  if (lesenOffen) return;
  if (modus === 'szene') { if (jetzt() - ankunft > VERWEILEN) szeneVerlassen(); else return; }
  if (modus !== 'frei') return;
  ziel = sperre(p, klemm(ziel + d, 0, N - 1)); ruheSeit = jetzt();
}
function schritt(r) {
  if (lesenOffen) return;
  if (modus === 'szene') { if (jetzt() - ankunft > VERWEILEN) szeneVerlassen(); else return; }
  if (modus !== 'frei') return;
  ziel = sperre(p, klemm(Math.round(ziel) + r, 0, N - 1)); ruheSeit = -1e9;
}
// Szene verlassen: ab hier normales Scrollen; dieselbe Szene startet erst wieder, wenn man sich von ihr entfernt hat
function szeneVerlassen() { verlassen = szeneIdx; modus = 'frei'; ziel = p; }
function fahrtStarten(art, nach, dauer, extra = {}) { fahrt = { art, von: p, nach, t0: jetzt(), dauer, ...extra }; modus = 'fahrt'; }
let szOpazJetzt = 0, schleierJetzt = 0, szObjJetzt = null;
function springen(i) {
  if (lesenOffen || modus === 'fahrt') return;
  i = klemm(i, 0, N - 1); if (stationen[i].typ === 'szene') i -= 1;
  if (Math.abs(i - p) < 0.01) return;
  fahrtStarten('sprung', i, Math.min(5, 2.4 + Math.abs(i - p) * 0.04), { start: kameraZustand(p), opazStart: szOpazJetzt, schleierStart: schleierJetzt, szObj: szObjJetzt });
  szeneIdx = -1;
}

// Leiste links
const strahl = $('strahl');
for (const k of kapitelListe) {
  const b = document.createElement('button'); b.className = 'kap'; b.type = 'button'; b.style.top = `${(k.i / (N - 1)) * 100}%`;
  b.title = k.name; b.innerHTML = `<span class="name">${k.name}</span>`;
  b.addEventListener('click', ev => { ev.stopPropagation(); springen(k.i); });
  strahl.appendChild(b); k.knopf = b;
}

addEventListener('wheel', ev => {
  if (lesenOffen && $('lesen').contains(ev.target)) return;
  ev.preventDefault(); let d = ev.deltaY; if (ev.deltaMode === 1) d *= 33; else if (ev.deltaMode === 2) d *= innerHeight;
  schieben(klemm(d / 520, -1.2, 1.2));
}, { passive: false });
addEventListener('keydown', ev => {
  if (ev.key === 'Escape') return lesenOffen ? lesen(false) : zumMenue();
  if (lesenOffen) return;
  if (['ArrowDown', 'PageDown', ' ', 'ArrowRight'].includes(ev.key)) { ev.preventDefault(); schritt(1); }
  if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(ev.key)) { ev.preventDefault(); schritt(-1); }
  if (ev.key === 'Home') springen(0); if (ev.key === 'End') springen(N - 1);
});
let tY = null;
addEventListener('touchstart', ev => { if (!lesenOffen) tY = ev.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', ev => { if (tY == null || lesenOffen) return; const y = ev.touches[0].clientY; schieben((tY - y) / 260); tY = y; }, { passive: true });
addEventListener('touchend', () => { tY = null; });
const maus = { x: 0, y: 0, gx: 0, gy: 0 };
addEventListener('pointermove', ev => { maus.x = ev.clientX / innerWidth * 2 - 1; maus.y = ev.clientY / innerHeight * 2 - 1; });

// ------------------------------------------------------------------ Texttafel und ganzer Eintrag
const absatz = s => s.replace(/\*\*(.+?)\*\*/g, '$1');
const absatzHtml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
let tafelFuer = -1;
function tafelSetzen(i) {
  if (i === tafelFuer) return; tafelFuer = i;
  const st = stationen[i];
  if (!st || !st.e) return;
  $('t-kapitel').textContent = st.e.kapitel; $('t-titel').textContent = st.e.titel; $('t-jahr').textContent = st.e.jahr;
  const sz = st.typ === 'szene' && SZENEN[st.szene];
  const txt = (sz && sz.satz && st.e.text.find(s => s.includes(sz.satz))) || st.e.text[0] || '';
  $('t-text').textContent = absatz(txt);
}
function lesen(an) {
  lesenOffen = an; $('lesen').classList.toggle('da', an);
  if (an) {
    const st = stationen[Math.round(p)]; if (!st || !st.e) return;
    $('l-kapitel').textContent = st.e.kapitel; $('l-titel').textContent = st.e.titel; $('l-jahr').textContent = st.e.jahr;
    $('l-text').innerHTML = st.e.text.map(s => `<p>${absatzHtml(s)}</p>`).join(''); $('lesen').scrollTop = 0;
  }
}
$('t-mehr').addEventListener('click', ev => { ev.stopPropagation(); lesen(true); });
$('l-zu').addEventListener('click', () => lesen(false));
function absaetzeHtml(liste) {
  let html = '', inListe = false;
  for (const z of liste) {
    const punkt = z.startsWith('- ');
    if (punkt && !inListe) { html += '<ul>'; inListe = true; }
    if (!punkt && inListe) { html += '</ul>'; inListe = false; }
    html += punkt ? `<li>${absatzHtml(z.slice(2))}</li>` : `<p>${absatzHtml(z)}</p>`;
  }
  return html + (inListe ? '</ul>' : '');
}
let loreTexte = null;
$('geschichte').addEventListener('click', async ev => {
  ev.stopPropagation();
  try { loreTexte ??= await json(`${KARTE}/lore_texte.json${Q}`); } catch (e) { console.error(e); return; }
  const t = loreTexte, esc = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  lesenOffen = true; $('lesen').classList.add('da');
  $('l-kapitel').textContent = 'Chronik'; $('l-titel').textContent = 'Weltgeschichte'; $('l-jahr').textContent = '';
  $('l-text').innerHTML = t.welt.map(w => `<h3>${esc(w.titel)}</h3>${absaetzeHtml(w.text)}`).join('') +
    `<h3>Die vier Mächte</h3>${absaetzeHtml(t.maechte_einleitung)}` +
    Object.values(t.maechte).map(m => `<h4>${esc(m.titel)}</h4>${absaetzeHtml(m.text)}`).join('');
  $('lesen').scrollTop = 0;
});

// ------------------------------------------------------------------ Szenen (alle früh vorladen, klein)
const szenen = {};
function szeneHolen(id) {
  if (!szenen[id]) {
    szenen[id] = { s: null, um: 0 };
    szeneLaden(renderer, SZENEN[id].pfad, Q).then(s => { s.groesse(); szenen[id].s = s; szenen[id].um = jetzt(); }).catch(e => { console.error(e); szenen[id].fehler = true; });
  }
  const e = szenen[id]; return e.s ? { s: e.s, fade: klemm((jetzt() - e.um) / 1.2) } : null;
}
setTimeout(() => { for (const i of SZ_IDX) szeneHolen(stationen[i].szene); }, 1200);

// Nebelschleier zwischen Karte und Szene
const schleierMat = new T.ShaderMaterial({
  transparent: true, depthTest: false, depthWrite: false,
  uniforms: { uZeit: U.uZeit, uA: { value: 0 }, uSeite: { value: 1.7 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
  fragmentShader: `uniform float uZeit, uA, uSeite; varying vec2 vUv; ${GLSL_RAUSCH}
    void main(){
      vec2 q = vUv * vec2(uSeite, 1.) * 2.2;
      float n = fbm(q + vec2(uZeit * .035, uZeit * .012)) * .7 + fbm(q * 2.7 - vec2(uZeit * .05, 0.)) * .3;
      vec3 c = mix(vec3(.08, .11, .11), vec3(.40, .48, .47), smoothstep(.25, .85, n));
      vec2 v = vUv - .5; c *= 1. - smoothstep(.3, .8, length(v * vec2(1., .85))) * .5;
      gl_FragColor = vec4(c, clamp(uA * (1.2 + .8 * (n - .5)), 0., 1.));
    }`,
});
const schleier = new T.Mesh(new T.PlaneGeometry(2, 2), schleierMat); schleier.frustumCulled = false;
const schleierSzene = new T.Scene(); schleierSzene.add(schleier);
const schleierKam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// ------------------------------------------------------------------ Kamera
const glatt = x => x * x * (3 - 2 * x);
const lerp = (a, b, t) => a + (b - a) * t;
function zwischen(A, B, t) {
  const weit = A.z.distanceTo(B.z);
  return { z: A.z.clone().lerp(B.z, t), d: lerp(A.d, B.d, t) + Math.sin(Math.PI * t) * Math.min(90, weit * 0.85),
    a: lerp(A.a, B.a, t), e: lerp(A.e, B.e, t) + 0.18 * Math.sin(Math.PI * t) * Math.min(1, weit / 25) };
}
function kameraZustand(pp) {
  const i = Math.min(N - 2, Math.floor(pp)); const f = klemm(pp - i);
  return zwischen(stationen[i].kam, stationen[i + 1].kam, glatt(f));
}
function kameraAus(Z, zeitS) {
  let { z, d, a, e } = Z;
  if (!RUHIG) { a += 0.05 * Math.sin(zeitS * 0.071) + maus.gx * 0.035; e += 0.025 * Math.sin(zeitS * 0.053) - maus.gy * 0.02; d *= 1 + 0.02 * Math.sin(zeitS * 0.09); }
  e = klemm(e, 0.18, 1.35);
  return { pos: new T.Vector3(z.x + d * Math.sin(a) * Math.cos(e), z.y + d * Math.sin(e), z.z + d * Math.cos(a) * Math.cos(e)), z, d };
}

// ------------------------------------------------------------------ Größe
function groesse() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); kamera.aspect = w / h;
  kamera.fov = w / h < 0.8 ? 46 : 30; kamera.updateProjectionMatrix();
  ascheMat.uniforms.uPix.value = renderer.getPixelRatio() * h / 900;
  schleierMat.uniforms.uSeite.value = w / h;
  for (const s of Object.values(szenen)) s.s && s.s.groesse();
}
addEventListener('resize', groesse); groesse();

// ------------------------------------------------------------------ Schleife
let zeitAlt = performance.now(); let zeitS = 0; let bildVersatz = 0; let jahrText = '';
const projiziert = new T.Vector3();
geladenFertig = true; $('laden').classList.add('weg');
function bild() {
  const jetztMs = performance.now(); const dt = Math.min(0.05, (jetztMs - zeitAlt) / 1000); zeitAlt = jetztMs; zeitS += dt; U.uZeit.value = zeitS;
  maus.gx += (maus.x - maus.gx) * Math.min(1, dt * 2); maus.gy += (maus.y - maus.gy) * Math.min(1, dt * 2);

  // --- Ablauf
  let Z;
  if (modus === 'fahrt') {
    const u = klemm((jetzt() - fahrt.t0) / fahrt.dauer);
    if (fahrt.art === 'sprung') { p = lerp(fahrt.von, fahrt.nach, glatt(u)); Z = zwischen(fahrt.start, stationen[fahrt.nach].kam, glatt(u)); }
    else { p = lerp(fahrt.von, fahrt.nach, u); Z = kameraZustand(p); }
    if (u >= 1) {
      p = ziel = fahrt.nach; ruheSeit = -1e9;
      if (fahrt.art === 'eintauchen') { modus = 'szene'; ankunft = jetzt(); austritt = 0; } else { modus = 'frei'; szeneIdx = -1; }
      fahrt = null;
    }
  } else if (modus === 'szene') {
    austritt *= Math.exp(-dt * 1.2);
    if (Math.abs(austritt) > AUSTRITT) fahrtStarten('auftauchen', klemm(szeneIdx + Math.sign(austritt), 0, N - 1), AUS_DAUER);
    Z = kameraZustand(p);
  } else {
    if (jetzt() - ruheSeit > 0.45) ziel += (Math.round(ziel) - ziel) * Math.min(1, dt * 3.5);
    p += (ziel - p) * (1 - Math.exp(-dt * 2.4));
    if (verlassen >= 0 && Math.abs(p - verlassen) > 0.95) verlassen = -1;
    if (szeneIdx >= 0 && verlassen < 0 && Math.abs(p - szeneIdx) > 1.0) szeneIdx = -1;
    const S = Math.round(ziel);
    if (stationen[S].typ === 'szene' && S !== verlassen && Math.abs(ziel - S) < 0.3 && Math.abs(p - S) < 1.05) {
      ziel = S; szeneIdx = S; fahrtStarten('eintauchen', S, 0.6 + (EIN_DAUER - 0.6) * Math.min(1, Math.abs(S - p)));
    }
    Z = kameraZustand(p);
  }
  const naechste = Math.round(p), nah = Math.abs(p - naechste);
  const st = stationen[naechste];

  // --- Szene und Schleier
  let szO = 0, schl = 0, szObj = null;
  if (szeneIdx >= 0) {
    const h = szeneHolen(stationen[szeneIdx].szene);
    const f = p - (szeneIdx - 1);
    if (modus === 'szene') { szO = 1; schl = 1; }
    else if (f <= 1) { schl = glatt(klemm((f - 0.45) / 0.3)); szO = glatt(klemm((f - 0.6) / 0.3)); }
    else { const g = f - 1; schl = 1 - glatt(klemm((g - 0.18) / 0.37)); szO = 1 - glatt(klemm(g / 0.3)); }
    if (h) { szObj = h.s; szO *= h.fade; } else szO = 0;
  }
  if (modus === 'fahrt' && fahrt.art === 'sprung') {
    const u = klemm((jetzt() - fahrt.t0) / fahrt.dauer);
    szO = fahrt.opazStart * (1 - glatt(klemm(u / 0.3))); schl = fahrt.schleierStart * (1 - glatt(klemm(u / 0.45))); szObj = fahrt.szObj;
  }
  szOpazJetzt = szO; schleierJetzt = schl; szObjJetzt = szObj;

  // --- Karte
  const k = kameraAus(Z, zeitS);
  kamera.position.copy(k.pos); kamera.lookAt(k.z);
  const tafelDa = modus === 'frei' && st.typ === 'ereignis' && nah < 0.45;
  const breit = innerWidth / innerHeight >= 0.8;
  bildVersatz += ((tafelDa ? 1 : 0) - bildVersatz) * Math.min(1, dt * 2.2);
  kamera.setViewOffset(innerWidth, innerHeight, breit ? innerWidth * 0.1 * bildVersatz : 0, breit ? 0 : innerHeight * 0.14 * bildVersatz, innerWidth, innerHeight);
  U.uFokus.value.copy(k.z); U.uRadius.value = Math.max(7, k.d * 0.42);
  const nacht = st.typ === 'intro' ? 0.8 : 1; U.uNacht.value += (nacht - U.uNacht.value) * Math.min(1, dt * 1.5);
  U.uPuls.value = 0.6 * Math.sin(zeitS * 1.3) + 0.4 * Math.sin(zeitS * 3.1);
  // Leuchtpunkt nur aus der Ferne als Orientierung; nah trägt das Licht auf dem Relief
  glut.material.opacity = 0.22 * Math.min(1, Math.max(0, (k.d - 12) / 30));
  glut.scale.setScalar(Math.min(1.4, Math.max(0.35, k.d * 0.010)) * (1 + 0.1 * U.uPuls.value));

  // --- Oberfläche
  document.body.classList.toggle('weg-intro', p > 0.25);
  const inSzene = modus === 'szene' || szO > 0.5;
  document.body.classList.toggle('in-szene', inSzene);
  const szAkt = inSzene && szeneIdx >= 0 && stationen[szeneIdx] ? SZENEN[stationen[szeneIdx].szene] : null;
  document.body.classList.toggle('tafel-rechts', !!(szAkt && szAkt.tafel === 'rechts'));
  document.body.classList.toggle('mit-satz', !!(szAkt && szAkt.satz));
  let zeigeTafel = false, tafelIdx = naechste;
  if (modus === 'frei') zeigeTafel = st.typ === 'ereignis' && nah < 0.3;
  else if (modus === 'szene') { zeigeTafel = jetzt() - ankunft > 0.5; tafelIdx = szeneIdx; }
  if (zeigeTafel) tafelSetzen(tafelIdx);
  $('tafel').classList.toggle('da', zeigeTafel);
  const zeigeKap = modus === 'frei' && st.typ === 'kapitel' && nah < 0.33;
  if (zeigeKap) { $('kap-nr').textContent = `Kapitel ${ROEMISCH[st.nr - 1] || st.nr}`; $('kap-titel').textContent = st.kapitel; $('kap-zeit').textContent = KAPITEL_ZEIT[st.kapitel] || ''; }
  $('kapitel').classList.toggle('da', zeigeKap);
  $('zeiger').style.top = `${(p / (N - 1)) * 100}%`;
  for (const kk of kapitelListe) kk.knopf.classList.toggle('durch', kk.i <= p + 0.01);
  const jt = st.typ === 'intro' ? '1044' : (st.e ? st.e.jahr : (KAPITEL_ZEIT[st.kapitel] || '').split(' bis ')[0]);
  const kt = st.kapitel || (st.e && st.e.kapitel) || 'Der erste Riss';
  const neu = `${jt}|${kt}`; if (neu !== jahrText) { jahrText = neu; $('jahr').firstChild.nodeValue = jt.replace(/^um /, ''); $('jahr-kapitel').textContent = kt; }

  // --- Marken: aktive Orte der Station, fern die Mächte
  const jahr = st.jahr || 1927; const aktiv = new Set(modus !== 'fahrt' && nah < 0.45 ? (st.orte || []) : []);
  const w = innerWidth, h = innerHeight;
  for (const s of schilder) {
    const m = s.m; const imJahr = (m.von == null || jahr >= m.von) && (m.bis == null || jahr < m.bis);
    const zeigen = aktiv.has(m.id) || (m.art === 'macht' && imJahr && k.d > 70 && st.typ !== 'intro');
    projiziert.copy(s.p).project(kamera);
    const sichtbar = zeigen && projiziert.z < 1 && Math.abs(projiziert.x) < 1.1 && Math.abs(projiziert.y) < 1.1;
    if (sichtbar) s.d.style.transform = `translate(${((projiziert.x + 1) / 2 * w).toFixed(1)}px, ${((1 - projiziert.y) / 2 * h).toFixed(1)}px) translate(-50%, -150%)`;
    if (sichtbar !== s.an) { s.an = sichtbar; s.d.classList.toggle('zu-sehen', sichtbar); }
    if (aktiv.has(m.id) !== s.aktiv) { s.aktiv = aktiv.has(m.id); s.d.classList.toggle('aktiv', s.aktiv); }
  }
  ebene.style.opacity = String(1 - Math.max(szO, schl));

  // --- Zeichnen: Karte, Nebelschleier, Szene
  renderer.autoClear = true;
  if (szO < 0.999 && schl < 0.999) renderer.render(scene, kamera); else renderer.clear();
  renderer.autoClear = false;
  if (schl > 0.001 && szO < 0.999) { schleierMat.uniforms.uA.value = schl; renderer.render(schleierSzene, schleierKam); }
  if (szObj && szO > 0.001) szObj.zeichne(szO, dt, maus, zeitS);
  renderer.autoClear = true;
  requestAnimationFrame(bild);
}
requestAnimationFrame(bild);
window.__chronik = {
  stationen,
  setze: i => { fahrt = null; verlassen = -1; if (stationen[i].typ === 'szene') { modus = 'szene'; szeneIdx = i; ankunft = jetzt(); austritt = 0; } else { modus = 'frei'; szeneIdx = -1; } ziel = p = i; ruheSeit = -1e9; },
  tauche: i => { fahrt = null; modus = 'frei'; szeneIdx = -1; ziel = p = i - 1; ruheSeit = -1e9; ziel = i; },
  blick: (x, z, d, a, e) => { stationen[2].kam = { z: new T.Vector3(x, 0.5, z), d, a, e }; window.__chronik.setze(2); },
  tempo: x => { jetzt(); tempo = x; }, scroll: d => schieben(d), zustand: () => ({ modus, p: +p.toFixed(3), ziel: +ziel.toFixed(3), szeneIdx }),
};
