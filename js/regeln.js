// Kampfregeln: Hexfeld mit Gelände, abwechselnde Aktivierung, Bewegen + eine Aktion, 2W6-Proben,
// Schaden, Zustände, Gas und die Regeln der Rubriken. Alles deterministisch über einen Zufallsstand.
// Die Oberfläche liest this.ereignisse und spielt sie ab.
import { CHARAKTERE, UNTER, AUSRUESTUNG } from './welt.js?v=2.13.1';
import { zufall } from './hex.js?v=2.13.1';
import { faehigkeitenVon, grundtechnikVon, kraftVon, zuSchwer, reliquie, lebenAusStufe, SIGNATUR_EXTRA, hatTalent } from './klassen.js?v=2.13.1';

export const SPALTEN = 9, REIHEN = 10, ZIEL = 7;
export const GELAENDE = {
  frei: { name: 'Offenes Feld', kosten: 1 },
  graben: { name: 'Graben', kosten: 1, deckung: true, text: 'Deckung gegen Beschuss' },
  krater: { name: 'Krater', kosten: 1, deckung: true, text: 'Deckung gegen Beschuss' },
  deckung: { name: 'Sandsäcke', kosten: 2, deckung: true, text: 'Deckung gegen Beschuss, kostet 2 Bewegung' },
  draht: { name: 'Stacheldraht', kosten: 2, text: 'Kostet 2 Bewegung und 1 Leben beim Betreten' },
  wand: { name: 'Mauer', kosten: Infinity, blockiert: true, sichtBlock: true, text: 'Nicht begehbar, versperrt die Sicht' },
  grube: { name: 'Grube', kosten: Infinity, blockiert: true, text: 'Nicht begehbar. Darüber hinweg kann man schießen.' },
  bruecke: { name: 'Brücke', kosten: 1, text: 'Der einzige Weg über die Grube' },
  hoehe: { name: 'Anhöhe', kosten: 1, hoch: true, text: 'Hinauf kostet 1 Bewegung extra. Von oben schießt man mit +1 Würfel, wer von unten schießt, mit −1. Versperrt die Sicht zwischen zwei Feldern darunter.' },
};
export const frei = typ => !GELAENDE[typ].blockiert;
export const GAS = { chlor: { name: 'Schwefel', farbe: '#9AA04A' }, senf: { name: 'Ätzdunst', farbe: '#7A6A3A' }, traenen: { name: 'Blenddunst', farbe: '#A9B3A8' } };

// ---------- Hex-Mathematik (Reihen versetzt, ungerade Reihen nach rechts) ----------
const N_GERADE = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
const N_UNGERADE = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
export const imFeld = (c, r) => c >= 0 && c < SPALTEN && r >= 0 && r < REIHEN;
export function nachbarn(c, r) { return (r & 1 ? N_UNGERADE : N_GERADE).map(([dc, dr]) => [c + dc, r + dr]).filter(([x, y]) => imFeld(x, y)); }
export function wuerfelKoord(c, r) { const q = c - (r - (r & 1)) / 2; return [q, r, -q - r]; }
export function versatzVon(x, z) { return [x + (z - (z & 1)) / 2, z]; }
// Frontlinie: drei Abschnitte zu je drei Spalten. Die Front startet in der Mitte; wer bis an die gegnerische Aufstellung kommt, bricht durch.
export const abschnitt = c => Math.min(2, Math.floor(c / 3));
export const FRONT_START = 5, FRONT_MIN = 1, FRONT_MAX = 9;
export function abstand(a, b, c, d) { const [x1, z1, y1] = wuerfelKoord(a, b), [x2, z2, y2] = wuerfelKoord(c, d); return Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2), Math.abs(z1 - z2)); }
export function runden(x, y, z) {
  let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
  const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
  if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
  return [rx, ry, rz];
}
// Felder auf der Linie zwischen zwei Hexen (ohne Start und Ziel)
export function linie(a, b, c, d) {
  const n = abstand(a, b, c, d), [x1, z1, y1] = wuerfelKoord(a, b), [x2, z2, y2] = wuerfelKoord(c, d), out = [];
  for (let i = 1; i < n; i++) {
    const t = i / n, [rx, , rz] = runden(x1 + (x2 - x1) * t + 1e-6, y1 + (y2 - y1) * t + 1e-6, z1 + (z2 - z1) * t - 2e-6);
    out.push(versatzVon(rx, rz));
  }
  return out;
}
const k = (c, r) => c + ',' + r;

// ---------- Würfel ----------
// 2W6, Plus-Würfel: mehr würfeln, die zwei höchsten zählen. Minus-Würfel: die zwei niedrigsten.
// Einmal ausgerechnet wird gemerkt: die KI fragt das tausendfach
const CHANCEN = new Map();
export function chance(wuerfel, bonus) {
  wuerfel = Math.max(-3, Math.min(3, wuerfel));
  const schl = wuerfel * 1000 + bonus;
  if (!CHANCEN.has(schl)) CHANCEN.set(schl, chanceRechnen(wuerfel, bonus));
  return CHANCEN.get(schl);
}
function chanceRechnen(wuerfel, bonus) {
  const n = 2 + Math.abs(wuerfel), gesamt = 6 ** n;
  let gut = 0;
  const w = new Array(n).fill(1);
  for (let i = 0; i < gesamt; i++) {
    let x = i; for (let j = 0; j < n; j++) { w[j] = (x % 6) + 1; x = Math.floor(x / 6); }
    const s = [...w].sort((p, q) => p - q), [a, b] = wuerfel >= 0 ? [s[n - 1], s[n - 2]] : [s[0], s[1]];
    if (!(a === 1 && b === 1) && a + b + bonus >= ZIEL) gut++;
  }
  return gut / gesamt;
}

// ---------- Werte eines Bandenmitglieds ----------
// m: { id, ausr: {platz: itemId}, stufen: {nah:1,...}, narben: {fern:-1,...} }
export function werteVon(m, unter) {
  const d = CHARAKTERE[m.id], w = { ...d.werte };
  for (const [s, v] of Object.entries(m.stufen || {})) w[s] = (w[s] || 0) + v;
  for (const [s, v] of Object.entries(m.narben || {})) w[s] = (w[s] || 0) + v;
  w.leben += lebenAusStufe(d.klasse, m.stufe || 1);
  if (m.talente?.includes('vorkaempfer1')) w.nah += 1;
  const flags = { gasimmun: d.ober === 'haeretiker' || unter === 'weisheit', seucheimmun: unter === 'beelzebub' || unter === 'weisheit', brandimmun: unter === 'ballisticum' };
  for (const id of Object.values(m.ausr || {})) {
    const i = AUSRUESTUNG[id]; if (!i) continue;
    if (i.platz !== 'nah' && i.platz !== 'fern' && i.platz !== 'hilfs') { w.ruest += i.ruest || 0; w.wille += i.wille || 0; }
    w.bew += i.bew || 0;   // schwere Waffen und Rüstungen bremsen
    if (i.platz === 'ruestung') { /* oben schon gezählt */ }
    if (i.gasimmun) flags.gasimmun = true;
    if (i.seucheimmun) flags.seucheimmun = true;
  }
  if (unter === 'katholisch') { w.bew += 1; w.nah += 1; }
    if (unter === 'grenzritter') { w.bew += 2; w.nah += 1; w.leben += 1; }
  if (unter === 'weisheit') { w.wille += 1; w.leben += 1; }
  if (unter === 'waqf') w.leben += 3;
  if (unter === 'corpus' && d.klasse !== 'anfuehrer') { w.leben += 2; w.wille -= 1; }
  w.bew = Math.max(2, w.bew); w.ruest = Math.max(0, w.ruest);
  return { ...w, ...flags };
}
export function waffeNah(f) {
  const id = f.ausr.nah, i = id && AUSRUESTUNG[id];
  if (i) return i;
  const fern = f.ausr.fern && AUSRUESTUNG[f.ausr.fern];
  if (fern?.bajonett) return { id: 'bajonett_fest', name: 'Bajonett', schaden: fern.bajonett };
  return { id: 'faeuste', name: 'Fäuste', schaden: 2 };
}
export const waffeFern = f => (f.ausr.fern && AUSRUESTUNG[f.ausr.fern]) || null;

// ---------- Gelände erzeugen ----------
// ---------- Schlachtfelder ----------
// Jede Karte legt zuerst ihre Hauptform an (Grube, Anhöhe, Mauer …), danach kommt etwas Zufall dazu.
export const KARTEN = {
  graben: { name: 'Die Grabenlinie', text: 'Zwei Grabenstücke quer übers Feld, dazwischen Krater und Draht.' },
  grube: { name: 'Die Grube', text: 'Links klafft eine Grube, über die nur eine Brücke führt.' },
  anhoehe: { name: 'Die Anhöhe', text: 'In der Mitte ein Hügel. Wer ihn hält, schießt von oben.' },
  ruinen: { name: 'Das tote Dorf', text: 'Mauerreste eines Dorfs, das keiner mehr kennt. Viel Deckung, wenig Sicht.' },
  mauer: { name: 'Die Bresche', text: 'Eine Mauer quer über das Feld, nur durch zwei Breschen kommt man hindurch.' },
  riss: { name: 'Am Riss', text: 'Ein Spalt zieht sich über das ganze Feld. Zwei Brücken, sonst nichts.' },
};
export const KARTEN_REIHE = Object.keys(KARTEN);

export function gelaendeErzeugen(seed, mission, karte = null) {
  const z = { zs: seed >>> 0 }, rnd = () => zufall(z), int = n => Math.floor(rnd() * n);
  const art = KARTEN[karte] ? karte : KARTEN_REIHE[int(KARTEN_REIHE.length)];
  for (let versuch = 0; versuch < 80; versuch++) {
    const f = [];
    for (let r = 0; r < REIHEN; r++) { f.push([]); for (let c = 0; c < SPALTEN; c++) f[r].push({ typ: 'frei', gas: null, rauch: 0, kristall: false }); }
    const mitte = r => r >= 2 && r <= REIHEN - 3;
    const setze = (c, r, typ, nurFrei = true) => { if (imFeld(c, r) && mitte(r) && (!nurFrei || f[r][c].typ === 'frei')) f[r][c].typ = typ; };
    const spiegel = art !== 'grube' && art !== 'riss' && rnd() < 0.5; // Grube und Riss werden nicht gespiegelt
    const sc = c => spiegel ? SPALTEN - 1 - c : c;
    const huegel = (c0, r0, n) => { setze(c0, r0, 'hoehe'); let rand = [[c0, r0]]; for (let i = 1; i < n; i++) { const [c, r] = rand[int(rand.length)], nb = nachbarn(c, r).filter(([x, y]) => mitte(y) && f[y][x].typ === 'frei'); if (!nb.length) continue; const [x, y] = nb[int(nb.length)]; setze(x, y, 'hoehe'); rand.push([x, y]); } };
    // Hauptform
    if (art === 'graben') {
      for (const r0 of [3 + int(2), 5 + int(2)]) { const c0 = int(SPALTEN - 4), l = 3 + int(3); for (let i = 0; i < l; i++) setze(c0 + i, r0, 'graben'); }
      if (rnd() < 0.5) huegel(sc(int(2)), 4 + int(2), 2);
    } else if (art === 'grube') {
      // Grube nimmt von der Seite vier Felder ein, über zwei Reihen; eine Brücke führt hinüber
      // Die Brücke läuft schräg entlang der Hexrichtung: (bc,4) und (bc-1,5) liegen auf einer Linie
      const r0 = 4, bc = 2 + int(2);
      for (const r of [r0, r0 + 1]) for (let c = 0; c < 4; c++) setze(c, r, 'grube', false);
      setze(bc, r0, 'bruecke', false); setze(bc - 1, r0 + 1, 'bruecke', false);
      // Sandsäcke neben den Brückenköpfen, gegenüber eine Anhöhe
      setze(bc + 1, r0 - 1, 'deckung'); setze(bc - 2, r0 + 2, 'deckung');
      huegel(sc(6 + int(2)), 4 + int(2), 3);
    } else if (art === 'anhoehe') {
      huegel(4, 4 + int(2), 5 + int(2));
      for (const [c, r] of [[1 + int(2), 3 + int(4)], [6 + int(2), 3 + int(4)]]) setze(c, r, 'krater');
      if (rnd() < 0.6) huegel(sc(1), 6, 2);
    } else if (art === 'ruinen') {
      for (let i = 0; i < 3; i++) {
        const c0 = 1 + int(SPALTEN - 2), r0 = 2 + int(6), form = nachbarn(c0, r0);
        setze(c0, r0, 'wand');
        for (let j = 0; j < 2; j++) { const [x, y] = form[int(form.length)]; setze(x, y, rnd() < 0.6 ? 'wand' : 'deckung'); }
      }
      for (let i = 0; i < 3; i++) setze(int(SPALTEN), 2 + int(6), 'deckung');
    } else if (art === 'mauer') {
      const r0 = 4 + int(2), luecken = [1 + int(3), 5 + int(3)];
      for (let c = 0; c < SPALTEN; c++) setze(c, r0, luecken.includes(c) ? 'deckung' : 'wand', false);
      for (const c of luecken) { setze(c, r0 + (rnd() < 0.5 ? 1 : -1), 'krater'); }
      for (let c = 0; c < SPALTEN; c += 3 + int(2)) setze(c, r0 + 2, 'graben');
    } else if (art === 'riss') {
      // Ein Spalt über die ganze Breite (zwei Reihen), zwei schräge Brücken in entgegengesetzter Richtung
      for (const r of [4, 5]) for (let c = 0; c < SPALTEN; c++) setze(c, r, 'grube', false);
      const b1 = 2 + int(2), b2 = 5 + int(2);
      setze(b1, 4, 'bruecke', false); setze(b1 - 1, 5, 'bruecke', false);   // nach links unten
      setze(b2, 4, 'bruecke', false); setze(b2, 5, 'bruecke', false);       // nach rechts unten
    }
    // Etwas Zufall dazu
    const extra = art === 'ruinen' || art === 'mauer' ? 1 : 2;
    for (let i = 0; i < extra + 1; i++) setze(int(SPALTEN), 2 + int(6), 'krater');
    for (let i = 0; i < extra; i++) { const c0 = int(SPALTEN - 1), r0 = 2 + int(6); setze(c0, r0, 'draht'); setze(c0 + 1, r0, 'draht'); }
    for (let i = 0; i < extra; i++) { const c0 = int(SPALTEN - 2), r0 = 2 + int(6), l = 2 + int(2); for (let j = 0; j < l; j++) setze(c0 + j, r0, 'deckung'); }
    if (art === 'graben' || art === 'anhoehe') for (let i = 0; i < 1 + int(2); i++) setze(int(SPALTEN), 2 + int(6), 'wand');
    // Jedes begehbare Feld muss von der eigenen Startreihe aus erreichbar sein
    const offen = new Set(), q = [];
    for (let c = 0; c < SPALTEN; c++) { offen.add(k(c, REIHEN - 1)); q.push([c, REIHEN - 1]); }
    while (q.length) { const [c, r] = q.shift(); for (const [x, y] of nachbarn(c, r)) if (!offen.has(k(x, y)) && frei(f[y][x].typ)) { offen.add(k(x, y)); q.push([x, y]); } }
    let ok = true;
    for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) if (frei(f[r][c].typ) && !offen.has(k(c, r))) ok = false;
    if (!ok) continue;
    if (mission === 'bergung') {
      let n = 0, sicher = 0;
      while (n < 4 && sicher++ < 300) { const c = int(SPALTEN), r = 3 + int(4); if (frei(f[r][c].typ) && f[r][c].typ !== 'bruecke' && !f[r][c].kristall) { f[r][c].kristall = true; n++; } }
    }
    if (mission === 'stellung') {
      // Drei Stellungen auf der Mittellinie: links, Mitte, rechts
      const gut = (c, r) => imFeld(c, r) && frei(f[r][c].typ) && f[r][c].typ !== 'bruecke' && !f[r][c].stellung;
      for (const spalten of [[1, 2, 0, 3], [4, 3, 5], [7, 6, 8, 5]]) {
        let ok2 = false;
        for (const dr of [0, 1, -1, 2]) for (const c of spalten) { const r = (dr === 0 ? 4 + int(2) : 4 + dr); if (!ok2 && gut(c, r)) { f[r][c].stellung = true; ok2 = true; } }
      }
    }
    f.karte = art;
    return f;
  }
  throw new Error('Kein Gelände gefunden');
}

// ---------- Das Gefecht ----------
// bande: { unter, mitglieder: [{ uid, id, ausr, stufen, narben, name }] }
export class Gefecht {
  constructor({ seed, mission = 'front', bandeA, bandeB, felder, karte = null, rundenMax = null }) {
    this.zs = seed >>> 0; this.mission = mission; this.rundenMax = rundenMax || (mission === 'bergung' ? 8 : 6);
    // Frontlinie: je Abschnitt (links, Mitte, rechts) die Reihe, ab der Team a das Land hält. Darüber gehört es b.
    if (mission === 'front') this.front = [FRONT_START, FRONT_START, FRONT_START];
    this.felder = felder || gelaendeErzeugen(seed ^ 0x5bd1e995, mission, karte);
    // Stellungen: wer sie am Rundenende hält, bekommt einen Punkt. Besitz bleibt, bis der Gegner sie mit mehr Leuten nimmt.
    this.stellungen = [];
    for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) if (this.felder[r][c].stellung) this.stellungen.push({ c, r, team: null });
    this.punkte = { a: 0, b: 0 };
    this.alleZeichen = { a: false, b: false }; this.niedergegangen = { a: 0, b: 0 };
    this.karte = this.felder.karte || karte || 'graben';
    this.banden = { a: bandeA, b: bandeB };
    this.figuren = [];
    for (const team of ['a', 'b']) for (const m of this.banden[team].mitglieder) this.figurNeu(team, m);
    this.runde = 0; this.amZug = 'a'; this.aktiv = null; this.zustand = null;
    this.ereignisse = []; this.ende = null; this.beute = { a: { taler: 0, blut: 0 }, b: { taler: 0, blut: 0 } };
    this.phase = 'aufstellen';
  }
  rnd() { return zufall(this); }
  w6() { return 1 + Math.floor(this.rnd() * 6); }
  figurNeu(team, m) {
    const unter = this.banden[team].unter, d = CHARAKTERE[m.id], w = werteVon(m, unter);
    const f = {
      n: this.figuren.length, uid: m.uid, team, id: m.id, name: m.name || d.name, rolle: d.rolle, ober: d.ober, unter, def: d,
      ausr: { ...(m.ausr || {}) }, w, c: -1, r: -1, leben: w.leben, max: w.leben, nieder: false, aktiviert: false,
      z: { brand: 0, glimmen: 0, blutung: 0, seuche: 0, genietet: 0, verwirrt: 0, wall: 0, deckung: false, traenen: 0 },
      buff: { fern: 0, nah: 0, bew: 0, alle: 0, wille: 0, siegel: 0, schaden: 0 },
      hilfsFrei: !!m.ausr?.hilfs, taktGenutzt: false, keinAufstehen: false, kristalle: 0, geklaut: 0,
      stat: { nieder: 0, schaden: 0 },
    };
    this.klasseAusstatten(f, m);
    this.figuren.push(f);
    return f;
  }
  // Klasse, Stufe, Fähigkeiten und Kraft einer Figur (auch für alte Spielstände nachholbar)
  klasseAusstatten(f, m = {}) {
    const d = f.def || CHARAKTERE[f.id], stufe = m.stufe || f.stufe || 1;
    f.klasse = d.klasse; f.stufe = stufe; f.talente = [...(m.talente || f.talente || [])];
    f.reliquie = reliquie(d.klasse, d.ober);
    f.faeh = faehigkeitenVon(d, f.talente).filter(x => x.stufe <= stufe);
    f.grund = grundtechnikVon(d, f.talente);
    f.kraftMax = kraftVon(d, stufe, f.ausr, f.talente); f.kraft = f.kraft ?? f.kraftMax;
    f.zuSchwer = zuSchwer(d, f.ausr);
    f.wut = f.wut ?? (SIGNATUR_EXTRA[d.id]?.wutStart || 0); f.wutMax = (SIGNATUR_EXTRA[d.id]?.wutMax || 3) + (hatTalent(f, 'blutrausch1') ? 1 : 0); f.verderbnis = f.verderbnis || 0;
    for (const k of ['fluch', 'verborgen', 'unbeugsam', 'schutz', 'markiert', 'gefordert', 'erkannt']) f.z[k] = f.z[k] || 0;
  }
  feld(c, r) { return imFeld(c, r) ? this.felder[r][c] : null; }
  figurAuf(c, r, auchNieder = false) { return this.figuren.find(f => f.c === c && f.r === r && (auchNieder || !f.nieder)); }
  stehend(team) { return this.figuren.filter(f => f.team === team && !f.nieder && f.c >= 0); }
  feinde(f) { return this.figuren.filter(g => g.team !== f.team && !g.nieder && g.c >= 0); }
  freunde(f) { return this.figuren.filter(g => g.team === f.team && !g.nieder && g.c >= 0 && g !== f); }
  log(e) {
    this.ereignisse.push(e);
    // Würfe der eigenen Bande fürs Profil zählen (Augen, Doppel-Sechs, Doppel-Eins, geschafft)
    if (Array.isArray(e.w) && this.figuren[e.n]?.team === 'a') {
      const s = this.wstat || (this.wstat = { augen: [0, 0, 0, 0, 0, 0], wuerfe: 0, krit: 0, patzer: 0, geschafft: 0 });
      for (const v of e.w) s.augen[v - 1]++;
      s.wuerfe++; if (e.krit) s.krit++; if (e.patzer) s.patzer++; if (e.erfolg) s.geschafft++;
    }
  }

  // ---------- Aufstellung ----------
  aufstellZone(team) { return team === 'a' ? [REIHEN - 2, REIHEN - 1] : [0, 1]; }
  setzen(f, c, r) {
    const [r0, r1] = this.aufstellZone(f.team);
    if (r < r0 || r > r1 || !imFeld(c, r) || !frei(this.feld(c, r).typ)) return false;
    const da = this.figurAuf(c, r);
    if (da && da !== f) { da.c = f.c; da.r = f.r; }
    f.c = c; f.r = r;
    return true;
  }
  autoAufstellen(team) {
    const [r0, r1] = this.aufstellZone(team), vorne = team === 'a' ? r0 : r1, hinten = team === 'a' ? r1 : r0;
    const freiIn = r => Array.from({ length: SPALTEN }, (_, c) => c).filter(c => !this.figurAuf(c, r) && frei(this.feld(c, r).typ));
    const liste = this.figuren.filter(f => f.team === team && f.c < 0);
    const mitte = Math.floor(SPALTEN / 2);
    for (const f of liste) {
      const fern = ['schuetze', 'heiler', 'magier'].includes(f.klasse) || (f.klasse === 'hexer' && !f.reliquie) || (f.klasse === 'schurke' && waffeFern(f) && f.w.fern >= f.w.nah), r = fern ? hinten : vorne;
      const opt = freiIn(r).sort((x, y) => Math.abs(x - mitte) - Math.abs(y - mitte) + (this.rnd() - 0.5) * 3);
      const c = opt[0] ?? freiIn(r === vorne ? hinten : vorne)[0];
      f.c = c; f.r = c === opt[0] ? r : (r === vorne ? hinten : vorne);
    }
  }
  beginnen() {
    for (const f of this.figuren) if (f.c < 0) f.nieder = true;
    // Aus dem Dunkel: der Nachtgänger beginnt das Gefecht verborgen
    for (const f of this.figuren) if (!f.nieder && f.def?.startVerborgen) { f.z.verborgen = 1; this.log({ art: 'zustand', n: f.n, z: 'verborgen' }); }
    this.phase = 'kampf';
    this.neueRunde();
  }

  // ---------- Runden ----------
  neueRunde() {
    this.runde++;
    for (const f of this.figuren) { f.aktiviert = false; f.buff = { fern: 0, nah: 0, bew: 0, alle: 0, wille: 0, siegel: 0, schaden: 0 }; }
    const ini = t => this.w6() + this.w6() + (this.stehend(t).some(f => f.klasse === 'anfuehrer') ? 1 : 0);
    let a = ini('a'), b = ini('b');
    while (a === b) { a = ini('a'); b = ini('b'); }
    this.amZug = a > b ? 'a' : 'b';
    this.log({ art: 'runde', runde: this.runde, beginnt: this.amZug, wurf: { a, b } });
  }
  rundeEnde() {
    for (const f of this.figuren) { f.z.markiert = 0; f.z.pakt = 0; f.z.erkannt = 0; }
    // Marionetten halten 2 Runden, dann fällt der Leib wieder
    for (const f of this.figuren) if (f.marionette && !f.nieder && f.marionette.bis <= this.runde) { this.log({ art: 'text', n: f.n, text: 'Der Leib fällt' }); this.niederstrecken(f, null); }
    if (this.zonen) { for (const z of this.zonen) if (z.bis <= this.runde) this.log({ art: 'zoneWeg', c: z.c, r: z.r, typ: z.art }); this.zonen = this.zonen.filter(z => z.bis > this.runde); }
    for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) {
      const x = this.felder[r][c];
      if (x.gas && --x.gas.runden <= 0) x.gas = null;
      if (x.rauch > 0) x.rauch--;
    }
    for (const b of this.barrieren || []) if (b.bis <= this.runde) { this.feld(b.c, b.r).typ = b.alt; this.log({ art: 'mauerWeg', c: b.c, r: b.r }); }
    if (this.barrieren) this.barrieren = this.barrieren.filter(b => b.bis > this.runde);
    if (this.banner) { for (const b of this.banner) if (b.bis <= this.runde) this.log({ art: 'bannerWeg', c: b.c, r: b.r }); this.banner = this.banner.filter(b => b.bis > this.runde); }
    this.log({ art: 'rundenende', runde: this.runde });
    if (this.pruefeEnde()) return;
    if (this.front) { if (this.frontRunde()) return; }
    if (this.stellungen?.length) {
      this.stellungenPruefen();
      for (const s of this.stellungen) if (s.team) this.punkte[s.team]++;
      this.alleZeichen = this.alleZeichen || { a: false, b: false };
      for (const t of ['a', 'b']) if (this.stellungen.every(s => s.team === t)) this.alleZeichen[t] = true;
      this.log({ art: 'punkte', a: this.punkte.a, b: this.punkte.b });
    }
    if (this.runde >= this.rundenMax) { this.endePunkte(); return; }
    this.neueRunde();
  }
  // Wer ist als Nächstes dran?
  weiter() {
    if (this.ende) return;
    const offen = t => this.stehend(t).some(f => !f.aktiviert);
    const anderer = this.amZug === 'a' ? 'b' : 'a';
    if (offen(anderer)) this.amZug = anderer;
    else if (!offen(this.amZug)) { this.rundeEnde(); return; }
    this.log({ art: 'zug', team: this.amZug });
  }
  // Nach jeder Handlung: wer selbst gefallen ist, ist fertig
  aktivPruefen() { if (this.aktiv && this.aktiv.nieder && !this.ende) this.beenden(this.aktiv); }
  kannAktivieren(f) { return !this.ende && this.phase === 'kampf' && !this.aktiv && f.team === this.amZug && !f.nieder && !f.aktiviert; }

  aktivieren(f) {
    if (!this.kannAktivieren(f)) return false;
    this.aktiv = f;
    this.zustand = { bewegt: false, aktion: false, felder: 0, start: [f.c, f.r] };
    f.z.deckung = false; f.z.wall = 0; f.z.unbeugsam = 0;
    // Schutzwort hält, bis der Heiler wieder dran ist
    for (const x of this.figuren) if (x.z.schutz === f.n + 1) x.z.schutz = 0;
    // Herausgefordert: diese Aktivierung muss dem Herausforderer gelten
    if (f.z.gefordert) { const h = this.figuren[f.z.gefordert - 1]; if (h && !h.nieder) this.zustand.gefordert = h.n; f.z.gefordert = 0; }
    this.log({ art: 'aktiv', n: f.n });
    // Zustände zu Beginn
    const feld = this.feld(f.c, f.r);
    if (feld.gas) this.gasWirkt(f, feld.gas);
    if (!f.nieder && f.z.brand > 0) { f.z.brand--; this.schaden(f, 2, { quelle: 'brand', ohneRuestung: true }); }
    if (!f.nieder && f.z.glimmen > 0) { f.z.glimmen = 0; this.schaden(f, 1, { quelle: 'brand', ohneRuestung: true }); }
    if (!f.nieder && f.z.blutung > 0) { f.z.blutung--; this.schaden(f, 1, { quelle: 'blutung', ohneRuestung: true }); }
    if (!f.nieder && f.z.seuche > 0) { f.z.seuche--; this.schaden(f, 1, { quelle: 'seuche', ohneRuestung: true }); }
    if (!f.nieder && f.ober === 'kalifat' && !f.marionette && f.leben * 2 <= f.max) this.heilen(f, 3);
    if (f.nieder || this.ende) { this.beenden(f); return true; }
    if (f.z.genietet > 0) { f.z.genietet--; this.zustand.bewegt = true; this.log({ art: 'text', n: f.n, text: 'festgenietet' }); }
    if (f.z.verwirrt > 0) { f.z.verwirrt--; this.zustand.aktion = true; this.log({ art: 'text', n: f.n, text: 'eingeschüchtert' }); }
    // Verderbnis: ab 3 eine Willensprobe, sonst wird der Hexer zum Gefäß
    if (f.klasse === 'hexer' && !f.reliquie && !f.marionette && f.verderbnis >= (hatTalent(f, 'blutweg3') ? 4 : 3)) {
      this.log({ art: 'text', n: f.n, text: f.def?.verfall ? 'Verfall …' : 'Verderbnis …' });
      if (!this.willensprobe(f, hatTalent(f, 'zuegel1') ? 2 : 0)) { this.gefaess(f); if (this.aktiv === f) this.beenden(f); return true; }
    }
    return true;
  }
  // Gefäß: greift die nächste Figur an, egal welcher Seite. Danach fällt die Verderbnis auf 0.
  gefaess(f) {
    this.log({ art: 'text', n: f.n, text: 'wird zum Gefäß' });
    const alle = this.figuren.filter(x => x !== f && !x.nieder && x.c >= 0);
    alle.sort((a, b) => abstand(a.c, a.r, f.c, f.r) - abstand(b.c, b.r, f.c, f.r));
    const opfer = alle[0];
    if (opfer && abstand(opfer.c, opfer.r, f.c, f.r) > 1 && !this.zustand.bewegt) {
      const wege = this.wege(f);
      let best = null;
      for (const [x, y] of nachbarn(opfer.c, opfer.r)) { const w = wege.get(k(x, y)); if (w && (!best || w.kosten < best.kosten)) best = w; }
      if (best && best.weg.length > 1) { this.zustand.bewegt = true; this.laufen(f, best.weg); }
    }
    if (opfer && !f.nieder && !opfer.nieder && abstand(opfer.c, opfer.r, f.c, f.r) === 1) this.nahkampf(f, opfer);
    f.verderbnis = 0;
    if (this.zustand) this.zustand.aktion = true;
  }
  beenden(f = this.aktiv) {
    if (!f) return;
    f.aktiviert = true; f.z.traenen = 0;
    if (f.z.fluch > 0) f.z.fluch--;
    if (f.z.verborgen > 0 && --f.z.verborgen === 0) this.log({ art: 'text', n: f.n, text: 'nicht mehr verborgen' });
    this.aktiv = null; this.zustand = null;
    this.log({ art: 'fertig', n: f.n });
    if (this.pruefeEnde()) return;
    this.weiter();
  }

  // ---------- Bewegung ----------
  bewegung(f) {
    if (this.aktiv === f && this.zustand?.nachlauf) return this.zustand.nachlauf;   // Klingenläufer nach dem Hinterhalt
    return Math.max(1, f.w.bew + f.buff.bew - (f.z.traenen ? 2 : 0));
  }
  // Erreichbare Felder: Map Schlüssel → { kosten, weg: [[c,r],...] }
  wege(f, budget = this.bewegung(f), von = [f.c, f.r]) {
    const start = k(...von), best = new Map([[start, { kosten: 0, weg: [von] }]]), offen = [[0, von]], jaeger = hatTalent(f, 'jaeger1');
    while (offen.length) {
      offen.sort((a, b) => a[0] - b[0]);
      const [kosten, [c, r]] = offen.shift();
      if (kosten > best.get(k(c, r)).kosten) continue;
      for (const [x, y] of nachbarn(c, r)) {
        const g = GELAENDE[this.felder[y][x].typ];
        if (g.blockiert) continue;
        const da = this.figurAuf(x, y);
        if (da && da !== f) continue;
        const nk = kosten + (jaeger && this.felder[y][x].typ === 'draht' ? 1 : g.kosten) + (g.hoch && !jaeger && !GELAENDE[this.felder[r][c].typ].hoch ? 1 : 0);
        if (nk > budget) continue;
        const alt = best.get(k(x, y));
        if (!alt || nk < alt.kosten) { best.set(k(x, y), { kosten: nk, weg: [...best.get(k(c, r)).weg, [x, y]] }); offen.push([nk, [x, y]]); }
      }
    }
    // Auf Niedergestreckten darf man nicht stehen bleiben
    for (const [key] of best) { const [x, y] = key.split(',').map(Number); if (key !== start && this.figurAuf(x, y, true)) best.delete(key); }
    const h = this.herausforderer(f);
    if (h) { const d0 = abstand(h.c, h.r, von[0], von[1]); for (const [key] of best) { const [x, y] = key.split(',').map(Number); if (abstand(h.c, h.r, x, y) > d0) best.delete(key); } }
    return best;
  }
  kannBewegen(f) { return this.aktiv === f && !this.zustand.bewegt; }
  // Wer diese Figur gerade herausgefordert hat (nur während ihrer Aktivierung)
  herausforderer(f) { if (this.aktiv !== f || this.zustand?.gefordert == null) return null; const h = this.figuren[this.zustand.gefordert]; return h && !h.nieder ? h : null; }
  // Rennen: doppelt so weit wie Laufen, aber nur als einziger Zug der Aktivierung (vorher und nachher nichts).
  // Dafür löst man sich ohne Hieb aus dem Nahkampf, in dem man gerade steht.
  rennWeite(f) { return this.bewegung(f) * 2; }
  kannRennen(f) { return this.aktiv === f && !this.zustand.bewegt && !this.zustand.aktion; }
  bewegen(f, c, r, rennen = false) {
    if (this.aktiv !== f) return false;
    if (rennen ? !this.kannRennen(f) : this.zustand.bewegt) return false;
    const ziel = this.wege(f, rennen ? this.rennWeite(f) : this.bewegung(f)).get(k(c, r));
    if (!ziel || ziel.weg.length < 2) return false;
    this.zustand.bewegt = true; this.zustand.nachlauf = 0;
    if (rennen) { this.zustand.aktion = true; this.zustand.gerannt = true; this.gerannt = (this.gerannt || 0) + 1; }
    this.laufen(f, ziel.weg, { rueckzug: rennen });
    this.aktivPruefen();
    return true;
  }
  laufen(f, weg, { rueckzug = false } = {}) {
    // Beim Rennen schlagen die Gegner, neben denen man losläuft, nicht zu
    // Grenzritter lösen sich auch laufend ohne Hieb (Zuschlagen und verschwinden)
    const ohneHieb = rueckzug || f.unter === 'grenzritter' || f.klasse === 'schurke' || (this.aktiv === f && this.zustand?.ohneHieb);
    const losgeloest = new Set(ohneHieb ? this.feinde(f).filter(g => !g.nieder && abstand(g.c, g.r, f.c, f.r) === 1) : []);
    let gestoppt = false;
    let gelaufen = [[f.c, f.r]];
    for (let i = 1; i < weg.length && !f.nieder && !gestoppt; i++) {
      const [c, r] = weg[i];
      // Wer sich aus dem Nahkampf löst, fängt sich einen Hieb ein. Ein Krieger in Stellung schlägt besser zu und hält fest.
      for (const g of this.feinde(f)) if (!losgeloest.has(g) && abstand(g.c, g.r, f.c, f.r) === 1 && abstand(g.c, g.r, c, r) > 1) {
        losgeloest.add(g);
        this.log({ art: 'laufen', n: f.n, weg: gelaufen }); gelaufen = [[f.c, f.r]];
        const stellung = g.klasse === 'krieger';
        this.log({ art: 'text', n: g.n, text: stellung ? 'Stellung: Hieb beim Loslösen' : 'Hieb beim Loslösen' });
        const t = this.nahkampf(g, f, { wuerfel: stellung ? 1 : -1, frei: true, schaden: stellung && hatTalent(g, 'sturmbrecher1') ? 1 : 0 });
        if (f.nieder) break;
        if (stellung && t.treffer) { gestoppt = true; this.log({ art: 'text', n: f.n, text: 'festgehalten' }); break; }
      }
      if (f.nieder || gestoppt) break;
      f.c = c; f.r = r; gelaufen.push([c, r]);
      this.zustand && (this.zustand.felder += 1);
      const feld = this.feld(c, r);
      if (feld.typ === 'draht') { this.log({ art: 'laufen', n: f.n, weg: gelaufen }); gelaufen = [[c, r]]; this.schaden(f, 1, { quelle: 'draht', ohneRuestung: true }); }
      if (!f.nieder && feld.gas) { this.log({ art: 'laufen', n: f.n, weg: gelaufen }); gelaufen = [[c, r]]; this.gasWirkt(f, feld.gas); }
      if (!f.nieder && feld.kristall && !f.marionette) { feld.kristall = false; f.kristalle++; this.log({ art: 'laufen', n: f.n, weg: gelaufen }); gelaufen = [[c, r]]; this.log({ art: 'kristall', n: f.n, c, r }); }
    }
    if (gelaufen.length > 1) this.log({ art: 'laufen', n: f.n, weg: gelaufen });
  }

  // ---------- Sicht und Deckung ----------
  sicht(c1, r1, c2, r2) {
    const hoch = GELAENDE[this.feld(c1, r1).typ].hoch || GELAENDE[this.feld(c2, r2).typ].hoch;
    for (const [x, y] of linie(c1, r1, c2, r2)) { const f = this.feld(x, y); if (f && (GELAENDE[f.typ].sichtBlock || f.rauch > 0 || (GELAENDE[f.typ].hoch && !hoch))) return false; }
    const z = this.feld(c2, r2); if (z.rauch > 0) return false;
    return true;
  }
  inDeckung(ziel, c1, r1) {
    const feld = this.feld(ziel.c, ziel.r);
    if (GELAENDE[feld.typ].deckung || ziel.z.deckung) return true;
    for (const [x, y] of linie(c1, r1, ziel.c, ziel.r)) { const f = this.feld(x, y); if (f && abstand(x, y, ziel.c, ziel.r) === 1 && GELAENDE[f.typ].deckung) return true; }
    return false;
  }

  // ---------- Proben ----------
  probeWerte(f, ziel, art, opt = {}) {
    const von = opt.von || [f.c, f.r];
    let wuerfel = (opt.wuerfel || 0) + f.buff.alle - (f.z.traenen ? 1 : 0);
    const gruende = [];
    if (f.buff.alle) gruende.push('Segen +1');
    if (f.z.fluch) { wuerfel--; gruende.push('Fluch −1'); }
    if (this.imBanner(f, von)) { wuerfel++; gruende.push('Banner +1'); }
    if (this.hinterhalt(f, ziel, opt, art)) { wuerfel++; gruende.push('Hinterhalt +1'); }
    if (this.hueterDruck(f, von)) { wuerfel--; gruende.push('Hüter −1'); }
    { const zw = this.zonenWuerfel(f, von); wuerfel += zw.w; gruende.push(...zw.gruende); }
    if (ziel && ziel.z.erkannt === this.runde && ziel.z.erkanntVon === f.team) { wuerfel++; gruende.push('Aufgedeckt +1'); }
    if (art === 'nah') {
      const wf = waffeNah(f);
      wuerfel += (wf.wuerfel || 0) + f.buff.nah;
      const zw = f.ausr.zweit && AUSRUESTUNG[f.ausr.zweit];
      if (zw?.wuerfelNah) { wuerfel++; gruende.push('Zweitwaffe +1'); }
      if (ziel.z.wall) { wuerfel--; gruende.push('Schildwall −1'); }
      if (this.freunde(f).some(x => hatTalent(x, 'vorkaempfer1') && abstand(x.c, x.r, von[0], von[1]) <= 2)) { wuerfel++; gruende.push('Vorkämpfer +1'); }
      if (opt.sturm) { const s = f.unter === 'katholisch' ? 2 : 1; wuerfel += s; gruende.push(`Sturmangriff +${s}`); }
      if (f.unter === 'orthodox') { wuerfel++; gruende.push('Schweigegelübde +1'); }
      if (f.buff.nah) gruende.push(`Sturmmarsch +${f.buff.nah}`);
      if (f.unter === 'recuperatoren' && ziel.leben < ziel.max) { wuerfel++; gruende.push('Plündern +1'); }
      if (this.istHoch(ziel.c, ziel.r) && !this.istHoch(von[0], von[1])) { wuerfel--; gruende.push('Bergauf −1'); }
      return { wuerfel, bonus: f.w.nah, gruende };
    }
    const wf = opt.waffe || waffeFern(f);
    wuerfel += (wf?.wuerfel || 0) + f.buff.fern;
    if (wf?.wuerfel) gruende.push(`${wf.name} +${wf.wuerfel}`);
    // Zielen: wer nicht gelaufen ist, schießt besser. Markiert: auf dieses Ziel schießt die ganze Bande besser.
    // Jäger: Zielen gilt auch nach bis zu 2 Feldern
    if (f.klasse === 'schuetze') {
      const strecke = (this.aktiv === f ? this.zustand?.felder || 0 : 0) + (opt.von ? abstand(f.c, f.r, opt.von[0], opt.von[1]) : 0);
      if (strecke <= (hatTalent(f, 'jaeger2') ? 2 : 0)) { wuerfel++; gruende.push('Zielen +1'); }
    }
    if (ziel.z.markiert === this.runde && ziel.z.markiertVon === f.team) { wuerfel++; gruende.push('Markiert +1'); }
    // Stellung: wer direkt neben einem Krieger steht, ist schwerer zu treffen
    if (this.figuren.some(x => x.team === ziel.team && x !== ziel && !x.nieder && x.klasse === 'krieger' && abstand(x.c, x.r, ziel.c, ziel.r) === 1)) { wuerfel--; gruende.push('Stellung −1'); }
    if (f.buff.fern) gruende.push('Feuerleitung +1');
    if (this.inDeckung(ziel, von[0], von[1])) { if (opt.ohneDeckung) gruende.push('Deckung zählt nicht'); else { wuerfel--; gruende.push('Deckung −1'); } }
    if (ziel.z.wall && hatTalent(ziel, 'bollwerk1')) { wuerfel--; gruende.push('Schildwall −1'); }
    if (f.unter === 'protestanten' && this.freunde(f).some(g => abstand(g.c, g.r, von[0], von[1]) === 1 && waffeFern(g))) { wuerfel++; gruende.push('Gemeinsame Salve +1'); }
    if (f.unter === 'recuperatoren' && ziel.leben < ziel.max) { wuerfel++; gruende.push('Plündern +1'); }
    const obenIch = this.istHoch(von[0], von[1]), obenZiel = this.istHoch(ziel.c, ziel.r);
    if (obenIch && !obenZiel) { wuerfel++; gruende.push('Anhöhe +1'); }
    if (obenZiel && !obenIch) { wuerfel--; gruende.push('Bergauf −1'); }
    return { wuerfel, bonus: f.w.fern, gruende };
  }
  istHoch(c, r) { const f = this.feld(c, r); return !!(f && GELAENDE[f.typ].hoch); }
  // Hüter: Häretiker in 2 Feldern um einen Hüter würfeln schlechter
  hueterDruck(f, von = [f.c, f.r]) { return f.ober === 'haeretiker' && this.feinde(f).some(x => hatTalent(x, 'hueter2') && abstand(x.c, x.r, von[0], von[1]) <= 2); }
  // Reichweite einer Fernwaffe, mit Scharfschütze +2
  reichweite(f, waffe = waffeFern(f)) { return waffe ? (waffe.rw || 0) + (hatTalent(f, 'scharfschuetze1') ? 2 : 0) : 0; }
  // Gezielter Schuss: Scharfschützen ignorieren Deckung
  gezieltOpt(f, fa) { return { wuerfel: 1, schaden: fa.schaden ?? 1, ohneDeckung: hatTalent(f, 'scharfschuetze2') }; }
  // Felder, die eine Flächenformel trifft (Formelmeister: 2 Felder um das Ziel)
  flaecheFelder(f, c, r) {
    const w = hatTalent(f, 'formelmeister3') ? 2 : 1, out = [];
    for (let y = 0; y < REIHEN; y++) for (let x = 0; x < SPALTEN; x++) if (abstand(x, y, c, r) <= w) out.push([x, y]);
    return out;
  }
  // Zweites Messer in der linken Hand (Klingenläufer)
  zweiteKlinge(f) { return !!AUSRUESTUNG[f.ausr.zweit]?.wuerfelNah; }
  hinterhaltBonus(f) { return hatTalent(f, 'klingenlaeufer3') ? 3 : 2; }
  // Hinterhalt des Schurken: er greift verborgen an, oder im Nahkampf steht neben dem Ziel schon ein Verbündeter
  hinterhalt(f, ziel, opt = {}, art = 'nah') {
    if (f.klasse !== 'schurke' || f.zuSchwer || !ziel) return false;
    if (opt.hinterhalt || f.z.verborgen) return true;
    if (art !== 'nah') return false;
    const von = opt.von || [f.c, f.r];
    return this.figuren.some(x => x.team === f.team && x !== f && !x.nieder && x.c >= 0 && abstand(x.c, x.r, ziel.c, ziel.r) === 1 && !(x.c === von[0] && x.r === von[1]));
  }
  // Zeichenkreis (Feld und Nachbarn) und aufgestellte Reliquie (2 Felder): Würfel für wer darin steht
  zonenWuerfel(f, von = [f.c, f.r]) {
    let w = 0; const gruende = [], zonen = this.zonen || [];
    const drin = (z, rad) => abstand(z.c, z.r, von[0], von[1]) <= rad;
    if (zonen.some(z => z.art === 'zeichenkreis' && z.team !== f.team && drin(z, 1))) { w--; gruende.push('Zeichenkreis −1'); }
    if (zonen.some(z => z.art === 'feldzeichen' && z.team === f.team && drin(z, 2))) { w++; gruende.push('Reliquie +1'); }
    else if (f.ober === 'haeretiker' && zonen.some(z => z.art === 'feldzeichen' && z.team !== f.team && drin(z, 2))) { w--; gruende.push('Reliquie −1'); }
    return { w, gruende };
  }
  // +1 Wille in einer eigenen Zone
  zonenWille(f) { return (this.zonen || []).some(z => z.team === f.team && abstand(z.c, z.r, f.c, f.r) <= (z.art === 'feldzeichen' ? 2 : 1)) ? 1 : 0; }
  // Lebendes Banner: steht die Figur bis 2 Felder um ein eigenes Banner?
  imBanner(f, von = [f.c, f.r]) { return (this.banner || []).some(b => b.team === f.team && abstand(b.c, b.r, von[0], von[1]) <= 2); }
  // Zusatzschaden aus Klassen (Hinterhalt, Wut)
  zusatzSchaden(f, ziel, art, opt = {}) {
    let s = 0;
    if (this.hinterhalt(f, ziel, opt, art)) s += this.hinterhaltBonus(f);
    if (art === 'nah' && f.klasse === 'berserker' && opt.wut !== false && f.wut > 0) s += f.wut;
    if (art === 'nah' && hatTalent(f, 'klingenlaeufer2') && this.zweiteKlinge(f)) s += 1;
    return s;
  }
  wurf(wuerfel, bonus, kritAb = 12) {
    wuerfel = Math.max(-3, Math.min(3, wuerfel));
    const n = 2 + Math.abs(wuerfel), w = Array.from({ length: n }, () => this.w6());
    const idx = w.map((v, i) => i).sort((a, b) => w[a] - w[b]);
    const behalten = wuerfel >= 0 ? [idx[n - 1], idx[n - 2]] : [idx[0], idx[1]];
    const a = w[behalten[0]], b = w[behalten[1]], patzer = a === 1 && b === 1, krit = a + b >= kritAb;
    return { w, behalten, summe: a + b, bonus, ziel: ZIEL, erfolg: !patzer && a + b + bonus >= ZIEL, krit, patzer };
  }
  willensprobe(f, mod = 0) {
    if (f.unter === 'orthodox') return true;
    const laterne = this.freunde(f).some(g => g.ausr.zweit === 'laterne' && abstand(g.c, g.r, f.c, f.r) === 1) ? 1 : 0;
    const befehl = this.freunde(f).some(g => g.klasse === 'anfuehrer' && abstand(g.c, g.r, f.c, f.r) <= (hatTalent(g, 'feldherr1') ? 4 : 3)) ? 1 : 0;
    const w = this.wurf(0, f.w.wille + f.buff.wille + (f.buff.siegel || 0) + laterne + befehl + this.zonenWille(f) - (f.konserve || 0) - (f.z.fluch ? 1 : 0) + mod);
    this.log({ art: 'wurf', n: f.n, probe: 'Wille', ...w });
    return w.erfolg;
  }

  // Kontrolle (Einschüchtern, Herausfordern, Fluch, Bann): Willensprobe mit −1, ab Stufe 5 mit −2.
  // Die Kirche drückt Häretiker zusätzlich. Wer unter einem Schutzwort steht, ist gefeit. Gibt true zurück, wenn die Kontrolle greift.
  // wirkung: was die Kontrolle auslöst ('verwirrt', 'gefordert' …); Eisenhaut ist gegen Einschüchtern und Herausfordern gefeit.
  kontrolle(f, ziel, extra = 0, wirkung = null) {
    if (ziel.z.schutz) { this.log({ art: 'text', n: ziel.n, text: 'Schutzwort hält' }); return false; }
    if ((wirkung === 'verwirrt' || wirkung === 'gefordert') && hatTalent(ziel, 'eisenhaut2')) { this.log({ art: 'text', n: ziel.n, text: 'Eisenhaut: unbeeindruckt' }); return false; }
    const mod = (f.stufe >= 5 ? -2 : -1) + (f.ober === 'kirche' && ziel.ober === 'haeretiker' ? -1 : 0) + (hatTalent(f, 'bannkundiger1') ? -1 : 0) + extra;
    return !this.willensprobe(ziel, mod);
  }
  // Gegner, die man gerade angreifen darf: Verborgene nur aus 2 Feldern, Herausgeforderte nur den Herausforderer
  angreifbar(f, liste, von = [f.c, f.r]) {
    const h = this.herausforderer(f);
    return liste.filter(g => (!g.z.verborgen || abstand(g.c, g.r, von[0], von[1]) <= 2) && (!h || g === h));
  }
  // ---------- Angriffe ----------
  nahZiele(f, von = [f.c, f.r]) { return this.angreifbar(f, this.feinde(f).filter(g => abstand(g.c, g.r, von[0], von[1]) === 1), von); }
  fernZiele(f, von = [f.c, f.r], waffe = waffeFern(f), rw = this.reichweite(f, waffe)) {
    if (!waffe || f.marionette) return [];
    const gebunden = this.nahZiele(f, von).length > 0 && waffe.zweihand;
    if (gebunden) return [];
    return this.angreifbar(f, this.feinde(f).filter(g => abstand(g.c, g.r, von[0], von[1]) <= rw && this.sicht(von[0], von[1], g.c, g.r)), von);
  }
  vorschau(f, ziel, art, opt = {}) {
    const p = this.probeWerte(f, ziel, art, opt), wf = art === 'nah' ? waffeNah(f) : (opt.waffe || waffeFern(f));
    const roh = (wf?.schaden || 2) + (opt.schaden || 0) + this.zusatzSchaden(f, ziel, art, opt) + (art === 'nah' ? f.buff.schaden || 0 : 0) + (f.unter === 'recuperatoren' && ziel.leben < ziel.max ? 1 : 0), pb = opt.ohneRuestung ? 99 : (wf?.panzerbrechend || 0);
    return { chance: chance(p.wuerfel, p.bonus), wuerfel: p.wuerfel, bonus: p.bonus, gruende: p.gruende, schaden: Math.max(1, roh - Math.max(0, this.ruestungVon(ziel) - pb)) };
  }
  angriff(f, ziel, art, opt = {}) {
    const p = this.probeWerte(f, ziel, art, opt), wf = art === 'nah' ? waffeNah(f) : (opt.waffe || waffeFern(f));
    // Scharfschütze: kritisch schon bei 11
    const w = this.wurf(p.wuerfel, p.bonus, art === 'fern' && hatTalent(f, 'scharfschuetze3') ? 11 : 12);
    this.log({ art: 'angriff', n: f.n, an: ziel.n, nah: art === 'nah', waffe: wf?.id, ...w, gruende: p.gruende, chance: chance(p.wuerfel, p.bonus) });
    const hinterhalt = this.hinterhalt(f, ziel, opt, art);
    if (f.z.verborgen) { f.z.verborgen = 0; }
    // Klingenläufer: nach einem Hinterhalt noch 2 Felder laufen (auch wenn er nicht trifft)
    if (hinterhalt && hatTalent(f, 'klingenlaeufer1') && this.aktiv === f && this.zustand?.bewegt && !this.zustand.gerannt && !f.nieder) { this.zustand.bewegt = false; this.zustand.nachlauf = 2; this.zustand.nochmal = true; }
    if (!w.erfolg) return { treffer: false };
    const hb = this.hinterhaltBonus(f);
    let zusatz = hinterhalt ? hb : 0;
    if (art === 'nah' && f.klasse === 'berserker' && opt.wut !== false && f.wut > 0) { zusatz += f.wut; this.log({ art: 'text', n: f.n, text: `Wut +${f.wut} Schaden` }); f.wut = 0; }
    if (art === 'nah' && hatTalent(f, 'klingenlaeufer2') && this.zweiteKlinge(f)) zusatz += 1;
    if (hinterhalt) this.log({ art: 'text', n: f.n, text: `Hinterhalt +${hb} Schaden` });
    const roh = (wf?.schaden || 2) + (opt.schaden || 0) + zusatz + (art === 'nah' ? f.buff.schaden || 0 : 0) + (w.krit ? 2 : 0) + (f.unter === 'recuperatoren' && ziel.leben < ziel.max ? 1 : 0);
    const pb = opt.ohneRuestung ? 99 : (wf?.panzerbrechend || 0);
    this.schaden(ziel, roh, { quelle: art, von: f, panzerbrechend: pb, krit: w.krit, opt });
    // Wirkungen von Waffe und Rubrik
    {
      const lang = hatTalent(f, 'giftmischer1') ? 1 : 0;   // Giftmischer: Blutung und Fäulnis halten länger
      if (wf?.blutung && !ziel.nieder) ziel.z.blutung = Math.max(ziel.z.blutung, 2 + lang);
      if (!ziel.nieder && ziel.unter !== 'ballisticum') {
        const brand = wf?.brand ? 2 : (art === 'nah' && f.ausr.zweit === 'fackel') ? 1 : 0;
        if (brand) { ziel.z.brand = Math.max(ziel.z.brand, brand); this.log({ art: 'zustand', n: ziel.n, z: 'brand' }); }
        else if (art === 'fern' && f.unter === 'ballisticum') { ziel.z.glimmen = 1; this.log({ art: 'zustand', n: ziel.n, z: 'brand' }); }
      }
      if (f.unter === 'beelzebub' && !ziel.w.seucheimmun && !ziel.nieder) { ziel.z.seuche = Math.max(ziel.z.seuche, 1 + lang); this.log({ art: 'zustand', n: ziel.n, z: 'seuche' }); }
      if (wf?.gas) this.gasLegen([[ziel.c, ziel.r]], 'chlor', f.team, 1);
      if (art === 'nah' && f.unter === 'lilith' && !f.nieder) this.heilen(f, 2);
      // Schütze markiert, wen er trifft
      if (art === 'fern' && f.klasse === 'schuetze' && !ziel.nieder) { ziel.z.markiert = this.runde; ziel.z.markiertVon = f.team; this.log({ art: 'zustand', n: ziel.n, z: 'markiert' }); }
    }
    return { treffer: true, krit: w.krit };
  }
  nahkampf(f, ziel, opt = {}) { return this.angriff(f, ziel, 'nah', opt); }

  // Aktionen der aktiven Figur
  aktionFrei(f) { return this.aktiv === f && !this.zustand.aktion; }
  // Vorkämpfer: der Angriff nach einer Fähigkeit verbraucht sein Einmal pro Gefecht
  angriffNachFaehigkeit(f) { if (this.zustand?.nurAngriff) { this.zustand.nurAngriff = false; f.vorkGenutzt = true; this.log({ art: 'text', n: f.n, text: 'Vorkämpfer: noch ein Angriff' }); } }
  angreifenNah(f, ziel) {
    if (!this.aktionFrei(f) || !this.nahZiele(f).includes(ziel)) return false;
    this.angriffNachFaehigkeit(f);
    this.zustand.aktion = true;
    this.nahkampf(f, ziel, { sturm: this.zustand.bewegt && this.zustand.felder >= 2, wut: !this.zustand.wutSparen });
    this.aktivPruefen();
    return true;
  }
  angreifenFern(f, ziel) {
    if (!this.aktionFrei(f) || !this.fernZiele(f).includes(ziel)) return false;
    this.angriffNachFaehigkeit(f);
    this.zustand.aktion = true;
    this.angriff(f, ziel, 'fern');
    this.aktivPruefen();
    return true;
  }
  inDeckungGehen(f) {
    if (!this.aktionFrei(f) || this.zustand.nurAngriff || f.marionette) return false;
    this.zustand.aktion = true; f.z.deckung = true;
    this.log({ art: 'text', n: f.n, text: 'in Deckung' });
    return true;
  }
  sturmBonus() { return this.zustand && this.zustand.bewegt && this.zustand.felder >= 2; }

  // ---------- Schaden, Heilung, Niederstrecken ----------
  ruestungVon(f) { return f.w.ruest + (f.z.wall ? 1 : 0) + (f.z.schutz ? 1 : 0) + (f.wut >= 2 && hatTalent(f, 'eisenhaut1') ? 1 : 0); }
  schaden(f, roh, { quelle, von, panzerbrechend = 0, ohneRuestung = false, krit = false } = {}) {
    if (f.nieder) return 0;
    const r = ohneRuestung ? 0 : Math.max(0, this.ruestungVon(f) - panzerbrechend);
    const s = Math.max(1, roh - r);
    f.leben -= s;
    if (von) von.stat.schaden += s;
    this.log({ art: 'schaden', n: f.n, wert: s, quelle, krit, ruest: ohneRuestung ? 0 : Math.min(r, roh - 1) });
    // Berserker: jeder erlittene Treffer macht wütend
    if (von && von.team !== f.team && f.klasse === 'berserker' && f.leben > 0) this.wutDazu(f, 1);
    if (f.leben <= 0) {
      if (f.marionette) { this.niederstrecken(f, von); return s; }
      // Unbeugsam und das Lebende Banner halten einmal auf den Beinen
      if (f.z.unbeugsam) { f.leben = 1; this.log({ art: 'text', n: f.n, text: 'Unbeugsam' }); return s; }
      if (!f.bannerGerettet && this.imBanner(f)) { f.leben = 1; f.bannerGerettet = true; this.log({ art: 'text', n: f.n, text: 'Das Banner hält ihn auf den Beinen' }); return s; }
      // Bollwerk einmal pro Gefecht, Eisenhaut solange die Wut voll ist
      if (hatTalent(f, 'bollwerk3') && !f.bollwerkGenutzt) { f.leben = 1; f.bollwerkGenutzt = true; this.log({ art: 'text', n: f.n, text: 'Bollwerk: er steht' }); return s; }
      if (hatTalent(f, 'eisenhaut3') && f.wut >= f.wutMax) { f.leben = 1; this.log({ art: 'text', n: f.n, text: 'Eisenhaut: die Wut hält ihn' }); return s; }
      this.niederstrecken(f, von);
    }
    return s;
  }
  wutDazu(f, n) { const v = Math.min(f.wutMax || 3, (f.wut || 0) + n); if (v !== f.wut) { f.wut = v; this.log({ art: 'wut', n: f.n, wert: v }); } }
  // von: wer heilt. Ein Heiler löst dabei auch einen Zustand (Fürsorge).
  heilen(f, wert, von = null) {
    if (f.nieder) return 0;
    if (hatTalent(von, 'feldlazarett1')) wert += 1;   // Feldlazarett: jede Heilung +1
    const v = Math.min(wert, f.max - f.leben);
    if (v > 0) { f.leben += v; this.log({ art: 'heilung', n: f.n, wert: v }); }
    if (von?.klasse === 'heiler') {
      const los = [['brand', 'Brand gelöscht'], ['glimmen', 'Glut gelöscht'], ['blutung', 'Blutung gestillt'], ['seuche', 'Fäulnis gelöst'], ['traenen', 'wieder klare Sicht'], ['genietet', 'losgemacht']].find(([z]) => f.z[z] > 0);
      if (los) { f.z[los[0]] = 0; this.log({ art: 'text', n: f.n, text: los[1] }); }
    }
    return v;
  }
  niederstrecken(f, von) {
    if (f.marionette) return this.leibFaellt(f, von);
    // Standhaft (Kirche)
    if (f.ober === 'kirche' && f.unter !== 'orthodox' && !f.taktGenutzt && !f.keinAufstehen && this.freunde(f).some(g => g.ober === 'kirche' && ['heiler', 'magier', 'hexer'].includes(g.klasse))) {
      f.taktGenutzt = true;
      this.log({ art: 'text', n: f.n, text: 'Standhaft …' });
      if (this.willensprobe(f)) { f.leben = 1; this.log({ art: 'takt', n: f.n }); return; }
    }
    f.leben = 0; f.nieder = true;
    if (von) von.stat.nieder++;
    if (von && von.klasse === 'berserker' && von.team !== f.team && !von.nieder) this.wutDazu(von, 1);
    // Blutrausch heilt ihn selbst, der Vorkämpfer die Verbündeten um ihn
    if (von && von.team !== f.team && !von.nieder) {
      if (hatTalent(von, 'blutrausch2')) this.heilen(von, 2);
      if (hatTalent(von, 'vorkaempfer2')) for (const g of this.freunde(von)) if (abstand(g.c, g.r, von.c, von.r) <= 3) this.heilen(g, 2);
    }
    this.niedergegangen = this.niedergegangen || { a: 0, b: 0 }; this.niedergegangen[f.team]++;
    if (von && von.ober === 'freistaat') this.beute[von.team].taler += 10;
    // Getragene Kisten fallen in den Schlamm
    if (f.kristalle) {
      const plaetze = [[f.c, f.r], ...nachbarn(f.c, f.r)].filter(([x, y]) => frei(this.feld(x, y).typ) && !this.feld(x, y).kristall);
      for (let i = 0; i < f.kristalle && i < plaetze.length; i++) this.feld(...plaetze[i]).kristall = true;
      this.log({ art: 'kristallFall', felder: plaetze.slice(0, f.kristalle) });
      f.kristalle = 0;
    }
    this.log({ art: 'nieder', n: f.n, von: von?.n });
    if (this.aktiv === f && !this.inLaufen) { /* Aktivierung endet über aktivieren/aufrufer */ }
  }
  // Eine Marionette fällt: zählt nicht als Verlust, bringt kein Material und gehört wieder ihrer eigenen Seite
  leibFaellt(f, von) {
    f.leben = 0; f.nieder = true;
    if (von) von.stat.nieder++;
    if (von && von.klasse === 'berserker' && von.team !== f.team && !von.nieder) this.wutDazu(von, 1);
    this.log({ art: 'nieder', n: f.n, von: von?.n });
    f.team = f.marionette.team; f.marionette = null;
    this.log({ art: 'seite', n: f.n, team: f.team });
  }
  // Am Ende des Gefechts fallen alle Marionetten
  marionettenLoesen() {
    for (const f of this.figuren) if (f.marionette) {
      if (!f.nieder) { f.leben = 0; f.nieder = true; this.log({ art: 'nieder', n: f.n }); }
      f.team = f.marionette.team; f.marionette = null;
      this.log({ art: 'seite', n: f.n, team: f.team });
    }
  }
  gasWirkt(f, gas) {
    if (f.w.gasimmun) return;
    if (gas.art === 'chlor') this.schaden(f, gas.stark && gas.stark === this.runde ? 3 : 2, { quelle: 'gas', ohneRuestung: true });
    else if (gas.art === 'senf') { f.z.blutung = Math.max(f.z.blutung, 3); this.log({ art: 'zustand', n: f.n, z: 'blutung' }); }
    else if (gas.art === 'traenen') { f.z.traenen = 1; this.log({ art: 'zustand', n: f.n, z: 'traenen' }); }
  }
  // stark: Baphomets Dunst-Fähigkeiten machen in der Runde des Ausbringens 3 statt 2 Schaden (nicht der Schwefelwerfer)
  gasLegen(felder, art, team, runden = 2, { faehigkeit = false } = {}) {
    const bande = this.banden[team];
    const gelegt = [];
    for (const [c, r] of felder) { const f = this.feld(c, r); if (!f || f.typ === 'wand') continue; f.gas = { art, runden, team, stark: faehigkeit && bande.unter === 'baphomet' ? this.runde : 0 }; gelegt.push([c, r]); }
    this.log({ art: 'gas', felder: gelegt, gas: art });
  }

  // ---------- Fähigkeiten ----------
  // Jede Figur hat Kraft für das ganze Gefecht. Grundtechniken kosten nichts, Fähigkeiten 1 bis 3 Kraft (Raserei Wut).
  // Jede Fähigkeit verbraucht die Aktion.
  faehListe(f) { return [...(f.grund || []), ...(f.faeh || [])]; }
  faehVon(f, id) {
    if (id && typeof id === 'object') return id;
    return id ? this.faehListe(f).find(x => x.id === id) || null : (f.faeh?.[0] || null);
  }
  // Was eine Fähigkeit gerade kostet, oder null, wenn sie sich nicht bezahlen lässt
  kosten(f, fa) {
    if (!fa) return null;
    if (fa.wut) return (f.wut || 0) >= fa.wut ? { wut: fa.wut } : null;
    const preis = fa.grund ? 0 : (fa.kraft || 0);
    // Giftmischer: einmal pro Gefecht Verbergen ohne Kraft und ohne Aktion
    if (fa.art === 'verbergen' && !fa.grund && hatTalent(f, 'giftmischer3') && !f.giftGenutzt) return { gift: true };
    if (!preis) return {};
    // Zügel und Schrein: einmal pro Gefecht kostet die teuerste Fähigkeit nichts
    if ((hatTalent(f, 'zuegel3') || hatTalent(f, 'schrein3')) && !f.gratisGenutzt && preis >= this.teuerste(f)) return { gratis: true };
    const blutHexer = f.klasse === 'hexer' && !f.reliquie;
    if (blutHexer && f.z.pakt === this.runde) return { verderbnis: 1, pakt: true };
    if (f.kraft >= preis) return { kraft: preis };
    const fehlt = preis - f.kraft;
    // Hexer: 2 Leben je fehlender Kraft (Blutweg: 3 je 2), jede Zahlung gibt Verderbnis
    const blutPreis = hatTalent(f, 'blutweg1') ? Math.ceil(fehlt * 1.5) : fehlt * 2;
    if (blutHexer && f.leben > blutPreis) return { kraft: f.kraft, leben: blutPreis, verderbnis: fehlt };
    // Prozession: einmal pro Gefecht bis zu 2 fehlende Kraft mit 3 Leben
    if (f.reliquie && hatTalent(f, 'prozession1') && !f.prozGenutzt && fehlt <= 2 && f.leben > 3) return { kraft: f.kraft, leben: 3, proz: true };
    // Häretiker: einmal pro Gefecht 1 fehlende Kraft mit 2 Leben
    if (f.ober === 'haeretiker' && fehlt === 1 && !f.blutKraft && f.leben > 2) return { kraft: f.kraft, leben: 2, blutKraft: true };
    return null;
  }
  // Gebannt: nur noch die eigene Fähigkeit (Signatur) und die Grundtechniken
  nutzbar(f, fa) { return !!fa && !f.marionette && !(f.gebannt && !fa.grund && fa.id !== 'sig') && !!this.kosten(f, fa); }
  teuerste(f) { return Math.max(0, ...(f.faeh || []).filter(x => !x.wut).map(x => x.kraft || 0)); }
  bezahlen(f, fa) {
    const k = this.kosten(f, fa) || {};
    if (k.gratis) { f.gratisGenutzt = true; this.log({ art: 'text', n: f.n, text: 'Einmal ohne Kosten' }); }
    if (k.gift) f.giftGenutzt = true;
    if (k.proz) f.prozGenutzt = true;
    if (k.kraft) f.kraft -= k.kraft;
    if (k.wut) { f.wut -= k.wut; this.log({ art: 'wut', n: f.n, wert: f.wut }); }
    if (k.leben) { f.leben -= k.leben; this.log({ art: 'schaden', n: f.n, wert: k.leben, quelle: 'blut', ruest: 0 }); }
    if (k.blutKraft) f.blutKraft = true;
    if (k.verderbnis) { f.verderbnis = (f.verderbnis || 0) + k.verderbnis; this.log({ art: 'verderbnis', n: f.n, wert: f.verderbnis }); }
    return k;
  }
  // Liefert, was als Ziel infrage kommt: { typ: 'keins'|'figur'|'feld', liste }
  faehigkeitZiele(f, von = [f.c, f.r], fa = f.faeh?.[0]) {
    fa = this.faehVon(f, fa);
    if (!fa) return { typ: 'keins', liste: [] };
    const rw = fa.rw || 1, imRw = (g, w = rw) => abstand(g.c, g.r, von[0], von[1]) <= w;
    const sichtbar = g => this.sicht(von[0], von[1], g.c, g.r);
    const feldListe = (w, ok) => {
      const out = [];
      for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) { const d = abstand(c, r, von[0], von[1]); if (d > 0 && d <= w && ok(c, r)) out.push([c, r]); }
      return out;
    };
    const baubar = (c, r) => ['frei', 'krater', 'graben', 'deckung', 'draht', 'hoehe'].includes(this.feld(c, r).typ) && !this.figurAuf(c, r, true) && !this.feld(c, r).kristall;
    switch (fa.art) {
      case 'befehl_fern': case 'befehl_marsch': case 'wall': case 'selbstheilung': case 'wirbel': case 'segen': case 'gas_um': case 'bruellen':
      case 'sammeln': case 'verbergen': case 'unbeugsam': case 'choral': case 'reliquie': case 'prozession': case 'letzte_weihe': case 'pakt': case 'geisseln':
      case 'faehrte': case 'austreibung':
        return { typ: 'keins', liste: [] };
      // Übermenschlich: einmal je Runde reicht
      case 'uebermensch': return { typ: f.buff.schaden ? 'figur' : 'keins', liste: [] };
      case 'aufnahme': return { typ: 'figur', liste: this.angreifbar(f, this.feinde(f).filter(g => imRw(g) && sichtbar(g)), von) };
      case 'blutkonserve': return { typ: 'figur', liste: this.freunde(f).filter(g => abstand(g.c, g.r, von[0], von[1]) === 1 && g.leben < g.max && !g.marionette) };
      case 'falsche_heilung': return { typ: 'figur', liste: [f, ...this.freunde(f)].filter(g => imRw(g) && g.leben < g.max && !g.marionette) };
      case 'zeichenkreis': return { typ: 'feld', liste: feldListe(rw, (c, r) => this.felder[r][c].typ !== 'wand' && this.sicht(von[0], von[1], c, r)) };
      case 'feldzeichen': return { typ: 'feld', liste: feldListe(1, (c, r) => frei(this.felder[r][c].typ)).concat([[von[0], von[1]]]) };
      // Marionette: ein niedergestreckter Leib daneben, egal welcher Seite, der noch nicht bewegt wurde
      case 'marionette': return { typ: 'figur', liste: this.figuren.filter(g => g.nieder && g.c >= 0 && !g.leibVerbraucht && abstand(g.c, g.r, von[0], von[1]) === 1) };
      case 'wirbelhieb': return { typ: this.nahZiele(f, von).length ? 'keins' : 'figur', liste: [] };
      case 'stoss': {
        // Sturmbrecher: Anlauf bis 3 Felder, wenn er noch nicht gelaufen ist
        const anlauf = fa.anlauf && !(this.aktiv === f && this.zustand?.bewegt) && von[0] === f.c && von[1] === f.r;
        if (!anlauf) return { typ: 'figur', liste: this.nahZiele(f, von) };
        const wege = this.wege(f, fa.anlauf, von);
        return { typ: 'figur', liste: this.angreifbar(f, this.feinde(f).filter(g => abstand(g.c, g.r, von[0], von[1]) === 1 || nachbarn(g.c, g.r).some(([x, y]) => wege.has(k(x, y)))), von) };
      }
      case 'durchschlag': case 'amputation': case 'blutung_hieb': case 'stehlen': case 'doppel': case 'hieb_plus':
        return { typ: 'figur', liste: this.nahZiele(f, von) };
      case 'schuss_gezielt': case 'nieten': case 'flaeche_fern': case 'feuer_frei':
        return { typ: 'figur', liste: this.fernZiele(f, von) };
      case 'schuss_nah': return { typ: 'figur', liste: this.fernZiele(f, von, waffeFern(f), Math.min(3, waffeFern(f)?.rw || 0)) };
      case 'attacke': {
        const wege = this.wege(f, rw, von);
        return { typ: 'figur', liste: this.angreifbar(f, this.feinde(f).filter(g => nachbarn(g.c, g.r).some(([x, y]) => wege.has(k(x, y)))), von) };
      }
      case 'schattenschritt':
        return { typ: 'figur', liste: this.angreifbar(f, this.feinde(f).filter(g => imRw(g) && this.schattenFelder(f, g, von).length), von) };
      case 'saugen': case 'pfaenden': case 'fluch': case 'herausfordern':
        return { typ: 'figur', liste: this.angreifbar(f, this.feinde(f).filter(g => imRw(g)), von) };
      case 'grundformel': case 'entfesselt':
        return { typ: 'figur', liste: this.angreifbar(f, this.feinde(f).filter(g => imRw(g) && sichtbar(g)), von) };
      case 'antreiben': return { typ: 'figur', liste: this.freunde(f).filter(g => g.aktiviert && imRw(g)) };
      case 'schutzwort': return { typ: 'figur', liste: this.freunde(f).filter(g => imRw(g) && !g.z.schutz) };
      case 'vorruecken': return { typ: 'figur', liste: this.freunde(f).filter(g => imRw(g) && this.zweitZiele(f, fa, g).length) };
      case 'erste_hilfe': return { typ: 'figur', liste: [f, ...this.freunde(f)].filter(g => abstand(g.c, g.r, von[0], von[1]) <= 1 && (g.leben < g.max || this.hatZustand(g))) };
      case 'naehen': {
        const auchLiegend = hatTalent(f, 'feldlazarett3') && !f.lazarettGenutzt;   // Feldlazarett: einmal auch wer liegen bleiben müsste
        return { typ: 'figur', liste: this.figuren.filter(g => g.team === f.team && g !== f && g.c >= 0 && abstand(g.c, g.r, von[0], von[1]) === 1 && (g.nieder ? !g.keinAufstehen || auchLiegend : g.leben < g.max)) };
      }
      case 'flaeche_brand': case 'gas_feld':
        return { typ: 'feld', liste: feldListe(rw, (c, r) => this.felder[r][c].typ !== 'wand' && this.sicht(von[0], von[1], c, r)) };
      case 'strahl': return { typ: 'feld', liste: feldListe(rw, (c, r) => this.felder[r][c].typ !== 'wand') };
      case 'banner': return { typ: 'feld', liste: feldListe(rw, (c, r) => frei(this.felder[r][c].typ)).concat([[von[0], von[1]]]) };
      case 'barriere': return { typ: 'feld', liste: feldListe(rw, baubar) };
      case 'mauer': return { typ: 'feld', liste: nachbarn(von[0], von[1]).filter(([c, r]) => baubar(c, r)) };
    }
    return { typ: 'keins', liste: [] };
  }
  // Zweiter Schritt einer Fähigkeit (Vorrücken: wohin der Verbündete läuft)
  zweitZiele(f, fa, ziel) {
    fa = this.faehVon(f, fa);
    if (fa?.zweit !== 'feld' || !ziel) return [];
    const out = [];
    for (const [key, w] of this.wege(ziel, 2)) if (w.weg.length > 1) out.push(key.split(',').map(Number));
    return out;
  }
  // Felder, auf die ein Schurke per Schattenschritt neben das Ziel springen kann
  schattenFelder(f, ziel, von = [f.c, f.r]) {
    return nachbarn(ziel.c, ziel.r).filter(([x, y]) => abstand(x, y, von[0], von[1]) <= 3 && frei(this.feld(x, y).typ) && (!this.figurAuf(x, y, true) || (x === von[0] && y === von[1])));
  }
  hatZustand(g) { return ['brand', 'glimmen', 'blutung', 'seuche', 'traenen', 'genietet'].some(z => g.z[z] > 0); }
  // Strahl: Felder von der Figur bis zum Ziel, an der ersten Mauer ist Schluss
  strahlFelder(von, ziel) {
    const out = [];
    for (const [x, y] of [...linie(von[0], von[1], ziel[0], ziel[1]), ziel]) { const fd = this.feld(x, y); if (!fd || GELAENDE[fd.typ].sichtBlock) break; out.push([x, y]); }
    return out;
  }
  // Barriere: das Zielfeld und bis zu zwei weitere in derselben Richtung
  barriereFelder(von, ziel, anzahl = 3) {
    const l = linie(von[0], von[1], ziel[0], ziel[1]), vor = l.length ? l[l.length - 1] : von;
    const [x0, , z0] = wuerfelKoord(...vor), [x1, , z1] = wuerfelKoord(...ziel), dx = x1 - x0, dz = z1 - z0;
    const out = [ziel];
    for (let i = 1; i < anzahl; i++) {
      const [c, r] = versatzVon(x1 + dx * i, z1 + dz * i);
      if (!imFeld(c, r) || !['frei', 'krater', 'graben', 'deckung', 'draht', 'hoehe'].includes(this.feld(c, r).typ) || this.figurAuf(c, r, true)) break;
      out.push([c, r]);
    }
    return out;
  }
  kannFaehigkeit(f, fa) {
    if (!this.aktionFrei(f) || this.zustand.nurAngriff) return false;
    if (!fa) return this.faehListe(f).some(x => this.kannFaehigkeit(f, x));
    fa = this.faehVon(f, fa);
    if (!this.nutzbar(f, fa)) return false;
    const z = this.faehigkeitZiele(f, [f.c, f.r], fa);
    return z.typ === 'keins' || z.liste.length > 0;
  }
  // opt: { fa: Fähigkeits-id, feld: [c, r] für den zweiten Schritt, gas: Gasart }
  faehigkeit(f, ziel, opt = {}) {
    const fa = this.faehVon(f, opt.fa);
    if (!this.kannFaehigkeit(f, fa)) return false;
    const zl = this.faehigkeitZiele(f, [f.c, f.r], fa);
    if (zl.typ === 'figur' && !zl.liste.includes(ziel)) return false;
    if (zl.typ === 'feld' && !zl.liste.some(([c, r]) => c === ziel?.[0] && r === ziel?.[1])) return false;
    if (fa.zweit === 'feld' && !this.zweitZiele(f, fa, ziel).some(([c, r]) => c === opt.feld?.[0] && r === opt.feld?.[1])) return false;
    this.zustand.aktion = true;
    const bez = this.bezahlen(f, fa);
    this.log({ art: 'faehigkeit', n: f.n, name: fa.name, fid: fa.id, fart: fa.art, an: zl.typ === 'figur' ? ziel.n : undefined, feld: zl.typ === 'feld' ? ziel : undefined, kraft: bez.kraft || 0, blut: bez.leben || 0 });
    const rund = (c, r) => [[c, r], ...nachbarn(c, r)].filter(([x, y]) => imFeld(x, y));
    const umkreis = (w, liste) => liste.filter(g => abstand(g.c, g.r, f.c, f.r) <= w);
    const zeit = f.ober === 'freistaat' ? 1 : 0; // Wissenschaft: Gas und Brand halten länger
    const gasArt = () => (fa.wahl || f.unter === 'baphomet') && GAS[opt.gas] ? opt.gas : 'chlor';
    switch (fa.art) {
      // --- Anführer ---
      case 'befehl_fern': for (const g of umkreis(hatTalent(f, 'feldherr1') ? 4 : 3, [f, ...this.freunde(f)])) g.buff.fern = 1; break;
      case 'befehl_marsch': for (const g of [f, ...this.freunde(f)]) { g.buff.bew = 1; g.buff.nah = 1; } break;
      case 'antreiben': ziel.aktiviert = false; this.log({ art: 'text', n: ziel.n, text: 'noch einmal' }); break;
      case 'sammeln':
        for (const g of umkreis(2, [f, ...this.freunde(f)])) { this.heilen(g, 2, f); if (g.z.verwirrt || g.z.genietet) { g.z.verwirrt = 0; g.z.genietet = 0; this.log({ art: 'text', n: g.n, text: 'gesammelt' }); } }
        break;
      case 'vorruecken': {
        const w = this.wege(ziel, 2).get(k(...opt.feld));
        if (w) { const felder = this.zustand.felder; this.laufen(ziel, w.weg); this.zustand.felder = felder; }
        break;
      }
      case 'banner': {
        const [c, r] = ziel;
        this.banner = (this.banner || []).filter(b => b.team !== f.team);
        this.banner.push({ c, r, team: f.team, bis: this.runde + (hatTalent(f, 'feldherr3') ? 2 : 1) });
        for (const g of [f, ...this.freunde(f)]) g.bannerGerettet = false;
        this.log({ art: 'banner', c, r, team: f.team });
        break;
      }
      // --- Krieger ---
      case 'wall': f.z.wall = 1; break;
      case 'stoss': {
        // Sturmbrecher: erst anstürmen
        if (abstand(f.c, f.r, ziel.c, ziel.r) > 1) {
          const wege = this.wege(f, fa.anlauf || 0);
          let best = null;
          for (const [x, y] of nachbarn(ziel.c, ziel.r)) { const w = wege.get(k(x, y)); if (w && (!best || w.kosten < best.kosten)) best = w; }
          if (best && best.weg.length > 1) { this.laufen(f, best.weg); this.zustand.bewegt = true; }
          if (f.nieder || ziel.nieder || abstand(f.c, f.r, ziel.c, ziel.r) !== 1) break;
        }
        const hinten = nachbarn(ziel.c, ziel.r).filter(([x, y]) => abstand(x, y, f.c, f.r) === 2);
        const t = this.nahkampf(f, ziel, { schaden: fa.bonus || 0, wut: !this.zustand.wutSparen });
        // Sturmbrecher: der Gegner direkt dahinter bekommt den Stoß mit ab
        if (t.treffer && hatTalent(f, 'sturmbrecher3') && !f.nieder) {
          const h = hinten.map(([x, y]) => this.figurAuf(x, y)).find(g => g && g.team !== f.team);
          if (h) { this.log({ art: 'text', n: h.n, text: 'Stoß trifft auch ihn' }); this.nahkampf(f, h, { wut: false }); }
        }
        if (t.treffer && !ziel.nieder) {
          ziel.z.genietet = 1;
          const weg = hinten.filter(([x, y]) => !GELAENDE[this.feld(x, y).typ].blockiert && !this.figurAuf(x, y, true));
          if (weg.length) { const [x, y] = weg[0]; this.log({ art: 'laufen', n: ziel.n, weg: [[ziel.c, ziel.r], [x, y]], gestossen: true }); ziel.c = x; ziel.r = y; }
        }
        // Schrein: der Reliquienstoß trifft auch einen zweiten Gegner direkt neben ihm
        if (f.reliquie && hatTalent(f, 'schrein2') && !f.nieder) { const z2 = this.nahZiele(f).find(g => g !== ziel); if (z2) this.nahkampf(f, z2, { schaden: fa.bonus || 0, wut: false }); }
        break;
      }
      case 'herausfordern':
        if (this.kontrolle(f, ziel, 0, 'gefordert')) { ziel.z.gefordert = f.n + 1; this.log({ art: 'zustand', n: ziel.n, z: 'gefordert' }); }
        break;
      case 'unbeugsam': this.heilen(f, 3); f.z.unbeugsam = 1; this.log({ art: 'zustand', n: f.n, z: 'unbeugsam' }); break;
      case 'selbstheilung': this.heilen(f, fa.wert || 5); if (fa.wutDazu) this.wutDazu(f, fa.wutDazu); break;
      case 'wirbel': for (const g of this.nahZiele(f)) this.schaden(g, fa.wert || 4, { quelle: 'magie', von: f }); this.log({ art: 'wirbel', n: f.n }); break;
      case 'mauer': { const [c, r] = ziel; this.feld(c, r).typ = 'wand'; this.log({ art: 'mauer', c, r }); break; }
      // --- Berserker ---
      case 'attacke': {
        const wege = this.wege(f, fa.rw || 4);
        let best = null;
        for (const [x, y] of nachbarn(ziel.c, ziel.r)) { const w = wege.get(k(x, y)); if (w && (!best || w.kosten < best.kosten)) best = w; }
        if (best && best.weg.length > 1) { this.laufen(f, best.weg); this.zustand.bewegt = true; }
        if (!f.nieder && !ziel.nieder && abstand(f.c, f.r, ziel.c, ziel.r) === 1) this.nahkampf(f, ziel, { wuerfel: 1, wut: !this.zustand.wutSparen });
        // Schneller Überfall: danach noch ein paar Felder, ohne Hieb beim Loslösen
        if (fa.loesen && !f.nieder && this.aktiv === f) {
          this.zustand.ohneHieb = true; this.zustand.nochmal = true;
          if (this.zustand.bewegt && !this.zustand.gerannt) { this.zustand.bewegt = false; this.zustand.nachlauf = fa.loesen; }
        }
        break;
      }
      case 'durchschlag': this.nahkampf(f, ziel, { ohneRuestung: true, schaden: fa.bonus || 0, wut: !this.zustand.wutSparen }); break;
      case 'doppel': { this.nahkampf(f, ziel, { wut: false }); const z2 = ziel.nieder ? this.nahZiele(f)[0] : ziel; if (z2 && !f.nieder) this.nahkampf(f, z2, { wut: false }); break; }
      case 'wirbelhieb': for (const g of this.nahZiele(f)) if (!f.nieder && !g.nieder) this.nahkampf(f, g, { wut: !this.zustand.wutSparen }); this.log({ art: 'wirbel', n: f.n }); break;
      case 'bruellen': for (const g of umkreis(2, this.feinde(f))) if (this.kontrolle(f, g, 0, 'verwirrt')) { g.z.verwirrt = 1; this.log({ art: 'zustand', n: g.n, z: 'verwirrt' }); } break;
      case 'amputation': { const t = this.nahkampf(f, ziel, { schaden: 2 }); if (t.treffer && ziel.nieder) ziel.keinAufstehen = true; break; }
      case 'hieb_plus': this.nahkampf(f, ziel, { wuerfel: 1, schaden: 1 }); break;
      case 'geisseln': this.log({ art: 'schaden', n: f.n, wert: 1, quelle: 'blutung', ruest: 0 }); f.leben = Math.max(1, f.leben - 1); this.wutDazu(f, 2); break;
      // --- Schurke ---
      case 'verbergen': f.z.verborgen = 2; this.log({ art: 'zustand', n: f.n, z: 'verborgen' }); break;
      case 'blutung_hieb': { const t = this.nahkampf(f, ziel); if (t.treffer && !ziel.nieder) { ziel.z.blutung = 3 + (hatTalent(f, 'giftmischer1') ? 1 : 0); this.log({ art: 'zustand', n: ziel.n, z: 'blutung' }); } break; }
      case 'stehlen': {
        const t = this.nahkampf(f, ziel);
        if (t.treffer && ziel.hilfsFrei) { ziel.hilfsFrei = false; this.beute[f.team].taler += 10; this.log({ art: 'zustand', n: ziel.n, z: 'bestohlen' }); }
        // Giftmischer: nimmt auch 1 Kraft
        if (t.treffer && hatTalent(f, 'giftmischer2') && ziel.kraft > 0) { ziel.kraft--; this.log({ art: 'text', n: ziel.n, text: '−1 Kraft' }); }
        break;
      }
      case 'schattenschritt': {
        const platz = this.schattenFelder(f, ziel).sort((a, b) => abstand(a[0], a[1], f.c, f.r) - abstand(b[0], b[1], f.c, f.r))[0];
        if (platz && (platz[0] !== f.c || platz[1] !== f.r)) { this.log({ art: 'laufen', n: f.n, weg: [[f.c, f.r], platz], schatten: true }); f.c = platz[0]; f.r = platz[1]; this.zustand.bewegt = true; }
        if (!ziel.nieder) this.nahkampf(f, ziel, { hinterhalt: true });
        break;
      }
      // --- Schütze ---
      case 'schuss_gezielt': this.angriff(f, ziel, 'fern', this.gezieltOpt(f, fa)); break;
      case 'flaeche_fern': { const ziele = [ziel, ...this.feinde(f).filter(g => g !== ziel && abstand(g.c, g.r, ziel.c, ziel.r) === 1)]; for (const g of ziele) if (!g.nieder) this.angriff(f, g, 'fern', { wuerfel: -1 }); break; }
      case 'nieten': { const t = this.angriff(f, ziel, 'fern'); if (t.treffer && !ziel.nieder) { ziel.z.genietet = 1; this.log({ art: 'zustand', n: ziel.n, z: 'genietet' }); } break; }
      case 'schuss_nah': this.angriff(f, ziel, 'fern', { wuerfel: 2 }); break;
      case 'feuer_frei': {
        this.angriff(f, ziel, 'fern', { wuerfel: -1 });
        const z2 = ziel.nieder ? this.fernZiele(f)[0] : ziel;
        if (z2 && !f.nieder) this.angriff(f, z2, 'fern', { wuerfel: -1 });
        break;
      }
      // --- Heiler ---
      case 'erste_hilfe': this.heilen(ziel, fa.wert || 2, f); break;
      case 'naehen':
        if (ziel.nieder) {
          if (ziel.keinAufstehen) { ziel.keinAufstehen = false; f.lazarettGenutzt = true; }
          ziel.nieder = false; ziel.leben = Math.min(ziel.max, (fa.wert || 5) + (hatTalent(f, 'feldlazarett1') ? 1 : 0)); ziel.aktiviert = true; this.log({ art: 'aufstehen', n: ziel.n, wert: ziel.leben });
        }
        else this.heilen(ziel, fa.wert || 5, f);
        break;
      case 'segen': for (const g of umkreis(2, [f, ...this.freunde(f)])) { this.heilen(g, fa.wert || 3, f); g.buff.alle = 1; } break;
      case 'schutzwort': {
        ziel.z.schutz = f.n + 1; this.log({ art: 'zustand', n: ziel.n, z: 'schutz' });
        // Hüter: auch ein zweiter Verbündeter in Reichweite, der am meisten verloren hat
        if (hatTalent(f, 'hueter1')) {
          const z2 = this.freunde(f).filter(g => g !== ziel && !g.z.schutz && abstand(g.c, g.r, f.c, f.r) <= (fa.rw || 3)).sort((a, b) => a.leben / a.max - b.leben / b.max)[0];
          if (z2) { z2.z.schutz = f.n + 1; this.log({ art: 'zustand', n: z2.n, z: 'schutz' }); }
        }
        break;
      }
      case 'choral': for (const g of [f, ...this.freunde(f)]) { g.buff.bew = 1; g.buff.nah = 1; this.heilen(g, 2, f); } break;
      // --- Magier ---
      case 'grundformel': {
        const w = this.wurf(f.buff.alle - (f.z.fluch ? 1 : 0) - (this.hueterDruck(f) ? 1 : 0) + this.zonenWuerfel(f).w, f.w.wille - 2);
        this.log({ art: 'wurf', n: f.n, probe: fa.name, ...w });
        if (w.erfolg) this.schaden(ziel, (fa.wert || 2) + (w.krit ? 2 : 0), { quelle: 'magie', von: f, ohneRuestung: true });
        else this.log({ art: 'text', n: f.n, text: 'Formel verpufft' });
        break;
      }
      case 'flaeche_brand': {
        const felder = this.flaecheFelder(f, ...ziel);
        for (const [x, y] of felder) { const g = this.figurAuf(x, y); if (g) { this.schaden(g, 3, { quelle: 'brand', von: f }); if (!g.nieder && g.unter !== 'ballisticum') { g.z.brand = 2 + zeit; this.log({ art: 'zustand', n: g.n, z: 'brand' }); } } }
        this.log({ art: 'feuer', felder });
        break;
      }
      case 'gas_um': this.gasLegen(nachbarn(f.c, f.r), gasArt(), f.team, 2 + zeit, { faehigkeit: true }); break;
      case 'gas_feld': this.gasLegen(this.flaecheFelder(f, ...ziel), gasArt(), f.team, 2 + zeit, { faehigkeit: true }); break;
      case 'pfaenden':
        if (this.kontrolle(f, ziel)) { ziel.gebannt = true; ziel.hilfsFrei = false; this.beute[f.team].taler += fa.taler ?? 0; this.log({ art: 'zustand', n: ziel.n, z: 'gepfaendet' }); }
        break;
      case 'strahl': {
        const felder = this.strahlFelder([f.c, f.r], ziel);
        this.log({ art: 'strahl', n: f.n, felder });
        for (const [x, y] of felder) { const g = this.figurAuf(x, y); if (g && g !== f) this.schaden(g, fa.wert || 3, { quelle: 'magie', von: f, ohneRuestung: true }); }
        break;
      }
      case 'barriere': {
        this.barrieren = this.barrieren || [];
        for (const [c, r] of this.barriereFelder([f.c, f.r], ziel, hatTalent(f, 'bannkundiger3') ? 4 : 3)) { this.barrieren.push({ c, r, alt: this.feld(c, r).typ, bis: this.runde + 1 }); this.feld(c, r).typ = 'wand'; this.log({ art: 'mauer', c, r }); }
        break;
      }
      // --- Hexer ---
      case 'saugen': {
        const s = Math.min(fa.wert || 4, ziel.leben);
        this.schaden(ziel, fa.wert || 4, { quelle: 'magie', von: f, ohneRuestung: true });
        const schwach = umkreis(fa.rw || 4, [f, ...this.freunde(f)]).sort((a, b) => (a.leben / a.max) - (b.leben / b.max))[0];
        if (schwach) this.heilen(schwach, s);
        if (hatTalent(f, 'blutweg2') && schwach !== f) this.heilen(f, s);   // Blutweg: heilt auch ihn selbst
        break;
      }
      case 'fluch': {
        if (this.kontrolle(f, ziel)) { ziel.z.fluch = 2; this.log({ art: 'zustand', n: ziel.n, z: 'fluch' }); }
        // Zügel: ein zweiter Gegner in Reichweite, der noch nicht verflucht ist
        if (hatTalent(f, 'zuegel2')) {
          const z2 = this.angreifbar(f, this.feinde(f).filter(g => g !== ziel && !g.z.fluch && abstand(g.c, g.r, f.c, f.r) <= (fa.rw || 4))).sort((a, b) => abstand(a.c, a.r, f.c, f.r) - abstand(b.c, b.r, f.c, f.r))[0];
          if (z2 && this.kontrolle(f, z2)) { z2.z.fluch = 2; this.log({ art: 'zustand', n: z2.n, z: 'fluch' }); }
        }
        break;
      }
      case 'entfesselt': {
        const rings = this.figuren.filter(g => g !== f && g !== ziel && !g.nieder && g.c >= 0 && abstand(g.c, g.r, ziel.c, ziel.r) === 1);
        this.schaden(ziel, fa.wert || 5, { quelle: 'magie', von: f, ohneRuestung: true });
        for (const g of rings) this.schaden(g, 2, { quelle: 'magie', von: f, ohneRuestung: true });
        this.log({ art: 'feuer', felder: rund(ziel.c, ziel.r) });
        break;
      }
      case 'pakt': f.z.pakt = this.runde; this.log({ art: 'zustand', n: f.n, z: 'pakt' }); break;
      // --- Neue Varianten ---
      case 'faehrte': case 'aufnahme':
        for (const g of fa.art === 'aufnahme' ? [ziel] : umkreis(fa.rw || 5, this.feinde(f))) {
          if (g.z.verborgen) { g.z.verborgen = 0; this.log({ art: 'text', n: g.n, text: 'aufgedeckt' }); }
          g.z.deckung = false; g.z.erkannt = this.runde; g.z.erkanntVon = f.team;
          this.log({ art: 'zustand', n: g.n, z: 'erkannt' });
        }
        break;
      case 'austreibung':
        for (const g of umkreis(fa.rw || 3, this.feinde(f))) if (this.kontrolle(f, g, 0, 'verwirrt')) {
          g.z.verwirrt = 1; this.log({ art: 'zustand', n: g.n, z: 'verwirrt' });
          if (g.ober === 'haeretiker') this.schaden(g, 3, { quelle: 'magie', von: f, ohneRuestung: true });
        }
        break;
      case 'zeichenkreis': case 'feldzeichen': {
        const [c, r] = ziel;
        for (const z of (this.zonen || []).filter(z => z.team === f.team && z.art === fa.art)) this.log({ art: 'zoneWeg', c: z.c, r: z.r, typ: z.art });
        this.zonen = (this.zonen || []).filter(z => !(z.team === f.team && z.art === fa.art));
        this.zonen.push({ c, r, team: f.team, art: fa.art, bis: this.runde + 1 });
        this.log({ art: 'zone', c, r, team: f.team, typ: fa.art, n: f.n });
        break;
      }
      case 'blutkonserve': this.heilen(ziel, fa.wert || 6, f); ziel.konserve = (ziel.konserve || 0) + 1; this.log({ art: 'zustand', n: ziel.n, z: 'konserve' }); break;
      case 'falsche_heilung': this.heilen(ziel, fa.wert || 4, f); this.log({ art: 'text', n: ziel.n, text: 'Die Wunde schließt sich schwarz' }); break;
      case 'uebermensch': f.buff.bew += 2; f.buff.schaden = 2; this.log({ art: 'zustand', n: f.n, z: 'uebermensch' }); break;
      case 'marionette': {
        ziel.marionette = { team: ziel.team, bis: this.runde + 2 };
        ziel.team = f.team; ziel.nieder = false; ziel.leben = 3; ziel.aktiviert = true;
        ziel.leibVerbraucht = true; ziel.keinAufstehen = true; ziel.hilfsFrei = false; ziel.kraft = 0; ziel.wut = 0; ziel.kristalle = 0;
        for (const z of ['brand', 'glimmen', 'blutung', 'seuche', 'genietet', 'verwirrt', 'fluch', 'verborgen', 'gefordert', 'schutz', 'wall', 'unbeugsam']) ziel.z[z] = 0;
        ziel.z.deckung = false;
        this.log({ art: 'aufstehen', n: ziel.n, wert: 3, team: f.team, marionette: true });
        break;
      }
      // --- Reliquienträger ---
      case 'reliquie':
        for (const g of umkreis(fa.rw || 3, this.feinde(f))) if (this.kontrolle(f, g, g.ober === 'haeretiker' ? -1 : 0, 'verwirrt')) { g.z.verwirrt = 1; this.log({ art: 'zustand', n: g.n, z: 'verwirrt' }); }
        break;
      case 'prozession': for (const g of umkreis(2, hatTalent(f, 'prozession2') ? [f, ...this.freunde(f)] : this.freunde(f))) { g.buff.wille += 1; g.buff.alle = 1; } break;
      case 'letzte_weihe': for (const g of umkreis(3, this.feinde(f))) if (g.ober === 'haeretiker') this.schaden(g, fa.wert || 4, { quelle: 'magie', von: f, ohneRuestung: true }); break;
    }
    if (!fa.grund) {
      // Reliquienwurf: die Reliquie antwortet nicht immer nur den Eigenen
      if (f.reliquie && !f.nieder) {
        const w = this.w6(), grenze = (fa.art === 'letzte_weihe' ? 3 : 2) - (hatTalent(f, 'prozession3') ? 1 : 0);
        this.log({ art: 'text', n: f.n, text: `Reliquienwurf ${w}` });
        if (w <= grenze) { for (const g of umkreis(3, this.feinde(f))) g.buff.alle = 1; this.log({ art: 'text', n: f.n, text: 'Gegenreaktion: Gegner in 3 Feldern +1 Würfel' }); }
      }
      // Schutzzeichen des Kalifats: Verbündete in 2 Feldern +1 Wille
      if (f.ober === 'kalifat') for (const g of umkreis(2, this.freunde(f))) g.buff.siegel = 1;
      // Vorkämpfer: einmal pro Gefecht nach einer Fähigkeit noch ein Angriff
      if (hatTalent(f, 'vorkaempfer3') && !f.vorkGenutzt && this.aktiv === f && !f.nieder) { this.zustand.aktion = false; this.zustand.nurAngriff = true; this.zustand.nochmal = true; }
    }
    // Übermenschlich kostet keine Aktion
    if (fa.art === 'uebermensch' && this.aktiv === f && !f.nieder) { this.zustand.aktion = false; this.zustand.nochmal = true; }
    // Giftmischer: das Verbergen hat die Aktion nicht verbraucht
    if (bez.gift && this.aktiv === f) { this.zustand.aktion = false; this.zustand.nochmal = true; this.log({ art: 'text', n: f.n, text: 'Giftmischer: Aktion bleibt frei' }); }
    if (!this.pruefeEnde()) this.aktivPruefen();
    return true;
  }

  // ---------- Hilfsmittel ----------
  hilfsZiele(f, von = [f.c, f.r]) {
    const i = AUSRUESTUNG[f.ausr.hilfs]; if (!i) return { typ: 'keins', liste: [] };
    if (i.art === 'verband') return { typ: 'figur', liste: [f, ...this.freunde(f)].filter(g => abstand(g.c, g.r, von[0], von[1]) <= 1 && g.leben < g.max) };
    if (i.art === 'schnaps') return { typ: 'keins', liste: [] };
    const out = [];
    for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) if (abstand(c, r, von[0], von[1]) <= i.rw && abstand(c, r, von[0], von[1]) > 0 && !GELAENDE[this.felder[r][c].typ].sichtBlock && this.sicht(von[0], von[1], c, r)) out.push([c, r]);
    return { typ: 'feld', liste: out };
  }
  kannHilfs(f) { if (!this.aktionFrei(f) || this.zustand.nurAngriff || f.marionette || !f.hilfsFrei || !f.ausr.hilfs) return false; const z = this.hilfsZiele(f); return z.typ === 'keins' || z.liste.length > 0; }
  hilfsmittel(f, ziel) {
    if (!this.kannHilfs(f)) return false;
    const i = AUSRUESTUNG[f.ausr.hilfs], zl = this.hilfsZiele(f);
    if (zl.typ === 'figur' && !zl.liste.includes(ziel)) return false;
    if (zl.typ === 'feld' && !zl.liste.some(([c, r]) => c === ziel?.[0] && r === ziel?.[1])) return false;
    this.zustand.aktion = true; f.hilfsFrei = false;
    this.log({ art: 'hilfs', n: f.n, name: i.name, feld: zl.typ === 'feld' ? ziel : undefined, an: zl.typ === 'figur' ? ziel.n : undefined });
    if (i.art === 'verband') this.heilen(ziel, i.wert);
    else if (i.art === 'schnaps') { f.buff.alle = 1; f.buff.wille = 2; }
    else if (i.art === 'rauch') { const [c, r] = ziel; for (const [x, y] of [[c, r], ...nachbarn(c, r)]) this.feld(x, y).rauch = 2; this.log({ art: 'rauch', felder: [[c, r], ...nachbarn(c, r)] }); }
    else if (i.art === 'granate') {
      const [c, r] = ziel, w = this.wurf(0, f.w.fern);
      this.log({ art: 'wurf', n: f.n, probe: 'Granate', ...w });
      if (w.erfolg) {
        this.log({ art: 'explosion', c, r });
        for (const [x, y] of [[c, r], ...nachbarn(c, r)]) { const g = this.figurAuf(x, y); if (g) this.schaden(g, i.schaden + (w.krit ? 2 : 0), { quelle: 'granate', von: f }); }
      } else this.log({ art: 'text', n: f.n, text: 'Blindgänger' });
    }
    if (!this.pruefeEnde()) this.aktivPruefen();
    return true;
  }

  // ---------- Frontlinie ----------
  // Wer steht im Abschnitt an der Front? a zählt ab der eigenen vordersten Reihe nach vorn, b ebenso in die andere Richtung.
  frontZaehlen(s) {
    const L = this.front[s], n = { a: 0, b: 0 };
    for (const f of this.figuren) {
      if (f.nieder || f.c < 0 || abschnitt(f.c) !== s) continue;
      if (f.team === 'a' && f.r <= L) n.a++;
      if (f.team === 'b' && f.r >= L - 1) n.b++;
    }
    return n;
  }
  gebiet() {
    const g = { a: 0, b: 0 };
    for (const L of this.front) { g.a += REIHEN - L; g.b += L; }
    return g;
  }
  // Am Rundenende: in jedem Abschnitt schiebt die stärkere Seite die Front eine Reihe vor. Gibt true zurück, wenn das Gefecht endet.
  frontRunde() {
    for (let s = 0; s < 3; s++) {
      const n = this.frontZaehlen(s);
      const dir = n.a > n.b ? -1 : n.b > n.a ? 1 : 0;
      if (!dir) continue;
      this.front[s] = Math.max(FRONT_MIN, Math.min(FRONT_MAX, this.front[s] + dir));
      this.log({ art: 'front', abschnitt: s, reihe: this.front[s], team: dir < 0 ? 'a' : 'b' });
    }
    const gb = this.gebiet();
    this.log({ art: 'gebiet', a: gb.a, b: gb.b, front: [...this.front] });
    this.breiteFront = this.breiteFront || { a: false, b: false };
    if (this.front.every(L => L < FRONT_START)) this.breiteFront.a = true;
    if (this.front.every(L => L > FRONT_START)) this.breiteFront.b = true;
    const durchA = this.front.some(L => L <= FRONT_MIN), durchB = this.front.some(L => L >= FRONT_MAX);
    if (durchA || durchB) {
      const sieger = durchA && !durchB ? 'a' : durchB && !durchA ? 'b' : gb.a > gb.b ? 'a' : gb.b > gb.a ? 'b' : 'unentschieden';
      this.ende = { sieger, grund: 'durchbruch', gebiet: gb };
      this.aktiv = null; this.zustand = null;
      this.marionettenLoesen(); this.log({ art: 'ende', ...this.ende });
      return true;
    }
    return false;
  }
  // Wer steht an den Stellungen? Gezählt wird auf dem Feld und direkt daneben.
  stellungHalter(s) {
    const n = { a: 0, b: 0 };
    for (const f of this.figuren) if (!f.nieder && f.c >= 0 && abstand(f.c, f.r, s.c, s.r) <= 1) n[f.team]++;
    return n;
  }
  stellungenPruefen() {
    for (const s of this.stellungen || []) {
      const n = this.stellungHalter(s), neu = n.a > n.b ? 'a' : n.b > n.a ? 'b' : s.team;
      if (neu !== s.team) { s.team = neu; this.log({ art: 'stellung', c: s.c, r: s.r, team: neu }); }
    }
  }
  // ---------- Ende ----------
  pruefeEnde() {
    if (this.ende) return true;
    if (this.phase === 'kampf') this.stellungenPruefen();
    const a = this.stehend('a').length, b = this.stehend('b').length;
    if (a && b) return false;
    this.ende = { sieger: a ? 'a' : b ? 'b' : 'unentschieden', grund: 'vernichtet' };
    if (this.mission === 'bergung') this.kristalleAmEnde(this.ende.sieger);
    this.aktiv = null; this.zustand = null;
    this.marionettenLoesen(); this.log({ art: 'ende', ...this.ende });
    return true;
  }
  kristalleAmEnde(sieger) {
    const zaehl = t => this.figuren.filter(f => f.team === t && !f.nieder).reduce((s, f) => s + f.kristalle, 0);
    this.ende.kristalle = { a: zaehl('a'), b: zaehl('b') };
    // Wer das Feld hält, sammelt ein, was noch im Schlamm liegt
    if (sieger === 'a' || sieger === 'b') for (const zeile of this.felder) for (const x of zeile) if (x.kristall) { this.ende.kristalle[sieger]++; x.kristall = false; }
  }
  endePunkte() {
    const wert = t => this.stehend(t).reduce((s, f) => s + 1 + (f.klasse === 'anfuehrer' ? 1 : 0) + f.leben / f.max, 0);
    let a = wert('a'), b = wert('b');
    if (this.front) {
      // Mehr Gebiet entscheidet; nur bei Gleichstand zählt, wer besser dasteht
      const gb = this.gebiet();
      this.ende = { sieger: gb.a !== gb.b ? (gb.a > gb.b ? 'a' : 'b') : Math.abs(a - b) < 0.01 ? 'unentschieden' : a > b ? 'a' : 'b', grund: 'front', gebiet: gb };
      this.aktiv = null; this.zustand = null;
      this.marionettenLoesen(); this.log({ art: 'ende', ...this.ende });
      return;
    }
    if (this.stellungen?.length) {
      // Punkte entscheiden; nur bei Gleichstand zählt, wer besser dasteht
      this.ende = { sieger: this.punkte.a !== this.punkte.b ? (this.punkte.a > this.punkte.b ? 'a' : 'b') : Math.abs(a - b) < 0.01 ? 'unentschieden' : a > b ? 'a' : 'b', grund: 'stellungen', punkte: { ...this.punkte } };
      this.aktiv = null; this.zustand = null;
      this.marionettenLoesen(); this.log({ art: 'ende', ...this.ende });
      return;
    }
    if (this.mission === 'bergung') {
      const ka = this.figuren.filter(f => f.team === 'a' && !f.nieder).reduce((s, f) => s + f.kristalle, 0), kb = this.figuren.filter(f => f.team === 'b' && !f.nieder).reduce((s, f) => s + f.kristalle, 0);
      a += ka * 3; b += kb * 3;
    }
    this.ende = { sieger: Math.abs(a - b) < 0.01 ? 'unentschieden' : a > b ? 'a' : 'b', grund: 'zeit' };
    if (this.mission === 'bergung') { this.ende.kristalle = { a: 0, b: 0 }; for (const f of this.figuren) if (!f.nieder) this.ende.kristalle[f.team] += f.kristalle; }
    this.aktiv = null; this.zustand = null;
    this.marionettenLoesen(); this.log({ art: 'ende', ...this.ende });
  }
}

// ---------- Speichern und Laden ----------
// Ein Gefecht als reines Datenobjekt (ohne Verweise auf Charakterdaten), klein genug für den Spielstand.
export function gefechtSichern(g) {
  const d = { ...g, figuren: g.figuren.map(f => { const x = { ...f }; delete x.def; return x; }), aktiv: g.aktiv ? g.aktiv.n : null, ereignisse: [] };
  return JSON.parse(JSON.stringify(d));
}
export function gefechtLaden(d) {
  const g = Object.create(Gefecht.prototype);
  Object.assign(g, JSON.parse(JSON.stringify(d)));
  for (const f of g.figuren) {
    f.def = CHARAKTERE[f.id];
    if (!f.faeh) {
      // Gefecht aus der Zeit vor den Klassen: Fähigkeit schon benutzt heißt eine Ladung weniger Kraft
      g.klasseAusstatten(f);
      if (f.faehigkeitFrei === false) f.kraft = Math.max(0, f.kraftMax - (f.faeh[0]?.kraft || 1));
      delete f.faehigkeitFrei; f.buff.siegel = f.buff.siegel || 0;
    }
  }
  g.aktiv = d.aktiv == null ? null : g.figuren[d.aktiv];
  g.ereignisse = [];
  return g;
}
