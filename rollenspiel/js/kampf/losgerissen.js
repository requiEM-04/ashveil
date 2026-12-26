// Der Losgerissene: Er hing an der Kette, die das Tor offen hält, und hat sie aus der Mauer gerissen. Jetzt schwingt er das Stück, das an ihm hängt.
//   Peitsche: holt lange aus, am Boden liegt die Bahn; dann schlägt die Kette gerade nach vorn, weiter als jedes Schwert.
//   Bogen:    ein schneller, weiter Schwung rundum, wenn man nah steht.
// Nach der Peitsche liegt die Kette am Boden: Solange er sie einholt, trifft ihn alles härter. Steht er dabei auf blankem Eis, reißt ihn der Schwung um.
// gegner.js kennt ihn als Art mit eigen; das Laufen und die Zeiten der Hiebe rechnet gegner.js, hier stehen Kette, Bahn und Schwachstelle.
import * as T from 'drei';
import * as toene from './toene_datei.js?v=n0.130';
import { geraetLaden, ueberziehen, teilHolen } from './ueberzug.js?v=n0.130';
import { Kette } from './kettenbild.js?v=n0.130';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), r2 = x => Math.round(x * 100) / 100, klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = u => { u = klemm(u, 0, 1); return u * u * (3 - 2 * u); };
export const WERTE = { weit: [2.7, 5.0], breit: 0.55, pause: [3.2, 2.2], offen: 1.5, mehr: 1.45, rutsch: 1.7 };   // Abstand für die Peitsche, halbe Breite der Bahn; so lange liegt die Kette (s), so viel mehr trifft ihn
const ton = (G, g, name, o = {}) => { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, ...o }); };

const eigen = {
  vorsichtig: true,
  async laden(G, loader) { await geraetLaden(G, loader); },
  bauen(G, g) {
    const f = G.fjord || {}, k = g.w.groesse; ueberziehen(g.held, f[g.w.pelz]); g.handK = g.held.innen.getObjectByName('Griff_R') || g.held.innen;
    if (f.glied) { g.kettenB = new Kette(G.szene, f.glied, teilHolen(G, 'gewicht'), { gr: k * 1.05 }); }
    g.bahn = G.effekte.zeichen?.neu({ art: 'bahn', farbe: '#c0202c', breite: WERTE.breit * 2 }); g.hand = V(); g.zugP = V();
  },
  wecken(G, g) { g.offen = 0; g.peitschT = 1 + Math.random() * 2; g.art_ = 0; g.at = 0; g.kettenB?.zeigen(true); },
  schlafen(G, g) { g.kettenB?.zeigen(false); if (g.bahn) g.bahn.an = false; g.art_ = 0; },
  erwacht() {}, unbeirrt() { return false; },
  faktor(G, g) { return g.offen > 0 ? WERTE.mehr : 1; },
  treffer() { return false; },
  steht(g) { return g.offen > 0; },   // er zerrt an der Kette, leichte Treffer halten ihn dabei nicht auf
  weit(G, g, H, d, ab) {
    if (g.peitschT > 0 || d < WERTE.weit[0] || d > WERTE.weit[1] || Math.abs(ab) > 0.22 || Math.abs(H.y - g.p.y) > 0.9 || !G.freiZu(g.p, H, 0.9)) return false;
    g.peitschT = WERTE.pause[0] + Math.random() * WERTE.pause[1]; ton(G, g, 'kette_hebt', { pegel: 0.8 }); return true;
  },
  kontakt(G, g, a) {
    const lang = a.def === g.w.sprung, x = Math.sin(g.blick), z = Math.cos(g.blick); ton(G, g, lang ? 'kette_schlag' : 'kette_schwung');
    if (!lang) return; g.offen = WERTE.offen; const p = V(g.p.x + x * WERTE.weit[1], g.p.y + 0.1, g.p.z + z * WERTE.weit[1]), E = G.eis?.glatt(g.p);
    G.effekte.splitter(p, { n: 12, farbe: '#dfe9f0', tempo: 3, richtung: V(0, 0.9, 0), dauer: 0.7, groesse: 0.06 }); G.effekte.rauch(p, { n: 5, farbe: '#dfe9f0', groesse: 0.7, dauer: 0.9, tempo: 1.2 });
    if (E) { G.schub(g, V(x, 0, z), WERTE.rutsch); g.umfallen = true; }   // auf blankem Eis reißt der Schwung ihn mit
  },
  sterben(G, g) { if (g.bahn) g.bahn.an = false; g.offen = 0; g.art_ = 0; },
  bild(G, g, dt) {
    g.offen = Math.max(0, g.offen - dt); g.peitschT -= dt; const a = g.angriff, x = Math.sin(g.blick), z = Math.cos(g.blick), W = WERTE;
    if (g.umfallen && a && a.t > a.kontakt + 0.12 && !g.tot) { g.umfallen = false; G.abbrechen(g); g.held.spiele('Treffer_Umgeworfen', { voll: true, ein: 0.05, aus: 0.3, tempo: 1.1 }); g.wurzel = null; g.zustand = 'taumeln'; g.t = 1.7; g.offen = 1.7; }
    if (!g.gast_) { if (a) { g.art_ = a.def === g.w.sprung ? 1 : 2; g.at = a.t / a.kontakt; } else if (g.art_) g.art_ = 0; } else if (g.art_) g.at += dt / (g.art_ === 1 ? g.w.sprung?.zeit ?? 1e9 : 0.55);
    if (g.bahn) { const an = g.art_ === 1 && g.at < 1.05 && !g.tot; g.bahn.an = an; if (an) { g.bahn.p.set(g.p.x + x * 0.4, g.p.y, g.p.z + z * 0.4); g.bahn.blick = g.blick; g.bahn.laenge = W.weit[1]; g.bahn.u = klemm(g.at, 0, 1); } }
    const K = g.kettenB; if (!K || !(dt > 0)) return; const nah = G.kamera.position.distanceToSquared(g.p) < 2500; if (!nah) { K.zeigen(false); return; } K.zeigen(g.aktiv);
    g.handK.updateWorldMatrix(true, false); g.handK.getWorldPosition(g.hand); let zug = null; const y = g.p.y;
    if (g.art_ === 1) {   // über den Rücken hoch, dann gerade nach vorn
      const u = g.at; if (u < 0.86) zug = { p: g.zugP.set(g.p.x - x * 1.7, y + 0.6 + 2.6 * glatt((u - 0.15) / 0.5), g.p.z - z * 1.7), k: 0.10 }; else if (u < 1.22) { const v = glatt((u - 0.86) / 0.14); zug = { p: g.zugP.set(g.p.x + x * (W.weit[1] * v - 1.2 * (1 - v)), y + 0.12 + 2.9 * (1 - v) * (0.4 + v), g.p.z + z * (W.weit[1] * v - 1.2 * (1 - v))), k: 0.55 }; }
    } else if (g.art_ === 2 && g.at > 0.45 && g.at < 1.7) { const w = g.blick - 1.9 + 3.3 * (g.at - 0.45); zug = { p: g.zugP.set(g.p.x + Math.sin(w) * 2.7, y + 1.0, g.p.z + Math.cos(w) * 2.7), k: 0.4 }; }
    K.schritt(dt, g.hand, y, zug);
  },
  warnOrt(G, g) { return g.kettenB ? g.kettenB.spitze.clone() : V(g.p.x, g.p.y + 1.4, g.p.z); },
  stand(g) { return { ...(g.art_ ? { k: g.art_, t: r2(g.at) } : {}), ...(g.offen > 0 ? { o: r2(g.offen) } : {}) }; },
  standNehmen(g, o) { g.gast_ = true; const k = o.k || 0; if (k !== g.art_ || Math.abs((o.t || 0) - g.at) > 0.3) { g.art_ = k; g.at = o.t || 0; } g.offen = o.o || 0; },
};
const PEITSCHE = { clip: 'Schwert_Hieb', von: 0, bis: 1.2, tempo: 0.46, kontakt: 0.46, clips: [['Magier_Peitsche2', 16]], weite: WERTE.weit[1], bogen: 0.2, schwer: true, fest: 0.4, dreh: 4.5, warn: 0.7, ausfall: false, zeit: 1.0 };
const BOGEN = { clip: 'Sword_Slash', von: 0, bis: 0.8, tempo: 0.62, kontakt: 0.34, clips: [['Feind_Breit', 13]], weite: 2.6, bogen: 1.5, alle: true, warn: 0.42 };
export const LOSGERISSENER = {
  titel: 'Losgerissener', figur: 'kaempfer', pelz: 'mantel_kaempfer', eigen, leben: 92, lauf: 3.4, schaden: 15, groesse: 1.03, wucht: 0.7, xp: 50, standhaft: false, wehr: 2, reichweite: 2.35, kette: 0.15, weichen: 0.15, waffe: false, ton: 'axt_wusch', pause: [1.0, 1.2],
  gang: { stand: 'Schurke_Garde', gehen: 'Walk', laufen: 'Run' }, sprung: PEITSCHE, angriffe: [BOGEN],
  hinweis: { text: 'Losgerissener', unter: 'Geh aus der Bahn. Liegt seine Kette am Boden, trifft ihn alles härter' },
};
export const KETTENMEISTER = { ...LOSGERISSENER, titel: 'Der Kettenmeister', figur: 'soeldner', pelz: 'mantel_soeldner', leben: 300, lauf: 3.1, schaden: 22, groesse: 1.17, wucht: 0.95, xp: 150, standhaft: true, wehr: 0, reichweite: 2.7, kette: 0.3, gross: true, hinweis: null,
  angriffe: [{ ...BOGEN, weite: 3.0, tempo: 0.56 }] };
