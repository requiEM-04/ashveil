// Die Felsgänge (Akt III, Insel 25): eine Höhle voller Ringe, und etwas schleift durch den Berg. Hülle um den Kettenzug (kettenzug.js):
//   Vorbei    Zweimal zieht er nur durch: im Schleifgang über den Boden (wer nicht in einer Nische steht, wird überrollt), im Schacht über die Wand (dabei bricht Eis herab).
//   Gitter    Im Rundgang fällt das südliche hinter dem letzten Helden zu, das nördliche hebt sich erst nach dem Sieg.
//   Ring      Der eigene Ring an der Ringwand, heil oder aufgebrochen (ringZeigen, ringBrechen). Ob er da ist, weiß feldzug/fjord.js.
//   Kammer    Steinplatte in der Ringhalle. Der Ring aus dem Rabennest öffnet sie (kammerOeffnen, gemerkt als marker.boss.kammer.merke).
//   Umhang    Der Letzte auf der Bank trägt ihn, bis man ihn abnimmt (umhangAb). Solange er lebt, sieht man seinen Atem.
//   Zeichen   Vier Kreise in einem Quadrat, tief unter dem Eis der Halle, der rechts oben (Nordosten) sitzt schief wie im Abdruck der roten Maske (texte/wadi16.js). Sie leuchten auf, wenn der Kettenzug still ist.
//   Feuer     Im Felsfenster (wie anker.js): im Kreis stehen, das Irrlicht zündet es an. Von dort sieht man die Feuer der anderen Inseln und das Tor.
// Nach außen ein einziger großer Gegner: Ziele, Treffer und Anzeige sind die des Kettenzugs.
// marker.boss: { art: 'gang', datei, titel, mitte, merke, zug (marker.boss des Kettenzugs), fahrten: [{ bahn, tempo, ab: [x, z, r, y0, y1], vor, schaden, nischen: [{ p, r }], eis, weckt }], schlaf: [Gruppe, …] (bis dahin fort),
//   zirkel: Gruppe (nur, wenn das Archiv geteilt wurde), gitter: [{ name, p, dreh, halb, hoch, zu }], kammer: { p, dreh, halb, hoch, merke }, ring: { p, dreh }, letzter: { p, blick, boden }, zeichen: { p, gr },
//   feuer: { name, p, stand, merke }, schacht: [x0, x1, z0, z1, y], fern: [{ p, farbe, gr, merke }], tor: { p, dreh, gr }, lichter: [{ p, r }] }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.132';
import { R, NUR_WELT } from '../physik.js?v=n0.132';
import * as toene from './toene_datei.js?v=n0.132';
import { Kettenzug } from './kettenzug.js?v=n0.132';
import { Eissplitter } from './eis.js?v=n0.132';
import { LUFT } from '../himmel.js?v=n0.132';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, r2 = x => Math.round(x * 100) / 100;
const ORDNER = new URL('../../../modelle/', import.meta.url).href;
export const S = {
  bei: 2.2, dauer: 3.0, sinken: 9, nah: 15, bremst: 20,                                  // Kreis am Feuer wie in anker.js; so schnell fällt man im Schacht höchstens
  gitter: { faellt: 0.45, hebt: 2.4, weg: 5.7 }, kammer: { dauer: 3.2, tief: 3.35 },
  eis: { erst: 1.2, takt: 1.15, warn: 1.15, faellt: 0.5, r: 1.35, schaden: 14, von: 30.5, sucht: 3.5, wieder: 1.9 },  // Eis, das im Schacht aus der Wand bricht, während er darüberzieht. Wer dort oben steht, während unten einer lauert, den trifft es nach sucht Sekunden auch ohne ihn
  atem: 3.9,
};
const WORTE = {
  boden: ['Etwas schleift durch den Berg', 'In eine Nische, schnell'], wand: ['Er ist in der Wand', 'Über dir bricht Eis herab'], gitter: ['Das Gitter ist unten', 'Hinaus geht es erst, wenn er still steht'],
  auf: ['Die Gitter heben sich', 'Von Norden zieht kalte Luft herein'], voll: ['Zuerst der Kreis', 'Solange ein Gegner darin steht, fängt das Holz kein Feuer'], feuer: ['Das Feuer im Fels brennt', 'Man sieht es am ganzen Fjord'],
};

export class Gang {
  constructor({ szene, welt, gegner, effekte, marker, karte = null, hoehe, stufe }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe, stufe }); this.Z = effekte.zeichen; this.M = marker; this.karte = karte; this.mitte = V(...marker.mitte); this.uhr = 0; this.fx_ = effekte; this.netz_ = null; this.element_ = () => null; this.gesagt = new Set(); this.ich = null; this.H = [];
    this.gruppe = new T.Group(); this.gruppe.name = 'felsgaenge';
  }
  // Der Kettenzug bekommt alles, was start.js an den großen Gegner der Insel hängt
  set fx(v) { this.fx_ = v; if (this.zug_) this.zug_.fx = v; } get fx() { return this.fx_; }
  set netz(v) { this.netz_ = v; if (this.zug_) this.zug_.netz = v; } get netz() { return this.netz_; }
  set element(v) { this.element_ = v; if (this.zug_) this.zug_.element = v; } get element() { return this.element_; }
  get handles() { return this.zug_?.handles || new Map(); }
  get liste() { return this.zug_?.liste || []; }
  get alle() { return this.zug_?.alle || []; }
  get ziel() { return this.zug_?.ziel || {}; }
  get kampf() { return !!this.zug_?.kampf && !this.zug_.besiegt; }
  get zustand() { const z = this.zug_?.zustand || 'ruht'; return z === 'vorbei' ? 'ruht' : z; }   // zieht er nur vorbei, ist das für den Rest des Spiels kein Kampf
  get zt() { return this.zug_?.zt || 0; }
  get tot() { return !!this.zug_?.tot; }
  get besiegt() { return !!this.zug_?.besiegt; }
  get gast() { return this.netz_?.rolle === 'gast'; }
  get feuerAn() { return !!this.F?.an; }
  get p() { return this.zug_?.p || this.mitte; }
  get zieht() { return this.fahrten?.findIndex(f => f.lage === 1 || f.lage === 2) ?? -1; }   // welche Fahrt gerade läuft
  // Steht p in einer Nische, während er vorbeizieht: Blickwinkel hinaus auf seine Bahn (touch.js), sonst null
  nischenBlick(p) {
    const f = this.fahrten?.[this.zieht], n = f?.m.nischen?.find(n => Math.hypot(p.x - n.p[0], p.z - n.p[2]) < n.r + 0.3); if (!n) return null;
    if (n.hinaus == null) { const q = f.m.bahn.reduce((a, b) => (Math.hypot(b[0] - n.p[0], b[2] - n.p[2]) < Math.hypot(a[0] - n.p[0], a[2] - n.p[2]) ? b : a)); n.hinaus = Math.atan2(n.p[0] - q[0], n.p[2] - q[2]); }
    return n.hinaus;
  }
  G(i) { return this.gegner.gruppen?.[i]; }
  melden(w) { const [text, unter] = WORTE[w]; this.gegner.meldung = { text, unter }; }
  einmal(w) { if (this.gesagt.has(w)) return; this.gesagt.add(w); this.melden(w); }

  async laden(loader) {
    const M = this.M, s = werkstoffe((await loader.loadAsync(ORDNER + M.datei)).scene, M.datei.split('/').pop()); await werkstoffeBereit();
    const teil = this.teil = n => { const k = s.getObjectByName(n)?.clone(true), g = new T.Group(); if (!k) return g; k.position.set(0, 0, 0); k.quaternion.identity(); g.add(k); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; };
    const stellen = (n, p, dreh = 0) => { const o = teil(n); o.position.set(...p); o.rotation.y = dreh; this.gruppe.add(o); return o; };
    this.gitter = Object.fromEntries(M.gitter.map(m => { const o = stellen('kettengitter', m.p, m.dreh), c = this.welt.createCollider(R.ColliderDesc.cuboid(m.halb[0], m.hoch / 2, m.halb[1]).setTranslation(m.p[0], m.p[1] + m.hoch / 2, m.p[2]).setRotation({ x: 0, y: Math.sin((m.dreh || 0) / 2), z: 0, w: Math.cos((m.dreh || 0) / 2) })); const g = { m, o, c, zu: !!m.zu, u: m.zu ? 0 : 1, v: 0 }; c.setEnabled(g.zu); this.gitterBild(g); return [m.name, g]; }));
    for (const m of M.sperren || []) this.welt.createCollider(R.ColliderDesc.cuboid(m.halb[0], m.hoch / 2, m.halb[1]).setTranslation(m.p[0], m.p[1] + m.hoch / 2, m.p[2]).setRotation({ x: 0, y: Math.sin(m.dreh / 2), z: 0, w: Math.cos(m.dreh / 2) }));   // durch seine Löcher passt nur er
    const K = M.kammer; this.kammer = { m: K, o: stellen('kammertuer', K.p, K.dreh), u: 0, auf: false, c: this.welt.createCollider(R.ColliderDesc.cuboid(K.halb[0], K.hoch / 2, K.halb[1]).setTranslation(K.p[0], K.p[1] + K.hoch / 2, K.p[2]).setRotation({ x: 0, y: Math.sin(K.dreh / 2), z: 0, w: Math.cos(K.dreh / 2) })), steckt: null };
    this.ring = { heil: stellen('eigener_ring', M.ring.p, M.ring.dreh), bruch: stellen('eigener_ring_bruch', M.ring.p, M.ring.dreh), an: null }; this.ring.heil.visible = this.ring.bruch.visible = false;
    this.umhang = stellen('letzter', M.letzter.p, M.letzter.blick); this.umhangB = stellen('umhang_boden', M.letzter.boden, M.letzter.blick + 0.5); this.umhangB.visible = false; this.atmet = true; this.atemT = 1;
    stellen('feuerkorb', [M.feuer.p[0], M.feuer.p[1] - (M.feuer.tief ?? 1.05), M.feuer.p[2]]);
    const lampen = Object.fromEntries((this.karte?.lichter || []).filter(l => l.name).map(l => [l.name, l])), F = M.feuer; this.F = { m: F, p: V(...F.p), stand: V(...F.stand), f: 0, da: false, an: false, schein: 0, licht: lampen[F.name], korb: this.karte?.feuer?.find(f => f.name === F.name) || {}, schutz: { p: V(...F.stand), r: 7, an: false }, kreis: this.Z?.neu({ art: 'warn', r: S.bei, farbe: '#2fc9b4', p: V(...F.stand) }) || {} };
    this.gegner.lichter = [...(M.lichter || []).map(l => ({ p: V(...l.p), r: l.r, an: true })), this.F.schutz];
    this.fahrten = M.fahrten.map(m => ({ m, lage: 0, t: 0, eisT: S.eis.erst, kreise: (m.nischen || []).map(n => this.Z?.neu({ art: 'warn', r: n.r, farbe: '#2fc9b4', p: V(...n.p) }) || {}) }));
    this.eis = []; this.obenT = new Map(); this.eisK = Array.from({ length: 4 }, () => this.Z?.neu({ art: 'warn', r: S.eis.r, farbe: '#8fd0ff' }) || {}); this.eisBauen(); this.scherben = new Eissplitter(this.gruppe); this.zeichenBauen(M.zeichen); this.lichterBauen(M.fern || []); if (M.tor) this.torBauen(M.tor, stellen);
    const z = new Kettenzug({ szene: this.szene, welt: this.welt, gegner: this.gegner, effekte: this.effekte, marker: M.zug, karte: this.karte, hoehe: this.hoehe, stufe: this.stufe });
    z.umfeld = this; await z.laden(loader); for (const q of z.alle) q.gruppe = this; this.zug_ = z; Object.assign(z, { fx: this.fx_, netz: this.netz_, element: this.element_ });
    this.szene.add(this.gruppe); if (this.gemerkt?.(F.merke)) this.zuenden(true); if (this.gemerkt?.(K.merke)) this.kammerOeffnen(true); if (this.gemerkt?.('w25_erloest')) this.umhangAb(true); if (!this.gemerkt?.('archiv_geteilt')) this.schlaf_(M.zirkel, true); for (const i of M.schlaf || []) this.schlaf_(i, true); this.lichtStellen(); return this;
  }
  // Gruppe liegt still und ungesehen, bis sie gebraucht wird
  schlaf_(i, ja) { const G = this.G(i); if (!G) return; if (ja) { for (const g of G.glieder) this.gegner.schlafen?.(g); if (G.zustand === 'kampf') G.zustand = 'lauern'; } G.sperre = ja ? () => true : null; if (!ja) { G.zustand = 'lauern'; this.gegner.lauern?.(G); } G.wartet = ja; }

  // ---------- Was der Kettenzug meldet ----------
  beginnt() { this.kampfT = this.uhr; }
  vorbei(gewonnen = false) { if (!this.gitter) return; this.gitterStellen('sued', false); if (gewonnen) { this.gitterStellen('nord', false); this.sieg(); } }
  sieg() { if (this.karte) this.karte[this.M.merke] = true; this.siegT = this.uhr; this.melden('auf'); }
  endzustand() { this.zug_.endzustand(); if (this.karte) this.karte[this.M.merke] = true; this.gitterStellen('sued', false, true); this.gitterStellen('nord', false, true); for (const f of this.fahrten) { f.lage = 3; } for (const i of this.M.schlaf || []) if (this.G(i)) this.G(i).zustand = 'besiegt'; this.zeichenSoll = 1; }

  // ---------- Je Schritt ----------
  bewegen(dt, ctx) {
    if (!this.zug_) return; this.uhr += dt; const ich = this.ich = { fuss: ctx.fuss, tot: ctx.heldTot }; this.H = this.gast ? [{ id: null, ...ich }] : this.gegner._helden || [{ id: null, ...ich }];
    this.zug_.bewegen(dt, ctx); if (this.gast) this.folgen(dt); else this.rechnen(dt);
    this.eisSchritt(dt); this.bremsen(ich); this.bild(dt);
  }
  bremsen({ fuss: p }) { const St = this.steuerung, [x0, x1, z0, z1, y] = this.M.schacht; if (St && St.vy < -S.bremst && p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && p.y > y) St.vy = -S.bremst; }
  rechnen(dt) {
    const lebend = this.H.filter(h => !h.tot), Z = this.zug_, G = this.gitter.sued;
    // Das südliche Gitter fällt erst, wenn alle, die noch stehen, im Rundgang sind
    if (this.kampf && !this.tot) { const drin = lebend.length && lebend.every(h => h.fuss.z < G.m.p[2] - 1.3); if (drin && !G.zu && this.uhr - (this.kampfT ?? 0) > 0.2) { this.gitterStellen('sued', true); this.einmal('gitter'); } else if (!drin && lebend.length && G.zu) this.gitterStellen('sued', false); }
    this.fahrten.forEach((f, i) => {
      const m = f.m; if (f.lage === 0) { if (Z.zustand !== 'ruht' || i && this.fahrten[i - 1].lage === 1 || this.zieht >= 0) return; const [x, z, r, y0, y1] = m.ab; if (lebend.some(h => Math.hypot(h.fuss.x - x, h.fuss.z - z) < r && h.fuss.y > y0 && h.fuss.y < y1)) this.fahrtBeginnt(f); return; }
      if (f.lage === 1 && f.t >= m.vor) { if (Z.vorbeiziehen(m.bahn, { tempo: m.tempo, schaden: m.schaden, ende: () => this.fahrtEnde(f) })) { f.lage = 2; f.t = 0; } }
      if (f.lage === 2 && Z.zustand !== 'vorbei') this.fahrtEnde(f);
      if (f.lage === 2 && m.eis && (f.eisT -= dt) < 0) { f.eisT = S.eis.takt; for (const h of lebend) if (this.imSchacht(h.fuss)) this.eisUeber(h); }
    });
    this.eisSuchen(dt, lebend);
    const F = this.F; if (F.an || !this.besiegt) { F.da = false; return; } const im = (p, m = 0) => Math.hypot(p.x - F.stand.x, p.z - F.stand.z) < S.bei + m && Math.abs(p.y - F.stand.y) < 1.5; F.da = lebend.some(h => im(h.fuss)); const voll = F.da && this.gegner.liste.some(g => g.aktiv && !g.tot && !g.liegt && g.zustand !== 'lauern' && im(g.p, 0.5));
    if (voll && !(this.vollT > this.uhr)) { this.vollT = this.uhr + 12; this.melden('voll'); } F.f = klemm(F.f + (voll ? 0 : F.da ? dt / S.dauer : -dt / S.sinken), 0, 1); if (F.f >= 1) this.zuenden();
  }

  // ---------- Er zieht vorbei ----------
  fahrtBeginnt(f) { f.lage = 1; f.t = 0; f.eisT = S.eis.erst; this.melden(f.m.eis ? 'wand' : 'boden'); const p = V(...f.m.bahn[0]); toene.spiele('kz_schleifen', { p: this.ich.fuss.clone().lerp(p, 0.35), pegel: 0.9, tief: 3 }); toene.spiele('kz_schrei', { p: this.ich.fuss.clone().lerp(p, 0.5), pegel: 0.5, tief: 5 }); }
  fahrtEnde(f) { if (f.lage === 3) return; f.lage = 3; f.t = 0; if (f.m.weckt != null) this.schlaf_(f.m.weckt, false); }
  // Beben und Staub, je näher er ist
  beben(dt) {
    const i = this.zieht; if (i < 0) return; const f = this.fahrten[i], p = this.ich.fuss, d = f.lage === 2 ? Math.min(...this.zug_.F.map(q => q.p.distanceTo(p))) : 30 - 6 * f.t, nah = klemm(1 - d / 34, 0, 1);
    if ((this.bebenT = (this.bebenT ?? 0) - dt) < 0) { this.bebenT = 0.32; if (nah > 0.05) this.fx_.wucht?.({ wackeln: 1.2 + 5.5 * nah * nah }); }
    if (Math.random() < dt * (2 + 12 * nah)) { const q = V(p.x + (Math.random() - 0.5) * 7, p.y + 4.2, p.z + (Math.random() - 0.5) * 7); this.fx_.splitter?.(q, { n: 2, farbe: f.m.eis ? '#d5e8f7' : '#5a5870', tempo: 0.6, dauer: 1.3, groesse: f.m.eis ? 0.035 : 0.055, stoff: f.m.eis ? 'wasser' : 'stein' }); if (Math.random() < 0.4) this.fx_.rauch?.(q, { n: 1, farbe: '#7a7694', groesse: 0.7, dauer: 1.4, tempo: 0.3 }); }
  }
  eisBauen() {
    const g = new T.ConeGeometry(0.24, 1.7, 6, 3); g.rotateX(Math.PI); const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) * (1 + 0.35 * Math.sin(y * 7 + i))); P.setZ(i, P.getZ(i) * (1 + 0.3 * Math.sin(y * 5 + 2 * i))); } g.computeVertexNormals();
    const m = new T.MeshStandardMaterial({ name: 'eiszapfen', color: '#9cc4e6', roughness: 0.22, metalness: 0, emissive: '#1c3a5c', emissiveIntensity: 0.5 }); this.zapfen = Array.from({ length: 4 }, () => { const o = new T.Mesh(g, m); o.castShadow = true; o.visible = false; this.gruppe.add(o); return o; });
  }
  // Was dort wirklich unter ihm liegt: im Schacht eine der Eisstufen, sonst der Boden
  grund(x, y, z) { const h = this.welt.castRay(new R.Ray({ x, y: y + 0.7, z }, { x: 0, y: -1, z: 0 }), 14, true, undefined, NUR_WELT); return h ? y + 0.7 - (h.timeOfImpact ?? h.toi) : this.hoehe(x, z); }
  imSchacht(p) { const [x0, x1, z0, z1] = this.M.schacht; return p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1 && p.y < 26; }
  // Auf den Stufen erreicht ihn unten keiner. Damit es dort nicht sicher ist, löst der Lärm das Eis über ihm
  eisSuchen(dt, lebend) {
    const E = S.eis, laut = this.gegner.gruppen.some(G => G.zustand === 'kampf'); for (const h of lebend) {
      const k = h.id ?? 'ich', t = this.obenT.get(k) || 0; if (!laut || !this.imSchacht(h.fuss) || h.fuss.y < this.M.schacht[4] + 0.9) { this.obenT.set(k, Math.max(0, t - 2 * dt)); continue; }
      if (t + dt < E.sucht) { this.obenT.set(k, t + dt); continue; } this.obenT.set(k, E.sucht - E.wieder); this.eisUeber(h);
    }
  }
  eisUeber(h) { const v = this.gegner.heldV?.(h.id) || V(), x = h.fuss.x + 0.55 * v.x, z = h.fuss.z + 0.55 * v.z; this.eisBricht(V(x, this.grund(x, h.fuss.y, z), z)); }
  eisBricht(p, t = 0) { if (this.eis.length > 3) return; this.eis.push({ p, t, s: Math.random() * 6 }); toene.spiele('eis_knackt', { p: p.clone().setY(p.y + 5), pegel: 0.9 }); }
  eisSchritt(dt) {
    const E = S.eis; for (const e of this.eis) {
      const alt = e.t; e.t += dt; if (alt >= E.warn || e.t < E.warn) continue; toene.spiele('eis_bricht', { p: e.p, pegel: 0.9 }); this.scherben.werfen(e.p.clone().setY(e.p.y + 0.1), 0.7, 34, 0.9); this.fx_.rauch?.(e.p.clone().setY(e.p.y + 0.2), { n: 4, farbe: '#d5e4f2', groesse: 0.8, dauer: 0.8, tempo: 1.2 }); if (this.gast) continue;
      for (const h of this.H) { const x = h.fuss.x - e.p.x, z = h.fuss.z - e.p.z, l = Math.hypot(x, z); if (!h.tot && l < E.r && Math.abs(h.fuss.y - e.p.y) < 1.8) this.gegner.beiTreffer?.({ schaden: E.schaden, richtung: V(x / (l || 1), 0, z / (l || 1)), wucht: 0.5, schwer: false, von: null, ziel: h.id ?? null }); }
    }
    this.eis = this.eis.filter(e => e.t < E.warn); this.zapfen.forEach((o, i) => { const e = this.eis[i], k = this.eisK[i]; k.an = !!e; o.visible = !!e; if (!e) return; k.p.copy(e.p); k.u = klemm(e.t / E.warn, 0, 1); const u = klemm((e.t - E.warn + E.faellt) / E.faellt, 0, 1); o.position.set(e.p.x, E.von + (e.p.y + 0.8 - E.von) * u * u, e.p.z); o.rotation.set(0.12 * Math.sin(e.s), e.s, 0.12 * Math.cos(e.s)); });
  }

  // ---------- Gitter und Steinplatte ----------
  gitterStellen(n, zu, gleich = false) { const g = this.gitter[n]; if (!g || g.zu === zu && !gleich) return; g.zu = zu; g.v = 0; if (gleich) { g.u = zu ? 0 : 1; this.gitterBild(g); } g.c.setEnabled(zu); if (!gleich) toene.spiele(zu ? 'kz_gitter' : 'kette_hebt', { p: V(...g.m.p).setY(g.m.p[1] + 1.5), pegel: zu ? 1.2 : 0.9, tief: zu ? 0 : 5 }); }
  gitterBild(g) { g.o.position.y = g.m.p[1] + S.gitter.weg * g.u; g.o.visible = g.u < 0.995; }
  gitterSchritt(dt) {
    for (const g of Object.values(this.gitter)) { const soll = g.zu ? 0 : 1; if (g.u === soll) continue; if (g.zu) { g.v += 26 * dt / S.gitter.weg; g.u = Math.max(0, g.u - g.v * dt); if (!g.u) { const p = V(...g.m.p); this.fx_.rauch?.(p.clone().setY(p.y + 0.2), { n: 12, farbe: '#8d93ad', groesse: 1.4, dauer: 1.2, tempo: 2 }); this.fx_.funken?.(p, '#ffd9a0', 16, 3, 0.4); if (p.distanceTo(this.ich.fuss) < 24) this.fx_.wucht?.({ wackeln: 7 }); } } else g.u = Math.min(1, g.u + dt / S.gitter.hebt); this.gitterBild(g); }
    const K = this.kammer; if (K.auf && K.u < 1) { K.u = Math.min(1, K.u + dt / S.kammer.dauer); K.o.position.y = K.m.p[1] - S.kammer.tief * glatt(K.u); K.o.position.x = K.m.p[0] + 0.02 * Math.sin(this.uhr * 60) * (K.u < 1 ? 1 : 0); if (Math.random() < dt * 14) this.fx_.rauch?.(V(K.m.p[0] + (Math.random() - 0.5) * 2, K.m.p[1] + 0.15, K.m.p[2] + (Math.random() - 0.5)), { n: 1, farbe: '#7a7694', groesse: 0.8, dauer: 1.2, tempo: 0.8 }); if (K.u > 0.62) K.c.setEnabled(false); if (K.u >= 1) K.o.visible = false; }
  }
  kammerOeffnen(leise = false) { const K = this.kammer; if (K.auf) return; K.auf = true; if (leise) { K.u = 1; K.o.visible = false; K.c.setEnabled(false); return; } const p = V(...K.m.p).setY(K.m.p[1] + 1.35); toene.spiele('ring_bricht', { p, pegel: 0.4, tief: -4 }); toene.spiele('kz_platte', { p, pegel: 1 }); this.fx_.wucht?.({ wackeln: 3 }); }

  // ---------- Der eigene Ring, der Umhang ----------
  ringZeigen(wie) { this.ring.an = wie; this.ring.heil.visible = wie === 'heil'; this.ring.bruch.visible = wie === 'bruch'; }
  ringBrechen() { const p = V(...this.M.ring.p).add(V(Math.sin(this.M.ring.dreh), -0.13, Math.cos(this.M.ring.dreh)).multiplyScalar(0.15)); this.ringZeigen('bruch'); this.fx_.funken?.(p, '#bfe4ff', 26, 3.4, 0.6); this.fx_.splitter?.(p, { n: 16, farbe: '#4a5058', tempo: 3.5, dauer: 1, groesse: 0.05 }); this.fx_.ring?.(p.clone().setY(this.hoehe(p.x, p.z) + 0.05), '#bfe4ff', 2.6, 0.8); this.fx_.wucht?.({ wackeln: 6 }); toene.spiele('ring_bricht', { p, pegel: 1.1 }); }
  umhangAb(leise = false) { this.atmet = false; this.umhang.visible = false; this.umhangB.visible = true; if (leise) return; const p = V(...this.M.letzter.p); this.fx_.rauch?.(p.setY(p.y + 0.9), { n: 12, farbe: '#d5e0f2', groesse: 0.8, dauer: 2.2, tempo: 0.6 }); toene.spiele('kerze_aus', { p, pegel: 0.9, tief: 3 }); }

  // ---------- Das Zeichen unter dem Eis ----------
  zeichenBauen({ p, gr }) {
    const { uniform, positionWorld, cameraPosition, normalize, refract, vec2, vec3, float, length, abs, max, exp, smoothstep, color, sin, mix } = T.TSL, m = new T.MeshBasicNodeMaterial({ name: 'altes_zeichen', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }); this.zeichenU = uniform(0); this.zeichenSoll = 0; const zeit = this.zeitU = uniform(0);
    const blick = normalize(positionWorld.sub(cameraPosition)), innen = refract(blick, vec3(0, 1, 0), float(1 / 1.31)), schritt = innen.xz.div(max(innen.y.negate(), 0.25)), mitte = vec2(p[0], p[2]);
    const linie = (d, b) => exp(abs(d).mul(-1 / b)), bild = (tief, b) => { const q = positionWorld.xz.add(schritt.mul(tief)).sub(mitte), a = abs(q), schief = smoothstep(-0.05, 0.05, q.x).mul(smoothstep(0.05, -0.05, q.y)), quadrat = max(a.x, a.y).sub(gr), kreis = length(a.sub(gr * 0.49).sub(vec2(0.07, -0.05).mul(gr).mul(schief))).sub(gr * 0.4), wellig = sin(q.x.mul(1.7).add(sin(q.y.mul(2.3)))).mul(0.5).add(0.5), bruch = smoothstep(0.02, 0.3, abs(sin(q.x.mul(2.9).add(sin(q.y.mul(1.3)).mul(2.1))).mul(sin(q.y.mul(3.3).add(sin(q.x.mul(1.9))))))); return linie(quadrat, b).add(linie(kreis, b)).mul(mix(0.35, 1, wellig)).mul(mix(0.3, 1, bruch)).mul(smoothstep(gr * 1.95, gr * 1.5, length(q))); };
    const puls = sin(zeit.mul(0.7)).mul(0.12).add(0.88), rand = smoothstep(11.4, 10, length(positionWorld.xz.sub(mitte))), summe = bild(2.3, 0.07).mul(0.85).add(bild(2.5, 0.26).mul(0.34)).add(bild(3.4, 0.8).mul(0.10));
    m.colorNode = color('#59b4ff').mul(summe).add(color('#8a6cff').mul(bild(3.8, 0.45)).mul(0.22)).mul(puls).mul(rand).mul(this.zeichenU); this.zeichen = new T.Mesh(new T.PlaneGeometry(23, 23).rotateX(-Math.PI / 2), m); this.zeichen.position.set(p[0], p[1] + 0.05, p[2]); this.zeichen.renderOrder = 2; this.zeichen.visible = false; this.gruppe.add(this.zeichen);
  }

  // ---------- Ferne Feuer und der Schein des eigenen Rings: Karten zur Kamera, ein Aufruf ----------
  lichterBauen(P) {
    const da = P.filter(l => !l.merke || this.gemerkt?.(l.merke)).map(l => ({ p: l.p, f: new T.Color(l.farbe || '#ff9a3c'), gr: l.gr || 6, fern: true })), r = this.M.ring, d = r.dreh; da.push({ p: [r.p[0] + 0.22 * Math.sin(d), r.p[1] - 0.13, r.p[2] + 0.22 * Math.cos(d)], f: new T.Color('#3f9cff'), gr: 1.5 }); this.scheine = da;
    const { positionGeometry, cameraPosition, attribute, varying, uv, length, smoothstep, vec3, normalize, cross, exp, step } = T.TSL, n = da.length, g = new T.InstancedBufferGeometry(), k = new T.PlaneGeometry(1, 1); g.index = k.index; g.setAttribute('position', k.attributes.position); g.setAttribute('uv', k.attributes.uv); this.scheinA = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.scheinF = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('ort', this.scheinA); g.setAttribute('farbe', this.scheinF); g.instanceCount = n; da.forEach((l, i) => this.scheinA.setXYZW(i, ...l.p, l.gr));
    const m = new T.MeshBasicNodeMaterial({ name: 'scheine', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), o = attribute('ort', 'vec4'), f = varying(attribute('farbe', 'vec4')), zu = normalize(o.xyz.sub(cameraPosition)), re = normalize(cross(vec3(0, 1, 0), zu)), ho = cross(re, zu).negate(), q = length(uv().sub(0.5)).mul(2);
    m.positionNode = o.xyz.add(re.mul(positionGeometry.x.mul(o.w))).sub(ho.mul(positionGeometry.y.mul(o.w))); m.colorNode = f.xyz.mul(exp(q.mul(-4.2)).mul(smoothstep(1, 0.4, q)).mul(1.5).add(smoothstep(0.16, 0.03, q).mul(step(3, o.w)).mul(1.6))).mul(f.w); m.toneMapped = false; this.scheinN = new T.Mesh(g, m); this.scheinN.frustumCulled = false; this.scheinN.renderOrder = 4; this.gruppe.add(this.scheinN);
  }
  // Weit unten im Norden: das Tor. Ein steinerner Bogen, darin kein Feuer, sondern Nacht mit Sternen, die sich falsch bewegen.
  // Eigene Farben statt Licht und Nebel der Insel: So weit draußen bliebe sonst nur ein grauer Fleck
  torBauen({ p, dreh, gr }, stellen) {
    const { uv, vec2, vec3, float, length, smoothstep, sin, cos, fract, floor, dot, color, mix, max, positionLocal: q, normalLocal: n, mx_noise_float: rau } = T.TSL, z = this.zeitU, aus = [];
    const dunst = mix(color('#6d7ab4'), LUFT.horizont, 0.35), mitte = vec2(0, 0.42), netz = (geo, name, farbe, mehr = {}, ordnung = 0) => { const m = new T.MeshBasicNodeMaterial({ name, fog: false, ...mehr }); m.colorNode = farbe; const k = new T.Mesh(geo, m); k.renderOrder = ordnung; aus.push(k); return k; };
    // Stein: Mondlicht von links oben, Schnee auf den Kanten, innen der kalte Schein der Sterne, unten verliert er sich im Dunst
    const nach = q.xy.sub(mitte), r = length(nach), innen = max(dot(n.xy, nach.div(max(r, 0.01))).negate(), 0), flecken = rau(q.mul(vec3(26, 26, 14))).mul(0.5).add(rau(q.mul(70)).mul(0.3)).add(0.8);
    const licht = max(dot(n, vec3(-0.52, 0.62, 0.58)), 0), stein = new T.MeshBasicNodeMaterial({ name: 'ferntor_stein', fog: false });
    const fels = color('#262846').mul(flecken).mul(licht.mul(2.1).add(0.42)), schnee = smoothstep(0.55, 0.85, n.y.add(rau(q.mul(40)).mul(0.2))), kante = innen.mul(smoothstep(0.60, 0.47, r)).add(smoothstep(0.52, 0.47, r).mul(0.3)).mul(smoothstep(0.24, 0.10, q.z));
    stein.colorNode = mix(mix(fels, color('#a9b8e6'), schnee.mul(0.62)).add(color('#3fb4ff').mul(kante).mul(sin(z.mul(0.6)).mul(0.12).add(0.95)).mul(0.62)), dunst, smoothstep(0.34, -0.03, q.y).mul(0.62).add(0.10));
    const o = stellen('ferntor', p, dreh); o.scale.setScalar(gr); o.traverse(k => { if (k.isMesh) { k.castShadow = k.receiveShadow = false; k.material = stein; } });
    // Nacht: zwei Schichten Sterne, die gegeneinander kreisen, dahinter ziehen Schleier um eine leere Mitte
    const u = uv().sub(0.5), tief = length(u).mul(2), dreher = (w, v) => vec2(v.x.mul(cos(w)).sub(v.y.mul(sin(w))), v.x.mul(sin(w)).add(v.y.mul(cos(w))));
    const stern = (dichte, tempo, saat) => { const c = dreher(z.mul(tempo).add(tief.mul(1.4)), u).mul(dichte), i = floor(c), f = fract(c).sub(0.5), h = fract(sin(dot(i.add(saat), vec2(127.1, 311.7))).mul(43758.5)); return smoothstep(0.17, 0.02, length(f.sub(vec2(h.sub(0.5).mul(0.6), fract(h.mul(17)).sub(0.5).mul(0.6))))).mul(smoothstep(0.66, 0.97, h)).mul(sin(z.mul(h.mul(3).add(0.6)).add(h.mul(40))).mul(0.3).add(0.7)); };
    const zieht = dreher(z.mul(-0.05).add(tief.mul(2.6)), u), schleier = smoothstep(-0.15, 0.75, rau(vec3(zieht.mul(5.2), z.mul(0.04))).add(rau(vec3(zieht.mul(12), 4)).mul(0.4))), rand = smoothstep(0.55, 1.0, tief);
    const nacht = vec3(0.003, 0.004, 0.018).add(color('#4b35b8').mul(schleier).mul(smoothstep(0.12, 0.6, tief)).mul(0.42)).add(color('#1c7fd0').mul(schleier.mul(0.5).add(0.5)).mul(rand.mul(rand)).mul(0.55)).add(color('#8fe0ff').mul(smoothstep(0.93, 1.0, tief)).mul(0.22)).add(vec3(0.75, 0.87, 1).mul(stern(17, 0.035, 3).mul(1.7).add(stern(29, -0.05, 9).mul(0.95))));
    netz(new T.CircleGeometry(0.505, 56).translate(0, 0.42, -0.01), 'ferntor_nacht', nacht, { side: T.DoubleSide }).material.toneMapped = false;
    // Schein: ein Hof hinter dem Bogen und das Licht, das davor auf dem Eis liegt
    const plus = { transparent: true, depthWrite: false, blending: T.AdditiveBlending }, hof = float(1).sub(tief);
    netz(new T.CircleGeometry(1.25, 48).translate(0, 0.42, -0.16), 'ferntor_hof', color('#3f7dff').mul(hof.max(0).pow(2.2)).mul(0.55), { ...plus }, 1);
    const eis = uv().sub(vec2(0.5, 1)), breit = eis.x.div(eis.y.negate().mul(0.55).add(0.24)), fleck = rau(vec3(uv().mul(vec2(34, 9)), 1)).mul(0.35).add(0.75);
    netz(new T.PlaneGeometry(2.6, 1.9).rotateX(-Math.PI / 2).translate(0, 0.012, 0.98), 'ferntor_eis', color('#4a9dff').mul(smoothstep(1, 0, breit.abs())).mul(smoothstep(-1, -0.02, eis.y).pow(1.8)).mul(fleck).mul(0.62), { ...plus }, 1);
    for (const k of aus) { k.frustumCulled = false; o.add(k); } this.tor = o;
  }

  // ---------- Feuer im Felsfenster ----------
  zuenden(leise = false) {
    const F = this.F; if (F.an) return; F.an = true; F.f = 1; F.da = false; F.schutz.an = true; if (leise) { F.schein = 1; return; } const p = F.p.clone(); p.y += 1;
    this.fx_.funken?.(p, { n: 60, farbe: '#ffb45a', tempo: 6 }); this.fx_.ring?.(F.stand.clone().setY(F.stand.y + 0.04), '#ffcf8a', 5.5, 0.8); this.fx_.wucht?.({ wackeln: 6 }); toene.spiele('feuer_wurf', { p, pegel: 1.1, tief: 5 }); this.melden('feuer');
  }

  // ---------- Schaden: alles geht an den Kettenzug ----------
  schaden(...a) { return this.zug_.schaden(...a); } aktion(a) { this.zug_.aktion(a); }
  erwachen() { const F = this.M.zug.feld; if (this.H.some(h => !h.tot && h.fuss.x > F.x0 && h.fuss.x < F.x1 && h.fuss.z > F.z0 && h.fuss.z < F.z1)) this.zug_.erwachen(); }
  stoss(...a) { this.zug_.stoss(...a); } zug(...a) { this.zug_.zug(...a); } schub(...a) { this.zug_.schub(...a); } hoch(...a) { this.zug_.hoch(...a); } nass(...a) { return this.zug_.nass(...a); }
  betaeuben(...a) { return this.zug_.betaeuben(...a); } halten(...a) { return this.zug_.halten(...a); } versenken(...a) { return this.zug_.versenken(...a); } langsam(...a) { return this.zug_.langsam(...a); }
  gefahren() { const L = this.zug_?.gefahren() || []; for (const e of this.eis || []) L.push({ id: e, form: 'kreis', p: e.p, r: S.eis.r + 0.2, t: Math.max(0.05, S.eis.warn - e.t) }); return L; }

  // ---------- Netz ----------
  stand() { return { v: this.fahrten.map(f => [f.lage, r2(f.t)]), g: Object.values(this.gitter).map(g => g.zu ? 1 : 0), k: this.kammer.auf ? 1 : 0, f: this.F.an ? 2 : r2(this.F.f) * (this.F.da ? 1 : -1), ...(this.eis.length ? { e: this.eis.map(e => [r2(e.p.x), r2(e.p.z), r2(e.t), r2(e.p.y)]) } : {}), T: this.zug_.stand() }; }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); if (e.T) this.zug_.standNehmen(e.T); }
  folgen(dt) {
    const e = this.letzterStand; if (!e || e._neu === this.standZeit) return; const erst = !this.gefolgt; this.gefolgt = true; e._neu = this.standZeit;
    e.v.forEach(([l, t], i) => { const f = this.fahrten[i]; if (l !== f.lage) { if (l === 1 && !erst) this.fahrtBeginnt(f); f.lage = l; f.t = t; } }); Object.keys(this.gitter).forEach((n, i) => this.gitterStellen(n, !!e.g[i], erst)); if (e.k) this.kammerOeffnen(erst);
    for (const [x, z, t, y] of e.e || []) if (t < S.eis.warn && !this.eis.some(s => Math.hypot(s.p.x - x, s.p.z - z) < 0.3)) this.eisBricht(V(x, y, z), t);
    if (e.f === 2) this.zuenden(erst); else if (!this.F.an) { this.F.f = Math.abs(e.f); this.F.da = e.f > 0; }
  }

  // ---------- Bild ----------
  lichtStellen() { const F = this.F; if (F.licht) F.licht.an = F.schein; F.korb.an = F.schein; }
  bild(dt) {
    this.scherben.bild(dt);
    const p = this.ich.fuss, F = this.F; for (const f of this.fahrten) { f.t += dt; const an = f.lage === 1 || f.lage === 2; f.kreise.forEach((k, i) => { k.an = an && Math.hypot(f.m.nischen[i].p[0] - p.x, f.m.nischen[i].p[2] - p.z) < 26; k.u = 1; k.kraft = 0.75 + 0.25 * Math.sin(this.uhr * 6); }); }
    this.beben(dt); this.gitterSchritt(dt);
    const soll = F.an ? 1 : F.f * 0.12; if (Math.abs(F.schein - soll) > 0.001) { F.schein = F.schein < soll ? Math.min(soll, F.schein + dt / 1.1) : Math.max(soll, F.schein - dt / 1.1); this.lichtStellen(); } const k = F.kreis; k.an = !F.an && this.besiegt && F.stand.distanceTo(p) < S.nah; if (k.an) { k.u = F.f; k.kraft = F.da ? 1 : 0.5; }
    // Zeichen: erst nach dem Sieg, in vier Sekunden
    this.zeitU.value = this.uhr; if (this.siegT != null && this.uhr - this.siegT > 3) this.zeichenSoll = 1; if (this.gast && this.besiegt) this.zeichenSoll = 1; const z = this.zeichenU; z.value += klemm(this.zeichenSoll - z.value, -dt / 4, dt / 4); this.zeichen.visible = z.value > 0.01 && Math.hypot(p.x - this.zeichen.position.x, p.z - this.zeichen.position.z) < 45;
    // Der Atem des Letzten. Die anderen auf den Bänken haben keinen
    const L = this.M.letzter; if (this.atmet && (this.atemT -= dt) < 0) { this.atemT = S.atem; const q = V(L.p[0] + 0.45 * Math.sin(L.blick), L.p[1] + 1.22, L.p[2] + 0.45 * Math.cos(L.blick)); if (q.distanceTo(p) < 22) for (let i = 0; i < 3; i++) this.fx_.rauch?.(q.clone().addScaledVector(V(Math.sin(L.blick), 0, Math.cos(L.blick)), 0.08 * i), { n: 1, farbe: '#c9d6ec', groesse: 0.22 + 0.1 * i, dauer: 1.8, tempo: 0.22 }); }
    const fern = p.z < -108; this.scheine.forEach((l, i) => { const an = l.fern ? (fern ? 1 : 0) * (0.85 + 0.15 * Math.sin(this.uhr * (5 + i) + i * 2)) : this.ring.an === 'heil' && Math.hypot(p.x - l.p[0], p.z - l.p[2]) < 30 ? 0.3 + 0.14 * Math.sin(this.uhr * 1.7) : 0; this.scheinF.setXYZW(i, l.f.r, l.f.g, l.f.b, an); }); this.scheinF.needsUpdate = true; if (this.tor) this.tor.visible = fern;
  }
}
