// Dauerhafter Fortschritt über alle Inseln:
// – Wissen bekommt man, wenn eine Insel ganz erkundet ist, und für Erfolge.
// – In der Chronik gibt man es auf einer Karte aus Feldern aus: Jedes gekaufte Feld öffnet seine Nachbarn.
// – Nach jeder Insel wählt man die nächste aus drei Angeboten mit eigenen Merkmalen.
import { spirale, NACHBARN, zufallVon } from './hex.js?v=0.5.0';

const pct = w => Math.round(w * 100) + ' %';

// ---------- Skill-Karte ----------
export const KARTE_RADIUS = 4;
export const SEKTOREN = [
  { id: 'wald', name: 'Wald', typen: ['holz', 'bau'] },
  { id: 'felder', name: 'Felder', typen: ['nahrung', 'start'] },
  { id: 'handel', name: 'Handel', typen: ['muenzen', 'startM'] },
  { id: 'spaeher', name: 'Späher', typen: ['licht', 'funde'] },
  { id: 'stein', name: 'Stein', typen: ['stein', 'lager'] },
  { id: 'dorf', name: 'Dorf', typen: ['prod', 'region'] },
];
// Grundwerte je Art; weiter außen wirkt ein Feld stärker
const TYPEN = {
  holz: { w: 0.1, icon: 'holz', namen: ['Scharfe Äxte', 'Holzkunde', 'Flinke Säger', 'Alte Wälder', 'Kräftige Arme'], text: w => `Holz +${pct(w)}` },
  bau: { w: 0.04, icon: 'bauen', namen: ['Gute Werkzeuge', 'Kluge Zimmerleute', 'Feste Gerüste', 'Sparsame Baumeister'], text: w => `Bauen ${pct(w)} günstiger` },
  nahrung: { w: 0.1, icon: 'nahrung', namen: ['Gute Saat', 'Volle Netze', 'Erntezeit', 'Reiche Felder', 'Fischerglück'], text: w => `Nahrung +${pct(w)}` },
  start: { w: 15, icon: 'lager', namen: ['Gepackte Karren', 'Vorratskammer', 'Reiche Mitgift', 'Volle Fässer'], text: w => `Start mit +${Math.round(w)} Holz und Nahrung` },
  muenzen: { w: 0.1, icon: 'muenze', namen: ['Gute Preise', 'Ehrliche Händler', 'Volle Kassen', 'Kluge Rechner', 'Weite Märkte'], text: w => `Münzen +${pct(w)}` },
  startM: { w: 10, icon: 'muenze', namen: ['Notgroschen', 'Erspartes', 'Reisekasse', 'Kleiner Schatz'], text: w => `Start mit +${Math.round(w)} Münzen` },
  licht: { w: 0.04, icon: 'erkunden', namen: ['Kundige Späher', 'Weite Blicke', 'Pfadfinder', 'Spurenleser'], text: w => `Erkunden ${pct(w)} günstiger` },
  funde: { w: 0.2, icon: 'erkunden', namen: ['Glückliche Hand', 'Spürnasen', 'Schatzsucher', 'Scharfe Augen'], text: w => `Funde in Ruinen +${pct(w)}` },
  stein: { w: 0.1, icon: 'stein', namen: ['Harte Meißel', 'Steinkunde', 'Tiefe Brüche', 'Starke Rücken'], text: w => `Stein +${pct(w)}` },
  lager: { w: 0.15, icon: 'lager', namen: ['Große Speicher', 'Feste Scheunen', 'Volle Böden', 'Trockene Keller'], text: w => `Speicher +${pct(w)}` },
  prod: { w: 0.05, icon: 'dorf', namen: ['Fleißige Hände', 'Gemeinsinn', 'Dorffest', 'Gute Nachbarn'], text: w => `Alle Gebäude +${pct(w)}` },
  region: { w: 0.04, icon: 'region', namen: ['Heimatkunde', 'Landkarten', 'Grenzsteine', 'Ortskunde'], text: w => `Besiedeln ${pct(w)} günstiger` },
  leute: { w: 1, icon: 'leute', namen: ['Mehr Siedler'], text: w => `Start mit ${Math.round(w)} ${w > 1 ? 'Leuten' : 'Person'} mehr` },
  aktionen: { w: 1, icon: 'dorf', namen: ['Gemeinschaft'], text: w => `+${Math.round(w)} Aktion pro Runde` },
};
// Besondere Felder in den Ecken
const MEILENSTEINE = {
  wald: { name: 'Meister der Axt', eff: [['holz', 0.4], ['bau', 0.08]] },
  felder: { name: 'Große Familien', eff: [['leute', 2]] },
  handel: { name: 'Marktrecht', eff: [['muenzen', 0.4]] },
  spaeher: { name: 'Alte Karten', eff: [['licht', 0.12]] },
  stein: { name: 'Steinmetzzunft', eff: [['stein', 0.4], ['lager', 0.3]] },
  dorf: { name: 'Gemeinschaft', eff: [['aktionen', 1]] },
};
const RING_PREIS = [0, 5, 9, 15, 24];
const rund = (typ, w) => (TYPEN[typ].w >= 1 ? Math.round(w) : Math.round(w * 100) / 100);

export const KNOTEN = (() => {
  const liste = [], zaehler = {};
  for (const [q, r] of spirale(KARTE_RADIUS)) {
    const d = (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
    const id = q + ',' + r;
    if (!d) { liste.push({ id, q, r, d, name: 'Ursprung', eff: [], sektor: null }); continue; }
    const x = 1.5 * q, y = 1.7320508 * (r + q / 2);
    const winkel = (Math.atan2(y, x) + Math.PI * 2 + 1e-6) % (Math.PI * 2);
    const sk = SEKTOREN[Math.floor(winkel / (Math.PI / 3)) % 6];
    const ecke = NACHBARN.some(([dq, dr]) => dq * d === q && dr * d === r);
    let name, eff;
    if (ecke && d === KARTE_RADIUS) ({ name, eff } = MEILENSTEINE[sk.id]);
    else if (ecke && d === 2 && sk.id === 'felder') { name = 'Mehr Siedler'; eff = [['leute', 1]]; }
    else {
      const typ = sk.typen[(q * 3 + r * 5 + d) & 1 ? 1 : 0];
      const w = rund(typ, TYPEN[typ].w * (0.7 + 0.3 * d));
      const n = zaehler[typ] = (zaehler[typ] || 0) + 1;
      name = TYPEN[typ].namen[(n - 1) % TYPEN[typ].namen.length];
      eff = [[typ, w]];
    }
    liste.push({ id, q, r, d, name, eff, sektor: sk.id, gross: ecke && (d === KARTE_RADIUS || (d === 2 && sk.id === 'felder')) });
  }
  return liste;
})();
export const KNOTEN_MAP = new Map(KNOTEN.map(k => [k.id, k]));
export const knotenText = k => k.eff.map(([t, w]) => TYPEN[t].text(w)).join(', ');
export const knotenIcon = k => (k.eff[0] ? TYPEN[k.eff[0][0]].icon : 'feuer');
export const knotenKurz = k => {
  if (!k.eff[0]) return '';
  const [t, w] = k.eff[0];
  if (t === 'start' || t === 'startM') return '+' + Math.round(w);
  if (t === 'leute' || t === 'aktionen') return '+' + Math.round(w);
  if (t === 'bau' || t === 'licht') return '−' + Math.round(w * 100) + '%';
  return '+' + Math.round(w * 100) + '%';
};

export function knotenPreis(meta, k) {
  const besessen = (meta.knoten || []).length - 1;
  return Math.round(RING_PREIS[k.d] * (1 + 0.08 * besessen) * (k.gross ? 2 : 1));
}
export function knotenKaufbar(meta, k) {
  const hat = new Set(meta.knoten || ['0,0']);
  if (hat.has(k.id)) return false;
  return NACHBARN.some(([dq, dr]) => hat.has((k.q + dq) + ',' + (k.r + dr)));
}
export function knotenKaufen(meta, id) {
  const k = KNOTEN_MAP.get(id);
  if (!k) throw new Error('Unbekanntes Feld');
  if ((meta.knoten || []).includes(id)) throw new Error('Schon freigeschaltet.');
  if (!knotenKaufbar(meta, k)) throw new Error('Erst ein Nachbarfeld freischalten.');
  const p = knotenPreis(meta, k);
  if (meta.wissen < p) throw new Error('Dafür reicht dein Wissen noch nicht.');
  return { ...meta, wissen: meta.wissen - p, knoten: [...(meta.knoten || ['0,0']), id] };
}

// ---------- Merkmale der Inseln ----------
export const MERKMALE = {
  wald: { name: 'Waldreich', text: 'Mehr Wald, Holz +20 %', mix: { wald: 0.18 }, res: { holz: 0.2 }, wissen: 1 },
  see: { name: 'Seenland', text: 'Mehr Seen, Nahrung +20 %', mix: { see: 0.15 }, res: { nahrung: 0.2 }, wissen: 1 },
  fels: { name: 'Felsig', text: 'Mehr Fels, Stein +30 %', mix: { fels: 0.15 }, res: { stein: 0.3 }, wissen: 1.1 },
  nebel: { name: 'Dichter Nebel', text: 'Erkunden 30 % teurer, zwei Ruinen mehr', erkunden: 1.3, ruinen: 2, wissen: 1.25 },
  fruchtbar: { name: 'Fruchtbar', text: 'Nahrung +30 %', res: { nahrung: 0.3 }, wissen: 0.9 },
  handel: { name: 'Handelsweg', text: 'Münzen +25 %', res: { muenzen: 0.25 }, wissen: 0.9 },
  karg: { name: 'Karg', text: 'Nahrung −20 %', res: { nahrung: -0.2 }, wissen: 1.35 },
  weit: { name: 'Weit', text: 'Drei Regionen mehr', extra: 3, wissen: 1.25 },
  raeuber: { name: 'Räuberland', text: 'Zwei Räuberlager mehr', raeuber: 2, wissen: 1.35 },
  freunde: { name: 'Freundliche Nachbarn', text: 'Zwei Siedlerlager mehr', freunde: 2, wissen: 0.9 },
};
const INSEL_NAMEN = ['Nebelgrund', 'Moorholm', 'Kiefernwerder', 'Schilfholm', 'Graustein', 'Weidenwerder', 'Hasenholm', 'Möwenstein', 'Birkenwerder', 'Stillwasser', 'Dornholm', 'Kranichwerder', 'Rabenstein', 'Lerchenholm', 'Fuchswerder', 'Otternholm'];

// Drei Angebote für die nächste Insel
export function angeboteErzeugen(meta, seed = (Math.random() * 4294967296) >>> 0) {
  const zf = zufallVon(seed), ids = Object.keys(MERKMALE), out = [];
  const nr = meta.insel || 2;   // meta.insel zählt schon die nächste Insel
  for (let k = 0; k < 3; k++) {
    const anz = k === 0 ? 1 : 1 + (zf() < 0.6 ? 1 : 0), m = [];
    while (m.length < anz) { const id = ids[Math.floor(zf() * ids.length)]; if (!m.includes(id) && !(id === 'fruchtbar' && m.includes('karg')) && !(id === 'karg' && m.includes('fruchtbar'))) m.push(id); }
    out.push({ nr, name: INSEL_NAMEN[Math.floor(zf() * INSEL_NAMEN.length)], merkmale: m, seed: (zf() * 4294967296) >>> 0 });
  }
  return out;
}
export const wissensFaktor = merkmale => (merkmale || []).reduce((f, m) => f * (MERKMALE[m]?.wissen || 1), 1);

// ---------- Erfolge ----------
const hatBau = (z, typ) => z.regionen.some(r => r.bauten?.some(b => b?.typ === typ));
const eigen = z => z.regionen.filter(r => r.besitz === 'eigen').length;
export const ERFOLGE = [
  { id: 'huette', name: 'Ein Dach', text: 'Die erste Hütte bauen', wissen: 3, ok: z => hatBau(z, 'huette') },
  { id: 'land3', name: 'Kleines Reich', text: 'Drei Regionen besitzen', wissen: 3, ok: z => eigen(z) >= 3 },
  { id: 'land8', name: 'Großes Reich', text: 'Acht Regionen besitzen', wissen: 8, ok: z => eigen(z) >= 8 },
  { id: 'leute10', name: 'Dorf', text: '10 Leute auf einer Insel', wissen: 3, ok: z => z.leute >= 10 },
  { id: 'leute25', name: 'Großes Dorf', text: '25 Leute auf einer Insel', wissen: 8, ok: z => z.leute >= 25 },
  { id: 'leute50', name: 'Kleinstadt', text: '50 Leute auf einer Insel', wissen: 15, ok: z => z.leute >= 50 },
  { id: 'winter', name: 'Gut durch den Winter', text: 'Das erste Jahr ohne Hunger überstehen', wissen: 5, ok: z => z.runde >= 5 && !z.stats.hunger },
  { id: 'freunde', name: 'Gute Nachbarn', text: 'Siedler durch Verhandeln gewinnen', wissen: 5, ok: z => z.stats.freunde >= 1 },
  { id: 'raeuber', name: 'Ruhe im Land', text: 'Räuber vertreiben', wissen: 8, ok: z => z.stats.vertrieben >= 1 },
  { id: 'ort', name: 'Besonderer Ort', text: 'Ein passendes Gebäude auf einen besonderen Ort bauen', wissen: 5, ok: z => z.regionen.some(r => r.ort && r.ort !== 'ruine' && r.besitz === 'eigen' && r.bauten.some(b => b && ({ quelle: 'acker', eiche: 'holz', ader: 'stein', fischgrund: 'fischer' })[r.ort] === b.typ)) },
  { id: 'stufe3', name: 'Gut ausgebaut', text: 'Ein Gebäude auf Stufe 3 bringen', wissen: 5, ok: z => z.regionen.some(r => r.bauten.some(b => b && b.stufe >= 3)) },
  { id: 'stufe5', name: 'Meisterstück', text: 'Ein Gebäude auf Stufe 5 bringen', wissen: 12, ok: z => z.regionen.some(r => r.bauten.some(b => b && b.stufe >= 5)) },
  { id: 'markt', name: 'Händlerdorf', text: '300 Münzen auf einer Insel verdienen', wissen: 5, ok: z => (z.stats.verdient || 0) >= 300 },
  { id: 'rathaus', name: 'Ordnung', text: 'Ein Rathaus bauen', wissen: 5, ok: z => hatBau(z, 'rathaus') },
  { id: 'insel1', name: 'Erste Insel', text: 'Eine Insel vereinen', wissen: 10, ok: (z, m) => (m.gerettet || 0) >= 1 || z.gerettet },
  { id: 'schnell', name: 'Zügig', text: 'Eine Insel in höchstens 40 Runden vereinen', wissen: 15, ok: z => z.gerettet && z.runde <= 40 },
  { id: 'insel3', name: 'Seefahrer', text: 'Drei Inseln vereinen', wissen: 25, ok: (z, m) => (m.gerettet || 0) + (z.gerettet && !z.ausgewertet ? 1 : 0) >= 3 },
  { id: 'insel5', name: 'Entdecker', text: 'Fünf Inseln vereinen', wissen: 50, ok: (z, m) => (m.gerettet || 0) + (z.gerettet && !z.ausgewertet ? 1 : 0) >= 5 },
];
// Prüft Erfolge und schreibt neue gut; gibt die neuen zurück
export function erfolgePruefen(meta, z) {
  const neu = [];
  meta.erfolge = meta.erfolge || {};
  for (const e of ERFOLGE) {
    if (meta.erfolge[e.id] || !e.ok(z, meta)) continue;
    meta.erfolge[e.id] = Date.now();
    meta.wissen = (meta.wissen || 0) + e.wissen;
    neu.push(e);
  }
  return neu;
}

// ---------- Meta ----------
export const neueStat = () => ({ zeit: 0, runden: 0, erkundet: 0, besiedelt: 0, gebaut: 0, ausgebaut: 0, freunde: 0, vertrieben: 0, verdient: 0, funde: 0, spitze: 0 });
export const neueMeta = () => ({ v: 5, wissen: 0, insel: 1, inseln: 0, gerettet: 0, knoten: ['0,0'], erfolge: {}, stat: neueStat(), tutorial: false, angebote: null, naechste: null, tipps: {} });

export function effekte(meta, merkmale = []) {
  const e = { prod: 1, res: { holz: 1, stein: 1, nahrung: 1, muenzen: 1 }, licht: 1, bau: 1, lager: 1, start: 0, startM: 0, leute: 0, funde: 1, besiedeln: 0, erkunden: 1, aktionen: 0 };
  let bau = 0, licht = 0;
  for (const id of meta?.knoten || []) {
    const k = KNOTEN_MAP.get(id);
    if (!k) continue;
    for (const [t, w] of k.eff) {
      if (e.res[t] !== undefined) e.res[t] += w;
      else if (t === 'bau') bau += w;
      else if (t === 'licht') licht += w;
      else if (t === 'prod') e.prod += w;
      else if (t === 'lager') e.lager += w;
      else if (t === 'start') e.start += w;
      else if (t === 'startM') e.startM += w;
      else if (t === 'leute') e.leute += w;
      else if (t === 'funde') e.funde += w;
      else if (t === 'region') e.besiedeln += w;
      else if (t === 'aktionen') e.aktionen += w;
    }
  }
  e.bau = Math.max(0.4, 1 - bau);
  e.licht = Math.max(0.4, 1 - licht);
  for (const id of merkmale) {
    const m = MERKMALE[id];
    if (!m) continue;
    for (const [r, w] of Object.entries(m.res || {})) e.res[r] += w;
    if (m.erkunden) e.erkunden *= m.erkunden;
  }
  return e;
}

// Alle Effekte zusammengefasst für die Anzeige
export function effektListe(meta) {
  const e = effekte(meta), out = [];
  if (e.prod > 1) out.push(['Alle Gebäude', '+' + pct(e.prod - 1)]);
  for (const [r, n] of [['holz', 'Holz'], ['stein', 'Stein'], ['nahrung', 'Nahrung'], ['muenzen', 'Münzen']]) if (e.res[r] > 1) out.push([n, '+' + pct(e.res[r] - 1)]);
  if (e.bau < 1) out.push(['Bauen', pct(1 - e.bau) + ' günstiger']);
  if (e.licht < 1) out.push(['Erkunden', pct(1 - e.licht) + ' günstiger']);
  if (e.lager > 1) out.push(['Speicher', '+' + pct(e.lager - 1)]);
  if (e.funde > 1) out.push(['Funde in Ruinen', '+' + pct(e.funde - 1)]);
  if (e.besiedeln > 0) out.push(['Besiedeln', pct(e.besiedeln) + ' günstiger']);
  if (e.aktionen) out.push(['Aktionen pro Runde', '+' + e.aktionen]);
  if (e.start) out.push(['Start-Holz und -Nahrung', '+' + Math.round(e.start)]);
  if (e.startM) out.push(['Start-Münzen', '+' + Math.round(e.startM)]);
  if (e.leute) out.push(['Start-Leute', '+' + Math.round(e.leute)]);
  return out;
}
