// Balance-Test ohne Browser: ein einfacher Bot spielt Feldzüge.
// Aufruf: node werkzeuge/test/feldzug.mjs [anzahl] [haerte] [bande|-] [log]
import * as L from '../../js/lauf.js';
import { Kampf, defVon } from '../../js/kampf.js';
import { KAEMPFER, ANFUEHRER_VON, BANDEN_REIHE } from '../../js/daten.js';

const N = +(process.argv[2] || 8), H = +(process.argv[3] || 0), B = process.argv[4] && process.argv[4] !== '-' ? process.argv[4] : null, LOG = process.argv[5] === 'log';
const reihe = { waechter: 4, klinge: 4, schuetze: 7, mystiker: 6 };
function aufstellen(z) {
  // alles von der Bank aufs Feld, solange Platz ist; die stärksten zuerst
  const bank = z.bank.filter(Boolean).sort((a, b) => L.wert(b) - L.wert(a));
  for (const e of bank) {
    if (z.feld.length >= L.plaetze(z)) {
      const schwach = z.feld.filter(x => !x.anfuehrer).sort((a, b) => L.wert(a) - L.wert(b))[0];
      if (schwach && L.wert(schwach) < L.wert(e)) L.setzen(z, e.uid, { c: schwach.c, r: schwach.r }); else continue;
    } else {
      const d = defVon(e.id), r0 = reihe[d.klasse];
      outer: for (const r of [r0, r0 === 4 ? 5 : 6, 5, 6, 4, 7]) for (const c of [3, 2, 4, 1, 5, 0, 6]) if (!z.feld.some(x => x.c === c && x.r === r)) { L.setzen(z, e.uid, { c, r }); break outer; }
    }
  }
  while (z.items.length && z.feld.some(e => e.items.length < 2)) { const e = z.feld.filter(e => e.items.length < 2).sort((a, b) => L.wert(b) - L.wert(a))[0]; L.reliktAnlegen(z, 0, e.uid); }
}
function einkaufen(z) {
  for (let runde = 0; runde < 6; runde++) {
    const meine = new Set([...z.feld, ...z.bank.filter(Boolean)].map(e => e.id));
    const order = z.laden.map((id, i) => [id, i]).filter(([id]) => id).sort(([a], [b]) => (meine.has(b) - meine.has(a)) || ((KAEMPFER[b].bande === z.bande) - (KAEMPFER[a].bande === z.bande)) || KAEMPFER[b].kosten - KAEMPFER[a].kosten);
    for (const [id, i] of order) if (z.gold - KAEMPFER[id].kosten >= (z.stufe >= 6 ? 10 : 0) || meine.has(id)) L.kaufen(z, i);
    while (z.gold >= 14 && z.stufe < 8 && z.feld.length >= L.plaetze(z)) L.xpKaufen(z);
    if (z.gold >= 12) L.wuerfeln(z); else break;
  }
  // volle Bank: Schwächste verkaufen
  while (z.bank.filter(Boolean).length > 6) { const e = z.bank.filter(Boolean).sort((a, b) => L.wert(a) - L.wert(b))[0]; L.verkaufen(z, e.uid); }
}
let siege = 0; const akte = [0, 0, 0, 0, 0];
for (let k = 0; k < N; k++) {
  const bande = B || BANDEN_REIHE[k % 4], held = ANFUEHRER_VON[bande][(k >> 2) % 2];
  const z = L.neuerLauf(L.neueMeta(), bande, held, H, 1000 + k);
  let schritte = 0;
  while (!z.ende && schritte++ < 60) {
    if (z.phase === 'karte') { const opt = L.erreichbar(z); const w = opt.find(o => o.art === 'schatz') || opt.find(o => o.art === 'rast' && z.leben < 3) || opt.find(o => o.art === 'kampf') || opt[0]; L.knotenWaehlen(z, w.id); }
    else if (z.phase === 'wahl') L.waehlen(z, 0);
    else if (z.phase === 'laden') {
      einkaufen(z); aufstellen(z);
      const kampf = new Kampf(z.feld, z.gegner.einheiten, z.gegner.seed, { gabeA: null, staerkeB: z.gegner.staerke });
      kampf.bisEnde();
      const b = L.kampfErgebnis(z, kampf);
      if (LOG) console.log(`A${z.akt} ${b.art.padEnd(6)} ${b.sieg ? 'Sieg    ' : 'verloren'} Leben ${z.leben} Gold ${z.gold} Stufe ${z.stufe} Feld ${z.feld.map(e => defVon(e.id).name.slice(0, 8) + '★' + e.stern).join(', ')} | Gegner ${kampf.einheiten.filter(u => u.team === 'b').length} t=${kampf.zeit.toFixed(1)}`);
    }
  }
  akte[z.ende === 'gewonnen' ? 4 : z.akt]++;
  if (z.ende === 'gewonnen') siege++;
  console.log(`${bande.padEnd(6)} ${held.padEnd(8)} ${z.ende || 'offen'} Akt ${z.akt}, Kämpfe ${z.kampfNr}, Siege ${z.siege}, Niederlagen ${z.niederlagen}, Stufe ${z.stufe}`);
}
console.log(`Gewonnen ${siege}/${N}, Ende in Akt: ${JSON.stringify(akte)}`);
