// Nachbild: die Szene entsteht in einem eigenen Bildziel (halbe Gleitkommazahlen, Licht über 1 bleibt erhalten) und geht dann in einem
// Zug auf die Leinwand. Auf jeder Grafikstufe: Leuchten für Glut und Funken, Filmkurve mit offenen Schatten, Farbstimmung der Insel,
// Vignette, feines Korn gegen Streifen im Nebel, Hitzeflimmern, Frost beim Einfrieren der Ulti, Blitz und Farbsäume beim Entladen.
//
// Rechnet die Szene mit weniger Bildpunkten als die Leinwand hat (Stufe „leicht“, automatische Auflösung), glättet derselbe Zug die
// Kanten und schärft nach; vorher vergrößerte der Browser das kleine Bild unscharf.
import * as T from 'drei';
import { rauschTextur } from './feuer.js?v=n0.128';
import { Gluehen } from './gluehen.js?v=n0.128';
import { RUHE } from '../ruhe.js?v=n0.128';

const TSL = T.TSL;
const { Fn, If, uniform, texture, texture3D, vec2, vec3, vec4, float, mix, dot, max, min, length, smoothstep, normalize, screenUV, screenCoordinate } = TSL;
const HELL = vec3(0.2126, 0.7152, 0.0722);
const _p = new T.Vector3(), _g = new T.Vector2();

export class Nachbild {
  constructor(grafik) {
    this.g = grafik;
    this.an = true;
    this.frost = 0; this.blitzW = 0; this.wuchtW = 0; this.uhr = 0;
    this.U = { FROST: uniform(0), BLITZ: uniform(0), WUCHT: uniform(0), NZ: uniform(0), ASP: uniform(16 / 9), HITZE_AN: uniform(0),
      AKZENT: uniform(new T.Color('#c21a2a')), AKZENT_W: uniform(new T.Vector2(0.87, 0.963)),
      TON: uniform(new T.Color(1, 1, 1)), TON_W: uniform(0), SAT: uniform(1), BELICHTUNG: uniform(1),
      LEUCHTEN: uniform(0.5), PUNKT: uniform(new T.Vector2(1 / 1280, 1 / 720)), GLATT: uniform(0), SCHARF: uniform(0) };
    this.HITZE = [0, 1, 2, 3].map(() => uniform(new T.Vector4(0, 0, 0, 0)));
    this.quellen = this.HITZE.map(() => ({ p: new T.Vector3(), r: 0, st: 0 }));
    this.skala = 1;                                      // Anteil der Leinwand, mit dem die Szene rechnet (grafik.js)
    this.ziel = new T.RenderTarget(1, 1, { type: T.HalfFloatType, samples: grafik.proben });
    this.ziel.texture.name = 'szene'; this.ziel.depthTexture = new T.DepthTexture(); this.ziel.depthTexture.name = 'szenentiefe';
    this.gluehen = new Gluehen(this.ziel.texture);
    const m = new T.NodeMaterial(); m.name = 'nachbild'; m.depthTest = m.depthWrite = false;
    m.fragmentNode = this.bauen();
    this.quad = new T.QuadMesh(m);
    this.stufeSetzen(grafik.stufe);
  }

  bauen() {
    const { FROST, BLITZ, WUCHT, NZ, ASP, HITZE_AN, AKZENT, AKZENT_W, TON, TON_W, SAT, BELICHTUNG, LEUCHTEN, PUNKT, GLATT, SCHARF } = this.U;
    const HITZE = this.HITZE, bild = texture(this.ziel.texture), glut = texture(this.gluehen.bild);
    // Glätten und Schärfen rechnen mit gezähmten Werten: ein einzelner Funke mit Helligkeit 8 zöge sonst Ränder
    const zahm = c => c.div(max(c.r, max(c.g, c.b)).add(1));
    const hole = uv => zahm(bild.sample(uv).level(0).rgb);

    return Fn(() => {
      const uv = screenUV.toVar();
      If(HITZE_AN.greaterThan(0), () => {
        const n = texture3D(rauschTextur(), vec3(uv.x.mul(ASP).mul(5.0), uv.y.mul(5.0).sub(NZ.mul(1.1)), NZ.mul(0.2))).level(0).rg.sub(0.5);
        let w = float(0);
        for (const H of HITZE) w = w.add(smoothstep(H.z, H.z.mul(0.2), length(uv.sub(H.xy).mul(vec2(ASP, 1)))).mul(H.w));
        uv.addAssign(n.mul(w).mul(0.018));
      });

      const c = hole(uv).toVar();
      If(GLATT.add(SCHARF).greaterThan(0), () => {
        const a = hole(uv.add(PUNKT.mul(vec2(-0.5, -0.5)))).toVar(), b = hole(uv.add(PUNKT.mul(vec2(0.5, -0.5)))).toVar();
        const d = hole(uv.add(PUNKT.mul(vec2(-0.5, 0.5)))).toVar(), e = hole(uv.add(PUNKT.mul(vec2(0.5, 0.5)))).toVar();
        const la = dot(a, HELL).toVar(), lb = dot(b, HELL).toVar(), ld = dot(d, HELL).toVar(), le = dot(e, HELL).toVar(), lc = dot(c, HELL);
        const tief = min(lc, min(min(la, lb), min(ld, le))).toVar(), hoch = max(lc, max(max(la, lb), max(ld, le))).toVar();
        const spanne = hoch.sub(tief);
        If(GLATT.greaterThan(0).and(spanne.greaterThan(max(hoch.mul(0.12), 0.012))), () => {
          // Kante: entlang ihrer Richtung mitteln
          const r = vec2(ld.add(le).sub(la.add(lb)), la.add(ld).sub(lb.add(le))).toVar();
          const klein = max(la.add(lb).add(ld).add(le).mul(0.03), 0.004);
          r.assign(r.div(min(r.x.abs(), r.y.abs()).add(klein)).clamp(-6, 6).mul(PUNKT));
          const innen = hole(uv.sub(r.mul(1 / 6))).add(hole(uv.add(r.mul(1 / 6)))).mul(0.5).toVar();
          const weit = innen.mul(0.5).add(hole(uv.sub(r.mul(0.5))).add(hole(uv.add(r.mul(0.5)))).mul(0.25)).toVar();
          const lw = dot(weit, HELL);
          c.assign(TSL.select(lw.lessThan(tief).or(lw.greaterThan(hoch)), innen, weit));
        }).Else(() => {
          // Fläche: Zeichnung nachschärfen, ohne über die Nachbarn hinauszuschießen
          const mitte = a.add(b).add(d).add(e).mul(0.25);
          c.assign(c.add(c.sub(mitte).mul(SCHARF)).clamp(min(min(a, b), min(d, e)).mul(0.85), max(max(a, b), max(d, e)).mul(1.1)));
        });
      });
      c.assign(c.div(max(float(1).sub(max(c.r, max(c.g, c.b))), 0.004)));
      If(WUCHT.greaterThan(0.001), () => {
        const weg = uv.sub(0.5).mul(WUCHT.mul(0.018));
        c.assign(vec3(bild.sample(uv.add(weg)).level(0).r, c.g, bild.sample(uv.sub(weg)).level(0).b));
      });
      c.addAssign(glut.sample(uv).level(0).rgb.mul(LEUCHTEN));

      // Farbstimmung der Insel: Schatten und Mitten leicht in die Grundfarbe, helles Licht und Glut bleiben sauber; dann Sättigung
      const l0 = dot(c, HELL);
      const getoent = mix(c, c.mul(TON), TON_W.mul(smoothstep(0.75, 0.0, l0)));
      c.assign(max(mix(vec3(l0), getoent, SAT), vec3(0)));
      // Frost: Welt wird grau und kühl, nur Farben nahe am Akzent des Elements behalten Farbe (Winkel zwischen den Farben)
      If(FROST.greaterThan(0), () => {
        const l = dot(c, HELL), naehe = dot(normalize(max(c, vec3(1e-4))), normalize(vec3(AKZENT)));
        const bleibt = smoothstep(AKZENT_W.x, AKZENT_W.y, naehe).mul(smoothstep(0.01, 0.06, max(c.r, max(c.g, c.b))));
        c.assign(mix(c, mix(vec3(l).mul(vec3(0.82, 0.9, 1.05)), c, bleibt).mul(1.08), FROST));
      });
      // Blitz: das Bild hellt auf und behält seine Formen
      c.assign(mix(c, c.mul(2.2).add(vec3(0.1, 0.09, 0.085)), BLITZ.mul(0.8)));
      const rand = length(screenUV.sub(0.5).mul(vec2(1.25, 1.0)));
      c.mulAssign(float(1).sub(smoothstep(0.35, 0.98, rand).mul(float(0.3).add(FROST.mul(0.4)))));

      // Filmkurve: helle Glut läuft weich ins Weiß, Schatten bleiben lesbar (die ACES-Kurve von three.js drückte sie ins Schwarz)
      const x = c.mul(BELICHTUNG).toVar();
      const y = x.mul(x.mul(2.51).add(0.1)).div(x.mul(x.mul(2.43).add(0.59)).add(0.14)).clamp(0, 1);
      // Korn unter einer Farbstufe: Nebel und Nachthimmel zeigen keine Streifen
      const korn = TSL.interleavedGradientNoise(screenCoordinate.xy).sub(0.5).mul(1.4 / 255);
      return vec4(TSL.sRGBTransferOETF(y).add(korn), 1);
    })();
  }

  stufeSetzen(stufe) { this.stufe = stufe; this.groesse(); }

  // Größe des Szenenbilds: Leinwand × Anteil. Kanten glätten nur ohne MSAA, nachschärfen je stärker vergrößert wird
  groesse() {
    this.g.r.getDrawingBufferSize(_g);
    const b = Math.max(1, Math.round(_g.x * this.skala)), h = Math.max(1, Math.round(_g.y * this.skala));
    if (b !== this.ziel.width || h !== this.ziel.height) { this.ziel.setSize(b, h); this.gluehen.groesse(b, h, this.stufe); }
    this.U.PUNKT.value.set(1 / b, 1 / h);
    this.U.GLATT.value = this.ziel.samples > 0 ? 0 : 1;
    this.U.SCHARF.value = 0.35 + 0.9 * Math.max(0, 1 - this.skala);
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
    // Leuchten: am hellen Tag erst bei mehr Licht (sonst glüht der helle Boden mit)
    this.gluehen.schwelle.value = 1.0 + 0.6 * tag;
    U.LEUCHTEN.value = 0.62 - 0.17 * tag;
    k.updateMatrixWorld();
    const fh = 1 / Math.tan(T.MathUtils.degToRad(k.fov) / 2);
    let heiss = 0;
    this.quellen.forEach((h, i) => {
      h.st = Math.max(0, h.st - dt * 0.05);
      _p.copy(h.p).project(k);
      const st = _p.z < 1 && h.st > 0.001 ? h.st : 0;
      heiss += st;
      this.HITZE[i].value.set(_p.x * 0.5 + 0.5, _p.y * 0.5 + 0.5, h.r / Math.max(0.3, h.p.distanceTo(k.position)) * fh * 0.5, st);
    });
    U.HITZE_AN.value = heiss;
  }

  // Shader der Szene für genau dieses Bildziel übersetzen (Ladebild)
  async vorwaermen() {
    const r = this.g.r;
    r.setRenderTarget(this.ziel);
    try { await r.compileAsync(this.g.szene, this.g.kamera); } finally { r.setRenderTarget(null); }
  }

  render() {
    const r = this.g.r;
    r.setRenderTarget(this.ziel);
    try { r.render(this.g.szene, this.g.kamera); } finally { r.setRenderTarget(null); }
    this.gluehen.rechnen(r);
    // Filmkurve und Farbraum stecken schon im Shader: three.js soll nichts mehr umrechnen (sonst legte es noch ein Zwischenbild an)
    const kurve = r.toneMapping, raum = r.outputColorSpace;
    r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.ColorManagement.workingColorSpace;
    try { this.quad.render(r); } finally { r.toneMapping = kurve; r.outputColorSpace = raum; }
  }
}
