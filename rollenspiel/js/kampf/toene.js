// Effekt-Töne für Zauber und Schwünge (aus der Zauber-Ansicht): alles mit WebAudio erzeugt (Rauschen + Schwingungen),
// keine Tondateien, keine Musik. s = Tempo (1 normal, 0,4 Zeitlupe): Dauer wird gestreckt, Tonhöhe tiefer.

let RAUSCH = null;
function rauschen(ctx) {
  if (RAUSCH && RAUSCH.sampleRate === ctx.sampleRate) return RAUSCH;
  const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let x = 0x2545f491;
  for (let i = 0; i < n; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; d[i] = ((x >>> 0) / 4294967296) * 2 - 1; }
  RAUSCH = b; return b;
}
let VERZ = null;
function verzerrKurve() {
  if (VERZ) return VERZ;
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * 2.6) / Math.tanh(2.6); }
  return (VERZ = c);
}
// Hüllkurve auf einen Gain-Knoten
function huelle(g, t0, att, halt, rel, spitze) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(spitze, t0 + att);
  if (halt > 0) g.gain.setValueAtTime(spitze, t0 + att + halt);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + att + halt + rel);
  return t0 + att + halt + rel;
}
function rausch(ctx, ziel, t0, o) {
  const s = o.s ?? 1;
  const q = ctx.createBufferSource(); q.buffer = rauschen(ctx); q.loop = true;
  q.playbackRate.value = o.rate ?? 1;
  const f = ctx.createBiquadFilter(); f.type = o.typ ?? 'bandpass'; f.Q.value = o.q ?? 1;
  const p = Math.sqrt(s);
  f.frequency.setValueAtTime(o.f0 * p, t0);
  if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1 * p, t0 + (o.fz ?? (o.att + (o.halt ?? 0) + o.rel)) / s);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2 * p, t0 + (o.att + (o.halt ?? 0) + o.rel) / s);
  const g = ctx.createGain();
  const ende = huelle(g, t0, o.att / s, (o.halt ?? 0) / s, o.rel / s, o.gain);
  let k = q.connect(f);
  if (o.verzerr) { const w = ctx.createWaveShaper(); w.curve = verzerrKurve(); k = k.connect(w); }
  k.connect(g).connect(o.pan !== undefined ? panner(ctx, o.pan, ziel) : ziel);
  q.start(t0, Math.random() * 1.5); q.stop(ende + 0.05);
}
function ton(ctx, ziel, t0, o) {
  const s = o.s ?? 1, p = Math.sqrt(s);
  const os = ctx.createOscillator(); os.type = o.typ ?? 'sine';
  os.frequency.setValueAtTime(o.f0 * p, t0);
  if (o.f1) os.frequency.exponentialRampToValueAtTime(o.f1 * p, t0 + (o.fz ?? o.rel) / s);
  const g = ctx.createGain();
  const ende = huelle(g, t0, o.att / s, (o.halt ?? 0) / s, o.rel / s, o.gain);
  let k = os;
  if (o.tief) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.tief * p; k = k.connect(f); }
  if (o.verzerr) { const pre = ctx.createGain(); pre.gain.value = o.drive ?? 0.5; const w = ctx.createWaveShaper(); w.curve = verzerrKurve(); k = k.connect(pre).connect(w); }
  if (o.am) { const am = ctx.createGain(); am.gain.value = 0.5; const lfo = ctx.createOscillator(); lfo.frequency.value = o.am * p; const lg = ctx.createGain(); lg.gain.value = 0.5; lfo.connect(lg).connect(am.gain); lfo.start(t0); lfo.stop(ende + 0.05); k = k.connect(am); }
  if (o.vib) { const lfo = ctx.createOscillator(); lfo.frequency.value = o.vib; const lg = ctx.createGain(); lg.gain.value = o.f0 * p * 0.012; lfo.connect(lg).connect(os.frequency); lfo.start(t0); lfo.stop(ende + 0.05); }
  k.connect(g).connect(o.pan !== undefined ? panner(ctx, o.pan, ziel) : ziel);
  os.start(t0); os.stop(ende + 0.05);
}
function panner(ctx, x, ziel) { const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(ziel); return p; }
// Metall: unharmonische Teiltöne
function metall(ctx, ziel, t0, s, basis, gain, abkl = 0.7, pan = 0) {
  const r = [1, 2.61, 5.16, 7.67, 10.3];
  r.forEach((k, i) => ton(ctx, ziel, t0, { s, f0: basis * k, att: 0.002, rel: abkl * (1 - i * 0.14), gain: gain / (1 + i * 0.8), pan }));
}

// ---------- die einzelnen Klänge ----------
export const KLANG = {
  wusch(ctx, z, t, s, o = {}) { // Luft wird zerschnitten: zieht von links nach rechts durchs Bild, mit Pfeifen der Kante
    const schwer = o.schwer ?? 0.5, d = o.dauer ?? 0.22;
    const zug = ctx.createStereoPanner(); zug.connect(z);
    zug.pan.setValueAtTime((o.pan ?? 0) - 0.55, t); zug.pan.linearRampToValueAtTime((o.pan ?? 0) + 0.55, t + d * 1.3 / s);
    rausch(ctx, zug, t, { s, typ: 'bandpass', q: 1.4, f0: 260 + 500 * (1 - schwer), f1: 900 + 2400 * (1 - schwer), f2: 380, fz: d * 0.55, att: d * 0.6, rel: d * 0.8, gain: 0.5 + 0.3 * schwer });
    rausch(ctx, zug, t, { s, typ: 'bandpass', q: 7, f0: 700 + 900 * (1 - schwer), f1: 2200 + 2600 * (1 - schwer), f2: 900, fz: d * 0.55, att: d * 0.6, rel: d * 0.6, gain: 0.32 });
    rausch(ctx, zug, t, { s, typ: 'lowpass', q: 0.7, f0: 180, f1: 420, fz: d * 0.55, att: d * 0.55, rel: d * 0.7, gain: 0.35 * schwer, rate: 0.5 });
    if (schwer > 0.5) ton(ctx, z, t + d * 0.3 / s, { s, f0: 95, f1: 55, att: d * 0.3, rel: d, gain: 0.25 * schwer, typ: 'sine' });
  },
  schnitt(ctx, z, t, s, o = {}) { // haarfeiner Klingen-Schnitt: „schhk“ und heller Nachklang
    rausch(ctx, z, t, { s, typ: 'highpass', q: 0.7, f0: 3500, f1: 7000, att: 0.008, rel: 0.09, gain: 0.55, pan: o.pan ?? 0 });
    rausch(ctx, z, t + 0.012 / s, { s, typ: 'bandpass', q: 3.5, f0: 5200 * (o.hoch ?? 1), f1: 3800 * (o.hoch ?? 1), att: 0.004, rel: 0.16, gain: 0.12, pan: o.pan ?? 0 });
  },
  treffer(ctx, z, t, s, o = {}) { // Schlag in Schichten: Anschlag, Druckwelle, Körper, Knirschen, Nachrollen
    const w = o.wucht ?? 1;
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 0.6, f0: 4200, att: 0.0015, rel: 0.035, gain: 0.85 });            // Anschlag
    ton(ctx, z, t, { s, f0: 165, f1: 44, fz: 0.07, att: 0.002, rel: 0.3 + 0.25 * w, gain: 0.95 * w, verzerr: true, drive: 0.9 }); // Druckwelle
    ton(ctx, z, t, { s, f0: 58, f1: 36, fz: 0.4, att: 0.01, rel: 0.55 + 0.3 * w, gain: 0.5 * w });                  // Tiefe
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.9, f0: 420, f1: 140, att: 0.003, rel: 0.16 + 0.08 * w, gain: 0.8 * w, rate: 0.6 }); // Körper
    rausch(ctx, z, t + 0.006 / s, { s, typ: 'bandpass', q: 1.6, f0: 900, f1: 260, att: 0.004, rel: 0.14 + 0.08 * w, gain: 0.55 * w, verzerr: true }); // Knirschen
    rausch(ctx, z, t + 0.05 / s, { s, typ: 'lowpass', q: 0.7, f0: 260, f1: 90, att: 0.04, rel: 0.5 * w, gain: 0.3 * w, rate: 0.4 }); // Nachrollen
    if (o.metall) metall(ctx, z, t + 0.004 / s, s, o.metall, 0.16, 0.8);
  },
  zisch(ctx, z, t, s, o = {}) { // Dampf aus den Ventilen: scharfer Ansatz, dann wirbelndes Zischen, das sich legt
    const d = o.dauer ?? 0.35, gn = o.gain ?? 0.22, pan = o.pan ?? -0.2;
    const wirbel = ctx.createGain(); wirbel.gain.value = 0.6;
    const lfo = ctx.createOscillator(); lfo.type = 'triangle'; lfo.frequency.setValueAtTime(31, t); lfo.frequency.linearRampToValueAtTime(9, t + d / s);
    const lg = ctx.createGain(); lg.gain.value = 0.4; lfo.connect(lg).connect(wirbel.gain); lfo.start(t); lfo.stop(t + d / s + 0.1);
    wirbel.connect(panner(ctx, pan, z));
    rausch(ctx, wirbel, t, { s, typ: 'bandpass', q: 0.8, f0: 5200, f1: 2400, att: 0.012, halt: d * 0.25, rel: d * 0.75, gain: gn });
    rausch(ctx, wirbel, t, { s, typ: 'highpass', q: 0.5, f0: 7000, f1: 5200, att: 0.008, halt: d * 0.2, rel: d * 0.6, gain: gn * 0.55 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 0.7, f0: 1800, f1: 900, att: 0.004, rel: Math.min(0.18, d * 0.4), gain: gn * 0.9, pan });
  },
  puff(ctx, z, t, s, o = {}) { // Staubwolke: dumpfes Pfff
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.8, f0: 900, f1: 220, att: 0.01, rel: o.dauer ?? 0.35, gain: o.gain ?? 0.35, pan: o.pan ?? 0, rate: 0.7 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.0, f0: 2600, f1: 900, att: 0.004, rel: 0.12, gain: (o.gain ?? 0.35) * 0.35, pan: o.pan ?? 0 });
  },
  rumpeln(ctx, z, t, s, o = {}) { // Boden bebt
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.9, f0: 160, f1: 70, att: 0.01, halt: 0.1, rel: o.dauer ?? 0.9, gain: o.gain ?? 0.9, rate: 0.5 });
  },
  fels(ctx, z, t, s, o = {}) { // Stein schlägt auf: dumpfer Schlag, Knirschen, Kies prasselt nach (gross = Brocken, Einsturz)
    const g = o.gain ?? 0.4, k = o.gross ? 1.7 : 1, sa = o.saat ?? 3;
    ton(ctx, z, t, { s, f0: 82 / k, f1: 36, fz: 0.1, att: 0.002, rel: 0.2 * k, gain: g * 0.9, tief: 320, verzerr: true, drive: 0.7 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.3, f0: 1400, f1: 420, att: 0.002, rel: 0.12 * k, gain: g * 0.8, verzerr: true, pan: o.pan });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.8, f0: 520, f1: 120, att: 0.004, rel: 0.3 * k, gain: g * 0.7, rate: 0.6, pan: o.pan });
    const n = Math.round(9 * k);
    for (let i = 0; i < n; i++) { const h = Math.sin(i * 57.3 + sa * 7.9) * 43758.5, r = h - Math.floor(h); rausch(ctx, z, t + (0.04 + 0.42 * k * Math.pow(i / n, 1.3)) / s, { s, typ: 'bandpass', q: 3, f0: 1200 + 3000 * r, att: 0.001, rel: 0.018 + 0.02 * r, gain: g * 0.24 * (1 - i / n * 0.6), pan: (r - 0.5) * 0.9 }); }
  },
  knistern(ctx, z, t, s, o = {}) { // Risse, Splitter
    const n = o.n ?? 18, d = o.dauer ?? 0.8;
    for (let i = 0; i < n; i++) {
      const h = Math.sin(i * 91.7 + (o.saat ?? 1) * 13.1) * 43758.5; const r = h - Math.floor(h);
      rausch(ctx, z, t + (r * r * d) / s, { s, typ: 'bandpass', q: 2, f0: (1800 + 2500 * ((i * 0.37) % 1)) * (o.f ?? 1), att: 0.001, rel: 0.025, gain: (o.gain ?? 0.35) * (1 - r * 0.6), pan: (r - 0.5) * 0.8 });
    }
  },
  knurren(ctx, z, t, s, o = {}) { // Wut des Besessenen
    const d = o.dauer ?? 0.7;
    ton(ctx, z, t, { s, typ: 'sawtooth', f0: 82, f1: 64, att: 0.05, halt: d * 0.4, rel: d * 0.6, gain: o.gain ?? 0.22, tief: 700, am: 23, verzerr: true });
    ton(ctx, z, t, { s, typ: 'sawtooth', f0: 123, f1: 97, att: 0.08, halt: d * 0.3, rel: d * 0.6, gain: (o.gain ?? 0.22) * 0.5, tief: 900, am: 17 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 3, f0: 700, f1: 450, att: 0.05, halt: d * 0.3, rel: d * 0.6, gain: (o.gain ?? 0.22) * 0.6 });
  },
  feuer(ctx, z, t, s, o = {}) { // Schleier: Flammenrauschen mit Knacken
    const d = o.dauer ?? 2.0;
    const g = o.gain ?? 0.07;
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.5, f0: 520, f1: 380, att: 0.4, halt: d * 0.4, rel: d * 0.6, gain: g, rate: 0.55 });
    KLANG.knistern(ctx, z, t + 0.2 / s, s, { n: Math.round(d * 5), dauer: d, saat: 3, gain: o.knister ?? 0.09, f: 0.8 });
  },
  stille(ctx, z, t, s, o = {}) { // die Welt hält an: feiner hoher Ton, der Wind verstummt
    if (o.wind) {
      const g = o.wind.gain, d = (o.dauer ?? 0.6) / s;
      if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t);
      g.setTargetAtTime(WIND * 0.06, t, 0.03); g.setTargetAtTime(WIND, t + d, 0.15);
    }
    // kein hoher Ton mehr: Luft wird angesaugt und reißt ab, darunter ein tiefes Absacken
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.2, f0: 600, f1: 2600, att: 0.14, rel: 0.05, gain: 0.16, rate: 0.8 });
    ton(ctx, z, t, { s, f0: 70, f1: 38, fz: 0.5, att: 0.03, halt: (o.dauer ?? 0.6) * 0.4, rel: (o.dauer ?? 0.6) * 0.6, gain: 0.22, tief: 200 });
  },
  aufriss(ctx, z, t, s, o = {}) { // die stehenden Schnitte reißen auf
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.5, f0: 7000, f1: 700, att: 0.004, rel: 0.32, gain: 0.6 });
    KLANG.treffer(ctx, z, t + 0.01 / s, s, { wucht: 0.8 });
    KLANG.schnitt(ctx, z, t, s, { hoch: 1.25 });
  },
  tropfen(ctx, z, t, s, o = {}) {
    [0, 0.17, 0.29, 0.46].forEach((d, i) => rausch(ctx, z, t + d / s, { s, typ: 'bandpass', q: 6, f0: 1100 - i * 80, f1: 600, att: 0.002, rel: 0.05, gain: 0.08 }));
  },
  laden(ctx, z, t, s, o = {}) { // Reliquie lädt sich auf: tiefes Brummen, das ansteigt und immer schneller pulsiert,
    // dazu ein hauchender Chor ohne Tonhöhe (Rauschen durch Vokal-Formanten) und spätes Gleißen. Kein Akkord, keine Melodie.
    // ruhig: Zauber laden (Rückmeldung 09.12.: klang wie die Ulti) – leiser Hintergrund, dunkler, ohne Verzerrung und Gleißen
    const D = o.dauer ?? 0.6, d = D / s, p = Math.sqrt(s), ende = t + d, gs = o.gain ?? 0.35, ruhig = !!o.ruhig;
    const aus = ctx.createGain(); aus.connect(o.pan !== undefined ? panner(ctx, o.pan, z) : z);
    aus.gain.setValueAtTime(0.0001, t); aus.gain.exponentialRampToValueAtTime(0.5 * gs, t + d * 0.35); aus.gain.exponentialRampToValueAtTime(gs, ende - 0.015);
    aus.gain.linearRampToValueAtTime(0.0001, ende + 0.025);
    const puls = ctx.createGain(); puls.gain.value = 0.6; puls.connect(aus);
    const lfo = ctx.createOscillator(); lfo.frequency.setValueAtTime(4.5 * p, t); lfo.frequency.exponentialRampToValueAtTime(24 * p, ende);
    const lg = ctx.createGain(); lg.gain.value = 0.4; lfo.connect(lg).connect(puls.gain); lfo.start(t); lfo.stop(ende + 0.1);
    // Brummen: verstimmte Sägezähne, Tonhöhe gleitet nach oben, Tiefpass mit Resonanz öffnet sich (wie ein „uuu-aaa“)
    const tp = ctx.createBiquadFilter(); tp.type = 'lowpass'; tp.Q.value = ruhig ? 1.5 : 6;
    tp.frequency.setValueAtTime(170 * p, t); tp.frequency.exponentialRampToValueAtTime((ruhig ? 480 : 1500) * p, ende);
    if (ruhig) tp.connect(puls);
    else { const pre = ctx.createGain(); pre.gain.value = 0.9; const w = ctx.createWaveShaper(); w.curve = verzerrKurve(); tp.connect(pre).connect(w).connect(puls); }
    for (const [f, a] of [[61, 0.16], [61.7, 0.16], [122.6, 0.07]]) {
      const os = ctx.createOscillator(); os.type = 'sawtooth';
      os.frequency.setValueAtTime(f * p, t); os.frequency.exponentialRampToValueAtTime(f * 1.42 * p, ende);
      const g = ctx.createGain(); g.gain.value = a; os.connect(g).connect(tp); os.start(t); os.stop(ende + 0.05);
    }
    // Hauch-Chor: Rauschen durch zwei Formanten, die von „o“ nach „a“ wandern
    const q = ctx.createBufferSource(); q.buffer = rauschen(ctx); q.loop = true;
    const hg = ctx.createGain(); hg.gain.setValueAtTime(0.0001, t); hg.gain.exponentialRampToValueAtTime(ruhig ? 0.3 : 1.0, ende); hg.connect(puls);
    for (const [f0, f1, a] of [[520, 760, 1.6], [880, 1180, 1.1], [2500, 2800, 0.4]]) {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 9;
      bp.frequency.setValueAtTime(f0 * p, t); bp.frequency.exponentialRampToValueAtTime(f1 * p, ende);
      const g = ctx.createGain(); g.gain.value = a; q.connect(bp).connect(g).connect(hg);
    }
    q.start(t, 0.37); q.stop(ende + 0.05);
    // spätes Gleißen: helles Rauschen, das erst in der zweiten Hälfte aufsteigt
    if (!ruhig) rausch(ctx, z, t + d * 0.45, { s, typ: 'highpass', q: 0.6, f0: 4500, f1: 9500, att: D * 0.55, rel: 0.04, gain: 0.2 * gs, pan: o.pan });
  },
  druck(ctx, z, t, s, o = {}) { // Überdruck entlädt sich: dumpfer Stoß und Luftschwall
    ton(ctx, z, t, { s, f0: 72, f1: 34, fz: 0.3, att: 0.006, rel: 0.5, gain: 0.6, verzerr: true, drive: 0.6 });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.7, f0: 1800, f1: 300, att: 0.01, rel: 0.45, gain: 0.4 });
  },
  schritt(ctx, z, t, s, o = {}) { // Fuß auf Erde und Kies
    ton(ctx, z, t, { s, f0: 90, f1: 50, att: 0.004, rel: 0.12, gain: 0.22 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 0.9, f0: 900, att: 0.003, rel: 0.09, gain: 0.16 });
  },
  pochen(ctx, z, t, s, o = {}) { // Herzschlag in der Stille
    ton(ctx, z, t, { s, f0: 58, f1: 42, att: 0.01, rel: 0.16, gain: 0.32 });
    ton(ctx, z, t + 0.2 / s, { s, f0: 52, f1: 40, att: 0.01, rel: 0.14, gain: 0.2 });
  },
};

// Zauber-Töne (Zauber-Ansicht)
export const ZKLANG = {
  blitz(ctx, z, t, s, o = {}) { // Blitz: harter Knall, Knistern, kurzes Grollen
    rausch(ctx, z, t, { s, typ: 'highpass', q: 0.7, f0: 2600, f1: 700, att: 0.001, rel: 0.11, gain: 0.8, verzerr: true, pan: o.pan ?? 0 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.1, f0: 1400, f1: 400, att: 0.002, rel: 0.2, gain: 0.45, pan: o.pan ?? 0 });
    KLANG.knistern(ctx, z, t + 0.01 / s, s, { n: 12, dauer: 0.3, f: 1.5, saat: o.saat ?? 2 });
    rausch(ctx, z, t + 0.06 / s, { s, typ: 'lowpass', q: 0.8, f0: 240, f1: 60, att: 0.03, halt: 0.08, rel: 0.9, gain: 0.45, rate: 0.5 });
  },
  sog(ctx, z, t, s, o = {}) { // Schlund saugt: tiefes Heulen, das steigt und wirbelt
    const d = o.dauer ?? 2.2;
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 3, f0: 180, f1: 820, att: d * 0.85, rel: 0.15, gain: 0.32, rate: 0.6 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 9, f0: 420, f1: 1500, att: d * 0.9, rel: 0.1, gain: 0.12 });
    ton(ctx, z, t, { s, typ: 'sawtooth', f0: 41, f1: 62, fz: d, att: d * 0.7, halt: d * 0.2, rel: 0.12, gain: 0.2, tief: 260, am: 7 });
  },
  zu(ctx, z, t, s) { // Zusammenfallen: Ton stürzt ab, Luft wird weggerissen
    ton(ctx, z, t, { s, f0: 260, f1: 38, fz: 0.2, att: 0.01, rel: 0.22, gain: 0.35, verzerr: true, drive: 0.5 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.2, f0: 3000, f1: 300, att: 0.005, rel: 0.2, gain: 0.25 });
  },
  platsch(ctx, z, t, s, o = {}) { // Wasser schlägt auf: dumpfer Schlag, Schwall, Tropfen prasseln nach (gross = Flutkugel, Säule)
    const g = o.gain ?? 0.4, k = o.gross ? 1.6 : 1, sa = o.saat ?? 2;
    ton(ctx, z, t, { s, f0: 95 / k, f1: 42, fz: 0.12, att: 0.003, rel: 0.22 * k, gain: g * 0.8, tief: 400 });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 1.2, f0: 2400, f1: 380, att: 0.004, rel: 0.28 * k, gain: g, pan: o.pan });
    rausch(ctx, z, t + 0.02 / s, { s, typ: 'bandpass', q: 0.8, f0: 1800, f1: 900, att: 0.03, rel: 0.5 * k, gain: g * 0.45, pan: o.pan });
    const n = Math.round(10 * k);
    for (let i = 0; i < n; i++) { const h = Math.sin(i * 41.7 + sa * 9.1) * 43758.5, r = h - Math.floor(h); rausch(ctx, z, t + (0.08 + 0.5 * k * Math.pow(i / n, 1.4)) / s, { s, typ: 'bandpass', q: 6, f0: 1600 + 2600 * r, att: 0.002, rel: 0.035, gain: g * 0.22 * (1 - i / n * 0.6), pan: (r - 0.5) * 0.8 }); }
  },
  woge(ctx, z, t, s, o = {}) { // Welle rollt: Rauschen schwillt an und bricht, Gischt zischt oben drüber
    const d = o.dauer ?? 1.0, g = o.gain ?? 0.35;
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.9, f0: 260, f1: 1600, f2: 420, fz: d * 0.45, att: d * 0.4, halt: d * 0.1, rel: d * 0.6, gain: g, rate: 0.7, pan: o.pan });
    rausch(ctx, z, t + d * 0.3 / s, { s, typ: 'bandpass', q: 0.7, f0: 2200, f1: 5200, att: d * 0.25, rel: d * 0.55, gain: g * 0.4, pan: o.pan });
    rausch(ctx, z, t + d * 0.38 / s, { s, typ: 'lowpass', q: 0.7, f0: 180, f1: 70, att: 0.02, rel: d * 0.5, gain: g * 0.6, rate: 0.5 });
  },
  gurgeln(ctx, z, t, s, o = {}) { // Strudel zieht: tiefes Wirbeln, Luft wird gurgelnd nach unten gezogen (Rauschen, keine Töne)
    const d = o.dauer ?? 1.6, g = (o.gain ?? 0.3) * 1.8, n = Math.round(d * 9);
    const am = ctx.createGain(); am.gain.value = 0.55; const lfo = ctx.createOscillator(); lfo.frequency.setValueAtTime(3, t); lfo.frequency.linearRampToValueAtTime(7, t + d / s);
    const lg = ctx.createGain(); lg.gain.value = 0.45; lfo.connect(lg).connect(am.gain); lfo.start(t); lfo.stop(t + d / s + 0.4); am.connect(o.pan !== undefined ? panner(ctx, o.pan, z) : z);
    rausch(ctx, am, t, { s, typ: 'lowpass', q: 1.4, f0: 220, f1: 520, att: d * 0.5, halt: d * 0.2, rel: d * 0.4, gain: g, rate: 0.6 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 3, f0: 500, f1: 1300, att: d * 0.6, rel: d * 0.4, gain: g * 0.3, pan: o.pan });
    for (let i = 0; i < n; i++) { const h = Math.sin(i * 63.1 + (o.saat ?? 4) * 5.3) * 43758.5, r = h - Math.floor(h); rausch(ctx, z, t + (i / n) * d / s, { s, typ: 'bandpass', q: 12, f0: 260 + 380 * r, f1: 520 + 600 * r, fz: 0.06, att: 0.006, rel: 0.07, gain: g * 0.35, pan: (r - 0.5) * 0.5 }); }
  },
  blubb(ctx, z, t, s, o = {}) { // Gift platzt: nasser Schmatz (tief, kurz) und kurzes Zischen
    const g = o.gain ?? 0.3;
    ton(ctx, z, t, { s, f0: 140, f1: 420, fz: 0.05, att: 0.003, rel: 0.09, gain: g * 0.7, pan: o.pan });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 2, f0: 1400, f1: 300, att: 0.004, rel: 0.18, gain: g, pan: o.pan });
    rausch(ctx, z, t + 0.04 / s, { s, typ: 'highpass', q: 0.6, f0: 3500, f1: 6000, att: 0.02, rel: 0.25, gain: g * 0.35, pan: o.pan });
  },
  brodeln(ctx, z, t, s, o = {}) { // Gift lädt: Blasen steigen und platzen immer schneller, darunter Zischen
    const d = o.dauer ?? 1.2, g = o.gain ?? 0.2, n = Math.round(d * 16);
    for (let i = 0; i < n; i++) {
      const h = Math.sin(i * 57.3 + (o.saat ?? 3) * 7.7) * 43758.5, r = h - Math.floor(h), u = Math.pow(i / n, 0.75);
      // Blase: tiefer, sehr kurzer Schmatz unter 500 Hz (kein Ton, der stehen bleibt) und ein Spritzer Rauschen beim Platzen
      const tt = t + u * d / s, f = 100 + 140 * r + 60 * u;
      ton(ctx, z, tt, { s, f0: f, f1: f * 1.5, fz: 0.03, att: 0.004, rel: 0.035, gain: g * (0.5 + 0.5 * u) * (0.6 + 0.4 * r), pan: (r - 0.5) * 0.6 });
      rausch(ctx, z, tt + 0.015 / s, { s, typ: 'bandpass', q: 2.5, f0: 900 + 900 * r, att: 0.002, rel: 0.035, gain: g * (0.15 + 0.3 * u), pan: (r - 0.5) * 0.6 });
    }
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 0.9, f0: 2200, f1: 4800, att: d * 0.8, rel: 0.2, gain: g * 0.35, pan: o.pan });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.7, f0: 140, f1: 320, att: d * 0.7, rel: 0.3, gain: g * 0.6, rate: 0.5 });
  },
  // Rückmeldung 10.12.: Feuer und Blitz laden wie das Gift (viele kleine Ereignisse, die dichter werden, kein stehender Ton wie die Ulti)
  glimmen(ctx, z, t, s, o = {}) { // Feuer lädt: Glut knackt immer dichter, Flammen schlagen dumpf auf, Rauschen schwillt an
    const d = o.dauer ?? 1.2, g = o.gain ?? 0.2, n = Math.round(d * 18);
    for (let i = 0; i < n; i++) {
      const h = Math.sin(i * 63.1 + (o.saat ?? 4) * 5.3) * 43758.5, r = h - Math.floor(h), u = Math.pow(i / n, 0.75), tt = t + u * d / s;
      rausch(ctx, z, tt, { s, typ: 'bandpass', q: 3, f0: 1600 + 2600 * r, att: 0.001, rel: 0.018 + 0.012 * r, gain: g * (0.35 + 0.5 * u) * (0.6 + 0.4 * r), pan: (r - 0.5) * 0.7 });
      if (i % 3 === 0) rausch(ctx, z, tt, { s, typ: 'lowpass', q: 1.2, f0: 420 + 200 * r, f1: 160, att: 0.006, rel: 0.07, gain: g * (0.3 + 0.5 * u), pan: (r - 0.5) * 0.4 });
    }
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.6, f0: 260, f1: 700, att: d * 0.8, rel: 0.2, gain: g * 0.7, rate: 0.55, pan: o.pan });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 0.8, f0: 1800, f1: 3600, att: d * 0.85, rel: 0.15, gain: g * 0.22, pan: o.pan });
  },
  surren(ctx, z, t, s, o = {}) { // Blitz lädt: statisches Knistern immer dichter, kleine Funken springen über, die Luft lädt sich auf
    const d = o.dauer ?? 1.2, g = o.gain ?? 0.2, n = Math.round(d * 26);
    for (let i = 0; i < n; i++) {
      const h = Math.sin(i * 47.9 + (o.saat ?? 8) * 9.1) * 43758.5, r = h - Math.floor(h), u = Math.pow(i / n, 0.7), tt = t + u * d / s;
      rausch(ctx, z, tt, { s, typ: 'highpass', q: 0.7, f0: 3000 + 3500 * r, att: 0.0005, rel: 0.006 + 0.008 * r, gain: g * (0.4 + 0.6 * u) * (0.5 + 0.5 * r), pan: (r - 0.5) * 0.8 });
      if (i % 4 === 0) rausch(ctx, z, tt, { s, typ: 'bandpass', q: 5, f0: 900 + 700 * r, f1: 2400, att: 0.001, rel: 0.03, gain: g * 0.35 * (0.4 + 0.6 * u), verzerr: true, pan: (r - 0.5) * 0.5 });
    }
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.2, f0: 1200, f1: 3800, att: d * 0.85, rel: 0.1, gain: g * 0.3, rate: 1.3, pan: o.pan });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.8, f0: 120, f1: 260, att: d * 0.8, rel: 0.2, gain: g * 0.5, rate: 0.5, pan: o.pan });
  },
  // Gasbombe platzt, passend zum Gift-Laden (brodeln rückwärts): großer nasser Schmatz mit Druck, Blasen platzen immer
  // seltener nach, das Zischen legt sich
  giftplatzen(ctx, z, t, s, o = {}) {
    const g = o.gain ?? 0.5, d = o.dauer ?? 1.1, n = Math.round(d * 18);
    ton(ctx, z, t, { s, f0: 70, f1: 210, fz: 0.07, att: 0.004, rel: 0.22, gain: g * 0.9, tief: 500, pan: o.pan });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 1.6, f0: 1600, f1: 220, att: 0.004, rel: 0.4, gain: g * 0.9, pan: o.pan });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.7, f0: 160, f1: 70, att: 0.01, rel: 0.6, gain: g * 0.8, rate: 0.5, pan: o.pan });
    for (let i = 0; i < n; i++) {
      const h = Math.sin(i * 57.3 + (o.saat ?? 3) * 7.7) * 43758.5, r = h - Math.floor(h), u = Math.pow(i / n, 1.6), tt = t + 0.05 / s + u * d / s, f = 110 + 160 * r;
      ton(ctx, z, tt, { s, f0: f, f1: f * 1.5, fz: 0.03, att: 0.004, rel: 0.035, gain: g * 0.45 * (1 - u) * (0.6 + 0.4 * r), pan: (r - 0.5) * 0.7 });
      rausch(ctx, z, tt + 0.015 / s, { s, typ: 'bandpass', q: 2.5, f0: 900 + 900 * r, att: 0.002, rel: 0.035, gain: g * 0.3 * (1 - 0.7 * u), pan: (r - 0.5) * 0.7 });
    }
    rausch(ctx, z, t + 0.03 / s, { s, typ: 'bandpass', q: 0.9, f0: 4800, f1: 2200, att: 0.03, rel: d, gain: g * 0.35, pan: o.pan });
  },
  bersten(ctx, z, t, s, o = {}) { // Fels bricht, Boden reißt: trockener Riss, zweiter Riss, Knirschen, Brocken fallen
    const g = o.gain ?? 0.45, sa = o.saat ?? 5;
    rausch(ctx, z, t, { s, typ: 'highpass', q: 0.8, f0: 2400, f1: 900, att: 0.001, rel: 0.06, gain: g, verzerr: true, pan: o.pan });
    rausch(ctx, z, t + 0.035 / s, { s, typ: 'bandpass', q: 1.6, f0: 1600, f1: 500, att: 0.001, rel: 0.09, gain: g * 0.7, verzerr: true, pan: o.pan });
    rausch(ctx, z, t + 0.01 / s, { s, typ: 'bandpass', q: 2.2, f0: 700, f1: 260, att: 0.004, rel: 0.28, gain: g * 0.55, verzerr: true });
    ton(ctx, z, t, { s, f0: 70, f1: 32, fz: 0.25, att: 0.004, rel: 0.45, gain: g * 0.7, tief: 260 });
    KLANG.knistern(ctx, z, t + 0.02 / s, s, { n: 14, dauer: 0.5, f: 0.7, gain: g * 0.5, saat: sa });
  },
  geroell(ctx, z, t, s, o = {}) { // Kies und Erde rutschen: Rumpeln, darüber viele kleine Steine (kein Ton)
    const d = o.dauer ?? 0.8, g = o.gain ?? 0.3, n = Math.round(d * 34);
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.9, f0: 300, f1: 140, att: d * 0.15, halt: d * 0.4, rel: d * 0.45, gain: g * 0.8, rate: 0.55, pan: o.pan });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 0.7, f0: 1400, f1: 700, att: d * 0.2, halt: d * 0.3, rel: d * 0.5, gain: g * 0.25, pan: o.pan });
    for (let i = 0; i < n; i++) { const h = Math.sin(i * 33.7 + (o.saat ?? 2) * 11.3) * 43758.5, r = h - Math.floor(h); rausch(ctx, z, t + (i / n) * d * (0.6 + 0.4 * r) / s, { s, typ: 'bandpass', q: 4, f0: 900 + 3400 * r, att: 0.001, rel: 0.012 + 0.015 * r, gain: g * 0.3 * (0.5 + r * 0.5), pan: (r - 0.5) * 1.0 }); }
  },
  grollen(ctx, z, t, s, o = {}) { // Erde lädt: tiefes Grollen schwillt an, Kies rieselt immer dichter
    const d = o.dauer ?? 2, g = o.gain ?? 0.2, n = Math.round(d * 22);
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 1.1, f0: 70, f1: 190, att: d * 0.85, rel: 0.25, gain: g * 1.6, rate: 0.45 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.5, f0: 240, f1: 520, att: d * 0.9, rel: 0.2, gain: g * 0.5, rate: 0.6 });
    for (let i = 0; i < n; i++) { const h = Math.sin(i * 71.3 + (o.saat ?? 6) * 3.7) * 43758.5, r = h - Math.floor(h), u = Math.sqrt(i / n); rausch(ctx, z, t + u * d / s, { s, typ: 'bandpass', q: 4, f0: 1300 + 2800 * r, att: 0.001, rel: 0.014, gain: g * 0.45 * u, pan: (r - 0.5) * 0.9 }); }
  },
  // Krieger-Hiebe (klingenbild.js): Bass mit Oberton (angezerrt, damit kleine Lautsprecher ihn tragen), Luft als Rauschen,
  // Glut als Knistern. Keine Klingen-Teiltöne, kein steigender Ton.
  sichel(ctx, z, t, s, o = {}) { // Rundschlag: Rauch-Sichel walzt von links nach rechts, tiefer Schlag, Glut knistert nach
    const st = Math.min(1.6, o.st ?? 1), g = 0.45 + 0.25 * st;
    const zug = ctx.createStereoPanner(); zug.connect(z);
    zug.pan.setValueAtTime(-0.6, t); zug.pan.linearRampToValueAtTime(0.6, t + 0.22 / s);
    rausch(ctx, zug, t, { s, typ: 'bandpass', q: 0.9, f0: 160, f1: 620, f2: 200, fz: 0.1, att: 0.05, rel: 0.38, gain: g * 0.9 });
    rausch(ctx, zug, t, { s, typ: 'lowpass', q: 0.7, f0: 260, f1: 90, att: 0.03, halt: 0.05, rel: 0.55, gain: g * 0.8, rate: 0.5 });
    ton(ctx, z, t + 0.02 / s, { s, f0: 120, f1: 36, fz: 0.32, att: 0.006, rel: 0.6, gain: g * 0.95, tief: 420, verzerr: true, drive: 0.9 });
    ton(ctx, z, t + 0.02 / s, { s, f0: 62, f1: 30, fz: 0.4, att: 0.01, rel: 0.75, gain: g * 0.7 });
    rausch(ctx, z, t, { s, typ: 'highpass', q: 0.7, f0: 1800, f1: 900, att: 0.002, rel: 0.07, gain: 0.22 * st, verzerr: true });
    KLANG.knistern(ctx, z, t + 0.12 / s, s, { n: 9, dauer: 0.5, f: 0.75, gain: 0.1, saat: 4 });
  },
  sturm(ctx, z, t, s, o = {}) { // Sturmschritt: dumpfer Antritt, Luft reißt mit, Aufsetzen
    const d = o.dauer ?? 0.24;
    ton(ctx, z, t, { s, f0: 95, f1: 38, fz: 0.25, att: 0.004, rel: 0.4, gain: 0.75, tief: 380, verzerr: true, drive: 0.8 });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.8, f0: 140, f1: 520, f2: 160, fz: d * 0.6, att: d * 0.5, halt: d * 0.3, rel: 0.4, gain: 0.65, rate: 0.6 });
    rausch(ctx, z, t + d * 0.3 / s, { s, typ: 'bandpass', q: 1.1, f0: 380, f1: 1100, f2: 300, fz: d * 0.5, att: d * 0.4, rel: 0.3, gain: 0.3 });
    ton(ctx, z, t + d / s, { s, f0: 70, f1: 34, fz: 0.2, att: 0.006, rel: 0.35, gain: 0.45, tief: 300, verzerr: true, drive: 0.6 });
  },
  welle(ctx, z, t, s, o = {}) { // Klingenwelle: Aufschlag mit tiefem Druck, der Bogen walzt davon, Grollen, Aufprall nach flug s
    ton(ctx, z, t, { s, f0: 110, f1: 28, fz: 0.6, att: 0.005, rel: 1.3, gain: 0.72, tief: 380, verzerr: true, drive: 1.4 });
    ton(ctx, z, t, { s, f0: 55, f1: 26, fz: 0.9, att: 0.01, halt: 0.1, rel: 1.4, gain: 0.6 });
    rausch(ctx, z, t, { s, typ: 'highpass', q: 0.7, f0: 2200, f1: 700, att: 0.002, rel: 0.12, gain: 0.4, verzerr: true });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 0.8, f0: 140, f1: 700, f2: 180, fz: 0.25, att: 0.05, halt: 0.15, rel: 0.7, gain: 0.7 });
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 0.9, f0: 220, f1: 60, att: 0.02, halt: 0.25, rel: 1.6, gain: 0.65, rate: 0.5 });
    KLANG.knistern(ctx, z, t + 0.15 / s, s, { n: 16, dauer: 1.0, f: 0.7, gain: 0.12, saat: 7 });
    const f = (o.flug ?? 0.4) / s;
    ton(ctx, z, t + f, { s, f0: 80, f1: 32, fz: 0.3, att: 0.005, rel: 0.6, gain: 0.5, tief: 320, verzerr: true, drive: 0.7 });
    rausch(ctx, z, t + f, { s, typ: 'lowpass', q: 0.7, f0: 1400, f1: 250, att: 0.008, rel: 0.5, gain: 0.32 });
  },
  aufladen(ctx, z, t, s, o = {}) { // Krieger lädt im Einfrieren: Grollen schwillt an, Puls im Bauch, Glut knistert dichter
    const d = o.dauer ?? 1.1, g = o.gain ?? 0.5;
    rausch(ctx, z, t, { s, typ: 'lowpass', q: 1.0, f0: 60, f1: 210, att: d * 0.9, rel: 0.2, gain: g * 1.4, rate: 0.45 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.2, f0: 200, f1: 600, att: d * 0.85, rel: 0.15, gain: g * 0.4, rate: 0.6 });
    ton(ctx, z, t, { s, typ: 'sawtooth', f0: 46, att: d * 0.7, halt: d * 0.2, rel: 0.2, gain: g * 0.5, am: 7, tief: 180 });
    KLANG.knistern(ctx, z, t + d * 0.3 / s, s, { n: 14, dauer: d * 0.7, f: 0.8, gain: g * 0.22, saat: 9 });
  },
  oeffnen(ctx, z, t, s) { // Schlund reißt auf: tiefer Schlag, hoher Riss
    ton(ctx, z, t, { s, f0: 62, f1: 40, fz: 0.4, att: 0.01, rel: 0.7, gain: 0.45 });
    rausch(ctx, z, t, { s, typ: 'bandpass', q: 1.5, f0: 6000, f1: 900, att: 0.004, rel: 0.35, gain: 0.3 });

  },
};

// Nachtwind als Grund (läuft immer leise)
export const WIND = 0.05;
export function wind(ctx, z, t, dauer) {
  const q = ctx.createBufferSource(); q.buffer = rauschen(ctx); q.loop = true; q.playbackRate.value = 0.6;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.value = 420;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11; const lg = ctx.createGain(); lg.gain.value = 180;
  lfo.connect(lg).connect(f.frequency);
  const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.linearRampToValueAtTime(WIND, t + 1.5);
  q.connect(f).connect(g).connect(z);
  q.start(t); lfo.start(t);
  if (dauer) { q.stop(t + dauer); lfo.stop(t + dauer); }
  return { stopp: () => { try { q.stop(); lfo.stop(); } catch (e) { } }, g };
}

// Hauptkette: Mischung → Ausgang, wie js/klang.js (stark) ab n0.73: linear, nur ein Sicherheits-Begrenzer für viele Töne auf einmal.
// Bis n0.72 Kompressor + ×2,4 + Begrenzer: gemessen +20 dB Kleinsignal, alles gleich laut, Ausklang hochgezogen (10.12.).
// EIN: gebaute Töne behalten ihren Abstand zu den Datei-Tönen (gemessen 10.12., Mittel aller gebauten Töne).
const EIN = 0.9;
// Je gebautem Ton ein Ausgleich, damit er in der linearen Kette im gleichen Abstand zu den Datei-Tönen bleibt wie vorher
// (gemessen 10.12. im Spiel: alt − 5,6 dB wie die Treffer-Dateien; leise Töne bekamen in der alten Kette am meisten dazu)
export const ZPEGEL = { rumpeln: 2.48, druck: 1.3, platsch: 1.64, wusch: 2.4, blitz: 1.4, fels: 1.38, woge: 2.37, blubb: 2.45, bersten: 1.26,
  treffer: 0.8, feuer: 2.45, puff: 2.45, geroell: 2.45, knistern: 2.48, knurren: 2.45, gurgeln: 2.48, aufladen: 2.37, pochen: 2.37, grollen: 2.48,
  brodeln: 2.48, zisch: 2.45, surren: 2.45, laden: 2.45, aufriss: 0.8, welle: 0.71, sturm: 1.4, sichel: 1.06, schnitt: 1.48, oeffnen: 1.66,
  glimmen: 2.48, giftplatzen: 1.72 };
const GRENZE_AUSGLEICH = Math.pow(10, -0.6 * (1.5 - 1.5 / 20) / 20);   // Chromes automatische Nachverstärkung des Begrenzers
export function kette(ctx) {
  const ein = ctx.createGain(); ein.gain.value = EIN;
  const k = ctx.createDynamicsCompressor(); k.threshold.value = 0; k.knee.value = 0; k.ratio.value = 1; k.attack.value = 0.003; k.release.value = 0.25;
  const aus = ctx.createGain(); aus.gain.value = 1;
  const grenze = ctx.createDynamicsCompressor(); grenze.threshold.value = -1.5; grenze.knee.value = 0; grenze.ratio.value = 20; grenze.attack.value = 0.001; grenze.release.value = 0.12;
  const ende = ctx.createGain(); ende.gain.value = GRENZE_AUSGLEICH;
  ein.connect(k).connect(aus).connect(grenze).connect(ende).connect(ctx.destination);
  // Raumhall: kurzer, dunkler Nachhall wie auf freiem Feld zwischen Mauern (Impulsantwort selbst erzeugt)
  const hall = ctx.createConvolver(); hall.buffer = hallAntwort(ctx);
  const vor = ctx.createDelay(0.1); vor.delayTime.value = 0.018;
  const nass = ctx.createGain(); nass.gain.value = 0.2;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 160;
  ein.connect(hp).connect(vor).connect(hall).connect(nass).connect(k);
  return { ein, aus };
}
function hallAntwort(ctx) {
  const sr = ctx.sampleRate, n = Math.floor(sr * 1.35), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let x = 0x9e3779b9 ^ (c * 0x85ebca6b), lp = 0;
    for (let i = 0; i < n; i++) {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      const r = ((x >>> 0) / 4294967296) * 2 - 1, tt = i / sr;
      const a = 0.25 + 0.7 * Math.min(1, tt / 0.6);          // wird mit der Zeit dunkler
      lp += (r - lp) * (1 - a);
      d[i] = lp * Math.exp(-tt / 0.3) * (1 + (1 - a) * 0.5);
    }
    // frühe Rückwürfe
    [[0.011, 0.55], [0.019, 0.4], [0.031, 0.3], [0.043, 0.22], [0.061, 0.15]].forEach(([tt, g], i) => { const j = Math.floor((tt + c * 0.0023 * (i + 1)) * sr); if (j < n) d[j] += g * (i % 2 ? -1 : 1); });
  }
  return b;
}

// WAV (16 Bit, Stereo) aus einem AudioBuffer
export function wav(buf) {
  const n = buf.length, ch = buf.numberOfChannels, sr = buf.sampleRate;
  const dv = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true); dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * ch * 2, true);
  const d = []; for (let c = 0; c < ch; c++) d.push(buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, d[c][i])); dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Uint8Array(dv.buffer);
}
