// Tastatur und Maus. Tasten nach Lage (e.code), damit WASD auf jeder Tastaturbelegung gleich liegt.
// Die Maus ist im Spiel gefangen (Pointer Lock): sie dreht die Kamera, in der Mitte steht das Fadenkreuz.
export class Eingabe {
  constructor(canvas) {
    this.canvas = canvas;
    this.unten = new Set();
    this.gedrueckt = new Set();   // in diesem Bild neu gedrückt
    this.losgelassen = new Set(); // in diesem Bild losgelassen
    this.dx = 0; this.dy = 0; this.rad = 0;
    this.gefangen = false;
    this.beiFang = null;

    // Gehaltene Tasten immer merken (auch Umschalt, das schon vor dem Fangen gedrückt war), neu gedrückt nur im Spiel
    addEventListener('keydown', e => {
      if (this.gefangen && ['Space', 'Tab', 'F3', 'F4'].includes(e.code)) e.preventDefault();
      if (e.repeat && this.unten.has(e.code)) return;
      if (this.gefangen && !this.unten.has(e.code)) this.gedrueckt.add(e.code);
      this.unten.add(e.code);
    });
    addEventListener('keyup', e => { if (this.unten.delete(e.code)) this.losgelassen.add(e.code); });
    // Maustasten heißen Maus0 (links) und Maus2 (rechts); im Spiel kein Kontextmenü
    addEventListener('mousedown', e => {
      if (!this.gefangen) return;
      const c = 'Maus' + e.button;
      if (!this.unten.has(c)) this.gedrueckt.add(c);
      this.unten.add(c);
    });
    addEventListener('mouseup', e => { const c = 'Maus' + e.button; if (this.unten.delete(c)) this.losgelassen.add(c); });
    addEventListener('contextmenu', e => { if (this.gefangen) e.preventDefault(); });
    addEventListener('blur', () => this.unten.clear());
    addEventListener('mousemove', e => {
      if (!this.gefangen) return;
      this.dx += e.movementX || 0; this.dy += e.movementY || 0;
    });
    addEventListener('wheel', e => { if (this.gefangen) this.rad += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.gefangen = document.pointerLockElement === this.canvas;
      if (!this.gefangen) this.unten.clear();
      else this.unten.delete('Escape');
      document.body.classList.toggle('gefangen', this.gefangen);
      this.beiFang?.(this.gefangen);
    });
    document.addEventListener('pointerlockerror', () => this.beiFang?.(false, true));
  }

  async fangen() {
    // Für automatische Prüfungen: ?ohnefang tut so, als wäre die Maus gefangen
    if (new URLSearchParams(location.search).has('ohnefang')) {
      this.gefangen = true; document.body.classList.add('gefangen'); this.beiFang?.(true); return;
    }
    try { await this.canvas.requestPointerLock({ unadjustedMovement: true }); }
    catch (e) { try { await this.canvas.requestPointerLock(); } catch (e2) { /* Browser lehnt ab */ } }
  }

  taste(code) { return this.unten.has(code); }
  neu(code) { return this.gedrueckt.has(code); }
  los(code) { return this.losgelassen.has(code); }

  // Das Spiel rechnet in festen Schritten: neue Tasten gelten genau für den nächsten Schritt (auch wenn ein Bild keinen hat),
  // der Mausweg gilt je Bild (die Kamera dreht bei jedem Bild).
  schrittEnde() { this.gedrueckt.clear(); this.losgelassen.clear(); }
  bildEnde() { this.dx = 0; this.dy = 0; this.rad = 0; }
  ende() { this.schrittEnde(); this.bildEnde(); }
}
