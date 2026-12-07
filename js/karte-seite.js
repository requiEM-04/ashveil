// Das Niemandsland als eigene Seite: die Lore-Karte aus dem alten Spiel, erreichbar aus dem Hauptmenü des neuen Spiels.
// Zurück (auch Esc) führt ins Hauptmenü.
import { weltZeigen } from './lore.js?v=2.13.2';

const zumMenue = () => location.assign('rollenspiel/');
document.getElementById('w-zurueck').onclick = zumMenue;
addEventListener('keydown', e => { if (e.key === 'Escape') zumMenue(); });
weltZeigen();
