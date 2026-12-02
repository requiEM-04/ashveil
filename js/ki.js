// Gegner-KI: Sucht für jede noch freie Figur den besten Zug (Ziel-Feld + Aktion) und spielt die stärkste Figur zuerst.
import { abstand, nachbarn, waffeFern, waffeNah, GELAENDE, chance, abschnitt } from './regeln.js?v=2.3.0';
import { AUSRUESTUNG } from './welt.js?v=2.3.0';

const k = (c, r) => c + ',' + r;
const WERT = { hauptmann: 3, mystiker: 2, schuetze: 1.5, klinge: 1.2, waechter: 1 };

function zielWert(ziel) { return WERT[ziel.rolle] || 1; }
// Erwarteter Nutzen eines Angriffs
function angriffsWert(g, f, ziel, art, von, opt = {}) {
  const v = g.vorschau(f, ziel, art, { ...opt, von });
  let w = v.chance * (v.schaden + (opt.zusatz || 0)) * (0.7 + 0.3 * zielWert(ziel));
  if (v.schaden >= ziel.leben) w += v.chance * (6 + 2 * zielWert(ziel));
  return w;
}
function istNahkaempfer(f) { return !waffeFern(f) || f.rolle === 'waechter' || f.rolle === 'klinge'; }

// Wie gut ist es, am Ende auf Feld (c, r) zu stehen?
function lageWert(g, f, c, r) {
  const feinde = g.feinde(f);
  if (!feinde.length) return 0;
  const feld = g.feld(c, r);
  let w = 0;
  const dmin = Math.min(...feinde.map(e => abstand(e.c, e.r, c, r)));
  if (istNahkaempfer(f)) w -= dmin * 0.55;
  else {
    const rw = waffeFern(f)?.rw || 4;
    w -= Math.max(0, dmin - rw) * 0.5;
    if (dmin <= 1) w -= 1.6;
    if (dmin >= 3) w += 0.4;
    if (GELAENDE[feld.typ].deckung) w += 1.0;
    if (GELAENDE[feld.typ].hoch) w += 1.2;
  }
  if (GELAENDE[feld.typ].deckung) w += 0.3;
  // Bedrohung durch Gegner, die hinkommen
  const bedroht = feinde.filter(e => abstand(e.c, e.r, c, r) <= e.w.bew + 1 && istNahkaempfer(e)).length;
  if (f.rolle === 'mystiker' || f.rolle === 'schuetze') w -= bedroht * 0.4;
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
  if (weg.length < 2) return 0;
  const neben = g.feinde(f).filter(e => abstand(e.c, e.r, f.c, f.r) === 1);
  return neben.filter(e => abstand(e.c, e.r, weg[weg.length - 1][0], weg[weg.length - 1][1]) > 1).length * 1.8;
}

function faehigkeitPlaene(g, f, von, felderMitWert) {
  const fa = f.def.faehigkeit, zl = g.faehigkeitZiele(f, von), out = [];
  const freunde = g.freunde(f), feinde = g.feinde(f);
  const inRadius = (liste, c, r, rad) => liste.filter(x => abstand(x.c, x.r, c, r) <= rad);
  const flaecheWert = (c, r, schaden, gas) => {
    let w = 0;
    for (const [x, y] of [[c, r], ...nachbarn(c, r)]) {
      const t = g.figurAuf(x, y); if (!t) continue;
      const betroffen = gas ? !t.w.gasimmun : true;
      if (!betroffen) continue;
      w += (t.team === f.team ? -1.4 : 1) * (schaden + (schaden >= t.leben ? 4 : 0));
    }
    return w;
  };
  switch (fa.art) {
    case 'befehl_fern': { const n = [f, ...freunde].filter(x => abstand(x.c, x.r, von[0], von[1]) <= 3 && waffeFern(x)).length; if (n >= 2) out.push({ wert: n * 1.3 }); break; }
    case 'befehl_marsch': if (g.runde <= 2) out.push({ wert: 2.5 + freunde.length * 0.4 }); break;
    case 'wall': if (feinde.some(e => abstand(e.c, e.r, von[0], von[1]) <= 2)) out.push({ wert: 2.2 }); break;
    case 'selbstheilung': if (f.max - f.leben >= 5) out.push({ wert: 4 }); break;
    case 'wirbel': { const n = inRadius(feinde, von[0], von[1], 1).length; if (n) out.push({ wert: n * 3 }); break; }
    case 'segen': { const ziele = [f, ...freunde].filter(x => abstand(x.c, x.r, von[0], von[1]) <= 2); const fehlt = ziele.reduce((s, x) => s + Math.min(3, x.max - x.leben), 0); if (ziele.length >= 2 || fehlt >= 4) out.push({ wert: fehlt * 0.6 + ziele.length * 0.8 }); break; }
    case 'bruellen': { const n = inRadius(feinde, von[0], von[1], 2).length; if (n >= 1) out.push({ wert: n * 1.6 }); break; }
    case 'gas_um': { const w = flaecheWert(von[0], von[1], 3, true) - (g.feinde(f).some(e => e.c === von[0] && e.r === von[1]) ? 3 : 0); if (w > 2) out.push({ wert: w }); break; }
    case 'naehen': for (const t of zl.liste) out.push({ ziel: t, wert: t.nieder ? 9 : Math.min(5, t.max - t.leben) * 0.8 }); break;
    case 'antreiben': for (const t of zl.liste) out.push({ ziel: t, wert: 3.5 + zielWert(t) }); break;
    case 'pfaenden': for (const t of zl.liste) if (t.faehigkeitFrei) out.push({ ziel: t, wert: 1.5 + zielWert(t) }); break;
    case 'saugen': for (const t of zl.liste) out.push({ ziel: t, wert: 4 + (t.leben <= (fa.wert || 4) ? 6 : 0) }); break;
    case 'flaeche_brand': for (const [c, r] of zl.liste) { const w = flaecheWert(c, r, 3, false); if (w > 2) out.push({ ziel: [c, r], wert: w + 1 }); } break;
    case 'gas_feld': for (const [c, r] of zl.liste) { const w = flaecheWert(c, r, 3, true); if (w > 2) out.push({ ziel: [c, r], wert: w }); } break;
    case 'mauer': break;
    case 'attacke': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', [t.c, t.r], { wuerfel: 1 }) + 0.5 }); break;
    case 'durchschlag': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', von, { ohneRuestung: true, schaden: fa.bonus || 0 }) + 0.3 }); break;
    case 'amputation': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', von, { schaden: 2 }) + 0.3 }); break;
    case 'hieb_plus': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', von, { wuerfel: 1, schaden: 1 }) + 0.2 }); break;
    case 'doppel': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', von) * 1.8 }); break;
    case 'blutung_hieb': case 'stoss': case 'stehlen': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'nah', von) + 1.2 }); break;
    case 'schuss_gezielt': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'fern', von, { wuerfel: 1, schaden: 2 }) + 0.3 }); break;
    case 'schuss_nah': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'fern', von, { wuerfel: 2 }) + 0.3 }); break;
    case 'nieten': for (const t of zl.liste) out.push({ ziel: t, wert: angriffsWert(g, f, t, 'fern', von) + 0.8 }); break;
    case 'flaeche_fern': for (const t of zl.liste) { let w = 0; for (const e of [t, ...feinde.filter(e => e !== t && abstand(e.c, e.r, t.c, t.r) === 1)]) w += angriffsWert(g, f, e, 'fern', von, { wuerfel: -1 }); out.push({ ziel: t, wert: w }); } break;
  }
  return out.map(p => ({ ...p, art: 'faehigkeit' }));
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
  const wege = wegeVon(g, f, darfLaufen), plaene = [];
  for (const [key, w] of wege) {
    const [c, r] = key.split(',').map(Number), von = [c, r];
    const basis = lageWert(g, f, c, r) - loslösStrafe(g, f, w.weg) - w.kosten * 0.02;
    plaene.push({ wert: basis, feld: von, aktion: null });
    if (!darfAktion) continue;
    const gelaufen = w.weg.length - 1;
    for (const t of g.nahZiele(f, von)) plaene.push({ wert: basis + angriffsWert(g, f, t, 'nah', von, { sturm: gelaufen >= 2 }), feld: von, aktion: { art: 'nah', ziel: t } });
    for (const t of g.fernZiele(f, von)) plaene.push({ wert: basis + angriffsWert(g, f, t, 'fern', von), feld: von, aktion: { art: 'fern', ziel: t } });
    if (f.faehigkeitFrei) for (const p of faehigkeitPlaene(g, f, von)) plaene.push({ wert: basis + p.wert, feld: von, aktion: p });
    for (const p of hilfsPlaene(g, f, von)) plaene.push({ wert: basis + p.wert, feld: von, aktion: p });
    if (GELAENDE[g.feld(c, r).typ].deckung && !istNahkaempfer(f)) plaene.push({ wert: basis + 0.4, feld: von, aktion: { art: 'deckung' } });
  }
  // Rennen: zweite Bewegung, wenn sonst nichts zu tun ist
  if (darfAktion && darfLaufen) {
    let best = null;
    // Nur die vielversprechendsten Felder als Zwischenhalt prüfen
    const kandidaten = [...wege].map(([key, w]) => { const [c, r] = key.split(',').map(Number); return [key, w, lageWert(g, f, c, r)]; }).sort((a, b) => b[2] - a[2]).slice(0, 4);
    for (const [key, w] of kandidaten) {
      const [c, r] = key.split(',').map(Number);
      const zweit = g.wege(f, g.bewegung(f), [c, r]);
      for (const [k2] of zweit) { const [x, y] = k2.split(',').map(Number); const v = lageWert(g, f, x, y) - loslösStrafe(g, f, w.weg) - 0.3; if (!best || v > best.wert) best = { wert: v, feld: [c, r], aktion: { art: 'rennen', ziel: [x, y] } }; }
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
  const plan = planen(g, f, { darfLaufen: !g.zustand.bewegt, darfAktion: !g.zustand.aktion });
  if (plan.feld && (plan.feld[0] !== f.c || plan.feld[1] !== f.r)) g.bewegen(f, plan.feld[0], plan.feld[1]);
  if (g.aktiv === f && plan.aktion && !g.ende) {
    const a = plan.aktion, z = a.ziel;
    const lebt = t => t && (Array.isArray(t) || !t.nieder);
    if (a.art === 'nah' && lebt(z)) g.angreifenNah(f, z);
    else if (a.art === 'fern' && lebt(z)) g.angreifenFern(f, z);
    else if (a.art === 'faehigkeit') g.faehigkeit(f, z, { gas: 'chlor' });
    else if (a.art === 'hilfs') g.hilfsmittel(f, z);
    else if (a.art === 'deckung') g.inDeckungGehen(f);
    else if (a.art === 'rennen' && z) g.bewegen(f, z[0], z[1], true);
  }
  if (g.aktiv === f) g.beenden(f);
  return true;
}
