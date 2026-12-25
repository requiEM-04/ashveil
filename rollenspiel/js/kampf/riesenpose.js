// Bewegung der großen Gegner, die auf riese.js bauen: Kurven je Zustand, Trägheit beim Wechsel, Federn für Tritte, Aufprall und Treffer.
// Nur Bild: Zeiten, Schaden und Orte rechnet der Gegner selbst. Kurven: { zustand: [[Zeit s, { Kanal: Wert }, Weg], …] }, jeder Schlüssel
// trägt die Werte des vorigen weiter; Weg: 's' weich, 'in' beschleunigt (Schlag, Fall), 'aus' bremst (Rückstoß), 'lin' hält das Tempo.
// Kanäle, die riese.js kennt: Körper x (seitlich), h (Höhe der Mitte), z (vor), n (Nicken, vor +), r (Rollen), g (Gieren);
// je Hand lf/rf (0 steht, 1 frei) mit lx ly lz und rx ry rz (Ort im Raum des Gegners). Weitere Kanäle liest der Gegner selbst.
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const WEG = { s: u => u * u * (3 - 2 * u), in: u => u * u * (0.6 + 0.4 * u), aus: u => 1 - (1 - u) ** 2.4, lin: u => u };

// Gedämpfte Schwingung um 0 (w rad/s, d Dämpfung); s = [Ausschlag, Tempo]
export const feder = (s, w, d, dt, kraft = 0) => { const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (let i = 0; i < n; i++) { s[1] += (kraft - w * w * s[0] - 2 * d * w * s[1]) * h; s[0] += s[1] * h; } return s[0]; };
// Fuß im Schritt: Ferse löst sich zuerst, vor dem Tritt hebt sich die Spitze (rad, Spitze nach unten +); hebt sich und stampft auf
export const fussNick = t => t >= 1 || t <= 0 ? 0 : t < 0.42 ? 0.6 * Math.sin(Math.PI * t / 0.42) : -0.3 * Math.sin(Math.PI * (t - 0.42) / 0.58);
export const fussHoch = t => Math.sin(Math.PI * t ** 1.3);

export function kurvenFuellen(KURVEN, STAND) {
  for (const k of Object.values(KURVEN)) { let vor = { ...STAND }; for (const s of k) vor = s[1] = { ...vor, ...s[1] }; }
  return KURVEN;
}

export class RiesenPose {
  // aufprall: { zustand: [[Zeit, Stoß nach unten m/s, Nicken rad/s, Zittern rad], …] }; hart: Zustände, in die er ohne langes Ausschwingen fällt
  constructor({ stand, kurven, aufprall = {}, hart = [], atem = {}, zittern = () => 0 }) {
    Object.assign(this, { stand, kurven, aufprall, hart: new Set(hart), atem, zittern }); this.kanaele = Object.keys(stand); this.neu();
  }
  neu() {
    this.Z = null; this.zuletzt = null; this.aus = {}; this.roh = {}; this.off = {}; this.tempo = {}; this.tVor = 0; this.beben = 0; this.gang = 0;
    for (const c of this.kanaele) { this.off[c] = [0, 0]; this.tempo[c] = 0; }
    this.f = { h: [0, 0], n: [0, 0], r: [0, 0], x: [0, 0] };
  }
  kurve(name, t, aus) {
    const k = this.kurven[name] || this.kurven.gehen; let i = 0;
    while (i < k.length - 1 && t >= k[i + 1][0]) i++;
    const a = k[i], b = k[i + 1]; if (!b) return Object.assign(aus, a[1]);
    const u = WEG[b[2] || 's'](klemm((t - a[0]) / (b[0] - a[0]), 0, 1));
    for (const c of this.kanaele) aus[c] = a[1][c] + (b[1][c] - a[1][c]) * u;
    return aus;
  }
  tritt(seite, wucht = 1, vorn = 0) { this.f.h[1] -= 0.6 * wucht; this.f.r[1] += seite * 0.14 * wucht; this.f.n[1] += (vorn ? 0.12 : -0.06) * wucht; }
  ruck(s = 1) { this.f.n[1] -= 0.18 * s; this.f.r[1] += (Math.random() - 0.5) * 0.34 * s; }
  stoss(h, n = 0, beben = 0) { this.f.h[1] -= h; this.f.n[1] += n; this.beben = Math.max(this.beben, beben); }

  // Pose dieses Bildes. o: { Z, t, uhr, tempo (m/s), dreh (rad/s), schwer (seitlich −1…1: wohin das Gewicht geht), hub (0…1), aendern(P) }
  rechnen(dt, o) {
    const { Z, t } = o, P = this.kurve(Z, t, this.roh), A = this.aus, F = this.f;
    o.aendern?.(P);
    const [aw, ah] = this.atem[Z] || this.atem.gehen || [1.6, 0.018], a = Math.sin(o.uhr * aw); P.h += a * ah; P.n += a * ah * 0.45;
    const zi = this.zittern(Z, t); if (zi) { P.r += Math.sin(t * 47) * 0.012 * zi; P.n += Math.sin(t * 39 + 1) * 0.010 * zi; P.x += Math.sin(t * 43 + 2) * 0.012 * zi; }
    this.gang += (klemm(o.tempo / 1.1, 0, 1) - this.gang) * Math.min(1, dt * 5);
    feder(F.x, 7, 0.75, dt, (o.schwer || 0) * 0.2 * 49 * (0.35 + 0.65 * this.gang)); feder(F.h, 13, 0.34, dt); feder(F.n, 9.5, 0.3, dt); feder(F.r, 8, 0.28, dt);
    if (Z !== this.Z) this.tVor = 0;
    if (dt > 0) for (const [ta, vh, vn, be = 0] of this.aufprall[Z] || []) if (this.tVor < ta && t >= ta && t - ta < 0.25) this.stoss(vh, vn, be);
    this.tVor = t;
    // Trägheit: beim Wechsel des Zustands läuft der Unterschied zur alten Pose samt Schwung weich aus
    if (Z !== this.Z) {
      if (this.zuletzt && dt > 0) { const vor = this.kurve(Z, Math.max(0, t - dt), {}); for (const c of this.kanaele) this.off[c] = [this.zuletzt[c] - P[c], klemm(this.tempo[c] - (P[c] - vor[c]) / dt, -5, 5)]; }
      this.Z = Z;
    }
    const w = this.hart.has(Z) ? 14 : 8;
    for (const c of this.kanaele) {
      const q = this.off[c], b = q[1] + w * q[0], e = Math.exp(-w * dt), x = (q[0] + b * dt) * e; q[1] = (q[1] - w * b * dt) * e; q[0] = x;
      const neu = P[c] + q[0]; if (dt > 0 && this.zuletzt) this.tempo[c] = (neu - this.zuletzt[c]) / dt;
      A[c] = neu;
    }
    this.zuletzt = { ...A };
    this.beben *= Math.exp(-dt * 2.6); const be = this.beben * Math.sin(o.uhr * 61);
    A.x += F.x[0]; A.h += F.h[0] + ((o.hub || 0) * 0.08 - 0.04) * this.gang; A.n += F.n[0] + be * 0.6 + klemm(o.tempo * 0.02, 0, 0.08) * this.gang; A.r += F.r[0] + be - F.x[0] * 0.2 + klemm(o.dreh * -0.05, -0.05, 0.05); A.g += klemm(o.dreh * 0.12, -0.12, 0.12);
    return A;
  }
}
