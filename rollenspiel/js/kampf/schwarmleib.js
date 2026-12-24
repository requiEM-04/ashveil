// Leib aus Fliegen: ein Schwarm, der Gestalten annimmt. Die Gestalt sind Kapseln (von a nach b, Radien ra und rb, Welt), der Besitzer stellt
// jedes Bild die Ziele (ziel[i]) und der Schwarm fließt hinterher. Zwei Schichten, beide je ein Aufruf:
//   Schalen – je Kapsel ein dunkler Kern und zwei Hüllen aus Fliegenbildern, die gegeneinander laufen und durch wanderndes Rauschen Löcher haben
//   Fliegen – einzelne Tiere davor und dahinter, die ihrer Kapsel nachfliegen, sich zerstreuen oder tot zu Boden fallen
// Kapsel: { a, b, ra, rb, dicht 0…1 (0 = nicht da), dreh (Umlauf um die Achse, Umdrehungen je Sekunde), starr: folgt ohne Verzug,
//   kappe: Wölbung der Enden (1 rund, 0 flach), zug: so stark sind die Fliegen in Laufrichtung verwischt }
import * as T from 'drei';
import { LUFT } from '../himmel.js?v=n0.122';
import { rauschTextur } from './feuer.js?v=n0.122';
const { Fn, float, vec2, vec3, vec4, uniform, attribute, varying, texture, texture3D, positionGeometry, cameraPosition, normalize, cross, dot, mix, smoothstep, abs, sin, exp, length, select, max, floor, clamp, color } = T.TSL;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), zw = (a, b) => a + (b - a) * Math.random();
const KACHEL = 1.7;   // m, so breit ist eine Kachel des Fliegenbilds

// Fliegen von oben: Rumpf schwarz (rot = Flügel, die etwas Licht fangen), Deckung in a. Kachelt in beide Richtungen
function fliegenBild() {
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); let s = 7; const z = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const oval = (px, py, rx, ry, w = 0) => { x.beginPath(); x.ellipse(px, py, rx, ry, w, 0, 7); x.fill(); };
  for (let i = 0; i < 260; i++) {
    const px = z() * n, py = z() * n, w = z() * 6.283, g = 19 + 15 * z(), fl = 0.95 + 0.35 * z(), hell = 40 + 190 * z() ** 1.6;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
      if (px + ox < -70 || px + ox > n + 70 || py + oy < -70 || py + oy > n + 70) continue;
      x.save(); x.translate(px + ox, py + oy); x.rotate(w); x.strokeStyle = '#000'; x.lineWidth = g * 0.07;
      for (const q of [-1, 1]) for (const b of [-0.5, 0.05, 0.6]) { x.beginPath(); x.moveTo(0, b * g * 0.5); x.lineTo(q * g * 0.55, b * g * 0.9); x.lineTo(q * g * 0.72, b * g * 0.9 + g * 0.28); x.stroke(); }
      for (const q of [-1, 1]) { const v = x.createLinearGradient(0, -g * 0.2, q * g * 0.7, g); v.addColorStop(0, `rgb(${hell * 0.35 | 0},0,0)`); v.addColorStop(1, `rgb(${hell | 0},0,0)`); x.fillStyle = v; oval(q * g * 0.42, g * 0.42, g * 0.24, g * 0.66, -q * (fl - 0.55)); x.lineWidth = g * 0.03; for (const r of [0.10, -0.08]) { x.beginPath(); x.moveTo(q * g * 0.15, -g * 0.05); x.lineTo(q * g * (0.55 + r), g * 0.95); x.stroke(); } }
      x.fillStyle = '#000'; oval(0, g * 0.42, g * 0.27, g * 0.46); oval(0, -g * 0.12, g * 0.25, g * 0.28); oval(0, -g * 0.47, g * 0.24, g * 0.17); x.fillStyle = `rgb(${hell * 0.5 | 0},0,0)`; oval(-g * 0.07, g * 0.30, g * 0.07, g * 0.20); x.restore();
    }
  }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
}
// Einheitskapsel: position = Richtung nach außen (y entlang der Achse), lage = (Weg von a nach b 0…1, Winkel 0…1)
function kapselNetz(rund = 18) {
  const R = []; for (const w of [-90, -58, -28]) R.push([0, w]); for (const u of [0, 0.25, 0.5, 0.75, 1]) R.push([u, 0]); for (const w of [28, 58, 90]) R.push([1, w]);
  const p = [], l = [], ix = []; for (const [u, w] of R) for (let i = 0; i <= rund; i++) { const a = i / rund * Math.PI * 2, c = Math.cos(w * Math.PI / 180); p.push(Math.cos(a) * c, Math.sin(w * Math.PI / 180), Math.sin(a) * c); l.push(u, i / rund); }
  for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < rund; i++) { const a = j * (rund + 1) + i, b = a + rund + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('lage', new T.Float32BufferAttribute(l, 2)); g.setIndex(ix); return g;
}

export class Schwarmleib {
  constructor(szene, { kapseln = 16, fliegen = 600, farbe = '#14120c', schimmer = '#5c5e57' } = {}) {
    this.n = kapseln; this.szene = szene; this.wirr = 0; this.tot = false;
    const leer = () => ({ a: V(0, -80, 0), b: V(0, -79.5, 0), ra: 0.3, rb: 0.3, dicht: 0, dreh: 0.1, kappe: 1, zug: 1 }); this.ziel = Array.from({ length: kapseln }, leer); this.S = Array.from({ length: kapseln }, leer);
    this.dreh = new Float32Array(kapseln); this.U = { zeit: uniform(0), licht: uniform(1), kern: uniform(V(0, -80, 0)), glut: uniform(new T.Color(0, 0, 0)), weit: uniform(1.2) };
    this.kern = this.schalen([0.80], farbe, schimmer, true); this.huelle = this.schalen([1.0, 1.2], farbe, schimmer, false); this.tiere(fliegen, farbe, schimmer);
  }
  schalen(lagen, farbe, schimmer, kern) {
    const U = this.U, n = this.n * lagen.length, g = kapselNetz(kern ? 14 : 18), A = {}; for (const k of ['sa', 'sb', 'sc', 'sd']) { A[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(k, A[k]); } g.instanceCount = n;
    const m = new T.MeshBasicNodeMaterial({ name: kern ? 'schwarmkern' : 'schwarmhuelle', side: kern ? T.FrontSide : T.DoubleSide }), BILD = this.bildchen ||= fliegenBild(), RAUSCH = rauschTextur();
    const a = attribute('sa', 'vec4'), b = attribute('sb', 'vec4'), c = attribute('sc', 'vec4'), e = attribute('sd', 'vec4'), l = attribute('lage', 'vec2'), r0 = positionGeometry;
    const weg = b.xyz.sub(a.xyz), lang = length(weg).add(1e-4), ey = weg.div(lang), ex = normalize(cross(ey, vec3(0.28, 0.17, 0.94))), ez = cross(ex, ey), n0 = ex.mul(r0.x).add(ez.mul(r0.z)).add(ey.mul(r0.y)), mitte = mix(a.xyz, b.xyz, l.x), q = mitte.add(n0.mul(0.6)).mul(2.3);
    const wabern = sin(q.x.add(U.zeit.mul(3.1)).add(c.y)).mul(sin(q.y.mul(1.3).sub(U.zeit.mul(2.3)))).add(sin(q.z.mul(1.7).add(U.zeit.mul(2.7)))).mul(0.10).add(1), rad = mix(a.w, b.w, l.x).mul(c.x).mul(wabern), ort = mitte.add(ex.mul(r0.x).add(ez.mul(r0.z)).add(ey.mul(r0.y.mul(e.x))).mul(rad));
    m.positionNode = ort;
    const wp = varying(ort), vn = varying(n0), dicht = varying(c.z), dreh = varying(c.w), umfang = varying(max(floor(max(a.w, b.w).mul(c.x).mul(6.283 / KACHEL).div(e.y).add(0.5)), 1)), laengs = varying(l.x.mul(lang).add(r0.y.mul(rad)).div(KACHEL)), winkel = varying(l.y), saat = varying(c.y);
    const bild = Fn(() => {
      const n1 = texture3D(RAUSCH, wp.mul(vec3(0.21, 0.17, 0.21)).add(vec3(U.zeit.mul(0.05), U.zeit.mul(-0.11), saat.mul(0.13))), 0), uv = vec2(winkel.mul(umfang).add(dreh).add(n1.x.sub(0.5).mul(0.35)), laengs.add(saat.mul(0.37)).add(U.zeit.mul(0.16)).add(n1.z.sub(0.5).mul(0.3)));
      const f = texture(BILD, uv), f2 = texture(BILD, uv.mul(1.31).add(vec2(U.zeit.mul(-0.21), U.zeit.mul(0.13)))), schau = abs(dot(normalize(cameraPosition.sub(wp)), normalize(vn)));
      const fein = texture3D(RAUSCH, wp.mul(0.55).add(vec3(U.zeit.mul(0.13), U.zeit.mul(0.21), U.zeit.mul(-0.17))), 0);
      // Kern: dicht, mit wandernden Löchern; Hüllen: nur wo Fliegen sind, zum Rand der Kapsel hin dünner
      const deck = kern ? smoothstep(0.30, 0.62, n1.x.mul(0.45).add(fein.y.mul(0.40)).add(max(f.a, f2.a).mul(0.30)).add(dicht.mul(0.62)).sub(0.42)).mul(smoothstep(0.02, 0.10, dicht))
        : max(f.a, f2.a.mul(select(dicht.greaterThan(0.5), float(1), float(0)))).mul(smoothstep(0.16, 0.42, n1.x.mul(0.55).add(dicht.mul(0.75)).sub(0.22))).mul(smoothstep(0.10, 0.34, schau));
      // Licht: Sonne oder Mond von der Seite, Flügel fangen es ein, dazwischen bleibt es schwarz
      const nn = normalize(vn), seite = clamp(dot(nn, LUFT.gestirn).mul(0.75).add(0.30), 0, 1), tag = U.licht.mul(seite.mul(seite).mul(1.5).add(nn.y.mul(0.10)).add(0.22)), tiefe = smoothstep(0.35, 0.75, n1.y.mul(0.5).add(fein.x.mul(0.5)));
      const fw = max(f.r.mul(f.a), f2.r.mul(f2.a).mul(0.8)), fl = fw.mul(fw).mul(1.5), leib = max(f.a, f2.a), nah = exp(length(wp.sub(U.kern)).mul(U.weit).negate());
      const grund = color(farbe).mul(leib.oneMinus().mul(kern ? 0.9 : 0.2).add(0.35)).mul(tiefe.mul(1.6).add(0.4)), fluegel = color(schimmer).mul(fl);
      return vec4(grund.add(fluegel).mul(tag).add(U.glut.mul(nah).mul(fl.mul(1.6).add(0.18))), deck);
    })();
    m.colorNode = bild.xyz; m.opacityNode = bild.w; m.alphaTest = kern ? 0.5 : 0.36;
    const N = new T.Mesh(g, m); N.frustumCulled = false; N.castShadow = kern; N.name = m.name; this.szene.add(N); return { N, A, lagen };
  }
  tiere(n, farbe, schimmer) {
    const g = new T.BufferGeometry(); // Rumpf als schlanker Doppelkeil, zwei Flügel schräg nach hinten (vorn = +z)
    g.setAttribute('position', new T.Float32BufferAttribute([-0.28, 0, 0.1, 0.28, 0, 0.1, 0, 0, -0.95, 0, 0, 0.75, 0, -0.26, 0.1, 0, 0.22, 0.1, 0, 0.12, 0.25, 1.0, 0.45, -0.75, 0.42, 0.25, -1.05, 0, 0.12, 0.25, -1.0, 0.45, -0.75, -0.42, 0.25, -1.05], 3)); g.setIndex([0, 1, 2, 0, 3, 1, 4, 5, 2, 4, 3, 5, 6, 7, 8, 9, 11, 10]);
    const f = this.netz = new T.InstancedMesh(g, new T.MeshBasicNodeMaterial({ name: 'fliegen', side: T.DoubleSide }), n); f.frustumCulled = false; f.instanceMatrix.setUsage(T.DynamicDrawUsage); const d = new T.Color(farbe).multiplyScalar(0.8), h = new T.Color(schimmer).multiplyScalar(0.4);
    this.F = Array.from({ length: n }, (_, i) => { f.setColorAt(i, Math.random() > 0.8 ? h : d); return { p: V(0, -80, 0), v: V(), k: i % this.n, t: zw(0, 3), u: Math.random(), w: zw(0, 6.28), dw: zw(1.2, 4.5) * (i % 2 ? 1 : -1), hoch: zw(-1, 1), r: 0.9 + 1.1 * Math.random() ** 2, zieh: zw(3, 9), g: zw(0.04, 0.085), e: zw(0, 6.28), da: false }; }); this.szene.add(f);
  }
  // Gestalt fließt mit tempo (1/s) zum Ziel; sofort = ohne Weg
  fliessen(dt, tempo = 6, sofort = false) {
    const k = sofort ? 1 : 1 - Math.exp(-dt * tempo), kd = sofort ? 1 : 1 - Math.exp(-dt * 5);
    for (let i = 0; i < this.n; i++) { const z = this.ziel[i], s = this.S[i]; if (s.dicht < 0.02 && z.dicht > 0) { s.a.copy(z.a); s.b.copy(z.b); s.ra = z.ra * 0.7; s.rb = z.rb * 0.7; } const ko = z.starr ? 1 : k; s.a.lerp(z.a, ko); s.b.lerp(z.b, ko); s.ra += (z.ra - s.ra) * k; s.rb += (z.rb - s.rb) * k; s.dicht += (z.dicht - s.dicht) * kd; s.dreh += (z.dreh - s.dreh) * kd; s.kappe += (z.kappe - s.kappe) * kd; s.zug = z.zug; this.dreh[i] = (this.dreh[i] + s.dreh * dt) % 64; }
  }
  // wirr 0…1: Fliegen stieben auseinander; mitte: worum sie kreisen, wenn keine Kapsel da ist; boden(x, z)
  bild(dt, uhr, { wirr = 0, mitte, boden, licht = 1, glut = null, weit = 1.2, sicht = true }) {
    this.U.zeit.value = uhr % 600; this.U.licht.value = licht; this.U.weit.value = weit; if (mitte) this.U.kern.value.copy(mitte); if (glut) this.U.glut.value.copy(glut);
    for (const [k, H] of [['kern', this.kern], ['huelle', this.huelle]]) {
      let an = false; const { sa, sb, sc, sd } = H.A; H.lagen.forEach((la, j) => { for (let i = 0; i < this.n; i++) { const s = this.S[i], q = j * this.n + i, d = s.dicht * (1 - wirr); if (d > 0.03) an = true; sa.setXYZW(q, s.a.x, d > 0.03 ? s.a.y : -80, s.a.z, s.ra); sb.setXYZW(q, s.b.x, d > 0.03 ? s.b.y : -79.9, s.b.z, s.rb); sc.setXYZW(q, la * (1 + wirr * 0.5), i * 1.7 + j * 0.9, d, this.dreh[i] * (j % 2 ? -0.7 : 1)); sd.setXYZW(q, s.kappe, s.zug, 0, 0); } });
      H.N.visible = an && sicht; if (H.N.visible) sa.needsUpdate = sb.needsUpdate = sc.needsUpdate = sd.needsUpdate = true;
    }
    const f = this.netz; f.visible = sicht; if (!sicht) return; const M = this._M ||= new T.Matrix4(), Q = this._Q ||= new T.Quaternion(), E = this._E ||= new T.Euler(), s = V(), z = V(), x = V(), y = V();
    const G = this.S.map(q => q.dicht * (q.ra + q.rb) * (0.4 + q.a.distanceTo(q.b))), summe = G.reduce((a, b) => a + b, 0);
    this.F.forEach((q, i) => {
      if (this.tot) { q.v.y -= 9 * dt; q.v.x *= 1 - 0.8 * dt; q.v.z *= 1 - 0.8 * dt; q.p.addScaledVector(q.v, dt); const b = boden(q.p.x, q.p.z) + 0.03; if (q.p.y < b) { q.p.y = b; q.v.set(0, 0, 0); } else q.e += dt * 9; E.set(q.p.y > b + 0.05 ? q.e : 0.2, q.w, q.p.y > b + 0.05 ? q.e * 0.7 : 3); }
      else {
        if ((q.t -= dt) < 0 || !this.S[q.k]) { q.t = zw(1.2, 3.5); let w = Math.random() * summe, k = 0; while (k < this.n - 1 && (w -= G[k]) > 0) k++; if (summe > 0.01) q.k = k; }
        const c = this.S[q.k]; q.w += q.dw * dt * (1 + Math.min(4, c.dreh * 2)); q.u += q.hoch * dt * 0.5; if (q.u < 0 || q.u > 1) { q.hoch *= -1; q.u = Math.max(0, Math.min(1, q.u)); }
        const frei = c.dicht < 0.08 || summe < 0.02, r = (frei ? 0.9 + q.r * 0.6 : (c.ra + (c.rb - c.ra) * q.u) * q.r) * (1 + wirr * 2.4 * q.r); 
        if (frei && mitte) { z.set(mitte.x + Math.cos(q.w) * r, mitte.y + 0.35 * Math.sin(q.w * 1.7 + i) * r + wirr * 1.2, mitte.z + Math.sin(q.w) * r); }
        else { x.copy(c.b).sub(c.a); if (x.lengthSq() < 1e-6) x.set(0, 1, 0); x.normalize(); y.set(0.28, 0.17, 0.94).cross(x).normalize(); s.copy(x).cross(y); z.copy(c.a).lerp(c.b, q.u).addScaledVector(y, Math.cos(q.w) * r).addScaledVector(s, Math.sin(q.w) * r).addScaledVector(x, Math.sin(q.w * 0.7 + i) * 0.3 * r); z.y += wirr * 1.4 * q.r; }
        const b = boden(z.x, z.z) + 0.08; if (z.y < b) z.y = b; if (!q.da) { q.da = true; q.p.copy(z); } const k = dt > 0 ? 1 - Math.exp(-dt * q.zieh) : 0; s.copy(z).sub(q.p).multiplyScalar(k); q.p.add(s); if (dt > 0) q.v.copy(s).divideScalar(dt).clampLength(0, 9);
        E.set(Math.sin(uhr * 17 + i) * 0.5, Math.atan2(q.v.x, q.v.z), Math.sin(uhr * 23 + i * 1.3) * 0.8);
      }
      Q.setFromEuler(E); s.setScalar(q.g); f.setMatrixAt(i, M.compose(q.p, Q, s));
    });
    f.instanceMatrix.needsUpdate = true;
  }
  sterben() { this.tot = true; for (const q of this.F) q.v.add(V(zw(-1.5, 1.5), zw(0, 2), zw(-1.5, 1.5))); }
  leben() { this.tot = false; for (const q of this.F) q.da = false; for (const s of [...this.S, ...this.ziel]) s.dicht = 0; }
}
