// Proben im Gespräch und an Spuren: 2W6 + Wert gegen ein Ziel, mit den 3D-Würfeln des Kartenspiels (js/wuerfel.js, dort stumm; Töne: wurfTon). Im Kampf wird nie gewürfelt.
import { spiele } from '../kampf/toene_datei.js?v=n0.136';
import { bereich } from './stand.js?v=n0.136';
let laden = null;
// Die Würfel samt eigenem three.js kommen erst, wenn ein Gespräch eine Probe anbietet; ohne sie bleiben die Zahlen
export const vorladen = () => laden ||= import('../../../js/wuerfel.js?v=2.13.3').catch(e => { console.warn('Würfel fehlen, es bleiben die Zahlen', e); laden = null; return null; });

// Aussicht in Prozent: 2W6 + plus ≥ ziel
export function aussicht(plus, ziel) { let n = 0; for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) if (a + b + plus >= ziel) n++; return Math.round(n / 36 * 100); }

const w6 = () => { const u = new Uint32Array(1); do crypto.getRandomValues(u); while (u[0] >= 4294967292); return 1 + u[0] % 6; };

// teile: [{ name, n }] aus Lage.probeWerte. Gibt den fertigen Wurf zurück; gezeigt wird er mit zeigen()
// Zwei Sechsen gelingen immer, zwei Einsen misslingen immer
export function wuerfeln(teile, ziel, fest = null) {
  const w = fest || [w6(), w6()], plus = teile.reduce((s, t) => s + t.n, 0), summe = w[0] + w[1] + plus;
  const krit = w[0] + w[1] === 12, patzer = w[0] + w[1] === 2;
  return { w, plus, summe, ziel, teile, krit, patzer, gut: krit || (!patzer && summe >= ziel) };
}

// Erst in der Hand schütteln, dann werfen. Ohne Ton keine Pause
export async function schuetteln() { if (spiele('becher')) await new Promise(r => setTimeout(r, 550)); }
// Jeder Würfel klingt ab seinem ersten Aufschlag (wuerfel.js: BOGEN, w.D = Flugzeit in s, f = Zeitmaß des Wurfs), das Auskullern steckt in der Aufnahme
export function wurfTon(wuerfel, f = 1) { wuerfel.forEach((w, i) => spiele('wuerfel', { nach: w.D * 0.36 * f, pegel: 1 - 0.15 * i })); }

export class ProbeBild {
  constructor(el) {   // el: Kasten im Gespräch
    this.el = el; el.hidden = true;
    el.innerHTML = '<div class="gp-brett"><canvas></canvas><div class="gp-zahlen"></div></div><p class="gp-rechnung"></p><p class="gp-urteil"></p>';
    this.brett = null; this.nr = 0;
  }
  // Löst sich auf, sobald das Ergebnis steht
  async zeigen(p, titel) {
    const nr = ++this.nr, el = this.el, R = el.querySelector('.gp-rechnung'), U = el.querySelector('.gp-urteil');
    el.hidden = false; el.dataset.stand = 'rollt'; U.textContent = ''; R.textContent = titel;
    const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches, M = ruhig ? null : await Promise.race([vorladen(), new Promise(r => setTimeout(r, 2500, null))]);
    if (nr !== this.nr) return false;
    const brett = el.querySelector('.gp-brett'); brett.hidden = !M;
    if (M) {
      try {
        if (!this.brett) {
          const B = this.brett = new M.Wuerfelbrett(el.querySelector('canvas'), el.querySelector('.gp-zahlen')), fuer = B.kameraFuer;
          B.kameraFuer = (spanne, ...a) => fuer.call(B, Math.max(spanne, 2.9 * B.kam.aspect), ...a);   // flaches Bild (Handy quer): auch in der Höhe Platz, sonst fehlt den Würfeln die obere Hälfte
        }
        await schuetteln(); if (nr !== this.nr) return false;
        await new Promise(r => {
          const z = this.brett.werfen({ werte: p.w, design: bereich('held').wuerfel || M.STANDARD_DESIGN, f: 1, krit: p.krit, patzer: p.patzer }); wurfTon(this.brett.wuerfel.slice(0, p.w.length));
          setTimeout(r, z.markiert * 1000 + 120);
        });
      } catch (e) { console.warn('Würfel', e); brett.hidden = true; }
    }
    if (nr !== this.nr) return false;
    R.innerHTML = ''; const zahl = t => { const s = document.createElement('b'); s.textContent = t; return s; };
    R.append(zahl(p.w[0]), ' + ', zahl(p.w[1])); for (const t of p.teile) if (t.n) R.append((t.n < 0 ? ' − ' : ' + ') + Math.abs(t.n) + ' ' + t.name);
    R.append(' = ', zahl(p.summe), '  gegen ' + p.ziel);
    U.textContent = p.krit ? 'Meisterhaft' : p.patzer ? 'Gründlich misslungen' : p.gut ? 'Geschafft' : 'Misslungen'; el.dataset.stand = p.gut ? 'gut' : 'schlecht';
    spiele(p.gut ? 'gelungen' : 'misslungen', { pegel: p.krit || p.patzer ? 1.3 : 1, tief: p.patzer ? 2 : 0 });
    await new Promise(r => setTimeout(r, 250));
    return nr === this.nr;
  }
  zu() { this.nr++; this.el.hidden = true; }
  weg() { this.zu(); this.brett?.weg(); this.brett = null; }
}
