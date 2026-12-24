// Stufenaufstieg: Stufe 2 bis 7 geben je eine Talentwahl, 1 aus 2 (talente_daten.js). Gewählt wird in der Heldtafel (Taste I), im Lager
// und auf dem Testgelände darf man umlernen. Die Wahl liegt je Klasse in stand.js (Bereich „talente“) und wirkt über waffen.fk.gaben.
import { bereich, sichern } from './stand.js?v=n0.122';
import { heldtafel } from './heldtafel.js?v=n0.122';
import { TALENTE, STUFEN, WEGE, TASTEN, offene, istGewaehlt } from './talente_daten.js?v=n0.122';
import { ZEICHEN } from '../kampf/anzeige.js?v=n0.122';

const MAUS = '<svg viewBox="0 0 32 32"><path d="M9 13a7 7 0 0 1 14 0v7a7 7 0 0 1-14 0zM16 6v8M9 14h14"/><path class="voll" d="M10 13a6 6 0 0 1 5-6v6z"/></svg>';
const HALTEN = '<svg viewBox="0 0 32 32"><path d="M9 13a7 7 0 0 1 14 0v7a7 7 0 0 1-14 0zM16 6v8M9 14h14"/><path class="voll" d="M10 13a6 6 0 0 1 5-6v6z"/><path d="M4 22a13 13 0 0 0 6 7M28 22a13 13 0 0 1-6 7"/></svg>';

export function talente(k) {
  const { waffen, zustand } = k, gaben = waffen.fk.gaben, tafel = heldtafel(k);
  const S = () => bereich('talente', { wahl: {} }).wahl;
  const wahl = () => { const s = S(), l = s[waffen.klasse] ||= []; for (let i = 0; i < STUFEN.length; i++) l[i] ??= null; return l; };
  const gibt = () => !!TALENTE[waffen.klasse];
  const lager = () => k.test || !k.insel || String(k.insel) === '1';
  const darfUmlernen = () => lager() && !waffen.imKampf?.();
  let klasse = null, stufe = 0;
  const neu = () => {
    klasse = waffen.klasse; stufe = zustand.stufe;
    gaben.talenteSetzen(klasse, stufe, gibt() ? wahl() : []);
    tafel.neu();
  };
  const waehlen = (i, j) => {
    const l = wahl();
    if (stufe < STUFEN[i] || l[i] === j || (istGewaehlt(l[i]) && !darfUmlernen())) return;
    l[i] = j; sichern('talente'); neu();
  };
  const zeigen = el => {
    if (!gibt()) { el.innerHTML = '<p class="ht-leer">Diese Klasse hat keine Talente.</p>'; return; }
    const l = wahl(), kit = waffen.stand().faehig || [], bild = i => { const t = 'qe--rf'[i]; return t === '-' ? (i === 2 ? MAUS : HALTEN) : ZEICHEN[kit.find(f => f.k === t)?.zeichen] || ''; };
    const offen = offene(klasse, stufe, l), naechste = STUFEN.find(s => s > stufe), umlernen = darfUmlernen();
    const karte = (i, j) => {
      const t = TALENTE[klasse][i][j], an = l[i] === j, zu = stufe < STUFEN[i], frei = !zu && !an && (!istGewaehlt(l[i]) || umlernen);
      return `<button type="button" class="tl-karte${an ? ' an' : ''}${!zu && !istGewaehlt(l[i]) ? ' offen' : ''}" data-i="${i}" data-j="${j}"${frei ? '' : ' disabled'} aria-pressed="${an}"><b>${t.titel}</b><small>${t.text}</small></button>`;
    };
    el.innerHTML = `<div class="tl-kopf"><span>${WEGE[klasse][0]}</span><b>Stufe ${stufe}</b><span>${WEGE[klasse][1]}</span></div>`
      + STUFEN.map((s, i) => `<div class="tl-zeile${stufe < s ? ' zu' : ''}">${karte(i, 0)}<div class="tl-mitte"><i>${bild(i)}</i><kbd>${TASTEN[i]}</kbd><em>Stufe ${s}</em></div>${karte(i, 1)}</div>`).join('')
      + `<p class="tl-hinweis">${offen ? (offen > 1 ? `Noch ${offen} Talente frei.` : 'Ein Talent frei.') + ' Je Zeile eines, Mischen ist erlaubt.' : naechste ? `Nächstes Talent mit Stufe ${naechste}.` : 'Alle Talente gewählt.'} ${!l.some(istGewaehlt) ? '' : umlernen ? 'Umlernen: einfach die andere Seite wählen.' : 'Umlernen geht im Lager.'}</p>`;
    el.querySelectorAll('.tl-karte').forEach(b => { b.onclick = () => waehlen(+b.dataset.i, +b.dataset.j); });
  };
  const nOffen = () => (gibt() ? offene(waffen.klasse, zustand.stufe, wahl()) : 0);
  tafel.seite({ id: 'talente', titel: 'Talente', zeigen, hinweis: () => (nOffen() ? 'Talent wählen' : '') });
  neu();
  return {
    schritt: (dt, spielt) => { if (waffen.klasse !== klasse || zustand.stufe !== stufe) neu(); tafel.schritt(spielt); },
    // die Meldung des Aufstiegs nennt das neue Talent (start.js hat „Aufgestiegen“ gerade geschrieben)
    ereignis: ev => { if (ev === 'stufe') queueMicrotask(() => { if (STUFEN.includes(zustand.stufe) && nOffen()) k.anzeige.meldung({ text: 'Stufe ' + zustand.stufe, unter: globalThis.HANDY?.an ? 'Neues Talent: oben links' : 'Neues Talent: Taste I' }); }); },
  };
}
