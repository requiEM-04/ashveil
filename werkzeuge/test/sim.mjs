// Balance-Test ohne Browser: ein einfacher Bot baut eine Insel auf.
// Aufruf: node werkzeuge/test/sim.mjs [anzahl] [tutorialFertig 0/1] [minuten]
import { neuerLauf, schritt, info, anwenden, lichtenPruefen, bauenPruefen, ausbauPruefen, nachbarn, GEBAEUDE, BAU_REIHE, ertragVon, ESSEN, anzahl, kostenLichten, erbeVon } from '../../js/logik.js';
import { neueMeta } from '../../js/meta.js';

const N = +(process.argv[2] || 3), TUT = process.argv[3] === '1', MIN = +(process.argv[4] || 90);
function raten(z, I) {
  const r = { holz: 0, stein: 0, nahrung: 0, licht: 0 };
  const arb = new Map(); for (const p of z.leute) if (p.job != null) arb.set(p.job, (arb.get(p.job) || 0) + 1);
  for (const i of I.bauten) for (const [k, v] of Object.entries(ertragVon(z, i, I, arb.get(i) || 0))) r[k] += v;
  r.nahrung -= z.leute.length * ESSEN;
  return r;
}
function besterPlatz(z, typ) {
  let best = -1, bs = -Infinity;
  z.felder.forEach((f, i) => {
    if (!bauenPruefen(z, typ, i).ok) return;
    const g = GEBAEUDE[typ];
    let s = Math.random() * 0.1;
    for (const n of nachbarn(z, i)) { const h = z.felder[n]; if (h.nebel) continue; for (const [w, b] of Object.entries(g.nachbar || {})) if (h.typ === w || h.bau === w) s += b; }
    if (typ === 'huette' || typ === 'lager') s = -Math.hypot(f.q, f.r) + Math.random() * 0.1;
    if (s > bs) { bs = s; best = i; }
  });
  return best;
}
function bot(z) {
  const I = info(z), r = raten(z, I);
  // Lichten
  const k = kostenLichten(z);
  if (z.vorrat.licht >= k) {
    const rand = z.felder.map((f, i) => i).filter(i => lichtenPruefen(z, i).ok).sort((a, b) => Math.hypot(z.felder[a].q, z.felder[a].r) - Math.hypot(z.felder[b].q, z.felder[b].r));
    if (rand.length) { anwenden(z, { art: 'lichten', feld: rand[0] }); return; }
  }
  const bau = typ => { if (!z.frei.includes(typ)) return false; const i = besterPlatz(z, typ); return i >= 0 && anwenden(z, { art: 'bauen', typ, feld: i }).ok; };
  // Erst die Aufgabe
  const ids = ['lichten', 'holz', 'acker', 'huette', 'stein', 'lager', 'laterne', 'ausbau'];
  const auf = ids[z.aufgabe];
  if (auf && auf !== 'lichten' && auf !== 'ausbau' && bau(auf)) return;
  if (auf === 'ausbau') { for (const i of I.bauten) if (anwenden(z, { art: 'ausbauen', feld: i }).ok) return; }
  const freiNahrung = I.bauten.some(i => ['acker', 'steg'].includes(z.felder[i].bau) && z.leute.filter(p => p.job === i).length < 2 + z.felder[i].stufe - 1);
  const freiPlatz = I.bauten.reduce((s, i) => s + Math.max(0, (GEBAEUDE[z.felder[i].bau].arbeit ? GEBAEUDE[z.felder[i].bau].arbeit + z.felder[i].stufe - 1 : 0)), 0) - z.leute.length;
  if (r.nahrung < 0.15 && !freiNahrung && (bau('acker') || bau('steg'))) return;
  if (z.leute.length >= I.wohnen - 1 && bau('huette')) return;
  if (freiPlatz < 2) {
    if (anzahl(z, 'holz') < 1 + I.bauten.length / 6 && bau('holz')) return;
    if (anzahl(z, 'stein') < 1 + I.bauten.length / 10 && bau('stein')) return;
    if (r.licht < 0.25 + z.stats.gelichtet / 40 && bau('laterne')) return;
  }
  for (const res of ['holz', 'stein', 'nahrung']) if (z.vorrat[res] > I.grenze[res] * 0.9 && bau('lager')) return;
  if (bau('schrein')) return;
  // Ausbauen: das günstigste Gebäude
  let best = -1, bk = 1e18;
  for (const i of I.bauten) { const p = ausbauPruefen(z, i); if (p.ok) { const s = Object.values(p.kosten).reduce((a, b) => a + b, 0); if (s < bk) { bk = s; best = i; } } }
  if (best >= 0 && Math.random() < 0.5) anwenden(z, { art: 'ausbauen', feld: best });
}
for (let k = 0; k < N; k++) {
  const meta = { ...neueMeta(), tutorial: TUT };
  const z = neuerLauf(meta, 5000 + k);
  const marken = {}; let aufg = 0;
  while (z.t < MIN * 60) {
    schritt(z, 1); bot(z);
    const I = info(z), a = I.gelichtet / I.gesamt;
    for (const m of [0.3, 0.5, 0.75, 1]) if (a >= m && !marken[m]) marken[m] = Math.round(z.t / 60);
    if (z.aufgabe !== aufg) { aufg = z.aufgabe; if (aufg === 8) marken.tutorial = (z.t / 60).toFixed(1); }
    if (z.gerettet) break;
  }
  const I = info(z);
  console.log(`Insel ${k}: ${Math.round(z.t / 60)} min, gelichtet ${I.gelichtet}/${I.gesamt}, Leute ${z.leute.length}, Bauten ${I.bauten.length}, Aufgabe ${z.aufgabe}, Erbe ${erbeVon(z)} | Marken`, JSON.stringify(marken), '| Vorrat', JSON.stringify(Object.fromEntries(Object.entries(z.vorrat).map(([a, b]) => [a, Math.round(b)]))));
}
