// Spiellogik ohne Oberfläche: Zustand + Zeit/Aktion → neuer Zustand.
// Ruhiges Aufbauspiel: Felder mit Münzen aus dem Nebel holen, Gebäude bauen und ausbauen. Kein Zeitdruck.
import { NACHBARN, abstand, zufall } from './hex.js?v=0.3.0';
import { inselErzeugen, inselRadius, GELAENDE, besondersName } from './welt.js?v=0.3.0';
import { effekte, MERKMALE, wissensFaktor } from './meta.js?v=0.3.0';

export const SCHRITT = 0.25;
export const ESSEN = 0.06;            // Nahrung pro Person und Sekunde
export const RES = ['holz', 'stein', 'nahrung', 'muenzen'];
export const RES_NAME = { holz: 'Holz', stein: 'Stein', nahrung: 'Nahrung', muenzen: 'Münzen' };
export const WAREN = ['holz', 'stein', 'nahrung'];
// Was der Markt für eine Einheit zahlt
export const PREIS = { holz: 0.6, stein: 1, nahrung: 0.5 };
export const MAX_STUFE = 10;
export const STEUER = 0.05;           // Münzen je Bewohner und Sekunde
export const UEBERSCHUSS = 0.3;       // Anteil vom Marktpreis, wenn das Lager voll ist
export const SAMMELN = 0.04;          // Brennholz je Person ohne Arbeit
export const HANDEL = 0.25;           // Waren je Händler und Sekunde
export const REGION_BONUS = 0.25;     // Gebäude in einer ganz erschlossenen Region

export const GEBAEUDE = {
  feuer: { name: 'Lagerfeuer', wohnen: 2, prod: { muenzen: 0.3 }, lager: 50, ausbau: { holz: 20, stein: 5 }, text: 'Die Mitte des Dorfs: Am Feuer wird getauscht, das bringt ein paar Münzen. Dazu zwei Schlafplätze und ein kleiner Vorrat.' },
  holz: { name: 'Holzfäller', auf: ['wald'], kosten: { holz: 6 }, hoch: 1.15, arbeit: 2, prod: { holz: 0.35 }, nachbar: { wald: 0.25 }, text: 'Holz. Jeder Wald daneben bringt +25 %.' },
  acker: { name: 'Acker', auf: ['wiese'], kosten: { holz: 8 }, hoch: 1.15, arbeit: 2, prod: { nahrung: 0.3 }, nachbar: { wasser: 0.5, acker: 0.15, brunnen: 0.3 }, text: 'Nahrung. Wasser daneben bringt +50 %, jeder Acker daneben +15 %, ein Brunnen +30 %.' },
  huette: { name: 'Hütte', auf: ['wiese'], kosten: { holz: 12 }, hoch: 1.4, wohnen: 3, prod: { muenzen: STEUER }, text: 'Platz für 3 Leute, jede Ausbaustufe einen mehr. Wer hier wohnt, zahlt Steuern.' },
  stein: { name: 'Steinbruch', auf: ['fels'], kosten: { holz: 25 }, hoch: 1.25, arbeit: 2, prod: { stein: 0.2 }, nachbar: { fels: 0.25 }, text: 'Stein. Jeder Fels daneben bringt +25 %.' },
  steg: { name: 'Fischersteg', auf: ['wasser'], kosten: { holz: 20 }, hoch: 1.25, arbeit: 1, prod: { nahrung: 0.45 }, nachbar: { wasser: 0.15 }, text: 'Nahrung aus dem Wasser. Jedes Wasser daneben bringt +15 %.' },
  brunnen: { name: 'Brunnen', auf: ['wiese'], kosten: { holz: 20, stein: 10 }, hoch: 1.3, text: 'Hilft allem daneben: Äcker +30 % je Stufe, Hütten einen Wohnplatz mehr.' },
  markt: { name: 'Markt', auf: ['wiese', 'fels'], kosten: { holz: 25, stein: 5 }, hoch: 1.35, arbeit: 2, handel: HANDEL, nachbar: { huette: 0.15 }, text: 'Händler verkaufen, was sich in den Lagern am meisten stapelt, und bringen Münzen. Jede Hütte daneben +15 %.' },
  lager: { name: 'Lager', auf: ['wiese', 'fels', 'wald'], kosten: { holz: 30, stein: 15 }, hoch: 1.0, lager: 150, ausbau: { holz: 20, stein: 15 }, text: 'Mehr Platz für Holz, Stein und Nahrung.' },
  rathaus: { name: 'Rathaus', auf: ['wiese', 'fels'], kosten: { holz: 80, stein: 60 }, hoch: 1.6, global: 0.1, text: 'Ordnung im Dorf: alle Gebäude +10 %, jede Ausbaustufe weitere +10 %.' },
};
export const BAU_REIHE = ['holz', 'acker', 'huette', 'stein', 'steg', 'markt', 'lager', 'brunnen', 'rathaus'];
const NAHRUNG_BAU = new Set(['acker', 'steg']);

const NAMEN = ['Mira', 'Ole', 'Fenja', 'Jarne', 'Liv', 'Bent', 'Hella', 'Taro', 'Ylva', 'Kasimir', 'Rune', 'Edda', 'Fiete', 'Ida', 'Malte', 'Nele',
  'Hauke', 'Wiebke', 'Lasse', 'Frida', 'Tjark', 'Inka', 'Joost', 'Marit', 'Arvid', 'Svea', 'Jesper', 'Linnea', 'Bo', 'Greta', 'Enno', 'Smilla',
  'Keno', 'Talea', 'Henrik', 'Merle', 'Piet', 'Alva', 'Lenz', 'Ronja', 'Thore', 'Elin', 'Momme', 'Kaja', 'Ivo', 'Tilda', 'Rasmus', 'Femke', 'Jorin', 'Lotta'];

// ---------- Aufgaben für den Anfang ----------
export const anzahl = (z, typ) => z.felder.reduce((n, f) => n + (f.bau === typ ? 1 : 0), 0);
export const AUFGABEN = [
  { id: 'lichten', titel: 'Erkunde den Nebel', text: 'Wähle unten „Erkunden“ und klicke auf ein Nebelfeld direkt am Feuer. Erkunden kostet Münzen. Erkunde zwei Felder.', ziel: z => z.stats.gelichtet >= 2, fortschritt: z => [Math.min(2, z.stats.gelichtet), 2], belohnung: { holz: 10, muenzen: 6 }, frei: ['holz'] },
  { id: 'holz', titel: 'Holz schlagen', text: 'Öffne „Bauen“ und setze einen Holzfäller auf ein Waldfeld. Je mehr Wald daneben liegt, desto mehr Holz bringt er.', ziel: z => anzahl(z, 'holz') >= 1, belohnung: { holz: 8, nahrung: 10 }, frei: ['acker'] },
  { id: 'acker', titel: 'Essen anbauen', text: 'Deine Leute brauchen Nahrung. Baue einen Acker auf eine Wiese, am besten neben Wasser.', ziel: z => anzahl(z, 'acker') >= 1, belohnung: { holz: 10 }, frei: ['huette'] },
  { id: 'huette', titel: 'Ein Dach für mehr Leute', text: 'Am Feuer schlafen nur zwei. Baue eine Hütte: Neue Leute ziehen ein, solange Nahrung da ist. Wer wohnt, zahlt Steuern, so kommen Münzen in die Kasse.', ziel: z => anzahl(z, 'huette') >= 1, belohnung: { nahrung: 15, muenzen: 10 }, frei: ['stein', 'steg'] },
  { id: 'stein', titel: 'Stein brechen', text: 'Baue einen Steinbruch auf Fels. Stein brauchst du für Markt, Lager, Brunnen und zum Ausbauen.', ziel: z => anzahl(z, 'stein') >= 1, belohnung: { holz: 15 }, frei: ['markt'] },
  { id: 'markt', titel: 'Ein Markt', text: 'Sind die Lager voll, ruht die Arbeit. Ein Markt verkauft, was sich stapelt, und bringt Münzen fürs Erkunden.', ziel: z => anzahl(z, 'markt') >= 1, belohnung: { muenzen: 15 }, frei: ['lager'] },
  { id: 'lager', titel: 'Platz für Vorräte', text: 'Holz, Stein und Nahrung haben eine Obergrenze (der Balken unter den Vorräten). Ein Lager hebt sie an.', ziel: z => anzahl(z, 'lager') >= 1, belohnung: { stein: 10 }, frei: ['brunnen'] },
  { id: 'brunnen', titel: 'Ein Brunnen fürs Dorf', text: 'Ein Brunnen hilft allem daneben: Äcker bringen mehr, Hütten haben einen Platz mehr. Stell ihn zwischen Hütten und Äcker.', ziel: z => anzahl(z, 'brunnen') >= 1, belohnung: { muenzen: 15, holz: 10 }, frei: [] },
  { id: 'ausbau', titel: 'Ausbauen', text: 'Klicke auf ein Gebäude und baue es aus. Ausgebaut bringt es mehr, Hütten haben mehr Platz.', ziel: z => z.stats.ausgebaut >= 1, belohnung: { holz: 30, stein: 15 }, frei: ['rathaus'] },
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
// angebot: { name, merkmale, seed } aus der Auswahl der nächsten Insel (fehlt bei der ersten)
export function neuerLauf(meta, seed = (Math.random() * 4294967296) >>> 0, angebot = null) {
  const merkmale = angebot?.merkmale || [];
  if (angebot?.seed != null) seed = angebot.seed;
  const eff = effekte(meta, merkmale), nr = meta.insel || 1;
  const mix = {}; let radius = 0;
  for (const m of merkmale) { for (const [t, w] of Object.entries(MERKMALE[m]?.mix || {})) mix[t] = (mix[t] || 0) + w; radius += MERKMALE[m]?.radius || 0; }
  const { felder, regionen } = inselErzeugen(seed, nr, 0, eff.funde, { mix, radius });
  const z = {
    v: 3, seed, zs: (seed ^ 0x9E3779B9) >>> 0, insel: nr, name: angebot?.name || null, merkmale, R: Math.min(8, inselRadius(nr) + radius), eff, t: 0, rest: 0,
    felder, regionen, leute: [], nid: 1,
    vorrat: { holz: 10 + eff.start, stein: 0, nahrung: 20 + eff.start, muenzen: 10 + eff.startM },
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
// Kosten steigen mit der Anzahl, aber nicht so schnell, dass sie den Lagern davonlaufen
const faktorNeu = (g, n) => Math.pow(1 + n, g.hoch ?? 1.2);
const faktorAusbau = stufe => 2 * Math.pow(stufe, 1.6);
export function kostenNeu(z, typ) {
  const g = GEBAEUDE[typ], n = anzahl(z, typ), k = {};
  for (const [r, v] of Object.entries(g.kosten)) k[r] = Math.ceil(v * faktorNeu(g, n) * z.eff.bau);
  return k;
}
export function kostenAusbau(z, i) {
  const f = z.felder[i], g = GEBAEUDE[f.bau], basis = g.ausbau || g.kosten, k = {};
  for (const [r, v] of Object.entries(basis)) k[r] = Math.ceil(v * faktorAusbau(f.stufe) * z.eff.bau);
  if (!k.stein && f.stufe >= 2) k.stein = Math.ceil(4 * Math.pow(f.stufe, 1.5) * z.eff.bau);
  return k;
}
// Passt das überhaupt ins Lager? Sonst ein Hinweis statt endlosem Warten
function lagerPruefen(z, k) {
  const grenze = info(z).grenze;
  for (const [r, v] of Object.entries(k)) if (v > grenze[r]) return { ok: false, kosten: k, zuKlein: r, grund: `Dein Lager fasst nur ${Math.floor(grenze[r])} ${RES_NAME[r]}. Baue oder erweitere zuerst ein Lager.` };
  return null;
}
// Erkunden wird teurer, je mehr schon erkundet ist; auf großen Inseln wächst der Preis langsamer pro Feld
export const kostenLichten = z => Math.round(6 * Math.pow(1.1, z.stats.gelichtet * 90 / Math.max(90, z.felder.length - 1)) * z.eff.licht * (z.eff.erkunden || 1));
export const bezahlbar = (z, k) => Object.entries(k).every(([r, v]) => z.vorrat[r] >= v);
const bezahlen = (z, k) => { for (const [r, v] of Object.entries(k)) z.vorrat[r] -= v; };

export const arbeitsplaetze = f => { const g = GEBAEUDE[f?.bau]; return g?.arbeit ? g.arbeit + Math.floor((f.stufe - 1) / 2) : 0; };
// Brunnen in der Nachbarschaft zählen nach ihrer Stufe, ein Brunnen auf besonderem Feld doppelt
export function brunnenUm(z, i) {
  let n = 0;
  for (const j of nachbarn(z, i)) { const h = z.felder[j]; if (h.bau === 'brunnen' && !h.nebel) n++; }
  return n;
}
export function wohnplaetze(z, i) {
  const f = z.felder[i], g = GEBAEUDE[f?.bau];
  if (!g?.wohnen) return 0;
  let n = g.wohnen + (f.stufe - 1);
  if (f.bau === 'huette') n += brunnenUm(z, i);
  return n * (f.besonders ? 2 : 1);
}
export const regionVon = (z, i) => z.regionen?.[z.felder[i].reg];
export const regionBonus = (z, i) => (regionVon(z, i)?.erschlossen ? REGION_BONUS + (z.eff.region || 0) : 0);

// Nachbarschaftsbonus eines Gebäudes (Summe), mit Aufschlüsselung
export function nachbarBonus(z, i) {
  const f = z.felder[i], g = GEBAEUDE[f.bau], teile = [];
  let summe = 0;
  for (const [was, b] of Object.entries(g?.nachbar || {})) {
    let n = 0;
    for (const j of nachbarn(z, i)) {
      const h = z.felder[j];
      if (h.nebel) continue;
      if (GELAENDE[was] ? h.typ === was : h.bau === was) n += was === 'brunnen' ? h.stufe * (h.besonders ? 2 : 1) : 1;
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
    wohnen += wohnplaetze(z, i);
    const x2 = f.besonders ? 2 : 1;
    if (g.global) global += g.global * f.stufe * x2;
    if (g.lager) lager += g.lager * f.stufe * x2;
  });
  // Münzen haben keine Grenze, damit man nie feststeckt
  const grenze = { holz: lager * z.eff.lager, stein: lager * z.eff.lager, nahrung: lager * z.eff.lager, muenzen: Infinity };
  return { wohnen, global, grenze, bauten, gelichtet, gesamt: F.length };
}

// Welche Ware der Markt gerade verkauft: die mit dem vollsten Lager, ab halb voll (Nahrung ab 60 %)
export function marktWare(z, I) {
  let best = null, bf = 0;
  for (const r of WAREN) {
    const f = z.vorrat[r] / Math.max(1, I.grenze[r]);
    if (f >= (r === 'nahrung' ? 0.6 : 0.5) && f > bf) { bf = f; best = r; }
  }
  return best;
}

// Wer wo arbeitet und wohnt
export function besetzung(z) {
  const arb = new Map(), bew = new Map();
  for (const p of z.leute) {
    if (p.job != null) arb.set(p.job, (arb.get(p.job) || 0) + 1);
    if (p.heim != null) bew.set(p.heim, (bew.get(p.heim) || 0) + 1);
  }
  return { arb, bew };
}
// Wie viele Leute zählen für den Ertrag: Arbeiter, bei Hütten die Bewohner, beim Feuer immer 1
export function leuteFuer(z, i, B) {
  const g = GEBAEUDE[z.felder[i].bau];
  if (g?.arbeit) return B.arb.get(i) || 0;
  if (z.felder[i].bau === 'huette') return B.bew.get(i) || 0;
  return 1;
}

// Ertrag pro Sekunde je Gebäude (ohne Hunger), für Anzeige und Rechnung.
// faktoren: Aufschlüsselung für die Anzeige
export function ertragVon(z, i, I, leute, faktoren) {
  const f = z.felder[i], g = GEBAEUDE[f.bau];
  if (!g?.prod && !g?.handel) return {};
  // Steuern wachsen mit den Bewohnern, nicht mit der Stufe
  const nb = nachbarBonus(z, i).summe, stufe = f.bau === 'huette' ? 1 : 1 + 0.5 * (f.stufe - 1), global = 1 + I.global;
  const besonders = f.besonders ? 2 : 1, region = 1 + regionBonus(z, i);
  if (faktoren) Object.assign(faktoren, { nachbar: nb, stufe: stufe - 1, global: I.global, besonders: besonders > 1, region: region - 1 });
  const out = {};
  if (g.handel) {
    // Händler verkaufen die Ware, deren Lager am vollsten ist
    const ware = marktWare(z, I);
    if (!ware || !leute) return out;
    const menge = g.handel * leute * (1 + nb) * stufe * global * besonders * region * z.eff.prod;
    out[ware] = -menge; out.muenzen = menge * PREIS[ware] * (z.eff.res?.muenzen ?? 1);
    return out;
  }
  for (const [r, v] of Object.entries(g.prod)) {
    out[r] = v * leute * (1 + nb) * stufe * global * besonders * region * z.eff.prod * Math.max(0.2, z.eff.res?.[r] ?? 1);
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
  const B = besetzung(z);
  for (const i of I.bauten) {
    const f = z.felder[i];
    const e = ertragVon(z, i, I, leuteFuer(z, i, B));
    for (const [r, v] of Object.entries(e)) {
      const m = v * dt * (hungrig && !NAHRUNG_BAU.has(f.bau) ? 0.5 : 1);
      if (m < 0) { z.vorrat[r] = Math.max(0, z.vorrat[r] + m); continue; }
      if (z.vorrat[r] >= I.grenze[r]) {
        // Lager voll: Händler aus der Gegend kaufen den Überschuss, aber nur billig
        if (PREIS[r]) { const g = m * PREIS[r] * UEBERSCHUSS * (z.eff.res?.muenzen ?? 1); z.vorrat.muenzen += g; z.stats.verdient = (z.stats.verdient || 0) + g; }
        continue;
      }
      z.vorrat[r] = Math.min(I.grenze[r], z.vorrat[r] + m);
      if (r === 'muenzen') z.stats.verdient = (z.stats.verdient || 0) + m;
    }
  }
  // Wer keine Arbeit hat, sammelt etwas Brennholz. So bleibt man nie ohne Holz stecken
  const frei = z.leute.reduce((n, p) => n + (p.job == null ? 1 : 0), 0);
  if (frei && z.vorrat.holz < I.grenze.holz) z.vorrat.holz = Math.min(I.grenze.holz, z.vorrat.holz + frei * SAMMELN * dt);
  for (const r of WAREN) if (z.vorrat[r] > I.grenze[r]) z.vorrat[r] = I.grenze[r];
  // Essen
  z.vorrat.nahrung -= z.leute.length * ESSEN * dt;
  if (z.vorrat.nahrung < 0) z.vorrat.nahrung = 0;
  // Zuzug, wenn Platz und Nahrung da sind
  // Neue Leute kommen nur, wenn es Betten, Nahrung und etwas zu tun gibt
  let plaetze = 0;
  for (const i of I.bauten) plaetze += arbeitsplaetze(z.felder[i]);
  const ohneArbeit = z.leute.length - Math.min(plaetze, z.leute.length);
  if (z.leute.length < I.wohnen && z.vorrat.nahrung >= 4 && ohneArbeit < 2) {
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
  // Mehr Leute als Betten (nach dem Abreißen)? Dann zieht ab und zu jemand weiter
  if (z.leute.length > I.wohnen) {
    z.timer.weg = (z.timer.weg || 0) + dt;
    if (z.timer.weg >= 4) { z.timer.weg = 0; const p = z.leute.pop(); melden(z, `${p.name} ist weitergezogen, es fehlt ein Bett.`, 'warnung'); }
  } else z.timer.weg = 0;
  // Wer kein Heim hat, sucht eins
  for (const p of z.leute) if (p.heim == null || !z.felder[p.heim] || !wohnplaetze(z, p.heim)) p.heim = freiesHeim(z, I);
  // Zu viele in einem Haus (z. B. nach Abriss eines Brunnens)? Dann umziehen, wenn woanders Platz ist
  const B2 = besetzung(z);
  for (const p of z.leute) {
    if (p.heim == null || B2.bew.get(p.heim) <= wohnplaetze(z, p.heim)) continue;
    const neu = freiesHeim(z, I, B2);
    if (neu == null || neu === p.heim || B2.bew.get(neu) >= wohnplaetze(z, neu)) continue;
    B2.bew.set(p.heim, B2.bew.get(p.heim) - 1); B2.bew.set(neu, (B2.bew.get(neu) || 0) + 1); p.heim = neu;
  }
  aufgabenPruefen(z);
  if (!z.gerettet && I.gelichtet >= I.gesamt) {
    z.gerettet = true;
    melden(z, 'Die ganze Insel ist aus dem Nebel geholt!', 'gut');
  }
}

function freiesHeim(z, I, B) {
  const b = B ? B.bew : new Map();
  if (!B) for (const p of z.leute) if (p.heim != null) b.set(p.heim, (b.get(p.heim) || 0) + 1);
  let best = null;
  for (const i of I.bauten) {
    const frei = wohnplaetze(z, i) - (b.get(i) || 0);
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
  const ware = marktWare(z, I);
  const andere = plaetze.filter(p => {
    const g = GEBAEUDE[F[p.i].bau];
    if (p.nahrung) return false;
    if (g.handel) return !!ware;
    return true;
  });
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

// Was ein Gebäude auf diesem Feld an Bonus hätte (für die Vorschau im Baumodus)
export function bonusFuer(z, typ, i) {
  const f = z.felder[i], alt = f.bau, altS = f.stufe;
  f.bau = typ; f.stufe = 1;
  const nb = nachbarBonus(z, i);
  const betten = typ === 'huette' ? brunnenUm(z, i) : 0;
  f.bau = alt; f.stufe = altS;
  return { prozent: nb.summe, teile: nb.teile, besonders: !!f.besonders, region: regionBonus(z, i), betten };
}

// ---------- Regionen ----------
export function regionStand(z, id) {
  let licht = 0, alle = 0;
  for (const f of z.felder) if (f.reg === id) { alle++; if (!f.nebel) licht++; }
  return { licht, alle };
}
export const regionBelohnung = (z, id) => {
  const n = z.regionen[id].groesse || regionStand(z, id).alle;
  return id === 0 ? { holz: 15, muenzen: 10 } : { holz: 5 * n, stein: 3 * n, muenzen: 3 * n };
};
function regionPruefen(z, id) {
  const reg = z.regionen?.[id];
  if (!reg || reg.erschlossen) return;
  const s = regionStand(z, id);
  if (s.licht < s.alle) return;
  reg.erschlossen = true;
  const b = regionBelohnung(z, id);
  for (const [r, v] of Object.entries(b)) z.vorrat[r] += v;
  z.stats.regionen = (z.stats.regionen || 0) + 1;
  melden(z, `${reg.name} ist erschlossen: Gebäude dort bringen +${Math.round((REGION_BONUS + (z.eff.region || 0)) * 100)} %.`, 'gut');
  z.neueRegion = { id, t: z.t };
}

// ---------- Aktionen ----------
export function lichtenPruefen(z, i) {
  const f = z.felder[i];
  if (!f) return { ok: false, grund: '' };
  if (!f.nebel) return { ok: false, grund: 'Schon erkundet.' };
  if (!nachbarn(z, i).some(n => !z.felder[n].nebel)) return { ok: false, grund: 'Nur Nebel am Rand lässt sich erkunden.' };
  const k = kostenLichten(z);
  return z.vorrat.muenzen >= k ? { ok: true, kosten: { muenzen: k } } : { ok: false, kosten: { muenzen: k }, grund: `Dafür fehlen Münzen (${k}).` };
}

export function bauenPruefen(z, typ, i) {
  const g = GEBAEUDE[typ], f = z.felder[i];
  if (!g || !f) return { ok: false, grund: '' };
  if (!z.frei.includes(typ)) return { ok: false, grund: 'Noch nicht freigeschaltet.' };
  if (f.nebel) return { ok: false, grund: 'Im Nebel kannst du nicht bauen.' };
  if (f.bau) return { ok: false, grund: 'Hier steht schon etwas.' };
  if (!g.auf.includes(f.typ)) return { ok: false, grund: `${g.name} geht nur auf ${g.auf.map(gelaendeName).join(' oder ')}.` };
  const k = kostenNeu(z, typ);
  if (bezahlbar(z, k)) return { ok: true, kosten: k };
  return lagerPruefen(z, k) || { ok: false, kosten: k, grund: 'Dafür fehlt noch etwas.' };
}

export function ausbauPruefen(z, i) {
  const f = z.felder[i];
  if (!f?.bau) return { ok: false, grund: '' };
  if (f.stufe >= MAX_STUFE) return { ok: false, grund: 'Ganz ausgebaut.' };
  if (z.aufgabe < AUFGABEN.length - 1) return { ok: false, grund: 'Ausbauen kommt mit einer späteren Aufgabe.' };
  const k = kostenAusbau(z, i);
  if (bezahlbar(z, k)) return { ok: true, kosten: k };
  return lagerPruefen(z, k) || { ok: false, kosten: k, grund: 'Dafür fehlt noch etwas.' };
}

// Abreißen: die Hälfte der Baukosten und ein Viertel der Ausbaukosten kommt zurück
export function rueckgabe(z, i) {
  const f = z.felder[i], g = GEBAEUDE[f.bau], k = {};
  if (!g?.kosten) return k;
  const n = Math.max(0, anzahl(z, f.bau) - 1);
  for (const [r, v] of Object.entries(g.kosten)) k[r] = (k[r] || 0) + v * faktorNeu(g, n) * z.eff.bau * 0.5;
  const basis = g.ausbau || g.kosten;
  for (let s = 1; s < f.stufe; s++) {
    for (const [r, v] of Object.entries(basis)) k[r] = (k[r] || 0) + v * faktorAusbau(s) * z.eff.bau * 0.25;
    if (!basis.stein && s >= 2) k.stein = (k.stein || 0) + 4 * Math.pow(s, 1.5) * z.eff.bau * 0.25;
  }
  for (const r of Object.keys(k)) k[r] = Math.floor(k[r]);
  return k;
}
export function abreissenPruefen(z, i) {
  const f = z.felder[i];
  if (!f?.bau) return { ok: false, grund: '' };
  if (f.bau === 'feuer') return { ok: false, grund: 'Das Lagerfeuer bleibt.' };
  return { ok: true, zurueck: rueckgabe(z, i) };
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
    if (f.besonders) melden(z, `${besondersName(f.typ)} entdeckt: Ein Gebäude hier bringt doppelt so viel.`, 'gut');
    regionPruefen(z, f.reg);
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
  if (a.art === 'abreissen') {
    const p = abreissenPruefen(z, a.feld);
    if (!p.ok) return p;
    const f = z.felder[a.feld], name = GEBAEUDE[f.bau].name;
    for (const [r, v] of Object.entries(p.zurueck)) z.vorrat[r] += v;
    Object.assign(f, { bau: null, stufe: 0, baut: null, weg: z.t });
    for (const pp of z.leute) { if (pp.job === a.feld) pp.job = null; if (pp.heim === a.feld) pp.heim = null; }
    z.timer.jobs = 0;
    melden(z, `${name} abgerissen.`, 'leise');
    return p;
  }
  if (a.art === 'weiterziehen') {
    if (!z.gerettet) return { ok: false, grund: 'Erkunde erst die ganze Insel.' };
    z.ende = 'weiter';
    z.wissen = wissenVon(z).summe;
    return { ok: true };
  }
  if (a.art === 'aufgeben') {
    z.ende = 'aufgegeben';
    z.wissen = 0;
    return { ok: true };
  }
  return { ok: false, grund: 'Unbekannte Aktion' };
}

// ---------- Wissen: was eine ganz erkundete Insel einbringt ----------
export function wissenVon(z) {
  const I = info(z);
  const stufen = I.bauten.reduce((n, i) => n + (z.felder[i].bau === 'feuer' ? 0 : z.felder[i].stufe), 0);
  const besonders = z.felder.filter(f => f.besonders && f.bau).length;
  const teile = [
    ['Regionen erschlossen', (z.stats.regionen || 0) * 6, `${z.stats.regionen || 0} × 6`],
    ['Meiste Leute', Math.floor((z.stats.spitze || 0) / 5), `${z.stats.spitze || 0} ÷ 5`],
    ['Ausbaustufen', Math.floor(stufen / 5), `${stufen} ÷ 5`],
    ['Funde', z.stats.funde || 0, `${z.stats.funde || 0}`],
    ['Besondere Felder bebaut', besonders * 3, `${besonders} × 3`],
  ];
  const roh = teile.reduce((n, t) => n + t[1], 0), faktor = wissensFaktor(z.merkmale);
  return { teile, roh, faktor, summe: Math.max(1, Math.round(roh * faktor)) };
}
