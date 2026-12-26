// Der Glockenleib (Akt I, Insel 6 Werkstatthof): großer Gegner aus der Klosterglocke, Kirchenbalken und einer Kanone, vom Zirkel mit
// Ketten, Siegeln und zwei Toten zusammengebunden (konzept/akt1_level/glockenleib.png). Eine eigene Ziele-Gruppe (kampf/ziele.js):
//   leib     Panzer aus Bronze und Balken, nimmt ×0,25
//   kern     Ritualkern in der Glocke, ×1,5; offen, wenn er kniet, taumelt, feststeckt oder die Glocke gesprungen ist (ab der Hälfte)
//   knie_l/r eigene Werte; beide gebrochen → er kniet, der Kern liegt tief (auch für den Nahkampf), danach wachsen sie nach
//   pulver   Fass an der Schulter: Feuer oder genug Schaden → Explosion (Schaden an ihm und ringsum), die Kanone fällt ab
//   siegel_* vier Siegel auf dem Joch: je eines weniger, ein Leib weniger beim Rufen; alle weg, kein Rufen mehr
// Angriffe: Hammer-Hieb (Kreis vor ihm), Glockenschlag (Ring läuft über den Boden: springen), Kanonenschuss (glühende Bahn am Boden, dann Schuss),
// ab der Hälfte Ansturm (bleibt am Rand des Hofs stecken: Kern tief), Rufen (verscharrte Leiber der Gruppe, gegner.rufenVon).
// Elemente: Blitz-Überladung lässt ihn taumeln (Kern offen), Wasser macht die Lunte nass (Kanone versagt), Erde hält den Ansturm auf,
// Feuer zündet das Pulverfass, Gift wirkt kaum (Bronze und Holz).
// Starre Teile aus modelle/gegner/glockenleib.glb (insel6/werkzeug/glockenleib_bau.py), prozedural bewegt: Beine mit zwei Gliedern
// (IK, Knie vorn, Füße setzen Schritte), Arme in Posen, die Kanone zielt. Rechnen: allein oder Gastgeber; Gäste zeigen den Stand
// (gb im Gegner-Stand, netz/gegnernetz.js) und schicken ihre Treffer als Aktion mit gb.
import * as T from 'drei';
import { R, GRUPPE_GEGNER, OHNE_GEGNER } from '../physik.js?v=n0.131';
import { rauschTextur } from '../rauschen.js?v=n0.131';
import * as toene from './toene_datei.js?v=n0.131';
import { trefferGlut } from './verkohlen.js?v=n0.131';
import { lebenEinmal } from './teiltreffer.js?v=n0.131';
import { GlockenPose, KNIET, fussNick, fussHoch } from './glockenpose.js?v=n0.131';
import { grosserKleiner } from '../figuren56.js?v=n0.131';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const r2 = x => +(+x).toFixed(2);
const wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
const MODELL = new URL('../../../modelle/figuren56/glockenleib56.glb', import.meta.url).href;
const MODELL_ALT = new URL('../../../modelle/gegner/glockenleib.glb', import.meta.url).href;   // Rückfall, gleicher Knotenbaum

// Alte Glocke: Grünspan in Läufen von oben und in den Mulden, dort matt; dazwischen bleibt blanke Bronze
function patina(alt) {
  const { texture, positionGeometry: p, vec2, vec3, mix, smoothstep, materialColor, materialRoughness, materialMetalness, atan } = T.TSL;
  const m = new T.MeshStandardNodeMaterial(); m.name = alt.name;
  for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'roughness', 'metalness', 'side', 'vertexColors', 'emissiveIntensity']) m[k] = alt[k];
  m.color.copy(alt.color); m.emissive.copy(alt.emissive); if (alt.normalScale) m.normalScale.copy(alt.normalScale);
  const um = atan(p.x, p.z).div(2 * Math.PI), R = rauschTextur();
  const laeufe = texture(R, vec2(um.mul(3), p.y.mul(0.05))).b, flecken = texture(R, vec2(um.mul(2), p.y.mul(0.32))).r;
  const g = smoothstep(0.52, 0.74, laeufe.mul(0.55).add(flecken.mul(0.55)));
  m.colorNode = mix(materialColor.mul(0.62), vec3(0.040, 0.064, 0.054).mul(flecken.mul(0.8).add(0.6)), g.mul(0.82));
  m.roughnessNode = mix(materialRoughness.add(0.08), 0.86, g);
  m.metalnessNode = materialMetalness.mul(g.mul(0.9).oneMinus());
  return m;
}

export const W = {
  titel: 'Der Glockenleib', leben: 1600, mehrSpieler: 0.6,       // je weiterer Spieler +60 % Leben
  panzer: 0.25, kern: 1.5, knieAnteil: 0.5, xp: 500,
  gift: 0.85, giftPanzer: 1.0,                                   // Gift frisst sich durch den Panzer (sonst über vier Minuten)
  kernWasser: 1.35,                                             // Wasser schreckt den glühenden Kern ab, dafür zündet es kein Pulver
  kugel: 1.4,                                                   // Musketenkugeln schlagen an Knien und Kern härter durch (Schütze schoss sonst über drei Minuten)
  knie: 110, knieWieder: 0.75, knien: 6.0,
  pulver: 70, pulverSchaden: 160, pulverRadius: 5.5, pulverHeld: 30,
  siegel: 45, siegelSchaden: 80,
  gehen: 1.5, hinken: 0.95, drehen: 0.95, nah: 5.0,
  hieb: { weite: 6.4, winkel: 0.9, warn: 1.0, schaden: 30, radius: 2.5, pause: 2.4, wucht: 1.8, ort: [-1.4, 4.3] },
  schlag: { weite: 8.5, warn: 0.95, schaden: 22, tempo: 10, von: 1.6, bis: 17, breite: 1.0, pause: 9, wucht: 2.2 },
  schuss: { min: 8, weite: 32, zielen: 1.7, sperre: 0.45, breite: 1.1, schaden: 32, pause: 6.5, wucht: 1.4 },
  ansturm: { warn: 1.0, tempo: 9.5, weite: 26, breite: 2.4, schaden: 30, stecken: 3.5, pause: 10, wucht: 3.0 },
  rufen: { erst: 9, pause: 16, zahl: 2, dauer: 1.7 },
  taumeln: 3.0, nass: 8,
};
const ZUSTAND = ['ruht', 'erwacht', 'gehen', 'hieb', 'schlag', 'schuss', 'ansturm', 'stecken', 'rufen', 'knien', 'aufstehen', 'taumeln', 'phase', 'tot'];
const TEILE = ['leib', 'kern', 'knie_l', 'knie_r', 'pulver', 'siegel_0', 'siegel_1', 'siegel_2', 'siegel_3'];
const L1 = 1.85, L2 = 1.85;   // Oberschenkel, Schienbein (glockenleib_bau.py)

export class Glockenleib {
  constructor({ szene, welt, gegner, effekte, marker, hoehe }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe });
    this.fx = effekte;               // start.js: Effekte ohne Netz-Spiegel (jeder zeichnet seine Schritte und Warnzeichen selbst)
    this.M = marker;
    this.start = V(...marker.p); this.startBlick = marker.blick ?? 0;
    this.feld = marker.feld;
    this.ausloeser = marker.ausloeser || [];
    this.gruppe = gegner.gruppen[marker.gruppe ?? 0] || null;   // verscharrte Leiber zum Rufen
    this.netz = null;                // GegnerNetz (start.js)
    this.element = () => null;       // eigenes Element (start.js): waffen.E.art
    this.spieler = 1;
    this.handles = new Map();
    this.liste = []; this.alle = [];
    this.ev = [];                    // Töne für die Gäste (reisen im Stand)
    this.bild_ = 0; this.gruppen = {};
    this.p = this.start.clone(); this.pAlt = this.p.clone(); this.blick = this.startBlick;
    this.v = V(); this.vGlatt = V();
    this.uhr = 0;
  }

  async laden(loader) {
    const s = (await loader.loadAsync(MODELL).catch(() => loader.loadAsync(MODELL_ALT))).scene;
    this.obj = s; await grosserKleiner(s);
    const N = this.N = {};
    s.traverse(o => { if (/^gl_/.test(o.name)) N[o.name.slice(3)] = o; });
    s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    let bronze = null;
    s.traverse(o => { if (o.isMesh && o.material.name === 'gl_bronze') o.material = bronze ||= patina(o.material); else if (o.isMesh && o.material.name === 'gl_holz') o.material.color.setRGB(0.5, 0.52, 0.55); });
    this.szene.add(s);
    // Leuchtende Materialien je Teil eigen (Knie, Kern, Siegel, Lunte dimmen einzeln), Hüllenmaterialien für das Aufleuchten bei Treffern
    this.glanz = {};
    this.huelle = [];
    const eigen = (knoten, schluessel) => {
      const liste = [];
      knoten?.traverse(o => {
        if (!o.isMesh) return;
        const m = o.material;
        if (m.emissive && (m.emissiveIntensity > 0 || m.emissive.r + m.emissive.g + m.emissive.b > 0.01)) {
          const c = m.clone(); o.material = c; liste.push({ m: c, basis: c.emissive.clone(), st: c.emissiveIntensity ?? 1 });
        }
      });
      this.glanz[schluessel] = liste;
    };
    eigen(N.knie_l, 'knie_l'); eigen(N.knie_r, 'knie_r'); eigen(N.kern, 'kern'); eigen(N.pulver, 'pulver');
    for (let i = 0; i < 4; i++) eigen(N['siegel_' + i], 'siegel_' + i);
    // Risse in der Glocke glimmen mit dem Kern (ein Material für Glocke und Scherbe)
    let riss = null; s.traverse(o => { if (o.isMesh && o.material.name === 'gl56_riss') riss = o.material; });
    this.glanz.riss = riss ? [{ m: riss, basis: riss.emissive.clone(), st: riss.emissiveIntensity ?? 1 }] : [];
    const gesehen = new Set();
    s.traverse(o => {
      if (!o.isMesh || gesehen.has(o.material) || !/bronze|holz|kohle|eisen|gl56_(rumpf|glied)/.test(o.material.name)) return;
      gesehen.add(o.material); o.material.emissive = o.material.emissive || new T.Color(); this.huelle.push(trefferGlut(o.material));
    });
    // Ruhelage zum Zurücksetzen (Scherbe und Kanone fallen ab)
    this.ruhe = {};
    for (const n of ['scherbe', 'kanone']) this.ruhe[n] = { eltern: N[n].parent, p: N[n].position.clone(), q: N[n].quaternion.clone() };
    this.beinRuhe = { l: N.bein_l_o.position.clone(), r: N.bein_r_o.position.clone() };
    this.zieleBauen();
    this.colliderBauen();
    this.leisteBauen();
    this.warnBauen();
    this.zuruecksetzen(true);
    return this;
  }

  // ---------- Ziele (je Schwachstelle eines, Feld gruppe für ziele.js) ----------
  zieleBauen() {
    const w = { standhaft: true, titel: W.titel, xp: 0, boss: true, leben: W.leben };
    this.ziel = {};
    for (const n of TEILE) {
      const z = { name: n, gruppe: this, art: 'glockenleib', w, p: V(), rumpf: V(), kopf: V(), radius: n === 'leib' ? 1.7 : n.startsWith('knie') ? 0.7 : n === 'kern' ? 1.1 : 0.5, tot: false, leuchten: 0, wert: 0, voll: 0 };
      this.ziel[n] = z; this.alle.push(z);
    }
  }
  get leibZiel() { return this.ziel.leib; }

  // ---------- Collider: Kapseln an Gliedern, Kugeln an Schwachstellen (ohne Körper, jedes Bild nachgeführt) ----------
  colliderBauen() {
    const N = this.N, D = [];
    const kapsel = (ziel, knoten, a, b, r) => D.push({ ziel, knoten, a: V(...a), b: V(...b), r, art: 'kapsel' });
    const kugel = (ziel, knoten, a, r) => D.push({ ziel, knoten, a: V(...a), r, art: 'kugel' });
    kapsel('leib', N.koerper, [0, 1.15, 0], [0, 2.3, 0], 1.18);                 // Glocke
    kapsel('leib', N.koerper, [-2.25, 3.35, 0], [2.25, 3.35, 0], 0.22);        // Joch
    kapsel('leib', N.koerper, [-1.45, -0.1, 0], [-1.6, 3.3, 0], 0.2);          // Pfosten
    kapsel('leib', N.koerper, [1.45, -0.1, 0], [1.6, 3.3, 0], 0.2);
    for (const s of ['l', 'r']) {
      kapsel('leib', N['bein_' + s + '_o'], [0, -0.15, 0], [0, -1.6, 0], 0.32);
      kapsel('leib', N['bein_' + s + '_u'], [0, -0.3, 0], [0, -1.7, 0], 0.3);
    }
    kapsel('leib', N.arm_l_o, [0, -0.1, 0], [0, -2.0, 0], 0.3);
    kapsel('leib', N.arm_l_u, [0, -0.2, 0], [0, -2.3, 0], 0.5);                // Hammer
    kapsel('leib', N.arm_r_o, [0, -0.1, 0], [0, -1.7, 0], 0.3);
    kapsel('leib', N.kanone, [0, -0.2, 0], [0, -2.5, 0], 0.36);
    kugel('knie_l', N.knie_l, [0, 0, 0.2], 0.45);
    kugel('knie_r', N.knie_r, [0, 0, 0.2], 0.45);
    kugel('kern', N.kern, [0, 0, 0.5], 0.82);
    kugel('pulver', N.pulver, [0, 0, 0], 0.52);
    for (let i = 0; i < 4; i++) kugel('siegel_' + i, N['siegel_' + i], [0, 0.04, 0], 0.36);
    for (const d of D) {
      const halb = d.art === 'kapsel' ? d.a.distanceTo(d.b) / 2 : 0;
      const desc = (d.art === 'kapsel' ? R.ColliderDesc.capsule(halb, d.r) : R.ColliderDesc.ball(d.r)).setTranslation(0, -60, 0).setCollisionGroups(GRUPPE_GEGNER);
      d.c = this.welt.createCollider(desc);
      this.handles.set(d.c.handle, { puppe: this.ziel[d.ziel], teil: 'rumpf' });
    }
    this.coll = D;
  }
  colliderNachfuehren() {
    const A = V(), B = V(), q = new T.Quaternion(), Y = V(0, 1, 0);
    for (const d of this.coll) {
      const z = this.ziel[d.ziel];
      const an = !this.tot && !z.tot && (d.ziel !== 'kern' || this.kernOffen) && d.knoten.parent;
      d.c.setEnabled(!!an);
      if (!an) continue;
      d.knoten.localToWorld(A.copy(d.a));
      if (d.art === 'kapsel') {
        d.knoten.localToWorld(B.copy(d.b));
        const m = A.clone().add(B).multiplyScalar(0.5);
        q.setFromUnitVectors(Y, B.sub(A).normalize());
        d.c.setTranslation({ x: m.x, y: m.y, z: m.z }); d.c.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
      } else d.c.setTranslation({ x: A.x, y: A.y, z: A.z });
    }
  }

  // ---------- Leiste oben in der Mitte (Name, Leben, Schwachstellen) ----------
  leisteBauen() {
    const d = document.createElement('div'); d.id = 'bossleiste';
    d.innerHTML = `<span>${W.titel}</span><b><i class="nach"></i><i class="wert"></i><em></em></b>
      <div class="punkte"><u>Knie <q data-t="knie_l"></q><q data-t="knie_r"></q></u><u>Pulver <q data-t="pulver"></q></u><u>Siegel <q data-t="siegel_0"></q><q data-t="siegel_1"></q><q data-t="siegel_2"></q><q data-t="siegel_3"></q></u></div>`;
    document.body.appendChild(d);
    this.leiste = d; this.leisteWert = d.querySelector('.wert'); this.leisteNach = d.querySelector('.nach');
    this.punkte = [...d.querySelectorAll('q')];
    this.anzeige = 1; this.nach = 1;
  }

  // ---------- Warnzeichen (jeder zeichnet sie selbst aus dem Zustand): Kreis des Hiebs, Ring des Schlags, Bahnen von Kanone und Ansturm ----------
  warnBauen() {
    const Z = this.fx.zeichen, w = this.warn = {};
    w.kreis = Z.neu({ art: 'warn', r: W.hieb.radius });
    w.ring = Z.neu({ art: 'welle', farbe: '#e0a050' });
    w.bahn = Z.neu({ art: 'bahn', breite: W.ansturm.breite * 2, laenge: W.ansturm.weite });
    w.schuss = Z.neu({ art: 'bahn', breite: W.schuss.breite * 2 });
  }

  // ---------- Zurücksetzen (Beginn, alle tot oder weit weg) ----------
  zuruecksetzen(erst = false) {
    this.leben = this.lebenMax = W.leben * (1 + W.mehrSpieler * Math.max(0, this.spieler - 1));
    this.anzeige = this.nach = 1;
    this.zustand = 'ruht'; this.zt = 0; this.phase2 = false; this.tot = false; this.kampf = false;
    this.p.copy(this.start); this.pAlt.copy(this.p); this.blick = this.startBlick; this.v.set(0, 0, 0); this.vGlatt.set(0, 0, 0);
    for (const n of TEILE) { const z = this.ziel[n]; z.tot = false; z.leuchten = 0; }
    this.ziel.knie_l.wert = this.ziel.knie_r.wert = W.knie; this.ziel.knie_l.voll = this.ziel.knie_r.voll = W.knie;
    this.ziel.pulver.wert = this.ziel.pulver.voll = W.pulver;
    for (let i = 0; i < 4; i++) { const z = this.ziel['siegel_' + i]; z.wert = z.voll = W.siegel; this.N['siegel_' + i].visible = true; }
    this.ziel.kern.wert = 1;
    this.kanoneDa = true; this.scherbeDa = true; this.nassBis = 0; this.offenBis = 0; this.langsamBis = 0;
    this.hiebT = 1.2; this.schlagT = 4; this.schussT = 3; this.ansturmT = 4; this.rufT = W.rufen.erst;
    this.fernT = 0; this.totT = 0; this.hieb = null; this.ring = null; this.schuss = null; this.sturm = null; this.zielH = null;
    for (const n of ['scherbe', 'kanone']) {
      const r = this.ruhe[n], k = this.N[n];
      if (k.parent !== r.eltern) r.eltern.add(k);
      k.position.copy(r.p); k.quaternion.copy(r.q); k.userData.fall = null;
    }
    this.fuesse = ['l', 'r'].map((s, i) => ({ s, i, p: this.fussHeim(i, V()), von: V(), nach: V(), t: 1, dauer: 0.6 }));
    this.haltung ??= new GlockenPose(this.N, this.beinRuhe); this.haltung.neu();
    this.leiste?.classList.remove('an');
    if (!erst && this.gruppe && this.gegner.lauern) this.gegner.lauern(this.gruppe);
    this.posieren(0);
  }

  // ---------- Hilfen ----------
  get besiegt() { return this.tot; }
  get kernOffen() { return !this.tot && (this.phase2 || this.kernTief); }
  get kernTief() { return ['knien', 'stecken', 'taumeln'].includes(this.zustand) || this.offenBis > this.uhr; }
  get siegelHeil() { let n = 0; for (let i = 0; i < 4; i++) if (!this.ziel['siegel_' + i].tot) n++; return n; }
  get gast() { return this.netz?.rolle === 'gast'; }
  vorn(b = this.blick) { return V(Math.sin(b), 0, Math.cos(b)); }
  welt2(lx, lz, b = this.blick, p = this.p) { const c = Math.cos(b), s = Math.sin(b); return V(p.x + lx * c + lz * s, p.y, p.z - lx * s + lz * c); }
  fussHeim(i, out) { const q = this.welt2(i === 0 ? -0.82 : 0.82, 0.12); return out.set(q.x, this.hoehe(q.x, q.z), q.z); }
  imFeld(x, z, rand = 0) { const F = this.feld; return x > F.x0 + rand && x < F.x1 - rand && z > F.z0 + rand && z < F.z1 - rand; }
  ton(n, o = {}) {
    toene.spiele(n, { p: this.p, ...o });
    if (!this.gast && this.netz?.rolle === 'wirt') this.ev.push([n, r2(o.pegel ?? 1), r2(o.tief ?? 0)]);
  }
  helden(ctx) {
    return this.gegner._helden || [{ id: null, fuss: ctx.fuss, tot: ctx.heldTot }];
  }
  treffen(h, schaden, richtung, wucht, schwer = true) {
    this.gegner.beiTreffer?.({ schaden: Math.round(schaden * (0.9 + Math.random() * 0.2)), richtung: richtung.clone().setY(0).normalize(), wucht, schwer, von: null, ziel: h.id ?? null });
  }
  amBoden(h) { return h.fuss.y - this.hoehe(h.fuss.x, h.fuss.z) < 0.45; }
  setze(z, t = 0) { if (this.zustand !== z) { this.zustand = z; this.zt = t; } }

  // ---------- Je Schritt (vor welt.step): rechnen oder dem Stand folgen ----------
  bewegen(dt, ctx) {
    if (!this.obj) return;
    this.bild_++;
    this.uhr = (this.uhr || 0) + dt;
    this.pAlt.copy(this.p);
    if (this.gast) this.folgen(dt);
    else this.rechnen(dt, ctx);
    if (dt > 0) { this.v.copy(this.p).sub(this.pAlt).divideScalar(dt); this.vGlatt.lerp(this.v, Math.min(1, dt * 6)); }
    this.posieren(dt);
    this.colliderNachfuehren();
    this.zieleNachfuehren();
  }

  rechnen(dt, ctx) {
    const H = this.helden(ctx), lebend = H.filter(h => !h.tot);
    this.spielerZahl(H.length);
    this.zt += dt;
    for (const k of ['hiebT', 'schlagT', 'schussT', 'ansturmT', 'rufT']) this[k] -= dt * (this.phase2 ? 1.25 : 1);
    if (this.zustand === 'tot') return;
    // wach werden: Auslöser, Nähe im Hof oder getroffen
    if (this.zustand === 'ruht') {
      const am = lebend.some(h => this.ausloeser.some(a => Math.hypot(h.fuss.x - a.p[0], h.fuss.z - a.p[2]) < a.r && Math.abs(h.fuss.y - a.p[1]) < 5)
        || (this.imFeld(h.fuss.x, h.fuss.z, -1) && Math.hypot(h.fuss.x - this.p.x, h.fuss.z - this.p.z) < (this.M.wach ?? 15)));
      if (am) this.erwachen();
      else return;
    }
    // zurück: alle gefallen (2,5 s) oder alle weit weg vom Hof (6 s)
    const weg = lebend.every(h => !this.imFeld(h.fuss.x, h.fuss.z, -14));
    if (!lebend.length) { if ((this.totT += dt) > 2.5) { this.zuruecksetzen(); this.gegner.meldung = { text: W.titel, unter: 'ruht wieder' }; return; } }
    else this.totT = 0;
    if (weg && lebend.length) { if ((this.fernT += dt) > 6) { this.zuruecksetzen(); return; } }
    else this.fernT = 0;
    // Ziel: der nächste lebende Held (bleibt, solange er nicht deutlich weiter weg ist als ein anderer)
    const ab = h => Math.hypot(h.fuss.x - this.p.x, h.fuss.z - this.p.z);
    let ziel = this.zielH && !this.zielH.tot && H.includes(this.zielH) ? this.zielH : null;
    const naechster = lebend.slice().sort((a, b) => ab(a) - ab(b))[0] || null;
    if (!ziel || (naechster && ab(naechster) < ab(ziel) - 4)) ziel = naechster;
    this.zielH = ziel;
    if (!ziel) return;
    this.zielP = ziel.fuss;
    const d = ab(ziel), winkel = wd(Math.atan2(ziel.fuss.x - this.p.x, ziel.fuss.z - this.p.z), this.blick);
    const Z = this.zustand, t = this.zt;
    const drehen = (soll, faktor = 1) => { const w = wd(soll, this.blick), m = W.drehen * faktor * dt; this.blick += klemm(w, -m, m); };
    const zuZiel = () => Math.atan2(ziel.fuss.x - this.p.x, ziel.fuss.z - this.p.z);

    if (Z === 'erwacht') { drehen(zuZiel(), 0.6); if (t > 2.3) this.setze('gehen'); return; }
    if (Z === 'phase') { if (t > 2.6) this.setze('gehen'); return; }
    if (Z === 'knien') { if (t > W.knien) this.setze('aufstehen'); return; }
    if (Z === 'aufstehen') {
      if (t > 1.3) { for (const s of ['knie_l', 'knie_r']) { const k = this.ziel[s]; k.tot = false; k.wert = W.knie * W.knieWieder; } this.setze('gehen'); }
      return;
    }
    if (Z === 'taumeln') { if (t > W.taumeln) this.setze('gehen'); return; }
    if (Z === 'stecken') { if (t > W.ansturm.stecken) { this.setze('gehen'); this.ansturmT = W.ansturm.pause; } return; }

    if (Z === 'gehen') {
      drehen(zuZiel());
      const hinkt = this.ziel.knie_l.tot || this.ziel.knie_r.tot || this.langsamBis > this.uhr;
      if (d > W.nah) {
        const tempo = (hinkt ? W.hinken : W.gehen) * glatt((Math.PI / 2 - Math.abs(winkel)) / 0.8);
        const vor = this.vorn().multiplyScalar(tempo * dt);
        // Rand des Hofs je Achse: er gleitet daran entlang, und nach innen geht es immer. Vorher blieb er nach einem Ansturm (der endet
        // 1,0 m vor dem Rand, gehen durfte er erst ab 1,2 m) für den Rest des Kampfs dort stehen.
        const F = this.feld, gut = (neu, alt, von, bis) => (neu > von && neu < bis) || Math.abs(neu - (von + bis) / 2) < Math.abs(alt - (von + bis) / 2);
        if (gut(this.p.x + vor.x, this.p.x, F.x0 + 1.2, F.x1 - 1.2)) this.p.x += vor.x;
        if (gut(this.p.z + vor.z, this.p.z, F.z0 + 1.2, F.z1 - 1.2)) this.p.z += vor.z;
      }
      const hiebOk = this.hiebT <= 0 && d < W.hieb.weite && Math.abs(winkel) < W.hieb.winkel;
      const naheAlle = lebend.some(h => ab(h) < W.schlag.weite && this.amBoden(h));
      if (hiebOk) this.hiebBeginnen(ziel);
      else if (this.schlagT <= 0 && naheAlle && (d < 4 || Math.abs(winkel) > 1.2 || this.hiebT > 0.5)) this.setze('schlag');
      else if (this.phase2 && this.ansturmT <= 0 && d > 7 && d < 26 && Math.abs(winkel) < 0.35) this.ansturmBeginnen(ziel);
      else if (this.kanoneDa && this.schussT <= 0 && d > W.schuss.min && d < W.schuss.weite && Math.abs(winkel) < 0.7) { this.setze('schuss'); this.schuss = { ziel, a: ziel.fuss.clone().setY(ziel.fuss.y + 1.2), fest: false }; }
      else if (this.rufT <= 0 && this.siegelHeil > 0 && this.gruppe) {
        const auf = this.gruppe.glieder.filter(g => g.aktiv && !g.tot && !(g.platz?.ruf && g.zustand === 'lauern')).length;
        if (auf < this.siegelHeil) this.setze('rufen'); else this.rufT = 3;
      }
      return;
    }
    if (Z === 'hieb') {
      const A = W.hieb;
      if (t < A.warn * 0.6) drehen(zuZiel(), 0.7);
      if (!this.hieb.fertig && t >= A.warn + 0.12) {
        this.hieb.fertig = true;
        const o = this.hieb.ort;
        for (const h of lebend) {
          const dh = Math.hypot(h.fuss.x - o.x, h.fuss.z - o.z);
          if (dh < A.radius + 0.3 && this.amBoden(h)) this.treffen(h, A.schaden, V(h.fuss.x - o.x, 0, h.fuss.z - o.z).add(this.vorn().multiplyScalar(0.5)), A.wucht);
        }
        this.effekte.ring(o.clone().setY(o.y + 0.05), '#c9a46a', A.radius + 0.4, 0.45);
        this.effekte.rauch(o.clone().setY(o.y + 0.3), { n: 10, farbe: '#4a4038', groesse: 1.3, dauer: 1.4, tempo: 2.2 });
        this.effekte.splitter(o.clone().setY(o.y + 0.2), { n: 18, farbe: '#5b5248', tempo: 5, dauer: 0.9, groesse: 0.1 });
        this.ton('hammer_boden', { tief: 4, pegel: 1.3 }); this.ton('erdstoss', { tief: 3, pegel: 0.9 });
        this.fx.wucht?.({ wackeln: 10 });
      }
      if (t > A.warn + 1.0) { this.setze('gehen'); this.hiebT = A.pause; this.hieb = null; }
      return;
    }
    if (Z === 'schlag') {
      const A = W.schlag;
      if (t >= A.warn && !this.ring) {
        this.ring = { mitte: this.p.clone(), getroffen: new Set() };
        this.ton('glocke', { pegel: 1.2 }); this.ton('erdstoss', { tief: 6, pegel: 0.8 });
        this.effekte.ring(this.p.clone().setY(this.p.y + 0.1), '#e8c27a', 3.2, 0.35);
        this.fx.wucht?.({ wackeln: 8 });
      }
      if (this.ring) {
        const r = A.von + (t - A.warn) * A.tempo;
        for (const h of lebend) {
          if (this.ring.getroffen.has(h.id ?? 'ich')) continue;
          const dh = Math.hypot(h.fuss.x - this.ring.mitte.x, h.fuss.z - this.ring.mitte.z);
          if (Math.abs(dh - r) < A.breite / 2 + 0.3 && this.amBoden(h)) { this.ring.getroffen.add(h.id ?? 'ich'); this.treffen(h, A.schaden, V(h.fuss.x - this.ring.mitte.x, 0, h.fuss.z - this.ring.mitte.z), A.wucht); }
        }
        if (r > A.bis) { this.ring = null; this.setze('gehen'); this.schlagT = A.pause; }
      }
      return;
    }
    if (Z === 'schuss') {
      const A = W.schuss, S = this.schuss;
      if (!S || S.ziel.tot) { this.setze('gehen'); this.schussT = 2; this.schuss = null; return; }
      if (t < A.zielen) { drehen(zuZiel(), 0.8); S.a.lerp(S.ziel.fuss.clone().setY(S.ziel.fuss.y + 1.15), Math.min(1, dt * 7)); }
      else if (!S.fest) S.fest = true;
      if (!S.los && t >= A.zielen + A.sperre) { S.los = true; this.feuern(lebend); }
      if (t > A.zielen + A.sperre + 0.9) { this.setze('gehen'); this.schussT = A.pause; this.schuss = null; }
      return;
    }
    if (Z === 'ansturm') {
      const A = W.ansturm, S = this.sturm;
      if (t < A.warn) return;
      if (!S.los) { S.los = true; this.ton('glocke', { pegel: 0.9, tief: 3 }); this.ton('ansturm', { pegel: 1.2, tief: 5 }); }
      const vor = S.r.clone().multiplyScalar(A.tempo * dt);
      const nx = this.p.x + vor.x, nz = this.p.z + vor.z;
      if (!this.imFeld(nx, nz, 1.0)) return this.steckenBleiben(true);
      this.p.x = nx; this.p.z = nz; S.weg += vor.length();
      for (const h of lebend) {
        if (S.getroffen.has(h.id ?? 'ich')) continue;
        if (Math.hypot(h.fuss.x - this.p.x, h.fuss.z - this.p.z) < A.breite && Math.abs(h.fuss.y - this.p.y) < 3) {
          S.getroffen.add(h.id ?? 'ich');
          const seit = V(h.fuss.x - this.p.x, 0, h.fuss.z - this.p.z).normalize();
          this.treffen(h, A.schaden, S.r.clone().add(seit), A.wucht);
        }
      }
      if (S.weg > A.weite) { this.setze('gehen'); this.ansturmT = A.pause; this.sturm = null; }
      return;
    }
    if (Z === 'rufen') {
      if (!this.gerufen && t > 0.8) {
        this.gerufen = true;
        const kopf = this.N.koerper.localToWorld(V(0, 3.6, 0));
        const n = this.gegner.rufenVon?.(this.gruppe, W.rufen.zahl, kopf, this.siegelHeil) || 0;
        if (n) this.ton('blut_ring', { pegel: 0.9 });
      }
      if (t > W.rufen.dauer) { this.gerufen = false; this.setze('gehen'); this.rufT = W.rufen.pause; }
    }
  }

  spielerZahl(n) {
    if (n === this.spieler) return;
    const anteil = this.leben / this.lebenMax;
    this.spieler = n;
    this.lebenMax = W.leben * (1 + W.mehrSpieler * Math.max(0, n - 1));
    this.leben = anteil * this.lebenMax;
  }
  erwachen() {
    this.setze('erwacht'); this.kampf = true;
    this.leiste.classList.add('an');
    this.ton('glocke', { pegel: 1.25, tief: 2 });
    this.effekte.rauch(this.p.clone().setY(this.p.y + 0.5), { n: 12, farbe: '#3b3631', groesse: 1.6, dauer: 1.8, tempo: 1.6 });
    this.gegner.meldung = { text: W.titel, unter: 'Knie brechen, dann in den Kern' };
  }
  hiebBeginnen(ziel) {
    this.setze('hieb');
    const o = this.welt2(W.hieb.ort[0], W.hieb.ort[1]);
    // Ort: zwischen Plan-Ort und Held (nicht hinter ihn)
    const zum = V(ziel.fuss.x - this.p.x, 0, ziel.fuss.z - this.p.z), dz = zum.length();
    if (dz < W.hieb.ort[1]) o.lerp(V(ziel.fuss.x, 0, ziel.fuss.z), 0.5);
    o.y = this.hoehe(o.x, o.z);
    this.hieb = { ort: o, fertig: false };
    this.ton('wuchtschlag', { tief: 6, pegel: 0.8 });
  }
  ansturmBeginnen(ziel) {
    this.setze('ansturm');
    const r = V(ziel.fuss.x - this.p.x, 0, ziel.fuss.z - this.p.z).normalize();
    this.blick = Math.atan2(r.x, r.z);
    this.sturm = { r, weg: 0, getroffen: new Set(), los: false };
  }
  steckenBleiben(rand) {
    this.setze('stecken'); this.sturm = null;
    const o = this.welt2(0, 2.2);
    this.effekte.rauch(o.setY(this.hoehe(o.x, o.z) + 0.5), { n: 14, farbe: '#4a4038', groesse: 1.6, dauer: 1.6, tempo: 2.4 });
    this.effekte.splitter(o.clone(), { n: 20, farbe: '#6b5f52', tempo: 5, dauer: 1, groesse: 0.12 });
    this.ton(rand ? 'einschlag_stein' : 'erdstoss', { tief: 4, pegel: 1.2 }); this.ton('glocke', { tief: 5, pegel: 0.7 });
    this.fx.wucht?.({ wackeln: 9 });
    this.gegner.meldung = { text: 'Er steckt fest', unter: 'Der Kern liegt offen' };
  }
  feuern(lebend) {
    const A = W.schuss, S = this.schuss;
    const m = this.N.muendung.getWorldPosition(V());
    const r = S.a.clone().sub(m).normalize();
    if (this.nassBis > this.uhr) {
      this.effekte.rauch(m.clone(), { n: 6, farbe: '#77736c', groesse: 0.6, dauer: 1.2, tempo: 0.8 });
      this.ton('schuss_pistole', { tief: 9, pegel: 0.35 });
      this.gegner.meldung = { text: 'Die Lunte ist nass', unter: 'Die Kanone versagt' };
      return;
    }
    // bis zur ersten Wand oder zum Boden (ohne Gegner und den Glockenleib selbst)
    let weite = A.weite;
    const h = this.welt.castRay(new R.Ray({ x: m.x, y: m.y, z: m.z }, { x: r.x, y: r.y, z: r.z }), A.weite, true, undefined, OHNE_GEGNER);
    if (h) weite = h.timeOfImpact ?? h.toi ?? weite;
    const e = m.clone().addScaledVector(r, weite);
    for (const h2 of lebend) {
      const brust = h2.fuss.clone().setY(h2.fuss.y + 1.0);
      const u = klemm(brust.clone().sub(m).dot(r), 0, weite);
      if (brust.distanceTo(m.clone().addScaledVector(r, u)) < A.breite) this.treffen(h2, A.schaden, r, A.wucht);
    }
    this.effekte.muendung(m.clone(), r.clone(), 2.6);
    this.effekte.leuchtspur(m.clone(), e.clone(), { farbe: '#ffb15a', tempo: 160, breite: 0.09 });
    this.effekte.feuer(e.clone(), 1.1);
    this.ton('schuss_muskete', { tief: 8, pegel: 1.5 }); toene.spiele('feuerball_einschlag', { p: e, tief: 4, pegel: 1.0 });
    if (this.netz?.rolle === 'wirt') this.ev.push(['feuerball_einschlag', 1, 4, r2(e.x), r2(e.y), r2(e.z)]);
    this.fx.wucht?.({ wackeln: 6 });
  }

  // ---------- Treffer (Ziele-Schnittstelle) ----------
  schaden(z, n, info = {}) { return this.gast ? this.gastAktion('schaden', z, [n, info]) : this.schadenRechnen(z, n, info, this.element()); }
  betaeuben(z, s, boss) { if (this.gast) return this.gastAktion('betaeuben', z, [s, boss]); this.betaeubenRechnen(z, s); }
  nass(z, dauer, faktor) { if (this.gast) return this.gastAktion('nass', z, [dauer, faktor]); if (dauer > 0 && this.kanoneDa && !this.tot) { if (this.nassBis < this.uhr) this.fx.rauch?.(this.N.muendung.getWorldPosition(V()), { n: 4, farbe: '#9fb5c0', groesse: 0.5, dauer: 1, tempo: 0.6 }); this.nassBis = this.uhr + W.nass; } }
  versenken(z, tief, dauer) { if (this.gast) return this.gastAktion('versenken', z, [tief, dauer]); if (tief > 0) this.festhalten(); }
  halten(z, s) { if (this.gast) return this.gastAktion('halten', z, [s]); this.festhalten(); }
  langsam(z, dauer) { if (this.gast) return this.gastAktion('langsam', z, [dauer]); this.langsamBis = Math.max(this.langsamBis, this.uhr + dauer); }
  stoss() {} zug() {} schub() {} hoch() {}
  festhalten() { if (this.zustand === 'ansturm' && this.zt >= W.ansturm.warn) this.steckenBleiben(false); }
  betaeubenRechnen(z, s) {
    if (this.tot || s < 1 || !['gehen', 'hieb', 'schuss', 'rufen', 'schlag'].includes(this.zustand)) return;
    // Überladung (Dunkle Blitze): er taumelt, der Kern liegt offen
    this.schuss = null; this.hieb = null; this.ring = null; this.gerufen = false;
    this.setze('taumeln');
    this.gegner.meldung = { text: 'Er taumelt', unter: 'Der Kern liegt offen' };
  }
  // Gast: Treffer sofort zeigen, beim Gastgeber anwenden (gegnernetz.aktionNehmen → aktion)
  gastAktion(m, z, args) {
    const N = this.netz, packen = N?.packen;
    if (!N || !packen || this.tot) return null;
    N.aktionen.push({ gb: 1, m, z: z.name, l: packen(args), e: this.element() });
    if (m !== 'schaden') return null;
    const [n, info = {}] = args;
    const echt = this.teilSchaden(z, n, info, this.element(), true);
    z.leuchten = Math.max(z.leuchten, info.leuchten ?? 1);
    return { xp: echt };
  }
  aktion(a) {
    const z = this.ziel[a.z]; if (!z) return;
    const args = this.netz.auspacken(a.l);
    if (a.m === 'schaden') this.schadenRechnen(z, args[0], args[1] || {}, a.e);
    else if (a.m === 'betaeuben') this.betaeubenRechnen(z, args[0]);
    else if (this[a.m]) this[a.m](z, ...args);
  }
  // Schaden je Teil: liefert, was vom Leben abgeht (vorher = nur rechnen, nichts brechen: Vorhersage des Gastes)
  teilSchaden(z, n, info, element, vorher = false) {
    const gift = info.art === 'gift' || info.art === 'brand' && element === 'gift';
    if (gift) n *= W.gift;
    if (info.art === 'schuss' && z.name !== 'leib') n *= W.kugel;
    let leben = 0;
    if (z.name === 'leib') leben = n * (gift ? W.giftPanzer : W.panzer);
    else if (z.name === 'kern') leben = n * W.kern * (element === 'wasser' ? W.kernWasser : 1);
    else if (z.name.startsWith('knie')) { leben = n * W.knieAnteil; if (!vorher) z.wert -= n; }
    else if (z.name === 'pulver') { if (!vorher) z.wert -= n; }
    else if (z.name.startsWith('siegel')) { if (!vorher) z.wert -= n; }
    leben = lebenEinmal(this.gruppen, z.name, n, info.art, leben, this.uhr || 0);   // Fläche trifft mehrere Teile: das Leben nur einmal
    if (vorher) { this.leben -= leben; this.vorhersage = { leben: this.leben, bis: performance.now() + 900 }; }
    return leben;
  }
  schadenRechnen(z, n, info, element) {
    if (this.tot || z.tot) return null;
    if (this.zustand === 'ruht') this.erwachen();
    const leben = this.teilSchaden(z, n, info, element);
    z.leuchten = Math.max(z.leuchten, info.leuchten ?? 1);
    if (z.name.startsWith('knie') && z.wert <= 0) this.knieBricht(z);
    if (z.name === 'pulver' && (z.wert <= 0 || element === 'feuer')) this.pulverExplodiert();
    if (z.name.startsWith('siegel') && z.wert <= 0) this.siegelBricht(z);
    const echt = Math.min(leben, Math.max(0, this.leben));
    this.leben -= leben;
    if (!this.phase2 && this.leben <= this.lebenMax * 0.5 && this.leben > 0) this.phaseZwei();
    if (this.leben <= 0) { this.sterben(); return { xp: echt + W.xp, besiegt: true }; }
    return { xp: echt };
  }
  knieBricht(z) {
    z.tot = true; z.wert = 0;
    const p = z.rumpf.clone();
    this.effekte.splitter(p.clone(), { n: 40, farbe: '#6b4a2e', tempo: 5, dauer: 0.9, groesse: 0.1, stoff: 'holz' });
    this.effekte.funken(p.clone(), '#ffb15a', 12, 4, 0.4);
    this.ton('einschlag_holz', { pegel: 1.2, tief: 3 }); this.ton('block', { tief: 4, pegel: 0.8 });
    if (this.ziel.knie_l.tot && this.ziel.knie_r.tot && !this.tot) {
      this.schuss = null; this.hieb = null; this.ring = null; this.sturm = null; this.gerufen = false;
      this.setze('knien');
      this.ton('erdstoss', { tief: 6, pegel: 1.2 });
      this.gegner.meldung = { text: 'Er bricht ein', unter: 'Jetzt in den Kern' };
    } else this.gegner.meldung = { text: 'Ein Knie bricht', unter: 'Er hinkt' };
  }
  pulverExplodiert() {
    const z = this.ziel.pulver;
    if (z.tot) return;
    z.tot = true; z.wert = 0;
    const p = this.N.pulver.getWorldPosition(V());
    this.effekte.feuer(p.clone(), 2.6, { dauer: 2.1, erde: false, welle: 0 });
    this.effekte.rauch(p.clone(), { n: 12, farbe: '#3b3631', groesse: 1.8, dauer: 2.4, tempo: 2.6 });
    this.effekte.ring(this.p.clone().setY(this.p.y + 0.1), '#ff8a3c', W.pulverRadius, 0.5);
    this.ton('feuerball_einschlag', { tief: 3, pegel: 1.5 }); this.ton('glocke', { tief: 4, pegel: 0.9 });
    this.fx.wucht?.({ wackeln: 14 });
    for (const h of (this.gegner._helden || [])) {
      if (h.tot) continue;
      const d = Math.hypot(h.fuss.x - p.x, h.fuss.z - p.z);
      if (d < W.pulverRadius) this.treffen(h, W.pulverHeld, V(h.fuss.x - p.x, 0, h.fuss.z - p.z), 2.0);
    }
    this.leben -= W.pulverSchaden;
    this.kanoneAb();
    this.gegner.meldung = { text: 'Das Pulver geht hoch', unter: 'Die Kanone ist ab' };
    if (this.leben <= 0) this.sterben();
    else if (!this.phase2 && this.leben <= this.lebenMax * 0.5) this.phaseZwei();
  }
  kanoneAb() {
    if (!this.kanoneDa) return;
    this.kanoneDa = false; this.schuss = null;
    if (this.zustand === 'schuss') this.setze('gehen');
    this.abfallen(this.N.kanone, this.welt2(1, 0).sub(this.p).setY(0).normalize(), 1.35, 1.6, 0.35);
  }
  siegelBricht(z) {
    z.tot = true; z.wert = 0;
    const k = this.N['siegel_' + z.name.slice(-1)], p = k.getWorldPosition(V());
    k.visible = false;
    this.effekte.splitter(p.clone(), { n: 26, farbe: '#ff3a2c', tempo: 4, dauer: 0.8, groesse: 0.055, stoff: 'glut' });
    this.effekte.blitz(p.clone(), '#ff5a5a', 1.6, 0.2);
    this.ton('block', { tief: -3, pegel: 0.9 });
    this.leben -= W.siegelSchaden;
    const rest = this.siegelHeil;
    this.gegner.meldung = { text: 'Ein Siegel bricht', unter: rest ? 'Noch ' + rest : 'Er ruft keine Toten mehr' };
    if (this.leben <= 0) this.sterben();
    else if (!this.phase2 && this.leben <= this.lebenMax * 0.5) this.phaseZwei();
  }
  phaseZwei() {
    this.phase2 = true;
    if (!['knien', 'stecken', 'tot'].includes(this.zustand)) { this.schuss = null; this.hieb = null; this.ring = null; this.sturm = null; this.gerufen = false; this.setze('phase'); }
    this.scherbeAb();
    this.ton('glocke', { pegel: 1.3, tief: -2 }); this.ton('einschlag_stein', { pegel: 1.1, tief: 2 });
    this.gegner.meldung = { text: 'Die Glocke springt', unter: 'Der Kern liegt offen, er stürmt' };
  }
  scherbeAb() {
    if (!this.scherbeDa) return;
    this.scherbeDa = false;
    this.abfallen(this.N.scherbe, this.vorn(), 1.5, 2.4, 0.45);
    const p = this.N.scherbe.getWorldPosition(V());
    this.fx.splitter?.(p, { n: 26, farbe: '#7a5a2e', tempo: 5, dauer: 1.1, groesse: 0.09 });
    this.fx.funken?.(p, '#ffb15a', 18, 5, 0.5);
  }
  // Teil löst sich und kippt in Richtung r (waagrecht) um kipp rad, landet weite m weiter, Ursprung dann hoch m über dem Boden
  abfallen(k, r, kipp, weite, hoch) {
    this.szene.attach(k);
    const achse = V(r.z, 0, -r.x).normalize();   // oben × r: Drehung kippt die Hochachse nach r
    const von = k.position.clone(), q0 = k.quaternion.clone();
    const nach = von.clone().addScaledVector(r, weite);
    nach.y = this.hoehe(nach.x, nach.z) + hoch;
    const q1 = new T.Quaternion().setFromAxisAngle(achse, kipp).multiply(q0);
    k.userData.fall = { von, nach, q0, q1, t: 0, dauer: 0.75 + Math.random() * 0.2, liegt: false };
  }
  fallen(dt) {
    for (const n of ['scherbe', 'kanone']) {
      const k = this.N[n], f = k.userData.fall;
      if (!f || f.liegt) continue;
      f.t += dt / f.dauer;
      const u = Math.min(1, f.t), fall = u * u;                       // wie im freien Fall: erst langsam, dann schnell
      k.position.lerpVectors(f.von, f.nach, fall);
      k.position.y += Math.sin(Math.PI * u) * 0.25;
      k.quaternion.slerpQuaternions(f.q0, f.q1, fall);
      if (f.t >= 1) {
        f.liegt = true;
        this.fx.rauch?.(k.position.clone(), { n: 8, farbe: '#4a4038', groesse: 1.2, dauer: 1.4, tempo: 1.6 });
        toene.spiele('einschlag_stein', { p: k.position, pegel: 0.9, tief: 3 });
      }
    }
  }
  sterben() {
    if (this.tot) return;
    this.tot = true; this.leben = 0;
    this.schuss = null; this.hieb = null; this.ring = null; this.sturm = null;
    this.setze('tot');
    for (const n of TEILE) this.ziel[n].tot = true;
    this.scherbeAb();
    this.ton('glocke', { pegel: 1.4, tief: -4 }); this.ton('koerper_faellt', { pegel: 1.3, tief: 8, nach: 0.8 }); this.ton('erdstoss', { pegel: 1.3, tief: 8, nach: 1.6 });
    this.effekte.rauch(this.p.clone().setY(this.p.y + 2), { n: 20, farbe: '#2b2a28', groesse: 2.2, dauer: 2.6, tempo: 1.6 });
    // die gerufenen Toten fallen mit ihm
    if (this.gruppe) for (const g of this.gruppe.glieder) if (g.aktiv && !g.tot && !(g.platz?.ruf && g.zustand === 'lauern')) this.gegner.sterben?.(g, V(0, 0, 1));
    this.gegner.meldung = { text: 'Der Glockenleib fällt', unter: 'Der Werkstatthof ist frei' };
  }

  // ---------- Stand für die Gäste (gegnernetz.standTeil) und Übernahme beim Gast ----------
  stand() {
    const z = this.ziel, b = n => (z[n].tot ? 0 : Math.max(1, Math.round(z[n].wert / z[n].voll * 100)));
    const S = this.schuss, H = this.hieb, Rg = this.ring, St = this.sturm;
    const e = {
      s: ZUSTAND.indexOf(this.zustand), t: r2(this.zt), p: [r2(this.p.x), r2(this.p.y), r2(this.p.z)], b: r2(this.blick), l: Math.round(this.leben), lm: Math.round(this.lebenMax),
      k: [b('knie_l'), b('knie_r'), b('pulver'), b('siegel_0'), b('siegel_1'), b('siegel_2'), b('siegel_3')],
      f: (this.phase2 ? 1 : 0) | (this.kanoneDa ? 2 : 0) | (this.kampf ? 4 : 0) | (this.nassBis > this.uhr ? 8 : 0) | (this.offenBis > this.uhr ? 16 : 0),
    };
    if (S) e.a = [r2(S.a.x), r2(S.a.y), r2(S.a.z)];
    if (H) e.o = [r2(H.ort.x), r2(H.ort.y), r2(H.ort.z)];
    if (Rg) e.r = [r2(Rg.mitte.x), r2(Rg.mitte.y), r2(Rg.mitte.z)];
    if (St) e.d = [r2(St.r.x), r2(St.r.z)];
    if (this.ev.length) { e.e = this.ev; this.ev = []; }
    return e;
  }
  standNehmen(e) {
    this.letzterStand = e; this.standZeit = performance.now();
    for (const t of e.e || []) toene.spiele(t[0], { p: t[3] != null ? V(t[3], t[4], t[5]) : this.p, pegel: t[1], tief: t[2] });
  }
  folgen(dt) {
    const e = this.letzterStand;
    if (!e) return;
    if (e._neu !== this.standZeit) {
      e._neu = this.standZeit;
      const z = ZUSTAND[e.s] || 'ruht';
      if (z !== this.zustand || Math.abs(e.t - this.zt) > 0.25) { this.zustand = z; this.zt = e.t; }
      const kampf = !!(e.f & 4);
      if (kampf && !this.kampf) { this.kampf = true; this.leiste.classList.add('an'); }
      if (!kampf && this.kampf && z === 'ruht') this.zuruecksetzen(true);
      const phase2 = !!(e.f & 1);
      if (phase2 && !this.phase2) { this.phase2 = true; this.scherbeAb(); }
      if (!(e.f & 2) && this.kanoneDa) { this.kanoneDa = false; this.abfallen(this.N.kanone, this.welt2(1, 0).sub(this.p).setY(0).normalize(), 1.35, 1.6, 0.35); }
      this.nassBis = e.f & 8 ? this.uhr + 0.5 : 0; this.offenBis = e.f & 16 ? this.uhr + 0.5 : 0;
      ['knie_l', 'knie_r', 'pulver', 'siegel_0', 'siegel_1', 'siegel_2', 'siegel_3'].forEach((n, i) => {
        const Z = this.ziel[n], w = e.k[i];
        Z.tot = w === 0; Z.wert = w / 100 * Z.voll;
        if (n.startsWith('siegel')) this.N[n].visible = !Z.tot;
      });
      this.lebenMax = e.lm;
      const v = this.vorhersage, neu = v && performance.now() < v.bis ? Math.min(e.l, v.leben) : e.l;
      this.leben = neu;
      if (z === 'tot' && !this.tot) { this.tot = true; for (const n of TEILE) this.ziel[n].tot = true; this.scherbeAb(); }
      this.schuss = e.a ? { a: V(...e.a), fest: this.zt >= W.schuss.zielen } : null;
      this.hieb = e.o ? { ort: V(...e.o) } : null;
      this.ring = e.r ? { mitte: V(...e.r) } : null;
      this.sturm = e.d ? { r: V(e.d[0], 0, e.d[1]) } : null;
      this.zielP = this.schuss ? this.schuss.a : null;
      this.sollP = V(...e.p); this.sollB = e.b;
    } else this.zt += dt;
    if (this.sollP) { this.p.lerp(this.sollP, Math.min(1, dt * 10)); this.blick += wd(this.sollB, this.blick) * Math.min(1, dt * 10); }
  }

  // ---------- Bild: Pose, Gang, Kanone, Warnzeichen, Leiste ----------
  // Die Kurven je Zustand, Trägheit, Federn und Pendel stehen in glockenpose.js
  posieren(dt) {
    const N = this.N, Z = this.zustand, t = this.zt, H = this.haltung;
    this.obj.position.copy(this.p); this.obj.rotation.set(0, this.blick, 0);
    const steht = ['knien', 'stecken', 'tot', 'ruht'].includes(Z);
    if (dt > 0) { this.gang(dt, !steht); this.knieen(dt); this.zuckt(); }
    const dreh = dt > 0 && this.blickVor != null ? wd(this.blick, this.blickVor) / dt : 0; this.blickVor = this.blick; this.dreh = (this.dreh || 0) + (dreh - (this.dreh || 0)) * Math.min(1, dt * 5);
    // Hieb: der Körper dreht sich zum Aufschlagort
    let zielG = 0; if (Z === 'hieb' && this.hieb) { const o = this.hieb.ort; zielG = klemm(wd(Math.atan2(o.x - this.p.x, o.z - this.p.z), this.blick) - Math.atan2(W.hieb.ort[0], W.hieb.ort[1]), -0.4, 0.4); }
    const Q = H.rechnen(dt, { Z, t, uhr: this.uhr || 0, fuesse: this.fuesse, tempo: this.vGlatt.length(), dreh: this.dreh, nass: this.nassBis > this.uhr, zielG });
    N.koerper.position.set(Q.x, Q.h, Q.z);
    N.koerper.rotation.set(Q.n, Q.g, Q.r, 'YXZ');
    H.schwingen(dt, N.koerper);
    // Arme
    N.arm_l_o.rotation.set(Q.la, 0, Q.ls);
    N.arm_l_u.rotation.set(Q.lu, 0, 0);
    N.arm_r_o.rotation.set(Q.ra, 0, Q.rs);
    this.obj.updateMatrixWorld(true);
    // Kanone: zielt beim Schuss auf den Punkt, sonst hängt sie
    if (this.kanoneDa && N.kanone.parent === N.arm_r_o) {
      let soll = V(0, -1, 0.12).normalize();
      if (Z === 'schuss' && this.schuss) {
        const e = N.kanone.getWorldPosition(V());
        const r = this.schuss.a.clone().sub(e).normalize();
        const q = N.arm_r_o.getWorldQuaternion(new T.Quaternion()).invert();
        if (H.f.kick[0]) { r.y += H.f.kick[0]; r.normalize(); }   // Rückstoß reißt die Mündung hoch
        soll = r.applyQuaternion(q);
      }
      const qz = new T.Quaternion().setFromUnitVectors(V(0, -1, 0), soll);
      N.kanone.quaternion.slerp(qz, Math.min(1, dt * (Z === 'schuss' ? (H.f.kick[0] > 0.02 ? 30 : 9) : 4)));
      N.kanone.updateMatrixWorld(true);
      this.ueberBoden(N.arm_r_o, N.kanone, -2.6);
    }
    this.ueberBoden(N.arm_l_o, N.arm_l_u, -3.12);
    // Beine
    for (const f of this.fuesse) this.bein(f);
    this.fallen(dt);
    this.zeichnen(dt);
  }
  // Hammer und Kanone liegen auf, statt im Boden zu stecken: der Arm hebt sich nach vorn, bis das Ende den Boden berührt
  ueberBoden(arm, glied, ende) {
    const a = V(), e = V(), boden = this.hoehe(this.p.x, this.p.z);
    for (let i = 0; i < 4; i++) {
      glied.localToWorld(e.set(0, ende, 0)); const tief = boden + 0.02 - e.y; if (tief <= 0.005) return;
      arm.getWorldPosition(a); const weit = Math.max(0.8, Math.hypot(e.x - a.x, e.z - a.z));
      arm.rotation.x -= Math.min(0.5, tief / weit); arm.updateMatrixWorld(true);
    }
  }
  // Knie brechen: die Füße rutschen nach hinten weg, bis die Knie aufschlagen
  knieen(dt) {
    const ab = KNIET[this.zustand]; if (!ab) return;
    const u = klemm(this.zt / ab, 0, 1), lang = this.zustand === 'tot' ? klemm((this.zt - 1.15) / 0.45, 0, 1) : 0;   // im Tod strecken sich die Beine, wenn er kippt
    for (const f of this.fuesse) {
      if (u < 1) f.t = 1;
      const q = this.welt2(f.i === 0 ? -0.86 : 0.86, -0.92 - (f.i ? 0.12 : 0) - lang * 1.0), k = Math.min(1, dt * (this.zt < 0.12 ? 0 : lang ? 12 : 7));
      f.p.x += (q.x - f.p.x) * k; f.p.z += (q.z - f.p.z) * k; f.p.y = this.hoehe(f.p.x, f.p.z) + 0.24 * u;
    }
    if (this.zt - dt < ab && this.zt >= ab) this.staub(8, 9);
    if (this.zustand === 'tot' && this.zt - dt < 1.6 && this.zt >= 1.6) this.staub(16, 12, 2.4);
  }
  staub(n, wackeln, vor = 0.8) {
    const p = this.welt2(0, vor); p.y = this.hoehe(p.x, p.z) + 0.25;
    this.fx.rauch?.(p, { n, farbe: '#4a4038', groesse: 1.4, dauer: 1.5, tempo: 2 });
    const k = this.gegner._helden?.[0]?.fuss; if (k && k.distanceTo(p) < 18) this.fx.wucht?.({ wackeln });
  }
  // Treffer: ein kurzer Ruck, sobald ein Teil aufleuchtet
  zuckt() {
    let s = 0; for (const n of TEILE) s = Math.max(s, this.ziel[n].leuchten);
    if (s > (this.leuchtVor || 0) + 0.15) this.haltung.ruck(klemm(s, 0.3, 1)); this.leuchtVor = s;
  }
  gang(dt, neu = true) {
    const tempo = this.vGlatt.length();
    const dauer = this.zustand === 'aufstehen' ? 0.55 : klemm(0.95 / (0.7 + tempo * 0.55), 0.32, 0.85) * (this.ziel.knie_l.tot || this.ziel.knie_r.tot ? 1.3 : 1);
    for (const f of this.fuesse) {
      if (f.t >= 1) continue;
      f.t = Math.min(1, f.t + dt / f.dauer);
      const u = glatt(f.t);
      f.p.lerpVectors(f.von, f.nach, u);
      f.p.y += fussHoch(f.t) * (0.38 + Math.min(0.5, tempo * 0.08));
      if (f.t >= 1) {
        f.p.copy(f.nach);
        this.haltung.tritt(f.i, 0.55 + Math.min(0.7, tempo * 0.12));
        // Tritt: Staub, dumpfer Schlag, leichtes Wackeln in der Nähe (jeder Spieler selbst)
        this.fx.rauch?.(f.p.clone().setY(f.p.y + 0.15), { n: 3, farbe: '#4a4038', groesse: 0.8, dauer: 1.0, tempo: 0.9 });
        toene.spiele('erdstoss', { p: f.p, pegel: 0.45 + Math.min(0.4, tempo * 0.05), tief: 7, abstand: 0.12 });
        const k = this.gegner._helden?.[0]?.fuss;
        if (k && k.distanceTo(f.p) < 14) this.fx.wucht?.({ wackeln: 2.5 });
      }
    }
    if (!neu || this.fuesse.some(f => f.t < 1)) return;
    // nächster Schritt: der Fuß, der am weitesten von seinem (vorausgesagten) Platz steht
    const vor = this.vGlatt.clone().multiplyScalar(dauer * 0.9);
    let best = null, weit = 0.45;
    for (const f of this.fuesse) {
      const heim = this.fussHeim(f.i, V()).add(vor), a = this.haltung.aus;
      if (this.zustand === 'taumeln' && a.x != null) heim.add(this.welt2(a.x * 1.25, a.z * 1.1).sub(this.p));   // fängt sich mit Schritten
      const d = Math.hypot(heim.x - f.p.x, heim.z - f.p.z);
      if (d > weit && f.i !== this.letzterFuss) { weit = d; best = { f, heim }; }
      else if (d > weit * 1.8) { weit = d; best = { f, heim }; }
    }
    if (!best) return;
    const { f, heim } = best;
    heim.y = this.hoehe(heim.x, heim.z);
    f.von.copy(f.p); f.nach.copy(heim); f.t = 0; f.dauer = dauer;
    this.letzterFuss = f.i;
  }
  // Zwei-Glieder-IK im Körperraum: Knie nach vorn, Fuß flach in Blickrichtung
  bein(f) {
    const N = this.N, s = f.s, o = N['bein_' + s + '_o'], u = N['bein_' + s + '_u'], fu = N['fuss_' + s];
    const ziel = N.koerper.worldToLocal(f.p.clone());
    const huefte = this.beinRuhe[s];
    const D = ziel.sub(huefte);
    const d = klemm(D.length(), 0.3, L1 + L2 - 0.002);
    const Dn = D.normalize();
    const a = Math.acos(klemm((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
    const knick = Math.PI - Math.acos(klemm((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    const vorn = V(0, 0, 1);
    const P = vorn.clone().addScaledVector(Dn, -vorn.dot(Dn));
    if (P.lengthSq() < 1e-6) P.set(0, 0, 1); P.normalize();
    const schenkel = Dn.clone().multiplyScalar(Math.cos(a)).addScaledVector(P, Math.sin(a));
    const y = schenkel.clone().negate();
    const zA = P.clone().addScaledVector(y, -P.dot(y)).normalize();
    const x = V().crossVectors(y, zA);
    o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, zA));
    u.rotation.set(knick, 0, 0);
    o.updateMatrixWorld(true);
    const q = u.getWorldQuaternion(new T.Quaternion()).invert();
    fu.quaternion.copy(q.multiply(new T.Quaternion().setFromEuler(new T.Euler(KNIET[this.zustand] ? 1.15 * klemm(this.zt / KNIET[this.zustand], 0, 1) : fussNick(f.t) + (this.zustand === 'aufstehen' && f.t >= 1 ? 1.15 * klemm((f.p.y - this.hoehe(f.p.x, f.p.z)) / 0.24, 0, 1) : 0), this.blick, 0, 'YXZ'))));
    fu.updateMatrixWorld(true);
  }
  zieleNachfuehren() {
    const N = this.N, z = this.ziel, g = (x, zz) => this.hoehe(x, zz);
    const wp = (k, out = V()) => k.getWorldPosition(out);
    // Leib: Fußpunkt unter der Mitte, Rumpf in der Glocke, Kopf oben am Joch
    const L = z.leib; L.p.copy(this.p); L.rumpf.copy(N.koerper.localToWorld(V(0, 1.6, 0))); L.kopf.copy(N.koerper.localToWorld(V(0, 3.4, 0)));
    for (const s of ['l', 'r']) {
      const K = z['knie_' + s]; wp(N['knie_' + s], K.rumpf); K.kopf.copy(K.rumpf);
      const vor = this.vorn(); K.p.set(K.rumpf.x + vor.x * 0.4, g(K.rumpf.x, K.rumpf.z), K.rumpf.z + vor.z * 0.4);
    }
    const Kn = z.kern; wp(N.kern, Kn.rumpf); Kn.kopf.copy(Kn.rumpf);
    // Kern tief (kniet, steckt, taumelt): auch der Nahkampf erreicht ihn vor der Glocke; sonst nur von fern (oben)
    if (this.kernTief) { const v = this.vorn(); Kn.p.set(Kn.rumpf.x + v.x * 1.4, g(Kn.rumpf.x, Kn.rumpf.z), Kn.rumpf.z + v.z * 1.4); }
    else Kn.p.copy(Kn.rumpf);
    Kn.tot = this.tot || !this.kernOffen;
    const Pu = z.pulver; wp(N.pulver, Pu.rumpf); Pu.kopf.copy(Pu.rumpf); Pu.p.copy(Pu.rumpf);
    for (let i = 0; i < 4; i++) { const S = z['siegel_' + i]; wp(N['siegel_' + i], S.rumpf); S.kopf.copy(S.rumpf); S.p.copy(S.rumpf); }
    this.liste = this.alle.filter(t => !t.tot);
  }
  zeichnen(dt) {
    const Z = this.zustand, t = this.zt, w = this.warn;
    // Hieb: Kreis am Aufschlagort, die Glut wächst bis zum Schlag
    w.kreis.an = Z === 'hieb' && !!this.hieb && t < W.hieb.warn + 0.15;
    if (w.kreis.an) { w.kreis.p.copy(this.hieb.ort); w.kreis.u = klemm(t / W.hieb.warn, 0, 1); }
    // Schlag: Ring über den Boden
    w.ring.an = Z === 'schlag' && !!this.ring && t >= W.schlag.warn;
    if (w.ring.an) {
      w.ring.r = W.schlag.von + (t - W.schlag.warn) * W.schlag.tempo; w.ring.p.copy(this.ring.mitte);
      w.ring.kraft = 1.3 * (1 - glatt((w.ring.r - W.schlag.bis + 3) / 3));
    }
    // Kanone: glühende Bahn am Boden dort, wo die Kugel tief genug fliegt, um zu treffen. Dazu sprüht die Lunte an der Mündung
    w.schuss.an = Z === 'schuss' && !!this.schuss && this.kanoneDa && t < W.schuss.zielen + W.schuss.sperre;
    if (w.schuss.an) {
      const m = this.N.muendung.getWorldPosition(V()), a = this.schuss.a, boden = a.y - 1.15, dx = a.x - m.x, dz = a.z - m.z, weg = Math.hypot(dx, dz) || 1;
      const fall = Math.max(0.05, (m.y - a.y) / weg), vor = Math.min(8, weg - 0.5, Math.max(1.5, (W.schuss.breite + 1 - 1.15) / fall)), nach = klemm(1.15 / fall, 1.5, 5);
      w.schuss.p.set(a.x - dx / weg * vor, boden, a.z - dz / weg * vor); w.schuss.blick = Math.atan2(dx, dz); w.schuss.laenge = vor + nach;
      w.schuss.u = klemm(t / (W.schuss.zielen + W.schuss.sperre), 0, 1);
      if (this.nassBis <= (this.uhr || 0) && Math.random() < dt * (10 + 30 * w.schuss.u)) this.fx.funken?.(m, '#ffb15a', 2, 1.6, 0.5);
    }
    // Ansturm: Bahn auf dem Boden während des Ausholens
    w.bahn.an = Z === 'ansturm' && !!this.sturm && t < W.ansturm.warn;
    if (w.bahn.an) { w.bahn.p.copy(this.p); w.bahn.blick = Math.atan2(this.sturm.r.x, this.sturm.r.z); w.bahn.u = klemm(t / W.ansturm.warn, 0, 1); }
    // Leuchten: Kern (offen hell), Knie (gebrochen aus), Siegel, Lunte; Treffer lassen Teile aufleuchten
    const puls = 0.75 + 0.25 * Math.sin((this.uhr || 0) * 3.1);
    const setz = (n, st) => { for (const g of this.glanz[n] || []) { g.m.emissive.copy(g.basis); g.m.emissiveIntensity = g.st * st; } };
    for (const n of TEILE) { const z = this.ziel[n]; z.leuchten = Math.max(0, z.leuchten - dt * 4); }
    setz('kern', this.tot ? 0.05 : (this.kernOffen ? 1.6 : 0.8) * puls + this.ziel.kern.leuchten);
    setz('riss', this.tot ? 0.03 : (this.kernOffen ? 1.3 : 0.7) * puls + this.ziel.kern.leuchten * 0.6);
    for (const s of ['knie_l', 'knie_r']) setz(s, this.ziel[s].tot ? 0.05 : (0.4 + 0.6 * this.ziel[s].wert / W.knie) * puls + this.ziel[s].leuchten);
    for (let i = 0; i < 4; i++) setz('siegel_' + i, (this.tot ? 0.1 : puls) + this.ziel['siegel_' + i].leuchten);
    setz('pulver', this.nassBis > this.uhr ? 0.1 : puls);
    this.N.pulver.visible = !this.ziel.pulver.tot;   // nach der Explosion sind die Fässer weg
    const l = this.ziel.leib.leuchten ** 2 * 0.35;
    for (const m of this.huelle) m.emissive.setRGB(l, l * 0.55, l * 0.3);
    // Leiste
    if (this.kampf && !this.leiste.classList.contains('an') && !this.tot) this.leiste.classList.add('an');
    const anteil = klemm(this.leben / this.lebenMax, 0, 1);
    this.anzeige += (anteil - this.anzeige) * Math.min(1, dt * 12);
    this.nach = this.nach > this.anzeige ? Math.max(this.anzeige, this.nach - dt * 0.25) : this.anzeige;
    this.leisteWert.style.transform = `scaleX(${this.anzeige.toFixed(4)})`;
    this.leisteNach.style.transform = `scaleX(${this.nach.toFixed(4)})`;
    for (const q of this.punkte) {
      const z = this.ziel[q.dataset.t];
      q.className = z.tot || this.tot ? 'weg' : z.wert < z.voll * 0.5 ? 'halb' : '';
    }
    if (this.tot && (this.totBild = (this.totBild || 0) + dt) > 4) this.leiste.classList.remove('an');
  }
}
