// Magier-Kugel (Effekte-Thread 09.12., nach Orb-Reel Nr. 175): Glaskugel, in der breite Streifen in den Farben des Element-Blatts
// wandern (paletteMarke: dunkel dominiert, die heiße Stufe ist schmal), zum Rand gewölbt wie eine Linse, feine helle Kanten an der
// heißen Stufe, Rand-Glühen aus E.glut, weicher Hof, leichter Farbsaum. Ein Billboard (Sprite) je Kugel, immer zur Kamera.
// Für den geladenen Wurf (linke Maus halten) bei Schwarzem Feuer und Pesthauch: Laden in der Hand und Flug, klein.
// Runde 2 (Rückmeldung 09.12.): alle Kugeln waren zu groß. Feuer: Kugel mit glühenden Rissen wie der alte Glutbrocken, darum das
// alte Volumen-Feuer und die Rußspur. Pesthauch: kleine Kugel mit dem alten Gas. Dunkle Blitze (Kugelblitz) und Schwarzwasser
// bleiben beim alten Bild (Schwarzwasser mit den kurzen Fäden und Schwaden von hier). Grabeserde bleibt der Brocken.
// Farben nur aus dem Element-Blatt.
// Einbau (zauberbild.js): import { KUGELBILD, KUGEL_ARTEN } …; Object.assign(Zauberbild.prototype, …, KUGELBILD);
// Konstruktor: this._kugelPools(szene); bereit(): this._kugelLeeren().
// Intern (nicht gespiegelt, die öffentlichen handFeuer und geschoss verzweigen hierher): _kugelHand, _kugelFlug,
// _kugelNimm, _kugelGib, _kugelFarben, _kugelSchwaden (auch für Schwarzwasser, wasserbild.js).
import * as T from 'drei';
import { rauschTextur } from './feuer.js?v=n0.127';
import { zuf, zw } from './teilchen.js?v=n0.127';

const { Fn, float, vec2, vec3, vec4, uniform, uv, texture3D, length, smoothstep, mix, pow, abs, max, sqrt, dot, sin, cos, fract, exp } = T.TSL;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };

// Element-Arten mit Kugel; Glanz: wie stark Rand und Kanten leuchten
export const KUGEL_ARTEN = new Set(['feuer', 'gift']);
const GLANZ = { feuer: 1, blitz: 0.9, gift: 0.6, wasser: 0.45, erde: 0 };
const HOF = 1.45;      // das Sprite reicht bis 1,45 Kugelradien (Platz für den Hof)
const RAND = 0.22;     // Rand-Glühen = E.glut × RAND (Werte über 1 leuchten im Bloom; Rückmeldung 09.12.: etwas dunkler als im Prototyp)
// Größe (Radius in m): in der Hand höchstens, im Flug zwischen
const R_HAND = { feuer: 0.13, gift: 0.11 }, R_FLUG = [0.07, 0.16];

// Vormultipliziert mischen (wie die Bänder in teilchen.js): dunkle Teile decken, helle leuchten
const vormult = (m) => {
  m.transparent = true; m.forceSinglePass = true; m.depthWrite = false; m.toneMapped = false;
  m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
  return m;
};

class Glaskugel {
  constructor(szene, TEX) {
    const U = this.U = {
      zeit: uniform(0), laden: uniform(0), deck: uniform(1), glanz: uniform(1), saat: uniform(0), risse: uniform(0),
      p0: uniform(new T.Color()), p1: uniform(new T.Color()), p2: uniform(new T.Color()), p3: uniform(new T.Color()), rand: uniform(new T.Color()),
    };
    const m = vormult(new T.SpriteNodeMaterial({ fog: false }));
    // Verlauf: schwarz → p0 → p1 → p2 → p3 (schmal) → p2 → p1 → p0 → schwarz; nacheinander gemischt = stückweise wie im Prototyp
    const pal = x => {
      let c = mix(vec3(0, 0, 0), vec3(U.p0), smoothstep(0.0, 0.24, x));
      c = mix(c, vec3(U.p1), smoothstep(0.24, 0.42, x)); c = mix(c, vec3(U.p2), smoothstep(0.42, 0.56, x));
      c = mix(c, vec3(U.p3), smoothstep(0.56, 0.62, x)); c = mix(c, vec3(U.p2), smoothstep(0.62, 0.70, x));
      c = mix(c, vec3(U.p1), smoothstep(0.70, 0.82, x)); c = mix(c, vec3(U.p0), smoothstep(0.82, 0.93, x));
      return mix(c, vec3(0, 0, 0), smoothstep(0.93, 1.0, x));
    };
    m.colorNode = Fn(() => {
      const T0 = U.zeit;
      const p = uv().sub(0.5).mul(2 * HOF), r = length(p);
      // Streifen-Lage v an der Stelle s (Linsenwölbung: zum Rand gestaucht), Rauschen biegt die Streifen, Querwelle
      const a = float(0.75).add(sin(T0.mul(0.21)).mul(0.3)), d = vec2(cos(a), sin(a)), dq = vec2(d.y.negate(), d.x);
      const streifen = s => {
        const z = sqrt(max(float(1).sub(dot(s, s)), 0.0)), q = s.div(z.mul(0.72).add(0.28));
        const n = texture3D(TEX, vec3(q.mul(0.24).add(vec2(T0.mul(0.025), T0.mul(-0.016))), T0.mul(0.012).add(U.saat))).r;
        return dot(q, d).mul(1.35).add(T0.mul(0.32)).add(n.mul(2.4)).add(sin(dot(q, dq).mul(3.4).sub(T0.mul(0.9))).mul(0.18));
      };
      // Farbsaum: Rot, Grün und Blau leicht verschieden groß
      const vR = streifen(p), vG = streifen(p.mul(0.985)), vB = streifen(p.mul(0.97));
      const fR = fract(vR), fG = fract(vG), fB = fract(vB);
      let c = vec3(pal(fR).x, pal(fG).y, pal(fB).z);
      const z = sqrt(max(float(1).sub(r.mul(r)), 0.0)), rz = float(1).sub(z);
      // Risse (Feuer): dunkler Stein mit glühenden Rissen wie der Glutbrocken, auf der Kugel gedreht (3D-Rauschen auf der Oberfläche)
      const wi = T0.mul(0.35), cw = cos(wi), sw = sin(wi);
      const o = vec3(p.x.mul(cw).add(z.mul(sw)), p.y, z.mul(cw).sub(p.x.mul(sw))).add(U.saat.mul(3.7));
      const ra = texture3D(TEX, o.mul(0.55)).r, rb = texture3D(TEX, o.mul(1.3).add(vec3(2.3, 1.1, 0.7))).r, korn = texture3D(TEX, o.mul(2.6)).g;
      const flack = texture3D(TEX, o.mul(0.9).add(vec3(T0.mul(0.5), 0, 0))).g;
      const riss = max(float(1).sub(smoothstep(0.0, 0.05, abs(ra.sub(0.5)))), float(1).sub(smoothstep(0.0, 0.028, abs(rb.sub(0.5)))).mul(0.6));
      const rissHof = float(1).sub(smoothstep(0.0, 0.2, abs(ra.sub(0.5))));
      const hR = riss.mul(flack.mul(0.8).add(0.45)).mul(U.laden.mul(0.4).add(0.75));
      let cr = vec3(U.p0).mul(mix(0.18, 0.45, korn)).mul(mix(0.5, 1.0, z));
      cr = cr.add(mix(vec3(U.p1), vec3(U.p2), smoothstep(0.35, 0.8, hR)).mul(hR).mul(2.2));
      cr = cr.add(vec3(U.p3).mul(smoothstep(0.75, 1.0, hR)).mul(1.4));
      cr = cr.add(vec3(U.p1).mul(rissHof.mul(0.25)));
      c = mix(c, cr, U.risse);
      const kante = float(1).sub(smoothstep(0.0, 0.028, abs(fG.sub(0.62))));
      c = c.add(vec3(U.p3).mul(kante.mul(0.35).mul(U.glanz).mul(float(1).sub(U.risse))));
      c = c.mul(mix(mix(float(0.42), float(1.0), pow(rz, 0.7)), float(1), U.risse));   // Mitte tiefer, Rand heller (Glas; nicht beim Stein)
      const A = float(1).sub(smoothstep(0.975, 1.0, r));
      const puls = float(1).add(U.laden.mul(0.3).mul(sin(T0.mul(13.0))));
      const gl = vec3(U.rand).mul(U.glanz).mul(puls);
      c = c.add(gl.mul(pow(rz, 3.0)).mul(U.laden.mul(1.2).add(1.2)));          // heißer Rand
      c = c.mul(mix(1.0, 0.55, float(1).sub(U.glanz).mul(pow(rz, 2.0))));     // ohne Glanz (Erde) Rand dunkel statt hell
      // weicher Hof, schließt ohne Lücke an den Rand an
      const hof = gl.mul(exp(max(r.sub(1.0), 0.0).mul(-9.0))).mul(float(1).sub(A)).mul(U.laden.mul(0.3).add(0.16));
      return vec4(c.mul(A).add(hof).mul(U.deck), A.mul(U.deck));
    })();
    this.mesh = new T.Sprite(m); this.mesh.renderOrder = 34; this.mesh.frustumCulled = false;
    this.mesh.position.set(0, -480, 0); szene.add(this.mesh);
    this.frei = true; this.seit = 0;
  }
  // Mitte p, Kugelradius r (m)
  setzen(p, r) { this.mesh.position.copy(p); this.mesh.scale.setScalar(Math.max(0.001, r) * 2 * HOF); }
}

export const KUGELBILD = {
  _kugelPools(szene) {
    const TEX = rauschTextur();
    // vier reichen: eine in der Hand, eine im Flug, ein Kugelblitz, eine Reserve (sichtbar bei -480 m, damit der Shader vorab gebaut wird)
    this.glaskugeln = Array.from({ length: 4 }, () => new Glaskugel(szene, TEX));
  },
  _kugelLeeren() { for (const k of this.glaskugeln) this._kugelGib(k); },
  // Farben aus dem Element-Blatt (paletteMarke, glut); Glanz nach Element-Art
  _kugelFarben(k, E = this.element) {
    const M = E.paletteMarke, U = k.U;
    U.p0.value.set(M[0]); U.p1.value.set(M[1]); U.p2.value.set(M[2]); U.p3.value.set(M[3]);
    const rd = E.art === 'feuer' ? 0.07 : RAND;   // Schwarzes Feuer: kein heller Reifen, die Glut sitzt in den Rissen
    U.rand.value.setRGB(E.glut[0] * rd, E.glut[1] * rd, E.glut[2] * rd);
    U.glanz.value = GLANZ[E.art] ?? 0.6; U.risse.value = E.art === 'feuer' ? 1 : 0;
  },
  _kugelNimm() {
    const L = this.glaskugeln, k = L.find(x => x.frei) || L.reduce((a, b) => (a.seit < b.seit ? a : b));
    k.frei = false; k.seit = this.uhr; k.mesh.visible = true;
    k.U.zeit.value = zw(0, 40); k.U.saat.value = zuf(); k.U.laden.value = 0; k.U.deck.value = 1;
    this._kugelFarben(k);
    return k;
  },
  _kugelGib(k) { k.frei = true; k.mesh.visible = false; k.mesh.position.set(0, -500, 0); },

  // Laden in der Hand (linke Maus halten): die Kugel wächst bis rMax, Streifen laufen schneller, der Rand pulst, wenn sie voll ist.
  // Je Element etwas, das angesogen wird: Feuer Glut, Pesthauch Gas, Schwarzwasser kurze Wasserfäden. Held-Zeit (läuft im Einfrieren).
  _kugelHand(p, { folgen = null, radius = 0.45, wachsen = 1.2, dauer = 60 } = {}) {
    const E = this.element, art = E.art, k = this._kugelNimm();
    const h = { weg: false, u: 0 }, q = p.clone(), rMax = Math.min(R_HAND[art] ?? 0.12, radius * 0.3);
    // Feuer: das alte Volumen-Feuer brennt um die Kugel (dünn, damit die Risse durchscheinen); Pesthauch: der alte helle Kern als Hof
    const fl = art === 'feuer' ? this.nimm('kugel') : art === 'gift' ? this.nimm('marke') : null;
    if (fl) { fl.U.tempo.value = art === 'gift' ? 1.1 : 2.2; if (art === 'gift') fl.U.kraft.value = 0.4; fl.form({ radius: 0.01, schweif: 0 }); }
    // Licht klein: der Held soll nicht angemalt werden
    const L = this.licht(E.licht, 3.5);
    const sp = null;   // Rückmeldung 10.12.: beim Wasser keine Fäden mehr unter der Kugel
    // Pesthauch: Fliegen kommen von weit her, kreisen enger und werden mehr, voll geladen brummt der Schwarm dicht um die Kugel
    const S = art === 'gift' ? this._schwarm({ folgen: () => q, r: 1.2, n: 0.1, tempo: 1.4, hoehe: 0.8, ein: 0.15, ab: 0.2, welt: false }) : null;
    // Flair je Element: Wasser zwei dünne Schwaden, die um die Kugel kreisen
    const sw = art === 'wasser' ? this._kugelSchwaden(() => q, () => k.mesh.scale.x / (2 * HOF), { n: 2 }) : null;
    if (art === 'feuer') this.ton('glimmen', { dauer: wachsen, gain: 0.1 }, q);   // Rückmeldung 10.12.: wie das Gift-Laden, nicht wie die Ulti
    else if (art === 'gift') this.ton('brodeln', { dauer: wachsen, gain: 0.08 }, q);   // Laden leise im Hintergrund (Rückmeldung 09.12.)
    else if (art === 'wasser') this.ton('gurgeln', { dauer: Math.min(2.4, wachsen + 0.4), gain: 0.07 }, q);
    let ende = -1;
    this.lauf((e, dt) => {
      if (folgen) q.copy(folgen());
      if (ende < 0 && (h.weg || e.t > dauer)) { ende = e.t; if (sp) sp.weg = true; if (sw) sw.weg = true; if (S) S.weg = true; }
      const zu = ende < 0 ? 1 : 1 - klemm((e.t - ende) / 0.08, 0, 1), u = klemm(e.t / wachsen, 0, 1);
      const r = (0.03 + rMax * glatt(u)) * zu * (1 + (u >= 1 ? 0.04 * Math.sin(e.t * 26) : 0));
      k.setzen(q, r); k.U.laden.value = u >= 1 ? 1 : 0.6 * u;
      if (S) { S.r = 1.2 - 0.82 * glatt(u); S.n = 0.1 + 0.9 * u; }
      k.U.zeit.value += dt * (1 + 1.6 * u);
      if (fl) { fl.gruppe.position.copy(q); fl.form({ radius: Math.max(0.001, r * (art === 'gift' ? 1.6 : 1.45)), schweif: art === 'gift' ? 0 : 0.05 }); if (art === 'feuer') this.hitze(0, q, r * 3, 0.6 * u * zu); }
      L.setzen(q, (0.6 + 2.4 * u) * zu * this.nachtF());
      if (ende < 0 && dt > 0) {
        if (art === 'feuer' && u < 1) for (let i = this.anzahl(e, 'f', 70, dt); i > 0; i--) {
          const d = v3(zw(-1, 1), zw(-0.6, 1), zw(-1, 1)).normalize();
          this.funken.setzen({ p: q.clone().addScaledVector(d, zw(0.6, 1.0)), v: d.multiplyScalar(-zw(1, 2)), ziel: q.clone(), sog: 22, leben: 0.55, farbe: E.funken, breite: 0.012, schwer: 0, luft: 0.5 });
        }
        // Feuer: dünne schwarze Rauchfäden steigen von der Kugel, einzelne Glutkörner kreisen um sie
        if (art === 'feuer' && u > 0.3) {
          for (let i = this.anzahl(e, 'r', 18, dt); i > 0; i--) this.ballen.setzen({ p: q.clone().add(v3(zw(-0.5, 0.5) * r, r * 0.9, zw(-0.5, 0.5) * r)), v: v3(zw(-0.1, 0.1), zw(0.4, 0.8), zw(-0.1, 0.1)), leben: zw(0.8, 1.3), groesse: [r * 0.5, r * 1.6], deck: 0.6, farbe: E.rauchT, glut: 0.4, glutAb: 2, auftrieb: 0.4, luft: 1 });
          for (let i = this.anzahl(e, 'k', 10, dt); i > 0; i--) { const w = zuf() * 6.28, d = v3(Math.cos(w), zw(-0.3, 0.3), Math.sin(w)); this.funken.setzen({ p: q.clone().addScaledVector(d, r * 1.25), v: v3(-d.z, zw(0.1, 0.4), d.x).multiplyScalar(zw(0.8, 1.4)), ziel: q.clone(), sog: 6, leben: zw(0.4, 0.7), farbe: E.funken, breite: 0.01, schwer: -0.05, luft: 0.8 }); }
        }
        // Pesthauch, voll geladen: schweres Gas quillt unten aus der Kugel und sinkt
        if (art === 'gift' && u >= 1 && !this.gefroren && zuf() < 6 * dt) this._gas(q.clone().add(v3(0, -r * 0.8, 0)), { v: v3(zw(-0.1, 0.1), -zw(0.1, 0.3), zw(-0.1, 0.1)), leben: zw(0.8, 1.2), groesse: [r * 0.4, r * 1.4], deck: 0.4, glut: 0.5, auftrieb: -0.05, ein: 0.1 });
        if (art === 'gift' && !this.gefroren) for (let i = this.anzahl(e, 'g', 6 + 18 * u, dt); i > 0; i--) {
          const d = v3(zw(-1, 1), zw(-0.4, 1), zw(-1, 1)).normalize();
          this._gas(q.clone().addScaledVector(d, zw(0.45, 0.8)), { v: d.multiplyScalar(-0.5), ziel: q, sog: 7, drall: 2, leben: 0.8, groesse: [0.12, 0.05], deck: 0.45, glut: 0.5, auftrieb: 0, luft: 0.6, ein: 0.1 });
        }
        if (art === 'wasser') for (let i = this.anzahl(e, 'tr', 4 + 8 * u, dt); i > 0; i--) {
          const w = zuf() * 6.28;
          this.tropfenH.setzen({ p: q.clone().add(v3(Math.cos(w) * r, zw(-0.5, 0.5) * r, Math.sin(w) * r)), v: v3(zw(-0.2, 0.2), -zw(0.3, 0.8), zw(-0.2, 0.2)), leben: zw(0.3, 0.5), farbe: E.funken, breite: 0.008, schwer: 1.4, luft: 0.4 });
        }
      }
      if (zu <= 0) { this._kugelGib(k); L.aus(); if (fl) { this.gib(fl); if (art === 'feuer') this.hitze(0, q, 0, 0); } h.u = 1; return false; }
    });
    return h;
  },

  // Wasser-Schwaden: n dünne Wasserfäden kreisen schräg um die Kugel (mitte(), radius()); mit zurueck() (Flug) als Wendel
  // nach hinten gezogen. Held-Zeit, endet mit h.weg (blendet in 0,12 s aus)
  _kugelSchwaden(mitte, radius, { n = 2, zurueck = null } = {}) {
    const S = Array.from({ length: n }, () => this.wasser.nimm('straenge')), h = { weg: false };
    for (const s of S) { s.U.fluss.value = -8; s.U.kante.value = 0.35; s.U.alpha.value = 0; s.U.von.value = 0; s.U.bis.value = 1; }
    const a1 = v3(), a2 = v3(), ach = v3();
    this.lauf((e, dt) => {
      if (h.weg && h.wegT == null) h.wegT = e.t;
      const zu = h.wegT != null ? Math.max(0, 1 - (e.t - h.wegT) / 0.12) : glatt(e.t / 0.25), M = mitte(), R = radius();
      S.forEach((s, i) => {
        const pts = [], w0 = e.t * (zurueck ? 9 : 5.5) + i * Math.PI;
        if (zurueck) {
          // Wendel: beginnt am Rand der Kugel, läuft 5 Radien nach hinten und wird enger
          const z = zurueck(); ach.set(-z.z, 0, z.x); if (ach.lengthSq() < 1e-6) ach.set(1, 0, 0); ach.normalize(); a2.crossVectors(z, ach).normalize();
          for (let k = 0; k <= 8; k++) { const v = k / 8, w = w0 - v * 7, rr = R * (1.15 - 0.6 * v); pts.push(M.clone().addScaledVector(z, R * (0.3 + 5 * v)).addScaledVector(ach, Math.cos(w) * rr).addScaledVector(a2, Math.sin(w) * rr)); }
        } else {
          // schräger Ring (je Faden andere Neigung), offen: drei Viertel des Umfangs
          const kipp = 0.55 + 0.5 * i, dreh = i * 1.9 + e.t * 0.7;
          a1.set(Math.cos(dreh), 0, Math.sin(dreh)); a2.set(-Math.sin(dreh) * Math.cos(kipp), Math.sin(kipp), Math.cos(dreh) * Math.cos(kipp));
          for (let k = 0; k <= 8; k++) { const v = k / 8, w = w0 + v * 4.7, rr = R * (1.3 + 0.12 * Math.sin(v * 9 + e.t * 4)); pts.push(M.clone().addScaledVector(a1, Math.cos(w) * rr).addScaledVector(a2, Math.sin(w) * rr)); }
        }
        s.form(pts, v => (0.002 + 0.009 * Math.pow(Math.sin(v * Math.PI), 0.7)) * Math.max(0.6, R / 0.2)); s.U.alpha.value = 0.75 * zu;
      });
      if (zu <= 0 && h.wegT != null) { S.forEach(s => this.wasser.gib(s)); return false; }
    });
    return h;
  },

  // Flug: die Kugel folgt der Spiel-Kugel (kugel = Radius aus dem Spiel), je Element eine kurze Spur. Endet mit h.weg (Einschlag)
  _kugelFlug(p, { folgen = null, radius = 0.3 } = {}) {
    const E = this.element, art = E.art, k = this._kugelNimm();
    const h = { weg: false, u: 0 }, q = p.clone(), alt = p.clone(), zur = v3(0, 0, -1), R = klemm(0.04 + radius * 0.3, R_FLUG[0], R_FLUG[1]);
    const L = this.licht(E.licht, 5);
    // Feuer: das alte Volumen-Feuer mit Kometenschweif um die Kugel; Pesthauch: der alte helle Kern als Hof
    const fl = art === 'feuer' ? this.nimm('kugel') : art === 'gift' ? this.nimm('marke') : null, blick = v3();
    if (fl) { fl.U.tempo.value = art === 'gift' ? 3 : 2.2; if (art === 'gift') fl.U.kraft.value = 0.7; }
    k.U.laden.value = 0.5;
    const S = art === 'gift' ? this._schwarm({ folgen: () => q, r: 0.4, n: 1, tempo: 2.2, ein: 0.04, ab: 0.7 }) : null;   // der Schwarm jagt der Kugel nach
    // Wasser: eine dünne Schwade windet sich hinter der Kugel her
    const sw = art === 'wasser' ? this._kugelSchwaden(() => q, () => R, { n: 1, zurueck: () => zur }) : null;
    this.lauf((e, dt) => {
      if (h.weg || e.t > 6) { this._kugelGib(k); L.aus(); if (sw) sw.weg = true; if (S) S.weg = true; if (fl) { this.gib(fl); if (art === 'feuer') this.hitze(0, q, 0, 0); } h.u = 1; return false; }
      alt.copy(q); if (folgen) q.copy(folgen());
      if (q.distanceToSquared(alt) > 1e-6) zur.copy(alt).sub(q).normalize();
      k.setzen(q, R * (1 + 0.03 * Math.sin(e.t * 31))); k.U.zeit.value += dt * 2.2; k.U.laden.value = 1;
      if (fl) { fl.gruppe.position.copy(q); fl.gruppe.lookAt(blick.copy(q).sub(zur)); fl.form({ radius: R * (art === 'gift' ? 1.6 : 1.4), schweif: art === 'gift' ? 0 : Math.min(1.8, 0.4 + e.t * 10) }); if (art === 'feuer') this.hitze(0, q, 0.7, 0.7); }
      L.setzen(q, 4 * this.nachtF());
      if (dt <= 0 || this.gefroren) return;
      // Spur: Stücke auf der ganzen Strecke seit dem letzten Bild, bleiben stehen
      const weg = q.distanceTo(alt), m = Math.min(12, Math.max(1, Math.round(weg / 0.22)));
      if (art === 'feuer') {
        for (let i = this.anzahl(e, 'f', 70, dt); i > 0; i--) this.funken.setzen({ p: q.clone().addScaledVector(zur, R * 0.9).add(v3(zw(-R, R), zw(-R, R), zw(-R, R)).multiplyScalar(0.5)), v: zur.clone().multiplyScalar(zw(0.5, 2)).add(v3(zw(-0.6, 0.6), zw(0, 0.8), zw(-0.6, 0.6))), leben: zw(0.3, 0.6), farbe: E.funken, breite: 0.014, schwer: 0.3, luft: 2.5 });
        // Flammenschweif aus brennenden Ballen, die zurückbleiben und verrauchen; dazwischen wenig dünner Ruß. Von hinten gesehen liegt
        // die ganze Spur in einer Linie: dichter Ruß würde dort ein schwarzes Loch vor den Einschlag stanzen
        const mr = Math.min(7, Math.max(1, Math.round(weg / 0.3)));
        for (let i = 0; i < mr; i++) {
          const o = alt.clone().lerp(q, (i + zuf()) / mr).addScaledVector(zur, R).add(v3(zw(-0.07, 0.07), zw(-0.07, 0.07), zw(-0.07, 0.07)));
          this.feuerballen.setzen({ p: o, v: zur.clone().multiplyScalar(-4).add(v3(zw(-0.4, 0.4), zw(0, 0.7), zw(-0.4, 0.4))), leben: zw(0.32, 0.55), groesse: [R * 1.3, R * zw(2.6, 3.8)], kraft: 1, von: 0.16, auftrieb: 1.2, luft: 3 });
          if (zuf() < 0.4) this.ballen.setzen({ p: o, v: v3(zw(-0.4, 0.4), zw(0.1, 0.5), zw(-0.4, 0.4)), leben: zw(0.9, 1.5), groesse: [R * 0.9, R * zw(2.4, 3.4)], deck: 0.3, farbe: E.rauchT, glut: 0.3, glutAb: 5, auftrieb: 0.25, luft: 2.2, warte: 0.15 });
        }
      } else if (art === 'gift') {
        for (let i = this.anzahl(e, 'tr', 30, dt); i > 0; i--) this._tropfen(q.clone().addScaledVector(zur, R * 0.8), v3(zw(-0.3, 0.3), zw(-0.4, 0.2), zw(-0.3, 0.3)), { hell: 1, breite: 0.012, leben: zw(0.35, 0.6) });
        for (let i = 0; i < m; i++) if (zuf() < 0.8) this._gas(alt.clone().lerp(q, (i + zuf()) / m).addScaledVector(zur, R), { v: v3(zw(-0.1, 0.1), zw(0, 0.1), zw(-0.1, 0.1)), leben: zw(0.8, 1.3), groesse: [R * 0.8, R * 3.5], deck: 0.45, glut: 0.5, auftrieb: 0.02, ein: 0.05 });
      } else if (art === 'wasser') {
        for (let i = this.anzahl(e, 'tr', 120, dt); i > 0; i--) this.tropfen.setzen({ p: q.clone().addScaledVector(zur, R * 0.85).add(v3(zw(-0.05, 0.05), zw(-0.05, 0.05), zw(-0.05, 0.05))), v: zur.clone().multiplyScalar(zw(1, 3)).add(v3(zw(-0.5, 0.5), zw(-0.3, 0.6), zw(-0.5, 0.5))), leben: zw(0.25, 0.5), farbe: E.funken, breite: 0.009, schwer: 1.2, luft: 1.5 });
        if (zuf() < 14 * dt) this._schaum(q.clone().addScaledVector(zur, R), 1, { richtung: zur, buendel: 0.8, v0: 0.5, v1: 1.5, g: 0.45, fall: -3, l0: 0.2, l1: 0.4 });
      }
    });
    return h;
  },
};
