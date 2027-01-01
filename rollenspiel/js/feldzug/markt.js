// Händler: Waren kaufen, Beute verkaufen. dienste.markt({ preis, name, ort, grund }) öffnet die Tafel und gibt ein Promise zurück, das beim Schließen
// fertig wird; preis = Faktor aus dem Gespräch (0,85 bis 1,1), ort = führt auch Sachen mit diesem markt (sachen.js), sie stehen oben;
// grund = eine Zeile, warum es hier billiger oder teurer ist.
// geschichte.js öffnet sie im Lager nach „Zeigt mir Eure Ware“, wadi.js auf den Inseln 11 und 14.
import { SACHEN, PLAETZE, TRANK, VERKAUF, BILDER, titel, wirkung } from './sachen.js?v=n0.136';
import { PAD } from '../pad.js?v=n0.136';
import { beutelStand, angelegt } from './beutel.js?v=n0.136';

const REIHE = PLAETZE.map(p => p[0]);
export function markt(k) {
  const D = k.dienste, el = document.createElement('div'); el.id = 'markt'; el.className = 'tafel'; el.hidden = true; document.body.append(el);
  let offen = null, faktor = 1, wer = 'Marketender', markt_ = null, warum = '';
  const kl = () => k.waffen.klasse, mal = () => faktor * (1 - k.waffen.fk.gaben.wert('rabatt'));
  const kosten = p => Math.max(1, Math.round(p * mal())), erloes = id => Math.max(1, Math.round((SACHEN[id].preis || 0) * VERKAUF));
  const nach = (x, y) => REIHE.indexOf(SACHEN[x].platz) - REIHE.indexOf(SACHEN[y].platz) || SACHEN[x].preis - SACHEN[y].preis;
  const fuehrt = id => !!SACHEN[id]?.stufe && (!SACHEN[id].markt || SACHEN[id].markt === markt_);
  const zeile = (id, bild, wort, text, preis, o) => `<button type="button" class="mk-zeile${o.an ? ' an' : ''}" data-${o.art}="${id}"${o.zu ? ' disabled' : ''}>${bild}<span><b>${wort}</b><small>${text}</small></span><em>${preis}</em></button>`;
  const zeigen = () => {
    const b = beutelStand(), a = angelegt(), st = k.zustand.stufe;
    const waren = Object.keys(SACHEN).filter(id => fuehrt(id) && !b.sachen.includes(id)).sort((x, y) => !!SACHEN[y].markt - !!SACHEN[x].markt || nach(x, y)), eigen = b.sachen.filter(id => SACHEN[id] && !SACHEN[id].fest).sort(nach);
    const T = kosten(TRANK.preis);
    el.innerHTML = `<h1>${wer}</h1><p class="mk-geld">${BILDER.taler}<b>${b.taler}</b> Taler</p>${warum ? `<p class="mk-grund">${warum}</p>` : ''}<div class="mk-spalten"><section><h3>Waren</h3>`
      + zeile('trank', BILDER.trank, 'Heiltrank', b.traenke >= TRANK.max ? `Du hast schon ${TRANK.max}` : `${globalThis.HANDY?.an ? 'Heilt' : PAD.worte('Taste 1, heilt')} ${Math.round(TRANK.heil * (1 + k.waffen.fk.gaben.wert('trank')))} Leben. Du hast ${b.traenke} von ${TRANK.max}`, T, { art: 'kauf', zu: b.traenke >= TRANK.max || b.taler < T })
      + waren.map(id => { const s = SACHEN[id], p = kosten(s.preis), zu = st < s.stufe; return zeile(id, BILDER[s.platz], titel(id, kl()), wirkung(id), zu ? `Stufe ${s.stufe}` : p, { art: 'kauf', zu: zu || b.taler < p }); }).join('')
      + `</section><section><h3>Dein Beutel</h3>${eigen.map(id => zeile(id, BILDER[SACHEN[id].platz], titel(id, kl()), a[SACHEN[id].platz] === id ? 'Angelegt' : wirkung(id), '+' + erloes(id), { art: 'verkauf', an: a[SACHEN[id].platz] === id })).join('') || '<p class="bt-leer">Nichts zu verkaufen</p>'}</section></div><p class="ht-fuss"><kbd>Esc</kbd> weiterspielen</p>`;
    el.querySelectorAll('[data-kauf]').forEach(e => { e.onclick = () => kaufen(e.dataset.kauf); });
    el.querySelectorAll('[data-verkauf]').forEach(e => { e.onclick = () => verkaufen(e.dataset.verkauf); });
  };
  const kaufen = id => {
    const s = SACHEN[id], b = beutelStand();
    if (id === 'trank' ? b.traenke >= TRANK.max : !fuehrt(id) || b.sachen.includes(id) || k.zustand.stufe < s.stufe) return;
    if (D.zahlen(kosten(id === 'trank' ? TRANK.preis : s.preis))) D.geben(id === 'trank' ? { trank: 1, still: true } : { sache: id, still: true });
  };
  const verkaufen = id => { if (SACHEN[id]?.fest || !D.hat(id)) return; const n = erloes(id); if (D.nehmen(id)) D.geben({ taler: n, still: true }); };
  D.markt = ({ preis = 1, name = 'Marketender', ort = null, grund = '' } = {}) => new Promise(fertig => {
    if (offen) { fertig(); return; }
    faktor = preis; wer = name; markt_ = ort; warum = grund; offen = k.tafeln.auf({ el, beiZu: () => { offen = null; fertig(); } }); zeigen(); el.scrollTop = 0;
  });
  D.markt.neu = () => { if (offen) { const y = el.scrollTop; zeigen(); el.scrollTop = y; } };
  return {};
}
