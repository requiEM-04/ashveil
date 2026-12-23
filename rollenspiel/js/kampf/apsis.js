// Das Tor in der Apsis (Akt I, Insel 7): kein Gegner zum Besiegen. Drei Bündelpfeiler tragen den Rest des Apsis-Gewölbes über dem
// Höllentor; wer sie einreißt (Schaden, Pulverfässer, Erde doppelt), lässt das Gewölbe aufs Tor stürzen und verschüttet den Zugang
// (konzept/akt1_level/akt1_levelplan.md, Ablauf 7). Eine eigene Ziele-Gruppe (kampf/ziele.js) wie der Glockenleib:
//   pfeiler_0…2  je W.leben (mehr Spieler: mehr), Erde ×2, Gift ×0,5; ab der Hälfte gerissen; bei 0 wankt er (Streifen am Boden warnt)
//                und fällt nach marker.fallen (Westen, in den Chor): wer im Streifen steht, wird getroffen
//   fass_0…2     Pulverfässer: jeder Treffer zündet; reißen nahe Pfeiler mit, nahe Fässer gehen nach kurzer Zeit mit hoch
// Liegt der dritte Pfeiler: Staub rieselt, ein Kreis warnt, dann stürzt das Gewölbe, Brocken fallen, ein Schuttberg deckt den Riss,
// Glut und rote Säule verlöschen (marker.lichter name 'tor' und marker.saeule bekommen an = 0 … 1, elbfurt.js dimmt damit).
// Der Dämon hat in Totos Lore kein Aussehen, er braucht aber einen Leib: marker.boss.daemon.modell lädt das Gefäß (kampf/gefaess.js,
// der Zirkelmeister mit dem Dämon in sich), das im Chor kämpft. Ohne Modell stößt das Tor Glut nach den Helden (marker.boss.druck:
// Kreis am Boden warnt, dann bricht Glut aus; false schaltet es ab); mit dem Gefäß erst ab seiner zweiten Phase.
// Pfeiler fallen auf das Gefäß, Fässer reißen es um; stirbt es, brechen die übrigen Pfeiler; stürzt das Gewölbe vorher, fällt es mit.
// Modelle: modelle/elbfurt/apsis_teile.glb (insel7/werkzeug/apsis_bausatz.py). Rechnen: allein oder Gastgeber; Gäste zeigen den Stand
// (gb im Gegner-Stand, netz/gegnernetz.js), spielen Fall, Explosion und Einsturz selbst ab und schicken Treffer als Aktion mit gb.
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.117';
import * as T from 'drei';
import { R } from '../physik.js?v=n0.117';
import * as toene from './toene_datei.js?v=n0.117';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const r2 = x => +(+x).toFixed(2);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
const ORDNER = new URL('../../../modelle/elbfurt/', import.meta.url).href;

export const W = {
  titel: 'Das Tor', leben: 220, mehrSpieler: 0.5, erde: 2.0, gift: 0.5, riss: 0.5,
  wanken: 1.3, fallen: 1.35, laenge: 9.4, breite: 1.4, fallSchaden: 45, fallWucht: 2.2,
  fass: { schaden: 130, r: 3.6, held: 35, heldR: 3.2, kette: 0.3 },
  einsturz: { warn: 2.4, fall: 1.15, r: 4.4, schaden: 40, wucht: 2.6 },
  druck: { erst: 5, pause: 5.0, warn: 1.15, r: 1.7, schaden: 16, wucht: 1.6 },
  pfeilerR: 0.62, pfeilerH: 9.0,
};
const ZUSTAND = ['ruht', 'wach', 'einsturz', 'fertig'];
const FALL = ['', 'wanken', 'fallen', 'liegt'];

export class Apsis {
  constructor({ szene, welt, gegner, effekte, marker, karte = null, hoehe }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe });
    this.fx = effekte;               // start.js: Effekte ohne Netz-Spiegel (jeder zeichnet Fall, Explosion und Einsturz selbst)
    this.M = marker; this.karte = karte;
    this.W = { ...W, leben: marker.leben ?? W.leben, mehrSpieler: marker.mehrSpieler ?? W.mehrSpieler, erde: marker.erde ?? W.erde, riss: marker.riss ?? W.riss,
      fass: { ...W.fass, ...(marker.fass || {}) } };
    this.feld = marker.feld;
    this.weckFeld = marker.weckFeld || marker.feld;   // geweckt wird im Chor; gekämpft im ganzen Feld (mit dem Seitenschiff)
    this.ausloeser = marker.ausloeser || [];
    this.tor = V(...marker.tor);
    this.richtung = V(Math.sin(marker.fallen ?? -Math.PI / 2), 0, Math.cos(marker.fallen ?? -Math.PI / 2));
    this.netz = null;                // GegnerNetz (start.js)
    this.element = () => null;       // eigenes Element (start.js): waffen.E.art
    this.spieler = 1;
    this.handles = new Map();
    this.liste = []; this.alle = [];
    this.bild_ = 0; this.uhr = 0;
    this.druckId = 0;
  }

  async laden(loader) {
    const s = werkstoffe((await loader.loadAsync(ORDNER + (this.M.datei || 'apsis_teile.glb'))).scene, 'apsis_teile.glb');
    await werkstoffeBereit();
    const vorlage = n => { const k = s.getObjectByName(n); if (!k) throw new Error('apsis_teile.glb: ' + n + ' fehlt'); return k; };
    const kopie = (n, schatten = true) => {
      const k = vorlage(n).clone(true);
      k.position.set(0, 0, 0); k.quaternion.identity();
      k.traverse(o => { if (o.isMesh) { o.castShadow = schatten; o.receiveShadow = true; } });
      return k;
    };
    // Pfeiler: Gruppe am Fuß (dreht beim Fallen um die Kante), darin ganz und gerissen; Materialien je Pfeiler eigen (Aufleuchten)
    this.pf = this.M.pfeiler.map((p, i) => {
      const g = new T.Group(); g.position.set(...p);
      const innen = new T.Group(); innen.rotation.y = i * 0.83; g.add(innen);
      const ganz = kopie('pfeiler'), riss = kopie('pfeiler_riss'); riss.visible = false;
      innen.add(ganz, riss);
      const mats = [];
      g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive ||= new T.Color(); mats.push(o.material); } });
      this.szene.add(g);
      return { i, g, innen, ganz, riss, mats, fuss: V(...p), fall: null, c: null, cLiegt: null };
    });
    this.fa = (this.M.faesser || []).map((p, i) => {
      const k = kopie('fass'); k.position.set(...p); k.rotation.y = i * 1.9;
      this.szene.add(k);
      return { i, k, p: V(...p), tot: false, c: null, zuend: -1 };
    });
    const ap = V(...this.M.apsis);
    this.gewoelbe = kopie('gewoelbe'); this.gewoelbe.position.copy(ap); this.szene.add(this.gewoelbe);
    this.schutt = kopie('schuttberg'); this.schutt.position.copy(this.tor); this.schutt.visible = false; this.szene.add(this.schutt);
    // flacher, breiter Schutthaufen (marker.schuttForm [x, y, z]): hoch aufgetürmt las er sich wie eine Gestalt
    if (this.M.schuttForm) this.schutt.scale.set(...this.M.schuttForm);
    // Brocken fallen aus dem Gewölbe rund um den Schlussstein (über dem Tor) und bleiben liegen
    this.brocken = [];
    for (let k = 0; k < 7; k++) {
      const b = kopie('brocken_' + (k % 3)); b.visible = false; this.szene.add(b);
      const a = k * 2.39 + 0.4, d = 2.6 + (k % 3) * 0.9 + (k > 3 ? 1.2 : 0);
      this.brocken.push({ b, von: V(this.tor.x + Math.cos(a) * d * 0.45, this.tor.y + 12.4 - (k % 3) * 0.8, this.tor.z + Math.sin(a) * d * 0.45),
        nach: V(this.tor.x + Math.cos(a) * d, 0, this.tor.z + Math.sin(a) * d), ab: k * 0.09, dreh: V(Math.random() * 6, Math.random() * 6, Math.random() * 6) });
    }
    for (const b of this.brocken) b.nach.y = this.hoehe(b.nach.x, b.nach.z) + 0.15;
    this.torLicht = this.karte?.lichter?.find(l => l.name === 'tor') || null;
    this.zieleBauen();
    if (this.M.daemon?.modell) {
      try { const { Gefaess } = await import('./gefaess.js?v=n0.117'); this.gf = await new Gefaess(this).laden(loader); }
      catch (e) { console.warn('Gefäß fehlt', e); this.gf = null; }
    }
    this.leisteBauen();
    this.warnBauen();
    this.zuruecksetzen(true);
    return this;
  }

  // ---------- Ziele: drei Pfeiler und die Fässer (Feld gruppe für ziele.js) ----------
  zieleBauen() {
    const w = { standhaft: true, titel: W.titel, xp: 0, boss: true, leben: this.W.leben };
    this.ziel = {};
    const neu = (name, radius) => {
      const z = { name, gruppe: this, art: 'apsis', w, p: V(), rumpf: V(), kopf: V(), radius, tot: false, leuchten: 0, wert: 0, voll: 0 };
      this.ziel[name] = z; this.alle.push(z); return z;
    };
    for (const P of this.pf) {
      const z = P.z = neu('pfeiler_' + P.i, 0.7);
      z.p.copy(P.fuss).setY(P.fuss.y + 0.03); z.rumpf.copy(P.fuss).setY(P.fuss.y + 1.4); z.kopf.copy(P.fuss).setY(P.fuss.y + 2.4);
    }
    for (const F of this.fa) {
      const z = F.z = neu('fass_' + F.i, 0.42);
      z.p.copy(F.p); z.rumpf.copy(F.p).setY(F.p.y + 0.45); z.kopf.copy(F.p).setY(F.p.y + 0.8);
    }
  }
  colliderStehend(P) {
    if (P.c) return;
    P.c = this.welt.createCollider(R.ColliderDesc.cylinder(W.pfeilerH / 2, W.pfeilerR).setTranslation(P.fuss.x, P.fuss.y + W.pfeilerH / 2, P.fuss.z));
    this.handles.set(P.c.handle, { puppe: P.z, teil: 'rumpf' });
  }
  colliderWeg(c) { if (!c) return null; this.handles.delete(c.handle); this.welt.removeCollider(c, false); return null; }
  colliderLiegend(P) {
    if (P.cLiegt) return;
    const r = this.richtung, m = P.fuss.clone().addScaledVector(r, W.laenge / 2 - 0.2);
    const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(r.x, r.z));
    P.cLiegt = this.welt.createCollider(R.ColliderDesc.cuboid(0.55, 0.5, W.laenge / 2 - 0.4).setTranslation(m.x, P.fuss.y + 0.5, m.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
  }

  // ---------- Leiste oben in der Mitte (Name, tragende Last, Pfeiler und Fässer) ----------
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
    const pq = this.pf.map(P => `<q data-t="pfeiler_${P.i}"></q>`).join(''), fq = this.fa.map(F => `<q data-t="fass_${F.i}"></q>`).join('');
    const gq = this.gf ? this.gf.fl.map(F => `<q data-t="${F.z.name}"></q>`).join('') : '';
    d.innerHTML = `<span>${this.M.titel || W.titel}</span><b><i class="nach"></i><i class="wert"></i>${this.gf ? '<em></em>' : ''}</b>
      <div class="punkte">${gq ? `<u>Fläschchen ${gq}</u>` : ''}<u>Pfeiler ${pq}</u>${fq ? `<u>Pulver ${fq}</u>` : ''}</div>`;
    document.body.appendChild(d);
    this.leiste = d; this.leisteWert = d.querySelector('.wert'); this.leisteNach = d.querySelector('.nach');
    this.punkte = [...d.querySelectorAll('q')];
    this.anzeige = 1; this.nach = 1;
  }

  // ---------- Warnzeichen: Streifen unter dem fallenden Pfeiler, Kreis des Einsturzes, Kreise der Glutstöße ----------
  warnBauen() {
    const mat = (farbe, o) => new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, forceSinglePass: true, fog: false });
    const flach = o => { o.rotation.x = -Math.PI / 2; o.renderOrder = 2; return o; };
    const kreis = (r, farbe) => {
      const g = new T.Group();
      g.add(flach(new T.Mesh(new T.RingGeometry(r - 0.1, r, 64), mat(farbe, 0.9))), flach(new T.Mesh(new T.CircleGeometry(1, 48), mat(farbe, 0.2))));
      g.visible = false; this.szene.add(g); return g;
    };
    const bg = new T.PlaneGeometry(1, 1); bg.translate(0, 0.5, 0);
    this.streifen = this.pf.map(() => { const o = flach(new T.Mesh(bg, mat('#c0202c', 0.16))); o.visible = false; this.szene.add(o); return o; });
    this.einsturzKreis = kreis(W.einsturz.r, '#c0202c');
    this.druckKreise = [0, 1, 2, 3].map(() => kreis(W.druck.r, '#ff3a2a'));
  }

  // ---------- Zurücksetzen (Beginn; Tests) ----------
  zuruecksetzen(erst = false) {
    this.lebenMax = this.W.leben * (1 + this.W.mehrSpieler * Math.max(0, this.spieler - 1));
    this.zustand = 'ruht'; this.zt = 0; this.kampf = false; this.totT = 0; this.druckT = W.druck.erst;
    this.druck = []; this.kette = []; this.ein = null; this.anFaktor = 1;
    for (const P of this.pf) {
      const z = P.z; z.tot = false; z.wert = z.voll = this.lebenMax; z.leuchten = 0;
      P.fall = null; P.g.position.copy(P.fuss); P.g.quaternion.identity(); P.innen.rotation.x = P.innen.rotation.z = 0;
      P.g.visible = true; P.ganz.visible = true; P.riss.visible = false;
      P.cLiegt = this.colliderWeg(P.cLiegt); this.colliderStehend(P);
    }
    for (const F of this.fa) {
      F.tot = false; F.zuend = -1; F.z.tot = false; F.z.wert = F.z.voll = 1; F.k.visible = true;
      if (!F.c) { F.c = this.welt.createCollider(R.ColliderDesc.cylinder(0.43, 0.34).setTranslation(F.p.x, F.p.y + 0.43, F.p.z)); this.handles.set(F.c.handle, { puppe: F.z, teil: 'rumpf' }); }
    }
    this.gewoelbe.visible = true; this.gewoelbe.position.set(...this.M.apsis); this.gewoelbe.rotation.set(0, 0, 0);
    this.schutt.visible = false; this.schuttC = this.colliderWeg(this.schuttC);
    for (const b of this.brocken) b.b.visible = false;
    this.helligkeit(1);
    if (this.karte) this.karte.torZu = false;
    this.leiste?.classList.remove('an');
    this.anzeige = this.nach = 1; this.ende = false; this.fertigT = 0;
    if (!erst) this.gf?.zuruecksetzen();
    this.zieleNachfuehren();
  }

  // ---------- Hilfen ----------
  get gast() { return this.netz?.rolle === 'gast'; }
  imFeld(x, z, rand = 0, F = this.feld) { return x > F.x0 + rand && x < F.x1 - rand && z > F.z0 + rand && z < F.z1 - rand; }
  helden(ctx) { return this.gegner._helden || [{ id: null, fuss: ctx.fuss, tot: ctx.heldTot }]; }
  treffen(h, schaden, richtung, wucht, schwer = true) {
    if (this.gast) return;
    this.gegner.beiTreffer?.({ schaden: Math.round(schaden * (0.9 + Math.random() * 0.2)), richtung: richtung.clone().setY(0).normalize(), wucht, schwer, von: null, ziel: h.id ?? null });
  }
  ton(n, o = {}) { toene.spiele(n, { p: this.tor, ...o }); }
  setze(z) { if (this.zustand !== z) { this.zustand = z; this.zt = 0; } }
  get stehend() { return this.pf.filter(P => !P.fall).length; }
  // Glut und rote Säule (elbfurt.js multipliziert mit an)
  helligkeit(f) {
    this.anFaktor = f;
    if (this.torLicht) this.torLicht.an = f;
    if (this.karte?.saeule) this.karte.saeule.an = f;
  }

  // ---------- Je Schritt (vor welt.step): rechnen oder dem Stand folgen ----------
  bewegen(dt, ctx) {
    if (!this.pf) return;
    this.bild_++;
    this.uhr += dt;
    this.H = this.helden(ctx);
    if (this.gast) this.folgen(dt);
    else this.rechnen(dt);
    this.gf?.bewegen(dt);
    this.fallBild(dt);
    this.kettenBild(dt);
    this.druckBild(dt);
    this.einsturzBild(dt);
    this.zieleNachfuehren();
    this.zeichnen(dt);
  }

  rechnen(dt) {
    const H = this.H, lebend = H.filter(h => !h.tot);
    this.spielerZahl(H.length);
    this.zt += dt;
    if (this.zustand === 'fertig' || this.zustand === 'einsturz') return;
    if (this.zustand === 'ruht') {
      const am = lebend.some(h => this.ausloeser.some(a => Math.hypot(h.fuss.x - a.p[0], h.fuss.z - a.p[2]) < a.r && Math.abs(h.fuss.y - a.p[1]) < 4)
        || this.imFeld(h.fuss.x, h.fuss.z, 1.5, this.weckFeld) && h.fuss.y < this.tor.y + 4);   // oben auf Mauerkrone und Dachbalken (Kletterweg) noch nicht
      if (am) this.erwachen();
      return;
    }
    // alle gefallen: das Tor ruht wieder (die Pfeiler bleiben, wie sie sind), bis wieder jemand in den Chor kommt
    if (!lebend.length) { if ((this.totT += dt) > 2.5) { this.setze('ruht'); this.druck = []; this.druckT = W.druck.erst; if (this.gf && !this.gf.tot) this.gf.zuruecksetzen(); } return; }
    this.totT = 0;
    // Glutstöße (Platzhalter für den Dämon): je Held im Chor ein Kreis an seinem Platz, dann bricht dort Glut aus. Wer oben steht
    // (Kletterweg: Mauerkronen, Zerrbalken, Gerüst innen), wird dort gesucht, sonst schösse man von oben ungestört auf die Pfeiler
    // mit dem Gefäß erst ab seiner zweiten Phase (und seltener); ist es gefallen, ruht das Tor bis zum Einsturz
    const gfDruck = !this.gf || (this.gf.phase2 && !this.gf.tot);
    if (this.M.druck !== false && gfDruck && (this.druckT -= dt) <= 0) {
      this.druckT = W.druck.pause * (this.stehend <= 1 ? 0.8 : 1) * (this.gf ? 1.4 : 1);
      for (const h of lebend) {
        const oben = h.fuss.y > this.tor.y + 4;
        if (!this.imFeld(h.fuss.x, h.fuss.z, oben ? -1.6 : -0.5) || this.druck.length >= this.druckKreise.length) continue;
        this.druck.push({ id: ++this.druckId, p: V(h.fuss.x, (oben ? h.fuss.y : this.tor.y) + 0.03, h.fuss.z), t: 0, aus: false });
      }
    }
  }
  spielerZahl(n) {
    if (n === this.spieler) return;
    const alt = this.lebenMax;
    this.spieler = n;
    this.lebenMax = this.W.leben * (1 + this.W.mehrSpieler * Math.max(0, n - 1));
    for (const P of this.pf) { P.z.wert *= this.lebenMax / alt; P.z.voll = this.lebenMax; }
    this.gf?.spielerZahl(n);
  }
  erwachen() {
    this.setze('wach'); this.kampf = true; this.druckT = W.druck.erst;
    this.leiste.classList.add('an');
    this.ton('erdstoss', { pegel: 0.9, tief: 6 });
    this.fx.rauch?.(this.tor.clone().setY(this.tor.y + 0.4), { n: 10, farbe: '#2a1416', groesse: 1.4, dauer: 1.8, tempo: 1.2 });
    if (this.gf && !this.gf.tot) {
      this.gf.erwachen();
      this.gegner.meldung = { text: this.M.titel || W.titel, unter: 'Herz und Blutfläschchen leuchten. Die Pfeiler tragen das Gewölbe' };
    } else this.gegner.meldung = { text: this.M.titel || W.titel, unter: 'Drei Pfeiler tragen das Gewölbe. Reiß sie ein' };
  }

  // ---------- Schaden (ziele.js) ----------
  schaden(z, n, info = {}) { return this.gast ? this.gastAktion('schaden', z, [n, info]) : this.schadenRechnen(z, n, info, this.element()); }
  stoss(z, r, wucht, leuchten = 1) { z.leuchten = Math.max(z.leuchten, leuchten * 0.6); }
  zug() {} schub() {} hoch() {} nass() {}
  // Elemente am Gefäß: Blitz-Überladung lässt es taumeln, Erde hält es fest, Fluch verlangsamt (Pfeiler und Fässer: nichts)
  betaeuben(z, s) { if (!this.gf || !z.name.startsWith('gf_')) return; if (this.gast) return this.gastAktion('betaeuben', z, [s]); this.gf.betaeuben(s); }
  halten(z, s) { if (!this.gf || !z.name.startsWith('gf_')) return; if (this.gast) return this.gastAktion('halten', z, [s]); this.gf.halten(s); }
  versenken(z, tief) { if (tief > 0) this.halten(z, 2); }
  langsam(z, dauer) { if (!this.gf || !z.name.startsWith('gf_')) return; if (this.gast) return this.gastAktion('langsam', z, [dauer]); this.gf.langsam(dauer); }
  gastAktion(m, z, args) {
    const N = this.netz, packen = N?.packen;
    if (!N || !packen || z.tot) return null;
    N.aktionen.push({ gb: 1, m, z: z.name, l: packen(args), e: this.element() });
    const [n, info = {}] = args;
    z.leuchten = Math.max(z.leuchten, info.leuchten ?? 1);
    if (z.name.startsWith('pfeiler')) z.wert = Math.max(1, z.wert - this.lebenTeil(n, info, this.element()));   // Vorhersage bis zum Stand
    if (m === 'schaden' && z.name.startsWith('gf_') && this.gf) return { xp: this.gf.teilSchaden(z, n, info, this.element(), true) };
    return { xp: 0 };
  }
  aktion(a) {
    const z = this.ziel[a.z]; if (!z) return;
    const args = this.netz.auspacken(a.l);
    if (a.m === 'schaden') this.schadenRechnen(z, args[0], args[1] || {}, a.e);
    else if (['betaeuben', 'halten', 'langsam'].includes(a.m)) this[a.m](z, ...args);
  }
  lebenTeil(n, info, element) {
    if (element === 'erde') n *= this.W.erde;
    if (info.art === 'gift' || (info.art === 'brand' && element === 'gift')) n *= W.gift;
    return n;
  }
  schadenRechnen(z, n, info, element) {
    if (z.tot || this.zustand === 'fertig' || this.zustand === 'einsturz') return null;
    if (this.zustand === 'ruht') this.erwachen();
    if (z.name.startsWith('gf_')) return this.gf ? this.gf.schadenRechnen(z, n, info, element) : null;
    z.leuchten = Math.max(z.leuchten, info.leuchten ?? 1);
    if (z.name.startsWith('fass')) { if (n > 0 || info.art === 'brand') this.zuenden(this.fa[+z.name.slice(5)], 0); return { xp: 0 }; }
    const P = this.pf[+z.name.slice(8)];
    const vorher = z.wert;
    z.wert -= this.lebenTeil(n, info, element);
    if (vorher > z.voll * this.W.riss && z.wert <= z.voll * this.W.riss) this.reissen(P);
    if (z.wert <= 0) { this.pfeilerBricht(P); return { xp: 0, besiegt: true }; }
    return { xp: 0 };
  }
  reissen(P) {
    if (P.riss.visible) return;
    P.ganz.visible = false; P.riss.visible = true;
    const p = P.fuss.clone().setY(P.fuss.y + 4.5);
    this.fx.splitter?.(p, { n: 18, farbe: '#8d8070', tempo: 4, dauer: 0.9, groesse: 0.09 });
    this.fx.rauch?.(p, { n: 6, farbe: '#5a524a', groesse: 1.0, dauer: 1.4, tempo: 0.8 });
    toene.spiele('einschlag_stein', { p, pegel: 1.0, tief: 4 });
    if (!this.gast && !this.gf?.tot) this.gegner.meldung = { text: 'Der Pfeiler reißt', unter: 'Noch ein paar Treffer' };
  }
  pfeilerBricht(P) {
    if (P.fall) return;
    P.z.tot = true; P.z.wert = 0;
    if (!P.riss.visible) this.reissen(P);
    P.fall = { art: 'wanken', t: 0 };
    P.c = this.colliderWeg(P.c);
    toene.spiele('erdstoss', { p: P.fuss, pegel: 0.9, tief: 3 });
    if (!this.gast && !this.gf?.tot) {
      const rest = this.stehend;
      this.gegner.meldung = { text: 'Ein Pfeiler fällt', unter: rest ? (rest === 1 ? 'Noch einer trägt' : 'Noch ' + rest + ' tragen') : 'Das Gewölbe gibt nach' };
    }
  }
  // Fass: zündet sofort (oder nach t s, Kette); Explosion reißt Pfeiler und Helden in der Nähe mit
  zuenden(F, t) {
    if (!F || F.tot || F.zuend >= 0) return;
    if (t <= 0) this.fassExplodiert(F);
    else { F.zuend = t; this.kette.push(F); }
  }
  fassExplodiert(F) {
    if (F.tot) return;
    F.tot = true; F.z.tot = true; F.zuend = -1; F.k.visible = false;
    F.c = this.colliderWeg(F.c);
    const p = F.p.clone().setY(F.p.y + 0.5), A = this.W.fass;
    this.fx.blitz?.(p.clone(), '#ffb15a', 5, 0.3);
    this.fx.funken?.(p.clone(), '#ff8a3c', 30, 8, 0.8);
    this.fx.rauch?.(p.clone(), { n: 16, farbe: '#3b3631', groesse: 1.8, dauer: 2.2, tempo: 2.6 });
    this.fx.ring?.(F.p.clone().setY(F.p.y + 0.1), '#ff8a3c', A.r, 0.5);
    this.fx.wucht?.({ wackeln: 14 });
    toene.spiele('feuerball_einschlag', { p, pegel: 1.5, tief: 3 }); toene.spiele('erde_explosion', { p, pegel: 0.9, tief: 4 });
    if (this.gast) return;
    for (const P of this.pf) if (!P.fall && Math.hypot(P.fuss.x - F.p.x, P.fuss.z - F.p.z) < A.r) this.schadenRechnen(P.z, A.schaden, { art: 'pulver' }, null);
    if (this.gf && !this.gf.tot && Math.hypot(this.gf.p.x - F.p.x, this.gf.p.z - F.p.z) < A.r + 0.4) this.gf.getroffen(this.gf.W.fass, 'fass');
    for (const G of this.fa) if (!G.tot && G !== F && G.p.distanceTo(F.p) < A.r * 1.6) this.zuenden(G, A.kette);
    for (const h of (this.H || [])) {
      if (h.tot) continue;
      const d = Math.hypot(h.fuss.x - F.p.x, h.fuss.z - F.p.z);
      if (d < A.heldR) this.treffen(h, A.held, V(h.fuss.x - F.p.x, 0, h.fuss.z - F.p.z + 0.01), 2.0);
    }
    if (!this.gegner.meldung || this.stehend === 3) this.gegner.meldung = { text: 'Das Pulver geht hoch', unter: 'Es reißt an den Pfeilern' };
  }
  kettenBild(dt) {
    for (const F of this.kette) if (F.zuend >= 0 && (F.zuend -= dt) <= 0) { F.zuend = -1; this.fassExplodiert(F); }
    this.kette = this.kette.filter(F => !F.tot && F.zuend >= 0);
  }

  // ---------- Pfeiler: wanken, fallen (um die Kante des Fußes), liegen ----------
  fallBild(dt) {
    const r = this.richtung, achse = V(r.z, 0, -r.x).normalize();   // oben × r: kippt die Hochachse nach r
    const q = new T.Quaternion();
    for (const P of this.pf) {
      const f = P.fall;
      if (!f) continue;
      f.t += dt;
      if (f.art === 'wanken') {
        const s = Math.min(1, f.t / W.wanken);
        P.innen.rotation.x = Math.sin(f.t * 23) * 0.012 * s; P.innen.rotation.z = Math.sin(f.t * 19 + 1) * 0.012 * s;
        if ((f.rauchT = (f.rauchT || 0) - dt) <= 0) {
          f.rauchT = 0.28;
          this.fx.rauch?.(P.fuss.clone().setY(P.fuss.y + W.pfeilerH - 0.3), { n: 3, farbe: '#6a6058', groesse: 0.8, dauer: 1.3, tempo: 0.5, richtung: V(0, -1, 0) });
        }
        if (f.t >= W.wanken) { f.art = 'fallen'; f.t -= W.wanken; P.innen.rotation.x = P.innen.rotation.z = 0; toene.spiele('einschlag_stein', { p: P.fuss, pegel: 0.8, tief: 6 }); }
      }
      if (f.art === 'fallen') {
        const u = Math.min(1, f.t / W.fallen), th = (Math.PI / 2 - 0.025) * u * u;
        q.setFromAxisAngle(achse, th);
        P.g.quaternion.copy(q);
        // Drehpunkt: Kante des Fußes in Fallrichtung (sonst läge der Pfeiler halb im Boden)
        P.g.position.copy(P.fuss).addScaledVector(r, W.pfeilerR * (1 - Math.cos(th))).setY(P.fuss.y + W.pfeilerR * Math.sin(th));
        if (f.t >= W.fallen) { f.art = 'liegt'; f.t = 0; this.aufschlag(P); }
      }
    }
  }
  aufschlag(P) {
    const r = this.richtung;
    this.colliderLiegend(P);
    for (let k = 0; k < 5; k++) {
      const p = P.fuss.clone().addScaledVector(r, 1 + k * 2.0).setY(P.fuss.y + 0.4);
      this.fx.rauch?.(p, { n: 5, farbe: '#5f574e', groesse: 1.5, dauer: 1.8, tempo: 1.4 });
      if (k % 2 === 0) this.fx.splitter?.(p, { n: 10, farbe: '#8d8070', tempo: 4, dauer: 0.8, groesse: 0.1 });
    }
    this.fx.wucht?.({ wackeln: 16 });
    toene.spiele('einschlag_stein', { p: P.fuss.clone().addScaledVector(r, 5), pegel: 1.4, tief: 6 }); toene.spiele('erdstoss', { p: P.fuss, pegel: 1.2, tief: 6, nach: 0.08 });
    if (!this.gast) {
      for (const h of (this.H || [])) {
        if (h.tot) continue;
        const d = V(h.fuss.x - P.fuss.x, 0, h.fuss.z - P.fuss.z), entlang = d.dot(r), quer = d.x * r.z - d.z * r.x;
        if (entlang > -0.4 && entlang < W.laenge + 0.4 && Math.abs(quer) < W.breite) this.treffen(h, W.fallSchaden, V(r.z * Math.sign(quer || 1), 0, -r.x * Math.sign(quer || 1)), W.fallWucht);
      }
      const g = this.gf;
      if (g && !g.tot) {
        const d = V(g.p.x - P.fuss.x, 0, g.p.z - P.fuss.z), entlang = d.dot(r), quer = d.x * r.z - d.z * r.x;
        if (entlang > 0.5 && entlang < W.laenge + 0.4 && Math.abs(quer) < W.breite + 0.3) g.getroffen(g.W.pfeiler, 'pfeiler');
      }
      if (!this.stehend && this.zustand !== 'einsturz' && this.zustand !== 'fertig') this.einsturzBeginnen();
    }
  }

  // ---------- Einsturz: Staub, Warnkreis, Gewölbe fällt, Brocken, Schuttberg; Glut und Säule verlöschen ----------
  einsturzBeginnen() {
    if (this.ein) return;
    this.setze('einsturz');
    this.ein = { t: 0, staubT: 0, schlag: false };
    this.druck = [];
    this.fx.wucht?.({ wackeln: 8 });
    toene.spiele('erdstoss', { p: this.tor, pegel: 1.3, tief: 8 });
    if (!this.gast) this.gegner.meldung = { text: 'Das Gewölbe bricht', unter: 'Weg vom Tor' };
  }
  einsturzBild(dt) {
    const E = this.ein, A = W.einsturz;
    if (!E) return;
    E.t += dt;
    const t = E.t;
    if (t < A.warn) {
      if ((E.staubT -= dt) <= 0) {
        E.staubT = 0.18;
        const a = Math.random() * 6.28, d = Math.random() * 3.2;
        this.fx.rauch?.(V(this.tor.x + Math.cos(a) * d, this.tor.y + 11.5, this.tor.z + Math.sin(a) * d), { n: 2, farbe: '#6a6058', groesse: 0.9, dauer: 1.6, tempo: 0.6, richtung: V(0, -1, 0) });
        if (Math.random() < 0.35) this.fx.splitter?.(V(this.tor.x + Math.cos(a) * d, this.tor.y + 11, this.tor.z + Math.sin(a) * d), { n: 4, farbe: '#7a7066', tempo: 1.5, richtung: V(0, -1, 0), dauer: 1.2, groesse: 0.08 });
      }
      return;
    }
    const u = klemm((t - A.warn) / A.fall, 0, 1);
    // Gewölbe sackt ab und kippt leicht
    if (this.gewoelbe.visible) {
      const ap = this.M.apsis;
      this.gewoelbe.position.set(ap[0], ap[1] - 8.6 * u * u, ap[2]);
      this.gewoelbe.rotation.set(0.05 * u, 0, -0.08 * u);
    }
    for (const b of this.brocken) {
      const v = klemm((t - A.warn - b.ab) / (A.fall * 0.9), 0, 1);
      if (v <= 0) continue;
      b.b.visible = true;
      b.b.position.lerpVectors(b.von, b.nach, v * v);
      b.b.rotation.set(b.dreh.x * v, b.dreh.y * v, b.dreh.z * v);
    }
    if (u >= 1 && !E.schlag) {
      E.schlag = true;
      this.gewoelbe.visible = false;
      this.schutt.visible = true; this.schutt.position.copy(this.tor).setY(this.tor.y - 2.4);
      this.schuttC = this.schuttCollider();
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785, p = V(this.tor.x + Math.cos(a) * 2.6, this.tor.y + 0.8, this.tor.z + Math.sin(a) * 2.6);
        this.fx.rauch?.(p, { n: 5, farbe: '#4f4842', groesse: 2.4, dauer: 2.8, tempo: 2.0 });
      }
      this.fx.splitter?.(this.tor.clone().setY(this.tor.y + 1), { n: 30, farbe: '#8d8070', tempo: 7, dauer: 1.2, groesse: 0.12 });
      this.fx.wucht?.({ wackeln: 22 });
      toene.spiele('einschlag_stein', { p: this.tor, pegel: 1.6, tief: 8 }); toene.spiele('erdstoss', { p: this.tor, pegel: 1.5, tief: 10, nach: 0.1 });
      toene.spiele('erde_explosion', { p: this.tor, pegel: 1.1, tief: 6, nach: 0.05 });
      if (!this.gast) {
        for (const h of (this.H || [])) {
          if (h.tot) continue;
          const d = V(h.fuss.x - this.tor.x, 0, h.fuss.z - this.tor.z);
          if (d.length() < A.r) this.treffen(h, A.schaden, d.lengthSq() > 1e-4 ? d : V(-1, 0, 0), A.wucht);
        }
        this.gegner.meldung = { text: 'Das Tor ist verschüttet', unter: 'Der Zugang liegt unter dem Gewölbe' };
        if (this.gf && !this.gf.tot) this.gf.verschuettet(Math.hypot(this.gf.p.x - this.tor.x, this.gf.p.z - this.tor.z) < A.r + 0.5);
      }
    }
    if (E.schlag) {
      const s = klemm((t - A.warn - A.fall) / 0.4, 0, 1);
      this.schutt.position.y = this.tor.y - 2.4 * (1 - glatt(s));
      this.helligkeit(1 - klemm((t - A.warn - A.fall) / 4.5, 0, 1));
      if (t > A.warn + A.fall + 4.5 && this.zustand !== 'fertig') { this.setze('fertig'); this.helligkeit(0); if (this.karte) this.karte.torZu = true; }   // elbfurt.js: Ausgang „Zurück ins Lager“
    }
  }

  // Schuttberg: Kugel, deren Kappe den Haufen deckt (flacher Haufen: tiefer, damit keine unsichtbare Wand über ihm steht)
  schuttCollider() {
    const h = this.M.schuttForm ? this.M.schuttForm[1] : 1, r = 4.0, oben = 2.2 * h;
    return this.welt.createCollider(R.ColliderDesc.ball(r).setTranslation(this.tor.x, this.tor.y + oben - r, this.tor.z));
  }

  // ---------- Endzustand ohne Ablauf (start.js beim Wiederkommen, wenn torZu gemerkt ist; Gast, der spät zu einem fertigen Tor kommt):
  // Pfeiler liegen, Gewölbe weg, Schuttberg und Brocken vor dem Tor, Glut und Säule aus. Kein Ton, kein Staub, keine Leiste.
  endzustand() {
    const r = this.richtung, achse = V(r.z, 0, -r.x).normalize(), th = Math.PI / 2 - 0.025;
    const q = new T.Quaternion().setFromAxisAngle(achse, th);
    for (const P of this.pf) {
      P.z.tot = true; P.z.wert = 0; P.z.leuchten = 0;
      P.ganz.visible = false; P.riss.visible = true;
      P.innen.rotation.x = P.innen.rotation.z = 0;
      P.fall = { art: 'liegt', t: 0 };
      P.g.quaternion.copy(q);
      P.g.position.copy(P.fuss).addScaledVector(r, W.pfeilerR * (1 - Math.cos(th))).setY(P.fuss.y + W.pfeilerR * Math.sin(th));
      P.c = this.colliderWeg(P.c); this.colliderLiegend(P);
    }
    this.gewoelbe.visible = false;
    this.schutt.visible = true; this.schutt.position.copy(this.tor);
    if (!this.schuttC) this.schuttC = this.schuttCollider();
    for (const b of this.brocken) { b.b.visible = true; b.b.position.copy(b.nach); b.b.rotation.set(b.dreh.x, b.dreh.y, b.dreh.z); }
    // wie nach einem echten Einsturz (einsturzBild ist am Ende: Schutt oben, Säule aus, kein Warnkreis)
    this.ein = { t: W.einsturz.warn + W.einsturz.fall + 5, staubT: 0, schlag: true };
    this.kampf = false; this.druck = []; this.kette = [];
    this.setze('fertig'); this.fertigT = 9;
    this.helligkeit(0);
    if (this.karte) this.karte.torZu = true;
    this.leiste?.classList.remove('an');
    this.anzeige = this.nach = 0;
    this.ende = true;
    this.gf?.endzustand();
    this.zieleNachfuehren();
  }

  // ---------- Glutstöße: Kreis, dann Ausbruch (jeder zeichnet sie; nur Gastgeber/allein trifft) ----------
  druckBild(dt) {
    const D = W.druck;
    for (const w of this.druck) {
      w.t += dt;
      if (!w.aus && w.t >= D.warn) {
        w.aus = true;
        const p = w.p.clone().setY(w.p.y + 0.3);
        this.fx.funken?.(p.clone(), '#ff3a2a', 22, 7, 0.7);
        this.fx.blitz?.(p.clone(), '#ff3030', 2.6, 0.22);
        this.fx.rauch?.(p.clone(), { n: 7, farbe: '#2a1416', groesse: 1.2, dauer: 1.4, tempo: 2.4, richtung: V(0, 1, 0) });
        this.fx.ring?.(w.p.clone().setY(w.p.y + 0.06), '#c41e2a', D.r, 0.35);
        toene.spiele('glutring', { p, pegel: 0.9, tief: 2 });
        if (!this.gast) for (const h of (this.H || [])) {
          if (h.tot) continue;
          const d = V(h.fuss.x - w.p.x, 0, h.fuss.z - w.p.z);
          if (d.length() < D.r && h.fuss.y - w.p.y < 1.6 && h.fuss.y - w.p.y > -1.2) this.treffen(h, w.schaden ?? D.schaden, d.lengthSq() > 1e-4 ? d : this.richtung.clone(), D.wucht, false);
        }
      }
    }
    this.druck = this.druck.filter(w => w.t < D.warn + 0.35);
  }

  // ---------- Stand für die Gäste (gegnernetz.standTeil) und Übernahme beim Gast ----------
  stand() {
    return {
      s: ZUSTAND.indexOf(this.zustand), t: r2(this.zt), lm: Math.round(this.lebenMax), k: this.kampf ? 1 : 0,
      l: this.pf.map(P => Math.round(Math.max(0, P.z.wert))),
      f: this.pf.map(P => (P.fall ? [FALL.indexOf(P.fall.art), r2(P.fall.t)] : 0)),
      a: this.fa.map(F => (F.tot ? 0 : 1)),
      d: this.druck.map(w => [w.id, r2(w.p.x), r2(w.p.y), r2(w.p.z), r2(w.t)]),
      e: this.ein ? r2(this.ein.t) : -1,
      ...(this.gf ? { g: this.gf.stand() } : {}),
    };
  }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); }
  folgen() {
    const e = this.letzterStand;
    if (!e || e._neu === this.standZeit) return;
    e._neu = this.standZeit;
    // Gastgeber hat das Tor schon fertig (gemerkt oder lange vorbei), der Gast nicht: gleich ans Ende, ohne Fall und Staub nachzuspielen
    if (ZUSTAND[e.s] === 'fertig' && !this.ein) {
      this.endzustand();
      this.fa.forEach((F, i) => { if (!e.a[i] && !F.tot) { F.tot = true; F.z.tot = true; F.k.visible = false; F.c = this.colliderWeg(F.c); } });
      this.zieleNachfuehren();
    }
    // umgekehrt: Gast kennt das Tor als verschüttet (eigener Tab), beim Gastgeber steht es noch: dem Gastgeber folgen
    if (this.ende && ZUSTAND[e.s] !== 'fertig' && e.e < 0) this.zuruecksetzen();
    this.zustand = ZUSTAND[e.s] || 'ruht'; this.zt = e.t;
    if (e.k && !this.kampf) { this.kampf = true; this.leiste.classList.add('an'); }
    if (e.lm && e.lm !== this.lebenMax) { this.lebenMax = e.lm; for (const P of this.pf) P.z.voll = e.lm; }
    this.pf.forEach((P, i) => {
      if (!P.fall) {
        P.z.wert = e.l[i];
        if (e.l[i] <= P.z.voll * this.W.riss && !P.riss.visible) this.reissen(P);
      }
      const f = e.f[i];
      if (f && !P.fall) { this.pfeilerBricht(P); P.fall.art = FALL[f[0]] || 'wanken'; P.fall.t = f[1]; if (P.fall.art === 'liegt') { P.fall.art = 'fallen'; P.fall.t = W.fallen; } }
    });
    this.fa.forEach((F, i) => { if (!e.a[i] && !F.tot) this.fassExplodiert(F); });
    for (const [id, x, y, z, t] of e.d || []) if (!this.druck.some(w => w.id === id) && id > (this.druckGesehen || 0)) { this.druckGesehen = id; this.druck.push({ id, p: V(x, y, z), t, aus: false }); }
    if (e.g && this.gf && !this.ende) this.gf.folgen(e.g);
    if (e.e >= 0 && !this.ein) { this.einsturzBeginnen(); this.ein.t = e.e; }
  }

  // ---------- Ziele und Bild ----------
  zieleNachfuehren() {
    this.liste = this.alle.filter(t => !t.tot);
  }
  zeichnen(dt) {
    // Streifen unter wankenden Pfeilern (zeigt, wohin er fällt)
    this.pf.forEach((P, i) => {
      const o = this.streifen[i], an = P.fall && (P.fall.art === 'wanken' || (P.fall.art === 'fallen' && P.fall.t < W.fallen * 0.8));
      o.visible = !!an;
      if (!an) return;
      const r = this.richtung;
      o.position.set(P.fuss.x, P.fuss.y + 0.08, P.fuss.z);
      o.rotation.set(-Math.PI / 2, Math.atan2(r.x, r.z) + Math.PI, 0, 'YXZ');
      o.scale.set(W.breite * 2, W.laenge, 1);
      o.material.opacity = 0.12 + 0.1 * (0.5 + 0.5 * Math.sin(this.uhr * 18));
    });
    // Einsturz: Kreis um das Tor während der Warnzeit
    const E = this.ein, k = this.einsturzKreis;
    k.visible = !!E && E.t < W.einsturz.warn + W.einsturz.fall;
    if (k.visible) {
      const u = klemm(E.t / W.einsturz.warn, 0, 1);
      k.position.set(this.tor.x, this.tor.y + 0.1, this.tor.z);
      k.children[1].scale.setScalar(Math.max(0.05, u * W.einsturz.r));
      k.children[0].material.opacity = u > 0.75 ? 0.5 + 0.5 * Math.sin(E.t * 40) : 0.85;
    }
    // Glutstöße
    this.druckKreise.forEach((g, i) => {
      const w = this.druck[i];
      g.visible = !!w && w.t < W.druck.warn;
      if (!g.visible) return;
      const u = klemm(w.t / W.druck.warn, 0, 1);
      g.position.set(w.p.x, w.p.y + 0.07, w.p.z);
      g.children[1].scale.setScalar(Math.max(0.05, u * W.druck.r));
      g.children[0].material.opacity = u > 0.7 ? 0.5 + 0.5 * Math.sin(w.t * 40) : 0.85;
    });
    // Aufleuchten bei Treffern (Stein: schwach, warm)
    for (const P of this.pf) {
      const z = P.z; z.leuchten = Math.max(0, z.leuchten - dt * 4);
      const l = z.leuchten ** 2 * 0.3;
      for (const m of P.mats) m.emissive.setRGB(l, l * 0.55, l * 0.3);
    }
    // Leiste: Summe der tragenden Pfeiler
    if (this.kampf && !this.leiste.classList.contains('an') && this.zustand !== 'fertig') this.leiste.classList.add('an');
    const anteil = this.gf ? klemm(this.gf.leben / this.gf.lebenMax, 0, 1) : klemm(this.pf.reduce((s, P) => s + Math.max(0, P.z.wert), 0) / (this.lebenMax * this.pf.length), 0, 1);
    this.anzeige += (anteil - this.anzeige) * Math.min(1, dt * 12);
    this.nach = this.nach > this.anzeige ? Math.max(this.anzeige, this.nach - dt * 0.25) : this.anzeige;
    this.leisteWert.style.transform = `scaleX(${this.anzeige.toFixed(4)})`;
    this.leisteNach.style.transform = `scaleX(${this.nach.toFixed(4)})`;
    for (const q of this.punkte) {
      const z = this.ziel[q.dataset.t];
      q.className = z.tot ? 'weg' : z.name.startsWith('pfeiler') && z.wert < z.voll * this.W.riss ? 'halb' : '';
    }
    if (this.zustand === 'fertig' && (this.fertigT = (this.fertigT || 0) + dt) > 3) this.leiste.classList.remove('an');
  }
}
