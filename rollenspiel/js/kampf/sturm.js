// Sandsturm einer Insel (Insel 15, kampf/sturmbruecke.js): eine Sandwand am Horizont, treibende Schwaden, Sandstreifen im Wind,
// die Farbe der Luft und der Dauerton. Nur Bild und Ton, was der Wind anrichtet, rechnet die Insel.
// Alles rechnet die Grafikkarte: drei Netze, je ein Aufruf. Der Wind weht nach −z.
//   kraft  0 … 1  wie dicht die Luft ist (Sicht, Farbe, Streifen)      auge 0 … 1  die Wand schließt sich ringsum, in der Mitte wird es klar
//   boe    0 … 1  gerade fegt eine Böe
import * as T from 'drei';
import { LUFT } from '../himmel.js?v=n0.132';
import { rauschen } from './brunnen.js?v=n0.132';
import { szeneTiefe } from './feuer.js?v=n0.132';
import * as toene from './toene_datei.js?v=n0.132';

const SAND = new T.Color('#b8834e'), HELL = new T.Color('#c09a6c'), TIEF = new T.Color('#46291f');
const WAND = { radius: 84, hoch: 78, unten: -10, fern: 44 };   // fern: so weit steht ihre Mitte im Süden, bis sie als Auge über die Insel zieht

let BILD = null;
function bildLaden() { if (!BILD) { BILD = new T.TextureLoader().load(new URL('../../texturen/sandwand.webp', import.meta.url).href); BILD.wrapS = T.RepeatWrapping; BILD.wrapT = T.ClampToEdgeWrapping; BILD.colorSpace = T.NoColorSpace; } return BILD; }

// Netz aus n gleichen Karten, je mit vier Zufallszahlen
function karten(n, saat) {
  const g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); g.instanceCount = n;
  let s = saat; const zuf = () => (s = (s * 16807) % 2147483647) / 2147483647, a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = zuf();
  g.setAttribute('saat', new T.InstancedBufferAttribute(a, 4)); return g;
}

export class Sturm {
  constructor(szene, { leicht = false, mitte = [0, 0, 0] } = {}) {
    this.mitte = mitte; const u = v => T.TSL.uniform(v).setGroup(T.TSL.renderGroup);
    this.U = { zeit: u(0), lauf: u(0), staub: u(0), eile: u(0), wand: u(0), auge: u(0), hell: u(new T.Color()), tief: u(new T.Color()), luft: u(new T.Color()) };
    this.gruppe = new T.Group(); this.gruppe.name = 'sturm'; this.gruppe.add(this.streifen(leicht ? 200 : 460), this.schwaden(leicht ? 10 : 22), this.wandBauen(mitte)); szene.add(this.gruppe);
    this.kraft = this.auge = this.boe = 0; this.luft = { k: 0, farbe: SAND, sicht: 0.095 };   // liest tageszeit.js
  }
  // Ort einer Karte: ein Kasten um die Kamera, durch den der Wind zieht; was hinten hinausweht, kommt vorn wieder herein
  treiben(kasten, tempo, steigen) {
    const { attribute, vec3, fract, cameraPosition, sin, float } = T.TSL, { lauf, zeit } = this.U, s = attribute('saat', 'vec4'), B = vec3(...kasten);
    const ort = s.xyz.mul(B).add(vec3(sin(zeit.mul(0.7).add(s.x.mul(40))).mul(0.5), sin(zeit.mul(1.9).add(s.w.mul(50))).mul(steigen), lauf.mul(s.w.mul(0.5).add(tempo)).negate()));
    const rel = fract(ort.sub(cameraPosition).div(B)).sub(0.5).mul(B).toVar(); return { s, rel, P: cameraPosition.add(rel), eins: float(1) };
  }
  streifen(n) {
    const { positionGeometry, vec3, float, normalize, cross, length, max, abs, smoothstep, mix } = T.TSL, U = this.U, { s, rel, P } = this.treiben([46, 14, 46], 0.8, 0.35);
    const m = new T.MeshBasicNodeMaterial({ name: 'sturmstreifen', transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }), d = length(rel), r = normalize(vec3(s.x.sub(0.5).mul(0.16), s.y.sub(0.5).mul(0.14), -1)), quer = normalize(cross(r, rel.div(max(d, 0.01))));
    m.positionNode = P.add(r.mul(positionGeometry.y.mul(mix(float(0.5), float(2.8), s.w).mul(U.eile.mul(0.7).add(0.4))))).add(quer.mul(positionGeometry.x.mul(max(d.mul(0.0026), 0.016))));
    const da = T.TSL.varying(smoothstep(s.z.sub(0.15), s.z.add(0.02), U.staub).mul(smoothstep(1.4, 4.5, d)).mul(smoothstep(23, 14, d)).mul(s.w.mul(0.4).add(0.6)));
    m.colorNode = U.luft.mul(1.5); m.opacityNode = da.mul(float(1).sub(abs(positionGeometry.y).mul(2))).mul(0.85);
    const o = new T.Mesh(karten(n, 71), m); o.frustumCulled = false; o.renderOrder = 27; return this.strich = o;
  }
  schwaden(n) {
    const { positionGeometry, positionView, uv, texture, vec2, vec3, float, normalize, cross, length, max, smoothstep, mix } = T.TSL, U = this.U, N = rauschen(), { s, rel, P } = this.treiben([44, 9, 44], 0.55, 0.5);
    const m = new T.MeshBasicNodeMaterial({ name: 'sturmschwaden', transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }), d = length(rel), zu = rel.div(max(d, 0.01)), re = normalize(cross(vec3(0, 1, 0), zu)), ho = cross(zu, re), gr = s.w.mul(5).add(7);
    m.positionNode = P.add(re.mul(positionGeometry.x.mul(gr))).add(ho.mul(positionGeometry.y.mul(gr.mul(0.5))));
    const da = T.TSL.varying(smoothstep(s.z.mul(0.8), s.z.mul(0.8).add(0.25), U.staub).mul(smoothstep(3.0, 8, d)).mul(smoothstep(22, 13, d))), w = T.TSL.varying(s.xy.mul(7));
    const q = uv(), n1 = texture(N, q.mul(vec2(0.34, 0.2)).add(w).add(vec2(U.zeit.mul(0.05), U.zeit.mul(-0.03)))), n2 = texture(N, q.mul(vec2(0.8, 0.5)).sub(w).add(vec2(U.zeit.mul(-0.09), 0)));
    const rund = smoothstep(1.0, 0.1, length(q.sub(0.5).mul(2))), dicht = smoothstep(0.34, 0.66, n1.b.mul(0.65).add(n2.a.mul(0.35)).add(rund.mul(0.14)));
    m.colorNode = U.luft.mul(mix(float(0.72), float(1.16), n2.b)); m.opacityNode = dicht.mul(rund).mul(da).mul(U.eile.mul(0.35).add(0.5)).mul(smoothstep(0, 1.6, szeneTiefe().sub(positionView.z.negate())));
    const o = new T.Mesh(karten(n, 1213), m); o.frustumCulled = false; o.renderOrder = 26; return this.schwade = o;
  }
  // Die Wand: ein Zylinder um die Insel, anfangs nur im Südosten zu sehen (vom Westufer aus hinter der Brücke), im Auge des Sturms ringsum. Oben reißt sie in Türmen ab
  wandBauen(mitte) {
    const { uv, positionLocal, texture, vec2, float, smoothstep, mix, max } = T.TSL, U = this.U, N = rauschen(), B = bildLaden(), g = new T.CylinderGeometry(WAND.radius, WAND.radius * 0.94, WAND.hoch, 72, 1, true), q = uv(), t = U.zeit;
    const m = new T.MeshBasicNodeMaterial({ name: 'sturmwand', transparent: true, depthWrite: false, fog: false, side: T.DoubleSide });
    // Bild der Wand (texturen/sandwand.webp: Licht, Deckung, Tiefe), zwei Lagen gegeneinander: hinten die hohe, davor eine niedrige, schnellere. Rauschen lässt die Ballen quellen
    const n1 = texture(N, vec2(q.x.mul(9).add(t.mul(0.010)), q.y.mul(1.0).sub(t.mul(0.028)))), quell = vec2(n1.r.sub(0.5).mul(0.010), n1.g.sub(0.5).mul(0.075)), sued = mix(smoothstep(0.05, 0.6, positionLocal.z.mul(0.70).add(positionLocal.x.mul(0.72)).div(WAND.radius)), float(1), U.auge), senken = sued.oneMinus().mul(0.55);
    const hinten = texture(B, vec2(q.x.mul(2).add(t.mul(0.0011)), q.y.add(senken)).add(quell)), vorn = texture(B, vec2(q.x.mul(3).sub(t.mul(0.0021)).add(0.37), q.y.mul(1.65).add(senken)).add(quell.mul(1.4)));
    const oben = q.y.mul(1.65).add(senken), vda = vorn.g.mul(smoothstep(0.99, 0.94, oben)), hda = hinten.g.mul(smoothstep(0.995, 0.96, q.y.add(senken))), licht = mix(hinten.r.mul(0.92), vorn.r.mul(0.80), vda), fern = mix(float(0.24), float(0.10), vda);
    m.colorNode = mix(mix(U.tief, U.hell, licht), U.luft, smoothstep(0.24, 0.05, q.y).mul(0.6).add(fern)); m.opacityNode = vda.add(hda.mul(vda.oneMinus())).mul(max(U.wand, 0)).mul(smoothstep(0, 0.15, sued));
    const o = new T.Mesh(g, m); o.position.set(mitte[0], WAND.unten + WAND.hoch / 2, mitte[2]); o.renderOrder = 1; o.frustumCulled = false; return this.wand = o;
  }
  // ziel: { kraft, auge, boe, wand }, ich: Füße des eigenen Helden (Ton), schutz: 0 … 1 steht er im Windschatten
  bild(dt, ziel, ich, tempo = 1) {
    const U = this.U, zu = (a, b, v) => a + (b - a) * Math.min(1, dt * v);
    this.kraft = zu(this.kraft, ziel.kraft, 0.55 * tempo); this.auge = zu(this.auge, ziel.auge, 0.5); this.boe = zu(this.boe, ziel.boe, ziel.boe > this.boe ? 5 : 2.2); this.w = zu(this.w ?? ziel.wand, ziel.wand, 0.45 * tempo);
    const k = Math.min(1, this.kraft + 0.34 * this.boe); this.luft.k = k; U.zeit.value += dt; U.lauf.value += dt * (7 + 9 * this.kraft + 16 * this.boe);
    U.staub.value = Math.min(1.1, this.kraft * 0.85 * (1 - 0.7 * this.auge) + 0.7 * this.boe); U.eile.value = this.boe; U.auge.value = this.auge; U.wand.value = this.w;
    this.strich.visible = this.schwade.visible = U.staub.value > 0.02; this.wand.visible = this.w > 0.01; this.wand.scale.y = 1 + 0.18 * this.auge; this.wand.position.z = this.mitte[2] + WAND.fern * (1 - this.auge);
    const h = LUFT.horizont.value, l = 0.2126 * h.r + 0.7152 * h.g + 0.0722 * h.b; U.luft.value.copy(h); U.hell.value.copy(HELL).multiplyScalar(l * 1.7).lerp(h, 0.18); U.tief.value.copy(TIEF).multiplyScalar(l * 1.7).lerp(h, 0.12);
    if (ich) toene.schleife('sturm_wind', ich, Math.min(1.4, this.kraft * 1.5 * (1 - 0.65 * this.auge)));
  }
}
