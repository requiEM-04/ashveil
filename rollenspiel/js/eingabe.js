// Tastatur und Maus. Tasten nach Lage (e.code), damit WASD auf jeder Tastaturbelegung gleich liegt.
// Die Maus ist im Spiel gefangen (Pointer Lock): sie dreht die Kamera, in der Mitte steht das Fadenkreuz.
// Lehnt der Browser das Fangen ab und hat es auf dieser Seite noch nie geklappt (eingebettete Browser, z. B. in Apps),
// spielt man mit freier Maus: der Zeiger ist versteckt, die Bewegung dreht die Kamera, am linken/rechten Rand dreht sie weiter,
// Esc hält an.
// Mit dem Controller (pad.js) wird ohne Fang gespielt: Browser geben die Maus nur nach Klick oder Taste her, und gebraucht wird sie nicht.
// Auf dem Handy (handy.js) gibt es nichts zu fangen: „gefangen“ heißt dort nur „es wird gespielt“, die Tasten setzt touch.js.
const FINGER = !!globalThis.HANDY?.an;
let fingerSpielt = false, padSpielt = false;   // bleiben über einen Inselwechsel ohne Neuladen

export class Eingabe {
  constructor(canvas) {
    this.canvas = canvas;
    this.unten = new Set();
    this.gedrueckt = new Set();   // in diesem Bild neu gedrückt
    this.losgelassen = new Set(); // in diesem Bild losgelassen
    this.dx = 0; this.dy = 0; this.rad = 0;
    // Inselwechsel ohne Neuladen: die Maus bleibt gefangen, der neue Durchgang spielt gleich weiter
    this.gefangen = FINGER ? fingerSpielt : document.pointerLockElement === canvas;
    this.stick = null;        // Daumenstick (touch.js): { x, y } je −1…1, y nach unten; null = Tasten
    this.beiFang = null;
    this.frei = false;        // freie Maus statt Pointer Lock
    this.pad = padSpielt; this.mitPad = null;   // pad: gespielt wird mit dem Controller ohne Fang; mitPad() sagt, ob er gerade führt
    if (this.pad) this.gefangen = true;
    this.jeGefangen = this.gefangen;  // Pointer Lock hat auf dieser Seite schon einmal geklappt
    document.body.classList.toggle('gefangen', this.gefangen); if (this.pad) document.body.classList.add('freieMaus');
    this.mx = null;           // freie Maus: Zeiger waagerecht 0…1

    // Gehaltene Tasten immer merken (auch Umschalt, das schon vor dem Fangen gedrückt war), neu gedrückt nur im Spiel
    addEventListener('keydown', e => {
      if (this.frei && e.code === 'Escape') { this.freiLoesen(); return; }
      if (this.pad && e.code === 'Escape') { this.padLoesen(); return; }
      // Spiel-Vollbild mit Tastatur-Sperre: Esc kommt hier an statt beim Browser, also die Maus selbst freigeben (Pause)
      if (this.gefangen && e.code === 'Escape' && document.fullscreenElement) { this.loesen(); return; }
      if (this.gefangen && ['Space', 'Tab', 'F3', 'F4'].includes(e.code)) e.preventDefault();
      if (e.repeat && this.unten.has(e.code)) return;
      if (this.gefangen && !this.unten.has(e.code)) this.gedrueckt.add(e.code);
      this.unten.add(e.code);
    });
    addEventListener('keyup', e => { if (this.unten.delete(e.code)) this.losgelassen.add(e.code); });
    // Maustasten heißen Maus0 (links) und Maus2 (rechts); kein Kontextmenü (überall, browser_tasten.js)
    // Nirgends Text markieren (auch nicht per Doppelklick oder Ziehen); Eingabefelder und der Messbericht ausgenommen
    document.addEventListener('selectstart', e => { const el = e.target?.nodeType === 1 ? e.target : e.target?.parentElement; if (!el?.closest?.('input, textarea, #messText')) e.preventDefault(); });
    addEventListener('mousedown', e => {
      if (!this.gefangen || FINGER) return;
      if (this.frei) e.preventDefault();   // freie Maus: Klicks markieren nichts und nehmen keinen Fokus
      const c = 'Maus' + e.button;
      if (!this.unten.has(c)) this.gedrueckt.add(c);
      this.unten.add(c);
    });
    addEventListener('mouseup', e => { const c = 'Maus' + e.button; if (this.unten.delete(c)) this.losgelassen.add(c); });
    addEventListener('contextmenu', e => { if (this.gefangen) e.preventDefault(); });
    addEventListener('blur', () => this.unten.clear());
    addEventListener('mousemove', e => {
      if (!this.gefangen || FINGER || this.pad) return;
      this.dx += e.movementX || 0; this.dy += e.movementY || 0;
      if (this.frei) this.mx = e.clientX / Math.max(1, innerWidth);
    });
    document.addEventListener('mouseleave', () => { this.mx = null; });
    addEventListener('wheel', e => { if (this.gefangen) this.rad += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      if (this.frei || FINGER) return;
      if (this.pad) { if (document.pointerLockElement !== this.canvas) return; this.pad = padSpielt = false; document.body.classList.remove('freieMaus'); }
      this.gefangen = document.pointerLockElement === this.canvas;
      if (this.gefangen) this.jeGefangen = true;
      if (!this.gefangen) this.unten.clear();
      else this.unten.delete('Escape');
      document.body.classList.toggle('gefangen', this.gefangen);
      this.beiFang?.(this.gefangen);
    });
    document.addEventListener('pointerlockerror', () => { this._fehler = true; });
  }

  async fangen() {
    if (FINGER) { this.fingerFangen(true); return; }
    if (this.mitPad?.()) { this.padFangen(); return; }
    // Für automatische Prüfungen: ?ohnefang tut so, als wäre die Maus gefangen
    if (new URLSearchParams(location.search).has('ohnefang')) {
      this.gefangen = true; document.body.classList.add('gefangen'); this.beiFang?.(true); return;
    }
    if (this.gefangen) return;
    // einmal abgelehnt und nie geklappt: gleich mit freier Maus weiter (nicht jedes Mal neu warten)
    if (this.ohneLock) { this.freiFangen(); return; }
    this._fehler = false;
    // höchstens 1,5 s warten: manche eingebettete Browser antworten nie
    const versuch = o => Promise.race([Promise.resolve().then(() => this.canvas.requestPointerLock(o)), new Promise((_, nein) => setTimeout(() => nein(new Error('keine Antwort')), 1500))]);
    let ok = true;
    try { await versuch({ unadjustedMovement: true }); }
    catch (e) { try { await versuch(); } catch (e2) { ok = false; } }
    // ältere Browser ohne Promise melden den Fehler nur als Ereignis
    if (ok && document.pointerLockElement !== this.canvas) { await new Promise(r => setTimeout(r, 200)); ok = document.pointerLockElement === this.canvas || !this._fehler; }
    if (ok) return;
    if (!this.jeGefangen) { this.ohneLock = true; this.freiFangen(); } else this.beiFang?.(false, true);
  }

  freiFangen() {
    this.frei = true; this.gefangen = true; this.mx = null; this.unten.delete('Escape');
    document.body.classList.add('gefangen', 'freieMaus'); this.beiFang?.(true);
  }
  freiLoesen() {
    this.frei = false; this.gefangen = false; this.mx = null; this.unten.clear();
    document.body.classList.remove('gefangen', 'freieMaus'); this.beiFang?.(false);
  }
  padFangen() {
    if (this.gefangen) return; this.pad = padSpielt = this.gefangen = true; this.unten.clear(); this.stick = null;
    document.body.classList.add('gefangen', 'freieMaus'); this.beiFang?.(true);
  }
  padLoesen() {
    if (!this.pad) return; this.pad = padSpielt = this.gefangen = false; this.unten.clear(); this.stick = null;
    document.body.classList.remove('gefangen', 'freieMaus'); this.beiFang?.(false);
  }
  // Mitten im Spiel zurück zu Maus und Tasten (Klick oder Taste): jetzt darf die Seite die Maus fangen. Klappt das nicht, geht es mit freier Maus weiter
  async padLassen() {
    if (!this.pad || !this.gefangen) return;
    try { await Promise.race([Promise.resolve().then(() => this.canvas.requestPointerLock()), new Promise(r => setTimeout(r, 1500))]); } catch (e) { /* abgelehnt */ }
    await new Promise(r => setTimeout(r, 200));
    if (this.pad && this.gefangen && document.pointerLockElement !== this.canvas) { this.pad = padSpielt = false; this.frei = true; this.mx = null; }
  }
  fingerFangen(an) {
    if (this.gefangen === an) return;
    this.gefangen = fingerSpielt = an; this.unten.clear(); this.gedrueckt.clear(); this.losgelassen.clear(); this.stick = null;
    document.body.classList.toggle('gefangen', an); this.beiFang?.(an);
  }
  // Maus freigeben (Pause, Regler, Ende eines Messlaufs)
  loesen() { if (FINGER) this.fingerFangen(false); else if (this.pad) this.padLoesen(); else if (this.frei) this.freiLoesen(); else document.exitPointerLock?.(); }
  // Freie Maus: in den äußeren 6 % links/rechts dreht die Kamera weiter, je näher am Rand desto schneller
  rand(dt) {
    if (!this.frei || this.mx == null) return;
    const r = 0.06, x = this.mx;
    if (x < r) this.dx -= (1 - x / r) * 900 * dt; else if (x > 1 - r) this.dx += (1 - (1 - x) / r) * 900 * dt;
  }

  // Knöpfe auf dem Bildschirm (touch.js): drücken und loslassen wie eine Taste, tippen = nur „neu gedrückt“ für den nächsten Schritt
  druecken(code) { if (this.gefangen && !this.unten.has(code)) { this.gedrueckt.add(code); this.unten.add(code); } }
  loslassen(code) { if (this.unten.delete(code)) this.losgelassen.add(code); }
  tippen(code) { if (this.gefangen) this.gedrueckt.add(code); }

  taste(code) { return this.unten.has(code); }
  neu(code) { return this.gedrueckt.has(code); }
  los(code) { return this.losgelassen.has(code); }

  // Das Spiel rechnet in festen Schritten: neue Tasten gelten genau für den nächsten Schritt (auch wenn ein Bild keinen hat),
  // der Mausweg gilt je Bild (die Kamera dreht bei jedem Bild).
  schrittEnde() { this.gedrueckt.clear(); this.losgelassen.clear(); }
  bildEnde() { this.dx = 0; this.dy = 0; this.rad = 0; }
  ende() { this.schrittEnde(); this.bildEnde(); }
}
