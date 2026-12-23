// Blitzkugel (Dunkle Blitze): schwarze Rauchkugel, über deren Haut verästelte Entladungen kriechen, darin ein weißglühender Kern.
// Gleiche Schnittstelle wie feuerKoerper (gruppe, mesh, U, form), damit alle Zauber sie statt der Flamme nehmen können.
import * as T from 'drei';
import { blatt, vormult, tafel, kameraHoch, clip, sichtTiefe } from './bilderbuch.js?v=n0.118';
import { szeneTiefe, UMGEBUNG } from './feuer.js?v=n0.118';
import { farbeSetzen } from './elementfarben.js?v=n0.118';
const { Fn, uniform, uv, texture, varying, modelWorldMatrix, vec2, vec3, vec4, float, abs, clamp, mix, max, exp, length, smoothstep, pow, sqrt, sin, cos, normalize } = T.TSL;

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
    // Haut der Kugel: zwei Blitzfiguren laufen gegeneinander über die Halbkugel (stereografisch) und springen alle 0,09 s weiter
    const tief = sqrt(clamp(float(1).sub(r.mul(r)), 0.0, 1)), s = p.div(tief.add(1)), sprung = z.mul(11).floor();
    const lage = (k, dr) => { const w = sprung.mul(2.4).mul(dr).add(z.mul(dr)), c = cos(w), i = sin(w), q = vec2(s.x.mul(c).sub(s.y.mul(i)), s.x.mul(i).add(s.y.mul(c)));
      return texture(FIGUR, q.mul(0.36).add(0.5).add(vec2(sprung.add(k).mod(3), k)).div(vec2(3, 2))); };
    const a1 = lage(0, 1), a2 = lage(1, -0.8), in1 = smoothstep(1.02, 0.94, r);
    const netz = a1.y.add(a2.y.mul(0.7)), hofN = a1.w.add(a2.w.mul(0.7));
    const zuck = sin(z.mul(53)).mul(0.18).add(0.85), kmax = max(U.kern.r, max(U.kern.g, U.kern.b));
    const heiss = vec3(U.kern).mul(0.5).add(kmax.mul(0.34));
    const kern = exp(r.mul(r).mul(-26)).mul(0.8);
    const saum = pow(clamp(r, 0, 1), 5).mul(in1), hof = exp(r.sub(0.9).max(0).mul(-3.2)).mul(smoothstep(RAND, 1.4, r));
    // schwarzer Rauch: dicht an der Haut, außen in Fetzen
    const dicht = clamp(smoothstep(1.9, 0.75, rr).mul(0.92), 0, 0.92).mul(U.rauch.min(1));
    const c = heiss.mul(kern.add(pow(netz, 1.7).mul(in1).mul(0.8))).mul(zuck)
      .add(vec3(U.farbe).mul(hofN.mul(hofN).mul(in1).mul(0.5).add(saum.mul(0.55)).add(hof.mul(0.22).mul(n.w.mul(0.9).add(0.35)))))
      .mul(U.kraft).mul(UMGEBUNG.mul(0.5).add(0.9));
    const f = smoothstep(0, 1, szeneTiefe().sub(vT).div(U.radius.mul(0.6).max(0.03))).mul(smoothstep(0.25, 0.9, vT)).mul(U.deck);
    return vec4(c.mul(f), dicht.mul(f));
  })();
  const gruppe = new T.Group(), mesh = new T.Mesh(GEO, m); mesh.frustumCulled = false; mesh.renderOrder = 28; gruppe.add(mesh);
  const K = { gruppe, mesh, U, art: 'plasma', faerben: E => { farbeSetzen(U.farbe, E.licht); farbeSetzen(U.kern, E.blitzKern); } };
  K.form = (f = {}) => { for (const k of ['radius', 'hoehe', 'schweif', 'breite']) if (f[k] !== undefined) U[k].value = f[k]; };
  return K;
}
