// Der Nachtgänger: grau, fast lautlos, er kommt immer von hinten. Er kreist um den Helden, bleibt aus dessen Blick und stürmt los, wenn man ihn nicht ansieht.
//   Man hört ihn, bevor er da ist. Wer sich in diesem Augenblick umdreht, erschreckt ihn: Er bleibt geblendet stehen und jeder Schlag trifft ihn härter.
//   Licht meidet er. In den Kreis eines brennenden Feuers (G.lichter: [{ p, r, an }], gesetzt von sperre.js) geht er nicht, wer dort steht, hat vor ihm Ruhe.
//   Geht über ihm ein Feuer an, verbrennt er und flieht.
// Baut auf den Wegen des Maskierten Läufers auf. Im Raum rechnet der Gastgeber; der Stand trägt Abschnitt (k), Zeit (t) und die Blendung (m).
import * as T from 'drei';
import * as toene from './toene_datei.js?v=n0.129';
import { LAEUFER } from './laeufer.js?v=n0.129';
import { imLicht } from './erfroren.js?v=n0.129';
import { einfaerben } from './ueberzug.js?v=n0.129';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), r2 = x => Math.round(x * 100) / 100, klemm = (x, a, b) => Math.max(a, Math.min(b, x)), wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), zw = (a, b) => a + Math.random() * (b - a);
export const WERTE = {
  sicht: 26, kreis: [6.2, 8.6], tempo: 5.0, blick: 0.72, sieht: 12,             // Abstand und Tempo beim Umkreisen; halber Winkel, in dem man ihn ansieht, bis zu diesem Abstand
  sturm: { ab: 10, tempo: 6.9, ruf: 0.42, dauer: 2.4, nah: 1.75 },               // ruf: so lange hört man ihn, bevor er losläuft
  geblendet: 1.7, mehr: 1.7, schreck: 0.12,                                        // so lange steht er geblendet, so viel mehr trifft ihn; so lange muss man ihn ansehen
  schnitte: { hiebe: [0.36, 0.66], dauer: 1.05, weite: 2.05, bogen: 0.9 }, weg: { tempo: 7, dauer: 0.75 }, pause: [1.3, 1.6], versatz: 1.7, brennt: 26,
};
const RUHE = 0, RUF = 1, STURM = 2, SCHNITT = 3, WEG = 4, BLIND = 5, NAME = ['jagen', 'zielen', 'zielen', 'erholen', 'erholen', 'laden'];
const ton = (G, g, name, o = {}) => { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, ...o }); };
const eigen = Object.assign(Object.create(LAEUFER.eigen), {
  vorsichtig: true,
  async laden() {},
  bauen(G, g) {
    g.schweife = [0, 1].map(() => G.effekte.schweif('#8fb4d8', 0.16)); g.hK = ['R', 'L'].map(s => g.held.innen.getObjectByName('Middle3' + s) || g.held.innen.getObjectByName('Wrist' + s)); g.kopfK = g.held.innen.getObjectByName('Head') || g.held.innen;
    einfaerben(g.held, { Kleidung: [0.88, 0.62, 0.72, 0.9], Haut: [0.8, 0.75, 0.9, 1.1], Haar: [1, 0.6, 0.65, 0.75] });
    for (const m of g.augen) { m.color.set('#0a0f14'); m.emissiveMap = null; m.emissive.set('#9cc8ff'); m.roughness = 0.2; m.needsUpdate = true; }
  },
  wecken(G, g) { Object.assign(g, { ph: RUHE, pt: 0, matt: 0, blickT: 0, stT: zw(1, 2.4), sichtT: 0, sicht: false, kreisR: zw(...WERTE.kreis), seite: Math.random() < 0.5 ? 1 : -1, hieb: 0, rauchT: 0, hell: 1, brennT: 0, a0: 0 }); },
  schlafen(G, g) { g.ph = RUHE; for (const s of g.schweife) s.an = false; },
  erwacht() {}, kontakt() {}, unbeirrt() { return false; },
  faktor(G, g) { return g.matt > 0 ? WERTE.mehr : 1; },
  steht(g) { return g.ph === STURM || g.ph === BLIND || g.ph === WEG; },
  treffer(G, g, n, info) { if (g.ph === RUHE && info.reaktion !== 'keine') g.stT = Math.max(g.stT, 0.8); return false; },
  sterben(G, g) { g.ph = RUHE; for (const s of g.schweife) s.an = false; G.effekte.rauch(g.rumpf.clone(), { n: 12, farbe: '#20242c', groesse: 1, dauer: 1.6, tempo: 1.2 }); ton(G, g, 'nacht_faucht', { pegel: 0.6 }); },
  phase(G, g, ph) {
    g.ph = ph; g.pt = 0; g.t = 0; g.zustand = NAME[ph]; const h = g.held, voll = true;
    if (ph === RUF) { ton(G, g, 'nacht_faucht'); h.spiele('Laeufer_Ansage', { voll, ein: 0.12, aus: 0.1, tempo: 1.7, halten: true }); }
    else if (ph === STURM) h.spiele('Laeufer_Sturm', { voll, ein: 0.08, aus: 0.1, schleife: true, tempo: 1.1 });
    else if (ph === SCHNITT) { h.spiele('Laeufer_Schnitte', { voll, ein: 0.08, aus: 0.2, tempo: 1.15 }); g.hieb = 0; }
    else if (ph === WEG) { h.spiele('Laeufer_Satz', { voll, ein: 0.05, aus: 0.2 }); g.fluchtA = null; }
    else if (ph === BLIND) { g.matt = WERTE.geblendet; h.spiele('Laeufer_Keuchen', { voll, ein: 0.08, aus: 0.25, schleife: true, tempo: 1.2 }); ton(G, g, 'nacht_schreck'); G.effekte.funken(g.kopf.clone(), '#bfe0ff', 8, 1.6, 0.4); }
    else if (h.einmal && /^Laeufer_/.test(h.einmal.name)) h.einmalStop();
  },
  // Sieht ihn ein Held an? Blick der Figur, nah genug und freie Sicht (0,15 s gemerkt)
  angesehen(G, g) { return (G._helden || []).some(h => !h.tot && h.blick != null && Math.hypot(g.p.x - h.fuss.x, g.p.z - h.fuss.z) < WERTE.sieht && Math.abs(wd(Math.atan2(g.p.x - h.fuss.x, g.p.z - h.fuss.z), h.blick)) < WERTE.blick && g.sicht); },
  denken(G, g, dt, H, d, zuHeld, verloren) {
    const W = WERTE, S = W.sturm, N = W.schnitte; g.gast_ = false; let ziel = null, tempo = 0, blick = zuHeld, dreh = 11; const vor = (a, v) => { ziel = V(g.p.x + Math.sin(a) * 5, g.p.y, g.p.z + Math.cos(a) * 5); tempo = v; blick = a; };
    if ((g.sichtT -= dt) <= 0) { g.sichtT = 0.15; g.sicht = !verloren && d < W.sicht && G.freiZu(g.p, H, 1.2); } g.stT -= dt; if (g.ph !== RUHE) g.pt += dt; if (g.zustand === 'jagen' && g.ph !== RUHE) this.phase(G, g, RUHE);
    const an = this.angesehen(G, g); g.blickT = klemm(g.blickT + (an ? dt : -2 * dt), 0, 1.5);
    const L = imLicht(G, g.p), hL = imLicht(G, H, 0.4); if (L) { g.brennT += dt; g.leben -= W.brennt * dt; g.zeigen = Math.max(g.zeigen, 1); if (g.leben <= 0) { G.sterben(g, V(g.p.x - L.p.x, 0, g.p.z - L.p.z).normalize()); return { ziel, tempo, blick, dreh }; } if (g.ph !== WEG && g.ph !== BLIND) { this.phase(G, g, WEG); g.fluchtA = Math.atan2(g.p.x - L.p.x, g.p.z - L.p.z); } }
    if (g.ph === RUF) { dreh = 12; if (an && g.blickT > W.schreck) this.phase(G, g, BLIND); else if (g.pt >= S.ruf) this.phase(G, g, STURM); }
    else if (g.ph === STURM) {
      if (an && g.blickT > W.schreck && d > 1.2) { this.phase(G, g, BLIND); return { ziel: null, tempo: 0, blick, dreh: 0 }; }
      if (d < S.nah) this.phase(G, g, SCHNITT); else if (hL || g.pt > S.dauer || verloren) { this.phase(G, g, WEG); } else { const q = G.umweg(g, H, H); vor(Math.atan2(q.x - g.p.x, q.z - g.p.z), S.tempo); }
    } else if (g.ph === SCHNITT) {
      dreh = g.pt < N.hiebe[0] - 0.12 ? 8 : 2; if (d > 1.5 && g.pt < N.hiebe[1] && !verloren) { ziel = H; tempo = 3.2; }
      if (g.hieb < N.hiebe.length && g.pt >= N.hiebe[g.hieb]) { g.hieb++; ton(G, g, 'laeufer_schnitt', { pegel: 0.8 }); for (const h of G._helden || []) { const x = h.fuss.x - g.p.x, z = h.fuss.z - g.p.z, l = Math.hypot(x, z); if (h.tot || l > N.weite || Math.abs(wd(Math.atan2(x, z), g.blick)) > N.bogen || Math.abs(h.fuss.y - g.p.y) > 1) continue; this.schlag(G, g, h, 1, l > 0.05 ? V(x / l, 0, z / l) : V(0, 0, 1), 0.45); } }
      if (g.pt >= N.dauer) this.phase(G, g, WEG);
    } else if (g.ph === WEG) {
      if (g.fluchtA == null) g.fluchtA = [0, 0.7, -0.7, 1.3, -1.3].map(k => zuHeld + Math.PI + k * g.seite).find(k => this.gehbar(G, g, k, 1.8)) ?? zuHeld + Math.PI;
      if (this.gehbar(G, g, g.fluchtA, 1)) { vor(g.fluchtA, W.weg.tempo); blick = zuHeld; } else g.fluchtA += 0.9 * g.seite; if (g.pt >= W.weg.dauer && !L) { this.phase(G, g, RUHE); g.stT = zw(W.pause[0], W.pause[0] + W.pause[1]); g.seite = Math.random() < 0.5 ? 1 : -1; }
    } else if (g.ph === BLIND) { dreh = 0; if (g.matt <= 0) { this.phase(G, g, WEG); g.fluchtA = null; } }
    else if (verloren) { ziel = g.platz?.p || null; tempo = 2.6; if (ziel && Math.hypot(ziel.x - g.p.x, ziel.z - g.p.z) < 1) ziel = null; else if (ziel) blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); }
    else ({ ziel, tempo, blick, dreh } = this.schleichen(G, g, dt, H, d, zuHeld, an, hL));
    return { ziel, tempo, blick, dreh };
  },
  // Kreist hinter den Rücken des Helden. Wird er angesehen, weicht er zurück und eilt zur Seite aus dem Blick
  schleichen(G, g, dt, H, d, zuHeld, an, hL) {
    const W = WERTE, S = W.sturm; let ziel = null, tempo = W.tempo, blick = zuHeld, dreh = 9; const h = (G._helden || []).find(x => x.id === g.zielId) || G._helden?.[0], geh = a => { ziel = V(g.p.x + Math.sin(a) * 3, g.p.y, g.p.z + Math.cos(a) * 3); };
    if (!g.sicht || d > 13) { ziel = G.umweg(g, H, H); blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); if (this.dunkel(G, g, blick)) return { ziel, tempo, blick, dreh }; }
    const von = Math.atan2(g.p.x - H.x, g.p.z - H.z), ruecken = (h?.blick ?? von) + Math.PI, r = wd(ruecken, von), hinten = Math.abs(r) < 0.95;
    if (!hL && !an && hinten && d < S.ab && Math.abs(H.y - g.p.y) < 1.2 && g.stT <= 0 && G.uhr - (G.nachtZuletzt ?? -9) > W.versatz && g.sicht) { G.nachtZuletzt = G.uhr; this.phase(G, g, RUF); return { ziel: null, tempo: 0, blick, dreh: 12 }; }
    // Steht man ihm lange gegenüber oder an einer Wand, kommt er auch von vorn, dann aber langsam genug, um ihn zu blenden
    if (!hL && g.stT < -7 && d < S.ab && g.sicht) { g.stT = 0; G.nachtZuletzt = G.uhr; this.phase(G, g, RUF); return { ziel: null, tempo: 0, blick, dreh: 12 }; }
    if (!hinten) g.seite = r > 0 ? 1 : -1; const soll = g.kreisR + (an ? 1.8 : 0), quer = zuHeld - g.seite * (Math.PI / 2 + klemm((soll - d) * 0.4, -0.9, 0.9)); if (an) tempo = W.tempo * 1.1; else if (hinten) tempo = 2.4;
    const a = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2].map(k => quer + k).find(k => this.gehbar(G, g, k) && this.dunkel(G, g, k)); if (a != null) { g.gier = g.gier == null ? a : g.gier + klemm(wd(a, g.gier), -7 * dt, 7 * dt); geh(g.gier); if (tempo > 3) blick = g.gier; } else { g.seite *= -1; tempo = 0; }
    return { ziel, tempo, blick, dreh };
  },
  dunkel(G, g, a) { return !imLicht(G, V(g.p.x + Math.sin(a) * 1.4, g.p.y, g.p.z + Math.cos(a) * 1.4), 0.4); },
  bild(G, g, dt) {
    if (g.gast_ && g.ph !== RUHE) g.pt += dt; g.matt = Math.max(0, g.matt - dt); if (g.ph !== RUHE && (g.tot || !NAME.slice(1).includes(g.zustand))) { g.ph = RUHE; if (/^Laeufer_/.test(g.held.einmal?.name || '')) g.held.einmalStop(); } g.ganz = g.ph !== RUHE;
    const hell = g.tot ? 0 : g.matt > 0 ? 0.05 : g.ph === RUF ? 5 : g.ph === STURM ? 6 : 1.1; g.hell += (hell - g.hell) * Math.min(1, dt * 12); for (const m of g.augen) m.emissive.setRGB(0.34 * g.hell, 0.58 * g.hell, 1.0 * g.hell);
    const an = !g.tot && g.ph === SCHNITT && WERTE.schnitte.hiebe.some(h => g.pt > h - 0.14 && g.pt < h + 0.08); g.schweife.forEach((s, i) => { s.an = an; const k = g.hK[i]; if (an && k) { k.updateWorldMatrix(true, false); const p = k.getWorldPosition(V()); s.lage(p, p.clone().add(V(Math.sin(g.blick) * 0.2, -0.06, Math.cos(g.blick) * 0.2))); } s.bild(dt); });
    if (!(dt > 0) || g.tot || G.kamera.position.distanceToSquared(g.p) > 1600) return;
    if ((g.rauchT -= dt) <= 0) { const L = imLicht(G, g.p); g.rauchT = L ? 0.05 : g.tempo > 2 ? 0.13 : 0.4; G.effekte.rauch(V(g.p.x, g.p.y + (L ? 1 : 0.25), g.p.z), { n: L ? 3 : 1, farbe: L ? '#4a4038' : '#1a1e26', groesse: L ? 0.7 : 0.6, dauer: L ? 0.9 : 1.1, tempo: 0.5 }); if (L) G.effekte.funken(g.rumpf.clone(), '#ffb45a', 2, 1.4, 0.4); }
  },
  warnOrt(G, g) { g.kopfK.updateWorldMatrix(true, false); return g.kopfK.getWorldPosition(V()); },
  stand(g) { return { ...(g.ph ? { k: g.ph, t: r2(g.pt) } : {}), ...(g.matt > 0 ? { m: r2(g.matt) } : {}) }; },
  standNehmen(g, o) { g.gast_ = true; const k = o.k || RUHE; if (k !== g.ph || Math.abs(g.pt - (o.t || 0)) > 0.25) { g.ph = k; g.pt = o.t || 0; } g.matt = o.m || 0; },
});
export const NACHTGAENGER = {
  titel: 'Nachtgänger', figur: 'laeufer', eigen, leben: 62, lauf: WERTE.tempo, schaden: 15, groesse: 1.0, wucht: 0.45, xp: 45, standhaft: false, reichweite: 2.0, waffe: false, dreh: 11, augen: '#9cc8ff', ton: 'wusch', pause: [1, 1],
  gang: { stand: 'Laeufer_Stand', gehen: 'Laeufer_Gang', laufen: 'Laeufer_Lauf', stufen: [1.6, 2.8] }, fern: { weite: WERTE.sicht },
  hinweis: { text: 'Nachtgänger', unter: 'Hörst du ihn, dreh dich um. Angesehen ist er wehrlos, und Feuer meidet er' },
  angriffe: [{ clip: 'Laeufer_Schnitte', von: 0, bis: 1.05, tempo: 1, kontakt: 0.36 }],
};
