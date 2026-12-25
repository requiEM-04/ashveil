// Der Rabenstieg (Akt III, Insel 23): sechzig Meter hinauf, und der Berg wehrt sich. Es gibt keinen großen Gegner, die Hülle führt alles, was die Insel selbst tut:
//   Lawinen   Solange jemand in der Rinne ist, löst sich alle S.takt Sekunden eine der drei Bahnen (lawine.js). Sie trifft jeden, auch Gegner, und trägt den Helden talwärts.
//             Hinter den Felsen (rinne.lee) fährt sie vorbei. Schwere Treffer in der Rinne und jeder Knall lösen sie früher aus.
//   Böen      Auf dem Sims drückt der Wind zurück und zur Kante, in den Nischen (sims.nischen) nicht.
//   Stufen    Zwei Stufen im Eisfall sind dünn: S.haelt Sekunden, dann brechen sie und wachsen nach S.neu Sekunden nach.
//   Kamin     der zweiten Hütte und das Steigfeuer: im Kreis stehen, das Irrlicht zündet sie an (wie anker.js). Das Steigfeuer erst, wenn die Rabenwächterin aufgegeben hat.
//   Raben     fliegen auf, wo jemand wartet (raben.js), und gehorchen der Wächterin (rabenwaechterin.js). Steht ein Held im Kampf, wo ihn keiner erreicht
//             (Dach, Sims, Eisfall), stoßen sie nach S.rabe.erst Sekunden auf ihn herab, bis er sich stellt
//   Absturz   Wer von den Klippen aufs Eis des Fjords oder tiefer als 9 m fällt, steht wieder am letzten sicheren Platz
//   Kette     Brennen Steigfeuer und Hafenfeuer, stehen sie in einer Linie, und Boote mit Laternen ziehen durch die Rinne im Eis
//   verschuetten()  löst die Schneewand über der Rinne, danach gibt es hier keine Lawinen und keinen Weg mehr hinab
// marker.boss: { art: 'steig', datei, titel, mitte, merke, gruppe (der Wächterin), rinne: { bahnen: [[x, halbe Breite]], oben: [z, y], unten: z, lee: [{ p, r }], feld: [x0, x1, z0, z1] },
//   sims: { weg: [[x, y, z]], breit, nischen: [{ p, r }] }, stufen: [[x, y, z, hx, hz]], kamin: { name, p, stand, r }, feuer: { name, p, stand, merke }, waechte, verschuettet, pfaehle: [[x, z, r]], raben: [{ p, gruppe }], boote: [[x, z]] }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.130';
import { R } from '../physik.js?v=n0.130';
import * as toene from './toene_datei.js?v=n0.130';
import { Lawine, LAWINE } from './lawine.js?v=n0.130';
import { Raben } from './raben.js?v=n0.130';
import { Eissplitter } from './eis.js?v=n0.130';
import { Sturm } from './sturm.js?v=n0.130';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, r2 = x => Math.round(x * 100) / 100;
const ORDNER = new URL('../../../modelle/', import.meta.url).href;
export const S = {
  erst: 3.2, takt: [7.5, 2.5], laut: 26, schaden: 20, tragen: 10.5, hoch: 2.4, gegner: 0.5, stossen: 2.6,       // Lawine: Schaden am Helden, so schnell trägt sie ihn (m/s), bis zu dieser Höhe trifft sie; Anteil am Leben der Gegner
  boe: { erst: 2.5, pause: [6.5, 2.5], warn: 1.5, dauer: 1.35, tempo: 5.2, ri: [0.42, -0.9] },                   // Böe auf dem Sims: Richtung x, z
  haelt: 1.2, neu: 12, knack: 0.3,
  rabe: { erst: 4, takt: 2.3, warn: 1.25, r: 1.55, schaden: 14 }, sturz: 22, fall: 9, schacht: [-27, -9, 3, 45, 33], bremst: 20, oben: 56.5,   // Schaden der Raben, Schaden beim Absturz; Schacht des Eisfalls [x0, x1, z0, z1, y]: unten liegt Schnee, der Sturz kostet höchstens (bremst - 16) · 5
  bei: 2.2, dauer: 3.0, sinken: 9, nah: 15,
};
const WORTE = {
  lawine: ['Oben löst sich Schnee', 'Raus aus der Bahn oder hinter einen Fels'], laut: ['Der Schlag hallt', 'Lärm löst den Schnee'], boe: ['Eine Böe', 'In eine Nische, oder lauf gegen den Wind'], stufe: ['Dünnes Eis', 'Spring weiter, die Stufe hält nicht lange'],
  kamin: ['Trockenes Holz im Kamin', 'Bleib davor, bis das Irrlicht es anzündet'], hell: ['Im Kamin brennt Feuer', 'In seinen Schein geht kein Nachtgänger'], voll: ['Zuerst der Kreis', 'Solange ein Gegner darin steht, fängt das Holz kein Feuer'],
  raben: ['Die Raben haben dich gefunden', 'Bleib nicht stehen, wo dich sonst keiner erreicht'], sturz: ['Abgestürzt', 'Du ziehst dich zurück auf den Weg'],
  feuer: ['Das Steigfeuer brennt', 'Zwei Feuer stehen in einer Linie'], zu: ['Die Schneewand kommt herunter', 'Die Rinne ist verschüttet'],
};
class Schneeboe extends Sturm { wandBauen() { return this.wand = new T.Group(); } }   // Streifen und Schwaden des Sandsturms, hier aus Schnee und ohne Wand

export class Steig {
  constructor({ szene, welt, gegner, effekte, marker, karte = null, hoehe }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe }); this.fx = effekte; this.Z = effekte.zeichen; this.M = marker; this.karte = karte; this.mitte = V(...marker.mitte); this.netz = null; this.element = () => null; this.steuerung = null; this.belohnen = null;
    this.handles = new Map(); this.liste = []; this.alle = []; this.ziel = {}; this.uhr = 0; this.zt = 0; this.zustand = 'ruht'; this.kampf = false; this.lawT = S.erst; this.boeT = S.boe.erst; this.boe = null; this.nr = 0; this.gesagt = new Set(); this.zu = false; this.leben_ = new Map(); this.weht = 0;
    this.gruppe = new T.Group(); this.gruppe.name = 'rabenstieg';
  }
  get gast() { return this.netz?.rolle === 'gast'; }
  get waechterin() { return this.G(this.M.gruppe)?.glieder.find(g => g.art === 'rabenwaechterin') || null; }
  get besiegt() { return !!this.frei; }
  get kaminAn() { return !!this.L?.an; }
  get feuerAn() { return !!this.F?.an; }
  get verschuettet() { return this.zu; }
  G(i) { return this.gegner.gruppen?.[i]; }
  melden(w) { const [text, unter] = WORTE[w]; this.gegner.meldung = { text, unter }; }
  einmal(w) { if (this.gesagt.has(w)) return; this.gesagt.add(w); this.melden(w); }

  async laden(loader) {
    const M = this.M, s = werkstoffe((await loader.loadAsync(ORDNER + M.datei)).scene, M.datei.split('/').pop()); await werkstoffeBereit();
    const teil = n => { const k = s.getObjectByName(n).clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); const g = new T.Group(); g.add(k); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); return g; };
    this.bahnen = M.rinne.bahnen.map((bahn, i) => new Lawine({ szene: this.gruppe, hoehe: this.hoehe, bahn, oben: M.rinne.oben, unten: M.rinne.unten, saat: i + 3 })); this.getroffen = this.bahnen.map(() => new Set());
    this.lee = M.rinne.lee.map(l => ({ p: V(...l.p), r: l.r })); this.nischen = M.sims.nischen.map(l => ({ p: V(...l.p), r: l.r })); this.weg = M.sims.weg.map(p => V(...p));
    const kreis = (l, farbe) => this.Z?.neu({ art: 'warn', r: l.r, farbe, p: l.p }) || {}; this.leeK = this.lee.map(l => kreis(l, '#2fc9b4')); this.nischeK = this.nischen.map(l => kreis(l, '#2fc9b4'));
    this.stufen = M.stufen.map(([x, y, z, hx, hz], i) => { const o = teil('eisstufe'); o.position.set(x, y, z); o.rotation.y = i * Math.PI; this.gruppe.add(o); return { i, o, p: V(x, y, z), hx, hz, u: 0, t: 0, offen: false, knackT: 0, c: this.welt.createCollider(R.ColliderDesc.cuboid(hx, 0.4, hz).setTranslation(x, y - 0.4, z)) }; });
    this.scherben = new Eissplitter(this.gruppe);
    this.waechte = teil('waechte'); this.waechte.position.set(...M.waechte); this.gruppe.add(this.waechte); this.kegel = teil('verschuettet'); this.kegel.position.set(...M.verschuettet); this.kegel.visible = false; this.gruppe.add(this.kegel);
    const lampen = Object.fromEntries((this.karte?.lichter || []).filter(l => l.name).map(l => [l.name, l]));
    const stelle = (m, r) => ({ m, p: V(...m.p), stand: V(...m.stand), f: 0, da: false, an: false, schein: 0, licht: lampen[m.name], korb: this.karte?.feuer?.find(f => f.name === m.name) || {}, schutz: { p: V(...m.stand), r, an: false }, kreis: this.Z?.neu({ art: 'warn', r: S.bei, farbe: '#2fc9b4', p: V(...m.stand) }) || {} });
    this.L = stelle(M.kamin, M.kamin.r); this.F = stelle(M.feuer, 7); this.gegner.lichter = [...(M.lichter || []).map(l => ({ p: V(...l.p), r: l.r, an: true })), this.L.schutz, this.F.schutz];
    this.raben = new Raben({ szene: this.gruppe, leib: teil('rabe_leib'), fluegel: teil('rabe_fluegel'), platz: M.raben, lebt: i => !this.frei_(i) }); this.gegner.raben = this.raben; this.gegner.pfaehle = M.pfaehle;
    this.stuerze = []; this.fern = new Map(); this.rabenK = Array.from({ length: 6 }, () => this.Z?.neu({ art: 'warn', r: S.rabe.r, farbe: '#c0202c' }) || {});
    this.sturm = new Schneeboe(this.gruppe, { leicht: globalThis.HANDY, mitte: [0, 0, 0] }); this.bootBauen(M.boote || []);
    this.szene.add(this.gruppe); if (this.gemerkt?.(M.feuer.merke)) this.zuenden(this.F, true); if (this.gemerkt?.('w23_verschuettet')) this.verschuetten(true); this.lichtStellen(); return this;
  }
  frei_(i) { const G = this.G(i); return !G || G.zustand === 'besiegt' || !G.glieder.some(g => g.aktiv && !g.tot); }

  endzustand() {   // die Wächterin hat aufgegeben: ihre Leute sind fort, der Rest der Insel bleibt, wie er ist
    this.frei = true; if (this.karte) this.karte[this.M.merke] = true; const G = this.G(this.M.gruppe); if (G && !this.gast) { for (const g of G.glieder) this.gegner.schlafen?.(g); G.zustand = 'besiegt'; }
  }

  // Gibt die Wächterin auf, kämpft hier keiner weiter: Ihre Harpuniere verschwinden im aufgewirbelten Schnee
  leuteFort(w) {
    for (const g of this.G(this.M.gruppe).glieder) if (g !== w && g.aktiv && !g.tot) {
      for (let i = 0; i < 3; i++) this.fx.rauch?.(g.p.clone().setY(g.p.y + 0.3 + i * 0.6), { n: 12, farbe: '#dfe9f0', groesse: 1.5, dauer: 1.6, tempo: 1.8 }); if (!this.gast) { g.tot = true; this.gegner.schlafen?.(g); }
    }
  }

  // ---------- Je Schritt ----------
  bewegen(dt, ctx) {
    if (!this.raben) return; this.uhr += dt; this.zt += dt; const ich = this.ich = { fuss: ctx.fuss, tot: ctx.heldTot }; this.H = this.gast ? [{ id: null, ...ich }] : this.gegner._helden || [{ id: null, ...ich }];
    const w = this.waechterin; if (!this.frei && w && w.zustand === 'tot') { this.frei = true; this.freiT = this.uhr; if (this.karte) this.karte[this.M.merke] = true; this.leuteFort(w); }
    if (this.gast) this.folgen(); else this.rechnen(dt);
    this.lawinen(dt); this.stufenBild(dt); this.rabenStuerze(dt); this.eigener(dt); this.raben.schritt(dt, this.H.filter(h => !h.tot).map(h => h.fuss)); this.bild(dt);
  }
  inRinne(p, m = 0) { const [a, b, c, d] = this.M.rinne.feld; return p.x > a - m && p.x < b + m && p.z > c - m && p.z < d + m && p.y < this.M.rinne.oben[1] - 20; }
  imLee(p) { return this.lee.some(l => Math.hypot(p.x - l.p.x, p.z - l.p.z) < l.r && Math.abs(p.y - l.p.y) < 2.2); }
  // Abstand zum Weg auf dem Sims
  amSims(p) { let best = 99; for (let i = 1; i < this.weg.length; i++) { const a = this.weg[i - 1], b = this.weg[i], dx = b.x - a.x, dz = b.z - a.z, u = klemm(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(p.x - a.x - dx * u, p.z - a.z - dz * u); if (Math.abs(p.y - a.y - (b.y - a.y) * u) < 3.5) best = Math.min(best, d); } return best < this.M.sims.breit; }
  inNische(p) { return this.nischen.some(l => Math.hypot(p.x - l.p.x, p.z - l.p.z) < l.r && Math.abs(p.y - l.p.y) < 2.2); }

  rechnen(dt) {
    const lebend = this.H.filter(h => !h.tot), unten = lebend.filter(h => this.inRinne(h.fuss));
    // Lärm: ein schwerer Treffer an einem Gegner in der Rinne
    for (const g of this.gegner.liste) { const alt = this.leben_.get(g); this.leben_.set(g, g.leben); if (alt != null && alt - g.leben > S.laut && !this.zu && unten.length && this.inRinne(g.p, 3) && !this.bahnen.some(b => b.an && b.t < LAWINE.warn + LAWINE.fall + 1)) { this.lawT -= 1.6; if (this.lawT < 0.2 && !this.gesagt.has('laut')) this.einmal('laut'); } }
    if (!unten.length || this.zu) this.lawT = Math.max(this.lawT, S.erst * 0.6); else if ((this.lawT -= dt) <= 0) this.naechste(unten);
    // Böen
    const oben = lebend.filter(h => this.amSims(h.fuss)), B = S.boe; if (this.boe) { if (this.boe.t > B.warn + B.dauer) { this.boe = null; this.boeT = B.pause[0] + Math.random() * B.pause[1]; } } else if (!oben.length) this.boeT = Math.max(this.boeT, B.erst); else if ((this.boeT -= dt) <= 0) this.boeStart(++this.nr);
    // Dünne Stufen
    for (const q of this.stufen) {
      q.t += dt; const drauf = lebend.some(h => Math.abs(h.fuss.x - q.p.x) < q.hx + 0.2 && Math.abs(h.fuss.z - q.p.z) < q.hz + 0.2 && Math.abs(h.fuss.y - q.p.y) < 0.35), im = lebend.some(h => Math.hypot(h.fuss.x - q.p.x, h.fuss.z - q.p.z) < 2.6 && h.fuss.y > q.p.y - 2.4 && h.fuss.y < q.p.y + 0.1);
      if (q.offen) { if (q.t > S.neu && !im) this.stufeStellen(q, false); } else if (drauf) { q.u += dt / S.haelt; if (q.u >= 1) this.stufeStellen(q, true); } else q.u = Math.max(0, q.u - dt / 3);
    }
    this.rabenSuchen(dt, lebend);
    // Kamin und Steigfeuer
    for (const Q of [this.L, this.F]) {
      if (Q.an || (Q === this.F && !this.frei)) { Q.da = false; continue; } const im = (p, m = 0) => Math.hypot(p.x - Q.stand.x, p.z - Q.stand.z) < S.bei + m && Math.abs(p.y - Q.stand.y) < 1.5, da = lebend.some(h => im(h.fuss)), voll = da && this.gegner.liste.some(g => g.aktiv && !g.tot && !g.liegt && g.zustand !== 'lauern' && im(g.p, 0.5));
      if (da && !Q.da && Q === this.L) this.einmal('kamin'); if (voll && !(this.vollT > this.uhr)) { this.vollT = this.uhr + 12; this.melden('voll'); }
      Q.da = da; Q.f = klemm(Q.f + (voll ? 0 : da ? dt / S.dauer : -dt / S.sinken), 0, 1); if (Q.f >= 1) this.zuenden(Q);
    }
  }

  // ---------- Lawinen ----------
  naechste(unten = []) {
    this.lawT = S.takt[0] + Math.random() * S.takt[1]; const frei = this.bahnen.filter(b => !b.an); if (!frei.length) return; const h = unten[Math.floor(Math.random() * unten.length)], bei = h && frei.find(b => b.drin(h.fuss)), b = bei && (Math.random() < 0.7 || this.letzte !== bei) ? bei : frei[Math.floor(Math.random() * frei.length)]; this.letzte = b; this.los(b);
  }
  los(b, t = 0, gross = 1) { b.start(t, gross); this.getroffen[this.bahnen.indexOf(b)].clear(); if (t > 0.6) return; if (this.ich && this.inRinne(this.ich.fuss, 6)) { this.einmal('lawine'); toene.spiele('lawine_knack', { p: V(b.x, this.ich.fuss.y + 8, Math.max(b.zo, this.ich.fuss.z - 14)), pegel: 1.1 }); } b.rollt = false; }
  // Lauter Knall in der Nähe (start.js) oder die Geschichte: die nächste Bahn, in der die meisten Gegner stehen
  erwachen() { if (this.gast || this.zu) return; const n = b => this.gegner.liste.filter(g => g.aktiv && !g.tot && b.drin(g.p)).length, b = this.bahnen.filter(b => !b.an).sort((a, c) => n(c) - n(a))[0]; if (b) this.los(b); }
  lawinen(dt) {
    this.traegt = 0; this.bahnen.forEach((b, i) => {
      if (!b.an) return; b.bild(dt); if (!b.rollt && b.t > LAWINE.warn + LAWINE.fall * 0.3) { b.rollt = true; const p = this.ich?.fuss; if (p) toene.spiele('lawine_rollt', { p: V(b.x, p.y + 1, Math.min(p.z, b.unten)), pegel: this.inRinne(p, 12) ? 1.3 * (b.gross || 1) : 0.6 }); }
      const z = b.front(); if (z == null) return; const im = (p, m = 0) => b.drin(p, m) && p.z < z + 0.7 && p.z > z - LAWINE.lang * 0.85 && p.y - this.hoehe(p.x, p.z) < S.hoch, T_ = this.getroffen[i], I = this.ich;
      if (I && !I.tot && im(I.fuss) && !this.imLee(I.fuss)) this.traegt = 1;
      if (I && !b.nahe && Math.abs(I.fuss.z - z) < 7 && Math.abs(I.fuss.x - b.x) < 9 && I.fuss.y < 30) { b.nahe = true; this.fx.wucht?.({ wackeln: 7 }); } if (z > b.unten - 2) b.nahe = false;
      if (this.gast) return;
      for (const h of this.H) if (!h.tot && !T_.has(h.id ?? 'ich') && im(h.fuss) && !this.imLee(h.fuss)) { T_.add(h.id ?? 'ich'); this.gegner.beiTreffer?.({ schaden: S.schaden, richtung: V(0, 0, 1), wucht: 0.6, schwer: true, von: null, ziel: h.id ?? null }); }
      for (const g of this.gegner.liste) if (g.aktiv && !g.tot && !g.liegt && !T_.has(g) && im(g.p, -0.2) && !this.imLee(g.p)) { T_.add(g); const r = this.gegner.schaden(g, g.w.leben * S.gegner, { richtung: V(0, 0, 1), wucht: 1.2, reaktion: 'um' }); this.gegner.stoss(g, V(0, 0, 1), S.stossen); if (r?.xp) this.belohnen?.(r.xp); if (r?.besiegt) this.mitgerissen = true; this.leben_.set(g, g.leben); }
    });
  }
  verschuetten(leise = false) {
    if (this.zu) return; this.zu = true; const M = this.M, fest = () => {
      if (this.kegelC) return; this.kegel.visible = true; this.kegel.updateMatrixWorld(true); this.kegel.traverse(o => { if (!o.isMesh || this.kegelC || !/_LOD1$/.test(o.name) && o.parent?.children.some(q => /_LOD1$/.test(q.name))) return; const a = o.geometry.attributes.position, P = new Float32Array(a.count * 3), v = V(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); P.set([v.x, v.y, v.z], i * 3); } const ix = o.geometry.index, I = ix ? new Uint32Array(ix.array) : Uint32Array.from({ length: a.count }, (_, i) => i); this.kegelC = this.welt.createCollider(R.ColliderDesc.trimesh(P, I)); });
      const p = this.ich?.fuss, St = this.steuerung; if (p && St && !St.klettern && Math.abs(p.x - M.verschuettet[0]) < 13 && p.z > M.verschuettet[2] - 1 && p.z < M.verschuettet[2] + 23 && p.y < 32) St.klettern = { t: 0, dauer: 0.8, ziel: { x: 0, y: Math.max(1, 9 - 0.35 * (p.z - M.verschuettet[2])), z: 0 }, weg: { x: 0, y: 0, z: 0 } };
    };
    if (leise) { this.waechte.visible = false; fest(); return; } this.melden('zu'); this.bahnen.forEach((b, i) => { if (b.an) b.t = null; this.los(b, 0, 1.7); b.rollt = false; b.t = -0.12 * i; }); this.zuT = 0; this.fest_ = fest; toene.spiele('lawine_knack', { p: V(...M.waechte), pegel: 1.4 });
  }

  // ---------- Raben ----------
  // Erreicht im Kampf kein Gegner den Helden (keiner auf seiner Höhe in der Nähe, keiner zielt), finden ihn die Raben
  rabenSuchen(dt, lebend) {
    const B = S.rabe; for (const h of lebend) {
      const id = h.id ?? 'ich', p = h.fuss, wer = this.gegner.gruppen.filter(G => G.zustand === 'kampf').flatMap(G => G.glieder).filter(g => g.aktiv && !g.tot && Math.hypot(g.p.x - p.x, g.p.z - p.z) < 26), nah = wer.some(g => Math.abs(g.p.y - p.y) < 1.7 && Math.hypot(g.p.x - p.x, g.p.z - p.z) < 9 || ['zielen', 'laden', 'angriff'].includes(g.zustand) && Math.abs(g.p.y - p.y) < 5);
      let t = this.fern.get(id) || 0; t = wer.length && !nah ? t + dt : Math.max(0, Math.min(t, B.erst) - 1.5 * dt); if (t > B.erst + B.takt) { t = B.erst; const v = this.gegner.heldV?.(h.id) || V(), q = V(p.x + 0.5 * v.x, p.y, p.z + 0.5 * v.z); this.stossen(q); } this.fern.set(id, t);
    }
  }
  stossen(p, t = 0) { this.stuerze.push({ p, t }); this.raben.stossen(p, S.rabe.warn); toene.spiele('raben_stoss', { p, pegel: 0.9 }); if (this.ich && p.distanceTo(this.ich.fuss) < 5) this.einmal('raben'); }
  rabenStuerze(dt) {
    const B = S.rabe; for (const s of this.stuerze) {
      const alt = s.t; s.t += dt; if (alt >= B.warn || s.t < B.warn) continue; this.fx.rauch?.(s.p.clone().setY(s.p.y + 0.2), { n: 5, farbe: '#dfe9f0', groesse: 0.9, dauer: 0.8, tempo: 1.4 }); if (this.gast) continue;
      for (const h of this.H) { const x = h.fuss.x - s.p.x, z = h.fuss.z - s.p.z, l = Math.hypot(x, z); if (!h.tot && l < B.r && Math.abs(h.fuss.y - s.p.y) < 2) this.gegner.beiTreffer?.({ schaden: B.schaden, richtung: V(x / (l || 1), 0, z / (l || 1)), wucht: 0.5, schwer: false, von: null, ziel: h.id ?? null }); }
    }
    this.stuerze = this.stuerze.filter(s => s.t < B.warn + 0.05); this.rabenK.forEach((k, i) => { const s = this.stuerze[i]; k.an = !!s; if (s) { k.p.copy(s.p); k.u = klemm(s.t / B.warn, 0, 1); } });
  }
  // Absturz: Unter den Klippen liegt das Eis des Fjords, von dort führt kein Weg herauf
  absturz(dt, St, p) {
    const [x0, x1, z0, z1, y0] = S.schacht; if (St.vy < -S.bremst && p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && p.y > y0) St.vy = -S.bremst;
    if ((this.sicherT = (this.sicherT || 0) - dt) <= 0 && St.amBoden && p.y > 3 && !St.klettern && !this.traegt && Math.abs(this.hoehe(p.x, p.z) - p.y) < 0.5 && [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].every(([x, z]) => Math.abs(this.hoehe(p.x + x, p.z + z) - p.y) < 1.1)) { this.sicherT = 0.4; this.sicher = { p: p.clone(), blick: St.blick }; }
    if (St.amBoden && p.y > S.oben) this.oben = true;   // ab jetzt geht es nach einer Niederlage oben am Rabenfels weiter (start.js, marker.spawns oben)
    const q = this.sicher; if (!q) return; const tief = !St.amBoden && !this.traegt && St.vy < -10 && q.p.y - p.y > S.fall && Math.hypot(p.x - q.p.x, p.z - q.p.z) < 12;      // vom Seil über die Kante gerissen: der Wind trägt ihn zurück, sonst fiele er 30 m auf den Sims
    if (!tief && !(p.y < 2.2 && p.z < 45 && St.amBoden)) return;
    this.melden('sturz'); this.gegner.beiTreffer?.({ schaden: S.sturz, richtung: V(0, 0, 1), wucht: 0, schwer: true, von: null, ziel: null }); St.zurueck(q.p.clone().setY(q.p.y + 0.05), q.blick); this.fx.rauch?.(q.p.clone().setY(q.p.y + 0.6), { n: 14, farbe: '#dfe9f0', groesse: 1.4, dauer: 1.2, tempo: 1.6 });
  }

  // ---------- Böen ----------
  boeStart(nr, t = 0) { this.nr = nr; this.boe = { nr, t }; if (t < 0.8 && this.ich && this.amSims(this.ich.fuss)) { toene.spiele('steig_boe', { p: V(this.ich.fuss.x, this.ich.fuss.y + 2, this.ich.fuss.z + 8), pegel: 1 }); this.einmal('boe'); } }
  get weht_() { const b = this.boe, B = S.boe; if (!b) return 0; const t = b.t - B.warn; return t < 0 ? 0.15 * glatt(b.t / B.warn) : t < B.dauer ? 0.15 + 0.85 * glatt(t / 0.22) * (1 - glatt((t - B.dauer + 0.3) / 0.3)) : 0; }
  // Der eigene Held: Wind und Lawine schieben jeden selbst, Schaden verteilt der Gastgeber
  eigener(dt) {
    const St = this.steuerung, p = this.ich.fuss; if (this.boe) this.boe.t += dt; if (!St) return; if (!this.ich.tot) this.absturz(dt, St, p);
    const da = !this.ich.tot && !St.klettern, w = da && this.boe && this.amSims(p) && !this.inNische(p) ? this.weht_ : 0; this.schiebt = (this.schiebt || 0) + (w - (this.schiebt || 0)) * Math.min(1, dt * 9); const l = this.trag = (this.trag || 0) + ((da ? this.traegt : 0) - (this.trag || 0)) * Math.min(1, dt * (this.traegt ? 14 : 5));
    if (this.schiebt > 0.02 || l > 0.02) { const W = St.wind ||= { x: 0, z: 0 }, B = S.boe; W.x = B.ri[0] * B.tempo * this.schiebt; W.z = B.ri[1] * B.tempo * this.schiebt + S.tragen * l; this.windAn = true; } else if (this.windAn) { this.windAn = false; St.wind = null; }
  }

  // ---------- Dünne Stufen ----------
  stufeStellen(q, offen, leise = false) {
    if (q.offen === offen) return; q.offen = offen; q.t = 0; q.u = 0; q.c.setEnabled(!offen); if (leise) return;
    if (offen) { const p = q.p.clone(); this.scherben.werfen(p.clone().setY(p.y - 0.2), 2, 60, 0.7, p.y - 4); this.fx.rauch?.(p, { n: 8, farbe: '#cfe0ea', groesse: 1.3, dauer: 1.2, tempo: 1.4 }); toene.spiele('eis_bricht', { p, pegel: 1 }); }
    else toene.spiele('eis_knackt', { p: q.p, pegel: 0.5, tief: 3 });
  }
  stufenBild(dt) {
    this.scherben.bild(dt);
    for (const q of this.stufen) {
      const wachs = q.offen ? glatt((q.t - S.neu + 1.6) / 1.6) : 1; q.o.visible = !q.offen || wachs > 0.02; q.o.scale.setScalar(0.4 + 0.6 * wachs); const z = q.offen ? 0 : q.u; q.o.position.set(q.p.x + 0.03 * z * Math.sin(this.uhr * 61), q.p.y - 0.05 * z, q.p.z + 0.03 * z * Math.sin(this.uhr * 53)); q.o.rotation.z = 0.02 * z * Math.sin(this.uhr * 47);
      if (z > 0.05 && z > (q.alt || 0)) { this.einmal('stufe'); if ((q.knackT -= dt) <= 0) { q.knackT = S.knack; toene.spiele('eis_knackt', { p: q.p, pegel: 0.7 + 0.5 * z }); this.scherben.werfen(q.p.clone().setY(q.p.y - 0.7), 1.8, 7, 0.35, q.p.y - 4); } } q.alt = z;
    }
  }

  // ---------- Feuer ----------
  zuenden(Q, leise = false) {
    if (Q.an) return; Q.an = true; Q.f = 1; Q.da = false; Q.schutz.an = true; if (leise) { Q.schein = 1; return; } const p = Q.p.clone(), gross = Q === this.F; if (gross) p.y += 1.4;
    this.fx.funken?.(p, { n: gross ? 60 : 18, farbe: '#ffb45a', tempo: gross ? 6 : 2.6 }); this.fx.ring?.(Q.stand.clone().setY(Q.stand.y + 0.04), '#ffcf8a', Q.schutz.r * 0.8, 0.8); if (gross) this.fx.wucht?.({ wackeln: 7 }); toene.spiele('feuer_wurf', { p, pegel: gross ? 1.1 : 0.6, tief: gross ? 5 : 0 }); this.melden(gross ? 'feuer' : 'hell'); if (gross) this.kettenT = this.uhr + 2.5;
  }
  // Laternen auf den Booten, die durch die Rinne im Eis kommen: ein Aufruf Glut, ein Aufruf Schein
  bootBauen(P) {
    this.boote = P.map(([x, z], i) => ({ x, z, i })); if (!P.length) return; const n = P.length, m = new T.MeshBasicMaterial({ name: 'bootslaterne', color: '#ffb45e', fog: false, toneMapped: false }); this.bLicht = new T.InstancedMesh(new T.SphereGeometry(0.34, 8, 6), m, n); this.bLicht.frustumCulled = false; this.bLicht.visible = false;
    const { positionGeometry, cameraPosition, instanceIndex, attribute, varying, uv, length, smoothstep, vec3, normalize, cross, color, exp } = T.TSL, g = new T.InstancedBufferGeometry(), k = new T.PlaneGeometry(1, 1); g.index = k.index; g.setAttribute('position', k.attributes.position); g.setAttribute('uv', k.attributes.uv); this.bOrt = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('ort', this.bOrt); g.instanceCount = n;
    const h = new T.MeshBasicNodeMaterial({ name: 'bootsschein', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), o = attribute('ort', 'vec4'), zu = normalize(o.xyz.sub(cameraPosition)), re = normalize(cross(vec3(0, 1, 0), zu)), ho = cross(zu, re); h.positionNode = o.xyz.add(re.mul(positionGeometry.x.mul(9))).add(ho.mul(positionGeometry.y.mul(9))); const l = length(uv().sub(0.5).mul(2)); h.colorNode = color('#ff9a48').mul(exp(l.mul(-4.6)).mul(smoothstep(1, 0.6, l))).mul(varying(o.w)).mul(1.1); h.toneMapped = false;
    this.bSchein = new T.Mesh(g, h); this.bSchein.frustumCulled = false; this.bSchein.visible = false; this.bSchein.renderOrder = 4; this.gruppe.add(this.bLicht, this.bSchein); this._b = new T.Object3D();
  }
  bootBild() {
    const an = this.F.an && (this.gemerkt?.('w22_feuer') || this.hafen) && this.uhr > (this.kettenT || 0); if (!this.bLicht) return; this.bLicht.visible = this.bSchein.visible = !!an; if (!an) return; this.kT ??= this.uhr - (this.kettenT ? 0 : 60); const t = this.uhr - this.kT, O = this._b;
    this.boote.forEach((b, i) => { const k = glatt((t - i * 0.55) / 0.9), w = this.uhr * 0.5 + i * 1.7; O.position.set(b.x + 0.5 * Math.sin(w * 0.6), 1.7 + 0.12 * Math.sin(w), b.z - ((this.uhr * 0.25 + i * 0.3) % 3)); O.scale.setScalar(Math.max(0.001, k)); O.updateMatrix(); this.bLicht.setMatrixAt(i, O.matrix); this.bOrt.setXYZW(i, O.position.x, O.position.y, O.position.z, k * (0.9 + 0.1 * Math.sin(w * 7))); }); this.bLicht.instanceMatrix.needsUpdate = true; this.bOrt.needsUpdate = true;
  }

  // ---------- Schaden: es gibt kein eigenes Ziel ----------
  schaden() {} aktion() {} stoss() {} zug() {} schub() {} hoch() {} nass() {} betaeuben() {} halten() {} versenken() {} langsam() {}
  gefahren() {   // für Testspieler: Bahnen, die gerade kommen
    return this.bahnen.filter(b => b.an).map(b => ({ art: 'lawine', x: b.x, hw: b.hw, bis: z => b.bis(z) }));
  }

  // ---------- Netz ----------
  stand() { return { l: this.bahnen.map(b => b.an ? r2(b.t) : -9), b: this.boe ? [this.boe.nr, r2(this.boe.t)] : 0, s: this.stufen.map(q => q.offen ? -r2(Math.max(0.01, q.t)) : r2(q.u)), f: [this.L, this.F].map(Q => Q.an ? 2 : r2(Q.f) * (Q.da ? 1 : -1)), z: this.zu ? 1 : 0, ...(this.stuerze.length ? { r: this.stuerze.map(s => [r2(s.p.x), r2(s.p.y), r2(s.p.z), r2(s.t)]) } : {}) }; }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); }
  folgen() {
    const e = this.letzterStand; if (!e || e._neu === this.standZeit) return; const erst = !this.gefolgt; this.gefolgt = true; e._neu = this.standZeit;
    if (e.z && !this.zu) this.verschuetten(erst); this.bahnen.forEach((b, i) => { const t = e.l[i]; if (t > -5 && !this.zu) { if (!b.an) { if (!(t > b.dauer - 0.5)) this.los(b, t); } else if (Math.abs(b.t - t) > 0.3) b.t = t; } });
    if (e.b && e.b[0] !== this.boe?.nr) this.boeStart(...e.b); else if (e.b && Math.abs(this.boe.t - e.b[1]) > 0.25) this.boe.t = e.b[1]; else if (!e.b) this.boe = null;
    if (!erst) for (const [x, y, z, t] of e.r || []) if (!this.stuerze.some(s => Math.hypot(s.p.x - x, s.p.z - z) < 0.05)) this.stossen(V(x, y, z), t);
    this.stufen.forEach((q, i) => { const s = e.s[i]; this.stufeStellen(q, s < 0, erst); if (s < 0) q.t = -s; else q.u = s; }); [this.L, this.F].forEach((Q, i) => { if (e.f[i] === 2) this.zuenden(Q, erst); else if (!Q.an) { Q.f = Math.abs(e.f[i]); Q.da = e.f[i] > 0; } });
  }

  // ---------- Bild ----------
  lichtStellen() { for (const Q of [this.L, this.F]) { if (Q.licht) Q.licht.an = Q.schein; Q.korb.an = Q.schein; } }
  bild(dt) {
    let neu = false; const p = this.ich.fuss; for (const Q of [this.L, this.F]) {
      const soll = Q.an ? 1 : Q.f * 0.12; if (Math.abs(Q.schein - soll) > 0.001) { Q.schein = Q.schein < soll ? Math.min(soll, Q.schein + dt / 1.1) : Math.max(soll, Q.schein - dt / 1.1); neu = true; }
      const k = Q.kreis; k.an = !Q.an && (Q === this.L || this.frei) && Q.stand.distanceTo(p) < S.nah; if (k.an) { k.u = Q.f; k.kraft = Q.da ? 1 : 0.5; }
    }
    if (neu) this.lichtStellen();
    // Schutz zeigt sich erst, wenn man ihn braucht: hinter den Felsen bei der Lawine, in den Nischen bei der Böe
    const b = this.bahnen.find(b => b.an && b.t < b.dauer); this.leeK.forEach((k, i) => { const l = this.lee[i]; k.an = !!b && this.inRinne(p, 2) && Math.abs(l.p.z - p.z) < 12 && Math.abs(l.p.x - p.x) < 9; if (k.an) { k.u = klemm(b.t / (LAWINE.warn + LAWINE.fall), 0, 1); k.kraft = this.imLee(p) ? 0.45 : 0.85; } });
    this.nischeK.forEach((k, i) => { const l = this.nischen[i]; k.an = !!this.boe && l.p.distanceTo(p) < 16; if (k.an) { k.u = klemm(this.boe.t / S.boe.warn, 0, 1); k.kraft = this.inNische(p) ? 0.45 : 0.9; } });
    if (this.zuT != null) { this.zuT += dt; const u = this.zuT / LAWINE.warn; this.waechte.position.y = this.M.waechte[1] - 9 * Math.max(0, u - 1) ** 2; this.waechte.position.z = this.M.waechte[2] + 1.5 * Math.max(0, u - 1); this.waechte.visible = u < 1.7; const k = glatt((this.zuT - LAWINE.warn - LAWINE.fall) / 1.2); if (k > 0) { this.kegel.visible = true; this.kegel.position.y = this.M.verschuettet[1] - 7 * (1 - k); } if (k >= 1) { this.zuT = null; this.fest_(); } }
    const s = this.weht_, hier = this.amSims(p) || this.schiebt > 0.05; this.sturm.bild(dt, { kraft: hier && this.boe ? 0.12 : 0, auge: 0, boe: hier ? s : 0, wand: 0 }, null, 3); this.bootBild();
  }
}
