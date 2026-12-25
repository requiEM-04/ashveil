// Blut (6. Element, Effekte-Thread 10.12., Regie-Blatt effekte/blut/regie.md): realistisch und flüssig, dunkle zähe Tropfen, Fäden,
// Lachen. Die gemeinsamen Formen (Geschoss, Einschlag, Treffer, Mündung, Strahl, Welle, Zone …) zeigt Blut über bild: 'wasser' im
// Element-Blatt mit den Flüssig-Bildern von Schwarzwasser in Blutfarben (zauberbild.elementSetzen). Hier die eigenen Momente:
// Ausbluten (Tropfen je Stapel, ab 3 ein Rinnsal), Fontäne bei vollem Stapel, Lebensraub-Faden zum Helden, Kette (Fäden springen
// von Ziel zu Ziel), Ring (Ringwelle mit Spritzkrone) und die Ulti Blutmond (dunkelrote Scheibe über dem Helden, alle Blutenden
// platzen, dicke Fäden ziehen zu ihm). Farben nur aus dem Element-Blatt. Welt-Zeit: im Einfrieren entsteht nichts Neues.
// Einbau (zauberbild.js): import { BLUTBILD } …; Object.assign(Zauberbild.prototype, …, BLUTBILD); Konstruktor: this._blutPools(szene);
// bereit(): this._blutLeeren(). Öffentlich (gespiegelt, spiegel.js): blutung, blutFontaene, blutFaden, blutmond.
// Intern: _blutKette (aus kette), _blutRing (aus glutring), _blutStrang, _blutPools, _blutLeeren.
import * as T from 'drei';
import { rauschTextur } from './feuer.js?v=n0.129';
import { zuf, zw } from './teilchen.js?v=n0.129';

const { Fn, float, vec2, vec3, vec4, uniform, uv, texture3D, length, smoothstep, mix, sqrt, max, exp } = T.TSL;
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const aus3 = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const punkt = q => (q && q.folgen ? q.folgen() : q)?.clone?.() ?? v3();

const DUNST = [0.16, 0.008, 0.012];   // roter Bodendunst beim Blutmond
// Blutmond: Scheibe am Himmel über dem Helden; dunkel, Flecken aus dem Rauschen, Rand und Hof in den Marke-Farben
class Mond {
  constructor(szene, TEX) {
    const U = this.U = { deck: uniform(0), zeit: uniform(0), p0: uniform(new T.Color()), p1: uniform(new T.Color()), p2: uniform(new T.Color()) };
    const m = new T.SpriteNodeMaterial({ fog: false });
    m.transparent = true; m.depthWrite = false; m.toneMapped = false;
    m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
    m.colorNode = Fn(() => {
      const p = uv().sub(0.5).mul(5.2), r = length(p), z = sqrt(max(float(1).sub(r.mul(r)), 0.0));
      const kugel = vec2(p.x, p.y).div(z.mul(0.5).add(0.5)), n = texture3D(TEX, vec3(kugel.mul(0.21).add(vec2(0.13, 0.4)), 0.2)).r, f = texture3D(TEX, vec3(kugel.mul(0.9).add(vec2(3.1, 1.7)), 0.4)).g, f2 = texture3D(TEX, vec3(kugel.mul(2.6), 0.7)).r;
      const scheibe = float(1).sub(smoothstep(0.985, 1.0, r));
      // dunkle Meere, feine Krater, Rand nur leicht dunkler; Dunstschleier zieht davor durch
      const meer = smoothstep(0.42, 0.6, n), boden = mix(vec3(U.p1), vec3(U.p2), f.mul(0.6)).mul(f2.mul(0.5).add(0.62)).mul(mix(float(1), float(0.3), meer));
      const schleier = texture3D(TEX, vec3(p.x.mul(0.16).add(U.zeit.mul(0.03)), p.y.mul(0.6), U.zeit.mul(0.02))).r, dunst = smoothstep(0.42, 0.75, schleier).mul(0.65);
      const c = boden.mul(mix(0.55, 1.0, z)).mul(1.5).mul(float(1).sub(dunst.mul(0.7)));
      // Hof läuft vor dem Sprite-Rand sicher auf 0 aus (sonst eckige Kante)
      const aus = float(1).sub(smoothstep(0.9, 2.55, r)), hof = vec3(U.p1).mul(exp(max(r.sub(1), 0).mul(-2.6)).mul(0.5).add(0.08)).mul(aus).mul(float(1).sub(scheibe)).mul(0.6);
      return vec4(c.mul(scheibe).add(hof).mul(U.deck), scheibe.mul(U.deck).mul(0.97));
    })();
    this.mesh = new T.Sprite(m); this.mesh.renderOrder = 20; this.mesh.frustumCulled = false;
    this.mesh.position.set(0, -480, 0); szene.add(this.mesh);   // bis bereit() sichtbar, damit der Shader mit gebaut wird
  }
}

export const BLUTBILD = {
  _blutPools(szene) { this.blutMond = new Mond(szene, rauschTextur()); this._raubZeit = -9; },
  _blutLeeren() { this.blutMond.mesh.visible = false; this.blutMond.U.deck.value = 0; },

  // Strang (Flüssig-Körper aus wasser.js) von a nach b; zieht sich in flug s vom Start zum Ziel und reißt hinten ab. r: Dicke (m)
  _blutStrang(a, b, { r = 0.03, flug = 0.3, lang = 0.7, bogen = 0.25, an = null, welt = true } = {}) {
    const E = this.element, s = this.wasser.nimm('straenge');
    s.U.fluss.value = 5; s.U.kante.value = 0.2;
    const A = punkt(a), B0 = punkt(b);
    this.lauf((e, dt) => {
      const B = punkt(b) ?? B0, L = A.distanceTo(B), hoch = bogen * Math.min(1, L / 6);
      const pts = [0, 1, 2, 3].map(i => { const p = A.clone().lerp(B, i / 3); p.y += Math.sin(i / 3 * Math.PI) * hoch; return p; });
      s.form(pts, u => r * (0.55 + 0.45 * Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.5)) * (0.9 + 0.1 * Math.sin(u * 23 - e.t * 18)));
      const u = e.t / flug; s.U.bis.value = Math.min(1.05, u); s.U.von.value = Math.max(0, u - lang);
      if (dt > 0 && !this.gefroren && zuf() < 0.7) { const q = A.clone().lerp(B, Math.min(1, u) * zuf()); this.tropfen.setzen({ p: q, v: v3(zw(-0.2, 0.2), zw(-0.6, 0), zw(-0.2, 0.2)), leben: zw(0.4, 0.8), farbe: E.funken, breite: zw(0.008, 0.016), schwer: 1.8, luft: 0.5, streck: 0.05 }); }
      if (u >= 1 && !e.an) { e.an = true; an?.(B.clone(), B.clone().sub(A).normalize()); }
      if (u >= 1 + lang + 0.05) { this.wasser.gib(s); return false; }
    }, welt);
  },

  // ---------- Lanzen und Adern ----------
  // Lanze aus Blut stößt bei p aus dem Boden (Neigung neig nach az), steht, verliert den Halt und klatscht zurück. Welt-Zeit, held: true läuft im Einfrieren
  _lanze(p, az, { neig = 0.3, L = 2, r = 0.12, auf = 0.11, halten = 0.45, ende = 0.4, warte = 0, held = false } = {}) {
    const x = this.wasser.arme?.nimm(), h = { weg: false }; if (!x) return h;
    const b = p.clone(), q = v3(), krumm = zw(0.1, 0.3); b.y = this._bodenY(p.x, p.z, p.y + 0.5) - 0.08; x.p.copy(b); x.az = az; x.r = 0.001; let t = -warte, los = false, faellt = false;
    this.lauf((e, dt) => {
      if (x.frei) return false;
      t += dt; if (t < 0) return;
      if (!los) { los = true; this._krone(b.clone().setY(b.y + 0.08), r * 2, L * 0.2, { n: 6, held }); }
      const u = klemm(t / auf, 0, 1), z = klemm((t - auf - halten) / ende, 0, 1), wucht = u < 1 ? aus3(u) : 1 + 0.06 * Math.sin((t - auf) * 26) * Math.exp(-(t - auf) * 9);
      x.w0 = neig - krumm * 0.3 + 0.25 * z * z; x.k1 = krumm; x.k2 = krumm + 1.6 * z * z; x.L = Math.max(0.02, L * wucht * (1 - 0.25 * z * z)); x.r = r * Math.sqrt(u) * (1 - 0.35 * z); x.weg = glatt((z - 0.1) / 0.9);
      if (dt > 0 && z > 0 && !(this.gefroren && !held)) for (let i = this.anzahl(e, 'z', 26 * L, dt); i > 0; i--) (held ? this.tropfenH : this.tropfen).setzen({ p: this.wasser.arme.punkt(x, zw(0.15, 1), q).clone(), v: v3(zw(-0.5, 0.5), zw(-0.6, 0.3), zw(-0.5, 0.5)), leben: 0.7, farbe: this.element.ausbruchFunken, breite: zw(0.014, 0.036), schwer: 1.9, luft: 0.4, streck: 0.03, boden: b.y + 0.08 });
      if (z > 0.35 && !faellt) { faellt = true; this._krone(b.clone().setY(b.y + 0.08), L * 0.14, L * 0.22, { n: 8, held }); }
      if (z >= 1) { this.wasser.arme.gib(x); return false; }
    }, !held);
    return h;
  },
  // n Lanzen im Kreis um mi, nach außen geneigt (innen: zur Mitte). sicht: zur Kamera hin bleibt der Kranz offen, sonst verdecken sie den Helden
  _lanzenkranz(mi, n, { ring = 0.5, innen = false, neig = 0.5, L = 2, r = 0.12, warte = 0, sicht = false, ...o } = {}) {
    L *= this._ms(0.25); r *= this._ms(0.15);   // Lanzen wachsen mit der Stufe
    const w0 = zuf() * 6.28, kw = sicht && this.kam ? Math.atan2(this.kam.position.x - mi.x, this.kam.position.z - mi.z) : null;
    for (let i = 0; i < n; i++) { const w = w0 + (i + zw(-0.25, 0.25)) / n * 6.283, g = zw(0.7, 1.15); if (kw !== null && Math.cos(w - kw) > 0.45) continue; this._lanze(v3(mi.x + Math.sin(w) * ring, mi.y, mi.z + Math.cos(w) * ring), innen ? w + Math.PI : w, { neig: neig * zw(0.7, 1.25), L: L * g, r: r * g, warte: warte + zw(0, 0.07), ...o }); }
  },
  // Adern kriechen vom Punkt weg über den Boden und pochen im Takt
  _blutadern(p, radius, { dauer = 6, glut = 0.17, tempo = 2.4, puls = 1.1 } = {}) { this.figuren.setzen({ p, radius, dauer, glut: glut * (1 - 0.5 * this._tagAnteil()), glutDauer: dauer * 0.9, tempo, flach: 0.4, puls }); },   // am Tag schwächer, sonst rosa

  // Klinge in Blut (Runde 2, statt Rauch-Schweif): ein Blutband folgt knapp unter der Spitze (letzte 0,16 s), Tropfen fliegen
  // tangential ab; endet der Hieb, reißt das Band ab und fällt. Aufruf je Bild aus zauberbild.schweif().bild (w Griff, s Spitze)
  _blutKlinge(w, s, an, dt) {
    const K = this._klinge ??= { proben: [], s: null }, t = this.uhr, E = this.element;
    if (an && w && s && dt > 0 && !this.gefroren) {
      if (!K.s) { K.s = this.wasser.nimm('straenge'); const U = K.s.U; U.fluss.value = 3; U.kante.value = 0.25; U.von.value = 0; U.bis.value = 1; U.alpha.value = 1; }
      const P = K.proben, q = w.clone().lerp(s, 0.85), vor = P.length ? P[P.length - 1] : null;
      P.push({ p: q, t });
      while (P.length > 2 && t - P[0].t > 0.09) P.shift();   // kurz: ein Schwall an der Klinge, keine Peitsche
      if (P.length >= 2) K.s.form(P.map(x => x.p), u => 0.06 * (0.4 + 0.6 * u) * (0.9 + 0.1 * Math.sin(u * 19 - t * 22)));
      if (vor) {
        const v = q.clone().sub(vor.p).divideScalar(Math.max(dt, 1e-3)), sp = v.length();
        for (let i = this.anzahl(K, 'tr', Math.min(90, sp * 8), dt); i > 0; i--) this.tropfen.setzen({ p: q.clone().lerp(vor.p, zuf()), v: v.clone().multiplyScalar(zw(0.2, 0.55)).add(v3(zw(-0.4, 0.4), zw(0, 0.8), zw(-0.4, 0.4))), leben: zw(0.5, 0.9), farbe: zuf() < 0.3 ? E.ausbruchFunken : E.funken, breite: zw(0.01, 0.02), schwer: 1.8 });
      }
      return;
    }
    if (K.s) { if (K.proben.length >= 2 && !this.gefroren) this._blutAbriss(K.s, K.proben.map(x => x.p)); else this.wasser.gib(K.s); }
    K.s = null; K.proben = [];
  },
  // abgerissenes Band fällt in 0,35 s, wird dünner und blendet aus
  _blutAbriss(s, pts, o = {}) {
    const v = pts.map(() => v3(zw(-0.3, 0.3), zw(0, 0.5), zw(-0.3, 0.3)));
    this.lauf((e, dt) => {
      for (let i = 0; i < pts.length; i++) { v[i].y -= 13.7 * dt; pts[i].addScaledVector(v[i], dt); }
      const k = Math.min(1, e.t / 0.35);
      s.form(pts, u => (o.r ?? 0.06) * (0.4 + 0.6 * u) * (1 - 0.6 * k));
      s.U.von.value = k * 0.9; s.U.alpha.value = 1 - k * k;
      if (k >= 1) { this.wasser.gib(s); return false; }
    }, true);
  },

  // Große Sichel (klingenbild._sichel) in Blut: dicker Blutbogen am äußeren Rand der Sichel statt Rauch, junger Teil (leben × 0,45),
  // in der Mitte am dicksten; Tropfen fliegen vom vorderen Ende; weg() lässt den Bogen abreißen und fallen
  _blutSichel(leben = 0.8) {
    const s = this.wasser.nimm('straenge'), E = this.element, K = { aus: false, pts: null, q: null, tl: null };
    s.U.fluss.value = 4; s.U.kante.value = 0.2; s.U.von.value = 0; s.U.bis.value = 1; s.U.alpha.value = 1;
    return {
      bild: (t, P) => {
        if (K.aus || !P || P.length < 2) return;
        const jung = P.filter(p => t - p.t < leben * 0.45);
        if (jung.length < 2) { s.U.alpha.value *= 0.85; return; }
        const n = Math.min(12, jung.length), pts = [];
        for (let i = 0; i < n; i++) { const p = jung[Math.round(i * (jung.length - 1) / (n - 1))]; pts.push(p.f.clone().lerp(p.s, 0.82)); }
        s.form(pts, u => 0.085 * Math.sin(Math.PI * (0.12 + 0.8 * u)) * (0.9 + 0.1 * Math.sin(u * 17 - t * 20)));
        K.pts = pts;
        const q = pts[pts.length - 1], dt = K.tl == null ? 0 : t - K.tl; K.tl = t;
        if (K.q && dt > 0 && !this.gefroren) {
          const v = q.clone().sub(K.q).divideScalar(dt);
          for (let i = this.anzahl(K, 'tr', 70, dt); i > 0; i--) this.tropfen.setzen({ p: q.clone().lerp(K.q, zuf()), v: v.clone().multiplyScalar(zw(0.15, 0.45)).add(v3(zw(-0.5, 0.5), zw(0, 1), zw(-0.5, 0.5))), leben: zw(0.5, 1), farbe: zuf() < 0.3 ? E.ausbruchFunken : E.funken, breite: zw(0.012, 0.024), schwer: 1.8 });
        }
        K.q = q.clone();
      },
      weg: () => {
        if (K.aus) return; K.aus = true;
        if (K.pts && !this.gefroren) this._blutAbriss(s, K.pts, { r: 0.085 }); else this.wasser.gib(s);
      },
    };
  },

  // Ausbluten: n Stapel (1…5). Tropfen aus der Wunde, mehr je Stapel; ab 3 rinnt ein dünner Faden am Körper herab
  blutung(p, n = 1, { boden = null } = {}) {
    if (this.gefroren) return;
    const by = boden ?? this._bodenY(p.x, p.z, p.y - 1.2);
    this._tropfenRegen(p, 6 + n * 5, { richtung: v3(0, -0.3, 0), buendel: 0.2, v0: 0.6, v1: 2.2 + n * 0.4, l0: 0.5, l1: 1.0, schwer: 1.8, boden: by });
    this._wKlumpen(p, 1 + n, { richtung: v3(0, 0.2, 0), buendel: 0.3, v0: 0.5, v1: 1.6, boden: by });
    if (n >= 3) {
      const q = p.clone().add(v3(zw(-0.12, 0.12), zw(-0.1, 0.15), zw(-0.12, 0.12)));
      this._blutStrang(q, q.clone().add(v3(zw(-0.05, 0.05), -0.55 - n * 0.06, zw(-0.05, 0.05))), { r: 0.012 + n * 0.002, flug: 0.45, lang: 0.6, bogen: 0 });
    }
    if (n >= 2) this._pfuetze(v3(p.x, by, p.z), 0.2 + n * 0.07, 9);
  },

  // Fontäne bei vollem Stapel: Strahl schießt aus dem Körper hoch, fällt als Regen, Lache darunter, kurzer Platsch
  blutFontaene(p, { boden = null } = {}) {
    if (this.gefroren) return;
    const by = boden ?? this._bodenY(p.x, p.z, p.y - 1.2), b = v3(p.x, by, p.z);
    this._fontaene(p.clone().setY(p.y - 0.25), 1.9, 0.07, 0.85);
    this._krone(p.clone().setY(p.y + 0.2), 0.25, 1.2, { n: 60, schaum: 3, blatt: false, g: 0.5 });
    this._wKlumpen(p, 14, { richtung: v3(0, 1, 0), buendel: 0.55, v0: 2.5, v1: 5.5, boden: by });
    this._pfuetze(b, 0.85, 12); this._lanzenkranz(b, this._mz(3, 3), { ring: 0.3, neig: 0.35, L: 1.7, r: 0.08 });
    this.blitzLicht(p.clone().add(v3(0, 0.6, 0)), this.element.lichtHell, 5, 10, 3.5);
    this.ton('platsch', { gain: 0.42 }, p); this.ton('blubb', { gain: 0.25 }, p);
  },

  // Lebensraub: dünner Faden vom Ziel zur Brust des Helden (zu = { folgen }); höchstens alle 0,22 s einer
  // immer: ohne Drossel (Aderlass: ein Faden je Ziel gleichzeitig)
  blutFaden(von, zu, { dick = 1, immer = false } = {}) {
    if (this.gefroren || (!immer && this.uhr - this._raubZeit < 0.22)) return;
    if (!immer) this._raubZeit = this.uhr;
    this._blutStrang(von, zu, { r: 0.018 * dick, flug: 0.32, lang: 0.55, bogen: 0.35, welt: false });
  },

  // Blutlache (Blutball): liegt so lange wie ihre Wirkung, dunkel und glänzend, ein kleiner Spritzer beim Entstehen
  blutLache(p, r = 1.5, dauer = 4) {
    if (this.gefroren) return;
    this._pfuetze(p, r, dauer + 1.5);
    this._krone(p, Math.min(0.6, r * 0.4), 0.5, { n: 40 });
  },

  // Ulti Blutmond: m Fuß des Helden, ziele: Rumpf-Punkte der Blutenden, zu: { folgen } Brust des Helden. Held-Zeit für Mond und
  // Fäden (laufen auch im Einfrieren), Platzen in Welt-Zeit
  blutmond(m, ziele = [], zu = null) {
    const E = this.element, M = this.blutMond, K = E.paletteMarke, U = M.U;
    U.p0.value.set(K[0]); U.p1.value.set(K[1]); U.p2.value.set(K[2]);
    // Mond geht weit hinter den Bäumen auf (90 m, aus der Schulterkamera ~14° über dem Horizont), Licht vorn bei den Zielen, nie am Helden
    const himmel = m.clone().add(v3(0, 27, 0)), vorn = m.clone().add(v3(0, 5, 0)), L = this.licht(E.lichtHell, 30);
    M.mesh.visible = true; M.mesh.scale.setScalar(62 * this._ms(0.3));
    if (!this.datei('blut_ulti', { p: m })) { this.ton('woge', { dauer: 1.2, gain: 0.35 }, m); this.ton('druck', {}, m); }
    this._blutadern(m, 7.5, { dauer: 5, glut: 0.22, tempo: 1.7, puls: 1.3 }); this._lanzenkranz(m, this._mz(12, 5), { ring: 1.8, neig: 0.55, L: 2.6, r: 0.12, halten: 0.9, held: true, sicht: true });   // Kranz aus Lanzen um den Helden
    this.lauf((e, dt) => {
      const t = e.t, k = glatt(t / 0.35) * (1 - glatt((t - 1.9) / 0.5));
      if (this.kam) { const r = this.kam.position.clone().sub(m).setY(0); if (r.lengthSq() > 1e-4) r.normalize(); M.mesh.position.copy(himmel).addScaledVector(r, -90); vorn.copy(m).addScaledVector(r, -7).setY(m.y + 5); }
      U.deck.value = k; U.zeit.value += dt;
      L.setzen(vorn, 34 * k * this.nachtF());
      // Der Mond zieht das Blut aus dem Boden: roter Dunst kriecht hervor, Tropfen steigen langsam auf statt zu fallen
      if (dt > 0 && t < 1.5) {
        const um = (a, b) => { const w = zuf() * 6.28, r = zw(a, b), x = m.x + Math.cos(w) * r, z = m.z + Math.sin(w) * r; return v3(x, this._bodenY(x, z, m.y + 1), z); };
        for (let i = this.anzahl(e, 'tr', 190, dt); i > 0; i--) { const q = um(1.4, 9), dick = zuf() < 0.35; this.tropfen.setzen({ p: q.clone().setY(q.y + 0.03), v: v3(zw(-0.12, 0.12), zw(0.6, 1.8), zw(-0.12, 0.12)), leben: zw(1, 1.9), farbe: E.ausbruchFunken, breite: dick ? zw(0.035, 0.06) : zw(0.014, 0.026), schwer: -0.18, luft: 0.4, streck: dick ? 0.05 : 0.14 }); }
        for (let i = this.anzahl(e, 'du', 30, dt); i > 0; i--) { const q = um(2.5, 12); this.ballen.setzen({ p: q.clone().setY(q.y + zw(-0.1, 0.15)), v: v3(zw(-0.5, 0.5), 0, zw(-0.5, 0.5)), leben: zw(1.4, 2.2), groesse: [zw(0.8, 1.1), zw(1.5, 2.3)], deck: 0.3, farbe: DUNST, glut: 0.5, glutAb: 0.4, auftrieb: 0, luft: 0.8, ein: 0.5, boden: q.y, gas: 1 }); }
      }
      if (t > 2.4) { M.mesh.visible = false; U.deck.value = 0; L.aus(); return false; }
    });
    ziele.forEach((p, i) => this.bei(0.12 + i * 0.05, () => {
      this.blutFontaene(p.clone());
      if (i < 5) this._lanzenkranz(v3(p.x, this._bodenY(p.x, p.z, p.y), p.z), this._mz(3, 2), { ring: 1.0, innen: true, neig: 0.36, L: 3.4, r: 0.15, halten: 0.9, warte: 0.03 });   // aufgespießt
      if (zu) this._blutStrang(p.clone(), zu, { r: 0.045, flug: 0.45, lang: 0.8, bogen: 0.8, welt: false });
    }));
  },

  // Magier Q (Kette): Fäden springen von Punkt zu Punkt, an jedem ein Spritzer
  _blutKette(punkte, { ziele = [] } = {}) {
    const h = { weg: false, u: 0 };
    for (let i = 1; i < punkte.length; i++) this.bei((i - 1) * 0.08, () => {
      const a = punkte[i - 1].clone(), b = punkte[i].clone();
      this._blutStrang(a, b, { r: i === 1 ? 0.05 : 0.04, flug: 0.12, lang: 0.9, bogen: 0.3, an: (p, d) => { this._wasserSchlag(p, d, 0.7); this._lanzenkranz(v3(p.x, this._bodenY(p.x, p.z, p.y), p.z), this._mz(4, 2), { ring: 0.75, innen: true, neig: 0.42, L: 2.1, r: 0.085, halten: 0.35 }); } });   // aufgespießt
    });
    if (!this.datei('blut_kette', { p: punkte[0] }) && !ziele.length) this.ton('platsch', { gain: 0.2 }, punkte[0]);
    this.bei(0.6, () => { h.u = 1; });
    return h;
  },

  // Magier E (Ring): Ringwelle aus Blut läuft bis radius, Spritzkrone in der Mitte, Lache
  _blutRing(mitte, { radius = 6 } = {}) {
    const m = mitte.clone();
    this._krone(m, 1.3, 1.2, { n: 110, schaum: 4, g: 0.8, dauer: 0.5, um: 0.9 });
    this._ringWelle(m, 0.9, radius, 0.62, 0.7, { kante: 0.12 });   // ab 0,9 m: die Welle läuft nicht durch den Helden
    this._pfuetze(m, Math.min(1.5, radius * 0.25), 12);
    this._lanzenkranz(m, this._mz(13, 3), { ring: radius * 0.42, neig: 0.75, L: 2.3, r: 0.12, warte: 0.12, sicht: true });
    if (this.macht > 0.3) this._lanzenkranz(m, this._mz(0, 14), { ring: radius * 0.72, neig: 0.9, L: 1.8, r: 0.1, warte: 0.24, sicht: true });   // hohe Stufe: ein zweiter Kranz weiter außen this._blutadern(m, radius * 0.95, { dauer: 6 });
    this.wackeln(4, m); if (!this.datei('blut_ring', { p: m })) { this.ton('platsch', { gross: 1, gain: 0.5 }, m); this.ton('woge', { dauer: 0.7, gain: 0.3 }, m); }
  },
};
