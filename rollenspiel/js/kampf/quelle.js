// Die alte Quelle (Akt II, Insel 16): eine runde Zisterne unter dem Fels. Wachs verschließt das Tor im Westen und den Quellmund im Osten, im
// faulen Wasser in der Mitte liegt der Siegelkoloss (siegelkoloss.js), er läuft ganz für sich.
//   Ist er besiegt: nach Q.wartet Sekunden sprengt der Berg das Wachs im Quellmund, das Wasser stürzt in die Zisterne, vom Quellmund aus wird sie
//   klar, das Licht dreht von Schwefelgelb auf Türkis, das Wachs im Tor schmilzt und das Wasser läuft durch den Torgang hinaus in den Bach.
//   Danach ist marker.boss.merke gemerkt, und durch das Tor kommt man ebenerdig hinaus.
// Nach außen ein einziger großer Gegner: Ziele, Treffer und Anzeige sind die des Kolosses. Rechnen: allein oder Gastgeber; Gäste zeigen den Stand.
//   Folgen früherer Entscheidungen (gemerkt, beim Gastgeber): schwach: [{ merke, siegel, rest }], dieses Siegel hält nur noch den Anteil rest und tropft;
//   selten: { merke, k }, mit diesem Schlüssel schickt er seine Fliegen seltener.
// marker.boss: { art: 'quelle', datei (glb mit wachspfropf, wachsrest, kerzen, kerzen_um), titel, mitte, merke, wasser (Höhe), innen, aussen (Radien der Wasserfläche), auge: { r, y },
//   tor: { p, dreh, dick }, mund: { p, dreh }, lauf: [[x, y | null, z, breite], …] (durch das Tor in den Bach), koloss: { … wie marker.boss des Siegelkolosses },
//   schwach, selten, oben (darüber ist man nicht mehr in der Zisterne), wachen: [Gruppen, die fort sind, wenn alles gemerkt ist],
//   kerzen: [[x, y, z], …] (Mitten der Kerzengruppen, dort raucht es, wenn sie umfallen) }
import * as T from 'drei';
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.122';
import { R } from '../physik.js?v=n0.122';
import * as toene from './toene_datei.js?v=n0.122';
import { Brunnen, rauschen } from './brunnen.js?v=n0.122';
import { Siegelkoloss } from './siegelkoloss.js?v=n0.122';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, r2 = x => +(+x).toFixed(2);
const wuerfel = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const ORDNER = new URL('../../../modelle/', import.meta.url).href;
export const Q = { wartet: 4.6, klar: [0.8, 9], schmilzt: [6.5, 10.5], offen: 9, laeuft: 10, tempo: 9, fertig: 16, kerzen: 4.55 };   // Sekunden nach dem Bersten, Meter je Sekunde; kerzen: so lange nach dem Aufwachen stehen sie noch
// Netz heller Linien, wie Licht unter bewegtem Wasser sie wirft: Abstand zu den Grenzen zwischen verstreuten Punkten, kachelbar
let LICHTNETZ = null;
const lichtnetz = () => {
  if (LICHTNETZ) return LICHTNETZ;
  const n = 128, P = Array.from({ length: 34 }, (_, i) => [wuerfel(i * 1.7 + 0.3), wuerfel(i * 2.9 + 5.1)]), d = new Uint8Array(n * n * 4), ab = x => { x = Math.abs(x); return Math.min(x, 1 - x); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let a = 9, b = 9; for (const [x, y] of P) { const q = Math.hypot(ab(i / n - x), ab(j / n - y)); if (q < a) { b = a; a = q; } else if (q < b) b = q; } const k = (j * n + i) * 4, w = klemm(1 - (b - a) / 0.06, 0, 1); d[k] = d[k + 1] = d[k + 2] = 255 * w * w; d[k + 3] = 255; }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return LICHTNETZ = t;
};
const ZUSTAND = ['ruht', 'faellt', 'bricht', 'fertig'];
const WORTE = { bricht: ['Die Quelle bricht auf', 'Das Wasser sucht seinen alten Weg'], offen: ['Das Tor ist frei', 'Folge dem Wasser hinaus'] };

export class Quelle extends Brunnen {
  // Der Koloss bekommt alles, was start.js an den großen Gegner der Insel hängt
  set fx(v) { this.fx_ = v; if (this.koloss) this.koloss.fx = v; } get fx() { return this.fx_; }
  set netz(v) { this.netz_ = v; if (this.koloss) this.koloss.netz = v; } get netz() { return this.netz_; }
  set element(v) { this.element_ = v; if (this.koloss) this.koloss.element = v; } get element() { return this.element_; }
  set handles(v) {} get handles() { return this.koloss?.handles || new Map(); }
  set liste(v) {} get liste() { return this.koloss?.liste || []; }
  set alle(v) {} get alle() { return this.koloss?.alle || []; }
  set ziel(v) {} get ziel() { return this.koloss?.ziel || {}; }
  set kampf(v) {} get kampf() { return !!this.koloss?.kampf; }
  set zustand(v) { this.eigen = v; } get zustand() { const k = this.koloss; return k?.kampf && !['ruht', 'tot', 'fertig'].includes(k.zustand) ? 'koloss' : this.eigen; }
  get besiegt() { return this.eigen === 'bricht' || this.eigen === 'fertig'; }
  get offen() { return this.eigen === 'fertig' || this.eigen === 'bricht' && this.zt > Q.offen; }

  async laden(loader) {
    const M = this.M, s = werkstoffe((await loader.loadAsync(ORDNER + M.datei)).scene, M.datei.split('/').pop()); await werkstoffeBereit();
    const kopie = n => { const k = s.getObjectByName(n).clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); k.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return k; };
    const setzen = (n, p, dreh) => { const k = kopie(n), g = new T.Group(); g.add(k); g.position.set(...p); g.rotation.y = dreh; this.gruppe.add(g); return g; };
    const innen = [M.tor.p[0] + Math.sin(M.tor.dreh) * -M.tor.dick, M.tor.p[1], M.tor.p[2] + Math.cos(M.tor.dreh) * -M.tor.dick];
    this.tor = [setzen('wachspfropf', M.tor.p, M.tor.dreh), setzen('wachspfropf', innen, M.tor.dreh + Math.PI)]; this.torRest = [setzen('wachsrest', M.tor.p, M.tor.dreh), setzen('wachsrest', innen, M.tor.dreh + Math.PI)];
    this.mund = setzen('wachspfropf', M.mund.p, M.mund.dreh); this.mundRest = setzen('wachsrest', M.mund.p, M.mund.dreh);
    this.kerzen = [setzen('kerzen', M.koloss.p, 0), setzen('kerzen_um', M.koloss.p, 0)]; this.kerzenStellen(false);
    const riegel = (p, dreh, dick) => this.welt.createCollider(R.ColliderDesc.cuboid(2.0, 2.1, dick).setTranslation(p[0] - Math.sin(dreh) * dick * 0.6, p[1] + 2.1, p[2] - Math.cos(dreh) * dick * 0.6).setRotation({ x: 0, y: Math.sin(dreh / 2), z: 0, w: Math.cos(dreh / 2) }));
    this.torC = riegel(M.tor.p, M.tor.dreh, M.tor.dick / 2 + 0.1); this.mundC = riegel(M.mund.p, M.mund.dreh, 0.5);
    this.lichter = Object.fromEntries((this.karte?.lichter || []).filter(l => l.name).map(l => [l.name, l]));
    this.zeit = T.TSL.uniform(0); this.klar = T.TSL.uniform(0); this.schein = T.TSL.uniform(0); this.guss = T.TSL.uniform(0); this.tagU = T.TSL.uniform(1);
    const N = rauschen(); this.seeBauen(N); this.flussBauen(N); this.sturzBauen(); this.wasserlichtBauen(N); this.strahlBauen(N);
    this.S = { i: 0, p: V(...M.tor.p), m: { lauf: M.lauf }, laufM: 0 };
    const k = new Siegelkoloss({ szene: this.szene, welt: this.welt, gegner: this.gegner, effekte: this.effekte, marker: { art: 'siegelkoloss', ...M.koloss }, karte: this.karte, hoehe: this.hoehe });
    // Wer oben auf dem Dach geht, steht nicht vor ihm; steigt der Letzte aus der Zisterne, sinkt er zurück ins Wasser
    k.helden = ctx => (this.gegner._helden || [{ id: null, fuss: ctx.fuss, tot: ctx.heldTot }]).map(h => (h.fuss.y > M.oben ? { ...h, tot: true } : h));
    await k.laden(loader); for (const z of k.alle) z.gruppe = this; this.koloss = k; Object.assign(k, { fx: this.fx_, netz: this.netz_, element: this.element_ });
    const neu = k.zuruecksetzen.bind(k); k.zuruecksetzen = (...a) => { neu(...a); this.schwaechen(); }; this.schwaechen();
    this.szene.add(this.gruppe); this.zuruecksetzen(true); return this;
  }
  // Ein schlecht gegossenes Siegel hält weniger; das Leben sinkt um denselben Anteil
  schwaechen() {
    this.weich = []; const k = this.koloss, W = k.artDaten.W; if (!k.ziel || this.netz_?.rolle === 'gast') return;
    for (const S of this.M.schwach || []) if (this.gemerkt?.(S.merke) && k.ziel[S.siegel]) { const z = k.ziel[S.siegel]; z.wert = z.voll * S.rest; k.leben -= (1 - S.rest) * k.lebenMax * (1 - W.kernAnteil) / 4; this.weich.push(S.siegel); }
    k.anzeige = k.nach = k.leben / k.lebenMax;
  }

  // ---------- Wasser ----------
  // Die Fläche zwischen Sockel und Wand: faul und zäh, klar wird sie vom Quellmund aus
  seeBauen(N) {
    const { positionWorld, texture, vec2, vec3, float, color, mix, smoothstep, length, abs, sin, transformNormalToView } = T.TSL, { zeit, klar, guss } = this, M = this.M, q = positionWorld.xz;
    const m = new T.MeshStandardNodeMaterial({ name: 'quellwasser', transparent: true, metalness: 0 }); m.envMapIntensity = 0.35;   // unter der Decke spiegelt sich kaum Himmel
    const d = length(q.sub(vec2(M.mund.p[0], M.mund.p[2]))), n1 = texture(N, q.mul(0.10).add(vec2(zeit.mul(0.011), zeit.mul(-0.008)))), n2 = texture(N, vec2(q.y, q.x).mul(0.27).add(vec2(zeit.mul(-0.019), zeit.mul(0.015))));
    const rein = smoothstep(0.0, 4.5, klar.mul(58).sub(d).add(n1.b.sub(0.5).mul(9))), haut = smoothstep(0.42, 0.62, n1.b.mul(0.7).add(n2.a.mul(0.3))), ader = smoothstep(0.045, 0.0, abs(n1.b.sub(0.5))), front = smoothstep(0.0, 0.4, rein).mul(smoothstep(1.0, 0.5, rein));
    // Schaum: dicht, wo der Schwall auftrifft, darum Ringe, die nach außen laufen und zerreißen
    const F = vec2(M.mund.p[0] + Math.sin(M.mund.dreh) * 2.0, M.mund.p[2] + Math.cos(M.mund.dreh) * 2.0), f = length(q.sub(F)), rand = f.add(n2.b.sub(0.5).mul(1.6)), ringe = smoothstep(0.35, 1.0, sin(rand.mul(2.6).sub(zeit.mul(3.4)))), schaum = smoothstep(2.6, 0.9, rand).add(ringe.mul(smoothstep(8.5, 1.5, f)).mul(n1.a.mul(0.9).add(0.1)).mul(0.6)).clamp(0, 1).mul(guss);
    m.colorNode = mix(mix(mix(color('#12160a'), color('#4b4a18'), haut), color('#0d4a4c'), rein).add(color('#b9e4dc').mul(front).mul(0.4)), color('#cfe6df'), schaum.mul(0.85)); m.opacityNode = mix(mix(mix(float(0.90), float(0.97), haut), float(0.55), rein), float(0.95), schaum);
    m.emissiveNode = color('#c8d43a').mul(ader.mul(0.12).add(float(1).sub(haut).mul(0.012))).mul(float(1).sub(rein)).add(color('#1c8f8b').mul(rein).mul(0.05)); m.roughnessNode = mix(mix(mix(float(0.14), float(0.6), haut), float(0.05), rein), float(0.6), schaum);
    m.normalNode = transformNormalToView(vec3(n1.r.add(n2.r).sub(1).mul(mix(float(0.3), float(0.8), rein)), 1.9, n1.g.add(n2.g).sub(1).mul(mix(float(0.3), float(0.8), rein))).normalize());
    const o = this.see = new T.Mesh(new T.RingGeometry(M.innen, M.aussen, 64, 1).rotateX(-Math.PI / 2), m); o.position.set(M.mitte[0], M.wasser, M.mitte[2]); o.receiveShadow = true; this.gruppe.add(o);
  }
  // Der Sturz aus dem Quellmund: ein Schleier im Bogen herab, unten Schaum
  sturzBauen() {   // ein breiter Schwall in hohem Bogen aus dem Quellmund, zwei Lagen; wo er auftrifft, schäumt die Wasserfläche (seeBauen)
    const p = this.M.mund.p, w = this.M.mund.dreh, vor = V(Math.sin(w), 0, Math.cos(w)), quer = V(Math.cos(w), 0, -Math.sin(w)); this.sturz = new T.Group(); this.sturz.visible = false; this.gruppe.add(this.sturz);
    for (const [L, x0] of [[[[-3.4, 1.95, 1.3], [-1.2, 1.9, 1.35], [0, 1.84, 1.4], [0.7, 1.68, 1.44], [1.35, 1.3, 1.5], [1.85, 0.72, 1.58], [2.2, 0.02, 1.68]], 0], [[[-3.4, 1.7, 1.2], [-0.8, 1.66, 1.25], [0.3, 1.5, 1.3], [0.9, 1.15, 1.35], [1.35, 0.6, 1.45], [1.6, 0.02, 1.6]], 2.3]]) {
      const Z = [], wege = []; let weg = 0; L.forEach(([v, y, b], i) => { if (i) weg += Math.hypot(v - L[i - 1][0], y - L[i - 1][1]); wege.push(weg); Z.push([-1, -0.5, 0, 0.5, 1].map(k => V(...p).addScaledVector(vor, v - Math.abs(k) * 0.12 * i / L.length).addScaledVector(quer, k * b).setY(p[1] + (y < 0.1 ? this.M.wasser - p[1] - 0.04 : y - Math.abs(k) * 0.1)))); });
      const o = new T.Mesh(this.netzAus(Z, (i, j) => [x0 - 0.8 + j * 0.4, wege[i] + x0], i => (i > 1 ? 1 : 0.6)), this.fluss); o.renderOrder = 2 + (x0 ? 0 : 1); this.sturz.add(o);
    }
    this.sturzOrt = V(...p).addScaledVector(vor, 2.0).setY(this.M.wasser + 0.1);
  }
  // Licht vom Wasser an Decke und Wänden: ein Netz aus hellen Linien, erst faul und schwach, dann türkis
  wasserlichtBauen(N) {
    const { uv, texture, vec2, float, color, mix, smoothstep, length, positionWorld, min, abs } = T.TSL, { zeit, klar, schein } = this, M = this.M, A = M.aussen - 0.06, SO = 12.6, RP = 14, RA = M.auge.r + 0.2;
    const aussen = r => SO + 1.2 * Math.max(0, Math.sin(Math.PI * klemm((r - RP) / (24.7 - RP), 0, 1))) ** 0.7 - 0.14, innen = r => SO + 2.7 * Math.sqrt(Math.max(0, 1 - klemm((r - RA) / (RP - RA), 0, 1) ** 2)) - 0.45;
    const g = new T.BufferGeometry(), p = [], u = [], I = [], k = 0.085, reihe = (R_, n = 48) => { const a0 = p.length / 3; R_.forEach(([r, y, wand]) => { for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push(Math.cos(a) * r, y, Math.sin(a) * r); u.push(...(wand ? [a * r * k, y * k] : [Math.cos(a) * r * k, Math.sin(a) * r * k])); } }); for (let j = 0; j < R_.length - 1; j++) for (let i = 0; i < n; i++) { const a = a0 + j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } };
    reihe([[A, 0.6, 1], [A, 4.6, 1]]); reihe([[A, 8.95, 1], [A, SO - 0.2, 1]]); reihe([24.5, 23, 21, 19, 17, 15.2, 14].map(r => [r, aussen(r)])); reihe([13.9, 12, 10, 8, 6, 4.6, RA].map(r => [r, innen(r)]));
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(I);
    const m = new T.MeshBasicNodeMaterial({ name: 'wasserlicht', transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }), q = uv();
    const L = lichtnetz(), w = texture(N, q.mul(0.8).add(vec2(zeit.mul(0.008), zeit.mul(0.006)))).rg.sub(0.5).mul(0.16), n1 = texture(L, q.mul(1.5).add(w).add(vec2(zeit.mul(0.021), zeit.mul(0.013)))).r, n2 = texture(L, vec2(q.y, q.x).mul(1.83).sub(w).add(vec2(zeit.mul(-0.017), zeit.mul(0.019)))).r;
    const P = positionWorld, netz = min(n1, n2).mul(1.5).add(n1.mul(n2)).add(n1.add(n2).mul(0.10)).mul(texture(N, q.mul(0.35).add(vec2(0, zeit.mul(0.01)))).b.mul(1.3).add(0.1)), d = length(P.xz.sub(vec2(M.mund.p[0], M.mund.p[2]))), rein = smoothstep(0.0, 6.0, klar.mul(58).sub(d));
    const hoch = smoothstep(15.5, 5.0, P.y).mul(0.55).add(0.45); const loch = smoothstep(1.7, 2.2, abs(P.z)).add(smoothstep(4.0, 4.4, P.y)).clamp(0, 1).mul(smoothstep(0.6, 1.3, P.y)).mul(smoothstep(4.6, 3.9, P.y).add(smoothstep(8.95, 9.7, P.y)));   // nicht vor den offenen Bögen von Tor und Quellmund, an Boden und Galerie weich aus
    m.colorNode = mix(color('#a8a03a').mul(0.055), color('#6fd8c8').mul(0.09), rein).mul(netz).mul(hoch).mul(schein).mul(loch); m.opacityNode = float(1);
    const o = this.wasserlicht = new T.Mesh(g, m); o.position.set(M.mitte[0], 0, M.mitte[2]); o.renderOrder = 3; this.gruppe.add(o);
  }
  // Licht durch das Auge: ein schräger Schacht voll Staub, unten heller Fleck auf dem Sockel
  strahlBauen(N) {
    const { uv, texture, vec2, float, color, mix, smoothstep, pow, abs, normalView, positionViewDirection, dot, cos } = T.TSL, { zeit, klar, schein, tagU } = this, A = this.M.auge, h = A.y - 0.3, m = new T.MeshBasicNodeMaterial({ name: 'augenlicht', transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }), u = uv();
    const kante = pow(abs(dot(normalView, positionViewDirection)), float(1.6)), staub = texture(N, vec2(u.x.mul(2), u.y.mul(1.1).add(zeit.mul(0.006)))).b.mul(0.7).add(0.45), farbe = mix(mix(color('#6d8fc4').mul(0.5), color('#e6d9a0'), tagU), mix(color('#7fb6d8').mul(0.6), color('#d9efd6'), tagU), klar);
    m.colorNode = farbe.mul(kante).mul(staub).mul(smoothstep(0.0, 0.35, u.y).mul(0.75).add(0.25)).mul(0.085).mul(schein);
    const g = new T.CylinderGeometry(A.r - 0.25, A.r + 0.55, h, 32, 1, true); g.translate(0, h / 2, 0); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + (1 - P.getY(i) / h) * 1.6); g.computeVertexNormals();
    const o = this.strahl = new T.Mesh(g, m); o.position.set(this.M.mitte[0], 0.3, this.M.mitte[2]); o.renderOrder = 4; this.gruppe.add(o);
  }
  gischt(dt) {   // Schaum am Fuß des Sturzes
    if ((this.gischtT = (this.gischtT || 0) - dt) > 0) return; this.gischtT = 0.22; const h = this.ich; if (h && Math.hypot(h.x - this.sturzOrt.x, h.z - this.sturzOrt.z) > 45) return;
    this.fx.rauch?.(this.sturzOrt.clone().add(V((Math.random() - 0.5) * 0.8, 0, (Math.random() - 0.5) * 2.6)), { n: 1, farbe: '#a9c6be', groesse: 0.7, dauer: 0.9, tempo: 0.8 });
  }

  // ---------- Zustand ----------
  setze_(z, t = 0) { if (this.eigen !== z) { this.eigen = z; this.zt = t; } }
  torStellen(u) { for (const g of this.tor) { const k = glatt(u); g.scale.set(1 + 0.12 * k, Math.max(0.001, 1 - k), 1 + 0.5 * k); g.visible = u < 0.995; } for (const g of this.torRest) g.visible = u > 0.05; }
  zuruecksetzen(erst = false) {
    this.eigen = 'ruht'; this.zt = 0; if (!erst) this.koloss.zuruecksetzen(); this.klar.value = 0; this.guss.value = 0; this.sturz.visible = false; this.mund.visible = true; this.mundRest.visible = false; this.torStellen(0); this.torC.setEnabled(true); this.mundC.setEnabled(true); this.laufStellen(this.S, 0); if (this.karte) this.karte[this.M.merke] = false; this.lichtStellen();
  }
  endzustand() {
    this.eigen = 'fertig'; this.zt = 99; this.koloss.endzustand(); this.klar.value = 1; this.guss.value = 1; this.sturz.visible = true; this.mund.visible = false; this.mundRest.visible = true; this.torStellen(1); this.torC.setEnabled(false); this.laufVoll = true;
    if (!this.gast) for (const i of this.M.wachen || []) { const G = this.gegner.gruppen?.[i]; if (G) { for (const g of G.glieder) this.gegner.schlafen?.(g); G.zustand = 'besiegt'; } }
    if (this.karte) this.karte[this.M.merke] = true; this.lichtStellen();
  }
  get gast() { return this.netz?.rolle === 'gast'; }
  // Die Kerzen auf dem Sockel brennen, solange er ruht. Sein erster Schlag wirft sie um; das folgt aus seinem Zustand, darum sehen es alle im Raum gleich
  kerzenStellen(um) {
    if (this.kerzenUm === um) return; const fallen = um && this.kerzenUm === false && this.koloss?.kampf; this.kerzenUm = um; this.kerzen[0].visible = !um; this.kerzen[1].visible = um;
    if (fallen) for (const p of this.M.kerzen || []) { this.fx.rauch?.(V(p[0], p[1] + 0.25, p[2]), { n: 4, farbe: '#8c8878', groesse: 0.7, dauer: 1.6, tempo: 1.2 }); this.fx.splitter?.(V(p[0], p[1] + 0.2, p[2]), { n: 7, farbe: '#ffb050', tempo: 2.6, dauer: 0.5, groesse: 0.035 }); }
  }
  bersten() {
    const p = V(...this.M.mund.p), w = this.M.mund.dreh, vor = V(Math.sin(w), 0, Math.cos(w)); this.mund.visible = false; this.mundRest.visible = true; this.sturz.visible = true; p.y += 1.7;
    this.fx.splitter?.(p, { n: 46, farbe: '#b9a95a', tempo: 9, dauer: 1.2, groesse: 0.13, richtung: vor.clone().setY(0.2) }); this.fx.splitter?.(p, { n: 40, farbe: '#a9d8d2', tempo: 11, dauer: 0.9, groesse: 0.07, richtung: vor }); for (let i = 0; i < 6; i++) this.fx.rauch?.(V(p.x, 0.5 + (i % 3) * 0.7, p.z + (i % 2 - 0.5) * 2).addScaledVector(vor, 0.6 + i * 0.9), { n: 2, farbe: '#9fb8ae', groesse: 1.3, dauer: 1.4, tempo: 3 }); this.fx.wucht?.({ wackeln: 14 });
    toene.spiele('quelle_bricht', { p, pegel: 1.2 }); this.gegner.meldung = { text: WORTE.bricht[0], unter: WORTE.bricht[1] };
  }

  // ---------- Je Schritt ----------
  bewegen(dt, ctx) {
    if (!this.koloss) return;
    this.uhr += dt; this.ich = ctx.fuss; if (this.eigen !== 'fertig' || this.zt < 60) this.zt += dt;
    if (this.gast) this.folgen(); else this.rechnen(dt);
    this.koloss.bewegen(dt, ctx); this.bild(dt);
  }
  rechnen(dt) {
    const k = this.koloss, S = this.M.selten; if (S && k.kampf && this.gemerkt?.(S.merke)) k.T.schwarm += dt * S.k;
    if (this.eigen === 'ruht' && k.besiegt) this.setze_('faellt');
    if (this.eigen === 'faellt' && this.zt > Q.wartet) { this.setze_('bricht'); this.bersten(); if (this.karte) this.karte[this.M.merke] = true; }
    if (this.eigen === 'bricht' && this.zt > Q.fertig) this.setze_('fertig', Q.fertig);
  }

  // ---------- Schaden und Wirkungen gehen an den Koloss ----------
  schaden(z, n, info = {}) { return this.koloss.schaden(z, n, info); }
  aktion(a) { this.koloss.aktion(a); }
  erwachen() { if (this.ich && this.ich.y < this.M.oben) this.koloss.erwachen(); }
  stoss(...a) { this.koloss.stoss(...a); } zug(...a) { this.koloss.zug(...a); } schub(...a) { this.koloss.schub(...a); } hoch(...a) { this.koloss.hoch(...a); } nass(...a) { return this.koloss.nass(...a); }
  betaeuben(...a) { return this.koloss.betaeuben(...a); } halten(...a) { return this.koloss.halten(...a); } versenken(...a) { return this.koloss.versenken(...a); } langsam(...a) { return this.koloss.langsam(...a); }
  gefahren() { return this.koloss.gefahren(); }

  // ---------- Netz ----------
  stand() { return { s: ZUSTAND.indexOf(this.eigen), t: r2(this.zt), w: this.weich.length ? this.weich : undefined, T: this.koloss.stand() }; }
  standNehmen(e) { this.letzterStand = e; e._neuQ = true; if (e.T) this.koloss.standNehmen(e.T); }
  folgen() {
    const e = this.letzterStand; if (!e?._neuQ) return; e._neuQ = false; const s = ZUSTAND[e.s] || 'ruht'; this.weich = e.w || [];
    if (s === this.eigen) { if (Math.abs(this.zt - e.t) > 0.5) this.zt = e.t; return; }
    if (s === 'ruht') { this.zuruecksetzen(true); return; } if (s === 'fertig' && this.eigen === 'ruht') { this.endzustand(); return; }   // wer weiter war als der Gastgeber, sieht dessen Stand
    this.setze_(s, e.t); if (s === 'bricht') this.bersten(); if (this.besiegt && this.karte) this.karte[this.M.merke] = true;
  }

  // ---------- Bild ----------
  lichtStellen() {
    const L = this.lichter, k = glatt(this.klar.value); for (const [n, l] of Object.entries(L)) if (n === 'auge') l.an = 1 - 0.45 * k; else if (n.startsWith('klar')) l.an = k; else if (n.startsWith('faul')) l.an = 1 - k;
    if (this.karte) this.karte.hell = 0.45 + 0.4 * k;
  }
  bild(dt) {
    const K = this.koloss; this.kerzenStellen(this.eigen !== 'ruht' || K.zustand !== 'ruht' && (K.zustand !== 'steigt' || K.zt > Q.kerzen));
    const fuss = this.ich, M = this.M, drin = fuss && Math.hypot(fuss.x - M.mitte[0], fuss.z - M.mitte[2]) < 40 && fuss.y < 14; this.zeit.value = this.uhr;
    this.schein.value += ((drin ? 1 : 0) - this.schein.value) * Math.min(1, dt * 2); this.wasserlicht.visible = this.strahl.visible = this.schein.value > 0.01; if (this.tageszeit?.hell != null) this.tagU.value += ((this.tageszeit.hell ? 1 : 0) - this.tagU.value) * Math.min(1, dt);
    const b = this.eigen === 'bricht' ? this.zt : this.eigen === 'fertig' ? 99 : -1;
    if (b >= 0) {
      this.guss.value = klemm(b / 0.9, 0, 1);
      const klar = klemm((b - Q.klar[0]) / (Q.klar[1] - Q.klar[0]), 0, 1); if (klar !== this.klar.value) { this.klar.value = klar; this.lichtStellen(); }
      const u = klemm((b - Q.schmilzt[0]) / (Q.schmilzt[1] - Q.schmilzt[0]), 0, 1); if (u !== this.torU) { if (!this.torU && u > 0 && u < 1) toene.spiele('koloss_wachs', { p: V(...M.tor.p), pegel: 1 }); this.torU = u; this.torStellen(u); }
      if (b > Q.offen && !this.torAuf) { this.torAuf = true; this.torC.setEnabled(false); if (b < 90) this.gegner.meldung = { text: WORTE.offen[0], unter: WORTE.offen[1] }; }
      if (b > Q.laeuft || this.laufVoll) { this.laufBauen(this.S); const L = this.S.wege?.at(-1) ?? 0; if (this.S.laufM < L) this.laufStellen(this.S, this.laufVoll ? L : Math.min(L, this.S.laufM + dt * Q.tempo)); }
      this.gischt(dt); if (fuss) toene.schleife('quelle_sturz', this.sturzOrt, klemm(1.15 - fuss.distanceTo(this.sturzOrt) / 42, 0, 1) * Math.min(1, b / 1.5));
    } else { this.torU = 0; this.torAuf = false; }
    // schlecht gegossene Siegel tropfen
    if (this.koloss.kampf && this.weich.length && (this.tropfT = (this.tropfT || 0) - dt) < 0) { this.tropfT = 0.5; for (const n of this.weich) { const z = this.koloss.ziel[n]; if (z && !z.tot) this.fx.splitter?.(z.rumpf.clone(), { n: 3, farbe: '#d8dc5a', tempo: 0.8, dauer: 0.9, groesse: 0.05, richtung: V(0, -1, 0) }); } }
  }
}
