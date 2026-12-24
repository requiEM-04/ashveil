// Wer wo steht, hängt von der Geschichte ab: ändert die Marken einer Insel, bevor sie gebaut wird (elbfurt.js laden()).
// Jeder Spieler hat seine eigenen Leute; Gegner bleiben für alle gleich.
import { gemerkt, merken } from './lage.js?v=n0.119';

export function leuteSetzen(M, insel) {
  const Q = new URLSearchParams(location.search);
  if (Q.has('ohnefang') && Q.get('merke')) for (const m of Q.get('merke').split(',')) merken(m);   // Prüfadresse: &merke=archiv,torZu
  if (insel === '1') {
    M.npc.yahya = { p: [64.6, 0.78, 119.6], blick: -1.9 };
    const V = M.verwundeter;
    if (V && gemerkt('phiole_gefunden')) delete V.phiole;
    if (V && (gemerkt('verwundeter_geholt') || gemerkt('verwundeter_trinkt') || gemerkt('torZu'))) delete M.verwundeter;
  }
}
