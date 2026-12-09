// Das Niemandsland als eigene Seite: die Lore-Karte aus dem alten Spiel, erreichbar aus dem Hauptmenü des neuen Spiels.
// Zurück (auch Esc) führt ins Hauptmenü.
import { weltZeigen } from './lore.js?v=2.13.3';

const $ = id => document.getElementById(id);
const zumMenue = () => location.assign('rollenspiel/');
$('w-zurueck').onclick = zumMenue;
addEventListener('keydown', e => { if (e.key === 'Escape') zumMenue(); });

// Text nie markierbar, auch nicht per Doppelklick oder Ziehen (nur Eingabefelder)
document.addEventListener('selectstart', e => {
  const el = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
  if (!el?.closest?.('input, textarea')) e.preventDefault();
});
document.addEventListener('dragstart', e => { if (e.target?.nodeName === 'IMG') e.preventDefault(); });

// Ladeschirm: Fortschritt der großen Kartendatei (rund 10 MB). lore.js lädt sie über fetch; hier wird mitgezählt,
// ohne die Dateien des alten Spiels zu ändern. Gepackt geliefert (content-encoding) stimmt content-length nicht: dann die bekannte Größe.
const GROESSE = 10385020;
const schirm = $('k-laden'), balken = $('k-balken'), menge = $('k-menge');
const mb = b => (b / 1048576).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function stand(geladen, gesamt) {
  const t = Math.min(1, geladen / gesamt);
  schirm.classList.remove('warten');
  balken.style.width = `${(t * 100).toFixed(1)}%`;
  menge.textContent = t >= 1 ? 'wird aufgebaut …' : `${mb(geladen)} von ${mb(gesamt)} MB`;
}
const echt = window.fetch;
window.fetch = async function (eingabe, opt) {
  const antwort = await echt.call(this, eingabe, opt);
  const url = typeof eingabe === 'string' ? eingabe : eingabe?.url || String(eingabe);
  if (!url.includes('weltkarte_block.glb') || !antwort.ok || !antwort.body?.getReader) return antwort;
  const gesamt = (!antwort.headers.get('content-encoding') && +antwort.headers.get('content-length')) || GROESSE;
  const leser = antwort.body.getReader();
  let geladen = 0;
  stand(0, gesamt);
  const strom = new ReadableStream({
    async pull(k) {
      const { done, value } = await leser.read();
      if (done) { stand(gesamt, gesamt); k.close(); return; }
      geladen += value.byteLength; stand(Math.min(geladen, gesamt * .99), gesamt); k.enqueue(value);
    },
    cancel(grund) { return leser.cancel(grund); },
  });
  return new Response(strom, { status: antwort.status, statusText: antwort.statusText, headers: antwort.headers });
};

// Fehler beim Laden: Balken karmesin, Knopf zum Neuladen
new MutationObserver(() => {
  const fehler = /nicht geladen/.test($('w-laden').textContent);
  schirm.classList.toggle('fehler', fehler); $('k-neu').hidden = !fehler;
  if (fehler) menge.textContent = '';
}).observe($('w-laden'), { childList: true, characterData: true, subtree: true });
$('k-neu').onclick = () => location.reload();

weltZeigen();
