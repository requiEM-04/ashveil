// GLSL-Bausteine für das Ashveil-Menü (Prototyp)
// Rauschen und harte Farbstufen übernommen aus dem Schlund-Kugel-Prototyp (glsl.js dort).
export const KOPF = /* glsl */`
#define TAU 6.28318530718
#define PI 3.14159265359
const vec3 SCHWARZGRUEN = vec3(0.051, 0.082, 0.082);
const vec3 TEAL        = vec3(0.153, 0.286, 0.255);
const vec3 NEBELBLAU   = vec3(0.341, 0.478, 0.471);
const vec3 G_TEAL      = vec3(0.110, 0.478, 0.408);
const vec3 G_TUERKIS   = vec3(0.212, 0.839, 0.627);
const vec3 G_BLASS     = vec3(0.784, 1.000, 0.910);
const vec3 G_KERN      = vec3(1.45, 1.85, 1.62);
const vec3 K_DUNKEL    = vec3(0.239, 0.027, 0.047);
const vec3 KARMESIN    = vec3(0.620, 0.110, 0.149);
const vec3 K_HELL      = vec3(0.880, 0.230, 0.200);
const vec3 GLUT        = vec3(0.878, 0.478, 0.165);
const vec3 K_KERN      = vec3(2.1, 1.45, 1.20);
const vec3 RAND_TEAL   = vec3(0.122, 0.561, 0.494);
const vec3 KNOCHEN     = vec3(0.910, 0.863, 0.784);
const vec3 ALTGOLD     = vec3(0.690, 0.553, 0.235);

float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }

vec3 m289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 m289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 perm(vec4 x) { return m289(((x * 34.0) + 10.0) * x); }
vec4 tis(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
vec3 fd(vec3 t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
float pnoise(vec3 P, vec3 rep) {
  vec3 Pi0 = mod(floor(P), rep);
  vec3 Pi1 = mod(Pi0 + vec3(1.0), rep);
  Pi0 = m289(Pi0); Pi1 = m289(Pi1);
  vec3 Pf0 = fract(P); vec3 Pf1 = Pf0 - vec3(1.0);
  vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
  vec4 iy = vec4(Pi0.yy, Pi1.yy);
  vec4 iz0 = Pi0.zzzz; vec4 iz1 = Pi1.zzzz;
  vec4 ixy = perm(perm(ix) + iy);
  vec4 ixy0 = perm(ixy + iz0); vec4 ixy1 = perm(ixy + iz1);
  vec4 gx0 = ixy0 * (1.0 / 7.0); vec4 gy0 = fract(floor(gx0) * (1.0 / 7.0)) - 0.5; gx0 = fract(gx0);
  vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0); vec4 sz0 = step(gz0, vec4(0.0));
  gx0 -= sz0 * (step(0.0, gx0) - 0.5); gy0 -= sz0 * (step(0.0, gy0) - 0.5);
  vec4 gx1 = ixy1 * (1.0 / 7.0); vec4 gy1 = fract(floor(gx1) * (1.0 / 7.0)) - 0.5; gx1 = fract(gx1);
  vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1); vec4 sz1 = step(gz1, vec4(0.0));
  gx1 -= sz1 * (step(0.0, gx1) - 0.5); gy1 -= sz1 * (step(0.0, gy1) - 0.5);
  vec3 g000 = vec3(gx0.x, gy0.x, gz0.x); vec3 g100 = vec3(gx0.y, gy0.y, gz0.y);
  vec3 g010 = vec3(gx0.z, gy0.z, gz0.z); vec3 g110 = vec3(gx0.w, gy0.w, gz0.w);
  vec3 g001 = vec3(gx1.x, gy1.x, gz1.x); vec3 g101 = vec3(gx1.y, gy1.y, gz1.y);
  vec3 g011 = vec3(gx1.z, gy1.z, gz1.z); vec3 g111 = vec3(gx1.w, gy1.w, gz1.w);
  vec4 n0 = tis(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110)));
  g000 *= n0.x; g010 *= n0.y; g100 *= n0.z; g110 *= n0.w;
  vec4 n1 = tis(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));
  g001 *= n1.x; g011 *= n1.y; g101 *= n1.z; g111 *= n1.w;
  float n000 = dot(g000, Pf0);
  float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
  float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
  float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
  float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
  float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
  float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
  float n111 = dot(g111, Pf1);
  vec3 f = fd(Pf0);
  vec4 nz = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), f.z);
  vec2 nyz = mix(nz.xy, nz.zw, f.y);
  return 2.2 * mix(nyz.x, nyz.y, f.x);
}
float pfbm(vec3 p, vec3 rep) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * pnoise(p, rep); p *= 2.0; rep *= 2.0; a *= 0.5; }
  return s;
}
float pfbm3(vec3 p, vec3 rep) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { s += a * pnoise(p, rep); p *= 2.0; rep *= 2.0; a *= 0.5; }
  return s;
}
vec4 stufen(float I, float w, vec4 g, vec3 c0, vec3 c1, vec3 c2, vec3 c3) {
  w = min(w, 0.05);
  vec3 c = c0;
  c = mix(c, c1, smoothstep(g.y - w, g.y + w, I));
  c = mix(c, c2, smoothstep(g.z - w, g.z + w, I));
  c = mix(c, c3, smoothstep(g.w - w, g.w + w, I));
  return vec4(c, smoothstep(g.x, g.x + 2.0 * w, I));
}
float maske(float I, float g, float w) { w = min(w, 0.05); return smoothstep(g, g + 2.0 * w, I); }
vec4 ueber(vec4 unten, vec4 oben) {
  float a = oben.a + unten.a * (1.0 - oben.a);
  vec3 c = (oben.rgb * oben.a + unten.rgb * unten.a * (1.0 - oben.a)) / max(a, 1e-4);
  return vec4(c, a);
}
`;

export const VOLL_VS = /* glsl */`
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// ---------------------------------------------------------------- Hintergrund „Der Schlund“
export const HG_FS = /* glsl */`
varying vec2 vUv;
uniform sampler2D tHG, tTiefe;
uniform vec2 uRes, uK, uMitte;  // uK: Abbildung Bildschirm → Bild (Abdeckung), uMitte: Bildmitte des Ausschnitts
uniform vec2 uPar;              // Parallaxe (Maus + Atmen)
uniform float uZoom; uniform vec2 uZoomZiel;
uniform float uT, uT12, uPuls, uGlut, uHell, uRuhig, uNebel, uSturz;
uniform vec3 uKerzen[20]; uniform float uKerzenFl[20]; uniform vec4 uKerzenBox;
uniform vec2 uWisp[2]; uniform float uWispZ[2];
uniform vec2 uMaus;             // Maus in Bild-UV
uniform vec4 uSchatten;         // Mitte (Bildschirm-UV), Radien
uniform float uDbg;
const float PK = 0.016;         // Parallaxe-Stärke
vec2 bildUV(vec2 uv) {
  vec2 b = uMitte + (uv - 0.5) * uK;
  b = uZoomZiel + (b - uZoomZiel) / uZoom;
  return b;
}
float tiefe(vec2 b) { return texture2D(tTiefe, b).r; }
vec2 parallaxe(vec2 b) {
  float d = tiefe(b);
  vec2 b2 = b + uPar * (d - 0.22) * PK;
  d = tiefe(b2);
  return b + uPar * (d - 0.22) * PK;
}
// Irrlicht (gezeichnet, A9): weißer Kern, Türkisgrün, Teal, versetzter Karmesin-Rand
vec4 irrlicht(vec2 p, float groesse, float saat) {
  // p in Bildschirm-Proportion relativ zur Mitte, Einheit = groesse
  vec2 q = p / groesse;
  float r = length(q * vec2(1.0, 0.75));
  float t = uT12;
  // Tropfen mit Zunge nach oben, die Zunge schwingt (2 s) und reißt oben ab
  float yy = q.y;
  float sw = smoothstep(-0.2, 2.2, yy);
  float off = sw * sw * (0.55 * sin(TAU * t / 2.0 - yy * 1.6 + saat) + 0.18 * sin(TAU * t / 1.0 - yy * 3.1 + saat * 2.0));
  float unten = sqrt(max(1.0 - yy * yy, 0.0));
  float oben = pow(max(1.0 - yy / 2.6, 0.0), 1.25);
  float bw = yy < 0.0 ? unten : oben;
  float zn = pnoise(vec3(q.x * 1.4 + saat, yy * 1.1 - t * 2.0, saat), vec3(289.0, 289.0, 289.0));
  bw *= 1.0 + 0.22 * zn * sw;
  float I = 1.0 - abs(q.x - off) / max(bw, 1e-3);
  I = min(I, smoothstep(-1.02, -0.85, yy) * 2.0);
  // abreißendes Stück über der Spitze (wandert in 1 s nach oben)
  float ph = fract(t / 1.0 + saat * 0.37);
  vec2 sp = q - vec2(0.55 * sin(TAU * t / 2.0 + saat - 4.0), 2.3 + ph * 1.6);
  float st = 1.0 - length(sp * vec2(1.6, 0.9)) / (0.42 * (1.0 - ph));
  I = max(I, st * 0.7);
  vec4 c = stufen(I, fwidth(I) * 0.8, vec4(0.0, 0.28, 0.58, 0.80), G_TEAL, G_TUERKIS, G_BLASS, G_KERN);
  float I2 = 1.0 - abs(q.x - off - 0.16) / max(bw, 1e-3);
  I2 = min(I2, smoothstep(-1.1, -0.9, yy + 0.1) * 2.0);
  float rm = maske(I2, 0.0, fwidth(I2)) * (1.0 - c.a);
  vec4 erg = ueber(vec4(KARMESIN * 1.1, rm * 0.75), c);
  // weicher Schein
  float sch = exp(-r * r * 0.35) * 0.42 + exp(-r * r * 0.05) * 0.10;
  erg.rgb = erg.rgb * erg.a + G_TUERKIS * sch * (1.0 - erg.a);
  erg.a = max(erg.a, sch * 0.6);
  return erg * step(r, 9.0);
}
// Kerzenflamme klein (gezeichnet)
vec3 kerze(vec2 p, float h, float fl, float saat) {
  vec2 q = p / h;               // Einheit: Flammenhöhe
  q.y += 0.15;
  float drin = step(abs(q.x), 1.2) * step(-0.8, q.y) * step(q.y, 2.4);
  float s = clamp(q.y / (1.15 + 0.25 * fl), 0.0, 1.0);
  float w = 0.32 * pow(max(sin(PI * clamp(s * 0.9 + 0.1, 0.0, 1.0)), 0.0), 0.8) * (1.0 - 0.6 * s);
  float cx = 0.08 * sin(uT12 * 7.0 + saat * 9.0) * s * s;
  float I = 1.0 - abs(q.x - cx) / max(w, 1e-3);
  I *= step(-0.25, q.y) * step(q.y, 1.3 + 0.3 * fl);
  vec4 c = stufen(I, 0.12, vec4(0.0, 0.3, 0.6, 0.85), KARMESIN, GLUT, vec3(1.0, 0.82, 0.55), vec3(1.6, 1.45, 1.2));
  return c.rgb * c.a * drin;
}
void main() {
  vec2 uv = vUv;
  float asp = uRes.x / uRes.y;
  if (uDbg > 0.5 && uDbg < 1.5) { gl_FragColor = texture2D(tHG, uv); return; }
  vec2 b0 = bildUV(uv);
  // Hitzeflimmern über der Kluft (gezeichnet, 12 B/s)
  float heiss = smoothstep(0.70, 0.75, b0.x) * smoothstep(0.86, 0.80, b0.x) * smoothstep(0.20, 0.33, b0.y) * smoothstep(0.62, 0.42, b0.y);
  if (heiss > 0.001 && uRuhig < 0.5) {
    vec2 fl = vec2(pnoise(vec3(b0 * vec2(40.0, 26.0), uT12 * 1.5), vec3(289.0, 289.0, 12.0)),
                   pnoise(vec3(b0 * vec2(40.0, 26.0) + 7.0, uT12 * 1.5), vec3(289.0, 289.0, 12.0)));
    b0 += fl * 0.0016 * heiss;
  }
  // Wurzeln an der Decke wiegen sich leicht
  float dw = tiefe(b0);
  float wurzel = smoothstep(0.44, 0.50, b0.x) * smoothstep(0.88, 0.82, b0.x) * smoothstep(0.60, 0.72, b0.y) * smoothstep(0.08, 0.25, dw);
  b0.x += wurzel * 0.0022 * sin(uT * TAU / 8.0 + b0.y * 9.0) * (b0.y - 0.6) * 2.5 * (1.0 - uRuhig);
  vec2 b = parallaxe(b0);
  float d = tiefe(b);
  vec3 c = texture2D(tHG, b).rgb;
  vec3 licht = texture2D(tHG, b, 5.5).rgb;       // weiches örtliches Licht (für Nebel)
  float lum = dot(c, vec3(0.3, 0.55, 0.15));

  // Kerzenlicht flackert (örtlich), dazu kleine gezeichnete Flammen
  vec2 bq = vec2(b.x * 1.7778, b.y);
  float kf = 0.0, kw = 0.0;
  vec3 flammen = vec3(0.0);
  bool kerzenNah = b.x > uKerzenBox.x && b.x < uKerzenBox.z && b.y > uKerzenBox.y && b.y < uKerzenBox.w;
  for (int i = 0; i < 20; i++) {
    if (!kerzenNah) break;
    vec3 k = uKerzen[i];
    vec2 kp = vec2(k.x * 1.7778, k.y);
    vec2 dq = bq - kp;
    float d2 = dot(dq, dq);
    if (d2 > 0.012) continue;      // ferne Kerzen überspringen (spart viel Rechenzeit)
    float w = exp(-d2 / 0.0016);
    kf += w * uKerzenFl[i];
    float da = step(1e-5, k.z);
    w *= da;
    kw += w;
    flammen += kerze(dq, max(k.z, 1e-3) * 0.85, uKerzenFl[i], float(i)) * da;
  }
  c *= 1.0 + 0.16 * clamp(kf / max(kw, 1.0), -1.0, 1.0) * (1.0 - uRuhig);
  if (uDbg > 1.5 && uDbg < 2.5) { gl_FragColor = vec4(c + flammen, 1.0); return; }
  // Kluft und Glut: Herzschlag in Karmesin
  float rot = smoothstep(0.10, 0.28, c.r - max(c.g, c.b));
  float glutRot = rot * smoothstep(0.30, 0.6, c.r) * (1.0 - smoothstep(0.03, 0.25, kw));
  c += c * glutRot * (0.55 * uPuls + 0.15 * uGlut);
  c += vec3(0.30, 0.03, 0.04) * rot * smoothstep(0.62, 0.86, b.x) * 0.25 * (0.4 * uPuls + uGlut);

  // Nebel in zwei Lagen, vom örtlichen Licht gefärbt, in der Tiefe dichter
  vec2 np = vec2(b.x * 1.7778, b.y);
  vec2 kreis = vec2(cos(uT * TAU / 8.0), sin(uT * TAU / 8.0));
  float n1 = pfbm3(vec3(np * 2.2 + kreis * 0.35, uT / 8.0 * 2.0), vec3(289.0, 289.0, 2.0));
  float n2 = pfbm3(vec3(np * 5.0 - kreis * 0.25 + 3.0, uT / 8.0 * 4.0 + 0.5), vec3(289.0, 289.0, 4.0));
  float fern = pow(1.0 - d, 1.4);
  float dicht = smoothstep(-0.25, 0.7, n1 + 0.35 * n2) * (0.25 + 0.75 * fern);
  float boden = smoothstep(0.42, 0.05, b.y) * smoothstep(-0.3, 0.6, n2 + 0.5 * n1);
  vec3 nebelLicht = licht * 1.9 + TEAL * 0.035;
  c += nebelLicht * (dicht * 0.42 + boden * 0.30) * uNebel;
  if (uDbg > 2.5 && uDbg < 3.5) { gl_FragColor = vec4(c, 1.0); return; }
  // Mondstrahl: Staub und Lichtbahnen im Strahl
  vec2 m0 = vec2(0.675, 1.02), m1 = vec2(0.585, 0.30);
  vec2 md = normalize(m1 - m0);
  vec2 rel = b - m0;
  float entlang = dot(rel, md);
  float quer = abs(rel.x * md.y - rel.y * md.x);
  float breite = 0.045 + 0.065 * clamp(entlang / 0.75, 0.0, 1.0);
  float strahl = smoothstep(breite, breite * 0.35, quer) * smoothstep(0.0, 0.08, entlang) * smoothstep(0.85, 0.55, entlang);
  float bahnen = 0.5 + 0.5 * pnoise(vec3(quer * 60.0 + entlang * 2.0, entlang * 3.0 - uT * 0.25, uT / 8.0 * 2.0), vec3(289.0, 289.0, 2.0));
  c += vec3(0.55, 0.62, 0.70) * strahl * (0.035 + 0.06 * bahnen) * uNebel * (1.0 - 0.6 * smoothstep(0.55, 0.8, d));
  // Staubkörner (gezeichnet, 12 B/s), sinken langsam im Strahl
  vec2 sg = vec2(b.x * 1.7778, b.y + uT12 * 0.006) * 110.0;
  vec2 si = floor(sg); vec2 sf = fract(sg) - 0.5;
  float sh = hash21(si);
  if (sh > 0.86) {
    vec2 off = vec2(hash21(si + 3.1), hash21(si + 7.7)) - 0.5;
    float sd = length(sf - off * 0.6);
    float fk = 0.5 + 0.5 * sin(uT12 * 3.0 + sh * 50.0);
    c += vec3(0.85, 0.9, 1.0) * smoothstep(0.14, 0.04, sd) * fk * (strahl * 0.9 + 0.06) * uNebel;
  }

  if (uDbg > 3.5 && uDbg < 4.5) { gl_FragColor = vec4(c, 1.0); return; }
  // Irrlichter (gezeichnet) an ihren Plätzen, wandern mit ihrer Tiefe
  for (int i = 0; i < 2; i++) {
    vec2 wp = uWisp[i] - uPar * (uWispZ[i] - 0.22) * PK;
    vec2 dq = (b0 - wp) * vec2(1.7778, 1.0);
    float gr = i == 0 ? 0.0115 : 0.0050;
    if (length(dq) > 9.0 * gr) continue;
    vec4 w = irrlicht(dq, gr, float(i) * 13.0);
    c = c * (1.0 - w.a * 0.85) + w.rgb;
  }
  if (uDbg > 4.5 && uDbg < 5.5) { gl_FragColor = vec4(c, 1.0); return; }
  c += flammen * 0.5;
  // dunkler Grund hinter Zeichen und Menü (lesbar, ohne Kasten)
  vec2 sd = (uv - uSchatten.xy) * vec2(asp, 1.0) / uSchatten.zw;
  c *= 1.0 - 0.50 * exp(-dot(sd, sd));
  if (uDbg > 5.5 && uDbg < 6.5) { gl_FragColor = vec4(c, 1.0); return; }
  if (uDbg > 6.5 && uDbg < 7.5) { gl_FragColor = vec4(uSchatten.xyz, 1.0); return; }
  if (uDbg > 7.5 && uDbg < 8.5) { gl_FragColor = vec4(uHell, 0.0, 0.0, 1.0); return; }
  c *= uHell;
  gl_FragColor = vec4(c, 1.0);
}
`;

// ---------------------------------------------------------------- Teile des Zeichens (Eisen, Stoff, Knochen)
export const TEIL_VS = /* glsl */`
uniform float uArt;             // 0 Klinge, 1 Franse, 2 Schrift
uniform vec2 uMitte;            // Klinge/Schrift: Rahmenmitte in Logo-Einheiten; Franse: lokale Rahmenmitte (u)
uniform vec2 uWurzel; uniform float uTh, uZ, uL, uOben, uIndex, uSeite;
uniform float uZeit, uAmp, uBiege, uSpreiz, uOffen, uRuhig;
varying vec2 vUv;
varying vec3 vPos, vT, vB, vN;
varying float vTip;
float phase() { return uIndex * 1.37 + (uSeite > 0.0 ? 2.1 : 0.0); }
// Auslenkung einer Franse (lokal): z nach hinten/vorn, v seitlich
vec2 wehen(float u) {
  float t = clamp(u / uL, 0.0, 1.0);
  float ph = phase();
  float w1 = sin(TAU * uZeit / 4.0 - t * 2.4 + ph);
  float w2 = sin(TAU * uZeit / (8.0 / 3.0) - t * 3.3 + ph * 1.7);
  float w3 = sin(TAU * uZeit / 8.0 - t * 1.4 + ph * 0.6);
  float bew = 1.0 - uRuhig;
  float z = -uBiege * t * t + uAmp * pow(t, 1.5) * (0.62 * w1 + 0.38 * w2) * bew;
  float v = uOben * (0.016 * pow(t, 1.6) * (0.55 * w3 + 0.45 * w1) * bew + uSpreiz * t * (0.05 + 0.012 * uIndex));
  return vec2(z, v);
}
vec3 drehSeite(vec3 p) {
  // Aufreißen: Klinge samt Fransen dreht um den Fuß innen
  vec2 piv = vec2(uSeite * 0.118, -0.03);
  float a = -uSeite * uOffen;
  vec2 r = p.xy - piv;
  float c = cos(a), s = sin(a);
  return vec3(piv + vec2(c * r.x - s * r.y, s * r.x + c * r.y) + vec2(uSeite * 0.03 * uOffen, 0.0), p.z);
}
vec3 drehV(vec3 v) {
  float a = -uSeite * uOffen;
  float c = cos(a), s = sin(a);
  return vec3(c * v.x - s * v.y, s * v.x + c * v.y, v.z);
}
void main() {
  vUv = uv;
  vec3 p, T, B;
  vTip = 0.0;
  if (uArt > 0.5 && uArt < 1.5) {
    float u = position.x + uMitte.x, v = position.y;
    vec2 a = wehen(u);
    vec2 a2 = wehen(u + 0.01);
    float dz = (a2.x - a.x) / 0.01, dv = (a2.y - a.y) / 0.01;
    float c = cos(uTh), s = sin(uTh);
    vec2 xy = uWurzel + vec2(c * u - s * (v + a.y), s * u + c * (v + a.y));
    p = vec3(xy, uZ + a.x);
    T = normalize(vec3(c - s * dv, s + c * dv, dz));
    B = vec3(-s, c, 0.0);
    vTip = clamp(u / uL, 0.0, 1.0);
  } else {
    p = vec3(position.xy + uMitte, uZ);
    T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0);
  }
  if (uArt < 1.5) { p = drehSeite(p); T = drehV(T); B = drehV(B); }
  vec3 N = normalize(cross(T, B));
  vec4 w = modelMatrix * vec4(p, 1.0);
  vPos = w.xyz;
  mat3 m = mat3(modelMatrix);
  vT = normalize(m * T); vB = normalize(m * B); vN = normalize(m * N);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

export const TEIL_FS = /* glsl */`
uniform sampler2D tKarte;
uniform vec2 uTexel;
uniform float uArt, uRelief, uSeite;
uniform vec3 uMond, uMondFarbe, uFuell;
uniform vec3 uSpaltA, uSpaltB;
uniform float uGlimm, uGlut, uT12, uAufbau, uSchrift, uHell;
varying vec2 vUv;
varying vec3 vPos, vT, vB, vN;
varying float vTip;
float D_GGX(float NdH, float r) { float a = r * r; float a2 = a * a; float d = NdH * NdH * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
vec3 F_S(vec3 F0, float c) { return F0 + (1.0 - F0) * pow(1.0 - c, 5.0); }
void main() {
  vec4 tx = texture2D(tKarte, vUv);
  float a = tx.a;
  // Aufbau (Intro): Fransen entstehen aus Asche von der Wurzel zur Spitze, mit Glutsaum
  float feld = 0.0, saum = 0.0;
  if (uArt > 0.5 && uArt < 1.5) {
    float n = pnoise(vec3(vUv * vec2(22.0, 9.0), 3.0), vec3(289.0)) * 0.5 + 0.5;
    feld = vTip * 0.72 + n * 0.28;
    float grenze = uAufbau * 1.15 - 0.05;
    a *= smoothstep(grenze + 0.01, grenze - 0.01, feld);
    saum = smoothstep(0.06, 0.0, abs(feld - grenze)) * step(uAufbau, 0.999);
  } else if (uArt > 1.5) {
    a *= uSchrift;
  } else {
    float n = pnoise(vec3(vUv * vec2(6.0, 24.0), 5.0), vec3(289.0)) * 0.5 + 0.5;
    float grenze = uAufbau * 1.2 - 0.1;
    float f2 = (1.0 - vUv.y) * 0.25 + n * 0.75;
    a *= smoothstep(grenze + 0.02, grenze - 0.02, f2);
    saum = smoothstep(0.05, 0.0, abs(f2 - grenze)) * step(uAufbau, 0.999);
  }
  if (a < 0.01) discard;
  float hL = texture2D(tKarte, vUv - vec2(uTexel.x, 0.0)).r;
  float hR = texture2D(tKarte, vUv + vec2(uTexel.x, 0.0)).r;
  float hD = texture2D(tKarte, vUv - vec2(0.0, uTexel.y)).r;
  float hU = texture2D(tKarte, vUv + vec2(0.0, uTexel.y)).r;
  vec2 g = vec2(hR - hL, hU - hD) * 0.5 * uRelief;
  vec3 N = normalize(vN - g.x * vT - g.y * vB);
  vec3 V = normalize(cameraPosition - vPos);
  if (dot(N, V) < 0.0) N = -N;
  float kante = tx.g;
  // Material
  vec3 alb; vec3 F0; float rau;
  float fleck = pnoise(vec3(vUv * vec2(9.0, 15.0), 1.0), vec3(289.0)) * 0.5 + 0.5;
  if (uArt < 0.5) {         // geschwärztes Eisen
    alb = vec3(0.105, 0.110, 0.112) * (0.8 + 0.4 * fleck);
    F0 = vec3(0.30, 0.31, 0.32);
    rau = mix(0.58, 0.30, kante) - 0.08 * fleck;
  } else if (uArt < 1.5) {  // Fransen: verbrannter, steifer Stoff mit Eisenstaub
    alb = vec3(0.085, 0.088, 0.090) * (0.75 + 0.5 * fleck);
    F0 = vec3(0.10, 0.105, 0.11);
    rau = mix(0.72, 0.5, kante);
  } else {                  // Schriftzug knochenweiß
    alb = KNOCHEN * (0.86 + 0.14 * fleck) * 0.80;
    F0 = vec3(0.04);
    rau = 0.62;
  }
  float NdV = max(dot(N, V), 1e-3);
  vec3 farbe = vec3(0.0);
  // Mond
  {
    vec3 L = normalize(uMond);
    vec3 H = normalize(L + V);
    float NdL = max(dot(N, L), 0.0);
    vec3 F = F_S(F0, max(dot(H, V), 0.0));
    float spec = D_GGX(max(dot(N, H), 0.0), rau) * 0.25;
    farbe += uMondFarbe * NdL * (alb * (1.0 - F) + F * spec);
  }
  // warmes Fülllicht von rechts (Kerzen der Szene)
  {
    vec3 L = normalize(uFuell);
    vec3 H = normalize(L + V);
    float NdL = max(dot(N, L), 0.0);
    vec3 F = F_S(F0, max(dot(H, V), 0.0));
    farbe += vec3(0.30, 0.17, 0.08) * NdL * (alb * (1.0 - F) + F * D_GGX(max(dot(N, H), 0.0), rau) * 0.25);
  }
  // abgegriffene Kanten: feiner heller Saum aus Mondrichtung
  float saumM = pow(1.0 - NdV, 2.0) * 0.6 + kante * 0.35;
  farbe += uMondFarbe * 0.10 * saumM * max(dot(N, normalize(uMond)) + 0.3, 0.0) * (uArt > 1.5 ? 0.3 : 1.0);
  // Glimmen aus dem Spalt: Linienlicht
  vec3 ab = uSpaltB - uSpaltA;
  float tt = clamp(dot(vPos - uSpaltA, ab) / dot(ab, ab), 0.0, 1.0);
  vec3 Ps = uSpaltA + ab * tt;
  vec3 Ls = Ps - vPos; float ds = length(Ls); Ls /= max(ds, 1e-4);
  float att = uGlimm / (1.0 + (ds / 0.16) * (ds / 0.16));
  {
    vec3 H = normalize(Ls + V);
    float NdL = max(dot(N, Ls), 0.0);
    vec3 F = F_S(F0, max(dot(H, V), 0.0));
    farbe += KARMESIN * 2.2 * att * NdL * (alb * (1.0 - F) * 2.0 + F * D_GGX(max(dot(N, H), 0.0), rau) * 0.3);
  }
  // Umgebung: Teal-Halbkugel und gespiegelte Höhle
  vec3 R = reflect(-V, N);
  vec3 umg = mix(vec3(0.006, 0.010, 0.011), vec3(0.06, 0.085, 0.09), smoothstep(-0.3, 0.9, R.y));
  umg += KARMESIN * 0.35 * att * pow(max(dot(R, Ls), 0.0), 6.0);
  farbe += umg * F_S(F0, NdV) * (1.0 - 0.6 * rau);
  farbe += alb * mix(vec3(0.05, 0.065, 0.065), vec3(0.11, 0.15, 0.15), N.y * 0.5 + 0.5) * (uArt > 1.5 ? 4.2 : 1.0);
  // Schriftzug: vom Glimmen angehaucht
  if (uArt > 1.5) farbe += alb * KARMESIN * 0.5 * uGlimm * smoothstep(0.9, 0.2, abs(vPos.x - uSpaltA.x)) * 0.35;
  // Glut an den zerrissenen Spitzen (gezeichnet, harte Stufen, zurückhaltend)
  float gl = tx.b;
  if (gl > 0.01) {
    float fk = pnoise(vec3(vUv * vec2(30.0, 12.0), uT12 * 0.5), vec3(289.0, 289.0, 4.0)) * 0.5 + 0.5;
    float I = gl * (0.35 + 0.9 * fk) * uGlut;
    vec4 st = stufen(I, 0.02, vec4(0.18, 0.35, 0.62, 0.85), K_DUNKEL, KARMESIN * 1.3, GLUT * 1.4, K_KERN);
    farbe = mix(farbe, st.rgb, st.a);
  }
  // Glutsaum beim Aufbau
  if (saum > 0.0) {
    vec4 st = stufen(saum, 0.03, vec4(0.05, 0.3, 0.6, 0.9), K_DUNKEL, KARMESIN * 1.4, GLUT * 1.5, K_KERN);
    farbe = mix(farbe, st.rgb, st.a);
  }
  farbe *= uHell;
  gl_FragColor = vec4(farbe, a);
}
`;

// ---------------------------------------------------------------- Flamme im Spalt (gezeichnet, A9)
export const FLAMME_VS = /* glsl */`
varying vec2 vL;
void main() { vL = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
export const FLAMME_FS = /* glsl */`
varying vec2 vL;
uniform float uT12, uSpitze, uBreite, uDuck, uSaeule, uNeige, uZuend, uHell, uOffen, uRuhig;
float spaltHB(float y) { return max(0.19 * (1.0 - clamp(y, 0.0, 1.03) / 1.03) - 0.035, 0.004) + 0.12 * uOffen * (1.0 - clamp(y, 0.0, 1.0)); }
float feld(vec2 p) {
  float y0 = 0.05;
  float y1 = y0 + (uSpitze - y0) * uZuend * (1.0 - 0.45 * uDuck) + uSaeule * 1.1;
  float s = (p.y - y0) / max(y1 - y0, 1e-3);
  if (s < -0.05 || s > 1.25) return -1.0;
  float sc = clamp(s, 0.0, 1.0);
  float t = uT12 * (1.0 - uRuhig);
  float w = uBreite * (1.0 + 1.6 * uSaeule) * (1.0 - 0.3 * uDuck) * pow(max(sin(PI * clamp(sc * 0.88 + 0.12, 0.0, 1.0)), 0.0), 0.75) * (1.0 - 0.45 * sc);
  float hb = spaltHB(p.y);
  float amp = clamp(0.7 * (hb - 0.55 * w), 0.0, 0.042) * smoothstep(0.0, 0.22, sc) * (1.0 - 0.7 * uSaeule);
  // S-Kurve, Biegungen wandern nach oben (4 s)
  float cx = amp * sin(TAU * (p.y * 1.2 - t / 4.0) + 0.6) + uNeige * 0.028 * sc * sc;
  float zn = pnoise(vec3(p.x * 40.0, p.y * 7.0 - t * 2.0, t * 0.5), vec3(289.0, 289.0, 4.0));
  float I = 1.0 - abs(p.x - cx) / max(w, 1e-4);
  I += zn * 0.28 * smoothstep(0.25, 1.0, sc);
  // spitze Zungen oben, kleine abreißende Stücke
  I *= smoothstep(1.02, 0.86, s + 0.08 * zn);
  float stueck = pnoise(vec3(p.x * 60.0, p.y * 14.0 - t * 3.0, t * 0.75), vec3(289.0, 289.0, 6.0));
  if (s > 0.95 && s < 1.22) I = max(I, (stueck - 0.45) * 1.2 * smoothstep(0.03, 0.0, abs(p.x - cx)));
  I *= smoothstep(-0.05, 0.03, s);
  return I;
}
void main() {
  float I = feld(vL);
  float w = max(fwidth(I) * 0.8, 1e-4);
  vec4 c = stufen(I, w, vec4(0.02, 0.13, 0.38, 0.84), K_DUNKEL, KARMESIN, K_HELL * 1.15, K_KERN * 0.8);
  float I2 = feld(vL - vec2(0.0045, -0.0035));
  float rm = maske(I2, 0.02, w) * (1.0 - c.a);
  vec4 erg = ueber(vec4(RAND_TEAL, rm * 0.55), c);
  // Funke vor dem Zünden
  float funke = smoothstep(0.014, 0.0, length(vL - vec2(0.0, 0.06))) * step(uZuend, 0.02) * step(0.001, uHell);
  erg = ueber(erg, vec4(K_KERN, funke));
  if (erg.a < 0.004) discard;
  gl_FragColor = vec4(erg.rgb * (1.0 + 0.6 * uSaeule), erg.a * uHell);
}
`;

// Glimmen hinter dem Spalt (weicher Schein, atmet im 4-s-Takt)
export const GLIMM_FS = /* glsl */`
varying vec2 vL;
uniform float uGlimm, uHell, uSaeule;
void main() {
  vec2 p = vL - vec2(0.0, 0.38);
  float r = length(p * vec2(1.0, 0.42));
  float s = exp(-r * r / 0.020) * 0.06 * uGlimm + exp(-r * r / 0.004) * 0.04 * uGlimm;
  s += uSaeule * exp(-abs(vL.x) * 12.0) * smoothstep(3.2, 0.0, vL.y) * 0.6;
  gl_FragColor = vec4(KARMESIN * s * uHell, 1.0);
}
`;

// ---------------------------------------------------------------- Asche-Flocken (Instanzen)
export const ASCHE_VS = /* glsl */`
attribute vec4 aPos;    // xyz Logo-Raum, w Drehung
attribute vec4 aWerte;  // Größe, Leben 0..1, Saat, Glut
varying vec2 vQ; varying vec4 vW;
void main() {
  float g = aWerte.x;
  float c = cos(aPos.w), s = sin(aPos.w);
  vec2 q = position.xy;
  vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y) * g * vec2(1.0, 0.62);
  vQ = q; vW = aWerte;
  vec4 w = modelMatrix * vec4(aPos.xyz + vec3(r, 0.0), 1.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
export const ASCHE_FS = /* glsl */`
varying vec2 vQ; varying vec4 vW;
uniform float uHell;
void main() {
  float leben = vW.y;
  if (leben <= 0.0 || leben >= 1.0) discard;
  vec2 q = vQ * 2.0;
  float r = length(q);
  float an = atan(q.y, q.x);
  float form = 0.62 + 0.22 * sin(an * 3.0 + vW.z * 7.0) + 0.12 * sin(an * 5.0 + vW.z * 3.0);
  float I = 1.0 - r / form;
  if (I < 0.0) discard;
  float rand = 1.0 - smoothstep(0.0, 0.42, I);   // Glutrand außen
  float glut = vW.w * (1.0 - smoothstep(0.35, 0.9, leben));
  vec3 asche = vec3(0.10, 0.10, 0.10) * (0.6 + 0.4 * hash11(vW.z * 91.0));
  float Ig = rand * glut;
  vec4 st = stufen(Ig, 0.02, vec4(0.12, 0.35, 0.65, 0.88), K_DUNKEL, KARMESIN * 1.4, GLUT * 1.6, K_KERN);
  vec3 c = mix(asche, st.rgb, st.a);
  float alpha = smoothstep(0.0, 0.08, leben) * (1.0 - smoothstep(0.7, 1.0, leben));
  gl_FragColor = vec4(c * uHell, alpha * uHell * smoothstep(0.0, 0.08, I));
}
`;

// ---------------------------------------------------------------- dünner Nebel vorn
export const NEBEL_FS = /* glsl */`
varying vec2 vUv;
uniform vec2 uRes; uniform float uT, uHell, uY, uStaerke;
void main() {
  vec2 p = vec2(vUv.x * uRes.x / uRes.y, vUv.y);
  vec2 kreis = vec2(cos(uT * TAU / 8.0), sin(uT * TAU / 8.0));
  float dyb = (vUv.y - uY) / 0.07;
  float band = exp(-dyb * dyb) * 0.8 + smoothstep(0.22, 0.0, vUv.y) * 0.7;
  if (band < 0.004) discard;
  float n = pfbm(vec3(p * vec2(1.6, 4.0) + kreis * vec2(0.5, 0.08), uT / 8.0 * 2.0), vec3(289.0, 289.0, 2.0));
  float a = smoothstep(-0.1, 0.7, n) * band * uStaerke;
  gl_FragColor = vec4(mix(TEAL, NEBELBLAU, 0.45) * 0.55 * uHell, a * 0.32);
}
`;

// ---------------------------------------------------------------- Nachbearbeitung
export const HELL_FS = /* glsl */`
varying vec2 vUv;
uniform sampler2D tBild;
uniform float uSchwelle;
void main() {
  vec3 c = texture2D(tBild, vUv).rgb;
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(uSchwelle, uSchwelle + 0.6, l), 1.0);
}
`;
export const RUNTER_FS = /* glsl */`
varying vec2 vUv;
uniform sampler2D tBild; uniform vec2 uTexel;
void main() {
  vec3 c = texture2D(tBild, vUv).rgb * 4.0;
  c += texture2D(tBild, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(tBild, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tBild, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  c += texture2D(tBild, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}
`;
export const HOCH_FS = /* glsl */`
varying vec2 vUv;
uniform sampler2D tKlein, tGross; uniform vec2 uTexel;
void main() {
  vec3 c = vec3(0.0);
  c += texture2D(tKlein, vUv + uTexel * vec2(-1.0, 0.0)).rgb * 2.0;
  c += texture2D(tKlein, vUv + uTexel * vec2(1.0, 0.0)).rgb * 2.0;
  c += texture2D(tKlein, vUv + uTexel * vec2(0.0, -1.0)).rgb * 2.0;
  c += texture2D(tKlein, vUv + uTexel * vec2(0.0, 1.0)).rgb * 2.0;
  c += texture2D(tKlein, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
  c += texture2D(tKlein, vUv + uTexel * vec2(1.0, -1.0)).rgb;
  c += texture2D(tKlein, vUv + uTexel * vec2(-1.0, 1.0)).rgb;
  c += texture2D(tKlein, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c += texture2D(tKlein, vUv).rgb * 4.0;
  gl_FragColor = vec4(texture2D(tGross, vUv).rgb + c / 16.0, 1.0);
}
`;
export const ENDE_FS = /* glsl */`
varying vec2 vUv;
uniform sampler2D tBild, tSchein;
uniform float uSchein, uImpact, uSchwarz, uKorn, uZeit12, uFlash;
uniform vec2 uRes, uLogo;
void main() {
  vec2 uv = vUv;
  vec2 m = uv - 0.5;
  float rr = dot(m, m);
  vec2 ca = m * rr * 0.010 * (1.0 + 4.0 * uFlash);
  vec3 c;
  c.r = texture2D(tBild, uv - ca).r;
  c.g = texture2D(tBild, uv).g;
  c.b = texture2D(tBild, uv + ca).b;
  vec3 c0 = c;
  c += texture2D(tSchein, uv).rgb * uSchein;
  // Impact-Bilder (Klick): Negativ in Schwarz, Knochenweiß und Karmesin
  if (uImpact > 0.5) {
    float l = dot(min(c0, vec3(2.0)), vec3(0.3, 0.55, 0.15));
    float rotA = smoothstep(0.08, 0.25, c0.r - max(c0.g, c0.b));
    vec2 q = (uv - uLogo) * vec2(uRes.x / uRes.y, 1.0);
    float ang = atan(q.y, q.x) / TAU * 110.0;
    float id = floor(ang);
    float hz = hash11(id + 17.0);
    float fx = abs(fract(ang) - 0.5);
    float rq = length(q);
    float start = 0.12 + hz * 0.5;
    float linie = step(0.5, hz) * step(start, rq) * step(fx, 0.12 * smoothstep(start, start + 0.4, rq));
    if (uImpact < 1.5) {
      c = l > 0.30 ? vec3(0.0) : KNOCHEN;
      c = mix(c, KARMESIN * 1.1, rotA * step(0.30, l));
      c = mix(c, vec3(0.0), linie);
    } else {
      c = l > 0.85 ? vec3(1.0) : (l > 0.10 ? KARMESIN : vec3(0.0));
      c = mix(c, vec3(1.0), linie * 0.0);
    }
  }
  // Farbgebung Nachtgotik: Schatten leicht ins Teal, Lichter warm lassen
  float lum = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(c, c * vec3(0.92, 1.02, 1.03), smoothstep(0.35, 0.0, lum) * 0.6);
  // sanfte Schulter statt hartem Abschneiden
  c = c / (1.0 + max(lum - 1.0, 0.0) * 0.25);
  float v = smoothstep(0.95, 0.30, length(m * vec2(1.0, 0.9)));
  c *= mix(0.62, 1.0, v);
  float k = hash21(floor(gl_FragCoord.xy) + uZeit12 * 17.13) - 0.5;
  c += k * uKorn * (0.4 + 0.6 * smoothstep(0.5, 0.0, lum));
  c *= 1.0 - uSchwarz;
  gl_FragColor = vec4(c, 1.0);
}
`;
