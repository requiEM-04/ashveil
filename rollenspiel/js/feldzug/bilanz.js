// Der Feldzug in Zahlen: Zeit im Spiel, eigene Siege, große Gegner, Niederlagen. Steht im Tagebuch und im Schlussbild jedes Akts.
// Speicher: Bereich „bilanz“ (stand.js), „Feldzug von vorn“ setzt ihn zurück (geschichte.js). Bietet an: k.dienste.bilanz() → [Text, …]
import { bereich, sichern } from './stand.js?v=n0.126';
import { SCHWERE } from './schwierigkeit.js?v=n0.126';

const LEER = { zeit: 0, siege: 0, grosse: 0, gefallen: 0 }, MERKEN = 20;   // s Spielzeit zwischen zwei Speicherungen
const S = () => bereich('bilanz', LEER);
export const bilanzNeu = () => { Object.assign(S(), LEER); sichern('bilanz'); };
export function bilanzText(b = S(), schwere = bereich('schwere').wahl) {
  const min = Math.floor(b.zeit / 60), std = Math.floor(min / 60);
  return [std ? `${std} Std ${min % 60} Min` : `${min} Min`, `${b.siege} besiegt`, b.grosse ? `${b.grosse} ${b.grosse > 1 ? 'große' : 'großer'} Gegner` : '', b.gefallen ? `${b.gefallen} Mal gefallen` : 'nie gefallen', schwere && schwere !== 'gerecht' ? SCHWERE[schwere]?.titel : ''].filter(Boolean);
}

export function bilanz(k) {
  if (k.test) return {};
  let uhr = 0, da = 0, alt = false; const fertig = () => !!k.boss?.besiegt;
  k.dienste.bilanz = () => bilanzText();
  return {
    schritt(dt, spielt) {
      if (da < 3) { da += dt; alt = fertig(); } else if (fertig() && !alt) { alt = true; S().grosse++; sichern('bilanz'); }   // beim Ankommen schon besiegt zählt nicht
      if (!spielt) return;
      S().zeit += dt; if ((uhr += dt) > MERKEN) { uhr = 0; S().zeit = Math.round(S().zeit); sichern('bilanz'); }
    },
    besiegt() { S().siege++; },
    ereignis(ev) { if (ev === 'tod') { S().gefallen++; sichern('bilanz'); } },
    pruef: { bilanz: { S, text: bilanzText } },
  };
}
