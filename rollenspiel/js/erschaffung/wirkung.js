// Was die Heldenerschaffung im Spiel bewirkt: aus dem Bereich „held“ (stand.js) werden Faktoren für den Kampf und Werte für Würfelproben.
// Alle Zahlen und Deckel stehen hier an einer Stelle. Ohne Erschaffung (alter Held) kommt überall 0 heraus, dann gelten die Grundwerte.
// Bereich „held“: { rubrik, bande, herkunft (0–2), erste ('q'|'e'|'r'), schwur, mal, wurf: { nah: 9, … } (Summe der zwei Würfel),
//   name, wuerfel (Design), hintergrund (Können), werte: { nah, fern, bew, wille } (fertig für Proben), leben, fertig: 1 }
import { RUBRIKEN, BANDEN, HERKUNFT, SCHWUERE, MALE, WERTE_REIHE } from './daten.js?v=n0.120';

// Je Punkt über oder unter 7 (Mittel von zwei Würfeln)
export const PUNKT = { nah: 0.012, fern: 0.012, lauf: 0.008, abkling: 0.01, ulti: 0.01, leben: 2 };
// Höchstwerte der Summe aus allem, abgestimmt mit dem Testdurchlauf (24.12.). not: so viel mehr Schaden ist in Not (Schwarzer Atem) erlaubt
export const DECKEL = { schaden: 0.12, not: 0.06, schutz: 0.1, lauf: 0.08, ulti: 0.2, abkling: 0.1, taler: 0.45 };
export const LEBEN = { grund: 100, von: 90, bis: 120 };
export const ERSTE = 0.12;          // so viel schneller ist die erste Fähigkeit bereit
export const NAH_BIS = 4.5;         // m: bis hier zählt „Nah“, dahinter „Fern“
export const NOT_UNTER = 0.4;       // Anteil Leben, ab dem „Schwarzer Atem“ wirkt
export const PROBE_BIS = [-1, 3];   // Wert einer Probe ohne Ausrüstung (die gibt höchstens 1 dazu)

// Zwei Würfel als Zuschlag auf Proben: 2 bis 4 → −1, 5 bis 9 → 0, 10 und 11 → +1, 12 → +2
export const zuschlag = summe => (summe <= 4 ? -1 : summe <= 9 ? 0 : summe <= 11 ? 1 : 2);
const klemm = (n, a, b) => Math.max(a, Math.min(b, n));
export const herkunftVon = h => HERKUNFT[h?.bande]?.[h.herkunft] || null;
const quellen = h => [RUBRIKEN[h.rubrik], BANDEN[h.bande], SCHWUERE[h.schwur]].filter(Boolean);

// Werte für Proben: Grundwert der Klasse, Würfel, Herkunft, Bande und Schwur
export function proben(h, grund) {
  const out = {};
  for (const p of ['nah', 'fern', 'bew', 'wille']) {
    let n = (grund?.[p] ?? 0) + (h.wurf?.[p] ? zuschlag(h.wurf[p]) : 0) + (herkunftVon(h)?.probe === p ? 1 : 0);
    for (const q of quellen(h)) n += q.probe?.[p] || 0;
    out[p] = klemm(n, ...PROBE_BIS);
  }
  return out;
}

// Stärke des Mals: lage = { verderbnis, stufe, ruf: Zahl der Mächte, die ihn achten, gunst: Zahl der Leute, die zu ihm stehen }
export function malWert(id, lage = {}) {
  const M = MALE[id]; if (!M) return 0;
  const [, anfang, je, bis] = M.wert, n = Math.max(0, M.je === 'stufe' ? (lage.stufe || 1) - 1 : lage[M.je] || 0);
  return Math.min(bis, anfang + je * n);
}

// Alles für den Kampf zusammen, gedeckelt. schaden bleibt getrennt (nah, fern, gross, not, immer), gaben.js deckelt die Summe je Treffer
export function kampf(h, lage = {}) {
  const w = {}; if (!h?.fertig) return w;
  const dazu = (n, x) => { if (x) w[n] = (w[n] || 0) + x; };
  for (const q of quellen(h)) for (const [n, x] of Object.entries(q.werte)) dazu(n, x);
  const p = k => (h.wurf?.[k] ? h.wurf[k] - 7 : 0);
  dazu('nah', p('nah') * PUNKT.nah); dazu('fern', p('fern') * PUNKT.fern); dazu('lauf', p('bew') * PUNKT.lauf);
  dazu('abkling', p('wille') * PUNKT.abkling); dazu('ulti', p('wille') * PUNKT.ulti); dazu('leben', p('leben') * PUNKT.leben);
  if (MALE[h.mal]) dazu(MALE[h.mal].wert[0], malWert(h.mal, lage));
  for (const n of ['schutz', 'lauf', 'ulti', 'abkling', 'taler']) if (w[n] > DECKEL[n]) w[n] = DECKEL[n];
  w.leben = klemm(LEBEN.grund + (w.leben || 0), LEBEN.von, LEBEN.bis) - LEBEN.grund;
  return w;
}

// Der Text zu einem Wurf auf dem Bogen: „+2 % Schaden aus der Nähe“
const P = n => (Math.round(Math.abs(n) * 1000) / 10).toLocaleString('de-DE') + ' %', vz = n => (n < 0 ? '−' : '+');
export function wurfText(wert, summe) {
  const d = summe - 7;
  if (wert === 'leben') return d ? `${vz(d)}${Math.abs(d) * PUNKT.leben} Leben` : 'Wie jeder andere';
  if (!d) return 'Wie jeder andere';
  if (wert === 'nah') return `${vz(d)}${P(d * PUNKT.nah)} Schaden nah`;
  if (wert === 'fern') return `${vz(d)}${P(d * PUNKT.fern)} Schaden fern`;
  if (wert === 'bew') return `${vz(d)}${P(d * PUNKT.lauf)} Lauftempo`;
  return `${P(d * PUNKT.abkling)} ${d > 0 ? 'schneller' : 'langsamer'} bereit`;
}
export const probeText = summe => { const z = zuschlag(summe); return z ? `Proben ${vz(z)}${Math.abs(z)}` : 'Proben ±0'; };
export const vollstaendig = h => !!(RUBRIKEN[h?.rubrik] && BANDEN[h.bande]?.rubrik === h.rubrik && herkunftVon(h) && h.erste && SCHWUERE[h.schwur] && MALE[h.mal] && WERTE_REIHE.every(k => h.wurf?.[k] >= 2 && h.wurf[k] <= 12) && h.name);
