// Balance-Test ohne Browser: ein einfacher Bot spielt Inseln durch.
// Aufruf: node werkzeuge/test/sim.mjs [anzahl] [stufe]
import { neuerLauf, schritt, info, zaubern, zauberPruefen, anwenden, leuchtfeuerBereit, nachbarn, geschuetzt } from '../../js/logik.js';
import { neueMeta } from '../../js/meta.js';

const N = +(process.argv[2] || 5), STUFE = +(process.argv[3] || 1);
function bot(z) {
  const I = info(z), F = z.felder;
  if (leuchtfeuerBereit(z)) return anwenden(z, { art: 'leuchtfeuer' });
  // bedrohte Felder mit Hütten schützen
  if (z.nebel.warnung) for (const i of z.nebel.warnung.ziele) if (!geschuetzt(z, I, i) && (F[i].bau || F[i].typ === 'acker')) { if (zaubern(z, 'licht', i).ok) return; }
  // Wiese schaffen, wenn das Dorf keine hat
  const nah = new Set(); for (const b of I.bauten) for (const n of nachbarn(z, b)) nah.add(n);
  const wiese = [...nah].some(i => !F[i].nebel && !F[i].bau && F[i].typ === 'wiese');
  if (!wiese) for (const i of nah) { const f = F[i]; if (f.nebel || f.bau) continue; if (f.typ === 'moor' && zaubern(z, 'heben', i).ok) return; if ((f.typ === 'fels' || (f.typ === 'wald' && f.h > 0)) && zaubern(z, 'senken', i).ok) return; }
  // Stein fehlt? Fels schaffen, wenn keiner in Reichweite
  if (!I.plaetze.stein.length) for (const i of I.reich) { const f = F[i]; if (!f.bau && f.typ === 'wiese' && f.h === 2 && zaubern(z, 'heben', i).ok) return; }
  if (false) for (const i of I.reich) { const f = F[i]; if (!f.bau && f.typ === 'wiese' && f.h < 2 && zaubern(z, 'heben', i).ok) return; }
  // Nebel lichten, wenn genug Kraft
  if (z.kraft > z.eff.kraftMax * 0.8) { const rand = F.map((f, i) => i).filter(i => F[i].nebel && nachbarn(z, i).some(n => !F[n].nebel)); if (rand.length) zaubern(z, 'licht', rand[Math.floor(Math.random() * rand.length)]); }
}
for (let k = 0; k < N; k++) {
  const meta = { ...neueMeta(), stufe: STUFE };
  const z = neuerLauf(meta, 1000 + k);
  let zeilen = [];
  while (!z.ende && z.t < 3600) {
    schritt(z, 1); bot(z);
    if (Math.round(z.t) % 120 === 0) zeilen.push(`${Math.round(z.t / 60)}m: L${z.leute.length} N${Math.round(z.vorrat.nahrung)} H${Math.round(z.vorrat.holz)} S${Math.round(z.vorrat.stein)} K${Math.round(z.kraft)} nebel${z.felder.filter(f => f.nebel).length}`);
  }
  console.log(`Insel ${k}: ${z.ende} nach ${Math.round(z.t / 60)} min, Erbe ${z.erbe}, spitze ${z.stats.spitze}, gelichtet ${z.stats.gelichtet}, wellen ${z.stats.wellen}, gebaut ${z.stats.gebaut}, zauber ${z.stats.zauber}`);
  console.log('   ' + [...new Set(zeilen)].join(' | '));
}
