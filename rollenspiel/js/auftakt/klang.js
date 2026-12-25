// Töne für den ersten Einstieg: dieselben Dateien und derselbe Haupt-Regler wie im Spiel (kampf/toene_datei.js, klang.js), dazu zwei gebaute
// Töne, die es als Datei nicht gibt: Herzschlag und ein tiefes Grollen. Keine Musik, keine Töne beim Klicken.
import { ausgang } from '../../../js/klang.js?v=n0.130';

let datei = null;
const modul = () => datei ||= import('../kampf/toene_datei.js?v=n0.130').catch(e => { console.warn('Auftakt: Töne nicht da', e); return null; });

// Beim ersten Tippen rufen: Browser geben den Ton erst nach einer Berührung frei
export async function wecken(namen = []) {
  try { const [t] = await Promise.all([import('../ton_einstellung.js?v=n0.130'), modul()]); t.tonAnwenden(); } catch (e) { /* ohne Einstellung weiter */ }
  ausgang(); (await modul())?.vorab(namen);
}
// Schon in der Berührung selbst (Safari verlangt es ohne Umweg)
export const antippen = () => { try { ausgang(); } catch (e) { /* ohne Ton */ } };
export const vorab = namen => modul().then(m => m?.vorab(namen));

export function ton(name, o = {}) {
  if (name === 'herz') return herz(o); if (name === 'grollen') return grollen(o);
  modul().then(m => m?.spiele(name, o));
}
function huelle(a, spitze, an, dauer, ab) { const g = a.ac.createGain(); g.gain.setValueAtTime(0.0001, ab); g.gain.linearRampToValueAtTime(spitze, ab + an); g.gain.exponentialRampToValueAtTime(0.0001, ab + dauer); g.connect(a.haupt); return g; }
// zwei dumpfe Schläge, mit Oberton, damit man sie auch auf kleinen Lautsprechern hört
function herz({ kraft = 1 } = {}) {
  const a = ausgang(); if (!a?.hoerbar) return;
  for (const [nach, st] of [[0, 1], [0.17, 0.62]]) for (const [f0, f1, p, d] of [[92, 46, 0.55, 0.20], [184, 96, 0.20, 0.10]]) {
    const t = a.ac.currentTime + nach, o = a.ac.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
    o.connect(huelle(a, p * st * kraft, 0.008, d, t)); o.start(t); o.stop(t + d + 0.05);
  }
}
let rausch = null;
function grollen({ pegel = 1, dauer = 4, hoch = 170 } = {}) {
  const a = ausgang(); if (!a?.hoerbar) return; const { ac } = a, t = ac.currentTime;
  if (!rausch) { rausch = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = rausch.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.985 + (Math.random() * 2 - 1) * 0.12; d[i] = l; } }
  const q = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); q.buffer = rausch; q.loop = true; f.type = 'lowpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(60, t); f.frequency.linearRampToValueAtTime(hoch, t + dauer * 0.55); f.frequency.linearRampToValueAtTime(70, t + dauer);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * pegel, t + dauer * 0.5); g.gain.linearRampToValueAtTime(0.0001, t + dauer);
  q.connect(f).connect(g).connect(a.haupt); q.start(t); q.stop(t + dauer + 0.05);
}
