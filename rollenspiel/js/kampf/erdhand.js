// Grabeserde: Hände aus Fels. Eine Riesenhand bricht bei der Ulti hinter den Zielen aus dem Boden und schlägt auf sie nieder, kleine Krallenhände
// greifen aus Einschlag, Spitzenreihe und Gruben. Körper: Pool erd.hand (erde.js, Formen Glied, Kralle, Handteller, Unterarm), hier Gelenke und Bewegung.
// Nicht gespiegelt: nur von den Zaubern in erdbild.js gerufen, die selbst gespiegelt werden.
// Einbau (zauberbild.js): Object.assign(Zauberbild.prototype, …, ERDBILD, ERDHAND)
import * as T from 'drei';
import { zuf, zw } from './teilchen.js?v=n0.129';

const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x, 0, 1); return x * x * (3 - 2 * x); };
const aus = x => 1 - Math.pow(1 - klemm(x, 0, 1), 3);
const m = (a, b, u) => a + (b - a) * u;
const GLIED = 0, KRALLE = 1, TELLER = 2, ARM = 3;
// Maße in Handlängen: Unterarm, Handteller; je Finger Länge und Anteile der Glieder, Dicke
const ARML = 1.1, TELL = 0.93, FINGER = [1.18, 1.43, 1.34, 1.03], TEILE = [[0.36, 0.46], [0.27, 0.4], [0.42, 0.4]], TEILE_KLEIN = [[0.5, 0.46], [0.52, 0.46]], DAUMEN = [[0.46, 0.5], [0.62, 0.46]];
const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1);

// Eine Hand: Handgelenk über dem Arm, Finger beugen sich zur Innenseite (+Z der Hand). klein: zwei statt drei Glieder je Finger, ohne Unterarm-Netz
export class Steinhand {
  constructor(pool, { klein = false, leucht = 0 } = {}) {
    this.pool = pool; this.klein = klein; this.teile = []; this.los = false;
    const neu = form => { const s = pool.setzen({ p: v3(0, -60, 0), q: new T.Quaternion(), groesse: [1, 1, 1], halt: true, leben: 999, form, leucht, sinken: 0.01 }); this.teile.push(s); return s; };
    this.arm = neu(ARM); this.teller = neu(TELLER); const n = klein ? 2 : 3;
    this.finger = FINGER.map(() => Array.from({ length: n }, (_, j) => neu(j === n - 1 ? KRALLE : GLIED))); this.daumen = DAUMEN.map((_, j) => neu(j ? KRALLE : GLIED));
    this.w = FINGER.map(() => zw(-0.12, 0.12)); this.k = Array.from({ length: 5 }, () => v3());
  }
  // p Fuß, az Richtung der Innenseite, neig Neigung zur Innenseite, g Größe (m je Handlänge), hebe -1..0 (ganz im Boden .. draußen),
  // faust 0..1 (offen .. geballt), hand Beugung im Handgelenk, dreh Drehung um die eigene Achse, leucht Glut in den Rissen
  stelle(p, { az = 0, neig = 0, g = 1, hebe = 0, faust = 0, hand = 0, dreh = 0, leucht = null } = {}) {
    if (this.los) return;
    const q0 = new T.Quaternion().setFromAxisAngle(Y, az).multiply(new T.Quaternion().setFromAxisAngle(X, neig)).multiply(new T.Quaternion().setFromAxisAngle(Y, dreh)), d = new T.Quaternion();
    const setze = (s, o, q, x, y, z) => { s.p.copy(o); s.q.copy(q); s.g.set(x * g, y * g, z * g); if (leucht !== null) s.leucht = leucht; };
    const o = p.clone().addScaledVector(v3(0, 1, 0).applyQuaternion(q0), hebe * g * (ARML + TELL + 1.3)), hoch = v3(), ort = v3();
    setze(this.arm, o, q0, 0.75, ARML * 1.05, 0.55); o.addScaledVector(hoch.copy(Y).applyQuaternion(q0), ARML * g);
    const qh = q0.clone().multiply(d.setFromAxisAngle(X, hand)); setze(this.teller, o, qh, 1.05, 1, 0.75);
    const glieder = (liste, mass, q, l0, beuge) => liste.forEach((s, j) => { if (j) q.multiply(d.setFromAxisAngle(X, beuge[j])); const l = mass[j][0] * l0, r = mass[j][1]; setze(s, ort, q, r, l * 1.12, r); ort.addScaledVector(hoch.copy(Y).applyQuaternion(q), l * g); });
    this.finger.forEach((F, i) => {
      const x = i - 1.5, f = klemm(faust + this.w[i] * (1 - Math.abs(faust * 2 - 1)), 0, 1);
      ort.set(x * 0.26, TELL - 0.05 * Math.abs(i - 1.3), 0).multiplyScalar(g).applyQuaternion(qh).add(o);
      const q = qh.clone().multiply(d.setFromAxisAngle(Z, -x * m(0.17, 0.03, f))).multiply(d.setFromAxisAngle(X, m(-0.14, 1.35, f)));
      glieder(F, this.klein ? TEILE_KLEIN : TEILE, q, FINGER[i], [0, m(0.22, 1.55, f), m(0.2, 1.0, f)]); this.k[i].copy(ort);
    });
    ort.set(-0.42, 0.28, 0.05).multiplyScalar(g).applyQuaternion(qh).add(o);
    const q = qh.clone().multiply(d.setFromAxisAngle(Z, m(0.85, 0.35, faust))).multiply(d.setFromAxisAngle(Y, m(0.5, 1.2, faust))).multiply(d.setFromAxisAngle(X, m(0.05, 0.7, faust)));
    glieder(this.daumen, DAUMEN, q, 1, [0, m(0.25, 0.9, faust)]); this.k[4].copy(ort); this.mitte = o.clone().addScaledVector(hoch.copy(Y).applyQuaternion(qh), TELL * 0.6 * g); this.g = g;
  }
  // zerspringt: die Teile fliegen als Steine auseinander, prallen ab, sinken ein
  springen(kraft, boden) {
    if (this.los) return; this.los = true;
    for (const s of this.teile) {
      const c = s.p.clone().addScaledVector(v3(0, 1, 0).applyQuaternion(s.q), s.g.y * 0.5), d = c.clone().sub(this.mitte); d.y = Math.abs(d.y) * 0.4; if (d.lengthSq() < 1e-4) d.set(zw(-1, 1), 1, zw(-1, 1)); d.normalize();
      s.halt = false; s.t = 0; s.leben = zw(2.2, 3.4); s.sinken = 0.9; s.boden = boden; s.rad = Math.min(s.g.x, s.g.z) * 0.5; s.prall = 0.25; s.reib = 3; s.kuehl = 0.7;
      s.v.copy(d).multiplyScalar(kraft * zw(0.6, 1.2)).add(v3(0, kraft * zw(0.6, 1.3), 0)); s.w.set(zw(-6, 6), zw(-6, 6), zw(-6, 6));
    }
  }
  weg() { if (this.los) return; this.los = true; for (const s of this.teile) s.t = s.leben; }
}

export const ERDHAND = {
  // Kleine Krallenhand schnellt aus dem Boden, greift zu und zieht sich zurück. Welt-Zeit (held: true läuft im Einfrieren), nackt: ohne eigenen Riss und Dreck. Gibt h { weg, u } zurück
  _krallenhand(p, az, { g = 0.42, auf = 0.16, griff = 0.22, halten = 0.7, ende = 0.5, warte = 0, neig = 0.35, tief = 0.3, faust = 0.62, held = false, leucht = 1.4, leise = false, nackt = false } = {}) {
    const b = this._erdBoden(p), h = { weg: false, u: 0 }; let H = null, t = -warte; const V = this.erd.hand; if (V.liste.length + 11 > V.n) { h.u = 1; return h; }
    this.lauf((e, dt) => {
      t += dt; if (t < 0) return;
      if (!H) {
        H = new Steinhand(this.erd.hand, { klein: true, leucht });
        if (!nackt) (held ? this.erd.risseH : this.erd.risse).setzen({ p: b, radius: g * 2.6, dauer: auf + griff + halten + ende + 3, auf: 0.08, flaeche: 0.8, glut: 1.2, kuehl: 0.8 });
        if (!nackt) this._stoss(b, g * 3.2, { held, staub: 0.7 }); this._krumenRegen(b.clone().setY(b.y + 0.1), 10, { f: held ? this.erd.krumenH : undefined, richtung: Y, buendel: 0.5, v0: 2, v1: 5, boden: b.y });
        if (!leise) this.ton('bersten', { gain: 0.18 }, b);
      }
      const an = auf + griff + halten; if (h.weg && t < an) t = an;
      const u = aus(t / auf), z = klemm((t - an) / ende, 0, 1), zu = glatt((t - auf * 0.7) / griff), ruck = Math.sin(t * 23) * 0.04 * (1 - z);
      H.stelle(b, { az, g, hebe: -1 + (1 - tief) * u - (1 - tief) * z * z, neig: m(-0.25, neig, zu) + ruck, hand: m(-0.35, 0.5, zu), faust: m(0.05, faust, zu) + 0.25 * glatt(z * 2), leucht: leucht * (1 - z) });
      if (z >= 1) { H.weg(); h.u = 1; return false; }
    }, !held);
    return h;
  },
  // n Hände im Kreis um mi: greifen nach außen (oder innen)
  _krallenkreis(mi, n, { ring = 0.8, innen = false, g = 0.42, ...o } = {}) {
    const w0 = zuf() * 6.28;
    return Array.from({ length: n }, (_, i) => { const w = w0 + (i + zw(-0.2, 0.2)) / n * 6.283; return this._krallenhand(v3(mi.x + Math.sin(w) * ring, mi.y, mi.z + Math.cos(w) * ring), innen ? w + Math.PI : w, { g: g * zw(0.8, 1.15), leise: i > 1, ...o, warte: (o.warte ?? 0) + zw(0, 0.12) }); });
  },
  // Riesenhand der Ulti. Held-Zeit: wühlt sich hinter M aus dem Boden und spreizt die Krallen über den Zielen; los(): schlägt in schlag s nieder (Welt-Zeit),
  // krallt sich halten s fest, zerspringt. F = Fuß des Helden (die Hand steht ihm gegenüber und fällt auf ihn zu)
  _riesenhand(F, M, dauer, { schlag = 0.25, halten = 2 } = {}) {
    const zu = v3(F.x - M.x, 0, F.z - M.z), dist = zu.length(); if (dist < 0.1) zu.set(0, 0, 1); zu.normalize();
    const g = klemm(dist * 0.3, 1.5, 4) * this._ms(0.4), az = Math.atan2(zu.x, zu.z), p = this._erdBoden(M.clone().addScaledVector(zu, -g * 1.75).setY(M.y + 1)), A = this.erd, E = this.element, h = { weg: false, los: null, g, p };
    const H = new Steinhand(A.hand, { leucht: 1.6 }), GRUND = -0.13, S0 = { neig: -0.12, hand: -0.35, faust: 0.06 };
    this.bei(dauer * 0.06, () => {
      if (h.weg) return;
      A.risseH.setzen({ p, radius: g * 2.4, dauer: dauer + halten + 6, auf: dauer * 0.5, flaeche: 0.9, glut: 1.8, kuehl: 3 }); this.ton('bersten', { gain: 0.5 }, p); this.ton('grollen', { dauer: dauer + 0.4, gain: 0.35 }, p);
      for (let i = 0; i < 5; i++) { const w = i * 1.257 + zw(-0.3, 0.3); this.bei(i * 0.07, () => this._stoss(p.clone().add(v3(Math.sin(w) * g * 0.7, 0, Math.cos(w) * g * 0.7)), g * zw(0.9, 1.4), { held: true, staub: 0.8 })); }
    });
    let t2 = -1, krach = false;
    this.lauf((e, dt) => {
      if (h.weg) { H.weg(); return false; }
      const u = klemm((e.t - dauer * 0.05) / (dauer * 0.62), 0, 1), raus = 0.55 * aus(u * 1.6) + 0.45 * glatt((u - 0.35) / 0.65), zitt = Math.sin(e.t * 31) * 0.012 + Math.sin(e.t * 47) * 0.008;
      if (!h.los) {
        // erst nur die Krallen, dann stemmt sie sich hoch, die Finger gehen auf
        const o = glatt((u - 0.3) / 0.7), a = Math.sin(e.t * 2.2) * 0.05;
        H.stelle(p, { az, g, hebe: m(-1, GRUND, raus), neig: m(0.12, S0.neig, o) + zitt * (1 - o), hand: m(0.3, S0.hand, o) + a, faust: m(0.62, S0.faust, o) - a, leucht: m(0.8, 1.7, o) });
        if (dt > 0 && raus < 0.98) for (let i = this.anzahl(e, 'k', 90, dt); i > 0; i--) { const k = H.k[Math.floor(zuf() * 5)]; A.krumenH.setzen({ p: k.clone().add(v3(zw(-0.3, 0.3), 0, zw(-0.3, 0.3))), v: v3(zw(-0.5, 0.5), zw(-0.5, 0.6), zw(-0.5, 0.5)), leben: zw(0.6, 1.1), farbe: zuf() < 0.4 ? E.glut : E.funken, breite: zw(0.012, 0.028), schwer: 1.4, luft: 0.4, streck: 0.02, boden: p.y }); }
        return;
      }
      return false;
    });
    h.schlagen = () => {
      if (h.weg || h.los) return; h.los = true; const pose = { neig: 0, hand: 0, faust: 0 };
      this.lauf(e => {
        if (h.weg) { H.weg(); return false; }
        t2 = e.t; const s = klemm(t2 / schlag, 0, 1), k = s * s * s, x = t2 - schlag;
        const krall = aus(x / 0.3), beb = x > 0 ? Math.sin(x * 38) * 0.02 * Math.exp(-x * 1.2) + Math.sin(x * 9) * 0.012 : 0;
        pose.neig = m(S0.neig - 0.1 * Math.sin(Math.min(1, s * 1.4) * Math.PI), 1.08, k) + 0.16 * glatt(x / halten) + beb * 0.4; pose.hand = m(S0.hand, 0.3, k); pose.faust = m(S0.faust, 0.3, k) + 0.16 * krall + 0.14 * glatt(x / halten) + beb;
        H.stelle(p, { az, g, hebe: m(GRUND, GRUND * 0.9, k), ...pose, leucht: x < 0 ? 1.7 : 1.1 + 0.9 * Math.exp(-x * 1.6) + 0.15 * Math.sin(x * 7) });
        if (s >= 1 && !krach) {
          krach = true; const c = this._erdBoden(H.mitte); h.mitte = c;
          A.risse.setzen({ p: c, radius: g * 2.7, dauer: halten + 7, auf: 0.1, flaeche: 0.9, glut: 2.2, kuehl: 1.5 }); this.wackeln(22, c); this.nachbild?.stoss(0.5);
          for (let i = 0; i < 7; i++) { const w = i * 0.898 + zw(-0.2, 0.2), d = v3(Math.sin(w), 0, Math.cos(w)); this._stoss(this._erdBoden(c.clone().addScaledVector(d, g * zw(0.9, 1.3)).setY(c.y + 1)), g * zw(0.8, 1.25), { achse: d.clone().multiplyScalar(0.7).setY(1).normalize(), staub: 0.85 }); }
          for (const q of H.k) { const b = this._erdBoden(q); this._splitterRegen(b.clone().setY(b.y + 0.2), 6, { v0: 3, v1: 8, g: 1.6, boden: b.y }); this._krumenRegen(b.clone().setY(b.y + 0.1), 14, { richtung: Y, buendel: 0.3, v0: 3, v1: 8, boden: b.y }); }
          this.ton('fels', { gross: 1, gain: 0.9 }, c); this.ton('druck', {}, c);
        }
        if (x >= halten) {
          H.springen(g * 2.4, p.y); const c = h.mitte ?? p; this.wackeln(10, c); this.ton('bersten', { gain: 0.6 }, c);
          for (let i = 0; i < 5; i++) this._stoss(this._erdBoden(H.k[i]), g * zw(0.7, 1.1), { staub: 0.9 });
          return false;
        }
      }, true);
    };
    return h;
  },
};
