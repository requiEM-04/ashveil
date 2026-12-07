// Feldzug: deine Bande, Taler und Blutsteine, die Karte durchs Niemandsland, Lager, Beute, Verwundung und Erfahrung.
import { CHARAKTERE, UNTER, OBER, OBER_REIHE, UNTER_VON, AUSRUESTUNG, START, MAX_BANDE, MAX_IM_KAMPF, ERFAHRUNG, listeVon, kostenVon, darfTragen, ausruestungsWert } from './welt.js?v=2.13.1';
import { werteVon } from './regeln.js?v=2.13.1';
import { zufall } from './hex.js?v=2.13.1';
import { zuSchwer, wegeVon, talentId, naechstesTalent, talentInfo } from './klassen.js?v=2.13.1';
import { auftraegeZiehen as auftraegeNeu, auftraegePruefen, rufFuerGefecht, rufTeile, rufGeben, RUF_FELDZUG } from './ruf.js?v=2.13.1';

const zw = (z, n) => Math.floor(zufall(z) * n);
const ziehen = (z, liste) => liste[zw(z, liste.length)];
export const AKTE = 3, SCHRITTE = 6;
export const MIN_GEGNER = 2;   // so viele Gegner stehen mindestens auf dem Feld
export const KISTE = 15; // Taler je geborgener Nachschubkiste
export const AKT_NAME = ['', 'Die Marschstraße', 'Die Mauer', 'Der Riss'];
// Welche Schlachtfelder in welchem Akt vorkommen
export const KARTEN_AKT = { 1: ['graben', 'grube', 'anhoehe'], 2: ['mauer', 'ruinen', 'anhoehe', 'graben'], 3: ['riss', 'grube', 'ruinen'] };
export const KNOTEN = {
  gefecht: { name: 'Gefecht', text: 'Eine feindliche Bande hält die Front. Schieb sie zurück oder brich durch.' },
  feldzeichen: { name: 'Feldzeichen', text: 'Drei Feldzeichen stehen im Schlamm. Wer sie am Rundenende hält, sammelt Punkte.' },
  bergung: { name: 'Bergung', text: 'Nachschubkisten im Schlamm. Wer am Ende die meisten trägt, gewinnt, und jede Kiste bringt Taler.' },
  elite: { name: 'Elite', text: 'Eine starke Bande mit Anführer. Mehr Beute.' },
  haendler: { name: 'Händler', text: 'Ein Wagen mit seltener Ware, die man nur mit Blutsteinen bezahlt.' },
  lazarett: { name: 'Feldlazarett', text: 'Verwundungen heilen und eine Narbe entfernen.' },
  ereignis: { name: 'Ereignis', text: 'Im Nebel wartet etwas.' },
  boss: { name: 'Endgegner', text: 'Wer hier fällt, bleibt liegen.' },
};

export function neueMeta() {
  return { v: 7, feldzuege: 0, siege: 0, gefechte: 0, gewonnen: 0, rubriken: {}, erfolge: [], letzteUnter: null };
}

// ---------- Bande ----------
export function mitgliedNeu(z, id) {
  const d = CHARAKTERE[id];
  return { uid: z.uidN++, id, name: d.name, ausr: { ...d.start }, stufen: {}, narben: {}, xp: 0, stufe: 1, verwundet: 0, nieder: 0, kaempfe: 0, weg: null, talente: [] };
}
export const werte = (z, m) => werteVon(m, z.unter);
export function bandenWert(z) {
  let t = 0;
  for (const m of z.bande) { t += kostenVon(m.id, z.unter).taler; for (const i of Object.values(m.ausr)) t += AUSRUESTUNG[i]?.taler || 0; }
  return t;
}
export const kaempfer = z => z.bande.filter(m => !m.verwundet);

// ---------- Neuer Feldzug ----------
export function neuerFeldzug(unter, gratis, seed = (Math.random() * 4294967296) >>> 0) {
  const z = { v: 7, seed, zs: seed, unter, ober: UNTER[unter].ober, taler: START.taler, blut: START.blut, bande: [], truhe: [], uidN: 1,
    akt: 1, pos: null, karte: null, phase: 'lager', ende: null, aufstiege: [], meldungen: [], gefecht: null, knoten: null, stat: { siege: 0, niederlagen: 0, gefallen: 0, nieder: 0 } };
  z.bande.push(mitgliedNeu(z, gratis));
  z.karte = karteErzeugen(z);
  z.auftraege = auftraegeNeu(z); z.serie = 0;
  return z;
}

// ---------- Lager ----------
export function anwerbenListe(z) { return listeVon(z.unter); }
// Höchstens 2 derselben Klasse, nur 1 Anführer
export const KLASSE_MAX = 2;
export function werbeGrenze(z, id) {
  const kl = CHARAKTERE[id].klasse, schon = z.bande.filter(m => CHARAKTERE[m.id].klasse === kl).length;
  if (kl === 'anfuehrer' && schon) return 'Eine Bande hat nur einen Anführer.';
  if (schon >= KLASSE_MAX) return `Höchstens ${KLASSE_MAX} derselben Klasse.`;
  return null;
}
export function anwerben(z, id) {
  if (!anwerbenListe(z).includes(id)) return { ok: false, grund: 'Gibt es in deiner Rubrik nicht.' };
  if (z.bande.length >= MAX_BANDE) return { ok: false, grund: `Mehr als ${MAX_BANDE} passen nicht in deine Bande.` };
  const k = kostenVon(id, z.unter);
  const grenze = werbeGrenze(z, id);
  if (grenze) return { ok: false, grund: grenze };
  if (z.taler < k.taler) return { ok: false, grund: 'Zu wenig Taler.' };
  if (z.blut < k.blut) return { ok: false, grund: 'Zu wenig Blutsteine.' };
  z.taler -= k.taler; z.blut -= k.blut;
  const m = mitgliedNeu(z, id); z.bande.push(m);
  return { ok: true, m };
}
export function entlassen(z, uid) {
  const i = z.bande.findIndex(m => m.uid === uid);
  if (i < 0 || z.bande.length <= 1) return false;
  const m = z.bande[i];
  for (const [platz, it] of Object.entries(m.ausr)) if (!AUSRUESTUNG[it]?.fest) z.truhe.push(it);
  z.bande.splice(i, 1);
  return true;
}
export function ladenListe(z, selten = false) {
  return Object.values(AUSRUESTUNG).filter(i => !i.fest && darfTragen(i.id, z.ober, z.unter, 'schuetze') && (selten ? i.blut > 0 : i.blut === 0));
}
export function passtZusammen(m, platz, item) {
  const i = AUSRUESTUNG[item], neu = { ...m.ausr, [platz]: item };
  const zweihand = [neu.nah, neu.fern].some(x => AUSRUESTUNG[x]?.zweihand);
  if (neu.zweit && AUSRUESTUNG[neu.zweit]?.platz === 'zweit' && AUSRUESTUNG[neu.zweit]?.hand && zweihand && i) return false;
  return true;
}
// Ein Teil anlegen: aus der Truhe (index) oder neu kaufen (item-id)
export function anlegen(z, uid, item, ausTruhe = -1) {
  const m = z.bande.find(x => x.uid === uid), i = AUSRUESTUNG[item];
  if (!m || !i) return { ok: false, grund: '' };
  if (!darfTragen(item, z.ober, z.unter, CHARAKTERE[m.id].klasse)) return { ok: false, grund: z.unter === 'katholisch' && i.platz === 'fern' ? 'Kreuzzug: Langwaffen tragen nur Schützen.' : 'Das passt nicht zu deiner Rubrik.' };
  const alt = m.ausr[i.platz];
  if (alt && AUSRUESTUNG[alt]?.fest) return { ok: false, grund: `${AUSRUESTUNG[alt].name} gibt ${CHARAKTERE[m.id].name} nicht her.` };
  if (!passtZusammen(m, i.platz, item)) return { ok: false, grund: 'Mit einer Zweihandwaffe bleibt keine Hand für Schild oder zweites Messer.' };
  if (ausTruhe >= 0) { if (z.truhe[ausTruhe] !== item) return { ok: false, grund: '' }; z.truhe.splice(ausTruhe, 1); }
  else {
    if (z.taler < i.taler) return { ok: false, grund: 'Zu wenig Taler.' };
    if (z.blut < i.blut) return { ok: false, grund: 'Zu wenig Blutsteine.' };
    z.taler -= i.taler; z.blut -= i.blut;
  }
  if (alt) z.truhe.push(alt);
  m.ausr[i.platz] = item;
  // Zweihandwaffe neu dazu: Schild oder zweites Messer wandert in die Truhe
  if ((i.platz === 'nah' || i.platz === 'fern') && i.zweihand && AUSRUESTUNG[m.ausr.zweit]?.hand) { z.truhe.push(m.ausr.zweit); delete m.ausr.zweit; }
  return { ok: true };
}
// Spitzname: leer heißt zurück zum eigentlichen Namen
export function umbenennen(z, uid, name) {
  const m = z.bande.find(x => x.uid === uid); if (!m) return { ok: false, grund: '' };
  const n = String(name || '').replace(/\s+/g, ' ').trim();
  if (!n) { m.name = CHARAKTERE[m.id].name; return { ok: true }; }
  if (n.length < 2) return { ok: false, grund: 'Der Spitzname braucht mindestens 2 Zeichen.' };
  if (n.length > 22) return { ok: false, grund: 'Höchstens 22 Zeichen.' };
  if (!/^[A-Za-zÄÖÜäöüß0-9 .'’\-]+$/.test(n)) return { ok: false, grund: 'Nur Buchstaben, Ziffern, Leerzeichen, Punkt, Strich und Apostroph.' };
  m.name = n;
  return { ok: true };
}
// Kaufen ohne Anlegen: das Teil kommt ins Inventar
export function kaufen(z, item) {
  const i = AUSRUESTUNG[item];
  if (!i || i.fest) return { ok: false, grund: '' };
  if (!darfTragen(item, z.ober, z.unter, 'schuetze')) return { ok: false, grund: 'Das passt nicht zu deiner Rubrik.' };
  if (z.taler < i.taler) return { ok: false, grund: 'Zu wenig Taler.' };
  if (z.blut < i.blut) return { ok: false, grund: 'Zu wenig Blutsteine.' };
  z.taler -= i.taler; z.blut -= i.blut; z.truhe.push(item);
  return { ok: true };
}
export function ablegen(z, uid, platz) {
  const m = z.bande.find(x => x.uid === uid), it = m?.ausr[platz];
  if (!it || AUSRUESTUNG[it]?.fest) return false;
  z.truhe.push(it); delete m.ausr[platz];
  return true;
}
export const verkaufsWert = item => ({ taler: Math.floor((AUSRUESTUNG[item]?.taler || 0) / 2) + (AUSRUESTUNG[item]?.blut ? 40 : 0) });
export function verkaufen(z, index) {
  const it = z.truhe[index]; if (!it) return false;
  z.taler += verkaufsWert(it).taler; z.truhe.splice(index, 1);
  return true;
}
export const HEILEN_KOSTEN = 20;
export function heilen(z, uid) {
  const m = z.bande.find(x => x.uid === uid);
  if (!m || !m.verwundet) return { ok: false, grund: '' };
  if (z.taler < HEILEN_KOSTEN) return { ok: false, grund: 'Zu wenig Taler.' };
  z.taler -= HEILEN_KOSTEN; m.verwundet = 0;
  return { ok: true };
}

// ---------- Aufstieg ----------
export const AUFSTIEG = {
  nah: { name: '+1 Nahkampf', werte: { nah: 1 } }, fern: { name: '+1 Fernkampf', werte: { fern: 1 } }, leben: { name: '+3 Leben', werte: { leben: 3 } },
  wille: { name: '+1 Wille', werte: { wille: 1 } }, bew: { name: '+1 Bewegung', werte: { bew: 1 } }, ruest: { name: '+1 Rüstung', werte: { ruest: 1 } },
};
// Zufällige Werte-Verbesserungen (Bewegung und Rüstung je nur einmal)
function werteOptionen(z, m, n) {
  const alle = Object.keys(AUFSTIEG).filter(a => !(a === 'bew' && (m.stufen.bew || 0) >= 1) && !(a === 'ruest' && (m.stufen.ruest || 0) >= 1));
  const opt = [];
  while (opt.length < n && opt.length < alle.length) { const a = ziehen(z, alle); if (!opt.includes(a)) opt.push(a); }
  return opt;
}
// Stufe 2: einen Weg wählen (erstes Talent). Stufe 3 und 5 bringen von selbst eine Fähigkeit und Kraft.
// Stufe 4 und 6: das nächste Talent des Weges oder +1 auf einen Wert.
function aufstiegPruefen(z, m) {
  while (m.stufe - 1 < ERFAHRUNG.length && m.xp >= ERFAHRUNG[m.stufe - 1]) {
    m.stufe++;
    const wege = wegeVon(CHARAKTERE[m.id]).map(w => w.id);
    if (m.stufe === 2 && wege.length && !m.weg) z.aufstiege.push({ uid: m.uid, art: 'weg', stufe: 2, optionen: wege });
    else if (m.stufe === 4 || m.stufe === 6) z.aufstiege.push({ uid: m.uid, art: 'talent', stufe: m.stufe, optionen: ['talent', ...werteOptionen(z, m, 2)] });
  }
}
// Name einer Aufstiegs-Wahl für Knöpfe und Berichte
export function aufstiegName(z, m, a, wahl) {
  if (a?.art === 'weg') return wegeVon(CHARAKTERE[m.id]).find(w => w.id === wahl)?.name || wahl;
  if (wahl === 'talent') { const t = m.weg && naechstesTalent(m.weg, m.talente || []); return t ? `Talent: ${talentInfo(CHARAKTERE[m.id], t)?.text || t}` : 'Talent'; }
  return AUFSTIEG[wahl]?.name || wahl;
}
export function aufsteigen(z, uid, wahl) {
  // Immer der älteste offene Aufstieg einer Figur zuerst (der Weg kommt vor dem Talent)
  const i = z.aufstiege.findIndex(a => a.uid === uid);
  if (i < 0 || !z.aufstiege[i].optionen.includes(wahl)) return false;
  const a = z.aufstiege[i], m = z.bande.find(x => x.uid === uid);
  if (!m) { z.aufstiege.splice(i, 1); return false; }
  m.talente = m.talente || [];
  if (a.art === 'weg') {
    m.weg = wahl;
    const t = naechstesTalent(wahl, m.talente); if (t) m.talente.push(t);
  } else if (wahl === 'talent') {
    const t = m.weg && naechstesTalent(m.weg, m.talente);
    if (!t) return false;
    m.talente.push(t);
  } else for (const [s, v] of Object.entries(AUFSTIEG[wahl].werte)) m.stufen[s] = (m.stufen[s] || 0) + v;
  z.aufstiege.splice(i, 1);
  return true;
}
// Alte Spielstände: wer schon Stufe 2 oder mehr hat, aber noch keinen Weg, darf ihn jetzt wählen
export function wegeNachholen(z) {
  let n = 0;
  for (const m of z.bande || []) {
    m.talente = m.talente || []; if (m.weg === undefined) m.weg = null;
    if ((m.stufe || 1) >= 2 && !m.weg && !z.aufstiege.some(a => a.uid === m.uid && a.art === 'weg') && wegeVon(CHARAKTERE[m.id]).length) {
      z.aufstiege.unshift({ uid: m.uid, art: 'weg', stufe: 2, optionen: wegeVon(CHARAKTERE[m.id]).map(w => w.id) }); n++;
    }
  }
  return n;
}

// ---------- Karte ----------
export function karteErzeugen(z) {
  const knoten = [];
  for (let s = 0; s < SCHRITTE - 1; s++) {
    const bahnen = s === 0 ? [0, 1, 2] : [0, 1, 2].filter(() => zufall(z) < 0.85);
    if (bahnen.length < 2) bahnen.splice(0, bahnen.length, 0, 2);
    const arten = bahnen.map(() => s === 0 ? ziehen(z, ['gefecht', 'gefecht', 'feldzeichen', 'bergung']) : ziehen(z, ['gefecht', 'gefecht', 'feldzeichen', 'bergung', 'elite', 'haendler', 'lazarett', 'ereignis', 'ereignis']));
    if (!arten.some(a => ['gefecht', 'feldzeichen', 'bergung'].includes(a))) arten[zw(z, arten.length)] = 'gefecht';
    bahnen.forEach((b, i) => knoten.push({ id: `${s}-${b}`, schritt: s, bahn: b, art: arten[i], fertig: false }));
  }
  knoten.push({ id: `${SCHRITTE - 1}-1`, schritt: SCHRITTE - 1, bahn: 1, art: 'boss', fertig: false });
  return { akt: z.akt, knoten };
}
export function erreichbar(z) {
  const k = z.karte.knoten, jetzt = k.find(x => x.id === z.pos);
  if (!jetzt) return k.filter(x => x.schritt === 0);
  if (!jetzt.fertig) return [jetzt];
  const naechste = k.filter(x => x.schritt === jetzt.schritt + 1);
  if (naechste.length === 1) return naechste;
  const nah = naechste.filter(x => Math.abs(x.bahn - jetzt.bahn) <= 1);
  return nah.length ? nah : naechste;
}
export function knotenWaehlen(z, id) {
  const kn = z.karte.knoten.find(x => x.id === id);
  if (!kn || !erreichbar(z).includes(kn)) return null;
  // Noch einmal gegen denselben Endgegner: er bleibt, wie er nach dem letzten Kampf war
  if (z.pos === id && kn.art === 'boss' && z.knoten?.art === 'boss' && z.knoten.gegner) { z.phase = 'vorbereiten'; return kn; }
  z.pos = id;
  if (['gefecht', 'feldzeichen', 'bergung', 'elite', 'boss'].includes(kn.art)) {
    const karte = kn.art === 'boss' ? ['', 'anhoehe', 'mauer', 'riss'][z.akt] : ziehen(z, KARTEN_AKT[z.akt] || KARTEN_AKT[1]);
    z.knoten = { art: kn.art, gegner: gegnerErzeugen(z, kn.art), seed: (zufall(z) * 4294967296) >>> 0, karte };
    z.phase = 'vorbereiten';
  } else if (kn.art === 'haendler') { z.knoten = { art: 'haendler', angebot: ladenListe(z, true).map(i => i.id) }; z.phase = 'haendler'; }
  else if (kn.art === 'lazarett') { z.knoten = { art: 'lazarett' }; z.phase = 'lazarett'; }
  else { const e = ziehen(z, EREIGNISSE); z.knoten = { art: 'ereignis', id: e.id }; z.phase = 'ereignis'; }
  return kn;
}
export function knotenFertig(z) {
  const kn = z.karte.knoten.find(x => x.id === z.pos);
  if (kn) kn.fertig = true;
  z.knoten = null;
  if (kn?.art === 'boss') {
    if (z.akt >= AKTE) { z.ende = { sieg: true }; z.phase = 'ende'; return; }
    z.akt++; z.pos = null; z.karte = karteErzeugen(z); z.auftraege = auftraegeNeu(z);
    z.meldungen.push({ titel: `Akt ${z.akt}: ${AKT_NAME[z.akt]}`, text: 'Die Gegner werden stärker. Im Lager gibt es Zeit zum Durchatmen.' });
  }
  z.phase = 'lager';
}

// ---------- Gegner ----------
export function gegnerBudget(z, art) {
  const kn = z.karte.knoten.find(x => x.id === z.pos), schritt = (z.akt - 1) * SCHRITTE + (kn?.schritt || 0);
  // Die Gegner wachsen mit der eigenen Bande: am Anfang zwei, drei Leute, im letzten Akt volle Trupps
  // Akt 1 wächst langsam (die eigene Bande ist noch klein), danach schneller, weil die eigenen Leute Erfahrung sammeln
  const s = schritt % SCHRITTE;
  let b = z.akt <= 1 ? 210 + s * 70 : z.akt === 2 ? 570 + s * 75 : 1220 + s * 140;
  // Hat die eigene Bande gerade schwere Verluste, kommen auch schwächere Gegner (bis auf 70 %), damit man wieder herauskommt
  const staerke = bandenWert(z) + z.taler * 0.5 + z.bande.reduce((t, m) => t + (m.stufe - 1) * 25, 0);
  b = Math.max(b * 0.7, Math.min(b, staerke));
  if (art === 'elite') b *= 1.1;
  if (art === 'boss') b *= [0, 0.85, 0.95, 1.1][Math.min(3, z.akt)];
  return Math.round(b);
}
export function gegnerErzeugen(z, art) {
  const ober = ziehen(z, OBER_REIHE.filter(o => o !== z.ober)), unter = ziehen(z, UNTER_VON[ober]);
  const kn = z.karte.knoten.find(x => x.id === z.pos), schritt = (z.akt - 1) * SCHRITTE + (kn?.schritt || 0);
  return bandeErzeugen(z, unter, gegnerBudget(z, art), { hauptmann: art === 'elite' || art === 'boss' || (schritt >= 3 && zufall(z) < 0.25), selten: art === 'boss' && z.akt >= 2 });
}
// Eine Bande für einen Wert zusammenstellen (auch für Tests)
export function bandeErzeugen(z, unter, budget, { hauptmann = false, selten = false } = {}) {
  const liste = listeVon(unter), ober = UNTER[unter].ober, mitglieder = [];
  let rest = budget, uid = 1;
  // Gegner kaufen die empfohlene Ausrüstung gleich mit
  const preis = id => kostenVon(id, unter).taler + ausruestungsWert(CHARAKTERE[id].empfohlen);
  // Erfahrung je nach Budget: höhere Stufe heißt mehr Kraft, mehr Leben und später weitere Fähigkeiten
  const extra = Math.max(0, Math.floor((budget - 620) / 220)), stufe = Math.min(5, 1 + extra);
  const neu = id => { const d = CHARAKTERE[id]; mitglieder.push({ uid: uid++, id, name: d.name, ausr: { ...d.empfohlen }, stufen: {}, narben: {}, stufe }); rest -= preis(id); };
  const vonKlasse = kl => liste.find(id => CHARAKTERE[id].klasse === kl);
  if (hauptmann && vonKlasse('anfuehrer')) neu(vonKlasse('anfuehrer'));
  // Eine sinnvolle Mischung aus vier Aufgaben: Front, Fernkampf, Durchbruch, Unterstützung. Die Sonderfigur der Bande
  // hat in ihrer Aufgabe Vorrang (ein Schurke mit Büchse zählt als Fernkampf). Dann Fernkampf, Durchbruch und Front noch einmal.
  const kl = id => CHARAKTERE[id].klasse, sonder = Object.values(UNTER[unter].tausch || {});
  const schiesst = id => kl(id) === 'schuetze' || (kl(id) === 'schurke' && !!CHARAKTERE[id].empfohlen?.fern && !CHARAKTERE[id].empfohlen?.nah);
  const front = vonKlasse('krieger');
  const fern = sonder.find(schiesst) || vonKlasse('schuetze');
  // Seit alle acht Klassen besetzt sind, wechseln Durchbruch und Unterstützung zwischen den passenden Klassen
  const auswahl = liste => liste.length ? ziehen(z, liste) : null;
  const nah = sonder.find(id => ['berserker', 'schurke'].includes(kl(id)) && !schiesst(id)) || auswahl(['berserker', 'schurke'].map(vonKlasse).filter(id => id && !schiesst(id)));
  const hilfe = sonder.find(id => ['heiler', 'magier', 'hexer'].includes(kl(id))) || auswahl(['heiler', 'magier', 'hexer'].map(vonKlasse).filter(Boolean));
  const reihe = [front, fern, nah, hilfe, fern, nah, front].filter(Boolean);
  const n = k => mitglieder.filter(m => kl(m.id) === k).length;
  for (const id of reihe) {
    if (mitglieder.length >= MAX_IM_KAMPF) break;
    if (n(kl(id)) >= KLASSE_MAX) continue;
    if (preis(id) <= rest || mitglieder.length < MIN_GEGNER) neu(id);
  }
  // Übriges Geld in Ausrüstung
  const upgrades = ['stahlhelm', 'ledermantel', 'kuerass', 'granate', 'verband', 'schnaps', 'revolver'];
  for (let runde = 0; runde < 3 && rest > 15; runde++) for (const m of mitglieder) {
    const it = ziehen(z, upgrades), i = AUSRUESTUNG[it];
    if (!darfTragen(it, ober, unter, CHARAKTERE[m.id].klasse) || i.taler > rest) continue;
    // Keine Rüstung, die für die Klasse zu schwer ist (kostet sonst Kraft)
    if (i.platz === 'ruestung' && zuSchwer(CHARAKTERE[m.id], { ruestung: it })) continue;
    if (m.ausr[i.platz] && (AUSRUESTUNG[m.ausr[i.platz]]?.ruest || 0) >= (i.ruest || 0) && i.platz !== 'hilfs') continue;
    if (i.platz === 'hilfs' && m.ausr.hilfs) continue;
    if (i.platz === 'fern' && m.ausr.fern) continue;
    if (i.platz === 'kopf' && m.ausr.kopf && AUSRUESTUNG[m.ausr.kopf].gasimmun) continue;
    m.ausr[i.platz] = it; rest -= i.taler;
  }
  if (selten && mitglieder[0]) { const s = ziehen(z, ['reliquienklinge', 'grabenpanzer']), i = AUSRUESTUNG[s]; mitglieder[0].ausr[i.platz] = s; }
  for (let i = 0; i < extra; i++) { const m = ziehen(z, mitglieder), a = ziehen(z, ['nah', 'fern', 'leben', 'wille']); m.stufen[a] = (m.stufen[a] || 0) + (a === 'leben' ? 3 : 1); }
  // Erfahrene Gegner gehen einen Weg: Stufe 2 das erste Talent, Stufe 4 das zweite
  if (stufe >= 2) for (const m of mitglieder) {
    const wege = wegeVon(CHARAKTERE[m.id]); if (!wege.length) continue;
    m.weg = ziehen(z, wege).id; m.talente = [talentId(m.weg, 0), ...(stufe >= 4 ? [talentId(m.weg, 1)] : [])];
  }
  return { unter, mitglieder, name: UNTER[unter].name };
}

// ---------- Nach dem Gefecht ----------
// teilnehmer: uids der eigenen Figuren im Gefecht. g: das fertige Gefecht.
export function gefechtAuswerten(z, g) {
  const art = z.knoten?.art || 'gefecht', sieg = g.ende.sieger === 'a', remis = g.ende.sieger === 'unentschieden';
  const bericht = { sieg, remis, art, taler: 0, blut: 0, verwundungen: [], xp: [], beute: [], talerTeile: [], figuren: [] };
  // Klein anfangen, mit jedem Gefecht wachsen: ein Sieg reicht etwa für einen neuen Mann oder zwei gute Teile
  let taler = sieg ? 70 + 15 * z.akt : remis ? 45 : 30;
  const tt = bericht.talerTeile;
  if (sieg) tt.push(['Sieg', 70], [`Zulage für Akt ${z.akt}`, 15 * z.akt]); else tt.push([remis ? 'Unentschieden' : 'Sold trotz Niederlage', remis ? 45 : 30]);
  if (sieg && art === 'elite') { taler += 45; tt.push(['Elite besiegt', 45]); }
  if (sieg && art === 'boss') { taler += 90; tt.push(['Endgegner besiegt', 90]); }
  if (sieg && z.unter === 'recuperatoren') { taler += 30; bericht.beute.push('Plündern: +30 Taler'); tt.push(['Plündern', 30]); }
  taler += g.beute.a.taler;
  if (g.beute.a.taler) { bericht.beute.push(`Unterwegs gesammelt: ${g.beute.a.taler} Taler`); tt.push(['Unterwegs gesammelt', g.beute.a.taler]); }
  let blut = 0;
  if (g.ende.kristalle?.a) { taler += g.ende.kristalle.a * KISTE; bericht.beute.push(`Geborgen: ${g.ende.kristalle.a} Kisten, ${g.ende.kristalle.a * KISTE} Taler`); tt.push([`${g.ende.kristalle.a} ${g.ende.kristalle.a === 1 ? 'Kiste' : 'Kisten'} geborgen`, g.ende.kristalle.a * KISTE]); }
  if (sieg && art === 'elite') blut += 1;
  if (sieg && art === 'boss') blut += 3;
  if (sieg && z.unter === 'lilith') { blut += 1; bericht.beute.push('Rachedurst: +1 Blutstein'); }
  z.taler += taler; z.blut += blut; bericht.taler = taler; bericht.blut = blut;
  // Erfahrung und Verwundungen
  for (const f of g.figuren.filter(x => x.team === 'a')) {
    const m = z.bande.find(x => x.uid === f.uid); if (!m) continue;
    m.kaempfe++;
    let xp = (f.nieder ? 0 : 1) + f.stat.nieder + (sieg ? 1 : 0) + (f.kristalle ? 1 : 0);
    // Für den Bericht: woher die Erfahrung kommt, und wo die Figur auf dem Weg zur nächsten Stufe steht
    const xpTeile = [];
    if (!f.nieder) xpTeile.push(['Bis zum Ende gestanden', 1]);
    if (f.stat.nieder) xpTeile.push([`${f.stat.nieder} niedergestreckt`, f.stat.nieder]);
    if (sieg) xpTeile.push(['Sieg', 1]);
    if (f.kristalle) xpTeile.push(['Kiste geborgen', 1]);
    const fig = { uid: m.uid, id: m.id, name: m.name, ausr: { ...m.ausr }, xp, xpTeile, xpVor: m.xp, stufeVor: m.stufe, wurf: null };
    bericht.figuren.push(fig);
    m.nieder += f.stat.nieder; z.stat.nieder += f.stat.nieder;
    if (f.nieder) {
      const bonus = (z.ober === 'kalifat' ? 2 : 0) - (f.keinAufstehen ? 2 : 0);
      const a = 1 + zw(z, 6), b = 1 + zw(z, 6), s = a + b + bonus;
      let folge;
      if (s <= 3) folge = 'tot';
      else if (s <= 5) {
        const was = ziehen(z, ['nah', 'fern', 'bew', 'leben', 'wille']);
        m.narben[was] = (m.narben[was] || 0) + (was === 'leben' ? -2 : -1);
        m.verwundet = 1; folge = 'narbe:' + was;
      } else if (s <= 8) { m.verwundet = 1; folge = 'verwundet'; }
      else folge = 'heil';
      bericht.verwundungen.push({ uid: m.uid, name: m.name, wuerfel: [a, b], bonus, folge });
      fig.wurf = { wuerfel: [a, b], bonus, folge };
      if (folge === 'tot') {
        for (const it of Object.values(m.ausr)) if (!AUSRUESTUNG[it]?.fest) z.truhe.push(it);
        z.bande = z.bande.filter(x => x !== m); z.stat.gefallen++;
        continue;
      }
    }
    m.xp += xp; bericht.xp.push({ uid: m.uid, name: m.name, xp });
    aufstiegPruefen(z, m);
    Object.assign(fig, { xpNach: m.xp, stufe: m.stufe, von: m.stufe > 1 ? ERFAHRUNG[m.stufe - 2] : 0, bis: ERFAHRUNG[m.stufe - 1] ?? null });
  }
  // Wer diesmal nicht dabei war, erholt sich
  const dabei = new Set(g.figuren.filter(x => x.team === 'a').map(f => f.uid));
  for (const m of z.bande) if (!dabei.has(m.uid) && m.verwundet) m.verwundet = 0;
  if (sieg) z.stat.siege++; else z.stat.niederlagen++;
  // Aufträge und Ruf (bevor ein neuer Akt neue Aufträge bringt)
  z.serie = sieg ? (z.serie || 0) + 1 : 0;
  if (!z.auftraege) z.auftraege = auftraegeNeu(z);
  bericht.auftraege = auftraegePruefen(z, g);
  bericht.rufTeile = [...rufTeile(g, art), ...bericht.auftraege.map(a => [`Auftrag: ${a.name}`, a.ruf, 'auftrag'])];
  bericht.rufXp = rufFuerGefecht(g, art) + bericht.auftraege.reduce((s, a) => s + a.ruf, 0);
  // Gegen den Endgegner muss man gewinnen
  if (art === 'boss' && !sieg) {
    // Auch der Endgegner hat Verluste: beim nächsten Versuch fehlt ihm einer seiner Leute (bis auf zwei)
    const ms = z.knoten.gegner.mitglieder;
    if (ms.length > MIN_GEGNER) bericht.gegnerVerlust = ms.splice(ms.length - 1, 1)[0].name;
    z.knoten = { ...z.knoten, seed: (zufall(z) * 4294967296) >>> 0 }; z.phase = 'lager'; bericht.nochmal = true;
  }
  else knotenFertig(z);
  if (!z.bande.length && z.taler < Math.min(...anwerbenListe(z).map(id => kostenVon(id, z.unter).taler).filter(t => t > 0))) { z.ende = { sieg: false }; z.phase = 'ende'; }
  return bericht;
}

// ---------- Ereignisse ----------
export const EREIGNISSE = [
  { id: 'deserteur', titel: 'Der Deserteur', text: 'Ein Mann in einer Uniform, die es seit hundert Jahren nicht mehr gibt, sitzt im Graben und weint. Er bittet darum, mitkommen zu dürfen. Er hat eine Pistole und sehr viel Angst.',
    wahl: [{ text: 'Mitnehmen: eine Pistole für die Truhe', folge: { item: 'pistole' } }, { text: 'Ihm die Stiefel abnehmen: +25 Taler', folge: { taler: 25 } }] },
  { id: 'brunnen', titel: 'Der rote Brunnen', text: 'Ein Brunnen, randvoll mit Blutsteinen. Am Rand liegen drei Leichen, alle mit dem Gesicht nach unten.',
    wahl: [{ text: 'Hineingreifen: 2 Blutsteine, aber jemand wird verwundet', folge: { blut: 2, verwunden: 1 } }, { text: 'Weitergehen', folge: {} }] },
  { id: 'zahnhaendler', titel: 'Der Zahnhändler', text: 'Ein Händler kauft alles, was man aus einem Mund ziehen kann. Er zahlt gut. Er fragt nicht, wessen Mund es war.',
    wahl: [{ text: 'Einen Blutstein für 70 Taler verkaufen', folge: { blut: -1, taler: 70 } }, { text: 'Ablehnen', folge: {} }] },
  { id: 'feldmesse', titel: 'Die Feldmesse', text: 'Zwischen den Kratern hält ein Priester ohne Gemeinde eine Messe. Er segnet jeden, der vorbeikommt, ob er will oder nicht.',
    wahl: [{ text: 'Segnen lassen: alle Verwundungen heilen', folge: { heilen: true } }, { text: 'Seine Kollekte nehmen: +35 Taler', folge: { taler: 35 } }] },
  { id: 'singende_grube', titel: 'Die singende Grube', text: 'Aus einem Bombentrichter kommt Gesang. Unten liegt ein Blutstein, so groß wie ein Kopf. Wer ihn holt, hört den Gesang nie wieder ganz los.',
    wahl: [{ text: 'Holen: +3 Blutsteine, eine Figur verliert dauerhaft 1 Wille', folge: { blut: 3, narbe: 'wille' } }, { text: 'Zuschütten und weiter', folge: {} }] },
];
export function ereignisWaehlen(z, i) {
  const e = EREIGNISSE.find(x => x.id === z.knoten?.id), w = e?.wahl[i];
  if (!w) return null;
  const f = w.folge, text = [];
  if (f.blut && z.blut + f.blut < 0) return { fehler: 'Dafür fehlen dir Blutsteine.' };
  if (f.taler) { z.taler += f.taler; text.push(`${f.taler > 0 ? '+' : ''}${f.taler} Taler`); }
  if (f.blut) { z.blut += f.blut; text.push(`${f.blut > 0 ? '+' : ''}${f.blut} Blutsteine`); }
  if (f.item) { z.truhe.push(f.item); text.push(`${AUSRUESTUNG[f.item].name} in der Truhe`); }
  if (f.heilen) { for (const m of z.bande) m.verwundet = 0; text.push('Alle Verwundungen geheilt'); }
  if (f.verwunden && z.bande.length) { const m = ziehen(z, z.bande); m.verwundet = 1; text.push(`${m.name} ist verwundet`); }
  if (f.narbe && z.bande.length) { const m = ziehen(z, z.bande); m.narben[f.narbe] = (m.narben[f.narbe] || 0) - 1; text.push(`${m.name}: −1 Wille`); }
  knotenFertig(z);
  return { text: text.join(', ') || 'Ihr geht weiter.' };
}
export function lazarettNutzen(z, narbeVon = null) {
  for (const m of z.bande) m.verwundet = 0;
  if (narbeVon) { const m = z.bande.find(x => x.uid === narbeVon); if (m) { const k = Object.keys(m.narben)[0]; if (k) delete m.narben[k]; } }
  knotenFertig(z);
}
export function haendlerKaufen(z, item) {
  if (!z.knoten?.angebot?.includes(item)) return { ok: false, grund: '' };
  const i = AUSRUESTUNG[item];
  if (z.blut < i.blut || z.taler < i.taler) return { ok: false, grund: 'Zu wenig Blutsteine.' };
  z.blut -= i.blut; z.taler -= i.taler; z.truhe.push(item);
  z.knoten.angebot = z.knoten.angebot.filter(x => x !== item);
  return { ok: true };
}

export { auftraegeNeu };
export function feldzugAbschliessen(meta, z) {
  meta.feldzuege++;
  if (z.ende?.sieg) { meta.siege++; meta.rubriken[z.unter] = true; }
  const xp = z.ende?.sieg ? RUF_FELDZUG.sieg : RUF_FELDZUG.ende;
  return { xp, aufstiege: rufGeben(meta, null, xp) };
}
export { OBER, UNTER };
