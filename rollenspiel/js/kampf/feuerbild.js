// Schwarzes Feuer der Zauber: brennendes Öl. Der Leib ist schwarz und deckt, Glut sieht man nur in Rissen, an Spitzen und im Kern.
//   Laden   schwarzer Kern mit glühenden Rissen, Ölfäden peitschen um ihn und ziehen sich enger, Ruß und Glut werden vom Boden angesogen
//   Wurf    die Fäden schnellen nach vorn, aus der Hand platzt eine kleine schwarze Blüte
//   Flug    Kern mit schwarzer Flamme, die Fäden schleifen hinterher, Ruß bleibt als Bahn stehen, brennendes Öl tropft ab
//   Einschlag  Bildfolge „oel“ (eigene Simulation): eine rußende Hülle platzt, brennende Strahlen schießen heraus und werden zu schwarzen Fäden
// Leistung: jeder Schritt braucht weniger gezeichnete Fläche als vorher (eine große Tafel statt zwei, weniger Ballen); alles liegt im Vorrat
// und wird beim Laden gebaut. Farben nur aus dem Element-Blatt.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, FEUERBILD); Konstruktor: this._feuerPools(szene); bereit(): this._feuerLeeren().
// Intern (nicht gespiegelt): die öffentlichen handFeuer, geschoss und einschlag verzweigen hierher.
import * as T from 'drei';
import { rauschTextur, UMGEBUNG, szeneTiefe } from './feuer.js?v=n0.128';
import { fuenf, farbeSetzen, elementFarbe, oelig, JETZT } from './elementfarben.js?v=n0.128';
import { vormult, clip, sichtTiefe, bildFolge, glutHell, tafel, kameraHoch } from './bilderbuch.js?v=n0.128';
import { zuf, zw } from './teilchen.js?v=n0.128';
import * as toeneDatei from './toene_datei.js?v=n0.128';

const { Fn, float, vec2, vec3, vec4, uniform, uv, attribute, varying, texture3D, smoothstep, mix, pow, abs, min, max, sin, cos, normalize, cross, length, cameraPosition, modelWorldMatrix } = T.TSL;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
const HOCH = v3(0, 1, 0);

// ---------- Ölfäden: neun Bänder in einem Aufruf, die Form rechnet der Eckpunkt ----------
const FAEDEN = 9, LAENGS = 18;
let GEO = null;
function fadenGeo() {
  if (GEO) return GEO;
  const e = new T.PlaneGeometry(1, 1, LAENGS, 1), g = new T.InstancedBufferGeometry();
  g.index = e.index; g.setAttribute('position', e.attributes.position); g.setAttribute('uv', e.attributes.uv);
  // Phase, Kippung der Bahn, Länge, Drehtempo (halb links-, halb rechtsherum sähe nach Knäuel aus: alle in einer Richtung, verschieden schnell)
  g.setAttribute('art', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: FAEDEN }, (_, i) => [i * 2.39996, ((i * 0.618) % 1 - 0.5) * 2, 0.6 + 0.8 * ((i * 0.381) % 1), 0.8 + 0.5 * ((i * 0.733) % 1)]).flat()), 4));
  g.instanceCount = FAEDEN;
  return (GEO = g);
}
class Oelfaeden {
  constructor(szene) {
    const U = this.U = { zeit: uniform(0), radius: uniform(0.1), weit: uniform(1), flug: uniform(0), zur: uniform(v3(0, 0, 1)), laenge: uniform(1), deck: uniform(0), glut: uniform(1), dick: uniform(1), heben: uniform(0.1), dreh: uniform(2.6),
      p1: uniform(new T.Color()), p2: uniform(new T.Color()), p3: uniform(new T.Color()), p4: uniform(new T.Color()) };
    const TEX = rauschTextur(), art = attribute('art', 'vec4'), t = U.zeit;
    // Punkt des Fadens bei v (0 Wurzel an der Kugel, 1 Spitze), relativ zur Mitte
    const bahn = v => {
      const w = art.x.add(t.mul(art.w).mul(7));
      // in der Hand: Spirale um den Kern, außen schneller Bogen; die Bahnebene ist je Faden gekippt
      const wh = w.sub(v.mul(U.dreh)), rh = U.radius.mul(float(0.85).add(v.mul(U.weit).mul(art.z).mul(1.9)));
      const eben = vec3(cos(wh), sin(art.y.mul(1.2)).mul(sin(wh)).add(v.mul(0.5)), cos(art.y.mul(1.2)).mul(sin(wh)));
      const hand = eben.mul(rh);
      // im Flug: nach hinten gezogen, windet sich um die Bahn und schlägt zur Spitze hin aus
      const zur = vec3(U.zur), q1 = normalize(cross(zur, vec3(0.01, 1, 0.02))), q2 = cross(zur, q1), wf = w.sub(v.mul(5.5));
      const schlag = v.mul(v).mul(sin(t.mul(23).mul(art.w).add(art.x.mul(3)).sub(v.mul(8)))).mul(0.9);
      const rf = U.radius.mul(float(0.95).sub(v.mul(0.35)).add(schlag.mul(0.6)));
      const flug = zur.mul(v.mul(U.laenge).mul(art.z)).add(q1.mul(cos(wf)).add(q2.mul(sin(wf))).mul(rf)).add(vec3(0, 1, 0).mul(v.mul(v).mul(U.laenge).mul(U.heben)));
      return mix(hand, flug, U.flug);
    };
    const v = uv().x, quer = uv().y.sub(0.5).mul(2);
    const m0 = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
    const welt = Fn(() => {
      const a = bahn(v).toVar(), tang = bahn(v.add(0.03)).sub(a), p = m0.add(a).toVar(), zu = cameraPosition.sub(p), re = normalize(cross(tang, zu).add(vec3(1e-5, 0, 0)));
      const form = smoothstep(-0.02, 0.18, v).mul(pow(float(1).sub(v).max(0), 0.75));
      const b = max(U.radius.mul(0.3).mul(U.dick).mul(form), length(zu).mul(0.0011));   // nie schmaler als etwa ein Bildpunkt
      return p.add(re.mul(b.mul(quer)));
    })();
    const vV = varying(v), vQ = varying(quer), vA = varying(art.x), tiefe = varying(sichtTiefe(welt));
    const m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true, fog: false }));
    m.vertexNode = clip(welt);
    m.colorNode = Fn(() => {
      const n = texture3D(TEX, vec3(vV.mul(0.9).sub(t.mul(0.9)), vQ.mul(0.12).add(vA), vA.mul(0.37))).toVar();
      const kante = float(1).sub(smoothstep(0.45, 1, abs(vQ).add(n.r.sub(0.5).mul(0.9))));
      // Glut läuft als Klumpen die Fäden entlang, zur Spitze hin kalt
      const heiss = smoothstep(0.52, 0.8, n.r.mul(0.6).add(n.g.mul(0.5))).mul(float(1).sub(vV.mul(0.75))).mul(float(1).sub(abs(vQ).mul(0.7)));
      const g = mix(mix(vec3(U.p1), vec3(U.p2), smoothstep(0, 0.35, heiss)), mix(vec3(U.p3), vec3(U.p4), smoothstep(0.75, 1.1, heiss)), smoothstep(0.3, 0.8, heiss)).mul(heiss).mul(3).mul(U.glut);
      const a = kante.mul(U.deck).mul(smoothstep(0, 0.12, float(1).sub(vV))).mul(smoothstep(0.3, 0.9, tiefe));
      return vec4(vec3(0.004, 0.003, 0.0035).mul(UMGEBUNG).add(g).mul(a), a);
    })();
    this.mesh = new T.Mesh(fadenGeo(), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 33; this.mesh.position.set(0, -480, 0); szene.add(this.mesh);
    this.frei = true; this.seit = 0;
  }
  faerben(E) { const F = fuenf(E.palette); farbeSetzen(this.U.p1, F[1]); farbeSetzen(this.U.p2, F[2]); farbeSetzen(this.U.p3, F[3]); farbeSetzen(this.U.p4, F[4]); }
}

// ---------- Flammenfeld: viele kleine Flammen am Boden in einem Aufruf (Brandstellen, brennender Boden, Klumpen) ----------
// je Flamme eine Tafel (vorher ein eigener Körper mit vier Tafeln)
class Flammenfeld {
  constructor(szene, n = 96) {
    this.n = n; this.liste = [];
    const e = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = e.index; g.setAttribute('position', e.attributes.position); g.setAttribute('uv', e.attributes.uv);
    const neu = () => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); return a; };
    this.ort = neu(); this.dat = neu(); g.setAttribute('ort', this.ort); g.setAttribute('dat', this.dat); g.instanceCount = 0; this.g = g;
    // ort: Fuß, Höhe; dat: Bild der Folge, Breite (Vorzeichen spiegelt), Deckung, Element
    const o = attribute('ort', 'vec4'), d = attribute('dat', 'vec4'), farbe = x => elementFarbe(d.w, x).xyz, pal = [null, farbe('p1'), farbe('p2'), farbe('p3'), farbe('p4')], rauch = farbe('rauch'), oel = farbe('oel'), stufen = elementFarbe(d.w, 'stufen');
    const steil = normalize(mix(vec3(0, 1, 0), kameraHoch(), 0.35)), p = uv().sub(0.5), welt = tafel(o.xyz.add(steil.mul(o.w.mul(0.47))), steil, p, vec2(d.y.mul(o.w), o.w), float(0.06)), tiefe = varying(sichtTiefe(welt)), vBild = varying(d.x), vDeck = varying(d.z);
    const m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true, fog: false }));
    m.vertexNode = clip(welt); m.depthTest = false;
    m.colorNode = Fn(() => {
      const q = uv(), s = oelig(bildFolge('flamme', q, vBild), vec3(oel.x.mul(0.55), oel.y.mul(1.7), oel.z)).mul(smoothstep(0, 0.25, float(1).sub(q.y)).mul(smoothstep(0, 0.12, min(q.x, float(1).sub(q.x))))).toVar();
      const g = pow(s.y, 1.7).mul(1.75).toVar(), c = glutHell(g, pal, float(1.5), stufen).add(rauch.mul(UMGEBUNG).mul(s.z).mul(1.2)).add(pal[2].mul(s.w).mul(0.12));
      const f = vDeck.mul(smoothstep(0, 0.25, szeneTiefe().sub(tiefe).add(0.05))).mul(smoothstep(0.25, 0.9, tiefe));
      return vec4(c.mul(f), s.x.mul(f));
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 21; szene.add(this.mesh);
    this.setzen({ p: v3(0, -480, 0), dauer: 0.01 }); this.schritt(0.001);
  }
  // o: p (Fuß), hoehe, breit (Anteil der Höhe), dauer, ein, aus (s), warte
  setzen(o) {
    if (this.liste.length >= this.n) this.liste.shift();
    this.liste.push({ hoehe: 0.8, breit: 0.6, dauer: 3, ein: 0.25, aus: 0.9, ...o, p: o.p.clone(), t: -(o.warte ?? 0), nr: JETZT.nr, bild: zuf() * 32, tempo: zw(24, 34), flacker: zuf() * 6.28, seite: zuf() < 0.5 ? -1 : 1 });
  }
  schritt(dt) {
    if (!this.liste.length && !this.g.instanceCount) return;
    for (const s of this.liste) s.t += dt;
    this.liste = this.liste.filter(s => s.t < s.dauer);
    let i = 0;
    for (const s of this.liste) {
      if (s.t < 0) continue;
      const st = glatt(s.t / s.ein) * glatt((s.dauer - s.t) / s.aus);
      this.ort.setXYZW(i, s.p.x, s.p.y - 0.03, s.p.z, s.hoehe * (0.3 + 0.7 * st) * (1 + 0.12 * Math.sin(s.t * 9 + s.flacker)));
      this.dat.setXYZW(i++, s.bild + s.t * s.tempo, s.breit * s.seite, st, s.nr);
    }
    this.g.instanceCount = i; this.mesh.visible = i > 0 || !this.warm; this.ort.needsUpdate = this.dat.needsUpdate = true;
  }
  leeren() { this.liste = []; this.g.instanceCount = 0; this.warm = true; this.mesh.visible = false; }
}

export const FEUERBILD = {
  _feuerPools(szene) { this.oelfaeden = Array.from({ length: 6 }, () => new Oelfaeden(szene)); this.feld = new Flammenfeld(szene); },   // Hand, Flug, Einschlag, Kette (3)
  _feuerLeeren() { for (const o of this.oelfaeden) this._oelGib(o); this.feld.leeren(); },
  // n Flammen in einer Scheibe um p, außen kleiner
  _brand(p, r, dauer, { n = 6, r0 = 0, warte = 0, hoch = 1 } = {}) {
    const dreh = zuf() * 6.28;
    for (let i = 0; i < n; i++) {
      const u = Math.sqrt((i + 0.5) / n), w = dreh + i * 2.39996, R = r0 + (r - r0) * u, x = p.x + Math.cos(w) * R, z = p.z + Math.sin(w) * R;
      this.feld.setzen({ p: v3(x, this._bodenY(x, z, p.y), z), hoehe: zw(0.7, 1.7) * hoch * (1.2 - 0.5 * u), breit: zw(0.7, 1.15), dauer: dauer * zw(0.75, 1.15), ein: zw(0.12, 0.3), warte: warte + zw(0, 0.25) });
    }
  },
  _oelNimm() {
    const L = this.oelfaeden, o = L.find(x => x.frei) || L.reduce((a, b) => (a.seit < b.seit ? a : b));
    o.frei = false; o.seit = this.uhr; o.wem = {}; o.mesh.visible = true; o.U.zeit.value = zw(0, 30); o.U.deck.value = 0; o.U.flug.value = 0; o.U.glut.value = 1; o.U.weit.value = 1; o.U.dick.value = 1; o.U.heben.value = 0.1; o.U.dreh.value = 2.6; o.faerben(this.element);
    return o;
  },
  // wem: Kennung aus _oelNimm. Ist der Vorrat leer, bekommt der Jüngste die ältesten Fäden, der frühere Besitzer gibt sie dann nicht mehr zurück
  _oelGib(o, wem = o.wem) { if (o.wem !== wem) return; o.frei = true; o.mesh.visible = false; o.mesh.position.set(0, -500, 0); },

  // Laden (linke Maus halten), Held-Zeit. Der Kern wächst, die Fäden ziehen sich enger und werden schneller; voll geladen zuckt er
  // klein: normale Kugel, Kette, Glutring (nur Kern, Flamme und Fäden, nichts vom Boden)
  _feuerHand(p, { folgen = null, radius = 0.45, wachsen = 1.2, dauer = 60, klein = false } = {}) {
    const E = this.element, k = this._kugelNimm(), fl = this.nimm('kugel'), oel = this._oelNimm(), h = { weg: false, u: 0 }, q = p.clone(), rMax = (klein ? 0.045 : Math.min(0.135, radius * 0.3)) * this._ms(0.22), wem = oel.wem;
    fl.U.tempo.value = 1.7; fl.form({ radius: 0.01, schweif: 0 });
    const L = this.licht(E.licht, 3.5);
    if (klein) this.ton('feuer', { dauer: Math.min(dauer, 2), gain: 0.05, knister: 0.05 }, q); else this.ton('glimmen', { dauer: wachsen, gain: 0.1 }, q);
    let ende = -1, voll = -1, boden = null;
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen());
      if (ende < 0 && (h.weg || e.t > dauer)) ende = e.t;
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.08, 0, 1), u = klemm(e.t / wachsen, 0, 1);
      if (u >= 1 && voll < 0 && !klein) {
        voll = e.t;
        // Voll: ein Stoß läuft vom Helden weg, Ruß und Glut springen vom Boden hoch
        if (boden && !this.gefroren) {
          this.flecken.setzen({ p: boden, ring: 1, innen: 0.86, radius: t => 0.25 + 1.3 * aus(t / 0.32), dauer: 0.45, glut: 1.5, glutDauer: 0.3, deck: 0.35, farbe: E.fleckRing, wachsen: 0.01 });
          this.funkenRegen(boden.clone().setY(boden.y + 0.05), 26, { r0: 0.4, richtung: HOCH, buendel: 0.7, v0: 0.8, v1: 3, l0: 0.5, l1: 1.2, schwer: -0.05, luft: 1.4, breite: 0.016 });
        }
      }
      const puls = voll >= 0 ? 0.05 * Math.sin((e.t - voll) * 11) : 0, r = (0.028 + rMax * glatt(u)) * zu * (1 + puls);
      k.setzen(q, r * 0.92); k.U.laden.value = u >= 1 ? 1 : 0.6 * u; k.U.zeit.value += dt * (1 + 2.2 * u);
      fl.gruppe.position.copy(q); fl.form({ radius: Math.max(0.001, r * 1.35), schweif: 0.05 }); fl.U.kraft.value = 0.75 + 0.35 * u; fl.U.rauch.value = 1.5;
      oel.mesh.position.copy(q); oel.U.zeit.value += dt * (0.55 + 0.75 * u); oel.U.radius.value = Math.max(0.001, r * 1.15); oel.U.weit.value = 1.9 - 0.85 * glatt(u) + (voll >= 0 ? 0.25 * Math.sin((e.t - voll) * 5) : 0);
      oel.U.deck.value = glatt(u / 0.25) * zu; oel.U.glut.value = 0.5 + 0.7 * u; oel.U.dick.value = 0.7 + 0.4 * u;
      this.hitze(0, q, r * 3, 0.6 * u * zu);
      L.setzen(q, (0.5 + 2.1 * u) * zu * this.nachtF());   // klein: das Licht soll den Helden nicht anmalen
      if (ende < 0 && dt > 0 && klein) for (let i = this.anzahl(e, 'f', 30, dt); i > 0; i--) this.funken.setzen({ p: q.clone().add(v3(zw(-0.1, 0.1), zw(-0.1, 0.1), zw(-0.1, 0.1))), v: v3(zw(-0.4, 0.4), zw(0.4, 1.6), zw(-0.4, 0.4)), leben: 0.4, farbe: this.funkeFarbe(0.5), breite: 0.012, schwer: -0.1 });
      if (ende < 0 && dt > 0 && !this.gefroren && !klein) {
        boden ??= this._bodenPunkt(q);
        // Sog: Glut und Rußfäden steigen aus dem Boden und kreisen in den Kern
        const b = boden ?? q;
        for (let i = this.anzahl(e, 'f', 26 + 46 * u, dt); i > 0; i--) {
          const w = zuf() * 6.28, R = zw(0.5, 1.25), vom = zuf() < 0.7;
          this.funken.setzen({ p: vom ? v3(q.x + Math.cos(w) * R, b.y + zw(0.02, 0.2), q.z + Math.sin(w) * R) : q.clone().add(v3(Math.cos(w) * R * 0.7, zw(-0.3, 0.6), Math.sin(w) * R * 0.7)),
            v: v3(-Math.sin(w) * 1.6, zw(0.2, 1), Math.cos(w) * 1.6), ziel: q.clone(), sog: 15 + 8 * u, leben: zw(0.5, 0.8), farbe: this.funkeFarbe(0.55), breite: zw(0.008, 0.014), schwer: 0, luft: 0.6 });
        }
        if (u > 0.12) for (let i = this.anzahl(e, 'r', 6 + 10 * u, dt); i > 0; i--) {
          const w = zuf() * 6.28, R = zw(0.45, 0.9);
          this.ballen.setzen({ p: v3(q.x + Math.cos(w) * R, b.y + zw(0.1, 0.5), q.z + Math.sin(w) * R), v: v3(-Math.sin(w) * 1.3, zw(0.5, 1.1), Math.cos(w) * 1.3), ziel: q, sog: 9, drall: 2.4, leben: zw(0.6, 0.9), groesse: [0.16, 0.05], deck: 0.6, farbe: E.rauchT, glut: 0.25, glutAb: 1.5, auftrieb: 0, luft: 0.7, ein: 0.12 });
        }
        if (u > 0.35) for (let i = this.anzahl(e, 'o', 9, dt); i > 0; i--) this.ballen.setzen({ p: q.clone().add(v3(zw(-0.4, 0.4) * r, r, zw(-0.4, 0.4) * r)), v: v3(zw(-0.1, 0.1), zw(0.5, 0.9), zw(-0.1, 0.1)), leben: zw(0.8, 1.2), groesse: [r * 0.6, r * 1.9], deck: 0.55, farbe: E.rauchT, glut: 0.5, glutAb: 2, auftrieb: 0.4, luft: 1 });
      }
      if (zu <= 0) { this._kugelGib(k); this._oelGib(oel, wem); this.gib(fl); L.aus(); this.hitze(0, q, 0, 0); h.u = 1; return false; }
    });
    return h;
  },
  _bodenPunkt(q) { const y = this._bodenY(q.x, q.z, q.y); return Number.isFinite(y) && q.y - y < 3 ? v3(q.x, y, q.z) : null; },

  // Kleine schwarze Blüte in Richtung r (Abwurf)
  _oelBluete(p, r, R = 0.3) {
    this.explosion('luft', p.clone().addScaledVector(r, R * 0.4), R, 0.32, { rauch: 1.1, alterMax: 0.42 });
    this.funkenRegen(p, 16, { richtung: r, buendel: 0.75, v0: 4, v1: 11, l0: 0.15, l1: 0.45, schwer: 0.25, luft: 2.5, breite: 0.018 });
  },

  // Flug des geladenen Feuerballs. Endet mit h.weg (Einschlag)
  _feuerFlug(p, { folgen = null, radius = 0.3, klein = false } = {}) {
    const E = this.element, k = this._kugelNimm(), fl = this.nimm('kugel'), oel = this._oelNimm(), h = { weg: false, u: 0 };
    const q = p.clone(), alt = p.clone(), zur = v3(0, 0, -1), blick = v3(), R = (klein ? 0.075 : klemm(0.05 + radius * 0.3, 0.08, 0.165)) * this._ms(0.22), L = this.licht(E.licht, 5), wem = oel.wem;
    fl.U.tempo.value = 2.4; fl.U.kraft.value = 0.95; fl.U.rauch.value = 1.6; k.U.laden.value = 1; oel.U.flug.value = 1; oel.U.glut.value = 1.25; oel.U.dick.value = 1.15;
    let los = false;
    if (klein && !toeneDatei.spiele('feuer_wurf', { p: q, pegel: 0.65 })) { this.ton('wusch', { schwer: 0.25, dauer: 0.2 }, q); this.ton('feuer', { dauer: 0.35, gain: 0.06, knister: 0.05 }, q); }
    this.lauf((e, dt) => {
      if (h.weg || e.t > 9) { this._kugelGib(k); this._oelGib(oel, wem); this.gib(fl); L.aus(); this.hitze(0, q, 0, 0); h.u = 1; return false; }
      alt.copy(q); if (folgen) q.copy(folgen());
      const weg = q.distanceTo(alt); if (weg > 1e-3) zur.copy(alt).sub(q).normalize();
      if (!los && weg > 1e-3) { los = true; if (!klein) this._oelBluete(p, zur.clone().negate(), 0.16 + R); }
      k.setzen(q, R * (1 + 0.04 * Math.sin(e.t * 31))); k.U.zeit.value += dt * 2.6;
      fl.gruppe.position.copy(q); fl.gruppe.lookAt(blick.copy(q).sub(zur)); fl.form({ radius: R * 1.5, schweif: Math.min(1.9, 0.3 + e.t * 11) });
      oel.mesh.position.copy(q); oel.U.zeit.value += dt * 1.25; oel.U.radius.value = R * 1.1; oel.U.zur.value.copy(zur); oel.U.laenge.value = Math.min(1.25, 0.15 + e.t * 7); oel.U.deck.value = glatt(e.t / 0.08);
      this.hitze(0, q, 0.7, 0.7); L.setzen(q, 3.6 * this.nachtF());
      if (dt <= 0 || this.gefroren) return;
      // Rußbahn auf der ganzen Strecke seit dem letzten Bild: bleibt stehen, quillt auf, glimmt kurz nach. Von hinten gesehen liegt sie in
      // einer Linie, darum dünn und zu den Seiten versetzt (dichter Ruß stünde als schwarzes Loch vor dem Einschlag)
      const m = e.t < 0.05 ? 0 : Math.min(klein ? 2 : 5, Math.max(1, Math.round(weg / (klein ? 0.7 : 0.42))));
      for (let i = 0; i < m; i++) {
        const o = alt.clone().lerp(q, (i + zuf()) / m).addScaledVector(zur, R * 1.2);
        this.ballen.setzen({ p: o, v: v3(zw(-0.7, 0.7), zw(0.05, 0.7), zw(-0.7, 0.7)), leben: zw(0.9, 1.6), groesse: [R * 1.0, R * zw(2.6, 3.8)], deck: 0.36, farbe: E.rauchT, glut: 0.9, glutAb: 5, auftrieb: 0.3, luft: 2.4, ein: 0.05 });
        if (zuf() < 0.45) this.feuerballen.setzen({ p: o, v: zur.clone().multiplyScalar(-3).add(v3(zw(-0.5, 0.5), zw(0, 0.6), zw(-0.5, 0.5))), leben: zw(0.25, 0.42), groesse: [R * 0.9, R * zw(1.8, 2.6)], kraft: 0.8, von: 0.2, auftrieb: 1, luft: 3 });
      }
      for (let i = this.anzahl(e, 'f', klein ? 40 : 60, dt); i > 0; i--) this.funken.setzen({ p: q.clone().addScaledVector(zur, R).add(v3(zw(-R, R), zw(-R, R), zw(-R, R))), v: zur.clone().multiplyScalar(zw(0.5, 3)).add(v3(zw(-0.9, 0.9), zw(-0.2, 1), zw(-0.9, 0.9))), leben: zw(0.3, 0.7), farbe: this.funkeFarbe(0.5), breite: 0.014, schwer: 0.35, luft: 2.2 });
      // brennendes Öl tropft ab
      for (let i = this.anzahl(e, 't', klein ? 8 : 22, dt); i > 0; i--) this.funken.setzen({ p: q.clone().add(v3(zw(-R, R), -R, zw(-R, R))), v: zur.clone().multiplyScalar(-zw(4, 9)).add(v3(zw(-0.4, 0.4), zw(-0.6, 0.3), zw(-0.4, 0.4))), leben: zw(0.5, 0.9), farbe: E.glut, breite: 0.024, schwer: 1, luft: 0.5 });
    });
    return h;
  },

  // Ölkrone: schwarze Fäden schlagen aus einem Punkt heraus und reißen ab (Einschläge, Ulti). R: Reichweite
  _oelKrone(p, R, dauer = 0.4, o = {}) {
    const oel = this._oelNimm(), wem = oel.wem;
    oel.mesh.position.copy(p); oel.U.radius.value = R * 0.2; oel.U.weit.value = 0.2; oel.U.dreh.value = o.dreh ?? 0.55;   // fast gerade: Spritzer, kein Knäuel
    oel.U.glut.value = o.glut ?? 1.4; oel.U.dick.value = o.dick ?? 1;
    this.lauf((e, dt) => {
      if (oel.wem !== wem) return false;
      const a = klemm(e.t / dauer, 0, 1);
      oel.U.zeit.value += dt * (o.tempo ?? 0.22) * (1 - a); oel.U.weit.value = 0.2 + 2.4 * aus(a * 1.5); oel.U.dick.value = (o.dick ?? 1) * (1 - 0.75 * a); oel.U.deck.value = 1 - glatt((a - 0.45) / 0.55);
      if (a >= 1) { this._oelGib(oel, wem); return false; }
    });
  },

  // Einschlag der normalen Kugel: eine schwarze Blüte mit Ölkrone, kurz und klar
  _feuerTreffer(p, r, { s, boden, by }) {
    const E = this.element, m = p.clone().addScaledVector(r, -0.15);
    this.explosion('expl', m, 0.82 * s, 1.2, { rauch: 1.4, steigen: 0.6 });
    this._oelKrone(m, 1.2 * s * this._ms(0.35), 0.34, { dick: 1.2 });
    this.blitzLicht(p.clone().addScaledVector(r, -0.4), E.licht, 45, 4.5, 8);
    this.funkenRegen(p, 46, { richtung: r.clone().negate().setY(0.3), buendel: 0.35, v0: 3, v1: 11, boden: by, breite: 0.028 });
    if (boden && p.y - boden.y < 1.2) { this.flecken.setzen({ p: boden, radius: 1.0 * s, dauer: 8, glut: 1.4, glutDauer: 2.4, farbe: E.fleck }); this._brand(boden, 0.7 * s, 1.5, { n: 3, warte: 0.1, hoch: 0.7 }); }
    if (!toeneDatei.spiele('feuer_einschlag', { p, pegel: 0.6 })) { this.ton('treffer', { wucht: 0.55 }, p); this.ton('puff', { gain: 0.3 }, p); this.ton('knistern', { n: 8, dauer: 0.7, gain: 0.12 }, p); }
  },

  // Kette: ein Strang aus brennendem Öl schnellt von a nach b, windet sich kurz zwischen beiden und zerreißt
  _oelStrang(a, b, st = 1) {
    const oel = this._oelNimm(), wem = oel.wem, d = b.clone().sub(a), len = Math.max(0.3, d.length()), U = oel.U; d.divideScalar(len);
    oel.mesh.position.copy(a); U.flug.value = 1; U.zur.value.copy(d); U.heben.value = 0; U.glut.value = 2.2; U.laenge.value = 0.1; U.deck.value = 1;
    this.lauf((e, dt) => {
      if (oel.wem !== wem) return false;
      const vor = klemm(e.t / 0.09, 0, 1), ab = klemm((e.t - 0.16) / 0.36, 0, 1);
      U.zeit.value += dt * 1.5; U.laenge.value = len * 0.74 * aus(vor); U.radius.value = (0.13 + Math.min(len, 8) * 0.015 + 0.22 * ab) * st; U.dick.value = 1.15 * (1 - 0.8 * ab); U.deck.value = 1 - glatt(ab); U.glut.value = 2.2 * (1 - 0.7 * ab);
      if (ab >= 1) { this._oelGib(oel, wem); return false; }
    });
  },

  // Ulti, während die Welt steht: über dem Helden wächst eine schwarze Sonne. Kurz vor dem Ruck stürzt sie auf M. dauer: bis zum Ruck
  _schwarzeSonne(Z, fuss, M, dauer) {
    const k = this._kugelNimm(), fl = this.nimm('kugel'), oel = this._oelNimm(), wem = oel.wem, q = v3(), ab = v3(), E = this.element, L = this.licht(E.licht, 9), FALL = 0.17, gr = this._ms(0.6);   // die Sonne wächst mit der Stufe
    fl.U.tempo.value = 1.4; fl.U.rauch.value = 1.6; oel.U.glut.value = 1.2; k.U.laden.value = 1;
    this.lauf((e, dt) => {
      const f = fuss(), u = glatt(e.t / (dauer * 0.8)), fall = klemm((e.t - (dauer - FALL)) / FALL, 0, 1), weg = Z.h.weg || e.t > dauer + 0.02;
      if (weg) { this._kugelGib(k); this._oelGib(oel, wem); this.gib(fl); L.aus(); return false; }
      ab.set(f.x, f.y + 2.1 + 0.25 * (gr - 1) + 0.45 * u + 0.04 * Math.sin(e.t * 5), f.z); q.copy(ab).lerp(M, fall * fall);
      const r = (0.03 + 0.25 * u) * gr * (1 + 0.05 * Math.sin(e.t * 9) * u);
      k.setzen(q, r); k.U.zeit.value += dt * (1 + 2 * u); fl.gruppe.position.copy(q); fl.form({ radius: r * 1.45, schweif: 0.05 }); fl.U.kraft.value = 0.8 + 0.3 * u;
      oel.mesh.position.copy(q); oel.U.zeit.value += dt * (0.5 + 0.8 * u); oel.U.radius.value = r * 1.12; oel.U.weit.value = 2.4 - 1.1 * u + 0.3 * Math.sin(e.t * 4); oel.U.deck.value = glatt(e.t / 0.3); oel.U.dick.value = 0.8 + 0.5 * u;
      L.setzen(q, 5 * u * this.nachtF());
      if (dt > 0) for (let i = this.anzahl(e, 'f', 60 * u, dt); i > 0; i--) { const w = zuf() * 6.28, R = zw(0.6, 1.4); this.funkenH.setzen({ p: v3(q.x + Math.cos(w) * R, q.y + zw(-1.6, 0.4), q.z + Math.sin(w) * R), v: v3(-Math.sin(w) * 1.8, zw(0.4, 1.2), Math.cos(w) * 1.8), ziel: q.clone(), sog: 14, leben: zw(0.5, 0.8), farbe: this.funkeFarbe(0.5), breite: zw(0.009, 0.016), schwer: 0, luft: 0.6 }); }
    });
  },
  // Ulti, der Ruck: die Sonne zerplatzt, Ölkrone, Strahlen, Flammen laufen mit der Druckwelle nach außen. welle: m/s
  _sonneLos(M, r, welle) {
    const E = this.element;
    this.explosion('gross', M.clone(), 3.9 * this._ms(0.15), 3.2, { rauch: 1.6, kraft: 1.15, wachsen: 0.6 });
    this._oelKrone(M.clone().add(v3(0, 1.1, 0)), 5.6 * this._ms(0.35), 0.7 + 0.15 * this.macht, { dick: 1.5 + 0.5 * this.macht, dreh: 0.8, glut: 2.2 });
    this.funkenRegen(M.clone().setY(M.y + 0.5), 170, { v0: 6, v1: 20, l1: 2.2, schwer: 0.5, luft: 1.2, unten: 0.15, breite: 0.035, auftrieb: 1.2, boden: M.y });
    const hoch = this._ms(0.5);
    for (const [R, n, h] of [[1.4, this._mz(5, 2), 2.3 * hoch], [3.2, this._mz(9, 4), 1.9 * hoch], [5.4, this._mz(13, 5), 1.5 * hoch], [7.8, this._mz(16, 6), 1.1 * hoch]]) for (let i = 0; i < n; i++) {
      const w = (i + zw(-0.35, 0.35)) / n * 6.2832, x = M.x + Math.cos(w) * R * zw(0.9, 1.1), z = M.z + Math.sin(w) * R * zw(0.9, 1.1);
      this.feld.setzen({ p: v3(x, this._bodenY(x, z, M.y + 1), z), hoehe: h * zw(0.55, 1.4), breit: zw(0.7, 1.25), dauer: R < 4 ? zw(3, 4.6) : zw(0.9, 2), ein: 0.08, aus: 0.7, warte: R / welle });
    }
    for (let i = this._mz(6, 6); i > 0; i--) { const w = i * 1.047 + zw(-0.3, 0.3), v = zw(5, 8.5); this.glutB.setzen({ p: M.clone().add(v3(Math.cos(w) * 0.4, 0.5, Math.sin(w) * 0.4)), v: v3(Math.cos(w) * v, zw(5, 8.5), Math.sin(w) * v), groesse: zw(0.07, 0.14), glut: 0.9, abkuehlen: zw(1.2, 1.8), leben: zw(3, 4.5), sinken: 0.7, boden: M.y }); }
    for (let i = 0; i < 3; i++) this.ballen.setzen({ p: M.clone().add(v3(zw(-1.2, 1.2), zw(2, 3.4), zw(-1.2, 1.2))), v: v3(zw(-0.3, 0.3), zw(1.8, 2.8), zw(-0.3, 0.3)), leben: zw(3, 4.5), groesse: [1.1, zw(2.4, 3.2)], deck: 0.26, farbe: E.rauchT, glut: 0.3, glutAb: 0.9, auftrieb: 0.4, luft: 0.6, warte: zw(0.7, 1.4), ein: 0.6, boden: M.y });
    this.flecken.setzen({ p: M, radius: 4.6, dauer: 14, glut: 1.8, glutDauer: 5, farbe: E.fleck, wachsen: 0.25 });
    this.lauf(e => { const st = 1 - glatt(e.t / 2.6); this.hitze(1, M.clone().setY(M.y + 2), 2.8, st); if (e.t > 2.6) { this.hitze(1, M, 0, 0); return false; } });
  },

  // Einschlag des geladenen Feuerballs. s: Größe, b: Bodenpunkt, amBoden: Boden darunter
  _feuerEinschlag(p, r, { s, b, amBoden, by, brand }) {
    const E = this.element;
    // Druck zuerst: alter Ruß fliegt weg, dann platzt die Hülle. Ein großer Körper statt zwei
    this.explosion('expl', b.clone().add(v3(0, 0.55 * s, 0)), 1.75 * s * this._ms(0.15), 2.8, { rauch: 1.5, wachsen: 0.5, steigen: 1.2, kraft: 1.05 });
    this._oelKrone(b.clone().add(v3(0, 0.7 * s, 0)), 2.5 * s * this._ms(0.4), 0.42 + 0.12 * this.macht, { dick: 1.2 + 0.4 * this.macht });
    this.blitzLicht(b.clone().add(v3(0, 0.9, 0)), E.licht, 90, 3.4, 15);
    this.nachbild?.stoss(0.35);
    this.lauf(e => { this.hitze(1, b.clone().setY(b.y + 1.2 + e.t * 0.6), 2.2, Math.max(0, 1 - e.t / 2.6)); if (e.t > 2.6) { this.hitze(1, b, 0, 0); return false; } });
    this.funkenRegen(b.clone().add(v3(0, 0.3, 0)), 120, { v0: 5, v1: 17, l1: 1.7, schwer: 0.6, unten: 0.05, boden: by, breite: 0.03, glutAnteil: 0.5 });
    // Klumpen aus brennendem Öl fliegen im Bogen, wo sie landen, brennt es weiter
    const n = this._mz(6, 5), dreh = zuf() * 6.28, dauer = Math.max(1.6, brand + 1);
    for (let i = 0; i < n; i++) {
      const w = dreh + i / n * 6.28 + zw(-0.3, 0.3), v = zw(3.2, 5.6) * Math.sqrt(s), hoch = zw(4, 6.5), T0 = hoch * 2 / 9.8;
      this.glutB.setzen({ p: b.clone().add(v3(Math.cos(w) * 0.3, 0.3, Math.sin(w) * 0.3)), v: v3(Math.cos(w) * v, hoch, Math.sin(w) * v), groesse: zw(0.04, 0.08) * s, glut: 0.8, abkuehlen: zw(1.5, 2.2), leben: zw(2.5, 4), sinken: 0.7, boden: amBoden ? this._bodenY(b.x + Math.cos(w) * v * T0, b.z + Math.sin(w) * v * T0, b.y + 1) : by });
      if (amBoden) { const x = b.x + Math.cos(w) * v * T0, z = b.z + Math.sin(w) * v * T0; this.feld.setzen({ p: v3(x, this._bodenY(x, z, b.y + 1), z), hoehe: zw(0.8, 1.2), breit: 0.7, dauer: zw(1.6, 2.6), ein: 0.12, warte: T0 }); }
    }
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
      this._brand(b, 2.3 * s, dauer + 0.6, { n: this._mz(9, 5), r0: 0.6 * s, warte: 0.15, hoch: 1.3 * this._ms(0.35) });
      this._brand(b, 0.7 * s, dauer + 0.2, { n: this._mz(4, 2), warte: 0.25, hoch: 2.1 * s * this._ms(0.5) });   // in der Mitte brennt das Öl hoch
      const L = this.licht(E.licht, 7);
      this.lauf(e => { L.setzen(b.clone().add(v3(0, 0.6, 0)), 5 * this.nachtF() * (1 - glatt((e.t - dauer + 1.5) / 1.5)) * (0.8 + 0.2 * Math.sin(e.t * 17) * Math.sin(e.t * 7.3))); if (e.t > dauer) { L.aus(); return false; } });
    }
    if (toeneDatei.spiele('feuerball_einschlag', { p: b })) toeneDatei.spiele('feuer_knistern', { p: b, nach: 0.7, pegel: 0.8 });
    else { this.ton('treffer', { wucht: 1.4 }, b); this.ton('druck', {}, b); this.ton('rumpeln', { dauer: 1.5, gain: 0.8 }, b); this.ton('feuer', { dauer: 4.5, gain: 0.07, knister: 0.08 }, b); }
  },
};
