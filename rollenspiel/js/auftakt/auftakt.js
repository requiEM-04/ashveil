// Der erste Einstieg nach der Anmeldung: Vorspiel (Film), dann auf einer Bühne die Klasse (neutrale Figur) und das Element (Finger halten, die
// Figur verwandelt sich). Danach steht der Held; wer mag, erzählt am Spieltisch noch seine Vergangenheit (erschaffung/). Dieselbe Bühne dient
// Gästen zum Wechseln (wechsel). Texte in texte.js, Töne in klang.js, Bild in menue/heldenbuehne.js. Läuft im Hauptmenü, nicht im Spiel.
import { KLASSEN, FAEHIG, ULTI_WIRKUNG } from '../kampf/klassen.js?v=n0.128';
import { ELEMENTE } from '../kampf/elemente.js?v=n0.128';
import { WAFFEN_ELEMENT } from '../kampf/waffenelement_daten.js?v=n0.128';
import { waffeTitel } from '../kampf/klassen_daten.js?v=n0.128';
import { ELEMENT_ZEICHEN } from '../heldenwahl.js?v=n0.128';
import { ZAUBER } from '../erschaffung/daten.js?v=n0.128';
import { FINDEN, KLASSE, ELEMENT, ENDE, ELEMENT_WAHL_ART } from './texte.js?v=n0.128';
import { Vorspiel } from './vorspiel.js?v=n0.128';
import { ton, vorab, wecken, antippen } from './klang.js?v=n0.128';

const V = 'n0.128', ORT = new URL('../../', import.meta.url).href, HALTEN = 1.7;   // so lange liegt der Finger auf „Binden“
const KLASSEN_WAHL = Object.keys(KLASSEN).filter(k => !KLASSEN[k].test), ELEMENT_WAHL = Object.keys(ELEMENTE).filter(e => ELEMENTE[e].spielbar !== false);
const el = (tag, klasse, ...kinder) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (tag === 'button') e.type = 'button'; e.append(...kinder.filter(k => k != null)); return e; };
const svg = inhalt => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">${inhalt}</svg>`; return t.content; };
const warte = ms => new Promise(r => setTimeout(r, ms));
export const GESEHEN = 'ashveil.vorspiel';   // Vorspiel schon gelaufen: nach einem Neuladen geht es gleich zur Wahl

let stil = null;
export const stilLaden = () => stil ||= new Promise(ok => { const l = el('link'); l.rel = 'stylesheet'; l.href = `${ORT}auftakt.css?v=${V}`; l.onload = l.onerror = ok; document.head.append(l); });

// Was die Klasse kann (neutral) und was das Element daraus macht: [Taste, Name, Text]
const koennenKlasse = k => { const K = KLASSEN[k]; return k === 'magier' ? [['Q E', 'Zauber des Elements', 'Was sie tun, bestimmt dein Element'], ['R', FAEHIG.strahl.titel, FAEHIG.strahl.text]] : K.kit.map((f, i) => ['QER'[i], FAEHIG[f]?.titel || '', FAEHIG[f]?.text || '']); };
const koennenElement = (k, e) => { const W = WAFFEN_ELEMENT[e]?.[k], Z = ZAUBER[e]; return W ? ['q', 'e', 'r'].map(t => [t.toUpperCase(), W[t]?.titel || '', W[t]?.text || '']) : Z ? [['Q', Z[0], Z[1]], ['E', Z[2], Z[3]], ['R', FAEHIG.strahl.titel, FAEHIG.strahl.text]] : []; };

export class Auftakt {
  // ruhig(): Bewegung reduzieren. leicht: kleine Bilder. halten(an): das Menü darunter steht still, solange die Bühne es verdeckt
  constructor({ ruhig = () => false, leicht = false, halten = () => {} } = {}) {
    Object.assign(this, { ruhig, leicht, halten }); this.lauf = 0; this.offen = false; this.wahl = { klasse: null, element: null };
    const E = this.el = el('div'); E.id = 'auftakt'; E.hidden = true; E.setAttribute('role', 'dialog'); E.setAttribute('aria-label', 'Dein Held');
    E.innerHTML = `<div class="au-buehne"></div><div class="au-schwarz"></div><div class="au-funke" aria-hidden="true"></div><div class="au-film" hidden></div>
      <div class="au-spruch" aria-live="polite"><b></b><span></span></div>
      <section class="au-wahl" hidden><header><h2></h2><p></p></header><div class="au-liste" role="radiogroup"></div>
        <div class="au-mehr" aria-live="polite"></div><div class="au-leiste"><button type="button" class="au-zurueck"></button><button type="button" class="au-haupt"><i></i><span></span></button></div><small class="au-klein"></small></section>
      <section class="au-ende" hidden></section>`;
    const q = s => E.querySelector(s);
    Object.assign(this, { kasten: q('.au-buehne'), schwarz: q('.au-schwarz'), spruch: q('.au-spruch'), tafel: q('.au-wahl'), titel: q('.au-wahl h2'), zeile: q('.au-wahl p'), liste: q('.au-liste'), mehr: q('.au-mehr'), zurueck: q('.au-zurueck'), haupt: q('.au-haupt'), klein: q('.au-klein'), ende: q('.au-ende') });
    this.zurueck.onclick = () => this.gehZurueck?.(); this.halterBinden();
    E.addEventListener('contextmenu', e => e.preventDefault()); E.addEventListener('pointerdown', antippen);
    this.taste = this.taste.bind(this); this.passt = this.passt.bind(this);
    document.body.append(E);
  }
  // Schon hinter der Anmeldung: Stil und Film holen, damit das Vorspiel sofort beginnt
  vorbereiten() { stilLaden(); if (!this.film) { this.film = new Vorspiel(this.el.querySelector('.au-film')); } }

  // Alles nacheinander. gast: Wahl bleibt frei. wechsel: ein Gast tauscht nur den Helden { klasse, element, stufe, xp }. aufbruch: gleich losziehen ist möglich.
  // Gibt { held, danach: 'aufbruch' | 'vergangenheit' | 'fertig' } zurück oder null (abgebrochen)
  async spielen({ gast = false, wechsel = null, vorspiel = true, aufbruch = true, festlegen, tauchen = null }) {
    Object.assign(this, { gast, wechsel, aufbruch, festlegen }); const lauf = ++this.lauf; await stilLaden(); this.offen = true;
    this.wahl = { klasse: wechsel?.klasse || null, element: null }; this.tafel.hidden = this.ende.hidden = true; this.el.classList.toggle('wechsel', !!wechsel); this.spruchZeigen();
    document.body.classList.add('auftakt'); addEventListener('keydown', this.taste, true); addEventListener('resize', this.passt);
    if (tauchen) { await Promise.race([tauchen(), warte(3200)]); if (lauf !== this.lauf) return null; }   // erst taucht das Menü in den Schlund, dann deckt der Auftakt es zu
    this.el.hidden = false; this.dunkel(true); if (!tauchen) await warte(500); if (lauf !== this.lauf) return null;
    this.halten(true);
    if (vorspiel) {
      this.vorbereiten(); let geladen = false;
      await this.film.spielen({ bei: t => { if (!geladen && t > 14) { geladen = true; this.buehneLaden(); } } });   // die Bühne lädt in der zweiten Hälfte des Films
      this.film = null; try { localStorage.setItem(GESEHEN, '1'); } catch (e) { /* ohne Speicher */ } if (lauf !== this.lauf) return null;
    }
    this.el.classList.add('sucht');   // braucht die Bühne noch, glimmt das Irrlicht im Dunkeln
    return new Promise((ok, nein) => { this.antwort = ok; this.buehneLaden().then(() => { if (lauf === this.lauf) this.auftritt(!!wechsel); }, nein); });
  }
  // Nur den Film (Einstellungen)
  async nurVorspiel() {
    if (this.offen) return; await stilLaden(); this.vorbereiten(); this.offen = true; this.el.hidden = false; this.tafel.hidden = this.ende.hidden = true; this.spruchZeigen(); this.dunkel(true); document.body.classList.add('auftakt'); this.halten(true);
    await this.film.spielen(); this.film = null; this.halten(false); this.schliessen();
  }
  // Die Bühne mit der ersten Figur; einmal je Auftakt
  buehneLaden() {
    return this.laedt ||= (async () => {
      const [{ HeldenBuehne }] = await Promise.all([import('../../menue/heldenbuehne.js?v=n0.128'), vorab(['verbergen', 'wasser_sog', 'landung_hart'])]);
      const blitze = await import('../ruhe.js?v=n0.128').then(r => r.ruheLesen('blitze')).catch(() => null);
      const B = this.buehne = new HeldenBuehne(this.kasten, { leicht: this.leicht, ruhig: this.ruhig, gedaempft: () => blitze === 'gedaempft' || this.ruhig(), ton });
      await B.bereit; const k = this.wahl.klasse ||= 'krieger'; await B.klasse(k); return B;
    })().catch(e => { this.laedt = null; throw e; });
  }
  async auftritt(gleich) {
    const lauf = this.lauf; this.el.classList.remove('sucht'); this.passt(true); this.buehne.start?.();
    if (!gleich) { this.dunkel(false); this.el.classList.add('fern'); for (const s of FINDEN.slice(0, 1)) { this.spruchZeigen('', s); await warte(this.ruhig() ? 1400 : 2600); if (lauf !== this.lauf) return; } this.spruchZeigen(); this.el.classList.remove('fern'); }
    this.dunkel(false); this.klassenSeite();
  }
  dunkel(an) { this.schwarz.classList.toggle('an', an); }
  spruchZeigen(gross = '', klein = '') { const [b, s] = this.spruch.children; this.spruch.classList.toggle('an', !!(gross || klein)); if (gross || klein) { b.textContent = gross; s.textContent = klein; } }

  // Platz des Helden: was die Tafel frei lässt
  passt(sofort) {
    if (!this.buehne || !this.offen) return; const W = innerWidth, H = innerHeight, zu = this.tafel.hidden || this.el.classList.contains('frei'), quer = W > H * 1.05; let x = 0.5, y = 0.5, b = 0.9, h = 0.86;
    if (!zu) { const r = this.tafel.getBoundingClientRect(); if (quer) { x = (r.right + W) / 2 / W; b = Math.max(0.3, (W - r.right) / W * 0.92); h = 0.9; } else { const oben = this.titel.getBoundingClientRect().bottom + 4, unten = this.liste.getBoundingClientRect().top - 6; y = (oben + unten) / 2 / H; h = Math.max(0.3, (unten - oben) / H); } }
    this.buehne.rahmen({ x, y, b, h }, this.nah || 'ganz', sofort === true);
  }

  // ---------- Seite 1: die Klasse, neutral ----------
  klassenSeite() {
    this.seite = 'klasse'; this.nah = 'ganz'; const T = KLASSE; this.tafelFuellen(T.titel, T.zeile, KLASSEN_WAHL.map(k => [k, KLASSEN[k].titel, KLASSEN[k].zeichen, KLASSEN[k].farbe]), this.wahl.klasse, k => this.klasseWaehlen(k));
    this.zurueck.textContent = 'Abbrechen'; this.zurueck.hidden = !this.wechsel; this.gehZurueck = () => this.fertig(null); this.knopf(T.weiter, () => this.elementSeite()); this.klein.textContent = this.gast ? ELEMENT.frei : '';
    this.klasseText(); this.zeigen();
    for (const k of KLASSEN_WAHL) if (!this.leicht && k !== this.wahl.klasse) this.buehne.vorholen?.(k);
  }
  klasseText() { const k = this.wahl.klasse, K = KLASSEN[k]; this.mehrFuellen(K.titel, KLASSE.text[k] || K.rolle, [[null, waffeTitel(k, K.waffen[0]), '']].concat(koennenKlasse(k)), K.farbe); }
  async klasseWaehlen(k) {
    if (k === this.wahl.klasse) { this.buehne.geste(); return; } this.wahl.klasse = k; this.klasseText(); this.markieren(k); this.haupt.disabled = true;
    try { await this.buehne.klasse(k); } catch (e) { console.warn('Auftakt: Figur kam nicht', e); } if (this.wahl.klasse === k && this.seite === 'klasse') { this.haupt.disabled = false; clearTimeout(this.gruss); this.gruss = setTimeout(() => { if (this.seite === 'klasse' && this.wahl.klasse === k) this.buehne.geste(); }, 700); }
  }

  // ---------- Seite 2: das Element ----------
  elementSeite() {
    this.seite = 'element'; const T = ELEMENT; this.wahl.waffe = KLASSEN[this.wahl.klasse].waffen[0]; clearTimeout(this.gruss);
    const wuerfeln = ELEMENT_WAHL_ART === 'wuerfeln' && !this.gast; if (wuerfeln) this.wahl.element ||= ELEMENT_WAHL[Math.floor(Math.random() * ELEMENT_WAHL.length)];
    const e = this.wahl.element || this.wechsel?.element || ELEMENT_WAHL[0];
    this.tafelFuellen(T.titel, wuerfeln ? T.gewuerfelt : T.zeile, (wuerfeln ? [e] : ELEMENT_WAHL).map(i => [i, ELEMENTE[i].name, ELEMENT_ZEICHEN[i], ELEMENTE[i].kanteHell || ELEMENTE[i].kante]), e, i => this.elementWaehlen(i));
    this.zurueck.textContent = 'Zurück'; this.zurueck.hidden = false; this.gehZurueck = () => { this.wahl.element = null; this.buehne.zurueck(); this.buehne.element(null); this.klassenSeite(); };
    this.klein.textContent = this.gast ? T.frei : T.fest; this.zeigen(); this.elementWaehlen(e);
  }
  async elementWaehlen(e) {
    this.wahl.element = e; const k = this.wahl.klasse, farbe = ELEMENTE[e].kanteHell || ELEMENTE[e].kante; this.el.style.setProperty('--el', farbe); this.markieren(e);
    this.mehrFuellen(ELEMENTE[e].name, ELEMENT.text[e] || '', koennenElement(k, e), farbe); this.knopf(ELEMENT.laedt, null, true); this.haupt.disabled = true;
    try { await this.buehne.element(e); for (let i = 0; i < 100 && !this.buehne.bindenBereit; i++) await warte(50); } catch (x) { console.warn('Auftakt: Element kam nicht', x); }
    if (this.seite === 'element' && this.wahl.element === e) { this.haupt.disabled = false; this.knopf(ELEMENT.binden, null, true); vorab(this.buehne.toeneVon?.(e) || []); }
  }
  // Halten: Finger, Maus oder Leertaste. Wer den Knopf nur auslösen kann (Bedienhilfen), bindet mit einem Klick
  halterBinden() {
    const b = this.haupt; let uhr = 0, zuletzt = 0; this.halt = 0;
    const bild = z => { uhr = requestAnimationFrame(bild); const dt = Math.min(0.05, (z - zuletzt) / 1000 || 0); zuletzt = z; this.halt = Math.min(1, Math.max(0, this.halt + (this.haelt ? dt / HALTEN : -dt / 0.45))); b.style.setProperty('--h', this.halt); this.buehne?.laden(this.halt);
      if (this.halt >= 1) { cancelAnimationFrame(uhr); uhr = 0; this.haelt = false; this.binden(); } else if (!this.haelt && this.halt <= 0) { cancelAnimationFrame(uhr); uhr = 0; this.nah = 'ganz'; this.passt(); this.el.classList.remove('laedt'); } };
    this.halteAn = () => { if (this.haelt || b.disabled || this.seite !== 'element' || !this.wahl.element) return; this.haelt = true; this.nah = 'nah'; this.passt(); this.el.classList.add('laedt'); this.knopf(ELEMENT.halten, null, true); if (!uhr) { zuletzt = performance.now(); uhr = requestAnimationFrame(bild); } };
    this.halteAus = () => { if (!this.haelt) return; this.haelt = false; if (this.seite === 'element') this.knopf(ELEMENT.binden, null, true); };
    b.addEventListener('pointerdown', e => { if (this.seite !== 'element') return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { /* ohne */ } this.halteAn(); });
    for (const art of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(art, this.halteAus);
    b.addEventListener('touchstart', e => { if (this.seite === 'element') e.preventDefault(); }, { passive: false });
    b.addEventListener('click', e => { if (this.seite === 'element') { if (e.detail === 0 && !b.disabled && !this.halt) this.binden(); return; } this.tun?.(); });
  }

  // ---------- Der Augenblick ----------
  async binden() {
    if (this.seite !== 'element' || !this.wahl.element) return; this.seite = 'tat'; const lauf = this.lauf, { klasse, waffe, element } = this.wahl, B = this.buehne; this.el.classList.remove('laedt'); this.el.classList.add('frei'); this.tafel.classList.remove('an');
    const fest = Promise.resolve(this.festlegen?.({ klasse, waffe, element })).catch(e => { console.warn('Held nicht gespeichert', e); return null; });
    this.nah = 'nah'; this.passt(); try { navigator.vibrate?.([30, 40, 260]); } catch (e) { /* ohne */ }
    await B.verwandeln({
      knall: () => { this.el.classList.add('blitz'); }, meister: () => { this.spruchZeigen('', ELEMENT.meister); }, zurueck: () => { this.spruchZeigen('', ELEMENT.anfang); this.nah = 'ganz'; this.passt(); },
    });
    this.el.classList.remove('blitz'); if (lauf !== this.lauf) return; let held = await fest || { klasse, waffe, element, stufe: 1, xp: 0 }; if (lauf !== this.lauf) return;
    this.anders = held.klasse !== klasse || held.element !== element;   // das Konto hatte schon einen Helden (anderes Gerät)
    if (this.anders) { this.spruchZeigen(); await B.fertigerHeld(held.klasse, held.element, 0).catch(() => {}); }
    this.schluss(held);
  }

  // ---------- Der Held steht ----------
  schluss(held) {
    this.seite = 'ende'; this.held = held; this.spruchZeigen(); this.tafel.hidden = true; this.el.classList.remove('frei'); const E = this.ende, K = KLASSEN[held.klasse], X = ELEMENTE[held.element], kn = (klasse, text, tun, dazu) => { const b = el('button', klasse, el('span', '', text), dazu ? el('small', '', dazu) : null); b.onclick = tun; return b; };
    this.el.style.setProperty('--el', X?.kanteHell || X?.kante || '#c5d8a0');
    const T = el('div', 'au-titel', el('b', '', K?.titel || held.klasse), el('i'), el('span', '', X?.name || held.element)), R = el('div', 'au-knoepfe');
    const erzaehlt = !!this.wechsel?.erzaehlt;
    if (this.anders) E.replaceChildren(T, el('p', '', ENDE.schonEiner), R); else if (this.wechsel) E.replaceChildren(T, el('p', '', ENDE.gewechselt), R); else E.replaceChildren(T, R);
    if (this.aufbruch) R.append(kn('au-los', ENDE.aufbruch, () => this.fertig('aufbruch')));
    if (!erzaehlt && !this.anders) R.append(kn('au-neben', ENDE.vergangenheit, () => this.fertig('vergangenheit'), ENDE.vergangenheitText));
    if (this.wechsel || !this.aufbruch) R.append(kn('au-neben', ENDE.fertig, () => this.fertig('fertig')));
    if (this.gast) R.append(kn('au-leise', ENDE.nochmal, () => this.nochmal()));
    E.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => E.classList.add('an')));
    // Der Held bleibt frei: hochkant über der Tafel, quer links daneben
    const r = E.getBoundingClientRect(), W = innerWidth, H = innerHeight; this.nah = 'ganz'; if (W > H * 1.05) this.buehne.rahmen({ x: r.left / 2 / W + 0.03, y: 0.5, b: r.left / W * 0.9, h: 0.88 }, 'ganz'); else this.buehne.rahmen({ x: 0.5, y: (r.top + 20) / 2 / H, b: 0.9, h: (r.top - 30) / H }, 'ganz');
  }
  async nochmal() { this.endeZu(); this.wechsel = { ...this.held, erzaehlt: this.wechsel?.erzaehlt }; this.wahl = { klasse: this.held.klasse, element: null }; this.buehne.zurueck(); this.buehne.element(null); await this.buehne.klasse(this.held.klasse); this.klassenSeite(); }
  endeZu() { this.ende.classList.remove('an'); this.ende.hidden = true; }
  async fertig(danach) {
    if (!this.antwort) return; const ok = this.antwort, held = this.held || null; this.antwort = null; this.dunkel(true); this.tafel.classList.remove('an'); this.ende.classList.remove('an'); await warte(420);
    if (danach !== 'aufbruch') this.halten(false); this.schliessen(); ok(danach ? { held, danach } : null);
  }
  schliessen() {
    this.lauf++; this.offen = false; this.seite = null; this.held = null; removeEventListener('keydown', this.taste, true); removeEventListener('resize', this.passt); clearTimeout(this.gruss); this.haelt = false; this.halt = 0;
    this.buehne?.weg(); this.buehne = null; this.laedt = null; this.film?.weg(); this.film = null; this.el.hidden = true; this.tafel.hidden = this.ende.hidden = true; this.el.classList.remove('frei', 'laedt', 'blitz', 'fern', 'sucht'); document.body.classList.remove('auftakt');
  }
  weg() { this.antwort = null; this.schliessen(); this.el.remove(); }

  // ---------- Tafel ----------
  tafelFuellen(titel, zeile, punkte, an, tun) {
    this.titel.textContent = titel; this.zeile.textContent = zeile; this.tafel.dataset.seite = this.seite; this.el.style.removeProperty('--h');
    this.liste.replaceChildren(...punkte.map(([id, name, zeichen, farbe]) => { const b = el('button', 'au-punkt', svg(zeichen), el('span', '', name)); b.dataset.id = id; b.style.setProperty('--k', farbe); b.setAttribute('role', 'radio'); b.onclick = () => tun(id); return b; })); this.markieren(an);
  }
  markieren(id) { for (const b of this.liste.children) { const an = b.dataset.id === id; b.classList.toggle('an', an); b.setAttribute('aria-checked', an); b.tabIndex = an ? 0 : -1; } }
  mehrFuellen(name, text, koennen, farbe) {
    const L = el('ul'); for (const [taste, titel, was] of koennen) { const li = el('li', taste ? '' : 'waffe', taste ? el('kbd', '', taste) : null, el('b', '', titel), was ? el('small', '', was) : null); L.append(li); }
    this.mehr.style.setProperty('--k', farbe); this.mehr.replaceChildren(el('h3', '', name), el('p', '', text), L); this.mehr.classList.remove('neu'); void this.mehr.offsetWidth; this.mehr.classList.add('neu');
  }
  knopf(text, tun, halten = false) { this.haupt.lastElementChild.textContent = text; this.haupt.classList.toggle('halten', halten); if (tun !== null) this.tun = tun; }
  zeigen() { this.haupt.disabled = false; this.tafel.hidden = false; this.el.classList.remove('frei'); this.passt(); requestAnimationFrame(() => requestAnimationFrame(() => { this.tafel.classList.add('an'); this.passt(); })); }
  // Pfeile wechseln, Enter weiter, Leertaste oder Enter halten bindet
  taste(e) {
    if (!this.offen || !this.el.querySelector('.au-film').hidden) return; const hoch = e.type === 'keyup'; if (e.altKey || e.ctrlKey || e.metaKey) return; e.stopPropagation();
    if (this.seite !== 'klasse' && this.seite !== 'element') return; const ids = [...this.liste.children].map(b => b.dataset.id), i = ids.indexOf(this.seite === 'klasse' ? this.wahl.klasse : this.wahl.element), geh = d => { e.preventDefault(); this.liste.children[(i + d + ids.length) % ids.length].click(); };
    if (this.haelt && !hoch) { e.preventDefault(); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') geh(1); else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') geh(-1);
    else if (e.key === 'Escape' && !this.zurueck.hidden) this.gehZurueck();
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (e.repeat || this.haupt.disabled) return; if (this.seite === 'klasse') this.tun?.(); else { this.halteAn(); const los = x => { if (x.key === e.key) { this.halteAus(); removeEventListener('keyup', los, true); } }; addEventListener('keyup', los, true); } }
  }
}
export { wecken };
