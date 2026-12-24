// Die Tafel des Helden (Taste I): eine Seite je Baustein, Talente (talente.js) und Ausrüstung (beutel.js) melden sich hier an.
// Links unten am Medaillon steht ein kurzer Hinweis, solange eine Seite etwas zu tun hat (offene Talentwahl).
// Gebrauch: heldtafel(k).seite({ id, titel, zeigen: el => …, hinweis: () => 'Talent wählen' | '' });
export const TASTE = 'KeyI';

class Heldtafel {
  constructor(k) {
    this.k = k; this.seiten = []; this.auf_ = null; this.stand = null;
    const el = this.el = document.createElement('div'); el.id = 'heldtafel'; el.className = 'tafel'; el.hidden = true;
    el.innerHTML = '<div class="ht-reiter" role="tablist"></div><div class="ht-seite"></div><p class="ht-fuss"><kbd>I</kbd> oder <kbd>Esc</kbd> weiterspielen</p>';
    this.reiter = el.children[0]; this.inhalt = el.children[1];
    const h = this.hin = document.createElement('div'); h.id = 'heldhinweis'; h.hidden = true; h.innerHTML = '<kbd>I</kbd><span></span>';
    document.body.append(el, h);
    addEventListener('keydown', e => { if (e.code === TASTE && this.auf_ && !e.repeat) { e.preventDefault(); this.auf_.zu(); } });
    // Pause, Held: derselbe Weg ohne Tastatur-Wissen
    const kn = document.querySelector('#heldTafelAuf'); if (kn) { kn.hidden = false; kn.onclick = () => { document.querySelector('#pause').hidden = true; this.auf(); }; }
  }
  seite(s) { this.seiten.push(s); this.neu(); }
  // Seite mit offener Aufgabe zuerst, sonst die zuletzt gezeigte
  auf(id = null) {
    if (!this.seiten.length || this.auf_) return;
    this.stand = id || (this.seiten.find(s => s.hinweis?.()) || this.seiten.find(s => s.id === this.stand) || this.seiten[0]).id;
    this.auf_ = this.k.tafeln.auf({ el: this.el, beiZu: () => { this.auf_ = null; this.neu(); } });
    this.zeigen();
  }
  zeigen(id = this.stand) {
    this.stand = id;
    this.reiter.hidden = this.seiten.length < 2;
    this.reiter.replaceChildren(...this.seiten.map(s => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ht-knopf' + (s.id === id ? ' an' : '') + (s.hinweis?.() ? ' offen' : ''); b.textContent = s.titel; b.onclick = () => this.zeigen(s.id); return b; }));
    this.seiten.find(s => s.id === id)?.zeigen(this.inhalt);
  }
  // nach jeder Änderung: Hinweis und, wenn offen, die Seite neu
  neu() {
    const t = this.seiten.map(s => s.hinweis?.()).find(Boolean) || '';
    if (this.hin.lastChild.textContent !== t) { this.hin.lastChild.textContent = t; this.hin.hidden = !t; }
    if (this.auf_) this.zeigen();
  }
  schritt(spielt) { if (spielt && this.k.eingabe.neu(TASTE)) this.auf(); }
}
// eine Tafel je Durchgang, wer zuerst fragt, baut sie
export const heldtafel = k => (k.dienste.heldtafel ||= new Heldtafel(k));
