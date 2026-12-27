// Der Erfrorene: ein bewegter Toter, um den der Fjord zugefroren ist. Solange der Eispanzer hält, kommt kaum ein Treffer bis zum Leib durch. Jeder Treffer
// sprengt Brocken ab, ist der letzte fort, taumelt er und wird schneller. Feuer frisst den Panzer doppelt so schnell, und im Lichtkreis eines
// Leuchtfeuers taut er von selbst. Unter seinem Gewicht bricht dünnes Eis sofort (eis.js).
// gegner.js kennt ihn als Art mit eigen; Denken und Angriff sind die des bewegten Leibs. Im Stand reist der Rest des Panzers mit (e, 0 bis 1).
import * as T from 'drei';
import * as toene from './toene_datei.js?v=n0.132';
import { AKTIV } from './elemente.js?v=n0.132';
import { geraetLaden, ueberziehen, einfaerben } from './ueberzug.js?v=n0.132';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), r2 = x => Math.round(x * 100) / 100, EIS = '#bfe6f2', SCHNEE = '#dfe9f0';
export const WERTE = { panzer: 0.95, durch: 0.15, feuer: 2, tauen: 16, taumeln: 1.25, danach: 1.35 };   // Panzer als Anteil des Lebens; so viel Schaden kommt durch; Leben je s im Lichtkreis; Tempo ohne Panzer
const ton = (G, g, name, o = {}) => { G.beiTon?.(g, name); toene.spiele(name, { p: g.p, ...o }); };
export const imLicht = (G, p, rand = 0) => (G.lichter || []).find(l => l.an !== false && Math.hypot(p.x - l.p.x, p.z - l.p.z) < l.r + rand && Math.abs(p.y - l.p.y) < 5) || null;

const eigen = {
  async laden(G, loader) { await geraetLaden(G, loader); },
  bauen(G, g) {
    g.w = { ...g.w }; g.lauf0 = [g.w.lauf, g.w.hast]; g.eis = ueberziehen(g.held, G.fjord?.eis_leib, { eigen: true }); g.schwer = true;
    einfaerben(g.held, { Haut: [0.75, 1.5, 1.95, 2.3], Kleidung: [0.55, 1.05, 1.3, 1.6], Haar: [1, 1.6, 1.9, 2.1] });
  },
  max(g) { return Math.max(1, g.w.leben * WERTE.panzer); },
  wecken(G, g) { g.panzer = this.max(g); g.tauT = 0; [g.w.lauf, g.w.hast] = g.lauf0; this.zeigen(g); },
  schlafen() {}, kontakt() {}, weit() { return false; },
  // Er lag im Eis: es platzt um ihn auf
  erwacht(G, g) { const p = V(g.p.x - Math.sin(g.blick) * 0.9, g.p.y + 0.15, g.p.z - Math.cos(g.blick) * 0.9); this.splittern(G, p, 34, 3.4); G.effekte.rauch(p, { n: 8, farbe: SCHNEE, groesse: 1.1, dauer: 1.5, tempo: 1.2 }); ton(G, g, 'eis_bricht', { pegel: 0.8 }); },
  faktor(G, g) { return g.panzer > 0 ? WERTE.durch : 1; },
  steht(g) { return g.panzer > 0; },   // leichte Treffer prallen am Eis ab
  treffer(G, g, n, info) {
    if (!(g.panzer > 0)) return false;
    const vor = this.brocken(g); g.panzer -= n / WERTE.durch * (AKTIV.E?.art === 'feuer' ? WERTE.feuer : 1); const p = info.punkt || g.rumpf;
    if (g.panzer <= 0) { this.bricht(G, g); return false; }
    this.zeigen(g); const weg = vor - this.brocken(g); this.splittern(G, p, 7 + 10 * weg, 2.6); if (weg > 0 || info.reaktion !== 'keine') ton(G, g, 'eis_knackt', { pegel: weg ? 0.9 : 0.55 });
    return false;
  },
  splittern(G, p, n, tempo) { G.effekte.splitter(p.clone(), { n, farbe: EIS, tempo, richtung: V(0, 0.7, 0), dauer: 0.8, groesse: 0.055 }); },
  bricht(G, g) {
    g.panzer = 0; this.zeigen(g); this.splittern(G, g.rumpf, 46, 4.6); G.effekte.rauch(g.rumpf.clone(), { n: 7, farbe: SCHNEE, groesse: 0.9, dauer: 1, tempo: 1.6 }); ton(G, g, 'eis_bricht'); g.w.lauf = g.lauf0[0] * WERTE.danach; g.w.hast = g.lauf0[1] * WERTE.danach;
    if (g.gast_ || g.tot || g.leben <= 0) return; G.abbrechen(g); g.held.spiele(g.held.hat('Treffer_Schwer_Vorn') ? 'Treffer_Schwer_Vorn' : 'Treffer_Schwer', { voll: true, ein: 0.05, aus: 0.3, tempo: 0.9 }); g.wurzel = null; g.zustand = 'taumeln'; g.t = WERTE.taumeln;
  },
  brocken(g) { const n = g.eis?.userData.brocken?.length || 9; return g.panzer > 0 ? Math.max(1, Math.ceil(n * g.panzer / this.max(g))) : 0; },
  zeigen(g) { const e = g.eis; if (!e) return; const n = this.brocken(g), B = e.userData.brocken; e.visible = n > 0; if (n && B) e.geometry.setDrawRange(0, B[Math.min(B.length, n) - 1]); },
  sterben(G, g) { if (g.panzer > 0) { g.panzer = 0; this.zeigen(g); this.splittern(G, g.rumpf, 40, 4); ton(G, g, 'eis_bricht'); } },
  bild(G, g, dt) {
    if (g.tot || !(g.panzer > 0) || !imLicht(G, g.p)) return;
    const vor = this.brocken(g); if (!g.gast_) g.panzer = Math.max(0, g.panzer - WERTE.tauen * dt); if (g.panzer <= 0) { this.bricht(G, g); return; } if (this.brocken(g) !== vor) { this.zeigen(g); this.splittern(G, g.rumpf, 8, 1.4); }
    if ((g.tauT -= dt) < 0) { g.tauT = 0.22; G.effekte.splitter(V(g.p.x + (Math.random() - 0.5) * 0.5, g.p.y + 0.8 + Math.random(), g.p.z + (Math.random() - 0.5) * 0.5), { n: 1, farbe: EIS, tempo: 0.4, dauer: 0.6, groesse: 0.05, stoff: 'wasser' }); }
  },
  stand(g) { return { e: r2(Math.max(0, g.panzer) / this.max(g)) }; },
  standNehmen(g, o) { g.gast_ = true; const vor = this.brocken(g), n = (o.e || 0) * this.max(g); if (g.panzer > 0 && n <= 0) { this.bricht(g.gruppe, g); return; } g.panzer = n; if (this.brocken(g) < vor) { this.splittern(g.gruppe, g.rumpf, 10, 2.6); ton(g.gruppe, g, 'eis_knackt', { pegel: 0.7 }); } this.zeigen(g); },
};
// Werte wie der bewegte Leib (gegner.js), dazu der Panzer
export const erfroren = leib => ({ ...leib, titel: 'Erfrorener', eigen, leben: 78, lauf: 1.35, hast: 2.5, schaden: 15, xp: 45, augen: '#7fd4ff', wehr: 3, hinweis: { text: 'Erfrorener', unter: 'Erst bricht sein Eis, dann er. Feuer frisst es doppelt so schnell' } });
