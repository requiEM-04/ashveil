// Lichtstreifen in engen Schluchten (marker.strahlen: [{ p: [x, y, z] am Boden, r: Umkreis, n: Streifen, lang }]): durch Risse im Fels fällt Licht in den
// Schatten, der Staub darin leuchtet, am Boden liegt ein heller Fleck. Die Streifen stehen steil und drehen sich mit der Sonne; in der Dämmerung gehen
// sie aus. Alle zusammen ein Zeichenaufruf, die Flächen drehen sich im Shader zur Kamera.
import * as T from 'drei';
import { LUFT, GEGENLICHT } from './himmel.js?v=n0.128';
import { rauschTextur } from './rauschen.js?v=n0.128';

const zufall = n => { const s = Math.sin(n * 91.7 + 4.3) * 43758.5453; return s - Math.floor(s); };
const NEIGUNG = 0.45;   // so weit legt sich ein Streifen auf 1 m Höhe zur Seite

export class Lichtstreifen {
  constructor(gruppe, M, hoehe) {
    const ecke = [], ort = [], mass = [], ix = []; let k = 0;
    const flaeche = (p, b, l, saat) => { for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { ecke.push(u, v); ort.push(...p); mass.push(b, l, saat); } const a = 4 * k++; ix.push(a, a + 1, a + 2, a, a + 2, a + 3); };
    M.forEach((s, j) => { for (let i = 0; i < (s.n ?? 4); i++) { const q = j * 7 + i, w = zufall(q) * 6.283, r = (s.r ?? 1.6) * Math.sqrt(zufall(q + 0.3)), b = 0.5 + 1.5 * zufall(q + 0.6) ** 1.5, x = s.p[0] + Math.cos(w) * r, z = s.p[2] + Math.sin(w) * r, p = [x, hoehe(x, z), z];
      flaeche(p, b, (s.lang ?? 14) * (0.8 + 0.4 * zufall(q + 0.9)), zufall(q + 0.2) * 9); flaeche([p[0], p[1] + 0.07, p[2]], b * 1.5, 0, zufall(q + 0.7) * 9); } });   // lang 0: der Fleck am Boden
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ort, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(ecke, 2)); g.setAttribute('mass', new T.Float32BufferAttribute(mass, 3)); g.setIndex(ix);
    const { attribute, uv, uniform, texture, vec2, vec3, float, smoothstep, normalize, cross, cameraPosition, positionWorld, positionLocal, length, varying, select, clamp } = T.TSL; this.U = { stark: uniform(0), zeit: uniform(0), auf: uniform(new T.Vector3(0, 1, 0)) };
    const m = new T.MeshBasicNodeMaterial({ name: 'lichtstreifen', transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }), q = uv(), ms = attribute('mass', 'vec3'), saat = varying(ms.z), strahl = varying(select(ms.y.greaterThan(0), float(1), float(0))), auf = this.U.auf;
    const seite = normalize(cross(auf, cameraPosition.sub(positionLocal))), steht = positionLocal.add(auf.mul(q.y.mul(ms.y))).add(seite.mul(q.x.mul(ms.x).mul(q.y.mul(-0.35).add(0.62)))), liegt = positionLocal.add(vec3(q.x.mul(ms.x), 0, q.y.mul(2).sub(1).mul(ms.x)));
    m.positionNode = select(ms.y.greaterThan(0), steht, liegt);
    const faser = texture(rauschTextur(), vec2(q.x.mul(0.13).add(saat), q.y.mul(0.04).add(this.U.zeit.mul(0.003)))).r, staub = texture(rauschTextur(), vec2(q.x.mul(0.25).sub(this.U.zeit.mul(0.006)), q.y.mul(0.8).add(saat).add(this.U.zeit.mul(0.01)))).b;
    const rand = float(1).sub(q.x.mul(q.x)), bahn = rand.mul(rand).mul(rand).mul(smoothstep(1.0, 0.2, q.y)).mul(smoothstep(0.0, 0.12, q.y).mul(0.6).add(0.4)).mul(q.y.mul(-0.45).add(1)).mul(smoothstep(0.25, 0.75, faser).mul(0.55).add(0.45)).mul(staub.mul(0.8).add(0.5)).mul(smoothstep(1.0, 5.0, length(positionWorld.sub(cameraPosition))));
    const y = q.y.mul(2).sub(1), fern = clamp(float(1).sub(length(vec2(q.x, y))).add(faser.sub(0.5).mul(0.25)), 0, 1), fleck = fern.mul(fern).mul(1.1);
    m.colorNode = vec3(GEGENLICHT).mul(vec3(1, 0.86, 0.66)).mul(select(strahl.greaterThan(0.5), bahn, fleck)).mul(this.U.stark); m.opacityNode = float(1);
    const o = this.netz = new T.Mesh(g, m); o.name = 'lichtstreifen'; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.renderOrder = 5; gruppe.add(o);
  }
  bild(dt) {
    const r = LUFT.gestirn.value, tag = (1 - LUFT.mond.value) * Math.min(1, Math.max(0, (r.y - 0.2) * 5)); this.U.zeit.value += dt; this.U.stark.value = 0.06 * tag; this.netz.visible = tag > 0.02;
    const l = Math.hypot(r.x, r.z) || 1; this.U.auf.value.set(r.x / l * NEIGUNG, 1, r.z / l * NEIGUNG).normalize();
  }
}
