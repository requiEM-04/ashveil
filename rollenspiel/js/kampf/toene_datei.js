// Effekt-Töne aus Dateien (rollenspiel/ton/): freie CC0-Schichten mit eigenem Bass-Unterbau, gemischt im Sound-Thread.
// Einmal beim Start laden (fetch + decodeAudioData), abspielen über den Haupt-Regler aus klang.js (gleiche Lautstärke,
// Aus-Schalter, Begrenzer). Solange eine Datei fehlt oder nicht geladen ist, gibt spiele() false zurück: dann spielt
// der Aufrufer den alten Synth-Ton. Keine Musik, keine Töne bei Klicks auf Knöpfe.
import { ausgang } from '../../../js/klang.js?v=n0.109';

const PFAD = new URL('../../ton/', import.meta.url).href;
// name: [Dateistamm, Varianten, Pegel]
const LISTE = {
  // Komplette Bewertungsrunde 10.12. (Merkliste 12:34): * = neu gewählt. Bass steckt in den Dateien: kein bassKit, kein gebauter Ton dazu.
  // Pegel ab n0.73 nach Stufen (Rückmeldung 10.12.: „beides“, klare Stufen nach Größe und leiser mit Abstand), gemessen als größte
  // Momentan-Lautheit bei Regler 80 %, nah: Ulti −8,5 · Berserker −10 · große Einschläge/Explosionen −11 · Fähigkeit/Schuss −12,5 ·
  // Treffer −14,5 · Puppe −15,5 · Körper fällt −16,5 · Wurf −17 · Umgebung/Schwung −17,5 · Landung hart −18 · Schweif/Dash −19 ·
  // Buch −19,5 · Feuerflug −20 · Rutschen −21 · Knistern −22 · Landung weich −26 · Absprung −28 · Schritt Stein −29 · Schritt Erde −34.
  schritt_erde: ['schritt_erde', 8, 0.21], absprung: ['a7_absprung', 2, 0.21], landung_weich: ['a8_landung_weich', 3, 0.28],
  landung_hart: ['a9_landung_hart', 3, 0.71], wusch: ['b1_wusch_leicht', 3, 0.69], treffer_klinge: ['b4_treffer_klinge', 3, 1.04],
  treffer_stumpf: ['b5_treffer_stumpf', 3, 1], feuer_flug: ['d5_feuer_flug', 1, 0.4], schuss_pistole: ['schuss_pistole', 3, 1.42],
  koerper_faellt: ['e2_koerper_faellt', 3, 0.8], feuer_knistern: ['j1_feuer_knistern', 1, 0.35], feuer_schweif: ['feuer_schweif', 3, 0.53],
  rundschlag_wusch: ['rundschlag_wusch', 2, 0.84], rundschlag_treffer: ['rundschlag_treffer', 2, 0.77], klingenwelle: ['klingenwelle', 2, 0.68],
  klingenwelle_aufprall: ['klingenwelle_aufprall', 2, 0.99], wuchtschlag: ['wuchtschlag', 1, 1.02], ansturm: ['ansturm', 2, 0.69], raserei: ['raserei', 2, 0.88],
  erdstoss: ['erdstoss', 2, 0.92], ausfall: ['ausfall', 2, 0.82], axt_wusch: ['axt_wusch', 3, 0.91], axt_treffer: ['axt_treffer', 1, 1.01],
  feuerball_einschlag: ['feuerball_einschlag', 1, 1.14], blut_einschlag: ['blut_einschlag', 1, 1.01],
  schritt_stein: ['schritt_stein', 3, 0.39], treffer_puppe: ['treffer_puppe', 2, 0.96], block: ['block', 1, 1.16],   // *
  hammer_boden: ['hammer_boden', 2, 1.25], einschlag_holz: ['einschlag_holz', 1, 0.87], einschlag_stein: ['einschlag_stein', 2, 0.95],   // *
  buch_auf: ['buch_auf', 2, 0.73], schuss_muskete: ['schuss_muskete', 2, 0.89], schuss_ladung: ['schuss_ladung', 2, 0.9],   // *
  held_getroffen: ['held_getroffen', 1, 1.13], krieger_wusch: ['krieger_wusch', 3, 0.77], krieger_treffer: ['krieger_treffer', 3, 0.88],   // *
  ulti_entladung: ['ulti_entladung', 1, 1.41], sturmschritt: ['sturmschritt', 2, 0.95], schattenschritt: ['schattenschritt', 2, 1.34],   // *
  schattentanz: ['schattentanz', 1, 1.42], saebel_wusch: ['saebel_wusch', 3, 0.81], saebel_treffer: ['saebel_treffer', 2, 0.97],   // *
  feuer_wurf: ['feuer_wurf', 1, 0.83], feuer_einschlag: ['feuer_einschlag', 2, 0.91], feuer_kette: ['feuer_kette', 1, 1.3],   // *
  glutring: ['glutring', 1, 0.93], blitz_wurf: ['blitz_wurf', 1, 0.93], blitz_einschlag: ['blitz_einschlag', 1, 0.86],   // *
  blitz_gabel: ['blitz_gabel', 1, 1.62], gift_wurf: ['gift_wurf', 1, 0.95], gift_wolke: ['gift_wolke', 1, 1.25],   // *
  wasser_wurf: ['wasser_wurf', 1, 0.85], wasser_einschlag: ['wasser_einschlag', 1, 1.18], wasser_welle: ['wasser_welle', 1, 0.98],   // *
  erde_wurf: ['erde_wurf', 1, 0.95], erde_einschlag: ['erde_einschlag', 2, 1.05], erdwall: ['erdwall', 1, 0.91],   // *
  blut_wurf: ['blut_wurf', 1, 0.96], blut_ring: ['blut_ring', 1, 1.05],   // *
  blut_strahl: ['blut_strahl', 1, 1.05],   // Runde 13.12.: Mischung aus Druckstrahl + Matsch-Strom (Colinis Sterne 2 + 3)
  // neu: Bewegung
  luft_dash: ['luft_dash', 3, 0.85], rutschen: ['rutschen', 1, 0.64],
  // neu: Krieger (Schwert)
  konter: ['konter', 1, 0.96], sprungschlag: ['sprungschlag', 3, 1.27],
  // neu: Schurke (Säbel)
  tiefer_schnitt: ['tiefer_schnitt', 2, 1.13], verbergen: ['verbergen', 2, 1.01],
  // neu: Schütze (Muskete)
  streuladung: ['streuladung', 2, 1.13], festnageln: ['festnageln', 1, 1.36], railgun: ['railgun', 1, 1.18],
  // neu: Feuer
  feuer_strahl: ['feuer_strahl', 1, 1.1], feuer_ulti: ['feuer_ulti', 1, 0.99],
  // neu: Blitz
  blitz_explosion: ['blitz_explosion', 1, 1.06], blitz_sprung: ['blitz_sprung', 1, 0.95], blitz_strahl: ['blitz_strahl', 1, 1.13],
  blitz_ulti: ['blitz_ulti', 1, 1.21],
  // neu: Gift
  gift_einschlag: ['gift_einschlag', 1, 0.98], gift_explosion: ['gift_explosion', 1, 1.16], gift_seuche: ['gift_seuche', 1, 1.27],
  gift_strahl: ['gift_strahl', 1, 1.02], gift_ulti: ['gift_ulti', 1, 1.19],
  // neu: Wasser
  wasser_explosion: ['wasser_explosion', 1, 1.24], wasser_sog: ['wasser_sog', 1, 1.23], wasser_strahl: ['wasser_strahl', 1, 1.06],
  wasser_ulti: ['wasser_ulti', 1, 1.24],
  // neu: Erde
  erde_explosion: ['erde_explosion', 1, 0.99], erde_spitzen: ['erde_spitzen', 1, 1.05], erde_strahl: ['erde_strahl', 1, 1.02],
  erde_ulti: ['erde_ulti', 1, 1.27],
  // neu: Blut
  blut_explosion: ['blut_explosion', 1, 1.47], blut_kette: ['blut_kette', 1, 1.41], blut_ulti: ['blut_ulti', 1, 1.57],
  // Insel 6: gesprungene Glocke des Glockenleibs (selbst erzeugt, insel6/werkzeug/glocke_ton.py), Pegel wie große Einschläge
  glocke: ['glocke', 2, 1.15],
  // Stufenaufstieg: Luftzug nach oben, Glockenakkord, weicher Druck (selbst erzeugt, sound/aufstieg/aufstieg_ton.py)
  aufstieg: ['aufstieg', 1, 0.85],
};
const PUFFER = new Map();   // name → [AudioBuffer]
const letzte = new Map();   // name → zuletzt gespielte Variante (nie zweimal hintereinander dieselbe)
const zuletzt = new Map();  // name → Zeit des letzten Starts (für abstand)
let laedt = null;

// Ohr für den Abstand: ferne Töne leiser (Kamera, setzt start.js)
export const ohr = { kamera: null };
// Abstand (Rückmeldung 10.12.: deutlich leiser mit Abstand): bis 6 m voll, 20 m −5 dB, 40 m −9 dB, 80 m −14 dB, nie unter −16,5 dB;
// ab 15 m zusätzlich dumpfer (Tiefpass in spiele). Gilt auch für die gebauten Zauber-Töne (zauberbild.ton).
export const abstandsPegel = d => Math.max(0.15, Math.pow(1 + Math.max(0, d - 6) / 14, -0.85));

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
// ab: Sekunden am Anfang der Datei überspringen (z. B. Anlauf vor dem Knall, wenn der Knall sofort kommen soll)
export function spiele(name, { pegel = 1, tief = 0, tempo = 1, nach = 0, p = null, abstand = 0, ab = 0 } = {}) {
  const l = PUFFER.get(name); if (!l) return false;
  const a = ausgang(); if (!a) return false;
  globalThis.__tonLog?.push(name);   // Prüfhilfe: automatische Tests sammeln, welche Dateien spielen
  if (abstand > 0) { const z = zuletzt.get(name) ?? -1e9; if (a.ac.currentTime - z < abstand) return true; zuletzt.set(name, a.ac.currentTime); }
  if (!a.hoerbar) return true;   // stumm geschaltet oder noch nicht freigegeben: nichts nachholen
  let g = LISTE[name][2] * pegel;
  let d = 0;
  if (p && ohr.kamera) { d = p.distanceTo(ohr.kamera.position); g *= abstandsPegel(d); }
  if (g < 0.01) return true;
  let i = Math.floor(Math.random() * l.length);
  if (l.length > 1 && i === letzte.get(name)) i = (i + 1) % l.length;
  letzte.set(name, i);
  try {
    const q = a.ac.createBufferSource(); q.buffer = l[i];
    q.playbackRate.value = (0.95 + Math.random() * 0.1) * Math.pow(2, -tief / 12) * tempo;
    const v = a.ac.createGain(); v.gain.value = g;
    if (d > 15) { const tp = a.ac.createBiquadFilter(); tp.type = 'lowpass'; tp.frequency.value = Math.max(900, 14000 / (1 + (d - 15) / 12)); q.connect(tp).connect(v); }
    else q.connect(v);
    v.connect(a.haupt);
    q.start(a.ac.currentTime + Math.max(0, nach), Math.max(0, ab));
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
    // BASS_G: Abstand zu den Datei-Tönen wie in der alten Kette (gemessen 10.12.: Schlag −1,2 dB, Schwung +6,6 dB)
    const k = schlag ? 0.87 : 2.14;
    const g = ac.createGain(), dauer = (schlag ? 0.26 : 0.34) * (0.85 + 0.25 * Math.min(st, 1.6)), spitze = k * Math.min(0.95, (schlag ? 0.62 : 0.38) * st);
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
      const gr = ac.createGain(); gr.gain.setValueAtTime(0.0001, t); gr.gain.linearRampToValueAtTime(k * 0.32 * st, t + dauer * 0.4); gr.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      r.connect(f); f.connect(gr); gr.connect(a.haupt); r.start(t); r.stop(t + dauer + 0.05);
    }
  } catch (e) { /* ohne Bass weiter */ }
}
