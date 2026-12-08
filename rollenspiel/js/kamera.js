// Kamera hinter dem Helden, leicht über die rechte Schulter. Die Maus dreht (gefangen), das Mausrad zoomt.
// Stößt die Kamera an eine Wand, rückt sie sofort heran und gleitet danach weich zurück.
import * as T from 'drei';
import { W } from './werte.js?v=n0.10';
import { freieStrecke } from './physik.js?v=n0.10';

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
  }

  maus(dx, dy, rad) {
    const f = 0.0021 * W.maus;
    this.gier -= dx * f;
    this.nick -= dy * f * (W.mausYUmkehren ? -1 : 1);
    this.nick = Math.max(-1.25, Math.min(0.85, this.nick));
    if (rad) this.zoom = Math.max(0.5, Math.min(2.4, this.zoom * (rad > 0 ? 1.12 : 1 / 1.12)));
  }

  // Blickrichtung (normiert) und Rechts-Vektor auf dem Boden
  vorne(z) { return z.set(-Math.sin(this.gier), 0, -Math.cos(this.gier)); }

  folgen(dt, fuss, sofort = false) {
    this.zielIst += (this.ziel - this.zielIst) * Math.min(1, dt * 11);
    const fov = W.sichtfeld - 12 * this.zielIst;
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
    this.k.rotation.set(this.nick, this.gier, 0);
    // Wackeln: kleiner Versatz und etwas Drehung, klingt außen ab
    if (this.wackeln > 0.01) {
      const w = this.wackeln * 0.0025;
      this.k.position.x += (Math.random() - 0.5) * w; this.k.position.y += (Math.random() - 0.5) * w; this.k.position.z += (Math.random() - 0.5) * w;
      this.k.rotation.z += (Math.random() - 0.5) * w * 0.35;
    }
  }
}
