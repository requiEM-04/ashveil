// Blitzkugel (Dunkle Blitze): kleines schwarzes Loch. Der Kern verschluckt alles Licht, darum ein dünner Lichtring und eine schräge Scheibe
// aus stürzendem Licht, außen schwarzer Rauch.
// Gleiche Schnittstelle wie feuerKoerper (gruppe, mesh, U, form), damit alle Zauber sie statt der Flamme nehmen können.
import * as T from 'drei';
import { blatt, vormult, tafel, kameraHoch, clip, sichtTiefe } from './bilderbuch.js?v=n0.127';
import { szeneTiefe, UMGEBUNG } from './feuer.js?v=n0.127';
import { farbeSetzen } from './elementfarben.js?v=n0.127';
const { Fn, uniform, uv, texture, varying, modelWorldMatrix, vec2, vec3, vec4, float, clamp, max, exp, length, smoothstep, sqrt, sin, cos, atan } = T.TSL;

export const PLASMA = { zeit: uniform(0) };
const GEO = new T.PlaneGeometry(1, 1), RAND = 3.1;   // Tafel reicht bis 3,1 Radien (Hof und Rauch)

export function plasmaKoerper(o = {}) {
  const U = { deck: uniform(1), kraft: uniform(1), alter: uniform(0), saat: uniform(0), rauch: uniform(1), tempo: uniform(1), zeit: PLASMA.zeit, radius: uniform(o.radius ?? 0.2), hoehe: uniform(1), schweif: uniform(0), breite: uniform(1), farbe: uniform(new T.Color('#7a2cff')), kern: uniform(new T.Color(2.2, 0.8, 5.6)) };
  const { t: KRUSTE } = blatt('kruste'), { t: FIGUR } = blatt('blitzfigur');
  const m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true })); m.toneMapped = false;
  const mitte = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
  const welt = tafel(mitte, kameraHoch(), uv().sub(0.5), vec2(U.radius.mul(RAND * 2)), U.radius.mul(0.8));
  const vT = varying(sichtTiefe(welt));
  m.vertexNode = clip(welt);
  m.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(RAND * 2), z = U.zeit.mul(U.tempo.mul(0.4).add(0.4)).add(U.saat.mul(3.7));
    const n = texture(KRUSTE, p.mul(0.16).add(vec2(z.mul(0.13), z.mul(-0.09)))), r = length(p), rr = r.add(n.w.sub(0.5).mul(0.7)).add(n.y.sub(0.5).mul(0.35));
    // Schatten des Lochs (r < 0,8) deckt voll, dicht darum der Lichtring. Schwach zucken zwei Blitzfiguren über die Haut (alle 0,09 s neu)
    const tief = sqrt(clamp(float(1).sub(r.mul(r)), 0.0, 1)), s = p.div(tief.add(1)), sprung = z.mul(11).floor(), quad = v => v.mul(v);
    const c1 = cos(sprung.mul(2.4)), i1 = sin(sprung.mul(2.4)), q = vec2(s.x.mul(c1).sub(s.y.mul(i1)), s.x.mul(i1).add(s.y.mul(c1)));
    const netz = texture(FIGUR, q.mul(0.36).add(0.5).add(vec2(sprung.mod(3), 0)).div(vec2(3, 2))).y.mul(smoothstep(1.0, 0.7, r));
    // Scheibe aus stürzendem Licht: schräg gelegt, vorn läuft sie über das Loch, hinten verschwindet sie dahinter; eine Seite ist heller (sie kommt auf uns zu)
    const w = sin(U.saat.mul(9)).mul(0.5), cw = cos(w), sw = sin(w), d = vec2(p.x.mul(cw).sub(p.y.mul(sw)), p.x.mul(sw).add(p.y.mul(cw)).mul(4.2)), re = length(d), wi = atan(d.y, d.x).div(6.2832);
    const faser = texture(KRUSTE, vec2(wi.mul(3).add(re.mul(0.35)).sub(z.mul(0.8)), re.mul(0.22))).level(1);
    const vorn = max(smoothstep(0.1, -0.1, d.y), smoothstep(0.8, 0.9, r)), scheibe = smoothstep(0.95, 1.2, re).mul(smoothstep(2.7, 1.1, re)).mul(faser.w.mul(1.5).add(faser.x.mul(0.8)).sub(0.25).max(0)).mul(vorn).mul(d.x.div(re.add(0.1)).mul(0.65).add(0.85));
    const zuck = sin(z.mul(53)).mul(0.12).add(0.9), kmax = max(U.kern.r, max(U.kern.g, U.kern.b)), heiss = vec3(U.kern).mul(0.5).add(kmax.mul(0.3));
    const ring = exp(quad(r.sub(0.86)).mul(-700)).mul(0.95).add(exp(quad(r.sub(0.92)).mul(-60)).mul(0.12)).mul(n.w.mul(0.7).add(0.6));
    const hof = exp(r.sub(0.8).max(0).mul(-3.4)).mul(smoothstep(RAND, 1.4, r)).mul(smoothstep(0.78, 0.95, r));
    // Loch ganz dicht, außen schwarzer Rauch in Fetzen
    const dicht = max(smoothstep(0.88, 0.8, r).mul(0.985), clamp(smoothstep(1.9, 0.75, rr).mul(0.85), 0, 0.85).mul(U.rauch.min(1)));
    const c = heiss.mul(ring.add(scheibe.mul(0.3))).mul(zuck)
      .add(vec3(U.farbe).mul(hof.mul(0.3).mul(n.w.mul(0.9).add(0.35)).add(scheibe.mul(0.6)).add(netz.mul(0.06))))
      .mul(U.kraft).mul(UMGEBUNG.mul(0.5).add(0.9));
    const f = smoothstep(0, 1, szeneTiefe().sub(vT).div(U.radius.mul(0.6).max(0.03))).mul(smoothstep(0.25, 0.9, vT)).mul(U.deck);
    return vec4(c.mul(f), dicht.mul(f));
  })();
  const gruppe = new T.Group(), mesh = new T.Mesh(GEO, m); mesh.frustumCulled = false; mesh.renderOrder = 28; gruppe.add(mesh);
  const K = { gruppe, mesh, U, art: 'plasma', faerben: E => { farbeSetzen(U.farbe, E.licht); farbeSetzen(U.kern, E.blitzKern); } };
  K.form = (f = {}) => { for (const k of ['radius', 'hoehe', 'schweif', 'breite']) if (f[k] !== undefined) U[k].value = f[k]; };
  return K;
}
