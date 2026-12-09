// Heldenerschaffung in drei Schritten: Klasse → Waffe aus ihrem Pool → Element (gewürfelt, bleibt).
// Eigenes Menü im Stil des Hauptmenüs. Gespeichert in localStorage ashveil.held = { klasse, waffe, element }.
import { KLASSEN, FAEHIG, ULTI_WIRKUNG, ULTI_FORM } from './kampf/klassen.js?v=n0.35';
import { ELEMENTE } from './kampf/elemente.js?v=n0.35';

const SCHLUESSEL = 'ashveil.held';
const WAFFEN_TEXT = {
  schwert: { titel: 'Schwert', text: 'Drei Hiebe, halten: Schlag von oben', zeichen: '<path d="M16 3v19M10 21h12M16 22v6M13.5 28h5M16 3l-2.2 3.6v15.4h4.4V6.6z"/>' },
  hammer: { titel: 'Hammer', text: 'Schwere Schläge, halten: Wuchtschlag', zeichen: '<path d="M16 12v17"/><path d="M7 5h18v8H7z"/>' },
  pistole: { titel: 'Pistole', text: 'Schnell, kurz, lädt rasch nach', zeichen: '<path d="M4 11h20v5H12l-2 9H6l2-9H4z"/><path d="M24 12h3"/>' },
  muskete: { titel: 'Muskete', text: 'Weit und hart, langes Nachladen', zeichen: '<path d="M2 15h22l5-2v4H14l-3 6H7l2-6H2z"/>' },
  buch: { titel: 'Zauberbuch', text: 'Zauber des Elements', zeichen: '<path d="M16 9c-3-2.2-7-2.6-11-1.6v16c4-1 8-.6 11 1.6 3-2.2 7-2.6 11-1.6v-16c-4-1-8-.6-11 1.6zM16 9v16"/>' },
};
export const ELEMENT_ZEICHEN = {
  schwarzfeuer: '<path d="M16 29c-5.5 0-9-3.6-9-8.4 0-5.6 5.2-8 5.6-14.1 3 2.2 4.4 5.2 4 8.6 1.6-1 2.6-2.8 2.6-4.9 3.4 2.6 5.8 6.2 5.8 10.4 0 4.8-3.5 8.4-9 8.4z"/>',
  dunkelblitz: '<path d="M19 3L8 18h7l-3 11 12-16h-7z"/>',
  pesthauch: '<path d="M16 3c-3.6 5.6-8.6 10.4-8.6 16 0 5 3.9 9 8.6 9s8.6-4 8.6-9c0-5.6-5-10.4-8.6-16zm-2.4 14.2a2 2 0 110 4 2 2 0 010-4zm5.2 3.6a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8z"/>',
  schwarzwasser: '<path d="M3 21c3.2 0 4.4-2.2 6.6-5.6C12 11.6 15 8 20.4 8c3.6 0 6.2 1.8 7.6 4.6-1.8-1-3.8-1.3-5.6-.6 1.8.6 3 2 3 3.8-2.2-1.6-5.4-1.4-7.2.6-1.9 2-2.6 4.6-4.6 6.2-1.6 1.3-3.8 1.8-6.6 1.8H3z"/><path d="M3 25.6h26v2.4H3z"/>',
  grabeserde: '<path d="M4 25l4.6-11 2.2 4 3.4-12 3.8 9.4 2-3.4 4.6 13z"/><path d="M3 26.6h26V29H3z"/>',
};
const svg = inhalt => `<svg viewBox="0 0 32 32" aria-hidden="true">${inhalt}</svg>`;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function heldLesen() {
  try { const h = JSON.parse(localStorage.getItem(SCHLUESSEL) || 'null'); if (h && KLASSEN[h.klasse] && !KLASSEN[h.klasse].test) return h; } catch (e) { /* ohne Speicher */ }
  return null;
}
function heldSpeichern(h) { try { localStorage.setItem(SCHLUESSEL, JSON.stringify(h)); localStorage.setItem('ashveil.element', h.element); } catch (e) { /* ohne Speicher */ } }

export class Heldenwahl {
  // fertig(held): Held übernehmen und weiterspielen
  constructor(fertig) {
    this.fertig = fertig;
    this.wahl = { klasse: null, waffe: null, element: null };
    const el = this.el = document.createElement('div');
    el.id = 'heldenwahl'; el.hidden = true;
    el.innerHTML = `
      <div class="rahmen">
        <h2>Heldenerschaffung</h2>
        <ol class="schritte"><li data-s="1">Klasse</li><li data-s="2">Waffe</li><li data-s="3">Element</li></ol>
        <section data-seite="1"><div class="karten klassen"></div></section>
        <section data-seite="2" hidden><div class="karten waffen"></div></section>
        <section data-seite="3" hidden>
          <div class="wurf"><div class="wuerfel"></div><b class="name"></b><p class="hinweis"></p></div>
        </section>
        <div class="leiste"><button class="zurueck">Zurück</button><span class="mitte"></span><button class="weiter haupt" disabled>Weiter</button></div>
      </div>`;
    document.body.appendChild(el);
    this.seite = 1;
    el.querySelector('.zurueck').onclick = () => {
      if (this.rollt) return;
      if (this.seite === 3 && KLASSEN[this.wahl.klasse]?.waffen.length === 1) this.zeigen(1);
      else if (this.seite > 1) this.zeigen(this.seite - 1);
      else if (this.abbrechbar) this.schliessen();
    };
    el.querySelector('.weiter').onclick = () => this.weiter();
    // Klassen-Karten
    const kl = el.querySelector('.klassen');
    for (const [id, K] of Object.entries(KLASSEN)) {
      if (K.test) continue;
      const b = document.createElement('button');
      b.className = 'karte'; b.dataset.klasse = id; b.style.setProperty('--k', K.farbe);
      const kit = K.kit.map((f, i) => {
        const name = FAEHIG[f]?.titel || (i === 0 ? 'Kette oder Gabelblitz' : i === 1 ? 'Glutring oder Blitzsprung' : '');
        return `<li><kbd>${'QER'[i]}</kbd>${esc(name)}</li>`;
      }).join('');
      const ulti = K.ulti === 'element' ? 'Ulti des Elements' : ULTI_WIRKUNG[K.ulti]?.titel || '';
      b.innerHTML = `${svg(K.zeichen)}<b>${esc(K.titel)}</b><small>${esc(K.rolle)}</small><ul>${kit}<li class="ulti"><kbd>F</kbd>${esc(ulti)}</li></ul><span class="pool">${K.waffen.map(w => esc(WAFFEN_TEXT[w].titel)).join(' · ')}</span>`;
      b.onclick = () => { this.wahl.klasse = id; this.wahl.waffe = K.waffen.length === 1 ? K.waffen[0] : null; this.markieren(); };
      b.ondblclick = () => { this.wahl.klasse = id; this.weiter(); };
      kl.appendChild(b);
    }
  }

  oeffnen({ abbrechbar = true } = {}) {
    this.abbrechbar = abbrechbar;
    const alt = heldLesen();
    this.wahl = { klasse: alt?.klasse || null, waffe: alt?.waffe || null, element: null };
    this.el.hidden = false;
    document.body.classList.add('heldenwahl');
    this.zeigen(1);
  }
  schliessen() { this.el.hidden = true; document.body.classList.remove('heldenwahl'); }
  get offen() { return !this.el.hidden; }

  zeigen(n) {
    this.seite = n;
    this.el.querySelectorAll('section').forEach(s => { s.hidden = +s.dataset.seite !== n; });
    this.el.querySelectorAll('.schritte li').forEach(li => { li.classList.toggle('an', +li.dataset.s === n); li.classList.toggle('fertig', +li.dataset.s < n); });
    this.el.querySelector('.zurueck').style.visibility = n > 1 || this.abbrechbar ? 'visible' : 'hidden';
    this.el.querySelector('.zurueck').textContent = n === 1 ? 'Abbrechen' : 'Zurück';
    if (n === 2) this.waffenZeigen();
    if (n === 3) this.wuerfeln();
    this.markieren();
  }

  waffenZeigen() {
    const K = KLASSEN[this.wahl.klasse], box = this.el.querySelector('.waffen');
    box.innerHTML = '';
    if (!K.waffen.includes(this.wahl.waffe)) this.wahl.waffe = K.waffen[0];
    for (const w of K.waffen) {
      const T = WAFFEN_TEXT[w], F = ULTI_FORM[w];
      const ulti = K.ulti === 'element' ? 'Ulti des Elements' : (ULTI_WIRKUNG[K.ulti]?.titel || '') + ' als ' + (F?.titel || '');
      const b = document.createElement('button');
      b.className = 'karte waffe'; b.dataset.waffe = w; b.style.setProperty('--k', K.farbe);
      b.innerHTML = `${svg(T.zeichen)}<b>${esc(T.titel)}</b><small>${esc(T.text)}</small><ul><li class="ulti"><kbd>F</kbd>${esc(ulti)}</li></ul>`;
      b.onclick = () => { this.wahl.waffe = w; this.markieren(); };
      b.ondblclick = () => { this.wahl.waffe = w; this.weiter(); };
      box.appendChild(b);
    }
  }

  // Element würfeln: die Namen laufen durch und bleiben auf einem stehen
  wuerfeln() {
    // nur Elemente mit fertiger Mechanik (spielbar: false = Bild schon da, waffen.js noch nicht)
    const ids = Object.keys(ELEMENTE).filter(id => ELEMENTE[id].spielbar !== false), ziel = ids[Math.floor(Math.random() * ids.length)];
    const w = this.el.querySelector('.wuerfel'), name = this.el.querySelector('.wurf .name'), hin = this.el.querySelector('.wurf .hinweis');
    this.wahl.element = null; this.rollt = true; this.markieren();
    hin.textContent = 'Das Element wird gewürfelt und bleibt bei diesem Helden.';
    let i = 0, warte = 55;
    const schritt = () => {
      const id = i >= 11 ? ziel : ids[i % ids.length];
      w.innerHTML = svg(ELEMENT_ZEICHEN[id] || ''); w.style.setProperty('--k', ELEMENTE[id].kante || '#c5d8a0');
      name.textContent = ELEMENTE[id].name;
      w.classList.remove('dreh'); void w.offsetWidth; w.classList.add('dreh');
      if (i >= 11) {
        this.rollt = false; this.wahl.element = ziel;
        w.classList.add('steht'); hin.textContent = 'Dein Element: ' + ELEMENTE[ziel].name + '. Es prägt Effekte, Schaden und Ulti.';
        this.markieren(); return;
      }
      w.classList.remove('steht');
      i++; warte *= 1.16;
      this.uhr = setTimeout(schritt, warte);
    };
    clearTimeout(this.uhr);
    schritt();
  }

  markieren() {
    this.el.querySelectorAll('.klassen .karte').forEach(b => b.classList.toggle('an', b.dataset.klasse === this.wahl.klasse));
    this.el.querySelectorAll('.waffen .karte').forEach(b => b.classList.toggle('an', b.dataset.waffe === this.wahl.waffe));
    const ok = this.seite === 1 ? !!this.wahl.klasse : this.seite === 2 ? !!this.wahl.waffe : !!this.wahl.element && !this.rollt;
    const wb = this.el.querySelector('.weiter');
    wb.disabled = !ok;
    wb.textContent = this.seite === 3 ? 'Held erschaffen' : 'Weiter';
    const K = KLASSEN[this.wahl.klasse];
    this.el.querySelector('.mitte').textContent = K ? K.titel + (this.wahl.waffe ? ' · ' + WAFFEN_TEXT[this.wahl.waffe].titel : '') + (this.wahl.element ? ' · ' + ELEMENTE[this.wahl.element].name : '') : '';
  }

  weiter() {
    if (this.el.querySelector('.weiter').disabled && !(this.seite === 1 && this.wahl.klasse) && !(this.seite === 2 && this.wahl.waffe)) return;
    if (this.seite === 1) {
      const K = KLASSEN[this.wahl.klasse];
      if (K.waffen.length === 1) { this.wahl.waffe = K.waffen[0]; this.zeigen(3); } else this.zeigen(2);
    } else if (this.seite === 2) this.zeigen(3);
    else if (this.wahl.element && !this.rollt) {
      const h = { ...this.wahl };
      heldSpeichern(h);
      this.schliessen();
      this.fertig(h);
    }
  }
}
