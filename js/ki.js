// Gegner-KI: Sucht für jede noch freie Figur den besten Zug (Ziel-Feld + Aktion) und spielt die stärkste Figur zuerst.
import { abstand, nachbarn, waffeFern, waffeNah, GELAENDE, chance, abschnitt } from './regeln.js?v=2.13.2';
import { AUSRUESTUNG } from './welt.js?v=2.13.2';

const k = (c, r) => c + ',' + r;
const WERT = { anfuehrer: 3, heiler: 2, magier: 2, hexer: 2, schuetze: 1.5, schurke: 1.3, berserker: 1.2, krieger: 1 };

function zielWert(ziel) { return WERT[ziel.klasse] || 1; }
// Erwarteter Nutzen eines Angriffs
function angriffsWert(g, f, ziel, art, von, opt = {}) {
  const v = g.vorschau(f, ziel, art, { ...opt, von });
  let w = v.chance * (v.schaden + (opt.zusatz || 0)) * (0.7 + 0.3 * zielWert(ziel));
  if (v.schaden >= ziel.leben) w += v.chance * (6 + 2 * zielWert(ziel));
  return w;
}
function istNahkaempfer(f) { return !waffeFern(f) || !!f.marionette || ['krieger', 'berserker'].includes(f.klasse) || (f.klasse === 'schurke' && f.w.nah > f.w.fern) || (f.klasse === 'hexer' && f.reliquie); }

// Wie gut ist es, am Ende auf Feld (c, r) zu stehen?
function lageWert(g, f, c, r) {
  const feinde = g.feinde(f);
  if (!feinde.length) return 0;
  const feld = g.feld(c, r);
  let w = 0;
  const dmin = Math.min(...feinde.map(e => abstand(e.c, e.r, c, r)));
  if (istNahkaempfer(f)) w -= dmin * 0.55;
  else {
    const rw = g.reichweite(f) || 4;
    w -= Math.max(0, dmin - rw) * 0.5;
    if (dmin <= 1) w -= 1.6;
    if (dmin >= 3) w += 0.4;
    if (GELAENDE[feld.typ].deckung) w += 1.0;
    if (GELAENDE[feld.typ].hoch) w += 1.2;
  }
  if (GELAENDE[feld.typ].deckung) w += 0.3;
  // Bedrohung durch Gegner, die hinkommen
  const bedroht = feinde.filter(e => abstand(e.c, e.r, c, r) <= e.w.bew + 1 && istNahkaempfer(e)).length;
  if (!istNahkaempfer(f)) w -= bedroht * 0.4;
  if (f.leben < f.max * 0.4) w -= bedroht * 0.6;
  if (feld.gas && !f.w.gasimmun) w -= 3;
  if (feld.typ === 'draht') w -= 1;
  // Frontlinie: an die Front, und zwar dorthin, wo sie gerade kippt
  if (g.front) {
    const s = abschnitt(c), L = g.front[s], a = f.team === 'a';
    const vorn = a ? r <= L : r >= L - 1;
    const n = g.frontZaehlen(s), zaehltSchon = abschnitt(f.c) === s && (a ? f.r <= L : f.r >= L - 1) ? 1 : 0;
    const eigene = n[f.team] - zaehltSchon, fremde = n[a ? 'b' : 'a'];
    const spaet = g.runde >= g.rundenMax - 1 ? 1.6 : 1;
    if (vorn) w += (eigene <= fremde ? 2.6 : eigene <= fremde + 1 ? 1.2 : 0.4) * spaet;
    // Abstand zur eigenen Frontreihe (wie weit hinten man steht)
    const hinten = a ? Math.max(0, r - L) : Math.max(0, L - 1 - r);
    w -= hinten * (istNahkaempfer(f) ? 0.32 : 0.16) * spaet;
    // Durchbruch winkt: kurz davor lohnt sich jeder Mann
    if (vorn && (a ? L <= 2 : L >= 8)) w += 1.2;
  }
  // Stellungen: hingehen, nehmen, halten; nicht alle auf denselben Haufen
  if (g.stellungen?.length) {
    let naechste = 99;
    for (const s of g.stellungen) {
      const d = abstand(s.c, s.r, c, r), n = g.stellungHalter(s), eigene = n[f.team] - (abstand(s.c, s.r, f.c, f.r) <= 1 ? 1 : 0), fremde = n[f.team === 'a' ? 'b' : 'a'];
      const offen = s.team !== f.team || eigene <= fremde;
      if (d <= 1) w += offen ? 2.6 + (s.team && s.team !== f.team ? 0.8 : 0) : Math.max(0.3, 1.2 - eigene * 0.5);
      if (offen) naechste = Math.min(naechste, d);
    }
    if (naechste < 99) w -= naechste * (istNahkaempfer(f) ? 0.3 : 0.18) * (g.runde >= g.rundenMax - 1 ? 1.8 : 1);
  }
  // Bergung: Kisten holen, mit Beute zurückhalten
  if (g.mission === 'bergung') {
    if (feld.kristall) w += 5;
    let naechster = 99;
    for (let y = 0; y < g.felder.length; y++) for (let x = 0; x < g.felder[0].length; x++) if (g.felder[y][x].kristall) naechster = Math.min(naechster, abstand(x, y, c, r));
    if (naechster < 99) w -= naechster * 0.35;
    if (f.kristalle) w += Math.min(4, dmin) * 0.6;
  }
  return w;
}

function wegeVon(g, f, darfLaufen) {
  const m = darfLaufen ? g.wege(f) : new Map([[k(f.c, f.r), { kosten: 0, weg: [[f.c, f.r]] }]]);
  if (!m.has(k(f.c, f.r))) m.set(k(f.c, f.r), { kosten: 0, weg: [[f.c, f.r]] });
  return m;
}
// Strafe fürs Loslösen aus dem Nahkampf
function loslösStrafe(g, f, weg) {
  if (weg.length < 2 || f.unter === 'grenzritter') return 0;
  const neben = g.feinde(f).filter(e => abstand(e.c, e.r, f.c, f.r) === 1);
  return neben.filter(e => abstand(e.c, e.r, weg[weg.length - 1][0], weg[weg.length - 1][1]) > 1).length * 1.8;
}

// Was eine Fähigkeit kostet, in Zugwert umgerechnet (Kraft reicht für das ganze Gefecht, Leben und Verderbnis tun weh)
function kostenWert(g, f, fa) {
  const k = g.kosten(f, fa) || {};
  // Leben als Preis wiegt schwerer, je weniger danach übrig bleibt
  const leben = k.leben ? k.leben * (0.5 + 4 / Math.max(1, f.leben - k.leben)) : 0;
  return (k.kraft || 0) * 0.6 + leben + (k.verderbnis || 0) * (1 + (f.verderbnis || 0) * 0.6);
}
// Wut für Raserei aufheben, solange sie noch nicht reicht
export function wutSparen(f) {
  const preis = Math.min(...(f.faeh || []).filter(x => x.wut).map(x => x.wut));
  return Number.isFinite(preis) && (f.wut || 0) < preis;
}

function faehigkeitPlaene(g, f, von) {
  const out = [];
  for (const fa of g.faehListe(f)) {
    if (!g.nutzbar(f, fa)) continue;
    const preis = kostenWert(g, f, fa);
    for (const p of einPlan(g, f, von, fa)) if (p.wert - preis > 0.3) out.push({ ...p, wert: p.wert - preis, art: 'faehigkeit', fid: fa.id });
  }
  return out;
}

function einPlan(g, f, von, fa) {
  const zl = g.faehigkeitZiele(f, von, fa), out = [];
  const freunde = g.freunde(f), feinde = g.feinde(f), wut = !wutSparen(f);
  const inRadius = (liste, c, r, rad) => liste.filter(x => abstand(x.c, x.r, c, r) <= rad);
  const trefferWert = (t, s) => (t.team === f.team ? -1.4 : 1) * (s + (s >= t.leben ? 4 + zielWert(t) : 0));
  const flaecheWert = (c, r, schaden, gas) => {
    let w = 0;
    for (const [x, y] of g.flaecheFelder(f, c, r)) {
      const t = g.figurAuf(x, y); if (!t) continue;
      if (gas && t.w.gasimmun) continue;
      w += trefferWert(t, schaden);
    }
    return w;
  };
  const nah = opt => { for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', von, { wut, ...opt }) + (opt?.plus || 0) }); };
  const fern = opt => { for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'fern', von, opt) + (opt?.plus || 0) }); };
  switch (fa.art) {
    case 'befehl_fern': { const n = [f, ...freunde].filter(x => abstand(x.c, x.r, von[0], von[1]) <= 3 && waffeFern(x) && !x.aktiviert).length; if (n >= 2) out.push({ wert: n * 1.3 }); break; }
    case 'befehl_marsch': if (g.runde <= 2) out.push({ wert: 2.5 + freunde.length * 0.4 }); break;
    case 'choral': { const heil = [f, ...freunde].reduce((s, x) => s + Math.min(2, x.max - x.leben), 0); out.push({ wert: (g.runde <= 3 ? 2 + freunde.length * 0.4 : 0.5) + heil * 0.5 }); break; }
    case 'sammeln': {
      const ziele = inRadius([f, ...freunde], von[0], von[1], 2);
      const w = ziele.reduce((s, x) => s + Math.min(2, x.max - x.leben) * 0.6 + (x.z.verwirrt || x.z.genietet ? 1.5 : 0), 0);
      if (ziele.length >= 2) out.push({ wert: w });
      break;
    }
    case 'vorruecken':
      for (const t of zl.liste) {
        const jetzt = lageWert(g, t, t.c, t.r);
        let best = null;
        for (const [c, r] of g.zweitZiele(f, fa, t)) { const w = lageWert(g, t, c, r) - jetzt - loslösStrafe(g, t, [[t.c, t.r], [c, r]]); if (!best || w > best.wert) best = { wert: w, feld: [c, r] }; }
        if (best && best.wert > 1) out.push({ ziel: t, feld: best.feld, wert: best.wert * (t.aktiviert ? 1 : 0.6) });
      }
      break;
    case 'banner': for (const [c, r] of zl.liste) { const n = inRadius([f, ...freunde], c, r, 2).length; if (n >= 3 && feinde.some(e => abstand(e.c, e.r, c, r) <= 4)) out.push({ ziel: [c, r], wert: n * 1.3 }); } break;
    case 'wall': if (feinde.some(e => abstand(e.c, e.r, von[0], von[1]) <= 2)) out.push({ wert: 2.2 }); break;
    case 'herausfordern': for (const t of zl.liste) out.push({ wert: 0.8 + (istNahkaempfer(t) ? 0.3 : 1.6) * 0.6, ziel: t }); break;
    case 'unbeugsam': if (f.leben <= f.max * 0.45 && feinde.some(e => abstand(e.c, e.r, von[0], von[1]) <= 3)) out.push({ wert: 4.5 }); break;
    case 'selbstheilung': if (f.max - f.leben >= 5) out.push({ wert: 4 }); break;
    case 'wirbel': { const n = inRadius(feinde, von[0], von[1], 1).length; if (n) out.push({ wert: n * 3 }); break; }
    case 'wirbelhieb': { const z = g.nahZiele(f, von); if (z.length >= 2) out.push({ wert: z.reduce((s, t) => s + angriffsWert(g, f, t, 'nah', von, { wut: false }), 0) }); break; }
    case 'segen': { const ziele = [f, ...freunde].filter(x => abstand(x.c, x.r, von[0], von[1]) <= 2); const fehlt = ziele.reduce((s, x) => s + Math.min(3, x.max - x.leben), 0); if (ziele.length >= 2 || fehlt >= 4) out.push({ wert: fehlt * 0.6 + ziele.length * 0.8 }); break; }
    case 'bruellen': { const n = inRadius(feinde, von[0], von[1], 2).length; if (n >= 1) out.push({ wert: n * 1.6 }); break; }
    case 'reliquie': { const z = inRadius(feinde, von[0], von[1], 3); if (z.length >= 1) out.push({ wert: z.reduce((s, t) => s + (t.ober === 'haeretiker' ? 2 : 1.4), 0) }); break; }
    case 'prozession': { const n = inRadius(freunde, von[0], von[1], 2).filter(x => !x.aktiviert).length; if (n >= 2) out.push({ wert: n * 1.1 }); break; }
    case 'letzte_weihe': { const w = inRadius(feinde, von[0], von[1], 3).filter(t => t.ober === 'haeretiker').reduce((s, t) => s + trefferWert(t, 4), 0); if (w > 3) out.push({ wert: w }); break; }
    case 'gas_um': { let w = 0; for (const [x, y] of [von, ...nachbarn(von[0], von[1])]) { const t = g.figurAuf(x, y); if (t && !t.w.gasimmun) w += trefferWert(t, 3); } w -= feinde.some(e => e.c === von[0] && e.r === von[1]) ? 3 : 0; if (w > 2) out.push({ wert: w }); break; }
    case 'geisseln': if ((f.wut || 0) <= 1 && f.leben > 5 && feinde.some(e => abstand(e.c, e.r, von[0], von[1]) <= 1)) out.push({ wert: 0.9 }); break;
    case 'verbergen': if (!g.nahZiele(f, von).length && feinde.some(e => abstand(e.c, e.r, von[0], von[1]) <= (waffeFern(e)?.rw || 1))) out.push({ wert: 1.6 }); break;
    case 'naehen': for (const t of zl.liste) out.push({ ziel: t, wert: t.nieder ? 9 : Math.min(5, t.max - t.leben) * 0.8 }); break;
    case 'erste_hilfe': for (const t of zl.liste) { const w = Math.min(2, t.max - t.leben) * 0.8 + (g.hatZustand(t) ? 1.4 : 0); if (w > 1.2) out.push({ ziel: t, wert: w }); } break;
    case 'schutzwort': for (const t of zl.liste) if (feinde.some(e => abstand(e.c, e.r, t.c, t.r) <= 2)) out.push({ ziel: t, wert: 1.2 + zielWert(t) * 0.4 + (t.leben <= t.max / 2 ? 1 : 0) }); break;
    case 'antreiben': for (const t of zl.liste) out.push({ ziel: t, wert: 3.5 + zielWert(t) }); break;
    case 'pfaenden': case 'fluch': for (const t of zl.liste) if (!t.gebannt && !t.z.fluch && !t.z.schutz) out.push({ ziel: t, wert: 1.2 + zielWert(t) * 0.8 }); break;
    case 'saugen': for (const t of zl.liste) out.push({ ziel: t, wert: 4 + (t.leben <= (fa.wert || 4) ? 6 : 0) }); break;
    case 'entfesselt': for (const t of zl.liste) { let w = trefferWert(t, fa.wert || 5); for (const x of g.figuren) if (x !== f && x !== t && !x.nieder && x.c >= 0 && abstand(x.c, x.r, t.c, t.r) === 1) w += trefferWert(x, 2); out.push({ ziel: t, wert: w }); } break;
    case 'grundformel': for (const t of zl.liste) { const p = chance(f.buff.alle - (f.z.fluch ? 1 : 0), f.w.wille - 2); out.push({ ziel: t, wert: p * trefferWert(t, fa.wert || 2) }); } break;
    case 'strahl': for (const [c, r] of zl.liste) { let w = 0; for (const [x, y] of g.strahlFelder(von, [c, r])) { const t = g.figurAuf(x, y); if (t && t !== f) w += trefferWert(t, fa.wert || 3); } if (w > 3) out.push({ ziel: [c, r], wert: w }); } break;
    case 'flaeche_brand': for (const [c, r] of zl.liste) { const w = flaecheWert(c, r, 3, false); if (w > 2) out.push({ ziel: [c, r], wert: w + 1 }); } break;
    case 'gas_feld': for (const [c, r] of zl.liste) { const w = flaecheWert(c, r, 3, true); if (w > 2) out.push({ ziel: [c, r], wert: w }); } break;
    case 'attacke': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', [t.c, t.r], { wuerfel: 1, wut }) + 0.5 }); break;
    case 'schattenschritt': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', [t.c, t.r], { hinterhalt: true }) + 0.6 }); break;
    case 'durchschlag': nah({ ohneRuestung: true, schaden: fa.bonus || 0, plus: 0.3 }); break;
    case 'amputation': nah({ schaden: 2, plus: 0.3 }); break;
    case 'hieb_plus': nah({ wuerfel: 1, schaden: 1, plus: 0.2 }); break;
    case 'doppel': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', von, { wut: false }) * 1.8 }); break;
    case 'stoss': nah({ schaden: fa.bonus || 0, plus: 1.2 }); break;
    case 'blutung_hieb': case 'stehlen': nah({ plus: 1.2 }); break;
    case 'schuss_gezielt': fern({ ...g.gezieltOpt(f, fa), plus: 0.3 }); break;
    case 'schuss_nah': fern({ wuerfel: 2, plus: 0.3 }); break;
    case 'nieten': fern({ plus: 0.8 }); break;
    case 'feuer_frei': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'fern', von, { wuerfel: -1 }) * 1.9 }); break;
    // --- Neue Varianten ---
    case 'faehrte': {
      const offen = freunde.filter(x => !x.aktiviert).length, ziele = inRadius(feinde, von[0], von[1], fa.rw || 5);
      if (offen && ziele.length) out.push({ wert: Math.min(3, ziele.length) * 0.5 + Math.min(3, offen) * 0.5 + ziele.filter(t => t.z.verborgen).length * 1.5 + ziele.filter(t => t.z.deckung).length * 0.5 });
      break;
    }
    case 'aufnahme': for (const t of zl.liste) {
      const offen = freunde.filter(x => !x.aktiviert && abstand(x.c, x.r, t.c, t.r) <= Math.max(2, g.reichweite(x) || x.w.bew + 1)).length;
      if (offen) out.push({ ziel: t, wert: 0.6 + Math.min(3, offen) * 0.7 * (0.7 + 0.3 * zielWert(t)) + (t.z.deckung ? 0.5 : 0) });
    } break;
    case 'austreibung': { const z = inRadius(feinde, von[0], von[1], fa.rw || 3); if (z.length) out.push({ wert: z.reduce((s, t) => s + (t.ober === 'haeretiker' ? 1.4 + trefferWert(t, 3) * 0.5 : 1.3), 0) }); break; }
    case 'zeichenkreis': for (const [c, r] of zl.liste) {
      const n = inRadius(feinde, c, r, 1).length, m = inRadius([f, ...freunde], c, r, 1).length;
      if (n >= 2) out.push({ ziel: [c, r], wert: n * 1.6 + m * 0.3 });
    } break;
    case 'feldzeichen': for (const [c, r] of zl.liste) {
      const n = inRadius([f, ...freunde], c, r, 2).length, h = inRadius(feinde, c, r, 2).filter(t => t.ober === 'haeretiker').length;
      if (n >= 2 && feinde.some(e => abstand(e.c, e.r, c, r) <= 5)) out.push({ ziel: [c, r], wert: n * 0.9 + h * 0.7 });
    } break;
    case 'blutkonserve': for (const t of zl.liste) { const fehlt = Math.min(6, t.max - t.leben); if (fehlt >= 3) out.push({ ziel: t, wert: fehlt * 0.8 - 0.4 + (g.hatZustand(t) ? 1 : 0) }); } break;
    case 'falsche_heilung': for (const t of zl.liste) { const fehlt = Math.min(4, t.max - t.leben); if (fehlt >= 2) out.push({ ziel: t, wert: fehlt * 0.8 + (g.hatZustand(t) ? 1 : 0) }); } break;
    // Übermenschlich lohnt sich vor dem Laufen: dann reicht er weiter und schlägt härter zu
    case 'uebermensch': {
      if (von[0] !== f.c || von[1] !== f.r || (g.aktiv === f && g.zustand?.bewegt)) break;
      const weit = f.w.bew + f.buff.bew + 2;
      let best = 0;
      for (const e of feinde) if (abstand(e.c, e.r, von[0], von[1]) <= weit + 1) best = Math.max(best, angriffsWert(g, f, e, 'nah', [e.c, e.r], { schaden: 2, wut }));
      if (best) out.push({ wert: best + 0.4 });
      break;
    }
    case 'marionette': for (const t of zl.liste) out.push({ ziel: t, wert: 3.2 + (t.team !== f.team ? 1 : 0) + (inRadius(feinde, t.c, t.r, 2).length ? 0.8 : 0) }); break;
    case 'flaeche_fern': for (const t of zl.liste) { let w = 0; for (const e of [t, ...feinde.filter(e => e !== t && abstand(e.c, e.r, t.c, t.r) === 1)]) w += angriffsWert(g, f, e, 'fern', von, { wuerfel: -1 }); out.push({ ziel: t, wert: w }); } break;
  }
  return out;
}

function hilfsPlaene(g, f, von) {
  const i = AUSRUESTUNG[f.ausr.hilfs]; if (!i || !f.hilfsFrei) return [];
  const zl = g.hilfsZiele(f, von), out = [];
  if (i.art === 'verband') for (const t of zl.liste) { if (t.max - t.leben >= 4) out.push({ art: 'hilfs', ziel: t, wert: 2.5 + (t.leben <= 3 ? 2 : 0) }); }
  else if (i.art === 'granate') {
    const p = chance(0, f.w.fern);
    for (const [c, r] of zl.liste) {
      let w = 0;
      for (const [x, y] of [[c, r], ...nachbarn(c, r)]) { const t = g.figurAuf(x, y); if (t) w += (t.team === f.team ? -1.5 : 1) * (Math.max(1, i.schaden - t.w.ruest) + (i.schaden - t.w.ruest >= t.leben ? 4 : 0)); }
      if (w * p > 3) out.push({ art: 'hilfs', ziel: [c, r], wert: w * p });
    }
  } else if (i.art === 'schnaps' && g.feinde(f).some(e => abstand(e.c, e.r, von[0], von[1]) <= 1)) out.push({ art: 'hilfs', wert: 0.8 });
  return out;
}

// Alle Pläne einer Figur: { wert, ziel: [c, r], aktion: {...} }
export function planen(g, f, { darfLaufen = true, darfAktion = true } = {}) {
  const wege = wegeVon(g, f, darfLaufen), plaene = [], nurAngriff = g.aktiv === f && g.zustand?.nurAngriff;
  for (const [key, w] of wege) {
    const [c, r] = key.split(',').map(Number), von = [c, r];
    const basis = lageWert(g, f, c, r) - loslösStrafe(g, f, w.weg) - w.kosten * 0.02;
    plaene.push({ wert: basis, feld: von, aktion: null });
    if (!darfAktion) continue;
    const gelaufen = w.weg.length - 1;
    for (const t of g.nahZiele(f, von)) plaene.push({ wert: basis + angriffsWert(g, f, t, 'nah', von, { sturm: gelaufen >= 2, wut: !wutSparen(f) }), feld: von, aktion: { art: 'nah', ziel: t } });
    for (const t of g.fernZiele(f, von)) plaene.push({ wert: basis + angriffsWert(g, f, t, 'fern', von), feld: von, aktion: { art: 'fern', ziel: t } });
    if (nurAngriff) continue;
    for (const p of faehigkeitPlaene(g, f, von)) plaene.push({ wert: basis + p.wert, feld: von, aktion: p });
    for (const p of hilfsPlaene(g, f, von)) plaene.push({ wert: basis + p.wert, feld: von, aktion: p });
    if (GELAENDE[g.feld(c, r).typ].deckung && !istNahkaempfer(f)) plaene.push({ wert: basis + 0.4, feld: von, aktion: { art: 'deckung' } });
  }
  // Rennen: doppelte Strecke, ersetzt aber den ganzen Zug. Lohnt sich, um weit nach vorn zu kommen oder ohne Hieb aus dem Nahkampf.
  if (darfAktion && darfLaufen && !nurAngriff) {
    let best = null;
    for (const [key, w] of g.wege(f, g.rennWeite(f))) {
      const [x, y] = key.split(',').map(Number);
      if (w.weg.length < 2) continue;
      const v = lageWert(g, f, x, y) - w.kosten * 0.02 - 0.3;
      if (!best || v > best.wert) best = { wert: v, feld: [f.c, f.r], aktion: { art: 'rennen', ziel: [x, y] } };
    }
    if (best) plaene.push(best);
  }
  plaene.sort((a, b) => b.wert - a.wert);
  return plaene[0];
}

// Einen ganzen Zug der KI ausführen (eine Figur aktivieren, laufen, handeln, beenden)
export function kiZug(g, team) {
  if (g.ende || g.amZug !== team || g.aktiv) return false;
  const frei = g.stehend(team).filter(f => !f.aktiviert);
  if (!frei.length) return false;
  let wahl = null;
  for (const f of frei) {
    const p = planen(g, f, { darfLaufen: !f.z.genietet, darfAktion: !f.z.verwirrt });
    const dringend = p.wert + (p.aktion && p.aktion.art !== 'rennen' && p.aktion.art !== 'deckung' ? 1.5 : 0);
    if (!wahl || dringend > wahl.d) wahl = { f, d: dringend };
  }
  const f = wahl.f;
  g.aktivieren(f);
  if (g.aktiv !== f) return true;
  // Talente können Aktion oder Laufen noch einmal freigeben (Vorkämpfer, Giftmischer, Klingenläufer): dann ein zweiter Schritt
  for (let schritt = 0; schritt < 3 && g.aktiv === f && !g.ende; schritt++) {
    g.zustand.nochmal = false;
    if (g.zustand.bewegt && g.zustand.aktion) break;
    const plan = planen(g, f, { darfLaufen: !g.zustand.bewegt, darfAktion: !g.zustand.aktion });
    if (!plan) break;
    if (plan.feld && (plan.feld[0] !== f.c || plan.feld[1] !== f.r)) g.bewegen(f, plan.feld[0], plan.feld[1]);
    if (g.aktiv === f && plan.aktion && !g.ende) {
      const a = plan.aktion, z = a.ziel;
      const lebt = t => t && (Array.isArray(t) || !t.nieder);
      if (a.art === 'nah' && lebt(z)) { g.zustand.wutSparen = wutSparen(f); g.angreifenNah(f, z); }
      else if (a.art === 'fern' && lebt(z)) g.angreifenFern(f, z);
      else if (a.art === 'faehigkeit') { g.zustand.wutSparen = wutSparen(f); g.faehigkeit(f, z, { fa: a.fid, feld: a.feld, gas: 'chlor' }); }
      else if (a.art === 'hilfs') g.hilfsmittel(f, z);
      else if (a.art === 'deckung') g.inDeckungGehen(f);
      else if (a.art === 'rennen' && z) g.bewegen(f, z[0], z[1], true);
    }
    if (g.aktiv !== f || !g.zustand?.nochmal) break;
  }
  if (g.aktiv === f) g.beenden(f);
  return true;
}
