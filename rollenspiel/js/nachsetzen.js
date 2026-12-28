// Anhalten auf den eigenen Füßen: Wer aus dem Lauf stehen bleibt, stellt erst den schwingenden Fuß ab, dann holt der andere nach. Ohne das rutschten
// beide Füße gespreizt zusammen. Die Clips geben weiter vor, wo die Füße am Ende stehen, hier stehen sie in der Welt fest, bis sie an der Reihe sind;
// die Beine folgen in FussIK.schliessen(). Dazu federt der Körper beim Bremsen in die Knie.
import * as T from 'drei';

const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), OBEN = new T.Vector3(0, 1, 0);
const HEBEN = 0.05, WEIT = 0.07, SCHWUNG = 0.05;   // so hoch hebt er den Fuß (m), ab hier lohnt ein Schritt; so lange trägt der Schwung des Fußes noch (s)
const _p = new T.Vector3(), _z = new T.Vector3(), _j = new T.Vector3(), _m = new T.Vector3(), _a = new T.Vector3(), _q = new T.Quaternion(), _r = new T.Quaternion(), _e = new T.Quaternion();

export class Nachsetzen {
  constructor(ik, huelle) {
    this.ik = ik; this.huelle = huelle; this.an = false; this.w = 0; this.schwung = 0; this.feder = 0; this.federV = 0;
    this.f = (ik.beine || []).map(() => ({ p: new T.Vector3(), q: new T.Quaternion(), v: new T.Vector3(), von: new T.Vector3(), vonQ: new T.Quaternion(), vonV: new T.Vector3(), t: 0, dauer: 0, zu: 'steht' }));
    this.alt = new T.Vector3(); this.da = false; this.tief = 0;
  }
  neu() { this.an = false; this.w = 0; this.da = false; this.feder = this.federV = 0; }

  // tempo in m/s; haelt: losgelassen, bremst bis zum Stehen (Mitspieler melden das nicht, dort zählt das Tempo); darf: die Beine gehören Stand und Gang (kein Hieb, kein Sprung, kein Drehen im Stand)
  bild(dt, tempo, haelt, darf) {
    const ik = this.ik; if (!ik.aktiv || dt < 1e-5) return;
    if (dt > 0.12) { this.neu(); return; }
    const mit = _m.copy(this.huelle.position).sub(this.alt); this.alt.copy(this.huelle.position);
    if (mit.length() > 1.5) { this.neu(); this.alt.copy(this.huelle.position); return; }   // versetzt (Inselwechsel, Wiederkehr)
    // Federn: Schwung geht beim Anhalten in die Knie
    this.schwung = tempo > this.schwung ? tempo : this.schwung + (tempo - this.schwung) * Math.min(1, dt * 5);
    this.federV += (-this.feder * 190 - this.federV * 17) * dt; this.feder += this.federV * dt;
    const steht = tempo < (haelt ? 2.8 : 0.7), skala = ik.innen.getWorldScale(_p).y;
    if (this.da && !this.an && darf && steht && this.lief) { this.start(); this.tief = tempo; }
    this.lief = !steht || (this.lief && !darf && tempo > 0.2);
    if (Math.abs(this.feder) > 1e-4) ik.koerper.position.y += Math.min(0, this.feder) / skala;
    this.tief = Math.min(this.tief, tempo);
    const soll = this.an && darf && tempo < this.tief + 0.4 ? 1 : 0; this.w = klemm(this.w + (soll ? dt / 0.03 : -dt / 0.12), 0, 1);
    if (this.an && !soll && this.w <= 0) this.an = false;
    ik.lage();
    if (this.an) {
      // Er bremst noch: die Füße kommen dorthin, wo sie am Ende stehen (Restweg = v² / 2a, a = 20 m/s²)
      // Fährt der Boden mit (Aufzug, Floß), fahren die Füße mit
      if (mit.length() > tempo * dt * 1.6 + 0.004) for (const f of this.f) { f.p.add(mit); f.von.add(mit); }
      const w = this.w * this.w * (3 - 2 * this.w);
      let offen = 0; const weg = this.f.map((f, i) => f.p.distanceTo(_z.setFromMatrixPosition(ik.beine[i].fuss.matrixWorld)));
      this.f.forEach((f, i) => {
        const g = this.f[1 - i], fu = ik.beine[i].fuss, jetzt = _j.setFromMatrixPosition(fu.matrixWorld), ziel = _z.copy(jetzt).addScaledVector(mit, haelt ? tempo / 40 / dt : 0), zq = fu.getWorldQuaternion(_q);
        // Der andere ist fast unten: jetzt dieser
        if (f.zu === 'wartet' && (g.zu === 'steht' || (g.zu === 'hebt' && g.t > g.dauer * 0.72))) this.heben(f, weg[i], false);
        if (f.zu === 'hebt') {
          f.t += dt; const u = klemm(f.t / f.dauer, 0, 1), u2 = u * u, u3 = u2 * u, s = 3 * u2 - 2 * u3;
          f.p.copy(f.von).addScaledVector(f.vonV, SCHWUNG * (1 - Math.exp(-f.t / SCHWUNG))).multiplyScalar(1 - s).addScaledVector(ziel, s);
          f.p.y += f.hoch * Math.sin(Math.PI * Math.pow(u, 0.85)); f.p.y = Math.max(f.p.y, Math.min(f.von.y, ziel.y) - 0.004);
          f.q.copy(f.vonQ).slerp(zq, s);
          // Ferse zuerst hoch, dann setzt der Fuß flach auf
          _a.set(1, 0, 0).applyAxisAngle(OBEN, this.huelle.rotation.y); f.q.premultiply(_e.setFromAxisAngle(_a, f.hoch * 5 * Math.sin(Math.PI * u) * (1 - 1.5 * u)));
          if (u >= 1) f.zu = 'steht';
        } else if (f.zu === 'steht') { f.p.copy(ziel); f.q.copy(zq); }
        if (f.zu !== 'steht') offen++;
        if (w > 0) {
          _p.copy(jetzt).lerp(f.p, w); fu.position.copy(fu.parent.worldToLocal(_p));
          _r.copy(zq).slerp(f.q, w); fu.parent.getWorldQuaternion(_e).invert(); fu.quaternion.copy(_e.multiply(_r)); fu.updateMatrixWorld(true);
        }
      });
      if (!offen) this.an = false;
    }
  }
  // Nach schliessen(): So steht der Fuß in diesem Bild wirklich
  merken(dt) {
    if (!this.ik.aktiv || dt < 1e-5) return;
    this.f.forEach((f, i) => {
      if (this.an && f.zu !== 'steht') { if (f.zu === 'wartet') f.p.setFromMatrixPosition(this.ik.beine[i].fuss.matrixWorld); return; }
      const fu = this.ik.beine[i].fuss; _p.setFromMatrixPosition(fu.matrixWorld);
      if (this.da) f.v.copy(_p).sub(f.p).divideScalar(dt); f.p.copy(_p); fu.getWorldQuaternion(f.q);
    });
    this.da = true;
  }
  start() {
    const s = klemm(this.schwung / 4.6, 0, 1.6); if (s < 0.25) return;
    this.an = true; this.federV -= 0.55 * s; this.schwung = 0;
    const hoehe = this.f.map((f, i) => f.p.y - _z.setFromMatrixPosition(this.ik.beine[i].fuss.matrixWorld).y), luft = this.f.map((f, i) => hoehe[i] > 0.03 || Math.hypot(f.v.x, f.v.z) > 1.2);
    const weg = this.f.map((f, i) => f.p.distanceTo(_z.setFromMatrixPosition(this.ik.beine[i].fuss.matrixWorld)));
    // Zuerst der Fuß in der Luft, der vordere bremst; stehen beide, der weiter entfernte. Ein zweiter Fuß in der Luft bleibt nicht hängen, er kommt gleich mit herunter
    const g = this.huelle.rotation.y, vorn = this.f.map(f => f.p.x * Math.sin(g) + f.p.z * Math.cos(g));
    const erst = luft[0] !== luft[1] ? (luft[0] ? 0 : 1) : luft[0] ? (vorn[0] > vorn[1] ? 0 : 1) : weg[0] > weg[1] ? 0 : 1, zweit = 1 - erst;
    this.heben(this.f[erst], weg[erst], luft[erst]);
    if (luft[zweit]) { this.heben(this.f[zweit], weg[zweit], true); this.f[zweit].dauer = this.f[erst].dauer + 0.16; } else this.f[zweit].zu = 'wartet';
  }
  heben(f, weg, luft) {
    f.zu = 'hebt'; f.t = 0; f.von.copy(f.p); f.vonQ.copy(f.q); f.dauer = klemm(0.2 + weg * 0.32, 0.22, 0.38);
    f.vonV.copy(f.v);
    f.hoch = weg < WEIT ? 0.012 : HEBEN * klemm(weg / 0.35, 0.4, 1.2) * (luft ? 0.4 : 1);
  }
}
