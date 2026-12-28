// Heldenbühne: der Held groß in der Höhle des Hauptmenüs, für die Klassenwahl und die Wahl des Elements (js/auftakt/).
// Erst steht dort die neutrale Figur (modelle/figuren56/<figur>.glb), beim Binden wächst vom Herzen her die Fassung des Elements über sie
// (<figur>_<element>.glb, beide am selben Skelett). Für einen Augenblick zeigt sie die Meisterform (Schritt 7), dann bleibt der Anfang (Schritt 0).
// Baut auf profilheld.js auf (Skelett, Waffen, Stoff) und auf buehnenbild.js (Leuchten, Schwaden, Blitze, Boden),
// die Körper je Element (Raben, Glas, Aasblume, Wal, Kathedrale, Herz) stehen in gestalten_buehne.js.
// Alles hängt an this.zeit und den Schrittweiten, nichts am Zufall des Augenblicks: gleiche Zeit, gleiches Bild (für Filme und Prüfungen).
import * as THREE from '../../vendor/drei.js?v=2.13.1';
import { ProfilHeld, FIGUR56, imElement } from './profilheld.js?v=n0.134';
import { ELEMENT56 } from '../js/element56_daten.js?v=n0.134';
import { elementVorbereiten, elementStellen, elementGlimmen } from './element_menue.js?v=n0.134';
import { lin, RAUSCH, Blaetter, Schwarm, Blitze, Boden, Kulisse, Funken, Irrlicht, Nachbild } from './buehnenbild.js?v=n0.134';
import { Gestalten } from './gestalten_buehne.js?v=n0.134';
import { Darsteller, buehnenClips } from './darsteller.js?v=n0.134';
import { mimikAn, mimikRegler } from './mimik.js?v=n0.134';
import { figurLicht } from './figurlicht.js?v=n0.134';

const _v = new THREE.Vector3(), klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a)); return t * t * (3 - 2 * t); }, misch = (a, b, t) => a + (b - a) * t;
const KARTEN = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
// Je Klasse: Waffe, wann sie nach dem Abheben aufsetzt (Sekunde im Ausbruch), wie breit sie im Bild steht. Die Bewegung selbst steht in darsteller.js
const KLASSE = {
  krieger: { waffe: 'schwert', schlag: 1.73 }, schurke: { waffe: 'schwert', schlag: 1.73 }, schuetze: { waffe: 'muskete', schlag: 1.73, breit: 1.35 }, magier: { waffe: 'buch', schlag: 1.9 },
};
// Spitze und Knauf (Mündung und Kolben) im Raum des Halters: Mitte der beiden Stirnseiten des Kastens um die Waffe
function waffenEnden(h) {
  const b = new THREE.Box3(), i = new THREE.Matrix4(), m = new THREE.Matrix4(); h.updateWorldMatrix(true, true); i.copy(h.matrixWorld).invert(); h.traverse(o => { if (!o.isMesh) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(i, o.matrixWorld))); });
  const g = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), a = g.x > g.y && g.x > g.z ? 'x' : g.y > g.z ? 'y' : 'z', e = [c.clone(), c.clone()]; e[0][a] = b.min[a]; e[1][a] = b.max[a]; return e;
}
const GUERTEL = { lage: [0.219, 0.103, 0.084], dreh: [0.401, -0.06, -1.324], groesse: 0.72 };   // wie kampf/waffen.js: das geschlossene Buch hängt an der Hüfte
// Farben je Element: licht (Saum, Fugen), hell (heißeste Stelle), pal (Glut im Bilderbuch), rauch (Schwaden)
const FARBE = {
  schwarzfeuer: { licht: '#e0401a', hell: '#ffb060', pal: ['#8a0a0e', '#e8260e', '#ff7a30'], rauch: [0.010, 0.008, 0.008], kulisse: '#ff3a14' },
  dunkelblitz: { licht: '#7a2cff', hell: '#d8c4ff', pal: ['#2a0a66', '#7a3cff', '#d0b4ff'], rauch: [0.020, 0.012, 0.040], kulisse: '#6a2cff' },
  pesthauch: { licht: '#8ac414', hell: '#dcf47a', pal: ['#3a5a0a', '#86b422', '#e2f79a'], rauch: [0.060, 0.088, 0.020], kulisse: '#6f9a1c' },
  schwarzwasser: { licht: '#1fb0a0', hell: '#c4f4ec', pal: ['#0a3a3c', '#3a9a94', '#dff8f4'], rauch: [0.060, 0.095, 0.100], kulisse: '#1fa79a' },
  grabeserde: { licht: '#ff7a1e', hell: '#ffc878', pal: ['#4a2a10', '#c46a20', '#ffc878'], rauch: [0.130, 0.098, 0.068], kulisse: '#c07a34' },
  blut: { licht: '#c00a18', hell: '#ff4a38', pal: ['#4a0008', '#b8142a', '#ff4a3a'], rauch: [0.050, 0.003, 0.006], kulisse: '#b01020' },
};
const NEUTRAL = { licht: '#4fae9a', hell: '#d2ffe9', pal: ['#0a2a24', '#4fae9a', '#d2ffe9'], rauch: [0.045, 0.058, 0.054], kulisse: '#4fae9a' };   // das Irrlicht, bevor es sich entscheidet
// Ablauf des Ausbruchs in Sekunden
export const TAT = { knall: 0.42, meister: 2.5, zurueck: 4.7, ende: 6.4 };

// Auflösung: alte Hülle vergeht, wo die Front war, neue erscheint; an der Grenze glüht es. Ein Satz Regler für alles an der Figur
const FRONT = () => ({ frMitte: { value: new THREE.Vector3(0, 1.3, 0) }, frWeit: { value: -1 }, frFarbe: { value: new THREE.Color() }, frHell: { value: new THREE.Color() }, frGlut: { value: 1 }, frHoch: { value: 0 }, frZeit: { value: 0 } });
function frontEinbauen(m, u, innen) {   // innen: sichtbar hinter der Front (neu), sonst davor (alt)
  if (m.userData.front) return; m.userData.front = 1;
  const alt = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? m.onBeforeCompile : null, name = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (s, r) => {
    alt?.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vFront;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n  vFront = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vFront; uniform vec3 frMitte, frFarbe, frHell; uniform float frWeit, frGlut, frHoch, frZeit; ${RAUSCH}
void main() { float frD; { vec3 p = vFront - frMitte; float n = rausch(vFront * 7. + vec3(0., -frZeit * .8, 0.)) * .65 + rausch(vFront * 19.) * .35; frD = mix(length(p * vec3(1., .82, 1.)), vFront.y * 1.05, frHoch) + (n - .5) * .42 - frWeit; } if (${innen ? 'frD > 0.' : 'frD < 0.'}) discard;`)
      .replace('#include <lights_physical_fragment>', '// winzige Dreiecke ohne Normale gäben weiße Flecken\nif (!(dot(normal, normal) > .2)) normal = normalize(vViewPosition);\nif (frWeit > -.5) { float g = exp(-abs(frD) * 26.), k = exp(-abs(frD) * 130.); totalEmissiveRadiance += (frFarbe * g * .42 + frHell * k * 2.4) * frGlut; diffuseColor.rgb *= 1. - .85 * g; }\n#include <lights_physical_fragment>');
  };
  m.customProgramCacheKey = () => name + (innen ? '-neu' : '-alt'); m.needsUpdate = true;
}

export class HeldenBuehne extends ProfilHeld {
  // huelle: Kasten über den ganzen Bildschirm. ruhig(): wenig Bewegung. gedaempft(): keine hellen Blitze. ton(name, einstellung): Effekt-Ton
  constructor(huelle, { ruhig = () => false, gedaempft = () => false, ton = () => {}, leicht = false, holen = null } = {}) {
    super(huelle, { holen, ruhig: () => false, pixel: leicht ? 1.6 : 1.75, gross: !leicht });
    this.wenig = ruhig; this.gedaempft = gedaempft; this.ton = ton; this.leicht = leicht;
    const r = this.r, sz = this.szene; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0x000000, 1);
    this.teilchen.leeren(); sz.environmentIntensity = 0.32;
    const L = this.licht;
    L.himmel.intensity = 0.16; L.unten.intensity = 0; L.hand.intensity = 0;
    L.haupt.color.copy(lin('#ffe2b8')); L.haupt.position.set(-1.9, 3.1, 3.6); L.haupt.castShadow = true; L.haupt.shadow.mapSize.set(1024, 1024); L.haupt.shadow.bias = -0.0006; L.haupt.shadow.normalBias = 0.02;
    Object.assign(L.haupt.shadow.camera, { left: -1.7, right: 1.7, top: 2.4, bottom: -0.9, near: 1, far: 9 }); L.haupt.target.position.set(0, 0.7, 0); sz.add(L.haupt.target);
    L.teal.position.set(2.6, 2.8, -3.0); L.klasse.position.set(-3.0, 1.9, -2.6);
    this.elLicht = new THREE.PointLight(0xffffff, 0, 7, 1.6); this.elLicht.position.set(0, 0.35, 0.75); this.elHinten = new THREE.PointLight(0xffffff, 0, 8, 1.6); this.elHinten.position.set(0, 1.5, -1.3); sz.add(this.elLicht, this.elHinten);

    this.blaetter = new Blaetter(leicht);
    this.kulisse = new Kulisse(); sz.add(this.kulisse.netz);
    this.boden = new Boden(sz, this.blaetter);
    this.dunst = new Schwarm(sz, this.blaetter, 'schwade', 46, 'dunst', 9);
    this.glut = new Schwarm(sz, this.blaetter, 'oel', 8, 'glut', 12);
    this.flammen = new Schwarm(sz, this.blaetter, 'flamme', 14, 'glut', 11);
    this.krone = new Schwarm(sz, this.blaetter, 'krone', 4, 'nass', 11); this.krone.u.boden.value = 0.02;
    this.spritzer = new Schwarm(sz, this.blaetter, 'spritzer', 8, 'nass', 12); this.spritzer.u.boden.value = 0.02;
    this.stoss = new Schwarm(sz, this.blaetter, 'erdstoss', 10, 'dunst', 11); this.stoss.u.boden.value = 0.02;
    this.schwaerme = [this.dunst, this.glut, this.flammen, this.krone, this.spritzer, this.stoss];
    this.gest = new Gestalten(sz, this.blaetter); this.blitze = new Blitze(sz, 9); this.funken = new Funken(sz, leicht ? 260 : 420, leicht); this.irr = new Irrlicht(sz);
    this.nach = new Nachbild(r, leicht);

    this.front = FRONT(); this.anzuege = {}; this.alt = null; this.neu = null; this.art = null; this.farben = { ...NEUTRAL };
    this.platz = { x: 0.5, y: 0.5, b: 0.6, h: 0.8 }; this.sicht = { hoehe: 2.15, mitte: 0.98, neig: 0.10, gier: 0, fov: 27 }; this.soll = { ...this.sicht }; this.platzSoll = { ...this.platz }; this.raum = [1, 0];
    this.drehung = 0; this.schwung = 0; this.lade = 0; this.ladeSoll = 0; this.tat = null; this.ruck = 0; this.gewaehlt = 0; this.tonwert = 0; this.wechselT = 9; this.herzT = 0; this.warm = 0;
    // alle Stoffe jetzt übersetzen lassen, sonst stockt das Bild, wenn eine Gestalt zum ersten Mal auftaucht
    r.setRenderTarget(this.nach.bild); r.compile(sz, this.kam); r.setRenderTarget(null);
    this.farbeSetzen(NEUTRAL, true); this.bereit = Promise.all([this.blaetter.fertig(), this.gest.fertig]); this.groesse(); this.ziehen();
  }

  // ---------- Maße und Kamera ----------
  groesse() {
    const b = Math.max(2, this.huelle.clientWidth), h = Math.max(2, this.huelle.clientHeight), p = Math.min(devicePixelRatio || 1, this.pixelMax, Math.sqrt((this.leicht ? 1.5e6 : 3.4e6) / (b * h)));
    this.r.setPixelRatio(p); this.r.setSize(b, h, false); this.nach?.groesse(Math.round(b * p), Math.round(h * p)); this.punkt = h * p; this.kamera(b / h);
  }
  // Platz des Helden im Bild (Anteile der Fläche: Mitte x, y, Breite, Höhe) und Einstellung: 'ganz', 'nah', 'brust'
  rahmen(platz, art = 'ganz', sofort = false) {
    Object.assign(this.platzSoll, platz); Object.assign(this.soll, { ganz: { hoehe: 2.12, mitte: 0.99, neig: 0.09, fov: 27 }, nah: { hoehe: 1.72, mitte: 1.16, neig: 0.03, fov: 27 }, brust: { hoehe: 1.02, mitte: 1.42, neig: 0.0, fov: 25 } }[art]);
    if (sofort) { Object.assign(this.sicht, this.soll); Object.assign(this.platz, this.platzSoll); }
  }
  kamera(seite) {
    const k = this.kam, s = this.sicht, p = this.platz; if (!s) return;
    const b = this.huelle.clientWidth || 2, h = this.huelle.clientHeight || 2, z = 1 + this.stossZoom(), K = KLASSE[this.jetzt] || {}, hoehe = s.hoehe, mitte = s.mitte + (this.folgt || 0), tan = Math.tan(THREE.MathUtils.degToRad(s.fov / 2));
    const weit = Math.max(hoehe / (2 * tan * p.h), ((K.breit || 1.2) * (s.hoehe / 2.12) + 0.62 * (this.arme || 0)) / (2 * tan * p.b * seite)) / z * this.raum[0], gier = s.gier + (this.kGier || 0), neig = s.neig; this.stand = { weit: weit / this.raum[0], mitte, tan, seite, gier, neig };
    k.fov = s.fov; k.aspect = seite; k.position.set(Math.sin(gier) * Math.cos(neig) * weit, mitte + Math.sin(neig) * weit, Math.cos(gier) * Math.cos(neig) * weit);
    if (k.position.y < 0.12) k.position.y = 0.12;
    k.lookAt(0, mitte, 0); k.setViewOffset(b, h, -(p.x - 0.5) * b, -(p.y - 0.5) * h, b, h);
    if (this.wackel) { k.position.x += this.wackel.x; k.position.y += this.wackel.y; k.rotation.z += this.wackel.z; }
    k.updateMatrixWorld(true); this.nach?.u.mitte.value.set(p.x, 1 - p.y);
    this.kulisse?.u.seite && (this.kulisse.u.seite.value = seite, this.kulisse.u.mitte.value.set(0.40 - (p.x - 0.5) * 0.10 + gier * 0.12, 0.50 + neig * 0.2), this.kulisse.u.zoom.value = 1.04 + (2.12 - s.hoehe) * 0.12 + this.stossZoom() * 0.5);
  }
  // Nichts abschneiden: Reichen Hände oder Waffe über den Bildrand, geht die Kamera so weit zurück wie nötig und kommt danach langsam wieder
  raumLassen(dt) {
    const S = this.stand, A = this.neu || this.alt, p = this.platz, R = this.raum; if (!S || !A || dt <= 0) return; const cg = Math.cos(S.gier), sg = Math.sin(S.gier), cn = Math.cos(S.neig), sn = Math.sin(S.neig), RAND = 0.05; let d = 0;
    const nimm = v => { const y0 = v.y - S.mitte, z = (v.x * sg + v.z * cg) * cn + y0 * sn, x = v.x * cg - v.z * sg, y = y0 * cn - (v.x * sg + v.z * cg) * sn; d = Math.max(d, z + Math.abs(x) / (2 * (x > 0 ? 1 - p.x : p.x) - RAND) / (S.tan * S.seite), z + Math.max(0, y) / (2 * p.y - RAND) / S.tan); };
    for (const n of ['Middle4L', 'Middle4R', 'WristL', 'WristR']) { const k = this.dar?.k[n]; if (k) nimm(k.getWorldPosition(_v)); }
    const h = A.halter; if (h && KLASSE[this.jetzt]?.waffe !== 'buch') for (const e of h.userData.enden ||= waffenEnden(h)) nimm(_v.copy(e).applyMatrix4(h.matrixWorld));
    const ziel = klemm(d / S.weit, 1, 1.7), k = ziel > R[0] ? 16 : 1.3, a = R[0] - ziel, b = (R[1] + k * a) * dt, e = Math.exp(-k * dt); R[0] = ziel + (a + b) * e; R[1] = (R[1] - k * b) * e;
  }
  stossZoom() { return this.zoomPuls || 0; }
  // Mit dem Finger drehen
  ziehen() {
    const c = this.huelle; let x = null, id = null;
    c.addEventListener('pointerdown', e => { if (e.target !== this.canvas && e.target !== c) return; x = e.clientX; id = e.pointerId; this.schwung = 0; });
    addEventListener('pointermove', this._zieht = e => { if (x == null || e.pointerId !== id) return; const d = (e.clientX - x) * 0.0085; x = e.clientX; this.drehung += d; this.schwung = d * 30; });
    addEventListener('pointerup', this._los = e => { if (e.pointerId === id) x = null; }); addEventListener('pointercancel', this._los);
  }

  // ---------- Figur ----------
  farbeSetzen(F, sofort = false) {
    this.farbZiel = F; if (!sofort) return; const f = this.farbe ||= { licht: new THREE.Color(), hell: new THREE.Color(), kulisse: new THREE.Color(), rauch: [0, 0, 0] };
    f.licht.copy(lin(F.licht)); f.hell.copy(lin(F.hell)); f.kulisse.copy(lin(F.kulisse)); f.rauch = [...F.rauch];
  }
  farbeFolgen(dt) {
    const f = this.farbe, F = this.farbZiel, t = 1 - Math.exp(-dt * 5); this._c ||= new THREE.Color();
    for (const k of ['licht', 'hell', 'kulisse']) f[k].lerp(lin(F[k]), t); f.rauch = f.rauch.map((v, i) => misch(v, F.rauch[i], t));
    for (const [u, k] of [[this.front.frFarbe, 'licht'], [this.front.frHell, 'hell'], [this.boden.u.elFarbe, 'licht'], [this.boden.u.elHell, 'hell'], [this.funken.u.farbe, 'licht'], [this.funken.u.hell, 'hell'], [this.irr.u.farbe, 'licht'], [this.irr.u.hell, 'hell'], [this.kulisse.u.farbe, 'kulisse'], [this.boden.f.saum, 'licht']]) u.value.copy(f[k]);
    this.elLicht.color.copy(f.licht); this.elHinten.color.copy(f.licht);
  }
  // Eine Hülle (Netze, Stoff, Waffe) laden; liegt danach unsichtbar am Skelett. element null = neutral
  async anzug(klasse, element) {
    const name = klasse + ':' + (element || ''); if (this.anzuege[name]) return this.anzuege[name];
    return this.anzuege[name] = (async () => {
      const [datei, groesse] = FIGUR56[klasse], pfad = 'figuren56/' + datei + '.glb';
      const [g, stoff, kontakt] = await Promise.all([this.datei(element ? imElement(pfad, element) : pfad), import('../js/tuch.js?v=n0.134').catch(() => null), import('../js/kontakt56.js?v=n0.134').catch(() => null)]), f = await this.figurBauen(true);
      if (!f.leer) { f.leer = 1; const weg = []; f.innen.traverse(o => { if (o.isSkinnedMesh) weg.push(o); }); for (const o of weg) o.parent.remove(o); }
      const A = { name, klasse, element, groesse, teile: [], szenen: [g.scene], tuecher: [], kontakte: [], halter: null };
      // Kleidung weicht Beinen und Armen aus, Tiefenlagen wie im Spiel (js/kontakt56.js)
      const weichen = (o, k = null) => { if (kontakt && o.geometry.attributes._lage) for (const m of [].concat(o.material)) kontakt.kontaktEinbauen(m, { value: (k || kontakt.NICHTS).wert }); };
      if (element) elementVorbereiten(g.scene);
      const miene = mimikRegler();
      const quelle = [], kn = { ...f.knochen }; g.scene.traverse(o => { if (o.isSkinnedMesh && !/_LOD\d$/.test(o.name)) quelle.push(o); });
      const sk0 = quelle[0].skeleton;
      if (stoff) stoff.tuchKnochen(sk0.bones, sk0.boneInverses, kn);
      else for (const b of sk0.bones) if (b.userData.tuch) { const k = new THREE.Bone(); k.name = b.name; k.position.copy(b.position); k.quaternion.copy(b.quaternion); k.scale.copy(b.scale); kn[b.parent.name].add(k); kn[b.name] = k; }
      const tuch = Object.values(kn).filter(b => b.userData.tuch && !Object.values(f.knochen).includes(b)), sk = new THREE.Skeleton(sk0.bones.map(b => kn[b.name]), sk0.boneInverses);
      for (const o of quelle) {
        const n = new THREE.SkinnedMesh(o.geometry, o.material); n.name = o.name; n.frustumCulled = false; n.castShadow = n.receiveShadow = true; n.bind(sk, o.bindMatrix.clone());
        for (const m of [].concat(o.material)) { m.envMapIntensity = 1; frontEinbauen(m, this.front, !!element); figurLicht(m); } n.visible = false; f.ziel.add(n); A.teile.push(n);
        const k = kontakt?.kontaktFuer(n); if (k) A.kontakte.push(k); weichen(n, k);
      }
      if (mimikAn(A.teile, miene)) A.miene = miene;
      if (stoff) {   // nur die eigenen Stoffknochen: die der anderen Hülle hängen am selben Skelett
        const fremd = []; f.innen.traverse(o => { if (o.isBone && o.userData.tuch && !tuch.includes(o)) fremd.push([o, o.userData.tuch]); }); for (const [o] of fremd) o.userData.tuch = null;
        A.tuecher = stoff.tuecherFinden(f.innen); for (const [o, t] of fremd) o.userData.tuch = t;
      }
      A.halter = await this.waffeAn(klasse, element).catch(e => (console.warn('Bühne: Waffe fehlt', e), null));
      if (A.halter) { if (element) { elementVorbereiten(A.halter.userData.szene); A.szenen.push(A.halter.userData.szene); } A.halter.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; for (const m of [].concat(o.material)) frontEinbauen(m, this.front, !!element); if (kontakt) o.geometry = kontakt.waffenLage(o.geometry, THREE); weichen(o); } }); }
      if (element) for (const s of A.szenen) elementStellen(s, 0);
      A.zeigen = an => { for (const n of A.teile) n.visible = an; if (A.halter) A.halter.visible = an; if (an) A.oben = true; }; A.zeigen(false);
      return A;
    })().catch(e => { delete this.anzuege[name]; throw e; });
  }
  // Nur die neutrale Hülle und das gewählte Element bleiben auf der Grafikkarte. Jede Hülle wiegt dort rund 55 MB (am PC mehr): alle sechs Elemente
  // brachten am Handy 650 MB, alle Klassen 1,7 GB, daran beendet Safari die Seite. Wer wieder gewählt wird, lädt beim nächsten Zeichnen aus dem Speicher nach
  raeumen() {
    for (const v of Object.values(this.anzuege)) v.then(A => {
      if (!A.oben || A === this.alt || A === this.neu) return; A.oben = false; A.zeigen(false);
      for (const o of [...A.teile, A.halter]) o?.traverse(x => { x.geometry?.dispose(); x.skeleton?.dispose(); for (const m of [].concat(x.material || [])) { for (const k of KARTEN) m[k]?.dispose(); m.dispose(); } });
    }, () => {});
  }
  async waffeAn(klasse, element) {
    const K = KLASSE[klasse];
    if (K.waffe !== 'buch') { const h = await this.waffeHolen(K.waffe, klasse, element); if (h) h.userData.szene = h.children[0]; return h; }
    const modell = element ? `waffen/buch_${ELEMENT56[element]}56.glb` : 'waffen/buch56.glb', f = this.figur, g = await this.datei(modell), r = f.innen.getObjectByName('Hips'), h = new THREE.Group(), i = new THREE.Group(), ws = r.getWorldScale(new THREE.Vector3()).multiplyScalar(f.skala / f.innen.scale.x);
    g.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { m.roughness = 2.2; m.metalness = 0.6; } });   // die Schließe stach sonst weiß heraus
    h.rotation.x = -Math.PI / 2; h.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z); i.position.fromArray(GUERTEL.lage); i.rotation.set(...GUERTEL.dreh); i.scale.setScalar(GUERTEL.groesse); i.add(g.scene); h.add(i); r.add(h); h.userData.szene = g.scene; h.visible = false; return h;
  }
  // Klasse zeigen, neutral. Der alte Held vergeht in Nebel, der neue tritt heraus
  async klasse(klasse) {
    const nr = ++this.nr, [A, ...clips] = await Promise.all([this.anzug(klasse, null), ...buehnenClips(klasse).map(c => this.clip(c))]); if (nr !== this.nr) return false;
    if (this.jetzt === klasse && this.alt === A) return true;
    if (this.alt) { this.wechselT = 0; this.wechselZu = null; this.ton('verbergen', { pegel: 0.35 }); await new Promise(ok => { this.wechselZu = ok; this.start(); }); if (nr !== this.nr) return false; }
    const war = !!this.alt; this.alt?.zeigen(false); this.neu?.zeigen(false); this.neu = null; this.art = null; this.lade = this.ladeSoll = 0; this.tat = null;
    const f = this.figur; this.jetzt = klasse; this.alt = A; f.innen.scale.setScalar(f.skala * A.groesse); A.zeigen(true);
    this.drehteller.rotation.y = 0; this.handStellen(klasse); this.dar = new Darsteller(f, this.drehteller, clips); this.hinstellen(); this.dar.bild(0); if (war) this.dar.gruessen(0.5);
    this.wechselT = 0.5; this.gewaehlt = 0; this.drehung = 0; this.schwung = 0; this.stoffLauf(A, 1.2); this.raeumen(); this.start(); return true;
  }
  geste() { this.dar?.gruessen(); }
  // Füße in die Mitte, der Held steht leicht schräg zur Kamera (WINKEL auch in den Clips: dort schaut er zurück zum Betrachter)
  hinstellen() {
    const f = this.figur, v = n => f.innen.getObjectByName(n)?.getWorldPosition(new THREE.Vector3()); this.drehteller.rotation.y = 0; this.drehteller.position.set(0, 0, 0); f.innen.position.set(0, 0, 0); f.innen.updateMatrixWorld(true);
    const p = ['Hips', 'Hips', 'FootL', 'FootR'].map(n => v(n) || v(n.replace(/([LR])$/, '.$1'))).filter(Boolean), m = p.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / p.length); f.innen.position.set(-m.x, 0, -m.z);
    this.winkel = 0.30; this.drehteller.rotation.y = this.winkel; this.drehteller.updateMatrixWorld(true); this.brustRuhe = (v('Chest') || m).y;
  }
  stoffLauf(A, dt) { if (!A?.tuecher.length && !A?.kontakte.length) return; this.drehteller.updateMatrixWorld(true); for (const t of A.tuecher) for (let k = Math.max(1, Math.round(dt * 60)); k > 0; k--) t.bild(1 / 60, 0.0); for (const k of A.kontakte) k.bild(); }

  // ---------- Element ----------
  // Vorschau: Licht, Irrlicht und Fugen nehmen die Farbe an, die Figur bleibt neutral; ihre neue Hülle lädt schon
  async element(id) {
    this.art = id; this.gewaehlt = 0; this.farbeSetzen(FARBE[id] || NEUTRAL); const F = this.farbZiel; for (const s of this.schwaerme) s.farben({ pal: F.pal, streu: F.licht, licht: new THREE.Color(1.5, 1.42, 1.3) });
    this.gest.palette(F.pal.map(lin)); this.blitze.u.farbe.value.copy(lin(F.licht)); this.blitze.u.hell.value.copy(lin(F.hell));
    this.aufglimmen = 1; if (!id || !this.jetzt) return null;
    const A = await this.anzug(this.jetzt, id); if (this.art !== id || this.tat) return A;
    if (this.neu !== A) { this.neu?.zeigen(false); this.neu = A; this.front.frWeit.value = -1; A.zeigen(true); this.warm = 2; this.stoffLauf(A, 0.6); this.raeumen(); }
    return A;
  }
  // Dateien und Töne schon holen, bevor sie jemand wählt
  vorholen(klasse) { this.datei('figuren56/' + FIGUR56[klasse][0] + '.glb').catch(() => {}); this.datei(buehnenClips(klasse)[0][0]).catch(() => {}); }
  toeneVon(id) { return (TOENE[id] || []).map(t => t[0]); }
  get bindenBereit() { return !!this.neu && this.neu.element === this.art && this.warm <= 0; }
  laden(h) { this.ladeSoll = klemm(h); }
  // Der Ausbruch. bei: { knall, meister, zurueck, ende }
  verwandeln(bei = {}) { this.lade = this.ladeSoll = 0; return new Promise(ok => { this.tat = { t: 0, bei: { ...bei }, ok, war: new Set() }; this.dar?.ausbruch(); this.start(); }); }
  // Nach dem Ausbruch steht der Held in seinem Element; zurueck() macht ihn wieder neutral (anderes Element wählen)
  zurueck() { this.tat = null; this.dar?.ruhen(); this.lade = this.ladeSoll = 0; this.front.frWeit.value = -1; this.verwandelt = false; this.funken.u.knall.value = -1; this.alt?.zeigen(true); this.neu?.zeigen(false); this.neu = null; this.art = null; this.farbeSetzen(NEUTRAL); }
  // Einen fertigen Helden gleich in seinem Element zeigen
  async fertigerHeld(klasse, element, schritt = 0) { await this.klasse(klasse); const A = await this.element(element); for (const s of A.szenen) elementStellen(s, schritt); this.front.frWeit.value = 9; this.alt.zeigen(false); this.verwandelt = true; this.schrittJetzt = schritt; }

  // ---------- Bild ----------
  zeichnen() { this.schritt(0); }
  schritt(dt) {
    if (!this.nach) return; this.zeit += dt; const f = this.figur, t = this.zeit, T = this.tat; if (T) T.t += dt;
    // Kamera und Platz folgen weich
    const w = 1 - Math.exp(-dt * (T ? 5 : 3.2)); for (const k in this.soll) this.sicht[k] = misch(this.sicht[k], this.soll[k], w); for (const k in this.platzSoll) this.platz[k] = misch(this.platz[k], this.platzSoll[k], w);
    this.lade += (this.ladeSoll - this.lade) * (1 - Math.exp(-dt * (this.ladeSoll > this.lade ? 14 : 4))); const h = T ? (T.t < TAT.knall ? 1 : 0) : this.lade;
    // Reißt der Ausbruch die Arme auf, geht die Kamera im Hochformat so weit zurück, dass Hände, Waffe und Schwingen im Bild bleiben
    // Nach dem Schlag in den Boden sind die Hände wieder am Körper: die Kamera fährt heran, während die Meisterform erscheint
    this.arme = T ? glatt(TAT.knall - 0.1, TAT.knall + 0.4, T.t) * (1 - 0.85 * glatt(1.8, 2.8, T.t)) * (1 - glatt(TAT.zurueck + 0.1, TAT.zurueck + 1.1, T.t)) : 0;
    this.farbeFolgen(dt); this.aufglimmen = Math.max(0, (this.aufglimmen || 0) - dt * 1.1); this.gewaehlt += dt; this.ruck *= Math.exp(-dt * 4.2);
    if (f && this.alt) this.figurSchritt(dt, t, h, T);
    this.wirkung(dt, t, h, T);
    this.kamera((this.huelle.clientWidth || 2) / (this.huelle.clientHeight || 2)); this.kam.updateMatrixWorld(true); for (const s of this.schwaerme) s.zeichnen(this.kam);
    this.nach.u.zeit.value = t % 10; this.nach.zeichnen(this.szene, this.kam); if (this.warm > 0) this.warm--;
  }
  figurSchritt(dt, t, h, T) {
    const f = this.figur, fr = this.front, k = T ? T.t - TAT.knall : -1, D = this.dar; this.schwung *= Math.exp(-dt * 3); this.drehung += this.schwung * dt; this.drehteller.rotation.y = this.winkel + this.drehung;
    const [schau, schauG] = T || h > 0.04 ? [null, 0] : this.blickPunkt(t); if (T && dt > 0) this.stoesse(k, T);
    D.bild(dt, { h, schau, schauG, beben: T ? (k < 0 ? 1.1 : 0.7 * Math.exp(-k * 1.6) + (this.art === 'grabeserde' ? 0.5 * glatt(1.2, 1.6, k) * (1 - glatt(2.2, 3.0, k)) : 0)) : h * h * 0.9, eng: T ? (k < 0 ? 1 : glatt(TAT.zurueck - TAT.knall, TAT.zurueck - TAT.knall + 0.1, k) * (1 - glatt(4.7, 5.2, k)) * 0.7) : 0, weit: T && k > 0 ? 1 - glatt(1.0, 1.5, k) + 0.4 * glatt(2.9, 3.3, k) * (1 - glatt(3.9, 4.2, k)) : 0 });
    for (const A of [this.alt, this.neu]) if (A?.miene) { const m = D.mimik; A.miene.miWert.value.set(m.lid, m.braue, m.gier, m.nick); A.miene.miZorn.value = m.zorn; }
    this.drehteller.updateMatrixWorld(true); (this._brust ||= new THREE.Vector3()); (f.brust || f.innen).getWorldPosition(this._brust); this._brust.y += 0.05; { const z = klemm((this._brust.y - 0.05 - (this.brustRuhe || 1.3)) * 0.62, -0.34, 0.34); this.folgt = misch(this.folgt || 0, Math.abs(z) < 0.02 ? 0 : z, 1 - Math.exp(-dt * 6)); }
    this.raumLassen(dt);
    if (dt > 0) { this.stoffLauf(this.alt, dt); if (this.neu) this.stoffLauf(this.neu, dt); }
    // Wechsel der Klasse: von oben nach unten vergehen, von unten nach oben erscheinen (Front der alten Hülle)
    fr.frZeit.value = t; if (this.wechselT < 9) {
      this.wechselT += dt; const x = this.wechselT; fr.frHoch.value = 1; fr.frGlut.value = 1; if (x < 0.5) { fr.frWeit.value = misch(-0.35, 2.4, glatt(0, 0.42, x)); if (x > 0.42 && this.wechselZu) { const z = this.wechselZu; this.wechselZu = null; this.wechselT = 0.45; z(); } }
      else { fr.frWeit.value = misch(2.4, -0.35, glatt(0.5, 1.15, x)); if (x > 1.2) { this.wechselT = 9; fr.frWeit.value = -1; } }
      return;
    }
    fr.frHoch.value = 0; fr.frMitte.value.copy(this._brust);
    if (T) {
      const k = T.t - TAT.knall; fr.frWeit.value = k < 0 ? misch(0.32, 0.12, T.t / TAT.knall) : 0.12 + 3.2 * Math.pow(klemm(k / 1.25), 1.5); fr.frGlut.value = k < 0 ? 1.6 : misch(1.8, 0, glatt(1.0, 1.5, k)); if (k > 1.35 && !this.verwandelt) { this.verwandelt = true; this.alt.zeigen(false); }
      // Schritt 0 bis 7 in Schüben, halten, dann alles bis auf den Anfang abwerfen
      const auf = klemm((T.t - 0.95) / (TAT.meister - 0.95)), s = T.t < TAT.zurueck ? Math.min(7, auf * 7.6) : 0; if (s !== this.schrittJetzt) { this.schrittJetzt = s; for (const z of this.neu.szenen) elementStellen(z, s); }
      const kraft = k < 0 ? 0.6 : 1.5 * glatt(0, 0.4, k) * (1 - glatt(TAT.zurueck, TAT.ende, T.t)) + 0.14; for (const z of this.neu.szenen) elementGlimmen(z, kraft);
    } else if (this.neu && !this.verwandelt) { fr.frWeit.value = h > 0.01 ? misch(-0.12, 0.34, h) + 0.02 * Math.sin(t * 11) * h : -0.6; fr.frGlut.value = 0.5 + h * 1.4; for (const z of this.neu.szenen) elementGlimmen(z, h); }
    else if (this.verwandelt) { fr.frWeit.value = 9; for (const z of this.neu.szenen) elementGlimmen(z, 0.14 + 0.09 * Math.sin(t * 1.5)); }
  }
  // Wohin er schaut, solange nichts geschieht: dem Irrlicht nach, dann zum Betrachter, dann in Gedanken. Nach der Wahl eines Elements zuerst zum Licht
  blickPunkt(t) {
    const g = this.gewaehlt, x = (g - 2.6) % 9.2, irr = this._irr, kam = this._kamOrt ||= new THREE.Vector3(); kam.copy(this.kam.position); if (this.wackel) kam.sub(_v.set(this.wackel.x, this.wackel.y, 0));
    if (this.verwandelt) return x < 0 ? [kam, 0.3] : x < 4.2 ? [kam, 0.9] : x < 6.2 ? [null, 0] : [kam, 0.5];   // das Licht steckt jetzt in ihm
    if (!irr) return [null, 0]; if (g < 2.6) return this.art ? [irr, 1] : [kam, 0.85]; return x < 3.6 ? [irr, 0.9] : x < 5.6 ? [kam, 0.9] : x < 6.8 ? [null, 0] : [irr, 0.7];
  }
  // Was um ihn geschieht, geht ihm durch den Körper: Einschläge, Herzschläge, Wellen
  stoesse(k, T) {
    const id = this.art; if (id === 'dunkelblitz') Gestalten.EINSCHLAG.forEach((ab, i) => i && this.einmal('stoss' + i, TAT.knall + ab, () => this.dar.stoss(i % 2 ? 1.5 : -1.3, i % 2 ? 0.7 : -0.8)));
    else if (id === 'blut' && k > 0.6 && T.t < TAT.zurueck) { const l = (k - 0.6) * (1.25 + 0.5 * glatt(2.6, 4.2, k)), n = Math.floor(l - 0.12); if (n >= 0) this.einmal('herz' + n, 0, () => this.dar.stoss(-0.8)); }
    else if (id === 'schwarzwasser') this.gest.platscher().forEach(([ab, x], i) => this.einmal('welle' + i, TAT.knall + ab, () => this.dar.stoss(0.35, x > 0 ? -0.7 : 0.7)));
    else if (id === 'grabeserde') this.einmal('mauer', TAT.knall + 1.05, () => this.dar.stoss(0.9));
    else if (id === 'schwarzfeuer') this.einmal('schwinge', TAT.knall + 0.5, () => this.dar.stoss(0.8));
    this.einmal('abfall', TAT.zurueck, () => this.dar.stoss(1.0));
  }
  einmal(name, ab, tun) { const T = this.tat; if (T && T.t >= ab && !T.war.has(name)) { T.war.add(name); tun(); } }
  wirkung(dt, t, h, T) {
    const L = this.licht, N = this.nach.u, F = this.farbe, brust = this._brust || (this._brust = new THREE.Vector3(0, 1.3, 0)), id = this.art, ruhig = this.wenig(), k = T ? T.t - TAT.knall : -1, daemp = this.gedaempft();
    for (const s of this.schwaerme) s.leer();
    const nachhall = this.verwandelt && !T ? 1 : 0, stark = T ? (k < 0 ? 1 : misch(1.6, 0.42, glatt(1.2, 5.2, k))) : nachhall ? 0.42 : h * 0.9 + (id ? 0.10 : 0) + this.aufglimmen * 0.35;
    // Licht: beim Laden wird die Höhle dunkel, nur das Element bleibt. Rot allein zeigt kein Gesicht, darum steht Blut am Ende in mehr weißem Licht
    const dunkel = T ? (k < 0 ? 0.92 : misch(0.62, 0, glatt(0.3, 2.6, k))) : h * 0.72;
    L.haupt.intensity = (6.2 + (id === 'blut' ? 1.8 * (T ? glatt(2.6, 5.2, k) : nachhall) : 0)) * (1 - dunkel); L.teal.intensity = 5.6 * (1 - dunkel * 0.55); L.klasse.intensity = (4.6 + (T && k > 0 || nachhall ? 5 : 0)) * (1 - dunkel * 0.4); L.klasse.color.copy(F.licht).lerp(this._weiss ||= lin('#c8b48a'), id ? 0.25 : 0.7); L.himmel.intensity = 0.42 * (1 - dunkel * 0.8);
    const flack = 0.88 + 0.12 * Math.sin(t * 17) * Math.sin(t * 7.3), puls = 1 + (h > 0.02 && !T ? 0.35 * Math.pow(Math.max(0, Math.sin(this.herzT)), 8) : 0); this.elLicht.intensity = stark * 4.2 * flack * puls; this.elHinten.intensity = stark * 9 * puls;
    this.kulisse.u.ton.value = misch(this.kulisse.u.ton.value, id ? 0.30 + 0.5 * Math.max(h, T ? 1 - glatt(2, 5, k) : 0) : 0, 1 - Math.exp(-dt * 4)); this.kulisse.u.hell.value = 0.52 * (1 - dunkel * 0.8) + (T && k > 0 ? 0.9 * Math.exp(-k * 2.6) : 0);
    // Fugen im Stein
    this.boden.u.zeit.value = t; this.boden.u.riss.value = T ? (k < 0 ? 0.42 : misch(0.42, 1.15, glatt(0, 0.5, k))) : nachhall ? 1.0 : 0.05 + h * 0.4 + this.aufglimmen * 0.1; const hoch = (this.huelle.clientWidth || 2) < (this.huelle.clientHeight || 2) ? 0.62 : 1;   // hochkant liegt viel mehr Boden im Bild
    this.boden.u.rissKraft.value = hoch * (T ? (k < 0 ? 1 : misch(1.7, 0.32, glatt(0.8, 4.5, k))) : nachhall ? 0.32 : id ? 0.25 + h * 0.9 : 0);
    this.boden.u.nass.value = misch(this.boden.u.nass.value, (id === 'schwarzwasser' || id === 'blut') && (T || nachhall) ? 1 : 0, 1 - Math.exp(-dt * 2));
    // Herzschlag beim Halten, wird schneller
    if (h > 0.03 && !T) { const vor = Math.sin(this.herzT); this.herzT += dt * (5 + h * 9); if (vor < 0.9 && Math.sin(this.herzT) >= 0.9 && dt > 0) { this.ruck = Math.max(this.ruck, 0.10 + h * 0.22); this.ton('herz', { kraft: 0.4 + h * 0.6, h }); } }
    // Irrlicht: kreist, wird beim Laden enger, stürzt ins Herz
    const o = this._irr ||= new THREE.Vector3(), eng = T ? 1 : h, wi = t * (0.7) + (this.irrW = (this.irrW || 0) + dt * h * 7), r = misch(1.02, 0.34, glatt(0, 1, eng));
    o.set(Math.cos(wi) * r, misch(1.62 + Math.sin(t * 0.9) * 0.22, brust.y, eng * 0.8), Math.sin(wi) * r * 0.8 + 0.12); if (T) o.lerp(brust, glatt(0.05, TAT.knall - 0.04, T.t)); if (!this.irrStart) { this.irrStart = 1; this.irr.spur.forEach(s => s.copy(o)); }
    this.irr.gr.value = this.punkt * (1.0 - h * 0.45); this.irr.bild(o, t, nachhall || k > 0 ? 0 : 0.85 + h * 0.8 + this.aufglimmen * 0.8);
    // Funken
    const fu = this.funken.u; fu.zeit.value = t; fu.gr.value = this.punkt * 0.022; fu.sog.value = T ? (k < 0 ? 1 : 0) : h; fu.dreh.value += dt * h * 5; fu.an.value = id ? 0.5 + h * 0.5 : 0; fu.brust.value.copy(brust); fu.knall.value = T && k >= 0 ? k : -1; fu.wucht.value = id === 'pesthauch' ? 0.6 : 1; fu.fall.value = id === 'schwarzfeuer' || id === 'dunkelblitz' ? 0.15 : id === 'pesthauch' ? 0.05 : 1.2;
    // Bodennebel
    for (let i = 0; i < 9; i++) { const a = i * 0.698 + t * 0.03 * (i % 2 ? 1 : -1), q = 1.25 + (i * 37 % 10) * 0.11, z = Math.sin(a) * q; this.dunst.dazu(Math.cos(a) * q, 0.22, z, 1.5 + (i % 3) * 0.3, t * 7 + i * 9, 0.20 * (T && k > 0 ? klemm(k - 1.2) : 1), { farbe: F.rauch, glut: stark, dreh: i, teil: i % 2, voll: 0.6 }); }
    if (this.wechselT < 9) for (let i = 0; i < 10; i++) { const a = i * 0.63 + 0.2, x = this.wechselT; this.dunst.dazu(Math.cos(a) * 0.34, 0.25 + i * 0.17, Math.sin(a) * 0.3 + 0.18, 0.75 + (i % 3) * 0.2, x * 26 + i * 7, 0.55 * glatt(0, 0.3, x) * (1 - glatt(0.7, 1.25, x)), { farbe: [0.05, 0.066, 0.06], glut: 0.8, dreh: i * 1.3, teil: i % 2, voll: 0.7 }); }
    if (id && !nachhall) this.element_laden(t, h, T, brust); this.boden.fleck.visible = false; let blitze = [];
    // Gestalten: Vorboten schon beim Antippen, beim Wechsel ziehen sich die alten erst zurück
    this.hub = (this.hub || 0) + dt * h * 0.55; if (T || nachhall) { this.vorArt = id; this.vorWert = 1; } else if (this.vorArt !== id) { this.vorWert = (this.vorWert || 0) - dt * 4.5; if (this.vorWert <= 0) { this.vorArt = id; this.vorWert = 0; } } else this.vorWert = Math.min(1, this.vorWert + dt * 1.1);
    const zu = T ? T.t - TAT.zurueck : nachhall ? 99 : -9; this.gest.bild(this.vorArt, { B: this, t, T, h, b: brust, hub: this.hub, v: T ? (k > 0 ? 0 : 1) : nachhall ? 0 : misch(0.42 * glatt(0, 1, this.vorWert), 1, h), k: nachhall ? 99 : k, zu, rest: nachhall ? 1 : T ? glatt(0.3, 1.6, zu) : 0 });
    let ziel = 0, blitz = 0;
    if (T) {
      N.ring.value = k > 0 ? k * 1.5 : -1; N.stoss.value = k > 0 ? Math.exp(-k * 3.2) * (ruhig ? 0.3 : 1) : 0; N.zug.value = k < 0 ? -1.4 * glatt(0, TAT.knall, T.t) * (ruhig ? 0.3 : 1) : 0; ziel = k < 0 ? 0.10 * glatt(0, TAT.knall, T.t) : 0.10 * Math.exp(-k * 7);
      N.dunkel.value = k < 0 ? 0.55 * glatt(0.1, TAT.knall, T.t) : 0; if (k > 0) blitz = Math.exp(-k * 9) * (daemp ? 0.10 : 0.48) + (T.t > TAT.zurueck ? Math.exp(-(T.t - TAT.zurueck) * 7) * (daemp ? 0.05 : 0.28) : 0);
      if (k > 0) { this[AUSBRUCH[id] || 'aus_feuer']?.(k, t, T, brust, blitze); this.staub(k, F); }
      this.einmal('sog', 0, () => { this.ton('wasser_sog', { pegel: 0.5 }); T.bei.sog?.(); });
      this.einmal('knall', TAT.knall, () => { this.ruck = 1; this.funken.netz.visible = true; for (const [n, e] of TOENE[id] || []) this.ton(n, e); T.bei.knall?.(); });
      this.einmal('schlag', KLASSE[this.jetzt].schlag, () => { this.ruck = Math.max(this.ruck, 0.75); this.schlagT = t; this.ton('landung_hart', {}); T.bei.schlag?.(); }); this.einmal('meister', TAT.meister, () => { this.ruck = Math.max(this.ruck, 0.35); T.bei.meister?.(); }); this.einmal('zurueck', TAT.zurueck, () => { this.ruck = Math.max(this.ruck, 0.4); this.ton('landung_hart', { pegel: 0.7 }); T.bei.zurueck?.(); });
      this.einmal('ende', TAT.ende, () => { const { ok, bei } = T; this.tat = null; bei.ende?.(); ok(); });
    } else { N.ring.value = -1; N.stoss.value = h * 0.10; N.zug.value = h * 0.35 * (ruhig ? 0.3 : 1); N.dunkel.value = 0; ziel = h * 0.05; }
    this.blitze.bild(blitze, this.kam); this.zoomPuls = ziel + this.ruck * 0.012; N.blitz.value.copy(F.hell).multiplyScalar(blitz * 0.8); N.leuchten.value = 0.30 + stark * 0.16; N.rand.value = 0.55 + h * 0.35;
    const wk = (ruhig ? 0.15 : 1) * (this.ruck * 0.035 + h * 0.0035); this.wackel = { x: Math.sin(t * 61) * wk, y: Math.sin(t * 73 + 1) * wk * 0.8, z: Math.sin(t * 47 + 2) * wk * 0.35 };
    this.kGier = T && !ruhig ? (k > 0 ? 0.30 * Math.sin(klemm(k / 4.8) * Math.PI) : 0) : 0;
    this.szene.environmentIntensity = 0.45 * (1 - dunkel * 0.8);
  }
  staub(k, F) { for (let i = 0; i < 12; i++) { const a = i * 0.5236 + 0.2, r = 0.7 + 2.3 * (1 - Math.exp(-k * 2.6)), vorn = Math.sin(a) > 0.3 ? 0.55 : 1; this.dunst.dazu(Math.cos(a) * r, 0.18 + k * 0.05, Math.sin(a) * r, (0.6 + r * 0.42) * vorn, k * 20 + i * 11, 0.5 * vorn * Math.exp(-k * 1.4), { farbe: F.rauch, glut: Math.exp(-k * 1.5) * 1.2, dreh: i * 2, teil: i % 2, voll: 0.8 }); } }
  // Vorboten beim Halten, je Element. Die Körper dazu (Raben, Scherben, Blätter, Kugeln, Türme, Tropfen) stellt gestalten_buehne.js
  element_laden(t, h, T, b) {
    const s = T ? 0 : h; if (s < 0.02) return;
    if (this.art === 'schwarzfeuer') for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; this.flammen.dazu(Math.cos(a) * 0.62, 0.20 * s, Math.sin(a) * 0.62, 0.62 * s, t * 24 + i * 9, s, { glut: 0.9, dreh: 0 }); }
    if (this.art === 'pesthauch' || this.art === 'grabeserde') for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 0.6; this.dunst.dazu(Math.cos(a) * 0.6, 0.3 + 0.5 * s * ((i * 0.37) % 1), Math.sin(a) * 0.6, 0.9, t * 12 + i * 5, 0.32 * s, { farbe: this.farbe.rauch, glut: s, dreh: i, teil: i % 2, voll: 0.7 }); }
  }
  aus_feuer(k, t, T, b) {   // Aufflammen, niedrige Glut am Boden, Ruß hinter den Schwingen
    this.glut.dazu(b.x, b.y - 0.10, b.z - 0.3, 2.6, 2 + k * 34, 1 - glatt(0.5, 1.0, k), { glut: 1, dreh: 1.1 });
    const w = glatt(0.05, 0.4, k) * (1 - glatt(3.4, 4.8, k)); for (let i = 0; i < 12; i++) { const a = i * 0.5236 + 0.2, vorn = Math.sin(a) > 0.2, r = 0.98 + (i % 3) * 0.20, g = (vorn ? 0.36 : 0.74) * (1 + (i * 7 % 5) * 0.12) * w; this.flammen.dazu(Math.cos(a) * r, g * 0.40, Math.sin(a) * r - 0.1, g, t * 25 + i * 11, w * 0.9, { glut: 1 }); }
    for (let i = 0; i < 7; i++) { const l = (k * 0.40 + i / 7) % 1; this.dunst.dazu(Math.sin(i * 2.4) * 1.3, 0.7 + l * 1.6, -1.25 + Math.cos(i * 1.7) * 0.2, 1.1 + l, t * 9 + i * 8, 0.22 * w * Math.sin(l * Math.PI), { farbe: [0.012, 0.008, 0.007], glut: 0.35, dreh: i, teil: i % 2, voll: 0.95 }); }
  }
  aus_blitz(k, t, T, b, L) {   // Einschläge auf den Wegen, die gleich danach als Glas stehen bleiben
    const f = this.boden.f; this.boden.fleck.visible = true; f.wuchs.value = glatt(0, 0.35, k) * 1.2; f.kraft.value = (1 - glatt(2.5, 4.6, k)) * (0.8 + 0.2 * Math.sin(t * 31));
    Gestalten.EINSCHLAG.forEach((a, i) => { const x = k - a; if (x < 0 || x > 0.5) return; const kraft = Math.exp(-x * 5) * (this.gedaempft() ? 0.5 : 1.15 * (0.75 + 0.25 * Math.cos(x * 60))), breit = 0.21 * (1 - x * 1.5) + 0.03; for (const K of this.gest.kette(i, b)) L.push({ weg: K.punkte, breit: breit * K.breit, kraft: kraft * (K.breit < 1 ? 0.7 : 1), ast: K.breit < 1 }); });
    const nach = k > 1.9 && k < 4.2 ? Math.floor(k * 5) : 0; if (nach && nach % 2) L.push({ von: b.clone(), bis: b.clone().add(new THREE.Vector3(Math.cos(nach) * 0.7, Math.sin(nach * 1.3) * 0.7, 0.3)), breit: 0.06, kraft: 0.7, saat: nach });
    for (let i = 0; i < 8; i++) this.dunst.dazu(Math.cos(i * 0.8) * 0.9, 0.5 + i * 0.22, -0.65 + Math.sin(i * 0.8) * 0.4, 1.7, t * 10 + i * 7, 0.30 * Math.exp(-k * 1.2), { farbe: [0.012, 0.007, 0.024], glut: 0.9 * Math.exp(-k * 1.6), dreh: i, teil: i % 2, voll: 0.9 });
  }
  aus_pest(k, t, T, b) {   // Sporen quellen aus dem aufbrechenden Kelch
    const w = 1 - glatt(2.4, 4.6, k); for (let i = 0; i < 14; i++) { const a = i * 0.449 + t * 0.35, r = 0.85 + (i % 4) * 0.30; this.dunst.dazu(Math.cos(a) * r, 0.25 + (i % 5) * 0.22 + 0.10 * k, Math.sin(a) * r * 0.8 - 0.2, 1.15 + (i % 3) * 0.25, t * 13 + i * 6, (Math.sin(a) > 0.25 ? 0.08 : 0.24) * w * glatt(0.15, 0.6, k), { farbe: this.farbe.rauch, glut: 0.45, dreh: i * 1.7, teil: i % 2, voll: 0.75 }); }
    for (let i = 0; i < 6; i++) { const a = i * 1.047, q = k - 0.16; if (q > 0) this.dunst.dazu(Math.cos(a) * (0.4 + q * 1.1), 1.0 + q * 0.7, Math.sin(a) * (0.4 + q * 0.8) - 0.1, 0.9 + q * 0.7, q * 26 + i * 5, 0.55 * Math.exp(-q * 2.6), { farbe: [0.10, 0.15, 0.03], glut: 1.2, dreh: i, teil: i % 2, voll: 0.6 }); }
  }
  aus_wasser(k, t, T, b) {   // Krone beim Aufbruch, dazu je eine, wo ein Wal auf- und wieder eintaucht
    const w = [0.045, 0.09, 0.095]; this.krone.dazu(0, 0.95, -0.5, 2.7, k * 30, 1 - glatt(1.5, 1.9, k), { farbe: w, glut: 0.8, voll: 0.9 });
    this.spritzer.dazu(b.x, b.y, b.z + 0.3, 1.9, 2 + k * 40, 0.8 * (1 - glatt(0.35, 0.75, k)), { farbe: w, glut: 1 });
    for (const [ab, x, z, g] of this.gest.platscher()) { const q = k - ab; if (q > 0 && q < 1.8) this.krone.dazu(x, g * 0.36, z, g, q * 32, 1 - glatt(1.3, 1.75, q), { farbe: w, glut: 0.9, voll: 0.9 }); }
  }
  aus_erde(k, t, T, b) {   // Dreck fliegt, Staub steht um die wachsenden Mauern und noch einmal, wenn sie versinken
    const w = [0.20, 0.145, 0.095], q = T.t - TAT.zurueck + 0.1; for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3, r = 0.95 + (i % 2) * 0.35; this.stoss.dazu(Math.cos(a) * r, 0.62, Math.sin(a) * r, 1.45 + (i % 3) * 0.2, k * 22 + 0.01, 0.95 * (1 - glatt(1.1, 1.45, k)), { farbe: w, glut: 0.4, teil: i % 2, voll: 0.95 }); }
    if (q > 0) for (let i = 0; i < 4; i++) this.stoss.dazu((i - 1.5) * 0.95, 0.55, -0.75 - (i % 2) * 0.4, 1.5, Math.max(0, q - i * 0.06) * 20 + 0.01, 0.9 * (1 - glatt(1.0, 1.4, q)), { farbe: w, glut: 0.3, teil: i % 2, voll: 0.95 });
    const s = Math.exp(-k * 0.7) + (q > 0 ? glatt(0, 0.5, q) * (1 - glatt(0.9, 1.75, q)) : 0); for (let i = 0; i < 9; i++) this.dunst.dazu(Math.cos(i * 0.7) * 1.3, 0.35 + i * 0.11, Math.sin(i * 0.7) * 0.9 - 0.5, 1.7, t * 8 + i * 5, 0.38 * s, { farbe: this.farbe.rauch, glut: 0.4, dreh: i, teil: i % 2, voll: 0.8 });
  }
  aus_blut(k, t, T, b) {   // Spritzer beim Aufbruch und wenn das Herz platzt
    const w = [0.10, 0.002, 0.006]; this.spritzer.dazu(b.x, b.y - 0.1, b.z - 0.45, 2.7, k * 22, 1 - glatt(0.9, 1.3, k), { farbe: w, glut: 0.7 }); this.krone.dazu(0, 0.7, -0.4, 2.1, k * 28, 1 - glatt(1.5, 1.8, k), { farbe: w, glut: 0.7, voll: 0.95 });
    const q = T.t - TAT.zurueck + 0.10; if (q > 0 && q < 1.3) { const [x, y, z] = this.gest.herzOrt || [-0.7, 1.6, -0.5]; this.spritzer.dazu(x, y, z + 0.2, 1.7, q * 26, 1 - glatt(0.7, 1.2, q), { farbe: w, glut: 0.8, teil: 1 }); }
  }

  // Läuft, solange der Kasten zu sehen ist; hand: Prüfungen und Filme stellen die Zeit selbst (schritt)
  start() {
    if (this.laeuft || this.hand) return; this.laeuft = true; this.letzt = performance.now();
    const bild = z => { if (!this.canvas.isConnected) { this.weg(); return; } if (!this.huelle.getClientRects().length || this.hand) { this.laeuft = false; return; } this.raf = requestAnimationFrame(bild); const dt = Math.min(0.05, (z - this.letzt) / 1000); if (dt <= 0) return; this.letzt = z; this.schritt(dt); };
    this.raf = requestAnimationFrame(bild);
  }
  weg() {
    removeEventListener('pointermove', this._zieht); removeEventListener('pointerup', this._los); removeEventListener('pointercancel', this._los); this.blaetter.weg(); this.gest.weg(); this.nach.weg();
    for (const g of this.dateien.values()) g.then(g => g.scene?.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { for (const k of KARTEN) m[k]?.dispose(); m.dispose(); } }), () => {});
    super.weg();
  }
}
const AUSBRUCH = { schwarzfeuer: 'aus_feuer', dunkelblitz: 'aus_blitz', pesthauch: 'aus_pest', schwarzwasser: 'aus_wasser', grabeserde: 'aus_erde', blut: 'aus_blut' };
// Töne im Ausbruch: Dateien aus kampf/toene_datei.js
export const TOENE = {
  schwarzfeuer: [['feuer_ulti', {}], ['feuer_einschlag', { nach: 0.05 }], ['glutring', { nach: 1.1 }]], dunkelblitz: [['blitz_ulti', {}], ['blitz_explosion', { nach: 0.38 }], ['blitz_einschlag', { nach: 0.8 }]], pesthauch: [['gift_ulti', {}], ['gift_wolke', { nach: 0.3 }]],
  schwarzwasser: [['wasser_ulti', {}], ['wasser_welle', { nach: 0.5 }]], grabeserde: [['erde_ulti', {}], ['erde_spitzen', { nach: 0.12 }]], blut: [['blut_ulti', {}], ['blut_explosion', { nach: 0.15 }]],
};
