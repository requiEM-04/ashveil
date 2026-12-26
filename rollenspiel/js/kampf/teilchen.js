// Bausteine neben dem Volumen-Feuer (übernommen aus der Zauber-Ansicht; Boden je Teilchen statt fest bei 0): Funken (Streifen), Rauch- und Staubballen (weiche Billboards), Brandflecken am Boden,
// Blitz (verästelt, flackert neu), Trümmer, Lichter. Alles in festen Pools, damit im Kampf nichts neu kompiliert wird.
import * as T from 'drei';
import { UMGEBUNG, szeneTiefe } from './feuer.js?v=n0.132';
import { JETZT, elementFarbe, farbeSetzen, oelig } from './elementfarben.js?v=n0.132';
import { bildFolge, glutHell, blatt, BLAETTER, szenePunkt, szeneNormale, heldFrei, amBoden, HANG, plaetze, platzMachen, auslauf, wandMessen, wandHalten, ENG } from './bilderbuch.js?v=n0.132';

const { Fn, fwidth, float, vec2, vec3, vec4, uniform, uv, texture, varying, positionLocal, attribute, length, smoothstep, mix, clamp, pow, abs, max, exp, fract, sin, cos, dot, atan, select, floor, cameraPosition, positionWorld, positionView, uniformArray, Loop, int, dFdx, dFdy } = T.TSL;

// ---------- Zufall mit Saat (gleiche Bilder bei jedem Lauf) ----------
let SAAT = 1;
export const saat = (s) => { SAAT = s >>> 0 || 1; };
export const zuf = () => { SAAT = (SAAT + 0x6D2B79F5) >>> 0; let t = SAAT; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const zw = (a, b) => a + (b - a) * zuf();

const vormult = (m) => {
  m.transparent = true; m.forceSinglePass = true; m.depthWrite = false; m.toneMapped = false;
  m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
  return m;
};

// Ebene mit Instanz-Daten (je Instanz vec4 'dat' und vec3 'farbe')
function instanzEbene(n) {
  const g = new T.PlaneGeometry(1, 1);
  const dat = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); dat.setUsage(T.DynamicDrawUsage);
  const farbe = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); farbe.setUsage(T.DynamicDrawUsage);
  g.setAttribute('dat', dat); g.setAttribute('farbe', farbe);
  return { g, dat, farbe };
}

// Wirbel ohne Quellen (Drehung aus Sinus-Feldern), Beschleunigung auf v: billig, aber glaubhaft unruhig
function wirbel(p, t, v, st) {
  const x = p.x * 2.1, y = p.y * 1.7 - t * 1.3, z = p.z * 2.3;
  v.x += st * (Math.cos(y * 1.3 + t) * 0.9 + Math.sin(z * 2.1 + t * 1.7) * 0.6);
  v.y += st * (Math.cos(z * 1.1 - t) * 0.5 + Math.sin(x * 1.9 + t * 1.3) * 0.4);
  v.z += st * (Math.cos(x * 1.2 + t * 0.8) * 0.9 + Math.sin(y * 2.3 - t * 1.1) * 0.6);
}

// ---------- Funken: glühende Teilchen mit Spur, taumeln in der heißen Luft, prallen am Boden ab ----------
export const FUNKEN_DECK = uniform(0);
export class Funken {
  // o.deck / o.hell (Uniforms): eigener Deck-Wert und Helligkeit, z. B. Erdkrumen und Strohfasern (immer deckend, gedämpft)
  // o.stufe: Helligkeit je Teilchen beim Setzen (Funktion), z. B. Blut dunkler als Wasser
  constructor(szene, n = 900, o = {}) {
    this.n = n; this.liste = [];
    const DECK = o.deck ?? FUNKEN_DECK, HELL = o.hell ?? float(1);
    this.stufe = o.stufe ?? null; this.kuehl = o.kuehl ?? true;   // false: Farbe bleibt (Wassertropfen), sonst kühlt der Funke ins Rote ab und wird bräunlich
    // o.nah (m): Teilchen näher als das an der Kamera blenden aus (ein Tropfen, der auf die Kamera zufliegt, wird sonst ein großer weißer Stab)
    const NAH = o.nah ? smoothstep(o.nah * 0.4, o.nah, length(positionWorld.sub(cameraPosition))) : null;
    const { g, dat, farbe } = instanzEbene(n); this.dat = dat; this.farbe = farbe;
    // vormultipliziert: bei FUNKEN_DECK 0 rein additiv (Nacht), bei 1 deckend in eigener Farbe (heller Tag)
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
    m.toneMapped = false; m.side = T.DoubleSide; // Lage-Basis (Flug, quer, zur Kamera) ist linkshändig: Vorderseite zeigt weg
    const d = attribute('dat', 'vec4'), f = attribute('farbe', 'vec3');
    m.colorNode = Fn(() => {
      // Glühendes Teilchen mit Bewegungsspur: vorn ein kleiner heißer Kopf, dahinter ein Faden, der schmaler, dunkler und röter wird
      const p = uv().sub(0.5).mul(2), l = p.x.mul(0.5).add(0.5);
      const breit = mix(0.12, 0.85, pow(l, 1.6)), y = abs(p.y).div(breit);
      const faden = exp(y.mul(y).mul(-3.2)).mul(smoothstep(0.0, 0.5, l)).mul(float(1).sub(smoothstep(0.93, 1.0, l))).mul(float(1).sub(smoothstep(0.75, 1.0, abs(p.y))));
      const kopf = pow(l, 3);
      const k0 = faden.mul(mix(0.25, 1.0, kopf)).mul(d.x), k = NAH ? k0.mul(NAH) : k0;
      const heiss = mix(f.mul(vec3(1, mix(0.55, 1, kopf), mix(0.35, 1, kopf))), f.add(vec3(1, 0.85, 0.5).mul(max(f.x, max(f.y, f.z)).mul(0.3))), kopf.mul(faden).mul(d.y));
      const ton = f.div(max(f.x, max(f.y, f.z)).max(1e-3));
      const deck = mix(ton.mul(0.95), vec3(1.0, 0.96, 0.86), pow(faden, 4.0).mul(0.6));
      const kd = clamp(k.mul(1.6), 0, 1).mul(DECK);
      return vec4(mix(heiss.mul(k), deck.mul(HELL).mul(d.z).mul(kd), DECK), kd);
    })();
    this.mesh = new T.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 30;
    szene.add(this.mesh);
    this._m = new T.Matrix4(); this._a = new T.Vector3(); this._b = new T.Vector3(); this._c = new T.Vector3(); this._k = new T.Vector3();
  }
  // o: p, v, leben, farbe [r,g,b] (HDR), breite, schwer (g-Faktor), luft (Bremsen), auftrieb, ziel (Sog-Punkt), sog
  setzen(o) {
    // voll: aus zehn zufälligen geht das am weitesten verglühte, sonst reißen junge Teilchen mitten im Flug ab
    if (this.liste.length >= this.n) { const L = this.liste; let i = 0, alt = -1; for (let j = 0; j < 10; j++) { const k = Math.floor(zuf() * L.length), u = L[k].t / L[k].leben; if (u > alt) { alt = u; i = k; } } L[i] = L[L.length - 1]; L.pop(); }
    this.liste.push({ stufe: this.stufe?.() ?? 1, p: o.p.clone(), v: o.v.clone(), t: 0, leben: o.leben ?? 0.8, farbe: o.farbe ?? [6, 2.4, 0.6], breite: o.breite ?? 0.025,
      schwer: o.schwer ?? 1, luft: o.luft ?? 1.2, auftrieb: o.auftrieb ?? 0, ziel: o.ziel ?? null, sog: o.sog ?? 0, streck: o.streck ?? 0.045, flacker: zuf() * 9, wirr: o.wirr ?? (this.kuehl && o.schwer !== undefined && o.schwer > 0.9 ? 0 : 9), dick: zw(0.6, 1.25), boden: o.boden ?? -1e9 });
  }
  schritt(dt, kam) {
    const L = this.liste;
    for (const s of L) {
      s.t += dt;
      if (s.ziel) { const r = this._a.copy(s.ziel).sub(s.p); const d = Math.max(0.15, r.length()); s.v.addScaledVector(r.normalize(), s.sog * dt / Math.sqrt(d)); if (d < 0.25) s.t = s.leben; }
      s.v.y -= 9.8 * s.schwer * dt; s.v.y += s.auftrieb * dt;
      if (this.kuehl && s.wirr) wirbel(s.p, s.t + s.flacker, s.v, s.wirr * dt);   // Glut taumelt in der heißen Luft
      s.v.multiplyScalar(Math.exp(-s.luft * dt));
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < s.boden + 0.01 && s.v.y < 0) { s.p.y = s.boden + 0.01; s.v.y *= -0.32; s.v.x *= 0.6; s.v.z *= 0.6; }
    }
    this.liste = L.filter(s => s.t < s.leben);
    const kp = kam.position; let i = 0;
    for (const s of this.liste) {
      const u = s.t / s.leben;
      const sp = s.v.length();
      const lang = Math.max(s.breite * 2.5, sp * Math.min(s.streck, s.t));   // nie länger als der bisherige Weg, sonst ragt ein schneller Faden hinter den Schützen
      const x = this._a.copy(s.v).divideScalar(Math.max(sp, 1e-4));
      const zu = this._c.copy(kp).sub(s.p).normalize();
      const y = this._b.crossVectors(x, zu).normalize().multiplyScalar(Math.max(s.breite * s.dick * (1 - u * 0.45), s.p.distanceTo(kp) * 0.0011));
      const mitte = this._k.copy(s.p).addScaledVector(x, -lang * 0.4);
      x.multiplyScalar(lang);
      this._m.makeBasis(x, y, zu).setPosition(mitte);
      this.mesh.setMatrixAt(i, this._m);
      const hell = (1 - u) * (1 - u) * (0.75 + 0.25 * Math.sin(s.t * 40 + s.flacker));
      const k = this.kuehl ? 1 - u * 0.6 : 1;   // kühlt ab: wird röter (Wasser nicht)
      this.dat.setXYZW(i, hell * (this.kuehl ? 1.7 : 1), this.kuehl ? 1 : 0, s.stufe, 0);
      this.farbe.setXYZ(i, s.farbe[0], s.farbe[1] * k, s.farbe[2] * k * k);
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true; this.dat.needsUpdate = true; this.farbe.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
}

// ---------- Rauch und Staub: gerechnete Ballen (bilderbuch.js), quellen und zerfasern über ihr Leben, Licht von oben, Glut von unten ----------
const verblasst = s => s.t / s.leben;   // Vorrat voll: das am weitesten vergangene Stück geht, nicht das zuerst gesetzte
export class Ballen {
  constructor(szene, n = 260) {
    this.n = n; this.liste = [];
    const { g, dat, farbe } = instanzEbene(plaetze(n)); this.dat = dat; this.farbe = farbe; const P = plaetze(n);
    // Bodenhöhe je Ballen: unten weich ausblenden, sonst schneidet der Boden eine harte gerade Kante (Rückmeldung 10.12.)
    this.boden = new T.InstancedBufferAttribute(new Float32Array(P), 1); this.boden.setUsage(T.DynamicDrawUsage); g.setAttribute('boden', this.boden);
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
    this.ext = new T.InstancedBufferAttribute(new Float32Array(P * 4), 4); this.ext.setUsage(T.DynamicDrawUsage); g.setAttribute('ext', this.ext);
    const d = attribute('dat', 'vec4'), f = attribute('farbe', 'vec3'), bo = attribute('boden', 'float'), ex = attribute('ext', 'vec4');
    const GLIMMT = elementFarbe(ex.z, 'rauchGlut').xyz, HEISS = elementFarbe(ex.z, 'glut').xyz;
    m.colorNode = Fn(() => {
      // d: Deckung, Saat (0..9), Glut, Fortschritt 0..1; ext: laufendes Bild, Gas (0 Rauch und Staub, 1 durchscheinendes Gas), Element, Radius (m)
      const sp = d.y.fract().greaterThan(0.5).select(float(1).sub(uv().x), uv().x);
      // einzelne Bilder der Folge stoßen seitlich an ihren Rand: zur Tafelkante hin rund auslaufen lassen
      const s = bildFolge('schwade', vec2(sp, uv().y), ex.x, { ab: d.y.greaterThan(4.5).select(float(32), float(0)), n: 32 }).mul(float(1).sub(smoothstep(0.7, 0.98, length(uv().sub(0.5)).mul(2)))).toVar();
      const abst = length(positionWorld.sub(cameraPosition));
      const boden = smoothstep(bo.sub(0.02), bo.add(0.35), positionWorld.y), nah = smoothstep(0.5, 2.4, abst);
      // Der Ballen ist rund, die Tafel flach: je größer er ist, desto länger läuft er vor Wand, Boden und Figur aus. Die Tafel sitzt dafür ein
      // Stück vor seiner Mitte (schritt). Bis n0.131 gab es immer 33 cm und an der Berührung noch 18 % Deckung: eine sichtbare gerade Kante
      const weich = smoothstep(0, clamp(ex.w.mul(0.6), 0.15, 1.2), szeneTiefe().sub(positionView.z.negate()));
      const k = boden.mul(nah).mul(weich);
      // Rauch frisst sich vom Rand her auf: dünne Stellen reißen zuerst. Gas wird vor allem dünner, sonst blieben am Ende einzelne dunkle Bällchen stehen
      const frass = pow(d.w, 1.6).mul(mix(float(0.6), float(0.25), ex.y)), rest = clamp(s.x.sub(frass).div(float(1).sub(frass.mul(0.6))), 0, 1), a = rest.mul(d.x).mul(k);
      const hell = clamp(s.z.div(max(s.x, 0.02)), 0, 1), licht = pow(hell, 1.5).mul(1.9).add(0.14);
      // Gas: dünne Ränder leuchten durch, der dichte Kern bleibt dunkel. Am Boden liegt es im eigenen Schatten, die Kuppen fangen das Licht:
      // erst dieser Verlauf über die ganze Wolke gibt ihr Körper (viele Ballen übereinander mitteln ihre eigene Schattierung weg)
      const duenn = float(1).sub(smoothstep(0.1, 0.8, rest)), gas = ex.y, kuppe = smoothstep(0.05, 1.5, positionWorld.y.sub(bo));
      const farbe = f.mul(mix(vec3(1), mix(vec3(0.7, 0.75, 0.6), vec3(1.4, 1.4, 1.1), duenn).mul(mix(float(0.35), float(1.5), kuppe)), gas));
      // Glut sitzt in den Falten zwischen den Ballen (eigener Kanal, werkzeug/sim/falten.py) und kühlt von Orange auf Karmesin ab,
      // nie als rote Fläche. Das Gas leuchtet nur schwach, auf den Kuppen und an den dünnen Rändern: in den Falten hob es die Schatten auf und machte alles flach
      const h0 = d.z.mul(s.y).mul(6), hitze = h0.mul(smoothstep(0, 0.9, h0)).toVar(), riss = mix(GLIMMT.mul(1.5), HEISS.mul(0.9), smoothstep(0.15, 0.9, hitze)).mul(hitze.min(1.6));
      // Seuche (Dezember 2026): die Wolke ist schwarzgrün und glimmt von unten und innen, aus den Falten; oben bleibt sie schwarz
      const innen = float(1).sub(kuppe).mul(0.7).add(0.3), glut = mix(riss, GLIMMT.mul(d.z).mul(pow(max(s.y, 0), 0.6).mul(1.1).add(0.05).add(duenn.mul(0.1)).mul(innen).add(pow(hell, 2.4).mul(0.3))), gas);
      return vec4(farbe.mul(UMGEBUNG).mul(licht).add(glut).mul(a), a);
    })();
    this.mesh = new T.InstancedMesh(g, m, P); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 25;
    szene.add(this.mesh);
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._r = new T.Quaternion(); this._s = new T.Vector3(); this._z = new T.Vector3(0, 0, 1); this._a = new T.Vector3();
  }
  // o: p, v, groesse [anfang, ende], leben, deck, farbe [r,g,b] (linear), glut, auftrieb, luft, ziel+sog (Sog in einen Punkt), drall,
  //    nr (Farbe der Glut: Element, sonst das gerade geltende), halt: tragendes Stück einer großen Form, wird bei vollem Vorrat nie verdrängt
  setzen(o) {
    platzMachen(this, verblasst);
    this.liste.push({ wand: wandMessen(o.p), halt: o.halt, nr: o.nr ?? JETZT.nr, p: o.p.clone(), v: (o.v ?? new T.Vector3()).clone(), t: -(o.warte ?? 0), leben: o.leben ?? 2, g0: o.groesse?.[0] ?? 0.4, g1: o.groesse?.[1] ?? 1.2,
      deck: o.deck ?? 0.7, farbe: o.farbe ?? [0.12, 0.11, 0.1], glut: o.glut ?? 0, glutAb: o.glutAb ?? 3, auftrieb: o.auftrieb ?? 0.6, luft: o.luft ?? 1.5,
      ziel: o.ziel ?? null, sog: o.sog ?? 0, drall: o.drall ?? 0, roll: zw(-0.6, 0.6), rollV: zw(-0.25, 0.25), saat: zuf() * 9, bild: zuf() * 32, tempo: zw(7, 12), gas: o.gas ?? 0, ein: o.ein ?? 0.12, achse: o.achse ?? null, boden: o.boden ?? -1e9 });
  }
  // Druckwelle: Ballen im Umkreis r werden weggeblasen und vergehen rasch (sonst steht alter Ruß als dunkler Fleck vor der Explosion)
  vertreiben(p, r, wucht = 5) {
    for (const s of this.liste) {
      const d = s.p.distanceTo(p); if (d > r || s.t < 0) continue;
      s.v.addScaledVector(this._a.copy(s.p).sub(p).normalize(), wucht * (1 - 0.5 * d / r));
      s.t = Math.max(s.t, s.leben * 0.55); s.leben = Math.min(s.leben, s.t + 0.35);
    }
  }
  schritt(dt, kam) {
    this.uhr = (this.uhr || 0) + dt;
    for (const s of this.liste) {
      s.t += dt; auslauf(s, dt); if (s.t < 0) continue;
      if (s.ziel) {
        const r = this._a.copy(s.ziel).sub(s.p); const d = Math.max(0.2, r.length()); r.normalize();
        s.v.addScaledVector(r, s.sog * dt / Math.sqrt(d));
        if (s.drall) { const tang = new T.Vector3(-r.z, 0, r.x); s.v.addScaledVector(tang, s.drall * dt / d); }
        if (d < 0.35) s.t = Math.max(s.t, s.leben - 0.08);
      }
      s.v.y += s.auftrieb * dt; s.v.multiplyScalar(Math.exp(-s.luft * dt));
      s.p.addScaledVector(s.v, dt); s.roll += s.rollV * dt;
      if (s.p.y < s.boden + 0.05) s.p.y = s.boden + 0.05;
    }
    this.liste = this.liste.filter(s => s.t < s.leben);
    let i = 0;
    for (const s of this.liste) {
      if (s.t < 0) continue;
      const u = s.t / s.leben;
      // die Schwade füllt rund zwei Drittel der Tafel; quillt anfangs schnell, später träge
      let gr = (s.g0 + (s.g1 - s.g0) * (1 - Math.pow(1 - u, 2.2))) * 1.4; if (s.wand) gr *= wandHalten(s.wand, s.p, gr * 0.68);
      const deck = Math.min(1, s.deck * 1.1) * Math.min(1, s.t / s.ein) * (1 - (s.gas ? smooth01((u - 0.45) / 0.55) : smooth01((u - 0.6) / 0.4))) * (s._aus ?? 1);
      this._r.setFromAxisAngle(this._z, s.roll);
      this._q.copy(kam.quaternion).multiply(this._r);
      // ein Drittel Radius zur Kamera hin, im Bild gleich groß
      const weit = Math.max(0.01, this._a.copy(kam.position).sub(s.p).length()), vor = Math.min(gr * 0.33, weit * 0.4), kl = 1 - vor / weit;
      this._m.compose(this._a.multiplyScalar(vor / weit).add(s.p), this._q, this._s.set(gr * 2 * kl, gr * 2 * kl, 1));
      this.mesh.setMatrixAt(i, this._m);
      this.dat.setXYZW(i, deck, s.saat, s.glut * Math.exp(-s.t * s.glutAb * (s.gas ? 1 : 1.8)), u);   // Ruß kühlt schnell aus: Glut nur im ersten Moment
      // Gas liegt nie gleichmäßig: träge wandernde dichte und dünne Stellen über mehrere Meter
      const st_ = s.gas ? smooth01(0.5 + 0.5 * Math.sin(s.p.x * 1.3 + 1.9 * Math.sin(s.p.z * 0.8 + this.uhr * 0.25)) * Math.cos(s.p.z * 1.1 + 1.4 * Math.sin(s.p.x * 0.7 - this.uhr * 0.2))) : 0, dicht = s.gas ? 0.62 + 0.76 * st_ : 1;
      if (s.gas) this.dat.setZ(i, s.glut * Math.exp(-s.t * s.glutAb) * (0.08 + 1.35 * st_ * st_ * st_));   // es glimmt nur in einzelnen Nestern, dazwischen ist die Wolke schwarz
      this.farbe.setXYZ(i, s.farbe[0] * dicht, s.farbe[1] * dicht, s.farbe[2] * dicht);
      this.boden.setX(i, Math.max(s.boden, -1e4)); this.ext.setXYZW(i, s.bild + s.t * s.tempo * (1.4 - 0.7 * u), s.gas, s.nr, gr);
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true; this.dat.needsUpdate = true; this.farbe.needsUpdate = true; this.boden.needsUpdate = this.ext.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
}

// ---------- Ascheflocken: taumelnde, zerfranste Blättchen, vom Himmel beleuchtet (früher als weiße Stäbchen aus dem Funken-Vorrat) ----------
export class Flocken {
  constructor(szene, n = 80) {
    this.n = n; this.liste = []; const { g, dat } = instanzEbene(n); this.dat = dat;
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })), d = attribute('dat', 'vec4'), { t: KRUSTE } = blatt('kruste'); m.side = T.DoubleSide;
    m.colorNode = Fn(() => {
      // d: Deckung, Saat, Helligkeit
      const q = uv().sub(0.5).mul(2), k = texture(KRUSTE, uv().mul(0.11).add(vec2(d.y, d.y.mul(3.7))));
      const form = float(1).sub(smoothstep(0.62, 0.74, length(q.mul(vec2(1, 1.35))).add(k.w.sub(0.5).mul(0.9)).add(k.y.sub(0.5).mul(0.5))));
      const a = form.mul(d.x).mul(smoothstep(0.7, 1.8, length(positionWorld.sub(cameraPosition))));
      return vec4(vec3(0.30, 0.285, 0.27).mul(k.y.mul(0.7).add(0.5)).mul(d.z).mul(UMGEBUNG).mul(a), a);
    })();
    this.mesh = new T.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 24; szene.add(this.mesh);
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._e = new T.Euler(); this._s = new T.Vector3();
  }
  // o: p, v, leben, groesse (m)
  setzen(o) { if (this.liste.length >= this.n) this.liste.shift(); this.liste.push({ t: 0, saat: zuf(), hell: zw(0.5, 1.1), a: zuf() * 6.28, b: zuf() * 6.28, wa: zw(-2.2, 2.2), wb: zw(-1.6, 1.6), ...o }); }
  schritt(dt) {
    if (!this.liste.length && !this.mesh.count) return;
    let i = 0;
    for (const s of this.liste) {
      s.t += dt; if (s.t >= s.leben) continue;
      s.a += s.wa * dt; s.b += s.wb * dt;
      // schaukelt beim Fallen: Auftrieb und Seitendrift hängen an der Neigung
      s.p.x += (s.v.x + Math.sin(s.a) * 0.22) * dt; s.p.y += (s.v.y + Math.cos(s.a * 2) * 0.07) * dt; s.p.z += (s.v.z + Math.cos(s.b) * 0.18) * dt;
      this._m.compose(s.p, this._q.setFromEuler(this._e.set(s.a, s.b, s.a * 0.4)), this._s.set(s.groesse, s.groesse, 1)); this.mesh.setMatrixAt(i, this._m);
      this.dat.setXYZW(i++, Math.min(1, s.t / 0.6, (s.leben - s.t) / 0.8) * 0.85, s.saat, s.hell, 0);
    }
    this.liste = this.liste.filter(s => s.t < s.leben); this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = this.dat.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
}

// ---------- Lichtpunkte: kleiner heißer Kern mit weit auslaufendem Hof (Mündungslicht, Vorwarnung an der Klinge, Glimmer) ----------
// Ein Aufruf für alle. Sitzt ein Stück vor seinem Ort zur Kamera hin, damit er nicht im Körper steckt; weich an Wänden und Boden.
export class Lichtpunkte {
  constructor(szene, n = 48) {
    this.n = n; this.liste = [];
    const { g, dat, farbe } = instanzEbene(n); this.dat = dat; this.farbe = farbe;
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })), d = attribute('dat', 'vec4'), f = attribute('farbe', 'vec3');
    m.colorNode = Fn(() => {
      // d: Helligkeit, Hof, halbe Größe (m)
      const r = length(uv().sub(0.5)).mul(2).toVar(), rand = pow(clamp(float(1).sub(r.mul(r)), 0, 1), 2);
      const kern = exp(r.mul(r).mul(-90)), hof = float(1).div(r.mul(r).mul(70).add(1)).mul(rand).mul(d.y);
      const frei = smoothstep(d.z.mul(-0.35), d.z.mul(0.25), szeneTiefe().sub(positionView.z.negate()));
      const l = f.mul(hof).add(f.add(vec3(max(f.x, max(f.y, f.z)).mul(0.55))).mul(kern)).mul(d.x).mul(frei);
      return vec4(l, clamp(kern.add(hof.mul(0.5)).mul(d.x).mul(frei), 0, 1).mul(FUNKEN_DECK).mul(0.7));
    })();
    this.mesh = new T.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 31; szene.add(this.mesh);
    this._m = new T.Matrix4(); this._s = new T.Vector3(); this._p = new T.Vector3();
  }
  // o: p (folgt dem Vektor), groesse (m), dauer, farbe [r,g,b] (HDR), hof, an (s bis volle Helligkeit), waechst (Anteil)
  setzen(o) { if (this.liste.length >= this.n) this.liste.shift(); this.liste.push({ groesse: 1, dauer: 0.2, farbe: [4, 2, 0.8], hof: 0.35, an: 0.03, waechst: 0.4, t: 0, ...o }); }
  schritt(dt, kam) {
    if (!this.liste.length && !this.mesh.count) return;
    for (const s of this.liste) s.t += dt;
    this.liste = this.liste.filter(s => s.t < s.dauer);
    let i = 0;
    for (const s of this.liste) {
      const u = s.t / s.dauer, zu = this._p.copy(kam.position).sub(s.p), weit = zu.length() || 1;
      const gr = Math.max(s.groesse * (0.8 + s.waechst * u), weit * 0.014) * 1.5;   // auf 25 m noch gut zu sehen
      this._m.compose(zu.multiplyScalar(Math.min(0.3, weit * 0.1) / weit).add(s.p), kam.quaternion, this._s.set(gr, gr, 1)); this.mesh.setMatrixAt(i, this._m);
      this.dat.setXYZW(i, Math.min(1, s.t / s.an + 0.2) * Math.pow(1 - u, 1.6), s.hof, gr * 0.5, 0); this.farbe.setXYZ(i++, s.farbe[0], s.farbe[1], s.farbe[2]);
    }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = this.dat.needsUpdate = this.farbe.needsUpdate = true;
  }
}

// ---------- Feuerballen: kleine brennende Ballen, die fliegen, aufquellen und verrauchen (Flammenstrahl, Schweife, Stichflammen) ----------
// Bildfolge „luft“ (freie Explosion). pal: fünf Farb-Uniforms (Glut kühl → heiß), rauch: Rußfarbe (Uniform);
// ohne beide trägt jeder Ballen die Farben des Elements, in dem er entstanden ist
export class Feuerballen {
  constructor(szene, n, pal = null, rauch = null) {
    this.n = n; this.liste = [];
    const P = plaetze(n), { g, dat } = instanzEbene(P); this.dat = dat;
    let oel = null, stufen;
    this.gr = new T.InstancedBufferAttribute(new Float32Array(P), 1); this.gr.setUsage(T.DynamicDrawUsage); g.setAttribute('gr', this.gr);
    if (!pal) {
      this.nr = new T.InstancedBufferAttribute(new Float32Array(P), 1); this.nr.setUsage(T.DynamicDrawUsage); g.setAttribute('nr', this.nr);
      const nr = attribute('nr', 'float'), farbe = name => elementFarbe(nr, name).xyz;
      pal = [null, farbe('p1'), farbe('p2'), farbe('p3'), farbe('p4')]; rauch = farbe('rauch'); oel = farbe('oel'); stufen = elementFarbe(nr, 'stufen');
    }
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })), d = attribute('dat', 'vec4');
    const D = BLAETTER.luft, letztes = D.sp * D.ze - 1;
    m.colorNode = Fn(() => {
      // d: Deckung, Kraft, Anfang der Folge, Fortschritt 0..1
      let s = bildFolge('luft', uv(), mix(d.z, 1, d.w).mul(letztes));
      if (oel) s = oelig(s, oel).toVar();
      const nah = smoothstep(0.4, 1.4, length(positionWorld.sub(cameraPosition))), weich = smoothstep(0, clamp(attribute('gr', 'float').mul(0.6), 0.1, 0.8), szeneTiefe().sub(positionView.z.negate()));   // wie bei den Ballen: läuft mit der Größe aus
      const k = d.x.mul(nah).mul(weich), heiss = clamp(s.y.mul(2.2), 0, 1), a = s.x.mul(mix(0.38, 1, heiss));   // verrauchte Ballen decken nur noch dünn
      const c = glutHell(s.y, pal, d.y, stufen).add(vec3(rauch).mul(UMGEBUNG).mul(s.z).mul(0.8)).add(vec3(pal[2]).mul(s.w).mul(0.1));
      return vec4(c.mul(k), a.mul(k));
    })();
    this.mesh = new T.InstancedMesh(g, m, P); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 22;
    szene.add(this.mesh);
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._r = new T.Quaternion(); this._s = new T.Vector3(); this._a = new T.Vector3(); this._z = new T.Vector3(0, 0, 1);
  }
  // o: p, v, groesse [anfang, ende] (Radius m), leben, kraft, von (Anfang der Folge 0..1), deck, auftrieb, luft, boden, warte
  setzen(o) {
    platzMachen(this);
    this.liste.push({ nr: JETZT.nr, p: o.p.clone(), v: (o.v ?? new T.Vector3()).clone(), t: -(o.warte ?? 0), leben: o.leben ?? 0.6, g0: o.groesse?.[0] ?? 0.2, g1: o.groesse?.[1] ?? 0.8, kraft: o.kraft ?? 1, von: o.von ?? 0.08,
      deck: o.deck ?? 1, auftrieb: o.auftrieb ?? 0.8, luft: o.luft ?? 1.5, roll: zuf() * 6.28, rollV: zw(-1.2, 1.2), boden: o.boden ?? -1e9 });
  }
  schritt(dt, kam) {
    for (const s of this.liste) {
      s.t += dt; auslauf(s, dt); if (s.t < 0) continue;
      s.v.y += s.auftrieb * dt; s.v.multiplyScalar(Math.exp(-s.luft * dt)); s.p.addScaledVector(s.v, dt); s.roll += s.rollV * dt;
      if (s.p.y < s.boden + 0.1) { s.p.y = s.boden + 0.1; s.v.y = Math.max(0, s.v.y); }
    }
    this.liste = this.liste.filter(s => s.t < s.leben);
    let i = 0;
    for (const s of this.liste) {
      if (s.t < 0) continue;
      const u = s.t / s.leben, gr = (s.g0 + (s.g1 - s.g0) * (1 - (1 - u) * (1 - u))) * 1.7;
      this._r.setFromAxisAngle(this._z, s.roll); this._q.copy(kam.quaternion).multiply(this._r);
      const weit = Math.max(0.01, this._a.copy(kam.position).sub(s.p).length()), vor = Math.min(gr * 0.3, weit * 0.4), kl = 1 - vor / weit;
      this._m.compose(this._a.multiplyScalar(vor / weit).add(s.p), this._q, this._s.set(gr * 2 * kl, gr * 2 * kl, 1)); this.mesh.setMatrixAt(i, this._m); this.gr.setX(i, gr);
      this.nr?.setX(i, s.nr); this.dat.setXYZW(i++, s.deck * Math.min(1, s.t / 0.04) * (1 - smooth01((u - 0.6) / 0.4)) * (s._aus ?? 1), s.kraft, s.von, u);
    }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true; this.dat.needsUpdate = this.gr.needsUpdate = true; if (this.nr) this.nr.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
}

// ---------- Flecken am Boden (Scheibe oder Ring): verkohlte Kruste mit glühenden Rissen ----------
// Kein flaches Viereck: der Fleck wird über die Szenentiefe auf den Boden gelegt, folgt also Hang, Stufen und Wurzeln.
// Senkrechte Flächen und alles über dem Boden (Figuren, Mauern) bleiben frei.
const KASTEN = new T.BoxGeometry(2, 1.2, 2);
export class Flecken {
  constructor(szene, n = 8) {
    const { t: KRUSTE } = blatt('kruste');
    this.liste = [];
    for (let i = 0; i < n; i++) {
      const U = { deck: uniform(0), glut: uniform(0), saat: uniform(i * 3.7), ring: uniform(0), innen: uniform(0.7), farbeG: uniform(new T.Color('#ff5a14')), zeit: uniform(0), mitte: uniform(new T.Vector3()), radius: uniform(1),
        // heiße und weißglühende Stufe der Glut, Untergrund: Ruß innen, versengter Rand, Ascheflocken (aus dem Element-Blatt, setzen)
        heiss: uniform(new T.Color()), weiss: uniform(new T.Color()), russ: uniform(new T.Color()), rand: uniform(new T.Color()), asche: uniform(new T.Color()) };
      const m = vormult(new T.MeshBasicNodeMaterial({ fog: false }));
      m.side = T.BackSide; m.depthTest = false;
      const flaeche = varying(positionWorld);
      m.colorNode = Fn(() => {
        const wp = szenePunkt(flaeche, szeneTiefe()).toVar(), lp = wp.sub(U.mitte), p = lp.xz.div(U.radius), r = length(p);
        const steil = smoothstep(0.35, 0.65, szeneNormale(wp).y), hoch = amBoden(lp, 0.18, 0.5).mul(heldFrei(wp));
        const dreh = vec2(sin(U.saat.mul(5)), cos(U.saat.mul(5))), wq = vec2(lp.x.mul(dreh.y).sub(lp.z.mul(dreh.x)), lp.x.mul(dreh.x).add(lp.z.mul(dreh.y)));
        const k = texture(KRUSTE, wq.mul(0.34).add(U.saat)), gross = texture(KRUSTE, wq.div(U.radius).mul(0.23).add(U.saat.mul(1.7))).w;
        const rr = r.add(gross.sub(0.5).mul(0.75)).add(k.y.sub(0.5).mul(0.14)).add(k.w.sub(0.5).mul(0.16));
        const scheibe = float(1).sub(smoothstep(0.42, 0.9, rr)).mul(float(1).sub(smoothstep(0.86, 1.0, r)));   // am Kasten sicher null, sonst gerade Kante
        // Ring: Front läuft außen, dahinter bleibt eine verbrannte Spur, die nach innen ausdünnt
        const front = r.add(k.w.sub(0.5).mul(0.1)).add(k.y.sub(0.5).mul(0.05));
        const saum = smoothstep(U.innen.sub(0.35), 0.93, front).mul(float(1).sub(smoothstep(0.93, 1.0, front)));
        const form = mix(scheibe, saum, U.ring).mul(steil).mul(hoch);
        const aussen = smoothstep(0.35, 0.85, rr);
        // Kruste mit Relief, zum Rand hin nur noch versengt; helle Ascheflocken
        const relief = k.y.mul(1.7).add(0.15);
        let grund = mix(vec3(U.russ), vec3(U.rand), clamp(aussen.mul(0.75).add(k.y.sub(0.5).mul(0.3)), 0, 1)).mul(relief);
        grund = mix(grund, vec3(U.asche).mul(relief), k.z.mul(0.5).mul(float(1).sub(aussen.mul(0.6))));
        // Glut sitzt in den Rissen, kühlt vom Rand und an den schmalen Rissen zuerst ab und atmet langsam
        const atem = sin(U.zeit.mul(2.1).add(k.w.mul(19)).add(wq.x.mul(1.3))).mul(0.2).add(0.8);
        const t = U.glut.mul(float(1).sub(aussen.mul(0.8))).mul(atem).mul(mix(float(1), float(0.55), U.ring));
        const riss = smoothstep(float(1).sub(clamp(t.mul(0.62), 0, 0.97)), float(1.15).sub(t.mul(0.3)).max(0.5), k.x);
        const hitze = riss.mul(t).add(pow(k.x, 2).mul(t).mul(0.1));
        const hc = mix(mix(vec3(U.farbeG), vec3(U.heiss), smoothstep(0.35, 1.0, hitze)), vec3(U.weiss), smoothstep(1.1, 2.4, hitze));
        // Glühende Front des Rings: dünne, zerfaserte Linie statt flacher Scheibe
        const linie = exp(pow(front.sub(0.94).mul(U.radius).mul(7), 2).negate()).mul(smoothstep(0.35, 0.8, k.x.mul(0.6).add(k.w.mul(0.5)))).mul(U.ring).mul(U.glut).mul(steil).mul(hoch);
        const g = hc.mul(hitze).mul(2.6).mul(form).add(mix(vec3(U.farbeG), vec3(U.heiss), 0.5).mul(linie).mul(0.9));
        const a = clamp(form.mul(1.3), 0, 1).mul(mix(float(0.94), float(0.6), aussen)).mul(U.deck);
        return vec4(grund.mul(UMGEBUNG.mul(0.75).add(0.25)).mul(a).add(g.mul(U.deck.min(1).max(0))), a);
      })();
      const mesh = new T.Mesh(KASTEN, m);
      mesh.visible = false; mesh.renderOrder = 2;
      mesh.frustumCulled = false;   // wie Risse (erde.js): sonst baut das Vorwärmen unter der Welt den Shader nicht
      szene.add(mesh);
      this.liste.push({ mesh, U, frei: true, t: 0 });
    }
  }
  // o: p, radius, ring (0/1), innen, deck, glut, dauer, glutDauer, farbe
  setzen(o) {
    let f = this.liste.find(x => x.frei) || this.liste.reduce((a, b) => (a.t > b.t ? a : b));
    f.frei = false; f.t = 0; f.o = { radius: 1, ring: 0, innen: 0.7, deck: 0.85, glut: 1, dauer: 12, glutDauer: 4, wachsen: 0.12, ...o };
    f.mesh.position.copy(o.p); f.U.mitte.value.copy(o.p); f.U.saat.value = zuf() * 9; f.mesh.visible = true;
    f.U.ring.value = f.o.ring; f.U.innen.value = f.o.innen; f.U.farbeG.value.set(f.o.farbe ?? '#ff5a14');
    const E = JETZT.E; farbeSetzen(f.U.heiss, E.fleckHeiss); farbeSetzen(f.U.weiss, E.fleckWeiss); farbeSetzen(f.U.russ, E.fleckRuss); farbeSetzen(f.U.rand, E.fleckRand); farbeSetzen(f.U.asche, E.fleckAsche);
    return f;
  }
  schritt(dt) {
    for (const f of this.liste) {
      if (f.frei) continue;
      f.t += dt; const o = f.o;
      const w = Math.min(1, f.t / o.wachsen);
      const r = (typeof o.radius === 'function' ? o.radius(f.t) : o.radius) * (0.4 + 0.6 * w);
      f.mesh.scale.set(r, (0.5 + Math.min(0.6, r * HANG)) / 0.6, r); f.U.radius.value = r;
      f.U.deck.value = o.deck * Math.min(1, f.t / 0.06) * (1 - smooth01((f.t - o.dauer * 0.7) / (o.dauer * 0.3)));
      f.U.glut.value = o.glut * Math.exp(-f.t / o.glutDauer * 2.2);
      f.U.zeit.value = f.t;
      if (f.t > o.dauer) { f.frei = true; f.mesh.visible = false; }
    }
  }
  leeren() { for (const f of this.liste) { f.frei = true; f.mesh.visible = false; } }
}
const smooth01 = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

// ---------- Licht der Effekte: jede Quelle eine Kugel, die Boden und Figuren in ihrer Reichweite aufhellt ----------
// Rechnet auf dem fertigen Bild (Farbe × (1 + Licht)), Lage und Neigung der Flächen aus der Szenentiefe. Kostet nur die Bildpunkte
// in Reichweite, die Zahl der Lichter steckt in keinem Material. So können auch auf „leicht“ 16 Quellen gleichzeitig leuchten.
export const LICHT_GRUND = uniform(1);   // wie hell die Szene ohne Effekte ist (nachts klein: ein Funke zählt viel)
export class Lichtkugeln {
  // Ein Kasten um alle brennenden Lichter, ein Aufruf: je Bildpunkt werden die Lichter addiert (einzeln gezeichnet würden sie sich
  // multiplizieren und mehrere Einschläge am selben Ort ins Weiße überlaufen)
  constructor(szene, n = 16) {
    this.n = n; this.plaetze = Array.from({ length: n }, () => ({ halter: null, p: new T.Vector3(0, -500, 0), farbe: new T.Color(), weite: 6, st: 0 }));
    this.ort = Array.from({ length: n }, () => new T.Vector4()); this.farbe = Array.from({ length: n }, () => new T.Vector4());
    const O = uniformArray(this.ort, 'vec4'), F = uniformArray(this.farbe, 'vec4'); this.zahl = uniform(0, 'int');
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false, side: T.BackSide });
    m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.DstColorFactor; m.blendDst = T.OneFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor;
    m.toneMapped = false;
    const vw = varying(positionWorld);
    m.colorNode = Fn(() => {
      const p = szenePunkt(vw, szeneTiefe()).toVar(), N = szeneNormale(p).toVar(), summe = vec3(0).toVar();
      Loop({ start: int(0), end: this.zahl, type: 'int', condition: '<' }, ({ i }) => {
        const o = O.element(i), zu = o.xyz.sub(p).toVar(), d = length(zu).toVar(), x = d.div(o.w);
        const rand = pow(clamp(float(1).sub(x.mul(x).mul(x).mul(x)), 0, 1), 2), abfall = rand.div(pow(d, 1.6).add(0.35));
        summe.addAssign(F.element(i).xyz.mul(abfall).mul(clamp(dot(N, zu.div(max(d, 1e-3))).mul(0.5).add(0.5), 0, 1)));
      });
      const l = summe.div(LICHT_GRUND).toVar();
      return vec4(l.div(max(l.x, max(l.y, l.z)).mul(mix(0.055, 0.26, ENG)).add(1)), 0);   // ganz nah nicht ins Weiße. Enge Räume: Hand und Wände stehen dicht am Licht und liefen gelb aus
    })();
    this.mesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; szene.add(this.mesh);
    this._a = new T.Vector3(); this._b = new T.Vector3();
  }
  // freier Platz, sonst der schwächste
  nimm() { return this.plaetze.find(x => !x.halter) || this.plaetze.reduce((a, b) => (a.st < b.st ? a : b)); }
  schritt() {
    let i = 0; const a = this._a.setScalar(1e9), b = this._b.setScalar(-1e9);
    for (const L of this.plaetze) {
      if (!L.halter || L.st <= 0.01) continue;
      const p = L.p, w = L.weite;
      this.ort[i].set(p.x, p.y, p.z, w); this.farbe[i].set(L.farbe.r * L.st, L.farbe.g * L.st, L.farbe.b * L.st, 0); i++;
      a.set(Math.min(a.x, p.x - w), Math.min(a.y, p.y - w), Math.min(a.z, p.z - w)); b.set(Math.max(b.x, p.x + w), Math.max(b.y, p.y + w), Math.max(b.z, p.z + w));
    }
    this.zahl.value = i; this.mesh.visible = i > 0;
    if (i) { this.mesh.position.addVectors(a, b).multiplyScalar(0.5); this.mesh.scale.subVectors(b, a); }
  }
}

// ---------- Blitz: verästelter Pfad, Kern additiv weiß, Hülle farbig deckend (liest sich auch vor hellem Himmel) ----------
export class Blitze {
  // Ein Blitz = ein durchgehendes Band je Ast (Gehrung an jedem Knick, spitze Enden), alle Blitze eines Pools in einem Netz und einem Aufruf.
  // Quer über das Band: weißglühender Faden, Hof in der Element-Farbe, außen schwarzer, zerfaserter Rauch mit glimmendem Rand.
  // Nach dem Einschlag bleibt der schwarze Riss kurz in der Luft stehen und zerfällt.
  // o.element: jeder Blitz trägt die Farben des Elements, in dem er entstanden ist; sonst gelten die Uniforms U (kern, huelle, mitte, deck)
  constructor(szene, n = 6, o = {}) {
    this.szene = szene; this.liste = Array.from({ length: n }, () => ({ frei: true }));
    this.U = { kern: uniform(new T.Color(6, 8, 7)), huelle: uniform(new T.Color('#16c98a')), hell: uniform(1), mitte: uniform(new T.Color(1, 1, 1)), deck: uniform(0.85), zeit: uniform(0) };
    const U = this.U, V = this.V = Math.min(12000, n * 340), g = new T.BufferGeometry();
    const puff = (name, k) => { const a = new T.BufferAttribute(new Float32Array(V * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.aP = puff('position', 3); this.aD = puff('dat', 4); this.aE = puff('ext', 3); this._nr = 0;
    const ix = new Uint32Array((V / 2 - 1) * 6);
    for (let i = 0; i < V / 2 - 1; i++) ix.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6);
    g.setIndex(new T.BufferAttribute(ix, 1)); g.setDrawRange(0, 0);
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.DoubleSide;
    const { t: KRUSTE } = blatt('kruste'), d = attribute('dat', 'vec4'), e = attribute('ext', 'vec3');
    const huelle = o.element ? elementFarbe(e.z, 'blitzHuelle') : vec4(vec3(U.huelle), U.deck), kern = o.element ? elementFarbe(e.z, 'blitzKern').xyz : vec3(U.kern), mitteD = o.element ? elementFarbe(e.z, 'blitzMitte') : vec4(vec3(U.mitte), 0), mitte = mitteD.xyz;
    m.colorNode = Fn(() => {
      // d: quer -1..1, Länge (m), Helligkeit, Zerfall 0..1; e: halbe Breite (m), Saat, Element
      const x = abs(d.x), h = d.z, z = d.w;
      const k = texture(KRUSTE, vec2(d.y.mul(0.42).add(e.y), d.x.mul(e.x).mul(0.8).add(e.y.mul(1.7)).add(U.zeit.mul(0.11))));
      const r = x.add(k.w.sub(0.5).mul(0.85)).add(k.y.sub(0.5).mul(0.55));
      const form = float(1).sub(smoothstep(mix(float(0.22), float(-0.75), z), mix(float(0.88), float(-0.2), z), r)).mul(float(1).sub(smoothstep(0.82, 1.0, x)));
      const a = clamp(form.mul(huelle.w), 0, 0.94);
      // Faden und Hof nie schmaler als ein Bildpunkt (dafür schwächer), sonst zerfällt ein ferner oder dünner Blitz in eine Punktreihe
      const px = fwidth(d.x).mul(0.75), linie = sch => { const sch2 = float(1).div(px.mul(px).add(1 / sch)); return exp(x.mul(x).mul(sch2).negate()).mul(sch2.div(sch).sqrt()); };
      const faden = linie(190), hof = linie(26), saum = form.mul(float(1).sub(form)).mul(4);
      const kmax = max(kern.r, max(kern.g, kern.b));
      // Dunkle Blitze: im Einschlag weißglühend, gleich danach ist die Mitte schwarz und nur zwei zerfressene Ränder glühen. Zu schmal im Bild: normaler Faden
      const xr = d.x.add(k.w.sub(0.5).mul(0.3)), dunkel = mitteD.w.mul(smoothstep(0.17, 0.08, fwidth(d.x))).mul(smoothstep(0.8, 0.45, h));
      const quad = v => v.mul(v), rand = exp(quad(abs(xr).sub(0.33)).mul(-170)).mul(k.x.mul(0.9).add(0.45)), nach = pow(h, 0.45).mul(float(1).sub(z)), heiss = kern.mul(0.55).add(vec3(kmax.mul(0.42)));
      const c = huelle.xyz.mul(UMGEBUNG).mul(a)
        .add(mix(heiss.mul(faden).mul(h), heiss.mul(0.3).add(mitte.mul(0.8)).mul(rand).mul(nach), dunkel))
        .add(mitte.mul(mix(hof.mul(h).mul(0.8), exp(quad(abs(xr).sub(0.4)).mul(-22)).mul(nach).mul(0.16), dunkel)))
        .add(mitte.mul(saum).mul(h.mul(0.22).add(float(1).sub(z).mul(0.06))).mul(k.x.mul(0.8).add(0.35)))
        .mul(U.hell).mul(UMGEBUNG.mul(0.6).add(0.9));
      return vec4(c, a);
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 40; this.mesh.visible = false; szene.add(this.mesh);
    this._v = new T.Vector3(); this._w = new T.Vector3(); this._z = new T.Vector3(); this._y = new T.Vector3();
  }
  // verästelter Pfad: Mittelpunkt-Verschiebung, Äste zweigen ab (große Blitze auch an den Ästen)
  pfad(a, b, tiefe = 6, wild = 0.2, aeste = true, breite = 1) {
    let pts = [a.clone(), b.clone()];
    const len = a.distanceTo(b);
    let m = len * wild;
    for (let l = 0; l < tiefe; l++) {
      const neu = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i], p1 = pts[i + 1];
        const mid = p0.clone().lerp(p1, 0.5 + zw(-0.16, 0.16));
        mid.add(new T.Vector3(zw(-1, 1), zw(-1, 1), zw(-1, 1)).multiplyScalar(m));
        neu.push(mid, p1);
      }
      pts = neu; m *= 0.5;
    }
    const zweige = [{ pts, breite, st: 1 }];
    if (aeste && pts.length > 16) {
      const k = breite > 0.7 ? 3 + Math.floor(zuf() * 3) : 1 + Math.floor(zuf() * 2);
      for (let j = 0; j < k; j++) {
        const i = 3 + Math.floor(zuf() * (pts.length * 0.8));
        const p = pts[i]; const dir = pts[Math.min(pts.length - 1, i + 6)].clone().sub(p).normalize();
        dir.add(new T.Vector3(zw(-1, 1), zw(-0.6, 0.5), zw(-1, 1)).multiplyScalar(0.9)).normalize();
        const ast = this.pfad(p, p.clone().addScaledVector(dir, len * zw(0.12, 0.34)), Math.max(3, tiefe - 2), 0.24, false, breite * 0.5)[0];
        ast.st = 0.6; zweige.push(ast);
        if (breite > 0.7 && zuf() < 0.6) {
          const q = ast.pts[3 + Math.floor(zuf() * (ast.pts.length - 5))], d2 = dir.clone().add(new T.Vector3(zw(-1, 1), zw(-0.8, 0.6), zw(-1, 1))).normalize();
          const sub = this.pfad(q, q.clone().addScaledVector(d2, len * zw(0.05, 0.12)), 2, 0.26, false, breite * 0.3)[0];
          sub.st = 0.4; zweige.push(sub);
        }
      }
    }
    return zweige;
  }
  // Blitz von a nach b, flackert und schlägt bis zu 3-mal neu ein
  setzen(a, b, o = {}) {
    const f = this.liste.find(x => x.frei) || this.liste[0];
    f.frei = false; f.t = 0; f.nr = JETZT.nr; f.a = a.clone(); f.b = b.clone(); f.leben = o.leben ?? 0.42; f.breite = o.breite ?? 1;
    f.neu = o.neu ?? [0, 0.07, 0.16, 0.26]; f.ni = 0; f.zweige = null; f.wild = o.wild ?? 0.2; f.saat = zuf(); f.spitz = !!o.spitz;   // spitz: läuft zum Ende hin aus wie ein Sprung in Glas
    f.nach = f.breite >= 0.7 ? Math.min(0.34, f.leben * 0.9) : 0;   // so lange steht der schwarze Riss nach
    return f;
  }
  schritt(dt, kam) {
    this.U.zeit.value += dt; this._n = 0;
    for (const f of this.liste) {
      if (f.frei) continue;
      f.t += dt;
      if (f.t > f.leben + (f.nach ?? 0)) { f.frei = true; continue; }
      this._nr = f.nr; this.bild(f, kam);
    }
    const g = this.mesh.geometry, n = this._n;
    g.setDrawRange(0, Math.max(0, n / 2 - 1) * 6); this.mesh.visible = n > 3;
    if (n > 3) for (const a of [this.aP, this.aD, this.aE]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
  bild(f, kam) {
    if (f.ni < f.neu.length && f.t >= f.neu[f.ni]) { 
      // Knicke nie enger als das Band breit ist, sonst überlappt es sich und wirkt wie gestapelte Stäbe
      const tiefe = Math.round(Math.log2(f.a.distanceTo(f.b) / (0.04 + 0.13 * Math.max(Math.min(1, f.breite), f.breite * 0.4))));
      f.zweige = this.pfad(f.a, f.b, Math.min(6, Math.max(3, tiefe)), f.wild, true, f.breite); f.ni++;
    }
    if (!f.zweige) return;   // erster Einschlag noch nicht da
    // Flackern: nach jedem Neueinschlag hell, dazwischen fast aus; danach nur noch der zerfallende Riss
    const seit = f.t - f.neu[Math.max(0, f.ni - 1)], ende = f.leben * 0.75;
    const hell = Math.max(0.16, Math.exp(-seit * 18)) * (1 - smooth01((f.t - ende * 0.7) / Math.max(0.02, f.leben - ende * 0.7)));
    this.bauen(f, kam, hell, smooth01((f.t - ende) / (f.leben + f.nach - ende)));
  }
  _paar(p, q, b, laenge, hell, zerfall, breite, saat) {
    const n = this._n; if (n + 2 > this.V) return;
    const P = this.aP.array, D = this.aD.array, E = this.aE.array;
    P[n * 3] = p.x + q.x * b; P[n * 3 + 1] = p.y + q.y * b; P[n * 3 + 2] = p.z + q.z * b;
    P[n * 3 + 3] = p.x - q.x * b; P[n * 3 + 4] = p.y - q.y * b; P[n * 3 + 5] = p.z - q.z * b;
    for (let i = 0; i < 2; i++) { const d = (n + i) * 4; D[d] = i ? -1 : 1; D[d + 1] = laenge; D[d + 2] = hell; D[d + 3] = zerfall; E[(n + i) * 3] = breite; E[(n + i) * 3 + 1] = saat; E[(n + i) * 3 + 2] = this._nr; }
    this._n = n + 2;
  }
  bauen(f, kam, hell, zerfall = 0) {
    const kp = kam.position, t0 = this._v, n0 = this._w, n1 = this._z, zu = this._y;
    f.zweige.forEach((z, zi) => {
      const pts = z.pts, N = pts.length, st = hell * z.st, sa = (f.saat ?? 0) + zi * 0.37; let laenge = 0, quer = 1;
      if (this._n + N * 2 + 4 > this.V) return;
      this._paar(pts[0], n0.set(0, 0, 0), 0, 0, st, zerfall, 0, sa);   // Bruch zum vorigen Band: Fläche ohne Breite
      for (let i = 0; i < N; i++) {
        const p = pts[i], u = i / (N - 1);
        zu.copy(kp).sub(p); const abst = zu.length(); zu.divideScalar(abst || 1);
        // Gehrung: Mittel der Querrichtungen beider Teilstücke, am Knick entsprechend breiter (höchstens 1,8-fach)
        if (i > 0) { n0.crossVectors(t0.copy(p).sub(pts[i - 1]).normalize(), zu).normalize(); laenge += p.distanceTo(pts[i - 1]); }
        if (i < N - 1) { n1.crossVectors(t0.copy(pts[i + 1]).sub(p).normalize(), zu); quer = quer * 0.5 + n1.length() * 0.5; n1.normalize(); } else n1.copy(n0);
        if (i === 0) n0.copy(n1);
        n0.add(n1); const l = n0.length(); if (l < 0.2) n0.copy(n1); else n0.divideScalar(l);
        const gehr = Math.min(1.8, 1 / Math.max(0.3, n0.dot(n1)));
        // Mindestbreite in Pixeln, sonst flimmert der Faden in der Ferne
        const spitz = z.st < 1 || f.spitz ? 1 - u * 0.85 : 0.82 + 0.18 * Math.sin(u * 17 + sa * 40), klein = f.breite < 0.5;
        const rand = klein ? Math.pow(Math.max(0.02, Math.sin(Math.PI * u)), 0.8) : Math.min(1, Math.min(i + 0.4, N - 0.6 - i) / 2.5);   // kurze Bögen laufen lang und spitz aus
        // quer: Stücke, die auf die Kamera zulaufen, sind im Bild kurz und bleiben darum schmal
        const nah = Math.min(1, Math.max(0.15, (abst - 0.3) / 2.2));   // dicht vor der Kamera schmaler, sonst füllt ein Knick das Bild
        const b = (0.3 + 0.7 * quer) * Math.max(0.15 * z.breite * spitz * nah, abst * (klein ? 0.0036 : 0.0058)) * rand;
        this._paar(p, n0, b * gehr, laenge, st * (z.st < 1 ? 1 - u * 0.8 : 1), zerfall, b, sa);
      }
      this._paar(pts[N - 1], n0.set(0, 0, 0), 0, laenge, st, zerfall, 0, sa);
    });
  }
  leeren() { for (const f of this.liste) f.frei = true; this.mesh.visible = false; }
}

// ---------- Trümmer: dunkle Brocken (Schlund-Sog) ----------
export class Truemmer {
  constructor(szene, n = 60) {
    this.n = n; this.liste = [];
    const g = new T.IcosahedronGeometry(1, 0);
    const m = new T.MeshStandardMaterial({ color: '#4a463f', roughness: 0.95, flatShading: true });
    this.mesh = new T.InstancedMesh(g, m, plaetze(n)); this.mesh.count = 0; this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    szene.add(this.mesh);
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._e = new T.Euler(); this._s = new T.Vector3(); this._a = new T.Vector3();
  }
  setzen(o) {
    platzMachen(this);
    this.liste.push({ p: o.p.clone(), v: (o.v ?? new T.Vector3()).clone(), t: -(o.warte ?? 0), leben: o.leben ?? 3, g: o.groesse ?? 0.06, ziel: o.ziel, sog: o.sog ?? 6, drall: o.drall ?? 0,
      r: new T.Vector3(zuf() * 6, zuf() * 6, zuf() * 6), rv: new T.Vector3(zw(-6, 6), zw(-6, 6), zw(-6, 6)), schwer: o.schwer ?? 0, boden: o.boden ?? -1e9 });
  }
  schritt(dt) {
    let i = 0;
    for (const s of this.liste) {
      s.t += dt; auslauf(s, dt); if (s.t < 0) continue;
      if (s.ziel) {
        const r = this._a.copy(s.ziel).sub(s.p); const d = Math.max(0.2, r.length()); r.normalize();
        s.v.addScaledVector(r, s.sog * dt * Math.min(1, s.t * 1.5));
        if (s.drall) s.v.addScaledVector(new T.Vector3(-r.z, 0, r.x), s.drall * dt / d);
        s.v.y += 1.5 * dt;
        if (d < 0.5) s.t = s.leben;
      }
      s.v.y -= 9.8 * s.schwer * dt;
      s.v.multiplyScalar(Math.exp(-1.0 * dt));
      s.p.addScaledVector(s.v, dt); s.r.addScaledVector(s.rv, dt);
      if (s.p.y < s.boden + s.g) { s.p.y = s.boden + s.g; s.v.y *= -0.3; s.v.x *= 0.5; s.v.z *= 0.5; }
    }
    this.liste = this.liste.filter(s => s.t < s.leben);
    for (const s of this.liste) {
      if (s.t < 0) continue;
      this._q.setFromEuler(this._e.set(s.r.x, s.r.y, s.r.z));
      const k = s.ziel ? Math.min(1, Math.max(0.2, this._a.copy(s.ziel).sub(s.p).length() / 1.5)) : s._aus ?? 1;
      this._m.compose(s.p, this._q, this._s.set(s.g * k, s.g * 0.7 * k, s.g * 0.9 * k));
      this.mesh.setMatrixAt(i++, this._m);
    }
    this.mesh.count = i; this.mesh.instanceMatrix.needsUpdate = true;
  }
  leeren() { this.liste = []; this.mesh.count = 0; }
}

// ---------- Schlund-Ringe: flache Leuchtbänder mit Lücken, kreisen um die Kugel ----------
export function ringMaterial(farbe, luecken, anteil) {
  const U = { farbe: uniform(new T.Color(farbe)), hell: uniform(1), drehung: uniform(0), deck: uniform(0) };
  const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.DoubleSide;
  m.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(2);
    const r = length(p);
    const w = atan(p.y, p.x).add(U.drehung);
    const seg = fract(w.div(6.2831853).mul(luecken));
    const offen = smoothstep(0.0, 0.03, seg).mul(float(1).sub(smoothstep(anteil - 0.03, anteil, seg)));
    const band = smoothstep(0.86, 0.9, r).mul(float(1).sub(smoothstep(0.96, 1.0, r)));
    const glanz = exp(abs(r.sub(0.93)).mul(-60)).mul(0.6);
    const a = band.mul(offen).mul(U.deck);
    const c = vec3(U.farbe).mul(U.hell).mul(float(1).add(glanz.mul(2)));
    return vec4(c.mul(a), a.mul(0.9));
  })();
  return { m, U };
}

// ---------- Schwung: der Nachlauf einer Klinge ----------
// Band aus den letzten Klingenlagen (Fuß f, Spitze s). Sein Bild ist gerechnet (schwung.webp, werkzeug/sim/schwung.py): Rauch und
// Glutfäden hinter einer Klinge in vier Stadien, erst gestreckte Lagen, dann rollen sie sich ein. Mit dem Alter läuft jede Stelle
// durch die Stadien, wellt sich aus der Ebene und frisst sich an den dünnen Stellen auf. Über Fuß und Spitze hinaus läuft ein
// Viertel der Breite weich aus, damit das Band nirgends eine gerade Kante hat.
const QUER = [-0.25, 0.1, 0.45, 0.8, 1.02, 1.25], ZEILEN = QUER.length;
let BANDINDEX = null;
const bandIndex = n => {
  if (BANDINDEX && BANDINDEX.count >= (n - 1) * (ZEILEN - 1) * 6) return BANDINDEX;
  const I = new Uint32Array((n - 1) * (ZEILEN - 1) * 6); let k = 0;
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < ZEILEN - 1; j++) { const a = i * ZEILEN + j, b = a + ZEILEN; I[k++] = a; I[k++] = a + 1; I[k++] = b; I[k++] = a + 1; I[k++] = b + 1; I[k++] = b; }
  return (BANDINDEX = new T.BufferAttribute(I, 1));
};
export function schwungMaterial(o = {}) {
  const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.DoubleSide;
  // farbe: kühle Glut, glutFarbe: heiße Glut, glut: Stärke, grund: Rauch, staub: wie viel Tageslicht der Körper annimmt (Erde),
  // enden: weicher Anfang und weiches Ende (Anteil der Länge), wirr: wie weit sich das Band aus der Ebene wellt,
  // reif: Stadium am Anfang (0 frische Schneide mit gerader Glutkante, 1 schon eingerollt: für Rauchbänder ohne Klinge),
  // kante: Helligkeit der Außenkante (klein, wo ein Band vom Betrachter wegläuft und die Kante sonst als gerader Strich steht)
  const U = { deck: uniform(o.deck ?? 1), farbe: uniform(new T.Color(o.farbe ?? '#b3182a')), glut: uniform(o.glut ?? 0.5), glutFarbe: uniform(new T.Color().setRGB(3.6, 0.45, 0.1)),
    grund: uniform(new T.Color().setRGB(0.01, 0.006, 0.008)), staub: uniform(0), enden: uniform(o.enden ?? 0), wirr: uniform(o.wirr ?? 1), saat: uniform(0), reif: uniform(o.reif ?? 0), kante: uniform(o.kante ?? 1) };
  const nq = attribute('quer', 'vec4'), da = attribute('dat', 'vec4');   // quer: Normale × Breite, Lage quer (v); dat: Alter, Kraft, Lage im Stück, Lauf im Bild
  const wl = da.w.mul(6.2832), wv = nq.w, alt = pow(da.x, 1.2);
  m.positionNode = positionLocal.add(nq.xyz.mul(alt).mul(U.wirr).mul(sin(wl.mul(2).add(wv.mul(2.6)).add(U.saat)).mul(0.14).add(sin(wl.mul(5).sub(wv.mul(4.1)).add(U.saat.mul(1.7))).mul(0.06))))
    .add(vec3(0, 1, 0).mul(length(nq.xyz)).mul(alt).mul(U.wirr).mul(0.16));
  const { t: BILD } = blatt('schwung');
  m.colorNode = Fn(() => {
    const d = varying(da), v = varying(nq.w), al = clamp(d.x, 0, 1), q = clamp(v.add(0.25).div(1.5), 0.006, 0.994);
    const st = clamp(mix(U.reif, 3, pow(al, 0.85)), 0, 2.999), zeile = floor(st), lage = vec2(d.w.add(U.saat), q.negate().div(3));
    const b = texture(BILD, vec2(lage.x, zeile.add(1).sub(q).div(3))).grad(dFdx(lage), dFdy(lage)).toVar(), m01 = fract(st);
    const rauch = mix(b.x, b.z, m01).toVar(), faden = mix(b.y, b.w, m01).toVar(); faden.mulAssign(faden.mul(1.5)); faden.mulAssign(mix(1, U.kante, smoothstep(0.62, 0.86, v)));
    // Auffressen: dünne Stellen reißen zuerst, an der Kante glimmt es noch
    const grenze = pow(al, 1.3).mul(0.92), rest = smoothstep(grenze, grenze.add(0.42), rauch), kante = exp(pow(rauch.sub(grenze).sub(0.05).mul(18), 2).negate()).mul(smoothstep(0.05, 0.2, al)).mul(smoothstep(0.45, 1, v));
    // die Glutfäden reißen mit dem Alter in Stücke
    const wl2 = d.w.add(U.saat).mul(6.2832), stueck = clamp(float(1.35).sub(al.mul(3.4)).add(sin(wl2.mul(3)).mul(0.5)).add(sin(wl2.mul(7).add(v.mul(3))).mul(0.4)).add(sin(wl2.mul(16).sub(v.mul(5))).mul(0.25)), 0, 1);
    const jung = exp(al.mul(-5)); const h = faden.mul(stueck).mul(jung.mul(1.5).add(pow(float(1).sub(al), 3).mul(0.35))).add(kante.mul(pow(float(1).sub(al), 2.5)).mul(0.22)).toVar(); h.mulAssign(smoothstep(0.03, 0.34, h));
    const spitze = max(U.glutFarbe.r, max(U.glutFarbe.g, U.glutFarbe.b));
    const heiss = mix(mix(vec3(U.farbe).mul(1.5), vec3(U.glutFarbe), smoothstep(0.12, 0.6, h)), mix(vec3(U.glutFarbe), vec3(spitze), 0.45), smoothstep(0.7, 1.6, h));
    const weich = select(U.enden.greaterThan(0), smoothstep(0, U.enden, d.z).mul(smoothstep(0, U.enden, float(1).sub(d.z))), float(1));
    const nah = smoothstep(0.35, 1.1, length(positionWorld.sub(cameraPosition))), k = weich.mul(d.y).mul(nah).mul(U.deck).toVar();
    // Rauchbänder ohne Klinge (reif 1) laufen auch quer aus, ausgefranst statt mit gerader Kante; die frische Schneide bleibt scharf
    const franse = sin(wl2.mul(4)).mul(0.1).add(sin(wl2.mul(11).add(1.7)).mul(0.07)).add(rauch.sub(0.5).mul(0.35));
    k.mulAssign(mix(1, smoothstep(1.16, 0.62, v.sub(franse)).mul(smoothstep(-0.22, 0.24, v.add(franse))), U.reif));
    const a = rest.mul(k).mul(0.9);
    // durch den dünnen Rauch schimmert die junge Glut
    const schimmer = vec3(U.farbe).mul(pow(rauch, 3)).mul(exp(al.mul(-9))).mul(0.2).mul(U.glut);
    const koerper = vec3(U.grund).add(vec3(U.farbe).mul(UMGEBUNG).mul(U.staub).mul(rauch.mul(0.7).add(0.3)));
    return vec4(koerper.add(schimmer).mul(a).add(heiss.mul(h).mul(U.glut).mul(k)), a);
  })();
  m.userData.U = U;
  return m;
}
const _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3();
export class Schweif {
  constructor(szene, o = {}) {
    this.leben = o.leben ?? 0.12; this.proben = []; this.fest = false; this.mass = 0; this.wdh = 0;
    // nach: s Nachlauf, wenn der Schweif ausgeht: das Band folgt der Klinge noch kurz und blendet dabei aus (kein harter Abriss)
    this.nach = o.nach ?? 0; this.aus = null; this.warAn = false;
    this.spalten = o.spalten ?? 420;
    const g = new T.BufferGeometry(), n = this.spalten * ZEILEN;
    this.A = {}; for (const [k, w] of [['position', 3], ['quer', 4], ['dat', 4]]) { this.A[k] = new T.BufferAttribute(new Float32Array(n * w), w).setUsage(T.DynamicDrawUsage); g.setAttribute(k, this.A[k]); }
    g.setIndex(bandIndex(this.spalten)); g.setDrawRange(0, 0);
    this.mesh = new T.Mesh(g, o.material ?? schwungMaterial(o)); this.U = this.mesh.material.userData.U;
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 35; this.mesh.visible = false; szene.add(this.mesh);
  }
  // je Bild: Lage von Klingenfuß und Spitze (Welt), an = ob gerade geschlagen wird
  probe(t, fuss, spitze, an) {
    // Lücke (Schweif war aus, z. B. zwischen zwei Hieben): neues Stück, kein Band quer über die Pause;
    // ebenso nach einem Sprung der Klinge um mehr als 1,2 m in einem Bild (Schattenschritt: sonst Striche quer über den Weg)
    const l = this.proben[this.proben.length - 1];
    if (an && fuss) { this.aus = null; this.proben.push({ t, f: fuss.clone(), s: spitze.clone(), k: 1, bruch: !!l && (t - l.t > 0.07 || l.f.distanceToSquared(fuss) > 1.44) }); }
    else if (fuss && this.nach > 0) {
      if (this.aus == null && this.warAn) this.aus = t;
      const u = this.aus == null ? 1 : (t - this.aus) / this.nach;
      if (u < 1) this.proben.push({ t, f: fuss.clone(), s: spitze.clone(), k: 1 - u * u * (3 - 2 * u), bruch: !!l && l.f.distanceToSquared(fuss) > 1.44 });
    }
    this.warAn = !!an;
    if (this.proben.length && t - this.proben[0].t >= this.leben) this.proben = this.proben.filter(p => t - p.t < this.leben);
    this.malen(t);
  }
  malen(t) {
    const R = this.proben, nR = R.length;
    if (nR < 2) { this.mesh.visible = false; if (!nR) this.mass = 0; return; }
    // Lauf im Bild (1 = eine Wiederholung = vier Bandbreiten). Wachsende Bänder: an der Stelle fest, wo die Klinge war.
    // Ganze Bänder (setzen, fest): gleich viele Wiederholungen über die Länge, sie dehnen sich mit
    if (!this.mass) { let b = 0; for (const p of R) b += p.f.distanceTo(p.s); this.mass = Math.max(0.5, b / nR) * 4; this.wdh = 0; }
    const ab = (p, q) => _a.copy(p.f).add(p.s).distanceTo(_b.copy(q.f).add(q.s)) / 2;
    if (this.fest) { if (!this.wdh) { let L = 0; for (let i = 1; i < nR; i++) L += ab(R[i], R[i - 1]); this.wdh = Math.max(1, Math.round(L * 1.5 / this.mass)); } for (let i = 0; i < nR; i++) R[i].l = i / (nR - 1) * this.wdh; }
    else for (let i = 0; i < nR; i++) R[i].l ??= i ? R[i - 1].l + (R[i].bruch ? 0.37 : ab(R[i], R[i - 1]) / this.mass) : 0;
    const P = this.A.position.array, Q = this.A.quer.array, D = this.A.dat.array, teile = nR > 110 ? 1 : nR > 55 ? 2 : 4;
    let n = 0, von = 0; const max = this.spalten - 3;
    const spalte = (fx, fy, fz, sx, sy, sz, tt, k, lauf) => {
      const al = (t - tt) / this.leben;
      for (let j = 0, i = n * ZEILEN; j < ZEILEN; j++, i++) { const v = QUER[j]; P[i * 3] = fx + (sx - fx) * v; P[i * 3 + 1] = fy + (sy - fy) * v; P[i * 3 + 2] = fz + (sz - fz) * v; Q[i * 4 + 3] = v; D[i * 4] = al; D[i * 4 + 1] = k; D[i * 4 + 3] = lauf; }
      n++;
    };
    const cr = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    // Normale (Lauf × Klinge) × Breite je Spalte und Lage im Stück; Stück = von … n
    const schluss = () => {
      for (let i = von; i < n; i++) {
        const a = Math.max(von, i - 1) * ZEILEN * 3, b = Math.min(n - 1, i + 1) * ZEILEN * 3, e = i * ZEILEN * 3, m = 3 * 3;
        _a.set(P[b + m] - P[a + m], P[b + m + 1] - P[a + m + 1], P[b + m + 2] - P[a + m + 2]); _b.set(P[e + 12] - P[e + 3], P[e + 13] - P[e + 4], P[e + 14] - P[e + 5]);
        const br = _b.length() / (QUER[4] - QUER[1]); _c.crossVectors(_a, _b); const L = _c.length(); if (L > 1e-9) _c.multiplyScalar(br / L); else _c.set(0, 0, 0);
        const ux = n - von > 1 ? (i - von) / (n - von - 1) : 0;
        for (let j = 0, k = i * ZEILEN; j < ZEILEN; j++, k++) { Q[k * 4] = _c.x; Q[k * 4 + 1] = _c.y; Q[k * 4 + 2] = _c.z; D[k * 4 + 2] = ux; }
      }
    };
    // glätten: Catmull-Rom zwischen den Proben, sonst wird der Bogen eckig; nicht über eine Lücke hinweg
    for (let i = 0; i < nR && n < max; i++) {
      const b = R[i], c = R[i + 1], kb = b.k ?? 1;
      if (!c || c.bruch) {
        spalte(b.f.x, b.f.y, b.f.z, b.s.x, b.s.y, b.s.z, b.t, kb, b.l); schluss();
        // Brücke über die Lücke: zwei unsichtbare Spalten
        if (c && n < max - 2) { const q = n; spalte(b.f.x, b.f.y, b.f.z, b.s.x, b.s.y, b.s.z, b.t, 0, b.l); spalte(c.f.x, c.f.y, c.f.z, c.s.x, c.s.y, c.s.z, c.t, 0, c.l); for (let k = q * ZEILEN; k < n * ZEILEN; k++) Q[k * 4] = Q[k * 4 + 1] = Q[k * 4 + 2] = D[k * 4 + 2] = 0; von = n; }
        else if (c) break;
        continue;
      }
      const a = i > 0 && !b.bruch ? R[i - 1] : b, d = i + 2 < nR && !R[i + 2].bruch ? R[i + 2] : c, kc = c.k ?? 1;
      for (let k = 0; k < teile && n < max; k++) {
        const u = k / teile;
        spalte(cr(a.f.x, b.f.x, c.f.x, d.f.x, u), cr(a.f.y, b.f.y, c.f.y, d.f.y, u), cr(a.f.z, b.f.z, c.f.z, d.f.z, u), cr(a.s.x, b.s.x, c.s.x, d.s.x, u), cr(a.s.y, b.s.y, c.s.y, d.s.y, u), cr(a.s.z, b.s.z, c.s.z, d.s.z, u),
          b.t + (c.t - b.t) * u, kb + (kc - kb) * u, b.l + (c.l - b.l) * u);
      }
    }
    for (const k in this.A) { const A = this.A[k]; A.clearUpdateRanges(); A.addUpdateRange(0, n * ZEILEN * A.itemSize); A.needsUpdate = true; }
    this.mesh.geometry.setDrawRange(0, Math.max(0, n - 1) * (ZEILEN - 1) * 6); this.mesh.visible = n > 1;
  }
  leeren() { this.proben = []; this.mass = this.wdh = 0; this.mesh.visible = false; }
}

// ---------- Bildrand: dunkler Karmesin-Puls (Schwarzes Feuer) ----------
export function randPuls(kam) {
  const U = { st: uniform(0), farbe: uniform(new T.Color('#3a0208')) };
  const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.depthTest = false;
  m.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(2); const r = length(p.mul(vec2(1.0, 1.25)));
    const a = smoothstep(0.35, 1.25, r).mul(U.st).mul(0.85).add(U.st.mul(0.12));
    return vec4(vec3(U.farbe).mul(a), a);
  })();
  const me = new T.Mesh(new T.PlaneGeometry(2, 2), m); me.renderOrder = 999; me.frustumCulled = false;
  me.position.z = -0.2; me.scale.set(0.5, 0.5, 1);
  kam.add(me);
  return U;
}
