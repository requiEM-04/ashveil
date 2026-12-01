// Balance-Test ohne Browser: ein einfacher Bot baut eine Insel auf.
// Aufruf: node werkzeuge/test/sim.mjs [anzahl] [tutorialFertig 0/1] [minuten]
import { neuerLauf, schritt, info, anwenden, lichtenPruefen, bauenPruefen, ausbauPruefen, nachbarn, GEBAEUDE, ertragVon, ESSEN, anzahl, kostenLichten, wissenVon, besetzung, leuteFuer, arbeitsplaetze, AUFGABEN } from '../../js/logik.js';
import { neueMeta } from '../../js/meta.js';

const N = +(process.argv[2] || 3), TUT = process.argv[3] === '1', MIN = +(process.argv[4] || 120);
function raten(z, I) {
  const r = { holz: 0, stein: 0, nahrung: 0, muenzen: 0 }, B = besetzung(z);
  for (const i of I.bauten) for (const [k, v] of Object.entries(ertragVon(z, i, I, leuteFuer(z, i, B)))) r[k] += v;
  r.nahrung -= z.leute.length * ESSEN;
  return r;
}
function besterPlatz(z, typ) {
  let best = -1, bs = -Infinity;
  z.felder.forEach((f, i) => {
    if (!bauenPruefen(z, typ, i).ok) return;
    const g = GEBAEUDE[typ];
    let s = Math.random() * 0.1 + (f.besonders ? 1 : 0);
    for (const n of nachbarn(z, i)) { const h = z.felder[n]; if (h.nebel) continue; for (const [w, b] of Object.entries(g.nachbar || {})) if (h.typ === w || h.bau === w) s += b; }
    if (typ === 'huette' || typ === 'lager' || typ === 'brunnen') s += -Math.hypot(f.q, f.r) * 0.3 + nachbarn(z, i).filter(n => ['huette', 'acker'].includes(z.felder[n].bau)).length * (typ === 'brunnen' ? 1 : 0);
    if (s > bs) { bs = s; best = i; }
  });
  return best;
}
const blockiert = {};
function bot(z) {
  const I = info(z), r = raten(z, I);
  const k = kostenLichten(z);
  if (z.vorrat.muenzen >= k) {
    const rand = z.felder.map((f, i) => i).filter(i => lichtenPruefen(z, i).ok).sort((a, b) => Math.hypot(z.felder[a].q, z.felder[a].r) - Math.hypot(z.felder[b].q, z.felder[b].r));
    if (rand.length) { anwenden(z, { art: 'lichten', feld: rand[0] }); return; }
  }
  const bau = typ => {
    if (!z.frei.includes(typ)) return false;
    const i = besterPlatz(z, typ);
    if (i < 0) { const j = z.felder.findIndex((f, jj) => bauenPruefen(z, typ, jj).zuKlein); if (j >= 0) blockiert[typ] = (blockiert[typ] || 0) + 1; return false; }
    return anwenden(z, { art: 'bauen', typ, feld: i }).ok;
  };
  if (!anzahl(z, 'holz') && bau('holz')) return;
  const auf = AUFGABEN[z.aufgabe]?.id;
  if (auf && auf !== 'lichten' && auf !== 'ausbau' && bau(auf)) return;
  if (auf === 'ausbau') { for (const i of I.bauten) if (anwenden(z, { art: 'ausbauen', feld: i }).ok) return; }
  const B = besetzung(z);
  const plaetze = I.bauten.reduce((s, i) => s + arbeitsplaetze(z.felder[i]), 0);
  const freiPlatz = plaetze - z.leute.length;
  const freiNahrung = I.bauten.some(i => ['acker', 'steg'].includes(z.felder[i].bau) && (B.arb.get(i) || 0) < arbeitsplaetze(z.felder[i]));
  if (r.nahrung < 0.15 && !freiNahrung && (bau('acker') || bau('steg'))) return;
  if (z.leute.length >= I.wohnen - 1 && bau('huette')) return;
  if (freiPlatz < 2) {
    if (anzahl(z, 'holz') < 1 + I.bauten.length / 6 && bau('holz')) return;
    if (anzahl(z, 'stein') < 1 + I.bauten.length / 10 && bau('stein')) return;
    if (anzahl(z, 'markt') < 1 + I.bauten.length / 12 && bau('markt')) return;
  }
  if (anzahl(z, 'brunnen') < anzahl(z, 'huette') / 3 && bau('brunnen')) return;
  for (const res of ['holz', 'stein', 'nahrung']) if (z.vorrat[res] > I.grenze[res] * 0.9 && anzahl(z, 'lager') < 1 + I.bauten.length / 8 && bau('lager')) return;
  if (bau('rathaus')) return;
  let best = -1, bk = 1e18;
  for (const i of I.bauten) { const p = ausbauPruefen(z, i); if (p.ok) { const s = Object.values(p.kosten).reduce((a, b) => a + b, 0); if (s < bk) { bk = s; best = i; } } }
  if (best >= 0 && Math.random() < 0.5) anwenden(z, { art: 'ausbauen', feld: best });
}
for (let k = 0; k < N; k++) {
  const meta = { ...neueMeta(), tutorial: TUT };
  const z = neuerLauf(meta, 5000 + k);
  const marken = {}; let aufg = 0; let idle = 0, idleN = 0;
  while (z.t < MIN * 60) {
    schritt(z, 1); bot(z);
    const I = info(z), a = I.gelichtet / I.gesamt;
    idle += z.leute.filter(p => p.job == null).length / Math.max(1, z.leute.length); idleN++;
    for (const m of [0.3, 0.5, 0.75, 1]) if (a >= m && !marken[m]) marken[m] = Math.round(z.t / 60);
    if (z.aufgabe !== aufg) { aufg = z.aufgabe; if (aufg === AUFGABEN.length) marken.tutorial = (z.t / 60).toFixed(1); }
    if (z.t % 600 < 1) {
      const I2 = info(z), B = besetzung(z); let st = 0, mk = 0;
      for (const i of I2.bauten) { const e = ertragVon(z, i, I2, leuteFuer(z, i, B)); if (z.felder[i].bau === 'markt') mk += e.muenzen || 0; else st += e.muenzen || 0; }
      marken['m' + Math.round(z.t / 60)] = `${z.leute.length}L ${st.toFixed(1)}+${mk.toFixed(1)} k${kostenLichten(z)} ${I2.gelichtet}`;
    }
    if (z.gerettet) break;
  }
  const I = info(z), r = raten(z, I);
  console.log(`Insel ${k}: ${Math.round(z.t / 60)} min, ${I.gelichtet}/${I.gesamt}, Leute ${z.leute.length}, Bauten ${I.bauten.length}, Aufg ${z.aufgabe}, Reg ${z.stats.regionen || 0}/${z.regionen.length}, Wissen ${wissenVon(z).summe}, frei ${Math.round(idle / idleN * 100)}% | ${JSON.stringify(marken)} | Münzen/s ${r.muenzen.toFixed(1)} Kosten ${kostenLichten(z)} zuKlein ${JSON.stringify(blockiert)}`);
}
