// Der Siecher: ein Kranker aus dem Hospiz, prall gefüllt mit faulem Wasser. Er watschelt langsam heran, stößt mit dem Bauch und speit einen
// Strahl auf einer angekündigten Bahn. Schwer verletzt beginnt sein Bauch zu glühen: er rennt los (dann trifft ihn jeder Schlag härter), und
// wenn er fällt oder ankommt, bläht er sich auf. Der Kreis am Boden zeigt, wie weit es spritzt, wenn er platzt.
//   Das trifft auch andere Gegner, tötet sie aber nicht: der letzte Schlag gehört dem Helden. Steht ein zweiter Siecher darin, glüht der los.
//   Bläht er sich auf, hält ihn nichts mehr an, harte Treffer schieben ihn aber noch ein Stück weg. Kam er lebend an, kann man ihn in dieser
//   Zeit noch besiegen (Erfahrung, Beute); danach nimmt er keinen Schaden mehr.
// gegner.js kennt ihn als Art mit eigen und fern (eigen.denken); eigen.letzter fängt den tödlichen Treffer ab, sterben() ruft er selbst.
// Im Raum rechnet der Gastgeber; der Stand trägt das Speien (k, w), das Aufblähen (p) und das Glühen (b), Gäste zeigen dasselbe Bild.
import * as T from 'drei';
import { R, GRUPPE_GEGNER } from '../physik.js?v=n0.122';
import * as toene from './toene_datei.js?v=n0.122';
import { kruegeLaden, Guss, GISCHT, DUNST } from './faulwasser.js?v=n0.122';

const { texture, uniform, vec3 } = T.TSL, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), r2 = x => Math.round(x * 100) / 100;
const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = u => { u = klemm(u, 0, 1); return u * u * (3 - 2 * u); }, wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), zw = (a, b) => a + Math.random() * (b - a);
export const WERTE = {
  sicht: 24, halt: 1.35,             // so weit sieht er, so nah bleibt er stehen (m)
  speien: { weite: [2.7, 7.6], ab: 0.3, fest: 0.3, los: 0.95, dauer: 0.5, ende: 2.3, laenge: [3.6, 8], breite: 0.62, schaden: 0.75, pause: [3.4, 2],   // Zeiten im Clip (s): Bahn zu sehen, Richtung fest (vor los), Strahl; Schaden als Anteil
    lache: { orte: [0.55, 0.93], r: 0.9, dauer: 4.5 } },
  prall: { ab: 0.45, sammeln: 0.8, tempo: 3.4, dreh: 2.3, dauer: 7, nah: 1.6, mehr: 1.5 },   // ab diesem Anteil Leben; Wendigkeit beim Rennen; so viel mehr trifft ihn
  platzen: { nach: 1.3, r: 2.6, schaden: 1.75, rand: 0.6, gegner: 45, schub: 2.6, lache: { r: 1.9, dauer: 5.5 } },   // rand: Anteil am Rand des Kreises
};
const LAUT = { siech_atem: 0.75 }, GLUT = [1.0, 0.80, 0.13];
function ton(G, g, name) { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, pegel: LAUT[name] ?? 1 }); }
const knochen = (g, n) => g.held.innen.getObjectByName(n) || g.held.innen;

const eigen = {
  async laden(G, loader) { G.guss ||= new Guss(G); try { await kruegeLaden(G, loader); } catch (e) { console.warn('Krug fehlt', e); } },
  bauen(G, g) {
    g.kopfK = knochen(g, 'Head'); const B = g.bauch = g.held.innen.getObjectByName('Bauch') || null; g.bauchP = V(); if (B) g.bauchO = B.position.clone();
    g.bauchK = G.welt.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -60, 0)); g.bauchK.userData = { kapsel: true };
    g.bauchC = G.welt.createCollider(R.ColliderDesc.ball(0.33 * g.w.groesse).setCollisionGroups(GRUPPE_GEGNER), g.bauchK); g.bauchC.setEnabled(false);
    G.handles.set(g.bauchC.handle, { puppe: g, teil: 'rumpf' });   // der Bauch steht vor der Kapsel: Geschosse treffen ihn, Helden laufen nicht hinein (gegner.js nimmt ihn beim eigenen Schritt aus)
    // Glühen von innen: das Leuchtbild der Haut bekommt eine eigene Farbe, das Aufleuchten beim Treffer bleibt am ganzen Körper
    g.glut = uniform(new T.Color(0, 0, 0)); g.held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.emissiveMap && m.emissiveNode && g.mats.includes(m)) { const t = m.emissiveMap; m.emissiveMap = null; m.emissiveNode = m.emissiveNode.add(texture(t).r.mul(vec3(g.glut))); m.color.multiplyScalar(1.4); m.needsUpdate = true; } });
    g.bahn = G.effekte.zeichen?.neu({ art: 'bahn', farbe: '#c0202c', breite: WERTE.speien.breite * 2 }); g.kreis_ = G.effekte.zeichen?.neu({ art: 'warn', farbe: '#c0202c', r: WERTE.platzen.r });
  },
  wecken(G, g) {
    Object.assign(g, { kt: -1, pl: -1, prall: false, fertig: false, prallT: 0, sw: 0, sl: 5, gelegt: false, getroffen: null, wegT: 0, seiteT: 0, sichtT: 0, sicht: false, spT: 1.5 + Math.random() * 1.5, atemT: 1 + Math.random() * 3, leer: 0, blaeh: 1, wab: V(), wabV: V(), bauchAlt: null, letzteR: null });
    this.strahlWeg(G, g); if (g.bauch) { g.bauch.position.copy(g.bauchO); g.bauch.scale.setScalar(1); }
  },
  schlafen(G, g) { g.bauchC.setEnabled(false); g.kt = g.pl = -1; this.strahlWeg(G, g); for (const z of [g.bahn, g.kreis_]) if (z) z.an = false; },
  erwacht(G, g) { ton(G, g, 'siech_atem'); },
  faktor(G, g) { return g.pl >= 0 && g.leben <= 0 ? 0 : g.prall ? WERTE.prall.mehr : 1; },
  kontakt() {},
  unbeirrt(g) { return g.pl >= 0; },   // beim Aufblähen hält ihn nichts mehr auf (Betäuben, Festhalten)

  treffer(G, g, n, info) {
    if (info.reaktion !== 'keine') { g.wabV.addScaledVector(info.richtung || V(), Math.min(1.6, 0.5 + n * 0.02)); if (info.punkt) G.effekte.splitter?.(info.punkt, { n: g.prall ? 9 : 4, farbe: GISCHT, tempo: 2.4, dauer: 0.5, groesse: 0.05, stoff: 'wasser' }); }
    return false;
  },
  // Der tödliche Treffer: true beim ersten Mal (besiegt), danach schiebt ihn ein harter Schlag nur noch weg
  letzter(G, g, info) {
    g.leben = 0; const r = info.richtung, hart = info.reaktion === 'um' || info.reaktion === 'schwer' || (info.wucht ?? 0) >= 0.85; if (r) { g.letzteR = V(r.x, 0, r.z); if (info.reaktion !== 'keine') G.schub(g, r, hart ? WERTE.platzen.schub : 0.8); }
    if (g.fertig) return false; g.fertig = true; if (g.pl < 0) this.aufblaehen(G, g); return true;
  },
  aufblaehen(G, g, von = 0) {
    G.abbrechen(g); g.betaeubt = 0; g.wurzel = null; g.angriff = null; g.pl = von; g.kt = -1; g.zustand = 'zielen'; g.t = 0; g.zeigen = 0;
    g.held.spiele('Siech_Platzen', { von, voll: true, ein: 0.1, aus: 0.3, halten: true }); if (von < 0.2) ton(G, g, 'siech_blaeht');
  },
  // Platzt (jeder im Raum zeigt es selbst, Schaden macht nur der Gastgeber); gerufen aus sterben()
  sterben(G, g) {
    const W = WERTE.platzen, fx = G.effekte, K = G.kruege, y = K?.boden(g.p.x, g.p.y, g.p.z) ?? g.p.y, p = g.bauchP.lengthSq() ? g.bauchP.clone() : V(g.p.x, g.p.y + 1, g.p.z), echt = !g.gast_;
    g.kt = g.pl = -1; g.leer = 1e-3; this.strahlWeg(G, g); g.bauchC.setEnabled(false);
    toene.spiele('siech_platzt', { p }); G.guss.spritzen(p, { krone: 2.3, boden: y, n: 20, gross: 1.5, tempo: 5, tropfen: 44, streu: 0.25 });
    fx.splitter?.(p, { n: 14, farbe: '#4a1216', tempo: 5, dauer: 0.9, groesse: 0.07, stoff: 'blut' }); fx.rauch?.(p, { n: 9, farbe: DUNST, groesse: 1.3, dauer: 1.6, tempo: 1.8 }); fx.ring?.(V(g.p.x, y + 0.04, g.p.z), GISCHT, W.r, 0.4);
    K?.lachen.push({ x: g.p.x, y, z: g.p.z, r: W.lache.r, t: 0, dauer: W.lache.dauer, schaden: g.w.schaden * 0.22, ab: 0.6, echt });
    if (!echt) return;
    for (const h of G._helden || []) {
      const x = h.fuss.x - g.p.x, z = h.fuss.z - g.p.z, l = Math.hypot(x, z); if (h.tot || l > W.r + 0.1 || Math.abs(h.fuss.y - g.p.y) > 1.6 || !G.freiZu(g.p, h.fuss, 1)) continue;
      G.beiTreffer?.({ schaden: Math.round(g.w.schaden * W.schaden * (1 - (1 - W.rand) * l / W.r) * zw(0.92, 1.08)), richtung: l > 0.05 ? V(x / l, 0, z / l) : V(0, 0, 1), wucht: 1.4, schwer: true, von: g, ziel: h.id ?? null });
    }
    for (const o of G.liste) {   // andere Gegner im Kreis: wirft sie um, der letzte Schlag bleibt dem Helden
      const x = o.p.x - g.p.x, z = o.p.z - g.p.z, l = Math.hypot(x, z); if (o === g || !o.aktiv || o.tot || o.leben <= 1 || l > W.r + o.radius || Math.abs(o.p.y - g.p.y) > 1.6) continue;
      const f = G.schadenFaktor(o, {}) || 1, r = l > 0.05 ? V(x / l, 0, z / l) : V(0, 0, 1); G.stoss(o, r, 1.6); G.schaden(o, Math.min(W.gegner, (o.leben - 1) / f), { richtung: r, wucht: 1.4, reaktion: 'um', leuchten: 0.7 });
    }
  },

  // ---------- Denken (nur beim Gastgeber): jagen, zielen (speit oder bläht sich auf), laden (kommt zu sich), erholen ----------
  denken(G, g, dt, H, d, zuHeld, verloren) {
    const W = WERTE, w = g.w, S = W.speien, P = W.prall; g.gast_ = false; let ziel = null, tempo = 0, blick = zuHeld, dreh = w.dreh;
    if (g.pl >= 0) {
      if (g.zustand !== 'zielen') this.aufblaehen(G, g, g.pl);   // übernommen, als der Gastgeber ging
      if ((g.pl += dt) >= W.platzen.nach) G.sterben(g, g.letzteR || V(-Math.sin(g.blick), 0, -Math.cos(g.blick)));
      return { ziel, tempo, blick, dreh: 0 };
    }
    if (g.leben <= 0) { this.aufblaehen(G, g); return { ziel, tempo, blick, dreh: 0 }; }
    if ((g.sichtT -= dt) <= 0) { g.sichtT = 0.2; g.sicht = !verloren && d < W.sicht && G.freiZu(g.p, H, 1.3); }
    if ((g.atemT -= dt) <= 0) { g.atemT = 4 + Math.random() * 5; ton(G, g, 'siech_atem'); }
    g.spT -= dt;
    if (g.zustand === 'zielen') {
      g.kt = g.t += dt; dreh = g.t < S.los - S.fest ? 2.8 : 0;
      if (dreh) { g.sw = g.blick; const l = klemm(d + 1.4, ...S.laenge), a = V(g.p.x, g.p.y + 1, g.p.z), h = G.kruege?.strahl(a, { x: Math.sin(g.sw), y: 0, z: Math.cos(g.sw) }, l); g.sl = h == null ? l : Math.max(1.5, h); }
      if (g.t >= S.los) this.strahlTrifft(G, g);
      if (g.t >= S.los + S.dauer) { g.zustand = 'laden'; g.t = 0; }
    } else if (g.zustand === 'laden') {
      dreh = 0.8; if ((g.t += dt) >= S.ende - S.los - S.dauer) { g.zustand = 'jagen'; g.t = 0; }
    } else if (g.zustand === 'erholen') {
      dreh = g.prall ? 3 : 1.6; if ((g.t -= dt) <= 0) { g.zustand = 'jagen'; g.t = 0; g.pause = Math.max(g.pause, 0.4 + Math.random() * 0.6); }
    } else {
      const ab = Math.abs(wd(zuHeld, g.blick)), um = () => { const q = G.umweg(g, H, H); if (q !== H || !g.sicht) blick = Math.atan2(q.x - g.p.x, q.z - g.p.z); return q; };
      if (!g.prall && g.leben <= w.leben * P.ab) {   // jetzt ist er zu voll: krümmt sich, dann rennt er los
        g.prall = true; g.prallT = 0; g.zustand = 'erholen'; g.t = P.sammeln; g.held.spiele('Siech_Platzen', { von: 0, bis: 0.62, tempo: 0.85, voll: true, ein: 0.12, aus: 0.3 }); ton(G, g, 'siech_prall');
      }
      else if (g.prall) {
        // er rennt dahin, wohin er schaut, und wendet nur träge: ein Schritt zur Seite, und er läuft vorbei
        dreh = P.dreh; g.prallT += dt; if (!verloren) um(); if (ab < 1.9 || d > 2.6) { ziel = V(g.p.x + Math.sin(g.blick) * 3, g.p.y, g.p.z + Math.cos(g.blick) * 3); tempo = P.tempo; }
        if ((d < P.nah && Math.abs(H.y - g.p.y) < 1.5 && !verloren) || g.prallT > P.dauer) this.aufblaehen(G, g);
      }
      else if (verloren) { ziel = g.platz?.p || null; tempo = 1.2; if (ziel && Math.hypot(ziel.x - g.p.x, ziel.z - g.p.z) < 1) ziel = null; else if (ziel) blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); }
      else if (g.sicht && d <= w.reichweite - 0.1 && ab < 0.5 && g.pause <= 0) { G.angreifen(g); ton(G, g, 'siech_stoss'); }
      else if (g.sicht && d >= S.weite[0] && d <= S.weite[1] && ab < 0.3 && g.pause <= 0 && g.spT <= 0 && Math.abs(H.y - g.p.y) < 1.2 && G.uhr - (G.guss.zuletzt ?? -9) > 0.8) {
        G.guss.zuletzt = G.uhr; g.spT = S.pause[0] + S.ende + Math.random() * S.pause[1]; g.zustand = 'zielen'; g.t = 0; g.kt = 0; g.sw = g.blick; g.getroffen = null; g.held.spiele('Siech_Speien', { voll: true, ein: 0.14, aus: 0.3 }); ton(G, g, 'siech_wuergt');
      }
      else if (d > W.halt || !g.sicht) { ziel = um(); tempo = d > 9 ? w.lauf * 1.25 : w.lauf; }
    }
    return { ziel, tempo, blick, dreh };
  },
  // Der Strahl läuft in dauer s die Bahn entlang; jeden Helden trifft er höchstens einmal
  strahlTrifft(G, g) {
    const S = WERTE.speien, u = (g.t - S.los) / S.dauer / 0.7, bis = this.weit(g, u) + 0.35, x = Math.sin(g.sw), z = Math.cos(g.sw);
    for (const h of G._helden || []) {
      const dx = h.fuss.x - g.p.x, dz = h.fuss.z - g.p.z, l = dx * x + dz * z, q = Math.abs(dx * z - dz * x), id = h.id ?? 'ich'; if (h.tot || l < 0.2 || l > bis || q > S.breite + 0.15 || Math.abs(h.fuss.y - g.p.y) > 1.3 || g.getroffen?.has(id)) continue;
      (g.getroffen ||= new Set()).add(id); G.beiTreffer?.({ schaden: Math.round(g.w.schaden * S.schaden * (1 - (g.schwaechung || 0)) * zw(0.9, 1.1)), richtung: V(x, 0, z), wucht: 0.5, schwer: false, von: g, ziel: h.id ?? null });
    }
  },
  weit(g, u) { return Math.min(g.sl, 1.5 + (g.sl - 1.5) * klemm(u, 0, 1)); },

  // ---------- je Bild (alle im Raum) ----------
  bild(G, g, dt) {
    const S = WERTE.speien, P = WERTE.platzen, B = g.bauch; if (g.gast_) { if (g.kt >= 0) g.kt += dt; if (g.pl >= 0) g.pl = Math.min(P.nach, g.pl + dt); }
    if (g.zustand !== 'zielen' || g.tot) g.kt = -1;
    if (g.leer > 0) g.leer += dt; g.bz = (g.bz || 0) + dt;
    const nah = G.kamera.position.distanceToSquared(g.held.huelle.position) < 900, k = g.w.groesse;
    if (B) { B.parent.updateWorldMatrix(true, false); B.parent.localToWorld(g.bauchP.copy(g.bauchO)); g.bauchP.x += Math.sin(g.blick) * 0.07 * k; g.bauchP.z += Math.cos(g.blick) * 0.07 * k; } else g.bauchP.set(g.p.x, g.p.y + 1, g.p.z);
    const c = !g.tot && g.zustand !== 'lauern' || !g.tot && !g.liegt; if (g.bauchC.isEnabled() !== c) g.bauchC.setEnabled(c); if (c) g.bauchK.setTranslation(g.bauchP, false);
    this.zeichen(G, g); this.strahl(G, g, dt); if (B && (nah || g.leer)) this.bauchBild(g, dt, B);
    // Glühen: stetig, höchstens ein sanftes Atmen (barrierefrei)
    const a = g.leer ? Math.max(0, 1 - g.leer * 5) * 7 : g.pl >= 0 ? 2.4 + 5.6 * glatt(g.pl / P.nach) : g.prall ? 2.1 + 0.5 * Math.sin(g.bz * 5) : g.kt >= 0 ? 0.2 + 1.0 * glatt(g.kt / S.los) : 0.12; g.glutA = (g.glutA ?? 0) + (a - (g.glutA ?? 0)) * Math.min(1, dt * 9); g.glut.value.setRGB(...GLUT).multiplyScalar(g.glutA);
    if (dt > 0 && nah && (g.prall || g.pl >= 0) && Math.random() < dt * 7) G.effekte.splitter?.(V(g.bauchP.x + zw(-0.2, 0.2), g.bauchP.y - 0.25, g.bauchP.z + zw(-0.2, 0.2)), { n: 2, farbe: GISCHT, tempo: 0.5, dauer: 0.7, groesse: 0.05, stoff: 'wasser' });
  },
  zeichen(G, g) {
    const S = WERTE.speien, b = g.bahn, c = g.kreis_;
    if (b) { b.an = g.kt > S.ab && g.kt < S.los + S.dauer; if (b.an) { b.p.set(g.p.x + Math.sin(g.sw) * 0.5, g.p.y, g.p.z + Math.cos(g.sw) * 0.5); b.blick = g.sw; b.laenge = g.sl; b.u = klemm((g.kt - S.ab) / (S.los - S.ab), 0, 1); b.kraft = 1; } }
    if (c) { c.an = g.pl >= 0 && !g.tot; if (c.an) { c.p.copy(g.p); c.u = klemm(0.25 + 0.75 * g.pl / WERTE.platzen.nach, 0, 1); c.kraft = Math.min(1, g.pl * 6); } }
  },
  // Feder zwischen Bauch und Becken: er schwappt beim Gehen und bei Treffern nach, atmet, bläht sich auf und fällt zusammen
  bauchBild(g, dt, B) {
    const S = WERTE.speien, t = g.bz, ort = this._o ||= V(), q = this._q ||= new T.Quaternion(); B.parent.localToWorld(ort.copy(g.bauchO));
    if (dt > 0) {
      if (!g.bauchAlt || g.bauchAlt.distanceToSquared(ort) > 0.25) (g.bauchAlt ||= V()).copy(ort); const n = Math.min(4, Math.ceil(dt / 0.012)), h = Math.min(dt, 0.05) / n; g.wab.add(g.bauchAlt).sub(ort);   // Masse bleibt zurück
      for (let i = 0; i < n; i++) { g.wabV.addScaledVector(g.wab, -210 * h).multiplyScalar(Math.max(0, 1 - 8 * h)); g.wab.addScaledVector(g.wabV, h); } g.wab.clampLength(0, 0.045); g.bauchAlt.copy(ort);
    }
    const w = this._w ||= V(); w.copy(g.wab).applyQuaternion(B.parent.getWorldQuaternion(q).invert()).divideScalar(B.parent.getWorldScale(this._s ||= V()).x); B.position.copy(g.bauchO).add(w);
    let s = 1 + 0.018 * Math.sin(t * 1.9 + g.samen * 6); if (g.prall) s = 1.10 + 0.03 * Math.sin(t * 5);
    if (g.kt >= 0) s += g.kt < S.los ? 0.11 * glatt((g.kt - 0.25) / 0.55) : 0.11 - 0.20 * glatt((g.kt - S.los) / 0.3); if (g.pl >= 0) s = 1.08 + 0.30 * glatt(g.pl / WERTE.platzen.nach) ** 1.4;
    g.blaeh += (s - g.blaeh) * Math.min(1, dt * 12);
    if (g.leer) { const u = 1 - Math.exp(-g.leer * 11), x = g.blaeh + (0.8 - g.blaeh) * u; B.scale.set(x, x, g.blaeh + (0.42 - g.blaeh) * u); } else { const y = 1 - klemm(w.y * 2.2, -0.05, 0.05); B.scale.set(g.blaeh * (2 - y), g.blaeh * y, g.blaeh); }
  },
  strahlWeg(G, g) { if (g.strang) { G.guss?.gib(g.strang); g.strang = null; } },
  mund(g, v = V()) { g.kopfK.updateWorldMatrix(true, false); g.kopfK.getWorldPosition(v); const k = g.w.groesse; v.x += Math.sin(g.blick) * 0.13 * k; v.z += Math.cos(g.blick) * 0.13 * k; v.y += 0.03 * k; return v; },
  strahl(G, g, dt) {
    const S = WERTE.speien, t = g.kt - S.los, F = G.guss; if (g.kt < 0) { g.gelegt = 0; if (g.strang) this.strahlWeg(G, g); return; }
    if (t < 0) { if (dt > 0 && g.kt > 0.4 && Math.random() < dt * 14) G.effekte.splitter?.(this.mund(g), { n: 2, farbe: GISCHT, tempo: 0.7, dauer: 0.6, groesse: 0.045, stoff: 'wasser' }); return; }
    const a = this.mund(g); if (!g.strang && t < S.dauer * 0.7) { g.strang = F.nimm(); toene.spiele('siech_speit', { p: a }); }
    const u = klemm(t / (S.dauer * 0.7), 0, 1), l = this.weit(g, u), x = Math.sin(g.sw), z = Math.cos(g.sw), hoehe = G.kruege?.boden(g.p.x + x * l, g.p.y, g.p.z + z * l) ?? g.p.y, e = V(g.p.x + x * l, hoehe + 0.04, g.p.z + z * l), aus = klemm((t - S.dauer * 0.55) / (S.dauer * 0.4), 0, 1);
    const ort = f => { const p = a.clone().lerp(e, f); p.y = a.y + (e.y - a.y) * f ** 1.9; const s = 0.09 * f * Math.sin(f * 8 - t * 24); p.y += 0.05 * f * (1 - f) * Math.sin(f * 14 - t * 31); p.x += z * s; p.z -= x * s; return p; };
    if (g.strang) { g.strang.form(Array.from({ length: 9 }, (_, i) => ort(i / 8)), f => (0.024 + 0.055 * f) * (1 + 0.45 * Math.sin(f * 23 - t * 38) * f) * (1 - 0.6 * aus) + 0.004); g.strang.U.alpha.value = 0.74; g.strang.U.von.value = aus * 0.9; if (aus >= 1) this.strahlWeg(G, g); }
    if (dt > 0 && aus < 0.6) {
      for (let i = this.zahl(g, 170, dt); i > 0; i--) F.wa.schlaege.setzen({ p: ort(zw(0.15, 1)), v: V(x * zw(3, 6), zw(-0.4, 0.6), z * zw(3, 6)), groesse: zw(0.22, 0.62), dauer: zw(0.22, 0.42), fall: 5, ab: 0.1, dreh: 6, deck: 0.85 });
      if (Math.random() < dt * 40) G.effekte.splitter?.(ort(zw(0.1, 0.8)), { n: 3, farbe: GISCHT, tempo: 1.6, dauer: 0.6, groesse: 0.07, stoff: 'wasser', richtung: V(x, 0, z) });
      if (Math.random() < dt * 26) F.spritzen(e, { krone: zw(0.5, 0.8), n: 2, gross: 0.55, tempo: 2.2, tropfen: 6 });
    }
    S.lache.orte.forEach((o, i) => { if (g.gelegt > i || u < o) return; g.gelegt = i + 1; const q = g.sl * o, px = g.p.x + x * q, pz = g.p.z + z * q, y = G.kruege?.boden(px, g.p.y, pz); if (y != null) G.kruege.lachen.push({ x: px, y, z: pz, r: S.lache.r, t: 0, dauer: S.lache.dauer, schaden: g.w.schaden * 0.2, ab: 0.7, echt: !g.gast_ }); });
  },
  zahl(g, n, dt) { g.rest = Math.min(12, (g.rest || 0) + n * dt * (globalThis.HANDY ? 0.5 : 1)); const k = Math.floor(g.rest); g.rest -= k; return k; },
  warnOrt(G, g) { return V(g.bauchP.x + Math.sin(g.blick) * 0.3, g.bauchP.y + 0.1, g.bauchP.z + Math.cos(g.blick) * 0.3); },

  stand(g) { return { ...(g.kt >= 0 ? { k: r2(g.kt), w: [r2(g.sw), r2(g.sl)] } : {}), ...(g.pl >= 0 ? { p: r2(g.pl) } : {}), ...(g.prall ? { b: 1 } : {}) }; },
  standNehmen(g, o) {
    g.gast_ = true; g.prall = !!o.b; g.kt = o.k == null ? -1 : g.kt >= 0 && Math.abs(g.kt - o.k) < 0.25 ? g.kt : o.k; if (o.w) [g.sw, g.sl] = o.w;
    g.pl = o.p == null ? -1 : g.pl >= 0 && Math.abs(g.pl - o.p) < 0.25 ? g.pl : o.p;
  },
};

export const SIECHER = {
  titel: 'Aufgedunsener Siecher', figur: 'siecher', eigen, leben: 150, lauf: 1.55, schaden: 17, groesse: 1.08, wucht: 1.3, xp: 60, standhaft: true, kippt: false, reichweite: 1.95,
  waffe: false, dreh: 2.6, ton: 'wusch', fest: 0.3,
  gang: { stand: 'Siech_Stand', gehen: 'Siech_Gang', laufen: 'Siech_Hast', rueck: 'Siech_Rueck', stufen: [2.0, 2.9] },
  hinweis: { text: 'Aufgedunsener Siecher', unter: 'Glüht sein Bauch, geh weg: Er platzt, auch zwischen seinen Gefährten' },
  fern: { weite: WERTE.sicht },
  angriffe: [{ clip: 'Siech_Stoss', von: 0, bis: 1.7, tempo: 1, kontakt: 0.8, bogen: 0.75, warn: 0.45, dreh: 2.2, fest: 0.3 }],
};
