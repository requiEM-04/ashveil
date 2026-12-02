// Baut die Figuren-Grundmodelle für das Spiel aus den Quaternius-Paketen „Ultimate Modular Men/Women“ (CC0).
// Nur King (Männer) und F_Witch (Frauen) behalten die Bewegungen, die anderen liefern nur Körperteile.
// Aufruf: node assets.mjs <quell-ordner mit Male/ und Female/> <ziel-ordner>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, quantize } from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [QUELLE, ZIEL] = process.argv.slice(2);
const BEWEGUNGEN = new Set(['Idle', 'Idle_Sword', 'Idle_Gun', 'Idle_Gun_Pointing', 'Gun_Shoot', 'Sword_Slash', 'HitRecieve', 'HitRecieve_2', 'Run', 'Walk', 'Interact', 'Death', 'Punch_Right', 'Wave', 'Roll']);
const DATEIEN = [['Male', 'King', 'King'], ['Male', 'Swat', 'Swat'], ['Male', 'Suit', 'Suit'], ['Male', 'Adventurer', 'Adventurer'], ['Male', 'Farmer', 'Farmer'], ['Male', 'Worker', 'Worker'], ['Male', 'Casual_Hoodie', 'Hoodie'],
  ['Female', 'Witch', 'F_Witch'], ['Female', 'Medieval', 'F_Medieval'], ['Female', 'Soldier', 'F_Soldier']];
for (const [ordner, datei, name] of DATEIEN) {
  const doc = await io.read(`${QUELLE}/${ordner}/${datei}.glb`);
  const mitBewegung = name === 'King' || name === 'F_Witch';
  for (const a of doc.getRoot().listAnimations()) {
    if (mitBewegung && BEWEGUNGEN.has(a.getName())) continue;
    for (const c of a.listChannels()) c.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
  }
  // Positionen bleiben Float: bei Skin-Meshes würde die Quantisierungs-Skalierung sonst verloren gehen
  await doc.transform(dedup(), prune(), quantize({ pattern: /^(NORMAL|JOINTS|WEIGHTS|TEXCOORD)/, quantizeNormal: 10 }));
  await io.write(`${ZIEL}/${name}.glb`, doc);
}
console.log('fertig');
