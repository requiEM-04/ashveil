// Linke Hand am Gewehr: Die Clips legen sie genau unter den Schaft. Sobald zwei Clips gemischt werden (Anlaufen, Zielen, Bremsen), gehen beide Arme eigene
// Wege, und die Hand rutschte neben das Gewehr oder hinein. Hier wird sie auf den Lauf zurückgezogen: nur quer zum Lauf und nur, wenn sie schon fast anliegt.
// Beim Hochreißen ist die Hand schneller oben als das Gewehr: Liegt es hinter dem Handteller statt davor, wartet die Hand darunter, statt dass es durch sie hindurchfährt.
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
    const vorn = m.set(0, 0, -1).applyQuaternion(qh).dot(z), ab = z.length(), nah = vorn > 0 ? ab : Math.sqrt(Math.max(0, ab * ab - vorn * vorn)), hin = 0.06 * klemm(-vorn / 0.05, 0, 1), an = klemm((FREI + hin - nah) / (FREI - VOLL), 0, 1) * klemm((s - STELLE[0]) / (STELLE[1] - STELLE[0]), 0, 1) * klemm((STELLE[3] - s) / (STELLE[3] - STELLE[2]), 0, 1);
    this.g += (an - this.g) * Math.min(1, dt * (vorn < 0.03 ? 45 : 16));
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
// Linke Hand an dem vorbei, was an der Hüfte hängt: Buch (Magier), Schwertscheide (Krieger, Schurke). Es hängt genau dort, wo der Arm hängt und schwingt. Sobald Hand oder
// Unterarm ihm nahe kommen, geht der Oberarm so weit nach außen, dass sie davor bleiben. Schnell hinaus, langsam zurück, damit der Arm beim Gehen nicht bei jedem Schritt ausschlägt.
// Scheide: Enden im Raum des Knochens Hips, gemessen an den Figuren. Der Schütze hat dort nichts hängen, aber einen dicken Rock, in dem die freie Hand verschwand:
// ROCK = wie weit er links hinaussteht, je Höhe [y, x], an allen sieben Röcken gleich
const BUCH = [0.097, 0.033, 0.121], SCHEIDE = { krieger: [[0.2332, 0.1417, 0.0999], [0.3142, -0.5505, -0.1431]], schurke: [[0.2245, 0.117, 0.0979], [0.3554, -0.4939, -0.2767]] }, DICK = 0.024, LUFT = 0.012, UM = 0.07;
const ROCK = [[0.16, 0.205], [0.1, 0.23], [0.05, 0.272], [0, 0.293], [-0.05, 0.303], [-0.2, 0.315], [-0.3, 0.315]];
const rockWeit = (y, z) => { let i = 1; while (i < ROCK.length - 1 && y < ROCK[i][0]) i++; const [p, q] = [ROCK[i - 1], ROCK[i]], g = z - 0.06; return q[1] + (p[1] - q[1]) * klemm((y - q[0]) / (p[0] - q[0]), 0, 1) - (g < 0 ? 2.8 : 5) * g * g; };
const PUNKTE = [['LowerArmL', 0.7, 0.036], ['WristL', 0, 0.034], ['WristL', 0.09, 0.034], ['Middle3L', 0, 0.03], ['Index3L', 0, 0.03], ['Pinky3L', 0, 0.028], ['Thumb3L', 0, 0.024]];
export class HueftHand {
  constructor(innen, klasse) {
    const f = (x) => innen.getObjectByName(x) || innen.getObjectByName(x.replace(/([LR])$/, '.$1'));
    this.innen = innen; this.arm = f('UpperArmL'); this.hand = f('WristL'); this.huefte = f('Hips'); this.p = PUNKTE.map(([n, y, r]) => [f(n), y, r]); this.weg = 0; this.roh = Q(); this.alt = false;
    this.scheide = SCHEIDE[klasse]?.map(x => new T.Vector3(...x)); this.da = !!this.arm && !!this.huefte && this.p.every(x => x[0]); this.rock = klasse === 'schuetze';
  }
  vor() { if (this.alt) { this.alt = false; this.arm.quaternion.copy(this.roh); } }
  /** schnell: Ein Angriff läuft, die Hand muss sofort dorthin, wo der Clip sie haben will. belegt: Sie hält gerade das Gewehr */
  bild(dt, haelt, schnell, belegt = false) {
    if (!this.da) return;
    const buch = this.scheide || this.rock ? null : this.buch?.parent ? this.buch : this.buch = this.innen.getObjectByName('guertelbuch'); let soll = 0, k = 1;
    if (!buch && !this.scheide && !this.rock) return;
    this.huefte.updateWorldMatrix(true, false); this.hand.updateWorldMatrix(true, true); a.setFromMatrixPosition(this.arm.matrixWorld);
    if (this.rock) { const E = this.huefte.matrixWorld.elements; u.set(E[0], E[1], E[2]); k = u.length(); u.divideScalar(k); }
    else if (buch) {   // u = Dicke des Buchs nach außen, k = Meter je Einheit
      buch.updateWorldMatrix(true, false); const E = buch.matrixWorld.elements; u.set(E[4], E[5], E[6]); k = u.length(); u.divideScalar(k); c.setFromMatrixPosition(buch.matrixWorld); buch.getWorldQuaternion(q).invert();
      if (d.copy(c).sub(b.setFromMatrixPosition(this.huefte.matrixWorld)).dot(u) < 0) u.negate();
    } else {   // c..o = Mitte der Scheide, u = zur Seite, ohne Anteil längs der Scheide (b)
      c.copy(this.scheide[0]); this.huefte.localToWorld(c); o.copy(this.scheide[1]); this.huefte.localToWorld(o); b.copy(o).sub(c); k = b.length(); b.divideScalar(k); const E = this.huefte.matrixWorld.elements; u.set(E[0], E[1], E[2]).normalize(); u.addScaledVector(b, -u.dot(b));
    }
    if (!(this.rock && (belegt || schnell))) for (const [kn, y, r] of this.p) {
      if (y && kn !== this.hand) e.setFromMatrixPosition(kn.matrixWorld).lerp(m.setFromMatrixPosition(this.hand.matrixWorld), y); else { e.set(0, 0, 0); if (y) e.y = y / (this.masse ||= m.setFromMatrixScale(kn.matrixWorld).y); kn.localToWorld(e); }
      if (this.rock) {   // Fingerkuppen sind dünner als die Kugeln, die Scheide und Buch fernhalten
        this.huefte.worldToLocal(e); if (e.x < 0.04) continue;
        soll = Math.max(soll, Math.min(0.14, (rockWeit(e.y, e.z) - e.x) * k + r * 0.45 + 0.004) * weich(klemm((0.2 - e.y) / 0.06, 0, 1)) * weich(klemm((0.26 - e.z) / 0.08, 0, 1))); continue;
      }
      d.copy(e).sub(c);
      if (buch) {
        const t = d.dot(u); d.applyQuaternion(q); const x = Math.max(0, Math.abs(d.x) - BUCH[0] * k - r), v = Math.max(0, Math.abs(d.z) - BUCH[2] * k - r);
        soll = Math.max(soll, Math.min(0.16, BUCH[1] * k + r + LUFT - t) * weich(klemm(1 - Math.hypot(x, v) / UM, 0, 1)));
      } else {   // kleinster Weg längs u, der die Kugel um den Punkt aus der Kapsel bringt
        const s = d.dot(b), R = DICK + r + LUFT, au = Math.max(0, -s, s - k); d.addScaledVector(b, -s); const g = d.dot(u), w = u.lengthSq(), D = g * g - w * (d.lengthSq() - R * R);
        if (D > 0) soll = Math.max(soll, Math.min(0.14, (Math.sqrt(D) - g) / w) * weich(klemm(1 - au / UM, 0, 1)));
      }
    }
    this.weg += (soll - this.weg) * Math.min(1, dt * (soll > this.weg || schnell || belegt ? 24 : 2.5));
    if (this.weg < 0.002) return;
    // Oberarm um die Schulter drehen, bis die Hand um weg weiter außen ist
    this.roh.copy(this.arm.quaternion); this.alt = true; d.setFromMatrixPosition(this.hand.matrixWorld).sub(a); n.copy(d).cross(u); if (n.lengthSq() < 1e-8) return;
    drehen(this.arm, r.setFromAxisAngle(n.normalize(), Math.min(0.35, this.weg / d.length()))); this.arm.updateWorldMatrix(false, true);
  }
}
// Knochen in der Welt drehen
function drehen(k, w) { k.parent.getWorldQuaternion(qe); k.quaternion.premultiply(qe.clone().invert().multiply(w).multiply(qe)).normalize(); }
