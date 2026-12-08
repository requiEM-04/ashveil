// Effekt-Töne aus Dateien (rollenspiel/ton/): freie CC0-Schichten mit eigenem Bass-Unterbau, gemischt im Sound-Thread.
// Einmal beim Start laden (fetch + decodeAudioData), abspielen über den Haupt-Regler aus klang.js (gleiche Lautstärke,
// Aus-Schalter, Begrenzer). Solange eine Datei fehlt oder nicht geladen ist, gibt spiele() false zurück: dann spielt
// der Aufrufer den alten Synth-Ton. Keine Musik, keine Töne bei Klicks auf Knöpfe.
import { ausgang } from '../../../js/klang.js?v=n0.21';

const PFAD = new URL('../../ton/', import.meta.url).href;
// name: [Dateistamm, Varianten, Pegel]
const LISTE = {
  schritt_stein: ['a1_schritt_stein', 3, 0.3], schritt_erde: ['a2_schritt_erde', 3, 0.3],
  absprung: ['a7_absprung', 2, 0.4], landung_weich: ['a8_landung_weich', 3, 0.55], landung_hart: ['a9_landung_hart', 3, 0.85],
  wusch: ['b1_wusch_leicht', 3, 0.6], treffer_klinge: ['b4_treffer_klinge', 3, 1], treffer_stumpf: ['b5_treffer_stumpf', 3, 1],
  treffer_puppe: ['b6_treffer_puppe', 3, 0.8], block: ['b8_block', 3, 0.9], hammer_boden: ['b9_hammer_boden', 3, 1],
  einschlag_holz: ['c8_einschlag_holz', 2, 0.7], einschlag_stein: ['c9_einschlag_stein', 2, 0.7], buch_auf: ['d1_buch_auf', 1, 0.5],
  feuer_wurf: ['d4_feuer_wurf', 2, 0.8], feuer_flug: ['d5_feuer_flug', 1, 0.4], feuer_einschlag: ['d6_feuer_einschlag', 2, 1],
  held_getroffen: ['e1_held_getroffen', 3, 0.9], koerper_faellt: ['e2_koerper_faellt', 3, 0.85], feuer_knistern: ['j1_feuer_knistern', 1, 0.4],
  spannen_hahn: ['j16_spannen_hahn', 2, 0.6],
};
const PUFFER = new Map();   // name → [AudioBuffer]
const letzte = new Map();   // name → zuletzt gespielte Variante (nie zweimal hintereinander dieselbe)
const zuletzt = new Map();  // name → Zeit des letzten Starts (für abstand)
let laedt = null;

// Ohr für den Abstand: ferne Töne leiser (Kamera, setzt start.js)
export const ohr = { kamera: null };

export function laden() {
  if (laedt) return laedt;
  const a = ausgang(); if (!a) return (laedt = Promise.resolve());
  const ogg = !!document.createElement('audio').canPlayType?.('audio/ogg; codecs="vorbis"');
  const eins = async datei => {
    try {
      const r = await fetch(PFAD + datei + (ogg ? '.ogg' : '.mp3'));
      if (!r.ok) return null;
      return await a.ac.decodeAudioData(await r.arrayBuffer());
    } catch (e) { return null; }
  };
  laedt = Promise.all(Object.entries(LISTE).map(async ([name, [stamm, n]]) => {
    const l = (await Promise.all(Array.from({ length: n }, (_, i) => eins(`${stamm}_${i + 1}`)))).filter(Boolean);
    if (l.length) PUFFER.set(name, l);
  }));
  return laedt;
}

// Spielt eine zufällige Variante. o: pegel (× Startwert), tief (Halbtöne tiefer), tempo (Zeitlupe: tiefer und länger),
// nach (s Verzögerung), p (Ort für den Abstand zur Kamera), abstand (s, frühestens wieder). Rückgabe false = kein Ton aus Datei (Rückfall nutzen).
export function spiele(name, { pegel = 1, tief = 0, tempo = 1, nach = 0, p = null, abstand = 0 } = {}) {
  const l = PUFFER.get(name); if (!l) return false;
  const a = ausgang(); if (!a) return false;
  if (abstand > 0) { const z = zuletzt.get(name) ?? -1e9; if (a.ac.currentTime - z < abstand) return true; zuletzt.set(name, a.ac.currentTime); }
  if (!a.hoerbar) return true;   // stumm geschaltet oder noch nicht freigegeben: nichts nachholen
  let g = LISTE[name][2] * pegel;
  if (p && ohr.kamera) { const d = p.distanceTo(ohr.kamera.position); g *= Math.max(0, Math.min(1, 1.15 - d / 60)); }
  if (g < 0.01) return true;
  let i = Math.floor(Math.random() * l.length);
  if (l.length > 1 && i === letzte.get(name)) i = (i + 1) % l.length;
  letzte.set(name, i);
  try {
    const q = a.ac.createBufferSource(); q.buffer = l[i];
    q.playbackRate.value = (0.95 + Math.random() * 0.1) * Math.pow(2, -tief / 12) * tempo;
    const v = a.ac.createGain(); v.gain.value = g;
    q.connect(v).connect(a.haupt);
    q.start(a.ac.currentTime + Math.max(0, nach));
  } catch (e) { /* ohne Ton weiter */ }
  return true;
}
export const hat = name => PUFFER.has(name);
