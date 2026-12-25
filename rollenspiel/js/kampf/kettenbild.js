// Kette und Seil: Punkte mit fester Länge dazwischen (Verlet), sie hängen, schleifen über den Boden und lassen sich beim Schlag auf eine Linie ziehen.
//   Kette:  abwechselnd gedrehte Glieder als eine Instanz, am Ende der abgerissene Mauerring
//   Seil:   dünne Stücke als eine Instanz, zwischen zwei Punkten, mit Durchhang
import * as T from 'drei';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Z = V(0, 0, 1), _m = new T.Matrix4(), _q = new T.Quaternion(), _r = new T.Quaternion(), _d = V(), _e = V(1, 1, 1), _p = V();
const netz = o => { let m = null; o?.traverse(q => { if (q.isMesh) m ||= q; }); return m; };

export class Kette {
  constructor(szene, glied, gewicht, { n = 26, lang = 0.115, gr = 1 } = {}) {
    const g = netz(glied); this.n = n; this.lang = lang * gr; this.gr = gr; this.p = Array.from({ length: n + 1 }, () => V()); this.alt = this.p.map(() => V()); this.neu = true; this.rest = 0;
    this.im = new T.InstancedMesh(g.geometry, g.material, n); this.im.frustumCulled = false; this.im.castShadow = true; this.im.receiveShadow = true; this.im.visible = false;
    this.ende = gewicht; if (gewicht) { gewicht.visible = false; gewicht.scale.setScalar(gr); szene.add(gewicht); } szene.add(this.im);
  }
  zeigen(an) { if (this.im.visible === an) return; this.im.visible = an; if (this.ende) this.ende.visible = an; if (an) this.neu = true; }
  get spitze() { return this.p[this.n]; }
  // hand: oberes Ende; zug: { p, k } zieht die ganze Kette auf die Linie von der Hand nach p (k 0…1 je Schritt); boden(x, z) oder Zahl
  schritt(dt, hand, boden, zug = null) {
    const P = this.p, A = this.alt, n = this.n, l = this.lang, y0 = typeof boden === 'number' ? boden : null;
    if (this.neu || P[0].distanceToSquared(hand) > 9) { this.neu = false; P.forEach((q, i) => { q.set(hand.x + 0.02 * i, Math.max(hand.y - i * l, y0 ?? hand.y - 1), hand.z + 0.05 * i); A[i].copy(q); }); }
    this.rest = Math.min(0.05, this.rest + dt);
    while (this.rest >= 1 / 60) {
      this.rest -= 1 / 60; P[0].copy(hand);
      for (let i = 1; i <= n; i++) {
        const q = P[i], a = A[i], x = q.x, y = q.y, z = q.z, f = q.y <= (y0 ?? -99) + 0.03 ? 0.80 : 0.985; q.x += (x - a.x) * f; q.y += (y - a.y) * f - 9.81 / 3600; q.z += (z - a.z) * f; a.set(x, y, z);
        if (zug) { _p.copy(hand).lerp(zug.p, i / n); q.lerp(_p, zug.k * (0.3 + 0.7 * i / n)); }
      }
      for (let k = 0; k < 7; k++) for (let i = 0; i < n; i++) {
        const a = P[i], b = P[i + 1]; _d.subVectors(b, a); const s = _d.length() || 1e-4, e = (s - l) / s; if (zug && s < l * 1.5 && e > 0) continue;   // beim Schlag darf sie sich einen Augenblick strecken
        if (i) { a.addScaledVector(_d, e * 0.5); b.addScaledVector(_d, -e * 0.5); } else b.addScaledVector(_d, -e);
      }
      if (y0 != null) for (let i = 1; i <= n; i++) if (P[i].y < y0 + 0.02) P[i].y = y0 + 0.02;
    }
    P[0].copy(hand); this.stellen();
  }
  stellen() {
    for (let i = 0; i < this.n; i++) {
      const a = this.p[i], b = this.p[i + 1]; _d.subVectors(b, a); const s = _d.length() || 1e-4; _q.setFromUnitVectors(Z, _d.divideScalar(s)); if (i % 2) _q.multiply(_r.setFromAxisAngle(Z, Math.PI / 2));
      this.im.setMatrixAt(i, _m.compose(_p.addVectors(a, b).multiplyScalar(0.5), _q, _e.set(this.gr, this.gr, this.gr * Math.max(1, s / this.lang))));
    }
    this.im.instanceMatrix.needsUpdate = true;
    if (this.ende) { this.ende.position.copy(this.spitze); this.ende.quaternion.setFromUnitVectors(Z, _d); }
  }
  weg() { this.im.removeFromParent(); this.ende?.removeFromParent(); this.im.dispose(); }
}

export class Seil {
  constructor(szene, n = 16, farbe = '#6b5a43', dick = 1) {
    this.n = n; this.im = new T.InstancedMesh(new T.CylinderGeometry(0.014 * dick, 0.014 * dick, 1, 5).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: farbe, roughness: 0.95 }), n); this.im.frustumCulled = false; this.im.castShadow = true; this.im.visible = false; szene.add(this.im); this.a = V(); this.b = V();
  }
  // von a nach b, haengt: Durchhang in m
  stellen(a, b, haengt = 0) {
    const n = this.n, q = (u, o) => { o.lerpVectors(a, b, u); o.y -= 4 * haengt * u * (1 - u); return o; }; q(0, this.a);
    for (let i = 0; i < n; i++) { q((i + 1) / n, this.b); _d.subVectors(this.b, this.a); const s = _d.length() || 1e-4; this.im.setMatrixAt(i, _m.compose(_p.addVectors(this.a, this.b).multiplyScalar(0.5), _q.setFromUnitVectors(Z, _d.divideScalar(s)), _e.set(1, 1, s))); this.a.copy(this.b); }
    this.im.instanceMatrix.needsUpdate = true; this.im.visible = true;
  }
  aus() { this.im.visible = false; }
}
