// Der Krugwerfer: ein Maskierter, der sich im Hospiz als Pfleger ausgibt. Er hebt mit beiden Armen einen Tonkrug voll faulem Wasser über den
// Kopf und wirft ihn im hohen Bogen. Der Kreis am Boden wandert mit dem Helden mit und steht kurz vor dem Wurf fest: wer dann weitergeht,
// steht nicht mehr darin. Danach bleibt für ein paar Sekunden eine Lache.
//   Seine Schwachstelle ist der erhobene Krug: wer ihn trifft, oder den Mann hart genug, zerschlägt ihn über seinem eigenen Kopf.
//   Er läuft nicht davon: nur ab und zu ein paar Schritte zurück, danach schlägt er mit dem Handrücken zu und bleibt in Reichweite.
// gegner.js kennt ihn als Art mit eigen und fern; eigen.denken ersetzt das Denken des Schützen mit Pistole. Flug, Scherben und Lachen: faulwasser.js.
// Im Raum rechnet der Gastgeber; der Stand trägt das Ausholen (k), das Ziel (z) und den letzten Wurf oder Bruch (e), Gäste zeigen denselben Flug.
import * as T from 'drei';
import { R, GRUPPE_GEGNER } from '../physik.js?v=n0.122';
import * as toene from './toene_datei.js?v=n0.122';
import { Kruege } from './faulwasser.js?v=n0.122';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), HOCH = V(0, 1, 0), r2 = x => Math.round(x * 100) / 100;
const klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = u => { u = klemm(u, 0, 1); return u * u * (3 - 2 * u); }, wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const WERTE = {
  weite: [4.2, 17], sicht: 26,     // so nah und so weit wirft er (m); so weit sieht er
  platz: [7, 12],                  // in diesem Abstand bleibt er gern und geht langsam zur Seite
  greifen: 0.33, oben: 0.62, los: 1.267, ende: 2.4,   // Clip Pfleger_Wurf (s): Krug in der Hand, über dem Kopf, Wurf, wieder frei
  fest: 0.22,                      // so lange vor dem Wurf steht das Ziel fest
  flug: [0.72, 0.03], vorhalt: 0.5, vorhaltBis: 2.6,   // Flugzeit (s, dazu je m), Anteil des Laufs, den er vorausahnt, höchstens so viele m
  pause: [1.2, 1.5], abstand: 0.9, // zwischen zwei Würfen (s, dazu bis zu), zwischen den Würfen zweier Krugwerfer
  zurueck: { nah: 4, dauer: 1.2, pause: 6.5 },         // Schritte zurück: ab welcher Nähe, wie lange, wie oft höchstens
  bruch: { hart: 30, leben: 38, taumeln: 1.7 },        // so harte Treffer zerschlagen den Krug, so viel kostet es ihn, so lange taumelt er
};
const LAUT = { pfleger_atem: 0.8, krug_wurf: 0.9 };
function ton(G, g, name) { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, pegel: LAUT[name] ?? 1 }); }
const knochen = (g, n) => g.held.innen.getObjectByName(n) || g.held.innen;
const hebt = g => g.zustand === 'zielen' && g.kt >= WERTE.greifen;

const eigen = {
  async laden(G, loader) {
    try { G.kruege ||= new Kruege(G, (await loader.loadAsync(new URL('../../../modelle/figuren56/krug.glb', import.meta.url).href)).scene); }
    catch (e) { console.warn('Krug fehlt', e); }
  },
  bauen(G, g) {
    g.haende = ['R', 'L'].map(s => [knochen(g, 'Wrist' + s), knochen(g, 'Middle1' + s)]); g.krugP = V(); g.krugQ = new T.Quaternion();
    g.krugC = G.welt.createCollider(R.ColliderDesc.ball(0.2).setTranslation(0, -60, 0).setCollisionGroups(GRUPPE_GEGNER)); g.krugC.setEnabled(false);
    G.handles.set(g.krugC.handle, { puppe: g, teil: 'kopf', fest: true });   // zählt immer als Schwachstelle, egal wie hoch
    for (const m of g.augen) { m.color.set('#7a1219'); m.emissiveMap = null; m.emissive.set('#a3141d'); m.roughness = 0.16; m.needsUpdate = true; }   // große Glasaugen: ganz rot statt nur ein glimmender Rand
    g.held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^Kleidung/.test(m.name) && !g.hell?.has(m)) { (g.hell ||= new Set()).add(m); m.color.multiplyScalar(1.22); } });   // helles Leinen
  },
  wecken(G, g) { Object.assign(g, { kt: -1, zielP: null, ev: [0], evN: 0, zurueckT: 0, zurueckBis: -9, seite: Math.random() < 0.5 ? 1 : -1, seiteT: 0, sichtT: 0, sicht: false, atemT: 1 + Math.random() * 3 }); },
  schlafen(G, g) { g.krugC.setEnabled(false); g.kt = -1; g.zielP = null; },
  erwacht(G, g) { ton(G, g, 'pfleger_atem'); },
  faktor() { return 1; },
  kontakt() {},
  steht(g) { return hebt(g); },   // leichte Treffer werfen ihn beim Heben nicht aus dem Tritt

  treffer(G, g, n, info) {
    if (!hebt(g) || info.reaktion === 'keine') return false;
    const amKrug = info.punkt && g.krugC.isEnabled() && g.krugP.distanceTo(info.punkt) < 0.36;
    if (!amKrug && n < WERTE.bruch.hart && info.reaktion !== 'schwer' && info.reaktion !== 'um') return false;
    return this.bruch(G, g);
  },
  // Der Krug zerspringt über seinem Kopf (true: das war zu viel für ihn)
  bruch(G, g) {
    const B = WERTE.bruch; this.ergiessen(G, g, true); g.leben -= B.leben; g.zeigen = Math.max(g.zeigen, 4); g.leuchten = 1;
    if (g.leben <= 0) return true;
    G.abbrechen(g); g.betaeubt = 0; g.held.spiele(g.held.hat('Treffer_Schwer_Vorn') ? 'Treffer_Schwer_Vorn' : 'Treffer_Schwer', { voll: true, ein: 0.05, aus: 0.4, tempo: 0.8 }); g.wurzel = null;
    g.zustand = 'taumeln'; g.t = B.taumeln; g.pause = 1.2; ton(G, g, 'pfleger_atem');
    return false;
  },
  ergiessen(G, g, echt) {
    const p = g.krugP.clone(), y = G.kruege?.boden(g.p.x, g.p.y, g.p.z) ?? g.p.y, b = V(g.p.x, y, g.p.z);
    g.kt = -1; g.zielP = null; if (echt) g.ev = [g.ev[0] + 1, 1, r2(p.x), r2(p.y), r2(p.z)];
    G.kruege?.zerbrechen(p, b, { schaden: g.w.schaden, von: g, echt, r: 1.05, nach: 1.1 });
  },

  // ---------- Denken (nur beim Gastgeber), Zustände wie beim Schützen: jagen, zielen (holt aus), laden (schwingt nach), erholen ----------
  denken(G, g, dt, H, d, zuHeld, verloren) {
    const W = WERTE, w = g.w, K = G.kruege; g.gast_ = false; let ziel = null, tempo = 0, blick = zuHeld, dreh = w.dreh;
    if ((g.sichtT -= dt) <= 0) { g.sichtT = 0.2; g.sicht = !verloren && d < W.sicht && G.freiZu(g.p, H, 1.45); }
    if ((g.atemT -= dt) <= 0) { g.atemT = 5 + Math.random() * 6; ton(G, g, 'pfleger_atem'); }
    if (g.zustand === 'zielen') {
      g.kt = g.t += dt; dreh = g.t < W.los - W.fest ? 5 : 0;
      if (g.t < W.los - W.fest) {
        const hv = G.heldV(g.zielId), T_ = W.flug[0] + W.flug[1] * d, k = Math.min(1, W.vorhaltBis / Math.max(0.01, Math.hypot(hv.x, hv.z) * T_ * W.vorhalt)) * T_ * W.vorhalt, Z = g.zielP ||= V(H.x, H.y, H.z);
        const x = H.x + hv.x * k, z = H.z + hv.z * k, y = K?.boden(x, H.y, z) ?? H.y; Z.lerp(V(x, y, z), 1 - Math.exp(-dt * 9));
      }
      if (!g.ruft && g.t >= W.los - 0.19) { g.ruft = true; ton(G, g, 'krug_wurf'); }
      if (verloren && g.t < W.greifen) { this.lassen(g); } else if (g.t >= W.los) this.wurf(G, g);
    } else if (g.zustand === 'laden') {
      dreh = 2; if ((g.t += dt) >= W.ende - W.los) { g.zustand = 'jagen'; g.t = 0; }
    } else if (g.zustand === 'erholen') {
      if ((g.t -= dt) <= 0) { g.zustand = 'jagen'; g.t = 0; g.pause = Math.max(g.pause, 0.5); }
    } else {
      const Z = W.zurueck, ab = Math.abs(wd(zuHeld, g.blick)), hin = (a, l) => V(g.p.x + Math.sin(a) * l, g.p.y, g.p.z + Math.cos(a) * l);
      if (verloren) { ziel = g.platz?.p || null; tempo = 1.3; if (ziel && Math.hypot(ziel.x - g.p.x, ziel.z - g.p.z) < 1) ziel = null; else if (ziel) blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); }
      else if (g.sicht && G.uhr < g.zurueckBis) {   // ein paar Schritte zurück, schräg am Hindernis vorbei
        const a = [0, 0.7, -0.7, 1.3, -1.3].map(k => zuHeld + Math.PI + k * g.seite).find(k => this.gehbar(G, g, hin(k, 1.6))); if (a == null) g.zurueckBis = -9; else { ziel = hin(a, 2); tempo = 2.4; }
      }
      else if (g.sicht && d < Z.nah && G.uhr > g.zurueckT) { g.zurueckT = G.uhr + Z.pause; g.zurueckBis = G.uhr + Z.dauer; }
      else if (g.sicht && d < W.weite[0]) {   // steht der Held vor ihm: Schlag mit dem Handrücken
        if (d <= w.reichweite - 0.1 && ab < 0.5) { if (g.pause <= 0) G.angreifen(g); } else { ziel = H; tempo = w.lauf; }
      }
      else if (g.sicht && d <= W.weite[1] && ab < 0.35 && g.pause <= 0 && K && G.uhr - (K.zuletzt ?? -9) > W.abstand && this.passt(G, g, H)) {
        K.zuletzt = G.uhr; g.zustand = 'zielen'; g.t = 0; g.kt = 0; g.zielP = null; g.held.spiele('Pfleger_Wurf', { voll: true, ein: 0.14, aus: 0.3 }); g.ruft = false; ton(G, g, 'krug_heben');
      }
      else if (!g.sicht || d > W.platz[1] || g.engT > G.uhr) { ziel = G.umweg(g, H, H); tempo = d > 9 ? w.lauf : Math.min(w.lauf, 1.9); if (ziel !== H || !g.sicht) blick = Math.atan2(ziel.x - g.p.x, ziel.z - g.p.z); }
      else {   // guter Abstand: langsam zur Seite, dabei Blick auf den Helden
        if ((g.seiteT -= dt) <= 0) { g.seiteT = 1.6 + Math.random() * 2; if (Math.random() < 0.6) g.seite *= -1; }
        const q = hin(zuHeld + g.seite * (d < W.platz[0] ? 1.9 : 1.45), 1.5); if (this.gehbar(G, g, q)) { ziel = q; tempo = 1.25; } else g.seite *= -1;
      }
    }
    return { ziel, tempo, blick, dreh };
  },
  // Weg frei und dahinter Boden auf etwa gleicher Höhe (je Gegner höchstens alle 0,15 s neu geprüft)
  gehbar(G, g, q) {
    const C = g.gehC ||= new Map(), k = Math.round(Math.atan2(q.x - g.p.x, q.z - g.p.z) * 5), a = C.get(k); if (a && G.uhr - a.u < 0.15) return a.ja;
    const y = G.kruege?.boden(q.x, g.p.y, q.z), ja = y != null && Math.abs(y - g.p.y) < 0.6 && G.gangFrei(g.p, q, g); C.set(k, { u: G.uhr, ja }); return ja;
  },
  // Passt ein Bogen zwischen ihn und den Helden? Sonst geht er eine Weile näher heran
  passt(G, g, H) {
    if (G.uhr < (g.bogenT ?? 0)) return false; const y = G.kruege.boden(H.x, H.y, H.z) ?? H.y; if (H.y - y > 2) return false;
    if (G.kruege.bogen(V(g.p.x + Math.sin(g.blick) * 0.3, g.p.y + 2.1 * g.w.groesse, g.p.z + Math.cos(g.blick) * 0.3), V(H.x, y + 0.15, H.z)) != null) return true;
    g.bogenT = G.uhr + 0.5; g.engT = G.uhr + 1.2; return false;
  },
  lassen(g) { g.zustand = 'jagen'; g.t = 0; g.kt = -1; g.zielP = null; g.held.einmalStop(); },
  wurf(G, g) {
    const W = WERTE, K = G.kruege, a = g.krugP.clone(), b = g.zielP.clone(), d = Math.hypot(b.x - a.x, b.z - a.z), dauer = W.flug[0] + W.flug[1] * d, h = K.bogen(a, V(b.x, b.y + 0.15, b.z)) ?? 0.8;
    K.werfen({ a, b, h, dauer, schaden: g.w.schaden * (1 - (g.schwaechung || 0)), von: g, echt: true, wucht: g.w.wucht });
    g.ev = [g.ev[0] + 1, 0, ...[a.x, a.y, a.z, b.x, b.y, b.z, h, dauer].map(r2)]; g.evT = G.uhr;
    g.kt = -1; g.zielP = null; g.zustand = 'laden'; g.t = 0; g.pause = W.pause[0] + Math.random() * W.pause[1] + W.ende - W.los;
  },
  sterben(G, g) { if (hebt(g)) this.ergiessen(G, g, false); g.krugC.setEnabled(false); g.kt = -1; g.zielP = null; ton(G, g, 'pfleger_atem'); },

  // ---------- je Bild (alle im Raum): Krug zwischen den Händen, Ziel am Boden ----------
  bild(G, g, dt) {
    const K = G.kruege, W = WERTE; if (g.gast_ && g.kt >= 0) g.kt += dt;
    if (g.zustand !== 'zielen' || g.tot) { g.kt = -1; g.zielP = null; }
    const an = K && hebt(g); if (an) {
      const [[wr, mr], [wl, ml]] = g.haende; for (const o of [mr, ml]) o.updateWorldMatrix(true, false);
      const r = mr.getWorldPosition(this._a ||= V()), l = ml.getWorldPosition(this._b ||= V()), v = r.clone().sub(wr.getWorldPosition(this._c ||= V())).add(l.clone().sub(wl.getWorldPosition(this._d ||= V()))).normalize();
      const u = glatt((g.kt - W.greifen - 0.12) / (W.oben - W.greifen - 0.12)); g.krugP.copy(r).lerp(l, 0.5 * u); g.krugP.y -= 0.12 * (1 - u); g.krugP.addScaledVector(v, 0.03 * u);
      g.krugQ.setFromUnitVectors(HOCH, v.multiplyScalar(0.6 * u).addScaledVector(HOCH, 1).normalize()); K.hand.push({ p: g.krugP, q: g.krugQ });
    }
    const c = an && g.kt > W.oben - 0.1; if (g.krugC.isEnabled() !== !!c) g.krugC.setEnabled(!!c); if (c) g.krugC.setTranslation(g.krugP);
    if (K && g.zielP && g.kt > 0.4) K.marken.push([g.zielP.x, g.zielP.y, g.zielP.z, 0.55 * klemm(g.kt / W.los, 0, 1)]);
  },

  stand(g) { return { ...(g.kt >= 0 ? { k: r2(g.kt) } : {}), ...(g.zielP ? { z: [r2(g.zielP.x), r2(g.zielP.y), r2(g.zielP.z)] } : {}), ...(g.ev[0] ? { e: g.ev, ...(g.ev[1] === 0 ? { t: r2(g.gruppe.uhr - g.evT) } : {}) } : {}) }; },
  standNehmen(g, o) {
    const G = g.gruppe; g.gast_ = true; g.kt = o.k == null ? -1 : g.kt >= 0 && Math.abs(g.kt - o.k) < 0.25 ? g.kt : o.k; g.zielP = o.z ? (g.zielP || V()).set(...o.z) : null;
    if (!o.e || o.e[0] === g.evN) return; g.evN = o.e[0]; g.ev = o.e; g.evT = -9; const [, art, ...e] = o.e;
    if (art === 1) { g.krugP.set(e[0], e[1], e[2]); this.ergiessen(G, g, false); }
    else if (o.t < e[7]) G.kruege?.werfen({ a: V(e[0], e[1], e[2]), b: V(e[3], e[4], e[5]), h: e[6], dauer: e[7], t: o.t, von: g, echt: false });
  },
};

export const KRUGWERFER = {
  titel: 'Maskierter Pfleger', figur: 'pfleger', eigen, leben: 95, lauf: 2.7, schaden: 15, groesse: 1.05, wucht: 0.6, xp: 55, standhaft: false, wehr: 2, reichweite: 2.0,
  waffe: false, dreh: 4.5, augen: '#c4222e', ton: 'wusch', pause: [1.0, 1.0],
  gang: { stand: 'Pfleger_Stand', gehen: 'Pfleger_Gang', laufen: 'Run', rueck: 'Pfleger_Rueck', stufen: [2.3, 3.2] },
  spitze: ['LowerArmR', 0.2, 0.36],
  hinweis: { text: 'Maskierter Pfleger', unter: 'Zerschlag ihm den Krug, solange er ihn über den Kopf hebt' },
  fern: { weite: WERTE.sicht },
  angriffe: [{ clip: 'Sword_Slash', von: 0, bis: 0.8, tempo: 0.7, kontakt: 0.32, clips: [['Feind_Rueckhand', 12]] }],
};
