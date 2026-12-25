// Bausteine für die Heldenbühne (heldenbuehne.js): Nachbearbeitung (Leuchten, Tonwert), Bilderbuch-Schwaden, Arme, Blitze, Boden, Kulisse, Funken.
// Klassisches three wie das Menü (ColorManagement aus): Farben von Hand linear. Die Bildfolgen sind dieselben wie im Spiel (texturen/effekte,
// js/kampf/bilderbuch.js), hier in GLSL gelesen. Nichts davon legt beim Zeigen neue Stücke an, alles steht ab dem Aufbau bereit.
import * as THREE from '../../vendor/drei.js?v=2.13.1';

const FX = new URL('../texturen/effekte/', import.meta.url).href, V = 'n0.128';
export const lin = hex => { const c = new THREE.Color(hex); if (!THREE.ColorManagement.enabled) c.convertSRGBToLinear(); return c; };
// fester Zufall: gleiche Lage bei jedem Aufbau
export const wuerfel = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

export const RAUSCH = `
float h31(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rausch(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

const VORMULT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, toneMapped: false };

// ---------- Bildblätter: vier Graubilder in einer Datei, ein Nebenprozess packt sie zu RGBA ----------
export const BLAETTER = {
  oel: { sp: 8, ze: 8, b: 192, h: 192 }, luft: { sp: 8, ze: 6, b: 192, h: 192 }, flamme: { sp: 8, ze: 4, b: 128, h: 256, schleife: true },
  schwade: { sp: 8, ze: 8, b: 160, h: 160, schleife: true, n: 32 }, schaedel: { sp: 8, ze: 6, b: 192, h: 192 }, krone: { sp: 8, ze: 8, b: 192, h: 192 },
  spritzer: { sp: 8, ze: 8, b: 160, h: 160, n: 32 }, erdstoss: { sp: 8, ze: 8, b: 192, h: 192, n: 32 }, blitzfigur: { sp: 3, ze: 2, b: 512, h: 512 },
  fels: { sp: 1, ze: 1, b: 1024, h: 1024, kachel: true }, kruste: { sp: 1, ze: 1, b: 1024, h: 1024, kachel: true },
};
const KLEIN = { oel: 0.75, luft: 0.5, flamme: 0.75, schwade: 0.5, schaedel: 0.75, krone: 0.75, spritzer: 0.5, erdstoss: 0.5, blitzfigur: 0.5, fels: 0.5, kruste: 0.5 };
export class Blaetter {
  constructor(klein) { this.klein = klein; this.da = {}; this.warten = []; this.nr = 0; this.offen = new Map(); }
  async packen(o) {
    const pfad = `../js/kampf/bilder_arbeiter.js?v=${V}`;
    try {
      if (typeof OffscreenCanvas === 'undefined') throw 0;
      if (!this.arbeiter) {
        this.arbeiter = new Worker(new URL(pfad, import.meta.url), { type: 'module' });
        this.arbeiter.onmessage = ({ data: { nr, d, fehler } }) => { const w = this.offen.get(nr); this.offen.delete(nr); if (d) w?.ja(d); else w?.nein(new Error(fehler)); };
        this.arbeiter.onerror = () => { for (const w of this.offen.values()) w.nein(new Error('Nebenprozess')); this.offen.clear(); this.arbeiter = null; };
      }
      return await new Promise((ja, nein) => { this.offen.set(++this.nr, { ja, nein }); this.arbeiter.postMessage({ nr: this.nr, art: 'packen', ...o }); });
    } catch (e) { return (await import(pfad)).packen(o); }
  }
  // Textur sofort (leer), der Inhalt kommt nach
  blatt(name) {
    if (this.da[name]) return this.da[name];
    const D = BLAETTER[name], m = this.klein ? KLEIN[name] : 1, B = Math.round(D.b * m) * D.sp, H = Math.round(D.h * m) * D.ze;
    const t = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType); t.needsUpdate = true;
    const E = this.da[name] = { D, u: { value: t } };
    this.warten.push(this.packen({ url: `${FX}${name}${this.klein ? '_k' : ''}.webp`, B, H }).then(d => {
      const n = new THREE.DataTexture(d, B, H, THREE.RGBAFormat, THREE.UnsignedByteType);
      n.minFilter = THREE.LinearMipmapLinearFilter; n.magFilter = THREE.LinearFilter; n.generateMipmaps = true; n.anisotropy = D.kachel ? 4 : 1;
      if (D.kachel) n.wrapS = n.wrapT = THREE.RepeatWrapping;
      n.needsUpdate = true; E.u.value = n; t.dispose();
    }).catch(e => console.warn('Bühne: Bildblatt fehlt', name, e.message)));
    return E;
  }
  fertig() { return Promise.all(this.warten); }
  weg() { this.arbeiter?.terminate(); for (const e of Object.values(this.da)) e.u.value.dispose(); }
}

// ---------- Schwarm: viele Tafeln einer Bildfolge, zur Kamera gedreht, von hinten nach vorn ----------
export class Schwarm {
  // art: 'glut' (Feuer mit Ruß), 'dunst' (Rauch, Gas, Staub), 'nass' (Wasser, Blut)
  constructor(szene, blaetter, name, max, art, ordnung = 10) {
    const { D, u } = blaetter.blatt(name); this.D = D; this.max = max; this.liste = []; this.n = 0;
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aOrt = at('ort'); this.aDat = at('dat'); this.aFarbe = at('farbe'); g.instanceCount = 0;
    this.u = { blatt: u, pal1: { value: new THREE.Color() }, pal2: { value: new THREE.Color() }, pal3: { value: new THREE.Color() }, licht: { value: new THREE.Color(1, 1, 1) }, streu: { value: new THREE.Color() }, boden: { value: 0.3 } };
    const m = new THREE.ShaderMaterial({ ...VORMULT, uniforms: this.u, defines: { SP: D.sp.toFixed(1), ZE: D.ze.toFixed(1), N: (D.n || D.sp * D.ze).toFixed(1), SCHLEIFE: D.schleife ? 1 : 0, ART: { glut: 0, dunst: 1, nass: 2 }[art] },
      vertexShader: `attribute vec4 ort, dat, farbe; varying vec2 vp; varying vec4 vd, vf; varying float vy;
        void main() { vp = uv2(position); vd = dat; vf = farbe; float s = sin(dat.w), c = cos(dat.w); vec2 q = mat2(c, s, -s, c) * position.xy * ort.w;
          vec4 m = viewMatrix * vec4(ort.xyz, 1.); vec3 w = ort.xyz + (inverse(viewMatrix) * vec4(q, 0., 0.)).xyz; vy = w.y; m.xy += q; gl_Position = projectionMatrix * m; }`.replace('uv2(position)', 'position.xy + .5'),
      fragmentShader: `uniform sampler2D blatt; uniform vec3 pal1, pal2, pal3, licht, streu; uniform float boden; varying vec2 vp; varying vec4 vd, vf; varying float vy;
        vec4 lies(float i, vec2 q) { return texture2D(blatt, vec2((mod(i, SP) + q.x) / SP, (floor(i / SP) + 1. - q.y) / ZE)); }
        void main() {
          vec2 q = clamp(vp, .008, .992); float b = vd.x, ab = floor(vd.x / 1000.) * 1000.; b -= ab; ab /= 1000.;
          #if SCHLEIFE
            float i0 = mod(floor(b), N), i1 = mod(i0 + 1., N);
          #else
            float i0 = min(floor(b), N - 1.), i1 = min(i0 + 1., N - 1.);
          #endif
          vec4 s = mix(lies(i0 + ab * N, q), lies(i1 + ab * N, q), fract(b)); float d = vd.y * smoothstep(0., boden, vy); if (s.x * d < .003) discard;
          vec3 c;
          #if ART == 0
            float g = s.y * s.y * 1.4 * vd.z; c = mix(pal1 * .6, pal2, smoothstep(.05, .42, g)); c = mix(c, pal3, smoothstep(.45, 1.05, g)); c *= pow(g, 1.35) * mix(1.1, 2.1, smoothstep(.3, 1.1, g));
            c += vf.rgb * (s.z * licht + s.x * .04) + streu * s.w * s.w * .45 * vd.z;
          #elif ART == 1
            c = vf.rgb * (s.z * licht + s.x * .10) + streu * (s.w * s.w * 1.2 + s.x * .10) * vd.z;
          #else
            c = vf.rgb * (s.y * .55 + s.x * .08) * licht + streu * (s.z * .5 + pow(s.w, 2.) * 1.6) * vd.z;
          #endif
          gl_FragColor = vec4(c, min(1., s.x * vf.a)) * d; }` });
    this.netz = new THREE.Mesh(g, m); this.netz.frustumCulled = false; this.netz.renderOrder = ordnung; szene.add(this.netz);
  }
  farben({ pal = null, licht = null, streu = null }) { if (pal) [this.u.pal1, this.u.pal2, this.u.pal3].forEach((u, i) => u.value.copy(lin(pal[i]))); if (licht) this.u.licht.value.copy(licht); if (streu) this.u.streu.value.copy(lin(streu)); }
  leer() { this.liste.length = 0; }
  // bild: Bildnummer, teil: zweite Hälfte des Blatts (Variante), deck 0..1, glut 0..1, farbe: [r, g, b] linear, voll: Anteil der Deckung
  dazu(x, y, z, gr, bild, deck, { glut = 1, dreh = 0, farbe = SCHWARZ, voll = 1, teil = 0 } = {}) { if (deck > 0.004 && this.liste.length < this.max) this.liste.push([x, y, z, gr, bild + teil * 1000, deck, glut, dreh, farbe[0], farbe[1], farbe[2], voll]); }
  zeichnen(kam) {
    const L = this.liste, e = kam.matrixWorldInverse.elements; for (const o of L) o.t = e[2] * o[0] + e[6] * o[1] + e[10] * o[2];
    L.sort((a, b) => a.t - b.t);
    L.forEach((o, i) => { this.aOrt.setXYZW(i, o[0], o[1], o[2], o[3]); this.aDat.setXYZW(i, o[4], o[5], o[6], o[7]); this.aFarbe.setXYZW(i, o[8], o[9], o[10], o[11]); });
    this.g.instanceCount = L.length; this.netz.visible = L.length > 0; if (L.length) this.aOrt.needsUpdate = this.aDat.needsUpdate = this.aFarbe.needsUpdate = true;
  }
}
const SCHWARZ = [0.01, 0.01, 0.01];

// ---------- Arme: wachsen rund um den Helden aus dem Boden. art 0 Fangarm (Wasser), 1 Lanze (Blut), 2 Felszacke (Erde) ----------
export class Arme {
  constructor(szene, n = 9) {
    const g = new THREE.InstancedBufferGeometry(), R = 14, L = 44, p = [], ix = [];
    for (let j = 0; j <= L; j++) for (let i = 0; i <= R; i++) p.push(i / R, j / L, 0);
    for (let j = 0; j < L; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i; ix.push(a, a + 1, a + R + 1, a + 1, a + R + 2, a + R + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const r = wuerfel(91), s = new Float32Array(n * 4); for (let i = 0; i < n; i++) { s[i * 4] = i / n * 6.2832 + r() * 0.5; s[i * 4 + 1] = r(); s[i * 4 + 2] = r(); s[i * 4 + 3] = i * 1.7; }
    g.setAttribute('saat', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.u = { wuchs: { value: 0 }, zeit: { value: 0 }, art: { value: 0 }, farbe: { value: new THREE.Color() }, rand: { value: new THREE.Color() }, glut: { value: 1 }, haupt: { value: new THREE.Vector3(-0.45, 0.7, 0.55).normalize() } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, toneMapped: false,
      vertexShader: `attribute vec4 saat; uniform float wuchs, zeit; uniform int art; varying vec3 vn, vw; varying float vt, vk; ${RAUSCH}
        vec3 mitte(float t) { float a = saat.x, h, vorn = smoothstep(.05, .75, sin(a)); vec3 aus = vec3(cos(a), 0., sin(a)), qu = vec3(-aus.z, 0., aus.x);
          if (art == 0) { h = (1.5 + saat.y * .9) * (1. - .72 * vorn); float w = t * t; return aus * (1.25 + saat.z * .35 - .62 * w + sin(t * 4. + zeit * 1.6 + saat.w) * .16 * t) + qu * (sin(t * 3.4 - zeit * 1.9 + saat.w * 2.) * .30 * t + 1.1 * w * (saat.y - .5)) + vec3(0., h * sin(t * 1.9) - .06, 0.); }
          if (art == 1) { h = (1.7 + saat.y) * (1. - .85 * vorn); return aus * (1.35 + saat.z * .4 - t * (.55 + saat.z * .3)) + qu * t * (saat.y - .5) * .5 + vec3(0., h * t - .05, 0.); }
          h = (.55 + saat.y * .75) * (1. - .5 * vorn); return aus * (.95 + saat.z * .55 + t * (.22 + saat.z * .25)) + qu * t * (saat.y - .5) * .4 + vec3(0., h * t - .08, 0.); }
        void main() { float w = clamp(wuchs * 1.5 - saat.z * .5, 0., 1.), t = position.y, tt = t * w, a = position.x * 6.2832;
          vec3 c = mitte(tt), ta = normalize(mitte(tt + .01) - c), u = normalize(cross(ta, vec3(.13, .2, .97))), v = cross(ta, u);
          float r = art == 0 ? .105 * (1. - .4 * smoothstep(.05, .75, sin(saat.x))) * pow(1. - t * .96, .8) * (.8 + .5 * saat.y) : art == 1 ? .036 * (1. - t) * (1. + .5 * sin(t * 30. + saat.w) * (1. - t)) + .004 : (.17 + .13 * saat.y) * pow(1. - t, .75);
          r *= smoothstep(0., .12, w); if (art == 2) { float sn = floor(mod(position.x * 6. + .001, 6.)); a = floor(position.x * 6. + .001) / 6. * 6.2832 + saat.w; r *= .72 + .62 * h31(vec3(sn, floor(t * 7.) * 1.7, saat.w)); a += (h31(vec3(sn + 3., floor(t * 7.), saat.w)) - .5) * .5; }
          vn = cos(a) * u + sin(a) * v; vec3 p = c + vn * r; vw = p; vt = t; vk = w; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `uniform vec3 farbe, rand, haupt; uniform float glut, zeit; uniform int art; varying vec3 vn, vw; varying float vt, vk; ${RAUSCH}
        void main() { if (vk < .01 || vw.y < -.02) discard; vec3 n = art == 2 ? normalize(cross(dFdx(vw), dFdy(vw))) : normalize(vn), z = normalize(cameraPosition - vw); if (dot(n, z) < 0.) n = -n;
          float r = rausch(vw * (art == 2 ? 9. : 14.)) * .6 + rausch(vw * 31.) * .4; if (art != 2) n = normalize(n + (vec3(rausch(vw * 22.), rausch(vw * 22. + 7.), rausch(vw * 22. + 13.)) - .5) * .55);
          float d = max(dot(n, haupt), 0.), f = pow(1. - max(dot(n, z), 0.), 3.), s = pow(max(dot(n, normalize(haupt + z)), 0.), art == 2 ? 12. : 70.);
          vec3 c = farbe * (.10 + d * 1.5) * (.5 + r) + s * (art == 2 ? .12 : 1.9) * mix(vec3(1.), rand, .3) + rand * f * (art == 2 ? .22 : .9) * glut;
          c += rand * smoothstep(.62, .78, r) * (art == 2 ? (1. - vt) * 2.2 : .25) * glut; gl_FragColor = vec4(c, 1.); }` });
    this.netz = new THREE.Mesh(g, m); this.netz.frustumCulled = false; this.netz.visible = false; szene.add(this.netz);
  }
  stellen(art, farbe, rand) { this.u.art.value = art; this.u.farbe.value.copy(lin(farbe)); this.u.rand.value.copy(lin(rand)); }
  bild(wuchs, zeit, glut = 1) { this.u.wuchs.value = wuchs; this.u.zeit.value = zeit; this.u.glut.value = glut; this.netz.visible = wuchs > 0.004; }
}

// ---------- Blitze: schwarzer Riss mit leuchtendem Saum, zwei Lagen eines Bands ----------
export class Blitze {
  constructor(szene, n = 9, teile = 30) {
    this.n = n; this.teile = teile; const e = n * (teile + 1) * 2, g = this.g = new THREE.BufferGeometry(), ix = [];
    for (const [k, w] of [['position', 3], ['seite', 2], ['staerke', 1]]) { const a = new THREE.BufferAttribute(new Float32Array(e * w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    for (let b = 0; b < n; b++) for (let i = 0; i < teile; i++) { const a = (b * (teile + 1) + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(ix); this.u = { farbe: { value: new THREE.Color() }, hell: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({ ...VORMULT, uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: 'attribute vec2 seite; attribute float staerke; varying vec2 vs; varying float vk; void main() { vs = seite; vk = staerke; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform vec3 farbe, hell; varying vec2 vs; varying float vk; void main() { float x = abs(vs.x), ast = step(1.5, vs.y), kern = smoothstep(.30, .22, x) * (1. - ast), saum = exp(-pow((x - .33 * (1. - ast)) * mix(13., 7., ast), 2.)), hof = exp(-x * 4.6) * (1. - x);
        vec3 c = (hell * saum * 3.4 + farbe * hof * 2.2) * vk; gl_FragColor = vec4(c * (1. - kern * .96), kern * min(1., vk * 1.4)); }` });
    this.netz = new THREE.Mesh(g, m); this.netz.frustumCulled = false; this.netz.renderOrder = 14; this.netz.visible = false; szene.add(this.netz);
  }
  // liste: { von, bis, breit, kraft, saat }
  bild(liste, kam) {
    const { teile } = this, P = this.g.attributes.position, S = this.g.attributes.seite, K = this.g.attributes.staerke, a = new THREE.Vector3(), d = new THREE.Vector3(), z = new THREE.Vector3(), q = new THREE.Vector3(), vor = new THREE.Vector3(); let k = 0;
    for (let b = 0; b < this.n; b++) {
      const o = liste[b]; if (!o || o.kraft < 0.01) { for (let i = 0; i <= teile * 2 + 1; i++) K.setX(k++, 0); continue; }
      if (o.an?.[0].punkte) { const v = o.an[0].punkte[Math.round(o.an[1] * teile)]; o.bis.add(v).sub(o.von); o.von.copy(v); }   // Ast: sitzt genau am Stamm
      const r = wuerfel(o.saat * 97 + 3), lang = o.von.distanceTo(o.bis), punkte = []; let x = 0, y = 0;
      for (let i = 0; i <= teile; i++) { const t = i / teile, h = Math.sin(t * Math.PI) ** 0.5; x += (r() - 0.5) * 0.42; y += (r() - 0.5) * 0.42; x *= 0.80; y *= 0.80; punkte.push(a.lerpVectors(o.von, o.bis, t).add(q.set(x, y * 0.3, y).multiplyScalar(h * lang * 0.16)).clone()); }
      o.punkte = punkte;
      for (let i = 0; i <= teile; i++) {
        vor.copy(punkte[Math.min(teile, i + 1)]).sub(punkte[Math.max(0, i - 1)]).normalize(); z.copy(kam.position).sub(punkte[i]).normalize(); d.crossVectors(vor, z).normalize().multiplyScalar(o.breit * (1 - 0.55 * i / teile));
        for (const s of [-1, 1]) { P.setXYZ(k, punkte[i].x + d.x * s, punkte[i].y + d.y * s, punkte[i].z + d.z * s); S.setXY(k, s, i / teile + (o.an ? 2 : 0)); K.setX(k++, o.kraft); }
      }
    }
    this.netz.visible = liste.some(o => o && o.kraft >= 0.01); if (this.netz.visible) P.needsUpdate = S.needsUpdate = K.needsUpdate = true;
  }
}

// ---------- Boden: gebrochener Stein, die Fugen glühen vom Helden weg; Fleck: Bild des Elements (Blitzfigur) ----------
export class Boden {
  constructor(szene, blaetter) {
    this.u = { fels: blaetter.blatt('fels').u, kruste: blaetter.blatt('kruste').u, riss: { value: 0 }, rissKraft: { value: 0 }, elFarbe: { value: new THREE.Color() }, elHell: { value: new THREE.Color() }, zeit: { value: 0 }, nass: { value: 0 } };
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, transparent: true, envMapIntensity: 0.6 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vBoden;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n  vBoden = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D fels, kruste; uniform float riss, rissKraft, zeit, nass; uniform vec3 elFarbe, elHell; varying vec3 vBoden; ${RAUSCH}\nvoid main() {\n  vec4 fe = texture2D(fels, vBoden.xz * .19 + .13), kr = texture2D(kruste, vBoden.xz * .36); float weit = length(vBoden.xz), gr = rausch(vec3(vBoden.xz * 1.3, 0.));`)
        .replace('#include <map_fragment>', `diffuseColor.rgb = mix(vec3(.020, .020, .019), vec3(.088, .082, .074), fe.b * fe.b * 1.2) * (1. - .8 * smoothstep(.35, .95, fe.a)) * (.35 + gr * .9); diffuseColor.rgb *= 1. - nass * .55; diffuseColor.a = 1. - smoothstep(1.7, 3.9, weit + gr * 1.1 - .5);`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(vec3((fe.r - .5) * -1.05, 1., (fe.g - .5) * 1.05)), 0.)).xyz);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * mix(1., .55, nass * smoothstep(.62, .35, fe.b));')
        .replace('#include <emissivemap_fragment>', `{ float vorn = riss * 3.4, an = smoothstep(vorn, vorn - .55, weit + gr * .5) * smoothstep(3.6, 1.2, weit), fuge = pow(kr.r, 1.5) * .9 + pow(fe.a, 4.) * .5, puls = .75 + .25 * sin(zeit * 5. - weit * 4.);
          totalEmissiveRadiance = mix(elFarbe, elHell, smoothstep(.45, 1.1, fuge)) * fuge * an * rissKraft * puls * 2.6 + elFarbe * exp(-pow((weit - vorn) * 3.2, 2.)) * rissKraft * fuge * 1.8 * step(.02, riss); }`);
    };
    const n = this.netz = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64), m); n.rotation.x = -Math.PI / 2; n.receiveShadow = true; n.renderOrder = 1; szene.add(n);
    // Fleck: schwarze Risse mit Saum (Dunkle Blitze) oder nasse Lache; liegt knapp über dem Stein
    const { D, u } = blaetter.blatt('blitzfigur'); this.f = { blatt: u, wuchs: { value: 0 }, kraft: { value: 0 }, saum: { value: new THREE.Color() } };
    const fm = new THREE.ShaderMaterial({ ...VORMULT, uniforms: this.f, vertexShader: 'varying vec2 vp; void main() { vp = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D blatt; uniform float wuchs, kraft; uniform vec3 saum; varying vec2 vp; void main() { vec4 s = texture2D(blatt, vec2((1. + clamp(vp.x, .004, .996)) / ${D.sp}., (1. - clamp(vp.y, .004, .996)) / ${D.ze}.)); float an = smoothstep(wuchs, wuchs - .12, s.z) * kraft;
        float kern = smoothstep(.35, .7, s.y) * an, ru = s.x * an; gl_FragColor = vec4(saum * (smoothstep(.02, .3, s.w) * .35 + smoothstep(.05, .45, s.y) * (1. - kern) * 3.) * an * (1. - kern), min(1., ru * .55 + kern)); }` });
    const f = this.fleck = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), fm); f.rotation.x = -Math.PI / 2; f.position.y = 0.008; f.renderOrder = 2; f.visible = false; szene.add(f);
  }
  farbe(licht, hell) { this.u.elFarbe.value.copy(lin(licht)); this.u.elHell.value.copy(lin(hell)); this.f.saum.value.copy(lin(licht)); }
}

// ---------- Kulisse: die Höhle aus dem Hauptmenü, unscharf, folgt der Kamera ein wenig ----------
export class Kulisse {
  constructor() {
    this.u = { bild: { value: null }, seite: { value: 1.6 }, mitte: { value: new THREE.Vector2(0.42, 0.52) }, zoom: { value: 1 }, hell: { value: 0.5 }, farbe: { value: new THREE.Color(0, 0, 0) }, ton: { value: 0 }, unschaerfe: { value: 1.6 } };
    const t = new THREE.TextureLoader().load(new URL('./schlund.jpg', import.meta.url).href); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; this.u.bild.value = t;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const m = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vp; void main() { vp = position.xy * .5; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: `uniform sampler2D bild; uniform float seite, zoom, hell, ton, unschaerfe; uniform vec2 mitte; uniform vec3 farbe; varying vec2 vp;
        void main() { vec2 f = seite > 1.778 ? vec2(1., 1.778 / seite) : vec2(seite / 1.778, 1.); vec2 m = clamp(mitte, f * .5 / zoom, 1. - f * .5 / zoom), q = m + vp * f / zoom, e = vec2(.0022, .0039) * unschaerfe; vec3 c = vec3(0.);
          for (int i = 0; i < 6; i++) { float a = float(i) * 1.047 + .4; c += texture2D(bild, q + vec2(cos(a), sin(a)) * e, unschaerfe).rgb; } c = pow(c / 6., vec3(2.2)); vec2 ir = (q - vec2(.417, .342)) * vec2(1.778, 1.); c = mix(c, pow(texture2D(bild, q + vec2(.15, .05), 5.).rgb, vec3(2.2)) * .8, exp(-dot(ir, ir) * 160.)); float l = dot(c, vec3(.3, .55, .15));
          c = mix(c, (farbe * 1.6 + .02) * l * 2.2, ton) * hell; gl_FragColor = vec4(c, 1.); }` });
    this.netz = new THREE.Mesh(g, m); this.netz.frustumCulled = false; this.netz.renderOrder = -10;
  }
}

// ---------- Funken und Asche: alles aus Saat und Zeit im Shader gerechnet ----------
export class Funken {
  constructor(szene, n, leicht) {
    const g = new THREE.BufferGeometry(), r = wuerfel(17), p = new Float32Array(n * 3), s = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { p[i * 3] = r(); p[i * 3 + 1] = r(); p[i * 3 + 2] = r(); s[i * 4] = r(); s[i * 4 + 1] = r(); s[i * 4 + 2] = r(); s[i * 4 + 3] = r(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('saat', new THREE.BufferAttribute(s, 4));
    this.u = { zeit: { value: 0 }, sog: { value: 0 }, dreh: { value: 0 }, knall: { value: -1 }, wucht: { value: 1 }, fall: { value: 1 }, gr: { value: 1 }, farbe: { value: new THREE.Color() }, hell: { value: new THREE.Color() }, ruhe: { value: lin('#6a7a70') }, an: { value: 0 }, brust: { value: new THREE.Vector3(0, 1.25, 0) } };
    const m = new THREE.ShaderMaterial({ ...VORMULT, uniforms: this.u,
      vertexShader: `attribute vec4 saat; uniform float zeit, sog, dreh, knall, wucht, fall, gr, an; uniform vec3 farbe, hell, ruhe, brust; varying vec4 vc;
        void main() { vec3 q = position; float a = q.x * 6.2832, ph = fract(q.y + zeit * (.018 + saat.x * .03)), r = .5 + 2.3 * sqrt(q.z); vec3 p; float k = sin(ph * 3.1416) * (.35 + .65 * saat.y); vec3 c = ruhe * .55;
          p = vec3(cos(a + zeit * .05 + dreh * (1.4 - r * .3)) * r, ph * 3., sin(a + zeit * .05 + dreh * (1.4 - r * .3)) * r); p.x += sin(zeit * .5 + saat.z * 20.) * .12;
          float s = clamp(sog * 1.7 - saat.w * .7, 0., 1.); float lauf = fract(saat.z + zeit * (.55 + saat.x * .7)); vec3 z = mix(p, brust, lauf * lauf); p = mix(p, z, smoothstep(0., .3, s)); c = mix(c, mix(farbe, hell, lauf) * (1.2 + 3. * lauf), max(s, an * .55)); k = mix(k, sin(lauf * 3.1416), s);
          float g = 1.; if (knall >= 0.) { float t = max(knall - saat.w * .12, 0.), v = (1.6 + 5.2 * saat.x) * wucht; vec3 d = normalize(vec3(cos(a) * (1. - q.y * .5), q.y * 1.5 - .25, sin(a) * (1. - q.y * .5))); vec3 f = brust + d * v * (1. - exp(-t * 2.4)) / 2.4 * 1.6 + vec3(sin(zeit * 3. + saat.z * 9.) * .1 * t, -fall * t * t * .9 * (.4 + saat.y), 0.); float le = smoothstep(1.4 + 1.8 * saat.y, .3, t);
            float m = smoothstep(3.4, 2.4, knall); p = mix(p, f, m * step(.001, knall)); p.y = max(p.y, .012); c = mix(c, mix(farbe, hell, le) * (1. + 6. * le), m); k = mix(k, le, m); g = mix(1., 1.35, m); }
          vc = vec4(c, k); vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = gr * g * (.55 + saat.x * .9) / -mv.z; }`,
      fragmentShader: 'varying vec4 vc; void main() { float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .1, r) * vc.a; if (a < .01) discard; gl_FragColor = vec4(vc.rgb * a, a * .35); }' });
    this.netz = new THREE.Points(g, m); this.netz.frustumCulled = false; this.netz.renderOrder = 16; szene.add(this.netz);
  }
  farbe(licht, hell) { this.u.farbe.value.copy(lin(licht)); this.u.hell.value.copy(lin(hell)); }
}

// ---------- Irrlicht: heller Kern, weicher Hof, kurze Fahne ----------
export class Irrlicht {
  constructor(szene) {
    this.u = { farbe: { value: new THREE.Color() }, hell: { value: new THREE.Color() }, kraft: { value: 1 }, zeit: { value: 0 } };
    this.ort = new THREE.Vector3(1, 1.5, 0.6); this.spur = Array.from({ length: 14 }, () => this.ort.clone());
    const g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(15 * 3), 3); g.setAttribute('position', this.p); g.setAttribute('nr', new THREE.BufferAttribute(Float32Array.from({ length: 15 }, (_, i) => i / 14), 1));
    const m = new THREE.ShaderMaterial({ ...VORMULT, uniforms: { ...this.u, gr: this.gr = { value: 1 } }, vertexShader: 'attribute float nr; uniform float gr; varying float v; void main() { v = nr; vec4 m = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = gr * mix(1., .28, nr) / -m.z; }',
      fragmentShader: `uniform vec3 farbe, hell; uniform float kraft, zeit; varying float v; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float hof = pow(1. - r, 3.) * .55, kern = v < .01 ? smoothstep(.11, .05, r) * 7. + pow(1. - r, 9.) * 3. : 0.; vec3 c = farbe * hof * (1. - v) * (1. - v) + hell * kern; gl_FragColor = vec4(c * kraft * (.92 + .08 * sin(zeit * 9.)), 0.); }` });
    this.netz = new THREE.Points(g, m); this.netz.frustumCulled = false; this.netz.renderOrder = 15; szene.add(this.netz);
    this.licht = new THREE.PointLight(0xffffff, 0, 5, 1.8); szene.add(this.licht);
  }
  bild(ort, zeit, kraft) {
    this.ort.copy(ort); this.spur.pop(); this.spur.unshift(ort.clone()); this.p.setXYZ(0, ort.x, ort.y, ort.z); this.spur.forEach((o, i) => this.p.setXYZ(i + 1, o.x, o.y, o.z)); this.p.needsUpdate = true;
    this.u.zeit.value = zeit; this.u.kraft.value = kraft; this.licht.position.copy(ort); this.licht.color.copy(this.u.farbe.value); this.licht.intensity = 2.2 * kraft; this.netz.visible = kraft > 0.01;
  }
}

// ---------- Nachbearbeitung: Leuchten in fünf Stufen, Stoß (Verzerrung vom Helden weg), Tonwert wie im Menü ----------
const VOLL = 'varying vec2 vp; void main() { vp = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
export class Nachbild {
  constructor(r, leicht) {
    this.r = r; const typ = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.bild = new THREE.WebGLRenderTarget(4, 4, { type: typ, samples: leicht ? 2 : 4, depthBuffer: true, generateMipmaps: false });
    this.stufen = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, { type: typ, depthBuffer: false, generateMipmaps: false }));
    this.szene = new THREE.Scene(); this.kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.netz = new THREE.Mesh(g); this.netz.frustumCulled = false; this.szene.add(this.netz);
    const mat = (uniforms, fragmentShader, blend) => new THREE.ShaderMaterial({ uniforms, vertexShader: VOLL, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...(blend ? { blending: THREE.AdditiveBlending, transparent: true } : {}) });
    this.ab = mat({ t: { value: null }, px: { value: new THREE.Vector2() }, erst: { value: 0 } }, `uniform sampler2D t; uniform vec2 px; uniform float erst; varying vec2 vp;
      vec3 h(vec2 o) { vec3 c = texture2D(t, vp + o * px).rgb; c = clamp(c, 0., 16.); if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.); return erst > .5 ? c * smoothstep(.55, 1.6, max(c.r, max(c.g, c.b))) : c; }
      void main() { gl_FragColor = vec4(h(vec2(0.)) * .25 + (h(vec2(1., 1.)) + h(vec2(-1., 1.)) + h(vec2(1., -1.)) + h(vec2(-1.))) * .125 + (h(vec2(2., 0.)) + h(vec2(-2., 0.)) + h(vec2(0., 2.)) + h(vec2(0., -2.))) * .0625, 1.); }`);
    this.auf = mat({ t: { value: null }, px: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 px; varying vec2 vp; vec3 h(vec2 o) { return texture2D(t, vp + o * px).rgb; }
      void main() { gl_FragColor = vec4((h(vec2(0.)) * 4. + (h(vec2(1., 0.)) + h(vec2(-1., 0.)) + h(vec2(0., 1.)) + h(vec2(0., -1.))) * 2. + h(vec2(1.)) + h(vec2(-1.)) + h(vec2(1., -1.)) + h(vec2(-1., 1.))) / 16., 1.); }`, true);
    this.u = { t: { value: this.bild.texture }, l: { value: this.stufen[0].texture }, leuchten: { value: 0.34 }, hell: { value: 1 }, ring: { value: -1 }, stoss: { value: 0 }, zug: { value: 0 }, mitte: { value: new THREE.Vector2(0.5, 0.5) }, seite: { value: 1.6 }, blitz: { value: new THREE.Color(0, 0, 0) }, dunkel: { value: 0 }, rand: { value: 0.55 }, zeit: { value: 0 } };
    this.ende = mat(this.u, `uniform sampler2D t, l; uniform float leuchten, hell, ring, stoss, zug, seite, dunkel, rand, zeit; uniform vec2 mitte; uniform vec3 blitz; varying vec2 vp;
      vec3 neutral(vec3 c) { float x = min(c.r, min(c.g, c.b)), o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24, n = 1. - d * d / (p + d - .76); c *= n / p; float g = 1. - 1. / (.15 * (p - n) + 1.); return mix(c, vec3(n), g); }
      void main() { vec2 q = vp, d = (vp - mitte) * vec2(seite, 1.); float r = length(d) + 1e-4; vec2 e = d / r / vec2(seite, 1.);
        if (ring > 0.) q -= e * stoss * .06 * exp(-pow((r - ring) * 9., 2.)); q -= (vp - mitte) * zug * .05 * smoothstep(.05, .7, r);
        vec3 c; if (stoss + abs(zug) > .02) { float s = (stoss * .010 + abs(zug) * .006) * smoothstep(.1, .8, r); c = vec3(texture2D(t, q + e * s).r, texture2D(t, q).g, texture2D(t, q - e * s).b); for (int i = 1; i < 5; i++) c += texture2D(t, q - (vp - mitte) * float(i) * .014 * (stoss + abs(zug))).rgb; c /= 5.; } else c = texture2D(t, q).rgb;
        c = min(c, vec3(30.)); if (!(c.r + c.g + c.b >= 0.)) c = vec3(1.); c += texture2D(l, q).rgb * leuchten; c = c * hell * (1. - dunkel) + blitz * (.25 + 1.3 * exp(-r * r * 5.)); c *= 1. - rand * smoothstep(.35, 1.15, length((vp - .5) * vec2(min(seite, 1.4), 1.25)));
        c = neutral(max(c, 0.)); c = mix(1.055 * pow(c, vec3(1. / 2.4)) - .055, c * 12.92, step(c, vec3(.0031308))); float k = fract(sin(dot(vp * 913. + zeit, vec2(12.9898, 78.233))) * 43758.5453); gl_FragColor = vec4(c + (k - .5) * .012, 1.); }`);
  }
  groesse(b, h) { this.bild.setSize(b, h); this.stufen.forEach((s, i) => s.setSize(Math.max(2, b >> i + 1), Math.max(2, h >> i + 1))); this.u.seite.value = b / h; }
  pass(m, ziel) { this.netz.material = m; this.r.setRenderTarget(ziel); this.r.render(this.szene, this.kam); }
  zeichnen(szene, kam) {
    const { r, stufen, ab, auf } = this, alt = r.autoClear; r.setRenderTarget(this.bild); r.clear(); r.render(szene, kam); r.autoClear = false; let q = this.bild;
    stufen.forEach((s, i) => { ab.uniforms.t.value = q.texture; ab.uniforms.px.value.set(1 / q.width, 1 / q.height); ab.uniforms.erst.value = i ? 0 : 1; this.pass(ab, s); q = s; });
    for (let i = stufen.length - 1; i > 0; i--) { auf.uniforms.t.value = stufen[i].texture; auf.uniforms.px.value.set(1 / stufen[i].width, 1 / stufen[i].height); this.pass(auf, stufen[i - 1]); }
    this.pass(this.ende, null); r.autoClear = alt;
  }
  weg() { this.bild.dispose(); for (const s of this.stufen) s.dispose(); for (const m of [this.ab, this.auf, this.ende]) m.dispose(); this.netz.geometry.dispose(); }
}
