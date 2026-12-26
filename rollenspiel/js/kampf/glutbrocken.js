// Glutbrocken (Konzepttafel E1): der Feuerball als schwarzer Stein mit glühenden Rissen, der sich dreht.
// Beim Einschlag zerbricht er in glühende Splitter, die abkühlen, liegen bleiben und einsinken.
// Ein InstancedMesh, ein Shader (beim Start gebaut). Glut je Teil über das Attribut „glut“, Farbe aus seinem Element (elementfarben.js).
import * as T from 'drei';
import { plaetze, platzMachen, auslauf } from './bilderbuch.js?v=n0.132';
import { rauschTextur } from './feuer.js?v=n0.132';
import { felsForm } from './erde.js?v=n0.132';
import { zuf, zw } from './teilchen.js?v=n0.132';
import { JETZT, elementFarbe } from './elementfarben.js?v=n0.132';
const { float, vec3, mix, smoothstep, abs, max, texture3D, attribute, positionGeometry, time } = T.TSL;

const HELL = 5;

function brockenMaterial() {
  const m = new T.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.8 });
  const TEX = rauschTextur(), gl = attribute('glut', 'float'), sa = attribute('saat', 'float');
  const q = positionGeometry.add(vec3(sa.mul(1.3), sa.mul(0.7), sa.mul(2.1)));
  const a = texture3D(TEX, q.mul(0.42)).r, b = texture3D(TEX, q.mul(1.05).add(vec3(2.3, 1.1, 0.7))).r, korn = texture3D(TEX, q.mul(2.4)).g;
  // Risse: Kämme im Rauschen, grob + fein; dazwischen Basalt, in Mulden ein Hauch Glut
  const riss = max(float(1).sub(smoothstep(0.0, 0.03, abs(a.sub(0.5)))), float(1).sub(smoothstep(0.0, 0.016, abs(b.sub(0.5)))).mul(0.55));
  const flack = texture3D(TEX, q.mul(0.8).add(vec3(time.mul(0.9), 0, 0))).g;
  m.colorNode = mix(vec3(0.016, 0.012, 0.011), vec3(0.055, 0.042, 0.036), korn);
  m.emissiveNode = elementFarbe(attribute('nr', 'float'), 'koerperGlut').xyz.mul(riss.mul(flack.mul(1.2).add(0.5)).add(smoothstep(0.5, 0.2, korn).mul(0.05))).mul(HELL).mul(gl);
  return m;
}

export class GlutBrocken {
  constructor(szene, n = 10, o = {}) {
    this.n = n; this.liste = []; n = plaetze(n);
    const g = felsForm('brocken', o.saat ?? 4.2);
    this.glutA = new T.InstancedBufferAttribute(new Float32Array(n), 1); this.glutA.setUsage(T.DynamicDrawUsage);
    this.saatA = new T.InstancedBufferAttribute(new Float32Array(n), 1); this.saatA.setUsage(T.DynamicDrawUsage);
    this.nrA = new T.InstancedBufferAttribute(new Float32Array(n), 1); this.nrA.setUsage(T.DynamicDrawUsage);
    g.setAttribute('glut', this.glutA); g.setAttribute('saat', this.saatA); g.setAttribute('nr', this.nrA);
    this.mesh = new T.InstancedMesh(g, brockenMaterial(), n); this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.castShadow = true; this.mesh.receiveShadow = false;
    szene.add(this.mesh);
    this._m = new T.Matrix4(); this._d = new T.Quaternion(); this._a = new T.Vector3(); this._p = new T.Vector3(); this._s = new T.Vector3();
  }
  // o: p, groesse, glut (0..1.5), halt (Lage setzt der Aufrufer: s.p, s.groesse, s.glut), v, w, leben, abkuehlen (1/s), sinken, boden (y)
  setzen(o) {
    platzMachen(this);
    const s = { p: o.p.clone(), v: (o.v ?? new T.Vector3()).clone(), w: (o.w ?? new T.Vector3(zw(-7, 7), zw(-7, 7), zw(-7, 7))).clone(),
      q: new T.Quaternion().setFromEuler(new T.Euler(zuf() * 6.28, zuf() * 6.28, zuf() * 6.28)), groesse: o.groesse ?? 0.2, glut: o.glut ?? 1, glut0: o.glut ?? 1,
      halt: !!o.halt, boden: o.boden ?? 0, t: 0, leben: o.leben ?? 3, abkuehlen: o.abkuehlen ?? 1.1, sinken: o.sinken ?? 0.6, saat: zuf() * 9, nr: JETZT.nr, liegt: false, form: o.form ?? [1, zw(0.7, 0.9), zw(0.8, 1)] };
    this.liste.push(s); return s;
  }
  gib(s) { s.t = s.leben; }
  schritt(dt) {
    for (const s of this.liste) {
      s.t += dt; auslauf(s, dt);
      if (!s.halt && dt > 0) {
        s.v.y -= 9.8 * dt; s.p.addScaledVector(s.v, dt);
        const boden = s.boden + s.groesse * 0.7;   // Bodenhöhe unter dem Splitter (Spiel: Gelände, nicht 0)
        if (s.p.y < boden) { s.p.y = boden; if (s.v.y < -1.5) { s.v.y *= -0.25; s.v.x *= 0.6; s.v.z *= 0.6; s.w.multiplyScalar(0.5); } else { s.v.set(0, 0, 0); s.w.multiplyScalar(Math.exp(-8 * dt)); s.liegt = true; } }
        s.glut = s.glut0 * Math.exp(-s.abkuehlen * s.t);
      }
      const wl = s.w.length();
      if (wl > 1e-4 && dt > 0) { this._d.setFromAxisAngle(this._a.copy(s.w).divideScalar(wl), wl * dt); s.q.premultiply(this._d); }
    }
    this.liste = this.liste.filter(s => s.t < s.leben);
    let i = 0;
    for (const s of this.liste) {
      const p = this._p.copy(s.p), ab = s.leben - s.sinken;
      if (!s.halt && s.t > ab) p.y -= s.groesse * 1.8 * Math.min(1, (s.t - ab) / s.sinken);
      this._s.set(s.form[0], s.form[1], s.form[2]).multiplyScalar(s.groesse * (s._aus ?? 1));
      this._m.compose(p, s.q, this._s); this.mesh.setMatrixAt(i, this._m);
      this.glutA.setX(i, s.glut); this.saatA.setX(i, s.saat); this.nrA.setX(i, s.nr); i++;
    }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true; this.glutA.needsUpdate = true; this.saatA.needsUpdate = this.nrA.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
  vorwaermen() { this.setzen({ p: new T.Vector3(0, -40, 0), leben: 0.5, halt: true }); this.schritt(0.001); }
}
