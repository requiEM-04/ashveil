// Bewegung des Helden: Laufen relativ zur Kamera, Springen mit Kojotenzeit und Sprungpuffer,
// kurzer Sprung beim frühen Loslassen, stärkere Schwerkraft beim Fallen, Rennen (Umschalt) und Gehen (C), fahrende Plattformen.
import * as T from 'drei';
import { W } from './werte.js?v=n0.1';

export const SCHALTER = { rennen: true, gehen: true };

export class Steuerung {
  constructor(kapsel) {
    this.kapsel = kapsel;
    this.v = new T.Vector3();       // waagrechte Geschwindigkeit
    this.vy = 0;
    this.kojote = 0;
    this.puffer = 0;
    this.steigt = false;
    this.blick = 0;                 // Blickrichtung der Figur (Winkel um die Hochachse)
    this.dreh = 0;                  // Drehgeschwindigkeit (für das Neigen)
    this.gehModus = false;
    this.sprungStart = 0; this.sprungHoechst = 0; this.letzterSprung = 0;
    this.amBoden = false;
    this.fuss = new T.Vector3();
    this._w = new T.Vector3(); this._f = new T.Vector3(); this._r = new T.Vector3();
  }

  bild(dt, e, kam, plattformen = []) {
    // Wunschrichtung relativ zur Kamera
    const vor = (e.taste('KeyW') ? 1 : 0) - (e.taste('KeyS') ? 1 : 0);
    const seit = (e.taste('KeyD') ? 1 : 0) - (e.taste('KeyA') ? 1 : 0);
    const f = kam.vorne(this._f), r = this._r.set(-f.z, 0, f.x);
    const wunsch = this._w.set(0, 0, 0).addScaledVector(f, vor).addScaledVector(r, seit);
    if (wunsch.lengthSq() > 1) wunsch.normalize();
    if (SCHALTER.gehen && e.neu('KeyC')) this.gehModus = !this.gehModus;
    let tempo = W.laufen;
    if (SCHALTER.gehen && this.gehModus) tempo = W.gehen;
    if (SCHALTER.rennen && (e.taste('ShiftLeft') || e.taste('ShiftRight'))) tempo = W.rennen;

    // Beschleunigen und Bremsen (in der Luft nur ein Teil davon)
    const ziel = wunsch.multiplyScalar(tempo);
    const hat = ziel.lengthSq() > 0.0001;
    let a = hat ? W.beschleunigung : W.bremsen;
    if (!this.amBoden) a *= W.luftkontrolle;
    const dv = ziel.sub(this.v);
    const schritt = a * dt;
    if (dv.length() <= schritt) this.v.add(dv); else this.v.addScaledVector(dv.normalize(), schritt);

    // Springen
    if (e.neu('Space')) this.puffer = W.puffer;
    else this.puffer = Math.max(0, this.puffer - dt);
    this.kojote = this.amBoden ? W.kojote : Math.max(0, this.kojote - dt);
    if (this.puffer > 0 && this.kojote > 0) {
      this.vy = Math.sqrt(2 * W.schwerkraft * W.sprunghoehe);
      this.puffer = 0; this.kojote = 0;
      this.steigt = true;
      this.kapsel.bodenfang(false);
      this.sprungStart = this.fuss.y; this.sprungHoechst = this.fuss.y;
    }
    // Früh losgelassen: Steigen abbremsen (kleiner Sprung)
    if (this.steigt && this.vy > 0 && !e.taste('Space')) { this.vy *= W.kurzsprung; this.steigt = false; }
    if (this.vy <= 0) this.steigt = false;

    const g = this.vy > 0 ? W.schwerkraft : W.schwerkraft * W.fallfaktor;
    if (this.amBoden && this.vy <= 0) this.vy = -2;           // am Boden andrücken
    else this.vy = Math.max(-W.maxfall, this.vy - g * dt);

    // Bewegen
    const soll = { x: this.v.x * dt, y: this.vy * dt, z: this.v.z * dt };
    // Auf einer fahrenden Plattform fährt die Figur mit
    const pl = this.kapsel.untergrund != null && plattformen.find(p => p.collider.handle === this.kapsel.untergrund);
    if (pl && this.amBoden) { soll.x += pl.delta.x; soll.y += pl.delta.y; soll.z += pl.delta.z; }
    const warBoden = this.amBoden;
    const m = this.kapsel.bewegen(soll);
    this.amBoden = this.kapsel.amBoden && this.vy <= 0;
    if (this.vy > 0 && m.y < soll.y * 0.5) this.vy = 0;       // Kopf gestoßen
    if (this.amBoden) this.kapsel.bodenfang(true);
    // An Wänden verlorene Geschwindigkeit nicht aufstauen
    const mx = pl && this.amBoden ? m.x - pl.delta.x : m.x, mz = pl && this.amBoden ? m.z - pl.delta.z : m.z;
    if (dt > 0) { this.v.x = mx / dt * 0.6 + this.v.x * 0.4; this.v.z = mz / dt * 0.6 + this.v.z * 0.4; }
    if (!warBoden && this.amBoden) this.letzterSprung = this.sprungHoechst - this.sprungStart;

    // Blickrichtung der Figur: zur Laufrichtung drehen
    const v2 = Math.hypot(this.v.x, this.v.z);
    const alt = this.blick;
    if (v2 > 0.25 && hat) {
      const zielBlick = Math.atan2(this.v.x, this.v.z);
      let d = zielBlick - this.blick;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.blick += d * Math.min(1, dt * W.drehen);
    }
    let dd = this.blick - alt; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
    this.dreh = dt > 0 ? dd / dt : 0;
    return v2;
  }

  // Nach dem Physikschritt: Fußpunkt lesen, Sprunghöhe messen
  nachher() {
    this.kapsel.fuss(this.fuss);
    if (!this.amBoden) this.sprungHoechst = Math.max(this.sprungHoechst, this.fuss.y);
  }

  zurueck(p, blick) {
    this.kapsel.setzen(p);
    this.v.set(0, 0, 0); this.vy = 0;
    this.blick = blick; this.fuss.copy(p);
  }
}
