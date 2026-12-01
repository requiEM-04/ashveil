// Balance-Test ohne Browser: ein einfacher Bot spielt eine Insel Runde für Runde.
// Aufruf: node werkzeuge/test/sim.mjs [anzahl] [insel] [maxRunden]
import * as R from '../../js/regeln.js';
import { neueMeta } from '../../js/meta.js';

const N = +(process.argv[2] || 5), INSEL = +(process.argv[3] || 1), MAX = +(process.argv[4] || 150), LOG = process.argv[5] === "log";
const prio = z => {
  const I = R.info(z);
  const nahrungBau = z.regionen.reduce((n, r) => n + (r.besitz === 'eigen' ? r.bauten.filter(b => b && (b.typ === 'acker' || b.typ === 'fischer')).length : 0), 0);
  const out = [];
  if (nahrungBau * 4 < z.leute + 2 || z.vorrat.nahrung < z.leute * 2) out.push('acker', 'fischer');
  if (z.leute >= I.betten - 1) out.push('huette');
  if (!R.gebaeudeAnzahl(z, 'holz') || z.vorrat.holz < 30) out.push('holz');
  if (R.gebaeudeAnzahl(z, 'stein') < 1 + z.runde / 25) out.push('stein');
  if (!R.gebaeudeAnzahl(z, 'markt')) out.push('markt');
  if (['nahrung', 'holz', 'stein'].some(w => z.vorrat[w] > I.grenze[w] * 0.8)) out.push('lager');
  if (!R.gebaeudeAnzahl(z, 'rathaus')) out.push('rathaus');
  if (z.regionen.some(r => r.lager?.art === 'raeuber' && r.besitz === 'bekannt') && !R.gebaeudeAnzahl(z, 'wachturm')) out.push('wachturm');
  out.push('brunnen', 'acker', 'huette', 'holz');
  return out;
};
function zug(z) {
  for (let i = 0; i < z.regionen.length; i++) if (R.anwenden(z, { art: 'verhandeln', region: i }).ok) return true;
  for (let i = 0; i < z.regionen.length; i++) if (R.anwenden(z, { art: 'vertreiben', region: i }).ok) return true;
  const plaetzeFrei = z.regionen.reduce((n, r) => n + (r.besitz === 'eigen' ? r.bauten.filter(b => !b).length : 0), 0);
  if (plaetzeFrei < 3 || z.runde % 3 === 0) for (let i = 0; i < z.regionen.length; i++) if (R.anwenden(z, { art: 'besiedeln', region: i }).ok) return true;
  // Wachturm neben Räubern
  const raub = z.regionen.findIndex(r => r.lager?.art === 'raeuber' && r.besitz === 'bekannt');
  if (raub >= 0 && !R.reg(z, raub).nachbarn.some(j => z.regionen[j].besitz === 'eigen' && z.regionen[j].bauten.some(b => b?.typ === 'wachturm')))
    for (const j of R.reg(z, raub).nachbarn) if (R.anwenden(z, { art: 'bauen', region: j, typ: 'wachturm' }).ok) return true;
  for (const typ of prio(z)) for (let i = 0; i < z.regionen.length; i++) if (R.anwenden(z, { art: 'bauen', region: i, typ }).ok) return true;
  for (let i = 0; i < z.regionen.length; i++) if (R.anwenden(z, { art: 'erkunden', region: i }).ok) return true;
  for (let i = 0; i < z.regionen.length; i++) if (R.anwenden(z, { art: 'besiedeln', region: i }).ok) return true;
  for (let i = 0; i < z.regionen.length; i++) for (let p = 0; p < z.regionen[i].bauten.length; p++) if (Math.random() < 0.3 && R.anwenden(z, { art: 'ausbauen', region: i, platz: p }).ok) return true;
  return false;
}
for (let k = 0; k < N; k++) {
  const meta = { ...neueMeta(), insel: INSEL };
  const z = R.neuerLauf(meta, 9000 + k);
  const marken = {};
  let leer = 0;
  while (z.runde <= MAX && !z.gerettet) {
    let n = 0; while (z.aktionen > 0 && zug(z) && n++ < 10);
    if (z.aktionen > 0) leer += z.aktionen;
    for (const w of ['stein', 'holz', 'nahrung']) while (z.handelRest > 0 && z.vorrat[w] > R.info(z).grenze[w] * 0.8 && R.anwenden(z, { art: 'handeln', ware: w, richtung: 'verkaufen' }).ok);
    R.rundeBeenden(z);
    if (LOG && z.runde % 5 === 0) console.log(z.runde, JSON.stringify(z.vorrat), z.leute, R.info(z).betten, z.regionen.filter(r => r.besitz === 'eigen').map(r => r.bauten.map(b => b?.typ || '-').join('/')).join(' | '));
    const eigen = z.regionen.filter(r => r.besitz === 'eigen').length;
    for (const m of [3, 6, 9, 12]) if (eigen >= m && !marken['r' + m]) marken['r' + m] = z.runde;
    if (z.aufgabe >= R.AUFGABEN.length && !marken.anl) marken.anl = z.runde;
  }
  const eigen = z.regionen.filter(r => r.besitz === 'eigen').length;
  console.log(`Insel ${k}: Runde ${z.runde}, ${eigen}/${z.regionen.length} Regionen, Leute ${z.leute}, Hunger ${z.stats.hunger}x, Freunde ${z.stats.freunde}, Räuber ${z.stats.vertrieben}, ungenutzte Aktionen ${leer}, Wissen ${R.wissenVon(z).summe} | ${JSON.stringify(marken)} | ${JSON.stringify(Object.fromEntries(Object.entries(z.vorrat).map(([a, b]) => [a, Math.round(b)])))}`);
}
