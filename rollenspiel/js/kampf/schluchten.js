// Die trockenen Schluchten (Akt II, Insel 13): eine Verfolgung durch Fels und Höhe, am Ende die Lehrlinge des Wachses im Talkessel.
//   Steinschlag   Oben auf dem Vorsprung stehen Werfer (gruppe werfer). Solange sie leben und niemand bei ihnen ist, fällt in der Klamm alle
//                 paar Sekunden ein Block: ein Kreis am Boden warnt, wer weitergeht, dem passiert nichts.
//   Verfolgung    Der entkommene Maskierte zeigt sich dreimal (flucht). Beim dritten Mal kappt er hinter sich die Hängebrücke (bruecke).
//   Kessel        Vier Wachskessel stehen auf Gestellen, jeder von einer Stütze gehalten. Bricht die Stütze, kippt der Kessel nach vorn:
//                 heißes Wachs trifft alles, was davorsteht, danach brennt die Lache noch eine Weile.
//   Wachsgießer   Der Anführer der letzten Welle (gruppe welle, Glied 0). Sein Wachs ist hart und schluckt fast jeden Treffer. Heißes Wachs
//                 macht ihn für W.weich Sekunden verwundbar; sind alle Kessel leer, gießt niemand mehr nach und er bleibt weich.
//   Schützen      Hat der Held die Grenzritter in der Spalte befreit (feldzug/wadi.js → ritter()), schießen sie beim letzten Kampf mit.
// Eine eigene Ziele-Gruppe (kampf/ziele.js), Ziele sind die Stützen. Rechnen: allein oder Gastgeber; Gäste zeigen den Stand (gb, siehe
// brunnen.js) und schicken Treffer als Aktion. Modelle: modelle/wadi/schluchten_spiel.glb (region2/werkzeug/schlucht_bau.py).
// marker.boss: { art: 'schluchten', datei, titel, mitte, merke, kessel: [{ p, dreh }], werfer, lager, welle (Nummern der Gruppen), masken: [Gruppen],
//   schlag: { weg: [[x, z], …], breit, bis (Höhe) }, flucht: [{ p, r, weg: [[x, y, z], …] }, …], bruecke: [{ p, dreh, lang }, …], schuetzen: [[x, y, z], …] }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.122';
import { R } from '../physik.js?v=n0.122';
import * as toene from './toene_datei.js?v=n0.122';
import { rauschen } from './brunnen.js?v=n0.122';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const r2 = x => +(+x).toFixed(2), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
const ORDNER = new URL('../../../modelle/', import.meta.url).href;

export const W = {
  stuetze: 55, mehrSpieler: 0.5, atem: 3.5, klar: 3,
  schlag: { pause: [1.9, 2.9], warn: 1.25, r: 1.7, schaden: 16, hoch: 17, erst: 1.2 },
  kessel: { kippen: 0.85, vorn: 3.5, r: 3.5, schaden: 120, held: 14, brennt: 5, takt: 0.7, glied: 18, brand: 4 },
  hart: 0.22, weich: 13, wachsSchaden: 45, folge: 9,
  schuss: { pause: 5.2, schaden: 30 },
  lauf: 6.3,
};
const ZUSTAND = ['ruht', 'bruch', 'welle', 'klar', 'fertig'];
const WACHS = '#b9a24a', HEISS = '#ffa04a';
const WORTE = {
  schlag: ['Steine von oben', 'Auf dem Vorsprung steht jemand. Bleib nicht stehen'], bruecke: ['Er kappt die Seile', 'Such einen anderen Weg über die Spalte'],
  welle: ['Der Wachsgießer', 'Sein Wachs ist hart. Lock ihn vor einen Kessel und brich die Stütze'], hart: ['Sein Wachs ist hart', n => n > 1 ? 'Noch ' + n + ' Kessel sind voll. Brich eine Stütze, wenn er davorsteht' : 'Noch ein Kessel ist voll'],
  weich: ['Sein Wachs ist weich', 'Jetzt!'], leer: ['Der letzte Kessel ist leer', 'Sein Wachs wird nicht mehr hart'], kessel: ['Der Kessel kippt', 'Heißes Wachs trifft jeden, der davorsteht'], klar: ['Der Kessel ist still', 'Der Maskierte gibt auf'],
};

export class Schluchten {
  constructor({ szene, welt, gegner, effekte, marker, karte = null, hoehe }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe });
    this.fx = effekte; this.Z = effekte.zeichen; this.M = marker; this.karte = karte; this.mitte = V(...marker.mitte);
    this.netz = null; this.element = () => null; this.spieler = 1;   // setzt start.js
    this.handles = new Map(); this.liste = []; this.alle = []; this.ziel = {};
    this.uhr = 0; this.nr = 0; this.schussNr = 0; this.gruppe = new T.Group(); this.gruppe.name = 'schluchten';
  }

  async laden(loader) {
    const s = werkstoffe((await loader.loadAsync(ORDNER + this.M.datei)).scene, this.M.datei.split('/').pop()); await werkstoffeBereit();
    const kopie = this.kopie = (n, schatten = true) => { const g = new T.Group(); g.add(s.getObjectByName(n).clone(true)); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = schatten; }); return g; };
    const eigen = (g, mats) => g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive ||= new T.Color(); mats.push(o.material); } });
    this.K = this.M.kessel.map((m, i) => {
      const g = new T.Group(), kessel = kopie('kessel'), stuetze = kopie('stuetze'), lache = kopie('lache', false), strom = this.stromBauen(), mats = [], glut = [T.TSL.uniform(0), T.TSL.uniform(0.75)];   // Hitze der Lache und des Kessels
      g.position.set(...m.p); g.rotation.y = m.dreh; kessel.position.set(0, 3.12, -0.6); stuetze.position.set(0, 0, 0.72); lache.position.set(0, 0.03, W.kessel.vorn);
      eigen(stuetze, mats); lache.traverse(o => { if (o.isMesh) o.material = this.wachsStoff(glut[0], true); }); kessel.traverse(o => { if (o.isMesh && /^glut/.test(o.material.name)) o.material = this.wachsStoff(glut[1]); }); g.add(kessel, stuetze, lache, strom); this.gruppe.add(g);
      const p = V(0, 0, 0.5).applyAxisAngle(V(0, 1, 0), m.dreh).add(g.position), vorn = V(Math.sin(m.dreh), 0, Math.cos(m.dreh)), ort = g.position.clone().addScaledVector(vorn, W.kessel.vorn);
      const z = { name: 'stuetze_' + i, gruppe: this, art: 'stuetze', w: { standhaft: true, titel: 'Stütze', xp: 0, boss: true, leben: W.stuetze }, p, rumpf: p.clone().setY(p.y + 1.15), kopf: p.clone().setY(p.y + 1.9), radius: 0.5, tot: false, leuchten: 0, wert: 0, voll: 0 };
      this.ziel[z.name] = z; this.alle.push(z);
      return { i, m, g, kessel, stuetze, lache, strom, mats, glut, vorn, ort, z, c: null, t: -1, taktT: 0 };
    });
    this.kreise = Array.from({ length: 5 }, (_, i) => this.Z?.neu({ art: 'warn', r: i < 4 ? W.schlag.r : W.kessel.r, farbe: i < 4 ? '#c8452a' : HEISS }) || {});
    this.steine = Array.from({ length: 4 }, () => { const b = kopie('brocken'); b.visible = false; this.gruppe.add(b); return b; });
    this.br = (this.M.bruecke || []).map(m => { const g = new T.Group(), a = new T.Group(), k = kopie('bruecke_haelfte'); g.position.set(...m.p); g.rotation.y = m.dreh; k.scale.x = m.lang / 8.05; a.add(k); g.add(a); this.gruppe.add(g); return { g, a, w: 0, v: 0 }; });
    this.maskenAufsetzen(); this.fliehenderBauen(); this.leisteBauen();
    this.szene.add(this.gruppe); this.zuruecksetzen(); return this;
  }
  // Heißes Wachs: eine Haut in dunklem Honig, die in der Hitze aufreißt und darunter glüht. hitze 0 … 1 (TSL); lache: zum Rand hin dicker
  wachsStoff(hitze, lache = false, strahl = false) {
    const { positionWorld, positionLocal, texture, vec2, vec3, float, color, mix, smoothstep, length, transformNormalToView } = T.TSL, N = rauschen(), zeit = this.zeit ||= T.TSL.uniform(0), q = strahl ? vec2(positionWorld.x.add(positionWorld.z).mul(4), positionWorld.y.mul(1.3).add(zeit.mul(2.6))) : lache ? positionWorld.xz : positionLocal.xz;
    const n1 = texture(N, q.mul(0.19).add(vec2(zeit.mul(0.011), zeit.mul(-0.007)))), n2 = texture(N, vec2(q.y, q.x).mul(0.47).add(zeit.mul(0.013))), dick = lache ? smoothstep(0.55, 1.0, length(positionLocal.xz)) : float(0);
    const auf = smoothstep(0.44, 0.70, n1.b.mul(0.62).add(n2.a.mul(0.38)).add(hitze.mul(0.16)).sub(dick.mul(0.34))), m = new T.MeshStandardNodeMaterial({ name: 'wachs_heiss', metalness: 0 });
    m.colorNode = mix(mix(color('#2a1a08'), color('#5e4214'), n2.b), color('#5c2606'), auf.mul(hitze)); m.emissiveNode = mix(color('#8a1e04'), color('#ff6e18'), auf.mul(auf)).mul(auf.mul(0.55).add(0.06)).mul(hitze);
    m.roughnessNode = mix(float(lache ? 0.8 : 0.62), float(lache ? 0.58 : 0.4), hitze); if (lache) m.normalNode = transformNormalToView(vec3(n1.r.add(n2.r).sub(1).mul(0.7), 1.6, n1.g.add(n2.g).sub(1).mul(0.7)).normalize()); return m;
  }
  // Strahl aus dem Ausguss: gebogenes Band, nur sichtbar, solange der Kessel ausläuft
  stromBauen() {
    const P = [], I = [], n = 9, r = 6;
    for (let i = 0; i <= n; i++) { const u = i / n, z = 0.42 + 2.5 * u * (1 - 0.25 * u), y = 2.75 - 2.72 * u * u, b = 0.17 + 0.16 * u; for (let k = 0; k < r; k++) { const a = k / r * Math.PI * 2; P.push(Math.cos(a) * b, y + Math.sin(a) * b * 0.4, z + Math.sin(a) * b * 0.5); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < r; k++) { const a = i * r + k, b = i * r + (k + 1) % r; I.push(a, a + r, b, b, a + r, b + r); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const o = new T.Mesh(g, this.stromStoff ||= this.wachsStoff(T.TSL.uniform(0.9), false, true)); o.visible = false; return o;
  }
  // Masken aus Wachs auf die Gesichter (marker.boss.masken: Gruppen), dem Anführer seine eigene; sein Rock ist mit Wachs übergossen
  maskeAn(held, name) {
    const h = held.halterBauen('Head'); if (!h) return null;
    const m = this.kopie(name, false); h.rotation.set(0, 0, 0); m.position.set(0, 0.062, 0.128); h.add(m); return m;
  }
  maskenAufsetzen() {
    const G = this.gegner.gruppen || [], F = this.fuehrer; this.maskeGlut = [];
    for (const n of this.M.masken || []) for (const g of G[n]?.glieder || []) if (g !== F && !g.maske && g.art !== 'leib') g.maske = this.maskeAn(g.held, 'maske');
    if (!F || F.maske) return;
    F.w = { ...F.w, titel: this.M.titel, leben: this.M.leben ? Math.round(this.M.leben * (F.gr?.staerke?.leben ?? 1)) : F.w.leben, xp: 220 }; F.leben = F.w.leben; F.leiste.querySelector('span').textContent = this.M.titel;
    F.maske = this.maskeAn(F.held, 'maske_giesser'); F.maske?.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive ||= new T.Color(); this.maskeGlut.push(o.material); } });
    F.held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^Kleidung/.test(m.name)) { m.color.setRGB(1.5, 1.24, 0.62); m.roughness = 0.42; } });
  }
  leisteBauen() {
    const d = document.createElement('div'); d.id = 'bossleiste';
    d.innerHTML = `<span>${this.M.titel}</span><b><i class="nach"></i><i class="wert"></i></b><div class="punkte"><u>Kessel ${this.K.map(K => `<q data-t="${K.z.name}"></q>`).join('')}</u></div>`;
    document.body.appendChild(d); this.leiste = d; this.leisteWert = d.querySelector('.wert'); this.leisteNach = d.querySelector('.nach'); this.punkte = [...d.querySelectorAll('q')]; this.anzeige = this.nach = 1;
  }

  zuruecksetzen() {
    Object.assign(this, { zustand: 'ruht', zt: 0, kampf: false, bloecke: [], schlagT: W.schlag.erst, schuesse: [], schussT: 3, weich: 0, hartT: 0, gekappt: false, mitRittern: false, gesehen: 0, lauf: null });
    const mal = this.mal();
    for (const K of this.K) {
      const z = K.z; z.tot = false; z.voll = z.wert = W.stuetze * mal; z.leuchten = 0; K.t = -1; this.kesselStellen(K);
      if (!K.c) { const a = K.m.dreh; K.c = this.welt.createCollider(R.ColliderDesc.cuboid(0.34, 1.15, 0.3).setTranslation(z.p.x, z.p.y + 1.15, z.p.z).setRotation({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })); this.handles.set(K.c.handle, { puppe: z, teil: 'rumpf' }); }
    }
    for (const b of this.br) { b.w = b.v = 0; b.a.rotation.z = 0; }
    if (this.karte) this.karte[this.M.merke] = false;
    this.leiste.classList.remove('an'); this.anzeige = this.nach = 1; this.zieleNachfuehren();
  }

  // ---------- Hilfen ----------
  get gast() { return this.netz?.rolle === 'gast'; }
  get besiegt() { return this.zustand === 'klar' || this.zustand === 'fertig'; }
  get fuehrer() { return this.gegner.gruppen?.[this.M.welle]?.glieder[0] || null; }
  get volle() { return this.K.filter(K => !K.z.tot).length; }
  G(n) { return this.gegner.gruppen?.[n] || null; }
  mal() { return 1 + W.mehrSpieler * Math.max(0, this.spieler - 1); }
  setze(z) { if (this.zustand !== z) { this.zustand = z; this.zt = 0; } }
  melden(w, n) { const [text, unter] = WORTE[w]; this.gegner.meldung = { text, unter: typeof unter === 'function' ? unter(n) : unter }; }
  zieleNachfuehren() { this.liste = this.alle.filter(z => !z.tot); }
  treffen(h, schaden, richtung, schwer = false) { if (!this.gast) this.gegner.beiTreffer?.({ schaden: Math.round(schaden * (0.9 + Math.random() * 0.2)), richtung: richtung.setY(0).normalize(), wucht: schwer ? 0.7 : 0.15, schwer, von: null, ziel: h.id ?? null }); }

  // ---------- Je Schritt (vor welt.step) ----------
  bewegen(dt, ctx) {
    if (!this.K) return;
    this.uhr += dt; this.ich = ctx.fuss; this.H = this.gegner._helden || [{ id: null, fuss: ctx.fuss, tot: ctx.heldTot }];
    if (this.gast) { this.folgen(); this.zt += dt; } else this.rechnen(dt);
    this.schlagBild(dt); this.kesselBild(dt); this.fluchtBild(dt); this.brueckeBild(dt); this.schussBild(); this.zieleNachfuehren(); this.zeichnen(dt);
  }
  rechnen(dt) {
    const lebend = this.H.filter(h => !h.tot), welle = this.G(this.M.welle), lager = this.G(this.M.lager);
    if (this.H.length !== this.spieler) { const alt = this.mal(); this.spieler = this.H.length; const f = this.mal() / alt; for (const K of this.K) { K.z.voll *= f; K.z.wert *= f; } }
    this.zt += dt;
    if (this.zustand === 'ruht' || this.zustand === 'bruch') if (welle?.glieder.some(g => g.aktiv)) { for (const g of welle.glieder) this.gegner.schlafen(g); welle.zustand = 'lauern'; }
    this.schlagRechnen(dt, lebend);
    if (this.zustand === 'ruht') { if (lager?.zustand === 'besiegt') { this.setze('bruch'); this.kampf = true; } }
    else if (this.zustand === 'bruch') { if (this.zt > W.atem) this.welleKommt(welle); }
    else if (this.zustand === 'welle') {
      if (!welle || welle.zustand === 'besiegt') this.klaren();
      else if (welle.zustand === 'lauern') { this.kampf = false; if (lebend.some(h => Math.hypot(h.fuss.x - this.mitte.x, h.fuss.z - this.mitte.z) < 17)) { this.kampf = true; this.gegner.gruppeWecken(welle); } }   // nach einer Niederlage geht es hier weiter
      this.haerten(dt); if (this.kampf && this.mitRittern) this.schussRechnen(dt, welle);
    } else if (this.zustand === 'klar' && this.zt > W.klar) this.setze('fertig');
  }
  erwachen() { const G = this.G(this.M.lager); if (this.zustand === 'ruht' && G) this.gegner.gruppeWecken(G); }
  welleKommt(G) {
    this.setze('welle'); this.kampf = true; this.weich = this.volle ? 0 : 1e9; if (!G) return;
    this.melden('welle'); this.gegner.lauern(G);
    for (const g of G.glieder) this.fx.rauch?.(g.p.clone().setY(g.p.y + 0.4), { n: 9, farbe: '#6a5a32', groesse: 1.1, dauer: 1.3, tempo: 1.4 });
    toene.spiele('erdstoss', { p: this.mitte, pegel: 0.7, tief: 4 }); this.gegner.gruppeWecken(G);
  }
  // Das Wachs des Anführers: hart, solange noch ein Kessel voll ist und ihn kein heißes Wachs getroffen hat
  haerten(dt) {
    const F = this.fuehrer; if (!F || F.tot) return; const war = this.weich > 0;
    if (this.weich < 1e8) this.weich = Math.max(0, this.weich - dt); if (!this.volle && this.weich < 1e8) this.weich = 1e9;
    F.schutz = this.weich > 0 ? 1.15 : W.hart;
    if (war && !(this.weich > 0)) { toene.spiele('einschlag_stein', { p: F.p, pegel: 0.6, tief: 3 }); this.fx.ring?.(F.p.clone().setY(F.p.y + 0.04), WACHS, 1.6, 0.4); }
    if (this.lebenAlt > F.leben + 0.5 && !(this.weich > 0)) { this.fx.splitter?.(F.rumpf, { n: 6, farbe: WACHS, tempo: 3, dauer: 0.6, groesse: 0.05 }); if (this.uhr > this.hartT) { this.hartT = this.uhr + W.folge; this.melden('hart', this.volle); } }
    this.lebenAlt = F.leben;
  }
  klaren() {
    if (this.besiegt) return; this.setze('klar'); this.kampf = false; this.weich = 0;
    if (this.karte) this.karte[this.M.merke] = true; if (!this.gast) this.melden('klar');
  }

  // ---------- Steinschlag ----------
  inKlamm(p) {
    const S = this.M.schlag; if (!S || p.y > S.bis) return false;
    for (let i = 0; i < S.weg.length - 1; i++) { const [ax, az] = S.weg[i], [bx, bz] = S.weg[i + 1], dx = bx - ax, dz = bz - az, t = klemm(((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(p.x - ax - dx * t, p.z - az - dz * t) < S.breit) return true; }
    return false;
  }
  schlagRechnen(dt, lebend) {
    const G = this.G(this.M.werfer); if (!G || G.zustand !== 'lauern') return;   // greift jemand die Werfer an, haben sie die Hände voll
    const H = lebend.filter(h => this.inKlamm(h.fuss)); if (!H.length) { this.schlagT = Math.max(this.schlagT, W.schlag.erst); return; }
    if ((this.schlagT -= dt) > 0 || this.bloecke.length >= 4) return;
    const A = W.schlag; this.schlagT = (A.pause[0] + Math.random() * (A.pause[1] - A.pause[0])) / Math.sqrt(H.length);
    const h = H[Math.floor(Math.random() * H.length)], v = this.gegner.heldV?.(h.id) || V(), x = h.fuss.x + v.x * 0.75 + (Math.random() - 0.5), z = h.fuss.z + v.z * 0.75 + (Math.random() - 0.5);
    this.werfen(++this.nr, V(x, this.hoehe(x, z) + 0.03, z)); if (!this.schlagGesagt) { this.schlagGesagt = true; this.melden('schlag'); }
  }
  werfen(nr, p) { this.bloecke.push({ nr, p, t: 0, dreh: nr * 1.7 }); toene.spiele('schritt_stein', { p: V(p.x, p.y + 6, p.z), pegel: 1.2, tief: 6 }); this.fx.rauch?.(V(p.x, p.y + 9, p.z), { n: 4, farbe: '#a8825a', groesse: 0.8, dauer: 1.2, tempo: 0.6 }); }
  schlagBild(dt) {
    const A = W.schlag;
    for (const B of this.bloecke) {
      B.t += dt; if (B.t < A.warn || B.da) continue; B.da = true;
      const p = B.p; this.fx.splitter?.(p.clone().setY(p.y + 0.3), { n: 22, farbe: '#a8744a', tempo: 5, richtung: V(0, 1, 0), dauer: 0.9, groesse: 0.12 }); this.fx.rauch?.(p.clone().setY(p.y + 0.4), { n: 9, farbe: '#b08a60', groesse: 1.3, dauer: 1.6, tempo: 1.6 });
      toene.spiele('einschlag_stein', { p, pegel: 1.2, tief: 5 }); if (this.ich && this.ich.distanceTo(p) < 9) this.fx.wucht?.({ wackeln: 9 });
      if (!this.gast) for (const h of this.H) { const dx = h.fuss.x - p.x, dz = h.fuss.z - p.z; if (!h.tot && dx * dx + dz * dz < A.r * A.r && Math.abs(h.fuss.y - p.y) < 2) this.treffen(h, A.schaden, V(dx || 0.01, 0, dz), true); }
    }
    this.bloecke = this.bloecke.filter(B => B.t < A.warn + 0.1);
  }

  // ---------- Kessel ----------
  schaden(z, n, info = {}) { return this.gast ? this.gastAktion('schaden', z, [n, info]) : this.schadenRechnen(z, n, info); }
  stoss(z, r, wucht, leuchten = 1) { z.leuchten = Math.max(z.leuchten, leuchten * 0.6); }
  zug() {} schub() {} hoch() {} nass() {} betaeuben() {} halten() {} versenken() {} langsam() {}
  gastAktion(m, z, args) {
    const N = this.netz, packen = N?.packen; if (!N || !packen || z.tot) return null;
    N.aktionen.push({ gb: 1, m, z: z.name, l: packen(args), e: this.element() }); z.leuchten = 1; z.wert = Math.max(1, z.wert - args[0]); return { xp: 0 };   // Vorhersage bis zum Stand
  }
  aktion(a) { if (a.m === 'ritter') { this.mitRittern = true; return; } const z = this.ziel[a.z]; if (z && a.m === 'schaden') { const [n, info] = this.netz.auspacken(a.l); this.schadenRechnen(z, n, info || {}); } }
  schadenRechnen(z, n, info) {
    if (z.tot || !(n > 0)) return null; z.leuchten = Math.max(z.leuchten, info.leuchten ?? 1); z.wert -= n;
    this.fx.splitter?.(z.rumpf, { n: 5, farbe: '#6d5138', tempo: 2.6, dauer: 0.6, groesse: 0.05, stoff: 'holz' }); if (z.wert > 0) return { xp: 0 };
    const K = this.K[+z.name.slice(8)]; this.kippen(K); const G = this.G(this.M.lager); if (G && this.zustand === 'ruht') this.gegner.gruppeWecken(G); return { xp: 25 };
  }
  kippen(K, t = 0) {
    if (K.z.tot) return; K.z.tot = true; K.z.wert = 0; K.t = t; K.taktT = 0; K.getroffen = false;
    if (K.c) { this.handles.delete(K.c.handle); this.welt.removeCollider(K.c, false); K.c = null; }
    if (t > W.kessel.kippen + W.kessel.brennt) return;
    this.fx.splitter?.(K.z.rumpf, { n: 20, farbe: '#6d5138', tempo: 4.5, dauer: 0.9, groesse: 0.09, stoff: 'holz' }); toene.spiele('einschlag_holz', { p: K.z.rumpf, pegel: 1.3, tief: 4 });
    if (!this.kesselGesagt && this.zustand === 'ruht' && !this.gast) this.melden('kessel'); this.kesselGesagt = true;
  }
  // Lage aus der Zeit seit dem Bruch: kippen, auslaufen, glühen, hart werden
  kesselStellen(K) {
    const A = W.kessel, t = K.t, an = t >= 0; K.stuetze.visible = !an; K.kessel.rotation.x = an ? 1.9 * glatt((t - 0.1) / (A.kippen + 0.25)) - 0.35 * glatt((t - 2.6) / 1.2) : 0;
    K.glut[1].value = an ? 0.75 * klemm(1 - (t - 2) / 4, 0.12, 1) : 0.75;
    const lauf = klemm((t - A.kippen * 0.72) / 1.1, 0, 1); K.strom.visible = an && t > A.kippen * 0.55 && t < 2.5; K.lache.visible = an && lauf > 0; if (!K.lache.visible) return;
    K.lache.scale.set(A.r * (0.3 + 0.7 * glatt(lauf)), 1.6, A.r * (0.3 + 0.7 * glatt(lauf))); const h = klemm(1 - (t - A.kippen - A.brennt * 0.55) / (A.brennt * 0.7), 0, 1); K.glut[0].value = h;
  }
  kesselBild(dt) {
    const A = W.kessel;
    for (const K of this.K) {
      if (K.t < 0 || K.t > A.kippen + A.brennt * 2.2) continue; K.t += dt; this.kesselStellen(K); const u = K.t - A.kippen;
      if (u > 0 && u < A.brennt && (K.rauchT = (K.rauchT ?? 0) - dt) <= 0) { K.rauchT = 0.35; const a = Math.random() * 6.28, r = Math.random() * A.r * 0.8, p = V(K.ort.x + Math.cos(a) * r, K.ort.y + 0.2, K.ort.z + Math.sin(a) * r); this.fx.rauch?.(p, { n: 2, farbe: '#8a7a4a', groesse: 0.9, dauer: 1.4, tempo: 0.7 }); this.fx.funken?.(p, HEISS, 3, 1.6, 0.6); }
      if (u > 0 && !K.getroffen) {
        K.getroffen = true; const p = K.ort.clone().setY(K.ort.y + 0.3); this.fx.splitter?.(p, { n: 46, farbe: '#d99a3a', tempo: 5, richtung: V(0, 1, 0), dauer: 0.9, groesse: 0.09, stoff: 'wasser' }); this.fx.funken?.(p, HEISS, 26, 5, 0.8);
        this.fx.wucht?.({ wackeln: this.ich?.distanceTo(p) < 14 ? 12 : 4 }); toene.spiele('wasser_explosion', { p, pegel: 1.1, tief: 5 }); if (!this.gast) this.guss(K, true);
      } else if (u > 0 && u < A.brennt && (K.taktT -= dt) <= 0) { K.taktT = A.takt; if (!this.gast) this.guss(K, false); }
    }
  }
  guss(K, erst) {
    const A = W.kessel, drin = p => Math.hypot(p.x - K.ort.x, p.z - K.ort.z) < A.r && Math.abs(p.y - K.ort.y) < 1.8, F = this.fuehrer;
    for (const g of this.gegner.liste) {
      if (g.tot || !g.aktiv || g.zustand === 'lauern' && !erst || !drin(g.p)) continue; const weg = V(g.p.x - K.g.position.x, 0, g.p.z - K.g.position.z).normalize();
      if (g === F) { const war = this.weich > 0; if (this.weich < 1e8) this.weich = W.weich; F.schutz = 1; if (erst) this.gegner.schaden(g, W.wachsSchaden, { richtung: weg, wucht: 1.2, reaktion: 'schwer', leuchten: 1 }); this.lebenAlt = F.leben; if (!war && !g.tot) this.melden(this.volle ? 'weich' : 'leer'); }
      else this.gegner.schaden(g, erst ? A.schaden : A.glied, { richtung: weg, wucht: erst ? 1 : 0.3, reaktion: erst ? 'um' : 'keine', leuchten: 1 });
    }
    for (const h of this.H) if (!h.tot && drin(h.fuss)) this.treffen(h, erst ? A.held : A.brand, V(h.fuss.x - K.g.position.x || 0.01, 0, h.fuss.z - K.g.position.z), erst);
  }

  // ---------- Der Maskierte flieht ----------
  fliehenderBauen() {
    const v = this.gegner.vorlagen?.krieger; if (!v || !this.M.flucht?.length) return; const h = this.fl = v.klon({}); h.gangSetzen({ stand: 'Idle', gehen: 'Walk', laufen: 'Run' }); h.stufenMass = 0.8; h.tuchBis = 0;
    h.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^Kleidung/.test(m.name)) m.color.setRGB(0.95, 0.72, 0.55); }); this.maskeAn(h, 'maske'); h.huelle.visible = false; this.szene.add(h.huelle);
  }
  fluchtBild(dt) {
    const F = this.M.flucht || [], L = this.lauf;
    if (!L) {
      if (this.besiegt || this.gekappt || this.zustand !== 'ruht') return;
      for (let i = F.length - 1; i >= this.gesehen; i--) { const f = F[i], alle = i === F.length - 1 && !this.gast ? this.H.map(h => h.fuss) : [this.ich]; if (alle.some(p => p && Math.hypot(p.x - f.p[0], p.z - f.p[2]) < f.r && Math.abs(p.y - f.p[1]) < 3)) { this.losLaufen(i); return; } }
      return;
    }
    L.t += dt; const P = L.weg; let s = L.t * W.lauf, i = 0; while (i < P.length - 2 && s > P[i + 1].s) i++;
    const a = P[i], b = P[i + 1], u = klemm((s - a.s) / (b.s - a.s || 1), 0, 1), steigt = b.p.y - a.p.y > 0.8, h = this.fl;
    if (h) { h.huelle.position.lerpVectors(a.p, b.p, u); if (steigt) h.huelle.position.y += Math.sin(u * Math.PI) * 0.7; const w = Math.atan2(b.p.x - a.p.x, b.p.z - a.p.z), d = w - h.huelle.rotation.y; h.huelle.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 9); h.bild(dt, { tempo: L.halt ? 0 : W.lauf, amBoden: true, steigt: false }); }
    if (L.i === F.length - 1 && !L.gekappt && s > L.kapp) {   // drüben: stehen bleiben, die Seile kappen, dann weiter
      if (!L.halt) { L.halt = 0.01; L.t -= dt; h?.spiele('Feind_Hieb', { voll: true, ein: 0.08, aus: 0.2, tempo: 1.1 }); } else { L.halt += dt; L.t -= dt; }
      if (L.halt > 0.75) { L.gekappt = true; L.halt = 0; if (!this.gast) { this.kappen(); this.melden('bruecke'); } }
    }
    if (s >= P[P.length - 1].s) { this.lauf = null; if (h) h.huelle.visible = false; }
  }
  losLaufen(i) {
    const f = this.M.flucht[i]; this.gesehen = i + 1; let s = 0; const P = f.weg.map(q => V(...q)), weg = P.map((p, k) => ({ p, s: k ? (s += p.distanceTo(P[k - 1])) : 0 }));
    this.lauf = { i, t: 0, weg, kapp: f.kapp != null ? weg[f.kapp].s : Infinity, halt: 0 }; if (this.fl) { const h = this.fl.huelle; h.position.copy(P[0]); h.rotation.y = Math.atan2(P[1].x - P[0].x, P[1].z - P[0].z); h.visible = true; }
    toene.spiele('schritt_stein', { p: P[0], pegel: 1.3, tief: 5 });
  }
  kappen(leise = false) {
    if (this.gekappt) return; this.gekappt = true; if (leise) { this.gesehen = 9; for (const b of this.br) { b.w = -1.5; b.a.rotation.z = b.w; } return; }
    this.br.forEach((b, i) => { b.v = -0.35 - 0.2 * i; const p = b.g.position.clone(); this.fx.splitter?.(p, { n: 14, farbe: '#8a6a44', tempo: 3, dauer: 0.9, groesse: 0.07, stoff: 'holz' }); }); toene.spiele('einschlag_holz', { p: this.br[0]?.g.position || this.mitte, pegel: 1.3, tief: 6 });
  }
  brueckeBild(dt) {
    if (!this.gekappt) return;
    for (const b of this.br) { if (b.w === -1.5 && !b.v) continue; b.v += (-2.6 * Math.cos(b.w) - b.v * (b.w < -1.2 ? 2.2 : 0.1)) * dt; b.w += b.v * dt; if (b.w < -1.55) { if (b.v < -0.6 && !b.schlug) { b.schlug = true; const p = b.g.position.clone(); p.y -= 4; toene.spiele('einschlag_holz', { p, pegel: 1.2, tief: 6 }); this.fx.rauch?.(p, { n: 8, farbe: '#b08a60', groesse: 1.4, dauer: 1.8, tempo: 1 }); } b.w = -1.55; b.v = Math.abs(b.v) * 0.22; if (b.v < 0.12) { b.w = -1.5; b.v = 0; } } b.a.rotation.z = b.w; }
  }

  // ---------- Schützen der Grenzritter ----------
  ritter() { if (this.mitRittern) return; if (this.gast) this.netz?.aktionen?.push({ gb: 1, m: 'ritter' }); else this.mitRittern = true; }
  schussRechnen(dt, G) {
    if ((this.schussT -= dt) > 0 || !this.M.schuetzen?.length) return; this.schussT = W.schuss.pause * (0.8 + Math.random() * 0.4);
    const L = G.glieder.filter(g => g.aktiv && !g.tot), wahl = f => { const q = L.filter(f); return q[Math.floor(Math.random() * q.length)]; }; if (!L.length) return;
    const g = wahl(g => g.w.fern && g.p.y > this.mitte.y + 2) || (Math.random() < 0.7 && wahl(g => g !== this.fuehrer)) || L[0], n = this.schussNr % this.M.schuetzen.length, von = V(...this.M.schuetzen[n]), nach = g.rumpf.clone();   // zuerst, wer oben auf dem Sims steht
    this.schiessen(++this.schussNr, n, nach); this.gegner.schaden(g, W.schuss.schaden, { richtung: nach.clone().sub(von).setY(0).normalize(), wucht: 0.6, leuchten: 1 });
  }
  schiessen(nr, n, nach) {
    const von = V(...this.M.schuetzen[n]); von.y += 1.45; this.schuesse.push({ nr, n, nach, t: this.uhr }); const r = nach.clone().sub(von).normalize(); von.addScaledVector(r, 0.9);
    this.fx.leuchtspur?.(von, nach); this.fx.rauch?.(von, { n: 5, farbe: '#b9b4a8', groesse: 0.8, dauer: 1.6, tempo: 1.2, richtung: r }); this.fx.funken?.(von, '#ffd08a', 10, 7, 0.2); toene.spiele('schuss_muskete', { p: von, pegel: 0.9, tief: 6 });
  }
  schussBild() { if (this.schuesse.length) this.schuesse = this.schuesse.filter(s => this.uhr - s.t < 1); }

  // ---------- Endzustand (Wiederkommen, später Gast), Stand und Übernahme beim Gast ----------
  endzustand() {
    this.setze('fertig'); this.zt = 99; this.kampf = false; this.bloecke = []; this.lauf = null; if (this.fl) this.fl.huelle.visible = false; this.kappen(true);
    for (const K of this.K) { this.kippen(K, 99); K.t = 99; this.kesselStellen(K); }
    if (!this.gast) for (const n of [this.M.werfer, this.M.lager, this.M.welle, ...(this.M.fort || [])]) { const G = this.G(n); if (G) { for (const g of G.glieder) this.gegner.schlafen(g); G.zustand = 'besiegt'; } }
    if (this.karte) this.karte[this.M.merke] = true; this.leiste.classList.remove('an'); this.zieleNachfuehren();
  }
  stand() {
    return { s: ZUSTAND.indexOf(this.zustand), t: r2(this.zt), k: this.kampf ? 1 : 0, v: Math.round(this.mal() * 100), l: this.K.map(K => (K.z.tot ? -r2(Math.max(0.01, K.t)) : Math.max(1, Math.round(K.z.wert)))), w: r2(Math.min(999, this.weich)), b: this.gekappt ? 1 : 0, r: this.mitRittern ? 1 : 0,
      q: this.bloecke.filter(B => !B.da).map(B => [B.nr, r2(B.p.x), r2(B.p.y), r2(B.p.z), r2(B.t)]), f: this.schuesse.map(s => [s.nr, s.n, r2(s.nach.x), r2(s.nach.y), r2(s.nach.z)]) };
  }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); }
  folgen() {
    const e = this.letzterStand; if (!e || e._neu === this.standZeit) return; e._neu = this.standZeit; if (e.r) this.mitRittern = true; const s = ZUSTAND[e.s] || 'ruht';
    if (s === 'fertig' && this.zustand !== 'fertig' && !this.gekappt) { this.endzustand(); return; }
    if ((this.zustand === 'fertig' && s !== 'fertig' && s !== 'klar') || this.K.some((K, i) => K.z.tot && e.l[i] > 0)) { const n = this.nr, m = this.schussNr; this.zuruecksetzen(); this.nr = n; this.schussNr = m; }   // der Gast war weiter: es gilt der Stand des Gastgebers
    this.K.forEach((K, i) => { K.z.voll = W.stuetze * e.v / 100; if (e.l[i] < 0) { if (!K.z.tot) this.kippen(K, -e.l[i]); } else K.z.wert = e.l[i]; });
    if (s === 'klar') this.klaren(); this.zustand = s; this.zt = e.t; this.kampf = !!e.k; this.weich = e.w; const F = this.fuehrer; if (F) F.schutz = e.w > 0 ? 1.15 : W.hart;
    if (e.b && !this.gekappt) this.kappen(this.uhr < 4);
    for (const [nr, x, y, z, t] of e.q || []) if (nr > this.nr) { this.nr = nr; this.werfen(nr, V(x, y, z)); this.bloecke[this.bloecke.length - 1].t = t; }
    for (const [nr, n, x, y, z] of e.f || []) if (nr > this.schussNr) { this.schussNr = nr; this.schiessen(nr, n, V(x, y, z)); }
  }

  // ---------- Bild ----------
  zeichnen(dt) {
    const A = W.schlag; if (this.zeit) this.zeit.value = this.uhr;
    for (let i = 0; i < 4; i++) { const B = this.bloecke[i], k = this.kreise[i], s = this.steine[i]; k.an = !!B && !B.da; s.visible = k.an && B.t > A.warn - 0.75; if (!k.an) continue; k.p.copy(B.p); k.u = klemm(B.t / A.warn, 0, 1); k.kraft = 1; if (s.visible) { const u = (B.t - A.warn + 0.75) / 0.75; s.position.set(B.p.x, B.p.y + 0.4 + A.hoch * (1 - u * u), B.p.z); s.rotation.set(B.dreh + u * 3, B.dreh, u * 2); } }
    const K = this.K.find(K => K.t >= 0 && K.t < W.kessel.kippen), k = this.kreise[4]; k.an = !!K; if (K) { k.p.copy(K.ort).setY(K.ort.y + 0.03); k.u = K.t / W.kessel.kippen; k.kraft = 1; }
    for (const K of this.K) { const z = K.z; if (z.tot) continue; z.leuchten = Math.max(0, z.leuchten - dt * 4); const l = z.leuchten ** 2 * 0.5; for (const m of K.mats) m.emissive.setRGB(l, l * 0.8, l * 0.5); }
    const F = this.fuehrer, an = this.zustand === 'welle' && this.kampf && !!F?.aktiv; if (an !== this.leiste.classList.contains('an')) this.leiste.classList.toggle('an', an); if (!an) return;
    const w = this.weich > 0 ? Math.min(1, this.weich / 2.5) : 0; for (const m of this.maskeGlut) m.emissive.setRGB(0.9 * w, 0.3 * w, 0.04 * w);
    if (w > 0 && !F.tot && (this.tropfT = (this.tropfT ?? 0) - dt) <= 0) { this.tropfT = 0.22; this.fx.funken?.(F.rumpf.clone().add(V((Math.random() - 0.5) * 0.5, 0.3, (Math.random() - 0.5) * 0.5)), HEISS, 2, 0.8, 0.7); }
    this.anzeige += (klemm(F.leben / F.w.leben, 0, 1) - this.anzeige) * Math.min(1, dt * 12); this.nach = this.nach > this.anzeige ? Math.max(this.anzeige, this.nach - dt * 0.25) : this.anzeige;
    this.leisteWert.style.transform = `scaleX(${this.anzeige.toFixed(4)})`; this.leisteNach.style.transform = `scaleX(${this.nach.toFixed(4)})`; this.leisteWert.style.background = w > 0 ? '#d9822e' : '';
    this.K.forEach((K, i) => { const n = K.z.tot ? 'weg' : K.z.wert < K.z.voll * 0.5 ? 'halb' : ''; if (this.punkte[i].className !== n) this.punkte[i].className = n; });
  }
}
