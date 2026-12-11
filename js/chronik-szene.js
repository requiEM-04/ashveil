// Lore-Karte „Das Niemandsland“ (karte.html): Szenen der Chronik, übernommen aus der Scrollytelling-Vorschau (lore-scrolly, Stand 09.12.2026).
// Szene zu einem Ereignis: ein ruhiges Standbild aus Blender, in drei Tiefen-Ebenen zerlegt (hinten, mitte, vorn).
// Jede Ebene ist ein Gitter, das entlang der Sichtstrahlen auf die gerenderte Tiefe geschoben wird.
// Die Maus verschiebt die Kamera ein kleines Stück (Parallaxe) und dreht sie dabei auf einen Drehpunkt in der Szene.
// Lebendig bleiben nur Licht und Luft: Glut pulsiert, Fackeln flackern, Dunst zieht, Funken steigen.
import * as T from '../vendor/drei.js';

const RAUSCH = `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float rausch(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a * rausch(p); p *= 2.03; a *= .5; } return s; }`;

function laden(url, art) {
  return new Promise((ok, fehler) => new T.TextureLoader().load(url, t => {
    t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    if (art === 'tiefe') { t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; }
    if (art === 'maske') { t.generateMipmaps = false; t.minFilter = T.LinearFilter; }
    ok(t);
  }, undefined, fehler));
}

// q: Anhang gegen alte Stände im Browser-Speicher (z. B. '?v=chronik1')
export async function szeneLaden(renderer, pfad, q = '') {
  const info = await fetch(`${pfad}/info.json${q}`).then(r => { if (!r.ok) throw new Error(`${pfad}: ${r.status}`); return r.json(); });
  const [maske, ...ebenenTex] = await Promise.all([
    laden(`${pfad}/${info.maske}${q}`, 'maske'),
    ...info.ebenen.flatMap(e => [laden(`${pfad}/${e.farbe}${q}`, 'farbe'), laden(`${pfad}/${e.tiefe}${q}`, 'tiefe')]),
  ]);
  const AUSDEHNUNG = 0.08; // Gitter reicht 8 % über den Bildrand, dort werden die Randpixel gestreckt
  const tan = new T.Vector2(info.tanH, info.tanV);
  const zeit = { value: 0 }, puls = { value: 0 };

  const ebenen = info.ebenen.map((e, i) => {
    const [sx, sy] = e.gitter;
    const geo = new T.PlaneGeometry(1, 1, sx, sy);
    const mat = new T.ShaderMaterial({
      uniforms: {
        uFarbe: { value: ebenenTex[i * 2] }, uTiefe: { value: ebenenTex[i * 2 + 1] }, uMaske: { value: maske },
        uKanal: { value: e.kanal }, uTan: { value: tan }, uNah: { value: info.nah }, uFern: { value: info.fern },
        uAus: { value: AUSDEHNUNG }, uZeit: zeit, uPuls: puls, uDunst: { value: e.dunst ?? 0.06 },
      },
      vertexShader: `
        uniform sampler2D uTiefe; uniform vec2 uTan; uniform float uNah, uFern, uAus;
        varying vec2 vUv; varying float vD;
        void main(){
          vec2 r = mix(vec2(-uAus), vec2(1. + uAus), uv);
          vUv = clamp(r, 0., 1.);
          vec3 t = texture2D(uTiefe, vUv).rgb;
          float v = (floor(t.r * 255. + .5) * 256. + floor(t.g * 255. + .5)) / 65535.;
          float d = uNah / max(v, uNah / uFern);
          vD = d;
          vec3 p = normalize(vec3((r.x * 2. - 1.) * uTan.x, (r.y * 2. - 1.) * uTan.y, -1.)) * d;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D uFarbe, uMaske; uniform int uKanal; uniform float uZeit, uPuls, uDunst;
        varying vec2 vUv; varying float vD;
        ${RAUSCH}
        void main(){
          float a = 1.;
          if (uKanal == 1) a = texture2D(uMaske, vUv).r; else if (uKanal == 2) a = texture2D(uMaske, vUv).g;
          if (a < .02) discard;
          vec3 c = texture2D(uFarbe, vUv).rgb;
          float hell = max(c.r, max(c.g, c.b));
          // Glut (Karmesin): Rot deutlich über Grün und Blau, pulsiert langsam
          float glut = smoothstep(.12, .35, c.r - max(c.g, c.b) * 1.6) * smoothstep(.06, .2, c.r);
          // Fackeln/Feuer (Orange): Rot > Grün > Blau, hell; flackern je Ort etwas anders
          float feuer = smoothstep(.25, .55, hell) * smoothstep(.12, .3, c.r - c.b) * step(c.b * 1.3, c.g) * (1. - glut);
          float fl = rausch(vec2(vUv.x * 40., uZeit * 7.)) * .6 + rausch(vec2(vUv.y * 33. + 5., uZeit * 13.)) * .4;
          c *= 1. + glut * (uPuls * .35) + feuer * (fl - .5) * .5;
          // Dunst zieht langsam durch, mit der Tiefe dichter
          float n = fbm(vUv * vec2(3.2, 5.) + vec2(uZeit * .012, uZeit * .004)) * .7 + fbm(vUv * vec2(7., 11.) - vec2(uZeit * .02, 0.)) * .3;
          float tief = smoothstep(8., 140., vD);
          c = mix(c, vec3(.36, .42, .42), smoothstep(.45, .8, n) * uDunst * (.35 + .65 * tief));
          gl_FragColor = vec4(c, a);
        }`,
      transparent: e.kanal > 0, depthTest: true, depthWrite: true,
    });
    const m = new T.Mesh(geo, mat); m.frustumCulled = false;
    const s = new T.Scene(); s.add(m);
    return { s, name: e.name };
  });

  // Funken aus der Glut (Positionen im Kamera-Raum der Szene, aus Blender)
  const funkenSzene = new T.Scene();
  const quellen = info.glut || [];
  if (quellen.length) {
    const ANZ = 160; const pos = new Float32Array(ANZ * 3), ph = new Float32Array(ANZ);
    for (let i = 0; i < ANZ; i++) {
      const q = quellen[i % quellen.length];
      pos[i * 3] = q[0] + (Math.random() - .5) * 2.2; pos[i * 3 + 1] = q[1] + Math.random() * .6; pos[i * 3 + 2] = q[2] + (Math.random() - .5) * 1.6; ph[i] = Math.random() * 10;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('ph', new T.BufferAttribute(ph, 1));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending,
      uniforms: { uZeit: zeit, uPix: { value: 1 } },
      vertexShader: `uniform float uZeit; uniform float uPix; attribute float ph; varying float vA;
        void main(){
          float t = fract(uZeit * .085 + ph * .1);
          vec3 p = position; p.y += t * 7.5; p.x += sin(uZeit * .9 + ph * 3.) * .5 * t + t * 1.2; p.z += cos(uZeit * .7 + ph) * .3 * t;
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
          gl_PointSize = uPix * (1.2 + fract(ph * 3.7) * 1.6) * 12. / -mv.z;
          vA = smoothstep(0., .08, t) * (1. - smoothstep(.45, 1., t)) * (.5 + .5 * sin(uZeit * 6. + ph * 9.));
        }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * vA; gl_FragColor = vec4(vec3(1., .42, .2) * a, a); }`,
    });
    funkenSzene.add(new T.Points(g, m)); funkenSzene.userData.mat = m;
  }

  // Asche fällt vor der Kamera (nah, wenige Flocken)
  {
    const ANZ = 90; const pos = new Float32Array(ANZ * 3), ph = new Float32Array(ANZ);
    for (let i = 0; i < ANZ; i++) { const d = 4 + Math.random() * 26; pos[i * 3] = (Math.random() - .5) * d * 1.3; pos[i * 3 + 1] = (Math.random() - .5) * d * .6; pos[i * 3 + 2] = -d; ph[i] = Math.random() * 10; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('ph', new T.BufferAttribute(ph, 1));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: true,
      uniforms: { uZeit: zeit, uPix: { value: 1 } },
      vertexShader: `uniform float uZeit; uniform float uPix; attribute float ph; varying float vA;
        void main(){
          vec3 p = position; float h = -p.z * .3;
          p.y = mod(p.y - uZeit * .25 - ph + h, 2. * h) - h; p.x += sin(uZeit * .3 + ph) * .4;
          vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
          gl_PointSize = uPix * (1. + fract(ph * 5.1) * 1.5) * 9. / -mv.z; vA = .35 + .3 * fract(ph * 7.3);
        }`,
      fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .1, d) * vA; gl_FragColor = vec4(vec3(.8, .78, .72), a * .8); }`,
    });
    funkenSzene.add(new T.Points(g, m)); funkenSzene.userData.asche = m;
  }

  // Kamera: Ursprung = Blender-Kamera; Blick entlang -Z
  const kam = new T.PerspectiveCamera(30, 16 / 9, 0.3, info.fern * 1.2);
  const drehpunkt = new T.Vector3(0, 0, -info.drehpunkt);
  const ziel = new T.Vector3();
  const versatz = new T.Vector2(); // geglättet

  // Zusammensetzen: Szene in ein eigenes Bild, dann mit Nebel-Auflösung über die Karte
  const rt = new T.WebGLRenderTarget(4, 4, { depthBuffer: true, samples: 2 });
  const quadMat = new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uBild: { value: rt.texture }, uOpaz: { value: 0 }, uZeit: zeit, uSeite: { value: 1.7 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `uniform sampler2D uBild; uniform float uOpaz, uZeit, uSeite; varying vec2 vUv; ${RAUSCH}
      void main(){
        vec3 c = texture2D(uBild, vUv).rgb;
        vec2 q = vUv * vec2(uSeite, 1.) * 2.6;
        float n = fbm(q + vec2(uZeit * .03, uZeit * .01)) * .75 + rausch(q * 4.) * .25;
        float s = uOpaz * 1.5 - .25;
        float a = smoothstep(n - .2, n + .2, s);
        float saum = smoothstep(0., .45, a) * (1. - smoothstep(.45, 1., a));
        c = mix(c, vec3(.40, .48, .47), saum * .6);
        vec2 v = vUv - .5; c *= 1. - smoothstep(.35, .85, length(v * vec2(1., .85))) * .55;
        gl_FragColor = vec4(c, a);
      }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), quadMat); quad.frustumCulled = false;
  const quadSzene = new T.Scene(); quadSzene.add(quad);
  const quadKam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const groesse = new T.Vector2();
  function anpassen() {
    renderer.getDrawingBufferSize(groesse);
    if (rt.width !== groesse.x || rt.height !== groesse.y) rt.setSize(groesse.x, groesse.y);
    const asp = groesse.x / groesse.y;
    // Bild bedeckt den Schirm (Zuschnitt), mit Rand für die Bewegung
    const rand = info.rand ?? 0.93;   // Szenen mit sehr nahem Vordergrund schneiden etwas mehr zu
    let tv = info.tanV * rand; if (tv * asp > info.tanH * rand) tv = info.tanH * rand / asp;
    kam.aspect = asp; kam.fov = 2 * Math.atan(tv) * 180 / Math.PI; kam.updateProjectionMatrix();
    quadMat.uniforms.uSeite.value = asp;
    const pix = groesse.y / 900;
    if (funkenSzene.userData.mat) funkenSzene.userData.mat.uniforms.uPix.value = pix;
    funkenSzene.userData.asche.uniforms.uPix.value = pix;
  }

  let zeitAlt = 0;
  function zeichne(opaz, dt, maus, zeitS) {
    anpassen();
    zeit.value = zeitS; puls.value = Math.sin(zeitS * 1.1) * .6 + Math.sin(zeitS * 2.7 + 1.) * .4;
    // Maus: kleine Verschiebung der Kamera, Blick bleibt auf dem Drehpunkt; beim Eintauchen leichter Zug nach vorn
    const k = Math.min(1, dt * 1.6);
    versatz.x += (maus.x - versatz.x) * k; versatz.y += (maus.y - versatz.y) * k;
    const atmen = Math.sin(zeitS * .21) * .12;
    kam.position.set(versatz.x * info.weg[0] + atmen, -versatz.y * info.weg[1] + Math.sin(zeitS * .17) * .04, (1 - opaz) * 0.8);
    ziel.copy(drehpunkt); kam.lookAt(ziel);

    const ac = renderer.autoClear;
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(true, true, true);
    renderer.autoClear = false;
    for (let i = 0; i < ebenen.length; i++) { if (i) renderer.clearDepth(); renderer.render(ebenen[i].s, kam); }
    renderer.render(funkenSzene, kam);
    renderer.setRenderTarget(null); renderer.setClearColor(0x000000, 0);
    quadMat.uniforms.uOpaz.value = opaz;
    renderer.render(quadSzene, quadKam);
    renderer.autoClear = ac;
    zeitAlt = zeitS;
  }

  return { info, zeichne, groesse: anpassen };
}
