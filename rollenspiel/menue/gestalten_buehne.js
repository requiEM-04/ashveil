// Gestalten auf der Heldenbühne: dieselben Ideen je Element wie im Kampf (js/kampf/gestalten.js, ideen.js), hier in GLSL für die klassische
// three-Fassung des Menüs. Rabe und Scherbe kommen aus js/kampf/gestalt_formen.js, Wal, Herz, Pilze und Kathedrale aus texturen/effekte/gestalten.bin.
//   Schwarzes Feuer: Raben, einer öffnet die Schwingen hinter dem Helden · Dunkle Blitze: der Blitz erstarrt zu Glas und zerspringt
//   Pesthauch: Aasblume schließt sich um den Helden und bricht auf, Pilze · Schwarzwasser: Kugeln fallen nach oben, ein Wal springt
//   Grabeserde: Kathedrale wächst hinter ihm und versinkt · Blut: Herz am Faden vor dem Mond, das Blut fliegt zum Helden
// Alles hängt an Zeit und festem Zufall: gleiche Zeit, gleiches Bild. Jede Art ist ein einziger Aufruf, nichts entsteht erst beim Zeigen.
import * as THREE from '../../vendor/drei.js?v=2.13.1';
import { RAUSCH, wuerfel, zickzack } from './buehnenbild.js?v=n0.130';
import { rabenEcken, scherbenEcken } from '../js/kampf/gestalt_formen.js?v=n0.130';

const FORMEN = { gotik: [2985, 6759, 4338, 13572, 1320], wal: [6894], herz: [7482], pilz: [1860, 2064, 1860] };   // Reihenfolge und Eckenzahlen wie in js/kampf/erde.js
const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a)); return t * t * (3 - 2 * t); }, misch = (a, b, t) => a + (b - a) * t;
const ueber = x => { const u = klemm(x) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };   // wächst, schießt etwas hinaus, setzt sich
const VORMULT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

// ---------- Stoffe ----------
// Je Körper: ort (xyz, Saat), dreh (Quaternion), mass (Größe je Achse, Leuchten), dat (vier freie Werte)
const ECKE = `attribute vec4 ort, dreh, mass, dat; uniform float zeit; varying vec3 vn, vw, vp, vo, vm; varying vec4 vd; varying vec2 vk;
vec3 drehen(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void stellen(vec3 form, vec3 nor) { vo = form * mass.xyz; vw = drehen(dreh, vo) + ort.xyz; vm = nor; vn = drehen(dreh, nor / max(mass.xyz, vec3(1e-4))); vp = position; vd = dat; vk = vec2(ort.w, mass.w); gl_Position = projectionMatrix * viewMatrix * vec4(vw, 1.); }`;
const PUNKT = `uniform float zeit; uniform vec3 hauptDir, hauptF, grund, elF, pal1, pal2, pal3; varying vec3 vn, vw, vp, vo, vm; varying vec4 vd; varying vec2 vk; ${RAUSCH}
vec3 licht(vec3 n) { vec3 z = vec3(0., .9, .3) - vw; return grund * (.65 + .35 * n.y) + hauptF * max(dot(n, hauptDir), 0.) + elF * max(dot(n, normalize(z)) * .7 + .3, 0.) / (.6 + dot(z, z)); }
vec3 blick() { return normalize(cameraPosition - vw); }
float glanz(vec3 n, vec3 v, float h) { return pow(max(dot(normalize(hauptDir + v), n), 0.), h); }
// nasser Körper: dunkle Tiefe, heller Rand, Glanzlicht und die helle Sichel gegenüber dem Licht, wie in einem Tropfen
vec3 nass(vec3 n, vec3 v, vec3 tief, vec3 rand, float klar, float blank) { float f = pow(1. - max(dot(n, v), 0.), 2.6); vec3 r = reflect(-v, n);
  return tief * (licht(n) * 1.6 + .25) + rand * (f * .55 + .5 * klar * pow(max(dot(n, normalize(-hauptDir + v * .9)), 0.), 5.)) * (grund * 6. + .12 + hauptF * .22) + (vec3(.9, .97, 1.) * (glanz(n, v, 90.) * 2.6 + glanz(n, v, 18.) * .16) * blank + rand * smoothstep(.35, .95, r.y) * .22) * (hauptF * .5 + grund); }
#define BODEN if (vw.y < .004) discard;
`;
const STOFF = {
  // dat: verbrannt 0..1 (0,12 = nur die Spitzen glühen), Flügelschlag, Nachlauf der Spitze, angelegt 0..1
  rabe: { doppelt: 1, ecke: `attribute vec3 fed; attribute vec2 fl; varying vec3 vf;
    void main() { float a = fl.y, w = dat.y + dat.z * a * a, zur = dat.w * (a * .5 + .75), x0 = position.x - fl.x * .06, z0 = position.z - .14, c = cos(zur), s = sin(zur) * fl.x, xf = x0 * c + z0 * s, zf = z0 * c - x0 * s; vf = fed;
      bool an = abs(fl.x) > .5; stellen(an ? vec3(xf * cos(w) + fl.x * .06, position.y + abs(xf) * sin(w), zf + .14) : position, an ? normalize(vec3(-fl.x * sin(w), cos(w), 0.) + normal * .35) : normal); }`,
    punkt: `varying vec3 vf; void main() { BODEN float fe = step(.5, vf.y); vec3 q = mix(vp * 9. + vk.x, vec3(vf.x * 3.4 - zeit * 2.2, vf.y * .93 + vf.z * .5, vk.x), fe); float n = rausch(q), g = rausch(q * 2.3 + 4.), ab = 1.12 - vd.x * 1.3 + (n - .5) * mix(1., .42, fe) - vf.x; if (ab < 0.) discard;
      vec3 N = normalize(vn), v = blick(); if (!gl_FrontFacing) N = -N; float gl = (exp(-ab * 8.) + smoothstep(.6, .82, g * .6 + n * .4) * smoothstep(.02, .4, vf.x) * .5) * vk.y;
      vec3 f = mix(mix(pal1, pal2, smoothstep(.05, .30, gl)), pal3, smoothstep(.28, .95, gl)) * gl * 2.3; gl_FragColor = vec4(vec3(.014, .013, .015) * licht(N) * (1. - .5 * fe * smoothstep(.16, 0., abs(vf.z))) + vec3(.10, .11, .14) * (glanz(N, v, 16.) * .5 + pow(1. - abs(dot(N, v)), 4.) * .25) * (hauptF + grund) + pal1 * .06 + f, 1.); }` },
  // Leuchten: Strom im Kern. dat: Lage in der Kette, Riss kurz vor dem Zerspringen, dunkel (erkaltet)
  glas: { ecke: 'void main() { stellen(position, normal); }',
    punkt: `void main() { BODEN vec3 N = normalize(vn), v = blick(), r = reflect(-v, N); float ndv = clamp(dot(N, v), 0., 1.); vec3 q = vp * vec3(2.6, 5., 2.6) + vk.x * 3.1; float n = rausch(q), n2 = rausch(q * 2.1 + 3.), p = pow(sin(vd.x * .9 - zeit * 26.) * .5 + .5, 3.), strom = vk.y * (p * .55 + .75);
      float ader = smoothstep(.09, 0., abs(n - .5)) * .6 + smoothstep(.07, 0., abs(n2 - .52)) * (vd.y * 1.6 + .25), kern = pow(ndv, 1.7) * smoothstep(.62, .1, abs(vp.y)) * .85 + ader * .7, st = kern * strom;
      vec3 f = mix(vec3(.27, .075, .95), vec3(.88, .8, 1.2), smoothstep(.5, 1.7, st)); float sp = glanz(N, v, 40.) * 1.6 + smoothstep(-.1, .9, r.y) * .20 + pow(1. - ndv, 3.) * .5;
      gl_FragColor = vec4((vec3(.016, .010, .040) + vec3(.42, .36, .80) * sp * (hauptF * .35 + grund * 2. + elF * .10)) * (1. - vd.z * .5) + f * st / (st * .28 + .85) * 1.5, 1.); }` },
  // Blütenblatt, Fuß bei 0, wächst nach +Y und öffnet sich nach +Z. dat: offen (0 Knospe, 1 weit offen), Fäulnis, Glut im Schlund, Lage im Kranz
  blatt: { doppelt: 1, ecke: `void main() { float u = uv.x * 2. - 1., v = uv.y, o = dat.x, w0 = mix(.12, .62, o), k = mix(-.55, 1.55, o); if (abs(k) < .03) k = .03; float we = w0 + k * v, br = pow(max(sin(pow(v * .97 + .03, .72) * 3.1416), 0.), .7) * .32 + (1. - v) * .05;
      float welle = sin(v * 17. + ort.w * 5.) * u * u * .035 * max(o, 0.) + sin(zeit * 3.1 + v * 4. + dat.w) * .012 * v; vec3 n0 = vec3(0., sin(we), -cos(we)); float mulde = u * u * br * mix(.75, .32, max(o, 0.));
      stellen(vec3(u * br, (sin(we) - sin(w0)) / k, (cos(w0) - cos(we)) / k) + n0 * (mulde + welle), normalize(n0 - vec3(u * 1.3, 0., 0.))); vp = vec3(u, v, ort.w); }`,
    punkt: `void main() { BODEN float u = vp.x, v = vp.y, zahn = abs(fract(v * 15.) - .5) * 2.; if (abs(u) > .8 + zahn * zahn * .2) discard; float n = rausch(vec3(u * 2., v * 4., vp.z)), n2 = rausch(vec3(u * 7., v * 12., vp.z + 4.)), fa = vd.y; if (n * .7 + n2 * .3 < fa * .95 - .08) discard;
      vec3 N = normalize(vn), V = blick(); bool innen = dot(N, V) > 0.; if (!innen) N = -N; vec3 L = licht(N); float ad = abs(sin(u * 9. / (v * .8 + .35) + (n - .5) * 5.)), ader = smoothstep(.35, .02, ad) * smoothstep(1., .25, v), schl = smoothstep(.55, 0., v), spitze = smoothstep(.72, .86, abs(u));
      vec3 fl = mix(vec3(.115, .012, .036), vec3(.24, .12, .075), smoothstep(.58, .70, n2) * .6) * (n * 1.1 + .25), au = mix(vec3(.028, .03, .018), vec3(.09, .02, .05), n) * (n2 + .5), gr = vec3(.42, .85, .06);
      float gl = (innen ? ader * .55 + schl * schl * 1.5 : ader * .30 + schl * .2) * vd.z * vk.y; gl_FragColor = vec4((innen ? fl : au) * mix(1., .35, fa) * L + vec3(.34, .29, .19) * spitze * spitze * L * .45 + glanz(N, V, 30.) * .18 * hauptF + gr * gl + gr * exp((n * .7 + n2 * .3 - fa * .95) * -22.) * smoothstep(.02, .1, fa) * .5, 1.); }` },
  // dat: verfault 0..1, Blähen des Hutes 0..1
  pilz: { ecke: `attribute vec2 rand; varying vec2 vr; void main() { float hut = smoothstep(.5, .8, position.y); vr = rand; stellen(position + vec3(position.x, .1, position.z) * hut * dat.y * .45, normal); }`,
    punkt: `varying vec2 vr; void main() { BODEN float n = rausch(vp * 4. + vk.x), n2 = rausch(vp * 13. + vk.x), fa = vd.x; if (n * .7 + n2 * .3 < fa - .08) discard; vec3 N = normalize(vn), v = blick(), L = licht(N); float unten = smoothstep(.1, -.35, N.y) * smoothstep(.42, .6, vp.y), oben = smoothstep(.2, .6, N.y) * smoothstep(.35, .6, vp.y), warze = smoothstep(.62, .70, n2) * oben;
      vec3 c = mix(mix(mix(vec3(.16, .15, .1), vec3(.06, .055, .03), n2), mix(vec3(.085, .017, .05), vec3(.035, .04, .017), n), smoothstep(.45, .62, vp.y)), vec3(.4, .38, .22), warze), gr = vec3(.4, .86, .07); float lam = smoothstep(-.5, .75, sin(atan(vp.z, vp.x) * 34. + n * 5.)) * .85 + .15;
      float gl = (unten * lam * (smoothstep(.62, .12, length(vp.xz)) * .85 + .2) * 1.5 + smoothstep(.45, .2, vp.y) * .10 + warze * .25 + vd.y * oben * smoothstep(.42, .62, n2) * .75) * vk.y; gl_FragColor = vec4(c * L * (vr.x * .7 + .3) + glanz(N, v, 24.) * .12 * hauptF + gr * gl + gr * exp((n * .7 + n2 * .3 - fa) * -30.) * smoothstep(.02, .1, fa) * .4, 1.); }` },
  // dat: zusammengezogen 0..1, prall 0..1, geplatzt 0..1
  herz: { doppelt: 1, ecke: `attribute vec2 rand; varying vec2 vr; void main() { vec3 P = position; if (P.y > .30) { P.y = .30 + (P.y - .30) * .42; P.xz *= .86; } float zug = dat.x, un = smoothstep(.35, -.35, P.y), w = zug * un * .4, c = cos(w), s = sin(w), en = 1. - zug * un * .24 + zug * smoothstep(.05, .25, P.y) * smoothstep(.6, .3, P.y) * .13; vr = rand;
      stellen(vec3((P.x * c - P.z * s) * en, P.y * (1. - zug * un * .1), (P.x * s + P.z * c) * en) * (1. + dat.y * .1) + normal * dat.z * .3, normal); }`,
    punkt: `varying vec2 vr; void main() { float n = rausch(vp * 5. + 2.), n2 = rausch(vp * vec3(12., 26., 12.) + 5.), pl = vd.z; if (n * .75 + n2 * .25 < pl - .05) discard; vec3 N1 = normalize(vn), v = blick(); if (!gl_FrontFacing) N1 = -N1; vec3 N = normalize(N1 + (vec3(rausch(vp * 17.), rausch(vp * 17. + 7.), rausch(vp * 17. + 13.)) - .5) * .5);
      float ndv = clamp(dot(N1, v), 0., 1.), fett = smoothstep(.55, .72, n) * smoothstep(-.05, .2, vp.y); vec3 c = mix(mix(vec3(.085, .005, .009), vec3(.27, .017, .024), smoothstep(.35, .7, n2)), vec3(.3, .13, .08), fett * .12) * mix(1., .30, smoothstep(.28, .5, vp.y)), rot = vec3(1.1, .03, .03);
      float fu = smoothstep(.85, .25, vr.x), ader = smoothstep(.03, 0., abs(n - .5)), gl = (fu * fu * .55 + pow(1. - ndv, 3.) * .20 + ader * .75) * (vd.y * .55 + vd.x * 1.3 + .12) * mix(1.25, .5, smoothstep(.28, .5, vp.y)) * vk.y;
      gl_FragColor = vec4(c * (licht(N) + .10) * (vr.x * .65 + .35) + vec3(1., .50, .48) * mix(1., .25, smoothstep(.28, .5, vp.y)) * (glanz(N, v, 46.) * .8 + pow(max(dot(normalize(v + vec3(0., .6, 0.)), N), 0.), 24.) * .12) * (hauptF * .5 + grund) + rot * gl + rot * exp((n * .75 + n2 * .25 - pl) * -26.) * smoothstep(.01, .08, pl) * .6, 1.); }` },
  // Nase +Z. dat: Biegung (+ = Nase nach unten), Schwanzschlag, zerfällt zu Gischt 0..1, Licht aus der Tiefe
  wal: { ecke: `attribute vec2 rand; varying vec2 vr; void main() { vec3 P = position, m = normal; float k = dat.x + dat.y * smoothstep(.1, -1., P.z) * 1.4; if (abs(k) < .02) k = .02; float w = k * P.z, s = sin(w), c = cos(w); vr = rand;
      stellen(vec3(P.x, -(1. - c) / k + P.y * c, s / k + P.y * s), vec3(m.x, m.y * c - m.z * s, m.y * s + m.z * c)); }`,
    punkt: `varying vec2 vr; void main() { BODEN vec3 q = vec3(vp.xy * 5., vp.z * 3.5 - zeit * 1.1) + vk.x; float n = rausch(q), n2 = rausch(q * 2.7 + 5.), g = n * .6 + n2 * .4; if (g < vd.z * 1.1 - .08) discard;
      vec3 N = normalize(normalize(vn) + (vec3(rausch(q * 1.7 + 3.), rausch(q * 1.7 + 9.), rausch(q * 1.7 + 15.)) - .5) * .55), v = blick(); float bauch = smoothstep(-.02, -.12, vp.y) * smoothstep(-.1, .25, vp.z), fu = smoothstep(.95, .5, vr.x), rim = pow(1. - clamp(dot(normalize(vn), v), 0., 1.), 2.6);
      float gi = smoothstep(.68, .82, g + smoothstep(.55, 1., N.y) * .10 + vd.z * .5); vec3 c = nass(N, v, vec3(.0035, .0150, .0180), vec3(.03, .15, .15), .15, .22) + vec3(.10, .14, .15) * bauch * licht(N) * vr.x * (.6 + .4 * sin(vp.x * 90.)) + vec3(.05, .62, .66) * (rim * .34 + fu * bauch * .16 + .004 + .05 * smoothstep(.16, 0., abs(n - .52)) * n2) * vd.w;
      gl_FragColor = vec4(mix(c, vec3(.42, .56, .57) * (licht(N) + .05), gi * .6), 1.); }` },
  // Tropfen und Kugeln. dat: Beben, Streckung längs +Y, –, Blut 0/1
  kugel: { ecke: `void main() { vec3 p = position; float b = dat.x, s = ort.w * 3., y = p.y; p.xz *= 1. + b * sin(zeit * 7. + s + y * 2.) - dat.y * .35 * y; p.y *= 1. - b * sin(zeit * 7. + s) * 1.2; p.x += b * .6 * sin(zeit * 5. + s + y * 3.); stellen(p, normalize(normal + vec3(0., b * sin(zeit * 7. + s + y * 4.) * 1.5, 0.))); }`,
    punkt: `void main() { BODEN vec3 v = blick(), N = normalize(normalize(vn) + (vec3(rausch(vp * 2.2 + vk.x + zeit * .6), rausch(vp * 2.2 + vk.x + 7. - zeit * .5), rausch(vp * 2.2 + 13.)) - .5) * .45), t = mix(vec3(.010, .050, .056), vec3(.115, .0025, .006), vd.w), r = mix(vec3(.14, .66, .64), vec3(.80, .05, .05), vd.w); gl_FragColor = vec4(nass(N, v, t, r, mix(.75, .55, vd.w), mix(1., .45, vd.w)) + r * .05 * vk.y, 1.); }` },
  // Kathedrale. Leuchten: Glut in den Rissen
  stein: { ecke: 'attribute vec2 rand; varying vec2 vr; void main() { vr = rand; stellen(position, normal); }',
    punkt: `uniform sampler2D fels, kruste; varying vec2 vr; void main() { BODEN vec3 w = pow(abs(normalize(vm)), vec3(5.)); w /= w.x + w.y + w.z; vec3 p = vo * .62 + vk.x; vec4 f = texture2D(fels, p.zy) * w.x + texture2D(fels, p.xz) * w.y + texture2D(fels, p.xy) * w.z; vec2 kp = (w.z > w.x ? vo.xy : vo.zy) * .55 + vk.x; float kr = texture2D(kruste, kp).r;
      vec3 N = normalize(normalize(vn) + vec3(f.r - .5, f.g - .5, (f.g + f.r) * .5 - .5) * 1.5), v = blick(); vec3 c = mix(vec3(.050, .044, .037), vec3(.30, .265, .225), f.b * f.b * 1.15) * (1. - .75 * smoothstep(.35, .95, f.a)) * (vr.x * .6 + .4);
      float fu = (pow(kr, 1.7) * .9 + pow(f.a, 4.) * .35) * (smoothstep(.42, .74, rausch(vo * 2.1 + vk.x * 7.) * .75 + rausch(vo * 5.3) * .25) * 1.15 + .05), un = smoothstep(2.1, .2, vw.y) * .6 + .5; gl_FragColor = vec4(c * licht(N) * mix(.55, 1., smoothstep(-1.3, -.2, vw.z)) + vec3(.5) * glanz(N, v, 14.) * .04 * hauptF + mix(pal2, pal3, smoothstep(.45, 1., fu)) * fu * un * vk.y * 1.5, 1.); }` },
  // Glühendes Glas in der Ebene XY. dat: zersprungen 0..1, Art (0 Rosette, 1 Spitzbogen)
  fenster: { doppelt: 1, misch: 1, ecke: 'void main() { stellen(position, normal); vp = vec3(uv * 2. - 1., 0.); }',
    punkt: `void main() { BODEN vec2 q = vp.xy; bool bo = vd.y > .5; float r = length(q), Y = q.y * 2.17; vec2 A = bo ? vec2(q.x * 3.2 + Y * 2.1, q.x * 3.2 - Y * 2.1) : vec2(atan(q.y, q.x) / 6.28319 * (r < .34 ? 8. : 16.), r * 4.4), Z = floor(A), F = abs(A - Z - .5); float blei = smoothstep(.03, .13, .5 - max(F.x, F.y)), a = fract(sin(dot(Z, vec2(12.99, 78.23)) + vk.x) * 437.5), b = fract(sin(dot(Z, vec2(39.35, 11.14)) + vk.x * 2.) * 437.5), n = rausch(vec3(q * 5., vk.x)); if (n < vd.x) discard;
      float au = bo ? max(abs(q.x), length(vec2(abs(q.x) + .738, max(q.y - .277, 0.) * 2.173)) / 1.738) : r, da = smoothstep(1., .95, au); vec3 c = mix(mix(vec3(.16, .006, .008), vec3(.80, .20, .025), a * a * smoothstep(.2, .7, n)), vec3(.008, .055, .060), step(.90, b));
      gl_FragColor = vec4(c * (n * .9 + .5) * max(1.25 - r * .6, .25) * (1. + .08 * sin(zeit * 9. + vk.x * 3.) + .05 * sin(zeit * 23.)) * vk.y * (blei * .95 + .05), .92) * da; }` },
  // Mond hinter dem Helden, Scheibe in der Ebene XY. dat: wie weit offen 0..1
  mond: { misch: 1, ecke: 'void main() { stellen(position, normal); vp = vec3(uv * 2. - 1., 0.) * 1.7; }',
    punkt: `void main() { BODEN vec2 q = vp.xy; float r = length(q), s = sqrt(max(1. - r * r, 0.)); vec3 k = vec3(q, s); float n = rausch(k * 2.6 + 3.) * .55 + rausch(k * 6.) * .3 + rausch(k * 14.) * .15, da = smoothstep(1., .975, r), rand = pow(1. - s, 3.);
      vec3 c = mix(vec3(.10, .002, .004), vec3(.62, .020, .018), smoothstep(.30, .68, n)) * (.55 + .6 * s) + vec3(1., .10, .06) * rand * .55; float hof = pow(max(1.7 - r, 0.) / .7, 2.6) * (1. - da); gl_FragColor = vec4((c * da + vec3(.55, .012, .016) * hof * .42) * vk.y, da * .96) * vd.x; }` },
};
const FADEN = {   // Ader von ort nach mass (Ende). dat: Durchhang, Dicke, gewachsen 0..1, Schlagphase
  ecke: `attribute vec4 ort, dreh, mass, dat; uniform float zeit; varying vec3 vn, vw, vp, vo, vm; varying vec4 vd; varying vec2 vk;
    vec3 mitte(float t) { vec3 p = mix(ort.xyz, mass.xyz, t); float s = sin(t * 3.1416); p.y -= dat.x * s; p.x += sin(t * 7. + ort.w * 2. + zeit * 1.3) * .05 * s; p.z += cos(t * 6. + ort.w * 3.) * .06 * s; return p; }
    void main() { float t = position.y * dat.z, a = position.x * 6.2832; vec3 c = mitte(t), ta = normalize(mitte(t + .01) - c), u = normalize(cross(ta, vec3(.13, .2, .97))), v = cross(ta, u); float s = pow(max(sin(t * 5. - dat.w), 0.), 12.), r = dat.y * (1. - .45 * t) * (1. + s * .9) * step(.002, dat.z);
      vn = cos(a) * u + sin(a) * v; vm = vn; vw = c + vn * r; vo = vw; vp = vec3(position.x, t, s); vd = dat; vk = vec2(ort.w, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(vw, 1.); }`,
  punkt: `void main() { BODEN vec3 N = normalize(vn), v = blick(); gl_FragColor = vec4(nass(N, v, vec3(.045, .002, .004), vec3(.45, .02, .025), .2, .10) + vec3(1.3, .05, .03) * vp.z * .7, 1.); }`,
};

// ---------- Vorrat: alle Körper einer Art in einem Aufruf, je Bild neu gefüllt ----------
class Vorrat {
  constructor(szene, formen, stoff, n, u, ordnung = 0) {
    this.n = n; const m = this.stoff = new THREE.ShaderMaterial({ uniforms: u, vertexShader: stoff === FADEN ? stoff.ecke : ECKE + stoff.ecke, fragmentShader: PUNKT + stoff.punkt, side: stoff.doppelt ? THREE.DoubleSide : THREE.FrontSide, toneMapped: false, ...(stoff.misch ? VORMULT : {}) });
    this.netze = formen.map(f => {
      const g = new THREE.InstancedBufferGeometry(), A = {}; g.index = f.index; for (const k in f.attributes) g.setAttribute(k, f.attributes[k]);
      for (const k of ['ort', 'dreh', 'mass', 'dat']) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); }
      g.instanceCount = 0; const netz = new THREE.Mesh(g, m); netz.frustumCulled = false; netz.visible = false; netz.renderOrder = ordnung; szene.add(netz); return { netz, g, A, i: 0 };
    });
  }
  leer() { for (const N of this.netze) N.i = 0; }
  // p: Ort, q: Quaternion, g: Größe (Zahl oder je Achse), l: Leuchten, d: freie Werte
  dazu(p, q, g, l = 1, d = NULL, form = 0, saat = 0) {
    const N = this.netze[form], zahl = typeof g === 'number'; if (N.i >= this.n || zahl && g < 0.002) return; const i = N.i++;
    N.A.ort.setXYZW(i, p[0], p[1], p[2], saat); N.A.dreh.setXYZW(i, q[0], q[1], q[2], q[3]); N.A.mass.setXYZW(i, zahl ? g : g[0], zahl ? g : g[1], zahl ? g : g[2], l); N.A.dat.setXYZW(i, d[0], d[1], d[2], d[3]);
  }
  zeichnen() { for (const N of this.netze) { N.g.instanceCount = N.i; N.netz.visible = N.i > 0; if (N.i) for (const k in N.A) N.A[k].needsUpdate = true; } }
}
const NULL = [0, 0, 0, 0], RUHIG = [0, 0, 0, 1];
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);
const qe = (x, y, z) => _q.setFromEuler(_e.set(x, y, z, 'YXZ')).toArray();
const laengs = (x, y, z) => _q.setFromUnitVectors(OBEN, _y.set(x, y, z).normalize()).toArray();   // +Y in diese Richtung
const voraus = (x, y, z, roll = 0) => { _z.set(x, y, z).normalize(); _x.crossVectors(OBEN, _z).normalize(); _y.crossVectors(_z, _x); _m.makeBasis(_x, _y, _z); return _q.setFromRotationMatrix(_m).multiply(_q2.setFromAxisAngle(_z.set(0, 0, 1), roll)).toArray(); }, _q2 = new THREE.Quaternion();   // +Z voraus, Rücken oben

// ---------- Die Auftritte ----------
export class Gestalten {
  constructor(szene, blaetter) {
    const u = this.u = { zeit: { value: 0 }, hauptDir: { value: new THREE.Vector3(-0.45, 0.66, 0.6).normalize() }, hauptF: { value: new THREE.Color() }, grund: { value: new THREE.Color() }, elF: { value: new THREE.Color() }, pal1: { value: new THREE.Color() }, pal2: { value: new THREE.Color() }, pal3: { value: new THREE.Color() }, fels: blaetter.blatt('fels').u, kruste: blaetter.blatt('kruste').u };
    const ecken = E => { const g = new THREE.BufferGeometry(); for (const k in E) g.setAttribute(k, new THREE.Float32BufferAttribute(E[k], k === 'fl' ? 2 : 3)); return g; }, F = this.formen(), rohr = new THREE.PlaneGeometry(1, 1, 7, 30); rohr.translate(0.5, 0.5, 0);
    const V = (name, formen, n, ordnung) => new Vorrat(szene, formen, STOFF[name] || FADEN, n, u, ordnung);
    this.rabe = V('rabe', [ecken(rabenEcken())], 34); this.glas = V('glas', [1, 5, 9].map(s => ecken(scherbenEcken(s))), 80); this.blatt = V('blatt', [new THREE.PlaneGeometry(1, 1, 6, 14)], 16); this.pilz = V('pilz', F.pilz, 8); this.herz = V('herz', F.herz, 1); this.wal = V('wal', F.wal, 2);
    this.kugel = V('kugel', [new THREE.SphereGeometry(1, 20, 14)], 44); this.stein = V('stein', F.gotik, 8); this.fenster = V('fenster', [new THREE.PlaneGeometry(1, 1)], 2, 3); this.mond = V('mond', [new THREE.PlaneGeometry(1, 1)], 1, 2); this.faden = V('faden', [rohr], 6);
    this.alle = [this.rabe, this.glas, this.blatt, this.pilz, this.herz, this.wal, this.kugel, this.stein, this.fenster, this.mond, this.faden];
    const r = wuerfel(4711); this.z = Array.from({ length: 400 }, r); this.ketten = null;
  }
  // Ecken stehen sofort bereit (leer), die Lage kommt aus der Datei nach
  formen() {
    const F = {}; for (const k in FORMEN) F[k] = FORMEN[k].map(n => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('rand', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g; });
    this.fertig = fetch(new URL('../texturen/effekte/gestalten.bin', import.meta.url).href).then(r => { if (!r.ok) throw new Error('gestalten.bin ' + r.status); return r.arrayBuffer(); }).then(b => {
      let o = 0; const auf4 = () => { o += (4 - o % 4) % 4; };
      for (const k in FORMEN) for (const g of F[k]) {
        const { position: P, normal: N, rand: R } = g.attributes, n = P.count, p = new Int16Array(b, o, n * 3); o += n * 6; auf4(); const m = new Int8Array(b, o, n * 3); o += n * 3; auf4(); const r = new Uint8Array(b, o, n * 2); o += n * 2; auf4();
        for (let i = 0; i < n * 3; i++) { P.array[i] = p[i] / 16383.5; N.array[i] = m[i] / 127; } for (let i = 0; i < n * 2; i++) R.array[i] = r[i] / 255; for (const a of [P, N, R]) a.needsUpdate = true;
      }
    }).catch(e => console.warn('Bühne: Formen fehlen', e.message));
    return F;
  }
  weg() { for (const v of this.alle) { v.stoff.dispose(); for (const N of v.netze) N.g.dispose(); } }
  // B: Bühne, v: Stärke der Vorboten 0..1, h: Halten 0..1, k: Sekunden seit dem Knall (negativ: Sog), zu: Sekunden seit dem Abwerfen der Meisterform, rest: was danach bleibt 0..1
  bild(id, o) {
    for (const v of this.alle) v.leer(); const { B, t } = o, L = B.licht.haupt, u = this.u; u.zeit.value = t; this.hub = o.hub; u.hauptF.value.copy(L.color).multiplyScalar(L.intensity / 3.1416); u.grund.value.setRGB(0.11, 0.115, 0.12).multiplyScalar(0.25 + B.licht.himmel.intensity * 1.8); u.elF.value.copy(B.elLicht.color).multiplyScalar(B.elLicht.intensity * 0.16);
    o.eng = (B.huelle.clientWidth || 2) < (B.huelle.clientHeight || 2) ? 0.76 : 1; if (id) this[id]?.(o); for (const v of this.alle) v.zeichnen();
  }
  palette(pal) { u3(this.u.pal1, pal[0]); u3(this.u.pal2, pal[1]); u3(this.u.pal3, pal[2]); }

  // ---------- Schwarzes Feuer: der Schwarm kreist, dann öffnen sich Schwingen hinter dem Helden ----------
  schwarzfeuer({ t, k, v, h, zu, rest, b, eng }) {
    const Z = this.z, flug = (i, wo, gr, brand, glut = 1) => { const [x, y, z] = wo(0), [x2, y2, z2] = wo(0.03), s = t * 11 + i * 2.1; this.rabe.dazu([x, y, z], voraus(x2 - x, y2 - y, z2 - z, 0.75), gr, glut, [brand, 0.18 + 0.62 * Math.sin(s), -0.5 * Math.sin(s - 0.9), 0], 0, i); };
    const kreis = Math.max(v * (k > 0 ? 0 : 1), rest * 0.7), n = k > 0 && !rest ? 0 : rest ? 3 : 7;
    for (let i = 0; i < n; i++) { const g = glatt(i * 0.06, 0.3 + i * 0.06, kreis); if (g <= 0) continue; const r = misch(1.12, 0.62, h) + 0.16 * Math.sin(i * 2.7), y0 = 0.35 + (i * 0.618 % 1) * 1.45; flug(i, d => { const w = (t + d) * (1.25 + (i % 3) * 0.12) + i * 2.4 + h * h * 2.5; return [Math.cos(w) * r, y0 + 0.14 * Math.sin((t + d) * 1.7 + i), Math.sin(w) * r * 0.9]; }, 0.29 * g, 0.20 + 0.9 * (1 - g), 1.7); }
    if (k <= 0) return;
    // Ausbruch: sie jagen in Spiralen hinaus und verbrennen im Flug
    if (k < 2.6) for (let i = 0; i < 24; i++) { const a0 = i * 2.399, e = Z[i], hoch = Z[i + 30], wo = d => { const q = Math.max(k + d - 0.03 * (i % 6), 0), r = 0.15 + (1.0 + 1.5 * e) * (1 - Math.exp(-q * 1.5)), w = a0 + q * (1.5 + e); return [Math.cos(w) * r, b.y - 0.55 + hoch * 1.0 + q * (0.25 + 0.6 * hoch), Math.sin(w) * r * 0.85]; }; flug(i, wo, (0.24 + 0.16 * Z[i + 60]) * glatt(0, 0.12, k), 0.17 + 1.0 * glatt(0.7 + 0.7 * e, 1.7 + 0.8 * e, k), 1.5); }
    // der große Rabe: erst angelegt, dann schlägt er die Schwingen auf und atmet mit
    const auf = ueber((k - 0.12) / 0.75), brand = 0.13 + 1.05 * glatt(-0.15, 1.15, zu), S = 1.5 * eng * glatt(0.02, 0.3, k);
    if (brand < 1.15) this.rabe.dazu([0, 1.36, -0.62], qe(-Math.PI / 2 + 0.10, 0, 0), S, 1.55 + 0.35 * Math.sin(t * 5), [brand, misch(-0.9, -0.10 + 0.13 * Math.sin(t * 1.9), auf), misch(-0.7, -0.24 + 0.12 * Math.sin(t * 1.9 - 0.8), auf), misch(1.05, eng < 1 ? -0.78 : -0.30, auf)], 0, 5);
  }

  // ---------- Dunkle Blitze: jeder Einschlag bleibt als Kette aus Glas stehen ----------
  static EINSCHLAG = [0, 0.38, 0.8, 1.25, 1.75];
  kette(i, b) {   // Weg des Blitzes i, für Blitz und Glas derselbe
    this.ketten ||= []; if (this.ketten[i]) return this.ketten[i]; const w = i * 2.4 + 0.6, V = (x, y, z) => new THREE.Vector3(x, y, z), von = V(Math.cos(w) * 1.7, 4.2, -1.15 + Math.sin(w) * 0.3), bis = i ? V(Math.cos(w * 1.7) * 1.05, 0.02, Math.sin(w * 1.7) * 0.4 - 0.55) : b.clone(), stamm = zickzack(von, bis, 30, i * 13 + 1), K = [{ von, bis, punkte: stamm, breit: 1 }];
    for (let j = 0; j < 2; j++) { const ab = stamm[Math.round((0.50 + j * 0.20) * 30)], s = (j ? -1 : 1) * (i % 2 ? -1 : 1), zu = ab.clone().add(V(s * (0.62 + 0.2 * j), -0.75 - 0.3 * j, -0.15)); K.push({ von: ab, bis: zu, punkte: zickzack(ab, zu, 30, i * 13 + 51 + j), breit: 0.55 }); }
    return this.ketten[i] = K;
  }
  dunkelblitz({ t, k, v, h, zu, rest, b }) {
    const Z = this.z, vor = k > 0 ? 0 : v;
    // Vorboten: Scherben steigen aus dem Stein und richten sich auf
    for (let i = 0; i < 12; i++) { const g = glatt(i * 0.05, 0.35 + i * 0.05, vor); if (!g) continue; const w = i * 2.399 + t * 0.22 * (1 + h), vorn = Math.sin(w) > 0.3 ? 0.55 : 1, r = 0.72 + 0.42 * Z[i], y = (0.16 + g * (0.25 + 1.15 * Z[i + 20])) * vorn + 0.03 * Math.sin(t * 2 + i); this.glas.dazu([Math.cos(w) * r, y, Math.sin(w) * r], qe(0.35 * Math.sin(i * 1.7 + t * 0.7), w, 0.3 * Math.cos(i * 2.3 + t * 0.5)), [0.075 * vorn, (0.20 + 0.22 * Z[i + 40]) * g * vorn, 0.075 * vorn], 0.35 + h * 1.5 * (0.7 + 0.3 * Math.sin(t * 23 + i * 5)), [i * 2, h * 0.4, 0, 0], i % 3, i); }
    if (k > 0) {
      const bruch = zu + 0.05, riss = glatt(-0.9, -0.05, zu); let nr = 0;
      if (bruch < 1.3) Gestalten.EINSCHLAG.forEach((ab, i) => {
        const x = k - ab; if (x < 0.02) return; const strom = 2.6 * Math.exp(-x * 1.6) + 0.42 + 0.9 * riss * (0.6 + 0.4 * Math.sin(t * 37 + i)) + (bruch > 0 ? 2.5 * Math.exp(-bruch * 5) : 0);
        for (const K of this.kette(i, b)) for (let j = 1; j < 30; j += 2) {
          const A = K.punkte[j - 1], C = K.punkte[Math.min(30, j + 2)]; nr++; if (C.y > 3.1 || C.y < 0.03 || (!i && C.distanceTo(b) < 0.5)) continue; const L = A.distanceTo(C), da = glatt(0, 0.05, x - j * 0.004), u = Z[nr % 400], d = 0.6 + 0.8 * u; let p = [(A.x + C.x) / 2, (A.y + C.y) / 2, (A.z + C.z) / 2], q = laengs(C.x - A.x, C.y - A.y, C.z - A.z), g = 1;
          if (bruch > 0) { const w = u * 50, vx = Math.cos(w) * (0.8 + u), vz = Math.sin(w) * 0.9 + 0.35, vy = 0.6 + 1.3 * Z[(nr + 77) % 400]; p = [p[0] + vx * bruch, Math.max(0.02, p[1] + vy * bruch - 3.6 * bruch * bruch), p[2] + vz * bruch]; q = _q.fromArray(q).multiply(_q2.setFromEuler(_e.set(bruch * 7 * (u - 0.5), bruch * 5, bruch * 8 * (Z[(nr + 9) % 400] - 0.5)))).toArray(); g = 1 - glatt(0.55, 1.25, bruch); }
          this.glas.dazu(p, q, [0.085 * d * K.breit * g, L * 1.12 * da * g, 0.085 * d * K.breit * g], strom, [j + i * 7, riss, 0, 0], nr % 3, nr % 9);
        }
      });
    }
    // Kranz aus Splittern im Stein, ein paar bleiben stehen
    const da = Math.max(k > 0 ? 1 : 0, rest); if (da) for (let i = 0; i < 18; i++) { const w = i * 0.3491 + 0.4 * Z[i + 90], vorn = Math.sin(w) > 0.2, bleibt = i % 3 === 0, g = (k > 0 ? ueber((k - 0.05 - 0.02 * (i % 7)) / 0.3) : 1) * (bleibt ? misch(1, 0.72, rest) : 1 - glatt(0, 0.5, zu) * (rest ? 1 : 1)); if (g < 0.02 || (rest >= 1 && !bleibt)) continue; const r = 0.82 + 0.5 * Z[i + 110], l = (vorn ? 0.22 : 0.5) * (0.6 + 0.8 * Z[i + 130]) * g; this.glas.dazu([Math.cos(w) * r, l * 0.36, Math.sin(w) * r], laengs(Math.cos(w) * 0.55, 1, Math.sin(w) * 0.55), [0.17 * l + 0.03, l, 0.17 * l + 0.03], misch(1.8 * Math.exp(-Math.max(k, 0) * 0.7) + 0.4, 0.30 + 0.12 * Math.sin(t * 3 + i), rest), [i, 0, 0, 0], i % 3, i % 9); }
  }

  // ---------- Pesthauch: Blätter wachsen aus dem Stein, schließen sich im Sog um den Helden und brechen auf ----------
  pesthauch({ t, k, v, h, zu, rest, b, T }) {
    const Z = this.z, sog = T && k < 0 ? glatt(0, 0.30, T.t) : k >= 0 && T ? 1 : 0, auf = k > 0 ? ueber((k - 0.16) / 0.55) : 0, faul = 1.35 * glatt(-0.5, 0.9, zu), gross = T ? 1 : glatt(0.28, 1, v);
    if (gross > 0.01 && faul < 1.3) for (let i = 0; i < 13; i++) {
      const innen = i > 7, w = innen ? (i - 8) * 1.2566 + 0.3 : i * 0.7854 + 0.2, vorn = Math.max(0, Math.sin(w)), atem = 0.05 * Math.sin(t * 2.2 + i), ruhe = 0.92 + atem, zuL = innen ? 1.7 : 2.12, offenL = (innen ? 0.92 : 1.34) * (1 - 0.18 * vorn);
      const of = k > 0 ? misch(-0.02, ruhe * (innen ? 0.80 : 1.02), auf) : misch(ruhe, -0.02 + 0.02 * Math.sin(t * 40 + i), sog), L = k > 0 ? misch(zuL, offenL, klemm(auf)) : misch((innen ? 0 : 0.62) * gross, zuL, sog), r0 = misch(0.52, 0.40, innen ? 1 : 0);
      this.blatt.dazu([Math.cos(w) * r0, -0.02 - 0.10 * glatt(0, 1.2, zu), Math.sin(w) * r0], qe(0, Math.PI / 2 - w, 0), L * (1 - 0.35 * glatt(0, 1, zu)), 1, [of - 0.25 * glatt(0, 1, zu), faul, 0.35 + 0.5 * h + (k > 0 ? 1.1 * Math.exp(-k * 1.2) + 0.35 : sog * 0.8), i], 0, i * 0.7);
    }
    for (let i = 0; i < 11; i++) { const w = i * 2.399 + 1.1, vorn = Math.sin(w) > 0.1, bleibt = i % 2 === 0, g = k > 0 && !rest ? ueber((k - 0.45 - i * 0.05) / 0.45) : rest ? 1 : 0.62 * ueber((v - i * 0.03) / 0.5); if (g < 0.02) continue; const r = (k > 0 || rest ? 0.92 : 0.70) + 0.42 * Z[i + 150], weg = bleibt ? 0 : 1.2 * glatt(0, 0.8, zu) + rest * 1.2, gr = (vorn ? 0.24 : 0.52) * (0.65 + 0.7 * Z[i + 170]) * g; if (weg < 1.1) this.pilz.dazu([Math.cos(w) * r, -0.01, Math.sin(w) * r], qe(0.22 * Math.sin(w), i * 2.1, -0.22 * Math.cos(w)), gr, 0.75 + 0.5 * h + 0.25 * Math.sin(t * 2.3 + i), [weg, 0.35 * (0.5 + 0.5 * Math.sin(t * 2.6 + i * 1.3)) * (k > 0 ? 1 : h), 0, 0], i % 3, i); }
  }

  // ---------- Schwarzwasser: fällt nach oben, hängt in schweren Kugeln, dahinter springt der Wal ----------
  schwarzwasser({ t, k, v, h, zu, rest, eng }) {
    const Z = this.z, n = rest ? 6 : 12, vor = k > 0 ? Math.max(1 - glatt(0, 0.3, k), rest * 0.6) : v;
    if (vor > 0.01) for (let i = 0; i < n; i++) { const ph = (t * (0.10 + 0.05 * Z[i]) + this.hub * (0.6 + 0.4 * Z[i]) + i * 0.618) % 1, w = i * 2.399 + t * 0.12, vorn = Math.sin(w) > 0.25 ? 0.6 : 1, r = 0.66 + 0.5 * Z[i + 20], g = (0.035 + 0.075 * Z[i + 40] ** 2) * vorn * vor * glatt(0, 0.12, ph) * (1 - glatt(0.86, 1, ph)), s = 1 - glatt(0.04, 0.2, ph); this.kugel.dazu([Math.cos(w) * r, ph * (vorn < 1 ? 1.1 : 2.15) + 0.02, Math.sin(w) * r], RUHIG, [g * (1 - 0.3 * s), g * (1 + 0.9 * s), g * (1 - 0.3 * s)], 1, [0.10 + 0.05 * h, s, 0, 0], 0, i); }
    if (k <= 0 || rest >= 1) return;
    const weg = Math.max(0, zu + 0.1);
    for (let i = 0; i < 30; i++) { const q = k - 0.02 * (i % 9), w = i * 2.399 + 0.5 + t * 0.10, vorn = Math.sin(w) > 0.15, r = (0.78 + 0.75 * Z[i + 60]) * (vorn ? 1.05 : 1) * (0.7 + 0.3 * eng), hoch = vorn ? 0.20 + 0.55 * Z[i + 90] : 0.35 + 1.95 * Z[i + 90]; if (q <= 0) continue; const y = hoch * (1 - Math.exp(-q * 3.4)) * (1 + 0.25 * Math.exp(-q * 2) * Math.sin(q * 9)) + 0.03 * Math.sin(t * 1.7 + i) + 3.6 * weg * weg, g = (0.035 + 0.115 * Z[i + 120] ** 2) * (vorn ? 0.7 : 1) * glatt(0, 0.15, q), st = Math.exp(-q * 3) + klemm(weg * 1.6); if (y < 3.4) this.kugel.dazu([Math.cos(w) * r, y, Math.sin(w) * r], RUHIG, [g * (1 - 0.25 * st), g * (1 + 1.1 * st), g * (1 - 0.25 * st)], 1, [0.07 + 0.16 * Math.exp(-q * 1.6), st * 0.8, 0, 0], 0, i); }
    for (const [ab, s, gr, dauer, hoch, tief] of WALE) {
      const u = (k - ab) / dauer; if (u <= 0 || u >= 1) continue; const wo = x => [s * misch(-1.35, 1.35, x) * misch(0.8, 1, eng), 4 * x * (1 - x) * (hoch + 0.85) - 0.85, tief], [x, y, z] = wo(u), [x2, y2] = wo(u + 0.01);
      this.wal.dazu([x, y, z], voraus(x2 - x, y2 - y, 0.0001, s * (0.55 - 0.5 * u)), [gr * 0.80 * misch(0.86, 1, eng), gr * 0.80 * misch(0.86, 1, eng), gr * 1.22 * misch(0.80, 1, eng)], 1, [misch(-0.35, 0.95, u), 0.30 * Math.sin(t * 5), 0.55 * glatt(0.62, 1, u), 1.3], 0, ab);
    }
  }

  // Wo und wann die Wale durch die Fläche stoßen: [Sekunde, x, z, Größe]
  platscher() { return WALE.flatMap(([ab, s, gr, dauer, , tief]) => [[ab, -s * 1.12, tief + 0.15, 1.7 * gr], [ab + dauer * 0.74, s * 1.05, tief + 0.15, 1.9 * gr]]); }

  // ---------- Grabeserde: Türme und Giebel wachsen hinter dem Helden, die Rosette glüht auf, dann versinkt alles ----------
  grabeserde({ t, k, v, h, zu, rest, eng }) {
    const Z = this.z, vor = k > 0 ? 0 : v, beben = 0.006 * h;
    for (let i = 0; i < 7; i++) {   // Spitzen brechen durch den Stein; zwei bleiben als Ruine
      const w = 2.35 + i * 0.785, vorn = Math.sin(w) > 0.1, bleibt = i === 0 || i === 5, g = Math.max(vor ? glatt(i * 0.05, 0.4 + i * 0.05, vor) * (0.45 + 0.55 * h) : 0, k > 0 ? 1.15 * ueber(k / 0.35) * (bleibt ? misch(1, 0.74, rest) : 1 - glatt(-0.1, 0.7, zu)) : 0); if (g < 0.02) continue;
      const r = 0.86 + 0.30 * Z[i + 200], H = (vorn ? 0.34 : 0.66) * (0.75 + 0.5 * Z[i + 210]), aus = 0.16 + 0.1 * Z[i]; this.stein.dazu([Math.cos(w) * r * eng + beben * Math.sin(t * 71 + i), H * 0.86 * (g - 1), Math.sin(w) * r + beben * Math.cos(t * 67 + i)], qe(aus * Math.sin(w), Z[i + 5] * 1.5, -aus * Math.cos(w)), [H * 0.34, H, H * 0.34], 0.5 + 0.9 * h + (k > 0 ? 1.4 * Math.exp(-k) : 0), NULL, 2, Z[i + 220]);
    }
    if (k <= 0 || rest >= 1) return;
    const teil = (form, x, z, g, ab, dauer, kipp = 0, dreh = 0) => { const w = klemm((k - ab) / dauer), auf = 1 - Math.pow(1 - w, 2.4), sturz = glatt(0, 1.05, zu + 0.12 - Math.abs(x) * 0.10), hoch = auf * (1 - sturz), ruck = (w > 0 && w < 1 ? 0.012 : 0) * Math.sin(t * 70 + x * 9) + (sturz > 0 && sturz < 1 ? 0.012 * Math.sin(t * 61 + x * 5) : 0); if (hoch > 0.01) this.stein.dazu([x * eng + ruck, g[1] * 1.03 * (hoch - 1), z], qe(sturz * 0.10, dreh, kipp * sturz), [g[0] * eng, g[1], g[2]], 0.52 + 1.8 * Math.exp(-Math.max(0, k - ab) * 1.1) + sturz * 0.8, NULL, form, 0.13 + form * 0.21); return hoch; };
    const gh = 2.95, G = teil(3, 0, -1.45, [1.08, gh, 0.42], 0.10, 0.95), y0 = gh * 1.03 * (G - 1), gl = glatt(0.75, 1.5, k) * (1 - glatt(-0.15, 0.35, zu)), sp = 0.9 * glatt(-0.05, 0.5, zu);
    if (gl > 0.01) { this.fenster.dazu([0, y0 + gh * 3.45 / 6, -1.45], RUHIG, [1.12 * eng, 2.02 * gh / 6, 1], 2.3 * gl, [sp, 0, 0, 0], 0, 0.6); this.fenster.dazu([0, y0 + gh * 1.32 / 6, -1.45], RUHIG, [0.83 * eng, 2.5 * gh / 6, 1], 1.5 * gl, [sp, 1, 0, 0], 0, 1.7); }
    for (const s of [-1, 1]) { teil(0, s * 1.22, -0.75, [0.36, 2.15, 0.36], 0.02 + 0.05 * (s + 1), 0.6, s * 0.35, s * 0.2); teil(2, s * 1.72, -1.15, [0.42, 2.7, 0.42], 0.28 + 0.05 * (s + 1), 0.7, s * 0.3); teil(0, s * 1.55, 0.05, [0.27, 1.25, 0.27], 0.2 + 0.05 * (1 - s), 0.5, s * 0.4, s * 0.4); }
  }

  // ---------- Blut: es fliegt aus dem Stein zum Helden; ein Herz hängt am Faden vor dem Mond, schlägt und platzt ----------
  blut({ t, k, v, h, zu, rest, b, eng, B }) {
    const Z = this.z, vor = k > 0 ? misch(0.55 * glatt(0.5, 1.2, k), 0.35, rest) : v;
    const heim = (von, x, g, i) => { const f = x * x * (1.6 - 0.6 * x), wo = q => { const w = q * q * (1.6 - 0.6 * q); return [misch(von[0], b.x, w) + Math.sin(q * 5 + i) * 0.10 * (1 - q), misch(von[1], b.y - 0.05, w) + 0.28 * Math.sin(q * 3.1416) * (0.4 + Z[i % 50]), misch(von[2], b.z + 0.05, w)]; }, p = wo(x), p2 = wo(Math.min(1.02, x + 0.03)), s = 1 + 2.6 * f * (0.4 + h); this.kugel.dazu(p, laengs(p2[0] - p[0], p2[1] - p[1] + 1e-4, p2[2] - p[2]), [g / Math.sqrt(s), g * s, g / Math.sqrt(s)], 1, [0.08, 0.7 * f, 0, 1], 0, i); };
    if (vor > 0.01) for (let i = 0; i < 16; i++) { const x = (t * (0.26 + 0.12 * Z[i]) + this.hub * 0.9 + i * 0.618) % 1, w = i * 2.399, r = 1.0 + 0.55 * Z[i + 20]; heim([Math.cos(w) * r, 0.0, Math.sin(w) * r], x, (0.020 + 0.030 * Z[i + 40]) * glatt(0, 0.14, x) * (1 - glatt(0.88, 1, x)) * Math.min(1, vor * 1.5) * (i < 5 ? 1 : 1 - rest), i); }
    if (k <= 0 || rest >= 1) return;
    const auf = glatt(0.05, 1.0, k), ab = 1 - glatt(0.2, 1.3, zu); this.mond.dazu([0, misch(0.35, 1.46, auf), -1.7], RUHIG, 2.0 * 1.7 * eng * misch(0.7, 1, auf), 1.0 + 0.12 * Math.sin(t * 1.3), [auf * ab, 0, 0, 0]);
    // Schlag: kurz, doppelt, wird vor dem Platzen schneller
    const lauf = (k - 0.6) * (1.25 + 0.5 * glatt(2.6, 4.2, k)), ph = ((lauf % 1) + 1) % 1, zug = Math.exp(-Math.pow((ph - 0.12) / 0.07, 2)) + 0.55 * Math.exp(-Math.pow((ph - 0.34) / 0.08, 2)), platz = glatt(-0.18, 0.22, zu), da = ueber((k - 0.35) / 0.5), H = this.herzOrt = [-0.80 * misch(0.86, 1, eng), 1.36 + 0.03 * Math.sin(t * 1.4), -0.45];
    if (da > 0.02 && platz < 1) this.herz.dazu(H, qe(0.05, 0.25 + 0.15 * Math.sin(t * 0.8), 0.34), 0.62 * da * misch(0.88, 1, eng), 1.5, [zug * (1 - platz), klemm(0.35 + platz), platz * 1.1, 0]);
    const w = glatt(0.55, 1.15, k) * (1 - platz); if (w > 0.01) { const f = (bis, sag, dick, i) => this.faden.dazu([H[0] + 0.02, H[1] - 0.20 * da, H[2] + 0.02], RUHIG, bis, 1, [sag, dick, w, lauf * 6.2832 + i], 0, i); f([b.x, b.y, b.z + 0.02], 0.16, 0.020, 0); f([H[0] - 0.42, 0, H[2] + 0.25], -0.12, 0.022, 1); f([H[0] + 0.08, 0, H[2] - 0.35], -0.05, 0.018, 2); f([H[0] - 0.12, 0, H[2] + 0.62], -0.10, 0.018, 3); f([H[0] - 0.75, 0, H[2] - 0.25], -0.16, 0.016, 4); }
    const q = zu + 0.12; if (q > 0 && q < 1.1) for (let i = 0; i < 22; i++) { const x = (q - 0.012 * i) / (0.55 + 0.25 * Z[i + 70]); if (x <= 0 || x >= 1) continue; const a = i * 2.399, r = 0.16 + 0.28 * Z[i + 90]; heim([H[0] + Math.cos(a) * r, H[1] + Math.sin(a) * r, H[2] + 0.15 * Math.sin(i)], x, 0.022 + 0.034 * Z[i + 110], i); }
  }
}
const WALE = [[0.30, 1, 1.02, 2.1, 1.72, -1.25], [2.30, -1, 0.66, 1.7, 1.55, -1.55]];   // ab, Richtung, Größe, Dauer, Höhe, Tiefe
const u3 = (u, c) => u.value.copy(c);
