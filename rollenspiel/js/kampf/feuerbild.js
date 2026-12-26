// Schwarzes Feuer der Zauber: schwarz deckt, Glut sitzt nur in Rissen, an Kanten und im Kern. Die Gestalten (Raben, brennende Federn)
// stehen in ideen.js und ideenwurf.js, hier Treffer und Einschlag dazu:
//   Einschlag  Bildfolge „oel“ (eigene Simulation): eine rußende Hülle platzt, brennende Strahlen schießen heraus, Federn stecken im Boden
//   Boden      Flammenfeld für Brandstellen und brennenden Boden
// Leistung: jeder Schritt braucht weniger gezeichnete Fläche als vorher (eine große Tafel statt zwei, weniger Ballen); alles liegt im Vorrat
// und wird beim Laden gebaut. Farben nur aus dem Element-Blatt.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, FEUERBILD); Konstruktor: this._feuerPools(szene); bereit(): this._feuerLeeren().
// Intern (nicht gespiegelt): die öffentlichen handFeuer, geschoss und einschlag verzweigen hierher.
import * as T from 'drei';
import { UMGEBUNG, szeneTiefe } from './feuer.js?v=n0.132';
import { elementFarbe, oelig, JETZT } from './elementfarben.js?v=n0.132';
import { vormult, clip, sichtTiefe, bildFolge, glutHell, tafel, kameraHoch, plaetze, platzMachen, auslauf, wandMessen, wandHalten } from './bilderbuch.js?v=n0.132';
import { zuf, zw } from './teilchen.js?v=n0.132';
import * as toeneDatei from './toene_datei.js?v=n0.132';

const { Fn, float, vec2, vec3, vec4, uv, attribute, varying, smoothstep, mix, pow, min, normalize, clamp, length, cameraPosition } = T.TSL;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);

// ---------- Flammenfeld: viele kleine Flammen am Boden in einem Aufruf (Brandstellen, brennender Boden, Klumpen) ----------
// je Flamme eine Tafel (vorher ein eigener Körper mit vier Tafeln)
class Flammenfeld {
  constructor(szene, n = 150) {
    this.n = n; this.liste = []; n = plaetze(n);
    const e = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = e.index; g.setAttribute('position', e.attributes.position); g.setAttribute('uv', e.attributes.uv);
    const neu = () => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); return a; };
    this.ort = neu(); this.dat = neu(); g.setAttribute('ort', this.ort); g.setAttribute('dat', this.dat); g.instanceCount = 0; this.g = g;
    // ort: Fuß, Höhe; dat: Bild der Folge, Breite (Vorzeichen spiegelt), Deckung, Element
    const o = attribute('ort', 'vec4'), d = attribute('dat', 'vec4'), farbe = x => elementFarbe(d.w, x).xyz, pal = [null, farbe('p1'), farbe('p2'), farbe('p3'), farbe('p4')], rauch = farbe('rauch'), oel = farbe('oel'), stufen = elementFarbe(d.w, 'stufen');
    const steil = normalize(mix(vec3(0, 1, 0), kameraHoch(), 0.35)), p = uv().sub(0.5), welt = tafel(o.xyz.add(steil.mul(o.w.mul(0.47))), steil, p, vec2(d.y.mul(o.w), o.w), float(0.06)), tiefe = varying(sichtTiefe(welt)), vBild = varying(d.x), h = clamp(o.w, 0.35, 1.6), vDeck = varying(d.z.mul(smoothstep(h.mul(0.4).add(0.1), h.mul(1.4).add(0.35), length(o.xz.sub(cameraPosition.xz)))));   // große Flammen vergehen schon 2,5 m vor der Kamera (enge Räume), kleine in der Hand erst kurz davor
    const m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true, fog: false }));
    m.vertexNode = clip(welt); m.depthTest = false;
    m.colorNode = Fn(() => {
      const q = uv(), s = oelig(bildFolge('flamme', q, vBild), vec3(oel.x.mul(0.55), oel.y.mul(1.7), oel.z)).mul(smoothstep(0, 0.25, float(1).sub(q.y)).mul(smoothstep(0, 0.12, min(q.x, float(1).sub(q.x))))).toVar();
      const g = pow(s.y, 1.7).mul(1.75).toVar(), c = glutHell(g, pal, float(1.5), stufen).add(rauch.mul(UMGEBUNG).mul(s.z).mul(1.2)).add(pal[2].mul(s.w).mul(0.12));
      const f = vDeck.mul(smoothstep(0, 0.3, szeneTiefe().sub(tiefe).add(0.02)));
      return vec4(c.mul(f), s.x.mul(f));
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; szene.add(this.mesh);
    this.setzen({ p: v3(0, -480, 0), dauer: 0.01 }); this.schritt(0.001);
  }
  // o: p (Fuß), hoehe, breit (Anteil der Höhe), dauer, ein, aus (s), warte
  setzen(o) {
    platzMachen(this);
    const s = { hoehe: 0.8, breit: 0.6, dauer: 3, ein: 0.25, aus: 0.9, ...o, p: o.p.clone(), t: -(o.warte ?? 0), nr: JETZT.nr, bild: zuf() * 32, tempo: zw(24, 34), flacker: zuf() * 6.28, seite: zuf() < 0.5 ? -1 : 1 };
    const w = wandMessen(s.p); if (w) { if (s.hoehe > 0.7) s.hoehe = 0.7 + 0.45 * (s.hoehe - 0.7); s.breit *= wandHalten(w, s.p, 0.36 * s.breit * s.hoehe); }   // enge Räume: niedriger und vor der Wand
    this.liste.push(s);
  }
  schritt(dt) {
    if (!this.liste.length && !this.g.instanceCount) return;
    for (const s of this.liste) { s.t += dt; auslauf(s, dt); }
    this.liste = this.liste.filter(s => s.t < s.dauer);
    let i = 0;
    for (const s of this.liste) {
      if (s.t < 0) continue;
      const st = glatt(s.t / s.ein) * glatt((s.dauer - s.t) / s.aus) * (s._aus ?? 1);
      this.ort.setXYZW(i, s.p.x, s.p.y - 0.03, s.p.z, s.hoehe * (0.3 + 0.7 * st) * (1 + 0.12 * Math.sin(s.t * 9 + s.flacker)));
      this.dat.setXYZW(i++, s.bild + s.t * s.tempo, s.breit * s.seite, st, s.nr);
    }
    this.g.instanceCount = i; this.mesh.visible = i > 0 || !this.warm; this.ort.needsUpdate = this.dat.needsUpdate = true;
  }
  leeren() { this.liste = []; this.g.instanceCount = 0; this.warm = true; this.mesh.visible = false; }
}

export const FEUERBILD = {
  _feuerPools(szene) { this.feld = new Flammenfeld(szene); },   // Hand, Flug, Einschlag, Kette (3)
  _feuerLeeren() { this.feld.leeren(); },
  // n Flammen in einer Scheibe um p, außen kleiner
  _brand(p, r, dauer, { n = 6, r0 = 0, warte = 0, hoch = 1 } = {}) {
    const dreh = zuf() * 6.28;
    for (let i = 0; i < n; i++) {
      const u = Math.sqrt((i + 0.5) / n), w = dreh + i * 2.39996, R = r0 + (r - r0) * u, x = p.x + Math.cos(w) * R, z = p.z + Math.sin(w) * R;
      this.feld.setzen({ p: v3(x, this._bodenY(x, z, p.y), z), hoehe: zw(0.7, 1.7) * hoch * (1.2 - 0.5 * u), breit: zw(0.7, 1.15), dauer: dauer * zw(0.75, 1.15), ein: zw(0.12, 0.3), warte: warte + zw(0, 0.25) });
    }
  },

  _bodenPunkt(q) { const y = this._bodenY(q.x, q.z, q.y); return Number.isFinite(y) && q.y - y < 3 ? v3(q.x, y, q.z) : null; },




  // Einschlag der normalen Kugel: das Feuer platzt klein auf, Raben fahren heraus, Federn stecken im Boden
  _feuerTreffer(p, r, { s, boden, by }) {
    const E = this.element, m = p.clone().addScaledVector(r, -0.15), nah = boden && p.y - boden.y < 2.2;
    this.explosion('expl', m, 0.66 * s * this._schlicht(0.85), 1.1, { rauch: 1.4, steigen: 0.6 });
    this._rabenStieben(m, this._mz(2, 3), { weit: 1.6 * s, hoch: 1.3, spann: 0.2 * this._ms(0.4), leben: 0.9, r0: 0.1 });
    if (nah) { this._federnStecken(boden, this._mz(4, 5), { r0: 0.35 * s, r1: 1.1 * s, h: 0.5 * this._ms(0.4), dauer: 1.3 }); this._zeichen(boden, 0.55 * s, { klein: true }); } else this._federnFallen(m, this._mz(3, 3), { weit: 0.6, h: 0.3 });
    this.blitzLicht(p.clone().addScaledVector(r, -0.4), E.licht, 45, 4.5, 8);
    this.funkenRegen(p, 46, { richtung: r.clone().negate().setY(0.3), buendel: 0.35, v0: 3, v1: 11, boden: by, breite: 0.022 });
    if (boden && p.y - boden.y < 1.2) this.flecken.setzen({ p: boden, radius: 1.0 * s, dauer: 8, glut: 1.4, glutDauer: 2.4, farbe: E.fleck });
    if (!toeneDatei.spiele('feuer_einschlag', { p, pegel: 0.6 })) { this.ton('treffer', { wucht: 0.55 }, p); this.ton('puff', { gain: 0.3 }, p); this.ton('knistern', { n: 8, dauer: 0.7, gain: 0.12 }, p); }
  },



  // Einschlag des geladenen Feuerballs. s: Größe, b: Bodenpunkt, amBoden: Boden darunter
  _feuerEinschlag(p, r, { s, b, amBoden, by, brand }) {
    const E = this.element;
    // die Hülle platzt, daraus steigt der Rabe auf, kleine stieben rundum davon, brennende Federn bleiben im Boden stecken (ideenwurf.js)
    this.explosion('expl', b.clone().add(v3(0, 0.5 * s, 0)), 1.35 * s * this._schlicht(0.8), 2.2, { rauch: 1.7, wachsen: 0.5, steigen: 1.0, kraft: 0.95 });
    if (this._rang() < 2 || !amBoden) this._rabeAuf(b, 1.15 * s * this._schlicht(0.75) * this._ms(0.7), { hoch: 1.3 * s + 0.5, warte: 0.05 }); this._rabenStieben(b.clone().setY(b.y + 0.5), this._mz(4, 8), { weit: 3.4 * s, hoch: 2.2, spann: 0.26 * this._ms(0.4), leben: 1.2, r0: 0.3 });
    if (amBoden) { this._federnStecken(b, this._mz(9, 9), { r0: 0.8 * s, r1: 2.5 * s, h: 0.75 * this._ms(0.4), dauer: Math.max(1.6, brand + 1), warte: 0.03 }); this._zeichen(b, s); }
    this.blitzLicht(b.clone().add(v3(0, 0.9, 0)), E.licht, 90, 3.4, 15);
    this.nachbild?.stoss(0.35);
    this.lauf(e => { this.hitze(1, b.clone().setY(b.y + 1.2 + e.t * 0.6), 2.2, Math.max(0, 1 - e.t / 2.6)); if (e.t > 2.6) { this.hitze(1, b, 0, 0); return false; } });
    this.funkenRegen(b.clone().add(v3(0, 0.3, 0)), 120, { v0: 5, v1: 17, l1: 1.7, schwer: 0.6, unten: 0.05, boden: by, breite: 0.03, glutAnteil: 0.5 });
    const dauer = Math.max(1.6, brand + 1);
    // Rauchsäule aus wenigen großen Schwaden, unten von der Glut angeleuchtet
    for (let i = 0; i < 3; i++) this.ballen.setzen({ p: b.clone().add(v3(zw(-0.6, 0.6) * s, zw(1.0, 1.8) * s, zw(-0.6, 0.6) * s)), v: v3(zw(-0.3, 0.3), zw(1.4, 2.4), zw(-0.3, 0.3)), leben: zw(3, 4.5),
      groesse: [zw(0.5, 0.8) * s, zw(1.4, 2.0) * s], deck: 0.32, farbe: E.rauchT, glut: 0.28, glutAb: 0.9, auftrieb: 0.35, luft: 0.6, warte: zw(0.8, 1.6), ein: 0.6, boden: by });
    // Glut steigt danach noch eine Weile aus dem Rauch
    this.lauf((e, dt) => {
      if (e.t > 2.4) return false; if (e.t < 0.35 || dt <= 0) return;
      for (let i = this.anzahl(e, 'g', 26 * (1 - e.t / 2.4), dt); i > 0; i--) this.funken.setzen({ p: b.clone().add(v3(zw(-1.1, 1.1) * s, zw(0.1, 1.2) * s, zw(-1.1, 1.1) * s)), v: v3(zw(-0.5, 0.5), zw(0.8, 2.2), zw(-0.5, 0.5)), leben: zw(0.8, 1.7), farbe: this.funkeFarbe(0.6), breite: zw(0.009, 0.016), schwer: -0.06, luft: 0.8 });
    }, true);
    if (amBoden) {
      this.flecken.setzen({ p: b, ring: 1, innen: 0.88, radius: t => 0.6 + 4.2 * s * aus(t / 0.34), dauer: 0.5, glut: 1.8, glutDauer: 0.32, deck: 0.5, farbe: E.fleckRing, wachsen: 0.01 });
      this.flecken.setzen({ p: b, radius: 3.2 * s, dauer: 14, glut: 1.55, glutDauer: 6, farbe: E.fleck, wachsen: 0.2 });
      this.staubRing(b, 14, 9 * s, { g: 1.2 * s, r0: 0.6, farbe: E.rauchT, deck: 0.45 });
      this._brand(b, 0.8 * s, dauer + 0.2, { n: this._mz(3, 3), warte: 0.2, hoch: 1.4 * s * this._ms(0.6) });   // in der Mitte brennt es hoch, außen brennen nur die Federn
      const L = this.licht(E.licht, 7);
      this.lauf(e => { L.setzen(b.clone().add(v3(0, 0.6, 0)), 5 * this.nachtF() * (1 - glatt((e.t - dauer + 1.5) / 1.5)) * (0.8 + 0.2 * Math.sin(e.t * 17) * Math.sin(e.t * 7.3))); if (e.t > dauer) { L.aus(); return false; } });
    }
    if (toeneDatei.spiele('feuerball_einschlag', { p: b })) toeneDatei.spiele('feuer_knistern', { p: b, nach: 0.7, pegel: 0.8 });
    else { this.ton('treffer', { wucht: 1.4 }, b); this.ton('druck', {}, b); this.ton('rumpeln', { dauer: 1.5, gain: 0.8 }, b); this.ton('feuer', { dauer: 4.5, gain: 0.07, knister: 0.08 }, b); }
  },
};
