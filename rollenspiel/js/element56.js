// Aussehen je Element: jede Klasse hat für jedes der sechs Elemente eine eigene Figur und Waffe. In der Datei stecken alle acht Schritte:
// Die Dreiecke sind nach Schritt sortiert (extras.stufen), gezeigt wird nur der Anfang. Der Wechsel kostet deshalb kein Laden und keinen Ruckler.
// Dazu zwei Bilder auf dem Leuchtplatz des Werkstoffs:
//   Stoff und Waffe: rot = Glut, grün = ab welchem Wuchs diese Stelle befallen ist, blau = wie stark sie sich umfärbt
//   Haut:            rot = Ader, grün = Licht im Fleisch darum, blau = Weg von der Hand (0) bis zu den Augen (1)
// Das Leuchten steuert held.adern = { kraft, weg, puls } (je 0..1, kampf/koerperglut.js), die Verderbnis held.verfall (0..1, verfall.js).
// Beides liegt von Anfang an im Werkstoff, im Kampf entsteht kein neuer Shader. Alle Werte gehören der Figur, nicht der Datei.
import * as T from 'drei';
import { ART56, AUGEN56, werteVon } from './element56_daten.js?v=n0.136';
import { figurDurchsicht } from './durchsicht.js?v=n0.136';
import { gesichtsLicht } from './gespraechslicht.js?v=n0.136';
import './lagen56.js?v=n0.136';

const vektoren = a => Object.fromEntries(Object.entries(a).map(([k, w]) => [k, Array.isArray(w) ? new T.Vector3(...w) : w]));
const ART = Object.fromEntries(Object.entries(ART56).map(([k, a]) => [k, vektoren(a)]));
const LEER = { wuchs: 0, ruhe: 0, kraft: 0, weg: 1, puls: 0, schritt: 0, verfall: 0, abkling: 0, stahl: 1, ...ART.feuer };
T.MeshStandardMaterial.prototype.el56 = LEER;               // Werkstoffe ohne eigene Werte zeigen den Ausgangslook

const { materialReference, materialRoughness, materialMetalness, diffuseColor, uv, vec2, vec3, float, abs, dot, length, mix, smoothstep, exp, max, min, pow, clamp, step, frontFacing } = T.TSL;
const zahl = n => materialReference('el56.' + n, 'float'), vek = n => materialReference('el56.' + n, 'vec3');
let stoffKnoten = null, hautKnoten = null;
function stoffBauen() {
  const w = materialReference('emissiveMap', 'texture').rgb, g = w.g, wu = zahl('wuchs'), r = zahl('rand');
  const k = smoothstep(g.sub(r), g.add(r), wu).mul(float(1).sub(step(.985, g))), kf = k.mul(w.b);
  const alt = mix(exp(max(wu.sub(g), 0).mul(zahl('abkling')).negate()), float(1), float(1).sub(step(.03, g)));    // hinter der Brandkante kühlt die Glut ab, Abzeichen und Steine (g = 0) bleiben an
  const front = k.mul(k.oneMinus()).mul(4).mul(smoothstep(.6, .95, w.b)).mul(zahl('front')), glut = w.r.mul(k).mul(alt), staerke = zahl('ruhe').add(zahl('kraft').mul(.75)), licht = pow(glut, mix(float(1.7), float(1.15), staerke)).add(front).mul(staerke);
  return stoffKnoten = {
    farbe: c => { const b = c.mul(mix(zahl('stahl'), float(1), k)); return mix(b, b.mul(vek('mal')).add(vek('dazu')), kf); },
    rau: mix(materialRoughness, zahl('rau'), kf), metall: materialMetalness.mul(float(1).sub(kf.mul(zahl('metall')))),
    licht: mix(vek('farbe'), vek('hell'), smoothstep(.45, 1.5, licht)).mul(licht).mul(1.7).mul(mix(float(.12), float(1), frontFacing.toFloat())),
  };
}
function hautBauen() {
  const a = materialReference('emissiveMap', 'texture').rgb, K = a.r, H = a.g, B = a.b, weg = zahl('weg').mul(1.18), s = zahl('schritt').div(7), p = zahl('puls');
  const an = smoothstep(B.sub(.03), B.add(.12), weg), welle = exp(pow(B.sub(p.mul(1.15)).div(.09), float(2)).negate()).mul(step(.001, p)), q = zahl('kraft').mul(an).mul(welle.mul(.7).add(1));
  const spitze = smoothstep(s.mul(.24).add(.012), s.mul(.11), B.add(H.mul(-.035))).mul(smoothstep(.10, .25, s));                              // Finger sterben ab, je Schritt ein Stück weiter
  const dunkel = clamp(H.mul(.60).add(K.mul(.30)), 0, .85).mul(max(s.mul(.60).add(.06), q.mul(.80)));
  const fleisch = vek('farbe').mul(vec3(.95, .55, .60)).add(vec3(.07, .006, .003));                                                                    // Licht, das durch Haut kommt, wird röter
  // Verderbnis: erst weicht das Blut aus der Haut, dann treten dunkle Äderchen hervor (Hand und Hals zuerst, das Gesicht zuletzt), die Augen sinken ein
  // und werden am Ende schwarz. Für alle Elemente gleich, nichts daran leuchtet
  const f = zahl('verfall'), ort = uv(), A = AUGEN56, ab = vec2(abs(ort.x.sub(A.mitte[0])).sub(A.halb), ort.y.sub(A.mitte[1])), t = length(ab.sub(vec2(0, .005)).mul(vec2(1, 1.25))).div(A.weit);
  const ringe = exp(t.mul(t).negate()).mul(smoothstep(.30, .75, f)), feld = abs(ort.sub(vec2(...A.apfel))).div(vec2(...A.apfelHalb)), apfel = float(1).sub(step(1, max(feld.x, feld.y)));
  const geaeder = clamp(H.mul(.55).add(K.mul(.75)), 0, .92).mul(mix(smoothstep(.10, .55, f), smoothstep(.45, 1, f), smoothstep(.72, .84, B))).mul(float(1).sub(apfel));
  const verfallen = c => {
    const blass = mix(c, vec3(dot(c, vec3(.34, .50, .16))).mul(vec3(.80, .86, .84)), f.mul(.80)).mul(float(1).sub(f.mul(.16)));
    const kalt = mix(blass, blass.mul(vec3(.20, .17, .24)), geaeder), hohl = mix(kalt, kalt.mul(vec3(.26, .19, .23)), ringe.mul(.95));
    return mix(hohl, mix(hohl, vec3(.0045, .004, .005), smoothstep(.70, 1, f)), apfel);
  };
  return hautKnoten = {
    farbe: c => mix(verfallen(c).mul(float(1).sub(dunkel)), c.mul(.10).add(vek('tot')), spitze.mul(.93)),
    rau: mix(materialRoughness, float(.62), spitze), metall: materialMetalness,
    licht: mix(vek('farbe'), vek('hell'), smoothstep(.45, 1, K).mul(min(q, 1))).mul(pow(K, float(1.6))).mul(q).mul(2.0).add(fleisch.mul(pow(H, float(1.35))).mul(q).mul(1.15)).add(vek('farbe').mul(K).mul(spitze).mul(s).mul(.10)),
  };
}
const knoten = m => !m.userData?.el || !m.emissiveMap ? null : m.userData.art === 'haut' ? hautKnoten || hautBauen() : stoffKnoten || stoffBauen();
const P = T.MeshStandardNodeMaterial.prototype, variantenSonst = P.setupVariants, lichtSonst = P.setupLighting;
P.setupVariants = function (b) {
  const k = knoten(this);
  if (!k) return variantenSonst.call(this, b);
  const r = this.roughnessNode, m = this.metalnessNode;
  diffuseColor.rgb.assign(k.farbe(diffuseColor.rgb).toVar()); this.roughnessNode = k.rau; this.metalnessNode = k.metall;
  try { return variantenSonst.call(this, b); } finally { this.roughnessNode = r; this.metalnessNode = m; }
};
P.setupLighting = function (b) {
  const k = knoten(this);
  if (!k) return lichtSonst.call(this, b);
  const e = this.emissiveNode;      // das Treffer-Leuchten (emissive) bleibt über die ganze Figur sichtbar, das Bild auf dem Leuchtplatz maskiert es nicht
  this.emissiveNode = k.licht.add(materialReference('emissive', 'color').mul(materialReference('emissiveIntensity', 'float'))).add(gesichtsLicht());
  try { return lichtSonst.call(this, b); } finally { this.emissiveNode = e; }
};
for (const art of [T.MeshStandardMaterial, T.MeshStandardNodeMaterial]) {
  const s = art.prototype.customProgramCacheKey;
  art.prototype.customProgramCacheKey = function () { return s.call(this) + (this.userData?.el && this.emissiveMap ? '|el-' + (this.userData.art === 'haut' ? 'haut' : 'stoff') : ''); };
}

// ---------- Werte je Figur (held.el56) ----------
const ende = (g, schritt) => g.userData.stufen?.[schritt] ?? Infinity;
const WAFFE = { abkling: 0, stahl: 1.9 }, STOFF = { abkling: 6 };
const WACHSEN = 2.4;       // so lange wächst ein neuer Schritt heran (s)

/** Werkstoffe und Netze der angezogenen Figur und ihrer Waffe übernehmen. Mehrfach rufen erlaubt: erst ohne Waffen (sie sind noch die alten), dann mit */
export function elementBinden(held, waffen = true) {
  const w = held.el56 ||= { stoffe: new Map(), eigen: new Set(), netze: new WeakSet(), soll: 0, ist: null, von: 0, u: 1, schritt: 0, ader: 0, verfall: held.verfall || 0 };
  const eigen = m => {        // jede Figur bekommt eigene Werkstoffe: Mitspieler mit gleicher Klasse und gleichem Element leuchten einzeln
    const art = ART[m.userData?.el];
    if (!art || w.eigen.has(m) || !waffen && m.userData.art === 'waffe') return m;
    let n = w.stoffe.get(m);
    if (!n) { n = m.clone(); figurDurchsicht(n); if (n.userData.art === 'haut') n.userData.verfallEigen = true; n.el56 = { ...LEER, ...art, ...(n.userData.art === 'waffe' ? WAFFE : STOFF) }; w.stoffe.set(m, n); w.eigen.add(n); }
    return n;
  };
  held.innen.traverse(o => {
    if (!o.isMesh || w.netze.has(o)) return;
    o.material = Array.isArray(o.material) ? o.material.map(eigen) : eigen(o.material);
    if (![].concat(o.material).some(m => w.eigen.has(m))) return;
    w.netze.add(o);
    // je Figur ein eigener Schritt, obwohl alle dieselben Punkte teilen: kurz vor dem Zeichnen setzen, das gilt auch für Netzstufen und Schatten
    const sonst = o.onBeforeRender;
    o.onBeforeRender = function (...a) { sonst.apply(this, a); if (this.geometry.userData.stufen) this.geometry.drawRange.count = ende(this.geometry, w.schritt); };
  });
  if (w.ist != null) setzen(w, w.ist);
}
function setzen(w, schritt) {
  const z = werteVon(schritt); w.ist = schritt; w.schritt = z.schritt; w.ader = z.ader;
  for (const { el56: e } of w.eigen) { e.schritt = z.schritt; e.wuchs = z.wuchs; e.ruhe = z.ruhe; }
}
/** Schritt (0..7, auch dazwischen) anstreben. Die erste Angabe gilt sofort, spätere wachsen in gut zwei Sekunden heran, dabei glühen die Adern auf */
export function elementSchritt(held, schritt, sofort = false) {
  const w = held.el56; if (!w || w.soll === schritt && w.ist != null) return;
  w.soll = schritt;
  if (sofort || w.ist == null) { w.u = 1; setzen(w, schritt); } else { w.von = w.ist; w.u = 0; }
}
/** Einmal je Bild (held.js): Wachsen, Adern und Verderbnis in die Werkstoffe geben. weg und puls gehören dem Zauber, nur die Helligkeit wächst mit dem Schritt */
export function elementBild(held, dt) {
  const w = held.el56; if (!w) return;
  const a = held.adern; let kraft = (a?.kraft || 0) * w.ader, weg = a?.weg ?? 1, puls = a?.puls || 0;
  if (w.u < 1) {
    const u = w.u = Math.min(1, w.u + dt / WACHSEN), g = u * u * (3 - 2 * u), h = Math.sin(Math.PI * u);
    setzen(w, u < 1 ? w.von + (w.soll - w.von) * g : w.soll); kraft = Math.max(kraft, h * w.ader); weg = Math.max(weg, Math.min(1, u * 1.8)); puls ||= u;
  }
  const v = held.verfall || 0; w.verfall += (v - w.verfall) * (1 - Math.exp(-dt * 0.7)); if (Math.abs(v - w.verfall) < 0.002) w.verfall = v;
  for (const { el56: e } of w.eigen) { e.kraft = kraft; e.weg = weg; e.puls = puls; e.verfall = w.verfall; }
}
/** vor dem Umziehen: eigene Werkstoffe freigeben (die Bilder gehören der Datei) */
export function elementAblegen(held) {
  for (const m of held.el56?.eigen || []) m.dispose();
  held.el56 = null;
}
/** Klon einer Figur (Profilbild): gleicher Schritt, eigene Werte */
export function elementKlon(neu, held) {
  if (!held.el56) return;
  neu.verfall = held.verfall; elementBinden(neu); elementSchritt(neu, held.el56.soll, true); elementBild(neu, 0);
}
