// Große Tafeln mitten im Spiel (Gespräch, Händler, Talente, Beutel): geben die Maus frei, ohne dass die Pause aufgeht. Der Held steht,
// die Welt läuft weiter. Es ist immer nur eine offen. Esc, Maus-Zurück und zu() schließen und fangen die Maus wieder ein.
// Gebrauch: const t = tafeln.auf({ el, beiZu: () => …, esc: true });  t.zu();
// el bekommt die Klasse „spieltafel“ (Grundform in ui.css), sein Innenleben gehört dem Aufrufer.
export class Tafeln {
  constructor({ eingabe }) {
    this.eingabe = eingabe; this.offen = null; this.zuUm = -1e9;
    addEventListener('keydown', e => { if (e.code === 'Escape' && this.offen) { e.preventDefault(); if (this.offen.esc) this.zu(); } });
  }
  auf({ el, beiZu = null, esc = true }) {
    if (this.offen) this.zu(false);
    const t = this.offen = { el, beiZu, esc, zu: () => { if (this.offen === t) this.zu(); } };
    el.classList.add('spieltafel'); if (!el.isConnected) document.body.append(el); el.hidden = false; document.body.classList.add('tafel-offen');
    if (this.eingabe.gefangen) this.eingabe.loesen();
    if (new URLSearchParams(location.search).has('ohnefang')) { this.eingabe.gefangen = false; document.body.classList.remove('gefangen'); }
    return t;
  }
  // weiter: gleich weiterspielen (Maus fangen); beim Wechsel auf eine andere Tafel nicht
  zu(weiter = true) {
    const t = this.offen; if (!t) return false; this.offen = null; this.zuUm = performance.now(); t.el.hidden = true; document.body.classList.remove('tafel-offen');
    t.beiZu?.(); if (weiter && !this.offen) this.eingabe.fangen(); return true;
  }
}
