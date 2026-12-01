// Die Schlacht: läuft von allein in festen Schritten von 0,05 s, mit festem Zufall (gleiche Aufstellung, gleicher Ausgang).
// Das Feld hat 7 Spalten und 8 Reihen; Team a (du) steht unten in den Reihen 4–7, Team b oben in 0–3.
import { KAEMPFER, ANFUEHRER, RELIKTE, BONI } from './daten.js?v=1.0.0';
import { zufallVon } from './hex.js?v=1.0.0';

export const SPALTEN = 7, REIHEN = 8;
export const STERN_F = [0, 1, 1.8, 3.2];
const FAEHIG_F = [0, 1, 1.7, 2.9];
const DT = 0.05;

export const defVon = id => KAEMPFER[id] || ANFUEHRER[id];
const wuerfel = (c, r) => { const x = c - (r - (r & 1)) / 2; return [x, r, -x - r]; };
export function abstand(a, b) {
  const [ax, ay, az] = wuerfel(a.c, a.r), [bx, by, bz] = wuerfel(b.c, b.r);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by), Math.abs(az - bz));
}
const NB_G = [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]];
const NB_U = [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]];
export function nachbarn(c, r) {
  return (r & 1 ? NB_U : NB_G).map(([dc, dr]) => ({ c: c + dc, r: r + dr })).filter(p => p.c >= 0 && p.c < SPALTEN && p.r >= 0 && p.r < REIHEN);
}

// Welche Boni sind aktiv? Zählt verschiedene Kämpfer (gleiche zählen einmal).
export function boniVon(einheiten) {
  const ids = new Set(einheiten.map(e => e.id)), n = {};
  for (const id of ids) { const d = defVon(id); if (!d) continue; n[d.bande] = (n[d.bande] || 0) + 1; n[d.klasse] = (n[d.klasse] || 0) + 1; }
  const stufe = {};
  for (const [k, b] of Object.entries(BONI)) { let s = 0; b.stufen.forEach((v, i) => { if ((n[k] || 0) >= v) s = i + 1; }); stufe[k] = s; }
  return { anzahl: n, stufe };
}

// Werte eines Kämpfers für den Kampf (ohne Boni der Bande)
export function werte(e) {
  const d = defVon(e.id), s = e.stern || 1, f = STERN_F[s];
  const w = { leben: Math.round(d.leben * f), angriff: Math.round(d.angriff * f), tempo: d.tempo, reichweite: d.reichweite, ruestung: d.ruestung, mana: d.mana, faehig: Math.round(d.f.wert * (d.f.art === 'raserei' || d.f.art === 'bollwerk' ? 1 + (s - 1) * 0.4 : FAEHIG_F[s])) };
  for (const it of e.items || []) { const r = RELIKTE[it]; if (!r) continue; w.leben += r.leben || 0; w.angriff += r.angriff || 0; w.ruestung += r.ruestung || 0; w.reichweite += r.reichweite || 0; }
  return w;
}

export class Kampf {
  // teamA/teamB: [{ id, stern, c, r, items }], opt: { gabeA, gabeB, staerkeB }
  constructor(teamA, teamB, seed, opt = {}) {
    this.rnd = zufallVon(seed >>> 0);
    this.zeit = 0; this.ende = false; this.sieger = null; this.ereignisse = []; this.geschosse = []; this.beute = 0;
    this.einheiten = [];
    const anlegen = (liste, team) => {
      const boni = boniVon(liste), st = boni.stufe;
      for (const e of liste) {
        const d = defVon(e.id); if (!d) continue;
        const w = werte(e), u = {
          n: this.einheiten.length, team, id: e.id, def: d, stern: e.stern || 1, c: e.c, r: e.r, vc: e.c, vr: e.r, bt: 1, bd: 0.4, sprung: false,
          max: w.leben, hp: w.leben, angriff: w.angriff, tempo: w.tempo, reich: w.reichweite, ruestung: w.ruestung, maxMana: w.mana, mana: 0, wert: w.faehig,
          cd: 0.3 + this.rnd() * 0.3, stun: 0, schild: 0, dots: [], ausweichen: 0, krit: 0, kritF: 1.5, raub: 0, dornen: 0, brandF: 0, giftF: 0, fokus: 0, schadenF: 1, tot: false, schaden: 0, ziel: -1, wirkt: 0, items: e.items || [],
        };
        // Relikte
        for (const it of u.items) { const r = RELIKTE[it]; if (!r) continue; u.tempo *= 1 + (r.tempo || 0); u.mana += r.startMana || 0; u.raub += r.raub || 0; u.dornen += r.dornen || 0; u.brandF += r.brand || 0; u.ausweichen += r.ausweichen || 0; u.fokus += r.fokus || 0; }
        // Boni der Banden und Klassen
        const b = d.bande, k = d.klasse;
        if (st.eisen >= 1 && b === 'eisen') u.ruestung += st.eisen >= 3 ? 90 : st.eisen >= 2 ? 50 : 25;
        if (st.eisen >= 2 && b === 'eisen') u.dornen += 0.15;
        if (st.eisen >= 3 && b !== 'eisen') u.ruestung += 30;
        if (st.asche >= 1 && b === 'asche') { u.brandF += st.asche >= 2 ? 0.4 : 0.2; if (st.asche >= 2) u.raub += 0.1; }
        if (st.moor >= 1 && b === 'moor') { u.ausweichen += [0, 0.15, 0.3, 0.45][st.moor]; if (st.moor >= 2) u.giftF += 0.15; }
        if (st.moor >= 3 && b !== 'moor') u.ausweichen += 0.15;
        if (st.salz >= 1 && b === 'salz') { u.krit += [0, 0.2, 0.35, 0.5][st.salz]; if (st.salz >= 3) u.kritF = 2; }
        if (st.waechter >= 1 && k === 'waechter') { u.max += st.waechter >= 2 ? 500 : 250; }
        if (st.waechter >= 2 && k !== 'waechter') u.max += 150;
        if (st.klinge >= 1 && k === 'klinge') { u.tempo *= st.klinge >= 2 ? 1.4 : 1.2; if (st.klinge >= 2) u.raub += 0.15; }
        if (st.schuetze >= 1 && k === 'schuetze') { u.schadenF *= st.schuetze >= 2 ? 1.4 : 1.2; if (st.schuetze >= 2) u.reich += 1; }
        if (st.mystiker >= 1 && k === 'mystiker') u.mana += 30;
        if (st.mystiker >= 2) { u.mana += 20; if (k === 'mystiker') u.fokus += 0.4; }
        // Gabe des Anführers
        const gabe = team === 'a' ? opt.gabeA : opt.gabeB;
        if (gabe === 'ruestung') u.ruestung += 15;
        if (gabe === 'tempo') u.tempo *= 1.1;
        if (gabe === 'mana') u.mana += 15;
        if (gabe === 'ausweichen') u.ausweichen += 0.08;
        // Stärke der Gegner (Härte und Feldzugsfortschritt)
        if (team === 'b' && opt.staerkeB) { u.max = Math.round(u.max * opt.staerkeB); u.angriff = Math.round(u.angriff * opt.staerkeB); u.wert = Math.round(u.wert * (0.5 + opt.staerkeB / 2)); }
        u.hp = u.max; u.ausweichen = Math.min(0.6, u.ausweichen); u.mana = Math.min(u.mana, u.maxMana - 1);
        this.einheiten.push(u);
      }
      this['boni' + team] = boni;
    };
    anlegen(teamA, 'a'); anlegen(teamB, 'b');
    this.brandBonus = { a: this.bonia?.stufe.asche >= 3, b: this.bonib?.stufe.asche >= 3 };
    // Kriegstrommel: Verbündete daneben schneller
    for (const u of this.einheiten) if (u.items.includes('trommel')) for (const v of this.einheiten) if (v !== u && v.team === u.team && abstand(u, v) === 1) v.tempo *= 1.1;
    this.belegt = new Map();
    for (const u of this.einheiten) this.belegt.set(u.c + ',' + u.r, u.n);
    if (!this.einheiten.some(u => u.team === 'a') || !this.einheiten.some(u => u.team === 'b')) { this.ende = true; this.sieger = this.einheiten.some(u => u.team === 'a') ? 'a' : 'b'; }
  }

  lebend(team) { return this.einheiten.filter(u => !u.tot && (!team || u.team === team)); }
  feinde(u) { return this.einheiten.filter(v => !v.tot && v.team !== u.team); }
  freunde(u) { return this.einheiten.filter(v => !v.tot && v.team === u.team); }
  frei(c, r) { return c >= 0 && c < SPALTEN && r >= 0 && r < REIHEN && !this.belegt.has(c + ',' + r); }
  e(x) { this.ereignisse.push({ ...x, t: this.zeit }); }

  naechster(u) {
    let best = null, bd = Infinity;
    for (const v of this.feinde(u)) { const d = abstand(u, v); if (d < bd || (d === bd && v.n < best.n)) { bd = d; best = v; } }
    return best;
  }
  // Breitensuche über freie Felder zu einem Feld in Reichweite des Ziels
  schrittZu(u, z) {
    const start = u.c + ',' + u.r, vor = new Map([[start, null]]), schlange = [{ c: u.c, r: u.r }];
    while (schlange.length) {
      const p = schlange.shift();
      if (abstand(p, z) <= u.reich && (p.c !== u.c || p.r !== u.r)) {
        let k = p.c + ',' + p.r, prev = vor.get(k);
        while (prev && prev !== start) { k = prev; prev = vor.get(k); }
        const [c, r] = k.split(',').map(Number);
        return { c, r };
      }
      if (vor.size > 60) break;
      for (const nb of nachbarn(p.c, p.r)) { const k = nb.c + ',' + nb.r; if (!vor.has(k) && this.frei(nb.c, nb.r)) { vor.set(k, p.c + ',' + p.r); schlange.push(nb); } }
    }
    // nichts gefunden: wenigstens näher heran
    let best = null, bd = abstand(u, z);
    for (const nb of nachbarn(u.c, u.r)) if (this.frei(nb.c, nb.r) && abstand(nb, z) < bd) { bd = abstand(nb, z); best = nb; }
    return best;
  }
  bewegen(u, p, dauer = 0.42, sprung = false) {
    this.belegt.delete(u.c + ',' + u.r);
    u.vc = u.c; u.vr = u.r; u.c = p.c; u.r = p.r; u.bt = 0; u.bd = dauer; u.sprung = sprung;
    this.belegt.set(u.c + ',' + u.r, u.n);
  }

  faktorZeit() { return this.zeit > 40 ? 2.5 : this.zeit > 30 ? 1.5 : 1; }

  // Schaden anrichten; phys: normaler Angriff (Rüstung, Ausweichen, Kritisch)
  schaden(von, an, wert, { phys = false, art = 'schlag', keinMana = false } = {}) {
    if (an.tot) return 0;
    let dmg = wert * this.faktorZeit(), krit = false;
    if (phys) {
      if (this.rnd() < an.ausweichen) { this.e({ art: 'ausweichen', an: an.n }); return 0; }
      if (von && this.rnd() < von.krit) { dmg *= von.kritF; krit = true; }
      dmg *= (von?.schadenF || 1) * 100 / (100 + Math.max(0, an.ruestung));
    } else dmg *= 100 / (100 + Math.max(0, an.ruestung) * 0.5);
    if (von && this.brandBonus[von.team] && an.dots.some(d => d.art === 'brand')) dmg *= 1.25;
    dmg = Math.max(1, Math.round(dmg));
    let rest = dmg;
    if (an.schild > 0) { const s = Math.min(an.schild, rest); an.schild -= s; rest -= s; }
    an.hp -= rest;
    if (von) { von.schaden += dmg; }
    if (!keinMana) an.mana = Math.min(an.maxMana, an.mana + Math.min(12, dmg / 35));
    this.e({ art: 'treffer', an: an.n, wert: dmg, krit, typ: art });
    if (von && phys) {
      if (von.raub) this.heilen(von, dmg * von.raub, false);
      if (von.dornen === 0 && an.dornen > 0 && von.reich <= 1 && !von.tot) this.schaden(an, von, dmg * an.dornen, { art: 'dornen', keinMana: true });
      if (von.brandF) this.dot(an, 'brand', dmg * von.brandF, von);
      if (von.giftF) this.dot(an, 'gift', dmg * von.giftF, von);
    }
    if (an.hp <= 0) this.sterben(an, von);
    return dmg;
  }
  heilen(u, wert, zeigen = true) {
    if (u.tot) return;
    const h = Math.min(u.max - u.hp, Math.round(wert));
    if (h <= 0) return;
    u.hp += h;
    if (zeigen || h > 30) this.e({ art: 'heilung', an: u.n, wert: h });
  }
  dot(u, art, gesamt, von) { if (u.tot || gesamt < 1) return; u.dots.push({ art, dps: gesamt / 3, t: 3, von: von?.n ?? -1, acc: 0 }); }
  sterben(u, von) {
    u.tot = true; u.hp = 0;
    this.belegt.delete(u.c + ',' + u.r);
    this.e({ art: 'tod', an: u.n });
    if (von?.team === 'a' && von.def.f.art === 'beute' && von.wirkt > this.zeit) this.beute++;
  }

  zaubern(u, ziel) {
    const f = u.def.f, w = u.wert * (1 + u.fokus);
    u.mana = 0;
    this.e({ art: 'zauber', von: u.n, f: f.art, an: ziel?.n ?? -1 });
    const nahe = (p, rad, team) => this.einheiten.filter(v => !v.tot && v.team === team && abstand(p, v) <= rad);
    const gegner = u.team === 'a' ? 'b' : 'a';
    switch (f.art) {
      case 'schild': u.schild += w; break;
      case 'schildreihe': for (const v of nahe(u, 1, u.team)) v.schild += w; break;
      case 'hieb': if (ziel) this.geschoss(u, ziel, w, 'magie', u.reich > 1 ? 'bolzen' : 'hieb'); break;
      case 'betaeuben': if (ziel) { this.schaden(u, ziel, w, { art: 'magie' }); ziel.stun = Math.max(ziel.stun, f.dauer || 1.5); } break;
      case 'erdstoss': for (const v of nahe(u, 1, gegner)) { this.schaden(u, v, w, { art: 'magie' }); v.stun = Math.max(v.stun, f.dauer || 2); } break;
      case 'wirbel': for (const v of nahe(u, 1, gegner)) this.schaden(u, v, w, { art: 'magie' }); break;
      case 'flaeche': if (ziel) for (const v of nahe(ziel, f.gross ? 2 : 1, gegner)) { this.schaden(u, v, w, { art: 'magie' }); if (f.brennt) this.dot(v, 'brand', w * 0.4, u); } break;
      case 'kette': { let z = ziel; const getroffen = new Set(); for (let i = 0; i < (f.ziele || 3) && z; i++) { getroffen.add(z.n); this.geschoss(u, z, w, 'magie', 'funke', i * 0.12, f.brennt); let best = null, bd = 99; for (const v of this.feinde(u)) if (!getroffen.has(v.n) && abstand(z, v) < bd) { bd = abstand(z, v); best = v; } z = best; } break; }
      case 'brand': if (ziel) this.dot(ziel, 'brand', w, u); break;
      case 'gift': if (ziel) { this.e({ art: 'wolke', c: ziel.c, r: ziel.r }); for (const v of nahe(ziel, 1, gegner)) this.dot(v, 'gift', w, u); } break;
      case 'heilen': { const f2 = this.freunde(u).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (f2) this.heilen(f2, w); break; }
      case 'bollwerk': for (const v of nahe(u, 1, u.team)) { v.ruestung += w; if (f.heilt) this.heilen(v, f.heilt * (1 + (u.stern - 1) * 0.7)); } break;
      case 'raserei': u.tempo *= 1 + f.wert * (1 + (u.stern - 1) * 0.4); if (f.brennt) u.brandF += 0.3; break;
      case 'sprung': {
        const fern = this.feinde(u).sort((a, b) => abstand(u, b) - abstand(u, a) || a.n - b.n)[0];
        if (!fern) break;
        const platz = nachbarn(fern.c, fern.r).filter(p => this.frei(p.c, p.r)).sort((a, b) => abstand(a, u) - abstand(b, u))[0];
        if (platz) this.bewegen(u, platz, 0.32, true);
        this.schaden(u, fern, w, { art: 'magie' });
        if (f.brennt) this.dot(fern, 'brand', w * 0.4, u);
        u.ziel = fern.n;
        break;
      }
      case 'salve': { const fe = this.feinde(u); for (let i = 0; i < (f.ziele || 4) && fe.length; i++) { const z = fe[Math.floor(this.rnd() * fe.length)]; this.geschoss(u, z, w, 'magie', 'salve', i * 0.07, false, f.giftig); } break; }
      case 'nebelwand': for (const v of this.freunde(u)) this.heilen(v, w); for (const v of this.feinde(u)) this.dot(v, 'gift', w * 0.6, u); this.e({ art: 'nebel', team: u.team }); break;
      case 'beute': if (ziel) { u.wirkt = this.zeit + 0.6; this.geschoss(u, ziel, w, 'magie', 'hieb'); } break;
    }
  }

  geschoss(von, an, wert, art, aussehen, verzoegerung = 0, brennt = false, giftig = false) {
    const d = abstand(von, an);
    this.geschosse.push({ von: von.n, an: an.n, wert, art, aussehen, start: this.zeit + verzoegerung, ankunft: this.zeit + verzoegerung + (aussehen === 'hieb' ? 0.12 : 0.1 + d * 0.065), brennt, giftig, vc: von.c, vr: von.r });
  }

  schritt() {
    if (this.ende) return;
    this.zeit += DT;
    // Geschosse
    for (const g of this.geschosse) {
      if (g.fertig || this.zeit < g.ankunft) continue;
      g.fertig = true;
      const von = this.einheiten[g.von], an = this.einheiten[g.an];
      if (an.tot) continue;
      if (g.art === 'phys') this.schaden(von, an, g.wert, { phys: true, art: g.aussehen });
      else { this.schaden(von, an, g.wert, { art: 'magie' }); if (g.brennt) this.dot(an, 'brand', g.wert * 0.4, von); if (g.giftig) this.dot(an, 'gift', g.wert * 0.5, von); }
    }
    this.geschosse = this.geschosse.filter(g => !g.fertig || this.zeit - g.ankunft < 0.5);
    for (const u of this.einheiten) {
      if (u.tot) continue;
      if (u.bt < 1) u.bt = Math.min(1, u.bt + DT / u.bd);
      // Brand und Gift
      if (u.dots.length) {
        for (const d of u.dots) { const s = d.dps * DT; d.acc += s; d.t -= DT; }
        const fertig = u.dots.filter(d => d.acc >= 25 || d.t <= 0);
        for (const d of fertig) { if (d.acc >= 1) this.schaden(this.einheiten[d.von] || null, u, d.acc, { art: d.art, keinMana: true }); d.acc = 0; }
        u.dots = u.dots.filter(d => d.t > 0);
        if (u.tot) continue;
      }
      if (u.stun > 0) { u.stun -= DT; continue; }
      u.cd -= DT;
      if (u.bt < 1) continue;
      const z = this.naechster(u);
      if (!z) continue;
      u.ziel = z.n;
      const d = abstand(u, z);
      if (u.mana >= u.maxMana && d <= Math.max(u.reich, 3)) { this.zaubern(u, z); u.cd = Math.max(u.cd, 0.35); continue; }
      if (d <= u.reich) {
        if (u.cd <= 0) {
          u.cd = 1 / u.tempo;
          u.mana = Math.min(u.maxMana, u.mana + 10);
          this.e({ art: 'angriff', von: u.n, an: z.n });
          this.geschoss(u, z, u.angriff, 'phys', u.reich > 1 ? (u.def.klasse === 'mystiker' ? 'kugel' : 'pfeil') : 'hieb');
        }
      } else {
        const p = this.schrittZu(u, z);
        if (p) this.bewegen(u, p);
      }
    }
    const a = this.lebend('a').length, b = this.lebend('b').length;
    if (!a || !b) { this.ende = true; this.sieger = a ? 'a' : b ? 'b' : 'b'; }
    else if (this.zeit >= 50) {
      const anteil = t => this.lebend(t).reduce((s, u) => s + u.hp / u.max, 0);
      this.ende = true; this.sieger = anteil('a') > anteil('b') ? 'a' : 'b'; this.zeitAus = true;
    }
  }
  bisEnde() { let n = 0; while (!this.ende && n++ < 2000) this.schritt(); return this.sieger; }
}
