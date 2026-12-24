// Wer wo steht, hängt von der Geschichte ab: ändert die Marken einer Insel, bevor sie gebaut wird (elbfurt.js laden()).
// Jeder Spieler hat seine eigenen Leute; Gegner bleiben für alle gleich.
import { gemerkt, merken } from './lage.js?v=n0.122';

export function leuteSetzen(M, insel) {
  const Q = new URLSearchParams(location.search);
  if (Q.has('ohnefang') && Q.get('merke')) for (const m of Q.get('merke').split(',')) merken(m);   // Prüfadresse: &merke=archiv,torZu
  if (insel === '1') {
    M.npc.yahya = { p: [64.6, 0.78, 119.6], blick: -1.9 };
    const V = M.verwundeter;
    if (V && gemerkt('phiole_gefunden')) delete V.phiole;
    if (V && (gemerkt('verwundeter_geholt') || gemerkt('verwundeter_trinkt') || gemerkt('torZu'))) delete M.verwundeter;
  }
  if (insel !== '7' && gemerkt('torZu')) delete M.saeule;   // verschlossen: die rote Säule steht nirgends mehr am Himmel (Insel 7 löscht sie selbst)
  // Der Rat: ist das Tor zu und sind die Bücher da, warten alle am Kartentisch des Feldherrn, bis der Held entschieden hat
  const rat = gemerkt('torZu') && gemerkt('archiv') && !gemerkt('archiv_fertig');
  if (insel === '1') {
    const m = M.ankunft?.['7']?.meldung; if (m) { m.unter = rat ? 'Das Tor ist verschüttet · Am Kartentisch warten sie auf die Bücher' : 'Das Tor ist verschüttet'; if (m.ohne) m.ohne.unter = 'Das Tor ist verschüttet · Die Bücher blieben im Kloster'; }
    if (rat) for (const [n, x, z] of [['konrad', 66.1, 115.3], ['margarete', 66.0, 119.2], ['yahya', 67.6, 118.7], ['jost', 64.7, 120.3], ...(gemerkt('kennt_ilka') && !gemerkt('ilka_weg') ? [['ilka', 63.6, 114.1]] : [])]) M.npc[n] = { ...M.npc[n], p: [x, 0.78, z], blick: Math.atan2(64.4 - x, 117.4 - z) };
  }
  if (insel === '9' && rat) delete M.npc?.margarete;
  // Ilka wartet am Weg zum Friedhof, solange sie niemand fortgeschickt hat und das Tor noch offen ist
  if (insel === '2' && !gemerkt('ilka_weg') && !gemerkt('torZu')) (M.npc ||= {}).ilka = { p: [-91.4, 8.2, -34.2], blick: 0.45 };
  // Die Pforte zur Krypta öffnet erst, wer ihr Zeichen kennt (geschichte.js); wer von unten kommt, hat sie schon offen
  if (insel === '3') {
    if (Q.get('von') === '5') merken('kryptaWeg');
    for (const a of M.ausgaenge || []) if (a.ziel === '5') a.wenn = 'kryptaWeg';
  }
  // Wer die Pforte laut geöffnet hat, wird unten erwartet: kein Anschleichen, kein erster Treffer aus dem Dunkel
  if (insel === '5' && gemerkt('kryptaLaut')) for (const G of M.gruppen || []) { delete G.leise; delete G.hinterhalt; delete G.hinweis; }
  if (insel === '8') {
    const N = M.npc ||= {}, heer = !gemerkt('bruecke_stadt') && !gemerkt('bruecke_auf'), stadt = !gemerkt('bruecke_heer') && !gemerkt('bruecke_auf');
    if (heer) { N.rottmeister = { p: [35.2, 3.22, 43.4], blick: 1.2 }; N.wache_rott = { p: [33.6, 3.22, 43.9], blick: 0.9 }; }
    if (stadt) { N.wachtmeister = { p: [37.9, 3.22, 43.4], blick: -1.2 }; N.stadtwache_3 = { p: [39.7, 3.22, 43.9], blick: -0.9 }; }
  }
  if (insel === '9' && gemerkt('bruecke_auf')) delete M.npc?.stadtwache_2;
}
