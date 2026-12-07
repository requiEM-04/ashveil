// Der Held auf dem Testgelände: neuer Körper mit Hemd, Hose, Stiefeln und dem Dampfhammer.
// Die Angriffe nutzen den eigenen Blender-Clip Angriff_Krieger (Kontakt in Bild 23), getroffen wird mit Treffer_Leicht,
// Treffer_Schwer und Treffer_Umgeworfen. Gang mit Kampfhaltung (Idle_Sword, Walk_Schwert, Run_Schwert).
import { Figur } from './figur.js?v=n0.2';
import { W } from './werte.js?v=n0.2';

export async function heldBauen(vorlagen) {
  const v = await vorlagen.vorlage('mann', ['hemd', 'hose', 'stiefel']);
  const held = new Figur(v, { breite: W.breite });
  held.gangSetzen({ stand: 'Idle_Sword', gehen: 'Walk_Schwert', laufen: 'Run_Schwert' });
  try { held.waffeAn(await vorlagen.waffe('dampfhammer')); } catch (e) { /* ohne Waffe */ }
  return held;
}
