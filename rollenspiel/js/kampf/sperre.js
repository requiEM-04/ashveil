// Die Sperre (Akt III, Insel 21): eine Holzwand quer über den Fjord, darauf drei erloschene Leuchtfeuer.
//   Feuer     Wer S.dauer Sekunden im Kreis neben einem Korb steht, bei dem zündet das Irrlicht ihn an. Solange ein Gegner im Kreis steht, geht es nicht voran.
//             In seinem Schein (oben und unten vor der Wand) tauen Erfrorene auf und kein Nachtgänger geht hinein (gegner.lichter). Reihenfolge frei.
//   Ansturm   Brennen alle drei, kommt etwas über das Eis: der Kettenmeister mit den Erfrorenen, in zwei Schüben. Wer dabei oben bleibt (Wand, Wrack, Felsen), den holt er mit
//             der Kette herunter: erst glüht der Kreis unter einem, dann reißt sie jeden hinab, der noch darin steht.
//   Wachen    Fällt der Held von der Wand und bleibt unten, springen ihm die Gegner von oben nach (nachspringen), nach vorn oder in den Hof.
//   Tor       Danach zieht die Wache den Riegel, das Tor geht auf und marker.boss.merke ist gemerkt.
//   Dazu gehört das dünne Eis der Insel (eis.js).
// marker.boss: { art: 'sperre', datei, titel, mitte, merke, feuer: [{ name (marker.feuer), p, stand, unten: [x, y, z, r], gruppe }], lichter: [{ p, r }] (immer an),
//   tor: { p, weite, hoch }, riegel: [x, y, z], platten: [[x, z, r]], oben: y, aus: z (vor der Wand), schuebe: [Gruppen], wachen: [alle übrigen Gruppen] }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.127';
import { R, freieStrecke } from '../physik.js?v=n0.127';
import * as toene from './toene_datei.js?v=n0.127';
import { Eis } from './eis.js?v=n0.127';
import { Seil } from './kettenbild.js?v=n0.127';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, r2 = x => Math.round(x * 100) / 100;
const ORDNER = new URL('../../../modelle/', import.meta.url).href;
export const S = {
  bei: 2.2, dauer: 3.2, sinken: 9, licht: 6.2, nah: 16,                 // Kreis neben dem Korb (m), so lange (s), so langsam verliert er sich; Schein oben; Anzeige ab hier
  atem: 5, zweiter: 24, nachher: 24,                                   // Pause bis zum Ansturm; so lange bis zum zweiten Schub; so nah muss man sein, damit er weitergeht
  kette: { ab: 6, pause: 5, warn: 1.6, r: 1.8, hoch: 2.1, dauer: 0.8, schaden: 10 },   // so lange darf man oben bleiben, dann der Zug
  hoch: [2.3, 3.6],                                                    // ab dieser Höhe gilt man als oben: vor der Wand (Wrack, Felsen), auf der Wand
  nach: { ab: 4, tiefer: 4, weite: 24, hoch: 2.1, vorn: [-10.4, -9, -7.6], hof: [-23, -24.5, -26] },   // so lange sind alle Helden so tief unter ihm, dann springt er; Bogen über die Palisade; Landezeilen (z)
  auf: 2.6, winkel: 1.62, klar: 4,
};
const ZUSTAND = ['ruht', 'atem', 'ansturm', 'klar', 'fertig'];
const WORTE = {
  da: ['Ein erloschenes Leuchtfeuer', 'Bleib im Kreis, bis das Irrlicht es anzündet'], voll: ['Zuerst der Kreis', 'Solange ein Gegner darin steht, fängt das Holz kein Feuer'],
  brennt: ['Das Leuchtfeuer brennt', n => n > 1 ? `Im Schein tauen sie auf. Noch ${n} Feuer` : 'Im Schein tauen sie auf. Noch eins'],
  alle: ['Alle drei Feuer brennen', 'Vom Eis her kommt etwas auf das Tor zu'], ansturm: ['Der Ansturm', 'Kämpf vor dem Tor, im Schein des Feuers'], zweiter: ['Sie kommen noch einmal', 'Bleib im Licht'],
  kette: ['Die Kette holt dich', 'Hier oben bist du nicht sicher'], klar: ['Das Tor geht auf', 'Die Sperre hält wieder Wache'],
};

export class Sperre {
  constructor({ szene, welt, gegner, effekte, marker, karte = null, hoehe }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe }); this.fx = effekte; this.Z = effekte.zeichen; this.M = marker; this.karte = karte; this.mitte = V(...marker.mitte);
    this.netz = null; this.element = () => null; this.handles = new Map(); this.liste = []; this.alle = []; this.ziel = {}; this.uhr = 0; this.zt = 0; this.eigen = 'ruht'; this.kampf = false; this.oben = new Map(); this.zugNr = 0; this.zugT = 3;
    this.gruppe = new T.Group(); this.gruppe.name = 'sperre';
  }
  get worte() { return WORTE; }
  get gast() { return this.netz?.rolle === 'gast'; }
  get zustand() { return this.eigen; } set zustand(v) { this.eigen = v; }
  get besiegt() { return this.eigen === 'klar' || this.eigen === 'fertig'; }
  get dunkel() { return this.F.filter(F => !F.an).length; }
  get steuerung() { return this.st_; } set steuerung(v) { this.st_ = v; if (this.eis) this.eis.steuerung = v; }
  G(i) { return this.gegner.gruppen?.[i]; }
  melden(w, n) { const [text, unter] = WORTE[w]; this.gegner.meldung = { text, unter: typeof unter === 'function' ? unter(n) : unter }; }
  setze(z) { if (this.eigen !== z) { this.eigen = z; this.zt = 0; } }

  async laden(loader) {
    const M = this.M, s = werkstoffe((await loader.loadAsync(ORDNER + M.datei)).scene, M.datei.split('/').pop()); await werkstoffeBereit();
    const teil = this.teil = n => { const k = s.getObjectByName(n).clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); const g = new T.Group(); g.add(k); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
    this.F = M.feuer.map((m, i) => { const korb = teil('feuerkorb'); korb.position.set(m.p[0], m.p[1], m.p[2]); this.gruppe.add(korb); return { i, m, feuer: this.karte?.feuer?.find(f => f.name === m.name) || {}, p: V(...m.p), stand: V(...m.stand), f: 0, da: false, an: false, schein: 0 }; });
    this.licht = M.lichter.map(l => ({ p: V(...l.p), r: l.r, an: true })); for (const F of this.F) { F.L = [{ p: F.p.clone(), r: S.licht, an: false }, { p: V(...F.m.unten), r: F.m.unten[3], an: false }]; this.licht.push(...F.L); } this.gegner.lichter = this.licht;
    this.lampen = Object.fromEntries((this.karte?.lichter || []).filter(l => l.name).map(l => [l.name, l]));
    this.torBauen(M.tor, teil); this.leisteBauen();
    this.eis = new Eis({ szene: this.szene, welt: this.welt, gegner: this.gegner, effekte: this.effekte, platten: M.platten, teil: n => { const g = teil(n); g.traverse(o => { o.castShadow = false; }); return g; } }); this.eis.hoehe = this.hoehe; this.eis.steuerung = this.st_; this.gegner.eis = this.eis;
    this.kreise = this.F.map(F => this.Z?.neu({ art: 'warn', r: S.bei, farbe: '#2fc9b4', p: F.stand.clone() }) || {}); this.zugKreis = this.Z?.neu({ art: 'warn', r: S.kette.r, farbe: '#c0202c' }) || {}; this.zugSeil = new Seil(this.szene, 40, '#34343a', 2.6);
    this.szene.add(this.gruppe); this.zuruecksetzen(true); return this;
  }
  torBauen(m, teil) {
    const g = new T.Group(); g.position.set(...m.p); const L = teil('torfluegel'), Re = teil('torfluegel'), q = m.hoch / 4.7; L.position.x = -m.weite / 2; Re.position.x = m.weite / 2; L.scale.y = Re.scale.y = q; g.add(L, Re); const riegel = teil('torriegel'); riegel.position.set(0, m.hoch * 0.52, -0.42); g.add(riegel); this.gruppe.add(g);
    const c = this.welt.createCollider(R.ColliderDesc.cuboid(m.weite / 2 + 0.2, 2.6, 0.16).setTranslation(m.p[0], m.p[1] + 2.4, m.p[2]));
    this.tor = { m, L, Re, riegel, c, auf: false, u: 0, stellen() { const a = glatt((this.u - 0.3) / 0.7) * S.winkel; L.rotation.y = a; Re.rotation.y = Math.PI - a; const k = glatt(this.u / 0.32); riegel.position.set(k * 3.2, m.hoch * 0.52 + 0.35 * Math.sin(k * Math.PI), -0.42); riegel.visible = k < 0.99; } }; this.tor.stellen();
  }
  torStellen(auf, gleich = false) {
    const t = this.tor; if (t.auf === auf && !gleich) return; t.auf = auf; if (gleich) { t.c.setEnabled(!auf); t.u = auf ? 1 : 0; t.stellen(); return; }
    const p = V(...t.m.p); toene.spiele('einschlag_holz', { p, pegel: 0.9, tief: 4 }); toene.spiele('erdstoss', { p, pegel: 0.6, tief: 6, nach: 0.7 }); this.fx.rauch?.(p.clone().setY(p.y + 0.3), { n: 16, farbe: '#dfe9f0', groesse: 1.2, dauer: 1.8, tempo: 1.2 });
  }
  leisteBauen() {
    const d = this.leiste = document.createElement('div'); d.id = 'bossleiste'; d.innerHTML = `<span>Die Leuchtfeuer</span><b><i class="nach"></i><i class="wert"></i></b><div class="punkte"><u>Feuer ${this.F.map(() => '<q></q>').join('')}</u></div>`;
    document.body.appendChild(d); this.leisteWert = d.querySelector('.wert'); this.leisteNach = d.querySelector('.nach'); this.leisteName = d.querySelector('span'); this.leistePunkte = d.querySelector('.punkte'); this.punkte = [...d.querySelectorAll('q')]; this.anzeige = this.nach = 1;
  }

  zuruecksetzen(erst = false) {
    this.setze('ruht'); this.kampf = false; this.zug = null; this.oben.clear(); this.schub = 0; this.nahT = 0; for (const F of this.F) { F.an = false; F.f = 0; F.da = false; F.schein = 0; for (const l of F.L) l.an = false; }
    this.eis.zuruecksetzen(); this.torStellen(false, true); this.lichtStellen(); this.leiste.classList.remove('an'); if (this.karte && !erst) this.karte[this.M.merke] = false;
  }
  endzustand() {
    for (const F of this.F) this.zuenden(F, true); this.eigen = 'fertig'; this.zt = 99; this.kampf = false; this.torStellen(true, true); this.lichtStellen();
    if (!this.gast) for (const i of [...this.M.wachen, ...this.M.schuebe]) { const G = this.G(i); if (G) { for (const g of G.glieder) this.gegner.schlafen?.(g); G.zustand = 'besiegt'; } }
    if (this.karte) this.karte[this.M.merke] = true; this.leiste.classList.remove('an');
  }

  // ---------- Je Schritt ----------
  bewegen(dt, ctx) {
    if (!this.F || !this.eis) return; this.uhr += dt; this.zt += dt; const ich = { fuss: ctx.fuss, tot: ctx.heldTot }; this.ich = ich;
    this.H = this.gast ? [{ id: null, ...ich }] : this.gegner._helden || [{ id: null, ...ich }];
    if (this.gast) this.folgen(dt); else this.rechnen(dt);
    this.eis.schritt(dt, this.H, ich, this.gast); this.zugSchritt(dt); this.bild(dt);
  }
  rechnen(dt) {
    const lebend = this.H.filter(h => !h.tot), W_ = this.M.schuebe.map(i => this.G(i)); this.nachspringen(dt, lebend);
    // Der Ansturm wartet, bis alle Feuer brennen
    W_.forEach((G, i) => { if (G && this.schub <= i && G.glieder.some(g => g.aktiv)) { for (const g of G.glieder) this.gegner.schlafen(g); G.zustand = 'lauern'; } });
    if (this.eigen === 'ruht') {
      for (const F of this.F) {
        if (F.an) continue; const im = lebend.some(h => this.imKreis(F, h.fuss)), voll = im && this.gegner.liste.some(g => g.aktiv && !g.tot && !g.liegt && g.zustand !== 'lauern' && this.imKreis(F, g.p, 0.6));
        if (im && !F.da && !this.gesagt) { this.gesagt = true; this.melden('da'); } if (voll && !(this.vollT > this.uhr)) { this.vollT = this.uhr + 12; this.melden('voll'); }
        F.da = im; F.f = klemm(F.f + (voll ? 0 : im ? dt / S.dauer : -dt / S.sinken), 0, 1); if (F.f >= 1) this.zuenden(F);
      }
    } else if (this.eigen === 'atem') { if (this.zt > S.atem) this.schubKommt(0); }
    else if (this.eigen === 'ansturm') {
      const L = W_.filter((G, i) => G && i < this.schub), wach = L.some(G => G.zustand === 'kampf'), nahe = lebend.some(h => Math.hypot(h.fuss.x - this.mitte.x, h.fuss.z - this.mitte.z) < S.nachher);
      if (!wach && L.some(G => G.zustand === 'lauern')) { this.kampf = false; if (nahe) for (const G of L) if (G.zustand === 'lauern') this.gegner.gruppeWecken(G); }   // nach einer Niederlage geht es hier weiter
      this.kampf = wach; if (wach) this.schubT += dt;
      if (this.schub < W_.length && (L.every(G => G.glieder.filter(g => g.aktiv && !g.tot).length <= 1) || this.schubT > S.zweiter)) this.schubKommt(this.schub);
      else if (this.schub >= W_.length && L.every(G => G.zustand === 'besiegt')) this.klaren();
      this.ketteDenken(dt, lebend);
    } else if (this.eigen === 'klar' && this.zt > S.klar) this.setze('fertig');
  }
  // ---------- Die Wachen auf der Wand springen hinterher ----------
  // Sonst blieben sie oben stehen: Der Kampf hörte nie auf, und wer unten steht, könnte sie ungestraft abschießen
  nachspringen(dt, lebend) {
    const N = S.nach;
    for (const i of this.M.wachen) {
      const G = this.G(i); if (!G || !((G.glieder[0]?.platz?.p.y ?? 0) > S.hoch[1] + 2)) continue;
      if (G.zustand !== 'kampf') { if (G.gesprungen) { G.gesprungen = false; G.vorsicht = true; } continue; }
      G.glieder.forEach((g, k) => {
        if (!g.aktiv || g.tot) return;
        if (g.flugT > 0 && (g.flugT -= dt) < 0.6 && g.kapsel.amBoden) { g.flugT = 0; this.gelandet(g); }
        const h = lebend.reduce((a, b) => !a || Math.hypot(b.fuss.x - g.p.x, b.fuss.z - g.p.z) < Math.hypot(a.fuss.x - g.p.x, a.fuss.z - g.p.z) ? b : a, null);
        const unten = h && lebend.every(b => b.fuss.y < g.p.y - N.tiefer) && Math.hypot(h.fuss.x - g.p.x, h.fuss.z - g.p.z) < N.weite; g.untenT = unten ? (g.untenT || 0) + dt : 0;
        if (g.untenT < N.ab + k * 0.8 || !g.kapsel.amBoden || !['jagen', 'erholen', 'weichen'].includes(g.zustand)) return;
        const p = this.landeplatz(g, h); g.untenT = p ? 0 : N.ab - 1; if (p) { G.gesprungen = true; G.vorsicht = false; this.abspringen(g, p); }   // vorsicht: sonst gälte er unten als verloren
      });
    }
  }
  landeplatz(g, h) {
    const N = S.nach, seite = h.fuss.z < g.p.z - 1 ? N.hof : N.vorn, w = this.welt, eigen = g.kapsel.collider, mitte = g.p.x + klemm(h.fuss.x - g.p.x, -3, 3);
    for (const z of seite) for (const s of [0, 1.5, -1.5, 3, -3, 4.5, -4.5]) {
      const x = mitte + s, y = this.hoehe(x, z), oben = g.p.y + N.hoch + 0.6; if (!(y > -0.3 && y < g.p.y - 3)) continue;
      if (Math.abs(freieStrecke(w, V(x, oben, z), V(0, -1, 0), oben - y + 1, eigen) - (oben - y)) > 0.5) continue;   // dort steht etwas
      const r = V(x - g.p.x, 0, z - g.p.z), l = r.length(); if (freieStrecke(w, V(g.p.x, oben, g.p.z), r.divideScalar(l), l, eigen) < l - 0.1) continue;
      return V(x, y, z);
    }
    return null;
  }
  abspringen(g, p) {   // gleicher Weg wie der kleine Absprung in gegner.js: hochV wirft ihn, steigT trägt ihn (dort mal 2,4 m/s)
    const N = S.nach, x = p.x - g.p.x, z = p.z - g.p.z, l = Math.hypot(x, z), hoch = Math.sqrt(2 * 22 * N.hoch), t = hoch / 22 + Math.sqrt(2 * (N.hoch + g.p.y - p.y) / 22);
    this.gegner.abbrechen(g); g.zustand = 'taumeln'; g.t = t + 0.45; g.flugT = t + 0.5; g.blick = Math.atan2(x, z); g.hochV = hoch; g.steigR = V(x / t / 2.4, 0, z / t / 2.4); g.steigT = t;
    g.held.spiele(g.held.hat('Jump_Loop') ? 'Jump_Loop' : 'Treffer_Brust', { voll: true, ein: 0.12, aus: 0.2 }); toene.spiele('wusch', { p: g.p, pegel: 0.7, tief: 4 });
  }
  gelandet(g) { this.fx.rauch?.(g.p.clone().setY(g.p.y + 0.2), { n: 9, farbe: '#dfe9f0', groesse: 1, dauer: 1.2, tempo: 1.4 }); toene.spiele('erdstoss', { p: g.p, pegel: 0.5, tief: 2 }); g.pause = Math.max(g.pause, 0.7); }
  imKreis(F, p, rand = 0) { return Math.hypot(p.x - F.stand.x, p.z - F.stand.z) < S.bei + rand && Math.abs(p.y - F.stand.y) < 1.4; }
  zuenden(F, leise = false) {
    if (F.an) return; F.an = true; F.f = 1; F.da = false; for (const l of F.L) l.an = true; if (leise) { F.schein = 1; return; }
    const p = F.p.clone().setY(F.p.y + 1); this.fx.funken?.(p, { n: 40, farbe: '#ffb45a', tempo: 4.5 }); this.fx.ring?.(F.stand.clone().setY(F.stand.y + 0.04), '#ffcf8a', S.licht * 0.8, 0.8); this.fx.wucht?.({ wackeln: 6 }); toene.spiele('feuer_wurf', { p, pegel: 1, tief: 4 }); if (this.gast) return;
    if (this.dunkel) this.melden('brennt', this.dunkel); else { this.setze('atem'); this.melden('alle'); toene.spiele('erdstoss', { p: this.mitte, pegel: 0.7, tief: 9, nach: 1.6 }); }
  }
  schubKommt(i) {
    this.setze('ansturm'); this.schub = i + 1; this.schubT = 0; this.kampf = true; this.melden(i ? 'zweiter' : 'ansturm'); const G = this.G(this.M.schuebe[i]); if (!G) return;
    this.gegner.lauern(G); this.gegner.gruppeWecken(G); this.melden(i ? 'zweiter' : 'ansturm');
    for (const g of G.glieder) { this.effekte.rauch(g.p.clone().setY(g.p.y + 0.5), { n: 7, farbe: '#dfe9f0', groesse: 1.3, dauer: 1.6, tempo: 1.1 }); }
  }
  klaren() { this.setze('klar'); this.kampf = false; this.zug = null; this.torStellen(true); this.melden('klar'); if (this.karte) this.karte[this.M.merke] = true; }

  // ---------- Die Kette holt herunter, wer oben bleibt ----------
  get meister() { for (const i of this.M.schuebe) { const g = this.G(i)?.glieder.find(g => g.art === 'kettenmeister' && g.aktiv && !g.tot); if (g) return g; } return null; }
  ketteDenken(dt, lebend) {
    const K = S.kette, m = this.meister; this.zugT -= dt; for (const h of lebend) { const o = h.fuss.y > (h.fuss.z > this.M.aus ? S.hoch[0] : S.hoch[1]); this.oben.set(h.id, o ? (this.oben.get(h.id) || 0) + dt : Math.max(0, (this.oben.get(h.id) || 0) - 2 * dt)); }
    if (!m || this.zug || this.zugT > 0 || !['jagen', 'erholen', 'weichen'].includes(m.zustand)) return; const h = lebend.filter(h => (this.oben.get(h.id) || 0) > K.ab).sort((a, b) => this.oben.get(b.id) - this.oben.get(a.id))[0]; if (!h) return;
    this.zugT = K.pause; this.zugLos(++this.zugNr, h.fuss.clone()); if (this.zugNr === 1) this.melden('kette');
  }
  zugLos(nr, p, t = 0) { this.zugNr = nr; this.zug = { nr, p, t, los: false }; const m = this.meister; toene.spiele('kette_hebt', { p: m?.p || p, pegel: 1 }); }
  zugSchritt(dt) {
    const z = this.zug, K = S.kette; if (!z) return; z.t += dt; const m = this.meister;
    if (!z.los && z.t >= K.warn) {
      z.los = true; toene.spiele('kette_schlag', { p: z.p, pegel: 1.1 }); this.fx.splitter?.(z.p.clone().setY(z.p.y + 0.1), { n: 18, farbe: '#4a3724', tempo: 3.4, dauer: 0.7, groesse: 0.06 });
      const p = this.ich.fuss, St = this.st_; if (!this.ich.tot && St && !St.klettern && Math.hypot(p.x - z.p.x, p.z - z.p.z) < K.r && Math.abs(p.y - z.p.y) < 1.6) {
        const wand = p.z < this.M.aus - 2, mx = (m?.p.x ?? this.mitte.x) - p.x, mz = (m?.p.z ?? this.mitte.z) - p.z, ml = Math.hypot(mx, mz) || 1, weit = klemm(ml - 1.5, 2, 6.5);   // von der Wand gerade nach vorn über die Spitzen, sonst auf den Meister zu
        const x = wand ? klemm(mx, -4, 4) : mx / ml * weit, vz = wand ? this.M.aus - p.z : mz / ml * weit, l = Math.hypot(x, vz) || 1; this.gegner.beiTreffer?.({ schaden: K.schaden, richtung: V(x / l, 0, vz / l), wucht: 0, schwer: true, von: m, ziel: null });
        St.v.set(0, 0, 0); St.vy = 0; St.klettern = { t: 0, dauer: K.dauer, ziel: { x, y: K.hoch, z: vz }, weg: { x: 0, y: 0, z: 0 } }; z.mit = true;
      }
    }
    if (z.t > K.warn + (z.mit ? K.dauer : 0.4)) this.zug = null;
  }

  // ---------- Schaden: es gibt kein eigenes Ziel ----------
  schaden() {} aktion() {} erwachen() {} gefahren() { return []; }

  // ---------- Netz ----------
  stand() { return { s: ZUSTAND.indexOf(this.eigen), t: r2(this.zt), k: this.kampf ? 1 : 0, b: this.schub, f: this.F.map(F => F.an ? 2 : r2(F.f) * (F.da ? 1 : -1)), e: this.eis.stand(), ...(this.zug ? { z: [this.zug.nr, r2(this.zug.p.x), r2(this.zug.p.y), r2(this.zug.p.z), r2(this.zug.t)] } : {}) }; }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); }
  folgen() {
    const e = this.letzterStand; if (!e || e._neu === this.standZeit) return; e._neu = this.standZeit; const s = ZUSTAND[e.s] || 'ruht', erst = this.eigen === 'ruht' && e.s > 2;
    if (this.F.some((F, i) => F.an && e.f[i] !== 2)) this.zuruecksetzen();   // der Gast war weiter als der Gastgeber: es gilt dessen Stand
    this.F.forEach((F, i) => { if (e.f[i] === 2) this.zuenden(F, erst); else { F.f = Math.abs(e.f[i]); F.da = e.f[i] > 0; } }); this.eis.folgen(e.e);
    this.eigen = s; this.zt = e.t; this.kampf = !!e.k; this.schub = e.b || 0; this.torStellen(this.besiegt, erst); if (this.karte && this.besiegt) this.karte[this.M.merke] = true;
    if (e.z && e.z[0] > this.zugNr) this.zugLos(e.z[0], V(e.z[1], e.z[2], e.z[3]), e.z[4]);
  }

  // ---------- Bild ----------
  lichtStellen() { for (const F of this.F) { F.feuer.an = F.schein; const l = this.lampen[F.m.name]; if (l) l.an = F.schein; } }
  bild(dt) {
    let neu = false; for (const F of this.F) { const soll = F.an ? 1 : F.f * 0.12; if (Math.abs(F.schein - soll) > 0.001) { F.schein = F.schein < soll ? Math.min(soll, F.schein + dt / 1.1) : Math.max(soll, F.schein - dt / 1.1); neu = true; } const k = this.kreise[F.i]; k.an = !F.an && this.eigen === 'ruht' && this.ich && F.stand.distanceTo(this.ich.fuss) < S.nah; if (k.an) { k.u = F.f; k.kraft = F.da ? 1 : 0.5; } }
    if (neu) this.lichtStellen();
    const t = this.tor, s = t.auf ? 1 : 0; if (t.u !== s) { t.u = klemm(t.u + Math.sign(s - t.u) * dt / S.auf, 0, 1); t.stellen(); if (t.auf && t.u > 0.75) t.c.setEnabled(false); }
    const z = this.zug, K = this.zugKreis, m = this.meister; K.an = !!z && !z.los; if (K.an) { K.p.copy(z.p); K.u = klemm(z.t / S.kette.warn, 0, 1); K.kraft = 1; }
    if (z && m && z.t > S.kette.warn - 0.35) { const u = glatt((z.t - S.kette.warn + 0.35) / 0.35), a = m.rumpf.clone().setY(m.rumpf.y + 0.4), b = z.mit ? this.ich.fuss.clone().setY(this.ich.fuss.y + 1.1) : a.clone().lerp(z.p, u); this.zugSeil.stellen(a, b, 0.2); } else if (this.zugSeil.im.visible) this.zugSeil.aus();
    this.leisteBild(dt);
  }
  leisteBild(dt) {
    const p = this.ich?.fuss, sturm = this.eigen === 'ansturm' && this.kampf, feuer = this.eigen === 'ruht' && p && this.F.some(F => F.da || F.f > 0.02 || (!F.an && F.stand.distanceTo(p) < S.nah)), an = sturm || !!feuer; const erst = an && !this.leiste.classList.contains('an'); if (an !== this.leiste.classList.contains('an')) this.leiste.classList.toggle('an', an); if (!an) return;
    const name = sturm ? 'Der Ansturm' : 'Die Leuchtfeuer'; if (this.leisteName.textContent !== name) { this.leisteName.textContent = name; this.leistePunkte.style.display = sturm ? 'none' : ''; }
    let a; if (sturm) { let n = 0, g_ = 0; this.M.schuebe.forEach((i, k) => { for (const g of this.G(i)?.glieder || []) { g_ += g.w.leben; n += k >= this.schub ? g.w.leben : g.aktiv && !g.tot ? Math.max(0, g.leben) : 0; } }); a = g_ ? n / g_ : 0; } else a = this.F.reduce((s, F) => s + (F.an ? 1 : F.f), 0) / this.F.length;
    if (erst) this.anzeige = this.nach = a;   // beim Erscheinen gleich der richtige Stand
    this.anzeige += (a - this.anzeige) * Math.min(1, dt * 12); this.nach = this.nach > this.anzeige ? Math.max(this.anzeige, this.nach - dt * 0.25) : this.anzeige; this.leisteWert.style.transform = `scaleX(${this.anzeige.toFixed(4)})`; this.leisteNach.style.transform = `scaleX(${this.nach.toFixed(4)})`;
    this.F.forEach((F, i) => { const n = F.an ? '' : F.f > 0.05 ? 'halb' : 'weg';   // gefüllt heißt: es brennt
      if (this.punkte[i].className !== n) this.punkte[i].className = n; });
  }
}
