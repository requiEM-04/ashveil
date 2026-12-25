// Der Weg zum Helden. Die eigentliche Heldenerschaffung (Spieltisch, zehn Schritte) liegt in erschaffung/ und kommt erst, wenn sie gebraucht wird.
// Hier: heldLesen(), Bilder, und die kurze Fassung Klasse → Waffe → Element. Sie dient dem Testgelände ({ test: true }, nichts wird gespeichert,
// gilt bis zum Neuladen) und als Rückfall, wenn der Spieltisch nicht lädt. Der Held steht danach fest (Wunsch 15.12.): konto/konto.js legt ihn
// im Konto fest (angemeldet) und im Browser unter ashveil.held = { klasse, waffe, element, stufe, xp }.
// Eigenes Menü im Stil des Hauptmenüs, läuft im Hauptmenü (nach der Anmeldung) und im Spiel (Einladelink ohne Held).
import { KLASSEN, FAEHIG, ULTI_WIRKUNG, ULTI_FORM } from './kampf/klassen.js?v=n0.128';
import { ELEMENTE } from './kampf/elemente.js?v=n0.128';
import { WAFFEN_TEXT, waffeTitel } from './kampf/klassen_daten.js?v=n0.128';
import { ELEMENT56 } from './element56_daten.js?v=n0.128';
export { WAFFEN_TEXT };

const SCHLUESSEL = 'ashveil.held';
const EINE_WAFFE = Object.values(KLASSEN).every(K => K.test || K.waffen.length === 1);   // dann gibt es keinen Schritt „Waffe“
export const ELEMENT_ZEICHEN = {
  schwarzfeuer: '<path d="M16 29c-5.5 0-9-3.6-9-8.4 0-5.6 5.2-8 5.6-14.1 3 2.2 4.4 5.2 4 8.6 1.6-1 2.6-2.8 2.6-4.9 3.4 2.6 5.8 6.2 5.8 10.4 0 4.8-3.5 8.4-9 8.4z"/>',
  dunkelblitz: '<path d="M19 3L8 18h7l-3 11 12-16h-7z"/>',
  pesthauch: '<path d="M16 3c-3.6 5.6-8.6 10.4-8.6 16 0 5 3.9 9 8.6 9s8.6-4 8.6-9c0-5.6-5-10.4-8.6-16zm-2.4 14.2a2 2 0 110 4 2 2 0 010-4zm5.2 3.6a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8z"/>',
  schwarzwasser: '<path d="M3 21c3.2 0 4.4-2.2 6.6-5.6C12 11.6 15 8 20.4 8c3.6 0 6.2 1.8 7.6 4.6-1.8-1-3.8-1.3-5.6-.6 1.8.6 3 2 3 3.8-2.2-1.6-5.4-1.4-7.2.6-1.9 2-2.6 4.6-4.6 6.2-1.6 1.3-3.8 1.8-6.6 1.8H3z"/><path d="M3 25.6h26v2.4H3z"/>',
  grabeserde: '<path d="M4 25l4.6-11 2.2 4 3.4-12 3.8 9.4 2-3.4 4.6 13z"/><path d="M3 26.6h26V29H3z"/>',
  blut: '<path d="M16 4c5 6 8 10 8 15a8 8 0 0 1-16 0c0-5 3-9 8-15z"/><path d="M12 20a4 4 0 0 0 4 4"/>',
};
// Bild je Klasse aus dem Spiel (menue/helden/, neu aufnehmen, wenn sich die Figuren ändern). Mit Element: wie der Held am Anfang aussieht, meister: auf der letzten Stufe
export const heldBild = (klasse, element = null, meister = false) => new URL(`../menue/helden/${klasse}${ELEMENT56[element] ? '_' + ELEMENT56[element] + (meister ? '_12' : '') : ''}.webp?v=n0.128`, import.meta.url).href;
const svg = inhalt => `<svg viewBox="0 0 32 32" aria-hidden="true">${inhalt}</svg>`;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function heldLesen() {
  try { const h = JSON.parse(localStorage.getItem(SCHLUESSEL) || 'null'); if (h && KLASSEN[h.klasse] && !KLASSEN[h.klasse].test) { if (!KLASSEN[h.klasse].waffen.includes(h.waffe)) h.waffe = KLASSEN[h.klasse].waffen[0]; return h; } } catch (e) { /* ohne Speicher */ }
  return null;
}

export class Heldenwahl {
  // fertig(held): Held übernehmen und weiterspielen
  constructor(fertig) {
    this.fertig = fertig;
    this.wahl = { klasse: null, waffe: null, element: null };
    const el = this.el = document.createElement('div');
    el.id = 'heldenwahl'; el.hidden = true;
    el.innerHTML = `
      <div class="rahmen">
        <h2 class="titel">Heldenerschaffung</h2>
        <ol class="schritte"><li data-s="1">Klasse</li>${EINE_WAFFE ? '' : '<li data-s="2">Waffe</li>'}<li data-s="3">Element</li></ol>
        <section data-seite="1"><div class="karten klassen"></div></section>
        <section data-seite="2" hidden><div class="karten waffen"></div></section>
        <section data-seite="3" hidden>
          <div class="held-gross" aria-hidden="true"></div>
          <div class="wurf"><div class="wuerfel"></div><b class="name"></b><p class="hinweis"></p></div>
        </section>
        <div class="leiste"><button class="zurueck">Zurück</button><span class="mitte"></span><button class="weiter haupt" disabled>Weiter</button></div>
      </div>`;
    document.body.appendChild(el);
    this.seite = 1;
    el.querySelector('.zurueck').onclick = () => {
      if (this.rollt || this.fest) return;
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
      b.innerHTML = `<i class="bild" style="background-image:url(${heldBild(id)})"></i><span class="text">${svg(K.zeichen)}<b>${esc(K.titel)}</b><small>${esc(K.rolle)}</small><span class="pool">${K.waffen.map(w => esc(waffeTitel(id, w))).join(' · ')}</span><ul>${kit}<li class="ulti"><kbd>F</kbd>${esc(ulti)}</li></ul></span>`;
      b.onclick = () => { this.wahl.klasse = id; this.wahl.waffe = K.waffen.length === 1 ? K.waffen[0] : null; this.markieren(); };
      b.ondblclick = () => { this.wahl.klasse = id; this.weiter(); };
      kl.appendChild(b);
    }
  }

  // Der Spieltisch; bis er da ist, bleibt der Bildschirm, wie er war. aufbruch: im Hauptmenü, „Aufbrechen“ beginnt gleich den Feldzug.
  // held: steht schon fest (js/auftakt/), erzählt wird nur noch seine Vergangenheit.
  // halten(an): was darunter liegt, steht still, solange der Tisch es ganz verdeckt (schont die Grafikkarte, vor allem am Handy)
  async oeffnen({ abbrechbar = true, test = false, vorher = null, aufbruch = null, halten = null, held = null } = {}) {
    this.abbrechbar = abbrechbar; this.test = test; this.fest = null;
    if (!test) {
      let uhr = 0; const frei = () => { clearTimeout(uhr); halten?.(false); };
      try {
        const { Erschaffung } = await (this.laedt ||= import('./erschaffung/erschaffung.js?v=n0.128'));
        if (this.vorbei) return;
        this.tisch ||= new Erschaffung({ elementZeichen: ELEMENT_ZEICHEN });
        uhr = setTimeout(() => { if (this.tisch?.offen) halten?.(true); }, 700);
        return await this.tisch.oeffnen({ held, fertig: h => { frei(); this.fertig(h); aufbruch?.(); }, spaeter: aufbruch && (h => { frei(); this.fertig(h); }), abbruch: abbrechbar ? frei : null });
      } catch (e) { frei(); console.warn('Der Spieltisch kam nicht, es gilt die kurze Heldenerschaffung', e); this.laedt = null; this.tisch?.schliessen(); }
    }
    if (held) { this.fertig(held); return; }   // ohne Tisch keine Vergangenheit, die lässt sich im Lager nachholen
    const alt = vorher || heldLesen();
    this.wahl = { klasse: alt?.klasse || null, waffe: alt?.waffe || null, element: null };
    this.el.querySelector('.titel').textContent = test ? 'Klasse testen' : 'Heldenerschaffung';
    this.el.classList.toggle('test', test);
    this.el.hidden = false;
    document.body.classList.add('heldenwahl');
    this.zeigen(1);
  }
  schliessen() { this.el.hidden = true; document.body.classList.remove('heldenwahl'); }
  weg() { this.vorbei = true; this.tisch?.weg(); this.tisch = null; this.el.remove(); }
  get offen() { return !this.el.hidden || !!this.tisch?.offen; }

  zeigen(n, bleiben = false) {   // bleiben: Seite nur neu beschriften (nach dem Festlegen), nicht neu würfeln
    this.seite = n;
    this.el.querySelectorAll('section').forEach(s => { s.hidden = +s.dataset.seite !== n; });
    this.el.querySelectorAll('.schritte li').forEach(li => { li.classList.toggle('an', +li.dataset.s === n); li.classList.toggle('fertig', +li.dataset.s < n); });
    this.el.querySelector('.zurueck').style.visibility = (n > 1 || this.abbrechbar) && !this.fest ? 'visible' : 'hidden';
    this.el.querySelector('.zurueck').textContent = n === 1 ? 'Abbrechen' : 'Zurück';
    this.el.dataset.seiteJetzt = n;
    if (n === 3) { const g = this.el.querySelector('.held-gross'); g.style.backgroundImage = `url(${heldBild(this.wahl.klasse, this.wahl.element)})`; }
    if (n === 2) this.waffenZeigen();
    if (n === 3 && !bleiben) { if (this.test) this.wuerfeln(); else this.wurfVorbereiten(); }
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

  // Vor dem Wurf (nicht im Test): leerer Stein, der Knopf heißt „Element würfeln“. Gewürfelt wird einmal, danach steht der Held fest.
  wurfVorbereiten() {
    clearTimeout(this.uhr); this.rollt = false; this.wahl.element = null;
    const w = this.el.querySelector('.wuerfel');
    w.innerHTML = ''; w.classList.remove('steht', 'dreh'); this.el.style.setProperty('--el', 'transparent'); w.style.setProperty('--k', KLASSEN[this.wahl.klasse]?.farbe || '#c5d8a0');
    this.el.querySelector('.wurf .name').textContent = '?';
    this.el.querySelector('.wurf .hinweis').textContent = 'Das Element wird einmal gewürfelt. Danach steht dein Held fest: Klasse, Waffe und Element bleiben.';
  }
  // Element würfeln: die Namen laufen durch und bleiben auf einem stehen
  wuerfeln() {
    // nur Elemente mit fertiger Mechanik (spielbar: false = Bild schon da, waffen.js noch nicht)
    const ids = Object.keys(ELEMENTE).filter(id => ELEMENTE[id].spielbar !== false), ziel = ids[Math.floor(Math.random() * ids.length)];
    const w = this.el.querySelector('.wuerfel'), name = this.el.querySelector('.wurf .name'), hin = this.el.querySelector('.wurf .hinweis');
    this.wahl.element = null; this.rollt = true; this.markieren();
    hin.textContent = this.test ? 'Nur zum Testen: gilt bis zum Neuladen.' : 'Das Element wird gewürfelt und bleibt bei diesem Helden.';
    let i = 0, warte = 55;
    const schritt = () => {
      const id = i >= 11 ? ziel : ids[i % ids.length];
      w.innerHTML = svg(ELEMENT_ZEICHEN[id] || ''); this.el.style.setProperty('--el', ELEMENTE[id].kante || '#c5d8a0'); w.style.setProperty('--k', ELEMENTE[id].kante || '#c5d8a0');
      name.textContent = ELEMENTE[id].name;
      w.classList.remove('dreh'); void w.offsetWidth; w.classList.add('dreh');
      if (i >= 11) {
        this.rollt = false; this.wahl.element = ziel;
        w.classList.add('steht'); hin.textContent = 'Dein Element: ' + ELEMENTE[ziel].name + '. Es prägt Effekte, Schaden und Ulti.' + (this.test ? '' : ' Dein Held steht jetzt fest.');
        if (!this.test) this.festlegen();
        this.markieren(); return;
      }
      w.classList.remove('steht');
      i++; warte *= 1.16;
      this.uhr = setTimeout(schritt, warte);
    };
    clearTimeout(this.uhr);
    schritt();
  }

  // Gleich nach dem Wurf festlegen (ein Neuladen würfelt nicht neu). Hat das Konto schon einen Helden (anderes Gerät), gilt der.
  async festlegen() {
    const h = { ...this.wahl };
    this.fest = 'laeuft'; this.markieren();
    let fest = h;
    try { const K = await import('./konto/konto.js?v=n0.128'); fest = await K.heldFestlegen(h); }
    catch (e) { console.warn('Held nicht gespeichert', e); try { localStorage.setItem(SCHLUESSEL, JSON.stringify({ ...h, stufe: 1, xp: 0 })); } catch (x) { /* ohne Speicher */ } }
    if (fest.klasse !== h.klasse || fest.element !== h.element) {
      this.el.querySelector('.wurf .hinweis').textContent = 'Dein Konto hat schon einen Helden: ' + (KLASSEN[fest.klasse]?.titel || fest.klasse) + ' · ' + (ELEMENTE[fest.element]?.name || fest.element) + '. Er bleibt.';
      const w = this.el.querySelector('.wuerfel');
      w.innerHTML = svg(ELEMENT_ZEICHEN[fest.element] || ''); this.el.style.setProperty('--el', ELEMENTE[fest.element]?.kante || 'transparent'); w.style.setProperty('--k', ELEMENTE[fest.element]?.kante || '#c5d8a0');
      this.el.querySelector('.wurf .name').textContent = ELEMENTE[fest.element]?.name || fest.element;
    }
    this.wahl = { klasse: fest.klasse, waffe: fest.waffe, element: fest.element };
    this.fest = fest; this.zeigen(3, true);
  }

  markieren() {
    this.el.querySelectorAll('.klassen .karte').forEach(b => b.classList.toggle('an', b.dataset.klasse === this.wahl.klasse));
    this.el.querySelectorAll('.waffen .karte').forEach(b => b.classList.toggle('an', b.dataset.waffe === this.wahl.waffe));
    const wurfOffen = this.seite === 3 && !this.test && !this.rollt && !this.wahl.element;
    const ok = this.seite === 1 ? !!this.wahl.klasse : this.seite === 2 ? !!this.wahl.waffe : wurfOffen || (!!this.wahl.element && !this.rollt && this.fest !== 'laeuft');
    const wb = this.el.querySelector('.weiter');
    wb.disabled = !ok;
    wb.textContent = this.seite !== 3 ? 'Weiter' : this.test ? 'Übernehmen' : wurfOffen || this.rollt ? 'Element würfeln' : 'Held erschaffen';
    const K = KLASSEN[this.wahl.klasse];
    this.el.querySelector('.mitte').textContent = K ? K.titel + (this.wahl.waffe ? ' · ' + waffeTitel(this.wahl.klasse, this.wahl.waffe) : '') + (this.wahl.element ? ' · ' + ELEMENTE[this.wahl.element].name : '') : '';
  }

  weiter() {
    if (this.el.querySelector('.weiter').disabled && !(this.seite === 1 && this.wahl.klasse) && !(this.seite === 2 && this.wahl.waffe)) return;
    if (this.seite === 1) {
      const K = KLASSEN[this.wahl.klasse];
      if (K.waffen.length === 1) { this.wahl.waffe = K.waffen[0]; this.zeigen(3); } else this.zeigen(2);
    } else if (this.seite === 2) this.zeigen(3);
    else if (!this.test && !this.rollt && !this.wahl.element) this.wuerfeln();
    else if (this.wahl.element && !this.rollt && this.fest !== 'laeuft') {
      const h = this.test ? { ...this.wahl } : { ...this.wahl, ...(this.fest && typeof this.fest === 'object' ? { stufe: this.fest.stufe, xp: this.fest.xp } : {}) };
      this.schliessen();
      this.fertig(h);
    }
  }
}
