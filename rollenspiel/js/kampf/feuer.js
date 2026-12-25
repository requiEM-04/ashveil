// Feuer-Körper (Zauber, Explosionen, Lagerfeuer): Bildfolgen aus der Strömungs-Simulation (bilderbuch.js), je Körper ein Aufruf.
// Die Farbe kommt aus der Glut (dunkel → Körper → heiß → Kern), Ruß schluckt Licht und dunkelt den Hintergrund ab, dadurch
// liest sich das Feuer auch vor hellem Himmel. Weich an Boden und Figuren über die Szenentiefe. Vormultipliziert, HDR (Bloom).
// Dazu Paletten, Umgebungslicht und das kachelbare 3D-Rauschen für die anderen Bausteine. TSL-Knoten: WebGPU, Rückfall WebGL 2.
import * as T from 'drei';
import { fuenf, farbeSetzen, oelig, OEL_OHNE } from './elementfarben.js?v=n0.125';
import { arbeit, blatt, bildFolge, glutHell, vormult, tafel, kameraHoch, clip, sichtTiefe, BLAETTER, STUFEN } from './bilderbuch.js?v=n0.125';

const { Fn, float, vec2, vec3, vec4, uniform, uv, attribute, varying, length, smoothstep, mix, clamp, max, min, exp, fract, sin, cos, normalize, cross, dot, pow,
  texture, cameraPosition, modelWorldMatrix, viewportDepthTexture, perspectiveDepthToViewZ, cameraNear, cameraFar } = T.TSL;

// ---------- kachelbares 3D-Rauschen (R: Perlin grob, G: Ballen (Worley), B: Perlin fein, A: Ballen fein) ----------
let RAUSCH = null;
export function rauschTextur(n = 64) {
  if (RAUSCH) return RAUSCH;
  const t = new T.Data3DTexture(new Uint8Array(n * n * n * 4), n, n, n);   // Inhalt kommt aus dem Nebenprozess nach (bilder_arbeiter.js)
  arbeit({ art: 'rausch', n }, d => { t.image.data.set(d); t.needsUpdate = true; });
  t.format = T.RGBAFormat; t.type = T.UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return (RAUSCH = t);
}

// ---------- Farbe aus Temperatur ----------
// Paletten: [glut (kühl), körper, gelb, weiß] in linearem Licht; „irr“ = Irrlicht-/Schlundfeuer (grünlich-weiß)
const LIN = h => { const c = new T.Color(h); return vec3(c.r, c.g, c.b); };
export const FEUER_PALETTEN = {
  feuer: ['#140301', '#5c1004', '#e23a08', '#ff8a24', '#ffd27a'],
  irr: ['#03251c', '#14c79a', '#9dffe0', '#f2fffb'],
  hoelle: ['#2a0306', '#c4161e', '#ff7a2a', '#ffe7c0'],
  // schwarzes Feuer: Körper fast schwarz (schluckt Licht), nur die heißesten Stellen glühen karmesin, der Kern bleich grün
  schatten: ['#000000', '#1c0304', '#8c0f0c', '#f04a1e'],
  // schwarzes Feuer für Flammen am Körper: gleicher schwarzer Leib, Zungen glühen kräftiger
  schattenGlut: ['#000000', '#240405', '#a81410', '#ff5a26'],
};
// Paletten als Uniforms: feste Farben je Name (feuer, zirkel, pulver). Körper der Element-Zauber haben eigene (o.element, faerben)
const PAL_U = {};
// Szenen-Tiefe (Abstand zur Kamera) für alles, was weich an Boden und Figuren ausläuft (Feuer, Wasser). Nur EIN Knoten:
// jeder eigene viewportDepthTexture()-Knoten hat eine eigene Tiefen-Textur in voller Auflösung (mit Kantenglättung mehrfach
// abgetastet) und kopiert den Tiefenpuffer in jedem Bild noch einmal, wofür der Zeichengang jedes Mal unterbrochen wird.
// Auf „hoch“ brach das Bild damit ein. Gemeinsam: eine Kopie je Bild.
let TIEFE = null;
export const szeneTiefe = () => (TIEFE ??= perspectiveDepthToViewZ(viewportDepthTexture(), cameraNear, cameraFar).negate());
export function paletteU(name) {
  if (!PAL_U[name]) PAL_U[name] = fuenf(FEUER_PALETTEN[name] || FEUER_PALETTEN.feuer).map(h => uniform(new T.Color(h)));
  return PAL_U[name];
}
export function paletteSetzen(name, farben) {
  FEUER_PALETTEN[name] = farben.slice();
  const U = paletteU(name); fuenf(farben).forEach((h, i) => U[i].value.set(h));
}
// Umgebungslicht für den Rauch (Tag 1, Nacht dunkel): Rauch wird nur von der Glut selbst angeleuchtet
export const UMGEBUNG = uniform(1);

// ---------- Feuer-Körper ----------
// art: 'ball' (fliegt nach −Z der Gruppe, Schweif dahinter; ohne Schweif züngelt sie nach oben), 'flamme' (Fuß unten),
//      'ring' (Flammen im Kreis), 'strahl' (faucht laenge = schweif m nach +Z der Gruppe, radius = halbe Dicke am Ende), 'explosion' (Fuß am Boden; luft: true = frei in der Luft, ohne flachen Boden)
// Je Körper mehrere Tafeln in einem Aufruf; lage je Tafel: x, z (Anteil am Radius) bzw. Winkel, Größe, Zeitversatz; art2: 1 = Glutkern
const TAFELN = {
  ball: [[0, 0, 1, 0, 0], [0, 0, 1, 0, 1]],
  flamme: [[0, 0, 1, 0, 0], [0.42, -0.25, 0.72, 0.37, 0], [-0.4, -0.18, 0.8, 0.71, 0], [0, 0, 1, 0, 1]],
  explosion: [[0, 0, 1, 0, 0], [0, 0, 1, 0, 1]],
  ring: Array.from({ length: 54 }, (_, i) => [(i + 0.6 * ((i * 0.733) % 1)) / 54 * Math.PI * 2, 0, 0.55 + 0.7 * ((i * 0.618) % 1), (i * 0.377) % 1, 0]),
  strahl: [[0, 0, 1, 0, 0], [0, 0, 0.8, 0.45, 0], [0, 0, 1, 0, 1]],
};
const GEO = {};
function geometrie(art) {
  if (GEO[art]) return GEO[art];
  const L = TAFELN[art], e = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry();
  g.index = e.index; g.setAttribute('position', e.attributes.position); g.setAttribute('uv', e.attributes.uv);
  g.setAttribute('lage', new T.InstancedBufferAttribute(new Float32Array(L.flatMap(l => l.slice(0, 4))), 4));
  g.setAttribute('kern', new T.InstancedBufferAttribute(new Float32Array(L.map(l => l[4])), 1));
  g.instanceCount = L.length;
  return (GEO[art] = g);
}

export function feuerMaterial(art, o = {}) {
  const U = {
    zeit: uniform(0), radius: uniform(o.radius ?? 0.3), hoehe: uniform(o.hoehe ?? 1), schweif: uniform(o.schweif ?? 0), breite: uniform(o.breite ?? 0.25),
    kraft: uniform(o.kraft ?? 1), rauch: uniform(o.rauch ?? 1), alter: uniform(0), deck: uniform(1), tempo: uniform(o.tempo ?? 1), saat: uniform(o.saat ?? Math.random() * 7),
  };
  // o.element: Name der Palette im Element-Blatt. Der Körper bekommt eigene Farben, faerben(E) setzt sie je Zauber (elementfarben.js)
  const eigen = o.element ? { pal: Array.from({ length: 5 }, () => uniform(new T.Color())), rauch: uniform(new T.Color()), auf: uniform(1), stufen: uniform(new T.Vector4(...STUFEN)), oel: uniform(new T.Vector3(...OEL_OHNE)) } : null;
  const pal = eigen?.pal ?? paletteU(o.palette ?? 'feuer');
  const rauchFarbe = eigen ? vec3(eigen.rauch) : LIN(o.rauchFarbe ?? '#2a2622');
  const faerben = eigen && (E => {
    fuenf(E[o.element]).forEach((x, i) => farbeSetzen(eigen.pal[i], x)); farbeSetzen(eigen.rauch, E[o.russ ?? 'rauch']);
    eigen.stufen.value.set(...(E.glutStufen ?? STUFEN)); eigen.oel.value.set(...(E.oel ?? OEL_OHNE));
    eigen.auf.value = E.art === 'gift' ? -1 : 1;   // in der Hand steigt die Flamme, Pesthauch ist schwer und fließt nach unten
  });
  const lage = attribute('lage', 'vec4'), kern = attribute('kern', 'float');
  const folge = art === 'strahl' ? 'strahl' : art === 'ball' ? 'komet' : art === 'explosion' ? (o.oel ? (o.luft ? 'oelluft' : 'oel') : o.luft ? 'luft' : 'explosion') : 'flamme';
  const D = BLAETTER[folge], n = D.sp * D.ze;
  const w = fract(U.saat.mul(3.17).add(lage.w.mul(5.3)));                  // Zufall je Tafel
  const spiegel = w.greaterThan(0.5).select(float(-1), float(1));

  // Lage der Tafel in der Welt
  const p = uv().sub(0.5);
  const welt = Fn(() => {
    const M = modelWorldMatrix, m0 = M.mul(vec4(0, 0, 0, 1)).xyz, R = U.radius, H = U.hoehe;
    const steil = normalize(mix(vec3(0, 1, 0), kameraHoch(), 0.45));
    if (art === 'ball') {
      // Achse: im Flug entlang der Bahn, in der Hand nach oben. Von hinten gesehen wird der Schweif zur runden Flammenkugel verkürzt
      const flug = smoothstep(0.08, 0.4, U.schweif), hinten = normalize(M.mul(vec4(0, 0, -1, 0)).xyz);
      const ax = normalize(mix(vec3(0, eigen?.auf ?? 1, 0.001), hinten, flug)), zu = normalize(cameraPosition.sub(m0));
      const quer = ax.sub(zu.mul(dot(ax, zu))), s = length(quer).add(1e-3), laengs = quer.div(s), re = normalize(cross(laengs, zu));
      const dick = R.mul(mix(4.6, 5.8, flug)), lang = mix(dick.mul(0.8), R.mul(4.5).add(U.schweif.mul(1.5)).max(dick.mul(1.15)), s), anker = mix(0.36, 0.2, s);
      const q = vec2(p.x.add(0.5).sub(anker).mul(lang), p.y.mul(dick));    // Bild liegt: x = entlang der Achse
      const flamme = m0.add(laengs.mul(q.x)).add(re.mul(q.y)).add(zu.mul(R.mul(0.6)));
      const glanz = m0.add(kameraHoch().mul(p.y.mul(R.mul(6)))).add(normalize(cross(kameraHoch(), zu)).mul(p.x.mul(R.mul(6)))).add(zu.mul(R));
      return mix(flamme, glanz, kern);
    }
    if (art === 'strahl') {
      const ax = normalize(M.mul(vec4(0, 0, 1, 0)).xyz), mi = m0.add(ax.mul(U.schweif.mul(0.5))), zu = normalize(cameraPosition.sub(mi));
      const quer = ax.sub(zu.mul(dot(ax, zu))), s = length(quer).add(1e-3), re = normalize(cross(ax, zu));
      // von hinten gesehen schmaler am Anfang (Düse), am Ende voll: Trapez statt Rechteck
      const b = R.mul(mix(mix(1.1, 2.6, p.x.add(0.5)), 2.6, smoothstep(0.3, 0.8, s))).mul(lage.z);
      const fl = m0.add(ax.mul(p.x.add(0.5).mul(U.schweif))).add(re.mul(p.y.mul(spiegel).mul(b))).add(zu.mul(0.1));
      return mix(fl, m0.add(kameraHoch().mul(p.y.mul(R.mul(1.1)))).add(normalize(cross(kameraHoch(), zu)).mul(p.x.mul(R.mul(1.1)))).add(zu.mul(0.15)), kern);
    }
    if (art === 'explosion') {
      const S = R.mul(mix(4.1, 3.4, kern)), y = o.luft ? 0.0 : 0.46;
      const m = m0.add(vec3(0, 1, 0).mul(mix(S.mul(y), R.mul(0.55), kern)));
      return tafel(m, steil, vec2(p.x.mul(spiegel), p.y), vec2(S, S), R.mul(0.35));
    }
    const ring = art === 'ring';
    const r = ring ? R.add(lage.w.sub(0.5).mul(U.breite)) : R.mul(0.62);
    const ort = ring ? vec3(cos(lage.x.add(U.saat)).mul(r), 0, sin(lage.x.add(U.saat)).mul(r)) : vec3(lage.x.mul(r), 0, lage.y.mul(r));
    const hoch = H.mul(1.42).mul(lage.z);
    const br = ring ? max(hoch.mul(0.55), R.mul(0.3)).min(hoch.mul(1.0)) : clamp(R.mul(4.6).mul(lage.z), hoch.mul(0.38), hoch.mul(0.95));
    const m = M.mul(vec4(ort, 1)).xyz;
    const fl = tafel(m.add(steil.mul(hoch.mul(0.46))), steil, vec2(p.x.mul(spiegel), p.y), vec2(br, hoch), ring ? float(0) : R.mul(0.5));
    if (ring) return fl;
    return mix(fl, tafel(m0.add(vec3(0, 1, 0).mul(H.mul(0.3))), kameraHoch(), p, vec2(H.mul(1.3).max(R.mul(3)), H.mul(1.3)), R.mul(0.5)), kern);
  })();
  const vTiefe = varying(sichtTiefe(welt)), vKern = varying(kern), vPhase = varying(lage.w);

  const m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true }));
  m.vertexNode = clip(welt);
  m.colorNode = Fn(() => {
    const q = uv(), kraft = U.kraft;
    const bild = art === 'explosion' ? U.alter.mul(n - 1) : U.zeit.mul(U.tempo).mul(24).add(vPhase.mul(n)).add(U.saat.mul(11.3));
    // Öl-Explosion: feine Kruste verzerrt die Ränder und bricht die Glut auf, damit die Tafel aus der Nähe nicht weich wirkt
    const kr = o.oel ? texture(blatt('kruste').t, q.mul(0.62).add(vec2(U.saat.mul(0.37), U.alter.mul(-0.1)))).toVar() : null;
    let s = bildFolge(folge, kr ? q.add(vec2(kr.y, kr.w).sub(0.5).mul(mix(0.045, 0.02, U.alter))) : q, bild);
    // Ränder der Tafel weich: die kräftige Deckung des Rußes zeigte sonst, wo das Bild aufhört
    // Öl brennt nach: die Glut der Folge kühlt in der Simulation schnell ab, brennendes Öl hält sie länger
    if (o.oel) s = vec4(s.x, s.y.mul(smoothstep(0.09, 0.24, U.alter).mul(smoothstep(0.6, 0.34, U.alter)).mul(0.75).add(1)), s.z, s.w).toVar();
    if (eigen) s = oelig(s, eigen.oel).mul(art === 'explosion' ? smoothstep(0, U.alter.mul(0.2).add(0.06), float(1).sub(q.y)).mul(mix(1, smoothstep(0, 0.34, q.y.add(s.x.sub(0.5).mul(0.12))), smoothstep(0.14, 0.42, U.alter))).mul(smoothstep(0, U.alter.mul(0.2).add(0.05), min(q.x, float(1).sub(q.x)))) : art === 'ball' || art === 'strahl' ? smoothstep(0, art === 'ball' ? 0.001 : 0.09, q.x).mul(smoothstep(0, 0.3, float(1).sub(q.x))).mul(smoothstep(0, 0.12, min(q.y, float(1).sub(q.y)))) : smoothstep(0, 0.25, float(1).sub(q.y)).mul(smoothstep(0, 0.12, min(q.x, float(1).sub(q.x)))));
    if (kr) { const frisch = float(1).sub(smoothstep(0.1, 0.4, U.alter)); s = vec4(s.x, s.y.mul(kr.y.mul(1.1).add(0.5)).add(pow(kr.x, 2).mul(s.y).mul(0.6)), s.z.mul(mix(float(1), kr.y.mul(0.8).add(0.6), frisch)), s.w); }
    s = s.toVar();
    // Ruß nur so viel wie verlangt (rauch 0: reine Flamme), die heißen Stellen decken trotzdem
    const heiss = clamp(s.y.mul(1.8), 0, 1), russ = clamp(U.rauch, 0, 1.6);
    const a = min(s.x, heiss.mul(s.x).add(s.x.mul(float(1).sub(heiss)).mul(russ)));
    const anteil = a.div(max(s.x, 1e-3));
    const glut = eigen ? glutHell(s.y, pal, kraft, eigen.stufen) : glutHell(s.y, pal, kraft);
    let rauch = rauchFarbe.mul(UMGEBUNG).mul(s.z.mul(2.4).add(s.x.mul(0.25))).add(vec3(pal[2]).mul(s.w).mul(o.oel ? 0.42 : 0.16).mul(kraft)).mul(anteil);
    // Erkalteter Ruß einer Explosion: tiefschwarz, aber der Himmel streift die Kuppen kühl. Ohne das stand nach dem Feuerball ein
    // flaches schwarzes Loch im Bild, jetzt bleiben die Ballen als Körper lesbar. o.schimmer: wie viel (Schwarzes Feuer der Zauber wenig, es soll schwarz sein)
    if (folge === 'explosion' || o.oel) rauch = rauch.add(vec3(0.037, 0.037, 0.038).mul(o.schimmer ?? 0.3).mul(UMGEBUNG.mul(0.4).add(0.9)).mul(pow(clamp(s.z.div(max(s.x, 0.02)), 0, 1), 3.2)).mul(a).mul(float(1).sub(heiss)));
    // Kern: weiches, helles Leuchten ohne Kante (nur Licht, deckt nichts)
    const r = length(q.sub(0.5)).mul(2), hof = exp(r.mul(r).mul(-7)).sub(0.0009).max(0);
    const kernSt = o.oel ? exp(U.alter.mul(-26)).mul(0.9) : art === 'explosion' ? exp(U.alter.mul(-9)).mul(1.5) : art === 'ball' ? float(0.3) : art === 'strahl' ? float(0.5) : float(0.1).add(sin(U.zeit.mul(9).add(U.saat)).mul(0.015)).add(sin(U.zeit.mul(23.7)).mul(0.01));
    const licht = vec3(pal[2]).add(vec3(pal[3]).mul(pow(hof, 3).mul(1.6))).mul(hof).mul(kernSt).mul(kraft);
    const c = mix(glut.add(rauch), licht, vKern), d = mix(a, float(0), vKern);
    // weich an Boden und Figuren, dicht vor der Kamera ausgeblendet
    const abst = o.tiefe === false ? float(1) : smoothstep(0, max(U.radius.mul(0.7), 0.06).min(0.9), szeneTiefe().sub(vTiefe));
    const f = abst.mul(smoothstep(0.25, 0.9, vTiefe)).mul(U.deck);
    return vec4(c.mul(f), d.mul(f));
  })();
  m.depthTest = o.tiefe === false;
  return { material: m, U, faerben };
}

// Gruppe = Ursprung der Form (Kugelmitte bzw. Fuß); form() setzt die Maße in Metern
export function feuerKoerper(art, o = {}) {
  const { material, U, faerben } = feuerMaterial(art, o);
  const gruppe = new T.Group();
  const mesh = new T.Mesh(geometrie(art), material);
  mesh.frustumCulled = false; mesh.renderOrder = o.renderOrder ?? 20;
  gruppe.add(mesh);
  const K = { gruppe, mesh, U, art, faerben };
  K.form = (f = {}) => { for (const k of ['radius', 'hoehe', 'schweif', 'breite']) if (f[k] !== undefined) U[k].value = f[k]; };
  K.form(o);
  return K;
}
