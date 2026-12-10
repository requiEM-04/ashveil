// Effekt-Töne aus Dateien (rollenspiel/ton/): freie CC0-Schichten mit eigenem Bass-Unterbau, gemischt im Sound-Thread.
// Einmal beim Start laden (fetch + decodeAudioData), abspielen über den Haupt-Regler aus klang.js (gleiche Lautstärke,
// Aus-Schalter, Begrenzer). Solange eine Datei fehlt oder nicht geladen ist, gibt spiele() false zurück: dann spielt
// der Aufrufer den alten Synth-Ton. Keine Musik, keine Töne bei Klicks auf Knöpfe.
import { ausgang } from '../../../js/klang.js?v=n0.62';

const PFAD = new URL('../../ton/', import.meta.url).href;
// name: [Dateistamm, Varianten, Pegel]
const LISTE = {
  // Schritte, Sprung, Landung: seit der kräftigen Ton-Kette (n0.43) viel leiser angesetzt, gemessen etwa 20 dB unter einem Treffer
  // (Erde-Dateien sind lauter aufgenommen als Stein). Rückmeldung 09.12.: Laufgeräusche viel zu laut
  schritt_stein: ['schritt_stein', 6, 0.07], schritt_erde: ['schritt_erde', 8, 0.035],   // v2: Erd-Tritt mit Rascheln, Stiefel auf Stein
  absprung: ['a7_absprung', 2, 0.035], landung_weich: ['a8_landung_weich', 3, 0.05], landung_hart: ['a9_landung_hart', 3, 0.18],
  wusch: ['b1_wusch_leicht', 3, 0.6], treffer_klinge: ['b4_treffer_klinge', 3, 1], treffer_stumpf: ['b5_treffer_stumpf', 3, 1],
  treffer_puppe: ['b6_treffer_puppe', 3, 0.8], block: ['b8_block', 3, 0.9], hammer_boden: ['b9_hammer_boden', 3, 1],
  einschlag_holz: ['c8_einschlag_holz', 2, 0.7], einschlag_stein: ['c9_einschlag_stein', 2, 0.7], buch_auf: ['d1_buch_auf', 1, 0.5],
  feuer_flug: ['d5_feuer_flug', 1, 0.4],
  // Schütze: Schuss-Töne v2 (Mischung aus altem Spiel-Schuss und echtem Knall, Pistole leiser und kürzer)
  schuss_pistole: ['schuss_pistole', 3, 0.85], schuss_muskete: ['schuss_muskete', 3, 1], schuss_ladung: ['schuss_ladung', 2, 1],
  held_getroffen: ['e1_held_getroffen', 3, 0.9], koerper_faellt: ['e2_koerper_faellt', 3, 0.85], feuer_knistern: ['j1_feuer_knistern', 1, 0.4],
  // Krieger-Paket v2 (09.12.; Schwung, Treffer, Wuchtschlag und Ulti-Entladung seit 10.12. je eine Variante aus der earshot-Probe,
  // gewählt in der Hörprobe, die alten brummten; im Stil des gebauten Aufladen-Tons; Bass schon in den Dateien: dazu kein bass() und kein
  // gebauter Ton sichel/sturm/welle): Schwert-Hieb, Feuer-Schweif, Rundschlag, Sturmschritt, Klingenwelle, Ulti-Entladung.
  // Ulti-Laden bleibt der gebaute Ton aufladen (zauberbild, gewünscht)
  krieger_wusch: ['krieger_wusch', 1, 0.8], krieger_treffer: ['krieger_treffer', 1, 1], feuer_schweif: ['feuer_schweif', 3, 1],
  rundschlag_wusch: ['rundschlag_wusch', 2, 1], rundschlag_treffer: ['rundschlag_treffer', 2, 1], ulti_entladung: ['ulti_entladung', 1, 1],
  sturmschritt: ['sturmschritt', 2, 1], klingenwelle: ['klingenwelle', 2, 1], klingenwelle_aufprall: ['klingenwelle_aufprall', 2, 1],
  // Berserker und Schurke (09.12., gleiches Rezept, Bass in den Dateien, Zeit 0 = Auslöser)
  wuchtschlag: ['wuchtschlag', 1, 1], ansturm: ['ansturm', 2, 1], raserei: ['raserei', 2, 1], erdstoss: ['erdstoss', 2, 1],
  ausfall: ['ausfall', 2, 1], schattenschritt: ['schattenschritt', 2, 1], schattentanz: ['schattentanz', 2, 0.85],
  // Axt (Berserker), Säbel (Schurke), Feuer-Zauber (10.12., Bass in den Dateien: kein bassKit, kein gebauter Ton dazu)
  // Nur Colinis Auswahl aus der Hörprobe (10.12.): Axt-Schwung alle drei, sonst je eine Variante
  axt_wusch: ['axt_wusch', 3, 0.8], axt_treffer: ['axt_treffer', 1, 1],
  saebel_wusch: ['saebel_wusch', 1, 0.7], saebel_treffer: ['saebel_treffer', 1, 0.9],
  feuer_wurf: ['feuer_wurf', 1, 0.68], feuer_einschlag: ['feuer_einschlag', 1, 1], feuerball_einschlag: ['feuerball_einschlag', 1, 1],
  feuer_kette: ['feuer_kette', 1, 0.7], glutring: ['glutring', 1, 0.9],
  // Elemente (10.12., Colinis Auswahl, je eine Datei; dazu kein gebauter Ton)
  blitz_wurf: ['blitz_wurf', 1, 0.68], blitz_einschlag: ['blitz_einschlag', 1, 1], blitz_gabel: ['blitz_gabel', 1, 0.7],
  gift_wurf: ['gift_wurf', 1, 0.68], gift_einschlag: ['gift_einschlag', 1, 0.9], gift_wolke: ['gift_wolke', 1, 0.9],
  wasser_wurf: ['wasser_wurf', 1, 0.68], wasser_einschlag: ['wasser_einschlag', 1, 1], wasser_welle: ['wasser_welle', 1, 0.9],
  erde_wurf: ['erde_wurf', 1, 0.68], erde_einschlag: ['erde_einschlag', 1, 1], erdwall: ['erdwall', 1, 0.9],
  blut_wurf: ['blut_wurf', 1, 0.68], blut_einschlag: ['blut_einschlag', 1, 1], blut_ring: ['blut_ring', 1, 0.9],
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
  // Abstand (Rückmeldung 10.12.): bis 8 m voll, dann sanft leiser, nie unter 30 % (ferne Explosion bleibt hörbar, nahe sprengt nicht
  // die Ohren); weit weg zusätzlich dumpfer (Tiefpass)
  let d = 0;
  if (p && ohr.kamera) { d = p.distanceTo(ohr.kamera.position); g *= Math.max(0.3, 1 / (1 + Math.max(0, d - 8) / 40)); }
  if (g < 0.01) return true;
  let i = Math.floor(Math.random() * l.length);
  if (l.length > 1 && i === letzte.get(name)) i = (i + 1) % l.length;
  letzte.set(name, i);
  try {
    const q = a.ac.createBufferSource(); q.buffer = l[i];
    q.playbackRate.value = (0.95 + Math.random() * 0.1) * Math.pow(2, -tief / 12) * tempo;
    const v = a.ac.createGain(); v.gain.value = g;
    if (d > 20) { const tp = a.ac.createBiquadFilter(); tp.type = 'lowpass'; tp.frequency.value = Math.max(1400, 14000 / (1 + (d - 20) / 18)); q.connect(tp).connect(v); }
    else q.connect(v);
    v.connect(a.haupt);
    q.start(a.ac.currentTime + Math.max(0, nach));
  } catch (e) { /* ohne Ton weiter */ }
  return true;
}
export const hat = name => PUFFER.has(name);

// Bass-Unterbau, selbst erzeugt: Druck unter Schwung und Treffer. Tiefer Sinus mit Tonhöhenfall plus leichte Sättigung,
// damit der Druck auch auf kleinen Lautsprechern als Wucht ankommt (Obertöne von 100–300 Hz).
// art 'schlag': schneller Fall 140→48 Hz (Treffer, Aufschlag); 'schwung': weiches An- und Abschwellen 95→52 Hz mit tiefem Rauschen.
// st: Stärke (0,5 leicht … 1,6 aufgeladen), nach: s Verzögerung.
let SATT = null, RAUSCH = null;
export function bass(art = 'schlag', { st = 1, nach = 0 } = {}) {
  const a = ausgang(); if (!a || !a.hoerbar || st <= 0) return;
  const ac = a.ac, t = ac.currentTime + Math.max(0, nach), schlag = art === 'schlag';
  try {
    if (!SATT) { SATT = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; SATT[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } }
    const sat = ac.createWaveShaper(); sat.curve = SATT;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = schlag ? 420 : 260; lp.Q.value = 0.7;
    const g = ac.createGain(), dauer = (schlag ? 0.26 : 0.34) * (0.85 + 0.25 * Math.min(st, 1.6)), spitze = Math.min(0.95, (schlag ? 0.62 : 0.38) * st);
    g.gain.setValueAtTime(0.0001, t);
    if (schlag) { g.gain.linearRampToValueAtTime(spitze, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer); }
    else { g.gain.linearRampToValueAtTime(spitze, t + dauer * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer); }
    const o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(schlag ? 140 : 95, t); o.frequency.exponentialRampToValueAtTime(schlag ? 48 : 52, t + dauer * (schlag ? 0.55 : 0.9));
    o.connect(sat); sat.connect(lp); lp.connect(g); g.connect(a.haupt);
    o.start(t); o.stop(t + dauer + 0.05);
    // Schwung: tiefes Rauschen (Luft, die verdrängt wird)
    if (!schlag) {
      if (!RAUSCH) { RAUSCH = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = RAUSCH.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const r = ac.createBufferSource(); r.buffer = RAUSCH;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(380, t); f.frequency.exponentialRampToValueAtTime(140, t + dauer);
      const gr = ac.createGain(); gr.gain.setValueAtTime(0.0001, t); gr.gain.linearRampToValueAtTime(0.32 * st, t + dauer * 0.4); gr.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      r.connect(f); f.connect(gr); gr.connect(a.haupt); r.start(t); r.stop(t + dauer + 0.05);
    }
  } catch (e) { /* ohne Bass weiter */ }
}
