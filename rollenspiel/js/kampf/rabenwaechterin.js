// Die Rabenwächterin (Akt III, Insel 23): eine Wache im roten Rock, die zum Hof übergelaufen ist. Kämpft wie der Harpunier, dazu:
//   Leine   Trifft ihre Harpune, ist der Held W.leine Sekunden lang angeleint. Alle W.takt Sekunden ruckt sie am Seil, zuletzt reißt sie ihn heran.
//           Kommt ein Pfahl zwischen beide, läuft das Seil um ihn herum: Es reißt sie von den Füßen, sie liegt W.liegt Sekunden und nimmt mehr Schaden.
//   Pfiff   Sie ruft die Raben: W.raben Kreise am Boden nacheinander, dorthin stoßen sie herab. Wer unerreichbar steht, bekommt den Pfiff öfter.
//   Ende    Sie stirbt nicht. Die Raben hüllen sie ein, danach sitzt sie im Schnee und redet (feldzug/fjord.js).
// Die Insel gibt dazu: G.pfaehle [[x, z, r]] und G.raben (raben.js: stossen(p, t), huellen(p)).
import * as T from 'drei';
import * as toene from './toene_datei.js?v=n0.135';
import { HARPUNIER, WERTE } from './harpunier.js?v=n0.135';
import { ueberziehen, einfaerben, WACHROCK } from './ueberzug.js?v=n0.135';
import { gesichtGeben } from '../gesicht56.js?v=n0.135';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), r2 = x => Math.round(x * 100) / 100, klemm = (x, a, b) => Math.max(a, Math.min(b, x)), wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const W = {
  leine: 3.6, takt: 0.95, ruck: 0.22, wucht: 1.5, ende: 0.8, endWucht: 4.8,      // Schaden je Ruck und beim Heranreißen als Anteil ihres Schadens
  liegt: 3.0, offen: 1.7, umSchaden: 45, frei: 1.1,                              // vom Pfahl umgerissen: so lange offen; so weit muss der Pfahl von beiden weg sein
  pfiff: { erst: 5, pause: [9, 3], hoch: [3.4, 1.4], dauer: 0.9 }, raben: 4, abstand: 0.42, warn: 1.25, r: 1.55, stoss: 0.75,
};
const RUHE = 0, ZUG = 3, STECKT = 4, PFIFF = 5, UM = 6;
const basis = HARPUNIER.eigen;
const eigen = Object.assign(Object.create(basis), {
  bauen(G, g) {
    basis.bauen.call(this, G, g); gesichtGeben(g.held, 'ragna', 'margarete'); g.held.innen.traverse(o => { if (o.isSkinnedMesh && o.name.startsWith('Ueber_')) (g.weg ||= []).push(o); }); for (const o of g.weg || []) o.removeFromParent();
    ueberziehen(g.held, G.fjord?.mantel_margarete); einfaerben(g.held, WACHROCK);
    g.kreise = Array.from({ length: W.raben + 2 }, () => G.effekte.zeichen?.neu({ art: 'warn', r: W.r, farbe: '#c0202c' }) || {}); g.stuerze = [];
    g.pfahlK = G.effekte.zeichen?.neu({ art: 'warn', r: 0.95, farbe: '#2fc9b4' }) || {};
  },
  wecken(G, g) { basis.wecken.call(this, G, g); Object.assign(g, { pfT: W.pfiff.erst, stuerze: [], hochT: 0, endT: 0, umN: 0 }); g.held.huelle.scale.setScalar(g.w.groesse); this.kreiseAus(g); },
  schlafen(G, g) { basis.schlafen.call(this, G, g); g.stuerze = []; this.kreiseAus(g); },
  sterben(G, g) { basis.sterben.call(this, G, g); g.stuerze = []; this.kreiseAus(g); g.endT = 0; g.endP = g.p.clone(); G.raben?.huellen(g.p); ton(G, g, 'raben_schwarm'); },
  kreiseAus(g) { for (const k of g.kreise || []) k.an = false; if (g.pfahlK) g.pfahlK.an = false; },
  faktor(G, g) { return g.ph === UM ? W.offen : g.ph === STECKT ? WERTE.mehr : 1; },
  steht(g) { return g.ph === ZUG || g.ph === STECKT || g.ph === PFIFF; },
  unbeirrt(g) { return g.ph === UM; },

  phase(G, g, ph) {
    const h = g.held;
    if (ph === ZUG) { basis.phase.call(this, G, g, ZUG); g.takt = 0; G.meldung = G.leineGesagt ? G.meldung : { text: 'Du hängst am Seil', unter: 'Lauf um einen Pfahl, dann reißt es sie um' }; G.leineGesagt = true; return; }
    if (ph === PFIFF) { g.ph = ph; g.pt = 0; g.zustand = 'laden'; h.spiele(h.hat('Magier_Ruf') ? 'Magier_Ruf' : 'Magier_Heben', { voll: true, ein: 0.12, aus: 0.3, tempo: 1.1 }); ton(G, g, 'raben_pfiff'); return; }
    if (ph === UM) {
      g.ph = ph; g.pt = 0; g.zustand = 'laden'; this.heim(G, g); h.waffeZeigen([]); g.umN = (g.umN || 0) + 1; h.spiele('Treffer_Umgeworfen', { voll: true, ein: 0.05, aus: 0.35, tempo: 0.62 }); ton(G, g, 'harpune_ruck'); ton(G, g, 'koerper_faellt', { nach: 0.35 });
      G.effekte.rauch(g.p.clone().setY(g.p.y + 0.3), { n: 10, farbe: '#dfe9f0', groesse: 1.1, dauer: 1.2, tempo: 1.6 }); return;
    }
    basis.phase.call(this, G, g, ph);
  },
  // Der Pfahl, der gerade zwischen Hand und Held steht (das Seil liegt an ihm an), sonst null
  pfahlImSeil(G, g, h) {
    const ax = g.p.x, az = g.p.z, bx = h.x - ax, bz = h.z - az, L = Math.hypot(bx, bz) || 1;
    return (G.pfaehle || []).find(([x, z, r]) => { const l = ((x - ax) * bx + (z - az) * bz) / L, q = Math.abs((x - ax) * bz - (z - az) * bx) / L; return l > W.frei && l < L - 0.5 && q < r + 0.16; }) || null;
  },
  // Der Pfahl, um den der Angeleinte am schnellsten herumkommt: kleinster Winkel vom Seil aus, möglichst näher bei ihr als er selbst (sonst liefe er innen vorbei)
  bestesPfahl(G, g, h) {
    const a = Math.atan2(h.x - g.p.x, h.z - g.p.z), L = Math.hypot(h.x - g.p.x, h.z - g.p.z); let best = null, bw = 9;
    for (const p of G.pfaehle || []) { const l = Math.hypot(p[0] - g.p.x, p[1] - g.p.z); if (l < W.frei + 0.4 || l > L + 2) continue; const w = Math.abs(wd(Math.atan2(p[0] - g.p.x, p[1] - g.p.z), a)) * Math.max(L, l) + 3 * Math.max(0, l - L + 0.8); if (w < bw) { bw = w; best = p; } } return best;
  },
  denken(G, g, dt, H, d, zuHeld, verloren) {
    const w = g.w; g.gast_ = false; g.pfT -= dt; g.offen = 0; this.stuerzen(G, g, dt);
    // Wer zu hoch, zu weit oder hinter Deckung steht, soll sich dort nicht ausruhen
    const fern = !verloren && (Math.abs(H.y - g.p.y) > 1.5 || d > WERTE.weite[1] || !g.sicht); g.hochT = fern ? (g.hochT || 0) + dt : Math.max(0, (g.hochT || 0) - 2 * dt);
    if (g.ph === UM) { g.pt += dt; if (g.pt >= W.liegt) { this.phase(G, g, RUHE); g.wT = 1.2; g.ohne = 0; g.held.waffeZeigen(['harpune']); } else g.zustand = 'laden'; return { ziel: null, tempo: 0, blick: g.blick, dreh: 0 }; }
    if (g.ph === PFIFF) {
      g.pt += dt; if (g.zustand !== 'laden') { this.phase(G, g, RUHE); return { ziel: null, tempo: 0, blick: zuHeld, dreh: 4 }; }
      if (g.pt >= 0.45 && !g.gerufen) { g.gerufen = true; this.rufen(G, g); } if (g.pt >= W.pfiff.dauer) this.phase(G, g, RUHE); return { ziel: null, tempo: 0, blick: zuHeld, dreh: 4 };
    }
    if (g.ph === ZUG) {
      const alt = g.pt; g.pt += dt; const h = (G._helden || []).find(x => (x.id ?? null) === g.opfer); if (!h || h.tot || !['zielen', 'laden'].includes(g.zustand)) { this.phase(G, g, RUHE); return { ziel: null, tempo: 0, blick: zuHeld, dreh: 4 }; }
      const x = g.p.x - h.fuss.x, z = g.p.z - h.fuss.z, l = Math.hypot(x, z) || 1, blick = Math.atan2(-x, -z); g.hp.set(h.fuss.x, h.fuss.y + 1.15, h.fuss.z); g.hr.set(-x / l, 0, -z / l);
      if (g.pt > 0.25 && this.pfahlImSeil(G, g, h.fuss)) { this.umreissen(G, g, g.hr); return { ziel: null, tempo: 0, blick, dreh: 0 }; }
      const ziehen = (anteil, wucht, schwer) => { if (l > 2.2) G.beiTreffer?.({ schaden: Math.round(w.schaden * anteil), richtung: V(x / l, 0, z / l), wucht: wucht * klemm((l - 1.4) / 6, 0.4, 1), schwer, von: g, ziel: h.id ?? null }); ton(G, g, 'harpune_ruck', { pegel: schwer ? 1 : 0.7 }); };
      if (g.pt >= W.leine) { ziehen(W.ende, W.endWucht, true); this.phase(G, g, RUHE); g.wT = 2.4; }
      else if (Math.floor(g.pt / W.takt) > Math.floor(alt / W.takt)) { ziehen(W.ruck, W.wucht, false); g.held.spiele('Magier_Schaufel', { voll: true, ein: 0.06, aus: 0.25, tempo: 1.5 }); }
      return { ziel: null, tempo: 0, blick, dreh: 6 };
    }
    if (g.ph === RUHE && !verloren && ['jagen', 'weichen'].includes(g.zustand) && G.raben && (g.pfT <= 0 || g.hochT > W.pfiff.hoch[0])) { g.gerufen = false; g.pfT = W.pfiff.pause[0] + Math.random() * W.pfiff.pause[1]; g.hochT = W.pfiff.hoch[0] - W.pfiff.hoch[1] - W.warn - W.raben * W.abstand; this.phase(G, g, PFIFF); return { ziel: null, tempo: 0, blick: zuHeld, dreh: 6 }; }
    return basis.denken.call(this, G, g, dt, H, d, zuHeld, verloren);
  },
  umreissen(G, g, r) {
    this.phase(G, g, UM); const n = W.umSchaden * (g.gr?.staerke?.leben ?? 1); g.leben = Math.max(1, g.leben - n); g.leuchten = 1; g.zeigen = 4; G.stoss(g, V(r.x, 0, r.z), 0.9); G.effekte.wucht?.({ wackeln: 9 });
    G.meldung = { text: 'Das Seil reißt sie um', unter: 'Jetzt ist sie offen' };
  },
  // ---------- Raben ----------
  rufen(G, g) {
    const L = (G._helden || []).filter(h => !h.tot && Math.hypot(h.fuss.x - g.p.x, h.fuss.z - g.p.z) < 34); if (!L.length) return;
    for (let i = 0; i < W.raben; i++) { const h = L[i % L.length], v = G.heldV?.(h.id) || V(), k = i ? 0.5 : 0, a = Math.random() * 6.28, s = i && i % 2 ? 1.6 : 0; g.stuerze.push({ h, i, p: h.fuss.clone().add(V(v.x * k + Math.sin(a) * s, 0, v.z * k + Math.cos(a) * s)), t: -i * W.abstand, neu: true }); }
  },
  stuerzen(G, g, dt) {
    for (const s of g.stuerze) {
      const alt = s.t; s.t += dt; if (alt <= 0 && s.t > 0) { if (s.i) { const v = G.heldV?.(s.h.id) || V(), q = s.h.fuss; s.p.set(q.x + v.x * 0.55, q.y, q.z + v.z * 0.55); } G.raben?.stossen(s.p, W.warn); ton(G, g, 'raben_stoss', { pegel: 0.8 }); }
      if (alt < W.warn && s.t >= W.warn) { this.schlagRaben(G, g, s); }
    }
    g.stuerze = g.stuerze.filter(s => s.t < W.warn + 0.05);
  },
  schlagRaben(G, g, s) {
    for (const h of G._helden || []) { if (h.tot) continue; const x = h.fuss.x - s.p.x, z = h.fuss.z - s.p.z, l = Math.hypot(x, z); if (l > W.r || Math.abs(h.fuss.y - s.p.y) > 2) continue; G.beiTreffer?.({ schaden: Math.round(g.w.schaden * W.stoss), richtung: V(x / (l || 1), 0, z / (l || 1)), wucht: 0.9, schwer: false, von: g, ziel: h.id ?? null }); }
    G.effekte.splitter(s.p.clone().setY(s.p.y + 0.5), { n: 12, farbe: '#14161b', tempo: 2.6, dauer: 0.9, groesse: 0.07 }); G.effekte.rauch(s.p.clone().setY(s.p.y + 0.2), { n: 5, farbe: '#dfe9f0', groesse: 0.9, dauer: 0.8, tempo: 1.4 });
  },

  bild(G, g, dt) {
    if (g.tot) {   // die Raben hüllen sie ein, dann ist die Figur fort (die Geschichte setzt Ragna an dieselbe Stelle)
      if (g.zustand === 'tot') { g.endT = (g.endT || 0) + dt; if (g.endT > 1.5) g.held.huelle.scale.setScalar(0.001); } return;
    }
    basis.bild.call(this, G, g, dt); if (g.gast_ && (g.ph === PFIFF || g.ph === UM)) g.pt += dt; if (g.gast_) for (const s of g.stuerze) s.t += dt;
    if (g.bahn) g.bahn.farbe = '#c0202c';
    g.kreise.forEach((k, i) => { const s = g.stuerze[i]; k.an = !!s && s.t > 0 && s.t < W.warn; if (k.an) { k.p.copy(s.p); k.u = klemm(s.t / W.warn, 0, 1); } });
    const k = g.pfahlK, h = g.ph === ZUG ? this.bestesPfahl(G, g, g.hp) : null; k.an = !!h; if (h) { k.p.set(h[0], g.p.y + 0.02, h[1]); k.u = klemm(g.pt / W.leine, 0, 1); }
  },
  stand(g) { const o = basis.stand.call(this, g); if (g.stuerze.length) o.r = g.stuerze.map(s => [r2(s.p.x), r2(s.p.y), r2(s.p.z), r2(s.t)]); return o; },
  standNehmen(g, o) {
    const alt = g.ph; if (o.k === PFIFF || o.k === UM) { g.gast_ = true; if (alt !== o.k) { g.ph = o.k; g.pt = o.t || 0; g.harp.visible = false; g.stabC.setEnabled(false); g.seil.aus(); g.held.waffeZeigen(o.k === UM ? [] : ['harpune']); g.held.spiele(o.k === UM ? 'Treffer_Umgeworfen' : 'Magier_Ruf', { voll: true, ein: 0.06, aus: 0.35, tempo: o.k === UM ? 0.62 : 1.1 }); } } else basis.standNehmen.call(this, g, o);
    const war = g.stuerze.length; g.stuerze = (o.r || []).map(([x, y, z, t]) => ({ p: V(x, y, z), t })); if (g.stuerze.length > war) g.gruppe?.raben?.stossen(g.stuerze[g.stuerze.length - 1].p, W.warn);
  },
});
const ton = (G, g, name, o = {}) => { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, ...o }); };
export const RABENWAECHTERIN = {
  ...HARPUNIER, titel: 'Die Rabenwächterin', figur: 'margarete', eigen, leben: 1200, lauf: 3.4, schaden: 14, groesse: 0.98, wucht: 0.7, xp: 260, standhaft: true, wehr: 0, gross: true, haelt: 60, dreh: 6,
  gang: { stand: 'Idle_2', gehen: 'Walk', laufen: 'Run', rueck: 'Walk_Back' },
  hinweis: { text: 'Die Rabenwächterin', unter: 'Trifft dich ihre Harpune, lauf um einen Pfahl' },
};
