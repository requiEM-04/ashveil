// Wer wo steht und welche Fahnen hängen, kommt von den Entscheidungen des Helden: ändert die Daten einer Insel, bevor sie gebaut wird
// (elbfurt.js laden()). Jeder Spieler hat seine eigenen Leute und Fahnen; Gegner bleiben für alle gleich.
import { gemerkt, merken } from './lage.js?v=n0.131';

const adresse = () => new URLSearchParams(location.search);
const pruefMerker = (Q = adresse()) => { if (Q.has('ohnefang') && Q.get('merke')) for (const m of Q.get('merke').split(',')) merken(m); };   // Prüfadresse: &merke=archiv,torZu

// Der lange Winter: Er kommt mit dem Ende des zweiten Akts und geht mit dem des dritten (regionen.js winter)
export const langerWinter = () => { pruefMerker(); return gemerkt('akt2_ende') && !gemerkt('akt3_ende'); };

export function leuteSetzen(M, insel) {
  const Q = adresse(); pruefMerker(Q);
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

// ---------- Das Lager im langen Winter (Insel 1): halb leer, zwei Feuer statt fünf, drei offene Zelte mit gemachten Betten ----------
// Zelt: Ort und Drehung wie in insel1.json (zelt_first), vor: davor steht man, um hineinzusehen
const zeltPlatz = (x, z, dreh) => { const c = Math.cos(dreh), s = Math.sin(dreh), ort = (lx, lz) => [x + c * lx + s * lz, z - s * lx + c * lz]; return { x, z, dreh, ort, vor: ort(0, 2.9) }; };
export const WINTERZELTE = [zeltPlatz(80.6, 112, 0.1), zeltPlatz(74.6, 103.6, 0.3), zeltPlatz(85.4, 104.1, 0.04)];
const BETTEN = [['bettzeug_c', 'bettzeug_b'], ['bettzeug_a', 'bettzeug_b'], ['bettzeug_b', 'bettzeug_a']];
// Ab dem dritten Akt sitzt Ilka am großen Feuer, wenn der Held sie kennt und nicht fortgeschickt hat
function ilkaAmFeuer(M) {
  if (!gemerkt('kennt_ilka') || gemerkt('ilka_weg')) return;
  M.npc.ilka = { p: [49.4, null, 121.0], blick: Math.atan2(46 - 49.4, 118 - 121) }; M.menge = (M.menge || []).filter(m => Math.hypot(m.p[0] - 48.8, m.p[2] - 119.9) >= 0.6);
}
function winterlager(D, teil) {
  const M = D.marker, N = M.npc, nah = (p, q, r) => Math.hypot(p[0] - q[0], p[2] - q[2]) < r, brennt = [M.feuer[0].p, M.feuer[1].p];
  D.bausatz = [].concat(D.bausatz, 'winter.glb');
  for (let i = D.teile.length; i--;) if (D.teile[i].art === 'waescheleine') D.teile.splice(i, 1);
  M.feuer = M.feuer.filter(f => f.art !== 'kochfeuer' || nah(f.p, brennt[1], 1));
  let nr = 0; M.menge = (M.menge || []).filter(m => /^posten/.test(m.art) ? nr++ % 2 === 0 : (nah(m.p, brennt[0], 5) && !nah(m.p, [48.8, 0, 119.9], 0.6)) || nah(m.p, brennt[1], 4));   // am großen Feuer bleibt ein Stamm für Ilka frei
  for (const t of D.teile) if (t.art === 'zelt_licht' && (t.z < 100 || t.x > 90 || t.z > 150)) t.art = 'zelt_glocke';   // da schläft keiner mehr
  for (const n of ['rottmeister', 'wache_bote', 'stadtwache_gast']) delete N[n];
  ilkaAmFeuer(M);
  // Die drei Zelte: ohne die zerwühlten Lager, die sonst darin liegen, und ohne Halme unter den Betten
  D.formen.winterzelt ||= D.formen.zelt_first; M.kahl = WINTERZELTE.map(Z => [Z.x, Z.z, 2.1]);
  for (const Z of WINTERZELTE) { const t = D.teile.find(t => t.art === 'zelt_first' && Math.hypot(t.x - Z.x, t.z - Z.z) < 0.3); if (t) t.art = 'winterzelt'; }
  WINTERZELTE.forEach((Z, i) => BETTEN[i].forEach((art, j) => { const [x, z] = Z.ort(j ? 0.62 : -0.62, -0.35); teil(art, x, z, Z.dreh - Math.PI / 2, null, [0.98, 0.42]); }));
  const [rx, rz] = WINTERZELTE[0].ort(-0.6, -0.85); M.winterring = { p: [rx, null, rz], dreh: WINTERZELTE[0].dreh };   // auf dem Bettzeug im ersten Zelt
  for (const [x, z, dreh] of [[89.6, 112.2, 0.4], [70.2, 106.6, 1.9], [36.2, 110.6, 2.6], [57.5, 121.8, 0.9], [22.6, 126.8, 1.2], [40.6, 143.2, 0.2], [66.4, 129.6, 2.2]]) teil('schneewehe', x, z, dreh, null, [2.2, 1.4]);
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
    if (langerWinter()) winterlager(D, teil); else if (gemerkt('akt3_ende')) ilkaAmFeuer(M);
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
  for (const n of [...Object.values(M.npc || {}), ...(M.liegende || []), ...(M.feuer || []), ...(M.winterring ? [M.winterring] : [])]) n.p[1] ??= hoehe(n.p[0], n.p[2]);
}
