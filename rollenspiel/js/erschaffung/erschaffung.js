// Heldenerschaffung am Spieltisch: Ein Erzähler fragt, Karten werden verdeckt ausgeteilt und umgedreht, rechts füllt sich der Heldenbogen.
// Zehn Schritte (FRAGEN in daten.js), am Ende fünfmal zwei Würfel, die man selbst verteilt. Was gewählt ist, liegt als Entwurf im Browser:
// Neu laden setzt fort und würfelt nicht noch einmal. Erst „So sei es“ legt den Helden fest (konto.heldFestlegen) und schreibt danach den
// Bereich „held“ (stand.js), aus dem wirkung.js Kampf und Proben rechnet.
// Bedienung: Klick oder Tippen wählt, noch einmal oder „Weiter“ bestätigt; am PC auch 1–6, Enter und Rücktaste. Eine Zeile im Bogen führt zurück.
// Zeichnet höchstens eine 3D-Fläche zugleich (Würfel oder Figur), auf kleinen Bildschirmen steht statt der Figur ihr Bild.
import { KLASSEN, FAEHIG, ULTI_WIRKUNG } from '../kampf/klassen.js?v=n0.125';
import { ELEMENTE } from '../kampf/elemente.js?v=n0.125';
import { waffeTitel } from '../kampf/klassen_daten.js?v=n0.125';
import { WAFFEN_ELEMENT } from '../kampf/waffenelement_daten.js?v=n0.125';
import { SPEICHER, lies, schreib } from '../konto/konto.js?v=n0.125';
import { bereich, sichern } from '../feldzug/stand.js?v=n0.125';
import { PROBEN } from '../feldzug/sachen.js?v=n0.125';
import { schuetteln, wurfTon } from '../feldzug/probe.js?v=n0.125';
import { vorab } from '../kampf/toene_datei.js?v=n0.125';
import { RUBRIKEN, BANDEN, BANDEN_VON, HERKUNFT, KOENNEN, SCHWUERE, MALE, WERTE, WERTE_REIHE, NAMEN, FRAGEN, schlusssatz } from './daten.js?v=n0.125';
import { proben, wurfText, probeText, vollstaendig, herkunftVon } from './wirkung.js?v=n0.125';
import { zeichen } from './zeichen.js?v=n0.125';

const V = 'n0.125', ORT = new URL('../../', import.meta.url).href;
const bild = n => `${ORT}menue/erschaffung/${n}.webp?v=${V}`;
const heldBild = k => `${ORT}menue/helden/${k}.webp?v=${V}`;
const banner = n => new URL(`../../../bilder/banner/${n.replace(/^(ober|unter)_/, '')}.webp?v=${V}`, import.meta.url).href;
const REIHE = ['rubrik', 'bande', 'herkunft', 'klasse', 'element', 'erste', 'schwur', 'mal', 'werte', 'name'];
const WUERFEL = 'knochen';   // liegt schon auf dem Tisch, die anderen Würfel (js/wuerfel.js DESIGNS) stehen zur Wahl
const KLASSEN_WAHL = Object.keys(KLASSEN).filter(k => !KLASSEN[k].test);
const ELEMENT_WAHL = Object.keys(ELEMENTE).filter(e => ELEMENTE[e].spielbar !== false);
const TASTEN = ['q', 'e', 'r'];
// Q und E des Magiers heißen je Element anders (wie waffen.js stand())
const ZAUBER = {
  schwarzfeuer: ['Irrlicht-Kette', 'Springt von einem Gegner zum nächsten', 'Glutring', 'Ein Ring aus Feuer um dich'], dunkelblitz: ['Gabelblitz', 'Teilt sich zwischen mehreren Gegnern', 'Blitzsprung', 'Du bist weg, bevor es donnert'],
  pesthauch: ['Seuche', 'Steckt an, wer danebensteht', 'Faulnebel', 'Eine Wolke, in der keiner lange bleibt'], schwarzwasser: ['Sog', 'Zieht Gegner zusammen', 'Welle', 'Wirft zurück, was vor dir steht'],
  grabeserde: ['Spitzen', 'Stein bricht unter ihnen hervor', 'Erdwall', 'Eine Mauer, wo keine war'], blut: ['Blutfaden', 'Bindet dich an dein Opfer', 'Aderlass', 'Du gibst Blut und nimmst mehr'],
};
// Was die Figur vormacht, solange die Fähigkeit markiert ist
const CLIPS = {
  krieger: ['Krieger_Sturm', 'Krieger_Konter', 'Krieger_Sprungschlag'], schurke: ['Schurke_Schatten', 'Schurke_Schnitt', 'Schurke_Garde'],
  schuetze: ['Schuetze_Gezielt', 'Schuetze_Streu', 'Schuetze_Nagel'], magier: ['Magier_Wurf', 'Magier_Ring', 'Magier_Strahl_Halten'],
};
export const ersteFaehigkeit = (klasse, element, taste) => {
  const i = TASTEN.indexOf(taste), F = FAEHIG[KLASSEN[klasse]?.kit[i]], Z = ZAUBER[element];
  const W = WAFFEN_ELEMENT[element]?.[klasse]?.[taste];   // Krieger, Schurke, Schütze: im Element heißt und wirkt sie anders
  return F ? { titel: W?.titel || F.titel, text: W?.text || F.text } : Z && i >= 0 ? { titel: Z[i * 2], text: Z[i * 2 + 1] } : { titel: '', text: '' };
};

const w6 = () => { const u = new Uint32Array(1); do crypto.getRandomValues(u); while (u[0] >= 4294967292); return 1 + u[0] % 6; };
const zufall = liste => liste[Math.floor(Math.random() * liste.length)];
const warte = ms => new Promise(r => setTimeout(r, ms));
const el = (tag, klasse, ...kinder) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (tag === 'button') e.type = 'button'; e.append(...kinder.filter(k => k != null)); return e; };
const html = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content; };
const klein = () => document.documentElement.classList.contains('handy') || matchMedia('(max-width: 900px), (max-height: 520px)').matches;
const augen = n => `<svg class="es-auge" viewBox="0 0 32 32" aria-hidden="true"><path d="M2 2h28v28H2z"/>${({ 1: [[16, 16]], 2: [[9, 9], [23, 23]], 3: [[9, 9], [16, 16], [23, 23]], 4: [[9, 9], [23, 9], [9, 23], [23, 23]], 5: [[9, 9], [23, 9], [16, 16], [9, 23], [23, 23]], 6: [[9, 8], [23, 8], [9, 16], [23, 16], [9, 24], [23, 24]] })[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.900"/>`).join('')}</svg>`;

let stil = null;
const stilLaden = () => stil ||= new Promise(ok => { const l = el('link'); l.rel = 'stylesheet'; l.href = `${ORT}erschaffung.css?v=${V}`; l.onload = l.onerror = ok; document.head.append(l); });

export class Erschaffung {
  // elementZeichen: Bilder der Elemente (heldenwahl.js)
  constructor({ elementZeichen }) {
    this.zeichen = elementZeichen; this.offen = false; this.lauf = 0;
    const E = this.el = el('div'); E.id = 'erschaffung'; E.hidden = true; E.setAttribute('role', 'dialog'); E.setAttribute('aria-label', 'Heldenerschaffung');
    E.innerHTML = `<div class="es-tisch"></div><div class="es-licht"></div>
      <header class="es-frage"><h2></h2><p aria-live="polite"></p></header>
      <main class="es-mitte"></main>
      <aside class="es-bogen"><div class="es-blatt"></div></aside>
      <footer class="es-leiste"><button type="button" class="zurueck">Zurück</button><button type="button" class="es-los">Das Los entscheidet</button><button type="button" class="es-bogenknopf">Bogen</button><button type="button" class="weiter haupt">Weiter</button></footer>`;
    const q = s => E.querySelector(s);
    this.mitte = q('.es-mitte'); this.titel = q('.es-frage h2'); this.zeile = q('.es-frage p'); this.bogen = q('.es-bogen'); this.blatt = q('.es-blatt');
    this.zurueckKnopf = q('.zurueck'); this.losKnopf = q('.es-los'); this.weiterKnopf = q('.weiter'); this.bogenKnopf = q('.es-bogenknopf');
    this.zurueckKnopf.onclick = () => this.zurueck(); this.weiterKnopf.onclick = () => this.weiter(); this.losKnopf.onclick = () => this.los();
    this.bogenKnopf.onclick = () => this.bogenZeigen(!E.classList.contains('bogen-auf'));
    this.bogen.addEventListener('click', e => { const z = e.target.closest('[data-zu]'); if (z) { this.bogenZeigen(false); this.gehe(z.dataset.zu); } else if (E.classList.contains('bogen-auf') && !E.classList.contains('ende')) this.bogenZeigen(false); });
    this.taste = this.taste.bind(this);
    document.body.append(E);
  }

  // held: { klasse, waffe, element } eines Helden, den es schon gibt (nur die Vergangenheit erzählen); fertig(held), abbruch(),
  // spaeter(held): zweiter Knopf am Ende, statt gleich loszuziehen
  async oeffnen({ held = null, fertig, abbruch = null, spaeter = null }) {
    Object.assign(this, { fest: held, fertig, abbruch, spaeter }); this.offen = true;
    await stilLaden(); if (!this.offen) return;
    this.reihe = held ? REIHE.filter(s => s !== 'klasse' && s !== 'element') : REIHE;
    this.schluessel = 'ashveil.erschaffung.' + (lies(SPEICHER.konto)?.id || 'gast') + (held ? '.' + held.klasse + '.' + held.element : '');
    this.h = { ...(lies(this.schluessel) || {}) };
    if (held) Object.assign(this.h, { klasse: held.klasse, element: held.element });
    this.el.classList.remove('ende', 'bogen-auf'); this.el.hidden = false; document.body.classList.add('heldenwahl');
    addEventListener('keydown', this.taste, true);
    // Weiter dort, wo der Entwurf aufhört
    this.gehe(this.reihe.find(s => !this.hat(s)) || 'name', 0);
  }
  schliessen() {
    this.offen = false; this.lauf++; this.dreiDWeg(); this.el.hidden = true; this.mitte.replaceChildren(); document.body.classList.remove('heldenwahl');
    removeEventListener('keydown', this.taste, true);
  }
  weg() { this.schliessen(); this.el.remove(); }
  dreiDWeg() {
    this.figur?.weg(); this.figur = null;
    if (this.brett) { this.brett.weg(); this.brett = null; }
  }

  // ---------- Entwurf ----------
  merken(o) { Object.assign(this.h, o); schreib(this.schluessel, this.h); this.bogenFuellen(); }
  hat(s) {
    const h = this.h;
    switch (s) {
      case 'rubrik': return !!RUBRIKEN[h.rubrik];
      case 'bande': return !!h.rubrik && BANDEN[h.bande]?.rubrik === h.rubrik;
      case 'herkunft': return !!herkunftVon(h);
      case 'klasse': return KLASSEN_WAHL.includes(h.klasse);
      case 'element': return ELEMENT_WAHL.includes(h.element);
      case 'erste': return TASTEN.includes(h.erste);
      case 'schwur': return !!SCHWUERE[h.schwur];
      case 'mal': return !!MALE[h.mal];
      case 'werte': return h.wuerfe?.length === 5 && WERTE_REIHE.every(k => h.platz?.[k] != null);
      default: return !!h.name;
    }
  }
  get wurf() { const { wuerfe = [], platz = {} } = this.h; return Object.fromEntries(WERTE_REIHE.filter(k => wuerfe[platz[k]]).map(k => [k, wuerfe[platz[k]][0] + wuerfe[platz[k]][1]])); }

  // ---------- Schritte ----------
  async gehe(schritt, richtung = 1) {
    const i = this.reihe.indexOf(schritt); if (i < 0) return;
    const erster = this.reihe.findIndex(s => !this.hat(s)); if (erster >= 0 && i > erster) return this.gehe(this.reihe[erster]);
    const lauf = ++this.lauf; this.beschaeftigt = true;
    if (this.mitte.firstElementChild && this.schritt !== schritt) { this.mitte.classList.add('ab'); await warte(this.ruhig ? 0 : 200); }
    if (lauf !== this.lauf) return;
    this.dreiDWeg(); this.mitte.classList.remove('ab'); this.schritt = schritt; this.el.dataset.schritt = schritt; this.mitte.replaceChildren();
    const [frage, hinweis] = FRAGEN[schritt]; this.titel.textContent = frage; this.sagen(hinweis); this.hinweis = hinweis;
    this.titel.classList.remove('neu'); void this.titel.offsetWidth; this.titel.classList.add('neu');
    this.losKnopf.classList.toggle('weg', schritt === 'element' || schritt === 'werte'); this.losKnopf.textContent = schritt === 'name' ? (klein() ? 'Anderer' : 'Anderer Name') : klein() ? 'Auslosen' : 'Das Los entscheidet';
    this.beschaeftigt = false;
    this['zeige_' + schritt](); this.bogenFuellen(); this.leiste();
    const n = this.reihe[i + 1]; if (n) this.vorausLaden(n);
  }
  get ruhig() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  sagen(t) { if (this.zeile.textContent === t) return; this.zeile.textContent = t; this.zeile.classList.remove('neu'); void this.zeile.offsetWidth; this.zeile.classList.add('neu'); }
  leiste() {
    const i = this.reihe.indexOf(this.schritt), W = this.weiterKnopf;
    this.zurueckKnopf.style.visibility = (i > 0 || this.abbruch) && !this.beschaeftigt ? 'visible' : 'hidden'; this.zurueckKnopf.textContent = i ? 'Zurück' : 'Abbrechen';
    W.textContent = this.schritt === 'element' && !this.hat('element') ? 'Würfeln' : this.schritt === 'werte' && (this.h.wuerfe?.length || 0) < 5 ? 'Werfen' : this.schritt === 'name' ? 'So sei es' : 'Weiter';
    W.disabled = this.beschaeftigt || !(this.hat(this.schritt) || W.textContent === 'Würfeln' || W.textContent === 'Werfen');
    this.losKnopf.disabled = this.beschaeftigt;
  }
  weiter() {
    if (this.weiterKnopf.disabled || this.beschaeftigt) return;
    if (this.schritt === 'element' && !this.hat('element')) return this.elementWerfen();
    if (this.schritt === 'werte' && (this.h.wuerfe?.length || 0) < 5) return this.werfen();
    if (this.schritt === 'name') return this.besiegeln();
    this.ablegen(this.mitte.querySelector('.an')); this.gehe(this.reihe[this.reihe.indexOf(this.schritt) + 1]);
  }
  zurueck() {
    if (this.beschaeftigt) return; if (this.el.classList.contains('bogen-auf')) return this.bogenZeigen(false);
    const i = this.reihe.indexOf(this.schritt); if (i > 0) this.gehe(this.reihe[i - 1]); else if (this.abbruch) { this.schliessen(); this.abbruch(); }
  }
  // Das Gewählte wandert auf den Bogen
  ablegen(k) {
    if (!k || this.ruhig) return;
    const a = k.getBoundingClientRect(), Z = this.blatt.querySelector(`[data-zu="${this.schritt}"]`), klein = !Z?.getClientRects().length, z = (klein ? this.bogenKnopf : Z).getBoundingClientRect();
    if (!z.width || !a.height) return;
    const c = k.cloneNode(true); c.classList.add('fliegt'); c.removeAttribute('data-id'); Object.assign(c.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    this.el.append(c); const s = Math.max(0.08, z.height * 1.4 / a.height);
    c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${(z.left + z.width / 2 - a.left - a.width / 2) * 0.5}px, ${(z.top + z.height / 2 - a.top - a.height / 2) * 0.35 - 40}px) scale(.7) rotate(-3deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${z.left + z.width / 2 - a.left - a.width / 2}px, ${z.top + z.height / 2 - a.top - a.height / 2}px) scale(${s}) rotate(2deg)`, opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.5, 0, .3, 1)' }).onfinish = () => c.remove();
  }

  // Eine Auswahl: Kinder mit data-id. feld: Name im Entwurf, text(id): was der Erzähler dazu sagt
  auswahl(kasten, feld, { text = null, beiWahl = null } = {}) {
    this.feld = feld; this.wahl = { kasten, text, beiWahl };
    kasten.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b && kasten.contains(b)) this.waehlen(b.dataset.id); });
    if (text && matchMedia('(hover: hover)').matches) {
      kasten.addEventListener('pointerover', e => { const b = e.target.closest('[data-id]'); if (b) this.sagen(text(b.dataset.id)); });
      kasten.addEventListener('pointerleave', () => this.sagen(this.h[feld] != null && this.hat(this.schritt) ? text(String(this.h[feld])) : this.hinweis));
    }
    this.markieren();
  }
  markieren() {
    const { kasten } = this.wahl, wert = this.hat(this.schritt) ? String(this.h[this.feld]) : null;
    kasten.classList.toggle('gewaehlt', wert != null);
    for (const b of kasten.querySelectorAll('[data-id]')) { b.classList.toggle('an', b.dataset.id === wert); b.setAttribute('aria-pressed', b.dataset.id === wert); }
  }
  waehlen(id, bestaetigt = true) {
    if (this.beschaeftigt) return;
    if (bestaetigt && this.hat(this.schritt) && String(this.h[this.feld]) === id) return this.weiter();
    const o = { [this.feld]: this.feld === 'herkunft' ? +id : id };
    if (this.feld === 'rubrik' && this.h.rubrik !== id) Object.assign(o, { bande: null, herkunft: null });
    if (this.feld === 'bande' && this.h.bande !== id) o.herkunft = null;
    this.merken(o); this.markieren(); if (this.wahl.text) this.sagen(this.wahl.text(id)); this.wahl.beiWahl?.(id); this.leiste();
  }
  // Das Los: die Marke läuft über die Karten und bleibt auf einer stehen
  async los() {
    if (this.beschaeftigt) return; if (this.schritt === 'name') return this.nameVorschlagen();
    const alle = [...this.wahl.kasten.querySelectorAll('[data-id]')]; if (!alle.length) return;
    const lauf = this.lauf; this.beschaeftigt = true; this.leiste(); this.wahl.kasten.classList.remove('gewaehlt'); alle.forEach(b => b.classList.remove('an'));
    const n = Math.floor(Math.random() * alle.length), runden = this.ruhig ? 0 : alle.length * 2 + n;
    for (let i = 0, ms = 50; i <= runden; i++, ms *= 1.13) { alle.forEach((b, j) => b.classList.toggle('streift', j === i % alle.length)); await warte(ms); if (lauf !== this.lauf) return; }
    alle.forEach(b => b.classList.remove('streift')); this.beschaeftigt = false; this.waehlen(alle[n].dataset.id, false);
  }
  taste(e) {
    if (!this.offen || e.ctrlKey || e.metaKey || e.altKey) return;
    const feld = e.target.closest?.('input'), n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (feld) { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); this.weiter(); } e.stopPropagation(); return; }
    if (e.code === 'Tab' || /^F\d/.test(e.code)) return;
    e.stopPropagation();
    if (this.el.classList.contains('ende')) { if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) { e.preventDefault(); this.mitte.querySelector('.haupt')?.click(); } return; }
    if (n && this.wahl?.kasten.isConnected) { const b = this.wahl.kasten.querySelectorAll('[data-id]')[n - 1]; if (b) this.waehlen(b.dataset.id); }
    else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { if (e.target.closest?.('button') && this.el.contains(e.target) && !e.repeat) return; this.weiter(); }
    else if (e.code === 'Backspace' || e.code === 'Escape') this.zurueck();
    else return;
    e.preventDefault();
  }

  // ---------- Karten ----------
  // Verdeckt ausgeteilt, eine nach der anderen umgedreht
  karten(liste, breit) {
    const K = el('div', 'es-karten' + (breit ? ' ' + breit : '')); K.style.setProperty('--n', liste.length);
    liste.forEach((c, i) => {
      const b = el('button', 'es-karte'); b.dataset.id = c.id; b.style.setProperty('--k', c.farbe || '#bfa168'); b.style.setProperty('--i', i); b.style.setProperty('--dreh', ((i * 37 % 5) - 2) * 0.55 + 'deg');
      b.append(html(`<span class="es-innen"><span class="es-vorn"><i class="es-bild" style="background-image:url('${c.bild}');${c.lage ? 'background-position:' + c.lage : ''}"></i><span class="es-text"><b>${c.name}</b>${c.unter ? `<small>${c.unter}</small>` : ''}<span class="es-regel">${c.regel}</span></span></span><i class="es-hinten"></i></span>`));
      K.append(b);
    });
    this.mitte.append(K); return K;
  }
  zeige_rubrik() {
    this.auswahl(this.karten(Object.entries(RUBRIKEN).map(([id, R]) => ({ id, name: R.name, farbe: R.farbe, bild: banner(R.bild), regel: `<em>${R.gabe.name}</em> ${R.gabe.text}` }))), 'rubrik', { text: id => RUBRIKEN[id].text });
  }
  zeige_bande() {
    this.auswahl(this.karten(BANDEN_VON(this.h.rubrik).map(id => ({ id, name: BANDEN[id].name, farbe: BANDEN[id].farbe, bild: banner(BANDEN[id].bild), regel: `<em>${BANDEN[id].regel.name}</em> ${BANDEN[id].regel.text}` }))), 'bande', { text: id => BANDEN[id].text });
  }
  zeige_klasse() {
    const K = this.karten(KLASSEN_WAHL.map(id => {
      const C = KLASSEN[id], kit = TASTEN.map((t, i) => [t.toUpperCase(), FAEHIG[C.kit[i]]?.titel || ['Zauber des Elements', 'Zauber des Elements'][i] || '']), ulti = C.ulti === 'element' ? 'Ulti des Elements' : ULTI_WIRKUNG[C.ulti]?.titel || '';
      return { id, name: C.titel, unter: waffeTitel(id, C.waffen[0]), farbe: C.farbe, bild: heldBild(id), lage: '50% 12%', regel: `<span class="es-kit">${[...kit, ['F', ulti]].map(([t, n]) => `<span><kbd>${t}</kbd>${n}</span>`).join('')}</span><span class="es-rolle">${C.rolle}</span>` };
    }), 'klassen');
    this.auswahl(K, 'klasse', { text: id => KLASSEN[id].rolle + '. ' + { krieger: 'Schwert und Schild, ganz vorn.', schurke: 'Schnell, mit dem Säbel, und schon wieder weg.', schuetze: 'Eine Muskete, ein Schuss, viel Zeit zum Nachladen.', magier: 'Das Buch am Gürtel, das Element in der Hand.' }[id] });
  }

  // ---------- Zettel (Herkunft, Mal) ----------
  zettel(liste, art) {
    const K = el('div', 'es-zettel ' + art); K.style.setProperty('--n', liste.length);
    liste.forEach((c, i) => { const b = el('button', 'es-blattchen'); b.dataset.id = c.id; b.style.setProperty('--i', i); b.style.setProperty('--dreh', [-1.4, 0.8, -0.5, 1.2][i] + 'deg'); b.append(html(c.html)); K.append(b); });
    this.mitte.append(K); return K;
  }
  zeige_herkunft() {
    const L = HERKUNFT[this.h.bande];
    this.auswahl(this.zettel(L.map((H, id) => ({ id, html: `<b>${H.name}</b><p>${H.text}</p><span class="es-kann">${zeichen(H.kann)}<span><span>${KOENNEN[H.kann]}</span> <span>+1 ${WERTE[H.probe].name}</span></span></span>` })), 'geschichten'), 'herkunft');
  }
  zeige_mal() {
    this.auswahl(this.zettel(Object.entries(MALE).map(([id, M]) => ({ id, html: `<span class="es-mal">${zeichen(id)}</span><b>${M.name}</b><i>${M.ort}</i><p>${M.wirkt}. ${M.waechst}</p>` })), 'male'), 'mal', { text: id => MALE[id].text });
  }
  // ---------- Siegel (Schwur, Laster) ----------
  zeige_schwur() {
    const K = el('div', 'es-siegel');
    for (const art of ['schwur', 'laster']) {
      const S = el('div', 'es-spalte ' + art); S.append(el('h3', '', art === 'schwur' ? 'Ein Schwur' : 'Ein Laster'));
      Object.entries(SCHWUERE).filter(([, s]) => s.art === art).forEach(([id, s], i) => {
        const b = el('button', 'es-pfand'); b.dataset.id = id; b.style.setProperty('--i', i + (art === 'laster' ? 3 : 0));
        b.append(html(`<img src="${bild('siegel_' + id)}" alt=""><span><b>${s.name}</b><em class="gut">${s.gut}</em><em class="schlecht">${s.schlecht}</em></span>`)); S.append(b);
      });
      K.append(S);
    }
    this.mitte.append(K); this.auswahl(K, 'schwur', { text: id => SCHWUERE[id].text });
  }

  // ---------- Erste Fähigkeit ----------
  zeige_erste() {
    const { klasse, element } = this.h, K = el('div', 'es-erste'), F = el('div', 'es-figur'), L = el('div', 'es-liste');
    F.style.setProperty('--bild', `url('${heldBild(klasse)}')`); F.style.setProperty('--k', KLASSEN[klasse].farbe);
    TASTEN.forEach((t, i) => { const f = ersteFaehigkeit(klasse, element, t), b = el('button', 'es-taste'); b.dataset.id = t; b.style.setProperty('--i', i); b.append(html(`<kbd>${t.toUpperCase()}</kbd><span><b>${f.titel}</b><small>${f.text}</small></span>`)); L.append(b); });
    K.append(F, L); this.mitte.append(K);
    this.auswahl(L, 'erste', { beiWahl: t => this.vormachen(F, TASTEN.indexOf(t)) });
    L.addEventListener('pointerover', e => { const b = e.target.closest('[data-id]'); if (b && matchMedia('(hover: hover)').matches) this.vormachen(F, TASTEN.indexOf(b.dataset.id)); });
    this.vormachen(F, Math.max(0, TASTEN.indexOf(this.h.erste)));
  }
  vormachen(F, i) {
    const { klasse } = this.h, k = klasse + i; if (this.gezeigt === k && this.figur) return; this.gezeigt = k;
    this.figurZeigen(F, { clip: [`clips/${klasse}_kampf.glb`, CLIPS[klasse][i]], bild: null, voll: true });
  }
  // Die Figur in 3D (wie auf der Profil-Tafel); klein, ohne WebGL oder in Ruhe bleibt das Bild
  async figurZeigen(kasten, pose = null) {
    if (klein() || this.ruhig || document.body.classList.contains('ohne-webgl')) return;
    const lauf = this.lauf, { klasse, element } = this.h;
    try {
      const { ProfilHeld } = await import('../../menue/profilheld.js?v=n0.125'); if (lauf !== this.lauf) return;
      this.figur ||= new ProfilHeld(kasten, { pixel: 2 });
      await this.figur.zeigen({ klasse, waffe: KLASSEN[klasse].waffen[0], element, farbe: KLASSEN[klasse].farbe, ...(pose ? { pose } : {}) });
    } catch (e) { console.warn('Figur in 3D nicht da, es bleibt das Bild', e); }
  }

  // ---------- Spiegel (Element, Name) ----------
  spiegel() {
    const { klasse, element } = this.h, S = el('div', 'es-spiegel'); S.append(html(`<div class="es-glas"><i class="es-ich" style="background-image:url('${heldBild(klasse)}')"></i><i class="es-schein"></i></div><i class="es-rahmen"></i>`));
    S.classList.toggle('klar', !!element); S.style.setProperty('--el', ELEMENTE[element]?.kante || '#3a4a44'); return S;
  }
  zeige_element() {
    const K = el('div', 'es-orakel'), S = this.spiegel(), W = el('div', 'es-brett'); W.append(el('canvas'));
    const E = el('div', 'es-elemente');
    ELEMENT_WAHL.forEach((id, i) => { const z = el('div', 'es-element'); z.dataset.el = id; z.style.setProperty('--k', ELEMENTE[id].kante); z.append(html(`${augen(i + 1)}<svg class="es-zeichen" viewBox="0 0 32 32" aria-hidden="true">${this.zeichen[id]}</svg><span>${ELEMENTE[id].name}</span>`)); z.classList.toggle('an', id === this.h.element); E.append(z); });
    E.classList.toggle('fertig', !!this.h.element); K.append(S, E, W); this.mitte.append(K); W.hidden = true; this.wahl = null;
    if (this.h.element) this.sagen('Dein Element ist ' + ELEMENTE[this.h.element].name + '. Es bleibt bei dir.'); else this.wuerfelLaden();
  }
  async elementWerfen() {
    const n = w6(), id = ELEMENT_WAHL[(n - 1) % ELEMENT_WAHL.length], lauf = this.lauf; this.beschaeftigt = true; this.leiste();
    this.h.element = id; schreib(this.schluessel, this.h);   // vor dem Wurf: neu laden würfelt nicht noch einmal
    const W = this.mitte.querySelector('.es-brett'); W.hidden = false; await this.rollen(W, [n]); if (lauf !== this.lauf) return;
    const S = this.mitte.querySelector('.es-spiegel'), E = this.mitte.querySelector('.es-elemente');
    S.style.setProperty('--el', ELEMENTE[id].kante); S.classList.add('klar', 'neu'); E.classList.add('fertig'); E.querySelector(`[data-el="${id}"]`).classList.add('an');
    this.sagen('Dein Element ist ' + ELEMENTE[id].name + '. Es bleibt bei dir.');
    await warte(700); if (lauf !== this.lauf) return; W.classList.add('ab'); this.beschaeftigt = false; this.bogenFuellen(); this.leiste();
  }

  // ---------- Würfel ----------
  wuerfelLaden() { this.wuerfelToene ||= vorab(['becher', 'wuerfel']); return this.wuerfelModul ||= import('../../../js/wuerfel.js?v=2.13.3').catch(e => { console.warn('Würfel fehlen, es bleiben die Zahlen', e); this.wuerfelModul = null; return null; }); }
  async rollen(kasten, werte) {
    const M = this.ruhig ? null : await Promise.race([this.wuerfelLaden(), warte(4000)]);
    if (!M || !kasten.isConnected) return warte(150);
    try {
      this.brett ||= new M.Wuerfelbrett(kasten.querySelector('canvas'));
      await schuetteln(); if (!kasten.isConnected || !this.brett) return;
      const s = werte[0] + (werte[1] || 0), z = this.brett.werfen({ werte, design: this.h.wuerfel || WUERFEL, f: 1.15, krit: s === 12, patzer: false });
      wurfTon(this.brett.wuerfel.slice(0, werte.length), 1.15);
      await warte(z.markiert * 1000 + 160);
    } catch (e) { console.warn('Würfel', e); }
  }

  // ---------- Werte: fünfmal zwei Würfel, dann verteilen ----------
  zeige_werte() {
    const K = this.werteEl = el('div', 'es-werte'); this.wahl = null; this.hand = null;
    K.append(el('div', 'es-brett', el('canvas')), el('div', 'es-designs'), el('div', 'es-paare'), el('div', 'es-plaetze'), el('button', 'es-nochmal', 'Noch einmal alle fünf'));
    this.mitte.append(K); this.h.wuerfe ||= []; this.h.platz ||= {};
    const P = K.querySelector('.es-plaetze');
    for (const w of WERTE_REIHE) { const b = el('div', 'es-platz'); b.dataset.platz = w; b.setAttribute('role', 'button'); b.tabIndex = 0; b.append(html(`<span class="es-wz">${zeichen(w)}</span><b>${WERTE[w].name}</b><span class="es-feld"></span><small></small>`)); P.append(b); }
    K.querySelector('.es-nochmal').onclick = () => { if (this.beschaeftigt || this.h.nochmal) return; this.merken({ nochmal: 1, wuerfe: [], platz: {} }); this.sagen('Der erste Wurf gilt nicht mehr. Dieser hier schon.'); this.werteZeichnen(); this.leiste(); };
    this.ziehenBauen(K);
    this.wuerfelLaden().then(M => {
      const D = K.querySelector('.es-designs'); if (!M || !D.isConnected) return;
      D.append(...M.DESIGNS.map((d, i) => { const b = el('button'); b.dataset.d = d.id; b.style.setProperty('--k', d.akzent); b.style.setProperty('--i', i); b.append(html(`<img src="${bild('wuerfel_' + d.id)}" alt=""><span>${d.name}</span>`)); b.onclick = () => { this.merken({ wuerfel: d.id }); zeigen(); this.sagen(d.text); }; return b; }));
      const zeigen = () => D.querySelectorAll('button').forEach(b => b.classList.toggle('an', b.dataset.d === (this.h.wuerfel || WUERFEL))); zeigen();
    });
    this.werteZeichnen();
  }
  async werfen() {
    if (this.beschaeftigt || this.h.wuerfe.length >= 5) return;
    const paar = [w6(), w6()], lauf = this.lauf; this.beschaeftigt = true; this.werteEl.dataset.stand = 'rollt';
    this.h.wuerfe = [...this.h.wuerfe, paar]; schreib(this.schluessel, this.h); this.leiste();   // vor dem Wurf
    await this.rollen(this.werteEl.querySelector('.es-brett'), paar); if (lauf !== this.lauf) return;
    const s = paar[0] + paar[1], n = 5 - this.h.wuerfe.length;
    this.sagen(`${s}. ` + (s === 12 ? 'Heb dir die auf.' : s >= 10 ? 'Das kann sich sehen lassen.' : s === 2 ? 'Oh.' : s <= 4 ? 'Irgendwo muss auch die hin.' : s === 7 ? 'Wie die meisten.' : 'Brauchbar.') + (n ? '' : ' Jetzt verteile sie.'));
    this.beschaeftigt = false; this.werteZeichnen(true); this.leiste();
    if (!n) { await warte(this.ruhig ? 0 : 750); if (lauf === this.lauf && this.h.wuerfe.length === 5) { this.dreiDWeg(); this.werteZeichnen(); } }
  }
  werteZeichnen(neu = false) {
    const K = this.werteEl, { wuerfe, platz } = this.h, voll = wuerfe.length === 5, verteilen = voll && !(neu && this.brett); K.dataset.stand = verteilen ? 'verteilen' : wuerfe.length ? 'rollt' : 'bereit';
    if (!voll && !this.brett) { const W = K.querySelector('.es-brett'); W.replaceChildren(el('canvas')); }
    const paar = i => { const b = el('div', 'es-paar'); b.dataset.paar = i; b.setAttribute('role', 'button'); b.tabIndex = verteilen ? 0 : -1; b.append(html(augen(wuerfe[i][0]) + augen(wuerfe[i][1]) + `<b>${wuerfe[i][0] + wuerfe[i][1]}</b>`)); b.classList.toggle('hand', this.hand === i); return b; };
    const liegt = new Set(Object.values(platz)), P = K.querySelector('.es-paare');
    P.replaceChildren(...[0, 1, 2, 3, 4].map(i => { const f = el('div', 'es-ablage'); f.dataset.ablage = i; if (wuerfe[i] && !liegt.has(i)) { const p = paar(i); if (neu && i === wuerfe.length - 1) p.classList.add('neu'); f.append(p); } return f; }));
    for (const b of K.querySelectorAll('.es-platz')) {
      const w = b.dataset.platz, i = platz[w], s = wuerfe[i] ? wuerfe[i][0] + wuerfe[i][1] : 0; b.classList.toggle('voll', !!s); b.classList.toggle('gut', s > 7); b.classList.toggle('schlecht', !!s && s < 7);
      b.querySelector('.es-feld').replaceChildren(...(s ? [paar(i)] : [])); b.querySelector('small').replaceChildren(...(s ? [wurfText(w, s), w === 'leben' ? '' : probeText(s)].filter(Boolean) : [WERTE[w].text]).map(t => el('span', '', t)));
    }
    K.classList.toggle('in-hand', this.hand != null); const N = K.querySelector('.es-nochmal'); N.hidden = !verteilen || !!this.h.nochmal;
    if (verteilen && !neu) this.sagen(this.hat('werte') ? 'So bist du.' : 'Zieh jedes Paar auf einen Wert, oder tippe erst das eine an, dann das andere.');
  }
  setzen(i, w) {   // Paar i auf Wert w (null = zurück in die Ablage); liegt dort schon eins, tauschen sie
    const p = { ...this.h.platz }, von = WERTE_REIHE.find(k => p[k] === i), da = w && p[w];
    if (von) delete p[von]; if (w) { if (da != null && da !== i && von) p[von] = da; p[w] = i; }
    this.hand = null; this.merken({ platz: p }); this.werteZeichnen(); this.leiste();
  }
  ziehenBauen(K) {
    let z = null; const gut = () => K.dataset.stand === 'verteilen';
    const tippen = ziel => {
      const p = ziel.closest?.('.es-paar'), w = ziel.closest?.('.es-platz')?.dataset.platz;
      if (this.hand != null && w) return this.setzen(this.hand, w);
      if (p) { this.hand = this.hand === +p.dataset.paar ? null : +p.dataset.paar; return this.werteZeichnen(); }
      if (w) { const f = [0, 1, 2, 3, 4].filter(i => !Object.values(this.h.platz).includes(i)); if (f.length) this.setzen(f[0], w); }
    };
    K.addEventListener('pointerdown', e => { const p = e.target.closest('.es-paar'); if (!gut() || !p || e.button) return; z = { p, i: +p.dataset.paar, x: e.clientX, y: e.clientY, id: e.pointerId, zieht: false }; });
    K.addEventListener('pointermove', e => {
      if (!z || e.pointerId !== z.id) return; const dx = e.clientX - z.x, dy = e.clientY - z.y;
      if (!z.zieht) { if (Math.hypot(dx, dy) < 6) return; z.zieht = true; K.setPointerCapture(z.id); z.p.classList.add('zieht'); K.classList.add('in-hand'); }
      z.p.style.transform = `translate(${dx}px, ${dy}px) rotate(-3deg)`; const w = this.unter(e, z.p); for (const b of K.querySelectorAll('.es-platz')) b.classList.toggle('ziel', b === w);
    });
    const los = e => { if (!z || e.pointerId !== z.id) return; const { p, i, zieht } = z; z = null; if (!zieht) return; this.gezogen = performance.now(); const w = e.type === 'pointerup' ? this.unter(e, p) : null; K.querySelectorAll('.ziel').forEach(b => b.classList.remove('ziel')); this.setzen(i, w?.dataset.platz || null); };
    K.addEventListener('pointerup', los); K.addEventListener('pointercancel', los);
    K.addEventListener('click', e => { if (gut() && performance.now() - (this.gezogen || 0) > 80) tippen(e.target); else if (e.target.closest('.es-brett') && !this.beschaeftigt) this.werfen(); });
    K.addEventListener('keydown', e => { if (gut() && ['Enter', 'Space'].includes(e.code) && e.target.closest('.es-paar, .es-platz')) { e.preventDefault(); tippen(e.target); } });
  }
  unter(e, p) { p.style.pointerEvents = 'none'; const w = document.elementFromPoint(e.clientX, e.clientY)?.closest('.es-platz'); p.style.pointerEvents = ''; return w; }

  // ---------- Name ----------
  zeige_name() {
    const K = el('div', 'es-taufe'), S = this.spiegel(), F = el('label', 'es-name'), I = this.nameFeld = el('input'); this.wahl = null;
    Object.assign(I, { type: 'text', maxLength: 22, autocomplete: 'off', spellcheck: false, value: this.h.name || '', placeholder: 'Name' }); I.setAttribute('aria-label', 'Name deines Helden'); I.setAttribute('autocapitalize', 'words'); I.setAttribute('enterkeyhint', 'done');
    I.oninput = () => { const n = I.value.replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trimStart(); if (n !== I.value) I.value = n; this.merken({ name: n.trim() }); this.leiste(); };
    F.append(I); K.append(S, F); this.mitte.append(K); if (!this.h.name) this.nameVorschlagen();
    this.figurZeigen(S.querySelector('.es-glas'));
    if (!klein()) I.focus({ preventScroll: true });
  }
  nameVorschlagen() {
    const N = NAMEN[this.h.rubrik] || NAMEN.kirche, n = zufall(N.filter(x => x !== this.h.name)); this.nameFeld.value = n; this.merken({ name: n }); this.leiste();
  }

  // ---------- Heldenbogen ----------
  bogenZeigen(auf) { this.el.classList.toggle('bogen-auf', auf); this.bogenKnopf.textContent = auf ? 'Schließen' : 'Bogen'; }
  bogenFuellen() {
    const h = this.h, F = this.hat('erste') && this.hat('klasse') ? ersteFaehigkeit(h.klasse, h.element, h.erste).titel : '', K = herkunftVon(h);
    const Z = { rubrik: ['Zeichen', RUBRIKEN[h.rubrik]?.name], bande: ['Bande', this.hat('bande') && BANDEN[h.bande].name], herkunft: ['Früher', K && `${K.name}, ${KOENNEN[K.kann]}`], klasse: ['Klasse', this.hat('klasse') && `${KLASSEN[h.klasse].titel}, ${waffeTitel(h.klasse, KLASSEN[h.klasse].waffen[0])}`],
      element: ['Element', this.schritt === 'element' && this.beschaeftigt ? '' : ELEMENTE[h.element]?.name], erste: ['Zuerst', F], schwur: ['Bindung', SCHWUERE[h.schwur]?.name], mal: ['Mal', MALE[h.mal]?.name] };
    const wurf = this.wurf, B = this.blatt, alt = this.standBogen || {}, neu = {};
    const zeile = (s, [titel, text]) => { neu[s] = text || ''; const fest = !this.reihe.includes(s); return `<${fest ? 'div' : `button type="button" data-zu="${s}"${text || s === this.schritt ? '' : ' disabled'}`} class="es-zeile${s === this.schritt ? ' da' : ''}${text && alt[s] !== text ? ' frisch' : ''}"><small>${titel}</small><span>${text || ''}</span></${fest ? 'div' : 'button'}>`; };
    neu.name = h.name || ''; const n = document.createElement('i'); n.textContent = this.hat('werte') || this.schritt === 'name' ? h.name || '' : '';
    B.innerHTML = `<button type="button" class="es-titel" data-zu="name"${this.hat('werte') ? '' : ' disabled'}>${n.innerHTML || '<u></u>'}</button>` + Object.entries(Z).map(([s, z]) => zeile(s, z)).join('')
      + `<button type="button" class="es-zahlen" data-zu="werte"${this.hat('mal') ? '' : ' disabled'}>${WERTE_REIHE.map(w => `<span class="${wurf[w] ? '' : 'leer'}">${zeichen(w)}<b>${wurf[w] || ''}</b><small>${WERTE[w].name}</small></span>`).join('')}</button>`
      + (this.hat('schwur') ? `<img class="es-stempel${alt.siegel !== h.schwur ? ' frisch' : ''}" src="${bild('siegel_' + h.schwur)}" alt="">` : '');
    neu.siegel = h.schwur; this.standBogen = neu;
  }

  // ---------- Festlegen ----------
  async besiegeln() {
    const h = this.h, eigen = { ...h, wurf: this.wurf }; if (!vollstaendig(eigen)) return this.gehe(this.reihe.find(s => !this.hat(s)) || 'name');
    this.beschaeftigt = true; this.leiste(); const waffe = KLASSEN[h.klasse].waffen[0]; let held = this.fest, satz = '';
    if (!held) {
      held = { klasse: h.klasse, waffe, element: h.element, stufe: 1, xp: 0 };
      try { const K = await import('../konto/konto.js?v=n0.125'); held = await K.heldFestlegen(held); } catch (e) { console.warn('Held nicht gespeichert', e); schreib(SPEICHER.held, held); }
      // Das Konto hatte schon einen Helden (anderes Gerät): der gilt, die Vergangenheit gehört dann ihm
      if (held.klasse !== h.klasse || held.element !== h.element) satz = `In deinem Konto wartet schon ein Held: ${KLASSEN[held.klasse]?.titel || held.klasse}, ${ELEMENTE[held.element]?.name || held.element}. Er bekommt deine Geschichte.`;
    }
    const S = bereich('held', {}), H = herkunftVon(h);
    Object.assign(S, { rubrik: h.rubrik, bande: h.bande, herkunft: h.herkunft, erste: h.erste, schwur: h.schwur, mal: h.mal, wurf: eigen.wurf, name: h.name, wuerfel: h.wuerfel || WUERFEL, hintergrund: H.kann, werte: proben(eigen, PROBEN[held.klasse]), fertig: 1 });
    delete S.lassen; sichern('held'); schreib(this.schluessel, null);
    this.ende(held, satz);
  }
  async ende(held, satz) {
    const lauf = ++this.lauf; this.dreiDWeg(); this.el.classList.add('ende'); this.bogenZeigen(false); this.titel.textContent = this.h.name; this.sagen('');
    const B = el('button', 'haupt es-los-gehts', this.fest ? 'Weiterspielen' : 'Aufbrechen'), K = el('div', 'es-ende'); this.mitte.replaceChildren(K);
    const H = { klasse: held.klasse, waffe: held.waffe, element: held.element, stufe: held.stufe || 1, xp: held.xp || 0 }, M = this.spaeter && el('button', 'es-spaeter', 'Ins Hauptmenü');
    B.onclick = () => { this.schliessen(); this.fertig?.(H); }; if (M) M.onclick = () => { this.schliessen(); this.spaeter(H); };
    for (const s of satz ? [satz] : schlusssatz(this.h)) { K.append(el('p', '', s)); await warte(this.ruhig ? 0 : 1100); if (lauf !== this.lauf) return; }
    K.append(B, ...(M ? [M] : [])); B.focus({ preventScroll: true });
  }

  vorausLaden(s) {
    const B = { bande: () => BANDEN_VON(this.h.rubrik || 'kirche').map(b => banner(BANDEN[b].bild)), klasse: () => KLASSEN_WAHL.map(heldBild), herkunft: () => [bild('zettel')], element: () => [bild('spiegel')], schwur: () => Object.keys(SCHWUERE).map(i => bild('siegel_' + i)) }[s];
    for (const u of B?.() || []) new Image().src = u;
  }
}
