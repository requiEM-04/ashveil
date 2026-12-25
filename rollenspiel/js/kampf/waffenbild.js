// Waffen-Bilder (Mixin WAFFENBILD, hängt sich in klingenbild.js ein): was die Elemente bei Krieger, Schurke und Schütze zusätzlich zeigen.
//   feuerBoden  – Schwarzes Feuer: stehende Flammen auf dem Weg eines Hiebs oder Schusses (Bodenflammen: alle in einem Zeichenaufruf)
//   sichelwurf  – leichte Sichel, die sich vom Hieb löst und fliegt (Feuer mit Flammen, Blitz mit Bögen, Wasser und Blut flüssig)
//   schussSpur  – die Musketenkugel ist das Element: schwarze Flammen, Gas, Strahl oder Steinbrocken auf der Bahn
//   aschenbild  – Gestalt aus Asche, die am Start des Schattenschritts stehen bleibt und sich bis zum Knall aufheizt
//   blutStrahl  – Blut: der Treffer reißt durch, hinter dem Ziel schießt ein Strahl heraus und wird zur Lache
//   donnerRing  – Dunkle Blitze: Ring aus stehenden Blitzen am Rand des Rundschlags
//   steinSprung – ein einzelner Steindorn unter einem Ziel; maulwurf – aufgeworfene Erde über dem, der darunter läuft
//   steinPanzer – Brocken kreisen um den Krieger; sogRing, flutritt – Wasser, das nach innen zieht, und die Bugwelle des Ansturms
// Gleiche Regeln wie klingenbild.js: öffentliche Methoden nehmen nur Punkte, Zahlen und { folgen }, Farben nur aus dem Element-Blatt,
// keine roten Flecken am Boden, kein Leuchten am Helden. Öffentlich heißt: Eintrag in netz/spiegel.js, sonst sehen es Mitspieler nicht.
import * as T from 'drei';
import { zuf, zw } from './teilchen.js?v=n0.130';
import { UMGEBUNG, szeneTiefe } from './feuer.js?v=n0.130';
import { JETZT, elementFarbe } from './elementfarben.js?v=n0.130';
import { bildFolge, vormult, tafel, kameraHoch, clip, sichtTiefe, BLAETTER } from './bilderbuch.js?v=n0.130';

const { Fn, float, vec2, vec3, vec4, uv, attribute, varying, smoothstep, mix, clamp, max, normalize } = T.TSL;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);

// ---------- Bodenflammen ----------
// Stehende Flammen aus der Bildfolge „flamme“, jede eine Tafel zur Kamera. Alle zusammen ein Zeichenaufruf, feste Anzahl,
// darum auch am Handy billig. Jede Flamme trägt die Farben des Elements, in dem sie entstanden ist.
export class Bodenflammen {
  constructor(szene, n) {
    this.n = n; this.liste = [];
    const e = new T.PlaneGeometry(1, 1), g = this.g = new T.InstancedBufferGeometry();
    g.index = e.index; g.setAttribute('position', e.attributes.position); g.setAttribute('uv', e.attributes.uv);
    const feld = (name, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.fuss = feld('fuss', 4);   // Fuß (x, y, z), Höhe
    this.dat = feld('dat', 4);     // Breite (negativ: gespiegelt), Kraft, Deckung, laufendes Bild
    this.nr = feld('nr', 1); g.instanceCount = 0;
    const fuss = attribute('fuss', 'vec4'), dat = attribute('dat', 'vec4'), nr = attribute('nr', 'float'), farbe = name => elementFarbe(nr, name).xyz;
    const pal = [null, farbe('p1'), farbe('p2'), farbe('p3'), farbe('p4')], rauch = farbe('rauch'), vd = varying(dat);
    const welt = Fn(() => {
      const steil = normalize(mix(vec3(0, 1, 0), kameraHoch(), 0.35)), p = uv().sub(0.5);
      return tafel(fuss.xyz.add(steil.mul(fuss.w.mul(0.44))), steil, p, vec2(dat.x, fuss.w), float(0.12));
    })();
    const tiefe = varying(sichtTiefe(welt)), m = vormult(new T.MeshBasicNodeMaterial({ side: T.DoubleSide, forceSinglePass: true }));
    m.vertexNode = clip(welt);
    m.colorNode = Fn(() => {
      // Schwarzes Feuer: das Herz der Flamme ist schwarz und schluckt Licht, nur der Saum glüht karmesin. Nach oben wird er dünn und dunkel
      const s = bildFolge('flamme', uv(), vd.w), g = s.y, herz = smoothstep(0.3, 0.62, g), saum = smoothstep(0.03, 0.2, g).mul(float(1).sub(herz)), grell = smoothstep(0.16, 0.3, g).mul(float(1).sub(smoothstep(0.3, 0.46, g)));
      const hoehe = mix(1.25, 0.75, uv().y), glut = vec3(pal[1]).add(vec3(pal[2]).mul(0.75)).mul(saum).add(vec3(pal[2]).mul(1.5).add(vec3(pal[3]).mul(0.5)).mul(grell.mul(grell))).add(vec3(pal[2]).mul(herz).mul(0.04));
      const c = glut.mul(hoehe).mul(vd.y).add(vec3(rauch).mul(UMGEBUNG).mul(s.z).mul(0.5)), a = clamp(max(s.x, saum.mul(0.7)).add(herz), 0, 1);
      const f = smoothstep(0, 0.35, szeneTiefe().sub(tiefe)).mul(smoothstep(0.5, 1.6, tiefe)).mul(vd.z);
      return vec4(c.mul(f), a.mul(f).mul(0.96));
    })();
    m.depthTest = false;
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 20; szene.add(this.mesh);
  }
  // p: Fuß, hoch, breit in m, leben, warte in s
  setzen({ p, hoch = 0.9, breit = 0.55, leben = 2, kraft = 1, warte = 0 }) {
    if (this.liste.length >= this.n) this.liste.shift();
    this.liste.push({ nr: JETZT.nr, p: p.clone(), hoch, breit: zuf() < 0.5 ? -breit : breit, leben, kraft, t: -warte, bild: zuf() * 32, tempo: zw(24, 34), takt: zw(5, 9), ph: zuf() * 6.28 });
  }
  schritt(dt) {
    let i = 0;
    for (const s of this.liste) {
      s.t += dt; s.bild += dt * s.tempo; if (s.t < 0) continue;
      const u = glatt(s.t / 0.22) * (1 - glatt((s.t - s.leben + 0.55) / 0.55)), h = s.hoch * (0.25 + 0.75 * u) * (1 + 0.14 * Math.sin(s.t * s.takt + s.ph));
      this.fuss.setXYZW(i, s.p.x, s.p.y, s.p.z, h * 1.42); this.dat.setXYZW(i, s.breit * (0.6 + 0.4 * u) * 1.3, s.kraft, Math.min(1, u * 1.6), s.bild % (BLAETTER.flamme.sp * BLAETTER.flamme.ze)); this.nr.setX(i++, s.nr);
    }
    this.liste = this.liste.filter(s => s.t < s.leben);
    this.g.instanceCount = i; this.mesh.visible = i > 0; this.fuss.needsUpdate = this.dat.needsUpdate = this.nr.needsUpdate = true;
    return this.liste.length > 0;
  }
  leeren() { this.liste = []; this.g.instanceCount = 0; this.mesh.visible = false; }
}

export const WAFFENBILD = {
  _waffenPools(szene) {
    this.bodenflammen = new Bodenflammen(szene, this.Q.brand ? 96 : 56); this._flammenLauf = null;
    this.bodenflammen.setzen({ p: v3(0, -480, 0), leben: 0.01 }); this.bodenflammen.schritt(0);   // Shader beim Laden bauen
  },
  _waffenLeeren() { this.bodenflammen?.leeren(); this._flammenLauf = null; },

  // Flammen laufen lassen, solange welche stehen (Welt-Zeit)
  _flammenAn() {
    if (this._flammenLauf) return;
    const F = this._flammenLauf = {}; this.lauf((e, dt) => { if (this._flammenLauf !== F) return false; if (!this.bodenflammen.schritt(dt)) { this._flammenLauf = null; return false; } }, true);
  },

  // ---------- Muskete: die Kugel ist das Element ----------
  // Zugabe zur Geschoss-Spur (kugelSpur): Feuer hängt als schwarze Flammen auf der Bahn, Gift als Gas, Wasser und Blut als Strahl,
  // der zerreißt, Erde als Steinbrocken mit Krumen. a: Mündung, b: Einschlag, st: Stärke (Ladeschuss 1,6). Blitz zeigt waffenelement.js
  schussSpur(a, b, tempo = 150, { st = 1 } = {}) {
    const E = this.element, d = b.clone().sub(a), L = d.length(), weit = Math.min(L, 24), spar = this.Q.brand ? 1 : 1.5, art = E.blutBand ? 'blut' : E.art, S = { feuer: 0.75, gift: 0.7, wasser: 0.5, erde: 0.55, blut: 0.45 }[art]; d.normalize();
    if (!S || L < 0.8) return;
    if (art === 'erde') this._steinWurf(a.clone(), b.clone(), tempo, null, { g: 0.08 + 0.07 * st, lang: 1.5, drall: 30, spur: 1, leise: true, leucht: 0.3 });
    let x = 0.7;
    this.lauf((e, dt) => {
      if (dt <= 0) return;
      for (const w = Math.min(weit, e.t * tempo + 0.8); x < w; x += S * spar) {
        const p = a.clone().addScaledVector(d, x), nah = 0.55 + 0.45 * glatt(x / 5), streu = k => v3(zw(-k, k), zw(-k, k), zw(-k, k));   // dicht vor dem Lauf kleiner, damit das Ziel frei bleibt
        if (art === 'feuer') {
          const h = zw(0.35, 0.55) * st * nah; this.bodenflammen.setzen({ p: p.clone().setY(p.y - h * 0.3), hoch: h, breit: h * 0.8, leben: zw(0.4, 0.75), kraft: 1.3 }); this._flammenAn();
          this.funken.setzen({ p, v: streu(0.8).addScaledVector(d, zw(1, 6)), leben: zw(0.3, 0.7), farbe: zuf() < 0.5 ? E.glut : E.funken, breite: 0.016, schwer: 0.3, luft: 1.4 });
        } else if (art === 'gift') this._gas(p, { v: streu(0.25).addScaledVector(d, 1.2), leben: zw(0.7, 1.2), groesse: [0.07, zw(0.3, 0.42) * st * nah], deck: 0.6, glut: 0.9, luft: 1.5, ein: 0.03 });
        else if (art === 'wasser' || art === 'blut') {
          this.wasser.schlaege.setzen({ p, v: d.clone().multiplyScalar(zw(3, 6)).add(streu(0.4)), groesse: zw(0.4, 0.62) * st * nah * (art === 'blut' ? 0.8 : 1), dauer: zw(0.24, 0.4), fall: 4, ab: 0.1, dreh: 6, deck: 0.85 });
          for (let i = 0; i < 3; i++) this.tropfen.setzen({ p: p.clone(), v: streu(1).addScaledVector(d, zw(0, 5)), leben: zw(0.4, 0.8), farbe: art === 'wasser' && zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.35 ? 0.028 : 0.012, schwer: 1.7, luft: 0.6, streck: 0.05 });
        } else {
          for (let i = 0; i < 2; i++) this.erd.krumen.setzen({ p: p.clone(), v: streu(0.7).addScaledVector(d, zw(1, 5)), leben: zw(0.4, 0.9), farbe: zuf() < 0.4 ? E.glut : E.funken, breite: zw(0.012, 0.024), schwer: 1.5, luft: 0.6, streck: 0.03, boden: this._bodenY(p.x, p.z, p.y) });
          if (zuf() < 0.6) this._staubWolke(p, 1, { v: d.clone().multiplyScalar(1.5), g: 0.32 * st * nah, deck: 0.4, l: 0.7 });
        }
      }
      if (x >= weit) return false;
    }, true);
  },

  // ---------- Schwarzes Feuer: der Boden brennt ----------
  // punkte: Orte am Boden, r: Halbmesser je Ort, dauer s. Flammen ungleich hoch, in der Mitte am höchsten, sie gehen nacheinander aus
  feuerBoden(punkte, { r = 0.9, dauer = 2 } = {}) {
    if (!punkte?.length) return;
    const E = this.element, voll = this.Q.brand, je = Math.max(3, Math.round((voll ? 6 : 4) * Math.min(1.4, r / 0.9)));
    punkte.forEach((m, i) => {
      for (let k = 0; k < je; k++) {
        const a = (k / je + zuf() * 0.25) * 6.28 + i, rr = k ? r * zw(0.35, 0.85) : r * zw(0, 0.25), p = v3(m.x + Math.cos(a) * rr, m.y, m.z + Math.sin(a) * rr); p.y = this._bodenY(p.x, p.z, m.y);
        const hoch = (k ? zw(0.45, 0.95) : zw(1.05, 1.6)) * (0.7 + 0.3 * r);
        this.bodenflammen.setzen({ p, hoch, breit: Math.max(0.5, hoch * zw(0.55, 0.75)), leben: dauer * zw(0.8, 1.05), kraft: zw(0.95, 1.25), warte: i * 0.018 + zuf() * 0.08 });
      }
      if (i % 2 === 0) this.flecken.setzen({ p: m, radius: r * 1.15, dauer: dauer + 5, glut: 0, glutDauer: 0, farbe: E.fleck, wachsen: 0.15 });
    });
    this._flammenAn();
    this.ton('feuer', { dauer: Math.min(2.5, dauer), gain: 0.12 }, punkte[punkte.length >> 1]);
    // Funken und Ruß steigen auf
    this.lauf((e, dt) => {
      if (e.t > dauer) return false;
      const k = 1 - glatt((e.t - dauer + 0.8) / 0.8), ort = () => { const m = punkte[Math.floor(zuf() * punkte.length)], a = zuf() * 6.28, rr = r * Math.sqrt(zuf()); return v3(m.x + Math.cos(a) * rr, m.y + zw(0.15, 0.7), m.z + Math.sin(a) * rr); };
      for (let i = this.anzahl(e, 'f', 9 * Math.sqrt(punkte.length) * k * (voll ? 1 : 0.6), dt); i > 0; i--) this.funken.setzen({ p: ort(), v: v3(zw(-0.4, 0.4), zw(0.9, 2.4), zw(-0.4, 0.4)), leben: zw(0.6, 1.3), farbe: zuf() < 0.6 ? E.glut : E.funken, breite: zw(0.008, 0.016), schwer: -0.08, luft: 0.9 });
      for (let i = this.anzahl(e, 'r', 3 * Math.sqrt(punkte.length) * k * (voll ? 1 : 0.6), dt); i > 0; i--) { const p = ort(); this.ballen.setzen({ p: p.setY(p.y + 0.5), v: v3(zw(-0.2, 0.2), zw(0.5, 0.9), zw(-0.2, 0.2)), leben: zw(0.8, 1.4), groesse: [0.12, zw(0.35, 0.6)], deck: 0.45, farbe: E.rauchT, glut: 0.15, glutAb: 3, auftrieb: 0.35, luft: 1.2, ein: 0.15 }); }
    }, true);
  },

  // Ziel brennt (folgen: Rumpf). Eigener Name, weil brennen auch in anderen Zaubern steckt und dort schon mit ihnen gespiegelt wird
  brandAm({ folgen = null } = {}, dauer = 2) { this.brennen({ folgen }, dauer); },

  // ---------- Sichel, die sich vom Hieb löst ----------
  // m: Boden am Start, richtung: Blickwinkel, weite, tempo: Flug (Treffer nach entlang / tempo), breite: halbe Spannweite, hoehe: Mitte
  sichelwurf(m, { richtung = 0, weite = 5, tempo = 20, breite = 1.1, hoehe = 1.5 } = {}) {
    const E = this.element, d = v3(Math.sin(richtung), 0, Math.cos(richtung)), q = v3(-d.z, 0, d.x), flug = weite / tempo, AUS = 0.28, N = 20, seite = this._sichelSeite = -(this._sichelSeite ?? 1);
    const K = this._sichel({ leben: 1, glut: 1.25, enden: 0.06 }), K2 = this._sichel({ leben: 1, glut: 0.8, deck: 0.6, enden: 0.08 });
    const fluessig = E.art === 'wasser' || !!E.blutBand, y0 = m.y;
    const z = t => (t < flug ? 0.9 + (weite - 0.9) * t / flug : weite + 0.7 * aus((t - flug) / AUS)), sk = t => 0.75 + 0.25 * aus(t / 0.09), alter = t => (t < flug ? 0.05 + 0.15 * t / flug : 0.2 + 0.79 * glatt((t - flug) / AUS));
    // schräger Bogen in Brusthöhe: Mitte führt und ist dick, Enden dünn und zurück
    const ort = (k, zz, s) => { const cs = 1 - k * k, p = m.clone().addScaledVector(d, zz - 0.9 * (1 - cs) * s).addScaledVector(q, k * breite * 1.1 * s); p.y = this._bodenY(p.x, p.z, y0) + hoehe * 0.72 + seite * k * breite * 0.42 * s; return p; };
    const bogen = (B, t, zz, al, s) => {
      if (!B.mein()) return; const L = [];
      for (let i = 0; i < N; i++) { const k = -1 + 2 * i / (N - 1), cs = Math.sqrt(Math.max(0, 1 - k * k)), p = ort(k, zz, s), dick = (0.08 + 0.42 * cs) * s; L.push({ t: t - klemm(al + 0.2 * Math.abs(k), 0, 0.985), f: p.clone().addScaledVector(d, -0.5 * cs).setY(p.y - dick), s: p.setY(p.y + dick) }); }
      B.setzen(L); B.bild(t);
    };
    this.ton('sichel', { st: 0.7 }, m);
    this.lauf((e, dt) => {
      const t = e.t, zz = z(t), s = sk(t);
      bogen(K, t, zz, alter(t), s); if (t > 0.04) bogen(K2, t, z(t - 0.04), Math.min(0.985, alter(t) + 0.25), s * 0.9);
      if (dt > 0 && t < flug) {
        if (E.art === 'feuer' && !fluessig) for (let i = this.anzahl(e, 'b', this.Q.brand ? 120 : 70, dt); i > 0; i--) { const k = zw(-0.95, 0.95); this.feuerballen.setzen({ p: ort(k, zz, s), v: d.clone().multiplyScalar(tempo * 0.35).add(v3(zw(-0.4, 0.4), zw(0.1, 0.9), zw(-0.4, 0.4))), groesse: [zw(0.08, 0.14), zw(0.26, 0.42) * (1.1 - 0.5 * Math.abs(k))], leben: zw(0.26, 0.42), kraft: 1.1, von: zw(0.24, 0.36), luft: 5, auftrieb: 2 }); }
        else if (E.art === 'blitz') { if (zuf() < dt * 55) { const k = zw(-0.8, 0.6); this._bogen(ort(k, zz, s), ort(k + 0.35, zz, s).add(v3(0, zw(-0.2, 0.2), 0)), { leben: 0.1, breite: 0.3 }); } }
        else if (fluessig) for (let i = this.anzahl(e, 'gi', 46, dt); i > 0; i--) { const k = zw(-0.9, 0.9); this.wasser.schlaege.setzen({ p: ort(k, zz, s), v: d.clone().multiplyScalar(tempo * 0.4).add(v3(0, zw(-0.2, 0.6), 0)), groesse: zw(0.4, 0.75) * (1.1 - 0.5 * Math.abs(k)) * (E.blutBand ? 0.7 : 1), dauer: zw(0.2, 0.32), fall: 4, ab: 0.1, dreh: 6, deck: 0.85 }); }
        if (fluessig) for (let i = this.anzahl(e, 'tr', 150, dt); i > 0; i--) { const dick = zuf() < 0.3; this.tropfen.setzen({ p: ort(zw(-0.95, 0.95), zz, s), v: d.clone().multiplyScalar(tempo * zw(0.1, 0.4)).add(v3(zw(-0.8, 0.8), zw(0.2, 1.8), zw(-0.8, 0.8))), leben: zw(0.4, 0.8), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: dick ? zw(0.022, 0.036) : 0.011, schwer: 1.7, luft: 0.5, streck: 0.05, boden: y0 }); }
        if (!fluessig) for (let i = this.anzahl(e, 'f', 70, dt); i > 0; i--) this.funken.setzen({ p: ort(zw(-1, 1), zz, s), v: d.clone().multiplyScalar(zw(1, 5)).add(v3(zw(-1, 1), zw(-0.3, 1.4), zw(-1, 1))), leben: zw(0.25, 0.6), farbe: zuf() < 0.5 ? E.glut : E.funken, breite: zw(0.01, E.funkenB), schwer: 0.4, luft: 1.6, boden: y0 });
      }
      if (t > flug + AUS + 0.02) { K.weg(); K2.weg(); return false; }
    }, true);
  },

  // ---------- Schurke Feuer: Bild aus Asche ----------
  // p: Fuß am Start, dauer bis zum Knall. Beine, Rumpf, Arme und Kopf aus dichten Ballen, die stehen bleiben; Glut frisst sich hinein
  aschenbild(p, { dauer = 0.8 } = {}) {
    const E = this.element, A = p.clone(), T0 = [[-0.13, 0.25, 0.13], [0.13, 0.25, 0.13], [-0.12, 0.6, 0.15], [0.12, 0.6, 0.15], [0, 0.98, 0.22], [0, 1.25, 0.24], [-0.3, 1.15, 0.12], [0.3, 1.15, 0.12], [0, 1.45, 0.2], [0, 1.68, 0.15]];
    const w = zuf() * 6.28, c = Math.cos(w), s = Math.sin(w), ort = ([x, y]) => v3(A.x + x * c, A.y + y, A.z + x * s);
    for (const g of T0) for (let k = 0; k < 2; k++) this.ballen.setzen({ p: ort(g).add(v3(zw(-0.05, 0.05), zw(-0.05, 0.05), zw(-0.05, 0.05))), v: v3(), leben: dauer + zw(0.1, 0.25), groesse: [g[2] * 1.5, g[2] * 1.9], deck: 0.95, farbe: E.rauchT, glut: 0, auftrieb: 0, luft: 6, ein: 0.03, warte: k * 0.05 });
    this.lauf((e, dt) => {
      const u = e.t / dauer; if (u >= 1) return false;
      for (let i = this.anzahl(e, 'g', 14 + 90 * u * u, dt); i > 0; i--) { const q = ort(T0[Math.floor(zuf() * T0.length)]).add(v3(zw(-0.12, 0.12), zw(-0.15, 0.15), zw(-0.12, 0.12))); this.funken.setzen({ p: q, v: v3(zw(-0.3, 0.3), zw(0.2, 0.9 + u), zw(-0.3, 0.3)), leben: zw(0.3, 0.7), farbe: zuf() < 0.4 + 0.5 * u ? E.glut : E.funken, breite: zw(0.008, 0.018), schwer: -0.05, luft: 1.5 }); }
      if (u > 0.55) for (let i = this.anzahl(e, 'b', 34 * u, dt); i > 0; i--) this.feuerballen.setzen({ p: ort(T0[Math.floor(zuf() * T0.length)]), v: v3(zw(-0.2, 0.2), zw(0.2, 0.6), zw(-0.2, 0.2)), groesse: [0.06, zw(0.18, 0.28)], leben: zw(0.2, 0.32), kraft: 1.1, von: 0.3, luft: 3, auftrieb: 1.5 });
    }, true);
  },

  // ---------- Blut: der Treffer reißt durch ----------
  // a: Austritt am Ziel, richtung: Blickwinkel des Hiebs. Ein dicker Strang schießt hinten heraus, zerreißt in Klumpen und Tropfen und
  // bleibt als Lache liegen. Strang nur, solange genug frei sind: sonst nähme er einem anderen Zauber den Körper weg
  blutStrahl(a, { richtung = 0, weite = 3, st = 1 } = {}) {
    const E = this.element, d = v3(Math.sin(richtung), 0, Math.cos(richtung)), A = a.clone(), b = A.clone().addScaledVector(d, weite); b.y = this._bodenY(b.x, b.z, A.y - 1.1) + 0.05;
    if (this.wasser.straenge.filter(k => k.frei).length > 3) this._blutStrang(A, b, { r: 0.075 * st, flug: 0.2, lang: 0.75, bogen: 0.7 });
    this._weltBei(0.2, () => this._pfuetze(b, 0.55 * st, 9));
    this.lauf((e, dt) => {
      if (dt <= 0) return; const u = 1 - e.t / 0.2; if (u <= 0) return false;
      for (let i = this.anzahl(e, 'kl', 55, dt); i > 0; i--) this.wasser.schlaege.setzen({ p: A.clone().addScaledVector(d, zw(0, 0.4)), v: d.clone().multiplyScalar(zw(4, 11) * (0.5 + 0.5 * u)).add(v3(zw(-0.7, 0.7), zw(0.4, 2.2), zw(-0.7, 0.7))), groesse: zw(0.35, 0.65) * st, dauer: zw(0.26, 0.42), fall: 7, ab: 0.1, dreh: 6, deck: 0.9 });
      for (let i = this.anzahl(e, 'tr', this.Q.brand ? 260 : 150, dt); i > 0; i--) this.tropfen.setzen({ p: A.clone(), v: d.clone().multiplyScalar(zw(2, 12)).add(v3(zw(-1.4, 1.4), zw(0, 3.2), zw(-1.4, 1.4))), leben: zw(0.5, 0.9), farbe: zuf() < 0.5 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.4 ? 0.032 : 0.014, schwer: 1.8, luft: 0.6, streck: 0.05, boden: b.y - 0.05 });
    }, true);
  },

  // ---------- Dunkle Blitze: Ring aus stehenden Blitzen um den Krieger (Donnerkreis) ----------
  // Kein Licht auf dem Helden: hell sind nur die Bögen am Rand der Trefferfläche und die Verästelung im Boden, die schnell verlischt
  donnerRing(m, { r = 3, st = 1 } = {}) {
    const n = this.Q.brand ? 12 : 9, w0 = zuf() * 6.28, ort = (w, rr, y) => { const p = v3(m.x + Math.cos(w) * rr, 0, m.z + Math.sin(w) * rr); p.y = this._bodenY(p.x, p.z, m.y) + y; return p; };
    this._figur(m, r * 0.8, { glut: 0.4, glutDauer: 0.4, dauer: 5 }); this._bodenBoegen(m, 5, r * 0.75, r * 1.05, { breite: 0.4, leben: 0.24 });
    for (let i = 0; i < n; i++) {
      const w = w0 + i / n * 6.28 + zw(-0.12, 0.12), warte = i * 0.012, hoch = zw(1.1, 2.0) * st;
      this._weltBei(warte + 0.001, () => { this._strahl(ort(w, r * zw(0.85, 1), 0.02), ort(w + zw(-0.16, 0.16), r * zw(0.95, 1.08), hoch), { breite: 0.55, leben: 0.26, wild: 0.2, neu: [0, 0.07, 0.15] }); this._funkenB(ort(w, r * 0.95, 0.1), 6, { unten: 0.05, boden: m.y, v1: 7 }); });
    }
    for (let i = 0; i < n; i++) { const w = w0 + (i + 0.5) / n * 6.28; this.blitzeW.setzen(ort(w, r, zw(0.3, 1.1)), ort(w + 6.28 / n, r, zw(0.3, 1.1)), { leben: 0.2, breite: 0.35, wild: 0.25 }); }
    this.ton('blitz', { saat: 6 }, m); this.ton('druck', {}, m); this.wackeln(5 * st, m); this.nachbild?.stoss(0.15); this.staubRing(m, 14, 4, { g: 0.7, r0: 0.8 });
  },

  // ---------- Grabeserde ----------
  steinSprung(m) { this._spitzeAus(m, { h: zw(0.9, 1.3), r: zw(0.2, 0.3), an: 0.07, halt: 0.45, ab: 0.35, stoss: 0.7, krumen: 8, splitter: 2, staub: 1, laut: 0.12 }); },
  maulwurf(m) {
    const b = this._erdBoden(m); this._stoss(b, zw(0.45, 0.7), { breit: 1.5, staub: 0.7 }); this.erd.risse.setzen({ p: b, radius: 0.7, dauer: 3, auf: 0.08, flaeche: 0.8 });
    this._krumenRegen(b.clone().setY(b.y + 0.08), 10, { richtung: v3(0, 1, 0), buendel: 0.4, v0: 1, v1: 3.2, boden: b.y }); this._splitterRegen(b.clone().setY(b.y + 0.1), 2, { v0: 1, v1: 3, g: 0.8, boden: b.y });
  },
  steinPanzer({ folgen = null } = {}, dauer = 3) {
    if (!folgen) return;
    const h = this._steineHeben(folgen, this.Q.brand ? 7 : 5, dauer, { r0: 0.75, r1: 0.95, h0: 0.5, h1: 1.6, g0: 0.09, g1: 0.17, dreh: 2.4 });
    this.lauf(e => { if (e.t < dauer) return; h.weg = true; for (const k of h.L) if (!k.frei) this._splitterRegen(k.s.p.clone(), 2, { v0: 0.6, v1: 2, g: 0.9 }); return false; });
  },

  // ---------- Schwarzwasser ----------
  // Sog um den Helden: flacher Strudel am Boden, Gischt schießt vom Rand in Spiralen nach innen (kein stehender Ring: der las sich als Rohr)
  sogRing(m, { r = 5, dauer = 0.7 } = {}) {
    const b = this._boden(m), S = this.wasser.nimm('strudel'), E = this.element; S.U.fluss.value = 1.5; S.U.kante.value = 0.1; S.U.schaum.value = 0.9;
    this.lauf((e, dt) => {
      const u = Math.min(1, e.t / dauer), k = glatt(u / 0.25) * (1 - glatt((u - 0.6) / 0.4)); S.form({ m: b, r: r * (0.95 - 0.2 * u) }); S.U.alpha.value = 0.6 * k;
      if (dt > 0 && u < 0.75) {
        for (let i = this.anzahl(e, 'gi', 34, dt); i > 0; i--) { const a = zuf() * 6.28, c = Math.cos(a), s = Math.sin(a), rr = r * zw(0.55, 1), v = zw(5, 8) * rr / r; this.wasser.schlaege.setzen({ p: v3(b.x + c * rr, b.y + zw(0.12, 0.3), b.z + s * rr), v: v3(-c * v - s * v * 0.7, zw(0, 0.4), -s * v + c * v * 0.7), groesse: zw(0.4, 0.75), dauer: zw(0.3, 0.45), fall: 1, ab: 0.1, dreh: 8, deck: 0.7 }); }
        for (let i = this.anzahl(e, 'tr', 110, dt); i > 0; i--) { const a = zuf() * 6.28, c = Math.cos(a), s = Math.sin(a), rr = r * zw(0.5, 1); this.tropfen.setzen({ p: v3(b.x + c * rr, b.y + 0.15, b.z + s * rr), v: v3(-c * zw(4, 7) - s * 3, zw(0.4, 1.8), -s * zw(4, 7) + c * 3), leben: 0.5, farbe: E.funken, breite: zuf() < 0.3 ? 0.028 : 0.012, schwer: 1.4, luft: 0.4, streck: 0.06, boden: b.y }); }
      }
      if (u >= 1) { this.wasser.gib(S); return false; }
    }, true);
  },
  // Bugwelle vor dem Ansturm: läuft vor ihm her und bricht am Ende
  flutritt({ folgen = null } = {}, dauer = 0.24, { richtung = 0 } = {}) {
    if (!folgen) return;
    const E = this.element, w = this.wasser.nimm('wellen'), d = v3(Math.sin(richtung), 0, Math.cos(richtung)), q = v3(-d.z, 0, d.x); w.U.fluss.value = 2.2; w.U.kante.value = 0.3; w.U.schaum.value = 1;
    this.ton('woge', { dauer: dauer + 0.3, gain: 0.22 }, folgen());
    this.lauf((e, dt) => {
      const t = e.t, ab = glatt((t - dauer) / 0.35), m = folgen().clone(), b = this._boden(m); if (t > dauer && !e.m) { e.m = b.clone(); this._pfuetze(b.clone().addScaledVector(d, 1.2), 1.4, 6); }
      const M = e.m ?? b;
      w.form({ m: M, richtung, breite: 1.0 + 0.2 * ab, r: 1.15 + 1.5 * ab, h: 1.25 * glatt(t / 0.06) * (1 - 0.85 * ab) + 0.02, kipp: 0.35 + 0.6 * ab, dicke: 0.8 }); w.U.alpha.value = 1 - glatt((ab - 0.5) / 0.5);
      if (dt > 0 && t < dauer + 0.1) for (let i = this.anzahl(e, 'tr', 260, dt); i > 0; i--) { const s = zw(-1, 1); this.tropfen.setzen({ p: M.clone().addScaledVector(d, 1.1 - 0.5 * s * s).addScaledVector(q, s * 1.1).setY(M.y + zw(0.3, 1.2)), v: d.clone().multiplyScalar(zw(2, 7)).addScaledVector(q, s * zw(1, 3)).add(v3(0, zw(0.5, 2.6), 0)), leben: zw(0.4, 0.8), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: zuf() < 0.3 ? zw(0.024, 0.038) : 0.012, schwer: 1.8, luft: 0.4, streck: 0.05, boden: M.y }); }
      if (t > dauer + 0.36) { this.wasser.gib(w); return false; }
    }, true);
  },
};
