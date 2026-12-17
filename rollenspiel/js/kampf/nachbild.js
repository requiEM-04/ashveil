// Nachbild (Schwarzes Feuer): Leuchten (Bloom) für Glut und Funken, Hitzeflimmern über Feuer und Feuerball,
// Frost beim Einfrieren der Ulti (Welt fahl und kühl, nur die Akzentfarbe des Elements behält Farbe), heller Blitz über zwei Bilder
// und Farbsäume beim Entladen, leichte Vignette. Werte aus dem Regie-Blatt des Effekte-Threads.
// Auf „leicht“ ohne Nachbearbeitung: dann nur Frost als Farbfilter auf dem Bild (kein Leuchten, kein Flimmern).
import * as T from 'drei';
import { bloom } from '../../../vendor/gpu/bloom.js?v=r187';
import { rauschTextur } from './feuer.js?v=n0.116';
import { RUHE } from '../ruhe.js?v=n0.116';

const TSL = T.TSL;
const _p = new T.Vector3();

export class Nachbild {
  constructor(grafik) {
    this.g = grafik;
    this.frost = 0; this.blitzW = 0; this.wuchtW = 0; this.uhr = 0;
    this.U = { FROST: TSL.uniform(0), BLITZ: TSL.uniform(0), WUCHT: TSL.uniform(0), NZ: TSL.uniform(0), ASP: TSL.uniform(16 / 9),
      AKZENT: TSL.uniform(new T.Color('#c21a2a')), AKZENT_W: TSL.uniform(new T.Vector2(0.87, 0.963)),
      TON: TSL.uniform(new T.Color(1, 1, 1)), TON_W: TSL.uniform(0), SAT: TSL.uniform(1) };
    this.HITZE = [0, 1, 2, 3].map(() => TSL.uniform(new T.Vector4(0, 0, 0, 0)));
    this.quellen = this.HITZE.map(() => ({ p: new T.Vector3(), r: 0, st: 0 }));
    this.pipeline = null;
    this.stufeSetzen(grafik.stufe);
  }

  // Pipeline erst bauen, wenn sie gebraucht wird (nicht auf „leicht“)
  bauen() {
    if (this.pipeline) return;
    const { FROST, BLITZ, WUCHT, NZ, ASP, AKZENT, AKZENT_W, TON, TON_W, SAT } = this.U, HITZE = this.HITZE, TEX = rauschTextur();
    const pipeline = new T.RenderPipeline(this.g.r);
    const szenePass = TSL.pass(this.g.szene, this.g.kamera);
    const bild = szenePass.getTextureNode('output');
    const verzerrt = TSL.Fn(() => {
      const u = TSL.screenUV;
      const n = TSL.texture3D(TEX, TSL.vec3(u.x.mul(ASP).mul(5.0), u.y.mul(5.0).sub(NZ.mul(1.1)), NZ.mul(0.2))).rg.sub(0.5);
      let w = TSL.float(0);
      for (const H of HITZE) {
        const d = TSL.length(u.sub(H.xy).mul(TSL.vec2(ASP, 1)));
        w = w.add(TSL.smoothstep(H.z, H.z.mul(0.2), d).mul(H.w));
      }
      const off = n.mul(w).mul(0.018);
      const ca = u.sub(0.5).mul(WUCHT.mul(0.018));
      const uu = u.add(off);
      return TSL.vec4(bild.sample(uu.add(ca)).r, bild.sample(uu).g, bild.sample(uu.sub(ca)).b, 1);
    })();
    this.glanz = bloom(verzerrt, 0.42, 0.3, 0.8);
    pipeline.outputNode = TSL.Fn(() => {
      const c0 = verzerrt.rgb.add(this.glanz.rgb);
      // Stimmung der Insel: Schatten und Mitten leicht in die Grundfarbe, helles Licht und Glut bleiben sauber
      const l0 = TSL.dot(c0, TSL.vec3(0.2126, 0.7152, 0.0722));
      const c1 = TSL.mix(c0, c0.mul(TON), TON_W.mul(TSL.smoothstep(0.75, 0.0, l0)));
      // Sättigung je Insel (Grafik-Ziel: kräftige Farben statt Grauschleier)
      const c = TSL.max(TSL.mix(TSL.vec3(l0), c1, SAT), TSL.vec3(0)).toVar();
      // Frost: Welt wird grau und kühl, nur Farben nahe am Akzent des Elements behalten Farbe (Winkel zwischen den Farben)
      const lum = TSL.dot(c, TSL.vec3(0.2126, 0.7152, 0.0722));
      const naehe = TSL.dot(TSL.normalize(TSL.max(c, TSL.vec3(1e-4))), TSL.normalize(TSL.vec3(AKZENT)));
      const rot = TSL.smoothstep(AKZENT_W.x, AKZENT_W.y, naehe).mul(TSL.smoothstep(0.01, 0.06, TSL.max(c.r, TSL.max(c.g, c.b))));
      const grau = TSL.mix(TSL.vec3(lum).mul(TSL.vec3(0.82, 0.9, 1.05)), c, rot);
      const k0 = TSL.mix(c, grau.mul(1.08), FROST);
      // Blitz: das Bild hellt auf und behält seine Formen (vorher Vollbild-Weiß mit schwarzem Himmel über drei Bilder)
      const k = TSL.min(TSL.mix(k0, k0.mul(2.2).add(TSL.vec3(0.1, 0.09, 0.085)), BLITZ.mul(0.8)), TSL.vec3(1.2));
      const r2 = TSL.length(TSL.screenUV.sub(0.5).mul(TSL.vec2(1.25, 1.0)));
      const vign = TSL.float(1).sub(TSL.smoothstep(0.35, 0.95, r2).mul(TSL.float(0.25).add(FROST.mul(0.45))));
      return TSL.vec4(k.mul(vign), 1);
    })();
    this.pipeline = pipeline;
  }

  stufeSetzen(stufe) {
    this.an = stufe !== 'leicht';
    if (this.an) this.bauen();
    this.g.canvas.style.filter = '';
  }

  // Grundfarbe der Insel für Schatten und Mitten (Farbe auf Helligkeit 1 gebracht), w = Anteil in den Schatten
  toenung(farbe, w = 0.08, sat = 1.12) {
    const c = this.U.TON.value.set(farbe), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    c.multiplyScalar(1 / Math.max(1e-4, l)); this.U.TON_W.value = w; this.U.SAT.value = sat;
  }

  // Element: diese Farbe bleibt im Einfrieren farbig (einfrieren.akzent, weite = Winkel-Fenster als Kosinus)
  akzent(farbe, weite = [0.87, 0.963]) { this.U.AKZENT.value.set(farbe); this.U.AKZENT_W.value.set(weite[0], weite[1]); }

  // Ereignisse
  // Blitze gedämpft: höchstens 0,2 und weich ansteigend (blitzZiel), damit schnelle Folgen nicht flackern
  blitz(st = 1) { if (RUHE.sanft) this.blitzZiel = Math.max(this.blitzZiel || 0, Math.min(0.2, st * 0.25)); else this.blitzW = Math.max(this.blitzW, st); }
  stoss(st = 1) { this.wuchtW = Math.max(this.wuchtW, st * RUHE.wackelF); }
  hitze(i, p, r, st) { const h = this.quellen[i]; if (!h) return; h.p.copy(p); h.r = r; h.st = st; }

  // je Bild: Werte abklingen lassen, Hitzequellen auf den Bildschirm rechnen. tag: 0 Nacht … 1 Tag
  bild(dt, tag = 1) {
    this.uhr += dt;
    if (RUHE.sanft) {
      // weich: steigt in etwa 0,15 s, fällt in etwa 0,6 s; mehrere Blitze kurz hintereinander werden ein Aufhellen
      const z = this.blitzZiel || 0;
      this.blitzW += (z - this.blitzW) * (1 - Math.exp(-dt / (z > this.blitzW ? 0.15 : 0.6)));
      this.blitzZiel = Math.max(0, z - dt * 0.5);
    } else this.blitzW = Math.max(0, this.blitzW - dt * 14);
    this.wuchtW = Math.max(0, this.wuchtW - dt * 2.2);
    const U = this.U, k = this.g.kamera;
    U.FROST.value = this.frost; U.BLITZ.value = this.blitzW; U.WUCHT.value = this.wuchtW; U.NZ.value = this.uhr; U.ASP.value = k.aspect;
    if (!this.an) {
      // ohne Nachbearbeitung: Frost als Filter (blasser, etwas kühler), Blitz als kurze Aufhellung. Nicht ganz grau (Video 16.12.:
      // ganze Welt 2 s grau; ohne Nachbearbeitung fehlt das Akzent-Fenster, die Glut der Ulti-Steine soll noch farbig bleiben)
      const f = this.frost, b = this.blitzW;
      this.g.canvas.style.filter = f > 0.01 || b > 0.01 ? `saturate(${(1 - 0.5 * f).toFixed(3)}) brightness(${(1 + 0.6 * b).toFixed(3)})` : '';
      return;
    }
    // Leuchten: am hellen Tag erst bei mehr Licht (sonst glüht der helle Boden mit)
    this.glanz.threshold.value = 0.8 + 0.7 * tag;
    this.glanz.strength.value = 0.42 - 0.1 * tag;
    k.updateMatrixWorld();
    const fh = 1 / Math.tan(T.MathUtils.degToRad(k.fov) / 2);
    this.quellen.forEach((h, i) => {
      h.st = Math.max(0, h.st - dt * 0.05);
      _p.copy(h.p).project(k);
      const tief = h.p.distanceTo(k.position);
      const sicht = _p.z < 1 && h.st > 0.001 ? 1 : 0;
      this.HITZE[i].value.set(_p.x * 0.5 + 0.5, _p.y * 0.5 + 0.5, h.r / Math.max(0.3, tief) * fh * 0.5, h.st * sicht);
    });
  }

  // Schlägt die Nachbearbeitung fehl (Treiber), ohne sie weiter: direkt zeichnen, Frost dann als Farbfilter
  render() {
    try { this.pipeline.render(); } catch (e) { console.warn('Nachbild aus', e); this.an = false; this.g.r.render(this.g.szene, this.g.kamera); }
  }
}
