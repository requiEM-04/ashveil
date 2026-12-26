// Ketten, die wirklich hängen: Punkte mit Verlet-Rechnung und feste Gliedlänge, gezeichnet als ein einziges Instanz-Netz.
// Gebaut für den Kettenzug (Insel 25), taugt für alles, was zwischen zwei Punkten hängt oder hinter etwas herschleift.
//   const K = new Ketten(szene, { reihen, glied: 0.2, boden: (x, z) → y })     reihen: [{ n (Glieder), dick (1) }]
//   K.schritt(dt, [{ a: V | null, b: V | null }])   je Reihe die festen Enden; null: das Ende ist lose
//   K.mitte(i, ziel) → Ort des mittleren Glieds, K.richtung(i)      K.zeigen(i, an)
import * as T from 'drei';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Z_ = V(0, 0, 1), QUER = new T.Quaternion().setFromAxisAngle(Z_, Math.PI / 2);
export class Ketten {
  constructor(szene, { reihen, glied = 0.2, dick = 1, boden = () => -1e3, farbe = '#3a3c42', schwer = 18 }) {
    Object.assign(this, { glied, boden, schwer }); this.reihen = reihen.map(r => ({ n: r.n, dick: r.dick ?? 1, an: true, P: Array.from({ length: r.n + 1 }, () => V()), A: Array.from({ length: r.n + 1 }, () => V()), neu: true }));
    const g = new T.TorusGeometry(0.25, 0.082, 6, 12).rotateX(Math.PI / 2).scale(1, 1, 1.75).scale(dick, dick, 1), m = new T.MeshStandardMaterial({ name: 'kettenglied', color: farbe, metalness: 0.6, roughness: 0.55 });
    this.netz = new T.InstancedMesh(g, m, this.reihen.reduce((s, r) => s + r.n, 0)); this.netz.frustumCulled = false; this.netz.castShadow = true; this.netz.receiveShadow = true; szene.add(this.netz); this.rest = 0;
  }
  zeigen(i, an) { this.reihen[i].an = an; }
  mitte(i, ziel = V()) { const P = this.reihen[i].P, n = P.length - 1, k = n >> 1; return n % 2 ? ziel.copy(P[k]).add(P[k + 1]).multiplyScalar(0.5) : ziel.copy(P[k]); }
  richtung(i, ziel = V()) { const P = this.reihen[i].P, k = P.length >> 1; return ziel.copy(P[Math.min(k + 1, P.length - 1)]).sub(P[Math.max(k - 1, 0)]).normalize(); }
  // Enden der Reihe i sofort dorthin (Sprung des Trägers, neuer Anlauf)
  legen(i, a, b) { const r = this.reihen[i], n = r.n; r.P.forEach((p, k) => { p.lerpVectors(a, b, k / n); r.A[k].copy(p); }); r.neu = false; }
  schritt(dt, enden) {
    const l = this.glied, k = V();
    this.rest = Math.min(this.rest + dt, 0.05); const teile = dt > 0 ? Math.max(1, Math.round(this.rest / (1 / 60))) : 0, h = teile ? this.rest / teile : 0; if (teile) this.rest = 0;
    this.reihen.forEach((r, i) => {
      if (!r.an) return; const { a, b } = enden[i] || {}, P = r.P, A = r.A, n = r.n;
      if (r.neu || (a && P[0].distanceToSquared(a) > 9)) this.legen(i, a || P[0], b || (a ? a.clone().add(V(0, -0.1, 0)) : P[n]));
      for (let s = 0; s < teile; s++) {
        for (let j = 0; j <= n; j++) { const p = P[j], v = k.copy(p).sub(A[j]).multiplyScalar(0.982); A[j].copy(p); p.add(v); p.y -= this.schwer * h * h; const y = this.boden(p.x, p.z) + 0.05; if (p.y < y) { p.y = y; A[j].x += (p.x - A[j].x) * 0.45; A[j].z += (p.z - A[j].z) * 0.45; A[j].y = y; } }
        for (let w = 0; w < 7; w++) {
          if (a) P[0].copy(a); if (b) P[n].copy(b);
          for (let j = 0; j < n; j++) { const p = P[j], q = P[j + 1], d = k.copy(q).sub(p), e = d.length() || 1e-5; if (e <= l && w < 5) continue; const f = (e - l) / e, fp = j === 0 && a ? 0 : j === n - 1 && b ? 1 : 0.5, fq = j === n - 1 && b ? 0 : j === 0 && a ? 1 : 0.5; p.addScaledVector(d, f * fp); q.addScaledVector(d, -f * fq); }
        }
        if (a) P[0].copy(a); if (b) P[n].copy(b);
      }
    });
    this.zeichnen();
  }
  zeichnen() {
    const m = new T.Matrix4(), q = new T.Quaternion(), e = V(), o = V(), s = V(); let z = 0;
    for (const r of this.reihen) for (let j = 0; j < r.n; j++, z++) {
      if (!r.an) { this.netz.setMatrixAt(z, m.makeScale(0, 0, 0)); continue; }
      e.copy(r.P[j + 1]).sub(r.P[j]); const h = e.length() || 1e-4; q.setFromUnitVectors(Z_, e.divideScalar(h)); if (j % 2) q.multiply(QUER);
      this.netz.setMatrixAt(z, m.compose(o.copy(r.P[j]).add(r.P[j + 1]).multiplyScalar(0.5), q, s.set(this.glied * r.dick * 1.05, this.glied * r.dick * 1.05, Math.max(0.6 * this.glied, h) * 1.06)));
    }
    this.netz.instanceMatrix.needsUpdate = true;
  }
}
