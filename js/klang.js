// Effekt-Töne: Hiebe, Schüsse, Einschläge, Stürze, Würfel. Alles wird im Browser erzeugt (Rauschen und Schwingungen),
// es gibt keine Tondateien und keine Musik. Lautstärke und Aus-Schalter: Einstellungen › Klang.
// Der Browser gibt Töne erst nach dem ersten Klick oder Tastendruck frei; bis dahin bleibt es still.
let ac = null, haupt = null, rauschen = null, an = true, laut = 0.5;

function aufbauen() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ac = new AC(); } catch { return null; }
  // Begrenzer am Ende: viele Töne auf einmal (Explosion, mehrere Würfel) übersteuern nicht
  const komp = ac.createDynamicsCompressor();
  komp.threshold.value = -16; komp.knee.value = 10; komp.ratio.value = 6; komp.attack.value = 0.002; komp.release.value = 0.2;
  haupt = ac.createGain(); haupt.gain.value = pegel();
  haupt.connect(komp); komp.connect(ac.destination);
  const n = Math.floor(ac.sampleRate * 1.2), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  rauschen = b;
  return ac;
}
const pegel = () => Math.pow(Math.max(0, Math.min(1, laut)), 1.7) * 1.1;
function entsperren() {
  const a = aufbauen();
  if (a && a.state === 'suspended') a.resume().catch(() => {});
}
addEventListener('pointerdown', entsperren, { capture: true, passive: true });
addEventListener('keydown', entsperren, { capture: true, passive: true });

export function klangEinstellen({ toene = true, lautstaerke = 0.5 } = {}) {
  an = toene !== false; laut = Number(lautstaerke); if (!Number.isFinite(laut)) laut = 0.5;
  if (haupt) haupt.gain.setTargetAtTime(an ? pegel() : 0, ac.currentTime, 0.02);
}
// Nur spielen, wenn der Ton wirklich zu hören ist (sonst stauen sich Töne und kommen später alle auf einmal)
function bereit() {
  if (!an || laut <= 0.001 || !ac || ac.state !== 'running') return null;
  return ac;
}
const zuf = (a, b) => a + Math.random() * (b - a);

// ---------- Bausteine ----------
// Hüllkurve: schnell an, exponentiell aus
function huelle(g, t, a, an, dauer) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(a, t + an);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
}
// Schwingung mit Tonhöhenfall (Wumms, Klang, Ton)
function ton({ typ = 'sine', f0, f1 = f0, dauer, a, an = 0.004, nach = 0, ziel = haupt }) {
  const t = ac.currentTime + nach, o = ac.createOscillator(), g = ac.createGain();
  o.type = typ; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dauer * 0.9);
  huelle(g, t, a, an, dauer);
  o.connect(g); g.connect(ziel); o.start(t); o.stop(t + dauer + 0.05);
}
// Gefiltertes Rauschen (Knall, Zischen, Luftzug, Prasseln)
function rausch({ filter = 'bandpass', f0, f1 = f0, q = 1, dauer, a, an = 0.003, nach = 0, ziel = haupt }) {
  const t = ac.currentTime + nach, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = rauschen; s.playbackRate.value = zuf(0.9, 1.1);
  f.type = filter; f.Q.value = q; f.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dauer);
  huelle(g, t, a, an, dauer);
  s.connect(f); f.connect(g); g.connect(ziel);
  s.start(t, Math.random() * 0.5); s.stop(t + dauer + 0.05);
}

// ---------- Töne ----------
const STUMPF = new Set(['keule', 'totschlaeger', 'pilgerstab', 'streitkolben', 'flegel', 'nagelkeule', 'spitzhacke', 'dampfhammer', 'rauchfass', 'knueppel', 'kampfstab', 'kriegshammer']);
// Nahkampf-Treffer: dumpfer Schlag in den Körper, bei Klingen ein kurzer heller Metallklang, beim Kritischen ein tiefer Nachhall
export function hieb({ waffe = null, krit = false } = {}) {
  if (!bereit()) return;
  const h = zuf(0.92, 1.08), klinge = waffe && !STUMPF.has(waffe);
  ton({ f0: 150 * h, f1: 48 * h, dauer: 0.2, a: 0.9 });
  rausch({ f0: 1700 * h, f1: 500, q: 1.1, dauer: 0.1, a: 0.75 });
  rausch({ filter: 'lowpass', f0: 900, f1: 200, dauer: 0.16, a: 0.5 });
  if (klinge) { ton({ typ: 'triangle', f0: 1260 * h, dauer: 0.22, a: 0.07, nach: 0.004 }); ton({ typ: 'sine', f0: 1890 * h, dauer: 0.16, a: 0.05, nach: 0.004 }); }
  if (krit) { ton({ f0: 85, f1: 28, dauer: 0.45, a: 0.95, nach: 0.01 }); rausch({ filter: 'lowpass', f0: 1400, f1: 120, dauer: 0.45, a: 0.55 }); }
}
// Luftzug, wenn ein Hieb ins Leere geht
export function daneben() {
  if (!bereit()) return;
  rausch({ f0: 380, f1: 1500, q: 2.2, dauer: 0.14, a: 0.28, an: 0.06 });
  rausch({ f0: 1500, f1: 420, q: 2.2, dauer: 0.2, a: 0.2, an: 0.01, nach: 0.12 });
}
// Schuss: Knall, Körper, Wumms. pulver = schwere Ladung (mehr Wumms), wurf = geworfener Spieß, strahl = Gas oder Feuer
export function schuss({ waffe = null, pulver = false, typ = 'kugel' } = {}) {
  if (!bereit()) return;
  if (typ === 'gas' || typ === 'feuer') { zischen(typ === 'feuer'); return; }
  if (waffe === 'wurfspiess') { rausch({ f0: 600, f1: 1800, q: 3, dauer: 0.22, a: 0.3, an: 0.04 }); return; }
  const h = zuf(0.93, 1.07), schwer = pulver || waffe === 'handmoerser' || waffe === 'elefantenbuechse';
  rausch({ filter: 'highpass', f0: 1200 * h, dauer: 0.05, a: 0.95, an: 0.001 });
  rausch({ filter: 'lowpass', f0: 1100 * h, f1: 180, dauer: schwer ? 0.5 : 0.32, a: 0.8, an: 0.002 });
  ton({ f0: 120 * h, f1: 38, dauer: schwer ? 0.38 : 0.22, a: schwer ? 0.95 : 0.6, an: 0.002 });
  // Nachhall über das Feld
  rausch({ filter: 'bandpass', f0: 500, f1: 260, q: 0.7, dauer: 0.7, a: 0.12, an: 0.04, nach: 0.06 });
}
export function zischen(feuer = false) {
  if (!bereit()) return;
  rausch({ f0: 2600, f1: 1800, q: 0.8, dauer: 0.55, a: 0.32, an: 0.05 });
  if (feuer) rausch({ filter: 'lowpass', f0: 420, f1: 260, dauer: 0.6, a: 0.45, an: 0.06 });
}
// Kugel schlägt in den Körper ein
export function einschlag({ krit = false } = {}) {
  if (!bereit()) return;
  const h = zuf(0.9, 1.1);
  ton({ f0: 130 * h, f1: 55, dauer: 0.14, a: 0.7 });
  rausch({ f0: 900 * h, f1: 400, q: 1.3, dauer: 0.07, a: 0.55 });
  if (krit) ton({ f0: 80, f1: 30, dauer: 0.35, a: 0.8, nach: 0.01 });
}
// Fehlschuss: Dreck spritzt
export function boden() {
  if (!bereit()) return;
  rausch({ filter: 'lowpass', f0: 700, f1: 200, dauer: 0.18, a: 0.35 });
}
// Ein Körper schlägt auf den Boden
export function sturz() {
  if (!bereit()) return;
  ton({ f0: 95, f1: 34, dauer: 0.32, a: 0.8 });
  rausch({ filter: 'lowpass', f0: 600, f1: 140, dauer: 0.3, a: 0.5, an: 0.004 });
  rausch({ filter: 'lowpass', f0: 380, f1: 120, dauer: 0.2, a: 0.25, nach: 0.16 });
}
export function explosion() {
  if (!bereit()) return;
  rausch({ filter: 'lowpass', f0: 1800, f1: 110, dauer: 1.2, a: 1, an: 0.004 });
  ton({ f0: 72, f1: 24, dauer: 0.9, a: 1, an: 0.003 });
  rausch({ filter: 'bandpass', f0: 2400, f1: 900, q: 0.8, dauer: 0.25, a: 0.4, an: 0.001 });
}
// Würfel schlägt auf dem Brett auf (staerke 1, 0.5, 0.22 für die drei Aufschläge)
export function wuerfel(staerke = 1) {
  if (!bereit()) return;
  const h = zuf(0.85, 1.2);
  rausch({ f0: 3200 * h, q: 2.5, dauer: 0.035, a: 0.32 * staerke, an: 0.001 });
  ton({ typ: 'triangle', f0: 760 * h, f1: 600 * h, dauer: 0.05, a: 0.16 * staerke, an: 0.001 });
}
// Der Wurf steht: hell beim Kritischen, dumpf beim Patzer
export function wurfErgebnis({ krit = false, patzer = false } = {}) {
  if (!bereit()) return;
  if (krit) { ton({ f0: 880, dauer: 0.6, a: 0.16, an: 0.01 }); ton({ f0: 1320, dauer: 0.5, a: 0.11, an: 0.01, nach: 0.07 }); ton({ f0: 1760, dauer: 0.45, a: 0.07, an: 0.01, nach: 0.14 }); }
  else if (patzer) { ton({ typ: 'triangle', f0: 150, f1: 85, dauer: 0.42, a: 0.32 }); }
}
// ---------- Zauber ----------
// Ladung in der Hand: zwei leicht verstimmte Töne steigen, dazu ein anschwellendes Rauschen
export function laden() {
  if (!bereit()) return;
  ton({ f0: 220, f1: 660, dauer: 0.5, a: 0.12, an: 0.35 }); ton({ f0: 226, f1: 676, dauer: 0.5, a: 0.1, an: 0.35 });
  rausch({ f0: 600, f1: 3200, q: 3, dauer: 0.48, a: 0.16, an: 0.4 });
}
// Strahl: Zischen mit Knistern, darunter ein brummender Kern
export function strahl() {
  if (!bereit()) return;
  ton({ f0: 1400, f1: 240, dauer: 0.16, a: 0.3, an: 0.002 });
  ton({ typ: 'sawtooth', f0: 92, f1: 70, dauer: 0.6, a: 0.12, an: 0.02 });
  rausch({ f0: 3200, f1: 1800, q: 1.4, dauer: 0.6, a: 0.3, an: 0.01 });
  for (let i = 0; i < 6; i++) rausch({ filter: 'highpass', f0: 2500, dauer: 0.02, a: 0.25, an: 0.001, nach: zuf(0.05, 0.5) });
}
// Feuersäule: tiefes Fauchen, das anschwillt, mit Prasseln
export function feuersaeule() {
  if (!bereit()) return;
  rausch({ filter: 'lowpass', f0: 300, f1: 1100, dauer: 1.0, a: 0.7, an: 0.12 });
  ton({ f0: 62, f1: 45, dauer: 0.9, a: 0.5, an: 0.05 });
  for (let i = 0; i < 9; i++) rausch({ filter: 'highpass', f0: 1800, dauer: 0.025, a: 0.2, an: 0.001, nach: zuf(0.05, 0.9) });
}
// Zauber-Geschoss fliegt los
export function geschoss() {
  if (!bereit()) return;
  ton({ f0: 980, f1: 320, dauer: 0.28, a: 0.18, an: 0.004 });
  rausch({ f0: 900, f1: 2600, q: 2.5, dauer: 0.32, a: 0.22, an: 0.05 });
}
// Zauber schlägt ein
export function einschlagZauber() {
  if (!bereit()) return;
  ton({ f0: 240, f1: 60, dauer: 0.3, a: 0.7 });
  rausch({ filter: 'lowpass', f0: 2400, f1: 200, dauer: 0.4, a: 0.55, an: 0.002 });
}
// Gift: Platschen und aufsteigende Blasen
export function gift() {
  if (!bereit()) return;
  rausch({ f0: 700, f1: 300, q: 1.2, dauer: 0.3, a: 0.5, an: 0.004 });
  for (let i = 0; i < 9; i++) { const f = zuf(280, 720); ton({ f0: f, f1: f * 1.9, dauer: 0.06, a: 0.12, an: 0.004, nach: zuf(0.1, 0.9) }); }
}
// Dunkle Aura: tiefes Schweben zweier Töne, ein Flüstern darüber
export function aura() {
  if (!bereit()) return;
  ton({ f0: 55, dauer: 1.4, a: 0.4, an: 0.25 }); ton({ f0: 58.5, dauer: 1.4, a: 0.35, an: 0.25 });
  rausch({ f0: 700, f1: 1400, q: 6, dauer: 1.2, a: 0.22, an: 0.3 });
  ton({ typ: 'triangle', f0: 1046, dauer: 0.9, a: 0.05, an: 0.02, nach: 0.5 });
}
// Segen: ein heller Glockenakkord (dunkel = verstimmt und tiefer)
export function segen(dunkel = false) {
  if (!bereit()) return;
  const t = dunkel ? [392, 466, 554] : [523, 659, 784];
  t.forEach((f, i) => { ton({ f0: f, dauer: 1.4, a: 0.12, an: 0.01, nach: i * 0.05 }); ton({ f0: f * 2.01, dauer: 0.8, a: 0.04, an: 0.01, nach: i * 0.05 }); });
  rausch({ f0: 5000, q: 2, dauer: 0.9, a: 0.06, an: 0.2 });
}
// Donnerpredigt: Knall und rollender Donner
export function donner() {
  if (!bereit()) return;
  rausch({ filter: 'highpass', f0: 1500, dauer: 0.06, a: 0.8, an: 0.001 });
  rausch({ filter: 'lowpass', f0: 900, f1: 90, dauer: 1.5, a: 0.9, an: 0.01 });
  ton({ f0: 55, f1: 28, dauer: 1.1, a: 0.8, an: 0.005 });
  rausch({ filter: 'lowpass', f0: 400, f1: 120, dauer: 0.9, a: 0.4, an: 0.2, nach: 0.35 });
}

// Stufenaufstieg: ein Wusch (Luft zieht hoch), darauf ein Glockenschlag mit Obertönen und leisem Nachhall.
// klein = kürzer und leiser (Wahl im Lager, Ruf-Stufe)
export function aufstieg({ klein = false } = {}) {
  if (!bereit()) return;
  const k = klein ? 0.6 : 1;
  rausch({ f0: 280, f1: 2600, q: 1.6, dauer: 0.42, a: 0.28 * k, an: 0.32 });
  rausch({ filter: 'highpass', f0: 3000, f1: 6000, dauer: 0.3, a: 0.07 * k, an: 0.25 });
  // Glocke: Grundton, kleine Terz darüber als Schwebung, dazu die typischen unharmonischen Teiltöne
  const g = klein ? 784 : 659, t0 = 0.38, lang = klein ? 1.6 : 2.8;
  for (const [f, a, d] of [[1, 0.2, 1], [2, 0.09, 0.7], [2.4, 0.06, 0.55], [3, 0.05, 0.45], [4.2, 0.03, 0.3], [0.5, 0.1, 1.1]]) ton({ f0: g * f, dauer: lang * d, a: a * k, an: 0.003, nach: t0 });
  ton({ f0: g * 1.002, dauer: lang * 0.9, a: 0.1 * k, an: 0.003, nach: t0 });
  rausch({ filter: 'highpass', f0: 7000, dauer: 0.08, a: 0.12 * k, an: 0.001, nach: t0 });
}
// Erfahrung füllt sich: leises, steigendes Rieseln
export function fuellen(dauer = 0.9) {
  if (!bereit()) return;
  rausch({ f0: 900, f1: 2400, q: 4, dauer, a: 0.05, an: dauer * 0.6 });
}

// Probe beim Verstellen der Lautstärke
export function probe() { hieb({ waffe: 'saebel' }); }
