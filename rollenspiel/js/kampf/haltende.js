// Die Haltenden (Kaltfjord, Insel 26): Menschen, die freiwillig festhalten. Je vier stehen auf einem Ankerfels, zurückgelehnt, jeder mit einer dünnen Kette in den Händen.
// Sie sind nie Gegner und nie treffbar. loslassen(k): Die Vier vom Fels k öffnen die Hände, taumeln, sehen auf ihre Hände und richten sich auf.
//   new Haltende({ szene, vorlage, felsen: [{ p: [x, z], r: [x, z], y }], hoehe, stufe })   await laden(loader)
//   bild(dt, { enden: [V je Fels], ruck: [0 … 1 je Fels], blick: V, kamera })   enden: wo die dünnen Ketten an der großen hängen; ruck: so heftig reißt sie gerade
// Körper: kriecher.js (jedes Bild gestellt), Ketten: kette.js.
import * as T from 'drei';
import { Kriecher } from './kriecher.js?v=n0.135';
import { Ketten } from './kette.js?v=n0.135';
import { einfaerben } from './ueberzug.js?v=n0.135';
import { figurAnziehen } from '../figuren56.js?v=n0.135';
import { gesichtGeben } from '../gesicht56.js?v=n0.135';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, OBEN = V(0, 1, 0);
// Platz auf dem Fels (a vom Tor weg, b quer), Figur, Größe, Farbe der Kleider
const PLATZ = [[5.2, -1.15], [6.1, 0.75], [4.5, 2.1], [7.1, -0.45]];
const WER = [['margarete', 0.92, [0.55, 0.5, 0.42, 0.36]], ['soeldner', 0.99, [0.6, 0.62, 0.66, 0.74]], ['heiler', 1.0, [0.6, 0.46, 0.4, 0.36]], ['stadtwache', 0.97, [0.62, 0.36, 0.44, 0.5]], ['ilka', 0.88, [0.6, 0.66, 0.58, 0.5]], ['haendler', 1.01, [0.6, 0.42, 0.46, 0.55]]];

export class Haltende {
  constructor({ szene, vorlage, felsen, hoehe, stufe }) { Object.assign(this, { szene, vorlage, felsen, hoehe, stufe, uhr: 0, nr: 0, L: [] }); this.los = felsen.map(() => null); }
  async laden(loader) {
    const je = this.stufe === 'leicht' ? 3 : 4; this.je = je;
    this.L = (await Promise.all(this.felsen.flatMap((f, k) => PLATZ.slice(0, je).map(async ([a, b], j) => {
      const i = k * 4 + j, [datei, gr, ton] = WER[(i * 5 + k) % WER.length], held = this.vorlage.klon(); if (!await figurAnziehen(loader, held, datei)) return null; held.innen.traverse(o => { if (o.isMesh) o.material = [].concat(o.material).map(m => m.clone())[0]; });
      gesichtGeben(held, 'haltend#' + i, datei); einfaerben(held, { Kleidung: ton }); const [rx, rz] = f.r, x = f.p[0] + rx * a + rz * b, z = f.p[1] + rz * a - rx * b, K = new Kriecher(held, gr); this.szene.add(held.huelle); held.stufenMass = 1.15; held.glattBis = 0;
      return { i, k, j, held, K, gr, p: V(x, f.y ?? this.hoehe(x, z), z), blick: Math.atan2(f.p[0] - x, f.p[1] - z) * 0.7 + Math.atan2(-rx, -rz) * 0.3, ph: (i * 0.618) % 1, ruck: 0, sieht: V(-rx, 0.1, -rz), hand: V() };
    })))).filter(Boolean);
    for (const m of this.L) { const b0 = Math.atan2(-this.felsen[m.k].r[0], -this.felsen[m.k].r[1]), d = Math.atan2(this.felsen[m.k].p[0] - m.p.x, this.felsen[m.k].p[1] - m.p.z); m.blick = b0 + Math.atan2(Math.sin(d - b0), Math.cos(d - b0)) * 0.6; }
    this.ketten = new Ketten(this.szene, { glied: 0.19, reihen: this.L.map(m => ({ n: Math.max(9, Math.round(Math.hypot(PLATZ[m.j][0] - 2.4, PLATZ[m.j][1]) / 0.19) - 1), dick: 0.95 })), boden: (x, z) => Math.max(this.hoehe(x, z), 0), farbe: '#4a4038' }); return this;
  }
  loslassen(k, leise = false) { if (this.los[k] == null) this.los[k] = leise ? 99 : 0; }
  halten() { this.los = this.felsen.map(() => null); for (const r of this.ketten?.reihen || []) { r.neu = true; r.an = true; } }
  zeigen(an) { this.fort = !an; for (const m of this.L) m.held.huelle.visible = an; if (this.ketten) this.ketten.netz.visible = an; }
  stellen(m, dt, ruck, ziel) {
    const g = m.gr, H = m.K.hoch * g, T0 = this.los[m.k], t = T0 == null ? -1 : T0 - m.ph * 0.35, u = this.uhr, k = t < 0 ? 0 : glatt(t / 0.5), s = Math.sin, zitt = (1 - k) * (0.010 * s(u * 31 + m.i * 4) + 0.012 * s(u * 23 + m.i)), atem = s(u * (1.5 + 0.4 * m.ph) + m.i * 2);
    m.ruck += ((t < 0 ? ruck : 0) - m.ruck) * Math.min(1, dt * 9); const R = m.ruck, taumel = t < 0 ? 0 : Math.exp(-t * 1.7) * s(Math.min(t * 4.2, 6.3)), haende = t < 0 ? 0 : glatt((t - 0.7) / 0.9) * (1 - glatt((t - 4.4 - 2 * m.ph) / 1.6)), kniet = (m.j === 3 || m.i === 5) && t > 0 ? glatt((t - 2.2) / 1.4) : 0;
    m.sieht.lerp(ziel.clone().sub(m.p).setY(0).normalize().setY(0.05), Math.min(1, dt * 0.8)); if (t > 6) { const d = Math.atan2(m.sieht.x, m.sieht.z); m.blick += Math.atan2(Math.sin(d - m.blick), Math.cos(d - m.blick)) * Math.min(1, dt * 0.7); }
    const vorn = V(s(m.blick), 0, Math.cos(m.blick)), links = V(vorn.z, 0, -vorn.x), an = (l, h, v) => V(m.p.x + links.x * l + vorn.x * v, m.p.y + h, m.p.z + links.z * l + vorn.z * v), mix = (a, b, x) => a + (b - a) * x;
    // Zurückgelehnt, Beine nach vorn gestemmt; danach aufrecht
    const w = mix(0.44 - 0.30 * R + 0.03 * atem + zitt, 0.02 + 0.012 * atem + 0.34 * taumel, k) - 0.22 * kniet, c = Math.cos(w), si = Math.sin(w), f = OBEN.clone().multiplyScalar(c).addScaledVector(vorn, -si), n = vorn.clone().multiplyScalar(-c).addScaledVector(OBEN, -si);
    const hoch = mix(mix(H * 0.83, H * 0.955, k), 0.50 * g, kniet) + zitt * 0.6, vor = mix(-0.30 + 0.32 * R, -0.18 * taumel, k), p = an(0.02 * atem, hoch, vor), fuss = 0.105 * g;
    const F = [an(mix(0.17, 0.11, k), fuss, mix(mix(0.42, 0.10, k) + 0.35 * Math.max(0, taumel), -0.30, kniet)), an(mix(-0.15, -0.12, k), fuss, mix(mix(0.12, -0.06, k) - 0.30 * Math.max(0, taumel), -0.36, kniet))]; if (kniet > 0.5) for (const q of F) q.y = m.p.y + 0.07;
    const S = p.clone().addScaledVector(f, m.K.rumpf * g * 0.78), hv = mix(0.52 + 0.14 * R, 0, k); const greif = i => S.clone().addScaledVector(vorn, hv + (i ? 0.11 : 0)).addScaledVector(OBEN, -0.20 + (i ? 0.05 : 0) + zitt).addScaledVector(links, i ? -0.035 : 0.045);
    const seite = i => S.clone().addScaledVector(OBEN, -0.60 * g).addScaledVector(links, (i ? -1 : 1) * 0.27 * g).addScaledVector(vorn, 0.05 + 0.25 * Math.max(0, taumel)), sieht = i => S.clone().addScaledVector(OBEN, -0.30 * g).addScaledVector(links, (i ? -1 : 1) * 0.13 * g).addScaledVector(vorn, 0.36 * g);
    const HD = [0, 1].map(i => greif(i).lerp(seite(i).lerp(sieht(i), Math.max(haende, kniet * 0.6)), k)), fd = [0, 1].map(i => vorn.clone().multiplyScalar(mix(0.35, 0.15 + haende, k)).addScaledVector(links, (i ? 1 : -1) * mix(0.7, 0.05 + 0.2 * haende, k)).addScaledVector(OBEN, mix(0.45, -1 + haende, k)).normalize());
    const hn = [0, 1].map(i => links.clone().multiplyScalar((i ? -1 : 1) * mix(0.8, 1 - haende, k)).addScaledVector(OBEN, mix(0.3, -haende, k)).addScaledVector(vorn, mix(-0.4, 0.001, k)).normalize());
    const schau = t < 0 ? V().copy(m.sieht).multiplyScalar(1).setY(0.02 + 0.05 * atem) : m.sieht.clone().lerp(vorn.clone().setY(-1.0), Math.max(haende * 0.85, kniet * 0.35));
    m.K.stellen({ p, f, n, haende: HD, fuesse: F, haltN: [...hn, OBEN, OBEN], schau: schau.normalize(), kruemm: mix(0.10, 0.03, k) + 0.14 * kniet, seite: 0.03 * atem, finger: fd, stand: { vorn: kniet > 0.5 ? vorn.clone().multiplyScalar(-0.2).addScaledVector(OBEN, -1).normalize() : vorn, hoch: kniet > 0.5 ? vorn.clone().negate() : OBEN } });
    m.hand.copy(greif(0)).add(greif(1)).multiplyScalar(0.5); m.held.stufeWaehlen?.(); if (dt > 0) m.held.tuchBild(dt);
  }
  bild(dt, { enden, ruck = [], blick = V(0, 5, -46), kamera = null }) {
    if (!this.L.length || this.fort) return; this.uhr += dt; this.nr++; this.los = this.los.map(t => t == null ? null : t + dt);
    for (const m of this.L) { const d = kamera ? kamera.distanceTo(m.p) : 0; if (dt > 0 && d > 16 && (this.nr + m.i) % (d > 34 ? 4 : 2)) continue; this.stellen(m, dt * (d > 34 ? 4 : d > 16 ? 2 : 1), ruck[m.k] || 0, blick); }
    this.ketten.schritt(dt, this.L.map((m, z) => { const e = enden[m.k], t = this.los[m.k]; this.ketten.zeigen(z, !!e); return { a: e || m.hand, b: t != null && t > m.ph * 0.2 ? null : m.hand }; }));
  }
}
