// Füße am Boden: unter jedem Fuß den Boden abtasten, den Körper (Body) um den tieferen Fuß absenken und den höheren Fuß
// anheben; die Beine folgen über eine Zwei-Knochen-IK (Oberschenkel, Unterschenkel). Wirkt am Hang und auf Stufen.
// Im Skelett hängen die Füße an der Wurzel (Root), nicht am Unterschenkel: darum Fuß verschieben und Bein nachführen.
import * as T from 'drei';
import { freieStrecke } from './physik.js?v=n0.128';

const UNTEN = new T.Vector3(0, -1, 0);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));

export class FussIK {
  constructor(innen) {
    const b = n => innen.getObjectByName(n);
    this.innen = innen;
    this.koerper = b('Body');
    this.beine = ['L', 'R'].map(s => ({ ober: b('UpperLeg' + s), unter: b('LowerLeg' + s), fuss: b('Foot' + s), versatz: 0 }));
    this.aktiv = !!this.koerper && this.beine.every(x => x.ober && x.unter && x.fuss);
    this.gew = 0;
    this._s = new T.Vector3(); this._p = new T.Vector3(); this._q = new T.Quaternion();
    this.A = new T.Vector3(); this.B = new T.Vector3(); this.C = new T.Vector3(); this.Z = new T.Vector3();
  }

  anwenden(dt, welt, ohne, fuss, an) {
    if (!this.aktiv || !welt) return;
    this.gew += ((an ? 1 : 0) - this.gew) * Math.min(1, dt * 10);
    if (this.gew < 0.02) return;
    this.innen.updateMatrixWorld(true);
    const skala = this.innen.getWorldScale(this._s).y;
    // Boden unter jedem Fuß, relativ zur Höhe der Figur
    const start = this._p;
    for (const bein of this.beine) {
      bein.fuss.getWorldPosition(start);
      start.y = fuss.y + 0.55;
      const frei = freieStrecke(welt, start, UNTEN, 1.3, ohne);
      let dy = frei >= 1.3 ? 0 : (start.y - frei) - fuss.y;
      if (Math.abs(dy) < 0.03) dy = 0;
      dy = klemm(dy, -0.4, 0.45);
      bein.versatz += (dy - bein.versatz) * Math.min(1, dt * 16);
    }
    const d = this.beine.map(x => x.versatz * this.gew);
    const senk = Math.min(0, d[0], d[1]);
    if (Math.abs(senk) < 0.002 && Math.abs(d[0]) < 0.002 && Math.abs(d[1]) < 0.002) return;
    // Lage vor der Änderung
    const C0 = this.beine.map(x => x.fuss.getWorldPosition(new T.Vector3()));
    this.koerper.position.y += senk / skala;
    this.beine.forEach((x, i) => { x.fuss.position.y += d[i] / skala; });
    this.innen.updateMatrixWorld(true);
    this.beine.forEach((x, i) => {
      this.A.setFromMatrixPosition(x.ober.matrixWorld);
      this.B.setFromMatrixPosition(x.unter.matrixWorld);
      this.C.copy(C0[i]); this.C.y += senk;          // Kettenende folgt dem abgesenkten Körper
      this.Z.copy(C0[i]); this.Z.y += d[i];          // Ziel: der verschobene Fuß
      this.zweiKnochen(x.ober, x.unter);
    });
  }

  // Schrittweite (Rückmeldung 10.12.: Animationen ans schnellere Tempo anpassen): die Füße hängen an der Wurzel, also lässt sich
  // der Schritt verlängern, indem jeder Fuß längs der Blickrichtung weiter von der Hüfte weg rückt (k > 1); die Beine folgen über
  // die Zwei-Knochen-IK. Nie weiter, als das Bein reicht (97 % gestreckt), sonst risse der Fuß vom Bein ab.
  // w: Laufrichtung gegen den Blick (rad, + = links)
  strecken(k, w = 0) {
    if (!this.aktiv || k < 1.01) return;
    this.innen.updateMatrixWorld(true);
    const vor = this._v || (this._v = new T.Vector3());
    vor.set(Math.sin(w), 0, Math.cos(w)).applyQuaternion(this.innen.getWorldQuaternion(this._q)).setY(0).normalize();
    const hA = this.beine.map(x => new T.Vector3().setFromMatrixPosition(x.ober.matrixWorld));
    const huefte = hA[0].clone().add(hA[1]).multiplyScalar(0.5);
    this.beine.forEach((x, i) => {
      this.A.copy(hA[i]); this.B.setFromMatrixPosition(x.unter.matrixWorld); this.C.setFromMatrixPosition(x.fuss.matrixWorld);
      const lang = (this.B.distanceTo(this.A) + this.C.distanceTo(this.B)) * 0.97;
      const off = this.C.clone().sub(huefte).dot(vor);
      let schub = off * (k - 1);
      // so weit kürzen, dass der Fuß erreichbar bleibt
      for (let n = 0; n < 4; n++) { this.Z.copy(this.C).addScaledVector(vor, schub); if (this.Z.distanceTo(this.A) <= Math.max(lang, this.C.distanceTo(this.A))) break; schub *= 0.6; }
      if (Math.abs(schub) < 0.005) return;
      x.fuss.position.copy(x.fuss.parent.worldToLocal(this.Z.clone()));
      x.fuss.updateMatrixWorld(true);
      this.zweiKnochen(x.ober, x.unter);
    });
  }

  // Analytische Zwei-Knochen-IK: dreht Ober- und Unterschenkel so, dass das Kettenende C auf Z kommt
  zweiKnochen(a, b) {
    const { A, B, C, Z } = this;
    const lab = B.distanceTo(A), lcb = C.distanceTo(B);
    const lat = klemm(Z.distanceTo(A), 0.01, lab + lcb - 0.001);
    const ac = C.clone().sub(A).normalize(), ab = B.clone().sub(A).normalize(), at = Z.clone().sub(A).normalize();
    const ba = A.clone().sub(B).normalize(), bc = C.clone().sub(B).normalize();
    const w = x => Math.acos(klemm(x, -1, 1));
    const acab0 = w(ac.dot(ab)), babc0 = w(ba.dot(bc)), acat0 = w(ac.dot(at));
    const acab1 = w((lcb * lcb - lab * lab - lat * lat) / (-2 * lab * lat));
    const babc1 = w((lat * lat - lab * lab - lcb * lcb) / (-2 * lab * lcb));
    const achse0 = ac.clone().cross(ab); if (achse0.lengthSq() < 1e-8) return; achse0.normalize();
    const achse1 = ac.clone().cross(at); const mit2 = achse1.lengthSq() > 1e-10; if (mit2) achse1.normalize();
    const aG = a.getWorldQuaternion(new T.Quaternion()), bG = b.getWorldQuaternion(new T.Quaternion());
    // Weltdrehung R auf einen Knochen mit Weltdrehung G: lokal mal (G⁻¹ R G)
    const lokal = (gr, r) => gr.clone().invert().multiply(r).multiply(gr);
    const r0 = new T.Quaternion().setFromAxisAngle(achse0, acab1 - acab0);
    const r1 = new T.Quaternion().setFromAxisAngle(achse0, babc1 - babc0);
    const rA = mit2 ? new T.Quaternion().setFromAxisAngle(achse1, acat0).multiply(r0) : r0;
    b.quaternion.multiply(lokal(bG, r1));
    a.quaternion.multiply(lokal(aG, rA));
    a.updateMatrixWorld(true);
  }
}
