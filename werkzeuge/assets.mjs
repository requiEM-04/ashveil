// Baut die 3D-Modelle für das Spiel aus den KayKit-Paketen (CC0, Kay Lousberg): Figuren ohne Animationen,
// eine Datei nur mit den gebrauchten Bewegungen, und alle Kacheln und Deko in einer Datei.
// Aufruf: node assets.mjs <asset-ordner> <ziel-ordner>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, mergeDocuments, quantize } from '@gltf-transform/functions';
const weg = a => { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); };
const [QUELLE, ZIEL] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const CH = `${QUELLE}/KayKit-Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf/`;
const SK = `${QUELLE}/KayKit-Character-Pack-Skeletons-1.0/addons/kaykit_character_pack_skeletons/Characters/gltf/`;
const HX = `${QUELLE}/KayKit-Medieval-Hexagon-Pack-1.0/addons/kaykit_medieval_hexagon_pack/Assets/gltf/`;
const BEWEGUNGEN = ['Idle', '2H_Melee_Idle', 'Running_A', 'Walking_A', '1H_Melee_Attack_Chop', '1H_Melee_Attack_Slice_Diagonal', '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin',
  'Dualwield_Melee_Attack_Chop', '1H_Ranged_Shoot', '2H_Ranged_Shoot', 'Spellcast_Shoot', 'Spellcast_Raise', 'Spellcast_Long', 'Hit_A', 'Death_A', 'Death_A_Pose', 'Cheer', 'Block', 'Dodge_Left', 'Jump_Full_Short', 'Throw', 'Unarmed_Idle'];
for (const [ordner, n] of [[CH, 'Knight'], [CH, 'Barbarian'], [CH, 'Mage'], [CH, 'Rogue'], [CH, 'Rogue_Hooded']]) {
  const doc = await io.read(ordner + n + '.glb');
  for (const a of doc.getRoot().listAnimations()) weg(a);
  await doc.transform(prune(), dedup(), quantize());
  await io.write(`${ZIEL}/figuren/${n}.glb`, doc);
}
{
  const doc = await io.read(CH + 'Knight.glb');
  for (const a of doc.getRoot().listAnimations()) if (!BEWEGUNGEN.includes(a.getName())) weg(a);
  for (const m of doc.getRoot().listMeshes()) m.dispose();
  for (const s of doc.getRoot().listSkins()) s.dispose();
  for (const t of doc.getRoot().listTextures()) t.dispose();
  await doc.transform(resample(), prune({ keepLeaves: true }), dedup());
  await io.write(`${ZIEL}/bewegungen.glb`, doc);
}
const WELT = ['tiles/base/hex_grass', 'tiles/base/hex_water', 'tiles/coast/hex_coast_A', 'tiles/coast/hex_coast_B', 'tiles/roads/hex_road_A',
  ...['trees_A_large', 'trees_A_medium', 'trees_B_large', 'trees_B_medium', 'tree_single_A', 'tree_single_B', 'hills_A_trees', 'hills_B_trees', 'hill_single_A', 'mountain_A_grass_trees', 'mountain_B_grass_trees', 'mountain_C_grass', 'rock_single_A', 'rock_single_C', 'rock_single_E', 'cloud_big', 'cloud_small', 'waterlily_A', 'waterplant_A'].map(x => 'decoration/nature/' + x),
  ...['tent', 'flag_red', 'flag_yellow', 'barrel', 'crate_A_big', 'weaponrack', 'sack', 'target', 'bucket_arrows', 'resource_lumber'].map(x => 'decoration/props/' + x),
  ...['building_tower_A_yellow', 'building_barracks_yellow', 'building_archeryrange_yellow'].map(x => 'buildings/yellow/' + x),
  ...['building_tower_A_red', 'building_barracks_red', 'building_castle_red', 'building_tower_catapult_red'].map(x => 'buildings/red/' + x),
  ...['fence_wood_straight', 'building_destroyed'].map(x => 'buildings/neutral/' + x)];
const welt = await io.read(HX + WELT[0] + '.gltf');
welt.getRoot().listScenes()[0].listChildren().forEach(n => n.setName(WELT[0].split('/').pop()));
for (const p of WELT.slice(1)) {
  const d = await io.read(HX + p + '.gltf');
  d.getRoot().listScenes()[0].listChildren().forEach(n => n.setName(p.split('/').pop()));
  mergeDocuments(welt, d);
}
const szenen = welt.getRoot().listScenes(), haupt = szenen[0];
for (const s of szenen.slice(1)) { for (const n of s.listChildren()) haupt.addChild(n); s.dispose(); }
const buffer = welt.getRoot().listBuffers();
for (const b of buffer.slice(1)) { for (const a of welt.getRoot().listAccessors()) if (a.getBuffer() === b) a.setBuffer(buffer[0]); b.dispose(); }
await welt.transform(dedup(), prune());
await io.write(`${ZIEL}/welt.glb`, welt);
console.log('fertig');
