// Spiellogik ohne Oberfläche: Zustand + Zeit/Aktion → neuer Zustand.
// Alles Zufällige läuft über z.zs, damit ein Lauf nach dem Laden genauso weitergeht.
import { NACHBARN, abstand, zufall } from './hex.js?v=0.1.0';
import { inselErzeugen, inselRadius, GELAENDE } from './welt.js?v=0.1.0';
import { effekte } from './meta.js?v=0.1.0';

export const SCHRITT = 0.25;
export const VERBRAUCH = 0.05; // Nahrung pro Person und Sekunde
export const PLAETZE = { huette: 4, herd: 2 };
export const BAUKOSTEN = { huette: { holz: 12 }, acker: { holz: 5 }, laterne: { holz: 4, stein: 6 } };

export const ZAUBER = {
  licht: { name: 'Licht', taste: '1', kosten: 20, schutz: 10, text: 'Lichtet Nebel am Rand. Auf freiem Land: schützt das Feld 90 s.' },
  heben: { name: 'Heben', taste: '2', kosten: 12, text: 'Hebt ein Feld an. Aus Wasser wird Moor, aus Moor Wiese, hohe Wiese wird Fels.' },
  senken: { name: 'Senken', taste: '3', kosten: 12, text: 'Senkt ein Feld ab. Fels und Wald werden Wiese, tiefe Wiese wird Moor, Moor wird Wasser.' },
  wald: { name: 'Wald', taste: '4', kosten: 15, text: 'Lässt auf freier Wiese Wald wachsen.' },
  regen: { name: 'Regen', taste: '5', kosten: 30, text: '40 s Regen: mehr Ernte, mehr Holz, Wald wächst schneller nach.' },
};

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
export function umkreis(z, i, n) {
  const f = z.felder[i], out = [];
  z.felder.forEach((g, j) => { if (abstand(f.q, f.r, g.q, g.r) <= n) out.push(j); });
  return out;
}
export function melden(z, text, art = 'info') {
  z.log.push({ n: ++z.logN, t: Math.round(z.t), text, art });
  if (z.log.length > 30) z.log.shift();
}
export const gelaendeName = (typ) => GELAENDE[typ]?.name || typ;

// ---------- Neuer Lauf ----------
export function neuerLauf(meta, seed = (Math.random() * 4294967296) >>> 0) {
  const eff = effekte(meta), stufe = meta.stufe || 1;
  const felder = inselErzeugen(seed, stufe, 2 + eff.sicht);
  const z = {
    v: 1, seed, zs: (seed ^ 0x9E3779B9) >>> 0, stufe, R: inselRadius(stufe), eff, t: 0, rest: 0,
    felder, leute: [], nid: 1,
    vorrat: { nahrung: 24, holz: 14, stein: 0 },
    kraft: 40, glaubeGesamt: 0,
    nebel: { naechste: stufe === 1 ? 170 : 130, warnung: null },
    regenBis: 0, ende: null, erbe: 0,
    timer: { jobs: 0, bauen: 2, wachsen: 0, hunger: 0, auszug: 0, platz: 0 },
    stats: { spitze: 0, gelichtet: 0, gebaut: 0, wellen: 0, gerettet: 0, zauber: 0 },
    log: [], logN: 0,
  };
  const heim = felder.findIndex(f => f.bau === 'huette');
  const herd = felder.findIndex(f => f.bau === 'herd');
  for (let k = 0; k < 3 + eff.leute; k++) z.leute.push(neuePerson(z, k < PLAETZE.huette ? heim : herd));
  z.stats.spitze = z.leute.length;
  melden(z, 'Deine Leute sind auf der Insel angekommen.');
  return z;
}
const neuePerson = (z, heim) => ({ id: z.nid++, heim, job: null, art: null, ph: zufall(z) });

// ---------- Abgeleitete Werte (jeden Schritt neu) ----------
export function info(z) {
  const F = z.felder;
  let cap = 0, herd = -1;
  const bauten = [], laternen = [];
  F.forEach((f, i) => {
    if (f.nebel) return;
    if (f.bau === 'huette') { cap += PLAETZE.huette; bauten.push(i); }
    else if (f.bau === 'herd') { cap += PLAETZE.herd; bauten.push(i); herd = i; }
    else if (f.bau === 'laterne') laternen.push(i);
  });
  // Reichweite: bis 2 Felder um Hütten und Herd
  const reich = new Set();
  for (const b of bauten) for (const j of umkreis(z, b, 2)) if (!F[j].nebel) reich.add(j);
  const plaetze = { nahrung: [], holz: [], stein: [] }, rate = new Map();
  for (const j of reich) {
    const f = F[j];
    if (f.bau) continue;
    let p = null;
    if (f.typ === 'wald' && f.holz >= 1) p = { art: 'holz', n: 2, rate: 0.13 };
    else if (f.typ === 'acker') p = { art: 'nahrung', n: 2, rate: 0.2 * (nachbarn(z, j).some(k => F[k].typ === 'wasser' && !F[k].nebel) ? 1.5 : 1) };
    else if (f.typ === 'wasser') p = { art: 'nahrung', n: 1, rate: 0.14 };
    else if (f.typ === 'fels') p = { art: 'stein', n: 2, rate: 0.065 };
    if (p) { plaetze[p.art].push({ i: j, n: p.n, rate: p.rate }); rate.set(j, p.rate); }
  }
  return { cap, herd, bauten, laternen, reich, plaetze, rate };
}

export function geschuetzt(z, I, i) {
  const f = z.felder[i];
  if (f.schutz > z.t) return true;
  if (I.herd >= 0 && abstandI(z, i, I.herd) <= 1) return true;
  return I.laternen.some(l => abstandI(z, i, l) <= z.eff.laterne);
}

// ---------- Ablauf ----------
export function schritt(z, sek) {
  if (z.ende) return z;
  z.rest += Math.min(sek, 5);
  while (z.rest >= SCHRITT) {
    z.rest -= SCHRITT;
    tick(z, SCHRITT);
    if (z.ende) break;
  }
  return z;
}

function tick(z, dt) {
  z.t += dt;
  const I = info(z);
  z.timer.jobs -= dt;
  if (z.timer.jobs <= 0) { z.timer.jobs = 2; jobsVerteilen(z, I); }
  produktion(z, I, dt);
  versorgung(z, I, dt);
  z.timer.bauen -= dt;
  if (z.timer.bauen <= 0) { z.timer.bauen = 3; bauen(z, I); }
  nebel(z, I);
  if (!z.leute.length) { beenden(z, 'verloren'); melden(z, 'Niemand ist mehr auf der Insel. Der Nebel schließt sich.', 'schlecht'); }
}

function jobsVerteilen(z, I) {
  const P = z.leute, F = z.felder, pop = P.length;
  if (!pop) return;
  const summe = l => l.reduce((s, p) => s + p.n, 0);
  const nS = summe(I.plaetze.nahrung), hS = summe(I.plaetze.holz), sS = summe(I.plaetze.stein);
  const schnitt = nS ? I.plaetze.nahrung.reduce((s, p) => s + p.rate * p.n, 0) / nS * z.eff.ernte : 0.2;
  const faktor = z.vorrat.nahrung < 20 ? 1.7 : z.vorrat.nahrung > 150 ? 0.8 : 1.25;
  const wN = Math.min(nS, pop, Math.ceil(pop * VERBRAUCH * faktor / schnitt));
  const rest = pop - wN;
  // Stein nur so viel, wie fürs Leuchtfeuer und ein paar Laternen gebraucht wird
  const steinFehlt = z.vorrat.stein < leuchtfeuerBedarf(z).stein + 12;
  let wS = Math.min(sS, rest >= 2 ? Math.max(1, Math.floor(rest / 3)) : 0);
  const wH = Math.min(hS, rest - wS);
  if (steinFehlt && wH < rest - wS) wS = Math.min(sS, rest - wH);
  if (!steinFehlt) wS = Math.min(wS, 1);
  const soll = { nahrung: wN, holz: wH, stein: wS }, ist = { nahrung: 0, holz: 0, stein: 0 };
  const frei = new Map();
  for (const art of ['nahrung', 'holz', 'stein']) for (const p of I.plaetze[art]) frei.set(p.i, { art, n: p.n });
  // Wer seinen Platz behalten kann, behält ihn
  for (const p of P) {
    const s = p.job != null ? frei.get(p.job) : null;
    if (s && s.art === p.art && s.n > 0 && ist[p.art] < soll[p.art]) { s.n--; ist[p.art]++; }
    else { p.job = null; p.art = null; }
  }
  // Die übrigen gehen zum nächsten freien Platz
  for (const art of ['nahrung', 'holz', 'stein']) {
    for (const p of P) {
      if (ist[art] >= soll[art]) break;
      if (p.art) continue;
      const heim = p.heim ?? I.herd;
      let best = -1, bd = 1e9;
      for (const [i, s] of frei) {
        if (s.art !== art || s.n <= 0) continue;
        const d = heim >= 0 ? abstandI(z, i, heim) : 0;
        if (d < bd) { bd = d; best = i; }
      }
      if (best < 0) break;
      frei.get(best).n--;
      p.job = best; p.art = art; ist[art]++;
    }
  }
  void F;
}

function produktion(z, I, dt) {
  const F = z.felder, regen = z.t < z.regenBis ? 1.5 : 1;
  for (const p of z.leute) {
    if (p.job == null) continue;
    const f = F[p.job], r = I.rate.get(p.job);
    if (r == null) { p.job = null; p.art = null; continue; }
    if (p.art === 'holz') {
      const m = Math.min(f.holz, r * regen * dt);
      f.holz -= m; z.vorrat.holz += m;
      if (f.holz < 0.5) { f.typ = 'wiese'; f.holz = 0; f.form = z.t; p.job = null; p.art = null; }
    } else if (p.art === 'nahrung') z.vorrat.nahrung += r * z.eff.ernte * regen * dt;
    else if (p.art === 'stein') z.vorrat.stein += r * dt;
  }
  // Angebrochener Wald wächst langsam nach
  for (const f of F) if (f.typ === 'wald' && !f.nebel && f.holz < 46) f.holz = Math.min(46, f.holz + 0.02 * (regen > 1 ? 3 : 1) * dt);
}

function belegung(z) {
  const b = new Map();
  for (const p of z.leute) if (p.heim != null) b.set(p.heim, (b.get(p.heim) || 0) + 1);
  return b;
}
function freiesHeim(z, I) {
  const b = belegung(z);
  for (const i of I.bauten) if ((b.get(i) || 0) < PLAETZE[z.felder[i].bau]) return i;
  return null;
}
function wegziehen(z, text) {
  let k = z.leute.findIndex(p => p.heim == null);
  if (k < 0) k = z.leute.length - 1;
  z.leute.splice(k, 1);
  melden(z, text, 'schlecht');
}

function versorgung(z, I, dt) {
  const F = z.felder, pop = z.leute.length;
  // Obdachlose ziehen in freie Plätze
  if (z.leute.some(p => p.heim == null || !F[p.heim]?.bau || F[p.heim].nebel)) {
    for (const p of z.leute) if (p.heim == null || !F[p.heim]?.bau || F[p.heim].nebel) p.heim = freiesHeim(z, I);
  }
  z.vorrat.nahrung -= pop * VERBRAUCH * dt;
  const hungrig = z.vorrat.nahrung <= 0;
  if (hungrig) {
    z.vorrat.nahrung = 0;
    z.timer.hunger += dt;
    if (z.timer.hunger >= 14) { z.timer.hunger = 0; wegziehen(z, 'Hunger: Jemand hat die Insel verlassen.'); }
  } else z.timer.hunger = 0;
  // Glaube wird zu Kraft. Wer gerade nichts zu tun hat, betet mehr; wer hoch wohnt, fühlt sich dir näher.
  let g = 0;
  for (const p of z.leute) {
    let x = p.art ? 0.065 : 0.17;
    if (p.heim != null && F[p.heim].h >= 2) x *= 1.3;
    g += x;
  }
  if (hungrig) g *= 0.3;
  g *= z.eff.glaube * dt;
  z.glaubeGesamt += g;
  z.kraft = Math.min(z.eff.kraftMax, z.kraft + g);
  // Zuzug, wenn Platz und Essen da sind
  if (pop < I.cap && z.vorrat.nahrung >= 8 + pop) {
    z.timer.wachsen += dt;
    if (z.timer.wachsen >= 20) {
      z.timer.wachsen = 0;
      z.vorrat.nahrung -= 6;
      z.leute.push(neuePerson(z, freiesHeim(z, I)));
      z.stats.spitze = Math.max(z.stats.spitze, z.leute.length);
      melden(z, 'Jemand Neues ist angekommen.', 'leise');
    }
  } else z.timer.wachsen = Math.max(0, z.timer.wachsen - dt * 0.5);
  // Zu wenig Platz: nach und nach zieht jemand fort
  if (pop > I.cap) {
    z.timer.auszug += dt;
    if (z.timer.auszug >= 8) { z.timer.auszug = 0; wegziehen(z, 'Kein Platz: Jemand ist fortgezogen.'); }
  } else z.timer.auszug = 0;
}

function bauen(z, I) {
  const F = z.felder, v = z.vorrat, pop = z.leute.length;
  const frei = i => !F[i].nebel && !F[i].bau;
  const hutten = I.bauten.filter(i => F[i].bau === 'huette').length;
  const laterneMoeglich = v.stein >= BAUKOSTEN.laterne.stein && v.holz >= BAUKOSTEN.laterne.holz && I.laternen.length < Math.ceil(hutten / 2);
  // Droht Nebel, kommt die Laterne zuerst
  if (z.nebel.warnung && laterneMoeglich && laterneBauen(z, I)) return;
  // 1) Hütte, wenn es eng wird
  if (I.cap - pop <= 1 && v.holz >= BAUKOSTEN.huette.holz) {
    const nah = new Set();
    for (const b of I.bauten) for (const n of nachbarn(z, b)) nah.add(n);
    let best = -1, bs = -1e9;
    for (const i of I.reich) {
      const f = F[i];
      if (!frei(i) || f.typ !== 'wiese') continue;
      let s = f.h * 1.5 + zufall(z) * 0.5 + (nah.has(i) ? 3 : 0);
      for (const n of nachbarn(z, i)) {
        const g = F[n];
        if (g.nebel) s -= 2; else if (g.typ === 'acker' || g.typ === 'wasser') s += 0.7; else if (g.bau === 'huette') s += 0.4;
      }
      if (s > bs) { bs = s; best = i; }
    }
    if (best >= 0) {
      Object.assign(F[best], { bau: 'huette', baut: z.t });
      v.holz -= BAUKOSTEN.huette.holz; z.stats.gebaut++;
      melden(z, 'Deine Leute haben eine Hütte gebaut.');
      return;
    }
    if (z.t >= z.timer.platz) { z.timer.platz = z.t + 60; melden(z, 'Für neue Hütten fehlt freie Wiese am Dorf. Senke Wald oder Fels ab, oder hebe Moor an.', 'warnung'); }
  }
  // 2) Acker, wenn alle Nahrungsplätze besetzt sind und der Vorrat nicht wächst
  const nS = I.plaetze.nahrung.reduce((s, p) => s + p.n, 0);
  const nA = z.leute.filter(p => p.art === 'nahrung').length;
  if (nA >= nS && z.vorrat.nahrung < 40 + pop * 3 && v.holz >= BAUKOSTEN.acker.holz) {
    let best = -1, bs = -1e9;
    for (const i of I.reich) {
      const f = F[i];
      if (!frei(i) || f.typ !== 'wiese') continue;
      let s = -f.h * 0.4 + zufall(z) * 0.3;
      for (const n of nachbarn(z, i)) { const g = F[n]; if (g.nebel) s -= 1.5; else if (g.typ === 'wasser') s += 2; else if (g.bau) s += 0.6; else if (g.typ === 'acker') s += 0.4; }
      if (s > bs) { bs = s; best = i; }
    }
    if (best >= 0) {
      Object.assign(F[best], { typ: 'acker', baut: z.t });
      v.holz -= BAUKOSTEN.acker.holz; z.stats.gebaut++;
      melden(z, 'Ein neuer Acker ist angelegt.', 'leise');
      return;
    }
  }
  // 3) Laterne an der Nebelgrenze
  if (laterneMoeglich) laterneBauen(z, I);
}

function laterneBauen(z, I) {
  const F = z.felder;
  let best = -1, bs = 0;
  for (const i of I.reich) {
    const f = F[i];
    if (f.nebel || f.bau || f.typ !== 'wiese') continue;
    if (!nachbarn(z, i).some(n => F[n].nebel)) continue;
    let s = 0;
    for (const j of umkreis(z, i, z.eff.laterne)) {
      if (F[j].nebel || geschuetzt(z, I, j)) continue;
      s += F[j].bau === 'huette' ? 3 : 1;
      if (z.nebel.warnung?.ziele.includes(j)) s += 4;
    }
    if (s > bs) { bs = s; best = i; }
  }
  if (best < 0) return false;
  Object.assign(F[best], { bau: 'laterne', baut: z.t });
  z.vorrat.holz -= BAUKOSTEN.laterne.holz; z.vorrat.stein -= BAUKOSTEN.laterne.stein; z.stats.gebaut++;
  melden(z, 'Deine Leute haben eine Laterne aufgestellt.');
  return true;
}

function nebel(z, I) {
  const N = z.nebel, F = z.felder;
  if (!N.warnung && z.t >= N.naechste - 12) {
    const anzahl = Math.min(5, 1 + Math.floor(z.t / 240) + Math.floor((z.stufe - 1) / 2));
    const kand = [];
    F.forEach((f, i) => { if (!f.nebel && f.bau !== 'herd' && nachbarn(z, i).some(n => F[n].nebel) && !geschuetzt(z, I, i)) kand.push(i); });
    if (!kand.length) { N.naechste = z.t + 40; return; }
    const ziele = [];
    while (ziele.length < anzahl && kand.length) ziele.push(kand.splice(Math.floor(zufall(z) * kand.length), 1)[0]);
    N.warnung = { bis: N.naechste, ziele };
    melden(z, 'Der Nebel zieht auf!', 'warnung');
  }
  if (N.warnung && z.t >= N.warnung.bis) {
    let weg = 0;
    for (const i of N.warnung.ziele) {
      if (F[i].nebel) continue;
      if (geschuetzt(z, I, i)) { z.stats.gerettet++; continue; }
      vernebeln(z, i); weg++;
    }
    z.stats.wellen++;
    melden(z, weg ? `Der Nebel hat ${weg === 1 ? 'ein Feld' : weg + ' Felder'} verschluckt.` : 'Der Nebel ist an deinem Licht abgeprallt.', weg ? 'schlecht' : 'gut');
    N.warnung = null;
    N.naechste = z.t + Math.max(48, 100 - 6 * (z.stufe - 1)) + zufall(z) * 20;
  }
}

function vernebeln(z, i) {
  const f = z.felder[i];
  if (f.bau === 'huette') melden(z, 'Eine Hütte ist im Nebel verschwunden.', 'schlecht');
  f.nebel = true; f.bau = null; f.schutz = 0;
  for (const p of z.leute) {
    if (p.heim === i) p.heim = null;
    if (p.job === i) { p.job = null; p.art = null; }
  }
}

// ---------- Zauber ----------
export function naechstesGelaende(f, d) {
  const { typ, h } = f;
  if (d > 0) {
    if (typ === 'wasser') return { typ: 'moor', h: 0 };
    if (typ === 'moor') return { typ: 'wiese', h: 0 };
    if (h >= 3) return null;
    if (typ === 'wiese' && h === 2 && !f.bau) return { typ: 'fels', h: 3 };
    return { typ, h: h + 1 };
  }
  if (typ === 'wasser') return null;
  if (typ === 'moor') return { typ: 'wasser', h: 0 };
  if (h > 0) return { typ: typ === 'fels' || typ === 'wald' ? 'wiese' : typ, h: h - 1 };
  return { typ: 'moor', h: 0 };
}
const benennen = g => gelaendeName(g.typ) + (g.typ !== 'wasser' && g.typ !== 'moor' ? ` (Höhe ${g.h})` : '');

function mitKosten(z, basis, text) {
  const k = Math.round(basis * z.eff.guenstig);
  return z.kraft >= k ? { ok: true, kosten: k, text } : { ok: false, kosten: k, text, grund: `Dafür fehlt dir Kraft (${k}).` };
}

export function zauberPruefen(z, art, i) {
  const Z = ZAUBER[art];
  if (!Z) return { ok: false, grund: '' };
  if (z.ende) return { ok: false, grund: 'Diese Insel ist vorbei.' };
  if (art === 'regen') {
    if (!z.eff.regen) return { ok: false, grund: 'Schalte Regenruf im Ahnenhain frei.' };
    if (z.t < z.regenBis) return { ok: false, grund: 'Es regnet schon.' };
    return mitKosten(z, Z.kosten, 'Regen für 40 s');
  }
  const f = z.felder[i];
  if (!f) return { ok: false, grund: '' };
  if (art === 'licht') {
    if (f.nebel) {
      if (!nachbarn(z, i).some(n => !z.felder[n].nebel)) return { ok: false, grund: 'Nur Nebel am Rand lässt sich lichten.' };
      return mitKosten(z, Z.kosten, 'Nebel lichten');
    }
    if (f.schutz > z.t + 30) return { ok: false, grund: 'Das Feld ist schon geschützt.' };
    return mitKosten(z, Z.schutz, 'Feld 90 s vor Nebel schützen');
  }
  if (f.nebel) return { ok: false, grund: 'Im Nebel wirkt nur Licht.' };
  if (f.bau === 'herd') return { ok: false, grund: 'Am Herd änderst du nichts.' };
  if (art === 'heben' || art === 'senken') {
    const n = naechstesGelaende(f, art === 'heben' ? 1 : -1);
    if (!n) return { ok: false, grund: art === 'heben' ? 'Höher geht es nicht.' : 'Tiefer geht es nicht.' };
    if (f.bau && (n.typ === 'moor' || n.typ === 'wasser')) return { ok: false, grund: 'Dann stünde das Gebäude im Wasser.' };
    return mitKosten(z, Z.kosten, benennen(f) + ' → ' + benennen(n));
  }
  if (art === 'wald') {
    if (f.typ !== 'wiese' || f.bau) return { ok: false, grund: 'Wald wächst nur auf freier Wiese.' };
    return mitKosten(z, Z.kosten, 'Wiese → Wald');
  }
  return { ok: false, grund: '' };
}

export function zaubern(z, art, i) {
  const p = zauberPruefen(z, art, i);
  if (!p.ok) return p;
  z.kraft -= p.kosten;
  z.stats.zauber++;
  const f = z.felder[i];
  if (art === 'licht') {
    if (f.nebel) { f.nebel = false; f.licht = z.t; z.stats.gelichtet++; } else f.schutz = z.t + 90;
  } else if (art === 'heben' || art === 'senken') {
    const n = naechstesGelaende(f, art === 'heben' ? 1 : -1);
    if (f.typ === 'wald' && n.typ !== 'wald') f.holz = 0;
    Object.assign(f, n, { form: z.t });
  } else if (art === 'wald') {
    Object.assign(f, { typ: 'wald', holz: 30, form: z.t });
  } else if (art === 'regen') {
    z.regenBis = z.t + 40;
    melden(z, 'Es regnet.', 'gut');
  }
  return p;
}

// ---------- Ziel und Ende ----------
export const leuchtfeuerBedarf = z => ({ holz: 160 + 40 * (z.stufe - 1), stein: 80 + 20 * (z.stufe - 1), leute: 20 + 3 * (z.stufe - 1) });
export function leuchtfeuerBereit(z) {
  const b = leuchtfeuerBedarf(z);
  return !z.ende && z.vorrat.holz >= b.holz && z.vorrat.stein >= b.stein && z.leute.length >= b.leute;
}
export function erbeVon(z) {
  const s = z.stats;
  let e = s.spitze * 0.4 + s.gelichtet * 0.25 + s.gerettet;
  if (z.ende === 'sieg') e += 8 + 4 * z.stufe; else e *= 0.5;
  return Math.max(1, Math.round(e));
}
function beenden(z, art) { z.ende = art; z.erbe = erbeVon(z); }

// Eine Aktion des Spielers. Gibt { ok, grund?, kosten? } zurück.
export function anwenden(z, a) {
  if (a.art === 'zauber') return zaubern(z, a.zauber, a.feld);
  if (a.art === 'leuchtfeuer') {
    if (!leuchtfeuerBereit(z)) return { ok: false, grund: 'Noch nicht genug beisammen.' };
    const b = leuchtfeuerBedarf(z);
    z.vorrat.holz -= b.holz; z.vorrat.stein -= b.stein;
    for (const f of z.felder) f.nebel = false;
    beenden(z, 'sieg');
    melden(z, 'Das Leuchtfeuer brennt. Die Insel ist gerettet!', 'gut');
    return { ok: true };
  }
  if (a.art === 'aufgeben') { if (!z.ende) beenden(z, 'aufgegeben'); return { ok: true }; }
  return { ok: false, grund: 'Unbekannte Aktion' };
}
