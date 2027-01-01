// Kamera hinter dem Helden, leicht über die rechte Schulter. Die Maus dreht (gefangen), das Mausrad zoomt.
// Stößt die Kamera an eine Wand, rückt sie sofort heran und gleitet danach weich zurück.
import * as T from 'drei';
import { W } from './werte.js?v=n0.136';
import { freieKugel } from './physik.js?v=n0.136';
import { RUHE } from './ruhe.js?v=n0.136';

const KUGEL = 0.2, UNTEN = new T.Vector3(0, -1, 0), OBEN = new T.Vector3(0, 1, 0), KLEBT = 0.9;   // KLEBT: näher als so (m) an den Helden gedrückt, zeigt eine Kamerafahrt nur Wand

export class Verfolger {
  constructor(kamera, welt, ohne) {
    this.k = kamera;
    this.welt = welt;
    this.ohne = ohne;            // Collider des Helden (zählt nicht als Hindernis)
    this.zweite = null;          // Kamera-Wände (kamerawand.js): Sichtform der Bausatz-Teile, stößt nur die Kamera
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
    this.ego = 0; this.egoIst = 0; this.eng = false; this.auge = new T.Vector3(); this._auge = new T.Vector3(); this._augeDa = false;
    // ruhige Ego-Sicht: Augenpunkt relativ zur Figur (wurzel = Fußpunkt der Hülle, dreh = ihre Gier), stark geglättet
    this.augeWurzel = null; this.augeDreh = 0; this._aug = new T.Vector3(); this._augZiel = new T.Vector3(); this._Y = new T.Vector3(0, 1, 0);
    this._q = new T.Quaternion(); this._m = new T.Matrix4(); this._a = new T.Vector3(); this._b = new T.Vector3();
    this._piv = new T.Vector3(); this._rk = new T.Vector3(); this._h = new T.Vector3(); this._g = new T.Vector3(); this._w = new T.Vector3();
    this.richt = new T.Vector3();
  }

  // Wie weit kommt die Kamera (Kugel 0,2 m) von a in Richtung r? Collider der Welt und Kamera-Wände
  frei(a, r, max, streng = false) { return freieKugel(this.welt, a, r, max, KUGEL, this.ohne, this.zweite, streng); }

  schmal(s, rueck, rechts, soll) {
    const q = this._sch ??= new T.Vector3(), z = this._scz ??= new T.Vector3();
    if (this.frei(q.copy(s).addScaledVector(rueck, soll), z.copy(rueck).negate(), 0.7) < 0.69) return false;
    // je Seite reicht ein freier Weg in 0,55, 0,95 oder 1,3 m: so gilt die Säule auch noch, wenn sie beim Drehen aus der Mitte wandert
    const vorbei = w => this.frei(s, z.copy(rechts).multiplyScalar(Math.sign(w)), Math.abs(w)) > Math.abs(w) - 0.05 && this.frei(q.copy(s).addScaledVector(rechts, w), rueck, soll) > soll * 0.92;
    return [1, -1].every(w => vorbei(0.55 * w) || vorbei(0.95 * w) || vorbei(1.3 * w));
  }

  // punkte wie oben; rahmen() liefert { p: Fußpunkt, blick: Blickwinkel des Helden }
  // Steht der Held so in der Ecke, dass jede Bahn großteils an der Wand klebt, bleibt die Kamera hinter ihm
  kinoStart(punkte, rahmen) { const bahn = this.freieBahn(punkte, rahmen()); if (!bahn) return; this.kino = { t: 0, punkte: bahn, rahmen }; this.kinoAus = null; }
  // Vier Bahnen stehen zur Wahl: wie vorgegeben oder gespiegelt, auf Brusthöhe oder über die Köpfe gehoben. Es gilt die, auf der am
  // wenigsten Gegner (imWeg liefert ihre Fußpunkte) und Wände zwischen Held und Kamera stehen.
  freieBahn(punkte, { p, blick }) {
    const leute = (this.imWeg?.() || []).filter(g => Math.hypot(g.x - p.x, g.z - p.z) < 6);
    const c = Math.cos(blick), s = Math.sin(blick), brust = new T.Vector3(p.x, p.y + 1.3, p.z), r = new T.Vector3();
    if (this.eng) punkte = punkte.map(([t, [x, y, z], ...rest]) => [t, [x * 0.45, y, z], ...rest]);   // enge Räume: im Gang vor und hinter dem Helden bleiben, statt seitlich an der Wand zu kleben
    const enge = (qx, qy, qz) => {   // 0 frei; bis 1 für einen Gegner im Bild, bis 1,5 für eine Wand dicht am Helden
      const x = qx * c + qz * s, z = qz * c - qx * s, l = Math.hypot(x, z) || 1;
      const g = leute.reduce((n, g) => { const gx = g.x - p.x, gz = g.z - p.z, vor = (gx * x + gz * z) / l; return vor > 0.3 && vor < l + 0.7 ? Math.max(n, 1 - Math.abs(gx * z - gz * x) / l / 1.1) : n; }, 0);
      r.set(x, qy - 1.3, z); const weit = r.length(), frei = this.frei(brust, r.divideScalar(weit), weit); proben++; if (frei < Math.min(weit, KLEBT)) klebt++;
      return Math.max(0, g) * (qy > 2.5 ? 0.3 : 1) + Math.max(0, 1.7 - frei) / 1.7 * 1.5;
    };
    const lage = ([x, y, z], m, h) => [x * m, h && z > 0 ? Math.max(y, 2.6) : y, z];
    let beste = null, proben = 0, klebt = 0;
    for (const [m, h] of [[1, 0], [-1, 0], [1, 1], [-1, 1]]) {
      if (h && this.eng) continue;   // enge Räume: unter der Decke bleiben
      let n = h * 0.3 + (m < 0 ? 0.05 : 0); proben = klebt = 0;
      punkte.forEach(([, a, , art], i) => { const q = lage(a, m, h), w = art !== 'halten' && punkte[i + 1] && lage(punkte[i + 1][1], m, h); n += enge(...q); if (w) n += enge(...q.map((v, k) => (v + w[k]) / 2)); });
      if (!beste || n < beste.n) beste = { n, m, h, eng: klebt / proben };
    }
    if (beste.eng >= 0.5) return null;
    return punkte.map(([t, a, [bx, by, bz], ...rest]) => [t, lage(a, beste.m, beste.h), [bx * beste.m, by, bz], ...rest]);
  }
  kinoEnde() { if (!this.kino) return; this.kino = null; this.kinoAus = { t: 0, p: this.k.position.clone(), q: this.k.quaternion.clone() }; }
  kinoBild(dt) {
    const K = this.kino; if (K.foto) { K.foto(dt); return true; }   // Fotomodus (feldzug/foto.js)
    K.t += dt;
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
      const frei = this.frei(brust, r, l);
      if (frei < l) this.k.position.copy(brust).addScaledVector(r, Math.max(0.2, frei));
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
    if (this.kino && this.kinoBild(dt)) { this.wackelnBild(dt); return; }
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
    // Hochkant (Handy): sonst bliebe seitlich nur ein schmaler Streifen
    const hochkant = globalThis.HANDY?.an && this.k.aspect < 0.85 ? 14 : 0;
    const fov = W.sichtfeld + hochkant - 12 * this.zielIst + this.tempoSicht + this.stossSicht * ruhe * (1 - this.zielIst);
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
    // Drehpunkt sicher (Spielvideo 16.12.: unter Brücken, in Torbögen und beim Klettern lag er in der Mauer, die Kamera blieb drin):
    // von der Brust des Helden (in seiner Hülle, also frei) zum Drehpunkt; stößt der Weg an, rückt der Drehpunkt bis davor
    const brust = this._b.set(fuss.x, fuss.y + 0.95, fuss.z);
    const piv = this._piv.copy(this.dreh), zuP = this._a.subVectors(this.dreh, brust), lp = zuP.length();
    if (lp > 1e-3) { zuP.divideScalar(lp); const f = this.frei(brust, zuP, lp); if (f < lp) piv.copy(brust).addScaledVector(zuP, Math.max(0, f)); }
    // Schulterpunkt: vom Drehpunkt zur Seite (auch gegen Wände geprüft)
    // Wand im Rücken (Kamera nah am Kopf): weiter zur Seite, damit der Kopf nicht das halbe Bild füllt (nach dem Abstand des letzten Bildes)
    const plus = this.abstand < 1.4 ? (1.4 - this.abstand) / 1.4 * 0.38 : 0;
    this.schulterPlus = (this.schulterPlus || 0) + (plus - (this.schulterPlus || 0)) * Math.min(1, dt * (plus > (this.schulterPlus || 0) ? 8 : 2));
    const schulter = W.kamSchulter * Math.min(1, this.zoom) * (1 + 0.55 * this.zielIst) + this.schulterPlus;
    // Stößt der Weg zur Schulter an, bleibt eine Handbreit Luft: an der Wand entlang streifte die Kamera sonst jeden Vorsprung und sprang nach vorn
    const seite = this.frei(piv, rechts, schulter); let aus = seite < schulter - 0.01 ? Math.max(0, seite - 0.12) : schulter;
    const s = this._p.copy(piv).addScaledVector(rechts, aus);
    // Abstand nach hinten, gegen Wände (Kugel statt Strahl: schlüpft nicht durch Fugen, Nahebene ragt nicht in die Wand)
    const soll = W.kamAbstand * this.zoom * (1 - 0.45 * this.zielIst);
    const rueck = this._rk.copy(d).negate();
    let richt = rueck, erlaubt = this.frei(s, rueck, soll);
    // Hinter dieser Schulter ist es eng (Säulenreihe, Mauerkante): genau hinter dem Helden oder über der anderen Schulter nachsehen.
    // Gewechselt wird nur, wenn es mehr als einen halben Meter bringt; die gewählte Seite hat einen Vorsprung, sonst pendelt das Bild
    // Nach einem Wechsel bleibt sie mindestens eine knappe Sekunde dabei, solange dort Platz ist, und kehrt erst zurück, wenn die gewohnte Schulter eine halbe Sekunde frei war (Säulenreihe)
    this.wahlT = (this.wahlT ?? 9) + dt; const alteWahl = this.schulterWahl || 0; this.freiT = erlaubt < soll * 0.97 ? 0 : (this.freiT || 0) + dt;
    if (erlaubt < soll * (alteWahl ? 0.97 : 0.7) || (alteWahl && (this.wahlT < 0.9 || this.freiT < 0.5))) {
      const q = this._sa ??= new T.Vector3(), links = this._sl ??= new T.Vector3(), rang = (e, w) => e + (alteWahl === w ? (this.wahlT < 0.9 ? 1.4 : 0.4) : 0);
      let wahl = 0, best = rang(erlaubt, 0) + 0.2;
      for (const w of [1, 2]) {
        const a = w === 1 ? 0 : -Math.max(0, this.frei(piv, links.copy(rechts).negate(), schulter) - 0.12), e = this.frei(q.copy(piv).addScaledVector(rechts, a), rueck, soll);
        if (rang(e, w) > best) { best = rang(e, w); wahl = w; erlaubt = e; aus = a; }
      }
      this.schulterWahl = wahl; s.copy(piv).addScaledVector(rechts, aus);
    } else this.schulterWahl = 0;
    if (this.schulterWahl !== alteWahl) this.wahlT = 0;
    // nur die Abweichung von der freien Schulter gleitet, im Freien bleibt alles wie eingestellt
    this.schulterWeg = sofort ? aus - schulter : (this.schulterWeg || 0) + (aus - schulter - (this.schulterWeg || 0)) * Math.min(1, dt * 9);
    // Blick nach oben: der Boden hinter dem Helden schiebt die Kamera nicht an den Kopf heran (Video 3:40, Kopf füllte das halbe Bild),
    // sie gleitet über ihn: waagrecht voller Abstand, so tief es der Boden zulässt; nur wenn der Weg dorthin frei ist und es weiter weg ist
    if (erlaubt < soll - 0.05 && rueck.y < -0.1) {
      const hl = Math.hypot(rueck.x, rueck.z), h = this._h.set(rueck.x / hl, 0, rueck.z / hl);
      const g = this._g.copy(s).addScaledVector(h, this.frei(s, h, soll * hl));
      g.y -= this.frei(g, UNTEN, -rueck.y * soll);
      const w = this._w.subVectors(g, s), wl = w.length();
      if (wl > erlaubt + 0.05) { w.divideScalar(wl); if (this.frei(s, w, wl) >= wl - 0.03) { richt = w; erlaubt = wl; } }
    }
    // Säule, Baumstamm oder Pfosten im Rücken: schmal, links und rechts daran vorbei ist frei und dahinter Platz. Die Kamera bleibt dann, wo sie
    // hingehört, durchsicht.js rastert das Hindernis um den Helden herum auf. Vorher sprang sie bei jeder Säule bis an seinen Kopf
    this.saeule = richt === rueck && erlaubt < Math.min(1.9, soll * 0.55) && this.schmal(s, rueck, rechts, soll);
    if (this.saeule) erlaubt = soll;
    erlaubt = Math.max(0.15, Math.min(soll, erlaubt));
    this.richt.copy(richt);   // ohne Glätten: beim Drehen bleibt der Held mittig; der Gleitweg setzt dort an, wo der gerade endet
    // Etwas Dünnes gerät dazwischen (umgestürzter Balken, Rippe), während die Kamera dahinter frei steht: in einer Zehntelsekunde heran statt mit
    // einem Schnitt; so lange rastert durchsicht.js es auf. Steckt sie schon in der Wand, gilt der neue Abstand sofort
    if (!sofort && this.abstand - erlaubt > (this.heran ? 0.12 : 0.5) && this.frei((this._ab ??= new T.Vector3()).copy(s).addScaledVector(richt, this.abstand), (this._az ??= new T.Vector3()).copy(richt).negate(), 0.3) > 0.28) {
      this.heran = true; this.abstand += (erlaubt - this.abstand) * Math.min(1, dt * 20);
    } else if (sofort || erlaubt < this.abstand) { this.abstand = erlaubt; this.heran = false; }
    else { this.abstand += (erlaubt - this.abstand) * Math.min(1, dt * 5); this.heran = false; }
    this.k.position.copy(piv).addScaledVector(rechts, schulter + this.schulterWeg).addScaledVector(this.richt, this.abstand);   // abstand ≤ erlaubt: der Weg bis dort ist frei; der Wechsel der Schulter gleitet
    // so nah am Kopf, dass er das Bild füllen würde: start.js blendet ihn aus (wie in der Ego-Sicht)
    this.kopfNah = Math.hypot(this.k.position.x - fuss.x, this.k.position.y - fuss.y - 1.6, this.k.position.z - fuss.z) < 0.6;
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
      // nie dicht unter die Decke: Im Sprunghieb stößt der Held oben an, das Bild zeigte dann nur schwarze Steine (Krypta). 0,65 m bleiben frei
      const von = this._b.set(fuss.x, fuss.y + 0.95, fuss.z), hoch = a.y - von.y; if (hoch > 0.2) a.y = Math.min(a.y, von.y + Math.max(0.2, this.frei(von, OBEN, hoch + 0.45) - 0.45));
      // nie durch eine Wand: Wer gegen sie läuft, beugt den Kopf hinein. Das Auge bleibt dann davor, über dem eigenen Körper
      const wurzel = this._wurzel ||= new T.Vector3(), hin = this._hin ||= new T.Vector3(), w = hin.subVectors(a, wurzel.set(fuss.x, a.y, fuss.z)).length();
      if (w > 1e-3) { const f = this.frei(wurzel, hin.divideScalar(w), w); if (f < w) a.copy(wurzel).addScaledVector(hin, Math.max(0, f)); }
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
    this.wackelnBild(dt);
  }

  // Kurzer Stoß gegen die Blickrichtung (Hieb sitzt, Schuss, Treffer am Helden): federt in gut 0,2 s zurück. Werte in Grad
  ruck({ gier = 0, nick = 0, neig = 0 } = {}) {
    const f = Math.PI / 180 * 28 * Math.min(1, RUHE.wackelF) * (1 - 0.6 * this.zielIst), R = this.feder ??= { g: 0, n: 0, r: 0, vg: 0, vn: 0, vr: 0 };
    R.vg += gier * f; R.vn += nick * f; R.vr += neig * f;
  }

  // Wackeln und Stoß obendrauf: weiches Rauschen aus drei Schwingungen je Achse (vorher Zufall je Bild, das zitterte), vor allem Drehung;
  // so bleibt es bei jeder Bildrate gleich und nahe Dinge springen nicht
  wackelnBild(dt = 0) {
    const R = this.feder;
    if (R) {
      const n = Math.max(1, Math.ceil(dt / 0.008)), h = Math.min(dt, 0.1) / n;
      for (let i = 0; i < n; i++) for (const [x, v] of [['g', 'vg'], ['n', 'vn'], ['r', 'vr']]) { R[v] += (-520 * R[x] - 30 * R[v]) * h; R[x] += R[v] * h; }
      this.k.rotation.y += R.g; this.k.rotation.x += R.n; this.k.rotation.z += R.r;
    }
    if (!(this.wackeln > 0.01) || !(RUHE.wackelF > 0)) return;
    const t = this._wackelT = (this._wackelT || 0) + dt, w = this.wackeln * RUHE.wackelF;   // Einstellung Wackeln: Voll, Halb, Aus
    const rausch = p => (Math.sin(t * 71 + p) + Math.sin(t * 113 + p * 2.3) * 0.7 + Math.sin(t * 47 + p * 4.1) * 0.8) / 2.5;
    this.k.rotation.x += rausch(0.3) * w * 0.00042; this.k.rotation.y += rausch(1.9) * w * 0.00036; this.k.rotation.z += rausch(4.4) * w * 0.0006;
    this.k.position.y += rausch(2.7) * w * 0.0007;
  }
}
