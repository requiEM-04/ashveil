// Die Palmengärten (Akt II, Insel 12): drei Schieber halten das Wasser, auf jedem klebt ein Siegel aus faulem Wachs. Baut auf brunnen.js auf.
//   Ablauf je Schieber: Siegel abschlagen (wie am Brunnen, nur schwächer), dann das Brett an der Haspel aufziehen (ansprechen, feldzug/wadi.js;
//   ein paar Sekunden dabeibleiben, sonst sinkt es wieder). Dann läuft das Wasser in seine Kanäle: im Westen durch die Hofmauer, im Osten über
//   die hohe Rinne auf das Rad, das sich zu drehen beginnt. Der Schieber mit herz (Speicherburg) geht erst auf, wenn beide Gärten offen sind,
//   sonst drückt das Wasser dagegen. Danach springen die Maskierten von den Dächern (marker.boss.endwelle).
// Das erste Wasser ist trüb. Sind die Maskierten besiegt, wird es von der Quelle her klar, das Becken ist voll und die Gärten werden grün.
// marker.boss wie beim Brunnen, dazu: { teile (glb mit schieber_brett und wasserrad), quelle: [x, y, z], ort: [x, y, z] der Welle,
//   becken: { x, z, leer, voll } halbe Maße und Wasserhöhen, rad: { p, dreh, siegel }, siegel: [{ …, tor: { p, dreh }, stand: [x, y, z],
//   laeufe: [{ ab (m Weg, ab dem dieser Lauf beginnt), p: [[x, y, z, halbe Breite], …] }] }] }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.124';
import * as toene from './toene_datei.js?v=n0.124';
import { Brunnen } from './brunnen.js?v=n0.124';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
const ORDNER = new URL('../../../modelle/', import.meta.url).href;
const G = { hub: 2.02, zug: 2.6, sinken: 5, nah: 3.0, tempo: 8, fuellen: 8, voll: 40, rad: 0.85, klarBis: 170 };   // Meter, Sekunden, m/s; voll: ab diesem Weg steigt das Becken
const TROCKEN = { a: [1.95, 1.62, 0.72], b: [2.5, 1.8, 0.82] }, GRUEN = { a: [1.02, 1.62, 0.6], b: [1.7, 1.78, 0.74] };   // Halme (bewuchs.js, wie regionen.js gras)
const WORTE = {
  wach: ['Die versiegelten Schieber', 'Faules Wachs klebt auf dem Brett. Schlag es ab'], schutz: ['', ''],
  bruch: ['Das Siegel ist ab', 'Jetzt den Schieber aufziehen'], druck: ['Das Wasser drückt dagegen', n => n > 1 ? 'Erst müssen beide Gärten offen sein' : 'Erst muss auch der andere Garten offen sein'],
  offen: ['Der Schieber ist offen', n => n ? 'Noch ein Garten, dann der Schieber in der Burg' : 'Jetzt der große Schieber in der Speicherburg'], welle: ['Die Maskierten', 'Sie springen von den Dächern'], klar: ['Das Wasser läuft', 'Ein Kanal, zwei Gärten'],
};

export class Gaerten extends Brunnen {
  get worte() { return WORTE; }
  get ort() { return this.ort_ ||= V(...(this.M.ort || this.M.quelle)); }
  get alleAuf() { return this.S.every(S => S.offen); }
  get zuAussen() { return this.S.filter(S => !S.m.herz && !S.offen).length; }
  laeuft(S) { return S.offen; }
  faktor() { return 1; }

  async laden(loader) {
    const s = werkstoffe((await loader.loadAsync(ORDNER + this.M.teile)).scene, this.M.teile.split('/').pop()); await werkstoffeBereit();
    const kopie = n => { const k = s.getObjectByName(n).clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); k.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return k; };
    const R = this.M.rad; this.rad = new T.Group(); this.rad.position.set(...R.p); this.rad.rotation.y = R.dreh; this.radBild = kopie('wasserrad'); this.rad.add(this.radBild); this.radV = 0;
    this.bretter = this.M.siegel.map(m => { const g = new T.Group(); g.position.set(...m.tor.p); g.rotation.y = m.tor.dreh; g.add(kopie('schieber_brett')); return g; });
    this.fuellung = 0; await super.laden(loader); this.gruppe.add(this.rad, ...this.bretter);
    return this;
  }

  // ---------- Wasser ----------
  // Anteil klares Wasser an einem Ort: klar ist die Strecke, die es von der Quelle her schon geschafft hat
  reinBei(N) { const { positionWorld, texture, vec2, length, smoothstep } = T.TSL, Q = this.M.quelle, q = positionWorld.xz; return smoothstep(0, 9, this.klar.sub(length(q.sub(vec2(Q[0], Q[2])))).add(texture(N, q.mul(0.09)).b.sub(0.5).mul(7))); }
  beckenBauen(N) {
    const { positionWorld, texture, vec2, vec3, float, color, mix, smoothstep, transformNormalToView } = T.TSL, { zeit } = this, B = this.M.becken, q = positionWorld.xz;
    const n1 = texture(N, q.mul(0.14).add(vec2(zeit.mul(0.012), zeit.mul(0.02)))), n2 = texture(N, vec2(q.y, q.x).mul(0.31).add(vec2(zeit.mul(-0.02), zeit.mul(0.016)))), rein = this.rein = this.reinBei(N);
    const m = new T.MeshStandardNodeMaterial({ name: 'gartenwasser', transparent: true, metalness: 0 }), schlick = smoothstep(0.45, 0.66, n1.b.mul(0.7).add(n2.a.mul(0.3)));
    m.colorNode = mix(mix(color('#33290f'), color('#5d4c25'), schlick), color('#0f4a4c'), rein);
    m.opacityNode = mix(float(0.95), float(0.66), rein); m.roughnessNode = mix(mix(float(0.12), float(0.45), schlick), float(0.07), rein); m.emissiveNode = color('#1c8f8b').mul(rein).mul(0.05);
    m.normalNode = transformNormalToView(vec3(n1.r.add(n2.r).sub(1).mul(0.8), 1.9, n1.g.add(n2.g).sub(1).mul(0.8)).normalize());
    this.becken = new T.Mesh(new T.PlaneGeometry(B.x * 2, B.z * 2).rotateX(-Math.PI / 2), m); this.becken.position.set(this.mitte.x, B.leer, this.mitte.z); this.becken.receiveShadow = true; this.gruppe.add(this.becken);
  }
  // Im Kanal läuft das Wasser ruhig: lange, schmale Streifen in Fließrichtung, das erste Wasser ist lehmbraun und undurchsichtig
  flussBauen(N) {
    super.flussBauen(N, this.rein);
    const { uv, attribute, texture, vec2, vec3, float, color, mix, smoothstep, abs, transformNormalToView } = T.TSL, { zeit, rein } = this, l = this.fluss, u = uv(), steil = attribute('steil', 'float');
    const s1 = texture(N, vec2(u.x.mul(0.34), u.y.mul(0.07).sub(zeit.mul(0.085)))), s2 = texture(N, vec2(u.x.mul(0.52).add(u.y.mul(0.05)).add(0.4), u.y.mul(0.13).sub(zeit.mul(0.15))));
    const streif = smoothstep(0.52, 0.8, s1.b.mul(0.55).add(s2.a.mul(0.45))), rand = smoothstep(0.7, 1.0, abs(u.x).add(s2.b.sub(0.5).mul(0.35))), hell = streif.mul(0.2).add(rand.mul(0.3));
    const flach = mix(mix(color('#4d3a1b'), color('#a08850'), hell), mix(color('#123f41'), color('#b9d3cc'), hell), rein);
    l.colorNode = mix(flach, l.colorNode, steil);
    l.opacityNode = mix(mix(float(0.96), float(0.74), rein).mul(smoothstep(1.02, 0.9, abs(u.x))), l.opacityNode, steil);
    l.roughnessNode = mix(mix(float(0.3), float(0.1), rein).add(hell.mul(0.4)), l.roughnessNode, steil);
    l.normalNode = transformNormalToView(vec3(s1.r.sub(0.5).add(s2.r.sub(0.5)).mul(0.55), 1.7, s1.g.sub(0.5).add(s2.g.sub(0.5)).mul(0.3)).normalize());
  }
  schleierBauen() { this.schleier = new T.Group(); }
  laufBauen(S) {
    if (S.zweige) return;
    S.zweige = S.m.laeufe.map((l, i) => { const Z = { i: S.i + '_' + i, p: S.p, m: { lauf: l.p }, ab: l.ab }; super.laufBauen(Z); return Z; });
    S.ende = Math.max(...S.zweige.map(Z => Z.ab + Z.wege[Z.wege.length - 1]));
  }
  laufStellen(S, m) { S.laufM = m; for (const Z of S.zweige || []) super.laufStellen(Z, Math.max(0, m - Z.ab)); }

  zuruecksetzen(erst = false) {
    for (const S of this.S) { S.offen = false; S.zieht = false; S.auf = 0; S.gDort = S.g.position.y; if (!erst) S.g.position.y = S.p.y; }
    this.fuellung = 0; this.radV = 0; super.zuruecksetzen(erst); this.klar.value = -9; this.brettStellen(); this.grasStellen(0);
  }
  brettStellen() { this.S.forEach((S, i) => { const h = glatt(S.auf) * G.hub; this.bretter[i].position.y = S.m.tor.p[1] + 0.06 + h; S.g.position.y = S.p.y + h; }); }
  grasStellen(u) {
    if (Math.abs(u - (this.gras ?? -1)) < 0.004) return; const U = (this.bewuchs ||= this.szene.getObjectByName('bewuchs')?.userData.bewuchs)?.U; if (!U) return; this.gras = u;
    for (const k of ['a', 'b']) U[k].value.set(...TROCKEN[k].map((x, i) => x + (GRUEN[k][i] - x) * u)).multiplyScalar(0.7);
  }

  // ---------- Aufziehen ----------
  // Der Held (jeder im Raum) hat an der Haspel angefasst
  ziehen(S) {
    if (S.offen || !S.z.tot) return;
    if (S.m.herz && this.zuAussen) { this.worteZeigen('druck', this.zuAussen); return; }
    if (this.gast) this.netz?.aktionen?.push({ gb: 1, m: 'zug', z: S.z.name }); else S.zieht = true;
  }
  worteZeigen(w, n) { const [text, unter] = WORTE[w]; this.gegner.meldung = { text, unter: typeof unter === 'function' ? unter(n) : unter }; }
  aktion(a) { if (a.m === 'zug') { const S = this.S[+String(a.z).slice(7)]; if (S?.z.tot && !(S.m.herz && this.zuAussen)) S.zieht = true; } else super.aktion(a); }
  rechnen(dt) {
    super.rechnen(dt);
    for (const S of this.S) {
      if (S.offen || (!S.zieht && !S.auf)) continue;
      const q = S.m.stand, da = this.H.some(h => !h.tot && Math.hypot(h.fuss.x - q[0], h.fuss.z - q[2]) < G.nah && Math.abs(h.fuss.y - q[1]) < 2.2);
      if (!da) S.zieht = false;
      S.auf = klemm(S.auf + (S.zieht ? dt / G.zug : -dt / G.sinken), 0, 1);
      if (S.auf >= 1) this.oeffnen(S);
    }
  }
  oeffnen(S, leise = false) {
    if (S.offen) return; S.offen = true; S.zieht = false; S.auf = 1; if (leise) return;
    const p = V(...S.m.tor.p); p.y += 0.6;
    this.fx.splitter?.(p, { n: 60, farbe: '#a08a5a', tempo: 6, dauer: 1.0, groesse: 0.08, richtung: S.vorn, stoff: 'wasser' }); this.fx.rauch?.(p, { n: 8, farbe: '#a89468', groesse: 1.3, dauer: 1.6, tempo: 1.6, richtung: S.vorn });
    this.fx.wucht?.({ wackeln: S.m.herz ? 16 : 8 }); toene.spiele('wasser_explosion', { p, pegel: S.m.herz ? 1.3 : 0.9, tief: 4 });
    if (this.gast) return;
    if (!this.alleAuf) { this.worteZeigen('offen', this.zuAussen); return; }
    this.setze('bruch'); this.kampf = true; toene.spiele('erdstoss', { p, pegel: 1.1, tief: 6 });
  }
  nachBruch(S) { this.ruhen(); this.worteZeigen('bruch'); }
  // Bis dahin schläft die Welle (brunnen.js), dann stehen sie oben auf den Speichern und springen in den Hof
  welleKommt(G) {
    this.gegner.meldung = { text: G.titel || this.worte.welle[0], unter: this.worte.welle[1] };
    this.gegner.lauern(G);
    for (const g of G.glieder) this.fx.rauch?.(g.p.clone().setY(g.p.y + 0.3), { n: 9, farbe: '#c9ae7c', groesse: 1.1, dauer: 1.2, tempo: 1.5 });
    toene.spiele('erdstoss', { p: this.ort, pegel: 0.5, tief: 3 });
    this.gegner.gruppeWecken(G);
  }

  // ---------- Bild ----------
  wasserBild(dt) {
    this.zeit.value = this.uhr; let gruen = 0;
    this.S.forEach((S, i) => {
      if (S.zieht || S.auf !== S.aufBild) { if (S.zieht && (S.klackT = (S.klackT ?? 0) - dt) <= 0) { S.klackT = 0.34; toene.spiele('schritt_stein', { p: V(...S.m.tor.p), pegel: 0.9, tief: 5 }); } S.aufBild = S.auf; this.brettStellen(); }
      if (!S.offen || !S.zweige) return;
      if (S.laufM < S.ende) {
        this.laufStellen(S, S.laufM + dt * G.tempo);
        if ((S.gischtT = (S.gischtT ?? 0) - dt) <= 0) { S.gischtT = 0.16; for (const Z of S.zweige) { const w = S.laufM - Z.ab; if (w > 0 && w < Z.wege[Z.wege.length - 1]) { const q = Z.bahn[Z.spitze]; this.fx.splitter?.(V(q.x, q.y + 0.1, q.z), { n: 5, farbe: '#a9946a', tempo: 1.6, richtung: V(0, 1, 0), dauer: 0.5, groesse: 0.05, stoff: 'wasser' }); } } }
      }
      if (!S.m.herz) gruen += 0.3 * klemm(S.laufM / S.ende, 0, 1);
      if (i === this.M.rad.siegel) { const an = S.laufM > 29; this.radV += ((an ? G.rad : 0) - this.radV) * Math.min(1, dt * 0.6); this.radBild.rotation.z -= this.radV * dt; }
      if (S.m.herz && S.laufM > G.voll && this.fuellung < 1) { this.fuellung = Math.min(1, this.fuellung + dt / G.fuellen); this.beckenStellen(); }
    });
    if (this.zustand === 'klar' || this.zustand === 'fertig') { const u = this.zustand === 'fertig' ? 1 : klemm(this.zt / 6.5, 0, 1); this.klar.value = -9 + (G.klarBis + 9) * u; this.lichtStellen(glatt(u * 1.3)); gruen += 0.4 * u; }
    this.grasStellen(gruen);
  }
  beckenStellen() { const B = this.M.becken, y = B.leer + (B.voll - B.leer) * glatt(this.fuellung); this.becken.position.y = y; for (const f of this.karte?.wasser?.flaechen || []) f.y = y; }

  // ---------- Endzustand und Netz ----------
  endzustand() {
    for (const S of this.S) { this.brechen(S, true); this.oeffnen(S, true); S.laufM = 1e4; }
    this.fuellung = 1; this.beckenStellen(); this.radV = G.rad; super.endzustand(); this.klar.value = G.klarBis; this.brettStellen(); this.grasStellen(1);
  }
  stand() { return { ...super.stand(), o: this.S.map(S => S.offen ? 2 : Math.round(S.auf * 100) / 100 * (S.zieht ? 1 : -1)) }; }
  folgen() {
    const e = this.letzterStand, neu = e && e._neu !== this.standZeit; super.folgen(); if (!neu || !e.o) return;
    this.S.forEach((S, i) => { const o = e.o[i]; if (o === 2) { this.oeffnen(S); return; } if (S.offen) { S.offen = false; this.laufStellen(S, 0); } S.auf = Math.abs(o); S.zieht = o > 0; });
  }
}
