// Ein Feldzug: Laden, Bank, Aufstellung, Verschmelzen, Karte mit Kämpfen und Ereignissen, Gegner, Belohnungen.
// Reine Regeln ohne Oberfläche; der Zustand z ist ein schlichtes Objekt und wird so gespeichert.
import { KAEMPFER, ANFUEHRER, BANDEN_REIHE, RELIKTE, LADEN_ODDS, STUFE_XP, ERFOLGE } from './daten.js?v=1.0.0';
import { boniVon, defVon, SPALTEN } from './kampf.js?v=1.0.0';
import { zufall } from './hex.js?v=1.0.0';

export const BANK = 8, LADEN = 5, MAX_STUFE = 9, MAX_ITEMS = 2;
export const KOSTEN_WUERFELN = z => (gabe(z) === 'wuerfeln' ? 1 : 2);
export const KOSTEN_XP = 4;
const gabe = z => ANFUEHRER[z.held]?.gabe;
const zw = (z, n) => Math.floor(zufall(z) * n);
const ziehen = (z, liste) => liste[zw(z, liste.length)];

export function neueMeta() {
  return { v: 6, laeufe: 0, siege: 0, besterAkt: 0, buch: {}, erfolge: [], haerte: 0, gewonnen: {}, stat: { kaempfe: 0, gewonnen: 0, gold: 0, zeit: 0, gekauft: 0 } };
}

export function maxLeben(z) { return 4 + (gabe(z) === 'leben' ? 1 : 0); }
export const plaetze = z => z.stufe + 1;   // Anführer zählt mit
export const naechsteXp = z => STUFE_XP[z.stufe + 1] ?? null;

export function neuerLauf(meta, bande, held, haerte = 0, seed = (Math.random() * 4294967296) >>> 0) {
  const z = {
    v: 6, seed, zs: (seed ^ 0x9E3779B9) >>> 0, bande, held, haerte,
    akt: 1, karte: null, pos: null, gold: 10, leben: 4, stufe: 2, xp: 2,
    laden: [], gesperrt: false, bank: Array(BANK).fill(null), feld: [], items: [], uidN: 1,
    kampfNr: 0, siege: 0, niederlagen: 0, phase: 'karte', gegner: null, ereignis: null, wahl: null, ende: null,
    stat: { schaden: {}, gekauft: 0, gold: 0 },
  };
  z.leben = maxLeben(z);
  z.feld.push({ uid: z.uidN++, id: held, stern: 1, c: 3, r: 6, items: [], anfuehrer: true });
  z.karte = karteErzeugen(z);
  ladenFuellen(z, true);
  return z;
}

// ---------- Karte eines Akts: 5 Schritte mit Wegen, dann der Boss ----------
export const SCHRITTE = 6;
export function karteErzeugen(z) {
  const knoten = [];
  for (let s = 0; s < SCHRITTE - 1; s++) {
    const bahnen = s === 0 ? [0, 1, 2] : [0, 1, 2].filter(() => zufall(z) < 0.85);
    if (bahnen.length < 2) bahnen.splice(0, bahnen.length, 0, 2);
    const arten = bahnen.map(() => s === 0 ? 'kampf' : ziehen(z, ['kampf', 'kampf', 'kampf', 'elite', 'schatz', 'rast', 'ereignis', 'ereignis']));
    if (!arten.includes('kampf')) arten[zw(z, arten.length)] = 'kampf';
    if (s === SCHRITTE - 2 && !arten.includes('rast') && zufall(z) < 0.6) arten[zw(z, arten.length)] = 'rast';
    bahnen.forEach((b, k) => knoten.push({ id: `${s}-${b}`, schritt: s, bahn: b, art: arten[k], fertig: false }));
  }
  knoten.push({ id: `${SCHRITTE - 1}-1`, schritt: SCHRITTE - 1, bahn: 1, art: 'boss', fertig: false });
  return { akt: z.akt, knoten };
}
export function erreichbar(z) {
  const k = z.karte.knoten, jetzt = k.find(x => x.id === z.pos);
  if (!jetzt) return k.filter(x => x.schritt === 0);
  const naechste = k.filter(x => x.schritt === jetzt.schritt + 1);
  if (naechste.length === 1) return naechste;
  const nah = naechste.filter(x => Math.abs(x.bahn - jetzt.bahn) <= 1);
  return nah.length ? nah : naechste;
}

// ---------- Laden ----------
export function ladenFuellen(z, erzwingen = false) {
  if (z.gesperrt && !erzwingen) { z.gesperrt = false; return; }
  const odds = LADEN_ODDS[z.stufe], alle = Object.values(KAEMPFER);
  z.laden = Array.from({ length: LADEN }, () => {
    let w = zufall(z) * 100, t = 1;
    for (let i = 0; i < 5; i++) { if (w < odds[i]) { t = i + 1; break; } w -= odds[i]; }
    return ziehen(z, alle.filter(k => k.kosten === t)).id;
  });
}
const alleEinheiten = z => [...z.feld, ...z.bank.filter(Boolean)];
export function einheitVon(z, uid) { return alleEinheiten(z).find(e => e.uid === uid); }
export const wert = e => (defVon(e.id)?.kosten || 1) * 2 ** ((e.stern || 1) - 1);

export function kaufen(z, i) {
  const id = z.laden[i];
  if (!id) return { ok: false, grund: '' };
  const d = KAEMPFER[id];
  if (z.gold < d.kosten) return { ok: false, grund: 'Zu wenig Gold.' };
  const frei = z.bank.findIndex(b => !b);
  const verschmilzt = alleEinheiten(z).some(e => e.id === id && e.stern === 1);
  if (frei < 0 && !verschmilzt) return { ok: false, grund: 'Die Bank ist voll. Verkaufe oder stelle jemanden auf.' };
  z.gold -= d.kosten; z.laden[i] = null; z.stat.gekauft++;
  const e = { uid: z.uidN++, id, stern: 1, items: [] };
  if (frei >= 0) z.bank[frei] = e;
  else { z.bank.push(e); }
  const neu = verschmelzen(z);
  z.bank = z.bank.slice(0, BANK).concat(z.bank.slice(BANK).filter(Boolean));
  while (z.bank.length > BANK && !z.bank[z.bank.length - 1]) z.bank.pop();
  return { ok: true, verschmolzen: neu };
}
// Zwei gleiche werden ein stärkerer; liefert die neuen Sterne [{ uid, stern }]
export function verschmelzen(z) {
  const neu = [];
  for (let runde = 0; runde < 6; runde++) {
    let paar = null;
    const liste = alleEinheiten(z).filter(e => !e.anfuehrer);
    for (const a of liste) { if (a.stern >= 3) continue; const b = liste.find(x => x !== a && x.id === a.id && x.stern === a.stern); if (b) { paar = [a, b]; break; } }
    if (!paar) break;
    let [a, b] = paar;
    if (!z.feld.includes(a) && z.feld.includes(b)) [a, b] = [b, a];
    a.stern++;
    const items = [...a.items, ...b.items];
    a.items = items.slice(0, MAX_ITEMS); z.items.push(...items.slice(MAX_ITEMS));
    entfernen(z, b);
    neu.push({ uid: a.uid, stern: a.stern });
  }
  return neu;
}
function entfernen(z, e) {
  const i = z.bank.indexOf(e);
  if (i >= 0) z.bank[i] = null;
  z.feld = z.feld.filter(x => x !== e);
}
export function verkaufen(z, uid) {
  const e = einheitVon(z, uid);
  if (!e || e.anfuehrer) return { ok: false, grund: 'Der Anführer bleibt.' };
  z.gold += wert(e); z.items.push(...e.items);
  entfernen(z, e);
  return { ok: true, gold: wert(e) };
}
export function wuerfeln(z) {
  const k = KOSTEN_WUERFELN(z);
  if (z.gold < k) return { ok: false, grund: 'Zu wenig Gold.' };
  z.gold -= k; z.gesperrt = false; ladenFuellen(z, true);
  return { ok: true };
}
export function xpKaufen(z) {
  if (z.stufe >= MAX_STUFE) return { ok: false, grund: 'Höchste Stufe.' };
  if (z.gold < KOSTEN_XP) return { ok: false, grund: 'Zu wenig Gold.' };
  z.gold -= KOSTEN_XP; xpGeben(z, 4);
  return { ok: true };
}
export function xpGeben(z, n) {
  z.xp += n;
  while (z.stufe < MAX_STUFE && z.xp >= STUFE_XP[z.stufe + 1]) z.stufe++;
}

// ---------- Aufstellen ----------
// ziel: { bank: i } oder { c, r } (nur deine Hälfte, Reihen 4–7)
export function setzen(z, uid, ziel) {
  const e = einheitVon(z, uid);
  if (!e) return { ok: false };
  const aufFeld = z.feld.includes(e);
  if (ziel.bank != null) {
    if (e.anfuehrer) return { ok: false, grund: 'Der Anführer bleibt auf dem Feld.' };
    const anders = z.bank[ziel.bank];
    if (aufFeld) {
      if (anders) { z.bank[ziel.bank] = e; z.feld = z.feld.filter(x => x !== e); anders.c = e.c; anders.r = e.r; delete e.c; delete e.r; z.feld.push(anders); }
      else { z.bank[ziel.bank] = e; z.feld = z.feld.filter(x => x !== e); delete e.c; delete e.r; }
    } else { const i = z.bank.indexOf(e); z.bank[i] = anders || null; z.bank[ziel.bank] = e; }
    return { ok: true };
  }
  if (ziel.r < 4 || ziel.r > 7 || ziel.c < 0 || ziel.c >= SPALTEN) return { ok: false, grund: 'Nur auf deiner Hälfte.' };
  const anders = z.feld.find(x => x.c === ziel.c && x.r === ziel.r);
  if (anders === e) return { ok: true };
  if (aufFeld) {
    if (anders) { anders.c = e.c; anders.r = e.r; }
    e.c = ziel.c; e.r = ziel.r;
    return { ok: true };
  }
  // von der Bank aufs Feld
  const i = z.bank.indexOf(e);
  if (anders) {
    if (anders.anfuehrer) return { ok: false, grund: 'Dort steht der Anführer.' };
    z.feld = z.feld.filter(x => x !== anders); delete anders.c; delete anders.r; z.bank[i] = anders;
  } else {
    if (z.feld.length >= plaetze(z)) return { ok: false, grund: `Auf deiner Stufe passen ${plaetze(z)} aufs Feld. Steige eine Stufe auf.` };
    z.bank[i] = null;
  }
  e.c = ziel.c; e.r = ziel.r; z.feld.push(e);
  return { ok: true };
}
export function reliktAnlegen(z, k, uid) {
  const e = einheitVon(z, uid), it = z.items[k];
  if (!e || !it) return { ok: false };
  if (e.items.length >= MAX_ITEMS) return { ok: false, grund: `Höchstens ${MAX_ITEMS} Relikte pro Kämpfer.` };
  e.items.push(it); z.items.splice(k, 1);
  return { ok: true };
}

// ---------- Gegner ----------
export function staerke(z, art) {
  const n = (z.akt - 1) * SCHRITTE + (z.karte.knoten.find(x => x.id === z.pos)?.schritt ?? 0);
  return (1 + 0.12 * z.haerte) * (1 + 0.02 * n) * (art === 'elite' ? 1.06 : art === 'boss' ? 1.1 : 1);
}
export function gegnerErzeugen(z, art) {
  const k = z.karte.knoten.find(x => x.id === z.pos), n = (z.akt - 1) * SCHRITTE + (k?.schritt ?? 0) + 1;
  const stufe = Math.min(9, 2 + Math.floor(n / 2));
  const erwartet = Math.min(9, 3 + Math.floor((n - 1) / 2.8));
  const anzahl = Math.max(2, Math.min(10, erwartet - 1 + (art === 'elite' || art === 'boss' ? 1 : 0)));
  const haupt = ziehen(z, BANDEN_REIHE), odds = LADEN_ODDS[stufe], alle = Object.values(KAEMPFER);
  const stern2 = Math.min(0.75, Math.max(0, (n - 3) * 0.07) + (art === 'elite' ? 0.15 : art === 'boss' ? 0.25 : 0));
  const stern3 = Math.min(0.3, Math.max(0, (n - 13) * 0.05));
  const einheiten = [];
  if (art === 'boss') {
    const fuehrer = Object.values(ANFUEHRER).filter(a => a.bande === haupt && a.id !== z.held);
    einheiten.push({ id: ziehen(z, fuehrer).id, stern: Math.min(3, z.akt), items: [] });
  }
  while (einheiten.length < anzahl) {
    let w = zufall(z) * 100, t = 1;
    for (let i = 0; i < 5; i++) { if (w < odds[i]) { t = i + 1; break; } w -= odds[i]; }
    let pool = alle.filter(x => x.kosten === t && (zufall(z) < 0.6 ? x.bande === haupt : true));
    if (!pool.length) pool = alle.filter(x => x.kosten === t);
    const s = zufall(z) < stern3 ? 3 : zufall(z) < stern2 ? 2 : 1;
    const items = n > 6 && zufall(z) < 0.12 * (z.akt) ? [ziehen(z, Object.keys(RELIKTE))] : [];
    einheiten.push({ id: ziehen(z, pool).id, stern: s, items });
  }
  // Aufstellen: Wächter und Klingen vorne (Reihe 3), Schützen und Mystiker hinten
  const reihen = { waechter: [3, 2], klinge: [3, 2], schuetze: [0, 1], mystiker: [1, 0] }, belegt = new Set();
  for (const e of einheiten) {
    const d = defVon(e.id), wunsch = reihen[d.klasse];
    let platz = null;
    for (const r of [...wunsch, 2, 1, 3, 0]) {
      const frei = [3, 2, 4, 1, 5, 0, 6].filter(c => !belegt.has(c + ',' + r));
      if (frei.length) { const c = frei[Math.min(frei.length - 1, zw(z, 3))]; platz = { c, r }; break; }
    }
    if (!platz) continue;
    belegt.add(platz.c + ',' + platz.r); e.c = platz.c; e.r = platz.r;
  }
  return { art, bande: haupt, einheiten: einheiten.filter(e => e.c != null), staerke: staerke(z, art), seed: (z.seed + z.kampfNr * 7919) >>> 0 };
}

// ---------- Karte: einen Knoten betreten ----------
export function knotenWaehlen(z, id) {
  if (z.phase !== 'karte') return { ok: false };
  const k = erreichbar(z).find(x => x.id === id);
  if (!k) return { ok: false, grund: 'Dorthin führt kein Weg.' };
  z.pos = id;
  if (['kampf', 'elite', 'boss'].includes(k.art)) { z.gegner = gegnerErzeugen(z, k.art); z.phase = 'laden'; }
  else if (k.art === 'schatz') { z.wahl = { art: 'relikt', angebot: reliktAngebot(z, 3) }; z.phase = 'wahl'; }
  else if (k.art === 'rast') { z.phase = 'wahl'; z.wahl = { art: 'rast' }; }
  else if (k.art === 'ereignis') { z.ereignis = ziehen(z, EREIGNISSE).id; z.phase = 'wahl'; z.wahl = { art: 'ereignis', id: z.ereignis }; }
  return { ok: true, art: k.art };
}
const reliktAngebot = (z, n) => { const alle = Object.keys(RELIKTE), out = []; while (out.length < n) { const r = ziehen(z, alle); if (!out.includes(r)) out.push(r); } return out; };
// Auch ohne Kampf gibt es Sold, Zinsen und Erfahrung, damit jeder Schritt eine Runde ist
export function rundeOhneKampf(z) {
  const g = 5 + zinsen(z) + (gabe(z) === 'gold' ? 1 : 0);
  z.gold += g; z.stat.gold += g; xpGeben(z, 2); ladenFuellen(z);
  return g;
}
function knotenFertig(z, mitSold = false) {
  const k = z.karte.knoten.find(x => x.id === z.pos);
  if (k) k.fertig = true;
  if (mitSold) z.sold = rundeOhneKampf(z);
  z.phase = 'karte'; z.wahl = null; z.gegner = null;
}
// Entscheidung bei Schatz, Rast oder Ereignis
export function waehlen(z, k) {
  const w = z.wahl;
  if (!w) return { ok: false };
  let text = '';
  if (w.art === 'relikt') { if (k != null && w.angebot[k]) { z.items.push(w.angebot[k]); text = `${RELIKTE[w.angebot[k]].name} eingepackt.`; } if (w.danach) { knotenFertig(z); return nachDemBoss(z, text); } }
  else if (w.art === 'rast') { if (k === 0 && z.leben < maxLeben(z)) { z.leben++; text = 'Ein Leben zurück.'; } else { z.gold += 6; text = '6 Gold.'; } }
  else if (w.art === 'ereignis') { const e = EREIGNISSE.find(x => x.id === w.id), o = e?.wahl[k]; if (!o) return { ok: false }; if (o.kosten && z.gold < o.kosten) return { ok: false, grund: 'Zu wenig Gold.' }; z.gold -= o.kosten || 0; text = o.tun(z) || ''; }
  knotenFertig(z, w.art !== 'relikt' || !w.nachKampf);
  return { ok: true, text, sold: z.sold };
}

export const EREIGNISSE = [
  { id: 'soeldner', titel: 'Ein Söldner am Wegrand', text: 'Ein Kämpfer ohne Bande bietet seine Dienste an. Er will Gold sehen.', wahl: [
    { text: 'Anheuern', kosten: 4, tun: z => { const p = Object.values(KAEMPFER).filter(k => k.kosten === Math.min(4, 1 + z.akt)), d = ziehen(z, p); const i = z.bank.findIndex(b => !b); if (i < 0) { z.gold += 4; return 'Kein Platz auf der Bank. Du bekommst dein Gold zurück.'; } z.bank[i] = { uid: z.uidN++, id: d.id, stern: 1, items: [] }; verschmelzen(z); return `${d.name} schließt sich an.`; } },
    { text: 'Weiterziehen', tun: () => '' }] },
  { id: 'schmiedin', titel: 'Eine wandernde Schmiedin', text: 'Am Feuer hämmert eine Schmiedin. Für ein paar Münzen gibt sie etwas ab.', wahl: [
    { text: 'Kaufen', kosten: 5, tun: z => { const r = reliktAngebot(z, 1)[0]; z.items.push(r); return `${RELIKTE[r].name} gekauft.`; } },
    { text: 'Weiterziehen', tun: () => '' }] },
  { id: 'brunnen', titel: 'Ein alter Brunnen im Nebel', text: 'Das Wasser ist klar und kalt. Daneben liegt ein vergessener Beutel.', wahl: [
    { text: 'Trinken (+1 Leben)', tun: z => { if (z.leben < maxLeben(z)) { z.leben++; return 'Ein Leben zurück.'; } z.gold += 3; return 'Schon bei voller Kraft. 3 Gold im Beutel.'; } },
    { text: 'Den Beutel nehmen (+5 Gold)', tun: z => { z.gold += 5; return '5 Gold.'; } }] },
  { id: 'wette', titel: 'Würfelspieler am Feuer', text: 'Drei Söldner würfeln um Gold und laden dich ein.', wahl: [
    { text: 'Fünf Gold setzen', kosten: 5, tun: z => { if (zufall(z) < 0.5) { z.gold += 12; return 'Gewonnen: 12 Gold.'; } return 'Verloren.'; } },
    { text: 'Nur zuschauen (+2 Erfahrung)', tun: z => { xpGeben(z, 2); return '2 Erfahrung.'; } }] },
  { id: 'lehrling', titel: 'Ein alter Ausbilder', text: 'Ein Veteran bietet an, einen deiner Kämpfer zu drillen.', wahl: [
    { text: 'Drillen lassen (★ für einen ★1-Kämpfer)', kosten: 7, tun: z => { const c = alleEinheiten(z).filter(e => !e.anfuehrer && e.stern === 1); if (!c.length) { z.gold += 7; return 'Niemand zum Drillen. Gold zurück.'; } const e = ziehen(z, c); e.stern = 2; return `${defVon(e.id).name} ist jetzt ★2.`; } },
    { text: 'Zuhören (+4 Erfahrung)', tun: z => { xpGeben(z, 4); return '4 Erfahrung.'; } }] },
];

// ---------- Nach dem Kampf ----------
export function zinsen(z) { return Math.min(gabe(z) === 'zins' ? 7 : 5, Math.floor(z.gold / 10)); }
export function kampfErgebnis(z, kampf) {
  const art = z.gegner?.art || 'kampf', sieg = kampf.sieger === 'a';
  const boni = boniVon(z.feld).stufe;
  const b = { sieg, art, gold: 0, posten: [], leben: 0 };
  const plus = (n, t) => { if (n) { b.gold += n; b.posten.push([t, n]); } };
  plus(5, 'Sold');
  plus(zinsen(z), 'Zinsen');
  if (sieg) plus(1, 'Sieg');
  if (gabe(z) === 'gold') plus(1, 'Gabe des Anführers');
  if (sieg && boni.salz >= 2) plus(boni.salz >= 3 ? 3 : 1, 'Beute der Salzkrone');
  if (kampf.beute) plus(kampf.beute, 'Zoll');
  z.gold += b.gold; z.stat.gold += b.gold;
  xpGeben(z, 2);
  z.kampfNr++;
  // Schaden für die Übersicht
  b.schaden = kampf.einheiten.filter(u => u.team === 'a').map(u => ({ id: u.id, stern: u.stern, schaden: Math.round(u.schaden) })).sort((x, y) => y.schaden - x.schaden);
  if (sieg) z.siege++;
  else { z.niederlagen++; b.leben = art === 'boss' ? 2 : 1; z.leben -= b.leben; }
  const knoten = z.karte.knoten.find(x => x.id === z.pos);
  if (knoten) knoten.fertig = true;
  z.gegner = null;
  ladenFuellen(z);
  if (z.leben <= 0) { z.leben = 0; z.ende = 'verloren'; z.phase = 'ende'; return b; }
  if (art === 'elite' && sieg) { z.wahl = { art: 'relikt', angebot: reliktAngebot(z, 3), nachKampf: true }; z.phase = 'wahl'; return b; }
  if (art === 'boss') {
    if (sieg) { z.wahl = { art: 'relikt', angebot: reliktAngebot(z, 3), danach: true, nachKampf: true }; z.phase = 'wahl'; b.boss = true; return b; }
    nachDemBoss(z); b.boss = true; return b;
  }
  z.phase = 'karte';
  return b;
}
// Nächster Akt (oder Feldzug gewonnen); der Anführer wird stärker
function nachDemBoss(z, text = '') {
  const f = z.feld.find(e => e.anfuehrer);
  if (z.akt >= 3) { z.ende = 'gewonnen'; z.phase = 'ende'; return { ok: true, text }; }
  z.akt++;
  if (f) f.stern = Math.min(3, z.akt);
  z.pos = null; z.karte = karteErzeugen(z); z.phase = 'karte';
  return { ok: true, text, akt: z.akt };
}

// ---------- Fortschritt über Feldzüge hinweg ----------
export function buchEintragen(meta, z) {
  for (const e of [...z.feld, ...z.bank.filter(Boolean)]) meta.buch[e.id] = Math.max(meta.buch[e.id] || 0, e.stern || 1);
}
export function erfolgePruefen(meta, z) {
  const hat = new Set(meta.erfolge), neu = [];
  const geben = id => { if (!hat.has(id)) { hat.add(id); meta.erfolge.push(id); neu.push(ERFOLGE.find(e => e.id === id)); } };
  const alle = z ? [...z.feld, ...z.bank.filter(Boolean)] : [];
  if (z?.siege) geben('erster');
  if (alle.some(e => !e.anfuehrer && e.stern >= 2)) geben('stern2');
  if (alle.some(e => !e.anfuehrer && e.stern >= 3)) geben('stern3');
  if (z && Object.entries(boniVon(z.feld).stufe).some(([k, s]) => ['eisen', 'asche', 'moor', 'salz'].includes(k) && s >= 3)) geben('bonus6');
  if (z && z.akt >= 2) geben('akt1');
  if (z?.ende === 'gewonnen') { geben('sieg'); if (z.haerte >= 3) geben('haerte3'); if (!z.niederlagen) geben('ohne'); }
  if (BANDEN_REIHE.every(b => meta.gewonnen[b])) geben('alle');
  if (Object.keys(meta.buch).length >= 30) geben('buch');
  if (z && z.gold >= 50) geben('gold50');
  if (alle.some(e => defVon(e.id)?.kosten === 5 && !e.anfuehrer)) geben('fuenfer');
  return neu.filter(Boolean);
}
export function laufAbschliessen(meta, z) {
  meta.laeufe++;
  meta.besterAkt = Math.max(meta.besterAkt, z.ende === 'gewonnen' ? 4 : z.akt);
  if (z.ende === 'gewonnen') { meta.siege++; meta.gewonnen[z.bande] = true; meta.haerte = Math.max(meta.haerte, Math.min(5, z.haerte + 1)); }
  buchEintragen(meta, z);
  meta.stat.kaempfe += z.kampfNr; meta.stat.gewonnen += z.siege; meta.stat.gold += z.stat.gold; meta.stat.gekauft += z.stat.gekauft;
}
