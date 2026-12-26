// Grabeserde: Fels und Erde als Körper. Brocken (geworfen, prallen, rollen, liegen, sinken ein), Spitzen und Platten
// (brechen aus dem Boden, kippen, sinken zurück), Splitter (kleine Bruchstücke), Risse (Boden bricht in Schollen, Gruben mit
// echter Tiefe, über die Szenentiefe ans Gelände gelegt), Erdstoß (hochgeschleuderter Dreck als gerechnete Bildfolge).
// Formen und Texturen sind selbst gerechnet (Werkzeug: ueberarbeitung-56/effekte/werkzeug/sim, fels.py, gestein.py, aufbruch.py,
// dreck.py; Steinhand und Grabsteine: grab.py). Stein zeigt sich über Licht und Schatten auf Bruchflächen, nie über Umrisse oder leuchtende Kanten.
// Feste Pools, Shader beim Start gebaut. Farben über ERDE.* (je Element tauschbar), Zeit über schritt(dt) (Welt-Zeit).
import * as T from 'drei';
import { UMGEBUNG, szeneTiefe } from './feuer.js?v=n0.132';
import { zuf, zw } from './teilchen.js?v=n0.132';
import { JETZT, elementFarbe } from './elementfarben.js?v=n0.132';
import { blatt, bildFolge, vormult, szenePunkt, szeneNormale, tafel, kameraHoch, clip, rohdaten, amBoden, plaetze, platzMachen, auslauf, verbraucht, ENG } from './bilderbuch.js?v=n0.132';
const { Fn, If, Loop, uniform, float, int, vec2, vec3, vec4, uv, texture, attribute, varying, select, normalize, cross, dot, pow, max, mix, smoothstep, clamp, length, abs, floor, fract,
  positionGeometry, normalGeometry, normalLocal, positionLocal, positionView, cameraPosition, transformNormalToView } = T.TSL;

export const ERDE = {
  stein: uniform(new T.Color('#3a332b')), steinDunkel: uniform(new T.Color('#16120e')), erde: uniform(new T.Color('#2a1d12')),
  krume: uniform(new T.Color('#5a4632')), spalt: uniform(new T.Color('#050302')), staub: uniform(new T.Color(0.2, 0.15, 0.1)), nass: uniform(0.55),
  lichtDir: uniform(new T.Vector3(-5.5, 10, 2.5).normalize()),
  // Ulti-Steine (leucht über 1): in den Rissen steht Glut (Video 16.12.: Grabeinsturz-Steine waren dunkle Klumpen ohne Leuchtakzent)
  glut: uniform(new T.Color('#ff7a26')),
};
export function erdeFarben(o = {}) { for (const k of ['stein', 'steinDunkel', 'erde', 'krume', 'spalt']) if (o[k]) ERDE[k].value.set(o[k]); if (o.nass !== undefined) ERDE.nass.value = o.nass; }

const TAG = clamp(UMGEBUNG.sub(0.3).div(0.7), 0, 1);
const LICHT = mix(float(0.42), float(1.05), TAG);              // Bodenlicht für Flecken und Staub (Nacht bis Mittag)

// ---------- Formen: aus Kluftflächen gebrochen (fels.py). Eckenzahlen stehen fest, die Lage kommt aus fels.bin nach ----------
const FORMEN = { brocken: [1260, 1260], splitter: [138], spitze: [1857, 1857, 1854], platte: [1665, 1623, 1647] };
// zweite Datei: grab = Rundbogen mit Schädel, Kreuz, Spitzbogen (Fuß bei 0, vorn +Z)
const FORMEN2 = { grab: [4176, 1917, 4158] };
// dritte Datei (gestalten.py): gotik = Bündelpfeiler, Maßwerkbogen, Fiale, Giebel mit Rosette, Rippe (halber Spitzbogen); wal, herz und pilz zeichnet gestalten.js
const FORMEN3 = { gotik: [2985, 6759, 4338, 13572, 1320], wal: [6894], herz: [7482], pilz: [1860, 2064, 1860] };
const ECKEN = {};
{
  const ALLE = { ...FORMEN, ...FORMEN2, ...FORMEN3 };
  for (const k in ALLE) ECKEN[k] = ALLE[k].map(n => ({ position: new T.BufferAttribute(new Float32Array(n * 3), 3), normal: new T.BufferAttribute(new Float32Array(n * 3).fill(0.577), 3), rand: new T.BufferAttribute(new Float32Array(n * 2).fill(1), 2) }));
  for (const [datei, F] of [['fels.bin', FORMEN], ['grab.bin', FORMEN2], ['gestalten.bin', FORMEN3]]) rohdaten(datei, b => {
    let o = 0; const auf4 = () => { o += (4 - o % 4) % 4; };
    for (const k in F) for (const e of ECKEN[k]) {
      const n = e.position.count, p = new Int16Array(b, o, n * 3); o += n * 6; auf4();
      const m = new Int8Array(b, o, n * 3); o += n * 3; auf4(); const r = new Uint8Array(b, o, n * 2); o += n * 2; auf4();
      for (let i = 0; i < n * 3; i++) { e.position.array[i] = p[i] / 16383.5; e.normal.array[i] = m[i] / 127; }
      for (let i = 0; i < n * 2; i++) e.rand.array[i] = r[i] / 255;
      for (const a of [e.position, e.normal, e.rand]) a.needsUpdate = true;
    }
  });
}
// eigene Geometrie über gemeinsamen Ecken (auch für die Glutbrocken); rand = Verdeckung, abgestoßene Kante
export function felsForm(art, saat = 1, ziel = new T.BufferGeometry()) {
  const L = ECKEN[art], e = L[Math.floor(Math.abs(saat)) % L.length];
  for (const k in e) ziel.setAttribute(k, e[k]);
  ziel.boundingSphere = new T.Sphere(new T.Vector3(), 2);
  return ziel;
}

// ---------- Stein: drei Projektionen je Achse, Bruchrelief, an Kanten heller gestoßen, Erde haftet auf flachen Stellen und am Fuß ----------
const drehen = (q, v) => v.add(cross(q.xyz, cross(q.xyz, v).add(v.mul(q.w))).mul(2));
const schraeg = t => vec2(t.x.sub(0.5), float(0.5).sub(t.y)).mul(2);
function felsMaterial(o = {}) {
  const m = new T.MeshStandardNodeMaterial({ metalness: 0 });
  const ort = attribute('ort', 'vec4'), dreh = attribute('dreh', 'vec4'), mass = attribute('mass', 'vec4'), rand = varying(attribute('rand', 'vec2'));
  const nr = floor(ort.w.div(16)), LEUCHT = elementFarbe(nr, 'leucht').xyz;   // ort.w = Saat (0..9) + 16 × Element
  const vq = varying(dreh), vs = varying(vec2(ort.w.sub(nr.mul(16)), mass.w)), form = positionGeometry.mul(mass.xyz), vp = varying(form), vn = varying(normalGeometry.div(mass.xyz)), vh = varying(positionGeometry.y);
  const fein = varying(pow(max(max(mass.x, mass.y), mass.z), -0.6).mul(o.massstab ?? 0.62).mul(mix(1, o.massstab ? 3.4 : 1, ENG)));   // kleine Steine zeigen einen größeren Ausschnitt. Enge Räume: Türme stehen dicht vor der Kamera und wirkten glatt wie Ton, dort feineres Steinbild
  m.positionNode = Fn(() => { normalLocal.assign(drehen(dreh, normalize(normalGeometry.div(mass.xyz)))); return drehen(dreh, form).add(ort.xyz); })();
  const { t: FELS } = blatt('fels'), { t: REICH } = blatt('erdreich');
  const bild = () => {
    const N = normalize(vn).toVar(), p = vp.mul(fein).add(vec3(vs.x.mul(3.1), vs.x.mul(1.7), vs.x.mul(2.3))).toVar();
    const w = pow(abs(N), vec3(5)).toVar(); w.divAssign(w.x.add(w.y).add(w.z));
    let f, n;
    if (o.klein) {
      f = texture(FELS, select(w.y.greaterThan(max(w.x, w.z)), p.xz, select(w.x.greaterThan(w.z), p.zy, p.xy))).toVar(); n = N;
    } else {
      const a = texture(FELS, p.zy), b = texture(FELS, p.xz), c = texture(FELS, p.xy), x = schraeg(a), y = schraeg(b), z = schraeg(c);
      f = a.mul(w.x).add(b.mul(w.y)).add(c.mul(w.z)).toVar();
      n = N.add(vec3(0, x.y, x.x).mul(w.x).add(vec3(y.x, 0, y.y).mul(w.y)).add(vec3(z.x, z.y, 0).mul(w.z)).mul(mix(o.relief ?? 1.1, 1.1, ENG)));
    }
    return { f, n: normalize(n), N, p, w };
  };
  // Ein Ergebnis für Farbe, Rauheit, Normale und Glut: einmal rechnen, als Eigenschaft ablegen
  const F = T.TSL.property('vec4', 'felsBild'), NO = T.TSL.property('vec3', 'felsNormale'), ED = T.TSL.property('float', 'felsErde'), ER = T.TSL.property('vec4', 'felsReich');
  m.colorNode = Fn(() => {
    const b = bild(); F.assign(b.f);
    const oben = drehen(vq, b.N).y, uvE = select(b.w.y.greaterThan(max(b.w.x, b.w.z)), b.p.xz, select(b.w.x.greaterThan(b.w.z), b.p.zy, b.p.xy)).mul(0.9);
    ER.assign(o.klein ? vec4(0.5, 0.5, 0.5, 0.5) : texture(REICH, uvE));
    const fuss = o.fuss ? smoothstep(0.42, 0.02, vh.add(F.z.sub(0.5).mul(0.55))) : float(0);
    const flach = smoothstep(0.35, 0.95, oben.add(ER.w.sub(0.5).mul(0.9)).sub(F.z.sub(0.5)));
    ED.assign(clamp(max(fuss, flach.mul(0.8)), 0, 1).mul(o.erde ?? 1).mul(float(1).sub(rand.y.mul(0.45))));
    const e2 = schraeg(ER).mul(0.9), er = b.N.add(select(b.w.y.greaterThan(max(b.w.x, b.w.z)), vec3(e2.x, 0, e2.y), select(b.w.x.greaterThan(b.w.z), vec3(0, e2.y, e2.x), vec3(e2.x, e2.y, 0))));
    NO.assign(normalize(mix(b.n, er, ED)));
    // Stein: Ton je Stück leicht anders, Kanten hell abgestoßen, Fugen dunkel
    const ton = float(0.86).add(fract(vs.x.mul(7.31)).mul(0.3)), kante = smoothstep(0.55, 1.0, rand.y.add(F.z.sub(0.5).mul(0.9))).mul(0.55);
    const stein = mix(ERDE.steinDunkel, ERDE.stein, smoothstep(0.12, 0.62, F.z)).mul(ton).mul(kante.add(1)).mul(mix(o.hell ?? 0.95, Math.min(0.6, o.hell ?? 0.95), ENG));
    const erde = mix(ERDE.erde, ERDE.krume, smoothstep(0.25, 0.75, ER.z)).mul(ER.z.add(0.45));
    return vec4(mix(stein, erde, ED).mul(mix(float(0.35), float(1), rand.x)), 1);
  })();
  m.normalNode = transformNormalToView(drehen(vq, NO));
  m.roughnessNode = mix(mix(float(0.92), float(0.62), smoothstep(0.35, 0.7, F.z)), mix(float(0.95), float(0.5), ERDE.nass.mul(smoothstep(0.7, 0.3, ER.w))), ED);
  m.envMapIntensity = 0.7;
  // leucht (je Brocken, sonst 0; Magier-Brocken nur ganz leicht), Farbe aus dem Element des Werfers: Glut steht tief in den Rissen, der Stein daneben fängt etwas davon; unter Erde schwächer
  const lu = vs.y, nah = F.w, kern = smoothstep(0.55, 0.95, nah), hof = pow(nah, 2.2);
  m.emissiveNode = mix(LEUCHT.mul(0.8), vec3(ERDE.glut), clamp(lu.sub(1), 0, 1)).mul(lu).mul(kern.mul(kern).mul(2.2).add(hof.mul(0.22))).mul(float(1).sub(ED.mul(0.8)));
  // Hände, Grabsteine: Glut sitzt dazu tief in Fugen und Gelenken (Verdeckung je Ecke), so bleibt sie auch von weitem lesbar
  if (o.fugen) m.emissiveNode = m.emissiveNode.add(vec3(ERDE.glut).mul(pow(smoothstep(0.62, 0.12, rand.x), 2)).mul(clamp(lu, 0, 2)).mul(F.z.add(0.35)).mul(o.fugen));
  return m;
}

// ---------- Pool aus Fels-Teilen ----------
// Brocken/Splitter fliegen mit Schwerkraft, prallen ab, rollen aus, liegen und sinken am Ende in den Boden.
// Spitzen/Platten wachsen aus dem Boden (Fuß bei p, Achse aus q), stehen, sinken zurück. Je Form mehrere Varianten (eigene Netze).
export class Fels {
  constructor(szene, art, n, o = {}) {
    this.art = art; this.n = n; this.liste = []; this.zahl = 0; n = plaetze(n);
    const mat = felsMaterial({ fuss: art === 'spitze' || art === 'platte' || art === 'grab' || art === 'gotik', klein: art === 'splitter', ...o });
    this.netze = ECKEN[art].map((_, v) => {
      const g = felsForm(art, v, new T.InstancedBufferGeometry()), A = {};
      for (const k of ['ort', 'dreh', 'mass']) { A[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(k, A[k]); }
      g.instanceCount = 0;
      const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.castShadow = o.schatten ?? true; mesh.receiveShadow = true;
      szene.add(mesh); return { mesh, g, A, i: 0 };
    });
    this._d = new T.Quaternion(); this._a = new T.Vector3(); this._u = new T.Vector3(); this._p = new T.Vector3();
  }
  // o: p, v, q (Quaternion) oder zufällig, w (Drehgeschwindigkeit), groesse (Zahl oder [x,y,z]), leben, warte, schwer, luft, prall, reib,
  //    sinken (s, am Ende), halt (true: Lage setzt der Aufrufer), steig { an, halt, ab } (Spitze/Platte wächst), auf(s, tempo) beim Aufprall
  setzen(o) {
    platzMachen(this);
    const gr = o.groesse ?? 0.2, g = Array.isArray(gr) ? new T.Vector3(...gr) : new T.Vector3(gr, gr * zw(0.75, 1), gr * zw(0.8, 1.1));
    const q = o.q ? o.q.clone() : new T.Quaternion().setFromEuler(new T.Euler(zuf() * 6.28, zuf() * 6.28, zuf() * 6.28));
    const s = { nr: JETZT.nr, p: o.p.clone(), v: (o.v ?? new T.Vector3()).clone(), q, w: (o.w ?? new T.Vector3(zw(-6, 6), zw(-6, 6), zw(-6, 6))).clone(), g, t: -(o.warte ?? 0),
      leben: o.leben ?? 3, schwer: o.schwer ?? 1, luft: o.luft ?? 0.15, prall: o.prall ?? 0.3, reib: o.reib ?? 2.5, sinken: o.sinken ?? 0.6, halt: !!o.halt,
      steig: o.steig ?? null, auf: o.auf ?? null, boden: o.boden ?? 0, rad: Math.max(g.x, g.y, g.z) * 0.85, liegt: false, saat: zuf() * 9, tief: 0, zitter: o.zitter ?? 0,
      leucht: o.leucht ?? 0, kuehl: o.kuehl ?? 0, held: !!o.held, form: o.form ?? Math.floor(zuf() * this.netze.length) % this.netze.length };
    this.liste.push(s);
    return s;
  }
  // welt: s seit dem letzten Bild (0 im Einfrieren), held: dasselbe für Steine mit held (laufen im Einfrieren weiter)
  schritt(welt, held = welt) {
    if (!this.liste.length && !this.zahl) return;
    if (welt > 0 || held > 0) for (const s of this.liste) {
      const dt = s.held ? held : welt; if (dt <= 0) continue;
      s.t += dt; auslauf(s, dt);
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
    for (const N of this.netze) N.i = 0;
    this.zahl = 0;
    for (const s of this.liste) {
      if (s.t < 0) continue;
      const p = this._p.copy(s.p);
      if (s.steig) {
        // Fuß bleibt bei p, Körper fährt entlang der eigenen Achse aus dem Boden und wieder hinein
        const St = s.steig, t = s.t, an = St.an ?? 0.12, ab = St.ab ?? 0.5, halt = St.halt ?? (s.leben - an - ab);
        let k = t < an ? 1 - Math.pow(1 - t / an, 3) : t < an + halt ? 1 : 1 - Math.pow(Math.min(1, (t - an - halt) / ab), 1.6);
        if (t < an * 1.6 && t >= an) k = 1 + 0.06 * Math.sin((t - an) / (an * 0.6) * Math.PI);
        const up = this._u.set(0, 1, 0).applyQuaternion(s.q);
        p.addScaledVector(up, -(1 - k) * s.g.y * 1.08);
        if (t > an + halt) { const z = s.zitter || 0.03; p.x += zw(-z, z); p.z += zw(-z, z); }
      } else {
        const ab = s.leben - s.sinken;
        if (s.t > ab) p.y -= s.rad * 2.1 * Math.min(1, (s.t - ab) / s.sinken);
      }
      const N = this.netze[s.form], i = N.i++; this.zahl++;
      N.A.ort.setXYZW(i, p.x, p.y, p.z, s.saat + 16 * s.nr); N.A.dreh.setXYZW(i, s.q.x, s.q.y, s.q.z, s.q.w); { const k = s._aus ?? 1; N.A.mass.setXYZW(i, s.g.x * k, s.g.y * k, s.g.z * k, s.leucht); }   // voller Vorrat: der älteste Stein schrumpft weg
    }
    for (const N of this.netze) { N.g.instanceCount = N.i; N.mesh.visible = N.i > 0; if (N.i) for (const k in N.A) N.A[k].needsUpdate = true; }
  }
  leeren() { this.liste = []; this.zahl = 0; for (const N of this.netze) { N.g.instanceCount = 0; N.mesh.visible = false; } }
  vorwaermen() { for (let f = 0; f < this.netze.length; f++) this.setzen({ p: new T.Vector3(0, -40, 0), leben: 0.5, halt: true, form: f }); this.schritt(0.001); }
}

// ---------- Risse am Boden: Schollen brechen von der Mitte aus auf und kippen hoch, lockere Erde liegt darüber; mit grube > 0 sackt ein Loch
// ein, dessen Wände und Sohle man beim Umhergehen sieht (Strahl läuft in die Tiefe). Ein Aufruf für alle Risse des Pools ----------
const KASTEN = new T.BoxGeometry(2, 2.4, 2);
export class Risse {
  constructor(szene, n = 10) {
    this.n = n; this.liste = []; this.zahl = 0; n = plaetze(n);
    const g = new T.InstancedBufferGeometry(); g.index = KASTEN.index; g.setAttribute('position', KASTEN.getAttribute('position'));
    this.A = {}; for (const k of ['ort', 'dat', 'art', 'glut']) { this.A[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(k, this.A[k]); }
    g.instanceCount = 0;
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.BackSide; m.depthTest = false; m.toneMapped = false;
    const ort = attribute('ort', 'vec4'), welt = ort.xyz.add(positionLocal.mul(vec3(ort.w, 1, ort.w))), flaeche = varying(welt), o = varying(ort), d = varying(attribute('dat', 'vec4')), k = varying(attribute('art', 'vec4')), gl = varying(attribute('glut', 'vec4'));
    m.vertexNode = clip(welt);
    const { t: AUF } = blatt('aufbruch'), { t: REICH } = blatt('erdreich');
    m.colorNode = Fn(() => {
      // o: Mitte, Radius; d: offen, Deckung, Grube (Anteil am Radius), Fläche; k: Kosinus, Sinus, Bild (x, y im Atlas)
      const wp = szenePunkt(flaeche, szeneTiefe()).toVar(), lp = wp.sub(o.xyz).toVar(), r = length(lp.xz).div(o.w).toVar();
      const lage = smoothstep(0.58, 0.78, szeneNormale(wp).y).mul(amBoden(lp, 0.22, 0.6));
      const q = lp.xz.div(o.w), p = vec2(q.x.mul(k.x).sub(q.y.mul(k.y)), q.x.mul(k.y).add(q.y.mul(k.x)));
      const t = texture(AUF, clamp(p.mul(0.25).add(0.25), 0.004, 0.496).add(k.zw)).toVar(), e = texture(REICH, wp.xz.mul(0.62)).toVar();
      const reich = float(1).sub(smoothstep(d.x.mul(1.12).sub(0.14), d.x.mul(1.12), r.add(t.w.sub(0.5).mul(0.1)))).toVar();
      // Spalt wird breiter, je weiter der Boden offen ist
      const schwelle = mix(float(0.98), float(0.34), d.x), spalt = smoothstep(schwelle, schwelle.add(0.22), t.z.add(e.z.sub(0.5).mul(0.12))).mul(reich);
      const locker = smoothstep(0.34, 0.62, t.w.mul(d.w.mul(0.45).add(0.62)).add(e.w.sub(0.5).mul(0.5))).mul(reich).mul(clamp(d.w.mul(1.3), 0, 1));
      // Neigung der Schollen zurückgedreht in die Welt, dazu die Krumen
      const s0 = schraeg(t).mul(reich), s = vec2(s0.x.mul(k.x).add(s0.y.mul(k.y)), s0.y.mul(k.x).sub(s0.x.mul(k.y))), n = normalize(vec3(s.x.mul(1.5).add(e.x.sub(0.5).mul(1.5)), 0.85, s.y.mul(1.5).add(float(0.5).sub(e.y).mul(1.5))));
      const li = clamp(dot(n, ERDE.lichtDir), 0, 1), kipp = clamp(length(s).mul(1.4), 0, 1);
      const hell = li.mul(1.05).add(0.12).mul(LICHT);
      const boden = mix(ERDE.erde, ERDE.krume, smoothstep(0.2, 0.85, e.z.add(li.mul(0.25)))).mul(1.15).mul(hell).toVar();
      const a = max(locker.mul(0.9), kipp.mul(0.75).mul(reich)).toVar(), farbe = boden.toVar();
      farbe.assign(mix(farbe, ERDE.spalt.mul(LICHT), spalt)); a.assign(max(a, spalt.mul(0.97)));
      // Glut tief im Spalt (gl.x): läuft von der Mitte nach außen (gl.y = Front) und erlischt außen zuerst
      const tiefGlut = pow(smoothstep(0.72, 1.0, t.z.add(e.z.sub(0.5).mul(0.2))), 2).mul(spalt).mul(gl.x).mul(0.3).mul(smoothstep(gl.y, gl.y.sub(0.35), r)).mul(smoothstep(0.25, 0.75, e.z));
      farbe.addAssign(ERDE.glut.mul(tiefGlut));
      // Grube: vom Boden aus dem Blick folgen, bis er auf Wand oder Sohle trifft
      If(d.z.greaterThan(0.02).and(r.lessThan(d.z.mul(1.25))), () => {
        const g = d.z.mul(o.w), v = normalize(wp.sub(cameraPosition)), T0 = g.mul(1.15), stufe = v.div(max(v.y.negate(), 0.12)).mul(T0.div(14)), x = lp.toVar(), ein = float(0).toVar(), tiefe = float(0).toVar(), rn = float(0).toVar();
        const rau = y => texture(REICH, y.mul(0.11).add(k.zw)).level(2).w.sub(0.5).mul(1.1);
        const rand0 = r.div(d.z).add(rau(wp.xz)).toVar();
        Loop({ start: int(0), end: int(14), type: 'int', condition: '<' }, () => {
          rn.assign(length(x.xz).div(g).add(rau(x.xz.add(o.xz)))); const grund = T0.mul(smoothstep(1.0, 0.72, rn)).negate();
          ein.assign(select(x.y.sub(lp.y).greaterThan(grund), float(1), float(0)));
          If(ein.greaterThan(0.5), () => { x.addAssign(stufe); });
        });
        tiefe.assign(clamp(lp.y.sub(x.y).div(T0), 0, 1));
        const wand = smoothstep(0.72, 0.86, rn), we = texture(REICH, mix(x.xz, vec2(x.x.add(x.z), x.y.mul(1.4)), wand).mul(0.8)), innen = normalize(vec3(x.x.negate(), 0.001, x.z.negate()));
        const nw = normalize(mix(vec3(0, 1, 0), innen.add(vec3(0, 0.3, 0)), wand).add(vec3(we.x.sub(0.5), 0, we.y.sub(0.5)).mul(1.4))), lw = clamp(dot(nw, ERDE.lichtDir), 0, 1).mul(0.95).add(0.1);
        const loch = float(1).sub(smoothstep(0.98, 1.02, rand0)).mul(smoothstep(0.02, 0.08, d.z));
        const lf = mix(ERDE.erde, ERDE.krume, we.z).mul(lw).mul(LICHT).mul(pow(float(1).sub(tiefe), 1.6).mul(0.95).add(0.05));
        farbe.assign(mix(farbe, lf, loch)); a.assign(max(a, loch));
      });
      const da = clamp(a, 0, 1).mul(d.y).mul(lage).mul(float(1).sub(smoothstep(0.94, 1, r)));
      return vec4(farbe.mul(da), da);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.visible = false; this.mesh.renderOrder = 1.8;
    // nicht nach Sichtfeld aussortieren: das Vorwärmen legt den Riss weit unter die Welt, sonst entsteht sein Shader erst beim ersten Zauber
    this.mesh.frustumCulled = false; szene.add(this.mesh);
  }
  // o: p, radius, dauer, auf (s bis ganz offen), grube (0..1, Anteil des Radius), grubeAuf, grubeZu (Zeitpunkt, ab dem sie sich schließt), flaeche, drehung,
  // glut (0..2, Leuchten tief in den Spalten), kuehl (s, bis es erlischt)
  setzen(o) {
    platzMachen(this, verbraucht);
    const w = o.drehung ?? zuf() * 6.28;
    const f = { t: 0, radius: 2, dauer: 8, auf: 0.18, grube: 0, grubeAuf: 0.25, grubeZu: 99, flaeche: 0.6, ...o, p: o.p.clone(), c: Math.cos(w), s: Math.sin(w), u: zuf() < 0.5 ? 0 : 0.5, v: zuf() < 0.5 ? 0 : 0.5, glut: o.glut ?? 0, kuehl: o.kuehl ?? 1.1 };
    this.liste.push(f); return f;
  }
  schritt(dt) {
    if (!this.liste.length && !this.zahl) return;
    const A = this.A; let i = 0;
    for (const f of this.liste) {
      f.t += dt; const da = auslauf(f, dt), auf = 1 - Math.pow(1 - Math.min(1, f.t / f.auf), 2.5);
      const deck = Math.min(1, f.t / 0.03) * (1 - Math.max(0, Math.min(1, (f.t - f.dauer * 0.72) / (f.dauer * 0.28))));
      const gr = f.grube * Math.min(1, f.t / f.grubeAuf) * (1 - Math.max(0, Math.min(1, (f.t - f.grubeZu) / 0.35)));
      A.ort.setXYZW(i, f.p.x, f.p.y, f.p.z, f.radius); A.dat.setXYZW(i, auf, deck * da, gr, f.flaeche); A.art.setXYZW(i, f.c, f.s, f.u, f.v);
      const heiss = f.glut * Math.min(1, f.t / 0.06) * Math.exp(-Math.max(0, f.t - 0.3) / f.kuehl); A.glut.setXYZW(i++, heiss < 0.01 ? 0 : heiss, 1.25 * (0.25 + 0.75 * auf) * (0.35 + 0.65 * Math.exp(-f.t / (f.kuehl * 2.5))), 0, 0);
    }
    this.liste = this.liste.filter(f => f.t <= f.dauer); this.zahl = i;
    this.mesh.geometry.instanceCount = i; this.mesh.visible = i > 0; for (const k in A) A[k].needsUpdate = true;
  }
  leeren() { this.liste = []; this.zahl = 0; this.mesh.geometry.instanceCount = 0; this.mesh.visible = false; }
}

// ---------- Erdstoß: Dreck und Klumpen fliegen hoch, Staub quillt nach (Bildfolge dreck.py). Steht mit dem Fuß bei p, wirft entlang achse ----------
export class Erdstoss {
  constructor(szene, n = 40) {
    this.n = n; this.liste = []; this.zahl = 0; n = plaetze(n); const E = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry();
    g.index = E.index; g.setAttribute('position', E.getAttribute('position')); g.setAttribute('uv', E.getAttribute('uv'));
    this.A = {}; for (const k of ['ort', 'dat', 'achse']) { this.A[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(k, this.A[k]); }
    g.instanceCount = 0;
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.DoubleSide; m.toneMapped = false;
    const ort = attribute('ort', 'vec4'), dat = attribute('dat', 'vec4'), achse = attribute('achse', 'vec4'), d = varying(dat), x = varying(achse);
    // d: Deckung, Fortschritt 0..1, Breite/Höhe (Vorzeichen spiegelt), Variante; achse.w: Anteil Staub
    const p = positionLocal.xy, hoch = normalize(achse.xyz.add(kameraHoch().mul(0.3))), welt = tafel(ort.xyz, hoch, vec2(p.x, p.y.add(0.47)), vec2(ort.w.mul(abs(dat.z)), ort.w), ort.w.mul(0.12).max(0.12)), vw = varying(welt), gr = varying(ort.w);
    m.vertexNode = clip(welt);
    m.colorNode = Fn(() => {
      const f = vec2(select(d.z.lessThan(0), float(1).sub(uv().x), uv().x), uv().y);
      const b = bildFolge('erdstoss', f, d.y.mul(31), { ab: d.w.mul(32), n: 32 }), zu = length(vw.sub(cameraPosition)), nah = smoothstep(0.5, 1.8, zu);
      const frei = float(1).sub(clamp(x.y.mul(1.5), 0, 1)), weich = smoothstep(0, clamp(gr.mul(mix(float(0.14), float(0.3), frei)), 0.12, 0.9), szeneTiefe().sub(positionView.z.negate()));   // läuft vor Wand, Boden und Figur aus
      const deck = max(b.x, 1e-3), dreck = clamp(b.y.div(deck), 0, 1), licht = b.z.div(deck), staub = float(1).sub(dreck);
      // Fuß läuft aus: von oben gesehen stand der untere Bildrand sonst als gerade Kante im Bild (je steiler der Blick, desto weiter)
      const steil = abs(vw.y.sub(cameraPosition.y)).div(max(zu, 0.1)), fuss = smoothstep(0, mix(float(0.05), float(0.42), smoothstep(0.1, 0.75, steil)), f.y).mul(smoothstep(0, 0.12, f.x.min(float(1).sub(f.x)))).mul(smoothstep(0, 0.14, float(1).sub(f.y)));   // seitlich und oben ohne Bildkante
      const da = b.x.mul(mix(float(1), x.w, staub)).mul(d.x).mul(nah).mul(weich).mul(fuss);
      const c = mix(vec3(ERDE.staub), mix(ERDE.erde, ERDE.krume, 0.72).mul(1.9), dreck).mul(licht.mul(1.15).add(0.06)).add(ERDE.krume.mul(b.w).mul(0.9));
      return vec4(c.mul(LICHT), 1).mul(da);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 23; szene.add(this.mesh);
  }
  // o: p, groesse (Höhe m), breit, dauer, deck, staub 0..1, achse (Richtung), warte, held
  setzen(o) {
    platzMachen(this);
    this.liste.push({ t: -(o.warte ?? 0), p: o.p.clone(), a: o.achse ?? new T.Vector3(0, 1, 0), g: o.groesse ?? 1.6, b: (o.breit ?? 1) * (zuf() < 0.5 ? -1 : 1), dauer: o.dauer ?? 0.9, deck: o.deck ?? 1, staub: o.staub ?? 0.8, held: !!o.held, f: zuf() < 0.5 ? 0 : 1 });
  }
  schritt(welt, held) {
    if (!this.liste.length && !this.zahl) return;
    let i = 0; const A = this.A;
    for (const s of this.liste) {
      const dt = s.held ? held : welt; s.t += dt; const da = auslauf(s, dt); if (s.t < 0) continue;
      const u = Math.min(1, s.t / s.dauer);
      A.ort.setXYZW(i, s.p.x, s.p.y, s.p.z, s.g * (0.92 + 0.14 * u)); A.dat.setXYZW(i, s.deck * da * (1 - Math.max(0, (u - 0.72) / 0.28)), Math.pow(u, 0.85), s.b, s.f); A.achse.setXYZW(i++, s.a.x, s.a.y, s.a.z, s.staub);
    }
    this.liste = this.liste.filter(s => s.t < s.dauer); this.zahl = i;
    this.mesh.geometry.instanceCount = i; this.mesh.visible = i > 0; for (const k in A) A[k].needsUpdate = true;
  }
  leeren() { this.liste = []; this.zahl = 0; this.mesh.geometry.instanceCount = 0; this.mesh.visible = false; }
}
