// Messwerte oben links (F3): Bildrate, Bildzeit, Zeichenaufrufe, Dreiecke, Technik, Grafikstufe,
// dazu Tempo, Boden und die zuletzt gesprungene Höhe zum Einstellen der Bewegung.
export class Pruefstand {
  constructor(el) {
    this.el = el;
    this.zeiten = [];
    this.summe = 0; this.n = 0; this.letzte = 0;
    this.fps = 0; this.ms95 = 0;
    // Prüf-Anzeigen (Messwerte und Tastenliste) sind fürs Entwickeln: ab n0.27 erst mit F3 an, dann gemerkt
    let an = false;
    try { an = localStorage.getItem('ashveil.messwerte') === 'an'; } catch (e) { /* ohne Speicher */ }
    this.el.hidden = !an;
    document.body.classList.toggle('pruefen', an);
  }
  umschalten() {
    this.el.hidden = !this.el.hidden;
    document.body.classList.toggle('pruefen', !this.el.hidden);
    try { localStorage.setItem('ashveil.messwerte', this.el.hidden ? 'aus' : 'an'); } catch (e) { /* ohne Speicher */ }
  }
  bild(dtEcht, info) {
    this.zeiten.push(dtEcht * 1000);
    if (this.zeiten.length > 240) this.zeiten.shift();
    this.summe += dtEcht; this.n++;
    if (this.summe >= 0.5) {
      this.fps = this.n / this.summe; this.summe = 0; this.n = 0;
      const s = [...this.zeiten].sort((a, b) => a - b);
      this.ms95 = s[Math.floor(s.length * 0.95)] || 0;
      if (!this.el.hidden) this.zeigen(info);
    }
  }
  zeigen(i) {
    const z = (x, n = 1) => x.toFixed(n).replace('.', ',');
    this.el.textContent =
      `${i.technik} · ${i.stufe}\n` +
      `${Math.round(this.fps)} Bilder/s · 95 %: ${z(this.ms95)} ms\n` +
      `${i.aufrufe} Aufrufe · ${Math.round(i.dreiecke / 1000)} k Dreiecke\n` +
      `Tempo ${z(i.tempo)} m/s · ${i.amBoden ? 'am Boden' : 'in der Luft'}\n` +
      `letzter Sprung ${z(i.sprung, 2)} m · Höhe ${z(i.hoehe, 2)} m`;
  }
}
