// Akt I · Die Elbfurt · Insel 1 „Lager und Waldweg“ (Belagerungslager, Hohlweg, Lichtung, bis ans Südufer der Furt).
// Daten aus Blender/Werkzeug (modelle/elbfurt/): hoehe.r16 (Uint16, 1 m), boden_maske.png (0,5 m: r Weg/Schlamm, g Gras,
// b Waldboden, a Ufer/Kies), insel1.json (Plätze, Kollisionsformen, Marker), je Bausatz-Teil eine GLB.
// Gleiche Schnittstelle wie lichtung.js, dazu laden() vorher (Höhe muss für hoehe() synchron da sein) und bild(dt) je Bild.
// Koordinaten wie im Level-Plan: x Ost, z Süd, Mitte der Region = 0. Fehlt eine GLB, steht an ihrem Platz eine schlichte Form.
import * as T from 'drei';
import { festeSaeule, festerQuader, R } from './physik.js?v=n0.86';
import { Wald } from './wald.js?v=n0.86';
import { feuerKoerper } from './kampf/feuer.js?v=n0.86';

const ORDNER = new URL('../../modelle/elbfurt/', import.meta.url).href;
const TEXTUREN = new URL('../texturen/', import.meta.url).href;

export const TITEL = 'Belagerungslager', UNTER = 'Akt I · Elbfurt 1574 · Lager und Waldweg (Entwurf)';
export const BODEN_TON = 'erde';
export const NACHT_HELL = 3.0;
export const START = new T.Vector3(47.5, 1, 124.5);   // y kommt aus laden()
export const START_BLICK = 0.95;                       // Kamera nach Nordwesten: Zelte, dahinter über dem Fluss der Klosterberg

let D = null, HQ = null, MASKE = null;

// ---------- Laden (vor gelaendeBauen) ----------
export async function laden() {
  const [json, roh, maske] = await Promise.all([
    fetch(ORDNER + 'insel1.json').then(r => { if (!r.ok) throw new Error('insel1.json ' + r.status); return r.json(); }),
    fetch(ORDNER + 'hoehe.r16').then(r => { if (!r.ok) throw new Error('hoehe.r16 ' + r.status); return r.arrayBuffer(); }),
    new T.TextureLoader().loadAsync(ORDNER + 'boden_maske.png'),
  ]);
  D = json;
  const h = D.hoehe, u = new Uint16Array(roh);       // little-endian (alle üblichen Geräte)
  if (u.length !== h.nx * h.nz) throw new Error('hoehe.r16 hat ' + u.length + ' statt ' + h.nx * h.nz + ' Werte');
  HQ = new Float32Array(u.length);
  const k = (h.hmax - h.hmin) / 65535;
  for (let i = 0; i < u.length; i++) HQ[i] = h.hmin + u[i] * k;
  maske.flipY = false; maske.colorSpace = T.NoColorSpace; maske.generateMipmaps = true;
  maske.wrapS = maske.wrapT = T.ClampToEdgeWrapping;
  MASKE = maske;
  START.fromArray(D.marker.start.p);
}

// Bodenhöhe (bilinear, gleich wie das Werkzeug)
export function hoehe(x, z) {
  if (!HQ) return 0;
  const h = D.hoehe, fx = (x - h.x0) / h.raster, fz = (z - h.z0) / h.raster;
  const i = Math.max(0, Math.min(h.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(h.nz - 2, Math.floor(fz)));
  const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fz - j)), n = h.nx;
  return HQ[j * n + i] * (1 - u) * (1 - v) + HQ[j * n + i + 1] * u * (1 - v) + HQ[(j + 1) * n + i] * (1 - u) * v + HQ[(j + 1) * n + i + 1] * u * v;
}

// Boden-Rauschen einmal beim Laden in eine Textur backen (statt vier Rausch-Funktionen je Bildpunkt, Messung 13.12.: Boden-Shader
// kostete ~40 % der Bildzeit). Gleiche Gradienten, Glättung und Skalierung wie mx_fractal_noise_float, Gitter mit Umlauf,
// je Kanal eigene Periode: R grob (8 Zellen, 3 Oktaven), G mittel, B fein, A Korn (je 16 Zellen, 2 Oktaven); ~0,3 s bei 512²
function bodenRauschen(n = 512) {
  const perm = new Uint8Array(512);
  let saat = 1574;
  const zufall = () => ((saat = (saat * 16807) % 2147483647) / 2147483647);
  const p0 = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [p0[i], p0[j]] = [p0[j], p0[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p0[i & 255];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : (h === 12 || h === 14 ? x : z); return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const perlin = (x, y, z, P, s) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z;
    const u = fade(fx), v = fade(fy), w = fade(fz);
    const xi = ((X % P) + P) % P, xj = (xi + 1) % P, yi = ((Y % P) + P) % P, yj = (yi + 1) % P, zi = (Z + s) & 255, zj = (Z + 1 + s) & 255;
    const h = (a, b, c) => perm[perm[perm[a] + b] + c];
    return 0.982 * lerp(
      lerp(lerp(grad(h(xi, yi, zi), fx, fy, fz), grad(h(xj, yi, zi), fx - 1, fy, fz), u), lerp(grad(h(xi, yj, zi), fx, fy - 1, fz), grad(h(xj, yj, zi), fx - 1, fy - 1, fz), u), v),
      lerp(lerp(grad(h(xi, yi, zj), fx, fy, fz - 1), grad(h(xj, yi, zj), fx - 1, fy, fz - 1), u), lerp(grad(h(xi, yj, zj), fx, fy - 1, fz - 1), grad(h(xj, yj, zj), fx - 1, fy - 1, fz - 1), u), v), w);
  };
  // je Kanal: Perioden (Gitterzellen je Kachel), Oktaven, z wie im alten Shader
  const KANAL = [[8, 3, 0.3], [16, 2, 2.1], [16, 2, 1.7], [16, 2, 0.9]];
  const daten = new Uint8Array(n * n * 4);
  for (let k = 0; k < 4; k++) {
    const [P, okt, z0] = KANAL[k];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let v = 0, amp = 1, f = 1;
      for (let o = 0; o < okt; o++) { v += amp * perlin(i / n * P * f, j / n * P * f, z0 * f, P * f, k * 61 + o * 17); amp *= 0.5; f *= 2; }
      daten[(j * n + i) * 4 + k] = Math.max(0, Math.min(255, Math.round((v / 2 + 0.5) * 255)));
    }
  }
  return daten;
}

// ---------- Boden-Material: Masken mischen Waldboden, Gras, Schlamm, Kies; steil = Fels ----------
function bodenMaterial(stufe) {
  const { positionWorld, normalWorld, mix, color, smoothstep, vec2, float, texture, bumpMap, max } = T.TSL;
  // Anisotrope Filterung je Stufe: sie ist der teuerste Teil des Boden-Shaders (Messung 13.12., Software-Grafik: 8 → 1 = +30 % Bilder/s);
  // Maske und Rauschen sind weich genug für Mipmaps allein
  const aniso = stufe === 'hoch' ? 8 : stufe === 'mittel' ? 4 : 2;
  MASKE.anisotropy = stufe === 'hoch' ? 4 : 1;
  const lade = (name, farbe) => {
    const t = new T.TextureLoader().load(TEXTUREN + name);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso;
    if (farbe) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const laubT = lade('waldboden_farbe.jpg', true), hoeheT = lade('waldboden_hoehe.jpg', false);
  const M = D.maske, nxm = (D.hoehe.nx - 1) * (D.hoehe.raster / M.raster) + 1, nzm = (D.hoehe.nz - 1) * (D.hoehe.raster / M.raster) + 1;
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  const p = positionWorld.xz;
  // Maske: Texelmitte i liegt bei x0 + i·raster
  const uvM = vec2(p.x.sub(M.x0).div(M.raster).add(0.5).div(nxm), p.y.sub(M.z0).div(M.raster).add(0.5).div(nzm));
  const mk = texture(MASKE, uvM);
  const KACHEL = 2.6;
  const uv1 = p.div(KACHEL);
  const uv2 = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8))).div(KACHEL * 1.73).add(0.37);
  // Rauschen aus der gebackenen Textur, gleiche Frequenzen wie vorher (Kachel = Periode / Frequenz: 178 m, 100 m, 23 m, 2,9 m)
  const RN = 512, rauschT = new T.DataTexture(bodenRauschen(RN), RN, RN);
  rauschT.wrapS = rauschT.wrapT = T.RepeatWrapping; rauschT.magFilter = T.LinearFilter; rauschT.minFilter = T.LinearMipmapLinearFilter;
  rauschT.generateMipmaps = true; rauschT.needsUpdate = true;
  const rausch = (frequenz, periode, kanal) => texture(rauschT, p.mul(frequenz / periode))[kanal].sub(0.5).mul(2);
  const gross = rausch(0.045, 8, 'r'), mittel = rausch(0.16, 16, 'g'), fein = rausch(0.7, 16, 'b'), korn = rausch(5.5, 16, 'a');
  const steil = float(1).sub(normalWorld.y);
  // Waldboden (wie Lichtung): Laub in zwei Lagen, Moos, feucht/dunkel
  const laub = mix(texture(laubT, uv1).rgb, texture(laubT, uv2).rgb, smoothstep(-0.12, 0.12, mittel));
  let wald = laub.mul(mix(float(0.78), float(1.05), smoothstep(-0.3, 0.35, gross)));
  const moos = smoothstep(0.08, 0.38, gross.negate()).mul(smoothstep(-0.2, 0.3, fein).mul(0.5).add(0.45));
  wald = mix(wald, color('#1c2619').mul(fein.mul(0.3).add(0.9)), moos.mul(0.8));
  // Gras der Aue im Spätherbst: trocken, oliv bis strohig, dunkle Büschel
  const gras = mix(color('#2d3320'), color('#4f4c31'), smoothstep(-0.35, 0.45, mittel.add(fein.mul(0.5)))).mul(korn.mul(0.25).add(0.92));
  // Schlamm und Weg: zertrampelt, Pfützen dunkel und glatt
  const nass = smoothstep(0.18, 0.34, mittel.add(fein.mul(0.35)));
  const schlamm = mix(color('#3a2e22'), color('#271d15'), smoothstep(-0.3, 0.4, gross.add(korn.mul(0.2)))).mul(mix(float(1), float(0.55), nass));
  // Ufer und Kies: graubraune Kiesel, am Wasser nass
  const kies = mix(color('#4d4840'), color('#2f2c28'), smoothstep(-0.2, 0.25, korn)).mul(fein.mul(0.2).add(0.9));
  const amWasser = float(1).sub(smoothstep(D.marker.wasser.y + 0.15, D.marker.wasser.y + 1.1, positionWorld.y));
  const kiesNass = mix(kies, kies.mul(0.55), amWasser);
  let c = mix(wald, gras, mk.g);
  c = mix(c, schlamm, mk.r);
  c = mix(c, kiesNass, mk.a);
  c = mix(c, color('#34342f').mul(fein.mul(0.22).add(0.92)), smoothstep(0.12, 0.34, steil));
  m.colorNode = c;
  m.roughnessNode = mix(float(0.92).add(fein.mul(0.05)), float(0.42), max(mk.r.mul(nass), mk.a.mul(amWasser)).mul(0.9));
  if (stufe !== 'leicht') m.normalNode = bumpMap(texture(hoeheT, uv1), float(0.03).mul(mk.b.mul(0.8).add(0.2)).mul(float(1).sub(moos.mul(0.6))));
  return m;
}

// Wasser der Elbe: dunkel, leicht spiegelnd, träge Wellen
function wasserMaterial() {
  const { positionWorld, mix, color, mx_fractal_noise_float, vec3, time, float } = T.TSL;
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.1, metalness: 0 });
  const p = positionWorld.xz;
  const w = mx_fractal_noise_float(vec3(p.x.mul(0.08).add(time.mul(0.05)), p.y.mul(0.35), time.mul(0.03)), 3, 2.0, 0.5);
  m.colorNode = mix(color('#071214'), color('#10272a'), w.mul(0.5).add(0.5));
  m.roughnessNode = float(0.08).add(w.abs().mul(0.12));
  return m;
}

// ---------- Gelände-Kacheln (höchstens 256 × 256 Felder) aus der Höhenkarte, Normalen aus der Höhe ----------
function kachel(i0, i1, j0, j1) {
  const h = D.hoehe, n = h.nx, w = i1 - i0 + 1, d = j1 - j0 + 1;
  const pos = new Float32Array(w * d * 3), nor = new Float32Array(w * d * 3), idx = new Uint32Array((w - 1) * (d - 1) * 6);
  const H = (i, j) => HQ[Math.max(0, Math.min(h.nz - 1, j)) * n + Math.max(0, Math.min(n - 1, i))];
  let k = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++, k++) {
    pos[k * 3] = h.x0 + i * h.raster; pos[k * 3 + 1] = H(i, j); pos[k * 3 + 2] = h.z0 + j * h.raster;
    const nx = H(i - 1, j) - H(i + 1, j), nz = H(i, j - 1) - H(i, j + 1), ny = 2 * h.raster, l = Math.hypot(nx, ny, nz);
    nor[k * 3] = nx / l; nor[k * 3 + 1] = ny / l; nor[k * 3 + 2] = nz / l;
  }
  k = 0;
  for (let j = 0; j < d - 1; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, b = a + 1, c = a + w, e = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = e;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// Kollision des Bodens: festes Dreiecksnetz im selben 1-m-Raster wie die Grafik (innere Kanten ausgeglichen, sonst hakt
// die Kapsel). Ein Rapier-Höhenfeld wäre billiger, ließ die Kapsel in der Probe aber an manchen Stellen durchfallen.
function bodenKollision(welt) {
  const h = D.hoehe, n = h.nx, pos = new Float32Array(h.nx * h.nz * 3), idx = new Uint32Array((h.nx - 1) * (h.nz - 1) * 6);
  for (let j = 0, k = 0; j < h.nz; j++) for (let i = 0; i < n; i++, k++) { pos[k * 3] = h.x0 + i * h.raster; pos[k * 3 + 1] = HQ[k]; pos[k * 3 + 2] = h.z0 + j * h.raster; }
  for (let j = 0, k = 0; j < h.nz - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, e = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = e;
  }
  const f = R.TriMeshFlags ? R.TriMeshFlags.FIX_INTERNAL_EDGES : undefined;
  const desc = f != null ? R.ColliderDesc.trimesh(pos, idx, f) : R.ColliderDesc.trimesh(pos, idx);
  return welt.createCollider(desc.setFriction(0.8));
}

// ---------- Bausatz-Teile: eine GLB (lager.glb) mit einem Knoten je Art, alle Plätze als InstancedMesh; fehlt ein Knoten: schlichte Form ----------
const ERSATZ_FARBE = { zelt: '#6b6253', holz: '#3b2d22', eisen: '#2b2b2a', erde: '#3a3026', stroh: '#7a6a45', tuch: '#5e1a1f' };
function ersatzForm(art, formen) {
  const f = formen[0];
  if (art === 'zelt_glocke') { const g = new T.ConeGeometry(2.45, 3.6, 18, 1); g.translate(0, 1.8, 0); return [g, ERSATZ_FARBE.zelt]; }
  if (art.startsWith('zelt')) { const g = new T.CylinderGeometry(0.01, f.halb[0] * 1.15, f.halb[2] * 2, 3, 1); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI); g.scale(1, 1.6, 1); g.translate(0, f.halb[1] * 0.95, 0); return [g, ERSATZ_FARBE.zelt]; }
  const farbe = art === 'fahne' ? ERSATZ_FARBE.tuch : art === 'strohballen' ? ERSATZ_FARBE.stroh : ['feldschlange', 'kugeln', 'laterne'].includes(art) ? ERSATZ_FARBE.eisen : art === 'schanzkorb' ? '#4a3a26' : ERSATZ_FARBE.holz;
  if (f.art === 'zyl') { const g = new T.CylinderGeometry(f.r, f.r, f.h, 12); g.translate(0, f.h / 2, 0); return [g, farbe]; }
  const g = new T.BoxGeometry(f.halb[0] * 2, f.halb[1] * 2, f.halb[2] * 2); g.translate(...f.mitte); return [g, farbe];
}

function netzeAus(knoten) {
  const out = [];
  knoten.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(knoten.matrixWorld).invert();
  knoten.traverse(o => { if (o.isMesh && o.visible && !/^koll|^marker/i.test(o.name)) out.push({ geo: o.geometry, mat: o.material, m: inv.clone().multiply(o.matrixWorld), name: o.name }); });
  return out;
}

const _m = new T.Matrix4(), _m2 = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
// Je Art zwei Detailstufen (Knoten <art> und <art>_LOD1); welche Instanz in welche Stufe kommt, entscheidet lagerLod() nach Abstand
const LAGER = [];
function instanzen(netze, anzahl, gruppe, schatten) {
  return netze.map(n => {
    const im = new T.InstancedMesh(n.geo, n.mat, anzahl);
    im.castShadow = schatten; im.receiveShadow = true;
    im.userData.m = n.m; im.frustumCulled = false; im.count = 0;
    gruppe.add(im);
    return im;
  });
}
async function teileBauen(gruppe, welt, loader, schatten) {
  const arten = [...new Set(D.teile.map(t => t.art))];
  const fehlen = [];
  let lager = null;
  try { lager = (await loader.loadAsync(ORDNER + 'lager.glb')).scene; }
  catch (e) { console.warn('Elbfurt: lager.glb fehlt', e); }
  for (const art of arten) {
    const liste = D.teile.filter(t => t.art === art);
    const k0 = lager?.getObjectByName(art), k1 = lager?.getObjectByName(art + '_LOD1');
    let n0, n1 = null;
    if (k0) { n0 = netzeAus(k0); if (k1) n1 = netzeAus(k1); }
    else { fehlen.push(art); const [g, farbe] = ersatzForm(art, D.formen[art]); n0 = [{ geo: g, mat: new T.MeshStandardMaterial({ color: farbe, roughness: 0.9 }), m: new T.Matrix4() }]; }
    const stufen = [instanzen(n0, liste.length, gruppe, schatten)];
    stufen.push(n1 ? instanzen(n1, liste.length, gruppe, false) : stufen[0]);
    LAGER.push({ liste, stufen });
  }
  lagerLod(new T.Vector3(), true);
  if (fehlen.length) console.info('Elbfurt: noch ohne Modell (schlichte Form):', fehlen.join(', '));
}
let lodNah = 45, lodMal = 0;
const lodLetzt = new T.Vector3(1e9, 0, 0);
function lagerLod(kp, sofort = false) {
  if (!LAGER.length) return;
  if (!sofort && (lodMal += 1) % 15 && lodLetzt.distanceToSquared(kp) < 25) return;
  lodLetzt.copy(kp);
  const N2 = lodNah * lodNah;
  for (const { liste, stufen } of LAGER) {
    const gleich = stufen[0] === stufen[1], n = [0, 0];
    for (const t of liste) {
      const k = gleich ? 0 : ((t.x - kp.x) ** 2 + (t.z - kp.z) ** 2 < N2 ? 0 : 1);
      _m.compose(_p.set(t.x, t.y, t.z), _q.setFromAxisAngle(Y, t.dreh), _s.setScalar(t.gr));
      for (const im of stufen[k]) im.setMatrixAt(n[k], _m2.multiplyMatrices(_m, im.userData.m));
      n[k]++;
    }
    stufen.forEach((ims, k) => { if (gleich && k) return; for (const im of ims) { im.count = n[k]; im.instanceMatrix.needsUpdate = true; } });
  }
}

function teileKollision(welt) {
  for (const t of D.teile) for (const f of D.formen[t.art]) {
    const gr = t.gr;
    _q.setFromAxisAngle(Y, t.dreh);
    const v = new T.Vector3(...(f.mitte || [0, 0, 0])).multiplyScalar(gr).applyQuaternion(_q);
    if (f.art === 'zyl') festeSaeule(welt, { x: t.x + v.x, y: t.y + f.h * gr / 2, z: t.z + v.z }, f.h * gr / 2, f.r * gr);
    else {
      festerQuader(welt, { x: t.x + v.x, y: t.y + v.y, z: t.z + v.z }, { x: f.halb[0] * gr, y: f.halb[1] * gr, z: f.halb[2] * gr }, _q);
    }
  }
}

// Unsichtbare Wände entlang der Grenze (dazu Fluss, Waldhang, Palisade und Schlagbäume als sichtbare Gründe)
function grenzWaende(welt) {
  const g = D.marker.grenze;
  for (let k = 0; k < g.length; k++) {
    const [ax, az] = g[k], [bx, bz] = g[(k + 1) % g.length];
    const lang = Math.hypot(bx - ax, bz - az), mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const y = Math.min(hoehe(ax, az), hoehe(bx, bz), hoehe(mx, mz));
    _q.setFromAxisAngle(Y, Math.atan2(-(bz - az), bx - ax));
    festerQuader(welt, { x: mx, y: y + 4, z: mz }, { x: lang / 2 + 0.3, y: 6, z: 0.3 }, _q);
  }
}

function waldKollision(welt) {
  const W = D.wald;
  for (const b of W.baeume) festeSaeule(welt, { x: b.x, y: b.y + 4 * b.gr, z: b.z }, 4 * b.gr, b.koll);
  for (const f of W.felsen) welt.createCollider(R.ColliderDesc.ball(f.koll).setTranslation(f.x, f.y + f.koll * 0.35, f.z));
  for (const h of W.holz) {
    if (h.art.startsWith('stumpf')) festeSaeule(welt, { x: h.x, y: h.y + 0.6 * h.gr, z: h.z }, 0.6 * h.gr, 0.55 * h.gr);
    if (h.art === 'liegestamm') {
      _q.setFromAxisAngle(Y, h.dreh);
      welt.createCollider(R.ColliderDesc.cuboid(4.4 * h.gr, 0.42 * h.gr, 0.45 * h.gr).setTranslation(h.x, h.y + 0.42 * h.gr, h.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }));
    }
  }
}

// Ersatz, falls der Wald-Bausatz nicht lädt
function waldErsatz(gruppe) {
  const B = D.wald.baeume, stamm = new T.InstancedMesh(new T.CylinderGeometry(0.35, 0.5, 9, 7).translate(0, 4.5, 0), new T.MeshStandardMaterial({ color: '#241c16', roughness: 0.95 }), B.length);
  const krone = new T.InstancedMesh(new T.IcosahedronGeometry(3.4, 1).translate(0, 10.5, 0), new T.MeshStandardMaterial({ color: '#16241a', roughness: 0.9, flatShading: true }), B.length);
  B.forEach((b, k) => { _m.compose(_p.set(b.x, b.y, b.z), _q.setFromAxisAngle(Y, b.dreh), _s.setScalar(b.gr)); stamm.setMatrixAt(k, _m); krone.setMatrixAt(k, _m); });
  for (const m of [stamm, krone]) { m.castShadow = m.receiveShadow = true; gruppe.add(m); }
}

// ---------- Kulisse jenseits der Grenze (kulisse.glb in Weltlage, ohne Kollision und Schatten) ----------
async function kulisseLaden(gruppe, loader) {
  const K = D.marker.kulisse;
  if (!K) return;
  try {
    const s = (await loader.loadAsync(ORDNER + K.datei)).scene;
    s.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    s.updateMatrixWorld(true);
    s.matrixAutoUpdate = false;
    gruppe.add(s);
  } catch (e) { console.warn('Elbfurt: kulisse.glb fehlt', e); }
}

// Weiche Leuchttextur: quer gaußförmig, längs Verlauf (Säule) oder rund (Glut am Leuchtfeuer)
function leuchtTextur(art) {
  const w = 64, h = art === 'rund' ? 64 : 256, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), bild = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w - 0.5, v = (y + 0.5) / h;                    // v = 0 oben … 1 unten
    let a;
    if (art === 'rund') { const r = Math.hypot(u, v - 0.5) * 2; a = Math.exp(-r * r * 4.5) * (1 - Math.min(1, r)); }
    else { const quer = Math.exp(-(u * u) / 0.018), laengs = Math.pow(v, 1.6) * (v > 0.96 ? (1 - v) / 0.04 * 0.6 + 0.4 : 1); a = quer * laengs; }
    const i = (y * w + x) * 4; bild.data[i] = bild.data[i + 1] = bild.data[i + 2] = Math.round(a * 255); bild.data[i + 3] = 255;
  }
  g.putImageData(bild, 0, 0);
  return new T.CanvasTexture(c);
}
const leuchtMat = (tex, farbe, op) => new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: op, alphaMap: tex, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
// Rote Säule über der Apsis (Höllentor): von überall sichtbar, darum ohne Nebel; Flächen drehen sich zur Kamera (um die Hochachse)
function saeuleBauen(gruppe, S, mitLicht) {
  const tex = leuchtTextur('saeule');
  const flaechen = [[10, '#e8505a', 0.95], [38, '#9e1c26', 0.65]].map(([breit, farbe, op]) => {
    const m = new T.Mesh(new T.PlaneGeometry(breit, S.hoehe), leuchtMat(tex, farbe, op));
    m.position.set(S.p[0], S.p[1] + S.hoehe / 2 - 2, S.p[2]); m.renderOrder = 5; m.frustumCulled = false;
    gruppe.add(m);
    return m;
  });
  // rotes Licht auf die Klosterruine nur auf „hoch“ (fern vom Lager, die Säule selbst leuchtet ohne Licht)
  const licht = mitLicht ? new T.PointLight('#c4222e', 40, 75, 1.4) : null;
  if (licht) { licht.position.set(S.p[0], S.p[1] + 7, S.p[2]); gruppe.add(licht); }
  return { flaechen, grund: flaechen.map(f => f.material.opacity), licht, lichtGrund: licht?.intensity ?? 0, p: S.p };
}
// Glut über einem fernen Feuer (Leuchtfeuer am Brückenturm), durch den Nebel sichtbar
function glutBauen(gruppe, p, gr = 7) {
  const m = new T.Mesh(new T.PlaneGeometry(gr, gr), leuchtMat(leuchtTextur('rund'), '#ff9a4a', 0.75));
  m.position.set(p[0], p[1] + 0.6, p[2]); m.renderOrder = 5; m.frustumCulled = false;
  gruppe.add(m);
  return m;
}

// Kachelbares Rauschen für den Flussnebel (Gitterwerte mit Umlauf, drei Oktaven)
function nebelTextur(n = 256) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), bild = g.createImageData(n, n);
  let saat = 1574;
  const zufall = () => ((saat = (saat * 16807) % 2147483647) / 2147483647);
  const okt = [8, 16, 32].map(k => ({ k, w: Array.from({ length: k * k }, zufall) }));
  const weich = t => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, s = 0, amp = 1;
    for (const { k, w } of okt) {
      const fx = x / n * k, fy = y / n * k, ix = Math.floor(fx), iy = Math.floor(fy), tx = weich(fx - ix), ty = weich(fy - iy);
      const a = w[(iy % k) * k + ix % k], b = w[(iy % k) * k + (ix + 1) % k], cc = w[((iy + 1) % k) * k + ix % k], d = w[((iy + 1) % k) * k + (ix + 1) % k];
      v += amp * ((a * (1 - tx) + b * tx) * (1 - ty) + (cc * (1 - tx) + d * tx) * ty); s += amp; amp *= 0.5;
    }
    const a = Math.max(0, Math.min(1, (v / s - 0.38) * 2.4)) * 255, i = (y * n + x) * 4;
    bild.data[i] = bild.data[i + 1] = bild.data[i + 2] = a; bild.data[i + 3] = 255;
  }
  g.putImageData(bild, 0, 0);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
function nebelBauen(gruppe, N, lagen = 3) {
  const basis = nebelTextur(), breit = N.x[1] - N.x[0], tief = N.z[1] - N.z[0];
  return N.lagen.slice(0, lagen).map((dy, k) => {
    const tex = basis.clone(); tex.needsUpdate = true;
    tex.repeat.set(breit / (90 + k * 30), tief / (70 + k * 20));
    const m = new T.Mesh(new T.PlaneGeometry(breit, tief).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: '#7d8b8a', transparent: true, opacity: [0.32, 0.22, 0.13][k] ?? 0.12, alphaMap: tex, depthWrite: false }));
    m.position.set((N.x[0] + N.x[1]) / 2, N.y + dy, (N.z[0] + N.z[1]) / 2);
    m.renderOrder = 4; m.frustumCulled = false;
    gruppe.add(m);
    return { tex, vx: 0.004 + k * 0.003, vz: 0.0015 * (k % 2 ? -1 : 1) };
  });
}

// ---------- Ferne Bäume (Stufe 2): ab „fernAb“ Metern zeichnet die Karte die Waldbäume selbst, mit stark vereinfachtem Holz
// (modelle/elbfurt/wald_fern.glb, ohne Bilder: Materialien kommen von den geladenen Wald-Bäumen, gleicher Name). Die Wald-Klasse
// bekommt dafür nur die nahen Bäume in ihre Liste. Messung 13.12.: Wald ~30 % der Bildzeit; Holz der Stufe 1 hat 2,4–2,9k Dreiecke
// je Baum, fern 0,4–0,5k (Laub-Karten bleiben gleich, sie tragen den Umriss).
function fernBauen(wald, gruppe, gltf) {
  if (!gltf) return null;
  const sorten = [];
  for (const [sorte, S] of Object.entries(wald.sorten)) {
    const knoten = gltf.scene.getObjectByName(sorte + '_fern'), vorbild = S.stufen[1]?.length ? S.stufen[1] : S.stufen[0];
    if (!knoten || !S.liste.length || !vorbild?.length) continue;
    knoten.updateMatrixWorld(true);
    const inv = knoten.matrixWorld.clone().invert(), netze = [];
    knoten.traverse(o => {
      if (!o.isMesh) return;
      const v = vorbild.find(m => m.material.name === o.material.name);
      if (!v) return;
      const im = new T.InstancedMesh(o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)), v.material, S.liste.length);
      im.count = 0; im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
      gruppe.add(im); netze.push(im);
    });
    if (netze.length) sorten.push({ S, alle: S.liste, netze });
  }
  return sorten.length ? sorten : null;
}
function fernVerteilen(fern, kp, fernAb) {
  const F2 = fernAb * fernAb;
  for (const f of fern) {
    const nah = [];
    let k = 0;
    for (const b of f.alle) {
      if ((b.x - kp.x) ** 2 + (b.z - kp.z) ** 2 < F2) { nah.push(b); continue; }
      _m.compose(_p.set(b.x, b.y, b.z), _q.setFromAxisAngle(Y, b.dreh), _s.set(b.gr, b.gr, b.gr));
      for (const m of f.netze) m.setMatrixAt(k, _m);
      k++;
    }
    f.S.liste = nah;
    for (const m of f.netze) { m.count = k; m.instanceMatrix.needsUpdate = true; }
  }
}

// ---------- Aufbau ----------
export function gelaendeBauen(szene, welt, { stufe = 'mittel' } = {}) {
  if (!D) throw new Error('elbfurt.js: erst await laden()');
  const gruppe = new T.Group();
  gruppe.name = 'elbfurt_insel1';
  LAGER.length = 0;
  szene.add(gruppe);

  // Boden in Kacheln (höchstens 256 × 256 Felder)
  const h = D.hoehe, boden = bodenMaterial(stufe), KANTE = 160;
  for (let i0 = 0; i0 < h.nx - 1; i0 += KANTE) for (let j0 = 0; j0 < h.nz - 1; j0 += KANTE) {
    const netz = new T.Mesh(kachel(i0, Math.min(h.nx - 1, i0 + KANTE), j0, Math.min(h.nz - 1, j0 + KANTE)), boden);
    netz.receiveShadow = true; gruppe.add(netz);
  }
  bodenKollision(welt);

  // Fluss
  const wasser = new T.Mesh(new T.PlaneGeometry(1100, 120).rotateX(-Math.PI / 2), wasserMaterial());
  wasser.position.set(-10, D.marker.wasser.y, 14);
  wasser.receiveShadow = true; gruppe.add(wasser);

  grenzWaende(welt);
  teileKollision(welt);
  waldKollision(welt);

  // Wald über die Wald-Klasse (lädt in start.js mit wald.laden), Bausatz-Teile laden wir mit
  const wald = new Wald(gruppe, welt, D.wald, { stufe });
  const waldLaden = wald.laden.bind(wald);
  let teileLaden = null;
  const teile = loader => (teileLaden ??= teileBauen(gruppe, welt, loader, stufe !== 'leicht'));
  let fern = null, fernMal = 0;
  const fernAlt = new T.Vector3(1e9, 0, 0), fernAb = stufe === 'leicht' ? 55 : stufe === 'hoch' ? 130 : 80;
  wald.laden = async loader => {
    const fernGltf = loader.loadAsync(ORDNER + 'wald_fern.glb').catch(e => { console.warn('Elbfurt: wald_fern.glb fehlt', e); return null; });
    await Promise.all([waldLaden(loader), teile(loader), kulisseLaden(gruppe, loader)]);
    fern = fernBauen(wald, gruppe, await fernGltf);
    fernAlt.set(1e9, 0, 0);   // beim nächsten Bild verteilen
  };
  wald.platzhalter = () => { waldErsatz(gruppe); const l = new T.GLTFLoader(); teile(l); kulisseLaden(gruppe, l); };
  lodNah = stufe === 'leicht' ? 30 : stufe === 'hoch' ? 80 : 45;
  // start.js ruft je Bild wald.bild(kamera.position): dort hängen Detailstufe der Lager-Teile und, solange start.js
  // result.bild(dt) nicht selbst aufruft, auch Flammen und Licht mit dran
  const waldBild = wald.bild.bind(wald);
  let uhrAlt = performance.now(), bildExtern = false;
  wald.bild = (kp, sofort) => {
    // nahe/ferne Bäume neu verteilen (alle 15 Bilder oder nach 5 m), dann die Wald-Klasse sofort mit der neuen Liste
    if (fern && (sofort || ++fernMal % 15 === 0 || fernAlt.distanceToSquared(kp) > 25)) {
      fernAlt.copy(kp); fernVerteilen(fern, kp, fernAb); waldBild(kp, true);
    } else waldBild(kp, sofort);
    lagerLod(kp, sofort);
    ausrichten(kp);
    const jetzt = performance.now(), dt = Math.min(0.1, (jetzt - uhrAlt) / 1000);
    uhrAlt = jetzt;
    if (!bildExtern) schritt(dt);
  };

  // Feuer: Lagerfeuer und Kochstellen mit Flamme und Licht; Laternen nur Flamme
  const flammen = [], lichter = [];
  const klein = stufe === 'leicht';
  for (const f of D.marker.feuer) {
    const gr = f.art === 'lagerfeuer' ? 1 : f.art === 'leuchtfeuer' ? 0.75 : 0.45;
    const K = feuerKoerper('flamme', { palette: 'feuer', rauch: klein ? 0 : 0.35, tempo: 1.0, saat: flammen.length * 1.9, radius: 0.55 * gr, hoehe: 1.5 * gr, schritte: klein ? 14 : 22 });
    K.gruppe.position.set(f.p[0], f.p[1] + 0.12, f.p[2]);
    gruppe.add(K.gruppe); flammen.push(K);
    // Jedes Punktlicht kostet auf allen beleuchteten Flächen (Messung 13.12.: sechs Lichter ~10 % der Bildzeit). Darum:
    // „hoch“ alle, „mittel“ Lagerfeuer + Kochstellen (Leuchtfeuer fern, dort reicht die Glut), „leicht“ nur das Lagerfeuer
    const mitLicht = stufe === 'hoch' || f.art === 'lagerfeuer' || (stufe === 'mittel' && f.art === 'kochfeuer');
    if (!mitLicht) continue;
    const [st, weit] = f.art === 'lagerfeuer' ? [16, 28] : f.art === 'leuchtfeuer' ? [14, 50] : [5, 12];
    const L = new T.PointLight('#ff8a3c', st, weit, 1.6);
    L.position.set(f.p[0], f.p[1] + 1.2 * gr + 0.3, f.p[2]);
    // Schatten vom Lagerfeuer kostet sechs Durchgänge (Würfel): nur auf „hoch“ (Messung 13.12.: ohne ihn ~20 % mehr Bilder auf „mittel“)
    L.castShadow = stufe === 'hoch' && f.art === 'lagerfeuer';
    if (L.castShadow) { L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.002; }
    gruppe.add(L); lichter.push({ L, grund: L.intensity, saat: lichter.length * 2.3 });
  }
  for (const l of D.marker.laternen) {
    const K = feuerKoerper('flamme', { palette: 'feuer', rauch: 0, tempo: 1.2, saat: flammen.length * 0.7, radius: 0.03, hoehe: 0.09, schritte: 10 });
    K.gruppe.position.fromArray(l.p); gruppe.add(K.gruppe); flammen.push(K);
  }

  const saeule = D.marker.saeule ? saeuleBauen(gruppe, D.marker.saeule, stufe === 'hoch') : null;
  const gluten = D.marker.feuer.filter(f => f.art === 'leuchtfeuer').map(f => glutBauen(gruppe, f.p));
  const ausrichten = (kp) => {
    if (saeule) for (const f of saeule.flaechen) f.rotation.y = Math.atan2(kp.x - f.position.x, kp.z - f.position.z);
    for (const g of gluten) g.lookAt(kp);
  };
  // Flussnebel: „hoch“ drei Lagen, „mittel“ zwei, „leicht“ keine (große durchsichtige Flächen kosten Füllrate)
  const nebel = D.marker.nebel && !klein ? nebelBauen(gruppe, D.marker.nebel, stufe === 'hoch' ? 3 : 2) : [];

  const M = D.marker;
  const spawns = M.spawns.map(s => ({ p: new T.Vector3(...s.p), blick: s.blick }));
  const kp = M.kampfplatz, kampfplatz = { mitte: new T.Vector3(...kp.mitte), radius: kp.radius };
  kampfplatz.eingang = new T.Vector3(kampfplatz.mitte.x, kampfplatz.mitte.y, kampfplatz.mitte.z - kp.radius - 2.6);

  let zeit = 0;
  const schritt = (dt) => {
    zeit += dt;
    for (const K of flammen) K.U.zeit.value += dt;
    for (const l of lichter) l.L.intensity = l.grund * (0.86 + 0.09 * Math.sin(zeit * 7.3 + l.saat) + 0.05 * Math.sin(zeit * 17.1 + l.saat * 3));
    for (const n of nebel) { n.tex.offset.x += n.vx * dt; n.tex.offset.y += n.vz * dt; }
    if (saeule) {
      const puls = 0.5 + 0.5 * Math.sin(zeit * 1.1);
      saeule.flaechen.forEach((f, k) => { f.material.opacity = saeule.grund[k] * (0.82 + 0.18 * puls); });
      if (saeule.licht) saeule.licht.intensity = saeule.lichtGrund * (0.8 + 0.3 * puls);
    }
    for (const g of gluten) g.material.opacity = 0.62 + 0.1 * Math.sin(zeit * 6.1) + 0.05 * Math.sin(zeit * 13.7);
  };
  const bild = (dt) => { bildExtern = true; schritt(dt); };

  gruppe.updateMatrixWorld(true);
  return {
    gruppe, plattformen: [], parkour: null, puppen: [], kampfplatz, spawns, wald, boden,
    strohmaenner: { plaetze: M.strohmaenner, anzahl: 3 },   // Platzhalter für Gruppe 1 (3 Leiber), bis es Leiber gibt
    marker: M, bild,
  };
}
