// Alle Namen aus dem dritten Akt an einer Stelle, damit sich ein Name mit einer Zeile ändern lässt. von: 'lore' steht so in der Weltgeschichte, 'erfunden' ist ein
// Entwurf und wird ersetzt, sobald es eine Antwort gibt. Texte (texte/fjord*.js) holen jeden Namen von hier.
export const NAMEN = {
  fjord: { name: 'Kaltfjord', von: 'lore' }, sperre: { name: 'Die Sperre', von: 'lore' }, hof: { name: 'Küstenhof', von: 'lore' }, veyra: { name: 'Veyra', von: 'lore' },
  veit: { name: 'Veit Korn', kurz: 'Veit', rolle: 'Aus dem Heer weggelaufen', von: 'erfunden' }, aline: { name: 'Aline', kurz: 'Aline', rolle: 'Weberin aus der belagerten Stadt', von: 'erfunden' }, berend: { name: 'Berend', kurz: 'Berend', rolle: 'Koch am Hof', von: 'erfunden' },   // Leute am Küstenhof
  torunn: { name: 'Torunn Hael', kurz: 'Torunn', rolle: 'Wachführerin der Sperre', von: 'erfunden' }, mikkel: { name: 'Mikkel Hael', kurz: 'Mikkel', rolle: 'Torunns Sohn', von: 'erfunden' },
  eskil: { name: 'Eskil Brand', kurz: 'Eskil', rolle: 'Lotse und Händler', von: 'erfunden' }, ragna: { name: 'Ragna Stein', kurz: 'Ragna', rolle: 'Wache vom Rabenstieg', von: 'erfunden' }, hedda: { name: 'Hedda', kurz: 'Hedda', rolle: 'Die Erste des Hofs', von: 'erfunden' },
};
export const n = id => NAMEN[id].name, kurz = id => NAMEN[id].kurz || NAMEN[id].name;
