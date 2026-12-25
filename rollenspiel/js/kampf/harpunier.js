// Der Harpunier: hält Abstand, hebt die Harpune über die Schulter und wirft sie an einem Seil. Am Boden liegt die Bahn, kurz vor dem Wurf steht sie fest.
//   Trifft er, spannt sich das Seil und er reißt den Helden zu sich heran, auf blankem Eis weit.
//   Trifft er nicht, steckt die Harpune fest: Er zerrt sie zurück und ist so lange offen (mehr Schaden). Wer die steckende Harpune zerschlägt, nimmt sie
//   ihm für eine Weile ganz, dann bleibt ihm nur der Seilhaken.
// Baut auf den Wegen des Maskierten Läufers auf (gehbar, frei, boden). Im Raum rechnet der Gastgeber; der Stand trägt Abschnitt (k), Zeit (t), Bahn (w) und Ort der Harpune (h).
import * as T from 'drei';
import { R, NUR_WELT, GRUPPE_GEGNER } from '../physik.js?v=n0.125';
import * as toene from './toene_datei.js?v=n0.125';
import { LAEUFER } from './laeufer.js?v=n0.125';
import { geraetLaden, ueberziehen, einfaerben, teilHolen } from './ueberzug.js?v=n0.125';
import { Seil } from './kettenbild.js?v=n0.125';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), r2 = x => Math.round(x * 100) / 100, klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = u => { u = klemm(u, 0, 1); return u * u * (3 - 2 * u); }, wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), VORN = V(0, 0, 1);
export const WERTE = {
  sicht: 26, weite: [4.5, 15.5], platz: [7.5, 12],
  zielen: 1.25, fest: 0.32, tempo: 27, laenge: 17, breit: 0.42, schaden: 1,     // hebt so lange, davon steht die Bahn so lange fest (s); Flug m/s; halbe Breite
  zug: 0.34, wucht: 4.6, zugSchaden: 0.35,                                        // so lange spannt sich das Seil, dann der Ruck
  steckt: 2.3, mehr: 1.5, pause: [1.5, 1.6], ohne: 7,                             // Harpune steckt; ohne Harpune bleibt er so lange
  zurueck: { nah: 4, dauer: 1.1, pause: 6 },
};
const RUHE = 0, ZIELEN = 1, FLUG = 2, ZUG = 3, STECKT = 4;
const ton = (G, g, name, o = {}) => { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, ...o }); };
const eigen = Object.assign(Object.create(LAEUFER.eigen), {
  vorsichtig: true,
  async laden(G, loader) { await geraetLaden(G, loader); },
  bauen(G, g) {
    ueberziehen(g.held, G.fjord?.kragen_knecht); einfaerben(g.held, { Kleidung: [0.55, 0.72, 0.86, 1.02] });
    const h = teilHolen(G, 'harpune'); if (h) { g.held.waffeAn('harpune', h, 'R'); g.held.waffeZeigen(['harpune']); } g.harp = teilHolen(G, 'harpune') || new T.Group(); g.harp.visible = false; G.szene.add(g.harp);
    g.handK = g.held.innen.getObjectByName('Griff_R') || g.held.innen; g.linkeK = g.held.innen.getObjectByName('Griff_L') || g.handK; g.hand = V(); g.linke = V(); g.seil = new Seil(G.szene);
    g.bahn = G.effekte.zeichen?.neu({ art: 'bahn', farbe: '#c0202c', breite: WERTE.breit * 2 }); g.hp = V(); g.hr = V(0, 0, 1);
    // Die steckende Harpune ist ein Ziel für sich
    g.stabK = G.welt.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -60, 0)); g.stabK.userData = { kapsel: true };
    g.stabC = G.welt.createCollider(R.ColliderDesc.ball(0.42).setCollisionGroups(GRUPPE_GEGNER).setSensor(false), g.stabK); g.stabC.setEnabled(false); G.handles.set(g.stabC.handle, { puppe: g, teil: 'stab', fest: true });
  },
  wecken(G, g) { Object.assign(g, { ph: RUHE, pt: 0, sw: 0, sl: 10, offen: 0, ohne: 0, wT: 0.8 + Math.random(), sichtT: 0, sicht: false, seite: Math.random() < 0.5 ? 1 : -1, seiteT: 0, zurT: 0, zurBis: -9, opfer: null }); this.heim(G, g); },
  schlafen(G, g) { this.heim(G, g); g.seil.aus(); if (g.bahn) g.bahn.an = false; },
  heim(G, g) { g.harp.visible = false; g.stabC.setEnabled(false); g.seil.aus(); g.held.waffeZeigen(g.ohne > 0 ? [] : ['harpune']); },
  erwacht() {}, kontakt() {}, unbeirrt() { return false; },
  faktor(G, g, info) { return g.ph === STECKT ? WERTE.mehr : 1; },
  steht(g) { return g.ph === STECKT || g.ph === ZUG; },
  // Ein Treffer nahe an der steckenden Harpune zerschlägt sie, harte Treffer brechen das Zielen ab (gegner.js taumeln)
  treffer(G, g, n, info) {
    if (g.ph === STECKT && info.punkt && info.punkt.distanceTo(g.hp) < 0.75 && g.p.distanceTo(g.hp) > 1.6) this.zerschlagen(G, g);
    return false;
  },
  zerschlagen(G, g) { G.effekte.splitter(g.hp.clone(), { n: 22, farbe: '#4a3724', tempo: 3.6, dauer: 0.8, groesse: 0.07 }); ton(G, g, 'einschlag_holz'); g.ohne = WERTE.ohne; this.phase(G, g, RUHE); g.zustand = 'taumeln'; g.t = 1; G.meldung = { text: 'Die Harpune ist hin', unter: 'Er muss sich eine neue holen' }; },
  sterben(G, g) { g.ph = RUHE; this.heim(G, g); if (g.bahn) g.bahn.an = false; },

  phase(G, g, ph) {
    g.ph = ph; g.pt = 0; const h = g.held;
    if (ph === ZIELEN) { g.zustand = 'zielen'; h.spiele('Zauber_Feuerball_Start', { voll: false, ein: 0.18, aus: 0.2, halten: true }); ton(G, g, 'harpune_hebt', { pegel: 0.8 }); g.sw = g.blick; }
    else if (ph === FLUG) { g.zustand = 'laden'; h.spiele('Zauber_Feuerball_Wurf', { voll: true, ein: 0.04, aus: 0.25 }); ton(G, g, 'harpune_wurf'); h.waffeZeigen([]); g.harp.visible = true; g.hp.copy(this.handOrt(g)); g.hp.y = g.p.y + 1.45; g.hr.set(Math.sin(g.sw), 0, Math.cos(g.sw)); g.flog = 0; }
    else if (ph === ZUG) { g.zustand = 'laden'; ton(G, g, 'harpune_seil'); h.spiele('Magier_Schaufel', { voll: true, ein: 0.08, aus: 0.25, tempo: 1.3 }); }
    else if (ph === STECKT) { g.zustand = 'laden'; h.spiele('Magier_Heben', { voll: true, ein: 0.15, aus: 0.25, tempo: 0.6 }); }
    else { if (['zielen', 'laden'].includes(g.zustand)) g.zustand = 'jagen'; this.heim(G, g); }
  },
  handOrt(g) { g.handK.updateWorldMatrix(true, false); return g.handK.getWorldPosition(g.hand); },
  bahnFrei(G, g, a, max) { let l = max; for (const s of [-0.2, 0.2]) l = Math.min(l, this.frei(G, { x: g.p.x + Math.cos(a) * s, y: g.p.y + 1.3, z: g.p.z - Math.sin(a) * s }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, max)); return l; },

  denken(G, g, dt, H, d, zuHeld, verloren) {
    const W = WERTE, w = g.w; g.gast_ = false; let ziel = null, tempo = 0, blick = zuHeld, dreh = w.dreh; g.ohne = Math.max(0, g.ohne - dt); g.wT -= dt; g.pt += dt;
    if ((g.sichtT -= dt) <= 0) { g.sichtT = 0.18; g.sicht = !verloren && d < W.sicht && G.freiZu(g.p, H, 1.2); }
    if (g.ph !== RUHE && !['zielen', 'laden'].includes(g.zustand)) this.phase(G, g, RUHE);   // aus dem Tritt gebracht
    if (g.ph === ZIELEN) {
      const fest = g.pt > W.zielen - W.fest; dreh = 0;
      if (!fest) { const hv = G.heldV(g.zielId), k = (W.fest + d / W.tempo) * 0.6, a = Math.atan2(H.x + hv.x * k - g.p.x, H.z + hv.z * k - g.p.z); g.sw += klemm(wd(a, g.sw), -4.5 * dt, 4.5 * dt); g.hy = klemm((H.y - g.p.y) / Math.max(2, d), -0.6, 0.6); g.sl = Math.min(W.laenge, this.bahnFrei(G, g, g.sw, W.laenge)); }
      else if (!g.warnte) { g.warnte = true; const p = this.handOrt(g); G.effekte.blitz(p, '#ff3b2f', 0.95, 0.3); G.effekte.funken(p, '#ff6a4a', 6, 1.8, 0.3); }
      blick = g.sw; dreh = 12; if (verloren && !fest) this.phase(G, g, RUHE); else if (g.pt >= W.zielen) { g.warnte = false; this.phase(G, g, FLUG); }
    } else if (g.ph === FLUG) {
      dreh = 0; const s = W.tempo * dt, vor = g.hp.clone(); g.hp.addScaledVector(g.hr, s); g.hp.y += (g.hy || 0) * s - 1.1 * dt; g.flog += s;
      const h = this.trifft(G, g, vor); if (h) { g.opfer = h.id ?? null; this.schlag(G, g, h, W.schaden, g.hr.clone(), 0.2); this.phase(G, g, ZUG); }
      else { const r = g.hp.clone().sub(vor), l = r.length(), f = this.frei(G, vor, r.divideScalar(l || 1), l + 0.1); if (f < l + 0.09 || g.flog > W.laenge) { g.hp.copy(vor).addScaledVector(r, Math.min(f, l)); this.stecken(G, g); } }
    } else if (g.ph === ZUG) {
      dreh = 6; const h = (G._helden || []).find(x => (x.id ?? null) === g.opfer); if (!h || h.tot) this.phase(G, g, RUHE);
      else { g.hp.set(h.fuss.x, h.fuss.y + 1.15, h.fuss.z); if (g.pt >= W.zug) { const x = g.p.x - h.fuss.x, z = g.p.z - h.fuss.z, l = Math.hypot(x, z) || 1; if (l > 2.4) G.beiTreffer?.({ schaden: Math.round(w.schaden * W.zugSchaden), richtung: V(x / l, 0, z / l), wucht: W.wucht * klemm((l - 1.6) / 6, 0.45, 1), schwer: true, von: g, ziel: h.id ?? null }); ton(G, g, 'harpune_ruck'); this.phase(G, g, RUHE); g.wT = W.pause[0] + Math.random() * W.pause[1] + 0.8; g.pause = Math.min(g.pause, 0.35); } }
    } else if (g.ph === STECKT) {
      dreh = 3; blick = Math.atan2(g.hp.x - g.p.x, g.hp.z - g.p.z); if (g.pt >= W.steckt) { this.phase(G, g, RUHE); g.wT = W.pause[0] + Math.random() * W.pause[1]; ton(G, g, 'harpune_seil', { pegel: 0.6 }); }
    } else if (g.zustand === 'erholen') { if ((g.t -= dt) <= 0) { g.zustand = 'jagen'; g.pause = Math.max(g.pause, 0.6); }
    } else {
      const ab = Math.abs(wd(zuHeld, g.blick)), hin = (a, l) => V(g.p.x + Math.sin(a) * l, g.p.y, g.p.z + Math.cos(a) * l), Z = W.zurueck, kann = !(g.ohne > 0);
      if (kann !== !!g.held.waffen.harpune?.halter.visible) g.held.waffeZeigen(kann ? ['harpune'] : []);
      if (verloren) { ziel = g.platz?.p || null; tempo = 1.4; if (ziel && Math.hypot(ziel.x - g.p.x, ziel.z - g.p.z) < 1) ziel = null; else if (ziel) blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); }
      else if (g.sicht && G.uhr < g.zurBis) { const a = [0, 0.7, -0.7, 1.3, -1.3].map(k => zuHeld + Math.PI + k * g.seite).find(k => this.gehbar(G, g, k, 1.5)); if (a == null) g.zurBis = -9; else { ziel = hin(a, 2); tempo = 2.7; } }
      else if (g.sicht && kann && d < Z.nah && G.uhr > g.zurT) { g.zurT = G.uhr + Z.pause; g.zurBis = G.uhr + Z.dauer; }
      else if (g.sicht && (d < W.weite[0] || !kann)) { if (d <= w.reichweite - 0.1 && ab < 0.5) { if (g.pause <= 0) G.angreifen(g); } else { ziel = G.umweg(g, H, H); tempo = w.lauf; if (ziel !== H) blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); } }
      else if (g.sicht && d <= W.weite[1] && ab < 0.3 && g.wT <= 0 && G.uhr - (G.harpZuletzt ?? -9) > 1.2 && Math.abs(H.y - g.p.y) < 0.55 * d) { if (this.bahnFrei(G, g, zuHeld, d) >= d - 0.8) { G.harpZuletzt = G.uhr; this.phase(G, g, ZIELEN); } else { ziel = G.umweg(g, H, H); tempo = w.lauf; } }
      else if (!g.sicht || d > W.platz[1]) { ziel = G.umweg(g, H, H); tempo = d > 13 ? w.lauf : 2; if (ziel !== H || !g.sicht) blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); }
      else { if ((g.seiteT -= dt) <= 0) { g.seiteT = 1.4 + Math.random() * 2; if (Math.random() < 0.6) g.seite *= -1; } const a = zuHeld + g.seite * (d < W.platz[0] ? 1.95 : 1.45); if (this.gehbar(G, g, a, 1.4)) { ziel = hin(a, 1.6); tempo = 1.3; } else g.seite *= -1; }
    }
    return { ziel, tempo, blick, dreh };
  },
  trifft(G, g, vor) {
    for (const h of G._helden || []) { if (h.tot) continue; const dx = h.fuss.x - vor.x, dz = h.fuss.z - vor.z, l = dx * g.hr.x + dz * g.hr.z, q = Math.abs(dx * g.hr.z - dz * g.hr.x); if (l < -0.2 || l > WERTE.tempo / 60 + 0.5 || q > WERTE.breit + 0.12 || g.hp.y < h.fuss.y - 0.1 || g.hp.y > h.fuss.y + 1.95) continue; return h; }
    return null;
  },
  stecken(G, g) {
    const y = this.boden(G, g.hp.x, g.p.y + 1, g.hp.z); if (g.flog > WERTE.laenge && y != null) g.hp.y = y + 0.3; G.effekte.splitter(g.hp.clone(), { n: 9, farbe: '#dfe9f0', tempo: 2.6, dauer: 0.6, groesse: 0.05 }); toene.spiele('einschlag_holz', { p: g.hp, pegel: 0.6 });
    this.phase(G, g, STECKT); g.stabK.setTranslation(g.hp, true); g.stabC.setEnabled(true);
  },

  bild(G, g, dt) {
    const W = WERTE; g.ganz = false; if (g.gast_ && g.ph !== RUHE) { g.pt += dt; if (g.ph === FLUG) g.hp.addScaledVector(g.hr, W.tempo * dt); }
    if (g.tot) return; const b = g.bahn, x = Math.sin(g.sw), z = Math.cos(g.sw);
    if (b) { b.an = g.ph === ZIELEN; if (b.an) { b.p.set(g.p.x + x * 0.5, g.p.y, g.p.z + z * 0.5); b.blick = g.sw; b.laenge = Math.max(1, g.sl - 0.5); b.u = klemm(g.pt / W.zielen, 0, 1); } }
    if (g.ph === FLUG || g.ph === ZUG || g.ph === STECKT) {
      this.handOrt(g); g.linkeK.updateWorldMatrix(true, false); g.linkeK.getWorldPosition(g.linke); g.harp.visible = true; g.harp.position.copy(g.hp).addScaledVector(g.hr, g.ph === ZUG ? -0.5 : -1.1); const q = g.hr.clone(); if (g.ph === STECKT) q.y = -0.28; g.harp.quaternion.setFromUnitVectors(VORN, q.normalize());
      const ende = V(0, 0, -0.7).applyQuaternion(g.harp.quaternion).add(g.harp.position), l = ende.distanceTo(g.hand); g.seil.stellen(g.hand, ende, g.ph === ZUG ? 0.02 : g.ph === FLUG ? 0.05 * l : Math.max(0.03, 0.10 * l * (0.6 + 0.4 * Math.sin(g.pt * 7))));
    } else if (g.seil.im.visible) g.seil.aus();
  },
  warnOrt(G, g) { return this.handOrt(g).clone(); },
  stand(g) { return { ...(g.ph ? { k: g.ph, t: r2(g.pt), w: [r2(g.sw), r2(g.sl)] } : {}), ...(g.ph > ZIELEN ? { h: [r2(g.hp.x), r2(g.hp.y), r2(g.hp.z)] } : {}), ...(g.ohne > 0 ? { o: 1 } : {}) }; },
  standNehmen(g, o) {
    g.gast_ = true; const k = o.k || RUHE, alt = g.ph; g.ohne = o.o ? 1 : 0; if (o.w) [g.sw, g.sl] = o.w; if (k !== alt) { g.ph = k; g.pt = o.t || 0; g.hr.set(Math.sin(g.sw), 0, Math.cos(g.sw)); g.held.waffeZeigen(k > ZIELEN || g.ohne ? [] : ['harpune']); if (k <= ZIELEN) { g.harp.visible = false; g.stabC.setEnabled(false); } if (k === STECKT && o.h) { g.stabK.setTranslation({ x: o.h[0], y: o.h[1], z: o.h[2] }, true); g.stabC.setEnabled(true); } }
    if (o.h) g.hp.set(...o.h);
  },
});
export const HARPUNIER = {
  titel: 'Harpunier', figur: 'knecht', eigen, leben: 86, lauf: 3.0, schaden: 17, groesse: 1.03, wucht: 0.6, xp: 60, standhaft: false, wehr: 2, reichweite: 2.0,
  waffe: false, dreh: 5, ton: 'wusch', pause: [1.1, 1.1], gang: { stand: 'Idle_2', gehen: 'Walk', laufen: 'Run', rueck: 'Walk_Back' }, fern: { weite: WERTE.sicht },
  hinweis: { text: 'Harpunier', unter: 'Lauf quer zur Bahn. Steckt seine Harpune fest, ist er offen' },
  angriffe: [{ clip: 'Sword_Slash', von: 0, bis: 0.8, tempo: 0.7, kontakt: 0.32, clips: [['Feind_Rueckhand', 12]] }],
};
