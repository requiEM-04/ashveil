// Zustand des Helden im Testgelände: Leben, Erfahrung, Stufe. Leben kommt nach 4 s ohne Treffer langsam zurück.
// Erfahrung gibt es für Schaden an Gegnern (an Puppen ein Viertel) und für jeden besiegten Gegner.
export class Zustand {
  constructor() {
    this.max = 100;
    this.leben = 100;
    this.stufe = 1;
    this.xp = 0;
    this.ruhe = 99;          // s seit dem letzten Treffer
    this.tot = false;
    this.schutz = 0;         // s Schutz nach der Wiederkehr (kein Schaden)
    this.ereignisse = [];    // 'treffer' | 'tod' | 'stufe' (je Bild abgeholt)
  }
  noetig() { return Math.round(120 * Math.pow(1.3, this.stufe - 1)); }
  // gibt den genommenen Schaden zurück (0 im Schutz)
  schaden(n) {
    if (this.tot || n <= 0) return 0;
    if (this.schutz > 0 || this.unverwundbar) return 0;   // unverwundbar: Messlauf
    this.leben = Math.max(0, this.leben - n);
    this.ruhe = 0;
    this.ereignisse.push('treffer');
    if (this.leben <= 0) { this.tot = true; this.ereignisse.push('tod'); }
    return n;
  }
  erfahrung(n) {
    if (this.tot || n <= 0) return;
    this.xp += n;
    while (this.xp >= this.noetig()) {
      this.xp -= this.noetig();
      this.stufe++;
      this.max += 10;
      this.leben = this.max;
      this.ereignisse.push('stufe');
    }
  }
  bild(dt) {
    this.ruhe += dt;
    this.schutz = Math.max(0, this.schutz - dt);
    if (!this.tot && this.ruhe > 4 && this.leben < this.max) this.leben = Math.min(this.max, this.leben + 9 * dt);
  }
  abholen() { const e = this.ereignisse; this.ereignisse = []; return e; }
  zurueck(schutz = 0) { this.leben = this.max; this.tot = false; this.ruhe = 99; this.schutz = schutz; }
}
