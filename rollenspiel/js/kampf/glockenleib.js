// Der Glockenleib (Akt I, Insel 6 Werkstatthof): großer Gegner aus der Klosterglocke, Kirchenbalken und einer Kanone, vom Zirkel mit
// Ketten, Siegeln und zwei Toten zusammengebunden (konzept/akt1_level/glockenleib.png). Eine eigene Ziele-Gruppe (kampf/ziele.js):
//   leib     Panzer aus Bronze und Balken, nimmt ×0,25
//   kern     Ritualkern in der Glocke, ×1,5; offen, wenn er kniet, taumelt, feststeckt oder die Glocke gesprungen ist (ab der Hälfte)
//   knie_l/r eigene Werte; beide gebrochen → er kniet, der Kern liegt tief (auch für den Nahkampf), danach wachsen sie nach
//   pulver   Fass an der Schulter: Feuer oder genug Schaden → Explosion (Schaden an ihm und ringsum), die Kanone fällt ab
//   siegel_* vier Siegel auf dem Joch: je eines weniger, ein Leib weniger beim Rufen; alle weg, kein Rufen mehr
// Angriffe: Hammer-Hieb (Kreis vor ihm), Glockenschlag (Ring läuft über den Boden: springen), Kanonenschuss (rote Linie, dann Schuss),
// ab der Hälfte Ansturm (bleibt am Rand des Hofs stecken: Kern tief), Rufen (verscharrte Leiber der Gruppe, gegner.rufenVon).
// Elemente: Blitz-Überladung lässt ihn taumeln (Kern offen), Wasser macht die Lunte nass (Kanone versagt), Erde hält den Ansturm auf,
// Feuer zündet das Pulverfass, Gift wirkt kaum (Bronze und Holz).
// Starre Teile aus modelle/gegner/glockenleib.glb (insel6/werkzeug/glockenleib_bau.py), prozedural bewegt: Beine mit zwei Gliedern
// (IK, Knie vorn, Füße setzen Schritte), Arme in Posen, die Kanone zielt. Rechnen: allein oder Gastgeber; Gäste zeigen den Stand
// (gb im Gegner-Stand, netz/gegnernetz.js) und schicken ihre Treffer als Aktion mit gb.
import * as T from 'drei';
import { R, GRUPPE_GEGNER, OHNE_GEGNER } from '../physik.js?v=n0.117';
import * as toene from './toene_datei.js?v=n0.117';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const r2 = x => +(+x).toFixed(2);
const wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
const MODELL = new URL('../../../modelle/gegner/glockenleib.glb', import.meta.url).href;

export const W = {
  titel: 'Der Glockenleib', leben: 1600, mehrSpieler: 0.6,       // je weiterer Spieler +60 % Leben
  panzer: 0.25, kern: 1.5, knieAnteil: 0.5, gift: 0.35, xp: 500,
  knie: 110, knieWieder: 0.75, knien: 6.0,
  pulver: 70, pulverSchaden: 160, pulverRadius: 5.5, pulverHeld: 30,
  siegel: 45, siegelSchaden: 80,
  gehen: 1.5, hinken: 0.95, drehen: 0.95, nah: 5.0,
  hieb: { weite: 6.4, winkel: 0.9, warn: 1.0, schaden: 32, radius: 2.5, pause: 2.4, wucht: 1.8, ort: [-1.4, 4.3] },
  schlag: { weite: 8.5, warn: 0.95, schaden: 22, tempo: 10, von: 1.6, bis: 17, breite: 1.0, pause: 9, wucht: 2.2 },
  schuss: { min: 8, weite: 32, zielen: 1.7, sperre: 0.45, breite: 1.1, schaden: 38, pause: 6.5, wucht: 1.4 },
  ansturm: { warn: 1.0, tempo: 9.5, weite: 26, breite: 2.4, schaden: 30, stecken: 3.5, pause: 10, wucht: 3.0 },
  rufen: { erst: 9, pause: 16, zahl: 2, dauer: 1.7 },
  taumeln: 3.0, nass: 8,
};
const ZUSTAND = ['ruht', 'erwacht', 'gehen', 'hieb', 'schlag', 'schuss', 'ansturm', 'stecken', 'rufen', 'knien', 'aufstehen', 'taumeln', 'phase', 'tot'];
const TEILE = ['leib', 'kern', 'knie_l', 'knie_r', 'pulver', 'siegel_0', 'siegel_1', 'siegel_2', 'siegel_3'];
const L1 = 1.85, L2 = 1.85;   // Oberschenkel, Schienbein (glockenleib_bau.py)

// Posen je Zustand: Hüfthöhe, Nicken (vor +), Rollen, Hammerarm oben [x, z] und Ellbogen, Kanonenarm oben [x, z]
const POSE = {
  ruht: { h: 3.08, n: 0.06, lo: [0.12, -0.12], lu: -0.25, ro: [0.08, 0.12] },
  gehen: { h: 3.12, n: 0.1, lo: [0.0, -0.14], lu: -0.3, ro: [-0.1, 0.14] },
  hiebAuf: { h: 3.35, n: -0.12, lo: [-2.6, -0.22], lu: -0.55, ro: [0.1, 0.2] },
  hiebAb: { h: 2.5, n: 0.4, lo: [-1.02, -0.05], lu: -0.05, ro: [0.25, 0.25] },
  schlagAuf: { h: 3.55, n: -0.16, lo: [-0.5, -0.65], lu: -0.4, ro: [-0.5, 0.65] },
  schlagAb: { h: 2.85, n: 0.12, lo: [0.1, -0.2], lu: -0.2, ro: [0.1, 0.2] },
  schuss: { h: 3.1, n: 0.04, lo: [0.15, -0.15], lu: -0.3, ro: [-1.25, 0.18] },
  ansturmAuf: { h: 3.3, n: -0.22, lo: [0.4, -0.3], lu: -0.4, ro: [0.4, 0.3] },
  ansturm: { h: 2.95, n: 0.38, lo: [-0.7, -0.3], lu: -0.3, ro: [-0.7, 0.3] },
  stecken: { h: 2.2, n: 0.6, lo: [-0.9, -0.2], lu: -0.1, ro: [-0.9, 0.2] },
  rufen: { h: 3.3, n: -0.25, lo: [-0.9, -0.75], lu: -0.5, ro: [-0.9, 0.75] },
  knien: { h: 1.95, n: 0.46, lo: [-0.75, -0.25], lu: -0.15, ro: [-0.55, 0.22] },
  taumeln: { h: 2.95, n: 0.18, lo: [0.2, -0.3], lu: -0.1, ro: [0.2, 0.3] },
  phase: { h: 3.45, n: -0.3, lo: [-0.6, -0.5], lu: -0.4, ro: [-0.6, 0.5] },
  tot: { h: 1.0, n: 1.2, lo: [-0.4, -0.5], lu: 0.0, ro: [-0.4, 0.5] },
};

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
    this.bild_ = 0;
    this.p = this.start.clone(); this.pAlt = this.p.clone(); this.blick = this.startBlick;
    this.v = V(); this.vGlatt = V();
    this.uhr = 0;
  }

  async laden(loader) {
    const s = (await loader.loadAsync(MODELL)).scene;
    this.obj = s;
    const N = this.N = {};
    s.traverse(o => { if (/^gl_/.test(o.name)) N[o.name.slice(3)] = o; });
    s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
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
    const gesehen = new Set();
    s.traverse(o => {
      if (!o.isMesh || gesehen.has(o.material) || !/bronze|holz|kohle|eisen/.test(o.material.name)) return;
      gesehen.add(o.material); o.material.emissive = o.material.emissive || new T.Color(); this.huelle.push(o.material);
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
    if (!document.getElementById('bossstil')) {
      const st = document.createElement('style'); st.id = 'bossstil';
      st.textContent = `#bossleiste { position: fixed; left: 50%; top: 22px; transform: translateX(-50%); display: none; flex-direction: column; align-items: center; gap: 5px; pointer-events: none; user-select: none; z-index: 5; }
#bossleiste.an { display: flex; }
#bossleiste span { font: 400 17px/1 var(--serif, serif); font-variant: small-caps; letter-spacing: .16em; color: #e0414b; text-shadow: 0 1px 3px rgba(0, 0, 0, .95); }
#bossleiste b { position: relative; display: block; width: min(460px, 60vw); height: 10px; background: rgba(6, 6, 6, .78); box-shadow: 0 0 0 1px rgba(0, 0, 0, .8), 0 0 0 2px rgba(176, 141, 60, .22); overflow: hidden; }
#bossleiste b i { position: absolute; inset: 0; transform-origin: left; }
#bossleiste b .nach { background: #e9dcc6; opacity: .7; }
#bossleiste b .wert { background: linear-gradient(180deg, #c4303b, #7a141c); }
#bossleiste b em { position: absolute; left: 50%; top: 0; bottom: 0; width: 1px; background: rgba(233, 220, 198, .55); }
#bossleiste .punkte { display: flex; gap: 14px; font: 400 11px/1 var(--serif, serif); font-variant: small-caps; letter-spacing: .12em; color: #cfc3aa; text-shadow: 0 1px 2px rgba(0, 0, 0, .9); }
#bossleiste .punkte u { text-decoration: none; display: inline-flex; align-items: center; gap: 4px; }
#bossleiste .punkte q { quotes: none; display: inline-block; width: 7px; height: 7px; transform: rotate(45deg); background: #c9a46a; box-shadow: 0 0 4px rgba(201, 164, 106, .7); }
#bossleiste .punkte q.weg { background: #2a2622; box-shadow: none; }
#bossleiste .punkte q.halb { background: #7a5a2e; }`;
      document.head.appendChild(st);
    }
    const d = document.createElement('div'); d.id = 'bossleiste';
    d.innerHTML = `<span>${W.titel}</span><b><i class="nach"></i><i class="wert"></i><em></em></b>
      <div class="punkte"><u>Knie <q data-t="knie_l"></q><q data-t="knie_r"></q></u><u>Pulver <q data-t="pulver"></q></u><u>Siegel <q data-t="siegel_0"></q><q data-t="siegel_1"></q><q data-t="siegel_2"></q><q data-t="siegel_3"></q></u></div>`;
    document.body.appendChild(d);
    this.leiste = d; this.leisteWert = d.querySelector('.wert'); this.leisteNach = d.querySelector('.nach');
    this.punkte = [...d.querySelectorAll('q')];
    this.anzeige = 1; this.nach = 1;
  }

  // ---------- Warnzeichen (jeder zeichnet sie selbst aus dem Zustand): Kreis des Hiebs, Ring des Schlags, Linie der Kanone, Bahn des Ansturms ----------
  warnBauen() {
    const mat = (farbe, o) => new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, forceSinglePass: true, fog: false });
    const flach = o => { o.rotation.x = -Math.PI / 2; o.renderOrder = 2; return o; };
    const w = this.warn = {};
    w.kreis = new T.Group();
    w.kreis.add(flach(new T.Mesh(new T.RingGeometry(W.hieb.radius - 0.1, W.hieb.radius, 64), mat('#c0202c', 0.9))), flach(new T.Mesh(new T.CircleGeometry(1, 48), mat('#c0202c', 0.2))));
    w.ring = flach(new T.Mesh(new T.RingGeometry(0.94, 1, 128), mat('#e8c27a', 0.85)));
    w.ringIn = flach(new T.Mesh(new T.RingGeometry(0.8, 0.94, 128), mat('#9e1c26', 0.5)));
    const lg = new T.BoxGeometry(1, 1, 1); lg.translate(0, 0, 0.5);
    w.linie = new T.Mesh(lg, mat('#ff3030', 0.75)); w.linie.renderOrder = 3;
    const bg = new T.PlaneGeometry(1, 1); bg.translate(0, 0.5, 0);
    w.bahn = flach(new T.Mesh(bg, mat('#c0202c', 0.13)));
    for (const o of Object.values(w)) { o.visible = false; this.szene.add(o); }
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
    this.pose = { ...POSE.ruht, lo: [...POSE.ruht.lo], ro: [...POSE.ruht.ro] };
    this.leiste?.classList.remove('an');
    if (!erst && this.gruppe && this.gegner.lauern) this.gegner.lauern(this.gruppe);
    this.posieren(0);
  }

  // ---------- Hilfen ----------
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
        if (this.imFeld(this.p.x + vor.x, this.p.z + vor.z, 1.2)) this.p.add(vor);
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
    this.effekte.blitz(m.clone(), '#ffb15a', 3.0, 0.2);
    this.effekte.strahl(m.clone(), e.clone(), '#ffb15a', 0.55, 0.3, false);
    this.effekte.rauch(m.clone(), { n: 10, farbe: '#6e6a63', groesse: 1.0, dauer: 1.6, tempo: 1.5, richtung: r.clone() });
    this.effekte.funken(e.clone(), '#ffb15a', 18, 6, 0.6);
    this.effekte.ring(e.clone().setY(this.hoehe(e.x, e.z) + 0.05), '#ff8a3c', 2.2, 0.4);
    this.effekte.rauch(e.clone(), { n: 8, farbe: '#4a4038', groesse: 1.1, dauer: 1.4, tempo: 2 });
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
    if (info.art === 'gift' || info.art === 'brand' && element === 'gift') n *= W.gift;
    let leben = 0;
    if (z.name === 'leib') leben = n * W.panzer;
    else if (z.name === 'kern') leben = n * W.kern;
    else if (z.name.startsWith('knie')) { leben = n * W.knieAnteil; if (!vorher) z.wert -= n; }
    else if (z.name === 'pulver') { if (!vorher) z.wert -= n; }
    else if (z.name.startsWith('siegel')) { if (!vorher) z.wert -= n; }
    // Fläche trifft mehrere Teile im selben Bild (gleiche Art, gleicher Betrag, anderes Teil): das Leben nur einmal
    const k = (info.art || '') + ':' + Math.round(n) + ':' + this.bild_;
    if (z.name !== 'kern' && this._doppelt?.k === k && this._doppelt.z !== z) leben = 0;
    this._doppelt = { k, z };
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
    this.effekte.splitter(p.clone(), { n: 22, farbe: '#6b4a2e', tempo: 5, dauer: 0.9, groesse: 0.1 });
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
    this.effekte.blitz(p.clone(), '#ffb15a', 5, 0.3);
    this.effekte.funken(p.clone(), '#ff8a3c', 30, 8, 0.8);
    this.effekte.rauch(p.clone(), { n: 16, farbe: '#3b3631', groesse: 1.8, dauer: 2.2, tempo: 2.6 });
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
    this.effekte.splitter(p.clone(), { n: 16, farbe: '#c0202c', tempo: 4, dauer: 0.8, groesse: 0.07 });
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
    this.ton('glocke', { pegel: 1.4, tief: -4 }); this.ton('koerper_faellt', { pegel: 1.3, tief: 8, nach: 1.2 }); this.ton('erdstoss', { pegel: 1.3, tief: 8, nach: 1.6 });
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
  posieren(dt) {
    const N = this.N, Z = this.zustand, t = this.zt;
    // Zielpose
    let P = POSE[Z] || POSE.gehen, rate = 5;
    if (Z === 'hieb') { const w = W.hieb.warn; if (t < w) { P = POSE.hiebAuf; rate = 3; } else if (t < w + 0.7) { P = POSE.hiebAb; rate = 22; } else { P = POSE.gehen; rate = 3; } }
    else if (Z === 'schlag') { if (t < W.schlag.warn) { P = POSE.schlagAuf; rate = 4; } else { P = POSE.schlagAb; rate = 14; } }
    else if (Z === 'ansturm') { P = t < W.ansturm.warn ? POSE.ansturmAuf : POSE.ansturm; rate = t < W.ansturm.warn ? 4 : 8; }
    else if (Z === 'erwacht') { P = t < 1.2 ? POSE.phase : POSE.gehen; rate = 3; }
    else if (Z === 'aufstehen') { P = POSE.gehen; rate = 2; }
    else if (Z === 'knien' || Z === 'stecken') rate = 6;
    else if (Z === 'tot') rate = 1.6;
    const k = Math.min(1, dt * rate), Q = this.pose;
    Q.h += (P.h - Q.h) * k; Q.n += (P.n - Q.n) * k; Q.lu += (P.lu - Q.lu) * k;
    for (const i of [0, 1]) { Q.lo[i] += (P.lo[i] - Q.lo[i]) * k; Q.ro[i] += (P.ro[i] - Q.ro[i]) * k; }
    // Gang: Schritte setzen (Wurzel folgt dem Körper), Hüfte wippt, Körper rollt zum Standbein
    this.obj.position.copy(this.p); this.obj.rotation.set(0, this.blick, 0);
    const steht = ['knien', 'stecken', 'tot', 'ruht'].includes(Z);
    let schwung = 0, roll = 0;
    if (dt > 0) this.gang(dt, !steht);
    for (const f of this.fuesse) if (f.t < 1) { schwung = Math.sin(Math.PI * f.t); roll += (f.i === 0 ? 1 : -1) * 0.05 * schwung; }
    if (Z === 'taumeln') roll += Math.sin(t * 5) * 0.12;
    if (Z === 'phase' || (Z === 'erwacht' && t < 1.2)) roll += Math.sin(t * 23) * 0.025;
    const ruhig = Z === 'ruht' ? Math.sin((this.uhr || 0) * 0.8) * 0.02 : 0;
    N.koerper.position.set(0, Q.h - schwung * 0.12 + ruhig, 0);
    N.koerper.rotation.set(Q.n, 0, roll, 'YXZ');
    // Arme
    const schwingen = (this.vGlatt.length() > 0.3 && !steht) ? Math.sin(this.gangPhase || 0) * 0.22 : 0;
    N.arm_l_o.rotation.set(Q.lo[0] + schwingen, 0, Q.lo[1]);
    N.arm_l_u.rotation.set(Q.lu, 0, 0);
    N.arm_r_o.rotation.set(Q.ro[0] - (Z === 'schuss' ? 0 : schwingen), 0, Q.ro[1]);
    this.obj.updateMatrixWorld(true);
    // Kanone: zielt beim Schuss auf den Punkt, sonst hängt sie
    if (this.kanoneDa && N.kanone.parent === N.arm_r_o) {
      let soll = V(0, -1, 0.12).normalize();
      if (Z === 'schuss' && this.schuss) {
        const e = N.kanone.getWorldPosition(V());
        const r = this.schuss.a.clone().sub(e).normalize();
        const q = N.arm_r_o.getWorldQuaternion(new T.Quaternion()).invert();
        soll = r.applyQuaternion(q);
      }
      const qz = new T.Quaternion().setFromUnitVectors(V(0, -1, 0), soll);
      N.kanone.quaternion.slerp(qz, Math.min(1, dt * (Z === 'schuss' ? 9 : 4)));
      N.kanone.updateMatrixWorld(true);
    }
    // Beine
    for (const f of this.fuesse) this.bein(f);
    this.fallen(dt);
    this.zeichnen(dt);
  }
  gang(dt, neu = true) {
    const tempo = this.vGlatt.length();
    const dauer = klemm(0.95 / (0.7 + tempo * 0.55), 0.32, 0.85) * (this.ziel.knie_l.tot || this.ziel.knie_r.tot ? 1.3 : 1);
    this.gangPhase = (this.gangPhase || 0) + dt * Math.PI / dauer * (tempo > 0.2 ? 1 : 0);
    for (const f of this.fuesse) {
      if (f.t >= 1) continue;
      f.t = Math.min(1, f.t + dt / f.dauer);
      const u = glatt(f.t);
      f.p.lerpVectors(f.von, f.nach, u);
      f.p.y += Math.sin(Math.PI * f.t) * (0.35 + Math.min(0.5, tempo * 0.08));
      if (f.t >= 1) {
        f.p.copy(f.nach);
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
      const heim = this.fussHeim(f.i, V()).add(vor);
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
    fu.quaternion.copy(q.multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), this.blick)));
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
    // Hieb: Kreis am Aufschlagort, wächst bis zum Schlag
    w.kreis.visible = Z === 'hieb' && !!this.hieb && t < W.hieb.warn + 0.15;
    if (w.kreis.visible) {
      const o = this.hieb.ort, u = klemm(t / W.hieb.warn, 0, 1);
      w.kreis.position.set(o.x, o.y + 0.07, o.z);
      w.kreis.children[1].scale.setScalar(Math.max(0.05, u * W.hieb.radius));
      w.kreis.children[0].material.opacity = u > 0.75 ? 0.5 + 0.5 * Math.sin(t * 40) : 0.85;
    }
    // Schlag: Ring über den Boden
    const rOn = Z === 'schlag' && !!this.ring && t >= W.schlag.warn;
    w.ring.visible = w.ringIn.visible = rOn;
    if (rOn) {
      const r = W.schlag.von + (t - W.schlag.warn) * W.schlag.tempo, m = this.ring.mitte;
      for (const o of [w.ring, w.ringIn]) { o.position.set(m.x, m.y + 0.12, m.z); o.scale.setScalar(r); }
      const ende = 1 - glatt((r - W.schlag.bis + 3) / 3);
      w.ring.material.opacity = 0.85 * ende; w.ringIn.material.opacity = 0.45 * ende;
    }
    // Kanone: rote Linie von der Mündung zum Ziel (fest: blinkt)
    w.linie.visible = Z === 'schuss' && !!this.schuss && this.kanoneDa && t < W.schuss.zielen + W.schuss.sperre;
    if (w.linie.visible) {
      const m = this.N.muendung.getWorldPosition(V()), a = this.schuss.a;
      const l = Math.min(W.schuss.weite, m.distanceTo(a) + 6);
      w.linie.position.copy(m); w.linie.lookAt(a); w.linie.scale.set(0.05, 0.05, l);
      w.linie.material.opacity = t > W.schuss.zielen ? 0.5 + 0.5 * Math.sin(t * 45) : 0.55;
    }
    // Ansturm: Bahn auf dem Boden während des Ausholens
    w.bahn.visible = Z === 'ansturm' && !!this.sturm && t < W.ansturm.warn;
    if (w.bahn.visible) {
      const r = this.sturm.r;
      w.bahn.position.set(this.p.x, this.p.y + 0.08, this.p.z);
      w.bahn.rotation.set(-Math.PI / 2, Math.atan2(r.x, r.z) + Math.PI, 0, 'YXZ');   // Länge (+y der Fläche) zeigt in r
      w.bahn.scale.set(W.ansturm.breite * 2, W.ansturm.weite, 1);
    }
    // Leuchten: Kern (offen hell), Knie (gebrochen aus), Siegel, Lunte; Treffer lassen Teile aufleuchten
    const puls = 0.75 + 0.25 * Math.sin((this.uhr || 0) * 3.1);
    const setz = (n, st) => { for (const g of this.glanz[n] || []) { g.m.emissive.copy(g.basis); g.m.emissiveIntensity = g.st * st; } };
    for (const n of TEILE) { const z = this.ziel[n]; z.leuchten = Math.max(0, z.leuchten - dt * 4); }
    setz('kern', this.tot ? 0.05 : (this.kernOffen ? 1.6 : 0.8) * puls + this.ziel.kern.leuchten);
    for (const s of ['knie_l', 'knie_r']) setz(s, this.ziel[s].tot ? 0.05 : (0.4 + 0.6 * this.ziel[s].wert / W.knie) * puls + this.ziel[s].leuchten);
    for (let i = 0; i < 4; i++) setz('siegel_' + i, (this.tot ? 0.1 : puls) + this.ziel['siegel_' + i].leuchten);
    setz('pulver', this.nassBis > this.uhr ? 0.1 : puls);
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
