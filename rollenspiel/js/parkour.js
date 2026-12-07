// Parkour-Lauf: Zeit vom Startbogen bis zum Ziel, Kontrollpunkte (R bringt zum letzten zurück), Bestzeit im Browser.
const SCHLUESSEL = 'ashveil.parkour';
const zeit = s => { const m = Math.floor(s / 60), r = s - m * 60; return (m ? m + ':' + (r < 10 ? '0' : '') : '') + r.toFixed(1).replace('.', ','); };

export class Parkour {
  constructor(daten, el) {
    this.d = daten; this.el = el;
    this.laeuft = false; this.t = 0; this.letzter = null; this.vorherZ = null;
    this.zielT = 0;
    try { this.best = Number(localStorage.getItem(SCHLUESSEL)) || null; } catch (e) { this.best = null; }
  }
  zurueckPunkt() { return this.letzter; }

  bild(dt, fuss) {
    const d = this.d;
    // Start: durch den Bogen nach -z laufen
    const imBogen = Math.abs(fuss.x - d.x) < 2.1 && fuss.y < 3;
    if (this.vorherZ != null && imBogen && this.vorherZ >= d.startZ && fuss.z < d.startZ) {
      this.laeuft = true; this.t = 0; this.letzter = null;
      for (const k of d.kontrollpunkte) k.kopf.material.color.set('#9e1c26');
    }
    this.vorherZ = fuss.z;
    // Kontrollpunkte
    for (const k of d.kontrollpunkte) {
      if (k === this.letzter) continue;
      if (Math.hypot(fuss.x - k.p.x, fuss.z - k.p.z) < 1.8 && Math.abs(fuss.y - k.p.y) < 1.2) {
        this.letzter = k; k.kopf.material.color.set('#e0b45a');
        this.meldung = { text: 'Kontrollpunkt: ' + k.name, t: 1.6 };
      }
    }
    // Ziel
    if (this.laeuft && d.ziel && Math.hypot(fuss.x - d.ziel.x, fuss.z - d.ziel.z) < 2.2 && Math.abs(fuss.y - d.ziel.y) < 0.6) {
      this.laeuft = false;
      const neu = !this.best || this.t < this.best;
      if (neu) { this.best = this.t; try { localStorage.setItem(SCHLUESSEL, String(this.t)); } catch (e) { /* ohne Speicher */ } }
      this.zielT = 4;
      this.meldung = { text: 'Ziel: ' + zeit(this.t) + ' s' + (neu ? ' · neue Bestzeit' : ' · Bestzeit ' + zeit(this.best) + ' s'), t: 4, ziel: true };
    }
    if (this.laeuft) this.t += dt;
    // Anzeige
    let text = null, ziel = false;
    if (this.meldung && this.meldung.t > 0) { this.meldung.t -= dt; text = this.meldung.text; ziel = !!this.meldung.ziel; }
    else if (this.laeuft) text = 'Parkour ' + zeit(this.t) + ' s' + (this.best ? '   Bestzeit ' + zeit(this.best) + ' s' : '');
    if (this.laeuft && this.meldung?.t > 0 && !ziel) text = this.meldung.text + '\nParkour ' + zeit(this.t) + ' s';
    this.el.hidden = !text;
    if (text && this.el.textContent !== text) this.el.textContent = text;
    this.el.classList.toggle('ziel', ziel);
  }
}
