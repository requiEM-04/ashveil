// Linke Hand am Gewehr: Die Clips legen sie genau unter den Schaft. Sobald zwei Clips gemischt werden (Anlaufen, Zielen, Bremsen), gehen beide Arme eigene
// Wege, und die Hand rutschte neben das Gewehr oder hinein. Hier wird sie auf den Lauf zurückgezogen: nur quer zum Lauf und nur, wenn sie schon fast anliegt.
import * as T from 'drei';
import { GEWEHR } from './griffe.js?v=n0.136';
const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), weich = (x) => x * x * (3 - 2 * x);
const VOLL = 0.05, FREI = 0.11, STELLE = [0.17, 0.21, 0.46, 0.52];   // Abstand (m), bis zu dem die Hand ganz anliegt bzw. ab dem sie frei ist; Bereich am Gewehr (m)
const V = () => new T.Vector3(), Q = () => new T.Quaternion();
const o = V(), u = V(), c = V(), z = V(), a = V(), b = V(), n = V(), d = V(), e = V(), m = V(), q = Q(), r = Q(), qh = Q(), qe = Q(), L = GEWEHR.links.map(([x, y]) => [new T.Vector3(...x).normalize(), new T.Vector3(...y)]);
export class GewehrHand {
  constructor(innen) {
    const f = (x) => innen.getObjectByName(x) || innen.getObjectByName(x.replace(/([LR])$/, '.$1'));
    this.gewehr = innen.getObjectByName('Griff_Gewehr'); this.arm = ['UpperArmL', 'LowerArmL', 'WristL'].map(f); this.g = 0; this.roh = [Q(), Q(), Q()]; this.alt = false;
    this.da = !!this.gewehr && this.arm.every(Boolean);
  }
  // Der Mischer schreibt nur, was sich ändert: vorher zurück auf den Arm aus dem Clip
  vor() { if (this.alt) { this.alt = false; this.arm.forEach((k, i) => k.quaternion.copy(this.roh[i])); } }
  /** haelt: Das Gewehr hängt an der rechten Hand */
  bild(dt, haelt) {
    if (!this.da) return;
    const [A, B, H] = this.arm;
    if (!haelt) { this.g = 0; return; }
    this.gewehr.updateWorldMatrix(true, false); H.updateWorldMatrix(true, false);
    o.setFromMatrixPosition(this.gewehr.matrixWorld); this.gewehr.getWorldQuaternion(q); u.set(0, 1, 0).applyQuaternion(q); H.getWorldQuaternion(qh);
    // Neigung des Laufs in der Hand -> Mitte der Faust
    d.copy(u).applyQuaternion(r.copy(qh).invert()); const x = d.angleTo(L[0][0]), y = d.angleTo(L[L.length - 1][0]), k = klemm(x / (x + y || 1), 0, 1) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(k));
    c.lerpVectors(L[i][1], L[i + 1][1], k - i); H.localToWorld(c);
    const s = z.copy(c).sub(o).dot(u); z.copy(o).addScaledVector(u, s).sub(c);   // Weg quer zum Lauf
    const ab = z.length(), an = klemm((FREI - ab) / (FREI - VOLL), 0, 1) * klemm((s - STELLE[0]) / (STELLE[1] - STELLE[0]), 0, 1) * klemm((STELLE[3] - s) / (STELLE[3] - STELLE[2]), 0, 1);
    this.g += (an - this.g) * Math.min(1, dt * 16);
    const g = weich(klemm(Math.min(this.g, an * 1.5), 0, 1)); this.ab = ab; if (g < 0.01 || ab < 0.0008) return;
    this.arm.forEach((k, i) => this.roh[i].copy(k.quaternion)); this.alt = true;
    // Zwei Gelenke: Handgelenk um z·g verschieben, die Hand behält ihre Lage in der Welt
    a.setFromMatrixPosition(A.matrixWorld); b.setFromMatrixPosition(B.matrixWorld); e.setFromMatrixPosition(H.matrixWorld); const ziel = z.multiplyScalar(g).add(e);
    const l1 = a.distanceTo(b), l2 = b.distanceTo(e), D = klemm(a.distanceTo(ziel), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.998);
    n.copy(b).sub(a).cross(d.copy(e).sub(b)); if (n.lengthSq() < 1e-8) return; n.normalize();
    const vor = Math.acos(klemm(d.copy(a).sub(b).normalize().dot(m.copy(e).sub(b).normalize()), -1, 1)), neu = Math.acos(klemm((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1));
    drehen(B, r.setFromAxisAngle(n, vor - neu));
    B.updateWorldMatrix(false, false); H.updateWorldMatrix(false, false); e.setFromMatrixPosition(H.matrixWorld);
    drehen(A, r.setFromUnitVectors(d.copy(e).sub(a).normalize(), m.copy(ziel).sub(a).normalize()));
    A.updateWorldMatrix(false, false); B.updateWorldMatrix(false, false); B.getWorldQuaternion(q); H.quaternion.copy(q.invert().multiply(qh)); H.updateWorldMatrix(false, true);
  }
}
// Knochen in der Welt drehen
function drehen(k, w) { k.parent.getWorldQuaternion(qe); k.quaternion.premultiply(qe.clone().invert().multiply(w).multiply(qe)).normalize(); }
