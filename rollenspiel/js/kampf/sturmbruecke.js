// Die Brücke von Safra (Akt II, Insel 15): ein Sandsturm, drei Sturmhörner auf der Fahrbahn und im Auge des Sturms die Fliegenmaske.
//   Sturm   Sobald jemand auf der Fahrbahn steht, rufen die Hörner Böen. Ein Horn tönt, der Wind schwillt an (S.boe.warn s), dann fegt er von
//           Süden über die Brücke: wer nicht im Windschatten steht (lee: Windwände und Türmchen), wird nach Norden gedrückt und vom Sand
//           geschliffen. Gegner taumeln genauso. Je weniger Hörner stehen, desto seltener die Böen, aber desto dichter der Sand.
//   Hörner  Ziele wie die Stützen der Schluchten. Jedes hat seine Wache (gruppe), ein Treffer weckt sie. Reihenfolge frei.
//   Auge    Sind alle Hörner zerschlagen und die Wachen besiegt, wird es still. Auf dem Platz erhebt sich die Fliegenmaske (fliegenmaske.js),
//           sie läuft ganz für sich. Ist sie besiegt, zieht der Sturm ab, die Fallgatter gehen auf, marker.boss.merke ist gemerkt.
// Nach außen ein großer Gegner: Ziele sind die Hörner und im Auge die der Maske. Rechnen: allein oder Gastgeber; Gäste zeigen den Stand. Den eigenen
// Helden schiebt jeder selbst (steuerung.wind), Schaden verteilt der Gastgeber.
//   Folgen der Entscheidung im Hospiz (gemerkt, beim Gastgeber): w14_mitgenommen lässt die Leiber im Bett je einmal erstarren, damit oder mit
//   w14_splitter fällt auch die Maske einmal von selbst; w14_versteckt: ein Maskierter auf dem Platz fehlt, er sucht noch.
// marker.boss: { art: 'sturmbruecke', datei (glb mit sturmhorn, hornrest, fallgatter), titel, mitte, merke, feld: { x, z, platz, platzZ, y }, hoerner: [{ p, dreh, gruppe }],
//   lee: [{ p, r }], amTor: { p, dreh, gr }, stocken: Gruppe der Leiber im Flussbett, weniger: [Gruppe, Glied, das fehlen kann], gatter: [{ p, dreh }], maske: { … wie marker.boss der Fliegenmaske }, wachen: [Gruppen, die fort sind, wenn alles gemerkt ist] }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.129';
import { R } from '../physik.js?v=n0.129';
import * as toene from './toene_datei.js?v=n0.129';
import { Fliegenmaske } from './fliegenmaske.js?v=n0.129';
import { Sturm } from './sturm.js?v=n0.129';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, r2 = x => +(+x).toFixed(2);
const ORDNER = new URL('../../../modelle/', import.meta.url).href;
export const S = {
  horn: 110, mehrSpieler: 0.5, xp: 40, auf: 2.6, hub: 2.2,
  boe: { erst: 3.5, pause: [15, 12, 9], warn: 2.3, dauer: 1.7, tempo: 5.4, takt: 0.55, schaden: 5, taumeln: 1.1 },   // pause nach Zahl der Hörner, die noch stehen: 1, 2, 3
  luft: { ruht: 0.27, sturm: 0.60, jeHorn: 0.09, auge: 0.30 }, still: 3.2, klar: 7, stocken: 0.8, starr: 3.6, fern: 2.5,
  wurf: { innen: 24.9, aussen: 32.4, weit: 14, hoch: 13.3, tempo: 8, fall: 9 },   // Abwind am Torhaus: x der Brücke, wie weit daneben, ab welcher Höhe auch darüber
  dach: { hoch: 1.75, ruhe: 0.6, dauer: 0.55, tempo: 11, x: 27, z: 10.5 },   // Mauern, Eckturm und Hörner: wer dort oben stehen bleibt, den fegt der Wind auf die Brücke
  traegt: [14, 26],   // so weit (m) trägt der Sturm einen Schuss zu einer Welle, die noch lauert: während eine andere kämpft, sonst
  rand: { ab: 14.5, weich: 1.5, tempo: 4.4 },   // Rand des Auges: weiter draußen drückt der Sturm den Helden zur Maske zurück, solange sie kämpft
};
const ZUSTAND = ['ruht', 'sturm', 'auge', 'klar', 'fertig'];
const WORTE = {
  sturm: ['Der Sturm kommt', 'Drei Hörner rufen ihn. Zerschlag sie'], boe: ['Eine Böe', 'In den Windschatten! Das Irrlicht zeigt ihn dir'],
  horn: ['Ein Horn schweigt', n => n > 1 ? 'Noch zwei' : 'Noch eins'], wachen: ['Die Hörner schweigen', 'Aber noch stehen Wachen auf der Brücke'],
  auge: ['Das Auge des Sturms', 'Auf dem Platz bewegt sich etwas'], klar: ['Der Sturm zieht ab', 'Die Tore der Brücke sind offen'], stocken: ['Das Bruchstück wird warm', 'Die Fliegen vergessen ihre Gestalt'],
  wurf: ['Der Sturm wirft dich zurück', 'Außen am Tor kommt keiner vorbei. Der Weg führt durchs Flussbett'],
  dach: ['Der Sturm fegt dich hinunter', 'Oben auf den Mauern hält sich keiner'],
  rand: ['Der Rand des Auges', 'Weiter draußen tobt der Sturm. Er drückt dich zurück'],
};

export class Sturmbruecke {
  constructor({ szene, welt, gegner, effekte, marker, karte = null, hoehe, stufe = 'mittel' }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe, stufe, M: marker, karte }); this.fx_ = effekte; this.Z = effekte.zeichen; this.mitte = V(...marker.mitte);
    this.netz_ = null; this.element_ = () => null; this.spieler = 1; this.uhr = 0; this.nr = 0; this.steuerung = this.tageszeit = null;   // setzt start.js
    this.handles = new Map(); this.liste = []; this.alle = []; this.ziel = {}; this.gruppe = new T.Group(); this.gruppe.name = 'sturmbruecke'; this.eigen = 'ruht';
  }
  // Die Maske bekommt alles, was start.js an den großen Gegner der Insel hängt
  set fx(v) { this.fx_ = v; if (this.maske) this.maske.fx = v; } get fx() { return this.fx_; }
  set netz(v) { this.netz_ = v; if (this.maske) this.maske.netz = v; } get netz() { return this.netz_; }
  set element(v) { this.element_ = v; if (this.maske) this.maske.element = v; } get element() { return this.element_; }
  get kampf() { return this.imAuge && !!this.maske?.kampf; }
  get zustand() { return this.kampf && !['ruht', 'tot', 'fertig'].includes(this.maske.zustand) ? 'maske' : this.eigen; }
  get besiegt() { return this.eigen === 'klar' || this.eigen === 'fertig'; }
  get gast() { return this.netz?.rolle === 'gast'; }
  get imAuge() { return this.eigen === 'auge' || this.eigen === 'klar'; }
  get stehen() { return this.H_.filter(h => !h.z.tot).length; }

  async laden(loader) {
    const M = this.M, s = werkstoffe((await loader.loadAsync(ORDNER + M.datei)).scene, M.datei.split('/').pop()); await werkstoffeBereit();
    const kopie = n => { const g = new T.Group(); g.add(s.getObjectByName(n).clone(true)); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
    this.H_ = M.hoerner.map((m, i) => {
      const g = new T.Group(), ganz = kopie('sturmhorn'), rest = kopie('hornrest'), mats = []; g.position.set(...m.p); g.rotation.y = m.dreh; g.add(ganz, rest); this.gruppe.add(g);
      ganz.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive ||= new T.Color(); mats.push(o.material); } });
      const p = V(...m.p), z = { name: 'horn_' + i, gruppe: this, art: 'horn', w: { standhaft: true, titel: 'Sturmhorn', xp: 0, boss: true, leben: S.horn }, p, rumpf: p.clone().setY(p.y + 1.35), kopf: p.clone().setY(p.y + 2.2), radius: 0.75, tot: false, leuchten: 0, wert: 1, voll: 1 };
      const c = this.welt.createCollider(R.ColliderDesc.cuboid(0.62, 1.15, 0.72).setTranslation(p.x, p.y + 1.15, p.z).setRotation({ x: 0, y: Math.sin(m.dreh / 2), z: 0, w: Math.cos(m.dreh / 2) })); this.handles.set(c.handle, { puppe: z, teil: 'rumpf' }); this.ziel[z.name] = z;
      return { i, m, g, ganz, rest, mats, z, c, mund: V(0, 2.0, 1.1).applyAxisAngle(V(0, 1, 0), m.dreh).add(p), ruf: 0 };
    });
    this.gatter = (M.gatter || []).map(m => { const g = kopie('fallgatter'); g.position.set(...m.p); g.rotation.y = m.dreh; this.gruppe.add(g);
      const c = this.welt.createCollider(R.ColliderDesc.cuboid(1.95, 2.45, 0.16).setTranslation(m.p[0], m.p[1] + 2.45, m.p[2]).setRotation({ x: 0, y: Math.sin(m.dreh / 2), z: 0, w: Math.cos(m.dreh / 2) })); return { m, g, c, u: 0, auf: false }; });
    this.kreise = M.lee.map(l => this.Z?.neu({ art: 'warn', r: l.r, farbe: '#2fc9b4', p: V(...l.p) }) || {});
    this.sturm = new Sturm(this.szene, { leicht: this.stufe === 'leicht' }); this.leisteBauen();
    const f = new Fliegenmaske({ szene: this.szene, welt: this.welt, gegner: this.gegner, effekte: this.effekte, marker: { art: 'fliegenmaske', ...M.maske }, karte: this.karte, hoehe: this.hoehe });
    await f.laden(loader); for (const z of f.alle) z.gruppe = this; this.maske = f; Object.assign(f, { fx: this.fx_, netz: this.netz_, element: this.element_ });
    for (const [h, q] of f.handles) this.handles.set(h, q); Object.assign(this.ziel, f.ziel); this.alle = [...this.H_.map(h => h.z), ...f.alle];
    this.szene.add(this.gruppe); this.zuruecksetzen(true); if (this.gemerkt?.(M.merke + '_hoerner')) { for (const h of this.H_) this.brechen(h, true); this.eigen = 'auge'; this.zt = 99; } this.zieleNachfuehren(); return this;
  }
  leisteBauen() {
    const d = this.leiste = document.createElement('div'); d.id = 'bossleiste'; d.innerHTML = `<span>${this.M.titel}</span><b><i class="nach"></i><i class="wert"></i></b><div class="punkte"><u>Hörner ${this.H_.map(() => '<q></q>').join('')}</u></div>`;
    document.body.appendChild(d); this.leisteWert = d.querySelector('.wert'); this.leisteNach = d.querySelector('.nach'); this.punkte = [...d.querySelectorAll('q')]; this.anzeige = this.nach = 1;
  }

  zuruecksetzen(erst = false) {
    if (this.mBild) this.gruppe.remove(this.mBild); Object.assign(this, { eigen: 'ruht', mWo: undefined, mBild: null, zt: 0, boe: null, boeT: S.boe.erst, fernT: 0, gesagt: new Set(), gestockt: false, oben: [] });
    for (const h of this.H_) { h.z.tot = false; h.z.voll = h.z.wert = S.horn * this.mal(); h.z.leuchten = 0; h.ganz.visible = true; h.rest.visible = false; h.c.setEnabled(true); }
    if (!erst) this.maske.zuruecksetzen(); this.gatterOrdnen(true); if (this.karte) this.karte[this.M.merke] = false; this.leiste.classList.remove('an'); this.anzeige = this.nach = 1;
  }
  endzustand() {
    this.eigen = 'fertig'; this.zt = 99; this.boe = null; for (const h of this.H_) this.brechen(h, true); this.maske.endzustand(); this.maske.leib?.bild(0, 0, { mitte: this.mitte, boden: () => 0, sicht: false }); this.gatterOrdnen(true);
    if (!this.gast) for (const i of this.M.wachen || []) { const G = this.gegner.gruppen?.[i]; if (G) { for (const g of G.glieder) this.gegner.schlafen?.(g); G.zustand = 'besiegt'; } }
    if (this.karte) this.karte[this.M.merke] = true; this.leiste.classList.remove('an'); this.anzeige = this.nach = 0; this.zieleNachfuehren();
  }

  // ---------- Hilfen ----------
  mal() { return 1 + S.mehrSpieler * Math.max(0, this.spieler - 1); }
  setze(z) { if (this.eigen !== z) { this.eigen = z; this.zt = 0; } }
  melden(w, n) { const [text, unter] = WORTE[w]; this.gegner.meldung = { text, unter: typeof unter === 'function' ? unter(n) : unter }; }
  einmal(w, n) { if (!this.gesagt.has(w)) { this.gesagt.add(w); this.melden(w, n); } }
  aufBruecke(p) { const F = this.M.feld, x = Math.abs(p.x); return x < F.x && Math.abs(p.z) < (x < F.platz ? F.platzZ : F.z) && p.y > F.y - 0.0012 * x * x; }
  imLee(p) { return this.M.lee.some(l => Math.hypot(p.x - l.p[0], p.z - l.p[2]) < l.r); }
  // Nächster Windschatten und wie lange noch, für das Irrlicht und den Testspieler
  schutzOrt(p) { return this.M.lee.reduce((a, b) => (Math.hypot(p.x - a.p[0], p.z - a.p[2]) <= Math.hypot(p.x - b.p[0], p.z - b.p[2]) ? a : b)); }
  get boeRest() { return this.boe ? S.boe.warn - this.boe.t : null; }
  treffen(h, schaden) { this.gegner.beiTreffer?.({ schaden: Math.round(schaden * (0.9 + Math.random() * 0.2)), richtung: V(0, 0, -1), wucht: 0.1, schwer: false, von: null, ziel: h.id ?? null }); }
  zieleNachfuehren() { this.liste = [...this.H_.filter(h => !h.z.tot).map(h => h.z), ...(this.eigen === 'auge' && this.zt > S.still ? this.maske.liste : [])]; }

  // ---------- Je Schritt (vor welt.step) ----------
  bewegen(dt, ctx) {
    if (!this.maske) return;
    this.uhr += dt; this.ich = ctx.fuss; this.ichTot = ctx.heldTot; this.H = this.gegner._helden || [{ id: null, fuss: ctx.fuss, tot: ctx.heldTot }]; this.oben = this.H.filter(h => !h.tot && this.aufBruecke(h.fuss));
    if (this.gast) this.folgen(dt); else this.rechnen(dt);
    if (this.imAuge && this.zt > S.still || this.eigen === 'klar') this.maske.bewegen(dt, ctx); else if (this.eigen !== 'fertig') { this.maske.uhr += dt; this.maske.posieren(dt); }   // vorher liegt sie reglos auf dem Platz
    this.windBild(dt); this.abwind(dt); this.dachwind(dt); this.randwind(dt); this.zieleNachfuehren(); this.bild(dt);
  }
  // Solange der Sturm steht, führt kein Sprung vom Ufer am Torhaus vorbei auf die Brücke: neben dem Geländer schlägt der Wind jeden hinunter
  abwind(dt) {
    const p = this.ich, St = this.steuerung, W = S.wurf; this.wurfT = Math.max(0, (this.wurfT || 0) - dt); if (!St || !p || this.ichTot || this.besiegt || St.amBoden && !St.klettern) return;
    const x = Math.abs(p.x), z = Math.abs(p.z), seite = z > this.M.feld.z - 0.25 && z < (x < 31 ? W.weit : 6.6) && p.y > 6.4; if (x < W.innen || x > W.aussen || !seite && p.y < W.hoch) return;
    St.klettern = St.dash = St.luftDash = null; St.luftSprung = St.luftDashFrei = St.steigt = false; St.v.set(seite ? 0 : Math.sign(p.x) * W.tempo, 0, seite ? Math.sign(p.z) * W.tempo : 0); St.vy = Math.min(St.vy, -W.fall);
    if (this.wurfT > 0) return; this.wurfT = 2.5; toene.spiele('sturm_boe', { p: V(p.x, p.y + 1, p.z), pegel: 0.9, ab: 2 }); this.fx.rauch?.(V(p.x, p.y + 0.8, p.z), { n: 14, farbe: '#d2b07c', groesse: 1.5, dauer: 1.2, tempo: 4 }); this.fx.wucht?.({ wackeln: 8 }); this.melden('wurf');
  }
  // Auf den Windmauern, dem Eckturm und den Hörnern trifft weder die Maske noch eine Wache. Darum fegt der Sturm jeden herunter, der dort stehen bleibt; drüberspringen geht
  dachwind(dt) {
    const p = this.ich, St = this.steuerung, D = S.dach, M = this.M.maske; if (!St || !p) return; const los = !this.ichTot && (this.eigen === 'sturm' || this.eigen === 'auge');
    const oben = los && Math.abs(p.x) < D.x && Math.abs(p.z) < D.z && p.y - (M.boden - (M.woelbung || 0) * p.x * p.x) > D.hoch;
    if (this.fegT > 0 && los) { this.fegT -= dt; (St.wind ||= { x: 0, z: 0 }).x = 0; St.wind.z = this.fegZ * D.tempo * (oben ? 1 : 0.4); return; }
    if (!oben) { this.dachT = 0; return; } if (!St.amBoden || (this.dachT = (this.dachT || 0) + dt) < D.ruhe) return;
    this.dachT = 0; this.fegT = D.dauer; this.fegZ = p.z > 0 ? -1 : 1; toene.spiele('sturm_boe', { p: V(p.x, p.y + 1, p.z), pegel: 0.9, ab: 2 }); this.fx.rauch?.(V(p.x, p.y + 0.6, p.z), { n: 12, farbe: '#d2b07c', groesse: 1.4, dauer: 1, tempo: 4 }); this.fx.wucht?.({ wackeln: 6 }); if (this.wurfT > 0) return; this.wurfT = 2.5; this.melden('dach');
  }
  // Die Maske bleibt auf dem Platz. Wer sie von weit weg auf der Brücke beschießen will, den schiebt der Wind heran
  randwind(dt) {
    const p = this.ich, St = this.steuerung, R = S.rand; if (!St || !p || this.ichTot || this.eigen !== 'auge' || !this.maske.kampf || ['ruht', 'steigt', 'tot'].includes(this.maske.zustand) || !this.aufBruecke(p)) return;
    const w = klemm((Math.abs(p.x) - R.ab) / R.weich, 0, 1); if (!w) return; (St.wind ||= { x: 0, z: 0 }).x = -Math.sign(p.x) * R.tempo * w;
    if ((this.randT = (this.randT || 0) - dt) < 0) { this.randT = 0.35; this.fx.rauch?.(V(p.x + Math.sign(p.x) * 0.8, p.y + 0.5, p.z), { n: 3, farbe: '#d2b07c', groesse: 1.1, dauer: 0.8, tempo: 3 }); } if (w === 1) this.einmal('rand');
  }
  // Wen ein Stoß übers Geländer nur bis auf den Absatz am Pfeiler wirft, der steht dort, wo ihn keiner sieht, und hält seine Welle offen. Der Wind nimmt ihn mit (3 m unter seinem Platz gilt er als verloren, gegner.js)
  absatz(dt) {
    const M = this.M.maske; for (const h of this.H_) { const G = this.gegner.gruppen?.[h.m.gruppe]; if (G) G.verweht ||= g => this.verweht(g.p, G); for (const g of G?.glieder || []) {
      if (!g.aktiv || g.tot || g.zustand === 'lauern' || g.p.y > M.boden - (M.woelbung || 0) * g.p.x * g.p.x - 1.1) { g.absT = g.absN = 0; continue; }
      if ((g.absT = (g.absT || 0) + dt) < 4) continue; g.absT = 3; if ((g.absN = (g.absN || 0) + 1) > 4) this.gegner.sterben(g, V(0, 0, 1)); else this.gegner.schub(g, V(0, 0, Math.sign(g.p.z) || 1), 1.6);
    } }
  }
  // Die Brücke ist lang und gerade: Was an der einen Welle vorbeigeht, träfe sonst die nächste oder ihr Horn und weckte sie. Aus der Nähe zählt jeder Treffer
  verweht(p, G) {
    if (G.zustand !== 'lauern' || this.eigen !== 'sturm' && this.eigen !== 'ruht') return false; const H = this.gegner.gruppen, weit = S.traegt[this.H_.some(h => H[h.m.gruppe] !== G && H[h.m.gruppe]?.zustand === 'kampf') ? 0 : 1];
    return !this.H.some(h => !h.tot && Math.hypot(h.fuss.x - p.x, h.fuss.z - p.z) < weit);
  }
  rechnen(dt) {
    this.folgenRechnen(); this.absatz(dt); if (this.H.length !== this.spieler) { const alt = this.mal(); this.spieler = this.H.length; const f = this.mal() / alt; for (const h of this.H_) { h.z.voll *= f; h.z.wert *= f; } }
    this.zt += dt; const B = S.boe;
    if (this.eigen === 'ruht') { if (this.oben.length) { this.setze('sturm'); this.boeT = B.erst; this.einmal('sturm'); } }
    else if (this.eigen === 'sturm') {
      if (this.oben.length) { this.fernT = 0; if (this.stehen && !this.boe && (this.boeT -= dt) < 0) this.boeStart(++this.nr); } else if ((this.fernT += dt) > S.fern) this.boeT = Math.max(this.boeT, B.erst);
      if (!this.stehen && !this.boe) { if (this.H_.every(h => (this.gegner.gruppen?.[h.m.gruppe]?.zustand ?? 'besiegt') === 'besiegt')) this.augeAuf(); else if (this.zt - (this.letztes ?? 0) > 3) this.einmal('wachen'); }
    } else if (this.eigen === 'auge') {
      const f = this.maske; if (f.besiegt) this.klaren();
      else if (f.kampf && !this.gestockt && f.zustand === 'gehen' && f.leben < f.lebenMax * S.stocken && (this.gemerkt?.('w14_mitgenommen') || this.gemerkt?.('w14_splitter'))) { this.gestockt = true; f.stuerzen(...WORTE.stocken); }
    } else if (this.eigen === 'klar' && this.zt > S.klar) this.setze('fertig');
    if (this.boe) this.boeRechnen(dt);
  }
  folgenRechnen() {
    const M = this.M, G = this.gegner.gruppen; if (!G || !this.gemerkt || this.besiegt) return;
    if (M.stocken != null && this.gemerkt('w14_mitgenommen')) for (const g of G[M.stocken]?.glieder || []) {
      if (g.zustand === 'lauern') g.starrWar = false; else if (g.aktiv && !g.tot && !g.starrWar && g.zustand === 'jagen' && this.H.some(h => !h.tot && Math.hypot(h.fuss.x - g.p.x, h.fuss.z - g.p.z) < 6)) { g.starrWar = true; this.gestockt0 = true; this.gegner.halten?.(g, S.starr); this.fx.funken?.(g.rumpf, '#2fc9b4', 9, 2.4, 0.5); }
    }
    if (M.weniger && this.gemerkt('w14_versteckt')) { const Q = G[M.weniger[0]], g = Q?.glieder[M.weniger[1]]; this.weniger = true; if (g?.aktiv && g.zustand === 'lauern') this.gegner.schlafen?.(g); }
  }
  // Die zerbrochene Maske nach dem Kampf (feldzug/wadi.js). 'boden': zwei Hälften auf dem Platz, wenn man wiederkommt und noch nichts entschieden
  // ist; 'tor': sie hängt innen über dem Osttor; null: fort. Nach dem Kampf liegen erst die echten Stücke da (riese.js abfallen)
  maskeZeigen(wo, rauch = false) {
    const N = this.maske.N, O = this.maske.ruheLage; if (this.mWo === wo) return; this.mWo = wo; if (wo !== 'boden' || this.maske.zustand === 'fertig') for (const n in O) N[n].visible = false; if (wo !== 'boden') N.nest.visible = false;
    if (rauch) this.fx.rauch?.(V(...this.M.maske.p).setY(this.M.maske.p[1] + 0.6), { n: 14, farbe: '#4a3a34', groesse: 1.5, dauer: 2, tempo: 1.6 });
    if (this.mBild) { this.gruppe.remove(this.mBild); this.mBild = null; } if (!wo || wo === 'boden' && this.maske.zustand !== 'fertig') return;
    const G = this.mBild = new T.Group(); for (const [n, s] of [['schale_l', 1], ['schale_r', -1]]) {
      const k = N[n].clone(true), H = new T.Group(); k.visible = true; k.position.copy(O[n].p); k.quaternion.copy(O[n].q); k.traverse(o => { if (o.name.includes('auge_')) o.visible = false; if (o.name.includes('rest_')) o.visible = true; });
      H.add(k); if (wo === 'boden') { H.rotation.set(-1.42, 0, s * 0.35); H.updateMatrixWorld(true); const b = new T.Box3().setFromObject(H); H.position.set(s * 1.5 - (b.min.x + b.max.x) / 2, -b.min.y - 0.12, s * 0.5 - (b.min.z + b.max.z) / 2); } else { H.position.x = s * 0.07; H.rotation.z = -s * 0.05; } G.add(H);
    }
    if (wo === 'boden') G.position.set(...this.M.maske.p); else { G.position.set(...this.M.amTor.p); G.rotation.y = this.M.amTor.dreh; G.scale.setScalar(this.M.amTor.gr); } this.gruppe.add(G);
  }
  get maskeOrt() { return this.besiegt ? (this.mOrt ||= V(...this.M.maske.p)) : null; }
  erwachen() { if (this.eigen === 'auge' && this.zt > S.still) this.maske.erwachen(); }
  augeAuf() { this.setze('auge'); this.melden('auge'); if (this.karte) this.karte[this.M.merke + '_hoerner'] = true; }
  klaren() { this.setze('klar'); this.melden('klar'); this.gatterOrdnen(); if (this.karte) this.karte[this.M.merke] = true; }

  // ---------- Böe: ein Horn tönt, der Wind schwillt an, dann fegt er über die Brücke ----------
  boeStart(nr, t = 0) {
    this.nr = nr; this.boe = { nr, t, takte: 0 }; if (t > 1) return; const L = this.H_.filter(h => !h.z.tot), h = L[nr % Math.max(1, L.length)];
    if (h) { h.ruf = 1; toene.spiele('sturm_horn', { p: h.mund, pegel: 1.1 }); } if (this.ich) toene.spiele('sturm_boe', { p: V(this.ich.x, this.ich.y + 1, this.ich.z + 6), pegel: this.aufBruecke(this.ich) ? 1 : 0.55 }); if (!this.gast) this.einmal('boe');
  }
  boeRechnen(dt) {
    const B = S.boe, b = this.boe; b.t += dt; const t = b.t - B.warn; if (t < 0) return;
    if (!b.taumel) { b.taumel = true; for (const g of this.gegner.liste || []) if (g.aktiv && !g.tot && g.gr?.zustand === 'kampf' && !['lauern', 'aufstehen'].includes(g.zustand) && this.aufBruecke(g.p) && !this.imLee(g.p)) { this.gegner.halten?.(g, B.taumeln); if (g.p.z > -1.5) this.gegner.schub?.(g, V(0, 0, -1), 0.8); } }
    if (t < B.dauer && t >= b.takte * B.takt) { b.takte++; for (const h of this.oben) if (!this.imLee(h.fuss)) this.treffen(h, B.schaden); }
    if (t > B.dauer) this.boeEnde();
  }
  boeEnde() { this.boe = null; const P = S.boe.pause, n = this.stehen; this.boeT = P[klemm(n - 1, 0, P.length - 1)] * (0.9 + 0.2 * Math.random()); }
  // Wie stark der Wind gerade schiebt (0 … 1): schwillt an, fegt, lässt nach
  windKraft() { const b = this.boe, B = S.boe; if (!b) return 0; const t = b.t - B.warn; return t < 0 ? 0.18 * glatt(b.t / B.warn) : t < B.dauer ? 0.18 + 0.82 * glatt(t / 0.25) : 0; }
  windBild(dt) {
    const w = this.windKraft(), St = this.steuerung, s = this.ich && !this.ichTot && w > 0 && this.aufBruecke(this.ich) && !this.imLee(this.ich) ? w : 0;
    if (St) { this.schiebt = (this.schiebt || 0) + (s - (this.schiebt || 0)) * Math.min(1, dt * 9); if (this.schiebt > 0.02) { (St.wind ||= { x: 0, z: 0 }).z = -S.boe.tempo * this.schiebt; St.wind.x = 0; } else St.wind = null; }
    if (s > 0.6 && (this.wackelT = (this.wackelT || 0) - dt) < 0) { this.wackelT = 0.3; this.fx.wucht?.({ wackeln: 4 }); }
    if (this.tageszeit && this.tageszeit.sturm !== this.sturm.luft) this.tageszeit.sturm = this.sturm.luft;
    const L = S.luft, E = this.eigen, n = this.H_.length - this.stehen, unten = this.ich && E === 'ruht' && this.ich.y < 5 ? 0.12 : 0;
    this.sturm.bild(dt, { kraft: E === 'ruht' ? L.ruht + unten : E === 'sturm' ? L.sturm + L.jeHorn * n : E === 'auge' ? L.auge : 0, auge: E === 'auge' ? 1 : 0, boe: w > 0.3 ? 1 : w * 1.2, wand: E === 'klar' || E === 'fertig' ? 0 : E === 'sturm' ? 0.7 : 1 }, E === 'fertig' && this.sturm.kraft < 0.01 ? null : this.ich);
  }

  // ---------- Schaden: Hörner hier, alles andere geht an die Maske ----------
  schaden(z, n, info = {}) { const h = this.hornVon(z); if (!h) return this.maske.schaden(z, n, info); return this.gast ? this.gastAktion(z, n, info) : this.hornSchaden(h, n, info); }
  hornVon(z) { return z?.art === 'horn' ? this.H_[+z.name.slice(5)] : null; }
  gastAktion(z, n, info) { const N = this.netz, packen = N?.packen; if (!packen || z.tot) return null; N.aktionen.push({ gb: 1, m: 'schaden', z: z.name, l: packen([n, info]), e: this.element() }); z.leuchten = 1; z.wert = Math.max(1, z.wert - n); return { xp: 0 }; }
  aktion(a) { const h = this.hornVon(this.ziel[a.z]); if (!h) return this.maske.aktion(a); if (a.m === 'schaden') { const [n, info] = this.netz.auspacken(a.l); this.hornSchaden(h, n, info || {}); } }
  hornSchaden(h, n, info) {
    const z = h.z; if (z.tot || !(n > 0)) return null; const G = this.gegner.gruppen?.[h.m.gruppe]; if (G && this.verweht(z.p, G)) return null; z.leuchten = Math.max(z.leuchten, info.leuchten ?? 1); z.wert -= n; this.fx.splitter?.(z.rumpf, { n: 6, farbe: '#b08a4c', tempo: 3, dauer: 0.6, groesse: 0.06, stoff: 'holz' });
    if (G && G.zustand !== 'besiegt' && G.zustand !== 'kampf') this.gegner.gruppeWecken(G);
    if (this.eigen === 'ruht') { this.setze('sturm'); this.boeT = S.boe.erst; this.einmal('sturm'); } if (z.wert > 0) return { xp: 0 };
    this.brechen(h); this.letztes = this.zt; if (this.stehen) this.melden('horn', this.stehen); else if (!this.H_.every(q => this.gegner.gruppen?.[q.m.gruppe]?.zustand === 'besiegt')) this.einmal('wachen'); return { xp: S.xp };
  }
  brechen(h, leise = false) {
    if (h.z.tot) return; h.z.tot = true; h.z.wert = 0; h.ganz.visible = false; h.rest.visible = true; h.c.setEnabled(false); h.ruf = 0; if (leise) return;
    const p = h.z.rumpf; toene.spiele('sturm_splittert', { p, pegel: 1.2 }); this.fx.splitter?.(p, { n: 34, farbe: '#c79a52', tempo: 6, richtung: V(0, 1, 0), dauer: 1.1, groesse: 0.12, stoff: 'holz' }); this.fx.rauch?.(p, { n: 12, farbe: '#c8a06a', groesse: 1.4, dauer: 1.8, tempo: 2.4 });
    if (this.ich && this.ich.distanceTo(p) < 12) this.fx.wucht?.({ wackeln: 10 });
  }
  stoss(z, ...a) { if (this.hornVon(z)) z.leuchten = Math.max(z.leuchten, 0.6); else this.maske.stoss(z, ...a); }
  zug(z, ...a) { if (!this.hornVon(z)) this.maske.zug(z, ...a); } schub(z, ...a) { if (!this.hornVon(z)) this.maske.schub(z, ...a); } hoch(z, ...a) { if (!this.hornVon(z)) this.maske.hoch(z, ...a); }
  nass(z, ...a) { if (!this.hornVon(z)) this.maske.nass(z, ...a); } betaeuben(z, ...a) { if (!this.hornVon(z)) this.maske.betaeuben(z, ...a); } halten(z, ...a) { if (!this.hornVon(z)) this.maske.halten(z, ...a); }
  versenken(z, ...a) { if (!this.hornVon(z)) this.maske.versenken(z, ...a); } langsam(z, ...a) { if (!this.hornVon(z)) this.maske.langsam(z, ...a); }
  gefahren() { return this.kampf ? this.maske.gefahren() : []; }

  // ---------- Tore ----------
  gatterOrdnen(gleich = false) {
    for (const t of this.gatter) { const auf = this.besiegt; if (t.auf === auf && !gleich) continue; t.auf = auf; t.c.setEnabled(!auf); if (gleich) { t.u = auf ? 1 : 0; this.gatterStellen(t); } else { const p = V(...t.m.p); toene.spiele('erdstoss', { p, pegel: 0.6, tief: 5 }); toene.spiele('brecher_kette', { p, pegel: 0.9 }); } }
  }
  gatterStellen(t) { t.g.position.y = t.m.p[1] + S.hub * glatt(t.u); }

  // ---------- Netz ----------
  stand() { const e = { s: ZUSTAND.indexOf(this.eigen), t: r2(Math.min(this.zt, 99)), h: this.H_.map(h => (h.z.tot ? 0 : Math.max(0.01, r2(h.z.wert / h.z.voll)))), b: this.boe ? [this.boe.nr, r2(this.boe.t)] : 0 }; if (this.imAuge) e.T = this.maske.stand(); return e; }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); if (e.T) this.maske.standNehmen(e.T); }
  folgen(dt) {
    this.zt += dt; if (this.boe) { this.boe.t += dt; if (this.boe.t > S.boe.warn + S.boe.dauer + 0.3) this.boe = null; }
    const e = this.letzterStand; if (!e || e._neu2 === this.standZeit) return; e._neu2 = this.standZeit; const s = ZUSTAND[e.s] || 'ruht', erst = this.eigen === 'ruht' && s !== 'ruht' && s !== 'sturm';
    if (this.H_.some((h, i) => h.z.tot && e.h[i] > 0)) for (const h of this.H_) { h.z.tot = false; h.ganz.visible = true; h.rest.visible = false; h.c.setEnabled(true); }   // der Gast war weiter als der Gastgeber: es gilt dessen Stand
    this.H_.forEach((h, i) => { if (!e.h[i]) this.brechen(h, erst); else h.z.wert = e.h[i] * h.z.voll; });
    if (this.eigen !== s && s === 'fertig' && !this.maske.besiegt) this.maske.endzustand(); this.eigen = s; this.zt = e.t; if (this.karte && this.besiegt) this.karte[this.M.merke] = true; this.gatterOrdnen(erst);
    if (e.b && e.b[0] > this.nr) this.boeStart(...e.b); else if (e.b && this.boe && Math.abs(this.boe.t - e.b[1]) > 0.25) this.boe.t = e.b[1];
  }

  // ---------- Bild ----------
  bild(dt) {
    const b = this.boe, B = S.boe, hier = this.ich && this.aufBruecke(this.ich);
    this.M.lee.forEach((l, i) => { const k = this.kreise[i]; k.an = !!b && hier && Math.hypot(this.ich.x - l.p[0], this.ich.z - l.p[2]) < 24; if (k.an) { k.u = klemm(b.t / B.warn, 0, 1); k.kraft = this.imLee(this.ich) ? 0.5 : 1; } });
    for (const h of this.H_) {
      const z = h.z; z.leuchten = Math.max(0, z.leuchten - dt * 5); for (const m of h.mats) m.emissive.setRGB(0.5 * z.leuchten, 0.42 * z.leuchten, 0.3 * z.leuchten); if (h.ruf > 0) { h.ruf = Math.max(0, h.ruf - dt / 2.2); const w = Math.sin(this.uhr * 46) * h.ruf; h.ganz.rotation.set(w * 0.014, 0, w * 0.01);
        if ((h.staubT = (h.staubT || 0) - dt) < 0) { h.staubT = 0.12; this.fx.rauch?.(h.mund, { n: 2, farbe: '#d2b07c', groesse: 0.7, dauer: 0.9, tempo: 2.2 }); } } else h.ganz.rotation.set(0, 0, 0);
    }
    for (const t of this.gatter) { const s = t.auf ? 1 : 0; if (t.u !== s) { t.u = klemm(t.u + Math.sign(s - t.u) * dt / S.auf, 0, 1); this.gatterStellen(t); } }
    const an = this.eigen === 'sturm' && !!hier; if (an !== this.leiste.classList.contains('an')) this.leiste.classList.toggle('an', an);
    const a = this.H_.reduce((s, h) => s + h.z.wert / h.z.voll, 0) / this.H_.length; this.anzeige += (a - this.anzeige) * Math.min(1, dt * 12); this.nach = this.nach > this.anzeige ? Math.max(this.anzeige, this.nach - dt * 0.25) : this.anzeige;
    this.leisteWert.style.transform = `scaleX(${this.anzeige.toFixed(4)})`; this.leisteNach.style.transform = `scaleX(${this.nach.toFixed(4)})`; this.H_.forEach((h, i) => { const n = h.z.tot ? 'weg' : h.z.wert < h.z.voll * 0.6 ? 'halb' : ''; if (this.punkte[i].className !== n) this.punkte[i].className = n; });
  }
}
