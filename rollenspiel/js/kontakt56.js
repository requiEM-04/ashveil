// Kontakt: Die Kleidung weicht Beinen und Armen aus, jeder Punkt für sich beim Zeichnen. tuch.js rechnet den Stoff auf einem groben Gitter (alle 13 cm ein Punkt),
// dazwischen stach das Bein hindurch, und Arme drückten den Stoff am Rumpf gar nicht ein. Hier entstehen je Bild die Glieder für die Grafikkarte.
// Die Kapseln (Ruhelage, Radien aus der Figur gemessen) stehen in der Datei an der Geometrie der Kleidung (userData.kontakt), Stärke und Luft je Punkt in _LAGE:
// y = Bein, z = Arm, w = Luft (0,25 Millimeter je Schritt). Gerechnet wird in lagen56.js (Spiel, WebGPU) und mit kontaktEinbauen (Bühne im Menü, WebGL).
import * as T from 'drei';

// Aufbau der Werte (vec4): je Beinglied A+Radius, B+Radius, X+Mitte x, Z+Mitte z (Quer- und Vornachse der Ruhelage, mit dem Glied geschwenkt), dann je Armglied A+Radius, B+Radius, zuletzt (Maß, 0, 0, 0)
export const BEINE = 6, ARME = 6, WERTE = BEINE * 4 + ARME * 2 + 1, LUFT = 0.06375;   // LUFT in m bei vollem Byte
const V = new T.Vector3(), I = new T.Matrix4(), rein = n => n.replace(/[\[\].:/]/g, '');
export const NICHTS = { wert: new Float32Array(WERTE * 4) };   // Netze ohne Kapseln: Maß 0, nichts weicht aus

export class Kontakt {
  // netz = Kleidung mit Skelett, liste = [Knochen A, x, y, z, Knochen B, x, y, z, Radius A, Radius B, 0 Bein | 1 Arm]
  constructor(netz, liste) {
    this.netz = netz; this.wert = new Float32Array(WERTE * 4); const kn = {}, inv = {};
    netz.skeleton.bones.forEach((b, i) => { kn[b.name] ||= b; inv[b.name] ||= netz.skeleton.boneInverses[i]; }); this.hueft = kn.Hips;
    const ort = (n, x, y, z) => { n = rein(n); return { b: kn[n], v: new T.Vector3(x, y, z).applyMatrix4(inv[n]) }; };
    this.glieder = liste.map(l => ({ a: ort(l[0], l[1], l[2], l[3]), b: ort(l[4], l[5], l[6], l[7]), ra: l[8], rb: l[9], bein: !l[10], fuss: /Foot/.test(l[0]), mx: (l[1] + l[5]) / 2, mz: (l[3] + l[7]) / 2,
      d0: new T.Vector3(l[5] - l[1], l[6] - l[2], l[7] - l[3]).normalize() })).sort((a, b) => b.bein - a.bein);
    this.achsen = [0, 1, 2].map(i => new T.Vector3(+(i === 0), +(i === 1), +(i === 2)).transformDirection(inv.Hips)); this.H = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  }
  // Einmal je Bild nach allen Bewegungen, die Weltmatrizen der Knochen sind frisch. Die Werte liegen im Raum des Netzes
  bild() {
    const w = this.wert, H = this.H, raum = I.copy(this.netz.matrixWorld).invert(), m = raum.getMaxScaleOnAxis() * this.hueft.matrixWorld.getMaxScaleOnAxis(); let i = 0;
    this.achsen.forEach((a, q) => H[q].copy(a).transformDirection(this.hueft.matrixWorld).transformDirection(raum));
    const ort = (q, r) => { V.copy(q.v).applyMatrix4(q.b.matrixWorld).applyMatrix4(raum); w[i++] = V.x; w[i++] = V.y; w[i++] = V.z; w[i++] = r * m; };
    for (const k of this.glieder) {
      const j = i; ort(k.a, k.ra); ort(k.b, k.rb); if (!k.bein) continue;
      let dx = w[j + 4] - w[j], dy = w[j + 5] - w[j + 1], dz = w[j + 6] - w[j + 2]; const l = Math.hypot(dx, dy, dz) || 1e-6; dx /= l; dy /= l; dz /= l;
      const o = V.set(0, 0, 0).addScaledVector(H[0], k.d0.x).addScaledVector(H[1], k.d0.y).addScaledVector(H[2], k.d0.z), vx = o.y * dz - o.z * dy, vy = o.z * dx - o.x * dz, vz = o.x * dy - o.y * dx, co = o.x * dx + o.y * dy + o.z * dz, h = 1 / Math.max(0.15, 1 + co);
      for (const [e, c] of [[H[0], k.mx], [k.fuss ? H[1] : H[2], k.mz]]) {
        const q = (vx * e.x + vy * e.y + vz * e.z) * h; let x = e.x * co + vy * e.z - vz * e.y + vx * q, y = e.y * co + vz * e.x - vx * e.z + vy * q, z = e.z * co + vx * e.y - vy * e.x + vz * q; const n = Math.hypot(x, y, z) || 1;
        w[i++] = x / n; w[i++] = y / n; w[i++] = z / n; w[i++] = c;
      }
    }
    w[i] = m;
  }
  ruhe() { this.wert[(WERTE - 1) * 4] = 0; }   // fern oder versteckt: nichts weicht aus
}
// Kapseln einer Kleidung, wenn die Datei welche mitbringt
export const kontaktFuer = netz => { const l = netz.geometry.userData.kontakt; return l && netz.skeleton?.bones.some(b => b.name === 'Hips') ? new Kontakt(netz, l) : null; };

// ---------- Bühne im Menü (WebGL) ----------
const GLSL = `attribute vec4 _lage; uniform vec4 kontakt56[${WERTE}];
void ausweichen(inout vec3 P, inout vec3 N, vec3 ruhe) {
  float m = kontakt56[${WERTE - 1}].x, luft = _lage.w * ${LUFT} * m; if (m <= 0. || _lage.y + _lage.z < .008) return; vec3 P0 = P, um = vec3(0.), oN, oD, oB;
  if (_lage.z > .004) for (int i = 0; i < ${ARME}; i++) { vec4 A = kontakt56[${BEINE * 4} + i * 2], B = kontakt56[${BEINE * 4 + 1} + i * 2]; vec3 d = B.xyz - A.xyz, e = P - A.xyz; float t = clamp(dot(e, d) / dot(d, d), 0., 1.); e -= d * t; float r = mix(A.w, B.w, t) + luft * .5, l = length(e); if (l < r && l > 1e-5) P += e * ((r / l - 1.) * _lage.z); }
  if (_lage.y > .004) for (int i = 0; i < ${BEINE}; i++) {
    vec4 A = kontakt56[i * 4], B = kontakt56[i * 4 + 1], X = kontakt56[i * 4 + 2], Z = kontakt56[i * 4 + 3]; vec3 d = B.xyz - A.xyz; float l = length(d); d /= l; vec3 e = P - A.xyz; float a = dot(e, d), t = clamp(a, 0., l), ue = abs(a - t); e -= d * t; float r = mix(A.w, B.w, t / l) + luft;
    vec2 q0 = normalize(ruhe.xz - vec2(X.w, Z.w) + vec2(1e-5)); vec3 n = X.xyz * q0.x + Z.xyz * q0.y; n -= d * dot(n, d); float nl = length(n); n /= max(nl, 1e-4); if (i % 3 == 0) { oN = n; oD = d; oB = B.xyz; } if (ue > r) continue;
    float le = length(e); if (i % 3 == 2) { if (le < r && le > 1e-5) { P += e * ((r / le - 1.) * _lage.y); um = e / le; } continue; } if (nl < .05) continue;
    vec3 g = e - d * dot(e, d); float h = dot(g, n), q = sqrt(max(dot(g, g) - h * h, 0.)), s = (q < r * .7071 ? sqrt(r * r - q * q) : r * 1.41421 - q) - h; if (s <= 0.) continue;
    float tief = (i % 3 == 0 ? .10 : .08) * m, f = (1. - smoothstep(tief, tief * 1.4, s)) * (1. - smoothstep(.25 * r, r, ue)) * smoothstep(.05, .4, nl) * (1. - smoothstep(.95 * r, 1.3 * r, q));
    if (i % 3 == 1) { vec3 v = P - oB; f *= 1. - smoothstep(0., r, -h) * smoothstep(0., .6 * r, dot(v, oN)) * (1. - smoothstep(0., r, dot(v, oD))); }   // stark gebeugtes Knie: Was auf dem Schenkel liegt, liegt nicht unter dem Unterschenkel
    s *= f * _lage.y; P += n * s; um = normalize(g + n * s);
  }
  float k = smoothstep(0., .02 * m, length(P - P0)) * .8; if (k > 0. && dot(um, um) > .5) { N = normalize(N); N = normalize(mix(N, dot(N, um) < 0. ? -um : um, k)); }
}
`;
// Material der Bühne: Ausweichen und die Tiefenlagen aus lagen56.js. werte = Uniform { value: Float32Array } (geteilt je Figur), NICHTS.wert ohne Kapseln
export function kontaktEinbauen(m, werte) {
  if (m.kontakt56) { m.kontakt56.value = werte.value; return; } m.kontakt56 = werte;   // schon eingebaut, nur andere Figur
  const eigen = k => Object.prototype.hasOwnProperty.call(m, k), alt = eigen('onBeforeCompile') ? m.onBeforeCompile : null, name = eigen('customProgramCacheKey') ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (s, r) => {
    alt?.call(m, s, r); s.uniforms.kontakt56 = m.kontakt56;
    s.vertexShader = GLSL + s.vertexShader.replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
#ifdef USE_SKINNING
  vec4 kOrt = bindMatrix * vec4(position, 1.); vec3 kPunkt = (bindMatrixInverse * (boneMatX * kOrt * skinWeight.x + boneMatY * kOrt * skinWeight.y + boneMatZ * kOrt * skinWeight.z + boneMatW * kOrt * skinWeight.w)).xyz; ausweichen(kPunkt, objectNormal, position);
#endif`).replace('#include <skinning_vertex>', `#include <skinning_vertex>
#ifdef USE_SKINNING
  transformed = kPunkt;
#endif`).replace('#include <project_vertex>', `#include <project_vertex>
  { float kL = (floor(_lage.x * 255. + .5) - 128.) / 800., kWeit = length(mvPosition.xyz), kZu = clamp(dot(normalize(transformedNormal), -mvPosition.xyz / kWeit) * 4., 0., 1.);
    vec4 kNah = projectionMatrix * vec4(mvPosition.xyz * (1. - min(abs(kL) * (kL < 0. ? 1. : kZu), kWeit * .5) / kWeit), 1.); gl_Position.z = kNah.z / kNah.w * gl_Position.w; }`)
      // Umgeschlagener Stoff (Kapuze) zeigt seine Rückseite: Der Schatten rechnet sonst hinter den Stoff und die Kapuze wurde schwarz
      .replace('#include <shadowmap_vertex>', 'if (dot(transformedNormal, mvPosition.xyz) > 0.) transformedNormal = -transformedNormal;\n#include <shadowmap_vertex>');
  };
  m.customProgramCacheKey = () => name + '|kontakt56'; m.needsUpdate = true;
}
// Waffe an einer Figur mit Tiefenlagen: rückt rundum so weit vor wie die Hände, sonst läge der Griff hinter den Fingern
const VOR = new WeakMap();
export function waffenLage(geometrie, T3) {
  if (geometrie.attributes._lage) return geometrie; const da = VOR.get(geometrie); if (da) return da; const n = geometrie.attributes.position.count, b = new Uint8Array(n * 4); for (let i = 0; i < n; i++) b[i * 4] = 128 - 60;   // 7,5 cm
  const g = geometrie.clone(); g.setAttribute('_lage', new T3.BufferAttribute(b, 4, true)); VOR.set(geometrie, g); return g;
}
