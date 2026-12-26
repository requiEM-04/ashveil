// Ein Mensch, der auf allen vieren kriecht, über Boden, Wand und Decke. Kein Clip: Der Körper wird jedes Bild gestellt.
//   const K = new Kriecher(held, groesse)       held: ein eigener Klon mit fertiger Figur
//   K.stellen({ p, f, n, haende: [L, R], fuesse: [L, R], schau, bein, kruemm, seite, roll, kopf })
//     p Hüfte (Welt), f wohin er kriecht (Richtung des Rumpfs, vom Becken zum Hals), n vom Untergrund weg (sein Rücken)
//     haende, fuesse: Orte der Handwurzeln und Knöchel; haltN: Normale unter jedem Glied (fehlt sie, gilt n)
//     schau: Blickrichtung des Kopfs; kruemm: Rücken rund (+) oder durchgedrückt (−), seite: Brust zur Seite, roll: um die eigene Achse (rad)
//     stand: { vorn, hoch } für einen, der steht oder hängt (f ist dann oben, n sein Rücken): Knie zeigen nach vorn, die Füße stehen flach, die Ellbogen zur Seite; ellbogen: eigene Richtung
//   K.ort(knochen, x, y, z, ziel)               Punkt am Knochen, in der Ruhelage des Menschen gemessen (Meter, Blick +z)
// Ruhelage ist die Bindehaltung des Skeletts, alle Drehungen gehen von ihr aus. So bleibt jedes Bild gleich, egal was vorher war.
import * as T from 'drei';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const KETTE = ['Root', 'Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', ...['L', 'R'].flatMap(s => ['Shoulder', 'UpperArm', 'LowerArm', 'Wrist', 'UpperLeg', 'LowerLeg', 'Foot'].map(n => n + s))];
const basis = (x, y, z) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
// Achsen aus einer Hauptrichtung und einer, die nur ungefähr stimmen muss
const achsen = (z, y) => { const zz = z.clone().normalize(), x = V().crossVectors(y, zz); if (x.lengthSq() < 1e-6) x.set(1, 0, 0).addScaledVector(zz, -zz.x); x.normalize(); return basis(x, V().crossVectors(zz, x), zz); };

export class Kriecher {
  constructor(held, groesse = 1) {
    this.held = held; this.groesse = groesse; let sk = null; held.innen.traverse(o => { if (o.isSkinnedMesh) sk ||= o.skeleton; }); sk.pose();
    held.huelle.position.set(0, 0, 0); held.huelle.quaternion.identity(); held.huelle.scale.setScalar(1); held.neiger.position.set(0, 0, 0); held.neiger.quaternion.identity(); held.huelle.updateMatrixWorld(true);
    const K = this.K = {}, da = {}; held.innen.traverse(o => { if (o.isBone) da[o.name] ||= o; }); this.alle = da;
    for (const n of KETTE) { const b = da[n]; if (!b) continue; const p = V(), q = new T.Quaternion(), s = V(); b.matrixWorld.decompose(p, q, s); K[n] = { b, p0: p, q0: q, eltern: b.parent?.isBone ? b.parent.name : null, w: V(), q: new T.Quaternion(), s: s.x }; }
    this.S0 = K.Hips.s; this.wurzel = K.Root.b.parent; this.wurzel.updateWorldMatrix(true, false); this.wq = new T.Quaternion(); this.wp = V(); this.wurzel.matrixWorld.decompose(this.wp, this.wq, V());
    const ab = (a, b) => K[b].p0.clone().sub(K[a].p0);
    this.L = { arm: ab('UpperArmL', 'LowerArmL').length(), unter: ab('LowerArmL', 'WristL').length(), bein: ab('UpperLegL', 'LowerLegL').length(), schien: ab('LowerLegL', 'FootL').length() };
    this.hoch = K.Hips.p0.y; this.rumpf = K.Neck.p0.y - this.hoch;
    for (const s of ['L', 'R']) {   // Hand: Fingerrichtung und Handfläche in der Bindehaltung
      const m = da['Middle1' + s] || da['Index1' + s], i = da['Index1' + s], k = da['Pinky1' + s], z = da['Middle3' + s] || m, W = K['Wrist' + s], P = o => o.getWorldPosition(V()), f = P(z).sub(W.p0).normalize(), q = P(i).sub(P(k)), h = V().crossVectors(f, q).normalize();
      if (h.y > 0) h.negate(); W.basis0 = achsen(f, h.clone().negate()).invert().multiply(W.q0);   // Handfläche zeigt nach unten
      for (const [n, a] of [['Index', 0.55], ['Middle', 0.5], ['Ring', 0.55], ['Pinky', 0.6], ['Thumb', 0.25]]) for (const j of [2, 3]) { const b = da[n + j + s]; if (!b) continue; const c = V().crossVectors(f, h).normalize().applyQuaternion(b.getWorldQuaternion(new T.Quaternion()).invert()); b.quaternion.multiply(new T.Quaternion().setFromAxisAngle(c, a)); }   // Finger zu Krallen
    }
    held.huelle.updateMatrixWorld(true); this.rest = V();
  }
  // Knochen k nachrechnen: Lage aus dem Elternknochen und der Ruhelage dazu
  folge(n) {
    const k = this.K[n], e = this.K[k.eltern]; const r = this.rest.copy(k.p0).sub(e.p0).multiplyScalar(this.g_).applyQuaternion(T_1.copy(e.q).multiply(T_2.copy(e.q0).invert())); k.w.copy(e.w).add(r); k.q.copy(e.q).multiply(T_2.copy(e.q0).invert()).multiply(k.q0); return k;
  }
  // Knochen n so drehen, dass sein Kind kind in Richtung r liegt
  richte(n, kind, r) { const k = this.folge(n), d = this.K[kind].p0.clone().sub(k.p0).normalize().applyQuaternion(T_1.copy(k.q).multiply(T_2.copy(k.q0).invert())); k.q.premultiply(T_2.setFromUnitVectors(d, r)); return k; }
  glied(o, u, f, ziel, pol, l1, l2) {
    const O = this.folge(o), g = this.g_, a = l1 * g, b = l2 * g, r = ziel.clone().sub(O.w), d = klemm(r.length(), Math.abs(a - b) + 0.03, a + b - 0.004); r.normalize(); const c = klemm((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const P = pol.clone().addScaledVector(r, -pol.dot(r)); if (P.lengthSq() < 1e-6) P.set(0, 1, 0).addScaledVector(r, -r.y); P.normalize(); const knie = r.clone().multiplyScalar(c).addScaledVector(P, Math.sqrt(1 - c * c)); this.richte(o, u, knie);
    const e = O.w.clone().addScaledVector(knie, a), z = O.w.clone().addScaledVector(r, d); this.richte(u, f, z.clone().sub(e).normalize()); return z;
  }
  stellen({ p, f, n, haende, fuesse, haltN = null, schau = null, kruemm = 0.1, seite = 0, roll = 0, zehen = 0.35, finger = null, stand = null, ellbogen = null }) {
    const K = this.K, g = this.g_ = this.groesse, H = this.held.huelle, links = V().crossVectors(n, f).normalize(), hoch = V().crossVectors(f, links).normalize(), Q = basis(links, f, hoch.clone().negate());
    if (roll) Q.premultiply(T_1.setFromAxisAngle(f, roll)); H.quaternion.copy(Q); H.scale.setScalar(g); H.position.copy(p).sub(T_v.set(0, this.hoch * g, 0).applyQuaternion(Q));
    const R_ = K.Root; R_.q.copy(Q).multiply(R_.q0); R_.w.copy(R_.p0).multiplyScalar(g).applyQuaternion(Q).add(H.position);
    for (const k of ['Body', 'Hips']) this.folge(k);
    const x = links, dreh = (k, a, b) => { this.folge(k); K[k].q.premultiply(T_1.setFromAxisAngle(x, a)).premultiply(T_2.setFromAxisAngle(hoch, b)); };
    dreh('Abdomen', kruemm, seite * 0.3); dreh('Torso', kruemm * 0.6, seite * 0.35); dreh('Chest', -kruemm * 0.8, seite * 0.35);
    // Kopf: Hals trägt die Hälfte, der Kopf den Rest
    const b = (schau || f).clone().normalize(), oben = stand ? f.clone() : hoch.clone().addScaledVector(f, -0.25), ziel = achsen(b, oben).multiply(K.Head.q0); this.folge('Neck'); this.folge('Head'); const d = T_1.copy(ziel).multiply(T_2.copy(K.Head.q).invert()); if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    K.Neck.q.premultiply(T_2.identity().slerp(d, 0.42)); this.folge('Head'); T_3.copy(ziel).multiply(T_2.copy(K.Head.q).invert()); K.Head.q.premultiply(T_2.identity().slerp(T_3, 0.82));
    ['L', 'R'].forEach((s, i) => {
      const v = i ? -1 : 1, aussen = links.clone().multiplyScalar(v), N = haltN?.[i] || n, M = haltN?.[2 + i] || n;
      this.folge('Shoulder' + s); const zu = haende[i].clone().sub(K['Shoulder' + s].w).normalize(), alt = K['UpperArm' + s].p0.clone().sub(K['Shoulder' + s].p0).normalize().applyQuaternion(T_1.copy(K['Shoulder' + s].q).multiply(T_2.copy(K['Shoulder' + s].q0).invert())); K['Shoulder' + s].q.premultiply(T_2.setFromUnitVectors(alt, alt.clone().lerp(zu, 0.28).normalize()));
      this.glied('UpperArm' + s, 'LowerArm' + s, 'Wrist' + s, haende[i], ellbogen?.[i] || (stand ? aussen.clone().multiplyScalar(0.7).addScaledVector(stand.hoch, -0.7).addScaledVector(stand.vorn, -0.25) : aussen.clone().multiplyScalar(0.8).addScaledVector(hoch, 0.75).addScaledVector(f, -0.35)), this.L.arm, this.L.unter);
      const W = this.folge('Wrist' + s), fd = finger?.[i] || f.clone().addScaledVector(aussen, 0.45).addScaledVector(N, -0.2); W.q.copy(achsen(fd, N)).multiply(W.basis0);
      const e = this.glied('UpperLeg' + s, 'LowerLeg' + s, 'Foot' + s, fuesse[i], stand ? stand.vorn.clone().addScaledVector(aussen, 0.28) : aussen.clone().addScaledVector(hoch, 0.55).addScaledVector(f, 0.45), this.L.bein, this.L.schien), F = K['Foot' + s]; F.w.copy(e);
      if (stand) F.q.copy(achsen(stand.vorn.clone().addScaledVector(aussen, 0.22).addScaledVector(stand.hoch, stand.zehen || 0), stand.hoch)).multiply(F.q0); else F.q.copy(achsen(f.clone().multiplyScalar(zehen).addScaledVector(M, -1).addScaledVector(aussen, 0.25), f.clone().negate().addScaledVector(M, -zehen).multiplyScalar(-1))).multiply(F.q0);
    });
    for (const k of KETTE) { const o = K[k]; if (!o) continue; const e = o.eltern ? K[o.eltern].q : T_3.copy(Q).multiply(this.wq); o.b.quaternion.copy(T_1.copy(e).invert().multiply(o.q)); if (k.startsWith('Foot')) { const r = K[o.eltern]; o.b.position.copy(o.w).sub(r.w).applyQuaternion(T_1.copy(r.q).invert()).divideScalar(r.s * g); } }
    H.updateMatrixWorld(true);
  }
  ort(n, x, y, z, ziel = V()) { const k = this.K[n]; return ziel.set(x, y, z).multiplyScalar(this.groesse).applyQuaternion(T_1.copy(k.q).multiply(T_2.copy(k.q0).invert())).add(k.w); }
}
const T_1 = new T.Quaternion(), T_2 = new T.Quaternion(), T_3 = new T.Quaternion(), T_v = V();
