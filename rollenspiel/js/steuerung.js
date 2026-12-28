// Bewegung des Helden: Laufen relativ zur Kamera, Springen mit Kojotenzeit und Sprungpuffer, Doppelsprung in der Luft,
// kurzer Sprung beim frühen Loslassen, stärkere Schwerkraft beim Fallen, Rennen (Umschalt) und Gehen (X), fahrende Plattformen.
// Die Geschwindigkeit ist die Absicht des Spielers: Hänge, Stufen und Kanten bremsen sie nicht, nur Wände, die wirklich aufhalten.
import * as T from 'drei';
import { W } from './werte.js?v=n0.134';
import { STEIG_MAX, freieStrecke } from './physik.js?v=n0.134';

const klemm01 = x => Math.max(0, Math.min(1, x));
export const SCHALTER = { rennen: true, gehen: true };
const v2Max = v => Math.hypot(v.x, v.z) + 0.01;
const COS_STEIL = Math.cos(STEIG_MAX);   // Böden mit flacherer Normale sind zu steil zum Stehen
const RUTSCH_MAX = 11;                   // m/s entlang des Hangs
const UNTEN = new T.Vector3(0, -1, 0);

export class Steuerung {
  constructor(kapsel) {
    this.kapsel = kapsel;
    this.v = new T.Vector3();       // waagrechte Geschwindigkeit
    this.vy = 0;
    this.kojote = 0;
    this.puffer = 0;
    this.steigt = false;
    this.blick = 0;                 // Blickrichtung der Figur (Winkel um die Hochachse)
    this.dreh = 0;                  // Drehgeschwindigkeit
    this.drehV = 0;                 // Schwung beim Drehen zur Laufrichtung (rad/s)
    this.gehModus = false;
    this.sprungStart = 0; this.sprungHoechst = 0; this.letzterSprung = 0;
    this.amBoden = false;
    this.luftSprung = true;         // Doppelsprung noch frei
    this.ereignis = null;           // 'sprung' | 'doppel' | 'landung' | 'kante' | 'slide' | 'luftdash' (je Schritt; die Schleife sammelt es je Bild für Figur und Mitspieler)
    this.fallTempo = 0;             // Fallgeschwindigkeit bei der letzten Landung
    this.traeger = null;            // Plattform, auf der die Figur steht
    this.rennt = false;
    this.tempoEcht = 0;
    this.klettern = null;           // Hochziehen an einer Kante: { t, dauer, ziel, weg }
    this.rutscht = false;           // auf einem zu steilen Hang: rutscht bergab
    this.rutschS = 0;               // Tempo entlang der Falllinie (m/s)
    this.rutschQuer = 0;            // seitliches Lenken beim Rutschen (m/s)
    this.auslauf = 0;               // s nach dem Rutschen: weicher abbremsen
    this.senke = 0;                 // so weit liegt die Hangfläche unter dem Fußpunkt der Kapsel (für die Figur)
    // Eingriffe von außen (Kampf): Tempo-Faktor, feste Blickrichtung
    this.wind = null;   // { x, z } in m/s: ein Sturm schiebt den Helden, am Boden wie im Sprung
    this.mod = { tempo: 1, blick: null, schub: 0, weg: 0, locker: false };   // schub: Schritt nach vorn beim Angriff (m/s in Blickrichtung), weg: Ruck in m für diesen Schritt
    this.fuss = new T.Vector3();
    this._w = new T.Vector3(); this._f = new T.Vector3(); this._r = new T.Vector3(); this._d = new T.Vector3(); this._a = new T.Vector3();
  }

  bild(dt, e, kam, plattformen = []) {
    this.ereignis = null;
    // Wunschrichtung relativ zur Kamera
    const stick = e.stick;   // Daumenstick (touch.js): stufenlos, halb hinausgeschoben geht er langsamer
    const vor = stick ? -stick.y : (e.taste('KeyW') ? 1 : 0) - (e.taste('KeyS') ? 1 : 0);
    const seit = stick ? stick.x : (e.taste('KeyD') ? 1 : 0) - (e.taste('KeyA') ? 1 : 0);
    const f = kam.vorne(this._f), r = this._r.set(-f.z, 0, f.x);
    const wunsch = this._w.set(0, 0, 0).addScaledVector(f, vor).addScaledVector(r, seit);
    if (wunsch.lengthSq() > 1) wunsch.normalize();
    const richtung = this._d.copy(wunsch);
    if (SCHALTER.gehen && e.neu('KeyX')) this.gehModus = !this.gehModus;
    let tempo = W.laufen;
    if (SCHALTER.gehen && this.gehModus) tempo = W.gehen;
    // Im Fluss (wasser: Tiefe an den Füßen, start.js): ab 0,35 m Waten, voll ab 0,65 m; dann kein Rennen und höchstens 1,6 m/s
    const wat = klemm01(((this.wasser || 0) - 0.35) / 0.3);
    this.rennt = SCHALTER.rennen && (e.taste('ShiftLeft') || e.taste('ShiftRight')) && wat < 0.5;
    if (this.rennt) tempo = W.rennen;
    if (wat > 0) tempo += (Math.min(tempo, 1.6) - tempo) * wat;
    tempo *= this.mod.tempo;
    if (this.klamm > 0) { this.klamm -= dt; tempo *= 0.55; }   // im Eiswasser gelegen (kampf/eis.js)
    // Bei fester Blickrichtung (Zielen) rückwärts langsamer: Rückwärtsgehen hat kurze Schritte
    this.rueck = 0;
    if (this.mod.blick != null && wunsch.lengthSq() > 0.01) {
      const wl = Math.hypot(wunsch.x, wunsch.z);
      const vorn = (wunsch.x * Math.sin(this.blick) + wunsch.z * Math.cos(this.blick)) / wl;
      this.rueck = klemm01((-vorn - 0.25) / 0.6);
      tempo = Math.min(tempo, tempo + (W.rueckwaerts - tempo) * this.rueck);
    }

    // Hochziehen läuft: festen Weg abfahren (erst hoch, dann über die Kante), dann normal weiter
    if (this.klettern) return this.kletterSchritt(dt);
    // Kante greifen: in der Luft gegen eine Wand gedrückt, die oben eine begehbare Kante hat
    if (!this.amBoden && wunsch.lengthSq() > 0.25 && this.vy < 5 && this.kapsel.waende.length) {
      const wl = Math.hypot(wunsch.x, wunsch.z), wx = wunsch.x / wl, wz = wunsch.z / wl;
      if (this.kapsel.waende.some(n => n.x * wx + n.z * wz < -0.5)) {
        const k = this.kapsel.kante(wx, wz);
        if (k) {
          this.klettern = { t: 0, dauer: 0.32 + k.y * 0.12, ziel: k, weg: { x: 0, y: 0, z: 0 } };
          this.blick = Math.atan2(wx, wz);
          this.v.set(0, 0, 0); this.vy = 0; this.steigt = false;
          this.ereignis = 'kante';
          return this.kletterSchritt(dt);
        }
      }
    }

    // Zu steiler Hang unter den Füßen: rutschen (bergab schneller werden, quer etwas lenken, kein Sprung, kein Hochlaufen)
    const ug = this.vy <= 0.5 && !this.traeger ? this.kapsel.untergrund() : null;
    const warRutsch = this.rutscht;
    // rutschig (Zeltdächer): abrutschen, auch wo die Fläche flach genug zum Stehen wäre
    this.rutscht = !!(ug && ug.n.y > 0.17 && (ug.n.y < COS_STEIL || (ug.rutschig && ug.n.y < 0.97)) && ug.t < this.kapsel.radius / ug.n.y + 0.12);
    let bergab = null;
    if (this.rutscht) {
      const n = ug.n, sinT = Math.hypot(n.x, n.z), cosT = n.y, bx = n.x / sinT, bz = n.z / sinT;
      bergab = { x: bx, z: bz };
      // Einstieg: die jetzige Bewegung entlang der Falllinie mitnehmen
      if (!warRutsch) { this.rutschS = Math.max(0, (this.v.x * bx + this.v.z * bz) * cosT - this.vy * sinT); this.rutschQuer = 0; this.sprungStart = this.sprungHoechst = this.fuss.y; }
      this.rutschS = Math.min(RUTSCH_MAX, Math.max(0, this.rutschS + Math.max(ug.rutschig ? 2.5 : -99, W.schwerkraft * sinT - 3) * dt));
      const quer = wunsch.x * -bz + wunsch.z * bx;
      this.rutschQuer += (quer * 2.6 - this.rutschQuer) * Math.min(1, dt * 6);
      this.v.set(bx * this.rutschS * cosT - bz * this.rutschQuer, 0, bz * this.rutschS * cosT + bx * this.rutschQuer);
      this.vy = -this.rutschS * sinT;
      this.puffer = 0; this.kojote = 0;
      this.auslauf = 0.45;
    } else this.auslauf = Math.max(0, this.auslauf - dt);
    // Für Figur und Haltung: erst nach 0,1 s Rutschen und noch 0,15 s danach (kein Flackern an Kanten und am Hangfuß)
    this.rutschZeit = this.rutscht ? (this.rutschZeit || 0) + dt : 0;
    this.rutschNach = this.rutscht ? 0.15 : Math.max(0, (this.rutschNach || 0) - dt);
    this.rutschBild = (this.rutschBild && this.rutschNach > 0) || this.rutschZeit > 0.1;
    // Slide nach vorn (C): aus dem Lauf flach nach vorn rutschen, wird langsamer; Sprung bricht ihn ab und nimmt den Schwung mit
    if (e.neu('KeyC')) this.slideWunsch = 0.15; else this.slideWunsch = Math.max(0, (this.slideWunsch || 0) - dt);
    this.slidePause = Math.max(0, (this.slidePause || 0) - dt);
    this.luftDashPause = Math.max(0, (this.luftDashPause || 0) - dt);
    const vS = Math.hypot(this.v.x, this.v.z);
    if (!this.slide && this.slideWunsch > 0 && this.amBoden && !this.rutscht && vS > 3.5 && this.slidePause <= 0) {
      this.slide = { t: 0, dauer: 0.85, x: this.v.x / vS, z: this.v.z / vS, v0: Math.max(vS + 2.5, W.rennen + 1.5) };
      this.slideWunsch = 0; this.ereignis = 'slide';
    }
    if (this.slide) {
      const S = this.slide; S.t += dt;
      const u = Math.min(1, S.t / S.dauer), v = S.v0 * (1 - 0.6 * u * u);
      // leicht lenken mit der Eingabe
      const quer = wunsch.x * -S.z + wunsch.z * S.x;
      S.x += -S.z * quer * dt * 1.2; S.z += S.x * quer * dt * 1.2; const l = Math.hypot(S.x, S.z); S.x /= l; S.z /= l;
      this.v.set(S.x * v, 0, S.z * v);
      if (u >= 1 || !this.amBoden || this.rutscht) { this.slide = null; this.slidePause = Math.max(0.35, W.dashPause); }
    }
    // Dash (Fähigkeiten): fährt weite m in dauer s, bremst zum Ende hin; sprung = kleiner Hüpfer dabei (Schlag von oben)
    if (this.dash) {
      const D = this.dash; D.t += dt;
      const u = Math.min(1, D.t / D.dauer), v = D.v * (1.35 - 0.7 * u);
      this.v.x = D.x * v; this.v.z = D.z * v;
      if (u >= 1) { this.dash = null; this.v.x *= 0.35; this.v.z *= 0.35; }
    }
    // Luft-Dash (Reel 192): in der Luft Umschalt neu drücken: kurzer Stoß in Eingabe- oder Blickrichtung, einmal je Flug;
    // der Schwung bleibt danach (siehe Überschuss unten), die Schwerkraft setzt während des Stoßes aus
    if (this.amBoden) this.luftDashFrei = true;
    this.luftZeit = this.amBoden ? 0 : (this.luftZeit || 0) + dt;
    this.dashNach = Math.max(0, (this.dashNach || 0) - dt);
    if (W.luftdash > 0 && SCHALTER.rennen && !this.amBoden && !this.rutscht && !this.dash && !this.luftDash && this.luftDashFrei !== false
      && this.luftZeit > 0.06 && this.luftDashPause <= 0 && (e.neu('ShiftLeft') || e.neu('ShiftRight'))) {
      const wl = Math.hypot(wunsch.x, wunsch.z);
      const dx = wl > 0.1 ? wunsch.x / wl : f.x, dz = wl > 0.1 ? wunsch.z / wl : f.z;
      const v0 = Math.max(Math.hypot(this.v.x, this.v.z), W.rennen * this.mod.tempo) + W.luftdash;
      this.luftDash = { t: 0, dauer: 0.18, x: dx, z: dz, v: v0 };
      this.luftDashFrei = false; this.steigt = false; this.ereignis = 'luftdash'; this.luftDashPause = W.dashPause;
    }
    if (this.luftDash) {
      const D = this.luftDash; D.t += dt;
      this.v.set(D.x * D.v, 0, D.z * D.v);
      if (D.t >= D.dauer || this.amBoden || this.klettern) { this.luftDash = null; this.v.multiplyScalar(0.88); this.dashNach = 0.35; }
    }
    this.rutschBild = this.rutschBild || !!this.slide;
    // Slide auf ebenem Boden: der Slide-Clip liegt schon am Boden (Hüfte auf Bodenhöhe), nichts absenken
    const senkeZiel = this.slide ? 0 : this.rutscht && this.rutschBild ? Math.min(0.35, this.kapsel.radius / ug.n.y - this.kapsel.radius) : 0;
    this.senke += (senkeZiel - this.senke) * Math.min(1, dt * 12);

    // Beschleunigen und Bremsen (in der Luft nur ein Teil davon)
    const ziel = wunsch.multiplyScalar(tempo);
    // Überschuss-Tempo (Luft-Dash, Slide, Hang, Doppelsprung): solange die Eingabe grob in Laufrichtung zeigt, lenkt sie nur
    // und das Tempo sinkt langsam (am Boden 14, in der Luft 2,5 m/s²) statt sofort auf das Lauftempo (Reel 192/193: Schwung bleibt)
    const wi = this.wind, vx = this.v.x - (wi?.x || 0), vz = this.v.z - (wi?.z || 0);   // was der Wind schiebt, ist kein eigener Schwung
    const vh = Math.min(Math.hypot(vx, vz), Math.hypot(this.v.x, this.v.z)), zl = Math.hypot(ziel.x, ziel.z);
    if (zl > 0.01 && vh > zl + 0.05 && ziel.x * vx + ziel.z * vz > 0.5 * vh * zl) {
      ziel.multiplyScalar(Math.max(zl, vh - (this.amBoden ? 14 : 2.5) * dt) / zl);
    }
    // Ausfallschritt beim Hieb: zusätzlicher Zug nach vorn, kräftig beschleunigt
    if (this.mod.schub && this.amBoden) { ziel.x += Math.sin(this.blick) * this.mod.schub; ziel.z += Math.cos(this.blick) * this.mod.schub; }
    if (wi) { ziel.x += wi.x; ziel.z += wi.z; }   // Sturm (kampf/sturmbruecke.js): dagegen kommt man nur langsam an
    const hat = ziel.lengthSq() > 0.0001;
    this.will = hat; this.lenkt = hat ? 0.45 : Math.max(0, (this.lenkt || 0) - dt);
    this.haelt = !hat && this.lenkt > 0 && this.amBoden && !this.rutscht && !this.slide && !this.dash && !this.auslauf;   // losgelassen: bremst bis zum Stehen (für die Figur)
    let a = this.greift(ziel, hat);
    // Blankes Eis (Kaltfjord, glattBei setzt start.js): die Füße greifen kaum, man gleitet aus und dreht weit. Rauer Schnee darauf bremst wie Boden
    this.glatt = this.amBoden && this.glattBei ? this.glattBei(this.fuss.x, this.fuss.y, this.fuss.z) : 0;
    if (this.glatt > 0) a += (W.greifen * (hat ? 0.26 : 0.12) - a) * this.glatt;
    if (this.mod.schub) a = Math.max(a, 60);
    if (wi) a = W.greifen;
    // Umkehren: erst abbremsen (Masse), dann anlaufen
    if (hat && this.v.lengthSq() > 1 && ziel.dot(this.v) < 0) a = Math.max(a, W.wenden);
    if (!this.amBoden) a = W.greifen * W.luftkontrolle;
    if (this.auslauf > 0 && !hat) a = Math.min(a, 24);                 // nach dem Rutschen unten auslaufen statt abrupt stehen
    if (this.dashNach > 0 && !hat && !this.amBoden) a *= 0.08; // nach dem Luft-Dash ohne Eingabe weiterfliegen
    // Unten gegen einen zu steilen Hang: wie gegen eine Wand, nicht ein Stück hinauf und wieder herunter
    const st = !this.rutscht && this.amBoden ? this.kapsel.steil : null;
    // Tiefes Wasser (kein Schwimmen): wer watet, kommt über 1,2 m Tiefe nicht weiter, wie gegen einen Hang; zum Ufer hin frei
    if (this.tiefeBei && (this.wasser || 0) > 0.3 && this.amBoden) {
      const T = this.tiefeBei, x = this.fuss.x, z = this.fuss.z, d = 0.6;
      const gx = T(x + d, z) - T(x - d, z), gz = T(x, z + d) - T(x, z - d), gl = Math.hypot(gx, gz), zl = Math.hypot(ziel.x, ziel.z);
      if (gl > 1e-4) {
        const nx = -gx / gl, nz = -gz / gl;   // zum flacheren Wasser
        const vorn = zl > 0.01 ? T(x + ziel.x / zl * 0.7, z + ziel.z / zl * 0.7) : 0;
        if (vorn > 1.2) {
          const dz = ziel.x * nx + ziel.z * nz; if (dz < 0) { ziel.x -= dz * nx; ziel.z -= dz * nz; }
          const dv0 = this.v.x * nx + this.v.z * nz; if (dv0 < 0) { this.v.x -= dv0 * nx; this.v.z -= dv0 * nz; }
        }
        if (T(x, z) > 1.35) { ziel.x += nx * 1.5; ziel.z += nz * 1.5; }   // schon zu tief: sanft zurück
      }
    }
    if (st) {
      const dz = ziel.x * st.x + ziel.z * st.z; if (dz < 0) { ziel.x -= dz * st.x; ziel.z -= dz * st.z; }
      const dv0 = this.v.x * st.x + this.v.z * st.z; if (dv0 < 0) { this.v.x -= dv0 * st.x; this.v.z -= dv0 * st.z; }
    }
    const dv = ziel.sub(this.v);
    const schritt = a * dt;
    if (!this.rutscht && !this.slide && !this.dash && !this.luftDash) { if (dv.length() <= schritt) this.v.add(dv); else this.v.addScaledVector(dv.normalize(), schritt); }

    // Springen
    if (e.neu('Space')) this.puffer = W.puffer;
    else this.puffer = Math.max(0, this.puffer - dt);
    this.kojote = this.amBoden ? W.kojote : Math.max(0, this.kojote - dt);
    if (this.amBoden) this.luftSprung = true;
    if (this.puffer > 0 && this.kojote > 0 && (this.wasser || 0) < 0.7) {   // ab 0,7 m Wasser kein Sprung
      this.vy = Math.sqrt(2 * W.schwerkraft * W.sprunghoehe);
      if (this.traeger && this.traeger.delta.y > 0 && dt > 0) this.vy += this.traeger.delta.y / dt;   // Aufzug gibt Schwung mit
      this.puffer = 0; this.kojote = 0;
      this.steigt = true;
      this.kapsel.bodenfang(false);
      this.sprungStart = this.fuss.y; this.sprungHoechst = this.fuss.y;
      this.ereignis = 'sprung';
    } else if (e.neu('Space') && !this.amBoden && this.luftSprung && W.doppelsprung > 0) {
      // Doppelsprung: neuer Schwung nach oben, die Richtung folgt der Eingabe
      this.vy = Math.sqrt(2 * W.schwerkraft * W.doppelsprung);
      this.luftSprung = false; this.puffer = 0;
      this.steigt = true;
      this.kapsel.bodenfang(false);
      if (hat) {
        const v0 = Math.max(Math.hypot(this.v.x, this.v.z), tempo * 0.85);
        const d = richtung.setY(0).normalize();
        this.v.set(d.x * v0, 0, d.z * v0);
      }
      this.ereignis = 'doppel';
    }
    // Früh losgelassen: Steigen abbremsen (kleiner Sprung)
    if (this.steigt && this.vy > 0 && !e.taste('Space')) { this.vy *= W.kurzsprung; this.steigt = false; }
    if (this.vy <= 0) this.steigt = false;

    const g = this.vy > 0 ? W.schwerkraft : W.schwerkraft * W.fallfaktor;
    if (this.rutscht) { /* Tempo kommt aus dem Hang */ }
    else if (this.amBoden && this.vy <= 0) this.vy = -1;      // am Boden leicht andrücken, das Fangen hält die Füße am Boden
    else if (this.luftDash) this.vy = 0.3;                     // Luft-Dash: kurz gerade durch die Luft
    else this.vy = Math.max(-W.maxfall, this.vy - g * dt);

    // Fahrende Plattformen: Lage vor diesem Schritt mit den Füßen vergleichen (nicht über Kontakte, die flackern)
    const fu = this.fuss, rad = this.kapsel.radius;
    let traeger = null, schieber = null;
    for (const pl of plattformen) {
      const h = pl.halb;
      const ax = pl.p.x - pl.delta.x, ay = pl.p.y - pl.delta.y, az = pl.p.z - pl.delta.z;
      const drauf = Math.abs(fu.x - ax) < h.x + rad * 0.6 && Math.abs(fu.z - az) < h.z + rad * 0.6;
      const oben = ay + h.y;
      if (drauf && this.vy <= 0.5 && fu.y > oben - 0.25 && fu.y < oben + 0.3) { traeger = pl; continue; }
      // Seitlich angeschoben: die Plattform fährt in die Figur hinein
      const neu = Math.abs(fu.x - pl.p.x) < h.x + rad + 0.02 && Math.abs(fu.z - pl.p.z) < h.z + rad + 0.02;
      if (neu && fu.y < pl.p.y + h.y - 0.05 && fu.y + 1.8 > pl.p.y - h.y) schieber = pl;
    }

    // Bewegen
    const soll = { x: this.v.x * dt, y: this.vy * dt, z: this.v.z * dt };
    if (this.mod.weg) { soll.x += Math.sin(this.blick) * this.mod.weg; soll.z += Math.cos(this.blick) * this.mod.weg; }   // Kombo-Dash aus dem Clip
    let minY = null;
    if (traeger) {
      soll.x += traeger.delta.x; soll.z += traeger.delta.z;
      if (this.vy <= 0) { soll.y = traeger.delta.y - 0.002; minY = traeger.p.y + traeger.halb.y; }
    } else if (schieber) { soll.x += schieber.delta.x; soll.z += schieber.delta.z; }
    const warBoden = this.amBoden;
    // Die tragende Plattform zählt beim Abgleich nicht (ihr Collider steht noch an der alten Stelle); minY hält die Füße oben
    const m = this.kapsel.bewegen(soll, traeger ? traeger.collider : null, minY, dt);
    this.amBoden = (this.kapsel.amBoden || !!traeger) && this.vy <= 0 && !this.rutscht;
    if (this.vy > 0 && m.y < soll.y * 0.5) this.vy = 0;       // Kopf gestoßen
    // Eingeklemmt in der Luft, etwa zwischen einem Gegner und einer Wand: Er sinkt nicht, also darf auch kein Falltempo wachsen (sonst kostet das Aufkommen bis zu 90 Leben)
    this.klemmt = !this.amBoden && !this.rutscht && this.vy < -2 && m.y > soll.y * 0.25 ? (this.klemmt || 0) + dt : 0;
    if (this.klemmt > 0.1) this.vy = -2;
    if (this.amBoden) { this.kapsel.bodenfang(true); if (traeger) this.vy = 0; }
    // An Wänden: nur wenn eine Wand die Bewegung wirklich aufgehalten hat, den Anteil in die Wand hinein wegnehmen.
    for (const n of this.kapsel.waende) {
      const will = soll.x * n.x + soll.z * n.z, kam2 = m.x * n.x + m.z * n.z;
      if (will > -1e-5 || kam2 < will * 0.5) continue;
      const d = this.v.x * n.x + this.v.z * n.z;
      if (d < 0) { this.v.x -= d * n.x; this.v.z -= d * n.z; }
    }
    this.traeger = traeger;
    // Echtes Tempo über Grund (ohne Mitfahren) für die Gang-Animation: an einer Wand läuft die Figur nicht auf der Stelle
    if (dt > 0) {
      const ex = m.x - (traeger ? traeger.delta.x : 0), ez = m.z - (traeger ? traeger.delta.z : 0);
      const echt = Math.min(Math.hypot(ex, ez) / dt, v2Max(this.v));
      this.tempoEcht += (echt - this.tempoEcht) * Math.min(1, dt * 24);
    }
    if (!warBoden && this.amBoden) { this.letzterSprung = this.sprungHoechst - this.sprungStart; this.ereignis = 'landung'; this.fallTempo = -(this.vyVorher || 0); }
    this.vyVorher = this.vy;

    // Blickrichtung der Figur: weich zur Laufrichtung drehen (oder zur festen Richtung, z. B. beim Zielen)
    const v2 = Math.hypot(this.v.x, this.v.z);
    const alt = this.blick;
    let zielBlick = null;
    if (this.mod.blick != null) zielBlick = this.mod.blick;
    else if (bergab) zielBlick = Math.atan2(bergab.x, bergab.z);   // beim Rutschen mit dem Gesicht bergab
    else if (this.slide) zielBlick = Math.atan2(this.slide.x, this.slide.z);
    else if (this.dash) zielBlick = Math.atan2(this.dash.x, this.dash.z);
    else if (v2 > 0.3 && hat) zielBlick = Math.atan2(this.v.x, this.v.z);
    if (zielBlick != null) {
      let d = zielBlick - this.blick;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const fest = this.mod.blick != null;
      // Zielen im Stand (Fernkampf, Zauber): kleine Abweichungen nimmt der Oberkörper, die Beine drehen erst ab 40° ganz nach
      if (fest && this.mod.locker && v2 < 0.3) {
        if (Math.abs(d) > 0.7) this.nachdrehen = true;
        if (this.nachdrehen) { if (Math.abs(d) < 0.04) this.nachdrehen = false; } else d = 0;
      } else this.nachdrehen = false;
      // weich, aber mit Höchstgeschwindigkeit, damit schnelle Kehren nicht zucken; beim Zielen ruhiger, damit die Figur nicht ruckartig herumreißt
      const max = (fest ? (this.mod.locker ? 9 : 14) : v2 < 2.5 ? 20 : 14) * dt;
      if (fest || bergab || this.slide || this.dash) this.blick += Math.max(-max, Math.min(max, d * Math.min(1, dt * (fest ? 10 : 30))));
      else {   // Drehen mit Schwung: gedämpfte Feder, die Drehung fängt weich an und läuft weich aus
        const k = W.drehen, w = Math.exp(-k * dt), h = (this.drehV - k * d) * dt;
        this.blick += Math.max(-max, Math.min(max, d + (h - d) * w)); this.drehV = (this.drehV - k * h) * w;
      }
    }
    let dd = this.blick - alt; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
    this.dreh = dt > 0 ? dd / dt : 0;
    if (zielBlick == null || this.mod.blick != null) this.drehV = 0;
    return v2;
  }

  // Wie kräftig die Füße greifen (m/s²). Anlaufen und Anhalten brauchen einen Schritt, der Körper hat Gewicht. Im Kampf, bei festem Blick und
  // wo es in Laufrichtung hinuntergeht, steht die Figur dagegen sofort: niemand rutscht beim Loslassen über eine Kante
  greift(ziel, hat) {
    const v = Math.hypot(this.v.x, this.v.z), z = Math.hypot(ziel.x, ziel.z);
    if (this.mod.blick != null || this.mod.tempo < 1 || this.mod.schub || (this.wasser || 0) > 0.35) return W.greifen;
    const gleich = v > 0.3 && z > 0.01 ? (ziel.x * this.v.x + ziel.z * this.v.z) / (v * z) : hat ? 1 : -1;   // 1 = weiter geradeaus
    if (v > 1 && gleich < 0.7 && this.abgrund(v)) return W.greifen;
    // Solange jemand hinter ihm her ist (kampf setzt waffen.js), zählt das Ausweichen mehr als das Gewicht: kürzerer Anlauf, kürzerer Bremsweg
    const wach = this.kampf ? W.wach : 0;
    if (!hat) return this.lenkt > 0 ? W.bremsen + (W.greifen - W.bremsen) * wach : W.greifen;   // weggestoßen: der Rückstoß bleibt so kurz wie bisher
    // Die ersten Schritte greifen stark, dann wird es zum vollen Tempo hin gemächlicher
    const an = W.beschleunigung * (1 - 0.45 * klemm01((v - 2.5) / 2)), a = an + (Math.max(an, W.wenden) - an) * klemm01((1 - gleich) * 2.5);
    return a + (W.greifen - a) * wach;
  }
  // Fehlt auf dem Bremsweg der Boden?
  abgrund(v) {
    const k = this.kapsel; if (!k.welt) return false;
    const s = (v * v / (2 * W.bremsen) + 0.35) / v;
    for (const t of [0.5, 1]) if (freieStrecke(k.welt, this._a.set(this.fuss.x + this.v.x * s * t, this.fuss.y + 0.6, this.fuss.z + this.v.z * s * t), UNTEN, 1.5, k.collider) >= 1.5) return true;
    return false;
  }

  kletterSchritt(dt) {
    const k = this.klettern;
    k.t = Math.min(k.dauer, k.t + dt);
    const u = k.t / k.dauer;
    // erst 70 % der Zeit hoch (weich), dann über die Kante nach vorn
    const hoch = u < 0.7 ? 1 - (1 - u / 0.7) ** 2 : 1;
    const vor = u < 0.55 ? 0 : Math.min(1, (u - 0.55) / 0.45);
    const soll = { x: k.ziel.x * vor, y: k.ziel.y * hoch, z: k.ziel.z * vor };
    this.kapsel.schieben({ x: soll.x - k.weg.x, y: soll.y - k.weg.y, z: soll.z - k.weg.z });
    k.weg = soll;
    this.dreh = 0;
    this.tempoEcht = 0;
    this.amBoden = false;
    if (k.t >= k.dauer) { this.klettern = null; this.amBoden = true; this.kapsel.bodenfang(true); this.luftSprung = true; this.ereignis = 'landung'; this.fallTempo = 0; }
    return 0;
  }

  // Nach dem Physikschritt: Fußpunkt lesen, Sprunghöhe messen
  nachher() {
    this.kapsel.fuss(this.fuss);
    if (!this.amBoden) this.sprungHoechst = Math.max(this.sprungHoechst, this.fuss.y);
  }

  dashStart(richtung, weite, dauer, sprung = false) {
    const l = Math.hypot(richtung.x, richtung.z) || 1;
    this.dash = { t: 0, dauer: Math.max(0.05, dauer), x: richtung.x / l, z: richtung.z / l, v: weite / Math.max(0.05, dauer) };
    this.slide = null;
    if (sprung && this.amBoden) { this.vy = Math.max(this.vy || 0, 4.6); this.kojote = 0; this.kapsel.bodenfang(false); this.sprungStart = this.sprungHoechst = this.fuss.y; this.ereignis = 'sprung'; }
  }

  zurueck(p, blick) {
    this.klettern = null; this.kapsel.halt = null; this.luftSprung = true; this.rutscht = false; this.senke = 0; this.auslauf = 0; this.slide = null; this.dash = null; this.luftDash = null; this.dashNach = 0; this.luftDashPause = 0; this.slidePause = 0;
    this.kapsel.setzen(p);
    this.v.set(0, 0, 0); this.vy = 0;
    this.blick = blick; this.fuss.copy(p);
    this.versetzt = true;           // für die Grafik: nicht von der alten Stelle herübergleiten
  }
  // Übertritt durch einen Riss (arena.js): um d verschieben, Tempo, Blick und alles andere bleiben
  versetzen(d) { this.fuss.add(d); this.kapsel.setzen(this.fuss); this.versetzt = true; }
}
