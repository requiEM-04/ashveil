// Ansprechen: Leute, Händler, Truhen, Spuren. Wer nah steht und hinschaut, sieht „G  Mit Jost reden“; die Taste G löst es aus.
// Ein Hinweis für alle: es gilt immer nur die Stelle, die am besten in der Bildmitte liegt. Im Kampf schweigt der Hinweis.
// Gebrauch: const weg = ansprechen.neu({ p: Vector3 | () => Vector3, r: 2.6, text: 'Mit Jost reden', los: () => … });
import * as T from 'drei';

export const TASTE = 'KeyG';
export class Ansprechen {
  constructor({ eingabe, steuerung, kamera, imKampf = () => false }) {
    Object.assign(this, { eingabe, steuerung, kamera, imKampf }); this.liste = new Set(); this.jetzt = null; this._v = new T.Vector3(); this._b = new T.Vector3();
    const el = this.el = document.createElement('div'); el.id = 'ansprechen'; el.setAttribute('aria-live', 'polite'); el.innerHTML = '<kbd>G</kbd><span></span>'; el.hidden = true; document.body.append(el);
  }
  // hoch: Augenhöhe über p; wenn: nur solange das wahr ist; kampf: auch im Kampf erlaubt; text darf eine Funktion sein
  neu(o) { const s = { r: 2.6, hoch: 1.4, wenn: null, kampf: false, ...o }; this.liste.add(s); return () => { this.liste.delete(s); if (this.jetzt === s) this.zeigen(null); }; }
  zeigen(s) {
    this.jetzt = s; const t = s ? (typeof s.text === 'function' ? s.text() : s.text) : '';
    if (this.el.hidden === !s && this.stand === t) return;
    this.stand = t; this.el.hidden = !s; if (s) this.el.lastChild.textContent = t;
  }
  // je festem Schritt, solange gespielt wird
  bild(spielt) {
    if (!spielt) { if (this.jetzt) this.zeigen(null); return; }
    const f = this.steuerung.fuss, kampf = this.imKampf(); let best = null, wert = 0.35; this.kamera.getWorldDirection(this._b);
    for (const s of this.liste) {
      const p = typeof s.p === 'function' ? s.p() : s.p; if (!p || (kampf && !s.kampf) || (s.wenn && !s.wenn())) continue;
      const d = Math.hypot(p.x - f.x, p.z - f.z); if (d > s.r || Math.abs(p.y - f.y) > 2) continue;
      const blick = this._v.set(p.x, p.y + s.hoch, p.z).sub(this.kamera.position).normalize().dot(this._b), w = blick - d * 0.04 + (s === this.jetzt ? 0.04 : 0);   // die gezeigte Stelle hält sich etwas
      if (w > wert) { wert = w; best = s; }
    }
    this.zeigen(best);
    if (best && this.eingabe.neu(TASTE)) { this.zeigen(null); best.los(); }
  }
}
