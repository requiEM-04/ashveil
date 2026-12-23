// Bewegung des Glockenleibs: Kurven je Zustand (Ausholen, Schlag, Aufprall, Nachfedern), dazu Trägheit beim Wechsel, Federn für
// Tritte und Aufprall, schwingende Arme und Pendel (Leichen, Kern an der Kette). Nur Bild: Zeiten, Schaden und Orte rechnet glockenleib.js.
import * as T from 'drei';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));

// Kanäle: Körper x (seitlich), h (Hüfthöhe), z (vor), n (Nicken, vor +), r (Rollen, + kippt zur Hammerseite), g (Gieren, + Hammerseite vor);
// Hammerarm la (Heben, − = nach vorn), ls (Spreizen, − = nach außen), lu (Ellbogen); Kanonenarm ra, rs (+ = nach außen)
const KANAELE = ['x', 'h', 'z', 'n', 'r', 'g', 'la', 'ls', 'lu', 'ra', 'rs'];
const STAND = { x: 0, h: 3.12, z: 0, n: 0.1, r: 0, g: 0, la: 0, ls: -0.14, lu: -0.3, ra: -0.1, rs: 0.14 };
const RUHE = { ...STAND, h: 2.96, n: 0.22, la: 0.02, lu: -0.22, ra: -0.04, r: 0.03 };
// Schlüssel: [Zeit s, geänderte Kanäle, Weg dorthin]; Weg: 's' weich, 'in' beschleunigt (Schlag, Fall), 'aus' bremst (Rückstoß)
const KURVEN = {
  gehen: [[0, STAND]],
  ruht: [[0, RUHE]],
  // Hammer: schwingt zurück, wuchtet hoch, zieht durch; Aufschlag 1,12 s
  hieb: [[0, STAND], [0.3, { h: 2.88, n: 0.24, g: 0.2, z: 0.12, la: 0.42, ls: -0.2, lu: -0.2, ra: -0.3, rs: 0.24, r: 0.07 }],
    [0.8, { h: 3.42, n: -0.2, g: -0.3, z: -0.22, x: 0.14, la: -2.7, ls: -0.3, lu: -0.75, ra: 0.3, rs: 0.38, r: -0.09 }], [1.0, { h: 3.48, n: -0.26, g: -0.36, z: -0.3, la: -2.95, lu: -0.98 }],
    [1.1, { h: 2.42, n: 0.52, g: 0.26, z: 0.34, x: -0.06, la: -0.92, ls: -0.04, lu: -0.06, ra: 0.3, rs: 0.42, r: 0.1 }, 'in'], [1.19, { h: 2.3, n: 0.57, ra: 0.42 }, 'aus'],
    [1.42, { h: 2.4, n: 0.52, ra: 0, r: 0.07 }], [1.64, { h: 2.38 }], [2.02, { h: 2.98, n: 0.22, g: 0.08, z: 0.1, x: 0, la: -0.45, ls: -0.16, lu: -0.4, ra: 0, rs: 0.18, r: 0 }], [2.4, STAND]],
  // Glockenschlag: stemmt sich hoch und lässt sich fallen; Aufprall 0,95 s, danach dröhnt die Glocke nach
  schlag: [[0, STAND], [0.28, { h: 2.72, n: 0.3, la: 0.25, ra: 0.25, ls: -0.25, rs: 0.25 }], [0.78, { h: 3.6, n: -0.2, la: -0.7, ls: -1.0, lu: -0.55, ra: -0.7, rs: 0.95, z: -0.1 }], [0.85, { h: 3.62, n: -0.22 }],
    [0.95, { h: 2.42, n: 0.3, la: 0.15, ls: -0.22, lu: -0.12, ra: 0.2, rs: 0.22, z: 0.1 }, 'in'], [1.05, { h: 2.22, n: 0.38, la: 0.3, ra: 0.35 }, 'aus'], [1.35, { h: 2.72, n: 0.22, la: 0, ra: 0 }], [1.7, { h: 2.68, n: 0.24 }], [2.4, STAND]],
  // Kanone: stemmt sich ein, zielt, lehnt sich beim Sperren vor; Schuss 2,15 s wirft den ganzen Körper zurück
  schuss: [[0, STAND], [0.45, { h: 2.98, n: 0.08, g: -0.22, z: -0.05, ra: -1.25, rs: 0.18, la: 0.2, ls: -0.28, lu: -0.4 }], [1.7, { h: 2.94, n: 0.1, g: -0.26 }], [2.1, { h: 2.8, n: 0.18, g: -0.32, z: 0.14, la: 0.32 }],
    [2.15, {}], [2.24, { h: 3.02, n: -0.26, g: 0.24, z: -0.6, r: -0.1, ra: -1.45, la: -0.55, lu: -0.65 }, 'aus'], [2.62, { h: 2.8, n: 0.2, g: -0.05, z: -0.22, r: 0.03, ra: -0.9, la: 0.2, lu: -0.3 }], [3.05, { h: 3.08, n: 0.1, g: 0, z: 0, r: 0, ra: -0.3, la: 0 }], [3.4, STAND]],
  // Kanone versagt (nasse Lunte): kein Rückstoß, er senkt sie
  schussNass: [[0, STAND], [0.45, { h: 2.98, n: 0.08, g: -0.22, ra: -1.25, rs: 0.18, la: 0.2, ls: -0.28 }], [2.1, { h: 2.8, n: 0.18, g: -0.32, z: 0.14 }], [2.5, { h: 2.95, n: 0.02, z: 0 }], [3.05, { ra: -0.4, g: 0 }], [3.4, STAND]],
  // Ansturm: duckt sich, lehnt sich zurück, bricht los; Arme schleppen nach
  ansturm: [[0, STAND], [0.3, { h: 2.78, n: 0.3, la: -0.3, ra: -0.3 }], [0.82, { h: 3.2, n: -0.28, z: -0.42, la: 0.5, ls: -0.4, lu: -0.5, ra: 0.5, rs: 0.4 }], [0.92, { h: 3.12, n: -0.3, z: -0.46 }], [1.12, { h: 2.68, n: 0.44, z: 0.2, la: 0.35, ra: 0.35 }, 'in'], [1.6, { h: 2.84, n: 0.52, z: 0.25, la: -0.15, ra: -0.15, lu: -0.45, ls: -0.34, rs: 0.34 }]],
  // Steckt fest: Aufprall, federt zurück, reißt dreimal an sich
  stecken: [[0, { ...STAND, h: 2.84, n: 0.52, z: 0.25 }], [0.09, { h: 2.2, n: 0.92, z: 0.62, la: -1.3, ls: -0.3, lu: -0.05, ra: -1.2, rs: 0.3 }, 'in'], [0.3, { h: 2.32, n: 0.62, z: 0.36, la: -0.95, ra: -0.9 }, 'aus'], [0.5, { h: 2.2, n: 0.7, z: 0.45 }], [0.95, { h: 2.24, n: 0.66 }],
    [1.2, { h: 2.62, n: 0.42, z: 0.05, r: 0.12, la: -0.75, ra: -0.75 }, 'aus'], [1.45, { h: 2.18, n: 0.7, z: 0.42, r: 0, la: -0.95, ra: -0.9 }, 'in'], [1.9, { h: 2.22, n: 0.66 }], [2.15, { h: 2.68, n: 0.36, z: -0.02, r: -0.14, la: -0.7, ra: -0.7 }, 'aus'], [2.4, { h: 2.2, n: 0.68, z: 0.38, r: 0, la: -0.92, ra: -0.88 }, 'in'],
    [2.8, { h: 2.16, n: 0.72 }], [3.15, { h: 2.95, n: 0.12, z: -0.3, r: 0.05, la: -0.2, ra: -0.2 }, 'aus'], [3.5, { h: 3.05, n: 0.12, z: 0, r: 0 }], [3.9, STAND]],
  rufen: [[0, STAND], [0.25, { h: 2.84, n: 0.28, la: -0.2, ra: -0.2, lu: -0.5 }], [0.78, { h: 3.48, n: -0.32, la: -1.55, ls: -0.95, lu: -0.75, ra: -1.45, rs: 0.95 }, 'aus'], [1.35, { h: 3.52, n: -0.36, la: -1.7, ra: -1.6 }], [1.75, { h: 3.0, n: 0.16, la: -0.3, ls: -0.25, lu: -0.35, ra: -0.3, rs: 0.25 }], [2.2, STAND]],
  // Knie brechen: erst eines, dann schlägt er auf beide; schnauft, stemmt sich zuletzt gegen den Boden
  knien: [[0, STAND], [0.14, { h: 2.98, r: 0.14, x: -0.1, n: 0.16 }, 'aus'], [0.52, { h: 2.34, n: 0.34, r: 0.06, z: 0.85, x: 0, la: -0.55, ra: -0.4, lu: -0.12, ls: -0.3, rs: 0.3 }, 'in'], [0.62, { h: 2.26, n: 0.62, la: -0.8, ra: -0.62, r: 0.02 }, 'aus'], [0.95, { h: 2.28, n: 0.44, la: -0.72, ra: -0.5 }], [1.4, { h: 2.26, n: 0.5 }],
    [5.2, { h: 2.26, n: 0.52 }], [5.7, { h: 2.24, n: 0.62, la: -0.9 }], [6.4, {}]],
  aufstehen: [[0, { ...STAND, h: 2.24, n: 0.6, z: 0.85, la: -0.85, ra: -0.6, lu: -0.12 }], [0.3, { h: 2.4, n: 0.6, r: 0.14, z: 0.6 }], [0.85, { h: 3.2, n: 0.08, r: -0.05, z: 0.05, la: -0.35, ra: -0.2 }], [1.1, { h: 3.32, n: -0.06, r: 0, z: 0, la: 0.05, ra: 0 }], [1.6, STAND]],
  taumeln: [[0, STAND], [0.12, { h: 3.05, n: -0.2, r: -0.12, lu: -0.1 }, 'aus'], [0.7, { h: 2.85, n: 0.22, r: 0.1, la: 0.1, ra: 0.1, ls: -0.3, rs: 0.3 }], [2.5, { h: 2.88, n: 0.2, r: 0 }], [3.1, { h: 3.05, n: 0.12, lu: -0.3 }], [3.5, STAND]],
  // Die Glocke springt: es reißt ihn auf, er sackt zusammen und richtet sich brüllend auf
  phase: [[0, STAND], [0.14, { h: 3.5, n: -0.42, g: 0.16, la: -0.95, ls: -1.0, lu: -0.8, ra: -0.95, rs: 1.0 }, 'aus'], [0.75, { h: 3.4, n: -0.34, g: 0.05 }], [1.2, { h: 2.62, n: 0.5, g: -0.06, la: -0.45, ls: -0.2, lu: -0.15, ra: -0.45, rs: 0.2 }, 'in'], [1.5, { h: 2.72, n: 0.42 }], [2.0, { h: 3.46, n: -0.24, g: 0, la: 0.15, ls: -0.55, lu: -0.7, ra: 0.15, rs: 0.55 }], [2.4, { h: 3.42, n: -0.2 }], [3.0, STAND]],
  // Wird wach: sackt, ein Ruck geht durch die Ketten, dann stemmt er sich hoch
  erwacht: [[0, RUHE], [0.3, { h: 2.78, n: 0.34, r: 0.08 }], [0.45, { h: 2.95, n: 0.12, r: -0.06 }, 'aus'], [0.65, { h: 2.86, n: 0.24, r: 0.02 }], [1.35, { h: 3.5, n: -0.24, r: 0, la: -0.55, ls: -0.7, lu: -0.65, ra: -0.55, rs: 0.7 }], [1.75, { h: 3.46, n: -0.2 }], [2.25, { h: 3.0, n: 0.18, la: 0.05, ls: -0.18, lu: -0.3, ra: 0, rs: 0.18 }], [2.6, STAND]],
  // Tod: ein letztes Aufbäumen, die Knie brechen (0,8 s), er kippt nach vorn und schlägt auf (1,6 s)
  tot: [[0, STAND], [0.3, { h: 3.3, n: -0.26, r: -0.1, la: -0.5, ls: -0.6, ra: -0.4, rs: 0.6 }, 'aus'], [0.42, { h: 3.24, n: -0.22 }], [0.8, { h: 2.34, n: 0.2, z: 0.75, r: 0.04, la: 0, ls: -0.24, lu: -0.1, ra: 0, rs: 0.24 }, 'in'], [0.92, { h: 2.26, n: 0.34 }, 'aus'], [1.15, { h: 2.26, n: 0.36, z: 0.85 }],
    [1.6, { h: 1.4, n: 1.6, z: 1.5, r: 0.05, la: -1.7, ls: -0.7, lu: -0.1, ra: -1.6, rs: 0.6 }, 'in'], [1.74, { h: 1.42, n: 1.52 }, 'aus'], [1.92, { h: 1.32, n: 1.68, r: 0.08 }, 'in'], [2.05, { h: 1.33, n: 1.66 }], [2.3, { h: 1.31, n: 1.68, r: 0.09 }]],
};
// Schlüssel auffüllen: jeder trägt alle Kanäle
for (const k of Object.values(KURVEN)) { let vor = { ...STAND }; for (const s of k) vor = s[1] = { ...vor, ...s[1] }; }
const WEG = { s: u => u * u * (3 - 2 * u), in: u => u * u * (0.6 + 0.4 * u), aus: u => 1 - (1 - u) ** 2.4 };
// Aufprall je Zustand: [Zeit, Stoß nach unten m/s, Nicken rad/s, Nachdröhnen rad]
const AUFPRALL = { hieb: [[1.12, 1.0, 0.5, 0.012]], schlag: [[0.95, 1.6, 0.3, 0.03]], stecken: [[0.05, 1.0, 0.9, 0.02], [1.45, 0.5, 0.3, 0], [2.4, 0.5, 0.3, 0]], knien: [[0.52, 1.1, 0.6, 0.012]], tot: [[0.8, 0.9, 0.4, 0.01], [1.6, 0.8, 0.2, 0.014]], phase: [[0.02, -0.8, -0.8, 0.035]], schuss: [[2.15, 0.3, -0.5, 0.008]] };
// Wie frei die Arme mit der Trägheit schwingen, ob er kniet (Füße rutschen nach hinten), ob er neue Schritte setzt
const LOSE = { gehen: 0.8, ruht: 0.6, taumeln: 1.4, erwacht: 0.5, aufstehen: 0.5, ansturm: 0.6, phase: 0.4, knien: 0.25, schlag: 0.3, schuss: 0.35, rufen: 0.25, hieb: 0.2, stecken: 0.2, tot: 0.15 };
export const KNIET = { knien: 0.52, tot: 0.8 };   // s, bei denen die Knie aufschlagen

function kurve(name, t, aus) {
  const k = KURVEN[name] || KURVEN.gehen; let i = 0;
  while (i < k.length - 1 && t >= k[i + 1][0]) i++;
  const a = k[i], b = k[i + 1];
  if (!b) return Object.assign(aus, a[1]);
  const u = WEG[b[2] || 's'](klemm((t - a[0]) / (b[0] - a[0]), 0, 1));
  for (const c of KANAELE) aus[c] = a[1][c] + (b[1][c] - a[1][c]) * u;
  return aus;
}
// Gedämpfte Schwingung um 0 (w rad/s, d Dämpfung); s = [Ausschlag, Tempo]
const feder = (s, w, d, dt, kraft = 0) => { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { s[1] += (kraft - w * w * s[0] - 2 * d * w * s[1]) * h; s[0] += s[1] * h; } return s[0]; };

export class GlockenPose {
  constructor(N, ruhe) {
    this.N = N;
    // Pendel: Knoten, Aufhängung im Körper, Länge, größter Ausschlag; die Leichen hängen hinten an der Glocke und schwingen nicht in sie hinein
    const pendel = (k, oben, lang, weit, sperre) => ({ k, oben: V(...oben), ab: V(...oben).sub(k.position), lang, weit, sperre, p: null, v: V() });
    this.pendel = [pendel(N.leib_l, [-1.15, 3.25, -0.62], 1.9, 0.5, 0.04), pendel(N.leib_r, [0.95, 3.25, -0.66], 2.1, 0.5, 0.04), pendel(N.kern, [0, 2.85, 0.05], 1.6, 0.2, null)];
    this.neu();
  }
  neu() {
    this.Z = null; this.zuletzt = null; this.aus = {}; this.roh = {}; this.off = {}; this.tempo = {};
    for (const c of KANAELE) { this.off[c] = [0, 0]; this.tempo[c] = 0; }
    this.f = { h: [0, 0], n: [0, 0], r: [0, 0], x: [0, 0], l: [0, 0], ls: [0, 0], ra: [0, 0], rs: [0, 0], kick: [0, 0] };
    this.droehn = 0; this.tVor = 0; this.blickVor = null; this.schulter = null; this.gang = 0;
    for (const p of this.pendel) { p.p = null; p.v.set(0, 0, 0); }
  }
  // Tritt eines Fußes (i = 0 Hammerseite) mit Wucht 0…1
  tritt(i, wucht = 1) { this.f.h[1] -= 0.75 * wucht; this.f.r[1] += (i ? -1 : 1) * 0.16 * wucht; this.f.n[1] += 0.12 * wucht; }
  // Treffer: ein kurzer Ruck
  ruck(s = 1) { this.f.n[1] -= 0.16 * s; this.f.r[1] += (Math.random() - 0.5) * 0.3 * s; }

  // Pose dieses Bildes. o: { Z, t, uhr, fuesse, tempo (m/s), dreh (rad/s), nass, zielG (Gieren zum Hiebort) }
  rechnen(dt, o) {
    const { Z, t } = o, name = Z === 'schuss' && o.nass ? 'schussNass' : Z, P = kurve(name, t, this.roh), A = this.aus, F = this.f;
    if (Z === 'hieb') { const u = klemm((t - 0.3) / 0.8, 0, 1) * (1 - klemm((t - 1.6) / 0.5, 0, 1)); P.g += (o.zielG || 0) * u; }
    // Schwingen, Schnaufen, Zittern
    const atem = Math.sin(o.uhr * (Z === 'knien' ? 3.1 : Z === 'ruht' ? 0.9 : 1.5)), tief = { knien: 0.055, stecken: 0.02, ruht: 0.03, tot: 0 }[Z] ?? 0.018;
    P.h += atem * tief; P.n += atem * tief * 0.5; P.la += atem * tief * 0.5; P.ra += atem * tief * 0.6;
    if (Z === 'taumeln') { const k = klemm(t / 0.5, 0, 1) * klemm((3.0 - t) / 0.9, 0, 1); P.x += Math.sin(t * 2.7) * 0.5 * k; P.r -= Math.sin(t * 2.7 + 0.5) * 0.17 * k; P.n += Math.sin(t * 3.9 + 1) * 0.13 * k; P.z += Math.sin(t * 1.9 + 2) * 0.22 * k; P.g += Math.sin(t * 2.1) * 0.16 * k; P.h -= Math.abs(Math.sin(t * 2.7)) * 0.12 * k; }
    const zittern = Z === 'phase' ? (t < 0.8 ? 1 : t > 1.8 && t < 2.5 ? 0.6 : 0) : Z === 'erwacht' ? (t > 0.9 && t < 1.8 ? 0.6 : 0) : Z === 'rufen' ? (t > 0.6 && t < 1.5 ? 0.7 : 0) : Z === 'hieb' ? (t > 0.7 && t < 1 ? 0.35 : 0) : Z === 'ansturm' ? (t > 0.5 && t < 0.95 ? 0.6 : 0) : 0;
    if (zittern) { P.r += Math.sin(t * 47) * 0.012 * zittern; P.n += Math.sin(t * 39 + 1) * 0.01 * zittern; P.la += Math.sin(t * 53) * 0.02 * zittern; P.ra += Math.sin(t * 49 + 2) * 0.02 * zittern; }
    // Gang: Gewicht aufs Standbein, Hüfte steigt über dem Standbein und fällt in den Tritt, Körper dreht mit dem Schwungbein
    const geht = klemm(o.tempo / 1.1, 0, 1) * (['gehen', 'ansturm', 'aufstehen'].includes(Z) ? 1 : 0); this.gang += (geht - this.gang) * Math.min(1, dt * 5);
    const eile = klemm(o.tempo / 1.5, 0.6, 2.2); let sx = 0, sh = 0, sg = 0, arm = 0;
    for (const f of o.fuesse) if (f.t < 1) { const s = f.i ? -1 : 1, u = Math.sin(Math.PI * f.t); sx += s * u; sh += u; sg += s * Math.sin(Math.PI * (f.t - 0.25)); arm += s * -Math.cos(Math.PI * f.t); }
    const lauf = Z === 'ansturm' ? 0.45 : 1;
    feder(F.x, 7, 0.75, dt, sx * 0.3 * lauf * 49 * (0.35 + 0.65 * this.gang));
    // Federn: Tritte, Aufprall, Treffer
    feder(F.h, 13, 0.34, dt); feder(F.n, 9.5, 0.3, dt); feder(F.r, 8, 0.28, dt); feder(F.kick, 11, 0.32, dt);
    if (Z !== this.Z) this.tVor = Z === this.Z ? this.tVor : 0;
    if (dt > 0) for (const [ta, vh, vn, dr] of AUFPRALL[name] || []) if (this.tVor < ta && t >= ta && t - ta < 0.25) { F.h[1] -= vh; F.n[1] += vn; this.droehn = Math.max(this.droehn, dr); if (Z === 'schuss') F.kick[1] += 4.2; }
    this.tVor = t;
    // Trägheit: beim Wechsel des Zustands läuft der Unterschied zur alten Pose samt Schwung weich aus
    if (Z !== this.Z) {
      if (this.zuletzt && dt > 0) { const vor = kurve(name, Math.max(0, t - dt), {}); for (const c of KANAELE) this.off[c] = [this.zuletzt[c] - P[c], klemm(this.tempo[c] - (P[c] - vor[c]) / dt, -4, 4)]; }
      this.Z = Z;
    }
    const w = Z === 'stecken' || Z === 'tot' || Z === 'phase' || Z === 'knien' ? 14 : 8;
    for (const c of KANAELE) {
      const q = this.off[c], a = q[1] + w * q[0], e = Math.exp(-w * dt); const x = (q[0] + a * dt) * e; q[1] = (q[1] - w * a * dt) * e; q[0] = x;
      const neu = P[c] + q[0]; if (dt > 0 && this.zuletzt) this.tempo[c] = (neu - this.zuletzt[c]) / dt;
      A[c] = neu;
    }
    this.zuletzt = { ...A };
    this.droehn *= Math.exp(-dt * 2.6); const dr = this.droehn * Math.sin(o.uhr * 61);
    A.x += F.x[0]; A.h += F.h[0] + (sh * 0.1 - 0.05) * this.gang * (Z === 'ansturm' ? 1.6 : 1); A.n += F.n[0] + dr * 0.6 + klemm(o.tempo * 0.02, 0, 0.06) * this.gang; A.r += F.r[0] + dr - F.x[0] * 0.2 + klemm(o.dreh * -0.05, -0.05, 0.05);
    A.g += sg * 0.07 * this.gang + klemm(o.dreh * 0.12, -0.12, 0.12);
    this.armZiel = arm * 0.17 * eile * this.gang; this.lose = LOSE[Z] ?? 0.4;
    return A;
  }
  // Arme und Pendel folgen der Bewegung des Körpers (nach dem Setzen der Körperlage aufrufen)
  schwingen(dt, koerper) {
    const F = this.f, A = this.aus; koerper.updateWorldMatrix(true, false);
    const s = koerper.localToWorld(V(0, 3.15, 0));
    if (this.schulter && dt > 0) {
      const v = s.clone().sub(this.schulter.p).divideScalar(dt), a = v.clone().sub(this.schulter.v).divideScalar(dt).clampLength(0, 40), q = koerper.getWorldQuaternion(new T.Quaternion()).invert();
      this.schulter.v.lerp(v, Math.min(1, dt * 18)); a.applyQuaternion(q); this.a ??= V(); this.a.lerp(a, Math.min(1, dt * 14));
    }
    if (!this.schulter) this.schulter = { p: s.clone(), v: V() }; this.schulter.p.copy(s);
    const k = this.lose, ax = this.a?.x || 0, az = this.a?.z || 0, w = 4.4;
    feder(F.l, w, 0.42, dt, klemm(az * 0.16 * k, -5, 5) + this.armZiel * w * w); feder(F.ra, w * 1.12, 0.42, dt, klemm(az * 0.16 * k, -5, 5) - this.armZiel * w * w * 1.2);
    feder(F.ls, w, 0.5, dt, klemm(-ax * 0.07 * k, -3, 3)); feder(F.rs, w * 1.1, 0.5, dt, klemm(-ax * 0.07 * k, -3, 3));
    A.la += F.l[0]; A.ra += F.ra[0]; A.ls = Math.min(0.05, A.ls + F.ls[0]); A.rs = Math.max(-0.05, A.rs + F.rs[0]); A.lu -= Math.abs(F.l[1]) * 0.03;
    const inv = koerper.matrixWorld.clone().invert();
    for (const p of this.pendel) {
      const o = koerper.localToWorld(p.oben.clone());
      if (!p.p) p.p = o.clone().setY(o.y - p.lang);
      const n = Math.max(1, Math.ceil(dt * 60)), h = dt / n;
      if (p.vor && p.vor.distanceTo(o) > 2) { p.p.add(o).sub(p.vor); p.v.set(0, 0, 0); } p.vor = (p.vor || V()).copy(o);
      for (let i = 0; i < n && h > 0; i++) {
        const alt = p.p.clone(); p.v.y -= 9.8 * h; p.v.multiplyScalar(Math.exp(-1.5 * h)); p.p.addScaledVector(p.v, h);
        const d = p.p.clone().sub(o).setLength(p.lang).add(o).applyMatrix4(inv).sub(p.oben).normalize();
        if (p.sperre != null && d.z > p.sperre) d.z = p.sperre + (d.z - p.sperre) * 0.05;   // nicht in die Glocke
        const quer = Math.hypot(d.x, d.z), max = Math.sin(p.weit); if (quer > max || d.y > 0) { d.x *= max / (quer || 1); d.z *= max / (quer || 1); d.y = -Math.cos(p.weit); }
        d.normalize(); p.r = d; p.p.copy(d).multiplyScalar(p.lang).add(p.oben).applyMatrix4(koerper.matrixWorld);
        p.v.copy(p.p).sub(alt).divideScalar(h).clampLength(0, 9);
      }
      if (p.r) { p.k.quaternion.setFromUnitVectors(V(0, -1, 0), p.r); p.k.position.copy(p.oben).sub(p.ab.clone().applyQuaternion(p.k.quaternion)); }
    }
  }
}
// Fuß im Schritt: Ferse löst sich zuerst, vor dem Tritt hebt sich die Spitze (rad, Spitze nach unten +)
export const fussNick = t => t >= 1 || t <= 0 ? 0 : t < 0.42 ? 0.6 * Math.sin(Math.PI * t / 0.42) : -0.3 * Math.sin(Math.PI * (t - 0.42) / 0.58);
// Höhe des Fußes: hebt sich und stampft auf
export const fussHoch = t => Math.sin(Math.PI * t ** 1.3);
