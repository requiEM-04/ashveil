// Was der Held aus der Heldenerschaffung (js/erschaffung/) mitbringt, im laufenden Spiel: Kampfwerte über waffen.fk.gaben, Leben, die Gaben
// der Rubriken und die Seite „Vergangenheit“ der Heldtafel (Taste I). Gerechnet und gedeckelt wird in erschaffung/wirkung.js.
// Ein Held von früher hat keine Vergangenheit: für ihn bleibt alles wie es war, bis er sie im Lager erzählt. Klasse, Element, Stufe bleiben.
// Stand: Bereich „held“ (stand.js), dazu hier lassen: 1 = er will keine erzählen, dann erinnert nichts mehr daran.
import { bereich, sichern, beobachten } from './stand.js?v=n0.131';
import { heldtafel } from './heldtafel.js?v=n0.131';
import { Lage, MAECHTE, FIGUREN, VERFALL } from './lage.js?v=n0.131';
import { HELD } from '../kampf/zustand.js?v=n0.131';
import { KLASSEN } from '../kampf/klassen_daten.js?v=n0.131';
import { heldImBrowser } from '../konto/konto.js?v=n0.131';
import { RUBRIKEN, BANDEN, KOENNEN, SCHWUERE, MALE, WERTE, WERTE_REIHE } from '../erschaffung/daten.js?v=n0.131';
import { kampf, malWert, herkunftVon, wurfText, probeText } from '../erschaffung/wirkung.js?v=n0.131';
import { zeichen } from '../erschaffung/zeichen.js?v=n0.131';

const HEILKUNST = { bis: 0.5, ruhe: 5, rate: 1 };   // bis zum halben Leben, nach so vielen s ohne Treffer, Leben je s
const RETTUNG = 1.2;                                // s Schutz, wenn „Standhaft“ einen tödlichen Treffer abfängt
const prozent = n => (Math.round(n * 1000) / 10).toLocaleString('de-DE') + ' %';
const MAL_TEXT = { immer: n => prozent(n) + ' mehr Schaden', schutz: n => prozent(n) + ' weniger Schaden', ulti: n => `Ulti lädt ${prozent(n)} schneller`, leben: n => n + ' Leben mehr' };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function vergangenheit(k) {
  const { waffen, zustand } = k, gaben = waffen.fk.gaben, tafel = heldtafel(k), L = new Lage({}), S = () => bereich('held');
  let klasse = null, stufe = 0, gerettet = false, tisch = null;
  const lage = () => ({ verderbnis: L.verderbnis, stufe: zustand.stufe, ruf: Object.keys(MAECHTE).filter(m => L.ruf(m) >= 2).length, gunst: Object.keys(FIGUREN).filter(f => L.gunst(f) >= 2).length });

  const neu = () => {
    klasse = waffen.klasse; stufe = zustand.stufe;
    const h = S(), w = kampf(h, lage());
    if (!k.test && L.verfall) { const n = L.verfall * 4; w.schaden = (w.schaden || 0) + n * VERFALL.schaden; w.trank = (w.trank || 0) + n * VERFALL.trank; }   // Verderbnis gibt und nimmt
    gaben.heldSetzen(w, KLASSEN[klasse]?.kit['qer'.indexOf(h.erste)] || null);
    // Auf dem Testgelände kämpfen Helden gegeneinander: dort haben alle gleich viel Leben und keine Rettung
    const max = HELD.leben + (k.test ? 0 : w.leben || 0), mehr = max - zustand.max;
    if (mehr) { zustand.max = max; if (!zustand.tot) zustand.leben = Math.max(1, Math.min(max, zustand.leben + Math.max(0, mehr))); }
    zustand.retten = h.fertig && h.rubrik === 'kirche' && !k.test ? retten : null;
    tafel.neu();
  };
  const retten = () => {
    if (gerettet) return false; gerettet = true; zustand.schutz = Math.max(zustand.schutz, RETTUNG);
    k.anzeige.meldung({ text: RUBRIKEN.kirche.gabe.name, unter: 'Nur einmal an diesem Ort' }); return true;
  };

  // ---------- Seite der Heldtafel ----------
  const imLager = () => k.test || !k.insel || String(k.insel) === '1';
  const banner = b => `<i class="vg-banner" style="background-image:url(${new URL(`../../../bilder/banner/${b.replace(/^(ober|unter)_/, '')}.webp?v=n0.131`, import.meta.url).href})"></i>`;
  const zeile = (z, titel, text) => `<div class="vg-zeile">${z}<span><b>${esc(titel)}</b><small>${esc(text)}</small></span></div>`;
  const zeigen = el => {
    const h = S(), M = MALE[h.mal], H = herkunftVon(h);
    if (h.fertig) {
      const R = RUBRIKEN[h.rubrik], B = BANDEN[h.bande], W = SCHWUERE[h.schwur];
      el.innerHTML = `<div class="vg-kopf"><b>${esc(h.name)}</b><span>${esc(B.name)}</span></div><div class="vg-blatt"><div>`
        + zeile(banner(R.bild), R.gabe.name, R.gabe.text) + zeile(banner(B.bild), B.regel.name, B.regel.text) + zeile(zeichen(H.kann), `${H.name}: ${KOENNEN[H.kann]}`, 'Eigene Antworten in Gesprächen')
        + '</div><div>' + zeile(zeichen(h.schwur), W.name, `${W.gut}. ${W.schlecht}.`) + zeile(zeichen(h.mal), M.name, `${MAL_TEXT[M.wert[0]](malWert(h.mal, lage()))}. ${M.waechst}`)
        + `</div></div><div class="vg-werte">${WERTE_REIHE.map(w => `<span>${zeichen(w)}<b>${h.wurf[w]}</b><em>${WERTE[w].name}</em><small>${wurfText(w, h.wurf[w])}</small>${w === 'leben' ? '' : `<small>${probeText(h.wurf[w])}</small>`}</span>`).join('')}</div>`;
      return;
    }
    const gibt = !!heldImBrowser(), da = gibt && imLager() && !waffen.imKampf?.();
    el.innerHTML = `<div class="vg-leer"><p>${gibt ? 'Du kämpfst gut. Aber keiner hier weiß, woher du kommst.' : 'Erst der Held, dann seine Geschichte.'}</p>`
      + (da ? `<button type="button" class="vg-knopf haupt">Vergangenheit erzählen</button>${h.lassen ? '' : '<button type="button" class="vg-knopf">So lassen</button>'}<small>Klasse, Element, Stufe und Ausrüstung bleiben, wie sie sind.</small>`
        : gibt ? '<small>Am Tisch im Lager kannst du sie erzählen.</small>' : '') + '</div>';
    const [a, b] = el.querySelectorAll('.vg-knopf'); if (a) a.onclick = erzaehlen; if (b) b.onclick = () => { S().lassen = 1; sichern('held'); };
  };
  // Derselbe Tisch wie bei einem neuen Helden, nur ohne Klasse und Element
  const erzaehlen = async () => {
    if (tisch) return; tisch = 1;
    const held = { ...heldImBrowser(), stufe: zustand.stufe, xp: zustand.xp };
    try {
      const [{ Erschaffung }, { ELEMENT_ZEICHEN }] = await Promise.all([import('../erschaffung/erschaffung.js?v=n0.131'), import('../heldenwahl.js?v=n0.131')]);
      const E = tisch = new Erschaffung({ elementZeichen: ELEMENT_ZEICHEN }), t = k.tafeln.auf({ el: document.createElement('div'), esc: false, beiZu: () => { E.weg(); if (tisch === E) tisch = null; } });
      await E.oeffnen({
        held, abbruch: () => t.zu(),
        fertig: () => { if (L.herkunft) L.wirken({ ruf: BANDEN[S().bande].ruf }); t.zu(); },   // der Feldherr hat schon gefragt: der Ruf spricht sich trotzdem herum
      });
    } catch (e) { console.error('Vergangenheit', e); tisch?.weg?.(); tisch = null; }
  };
  const hinweis = () => (!k.test && String(k.insel) === '1' && heldImBrowser() && !S().fertig && !S().lassen ? 'Woher kommst du?' : '');
  tafel.seite({ id: 'vergangenheit', titel: 'Vergangenheit', zeigen, hinweis });
  beobachten(name => { if (name === 'held' || name === 'gunst') neu(); });
  neu();

  return {
    schritt: dt => {
      if (waffen.klasse !== klasse || zustand.stufe !== stufe) neu();
      const h = S(), bis = zustand.max * HEILKUNST.bis;
      if (h.fertig && h.rubrik === 'kalifat' && !k.test && !zustand.tot && zustand.ruhe > HEILKUNST.ruhe && zustand.leben < bis) zustand.leben = Math.min(bis, zustand.leben + HEILKUNST.rate * dt);
    },
  };
}
