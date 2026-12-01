// Spiellogik ohne Oberfläche: Zustand + Zeit/Aktion → neuer Zustand.
// Ruhiges Aufbauspiel: Felder aus dem Nebel holen, Gebäude bauen und ausbauen. Kein Zeitdruck.
import { NACHBARN, abstand, zufall } from './hex.js?v=0.2.2';
import { inselErzeugen, inselRadius, GELAENDE } from './welt.js?v=0.2.2';
import { effekte } from './meta.js?v=0.2.2';

export const SCHRITT = 0.25;
export const ESSEN = 0.06;            // Nahrung pro Person und Sekunde
export const RES = ['holz', 'stein', 'nahrung', 'licht'];
export const RES_NAME = { holz: 'Holz', stein: 'Stein', nahrung: 'Nahrung', licht: 'Licht' };
export const MAX_STUFE = 10;

export const GEBAEUDE = {
  feuer: { name: 'Lagerfeuer', wohnen: 2, prod: { licht: 0.25 }, lager: 40, ausbau: { holz: 20, stein: 5 }, text: 'Das Herz des Dorfs: etwas Licht, zwei Schlafplätze und ein kleiner Vorrat.' },
  holz: { name: 'Holzfäller', auf: ['wald'], kosten: { holz: 6 }, steigt: 1.65, arbeit: 2, prod: { holz: 0.35 }, nachbar: { wald: 0.25 }, text: 'Holz. Jeder Wald daneben bringt +25 %.' },
  acker: { name: 'Acker', auf: ['wiese'], kosten: { holz: 8 }, steigt: 1.6, arbeit: 2, prod: { nahrung: 0.3 }, nachbar: { wasser: 0.5, acker: 0.15 }, text: 'Nahrung. Wasser daneben bringt +50 %, jeder Acker daneben +15 %.' },
  huette: { name: 'Hütte', auf: ['wiese'], kosten: { holz: 12 }, steigt: 1.6, wohnen: 3, text: 'Platz für 3 Leute, jede Ausbaustufe einen mehr.' },
  stein: { name: 'Steinbruch', auf: ['fels'], kosten: { holz: 25 }, steigt: 1.7, arbeit: 2, prod: { stein: 0.2 }, nachbar: { fels: 0.25 }, text: 'Stein. Jeder Fels daneben bringt +25 %.' },
  steg: { name: 'Fischersteg', auf: ['wasser'], kosten: { holz: 20 }, steigt: 1.7, arbeit: 1, prod: { nahrung: 0.45 }, nachbar: { wasser: 0.15 }, text: 'Nahrung aus dem Wasser. Jedes Wasser daneben bringt +15 %.' },
  laterne: { name: 'Laterne', auf: ['wiese', 'fels', 'wald'], kosten: { holz: 15, stein: 8 }, steigt: 1.7, arbeit: 1, prod: { licht: 0.3 }, nachbar: { laterne: 0.2 }, text: 'Licht zum Lichten des Nebels. Jede Laterne daneben bringt +20 %.' },
  lager: { name: 'Lager', auf: ['wiese', 'fels', 'wald'], kosten: { holz: 30, stein: 15 }, steigt: 1.75, lager: 120, text: 'Mehr Platz für Holz, Stein und Nahrung.' },
  schrein: { name: 'Schrein', auf: ['wiese', 'fels'], kosten: { holz: 80, stein: 60 }, steigt: 2.2, global: 0.1, text: 'Alle Gebäude +10 %, jede Ausbaustufe weitere +10 %.' },
};
export const BAU_REIHE = ['holz', 'acker', 'huette', 'stein', 'steg', 'laterne', 'lager', 'schrein'];
const NAHRUNG_BAU = new Set(['acker', 'steg']);

const NAMEN = ['Mira', 'Ole', 'Fenja', 'Jarne', 'Liv', 'Bent', 'Hella', 'Taro', 'Ylva', 'Kasimir', 'Rune', 'Edda', 'Fiete', 'Ida', 'Malte', 'Nele',
  'Hauke', 'Wiebke', 'Lasse', 'Frida', 'Tjark', 'Inka', 'Joost', 'Marit', 'Arvid', 'Svea', 'Jesper', 'Linnea', 'Bo', 'Greta', 'Enno', 'Smilla',
  'Keno', 'Talea', 'Henrik', 'Merle', 'Piet', 'Alva', 'Lenz', 'Ronja', 'Thore', 'Elin', 'Momme', 'Kaja', 'Ivo', 'Tilda', 'Rasmus', 'Femke', 'Jorin', 'Lotta'];

// ---------- Aufgaben für den Anfang ----------
export const anzahl = (z, typ) => z.felder.reduce((n, f) => n + (f.bau === typ ? 1 : 0), 0);
export const AUFGABEN = [
  { id: 'lichten', titel: 'Lichte den Nebel', text: 'Wähle unten „Licht“ und klicke auf ein Nebelfeld direkt am Feuer. Licht bekommst du vom Lagerfeuer. Lichte zwei Felder.', ziel: z => z.stats.gelichtet >= 2, fortschritt: z => [Math.min(2, z.stats.gelichtet), 2], belohnung: { holz: 10 }, frei: ['holz'] },
  { id: 'holz', titel: 'Holz schlagen', text: 'Baue einen Holzfäller auf ein Waldfeld. Je mehr Wald daneben liegt, desto mehr Holz bringt er.', ziel: z => anzahl(z, 'holz') >= 1, belohnung: { holz: 8, nahrung: 10 }, frei: ['acker'] },
  { id: 'acker', titel: 'Essen anbauen', text: 'Deine Leute brauchen Nahrung. Baue einen Acker auf eine Wiese, am besten neben Wasser.', ziel: z => anzahl(z, 'acker') >= 1, belohnung: { holz: 10 }, frei: ['huette'] },
  { id: 'huette', titel: 'Ein Dach für mehr Leute', text: 'Am Feuer schlafen nur zwei. Baue eine Hütte, dann ziehen neue Leute zu, solange Nahrung da ist.', ziel: z => anzahl(z, 'huette') >= 1, belohnung: { nahrung: 15 }, frei: ['stein', 'steg'] },
  { id: 'stein', titel: 'Stein brechen', text: 'Baue einen Steinbruch auf Fels. Stein brauchst du für Lager und Laternen.', ziel: z => anzahl(z, 'stein') >= 1, belohnung: { holz: 15 }, frei: ['lager'] },
  { id: 'lager', titel: 'Platz für Vorräte', text: 'Holz, Stein und Nahrung haben eine Obergrenze (oben bei den Vorräten). Ein Lager hebt sie an.', ziel: z => anzahl(z, 'lager') >= 1, belohnung: { stein: 10 }, frei: ['laterne'] },
  { id: 'laterne', titel: 'Mehr Licht', text: 'Jedes Feld kostet etwas mehr Licht als das letzte. Laternen liefern Licht, nebeneinander noch mehr.', ziel: z => anzahl(z, 'laterne') >= 1, belohnung: { licht: 15 }, frei: [] },
  { id: 'ausbau', titel: 'Ausbauen', text: 'Klicke auf ein Gebäude und baue es aus. Ausgebaut hat es mehr Arbeitsplätze und bringt mehr.', ziel: z => z.stats.ausgebaut >= 1, belohnung: { holz: 30, stein: 15 }, frei: ['schrein'] },
];

// ---------- Hilfen ----------
const IX = new WeakMap();
export function index(z) {
  let m = IX.get(z.felder);
  if (!m) { m = new Map(z.felder.map((f, i) => [f.q + ',' + f.r, i])); IX.set(z.felder, m); }
  return m;
}
export function nachbarn(z, i) {
  const f = z.felder[i], m = index(z), out = [];
  for (const [dq, dr] of NACHBARN) { const j = m.get((f.q + dq) + ',' + (f.r + dr)); if (j !== undefined) out.push(j); }
  return out;
}
export const abstandI = (z, i, j) => abstand(z.felder[i].q, z.felder[i].r, z.felder[j].q, z.felder[j].r);
export const gelaendeName = typ => GELAENDE[typ]?.name || typ;
export function melden(z, text, art = 'info') {
  z.log.push({ n: ++z.logN, t: Math.round(z.t), text, art });
  if (z.log.length > 30) z.log.shift();
}

// ---------- Neuer Lauf ----------
export function neuerLauf(meta, seed = (Math.random() * 4294967296) >>> 0) {
  const eff = effekte(meta), nr = meta.insel || 1;
  const felder = inselErzeugen(seed, nr, 0, eff.funde);
  const z = {
    v: 2, seed, zs: (seed ^ 0x9E3779B9) >>> 0, insel: nr, R: inselRadius(nr), eff, t: 0, rest: 0,
    felder, leute: [], nid: 1,
    vorrat: { holz: 10 + eff.start, stein: 0, nahrung: 20 + eff.start, licht: 10 },
    frei: meta.tutorial ? [...BAU_REIHE] : [],
    aufgabe: meta.tutorial ? AUFGABEN.length : 0,
    timer: { jobs: 0, wachsen: 0 },
    stats: { gelichtet: 0, gebaut: 0, ausgebaut: 0, spitze: 0, funde: 0 },
    gerettet: false, ende: null, erbe: 0,
    log: [], logN: 0,
  };
  const feuer = felder.findIndex(f => f.bau === 'feuer');
  for (let k = 0; k < 2 + eff.leute; k++) z.leute.push(neuePerson(z, feuer));
  z.stats.spitze = z.leute.length;
  melden(z, 'Ein Lagerfeuer im Nebel. Mehr ist noch nicht da.');
  return z;
}
function neuePerson(z, heim) {
  const name = NAMEN[Math.floor(zufall(z) * NAMEN.length)];
  return { id: z.nid++, name, heim, job: null, ph: zufall(z) };
}

// ---------- Werte ----------
export function kostenNeu(z, typ) {
  const g = GEBAEUDE[typ], n = anzahl(z, typ), k = {};
  for (const [r, v] of Object.entries(g.kosten)) k[r] = Math.ceil(v * Math.pow(g.steigt, n) * z.eff.bau);
  return k;
}
export function kostenAusbau(z, i) {
  const f = z.felder[i], g = GEBAEUDE[f.bau], basis = g.ausbau || g.kosten, k = {};
  for (const [r, v] of Object.entries(basis)) k[r] = Math.ceil(v * 2 * Math.pow(2.8, f.stufe - 1) * z.eff.bau);
  if (!k.stein && f.stufe >= 2) k.stein = Math.ceil(5 * Math.pow(2, f.stufe - 2) * z.eff.bau);
  return k;
}
export const kostenLichten = z => Math.round(4 * Math.pow(1.09, z.stats.gelichtet) * z.eff.licht);
export const bezahlbar = (z, k) => Object.entries(k).every(([r, v]) => z.vorrat[r] >= v);
const bezahlen = (z, k) => { for (const [r, v] of Object.entries(k)) z.vorrat[r] -= v; };

export const arbeitsplaetze = f => { const g = GEBAEUDE[f.bau]; return g?.arbeit ? g.arbeit + Math.floor((f.stufe - 1) / 2) : 0; };
export const wohnplaetze = f => { const g = GEBAEUDE[f.bau]; return g?.wohnen ? g.wohnen + (f.stufe - 1) : 0; };

// Nachbarschaftsbonus eines Gebäudes (Summe), mit Aufschlüsselung
export function nachbarBonus(z, i) {
  const f = z.felder[i], g = GEBAEUDE[f.bau], teile = [];
  let summe = 0;
  for (const [was, b] of Object.entries(g?.nachbar || {})) {
    let n = 0;
    for (const j of nachbarn(z, i)) {
      const h = z.felder[j];
      if (h.nebel) continue;
      if (GELAENDE[was] ? h.typ === was : h.bau === was) n++;
    }
    if (n) { summe += n * b; teile.push({ was, n, bonus: n * b }); }
  }
  return { summe, teile };
}

export function info(z) {
  const F = z.felder;
  let wohnen = 0, global = 0, lager = 0, gelichtet = 0;
  const bauten = [];
  F.forEach((f, i) => {
    if (!f.nebel) gelichtet++;
    if (!f.bau) return;
    const g = GEBAEUDE[f.bau];
    bauten.push(i);
    wohnen += wohnplaetze(f);
    if (g.global) global += g.global * f.stufe;
    if (g.lager) lager += g.lager * f.stufe;
  });
  // Licht hat keine Grenze, damit man nie feststeckt
  const grenze = { holz: lager * z.eff.lager, stein: lager * z.eff.lager, nahrung: lager * z.eff.lager, licht: Infinity };
  return { wohnen, global, grenze, bauten, gelichtet, gesamt: F.length };
}

// Ertrag pro Sekunde je Gebäude (ohne Hunger), für Anzeige und Rechnung
export function ertragVon(z, i, I, arbeiter) {
  const f = z.felder[i], g = GEBAEUDE[f.bau];
  if (!g?.prod) return {};
  const nb = nachbarBonus(z, i).summe, stufe = 1 + 0.5 * (f.stufe - 1), global = 1 + I.global;
  const out = {};
  for (const [r, v] of Object.entries(g.prod)) {
    const leute = g.arbeit ? arbeiter : 1;
    out[r] = v * leute * (1 + nb) * stufe * global * z.eff.prod * (r === 'nahrung' ? z.eff.ernte : 1);
  }
  return out;
}

// ---------- Ablauf ----------
export function schritt(z, sek) {
  z.rest += Math.min(sek, 5);
  while (z.rest >= SCHRITT) { z.rest -= SCHRITT; tick(z, SCHRITT); }
  return z;
}

function tick(z, dt) {
  z.t += dt;
  const I = info(z);
  z.timer.jobs -= dt;
  if (z.timer.jobs <= 0) { z.timer.jobs = 1; jobsVerteilen(z, I); }
  const hungrig = z.vorrat.nahrung <= 0;
  // Ertrag
  const arbeiter = new Map();
  for (const p of z.leute) if (p.job != null) arbeiter.set(p.job, (arbeiter.get(p.job) || 0) + 1);
  for (const i of I.bauten) {
    const f = z.felder[i];
    const e = ertragVon(z, i, I, arbeiter.get(i) || 0);
    for (const [r, v] of Object.entries(e)) {
      if (z.vorrat[r] >= I.grenze[r]) continue;
      const m = v * dt * (hungrig && !NAHRUNG_BAU.has(f.bau) ? 0.5 : 1);
      z.vorrat[r] = Math.min(I.grenze[r], z.vorrat[r] + m);
    }
  }
  // Essen
  z.vorrat.nahrung -= z.leute.length * ESSEN * dt;
  if (z.vorrat.nahrung < 0) z.vorrat.nahrung = 0;
  // Zuzug, wenn Platz und Nahrung da sind
  if (z.leute.length < I.wohnen && z.vorrat.nahrung >= 4) {
    z.timer.wachsen += dt;
    if (z.timer.wachsen >= 5) {
      z.timer.wachsen = 0;
      z.vorrat.nahrung -= 4;
      const p = neuePerson(z, freiesHeim(z, I));
      z.leute.push(p);
      z.stats.spitze = Math.max(z.stats.spitze, z.leute.length);
      melden(z, `${p.name} ist angekommen.`, 'leise');
    }
  } else z.timer.wachsen = 0;
  // Wer kein Heim hat, sucht eins
  for (const p of z.leute) if (p.heim == null || !wohnplaetze(z.felder[p.heim] || {})) p.heim = freiesHeim(z, I);
  aufgabenPruefen(z);
  if (!z.gerettet && I.gelichtet >= I.gesamt) {
    z.gerettet = true;
    melden(z, 'Die ganze Insel ist aus dem Nebel geholt!', 'gut');
  }
}

function freiesHeim(z, I) {
  const b = new Map();
  for (const p of z.leute) if (p.heim != null) b.set(p.heim, (b.get(p.heim) || 0) + 1);
  let best = null;
  for (const i of I.bauten) {
    const frei = wohnplaetze(z.felder[i]) - (b.get(i) || 0);
    if (frei > 0 && (best == null || z.felder[i].bau !== 'feuer')) best = i;
  }
  return best ?? I.bauten.find(i => z.felder[i].bau === 'feuer') ?? null;
}

function jobsVerteilen(z, I) {
  const F = z.felder, P = z.leute;
  // Plätze: Nahrung zuerst so weit, wie gegessen wird, dann reihum alles andere
  const plaetze = I.bauten.filter(i => arbeitsplaetze(F[i]) > 0).map(i => ({ i, n: arbeitsplaetze(F[i]), nahrung: NAHRUNG_BAU.has(F[i].bau) }));
  const soll = new Map();
  let rest = P.length;
  const proKopf = i => ertragVon(z, i, I, 1).nahrung || 0.3;
  let bedarf = P.length * ESSEN * (z.vorrat.nahrung < 10 ? 1.6 : z.vorrat.nahrung >= I.grenze.nahrung * 0.95 ? 0.7 : 1.25);
  const nahrPl = plaetze.filter(p => p.nahrung).sort((a, b) => proKopf(b.i) - proKopf(a.i));
  for (const p of nahrPl) {
    while (bedarf > 0 && rest > 0 && (soll.get(p.i) || 0) < p.n) { soll.set(p.i, (soll.get(p.i) || 0) + 1); rest--; bedarf -= proKopf(p.i); }
  }
  // Reihum auf die übrigen Gebäude; volle Speicher bekommen niemanden mehr
  const voll = r => z.vorrat[r] >= I.grenze[r] * 0.999;
  const andere = plaetze.filter(p => !p.nahrung && !Object.keys(GEBAEUDE[F[p.i].bau].prod || {}).every(voll));
  let weiter = true;
  while (rest > 0 && weiter) {
    weiter = false;
    for (const p of andere) if (rest > 0 && (soll.get(p.i) || 0) < p.n) { soll.set(p.i, (soll.get(p.i) || 0) + 1); rest--; weiter = true; }
  }
  // Wer dann noch frei ist, hilft auf den Feldern
  for (const p of nahrPl) while (rest > 0 && !voll('nahrung') && (soll.get(p.i) || 0) < p.n) { soll.set(p.i, (soll.get(p.i) || 0) + 1); rest--; }
  // Verteilen: wer passt, bleibt; die anderen gehen zum nächsten freien Platz
  const ist = new Map();
  for (const p of P) {
    if (p.job != null && (ist.get(p.job) || 0) < (soll.get(p.job) || 0)) ist.set(p.job, (ist.get(p.job) || 0) + 1);
    else p.job = null;
  }
  for (const p of P) {
    if (p.job != null) continue;
    let best = -1, bd = 1e9;
    for (const [i, n] of soll) {
      if ((ist.get(i) || 0) >= n) continue;
      const d = p.heim != null ? abstandI(z, i, p.heim) : 0;
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) break;
    p.job = best; ist.set(best, (ist.get(best) || 0) + 1);
  }
}

function aufgabenPruefen(z) {
  const a = AUFGABEN[z.aufgabe];
  if (!a || !a.ziel(z)) return;
  for (const [r, v] of Object.entries(a.belohnung)) z.vorrat[r] += v;
  for (const b of a.frei) if (!z.frei.includes(b)) z.frei.push(b);
  z.aufgabe++;
  melden(z, `Aufgabe geschafft: ${a.titel}`, 'gut');
}

// ---------- Aktionen ----------
export function lichtenPruefen(z, i) {
  const f = z.felder[i];
  if (!f) return { ok: false, grund: '' };
  if (!f.nebel) return { ok: false, grund: 'Hier ist schon Licht.' };
  if (!nachbarn(z, i).some(n => !z.felder[n].nebel)) return { ok: false, grund: 'Nur Nebel am Rand lässt sich lichten.' };
  const k = kostenLichten(z);
  return z.vorrat.licht >= k ? { ok: true, kosten: { licht: k } } : { ok: false, kosten: { licht: k }, grund: `Dafür fehlt Licht (${k}).` };
}

export function bauenPruefen(z, typ, i) {
  const g = GEBAEUDE[typ], f = z.felder[i];
  if (!g || !f) return { ok: false, grund: '' };
  if (!z.frei.includes(typ)) return { ok: false, grund: 'Noch nicht freigeschaltet.' };
  if (f.nebel) return { ok: false, grund: 'Im Nebel kannst du nicht bauen.' };
  if (f.bau) return { ok: false, grund: 'Hier steht schon etwas.' };
  if (!g.auf.includes(f.typ)) return { ok: false, grund: `${g.name} geht nur auf ${g.auf.map(gelaendeName).join(' oder ')}.` };
  const k = kostenNeu(z, typ);
  return bezahlbar(z, k) ? { ok: true, kosten: k } : { ok: false, kosten: k, grund: 'Dafür fehlt noch etwas.' };
}

export function ausbauPruefen(z, i) {
  const f = z.felder[i];
  if (!f?.bau) return { ok: false, grund: '' };
  if (f.stufe >= MAX_STUFE) return { ok: false, grund: 'Ganz ausgebaut.' };
  if (z.aufgabe < AUFGABEN.length - 1) return { ok: false, grund: 'Ausbauen kommt mit einer späteren Aufgabe.' };
  const k = kostenAusbau(z, i);
  return bezahlbar(z, k) ? { ok: true, kosten: k } : { ok: false, kosten: k, grund: 'Dafür fehlt noch etwas.' };
}

// Eine Aktion des Spielers. Gibt { ok, grund?, kosten? } zurück.
export function anwenden(z, a) {
  if (z.ende) return { ok: false, grund: 'Diese Insel ist vorbei.' };
  if (a.art === 'lichten') {
    const p = lichtenPruefen(z, a.feld);
    if (!p.ok) return p;
    bezahlen(z, p.kosten);
    const f = z.felder[a.feld];
    f.nebel = false; f.licht = z.t;
    z.stats.gelichtet++;
    if (f.fund) {
      const teile = Object.entries(f.fund).map(([r, v]) => { z.vorrat[r] += v; return `${v} ${RES_NAME[r]}`; });
      z.stats.funde++;
      melden(z, `Fund im Nebel: ${teile.join(', ')}`, 'gut');
      f.fund = null;
    }
    return p;
  }
  if (a.art === 'bauen') {
    const p = bauenPruefen(z, a.typ, a.feld);
    if (!p.ok) return p;
    bezahlen(z, p.kosten);
    Object.assign(z.felder[a.feld], { bau: a.typ, stufe: 1, baut: z.t });
    z.stats.gebaut++;
    z.timer.jobs = 0;
    return p;
  }
  if (a.art === 'ausbauen') {
    const p = ausbauPruefen(z, a.feld);
    if (!p.ok) return p;
    bezahlen(z, p.kosten);
    const f = z.felder[a.feld];
    f.stufe++; f.baut = z.t;
    z.stats.ausgebaut++;
    z.timer.jobs = 0;
    return p;
  }
  if (a.art === 'neubeginn') {
    if (!neubeginnMoeglich(z)) return { ok: false, grund: 'Hol erst mehr von der Insel aus dem Nebel.' };
    z.ende = 'neubeginn';
    z.erbe = erbeVon(z);
    return { ok: true };
  }
  return { ok: false, grund: 'Unbekannte Aktion' };
}

// ---------- Erbe ----------
export const NEUBEGINN_AB = 0.3;
export function neubeginnMoeglich(z) {
  const I = info(z);
  return I.gelichtet / I.gesamt >= NEUBEGINN_AB;
}
export function erbeVon(z) {
  const I = info(z);
  const anteil = I.gelichtet / I.gesamt;
  const stufen = I.bauten.reduce((s, i) => s + z.felder[i].stufe, 0);
  let e = Math.pow(anteil, 1.5) * 25 * Math.sqrt(z.insel) + stufen * 0.25;
  if (z.gerettet) e *= 1.5;
  return Math.max(1, Math.floor(e));
}
