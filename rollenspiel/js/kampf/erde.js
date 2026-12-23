// Grabeserde: Fels und Erde als Körper. Brocken (geworfen, prallen, rollen, liegen, sinken ein), Spitzen und Platten
// (brechen aus dem Boden, kippen, sinken zurück), Splitter (kleine Bruchstücke), Risse (Boden reißt auf, Spalt, Grube).
// Stein mit flachen Bruchflächen und anhaftender nasser Erde, keine grauen Wolken: Staub ist erdbraun und schwer.
// Feste Pools, Shader beim Start gebaut. Farben über ERDE.* (je Element tauschbar), Zeit über schritt(dt) (Welt-Zeit).
import * as T from 'drei';
import { rauschTextur, UMGEBUNG } from './feuer.js?v=n0.117';
import { zuf, zw } from './teilchen.js?v=n0.117';
const { mergeVertices } = T;   // drei-gpu.js exportiert mergeVertices
const { Fn, uniform, float, vec2, vec3, vec4, uv, texture, texture3D, normalize, pow, max, mix, smoothstep, clamp, length, abs, attribute, positionGeometry, normalGeometry, normalView, positionViewDirection, dot } = T.TSL;

export const ERDE = {
  stein: uniform(new T.Color('#3a332b')), steinDunkel: uniform(new T.Color('#16120e')), erde: uniform(new T.Color('#2a1d12')),
  krume: uniform(new T.Color('#5a4632')), spalt: uniform(new T.Color('#050302')), nass: uniform(0.55),
  // Review 3.3 (nachts lesbar): Bruchkanten fangen kaltes Mondlicht; kaltSt = Stärke bei voller Nacht, folgt UMGEBUNG (Tag 0)
  kalt: uniform(new T.Color('#a8c4e0')), kaltSt: uniform(0.22),
  // Magier-Brocken (geladener Wurf): ganz leichtes Leuchten in feinen Adern, Farbe aus dem Element-Blatt (Rückmeldung 09.12.)
  leucht: uniform(new T.Color('#8a6a48')),
  // Ulti-Steine (leucht über 1): die Adern gehen in Glut über (Video 16.12.: Grabeinsturz-Steine waren dunkle Klumpen ohne Leuchtakzent)
  glut: uniform(new T.Color('#ff6a22')),
};
export function erdeFarben(o = {}) { for (const k of ['stein', 'steinDunkel', 'erde', 'krume', 'spalt']) if (o[k]) ERDE[k].value.set(o[k]); if (o.nass !== undefined) ERDE.nass.value = o.nass; }

const TEX = rauschTextur();

// ---------- Rissbilder: vier Varianten in einem Atlas (2×2). R = Spalt (scharf), G = Wulst (weich), B = Krumen ----------
let RISS = null;
function rissAtlas() {
  if (RISS) return RISS;
  const N = 512, A = N * 2;
  const lagen = ['spalt', 'wulst', 'krumen'].map(() => { const c = document.createElement('canvas'); c.width = c.height = A; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, A, A); return { c, g }; });
  let sa = 7;
  const z = () => { sa = (sa * 16807) % 2147483647; return sa / 2147483647; };
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * N, oy = Math.floor(v / 2) * N, M = N / 2;
    const striche = [];
    // Bruch statt Wurzeln: wenige breite, gezackte Hauptrisse (gerade Stücke, harte Knicke, kaum Verzweigung),
    // dazu Querrisse zwischen Nachbarn, die den Boden in Schollen zerlegen. Keine Haarlinien.
    const n = 5 + Math.floor(z() * 3), haupt = [];
    for (let k = 0; k < n; k++) {
      let w = (k / n) * 6.283 + (z() - 0.5) * 0.7, x = M + Math.cos(w) * N * 0.015, y = M + Math.sin(w) * N * 0.015;
      const b0 = 7 + 5 * z(), teile = 4 + Math.floor(z() * 4), pfad = [[x, y]];
      for (let i = 0; i < teile; i++) {
        const schritt = N * (0.045 + 0.05 * z()); w += (z() - 0.5) * 0.75;
        const nx = x + Math.cos(w) * schritt, ny = y + Math.sin(w) * schritt, b = Math.max(1.8, b0 * (1 - i / (teile + 1)));
        striche.push([x, y, nx, ny, b]); x = nx; y = ny; pfad.push([x, y]);
        if (Math.hypot(x - M, y - M) > N * 0.46) break;
        if (i > 0 && z() < 0.18) { let bw = w + (z() < 0.5 ? -1 : 1) * (0.6 + 0.4 * z()), bx = x, by = y; for (let j = 0; j < 2 + Math.floor(z() * 2); j++) { const st = N * (0.03 + 0.03 * z()); bw += (z() - 0.5) * 0.6; const ex = bx + Math.cos(bw) * st, ey = by + Math.sin(bw) * st; striche.push([bx, by, ex, ey, Math.max(1.6, b * 0.55 * (1 - j * 0.25))]); bx = ex; by = ey; } }
      }
      haupt.push(pfad);
    }
    // Querrisse: verbinden Nachbar-Risse in 1–2 Ringen (Schollen)
    for (const ring of [1, 2]) for (let k = 0; k < n; k++) {
      if (z() < 0.3) continue;
      const A = haupt[k], B = haupt[(k + 1) % n], ia = Math.min(A.length - 1, ring + Math.floor(z() * 2)), ib = Math.min(B.length - 1, ring + Math.floor(z() * 2));
      let [x, y] = A[ia]; const [ex, ey] = B[ib], teile = 2 + Math.floor(z() * 2);
      for (let i = 1; i <= teile; i++) { const u = i / teile, j = i < teile ? (z() - 0.5) * N * 0.05 : 0; const nx = x + (ex - x) / (teile - i + 1) + j, ny = y + (ey - y) / (teile - i + 1) + j; striche.push([x, y, nx, ny, 2.6 + 1.6 * z() - ring * 0.5]); x = nx; y = ny; }
    }
    for (const [x0, y0, x1, y1, b] of striche) for (const [L, f, wb] of [[lagen[0], 1, 1], [lagen[1], 0.55, 4.5]]) {
      L.g.strokeStyle = `rgba(255,255,255,${f})`; L.g.lineWidth = b * wb; L.g.lineCap = 'round'; L.g.lineJoin = 'miter';
      L.g.beginPath(); L.g.moveTo(ox + x0, oy + y0); L.g.lineTo(ox + x1, oy + y1); L.g.stroke();
    }
    // Krumen: aufgeworfene Erde, dichter nahe der Mitte und an den Rissen
    for (let i = 0; i < 900; i++) { const w = z() * 6.283, r = Math.pow(z(), 1.6) * N * 0.46, x = M + Math.cos(w) * r, y = M + Math.sin(w) * r; lagen[2].g.fillStyle = `rgba(255,255,255,${0.35 + 0.65 * z()})`; lagen[2].g.beginPath(); lagen[2].g.arc(ox + x, oy + y, 0.6 + 2.2 * z() * (1 - r / N), 0, 6.283); lagen[2].g.fill(); }
  }
  // Wulst weich zeichnen
  const w2 = document.createElement('canvas'); w2.width = w2.height = A; const g2 = w2.getContext('2d'); g2.filter = 'blur(5px)'; g2.drawImage(lagen[1].c, 0, 0);
  const d0 = lagen[0].g.getImageData(0, 0, A, A).data, d1 = g2.getImageData(0, 0, A, A).data, d2 = lagen[2].g.getImageData(0, 0, A, A).data;
  const c = document.createElement('canvas'); c.width = c.height = A; const g = c.getContext('2d'); const bild = g.createImageData(A, A), d = bild.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = d0[i]; d[i + 1] = Math.min(255, d1[i] * 1.4); d[i + 2] = d2[i]; d[i + 3] = 255; }
  g.putImageData(bild, 0, 0);
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4;
  return (RISS = t);
}

// ---------- Formen: Kugel/Kegel/Quader, durch zufällige Ebenen geschnitten (flache Bruchflächen), dazu Rauschen ----------
function hash3(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
function wert(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
  const s = (t) => t * t * (3 - 2 * t), u = s(fx), v = s(fy), w = s(fz), l = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash3(X + i, Y + j, Z + k);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
export function felsForm(art, saat = 1) {
  let g;
  if (art === 'spitze') g = new T.ConeGeometry(1, 1, 6, 6, false).translate(0, 0.5, 0);
  else if (art === 'platte') g = new T.BoxGeometry(1, 1, 1, 5, 7, 2).translate(0, 0.5, 0);
  else g = new T.IcosahedronGeometry(1, art === 'splitter' ? 1 : 3);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const P = g.attributes.position, v = new T.Vector3();
  let s = saat * 13.7;
  const zz = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  // Schnittebenen: Normalen und Abstand je Form
  const ebenen = [];
  const nE = art === 'splitter' ? 7 : art === 'brocken' ? 9 : art === 'spitze' ? 8 : 7;
  for (let i = 0; i < nE; i++) {
    let n;
    if (art === 'spitze') { const w = zz() * 6.28; n = new T.Vector3(Math.cos(w), 0.25 + zz() * 0.3, Math.sin(w)).normalize(); }
    else if (art === 'platte') { const w = zz() * 6.28, st = 0.25 + zz() * 0.9; n = new T.Vector3(Math.cos(w) * st, 1, Math.sin(w) * st * 0.5).normalize(); }
    else n = new T.Vector3(zz() * 2 - 1, zz() * 2 - 1, zz() * 2 - 1).normalize();
    ebenen.push({ n, d: art === 'spitze' ? 0.36 + zz() * 0.2 : art === 'platte' ? 0.55 + zz() * 0.35 : 0.62 + zz() * 0.25 });
  }
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    if (art === 'spitze') {
      // Kegel: Rand rau, leicht gebogen, Spitze schief
      const h = v.y, r = Math.hypot(v.x, v.z);
      const k = 1 + 0.42 * wert(v.x * 1.6 + saat, v.y * 2.4, v.z * 1.6) + 0.18 * wert(v.x * 5, v.y * 6, v.z * 5 + saat);
      v.x *= k; v.z *= k * 0.8; v.x += 0.16 * h * h + 0.05 * wert(h * 3, saat, 0); v.z += 0.08 * wert(saat, h * 2.5, 1);
      // abgebrochen: oben eine schräge Bruchfläche statt Nadelspitze
      const kappe = 0.8 + 0.1 * wert(v.x * 3 + saat, 0.5, v.z * 3) + 0.12 * v.x; if (v.y > kappe) { const f = (1 - kappe) / Math.max(0.05, 1 - kappe * 0.9); v.y = kappe; v.x *= 1 + f * 0.5; v.z *= 1 + f * 0.5; }
      for (const e of ebenen) { const c = (v.x * e.n.x + (v.y - 0.3) * e.n.y * 0.4 + v.z * e.n.z) - e.d * (1 - h * 0.9) * (r > 0.01 ? 1 : 0); if (c > 0 && h < 0.97) { v.x -= e.n.x * c; v.z -= e.n.z * c; } }
    } else if (art === 'platte') {
      const k = 0.11 * wert(v.x * 2.2 + saat, v.y * 2.2, v.z * 2.2) + 0.04 * wert(v.x * 8, v.y * 8 + saat, v.z * 8);
      v.x += k; v.z += k * 0.6; v.y += k * 0.5;
      for (const e of ebenen) { const c = v.x * e.n.x + (v.y - 0.5) * e.n.y + v.z * e.n.z - e.d * 0.5 - 0.1; if (c > 0) v.addScaledVector(e.n, -c); }
    } else {
      for (const e of ebenen) { const c = v.dot(e.n) - e.d; if (c > 0) v.addScaledVector(e.n, -c); }
      const k = 1 + 0.1 * wert(v.x * 2.5 + saat, v.y * 2.5, v.z * 2.5) + 0.035 * wert(v.x * 8, v.y * 8 + saat, v.z * 8);
      v.multiplyScalar(k);
    }
    P.setXYZ(i, v.x, v.y, v.z);
  }
  if (art === 'spitze' || art === 'splitter') { const f = g.toNonIndexed(); f.computeVertexNormals(); f.computeBoundingSphere(); return f; }
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

// ---------- Stein-Schattierung: Bruchflächen heller und rau, Erde haftet in Mulden, nass glänzt sie dunkel ----------
function felsMaterial(o = {}) {
  const m = new T.MeshStandardNodeMaterial({ metalness: 0 });
  const sa = attribute('saat', 'float'), lu = attribute('leucht', 'float');
  const q = positionGeometry.mul(o.massstab ?? 0.9).add(vec3(sa.mul(3.1), sa.mul(1.7), sa.mul(2.3)));
  const a = texture3D(TEX, q.mul(0.45)).r, b = texture3D(TEX, q.mul(1.3)).b, c = texture3D(TEX, q.mul(2.6)).g, d = texture3D(TEX, q.mul(5.2)).r;
  // Erde haftet dort, wo die Fläche flach und das Rauschen hoch ist; an Bruchflächen liegt der Stein offen
  const fuss = o.fuss ? smoothstep(0.32, 0.02, positionGeometry.y.add(d.sub(0.5).mul(0.12))) : float(0);
  const erdeMaske = max(smoothstep(0.48, 0.7, a.mul(0.7).add(b.mul(0.45)).sub(0.1)), fuss).mul(o.erde ?? 1);
  const stein = mix(ERDE.steinDunkel, ERDE.stein, clamp(b.mul(1.1).add(d.mul(0.5)).sub(0.2), 0, 1)).mul(mix(0.85, 1.25, smoothstep(0.3, 0.9, normalGeometry.y.mul(0.5).add(0.5))));
  const koernig = mix(0.82, 1.12, c);
  const farbe = mix(stein.mul(koernig), ERDE.erde.mul(mix(0.75, 1.15, d)), erdeMaske);
  // Mulden dunkler (Schatten in Ritzen)
  const ritze = smoothstep(0.25, 0.05, c).mul(0.55);
  m.colorNode = farbe.mul(float(1).sub(ritze));
  m.roughnessNode = mix(0.92, mix(0.92, 0.38, ERDE.nass), erdeMaske.mul(0.8).add(ritze.mul(0.4)));
  m.envMapIntensity = 0.6;
  const rand = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 2.5);
  const nacht = clamp(float(1).sub(UMGEBUNG).div(0.7), 0, 1);
  // leucht (je Brocken, sonst 0): feine Adern entlang einer Rausch-Linie glimmen, unter anhaftender Erde schwächer
  const adern = float(1).sub(smoothstep(0.0, 0.022, abs(a.sub(0.5)))).mul(float(1).sub(erdeMaske.mul(0.75)));
  m.emissiveNode = vec3(ERDE.kalt).mul(rand.mul(0.8).add(smoothstep(0.55, 0.95, b).mul(0.12))).mul(ERDE.kaltSt.mul(nacht)).mul(float(1).sub(erdeMaske.mul(0.7)))
    .add(mix(vec3(ERDE.leucht), vec3(ERDE.glut), clamp(lu.sub(1), 0, 1)).mul(lu).mul(adern.mul(0.7).add(rand.mul(0.12))));
  return m;
}

// ---------- Pool aus Fels-Teilen ----------
// Brocken/Splitter fliegen mit Schwerkraft, prallen ab, rollen aus, liegen und sinken am Ende in den Boden.
// Spitzen/Platten wachsen aus dem Boden (Fuß bei p, Achse aus q), stehen, sinken zurück.
export class Fels {
  constructor(szene, art, n, o = {}) {
    this.art = art; this.n = n; this.liste = [];
    const g = felsForm(art, o.saat ?? (art.length * 3.3));
    this.saatA = new T.InstancedBufferAttribute(new Float32Array(n), 1); this.saatA.setUsage(T.DynamicDrawUsage);
    g.setAttribute('saat', this.saatA);
    this.leuchtA = new T.InstancedBufferAttribute(new Float32Array(n), 1); this.leuchtA.setUsage(T.DynamicDrawUsage);
    g.setAttribute('leucht', this.leuchtA);
    this.mesh = new T.InstancedMesh(g, felsMaterial({ fuss: art === 'spitze' || art === 'platte', ...o }), n); this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.castShadow = o.schatten ?? true; this.mesh.receiveShadow = true;
    szene.add(this.mesh);
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._d = new T.Quaternion(); this._a = new T.Vector3(); this._u = new T.Vector3(); this._p = new T.Vector3(); this._s = new T.Vector3();
  }
  // o: p, v, q (Quaternion) oder zufällig, w (Drehgeschwindigkeit), groesse (Zahl oder [x,y,z]), leben, warte, schwer, luft, prall, reib,
  //    sinken (s, am Ende), halt (true: Lage setzt der Aufrufer), steig { an, halt, ab } (Spitze/Platte wächst), auf(s, tempo) beim Aufprall
  setzen(o) {
    if (this.liste.length >= this.n) this.liste.shift();
    const gr = o.groesse ?? 0.2, g = Array.isArray(gr) ? new T.Vector3(...gr) : new T.Vector3(gr, gr * zw(0.7, 0.95), gr * zw(0.8, 1.05));
    const q = o.q ? o.q.clone() : new T.Quaternion().setFromEuler(new T.Euler(zuf() * 6.28, zuf() * 6.28, zuf() * 6.28));
    const s = { p: o.p.clone(), v: (o.v ?? new T.Vector3()).clone(), q, w: (o.w ?? new T.Vector3(zw(-6, 6), zw(-6, 6), zw(-6, 6))).clone(), g, t: -(o.warte ?? 0),
      leben: o.leben ?? 3, schwer: o.schwer ?? 1, luft: o.luft ?? 0.15, prall: o.prall ?? 0.3, reib: o.reib ?? 2.5, sinken: o.sinken ?? 0.6, halt: !!o.halt,
      steig: o.steig ?? null, auf: o.auf ?? null, boden: o.boden ?? 0, rad: Math.max(g.x, g.y, g.z) * 0.85, liegt: false, saat: zuf() * 9, tief: 0, zitter: o.zitter ?? 0,
      leucht: o.leucht ?? 0, kuehl: o.kuehl ?? 0 };
    this.liste.push(s);
    return s;
  }
  schritt(dt) {
    if (dt > 0) for (const s of this.liste) {
      s.t += dt;
      if (s.kuehl > 0 && s.leucht > 0 && s.t > 0) s.leucht *= Math.exp(-dt / s.kuehl);   // Glut kühlt ab
      if (s.t < 0 || s.halt || s.steig) continue;
      s.v.y -= 9.8 * s.schwer * dt; s.v.multiplyScalar(Math.exp(-s.luft * dt));
      s.p.addScaledVector(s.v, dt);
      const boden = s.boden + s.rad * 0.8;
      if (s.p.y < boden) {
        s.p.y = boden;
        if (s.v.y < -1.6) {
          const tempo = -s.v.y; s.v.y = tempo * s.prall; s.v.x *= 0.72; s.v.z *= 0.72;
          s.w.multiplyScalar(0.6).add(this._a.set(zw(-3, 3), zw(-3, 3), zw(-3, 3)));
          s.auf?.(s, tempo);
        } else {
          s.v.y = 0; const f = Math.exp(-s.reib * dt); s.v.x *= f; s.v.z *= f;
          // rollen: Drehung folgt der Bewegung am Boden
          this._a.set(s.v.z, 0, -s.v.x).divideScalar(Math.max(0.05, s.rad)); s.w.lerp(this._a, Math.min(1, dt * 8));
          if (Math.hypot(s.v.x, s.v.z) < 0.05) { s.liegt = true; s.w.multiplyScalar(Math.exp(-6 * dt)); }
        }
      }
      const wl = s.w.length();
      if (wl > 1e-4) { this._d.setFromAxisAngle(this._a.copy(s.w).divideScalar(wl), wl * dt); s.q.premultiply(this._d); }
    }
    this.liste = this.liste.filter(s => s.t < s.leben);
    let i = 0;
    for (const s of this.liste) {
      if (s.t < 0) continue;
      const p = this._p.copy(s.p);
      if (s.steig) {
        // Fuß bleibt bei p, Körper fährt entlang der eigenen Achse aus dem Boden und wieder hinein
        const St = s.steig, t = s.t, an = St.an ?? 0.12, ab = St.ab ?? 0.5, halt = St.halt ?? (s.leben - an - ab);
        let k = t < an ? 1 - Math.pow(1 - t / an, 3) : t < an + halt ? 1 : 1 - Math.min(1, (t - an - halt) / ab);
        if (t < an * 1.6 && t >= an) k = 1 + 0.06 * Math.sin((t - an) / (an * 0.6) * Math.PI);
        const up = this._u.set(0, 1, 0).applyQuaternion(s.q);
        p.addScaledVector(up, -(1 - k) * s.g.y * 1.02);
        if (t > an + halt) { const z = s.zitter || 0.03; p.x += zw(-z, z); p.z += zw(-z, z); }
      } else {
        const ab = s.leben - s.sinken;
        if (s.t > ab) p.y -= s.rad * 2.1 * Math.min(1, (s.t - ab) / s.sinken);
      }
      this._m.compose(p, s.q, s.g);
      this.mesh.setMatrixAt(i, this._m); this.saatA.setX(i, s.saat); this.leuchtA.setX(i, s.leucht);
      i++;
    }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true; this.saatA.needsUpdate = true; this.leuchtA.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
  vorwaermen() { this.setzen({ p: new T.Vector3(0, -40, 0), leben: 5, halt: true }); this.schritt(0.001); }
}

// ---------- Risse am Boden: Erde reißt sternförmig auf, Spalten dunkel, aufgeworfener Rand heller; mit grube > 0 öffnet sich ein Loch ----------
export class Risse {
  constructor(szene, n = 10) {
    this.liste = [];
    for (let i = 0; i < n; i++) {
      const U = { deck: uniform(0), saat: uniform(i * 3.7), offen: uniform(0), grube: uniform(0), flaeche: uniform(0.6), fein: uniform(1), atlas: uniform(new T.Vector2(0, 0)) };
      const RT = rissAtlas();
      const m = new T.MeshBasicNodeMaterial({ fog: false });
      m.transparent = true; m.depthWrite = false; m.toneMapped = false;
      m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
      m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3;
      m.colorNode = Fn(() => {
        const p = uv().sub(0.5).mul(2), r = length(p), dirv = p.div(max(r, 1e-3));
        const n1 = texture3D(TEX, vec3(p.mul(0.4).add(U.saat), U.saat.mul(0.13))).r;
        const n2 = texture3D(TEX, vec3(p.mul(1.4).add(U.saat), 0.31)).b;
        // Hauptrisse laufen nach außen: Rauschen schnell über den Winkel, langsam über den Radius
        const rt = texture(RT, uv().mul(0.5).add(U.atlas));
        const reich = float(1).sub(smoothstep(U.offen.sub(0.12), U.offen, r.add(n1.sub(0.5).mul(0.12))));
        const spalt = smoothstep(0.25, 0.85, rt.r).mul(reich);
        // Kante: eine Seite des Spalts fängt Licht (Bruchkante steht leicht hoch), die andere liegt im Schatten
        const rtv = texture(RT, uv().add(vec2(0.0035, 0.0035)).mul(0.5).add(U.atlas)).r;
        const kanteHell = clamp(rtv.sub(rt.r).mul(3.0), 0, 1).mul(reich), kanteDunkel = clamp(rt.r.sub(rtv).mul(2.0), 0, 1).mul(reich);
        const wulst = rt.g.mul(reich).mul(float(1).sub(spalt)).mul(0.3);
        // aufgewühlte Erde darunter
        const flaeche = float(1).sub(smoothstep(0.3, 0.98, r.add(n1.sub(0.5).mul(0.5)).add(n2.sub(0.5).mul(0.2)))).mul(U.flaeche).mul(smoothstep(0.0, 0.25, U.offen));
        const krumen = rt.b.mul(smoothstep(0.0, 0.3, U.offen)).mul(smoothstep(0.98, 0.6, r));
        // Grube: dunkles Loch mit ausgefranstem Rand, zur Mitte hin tiefer
        const gr = U.grube.mul(0.92), rg = r.add(n1.sub(0.5).mul(0.22)).add(n2.sub(0.5).mul(0.1));
        const loch = float(1).sub(smoothstep(gr.sub(0.04), gr.add(0.01), rg)).mul(smoothstep(0.0, 0.05, U.grube));
        const lochRand = smoothstep(gr.sub(0.02), gr.add(0.06), rg).mul(float(1).sub(smoothstep(gr.add(0.06), gr.add(0.2), rg))).mul(smoothstep(0.0, 0.05, U.grube));
        const licht = UMGEBUNG.mul(0.75).add(0.3);
        const erde = mix(ERDE.erde.mul(0.8), ERDE.krume, krumen.mul(0.7)).mul(licht);
        const tiefe = mix(ERDE.spalt, ERDE.spalt.mul(0.2), smoothstep(gr, 0.0, rg));
        let farbe = mix(erde, ERDE.krume.mul(licht).mul(1.15), wulst.mul(0.8));
        farbe = mix(farbe, ERDE.krume.mul(licht).mul(1.3), kanteHell.mul(0.5));
        farbe = mix(farbe, ERDE.spalt, max(spalt, kanteDunkel.mul(0.6)));
        farbe = mix(farbe, ERDE.krume.mul(licht), lochRand.mul(0.7));
        farbe = mix(farbe, tiefe, loch);
        const a = clamp(max(max(flaeche.mul(0.55).add(krumen.mul(0.55)), max(max(spalt, kanteHell.mul(0.45)), wulst.mul(0.5))), max(loch, lochRand.mul(0.85))), 0, 1).mul(U.deck);
        return vec4(farbe.mul(a), a);
      })();
      const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), m);
      mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.012; mesh.visible = false; mesh.renderOrder = 3;
      // nicht nach Sichtfeld aussortieren: das Vorwärmen legt den Riss weit unter die Welt, sonst entsteht sein Shader erst beim ersten
      // Zauber im Spiel (Hängermessung 17.12.: einzige Pipeline, die nach dem Laden noch gebaut wurde)
      mesh.frustumCulled = false;
      szene.add(mesh);
      this.liste.push({ mesh, U, frei: true, t: 0 });
    }
  }
  // o: p, radius, dauer, auf (s bis ganz offen), grube (0..1, Anteil des Radius), grubeAuf, grubeZu (Zeitpunkt, ab dem sie sich schließt), flaeche, drehung
  setzen(o) {
    const f = this.liste.find(x => x.frei) || this.liste.reduce((a, b) => (a.t > b.t ? a : b));
    f.frei = false; f.t = 0; f.o = { radius: 2, dauer: 8, auf: 0.18, grube: 0, grubeAuf: 0.25, grubeZu: 99, flaeche: 0.6, fein: 1, ...o };
    f.mesh.position.set(o.p.x, o.p.y + 0.012 + this.liste.indexOf(f) * 0.0007, o.p.z); f.mesh.rotation.z = o.drehung ?? zuf() * 6.28; f.mesh.scale.set(f.o.radius, f.o.radius, 1);
    f.U.saat.value = zuf() * 9; f.U.atlas.value.set(zuf() < 0.5 ? 0 : 0.5, zuf() < 0.5 ? 0 : 0.5); f.U.flaeche.value = f.o.flaeche; f.U.fein.value = f.o.fein; f.mesh.visible = true;
    return f;
  }
  schritt(dt) {
    for (const f of this.liste) {
      if (f.frei) continue;
      f.t += dt; const o = f.o;
      f.U.offen.value = 1 - Math.pow(1 - Math.min(1, f.t / o.auf), 2.5);
      f.U.deck.value = Math.min(1, f.t / 0.03) * (1 - Math.max(0, Math.min(1, (f.t - o.dauer * 0.75) / (o.dauer * 0.25))));
      const g = o.grube * Math.min(1, f.t / o.grubeAuf) * (1 - Math.max(0, Math.min(1, (f.t - o.grubeZu) / 0.35)));
      f.U.grube.value = g;
      if (f.t > o.dauer) { f.frei = true; f.mesh.visible = false; }
    }
  }
  leeren() { for (const f of this.liste) { f.frei = true; f.mesh.visible = false; } }
}
