// Kamera hinter dem Helden, leicht über die rechte Schulter. Die Maus dreht (gefangen), das Mausrad zoomt.
// Stößt die Kamera an eine Wand, rückt sie sofort heran und gleitet danach weich zurück.
import * as T from 'drei';
import { W } from './werte.js?v=n0.105';
import { freieStrecke } from './physik.js?v=n0.105';
import { RUHE } from './ruhe.js?v=n0.105';

export class Verfolger {
  constructor(kamera, welt, ohne) {
    this.k = kamera;
    this.welt = welt;
    this.ohne = ohne;            // Collider des Helden (zählt nicht als Hindernis)
    this.gier = 0;               // Drehung um die Hochachse
    this.nick = -0.18;           // leicht von oben
    this.zoom = 1;
    this.ziel = 0;               // gewünschtes Zielen (0..1, von außen gesetzt), rückt die Kamera näher über die Schulter
    this.zielIst = 0;
    this.wackeln = 0;            // Bildschirmwackeln (von außen gesetzt)
    this.abstand = W.kamAbstand;
    this.dreh = new T.Vector3();
    this.k.rotation.order = 'YXZ';
    this._p = new T.Vector3(); this._r = new T.Vector3(); this._d = new T.Vector3(); this._ziel = new T.Vector3();
    // Kamerafahrt (Ulti): Punkte [Zeit, Lage, Blickziel, 'halten'?] im Rahmen des Helden (x quer, y hoch, z nach vorn),
    // dazwischen weich; danach gleitet die Kamera in 0,6 s zurück hinter den Helden
    this.kino = null; this.kinoAus = null;
    // Ego-Sicht (in engen Räumen, z. B. der Krypta): ego 0/1 von außen, egoIst gleitet weich; auge = Augenpunkt des Helden
    this.ego = 0; this.egoIst = 0; this.auge = new T.Vector3(); this._auge = new T.Vector3(); this._augeDa = false;
    // ruhige Ego-Sicht: Augenpunkt relativ zur Figur (wurzel = Fußpunkt der Hülle, dreh = ihre Gier), stark geglättet
    this.augeWurzel = null; this.augeDreh = 0; this._aug = new T.Vector3(); this._augZiel = new T.Vector3(); this._Y = new T.Vector3(0, 1, 0);
    this._q = new T.Quaternion(); this._m = new T.Matrix4(); this._a = new T.Vector3(); this._b = new T.Vector3();
  }

  // punkte wie oben; rahmen() liefert { p: Fußpunkt, blick: Blickwinkel des Helden }
  kinoStart(punkte, rahmen) { this.kino = { t: 0, punkte, rahmen }; this.kinoAus = null; }
  kinoEnde() { if (!this.kino) return; this.kino = null; this.kinoAus = { t: 0, p: this.k.position.clone(), q: this.k.quaternion.clone() }; }
  kinoBild(dt) {
    const K = this.kino; K.t += dt;
    const P = K.punkte; let i = 0;
    while (i < P.length - 1 && K.t >= P[i + 1][0]) i++;
    if (i >= P.length - 1) { this.kinoEnde(); return false; }
    const [t0, p0, z0, art] = P[i], [t1, p1, z1] = P[i + 1];
    let u = art === 'halten' ? 0 : Math.max(0, Math.min(1, (K.t - t0) / Math.max(1e-3, t1 - t0)));
    u = u * u * (3 - 2 * u);
    const { p, blick } = K.rahmen(), c = Math.cos(blick), s = Math.sin(blick);
    const welt = (v, a, b) => { const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u; return v.set(p.x + x * c + z * s, p.y + y, p.z - x * s + z * c); };
    welt(this.k.position, p0, p1);
    // Wände und Hänge zwischen Held und Kamera: Kamera heranrücken (wie beim normalen Folgen)
    const brust = this._b.set(p.x, p.y + 1.3, p.z), r = this._d.subVectors(this.k.position, brust), l = r.length();
    if (l > 1e-3) {
      r.divideScalar(l);
      const frei = freieStrecke(this.welt, brust, r, l + 0.3, this.ohne) - 0.25;
      if (frei < l) this.k.position.copy(brust).addScaledVector(r, Math.max(0.35, frei));
    }
    this.k.lookAt(welt(this._a, z0, z1));
    return true;
  }

  maus(dx, dy, rad) {
    // nach dem Wirken der Ulti: wer die Maus bewegt, holt sich die Kamera zurück
    if (this.kino?.frei && Math.abs(dx) + Math.abs(dy) > 4) this.kinoEnde();
    const f = 0.0021 * W.maus * (this.bremse ?? 1);   // bremse: Zielhilfe der Muskete (waffen.js)
    this.gier -= dx * f;
    this.nick -= dy * f * (W.mausYUmkehren ? -1 : 1);
    this.nick = Math.max(-1.25, Math.min(0.85, this.nick));
    if (rad) this.zoom = Math.max(0.5, Math.min(2.4, this.zoom * (rad > 0 ? 1.12 : 1 / 1.12)));
  }

  // Blickrichtung (normiert) und Rechts-Vektor auf dem Boden
  vorne(z) { return z.set(-Math.sin(this.gier), 0, -Math.cos(this.gier)); }

  // Stoß von außen: sicht = Grad mehr Sichtfeld (klingt ab), delle = m, so weit sackt die Kamera kurz ab (federt zurück)
  // Übertritt (arena.js): Kamera wandert mit dem Helden mit, ohne Nachziehen
  versetzen(d) { this.dreh.add(d); this.k.position.add(d); if (this._augeDa) this._auge.add(d); }
  stoss({ sicht = 0, delle = 0 } = {}) {
    this.stossSicht = Math.max(this.stossSicht || 0, sicht);
    if (delle > 0) { this.delleA = Math.max(delle, this.delleT < 0.43 ? -(this.delle || 0) : 0); this.delleT = 0; }
  }

  folgen(dt, fuss, sofort = false) {
    if (this.kino && this.kinoBild(dt)) { this.wackelnBild(); return; }
    this.zielIst += (this.ziel - this.zielIst) * Math.min(1, dt * 11);
    // Tempo-Sicht (Reel 192, Rückmeldung 10.12.): ab Lauftempo wird das Sichtfeld beim Rennen bis 8° weiter, im Flug 3° mehr;
    // beim Zielen nicht; folgt dem Wackel-Regler (Halb = halb, Aus = ohne). tempo/inLuft setzt start.js je Bild
    const sprint = Math.max(0, Math.min(1, ((this.tempo || 0) - W.laufen) / Math.max(0.5, W.rennen - W.laufen)));
    const tw = (8 * sprint + (this.inLuft && this.tempo > 2 ? 3 : 0)) * Math.min(1, RUHE.wackelF) * (1 - this.zielIst);
    this.tempoSicht = (this.tempoSicht || 0) + (tw - (this.tempoSicht || 0)) * Math.min(1, dt * 3);
    // Stöße (Luft-Dash, harte Landung): Sichtfeld kurz weiter, Kamera sackt kurz ab und federt zurück; folgen dem Wackel-Regler
    const ruhe = Math.min(1, RUHE.wackelF);
    this.stossSicht = (this.stossSicht || 0) * Math.exp(-dt * 7);
    // Delle: in 0,08 s hinunter, in 0,35 s weich zurück (fest in der Zeit, gleich bei jeder Bildrate)
    this.delleT = (this.delleT ?? 9) + dt;
    const gl = x => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
    this.delle = -(this.delleA || 0) * (this.delleT < 0.08 ? gl(this.delleT / 0.08) : 1 - gl((this.delleT - 0.08) / 0.35));
    const fov = W.sichtfeld - 12 * this.zielIst + this.tempoSicht + this.stossSicht * ruhe * (1 - this.zielIst);
    if (Math.abs(this.k.fov - fov) > 0.01) { this.k.fov = fov; this.k.updateProjectionMatrix(); }
    // Drehpunkt über dem Kopf: in der Höhe weich (Stufen und Sprünge wackeln nicht), seitlich mit leichtem Nachziehen
    const ziel = this._ziel.set(fuss.x, fuss.y + W.kamHoehe, fuss.z);
    if (sofort || !this.dreh.lengthSq()) this.dreh.copy(ziel);
    const kx = Math.min(1, dt * 16);
    this.dreh.x += (ziel.x - this.dreh.x) * kx; this.dreh.z += (ziel.z - this.dreh.z) * kx;
    // nie zu weit zurückbleiben (schnelle Plattformen, Zurücksetzen)
    const ab = Math.hypot(ziel.x - this.dreh.x, ziel.z - this.dreh.z);
    if (ab > 0.6) { const f = 0.6 / ab; this.dreh.x = ziel.x - (ziel.x - this.dreh.x) * f; this.dreh.z = ziel.z - (ziel.z - this.dreh.z) * f; }
    this.dreh.y += (ziel.y - this.dreh.y) * Math.min(1, dt * (ziel.y < this.dreh.y - 1.5 ? 16 : 9));

    const cn = Math.cos(this.nick);
    const d = this._d.set(-Math.sin(this.gier) * cn, Math.sin(this.nick), -Math.cos(this.gier) * cn);
    const rechts = this._r.set(Math.cos(this.gier), 0, -Math.sin(this.gier));
    // Schulterpunkt: vom Drehpunkt zur Seite (auch gegen Wände geprüft)
    const schulter = W.kamSchulter * Math.min(1, this.zoom) * (1 + 0.55 * this.zielIst);
    const frei1 = freieStrecke(this.welt, this.dreh, rechts, schulter + 0.2, this.ohne);
    const s = this._p.copy(this.dreh).addScaledVector(rechts, Math.max(0, Math.min(schulter, frei1 - 0.2)));
    // Abstand nach hinten, gegen Wände
    const soll = W.kamAbstand * this.zoom * (1 - 0.45 * this.zielIst);
    const rueck = d.clone().negate();
    const frei = freieStrecke(this.welt, s, rueck, soll + 0.3, this.ohne) - 0.25;
    const erlaubt = Math.max(0.35, Math.min(soll, frei));
    if (sofort || erlaubt < this.abstand) this.abstand = erlaubt;
    else this.abstand += (erlaubt - this.abstand) * Math.min(1, dt * 5);
    this.k.position.copy(s).addScaledVector(rueck, this.abstand);
    this.k.position.y += (this.delle || 0) * ruhe;
    // Mitneigen (Reel 192): beim schnellen Kurvenlauf und im Flug neigt sich das Bild leicht in die Kurve, höchstens 2,5°;
    // folgt dem Wackel-Regler, nicht beim Zielen
    if (this._gierAlt === undefined || sofort) this._gierAlt = this.gier;
    let dg = this.gier - this._gierAlt; this._gierAlt = this.gier;
    dg = Math.atan2(Math.sin(dg), Math.cos(dg));
    const drehRate = dt > 0 ? dg / dt : 0;
    const neigZiel = Math.max(-0.044, Math.min(0.044, drehRate * 0.012)) * Math.min(1, sprint + (this.inLuft ? 0.5 : 0)) * ruhe * (1 - this.zielIst) * (1 - this.egoIst);
    this.neig = (this.neig || 0) + (neigZiel - (this.neig || 0)) * Math.min(1, dt * 6);
    this.k.rotation.set(this.nick, this.gier, this.neig);
    // Ego-Sicht: in 0,4 s vom Platz hinter der Schulter zu den Augen (Blickrichtung bleibt gleich, nur der Standort wandert);
    // das Auge folgt dem Kopf leicht geglättet, ein Stück vor dem Gesicht, damit der (ausgeblendete) Kopf nie ins Bild ragt
    // Ruhig (15.12.: vorher folgte das Auge dem Kopfknochen fast ungeglättet und schwang bei Hieben 30 cm mit): der Augenpunkt zählt
    // im Rahmen der Figur, quer und längs folgt er Ausfallschritten nur träge (0,6 s), in der Höhe etwas schneller (Ducken, Rutschen)
    this.egoIst += Math.max(-dt / 0.4, Math.min(dt / 0.4, this.ego - this.egoIst));
    if (this.egoIst > 0.001) {
      if (this.augeWurzel) {
        const z = this._augZiel.copy(this.auge).sub(this.augeWurzel).applyAxisAngle(this._Y, -this.augeDreh);
        if (!this._augeDa || sofort) this._aug.copy(z);
        else {
          const kq = 1 - Math.exp(-dt / 0.6), kh = 1 - Math.exp(-dt / 0.2);
          this._aug.x += (z.x - this._aug.x) * kq; this._aug.z += (z.z - this._aug.z) * kq; this._aug.y += (z.y - this._aug.y) * kh;
        }
        this._auge.copy(this._aug).applyAxisAngle(this._Y, this.augeDreh).add(this.augeWurzel);
        this._augeDa = true;
      } else if (!this._augeDa || sofort) { this._auge.copy(this.auge); this._augeDa = true; }
      else this._auge.lerp(this.auge, 1 - Math.exp(-dt / 0.07));
      const u = this.egoIst * this.egoIst * (3 - 2 * this.egoIst);
      const a = this._a.copy(this._auge).add(this.vorne(this._b).multiplyScalar(0.12));
      this.k.position.lerp(a, u);
    } else this._augeDa = false;
    // Nahebene: in der Ego-Sicht schneidet sie, was näher als 12 cm an der Kamera liegt (eigene Schultern, Kragen)
    const nah = 0.05 + 0.07 * Math.min(1, this.egoIst * 1.5);
    if (Math.abs(this.k.near - nah) > 0.004 || (nah === 0.05 && this.k.near !== 0.05)) { this.k.near = nah; this.k.updateProjectionMatrix(); }
    // nach der Kamerafahrt weich zurück hinter den Helden
    if (this.kinoAus) {
      const A = this.kinoAus; A.t += dt;
      const u0 = Math.min(1, A.t / 0.6), u = u0 * u0 * (3 - 2 * u0);
      this.k.position.lerpVectors(A.p, this._b.copy(this.k.position), u);
      this.k.quaternion.slerpQuaternions(A.q, this._q.copy(this.k.quaternion), u);
      if (u0 >= 1) this.kinoAus = null;
    }
    this.wackelnBild();
  }

  wackelnBild() {
    // Wackeln: kleiner Versatz und etwas Drehung, klingt außen ab
    if (this.wackeln > 0.01 && RUHE.wackelF > 0) {
      const w = this.wackeln * 0.0025 * RUHE.wackelF;   // Einstellung Wackeln: Voll, Halb, Aus
      this.k.position.x += (Math.random() - 0.5) * w; this.k.position.y += (Math.random() - 0.5) * w; this.k.position.z += (Math.random() - 0.5) * w;
      this.k.rotation.z += (Math.random() - 0.5) * w * 0.35;
    }
  }
}
