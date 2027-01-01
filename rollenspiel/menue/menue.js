// Ashveil-Hauptmenü (three.js WebGL, eigene Shader). Hintergrund „Der Schlund“ (Blender-Endbild + Tiefen-Pass),
// darüber das Ashveil-Zeichen als lebende Schleife aus Blender, gezeichnete Effekte im Stil A9.
// Läuft vor dem Spiel auf eigener Leinwand; „Feldzug beginnen“ spielt den Aufbruch bis Schwarz, dann übernimmt das Spiel.
// Ganz stumm: keine Klick-, Hover- oder Flammen-Töne.
import * as THREE from '../../vendor/drei.js?v=2.13.1';
import { entpacken } from '../js/entpacken.js?v=n0.136';
import * as G from './glsl.js?v=n0.136';
import * as D from './daten.js?v=n0.136';

THREE.ColorManagement.enabled = false;

const T = 8;          // Schleife (s)
const INTRO = 3.4;    // Intro-Länge (s)
const P = new URLSearchParams(location.search);
const AUFNAHME = P.has('aufnahme');
const ruhigSystem = matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const S = {
  introStart: P.has('ohneintro') ? -INTRO - 0.01 : 0,
  klick: null,
  maus: null,
  hover: 0, hoverZiel: 0,       // irgendein Menüpunkt
  spiel: 0, spielZiel: 0,       // „Feldzug beginnen“
  ruhig: P.has('ruhig') || ruhigSystem,
  neigung: new THREE.Vector2(), neigungLangsam: new THREE.Vector2(),
  parallax: new THREE.Vector2(),
  menueDa: false,
};
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const k01 = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
const easeOut = x => 1 - Math.pow(1 - x, 3);
const easeIn = x => x * x * x;
const easeInOut = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const TAU = Math.PI * 2;

// ---------- Grundgerüst ----------
const leinwand = document.getElementById('buehne');
const renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: AUFNAHME });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x000000, 1);
renderer.autoClear = false;

const kamera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 100);
kamera.position.set(0, 0, 10);
const logoSzene = new THREE.Scene();
const logo = new THREE.Group();
logoSzene.add(logo);

const fs = s => G.KOPF + s;
const vollGeo = new THREE.BufferGeometry();
vollGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const orthoKam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function vollbild(frag, uniforms, opt = {}) {
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: G.VOLL_VS, fragmentShader: fs(frag), depthTest: false, depthWrite: false, ...opt });
  const sz = new THREE.Scene();
  const m = new THREE.Mesh(vollGeo, mat); m.frustumCulled = false; sz.add(m);
  return { mat, sz, U: uniforms };
}

// ---------- Texturen ----------
// Bilder laden; bricht das erste Laden ab (kam auf dem iPhone vor), die Datei noch einmal holen und als data:-Bild öffnen.
// Fehler tragen den Dateinamen, damit der Grund unten im Menü lesbar ist.
const datei = src => src.startsWith('data:') ? 'Bild im Zeichen' : decodeURIComponent(src.split('?')[0].split('/').pop());
function bildEinmal(src) {
  return new Promise((ok, fehl) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fehl(new Error(datei(src) + ' lädt nicht')); i.src = src; });
}
async function bildLaden(src) {
  try { return await bildEinmal(src); }
  catch (e1) {
    let r;
    try { r = await fetch(src, { cache: 'reload' }); } catch (e) { throw new Error(datei(src) + ' nicht erreichbar'); }
    if (!r.ok) throw new Error(datei(src) + ': HTTP ' + r.status);
    const blob = await r.blob();
    const url = await new Promise((ok, fehl) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => fehl(new Error(datei(src) + ' nicht lesbar')); f.readAsDataURL(blob); });
    try { return await bildEinmal(url); }
    catch (e2) { throw new Error(datei(src) + ' lässt sich nicht öffnen (' + (blob.type || '?') + ', ' + Math.round(blob.size / 1024) + ' KB)'); }
  }
}
function textur(img, mip = true) {
  const t = new THREE.Texture(img);
  t.colorSpace = THREE.NoColorSpace;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = mip;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// ---------- Schichten ----------
const KERZEN = D.KERZEN.slice(0, 20);
while (KERZEN.length < 20) KERZEN.push([0, 0, 0]);
const hg = vollbild(G.HG_FS, {
  tHG: { value: null }, tTiefe: { value: null },
  uRes: { value: new THREE.Vector2(1, 1) }, uK: { value: new THREE.Vector2(1, 1) }, uMitte: { value: new THREE.Vector2(0.5, 0.5) },
  uPar: { value: new THREE.Vector2() }, uZoom: { value: 1 }, uZoomZiel: { value: new THREE.Vector2(0.64, 0.42) },
  uT: { value: 0 }, uT12: { value: 0 }, uPuls: { value: 0 }, uGlut: { value: 0.3 }, uHell: { value: 1 }, uRuhig: { value: 0 }, uNebel: { value: 1 }, uSturz: { value: 0 },
  uKerzen: { value: KERZEN.map(k => new THREE.Vector3(k[0], 1 - k[1], k[2])) },
  uKerzenBox: { value: new THREE.Vector4(Math.min(...KERZEN.map(k => k[0])) - 0.075, Math.min(...KERZEN.map(k => 1 - k[1])) - 0.12, Math.max(...KERZEN.map(k => k[0])) + 0.075, Math.max(...KERZEN.map(k => 1 - k[1])) + 0.12) },
  uKerzenFl: { value: new Array(20).fill(0) },
  uWisp: { value: D.WISPS.map(w => new THREE.Vector2(w[0], w[1])) },
  uWispZ: { value: [0.0, 0.0] },
  uMaus: { value: new THREE.Vector2() },
  uSchatten: { value: new THREE.Vector4(0.2, 0.5, 0.3, 0.45) },
  uDbg: { value: +(P.get('hgdbg') || 0) },
});
const nebel = vollbild(G.NEBEL_FS, { uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uHell: { value: 1 }, uY: { value: 0.4 }, uStaerke: { value: 1 } }, { transparent: true });

// Gemeinsame Uniforms für das Zeichen (3D-Logo aus Blender: ashveil_logo.glb)
const LU = {
  uGlimm: { value: 0.6 }, uGlut: { value: 0.6 }, uT12: { value: 0 }, uHell: { value: 1 },
  uAufbauK: { value: 1 }, uAufbauF: { value: 1 }, uAufbauS: { value: 1 }, uOffen: { value: 0 }, uRuhig: { value: 0 },
};
const NOISE_KURZ = /* glsl */`
float ah(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ah(i), ah(i + vec3(1, 0, 0)), f.x), mix(ah(i + vec3(0, 1, 0)), ah(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(ah(i + vec3(0, 0, 1)), ah(i + vec3(1, 0, 1)), f.x), mix(ah(i + vec3(0, 1, 1)), ah(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;
// Material aus dem GLB behalten, Glimmen (COLOR_0), Aufbau mit Glutsaum und Ausgabe in sRGB ergänzen
function logoMaterial(mat, art) {
  mat.vertexColors = false;
  mat.envMapIntensity = art === 'eisen' ? 1.0 : art === 'bein' ? 0.35 : art === 'spalt' ? 0.08 : 0.3;
  const auf = art === 'stoff' ? LU.uAufbauF : art === 'bein' ? LU.uAufbauS : LU.uAufbauK;
  const nr = { eisen: 0, stoff: 1, bein: 2, spalt: 3 }[art];
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uGlimm: LU.uGlimm, uGlut: LU.uGlut, uHell: LU.uHell, uT12: LU.uT12, uAufbau: auf, uArtNr: { value: nr } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 glimmFarbe;\nvarying float vGlimm;\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlimm = glimmFarbe.r;\nvObj = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + NOISE_KURZ + '\nuniform float uGlimm, uGlut, uHell, uT12, uAufbau, uArtNr;\nvarying float vGlimm;\nvarying vec3 vObj;\nfloat aSaum = 0.0;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        {
          float feld;
          if (uArtNr < 0.5) feld = (1.0 - clamp(vObj.y, 0.0, 1.0)) * 0.25 + vn(vObj * 9.0) * 0.75;
          else if (uArtNr < 1.5) feld = clamp(abs(vObj.x) / 0.95, 0.0, 1.0) * 0.72 + vn(vObj * 16.0) * 0.28;
          else feld = clamp(abs(vObj.x) / 0.9, 0.0, 1.0) * 0.5 + vn(vObj * 26.0) * 0.5;
          float grenze = uAufbau * 1.2 - 0.1;
          if (uArtNr < 2.5 && feld > grenze) discard;
          aSaum = smoothstep(0.06, 0.0, grenze - feld) * step(uAufbau, 0.999) * step(uArtNr, 2.5);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float fk = vn(vec3(vObj.xy * 22.0, uT12 * 2.0));
          float g = pow(vGlimm, 3.0) * uGlimm * 0.30;
          if (uArtNr > 0.5 && uArtNr < 1.5) g = vGlimm * uGlut * (0.15 + 0.9 * step(0.55, fk)) * 0.45;
          if (uArtNr > 2.5) g = pow(vGlimm, 3.0) * uGlimm * 0.05;
          totalEmissiveRadiance += vec3(0.341, 0.012, 0.019) * g * 2.2;
          totalEmissiveRadiance += mix(vec3(0.341, 0.012, 0.019) * 3.0, vec3(1.6, 0.45, 0.08), step(0.6, aSaum)) * aSaum * step(0.2, aSaum);
        }`)
      .replace('#include <opaque_fragment>', 'if (uArtNr > 2.5) outgoingLight = totalEmissiveRadiance + vec3(0.0035, 0.0012, 0.0012);\n#include <opaque_fragment>')
      .replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = pow(max(gl_FragColor.rgb, 0.0), vec3(1.0 / 2.2)) * uHell;');
  };
  mat.customProgramCacheKey = () => 'ashveil-' + art;
  if (art === 'bein') { mat.transparent = false; }
  if (art === 'stoff') mat.color.multiplyScalar(0.72);
}
const logoTeile = { knochen: {}, asche: [], mixer: null, aktion: null, box: null };
async function logoLaden() {
  const { GLTFLoader } = THREE;
  const bin = await entpacken(await (await fetch(D.LOGO)).arrayBuffer());
  // Texturen ohne blob:-Adressen laden (manche Vorschau-Viewer sperren blob:), über data:-Bilder wie beim Hintergrund
  const lader = new GLTFLoader();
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
  const gltf = await new Promise((ok, fehl) => lader.parse(bin, '', ok, fehl));
  const root = gltf.scene;
  root.traverse(o => {
    if (o.isBone) { logoTeile.knochen[o.name] = o; o.userData.ruhe = o.quaternion.clone(); }
    if (/^Asche_/.test(o.name)) logoTeile.asche.push(o);
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const g = o.geometry;
    if (g.getAttribute('color')) { g.setAttribute('glimmFarbe', g.getAttribute('color')); g.deleteAttribute('color'); }
    if (o.name === 'Flamme_Ebene') { flU.tAtlas.value = o.material.emissiveMap || o.material.map; o.material = flammeMat; o.renderOrder = 200; logoTeile.flamme = o; return; }
    const n = o.material.name;
    logoMaterial(o.material, n === 'Eisen' ? 'eisen' : n === 'Stoff' ? 'stoff' : n === 'Bein' ? 'bein' : 'spalt');
  });
  logoTeile.asche.sort((a, b) => a.name.localeCompare(b.name));
  logo.add(root);
  logoTeile.mixer = new THREE.AnimationMixer(root);
  logoTeile.aktion = logoTeile.mixer.clipAction(gltf.animations[0]);
  logoTeile.aktion.play();
  logoTeile.root = root;
}
const qTmp = new THREE.Quaternion(), zAchse = new THREE.Vector3(0, 0, 1);
function knochenDrehen(name, winkel) {
  const k = logoTeile.knochen[name]; if (!k || !winkel) return;
  qTmp.setFromAxisAngle(zAchse, winkel); k.quaternion.premultiply(qTmp);
}
// Glimmen hinter dem Spalt und die gezeichnete Flamme (auf der Flamme_Ebene des GLB)
const glimmGeo = new THREE.PlaneGeometry(1.4, 3.0); glimmGeo.translate(0, 1.2, 0.02);
const glimmU = { uGlimm: LU.uGlimm, uHell: LU.uHell, uSaeule: { value: 0 } };
const glimm = new THREE.Mesh(glimmGeo, new THREE.ShaderMaterial({ uniforms: glimmU, vertexShader: G.FLAMME_VS, fragmentShader: fs(G.GLIMM_FS), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
glimm.renderOrder = 500; glimm.frustumCulled = false; logo.add(glimm);
// Flamme: Daumenkino aus Blender (Atlas 8 × 4 auf der Flamme_Ebene, 32 Bilder, 16 B/s, nahtlos in 2 s), additiv
const FLAMME_ATLAS = { bilder: 32, fps: 16 };
const flU = { tAtlas: { value: null }, uBildA: { value: 0 }, uBildB: { value: 1 }, uMisch: { value: 0 }, uKraft: { value: 1.25 }, uHoehe: { value: 1 },
  uDuck: { value: 0 }, uSaeule: glimmU.uSaeule, uNeige: { value: 0 }, uZuend: { value: 1 }, uHell: LU.uHell };
const flammeMat = new THREE.ShaderMaterial({ uniforms: flU, vertexShader: G.FLAMME_VS, fragmentShader: fs(G.FLAMME_FS), transparent: true, blending: THREE.AdditiveBlending, depthTest: true, depthWrite: false, side: THREE.DoubleSide });

// Licht für das Zeichen (bleibt stehen, wenn sich das Zeichen neigt)
const mond = new THREE.DirectionalLight(new THREE.Color(0.61, 0.79, 1.0), 1.35);
const fuell = new THREE.DirectionalLight(new THREE.Color(1.0, 0.32, 0.095), 0.4);
const glimmLicht = new THREE.PointLight(new THREE.Color(0.341, 0.012, 0.019), 0, 0, 2);
const halb = new THREE.HemisphereLight(new THREE.Color(0.02, 0.05, 0.05), new THREE.Color(0.002, 0.002, 0.002), 1.2);
logoSzene.add(mond, mond.target, fuell, fuell.target, glimmLicht, halb);
function umgebungBauen() {
  const sz = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; void main(){
      float y = vD.y;
      vec3 c = mix(vec3(0.004, 0.006, 0.006), vec3(0.05, 0.08, 0.085), smoothstep(-0.2, 0.9, y));
      c += vec3(1.6, 1.75, 1.9) * pow(max(dot(vD, normalize(vec3(0.55, 0.65, 0.5))), 0.0), 60.0) * 3.0;
      c += vec3(0.9, 0.95, 1.0) * pow(max(dot(vD, normalize(vec3(0.55, 0.65, 0.5))), 0.0), 6.0) * 0.25;
      c += vec3(0.341, 0.012, 0.019) * pow(max(dot(vD, normalize(vec3(0.0, -0.3, 1.0))), 0.0), 8.0) * 0.3;
      c += vec3(0.8, 0.22, 0.05) * pow(max(dot(vD, normalize(vec3(1.0, -0.1, 0.3))), 0.0), 10.0) * 0.4;
      gl_FragColor = vec4(c, 1.0); }`,
  });
  sz.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  logoSzene.environment = pm.fromScene(sz, 0.02).texture;
  pm.dispose();
}

// Asche-Flocken
const N_ASCHE = 30, N_HOVER = 18, N_INTRO = 46;
const N_ALLE = N_ASCHE + N_HOVER + N_INTRO;
const ascheGeo = new THREE.InstancedBufferGeometry();
const qg = new THREE.PlaneGeometry(1, 1);
ascheGeo.index = qg.index; ascheGeo.setAttribute('position', qg.getAttribute('position'));
const aPos = new THREE.InstancedBufferAttribute(new Float32Array(N_ALLE * 4), 4);
const aWerte = new THREE.InstancedBufferAttribute(new Float32Array(N_ALLE * 4), 4);
aPos.setUsage(THREE.DynamicDrawUsage); aWerte.setUsage(THREE.DynamicDrawUsage);
ascheGeo.setAttribute('aPos', aPos); ascheGeo.setAttribute('aWerte', aWerte);
ascheGeo.instanceCount = N_ALLE;
const asche = new THREE.Mesh(ascheGeo, new THREE.ShaderMaterial({ uniforms: { uHell: LU.uHell }, vertexShader: G.ASCHE_VS, fragmentShader: fs(G.ASCHE_FS), transparent: true, depthTest: true, depthWrite: false }));
asche.renderOrder = 400; asche.frustumCulled = false; logo.add(asche);

// ---------- Nachbearbeitung ----------
const post = {};
const pm = (frag, uni) => { const v = vollbild(frag, uni); return v; };
post.hell = pm(G.HELL_FS, { tBild: { value: null }, uSchwelle: { value: 1.0 } });
post.runter = pm(G.RUNTER_FS, { tBild: { value: null }, uTexel: { value: new THREE.Vector2() } });
post.hoch = pm(G.HOCH_FS, { tKlein: { value: null }, tGross: { value: null }, uTexel: { value: new THREE.Vector2() } });
post.ende = pm(G.ENDE_FS, { tBild: { value: null }, tSchein: { value: null }, uSchein: { value: 0.6 }, uImpact: { value: 0 }, uSchwarz: { value: 0 }, uKorn: { value: 0.028 }, uZeit12: { value: 0 }, uFlash: { value: 0 }, uRes: { value: new THREE.Vector2() }, uLogo: { value: new THREE.Vector2(0.2, 0.7) } });
const rtOpt = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
let RT = null;
function zieleBauen(w, h) {
  if (RT) { RT.szene.dispose(); RT.r.forEach(t => t.dispose()); RT.h.forEach(t => t.dispose()); }
  const szene = new THREE.WebGLRenderTarget(w, h, { ...rtOpt, depthBuffer: true, samples: 2 });
  const r = [], hh = [];
  let sw = Math.max(1, w >> 1), sh = Math.max(1, h >> 1);
  for (let i = 0; i < 6; i++) {
    r.push(new THREE.WebGLRenderTarget(sw, sh, rtOpt)); hh.push(new THREE.WebGLRenderTarget(sw, sh, rtOpt));
    sw = Math.max(1, sw >> 1); sh = Math.max(1, sh >> 1);
  }
  RT = { szene, r, h: hh };
}
function pass(v, ziel) { renderer.setRenderTarget(ziel); renderer.render(v.sz, orthoKam); }

// ---------- Größe und Lage ----------
let breite = 0, hoehe = 0, pr = 1;
let aufloesung = 1;   // sinkt von selbst, wenn der Rechner nicht hinterherkommt
const L = { skala: 1, fx: 0.215, fy: 0.865, halbH: 1, halbW: 1, modus: 'breit' };
function groesse() {
  const w = AUFNAHME ? +(P.get('w') || 1280) : innerWidth;
  const h = AUFNAHME ? +(P.get('h') || 720) : innerHeight;
  pr = AUFNAHME ? 1 : Math.min(devicePixelRatio || 1, +(P.get('pr') || 1.25)) * aufloesung;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, !AUFNAHME);
  if (AUFNAHME) { leinwand.style.width = w + 'px'; leinwand.style.height = h + 'px'; }
  breite = Math.round(w * pr); hoehe = Math.round(h * pr);
  kamera.aspect = w / h; kamera.updateProjectionMatrix();
  zieleBauen(breite, hoehe);
  const asp = w / h, ai = D.HG_GROESSE[0] / D.HG_GROESSE[1];
  // Lage: breit (Rechner), hoch (Handy hochkant: Zeichen mittig oben, Menü darunter), flach (Handy quer: wenig Höhe)
  L.modus = asp < 0.85 ? 'hoch' : h < 560 ? 'flach' : 'breit';
  document.body.dataset.menueLage = L.modus;
  const ueber = 0.955; // etwas Rand für die Parallaxe
  const kx = asp > ai ? ueber : ueber * asp / ai, ky = asp > ai ? ueber * ai / asp : ueber;
  hg.U.uK.value.set(kx, ky);
  // Hochkant: Ausschnitt nach links zu den Irrlichtern, damit Altar und Kerzen nicht unter dem Menü liegen
  const mx0 = L.modus === 'hoch' ? 0.40 : 0.5;
  hg.U.uMitte.value.set(clamp(mx0, kx / 2, 1 - kx / 2), 0.5);
  hg.U.uZoomZiel.value.set(L.modus === 'hoch' ? hg.U.uMitte.value.x : 0.64, 0.42);
  hg.U.uRes.value.set(breite, hoehe);
  nebel.U.uRes.value.set(breite, hoehe);
  post.ende.U.uRes.value.set(breite, hoehe);
  // Zeichen links oben (hochkant mittig oben), Menü darunter. Das Zeichen ist 2,1 Einheiten breit und 1,47 hoch.
  L.halbH = 10 * Math.tan(THREE.MathUtils.degToRad(15));
  L.halbW = L.halbH * asp;
  let sk;
  if (L.modus === 'hoch') {
    sk = Math.min(0.80 * 2 * L.halbW / 2.1, 0.27 * 2 * L.halbH / 1.47);
    L.fx = 0.5; L.fy = 0.94;
  } else if (L.modus === 'flach') {
    sk = Math.min(0.20 * 2 * L.halbH, 0.36 * 2 * L.halbW / 2.1);
    L.fx = Math.max(0.2, (2.1 * sk / 2) / (2 * L.halbW) + 0.05, 155 / w); L.fy = 0.93;   // 155 px: halbe Breite des Menüs, auf kleinen Handys ragte es links hinaus
  } else {
    sk = Math.min(0.27 * 2 * L.halbH, 0.40 * 2 * L.halbW / 2.1);
    L.fx = Math.max(0.215, (2.1 * sk / 2) / (2 * L.halbW) + 0.04); L.fy = 0.865;
  }
  L.skala = sk;
  logo.scale.setScalar(sk);
  logo.position.set((L.fx - 0.5) * 2 * L.halbW, (L.fy - 0.5) * 2 * L.halbH - sk, 0);
  menueLage(w, h);
}
const tmp = new THREE.Vector3();
function bildschirm(x, y) { // Logo-Einheiten → Pixel (CSS)
  tmp.set(x, y, 0).applyMatrix4(logo.matrixWorld).project(kamera);
  return [(tmp.x * 0.5 + 0.5) * (breite / pr), (0.5 - tmp.y * 0.5) * (hoehe / pr)];
}
function menueLage(w, h) {
  kamera.updateMatrixWorld(true);
  logo.updateMatrixWorld(true);
  const [mx] = bildschirm(0, 0);
  const [, unten] = bildschirm(0, -0.47);
  const nav = document.querySelector('.menue');
  const abstand = L.modus === 'breit' ? h * 0.055 : h * 0.035;
  nav.style.left = mx + 'px';
  nav.style.top = (unten + abstand) + 'px';
  // Einstellungen und Hinweis stehen an derselben Stelle wie das Menü
  // Die Tafel ist breiter als das Menü: nie über den linken Rand hinaus
  for (const el of document.querySelectorAll('#hauptmenue .einstellungen, #hauptmenue .bald')) { el.style.left = 'max(' + mx + 'px, 10.5rem)'; el.style.top = (unten + abstand) + 'px'; }
  const bald = document.querySelector('#hauptmenue .bald');
  if (bald) bald.style.top = (unten + abstand + nav.offsetHeight + 10) + 'px';
  // Zeichen als Bild (Ersatz): gleiche Lage und Größe wie das 3D-Zeichen
  const bildLogo = document.querySelector('#hauptmenue .logo-bild');
  if (bildLogo && document.body.classList.contains('logo-als-bild')) {
    const [lx0] = bildschirm(-1.05, 0), [lx1] = bildschirm(1.05, 0), [, oben] = bildschirm(0, 1.0);
    const bw = lx1 - lx0;
    Object.assign(bildLogo.style, { left: mx + 'px', top: (oben - bw * 0.06) + 'px', width: bw * 1.08 + 'px' });
  }
  const [, schY] = bildschirm(0, -0.26);
  nebel.U.uY.value = 1 - schY / h;
  const [lx, ly] = bildschirm(0, 0.5);
  post.ende.U.uLogo.value.set(lx / w, 1 - ly / h);
  const [, my] = bildschirm(0, -0.9);
  hg.U.uSchatten.value.set(mx / w, 1 - (ly * 0.5 + my * 0.5) / h, 0.30, 0.52);
}

// ---------- Zeitlauf ----------
function schlag(x, c, a, b) { const d = x - c; return d < 0 ? Math.exp(-(d / a) * (d / a)) : Math.exp(-d / b); }
function huelle(t) {
  const h = {};
  const t12 = Math.floor(t * 12 + 1e-6) / 12;
  h.ti = t - S.introStart;
  h.tl = t - (S.introStart + INTRO);
  h.tl12 = Math.floor(h.tl * 12 + 1e-6) / 12;
  h.t12 = t12;
  const ph = ((h.tl % T) + T) % T;
  h.ph = ph;
  // Intro
  const ti = S.ruhig ? Math.max(h.ti * 3, 0) : h.ti;
  h.hgHell = easeInOut(k01(ti, 0.45, 2.4));
  h.logoHell = easeOut(k01(ti, 0.15, 1.1));
  h.klingeAuf = k01(ti, 0.2, 1.15);
  h.fransenAuf = easeOut(k01(ti, 0.65, 2.05));
  h.zuend = easeOut(k01(ti, 1.85, 2.3));
  h.schrift = easeInOut(k01(ti, 2.15, 3.0));
  h.nebel = easeOut(k01(ti, 0.8, 2.8));
  h.menue = ti >= 2.75;
  h.introAsche = ti >= 0 && ti < 2.3 ? ti : -1;
  // Atmen, Herzschlag, Aufzüngeln
  h.atmen = 0.5 + 0.5 * Math.sin(TAU * ph / 4 - 1.2);
  h.puls = schlag(ph, 2.0, 0.05, 0.16) + 0.75 * schlag(ph, 2.32, 0.05, 0.25) + 0.6 * schlag(ph, 6.0, 0.05, 0.16) + 0.45 * schlag(ph, 6.32, 0.05, 0.25);
  const ph2 = ph % 2, nr = Math.floor(ph / 2);
  const zuengel = (0.55 + 0.45 * hash(nr * 3.3 + 1)) * (ph2 < 0.12 ? ph2 / 0.12 : Math.exp(-(ph2 - 0.12) / 0.32));
  h.zuengel = zuengel;
  // Klick auf „Feldzug beginnen“
  h.duck = 0; h.offen = 0; h.saeule = 0; h.impact = 0; h.flash = 0; h.shake = 0; h.zoom = 1; h.schwarz = 0; h.spreizKlick = 0;
  if (S.klick !== null) {
    const d = t - S.klick, R = 0.34;
    h.duck = d < R ? easeIn(d / R) : 0;
    if (d >= R) {
      const e = d - R;
      h.offen = 0.13 * easeOut(k01(e, 0, 0.16)) + 0.02 * Math.exp(-e * 6) * Math.sin(e * 30);
      h.saeule = easeOut(k01(e, 0, 0.22)) * (1 - k01(e, 1.3, 1.8));
      const b = Math.floor(e * 12 + 1e-4);
      h.impact = b === 0 ? 1 : b === 1 ? 2 : 0;
      h.flash = Math.exp(-e * 6);
      h.shake = e < 0.5 ? 0.06 * Math.pow(1 - e / 0.5, 2) : 0;
      h.spreizKlick = 1.6 * easeOut(k01(e, 0, 0.2)) - 0.4 * k01(e, 0.2, 0.8);
      h.zoom = 1 + 0.45 * easeIn(k01(e, 0.15, 1.8));
      h.schwarz = easeIn(k01(e, 1.15, 1.75));
    }
    h.klickD = d;
  }
  return h;
}

// Asche: Startpunkte sind die leeren Objekte Asche_1…6 an den Fransen-Spitzen (wehen mit dem Clip)
const vTmp = new THREE.Vector3();
let aschePunkte = [];   // Logo-lokale Lage der Spitzen in diesem Bild
let fransenPunkte = []; // Knochen der Fransen (für den Aufbau im Intro)
function punkteLesen() {
  logo.updateMatrixWorld(true);
  aschePunkte = logoTeile.asche.map(o => logo.worldToLocal(o.getWorldPosition(vTmp.set(0, 0, 0)).clone()));
  fransenPunkte = Object.entries(logoTeile.knochen).filter(([n]) => /^Franse_/.test(n)).map(([, o]) => logo.worldToLocal(o.getWorldPosition(vTmp.set(0, 0, 0)).clone()));
}
function ascheSetzen(h, zeit) {
  const P4 = aPos.array, W4 = aWerte.array;
  const ruhig = S.ruhig;
  const tz = S.ruhig ? 0 : Math.floor(zeit * 12 + 1e-6) / 12; // gezeichnet: 12 B/s
  let k = 0;
  const setz = (x, y, z, rot, gr, leben, saat, glut) => {
    P4[k * 4] = x; P4[k * 4 + 1] = y; P4[k * 4 + 2] = z; P4[k * 4 + 3] = rot;
    W4[k * 4] = gr; W4[k * 4 + 1] = leben; W4[k * 4 + 2] = saat; W4[k * 4 + 3] = glut; k++;
  };
  const leer = () => setz(0, 0, 0, 0, 0, -1, 0, 0);
  const n = aschePunkte.length;
  const flocke = (i, alter, dauer, staerke) => {
    const q = aschePunkte[Math.floor(hash(i * 7.31) * n)];
    const seite = Math.sign(q.x) || 1;
    const a = alter;
    const x = q.x + (hash(i * 5.1) - 0.5) * 0.06 + seite * (0.025 + 0.03 * hash(i * 2.2)) * a + 0.022 * Math.sin(a * 2.3 + i) * a;
    const y = q.y + (hash(i * 4.7) - 0.5) * 0.04 + (0.06 + 0.06 * hash(i * 9.9)) * a + 0.012 * a * a;
    const z = q.z + 0.02 + 0.02 * a;
    const rot = hash(i * 4.4) * TAU + a * (1.5 + 2 * hash(i));
    const gr = (0.010 + 0.013 * hash(i * 6.6)) * (1 - 0.35 * a / dauer);
    setz(x, y, z, rot, gr, a / dauer, hash(i * 8.8), staerke * (0.55 + 0.45 * hash(i * 1.9)));
  };
  // Grundschleife: N_ASCHE Flocken je 8 s (nahtlos)
  for (let i = 0; i < N_ASCHE; i++) {
    const t0 = (i + 0.7 * hash(i * 1.3)) * T / N_ASCHE;
    const dauer = 2.6 + 1.4 * hash(i * 2.9);
    const alter = (((tz - t0) % T) + T) % T;
    if (!n || ruhig || alter > dauer || h.fransenAuf < 1 || zeit < 0) { leer(); continue; }
    flocke(i, alter, dauer, 1.0);
  }
  // mehr Asche beim Hover über „Feldzug beginnen“
  for (let j = 0; j < N_HOVER; j++) {
    const i = 100 + j;
    const t0 = (j + 0.5 * hash(i)) * 4 / N_HOVER;
    const dauer = 2.0 + 1.0 * hash(i * 2.9);
    const alter = (((tz - t0) % 4) + 4) % 4;
    if (!n || ruhig || alter > dauer || S.spiel < 0.2 || zeit < 0) { leer(); continue; }
    flocke(i, alter, dauer, 1.2);
  }
  // Intro: Asche fliegt rückwärts zusammen und bildet die Schwingen
  const ti = h.introAsche;
  for (let j = 0; j < N_INTRO; j++) {
    const i = 300 + j;
    if (ti < 0 || ruhig || !fransenPunkte.length) { leer(); continue; }
    const ziel = fransenPunkte[j % fransenPunkte.length];
    const weit = Math.min(1, Math.abs(ziel.x) / 0.95);
    const ank = 0.85 + 1.1 * (weit * 0.75 + 0.25 * hash(i * 5.5));   // passend zum Aufbau von innen nach außen
    const los = ank - 0.75 - 0.3 * hash(i * 6.1);
    const p = k01(Math.floor(ti * 12) / 12, los, ank);
    if (p <= 0 || p >= 1) { leer(); continue; }
    const e = easeIn(p);
    const seite = Math.sign(ziel.x) || 1;
    const zx = ziel.x + (hash(i * 2.3) - 0.5) * 0.08, zy = ziel.y + (hash(i * 3.3) - 0.5) * 0.06;
    const sx = zx + seite * (0.25 + 0.5 * hash(i * 3.1)), sy = zy + 0.2 + 0.4 * hash(i * 4.2);
    const x = sx + (zx - sx) * e + 0.04 * Math.sin(p * 6 + i) * (1 - p);
    const y = sy + (zy - sy) * e;
    setz(x, y, ziel.z + 0.05 * (1 - e), hash(i) * TAU + p * 4, 0.011 + 0.01 * hash(i * 7), 0.15 + 0.7 * p, hash(i * 8.8), 1.2);
  }
  aPos.needsUpdate = true; aWerte.needsUpdate = true;
}

// ---------- Maus und Menü ----------
addEventListener('pointermove', e => { S.maus = { x: e.clientX, y: e.clientY }; });
document.documentElement.addEventListener('pointerleave', () => { S.maus = null; });

let uhr0 = performance.now() / 1000;
let jetztT = 0;
const aktionen = {
  intro() { S.introStart = jetztT; S.klick = null; S.menueDa = false; menueZeigen(false); },
  feldzug() {
    if (S.klick !== null) return;
    if (jetztT - S.introStart < INTRO) { S.introStart = jetztT - INTRO; }
    S.klick = jetztT;   // bewusst ohne Ton (Wunsch: beim Anklicken gar nichts)
    document.body.classList.add('aufbruch');
  },
  ruhig() { S.ruhig = !S.ruhig; },
};
window.ASHVEIL = aktionen;
function menueZeigen(an) { document.body.classList.toggle('menue-da', an); }

// ---------- Ein Bild ----------
let letzteZeit = 0;
const kerzenSaat = KERZEN.map((_, i) => [hash(i * 1.1) * TAU, hash(i * 2.3) * TAU, 7 + Math.floor(hash(i * 3.7) * 6), 11 + Math.floor(hash(i * 4.1) * 7)]);
function bild(t, dtEcht) {
  jetztT = t;
  const h = huelle(t);
  const zeit = h.tl;               // Schleifenzeit (Perioden teilen 8 s)
  const z12 = h.tl12;
  const ruhig = S.ruhig ? 1 : 0;
  // Klick-Ablauf: sobald das Bild schwarz ist, übernimmt das Spiel
  if (S.klick !== null && t - S.klick > 2.15 && S.los) { const los = S.los; S.los = null; los(); }
  if (h.menue && !S.menueDa && S.klick === null) { S.menueDa = true; menueZeigen(true); }

  // Maus: Neigung, Parallaxe
  const glatt = 1 - Math.exp(-dtEcht * 4);
  let mx = 0, my = 0;
  if (S.maus && !S.ruhig) {
    const [lx, ly] = bildschirm(0, 0.45);
    mx = clamp((S.maus.x - lx) / (breite / pr * 0.5), -1, 1);
    my = clamp(-(S.maus.y - ly) / (hoehe / pr * 0.5), -1, 1);
  }
  S.neigung.lerp(new THREE.Vector2(mx, my), glatt);
  S.neigungLangsam.lerp(S.neigung, 1 - Math.exp(-dtEcht * 1.6));
  let px = 0, py = 0;
  // Hintergrund folgt der Maus nicht mehr (Rückmeldung 07.12.), nur ein langsames Atmen bleibt
  const atmenP = S.ruhig ? [0, 0] : [0.15 * Math.sin(TAU * zeit / 8), 0.10 * Math.cos(TAU * zeit / 8)];
  S.parallax.lerp(new THREE.Vector2(px + atmenP[0], py + atmenP[1]), 1 - Math.exp(-dtEcht * 2.5));
  S.hover += (S.hoverZiel - S.hover) * (1 - Math.exp(-dtEcht * 7));
  S.spiel += (S.spielZiel - S.spiel) * (1 - Math.exp(-dtEcht * 5));

  // Zeichen: Neigung zur Maus (2–3°), Beben beim Aufreißen
  const bx = h.shake && !S.ruhig ? (hash(Math.floor(t * 12) * 1.7) - 0.5) * 2 * h.shake : 0;
  const by = h.shake && !S.ruhig ? (hash(Math.floor(t * 12) * 3.1 + 2) - 0.5) * 2 * h.shake : 0;
  logo.rotation.set(-S.neigung.y * 0.045, S.neigung.x * 0.05, 0);
  const basisX = (L.fx - 0.5) * 2 * L.halbW, basisY = (L.fy - 0.5) * 2 * L.halbH - L.skala;
  logo.position.set(basisX + bx * L.skala, basisY + by * L.skala, 0);
  logo.updateMatrixWorld(true);
  // Lichter zum Zeichen ausrichten (stehen fest, das Zeichen neigt sich darunter)
  const mitte = vTmp.set(0, 0.45, 0).applyMatrix4(logo.matrixWorld);
  mond.target.position.copy(mitte); mond.position.copy(mitte).add(new THREE.Vector3(3.5, 4.5, 6));
  fuell.target.position.copy(mitte); fuell.position.copy(mitte).add(new THREE.Vector3(8, -1.5, 3));

  // Zeichen-Uniforms
  const spiel = S.spiel;
  LU.uT12.value = z12;
  LU.uRuhig.value = ruhig;
  LU.uHell.value = h.logoHell * (1 - h.schwarz);
  LU.uOffen.value = h.offen;
  LU.uGlimm.value = (0.42 + 0.22 * h.atmen + 0.18 * h.zuengel) * (ruhig ? 0.9 : 1) * (1 + 0.45 * spiel + 0.1 * S.hover) * (1 - 0.6 * h.duck) * h.zuend + 2.5 * h.saeule;
  LU.uGlut.value = (0.55 + 0.35 * h.atmen) * (1 + 0.5 * spiel) * (ruhig ? 0.6 : 1) + 1.5 * h.saeule;
  LU.uAufbauK.value = h.klingeAuf; LU.uAufbauF.value = h.fransenAuf; LU.uAufbauS.value = h.schrift;
  glimmLicht.position.set(0, 0.30, 0.28).applyMatrix4(logo.matrixWorld);
  const flacker = ruhig ? 1 : 0.82 + 0.1 * Math.sin(zeit * 23.0) * Math.sin(zeit * 7.3) + 0.08 * Math.sin(zeit * 41.0 + 1.3);
  glimmLicht.intensity = LU.uGlimm.value * 1.4 * L.skala * L.skala * h.logoHell * flacker;
  // Wehen (Clip „wehen“, 8 s), darüber Spreizen und Aufreißen
  if (logoTeile.mixer) {
    for (const k of Object.values(logoTeile.knochen)) k.quaternion.copy(k.userData.ruhe);
    logoTeile.mixer.setTime(S.ruhig ? 0 : (((zeit % T) + T) % T));
    const spreiz = 0.07 * spiel + 0.30 * h.spreizKlick - 0.05 * h.duck;
    for (const name of Object.keys(logoTeile.knochen)) {
      const mm = /^Franse_([LR])(\d)_1$/.exec(name);
      if (mm) knochenDrehen(name, (mm[1] === 'L' ? -1 : 1) * spreiz * (0.8 + 0.15 * +mm[2]));
    }
    knochenDrehen('Klinge_L', h.offen);
    knochenDrehen('Klinge_R', -h.offen);
    punkteLesen();
  }
  // Daumenkino: Bild nach Schleifenzeit, kurzes Überblenden am Ende jedes Bildes; ruhig = stehendes Bild
  // Beim Aufbruch („Feldzug beginnen“) schießt die Flamme als Säule hoch und brennt schneller
  S.flammeBild = ((S.flammeBild ?? 0) + dtEcht * FLAMME_ATLAS.fps * (1 + 1.4 * h.saeule)) % FLAMME_ATLAS.bilder;
  const fb = ruhig ? 0 : S.flammeBild;
  if (logoTeile.flamme) logoTeile.flamme.scale.set(1 + 0.9 * h.saeule, 1 + 1.6 * h.saeule, 1);
  flU.uBildA.value = Math.floor(fb); flU.uBildB.value = (Math.floor(fb) + 1) % FLAMME_ATLAS.bilder;
  flU.uMisch.value = ruhig ? 0 : Math.min(1, Math.max(0, (fb % 1 - 0.45) / 0.55));
  flU.uHoehe.value = 1 + (ruhig ? 0 : 0.05 * h.zuengel) + 0.05 * spiel;
  flU.uKraft.value = 1.25 * (1 + 0.35 * spiel + 0.1 * S.hover);
  flU.uDuck.value = h.duck;
  glimmU.uSaeule.value = h.saeule;
  flU.uNeige.value = clamp((S.neigungLangsam.x - S.neigung.x) * 6, -1, 1);
  flU.uZuend.value = h.zuend;
  ascheSetzen(h, zeit);

  // Hintergrund
  const H = hg.U;
  H.uT.value = zeit; H.uT12.value = z12;
  H.uPar.value.copy(S.parallax).multiplyScalar(1 - 0.7 * k01(h.zoom, 1, 1.2));
  H.uPuls.value = ruhig ? 0.2 : h.puls;
  H.uGlut.value = 0.35 + 0.25 * h.atmen + 1.2 * h.saeule;
  H.uHell.value = h.hgHell * (1 - 0.35 * h.duck);
  H.uRuhig.value = ruhig;
  H.uNebel.value = h.nebel;
  H.uZoom.value = h.zoom;
  for (let i = 0; i < 20; i++) {
    const k = kerzenSaat[i];
    H.uKerzenFl.value[i] = ruhig ? 0 : 0.6 * Math.sin(TAU * z12 * k[2] / 8 + k[0]) + 0.4 * Math.sin(TAU * z12 * k[3] / 8 + k[1]);
  }
  // Irrlichter schweben und lehnen sich zur Maus
  const wl = H.uWisp.value;
  for (let i = 0; i < 2; i++) {
    const b = D.WISPS[i];
    const sw = ruhig ? 0 : 1;
    wl[i].set(b[0] + sw * (0.0035 * Math.sin(TAU * z12 / 4 + i * 2) + 0.004 * S.parallax.x * (i ? 0.5 : 1)),
              b[1] + sw * (0.006 * Math.sin(TAU * z12 / 8 + i * 1.3) + 0.002 * S.parallax.y));
  }
  nebel.U.uT.value = zeit; nebel.U.uHell.value = h.nebel * (1 - h.schwarz); nebel.U.uStaerke.value = 1;

  // Zeichnen: Hintergrund → Zeichen → Nebel vorn → Schein → Ende
  const DBG = P.get('dbg');
  if (DBG) {
    renderer.setRenderTarget(null); renderer.clear();
    if (DBG.includes('hg')) renderer.render(hg.sz, orthoKam);
    if (DBG.includes('logo')) renderer.render(logoSzene, kamera);
    if (DBG.includes('nebel')) renderer.render(nebel.sz, orthoKam);
    return h;
  }
  renderer.setRenderTarget(RT.szene); renderer.clear();
  renderer.render(hg.sz, orthoKam);
  renderer.clearDepth();
  renderer.render(logoSzene, kamera);
  if (!S.ruhig) renderer.render(nebel.sz, orthoKam);
  post.hell.U.tBild.value = RT.szene.texture; pass(post.hell, RT.r[0]);
  for (let i = 1; i < RT.r.length; i++) {
    const q = RT.r[i - 1];
    post.runter.U.tBild.value = q.texture; post.runter.U.uTexel.value.set(1 / q.width, 1 / q.height);
    pass(post.runter, RT.r[i]);
  }
  let klein = RT.r[RT.r.length - 1];
  for (let i = RT.r.length - 2; i >= 0; i--) {
    post.hoch.U.tKlein.value = klein.texture; post.hoch.U.tGross.value = RT.r[i].texture;
    post.hoch.U.uTexel.value.set(1 / klein.width, 1 / klein.height);
    pass(post.hoch, RT.h[i]); klein = RT.h[i];
  }
  const E = post.ende.U;
  E.tBild.value = RT.szene.texture; E.tSchein.value = RT.h[0].texture;
  E.uSchein.value = 0.55 + 0.6 * h.saeule + 0.1 * spiel;
  E.uImpact.value = S.ruhig ? 0 : h.impact; E.uFlash.value = S.ruhig ? 0 : h.flash;
  E.uSchwarz.value = Math.max(h.schwarz, 1 - Math.min(1, Math.max(h.hgHell, h.logoHell) * 1.5 + 0.0)) * (h.ti < 0 ? 1 : 1);
  E.uZeit12.value = Math.floor(t * 12);
  pass(post.ende, null);
  return h;
}

// ---------- Oberfläche ----------
function oberflaeche() {
  for (const p of document.querySelectorAll('.menue .punkt')) {
    p.addEventListener('pointerenter', () => { S.hoverZiel = 1; if (p.dataset.spiel !== undefined) S.spielZiel = 1; });
    p.addEventListener('pointerleave', () => { S.hoverZiel = 0; S.spielZiel = 0; });
    p.addEventListener('focus', () => { S.hoverZiel = 1; if (p.dataset.spiel !== undefined) S.spielZiel = 1; });
    p.addEventListener('blur', () => { S.hoverZiel = 0; S.spielZiel = 0; });
  }
  document.querySelector('.menue .punkt[data-spiel]').addEventListener('click', () => aktionen.feldzug());
  leinwand.addEventListener('click', () => { if (jetztT - S.introStart < INTRO) S.introStart = jetztT - INTRO; });
}

async function start() {
  if (P.has('standbild')) throw new Error('Test: Standbild');   // Prüfen der Ersatzlage
  // Ohne Tiefenbild läuft die Szene flach weiter (mittlere Tiefe), statt ganz aufs Standbild zu fallen
  const [hgImg, tfImg] = await Promise.all([bildLaden(D.HG), bildLaden(D.TIEFE).catch(e => { grundZeigen('Tiefe', e); return null; })]);
  hg.U.tHG.value = textur(hgImg, true);
  let tt;
  if (tfImg) tt = textur(tfImg, false);
  else { tt = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); tt.needsUpdate = true; }
  hg.U.tTiefe.value = tt;
  // Klappt das 3D-Zeichen nicht (z. B. auf manchen Handys), steht es als Bild an seinem Platz und die Szene läuft weiter
  try { if (P.has('ohnelogo')) throw new Error('Test: ohne 3D-Zeichen'); await logoLaden(); } catch (e) { grundZeigen('Zeichen', e); document.body.classList.add('logo-als-bild'); }
  umgebungBauen();
  groesse();
  addEventListener('resize', () => { if (!AUFNAHME && !S.aus) { groesse(); kanten.naechste = 0; } });
  oberflaeche();
  if (AUFNAHME) {
    window.__menue = {
      bild(t, maus) { S.maus = maus || null; const dt = Math.max(1 / 60, t - letzteZeit); letzteZeit = t; return bild(t, dt); },
      setze(o) { Object.assign(S, o); },
      klick(t) { jetztT = t; aktionen.feldzug(); },
      knopf(i) { const k = document.querySelectorAll('.menue .punkt')[i]; const r = k.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; },
      S, dbg: { logoTeile, LU, glimmLicht, mond, fuell, halb, glimm, logoSzene, THREE },
    };
    window.__bereit = true;
    return;
  }
  uhr0 = performance.now() / 1000;
  let alt = 0;
  const mess = { n: 0, summe: 0, ruhe: 2.0 };
  const schritt = () => {
    const t = performance.now() / 1000 - uhr0;
    const roh = t - alt;
    const dt = Math.min(0.1, Math.max(1 / 240, roh)); alt = t;
    if (S.aus) return;
    if (!document.hidden && !S.halt) {
      if (mess.kleiner) { mess.kleiner = false; groesse(); }   // vor dem Zeichnen: Danach geändert, wäre die Leinwand ein Bild lang leer und der einfarbige Menügrund blitzte auf
      bild(t, dt);   // Vorschau bewusst stumm (Rückmeldung 07.12.: beim Anklicken gar nichts)
      kantenLesen(t);
      // Dynamische Auflösung: unter ~42 B/s Auflösung schrittweise senken (bis 55 %)
      if (roh < 0.25) {
        if (mess.ruhe > 0) mess.ruhe -= roh;
        else {
          mess.summe += roh; mess.n++;
          if (mess.n >= 45) {
            const mittel = mess.summe / mess.n; mess.n = 0; mess.summe = 0;
            if (mittel > 1 / 42 && aufloesung > 0.56) { aufloesung = Math.max(0.55, aufloesung * 0.82); mess.kleiner = true; mess.ruhe = 1.0; }
          }
        }
      }
    }
    requestAnimationFrame(schritt);
  };
  requestAnimationFrame(schritt);
  window.__bereit = true;
}
// Randfarben: mittlere Farbe der obersten und untersten Bildzeile. Safari (iOS 26) füllt Statusleiste und den Bereich hinter
// der unteren Leiste mit der Farbe fester Elemente am Rand; die zwei Streifen und der Menügrund tragen darum diese Farben.
const kanten = { oben: document.querySelector('#hauptmenue .kante.oben'), unten: document.querySelector('#hauptmenue .kante.unten'), naechste: 1.2 };
const themaMeta = document.querySelector('meta[name="theme-color"]');
function mittelFarbe(px, n, von = 0) {
  let r = 0, g = 0, b = 0;
  for (let i = von; i < von + n; i++) { r += px[i * 4]; g += px[i * 4 + 1]; b += px[i * 4 + 2]; }
  return 'rgb(' + Math.round(r / n) + ',' + Math.round(g / n) + ',' + Math.round(b / n) + ')';
}
// Streifen als Verlauf aus 24 Abschnitten der Bildzeile: so liegt er genau auf dem Bild darunter und zeichnet keinen Strich
function verlauf(px, n) {
  const k = 24, teil = Math.max(1, Math.floor(n / k)), stopps = [];
  for (let i = 0; i < k; i++) stopps.push(mittelFarbe(px, Math.min(teil, n - i * teil), Math.min(i * teil, n - 1)) + ' ' + ((i + 0.5) / k * 100).toFixed(2) + '%');
  return 'linear-gradient(90deg, ' + stopps.join(', ') + ')';
}
function kantenSetzen(oben, unten, obenVerlauf = oben, untenVerlauf = unten) {
  if (kanten.oben) kanten.oben.style.background = obenVerlauf;
  if (kanten.unten) kanten.unten.style.background = untenVerlauf;
  const hm = document.getElementById('hauptmenue'); if (hm) hm.style.backgroundColor = unten;
  if (themaMeta) themaMeta.content = oben;
}
const kantenPuffer = { px: null };
function kantenLesen(t) {
  if (t < kanten.naechste || !breite || !hoehe) return;
  kanten.naechste = t + 2.5;
  const gl = renderer.getContext();
  if (!kantenPuffer.px || kantenPuffer.px.length < breite * 4) kantenPuffer.px = new Uint8Array(breite * 4);
  const px = kantenPuffer.px;
  try {
    renderer.setRenderTarget(null);
    gl.readPixels(0, hoehe - 1, breite, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const oben = mittelFarbe(px, breite), ov = verlauf(px, breite);
    gl.readPixels(0, 0, breite, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const unten = mittelFarbe(px, breite), uv = verlauf(px, breite);
    kantenSetzen(oben, unten, ov, uv);
  } catch (e) { kanten.naechste = Infinity; }
}
// Standbild: Randfarben aus dem Hintergrundbild, so zugeschnitten wie im CSS (cover, hochkant 36 % von links)
function kantenAusStandbild() {
  const img = new Image();
  img.onload = () => {
    try {
      const W = 64, H = Math.max(8, Math.round(64 * innerHeight / Math.max(1, innerWidth)));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const k = c.getContext('2d', { willReadFrequently: true });
      const s = Math.max(W / img.width, H / img.height), dw = img.width * s, dh = img.height * s;
      const fx = innerWidth / innerHeight < 0.85 ? 0.36 : 0.5;
      k.drawImage(img, (W - dw) * fx, (H - dh) * 0.5, dw, dh);
      const o = k.getImageData(0, 0, W, 1).data, u = k.getImageData(0, H - 1, W, 1).data;
      kantenSetzen(mittelFarbe(o, W), mittelFarbe(u, W), verlauf(o, W), verlauf(u, W));
    } catch (e) { /* ohne Randfarben */ }
  };
  img.src = D.HG;
}
// Start von außen: los() wird gerufen, wenn der Aufbruch schwarz ist. Ohne WebGL steht das Menü als Standbild da.
function grundZeigen(was, e) {
  console.error(e);
  const g = document.querySelector('#hauptmenue .fuss .grund');
  // Ereignisse (z. B. ein abgebrochenes Bild) mit Art und Datei statt „[object Event]“
  const text = e instanceof Event ? e.type + (e.target && e.target.src ? ' ' + datei(e.target.src) : '') : (e && (e.message || e.name)) || e;
  if (g) g.textContent = ' · ' + was + ': ' + String(text).slice(0, 90);
}
// ohneIntro: zurück aus dem Spiel (n0.116), Zeichen und Menüpunkte stehen gleich da
export function menueStarten({ los, ohneIntro = false }) {
  S.los = los;
  if (ohneIntro) S.introStart = -INTRO - 0.01;
  return start().catch(e => {
    grundZeigen('Standbild', e);
    document.body.classList.add('ohne-webgl', 'menue-da');
    kantenAusStandbild();
    addEventListener('resize', kantenAusStandbild);
    document.querySelector('.menue .punkt[data-spiel]').addEventListener('click', () => { const l = S.los; S.los = null; l?.(); });
  });
}
// Menü abbauen, damit das Spiel die Grafikkarte allein hat
export function menueBeenden() {
  S.aus = true;
  if (themaMeta) themaMeta.content = '#161817';
  try { renderer.setAnimationLoop(null); renderer.dispose(); renderer.forceContextLoss(); } catch (e) { /* schon weg */ }
}
// Menübild anhalten, solange eine Ebene darüber liegt (das Niemandsland): spart die Grafikkarte, das Menü bleibt stehen
export function menueHalten(an) { S.halt = !!an; }
// In den Schlund tauchen wie beim Aufbruch, ohne dass das Spiel beginnt (erster Einstieg, js/auftakt/): löst auf, sobald das Bild schwarz ist
export function menueTauchen() {
  if (S.aus || S.klick !== null || document.body.classList.contains('ohne-webgl')) return Promise.resolve();
  return new Promise(ok => { const los = S.los; S.los = () => { S.los = los; ok(); }; aktionen.feldzug(); });
}
// und zurück: das Menü steht wieder da, als wäre nichts gewesen
export function menueAuftauchen() { if (S.aus) return; S.klick = null; S.introStart = jetztT - INTRO - 0.01; document.body.classList.remove('aufbruch'); }
export function ruhigSetzen(an) { S.ruhig = !!an; }
export function ruhigIst() { return S.ruhig; }
