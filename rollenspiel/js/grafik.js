// Renderer mit WebGPU, Rückfall auf WebGL 2 (automatisch durch three.js). ?webgl in der Adresse erzwingt WebGL 2.
// Grafikstufen: leicht, mittel, hoch. Ohne eigene Wahl startet "mittel" und geht bei zu wenig Bildern auf "leicht".
import * as T from 'drei';

export const STUFEN = {
  leicht: { pixel: 0.75, schatten: 1024, kanten: false },
  mittel: { pixel: 1, schatten: 2048, kanten: true },
  hoch: { pixel: 2, schatten: 4096, kanten: true },
};
const SCHLUESSEL = 'ashveil.grafik';

export function gewaehlteStufe() {
  try { const s = localStorage.getItem(SCHLUESSEL); if (STUFEN[s]) return { stufe: s, eigen: true }; } catch (e) { /* ohne Speicher */ }
  return { stufe: 'mittel', eigen: false };
}
export function stufeMerken(s) { try { localStorage.setItem(SCHLUESSEL, s); } catch (e) { /* ohne Speicher */ } }

export class Grafik {
  async start(canvas, stufe) {
    this.canvas = canvas;
    this.stufe = stufe;
    const webgl = new URLSearchParams(location.search).has('webgl');
    this.r = new T.WebGPURenderer({ canvas, antialias: STUFEN[stufe].kanten, forceWebGL: webgl, powerPreference: 'high-performance' });
    await this.r.init();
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
    this.szene.background = new T.Color('#cdd6de');
    this.szene.fog = new T.Fog('#cdd6de', 90, 320);
    this.kamera = new T.PerspectiveCamera(64, 1, 0.05, 600);

    // Helles Arbeitslicht: Himmel von oben, Sonne schräg für klare Schatten (Tageszeit ändert Farben und Richtung)
    this.himmel = new T.HemisphereLight('#eef3f8', '#8d8c86', 1.35);
    this.szene.add(this.himmel);
    this.sonne = new T.DirectionalLight('#fff4e4', 2.6);
    this.sonne.castShadow = true;
    const sk = this.sonne.shadow.camera;
    sk.left = -32; sk.right = 32; sk.top = 32; sk.bottom = -32; sk.near = 1; sk.far = 160;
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
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, s.pixel));
    // Nur die Größe setzen: der Schatten-Knoten passt sein Ziel beim nächsten Bild selbst an. Früher wurde das Ziel hier
    // weggeworfen (Weg aus dem alten Renderer): mit WebGPU zeigten die Materialien danach auf zerstörte Texturen, jedes Bild
    // scheiterte an der Prüfung und das Bild blieb stehen (Standbild nach Grafikwechsel, Rückmeldung 09.12.)
    this.sonne.shadow.mapSize.set(s.schatten, s.schatten);
    this.nachbild?.stufeSetzen(stufe);
    this.groesse();
  }

  // Auflösung passt sich an (auch auf „hoch“): unter etwa 40 Bildern/s rechnet das Bild mit weniger Pixeln (bis 55 %),
  // mit Luft wieder mehr. Schatten, Effekte und Sichtweite bleiben, nur die Pixelzahl sinkt. f = Anteil 0,55 … 1.
  aufloesung(f) {
    f = Math.max(0.55, Math.min(1, f));
    if (Math.abs(f - (this.skala ?? 1)) < 0.01) return;
    this.skala = f;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, STUFEN[this.stufe].pixel) * f);
    this.groesse();
  }

  groesse() {
    const b = innerWidth, h = innerHeight;
    this.r.setSize(b, h, false);
    this.kamera.aspect = b / Math.max(1, h);
    this.kamera.updateProjectionMatrix();
  }

  // Sonne und Schattenbereich wandern mit dem Helden mit (auf ganze Schattenpixel gerastert gegen Flimmern)
  sonneFolgen(p) {
    const raster = 64 / STUFEN[this.stufe].schatten;
    const x = Math.round(p.x / raster) * raster, z = Math.round(p.z / raster) * raster;
    this.sonne.target.position.set(x, 0, z);
    this.sonne.position.set(x, 0, z).addScaledVector(this.sonnenRichtung, 80);
  }

  // Mit Nachbild (Leuchten, Hitzeflimmern, Frost) über die Pipeline, sonst direkt
  bild() { if (this.nachbild?.an) this.nachbild.render(); else this.r.render(this.szene, this.kamera); }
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
