// Truhen der Inseln: Platz [x, y, z], dreh, merke = Schlüssel für den Inhalt (sachen.js TRUHENBEUTE). elbfurt.js baut sie wie die Truhe im
// Dachstuhl (marker.beute mit art). Jeder Held öffnet jede nur einmal: beutel.js merkt sich das im Bereich „beutel“ (geholt).
import { bereich } from './stand.js?v=n0.130';

export const TRUHEN = {
  1: [{ p: [-97.0, 4.2, 117.0], dreh: 2.4, merke: 'truhe_waldweg' }],
  2: [{ p: [-102.7, 1.1, -9.4], dreh: -0.03, merke: 'truhe_furt' }],
  3: [{ p: [-63.36, 11.56, -59.37], dreh: 1.52, merke: 'truhe_friedhof' }],
  4: [{ p: [-93.5, 13.75, -109.0], dreh: 2.57, merke: 'truhe_kreuzgang' }],
  5: [{ p: [-101.0, 8.0, -137.4], dreh: 1.45, merke: 'truhe_krypta' }],
  6: [{ p: [-42.6, 13.88, -116.6], dreh: -1.9, merke: 'truhe_hof' }],
  8: [{ p: [44.2, -0.39, -15.2], dreh: -0.23, merke: 'truhe_bruecke' }],
  9: [{ p: [75.7, -0.02, -22.4], dreh: 1.29, merke: 'truhe_vorstadt' }],
  11: [{ p: [27.2, 3.48, -27.9], dreh: 2.64, merke: 'truhe_wadi' }],
  12: [{ p: [-19.3, 11.95, -51.9], dreh: 1.57, merke: 'truhe_gaerten' }],
  13: [{ p: [-4.6, 8.97, 16.4], dreh: 3.14, merke: 'truhe_schluchten' }],
  14: [{ p: [12.3, 2.03, 12.7], dreh: 3.14, merke: 'truhe_hospiz' }],
  15: [{ p: [-21.33, 5.21, 6.0], dreh: 3.14, merke: 'truhe_safra' }],
  16: [{ p: [21.50, 5.02, -15.91], dreh: 0.64, merke: 'truhe_quelle' }],
  21: [{ p: [22.4, 9.43, -17.9], dreh: 0, merke: 'truhe_sperre' }],
  22: [{ p: [9.7, 0.02, -2.4], dreh: 0, merke: 'truhe_anker' }],
  23: [{ p: [-13.2, 34.18, 62.45], dreh: -1.991, merke: 'truhe_steig' }],
  24: [{ p: [20.6, 9.22, -17.4], dreh: -1.27, merke: 'truhe_hof24' }],
  25: [{ p: [-29.6, 12.86, 31.8], dreh: 1.97, merke: 'truhe_gaenge' }],
  26: [{ p: [-27.0, 1.16, 39.4], dreh: 1.5, merke: 'truhe_steingang' }],
};
const FORM = [{ art: 'box', mitte: [0, 0.285, 0], halb: [0.5, 0.285, 0.3] }];
// D: Inseldaten. Ergänzt Bausatz, Kollisionsform und marker.beute; Truhen, die der Held schon hatte, stehen offen da
export function truhenDazu(D, insel) {
  const geholt = bereich('beutel', { geholt: {} }).geholt, liste = TRUHEN[insel] || [];
  for (const b of D.marker.beute || []) if (b.art === 'truhe_dach' && geholt[b.merke]) b.auf = true;
  if (!liste.length) return D;
  D.formen = { ...D.formen, truhe_dach: D.formen?.truhe_dach || FORM };
  const b = [].concat(D.bausatz || 'lager_neu.glb'); if (!b.includes('kirchdach.glb')) D.bausatz = [...b, 'elbfurt/truhe.glb'];
  D.marker.beute = [...(D.marker.beute || []), ...liste.map(t => ({ art: 'truhe_dach', angel: [0, 0.5, -0.28], text: 'Truhe', r: 1.5, ...t, auf: !!geholt[t.merke] }))];
  return D;
}
