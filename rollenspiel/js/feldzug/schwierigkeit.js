// Schwierigkeit des Feldzugs: Gnädig, Gerecht oder Gnadenlos (Pause, Einstellungen). Sie ändert nur, wie viel Schaden der Held macht und
// nimmt (waffen.fk.gaben.schwer), nie die Gegner selbst: Im Raum wählt darum jeder für sich, und umstellen geht jederzeit.
// Übungskarten bleiben gleich, dort kämpfen Helden gegeneinander. Speicher: Bereich „schwere“ { wahl }. Namen und Zahlen sind Vorschläge.
import { bereich, sichern } from './stand.js?v=n0.128';

export const SCHWERE = {
  gnaedig: { titel: 'Gnädig', gibt: 1.25, nimmt: 0.6, text: 'Treffer tun weniger weh, Gegner fallen schneller.' },
  gerecht: { titel: 'Gerecht', gibt: 1, nimmt: 1, text: 'So ist der Feldzug gedacht.' },
  gnadenlos: { titel: 'Gnadenlos', gibt: 0.85, nimmt: 1.4, text: 'Jeder Fehler kostet, Gegner halten länger aus.' },
};
const HINWEIS_NACH = 2;   // so oft auf derselben Insel gefallen, dann sagt das Spiel einmal, dass es leichter geht

export function schwierigkeit(k) {
  const zeile = document.querySelector('#schwereZeile'), satz = document.querySelector('#schwereSatz'), knoepfe = [...document.querySelectorAll('#schwere button')], gaben = k.waffen.fk.gaben;
  const wahl = () => { const w = bereich('schwere', { wahl: 'gerecht' }).wahl; return SCHWERE[w] ? w : 'gerecht'; };
  for (const e of [zeile, satz]) if (e) e.hidden = !!k.test;
  if (k.test) { gaben.schwer = { gibt: 1, nimmt: 1 }; return {}; }
  const neu = () => {
    const w = SCHWERE[wahl()]; gaben.schwer = { gibt: w.gibt, nimmt: w.nimmt };
    for (const b of knoepfe) { const an = b.dataset.wert === wahl(); b.classList.toggle('an', an); b.setAttribute('aria-pressed', an); }
    if (satz) satz.textContent = w.text + (k.mitspieler?.anzahl ? ' Gilt nur für dich.' : '');
  };
  for (const b of knoepfe) b.onclick = () => { bereich('schwere').wahl = b.dataset.wert; sichern('schwere'); neu(); };
  neu();
  let gefallen = 0, gesagt = false, held = k.waffen.klasse, leute = 0;
  return {
    schritt: () => {
      const n = k.mitspieler?.anzahl || 0; if (k.waffen.klasse !== held || n !== leute) { held = k.waffen.klasse; leute = n; neu(); }   // anderer Held (anderer Stand) oder jemand kommt dazu
      if (gefallen >= HINWEIS_NACH && !gesagt && !k.zustand.tot && k.zustand.schutz <= 0) { gesagt = true; if (wahl() !== 'gnaedig') k.anzeige.meldung({ text: 'Zu hart?', unter: 'Leichter geht es unter Pause, Einstellungen' }); }
    },
    ereignis: ev => { if (ev === 'tod') gefallen++; },
    pruef: { schwere: { wahl, neu } },
  };
}
