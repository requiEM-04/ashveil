// Das Gefäß (Akt I, Insel 7 Apsis): der Zirkelmeister, in den der Dämon aus dem Tor gefahren ist. Totos Lore gibt dem Dämon kein
// Aussehen, aber einen Weg: Dämonen brauchen einen vorbereiteten Leib (Höllengefäß). Darum kämpft man gegen den Meister selbst,
// ausgebrannt von innen: glühende Augen, Risse bis ins Gesicht, ein Siegel über dem Herzen, drei Blutfläschchen an der Armschiene.
// Teil der Apsis (kampf/apsis.js): die Apsis ist die Ziele-Gruppe, das Gefäß bringt seine Ziele, Collider und den Ablauf mit.
//   gf_leib       Körper ×0,75 (Kopf zählt als Kopftreffer)
//   gf_herz       Siegel über dem Herzen ×1,6, taumelt er ×2,5 (dann auch im Nahkampf erreichbar)
//   gf_flasche_*  je 45: bricht eine, taumelt er und verliert Blut (100), höchstens alle 3,5 s; ohne Blut keine Glutsäulen mehr
// Angriffe (eigene Clips mit dem schweren Stab, gefaess_clips.glb; fehlen sie, die Gesten des Magiers; jeder Angriff warnt am Boden):
//   Stoß nah (Kreis vor ihm), Peitsche (Glutlinie zum Ziel), Glutsäulen (Kreise unter den Helden, Blut nötig),
//   Bodenschlag (Ring läuft über den Boden: springen). Ab der Hälfte stößt das Tor wieder Glut, er wird schneller.
// Pfeiler fällt auf ihn: 220 und Taumeln, Pulverfass: 90. Stirbt er, reißt der Dämon sich ins Tor zurück und die übrigen Pfeiler brechen
// (Einsturz wie bisher). Liegen alle Pfeiler vorher, verschüttet das Gewölbe das Tor und das Gefäß fällt mit.
// Modelle: modelle/figuren56/gefaess.glb (Netze auf einem Klon des Helden, Skelett und Clips bleiben), fehlt sie: modelle/gegner/gefaess.glb;
// Stab: modelle/gegner/gefaess_stab.glb.
// Rechnen: allein oder Gastgeber; Gäste folgen dem Stand (Apsis.stand().g) und zeichnen die Angriffe selbst.
import * as T from 'drei';
import { R, GRUPPE_GEGNER } from '../physik.js?v=n0.132';
import { Held } from '../held.js?v=n0.132';
import { FallWaffe } from './fallwaffe.js?v=n0.132';
import * as toene from './toene_datei.js?v=n0.132';
import { trefferGlut } from './verkohlen.js?v=n0.132';
import { lebenEinmal } from './teiltreffer.js?v=n0.132';
import { figurAnziehen } from '../figuren56.js?v=n0.132';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const r2 = x => +(+x).toFixed(2);
const wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
const ORDNER = new URL('../../../modelle/gegner/', import.meta.url).href, CLIPS = new URL('../../../modelle/clips/gefaess_clips.glb', import.meta.url).href;
// Stab: Richtung zur Glut und Enden im Maß der Datei. Er liegt wie ein Griff in der Faust, 0,22 m durchgeschoben. Der neue (gefaess_stab56.glb)
// steht in der Datei aufrecht; fehlt er, der alte (gefaess_stab.glb, liegt dort schräg)
const STAB56 = { datei: 'gefaess_stab56.glb', achse: V(0, 1, 0), griff: -0.22, enden: { a: V(0, -0.955, 0), b: V(0, 1.376, 0), flach: null } };
const STAB_ALT = { achse: V(0.7924, -0.7706, 0.8194).normalize(), griff: -0.22, enden: { a: V(-0.551, 0.536, -0.569), b: V(0.7924, -0.7706, 0.8194), flach: null } };

export const GW = {
  titel: 'Das Gefäß', leben: 2300, mehrSpieler: 0.6, xp: 600, groesse: 1.3,
  leib: 0.75, herz: 1.6, herzOffen: 2.5, gift: 0.9, feuerFlasche: 1.5,
  kugel: 1.35, zauber: 1.55,                                      // Fernkampf trifft selten das offene Herz, dafür schlägt er härter durch (Kugeln wie beim Glockenleib)
  flasche: 45, flascheSchaden: 100, flaschePause: 3.5,           // je Taumeln bricht nur ein Fläschchen, sonst nahm ein Flächenzauber alle drei auf einmal
  pfeiler: 440, fass: 110,
  gehen: 1.8, gehen2: 2.5, drehen: 3.2, atem: 1.9,
  // Clip, Kontakt-Bild (30/s), Tempo bis zum Kontakt, danach; alt: dieselben Angaben für die Ersatz-Clips (gleich lange Vorwarnung)
  stoss: { clip: 'Gefaess_Stoss', kontakt: 31, tempo: 1, nach: 1, alt: { clip: 'Geste_Stoss', kontakt: 19, tempo: 0.62, nach: 1.0 }, weite: 3.2, vor: 1.7, r: 2.3, schaden: 22, wucht: 2.4, pause: 2.6 },
  peitsche: { clip: 'Gefaess_Peitsche', kontakt: 27, tempo: 1, nach: 1, alt: { clip: 'Geste_Peitsche', kontakt: 15, tempo: 0.55, nach: 0.9 }, min: 5, weite: 11, breite: 0.95, schaden: 18, wucht: 1.6, pause: 4.2 },
  saeulen: { clip: 'Gefaess_Saeulen', kontakt: 33, tempo: 1, nach: 1, alt: { clip: 'Geste_Erdblock', kontakt: 19, tempo: 0.58, nach: 0.9 }, min: 4.5, schaden: 19, pause: 7.5, erst: 5 },
  schlag: { clip: 'Gefaess_Schlag', kontakt: 33, tempo: 1, nach: 1, alt: { clip: 'Geste_Bodenschlag', kontakt: 23, tempo: 0.7, nach: 0.85 }, warnR: 2.4, von: 1.4, tempoRing: 9, bis: 15, breite: 1.0, schaden: 18, wucht: 2.2, pause: 10, erst: 7 },
  taumeln: { clip: 'Gefaess_Taumeln', tempo: 1, alt: { clip: 'Treffer_Schwer_Vorn', tempo: 0.5 }, dauer: 2.8, pause: 7 },
  erwachen: { clip: 'Gefaess_Erwachen', tempo: 1, ruck: 70, alt: { clip: 'Zauber_Ulti', tempo: 1.25, ruck: 88 } },
  phase: { clip: 'Gefaess_Erwachen', tempo: 1.03, ruck: 70, alt: { clip: 'Zauber_Ulti', tempo: 1.3, ruck: 88 }, r: 5.5, schaden: 15, wucht: 2.6 },
  tod: { clip: 'Gefaess_Tod', ton: 2.2, alt: { clip: 'Tod_Vorwaerts', ton: 1.2 }, pfeiler: 1.3, abstand: 0.8 },
};
// Figur 5.6: Farbe und Stärke der Leuchtbilder (Risse und Siegel der Haut sind schon farbig), Hilfsknoten an den Knochen
const GLUT56 = { Haut56: { farbe: [1, 1, 1], st: 1.7 }, auge56: { farbe: [1, 0.30, 0.07], st: 4 }, blut56: { farbe: [1, 0.07, 0.05], st: 2.4 }, glut56: { farbe: [1, 1, 1], st: 1.7 } };
const KNOTEN56 = { gf_herz: ['Chest', [0, -0.018, 0.10]], gf_mund: ['Head', [0, 0.003, 0.155]], gf_augen: ['Head', [0, 0.088, 0.15]] };
const ZUSTAND = ['ruht', 'erwacht', 'gehen', 'stoss', 'peitsche', 'saeulen', 'schlag', 'taumeln', 'phase', 'tot'];
const ANGRIFF = ['stoss', 'peitsche', 'saeulen', 'schlag'];

export class Gefaess {
  constructor(apsis) {
    this.A = apsis;
    this.M = apsis.M.daemon;
    this.start = V(...this.M.p);
    this.startBlick = this.M.blick ?? -Math.PI / 2;      // zum Chor (Westen)
    this.p = this.start.clone(); this.pAlt = this.p.clone(); this.blick = this.startBlick;
    this.uhr = 0; this.gruppen = {}; this.zt = 0; this.zustand = 'ruht';
    this.spieler = 1;
    this.W = GW;
    this.feld = apsis.weckFeld;                           // er geht nur im Chor (das Seitenschiff erreicht er mit Peitsche und Säulen)
  }

  async laden(loader) {
    const A = this.A, v = A.gegner.vorlage;
    let h = v.klon();
    const [neu56, st, cl] = await Promise.all([figurAnziehen(loader, h, 'gefaess', 1, w => Math.min(w, 1024)), this.M.stab ? loader.loadAsync(ORDNER + STAB56.datei).catch(() => { this.stabMass = STAB_ALT; return loader.loadAsync(ORDNER + this.M.stab).catch(() => null); }) : null, loader.loadAsync(CLIPS).catch(() => null)]);
    const clips = new Map([...v.clips, ...(cl?.animations || []).map(c => [c.name, c])]);
    if (neu56) { h.clips = clips; this.knoten56(h); }
    else h = new Held().aufbauen((await loader.loadAsync(ORDNER + this.M.modell)).scene, clips, v.skala);
    this.held = h;
    const neu = this.neu = h.hat('Gefaess_Stoss');
    if (!neu) for (const G of Object.values(GW)) if (G?.alt) Object.assign(G, G.alt);
    h._fp = v._fp; h._dt = v._dt;
    h.gangSetzen(neu ? { stand: 'Gefaess_Stand', gehen: 'Gefaess_Gang', laufen: 'Run' } : { stand: 'Idle', gehen: 'Walk', laufen: 'Run' });
    // Stab an die linke Hand (wie der Zirkelmeister): erst anhängen, dann die Hülle vergrößern, so wächst der Stab mit
    const STAB = this.stabMass ||= STAB56;
    if (st) { const s = st.scene; s.scale.setScalar(v.skala); if (neu) { s.quaternion.setFromUnitVectors(STAB.achse, V(0, 0, 1)); s.position.set(0, 0, STAB.griff); } h.waffeAn('stab', s, 'L'); h.waffeZeigen(['stab']); this.stabGlut = s.getObjectByName('gf_stab_glut_ort') || s; }
    h.huelle.scale.setScalar(GW.groesse);
    A.szene.add(h.huelle);
    // Materialien: Haut (Risse und Siegel leuchten aus der Karte), Augen, Blut in den Fläschchen; Kleidung leuchtet bei Treffern auf
    this.teint = []; this.augen = []; this.huelle = []; this.saum = [];
    h.innen.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      for (const m of [].concat(o.material)) {
        const n = m.name || '', g = GLUT56[n];
        if (g) { m.emissive.setRGB(...g.farbe); m.emissiveIntensity = g.st; if (n === 'auge56') m.color.set('#140406'); }
        if (/teint|^Haut56/.test(n)) { if (!this.teint.includes(m)) this.teint.push(m); }
        else if (/^(auge|pupille|knochen)/.test(n)) { if (!this.augen.includes(m)) this.augen.push(m); }
        else if (n === 'glut56') { if (!this.saum.includes(m)) this.saum.push(m); }
        else if (!/blut|glas|glut/.test(n) && !this.huelle.includes(m)) { m.emissive ||= new T.Color(); this.huelle.push(trefferGlut(m)); }
      }
    });
    this.teintSt = this.teint.map(m => m.emissiveIntensity ?? 1);
    this.augenSt = this.augen.map(m => m.emissiveIntensity ?? 1);
    // Knoten: Herz (Brust), Fläschchen (rechter Unterarm), Mund und Augen (Rauch)
    const N = n => h.innen.getObjectByName(n);
    this.N = { herz: N('gf_herz'), mund: N('gf_mund'), augen: N('gf_augen'), hals: N('Neck'), kopf: N('Head'), huefte: N('Hips'), fuss_l: N('FootL'), fuss_r: N('FootR') };
    this.fl = [0, 1, 2].map(k => {
      const teile = [N('gf_fl_glas_' + k), N('gf_fl_blut_' + k)].filter(Boolean);
      // eigenes Blut-Material je Fläschchen (Treffer lassen nur dieses aufleuchten)
      const mats = [];
      for (const o of teile) if (o.isMesh && /blut/.test(o.material.name)) { o.material = o.material.clone(); mats.push({ m: o.material, st: o.material.emissiveIntensity ?? 1 }); }
      return { k, ort: N('gf_flasche_' + k) || teile[0], teile, mats };
    });
    // Leuchtpunkte: zeigen, wo man treffen soll (Herz, Fläschchen) und wo die Glut sitzt (Stab)
    const tex = A.effekte.kern || A.effekte.glanz;
    const punkt = (eltern, farbe, gr) => {
      if (!eltern) return null;
      const s = new T.Sprite(new T.SpriteMaterial({ map: tex, color: farbe, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false }));
      s.renderOrder = 6; s.userData.gr = gr;
      eltern.add(s); return s;
    };
    this.herzPunkt = punkt(this.N.herz, '#ff4a26', 0.42);
    for (const F of this.fl) F.punkt = punkt(F.ort, '#ff2a20', 0.22);
    this.stabPunkt = punkt(this.stabGlut, '#ff7a30', 0.36);
    this.zieleBauen();
    this.colliderBauen();
    this.warnBauen();
    this.zuruecksetzen();
    return this;
  }

  // Hilfsknoten für Ziele und Rauch: Herz, Mund und Augen an festen Stellen, die Fläschchen in der Mitte ihres Netzes
  knoten56(h) {
    const neu = (name, knochen, ort) => { const o = new T.Object3D(); o.name = name; o.position.copy(ort); knochen.add(o); };
    for (const [name, [k, p]] of Object.entries(KNOTEN56)) neu(name, h.innen.getObjectByName(k), V(...p));
    for (const k of [0, 1, 2]) {
      const n = h.innen.getObjectByName('gf_fl_blut_' + k); if (!n) continue;
      const i = n.skeleton.bones.findIndex(b => b.name === 'LowerArmR');
      n.geometry.computeBoundingBox();
      neu('gf_flasche_' + k, n.skeleton.bones[i], n.geometry.boundingBox.getCenter(V()).applyMatrix4(n.bindMatrix).applyMatrix4(n.skeleton.boneInverses[i]));
    }
  }

  // ---------- Ziele (in der Ziele-Gruppe der Apsis) ----------
  zieleBauen() {
    const A = this.A, w = { standhaft: true, titel: GW.titel, xp: 0, boss: true, leben: GW.leben };
    this.ziel = {};
    const neu = (name, radius, mehr = {}) => {
      const z = { name, gruppe: A, art: 'gefaess', w, p: V(), rumpf: V(), kopf: V(), radius, tot: false, leuchten: 0, wert: 1, voll: 1, ...mehr };
      this.ziel[name] = z; A.ziel[name] = z; A.alle.push(z); return z;
    };
    neu('gf_leib', 0.55, { kopfAb: 1.5 * GW.groesse });
    neu('gf_herz', 0.4);
    for (const F of this.fl) F.z = neu('gf_flasche_' + F.k, 0.25, { wert: GW.flasche, voll: GW.flasche });
  }
  // Collider ohne Körper, jedes Bild an die Knochen gesetzt: Rumpf, Beine, Kopf (Leib), Kugel vor der Brust (Herz), Fläschchen
  colliderBauen() {
    const G = GW.groesse, D = [];
    const N = this.N;
    D.push({ ziel: 'gf_leib', art: 'kapsel', a: () => N.huefte, b: () => N.hals, r: 0.2 * G });
    D.push({ ziel: 'gf_leib', art: 'kapsel', a: () => N.fuss_l, b: () => N.huefte, r: 0.14 * G, mitte: () => N.fuss_r });
    D.push({ ziel: 'gf_leib', art: 'kugel', a: () => N.kopf, r: 0.13 * G, hoch: 0.1 * G });
    D.push({ ziel: 'gf_herz', art: 'kugel', a: () => N.herz, r: 0.17 * G });
    for (const F of this.fl) D.push({ ziel: F.z.name, art: 'kugel', a: () => F.ort, r: 0.085 * G });
    for (const d of D) {
      d.c = this.A.welt.createCollider((d.art === 'kapsel' ? R.ColliderDesc.capsule(0.5, d.r) : R.ColliderDesc.ball(d.r)).setTranslation(0, -60, 0).setCollisionGroups(GRUPPE_GEGNER));
      d.halb = 0.5;
      this.A.handles.set(d.c.handle, { puppe: this.ziel[d.ziel], teil: 'rumpf' });
    }
    this.coll = D;
  }
  colliderNachfuehren() {
    const P = V(), Q = V(), q = new T.Quaternion(), Y = V(0, 1, 0);
    for (const d of this.coll) {
      const z = this.ziel[d.ziel], an = !this.tot && !z.tot;
      d.c.setEnabled(an);
      if (!an) continue;
      d.a().getWorldPosition(P);
      if (d.mitte) P.lerp(d.mitte().getWorldPosition(Q), 0.5);
      if (d.hoch) P.y += d.hoch;
      if (d.art === 'kapsel') {
        d.b().getWorldPosition(Q);
        const l = Math.max(0.05, P.distanceTo(Q) / 2);
        if (Math.abs(l - d.halb) > 0.03) { d.c.setHalfHeight(l); d.halb = l; }   // gleich halten, wenn er sich bückt
        const m = P.clone().add(Q).multiplyScalar(0.5);
        q.setFromUnitVectors(Y, Q.sub(P).normalize());
        d.c.setTranslation({ x: m.x, y: m.y, z: m.z }); d.c.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
      } else if (d.art === 'kugel' && d.ziel === 'gf_herz') {
        P.addScaledVector(this.vorn(), 0.04 * GW.groesse);       // ragt vorn aus der Brust (vor dem Rumpf)
        d.c.setTranslation({ x: P.x, y: P.y, z: P.z });
      } else d.c.setTranslation({ x: P.x, y: P.y, z: P.z });
    }
  }

  // ---------- Warnzeichen: Kreis (Stoß), Bahn (Peitsche), Ring (Bodenschlag) ----------
  warnBauen() {
    const Z = this.A.fx.zeichen;
    this.warn = { kreis: Z.neu({ art: 'warn', farbe: '#d2222a' }), bahn: Z.neu({ art: 'bahn', farbe: '#d2222a', breite: GW.peitsche.breite * 2 }), ring: Z.neu({ art: 'welle', farbe: '#e8361f' }) };
  }

  // ---------- Zurücksetzen (Beginn, alle Helden gefallen, Tests) ----------
  zuruecksetzen() {
    this.leben = this.lebenMax = GW.leben * (1 + GW.mehrSpieler * Math.max(0, this.spieler - 1));
    this.zustand = 'ruht'; this.zt = 0; this.tot = false; this.phase2 = false; this.kampf = false;
    this.p.copy(this.start); this.pAlt.copy(this.p); this.blick = this.startBlick; this.tempo = 0; this.yAuf = 0;
    this.stossT = 1; this.peitscheT = 2; this.saeulenT = GW.saeulen.erst; this.schlagT = GW.schlag.erst; this.taumelT = 0;
    this.festBis = 0; this.langsamBis = 0; this.flascheFrei = 0; this.ang = null; this.ringM = null; this.todT = -1; this.zielH = null; this.pfeilerZug = 0; this.dauerTaumeln = GW.taumeln.dauer; this.atemT = 0;
    for (const z of Object.values(this.ziel)) { z.tot = false; z.leuchten = 0; }
    for (const F of this.fl) { F.z.wert = F.z.voll = GW.flasche; F.weg = false; for (const o of F.teile) o.visible = true; if (F.punkt) F.punkt.visible = true; }
    if (this.herzPunkt) this.herzPunkt.visible = true;
    const h = this.held;
    this.fall?.zurueck(); this.fall = null;
    h.einmalStop();
    this.trinken();
    h.huelle.visible = true;
    this.colliderNachfuehren();
  }

  // am Tor: die Hand im Riss, er trinkt die Glut
  trinken() { this.held.halte(this.neu ? 'Gefaess_Trinken' : 'Zauber_Ulti_Halten', { schleife: true, voll: true, tempo: this.neu ? 1 : 0.6 }); }

  // ---------- Hilfen ----------
  get gast() { return this.A.gast; }
  get flaschen() { return this.fl.filter(F => !F.weg).length; }
  get offen() { return this.zustand === 'taumeln'; }
  vorn(b = this.blick) { return V(Math.sin(b), 0, Math.cos(b)); }
  boden(x, z) { return Math.max(this.A.hoehe(x, z), this.A.tor.y); }
  setze(z) { if (this.zustand !== z) { this.zustand = z; this.zt = 0; } }
  ton(n, o = {}) { toene.spiele(n, { p: this.p, ...o }); }
  amBoden(h) { return h.fuss.y - this.boden(h.fuss.x, h.fuss.z) < 0.45; }
  imChor(x, z, rand = 0) { const F = this.feld; return x > F.x0 + rand && x < F.x1 - rand && z > F.z0 + rand && z < F.z1 - rand; }
  // Held erreichbar (im Feld der Apsis, auch oben auf Mauerkronen und Balken: dann nur aus der Ferne)
  erreichbar(h) { return !h.tot && this.A.imFeld(h.fuss.x, h.fuss.z, h.fuss.y > this.A.tor.y + 4 ? -1.6 : -0.5); }

  // ---------- Je Schritt (Apsis.bewegen) ----------
  bewegen(dt) {
    this.uhr += dt;
    this.pAlt.copy(this.p);
    if (!this.gast) this.rechnen(dt);
    else this.folgenBild(dt);
    this.zeigen(dt);
    this.colliderNachfuehren();
    this.zieleNachfuehren();
    this.zeichnen(dt);
  }

  rechnen(dt) {
    const A = this.A, H = A.H || [], lebend = H.filter(h => !h.tot);
    this.zt += dt;
    const takt = (this.phase2 ? 1.3 : 1) * (this.langsamBis > this.uhr ? 0.5 : 1);
    for (const k of ['stossT', 'peitscheT', 'saeulenT', 'schlagT', 'taumelT']) this[k] -= dt * takt;
    const Z = this.zustand;
    if (Z === 'ruht' || Z === 'tot') { if (Z === 'tot') this.todBild(dt); return; }
    if (Z === 'erwacht' || Z === 'phase') {
      const E = Z === 'phase' ? GW.phase : GW.erwachen, ruck = E.ruck / 30 / E.tempo;
      if (!this.ruckDa && this.zt >= ruck) { this.ruckDa = true; this.ruck(Z === 'phase'); }
      if (this.zt >= this.dauer) { this.setze('gehen'); this.atemT = 0.6; }
      return;
    }
    if (Z === 'taumeln') { if (this.zt >= this.dauerTaumeln) { this.setze('gehen'); this.atemT = 0.8; } return; }
    if (ANGRIFF.includes(Z)) { this.angriffBild(dt, lebend); return; }
    // gehen: Ziel wählen, hin, angreifen (nach jedem Angriff eine kurze Atempause, in der er nur geht)
    this.atemT -= dt * takt;
    const ziele = lebend.filter(h => this.erreichbar(h));
    if (!ziele.length) { this.heim(dt); return; }
    let ziel = this.zielH && ziele.find(h => h.id === this.zielH.id) || null;
    const d = h => Math.hypot(h.fuss.x - this.p.x, h.fuss.z - this.p.z);
    const naechster = ziele.reduce((a, b) => (d(a) <= d(b) ? a : b));
    if (!ziel || d(naechster) < d(ziel) - 3) ziel = naechster;
    this.zielH = ziel;
    const dz = d(ziel), oben = ziel.fuss.y > A.tor.y + 4 || !this.imChor(ziel.fuss.x, ziel.fuss.z, -1);
    const r = V(ziel.fuss.x - this.p.x, 0, ziel.fuss.z - this.p.z), soll = Math.atan2(r.x, r.z), fehl = Math.abs(wd(soll, this.blick));
    // Angriff wählen
    if (fehl < 0.5 && this.atemT <= 0) {
      const nah = ziele.some(h => this.amBoden(h) && d(h) < GW.schlag.bis - 3);
      if (this.schlagT <= 0 && nah && (dz < 7 || ziele.length > 1)) return this.angriff('schlag', ziel);
      if (this.stossT <= 0 && dz < GW.stoss.weite && !oben) return this.angriff('stoss', ziel);
      if (this.saeulenT <= 0 && this.flaschen && (dz > GW.saeulen.min || oben)) return this.angriff('saeulen', ziel);
      if (this.peitscheT <= 0 && dz > GW.peitsche.min && dz < GW.peitsche.weite) return this.angriff('peitsche', ziel);
    }
    // hin (im Nahbereich stehen bleiben und drehen; oben stehende Helden: unter sie, aber im Chor bleiben)
    const fest = this.festBis > this.uhr;
    this.blick += klemm(wd(soll, this.blick), -GW.drehen * dt, GW.drehen * dt);
    const will = !fest && dz > GW.stoss.weite * 0.8 ? (this.phase2 ? GW.gehen2 : GW.gehen) * (this.langsamBis > this.uhr ? 0.5 : 1) * klemm(1.3 - fehl, 0.15, 1) : 0;
    this.tempo += (will - this.tempo) * Math.min(1, dt * 4);
    this.schreiten(dt);
  }
  // keiner erreichbar: zurück ans Tor und dort warten
  heim(dt) {
    const r = V(this.start.x - this.p.x, 0, this.start.z - this.p.z), l = r.length();
    const soll = l > 0.6 ? Math.atan2(r.x, r.z) : this.startBlick;
    this.blick += klemm(wd(soll, this.blick), -GW.drehen * dt, GW.drehen * dt);
    this.tempo += ((l > 0.6 ? GW.gehen * 0.8 : 0) - this.tempo) * Math.min(1, dt * 4);
    this.schreiten(dt);
  }
  // Schritt in Blickrichtung; aus Pfeilern, Fässern, Gerüst und Feldrand herausdrücken; über liegende Pfeiler steigt er
  schreiten(dt) {
    const v = this.vorn(), A = this.A;
    this.p.x += v.x * this.tempo * dt; this.p.z += v.z * this.tempo * dt;
    const raus = (cx, cz, r) => {
      const dx = this.p.x - cx, dz = this.p.z - cz, l = Math.hypot(dx, dz);
      if (l < r && l > 1e-4) { this.p.x = cx + dx / l * r; this.p.z = cz + dz / l * r; }
    };
    for (const P of A.pf) if (!P.fall) raus(P.fuss.x, P.fuss.z, 0.62 + 0.45);
    for (const F of A.fa) if (!F.tot) raus(F.p.x, F.p.z, 0.75);
    // Gerüst innen an der Südwand (insel7.json g_innen)
    for (const b of this.M.hindernisse || []) {
      if (this.p.x > b.x0 && this.p.x < b.x1 && this.p.z > b.z0 && this.p.z < b.z1) {
        const w = [this.p.x - b.x0, b.x1 - this.p.x, this.p.z - b.z0, b.z1 - this.p.z], i = w.indexOf(Math.min(...w));
        if (i === 0) this.p.x = b.x0; else if (i === 1) this.p.x = b.x1; else if (i === 2) this.p.z = b.z0; else this.p.z = b.z1;
      }
    }
    const F = this.feld, rand = 0.7;
    this.p.x = klemm(this.p.x, F.x0 + rand, F.x1 - 0.2); this.p.z = klemm(this.p.z, F.z0 + rand, F.z1 - rand);
    // liegende Pfeiler: Oberkante 1,2 m; er tritt darauf (weich), statt hängen zu bleiben
    let auf = 0;
    const r = A.richtung;
    for (const P of A.pf) {
      if (!P.fall || P.fall.art !== 'liegt') continue;
      const dx = this.p.x - P.fuss.x, dz = this.p.z - P.fuss.z, entlang = dx * r.x + dz * r.z, quer = Math.abs(dx * r.z - dz * r.x);
      if (entlang > 0 && entlang < A.W.laenge && quer < 0.9) auf = Math.max(auf, 1.2 * glatt((0.9 - quer) / 0.45));
    }
    this.yAuf += (auf - this.yAuf) * Math.min(1, dt * 6);
    this.p.y = this.boden(this.p.x, this.p.z) + this.yAuf;
  }

  // ---------- Angriffe ----------
  angriff(art, ziel) {
    const a = GW[art], h = this.held;
    this.setze(art);
    this.tempo = 0;
    this.ang = { art, ziel, los: false, kontakt: a.kontakt / 30 / a.tempo, o: null, r: null, l: 0 };
    h.spiele(a.clip, { tempo: a.tempo, voll: true, ein: 0.12, aus: 0.25 });
    this.dauer = this.ang.kontakt + (h.dauer(a.clip) - a.kontakt / 30) / a.nach;
    const f = V(ziel.fuss.x, 0, ziel.fuss.z);
    if (art === 'stoss') {
      const o = this.p.clone().addScaledVector(this.vorn(), GW.stoss.vor);
      if (Math.hypot(f.x - this.p.x, f.z - this.p.z) < GW.stoss.vor) o.lerp(f.setY(o.y), 0.5);
      o.y = this.boden(o.x, o.z);
      this.ang.o = o;
      this.stossT = GW.stoss.pause;
      this.ton('rundschlag_wusch', { pegel: 0.7, tief: 5 });
    } else if (art === 'peitsche') {
      this.ang.r = V(f.x - this.p.x, 0, f.z - this.p.z).normalize();
      this.ang.l = GW.peitsche.weite;
      this.peitscheT = GW.peitsche.pause;
    } else if (art === 'saeulen') {
      this.saeulenT = GW.saeulen.pause;
      this.saeulenSetzen();
      this.ton('blut_wurf', { pegel: 0.8, tief: 4 });
    } else if (art === 'schlag') {
      this.schlagT = GW.schlag.pause;
      this.ang.o = this.p.clone();
      this.ton('erdstoss', { pegel: 0.6, tief: 8 });
    }
  }
  // Glutsäulen: Kreise der Apsis (druck) unter jedem Helden, allein ein zweiter daneben; brechen nach W.druck.warn aus
  saeulenSetzen() {
    const A = this.A, H = (A.H || []).filter(h => this.erreichbar(h));
    const neu = (x, y, z) => { if (A.druck.length < A.druckKreise.length) A.druck.push({ id: ++A.druckId, p: V(x, y + 0.03, z), t: 0, aus: false, schaden: GW.saeulen.schaden }); };
    for (const h of H) {
      const oben = h.fuss.y > A.tor.y + 4;
      neu(h.fuss.x, oben ? h.fuss.y : this.boden(h.fuss.x, h.fuss.z), h.fuss.z);
    }
    if (H.length === 1 && !(H[0].fuss.y > A.tor.y + 4)) {
      const h = H[0], w = Math.random() * 6.28, x = h.fuss.x + Math.cos(w) * 2.6, z = h.fuss.z + Math.sin(w) * 2.6;
      if (A.imFeld(x, z, 0.5)) neu(x, this.boden(x, z), z);
    }
  }
  angriffBild(dt, lebend) {
    const a = this.ang, G = GW[a.art], h = this.held;
    // bis kurz vor dem Kontakt dreht er nach (Peitsche: zielt)
    if (!a.los && this.zt < a.kontakt * 0.6 && a.ziel && !a.ziel.tot) {
      const r = V(a.ziel.fuss.x - this.p.x, 0, a.ziel.fuss.z - this.p.z);
      this.blick += klemm(wd(Math.atan2(r.x, r.z), this.blick), -GW.drehen * 0.6 * dt, GW.drehen * 0.6 * dt);
      if (a.art === 'peitsche') a.r.lerp(r.normalize(), Math.min(1, dt * 5)).normalize();
    }
    if (!a.los && this.zt >= a.kontakt) {
      a.los = true;
      h.weiter({ tempo: G.nach });
      this.kontakt(a, lebend);
    }
    if (a.art === 'schlag' && a.los) this.ringBild(dt, lebend);
    if (this.zt >= this.dauer && (a.art !== 'schlag' || !this.ringM)) { this.ang = null; this.setze('gehen'); this.atemT = this.phase2 ? GW.atem * 0.6 : GW.atem; }
  }
  // Kontakt: Bild und Ton bei allen, Schaden nur allein/Gastgeber (Apsis.treffen)
  kontakt(a, lebend) {
    const A = this.A, fx = A.fx;
    if (a.art === 'stoss') {
      const o = a.o, p = o.clone().setY(o.y + 0.4);
      fx.feuer?.(p.clone(), 1.3, { stoff: 'zirkel', welle: GW.stoss.r });
      fx.wucht?.({ wackeln: 7 });
      toene.spiele('feuerball_einschlag', { p, pegel: 1.1, tief: 4 }); toene.spiele('erdstoss', { p, pegel: 0.7, tief: 6, nach: 0.04 });
      for (const h of lebend) {
        const d = V(h.fuss.x - o.x, 0, h.fuss.z - o.z);
        if (d.length() < GW.stoss.r + 0.3 && h.fuss.y - o.y < 1.8 && h.fuss.y - o.y > -1) A.treffen(h, GW.stoss.schaden, V(h.fuss.x - this.p.x, 0, h.fuss.z - this.p.z + 0.01), GW.stoss.wucht);
      }
    } else if (a.art === 'peitsche') {
      fx.feuerspur?.(this.p.clone().addScaledVector(a.r, 0.8), this.p.clone().addScaledVector(a.r, a.l), {});
      toene.spiele('feuer_strahl', { p: this.p, pegel: 1.0, tief: 3 });
      for (const h of lebend) {
        const d = V(h.fuss.x - this.p.x, 0, h.fuss.z - this.p.z), entlang = d.dot(a.r), quer = d.x * a.r.z - d.z * a.r.x;
        if (entlang > 0.3 && entlang < a.l + 0.3 && Math.abs(quer) < GW.peitsche.breite + 0.3 && h.fuss.y - this.p.y < 2.2) A.treffen(h, GW.peitsche.schaden, V(a.r.z * Math.sign(quer || 1), 0, -a.r.x * Math.sign(quer || 1)), GW.peitsche.wucht);
      }
    } else if (a.art === 'saeulen') {
      const p = this.held.punkt('WristR') || this.p.clone().setY(this.p.y + 1.4);
      fx.funken?.(p, '#ff2a20', 14, 3, 0.6);
      toene.spiele('blut_ring', { p, pegel: 0.6, tief: 3 });
    } else if (a.art === 'schlag') {
      const o = a.o;
      fx.feuer?.(o.clone().setY(o.y + 0.3), 1.9, { stoff: 'zirkel', welle: 0 });
      fx.rauch?.(o.clone().setY(o.y + 0.3), { n: 12, farbe: '#3b2a26', groesse: 1.6, dauer: 1.8, tempo: 3.2 });
      fx.splitter?.(o.clone().setY(o.y + 0.2), { n: 20, farbe: '#6b5f52', tempo: 5, dauer: 1, groesse: 0.1 });
      fx.wucht?.({ wackeln: 12 });
      toene.spiele('hammer_boden', { p: o, pegel: 1.3, tief: 5 }); toene.spiele('erdstoss', { p: o, pegel: 1.2, tief: 8, nach: 0.05 });
      this.ringM = { mitte: o.clone(), r: GW.schlag.von, getroffen: new Set() };
    }
  }
  // Bodenschlag: Ring läuft nach außen; wer am Boden steht, wenn er vorbeikommt, wird getroffen
  ringBild(dt, lebend) {
    const Rg = this.ringM; if (!Rg) return;
    const alt = Rg.r; Rg.r += GW.schlag.tempoRing * dt;
    if (!this.gast) for (const h of lebend) {
      if (Rg.getroffen.has(h.id ?? 'ich')) continue;   // die Helden kommen je Bild als neue Objekte
      const d = Math.hypot(h.fuss.x - Rg.mitte.x, h.fuss.z - Rg.mitte.z);
      if (d > alt - GW.schlag.breite && d < Rg.r + 0.2 && this.amBoden(h)) { Rg.getroffen.add(h.id ?? 'ich'); this.A.treffen(h, GW.schlag.schaden, V(h.fuss.x - Rg.mitte.x, 0, h.fuss.z - Rg.mitte.z + 0.01), GW.schlag.wucht); }
    }
    if (Rg.r > GW.schlag.bis) this.ringM = null;
  }
  // Erwachen und Phase zwei: Entladung beim Ruck des Clips (Phase: stößt nahe Helden weg)
  ruck(phase) {
    const A = this.A, fx = A.fx, p = this.p.clone().setY(this.p.y + 1.6);
    fx.blitz?.(p.clone(), '#ff3a24', phase ? 7 : 5, 0.35);
    fx.ring?.(this.p.clone(), '#c41e2a', phase ? GW.phase.r : 4, 0.6);
    fx.rauch?.(p.clone(), { n: 14, farbe: '#2a1416', groesse: 1.8, dauer: 2.2, tempo: 2.0 });
    fx.funken?.(p.clone(), '#ff4a2a', 30, 8, 0.9);
    fx.wucht?.({ wackeln: phase ? 14 : 9 });
    toene.spiele('ulti_entladung', { p, pegel: 1.0, tief: phase ? 5 : 3 });
    if (phase) for (const h of (A.H || [])) {
      if (h.tot) continue;
      const d = V(h.fuss.x - this.p.x, 0, h.fuss.z - this.p.z);
      if (d.length() < GW.phase.r) A.treffen(h, GW.phase.schaden, d.lengthSq() > 1e-4 ? d : this.vorn(), GW.phase.wucht);
    }
  }

  // ---------- Zustände von außen ----------
  wecken() { if (this.A.zustand === 'ruht') this.A.erwachen(); else if (this.zustand === 'ruht') this.erwachen(); }
  spielerZahl(n) {
    if (n === this.spieler) return;
    const anteil = this.leben / this.lebenMax;
    this.spieler = n;
    this.lebenMax = GW.leben * (1 + GW.mehrSpieler * Math.max(0, n - 1));
    this.leben = anteil * this.lebenMax;
  }
  // beim Wiederkommen nach dem Einsturz (Apsis.endzustand): liegt unter dem Schutt
  endzustand() {
    this.tot = true; this.zustand = 'tot'; this.todT = -1;
    for (const z of Object.values(this.ziel)) z.tot = true;
    this.fall?.zurueck(); this.fall = null;
    this.held.huelle.visible = false;
    this.colliderNachfuehren();
  }
  erwachen() {
    if (this.zustand !== 'ruht' || this.tot) return;
    this.kampf = true;
    this.zustandBeginnen('erwacht');
  }
  // Clip und Dauer je Zustand (auch der Gast, wenn der Stand einen neuen Zustand bringt)
  zustandBeginnen(z) {
    const h = this.held;
    this.setze(z); this.ruckDa = false;
    if (z !== 'ruht') h.halte(null);
    if (z === 'erwacht' || z === 'phase') {
      const E = z === 'phase' ? GW.phase : GW.erwachen;
      this.dauer = h.spiele(E.clip, { tempo: E.tempo, voll: true, ein: 0.2, aus: 0.3 });
      this.ton(z === 'phase' ? 'blut_strahl' : 'glutring', { pegel: 0.9, tief: 4 });
    } else if (z === 'taumeln') {
      this.ang = null; this.ringM = null;
      // taumelt er länger (Pfeiler), kniet er auch länger
      this.dauer = h.spiele(GW.taumeln.clip, { tempo: this.neu ? GW.taumeln.dauer / this.dauerTaumeln : GW.taumeln.tempo, voll: true, ein: 0.1, aus: 0.3 });
    } else if (z === 'tot') {
      h.spiele(GW.tod.clip, { voll: true, halten: true, ein: 0.12 });
      this.fall?.zurueck(); this.fall = h.waffen.stab ? new FallWaffe(this.A.szene, h.waffen.stab, this.A.welt, this.stabMass.enden, { fuss: this.p.y, nach: 0.55 }) : null;
    } else if (z === 'ruht') {
      h.einmalStop();
      this.trinken();
    }
  }
  taumeln(dauer = GW.taumeln.dauer, text = 'Er taumelt') {
    if (this.tot || this.zustand === 'phase' || this.zustand === 'erwacht' || this.zustand === 'ruht') return;
    this.dauerTaumeln = dauer;
    this.zustandBeginnen('taumeln');
    this.taumelT = GW.taumeln.pause;
    if (!this.gast) this.A.gegner.meldung = { text, unter: 'Das Herz liegt offen' };
  }
  phaseZwei() {
    if (this.phase2 || this.tot) return;
    this.phase2 = true;
    this.ang = null; this.ringM = null;
    this.zustandBeginnen('phase');
    this.A.druckT = 2.5;
    if (!this.gast) this.A.gegner.meldung = { text: 'Das Tor nährt ihn', unter: 'Er wird schneller, das Tor stößt wieder Glut' };
  }
  sterben(wie = 'fallen') {
    if (this.tot) return;
    this.tot = true; this.leben = 0; this.ang = null; this.ringM = null;
    for (const z of Object.values(this.ziel)) z.tot = true;
    this.zustandBeginnen('tot');
    this.todT = 0; this.todWie = wie;
    const A = this.A, fx = A.fx, p = (this.N.herz?.getWorldPosition(V())) || this.p.clone().setY(this.p.y + 2);
    fx.blitz?.(p.clone(), '#ff2a20', 4, 0.4);
    fx.rauch?.(p.clone(), { n: 18, farbe: '#1e0e10', groesse: 2.0, dauer: 2.6, tempo: 1.6 });
    toene.spiele('blut_explosion', { p, pegel: 1.1, tief: 4 }); toene.spiele('koerper_faellt', { p: this.p, pegel: 1.2, tief: 6, nach: GW.tod.ton });
    if (!this.gast && wie === 'fallen') A.gegner.meldung = { text: 'Das Gefäß bricht', unter: 'Der Dämon reißt sich ins Tor zurück' };
  }
  // nach dem Tod: rote Spur vom Herzen ins Tor, dann brechen die übrigen Pfeiler (die Apsis stürzt ein)
  todBild(dt) {
    if (this.todT < 0) return;
    const t0 = this.todT; this.todT += dt;
    if (this.todWie !== 'fallen') return;
    const A = this.A;
    if (t0 < 1.1 && Math.floor(t0 / 0.18) !== Math.floor(this.todT / 0.18)) {
      const von = this.N.herz?.getWorldPosition(V()) || this.p.clone().setY(this.p.y + 1.5);
      A.fx.strahl?.(von, A.tor.clone().setY(A.tor.y + 1.4), '#c41e2a', 0.22, 0.22, true);
    }
    const stehend = A.pf.filter(P => !P.fall);
    if (stehend.length && this.todT >= GW.tod.pfeiler + this.pfeilerZug) { this.pfeilerZug += GW.tod.abstand; A.pfeilerBricht(stehend[0]); }
  }

  // ---------- Schaden ----------
  // liefert, was vom Leben abgeht; vorher = nur rechnen (Vorhersage des Gastes)
  teilSchaden(z, n, info, element, vorher = false) {
    if (info.art === 'gift' || (info.art === 'brand' && element === 'gift')) n *= GW.gift;
    if (info.art === 'schuss') n *= GW.kugel;
    else if (info.art === 'zauber') n *= GW.zauber;
    let leben = 0;
    if (z.name === 'gf_leib') leben = n * GW.leib;
    else if (z.name === 'gf_herz') leben = n * (this.offen ? GW.herzOffen : GW.herz);
    else if (z.name.startsWith('gf_flasche')) { leben = n * GW.leib; if (!vorher && this.uhr >= this.flascheFrei) z.wert -= n * (element === 'feuer' ? GW.feuerFlasche : 1); }
    leben = lebenEinmal(this.gruppen, z.name, n, info.art, leben, this.uhr);   // Fläche trifft mehrere Teile: das Leben nur einmal
    if (vorher) { this.leben -= leben; this.vorhersage = { leben: this.leben, bis: performance.now() + 900 }; }
    return leben;
  }
  schadenRechnen(z, n, info, element) {
    if (this.tot || z.tot) return null;
    this.wecken();
    const leben = this.teilSchaden(z, n, info, element);
    z.leuchten = Math.max(z.leuchten, info.leuchten ?? 1);
    if (z.name.startsWith('gf_flasche') && z.wert <= 0) this.flascheBricht(this.fl[+z.name.slice(11)]);
    return this.lebenAb(leben);
  }
  lebenAb(leben) {
    const echt = Math.min(leben, Math.max(0, this.leben));
    this.leben -= leben;
    if (!this.phase2 && this.leben <= this.lebenMax * 0.5 && this.leben > 0) this.phaseZwei();
    if (this.leben <= 0) { this.sterben(); return { xp: echt + GW.xp, besiegt: true }; }
    return { xp: echt };
  }
  // Treffer aus der Umgebung (Pfeiler fällt auf ihn, Pulverfass): nur allein/Gastgeber
  getroffen(n, art) {
    if (this.tot || this.gast) return;
    this.wecken();
    this.ziel.gf_leib.leuchten = 1;
    this.lebenAb(n);
    if (this.tot) return;
    if (art === 'pfeiler') this.taumeln(4, 'Der Pfeiler trifft ihn');
    else if (this.taumelT <= 0) this.taumeln(GW.taumeln.dauer, 'Das Pulver reißt ihn um');
  }
  flascheBricht(F) {
    if (!F || F.weg) return;
    F.weg = true; F.z.tot = true; F.z.wert = 0; this.flascheFrei = this.uhr + GW.flaschePause;
    const p = F.ort.getWorldPosition(V());
    for (const o of F.teile) o.visible = false;
    if (F.punkt) F.punkt.visible = false;
    const fx = this.A.fx;
    fx.splitter?.(p.clone(), { n: 22, farbe: '#9c8f88', tempo: 3, dauer: 0.7, groesse: 0.035, stoff: 'wasser' });
    fx.splitter?.(p.clone(), { n: 30, farbe: '#ff2a1e', tempo: 3.4, dauer: 0.7, groesse: 0.05, stoff: 'glut' });
    fx.blitz?.(p.clone(), '#ff2020', 1.6, 0.2);
    toene.spiele('blut_einschlag', { p, pegel: 1.0, tief: 2 });
    if (this.gast) return;
    this.lebenAb(GW.flascheSchaden);
    if (this.tot) return;
    const rest = this.flaschen;
    this.taumeln(GW.taumeln.dauer, rest ? 'Ein Fläschchen bricht' : 'Kein Blut mehr');
    this.A.gegner.meldung = { text: rest ? 'Ein Fläschchen bricht' : 'Kein Blut mehr', unter: rest ? 'Er taumelt, das Herz liegt offen' : 'Keine Glutsäulen mehr. Das Herz liegt offen' };
  }
  // Dunkle Blitze: Überladung lässt ihn taumeln (nicht öfter als alle GW.taumeln.pause s); Erde hält ihn fest; Fluch verlangsamt
  betaeuben(s) { if (s >= 1 && this.taumelT <= 0 && ['gehen', ...ANGRIFF].includes(this.zustand)) this.taumeln(GW.taumeln.dauer, 'Die Blitze lähmen ihn'); }
  halten(s) { this.festBis = Math.max(this.festBis, this.uhr + Math.min(3, s || 2)); }
  langsam(dauer) { this.langsamBis = Math.max(this.langsamBis, this.uhr + dauer); }
  // Einsturz (alle Pfeiler liegen): unter dem Gewölbe verschüttet, sonst reißt die Verbindung zum Tor ab
  verschuettet(nah) {
    if (this.tot) return;
    if (!this.gast) this.A.gegner.meldung = { text: 'Das Tor ist zu', unter: nah ? 'Das Gewölbe begräbt das Gefäß' : 'Ohne das Tor fällt das Gefäß' };
    this.sterben(nah ? 'verschuettet' : 'leer');
    if (nah) this.held.huelle.visible = false;
  }

  // ---------- Stand für die Gäste und Übernahme ----------
  stand() {
    const e = { s: ZUSTAND.indexOf(this.zustand), t: r2(this.zt), p: [r2(this.p.x), r2(this.p.y), r2(this.p.z)], b: r2(this.blick), v: r2(this.tempo),
      l: Math.round(this.leben), lm: Math.round(this.lebenMax), f: this.fl.map(F => (F.weg ? 0 : 1)), ph: this.phase2 ? 1 : 0 };
    const a = this.ang;
    if (a?.o) e.o = [r2(a.o.x), r2(a.o.y), r2(a.o.z)];
    if (a?.r) e.r = [r2(a.r.x), r2(a.r.z)];
    return e;
  }
  folgen(e) {
    if (!e) return;
    this.soll = e;
    const z = ZUSTAND[e.s] || 'ruht';
    if (e.ph && !this.phase2) this.phase2 = true;
    this.fl.forEach((F, i) => { if (!e.f[i] && !F.weg) this.flascheBricht(F); });
    this.lebenMax = e.lm;
    const v = this.vorhersage;
    this.leben = v && performance.now() < v.bis ? Math.min(e.l, v.leben) : e.l;
    if (z === 'tot' && !this.tot) { this.sterben(); return; }
    if (z === 'ruht' && this.zustand !== 'ruht') { this.zuruecksetzen(); return; }
    if (z !== this.zustand) {
      if (ANGRIFF.includes(z)) {
        const G = GW[z];
        this.setze(z); this.held.spiele(G.clip, { tempo: G.tempo, voll: true, ein: 0.12, aus: 0.25 });
        this.ang = { art: z, ziel: null, los: false, kontakt: G.kontakt / 30 / G.tempo, o: e.o ? V(...e.o) : null, r: e.r ? V(e.r[0], 0, e.r[1]) : null, l: GW.peitsche.weite };
        this.dauer = this.ang.kontakt + (this.held.dauer(G.clip) - G.kontakt / 30) / G.nach;
      } else this.zustandBeginnen(z);
      if (z === 'erwacht') this.kampf = true;
    }
    this.zt = Math.abs(e.t - this.zt) > 0.3 ? e.t : this.zt;
  }
  folgenBild(dt) {
    const e = this.soll;
    this.zt += dt;
    if (!e) return;
    const ziel = V(...e.p);
    this.p.lerp(ziel, Math.min(1, dt * 10));
    this.blick += wd(e.b, this.blick) * Math.min(1, dt * 10);
    this.tempo = e.v;
    const a = this.ang;
    if (a && ANGRIFF.includes(this.zustand)) {
      if (!a.los && this.zt >= a.kontakt) { a.los = true; this.held.weiter({ tempo: GW[a.art].nach }); this.kontakt(a, []); }
      if (a.art === 'schlag' && a.los) this.ringBild(dt, []);
    }
    if (this.zustand === 'phase' && !this.ruckDa && this.zt >= GW.phase.ruck / 30 / GW.phase.tempo) { this.ruckDa = true; this.ruck(true); }
    if (this.zustand === 'erwacht' && !this.ruckDa && this.zt >= GW.erwachen.ruck / 30 / GW.erwachen.tempo) { this.ruckDa = true; this.ruck(false); }
    if (this.zustand === 'tot') this.todT += dt;
  }

  // ---------- Bild: Figur, Leuchten, Warnzeichen ----------
  zeigen(dt) {
    const h = this.held;
    h.huelle.position.copy(this.p);
    h.huelle.rotation.y = this.blick;
    const lauf = ['gehen'].includes(this.zustand) ? this.tempo / GW.groesse : 0;
    if (this.tot) this.fall?.bild(dt);
    h.bild(dt * (this.langsamBis > this.uhr ? 0.6 : 1), { tempo: lauf, amBoden: true, steigt: false });
  }
  zieleNachfuehren() {
    const z = this.ziel, G = GW.groesse, wp = (k, out) => k.getWorldPosition(out);
    const L = z.gf_leib; L.p.copy(this.p); L.rumpf.copy(this.p).setY(this.p.y + 1.25 * G); if (this.N.kopf) wp(this.N.kopf, L.kopf); else L.kopf.copy(this.p).setY(this.p.y + 1.6 * G);
    const Hz = z.gf_herz; if (this.N.herz) wp(this.N.herz, Hz.rumpf); Hz.kopf.copy(Hz.rumpf);
    // offen (taumelt): auch der Nahkampf erreicht das Herz; sonst liegt es zu hoch für Hiebe vom Boden (auch wenn er sich beim
    // Angriff vorbeugt), nur ein Hieb im Sprung kommt heran
    if (this.offen) { const v = this.vorn(); Hz.p.set(this.p.x + v.x * 0.6, this.p.y, this.p.z + v.z * 0.6); }
    else Hz.p.copy(Hz.rumpf).setY(Math.max(Hz.rumpf.y, this.p.y + 1.8));
    for (const F of this.fl) { wp(F.ort, F.z.rumpf); F.z.kopf.copy(F.z.rumpf); F.z.p.copy(F.z.rumpf); }
    if (this.tot) for (const t of Object.values(z)) t.tot = true;
  }
  zeichnen(dt) {
    const Z = this.zustand, t = this.zt, w = this.warn, a = this.ang;
    const puls = 0.75 + 0.25 * Math.sin(this.uhr * 3.4), aus = this.tot ? Math.max(0, 1 - (this.todT || 0) / 2.5) : 1;
    // Stoß: Kreis am Aufschlagort; Bodenschlag: Kreis um ihn beim Ausholen, dann der laufende Ring
    const stoss = Z === 'stoss' && !!a?.o && t < a.kontakt + 0.1, schlag = Z === 'schlag' && !!a && !a.los;
    w.kreis.an = stoss || schlag;
    if (w.kreis.an) { w.kreis.p.copy(stoss ? a.o : this.p); w.kreis.r = stoss ? GW.stoss.r : GW.schlag.warnR; w.kreis.u = klemm(t / a.kontakt, 0, 1); }
    const Rg = this.ringM;
    w.ring.an = !!Rg;
    if (Rg) { w.ring.p.copy(Rg.mitte); w.ring.r = Rg.r; w.ring.kraft = 1.4 * (1 - glatt((Rg.r - GW.schlag.bis + 3) / 3)); }
    // Peitsche: Bahn bis zum Kontakt
    w.bahn.an = Z === 'peitsche' && !!a?.r && t < a.kontakt + 0.05;
    if (w.bahn.an) { w.bahn.p.copy(this.p); w.bahn.blick = Math.atan2(a.r.x, a.r.z); w.bahn.laenge = a.l; w.bahn.u = klemm(t / a.kontakt, 0, 1); }
    // Leuchten: Risse und Siegel (Haut), Augen, Herz, Fläschchen, Stab; Phase zwei heller, taumelnd das Herz hell
    for (const z of Object.values(this.ziel)) z.leuchten = Math.max(0, z.leuchten - dt * 4);
    const st = (this.phase2 ? 1.35 : 1) * aus * (this.zustand === 'ruht' ? 0.85 : 1);
    this.teint.forEach((m, i) => { m.emissiveIntensity = this.teintSt[i] * st * (puls + this.ziel.gf_herz.leuchten * 0.8); });
    this.augen.forEach((m, i) => { m.emissiveIntensity = this.augenSt[i] * (this.tot ? aus : this.phase2 ? 1.3 : 1); });
    for (const m of this.saum) m.emissiveIntensity = GLUT56.glut56.st * st * (0.72 + 0.16 * Math.sin(this.uhr * 5.3) + 0.12 * Math.sin(this.uhr * 13.7 + 1));   // Brandränder glimmen unruhig
    const sp = (s, gr, f) => { if (!s) return; s.visible = f > 0.02; if (!s.visible) return; const ws = s.parent.getWorldScale(V()).x || 1; s.scale.setScalar(gr * (0.8 + 0.4 * f) / ws); s.material.opacity = Math.min(1, f); };
    sp(this.herzPunkt, this.herzPunkt?.userData.gr, ((this.offen ? 1.5 : 0.75) * puls + this.ziel.gf_herz.leuchten) * aus);
    for (const F of this.fl) {
      if (F.weg) continue;
      sp(F.punkt, F.punkt?.userData.gr, (0.7 * puls + F.z.leuchten) * aus);
      for (const M of F.mats) M.m.emissiveIntensity = M.st * (puls + F.z.leuchten * 2);
    }
    sp(this.stabPunkt, this.stabPunkt?.userData.gr, (0.8 + 0.2 * Math.sin(this.uhr * 7.1)) * (Z === 'peitsche' && a && !a.los ? 1.8 : 1) * aus);
    const l = this.ziel.gf_leib.leuchten ** 2 * 0.35;
    for (const m of this.huelle) m.emissive.setRGB(l, l * 0.4, l * 0.25);
  }
}
