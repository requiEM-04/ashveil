// Die lange Kette (Akt III, Insel 26, Der Steingang): Drei Ketten kommen aus der Nacht im Tor. Sie laufen durch drei Lochsteine, dahinter halten Menschen sie fest. Solange einer hält, bleibt das Tor offen.
//   Erst      Alle drei halten. Eine Kette bäumt sich auf und schlägt nach dem Helden, danach glüht das Glied, das aufschlug. Schlägt sie vor einem Lochstein auf, springt dessen Halsring (drei Treffer, dann ist er auf).
//   Dann      Eine Kette ist lose. Sie fegt übers Eis (darüberspringen), peitscht herab (bricht auch dicke Platten, danach steckt sie fest) und kommt unter dem Eis durch. Die beiden anderen schlagen weiter.
//   Zuletzt   Die losen Ketten zieht das Tor ein. An der letzten hängt die Stimme (stimme.js): Hieb, Flug, Sturz, und ihr Schatten macht alles S.spaeter Sekunden später noch einmal.
//             Ihr selbst schadet nichts, nur dem glühenden Glied hinter ihr.
//   Sog       Das Tor holt Luft und zieht alle heran. Hinter einem Stein zieht es kaum. Wer die Nacht berührt, den wirft sie zurück.
//   Hände     Je mehr Leuten der Held im Akt geholfen hat (haende), desto eher schlagen sie einen Ring auf: ab 2 den ersten bei halbem Rest, ab 4 auch den zweiten.
//   Ende      Ist die Kraft fort, hängt die letzte Kette schlaff. Sie stirbt nicht, man muss loslassen (feldzug/fjord.js ruft schliessen()): Ring auf, Ketten ein, das Tor geht zu, die Sonne geht auf.
// Gerüst: riese.js (Ziele, Leiste, Netz). Tor: steintor.js, Leute: haltende.js, dünnes Eis: eis.js.
// marker.boss: { art: 'steingang', datei, titel, mitte, merke, p, blick, feld, wach, nach, tor: { p, r, gr, spiegel }, felsen: [{ p, r, y, ring: [x, y, z] }], steine: [[x, z, r], …] (Windschatten), platten (eis.js), fern: [{ p, farbe, gr, merke }] }
import * as T from 'drei';
import { Riese, V, r2, wd, klemm, glatt } from './riese.js?v=n0.132';
import { Eis } from './eis.js?v=n0.132';
import { Steintor } from './steintor.js?v=n0.132';
import { Haltende } from './haltende.js?v=n0.132';
import { Stimme, S as ST } from './stimme.js?v=n0.132';
import * as toene from './toene_datei.js?v=n0.132';
import { R } from '../physik.js?v=n0.132';
import { rauschen } from './brunnen.js?v=n0.132';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.132';

export const W = {
  titel: 'Die lange Kette', ruht: 'strafft sich wieder', leben: 2800, mehrSpieler: 0.6, xp: 1200, greift: 4.2,
  offen: 1.25, hals: 0.6, kalt: 0.42, gift: 0.75, kugel: 0.95, zauber: 1.15, brand: 0.9,                 // Schaden je Stelle: glühendes Glied, Halsring, letztes Glied, solange es nicht glüht
  kommt: 3.4, atmet: [0.9, 0.55, 0.5],                                                                       // Pause zwischen zwei Angriffen je Abschnitt
  schlag: { warn: 1.35, fest: 0.6, r: 1.95, lang: 5.5, breite: 0.8, schaden: 26, wucht: 2.4, welle: 9, tempo: 9.5, liegt: 2.7, kurz: 1.5, hebt: 0.9, ring: 3.4, bricht: 0.11, braucht: 3 },   // bricht: so viel vom ganzen Leben kostet ein Treffer am Halsring
  sog: { warn: 1.1, dauer: 2.7, tempo: 5.6, pause: 17, erst: 9, nah: 9.5, schaden: 22 },
  nacht: { z: 2.7, x: 9.2, schaden: 15, wucht: 4.2, takt: 0.9 },
  auf: 3.2, wechsel: 5.2,
  fegt: { warn: 1.15, dauer: 1.25, weit: 35, bogen: 1.12, hoch: 0.5, schaden: 24, wucht: 2.8, pause: 7, liegt: 2.4 },
  peitscht: { warn: 1.15, fest: 0.35, breite: 0.95, schaden: 30, wucht: 2.8, pause: 5.5, liegt: 2.9, bricht: 15 },
  wuehlt: { ab: 0.7, tempo: 8.8, wenden: 2.6, hoechstens: 3.2, pause: 9 }, reisst: { warn: 0.85, r: 2.5, schaden: 30, wucht: 3, liegt: 2.6 },
  schweben: { tempo: 4.4, ab: 5.2, hoch: 0.55 }, spaeter: ST.spaeter,
  hieb: { warn: 0.8, flug: 0.2, r: 2.0, schaden: 21, wucht: 2.0, pause: 3, dauer: 1.25 },
  flug: { warn: 0.95, l: 15, breite: 1.05, tempo: 21, schaden: 24, wucht: 2.6, pause: 6, dauer: 0.5 },
  sturz: { hebt: 0.85, sucht: 1.15, warn: 1.8, hoch: 8.5, r: 2.4, schaden: 28, wucht: 2.8, pause: 9, dauer: 0.7 },
  ruft: { warn: 0.7, dauer: 2.1, tempo: 6.2, r: 2.7, schaden: 26, wucht: 3, pause: 13, nach: 0.6 },
  schwach: 2.15, schatten: 0.75,                                                                           // so lange ist sie nach einem Angriff offen; Schaden des Schattens gegen ihren
  zaeh: 0.0,
};
const ZUSTAND = ['ruht', 'kommt', 'haelt', 'schlag', 'sog', 'auf', 'fegt', 'peitscht', 'wuehlt', 'reisst', 'steckt', 'wechsel', 'schwebt', 'hieb', 'flug', 'sturz', 'ruft', 'schwach', 'tot'];
const HAELT = 0, LOSE = 1, FORT = 2, PI = Math.PI, HOCH = V(0, 1, 0), QUER = new T.Quaternion().setFromAxisAngle(V(0, 0, 1), PI / 2), ORDNER = new URL('../../../modelle/', import.meta.url).href;
const GLIED = 1.24, VIELE = 62, AUS = [[-6.0, 11.4], [6.3, 10.6], [0.3, 17.2]];                              // Abstand der Glieder, höchstens so viele je Strang, wo sie aus der Nacht kommen (x, Höhe)
const zw = (a, b) => a + (b - a) * Math.random(), GRUEN = [new T.Color('#2fd68a'), new T.Color('#1c7f8c')], KARMIN = [new T.Color('#d0283a'), new T.Color('#5a1030')];

export class LangeKette extends Riese {
  constructor(o) {
    super(o, { W, zustaende: ZUSTAND, vorsatz: 'lk_', glanz: {}, huelle: /^$/, punkte: [0, 1, 2].map(i => `<q data-t="hals${i}"></q>`).join(''), teile: { hals0: 0.95, hals1: 0.95, hals2: 0.95, glied0: 0.75, glied1: 0.75, glied2: 0.75 } });
    this.karte = o.karte; this.stufe = o.stufe; this.mitte = V(...o.marker.mitte); this.haende = 0; this.pakt = false; this.ende = 0; this.endeT = 0; this.gesagt = new Set();
    this.F = o.marker.felsen.map(f => ({ ...f, ort: V(...f.ring), r: V(f.r[0], 0, f.r[1]) })); this.T0 = V(...o.marker.tor.p); this.fuss0 = V(this.T0.x, 0, this.T0.z + 4);
  }
  set steuerung(v) { this.st_ = v; if (this.eis) this.eis.steuerung = v; } get steuerung() { return this.st_; }

  async laden(loader) {
    const M = this.M, s = werkstoffe((await loader.loadAsync(ORDNER + M.datei)).scene, M.datei.split('/').pop()); await werkstoffeBereit(); this.obj = new T.Group(); this.obj.name = 'lange_kette'; this.szene.add(this.obj);
    Object.assign(this, { N: {}, glanz: {}, ruheLage: {}, glieder: [], huelle: [], haltung: { neu() {}, tritt() {}, ruck() {} } });
    const teil = this.teil = (n, hart = true) => { const g = new T.Group(), k = s.getObjectByName(n)?.clone(true); if (!k) return g; k.position.set(0, 0, 0); k.quaternion.identity(); g.add(k); g.traverse(o => { if (o.isMesh) { o.castShadow = hart; o.receiveShadow = true; } }); return g; };
    if (M.tor.spiegel && this.stufe !== 'leicht') try { M.tor.spiegel.bild = await new T.TextureLoader().loadAsync(ORDNER + 'fjord/' + M.tor.spiegel.glatt); M.tor.spiegel.bild.flipY = false; } catch { M.tor.spiegel.bild = null; }
    this.tor = new Steintor({ szene: this.szene, m: M.tor, teil, fern: (M.fern || []).filter(f => !f.merke || this.gemerkt?.(f.merke)), stufe: this.stufe });
    // Glieder: ein Aufruf nah (alle Ecken), einer fern
    const netz = n => { let g = null, m = null; s.getObjectByName(n)?.traverse(o => { if (o.isMesh && !g) { g = o.geometry; m = o.material; } }); return new T.InstancedMesh(g, m, VIELE * 3); };
    this.nah = netz('grossglied'); this.weit = netz('grossglied_LOD1'); if (!this.weit.geometry) this.weit = netz('grossglied'); for (const k of [this.nah, this.weit]) { k.frustumCulled = false; k.castShadow = k.receiveShadow = true; k.count = 0; this.obj.add(k); }
    this.St = this.F.map((f, i) => ({ i, f, lage: HAELT, schaden: 0, sprung: 0, P: Array.from({ length: VIELE }, () => V(0, -9, 0)), n: 0, frisch: true, bebt: 0, ruck: 0, halsT: -1 }));
    // Halsringe: ganz am Stein, nach dem Bruch zwei Hälften, die fallen
    this.hals = this.F.map((f, i) => { const b = Math.atan2(-f.r.x, -f.r.z), p = f.ort.clone().addScaledVector(f.r, -0.92), stelle = n => { const o = teil(n); o.position.copy(p); o.rotation.y = b; this.obj.add(o); o.traverse(q => { if (q.isMesh) { q.material = q.material.clone(); q.material.emissive ||= new T.Color(); } }); return o; }; return { p, b, ganz: stelle('halsring'), l: stelle('halsring_l'), r: stelle('halsring_r'), fall: null }; });
    this.enden = this.F.map(() => { const o = teil('endring'); this.obj.add(o); return o; });
    // Glut des offenen Glieds: ein eigenes Glied darüber, ein Schein zur Kamera
    const { uv, vec3, float, length, smoothstep, texture, positionLocal, abs, time } = T.TSL, N = rauschen(), sm = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, name: 'kettenglut', fog: false }), r = length(uv().sub(0.5)).mul(2); sm.colorNode = vec3(1.0, 0.30, 0.05).mul(float(1).sub(smoothstep(0, 1, r)).pow(2.2));
    this.glut = this.F.map(() => { const o = teil('grossglied', false), g = { o, u: 0, p: V(), an: false, schein: new T.Mesh(new T.PlaneGeometry(1, 1), sm.clone()) }; g.schein.material.colorNode = sm.colorNode.mul(g.uU = T.TSL.uniform(0)); const st = new T.MeshBasicNodeMaterial({ name: 'gluhglied', fog: false }), a = texture(N, positionLocal.xz.mul(0.62).add(positionLocal.y)).r, b = texture(N, positionLocal.zy.mul(1.7).add(vec3(0, time.mul(0.05), 0).xy)).g, riss = float(1).sub(smoothstep(0, 0.075, abs(a.mul(0.6).add(b.mul(0.4)).sub(0.5)))), heiss = riss.mul(0.95).add(smoothstep(0.55, 0.95, b).mul(0.35)).add(0.10).mul(g.uG = T.TSL.uniform(0)); st.colorNode = vec3(0.030, 0.012, 0.010).add(vec3(1.0, 0.13, 0.015).mul(heiss.mul(1.35))).add(vec3(1.0, 0.55, 0.16).mul(heiss.mul(heiss).mul(heiss).mul(1.1))); st.toneMapped = true; o.traverse(q => { if (q.isMesh) { q.material = st; q.castShadow = false; } }); g.schein.renderOrder = 3; g.schein.frustumCulled = false; this.obj.add(o, g.schein); return g; });
    this.glutLicht = new T.PointLight('#ff6a24', 0, 13, 1.7); this.szene.add(this.glutLicht);
    this.eis = new Eis({ szene: this.szene, welt: this.welt, gegner: this.gegner, effekte: this.effekte, platten: M.platten, teil: n => teil(n, false) }); this.eis.hoehe = this.hoehe; this.eis.steuerung = this.st_; this.gegner.eis = this.eis;
    this.leute = new Haltende({ szene: this.szene, vorlage: this.gegner.vorlage, hoehe: this.hoehe, stufe: this.stufe, felsen: this.F.map(f => ({ p: f.p, r: [f.r.x, f.r.z], y: f.y })) }); await this.leute.laden(loader);
    this.wer = this.gemerkt?.('ilka_weg') ? 'ilka' : 'hedda'; this.stimme = new Stimme({ szene: this.szene, vorlage: this.gegner.vorlage, wer: this.wer }); await this.stimme.laden(loader);
    // Die Nacht hält jeden auf, bis sie zu ist
    this.wand = this.welt.createCollider(R.ColliderDesc.cuboid(M.tor.r, M.tor.r + 1, 0.4).setTranslation(this.T0.x, this.T0.y, this.T0.z - 0.2));
    this.anker = [0, 1, 2].map(() => new T.Object3D()); this.zieleBauen(); this.coll = []; this.colliderBauen(); this.leisteBauen(); this.leiste.classList.add('glieder'); this.warnBauen(); this.zuruecksetzen(true); return this;
  }
  get wach_() { return this.zustand !== 'ruht' && !this.tot; }
  get offeneRinge() { return this.St.filter(s => s.lage !== HAELT).length; }
  get letzte() { return this.St.find(s => s.lage === HAELT) || this.St[2]; }
  get besiegt() { return this.tot; }
  get stimmeDa() { return this.tot && !this.ende && Math.hypot(this.p.x - this.mitte.x, this.p.z - this.mitte.z) < 0.6 && this.zt > 2.5; }
  get torZu() { return this.ende >= 3; }
  colliderBauen() {
    this.halsK = this.hals.map((h, i) => { const o = new T.Object3D(); o.position.copy(h.p); o.updateMatrixWorld(true); this.form('hals' + i, o, 1.0, [0, 0, 0], null, () => this.wach_ && this.St[i].lage === HAELT && this.offeneRinge < 2); return o; });
    this.glut.forEach((g, i) => this.form('glied' + i, this.anker[i], 0.72, [0, 0, 0], null, () => this.wach_ && this.trifft(i)));
  }
  warnBauen() { const Z = this.fx.zeichen, farbe = '#ff5a4a'; this.warn = { kreise: Array.from({ length: 6 }, () => Z.neu({ art: 'warn', r: 2 })), bahnen: Array.from({ length: 4 }, () => Z.neu({ art: 'bahn', breite: 1.6 })), ringe: Array.from({ length: 2 }, () => Z.neu({ art: 'welle', farbe })) }; }

  neu() {
    this.C = { sog: W.sog.erst, fegt: 1.5, peitscht: 0, wuehlt: 4, schlag: 5, hieb: 0, flug: 2.5, sturz: 5, ruft: 7 }; Object.assign(this, { akt: 0, ort: null, richt: 0, bogen: null, schl: [], echo: [], getroffen: null, wellen: [], nachtT: 0, letzteA: '', reihe: 0, ende: 0, endeT: 0, q: null, crackT: 0, wut: 0.12 });
    for (const s of this.St || []) Object.assign(s, { lage: HAELT, schaden: 0, sprung: 0, bebt: 0, ruck: 0, halsT: -1, frisch: true, aufT: -1 }); for (const h of this.hals || []) { h.fall = null; h.ganz.visible = true; h.l.visible = h.r.visible = false; } for (const z of this.alle) z.wert = z.voll = 1;
    this.eis?.zuruecksetzen(); this.leute?.halten(); this.stimme?.zeigen(false); if (this.tor) { this.tor.offen = 1; [0, 1, 2].forEach(i => this.tor.zeichen(i, 1)); this.tor.sog = 0; } this.wand?.setEnabled(true); if (this.tageszeit) this.tageszeit.morgen = 0;
  }
  // Früher schon besiegt: Entweder hängt sie noch schlaff (die Stimme wartet), oder das Tor ist zu und es ist Tag
  endzustand() {
    this.tot = true; this.zustand = 'tot'; this.zt = 99; for (const z of this.alle) z.tot = true; this.liste = []; if (this.karte) this.karte[this.M.merke] = true; const l = 2; this.St.forEach((s, i) => { if (i !== l) { s.lage = FORT; this.halsBruch(i, true); this.leute.loslassen(i, true); this.tor.zeichen(i, 0); } });
    this.p.set(this.mitte.x, 0, this.mitte.z); this.q = this.p.clone(); this.blick = 0; if (this.gemerkt?.('w26_tor')) { this.ende = 5; this.endeT = 99; this.halsBruch(l, true); this.St[l].lage = FORT; this.leute.zeigen(false); this.tor.offen = 0; this.wand.setEnabled(false); this.stimme.zeigen(false); } else { this.stimme.zeigen(true); this.stimme.frei(); }
    if (!this.gast) for (const G of this.gegner.gruppen || []) { for (const g of G.glieder) this.gegner.schlafen?.(g); G.zustand = 'besiegt'; }   // sonst stehen sie nach dem Neuladen wieder auf dem Eis, wo der Rat wartet
    this.posieren(0); this.colliderNachfuehren();
  }

  // ---------- Ablauf ----------
  erwachen() { if (this.zustand !== 'ruht' || this.tot || this.gast) return; const G = this.M.nach != null ? this.gegner.gruppen[this.M.nach] : null; if (G && G.zustand !== 'besiegt') return; this.kampf = true; this.setze('kommt'); this.ton('lk_spannt', { pegel: 1.2, p: this.vorTor(8) }); this.melden(W.titel, 'Sie halten sie fest, und das Tor zieht'); }
  vorTor(d = 6, h = 2) { return V(this.T0.x, h, this.T0.z + d); }
  held(H = this.zielH) { return H?.fuss || this.mitte; }
  tempoVon(h) { return this.gegner.heldV?.(h?.id) || V(); }
  voraus(h, t) { const v = this.tempoVon(h); return V(h.fuss.x + klemm(v.x, -7, 7) * t, 0, h.fuss.z + klemm(v.z, -7, 7) * t); }
  haltende() { return this.St.filter(s => s.lage === HAELT); }
  // Wo ein Schlag landen darf: nie auf den Haltenden, nie in der Nacht
  landen(p) { const q = p.clone(); q.z = Math.max(q.z, this.T0.z + 6); for (const f of this.F) { const dx = q.x - f.p[0], dz = q.z - f.p[1], a = dx * f.r.x + dz * f.r.z, b = dx * f.r.z - dz * f.r.x; if (a > 2.4 && a < 9 && Math.abs(b) < 3.4) { q.x -= f.r.x * (a - 2.4); q.z -= f.r.z * (a - 2.4); } } q.y = this.boden(q.x, q.z); return q; }
  naechster(p) { const L = this.haltende(); if (!L.length) return null; const ab = s => { const a = this.fuss0, b = s.f.ort, x = b.x - a.x, z = b.z - a.z, t = klemm(((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z), 0.1, 1); return Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t) + (s.i === this.zuletzt ? 5 : 0) + (this.schl.some(q => q.i === s.i) ? 99 : 0); }; const s = L.reduce((a, b) => (ab(a) <= ab(b) ? a : b)); return ab(s) > 90 ? null : s; }
  schlagen(h, haupt = true) { const s = this.naechster(h.fuss); if (!s) return false; this.zuletzt = s.i; this.schl.push({ i: s.i, h: h.id ?? null, p: this.landen(this.voraus(h, 0.4)), t: 0, haupt, da: false }); this.ton('lk_spannt', { p: s.f.ort, pegel: 0.9 }); return true; }

  denken(dt, { lebend, ziel }) {
    const t = this.zt, Z = this.zustand, C = this.C, n = this.offeneRinge, z = ziel.fuss, wild = 1 + 0.08 * (this.spieler - 1); for (const k in C) C[k] -= dt * wild; this.zielP = z;
    this.schlaegeDenken(dt, lebend); this.echoDenken(dt, lebend); this.wellenDenken(dt, lebend); this.nachtDenken(dt, lebend); if (this.zustand !== Z) return;   // ein Halsring ist gerade gesprungen
    if (this.haende >= 2 && n === 0 && Z === 'haelt' && this.leben < this.lebenMax * 5 / 6 || this.haende >= 4 && n === 1 && ['haelt', 'steckt'].includes(Z) && this.leben < this.lebenMax / 2) { this.ringAuf(null, true); return; }
    const los = (k, zst = k) => { if (W[k]?.pause) C[k] = W[k].pause; this.letzteA = k; this.setze(zst); this.zt = 0; this.getroffen = new Set(); }, ruhen = () => { this.setze('haelt'); this.zt = 0; }, dx = z.x - this.fuss0.x, dz = z.z - this.fuss0.z, fern = Math.hypot(dx, dz), zu = Math.atan2(dx, dz);
    switch (Z) {
      case 'kommt': if (t > W.kommt) { ruhen(); this.melden(W.titel, 'Wo sie aufschlägt, glüht sie. Vor einem Stein trifft sie den eigenen Ring'); } break;
      case 'haelt': {
        if (t < W.atmet[n]) break;
        if (C.sog < 0 && fern < 46) { los('sog'); this.ton('tor_atem', { p: this.vorTor(8), pegel: 1.2 }); this.einmal('sog', 'Das Tor holt Luft', 'Hinter einem Stein zieht es weniger'); break; }
        if (!n) { if (this.schlagen(ziel)) { this.setze('schlag'); this.zt = 0; this.doppel = this.leben < this.lebenMax * 0.84 && Math.random() < 0.55; } break; }
        // Eine Kette ist lose
        if (C.schlag < 0) { C.schlag = 7.5; this.schlagen(lebend[Math.floor(Math.random() * lebend.length)], false); }
        const k = this.St.find(s => s.lage === LOSE); this.akt = k?.i ?? 0;
        if (C.fegt < 0 && fern > 7 && fern < W.fegt.weit - 1.5 && this.letzteA !== 'fegt') { los('fegt'); const s = this.reihe++ % 2 ? 1 : -1, m = klemm(zu, -0.75, 0.75); this.bogen = [klemm(m - s * W.fegt.bogen, -1.42, 1.42), klemm(m + s * W.fegt.bogen, -1.42, 1.42)]; this.ton('lk_spannt', { p: V(this.fuss0.x + Math.sin(this.bogen[0]) * 16, 1, this.fuss0.z + Math.cos(this.bogen[0]) * 16), pegel: 1 }); this.einmal('fegt', 'Sie fegt übers Eis', 'Spring darüber'); break; }
        if (C.wuehlt < 0 && this.letzteA !== 'wuehlt') { los('wuehlt'); this.ort = V(this.fuss0.x + Math.sin(zu) * Math.min(12, fern * 0.5), 0, this.fuss0.z + Math.cos(zu) * Math.min(12, fern * 0.5)); this.von = this.ort.clone(); this.richt = zu; this.ton('eis_bricht', { p: this.ort, pegel: 1, tief: 3 }); this.einmal('wuehlt', 'Sie ist unter dem Eis', 'Achte auf die Risse'); break; }
        if (C.peitscht < 0) { los('peitscht'); this.ort = this.landen(this.voraus(ziel, 0.5)); this.ton('lk_spannt', { p: this.vorTor(10, 6), pegel: 1.1, tief: -2 }); } break;
      }
      case 'schlag': if (this.doppel && t > 0.75) { this.doppel = false; this.schlagen(lebend[Math.floor(Math.random() * lebend.length)], false); } if (!this.schl.some(s => s.haupt)) ruhen(); break;
      case 'sog': { const S = W.sog; if (t > S.warn + S.dauer) (n === 2 ? this.schwebenAb() : ruhen()); break; }
      case 'fegt': {
        const S = W.fegt; if (t < S.warn) break; const w = this.fegWinkel(t), v = this.fegWinkel(t - dt);
        for (const h of lebend) { const k = h.id ?? 'ich', x = h.fuss.x - this.fuss0.x, y = h.fuss.z - this.fuss0.z, r = Math.hypot(x, y), a = Math.atan2(x, y); if (this.getroffen.has(k) || r > S.weit + 0.4 || r < 3) continue; const l = this.fegNach(r), b0 = wd(a, v - l), b1 = wd(a, w - l); if (b0 * b1 > 0 || Math.abs(b0) > 0.6) continue; this.getroffen.add(k); if (h.fuss.y - this.boden(h.fuss.x, h.fuss.z) > S.hoch && !this.stehtErhoeht(h)) continue; const s = Math.sign(this.bogen[1] - this.bogen[0]); this.treffen(h, S.schaden, V(Math.cos(a) * s, 0, -Math.sin(a) * s), S.wucht); }
        if (t > S.warn + S.dauer + 0.25) { const w1 = this.bogen[1], r = klemm(fern, 9, 28); this.ort = V(this.fuss0.x + Math.sin(w1) * r, 0, this.fuss0.z + Math.cos(w1) * r); this.liegt = S.liegt; this.setze('steckt'); this.zt = 0; } break;
      }
      case 'peitscht': {
        const S = W.peitscht; if (t < S.warn - S.fest) { this.ort.lerp(this.landen(this.voraus(ziel, 0.35)), Math.min(1, dt * 7)); this.ort.y = this.boden(this.ort.x, this.ort.z); } if (t < S.warn) break; const o = this.ort, r = V(o.x - this.fuss0.x, 0, o.z - this.fuss0.z), l = r.length() + 2.6; r.normalize();
        this.streifen(this.fuss0, r, l, S.breite, S.schaden, S.wucht, lebend, null, 1.6); for (let q = Math.max(4, l - S.bricht); q < l; q += 1.6) this.eis.aufschlagen(this.fuss0.x + r.x * q, this.fuss0.z + r.z * q, 0.4, true); if (this.anRing(o)) return; this.liegt = S.liegt; this.setze('steckt'); this.zt = 0; break;
      }
      case 'wuehlt': {
        const S = W.wuehlt; if (t < S.ab) break; const w = Math.atan2(z.x - this.ort.x, z.z - this.ort.z), d = Math.hypot(z.x - this.ort.x, z.z - this.ort.z), m = S.wenden * dt * (1 + 1.5 * (d < 4)); this.richt += klemm(wd(w, this.richt), -m, m); const v = S.tempo * (d < 3 ? 0.75 : 1); this.ort.x += Math.sin(this.richt) * v * dt; this.ort.z += Math.cos(this.richt) * v * dt;
        if (d < 1.0 || t > S.hoechstens) { const p = this.voraus(ziel, 0.25), e = Math.hypot(p.x - this.ort.x, p.z - this.ort.z), k = Math.min(1, 1.6 / Math.max(e, 0.01)); this.ort.lerp(p, k); this.ort = this.landen(this.ort); this.setze('reisst'); this.zt = 0; } break;
      }
      case 'reisst': {
        const S = W.reisst; if (t < S.warn || this.getroffen.has('zu')) { if (t > S.warn + 0.75) { this.liegt = S.liegt; const r = V(Math.sin(this.richt), 0, Math.cos(this.richt)); this.ort = this.landen(this.ort.clone().addScaledVector(r, 3.4)); this.setze('steckt'); this.zt = 0; } break; }
        this.getroffen.add('zu'); this.kreis(this.ort, S.r, S.schaden, S.wucht, lebend); this.eis.aufschlagen(this.ort.x, this.ort.z, 1.0, true); break;
      }
      case 'steckt': if (t > this.liegt) { this.ort = null; ruhen(); } break;
      case 'auf': if (t > W.auf) { if (n >= 2) { this.setze('wechsel'); this.zt = 0; this.wechselAb(); } else { ruhen(); C.schlag = 6; this.melden('Eine Kette ist lose', 'Sie fegt, sie peitscht, sie kommt durchs Eis'); } } break;
      case 'wechsel': { const u = glatt((t - 1.6) / 2.6); this.p.copy(this.hinAb(u)); this.blick = Math.atan2(z.x - this.p.x, z.z - this.p.z); if (t > W.wechsel) { this.schwebenAb(); this.melden('Triff nicht sie', 'Nur das Glied, das hinter ihr glüht. Ihr Schatten kommt zu spät'); } break; }
      default: this.stimmeDenken(dt, lebend, ziel, los);
    }
  }
  einmal(k, a, b) { if (this.gesagt.has(k)) return; this.gesagt.add(k); this.melden(a, b); }

  // ---------- Schläge der gehaltenen Ketten ----------
  schlaegeDenken(dt, lebend) {
    const S = W.schlag; for (const s of this.schl) {
      s.t += dt; if (s.t < S.warn - S.fest) { const h = lebend.find(h => (h.id ?? null) === s.h) || lebend[0]; if (h) s.p.lerp(this.landen(this.voraus(h, 0.45)), Math.min(1, dt * 8)); }
      if (s.t < S.warn || s.da) continue; s.da = true; s.p.y = this.boden(s.p.x, s.p.z); const r = this.quer(s); this.getroffenS = new Set(); const vor = lebend.filter(h => { const d = Math.hypot(h.fuss.x - s.p.x, h.fuss.z - s.p.z); return d < S.r + 0.3 && (this.amBoden(h) || this.stehtErhoeht(h)); });
      this.kreis(s.p, S.r, S.schaden, S.wucht, lebend); const rest = lebend.filter(h => !vor.includes(h)); for (const v of [1, -1]) this.streifen(s.p, r.clone().multiplyScalar(v), S.lang, S.breite, S.schaden * 0.8, S.wucht, rest, this.getroffenS, 1.2);
      this.eis.aufschlagen(s.p.x, s.p.z, 0.8, false); this.wellen.push({ mitte: s.p.clone(), t: 0, getroffen: new Set(vor.map(h => h.id ?? 'ich')) }); if (this.anRing(s.p)) return;
    }
    this.schl = this.schl.filter(s => s.t < S.warn + (s.haupt ? S.liegt : S.kurz) + S.hebt);
  }
  quer(s) { const a = this.St[s.i].f.ort; return V(a.x - this.T0.x, 0, a.z - this.T0.z).normalize(); }
  // Schlägt etwas vor einem Lochstein auf, springt dessen Halsring
  anRing(p) {
    if (this.offeneRinge >= 2) return false; for (const s of this.haltende()) { const o = s.f.ort, vor = o.clone().addScaledVector(s.f.r, -1.6); if (Math.hypot(p.x - vor.x, p.z - vor.z) > W.schlag.ring) continue; s.sprung++; s.halsT = this.uhr; const grenze = this.lebenMax * (2 - this.offeneRinge) / 3; this.ton('ring_bricht', { p: o, pegel: 0.9, tief: s.sprung >= W.schlag.braucht ? 0 : 6 - 2 * s.sprung });
      if (s.sprung >= W.schlag.braucht) { this.leben = Math.min(this.leben, grenze); this.ringAuf(s.i); return true; } this.leben = Math.max(grenze + this.lebenMax * 0.01, this.leben - this.lebenMax * W.schlag.bricht); s.schaden += this.lebenMax; this.melden('Der Ring ist gesprungen', s.sprung + 1 < W.schlag.braucht ? 'Noch zwei Schläge davor, und er ist auf' : 'Noch ein Schlag davor, und er ist auf'); return false; } return false;
  }
  wellenDenken(dt, lebend) { const S = W.schlag; for (const w of this.wellen) { w.t += dt; const r = 1.8 + w.t * S.tempo; if (r < S.welle) this.welle(w, r, 0.9, S.schaden * 0.55, 1.2, lebend); } this.wellen = this.wellen.filter(w => 1.8 + w.t * S.tempo < S.welle); }
  // Wer die Nacht berührt, den wirft sie zurück
  nachtDenken(dt, lebend) { const N = W.nacht; this.nachtM ||= new Map(); for (const h of lebend) { const k = h.id ?? 'ich', x = h.fuss.x - this.T0.x, z = h.fuss.z - this.T0.z; if (z > N.z || z < -1.5 || Math.abs(x) > N.x || (this.nachtM.get(k) || 0) > this.uhr) continue; this.nachtM.set(k, this.uhr + N.takt); this.treffen(h, N.schaden, V(x * 0.06, 0, 1), N.wucht); this.ton('stimme_ruf', { p: h.fuss, pegel: 0.8 }); } }

  // ---------- Ein Ring geht auf ----------
  ringAuf(i = null, hilfe = false) {
    const L = this.haltende(); if (L.length < 2) return; const s = i != null ? this.St[i] : L.reduce((a, b) => (a.schaden >= b.schaden ? a : b)), n = this.offeneRinge; this.leben = Math.min(this.leben, this.lebenMax * (2 - n) / 3); this.schl = []; this.wellen = []; this.ort = null; s.lage = LOSE; s.aufT = this.uhr; this.akt = s.i; this.ziel['hals' + s.i].tot = true; this.setze('auf'); this.zt = 0; this.C.sog = Math.max(this.C.sog, 7);
    this.ton('ring_bricht', { p: s.f.ort, pegel: 1.3 }); this.ton('lk_reisst', { p: s.f.ort, pegel: 1.1 }); this.melden(hilfe ? 'Die Helfer schlagen einen Ring auf' : n ? 'Der zweite Ring ist auf' : 'Der erste Ring ist auf', 'Vier lassen los');
  }
  halsBruch(i, leise = false) { const h = this.hals[i]; if (h.fall) return; h.ganz.visible = false; h.fall = { t: leise ? 9 : 0 }; h.l.visible = h.r.visible = true; for (const [o, s] of [[h.l, -1], [h.r, 1]]) { const q = V(Math.cos(h.b), 0, -Math.sin(h.b)).multiplyScalar(s), v = V(Math.sin(h.b), 0, Math.cos(h.b)); o.userData = { p: h.p.clone(), v: q.multiplyScalar(2.6).addScaledVector(v, 1.6 + 0.5 * s).add(V(0, 2.2, 0)), w: V(2.4, 0.6 * s, 3.1 * s) }; } if (leise) for (const o of [h.l, h.r]) { const u = o.userData; o.position.set(u.p.x + u.v.x * 0.9, this.boden(u.p.x + u.v.x * 0.9, u.p.z + u.v.z * 0.9) + 0.12, u.p.z + u.v.z * 0.9); o.rotation.set(-PI / 2, 0, h.b + 0.4); } }
  halsFallen(dt) { for (const h of this.hals) { if (!h.fall || h.fall.t > 3) continue; h.fall.t += dt; for (const o of [h.l, h.r]) { const u = o.userData; if (u.liegt) continue; u.v.y -= 12 * dt; o.position.addScaledVector(u.v, dt); o.rotation.x += u.w.x * dt; o.rotation.z += u.w.z * dt; const b = this.boden(o.position.x, o.position.z) + 0.13; if (o.position.y < b) { o.position.y = b; if (u.v.y < -2.4) { u.v.multiplyScalar(0.35); u.v.y = 1.5; toene.spiele('kette_schlag', { p: o.position, pegel: 0.7, tief: 3 }); } else { u.liegt = true; o.rotation.set(-PI / 2, 0, o.rotation.z); } } } } }

  // ---------- Die Stimme ----------
  hinAb(u) { return V(this.T0.x, 7.5 * (1 - u) ** 2 + W.schweben.hoch * u, this.T0.z + 2.5 + 15 * u); }
  wechselAb() { for (const s of this.St) if (s.lage === LOSE) { s.lage = FORT; s.fortT = this.uhr; } this.akt = this.letzte.i; this.schl = []; this.p.copy(this.hinAb(0)); this.blick = 0; this.ton('stimme_schrei', { p: this.vorTor(6, 6), pegel: 1.2 }); this.melden(this.wer === 'ilka' ? 'Ilka' : 'Hedda', 'Jemand hängt an der letzten Kette'); }
  schwebenAb() { this.setze('schwebt'); this.zt = 0; this.ziele = null; this.schwebT = zw(0.7, 1.3); }
  gleiten(dt, q, tempo, hoch = W.schweben.hoch) { const x = q.x - this.p.x, z = q.z - this.p.z, d = Math.hypot(x, z), l = Math.min(d, tempo * dt); if (d > 0.01) { this.p.x += x / d * l; this.p.z += z / d * l; } const F = this.feld; this.p.x = klemm(this.p.x, F.x0 + 3, F.x1 - 3); this.p.z = klemm(this.p.z, F.z0 + 9, F.z1 - 3); this.p.y += (this.boden(this.p.x, this.p.z) + hoch - this.p.y) * Math.min(1, dt * 7); return d; }
  schau(p, dt, v = 5) { const m = v * dt; this.blick += klemm(wd(Math.atan2(p.x - this.p.x, p.z - this.p.z), this.blick), -m, m); }
  schwach() { this.setze('schwach'); this.zt = 0; }
  stimmeDenken(dt, lebend, ziel, los) {
    const t = this.zt, C = this.C, z = ziel.fuss, d = Math.hypot(z.x - this.p.x, z.z - this.p.z);
    switch (this.zustand) {
      case 'schwebt': {
        this.schau(z, dt); if (!this.ziele || this.zielZ < this.uhr) { const a = Math.atan2(this.p.x - z.x, this.p.z - z.z) + zw(-0.9, 0.9); this.ziele = V(z.x + Math.sin(a) * W.schweben.ab, 0, z.z + Math.cos(a) * W.schweben.ab); this.ziele.z = Math.max(this.ziele.z, this.T0.z + 7); this.zielZ = this.uhr + 0.8; } this.gleiten(dt, this.ziele, W.schweben.tempo * (d > 14 ? 2.4 : 1)); if (t < this.schwebT) break;
        if (C.sog < 0 && Math.hypot(z.x - this.T0.x, z.z - this.T0.z) < 44) { los('sog'); this.ton('tor_atem', { p: this.vorTor(8), pegel: 1.2 }); break; }
        if (this.pakt && C.ruft < 0 && d < 22) { los('ruft'); this.ton('stimme_ruf', { pegel: 1.2 }); this.einmal('ruft', 'Euer Ring', 'Sie zieht an dem, der noch hängt'); break; }
        const hoch = z.y - this.boden(z.x, z.z) > 0.8 || this.boden(z.x, z.z) > 1.2; if (C.sturz < 0 && d < 24) { los('sturz'); this.ort = null; this.ton('kette_hebt', { pegel: 1 }); break; } if (C.flug < 0 && d > 4 && d < 17 && !hoch) { los('flug'); this.ort = null; this.ton('stimme_ruf', { pegel: 0.9 }); break; } if (C.hieb < 0 && d < 9) { los('hieb'); this.ort = null; break; } if (d > 15 || hoch) C.sturz -= dt * 2; break;
      }
      case 'hieb': {
        const S = W.hieb; if (t < S.warn - S.flug - 0.12) { this.schau(z, dt, 8); const p = this.landen(this.voraus(ziel, 0.25)), e = Math.hypot(p.x - this.p.x, p.z - this.p.z); this.ort = e > 8 ? V(this.p.x + (p.x - this.p.x) * 8 / e, 0, this.p.z + (p.z - this.p.z) * 8 / e) : p; } else if (t < S.warn) { const o = this.ort, e = Math.hypot(o.x - this.p.x, o.z - this.p.z), q = V(o.x - (o.x - this.p.x) / Math.max(e, 0.1) * 1.1, 0, o.z - (o.z - this.p.z) / Math.max(e, 0.1) * 1.1); if (e > 1.2) this.gleiten(dt, q, 26, 0.35); }
        if (t >= S.warn && !this.getroffen.has('zu')) { this.getroffen.add('zu'); this.kreis(this.ort, S.r, S.schaden, S.wucht, lebend); this.schattenKommt({ a: 0, p: this.ort.clone(), r: S.r, s: S.schaden, w: S.wucht }); } if (t > S.dauer) this.schwach(); break;
      }
      case 'flug': {
        const S = W.flug; if (t < S.warn - 0.3) { this.schau(z, dt, 7); this.gleiten(dt, this.p, 0); this.ort = { von: this.p.clone().setY(0), b: this.blick }; } if (t < S.warn) break; const o = this.ort, r = V(Math.sin(o.b), 0, Math.cos(o.b)), l = Math.min(S.l, (t - S.warn) * S.tempo); if (!this.getroffen.has('los')) { this.getroffen.add('los'); this.ton('kz_hieb', { pegel: 1.1, tief: 3 }); this.schattenKommt({ a: 1, p: o.von.clone(), b: o.b, l: S.l, r: S.breite, s: S.schaden, w: S.wucht }); }
        const p = o.von.clone().addScaledVector(r, l); if (p.z < this.T0.z + 5) p.z = this.T0.z + 5; this.p.x = p.x; this.p.z = p.z; this.p.y = this.boden(p.x, p.z) + 0.4; for (const h of lebend) { const k = h.id ?? 'ich'; if (this.getroffen.has(k) || Math.hypot(h.fuss.x - p.x, h.fuss.z - p.z) > S.breite + 0.55 || h.fuss.y - this.p.y > 1.7) continue; this.getroffen.add(k); this.treffen(h, S.schaden, r, S.wucht); } if (l >= S.l && t > S.warn + S.l / S.tempo + S.dauer) this.schwach(); break;
      }
      case 'sturz': {
        const S = W.sturz; if (t < S.sucht) { const h = S.hoch * glatt(t / S.hebt); this.gleiten(dt, this.voraus(ziel, 0.3), 13 * glatt(t / 0.6), 0); this.p.y = this.boden(this.p.x, this.p.z) + W.schweben.hoch + h; this.schau(z, dt, 3); this.ort = this.landen(this.p); break; }
        const u = klemm((t - S.warn + 0.24) / 0.24, 0, 1); this.p.x += (this.ort.x - this.p.x) * Math.min(1, dt * 10); this.p.z += (this.ort.z - this.p.z) * Math.min(1, dt * 10); this.p.y = this.ort.y + 0.15 + (S.hoch + W.schweben.hoch) * (1 - u * u); if (t >= S.warn && !this.getroffen.has('zu')) { this.getroffen.add('zu'); this.kreis(this.ort, S.r, S.schaden, S.wucht, lebend); this.eis.aufschlagen(this.ort.x, this.ort.z, 0.6, false); this.schattenKommt({ a: 0, p: this.ort.clone(), r: S.r, s: S.schaden, w: S.wucht }); } if (t > S.warn + S.dauer) this.schwach(); break;
      }
      case 'ruft': { const S = W.ruft; this.schau(z, dt); this.gleiten(dt, this.p, 0, 0.9); if (t >= S.warn + S.dauer && !this.getroffen.has('zu')) { this.getroffen.add('zu'); this.ort = V(this.p.x, 0, this.p.z); this.kreis(this.ort, S.r, S.schaden, S.wucht, lebend); this.schattenKommt({ a: 0, p: this.ort.clone(), r: S.r, s: S.schaden, w: S.wucht }); } if (t > S.warn + S.dauer + S.nach) this.schwach(); break; }
      case 'schwach': this.gleiten(dt, this.p, 0, 0.25); if (t > W.schwach) this.schwebenAb(); break;
    }
  }
  schattenKommt(e) { this.echo.push({ ...e, t: 0, id: this.nrE = (this.nrE || 0) + 1 }); }
  echoDenken(dt, lebend) { for (const e of this.echo) { e.t += dt; if (e.da || e.t < W.spaeter) continue; e.da = true; const s = e.s * W.schatten; if (e.a) this.streifen(e.p, V(Math.sin(e.b), 0, Math.cos(e.b)), e.l, e.r, s, e.w, lebend, null, 1.0); else this.kreis(e.p, e.r, s, e.w * 0.8, lebend); } this.echo = this.echo.filter(e => e.t < W.spaeter + 0.3); }

  // ---------- Treffer ----------
  // Welches Glied gerade glüht: [Punkt] oder null
  offenBei(i) {
    const Z = this.zustand, s = this.St[i]; if (!this.wach_ || Z === 'kommt' || Z === 'auf' || Z === 'wechsel') return null; const q = this.schl.find(q => q.i === i); if (q && q.t > W.schlag.warn && q.t < W.schlag.warn + (q.haupt ? W.schlag.liegt : W.schlag.kurz)) return q.p; if (s.lage === LOSE && Z === 'steckt' && i === this.akt && this.ort) return this.ort;
    return null;
  }
  get anStimme() { return this.offeneRinge === 2 && !['auf', 'wechsel', 'ruht', 'tot'].includes(this.zustand); }
  trifft(i) { return this.anStimme && i === this.letzte.i || !!this.offenBei(i); }
  teilSchaden(z, n, info, element, gift) {
    const i = +z.name.slice(-1), hals = z.name.startsWith('hals'); if (gift) n *= W.gift; else if (info.art === 'zauber') n *= W.zauber; else if (info.art === 'schuss') n *= W.kugel; else if (info.art === 'brand') n *= W.brand; if (hals && this.offeneRinge >= 2) return [0, 0];
    const l = n * (hals ? W.hals : this.anStimme ? (this.zustand === 'schwach' ? W.offen : W.kalt) : W.offen); if (!this.gast) this.St[i].schaden += l; return [l, 0];
  }
  get unverwundbar() { return ['kommt', 'auf', 'wechsel'].includes(this.zustand); }
  pruefen() {
    if (this.tot) return true; const n = this.offeneRinge; if (n < 2) { const g = this.lebenMax * (2 - n) / 3; if (this.leben <= g) { this.leben = g; this.ringAuf(); } return false; }
    if (this.leben > 0) return false; this.leben = 0; this.tot = true; this.setze('tot'); for (const z of this.alle) z.tot = true; this.sterben(); return true;
  }
  phaseZwei() {} beiBlitz() {} festhalten() {}
  beiSchaden() { for (const s of this.St) if (s.lage === HAELT) s.bebt = Math.min(1, s.bebt + 0.12); }
  sterben() { this.echo = []; this.wellen = []; this.schl = []; this.ort = null; if (this.karte) this.karte[this.M.merke] = true; this.ton('stimme_schrei', { p: this.p, pegel: 1, tief: 4 }); this.ton('kette_schlag', { p: this.p, pegel: 1.1, nach: 0.4 }); this.melden('Die lange Kette hängt schlaff', 'Einer hält noch fest'); }
  gastTot() { if (this.karte) this.karte[this.M.merke] = true; this.echo = []; this.schl = []; }

  // ---------- Das Ende: loslassen ----------
  // von feldzug/fjord.js, wenn der Held den letzten Ring aufgeschlagen hat oder sie losgelassen hat
  schliessen() { if (this.ende || !this.tot) return; this.ende = 1; this.endeT = 0; }
  endeSchritt(dt) {
    if (!this.ende || this.ende >= 5) return; const alt = this.endeT, t = this.endeT += dt, bei = s => alt <= s && t > s, l = this.St.find(s => s.lage === HAELT);
    if (bei(0) && l) { l.lage = LOSE; l.aufT = this.uhr; this.akt = l.i; toene.spiele('ring_bricht', { p: l.f.ort, pegel: 1.2 }); this.stimme.frei(); }
    if (bei(1.5)) { for (const s of this.St) if (s.lage === LOSE) { s.lage = FORT; s.fortT = this.uhr; } toene.spiele('lk_reisst', { p: this.vorTor(14), pegel: 1.2 }); this.ende = 2; }
    if (this.stimmeGeht && t > 1.2 && !this.stimmeWeg) { const z = this.T0.z - 0.4, l = 6.2 * dt * glatt((t - 1.2) / 1.2); this.p.z = Math.max(z, this.p.z - l); this.p.x += (this.T0.x - this.p.x) * Math.min(1, dt); this.p.y += (0.9 - this.p.y) * Math.min(1, dt * 1.2); this.blick += klemm(wd(PI, this.blick), -2.6 * dt, 2.6 * dt); if (this.p.z <= z + 0.05) this.stimmeWeg = true; }
    if (t > 3.6 + (this.stimmeGeht ? 2.2 : 0) && t < 9.2) { const ab = this.stimmeGeht ? 5.8 : 3.6, u = (t - ab) / (9 - ab); this.tor.offen = klemm(1 - glatt(u) * 0.86 - 0.14 * u ** 6, 0, 1); this.tor.sog = 0.9 * Math.sin(PI * klemm(u, 0, 1)); } if (bei(3.4)) toene.spiele('tor_atem', { p: this.vorTor(6, 6), pegel: 1.2, tief: 3 });
    if (bei(8.4)) toene.spiele('tor_zu', { p: this.vorTor(2, 6), pegel: 1.4 }); if (bei(9.0)) { this.ende = 3; this.tor.offen = 0; this.tor.sog = 0; this.wand.setEnabled(false); this.fx.wucht?.({ wackeln: 14 }); const p = this.vorTor(1.5, 0.2); for (let i = 0; i < 9; i++) this.staub(V(p.x - 10 + 2.5 * i, 0.2, p.z + zw(-0.5, 2)), 6, 2.6, '#b9c3cc'); this.fx.ring?.(this.vorTor(3, 0.06), '#dffbf0', 26, 1.6); this.fx.splitter?.(this.T0.clone(), { n: 60, farbe: '#6a6f74', tempo: 7, dauer: 1.8, groesse: 0.16, stoff: 'stein' }); this.gegner.meldung = { text: 'Das Tor ist zu', unter: 'Dahinter ist nur Fels' }; }
    if (t > 11) { this.ende = Math.max(this.ende, 4); if (this.tageszeit) this.tageszeit.morgen = glatt((t - 11) / 17); } if (t > 28.5) this.ende = 5;
  }

  // ---------- Je Schritt ----------
  bewegen(dt, ctx) {
    if (!this.stimme) return; this.ich = { fuss: ctx.fuss, tot: ctx.heldTot }; super.bewegen(dt, ctx); const H = this.gast ? [{ id: null, ...this.ich }] : this.helden(ctx); this.eis.schritt(dt, H, this.ich, this.gast); this.endeSchritt(dt); if (this.ende >= 5 && this.tageszeit) this.tageszeit.morgen = 1; this.ziehen(dt); this.luft(dt);
  }
  // Der Sog schiebt nur den eigenen Helden (jeder rechnet seinen); hinter einem Stein zieht es kaum
  ziehen(dt) {
    const St = this.st_, p = this.ich.fuss, Z = this.zustand, t = this.zt; let k = 0, zu = null, tempo = 0; if (!St) return;
    if (Z === 'sog' && !this.tot) { const S = W.sog; k = t < S.warn ? 0.18 * glatt(t / S.warn) : glatt((t - S.warn) / 0.35) * glatt((S.warn + S.dauer - t) / 0.4); zu = this.vorTor(0, 0); tempo = S.tempo; const d = Math.hypot(p.x - zu.x, p.z - zu.z); k *= klemm(1.25 - d / 62, 0.35, 1) * (this.imWindschatten(p) ? 0.15 : 1); }
    if (Z === 'ruft' && !this.tot && this.pakt) { const S = W.ruft; k = glatt((t - S.warn) / 0.3) * glatt((S.warn + S.dauer - t) / 0.25); zu = this.p; tempo = S.tempo; const d = Math.hypot(p.x - zu.x, p.z - zu.z); k *= d < 1.4 ? 0 : 1; }
    if (this.ich.tot || St.klettern) k = 0; this.sogK = (this.sogK || 0) + (k - (this.sogK || 0)) * Math.min(1, dt * 10); if (this.sogK > 0.02 && zu) { const x = zu.x - p.x, z = zu.z - p.z, l = Math.hypot(x, z) || 1, w = St.wind ||= { x: 0, z: 0 }; w.x = x / l * tempo * this.sogK; w.z = z / l * tempo * this.sogK; this.windAn = true; } else if (this.windAn) { this.windAn = false; St.wind = null; }
  }
  imWindschatten(p) { const a = this.T0; return (this.M.steine || []).some(([x, z, r]) => { const dx = p.x - x, dz = p.z - z, ax = x - a.x, az = z - a.z, l = Math.hypot(ax, az), v = (dx * ax + dz * az) / l, q = Math.abs(dx * az - dz * ax) / l; return v > 0 && v < 4.2 && q < r + 0.25; }); }
  luft(dt) {
    const n = this.offeneRinge, Z = this.zustand, soll = this.tot ? (this.ende ? 0.45 : 0.7) : this.wach_ ? [0.3, 0.65, 1][Math.min(n, 2)] : 0; this.wut += (soll - this.wut) * Math.min(1, dt * 0.7); this.tor.wut = this.wut; if (!this.ende) this.tor.sog = Z === 'sog' ? (this.zt < W.sog.warn ? 0.3 * glatt(this.zt / W.sog.warn) : glatt((W.sog.warn + W.sog.dauer - this.zt) / 0.5)) : Z === 'wechsel' ? 0.4 : 0;
    if (this.tageszeit) { const N = this.nord_ ||= { kraft: 1.3, farben: [new T.Color(), new T.Color()] }; N.farben.forEach((c, i) => c.copy(GRUEN[i]).lerp(KARMIN[i], glatt(this.wut * 2.2 - (i ? 0.1 : 1.1)))); N.kraft = 1.3 + 0.5 * this.wut; this.tageszeit.nord = N; } this.tor.bild(dt);
  }

  // ---------- Kurven: Punkte vom Ende der Kette bis ins Tor ----------
  ausTor(i) { const [x, h] = AUS[i]; return [V(this.T0.x + x, h, this.T0.z + 0.3), V(this.T0.x + x * 0.8, h - 0.2, this.T0.z - 4)]; }
  endeAn(s) { return s.f.ort.clone().addScaledVector(s.f.r, 2.35).setY(s.f.y + 1.45); }
  fegWinkel(t) { const S = W.fegt, [a, b] = this.bogen; return a + (b - a) * glatt((t - S.warn) / S.dauer); }
  fegNach(r) { const S = W.fegt, u = klemm((this.zt - S.warn) / S.dauer, 0, 1); return Math.sign(this.bogen[1] - this.bogen[0]) * 0.34 * (r / S.weit) ** 2 * Math.sin(PI * u); }
  kurve(s) {
    const i = s.i, [G, Gi] = this.ausTor(i), Z = this.zustand, t = this.zt, u = this.uhr, B = this.fuss0, si = Math.sin, b = (x, z, h = 0.32) => V(x, Math.max(0, this.boden(x, z)) + h, z), auf = (w, r, h = 0.32) => b(B.x + si(w) * r, B.z + Math.cos(w) * r, h);
    if (s.lage === FORT) { const v = glatt((u - s.fortT) / 2.4), a = s.fortP ||= s.P[0].clone(); if (v >= 1) return null; const e = a.clone().lerp(G, v * v); e.y = Math.max(0.35, e.y * (1 - 0.4 * v)); return { P: [e, e.clone().lerp(G, 0.45).setY(0.4 + 2 * v), G.clone().lerp(e, 0.12).setY(G.y * 0.75), G, Gi], r: 18 }; } s.fortP = null;
    if (s.lage === HAELT) {
      const o = s.f.ort, r = s.f.r, E = this.endeAn(s), vor = o.clone().addScaledVector(r, -1.1), hin = o.clone().addScaledVector(r, 0.9).setY(o.y - 0.12), q = this.schl.find(q => q.i === i), l = G.clone().sub(vor);
      if (this.tot && !this.ende) { const a = vor.clone().addScaledVector(r, -2.4), w = glatt(t / 1.4), n = a.clone().lerp(V(G.x, 0, G.z), 0.5), hang = p => { const x = p.x - this.mitte.x, e = Math.hypot(x, p.z - this.mitte.z); if (e < 6) p.x += (x < 0 ? -1 : 1) * 3.6 * (1 - e / 6); return p; }; return { P: [E, hin, vor, a.setY(o.y + (0.4 - o.y) * w), hang(n).setY(Math.max(0.35, o.y * (1 - w))), V(G.x * 0.9, 0.4 + G.y * 0.6 * (1 - w), G.z + 7), V(G.x, G.y * (0.35 + 0.5 * (1 - w)), G.z + 1.2), G, Gi], r: 6 }; }
      if (this.anStimme || Z === 'wechsel') { const h = this.haken(), z = h.clone().sub(vor).setY(0), d = z.length(); z.normalize(); const bogen = 5.2 + 3.6 * glatt(d / 24) + 0.35 * si(u * 1.3), m = vor.clone().lerp(h, 0.3).setY(vor.y + bogen), m2 = vor.clone().lerp(h, 0.72).setY(Math.max(vor.y, h.y) + bogen * 1.05), g = h.clone().lerp(G, 0.42); g.y = Math.max(h.y + 1.5, h.y + (G.y - h.y) * 0.35); return { P: [E, hin, vor, ...(d > 7 ? [m, m2] : [m]), h.clone().addScaledVector(z, -0.9).setY(h.y + 2.2), h, h.clone().lerp(g, 0.35).setY(h.y + 0.9), g, G, Gi], r: 13, d }; }
      const S = W.schlag, haengt = f => { const p = vor.clone().addScaledVector(l, f), mitte = r.z > 0.95, h = (mitte ? 0.5 : 2.0) * 4 * f * (1 - f); p.y = Math.max(3.5, vor.y + l.y * f ** (mitte ? 0.8 : 1.3) - h + 0.05 * si(u * 7 + f * 20 + i)); return p; };
      if (!q) return { P: [E, hin, vor, haengt(0.2), haengt(0.45), haengt(0.72), G, Gi], r: 9 };
      const c = q.p, w = q.t, liegt = q.haupt ? S.liegt : S.kurz, x = this.quer(q), hoch = w < S.warn - 0.17 ? glatt(w / (S.warn - 0.35)) : w < S.warn ? 1 - ((w - S.warn + 0.17) / 0.17) ** 2 : 0, oben = 9.5, ab = w > S.warn + liegt ? glatt((w - S.warn - liegt) / S.hebt) : 0, ruht = V(c.x, 0, c.z), n0 = haengt(klemm((c.z - vor.z) / (l.z || 1), 0.1, 0.9));
      const y = w < S.warn ? 0.35 + c.y + oben * hoch : c.y + 0.32, m = b(ruht.x, ruht.z); m.y = w < S.warn ? Math.max(y, n0.y * (1 - glatt(w / 0.4))) : m.y; if (ab) m.lerp(n0, ab); if (w < S.warn - 0.17) { const z = glatt(w / 0.55); m.x = n0.x + (c.x - n0.x) * z; m.z = n0.z + (c.z - n0.z) * z; }
      const an = (v, d) => { const p = m.clone().addScaledVector(x, d); p.y = w >= S.warn && !ab ? Math.max(0, this.boden(p.x, p.z)) + 0.34 : m.y + (w < S.warn ? -0.8 : 0.2); return p; }, fern = (z, f) => { const p = m.clone().lerp(z, f); p.y = m.y + (z.y - m.y) * (f + 0.12); return p; }, dv = Math.hypot(vor.x - m.x, vor.z - m.z);
      return { P: [E, hin, vor, ...(dv > 9 ? [fern(vor, 0.55), an(0, 3.4)] : dv > 4.5 ? [fern(vor, 0.5)] : []), m, an(0, -3.6), fern(G, 0.45), G, Gi], r: w > S.warn - 0.2 && w < S.warn + 0.4 ? 42 : 15 };
    }
    // lose
    const auftakt = glatt((u - s.aufT) / 1.1), z = this.zielP || this.mitte, wz = Math.atan2(z.x - B.x, z.z - B.z), fern = Math.hypot(z.x - B.x, z.z - B.z), lauert = () => { const w = wz + 0.22 * si(u * 0.9), r = klemm(fern - 6.5, 8, 27), h = 4.4 + 0.5 * si(u * 1.9); return [auf(w, r, h), auf(w + 0.05, r - 1.6, h + 1.0), auf(w + 0.10, r - 3.6, h * 0.62), auf(w + 0.12, r - 6, 0.6), auf(w * 0.6, Math.max(3, r * 0.42)), G, Gi]; };
    if (Z === 'auf' && i === this.akt) { const r = s.f.r, o = s.f.ort, v = klemm(t / 1.1, 0, 1), p = o.clone().addScaledVector(r, 2.4 - 9 * v).setY(o.y - 0.6 + 7.5 * si(PI * Math.min(1, v * 0.85)) + si(u * 9) * 0.4), L = lauert(), m = glatt((t - 1.3) / 1.3); return { P: [p.lerp(L[0], m), o.clone().addScaledVector(r, -5 - 5 * v).setY(o.y + 3 * v).lerp(L[1], m), L[2].clone().lerp(o, 0.35 * (1 - m)).setY(4 - 2 * m), L[3], L[4], G, Gi], r: 14 }; }
    if (i === this.akt && this.zustand !== 'tot') {
      if (Z === 'fegt') { const S = W.fegt, w = t < S.warn ? this.bogen[0] : this.fegWinkel(t), k = glatt(t / 0.7), L = lauert(), P = [S.weit, 28, 21, 14, 7.5].map((r, j) => { const q = auf(w - this.fegNach(r), r, 0.4); return t < 0.7 ? L[Math.min(j, 4)].clone().lerp(q, k) : q; }); return { P: [...P, G, Gi], r: t > S.warn ? 40 : 16 }; }
      if (Z === 'peitscht') { const S = W.peitscht, o = this.ort, w = Math.atan2(o.x - B.x, o.z - B.z), l = Math.hypot(o.x - B.x, o.z - B.z) + 2.2, k = glatt(t / (S.warn - 0.45)), f = klemm((t - S.warn + 0.16) / 0.16, 0, 1) ** 2, L = lauert(), hoch = [[l * 0.10, 20], [l * 0.34, 22.5], [l * 0.42, 17], [l * 0.24, 9], [3, 6]]; return { P: [...hoch.map(([r, h], j) => { const a = L[j].clone().lerp(auf(w, r, h), k), e = auf(w, l * [1, 0.78, 0.55, 0.32, 0.12][j], 0.34); return a.lerp(e, f); }), G, Gi], r: f > 0 ? 60 : 13 }; }
      if (Z === 'wuehlt' || Z === 'reisst') { const o = this.von, w = Math.atan2(o.x - B.x, o.z - B.z), r = Math.hypot(o.x - B.x, o.z - B.z), k = glatt(t / 0.55), L = lauert(), ein = [V(this.ort.x, -1.4, this.ort.z), V((this.ort.x + o.x) / 2, -1.5, (this.ort.z + o.z) / 2), auf(w, r + 0.8, -0.9), auf(w, r - 1.4, 0.9), auf(w, r * 0.45, 0.4)];
        if (Z === 'wuehlt') return { P: [...ein.map((p, j) => t < 0.6 ? (j < 2 ? L[j].clone().lerp(auf(w, r + 1, -1.2), k) : L[j].clone().lerp(p, k)) : p), G, Gi], r: 16 }; const S = W.reisst, a = klemm((t - S.warn) / 0.2, 0, 1), c = this.ort, e = V(Math.sin(this.richt), 0, Math.cos(this.richt)), fa = glatt((t - S.warn - 0.35) / 0.45), O = [V(c.x + e.x * 3.6 * fa, -1.2 + (8.4 - 7 * fa) * a, c.z + e.z * 3.6 * fa), V(c.x + e.x * 1.9 * fa, -1.3 + (6.4 - 3 * fa) * a, c.z + e.z * 1.9 * fa), V(c.x, -1.4 + 3 * a, c.z), V(c.x - 0.3, -1.4, c.z)]; return { P: [...O, ...ein.slice(1), G, Gi], r: a > 0 ? 34 : 16 }; }
      if (Z === 'steckt' && this.ort) { const o = this.ort, w = Math.atan2(o.x - B.x, o.z - B.z), r = Math.hypot(o.x - B.x, o.z - B.z), a = this.letzteA, v = glatt((t - this.liegt + 0.5) / 0.5), y = this.boden(o.x, o.z) + 0.3 + 0.8 * v; if (a === 'wuehlt') { const c = this.von; const e = V(Math.sin(this.richt), 0, Math.cos(this.richt)), h = o.clone().addScaledVector(e, -3.4); return { P: [o.clone().addScaledVector(e, 1.6).setY(y), o.clone().setY(y + 0.1), h.clone().addScaledVector(e, 1).setY(0.9), h.clone().setY(-0.6), V((h.x + c.x) / 2, -1.5, (h.z + c.z) / 2), auf(Math.atan2(c.x - B.x, c.z - B.z), Math.hypot(c.x - B.x, c.z - B.z), -0.8), auf(Math.atan2(c.x - B.x, c.z - B.z), Math.hypot(c.x - B.x, c.z - B.z) * 0.6, 0.5), G, Gi], r: 14 }; } const L = a === 'fegt' ? W.fegt.weit : r + 2.2; return { P: [auf(w, L, 0.3 + 0.6 * v), auf(w, (L + r) / 2 + 0.4, 0.34), auf(w, r, 0.34 + 0.6 * v), auf(w, r * 0.66, 0.36), auf(w, r * 0.33, 0.4), G, Gi], r: 20 }; }
    }
    return { P: auftakt < 1 ? lauert() : lauert(), r: 5 };
  }
  // Haken: Glied über und hinter der Stimme, dort hängen die Fäden
  haken() { const f = V(Math.sin(this.blick), 0, Math.cos(this.blick)), Z = this.zustand, u = Z === 'schwach' ? glatt(this.zt / 0.3) * glatt((W.schwach - this.zt) / 0.3) : 0; return V(this.p.x - f.x * (0.75 + 0.5 * u), this.p.y + 2.75 - 1.15 * u, this.p.z - f.z * (0.75 + 0.5 * u)); }

  // ---------- Bild ----------
  straengeStellen(dt) {
    const A = V(), kam = this.gegner.kamera?.position || this.mitte, nahAb = this.stufe === 'leicht' ? 9 : 24; let a = 0, b = 0; const PR = 14;
    for (const s of this.St) {
      s.bebt = Math.max(0, s.bebt - dt * 1.6); const K = this.kurve(s), P = s.P; if (!K) { s.n = 0; s.frisch = true; continue; }
      // Kurve durch die Punkte, in gleichen Abständen abgegangen
      const Q = K.P, n = Q.length, W_ = this.weg_ ||= Array.from({ length: 220 }, () => V()); let m = 0; const put = (x, y, z) => { if (m < 220) W_[m++].set(x, y, z); };
      for (let j = 0; j < n - 1; j++) { const p0 = Q[Math.max(0, j - 1)], p1 = Q[j], p2 = Q[j + 1], p3 = Q[Math.min(n - 1, j + 2)], d1 = Math.max(p1.distanceTo(p2), 1e-3), d0 = Math.max(p0.distanceTo(p1), 1e-3), d2 = Math.max(p2.distanceTo(p3), 1e-3), f = 0.5 * d1; const tx1 = this.steig(p0.x, p1.x, p2.x, d0, d1), ty1 = this.steig(p0.y, p1.y, p2.y, d0, d1), tz1 = this.steig(p0.z, p1.z, p2.z, d0, d1), tx2 = this.steig(p1.x, p2.x, p3.x, d1, d2), ty2 = this.steig(p1.y, p2.y, p3.y, d1, d2), tz2 = this.steig(p1.z, p2.z, p3.z, d1, d2); f;
        for (let q = 0; q < PR; q++) { const t = q / PR, t2 = t * t, t3 = t2 * t, h1 = 2 * t3 - 3 * t2 + 1, h2 = t3 - 2 * t2 + t, h3 = -2 * t3 + 3 * t2, h4 = t3 - t2; put(h1 * p1.x + h2 * d1 * tx1 + h3 * p2.x + h4 * d1 * tx2, h1 * p1.y + h2 * d1 * ty1 + h3 * p2.y + h4 * d1 * ty2, h1 * p1.z + h2 * d1 * tz1 + h3 * p2.z + h4 * d1 * tz2); } }
      put(Q[n - 1].x, Q[n - 1].y, Q[n - 1].z); let k = 0, weit = 0, z = 0; const folgt = s.frisch ? 1 : 1 - Math.exp(-dt * K.r), beben = (s.bebt * 0.05 + (s.lage === HAELT ? 0.008 : 0.02)); let vor = 0, sm = 0;
      while (z < VIELE && k < m - 1) { const d = W_[k].distanceTo(W_[k + 1]); if (weit + d < z * GLIED + 0.5 * GLIED) { weit += d; k++; continue; } A.lerpVectors(W_[k], W_[k + 1], (z * GLIED + 0.5 * GLIED - weit) / d); const spitze = s.lage === HAELT ? 1 : 0.45 + 0.55 * Math.min(1, z / 9), g = z < s.n || s.frisch ? Math.min(1, folgt * (s.frisch ? 1 : spitze)) : 1; sm = Math.max(sm, P[z].distanceTo(A)); P[z].lerp(A, g); P[z].y += Math.sin(this.uhr * 38 + z * 1.9) * beben; z++; } s.n = z; s.frisch = false; vor;
      // Bei losen Ketten bleibt der Abstand der Glieder gewahrt (die Spitze schwingt nach)
      if (s.lage !== HAELT) for (let j = z - 2; j >= 0; j--) { const p = P[j], q = P[j + 1], d = p.distanceTo(q); if (d > GLIED * 1.12) p.lerp(q, 1 - GLIED * 1.12 / d); }
      for (let j = 0; j < z; j++) { const p = P[j], q = P[Math.min(z - 1, j + 1)], o = P[Math.max(0, j - 1)]; if (p.z < this.T0.z - 1.6) continue; E1.copy(q).sub(o); if (E1.lengthSq() < 1e-6) E1.set(0, 0, 1); Q1.setFromUnitVectors(ZV, E1.normalize()); if (j % 2) Q1.multiply(QUER); M1.compose(p, Q1, E2.setScalar(1)); if (p.distanceTo(kam) < nahAb) this.nah.setMatrixAt(a++, M1); else this.weit.setMatrixAt(b++, M1); }
    }
    this.nah.count = a; this.weit.count = b; this.nah.visible = a > 0; this.weit.visible = b > 0; this.nah.instanceMatrix.needsUpdate = this.weit.instanceMatrix.needsUpdate = true;
  }
  steig(a, b, c, d0, d1) { return ((b - a) / d0 * d1 + (c - b) / d1 * d0) / (d0 + d1); }
  posieren(dt) {
    if (!this.stimme) return; this.obj.visible = true; this.straengeStellen(dt); const Z = this.zustand, t = this.zt;
    // Halsringe, Endringe, Leute
    this.St.forEach((s, i) => {
      const h = this.hals[i]; if (s.lage !== HAELT && !h.fall) { this.halsBruch(i); this.leute.loslassen(i); this.tor.zeichen(i, 0); this.fx.funken?.(h.p, { n: 40, farbe: '#ffc27a', tempo: 7 }); this.fx.splitter?.(h.p, { n: 40, farbe: '#4a4c52', tempo: 6, dauer: 1.3, groesse: 0.11 }); this.fx.ring?.(h.p, '#ffb08a', 5, 0.6); this.wackeln(h.p, 9, 50); }
      const g = s.sprung ? (0.35 + 0.35 * s.sprung) * 0.7 + 0.3 * Math.sin(this.uhr * 6) : 0, l = this.ziel['hals' + i].leuchten; h.ganz.traverse(o => { if (o.isMesh && o.material.name !== 'fensterlicht') o.material.emissive.setRGB(0.9 * g + 0.5 * l * l, 0.22 * g + 0.3 * l * l, 0.05 * g + 0.2 * l * l); }); h.ganz.position.copy(h.p).addScaledVector(HOCH, s.sprung ? 0.02 * Math.sin(this.uhr * 40) * Math.exp(-3 * (this.uhr - s.halsT)) : 0);
      const e = this.enden[i]; e.visible = s.n > 0; if (s.n > 1) { e.position.copy(s.P[0]).add(E1.copy(s.P[0]).sub(s.P[1]).normalize().multiplyScalar(0.95)); e.quaternion.setFromUnitVectors(ZV, E1); } const q = this.schl.find(q => q.i === i); s.ruck += ((q && q.t < W.schlag.warn + 0.2 ? 0.8 : Z === 'sog' ? 0.55 : 0) + 0.5 * s.bebt - s.ruck) * Math.min(1, dt * 6);
    });
    this.halsFallen(dt); const kam = this.gegner.kamera?.position || null; this.leute.bild(dt, { enden: this.St.map((s, i) => s.n > 1 ? this.enden[i].position : null), ruck: this.St.map(s => s.ruck), blick: this.ende >= 4 ? V(-30, 8, 200) : this.stimme.da && this.tot ? this.p : this.vorTor(0, 6), kamera: kam });
    // Glühendes Glied
    let hell = 0; this.glut.forEach((g, i) => {
      const s = this.St[i], o = this.offenBei(i), an = this.anStimme && i === this.letzte.i, ziel = o || (an ? this.haken() : null); g.an = !!o || an && Z === 'schwach'; g.u += ((g.an ? 1 : an ? 0.34 : 0) - g.u) * Math.min(1, dt * 9 + (dt ? 0 : 1)); let j = -1; if (ziel && s.n) { let d = 1e9; for (let k = 0; k < s.n; k++) { const e = s.P[k].distanceToSquared(ziel); if (e < d) { d = e; j = k; } } g.j = j; } j = g.u > 0.02 ? g.j ?? -1 : -1;
      const z = this.ziel['glied' + i]; g.o.visible = g.schein.visible = j >= 0 && j < s.n; if (!g.o.visible) return; const p = s.P[j], q = s.P[Math.min(s.n - 1, j + 1)], v = s.P[Math.max(0, j - 1)]; E1.copy(q).sub(v).normalize(); Q1.setFromUnitVectors(ZV, E1); if (j % 2) Q1.multiply(QUER); g.o.position.copy(p); g.o.quaternion.copy(Q1); g.o.scale.setScalar(1.05); g.p.copy(p); const l = 0.88 + 0.12 * Math.sin(this.uhr * 7), tr = z.leuchten; g.uG.value = g.u * (1.0 * l + 1.6 * tr * tr); g.uU.value = g.u * (0.85 * l + 0.5 * tr); g.schein.position.copy(p); g.schein.scale.setScalar(3.6 + 0.6 * l); if (kam) g.schein.lookAt(kam); if (g.u > hell) { hell = g.u; this.glutLicht.position.copy(p).setY(p.y + 0.8); }
    }); this.glutLicht.intensity = hell * 34;
    if (this.stimmeDa) { this.glutLicht.position.set(this.p.x + 1.1, this.p.y + 1.5, this.p.z + 1.5); this.glutLicht.intensity = 5.5 + 0.5 * Math.sin(this.uhr * 3); }   // der Rest Glut im Eisen, sonst sieht man ihr Gesicht nicht
    // Die Stimme
    const da = (this.anStimme || Z === 'wechsel') || this.tot && this.ende < 5 && !this.stimmeWeg; if (da !== this.stimme.da) this.stimme.zeigen(da); if (da) {
      const art = this.stimmeGeht && this.ende ? 'steigt' : this.tot ? (this.liegtDa || this.ende || Math.hypot(this.p.x - this.mitte.x, this.p.z - this.mitte.z) < 0.6 ? 'kniet' : 'haengt') : Z === 'hieb' ? (t < W.hieb.warn - W.hieb.flug ? 'holt' : 'hieb') : Z === 'flug' ? (t < W.flug.warn ? 'holt' : 'flug') : Z === 'sturz' ? (t < W.sturz.warn - 0.24 ? 'steigt' : 'sturz') : Z === 'ruft' ? (t < W.ruft.warn + W.ruft.dauer ? 'ruft' : 'hieb') : Z === 'wechsel' ? 'steigt' : 'haengt'; this.stimme.schattenAn = this.tot || Z === 'wechsel' ? 0 : 1;
      if (this.tot && !this.gast && !this.ende) { const m = this.mitte, x = m.x - this.p.x, z = m.z - this.p.z, d = Math.hypot(x, z), l = Math.min(d, 5.5 * dt * glatt(this.zt / 0.8)); if (d > 0.01) { this.p.x += x / d * l; this.p.z += z / d * l; } this.p.y += (this.boden(this.p.x, this.p.z) + (d > 1 ? 0.35 : 0) - this.p.y) * Math.min(1, dt * 2.4); this.blick += klemm(wd(0, this.blick), -2 * dt, 2 * dt); this.liegtDa = d < 0.6; } this.stimme.bild(dt, { p: this.p, blick: this.blick, art, kopf: this.stimmeRedet ? -0.55 : 0, haken: this.tot && (this.ende || Math.hypot(this.p.x - this.mitte.x, this.p.z - this.mitte.z) < 0.6) ? null : this.haken() });
    }
    this.zeichnen(dt);
  }
  zieleNachfuehren() {
    const ruht = !this.wach_; this.St.forEach((s, i) => { const h = this.ziel['hals' + i], g = this.ziel['glied' + i], p = this.hals[i].p; h.rumpf.copy(p); h.kopf.copy(p); h.p.set(p.x, s.f.y, p.z); h.zu = ruht || s.lage !== HAELT || this.offeneRinge >= 2; const q = this.glut[i].p; g.zu = ruht || !this.trifft(i); if (!g.zu) { this.anker[i].position.copy(q); this.anker[i].updateMatrixWorld(true); g.rumpf.copy(q); g.kopf.copy(q); const y = this.boden(q.x, q.z); g.p.set(q.x, q.y - y < 2.6 ? y : q.y - 0.6, q.z); } });
  }

  // ---------- Warnzeichen, Staub, Töne (zeichnet jeder selbst) ----------
  zeichnen(dt) {
    const Z = this.zustand, t = this.zt, w = this.warn; let k = 0, b = 0, r = 0; const kreis = (p, rad, u, farbe = '#c0202c') => { const q = w.kreise[k++]; if (!q || u < 0 || u > 1.03) return; q.an = true; q.p.copy(p); q.r = rad; q.u = klemm(u, 0, 1); q.farbe = farbe; }, bahn = (p, bl, l, br, u, farbe = '#c0202c') => { const q = w.bahnen[b++]; if (!q || u < 0 || u > 1.03) return; q.an = true; q.p.copy(p); q.blick = bl; q.laenge = l; q.breite = br * 2; q.u = klemm(u, 0, 1); q.farbe = farbe; }; for (const q of [...w.kreise, ...w.bahnen, ...w.ringe]) q.an = false;
    if (!this.tot) {
      for (const s of this.schl) { const u = s.t / W.schlag.warn; if (u < 1) { const x = this.quer(s), l = W.schlag.lang; kreis(s.p, W.schlag.r, u); bahn(s.p.clone().addScaledVector(x, -l), Math.atan2(x.x, x.z), l * 2, W.schlag.breite, u); } }
      if (Z === 'fegt' && t < W.fegt.warn) bahn(this.fuss0, this.bogen[0], W.fegt.weit, 0.8, t / W.fegt.warn); if (Z === 'peitscht' && this.ort) { const x = this.ort.x - this.fuss0.x, z = this.ort.z - this.fuss0.z; bahn(this.fuss0, Math.atan2(x, z), Math.hypot(x, z) + 2.6, W.peitscht.breite, t / W.peitscht.warn); }
      if (Z === 'wuehlt' && t > W.wuehlt.ab) kreis(this.ort, 1.1, 0.35); if (Z === 'reisst' && t < W.reisst.warn) kreis(this.ort, W.reisst.r, t / W.reisst.warn);
      if (Z === 'hieb' && this.ort) kreis(this.ort, W.hieb.r, t / W.hieb.warn); if (Z === 'flug' && this.ort && t < W.flug.warn) bahn(this.ort.von, this.ort.b, W.flug.l, W.flug.breite, t / W.flug.warn); if (Z === 'sturz' && this.ort) kreis(this.ort, W.sturz.r, t / W.sturz.warn); if (Z === 'ruft') kreis(V(this.p.x, 0, this.p.z), W.ruft.r, t / (W.ruft.warn + W.ruft.dauer));
      for (const e of this.echo) { const u = e.t / W.spaeter, f = '#6a4ad0'; if (e.a) bahn(e.p, e.b, e.l, e.r, u, f); else kreis(e.p, e.r, u, f); }
      for (const q of this.wellen) { const R0 = w.ringe[r++]; if (!R0) break; R0.an = true; R0.p.copy(q.mitte); R0.r = 1.8 + q.t * W.schlag.tempo; R0.kraft = 1.2 * (1 - glatt((R0.r - W.schlag.welle + 2.5) / 2.5)); }
    }
    if (dt > 0) this.spuren(dt); this.leisteZeichnen(dt);
  }
  leisteZeichnen(dt) { super.leisteZeichnen(dt); this.St.forEach((s, i) => { const q = this.punkte[i]; if (q) q.className = s.lage !== HAELT || this.tot ? 'weg' : s.sprung ? 'halb' : ''; }); }
  // Aufschläge nach dem Stand, damit Gäste dasselbe sehen
  spuren(dt) {
    const Z = this.zustand, t = this.zt, vor = this.ztVor?.[0] === Z ? this.ztVor[1] : -1, bei = s => vor < s && t >= s && t - s < 0.35; this.ztVor = [Z, t]; const krach = (p, gr, wack, name = 'lk_schlag') => { this.fx.rauch?.(p.clone().setY(p.y + 0.3), { n: Math.round(10 * gr), farbe: '#cfdbe4', groesse: 1.7 * gr, dauer: 1.5, tempo: 2.6 * gr }); this.fx.splitter?.(p.clone().setY(p.y + 0.1), { n: Math.round(30 * gr), farbe: '#a9c6d2', tempo: 7 * gr, dauer: 1.1, groesse: 0.12, stoff: 'wasser' }); this.eis.splitter.werfen(p.clone().setY(p.y + 0.05), 1.6 * gr, Math.round(26 * gr), 1.1, p.y); toene.spiele(name, { p, pegel: 1.0 + 0.2 * gr }); this.wackeln(p, wack, 34); };
    for (const s of this.schl) if (s.t >= W.schlag.warn && !s.bild) { s.bild = true; if (s.t - W.schlag.warn < 0.4) krach(s.p, 1.25, 12); }
    if (Z === 'peitscht') this.war = true; if (Z === 'steckt' && this.war && this.ort) { this.war = false; krach(this.ort, 1.4, 14); const a = this.fuss0, l = this.ort.distanceTo(a); for (let q = 6; q < l; q += 5) { const p = a.clone().lerp(this.ort, q / l); this.fx.rauch?.(p.setY(0.3), { n: 5, farbe: '#cfdbe4', groesse: 1.4, dauer: 1.2, tempo: 1.8 }); } } if (Z !== 'peitscht' && Z !== 'steckt') this.war = false;
    if (Z === 'fegt') { if (bei(W.fegt.warn)) toene.spiele('lk_fegt', { p: this.vorTor(16, 1), pegel: 1.2 }); if (t > W.fegt.warn && t < W.fegt.warn + W.fegt.dauer) for (let j = 0; j < 2; j++) { const r = zw(9, W.fegt.weit), a = this.fegWinkel(t) - this.fegNach(r); this.fx.splitter?.(V(this.fuss0.x + Math.sin(a) * r, 0.15, this.fuss0.z + Math.cos(a) * r), { n: 5, farbe: '#c9dce6', tempo: 4.5, dauer: 0.6, groesse: 0.07, stoff: 'wasser' }); } }
    if (Z === 'wuehlt') { if (bei(0.3)) krach(this.von || this.ort, 0.8, 5, 'eis_bricht'); if (t > W.wuehlt.ab && (this.crackT -= dt) < 0) { this.crackT = 0.13; const p = this.ort.clone().setY(0.05); this.fx.splitter?.(p, { n: 9, farbe: '#bfe0ea', tempo: 3.4, dauer: 0.6, groesse: 0.09, stoff: 'wasser' }); this.fx.rauch?.(p, { n: 2, farbe: '#d5e4ec', groesse: 0.8, dauer: 0.8, tempo: 1.1 }); toene.spiele('eis_knackt', { p, pegel: 0.9 }); } } if (Z === 'reisst' && bei(W.reisst.warn)) { krach(this.ort, 1.5, 13, 'eis_bricht'); toene.spiele('lk_reisst', { p: this.ort, pegel: 1.1 }); }
    if (Z === 'hieb' && bei(W.hieb.warn) && this.ort) krach(this.ort, 0.75, 6, 'kz_hieb'); if (Z === 'sturz' && bei(W.sturz.warn) && this.ort) krach(this.ort, 1.1, 10); if (Z === 'ruft' && bei(W.ruft.warn + W.ruft.dauer)) krach(V(this.p.x, 0, this.p.z), 1.1, 9, 'stimme_schrei');
    for (const e of this.echo) if (e.t >= W.spaeter && !e.bild) { e.bild = true; const p = e.a ? e.p.clone().add(V(Math.sin(e.b), 0, Math.cos(e.b)).multiplyScalar(e.l / 2)) : e.p.clone(); this.fx.ring?.(p.clone().setY(0.05), '#8a6cff', e.a ? 4 : e.r * 1.4, 0.45); this.fx.funken?.(p.setY(0.4), { n: 22, farbe: '#a994ff', tempo: 4.5 }); toene.spiele('stimme_hieb', { p, pegel: 0.9 }); }
    if (this.wach_ && (this.klirrT = (this.klirrT ?? 1) - dt) < 0) { this.klirrT = zw(1.4, 2.6); const L = this.haltende(); if (L.length) toene.spiele('kette_hebt', { p: L[Math.floor(Math.random() * L.length)].f.ort, pegel: 0.4, tief: 4 }); }
  }

  // Was gerade droht, für den Testspieler
  gefahren() {
    if (this.tot) return []; const Z = this.zustand, t = this.zt, L = [], rest = (a, b) => Math.max(0.05, a - b); if (this.gefahrZ !== Z || t < this.gefahrT) this.gefahrId = {}; this.gefahrZ = Z; this.gefahrT = t; const id = this.gefahrId;
    for (const s of this.schl) if (s.t < W.schlag.warn) { const x = this.quer(s); L.push({ id: s, form: 'kreis', p: s.p, r: W.schlag.r + 0.3, t: rest(W.schlag.warn, s.t) }, { id: s.p, form: 'bahn', p: s.p.clone().addScaledVector(x, -W.schlag.lang), dir: x, l: W.schlag.lang * 2, b: W.schlag.breite + 0.4, t: rest(W.schlag.warn, s.t) }); }
    for (const w of this.wellen) { const p = this.ich?.fuss; if (p) { const d = Math.hypot(p.x - w.mitte.x, p.z - w.mitte.z), r = 1.8 + w.t * W.schlag.tempo; if (d > r - 0.3 && d < W.schlag.welle + 0.6) L.push({ id: w, form: 'welle', p: w.mitte, r: d, t: Math.max(0.02, (d - r) / W.schlag.tempo) }); } }
    if (Z === 'fegt' && this.ich) { const p = this.ich.fuss, a = Math.atan2(p.x - this.fuss0.x, p.z - this.fuss0.z), r = Math.hypot(p.x - this.fuss0.x, p.z - this.fuss0.z), [x, y] = this.bogen; if (r < W.fegt.weit + 0.5 && (a - x) * (a - y) < 0) { let q = 0; for (let e = 0; e <= 1; e += 0.02) if ((x + (y - x) * glatt(e) - Math.sign(y - x) * 0.34 * (r / W.fegt.weit) ** 2 * Math.sin(PI * e) - a) * Math.sign(y - x) >= 0) { q = e; break; } const d = W.fegt.warn + q * W.fegt.dauer - t; if (d > -0.05) L.push({ id, form: 'welle', p: this.fuss0, r, t: Math.max(0.02, d) }); } }
    if (Z === 'peitscht' && this.ort) { const r = V(this.ort.x - this.fuss0.x, 0, this.ort.z - this.fuss0.z), l = r.length() + 2.6; L.push({ id, form: 'bahn', p: this.fuss0, dir: r.normalize(), l, b: W.peitscht.breite + 0.5, t: rest(W.peitscht.warn, t) }); } if (Z === 'reisst' && t < W.reisst.warn) L.push({ id, form: 'kreis', p: this.ort, r: W.reisst.r + 0.3, t: rest(W.reisst.warn, t) });
    if (Z === 'hieb' && this.ort && t < W.hieb.warn) L.push({ id, form: 'kreis', p: this.ort, r: W.hieb.r + 0.3, t: rest(W.hieb.warn, t) }); if (Z === 'flug' && this.ort && t < W.flug.warn + 0.4) L.push({ id, form: 'bahn', p: this.ort.von, dir: V(Math.sin(this.ort.b), 0, Math.cos(this.ort.b)), l: W.flug.l, b: W.flug.breite + 0.6, t: rest(W.flug.warn, t) }); if (Z === 'sturz' && this.ort && t < W.sturz.warn) L.push({ id, form: 'kreis', p: this.ort, r: W.sturz.r + 0.3, t: rest(W.sturz.warn, t) }); if (Z === 'ruft' && t < W.ruft.warn + W.ruft.dauer) L.push({ id, form: 'kreis', p: V(this.p.x, 0, this.p.z), r: W.ruft.r + 0.4, t: rest(W.ruft.warn + W.ruft.dauer, t) });
    for (const e of this.echo) if (e.t < W.spaeter) L.push(e.a ? { id: e, form: 'bahn', p: e.p, dir: V(Math.sin(e.b), 0, Math.cos(e.b)), l: e.l, b: e.r + 0.4, t: W.spaeter - e.t } : { id: e, form: 'kreis', p: e.p, r: e.r + 0.3, t: W.spaeter - e.t }); return L;
  }

  // ---------- Stand für die Gäste ----------
  standMehr() {
    const v = q => [r2(q.x), r2(q.y), r2(q.z)], e = { n: this.St.map(s => [s.lage, s.sprung]), a: this.akt, E: this.eis.stand(), x: this.ende, i: r2(this.richt || 0), L: r2(this.liegt || 0), A: this.letzteA }; if (this.schl.length) e.S = this.schl.map(s => [s.i, r2(s.t), s.haupt ? 1 : 0, ...v(s.p)]); if (this.ort) e.o = [...v(this.ort.von || this.ort), r2(this.ort.b ?? -9)]; if (this.von) e.v = v(this.von); if (this.bogen) e.w = this.bogen.map(r2); if (this.echo.length) e.h = this.echo.map(q => [q.id, q.a, r2(q.t), ...v(q.p), r2(q.r), r2(q.b || 0), r2(q.l || 0)]); if (this.wellen.length) e.W = this.wellen.map(w => [...v(w.mitte), r2(w.t)]); return e;
  }
  standLesen(e) {
    e.n.forEach(([l, sp], i) => { const s = this.St[i]; if (l !== s.lage) { if (l === LOSE) s.aufT = this.uhr; if (l === FORT) s.fortT = this.uhr; s.lage = l; } if (sp > s.sprung) s.halsT = this.uhr; s.sprung = sp; }); this.akt = e.a; this.richt = e.i; this.liegt = e.L; this.letzteA = e.A; this.eis.folgen(e.E); this.bogen = e.w || this.bogen; this.von = e.v ? V(...e.v) : this.von; this.ort = e.o ? (e.o[3] > -8 ? { von: V(e.o[0], e.o[1], e.o[2]), b: e.o[3] } : V(e.o[0], e.o[1], e.o[2])) : null;
    const alt = this.schl; this.schl = (e.S || []).map(q => { const a = alt.find(s => s.i === q[0] && s.t <= q[1] + 0.3); return { i: q[0], t: q[1], haupt: !!q[2], p: V(q[3], q[4], q[5]), da: true, bild: a?.bild }; }); const alteE = this.echo; this.echo = (e.h || []).map(q => ({ id: q[0], a: q[1], t: q[2], p: V(q[3], q[4], q[5]), r: q[6], b: q[7], l: q[8], da: true, bild: alteE.find(x => x.id === q[0])?.bild })); this.wellen = (e.W || []).map(q => ({ mitte: V(q[0], q[1], q[2]), t: q[3], getroffen: new Set() })); if (e.x && !this.ende) this.schliessen();
  }
  folgen(dt) { super.folgen(dt); for (const s of this.schl) s.t += dt; for (const s of this.echo) s.t += dt; for (const s of this.wellen) s.t += dt; const h = this.ich?.fuss; if (h) this.zielP = h; }
}
const E1 = V(), E2 = V(), Q1 = new T.Quaternion(), M1 = new T.Matrix4(), ZV = V(0, 0, 1);
