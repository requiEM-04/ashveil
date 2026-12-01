// Kleine Töne ohne Dateien: alles wird mit der Web-Audio-API erzeugt.
// Startet erst nach dem ersten Klick (so wollen es die Browser).
let ctx = null, laut = 0.5, umgebungStufe = 0, wind = null, knistern = null;

function audio() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function ton(freq, dauer, typ = 'sine', staerke = 1, ziel = null, verz = 0) {
  if (!laut) return;
  const c = audio();
  if (!c) return;
  const t = c.currentTime + verz, o = c.createOscillator(), g = c.createGain();
  o.type = typ; o.frequency.setValueAtTime(freq, t);
  if (ziel) o.frequency.exponentialRampToValueAtTime(ziel, t + dauer);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.18 * laut * staerke, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dauer + 0.05);
}

let rauschPuffer = null;
function rauschen(dauer, frequenz, staerke = 1, art = 'bandpass', verz = 0) {
  if (!laut) return;
  const c = audio();
  if (!c) return;
  if (!rauschPuffer) {
    rauschPuffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = rauschPuffer.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + verz, q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  q.buffer = rauschPuffer; f.type = art; f.frequency.value = frequenz; f.Q.value = 0.8;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25 * laut * staerke, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  q.connect(f).connect(g).connect(c.destination);
  q.start(t, Math.random()); q.stop(t + dauer + 0.05);
}

export const sfx = {
  klick: () => ton(720, 0.06, 'triangle', 0.35),
  waehlen: () => ton(520, 0.08, 'triangle', 0.35, 640),
  bauen: () => { rauschen(0.12, 900, 0.6); ton(180, 0.16, 'triangle', 0.7, 140); ton(260, 0.12, 'triangle', 0.4, null, 0.08); },
  ausbauen: () => { ton(392, 0.12, 'triangle', 0.5); ton(523, 0.16, 'triangle', 0.5, null, 0.08); },
  abriss: () => { rauschen(0.3, 300, 0.9, 'lowpass'); ton(110, 0.25, 'triangle', 0.6, 70); },
  erkunden: () => { rauschen(0.55, 1400, 0.7); ton(660, 0.4, 'sine', 0.25, 990); },
  muenzen: () => { ton(1320, 0.09, 'sine', 0.4); ton(1760, 0.14, 'sine', 0.35, null, 0.07); },
  erfolg: () => { [523, 659, 784, 1047].forEach((f, k) => ton(f, 0.22, 'triangle', 0.45, null, k * 0.09)); },
  fehler: () => ton(150, 0.14, 'square', 0.18, 120),
};

export function lautstaerke(v) { laut = v; }

// Umgebung: leiser Wind und ein knisterndes Feuer
export function umgebung(stufe) {
  umgebungStufe = stufe;
  if (!stufe) { if (wind) { wind.g.gain.value = 0; } clearInterval(knistern); knistern = null; return; }
  const c = audio();
  if (!c) return;
  if (!wind) {
    const len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let k = 0; k < len; k++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[k] = last * 3.5; }
    const q = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    q.buffer = buf; q.loop = true; f.type = 'lowpass'; f.frequency.value = 520;
    q.connect(f).connect(g).connect(c.destination); q.start();
    wind = { q, g };
  }
  wind.g.gain.value = 0.05 * stufe;
  if (!knistern) knistern = setInterval(() => { if (umgebungStufe && Math.random() < 0.55) rauschen(0.03 + Math.random() * 0.05, 2500 + Math.random() * 2500, 0.25 * umgebungStufe, 'highpass'); }, 140);
}
// Beim Wechsel des Tabs alles stumm
document.addEventListener('visibilitychange', () => { if (ctx) { if (document.hidden) ctx.suspend(); else if (laut || umgebungStufe) ctx.resume(); } });
