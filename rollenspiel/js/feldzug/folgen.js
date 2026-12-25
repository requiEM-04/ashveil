// Folgen der Entscheidungen im laufenden Spiel: Leute rufen einem im Vorbeigehen etwas zu, wer nur wegen einer Entscheidung da steht, redet
// mit einem, und Verderbnis sieht man dem Helden an. Fahnen und Leute stellt leute.js auf, die Texte stehen in texte/folgen.js.
// Steht in anschluss.js nach geschichte und nutzt deren Gespräche und Untertitel (k.dienste.erzaehlen).
import { verfallZeigen } from '../verfall.js?v=n0.130';
import { RUFE, rottmeister, verwundeter_eiche, verwundeter_bruecke, buergerin } from './texte/folgen.js?v=n0.130';

const LEUTE = { 1: { rottmeister: [rottmeister, 'dem Rottmeister'], verwundeter_eiche: [verwundeter_eiche, 'dem Verwundeten'], verwundeter_bruecke: [verwundeter_bruecke, 'dem Verwundeten'] }, 9: { buergerin: [buergerin, 'der Frau'] } };
// Wie die Rufenden im Untertitel heißen
const WER = {
  posten: 'Ein Söldner', posten_b: 'Ein Söldner', steht_b: 'Ein Söldner', steht_a: 'Ein Kanonier', sitzt_b: 'Ein Kanonier', sitzt_a: 'Ein Knecht', tross: 'Ein Knecht',
  stadtwache_1: 'Wache', stadtwache_2: 'Wache', waechter: 'Der Wächter', karawane: 'Der Karawanenführer', gaertner_west: 'Ein Gärtner', gaertner_ost: 'Ein Gärtner',
  ritter: 'Ein Grenzritter', ritter_wund: 'Ein Grenzritter', bruder: 'Der Händler', vorsteherin: 'Die Vorsteherin',
};
const NAH = 5.5, PAUSE = 24, HOECHSTENS = 3;

export function folgen(k) {
  const E = k.dienste.erzaehlen; if (!E) return {};
  const I = String(k.insel), L = E.lage, F = () => k.steuerung.fuss;
  for (const f of k.figuren) { const P = LEUTE[I]?.[f.art]; if (P) E.person(f, ...P); }

  // ---------- Zurufe ----------
  const liste = RUFE[I] || [], menge = (k.marker?.menge || []).filter(m => WER[m.art.replace('_tisch', '')]);
  let warte = 9, gesagt = 0;
  const naechster = arten => {   // wer steht am nächsten und kann es sagen?
    let best = null, ab = NAH; const f = F();
    const pruefen = (art, x, y, z) => { const d = Math.hypot(x - f.x, z - f.z); if (d < ab && Math.abs(y - f.y) < 2) { ab = d; best = art; } };
    if (arten) for (const g of k.figuren) { if (arten.includes(g.art) && g.k.huelle.visible) { const p = g.k.huelle.position; pruefen(g.art, p.x, p.y, p.z); } }
    else for (const m of menge) pruefen(m.art, m.p[0], m.p[1], m.p[2]);
    return best && WER[best.replace('_tisch', '')];
  };
  const rufen = () => {
    if (E.offen() || !E.still() || k.waffen.imKampf?.()) return;
    for (const r of liste) {
      if (L.gesagt('ruf.' + r.id) || !r.wenn(L)) continue;
      const wer = naechster(r.von); if (!wer) continue;
      L.sagen('ruf.' + r.id); E.sagen(r.t, wer); warte = PAUSE; gesagt++; return;
    }
  };

  // ---------- Verderbnis am Helden ----------
  let taktV = 0;
  const verfall = () => verfallZeigen(k.held, k.test ? 0 : L.verfall);
  verfall();

  return {
    schritt(dt, spielt) {
      if ((taktV -= dt) < 0) { taktV = 1; verfall(); }
      if (!spielt || !liste.length || gesagt >= HOECHSTENS || k.kam.kino) return;
      if ((warte -= dt) < 0) { warte = 0.4; rufen(); }
    },
    pruef: { folgen: { liste, naechster, menge } },
  };
}
