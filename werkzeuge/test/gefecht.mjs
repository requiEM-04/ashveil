// Lässt die KI gegen sich selbst kämpfen: findet Abstürze, Endlosschleifen und grobe Ungleichgewichte.
// Aufruf: node werkzeuge/test/gefecht.mjs [anzahl] [budget] [log]
import { Gefecht } from '../../js/regeln.js';
import { kiZug } from '../../js/ki.js';
import { bandeErzeugen } from '../../js/feldzug.js';
import { UNTER, OBER_REIHE } from '../../js/welt.js';

const SEED = +(process.env.SEED || 0), N = +(process.argv[2] || 200), BUDGET = +(process.argv[3] || 900), LOG = process.argv[4] === 'log';
const unter = Object.keys(UNTER);
const stat = { sieg: {}, spiele: {}, runden: 0, zeit: 0, remis: 0, fehler: 0, aktivierungen: 0 };
for (const u of unter) { stat.sieg[u] = 0; stat.spiele[u] = 0; }
for (let i = 0; i < N; i++) {
  const z = { zs: i * 7919 + 13 };
  const h = x => ((Math.imul(x, 2654435761) >>> 0) % 1000) / 1000, ua = unter[Math.floor(h(i * 2 + SEED) * unter.length)], ub = unter[Math.floor(h(i * 2 + 1 + SEED) * unter.length)];
  if (UNTER[ua].ober === UNTER[ub].ober) continue;
  const a = bandeErzeugen(z, ua, BUDGET, { hauptmann: i % 3 === 0 }), b = bandeErzeugen(z, ub, BUDGET, { hauptmann: i % 3 === 0 });
  const g = new Gefecht({ seed: i * 31 + 7, mission: ['front', 'front', 'stellung', 'bergung'][i % 4], bandeA: a, bandeB: b });
  g.autoAufstellen('a'); g.autoAufstellen('b'); g.beginnen();
  let n = 0;
  try {
    while (!g.ende && n++ < 400) { const t = g.amZug; if (!kiZug(g, t)) { g.weiter(); } }
    if (!g.ende) { console.log('HÄNGT', i, ua, ub, g.runde, g.amZug); stat.fehler++; }
  } catch (e) { console.log('FEHLER', i, 'SEED', SEED, ua, ub, e.stack); stat.fehler++; continue; }
  stat.aktivierungen += n;
  stat.spiele[ua]++; stat.spiele[ub]++;
  if (g.ende.sieger === 'a') stat.sieg[ua]++; else if (g.ende.sieger === 'b') stat.sieg[ub]++; else stat.remis++;
  stat.runden += g.runde; if (g.ende.grund === 'zeit') stat.zeit++;
  if (LOG && i < 2) for (const e of g.ereignisse) console.log(JSON.stringify(e).slice(0, 160));
}
const gespielt = Object.values(stat.spiele).reduce((s, x) => s + x, 0) / 2;
console.log(`Gefechte ${gespielt}, Fehler ${stat.fehler}, Remis ${stat.remis}, Ende nach Zeit ${stat.zeit}, Runden Ø ${(stat.runden / gespielt).toFixed(1)}, Aktivierungen Ø ${(stat.aktivierungen / gespielt).toFixed(0)}`);
for (const o of OBER_REIHE) {
  const us = unter.filter(u => UNTER[u].ober === o);
  console.log(o.padEnd(10), us.map(u => `${u} ${(100 * stat.sieg[u] / Math.max(1, stat.spiele[u])).toFixed(0)}% (${stat.spiele[u]})`).join('  '));
}
