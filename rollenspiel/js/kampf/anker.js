// Der Ankerplatz (Akt III, Insel 22): der zerstörte Hafen im Eis. Hülle um den Ankerträger (ankertraeger.js):
//   Eis       dünne Platten in der Rinne, im Hafenbecken und neben dem dritten Schiff (eis.js). Dort führt ein Tauchgang in den Kielraum.
//   Lampe     Wer A.dauer Sekunden im Kreis unter der Lampe im Laderaum steht, bei dem zündet das Irrlicht sie an. In ihren Schein geht kein Nachtgänger.
//   Boote     Drei Kähne am Rand des Beckens. Sie halten einen Wurf und einen Ansturm auf, danach sind sie Trümmer.
//   Feuer     Ist der Ankerträger gefallen, lässt sich auf dem Hafenkopf das Leuchtfeuer anzünden (gemerkt als marker.boss.feuer.merke).
// Nach außen ein einziger großer Gegner: Ziele, Treffer und Anzeige sind die des Ankerträgers.
// marker.boss: { art: 'anker', datei, titel, mitte, radius, merke, platten (eis.js), kaehne: [{ p, dreh }], start: { p, blick }, wach: [x, z, r],
//   lampe: { name (Licht der Karte), p, stand, r }, feuer: { name (marker.feuer und Licht), p, stand, merke }, lichter: [{ p, r }] (immer an) }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.128';
import { R } from '../physik.js?v=n0.128';
import * as toene from './toene_datei.js?v=n0.128';
import { Eis } from './eis.js?v=n0.128';
import { Ankertraeger } from './ankertraeger.js?v=n0.128';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), r2 = x => Math.round(x * 100) / 100;
const ORDNER = new URL('../../../modelle/', import.meta.url).href;
export const A = { bei: 2.2, dauer: 3.0, sinken: 9, nah: 15, boot: 4.4, bord: 1.5 };   // Kreis unter Lampe und Feuer (m), so lange (s), so langsam verliert es sich, Anzeige ab hier; halbe Länge und halbe Breite eines Boots
const WORTE = {
  lampe: ['Eine Laterne, noch voll Öl', 'Bleib darunter, bis das Irrlicht sie anzündet'], hell: ['Die Laterne brennt', 'In ihren Schein geht kein Nachtgänger'],
  voll: ['Zuerst der Kreis', 'Solange ein Gegner darin steht, fängt der Docht kein Feuer'], feuer: ['Das Hafenfeuer brennt', 'Man sieht es bis hinauf zum Rabenstieg'],
};

export class Anker {
  constructor({ szene, welt, gegner, effekte, marker, karte = null, hoehe }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe }); this.Z = effekte.zeichen; this.M = marker; this.karte = karte; this.mitte = V(...marker.mitte); this.uhr = 0; this.fx_ = effekte; this.netz_ = null; this.element_ = () => null;
    this.gruppe = new T.Group(); this.gruppe.name = 'ankerplatz';
  }
  // Der Ankerträger bekommt alles, was start.js an den großen Gegner der Insel hängt
  set fx(v) { this.fx_ = v; if (this.traeger) this.traeger.fx = v; } get fx() { return this.fx_; }
  set netz(v) { this.netz_ = v; if (this.traeger) this.traeger.netz = v; } get netz() { return this.netz_; }
  set element(v) { this.element_ = v; if (this.traeger) this.traeger.element = v; } get element() { return this.element_; }
  set steuerung(v) { this.st_ = v; if (this.eis) this.eis.steuerung = v; } get steuerung() { return this.st_; }
  get handles() { return this.traeger?.handles || new Map(); }
  get liste() { return this.traeger?.liste || []; }
  get alle() { return this.traeger?.alle || []; }
  get ziel() { return this.traeger?.ziel || {}; }
  get kampf() { return !!this.traeger?.kampf; }
  get zustand() { return this.traeger?.zustand || 'ruht'; }
  get zt() { return this.traeger?.zt || 0; }
  get tot() { return !!this.traeger?.tot; }
  get besiegt() { return !!this.traeger?.besiegt; }
  get gast() { return this.netz_?.rolle === 'gast'; }
  get lampeAn() { return !!this.L?.an; }
  get feuerAn() { return !!this.F?.an; }
  get p() { return this.traeger?.p || this.mitte; }
  melden(w) { const [text, unter] = WORTE[w]; this.gegner.meldung = { text, unter }; }

  async laden(loader) {
    const M = this.M, s = werkstoffe((await loader.loadAsync(ORDNER + M.datei)).scene, M.datei.split('/').pop()); await werkstoffeBereit();
    const teil = (n, schatten = true) => { const k = s.getObjectByName(n).clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); const g = new T.Group(); g.add(k); g.traverse(o => { if (o.isMesh) { o.castShadow = schatten; o.receiveShadow = true; } }); return g; };
    this.eis = new Eis({ szene: this.szene, welt: this.welt, gegner: this.gegner, effekte: this.effekte, platten: M.platten, teil: n => teil(n, false) }); this.eis.hoehe = this.hoehe; this.eis.steuerung = this.st_; this.gegner.eis = this.eis;
    this.boote = M.kaehne.map(m => this.bootBauen(m, teil));
    const lampen = Object.fromEntries((this.karte?.lichter || []).filter(l => l.name).map(l => [l.name, l]));
    const stelle = (m, r) => ({ m, p: V(...m.p), stand: V(...m.stand), f: 0, da: false, an: false, schein: 0, licht: lampen[m.name], schutz: { p: V(...m.stand), r, an: false }, kreis: this.Z?.neu({ art: 'warn', r: A.bei, farbe: '#2fc9b4', p: V(...m.stand) }) || {} });
    this.L = stelle(M.lampe, M.lampe.r); this.F = stelle(M.feuer, 7); this.F.korb = this.karte?.feuer?.find(f => f.name === M.feuer.name) || {};
    const lampe = teil('haengelampe'); lampe.position.copy(this.L.p); this.gruppe.add(lampe); this.glut = new T.Mesh(new T.SphereGeometry(0.11, 10, 8).scale(1, 1.5, 1), new T.MeshBasicMaterial({ name: 'lampenflamme', color: '#ffc070' })); this.glut.position.copy(this.L.p); this.glut.visible = false; this.gruppe.add(this.glut);
    this.gegner.lichter = [...M.lichter.map(l => ({ p: V(...l.p), r: l.r, an: true })), this.L.schutz, this.F.schutz];
    const [wx, wz, wr] = M.wach, t = new Ankertraeger({ szene: this.szene, welt: this.welt, gegner: this.gegner, effekte: this.effekte, marker: { art: 'ankertraeger', p: M.start.p, blick: M.start.blick, mitte: [M.mitte[0], M.mitte[2]], radius: M.radius, wach: 13, ausloeser: [{ p: [wx, 0, wz], r: wr }] }, karte: this.karte, hoehe: this.hoehe });
    t.umfeld = this; await t.laden(loader); for (const z of t.alle) z.gruppe = this; this.traeger = t; Object.assign(t, { fx: this.fx_, netz: this.netz_, element: this.element_ });
    this.szene.add(this.gruppe); if (this.gemerkt?.(M.feuer.merke)) this.zuenden(this.F, true); this.lichtStellen(); return this;
  }

  // ---------- Boote: Deckung, die einmal hält ----------
  bootBauen(m, teil) {
    const g = new T.Group(); g.position.set(...m.p); g.rotation.y = m.dreh; const ganz = teil('kahn'), bruch = teil('kahn_bruch'); bruch.visible = false; g.add(ganz, bruch); this.gruppe.add(g); const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), m.dreh), c = (x, y, hx, hy, hz) => { const p = V(x, y, 0).applyQuaternion(q).add(g.position); return this.welt.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(p.x, p.y, p.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })); };
    const b = { p: V(...m.p), r: V(1, 0, 0).applyQuaternion(q), ganz, bruch, heil: true, fest: [c(0, 1.0, 2.8, 1.1, 1.45), c(-3.7, 1.0, 1.2, 1.1, 0.9), c(3.7, 1.0, 1.2, 1.1, 0.9)], rest: [c(-2.6, 0.3, 1.5, 0.35, 1.1), c(2.6, 0.3, 1.5, 0.35, 1.1)] }; for (const k of b.rest) k.setEnabled(false); return b;
  }
  bootStellen(b, heil, leise = false) {
    if (b.heil === heil) return; b.heil = heil; b.ganz.visible = heil; b.bruch.visible = !heil; for (const k of b.fest) k.setEnabled(heil); for (const k of b.rest) k.setEnabled(!heil); if (heil || leise) return;
    const p = b.p.clone().setY(1); for (let i = -1; i < 2; i++) this.fx_.splitter?.(p.clone().addScaledVector(b.r, i * 2.6), { n: 34, farbe: i ? '#4a3a2a' : '#7a6448', tempo: 7, dauer: 1.3, groesse: 0.2, stoff: 'holz', richtung: V(0, 0.9, 0) }); this.fx_.rauch?.(p, { n: 16, farbe: '#d5dee4', groesse: 2, dauer: 1.8, tempo: 2.6 }); this.fx_.wucht?.({ wackeln: 9 }); toene.spiele('at_bruch', { p, pegel: 1.3 });
  }
  bootAb(b, x, z) { const dx = x - b.p.x, dz = z - b.p.z, l = klemm(dx * b.r.x + dz * b.r.z, -A.boot, A.boot); return Math.hypot(dx - b.r.x * l, dz - b.r.z * l); }
  // Schlag oder Ansturm trifft ein Boot im Kreis
  kahn(p, r) { let n = false; for (const b of this.boote) if (b.heil && this.bootAb(b, p.x, p.z) < r + A.bord * 0.7) { this.bootStellen(b, false); n = true; } return n; }
  // Liegt ein heiles Boot zwischen ihm und dem Ziel, trifft der Anker das Boot
  deckung(von, nach) {
    const d = nach.clone().sub(von), n = Math.ceil(Math.hypot(d.x, d.z) / 0.5); for (let i = 4; i < n; i++) { const x = von.x + d.x * i / n, z = von.z + d.z * i / n; for (const b of this.boote) if (b.heil && this.bootAb(b, x, z) < A.bord * 0.8) return V(x, 0, z); } return null;
  }
  // Der Ankerträger fängt von vorn an (alle gefallen oder fort)
  neuerAnlauf() { if (!this.traeger) return; this.eis.zuruecksetzen(); for (const b of this.boote) this.bootStellen(b, true, true); }

  endzustand() { this.traeger.endzustand(); if (this.karte) this.karte[this.M.merke] = true; this.eis.zuruecksetzen(); }

  // ---------- Je Schritt ----------
  bewegen(dt, ctx) {
    if (!this.traeger) return; this.uhr += dt; const ich = this.ich = { fuss: ctx.fuss, tot: ctx.heldTot }; this.H = this.gast ? [{ id: null, ...ich }] : this.gegner._helden || [{ id: null, ...ich }];
    this.traeger.bewegen(dt, ctx); if (this.gast) this.folgen(); else this.rechnen(dt); if (this.karte && this.besiegt) this.karte[this.M.merke] = true;
    this.eis.schritt(dt, this.H, ich, this.gast); this.bild(dt);
  }
  rechnen(dt) {
    const lebend = this.H.filter(h => !h.tot);
    for (const S of [this.L, this.F]) {
      if (S.an || (S === this.F && !this.besiegt)) { S.da = false; continue; } const im = (p, m = 0) => Math.hypot(p.x - S.stand.x, p.z - S.stand.z) < A.bei + m && Math.abs(p.y - S.stand.y) < 1.5, da = lebend.some(h => im(h.fuss)), voll = da && this.gegner.liste.some(g => g.aktiv && !g.tot && !g.liegt && g.zustand !== 'lauern' && im(g.p, 0.5));
      if (da && !S.da && !S.gesagt && S === this.L) { S.gesagt = true; this.melden('lampe'); } if (voll && !(this.vollT > this.uhr)) { this.vollT = this.uhr + 12; this.melden('voll'); }
      S.da = da; S.f = klemm(S.f + (voll ? 0 : da ? dt / A.dauer : -dt / A.sinken), 0, 1); if (S.f >= 1) this.zuenden(S);
    }
  }
  zuenden(S, leise = false) {
    if (S.an) return; S.an = true; S.f = 1; S.da = false; S.schutz.an = true; if (leise) { S.schein = 1; return; } const p = S.p.clone(), gross = S === this.F; if (gross) p.y += 1;
    this.fx_.funken?.(p, { n: gross ? 46 : 18, farbe: '#ffb45a', tempo: gross ? 5 : 2.6 }); this.fx_.ring?.(S.stand.clone().setY(S.stand.y + 0.04), '#ffcf8a', S.schutz.r * 0.8, 0.8); if (gross) this.fx_.wucht?.({ wackeln: 6 }); toene.spiele('feuer_wurf', { p, pegel: gross ? 1 : 0.6, tief: gross ? 5 : 0 }); this.melden(gross ? 'feuer' : 'hell');
  }

  // ---------- Schaden: alles geht an den Ankerträger ----------
  schaden(...a) { return this.traeger.schaden(...a); } aktion(a) { this.traeger.aktion(a); }
  erwachen() { if ((this.H || []).some(h => !h.tot && Math.hypot(h.fuss.x - this.mitte.x, h.fuss.z - this.mitte.z) < this.M.radius)) this.traeger.erwachen(); }
  stoss(...a) { this.traeger.stoss(...a); } zug(...a) { this.traeger.zug(...a); } schub(...a) { this.traeger.schub(...a); } hoch(...a) { this.traeger.hoch(...a); } nass(...a) { return this.traeger.nass(...a); }
  betaeuben(...a) { return this.traeger.betaeuben(...a); } halten(...a) { return this.traeger.halten(...a); } versenken(...a) { return this.traeger.versenken(...a); } langsam(...a) { return this.traeger.langsam(...a); }
  gefahren() { return this.traeger?.gefahren() || []; }

  // ---------- Netz ----------
  stand() { return { e: this.eis.stand(), b: this.boote.map(b => b.heil ? 1 : 0), f: [this.L, this.F].map(S => S.an ? 2 : r2(S.f) * (S.da ? 1 : -1)), T: this.traeger.stand() }; }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); if (e.T) this.traeger.standNehmen(e.T); }
  folgen() {
    const e = this.letzterStand; if (!e || e._neu === this.standZeit) return; const erst = e._neu == null && !this.gefolgt; this.gefolgt = true; e._neu = this.standZeit; this.eis.folgen(e.e); this.boote.forEach((b, i) => this.bootStellen(b, !!e.b[i], erst));
    [this.L, this.F].forEach((S, i) => { if (e.f[i] === 2) this.zuenden(S, erst); else if (!S.an) { S.f = Math.abs(e.f[i]); S.da = e.f[i] > 0; } });
  }

  // ---------- Bild ----------
  lichtStellen() { for (const S of [this.L, this.F]) if (S.licht) S.licht.an = S.schein; this.F.korb.an = this.F.schein; this.glut.visible = this.L.schein > 0.02; this.glut.scale.setScalar(0.4 + 0.6 * this.L.schein); }
  bild(dt) {
    let neu = false; for (const S of [this.L, this.F]) {
      const soll = S.an ? 1 : S.f * 0.12; if (Math.abs(S.schein - soll) > 0.001) { S.schein = S.schein < soll ? Math.min(soll, S.schein + dt / 1.1) : Math.max(soll, S.schein - dt / 1.1); neu = true; }
      const k = S.kreis; k.an = !S.an && (S === this.L || this.besiegt) && !!this.ich && S.stand.distanceTo(this.ich.fuss) < A.nah; if (k.an) { k.u = S.f; k.kraft = S.da ? 1 : 0.5; }
    }
    if (neu) this.lichtStellen();
  }
}
