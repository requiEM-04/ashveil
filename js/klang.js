// Effekt-Töne: Hiebe, Schüsse, Einschläge, Stürze, Würfel. Alles wird im Browser erzeugt (Rauschen und Schwingungen),
// es gibt keine Tondateien und keine Musik. Lautstärke und Aus-Schalter: Einstellungen › Klang.
// Der Browser gibt Töne erst nach dem ersten Klick oder Tastendruck frei; bis dahin bleibt es still.
let ac = null, haupt = null, gebaut = null, rauschen = null, an = true, laut = 0.5, stark = false, komp = null, nach = null, grenze = null, ende = null, hallG = null, hallEin = null, steinG = null, innenIst = 0;

function aufbauen() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try { ac = new AC(); } catch { return null; }
  // Begrenzer am Ende: viele Töne auf einmal (Explosion, mehrere Würfel) übersteuern nicht.
  // Kräftig (neues Spiel, stark): danach Nachverstärkung und ein zweiter, schneller Begrenzer, damit es auch auf kleinen
  // Boxen laut ankommt. Früher weiches tanh-Sättigen: klang verzerrt („mikrowellenartig“, Rückmeldung 09.12.), jetzt sauber.
  komp = ac.createDynamicsCompressor(); nach = ac.createGain(); grenze = ac.createDynamicsCompressor(); ende = ac.createGain();
  haupt = ac.createGain(); haupt.gain.value = pegel();
  // Gebaute Bewegungs-Töne (rollenspiel/js/bewegungston.js) laufen über einen eigenen Regler in den Haupt-Regler: ihre Pegel
  // stammen aus der alten Kette (+20,6 dB Kleinsignal) und werden in der linearen Kette um GEBAUT_G angehoben, damit sie zu den
  // Schritt- und Landungs-Dateien im gleichen Abstand bleiben wie vorher (gemessen 10.12.: +15 dB)
  gebaut = ac.createGain(); gebaut.connect(haupt);
  haupt.connect(komp); komp.connect(nach); grenze.connect(ende); ende.connect(ac.destination);
  // Raumhall (nur kräftig, neues Spiel; Rückmeldung 10.12.: Töne sollen ausklingen, nicht abbrechen): kurzer, dunkler
  // Nachhall wie bei den gebauten Tönen (rollenspiel/js/kampf/toene.js), selbst erzeugt, parallel zum trockenen Ton
  try {
    const sr = ac.sampleRate, n = Math.floor(sr * 1.3), ir = ac.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = 0.25 + 0.7 * Math.min(1, t / 0.6); lp += (Math.random() * 2 - 1 - lp) * (1 - a); d[i] = lp * Math.exp(-t / 0.3) * Math.min(1, t / 0.01); } }
    const hall = ac.createConvolver(); hall.buffer = ir;
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 160;
    const vor = ac.createDelay(0.1); vor.delayTime.value = 0.018;
    hallG = ac.createGain(); hallG.gain.value = 0;
    haupt.connect(hp).connect(vor).connect(hall).connect(hallG).connect(komp);
    hallEin = hp;   // zusätzlicher Weg in den Hall: ferne Töne klingen halliger (toene_datei.js)
  } catch { hallG = null; }
  kette();
  const n = Math.floor(ac.sampleRate * 1.2), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  rauschen = b;
  return ac;
}
// Kräftig (neues Spiel): bei 80 % spielt jede Datei genau so laut wie in der Hörprobe (× Pegel aus der LISTE), bei 100 % +3 dB.
// Bis n0.72 stand hier × 3,2 mit Kompressor und Nachverstärkung: Messung 10.12. im Spiel +20,6 dB Kleinsignal, alles klebte am
// Begrenzer (Ulti und Hieb fast gleich laut, Ausklang und Hall +17 dB, Übersteuern, Bass-Klirr), deshalb jetzt linear.
const STARK_G = 1 / Math.pow(0.8, 1.5);
// Chromes Begrenzer hebt alles um (1/Vollausschlag-Verstärkung)^0,6 an; −1,5 dB, 20:1 → +0,86 dB, hier wieder abgezogen
const GEBAUT_G = Math.pow(10, 15 / 20);
const GRENZE_AUSGLEICH = Math.pow(10, -0.6 * (1.5 - 1.5 / 20) / 20);
const pegel = () => stark ? Math.pow(Math.max(0, Math.min(1, laut)), 1.5) * STARK_G : Math.pow(Math.max(0, Math.min(1, laut)), 1.7) * 1.1;
// Weiche Sättigung (tanh), Spitze knapp unter voll
export function weichKurve(h = 1.5, n = 2048) {
  const k = new Float32Array(n), t = Math.tanh(h);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; k[i] = 0.94 * Math.tanh(x * h) / t; }
  return k;
}
function kette() {
  if (!komp) return;
  // kräftig: Kompressor neutral (Verhältnis 1, keine Nachverstärkung), nur der Sicherheits-Begrenzer greift, wenn viele laute Töne
  // zusammenkommen. ende hebt Chromes automatische Nachverstärkung des Begrenzers wieder auf (Kleinsignal genau 1).
  const [th, kn, ra, at, re] = stark ? [0, 0, 1, 0.003, 0.25] : [-16, 10, 6, 0.002, 0.2];
  komp.threshold.value = th; komp.knee.value = kn; komp.ratio.value = ra; komp.attack.value = at; komp.release.value = re;
  nach.gain.value = 1;
  // Begrenzer nur im kräftigen Modus, das alte Spiel geht wie vorher direkt hinaus
  grenze.threshold.value = -1.5; grenze.knee.value = 0; grenze.ratio.value = 20; grenze.attack.value = 0.001; grenze.release.value = 0.12;
  nach.disconnect(); nach.connect(stark ? grenze : ende);
  ende.gain.value = stark ? GRENZE_AUSGLEICH : 1;
  if (hallG) hallG.gain.value = stark ? 0.14 : 0;
  if (gebaut) gebaut.gain.value = stark ? GEBAUT_G : 1;
}
// Musikboxen (Bluetooth, USB) schlafen bei völliger Stille ein und verschlucken danach den Anfang der nächsten Töne;
// auch der Browser legt einen stillen Ausgang schlafen. Ein unhörbar leises Rauschen (etwa −85 dB) hält beide wach.
let wach = null;
function wachHalten() {
  if (!ac || wach || ac.state !== 'running') return;
  try { wach = ac.createBufferSource(); wach.buffer = rauschen; wach.loop = true; const g = ac.createGain(); g.gain.value = 0.00006; wach.connect(g).connect(ac.destination); wach.start(); } catch { wach = null; }
}
function entsperren() {
  const a = aufbauen();
  if (a && a.state !== 'running' && a.state !== 'closed') a.resume().then(wachHalten).catch(() => {});
  else wachHalten();
}
addEventListener('pointerdown', entsperren, { capture: true, passive: true });
addEventListener('keydown', entsperren, { capture: true, passive: true });
// Zurück ins Fenster (Alt+Tab, Tab-Wechsel): sofort wieder an, nicht erst beim nächsten Klick
const zurueck = () => { if (ac && document.visibilityState === 'visible') entsperren(); };
addEventListener('focus', zurueck);
document.addEventListener('visibilitychange', zurueck);

// Raum aus Stein (Krypta, Kirche, Treppen): langer, dichter Nachhall statt des kurzen Hofs draußen. innen: 0 draußen … 1 drinnen.
// Der trockene Ton bleibt gleich laut, nur der Nachklang wechselt; gebaut wird er erst beim ersten Betreten
export function raumSetzen(innen) {
  if (!ac || !hallG || !stark || Math.abs(innen - innenIst) < 0.02) return;
  innenIst = innen;
  if (!steinG) {
    const sr = ac.sampleRate, n = Math.floor(sr * 2.6), ir = ac.createBuffer(2, n, sr);
    // frühe Wandechos (8 … 60 ms), dann dichter Nachhall; Höhen sterben zuerst
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, a = 0.35 + 0.6 * Math.min(1, t / 0.9); lp += (Math.random() * 2 - 1 - lp) * (1 - a); d[i] = lp * Math.exp(-t * 2.7) * Math.min(1, t / 0.03) * (1 + 0.8 * a); }
      for (let k = 0; k < 7; k++) { const i = Math.floor(sr * (0.008 + 0.052 * Math.pow((k + Math.random() * 0.8) / 7, 1.4))); d[i] += (Math.random() < 0.5 ? -1 : 1) * 2.2 * Math.pow(0.82, k); }
    }
    const h = ac.createConvolver(); h.buffer = ir; steinG = ac.createGain(); steinG.gain.value = 0;
    hallEin.connect(h).connect(steinG).connect(komp);
  }
  const t = ac.currentTime;
  hallG.gain.setTargetAtTime(0.14 * (1 - 0.75 * innen), t, 0.25); steinG.gain.setTargetAtTime(0.3 * innen, t, 0.25);
}

// stark: kräftige Kette fürs neue Spiel (rollenspiel/js/ton_einstellung.js); das alte Spiel bleibt wie es war
export function klangEinstellen({ toene = true, lautstaerke = 0.5, stark: s = false } = {}) {
  an = toene !== false; laut = Number(lautstaerke); if (!Number.isFinite(laut)) laut = 0.5;
  if (s !== stark) { stark = !!s; kette(); }
  if (haupt) haupt.gain.setTargetAtTime(an ? pegel() : 0, ac.currentTime, 0.02);
}
// Nur spielen, wenn der Ton wirklich zu hören ist (sonst stauen sich Töne und kommen später alle auf einmal)
function bereit() {
  if (!an || laut <= 0.001 || !ac || ac.state !== 'running') return null;
  return ac;
}
const zuf = (a, b) => a + Math.random() * (b - a);
// Ausgang für Ton-Dateien (rollenspiel/js/kampf/toene_datei.js): gleicher Regler, Aus-Schalter und Begrenzer wie die Synth-Töne
export function ausgang() {
  const a = aufbauen(); if (!a) return null;
  return { ac: a, haupt, gebaut, hallEin, hoerbar: !!bereit() };
}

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
// Nahkampf-Treffer: dumpfer Schlag in den Körper, bei Klingen ein kurzes scharfes Schneiden (Rauschen, kein Ton, kein Ping),
// beim Kritischen ein tiefer Nachhall
export function hieb({ waffe = null, krit = false } = {}) {
  if (!bereit()) return;
  const h = zuf(0.92, 1.08), klinge = waffe && !STUMPF.has(waffe);
  ton({ f0: 150 * h, f1: 48 * h, dauer: 0.2, a: 0.9 });
  rausch({ f0: 1700 * h, f1: 500, q: 1.1, dauer: 0.1, a: 0.75 });
  rausch({ filter: 'lowpass', f0: 900, f1: 200, dauer: 0.16, a: 0.5 });
  if (klinge) { rausch({ filter: 'highpass', f0: 3400 * h, dauer: 0.05, a: 0.2, an: 0.001, nach: 0.004 }); rausch({ f0: 2600 * h, f1: 1700 * h, q: 1.6, dauer: 0.13, a: 0.12, an: 0.002, nach: 0.006 }); }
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
// Würfel-Töne sind aus (07.12.: klangen schlecht). Die Aufrufe bleiben, bis es bessere gibt.
export function wuerfel() {}
export function wurfErgebnis() {}
// ---------- Zauber ----------
// Ladung in der Hand: Rauschen schwillt an, Leder knarzt, tiefes Brummen steigt
export function laden() {
  if (!bereit()) return;
  // Spannen ohne Tonhöhe: Luft wird angesaugt (Rauschen öffnet sich nach oben), Leder knarzt immer dichter,
  // darunter ein tiefes Brummen, das leicht steigt. Keine Sinustöne im hörbaren Mitteltonbereich (kein Pfeifen).
  rausch({ f0: 450, f1: 2600, q: 1.4, dauer: 0.5, a: 0.16, an: 0.4 });
  rausch({ filter: 'lowpass', f0: 160, f1: 480, dauer: 0.5, a: 0.25, an: 0.36 });
  ton({ f0: 52, f1: 78, dauer: 0.5, a: 0.16, an: 0.34 });
  for (const d of [0.06, 0.15, 0.22, 0.28, 0.33, 0.37, 0.41]) rausch({ f0: zuf(700, 1000), q: 2.5, dauer: 0.035, a: 0.06 + d * 0.12, an: 0.002, nach: d });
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
  rausch({ filter: 'highpass', f0: 5200, dauer: 0.7, a: 0.05, an: 0.15, nach: 0.45 });   // spätes Luftflimmern statt hellem Ton (kein Ping)
}
// Segen: ein heller Glockenakkord (dunkel = verstimmt und tiefer)
export function segen(dunkel = false) {
  if (!bereit()) return;
  // Segen ohne Akkord und ohne Melodie: warmer Atem schwillt an, darüber helles Luftflimmern, darunter tiefes Brummen
  // (dunkel: tiefer und rauer)
  const k = dunkel ? 0.72 : 1, g = dunkel ? 0.66 : 0.7;   // g: gleich laut wie der alte Akkord
  rausch({ filter: 'lowpass', f0: 280 * k, f1: 1500 * k, dauer: 1.3, a: 0.3 * g, an: 0.3 });
  rausch({ filter: 'highpass', f0: 4300 * k, dauer: 1.0, a: 0.07 * g, an: 0.28 });
  ton({ f0: 66 * k, f1: 56 * k, dauer: 1.4, a: 0.22 * g, an: 0.18 });
}
// Donnerpredigt: Knall und rollender Donner
export function donner() {
  if (!bereit()) return;
  rausch({ filter: 'highpass', f0: 1500, dauer: 0.06, a: 0.8, an: 0.001 });
  rausch({ filter: 'lowpass', f0: 900, f1: 90, dauer: 1.5, a: 0.9, an: 0.01 });
  ton({ f0: 55, f1: 28, dauer: 1.1, a: 0.8, an: 0.005 });
  rausch({ filter: 'lowpass', f0: 400, f1: 120, dauer: 0.9, a: 0.4, an: 0.2, nach: 0.35 });
}

// Probe beim Verstellen der Lautstärke
export function probe() { hieb({ waffe: 'saebel' }); }
