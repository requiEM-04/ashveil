// Nahkampf-Einschläge (Effekte-Paket 08.12., Wunsch: Boden-Effekte schwebten bei Sprung und Luft-Treffern in der Luft
// und sahen zu skizzenhaft aus). Wird in Zauberbild eingehängt (siehe EINBAU.md, Teil „Nahkampf-Treffer“):
//   import { NAHKAMPF } from './nahkampf.js?v=n0.132';  Object.assign(Zauberbild.prototype, NAHKAMPF);
//   im Konstruktor vor dem Vorab-Bauen: this._nahPools(szene);   in bild(dt): this._nahSchritt(welt, kam);
// Öffentlich (in spiegel.js ZAUBERBILD eintragen): bodenSchlag, luftSchlag, trefferStoff. Sie rufen keine anderen
// öffentlichen Methoden auf, nur Werkzeuge (funkenRegen, rauchWolke, staubRing, blitzLicht, ton, wackeln) und _Helfer.
// Regeln: Bodenbild nur auf echtem Boden (Strahl nach unten). In der Luft: Luftstoß an der Waffe, kein Bodenbild.
// Statt flacher Farb-Plättchen (effekte.splitter): echte Steinsplitter, Risse im Boden, Krumen, Staub in Bodenfarbe.
import * as T from 'drei';
import { Funken, zuf, zw } from './teilchen.js?v=n0.132';
import { Fels, Risse, erdeFarben } from './erde.js?v=n0.132';
import { UMGEBUNG } from './feuer.js?v=n0.132';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
// Stein und Boden für Elemente ohne eigene Erde (Grabeserde setzt ihre eigenen Farben über erdeFarben, erdbild._erdElement)
export const ERDE_GRUND = { stein: '#4a4640', steinDunkel: '#1e1c1a', erde: '#2e2822', krume: '#6a625a', spalt: '#060505', nass: 0.2 };
const ERD_KRUMEN = [[0.11, 0.08, 0.055], [0.2, 0.15, 0.1]];
const STROH = [[0.62, 0.5, 0.26], [0.5, 0.38, 0.2]];
const tagAnteil = () => klemm((UMGEBUNG.value - 0.3) / 0.7, 0, 1);
const bodenStaub = () => { const u = tagAnteil(); return [0.05 + 0.08 * u, 0.042 + 0.05 * u, 0.034 + 0.026 * u]; };   // erdbraun, nie grau
const leinen = () => { const u = tagAnteil(); return [0.07 + 0.13 * u, 0.06 + 0.1 * u, 0.045 + 0.06 * u]; };

export const NAHKAMPF = {
  // ---------- Pools (im Konstruktor, damit die Shader beim Laden gebaut werden) ----------
  _nahPools(szene) {
    const n = this.Q?.anzahl ?? 1;
    this.krumenHell = T.TSL.uniform(0.1); this.faserHell = T.TSL.uniform(0.3);
    this.nah = {
      risse: new Risse(szene, 8),
      splitter: new Fels(szene, 'splitter', Math.round(220 * Math.max(0.5, n)), { schatten: false, erde: 0.3 }),
      brocken: new Fels(szene, 'brocken', 16),
      krumen: new Funken(szene, Math.round(500 * Math.max(0.5, n)), { deck: T.TSL.uniform(1), hell: this.krumenHell }),
      fasern: new Funken(szene, 240, { deck: T.TSL.uniform(1), hell: this.faserHell }),
    };
    erdeFarben(ERDE_GRUND);
    const N = this.nah, tief = v3(0, -480, 0);
    N.splitter.vorwaermen(); N.brocken.vorwaermen();
    N.risse.setzen({ p: tief, dauer: 0.01 }); N.risse.schritt(0.001);
    for (const F of [N.krumen, N.fasern]) F.setzen({ p: tief, v: v3(), leben: 0.01 });
  },
  // je Bild, Welt-Zeit (steht im Einfrieren still wie die anderen Welt-Teilchen)
  _nahSchritt(welt, kam) {
    const N = this.nah; if (!N) return;
    this.krumenHell.value = 0.05 + 0.08 * UMGEBUNG.value; this.faserHell.value = 0.1 + 0.45 * UMGEBUNG.value;
    N.splitter.schritt(welt); N.brocken.schritt(welt); N.risse.schritt(welt);
    N.krumen.schritt(welt, kam); N.fasern.schritt(welt, kam);
  },
  _krumen(p, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(o.unten ?? -0.1, 1), zw(-1, 1)).normalize();
      if (o.richtung) d.lerp(o.richtung, o.buendel ?? 0.5).normalize();
      this.nah.krumen.setzen({ p: p.clone().addScaledVector(d, 0.08), v: d.multiplyScalar(zw(o.v0 ?? 2, o.v1 ?? 6)), leben: zw(0.6, o.l1 ?? 1.3), farbe: ERD_KRUMEN[zuf() < 0.3 ? 1 : 0], breite: zw(0.008, o.breite ?? 0.02), schwer: 1.6, luft: 0.5, streck: 0.02, boden: o.boden });
    }
  },
  _splitter(p, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const d = v3(zw(-1, 1), zw(0.1, 1), zw(-1, 1)).normalize();
      if (o.richtung) d.lerp(o.richtung, o.buendel ?? 0.5).normalize();
      this.nah.splitter.setzen({ p: p.clone().addScaledVector(d, 0.05), v: d.multiplyScalar(zw(o.v0 ?? 2, o.v1 ?? 6)), groesse: zw(0.025, 0.07) * (o.g ?? 1), leben: zw(1.4, 2.6), sinken: 0.5, prall: 0.3, w: v3(zw(-12, 12), zw(-12, 12), zw(-12, 12)), boden: o.boden ?? p.y - 0.1 });
    }
  },

  // ---------- öffentlich (gespiegelt) ----------
  // Schlag auf den Boden. b = Bodenpunkt (aus waffen.boden), st ~0,6 … 1,6, r = Wirkradius in m
  // licht: Anteil des Blitzlichts (0 bei Schlägen direkt am Helden: das Licht färbte Held und Boden rot)
  bodenSchlag(b, { st = 1, r = 2, licht = 1 } = {}) {
    const E = this.element, N = this.nah, m = b.clone();
    N.risse.setzen({ p: m, radius: 0.8 + r * 0.7, dauer: 7, auf: 0.1, flaeche: 0.65 });
    this.erd?.stoss.setzen({ p: m, groesse: 0.8 + 0.75 * st, breit: 1.25, dauer: 0.62 + 0.14 * st, staub: 0.8 });
    this._splitter(m.clone().setY(m.y + 0.12), Math.round(8 + 8 * st), { v0: 2, v1: 4 + 3 * st, g: 0.85, boden: m.y });
    if (st >= 1) for (let i = 0; i < 2; i++) N.brocken.setzen({ p: m.clone().add(v3(zw(-0.3, 0.3), 0.15, zw(-0.3, 0.3))), v: v3(zw(-2, 2), zw(2.5, 4), zw(-2, 2)), groesse: zw(0.06, 0.1), leben: zw(2.5, 3.5), sinken: 0.6, prall: 0.3, boden: m.y });
    this._krumen(m.clone().setY(m.y + 0.08), Math.round(40 * st), { richtung: v3(0, 1, 0), buendel: 0.3, v0: 2, v1: 4 + 3 * st, boden: m.y });
    this.staubRing(m, Math.round(12 + 6 * st), 2.4 + r * 0.9, { g: 0.55 + 0.25 * st, r0: 0.25, farbe: bodenStaub(), deck: 0.5, luft: 3.6 });
    for (let i = 0; i < 2; i++) this.ballen.setzen({ p: m.clone().add(v3(zw(-0.3, 0.3), 0.2, zw(-0.3, 0.3))), v: v3(zw(-0.3, 0.3), zw(0.5, 1.0), zw(-0.3, 0.3)), leben: zw(1.4, 2.2), groesse: [0.3, zw(0.9, 1.3)], deck: 0.42, farbe: bodenStaub(), auftrieb: 0.1, luft: 2.4, warte: 0.05, boden: m.y });
    // Element klein: Feuer = Glutfunken springen aus den Rissen, ein paar Rußfetzen (kein Leuchtring); Blitz = Figur und Bögen
    if (E.art === 'blitz') { this._figur(m, r * 0.7, { glut: 1.4, glutDauer: 0.8 }); this._bodenBoegen(m, 5, r * 0.5, r, { breite: 0.5, leben: 0.25 }); this.ton('blitz', { saat: 4 }, m); }
    else if (E.art === 'wasser') {
      // Wasser: kleine Ringwelle und Spritzkrone aus dem Schlag, Pfütze (wasserbild.js)
      this._ringWelle(m, 0.3, 1.4 + r * 0.5, 0.2 + 0.25 * st, 0.5, { kante: 0.35 });
      this._krone(m, 0.35, 0.6 + 0.3 * st, { n: Math.round(40 * st), schaum: 3 });
      this._tropfenRegen(m.clone().setY(m.y + 0.1), Math.round(30 * st), { unten: 0.2, v0: 2, v1: 6, l1: 0.8, boden: m.y });
      this._pfuetze(m, 0.6 + r * 0.4, 10);
      this.ton('platsch', { gain: 0.3 * st }, m);
    }
    else if (E.art === 'erde') {
      // Erde: kleine Spitzen brechen im Ring aus dem Schlag, Krumen springen hoch (erdbild.js)
      const n = st >= 1 ? 5 : 3;
      for (let k = 0; k < n; k++) { const w = k / n * 6.283 + zw(-0.3, 0.3), d = v3(Math.sin(w), 0, Math.cos(w)); this._spitzeAus(m.clone().addScaledVector(d, zw(0.6, 0.9) + r * 0.15), { richtung: d, kipp: zw(0.4, 0.6), r: zw(0.12, 0.2) * st, h: zw(0.45, 0.8) * st, an: 0.07, halt: 0.5, ab: 0.4, leise: k > 0, staub: 0, ohneRiss: true, krumen: 6, splitter: 1, laut: 0.25 * st }); }
      this._krumenRegen(m.clone().setY(m.y + 0.1), Math.round(30 * st), { richtung: v3(0, 1, 0), buendel: 0.35, v0: 2, v1: 5 + 2 * st, boden: m.y });
      this._staubWolke(m, 2, { g: 0.7, boden: m.y });
    }
    else if (E.art === 'gift') {
      // Gift: flacher Gasring rollt aus dem Schlag, Tropfen spritzen (gift.js)
      this._gasStoss(m, Math.round(10 + 6 * st), 2 + r, { l0: 1, l1: 1.8, g: 0.6 });
      this.funkenRegen(m.clone().setY(m.y + 0.1), Math.round(24 * st), { unten: 0.2, v0: 2, v1: 6, l1: 0.8, schwer: 1.3, breite: 0.016, glutAnteil: 0.3, boden: m.y });
      this.ton('blubb', { gain: 0.25 * st }, m);
    } else {
      this.funkenRegen(m.clone().setY(m.y + 0.1), Math.round(34 * st), { unten: 0.2, v0: 3, v1: 8, l1: 0.9, schwer: 0.8, breite: 0.022, glutAnteil: 0.5, boden: m.y });
      for (let k = 0; k < 5; k++) this.bei(zw(0.05, 0.4), () => { const w = zuf() * 6.28, rr = zw(0.3, r * 0.6); this.funkenRegen(v3(m.x + Math.cos(w) * rr, m.y + 0.04, m.z + Math.sin(w) * rr), 4, { unten: 0.5, v0: 1, v1: 3, l1: 0.6, breite: 0.016, glutAnteil: 0.8, boden: m.y }); });
      this.rauchWolke(m.clone().setY(m.y + 0.3), 3, { g: 0.6, deck: 0.55, l0: 0.8, l1: 1.3, hoch: 0.5, boden: m.y });
    }
    if (licht > 0) this.blitzLicht(m.clone().setY(m.y + 0.6), E.licht, 6 * st * licht, 6, 5);
    this.nachbild?.stoss(0.15 * st);   // Review 3.3: keine starken Farbsäume bei normalen Treffern
    this.ton('druck', {}, m); this.ton('fels', { gross: st > 1.1 ? 1 : 0, gain: 0.45 * st }, m); this.ton('rumpeln', { dauer: 0.6, gain: 0.35 * st }, m);
  },
  // Schlag in der Luft (Held springt): kein Bodenbild. Druckring quer zur Schlagrichtung, Funken, kurzes Flimmern
  luftSchlag(p, richtung = v3(0, -0.5, 1), st = 1) {
    const E = this.element, d = richtung.clone().normalize(), a = v3(0, 1, 0).cross(d); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize();
    const c = d.clone().cross(a).normalize(), feuer = E.art !== 'blitz', nass = E.art === 'wasser', erd = E.art === 'erde';
    for (let i = 0; i < 22; i++) {
      if (nass) {   // Wasser: Ring aus Tropfen und Klumpen statt Rauch
        const w = (i / 22) * 6.283 + zw(-0.08, 0.08), q = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(c, Math.sin(w));
        for (let j = 0; j < 2; j++) this.tropfen.setzen({ p: p.clone().addScaledVector(q, 0.12), v: q.clone().multiplyScalar(zw(4, 7) * st).addScaledVector(d, 1.5), leben: zw(0.35, 0.6), farbe: zuf() < 0.4 ? E.ausbruchFunken : E.funken, breite: j ? 0.011 : zw(0.02, 0.035), schwer: 1.5, luft: 1.5, streck: 0.04 });
        continue;
      }
      if (erd) {   // Erde: Ring aus Krumen statt Rauch
        const w = (i / 22) * 6.283 + zw(-0.08, 0.08), q = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(c, Math.sin(w));
        for (let j = 0; j < 2; j++) this.erd.krumen.setzen({ p: p.clone().addScaledVector(q, 0.12), v: q.clone().multiplyScalar(zw(4, 7) * st).addScaledVector(d, 1.5), leben: zw(0.35, 0.6), farbe: zuf() < 0.3 ? E.glut : E.funken, breite: zw(0.012, 0.022), schwer: 1.4, luft: 1.2, streck: 0.025 });
        continue;
      }
      const w = (i / 22) * 6.283 + zw(-0.08, 0.08), q = a.clone().multiplyScalar(Math.cos(w)).addScaledVector(c, Math.sin(w));
      this.ballen.setzen({ p: p.clone().addScaledVector(q, 0.12), v: q.multiplyScalar(zw(6, 8.5) * st).addScaledVector(d, 1.5), leben: zw(0.22, 0.36), groesse: [0.05, zw(0.16, 0.26) * st], deck: 0.55, farbe: feuer ? E.rauchT : bodenStaub(), glut: feuer ? 0.35 : 0, glutAb: 6, luft: 7, auftrieb: 0, ein: 0.01 });
    }
    if (E.art === 'blitz') for (let i = 0; i < 3; i++) this._bogen(p.clone(), p.clone().add(v3(zw(-0.8, 0.8), zw(-0.6, 0.6), zw(-0.8, 0.8))), { leben: 0.12, breite: 0.4 });
    else if (nass) this._tropfenRegen(p, Math.round(30 * st), { richtung: d, buendel: 0.3, v0: 3, v1: 8, l0: 0.3, l1: 0.8 });
    else if (erd) this._krumenRegen(p, Math.round(30 * st), { richtung: d, buendel: 0.3, v0: 3, v1: 8, l0: 0.3, l1: 0.8 });
    else this.funkenRegen(p, Math.round(36 * st), { richtung: d, buendel: 0.3, v0: 3, v1: 9, l0: 0.3, l1: 0.9, schwer: E.art === 'gift' ? 1.2 : 0.6, breite: 0.026 });
    if (E.art !== 'gift' && E.art !== 'wasser' && !erd) { this.hitze(3, p, 1.4 * st, 0.8); this.bei(0.25, () => this.hitze(3, p, 0, 0)); }
    this.blitzLicht(p, E.lichtHell, 8 * st, 10, 5);
    this.nachbild?.stoss(0.15 * st);
    this.ton('druck', {}, p); this.ton('wusch', { schwer: 0.8, dauer: 0.3 }, p);
  },
  // Treffer an Stoff (Übungspuppe: Leinenstaub + Strohfasern; Gegner: nur Staub aus der Kleidung). Element nur als Hauch
  trefferStoff(p, richtung = v3(0, 0, 1), st = 1, { puppe = true } = {}) {
    const d = richtung.clone().normalize(), farbe = puppe ? leinen() : leinen().map(x => x * 0.45);   // aus dunkler Kleidung kommt kein heller Leinenstaub (stand am Tag als weißes Wölkchen neben dem Helden). Kein Licht: ein Punktlicht direkt an der Puppe färbt sie orange
    for (let i = 0; i < 4; i++) this.ballen.setzen({ p: p.clone().addScaledVector(d, 0.05), v: d.clone().multiplyScalar(zw(0.4, 1.0)).add(v3(zw(-0.3, 0.3), zw(0, 0.3), zw(-0.3, 0.3))), leben: zw(0.6, 1.0), groesse: [0.12, zw(0.35, 0.5) * st], deck: puppe ? 0.7 : 0.26, farbe, auftrieb: 0.08, luft: 4, ein: 0.01 });
    for (let i = 0; i < Math.round((puppe ? 9 : 4) * st); i++) { const q = d.clone().add(v3(zw(-0.7, 0.7), zw(-0.3, 0.6), zw(-0.7, 0.7))).normalize(); this.ballen.setzen({ p: p.clone(), v: q.multiplyScalar(zw(2, 4.5)), leben: zw(0.9, 1.7), groesse: [0.05, zw(0.3, 0.55)], deck: puppe ? 0.5 : 0.18, farbe, auftrieb: 0.06, luft: 3.6, ein: 0.02 }); }
    if (puppe) for (let i = 0; i < Math.round(26 * st); i++) { const q = d.clone().add(v3(zw(-0.9, 0.9), zw(-0.2, 1.0), zw(-0.9, 0.9))).normalize(); this.nah.fasern.setzen({ p: p.clone().addScaledVector(q, 0.05), v: q.multiplyScalar(zw(1.5, 5.5)), leben: zw(1.0, 2.0), farbe: STROH[zuf() < 0.5 ? 0 : 1], breite: zw(0.012, 0.02), schwer: 0.3, luft: 2.4, streck: zw(0.06, 0.1), boden: p.y - 1.4 }); }
    this.ton('puff', { gain: 0.25, dauer: 0.3 }, p);
  },
};
