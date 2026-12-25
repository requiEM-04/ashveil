// Dünnes Eis (Kaltfjord): runde Platten über Löchern im zugefrorenen Fjord. Wer darauf steht, hört es knacken und sieht die Risse laufen. Nach E.haelt Sekunden
//   bricht die Platte, unter Schweren (g.schwer: Erfrorene, Kettenmeister) sofort. Nach E.zu Sekunden ist sie wieder zugefroren.
//   Held im Loch: etwas Leben, er zieht sich am nächsten Rand hoch und ist E.klamm Sekunden lang klamm (langsam). Gegner im Loch sind besiegt, große verlieren viel Leben.
// Der Gastgeber rechnet die Platten, jeder Spieler holt seinen eigenen Helden selbst heraus. platten: [[x, z, r], …], teil(name): Netz aus der Datei der Insel
// (scherbe_0 … 4). Das Gelände ist darunter ausgehöhlt (Bauwerkzeug: PLATTEN).
import * as T from 'drei';
import { R } from '../physik.js?v=n0.125';
import * as toene from './toene_datei.js?v=n0.125';
import { rauschen } from './brunnen.js?v=n0.125';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, r2 = x => Math.round(x * 100) / 100;
export const E = { haelt: 1.25, schwer: 5, ruhe: 4, zu: 20, friert: 2.4, schaden: 14, klamm: 3, grossSchaden: 0.3, wasser: -0.33 };
const GANZ = 0, OFFEN = 1, PLATTE = new T.CircleGeometry(1.04, 48).rotateX(-Math.PI / 2);

export class Eis {
  constructor({ szene, welt, gegner, effekte, platten, teil }) {
    Object.assign(this, { szene, welt, gegner, effekte, teil }); this.gruppe = new T.Group(); this.gruppe.name = 'duennes_eis'; this.steuerung = null; this.imT = 0; this.uhr = 0; this.gesagt = false;
    this.P = platten.map(([x, z, r], i) => {
      const g = new T.Mesh(PLATTE, this.stoff ||= this.stoffBauen()); g.position.set(x, 0.014, z); g.scale.set(r, 1, r); g.rotation.y = i * 1.3; g.receiveShadow = true; this.gruppe.add(g);
      const c = welt.createCollider(R.ColliderDesc.cylinder(0.14, r * 1.02).setTranslation(x, -0.13, z));
      const s = [0, 1, 2, 3, 4, 0, 2].map((n, k) => { const o = teil('scherbe_' + n), a = k * 2.4 + i, q = r * (k < 2 ? 0.3 : 0.68); o.userData = { x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, a, gr: r * (0.42 + 0.14 * ((k * 7 + i) % 3)) }; o.visible = false; o.traverse(q => { if (q.isMesh) q.material = this.schollenStoff ||= this.schollenBauen(); }); this.gruppe.add(o); return o; });
      return { i, x, z, r, g, c, s, z_: GANZ, u: 0, t: 0, knackT: 0, wer: 0 };
    });
    this.rissBauen(); this.splitterBauen(); szene.add(this.gruppe);
  }
  // Dünnes Eis: fast schwarzes Wasser scheint durch, am Rand ein milchiger Saum, darin Luftblasen. Dickes Eis daneben ist blau und voller weißer Risse
  stoffBauen() {
    const { positionLocal, positionWorld, texture, vec3, float, color, mix, smoothstep, length, atan, sin } = T.TSL, m = new T.MeshStandardNodeMaterial({ name: 'duennes_eis', transparent: true, metalness: 0 }), N = rauschen(), w = positionWorld.xz, n = texture(N, w.mul(0.17)), n2 = texture(N, w.mul(0.61)), l = length(positionLocal.xz), a = atan(positionLocal.z, positionLocal.x);
    const rand = l.add(sin(a.mul(5)).mul(0.035)).add(n.r.sub(0.5).mul(0.22)), saum = smoothstep(0.62, 0.98, rand), blasen = smoothstep(0.60, 0.66, n2.b).mul(smoothstep(0.5, 0.62, n.g)), wolke = smoothstep(0.42, 0.7, n.b);
    m.colorNode = mix(mix(color('#081a22'), color('#1d4a55'), wolke.mul(0.6)), color('#a9d3dd'), saum.mul(0.75).add(blasen.mul(0.5)).clamp(0, 1)); m.roughnessNode = mix(float(0.07), float(0.5), saum); m.opacityNode = smoothstep(1.0, 0.94, l).mul(0.97);
    m.polygonOffset = true; m.polygonOffsetFactor = -1; return m;
  }
  // Schollen: oben matt gefroren, an den Bruchkanten klares, helles Eis
  schollenBauen() {
    const { positionGeometry, normalGeometry, texture, float, color, mix, smoothstep, abs } = T.TSL, m = new T.MeshStandardNodeMaterial({ name: 'scholle', metalness: 0 }), N = rauschen(), n = texture(N, positionGeometry.xz.mul(0.31)), n2 = texture(N, positionGeometry.xz.mul(1.1));
    const kante = smoothstep(0.75, 0.35, abs(normalGeometry.y)), ader = smoothstep(0.05, 0.0, abs(n.r.sub(0.5))).mul(0.55), reif = smoothstep(0.5, 0.72, n.g.mul(0.7).add(n2.b.mul(0.3)));
    m.colorNode = mix(mix(color('#1f4d5c'), color('#4f8a9b'), n.b), color('#c4e2ea'), ader.add(reif.mul(0.6)).add(kante.mul(0.45)).clamp(0, 0.9)); m.roughnessNode = mix(float(0.12), float(0.6), reif); return m;
  }
  // Eissplitter: ein Aufruf, 72 kleine Keile, die fliegen, aufschlagen und schmelzen
  splitterBauen() {
    const g = new T.ConeGeometry(0.5, 1.6, 3, 1).scale(1, 1, 0.45), m = new T.MeshStandardMaterial({ name: 'eissplitter', color: '#a8dbe8', roughness: 0.15, emissive: '#2a5a68', emissiveIntensity: 0.35, flatShading: true });
    this.splitter = new T.InstancedMesh(g, m, 72); this.splitter.frustumCulled = false; this.splitter.visible = false; this.S_ = Array.from({ length: 72 }, () => ({ p: V(), v: V(), a: new T.Euler(), w: V(), gr: 0, t: 1, dauer: 0 })); this.sNr = 0; this.gruppe.add(this.splitter);
  }
  splittern(o, r, n = 40) {
    for (let i = 0; i < n; i++) { const s = this.S_[this.sNr++ % 72], a = Math.random() * 6.283, q = r * Math.sqrt(Math.random()) * 0.8, h = 1 + 2.4 * Math.random(); s.p.set(o.x + Math.cos(a) * q, 0.05, o.z + Math.sin(a) * q); s.v.set(Math.cos(a) * h, 2.6 + 3.2 * Math.random(), Math.sin(a) * h); s.w.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7); s.gr = 0.05 + 0.1 * Math.random() ** 2; s.t = 0; s.dauer = 1.1 + 0.8 * Math.random(); }
    this.splitter.visible = true;
  }
  splitterBild(dt) {
    if (!this.splitter.visible) return; let an = 0; const O = this.o_ ||= new T.Object3D();
    this.S_.forEach((s, i) => { s.t += dt; const lebt = s.t < s.dauer; if (lebt) { an++; s.v.y -= 11 * dt; s.p.addScaledVector(s.v, dt); s.a.x += s.w.x * dt; s.a.y += s.w.y * dt; s.a.z += s.w.z * dt; if (s.p.y < 0.03 && s.v.y < 0) { s.p.y = 0.03; s.v.y *= -0.25; s.v.x *= 0.6; s.v.z *= 0.6; s.w.multiplyScalar(0.3); } } O.position.copy(s.p); O.rotation.copy(s.a); O.scale.setScalar(lebt ? s.gr * Math.min(1, (s.dauer - s.t) * 3) : 0); O.updateMatrix(); this.splitter.setMatrixAt(i, O.matrix); });
    this.splitter.instanceMatrix.needsUpdate = true; if (!an) this.splitter.visible = false;
  }
  // Risse: ein Aufruf für alle Platten. dat = Fortschritt, Saat, Radius
  rissBauen() {
    const { attribute, varying, positionGeometry, texture, vec2, vec3, float, color, mix, smoothstep, abs, fract, atan, length, max, clamp } = T.TSL, n = this.P.length, g = new T.InstancedBufferGeometry(), k = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    g.index = k.index; g.setAttribute('position', k.getAttribute('position')); g.setAttribute('normal', k.getAttribute('normal')); const ort = new Float32Array(n * 3); this.dat = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    this.P.forEach((p, i) => { ort.set([p.x, 0.03, p.z], i * 3); this.dat.setXYZ(i, 0, (i * 0.37) % 1, p.r); }); g.setAttribute('ort', new T.InstancedBufferAttribute(ort, 3)); g.setAttribute('dat', this.dat); g.instanceCount = n;
    const m = new T.MeshBasicNodeMaterial({ name: 'eisrisse', transparent: true, depthWrite: false }), d = varying(attribute('dat', 'vec3')), q = varying(positionGeometry.xz), N = rauschen(); m.polygonOffset = true; m.polygonOffsetFactor = -2;
    m.positionNode = positionGeometry.mul(vec3(attribute('dat', 'vec3').z, 1, attribute('dat', 'vec3').z)).add(attribute('ort', 'vec3'));
    const w = q.mul(d.z), l = length(q), rr = length(w), rau = texture(N, w.mul(0.21).add(d.y)), rau2 = texture(N, w.mul(0.55).add(d.y.mul(3)));
    const strahl = abs(fract(atan(q.y, q.x).div(6.2832).mul(7).add(d.y).add(rau.r.sub(0.5).mul(1.1)).add(rau2.g.sub(0.5).mul(0.22))).sub(0.5)).mul(rr).mul(0.9), ring = abs(fract(rr.mul(0.72).add(rau.g.sub(0.5).mul(2.4)).add(rau2.r.sub(0.5).mul(0.3))).sub(0.5)).mul(1.3);
    const weit = smoothstep(0, 0.22, d.x.mul(1.3).sub(l)), breit = d.x.mul(0.05).add(0.012), linie = a => smoothstep(breit, breit.mul(0.3), a), s = max(linie(strahl), linie(ring).mul(smoothstep(0.42, 0.56, rau2.b))).mul(weit);
    m.colorNode = mix(color('#e9f6fb'), color('#0a1a24'), smoothstep(0.35, 1, d.x).mul(smoothstep(0.55, 0.95, s)).mul(0.85)); m.opacityNode = clamp(s.mul(0.9).add(smoothstep(0.5, 1, d.x).mul(weit).mul(0.03)), 0, 1).mul(smoothstep(1, 0.93, l)); m.toneMapped = true;
    const o = this.risse = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; this.gruppe.add(o);
  }

  // Wie weit die Platte unter diesem Punkt schon gerissen ist (0 … 1)
  unter(p) { const q = this.P.find(q => q.z_ === GANZ && Math.abs(p.y) < 0.4 && Math.hypot(p.x - q.x, p.z - q.z) < q.r); return q ? q.u : 0; }
  glatt(p) { return this.steuerung?.glattBei?.(p.x, p.y, p.z) || 0; }
  weg() { for (const p of this.P) this.welt.removeCollider?.(p.c, false); this.gruppe.removeFromParent(); }

  brechen(p, leise = false) {
    if (p.z_ === OFFEN) return; p.z_ = OFFEN; p.t = 0; p.u = 0; p.c.setEnabled(false); p.g.visible = false; for (const s of p.s) s.visible = true; if (leise) return;
    const o = V(p.x, 0.05, p.z), F = this.effekte; this.splittern(o, p.r); F.splitter(o.clone(), { n: 40, farbe: '#a9d6e4', stoff: 'wasser', tempo: 5, richtung: V(0, 1.1, 0), dauer: 0.7, groesse: 0.09 });
    F.rauch(o.clone().setY(0.25), { n: 12, farbe: '#cfe0ea', groesse: 1.3, dauer: 1.3, tempo: 1.6 }); toene.spiele('eis_bricht', { p: o, pegel: 1.1 }); toene.spiele('wasser_wurf', { p: o, pegel: 0.7, tief: 2, nach: 0.08 });
  }
  zufrieren(p) { p.z_ = GANZ; p.u = 0; p.t = 0; p.c.setEnabled(true); p.g.visible = true; for (const s of p.s) s.visible = false; }
  zuruecksetzen() { for (const p of this.P) this.zufrieren(p); }

  // H: alle Helden [{ id, fuss, tot }], ich: der eigene { fuss, tot }
  schritt(dt, H, ich, gast) {
    this.uhr += dt;
    for (const p of this.P) {
      p.t += dt; const drauf = (q, m = 1) => Math.hypot(q.x - p.x, q.z - p.z) < p.r * m;
      if (p.z_ === GANZ) {
        if (!gast) {
          let last = 0; for (const h of H) if (!h.tot && Math.abs(h.fuss.y) < 0.3 && drauf(h.fuss, 0.95)) last += 1;
          for (const g of this.gegner.liste) if (g.aktiv && !g.tot && !g.liegt && g.zustand !== 'lauern' && Math.abs(g.p.y) < 0.4 && drauf(g.p, 0.95)) last += g.schwer ? E.schwer : 1;
          if (last) { p.u += dt * last / E.haelt; if (p.u >= 1) this.brechen(p); } else p.u = Math.max(0, p.u - dt / E.ruhe);
        }
        if (p.z_ === GANZ && p.u > 0.02 && p.u > p.alt) { if ((p.knackT -= dt) <= 0) { p.knackT = 0.34 - 0.16 * p.u; toene.spiele('eis_knackt', { p: V(p.x, 0, p.z), pegel: 0.55 + 0.5 * p.u }); } } else p.knackT = Math.min(p.knackT, 0.02); p.alt = p.u;
      } else {
        if (!gast) {
          for (const g of this.gegner.liste) if (g.aktiv && !g.tot && drauf(g.p) && g.p.y < -0.5) this.faellt(p, g);
          if (p.t > E.zu && !H.some(h => drauf(h.fuss, 1.05) && h.fuss.y < 0.3) && !this.gegner.liste.some(g => g.aktiv && !g.tot && drauf(g.p, 1.05) && g.p.y < 0.3)) this.zufrieren(p);
        }
      }
      this.bild(p);
    }
    this.dat.needsUpdate = true; this.splitterBild(dt); this.eigener(dt, ich);
  }
  // Ein Gegner im Loch: kleine sind verloren, große werden herausgezogen und verlieren viel Leben
  faellt(p, g) {
    const o = g.p.clone().setY(0); this.effekte.splitter(o, { n: 30, farbe: '#9fcede', stoff: 'wasser', tempo: 4.6, richtung: V(0, 1.2, 0), dauer: 0.8, groesse: 0.1 }); toene.spiele('wasser_wurf', { p: o, pegel: 0.8, tief: 1 });
    if (!g.w.gross) { this.gegner.sterben(g, V(0, 0, 1)); return; }
    g.leben = Math.max(1, g.leben - g.w.leben * E.grossSchaden); g.zeigen = Math.max(g.zeigen, 3); const r = this.rand(p, g.p); g.kapsel.setzen(r); g.p.copy(r); g.v.set(0, 0, 0); g.vy = 0; if (g.zustand !== 'aufstehen') { g.zustand = 'taumeln'; g.t = 2; }
  }
  // Nächste Stelle am Rand, die weder in einem anderen Loch noch im Fels liegt
  rand(p, q) {
    const a0 = Math.atan2(q.z - p.z, q.x - p.x);
    for (const k of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const x = p.x + Math.cos(a0 + k) * (p.r + 0.75), z = p.z + Math.sin(a0 + k) * (p.r + 0.75); if (this.P.some(o => o !== p && o.z_ === OFFEN && Math.hypot(x - o.x, z - o.z) < o.r + 0.3)) continue; const h = this.hoehe?.(x, z) ?? 0; if (Math.abs(h) < 0.7) return V(x, h + 0.06, z); }
    return V(p.x + Math.cos(a0) * (p.r + 0.75), 0.1, p.z + Math.sin(a0) * (p.r + 0.75));
  }
  eigener(dt, ich) {
    const S = this.steuerung; if (!S || !ich || ich.tot) { this.imT = 0; return; }
    const p = this.P.find(p => Math.hypot(ich.fuss.x - p.x, ich.fuss.z - p.z) < p.r * 1.05); if (!p || ich.fuss.y > -0.5 || S.klettern) { this.imT = 0; return; }
    if (!this.imT) { const o = ich.fuss.clone().setY(0); this.effekte.splitter(o, { n: 34, farbe: '#9fcede', stoff: 'wasser', tempo: 4.8, richtung: V(0, 1.2, 0), dauer: 0.8, groesse: 0.1 }); toene.spiele('wasser_wurf', { p: o, pegel: 0.9, tief: 1 }); }
    if ((this.imT += dt) < 0.42) return; this.imT = 0;
    const r = this.rand(p, ich.fuss), x = r.x - ich.fuss.x, z = r.z - ich.fuss.z, l = Math.hypot(x, z) || 1; this.gegner.beiTreffer?.({ schaden: E.schaden, richtung: V(x / l, 0, z / l), wucht: 0, schwer: false, von: null, ziel: null });
    S.v.set(0, 0, 0); S.vy = 0; S.blick = Math.atan2(x, z); S.klettern = { t: 0, dauer: 0.85, ziel: { x, y: r.y - ich.fuss.y + 0.12, z }, weg: { x: 0, y: 0, z: 0 } }; S.ereignis = 'kante'; S.klamm = E.klamm + 0.85;
    if (!this.gesagt) { this.gesagt = true; this.gegner.meldung = { text: 'Klamm', unter: 'Das Wasser ist eiskalt, du bist für einen Augenblick langsam' }; }
  }

  bild(p) {
    const i = p.i, auf = p.z_ === OFFEN, zu = auf ? glatt((p.t - E.zu + E.friert) / E.friert) : 0; this.dat.setX(i, auf ? 0 : 0.3 + 0.7 * p.u);
    if (!auf) return;
    p.s.forEach((s, k) => { const d = s.userData, w = this.uhr * 1.1 + d.a * 3, e = glatt(p.t / 0.5), aus = 1 - zu; s.position.set(d.x + Math.cos(d.a) * 0.12 * Math.min(1, p.t), E.wasser + 0.05 * Math.sin(w) - 0.02 + 0.28 * (1 - e) + zu * 0.3, d.z + Math.sin(d.a) * 0.12 * Math.min(1, p.t)); s.rotation.set(aus * (0.10 * Math.sin(w * 0.8) + 0.5 * (1 - e) * Math.cos(d.a)), d.a, aus * (0.09 * Math.cos(w) + 0.5 * (1 - e) * Math.sin(d.a))); s.scale.set(d.gr * (1 + zu * 0.5), 1, d.gr * (1 + zu * 0.5)); });
    if (zu > 0) { p.g.visible = true; p.g.position.y = 0.014 - 0.1 * (1 - zu); p.g.scale.set(p.r * (0.55 + 0.45 * zu), 1, p.r * (0.55 + 0.45 * zu)); } else { p.g.visible = false; p.g.scale.set(p.r, 1, p.r); }
  }

  stand() { return this.P.map(p => p.z_ === OFFEN ? -r2(Math.max(0.01, p.t)) : r2(p.u)); }
  folgen(L) { if (L) this.P.forEach((p, i) => { const e = L[i]; if (e == null) return; if (e < 0) { if (p.z_ !== OFFEN) this.brechen(p, -e > 2); p.t = -e; } else { if (p.z_ === OFFEN) this.zufrieren(p); p.u = e; } }); }
}
