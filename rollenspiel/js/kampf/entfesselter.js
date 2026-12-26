// Der Entfesselte (Akt III, Insel 24): Mikkel, Torunns Sohn. Ein Mensch mit vier Ringen an Armen und Beinen und der Kette, die daran hing. Das einzige Duell im Spiel.
//   Ringe     Vier Abschnitte seines Lebens. Bricht ein Ring, ist er D.zoegern Sekunden lang er selbst und greift nicht an. Wer ihn dann in Ruhe lässt, wird gezählt (geschont).
//   Schwer    Er schlägt die Kette über Kopf auf den roten Kreis. Geht der Hieb daneben, steckt sie D.offen Sekunden fest: Zwei, drei schnelle Treffer brechen jetzt einen Ring (D.bricht).
//   Bogen     schneller Schwung, wenn man nah steht. Bahn: gerader Schlag nach vorn, ab dem zweiten gebrochenen Ring zweimal. Wirbel: ab dem zweiten Ring dreht er sich auf einen zu.
//   Sprung    Wer weit weg oder erhöht steht, dem springt er nach, auch aufs Dach. Landet er daneben, ist er kürzer offen.
//   Dauerfeuer aus der Ferne: Er weicht zur Seite aus und antwortet mit Sprung oder Bahn.
//   Ende      Er stirbt nicht. Mit dem letzten Ring sinkt er auf die Knie, danach redet die Geschichte mit ihm (feldzug/fjord.js).
// Die Insel gibt dazu G.armring (kampf/hof.js). Kette und Zeichnung der Schwünge kommen vom Losgerissenen, Boden und Wege vom Maskierten Läufer.
import * as T from 'drei';
import * as toene from './toene_datei.js?v=n0.130';
import { LOSGERISSENER } from './losgerissen.js?v=n0.130';
import { LAEUFER } from './laeufer.js?v=n0.130';
import { einfaerben, WACHROCK_STOFF } from './ueberzug.js?v=n0.130';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), r2 = x => Math.round(x * 100) / 100, klemm = (x, a, b) => Math.max(a, Math.min(b, x)), wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), glatt = u => { u = klemm(u, 0, 1); return u * u * (3 - 2 * u); };
export const D = {
  ringe: 4, zoegern: 2.8, offen: 2.1, offenSprung: 1.3, mehr: 1.4, bricht: 48, geduld: 3,              // so viele Treffer beim Zögern, dann ist es vorbei
  bogen: { t: 0.52, nach: 0.42, weit: 2.9, winkel: 1.5, schaden: 1 },
  bahn: { t: 0.95, fest: 0.3, nach: 0.55, weit: 5.2, breit: 0.55, schaden: 1.25, noch: 0.62 },
  schwer: { t: 1.25, fest: 0.42, nach: 0.5, r: 1.95, weit: [1.3, 4.3], schaden: 1.7 },
  wirbel: { vor: 0.7, t: 1.9, r: 2.45, tempo: 3.5, takt: 0.62, schaden: 0.75, nach: 0.75 },
  sprung: { vor: 0.55, flug: 0.75, r: 2.05, hoch: 2.4, schaden: 1.45, fern: 6.8, geduld: 1.5, hoehe: 1.05, bereit: 4 },   // bereit: so lange hätte er gern zugeschlagen und kam nicht heran, etwa durch ein Geländer, dann springt er auch
  weg: { t: 0.42, tempo: 9.5, ab: 0.05, pause: 3.2, weit: 4.6 },                             // Ausweichen: ab diesem Anteil seines Lebens in kurzer Zeit aus der Ferne
  pause: [1.15, 0.7], schneller: 0.07,
};
const RUHE = 0, BOGEN = 1, BAHN = 2, SCHWER = 3, WIRBEL = 4, SPRUNG = 5, OFFEN = 6, ZOEGERN = 7, WEG = 8;
const TON = (G, g, name, o = {}) => { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, ...o }); };
const RINGORT = ['WristR', 'WristL', 'FootR', 'FootL'];
const kette = LOSGERISSENER.eigen, wege = LAEUFER.eigen;

const eigen = Object.assign(Object.create(kette), {
  frei: wege.frei, boden: wege.boden, gehbar: wege.gehbar,
  bauen(G, g) {
    kette.bauen.call(this, G, g); einfaerben(g.held, WACHROCK_STOFF); g.kreis_ = G.effekte.zeichen?.neu({ art: 'warn', r: D.schwer.r, farbe: '#c0202c' }) || {}; g.zp = V(); g.von = V(); g.ringe = D.ringe; g.geschont = 0;
  },
  wecken(G, g) { kette.wecken.call(this, G, g); Object.assign(g, { ph: RUHE, pt: 0, wT: 1.4, n: 0, fernT: 0, bereitT: 0, fernS: 0, wegT: 0, ringe: D.ringe, brach: 0, geschont: 0, schlaege: 0, umher: 0, seite: 1, seiteT: 0, endP: null, ohneSchwer: 0 }); g.held.huelle.scale.setScalar(g.w.groesse); this.aus(g); this.ringeZeigen(G, g); },
  schlafen(G, g) { kette.schlafen.call(this, G, g); this.aus(g); },
  aus(g) { if (g.kreis_) g.kreis_.an = false; if (g.bahn) g.bahn.an = false; g.art_ = 0; },
  sterben(G, g) { this.aus(g); g.ph = RUHE; g.ringe = 0; g.endP = g.p.clone(); g.endT = 0; this.ringeZeigen(G, g); this.ringBild(G, g); g.kettenB?.zeigen(false); TON(G, g, 'ring_bricht'); TON(G, g, 'kette_schlag', { nach: 0.25 }); },
  unbeirrt(g) { return g.ph >= SPRUNG; },
  steht(g) { return g.ph !== RUHE; },
  faktor(G, g) { return g.ph === OFFEN ? D.mehr : g.ph === ZOEGERN ? 0.3 : g.ph === WEG ? 0.25 : 1; },
  schnell(g) { return 1 - D.schneller * (D.ringe - g.ringe); },

  // ---------- Treffer ----------
  treffer(G, g, n, info) {
    if (info?.reaktion === 'keine') { const b = g.w.leben * (g.ringe - 1) / D.ringe; if (g.leben <= b && g.ringe > 1) this.ringBrechen(G, g); return false; }   // Nachbrennen, Gift: zählt nicht als Schlag
    if (g.ph === ZOEGERN) { if (!g.geschlagen) g.geschlagen = 1; else g.geschlagen++; if (g.geschlagen >= D.geduld) this.phase(G, g, RUHE); }
    const H = (G._helden || []).find(h => (h.id ?? null) === (g.zielId ?? null)); if (H && Math.hypot(H.fuss.x - g.p.x, H.fuss.z - g.p.z) > D.weg.weit) g.fernS += n;
    if (g.ph === OFFEN && (g.offenN += n) >= D.bricht) { if (g.ringe <= 1) return true; this.ringBrechen(G, g); return false; }
    if (g.ringe > 1 && g.leben <= g.w.leben * (g.ringe - 1) / D.ringe) this.ringBrechen(G, g); return false;
  },
  letzter(G, g, info) { if (g.ringe > 1) { this.ringBrechen(G, g); return false; } G.sterben(g, info?.richtung || V(0, 0, 1)); return true; },
  ringBrechen(G, g) {
    g.ringe--; g.brach++; g.leben = g.w.leben * g.ringe / D.ringe; this.phase(G, g, ZOEGERN); this.ringBild(G, g); this.ringeZeigen(G, g); TON(G, g, 'ring_bricht');
    G.meldung = g.brach === 1 ? { text: 'Ein Ring ist gebrochen', unter: 'Er zögert. Du musst jetzt nicht zuschlagen' } : { text: `Noch ${g.ringe === 1 ? 'ein Ring' : ['', '', 'zwei Ringe'][g.ringe]}`, unter: 'Er zögert' };
  },
  ringBild(G, g) {
    const p = V(g.p.x, g.p.y + 1.1, g.p.z); G.effekte.splitter(p, { n: 26, farbe: '#5b5f66', tempo: 4.6, dauer: 1.1, groesse: 0.055 }); G.effekte.funken(p, '#ffb45a', 16, 3.4, 0.5); G.effekte.ring(g.p.clone().setY(g.p.y + 0.04), '#cfe0ea', 2.6, 0.7); G.effekte.wucht?.({ wackeln: 7 });
  },
  // Die Ringe sitzen an Handgelenken und Knöcheln; der jeweils letzte fehlt nach einem Bruch
  ringeZeigen(G, g) {
    if (!g.ringO && G.armring) g.ringO = RINGORT.map((n, i) => { const k = g.held.innen.getObjectByName(n); if (!k) return null; const o = G.armring.clone(true), s = k.getWorldScale(V()).x || 1; o.scale.setScalar(1.12 * g.w.groesse / s); o.position.set(0, (i < 2 ? 0.0 : 0.06) / s, 0); k.add(o); return o; });
    g.ringO?.forEach((o, i) => { if (o) o.visible = i < g.ringe; });
  },

  // ---------- Abschnitte ----------
  phase(G, g, ph, leise = false) {
    const h = g.held, k = this.schnell(g), ton = leise ? () => {} : (n, o) => TON(G, g, n, o); if (g.ph === SPRUNG) g.kapsel.bodenfang(true); g.ph = ph; g.pt = 0; g.getroffen = null; g.schlug = 0; if (ph !== RUHE) { g.zustand = 'laden'; g.angriff = null; } g.kreis_.an = false; g.offen = 0;
    const spiele = (clip, kontakt, zeit, o = {}) => h.spiele(clip, { voll: true, ein: 0.1, aus: 0.28, tempo: kontakt / 30 / zeit, ...o });
    if (ph === BOGEN) { spiele('Feind_Breit', 13, D.bogen.t * k); ton('kette_hebt', { pegel: 0.5 }); }
    else if (ph === BAHN) { spiele('Magier_Peitsche2', 16, D.bahn.t * (g.nochmal ? D.bahn.noch : 1) * k); ton('kette_hebt', { pegel: 0.9 }); g.sw = g.blick; }
    else if (ph === SCHWER) { spiele('Geste_Bodenschlag', 23, D.schwer.t * k); ton('kette_hebt', { pegel: 1.1, tief: 3 }); g.ohneSchwer = 0; }
    else if (ph === WIRBEL) { spiele('Magier_Laden', 20, 1.2, { schleife: true }); ton('kette_hebt', { pegel: 0.9 }); g.takt = 0; }
    else if (ph === SPRUNG) { h.spiele('Krieger_Sprungschlag', { voll: true, ein: 0.08, aus: 0.3, tempo: 35 / 30 / (D.sprung.vor + D.sprung.flug) }); ton('kette_hebt', { pegel: 0.8 }); g.von.copy(g.p); g.kapsel.bodenfang(false); }
    else if (ph === OFFEN) { g.offenN = 0; h.spiele('Laeufer_Keuchen', { voll: true, ein: 0.12, aus: 0.3, schleife: true, tempo: 1.1 }); g.art_ = 0; if (!leise && !G.offenGesagt) { G.offenGesagt = true; G.meldung = { text: 'Seine Kette steckt fest', unter: 'Schlag zu, dann bricht ein Ring' }; } }
    else if (ph === ZOEGERN) { h.spiele('Idle_2', { voll: true, ein: 0.35, aus: 0.4, schleife: true, tempo: 0.8 }); g.art_ = 0; g.geschlagen = 0; g.bahn.an = false; }
    else if (ph === WEG) { h.spiele('Laeufer_Satz', { voll: true, ein: 0.04, aus: 0.16 }); ton('wusch', { tief: 2, pegel: 0.7 }); }
    else { if (g.zustand === 'laden') g.zustand = 'jagen'; h.einmalStop?.(); g.art_ = 0; }
  },
  fertig(G, g, pause = 1) { this.phase(G, g, RUHE); g.nochmal = false; g.wT = (D.pause[0] + Math.random() * D.pause[1]) * this.schnell(g) * pause; },
  schlag(G, g, h, anteil, r, wucht, schwer) { const l = Math.hypot(r.x, r.z) || 1; G.beiTreffer?.({ schaden: Math.round(g.w.schaden * anteil * (0.93 + 0.14 * Math.random()) * (1 - (g.schwaechung || 0))), richtung: V(r.x / l, 0, r.z / l), wucht, schwer, von: g, ziel: h.id ?? null }); },
  // Alle Helden, die im Kreis um p stehen
  imKreis(G, p, r, hoch = 1.4) { return (G._helden || []).filter(h => !h.tot && Math.hypot(h.fuss.x - p.x, h.fuss.z - p.z) < r + 0.2 && Math.abs(h.fuss.y - p.y) < hoch); },
  einschlag(G, g, p, r) { G.effekte.rauch(p.clone().setY(p.y + 0.2), { n: 12, farbe: '#dfe9f0', groesse: 1.3, dauer: 1.2, tempo: 2.2 }); G.effekte.splitter(p.clone().setY(p.y + 0.1), { n: 22, farbe: '#dfe9f0', tempo: 4, richtung: V(0, 1, 0), dauer: 0.9, groesse: 0.07 }); G.effekte.ring(p.clone().setY(p.y + 0.04), '#dfe9f0', r * 1.35, 0.5); const I = G._helden?.[0]; if (I && I.fuss.distanceTo(p) < 12) G.effekte.wucht?.({ wackeln: 9 }); },

  denken(G, g, dt, H, d, zuHeld, verloren) {
    const k = this.schnell(g), w = g.w; g.gast_ = false; g.pt += dt; g.wT -= dt; g.wegT -= dt; g.fernS *= Math.exp(-dt / 1.1); let ziel = null, tempo = 0, blick = zuHeld, dreh = 7;
    if (g.ph !== RUHE && g.zustand !== 'laden') this.fertig(G, g, 0.6);      // aus dem Tritt gebracht
    const hv = G.heldV(g.zielId), nach = (p, l) => { const x = p.x - g.p.x, z = p.z - g.p.z, s = Math.hypot(x, z) || 1; return V(g.p.x + x / s * l, g.p.y, g.p.z + z / s * l); };
    if (g.ph === RUHE) return this.ruhen(G, g, dt, H, d, zuHeld, verloren);
    if (g.ph === BOGEN) {
      const B = D.bogen, t = B.t * k; dreh = g.pt < t - 0.16 ? 6 : 0; if (g.pt > t - 0.3 && g.pt < t && d > 2.2) { ziel = H; tempo = 4; }
      if (!g.schlug && g.pt >= t) { g.schlug = 1; TON(G, g, 'kette_schwung'); for (const h of this.imKreis(G, g.p, B.weit)) { const x = h.fuss.x - g.p.x, z = h.fuss.z - g.p.z; if (Math.abs(wd(Math.atan2(x, z), g.blick)) < B.winkel) this.schlag(G, g, h, B.schaden, { x, z }, 0.75, false); } }
      if (g.pt >= t + B.nach) this.fertig(G, g, Math.random() < 0.3 + 0.12 * g.brach ? 0.15 : 0.8);
    } else if (g.ph === BAHN) {
      const B = D.bahn, t = B.t * (g.nochmal ? B.noch : 1) * k, fest = g.pt > t - B.fest; if (!fest) g.sw += klemm(wd(Math.atan2(H.x + hv.x * 0.3 - g.p.x, H.z + hv.z * 0.3 - g.p.z), g.sw), -5 * dt, 5 * dt); blick = g.sw; dreh = 14;
      if (!g.schlug && g.pt >= t) {
        g.schlug = 1; const x = Math.sin(g.sw), z = Math.cos(g.sw); TON(G, g, 'kette_schlag'); G.effekte.splitter(V(g.p.x + x * B.weit, g.p.y + 0.1, g.p.z + z * B.weit), { n: 12, farbe: '#dfe9f0', tempo: 3, richtung: V(0, 0.9, 0), dauer: 0.7, groesse: 0.06 });
        for (const h of G._helden || []) { const a = h.fuss.x - g.p.x, b = h.fuss.z - g.p.z, l = a * x + b * z, q = Math.abs(a * z - b * x); if (!h.tot && l > -0.3 && l < B.weit + 0.3 && q < B.breit + 0.3 && Math.abs(h.fuss.y - g.p.y) < 1.2) this.schlag(G, g, h, B.schaden, { x, z }, 1, true); }
      }
      if (g.pt >= t + (g.nochmal || g.brach < 2 ? B.nach : 0.12)) { if (g.brach >= 2 && !g.nochmal && d < B.weit + 1.5) { g.nochmal = true; this.phase(G, g, BAHN); } else this.fertig(G, g); }
    } else if (g.ph === SCHWER) {
      const S = D.schwer, t = S.t * k; if (g.pt < t - S.fest) { const l = klemm(Math.hypot(H.x + hv.x * 0.25 - g.p.x, H.z + hv.z * 0.25 - g.p.z), ...S.weit); g.zp.copy(nach({ x: H.x + hv.x * 0.25, z: H.z + hv.z * 0.25 }, l)); g.zp.y = this.boden(G, g.zp.x, g.p.y, g.zp.z) ?? g.p.y; } else dreh = 3; blick = Math.atan2(g.zp.x - g.p.x, g.zp.z - g.p.z);
      if (!g.schlug && g.pt >= t) { g.schlug = 1; TON(G, g, 'kette_schlag', { pegel: 1.25, tief: 4 }); this.einschlag(G, g, g.zp, S.r); const L = this.imKreis(G, g.zp, S.r); for (const h of L) this.schlag(G, g, h, S.schaden, { x: h.fuss.x - g.p.x, z: h.fuss.z - g.p.z }, 1.2, true); g.traf = L.length; }
      if (g.pt >= t + 0.1 && !g.traf && g.schlug) { this.phase(G, g, OFFEN); g.offenBis = D.offen; } else if (g.pt >= t + S.nach) this.fertig(G, g);
    } else if (g.ph === WIRBEL) {
      const W = D.wirbel; dreh = 0; blick = g.blick; if (g.pt > W.vor) { g.blick += 9.5 * dt; const u = G.umweg(g, H, H); ziel = u; tempo = W.tempo; if ((g.takt -= dt) <= 0) { g.takt = W.takt; TON(G, g, 'kette_schwung', { pegel: 0.8 }); for (const h of this.imKreis(G, g.p, W.r)) this.schlag(G, g, h, W.schaden, { x: h.fuss.x - g.p.x, z: h.fuss.z - g.p.z }, 1.1, false); } }
      if (g.pt > W.vor + W.t) { this.phase(G, g, OFFEN); g.offenBis = D.offenSprung; }
    } else if (g.ph === SPRUNG) {
      const S = D.sprung, u = (g.pt - S.vor) / S.flug; dreh = u < 0 ? 9 : 0; if (g.pt < S.vor + 0.12) { const x = H.x + hv.x * 0.45, z = H.z + hv.z * 0.45, y = this.boden(G, x, H.y, z); g.zp.set(y == null ? H.x : x, y ?? H.y, y == null ? H.z : z); } blick = Math.atan2(g.zp.x - g.p.x, g.zp.z - g.p.z);
      if (u < 0) g.von.copy(g.p); else if (u < 1) { const q = g.von.clone().lerp(g.zp, u); q.y = g.von.y + (g.zp.y - g.von.y) * glatt(u * 1.25) + S.hoch * 4 * u * (1 - u); g.kapsel.setzen(q); g.hochV = 0.001; g.v.set(0, 0, 0); g.stoss.set(0, 0, 0); }
      else if (!g.schlug) { g.schlug = 1; g.kapsel.setzen(g.zp.clone().setY(g.zp.y + 0.04)); TON(G, g, 'kette_schlag', { pegel: 1.2, tief: 3 }); this.einschlag(G, g, g.zp, S.r); const L = this.imKreis(G, g.zp, S.r); for (const h of L) this.schlag(G, g, h, S.schaden, { x: h.fuss.x - g.von.x, z: h.fuss.z - g.von.z }, 1.1, true); g.traf = L.length; }
      if (g.pt > S.vor + S.flug + 0.15) { if (g.traf) this.fertig(G, g); else { this.phase(G, g, OFFEN); g.offenBis = D.offenSprung; } }
    } else if (g.ph === OFFEN) { dreh = 0; blick = g.blick; if (g.pt >= g.offenBis) this.fertig(G, g, 0.5); }
    else if (g.ph === ZOEGERN) { dreh = 1.6; if (g.pt >= D.zoegern) { if (!g.geschlagen) g.geschont++; this.fertig(G, g, 0.6); } }
    else if (g.ph === WEG) { dreh = 12; if (g.pt < D.weg.t * 0.8) { g.v.set(Math.sin(g.wegA) * D.weg.tempo, 0, Math.cos(g.wegA) * D.weg.tempo); ziel = V(g.p.x + Math.sin(g.wegA) * 5, g.p.y, g.p.z + Math.cos(g.wegA) * 5); tempo = D.weg.tempo; } if (g.pt >= D.weg.t) { const weit = d > D.bahn.weit; this.phase(G, g, weit ? SPRUNG : BAHN); } }
    return { ziel, tempo, blick, dreh };
  },
  // Zwischen zwei Angriffen: herankommen, umkreisen, dann wählen. Spätestens jeder dritte Angriff ist der schwere Hieb, denn er ist die Gelegenheit
  ruhen(G, g, dt, H, d, zuHeld, verloren) {
    const w = g.w, k = this.schnell(g), dy = Math.abs(H.y - g.p.y); if (g.zustand === 'erholen') g.zustand = 'jagen';
    if (verloren) return { ziel: Math.hypot(g.platz.p.x - g.p.x, g.platz.p.z - g.p.z) > 1 ? g.platz.p : null, tempo: 1.4, blick: Math.atan2(g.platz.p.x - g.p.x, g.platz.p.z - g.p.z), dreh: 3 };
    const fern = d > D.sprung.fern || dy > D.sprung.hoehe || !G.gangFrei(g.p, H, g) && d > 3; g.fernT = fern ? g.fernT + dt : Math.max(0, g.fernT - 2 * dt); g.bereitT = g.wT <= 0 ? (g.bereitT || 0) + dt : 0;
    if (g.fernS > D.weg.ab * w.leben && g.wegT <= 0) { const a = [1, -1].map(s => zuHeld + s * g.seite * 1.45).find(a => this.gehbar(G, g, a, 2.6) && this.gehbar(G, g, a, 1.3)); g.wegT = D.weg.pause * k; g.fernS = 0; if (a != null) { g.wegA = a; g.seite *= -1; this.phase(G, g, WEG); return { ziel: null, tempo: 0, blick: zuHeld, dreh: 9 }; } }
    if (g.fernT > D.sprung.geduld * k && g.wT < 0.4 || g.bereitT > D.sprung.bereit) { g.fernT = g.bereitT = 0; this.phase(G, g, SPRUNG); return { ziel: null, tempo: 0, blick: zuHeld, dreh: 9 }; }
    if (g.wT <= 0 && dy < 1.1 && Math.abs(wd(zuHeld, g.blick)) < 0.5) {
      let ph = 0; const r = Math.random(); g.ohneSchwer = g.ohneSchwer || 0;
      if (d < D.schwer.weit[1] + 0.6 && (g.ohneSchwer >= 2 || r < 0.3)) ph = SCHWER; else if (d < 2.7) ph = g.brach >= 2 && r > 0.72 ? WIRBEL : BOGEN; else if (d < D.bahn.weit) ph = g.brach >= 2 && r > 0.75 ? WIRBEL : BAHN;
      if (ph) { if (ph !== SCHWER) g.ohneSchwer++; this.phase(G, g, ph); return { ziel: null, tempo: 0, blick: zuHeld, dreh: 8 }; }
    }
    const um = G.umweg(g, H, H); if (d > 3.6 || um !== H || g.wT <= 0 && d > 2.4) return { ziel: um, tempo: d > 6 ? w.lauf * 1.25 : w.lauf, blick: um === H ? zuHeld : Math.atan2(um.x - g.p.x, um.z - g.p.z), dreh: 8 };
    if ((g.seiteT -= dt) <= 0) { g.seiteT = 1 + Math.random() * 1.6; if (Math.random() < 0.5) g.seite *= -1; } const a = zuHeld + g.seite * (d < 2.6 ? 2.1 : 1.5); if (!this.gehbar(G, g, a, 1.3)) { g.seite *= -1; return { ziel: null, tempo: 0, blick: zuHeld, dreh: 8 }; }
    return { ziel: V(g.p.x + Math.sin(a) * 2, g.p.y, g.p.z + Math.cos(a) * 2), tempo: 1.9, blick: zuHeld, dreh: 8 };
  },

  // ---------- Bild ----------
  bild(G, g, dt) {
    if (g.tot) { if (g.zustand === 'tot') { g.endT = (g.endT || 0) + dt; if (g.endT > 0.02) g.held.huelle.scale.setScalar(0.001); } return; }   // die Geschichte setzt ihn an derselben Stelle auf die Knie
    if (!g.ringO) this.ringeZeigen(G, g); if (g.gast_) g.pt += dt;
    const k = this.schnell(g), ph = g.ph, K = g.kreis_, S = D.schwer, J = D.sprung;
    // Kettenbild des Losgerissenen: art_ 1 gerade nach vorn, 2 im Bogen; at zählt bis zum Kontakt
    g.gastK = g.gast_; g.gast_ = true; g.offen = 0; const alt = g.art_;
    g.art_ = ph === BAHN || ph === SCHWER ? 1 : ph === BOGEN ? 2 : 0; if (ph === BAHN) g.at = g.pt / (D.bahn.t * (g.nochmal ? D.bahn.noch : 1) * k); else if (ph === SCHWER) g.at = g.pt / (S.t * k); else if (ph === BOGEN) g.at = g.pt / (D.bogen.t * k); if (ph === WIRBEL && g.pt > D.wirbel.vor) { g.art_ = 2; g.at = 0.9 + 0.02 * Math.sin(g.pt * 9); }
    if (alt && !g.art_) g.at = 0; const nurKette = ph !== BAHN; kette.bild.call(this, G, g, dt); if (nurKette && g.bahn) g.bahn.an = false; g.gast_ = g.gastK;
    K.an = ph === SCHWER && g.pt < S.t * k || ph === SPRUNG && g.pt < J.vor + J.flug || ph === WIRBEL && g.pt < D.wirbel.vor; if (K.an) { if (ph === WIRBEL) { K.p.copy(g.p); K.r = D.wirbel.r; K.u = klemm(g.pt / D.wirbel.vor, 0, 1); } else { K.p.set(g.zp.x, g.zp.y + 0.02, g.zp.z); K.r = ph === SCHWER ? S.r : J.r; K.u = klemm(g.pt / (ph === SCHWER ? S.t * k : J.vor + J.flug), 0, 1); } }
  },
  // Im Raum: Abschnitt, Zeit, Zielpunkt und Ringe
  stand(g) { return { k: g.ph, t: r2(g.pt), r: g.ringe, ...(g.ph === SCHWER || g.ph === SPRUNG ? { w: [r2(g.zp.x), r2(g.zp.y), r2(g.zp.z)] } : {}), ...(g.nochmal ? { n: 1 } : {}) }; },
  standNehmen(g, o) {   // Töne und Splitter kommen beim Mitspieler mit dem Netz, hier nur Haltung und Zeichen
    const G = g.gruppe; g.gast_ = true; if (o.r != null && o.r !== g.ringe) { g.ringe = o.r; g.brach = D.ringe - o.r; this.ringeZeigen(G, g); } if (o.w) g.zp.set(...o.w); g.nochmal = !!o.n;
    if (o.k !== g.ph) { const z = g.zustand; this.phase(G, g, o.k || 0, true); g.zustand = z; g.pt = o.t || 0; } else if (Math.abs((o.t || 0) - g.pt) > 0.25) g.pt = o.t || 0;
  },
});
export const ENTFESSELTER = {
  ...LOSGERISSENER, titel: 'Der Entfesselte', figur: 'stadtwache', pelz: null, eigen, fern: true, leben: 1150, lauf: 4.3, schaden: 16, groesse: 1.0, wucht: 0.8, xp: 320, standhaft: true, wehr: 0, gross: true, haelt: 75, dreh: 8, reichweite: 2.6, kette: 0, weichen: 0, augen: '#c4222e',
  gang: { stand: 'Schurke_Garde', gehen: 'Walk', laufen: 'Run' }, sprung: null,
  hinweis: { text: 'Der Entfesselte', unter: 'Weich dem schweren Hieb aus. Steckt seine Kette fest, brechen seine Ringe' },
};
