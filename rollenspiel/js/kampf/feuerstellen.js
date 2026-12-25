// Feuerstellen der Welt (Lagerfeuer, Kochstellen, Kohlenbecken, Fackeln, Glutnester, Kerzen): alles, was um die Flamme herum lebt.
//  · Schein: weicher Feuerschein über die Szenentiefe (wie die Lichtkugeln der Zauber) statt eines Punktlichts. Kostet nur die Bildpunkte
//    im Umkreis des Feuers, darum auf jeder Stufe, auch „leicht“. Flackert im Shader und schlägt mit, wenn ein Scheit knackt.
//  · Glut: Risse aus der Krusten-Textur glimmen auf Asche, Scheiten und Steinen dicht am Feuer und atmen.
//  · Funken und dünner Rauch aus dem Teilchen-Vorrat des Zauberbilds (bilder, setzt start.js), nur in Kameranähe.
// Je Szene zwei Aufrufe (Schein, Glut), egal wie viele Feuer.
import * as T from 'drei';
import { blatt, szenePunkt, szeneNormale } from './bilderbuch.js?v=n0.126';
import { szeneTiefe } from './feuer.js?v=n0.126';
import { LICHT_GRUND } from './teilchen.js?v=n0.126';
import * as toene from './toene_datei.js?v=n0.126';

const { Fn, float, vec2, vec3, vec4, uniform, attribute, varying, positionGeometry, positionWorld, texture, length, smoothstep, mix, clamp, max, sin, pow, dot, exp, instanceIndex, cameraPosition } = T.TSL;
const zuf = Math.random, zw = (a, b) => a + zuf() * (b - a), v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export const FEUER_ZEIT = uniform(0);
const TON_WEIT = 16;
const SICHT = 70, TEILCHEN_WEIT = 26;   // m: weiter weg kein Schein bzw. keine Funken
const HEISS = vec3(6.0, 2.1, 0.42), ROT = vec3(1.5, 0.16, 0.02);

// Glut in den Rissen der Kruste: q = Lage in m, st = Hitze 0 … 1; gibt lineares Licht zurück
const glutRisse = (q, st) => {
  const { t: KRUSTE } = blatt('kruste');
  const k = texture(KRUSTE, q).toVar(), gross = texture(KRUSTE, q.mul(0.31).add(0.37)).toVar();
  const atem = sin(FEUER_ZEIT.mul(1.7).add(gross.w.mul(23))).mul(0.22).add(sin(FEUER_ZEIT.mul(4.3).add(k.w.mul(17))).mul(0.08)).add(0.78);
  const t = clamp(st.mul(atem).mul(gross.y.mul(0.9).add(0.55)), 0, 1.2);
  const riss = smoothstep(float(1).sub(t.mul(0.75)), float(1.12).sub(t.mul(0.3)), k.x.add(t.mul(0.12)));
  const hitze = riss.mul(t);
  return mix(ROT, HEISS, smoothstep(0.25, 0.95, hitze)).mul(hitze).add(ROT.mul(pow(t, 2)).mul(k.x.mul(0.5).add(0.12)));
};

// Kohlen im Becken und auf dem Turm: vorher eine gleichmäßig gelbe Fläche, jetzt schwarze Brocken mit Glut in den Fugen
const GEMACHT = new WeakSet();
export function glutMat(m) {
  if (!m || GEMACHT.has(m)) return m;
  GEMACHT.add(m);
  const { t: KRUSTE } = blatt('kruste'), q = positionWorld.xz.add(positionWorld.y.mul(vec2(0.6, 0.45))).mul(1.15);
  m.colorNode = vec3(0.02, 0.017, 0.015).mul(texture(KRUSTE, q).y.mul(2.2).add(0.3));
  m.roughness = 0.95; m.metalness = 0;
  m.emissiveNode = glutRisse(q, float(0.98)).mul(0.8);
  return m;
}

// Hornscheiben der Laternen: vorher ringsum gleich hell (ein weißer Kasten), jetzt brennt innen eine Flamme, der Rand bleibt dunkles Horn.
// Lage im Bauteil: Hornmantel 1,95 bis 2,25 m hoch, Flamme etwas unter der Mitte
export function hornMat(m) {
  if (!m || GEMACHT.has(m)) return m;
  GEMACHT.add(m);
  const q = positionGeometry.sub(vec3(0, 2.07, 0)), saat = float(instanceIndex).mul(2.31);
  const flack = sin(FEUER_ZEIT.mul(8.7).add(saat)).mul(0.07).add(sin(FEUER_ZEIT.mul(19.3).add(saat.mul(3))).mul(0.05)).add(0.88);
  const d = length(q.mul(vec3(1, 0.72, 1))), hell = exp(pow(max(d.sub(0.078), 0).mul(17), 2).negate()), horn = sin(q.y.mul(140).add(sin(q.x.add(q.z).mul(60)).mul(2))).mul(0.05).add(0.95);
  m.emissiveNode = mix(vec3(0.34, 0.075, 0.012), vec3(2.6, 1.15, 0.32), hell).mul(horn).mul(flack);
  return m;
}

// Hülle um den Umkreis eines Feuers (20 Flächen, umschreibt die Einheitskugel): weniger Bildpunkte als ein Würfel
const kugel = () => { const e = new T.IcosahedronGeometry(1.26, 0), g = new T.InstancedBufferGeometry(); g.setAttribute('position', e.attributes.position); return g; };
const kasten = () => { const e = new T.BoxGeometry(1, 1, 1), g = new T.InstancedBufferGeometry(); g.index = e.index; g.setAttribute('position', e.attributes.position); return g; };

export class Feuerstellen {
  constructor(eltern) { this.eltern = eltern; this.liste = []; this.bilder = null; this._k = v3(); }
  // p: Weltlage der Glut; gr: Größe (Lagerfeuer 1); schein: { st, weite, farbe, hoch } oder null (dort leuchtet ein Punktlicht);
  // glut: Radius der glimmenden Fläche (m, 0 = keine), hoehe: so weit glimmt es hinauf; funken, rauch: je s; m: Marker mit an (0 … 1)
  dazu(o) { this.liste.push({ gr: 1, schein: null, glut: 0, hoehe: 0.4, funken: 0, rauch: 0, m: null, saat: this.liste.length * 2.37, stoss: 0, knack: zw(1, 5), nF: zuf(), nR: zuf(), ...o }); return this.liste.at(-1); }
  fertig() {
    const S = this.liste.filter(f => f.schein), G = this.liste.filter(f => f.glut > 0);
    if (S.length) this.scheinBauen(S); if (G.length) this.glutBauen(G);
    return this;
  }
  scheinBauen(S) {
    const g = kugel(), ort = new Float32Array(S.length * 4), ton = new Float32Array(S.length * 4), an = new Float32Array(S.length * 2), c = new T.Color();
    S.forEach((f, i) => {
      const l = f.schein; ort.set([f.p.x, f.p.y + (l.hoch ?? 0.5 * f.gr), f.p.z, l.weite], i * 4);
      c.set(l.farbe ?? '#ff9a4a'); ton.set([c.r * l.st, c.g * l.st, c.b * l.st, f.saat], i * 4); an[i * 2] = 1; f.platz = i;   // innen: unter Dach blendet kein Tageslicht das Kerzenlicht aus (schritt)
    });
    g.setAttribute('ort', new T.InstancedBufferAttribute(ort, 4)); g.setAttribute('ton', new T.InstancedBufferAttribute(ton, 4));
    this.an = new T.InstancedBufferAttribute(an, 2); this.an.setUsage(T.DynamicDrawUsage); g.setAttribute('an', this.an);
    g.instanceCount = S.length;
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: T.BackSide });
    m.depthFunc = T.GreaterDepth;   // nur wo die Szene vor der Rückseite der Hülle liegt: Himmel und Ferne kosten nichts
    m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.DstColorFactor; m.blendDst = T.OneFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor;
    m.toneMapped = false;
    const aOrt = attribute('ort', 'vec4'), aTon = attribute('ton', 'vec4'), aAn = attribute('an', 'vec2');
    const nah = smoothstep(SICHT, SICHT - 15, length(cameraPosition.sub(aOrt.xyz)));
    m.positionNode = aOrt.xyz.add(positionGeometry.mul(aOrt.w).mul(max(nah, 0).greaterThan(0.002).select(float(1), float(0))));
    // Flackern: ruhiges Atmen, schnelles Zittern, dazu der Schlag beim Knacken; das Licht wandert mit der Flamme ein Stück hin und her
    const z = FEUER_ZEIT.add(aTon.w), flack = sin(z.mul(7.3)).mul(0.09).add(sin(z.mul(17.1).add(1.3)).mul(0.06)).add(sin(z.mul(2.1).add(aTon.w)).mul(0.07)).add(0.86).add(aAn.y);
    const vOrt = varying(aOrt.xyz.add(vec3(sin(z.mul(5.9)), sin(z.mul(8.3).add(2)).mul(0.6), sin(z.mul(6.7).add(4))).mul(aOrt.w.mul(0.008)))), vWeit = varying(aOrt.w);
    const vTon = varying(aTon.xyz.mul(flack).mul(aAn.x).mul(nah)), vw = varying(positionWorld);
    m.colorNode = Fn(() => {
      const p = szenePunkt(vw, szeneTiefe()).toVar(), N = szeneNormale(p).toVar();
      const zu = vOrt.sub(p).toVar(), d = length(zu).toVar(), x = d.div(vWeit);
      const rand = pow(clamp(float(1).sub(x.mul(x).mul(x)), 0, 1), 2), abfall = rand.div(pow(d, 1.5).add(vWeit.mul(0.09)));
      // Die Richtung aus der Szenentiefe ist je Dreieck flach: nur zum Teil werten, sonst sieht man die Facetten von Köpfen und Steinen
      const l = vTon.mul(abfall).mul(clamp(dot(N, zu.div(max(d, 1e-3))).mul(0.62).add(0.5), 0.05, 1)).div(LICHT_GRUND).toVar();
      return vec4(l.div(max(l.x, max(l.y, l.z)).mul(0.16).add(1)), 0);
    })();
    this.schein = new T.Mesh(g, m); this.schein.frustumCulled = false; this.schein.renderOrder = 1; this.eltern.add(this.schein);
  }
  glutBauen(G) {
    const g = kasten(), ort = new Float32Array(G.length * 4), h = new Float32Array(G.length * 2);
    G.forEach((f, i) => { ort.set([f.p.x, f.p.y, f.p.z, f.glut], i * 4); h.set([f.hoehe, f.saat], i * 2); });
    g.setAttribute('ort', new T.InstancedBufferAttribute(ort, 4)); g.setAttribute('hoch', new T.InstancedBufferAttribute(h, 2)); g.instanceCount = G.length;
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false, side: T.BackSide });
    m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor;
    const aOrt = attribute('ort', 'vec4'), aH = attribute('hoch', 'vec2');
    const da = length(cameraPosition.sub(aOrt.xyz)).lessThan(45).select(float(1), float(0));
    m.positionNode = aOrt.xyz.add(vec3(0, aH.x.mul(0.35), 0)).add(positionGeometry.mul(vec3(aOrt.w.mul(2), aH.x.mul(1.7), aOrt.w.mul(2))).mul(da));
    const vOrt = varying(aOrt), vH = varying(aH), vw = varying(positionWorld);
    m.colorNode = Fn(() => {
      const p = szenePunkt(vw, szeneTiefe()).toVar(), lp = p.sub(vOrt.xyz).toVar(), r = length(lp.xz).div(vOrt.w);
      const st = float(1).sub(smoothstep(0.25, 1, r)).mul(float(1).sub(smoothstep(0.1, 1, lp.y.div(vH.x)))).mul(smoothstep(-0.5, -0.2, lp.y.div(vH.x))).toVar();
      return vec4(glutRisse(lp.xz.add(lp.y.mul(vec2(0.62, 0.41))).mul(0.8).add(vH.y), st), 0);
    })();
    this.glut = new T.Mesh(g, m); this.glut.frustumCulled = false; this.glut.renderOrder = 2; this.eltern.add(this.glut);
  }
  // je Bild; kam: Lage der Kamera
  schritt(dt, kam) {
    FEUER_ZEIT.value = (FEUER_ZEIT.value + dt) % 3600;
    const B = this.bilder, a = this.an?.array; let neu = false;
    for (const f of this.liste) {
      const an = (f.m?.an ?? 1) * (f.schein?.innen ? Math.max(1, LICHT_GRUND.value) : 1), weit = f.p.distanceTo(kam);
      if (f.funken && B && dt > 0 && an > 0.1 && weit < TEILCHEN_WEIT) this.teilchen(f, dt, B, an);
      f.stoss *= Math.exp(-dt * 6);
      if (f.platz !== undefined && a) { const i = f.platz * 2; if (Math.abs(a[i] - an) + Math.abs(a[i + 1] - f.stoss) > 0.004) { a[i] = an; a[i + 1] = f.stoss; neu = true; } }
    }
    if (neu) this.an.needsUpdate = true;
    if (toene.FEUER_TON.an) this.klingen(kam);
  }
  // das nächste brennende Feuer knistert; leise ab dem Rand, größere lauter. Das Höllentor (schein.innen) ist kein Holzfeuer und bleibt stumm
  klingen(kam) {
    let bestes = null, laut = 0;
    for (const f of this.liste) { if (!f.funken || f.schein?.innen) continue; const u = 1 - f.p.distanceTo(kam) / (TON_WEIT * (0.45 + 0.55 * f.gr)), l = u > 0 ? u * u * (0.45 + 0.55 * f.gr) * Math.min(1, f.m?.an ?? 1) : 0; if (l > laut) { laut = l; bestes = f; } }
    this.tonOrt = bestes?.p ?? this.tonOrt; if (this.tonOrt) toene.schleife('lagerfeuer', this.tonOrt, laut);
    this.tonLaut = laut; this.tonFeuer = bestes;
  }
  teilchen(f, dt, B, an) {
    const g = f.gr, funke = (kraft, schnell) => {
      const w = zuf() * 6.283, r = Math.sqrt(zuf()) * 0.32 * g;
      B.funken.setzen({ p: v3(f.p.x + Math.cos(w) * r, f.p.y + zw(0.15, 0.6) * g, f.p.z + Math.sin(w) * r), v: v3(Math.cos(w) * zw(0.05, 0.5) * schnell, zw(1.1, 2.3) * Math.sqrt(g) * schnell, Math.sin(w) * zw(0.05, 0.5) * schnell),
        leben: zw(0.7, 2.4) * (0.5 + 0.5 * g), farbe: zuf() < 0.3 ? [5 * kraft, 2.2 * kraft, 0.6 * kraft] : [3.4 * kraft, 0.95 * kraft, 0.16 * kraft], breite: zw(0.006, 0.011) * (0.7 + 0.3 * g), schwer: -0.06, luft: 0.9, streck: 0.03, wirr: 7 });
    };
    f.nF += f.funken * an * dt; while (f.nF > 1) { f.nF--; funke(1, 1); }
    // ein Scheit knackt: Funkenstoß, der Schein schlägt kurz aus
    if ((f.knack -= dt) < 0) { f.knack = zw(2.5, 8); f.stoss = zw(0.15, 0.32); if (toene.FEUER_TON.an && f === this.tonFeuer) toene.spiele('scheit', { p: f.p, pegel: this.tonLaut * zw(0.7, 1.2) }); for (let i = Math.round(zw(5, 14) * (0.4 + 0.6 * g)); i > 0; i--) funke(1.4, zw(1, 1.7)); }
    f.nR += f.rauch * an * dt; while (f.nR > 1) {
      f.nR--;
      B.ballen.setzen({ p: v3(f.p.x + zw(-0.12, 0.12) * g, f.p.y + zw(1.0, 1.3) * g, f.p.z + zw(-0.12, 0.12) * g), v: v3(zw(-0.1, 0.16), zw(0.7, 1.1) * Math.sqrt(g), zw(-0.1, 0.1)), leben: zw(2.8, 4.2), groesse: [0.18 * g, zw(0.8, 1.25) * (0.35 + 0.65 * g)],
        deck: 0.16, farbe: [0.085, 0.08, 0.078], auftrieb: 0.12, luft: 0.25, ein: 0.5, drall: 0 });
    }
  }
}
