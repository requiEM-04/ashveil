// Zustand des Helden im Testgelände: Leben, Schild, Erfahrung, Stufe. Erfahrung gibt es für Schaden an Gegnern (an Puppen ein
// Viertel) und für jeden besiegten Gegner.
// Wunsch 09.12.: jeder Held fest 100 Leben + 50 Schild wie die Strohmänner, Stufen geben vorerst keine Leben. Der Schild fängt
// zuerst ab und lädt nach schildPause s ohne Treffer langsam wieder auf (4 je s, leer bis voll gut 12 s), das Leben nicht (lebenNach 0).
export const HELD = { leben: 100, schild: 50, schildPause: 6, schildRate: 4, lebenNach: 0, lebenJeStufe: 0 };
export class Zustand {
  constructor() {
    this.max = HELD.leben;
    this.leben = HELD.leben;
    this.schildMax = HELD.schild;
    this.schild = HELD.schild;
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
    const ab = Math.min(this.schild, n);
    this.schild -= ab;
    this.leben = Math.max(0, this.leben - (n - ab));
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
      this.max += HELD.lebenJeStufe;
      this.leben = this.max; this.schild = this.schildMax;
      this.ereignisse.push('stufe');
    }
  }
  bild(dt) {
    this.ruhe += dt;
    this.schutz = Math.max(0, this.schutz - dt);
    if (this.tot || this.ruhe <= HELD.schildPause) return;
    if (this.schild < this.schildMax) this.schild = Math.min(this.schildMax, this.schild + HELD.schildRate * dt);
    if (HELD.lebenNach > 0 && this.leben < this.max) this.leben = Math.min(this.max, this.leben + HELD.lebenNach * dt);
  }
  abholen() { const e = this.ereignisse; this.ereignisse = []; return e; }
  zurueck(schutz = 0) { this.leben = this.max; this.schild = this.schildMax; this.tot = false; this.ruhe = 99; this.schutz = schutz; }
}
