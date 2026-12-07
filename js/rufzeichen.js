// Ruf-Zeichen: ein Abzeichen je Titel (alle fünf Stufen ein neues), Metall und Bild steigen mit dem Rang.
// Schild mit geraden Kanten, darin das Rangbild, unten die Stufe. Reines SVG, überall gleich (Menü, Profil, Ruf-Pfad).
import { titelVon, TITEL, MAX_STUFE } from './ruf.js?v=2.10.0';

// Rang 0 bis 6: Rekrut, Landsknecht, Feldwebel, Fähnrich, Hauptmann, Oberst, Irrlichtjäger
export const rangVon = stufe => Math.min(6, Math.floor(stufe / 5));
// Die sieben Ränge mit ihren Stufen
const AB = Object.keys(TITEL).map(Number).sort((a, b) => a - b);
export const RAENGE = AB.map((ab, i) => ({ ab, bis: (AB[i + 1] || MAX_STUFE + 1) - 1, titel: TITEL[ab] }));
const METALL = [
  { name: 'Eisen', hell: '#a7a397', mitte: '#6d6a61', dunkel: '#3a3832', grund: ['#2a2c29', '#181a18'], bild: '#b9b4a6' },
  { name: 'Bronze', hell: '#d7a774', mitte: '#9a6b3f', dunkel: '#4e3219', grund: ['#2c2620', '#1a1612'], bild: '#d9ad7c' },
  { name: 'Messing', hell: '#ead08f', mitte: '#bfa168', dunkel: '#5f4c26', grund: ['#2d2a20', '#191812'], bild: '#e4cb8c' },
  { name: 'Silber', hell: '#f1efe6', mitte: '#b9b6aa', dunkel: '#5d5b54', grund: ['#262a2b', '#15181a'], bild: '#ecebe4' },
  { name: 'Gold', hell: '#ffe6a0', mitte: '#d6ad4e', dunkel: '#6d4f12', grund: ['#2e2716', '#19150b'], bild: '#ffdf8e' },
  { name: 'Blutgold', hell: '#ffe0a0', mitte: '#d1a246', dunkel: '#5e3d0c', grund: ['#5a1c17', '#2a0b09'], bild: '#ffd98a' },
  { name: 'Irrlicht', hell: '#eef5c8', mitte: '#cdd69c', dunkel: '#59633a', grund: ['#1f2a1c', '#0d130d'], bild: '#e6f0b4' },
];
// Rangbilder im Feld 16..48 x 12..44 (Mitte 32, 28)
const BILD = [
  // Rekrut: ein Winkel
  `<path d="M20 32 L32 20 L44 32" fill="none" stroke-width="4.2" stroke-linejoin="miter"/><path d="M24 39 H40" fill="none" stroke-width="2.4"/>`,
  // Landsknecht: zwei gekreuzte Spieße
  `<path d="M20 42 L43 15 M44 42 L21 15" fill="none" stroke-width="2.8"/><path d="M43 15 l3.6 -3.8 l-1 5.2 z M21 15 l-3.6 -3.8 l1 5.2 z" stroke-width="1.6"/><path d="M38.5 21 l5 4 M25.5 21 l-5 4" fill="none" stroke-width="2.2"/>`,
  // Feldwebel: drei Winkel
  `<path d="M21 26 L32 16 L43 26 M21 33.5 L32 23.5 L43 33.5 M21 41 L32 31 L43 41" fill="none" stroke-width="3.2" stroke-linejoin="miter"/>`,
  // Fähnrich: Fahne am Stock
  `<path d="M23 44 V13" fill="none" stroke-width="2.6"/><path d="M24.5 14 H44 L39 21 L44 28 H24.5 Z" stroke-width="1"/><circle cx="23" cy="12" r="2.2"/>`,
  // Hauptmann: Krone über gekreuzten Säbeln
  `<path d="M21 43 L42 24 M43 43 L22 24" fill="none" stroke-width="2.4"/><path d="M19.5 40.5 l3.5 3.5 M44.5 40.5 l-3.5 3.5" fill="none" stroke-width="3"/><path d="M21.5 21 L23.5 11 L28 16 L32 9 L36 16 L40.5 11 L42.5 21 Z" stroke-width="1" stroke-linejoin="miter"/>`,
  // Oberst: Lorbeer und Stern
  `<path d="M22 42 C15 35 15 24 21 16 M42 42 C49 35 49 24 43 16" fill="none" stroke-width="2"/>${[0, 1, 2, 3].map(i => {
    const y = 38 - i * 6.4, x = 19.2 - (i === 0 ? -1 : i === 3 ? -0.5 : 0.8);
    return `<path d="M${x} ${y} q-4 -1.5 -4 -5.5 q4 1 4 5.5 z M${64 - x} ${y} q4 -1.5 4 -5.5 q-4 1 -4 5.5 z" stroke-width=".6"/>`;
  }).join('')}<path d="M32 17 L34.6 24.6 L42.6 24.8 L36.2 29.6 L38.5 37.2 L32 32.7 L25.5 37.2 L27.8 29.6 L21.4 24.8 L29.4 24.6 Z" stroke-width=".8" stroke-linejoin="miter"/>`,
  // Irrlichtjäger: das Irrlicht im Strahlenkranz
  `${Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2, r1 = 13.5, r2 = i % 2 ? 16 : 19; return `<path d="M${(32 + Math.cos(a) * r1).toFixed(1)} ${(29 + Math.sin(a) * r1).toFixed(1)} L${(32 + Math.cos(a) * r2).toFixed(1)} ${(29 + Math.sin(a) * r2).toFixed(1)}" fill="none" stroke-width="1.5"/>`; }).join('')}<path class="rz-flamme" d="M33.4 13 c.4 4.2 6.4 7.2 6.4 13.6 a7.8 7.8 0 0 1 -15.6 .3 c0 -3.2 1.4 -5.2 3.4 -6.8 c-.3 2.6 .7 4.4 2.3 4.9 c-.9 -4.7 1 -8.6 3.5 -12 z" stroke-width=".6"/>`,
];
const SCHILD = 'M5 4 H59 V36 C59 52 47 62 32 69 C17 62 5 52 5 36 Z';
const INNEN = 'M9.5 8.5 H54.5 V36 C54.5 49.5 44.5 58 32 64 C19.5 58 9.5 49.5 9.5 36 Z';
let nr = 0;
// Abzeichen als SVG. mitZahl: die Stufe unten im Schild
export function rufZeichen(stufe, { mitZahl = true, klasse = '' } = {}) {
  const r = rangVon(stufe), m = METALL[r], id = 'rz' + (++nr);
  const imRang = stufe - Math.max(1, r * 5) + 1, stufenImRang = r === 0 ? 4 : r === 6 ? 1 : 5;
  const kerben = r === 6 || !mitZahl ? '' : Array.from({ length: stufenImRang }, (_, i) => {
    const x = 32 + (i - (stufenImRang - 1) / 2) * 5.2;
    return `<rect x="${(x - 1.6).toFixed(1)}" y="46.5" width="3.2" height="3.2" transform="rotate(45 ${x.toFixed(1)} 48.1)" fill="${i < imRang ? m.hell : 'none'}" stroke="${m.mitte}" stroke-width=".8"/>`;
  }).join('');
  return `<svg class="ruf-zeichen rang-${r} ${klasse}" viewBox="0 0 64 72" role="img" aria-label="${titelVon(stufe)}, Ruf-Stufe ${stufe}">
    <defs>
      <linearGradient id="${id}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m.hell}"/><stop offset=".45" stop-color="${m.mitte}"/><stop offset=".55" stop-color="${m.dunkel}"/><stop offset="1" stop-color="${m.mitte}"/></linearGradient>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${m.grund[0]}"/><stop offset="1" stop-color="${m.grund[1]}"/></linearGradient>
      <linearGradient id="${id}b" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="46"><stop offset="0" stop-color="${m.hell}"/><stop offset="1" stop-color="${m.mitte}"/></linearGradient>
    </defs>
    ${r === 6 ? `<radialGradient id="${id}s"><stop offset="0" stop-color="#e6f0b4" stop-opacity=".55"/><stop offset="1" stop-color="#e6f0b4" stop-opacity="0"/></radialGradient>` : ''}
    <path d="${SCHILD}" fill="url(#${id}m)"/>
    <path d="${INNEN}" fill="url(#${id}g)" stroke="${m.dunkel}" stroke-width="1"/>
    <path d="M9.5 8.5 H54.5 V12 H9.5 Z" fill="#fff" opacity=".06"/>
    ${r === 6 ? `<circle cx="32" cy="29" r="20" fill="url(#${id}s)"/>` : ''}
    <g class="rz-bild" fill="url(#${id}b)" stroke="url(#${id}b)">${BILD[r]}</g>
    ${kerben}
    ${mitZahl ? `<text x="32" y="${r === 6 ? 58 : 60.5}" text-anchor="middle" font-family="Fell, 'Iowan Old Style', Georgia, serif" font-size="${r === 6 ? 12.5 : 12}" fill="${m.hell}">${stufe}</text>` : ''}
  </svg>`;
}
