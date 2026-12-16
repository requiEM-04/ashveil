// Bewegungs-Töne über die Schritt-Dateien hinaus (Rückmeldung 10.12.: Laufen und Springen ausbauen), alles selbst erzeugt:
// - Fahrtwind: leises Rauschen, das mit dem Tempo anschwillt und heller wird (Rennen, Flug, Fallen)
// - Absprung: kurzer Luftzug von Kleidung und Körper; Doppelsprung heller und leichter
// - Landung: auf Erde rieseln Krumen und Kies nach (den tiefen Stoß hat die Landungs-Datei)
// - Luft-Dash: scharfer Luftzug, der rasch nach oben zieht, darunter ein dumpfer Windstoß
// - Slide: Schleifen über den Boden (Erde dumpf und krümelig, Stein heller und rauer), solange er läuft
// Gleicher Ausgang wie die Datei-Töne (klang.js: Regler, Aus-Schalter, Begrenzer, Raumhall).
import { ausgang } from '../../js/klang.js?v=n0.112';

let RAUSCH = null;
const rauschen = ac => {
  if (RAUSCH && RAUSCH.sampleRate === ac.sampleRate) return RAUSCH;
  const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return (RAUSCH = b);
};
// ein Rausch-Stoß: typ/f0→f1 (Filter), att/rel (s), gain
function stoss(a, t, { typ = 'bandpass', q = 1, f0, f1 = f0, att = 0.005, rel = 0.1, gain = 0.1 }) {
  const ac = a.ac, s = ac.createBufferSource(); s.buffer = rauschen(ac); s.loop = true;
  const f = ac.createBiquadFilter(); f.type = typ; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + att + rel);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + rel);
  s.connect(f).connect(g).connect(a.gebaut); s.start(t, Math.random() * 1.5); s.stop(t + att + rel + 0.05);
}

export class Bewegungston {
  constructor() { this.wind = null; this.schleif = null; }

  // je Bild: tempo m/s waagerecht, vy m/s senkrecht, luft = nicht am Boden, slide = Slide läuft, boden 'erde' | 'stein'
  bild(dt, { tempo = 0, vy = 0, luft = false, slide = false, boden = 'erde', laufen = 7, rennen = 11, an = true } = {}) {
    const a = ausgang(); if (!a || !a.hoerbar) { this.stumm(); return; }
    const ac = a.ac, t = ac.currentTime;
    // Fahrtwind: ab etwa Lauftempo, im Flug und beim Fallen mehr
    const v = Math.hypot(tempo, luft ? vy : 0);
    const st = an ? Math.max(0, Math.min(1, (v - laufen * 0.85) / Math.max(1, rennen * 1.3 - laufen * 0.85))) : 0;
    if (st > 0.01 && !this.wind) {
      const s = ac.createBufferSource(); s.buffer = rauschen(ac); s.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.6; f.frequency.value = 500;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
      const g = ac.createGain(); g.gain.value = 0;
      s.connect(f).connect(lp).connect(g).connect(a.gebaut); s.start();
      this.wind = { s, f, g };
    }
    if (this.wind) {
      this.wind.g.gain.setTargetAtTime(0.05 * st * st, t, 0.12);
      this.wind.f.frequency.setTargetAtTime(380 + 900 * st, t, 0.2);
      if (st <= 0.01 && this.wind.g.gain.value < 0.0008) { this.wind.s.stop(); this.wind = null; }
    }
    // Slide: Schleifen, solange er läuft
    if (slide && !this.schleif) {
      const s = ac.createBufferSource(); s.buffer = rauschen(ac); s.loop = true; s.playbackRate.value = boden === 'erde' ? 0.6 : 1;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = boden === 'erde' ? 0.9 : 1.4; f.frequency.value = boden === 'erde' ? 700 : 1600;
      const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(boden === 'erde' ? 0.09 : 0.06, t + 0.04);
      s.connect(f).connect(g).connect(a.gebaut); s.start();
      this.schleif = { s, f, g, boden, krumen: 0 };
    }
    if (this.schleif) {
      const S = this.schleif;
      if (!slide) { S.g.gain.setTargetAtTime(0.0001, t, 0.06); S.s.stop(t + 0.35); this.schleif = null; }
      else {
        S.f.frequency.setTargetAtTime((S.boden === 'erde' ? 380 : 900) + 60 * tempo, t, 0.1);
        // Krumen und Kiesel springen weg (Erde) bzw. Stiefel rauen über Stein
        S.krumen -= dt;
        if (S.krumen <= 0) { S.krumen = 0.03 + Math.random() * 0.05; stoss(a, t, { q: 4, f0: S.boden === 'erde' ? 1200 + Math.random() * 2400 : 2500 + Math.random() * 3000, att: 0.001, rel: 0.02, gain: 0.03 + Math.random() * 0.03 }); }
      }
    }
  }
  // Absprung: Luftzug von Körper und Kleidung (doppel: heller, leichter)
  absprung(doppel = false) {
    const a = ausgang(); if (!a || !a.hoerbar) return;
    const t = a.ac.currentTime;
    stoss(a, t, { typ: 'bandpass', q: 0.8, f0: doppel ? 900 : 500, f1: doppel ? 2600 : 1400, att: 0.03, rel: doppel ? 0.18 : 0.24, gain: doppel ? 0.05 : 0.06 });
    stoss(a, t + 0.01, { typ: 'lowpass', q: 0.7, f0: 260, f1: 120, att: 0.01, rel: 0.12, gain: doppel ? 0.02 : 0.05 });
  }
  // Luft-Dash: scharfer Luftzug nach oben, darunter ein dumpfer Windstoß, mit Hall-Rest
  dash() {
    const a = ausgang(); if (!a || !a.hoerbar) return;
    const t = a.ac.currentTime;
    stoss(a, t, { typ: 'bandpass', q: 0.9, f0: 450, f1: 3200, att: 0.025, rel: 0.3, gain: 0.09 });
    stoss(a, t + 0.005, { typ: 'lowpass', q: 0.8, f0: 320, f1: 90, att: 0.012, rel: 0.22, gain: 0.07 });
    stoss(a, t + 0.04, { typ: 'highpass', q: 0.7, f0: 2400, f1: 5200, att: 0.04, rel: 0.25, gain: 0.025 });
  }
  // Landung: fall m/s; auf Erde rieseln Krumen nach (der tiefe Stoß kommt aus der Datei landung_hart)
  landung(fall, boden = 'erde') {
    const a = ausgang(); if (!a || !a.hoerbar || fall < 4) return;
    const t = a.ac.currentTime, st = Math.min(1, (fall - 4) / 12);
    const n = Math.round(4 + 10 * st);
    for (let i = 0; i < n; i++) {
      const dt = 0.02 + Math.pow(Math.random(), 1.6) * (0.25 + 0.35 * st);
      stoss(a, t + dt, { q: 4, f0: boden === 'erde' ? 900 + Math.random() * 2600 : 2200 + Math.random() * 3800, att: 0.001, rel: 0.015 + Math.random() * 0.02, gain: (0.02 + 0.04 * st) * (1 - dt) });
    }
  }
  stumm() {
    if (this.wind) { try { this.wind.s.stop(); } catch (e) { /* schon aus */ } this.wind = null; }
    if (this.schleif) { try { this.schleif.s.stop(); } catch (e) { /* schon aus */ } this.schleif = null; }
  }
}
