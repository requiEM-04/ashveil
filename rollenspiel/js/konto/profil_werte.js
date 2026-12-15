// Werte im Profil: Kacheln wie bei narrow.one (Zeichen, Wort, Zahl), in drei Gruppen, dazu die letzten Feldzüge.
// Daten aus zaehler.anzeige(). Nichts zum Anklicken außer den beiden Reitern, kein Ton, Text nicht markierbar (CSS).
const ZEICHEN = {
  besiegt: '<path d="M16 5c-6 0-10 4.2-10 9.6 0 3.2 1.5 5.6 3.8 7V26h12.4v-4.4c2.3-1.4 3.8-3.8 3.8-7C26 9.2 22 5 16 5z"/><circle cx="12" cy="15" r="2.1"/><circle cx="20" cy="15" r="2.1"/><path d="M14 26v-3M18 26v-3"/>',
  gross: '<path d="M5 23h22l-2-12-5 5-4-9-4 9-5-5z"/><path d="M5 27h22"/>',
  tode: '<path d="M9 27V13a7 7 0 0114 0v14z"/><path d="M5 27h22M13 17h6"/>',
  kd: '<path d="M16 5v21M10 27h12M7 9h18"/><path d="M7 9l-3.5 8h7zM25 9l-3.5 8h7z"/>',
  schaden: '<path d="M27 5l-1 5L13 23l-4-4L22 6z"/><path d="M8 17l7 7M10 22l-5 5"/>',
  treffer: '<path d="M16 3l2.6 8.4L27 9l-5.6 6.6L27 22l-8.4-2.4L16 28l-2.6-8.4L5 22l5.6-6.4L5 9l8.4 2.4z"/>',
  spielzeit: '<path d="M9 4h14M9 28h14M10 4c0 7 12 7 12 12s-12 5-12 12M22 4c0 7-12 7-12 12s12 5 12 12"/>',
  stufe: '<path d="M16 3l11 13-11 13L5 16z"/><path d="M11 18l5-5 5 5"/>',
  xp: '<path d="M5 24l7-7 5 5 9-9"/><path d="M20 13h6v6"/><path d="M4 28h24"/>',
  inseln: '<path d="M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3z"/><path d="M12 5v19M20 8v19"/>',
  beute: '<path d="M5 14h22v12H5z"/><path d="M5 14c0-5 4-8 11-8s11 3 11 8"/><path d="M14 17h4v4h-4z"/>',
  feldzuege: '<path d="M8 28V4"/><path d="M8 5h16l-4 5 4 5H8"/>',
  strecke: '<path d="M11 4h7v12l7 4v6H8v-9z"/><path d="M8 22h17"/>',
  spruenge: '<path d="M4 27h7M21 27h7"/><path d="M8 27C10 15 22 15 24 27"/><path d="M16 4v10M12 8l4-4 4 4"/>',
  dashes: '<path d="M4 11h15a4 4 0 10-4-4"/><path d="M4 17h20a4 4 0 11-4 4"/><path d="M4 23h9"/>',
  ultis: '<circle cx="16" cy="16" r="5"/><circle cx="16" cy="16" r="11"/><path d="M16 1v4M16 27v4M1 16h4M27 16h4"/>',
  raeume: '<path d="M7 28V12a9 9 0 0118 0v16"/><path d="M4 28h24M16 28V17"/>',
  gemeinsam: '<circle cx="11" cy="10" r="4"/><circle cx="22" cy="12" r="3.4"/><path d="M3 27c0-6 3.6-9 8-9s8 3 8 9"/><path d="M19.5 19.4c.8-.6 1.6-.9 2.5-.9 3.8 0 7 2.8 7 8.5"/>',
};
export const INSELN_GESAMT = 9;   // Region Elbfurt (Akt I)

const zahl = n => Math.round(n || 0).toLocaleString('de-DE');
const dauer = s => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${m} min` : m ? `${m} min` : `${s} s`; };
const strecke = m => (m || 0) >= 1000 ? ((m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' km') : zahl(m) + ' m';
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// w: zaehler.anzeige(), held: { stufe } oder null
export function kachelnBauen(w, held) {
  const z = w.zaehler || {}, h = w.hoechst || {};
  const kd = (z.besiegt || 0) / Math.max(1, z.tode || 0);
  const gruppen = [
    ['Kampf', [
      ['besiegt', 'Gegner besiegt', zahl(z.besiegt)], ['gross', 'Große Gegner', zahl(z.gross)], ['tode', 'Tode', zahl(z.tode)],
      ['kd', 'Besiegt je Tod', kd.toLocaleString('de-DE', { maximumFractionDigits: 1 })], ['schaden', 'Schaden', zahl(z.schaden)], ['treffer', 'Bester Treffer', zahl(h.treffer)],
    ]],
    ['Feldzug', [
      ['spielzeit', 'Spielzeit', dauer(z.spielzeit)], ['stufe', 'Stufe', zahl(Math.max(held?.stufe || 1, h.stufe || 1))], ['xp', 'Erfahrung', zahl(z.xp)],
      ['inseln', 'Inseln', `${(w.inseln || []).length} von ${INSELN_GESAMT}`], ['beute', 'Beute', zahl(z.beute)], ['feldzuege', 'Feldzüge', zahl(z.feldzuege)],
    ]],
    ['Unterwegs', [
      ['strecke', 'Strecke', strecke(z.strecke)], ['spruenge', 'Sprünge', zahl(z.spruenge)], ['dashes', 'Luft-Dashes', zahl(z.dashes)],
      ['ultis', 'Ultis', zahl(z.ultis)], ['raeume', 'Räume', zahl(z.raeume)], ['gemeinsam', 'Gemeinsam', dauer(z.gemeinsam)],
    ]],
  ];
  const liebste = Object.entries(w.faehig || {}).sort((a, b) => b[1] - a[1])[0];
  return gruppen.map(([titel, kacheln]) => `<section class="werte-gruppe"><h3>${titel}</h3><div class="kacheln">${
    kacheln.map(([k, wort, wert]) => `<div class="kachel" data-wert="${k}"><svg viewBox="0 0 32 32" aria-hidden="true">${ZEICHEN[k]}</svg><span>${wort}</span><b>${esc(wert)}</b></div>`).join('')
  }</div></section>`).join('') + `<p class="liebste">${liebste ? `Liebste Fähigkeit: <b>${esc(liebste[0])}</b> · ${zahl(liebste[1])}-mal` : 'Noch keine Fähigkeit eingesetzt.'}</p>`;
}

export function feldzuegeBauen(liste) {
  if (!liste?.length) return '<li class="leer">Noch kein Feldzug. Er erscheint hier nach der ersten halben Minute im Spiel.</li>';
  return liste.map(f => {
    const d = new Date(f.beginn), w = f.werte || {};
    const wann = isNaN(d) ? '' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' · ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const was = [dauer(w.dauer), w.insel ? 'bis Insel ' + w.insel : 'Testgelände', zahl(w.besiegt) + ' besiegt', zahl(w.tode) + (w.tode === 1 ? ' Tod' : ' Tode')].join(' · ');
    const mehr = ['Stufe ' + zahl(w.stufe || 1), w.xp ? '+' + zahl(w.xp) + ' Erfahrung' : '', w.gemeinsam ? 'gemeinsam' : ''].filter(Boolean).join(' · ');
    return `<li><i class="raute"></i><b>${esc(wann)}</b><span>${esc(was)}</span><small>${esc(mehr)}</small></li>`;
  }).join('');
}
