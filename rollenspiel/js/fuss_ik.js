// Füße am Boden: unter jedem Fuß den Boden abtasten, den Körper (Body) um den tieferen Fuß absenken und den höheren Fuß
// anheben; die Beine folgen in schliessen() (Oberschenkel, Unterschenkel). Wirkt am Hang und auf Stufen.
// Im Skelett hängen die Füße an der Wurzel (Root), nicht am Unterschenkel: darum Fuß verschieben und Bein nachführen.
import * as T from 'drei';

const UNTEN = new T.Vector3(0, -1, 0);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));

export class FussIK {
  // strecke = freieStrecke aus physik.js (Boden unter den Füßen suchen). Die Bühne im Menü hat einen ebenen Boden und braucht sie nicht, so lädt das Menü die Physik nicht mit
  constructor(innen, strecke = null) {
    this.strecke = strecke; const b = n => innen.getObjectByName(n);
    this.innen = innen;
    this.koerper = b('Body');
    this.beine = ['L', 'R'].map(s => ({ ober: b('UpperLeg' + s), unter: b('LowerLeg' + s), fuss: b('Foot' + s), versatz: 0 }));
    this.aktiv = !!this.koerper && this.beine.every(x => x.ober && x.unter && x.fuss);
    this.gew = 0;
    this._s = new T.Vector3(); this._p = new T.Vector3(); this._q = new T.Quaternion();
    this.A = new T.Vector3(); this.B = new T.Vector3(); this.C = new T.Vector3(); this.Z = new T.Vector3();
  }

  // Weltlagen neu rechnen, auch die der Hülle: sie ist in diesem Bild schon weitergerückt (sonst riss der Fuß im Ansturm vom Bein)
  lage() { this.innen.updateWorldMatrix(true, false); this.innen.updateMatrixWorld(true); }

  anwenden(dt, welt, ohne, fuss, an) {
    if (!this.aktiv || !welt || !this.strecke) return;
    this.gew += ((an ? 1 : 0) - this.gew) * Math.min(1, dt * 10);
    if (this.gew < 0.02) return;
    this.lage();
    const skala = this.innen.getWorldScale(this._s).y;
    // Boden unter jedem Fuß, relativ zur Höhe der Figur
    const start = this._p;
    for (const bein of this.beine) {
      bein.fuss.getWorldPosition(start);
      start.y = fuss.y + 0.55;
      const frei = this.strecke(welt, start, UNTEN, 1.3, ohne);
      let dy = frei >= 1.3 ? 0 : (start.y - frei) - fuss.y;
      if (Math.abs(dy) < 0.03) dy = 0;
      dy = klemm(dy, -0.4, 0.45);
      bein.versatz += (dy - bein.versatz) * Math.min(1, dt * 16);
    }
    const d = this.beine.map(x => x.versatz * this.gew);
    const senk = Math.min(0, d[0], d[1]);
    if (Math.abs(senk) < 0.002 && Math.abs(d[0]) < 0.002 && Math.abs(d[1]) < 0.002) return;
    this.koerper.position.y += senk / skala;
    this.beine.forEach((x, i) => { x.fuss.position.y += d[i] / skala; });
  }

  // Schrittweite (Rückmeldung 10.12.: Animationen ans schnellere Tempo anpassen): die Füße hängen an der Wurzel, also lässt sich
  // der Schritt verlängern, indem jeder Fuß längs der Blickrichtung weiter von der Hüfte weg rückt (k > 1); die Beine folgen in
  // schliessen(). Nie weiter, als das Bein reicht (97 % gestreckt), sonst risse der Fuß vom Bein ab.
  // w: Laufrichtung gegen den Blick (rad, + = links)
  strecken(k, w = 0) {
    if (!this.aktiv || k < 1.01) return;
    this.lage();
    const vor = this._v || (this._v = new T.Vector3());
    vor.set(Math.sin(w), 0, Math.cos(w)).applyQuaternion(this.innen.getWorldQuaternion(this._q)).setY(0).normalize();
    const hA = this.beine.map(x => new T.Vector3().setFromMatrixPosition(x.ober.matrixWorld));
    const huefte = hA[0].clone().add(hA[1]).multiplyScalar(0.5);
    this.beine.forEach((x, i) => {
      this.A.copy(hA[i]); this.B.setFromMatrixPosition(x.unter.matrixWorld); this.C.setFromMatrixPosition(x.fuss.matrixWorld);
      const lang = (this.B.distanceTo(this.A) + this.C.distanceTo(this.B)) * 0.97;
      let schub = this.C.clone().sub(huefte).dot(vor) * (k - 1);
      // so weit kürzen, dass der Fuß erreichbar bleibt: |C + schub · vor − A| höchstens lang
      const ca = this.C.clone().sub(this.A), m = ca.dot(vor), n = ca.lengthSq() - lang * lang, w2 = m * m - n;
      if (n >= 0 || w2 <= 0) schub = 0; else { const w = Math.sqrt(w2); schub = klemm(schub, -m - w, w - m); }
      this.Z.copy(this.C).addScaledVector(vor, schub);
      x.fuss.position.copy(x.fuss.parent.worldToLocal(this.Z.clone()));
    });
  }

  // Knöchel schließen, als Letztes nach strecken() und anwenden(): beim Mischen zweier Clips endet der Unterschenkel nicht am Fuß
  // (der Fuß hängt an der Wurzel). Hüfte und Fuß stehen fest, das Knie beugt sich so weit, dass das Bein genau reicht, und zeigt
  // dorthin, wohin der Oberschenkel schaut. Fast gestreckt gibt es weich nach und der Fuß kommt entgegen (sonst schnappte das Knie),
  // zu eng gefaltet weicht der Fuß nach außen aus. liegt: im Rutschen trägt der Boden nicht den Fuß, dort folgt der Fuß dem Bein.
  schliessen(liegt, dt) {
    if (!this.aktiv) return;
    this.fuehrt = klemm((this.fuehrt ?? 1) + (liegt ? -dt / 0.08 : dt / 0.2), 0, 1);
    const folgt = 1 - this.fuehrt * this.fuehrt * (3 - 2 * this.fuehrt);
    if (!this.knie) {
      // Knöchel im Unterschenkel und Kniegelenk-Achse im Oberschenkel: aus der Ruhelage des Skeletts
      let sk = null; this.innen.traverse(o => { if (!sk && o.isSkinnedMesh && this.beine.every(x => o.skeleton.bones.includes(x.fuss) && o.skeleton.bones.includes(x.unter) && o.skeleton.bones.includes(x.ober))) sk = o.skeleton; });
      if (!sk) return;
      const inv = b => sk.boneInverses[sk.bones.indexOf(b)], ort = b => new T.Vector3().setFromMatrixPosition(inv(b).clone().invert());
      this.knie = this.beine.map(x => ({ ende: ort(x.fuss).applyMatrix4(inv(x.unter)), achse: new T.Vector3(1, 0, 0).transformDirection(inv(x.ober)) }));
    }
    const { A, B, C, Z } = this, H = this._hilf ||= { u: new T.Vector3(), w: new T.Vector3(), n: new T.Vector3(), v: new T.Vector3(), quer: new T.Vector3(), t: new T.Vector3(), R: new T.Quaternion(), g: new T.Quaternion(), M: new T.Matrix4(), N: new T.Matrix4() };
    const { u, w, n, v, quer, t, R, g, M, N } = H;
    // Drehung, die (längs, Achse) alt auf neu bringt, auf einen Knochen (Welt) anwenden
    const stelle = (o, l0, n0, l1, n1) => {
      M.makeBasis(l0, n0, t.crossVectors(l0, n0)); N.makeBasis(l1, n1, t.crossVectors(l1, n1)); N.multiply(M.transpose());
      R.setFromRotationMatrix(N); o.getWorldQuaternion(g); o.quaternion.multiply(this._q.copy(g).invert().multiply(R).multiply(g));
    };
    const n0 = this._n0 ||= new T.Vector3(), n1 = this._n1 ||= new T.Vector3(), l1 = this._l1 ||= new T.Vector3();
    this.lage();
    quer.setFromMatrixPosition(this.beine[0].ober.matrixWorld).sub(A.setFromMatrixPosition(this.beine[1].ober.matrixWorld)).setY(0).normalize();
    this.beine.forEach((x, i) => {
      A.setFromMatrixPosition(x.ober.matrixWorld); B.setFromMatrixPosition(x.unter.matrixWorld);
      C.copy(this.knie[i].ende).applyMatrix4(x.unter.matrixWorld); Z.setFromMatrixPosition(x.fuss.matrixWorld);
      const luecke = C.distanceTo(Z) * (1 - folgt); if (C.distanceTo(Z) < 0.002) return;
      if (folgt > 0.999) { x.fuss.position.copy(x.fuss.parent.worldToLocal(C)); x.fuss.updateMatrixWorld(true); return; }
      Z.lerp(C, folgt);
      u.subVectors(B, A); w.subVectors(C, B);
      const a = u.length(), b = w.length(), voll = (a + b) * 0.999, ab = voll * 0.97, eng = (a + b) * 0.3; u.divideScalar(a); w.divideScalar(b);
      let soll = v.subVectors(Z, A).length(), fest = folgt === 0;
      // Zieht der Fuß beim Losrennen dicht unter der Hüfte durch (Mischung zweier Gänge), geht er tiefer durch: sonst klappt der Oberschenkel in einem Bild herum
      const nah = (a + b) * 0.42, flach = Math.hypot(v.x, v.z) / nah;
      const tief = (nah * Math.exp(-0.9 * flach * flach) + v.y) * klemm((luecke - 0.03) / 0.07, 0, 1);
      if (tief > 0.002) { v.y -= tief; soll = v.length(); fest = false; }
      const raus = eng * Math.exp(-0.6 * (soll / eng) ** 2) * klemm((luecke - 0.05) / 0.15, 0, 1);
      if (raus > 0.002) { v.addScaledVector(quer, i ? -raus : raus); soll = v.length(); fest = false; }
      const d = soll <= ab ? soll : voll - (voll - ab) * Math.exp((ab - soll) / (voll - ab));
      if (d !== soll) fest = false;
      v.divideScalar(soll);
      // Ebene des Beins: gebeugt die Ebene, in der es im Clip gebeugt ist, fast gestreckt die Knieachse des Oberschenkels
      n.copy(this.knie[i].achse).transformDirection(x.ober.matrixWorld); t.crossVectors(u, w);
      n.multiplyScalar(0.3 * (1 - klemm(t.length() / 0.5, 0, 1)) + 0.001).add(t).normalize();
      n1.copy(n).addScaledVector(v, -n.dot(v)); if (n1.lengthSq() < 1e-4) return; n1.normalize();
      const cosA = klemm((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
      l1.copy(v).multiplyScalar(cosA).addScaledVector(t.crossVectors(v, n1), sinA);   // neue Richtung des Oberschenkels, Knie nach vorn
      Z.copy(A).addScaledVector(v, d);
      n0.copy(n).addScaledVector(u, -n.dot(u)).normalize();
      stelle(x.ober, u, n0, l1, n1); x.ober.updateMatrixWorld(true);
      B.setFromMatrixPosition(x.unter.matrixWorld); C.copy(this.knie[i].ende).applyMatrix4(x.unter.matrixWorld);
      w.subVectors(C, B).normalize(); l1.subVectors(Z, B).normalize();
      n0.copy(n1).addScaledVector(w, -n1.dot(w)).normalize(); n.copy(n1).addScaledVector(l1, -n1.dot(l1)).normalize();
      stelle(x.unter, w, n0, l1, n); x.unter.updateMatrixWorld(true);
      if (!fest) { x.fuss.position.copy(x.fuss.parent.worldToLocal(Z)); x.fuss.updateMatrixWorld(true); }
    });
  }
}
