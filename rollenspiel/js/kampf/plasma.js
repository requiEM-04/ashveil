// Blitz aus Glas in klein (Dunkle Blitze, in der Hand und als Marke): ein Stern aus Splittern um einen hellen Kern. Er dreht sich nicht,
// er springt ein paar Mal je Sekunde in eine neue Gestalt.
// Gleiche Schnittstelle wie feuerKoerper (gruppe, mesh, U, form), damit alle Zauber sie statt der Flamme nehmen können.
import * as T from 'drei';
import { blatt, vormult, tafel, kameraHoch, clip, sichtTiefe } from './bilderbuch.js?v=n0.131';
import { szeneTiefe, UMGEBUNG } from './feuer.js?v=n0.131';
import { farbeSetzen } from './elementfarben.js?v=n0.131';
const { Fn, uniform, uv, texture, varying, modelWorldMatrix, vec2, vec3, vec4, float, max, min, abs, exp, length, smoothstep, sin, cos, atan } = T.TSL;

export const PLASMA = { zeit: uniform(0) };
const GEO = new T.PlaneGeometry(1, 1), RAND = 3.1;   // Tafel reicht bis 3,1 Radien (Splitter und Hof)

export function plasmaKoerper(o = {}) {
  const U = { deck: uniform(1), kraft: uniform(1), alter: uniform(0), saat: uniform(0), rauch: uniform(1), tempo: uniform(1), zeit: PLASMA.zeit, radius: uniform(o.radius ?? 0.2), hoehe: uniform(1), schweif: uniform(0), breite: uniform(1), farbe: uniform(new T.Color('#7a2cff')), kern: uniform(new T.Color(2.2, 0.8, 5.6)) };
  const { t: KRUSTE } = blatt('kruste');
  const m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true })); m.toneMapped = false;
  const mitte = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
  const welt = tafel(mitte, kameraHoch(), uv().sub(0.5), vec2(U.radius.mul(RAND * 2)), U.radius.mul(0.8));
  const vT = varying(sichtTiefe(welt));
  m.vertexNode = clip(welt);
  // Kranz aus n Splittern: je Fach ein schmaler Drachen vom Kern nach außen, dick bei einem Viertel, spitz am Ende.
  // Gibt innen (> 0 im Glas), Seite der Kante (−1..1) und Lage auf dem Splitter (0 Kern, 1 Spitze) zurück
  const zufall = x => sin(x.mul(127.1)).mul(43.7).fract();
  const kranz = (p, r, n, saat, lang, breit) => {
    const w = atan(p.y, p.x).div(6.2832).add(zufall(saat)).fract().mul(n), k = w.floor(), h = zufall(k.add(saat.mul(3.1))), h2 = zufall(k.mul(1.7).add(saat).add(0.3)), dw = w.sub(k).sub(0.5).add(h2.sub(0.5).mul(0.35)).mul(6.2832 / n);
    const a = r.mul(cos(dw)), b = r.mul(sin(dw)), l = h.mul(0.7).add(0.5).mul(lang), u = a.div(l), dick = min(u.div(0.26), float(1).sub(u).div(0.74)).max(0).mul(h2.mul(0.5).add(0.65)).mul(breit);
    return { innen: dick.sub(abs(b)), seite: b.div(dick.max(0.01)), u };
  };
  m.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(RAND * 2), z = U.zeit.mul(U.tempo.mul(0.4).add(0.4)).add(U.saat.mul(3.7)), sprung = z.mul(6).floor().mod(61), r = length(p), n = texture(KRUSTE, p.mul(0.3).add(vec2(sprung.mul(0.37), z.mul(0.2))));
    const A = kranz(p, r, 6, sprung.add(1.3), 2.35, 0.36), B = kranz(p, r, 7, sprung.add(7.9), 1.6, 0.3), ka = smoothstep(0.0, 0.035, A.innen), kb = smoothstep(0.0, 0.035, B.innen).mul(float(1).sub(ka));
    // jede Seite der Kante anders hell, am Rand eine feine Linie, innen läuft der Blitz durchs Glas
    const glas = (K, st) => smoothstep(-0.15, 0.15, K.seite).mul(0.55).add(0.2).add(exp(K.innen.mul(-26)).mul(0.5)).add(smoothstep(0.35, 0.8, n.w).mul(0.5)).mul(float(1.15).sub(K.u.mul(0.6))).mul(st);
    const hell = ka.mul(glas(A, 1)).add(kb.mul(glas(B, 0.6))), kern = exp(r.mul(r).mul(-5)), hof = exp(r.mul(-1.9)).mul(smoothstep(RAND, 1.2, r));
    const kmax = max(U.kern.r, max(U.kern.g, U.kern.b)), heiss = vec3(U.kern).mul(0.5).add(kmax.mul(0.3)), c = vec3(U.farbe).mul(hell.mul(1.1).add(hof.mul(0.22))).add(heiss.mul(kern.mul(0.55).add(hell.mul(hell).mul(0.16)))).mul(U.kraft).mul(UMGEBUNG.mul(0.5).add(0.9));
    const f = smoothstep(0, 1, szeneTiefe().sub(vT).div(U.radius.mul(0.6).max(0.03))).mul(smoothstep(0.25, 0.9, vT)).mul(U.deck);
    return vec4(c.mul(f), max(ka, kb).mul(0.93).max(kern.mul(0.6)).mul(f));
  })();
  const gruppe = new T.Group(), mesh = new T.Mesh(GEO, m); mesh.frustumCulled = false; mesh.renderOrder = 28; gruppe.add(mesh);
  const K = { gruppe, mesh, U, art: 'plasma', faerben: E => { farbeSetzen(U.farbe, E.licht); farbeSetzen(U.kern, E.blitzKern); } };
  K.form = (f = {}) => { for (const k of ['radius', 'hoehe', 'schweif', 'breite']) if (f[k] !== undefined) U[k].value = f[k]; };
  return K;
}
