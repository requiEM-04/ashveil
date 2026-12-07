// Gleichgewicht prüfen: Jede Unterrubrik kämpft gegen jede einer anderen Oberrubrik, beide Seiten getauscht,
// über alle Aufträge. Läuft parallel auf mehreren Kernen und zeigt Siegquote mit Unsicherheit, je Auftrag und je Gegner.
// Aufruf: node werkzeuge/test/gleichgewicht.mjs [je Paarung, Standard 8] [Budget, Standard 900] [--json datei] [--seed n] [--fokus a,b]
// --fokus: nur Gefechte, an denen eine dieser Unterrubriken beteiligt ist (schneller beim Nachjustieren)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';

const AUFTRAEGE = ['front', 'stellung', 'bergung', 'front'];

if (isMainThread) {
  const arg = process.argv.slice(2), opt = (n, d) => { const i = arg.indexOf(n); return i >= 0 ? arg[i + 1] : d; };
  const frei = arg.filter((a, i) => !a.startsWith('--') && !(i > 0 && arg[i - 1].startsWith('--')));
  const JE = +(frei[0] || 8), BUDGET = +(frei[1] || 900), SEED = +opt('--seed', 1), JSON_AUS = opt('--json', null), FOKUS = opt('--fokus', '').split(',').filter(Boolean);
  const { UNTER, OBER_REIHE } = await import('../../js/welt.js');
  const unter = Object.keys(UNTER);
  const spiele = [];
  for (const a of unter) for (const b of unter) if (UNTER[a].ober !== UNTER[b].ober && (!FOKUS.length || FOKUS.includes(a) || FOKUS.includes(b))) for (let i = 0; i < JE; i++) spiele.push({ a, b, i, mission: AUFTRAEGE[i % AUFTRAEGE.length], seed: SEED * 100003 + spiele.length * 7919 + 13 });
  const n = Math.max(1, Math.min(availableParallelism() - 1, 8)), teile = Array.from({ length: n }, (_, k) => spiele.filter((_, j) => j % n === k));
  const start = Date.now();
  const ergebnisse = (await Promise.all(teile.map(t => new Promise((ok, nein) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { spiele: t, budget: BUDGET } });
    w.on('message', ok); w.on('error', nein);
  })))).flat();
  // Auswerten
  const st = {}, gegenOber = {}, mission = {};
  const zaehl = (o, k, sieg) => { o[k] ??= { s: 0, n: 0 }; o[k].n++; o[k].s += sieg; };
  let zeit = 0, remis = 0, fehler = 0, runden = 0, rennen = 0, hiebe = 0, akt = 0;
  for (const e of ergebnisse) {
    if (e.fehler) { fehler++; console.log('FEHLER', e.a, e.b, e.fehler); continue; }
    const sa = e.sieger === 'a' ? 1 : e.sieger === 'b' ? 0 : 0.5;
    for (const [u, s, g] of [[e.a, sa, e.b], [e.b, 1 - sa, e.a]]) { zaehl(st, u, s); zaehl(gegenOber, u + '>' + UNTER[g].ober, s); zaehl(mission, u + '>' + e.mission, s); }
    if (e.grund === 'zeit') zeit++; if (e.sieger === 'unentschieden') remis++;
    runden += e.runden; rennen += e.rennen; hiebe += e.hiebe; akt += e.aktivierungen;
  }
  const N = ergebnisse.length - fehler, pz = x => (100 * x).toFixed(0).padStart(3) + '%';
  console.log(`${N} Gefechte in ${((Date.now() - start) / 1000).toFixed(0)} s auf ${n} Kernen, Fehler ${fehler}, Remis ${remis}, nach Zeit ${pz(zeit / N)}, Runden Ø ${(runden / N).toFixed(1)}`);
  console.log(`Je Gefecht Ø ${(akt / N).toFixed(0)} Aktivierungen, ${(rennen / N).toFixed(1)} mal gerannt, ${(hiebe / N).toFixed(1)} Hiebe beim Loslösen`);
  console.log('\nUnterrubrik     Sieg   ±95%   ' + OBER_REIHE.map(o => ('gg ' + o).padEnd(13)).join('') + AUFTRAEGE.slice(0, 3).map(m => m.padEnd(10)).join(''));
  const zeilen = [];
  for (const o of OBER_REIHE) for (const u of unter.filter(x => UNTER[x].ober === o && (!FOKUS.length || FOKUS.includes(x)))) {
    const x = st[u], q = x.s / x.n, ci = 1.96 * Math.sqrt(q * (1 - q) / x.n);
    const go = OBER_REIHE.map(ob => { const y = gegenOber[u + '>' + ob]; return (y ? pz(y.s / y.n) : '  - ').padEnd(13); }).join('');
    const mi = AUFTRAEGE.slice(0, 3).map(m => { const y = mission[u + '>' + m]; return (y ? pz(y.s / y.n) : '  - ').padEnd(10); }).join('');
    const warn = q - ci > 0.55 ? ' stark' : q + ci < 0.45 ? ' schwach' : '';
    console.log(`${u.padEnd(15)} ${pz(q)}  ±${(100 * ci).toFixed(0).padStart(2)}   ${go}${mi}${warn}`);
    zeilen.push({ u, ober: o, sieg: q, ci, n: x.n });
  }
  if (JSON_AUS) writeFileSync(JSON_AUS, JSON.stringify({ je: JE, budget: BUDGET, seed: SEED, n: N, zeilen }, null, 1));
} else {
  const { Gefecht } = await import('../../js/regeln.js');
  const { kiZug } = await import('../../js/ki.js');
  const { bandeErzeugen } = await import('../../js/feldzug.js');
  const out = [];
  for (const s of workerData.spiele) {
    try {
      const z = { zs: s.seed };
      const g = new Gefecht({ seed: s.seed, mission: s.mission, bandeA: bandeErzeugen(z, s.a, workerData.budget, { hauptmann: s.i % 3 === 0 }), bandeB: bandeErzeugen(z, s.b, workerData.budget, { hauptmann: s.i % 3 === 0 }) });
      g.autoAufstellen('a'); g.autoAufstellen('b'); g.beginnen();
      let n = 0;
      while (!g.ende && n++ < 500) { if (!kiZug(g, g.amZug)) g.weiter(); }
      if (!g.ende) { out.push({ ...s, fehler: 'hängt' }); continue; }
      let rennen = 0, hiebe = 0;
      for (let i = 0; i < g.ereignisse.length; i++) { const e = g.ereignisse[i]; if (e.art === 'text' && e.text?.endsWith('Hieb beim Loslösen')) hiebe++; }
      rennen = g.gerannt || 0;
      out.push({ a: s.a, b: s.b, mission: s.mission, sieger: g.ende.sieger, grund: g.ende.grund, runden: g.runde, aktivierungen: n, rennen, hiebe });
    } catch (e) { out.push({ ...s, fehler: e.stack.split('\n').slice(0, 3).join(' | ') }); }
  }
  parentPort.postMessage(out);
}
