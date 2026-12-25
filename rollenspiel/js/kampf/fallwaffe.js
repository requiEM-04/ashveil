// Waffe fällt beim Tod aus der Hand: löst sich kurz nach dem Treffer mit dem Schwung der Hand, schlägt mit einem Ende auf, kippt um und
// bleibt flach liegen. Gerechnet als Stab aus zwei Punkten (Enden) mit festem Abstand; nur Bild, keine Kollision.
// Beim Wecken oder Schlafen kommt sie mit zurueck() wieder an ihren Halter.
import * as T from 'drei';
import { R, NUR_WELT } from '../physik.js?v=n0.130';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const SCHWERE = 13, TAKT = 1 / 120, DICKE = 0.025;
// Enden im Maß der Datei; flach: diese Achse zeigt liegend nach oben (Klinge liegt auf der Fläche), null = rund
export const ENDEN = {
  schwert: { a: V(0, 0, -0.06), b: V(0, 0, 0.885), flach: V(1, 0, 0) },
  pistole: { a: V(0, -0.08, -0.04), b: V(0, 0, 0.3), flach: V(1, 0, 0) },
};

export class FallWaffe {
  // w: Eintrag aus held.waffen { obj, halter }; fuss: Höhe der Füße; nach: s bis die Hand sie loslässt; wurf: Schwung zur Seite (m/s), damit er nicht auf sie fällt
  constructor(szene, w, welt, enden, { fuss = 0, nach = 0.18, tempo = 4, wurf = null } = {}) {
    Object.assign(this, { szene, w, welt, enden, fuss, nach, tempo, wurf, t: 0, los: false, ruht: false, rest: 0, gesunken: 0 });
    this.A = V(); this.B = V(); this.pa = V(); this.pb = V(); this.va = V(); this.vb = V(); this.boden = [0, 0]; this.bodenT = 0;
    const o = w.obj; this.heim = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), eltern: o.parent };
    this.lage(this.pa, this.pb);
  }
  lage(a, b) { const o = this.w.obj; o.updateWorldMatrix(true, false); a.copy(this.enden.a).applyMatrix4(o.matrixWorld); b.copy(this.enden.b).applyMatrix4(o.matrixWorld); }
  // Boden unter p, gesucht von knapp über der Fußhöhe des Toten; steht dort etwas im Weg (Held, Mauer), gilt seine Fußhöhe
  bodenBei(p) {
    const oben = this.fuss + 0.9, h = this.welt?.castRay(new R.Ray({ x: p.x, y: oben, z: p.z }, { x: 0, y: -1, z: 0 }), 6, true, undefined, NUR_WELT);
    return (h ? h.timeOfImpact < 0.35 ? this.fuss : oben - h.timeOfImpact : -99) + DICKE;
  }
  // sinken: m/s, mit denen der Tote gerade versinkt (die Waffe geht mit)
  bild(dt, sinken = 0) {
    if (!(dt > 0) || this.fort) return;
    this.t += dt;
    if (!this.los) {
      this.lage(this.A, this.B);
      this.va.lerp(this.A.clone().sub(this.pa).divideScalar(dt), 0.5); this.vb.lerp(this.B.clone().sub(this.pb).divideScalar(dt), 0.5);
      this.pa.copy(this.A); this.pb.copy(this.B);
      if (this.t >= this.nach) this.loesen();
      return;
    }
    const o = this.w.obj;
    if (sinken) { this.gesunken += sinken * dt; o.position.y -= sinken * dt; return; }
    if (this.ruht) return;
    if ((this.bodenT -= dt) <= 0) { this.bodenT = 0.1; this.boden = [this.bodenBei(this.A), this.bodenBei(this.B)]; }
    this.rest = Math.min(0.1, this.rest + dt);
    let auf = 0;
    for (; this.rest >= TAKT; this.rest -= TAKT) auf = this.schritt();
    this.zeigen(dt, auf);
    if (auf === 2 && this.va.lengthSq() + this.vb.lengthSq() < 0.004) { this.still = (this.still || 0) + dt; if (this.still > 0.35) this.ruht = true; } else this.still = 0;
  }
  loesen() {
    this.los = true;
    this.va.clampLength(0, this.tempo); this.vb.clampLength(0, this.tempo * 1.4); this.va.y = Math.min(this.va.y, 0.8); this.vb.y = Math.min(this.vb.y, 1.2);   // fällt, fliegt nicht hoch
    if (this.wurf) { this.va.multiplyScalar(0.4).add(this.wurf); this.vb.multiplyScalar(0.4).addScaledVector(this.wurf, 1.25); }
    this.lang = this.A.distanceTo(this.B); this.d = this.B.clone().sub(this.A).normalize();
    this.szene.attach(this.w.obj);
    this.q = this.w.obj.quaternion.clone();
  }
  schritt() {
    let auf = 0;
    const paar = [[this.A, this.va, 0], [this.B, this.vb, 1]], vor = paar.map(([p]) => p.clone());
    for (const [p, v, i] of paar) { v.y -= SCHWERE * TAKT; p.addScaledVector(v, TAKT); if (p.y < this.boden[i]) p.y = this.boden[i]; }
    for (let k = 0; k < 3; k++) {   // Abstand der Enden halten, nicht in den Boden
      const r = this.B.clone().sub(this.A), l = r.length() || 1e-6, f = (l - this.lang) / l / 2;
      this.A.addScaledVector(r, f); this.B.addScaledVector(r, -f);
      for (const [p, , i] of paar) if (p.y < this.boden[i]) p.y = this.boden[i];
    }
    paar.forEach(([p, v, i], k) => {
      const vy = v.y; v.copy(p).sub(vor[k]).divideScalar(TAKT);
      if (p.y <= this.boden[i] + 0.004) {
        auf++;
        if (vy < -1.2 && v.y > vy * 0.5) v.y = Math.max(v.y, -vy * 0.22);   // springt leicht ab
        v.x *= 0.93; v.z *= 0.93;                                           // Reibung
      }
    });
    return auf;
  }
  zeigen(dt, auf) {
    const o = this.w.obj, d = this.B.clone().sub(this.A).normalize();
    this.q.premultiply(new T.Quaternion().setFromUnitVectors(this.d, d)); this.d = d;
    if (auf && this.enden.flach) {   // rollt auf die flache Seite
      const f = this.enden.flach.clone().applyQuaternion(this.q), u = V(0, 1, 0).addScaledVector(d, -d.y);
      if (u.lengthSq() > 0.05) {
        u.normalize(); if (f.dot(u) < 0) u.negate();
        const w = Math.atan2(f.clone().cross(u).dot(d), f.dot(u));
        this.q.premultiply(new T.Quaternion().setFromAxisAngle(d, w * Math.min(1, dt * 9)));
      }
    }
    o.quaternion.copy(this.q);
    o.position.copy(this.A).sub(this.enden.a.clone().multiply(o.scale).applyQuaternion(this.q));
  }
  zurueck() {
    if (this.fort) return;
    this.fort = true;
    const o = this.w.obj, h = this.heim;
    if (o.parent !== h.eltern) h.eltern.add(o);
    o.position.copy(h.p); o.quaternion.copy(h.q); o.scale.copy(h.s);
  }
}
