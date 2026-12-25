// Renderer mit WebGPU, Rückfall auf WebGL 2 (automatisch durch three.js). ?webgl in der Adresse erzwingt WebGL 2.
// Grafikstufen: leicht, mittel, hoch. Ohne eigene Wahl startet "mittel" und geht bei zu wenig Bildern auf "leicht".
import * as T from 'drei';
import { Himmel, Himmelslicht, nebelKnoten, LUFT } from './himmel.js?v=n0.124';
import { bilderFreigeben } from './handy_bilder.js?v=n0.124';

// leinwand: Bildpunkte je CSS-Pixel höchstens; szene: Anteil davon, mit dem die Szene rechnet (nachbild.js vergrößert und schärft)
export const STUFEN = {
  leicht: { leinwand: 1, szene: 0.75, schatten: 1024, kanten: false, schattenTakt: 2 },
  mittel: { leinwand: 1, szene: 1, schatten: 2048, kanten: true },
  hoch: { leinwand: 2, szene: 1, schatten: 4096, kanten: true },
};
const SCHLUESSEL = 'ashveil.grafik', AUTO = 'ashveil.grafik.auto';

// Handy (handy.js): immer „leicht“, die anderen Stufen sprengen dort den Speicher
const HANDY = globalThis.HANDY;
export function gewaehlteStufe() {
  if (HANDY?.an) return { stufe: 'leicht', eigen: true };
  try { const s = localStorage.getItem(SCHLUESSEL); if (STUFEN[s]) return { stufe: s, eigen: true }; } catch (e) { /* ohne Speicher */ }
  // einmal automatisch auf „leicht“ gegangen: gleich so starten (ohne Kantenglättung und große Schattenkarte, die sonst bis zum Neuladen blieben)
  try { if (localStorage.getItem(AUTO) === 'leicht') return { stufe: 'leicht', eigen: false }; } catch (e) { /* ohne Speicher */ }
  return { stufe: 'mittel', eigen: false };
}
export function autoStufeMerken(s) { try { localStorage.setItem(AUTO, s); } catch (e) { /* ohne Speicher */ } }
export function stufeMerken(s) { try { localStorage.setItem(SCHLUESSEL, s); } catch (e) { /* ohne Speicher */ } }

// Grafik im Prozessor (Intel Iris/UHD, kleine Radeon, Handy): dort startet das Spiel ohne eigene Wahl gleich auf „leicht“
function schwacheKarte(r) {
  try {
    const b = r.backend, i = b.device?.adapterInfo;
    if (i?.vendor) return (/intel/i.test(i.vendor) && !/xe-(hpg|2hpg)/i.test(i.architecture || '')) || /arm|qualcomm|img/i.test(i.vendor);
    const g = b.gl, e = g?.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
    return /intel(?!.*arc)|radeon\(tm\) graphics|mali|adreno|powervr/i.test(n);
  } catch (e) { return false; }
}

// Nur im Sonnenschatten sichtbar (Ebene der Schatten-Netze; die Kamera zeichnet nur Ebene 0)
export const SCHATTEN_EBENE = 5;

export class Grafik {
  async start(canvas, stufe, eigen = true) {
    this.canvas = canvas;
    this.stufe = stufe;
    // Handy: WebGL 2, das ist mit dem Safari-Motor geprüft und spart den zweiten Anlauf (?webgpu probiert WebGPU)
    const q = new URLSearchParams(location.search), webgl = q.has('webgl') || (!!HANDY?.an && !q.has('webgpu'));
    // Grafikkarten-Zeit (Zeitstempel) nur im Messlauf (?messen): dann misst der Bericht, wie lange die Grafikkarte je Bild rechnet
    const messen = new URLSearchParams(location.search).has('messen');
    this.r = new T.WebGPURenderer({ canvas, antialias: false, forceWebGL: webgl, powerPreference: 'high-performance', trackTimestamp: messen && !webgl });
    this.gpuZeiten = [];
    await this.r.init();
    bilderFreigeben(this.r);
    if (!eigen && stufe !== 'leicht' && schwacheKarte(this.r)) this.stufe = stufe = 'leicht';
    this.proben = STUFEN[stufe].kanten ? 4 : 0;   // MSAA nur fürs Szenenbild (nachbild.js); gilt bis zum nächsten Laden
    // Grafikfehler zählen: Gerät verloren oder viele Prüffehler hintereinander = das Bild steht, obwohl das Spiel läuft.
    // Dann meldet beiStoerung (start.js lädt einmal mit WebGL 2 neu), statt ein Standbild zu lassen.
    this.gpuFehler = [];
    this.beiStoerung = null;
    const stoerung = grund => { if (this._gestoert) return; this._gestoert = true; console.error('Grafik gestört:', grund); this.beiStoerung?.(grund); };
    this.r.onDeviceLost = info => stoerung('Gerät verloren: ' + (info?.message || ''));
    this.r.onError = info => {
      console.error('Grafikfehler:', info?.type, info?.message);
      const t = performance.now(); this.gpuFehler = this.gpuFehler.filter(x => t - x < 3000); this.gpuFehler.push(t);
      if (this.gpuFehler.length >= 12) stoerung('Grafikfehler in Folge: ' + (info?.message || ''));
    };
    this.backend = this.r.backend?.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
    this.r.toneMapping = T.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.0;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = T.PCFShadowMap;

    this.szene = new T.Scene();
    this.lagenSparen();
    this.szene.fogNode = nebelKnoten();
    this.kamera = new T.PerspectiveCamera(64, 1, 0.05, 600);
    this.kuppel = new Himmel(this.szene);

    // Himmelslicht von oben und Sonne oder Mond schräg: Farben, Stärke und Richtung setzt die Tageszeit
    this.himmel = new Himmelslicht('#eef3f8', '#8d8c86', 1.35);
    this.szene.add(this.himmel);
    this.sonne = new T.DirectionalLight('#fff4e4', 2.6);
    this.sonne.castShadow = true;
    const sk = this.sonne.shadow.camera;
    sk.left = -32; sk.right = 32; sk.top = 32; sk.bottom = -32; sk.near = 1; sk.far = 160;
    // Ebene SCHATTEN_EBENE: Netze nur für den Schatten (vereinfachte Gegner-Körper), die Kamera sieht sie nicht
    sk.layers.enable(SCHATTEN_EBENE);
    this.sonne.shadow.bias = -0.0004;
    this.sonne.shadow.normalBias = 0.03;
    this.szene.add(this.sonne, this.sonne.target);
    this.sonnenRichtung = new T.Vector3(0.55, 1, 0.35).normalize();

    this.stufeSetzen(stufe);
    addEventListener('resize', () => this.groesse());
    this.groesse();
  }

  stufeSetzen(stufe) {
    this.stufe = stufe;
    const s = STUFEN[stufe];
    this.skala = 1;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, HANDY?.an ? HANDY.werte.leinwand : s.leinwand));
    // Nur die Größe setzen: der Schatten-Knoten passt sein Ziel beim nächsten Bild selbst an. Früher wurde das Ziel hier
    // weggeworfen (Weg aus dem alten Renderer): mit WebGPU zeigten die Materialien danach auf zerstörte Texturen, jedes Bild
    // scheiterte an der Prüfung und das Bild blieb stehen (Standbild nach Grafikwechsel, Rückmeldung 09.12.)
    // Unter WebGPU die Schattenkarte zur Laufzeit nicht in der Größe ändern: three r187 zerstört dabei die alte Tiefentextur,
    // die Materialien zeigen aber weiter darauf (Grafikfehler in jedem Bild, dann Neustart mit WebGL; ausgelöst z. B. von der
    // automatischen Umstellung auf „leicht“ in den ersten Sekunden). Unter WebGL ebenso: danach meldete jeder Zug „Mismatch
    // between texture format and sampler type“, der Schatten fehlte. Die neue Größe gilt ab dem nächsten Laden.
    if (!this.schattenFest) this.sonne.shadow.mapSize.set(s.schatten, s.schatten);
    this.schattenFest = true;
    if (this.nachbild) this.nachbild.stufe = stufe;
    this.groesse();
  }

  // Auflösung passt sich an (auch auf „hoch“): unter etwa 40 Bildern/s rechnet die Szene mit weniger Pixeln,
  // mit Luft wieder mehr. Schatten, Effekte und Sichtweite bleiben, nur die Pixelzahl sinkt. f = Anteil skalaMin … 1
  // (die Szene rechnet nie mit weniger als der halben Kantenlänge, sonst wird das Bild matschig).
  get skalaMin() { return 0.5 / STUFEN[this.stufe].szene; }
  aufloesung(f) {
    f = Math.max(this.skalaMin, Math.min(1, f));
    if (Math.abs(f - (this.skala ?? 1)) < 0.01) return;
    this.skala = f;
    // Nur das Bild der Szene: die Leinwand bleibt, wie sie ist (setSize legte auch ihren Speicher neu an, am Handy ein Ruck)
    if (this.nachbild) { this.nachbild.skala = STUFEN[this.stufe].szene * f; this.nachbild.groesse(); }
  }

  groesse() {
    const b = innerWidth, h = innerHeight;
    const gr = b + 'x' + h + 'x' + this.r.getPixelRatio();
    if (gr !== this._gr) { this._gr = gr; this.r.setSize(b, h, false); }   // gleiche Größe: Leinwand nicht neu anlegen
    this.kamera.aspect = b / Math.max(1, h);
    this.kamera.updateProjectionMatrix();
    if (this.nachbild) { this.nachbild.skala = STUFEN[this.stufe].szene * this.skala; this.nachbild.groesse(); }
  }

  nachbildSetzen(n) { this.nachbild = n; this.groesse(); }

  // Sonne und Schattenbereich wandern mit dem Helden mit (auf ganze Schattenpixel gerastert gegen Flimmern)
  sonneFolgen(p) {
    const raster = 64 / STUFEN[this.stufe].schatten;
    const x = Math.round(p.x / raster) * raster, z = Math.round(p.z / raster) * raster;
    this.sonne.target.position.set(x, 0, z);
    this.sonne.position.set(x, 0, z).addScaledVector(this.sonnenRichtung, 80);
  }

  // Taldunst der Karte (himmel.js): unter boden + hoehe wird die Luft dichter und zieht in Schwaden. Ohne Angabe: keiner
  talnebel({ boden = -2, hoehe = 4, dichte = 0 } = {}) { LUFT.talBoden.value = boden; LUFT.talHoehe.value = hoehe; LUFT.talDichte.value = dichte; }

  // Über das Nachbild (Filmkurve, Leuchten, Farbstimmung); schlägt es fehl (Treiber), ohne es direkt auf die Leinwand
  bild() {
    const t0 = performance.now();
    this.leereAus();
    // Sonnenschatten auf „leicht“ nur jedes zweite Bild neu (der Schattenpass kostet Zeichen-Aufrufe und Grafikkarte; dazwischen
    // gilt das letzte Schattenbild mit seiner Lage weiter, nur Figuren-Schatten folgen mit 30 statt 60 Bildern/s)
    const takt = STUFEN[this.stufe]?.schattenTakt || 1, sh = this.sonne.shadow;
    sh.autoUpdate = takt <= 1;
    if (takt > 1) sh.needsUpdate = (this._schattenN = ((this._schattenN || 0) + 1) % takt) === 0;
    this._lagenFrisch = false; this._imBild = true;
    try {
      if (this.nachbild?.an) try { this.nachbild.render(); } catch (e) { console.warn('Nachbild aus', e); this.nachbild.an = false; }
      if (!this.nachbild?.an) this.r.render(this.szene, this.kamera);
    } finally { this._imBild = false; }
    this.zeitBild = performance.now() - t0;   // Zeichen-Befehle dieses Bildes (Messlauf)
    if (this.r.backend?.trackTimestamp && (this._tsTakt = ((this._tsTakt || 0) + 1) % 8) === 0) this.gpuHolen();
  }

  // Shader vor dem ersten Bild übersetzen (Ladebild), für dasselbe Bildziel, in das später gezeichnet wird
  async vorwaermen() { if (this.nachbild?.an) await this.nachbild.vorwaermen(); else await this.r.compileAsync(this.szene, this.kamera); }

  // Grafikkarten-Zeit je Bild aus den Zeitstempeln (nur WebGPU mit ?messen): alle Pässe eines Bildes (Schatten, Szene, Nachbild)
  // zusammen, in gpuZeiten (der Messlauf holt sie ab). Regelmäßig auslesen, sonst läuft der Vorrat an Abfragen voll.
  gpuHolen() {
    const pool = this.r.backend?.timestampQueryPool?.render;
    if (!pool || this._gpuWartet) return;
    this._gpuWartet = true;
    Promise.resolve(this.r.resolveTimestampsAsync('render')).then(() => {
      const je = new Map();
      for (const [k, ms] of pool.timestamps || []) { const f = +(/:f(\d+)$/.exec(k)?.[1]); if (f > (this._gpuBild ?? -1)) je.set(f, (je.get(f) || 0) + ms); }
      for (const [f, ms] of je) { this._gpuBild = Math.max(this._gpuBild ?? -1, f); if (ms > 0 && ms < 1000) this.gpuZeiten.push(ms); }
      if (this.gpuZeiten.length > 2000) this.gpuZeiten.splice(0, this.gpuZeiten.length - 2000);
    }).catch(() => {}).finally(() => { this._gpuWartet = false; });
  }

  // Name der Grafikkarte für den Messbericht (so genau, wie der Browser ihn verrät)
  karte() {
    try {
      const i = this.r.backend?.device?.adapterInfo;
      if (i) return [i.vendor, i.architecture, i.description].filter(Boolean).join(' ') || '?';
      const gl = this.r.backend?.gl, e = gl?.getExtension('WEBGL_debug_renderer_info');
      return (e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER)) || '?';
    } catch (e) { return '?'; }
  }

  // Weltlagen der Szene (three ruft das je Pass auf, also auch für den Schatten noch einmal): nur einmal je Bild, und
  // unsichtbare oberste Gruppen (Gegner-Vorrat, freie Mitspieler-Plätze, geparkte Effekte, zusammen über 80 % aller Objekte
  // mit gut 1000 Knochen) rechnen nur ihre eigene Lage, nicht die aller Kinder. Wird eine Gruppe sichtbar, rechnet sie im
  // selben Bild wieder ganz (matrixWorldNeedsUpdate). Ausdrückliche Aufrufe wie innen.updateMatrixWorld(true) bleiben genau.
  lagenSparen() {
    const g = this, sz = this.szene;
    sz.updateMatrixWorld = function (force) {
      if (g._imBild) { if (g._lagenFrisch && !force) return; g._lagenFrisch = true; }
      if (this.matrixAutoUpdate) this.updateMatrix();
      if (this.matrixWorldNeedsUpdate || force) { this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; force = true; }
      for (const c of this.children) {
        if (c.visible) { c.updateMatrixWorld(force); continue; }
        if (c.matrixAutoUpdate) c.updateMatrix();
        c.matrixWorld.multiplyMatrices(this.matrixWorld, c.matrix);
        c.matrixWorldNeedsUpdate = true;
      }
    };
  }

  // Leere Teilchen-Netze (InstancedMesh mit count 0, die Effekt-Pools) ganz aus dem Bild nehmen: three zeichnet sie zwar nicht,
  // rechnet für jedes aber trotzdem Knoten, Uniforms und Bindungen durch (Haupt- und Schattenpass). Ausgeblendet über die
  // Ebenen-Maske, damit kein eigenes visible der Effekte überschrieben wird. Die Liste wird alle 2 s neu gesammelt.
  leereAus() {
    if (!this._leere || (this._leereT = (this._leereT || 0) + 1) > 120) {
      this._leereT = 0; this._leere = [];
      this.szene.traverse(o => { if (o.isInstancedMesh && o.frustumCulled === false && (o.layers.mask === 1 || o.userData.leerAus)) { o.userData.leerAus = true; this._leere.push(o); } });
    }
    for (const o of this._leere) o.layers.mask = o.count > 0 ? 1 : 0;
  }
}

// Schachbrett in Weltkoordinaten auf jeder Fläche (wie eine Entwickler-Testkarte), Kantenlänge in Metern.
// lokal: Muster hängt am Körper (fahrende Plattformen), sonst bliebe es beim Fahren in der Welt stehen.
export function schachMaterial(hell = '#ececec', dunkel = '#b4b4b4', groesse = 1, { lokal = false } = {}) {
  const { positionWorld, normalWorld, positionLocal, normalLocal, floor, fract, step, mix, color } = T.TSL;
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.82, metalness: 0 });
  const p = lokal ? positionLocal.sub(normalLocal.mul(0.004)).div(groesse) : positionWorld.sub(normalWorld.mul(0.004)).div(groesse);
  const summe = floor(p.x).add(floor(p.y)).add(floor(p.z));
  m.colorNode = mix(color(dunkel), color(hell), step(0.25, fract(summe.mul(0.5))));
  return m;
}
