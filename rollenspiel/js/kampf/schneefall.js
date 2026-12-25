// Schneefall (Region 3, regionen.js stimmung.schneefall): Flocken in einem Kasten um die Kamera, alles rechnet die Grafikkarte, ein Netz, ein Aufruf.
//   menge  0 … 1  wie viele Flocken fallen     wind  Richtung und Tempo in m/s (THREE.Vector3)
import * as T from 'drei';
import { LUFT } from '../himmel.js?v=n0.128';

const KASTEN = [34, 15, 34];

export class Schneefall {
  constructor(gruppe, { leicht = false, menge = 0.5, wind = [0.7, 0, 0.9] } = {}) {
    const { attribute, positionGeometry, uniform, vec3, float, fract, sin, cameraPosition, length, max, smoothstep, normalize, cross, varying } = T.TSL;
    this.wind = new T.Vector3(...wind); this.menge = menge;
    const U = this.U = { zeit: uniform(0), weg: uniform(new T.Vector3()), menge: uniform(menge), farbe: uniform(new T.Color()) };
    const n = leicht ? 700 : 1900, p = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = p.index; g.setAttribute('position', p.attributes.position); g.instanceCount = n;
    let s0 = 4711; const zuf = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647, a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = zuf();
    g.setAttribute('saat', new T.InstancedBufferAttribute(a, 4));
    const s = attribute('saat', 'vec4'), B = vec3(...KASTEN), t = U.zeit;
    // jede Flocke sinkt verschieden schnell und schaukelt; was unten oder hinten hinausfällt, kommt gegenüber wieder herein
    const schaukeln = vec3(sin(t.mul(s.w.add(0.6)).add(s.x.mul(50))), sin(t.mul(1.3).add(s.z.mul(40))).mul(0.3), sin(t.mul(s.w.mul(0.7).add(0.5)).add(s.y.mul(60)))).mul(0.32);
    const ort = s.xyz.mul(B).add(U.weg.mul(s.w.mul(0.45).add(0.75))).add(schaukeln), rel = fract(ort.sub(cameraPosition).div(B)).sub(0.5).mul(B).toVar(), d = max(length(rel), 0.01);
    const zu = rel.div(d), re = normalize(cross(vec3(0, 1, 0), zu)), ho = cross(zu, re), gr = max(s.z.mul(0.016).add(0.014), d.mul(0.0017));   // fern nie unter einem Bildpunkt
    const m = new T.MeshBasicNodeMaterial({ name: 'schneefall', transparent: true, depthWrite: false, fog: false, side: T.DoubleSide });
    m.positionNode = cameraPosition.add(rel).add(re.mul(positionGeometry.x.mul(gr))).add(ho.mul(positionGeometry.y.mul(gr)));
    const da = varying(smoothstep(fract(s.w.mul(7.3)), fract(s.w.mul(7.3)).add(0.02), U.menge).mul(smoothstep(0.7, 2.2, d)).mul(smoothstep(16.5, 9, d)).mul(s.x.mul(0.4).add(0.6)));
    m.colorNode = U.farbe; m.opacityNode = da.mul(smoothstep(0.5, 0.12, length(positionGeometry.xy))).mul(float(0.9));
    const o = this.netz = new T.Mesh(g, m); o.name = 'schneefall'; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 25; gruppe.add(o);
  }
  bild(dt, drinnen = false) {
    const U = this.U; U.zeit.value += dt; U.weg.value.x += this.wind.x * dt; U.weg.value.y -= 1.05 * dt; U.weg.value.z += this.wind.z * dt;
    U.menge.value += ((drinnen ? 0 : this.menge) - U.menge.value) * Math.min(1, dt * 2); this.netz.visible = U.menge.value > 0.01;
    // Flocken sind so hell wie die Luft ringsum, nachts etwas heller, damit man sie sieht
    U.farbe.value.copy(LUFT.horizont.value).multiplyScalar(1.9).lerp(LUFT.schein.value, 0.25);
  }
}
