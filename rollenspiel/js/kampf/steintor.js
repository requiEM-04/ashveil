// Das Steintor (Kaltfjord, Insel 26): im Bogen steht kein Bild, sondern Nacht. Man sieht hinein wie durch ein Fenster, die Sterne darin liegen verschieden tief und drehen sich falsch.
//   nacht      eine Scheibe im Bogen, Tiefe durch Verschieben mit dem Blick; auf dem Eis davor spiegelt sie sich (gerechnet, kein zweites Bild)
//   zeichen    die Rillen im inneren Bogen, je ein Drittel gehört zu einer Kette. Sie erlöschen, wenn deren Ring offen ist
//   sog        Schneefäden ziehen zum Tor. sog = 1: es holt Luft (langekette.js)
//   offen      1 … 0: Die Nacht zieht sich zusammen wie eine Pupille, dahinter ist nur Fels
//   wut        0 … 1: vom Grün des Nordlichts nach Karmesin
//   fern       die fünf Feuer der Inseln davor, weit draußen am Fjord
// m: { p: [x, y, z] (Mitte der Öffnung), r (Halbmesser), gr (Maßstab der Zeichen), spiegel: { x0, x1, z0, z1, bild } }, teil(name), fern: [{ p, farbe, gr }]
import * as T from 'drei';
import { rauschen } from './brunnen.js?v=n0.131';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), klemm = (x, a, b) => Math.max(a, Math.min(b, x));
const KALT = new T.Color('#3fc9b0'), ROT = new T.Color('#e02a3c');

export class Steintor {
  constructor({ szene, m, teil, fern = [], stufe }) {
    Object.assign(this, { m, stufe }); this.mitte = V(...m.p); this.gruppe = new T.Group(); this.gruppe.name = 'steintor'; const { uniform } = T.TSL;
    this.U = { zeit: uniform(0), offen: uniform(1), wut: uniform(0), sog: uniform(0), hell: uniform(1), kipp: uniform(0) }; this.offen = 1; this.wut = 0; this.sog = 0; this.dreht = 0;
    this.nachtBauen(); if (stufe !== 'leicht') this.spiegelBauen(); this.zeichenBauen(teil); this.sogBauen(); if (fern.length) this.fernBauen(fern);
    this.licht = new T.PointLight('#4fcfb4', 0, 46, 1.35); this.licht.position.set(m.p[0], m.p[1] - 1.5, m.p[2] + 6.5); this.gruppe.add(this.licht); szene.add(this.gruppe); this.bild(0);
  }
  wutBei(ort) { return T.TSL.smoothstep(-0.07, 0.07, this.U.wut.mul(1.5).sub(0.2).sub(ort)); }
  // Farbe der Nacht an der Stelle q (Mitte 0, Rand 1), Blick s = Steigung der Sehlinie (x, y je Meter Tiefe, in Halbmessern). grob: für die Spiegelung
  nacht(q, s, grob = false) {
    const { vec2, vec3, float, length, texture, sin, cos, fract, floor, dot, color, mix, smoothstep, exp } = T.TSL, { zeit, sog } = this.U, N = rauschen(), l = length(q);
    // Das Rot frisst sich von der Mitte her durch die Schleier (gemischt gäbe Grün und Rot nur Grau)
    const wut = this.wutBei(texture(N, q.mul(0.23).add(vec2(zeit.mul(0.006), 0.3))).r.sub(0.5).mul(1.1).add(l.mul(0.62)));
    const dreh = (w, v) => vec2(v.x.mul(cos(w)).sub(v.y.mul(sin(w))), v.x.mul(sin(w)).add(v.y.mul(cos(w)))), tief = d => q.add(s.mul(d));
    const kalt = mix(color('#0f8f7a'), color('#b01424'), wut), licht = mix(color('#8ff0d4'), color('#ff9a86'), wut);
    // Schleier: zwei Lagen, die sich zur Mitte hin aufwickeln
    const a = tief(1.4), la = length(a), wa = dreh(zeit.mul(-0.045).add(exp(la.mul(-1.5)).mul(3.4)), a), n1 = texture(N, wa.mul(0.21)), b = tief(4.2), lb = length(b), wb = dreh(zeit.mul(0.03).sub(exp(lb.mul(-1.1)).mul(2.6)), b), n2 = texture(N, wb.mul(0.13).add(0.4));
    const fein = grob ? float(0.5) : texture(N, wa.mul(0.74).add(n1.rg.mul(0.16))).g, schleier = smoothstep(0.44, 0.86, n1.r.mul(0.72).add(fein.mul(0.38))), tiefer = smoothstep(0.46, 0.82, n2.g.mul(0.8).add(n1.b.mul(0.25)));
    const leer = smoothstep(0.06, 0.62, la.mul(0.75).add(n1.b.mul(0.22)));   // die Mitte bleibt leer
    let f = vec3(0.0018, 0.0022, 0.0075).add(mix(color('#23306e'), color('#4a0a18'), wut).mul(tiefer).mul(0.26).mul(leer)).add(kalt.mul(schleier).mul(leer).mul(0.36)).add(licht.mul(schleier.mul(schleier).mul(schleier)).mul(leer).mul(0.26));
    if (!grob) {
      const stern = (d, dichte, tempo, saat, gr) => { const o = tief(d), c = dreh(zeit.mul(tempo).add(length(o).mul(0.25)), o).mul(dichte), i = floor(c), k = fract(c).sub(0.5), h = fract(sin(dot(i.add(saat), vec2(127.1, 311.7))).mul(43758.5)), h2 = fract(h.mul(17.3)), r = length(k.sub(vec2(h.sub(0.5), h2.sub(0.5)).mul(0.62))); return smoothstep(gr, gr * 0.15, r).mul(smoothstep(0.62, 0.98, h)).mul(sin(zeit.mul(h2.mul(3).add(0.5)).add(h.mul(40))).mul(0.32).add(0.68)); };
      f = f.add(mix(vec3(0.72, 0.86, 1), vec3(1, 0.74, 0.66), wut).mul(stern(1.1, 7, 0.034, 3, 0.11).mul(2.4).add(stern(3.4, 11, -0.05, 9, 0.13).mul(1.6)).add(stern(8, 15, 0.022, 21, 0.16).mul(1.0))));
    }
    // Saum: Licht, das am Stein leckt
    const zunge = texture(N, vec2(T.TSL.atan(q.y, q.x).mul(0.955).add(zeit.mul(0.02)), l.mul(0.34).sub(zeit.mul(sog.mul(0.35).add(0.055))))).r, saum = smoothstep(0.66, 1.0, l.add(zunge.sub(0.5).mul(0.34)));
    return f.add(kalt.mul(saum).mul(0.55)).add(licht.mul(smoothstep(0.93, 1.0, l.add(zunge.sub(0.5).mul(0.08)))).mul(0.8)).mul(sog.mul(0.45).add(1));
  }
  nachtBauen() {
    const { uv, positionWorld, cameraPosition, normalize, vec2, float, length, smoothstep, texture, atan, max } = T.TSL, { m, U } = this, r = m.r, q = uv().sub(0.5).mul(2), N = rauschen();
    const blick = normalize(positionWorld.sub(cameraPosition)), s = blick.xy.div(max(blick.z.abs(), 0.16)), l = length(q), rand = texture(N, vec2(atan(q.y, q.x).mul(0.32), U.zeit.mul(0.05))).g.sub(0.5).mul(0.10).mul(U.offen.oneMinus().mul(4).min(1)), innen = U.offen.mul(1.02).add(rand);
    const st = new T.MeshBasicNodeMaterial({ name: 'tornacht', transparent: true, fog: false, side: T.DoubleSide }), kante = smoothstep(0.10, 0.0, l.sub(innen).abs()).mul(U.offen.oneMinus().mul(6).min(1)).mul(U.offen.mul(9).min(1));
    st.colorNode = this.nacht(q.div(max(U.offen, 0.05)), s).mul(U.hell).add(T.TSL.mix(T.TSL.color('#c8ffee'), T.TSL.color('#ffd0b0'), U.kipp).mul(kante).mul(2.4)); st.opacityNode = smoothstep(0.012, -0.012, l.sub(innen)).max(kante); st.toneMapped = false;
    const o = this.scheibe = new T.Mesh(new T.CircleGeometry(r, 72), st); o.position.set(...m.p); o.renderOrder = 1; this.gruppe.add(o);
    // Hof: Licht auf der Felswand dahinter und in der Luft davor
    const plus = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }, hof = new T.MeshBasicNodeMaterial({ name: 'torhof', ...plus }), e = float(1).sub(length(uv().sub(0.5)).mul(2)).max(0), f = T.TSL.mix(T.TSL.color('#1f9f8a'), T.TSL.color('#d01c30'), U.kipp);
    hof.colorNode = f.mul(e.mul(e).mul(e)).mul(U.offen).mul(U.sog.mul(0.5).add(1)).mul(0.85); for (const [z, gr] of [[-2.4, 2.5], [2.6, 1.9]]) { const h = new T.Mesh(new T.CircleGeometry(r * gr, 48), hof); h.position.set(m.p[0], m.p[1], m.p[2] + z); h.renderOrder = z < 0 ? 0 : 3; this.gruppe.add(h); if (z > 0) { h.material = hof.clone(); h.material.colorNode = f.mul(e.mul(e)).mul(U.offen).mul(U.sog.mul(1.2).add(0.7)).mul(0.13); } }
  }
  // Das Eis davor ist schwarz und glatt: Der gespiegelte Blick trifft das Tor, dort liegt dessen Bild
  spiegelBauen() {
    const { positionWorld, cameraPosition, normalize, vec2, vec3, length, smoothstep, texture, max, float, mix, color, step } = T.TSL, { m, U } = this, { x0, x1, z0, z1, bild } = m.spiegel, N = rauschen();
    const st = new T.MeshBasicNodeMaterial({ name: 'torspiegel', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), w = positionWorld, blick = normalize(w.sub(cameraPosition)), rau = texture(N, w.xz.mul(0.09)).rg.sub(0.5).mul(0.10).add(texture(N, w.xz.mul(0.61)).rg.sub(0.5).mul(0.035));
    const r = normalize(vec3(blick.x.add(rau.x), blick.y.abs(), blick.z.add(rau.y.mul(0.4)))), t = float(m.p[2]).sub(w.z).div(r.z.min(-0.02)), h = w.add(r.mul(t)), q = h.xy.sub(vec2(m.p[0], m.p[1])).div(m.r), l = length(q), s = r.xy.div(max(r.z.abs(), 0.16));
    const drin = smoothstep(U.offen.add(0.03), U.offen.sub(0.05), l), schein = smoothstep(2.1, 0.95, l).mul(U.offen), zu = step(0.02, r.z.negate()), flach = float(1).sub(blick.y.abs()), fresnel = flach.mul(flach).mul(flach).mul(0.72).add(0.10), glatt = bild ? texture(bild, vec2(w.x.sub(x0).div(x1 - x0), w.z.sub(z0).div(z1 - z0))).r : float(1), riss = texture(N, w.xz.mul(0.31)).b;
    st.colorNode = this.nacht(q, s, true).mul(drin).mul(1.25).add(mix(color('#1f9f8a'), color('#d01c30'), U.kipp).mul(schein.mul(schein)).mul(drin.oneMinus()).mul(0.34)).mul(fresnel).mul(zu).mul(smoothstep(0.35, 0.9, glatt)).mul(riss.mul(0.7).add(0.65)).mul(U.hell);
    const o = this.spiegel = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), st); o.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); o.renderOrder = 2; this.gruppe.add(o);
  }
  zeichenBauen(teil) {
    this.Z = [0, 1, 2].map(k => { const o = teil('torzeichen_' + k), u = T.TSL.uniform(1), st = new T.MeshBasicNodeMaterial({ name: 'torzeichen', fog: false }); st.colorNode = T.TSL.mix(T.TSL.color('#7fe8cc'), T.TSL.color('#ff3a40'), this.U.kipp).mul(u.mul(1.5).add(0.03)); st.toneMapped = false; o.traverse(q => { if (q.isMesh) { q.material = st; q.castShadow = false; } }); o.position.set(this.m.p[0], 0, this.m.p[2]); o.scale.setScalar(this.m.gr); this.gruppe.add(o); return { o, u, an: 1, soll: 1 }; });
  }
  zeichen(k, an) { this.Z[k].soll = an; }
  sogBauen() {
    const n = this.stufe === 'leicht' ? 70 : 150, { attribute, positionGeometry, vec3, fract, mix, normalize, cross, sin, smoothstep, varying, color } = T.TSL, g = new T.InstancedBufferGeometry(), k = new T.PlaneGeometry(1, 1), D = new Float32Array(n * 4), { zeit, sog, offen, wut } = this.U, c = this.m.p, lauf = this.lauf = T.TSL.uniform(0);
    for (let i = 0; i < n; i++) { const w = (Math.random() - 0.5) * 2.7; D.set([w, 9 + 30 * Math.random(), Math.random(), Math.random()], i * 4); } g.index = k.index; g.setAttribute('position', k.attributes.position); g.setAttribute('dat', new T.InstancedBufferAttribute(D, 4)); g.instanceCount = n;
    const d = attribute('dat', 'vec4'), t = fract(lauf.mul(d.w.mul(0.5).add(0.75)).add(d.z)), u = t.mul(t).mul(0.55).add(t.mul(0.45)), a = vec3(sin(d.x).mul(d.y).add(c[0]), d.w.mul(d.w).mul(3.2).add(0.12), T.TSL.cos(d.x).mul(d.y).add(c[2])), b = vec3(sin(d.x).mul(d.w.mul(5).add(2)).add(c[0]), d.z.mul(9).add(c[1] - 6), c[2]), p = mix(a, b, u).add(vec3(0, sin(t.mul(9).add(d.z.mul(30))).mul(0.35), 0));
    const r = normalize(b.sub(a)), q = normalize(cross(r, normalize(p.sub(T.TSL.cameraPosition)))), m = new T.MeshBasicNodeMaterial({ name: 'sogfaeden', transparent: true, depthWrite: false, fog: false, side: T.DoubleSide });
    m.positionNode = p.add(r.mul(positionGeometry.y).mul(sog.mul(2.6).add(0.55)).mul(t.add(0.4))).add(q.mul(positionGeometry.x).mul(0.028)); m.colorNode = mix(color('#dcecf8'), color('#ffb9ae'), wut.mul(0.6)); const v = varying(smoothstep(0, 0.15, t).mul(smoothstep(1, 0.85, t))); m.opacityNode = v.mul(sog.mul(0.5).add(0.30)).mul(offen); zeit;
    this.faeden = new T.Mesh(g, m); this.faeden.frustumCulled = false; this.faeden.renderOrder = 4; this.gruppe.add(this.faeden);
  }
  // Ferne Feuer: Karten zur Kamera, ein Aufruf
  fernBauen(P) {
    const { positionGeometry, cameraPosition, attribute, varying, uv, length, smoothstep, vec3, normalize, cross, exp } = T.TSL, n = P.length, g = new T.InstancedBufferGeometry(), k = new T.PlaneGeometry(1, 1), O = new Float32Array(n * 4), F = new Float32Array(n * 3);
    P.forEach((l, i) => { O.set([...l.p, l.gr || 8], i * 4); const c = new T.Color(l.farbe || '#ff9a3c'); F.set([c.r, c.g, c.b], i * 3); }); g.index = k.index; g.setAttribute('position', k.attributes.position); g.setAttribute('uv', k.attributes.uv); g.setAttribute('ort', new T.InstancedBufferAttribute(O, 4)); g.setAttribute('farbe', new T.InstancedBufferAttribute(F, 3)); g.instanceCount = n;
    const m = new T.MeshBasicNodeMaterial({ name: 'fernfeuer', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), o = attribute('ort', 'vec4'), f = varying(attribute('farbe', 'vec3')), zu = normalize(o.xyz.sub(cameraPosition)), re = normalize(cross(vec3(0, 1, 0), zu)), ho = cross(re, zu).negate(), q = length(uv().sub(0.5)).mul(2);
    m.positionNode = o.xyz.add(re.mul(positionGeometry.x.mul(o.w))).sub(ho.mul(positionGeometry.y.mul(o.w))); m.colorNode = f.mul(exp(q.mul(-4.2)).mul(smoothstep(1, 0.4, q)).mul(1.5).add(smoothstep(0.16, 0.03, q).mul(1.7))).mul(T.TSL.sin(this.U.zeit.mul(5).add(o.x)).mul(0.08).add(0.95)); m.toneMapped = false; const s = new T.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 4; this.gruppe.add(s);
  }
  // Farbe des Lichts und der Funken gerade
  farbe(ziel = new T.Color()) { return ziel.copy(KALT).lerp(ROT, this.U.kipp.value); }
  bild(dt) {
    const U = this.U; U.zeit.value += dt; this.lauf.value = (this.lauf.value + dt * (0.07 + 0.42 * this.sog)) % 4096; U.offen.value = klemm(this.offen, 0, 1); U.sog.value += (this.sog - U.sog.value) * Math.min(1, dt * 4 + (dt ? 0 : 1)); U.wut.value += (this.wut - U.wut.value) * Math.min(1, dt * 1.2 + (dt ? 0 : 1)); { const k = klemm((U.wut.value - 0.42) / 0.4, 0, 1); U.kipp.value = k * k * (3 - 2 * k); }
    const auf = this.offen > 0.004; this.scheibe.visible = this.faeden.visible = auf; if (this.spiegel) this.spiegel.visible = auf; const t = U.zeit.value;
    for (const [k, z] of this.Z.entries()) { z.an += (z.soll * (auf ? 1 : 0) - z.an) * Math.min(1, dt * 1.6 + (dt ? 0 : 1)); z.u.value = z.an * (0.82 + 0.18 * Math.sin(t * 1.3 + k * 2.1)) * (1 + 0.6 * U.sog.value); }
    this.farbe(this.licht.color); this.licht.intensity = (auf ? 1 : 0) * this.offen * (82 + 70 * U.sog.value) * (0.93 + 0.07 * Math.sin(t * 2.3));
  }
}
