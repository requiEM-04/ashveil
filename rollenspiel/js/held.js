// Der Held: schmaler Körper aus Blender mit Kleidung. Die Animation läuft in zwei Hälften:
// unten (Hüfte, Beine) meist der Gang, oben (Rumpf, Arme, Kopf, Finger) eine Haltung (Waffe bereit, Zielen, Buch)
// oder eine einzelne Bewegung (Hieb, Schuss, Zauber). So läuft der Held beim Zielen weiter und schlägt im Stand mit dem ganzen Körper.
// Gang: Stand, Gehen, Laufen, Sprint (Umschalt) und Rückwärtsgehen beim Zielen, alle Schritte im Gleichtakt.
// Sprung: kurzer Absprung-Clip, Fallschleife, Landung (weich oder hart). Keine Seitenneigung in Kurven.
import * as T from 'drei';
import { W } from './werte.js?v=n0.136';
import { FussIK } from './fuss_ik.js?v=n0.136';
import { freieStrecke } from './physik.js?v=n0.136';
import { Uebergang } from './uebergang.js?v=n0.136';
import { tuchKnochen, tuecherFinden } from './tuch.js?v=n0.136';
import { kontaktFuer, waffenLage } from './kontakt56.js?v=n0.136';
import { koerperGlut } from './kampf/koerperglut.js?v=n0.136';
import { elementBild, elementKlon } from './element56.js?v=n0.136';
import { figurDurchsicht } from './durchsicht.js?v=n0.136';
import { Griff, GRIFFLAGE, GEWEHR, handGroesse } from './griffe.js?v=n0.136';
import { GewehrHand, HueftHand } from './gewehrhand.js?v=n0.136';
import { Nachsetzen } from './nachsetzen.js?v=n0.136';

const MODELLE = new URL('../../modelle/', import.meta.url).href;
// Kleidung: Standard ist der Satz mit Wams (Farb- und Normalkarten aus Blender). Zum Vergleich ?kleidung=v2hemd (Hemd statt Wams)
// oder ?kleidung=v1 (erster Satz ohne Karten). Als Oberteil immer nur Wams oder Hemd, nie beides.
const KLEIDUNG_SAETZE = {
  v1: ['hemd', 'hose', 'stiefel'],
  v2: ['wams2', 'hose2', 'stiefel2', 'guertel2'],
  v2hemd: ['hemd2', 'hose2', 'stiefel2', 'guertel2'],
};
const KLEIDUNG_WAHL = new URLSearchParams(location.search).get('kleidung');
const KLEIDUNG = KLEIDUNG_SAETZE[KLEIDUNG_WAHL] || KLEIDUNG_SAETZE.v2;
const KARTEN = ['map', 'normalMap', 'roughnessMap', 'aoMap'];
// Eigene Clips aus Blender; sie ersetzen gleichnamige ältere Clips im Körper (z. B. Pistole_Zielen)
// v2 (08.12.): Bewegung, Nahkampf und Zauber aus Motion Capture; bewegung_clips_v2 ersetzt auch Idle, Walk und Run des Körpers.
// nahkampf_clips (v1) bleibt für die Gegner (Schwert_Hieb). nahkampf_varianten: Hiebe in mehreren Varianten (_1 = v2, _2, _3), je mit eigenem _Ende. pistole_clips_v3 (09.12.: Bereit, Zielen, Schuss, Nachladen ohne Durchstechen) ersetzt die gleichnamigen aus fernkampf_clips.
const CLIP_DATEIEN = ['clips/angriffe_clips.glb', 'clips/zauber_clips_v3.glb', 'clips/fernkampf_clips.glb', 'clips/nahkampf_clips.glb', 'clips/nahkampf_clips_v2.glb', 'clips/nahkampf_varianten.glb', 'clips/bewegung_clips_v2.glb', 'clips/bewegung_varianten.glb', 'clips/buch_schicht.glb', 'clips/pistole_clips_v3.glb', 'clips/treffer_varianten.glb', 'clips/nahkampf_kombo.glb', 'clips/aufladen_v2.glb', 'clips/sprint7.glb', 'clips/gesten_magier.glb',
  // Laufen mit Waffe (16.12.): Run/Walk/Sprint_Schwert mit Klingenarm, Run/Walk/Sprint_Muskete mit Gewehr in beiden Händen; Waten im Fluss
  'clips/schwert_gang.glb', 'clips/muskete_gang.glb', 'clips/waten.glb',
  // Überarbeitung 12/26: eigener Gang des Schurken (Säbel schleppt tief hinten) und Kampfgang (Beine in 8 Richtungen bei festem Blick)
  'clips/schurke_gang.glb', 'clips/kampfgang.glb',
  // Eigene Bewegungen je Fähigkeit (Sturmschritt, Konter, Sprungschlag, Hieb in der Luft, Ulti) statt immer desselben Hiebs
  'clips/krieger_kampf.glb', 'clips/schurke_kampf.glb', 'clips/schuetze_kampf.glb', 'clips/magier_kampf.glb',
  // Eigene Hiebe, Drohen und Schrei der Schwertkämpfer, Gesten des Zirkelmagisters
  'clips/gegner_kampf.glb',
  // Lockerer Stand ohne Kampf, samt Übergang aus der Garde und zurück (kampf/locker.js)
  'clips/locker.glb'];
// Lage des Gewehrs in der rechten Hand (Knochen Griff_Gewehr, griffe.js): Ort beim Tragen, Weg bis zum lockeren Stand
const GLEITEN = { hals: new T.Vector3(...GEWEHR.hals), weg: new T.Vector3(...GEWEHR.lauf).sub(new T.Vector3(...GEWEHR.hals)) };
// Ladestock im Nachladen (Bild, Höhe der Hand über der Mündung in m), aus dem Clip Muskete_Nachladen
const LADESTOCK = { clip: 'Muskete_Nachladen', lang: 0.8, muendung: new T.Vector3(0, 0.026, 0.86),
  hoch: [[38, -0.05], [45, 0.17], [47, 0.17], [52, 0.02], [57, 0.16], [62, 0.01], [66, 0.16], [71, -0.05]] };
const OBEN_ACHSE = new T.Vector3(0, 1, 0);
// Figuren 5.6: Geometrie jeder Stufe -> [nah, mittel, fern] (Klone teilen sich die Geometrie und finden so ihre Stufen wieder)
const NETZSTUFEN = new WeakMap();
// Kamera für die Netzstufen (start.js setzt sie) und Abstände (m), ab denen die mittlere und die ferne Stufe gilt; zurück mit etwas Luft, damit nichts flackert
export const FIGURSICHT = { kamera: null, stufen: [9, 22], luft: 1 };
// Weitere Clip-Dateien, die nur eine Karte braucht (Elbfurt: leib_clips.glb). Die Karte meldet sie in laden(), vor dem Helden.
export const clipDateienDazu = (...l) => { for (const p of l) if (!CLIP_DATEIEN.includes(p)) CLIP_DATEIEN.push(p); };
// Aus manchen Dateien nur bestimmte Clips (nahkampf_kombo.glb: nur die Kombo-Hiebe, das Aufladen kommt aus aufladen_v2.glb)
const NUR = { 'clips/nahkampf_kombo.glb': /^(Schurke|Krieger)_K/ };
// Farben der Materialrollen der Kleidung (die Rollen heißen in den Dateien nach Stoffen)
const ROLLEN = { stoff: '#4b4740', leder: '#4a3424', akzent: '#6e1d24', metall: '#77736a', holz: '#5a4330', fell: '#5b5045', seil: '#776a52' };
// Obere Hälfte: alles ab dem Rumpf aufwärts, mit Armen, Fingern und den Griffrahmen
const OBEN = /^(Torso|Chest|Neck|Head|Shoulder|UpperArm|LowerArm|Wrist|Index|Middle|Ring|Pinky|Thumb|Knick_|Griff|Kopf|Hutsitz|Ruecken)/;
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
// Tempo, zu dem die Clips bei Tempo 1 passen (m/s): Laufen, Sprint, Rückwärts
// Tempo, zu dem die Gang-Clips passen (m/s, aus extras.wurzel der v2-Clips); Abspieltempo = Spieltempo ÷ Clip-Tempo
const CLIP_TEMPO = { gehen: 1.1, laufen: 5.82, rennen: 8.69, rueck: 0.73 };
// Bewegungen, die ihre Beine auch in der Luft selbst führen. Bei allen anderen (Schuss, Wurf, Ruf) bleiben im Sprung die Sprungbeine
const FLUG = /Luft|[Ss]prung|Ulti|[Ss]turm|Landung|Boden|Hammer/;
const LEICHT = /^Treffer_Leicht/;
const TAILLE = 1.05;    // so weit (rad) dreht der Oberkörper gegen die Hüfte, darüber dreht die Hüfte mit
const HART = 14;        // ab diesem Aufpralltempo (m/s) harte Landung
// Varianten (bewegung_varianten.glb): Stamm_2, Stamm_3 neben dem Stamm selbst (Stamm_1 ist der bisherige Clip).
// Gewählt wird beim Eintritt in den Zustand, nie zweimal hintereinander dieselbe; im Gang nur, solange der Zustand unsichtbar ist.
const VARIANTE = /^(Idle|Walk|Run|Sprint|Jump_Start_Stand|Jump_Start_Lauf|Jump_Land|Jump_Land_Hart)_(\d+)$/;
// Tempo je Gang-Clip (m/s), bei dem die Füße nicht rutschen: zuerst extras.tempo aus Blender (Fußkontakt 08.12.), sonst diese Tabelle.
// Run_2 ist für gut 3 m/s gebaut: bei schnellerem Lauf zu gehetzt, dann nicht im Topf.
const HK = { a: new T.Quaternion(), b: new T.Quaternion(), q: new T.Quaternion(), q2: new T.Quaternion(), oben: new T.Vector3(0, 1, 0), achse: new T.Vector3(), achse2: new T.Vector3() };   // kopfBlick
const GANG_TEMPO = { Walk: 1.18, Walk_2: 1.22, Run: 5.95, Run_2: 3.28, Sprint: 8.69, Walk_Schwert: 1.18, Run_Schwert: 5.95, Sprint_Schwert: 7.2,
  Walk_Muskete: 1.18, Run_Muskete: 5.95, Sprint_Muskete: 7.2, Waten: 1.18 };
const HOECHST = {};
// Kampfgang (kampfgang.glb): Beine beim Zielen, Zuschlagen und Umkreisen, wenn der Blick fest ist und die Füße woanders hin laufen.
// Gehen in 4, Laufen in 8 Richtungen; Winkel gegen den Blick (+ = links). Alle Clips im gleichen Takt gebaut (0 = linker Fuß vorn).
const KAMPF_GEH = [['V', 0], ['L', Math.PI / 2], ['H', Math.PI], ['R', -Math.PI / 2]].map(([n, w]) => ['Kampf_Geh_' + n, w]);
const KAMPF_LAUF = ['V', 'VL', 'L', 'HL', 'H', 'HR', 'R', 'VR'].map((n, i) => ['Kampf_Lauf_' + n, (i > 4 ? i - 8 : i) * Math.PI / 4]);
const winkelNorm = w => Math.atan2(Math.sin(w), Math.cos(w));
// Oberkörper unabhängig von den Beinen: die obere Hälfte beginnt am Torso, ihre Drehung in der Welt hing bisher an der Hüfte der
// Beine. Ein Hieb im Laufen verlor so die ganze Körperdrehung des Clips. Darum bekommt jede obere Clip-Hälfte eine Zusatzspur
// OberBasis: die Lage, in der der Rumpf im Clip selbst sitzt (Body · Hips · Abdomen). oberkoerper() stellt den Rumpf danach.
const BASIS_KETTE = ['Body', 'Hips', 'Abdomen'];
const basisSpuren = new WeakMap();
function basisSpur(clip, ruhe) {
  if (basisSpuren.has(clip)) return basisSpuren.get(clip);
  const spuren = BASIS_KETTE.map(n => clip.tracks.find(t => t.name === n + '.quaternion'));
  let spur = null;
  if (spuren[0]) {
    const zeiten = spuren.reduce((a, t) => (t && t.times.length > a.length ? t.times : a), [0]);
    const ip = spuren.map(t => t && t.createInterpolant()), werte = new Float32Array(zeiten.length * 4), q = new T.Quaternion(), k = new T.Quaternion(), alt = new T.Quaternion();
    for (let i = 0; i < zeiten.length; i++) {
      q.identity();
      for (let j = 0; j < 3; j++) q.multiply(ip[j] ? k.fromArray(ip[j].evaluate(zeiten[i])) : ruhe[BASIS_KETTE[j]]);
      if (i && q.dot(alt) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      alt.copy(q); q.normalize().toArray(werte, i * 4);
    }
    spur = new T.QuaternionKeyframeTrack('OberBasis.quaternion', Float32Array.from(zeiten), werte);
  }
  basisSpuren.set(clip, spur);
  return spur;
}
// Knochen, die nach dem Mischen noch verstellt werden (Rumpf, Kopf, Beine). Der Mischer schreibt einen Knochen nur, wenn sich sein
// Wert ändert; bei ruhenden Spuren würde sich die Verstellung sonst Bild für Bild aufsummieren.
const NACH = ['Root', 'Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR', 'FootL', 'FootR'];
const OK_ = { A: new T.Quaternion(), D: new T.Quaternion(), q1: new T.Quaternion(), q2: new T.Quaternion(), e: new T.Quaternion(), a: new T.Quaternion(), b: new T.Quaternion(), c: new T.Quaternion(), v: new T.Vector3() };
// Absprung und Landung (Bilder, 30/s): von = kurz vor dem Abheben bzw. am Bodenkontakt (die Physik springt und landet sofort),
// ende = ab hier nur noch Flughaltung bzw. Stehen
const ZEITEN = { Jump_Start_Stand: { von: 4, ende: 26 }, Jump_Start_Stand_2: { von: 5 }, Jump_Start_Stand_3: { von: 5 }, Jump_Start_Lauf: { von: 2 }, Jump_Start_Lauf_2: { von: 2 },
  Jump_Land: { von: 0, ende: 26 }, Jump_Land_2: { von: 2 }, Jump_Land_3: { von: 2 }, Jump_Land_Hart: { von: 0 }, Jump_Land_Hart_2: { von: 1 } };
const _q = new T.Quaternion(), _v = new T.Vector3(), _w = new T.Vector3(), _w2 = new T.Vector3();

// Leistung (Messlauf 15.12.): die Augen kommen aus der Datei als 4 Netze je Auge (Lederhaut, Iris, Pupille, Rand), also
// 8 Zeichenaufrufe je Figur. Hier zu zwei Netzen für beide Augen mit Vertex-Farben: „knochen“ (Lederhaut) und „auge“
// (Iris, Pupille, Rand: die Teile, die bei glimmenden Gegner-Augen leuchten, gleiche Namensregel wie gegner.js).
// Alle Teile hängen am selben Skelett; Lagen werden in den Bindungsraum des ersten Teils umgerechnet.
const KLEIN = /^(guertel|tattoo)|^(wams|hemd|weste)\w*_2$|^hose\w*_1$/i;   // kleine Kleidungsteile ohne Schatten (Netz-Namen der Kleidungsdateien)
const GLIMM = /^(auge|pupille)/i;
function augenZusammen(innen) {
  const teile = [];
  innen.traverse(o => { if (o.isSkinnedMesh && /eyes/i.test(o.name) && !/brow|lash/i.test(o.name) && !Array.isArray(o.material)) teile.push(o); });
  if (teile.length < 4 || teile.some(o => o.skeleton !== teile[0].skeleton)) return;
  const basis = teile[0], inv = basis.bindMatrix.clone().invert(), mit = new Set(Object.keys(basis.geometry.attributes));
  for (const o of teile) for (const k of [...mit]) if (!o.geometry.attributes[k]) mit.delete(k);
  for (const [name, glimm, rau] of [['knochen', false, 0.32], ['auge', true, 0.22]]) {
    const gruppe = teile.filter(o => GLIMM.test(o.material.name || '') === glimm);
    if (!gruppe.length) continue;
    const geos = gruppe.map(o => {
      const g = new T.BufferGeometry();
      for (const k of mit) g.setAttribute(k, o.geometry.attributes[k].clone());
      if (o.geometry.index) g.setIndex(o.geometry.index.clone());
      g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.bindMatrix));
      const n = g.attributes.position.count, c = o.material.color, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new T.BufferAttribute(a, 3));
      return g;
    });
    const geo = T.mergeGeometries(geos, false);
    if (!geo) return;
    const netz = new T.SkinnedMesh(geo, new T.MeshStandardMaterial({ name, color: '#ffffff', vertexColors: true, roughness: rau, metalness: 0 }));
    netz.name = 'augen_' + name + '_eyes';
    basis.parent.add(netz);
    netz.bind(basis.skeleton, basis.bindMatrix.clone());
  }
  for (const o of teile) o.parent.remove(o);
}

// Leistung (Messlauf n0.99): Kleidungsteile aus verschiedenen Dateien mit demselben Blender-Material (z. B. „leder“ am Gürtel und
// „leder.001“ an den Stiefeln, „metall“ an Gürtel und Wams) zu einem Netz, ein Zeichenaufruf weniger je Paar und Figur. Nur wenn
// Farbe, Rauheit, Metall und die Karten (gleiche Bildgröße) übereinstimmen und alle Teile am selben Skelett hängen. Das größte
// Teil bleibt (Name, Material, Schatten), die anderen werden in seinen Bindungsraum umgerechnet und angehängt.
function gleicheZusammen(innen) {
  const gruppen = new Map();
  innen.traverse(o => {
    // Körperbereiche (Koerper_…) nie: die Kleidung blendet sie aus und wieder ein (verdeckt), ebenso nichts Ausgeblendetes
    if (!o.isSkinnedMesh || !o.visible || o.name.startsWith('Koerper_') || Array.isArray(o.material) || /eyes/i.test(o.name) || o.material.vertexColors || o.material.transparent) return;
    const m = o.material, karte = k => m[k]?.image ? m[k].image.width + 'x' + m[k].image.height : '-';
    const key = [(m.name || '').toLowerCase().replace(/\.\d+$/, ''), m.type, m.color?.getHexString(), m.roughness?.toFixed(3), m.metalness?.toFixed(3), m.emissive?.getHexString(), m.side,
      ...[...KARTEN, 'emissiveMap', 'metalnessMap'].map(karte)].join('|');
    if (!gruppen.has(key)) gruppen.set(key, []);
    gruppen.get(key).push(o);
  });
  for (const teile of gruppen.values()) {
    if (teile.length < 2) continue;
    teile.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count);
    const basis = teile[0], sk = basis.skeleton;
    const gleichesSkelett = o => o.skeleton.bones.length === sk.bones.length && o.skeleton.bones.every((b, i) => b === sk.bones[i] && o.skeleton.boneInverses[i].equals(sk.boneInverses[i]));
    const attr = Object.keys(basis.geometry.attributes).sort().join();
    const mit = teile.filter(o => gleichesSkelett(o) && Object.keys(o.geometry.attributes).sort().join() === attr && !!o.geometry.index === !!basis.geometry.index);
    if (mit.length < 2) continue;
    const inv = basis.bindMatrix.clone().invert();
    const geos = mit.map(o => { const g = o.geometry.clone(); g.morphAttributes = {}; g.clearGroups(); if (o !== basis) g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.bindMatrix)); return g; });
    const geo = T.mergeGeometries(geos, false);
    if (!geo) continue;
    basis.geometry = geo;
    for (const o of mit) if (o !== basis) o.parent?.remove(o);
  }
}

// Leistung (15.12.): jedes Netz bringt aus der Datei sein eigenes Skelett-Objekt mit (gleiche Knochen, gleiche Ruhe-Matrizen), und
// three rechnet jedes Skelett je Bild neu (94 Knochen-Matrizen). Bei gleichen Knochen und Ruhe-Matrizen teilen sich die Netze eins:
// je Figur einmal statt etwa neunmal.
function skelettTeilen(innen) {
  const skelette = [];
  const gleich = (a, b) => a.bones.length === b.bones.length && a.bones.every((x, i) => x === b.bones[i] && a.boneInverses[i].equals(b.boneInverses[i]));
  innen.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const sk = skelette.find(s => s === o.skeleton || gleich(s, o.skeleton));
    if (!sk) skelette.push(o.skeleton);
    else if (sk !== o.skeleton) o.bind(sk, o.bindMatrix);
  });
}

export class Held {
  // Für Figuren der Karte (Margarete): eigener Satz kleidung, Farben rollen, groesse (Anteil der Heldengröße); clips = Clips des
  // Helden teilen (gleiches Skelett, gleiche Knochennamen), dann lädt nur Körper und Kleidung
  async laden(loader, art = 'mann', { kleidung = KLEIDUNG, rollen = ROLLEN, clips: geteilt = null, groesse = 1 } = {}) {
    const k = art === 'frau' ? 'f' : 'm';
    const [koerper, ...teile] = await Promise.all([
      loader.loadAsync(MODELLE + 'schmal/koerper/' + art + '.glb'),
      ...kleidung.map(t => loader.loadAsync(MODELLE + 'schmal/kleidung/' + art + '/' + t + '_' + k + '.glb').catch(() => null)),
    ]);
    const extra = geteilt ? [] : await Promise.all(CLIP_DATEIEN.map(p => loader.loadAsync(MODELLE + p).catch(() => null)));
    const innen = koerper.scene;
    augenZusammen(innen);
    const clips = new Map(koerper.animations.map(c => [c.name, c]));
    if (geteilt) for (const [n, c] of geteilt) clips.set(n, c);
    this.groesse = groesse;
    extra.forEach((g, i) => { if (g) for (const c of g.animations) if (!NUR[CLIP_DATEIEN[i]] || NUR[CLIP_DATEIEN[i]].test(c.name)) clips.set(c.name, c); });
    // Die Varianten-Pakete liefern den Stamm noch einmal als _1, mit Fußkontakt nachbearbeitet (Füße fest, Knöchel geschlossen,
    // extras.fuss und extras.tempo). Dieser gilt dann statt des älteren gleichnamigen Stamm-Clips.
    for (const [n, c] of clips) {
      const m = VARIANTE.exec(n);
      if (!m || m[2] !== '1' || !clips.has(m[1])) continue;
      const s = c.clone(); s.name = m[1]; s.userData = c.userData;
      clips.set(m[1], s);
    }
    // Sprint für das Renntempo seit 13.12. (7,2 m/s, sprint7.glb, Rumpf 20° vor): ersetzt den älteren Sprint (für 8,7 bis 11 m/s)
    // samt seinen Varianten, damit nicht zufällig der alte, stark vorgeneigte Sprint dazwischen kommt
    if (clips.has('Sprint_7')) {
      const c = clips.get('Sprint_7'), s = c.clone(); s.name = 'Sprint'; s.userData = c.userData;
      for (const n of [...clips.keys()]) if (/^Sprint_\d+$/.test(n)) clips.delete(n);
      clips.set('Sprint', s);
    }

    // Kleidung auf das Skelett des Körpers umbinden, verdeckte Körperbereiche ausblenden
    const knochen = {}, bereiche = {};
    let ziel = null;
    innen.traverse(o => {
      if (o.isBone) knochen[o.name] = o;
      if (o.isMesh && o.name.startsWith('Koerper_')) bereiche[o.name.slice(8)] = o;
      if (!ziel && o.isSkinnedMesh) ziel = o.parent;
    });
    for (const g of teile) {
      if (!g) continue;
      let netz = null;
      g.scene.traverse(o => { if (!netz && o.userData.verdeckt) netz = o; });
      if (!netz) g.scene.traverse(o => { if (!netz && o.isSkinnedMesh) netz = o; });
      if (!netz) continue;
      netz.traverse(o => {
        if (!o.isSkinnedMesh) return;
        o.bind(new T.Skeleton(o.skeleton.bones.map(b => knochen[b.name] || b), o.skeleton.boneInverses), o.bindMatrix.clone());
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          // Umfärben nach Rolle setzt nur die Farbe; Farb- und Normalkarten bleiben, Kacheln wiederholen sich
          const rolle = Object.keys(rollen).find(r => (m.name || '').toLowerCase().includes(r));
          if (rolle) m.color?.set(rollen[rolle]);
          for (const k of KARTEN) if (m[k]) { m[k].wrapS = m[k].wrapT = T.RepeatWrapping; m[k].needsUpdate = true; }
          m.flatShading = false;
          m.roughness = Math.max(m.roughness ?? 0.8, 0.7);
          m.needsUpdate = true;
        }
      });
      ziel.add(netz);
      for (const b of netz.userData.verdeckt || []) if (bereiche[b]) bereiche[b].visible = false;
    }
    gleicheZusammen(innen);
    return this.aufbauen(innen, clips);
  }

  // Figuren 5.6: ganze Figur (Haut, Kleidung, Haar) einer Datei auf dieses Skelett setzen. Skelett, Clips, Griffe und Waffen bleiben,
  // die bisherigen Haut- und Kleidungsnetze gehen raus. So wechselt auch die Klasse mitten im Spiel nur die Netze.
  // Netze …_LOD1/_LOD2 teilen sich die Punkte mit dem Hauptnetz (nur eigene Indizes): stufe(0…2) schaltet um.
  kleiden(gltf) {
    const knochen = {}, alt = [], neu = [];
    let ziel = null;
    this.innen.traverse(o => {
      if (o.isBone && !o.userData.tuch && !o.userData.zusatz) knochen[o.name] ||= o;
      if (o.isSkinnedMesh) { ziel ||= o.parent; alt.push(o); }
      if (o.isBone && (o.userData.tuch || o.userData.zusatz)) alt.push(o);
    });
    gltf.scene.traverse(o => { if (o.isSkinnedMesh) neu.push(o); });
    if (!neu.length) return this;
    ziel ||= this.innen;
    for (const o of alt) o.parent?.remove(o);
    const q = neu[0].skeleton;
    tuchKnochen(q.bones, q.boneInverses, knochen);
    const sk = new T.Skeleton(q.bones.map(b => knochen[b.name]), q.boneInverses.map(m => m.clone()));
    for (const o of neu) {
      if (/_LOD\d$/.test(o.name)) continue;
      const n = new T.SkinnedMesh(o.geometry, o.material);
      n.name = o.name; n.userData.wirft = !/^(Haar|Haut)/.test(o.name);
      n.castShadow = n.userData.wirft; n.receiveShadow = true; n.frustumCulled = false;
      n.bind(sk, o.bindMatrix.clone());
      ziel.add(n);
      const stufen = [o.geometry, ...[1, 2].map(k => neu.find(x => x.name === o.name + '_LOD' + k)?.geometry).filter(Boolean)];
      for (const g of stufen) NETZSTUFEN.set(g, stufen);
    }
    this.stoffFinden();
    return this;
  }

  // Netzstufen und schwingenden Stoff dieser Figur einsammeln (nach dem Ankleiden, auch bei Klonen); alte Figuren haben beides nicht
  stoffFinden() {
    this.netze56 = [];
    this.innen.traverse(o => { const stufen = o.isSkinnedMesh && NETZSTUFEN.get(o.geometry); if (stufen) { o.geometry = stufen[0]; o.visible = true; this.netze56.push({ n: o, stufen }); } });
    if (!this.netze56.length) this.netze56 = null;
    this.lod = 0;
    this.tuecher = this.netze56 ? tuecherFinden(this.innen) : [];
    this.kontakte = [];   // Kleidung, die Beinen und Armen ausweicht (kontakt56.js)
    for (const { n } of this.netze56 || []) { const k = kontaktFuer(n); if (k) { n.kontakt56 = k; this.kontakte.push(k); } }
  }

  // Netzstufe nach Abstand: 0 nah, 1 mittel, 2 fern; kleine Haarnetze ohne eigene Stufen fallen in der Ferne weg
  stufe(k) {
    if (!this.netze56 || k === this.lod) return;
    this.lod = k;
    for (const { n, stufen } of this.netze56) { n.geometry = stufen[Math.min(k, stufen.length - 1)]; if (/^Haar/.test(n.name) && stufen.length === 1) n.visible = k < 2 || n.name === 'HaarKopf'; }
  }

  // Einmal je Bild: Stufe nach dem Abstand zur Kamera. stufeFest (Zahl): feste Stufe, z. B. fürs Profilbild
  stufeWaehlen() {
    if (!this.netze56) return;
    if (this.stufeFest != null) { this.stufe(this.stufeFest); return; }
    if (!FIGURSICHT.kamera) return;
    const d = this.huelle.position.distanceTo(FIGURSICHT.kamera.position), j = this.lod;
    this.weitWeg = d > (this.glattBis ?? 28);   // dahinter ohne Glätten und Fußschluss: dort sieht man es nicht (Mitspieler weiter, es sind höchstens drei)
    let k = 0;
    while (k < FIGURSICHT.stufen.length && d > FIGURSICHT.stufen[k] * (this.stufenMass ?? 1) - (j > k ? FIGURSICHT.luft : 0)) k++;
    this.stufe(k);
  }

  // Umhang, Mantel und Zopf schwingen (tuch.js); nach allen Körperbewegungen des Bildes. In der Ferne (Stufe 2) hängen sie still am Körper.
  tuchBild(dt) {
    if (!this.tuecher?.length && !this.kontakte?.length) return;
    // Pause (fern oder versteckt): danach neu in Ruhelage hängen. Sonst stand der Rock beim Näherkommen kurz dort, wo die Figur zuletzt nah war
    if (!this.huelle.visible || this.lod > (this.tuchBis ?? 1)) { if (this.tuchLief) { this.tuchLief = false; for (const t of this.tuecher) t.start = false; for (const k of this.kontakte) k.ruhe(); } return; }
    this.tuchLief = true;
    this.huelle.updateMatrixWorld(true);
    const wind = this.hauch ? { x: (this.wind?.x || 0) + this.hauch.x, z: (this.wind?.z || 0) + this.hauch.z } : this.wind;   // hauch: Sog und Druck beim Zaubern (kampf/koerperglut.js)
    for (const t of this.tuecher) t.bild(dt, this.huelle.position.y, wind);
    for (const k of this.kontakte) k.bild();
  }

  // Zweite Figur aus derselben Vorlage (Gegner): Skelett und Kleidung geklont, Clips geteilt, Kleidung nach eigenen Rollenfarben.
  // Vor dem Anhängen der Waffen aufrufen, sonst wandern die Waffen mit in den Klon.
  klon(rollen = {}) {
    const innen = T.SkeletonUtils.clone(this.innen);
    innen.position.set(0, 0, 0); innen.rotation.set(0, 0, 0); innen.scale.set(1, 1, 1);
    innen.traverse(o => {
      if (!o.isMesh) return;
      const neu = m => {
        const k = m.clone();
        if (m.maskNode) figurDurchsicht(k, true);   // clone() nimmt maskNode nicht mit: ohne das löste sich kein Gegner vor der Linse auf
        const rolle = Object.keys(rollen).find(r => (k.name || '').toLowerCase().includes(r));
        if (rolle) k.color?.set(rollen[rolle]);
        return k;
      };
      o.material = Array.isArray(o.material) ? o.material.map(neu) : neu(o.material);
    });
    const k = new Held().aufbauen(innen, this.clips, this.skala);
    k._fp = this._fp; k._dt = this._dt; k._ft = this._ft; k._ruhe = this._ruhe;    // gemessene Fußphasen und Drehtabellen gelten auch hier
    elementKlon(k, this);
    return k;
  }

  aufbauen(innen, clips, skala = null) {
    this.clips = clips;
    skelettTeilen(innen);
    this.varianten = new Map();
    for (const n of clips.keys()) {
      const m = VARIANTE.exec(n);
      if (!m || m[2] === '1' || !clips.has(m[1]) || HOECHST[n] < W.laufen) continue;
      if (!this.varianten.has(m[1])) this.varianten.set(m[1], [m[1]]);
      this.varianten.get(m[1]).push(n);
    }
    this.letzteVariante = {};
    this.variantenFrei = {};
    this.buchArm = false;              // Buch in der linken Hand: Arm ruhig vor dem Bauch (buch_schicht.glb), sonst schwingt er mit
    this.buchW = 0; this.buchT = 0;
    // Schatten werfen die großen Teile (Körper, Wams, Hose, Stiefel, weite Kleidung, Waffen). Kleine Teile nicht: Gürtel, Schnallen
    // (…_2), Strümpfe (hose…_1) – im Schattenbild unsichtbar, kosteten aber je Figur 4 Schatten-Aufrufe (Messlauf 15.12.). Der Körper
    // allein reicht nicht als Schattenwerfer: unter der Kleidung ist er ausgespart. Augen, Brauen und Wimpern nie (liegen im Kopf).
    // userData.wirft merkt sich die Wahl für Karten, die Schatten nach Abstand an- und ausschalten (elbfurt.js).
    innen.traverse(o => {
      if (!o.isMesh) return;
      o.userData.wirft = !/eye/i.test(o.name) && !KLEIN.test(o.name);
      o.castShadow = o.userData.wirft; o.receiveShadow = true; o.frustumCulled = false;
    });

    // Größe: Kopfknochen auf 1,62 m (Figur etwa 1,78 m), Breite nach W.breite
    if (skala == null) {
      innen.updateMatrixWorld(true);
      const kopf = innen.getObjectByName('Head');
      const hy = kopf ? kopf.getWorldPosition(new T.Vector3()).y : 1.62;
      skala = 1.62 * (this.groesse || 1) / Math.max(0.1, hy);
    }
    this.skala = skala;
    this.huelle = new T.Group();       // Position und Blickrichtung
    this.neiger = new T.Group();       // Vorlehnen
    this.huelle.add(this.neiger);
    this.neiger.add(innen);
    this.innen = innen;
    // Clips ohne eigene Lage des Gewehrs zeigen die Ruhelage des Knochens: Faust am Kolbenhals
    const gw = innen.getObjectByName('Griff_Gewehr'); if (gw) { gw.position.set(...GEWEHR.hals); gw.quaternion.set(...GEWEHR.halsDreh); }
    this.kopf = innen.getObjectByName('Head');   // Ego-Sicht: Augenpunkt
    this.oberBasis = innen.getObjectByName('OberBasis');   // Hilfsknoten für die Lage des Oberkörpers (basisSpur)
    if (!this.oberBasis) { this.oberBasis = new T.Object3D(); this.oberBasis.name = 'OberBasis'; innen.add(this.oberBasis); }
    this._kn = Object.fromEntries(NACH.map(n => [n, innen.getObjectByName(n)]));
    this._ruhe ||= Object.fromEntries(BASIS_KETTE.map(n => [n, this._kn[n]?.quaternion.clone() || new T.Quaternion()]));
    this._roh = null;
    this.zuck = { x: 0, z: 0, vx: 0, vz: 0 };   // kurzer Stoß in Rumpf und Kopf (zucken)
    this.lehne = 0;                             // Vorlehnen beim Anlaufen, Zurücklehnen beim Bremsen
    this.hals = innen.getObjectByName('Neck') || this.kopf;   // Ego-Sicht: Hals mit Kopf, Kapuze und Kragen ausblenden (Knochen fast auf null)
    this.stoffFinden();
    this.breiteSetzen(W.breite);

    // Animation in zwei Hälften
    this.mixer = new T.AnimationMixer(innen);
    this.teilCache = new Map();
    this.aktionen = new Map();
    this.gang = null;
    this.gangSetzen({ stand: 'Idle', gehen: 'Walk', laufen: 'Run' });
    this.haltung = null;               // Haltung der oberen Hälfte
    this.haltAus = [];                 // ausklingende Haltungen
    this.einmal = null;                // einzelne Bewegung
    this.einAus = [];
    this.phase = 0;
    this.standZeit = 0;
    this.luftAnteil = 0;
    this.gewichte = { stand: 1, gehen: 0, laufen: 0, rennen: 0, rueck: 0, kampf: 0 };
    this.gehWinkel = 0;                // Laufrichtung gegen den Blick (rad, + = links), geglättet
    this.phaseR = 0;                   // eigener Takt fürs Rückwärtsgehen
    this.luftZeit = 0;
    this.sprung = null;                // Absprung-Clip, danach Fallschleife
    this.landung = null;               // Landung als eigene Schicht über dem Gang
    // Drehen im Stand: Turn_L90/R90 laufen nach dem gedrehten Winkel (nicht nach der Zeit), die Hülle dreht gegen,
    // so zeigt der Körper immer in Blickrichtung und die Füße treten mit, statt auf der Stelle zu kreiseln.
    this.drehStand = { winkel: 0, w: 0, ruhe: 0, letzter: null, wirk: 0, seite: null };
    this.neigung = 0;
    this.ruck = 0;          // kurzes Vorkippen (Landung, Doppelsprung), klingt ab
    this.ik = new FussIK(innen, freieStrecke); this.setzt = null;
    this.ueber = new Uebergang(innen, this.oberBasis);   // weiche Übergänge zwischen allen Bewegungen
    this.mitGier = 0;                  // so weit dreht die Hüfte mit, wenn der Oberkörper weiter ausholt als die Taille reicht
    this.haltLauf = 0;                 // Anteil Laufen für die Haltung der Waffe, geglättet
    this.waffen = {};
    this.zielKorrektur = null;         // { an, richtung (Welt), vorwaerts(ziel) } dreht die Brust, damit Lauf oder Hand aufs Ziel zeigen
    this.zielAnteil = 0;
    this.brust = innen.getObjectByName('Chest');
    return this;
  }

  // Breite gleich in x und z: eine ungleiche Skalierung würde die Glieder beim Drehen verzerren
  breiteSetzen(b) { this.innen.scale.set(this.skala * b, this.skala, this.skala * b); }

  // ---------- Clips und Aktionen ----------
  hat(name) { return this.clips.has(name); }
  // Zufällige Variante zu einem Stamm (ohne Varianten der Stamm selbst), nicht dieselbe wie beim letzten Mal
  wahl(stamm) {
    const l = this.varianten.get(stamm); if (!l) return stamm;
    let i = Math.floor(Math.random() * l.length);
    if (l[i] === this.letzteVariante[stamm]) i = (i + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length;
    return (this.letzteVariante[stamm] = l[i]);
  }
  dauer(name) { return this.clips.get(name)?.duration || 0; }
  // kanal: eigene Aktion für denselben Clip (Haltung 'h', Luft 'l'), sonst teilen sich Haltung und Bewegung
  // bzw. Laufen und Luft eine Aktion und überschreiben sich Zeit und Gewicht
  teilClip(name, teil, kanal = '') {
    const key = name + ':' + teil + ':' + kanal;
    if (!this.teilCache.has(key)) {
      const c = this.clips.get(name);
      if (!c) return null;
      const oben = teil === 'oben';
      // Gesichtsformen gehören zum alten Körper, die Figuren aus figuren56/ haben ihn nicht
      const spuren = c.tracks.filter(t => OBEN.test(t.name.split('.')[0]) === oben && !(this.netze56 && /morphTargetInfluences/.test(t.name)));
      if (oben) { const b = basisSpur(c, this._ruhe); if (b) spuren.push(b); }
      this.teilCache.set(key, new T.AnimationClip(c.name + '_' + teil + kanal, c.duration, spuren));
    }
    return this.teilCache.get(key);
  }
  aktion(name, teil, kanal = '') {
    const key = name + ':' + teil + ':' + kanal;
    let a = this.aktionen.get(key);
    if (!a) {
      const c = this.teilClip(name, teil, kanal);
      if (!c) return null;
      a = this.mixer.clipAction(c);
      a.setLoop(T.LoopRepeat, Infinity); a.timeScale = 0; a.setEffectiveWeight(0); a.play();
      this.aktionen.set(key, a);
    }
    return a;
  }

  gangSetzen(g) {
    const alt = this.gang;
    // rennen gilt nur, wenn mitgegeben (sonst bliebe nach einem Waffenwechsel der Sprint der alten Waffe)
    this.gangNamen = { ...(this.gangNamen || {}), rennen: undefined, rueck: undefined, stufen: undefined, ...g };
    const n = this.gangNamen;
    const paar = (name, kanal = '') => ({ o: this.aktion(name, 'oben', kanal), u: this.aktion(name, 'unten', kanal) });
    this.gang = { stand: paar(this.hat(n.stand) ? n.stand : 'Idle'), gehen: paar(this.hat(n.gehen) ? n.gehen : 'Walk'), laufen: paar(this.hat(n.laufen) ? n.laufen : 'Run') };
    // Sprint: eigener mit Waffe (Sprint_Schwert, Sprint_Muskete), sonst der allgemeine; ohne eigenen Sprint bleibt oben der Lauf mit Waffe
    const rn = n.rennen && this.hat(n.rennen) ? n.rennen : 'Sprint';
    this.gang.rennen = this.hat(rn) ? paar(rn) : { o: null, u: null };
    const rk = n.rueck && this.hat(n.rueck) ? n.rueck : 'Walk_Back';
    this.gang.rueck = this.hat(rk) ? paar(rk) : { o: null, u: null };
    this.sprintOben = (n.laufen || 'Run') === 'Run' || rn !== 'Sprint';
    // Kampfgang: nur die Beine; der Oberkörper kommt aus Haltung, Bewegung oder dem Gang mit Waffe
    this.kampf ||= this.hat('Kampf_Geh_V') && this.hat('Kampf_Lauf_V') ? [KAMPF_GEH, KAMPF_LAUF].map(l => l.map(([n, w]) => ({ n, w, u: this.aktion(n, 'unten', 'k'), v: this.clips.get(n).userData?.tempo || 1.3, g: 0 }))) : null;
    // Luft-Dash (eigene Flughaltung, Arme nach hinten) und Waten im Fluss, wenn die Clips da sind
    this.gang.dash = this.hat('Luft_Dash') ? paar('Luft_Dash', 'l2') : { o: null, u: null };
    this.gang.waten = this.hat('Waten') ? paar('Waten', 'w') : { o: null, u: null };
    this.gang.watenStand = this.hat('Waten_Stand') ? paar('Waten_Stand', 'w') : { o: null, u: null };
    // Luft: Fallschleife aus Blender (sonst eine Laufhaltung mit gestreckten Beinen)
    this.gang.luft = paar(this.hat('Jump_Loop') ? 'Jump_Loop' : 'Run', 'l');
    this.luftFest = !this.hat('Jump_Loop');
    if (alt) for (const k of Object.keys(alt)) for (const h of ['o', 'u']) {
      const a = alt[k][h];
      if (a && !Object.values(this.gang).some(p => p[h] === a)) a.setEffectiveWeight(0);
    }
  }

  // Wo im Clip (0..1) der linke Fuß am weitesten vorn ist. Damit laufen Gehen, Laufen und Sprint im selben Schritt,
  // auch wenn die Clips mit verschiedenen Füßen beginnen. Einmal je Clip gemessen.
  fussPhase(name) {
    this._fp ||= new Map();
    if (this._fp.has(name)) return this._fp.get(name);
    let beste = 0;
    const clip = this.clips.get(name), L = this.innen.getObjectByName('FootL'), R = this.innen.getObjectByName('FootR');
    if (clip && L && R) {
      const m = new T.AnimationMixer(this.innen), a = m.clipAction(clip);
      a.play();
      const pl = new T.Vector3(), pr = new T.Vector3(), inv = new T.Matrix4();
      let max = -Infinity;
      for (let i = 0; i < 48; i++) {
        a.time = clip.duration * i / 48; m.update(0); this.innen.updateMatrixWorld(true);
        inv.copy(this.innen.matrixWorld).invert();
        pl.setFromMatrixPosition(L.matrixWorld).applyMatrix4(inv); pr.setFromMatrixPosition(R.matrixWorld).applyMatrix4(inv);
        if (pl.z - pr.z > max) { max = pl.z - pr.z; beste = i / 48; }
      }
      a.stop(); m.uncacheRoot(this.innen);
    }
    this._fp.set(name, beste);
    return beste;
  }
  // Tempo, bei dem die Füße eines Gang-Clips in der Standphase nicht gleiten (m/s bei Abspielrate 1): wie schnell der Fuß,
  // solange er unten ist (höchstens 4 cm über seinem Tiefstwert), unter dem Körper nach hinten wandert. Gemessen am Clip
  // selbst (Rückmeldung 10.12.: Animationen ans neue Tempo anpassen), weil extras.tempo aus der Wurzelbewegung stammt und beim
  // Sprint um ein Viertel zu hoch lag (Füße rutschten bei 11 m/s nach vorn). 0 = nicht messbar.
  fussTempo(name) {
    this._ft ||= new Map();
    if (this._ft.has(name)) return this._ft.get(name);
    let erg = 0;
    const clip = this.clips.get(name), L = this.innen.getObjectByName('FootL'), R = this.innen.getObjectByName('FootR');
    if (clip && L && R) {
      const m = new T.AnimationMixer(this.innen), a = m.clipAction(clip);
      a.play();
      const n = 96, inv = new T.Matrix4(), sk = this.innen.getWorldScale(new T.Vector3()).y, punkte = [[], []];
      for (let i = 0; i <= n; i++) {
        a.time = clip.duration * (i % n) / n; m.update(0); this.innen.updateMatrixWorld(true);
        inv.copy(this.innen.matrixWorld).invert();
        punkte[0].push(new T.Vector3().setFromMatrixPosition(L.matrixWorld).applyMatrix4(inv).multiplyScalar(sk));
        punkte[1].push(new T.Vector3().setFromMatrixPosition(R.matrixWorld).applyMatrix4(inv).multiplyScalar(sk));
      }
      let weg = 0, zeit = 0;
      for (const P of punkte) {
        const ymin = Math.min(...P.map(p => p.y));
        for (let i = 1; i <= n; i++) if (P[i].y < ymin + 0.04 && P[i - 1].y < ymin + 0.04) { weg += P[i - 1].z - P[i].z; zeit += clip.duration / n; }
      }
      erg = zeit > 0.02 ? weg / zeit : 0;
      // Clips mit Flugphase (Sprint_7): der Fuß senkt sich schon vor dem Aufsetzen fast auf Bodenhöhe und steht dabei relativ zum
      // Körper still, das zieht die Messung oben herunter. Stehen Standfenster in extras.fuss (Bilder, 30/s), zählt dann nur dort.
      const fenster = clip.userData?.fuss;
      if (fenster) {
        let w2 = 0, z2 = 0;
        const lage = (k, t) => { a.time = Math.min(clip.duration, t); m.update(0); this.innen.updateMatrixWorld(true); inv.copy(this.innen.matrixWorld).invert(); return new T.Vector3().setFromMatrixPosition(k.matrixWorld).applyMatrix4(inv).multiplyScalar(sk).z; };
        for (const [k, F] of [[L, fenster.L], [R, fenster.R]]) for (const [von, bis] of F || []) {
          if (!(bis > von)) continue;
          w2 += lage(k, von / 30) - lage(k, bis / 30); z2 += (bis - von) / 30;
        }
        const vk = z2 > 0.02 ? w2 / z2 : 0;
        if (vk > 0.3 && erg < 0.75 * vk) erg = vk;
      }
      a.stop(); m.uncacheRoot(this.innen);
      if (!(erg > 0.3 && erg < 20)) erg = 0;
    }
    this._ft.set(name, erg);
    return erg;
  }
  schrittZeit(paar, phase) {
    const a = paar.o || paar.u; if (!a) return 0;
    const c = a.getClip(), name = this.clipName(c);
    return ((phase + this.fussPhase(name)) % 1) * c.duration;
  }
  clipName(c) { return c.name.replace(/_(oben|unten)[a-z]*$/, ''); }

  // Halter an einem Rahmen: 'R' (Griff_R), 'L' (Griff_L), sonst Rahmenname (Griff_Pistole, Griff_Gewehr).
  // Die Rahmen kommen aus Blender (+Y oben): -90° um X ergibt die Spielkonvention (Klinge/Lauf +Z, Oberseite +Y).
  // Waffen sind in Spielmaßen gebaut, die Skalierung des Körpers wird für sie aufgehoben.
  halterBauen(rahmen) {
    const r = this.innen.getObjectByName(rahmen === 'R' ? 'Griff_R' : rahmen === 'L' ? 'Griff_L' : rahmen);
    if (!r) return null;
    const halter = new T.Group(); halter.rotation.x = -Math.PI / 2;
    this.huelle.updateMatrixWorld(true);
    const ws = r.getWorldScale(new T.Vector3()); halter.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z);
    if (/^Griff_/.test(r.name)) halter.userData.gross = halter.scale.x * (this._kn.WristR?.scale.x || 1);
    r.add(halter); this.halterStellen(halter);
    return halter;
  }
  // Waffen behalten ihre Größe, wenn die Hände die der Klasse annehmen; Schwert und Säbel liegen tief in der Faust
  halterStellen(halter) {
    const u = halter.userData; if (!u.gross) return;
    halter.scale.setScalar(u.gross / (this._kn.WristR?.scale.x || 1));
    const l = halter.parent.name === 'Griff_R' && GRIFFLAGE[this.klasse56]; halter.position.set(0, 0, 0);
    if (l) halter.position.set(l[0], l[1], l[2]).multiplyScalar(halter.scale.x).applyQuaternion(halter.quaternion);
  }
  // Hände der Klasse (griffe.js): Größe und Finger um die Waffe. Auch mitten im Spiel beim Wechsel der Klasse
  haende(klasse) {
    handGroesse(this.innen, klasse); this.griff = new Griff(this.innen, klasse); this.hueftHand = new HueftHand(this.innen, klasse); this.gewehrHand = klasse === 'schuetze' ? new GewehrHand(this.innen) : null;
    for (const w of Object.values(this.waffen)) for (const h of [w.halter, ...Object.values(w.neben)]) if (h) this.halterStellen(h);
  }
  // Hält die Hand gerade ihre Waffe?
  haeltWaffe() {
    const w = this.waffen[this.klasse56 === 'schuetze' ? 'muskete' : 'schwert'];
    return !!w && w.halter.visible && w.obj.parent === w.halter;
  }
  waffeAn(name, obj, rahmen) {
    const halter = this.halterBauen(rahmen);
    if (!halter) return null;
    halter.add(obj);
    obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.waffen[name] = { obj, halter, neben: {} };
    halter.visible = false;
    return halter;
  }
  // Waffe vorübergehend an einen anderen Rahmen hängen (z. B. die linke Hand beim Nachladen), lage = Versatz im Halter.
  // Ohne rahmen zurück an den eigenen Halter.
  umhaengen(name, rahmen = null, lage = null) {
    const w = this.waffen[name]; if (!w) return;
    let ziel = w.halter;
    if (rahmen) { ziel = w.neben[rahmen] || (w.neben[rahmen] = this.halterBauen(rahmen)); if (!ziel) return; }
    if (w.obj.parent !== ziel) ziel.add(w.obj);
    w.obj.position.set(lage ? lage[0] : 0, lage ? lage[1] : 0, lage ? lage[2] : 0);
    for (const h of Object.values(w.neben)) if (h) h.visible = w.halter.visible;
  }
  // Arme und Hände liegen beim Zeichnen vor der Kleidung (Tiefenlagen), die Waffen darin also auch
  waffenVor() { if (this.kontakte?.length) for (const w of Object.values(this.waffen)) w.obj.traverse(o => { if (o.isMesh) o.geometry = waffenLage(o.geometry, T); }); }
  waffeZeigen(namen) { for (const [n, w] of Object.entries(this.waffen)) { w.halter.visible = namen.includes(n); for (const h of Object.values(w.neben)) if (h) h.visible = w.halter.visible; } }

  // Haltung der oberen Hälfte: schleife = Clip läuft weiter, sonst festes Bild bei zeit; voll = im Stand auch die Beine; null löst sie
  // lauf: Anteil der Haltung beim Laufen (0 = beim Laufen übernimmt der Gang den Oberkörper, 1 = Haltung bleibt)
  // luft: Anteil der Haltung oben in der Luft und beim Aufkommen; der Rest kommt aus dem Sprung (Beine immer). Fehlt er, gilt lauf
  // nurStand: nur im Stand, beim Gehen, Laufen und in der Luft übernimmt der Gang den Oberkörper (z. B. Buch: dann hält buchArm den linken Arm)
  halte(name, { zeit = 0, schleife = false, tempo = 1, ein = 0.15, voll = false, lauf = 1, luft = lauf, nurStand = false } = {}) {
    if (this.haltung && this.haltung.name === name) { Object.assign(this.haltung, { zeit, schleife, tempo, voll, lauf, luft, nurStand }); return; }
    if (this.haltung) this.haltAus.push(this.haltung);
    this.haltung = null;
    if (!name) return;
    const o = this.aktion(name, 'oben', 'h'), u = this.aktion(name, 'unten', 'h');
    if (!o) return;
    const alt = this.haltAus.find(h => h.name === name);
    this.haltAus = this.haltAus.filter(h => h !== alt);
    this.haltung = { name, o, u, w: alt ? alt.w : 0, schleife, zeit, tempo, voll, lauf, luft, nurStand, t: alt ? alt.t : 0, ein };
  }

  // Einzelne Bewegung: von/bis in Sekunden des Clips, tempo; voll = im Stand auch die Beine, halten = am Ende stehen bleiben
  // danach: Clip, der nahtlos anschließt (z. B. Schurke_K2_Ende: aus dem Hieb zurück in den Stand), sonst löst sich die letzte Pose einfach auf
  spiele(name, { von = 0, bis = null, tempo = 1, ein = 0.07, aus = 0.18, voll = true, halten = false, schleife = false, danach = null } = {}) {
    const o = this.aktion(name, 'oben'), u = this.aktion(name, 'unten');
    if (!o) return 0;
    const ende = bis ?? this.dauer(name);
    const alt = this.einmal?.name === name ? this.einmal : this.einAus.find(e => e.name === name);
    if (this.einmal && this.einmal !== alt) this.einAus.push(this.einmal);
    this.einAus = this.einAus.filter(e => e.name !== name);
    if (alt && alt.w > 0) this.schnitt = true;   // derselbe Clip noch einmal von vorn: Sprung in der Zeit, nicht im Gewicht
    this.einmal = { name, o, u, von, ende, tempo, ein, aus, voll, halten, schleife, danach, t: 0, w: alt ? alt.w : 0 };
    return (ende - von) / tempo;
  }
  // Zeit im Clip der laufenden Bewegung (oder null)
  clipZeit(name) { const e = this.einmal; return e && e.name === name ? this.einmalZeit(e) : null; }
  // schleife: läuft von..ende immer wieder (z. B. Laden_Voll), sonst bleibt die Zeit am Ende stehen
  einmalZeit(e) { const lauf = e.t * e.tempo, d = e.ende - e.von; return e.schleife && d > 0 ? e.von + lauf % d : Math.min(e.ende, e.von + lauf); }
  // Weg der Figur im Clip (Wurzel-Spur, m: x = links, z = vorn) an der jetzigen Stelle, sonst null
  wurzelLage(name = this.einmal?.name) {
    const z = this.clipZeit(name), w = this.clips.get(name)?.userData?.wurzel;
    if (z == null || !w?.length) return null;
    const f = Math.min(w.length - 1, z * 30), i = Math.floor(f), j = Math.min(w.length - 1, i + 1), u = f - i;
    return { x: w[i][0] + (w[j][0] - w[i][0]) * u, z: w[i][2] + (w[j][2] - w[i][2]) * u };
  }
  laeuft(name) { return !!this.einmal && (!name || this.einmal.name === name) && !this.einmal.fertig; }
  // Die gehaltene Bewegung weiterspielen lassen (z. B. nach dem Aufladen): neues Ende und Tempo
  weiter({ bis = null, tempo = 1, halten = false } = {}) {
    const e = this.einmal; if (!e) return 0;
    const jetzt = this.clipZeit(e.name);
    Object.assign(e, { von: jetzt, t: 0, ende: bis ?? this.dauer(e.name), tempo, halten, fertig: false });
    return (e.ende - jetzt) / tempo;
  }
  // weg: Sekunden, in denen die Bewegung verschwindet (Vorgabe 0,12). Haltungen, denen nichts folgt, lösen sich langsamer
  einmalStop(weg = 0.12) { if (this.einmal) { this.einmal.weg = weg; this.einAus.push(this.einmal); this.einmal = null; } }
  // An einem neuen Platz sofort in Haltung stehen (Wiederkehr), nichts blendet aus der alten Lage herüber
  neuStellen() {
    this.einmalStop(); this.setzt?.neu();
    for (const x of [...this.einAus, ...this.haltAus]) x.w = 0;
    if (this.haltung) this.haltung.w = 1;
    for (const k of Object.keys(this.gewichte)) this.gewichte[k] = k === 'stand' ? 1 : 0;
    this.luftAnteil = 0; this.sprungWeg = true; this.ueber.neu();
    this.neuPlatz = (this.neuPlatz || 0) + 1;   // Mitspieler sehen es über netz/spiegel.js
  }

  // Weltlage eines Knochens oder Objekts
  punkt(name, ziel = new T.Vector3()) { const o = this.innen.getObjectByName(name); return o ? o.getWorldPosition(ziel) : null; }

  // Gierwinkel des Body-Knochens über die Zeit eines Dreh-Clips, umgekehrt nachschlagbar: Winkel (Betrag) -> Clipzeit
  drehTabelle(name) {
    this._dt ||= new Map();
    if (this._dt.has(name)) return this._dt.get(name);
    const clip = this.clips.get(name), spur = clip?.tracks.find(t => t.name === 'Body.quaternion');
    let tab = null;
    if (spur) {
      const ip = spur.createInterpolant(), n = 48, zeit = [], gier = [];
      const g0 = new T.Quaternion().fromArray(ip.evaluate(0)).invert(), gq = new T.Quaternion();   // gegen das erste Bild: der Stand selbst darf leicht gedreht sein
      for (let i = 0; i <= n; i++) {
        const t = clip.duration * i / n; gq.fromArray(ip.evaluate(t)).multiply(g0);
        zeit.push(t); gier.push(Math.abs(winkelNorm(2 * Math.atan2(gq.y, gq.w))));
      }
      for (let i = 1; i <= n; i++) gier[i] = Math.max(gier[i], gier[i - 1]);   // gleichmäßig steigend
      tab = { zeit, gier, voll: gier[n] };
    }
    this._dt.set(name, tab);
    return tab;
  }
  drehZeit(tab, winkel) {
    const { zeit, gier } = tab, w = Math.min(Math.abs(winkel), tab.voll);
    for (let i = 1; i < gier.length; i++) if (gier[i] >= w) {
      const f = gier[i] > gier[i - 1] ? (w - gier[i - 1]) / (gier[i] - gier[i - 1]) : 1;
      return zeit[i - 1] + (zeit[i] - zeit[i - 1]) * f;
    }
    return zeit[zeit.length - 1];
  }
  // Liefert die Gier für die Hülle. blick: Blickrichtung der Steuerung; steht: am Boden und kaum Tempo.
  // Kleine Drehungen nimmt die Hüfte, ab etwa 15° treten die Füße. Steht der Blick still, treten die Füße
  // ihren Schritt zu Ende (die Hülle dreht gegen, der Körper bleibt in Blickrichtung) oder gleiten zurück.
  // Ego-Sicht: Kopf (mit Haaren, Kapuze, Hut) verschwindet, sonst steckt die Kamera darin
  // (15.12.: vorher nur der Kopf; Kragen und Kapuzenrand am Hals kamen bei Hieben vor die Kamera)
  kopfZeigen(an) { if (this.hals) this.hals.scale.setScalar(an ? 1 : 0.001); }
  // Augenpunkt in Weltkoordinaten (etwas über dem Kopfknochen); ein ausgeblendeter Hals zählt dafür in voller Größe
  auge(v) {
    if (!this.kopf) return v.copy(this.huelle.position).setY(this.huelle.position.y + 1.68);
    const s = this.hals.scale.x;
    if (s !== 1 && this.hals !== this.kopf) { this.hals.scale.setScalar(1); this.kopf.updateWorldMatrix(true, false); }
    this.kopf.getWorldPosition(v);
    if (s !== 1 && this.hals !== this.kopf) this.hals.scale.setScalar(s);
    v.y += 0.09 * this.skala; return v;
  }

  blickFuer(dt, blick, steht) {
    const d = this.drehStand;
    if (!this.hat('Turn_L90') || !this.hat('Turn_R90')) return blick;
    let delta = d.letzter == null ? 0 : blick - d.letzter;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    d.letzter = blick;
    const VIERTEL = Math.PI / 2;
    if (steht) {
      // Höchstens doppelt so schnell wie im Clip treten; was darüber hinausgeht, dreht die Hülle auf der Stelle
      const max = 2 * VIERTEL / 0.53 * dt;
      d.winkel += Math.max(-max, Math.min(max, delta));
      d.ruhe = Math.abs(delta) > 0.0015 ? 0 : d.ruhe + dt;
      // Einblenden über die ersten gut 10° (die Haltung im Stand steht etwas anders als der Dreh-Clip),
      // ausblenden langsam, damit die Füße nicht sichtbar rutschen
      if (d.ruhe > 0.12) {
        if (Math.abs(d.winkel) >= 0.25) d.winkel += Math.sign(d.winkel) * Math.min(VIERTEL / 0.53 * dt, VIERTEL - Math.abs(d.winkel) + 1e-4);
        else d.w = Math.max(0, d.w - dt / 0.35);
      } else d.w = Math.max(d.w, Math.min(1, Math.abs(d.winkel) / 0.2, d.w + dt / 0.15));
      // Volle Vierteldrehung: der Clip beginnt von vorn, die Füße stehen jetzt in Blickrichtung
      if (d.winkel >= VIERTEL) d.winkel -= VIERTEL;
      if (d.winkel <= -VIERTEL) d.winkel += VIERTEL;
    } else {
      d.ruhe = 0;
      d.w = Math.max(0, d.w - dt / 0.12);
    }
    if (d.w <= 0) d.winkel = 0;
    d.gegen = -d.wirk * d.winkel; d.frisch = true;
    return blick + d.gegen;
  }

  // tempo: waagrechtes Tempo (m/s), amBoden, steigt, ereignis: 'sprung' | 'doppel' | 'landung', fall: Aufpralltempo
  // grund: { welt, ohne, fuss } für die Füße am Hang; klettert: zieht sich gerade an einer Kante hoch
  // rueck: Anteil rückwärts zur Blickrichtung (nur bei fester Blickrichtung, z. B. beim Zielen)
  // richtung: Laufrichtung gegen den festen Blick (rad, + = links, 0 = vorwärts) beim Zielen, Zuschlagen und Umkreisen; null = Blick folgt dem Lauf
  // haelt: losgelassen, bremst bis zum Stehen; will: der Spieler lenkt gerade in eine Richtung
  // dash: Luft-Dash läuft (steuerung.luftDash); wasser: Wassertiefe an den Füßen in m (Waten ab 0,35 m, voll ab 0,65 m)
  bild(dt, { tempo, amBoden, steigt, ereignis = null, fall = 0, grund = null, klettert = false, rueck = 0, rutscht = false, dash = false, wasser = 0, richtung = null, haelt = false, will = false }) {
    const g = this.gang;
    this.rutschen(dt, rutscht);
    if (ereignis === 'doppel') this.ruck = 0.22;
    if (ereignis === 'landung') this.ruck = Math.min(0.08, Math.max(0, (fall - 5) * 0.006));
    // Absprung: kurzer Clip ab kurz vor dem Abheben (die Physik springt sofort), dann die Fallschleife
    if (amBoden) this.ausSprung = false;
    if (ereignis === 'sprung' || ereignis === 'doppel') {
      this.ausSprung = true;
      const ausLauf = tempo > 1.5 || ereignis === 'doppel';
      const stamm = ausLauf ? 'Jump_Start_Lauf' : 'Jump_Start_Stand';
      if (this.hat(stamm)) {
        const name = this.wahl(stamm), z = ZEITEN[name] || {};
        if (this.sprung && this.sprung.name !== name) { this.sprung.o.setEffectiveWeight(0); this.sprung.u?.setEffectiveWeight(0); }
        // v2 aus dem Stand: Füße heben in Bild 5 ab (die Physik springt sofort), ab Bild 26 Flughaltung = Fallschleife Bild 0
        const von = (z.von ?? 2) / 30, ende = z.ende ? Math.min(this.dauer(name), z.ende / 30) : this.dauer(name);
        // Abspieltempo nach der Sprunghöhe (Rückmeldung 10.12.): die Flughaltung soll etwa am höchsten Punkt erreicht sein.
        // Steigzeit = Wurzel(2 h / g); Doppelsprung wie bisher etwas rascher, beide in vernünftigen Grenzen
        const h = ereignis === 'doppel' ? W.doppelsprung : W.sprunghoehe, steig = Math.sqrt(2 * Math.max(0.2, h) / Math.max(1, W.schwerkraft));
        const tempo = ereignis === 'doppel' ? klemm((ende - von) / steig, 1.1, 1.6) : klemm((ende - von) / steig, 0.9, 1.35);
        this.sprung = { name, o: this.aktion(name, 'oben', 's'), u: this.aktion(name, 'unten', 's'), von, ende, tempo, t: 0, w: 1 };
        this.luftZeit = 0;
      }
    }
    // Landung: weich oder hart nach Aufpralltempo, als Schicht über dem Gang (beim Laufen nur oben und schwächer)
    if (ereignis === 'landung' && fall > 2.5) {
      const stamm = fall > HART && this.hat('Jump_Land_Hart') ? 'Jump_Land_Hart' : 'Jump_Land';
      if (this.hat(stamm)) {
        const name = this.wahl(stamm), z = ZEITEN[name] || {};
        if (this.landung && this.landung.name !== name) { this.landung.o.setEffectiveWeight(0); this.landung.u?.setEffectiveWeight(0); }
        // v2: weiche Landung federt in Bild 4 bis 8 tief ab und ist ab Bild 24 wieder aufrecht (Rest wäre nur Stehen); t läuft in Clipzeit ab dem Bodenkontakt
        this.landung = { name, o: this.aktion(name, 'oben', 'a'), u: this.aktion(name, 'unten', 'a'), t: (z.von || 0) / 30, ende: z.ende ? Math.min(this.dauer(name), z.ende / 30) : this.dauer(name), w: 1, voll: true };
      }
    }

    // Gang-Mischung nach Tempo: Stand, Gehen, Laufen, Sprint; rückwärts statt vorwärts
    // Kehrt er mitten im Lauf um, ist er kurz fast am Stehen: die Beine laufen durch, der Körper bleibt im Lauf
    this.imLauf = tempo > 2.2 ? 0.3 : Math.max(0, (this.imLauf || 0) - dt); const kehrt = will && amBoden && this.imLauf > 0 ? 3.4 : 0, tg = Math.max(tempo, kehrt);
    const zielStand = kehrt ? 0 : haelt ? 1 - klemm((tempo - 0.4) / 2.4, 0, 1) : 1 - Math.min(1, tempo / 0.9);   // beim Bremsen richtet er sich schon auf
    // stufen [m/s]: bis dahin nur Gehen, ab da nur Laufen (langsame Gegner); sonst wie beim Helden
    const [vG, vL] = this.gangNamen.stufen || [W.gehen, W.laufen], t = klemm((tg - vG) / Math.max(0.1, vL - vG), 0, 1);
    const s = g.rennen.u ? klemm((tempo - W.laufen) / Math.max(0.1, W.rennen - W.laufen), 0, 1) : 0;
    // Kampfgang bei festem Blick; geradeaus im vollen Sprint bleibt der Sprint
    const kf = this.kampf && /^(Walk|Run)/.test(this.gangNamen.gehen) && richtung != null && !(Math.abs(richtung) < 0.45 && tempo > W.laufen * 1.15) ? 1 : 0;
    if (kf) { const ri = winkelNorm(richtung - this.mitGier); this.gehWinkel = this.gewichte.kampf < 0.05 ? ri : winkelNorm(this.gehWinkel + winkelNorm(ri - this.gehWinkel) * Math.min(1, dt * 14)); }
    const r = g.rueck.u && !kf ? klemm(rueck, 0, 1) : 0;
    const vor = (1 - zielStand) * (1 - r) * (1 - kf);
    const ziele = { stand: zielStand, gehen: vor * (1 - t), laufen: vor * t * (1 - s), rennen: vor * t * s, rueck: (1 - zielStand) * r, kampf: (1 - zielStand) * kf };
    // Die Beine folgen dem Tempo rasch: beim Anhalten steht die Figur, sobald der Körper steht (kein Weiterlaufen auf der Stelle)
    const f = Math.min(1, dt * (zielStand > this.gewichte.stand ? 15 : 12));
    // Loslaufen aus dem Stand: der Takt beginnt mit dem linken Standbein unter dem Körper, rechts schwingt vor (kein Beinsprung)
    if (this.gewichte.stand > 0.92 && zielStand < 0.9) this.phase = 0.24;
    for (const k of Object.keys(ziele)) this.gewichte[k] += (ziele[k] - this.gewichte[k]) * f;
    this.gangVarianten();
    this.luftAnteil += ((amBoden ? 0 : 1) - this.luftAnteil) * Math.min(1, dt * (amBoden ? 14 : this.sprung ? 22 : 9));

    // Schritte von Gehen, Laufen und Sprint im Gleichtakt (gemeinsame Phase, 0 = linker Fuß vorn)
    const dG = g.gehen.o?.getClip().duration || 1, dL = g.laufen.o?.getClip().duration || 1;
    const dS = g.rennen.u?.getClip().duration || 1, dR = g.rueck.u?.getClip().duration || 1;
    const clipTempo = (p, std) => {
      const a = p.u || p.o; if (!a) return std;
      const n = this.clipName(a.getClip());
      return this.fussTempo(n) || this.clips.get(n)?.userData?.tempo || GANG_TEMPO[n] || std;
    };
    const freqG = Math.max(0.55, tempo / clipTempo(g.gehen, CLIP_TEMPO.gehen)) / dG, freqL = Math.max(0.7, tempo / clipTempo(g.laufen, CLIP_TEMPO.laufen)) / dL;
    const freqS = Math.max(0.7, tempo / clipTempo(g.rennen, CLIP_TEMPO.rennen)) / dS;
    // Höchstens 2,3 Doppelschritte je Sekunde (4,6 Schritte/s, schneller Sprint): darüber wirkt der Lauf hektisch; dann gleitet
    // der Fuß lieber ein wenig (Sprint-Clip mit kurzem Bodenkontakt)
    const KADENZ = 2.3;
    let freq = Math.min(KADENZ, freqG) + (Math.min(KADENZ, freqL) - Math.min(KADENZ, freqG)) * t; freq += (Math.min(KADENZ, freqS) - freq) * s;
    // was ohne Grenze nötig wäre: den Rest holt ein längerer Schritt (fuss_ik.strecken), bis 1,4-fach
    let freqVoll = freqG + (freqL - freqG) * t; freqVoll += (freqS - freqVoll) * s;
    // Kampfgang: die beiden Nachbar-Richtungen mischen, Takt aus dem Tempo der Mischung (so rutschen die Füße in keiner Richtung)
    const kw = this.gewichte.kampf;
    if (this.kampf && kw > 0.001) {
      const fK = this.kampfMischen(tempo);
      freq += (Math.min(KADENZ, fK) - freq) * kw; freqVoll += (fK - freqVoll) * kw;
    }
    const weiteZiel = amBoden && tempo > 1 ? klemm(freqVoll / Math.max(0.1, freq), 1, 1.4) : 1;
    this.schrittWeite = (this.schrittWeite || 1) + (weiteZiel - (this.schrittWeite || 1)) * Math.min(1, dt * 8);
    const phaseAlt = this.phase;
    this.phase = (this.phase + dt * freq * (amBoden ? 1 : 0.25)) % 1;
    // Fußaufsatz für den Schritt-Ton: die Phase läuft über 0 (links) oder 0,5 (rechts), nur am Boden und in Bewegung
    this.tritt = amBoden && tempo > 0.6 && (phaseAlt < 0.5) !== (this.phase < 0.5);
    this.phaseR = (this.phaseR + dt * Math.max(0.5, tempo / clipTempo(g.rueck, CLIP_TEMPO.rueck)) / dR * (amBoden ? 1 : 0.25)) % 1;
    this.standZeit = (this.standZeit + dt) % (g.stand.o?.getClip().duration || 1);
    const dLuft = g.luft.o?.getClip().duration || 1;
    this.luftZeit += dt;
    const zG = this.schrittZeit(g.gehen, this.phase), zL = this.schrittZeit(g.laufen, this.phase);
    const zS = this.schrittZeit(g.rennen, this.phase), zR = this.schrittZeit(g.rueck, this.phaseR);
    // Luft-Dash: kurz einblenden (0,08 s), nach dem Dash noch 0,15 s halten; Waten nach Tiefe, Zeit wie das Gehen
    this.dashNach = dash ? 0.15 : Math.max(0, (this.dashNach || 0) - dt);
    this.dashW = (this.dashW || 0) + ((g.dash.o && (dash || this.dashNach > 0) && !amBoden ? 1 : 0) - (this.dashW || 0)) * Math.min(1, dt / 0.08);
    this.watW = (this.watW || 0) + ((g.waten.u ? klemm((wasser - 0.35) / 0.3, 0, 1) : 0) - (this.watW || 0)) * Math.min(1, dt * 6);
    const zW = this.schrittZeit(g.waten, this.phase);
    if (this.kampf) for (const l of this.kampf) for (const k of l) k.u.time = this.phase * k.u.getClip().duration;
    for (const h of ['o', 'u']) {
      if (g.waten[h]) g.waten[h].time = zW;
      if (g.watenStand[h]) g.watenStand[h].time = this.standZeit % (g.watenStand[h].getClip().duration || 1);
      if (g.dash[h]) g.dash[h].time = this.luftZeit % (g.dash[h].getClip().duration || 1);
      if (g.gehen[h]) g.gehen[h].time = zG;
      if (g.laufen[h]) g.laufen[h].time = zL;
      if (g.rennen[h]) g.rennen[h].time = zS;
      if (g.rueck[h]) g.rueck[h].time = zR;
      if (g.luft[h]) g.luft[h].time = this.luftFest ? dLuft * 0.3 : this.luftZeit % dLuft;
      if (g.stand[h]) g.stand[h].time = this.standZeit;
    }
    // Absprung fortschreiben und in die Fallschleife ausblenden
    const sp = this.sprung;
    let sw = 0;
    if (sp) {
      sp.t += dt;
      const ct = sp.von + sp.t * sp.tempo;
      sp.o.time = Math.min(ct, sp.ende); if (sp.u) sp.u.time = sp.o.time;
      if (ct >= sp.ende) sp.w -= dt / 0.2;
      sw = klemm(sp.w, 0, 1);
      if (sp.w <= 0 || (amBoden && sp.t > 0.1)) { sp.o.setEffectiveWeight(0); sp.u?.setEffectiveWeight(0); this.sprung = null; sw = 0; }
    }
    // Landung fortschreiben: ausblenden über die letzten 0,12 s
    const la = this.landung;
    if (la) {
      la.t += dt;
      la.o.time = Math.min(la.t, la.ende); if (la.u) la.u.time = la.o.time;
      const bewegtL = klemm(tempo / 1.2, 0, 1);
      // wer gleich weiterläuft, federt nur kurz: bei Tempo blendet die Landung nach dem tiefsten Punkt schnell aus
      if (bewegtL > 0.5 && la.t > 0.3) la.ende = Math.min(la.ende, la.t + 0.15);
      la.w = klemm((la.ende - la.t) / 0.2, 0, 1) * (1 - 0.5 * bewegtL);
      if (!amBoden || la.t >= la.ende) { la.o.setEffectiveWeight(0); la.u?.setEffectiveWeight(0); this.landung = null; }
    }

    // Einzelne Bewegung fortschreiben
    if (this.einmal?.danach && this.einmal.von + (this.einmal.t + dt) * this.einmal.tempo >= this.einmal.ende && this.hat(this.einmal.danach)) this.spiele(this.einmal.danach, { ein: 0.05, aus: 0.25, voll: this.einmal.voll });
    const e = this.einmal;
    if (e) {
      e.t += dt;
      const ct = e.von + e.t * e.tempo;
      const zeit = this.einmalZeit(e);
      e.o.time = zeit; if (e.u) e.u.time = zeit;
      if (ct >= e.ende && !e.halten && !e.schleife) { e.fertig = true; e.w -= dt / e.aus; if (e.w <= 0) { e.w = 0; this.einAus.push(e); this.einmal = null; } }
      else e.w = Math.min(1, e.w + dt / e.ein);
    }
    for (const x of this.einAus) x.w -= dt / (x.weg || 0.12);
    // Haltung
    const hz = this.haltung;
    if (hz) {
      hz.t = tempo > 1.2 && hz.lauf === 0 && /_Locker$/.test(hz.name) ? 0 : hz.t + dt * hz.tempo;   // nach dem Lauf beginnt das ruhige Stehen von vorn, nicht mitten in einer Geste
      const d = hz.o.getClip().duration || 1;
      const zeit = hz.schleife ? hz.t % d : hz.zeit;
      hz.o.time = zeit; if (hz.u) hz.u.time = zeit;
      hz.w = Math.min(1, hz.w + dt / hz.ein);
    }
    for (const x of this.haltAus) x.w -= dt / 0.15;
    const weg = x => { if (x.w > 0) return true; x.o.setEffectiveWeight(0); x.u?.setEffectiveWeight(0); return false; };
    this.einAus = this.einAus.filter(weg);
    this.haltAus = this.haltAus.filter(weg);

    // Gewichte je Hälfte nach Vorrang: Bewegung, ausklingende Bewegungen, Haltung, ausklingende Haltungen, Gang.
    // Unten zählen Bewegung und Haltung nur, wenn sie voll sind und die Figur steht.
    // geglättet: beim Loslaufen und Anhalten wechseln die Beine über gut 0,1 s statt in einem Bild
    this.bewegtW = (this.bewegtW || 0) + (klemm(tempo / 1.2, 0, 1) - (this.bewegtW || 0)) * Math.min(1, dt * 14);
    // Im Ansturm (schneller als jeder Lauf) gleitet die Figur im Ausfallschritt ihres eigenen Clips statt zu rennen
    this.stossW = (this.stossW || 0) + (klemm((tempo - W.rennen * 1.5) / 3, 0, 1) - (this.stossW || 0)) * Math.min(1, dt * 20);
    const bewegt = (this.bewegtW < 0.01 ? 0 : this.bewegtW > 0.99 ? 1 : this.bewegtW) * (1 - this.stossW);
    this.haltLauf += (t - this.haltLauf) * Math.min(1, dt * 10);
    const schichten = [];
    if (this.einmal) schichten.push(this.einmal);
    schichten.push(...this.einAus);
    if (this.rutsch) schichten.push(this.rutsch);
    // Aufkommen über der Haltung: die Beine federn ganz, oben bleibt so viel von der Haltung wie in der Luft (Gewehr in beiden Händen)
    if (this.landung) { this.landung.oben = this.haltung && !this.haltung.nurStand ? 1 - klemm(this.haltung.w, 0, 1) * this.haltung.luft : 1; schichten.push(this.landung); }
    if (this.haltung) schichten.push(this.haltung);
    schichten.push(...this.haltAus);
    // Beim Drehen im Stand treten die Beine, auch wenn eine Haltung (z. B. Zielen) sonst unten mitläuft
    const drehU = klemm(this.drehStand.w, 0, 1);
    const frei = this.ausSprung && !dash ? this.luftAnteil * (1 - this.stossW) : 0;
    let restO = 1, restU = 1;
    for (const s of schichten) {
      const halt = s === this.haltung || this.haltAus.includes(s), wg = klemm(s.w, 0, 1), la = halt ? this.luftAnteil : 0;
      const w = wg * (halt ? (1 - (1 - s.lauf) * this.haltLauf) * (1 - la) + s.luft * la : 1) * (s.nurStand ? 1 - Math.max(bewegt, la) : 1);
      // Leichter Treffer mit der Waffe in der Hand: der Körper zuckt, die Hände lassen Schwert und Gewehr nicht los
      if (!halt && s.name && LEICHT.test(s.name)) s.oben = this.haltung && !this.haltung.nurStand ? 1 - 0.55 * klemm(this.haltung.w, 0, 1) * this.haltung.luft : 1;
      const wo = w * (s.oben ?? 1);
      s.o.setEffectiveWeight(wo * restO); restO *= 1 - wo;
      // In der Luft springen die Beine, auch in Kampfhaltung (sonst schwebte die Figur starr hoch und runter)
      const wu = s.immer ? w : s.voll ? (halt ? wg * (1 - bewegt) * (1 - drehU) * (1 - la) : w * (1 - bewegt) * (s.name && !FLUG.test(s.name) ? 1 - frei : 1)) : 0;
      s.u?.setEffectiveWeight(wu * restU); restU *= 1 - wu;
    }
    const boden = 1 - this.luftAnteil;
    const gw = this.gewichte;
    // Drehen im Stand: Clip nach Seite wählen, Zeit aus dem gedrehten Winkel
    const ds = this.drehStand, dw = klemm(ds.w, 0, 1);
    const seite = ds.winkel >= 0 ? 'Turn_L90' : 'Turn_R90';
    let dreh = null;
    if (dw > 0 && this.hat(seite)) {
      dreh = { o: this.aktion(seite, 'oben', 'd'), u: this.aktion(seite, 'unten', 'd') };
      if (ds.seite && ds.seite !== seite) { const alt = { o: this.aktion(ds.seite, 'oben', 'd'), u: this.aktion(ds.seite, 'unten', 'd') }; alt.o.setEffectiveWeight(0); alt.u.setEffectiveWeight(0); }
      ds.seite = seite;
      const tab = this.drehTabelle(seite);
      const zeit = tab ? this.drehZeit(tab, ds.winkel) : 0;
      dreh.o.time = zeit; dreh.u.time = zeit;
    } else if (ds.seite) {
      const alt = { o: this.aktion(ds.seite, 'oben', 'd'), u: this.aktion(ds.seite, 'unten', 'd') }; alt.o.setEffectiveWeight(0); alt.u.setEffectiveWeight(0);
      ds.seite = null; ds.wirk = 0;
    }
    for (const [h, rest] of [['o', restO], ['u', restU]]) {
      // Oben mit Nahkampfwaffe: statt Sprint der Lauf mit Waffe; ohne Rückwärts-Clip oben der Gang
      const rennenHier = h === 'u' || this.sprintOben ? gw.rennen : 0;
      // Waten: oben nur, solange keine Haltung oder Bewegung oben liegt (rest), unten statt Stand und Gang
      const ww = this.watW || 0, nw = 1 - ww, dsh = this.dashW || 0;
      // Kampfgang: unten eigene Beine, oben trägt der Gang mit Waffe (Gehen oder Laufen nach Tempo)
      const kO = h === 'o' ? gw.kampf : 0;
      g.stand[h]?.setEffectiveWeight(gw.stand * boden * rest * (1 - dw) * nw);
      if (dreh) { dreh[h]?.setEffectiveWeight(gw.stand * boden * rest * dw * nw); if (h === 'u') this.drehStand.wirk = gw.stand * boden * rest * dw * nw; }
      g.gehen[h]?.setEffectiveWeight((gw.gehen + kO * (1 - t)) * boden * rest * nw);
      g.laufen[h]?.setEffectiveWeight((gw.laufen + gw.rennen - rennenHier + kO * t) * boden * rest * nw);
      if (h === 'u' && this.kampf) for (const l of this.kampf) for (const k of l) k.u.setEffectiveWeight(k.g * gw.kampf * boden * rest * nw);
      g.rennen[h]?.setEffectiveWeight(rennenHier * boden * rest * nw);
      g.rueck[h]?.setEffectiveWeight(gw.rueck * boden * rest * nw);
      g.watenStand[h]?.setEffectiveWeight(gw.stand * boden * rest * ww);
      g.waten[h]?.setEffectiveWeight((gw.gehen + gw.laufen + gw.rennen + gw.rueck + gw.kampf) * boden * rest * ww);
      g.luft[h]?.setEffectiveWeight(this.luftAnteil * rest * (1 - sw) * (1 - dsh));
      g.dash[h]?.setEffectiveWeight(this.luftAnteil * rest * (1 - sw) * dsh);
      if (sp && this.sprung) sp[h]?.setEffectiveWeight(this.luftAnteil * rest * sw);
    }
    if (this._roh) for (const r of this._roh) { r.k.quaternion.copy(r.q); r.k.position.copy(r.p); }
    this.griff?.vor(); this.gewehrHand?.vor(); this.hueftHand?.vor(); this.mixer.update(dt);
    this._roh ||= [...new Set([...Object.values(this._kn), ...this.ueber.k.map(k => k.o)])].filter(Boolean).map(k => ({ k, q: new T.Quaternion(), p: new T.Vector3() }));
    for (const r of this._roh) { r.q.copy(r.k.quaternion); r.p.copy(r.k.position); }
    this.buchArmBild(dt, restO);
    // Drehen im Stand: die Beine drehen im Clip, die Hülle dreht gegen (mit dem Gewicht dieses Bildes, sonst zuckt die Hüfte beim
    // Ein- und Ausblenden); was oben nicht aus dem Dreh-Clip kommt, geht mit
    if (ds.frisch) { const neu = -ds.wirk * ds.winkel; this.huelle.rotation.y += neu - ds.gegen; ds.gegen = neu; ds.frisch = false; }
    if (dw > 0) this.oberBasis.quaternion.normalize().premultiply(_q.setFromAxisAngle(OBEN_ACHSE, ds.winkel * (ds.wirk - gw.stand * boden * restO * dw * (1 - (this.watW || 0)))));
    this.mitdrehen(dt);
    this.uebergaenge(dt); if (!this.weitWeg) this.gewehrGleiten();
    if (this.griff && !this.weitWeg) { this.griff.nach(dt, this.haeltWaffe()); this.hueftHand?.bild(dt, this.haeltWaffe(), !!this.einmal && !this.einmal.fertig, this.gewehrHand?.g > 0.01); this.gewehrHand?.bild(dt, this.haeltWaffe()); }
    this.oberkoerper(dt);
    if (amBoden && !klettert && !rutscht && restU > 0.3) this.ik.strecken(1 + ((this.schrittWeite || 1) - 1) * (1 - this.luftAnteil) * klemm((restU - 0.3) / 0.6, 0, 1), this.gehWinkel * kw + this.mitGier);
    if (grund) this.ik.anwenden(dt, grund.welt, grund.ohne, grund.fuss, amBoden && !klettert && restU > 0.5);
    // Anhalten: ein Fuß nach dem anderen (nachsetzen.js), nur bei Helden und nur, solange kein Hieb und kein Sprung die Beine führt
    const fu = this.klasse56 && !this.weitWeg ? this.setzt ||= new Nachsetzen(this.ik, this.huelle) : null;
    fu?.bild(dt, tempo, haelt, amBoden && !klettert && !rutscht && !this.sprung && !this.landung && dw < 0.3 && this.watW < 0.5 && !(this.einmal?.voll && !this.einmal.fertig));
    if (!this.weitWeg) this.ik.schliessen(rutscht, dt);
    fu?.merken(dt);
    this.zielen(dt);
    this.kopfBlick(dt);
    this.ladestockBild();

    // Leicht vorlehnen beim Rennen, in der Luft beim Steigen etwas zurück; Ruck klingt schnell ab. Keine Seitenneigung.
    const zielNeig = klettert ? 0.3 : rutscht ? -0.12 : amBoden ? Math.max(0, tempo - W.laufen) / Math.max(1, W.rennen - W.laufen) * 0.07 : (steigt ? -0.05 : 0.03);
    this.neigung += (zielNeig - this.neigung) * Math.min(1, dt * 6);
    // Gewicht beim Anlaufen und Bremsen: der Körper kippt kurz in die Beschleunigung (höchstens gut 5°), dann richtet er sich auf
    const beschl = dt > 1e-4 && amBoden && !rutscht && !klettert && this.tempoAlt != null ? klemm((tempo - this.tempoAlt) / dt, -30, 30) : 0;
    this.tempoAlt = tempo;
    // Als Feder: nach dem Bremsen schwingt der Körper noch einmal leicht nach vorn, statt auf der Stelle einzufrieren
    const lz = klemm(beschl * 0.0065, -0.1, 0.12) * (kw > 0.5 ? Math.cos(this.gehWinkel) : 1), ld = Math.min(dt, 0.05);
    this.lehneV = (this.lehneV || 0) + ((lz - this.lehne) * 150 - (this.lehneV || 0) * 14) * ld; this.lehne = klemm(this.lehne + this.lehneV * ld, -0.12, 0.14);
    this.ruck = Math.max(0, this.ruck - dt * 0.9);
    this.neiger.rotation.z = 0;
    this.neiger.rotation.x = this.neigung + this.ruck + this.lehne;
    this.stufeWaehlen();
    if (this.adern) koerperGlut(this, dt);   // Adern, Sog am Stoff, Zittern und Rückstoß beim Zaubern
    elementBild(this, dt);                    // Aussehen im Element: Adern, Wachsen, Verderbnis
    this.tuchBild(dt);
  }

  // Taille: der Oberkörper dreht höchstens TAILLE gegen die Hüfte der Beine. Was darüber hinausgeht (Drehhieb im Laufen), drehen Hüfte
  // und Füße mit, die Schritte passen sich an (gehWinkel). Danach geht die Hüfte auf dem kürzeren Weg zurück nach vorn.
  mitdrehen(dt) {
    const k = this._kn; if (!k.Body || !k.FootL || !k.FootR) return;
    const gier = q => Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
    const unten = OK_.A.copy(k.Body.quaternion).multiply(k.Hips.quaternion).multiply(k.Abdomen.quaternion), dreh = winkelNorm(gier(this.oberBasis.quaternion) - gier(unten) - this.mitGier);
    const drueber = dreh > TAILLE ? dreh - TAILLE : dreh < -TAILLE ? dreh + TAILLE : 0;
    if (drueber) this.mitGier += drueber; else this.mitGier -= winkelNorm(this.mitGier) * Math.min(1, dt * 7);
    this.mitGier = winkelNorm(this.mitGier);
    if (Math.abs(this.mitGier) < 1e-3) { this.mitGier = 0; return; }
    _q.setFromAxisAngle(OBEN_ACHSE, this.mitGier);
    for (const x of [k.Body, k.FootL, k.FootR]) { x.quaternion.premultiply(_q); x.position.applyQuaternion(_q); }
  }

  // Übergänge (uebergang.js): wie stark die Clips gerade wechseln, wie rasch der Körper dem neuen folgt, dann glätten.
  // Ein Hieb übernimmt schnell (nach seiner Einblendzeit), Absprung und Landung auch; zurück in Stand und Gang geht es weicher.
  uebergaenge(dt) {
    const U = this.ueber, e = this.einmal, sum = { o: 0, u: 0 };
    for (const a of this.aktionen.values()) {
      const w = a._effectiveWeight, h = a._teil ||= /_oben[a-z0-9]*$/.test(a.getClip().name) ? 'o' : 'u';
      sum[h] += Math.abs(w - (a._wAlt ?? 0)); a._wAlt = w;
    }
    if (this.schnitt) { sum.o = sum.u = 1; this.schnitt = false; }
    if (dt > 1e-5) { U.wechsel('o', sum.o / dt, dt); U.wechsel('u', sum.u / dt, dt); }
    const eil = e && !e.fertig && e.t < 0.3 ? klemm((0.12 - e.ein) / 0.08, 0, 1) : 0, sprung = (this.sprung && this.sprung.t < 0.25) || (this.landung && this.landung.t < 0.3);
    U.eile.o = eil; U.eile.u = sprung ? Math.max(eil, 0.7) : eil;
    if (this.weitWeg) U.neu(); else U.bild(dt, this.drehStand.gegen || 0);
  }

  // Gewehr zwischen Lauf und lockerem Stand: Gemischt flog es quer neben der Hand vorbei. So gleitet es durch die rechte Faust, von der
  // Laufhaltung (Hand am Kolbenhals) bis zum abgestellten Gewehr (Hand unter der Mündung). Die Clips _Ab und _Auf führen es selbst
  gewehrGleiten() {
    const g = this.klasse56 === 'schuetze' && this.innen && (this._gewehr ??= this.innen.getObjectByName('Griff_Gewehr') || null);
    if (!g || /_(Ab|Auf)$/.test(this.einmal?.name || '')) return;
    const G = GLEITEN, w = klemm(_v.copy(g.position).sub(G.hals).dot(G.weg) / G.weg.lengthSq(), 0, 1), seit = g.position.distanceTo(_v.copy(G.hals).addScaledVector(G.weg, w));
    const an = klemm(Math.min(w, 1 - w) / 0.06, 0, 1) * klemm(1.5 - seit / 0.04, 0, 1);   // seitlich daneben: kein Wechsel zum lockeren Stand, sondern der Anschlag
    if (an > 0) g.position.lerp(_v.set(0, GEWEHR.von + (GEWEHR.bis - GEWEHR.von) * w, 0).applyQuaternion(g.quaternion).negate().add(_w.set(...GEWEHR.hand).lerp(_w2.set(...GEWEHR.handLauf), w)), an);
  }

  // Kampfgang: Gewichte der Richtungs-Clips für this.gehWinkel; liefert den Takt (Doppelschritte/s), bei dem die Füße stehen
  kampfMischen(tempo) {
    const [geh, lauf] = this.kampf, w = this.gehWinkel, f = klemm((tempo - geh[0].v * 1.15) / Math.max(0.1, lauf[0].v * 0.72 - geh[0].v * 1.15), 0, 1);
    let freq = 0;
    for (const [l, anteil] of [[geh, 1 - f], [lauf, f]]) {
      const teil = 2 * Math.PI / l.length;
      let x = 0, z = 0, d = 0;
      for (const k of l) {
        const g = Math.max(0, 1 - Math.abs(winkelNorm(w - k.w)) / teil), dauer = k.u.getClip().duration;
        k.g = g * anteil; x += g * Math.sin(k.w) * k.v * dauer; z += g * Math.cos(k.w) * k.v * dauer;
      }
      d = Math.max(0.2, Math.hypot(x, z));   // Weg je Doppelschritt der Mischung (m)
      freq += anteil * Math.max(0.5, tempo / d);
    }
    return freq;
  }

  // Oberkörper so in die Welt stellen, wie ihn die Clips der oberen Hälfte meinen (OberBasis), egal was die Hüfte der Beine tut.
  // Die Verdrehung verteilt sich auf Hüfte, Bauch und Rumpf. Dazu der kurze Stoß aus zucken().
  oberkoerper(dt) {
    const k = this._kn, { A, D, q1, q2, e, a, b, c } = OK_;
    if (!k.Body || !k.Hips || !k.Abdomen || !k.Torso) return;
    A.copy(k.Body.quaternion).multiply(k.Hips.quaternion);             // Lage der Hüfte
    a.copy(A); A.multiply(k.Abdomen.quaternion);                       // Lage des Rumpfansatzes (Beine)
    D.copy(this.oberBasis.quaternion).normalize();
    D.multiply(b.copy(A).invert()); if (D.w < 0) D.set(-D.x, -D.y, -D.z, -D.w);
    const Z = this.zuck;
    if (Z.x || Z.z || Z.vx || Z.vz) {
      const n = Math.max(1, Math.ceil(dt / 0.008)), h = Math.min(dt, 0.1) / n;
      for (let i = 0; i < n; i++) { Z.vx += (-420 * Z.x - 24 * Z.vx) * h; Z.vz += (-420 * Z.z - 24 * Z.vz) * h; Z.x += Z.vx * h; Z.z += Z.vz * h; }
      if (Math.abs(Z.x) + Math.abs(Z.z) < 5e-4 && Math.abs(Z.vx) + Math.abs(Z.vz) < 5e-3) Z.x = Z.z = Z.vx = Z.vz = 0;
      D.premultiply(e.setFromAxisAngle(OK_.v.set(1, 0, 0), Z.x)).premultiply(e.setFromAxisAngle(OK_.v.set(0, 0, 1), Z.z));
    }
    if (D.w > 0.999998) return;
    q1.identity().slerp(D, 0.28); q2.identity().slerp(D, 0.64);
    // neue Lagen: Hüfte q1·a, Bauch q2·A, Rumpf D·A·Torso
    const to = c.copy(k.Torso.quaternion);
    k.Torso.quaternion.copy(b.copy(q2).multiply(A).invert()).multiply(D).multiply(A).multiply(to);
    k.Hips.quaternion.copy(e.copy(k.Body.quaternion).invert()).multiply(q1).multiply(a);
    k.Abdomen.quaternion.copy(e.copy(q1).multiply(a).invert()).multiply(q2).multiply(A);
  }

  // Kurzer Stoß in den Rumpf, zusätzlich zu allem, was gerade läuft (Treffer mitten im Hieb). r: Richtung des Schlags in der Welt, st 0..1
  zucken(r, st = 0.6) {
    const w = Math.atan2(r.x, r.z) - this.huelle.rotation.y, s = 6.5 * klemm(st, 0, 1.4);
    this.zuck.vx += Math.cos(w) * s; this.zuck.vz -= Math.sin(w) * s;
  }

  // Gang-Varianten: Stand, Gehen, Laufen bekommen eine neue Variante, sobald ihr Gewicht fast 0 ist und sie vorher zu sehen waren
  gangVarianten() {
    const g = this.gang, n = this.gangNamen, gw = this.gewichte;
    for (const [k, stamm] of [['stand', n.stand], ['gehen', n.gehen], ['laufen', n.laufen]]) {
      if (!this.varianten.has(stamm) || !g[k]?.u) continue;
      if (gw[k] > 0.3) { this.variantenFrei[k] = true; continue; }
      if (gw[k] > 0.01 || !this.variantenFrei[k]) continue;
      this.variantenFrei[k] = false;
      const name = this.wahl(stamm);
      if (name === this.clipName(g[k].u.getClip())) continue;
      g[k].o?.setEffectiveWeight(0); g[k].u.setEffectiveWeight(0);
      g[k] = { o: this.aktion(name, 'oben'), u: this.aktion(name, 'unten') };
      if (k === 'stand') this.standZeit = 0;
    }
  }

  // Rutschen (Slide auf C oder am steilen Hang) als volle Schicht über Gang und Haltung:
  // Slide_Start einmal, Slide_Loop solange gerutscht wird, Slide_Ende einmal zurück in den Lauf.
  rutschen(dt, rutscht) {
    if (!this.hat('Slide_Loop')) return;
    const clip = { start: 'Slide_Start', loop: 'Slide_Loop', ende: 'Slide_Ende' };
    const setze = (r, teil, t) => {
      if (r.o) { r.o.setEffectiveWeight(0); r.u.setEffectiveWeight(0); }
      Object.assign(r, { teil, t, o: this.aktion(clip[teil], 'oben', 'r'), u: this.aktion(clip[teil], 'unten', 'r') });
    };
    let r = this.rutsch;
    if (rutscht && !r) { r = this.rutsch = { w: 0, voll: true, immer: true }; setze(r, 'start', 3 / 30); }
    if (!r) return;
    const d = this.dauer(clip[r.teil]);
    if (r.teil === 'start') {
      r.t += dt * 1.25;
      if (r.t >= d) setze(r, 'loop', 0);
      else if (!rutscht && r.t > 0.4) setze(r, 'ende', 0);
    } else if (r.teil === 'loop') {
      r.t += dt;
      if (!rutscht) setze(r, 'ende', 0);
    } else {
      r.t += dt * 1.2;
      if (rutscht) setze(r, 'loop', 0);
    }
    const dn = this.dauer(clip[r.teil]);
    const zeit = r.teil === 'loop' ? r.t % dn : Math.min(r.t, dn);
    r.o.time = zeit; r.u.time = zeit;
    if (r.teil !== 'ende') r.w = klemm(r.w + dt * 12, 0, 1);
    else {
      r.w = Math.min(r.w, klemm((dn - r.t) / 0.15, 0, 1));
      if (r.t >= dn) { r.o.setEffectiveWeight(0); r.u.setEffectiveWeight(0); this.rutsch = null; }
    }
  }

  // Buch in der linken Hand: nach dem Mischen den linken Arm (Schulter abwärts) auf Buch_Arm_L setzen, so weit der Gang
  // den Oberkörper führt (frei = Rest nach Bewegungen und Haltungen). Beim Zaubern, Zielen und Rutschen ist frei 0.
  buchArmBild(dt, frei) {
    this.buchW += ((this.buchArm ? frei : 0) - this.buchW) * Math.min(1, dt * 14);
    if (this.buchW < 0.01) return;
    if (!this._buch) {
      const c = this.clips.get('Buch_Arm_L');
      this._buch = { dauer: c?.duration || 1, spuren: (c?.tracks || []).map(t => {
        const i = t.name.lastIndexOf('.');
        return { o: this.innen.getObjectByName(t.name.slice(0, i)), eig: t.name.slice(i + 1), ip: t.createInterpolant() };
      }).filter(s => s.o && (s.eig === 'quaternion' || s.eig === 'position')) };
    }
    this.buchT = (this.buchT + dt) % this._buch.dauer;
    for (const s of this._buch.spuren) {
      const v = s.ip.evaluate(this.buchT);
      if (s.eig === 'quaternion') s.o.quaternion.slerp(_q.fromArray(v), this.buchW);
      else s.o.position.lerp(_v.fromArray(v), this.buchW);
    }
  }

  // Zielkorrektur: Brust so drehen, dass die Vorwärtsachse der Waffe (oder Hand) zur gewünschten Richtung zeigt.
  // Weich ein- und ausgeblendet, höchstens 50°.
  zielen(dt) {
    const z = this.zielKorrektur;
    this.zielAnteil += ((z && z.an ? 1 : 0) - this.zielAnteil) * Math.min(1, dt * 12);
    this.zielHoch = 0;
    if (!z || !this.brust || this.zielAnteil < 0.01) return;
    this.innen.updateMatrixWorld(true);
    const jetzt = z.vorwaerts(new T.Vector3());
    if (!jetzt || jetzt.lengthSq() < 1e-6) return;
    jetzt.normalize();
    // Rückstoß (z.fest, solange der Schuss läuft): die Korrektur von vor dem Schuss bleibt stehen. Sonst drehte die Brust die
    // hochschlagende Mündung sofort wieder aufs Ziel, und vom Rückstoß blieb nur ein Zucken im Lauf.
    // Gemessen wird bis 25 ms nach dem Schuss: Beim schnellen Klick ist das Gewehr erst halb oben, der Rückstoß-Clip setzt es sofort
    // in den Anschlag. Mit der Korrektur der halben Haltung zeigte der Lauf danach steil in den Himmel
    const ry = this.huelle.rotation.y;
    this.zielFest = z.fest ? (this.zielFest ?? 0) + dt : 0;
    if (this.zielFest > 0.025 && this.zielVor) jetzt.copy(this.zielVor.r).applyAxisAngle(OBEN_ACHSE, ry - this.zielVor.ry);
    else this.zielVor = { r: jetzt.clone(), ry };
    const soll = z.richtung.clone().normalize();
    const q = new T.Quaternion().setFromUnitVectors(jetzt, soll);
    const winkel = 2 * Math.acos(klemm(Math.abs(q.w), 0, 1));
    const anteil = this.zielAnteil * (winkel > 0.87 ? 0.87 / winkel : 1);
    // wie weit die Brust dabei nach oben kippt (kopfBlick hält den Kopf darüber bei höchstens 20°, Spielvideo 3:42)
    this.zielHoch = (Math.asin(klemm(soll.y, -1, 1)) - Math.asin(klemm(jetzt.y, -1, 1))) * anteil;
    q.slerp(new T.Quaternion(), 1 - anteil);
    const bw = this.brust.getWorldQuaternion(new T.Quaternion());
    const pw = this.brust.parent.getWorldQuaternion(new T.Quaternion());
    this.brust.quaternion.copy(pw.invert().multiply(q).multiply(bw));
    this.brust.updateMatrixWorld(true);
  }

  // Beim Laden schon anlegen (start.js vor dem Vorwärmen): der Stoff ist der der Muskete, der kurze Stab wirft aber keinen Schatten und hat
  // eigene Puffer, das gab beim ersten Nachladen einen neuen Shader und einen Ruck
  ladestockBauen() {
    const w = this.waffen?.muskete; if (!w) return false;
    if (this.ladestock && this.ladestock.parent === w.obj) return true;
    let lauf = null; w.obj.traverse(o => { if (o.isMesh && !lauf) lauf = o; });
    if (!lauf) return false;
    // Farbe des Laufs: der Punkt der Textur oben auf dem Lauf bei z = 0,75 m
    const p = lauf.geometry.attributes.position, uv = lauf.geometry.attributes.uv; let best = 0, ab = Infinity;
    for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getY(i) - 0.04, p.getZ(i) - 0.75); if (d < ab) { ab = d; best = i; } }
    const g = new T.CylinderGeometry(0.0045, 0.0045, LADESTOCK.lang, 6).rotateX(Math.PI / 2).translate(0, 0, 0.06 - LADESTOCK.lang / 2).toNonIndexed();
    for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setXY(i, uv.getX(best), uv.getY(best));
    this.ladestock = new T.Mesh(g, lauf.material); this.ladestock.castShadow = false; this.ladestock.name = 'ladestock';
    w.obj.add(this.ladestock);
    this.ladestock.visible = false;
    return true;
  }
  // Ladestock beim Nachladen der Muskete: steckt im Lauf, die rechte Hand zieht ihn und stößt zweimal (Höhe über der Mündung aus dem
  // Clip). Hängt an der Waffe, läuft darum auch bei Mitspielern. Gleicher Stoff wie die Muskete.
  ladestockBild() {
    const w = this.waffen?.muskete, t = this.clipZeit(LADESTOCK.clip), k = LADESTOCK.hoch, b = t == null ? -1 : t * 30;
    const an = !!w && b > k[0][0] && b < k[k.length - 1][0] && this.hat('Schuetze_Bereit');
    if (!an) { if (this.ladestock) this.ladestock.visible = false; return; }
    if (!this.ladestockBauen()) return;
    let i = 0; while (i < k.length - 2 && b > k[i + 1][0]) i++;
    const u = klemm((b - k[i][0]) / (k[i + 1][0] - k[i][0]), 0, 1), mu = w.obj.getObjectByName('muendung');
    const h = k[i][1] + (k[i + 1][1] - k[i][1]) * u * u * (3 - 2 * u);
    this.ladestock.position.copy(mu ? mu.position : LADESTOCK.muendung); this.ladestock.position.z += h;
    this.ladestock.visible = true;
  }

  // Kopf schaut zum Ziel und Atmen im Stand (Vorschlag Animation 16.12.), nur beim Spieler-Helden (kopfZiel gesetzt, start.js):
  // Gier bis 40°, Neigung bis 20°, 60 % Hals und 40 % Kopf, geglättet; liegt das Ziel hinter der Figur, dreht der Kopf nicht um.
  // Beim Zielen dreht schon die Brust (zielen): dann nur die Grenze, dass der Kopf höchstens 20° nach oben kippt.
  // Atmen: Brust ±1,5° mit 0,25 Hz, nur im Stand am Boden.
  kopfBlick(dt) {
    const b = this.kopfZiel;
    if (!b || !this.kopf || !this.hals || this.hals === this.kopf || this.hals.scale.x !== 1) { this.kGier = this.kNeig = 0; return; }
    const ry = this.huelle.rotation.y, hl = Math.hypot(b.x, b.z);
    let gier = 0, neig = 0;
    if (hl > 1e-3 && this.zielAnteil < 0.5 && !this.einmal) {
      let w = Math.atan2(b.x, b.z) - ry; w = Math.atan2(Math.sin(w), Math.cos(w));
      gier = Math.abs(w) > 1.9 ? 0 : klemm(w, -0.7, 0.7);
      neig = klemm(Math.atan2(b.y, hl) * 0.6, -0.35, 0.35);
    }
    if (this.zielHoch > 0.35) neig = -(this.zielHoch - 0.35);
    const f = Math.min(1, dt * 5);
    this.kGier = (this.kGier || 0) + (gier - (this.kGier || 0)) * f;
    this.kNeig = (this.kNeig || 0) + (neig - (this.kNeig || 0)) * f;
    this.atemT = ((this.atemT || 0) + dt) % 4;
    const stand = (this.gewichte?.stand || 0) * (1 - this.luftAnteil) * (this.einmal ? 0 : 1);
    const atem = Math.sin(this.atemT * Math.PI / 2) * 0.026 * stand;
    if (Math.abs(this.kGier) < 1e-3 && Math.abs(this.kNeig) < 1e-3 && Math.abs(atem) < 1e-4) return;
    const th = ry + this.kGier, achse = HK.achse.set(-Math.cos(th), 0, Math.sin(th));   // Vorne × Oben: positive Drehung hebt den Blick
    const drehen = (k, q) => {
      const kw = k.getWorldQuaternion(HK.a), pw = k.parent.getWorldQuaternion(HK.b).invert();
      k.quaternion.copy(pw.multiply(q).multiply(kw)); k.updateMatrixWorld(true);
    };
    if (this.brust && atem) { this.brust.updateWorldMatrix(true, false); drehen(this.brust, HK.q.setFromAxisAngle(HK.achse2.set(-Math.cos(ry), 0, Math.sin(ry)), atem)); }
    for (const [k, t] of [[this.hals, 0.6], [this.kopf, 0.4]]) {
      k.updateWorldMatrix(true, false);
      HK.q.setFromAxisAngle(HK.oben, this.kGier * t).multiply(HK.q2.setFromAxisAngle(achse, this.kNeig * t));
      drehen(k, HK.q);
    }
  }
}
