// Spielregeln des Inselreichs, ohne Oberfläche. Rundenbasiert: Nichts passiert, bevor die Runde beendet wird.
// Zustand z enthält nur, was sich ändert; die Karte entsteht aus dem Seed neu (karte.js).
import { karteErzeugen, ORTE, GELAENDE } from './karte.js?v=0.5.0';
import { effekte, MERKMALE, wissensFaktor } from './meta.js?v=0.5.0';
import { zufall } from './hex.js?v=0.5.0';

export const RES = ['nahrung', 'holz', 'stein', 'muenzen'];
export const RES_NAME = { nahrung: 'Nahrung', holz: 'Holz', stein: 'Stein', muenzen: 'Münzen' };
export const WAREN = ['nahrung', 'holz', 'stein'];
export const AKTIONEN = 3;
export const STEUER = 0.5;            // Münzen je Person und Runde
export const ESSEN = 1;               // Nahrung je Person und Runde
export const MAX_STUFE = 5;
export const LAGER_JE_REGION = 15;    // Vorratsplatz, den jede eigene Region mitbringt

export const SAISON = [
  { name: 'Frühling', acker: 1, fisch: 1, text: 'Ernte normal' },
  { name: 'Sommer', acker: 1.3, fisch: 1.2, text: 'Ernte gut' },
  { name: 'Herbst', acker: 1.7, fisch: 1, text: 'Große Ernte' },
  { name: 'Winter', acker: 0.15, fisch: 0.6, heizen: 1, text: 'Kaum Ernte, Hütten brauchen Holz' },
];
export const saison = z => SAISON[(z.runde - 1) % 4];
export const jahr = z => Math.floor((z.runde - 1) / 4) + 1;

export const BAUTEN = {
  feuer: { name: 'Lagerfeuer', fest: true, betten: 4, lager: 40, text: 'Die Mitte des Dorfs: vier Schlafplätze, ein kleiner Vorrat und jede Runde 2 Holz.' },
  huette: { name: 'Hütte', auf: ['wiese', 'wald', 'fels'], kosten: { holz: 10 }, betten: 4, heizen: 1, text: 'Vier Betten, jede Ausbaustufe zwei mehr. Im Winter braucht sie 1 Holz zum Heizen.' },
  acker: { name: 'Acker', auf: ['wiese'], kosten: { holz: 8 }, arbeit: 2, prod: { nahrung: 3 }, art: 'acker', text: 'Nahrung, stark im Sommer und Herbst, fast nichts im Winter.' },
  fischer: { name: 'Fischerhütte', auf: ['see'], kosten: { holz: 12 }, arbeit: 2, prod: { nahrung: 2.5 }, art: 'fisch', text: 'Nahrung aus dem See, auch im Winter ein wenig.' },
  holz: { name: 'Holzfäller', auf: ['wald'], kosten: { muenzen: 8 }, arbeit: 2, prod: { holz: 3 }, text: 'Holz zum Bauen und Heizen.' },
  stein: { name: 'Steinbruch', auf: ['fels'], kosten: { holz: 15 }, arbeit: 2, prod: { stein: 2 }, text: 'Stein für größere Gebäude.' },
  markt: { name: 'Markt', auf: ['wiese', 'fels'], kosten: { holz: 20, stein: 5 }, arbeit: 2, prod: { muenzen: 2 }, handel: 3, text: 'Händler bringen Münzen. Am Markt kannst du kaufen und verkaufen, ohne eine Aktion zu brauchen.' },
  lager: { name: 'Lager', auf: ['wiese', 'wald', 'fels'], kosten: { holz: 20, stein: 10 }, lager: 60, text: 'Mehr Platz für Nahrung, Holz und Stein.' },
  brunnen: { name: 'Brunnen', auf: ['wiese'], kosten: { holz: 10, stein: 10 }, text: 'Äcker in dieser Region +30 % je Stufe, Hütten hier ein Bett mehr.' },
  wachturm: { name: 'Wachturm', auf: ['wiese', 'wald', 'fels'], kosten: { holz: 15, stein: 15 }, text: 'Schützt diese Region und ihre Nachbarn vor Räubern. Nötig, um Räuber zu vertreiben.' },
  rathaus: { name: 'Rathaus', auf: ['wiese', 'fels'], kosten: { holz: 40, stein: 30, muenzen: 20 }, max: 1, aktion: 1, text: '+1 Aktion pro Runde, jede Ausbaustufe eine weitere.' },
};
export const BAU_REIHE = ['acker', 'huette', 'holz', 'fischer', 'stein', 'markt', 'lager', 'brunnen', 'wachturm', 'rathaus'];
const NAHRUNG_BAU = new Set(['acker', 'fischer']);

// ---------- Aufgaben für den Anfang ----------
const hat = (z, typ) => z.regionen.some(r => r.bauten.some(b => b?.typ === typ));
const eigene = z => z.regionen.filter(r => r.besitz === 'eigen').length;
export const AUFGABEN = [
  { id: 'acker', titel: 'Ein Acker', text: 'Klicke auf die Lichtung und baue dort einen Acker. Jede Aktion kostet einen der Punkte oben links.', ziel: z => hat(z, 'acker'), belohnung: { holz: 10 } },
  { id: 'runde', titel: 'Die erste Runde', text: 'Beende die Runde (Leertaste). Erst dann wird geerntet und gegessen, und die Aktionen füllen sich wieder auf.', ziel: z => z.runde >= 2, belohnung: { nahrung: 5 } },
  { id: 'huette', titel: 'Mehr Betten', text: 'Baue eine Hütte. Neue Leute ziehen ein, wenn Betten frei sind und Nahrung übrig bleibt. Jeder zahlt Steuern.', ziel: z => hat(z, 'huette'), belohnung: { muenzen: 5 } },
  { id: 'besiedeln', titel: 'Neues Land', text: 'Klicke auf eine Nachbarregion und besiedle sie, am besten einen Wald. Dann kannst du dort bauen.', ziel: z => eigene(z) >= 2, belohnung: { holz: 10 } },
  { id: 'holz', titel: 'Holz für den Winter', text: 'Baue einen Holzfäller im Wald. Im Winter brauchen Hütten Holz zum Heizen, und auf den Äckern wächst kaum etwas.', ziel: z => hat(z, 'holz'), belohnung: { nahrung: 10 } },
  { id: 'erkunden', titel: 'Blick in den Nebel', text: 'Wähle eine Region im Nebel und erkunde sie. Dort warten besondere Orte, Siedler und manchmal Räuber.', ziel: z => z.stats.erkundet >= 1, belohnung: { muenzen: 5 } },
  { id: 'markt', titel: 'Ein Markt', text: 'Ein Markt bringt Münzen und erlaubt Handeln: Kaufen und Verkaufen kostet keine Aktion.', ziel: z => hat(z, 'markt'), belohnung: { muenzen: 10 } },
  { id: 'ausbau', titel: 'Ausbauen', text: 'Baue ein Gebäude aus. Ausgebaut bringt es mehr und hat Platz für mehr Leute.', ziel: z => z.stats.ausgebaut >= 1, belohnung: { stein: 10 } },
  { id: 'rathaus', titel: 'Ein Rathaus', text: 'Das Rathaus gibt dir jede Runde eine Aktion mehr. Ziel bleibt: die ganze Insel vereinen.', ziel: z => hat(z, 'rathaus'), belohnung: { muenzen: 20 } },
];

// ---------- Karte zum Zustand ----------
const KARTEN = new Map();
export function karteVon(z) {
  const key = z.seed + ':' + z.insel + ':' + (z.merkmale || []).join(',');
  let k = KARTEN.get(key);
  if (!k) {
    const opts = { extra: 0, mix: {}, freunde: 2, raeuber: z.insel >= 2 ? 2 : 1, ruinen: 0 };
    for (const m of z.merkmale || []) {
      const d = MERKMALE[m];
      if (!d) continue;
      opts.extra += d.extra || 0; opts.freunde += d.freunde || 0; opts.raeuber += d.raeuber || 0; opts.ruinen += d.ruinen || 0;
      for (const [t, w] of Object.entries(d.mix || {})) opts.mix[t] = (opts.mix[t] || 0) + w;
    }
    k = karteErzeugen(z.seed, z.insel, opts);
    KARTEN.set(key, k);
    if (KARTEN.size > 6) KARTEN.delete(KARTEN.keys().next().value);
  }
  return k;
}
export const reg = (z, i) => karteVon(z).regionen[i];

export function melden(z, text, art = 'info', region = null) {
  z.log.push({ n: ++z.logN, runde: z.runde, text, art, region });
  if (z.log.length > 40) z.log.shift();
}

// ---------- Neuer Lauf ----------
export function neuerLauf(meta, seed = (Math.random() * 4294967296) >>> 0, angebot = null) {
  const merkmale = angebot?.merkmale || [];
  if (angebot?.seed != null) seed = angebot.seed;
  const eff = effekte(meta, merkmale);
  const z = {
    v: 5, seed, zs: (seed ^ 0x9E3779B9) >>> 0, insel: meta.insel || 1, name: angebot?.name || null, merkmale, eff,
    runde: 1, aktionen: AKTIONEN, handelRest: 0,
    vorrat: { nahrung: 20 + eff.start, holz: 30 + eff.start, stein: 0, muenzen: 15 + eff.startM },
    leute: 4 + eff.leute,
    regionen: [], aufgabe: meta.tutorial ? AUFGABEN.length : 0,
    stats: { erkundet: 0, besiedelt: 0, gebaut: 0, ausgebaut: 0, freunde: 0, vertrieben: 0, verdient: 0, funde: 0, spitze: 0, hunger: 0 },
    gerettet: false, ende: null, wissen: 0, log: [], logN: 0, letzte: null,
  };
  const k = karteVon(z);
  z.regionen = k.regionen.map(r => ({
    besitz: r.id === k.start ? 'eigen' : 'nebel',
    bauten: Array.from({ length: r.groesse }, () => null),
    lager: r.lager ? { ...r.lager, wunsch: r.lager.wunsch ? { ...r.lager.wunsch } : undefined, naechster: 4, staerke: 1 } : null,
    ort: r.ort || null,
  }));
  // Das Lagerfeuer steht auf dem ersten Platz der Lichtung, die Nachbarn sind schon zu sehen
  z.regionen[k.start].bauten[0] = { typ: 'feuer', stufe: 1 };
  for (const j of k.regionen[k.start].nachbarn) { z.regionen[j].besitz = 'bekannt'; }
  z.aktionen = maxAktionen(z);
  z.stats.spitze = z.leute;
  z.anfang = { freunde: z.regionen.filter(r => r.lager?.art === 'freunde').length, raeuber: z.regionen.filter(r => r.lager?.art === 'raeuber').length, ruinen: z.regionen.filter(r => r.ort === 'ruine').length };
  const pool = AUFTRAEGE.filter(a => !a.wenn || a.wenn(z)).map(a => a.id);
  z.auftraege = [];
  while (z.auftraege.length < 3 && pool.length) z.auftraege.push({ id: pool.splice(Math.floor(zufall(z) * pool.length), 1)[0], stand: 'offen' });
  melden(z, 'Ein Lagerfeuer auf einer Lichtung. Ringsum Nebel und unbekanntes Land.');
  return z;
}

// ---------- Werte ----------
export function maxAktionen(z) {
  let n = AKTIONEN + (z.eff.aktionen || 0);
  for (const r of z.regionen) for (const b of r.bauten) if (b?.typ === 'rathaus') n += Math.min(3, b.stufe);
  return n;
}
export function gebaeudeAnzahl(z, typ) { let n = 0; for (const r of z.regionen) for (const b of r.bauten) if (b?.typ === typ) n++; return n; }
export function kostenBau(z, typ) {
  const g = BAUTEN[typ], n = gebaeudeAnzahl(z, typ), k = {};
  for (const [r, v] of Object.entries(g.kosten || {})) k[r] = Math.ceil(v * (1 + 0.25 * n) * z.eff.bau);
  return k;
}
export function kostenAusbau(z, b) {
  const g = BAUTEN[b.typ], basis = g.kosten || { holz: 20, stein: 10 }, k = {};
  for (const [r, v] of Object.entries(basis)) k[r] = Math.ceil(v * 1.6 * Math.pow(b.stufe, 1.3) * z.eff.bau);
  if (!k.stein) k.stein = Math.ceil(4 * b.stufe * z.eff.bau);
  return k;
}
export const kostenErkunden = z => ({ muenzen: Math.round((4 + 3 * z.stats.erkundet) * z.eff.licht * (z.eff.erkunden || 1)) });
export function kostenBesiedeln(z) {
  const n = z.regionen.filter(r => r.besitz === 'eigen').length;
  const f = (1 - (z.eff.besiedeln || 0));
  return { nahrung: Math.ceil((6 + 2 * n) * f), holz: Math.ceil((6 + 2 * n) * f), muenzen: Math.ceil((6 + 5 * n) * f) };
}
export const kostenVertreiben = (z, i) => { const st = z.regionen[i]?.lager?.staerke || 1; return { holz: 10 + 10 * st, muenzen: 5 + 10 * st }; };
export const bezahlbar = (z, k) => Object.entries(k).every(([r, v]) => (z.vorrat[r] || 0) >= v);
const bezahlen = (z, k) => { for (const [r, v] of Object.entries(k)) z.vorrat[r] -= v; };

export const arbeitsplaetze = b => { const g = BAUTEN[b?.typ]; return g?.arbeit ? g.arbeit + (b.stufe - 1) : 0; };
export function betten(z, i, b) {
  const g = BAUTEN[b?.typ];
  if (!g?.betten) return 0;
  let n = g.betten + (b.stufe - 1) * 2;
  if (b.typ === 'huette') n += z.regionen[i].bauten.filter(x => x?.typ === 'brunnen').length;
  return n;
}
export function info(z) {
  let bett = 0, lager = 0, plaetze = 0;
  z.regionen.forEach((r, i) => {
    if (r.besitz !== 'eigen') return;
    for (const b of r.bauten) {
      if (!b) continue;
      const g = BAUTEN[b.typ];
      bett += betten(z, i, b);
      if (g.lager) lager += g.lager * b.stufe;
      plaetze += arbeitsplaetze(b);
    }
    // Freunde, die sich angeschlossen haben, bringen ihre eigenen Hütten mit
    if (r.mitgebracht) bett += r.mitgebracht;
    // Jede Region hat einen kleinen Vorratsplatz
    lager += LAGER_JE_REGION;
  });
  const g = Math.round(lager * z.eff.lager);
  return { betten: bett, plaetze, grenze: { nahrung: g, holz: g, stein: g, muenzen: Infinity } };
}

// Arbeiter verteilen: zuerst die Nahrung, dann reihum; gibt Map "i:p" → Anzahl
export function arbeiterVerteilen(z) {
  const liste = [];
  z.regionen.forEach((r, i) => { if (r.besitz === 'eigen') r.bauten.forEach((b, p) => { if (arbeitsplaetze(b)) liste.push({ i, p, b, n: arbeitsplaetze(b), nahrung: NAHRUNG_BAU.has(b.typ) }); }); });
  const soll = new Map(), key = x => x.i + ':' + x.p;
  let rest = z.leute;
  // Nahrung zuerst, so viel wie gegessen wird (plus etwas Puffer)
  let bedarf = z.leute * ESSEN * 1.3;
  for (const x of liste.filter(x => x.nahrung).sort((a, b) => ertragJe(z, b) - ertragJe(z, a))) {
    while (bedarf > 0 && rest > 0 && (soll.get(key(x)) || 0) < x.n) { soll.set(key(x), (soll.get(key(x)) || 0) + 1); rest--; bedarf -= Math.max(0.5, ertragJe(z, x)); }
  }
  const andere = liste.filter(x => !x.nahrung);
  let weiter = true;
  while (rest > 0 && weiter) { weiter = false; for (const x of andere) if (rest > 0 && (soll.get(key(x)) || 0) < x.n) { soll.set(key(x), (soll.get(key(x)) || 0) + 1); rest--; weiter = true; } }
  for (const x of liste.filter(x => x.nahrung)) while (rest > 0 && (soll.get(key(x)) || 0) < x.n) { soll.set(key(x), (soll.get(key(x)) || 0) + 1); rest--; }
  return { soll, frei: rest };
}
function ertragJe(z, x) { const e = ertragVon(z, x.i, x.b, 1); return e.nahrung || 0; }

// Ertrag eines Gebäudes pro Runde (mit Jahreszeit), faktoren für die Anzeige
export function ertragVon(z, i, b, arbeiter, faktoren, sz = saison(z)) {
  const g = BAUTEN[b?.typ];
  if (!g?.prod) return {};
  const r = reg(z, i), out = {};
  const stufe = 1 + 0.5 * (b.stufe - 1);
  const ort = r.ort && ORTE[r.ort]?.bau === b.typ ? 2 : 1;
  const reich = r.reich ? 1.25 : 1;
  const brunnen = b.typ === 'acker' ? z.regionen[i].bauten.reduce((s, x) => s + (x?.typ === 'brunnen' ? 0.3 * x.stufe : 0), 0) : 0;
  const zeit = g.art === 'acker' ? sz.acker : g.art === 'fisch' ? sz.fisch : 1;
  if (faktoren) Object.assign(faktoren, { stufe: stufe - 1, ort: ort > 1, reich: reich > 1, brunnen, saison: zeit });
  for (const [res, v] of Object.entries(g.prod)) out[res] = v * arbeiter * stufe * ort * reich * (1 + brunnen) * zeit * z.eff.prod * Math.max(0.2, z.eff.res?.[res] ?? 1);
  return out;
}

// ---------- Rundenende ----------
// Rechnet eine Runde durch. Gibt einen Bericht zurück; mit probe = true wird z nicht verändert.
export function rundeBeenden(z, probe = false) {
  if (probe) z = structuredClone(z);
  if (z.ereignis && !probe) ereignisWaehlen(z, EREIGNISSE.find(e => e.id === z.ereignis.id)?.wahl.length - 1 ?? 0);
  const vorher = { ...z.vorrat, leute: z.leute };
  const sz = saison(z), I = info(z), bericht = { saison: sz.name, posten: [], verloren: {}, ereignisse: [] };
  const { soll, frei } = arbeiterVerteilen(z);
  const gewinn = { nahrung: 0, holz: 0, stein: 0, muenzen: 0 };
  // Ertrag
  z.regionen.forEach((r, i) => {
    if (r.besitz !== 'eigen') return;
    r.bauten.forEach((b, p) => {
      if (!b) return;
      const e = ertragVon(z, i, b, soll.get(i + ':' + p) || 0, null, sz);
      for (const [res, v] of Object.entries(e)) { gewinn[res] += v; if (v > 0) bericht.posten.push({ i, p, res, v }); }
    });
  });
  // Wer keine Arbeit hat, sammelt Brennholz; am Lagerfeuer fällt immer etwas Holz an
  gewinn.holz += frei * 1 + 2;
  // Steuern
  const steuer = z.leute * STEUER * Math.max(0.2, z.eff.res?.muenzen ?? 1);
  gewinn.muenzen += steuer;
  for (const res of RES) z.vorrat[res] += gewinn[res];
  // Essen und Heizen
  z.vorrat.nahrung -= z.leute * ESSEN;
  let heizen = 0;
  if (sz.heizen) { for (const r of z.regionen) if (r.besitz === 'eigen') for (const b of r.bauten) if (BAUTEN[b?.typ]?.heizen) heizen += BAUTEN[b.typ].heizen; }
  z.vorrat.holz -= heizen;
  let kalt = false;
  if (z.vorrat.holz < 0) { kalt = true; z.vorrat.holz = 0; }
  // Hunger: wer nichts zu essen hat, zieht fort
  let weg = 0;
  if (z.vorrat.nahrung < 0) { weg = Math.min(z.leute - 1, Math.ceil(-z.vorrat.nahrung / 3)); z.vorrat.nahrung = 0; z.stats.hunger++; }
  if (kalt) weg = Math.min(z.leute - 1, weg + 1);
  z.leute -= weg;
  // Lager voll: Überschuss geht verloren
  for (const res of WAREN) if (z.vorrat[res] > I.grenze[res]) { bericht.verloren[res] = Math.floor(z.vorrat[res] - I.grenze[res]); z.vorrat[res] = I.grenze[res]; }
  // Zuzug: freie Betten und Nahrung übrig
  let neu = 0;
  const freiBetten = I.betten - z.leute;
  if (!weg && freiBetten > 0 && z.vorrat.nahrung >= 3) neu = Math.min(freiBetten, 1 + Math.floor(z.vorrat.nahrung / 25), 3);
  z.leute += neu;
  z.stats.spitze = Math.max(z.stats.spitze, z.leute);
  z.stats.verdient += gewinn.muenzen;
  // Räuber
  for (let i = 0; i < z.regionen.length; i++) {
    const r = z.regionen[i];
    if (r.lager?.art !== 'raeuber' || r.besitz === 'eigen') continue;
    r.lager.naechster = (r.lager.naechster ?? 3) - 1;
    if (r.lager.naechster > 0) continue;
    r.lager.naechster = 3;
    const ziele = reg(z, i).nachbarn.filter(j => z.regionen[j].besitz === 'eigen' && !geschuetzt(z, j));
    if (!ziele.length) continue;
    const j = ziele[Math.floor(zufall(z) * ziele.length)];
    const st = r.lager.staerke || 1, anteil = 0.15 + 0.08 * st, max = 10 + 8 * st;
    const raub = { nahrung: Math.min(max, Math.floor(z.vorrat.nahrung * anteil)), holz: Math.min(max, Math.floor(z.vorrat.holz * anteil)) };
    for (const [res, v] of Object.entries(raub)) z.vorrat[res] -= v;
    bericht.ereignisse.push({ art: 'raub', i, j, raub });
    melden(z, `Räuber aus ${reg(z, i).name} plündern ${reg(z, j).name}: ${raub.nahrung} Nahrung und ${raub.holz} Holz weg. Ein Wachturm schützt.`, 'warnung', j);
  }
  bericht.gewinn = gewinn; bericht.steuer = steuer; bericht.heizen = heizen; bericht.kalt = kalt; bericht.weg = weg; bericht.neu = neu; bericht.frei = frei;
  bericht.diff = { nahrung: z.vorrat.nahrung - vorher.nahrung, holz: z.vorrat.holz - vorher.holz, stein: z.vorrat.stein - vorher.stein, muenzen: z.vorrat.muenzen - vorher.muenzen, leute: z.leute - vorher.leute };
  if (probe) return bericht;
  if (weg) melden(z, kalt ? `${weg} ${weg > 1 ? 'sind' : 'ist'} fortgezogen: Es war zu kalt${z.vorrat.nahrung <= 0 ? ' und zu wenig zu essen' : ''}.` : `${weg} ${weg > 1 ? 'sind' : 'ist'} fortgezogen: Es gab nicht genug zu essen.`, 'warnung');
  if (neu) melden(z, `${neu} ${neu > 1 ? 'Leute sind' : 'Person ist'} zugezogen.`, 'leise');
  // Nächste Runde
  z.runde++;
  z.aktionen = maxAktionen(z);
  z.handelRest = handelMax(z);
  z.letzte = bericht;
  if ((z.runde - 1) % 4 === 3) melden(z, 'Der Winter beginnt: Auf den Äckern wächst kaum etwas, Hütten brauchen Holz.', 'warnung');
  if ((z.runde - 1) % 4 === 0) {
    melden(z, `Ein neues Jahr beginnt: Jahr ${jahr(z)}.`, 'leise');
    for (const r of z.regionen) if (r.lager?.art === 'raeuber' && r.besitz !== 'eigen' && (r.lager.staerke || 1) < 4) {
      r.lager.staerke = (r.lager.staerke || 1) + 1;
      if (r.besitz === 'bekannt') melden(z, `Die Räuberbande wird größer (Stärke ${r.lager.staerke}): Sie plündert mehr, und Vertreiben kostet mehr.`, 'warnung');
    }
  }
  aufgabenPruefen(z);
  auftraegePruefen(z);
  ereignisWuerfeln(z);
  return bericht;
}

// Wachturm höchstens zwei Regionen entfernt
export function turmInReichweite(z, i) {
  const k = karteVon(z), nah = new Set([i, ...k.regionen[i].nachbarn]);
  for (const j of k.regionen[i].nachbarn) for (const n of k.regionen[j].nachbarn) nah.add(n);
  return [...nah].some(j => z.regionen[j].besitz === 'eigen' && z.regionen[j].bauten.some(b => b?.typ === 'wachturm'));
}
export function geschuetzt(z, j) {
  const hatTurm = i => z.regionen[i].besitz === 'eigen' && z.regionen[i].bauten.some(b => b?.typ === 'wachturm');
  return hatTurm(j) || reg(z, j).nachbarn.some(hatTurm);
}
export const handelMax = z => { let n = 0; for (const r of z.regionen) if (r.besitz === 'eigen') for (const b of r.bauten) if (b?.typ === 'markt') n += BAUTEN.markt.handel * b.stufe; return n; };

function aufgabenPruefen(z) {
  let a = AUFGABEN[z.aufgabe];
  while (a && a.ziel(z)) {
    for (const [r, v] of Object.entries(a.belohnung)) z.vorrat[r] += v;
    z.aufgabe++;
    melden(z, `Aufgabe geschafft: ${a.titel}`, 'gut');
    a = AUFGABEN[z.aufgabe];
  }
}

// ---------- Aktionen ----------
const nebenEigen = (z, i) => reg(z, i).nachbarn.some(j => z.regionen[j].besitz === 'eigen');
const aktionDa = z => (z.aktionen > 0 ? null : { ok: false, grund: 'Keine Aktion mehr übrig. Beende die Runde.' });
const pruefen = (z, k) => (bezahlbar(z, k) ? { ok: true, kosten: k } : { ok: false, kosten: k, grund: 'Dafür fehlt noch etwas.' });

export function erkundenPruefen(z, i) {
  const r = z.regionen[i];
  if (!r || r.besitz !== 'nebel') return { ok: false, grund: 'Schon erkundet.' };
  if (!reg(z, i).nachbarn.some(j => z.regionen[j].besitz !== 'nebel')) return { ok: false, grund: 'Nur Regionen neben bekanntem Land lassen sich erkunden.' };
  return aktionDa(z) || pruefen(z, kostenErkunden(z));
}
export function besiedelnPruefen(z, i) {
  const r = z.regionen[i];
  if (!r || r.besitz === 'eigen') return { ok: false, grund: 'Gehört schon dir.' };
  if (r.besitz === 'nebel') return { ok: false, grund: 'Erst erkunden.' };
  if (r.lager) return { ok: false, grund: r.lager.art === 'raeuber' ? 'Hier hausen Räuber. Erst vertreiben.' : 'Hier leben schon Leute. Verhandle mit ihnen.' };
  if (!nebenEigen(z, i)) return { ok: false, grund: 'Nur Regionen neben deinem Land.' };
  const kosten = kostenBesiedeln(z), I = info(z);
  for (const [res, v] of Object.entries(kosten)) if (v > I.grenze[res]) return { ok: false, kosten, grund: `Dein Lager fasst nur ${I.grenze[res]} ${RES_NAME[res]}. Baue zuerst ein Lager.` };
  return aktionDa(z) || pruefen(z, kosten);
}
export function verhandelnPruefen(z, i) {
  const r = z.regionen[i];
  if (r?.lager?.art !== 'freunde' || r.besitz !== 'bekannt') return { ok: false, grund: '' };
  if (!nebenEigen(z, i)) return { ok: false, grund: 'Erst eine Region daneben besitzen.' };
  return aktionDa(z) || pruefen(z, r.lager.wunsch);
}
export function vertreibenPruefen(z, i) {
  const r = z.regionen[i];
  if (r?.lager?.art !== 'raeuber' || r.besitz !== 'bekannt') return { ok: false, grund: '' };
  if (!nebenEigen(z, i)) return { ok: false, grund: 'Erst eine Region daneben besitzen.' };
  if (!turmInReichweite(z, i)) return { ok: false, kosten: kostenVertreiben(z, i), grund: 'Dafür brauchst du einen Wachturm in einer deiner Regionen in der Nähe (höchstens zwei Regionen weit).' };
  return aktionDa(z) || pruefen(z, kostenVertreiben(z, i));
}
export function bauenPruefen(z, i, typ) {
  const r = z.regionen[i], g = BAUTEN[typ], k = reg(z, i);
  if (!r || r.besitz !== 'eigen') return { ok: false, grund: 'Bauen geht nur auf deinem Land.' };
  if (!g || g.fest) return { ok: false, grund: '' };
  if (!g.auf.includes(k.typ)) return { ok: false, grund: `${g.name} geht nur auf ${g.auf.map(t => GELAENDE[t].name).join(', ')}.` };
  if (!r.bauten.some(b => !b)) return { ok: false, grund: 'Kein Bauplatz mehr frei.' };
  if (g.max && gebaeudeAnzahl(z, typ) >= g.max) return { ok: false, grund: `Nur ${g.max} ${g.name} pro Insel.` };
  const kosten = kostenBau(z, typ), I = info(z);
  for (const [res, v] of Object.entries(kosten)) if (v > I.grenze[res]) return { ok: false, kosten, grund: `Dein Lager fasst nur ${I.grenze[res]} ${RES_NAME[res]}. Baue zuerst ein Lager.` };
  return aktionDa(z) || pruefen(z, kosten);
}
export function ausbauPruefen(z, i, p) {
  const b = z.regionen[i]?.bauten[p];
  if (!b || BAUTEN[b.typ].fest) return { ok: false, grund: '' };
  if (b.stufe >= MAX_STUFE) return { ok: false, grund: 'Ganz ausgebaut.' };
  if (b.typ === 'rathaus' && b.stufe >= 3) return { ok: false, grund: 'Das Rathaus ist ganz ausgebaut.' };
  const kosten = kostenAusbau(z, b), I = info(z);
  for (const [res, v] of Object.entries(kosten)) if (v > I.grenze[res]) return { ok: false, kosten, grund: `Dein Lager fasst nur ${I.grenze[res]} ${RES_NAME[res]}. Baue zuerst ein Lager.` };
  return aktionDa(z) || pruefen(z, kosten);
}
export function rueckgabe(z, b) {
  const g = BAUTEN[b.typ], k = {};
  for (const [r, v] of Object.entries(g.kosten || {})) k[r] = Math.floor(v * 0.5);
  return k;
}
export const HANDEL_MENGE = 10;
export const PREISE = { nahrung: { kaufen: 10, verkaufen: 5 }, holz: { kaufen: 12, verkaufen: 6 }, stein: { kaufen: 18, verkaufen: 10 } };
export function handelnPruefen(z, ware, richtung) {
  if (!handelMax(z)) return { ok: false, grund: 'Dafür brauchst du einen Markt.' };
  if (z.handelRest <= 0) return { ok: false, grund: 'Der Markt hat diese Runde genug gehandelt.' };
  const p = PREISE[ware];
  if (richtung === 'kaufen') {
    if (z.vorrat.muenzen < p.kaufen) return { ok: false, grund: 'Zu wenig Münzen.' };
    if (z.vorrat[ware] + HANDEL_MENGE > info(z).grenze[ware]) return { ok: false, grund: 'Dafür ist im Lager kein Platz.' };
  } else if (z.vorrat[ware] < HANDEL_MENGE) return { ok: false, grund: `Zu wenig ${RES_NAME[ware]}.` };
  return { ok: true };
}

// Eine Aktion des Spielers. Gibt { ok, grund?, kosten? } zurück.
export function anwenden(z, a) {
  if (z.ende) return { ok: false, grund: 'Diese Insel ist vorbei.' };
  const i = a.region;
  if (a.art === 'erkunden') {
    const p = erkundenPruefen(z, i);
    if (!p.ok) return p;
    bezahlen(z, p.kosten); z.aktionen--;
    const r = z.regionen[i];
    r.besitz = 'bekannt'; r.seit = z.runde;
    z.stats.erkundet++;
    const k = reg(z, i);
    if (r.ort === 'ruine') {
      const fund = { holz: Math.round(25 * z.eff.funde), stein: Math.round(15 * z.eff.funde), muenzen: Math.round(20 * z.eff.funde) };
      for (const [res, v] of Object.entries(fund)) z.vorrat[res] += v;
      z.stats.funde++;
      melden(z, `In der alten Ruine von ${k.name} liegen Vorräte: ${fund.holz} Holz, ${fund.stein} Stein, ${fund.muenzen} Münzen.`, 'gut', i);
    } else if (r.lager?.art === 'freunde') melden(z, `In ${k.name} leben ${r.lager.leute} Siedler. Sie würden sich dir anschließen, wenn du ihnen etwas mitbringst.`, 'gut', i);
    else if (r.lager?.art === 'raeuber') melden(z, `In ${k.name} haust eine Räuberbande. Sie plündert, was daneben liegt.`, 'warnung', i);
    else if (r.ort) melden(z, `${k.name}: ${ORTE[r.ort].name}. ${ORTE[r.ort].text}`, 'gut', i);
    aufgabenPruefen(z);
    return p;
  }
  if (a.art === 'besiedeln') {
    const p = besiedelnPruefen(z, i);
    if (!p.ok) return p;
    bezahlen(z, p.kosten); z.aktionen--;
    z.regionen[i].besitz = 'eigen'; z.regionen[i].seit = z.runde;
    z.stats.besiedelt++;
    melden(z, `${reg(z, i).name} gehört jetzt zu deinem Reich.`, 'gut', i);
    siegPruefen(z);
    aufgabenPruefen(z);
    auftraegePruefen(z);
    return p;
  }
  if (a.art === 'verhandeln') {
    const p = verhandelnPruefen(z, i);
    if (!p.ok) return p;
    bezahlen(z, p.kosten); z.aktionen--;
    const r = z.regionen[i], n = r.lager.leute;
    r.besitz = 'eigen'; r.seit = z.runde; r.mitgebracht = n; r.lager = null;
    z.leute += n; z.stats.spitze = Math.max(z.stats.spitze, z.leute); z.stats.freunde++;
    melden(z, `Die Siedler von ${reg(z, i).name} schließen sich dir an: ${n} Leute und ihr Land.`, 'gut', i);
    siegPruefen(z);
    aufgabenPruefen(z);
    auftraegePruefen(z);
    return p;
  }
  if (a.art === 'vertreiben') {
    const p = vertreibenPruefen(z, i);
    if (!p.ok) return p;
    bezahlen(z, p.kosten); z.aktionen--;
    z.regionen[i].lager = null;
    z.stats.vertrieben++;
    melden(z, `Die Räuber aus ${reg(z, i).name} sind fort. Das Land kann besiedelt werden.`, 'gut', i);
    auftraegePruefen(z);
    return p;
  }
  if (a.art === 'bauen') {
    const p = bauenPruefen(z, i, a.typ);
    if (!p.ok) return p;
    bezahlen(z, p.kosten); z.aktionen--;
    const platz = a.platz != null && !z.regionen[i].bauten[a.platz] ? a.platz : z.regionen[i].bauten.findIndex(b => !b);
    z.regionen[i].bauten[platz] = { typ: a.typ, stufe: 1, seit: z.runde };
    z.stats.gebaut++;
    auftraegePruefen(z);
    if (a.typ === 'rathaus') z.aktionen++;
    if (a.typ === 'markt') z.handelRest = handelMax(z);
    aufgabenPruefen(z);
    return { ...p, platz };
  }
  if (a.art === 'ausbauen') {
    const p = ausbauPruefen(z, i, a.platz);
    if (!p.ok) return p;
    bezahlen(z, p.kosten); z.aktionen--;
    const b = z.regionen[i].bauten[a.platz];
    b.stufe++;
    z.stats.ausgebaut++;
    auftraegePruefen(z);
    if (b.typ === 'rathaus') z.aktionen++;
    if (b.typ === 'markt') z.handelRest += BAUTEN.markt.handel;
    aufgabenPruefen(z);
    return p;
  }
  if (a.art === 'abreissen') {
    const b = z.regionen[i]?.bauten[a.platz];
    if (!b || BAUTEN[b.typ].fest) return { ok: false, grund: 'Das bleibt stehen.' };
    const k = rueckgabe(z, b);
    for (const [r, v] of Object.entries(k)) z.vorrat[r] += v;
    z.regionen[i].bauten[a.platz] = null;
    z.aktionen = Math.min(z.aktionen, maxAktionen(z));
    return { ok: true, zurueck: k };
  }
  if (a.art === 'handeln') {
    const p = handelnPruefen(z, a.ware, a.richtung);
    if (!p.ok) return p;
    const pr = PREISE[a.ware];
    if (a.richtung === 'kaufen') { z.vorrat.muenzen -= pr.kaufen; z.vorrat[a.ware] += HANDEL_MENGE; }
    else { z.vorrat[a.ware] -= HANDEL_MENGE; z.vorrat.muenzen += pr.verkaufen; z.stats.verdient += pr.verkaufen; }
    z.handelRest--;
    return { ok: true };
  }
  if (a.art === 'ereignis') {
    if (!z.ereignis) return { ok: false, grund: '' };
    const e = EREIGNISSE.find(x => x.id === z.ereignis.id), w = e?.wahl[a.wahl];
    if (!w) return { ok: false, grund: '' };
    if (w.kosten && !bezahlbar(z, w.kosten)) return { ok: false, kosten: w.kosten, grund: 'Dafür fehlt etwas.' };
    ereignisWaehlen(z, a.wahl);
    return { ok: true };
  }
  if (a.art === 'weiterziehen') {
    if (!z.gerettet) return { ok: false, grund: 'Vereine erst die ganze Insel.' };
    z.ende = 'weiter';
    z.wissen = wissenVon(z).summe;
    return { ok: true };
  }
  if (a.art === 'aufgeben') { z.ende = 'aufgegeben'; z.wissen = 0; return { ok: true }; }
  return { ok: false, grund: 'Unbekannte Aktion' };
}

function siegPruefen(z) {
  if (!z.gerettet && z.regionen.every(r => r.besitz === 'eigen')) {
    z.gerettet = true;
    for (const a of z.auftraege || []) if (a.stand === 'offen' && a.id === 'hunger') { a.stand = 'erfuellt'; melden(z, 'Auftrag erfüllt: Kein Hunger auf der ganzen Insel.', 'gut'); }
    melden(z, `Die ganze Insel ist vereint, in ${z.runde} Runden.`, 'gut');
  }
}

// ---------- Wissen ----------
export function wissenVon(z) {
  let stufen = 0;
  for (const r of z.regionen) for (const b of r.bauten) if (b && b.typ !== 'feuer') stufen += b.stufe;
  const teile = [
    ['Regionen', z.regionen.length * 4, `${z.regionen.length} × 4`],
    ['Meiste Leute', Math.floor(z.stats.spitze / 2), `${z.stats.spitze} ÷ 2`],
    ['Gebäude und Ausbauten', stufen, `${stufen}`],
    ['Siedler gewonnen', z.stats.freunde * 5, `${z.stats.freunde} × 5`],
    ['Räuber vertrieben', z.stats.vertrieben * 5, `${z.stats.vertrieben} × 5`],
    ['Aufträge erfüllt', (z.auftraege || []).filter(a => a.stand === 'erfuellt').reduce((n, a) => n + (AUFTRAEGE.find(x => x.id === a.id)?.wissen || 0), 0), `${(z.auftraege || []).filter(a => a.stand === 'erfuellt').length} von ${(z.auftraege || []).length}`],
  ];
  const roh = teile.reduce((n, t) => n + t[1], 0);
  const tempo = Math.max(0.6, Math.min(1.6, 1.9 - z.runde / 50));
  const faktor = wissensFaktor(z.merkmale);
  return { teile, roh, tempo, faktor, summe: Math.max(1, Math.round(roh * tempo * faktor)) };
}

// ---------- Inselaufträge: Nebenziele für zusätzliches Wissen ----------
const zaehle = (z, typen) => z.regionen.reduce((n, r) => n + (r.besitz === 'eigen' ? r.bauten.filter(b => b && typen.includes(b.typ)).length : 0), 0);
export const AUFTRAEGE = [
  { id: 'leute15', text: '15 Leute bis Runde 16', wissen: 10, frist: 16, ok: z => z.leute >= 15 },
  { id: 'leute30', text: '30 Leute bis Runde 32', wissen: 14, frist: 32, ok: z => z.leute >= 30 },
  { id: 'land6', text: '6 Regionen bis Runde 20', wissen: 10, frist: 20, ok: z => eigene(z) >= 6 },
  { id: 'freunde', text: 'Alle Siedlerlager für dich gewinnen', wissen: 12, wenn: z => z.anfang.freunde > 0, ok: z => z.stats.freunde >= z.anfang.freunde },
  { id: 'raeuber', text: 'Alle Räuber bis Runde 28 vertreiben', wissen: 12, frist: 28, wenn: z => z.anfang.raeuber > 0, ok: z => z.stats.vertrieben >= z.anfang.raeuber },
  { id: 'hunger', text: 'Die ganze Insel ohne Hunger', wissen: 8, ok: () => false },
  { id: 'nahrung6', text: '6 Äcker oder Fischer', wissen: 6, ok: z => zaehle(z, ['acker', 'fischer']) >= 6 },
  { id: 'stufe3', text: 'Drei Gebäude auf Stufe 3', wissen: 10, ok: z => z.regionen.reduce((n, r) => n + (r.besitz === 'eigen' ? r.bauten.filter(b => b && b.stufe >= 3).length : 0), 0) >= 3 },
  { id: 'ruinen', text: 'Alle Ruinen erkunden', wissen: 8, wenn: z => z.anfang.ruinen > 0, ok: z => z.stats.funde >= z.anfang.ruinen },
  { id: 'vorrat', text: 'Vor dem ersten Winter 60 Nahrung lagern', wissen: 6, frist: 4, ok: z => z.vorrat.nahrung >= 60 },
];
export function auftraegePruefen(z) {
  for (const a of z.auftraege || []) {
    if (a.stand !== 'offen') continue;
    const d = AUFTRAEGE.find(x => x.id === a.id);
    if (!d) continue;
    if (a.id === 'hunger' && z.stats.hunger) { a.stand = 'verpasst'; melden(z, 'Auftrag verpasst: Es gab Hunger.', 'leise'); continue; }
    if (d.ok(z) && (!d.frist || z.runde <= d.frist)) { a.stand = 'erfuellt'; melden(z, `Auftrag erfüllt: ${d.text} (+${d.wissen} Wissen am Ende).`, 'gut'); }
    else if (d.frist && z.runde > d.frist) { a.stand = 'verpasst'; melden(z, `Auftrag verpasst: ${d.text}.`, 'leise'); }
  }
}

// ---------- Ereignisse: ab und zu eine Entscheidung zu Beginn der Runde ----------
const freieBetten = z => info(z).betten - z.leute;
const besitzt = (z, typ) => z.regionen.some(r => r.besitz === 'eigen' && r.bauten.some(b => b?.typ === typ));
const nebelZiel = z => { const k = z.regionen.map((r, i) => i).filter(i => z.regionen[i].besitz === 'nebel' && reg(z, i).nachbarn.some(j => z.regionen[j].besitz !== 'nebel')); return k.length ? k[Math.floor(zufall(z) * k.length)] : -1; };
const gib = (z, k) => { for (const [r, v] of Object.entries(k)) z.vorrat[r] = (z.vorrat[r] || 0) + v; };
export const EREIGNISSE = [
  { id: 'haendler', titel: 'Ein wandernder Händler', text: 'Ein Händler mit einem Karren voller Waren macht Rast am Feuer.', wenn: () => true,
    wahl: [
      { text: '20 Holz gegen 16 Münzen', kosten: { holz: 20 }, tun: z => { gib(z, { muenzen: 16 }); return 'Der Händler nimmt das Holz.'; } },
      { text: '12 Stein für 18 Münzen kaufen', kosten: { muenzen: 18 }, tun: z => { gib(z, { stein: 12 }); return 'Zwölf Steine liegen jetzt am Feuer.'; } },
      { text: 'Weiterziehen lassen', tun: () => 'Der Händler zieht weiter.' }] },
  { id: 'wanderer', titel: 'Wanderer am Feuer', text: 'Zwei Wanderer fragen, ob sie bleiben dürfen. Sie kennen die Insel gut.', wenn: z => freieBetten(z) >= 2,
    wahl: [
      { text: 'Aufnehmen: 2 Leute mehr', tun: z => { z.leute += 2; z.stats.spitze = Math.max(z.stats.spitze, z.leute); return 'Zwei neue Leute im Dorf.'; } },
      { text: 'Mit Proviant losschicken: Sie erkunden eine Region', kosten: { nahrung: 6 }, tun: z => { const i = nebelZiel(z); if (i < 0) return 'Sie finden nichts Neues.'; z.regionen[i].besitz = 'bekannt'; z.stats.erkundet++; return `Sie berichten von ${reg(z, i).name}.`; } },
      { text: 'Weiterschicken', tun: () => 'Die Wanderer ziehen weiter.' }] },
  { id: 'sturm', titel: 'Ein Sturm zieht auf', text: 'Dunkle Wolken über dem Meer. Die Dächer werden das nicht alle halten.', wenn: z => saison(z).name !== 'Sommer' && besitzt(z, 'huette'),
    wahl: [
      { text: 'Dächer sichern', kosten: { holz: 10 }, tun: () => 'Die Dächer halten.' },
      { text: 'Hoffen, dass es gut geht', tun: z => { if (zufall(z) < 0.5) return 'Glück gehabt: Der Sturm zieht vorbei.'; const n = Math.floor(z.vorrat.nahrung * 0.25); z.vorrat.nahrung -= n; z.vorrat.holz = Math.max(0, z.vorrat.holz - 8); return `Der Sturm deckt Dächer ab: ${n} Nahrung und 8 Holz verdorben.`; } }] },
  { id: 'fest', titel: 'Erntefest', text: 'Die Scheunen sind voll. Die Leute wollen feiern.', wenn: z => saison(z).name === 'Herbst' && z.vorrat.nahrung >= 20,
    wahl: [
      { text: 'Fest feiern: +1 Aktion in dieser Runde', kosten: { nahrung: 15 }, tun: z => { z.aktionen++; return 'Ein schönes Fest. Alle packen mit an.'; } },
      { text: 'Lieber einlagern', tun: () => 'Die Vorräte bleiben, wo sie sind.' }] },
  { id: 'muenzen', titel: 'Ein alter Beutel', text: 'Kinder haben am Ufer einen Beutel mit alten Münzen gefunden.', wenn: () => true,
    wahl: [{ text: 'In die Dorfkasse: +15 Münzen', tun: z => { gib(z, { muenzen: 15 }); return '15 Münzen mehr in der Kasse.'; } }] },
  { id: 'fieber', titel: 'Fieber', text: 'Im Dorf geht ein Fieber um.', wenn: z => saison(z).name === 'Winter' && z.leute >= 6,
    wahl: [
      { text: 'Kräuter kaufen', kosten: { muenzen: 15 }, tun: () => 'Die Kräuter helfen, alle werden gesund.' },
      { text: 'Abwarten', tun: z => { const n = zufall(z) < 0.5 ? 1 : 2; z.leute = Math.max(1, z.leute - n); return `${n} ${n > 1 ? 'Leute verlassen' : 'Person verlässt'} das Dorf.`; } }] },
  { id: 'baumeister', titel: 'Ein Baumeister', text: 'Eine Baumeisterin bietet für eine Runde ihre Hilfe an.', wenn: z => z.runde >= 4,
    wahl: [
      { text: 'Anheuern: +2 Aktionen in dieser Runde', kosten: { muenzen: 20 }, tun: z => { z.aktionen += 2; return 'Mit ihrer Hilfe geht diese Runde mehr.'; } },
      { text: 'Danke, nein', tun: () => 'Sie zieht weiter.' }] },
  { id: 'frieden', titel: 'Ein Bote der Räuber', text: 'Gegen ein paar Münzen versprechen die Räuber, dich ein Jahr in Ruhe zu lassen.', wenn: z => z.regionen.some(r => r.lager?.art === 'raeuber' && r.besitz === 'bekannt'),
    wahl: [
      { text: 'Zahlen: ein Jahr Ruhe', kosten: { muenzen: 25 }, tun: z => { for (const r of z.regionen) if (r.lager?.art === 'raeuber') r.lager.naechster = (r.lager.naechster || 0) + 4; return 'Die Räuber halten still, vorerst.'; } },
      { text: 'Ablehnen', tun: () => 'Der Bote geht mit leeren Händen.' }] },
  { id: 'klar', titel: 'Ein klarer Morgen', text: 'Der Nebel lichtet sich für ein paar Stunden. Von der Anhöhe sieht man weit.', wenn: z => nebelZiel(z) >= 0,
    wahl: [{ text: 'Genau hinsehen: eine Region erkunden', tun: z => { const i = nebelZiel(z); if (i < 0) return 'Nichts Neues zu sehen.'; z.regionen[i].besitz = 'bekannt'; z.stats.erkundet++; return `Jetzt kennst du ${reg(z, i).name}.`; } }] },
  { id: 'woelfe', titel: 'Wölfe', text: 'Im Wald heulen Wölfe. Sie kommen nachts an die Vorräte.', wenn: z => saison(z).name === 'Winter' && z.regionen.some((r, i) => r.besitz === 'eigen' && reg(z, i).typ === 'wald'),
    wahl: [
      { text: 'Zäune bauen', kosten: { holz: 12 }, tun: () => 'Die Zäune halten die Wölfe fern.' },
      { text: 'Nichts tun', tun: z => { const n = Math.min(12, Math.floor(z.vorrat.nahrung)); z.vorrat.nahrung -= n; return `Die Wölfe holen sich ${n} Nahrung.`; } }] },
  { id: 'markttag', titel: 'Markttag', text: 'Händler von weit her kommen auf deinen Markt.', wenn: z => handelMax(z) > 0,
    wahl: [{ text: 'Willkommen: 4 Geschäfte mehr in dieser Runde', tun: z => { z.handelRest += 4; return 'Der Markt ist voll.'; } }] },
  { id: 'regen', titel: 'Warmer Regen', text: 'Ein milder Regen über den Feldern.', wenn: z => saison(z).name === 'Frühling' && besitzt(z, 'acker'),
    wahl: [{ text: 'Gut für die Saat: +10 Nahrung', tun: z => { gib(z, { nahrung: 10 }); return 'Die Felder grünen.'; } }] },
];
function ereignisWuerfeln(z) {
  if (z.ereignis || z.runde < 3 || z.gerettet) return;
  if (z.runde - (z.letztesEreignis || 0) < 3) return;
  if (zufall(z) > 0.45) return;
  const moegl = EREIGNISSE.filter(e => e.wenn(z) && e.id !== z.letzteId);
  if (!moegl.length) return;
  const e = moegl[Math.floor(zufall(z) * moegl.length)];
  z.ereignis = { id: e.id, runde: z.runde };
  z.letztesEreignis = z.runde; z.letzteId = e.id;
}
export function ereignisWaehlen(z, k) {
  const e = EREIGNISSE.find(x => x.id === z.ereignis?.id);
  z.ereignis = null;
  if (!e) return;
  const w = e.wahl[k] || e.wahl[e.wahl.length - 1];
  if (w.kosten && !bezahlbar(z, w.kosten)) { melden(z, `${e.titel}: ${e.wahl[e.wahl.length - 1].tun(z)}`, 'leise'); return; }
  if (w.kosten) bezahlen(z, w.kosten);
  melden(z, `${e.titel}: ${w.tun(z)}`, 'gut');
  auftraegePruefen(z);
}
