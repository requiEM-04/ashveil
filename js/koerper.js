// Neue Grundkörper (Mann und Frau aus Blender) hinter einem Schalter. Die bisherigen Figuren bleiben Standard.
// Einschalten: ?koerper=neu in der Adresse oder localStorage 'wisp.koerper' = 'neu'. ?koerper=alt erzwingt die alten.
// Die Körper liegen unter modelle/koerper/mann.glb und frau.glb, je mit eigenem Skelett, eigenen Clips und den Halterahmen
// Griff_R (Nahkampfwaffe, unter Wrist.R), Griff_Gewehr (unter Wrist.R) und Ruecken (unter Chest).
import * as T from '../vendor/drei.js?v=2.11.0';

export const KOERPER_DATEIEN = { mann: 'mann.glb', frau: 'frau.glb' };
// Bezugsmodelle für die Größe: der neue Körper wird so skaliert, dass sein Kopfknochen so hoch sitzt wie beim alten
export const BEZUG = { mann: 'King', frau: 'F_Witch' };
// Griff_R_Duenn und Griff_R_Dick: wie Griff_R, für dünne und dicke Griffe (Finger liegen in den Clips <Clip>_Duenn/_Dick an)
// Griff_Pistole: einhändige Pistole in der Rechten (Zeigefinger am Abzug), passend zu den Clips Pistole_*
// Griff_L: Spiegelbild von Griff_R an Wrist.L für die linke Hand (Laterne, Buch, Klemmbrett, Trommelstock); die Faust dazu im Clip Hand_L_Griff
export const RAHMEN = ['Griff_R', 'Griff_R_Duenn', 'Griff_R_Dick', 'Griff_Pistole', 'Griff_Gewehr', 'Griff_L', 'Ruecken'];

export function koerperNeu() {
  let wert = null;
  try { wert = new URLSearchParams(location.search).get('koerper'); } catch (e) { /* kein Browser */ }
  if (wert) return wert === 'neu';
  try { return localStorage.getItem('wisp.koerper') === 'neu'; } catch (e) { return false; }
}

// Höhe des Kopfknochens in der Ruhepose (Modellraum der Szene)
export function kopfHoehe(szene) {
  szene.updateMatrixWorld(true);
  const k = szene.getObjectByName('Head');
  return k ? k.getWorldPosition(new T.Vector3()).y : null;
}

// Alle Knochen und Hautgeometrie eines Klons um den Faktor s vergrößern, ohne Ausrüstung und Backen zu stören:
// Bindematrix und inverse Knochenmatrizen werden so umgerechnet, dass Ruhepose und Clips im neuen Maßstab gelten.
export function skalieren(innen, s) {
  innen.scale.setScalar(s);
  innen.updateMatrixWorld(true);
  const S = new T.Matrix4().makeScale(s, s, s), Si = new T.Matrix4().makeScale(1 / s, 1 / s, 1 / s);
  const fertig = new Map();
  innen.traverse(o => {
    if (!o.isSkinnedMesh) return;
    let sk = fertig.get(o.skeleton);
    if (!sk) { sk = new T.Skeleton(o.skeleton.bones, o.skeleton.boneInverses.map(m => m.clone().multiply(Si))); fertig.set(o.skeleton, sk); }
    o.bind(sk, S.clone().multiply(o.bindMatrix));
  });
}

// ---------- Clip-Zuordnung ----------
// Das Spiel ruft die Clips unter den alten Namen auf. Für die neuen Körper zeigt jeder alte Name auf den ersten
// vorhandenen neuen Clip der Liste. Fehlt alles, bleibt der Name leer und das Spiel lässt die Bewegung aus.
const ZUORDNUNG = {
  Idle: ['Idle'],
  Idle_Gun: ['Gewehr_Bereit', 'Idle'],
  Idle_Sword: ['Idle_Sword', 'Idle'],
  Idle_Gun_Pointing: ['Gewehr_Zielen', 'Gewehr_Bereit'],
  Gun_Shoot: ['Gewehr_Schuss'],
  Sword_Slash: ['Schwerthieb', 'Sword_Slash'],
  Interact: ['Benutzen', 'Idle'],
  Punch_Right: ['Benutzen', 'Faustschlag'],
  Death: ['Tod', 'HitRecieve_2'],
  Run: ['Run'],
  Walk: ['Walk'],
  HitRecieve: ['HitRecieve'],
  HitRecieve_2: ['HitRecieve_2', 'HitRecieve'],
};
// Abweichungen je nach Waffe in der rechten Hand
const MIT_KLINGE = { Run: ['Run_Schwert', 'Run'], Walk: ['Walk_Schwert', 'Walk'] };
const OHNE_KLINGE = { Sword_Slash: ['Faustschlag', 'Sword_Slash'] };
// Pistole in der Rechten: eigene einhändige Haltung statt der Gewehrclips
const MIT_PISTOLE = { Idle_Gun: ['Pistole_Bereit', 'Gewehr_Bereit', 'Idle'], Idle_Gun_Pointing: ['Pistole_Zielen', 'Gewehr_Zielen', 'Gewehr_Bereit'], Gun_Shoot: ['Pistole_Schuss', 'Gewehr_Schuss'] };

// griff 'Duenn' oder 'Dick': jeder Kandidat zuerst mit dieser Endung, falls Blender eine eigene Fingerhaltung dafür hat.
// griff 'Pistole': die Pistolenclips statt der Gewehrclips.
// stiel: Stielwaffe (Axt, Keule …), in Ruhe hängend, sobald Blender einen Clip Idle_Stiel liefert.
export function zuordnung(nahkampfwaffe, griff = null, stiel = false) {
  const z = { ...ZUORDNUNG, ...(nahkampfwaffe ? MIT_KLINGE : OHNE_KLINGE), ...(griff === 'Pistole' ? MIT_PISTOLE : {}) };
  if (stiel) z.Idle_Sword = ['Idle_Stiel', ...z.Idle_Sword];
  if (griff === 'Duenn' || griff === 'Dick') for (const k in z) z[k] = z[k].flatMap(n => [n + '_' + griff, n]);
  return z;
}

// Liefert die Clipliste für eine Figur: alle eigenen Clips unter ihrem Namen, dazu die alten Namen als Kopien.
const zwischenspeicher = new WeakMap();
export function clipsFuer(eigene, nahkampfwaffe, griff = null, stiel = false) {
  let je = zwischenspeicher.get(eigene);
  if (!je) zwischenspeicher.set(eigene, je = {});
  const k = (nahkampfwaffe ? 'klinge' : 'ohne') + (griff || '') + (stiel ? 'stiel' : '');
  if (je[k]) return je[k];
  const nach = new Map(eigene.map(c => [c.name, c]));
  const liste = [];
  const fehlt = [];
  for (const [alt, kandidaten] of Object.entries(zuordnung(nahkampfwaffe, griff, stiel))) {
    const ziel = kandidaten.map(n => nach.get(n)).find(Boolean);
    if (!ziel) { fehlt.push(alt); continue; }
    const c = ziel.clone(); c.name = alt; c.userData = { quelle: ziel.name };
    liste.push(c);
  }
  for (const c of eigene) if (!liste.some(x => x.name === c.name)) liste.push(c);
  liste.fehlt = fehlt;
  je[k] = liste;
  return liste;
}

// Übersicht für die Prüfseite: welcher alte Name auf welchen neuen Clip zeigt
export function zuordnungsTabelle(eigene, nahkampfwaffe) {
  const namen = new Set(eigene.map(c => c.name));
  return Object.entries(zuordnung(nahkampfwaffe)).map(([alt, kandidaten]) => ({ alt, neu: kandidaten.find(n => namen.has(n)) || null, gesucht: kandidaten }));
}

// Materialrolle eines Teils des neuen Körpers: die Kleidung heißt schon nach Rollen (stoff, leder …), der Körper ist Haut und Augen
export function rolleNeu(materialName, rollen = null) {
  if (rollen && rollen.has(materialName)) return materialName;
  return /eye|aug|iris|pupil|cornea/i.test(materialName || '') ? 'auge' : 'haut';
}

// ---------- Kleidung aus Blender ----------
// Eine Datei je Teil und Geschlecht (modelle/kleidung/mann/hemd_m.glb …), ein SkinnedMesh auf demselben Skelett wie der Körper,
// Materialien nach Rollen, Extra verdeckt: welche Körperbereiche (Netze Koerper_<Bereich>) darunter unsichtbar werden.
export const KLEIDUNG = { mann: ['hemd', 'hose', 'stiefel', 'schuhe', 'weste', 'rock'], frau: ['hemd', 'hose', 'stiefel', 'schuhe', 'weste', 'rock_lang'] };
export const kleidungDatei = (art, teil) => `${art}/${teil}_${art === 'frau' ? 'f' : 'm'}.glb`;
// Besondere Stoffe der Kleidung (nur auf Stoffrollen): Männerhosen aus Cord, der Gehrock aus Fischgrat
export const KLEIDUNG_KACHEL = { mann: { hose: 'cord', rock: 'fischgrat' }, frau: {} };
// Was eine Figur trägt, nach den Teilen der alten Figur: Oberkörper, Beine und Füße.
// Innen nach außen: Hemd, Weste, Rock. Unter einem Mantel aus der Rüstkammer kein Gehrock, sondern die Weste.
const OBEN = { Suit: ['hemd', 'rock'], King: ['hemd', 'rock'], Worker: ['hemd', 'weste'], Farmer: ['hemd', 'weste'], Adventurer: ['hemd', 'weste'], Swat: ['hemd'], Hoodie: ['hemd'],
  F_Witch: ['hemd', 'weste'], F_Medieval: ['hemd', 'weste'], F_Soldier: ['hemd'] };
const STIEFEL = new Set(['King', 'Swat', 'Adventurer', 'F_Soldier']);
const MAENTEL = new Set(['mantel', 'ledermantel']);
export function kleidungFuer(rz, art) {
  const t = rz.teile || {}, oben = t.Body || rz.basis, beine = t.Legs || rz.basis, fuesse = t.Feet || rz.basis;
  const liste = [...(OBEN[oben] || ['hemd'])];
  const mantel = (rz.koerper || []).some(k => MAENTEL.has(Array.isArray(k) ? k[0] : k));
  if (mantel && liste.includes('rock')) liste.splice(liste.indexOf('rock'), 1, 'weste');
  if (art === 'frau' && ['F_Witch', 'F_Medieval'].includes(beine)) liste.push('rock_lang');
  else liste.push('hose');
  // Unter dem langen Rock keine Stiefel nötig
  liste.push(STIEFEL.has(fuesse) && !liste.includes('rock_lang') ? 'stiefel' : 'schuhe');
  return liste.filter(x => KLEIDUNG[art].includes(x));
}
// Überkleidung aus Blender: ersetzt auf den neuen Körpern die gebauten Mäntel, Umhänge und Kapuzen aus der Rüstkammer.
// Der Mantel bis Länge 0,62 als kurzer Mantel, sonst bis über den Knöchel; das Kettenhemd (Mantel aus Eisen) bleibt gebaut.
// tausch: andere Rolle für den Stoff (Bandenfarbe, Leder), kachel: Oberfläche für die Stoffrollen.
export const UEBER = ['mantel', 'mantel_kurz', 'umhang', 'kapuze'];
export function ueberFuer(rz, vorlagen = {}) {
  const teile = [], ersetzt = { koerper: new Set(), kopf: new Set() }, da = new Set();
  const nimm = (teil, eintrag, wo, extra = {}) => {
    if (!vorlagen?.[teil]) return;
    ersetzt[wo].add(eintrag);
    if (!da.has(teil)) { da.add(teil); teile.push({ teil, ...extra }); }
  };
  for (const k of rz.koerper || []) {
    const [n, opt = {}] = Array.isArray(k) ? k : [k, {}];
    if (n === 'mantel' && !/^eisen/.test(opt.rolle || '')) nimm((opt.laenge || 0.62) <= 0.62 ? 'mantel_kurz' : 'mantel', k, 'koerper', { tausch: { stoff: opt.rolle || 'stoff' }, kachel: 'fischgrat' });
    if (n === 'umhang') nimm('umhang', k, 'koerper', { tausch: { stoff: opt.rolle || 'akzent' } });
  }
  for (const k of rz.kopf || []) {
    const n = Array.isArray(k) ? k[0] : k;
    if (n === 'kapuze' || n === 'kapuze_stoff') nimm('kapuze', k, 'kopf', { kachel: 'sackleinen' });
    if (n === 'kapuze_leder') nimm('kapuze', k, 'kopf', { tausch: { stoff: 'leder' } });
  }
  return { teile, ersetzt };
}

// Kleidung an einen geklonten neuen Körper hängen (vor skalieren()): Knochen nach Namen umbinden, Bindematrix aus der Datei,
// verdeckte Körperbereiche ausblenden. Die Körperbereiche bleiben ungebacken wie Kopf und Hände (gleiche Schattierung).
// vorlagen: { teil: { netz, verdeckt } }, teile: Namen oder { teil, tausch, kachel } (siehe ueberFuer)
export function kleidungAnziehen(innen, vorlagen, teile) {
  const knochen = {}, bereiche = {};
  let ziel = null;
  innen.traverse(o => {
    if (o.isBone) knochen[o.name] = o;
    if (o.isMesh && o.name.startsWith('Koerper_')) { bereiche[o.name.slice(8)] = o; o.userData.ungebacken = true; }
    if (!ziel && o.isSkinnedMesh) ziel = o.parent;
  });
  if (!ziel) return [];
  const an = [];
  for (const eintrag of teile) {
    const { teil, tausch = null, kachel = null } = typeof eintrag === 'string' ? { teil: eintrag } : eintrag;
    const v = vorlagen?.[teil];
    if (!v) continue;
    const kopie = v.netz.clone();
    kopie.traverse(o => {
      if (!o.isSkinnedMesh) return;
      o.bind(new T.Skeleton(o.skeleton.bones.map(b => knochen[b.name] || b), o.skeleton.boneInverses), o.bindMatrix.clone());
      o.userData.kleidung = teil;
      if (tausch) o.userData.rollenTausch = tausch;
      if (kachel) o.userData.kleidKachel = kachel;
    });
    ziel.add(kopie);
    for (const b of v.verdeckt) if (bereiche[b]) bereiche[b].visible = false;
    an.push(teil);
  }
  return an;
}

// Ruhepose wie Skeleton.pose(), aber Wurzelknochen rechnen die Hülle darüber (Skalierung, Armature-Objekt) mit ein.
// Skeleton.pose() setzt bei Knochen ohne Elternknochen die Weltmatrix als lokale; mit skalierter Hülle wäre das doppelt.
export function posieren(skelett) {
  const { bones, boneInverses } = skelett;
  bones.forEach((b, i) => b.matrixWorld.copy(boneInverses[i]).invert());
  for (const b of bones) {
    const eltern = b.parent ? b.parent.matrixWorld : new T.Matrix4();
    b.matrix.copy(eltern).invert().multiply(b.matrixWorld);
    b.matrix.decompose(b.position, b.quaternion, b.scale);
  }
}
