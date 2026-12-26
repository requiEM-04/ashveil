// Raben (Kaltfjord, Insel 23): sitzen auf Fels und Pfählen. Sie fliegen auf, wenn an ihrem Platz noch jemand wartet (Gegnergruppe lebt) und ein Held näher kommt:
// Wer hinsieht, wird nie überrascht. Ist die Gruppe besiegt, kommen sie zurück und bleiben sitzen.
//   stossen(p, t)  ein paar von ihnen stürzen auf p und sind nach t Sekunden dort (Rabenwächterin)      huellen(p)  alle schwirren um p, dann ziehen sie ab
// Zwei Netze je Teil, je ein Aufruf: Leib und Flügel. platz: [{ p, gruppe }], lebt(gruppe) sagt, ob dort noch jemand wartet
import * as T from 'drei';
import * as toene from './toene_datei.js?v=n0.132';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const SITZT = 0, KREIST = 1, STUERZT = 2, HUELLT = 3, LANDET = 4, GR = 1.3;
export const RABEN = { nah: 16, hoch: 9, ruhe: 5, fern: 46 };

export class Raben {
  constructor({ szene, leib, fluegel, platz, lebt }) {
    this.lebt = lebt; const n = platz.length; this.gruppe = new T.Group(); this.gruppe.name = 'raben'; szene.add(this.gruppe); this.uhr = 0;
    const netze = (o, zahl) => { const L = []; o.updateMatrixWorld(true); o.traverse(q => { if (!q.isMesh || /_LOD|_SCHATTEN/.test(q.name) || q.material?.name === 'schatten' || q.layers.mask === 0) return; const m = q.material.clone(); m.side = T.DoubleSide; const im = new T.InstancedMesh(q.geometry, m, zahl); im.userData.m = q.matrixWorld.clone(); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; this.gruppe.add(im); L.push(im); }); return L; };
    this.leib = netze(leib, n); this.fluegel = netze(fluegel, n * 2); this.S = new Map();
    this.R = platz.map((m, i) => { const p = V(...m.p); if (!this.S.has(m.gruppe)) this.S.set(m.gruppe, { mitte: V(), n: 0, auf: false, still: 0 }); const g = this.S.get(m.gruppe); g.mitte.add(p); g.n++; return { i, sitz: p, p: p.clone(), v: V(), g, blick0: i * 2.4, blick: i * 2.4, nick: 0, roll: 0, z: SITZT, t: i * 0.7, w: (i * 0.618 % 1) * 6.283, schlag: i, an: 0, r: 5 + (i * 0.37 % 1) * 5, ho: 6 + (i * 0.71 % 1) * 5 }; });
    for (const g of this.S.values()) g.mitte.divideScalar(g.n); this.gruppen = [...this.S.entries()]; this._m = new T.Matrix4(); this._w = new T.Matrix4(); this._x = new T.Matrix4(); this._e = new T.Euler(0, 0, 0, 'YXZ'); this._q = new T.Quaternion(); this._s = V(GR, GR, GR); this.stellen();
  }
  auffliegen(g, leise = false) { if (g.auf) return; g.auf = true; g.still = 0; for (const r of this.R) if (r.g === g && r.z !== HUELLT) { r.z = KREIST; r.t = -(r.i * 0.37 % 1) * 0.5; r.v.set(Math.sin(r.blick) * 2, 5, Math.cos(r.blick) * 2); } if (!leise) toene.spiele('raben_auf', { p: g.mitte, pegel: 1.1 }); }
  stossen(p, dauer) { const L = this.R.filter(r => r.z === KREIST || r.z === SITZT || r.z === LANDET).sort((a, b) => (a.letzt || 0) - (b.letzt || 0)).filter(r => r.p.distanceTo(p) < 40).slice(0, 3); L.forEach((r, i) => { r.z = STUERZT; r.t = -0.05 * i; r.d = dauer; r.von = r.p.clone(); r.letzt = this.uhr; r.zu = p.clone().add(V(Math.sin(i * 2.1) * 0.5, 0.35, Math.cos(i * 2.1) * 0.5)); r.ab = V(Math.sin(r.w) * 5, 3.5 + i, Math.cos(r.w) * 5); r.an = 1; }); }
  huellen(p) { const o = p.clone(); for (const r of this.R) if (r.p.distanceTo(p) < 60) { r.z = HUELLT; r.t = -(r.i % 6) * 0.05; r.um = o; r.von = r.p.clone(); r.an = 1; r.g.auf = true; } }
  // helden: Füße aller lebenden Helden
  schritt(dt, helden) {
    this.uhr += dt; for (const [nr, g] of this.gruppen) {
      const da = this.lebt(nr), d = Math.min(99, ...helden.map(h => Math.abs(h.y - g.mitte.y) < RABEN.hoch ? Math.hypot(h.x - g.mitte.x, h.z - g.mitte.z) : 99));
      if (!g.auf) { if (da && d < RABEN.nah) this.auffliegen(g); } else { g.still = da && d < RABEN.fern ? 0 : g.still + dt; if (g.still > RABEN.ruhe && !this.R.some(r => r.g === g && (r.z === HUELLT || r.z === STUERZT))) { g.auf = false; for (const r of this.R) if (r.g === g) { r.z = LANDET; r.t = 0; } } }
    }
    for (const r of this.R) this.fliegen(r, dt); this.stellen();
  }
  fliegen(r, dt) {
    r.t += dt; const vor = r.p.clone();
    if (r.z === SITZT) { r.an = Math.max(0, r.an - dt * 3); r.blick += wd(r.blick0 + 0.5 * Math.sin(this.uhr * 0.23 + r.w), r.blick) * Math.min(1, dt * 4); r.nick = 0.10 * Math.sin(this.uhr * 0.9 + r.w) + (Math.sin(this.uhr * 0.31 + r.w * 3) > 0.93 ? 0.4 : 0); r.roll = 0; return; }
    if (r.z === STUERZT) {
      const u = klemm(r.t / r.d, 0, 1); if (r.t < r.d) { const k = u ** 1.9, b = Math.sin(Math.PI * Math.min(1, u * 1.1)) * 1.6; r.p.lerpVectors(r.von, r.zu, k); r.p.y += b * (1 - u); r.flach = u > 0.25; }
      else { const w = klemm((r.t - r.d) / 0.9, 0, 1); r.p.copy(r.zu).addScaledVector(r.ab, glatt(w)); r.flach = false; if (w >= 1) { r.z = r.g.auf ? KREIST : LANDET; r.v.copy(r.ab); } }
      r.v.copy(r.p).sub(vor).divideScalar(Math.max(dt, 1e-3));
    } else if (r.z === HUELLT) {
      const a = r.w + this.uhr * (5 + r.i % 3), q = 0.55 + 0.75 * (r.i * 0.41 % 1), h = 0.25 + 1.75 * (r.i * 0.73 % 1), z = V(r.um.x + Math.sin(a) * q, r.um.y + h, r.um.z + Math.cos(a) * q); r.p.lerpVectors(r.von, z, glatt(r.t / 0.55)); r.flach = false; r.v.copy(r.p).sub(vor).divideScalar(Math.max(dt, 1e-3)); if (r.t > 2.3 + (r.i % 5) * 0.12) { r.z = KREIST; r.v.set(Math.sin(a) * 4, 6, Math.cos(a) * 4); }
    } else {
      r.flach = false; let z; if (r.z === LANDET) { z = r.sitz.clone(); const d = r.p.distanceTo(z); if (d > 2) z.y += 1.4; else if (d < 0.35 || r.t > 14) { r.p.copy(r.sitz); r.z = SITZT; r.v.set(0, 0, 0); return; } }
      else { r.w += dt * (r.i % 2 ? 0.75 : 0.62); z = V(r.g.mitte.x + Math.sin(r.w) * r.r, r.g.mitte.y + r.ho + Math.sin(this.uhr * 0.6 + r.i), r.g.mitte.z + Math.cos(r.w) * r.r); }
      const weg = z.sub(r.p), d = weg.length() || 1, soll = weg.multiplyScalar(Math.min(7.5, 1.6 + d * (r.z === LANDET ? 1.6 : 2.2)) / d); r.v.lerp(soll, Math.min(1, dt * (r.z === LANDET ? 3.2 : 2.2))); if (r.t > 0 || r.z === LANDET) r.p.addScaledVector(r.v, dt);
    }
    r.an = Math.min(1, r.an + dt * 5); const vh = Math.hypot(r.v.x, r.v.z), b = vh > 0.4 ? Math.atan2(r.v.x, r.v.z) : r.blick, dreh = wd(b, r.blick) * Math.min(1, dt * 9); r.blick += dreh; r.roll += (klemm(-dreh / Math.max(dt, 1e-3) * 0.28, -0.8, 0.8) - r.roll) * Math.min(1, dt * 6); r.nick += (klemm(-Math.atan2(r.v.y, Math.max(vh, 2)), -0.8, 1.2) - r.nick) * Math.min(1, dt * 8);
    r.schlag += dt * (r.flach ? 0 : 15 + 5 * klemm(r.v.y, 0, 1) + (r.z === HUELLT ? 6 : 0));
  }
  stellen() {
    const M = this._m, W = this._w, e = this._e, q = this._q, k = V(), eins = V(1, 1, 1);
    for (const r of this.R) {
      M.compose(r.p, q.setFromEuler(e.set(r.nick, r.blick, r.roll)), this._s); for (const im of this.leib) im.setMatrixAt(r.i, W.multiplyMatrices(M, im.userData.m));
      const auf = glatt(r.an), schlag = r.flach ? 0.25 : 0.15 + 0.85 * Math.sin(r.schlag), falten = (1 - auf) * 1.42 + (r.flach ? 0.95 : 0);
      for (const s of [1, -1]) {   // Flügel: Schlag um die Längsachse, angelegt um die Hochachse nach hinten gedreht
        W.compose(k.set(s * (0.035 + 0.03 * (1 - auf)), 0.265 + 0.01 * auf, 0.055), q.setFromEuler(e.set(-0.28 * (1 - auf), s * falten, s * (schlag * auf - 0.18 * (1 - auf)))), eins).premultiply(M).scale(k.set(s, 1, 1)); const i = r.i * 2 + (s > 0 ? 0 : 1); for (const im of this.fluegel) im.setMatrixAt(i, this._x.multiplyMatrices(W, im.userData.m));
      }
    }
    for (const im of [...this.leib, ...this.fluegel]) im.instanceMatrix.needsUpdate = true;
  }
}
