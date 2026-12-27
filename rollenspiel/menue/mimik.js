// Ein Hauch Mimik für die Figuren 5.6, ohne neue Modelle: Lider, Augäpfel und Brauen werden beim Laden aus der Form des Kopfs gefunden und im
// Shader bewegt. Augäpfel sind eigene kleine Kugelkappen in der Haut, die Haut darüber ist das Lid. Wirkt nur auf der Bühne (nah genug, um es zu sehen).
import * as THREE from '../../vendor/drei.js?v=2.13.1';
const G = 180 / Math.PI, klemm = x => Math.min(1, Math.max(0, x)), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mimikRegler = () => ({ miWert: { value: new THREE.Vector4() }, miZorn: { value: 0 }, miL: { value: new THREE.Vector3() }, miR: { value: new THREE.Vector3() } });   // Wert: Lid, Braue, Gier und Nick der Augen

// Augäpfel: zusammenhängende Kappen von gut 3 cm am Kopf. Gibt { L, R, teil, r } oder null
function augenFinden(geo) {
  const P = geo.attributes.position, n = P.count, ix = geo.index.array, e = new Int32Array(n), ort = new Map(), wurzel = i => { while (e[i] !== i) i = e[i] = e[e[i]]; return i; };
  for (let i = 0; i < n; i++) { const s = Math.round(P.getX(i) * 4000) + ',' + Math.round(P.getY(i) * 4000) + ',' + Math.round(P.getZ(i) * 4000); e[i] = ort.has(s) ? ort.get(s) : (ort.set(s, i), i); }
  for (let i = 0; i < ix.length; i += 3) { const a = wurzel(ix[i]), b = wurzel(ix[i + 1]), c = wurzel(ix[i + 2]), m = Math.min(a, b, c); e[a] = e[b] = e[c] = m; }
  const K = new Map(); for (let i = 0; i < n; i++) { const w = wurzel(i); let k = K.get(w); if (!k) K.set(w, k = { w, n: 0, b: new THREE.Box3() }); k.n++; k.b.expandByPoint(new THREE.Vector3().fromBufferAttribute(P, i)); }
  const aus = {}; for (const k of K.values()) { const g = k.b.getSize(new THREE.Vector3()), m = k.b.getCenter(new THREE.Vector3()); if (k.n < 14 || Math.abs(g.x - g.y) > 0.004 || g.x < 0.028 || g.x > 0.038 || g.z > 0.022 || Math.abs(m.x) < 0.025 || Math.abs(m.x) > 0.06) continue; k.r = g.y / 2; k.m = new THREE.Vector3(m.x, m.y, k.b.max.z - k.r); aus[m.x > 0 ? 'L' : 'R'] = k; }
  return aus.L && aus.R ? { ...aus, wer: i => { const w = wurzel(i); return w === aus.L.w ? 1 : w === aus.R.w ? -1 : 0; } } : null;
}
// Kopf vorbereiten: haut = Netz der Haut, dazu Netze, deren Brauen mitgehen (Haar). u: mimikRegler, je Hülle ein eigener Satz
export function mimikAn(netze, u) {
  const haut = netze.find(o => o.name === 'Haut'), A = haut && augenFinden(haut.geometry); if (!A) return false; u.miL.value.copy(A.L.m); u.miR.value.copy(A.R.m);
  for (const o of netze) {
    if (o.name !== 'Haut' && o.name !== 'Haar') continue; const P = o.geometry.attributes.position, lid = new Float32Array(P.count * 4), brau = new Float32Array(P.count * 2), d = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      if (P.getY(i) < A.L.m.y - 0.06) continue; const E = P.getX(i) > 0 ? A.L : A.R, vz = P.getX(i) > 0 ? 1 : -1, R = E.r; d.fromBufferAttribute(P, i).sub(E.m); const l = d.length();
      if (o === haut && A.wer(i)) { lid[i * 4 + 3] = A.wer(i); continue; }
      const az = Math.atan2(d.x, d.z) * G, el = Math.atan2(d.y, Math.hypot(d.x, d.z)) * G;
      if (d.z > 0 && l > R * 0.8 && l < R * 2.1) {   // Oberlid rutscht über den Augapfel hinab, Unterlid kommt ein wenig entgegen
        const seite = 1 - glatt(40, 74, Math.abs(az)), f = el > -6 ? (1 - glatt(14, 60, el)) * seite * -36 : (1 - glatt(-34, -62, el)) * glatt(-14, -24, el) * seite * 5;
        if (Math.abs(f) > 0.05) { const e2 = (el + f) / G, r2 = Math.max(l, R * (1 + 0.07 * Math.min(1, Math.abs(f) / 18))), a2 = az / G; lid[i * 4] = Math.sin(a2) * Math.cos(e2) * r2 - d.x; lid[i * 4 + 1] = Math.sin(e2) * r2 - d.y; lid[i * 4 + 2] = Math.cos(a2) * Math.cos(e2) * r2 - d.z; }
      }
      const h = d.y / R, x = d.x * vz / R; if (d.z > -R * 1.2 && h > 0.7 && h < 4.2) { const b = glatt(0.7, 1.6, h) * (1 - glatt(2.4, 4.2, h)) * (1 - glatt(2.0, 3.0, Math.abs(x))); brau[i * 2] = b; brau[i * 2 + 1] = b * (1 - glatt(-1.6, 1.0, x)) * vz; }
    }
    o.geometry.setAttribute('miLid', new THREE.BufferAttribute(lid, 4)); o.geometry.setAttribute('miBrau', new THREE.BufferAttribute(brau, 2));
    for (const m of [].concat(o.material)) einbauen(m, u);
  }
  return true;
}
function einbauen(m, u) {
  if (m.userData.mimik) return; m.userData.mimik = 1; const eigen = k => Object.prototype.hasOwnProperty.call(m, k), alt = eigen('onBeforeCompile') ? m.onBeforeCompile : null, name = eigen('customProgramCacheKey') ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (s, r) => {
    alt?.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 miLid; attribute vec2 miBrau; uniform vec4 miWert; uniform float miZorn; uniform vec3 miL, miR;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
  if (abs(miLid.w) > .5) { vec3 c = miLid.w > 0. ? miL : miR, d = transformed - c; float a = miWert.z, b = -miWert.w; d = vec3(d.x, d.y * cos(b) - d.z * sin(b), d.y * sin(b) + d.z * cos(b)); d = vec3(d.x * cos(a) + d.z * sin(a), d.y, d.z * cos(a) - d.x * sin(a)); transformed = c + d; }
  else transformed += miLid.xyz * miWert.x + vec3(-miBrau.y * miZorn * .0022, miBrau.x * miWert.y * .0042 - abs(miBrau.y) * miZorn * .0040, abs(miBrau.y) * miZorn * .0012);`);
  };
  m.customProgramCacheKey = () => name + '-mimik'; m.needsUpdate = true;
}
