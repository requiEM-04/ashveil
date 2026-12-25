// Dünnes Eis (Kaltfjord): runde Platten über Löchern im zugefrorenen Fjord. Wer darauf steht, hört es knacken und sieht die Risse laufen. Nach E.haelt Sekunden
//   bricht die Platte, unter Schweren (g.schwer: Erfrorene, Kettenmeister) sofort. Nach E.zu Sekunden ist sie wieder zugefroren.
//   Held im Loch: etwas Leben, er zieht sich am nächsten Rand hoch und ist E.klamm Sekunden lang klamm (langsam). Gegner im Loch sind besiegt, große verlieren viel Leben.
// Der Gastgeber rechnet die Platten, jeder Spieler holt seinen eigenen Helden selbst heraus. platten: [[x, z, r], …], teil(name): Netz aus der Datei der Insel
// (scherbe_0 … 4). Das Gelände ist darunter ausgehöhlt (Bauwerkzeug: PLATTEN).
//   Vierter Wert einer Platte, ihre Art: 0 dünn. 1 dick: trägt jeden, nur ein großer Gegner schlägt sie auf (aufschlagen), dann bleibt sie offen bis zuruecksetzen().
//   2 und 3 gehören zusammen, ein Tauchgang: Wer durch 2 bricht, kommt im Loch 3 hoch und umgekehrt. 3 ist immer offen. Fünfter und sechster Wert: wo man dort herausklettert.
import * as T from 'drei';
import { R } from '../physik.js?v=n0.130';
import * as toene from './toene_datei.js?v=n0.130';
import { rauschen } from './brunnen.js?v=n0.130';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x)), glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); }, r2 = x => Math.round(x * 100) / 100;
export const E = { haelt: 1.25, schwer: 5, ruhe: 4, zu: 20, friert: 2.4, schaden: 14, klamm: 3, grossSchaden: 0.3, wasser: -0.33 };
const DICK = 1, UNTEN = 3, GANZ = 0, OFFEN = 1, PLATTE = new T.CircleGeometry(1.04, 48).rotateX(-Math.PI / 2);

// Eissplitter: ein Aufruf, 160 kleine Keile, die fliegen, aufschlagen und schmelzen (auch für die dünnen Stufen auf Insel 23, steig.js)
export class Eissplitter {
  constructor(gruppe) {
    const g = new T.ConeGeometry(0.5, 1.6, 3, 1).scale(1, 1, 0.45), m = new T.MeshStandardMaterial({ name: 'eissplitter', color: '#a8dbe8', roughness: 0.15, emissive: '#2a5a68', emissiveIntensity: 0.35, flatShading: true });
    this.netz = new T.InstancedMesh(g, m, 160); this.netz.frustumCulled = false; this.netz.visible = false; this.S = Array.from({ length: 160 }, () => ({ p: V(), v: V(), a: new T.Euler(), w: V(), gr: 0, t: 1, dauer: 0 })); this.nr = 0; this.o = new T.Object3D(); gruppe.add(this.netz);
  }
  werfen(o, r, n = 40, kraft = 1, boden = o.y) {
    for (let i = 0; i < n; i++) { const s = this.S[this.nr++ % 160], a = Math.random() * 6.283, q = r * Math.sqrt(Math.random()) * 0.8, h = 1 + 2.4 * Math.random(); s.boden = boden; s.p.set(o.x + Math.cos(a) * q, o.y + 0.02, o.z + Math.sin(a) * q); s.v.set(Math.cos(a) * h * kraft, (2.6 + 3.2 * Math.random()) * kraft, Math.sin(a) * h * kraft); s.w.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7); s.gr = 0.05 + 0.1 * Math.random() ** 2; s.t = 0; s.dauer = 1.1 + 0.8 * Math.random(); }
    this.netz.visible = true;
  }
  bild(dt) {
    if (!this.netz.visible) return; let an = 0; const O = this.o;
    this.S.forEach((s, i) => { s.t += dt; const lebt = s.t < s.dauer; if (lebt) { an++; s.v.y -= 11 * dt; s.p.addScaledVector(s.v, dt); s.a.x += s.w.x * dt; s.a.y += s.w.y * dt; s.a.z += s.w.z * dt; if (s.p.y < s.boden && s.v.y < 0) { s.p.y = s.boden; s.v.y *= -0.25; s.v.x *= 0.6; s.v.z *= 0.6; s.w.multiplyScalar(0.3); } } O.position.copy(s.p); O.rotation.copy(s.a); O.scale.setScalar(lebt ? s.gr * Math.min(1, (s.dauer - s.t) * 3) : 0); O.updateMatrix(); this.netz.setMatrixAt(i, O.matrix); });
    this.netz.instanceMatrix.needsUpdate = true; if (!an) this.netz.visible = false;
  }
}

export class Eis {
  constructor({ szene, welt, gegner, effekte, platten, teil }) {
    Object.assign(this, { szene, welt, gegner, effekte, teil }); this.gruppe = new T.Group(); this.gruppe.name = 'duennes_eis'; this.steuerung = null; this.imT = 0; this.uhr = 0; this.gesagt = false;
    this.P = platten.map(([x, z, r, art = 0, ax = null, az = null], i) => {
      const g = new T.Mesh(PLATTE, art === DICK ? this.dickStoff ||= this.stoffBauen(true) : this.stoff ||= this.stoffBauen()); g.position.set(x, 0.014, z); g.scale.set(r, 1, r); g.rotation.y = i * 1.3; g.receiveShadow = true; this.gruppe.add(g);
      const c = welt.createCollider(R.ColliderDesc.cylinder(0.14, r + 0.12).setTranslation(x, -0.14, z));   // bündig und etwas breiter als das Loch: In einer Fuge am Rand blieb der Held hängen
      const s = [0, 1, 2, 3, 4, 0, 2].map((n, k) => { const o = teil('scherbe_' + n), a = k * 2.4 + i, q = r * (k < 2 ? 0.3 : 0.68); o.userData = { x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, a, gr: r * (0.42 + 0.14 * ((k * 7 + i) % 3)) }; o.visible = false; o.traverse(q => { if (q.isMesh) q.material = this.schollenStoff ||= this.schollenBauen(); }); this.gruppe.add(o); return o; });
      return { i, x, z, r, art, aus: ax == null ? null : V(ax, 0.1, az), g, c, s, z_: GANZ, u: 0, t: 0, knackT: 0, wer: 0, bleibt: false };
    });
    for (const p of this.P) if (p.art > 1) p.paar = this.P.find(q => q.art === 5 - p.art);
    this.rissBauen(); this.splitter = new Eissplitter(this.gruppe); szene.add(this.gruppe); this.zuruecksetzen();
  }
  // Dünnes Eis: fast schwarzes Wasser scheint durch, am Rand ein milchiger Saum, darin Luftblasen. Dickes Eis daneben ist blau und voller weißer Risse
  stoffBauen(dick = false) {
    const { positionLocal, positionWorld, texture, float, color, mix, smoothstep, length, atan, sin } = T.TSL, m = new T.MeshStandardNodeMaterial({ name: 'duennes_eis', transparent: true, metalness: 0 }), N = rauschen(), w = positionWorld.xz, n = texture(N, w.mul(0.17)), n2 = texture(N, w.mul(0.61)), l = length(positionLocal.xz), a = atan(positionLocal.z, positionLocal.x);
    const rand = l.add(sin(a.mul(5)).mul(0.035)).add(n.r.sub(0.5).mul(0.22)), saum = smoothstep(0.62, 0.98, rand), blasen = smoothstep(0.60, 0.66, n2.b).mul(smoothstep(0.5, 0.62, n.g)), wolke = smoothstep(0.42, 0.7, n.b);
    m.colorNode = mix(mix(color('#081a22'), color('#1d4a55'), wolke.mul(0.6)), color('#a9d3dd'), saum.mul(0.75).add(blasen.mul(0.5)).clamp(0, 1)); m.roughnessNode = mix(float(0.07), float(0.5), saum); m.opacityNode = smoothstep(1.0, 0.94, l).mul(0.97);
    if (dick) { m.name = 'dickes_eis'; const ader = smoothstep(0.035, 0.0, n2.r.sub(0.5).abs()).mul(0.5); m.colorNode = mix(mix(color('#1b4552'), color('#3f7785'), wolke), color('#bcd9e2'), saum.mul(0.8).add(ader).add(blasen.mul(0.3)).clamp(0, 1)); m.roughnessNode = mix(float(0.16), float(0.62), saum.add(ader).clamp(0, 1)); }
    m.polygonOffset = true; m.polygonOffsetFactor = -1; return m;
  }
  // Schollen: oben matt gefroren, an den Bruchkanten klares, helles Eis
  schollenBauen() {
    const { positionGeometry, normalGeometry, texture, float, color, mix, smoothstep, abs } = T.TSL, m = new T.MeshStandardNodeMaterial({ name: 'scholle', metalness: 0 }), N = rauschen(), n = texture(N, positionGeometry.xz.mul(0.31)), n2 = texture(N, positionGeometry.xz.mul(1.1));
    const kante = smoothstep(0.75, 0.35, abs(normalGeometry.y)), ader = smoothstep(0.05, 0.0, abs(n.r.sub(0.5))).mul(0.55), reif = smoothstep(0.5, 0.72, n.g.mul(0.7).add(n2.b.mul(0.3)));
    m.colorNode = mix(mix(color('#1f4d5c'), color('#4f8a9b'), n.b), color('#c4e2ea'), ader.add(reif.mul(0.6)).add(kante.mul(0.45)).clamp(0, 0.9)); m.roughnessNode = mix(float(0.12), float(0.6), reif); return m;
  }
  // Risse: ein Aufruf für alle Platten. dat = Fortschritt, Saat, Radius
  rissBauen() {
    const { attribute, varying, positionGeometry, texture, vec3, color, mix, smoothstep, abs, fract, atan, length, max, clamp } = T.TSL, n = this.P.length, g = new T.InstancedBufferGeometry(), k = new T.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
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
    const o = V(p.x, 0.05, p.z), F = this.effekte; this.splitter.werfen(o, p.r); F.splitter(o.clone(), { n: 40, farbe: '#a9d6e4', stoff: 'wasser', tempo: 5, richtung: V(0, 1.1, 0), dauer: 0.7, groesse: 0.09 });
    F.rauch(o.clone().setY(0.25), { n: 12, farbe: '#cfe0ea', groesse: 1.3, dauer: 1.3, tempo: 1.6 }); toene.spiele('eis_bricht', { p: o, pegel: 1.1 }); toene.spiele('wasser_wurf', { p: o, pegel: 0.7, tief: 2, nach: 0.08 });
  }
  zufrieren(p) { p.z_ = GANZ; p.steckt = false; p.u = 0; p.t = 0; p.c.setEnabled(true); p.g.visible = true; for (const s of p.s) s.visible = false; }
  zuruecksetzen() { this.taucht = null; for (const p of this.P) { p.bleibt = false; this.zufrieren(p); if (p.art === UNTEN) { this.brechen(p, true); p.bleibt = true; p.t = 9; } } }
  // Für große Gegner: die Platte, die eine Stelle berührt (m: Zugabe zum Radius), ganz oder offen
  platte(x, z, m = 0, offen = false) { return this.P.find(p => (p.z_ === OFFEN) === offen && p.art < 2 && Math.hypot(x - p.x, z - p.z) < p.r + m) || null; }
  // Ein großer Gegner bricht bis zur Hüfte ein: Solange er steckt, halten ihn die Schollen und man kann darauf stehen. Kommt er frei, ist es ein Loch
  einbrechen(p) { if (p.z_ !== GANZ || p.steckt) return; p.steckt = true; p.u = 1; const o = V(p.x, 0.05, p.z); this.splitter.werfen(o, p.r, 60); this.effekte.splitter(o.clone(), { n: 60, farbe: '#a9d6e4', stoff: 'wasser', tempo: 7, richtung: V(0, 1.3, 0), dauer: 0.9, groesse: 0.12 }); toene.spiele('eis_bricht', { p: o, pegel: 1.3 }); toene.spiele('wasser_wurf', { p: o, pegel: 1.1, tief: 5, nach: 0.06 }); }
  freigeben(p) { if (!p.steckt) return; p.steckt = false; this.brechen(p); }
  // Schlag aufs Eis: alles Dünne im Kreis bricht. dick: auch die dicken Platten, sie bleiben offen
  aufschlagen(x, z, r, dick = false) { let n = 0; for (const p of this.P) if (p.z_ === GANZ && p.art < 2 && !p.steckt && (p.art !== DICK || dick) && Math.hypot(x - p.x, z - p.z) < p.r + r) { this.brechen(p); if (p.art === DICK) p.bleibt = true; n++; } return n; }

  // H: alle Helden [{ id, fuss, tot }], ich: der eigene { fuss, tot }
  schritt(dt, H, ich, gast) {
    this.uhr += dt; this.gast = gast;
    for (const p of this.P) {
      p.t += dt; const drauf = (q, m = 1) => Math.hypot(q.x - p.x, q.z - p.z) < p.r * m;
      if (p.z_ === GANZ) {
        if (!gast) {
          let last = 0; for (const h of H) if (!h.tot && Math.abs(h.fuss.y) < 0.3 && drauf(h.fuss, 0.95)) last += 1;
          for (const g of this.gegner.liste) if (g.aktiv && !g.tot && !g.liegt && g.zustand !== 'lauern' && Math.abs(g.p.y) < 0.4 && drauf(g.p, 0.95)) last += g.schwer ? E.schwer : 1;
          if (p.steckt) p.u = 1; else if (last && p.art !== DICK) { p.u += dt * last / E.haelt; if (p.u >= 1) this.brechen(p); } else p.u = Math.max(0, p.u - dt / E.ruhe);
        }
        if (p.z_ === GANZ && p.u > 0.02 && p.u > p.alt) { if ((p.knackT -= dt) <= 0) { p.knackT = 0.34 - 0.16 * p.u; toene.spiele('eis_knackt', { p: V(p.x, 0, p.z), pegel: 0.55 + 0.5 * p.u }); } } else p.knackT = Math.min(p.knackT, 0.02); p.alt = p.u;
      } else {
        if (!gast) {
          for (const g of this.gegner.liste) if (g.aktiv && !g.tot && drauf(g.p) && g.p.y < -0.5) this.faellt(p, g);
          if (p.paar && p.paar.z_ === GANZ && H.some(h => !h.tot && drauf(h.fuss) && h.fuss.y < -0.5)) this.brechen(p.paar);
          if (p.t > E.zu && !p.bleibt && !H.some(h => drauf(h.fuss, 1.05) && h.fuss.y < 0.3) && !this.gegner.liste.some(g => g.aktiv && !g.tot && drauf(g.p, 1.05) && g.p.y < 0.3)) this.zufrieren(p);
        }
      }
      this.bild(p);
    }
    this.dat.needsUpdate = true; this.splitter.bild(dt); this.eigener(dt, ich);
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
    const auf = this.taucht === p; this.taucht = null;
    if (p.paar && !auf) {   // Tauchgang: unter dem Rumpf hindurch zum anderen Loch
      const q = this.taucht = p.paar; if (q.z_ === GANZ && !this.gast) this.brechen(q); this.gegner.beiTreffer?.({ schaden: E.schaden / 2, richtung: V(0, 0, 1), wucht: 0, schwer: false, von: null, ziel: null });
      S.v.set(0, 0, 0); S.vy = 0; S.klettern = { t: 0, dauer: 1.15, ziel: { x: q.x - ich.fuss.x, y: Math.min(-0.1, -1.25 - ich.fuss.y), z: q.z - ich.fuss.z }, weg: { x: 0, y: 0, z: 0 } }; toene.spiele('wasser_wurf', { p: ich.fuss.clone().setY(0), pegel: 0.5, tief: 5 }); return;
    }
    const r = p.aus && auf ? p.aus.clone() : this.rand(p, auf ? { x: p.x + (p.x - (p.paar?.x ?? p.x)), z: p.z + (p.z - (p.paar?.z ?? p.z)) } : ich.fuss), x = r.x - ich.fuss.x, z = r.z - ich.fuss.z, l = Math.hypot(x, z) || 1; if (!auf) this.gegner.beiTreffer?.({ schaden: E.schaden, richtung: V(x / l, 0, z / l), wucht: 0, schwer: false, von: null, ziel: null });
    S.v.set(0, 0, 0); S.vy = 0; S.blick = Math.atan2(x, z); S.klettern = { t: 0, dauer: 0.85, ziel: { x, y: r.y - ich.fuss.y + 0.12, z }, weg: { x: 0, y: 0, z: 0 } }; S.ereignis = 'kante'; S.klamm = E.klamm + 0.85;
    if (!this.gesagt) { this.gesagt = true; this.gegner.meldung = { text: 'Klamm', unter: 'Das Wasser ist eiskalt, du bist für einen Augenblick langsam' }; }
  }

  bild(p) {
    const i = p.i, auf = p.z_ === OFFEN, zu = auf && !p.bleibt ? glatt((p.t - E.zu + E.friert) / E.friert) : 0; this.dat.setX(i, auf || p.art === DICK ? 0 : 0.3 + 0.7 * p.u);
    if (!auf) return;
    p.s.forEach((s, k) => { const d = s.userData, w = this.uhr * 1.1 + d.a * 3, e = glatt(p.t / 0.5), aus = 1 - zu; s.position.set(d.x + Math.cos(d.a) * 0.12 * Math.min(1, p.t), E.wasser + 0.05 * Math.sin(w) - 0.02 + 0.28 * (1 - e) + zu * 0.3, d.z + Math.sin(d.a) * 0.12 * Math.min(1, p.t)); s.rotation.set(aus * (0.10 * Math.sin(w * 0.8) + 0.5 * (1 - e) * Math.cos(d.a)), d.a, aus * (0.09 * Math.cos(w) + 0.5 * (1 - e) * Math.sin(d.a))); s.scale.set(d.gr * (1 + zu * 0.5), 1, d.gr * (1 + zu * 0.5)); });
    if (zu > 0) { p.g.visible = true; p.g.position.y = 0.014 - 0.1 * (1 - zu); p.g.scale.set(p.r * (0.55 + 0.45 * zu), 1, p.r * (0.55 + 0.45 * zu)); } else { p.g.visible = false; p.g.scale.set(p.r, 1, p.r); }
  }

  stand() { return this.P.map(p => p.z_ === OFFEN ? -r2(Math.max(0.01, p.t)) : p.steckt ? 2 : r2(p.u)); }
  folgen(L) { if (L) this.P.forEach((p, i) => { const e = L[i]; if (e == null) return; if (e < 0) { if (p.z_ !== OFFEN) this.brechen(p, -e > 2); p.t = -e; p.bleibt = p.art === DICK || p.art === UNTEN; } else { if (p.z_ === OFFEN) this.zufrieren(p); if (e > 1.5) this.einbrechen(p); else p.steckt = false; p.u = Math.min(1, e); } }); }
}
