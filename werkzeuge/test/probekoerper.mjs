// Baut aus King.glb und F_Witch.glb Probe-Körper im Format der neuen Blender-Exporte, damit der Lader hinter
// ?koerper=neu ohne die echten Dateien geprüft werden kann: doppelt so groß, Clips unter den neuen Namen,
// Halterahmen Griff_R, Griff_Gewehr und Ruecken in Blender-Achsen (Klinge +Y, Oberseite -Z). Die Griffe hängen hier wie die
// bisherigen Griffe an Middle1.R (in den echten Exporten an Wrist.R), damit alt und neu im Vergleich genau gleich halten.
// Aufruf: node probekoerper.mjs <modelle/figuren> <ziel-ordner>   (Ziel z. B. modelle/koerper, aber nicht einchecken)
// Braucht three und @gltf-transform/core, /extensions, /functions (npm, wie assets.mjs).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import * as T from 'three';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [QUELLE, ZIEL] = process.argv.slice(2);
const NEU = { Idle_Gun: 'Gewehr_Bereit', Gun_Shoot: 'Gewehr_Schuss', Idle_Gun_Pointing: 'Gewehr_Zielen', Punch_Right: 'Faustschlag', Interact: 'Benutzen', Death: 'Tod' };
const GROSS = 2;
const RX90 = new T.Matrix4().makeRotationX(Math.PI / 2);
for (const [quelle, ziel, mitClips] of [['King', 'mann', true], ['F_Witch', 'frau', false]]) {
  const doc = await io.read(`${QUELLE}/${quelle}.glb`), root = doc.getRoot();
  for (const a of root.listAnimations()) {
    if (!mitClips || a.getName() === 'Roll') { a.listChannels().forEach(c => c.dispose()); a.listSamplers().forEach(s => s.dispose()); a.dispose(); continue; }
    if (NEU[a.getName()]) a.setName(NEU[a.getName()]);
  }
  // Echt vergrößern (wie ein Export in anderer Größe): Knochenabstände, Punkte, Bindematrizen und Verschiebungen in Clips
  for (const n of root.listNodes()) if (n.getName() !== 'CharacterArmature') n.setTranslation(n.getTranslation().map(v => v * GROSS));
  const mal = (acc, f) => { const a = acc.getArray().slice(), k = acc.getElementSize(); for (let i = 0; i < a.length; i++) a[i] = f(a[i], i % k); acc.setArray(a); };
  const fertig = new Set(), einmal = (acc, f) => { if (acc && !fertig.has(acc)) { fertig.add(acc); mal(acc, f); } };
  for (const m of root.listMeshes()) for (const pr of m.listPrimitives()) { einmal(pr.getAttribute('POSITION'), v => v * GROSS); for (const t of pr.listTargets()) einmal(t.getAttribute('POSITION'), v => v * GROSS); }
  for (const sk of root.listSkins()) einmal(sk.getInverseBindMatrices(), (v, i) => (i >= 12 && i <= 14 ? v * GROSS : v));
  for (const a of root.listAnimations()) for (const c of a.listChannels()) if (c.getTargetPath() === 'translation') einmal(c.getSampler().getOutput(), v => v * GROSS);
  const knoten = name => root.listNodes().find(n => n.getName() === name);
  // Weltmatrix eines Knochens in der Bindepose (wie im Spiel nach skelett.pose()), aus den inversen Bindematrizen
  const skin = root.listSkins()[0], ibm = skin.getInverseBindMatrices();
  const welt = n => new T.Matrix4().fromArray(ibm.getElement(skin.listJoints().indexOf(n), [])).invert();
  const rahmen = (name, eltern, spielWelt) => {
    // spielWelt: Rahmen in Spielkonvention, in Weltkoordinaten des vergrößerten Modells
    const lokal = welt(eltern).invert().multiply(spielWelt).multiply(RX90);
    const p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(); lokal.decompose(p, q, s);
    eltern.addChild(doc.createNode(name).setTranslation(p.toArray()).setRotation(q.toArray()).setScale(s.toArray()));
  };
  const m1 = welt(knoten('Middle1.R')), wrist = knoten('Middle1.R'), chest = knoten('Chest');
  const pos = n => new T.Vector3().setFromMatrixPosition(welt(knoten(n)));
  const S = new T.Matrix4().makeScale(GROSS, GROSS, GROSS);
  // Griff der Nahkampfwaffe wie bisher im Spiel (relativ zu Middle1.R)
  rahmen('Griff_R', wrist, m1.clone().multiply(new T.Matrix4().compose(new T.Vector3(0, 0.091, -0.025), new T.Quaternion(0.497, -0.503, -0.503, 0.496), new T.Vector3(1, 1, 1))));
  // Gewehrgriff wie der bisherige Pistolengriff (Weltmaße des alten Modells, hier vergrößert)
  const w = pos('Middle1.R'), g = new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, 1), new T.Vector3(-1, 0, 0));
  g.setPosition(w.x - 0.035 * GROSS, w.y - 0.02 * GROSS, w.z + 0.05 * GROSS); g.multiply(S);
  rahmen('Griff_Gewehr', wrist, g);
  // Rücken wie bisher bei gewehrRuecken
  const c = pos('Chest'), r = new T.Matrix4().makeRotationFromEuler(new T.Euler(0, Math.PI / 2, 0.9));
  r.setPosition(c.x - 0.02 * GROSS, c.y - 0.05 * GROSS, c.z - 0.2 * GROSS); r.multiply(S);
  rahmen('Ruecken', chest, r);
  await doc.transform(prune({ keepLeaves: true }));
  await io.write(`${ZIEL}/${ziel}.glb`, doc);
}
console.log('fertig');
