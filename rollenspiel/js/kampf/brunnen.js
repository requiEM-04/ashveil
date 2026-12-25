// Der erste Brunnen (Akt II, Insel 11): kein Gegner zum Totschlagen, sondern drei Siegel aus faulem Wachs, die das Wasser halten.
//   siegel[0], siegel[1]  hängen außen (Wasserturm, Pavillon), Reihenfolge frei. Bricht eines, läuft dort das Wasser wieder: der Lauf führt
//                         über den Boden zum Becken und zeigt damit den Weg.
//   siegel mit herz       im Brunnenhof vor dem Zulauf; hält fast alles aus, solange außen noch eines hängt.
// Aus jedem Siegel steigen Fliegen: Wer in der Nähe ist, bekommt einen Schwarm auf seinen Platz geschickt (Kreis warnt, dann bleibt eine
// Wolke stehen). Bricht das Herz, kommt mit dem Wasser heraus, was darin lag (marker.boss.endwelle, eine Gruppe in kampf/gegner.js).
// Ist sie besiegt, wird das Becken von der Mitte her klar, das schweflige Licht geht aus und das helle an.
// Eine eigene Ziele-Gruppe (kampf/ziele.js) wie die Apsis. Rechnen: allein oder Gastgeber; Gäste zeigen den Stand (gb im Gegner-Stand,
// netz/gegnernetz.js) und schicken Treffer als Aktion mit gb. Modell: modelle/wadi/siegel.glb (region2/werkzeug/wadi_bau.py).
// marker.boss: { art: 'brunnen', datei, titel, mitte, wasser (Höhe des Beckens), endwelle, auftauchen ([[x, y, z], …] für ihren Ersten), merke, nahe (m), siegel: [{ p, blick, liegt, gr,
//   gruppe (Wache, wacht mit auf), name, leben, herz, lauf: [[x, y | null, z, breite?], …] (null: Boden suchen) }] }
import { werkstoffe, werkstoffeBereit } from '../werkstoffe.js?v=n0.125';
import * as T from 'drei';
import { R, NUR_WELT } from '../physik.js?v=n0.125';
import * as toene from './toene_datei.js?v=n0.125';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const r2 = x => +(+x).toFixed(2);
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const glatt = t => { t = klemm(t, 0, 1); return t * t * (3 - 2 * t); };
const wuerfel = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const ORDNER = new URL('../../../modelle/', import.meta.url).href;

export const W = {
  titel: 'Die faulen Siegel', leben: 240, mehrSpieler: 0.5, herzSchutz: 0.1, nahe: 17, loslassen: 30,
  schwarm: { erst: 2.5, pause: 6.0, herzPause: 4.8, warn: 1.3, r: 2.0, dauer: 2.6, takt: 0.8, schaden: 5 },
  bruch: 1.7, klar: 6.5, tempo: 7, warten: 60, atem: 6,
};
const ZUSTAND = ['ruht', 'wach', 'bruch', 'welle', 'klar', 'fertig'];
const FLIEGEN = 44, WOLKEN = 4, SCHWEFEL = '#c8d43a', DUNST = '#4a4a1c';
// Meldungen [Text, darunter]; andere Inseln mit Siegeln bringen ihre eigenen mit (get worte, gaerten.js)
const WORTE = {
  wach: ['Die faulen Siegel', 'Faules Wachs hält das Wasser auf. Schlag es ab'], schutz: ['Das Wachs wächst nach', n => n > 1 ? 'Erst die beiden Siegel oben am Rand' : 'Erst das letzte Siegel oben am Rand'],
  bruch: ['Ein Siegel ist gebrochen', n => n ? 'Noch eines hängt außen, eines unten im Hof' : 'Folge dem Wasser in den Hof'], welle: ['Was im Wasser lag', 'Es kommt mit dem Wasser heraus'], klar: ['Der Brunnen ist frei', 'Das Wasser wird klar'],
};

// Rauschen für Wellen und Schaum, kachelbar, für alle Wasserflächen (rg: Steigung, b: Höhe, a: feiner)
let RAUSCHEN = null;
export function rauschen() {
  if (RAUSCHEN) return RAUSCHEN;
  const n = 128, h = [new Float32Array(n * n), new Float32Array(n * n)];
  const fuellen = (z, saat, erst) => { for (let o = 0, g = erst, a = 1; o < 3; o++, g *= 2, a *= 0.5) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = i / n * g, y = j / n * g, X = Math.floor(x), Y = Math.floor(y), u = glatt(x - X), v = glatt(y - Y), w = (p, q) => wuerfel((p % g) + (q % g) * 57.3 + saat + o * 911);
    z[j * n + i] += a * ((w(X, Y) * (1 - u) + w(X + 1, Y) * u) * (1 - v) + (w(X, Y + 1) * (1 - u) + w(X + 1, Y + 1) * u) * v);
  } };
  fuellen(h[0], 3, 6); fuellen(h[1], 77, 12);
  const d = new Uint8Array(n * n * 4), H = (i, j) => h[0][((j + n) % n) * n + (i + n) % n], b = x => klemm(Math.round(x), 0, 255);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4; d[k] = b(127.5 + (H(i - 1, j) - H(i + 1, j)) * 420); d[k + 1] = b(127.5 + (H(i, j - 1) - H(i, j + 1)) * 420); d[k + 2] = b(H(i, j) / 1.75 * 255); d[k + 3] = b(h[1][j * n + i] / 1.75 * 255); }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return RAUSCHEN = t;
}

export class Brunnen {
  constructor({ szene, welt, gegner, effekte, marker, karte = null, hoehe }) {
    Object.assign(this, { szene, welt, gegner, effekte, hoehe });
    this.fx = effekte;               // start.js: Effekte ohne Netz-Spiegel
    this.Z = effekte.zeichen;
    this.M = marker; this.karte = karte;
    this.mitte = V(...marker.mitte);
    this.netz = null; this.element = () => null; this.spieler = 1;   // setzt start.js
    this.handles = new Map(); this.liste = []; this.alle = []; this.ziel = {};
    this.uhr = 0; this.bild_ = 0; this.nr = 0; this.ruheBis = 0;
    this.gruppe = new T.Group(); this.gruppe.name = 'brunnen';
  }

  async laden(loader) {
    const s = werkstoffe((await loader.loadAsync(ORDNER + this.M.datei)).scene, this.M.datei.split('/').pop());
    await werkstoffeBereit();
    const kopie = n => { const k = s.getObjectByName(n).clone(true); k.position.set(0, 0, 0); k.quaternion.identity(); k.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); return k; };
    this.S = this.M.siegel.map((m, i) => {
      const g = new T.Group(); g.position.set(...m.p); g.scale.setScalar(m.gr ?? 1);
      if (m.liegt) g.rotation.set(-Math.PI / 2, 0, m.blick ?? 0); else g.rotation.y = m.blick ?? 0;
      const ganz = kopie('siegel'), rest = kopie('siegel_rest'), mats = []; rest.visible = false; g.add(ganz, rest);
      ganz.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive ||= new T.Color(); mats.push(o.material); } });
      this.gruppe.add(g);
      const vorn = m.liegt ? V(0, 1, 0) : V(Math.sin(m.blick ?? 0), 0, Math.cos(m.blick ?? 0)), p = V(...m.p);
      const w = { standhaft: true, titel: W.titel, xp: 0, boss: true, leben: m.leben ?? W.leben };
      const z = { name: 'siegel_' + i, gruppe: this, art: 'siegel', w, p: p.clone().setY(p.y - (m.liegt ? 0.15 : 1)), rumpf: p.clone(), kopf: p.clone().addScaledVector(V(0, 1, 0), 0.5), radius: 0.95 * (m.gr ?? 1), wand: !m.liegt, tot: false, leuchten: 0, wert: 0, voll: 0 };
      this.ziel[z.name] = z; this.alle.push(z);
      return { i, m, g, ganz, rest, mats, p, vorn, z, c: null, schwarmT: W.schwarm.erst + i, riss: false, lauf: null, laufM: 0, puls: i * 2.1 };
    });
    this.lichter = Object.fromEntries((this.karte?.lichter || []).filter(l => l.name).map(l => [l.name, l]));
    this.wasserBauen(); this.fliegenBauen(); this.leisteBauen();
    this.kreise = Array.from({ length: WOLKEN }, () => this.Z?.neu({ art: 'warn', r: W.schwarm.r, farbe: '#a8b52a' }) || {});
    this.szene.add(this.gruppe);
    this.zuruecksetzen(true);
    return this;
  }

  // ---------- Wasser: Becken (faul → klar), Läufe über den Boden, Schleier von den Schalen ----------
  wasserBauen() { this.zeit = T.TSL.uniform(0); this.klar = T.TSL.uniform(0); this.beckenBauen(rauschen()); this.flussBauen(rauschen()); this.schleierBauen(); }
  beckenBauen(N) {
    const { positionWorld, texture, vec2, vec3, float, color, mix, smoothstep, length, abs, transformNormalToView } = T.TSL, { zeit, klar } = this, M = this.mitte;
    // Becken: Stern wie der Rand (region2/werkzeug wadi_bau.py brunnen_becken)
    const f = new T.Shape(), R0 = 4.62; for (let i = 0; i <= 16; i++) { const r = i % 2 ? R0 * 0.7654 : R0, a = i * Math.PI / 8; f[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const m = new T.MeshStandardNodeMaterial({ name: 'brunnenwasser', transparent: true, metalness: 0 });
    const q = positionWorld.xz.sub(vec2(M.x, M.z)), d = length(q), n1 = texture(N, q.mul(0.16).add(vec2(zeit.mul(0.013), zeit.mul(-0.009)))), n2 = texture(N, vec2(q.y, q.x).mul(0.33).add(vec2(zeit.mul(-0.021), zeit.mul(0.017))));
    const rein = smoothstep(0.0, 1.1, klar.sub(d).add(n1.b.sub(0.5).mul(1.6)));
    const haut = smoothstep(0.42, 0.62, n1.b.mul(0.75).add(n2.a.mul(0.25)).add(d.mul(0.018))), ader = smoothstep(0.05, 0.0, abs(n1.b.sub(0.5)));
    const front = smoothstep(0.0, 0.35, rein).mul(smoothstep(1.0, 0.55, rein));
    m.colorNode = mix(mix(color('#15180a'), color('#4f4b18'), haut), color('#0f4a4c'), rein).add(color('#b9e4dc').mul(front).mul(0.5));
    m.emissiveNode = color(SCHWEFEL).mul(ader.mul(0.2).add(float(1).sub(haut).mul(0.02))).mul(float(1).sub(rein)).add(color('#1c8f8b').mul(rein).mul(0.05));
    m.opacityNode = mix(float(0.97), float(0.66), rein);
    m.roughnessNode = mix(mix(float(0.18), float(0.62), haut), float(0.07), rein);
    m.normalNode = transformNormalToView(vec3(n1.r.add(n2.r).sub(1).mul(mix(float(0.35), float(1), rein)), 1.9, n1.g.add(n2.g).sub(1).mul(mix(float(0.35), float(1), rein))).normalize());
    this.becken = new T.Mesh(new T.ShapeGeometry(f).rotateX(-Math.PI / 2), m); this.becken.position.set(M.x, this.M.wasser, M.z); this.becken.receiveShadow = true; this.gruppe.add(this.becken);
  }
  // Fließendes Wasser: uv.x quer −1…1, uv.y Weg in m, steil 0…1 (fällt: weißer und dichter). rein: Anteil klares Wasser (TSL), sonst alles klar
  flussBauen(N, rein = null) {
    const { uv, attribute, texture, vec2, vec3, float, color, mix, smoothstep, abs, min, transformNormalToView } = T.TSL, { zeit } = this;
    const l = this.fluss = new T.MeshStandardNodeMaterial({ name: 'brunnenlauf', transparent: true, depthWrite: false, side: T.DoubleSide, metalness: 0 });
    const u = uv(), steil = attribute('steil', 'float'), eile = mix(float(1.5), float(4.2), steil);
    const s1 = texture(N, vec2(u.x.mul(0.21), u.y.mul(mix(float(0.22), float(0.09), steil)).sub(zeit.mul(eile).mul(0.2)))), s2 = texture(N, vec2(u.x.mul(0.47).add(0.3), u.y.mul(0.31).sub(zeit.mul(eile).mul(0.29))));
    const straehne = smoothstep(0.36, 0.74, s1.b.mul(0.6).add(s2.a.mul(0.4))), schaum = straehne.mul(steil.mul(0.75).add(0.16)).add(smoothstep(0.62, 0.95, abs(u.x)).mul(0.22));
    const saum = smoothstep(1.0, 0.62, abs(u.x).add(s1.a.sub(0.5).mul(0.5)));
    const klares = mix(color('#143c3d'), color('#dcebe6'), schaum), dicht = mix(float(0.62), straehne.mul(0.72).add(0.12), steil);
    l.colorNode = rein ? mix(mix(color('#4a3c1e'), color('#b39c68'), schaum), klares, rein) : klares;   // trüb: Lehm und Staub
    l.opacityNode = min(saum.mul(rein ? mix(dicht.mul(1.35).add(0.08), dicht, rein) : dicht), rein ? mix(float(0.95), float(0.88), rein) : float(0.88));
    l.roughnessNode = mix(float(0.09), float(0.5), schaum);
    l.normalNode = transformNormalToView(vec3(s1.r.sub(0.5).add(s2.r.sub(0.5)).mul(1.4), 1.6, s1.g.sub(0.5).add(s2.g.sub(0.5)).mul(1.4)).normalize());
  }
  schleierBauen() {
    const l = this.fluss, M = this.mitte;
    // Schleier der Brunnensäule: Umriss [Radius, Höhe über dem Hofboden], erst am Ende sichtbar
    this.schleier = new T.Group(); this.schleier.visible = false; this.gruppe.add(this.schleier);
    for (const [P, k] of [[[[0.02, 3.42], [0.16, 3.5], [0.34, 3.36], [0.5, 3.05]], 14], [[[0.56, 3.02], [0.7, 2.86], [0.8, 2.4], [0.84, 1.86]], 18], [[[1.36, 1.84], [1.5, 1.7], [1.6, 1.2], [1.66, 0.28]], 26]]) {
      const reihen = Array.from({ length: k + 1 }, (_, i) => { const a = i / k * Math.PI * 2; return P.map(([r, y]) => V(Math.cos(a) * r, y, Math.sin(a) * r)); });
      const g = this.netzAus(reihen[0].map((_, j) => reihen.map(z => z[j])), (i, j) => [Math.sin(j / k * Math.PI * 6) * 0.55, i * 0.5], () => 1);
      const o = new T.Mesh(g, l); o.position.copy(M); o.renderOrder = 2; this.schleier.add(o);
    }
  }
  // Z[i][j]: Punkte (i längs, j quer) → Geometrie; uv(i, j), steil(i)
  netzAus(Z, uvVon, steilVon) {
    const n = Z.length, m = Z[0].length, p = [], u = [], s = [], I = [];
    Z.forEach((z, i) => z.forEach((q, j) => { p.push(q.x, q.y, q.z); u.push(...uvVon(i, j)); s.push(steilVon(i)); }));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; I.push(a, a + 1, a + m + 1, a, a + m + 1, a + m); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('steil', new T.Float32BufferAttribute(s, 1)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  // Lauf eines Siegels: alle 0,3 m ein Punkt, die Höhe sucht ein Strahl nach unten (erst, wenn die Kollision der Karte steht)
  laufBauen(S) {
    if (S.lauf || !S.m.lauf) return;
    const L = S.m.lauf, P = []; let y = L[0][1] ?? S.p.y;
    const boden = (x, z) => { const t = this.welt.castRay(new R.Ray({ x, y: y + 0.45, z }, { x: 0, y: -1, z: 0 }), 14, true, undefined, NUR_WELT); return t ? y + 0.45 - (t.timeOfImpact ?? t.toi) : this.hoehe(x, z); };
    for (let i = 0; i < L.length - 1; i++) {
      const [x0, y0, z0, b0 = 0.5] = L[i], [x1, y1, z1, b1 = 0.5] = L[i + 1], w = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(Math.max(w, y0 != null && y1 != null ? Math.abs(y1 - y0) : 0) / 0.3));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, hier = y0 != null && y1 != null ? y0 + (y1 - y0) * t : boden(x, z), neu = Math.min(hier, y + 0.12), b = (b0 + (b1 - b0) * t) * (0.88 + 0.24 * wuerfel(P.length));
        if (P.length && y - neu > 0.12) P.push({ x: x - (x1 - x0) / (w || 1) * 0.06, y: y + 0.035, z: z - (z1 - z0) / (w || 1) * 0.06, b });   // Kante: oben noch einmal, dann senkrecht
        P.push({ x, y: neu + 0.035, z, b }); y = neu;
      }
    }
    let weg = 0; const Z = [], wege = [], st = [];
    P.forEach((p, i) => {
      const a = P[Math.max(0, i - 2)], c = P[Math.min(P.length - 1, i + 2)], dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz) || 1, v = P[Math.max(0, i - 1)];
      const h = Math.hypot(p.x - v.x, p.z - v.z), f = Math.abs(p.y - v.y); weg += Math.hypot(h, f); wege.push(weg); st.push(klemm((f / (h + 0.02) - 0.35) / 1.2, 0, 1));
      Z.push([-1, -0.33, 0.33, 1].map(q => V(p.x - dz / l * p.b * q, p.y - (Math.abs(q) > 0.9 ? 0.02 : 0), p.z + dx / l * p.b * q)));
    });
    const o = new T.Mesh(this.netzAus(Z, (i, j) => [-1 + j * 2 / 3, wege[i]], i => Math.max(st[i], st[i + 1] ?? 0)), this.fluss);
    o.name = 'lauf_' + S.i; o.renderOrder = 1; o.receiveShadow = true; this.gruppe.add(o); S.lauf = o; S.wege = wege; S.bahn = P;
    o.geometry.setDrawRange(0, 0); o.visible = false;
  }
  laufStellen(S, m) {
    S.laufM = m; if (!S.lauf) return;
    let n = 0; while (n < S.wege.length && S.wege[n] < m) n++;
    S.spitze = Math.min(n, S.wege.length - 1); S.lauf.geometry.setDrawRange(0, Math.max(0, n - 1) * 18); S.lauf.visible = n > 1;   // leer gar nicht zeichnen
  }

  // ---------- Fliegen: eine Instanzwolke, je Siegel ein Teil, dazu die geschickten Schwärme ----------
  fliegenBauen() {
    const n = (this.S.length + WOLKEN) * FLIEGEN, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, -0.5, 1, 0, -0.5, 0, 0.1, 0.9, 0, -0.45, -0.7, 0, 0.45, -0.7, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 3, 4, 5]);
    const m = new T.MeshBasicNodeMaterial({ name: 'fliegen', side: T.DoubleSide });
    const f = this.fliegen = new T.InstancedMesh(g, m, n); f.name = 'fliegen'; f.frustumCulled = false; f.castShadow = false; f.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const dunkel = new T.Color('#0b0c06'), hell = new T.Color(SCHWEFEL).multiplyScalar(1.5);
    for (let i = 0; i < n; i++) f.setColorAt(i, wuerfel(i + 0.3) > 0.86 ? hell : dunkel);
    this.gruppe.add(f);
  }
  fliegenBild() {
    const f = this.fliegen, M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), p = V(), s = V(), t = this.uhr; let k = 0;
    const setze = (gr) => { s.setScalar(gr); if (gr > 0) { E.set(wuerfel(k) * 6, t * 3 + k, Math.sin(t * 9 + k)); Q.setFromEuler(E); } f.setMatrixAt(k, M.compose(p, Q, s)); };
    for (const S of this.S) {
      const da = !S.z.tot, nah = this.zustand === 'wach' ? 1 : 0.6;
      for (let i = 0; i < FLIEGEN; i++, k++) {
        if (!da) { p.set(0, -80, 0); setze(0); continue; }
        const a = wuerfel(k) * 6.28 + t * (0.7 + wuerfel(k + 0.5) * 1.8) * (k % 2 ? 1 : -1), r = (0.35 + wuerfel(k + 0.7) * 1.25) * (S.m.gr ?? 1), h = Math.sin(t * (1.1 + wuerfel(k + 0.2)) + k * 1.7);
        p.copy(S.p).addScaledVector(S.vorn, 0.35 + 0.75 * wuerfel(k + 0.9) + 0.2 * Math.sin(t * 2.3 + k));
        if (S.m.liegt) { p.x += Math.cos(a) * r; p.z += Math.sin(a) * r; p.y += h * 0.3; } else { p.x += Math.cos(a) * r * S.vorn.z + h * 0.1; p.z -= Math.cos(a) * r * S.vorn.x; p.y += Math.sin(a) * r * 0.9; }
        setze((0.026 + 0.022 * wuerfel(k + 0.1)) * (0.8 + nah * 0.4));
      }
    }
    for (let w = 0; w < WOLKEN; w++) {
      const C = this.wolken[w];
      for (let i = 0; i < FLIEGEN; i++, k++) {
        if (!C) { p.set(0, -80, 0); setze(0); continue; }
        const A = W.schwarm, u = klemm((C.t / A.warn - wuerfel(k + 0.4) * 0.35) / 0.65, 0, 1), aus = klemm((A.warn + A.dauer + 0.6 - C.t) / 0.6, 0, 1);
        const a = wuerfel(k) * 6.28 + t * (1.4 + 2.2 * wuerfel(k + 0.5)), r = A.r * 0.92 * Math.sqrt(wuerfel(k + 0.7)), y = 0.25 + 1.7 * wuerfel(k + 0.9) + 0.22 * Math.sin(t * 3.1 + k);
        const zx = C.p.x + Math.cos(a) * r, zy = C.p.y + y, zz = C.p.z + Math.sin(a) * r, v = u * u * (3 - 2 * u);
        p.set(C.von.x + (zx - C.von.x) * v + Math.sin(k + t * 4) * 0.5 * (1 - v) * u, C.von.y + (zy - C.von.y) * v + Math.sin(v * Math.PI) * 1.4, C.von.z + (zz - C.von.z) * v + Math.cos(k * 1.3 + t * 4) * 0.5 * (1 - v) * u);
        setze(0.045 * aus * (u > 0 ? 1 : 0.4));
      }
    }
    f.instanceMatrix.needsUpdate = true;
  }

  // ---------- Leiste oben in der Mitte (wie bei der Apsis: Name, Last der Siegel, je Siegel ein Punkt) ----------
  leisteBauen() {
    const d = document.createElement('div'); d.id = 'bossleiste';
    d.innerHTML = `<span>${this.M.titel || W.titel}</span><b><i class="nach"></i><i class="wert"></i></b><div class="punkte"><u>Siegel ${this.S.map(S => `<q data-t="${S.z.name}"></q>`).join('')}</u></div>`;
    document.body.appendChild(d);
    this.leiste = d; this.leisteWert = d.querySelector('.wert'); this.leisteNach = d.querySelector('.nach'); this.punkte = [...d.querySelectorAll('q')];
    this.anzeige = this.nach = 1;
  }

  zuruecksetzen(erst = false) {
    this.zustand = 'ruht'; this.zt = 0; this.kampf = false; this.wolken = []; this.fernT = 0; this.warteT = 0; this.gewartet = false; this.geruht = false;
    const mal = this.mal();
    for (const S of this.S) {
      const z = S.z; z.tot = false; z.voll = z.wert = (S.m.leben ?? W.leben) * mal; z.leuchten = 0; S.riss = false; S.schwarmT = W.schwarm.erst + S.i * 0.7;
      S.ganz.visible = true; S.rest.visible = false; this.laufStellen(S, 0);
      if (!S.c) {
        const g = S.m.gr ?? 1, q = S.g.quaternion, b = S.vorn.clone().multiplyScalar(0.04).add(S.p);
        S.c = this.welt.createCollider(R.ColliderDesc.cuboid(0.93 * g, 0.93 * g, 0.2).setTranslation(b.x, b.y, b.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
        this.handles.set(S.c.handle, { puppe: z, teil: 'rumpf' });
      }
    }
    this.lichtStellen(0); this.schleier.visible = false; this.klar.value = -1.2;
    if (this.karte) this.karte[this.M.merke] = false;
    this.leiste.classList.remove('an'); this.anzeige = this.nach = 1;
    this.zieleNachfuehren();
  }

  // ---------- Hilfen ----------
  get gast() { return this.netz?.rolle === 'gast'; }
  get besiegt() { return this.zustand === 'klar' || this.zustand === 'fertig'; }
  get worte() { return WORTE; }
  get ort() { return this.mitte; }                      // hier kommt die Welle
  get alleAuf() { return this.S.every(S => S.z.tot); }
  laeuft(S) { return S.z.tot; }                          // fließt hier das Wasser?
  melden(w, n) { const [text, unter] = this.worte[w]; this.gegner.meldung = { text, unter: typeof unter === 'function' ? unter(n) : unter }; }
  get aussen() { return this.S.filter(S => !S.m.herz && !S.z.tot).length; }
  mal() { return 1 + W.mehrSpieler * Math.max(0, this.spieler - 1); }
  setze(z) { if (this.zustand !== z) { this.zustand = z; this.zt = 0; } }
  welle() { return this.gegner.gruppen?.[this.M.endwelle] || null; }
  // Flächenschläge brechen das letzte Siegel oft nebenbei. Die Welle wartet, bis die Wache davor besiegt ist, sonst stehen acht Gegner zugleich
  // um den Helden. Nach W.warten Sekunden Kampf kommt sie trotzdem, falls einer der Wache irgendwo feststeckt.
  wacheSteht(dt) {
    const G = this.gegner.gruppen?.[this.S.find(S => S.m.herz)?.m.gruppe];
    if (!G || G.zustand === 'besiegt') return false;
    this.gewartet = true;   // danach W.atem Sekunden zum Durchatmen: der Schild beginnt nach 6 s ohne Treffer zu laden
    this.warteT = G.zustand === 'kampf' ? this.warteT + dt : 0;
    return this.warteT < W.warten;
  }
  // Bis das Wasser bricht, schläft die Welle: unsichtbar und nicht zu treffen. Sonst weckt sie ein Flächenschlag mitten im Kampf mit der Wache.
  welleRuht() { const G = this.welle(); if (G?.glieder.some(g => g.aktiv)) { for (const g of G.glieder) this.gegner.schlafen(g); G.zustand = 'lauern'; } }
  // Die Leiber stehen aus dem Becken auf (liegt, wasser), wer nicht liegt, kommt im Schwall
  welleKommt(G) {
    this.gegner.meldung = { text: G.titel || this.worte.welle[0], unter: this.worte.welle[1] };
    // Der Erste kommt dort heraus, wo gerade kein Held steht (M.auftauchen): nach dem letzten Siegel steht man sonst genau auf seinem Platz
    const H = this.H.filter(h => !h.tot), weit = ([x, , z]) => Math.min(...H.map(h => Math.hypot(h.fuss.x - x, h.fuss.z - z)));
    if (this.M.auftauchen && H.length) G.glieder[0].platz.p.set(...this.M.auftauchen.reduce((a, b) => (weit(b) > weit(a) ? b : a)));
    this.gegner.lauern(G);
    for (const g of G.glieder) if (!g.liegt) {
      const p = g.p.clone(); p.y += 0.9;
      this.fx.splitter?.(p, { n: 60, farbe: '#8fa3a0', tempo: 4.2, richtung: V(0, 1, 0), dauer: 0.9, groesse: 0.09, stoff: 'wasser' });
      this.fx.rauch?.(p, { n: 14, farbe: '#9aa9a6', groesse: 1.3, dauer: 1.3, tempo: 1.6 });
      toene.spiele('wasser_explosion', { p, pegel: 0.8, tief: 3 });
    }
    this.gegner.gruppeWecken(G);
  }
  // u: 0 faul … 1 klar. Lichter der Karte (elbfurt.js multipliziert mit an): becken → becken_klar, je Siegel eines mit seinem Namen
  lichtStellen(u) {
    const L = this.lichter; if (L.becken) L.becken.an = 1 - u; if (L.becken_klar) L.becken_klar.an = u;
    for (const S of this.S) if (L[S.m.name]) L[S.m.name].an = S.z.tot ? 0 : 1;
  }
  treffen(h, schaden, richtung) {
    if (this.gast) return;
    this.gegner.beiTreffer?.({ schaden: Math.round(schaden * (0.9 + Math.random() * 0.2)), richtung: richtung.setY(0).normalize(), wucht: 0.15, schwer: false, von: null, ziel: h.id ?? null });
  }

  // ---------- Je Schritt (vor welt.step) ----------
  bewegen(dt, ctx) {
    if (!this.S) return;
    this.uhr += dt; this.bild_++;
    if (this.bild_ === 3) { for (const S of this.S) { this.laufBauen(S); if (this.laeuft(S)) this.laufStellen(S, 1e4); } }
    this.H = this.gegner._helden || [{ id: null, fuss: ctx.fuss, tot: ctx.heldTot }];
    if (this.gast) this.folgen(); else this.rechnen(dt);
    this.zt += this.gast ? dt : 0;
    this.wolkenBild(dt); this.wasserBild(dt); this.zieleNachfuehren(); this.zeichnen(dt);
  }
  rechnen(dt) {
    const lebend = this.H.filter(h => !h.tot);
    if (this.H.length !== this.spieler) { const alt = this.mal(); this.spieler = this.H.length; const f = this.mal() / alt; for (const S of this.S) { S.z.voll *= f; S.z.wert *= f; } }
    this.zt += dt;
    if (this.zustand === 'ruht' || this.zustand === 'wach' || this.zustand === 'bruch') this.welleRuht();
    const nah = (S, r) => lebend.some(h => Math.hypot(h.fuss.x - S.p.x, h.fuss.z - S.p.z) < r && Math.abs(h.fuss.y - S.p.y) < 12);
    if (this.zustand === 'ruht') {
      if (this.S.some(S => !S.z.tot && nah(S, S.m.nahe ?? this.M.nahe ?? W.nahe))) this.erwachen();
      else if (this.alleAuf) this.setze('bruch');
    } else if (this.zustand === 'wach') {
      // niemand mehr in der Nähe (oder alle gefallen): die Fliegen kehren zurück, der Schaden an den Siegeln bleibt
      if (!this.S.some(S => !S.z.tot && nah(S, W.loslassen))) { if ((this.fernT += dt) > 2) this.ruhen(); } else this.fernT = 0;
      for (const S of this.S) {
        if (S.z.tot || !nah(S, (S.m.nahe ?? W.nahe) + 8)) continue;
        if ((S.schwarmT -= dt) > 0 || this.wolken.length >= WOLKEN || this.uhr < this.ruheBis) continue;
        const ziele = lebend.filter(h => Math.hypot(h.fuss.x - S.p.x, h.fuss.z - S.p.z) < (S.m.nahe ?? W.nahe) + 8), h = ziele[Math.floor(Math.random() * ziele.length)]; if (!h) continue;
        S.schwarmT = (S.m.herz ? W.schwarm.herzPause : W.schwarm.pause) * (0.85 + Math.random() * 0.3) / Math.min(2, Math.sqrt(ziele.length));
        this.ruheBis = this.uhr + 3 / ziele.length;   // hängen zwei Siegel in Reichweite, wechseln sie sich ab
        this.schicken(++this.nr, S.i, h.fuss.clone().setY(h.fuss.y + 0.03));
      }
    } else if (this.zustand === 'bruch') { if (this.wacheSteht(dt)) this.zt = 0; else if (this.zt > (this.gewartet ? W.atem : W.bruch)) { this.setze('welle'); const G = this.welle(); if (G) this.welleKommt(G); } } else if (this.zustand === 'welle') {
      const G = this.welle();
      if (!G || G.zustand === 'besiegt') this.klaren();
      else if (G.zustand === 'lauern' && lebend.some(h => Math.hypot(h.fuss.x - this.ort.x, h.fuss.z - this.ort.z) < 15)) this.gegner.gruppeWecken(G);   // nach einer Niederlage geht es am Becken weiter
    } else if (this.zustand === 'klar' && this.zt > W.klar) this.setze('fertig');
  }
  erwachen() {
    if (this.zustand !== 'ruht') return;
    this.setze('wach'); this.kampf = true; this.fernT = 0;
    for (const S of this.S) S.schwarmT = Math.max(S.schwarmT, W.schwarm.erst);
    if (!this.geruht) this.gegner.meldung = { text: this.M.titel || this.worte.wach[0], unter: this.worte.wach[1] };
    this.geruht = true;
  }
  ruhen() { this.setze('ruht'); this.kampf = false; this.wolken = []; this.leiste.classList.remove('an'); }
  klaren() {
    if (this.zustand === 'klar' || this.zustand === 'fertig') return;
    this.setze('klar'); this.kampf = false; this.wolken = [];
    if (this.karte) this.karte[this.M.merke] = true;
    toene.spiele('wasser_wurf', { p: this.mitte, pegel: 0.9, tief: 3 });
    if (!this.gast) this.melden('klar');
  }

  // ---------- Schwärme: Kreis warnt, dann steht eine Wolke dort ----------
  schicken(nr, i, p) {
    const S = this.S[i]; this.wolken.push({ nr, i, p, von: S.p.clone().addScaledVector(S.vorn, 0.7), t: 0, taktT: 0 });
    toene.spiele('gift_strahl', { p: S.p, pegel: 0.35, tief: 5 });
  }
  wolkenBild(dt) {
    const A = W.schwarm;
    for (const C of this.wolken) {
      C.t += dt; const an = C.t > A.warn && C.t < A.warn + A.dauer;
      if (!an) continue;
      if ((C.rauchT = (C.rauchT ?? 0) - dt) <= 0) { C.rauchT = 0.42; this.fx.rauch?.(C.p.clone().setY(C.p.y + 0.6), { n: 3, farbe: DUNST, groesse: 1.0, dauer: 1.1, tempo: 0.7 }); }
      if ((C.taktT -= dt) > 0) continue; C.taktT = A.takt;
      if (!this.gast) for (const h of this.H) {
        if (h.tot) continue; const dx = h.fuss.x - C.p.x, dz = h.fuss.z - C.p.z;
        if (dx * dx + dz * dz < A.r * A.r && Math.abs(h.fuss.y - C.p.y) < 1.7) this.treffen(h, A.schaden, V(dx || 0.01, 0, dz));
      }
    }
    this.wolken = this.wolken.filter(C => C.t < A.warn + A.dauer + 0.6);
  }

  // ---------- Schaden (ziele.js) ----------
  schaden(z, n, info = {}) { return this.gast ? this.gastAktion('schaden', z, [n, info]) : this.schadenRechnen(z, n, info); }
  stoss(z, r, wucht, leuchten = 1) { z.leuchten = Math.max(z.leuchten, leuchten * 0.6); }
  zug() {} schub() {} hoch() {} nass() {} betaeuben() {} halten() {} versenken() {} langsam() {}
  faktor(S) { return S.m.herz && this.aussen ? W.herzSchutz : 1; }
  gastAktion(m, z, args) {
    const N = this.netz, packen = N?.packen; if (!N || !packen || z.tot) return null;
    N.aktionen.push({ gb: 1, m, z: z.name, l: packen(args), e: this.element() });
    z.leuchten = Math.max(z.leuchten, args[1]?.leuchten ?? 1); z.wert = Math.max(1, z.wert - args[0] * this.faktor(this.S[+z.name.slice(7)]));   // Vorhersage bis zum Stand
    return { xp: 0 };
  }
  aktion(a) { const z = this.ziel[a.z]; if (z && a.m === 'schaden') { const [n, info] = this.netz.auspacken(a.l); this.schadenRechnen(z, n, info || {}); } }
  schadenRechnen(z, n, info) {
    if (z.tot || !(n > 0)) return null;
    const S = this.S[+z.name.slice(7)], f = this.faktor(S), G = this.gegner.gruppen?.[S.m.gruppe];
    if (this.zustand === 'ruht') this.erwachen();
    if (G) this.gegner.gruppeWecken(G);   // die Wache hört es
    z.leuchten = Math.max(z.leuchten, (info.leuchten ?? 1) * (f < 1 ? 0.35 : 1)); z.wert -= n * f;
    if (f < 1 && !(this.schutzT > this.uhr)) {
      this.schutzT = this.uhr + 9; this.melden('schutz', this.aussen);
    }
    if (z.wert <= z.voll * 0.5 && !S.riss) this.reissen(S);
    if (z.wert <= 0) { this.brechen(S); return { xp: 40 }; }
    return { xp: 0 };
  }
  reissen(S) {
    S.riss = true; const p = S.p.clone().addScaledVector(S.vorn, 0.3);
    this.fx.splitter?.(p, { n: 16, farbe: '#8c8433', tempo: 3.4, dauer: 0.8, groesse: 0.08, richtung: S.vorn });
    this.fx.rauch?.(p, { n: 5, farbe: DUNST, groesse: 0.9, dauer: 1.3, tempo: 0.8, richtung: S.vorn });
    toene.spiele('einschlag_stein', { p, pegel: 0.8, tief: 2 });
  }
  brechen(S, leise = false) {
    const z = S.z; if (z.tot) return;
    z.tot = true; z.wert = 0; S.riss = true; S.ganz.visible = false; S.rest.visible = true;
    if (S.c) { this.handles.delete(S.c.handle); this.welt.removeCollider(S.c, false); S.c = null; }
    this.lichtStellen(this.zustand === 'fertig' ? 1 : 0);
    if (leise) return;
    const p = S.p.clone().addScaledVector(S.vorn, 0.3);
    this.fx.splitter?.(p, { n: 34, farbe: '#8c8433', tempo: 6.5, dauer: 1.1, groesse: 0.12, richtung: S.vorn });
    this.fx.splitter?.(p, { n: 40, farbe: '#a9c9c4', tempo: 5, dauer: 0.9, groesse: 0.07, richtung: S.vorn, stoff: 'wasser' });
    this.fx.rauch?.(p, { n: 9, farbe: DUNST, groesse: 1.6, dauer: 2.0, tempo: 1.6, richtung: S.vorn });
    this.fx.ring?.(V(p.x, S.m.liegt ? p.y - 0.3 : z.p.y + 0.03, p.z), SCHWEFEL, 4, 0.6);
    this.fx.wucht?.({ wackeln: S.m.herz ? 18 : 11 });
    toene.spiele('einschlag_stein', { p, pegel: 1.2, tief: 4 }); toene.spiele('wasser_explosion', { p, pegel: S.m.herz ? 1.3 : 0.9, tief: 3, nach: 0.06 });
    this.wolken = this.wolken.filter(C => C.i !== S.i || C.t > W.schwarm.warn);
    if (!this.gast) this.nachBruch(S);
  }
  nachBruch(S) {
    if (!this.alleAuf) { this.melden('bruch', this.aussen); this.ruhen(); } else { this.setze('bruch'); this.kampf = true; this.fx.wucht?.({ wackeln: 20 }); toene.spiele('erdstoss', { p: S.p, pegel: 1.2, tief: 6 }); }
  }

  // ---------- Endzustand ohne Ablauf (beim Wiederkommen, wenn M.merke gemerkt ist; Gast, der spät kommt) ----------
  endzustand() {
    this.setze('fertig'); this.zt = 99; this.kampf = false; this.wolken = [];
    for (const S of this.S) { this.brechen(S, true); this.laufStellen(S, 1e4); }
    // Der Hof ist frei: auch die Wachen der Siegel sind fort
    if (!this.gast) for (const G of [this.welle(), ...this.S.map(S => this.gegner.gruppen?.[S.m.gruppe])]) if (G) { for (const g of G.glieder) this.gegner.schlafen?.(g); G.zustand = 'besiegt'; }
    this.klar.value = 9; this.lichtStellen(1); this.schleier.visible = true;
    if (this.karte) this.karte[this.M.merke] = true;
    this.leiste.classList.remove('an'); this.anzeige = this.nach = 0;
    this.zieleNachfuehren();
  }

  // ---------- Stand für die Gäste (gegnernetz.standTeil) und Übernahme beim Gast ----------
  stand() {
    return { s: ZUSTAND.indexOf(this.zustand), t: r2(this.zt), k: this.kampf ? 1 : 0, v: Math.round(this.mal() * 100), l: this.S.map(S => (S.z.tot ? -1 : Math.max(1, Math.round(S.z.wert)))),
      w: this.wolken.filter(C => C.t < W.schwarm.warn + 1).map(C => [C.nr, C.i, r2(C.p.x), r2(C.p.y), r2(C.p.z), r2(C.t)]) };
  }
  standNehmen(e) { this.letzterStand = e; this.standZeit = performance.now(); }
  folgen() {
    const e = this.letzterStand; if (!e || e._neu === this.standZeit) return; e._neu = this.standZeit;
    const s = ZUSTAND[e.s] || 'ruht';
    if (s === 'fertig' && this.zustand !== 'fertig' && this.S.some(S => !S.z.tot)) { this.endzustand(); return; }
    // der Gast war weiter als der Gastgeber (früher schon frei, oder ein Siegel gebrochen, bevor er im Raum war): es gilt dessen Stand
    if ((this.zustand === 'fertig' && s !== 'fertig' && s !== 'klar') || this.S.some((S, i) => S.z.tot && e.l[i] > 0)) this.zuruecksetzen();
    this.S.forEach((S, i) => {
      S.z.voll = (S.m.leben ?? W.leben) * e.v / 100;
      if (e.l[i] < 0) this.brechen(S); else { S.z.wert = e.l[i]; if (e.l[i] <= S.z.voll * 0.5 && !S.riss) this.reissen(S); }
    });
    if (s === 'klar' && this.zustand !== 'klar') this.klaren();
    this.zustand = s; this.zt = e.t; this.kampf = !!e.k; if (!e.k) this.leiste.classList.remove('an');
    for (const [nr, i, x, y, z, t] of e.w || []) if (nr > this.nr) { this.nr = nr; this.schicken(nr, i, V(x, y, z)); this.wolken[this.wolken.length - 1].t = t; }
  }

  // ---------- Bild ----------
  zieleNachfuehren() { this.liste = this.alle.filter(z => !z.tot); }
  wasserBild(dt) {
    this.zeit.value = this.uhr;
    for (const S of this.S) if (S.z.tot && S.lauf && S.laufM < S.wege[S.wege.length - 1]) {
      this.laufStellen(S, S.laufM + dt * W.tempo);
      if ((S.gischtT = (S.gischtT ?? 0) - dt) <= 0) { S.gischtT = 0.16; const q = S.bahn[S.spitze]; this.fx.splitter?.(V(q.x, q.y + 0.1, q.z), { n: 5, farbe: '#a9c9c4', tempo: 1.6, richtung: V(0, 1, 0), dauer: 0.5, groesse: 0.05, stoff: 'wasser' }); }
    }
    if (this.zustand === 'klar' || this.zustand === 'fertig') {
      const u = this.zustand === 'fertig' ? 1 : klemm(this.zt / W.klar, 0, 1);
      this.klar.value = -1.2 + 8.2 * glatt(u); this.lichtStellen(glatt(u * 1.3)); this.schleier.visible = u > 0.12;
    }
  }
  zeichnen(dt) {
    this.kreise.forEach((k, i) => { const C = this.wolken[i], A = W.schwarm; k.an = !!C && C.t < A.warn + A.dauer; if (k.an) { k.p.copy(C.p); k.u = klemm(C.t / A.warn, 0, 1); k.kraft = C.t < A.warn ? 1 : 0.55; } });
    for (const S of this.S) {
      const z = S.z; if (z.tot) continue; z.leuchten = Math.max(0, z.leuchten - dt * 4);
      const l = z.leuchten ** 2 * 0.45, g = (0.05 + 0.03 * Math.sin(this.uhr * 1.7 + S.puls)) * (S.riss ? 2.4 : 1) * (S.m.herz && this.aussen ? 0.6 : 1);
      for (const m of S.mats) m.emissive.setRGB(0.6 * g + l, 0.68 * g + l * 0.9, 0.06 * g + l * 0.35);
    }
    this.fliegenBild();
    const an = this.kampf && (this.zustand === 'wach' || this.zustand === 'bruch'); if (an !== this.leiste.classList.contains('an')) this.leiste.classList.toggle('an', an);
    const voll = this.S.reduce((s, S) => s + S.z.voll, 0), anteil = klemm(this.S.reduce((s, S) => s + Math.max(0, S.z.wert), 0) / (voll || 1), 0, 1);
    this.anzeige += (anteil - this.anzeige) * Math.min(1, dt * 12); this.nach = this.nach > this.anzeige ? Math.max(this.anzeige, this.nach - dt * 0.25) : this.anzeige;
    this.leisteWert.style.transform = `scaleX(${this.anzeige.toFixed(4)})`; this.leisteNach.style.transform = `scaleX(${this.nach.toFixed(4)})`;
    this.S.forEach((S, i) => { const n = S.z.tot ? 'weg' : S.riss ? 'halb' : ''; if (this.punkte[i].className !== n) this.punkte[i].className = n; });
  }
}
