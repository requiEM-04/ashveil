// Kleine Helfer für die Oberfläche: Elemente, Symbole, Dialoge, Meldungen, Werte-Tabellen.
import { AUFTRAEGE } from './ruf.js?v=2.12.0';
import { AUSRUESTUNG, PLATZ_NAME, ROLLEN } from './welt.js?v=2.12.0';
import { klassenName, klassenIcon } from './klassen.js?v=2.12.0';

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
// Klasse als Marke (beim Hexer der Kirche und des Kalifats: Reliquienträger)
export const klasseHtml = (klasse, ober) => `<span class="rolle klasse">${icon(klassenIcon(klasse, ober))}${esc(klassenName(klasse, ober))}</span>`;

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

// Eigenschaften eines Teils als kleine Marken: gut (grün), Nachteil (rot), neutral. Jede Marke erklärt sich beim Drüberfahren.
const MARKE = (art, ic, text, erkl) => `<span class="eig ${art}" title="${esc(erkl)}">${ic ? icon(ic) : ''}${esc(text)}</span>`;
export function itemMarken(id) {
  const i = AUSRUESTUNG[id]; if (!i) return '';
  const m = [];
  if (i.fest) m.push(MARKE('', '', 'Gehört fest dazu', 'Dieses Teil bringt die Figur mit. Es lässt sich nicht ablegen oder verkaufen.'));
  if (i.platz === 'nah' || i.platz === 'fern') m.push(MARKE('gut', i.platz, `${i.schaden ?? 2} Schaden`, 'So viel Leben verliert das Ziel bei einem Treffer, abzüglich seiner Rüstung.'));
  if (i.platz === 'fern') m.push(MARKE('', 'pfeil', `Reichweite ${i.rw}`, `Schießt bis zu ${i.rw} Felder weit.`));
  if (i.platz === 'hilfs') {
    if (i.art === 'granate') m.push(MARKE('gut', 'nah', `${i.schaden} Schaden`, 'Trifft das Zielfeld und alle Felder direkt daneben.'), MARKE('', 'pfeil', `Wurf ${i.rw} Felder`, `Kann bis zu ${i.rw} Felder weit geworfen werden.`));
    if (i.art === 'verband') m.push(MARKE('gut', 'leben', `Heilt ${i.wert}`, `Heilt ${i.wert} Leben bei sich selbst oder einer Figur direkt daneben.`));
    if (i.art === 'schnaps') m.push(MARKE('gut', 'wuerfel', '+1 Würfel', 'Bis Rundenende +1 Würfel bei allen Proben.'), MARKE('gut', 'wille', '+2 Wille', 'Bis Rundenende +2 Wille.'));
    if (i.art === 'rauch') m.push(MARKE('gut', 'deckung', 'Rauch 2 Runden', 'Rauch auf ein Feld in 3 Feldern und daneben. Niemand kann durch ihn hindurchschießen.'));
    m.push(MARKE('', '', 'einmal pro Kampf', 'Benutzen kostet die Aktion. Danach ist es für diesen Kampf verbraucht.'));
  }
  if (i.wuerfel > 0) m.push(MARKE('gut', 'wuerfel', `+${i.wuerfel} Würfel`, 'Würfelt einen Würfel mehr und behält die besten zwei. Trifft also öfter.'));
  if (i.wuerfel < 0) m.push(MARKE('schlecht', 'wuerfel', `−${-i.wuerfel} Würfel`, 'Würfelt einen Würfel mehr und behält die schlechtesten zwei. Trifft also seltener.'));
  if (i.wuerfelNah) m.push(MARKE('gut', 'wuerfel', '+1 Würfel im Nahkampf', 'Im Nahkampf einen Würfel mehr, die besten zwei zählen.'));
  if (i.panzerbrechend) m.push(MARKE('gut', 'ruest', `durchschlägt ${i.panzerbrechend} Rüstung`, `Die Rüstung des Ziels zählt ${i.panzerbrechend === 1 ? 'einen Punkt' : i.panzerbrechend + ' Punkte'} weniger.`));
  if (i.blutung) m.push(MARKE('gut', 'leben', 'Blutung', 'Getroffene bluten und verlieren bei ihren nächsten Aktivierungen weiter Leben.'));
  if (i.brand) m.push(MARKE('gut', 'faehigkeit', 'Brand', i.platz === 'zweit' ? 'Deine Nahkampftreffer setzen das Ziel in Brand.' : 'Treffer setzen das Ziel in Brand: Schaden über die nächsten Runden.'));
  if (i.gas) m.push(MARKE('gut', 'faehigkeit', 'Höllendunst', 'Treffer hinterlassen giftigen Dunst auf dem Feld, der jeden darin verletzt.'));
  if (i.bajonett) m.push(MARKE('', 'nah', `Bajonett ${i.bajonett} Schaden`, `Im Nahkampf macht die Waffe ${i.bajonett} Schaden.`));
  if (i.platz !== 'nah' && i.platz !== 'fern' && i.platz !== 'hilfs') {
    if (i.ruest) m.push(MARKE('gut', 'ruest', `+${i.ruest} Rüstung`, 'Jeder Treffer gegen die Figur macht so viel weniger Schaden.'));
    if (i.wille > 0) m.push(MARKE('gut', 'wille', `+${i.wille} Wille`, 'Hilft bei Willensproben, etwa gegen Furcht und Flüche.'));
    if (i.wille < 0) m.push(MARKE('schlecht', 'wille', `−${-i.wille} Wille`, 'Willensproben fallen schwerer.'));
  }
  if (i.bew < 0) m.push(MARKE('schlecht', 'bew', `−${-i.bew} Bewegung`, 'Die Figur läuft pro Zug so viele Felder weniger.'));
  if (i.gasimmun) m.push(MARKE('gut', 'deckung', 'Schutz vor Dunst', 'Gas und Höllendunst schaden der Figur nicht.'));
  if (i.seucheimmun) m.push(MARKE('gut', 'deckung', 'Schutz vor Fäulnis', 'Fäulnis schadet der Figur nicht.'));
  if (i.laterne) m.push(MARKE('gut', 'wille', 'Nachbarn +1 Wille', 'Verbündete direkt daneben bekommen +1 Wille.'));
  if (i.zweihand) m.push(MARKE('schlecht', '', 'Zweihändig', 'Braucht beide Hände: kein Schild und kein zweites Messer dazu.'));
  if (i.hand) m.push(MARKE('schlecht', '', 'braucht freie Hand', 'Geht nicht zusammen mit einer zweihändigen Waffe.'));
  return `<span class="eigenschaften">${m.join('')}</span>`;
}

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
