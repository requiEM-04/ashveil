// Kleine Helfer für die Oberfläche: Elemente, Symbole, Dialoge, Meldungen, Werte-Tabellen.
import { AUFTRAEGE } from './ruf.js?v=2.4.2';
import { AUSRUESTUNG, PLATZ_NAME, ROLLEN } from './welt.js?v=2.4.2';

export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const zahl = n => Math.floor(n).toLocaleString('de-DE');
export const icon = (name, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
export const istTouch = () => matchMedia('(pointer: coarse)').matches;

export const taler = n => `<span class="icon-text taler" title="Taler">${icon('taler')}<span class="zahl">${zahl(n)}</span></span>`;
export const blut = n => `<span class="icon-text blut" title="Blutsteine">${icon('blut')}<span class="zahl">${zahl(n)}</span></span>`;
export function preis(p) {
  const t = [];
  if (p.taler) t.push(taler(p.taler));
  if (p.blut) t.push(blut(p.blut));
  return t.join(' ') || '<span class="hinweis">kostenlos</span>';
}
export const kasse = z => `${taler(z.taler)}${blut(z.blut)}`;

const WERT_NAME = [['bew', 'Bew', 'Bewegung: so viele Felder pro Zug'], ['nah', 'Nah', 'Nahkampf: Bonus auf 2W6'], ['fern', 'Fern', 'Fernkampf: Bonus auf 2W6'], ['ruest', 'Rüst', 'Rüstung: zieht so viel Schaden ab'], ['leben', 'Leben', 'Leben'], ['wille', 'Wille', 'Wille: Bonus auf Willensproben']];
const vz = (k, v) => (k === 'nah' || k === 'fern' || k === 'wille') && v > 0 ? '+' + v : String(v);
// Werte-Tabelle; basis (optional) zeigt Verbesserungen und Narben farbig
export function werteHtml(w, basis = null, leben = null) {
  return `<dl class="werte">${WERT_NAME.map(([k, kurz, lang]) => {
    const v = w[k], cls = basis ? (v > basis[k] ? 'hoch' : v < basis[k] ? 'tief' : '') : '';
    const text = k === 'leben' && leben != null ? `${leben}/${v}` : vz(k, v);
    return `<div title="${lang}"><dt>${kurz}</dt><dd class="${cls}">${text}</dd></div>`;
  }).join('')}</dl>`;
}
export const rolleHtml = rolle => `<span class="rolle">${icon(rolle)}${esc(ROLLEN[rolle]?.name || rolle)}</span>`;

// Kurzbeschreibung eines Ausrüstungsteils
export function itemText(id) {
  const i = AUSRUESTUNG[id]; if (!i) return '';
  const t = [], x = i.text || '';
  if (i.platz === 'nah' || i.platz === 'fern') t.push(`${i.schaden ?? 2} Schaden`);
  if (i.platz === 'fern') t.push(`Reichweite ${i.rw}`);
  if (i.ruest && !x.includes('Rüstung')) t.push(`+${i.ruest} Rüstung`);
  if (i.wille && !x.includes('Wille')) t.push(`+${i.wille} Wille`);
  return [t.join(', '), x].filter(Boolean).join('. ');
}
export const platzName = p => PLATZ_NAME[p] || p;

// ---------- Dialoge ----------
// Fenster, die ein Klick daneben schließt: nur solche ohne wichtige Entscheidung (Einstellungen, Patchnotes, Regeln, Ruf, Kauf, Pause)
const DANEBEN_ZU = new Set(['d-einstellungen', 'd-neues', 'd-anleitung', 'd-ruf', 'd-kauf', 'd-pause']);
// Fenster öffnen ohne vorausgewählten Knopf: der Fokus liegt auf dem Fenster selbst
function oeffnen(d) {
  d.showModal();
  d.tabIndex = -1; d.focus({ preventScroll: true });
  if (DANEBEN_ZU.has(d.id) && !d.dataset.danebenZu) {
    d.dataset.danebenZu = '1';
    // Ein Klick auf den abgedunkelten Rand landet beim Fenster selbst, aber außerhalb seines Rahmens
    d.addEventListener('pointerdown', e => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  }
}
export function dialogAuf(d) {
  if (!d.open) oeffnen(d);
  d.querySelectorAll('[data-schliessen]').forEach(b => b.onclick = () => d.close());
}
export function frage(text, ja = 'Ja', gefahr = false) {
  const d = $('d-frage');
  $('frage-text').textContent = text;
  const jaKnopf = $('frage-ja');
  jaKnopf.textContent = ja; jaKnopf.className = 'knopf ' + (gefahr ? 'gefahr' : 'haupt');
  oeffnen(d);
  return new Promise(res => {
    const fertig = w => { d.close(); res(w); };
    d.querySelector('[data-antwort="ja"]').onclick = () => fertig(true);
    d.querySelector('[data-antwort="nein"]').onclick = () => fertig(false);
    d.oncancel = () => res(false);
  });
}
export function toast(text, schlecht = false) {
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast' + (schlecht ? ' schlecht' : '');
  el.textContent = text;
  // Ist ein Fenster offen, läge die Meldung sonst darunter: dann kommt sie in eine eigene Ebene darüber
  const offen = document.querySelector('dialog[open]');
  if (offen && HTMLElement.prototype.showPopover) {
    let p = document.getElementById('toast-oben');
    if (!p) { p = document.createElement('div'); p.id = 'toast-oben'; p.className = 'toast-oben'; p.popover = 'manual'; document.body.append(p); }
    p.append(el);
    if (p.matches(':popover-open')) p.hidePopover();
    p.showPopover();
    setTimeout(() => { el.remove(); if (!p.children.length && p.matches(':popover-open')) p.hidePopover(); }, 3300);
    return;
  }
  (box && box.offsetParent ? box : document.body).appendChild(el);
  if (!box || !box.offsetParent) Object.assign(el.style, { position: 'fixed', top: '72px', right: '14px', zIndex: 50 });
  setTimeout(() => el.remove(), 3300);
}

// Fähigkeitsname mit Doppelpunkt, außer er endet schon mit einem Satzzeichen
export const titel = name => /[!?.:]$/.test(name) ? name : name + ':';

// Aufträge des laufenden Akts als Liste
export function auftraegeHtml(z) {
  return `<ul class="auftraege">${(z.auftraege || []).map(a => {
    const d = AUFTRAEGE[a.id]; if (!d) return '';
    return `<li class="${a.fertig ? 'fertig' : ''}"><div><b>${esc(d.name)}</b><span>${esc(d.text)}</span></div><span class="auftrag-lohn">${blut(d.blut)}</span></li>`;
  }).join('')}</ul>`;
}
