// Pesthauch, Bild-Bausteine: was das Gas zur Seuche macht (die Zauber selbst stehen in gift.js).
//   Schwarm   Schmeißfliegen: umkreisen Hand, Geschoss, Wolke und Vergiftete, ziehen im Flug hinterher. Alle Fliegen in einem Aufruf,
//             die Bahn rechnet der Eckpunkt, das Spiel schiebt je Schwarm nur Mitte, Weite und Zahl.
//   Schädel   Bildfolge „schaedel“ (eigene Simulation, sim/schaedel.py): Gas quillt zu einem Totenschädel, der Kiefer reißt auf, er zerfliegt
//   Fäulnis   schwarze Adern kriechen langsam über den Boden (Verästelung aus blitzfiguren.js, nur langsam und dunkel)
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, GIFTBILD); Konstruktor: this._giftbildPools(szene); bereit(): this._giftbildLeeren();
//   bild(): this._giftbildSchritt(welt, dt). Alles nicht gespiegelt, nur von anderen Bild-Modulen gerufen.
import * as T from 'drei';
import { UMGEBUNG, szeneTiefe } from './feuer.js?v=n0.128';
import { farbeSetzen } from './elementfarben.js?v=n0.128';
import { ELEMENTE } from './elemente.js?v=n0.128';
import { vormult, clip, sichtTiefe, bildFolge, tafel, kameraHoch, BLAETTER } from './bilderbuch.js?v=n0.128';
import { zuf } from './teilchen.js?v=n0.128';

const { Fn, float, vec2, vec3, vec4, uniform, uniformArray, uv, attribute, varying, int, smoothstep, mix, pow, abs, max, sin, cos, normalize, cross, length, step, clamp, cameraPosition, modelWorldMatrix } = T.TSL;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };

// ---------- Fliegenschwarm ----------
const GRUPPEN = 12;
class Schwarm {
  constructor(szene, je = 28) {
    const n = GRUPPEN * je, e = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry();
    g.index = e.index; g.setAttribute('position', e.attributes.position); g.setAttribute('uv', e.attributes.uv);
    const z = i => (Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1, f = x => x - Math.floor(x);
    g.setAttribute('wer', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => [f(z(i + 1)), f(z(i + 501)), f(z(i + 907)), ((i % je) + 0.5) / je]).flat()), 4));
    g.setAttribute('schar', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => Math.floor(i / je))), 1));
    g.instanceCount = n;
    // je Schwarm: Mitte + Weite; Anteil sichtbar, Höhe (Anteil der Weite), eigene Zeit, Größe; Fahrt der Mitte (m/s), darin hängen sie nach
    const feld = () => Array.from({ length: GRUPPEN }, () => new T.Vector4(0, -480, 0, 0));
    this.ort = uniformArray(feld()); this.art = uniformArray(feld()); this.fahrt = uniformArray(feld());
    const W = attribute('wer', 'vec4'), s = int(attribute('schar', 'float').add(0.5)), O = this.ort.element(s), A = this.art.element(s), V = this.fahrt.element(s).xyz;
    const TAU = 6.2832, tempo = W.x.mul(1.6).add(1.9).mul(step(0.5, W.y).mul(2).sub(1)), a = W.y.mul(TAU * 3), b = W.z.mul(TAU * 5);
    // Bahn: enge, schiefe Kreise um die Mitte, dazu ruckartiges Zucken; nie zwei gleich
    const bahn = t => {
      const w = t.mul(tempo).add(a), r = sin(t.mul(W.z.mul(1.3).add(0.8)).add(b)).mul(0.32).add(0.62);
      const zuck = vec3(sin(t.mul(17).add(b)), sin(t.mul(21).add(a)), cos(t.mul(19).add(b.mul(1.7)))).mul(0.055);
      return vec3(cos(w).mul(r), sin(w.mul(1.31).add(b)).mul(0.6).add(sin(t.mul(2.3).add(a)).mul(0.35)).mul(A.y), sin(w).mul(r)).add(zuck).mul(O.w);
    };
    const mitte = O.xyz.sub(V.mul(W.w.mul(0.16).add(W.x.mul(0.05))));   // die hinteren hängen im Flug nach
    const welt = Fn(() => {
      const t = A.z, p = mitte.add(bahn(t)).toVar(), weg = bahn(t.add(0.02)).sub(bahn(t.sub(0.02))).add(V.mul(0.04)).toVar();
      const zu = cameraPosition.sub(p), fern = length(zu), laengs = normalize(weg.sub(zu.mul(weg.dot(zu).div(zu.dot(zu)))).add(vec3(1e-5, 2e-5, 0))), re = normalize(cross(laengs, zu));
      const gr = max(W.z.mul(0.02).add(0.03).mul(A.w), fern.mul(0.0042)).mul(step(W.w, A.x));   // nie kleiner als zwei, drei Bildpunkte
      const q = uv().sub(0.5);
      return p.add(laengs.mul(q.x.mul(gr))).add(re.mul(q.y.mul(gr)));
    })();
    const m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true, fog: false }));
    m.vertexNode = clip(welt);
    const vT = varying(A.z.mul(61).add(a)), tiefe = varying(sichtTiefe(welt)), G = this.glanz = uniform(new T.Color());
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(2), leib = float(1).sub(smoothstep(0.75, 1, length(p.mul(vec2(1.5, 3.6)))));
      // Flügel: zwei schräge Blätter hinter dem Kopf, schwirren (Deckung flackert)
      const fl = vec2(p.x.add(0.18), abs(p.y).sub(0.42)), blatt = float(1).sub(smoothstep(0.7, 1, length(fl.mul(vec2(2.1, 2.4))))).mul(sin(vT).mul(0.3).add(0.5));
      const nah = smoothstep(0.35, 0.9, tiefe), k = max(leib, blatt.mul(0.4)).mul(nah);
      const hell = vec3(0.012, 0.013, 0.01).add(vec3(0.35, 0.38, 0.3).mul(blatt).mul(0.45)).mul(UMGEBUNG).add(vec3(G).mul(blatt.mul(float(1).sub(leib)).mul(0.13)));
      return vec4(hell.mul(k), k);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 34; szene.add(this.mesh);
    farbeSetzen(G, ELEMENTE.pesthauch.koerperGlut);
    this.frei = Array.from({ length: GRUPPEN }, () => true);
  }
  nimm() { const i = this.frei.indexOf(true); if (i >= 0) this.frei[i] = false; return i; }
  gib(i) { this.frei[i] = true; this.art.array[i].x = 0; this.ort.array[i].set(0, -480, 0, 0); }
  sichten() { this.mesh.visible = this.frei.includes(false); }
}

// ---------- Schädel aus Gas ----------
// Zeit der Bildfolge: quillt schnell hoch, reißt den Kiefer auf, steht kurz im Schrei und zerfliegt langsam (Bild je Anteil der Dauer)
const SCHREI = [[0, 0], [0.16, 9], [0.32, 19], [0.52, 27], [1, 47]];
const bildBei = u => { for (let i = 1; i < SCHREI.length; i++) if (u <= SCHREI[i][0]) { const [a, x] = SCHREI[i - 1], [b, y] = SCHREI[i]; return x + (y - x) * (u - a) / (b - a); } return SCHREI.at(-1)[1]; };
class Gasschaedel {
  constructor(szene) {
    const U = this.U = { bild: uniform(0), groesse: uniform(1), deck: uniform(0), glut: uniform(1), seite: uniform(1), gas: uniform(new T.Color()), schein: uniform(new T.Color()), heiss: uniform(new T.Color()) };
    const m0 = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz, steil = normalize(mix(vec3(0, 1, 0), kameraHoch(), 0.6)), q = uv();
    const welt = Fn(() => tafel(m0, steil, vec2(q.x.sub(0.5).mul(U.seite), q.y.sub(0.5)), vec2(U.groesse, U.groesse), U.groesse.mul(0.12)))();
    const tiefe = varying(sichtTiefe(welt)), m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true }));
    m.vertexNode = clip(welt);
    m.colorNode = Fn(() => {
      const s = bildFolge('schaedel', q, U.bild).toVar(), licht = clamp(s.z.div(max(s.x, 0.02)), 0, 1);
      // schwarzgrüner Leib, der Himmel streift nur Stirn und Jochbein; der Rachen glüht und leuchtet von innen durch den Rauch
      const leib = vec3(U.gas).mul(pow(licht, 2.2).mul(3.4).add(0.06)).mul(UMGEBUNG.mul(0.8).add(0.35)).mul(s.x);
      const innen = vec3(U.schein).mul(s.w.mul(1.5).add(pow(licht, 3).mul(s.x).mul(0.12))).mul(U.glut), rachen = vec3(U.heiss).mul(s.y.mul(1.6)).mul(U.glut);
      const f = smoothstep(0, U.groesse.mul(0.14).min(0.7), szeneTiefe().sub(tiefe)).mul(smoothstep(0.4, 1.4, tiefe)).mul(U.deck);
      return vec4(leib.add(innen).add(rachen).mul(f), clamp(s.x.mul(1.08), 0, 1).mul(f));
    })();
    m.depthTest = false;
    this.mesh = new T.Mesh(new T.PlaneGeometry(1, 1), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 27; this.mesh.position.set(0, -480, 0); szene.add(this.mesh);
    this.frei = true;
  }
}

export const GIFTBILD = {
  _giftbildPools(szene) {
    this.fliegen = new Schwarm(szene, this.Q.anzahl < 0.5 ? 20 : 30);
    this.schaedel = Array.from({ length: 5 }, () => new Gasschaedel(szene));
  },
  _giftbildLeeren() {
    for (let i = 0; i < GRUPPEN; i++) this.fliegen.gib(i);
    this.fliegen.sichten(); for (const s of this.schaedel) { s.frei = true; s.mesh.visible = false; }
  },
  _giftbildSchritt() { this.fliegen.sichten(); },
  // Schwarm um einen Punkt: folgen() oder p; r Weite (m, Zahl oder Funktion der Zeit), hoehe Anteil, n Anteil der Fliegen (0..1), tempo,
  // dauer s (ohne: bis h.weg), welt: Welt-Zeit. Gibt h { weg, r, n } zurück, r und n dürfen laufend geändert werden.
  _schwarm({ p = null, folgen = null, r = 0.5, hoehe = 0.7, n = 1, tempo = 1, gross = 1, dauer = 1e9, ein = 0.25, ab = 0.4, welt = true } = {}) {
    const S = this.fliegen, i = S.nimm(), h = { weg: i < 0, r, n, u: 0 };
    if (i < 0) return h;
    const O = S.ort.array[i], A = S.art.array[i], V = S.fahrt.array[i], hier = (folgen ? folgen() : p).clone(), alt = hier.clone(), v = v3(), neu = v3();
    A.set(0, hoehe, zuf() * 50, gross); V.set(0, 0, 0, 0); let ende = -1;
    this.lauf((e, dt) => {
      if (S.frei[i]) return false;                      // inzwischen geleert
      if (ende < 0 && (h.weg || e.t > dauer)) ende = e.t;
      const k = glatt(e.t / ein) * (ende < 0 ? 1 : 1 - klemm((e.t - ende) / ab, 0, 1));
      if (folgen && ende < 0) hier.copy(folgen());
      if (dt > 0) { v.lerp(neu.copy(hier).sub(alt).divideScalar(dt), Math.min(1, dt * 14)); if (v.length() > 26) v.setLength(26); alt.copy(hier); A.z += dt * tempo; }
      const weit = typeof h.r === 'function' ? h.r(e.t) : h.r;
      O.set(hier.x, hier.y, hier.z, weit * (ende < 0 ? 1 : 1 + (e.t - ende) * 1.5)); V.set(v.x, v.y, v.z, 0); A.x = h.n * k;
      if (ende >= 0 && k <= 0) { S.gib(i); h.u = 1; return false; }
    }, welt);
    return h;
  },
  // Schädel aus Gas bei p (Mitte des Kopfes): groesse m (Kantenlänge der Tafel, der Kopf füllt gut die Hälfte), dauer s,
  // v: treibt (m/s), wachsen: Anteil, um den er im Schrei größer wird
  _gasSchaedel(p, { groesse = 2.4, dauer = 1.3, v = null, glut = 1, deck = 1, wachsen = 0.25, warte = 0, mehr = 0.35 } = {}) {
    const s = this.schaedel.find(x => x.frei), E = this.element; if (!s) return;
    s.frei = false; const U = s.U, G = E.gas ?? ELEMENTE.pesthauch.gas, tag = klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1), ort = p.clone();
    U.gas.value.setRGB(...G.farbe.map((x, i) => x + ((G.tag?.[i] ?? x) - x) * tag)); farbeSetzen(U.schein, E.rauchGlut); farbeSetzen(U.heiss, E.glut);
    U.seite.value = zuf() < 0.5 ? -1 : 1; U.deck.value = 0; s.mesh.position.copy(ort); s.mesh.visible = false; groesse *= this._ms(mehr); glut *= 1 + 0.3 * this.macht;   // Schädel wachsen mit der Stufe
    this.lauf((e, dt) => {
      if (s.frei) return false;
      const t = e.t - warte, u = t / dauer; if (t < 0) return;
      if (u >= 1) { s.frei = true; s.mesh.visible = false; return false; }
      if (v && dt > 0) ort.addScaledVector(v, dt * (1 - 0.6 * u));
      s.mesh.visible = true; s.mesh.position.copy(ort);
      U.bild.value = Math.min(BLAETTER.schaedel.sp * BLAETTER.schaedel.ze - 1, bildBei(u)); U.groesse.value = groesse * (1 + wachsen * glatt((u - 0.12) / 0.45));
      U.deck.value = deck * Math.min(1, u / 0.03) * (1 - glatt((u - 0.7) / 0.3)); U.glut.value = glut * (1 + 0.15 * Math.sin(t * 31)) * (1 - glatt((u - 0.5) / 0.2));
    }, true);
  },
  // Fäulnis: schwarze Adern kriechen in etwa einer Sekunde vom Bodenpunkt nach außen, giftige Spitzen, dann tot und dunkel
  _faeule(p, radius, { dauer = 9, tempo = 1.3, glut = 0.13 } = {}) {
    this.figuren.setzen({ p, radius: radius * this._ms(0.15), dauer: dauer * (1 + 0.3 * this.macht), glut: glut * (1 + 0.6 * this.macht), glutDauer: 1.6, tempo, flach: 0.45 });
  },
};
