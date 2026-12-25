// Wer wo steht und welche Fahnen hängen, kommt von den Entscheidungen des Helden: ändert die Daten einer Insel, bevor sie gebaut wird
// (elbfurt.js laden()). Jeder Spieler hat seine eigenen Leute und Fahnen; Gegner bleiben für alle gleich.
import { gemerkt, merken } from './lage.js?v=n0.127';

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

// ---------- Fahnen und Leute nach den Entscheidungen ----------
// Banner in den Farben der Mächte: das rote Banner des Feldlagers, umgefärbt (elbfurt.js knoten: banner_<macht>)
export const TUCH = { stadt: [0.05, 0.18, 0.125], weisheit: [0.07, 0.13, 0.42], collegium: [0.06, 0.055, 0.06], rom: [0.62, 0.58, 0.5] };
export function tuchFaerben(knoten, macht) {
  const [r, g, b] = TUCH[macht], neu = knoten.clone(true);
  neu.traverse(o => {
    if (!o.isMesh || !/^tuch/.test(o.material.name) || !o.geometry.attributes.color) return;
    o.geometry = o.geometry.clone(); const c = o.geometry.attributes.color;
    for (let i = 0; i < c.count; i++) { const x = c.getX(i); if (x < 0.15 || c.getY(i) > x * 0.45) continue; const h = x / 0.5; c.setXYZ(i, r * h, g * h, b * h); }   // nur das Rot, Borten und Zeichen bleiben
  });
  return neu;
}

// y = null: wird nach dem Laden der Höhen auf den Boden gesetzt (elbfurt.js)
export function weltSetzen(D, insel) {
  if (!['1', '8', '9'].includes(insel)) return;
  const M = D.marker, T = D.teile, N = M.npc ||= {}, halb = [0.4, 0.4];
  const teil = (art, x, z, dreh = -0.25, y = null, h = halb) => {
    if (/^banner_/.test(art)) { D.formen[art] ||= D.formen.banner_rot || [{ art: 'zyl', r: 0.12, h: 5.5, mitte: [0, 0, 0] }]; const L = 'feldlager.glb'; if (![].concat(D.bausatz).includes(L)) D.bausatz = [].concat(D.bausatz, L); }
    T.push({ art, x, y, z, dreh, gr: 1, halb: h });
  };
  const liegt = (art, x, z, blick) => {   // an einen Strohballen gelehnt
    (M.liegende ||= []).push({ art, p: [x, null, z], blick });
    teil('strohballen', x - Math.sin(blick) * 1.2, z - Math.cos(blick) * 1.2, blick, null, [0.91, 0.68]);
  };
  const haelt = gemerkt('bruecke_zusammen') ? ['rot', 'stadt'] : gemerkt('bruecke_heer') ? ['rot', 'rot'] : gemerkt('bruecke_stadt') ? ['stadt', 'stadt'] : null;

  if (insel === '1') {
    if (gemerkt('bruecke_fertig')) {
      // Wer die Brücke räumen musste, sitzt wieder im Lager; wer sie hält, schickt einen Boten. Halten sie beide, ist einer von drüben zu Gast
      if (gemerkt('bruecke_stadt') || gemerkt('bruecke_auf')) N.rottmeister = { p: [39.4, null, 88.2], blick: 1.9 };
      else if (gemerkt('bruecke_heer')) N.wache_bote = { p: [39.4, null, 88.2], blick: 1.9 };
      else if (gemerkt('bruecke_zusammen')) N.stadtwache_gast = { p: [42.9, null, 120.2], blick: 2.19 };
    }
    // Der Verwundete von der Eiche liegt beim Feldscher, bis klar ist, was aus ihm wird
    if (gemerkt('verwundeter_geholt') && !gemerkt('verwundeter_trinkt') && !gemerkt('verwundeter_verraten')) liegt('verwundeter_eiche', 16.4, 129.9, Math.PI);
    if (gemerkt('bruecke_auf')) liegt('verwundeter_bruecke', 18.8, 130.3, 3.35);
    // Vor dem Zelt des Feldherrn hängen die Farben derer, die die Bücher bekommen haben
    const macht = ['rom', 'stadt', 'weisheit', 'collegium'].find(m => gemerkt('archiv_' + m)), zwei = macht ? [macht, macht] : gemerkt('archiv_geteilt') ? ['stadt', 'weisheit'] : null;
    if (zwei) T.filter(t => t.art === 'banner_geteilt' && Math.abs(t.x - 63.4) < 0.2).forEach((t, i) => { T.splice(T.indexOf(t), 1); teil('banner_' + zwei[i % 2], t.x, t.z, t.dreh, t.y); });
    if (gemerkt('archiv_feuer')) M.feuer.push({ p: [61.8, null, 119.8], art: 'glut', gr: 1.1 });
  }
  if (insel === '8' && haelt) haelt.forEach((h, i) => { teil('banner_' + h, i ? 39.9 : 33.1, 45.4, -0.25, 1.9); teil('banner_' + h, i ? 41.2 : 31.8, -24.5); });
  if (insel === '9') {
    teil('banner_stadt', 80.4, -39.6, -1.5); teil('banner_stadt', 85.2, -29.9, -1.5);
    if (gemerkt('bruecke_auf') || gemerkt('archiv_stadt')) N.buergerin = { p: [79.4, null, -34.6], blick: -1.3 };
  }
}
export function bodenSetzen(D, hoehe) {
  const M = D.marker;
  for (const t of D.teile) t.y ??= hoehe(t.x, t.z);
  for (const n of [...Object.values(M.npc || {}), ...(M.liegende || []), ...(M.feuer || [])]) n.p[1] ??= hoehe(n.p[0], n.p[2]);
}
