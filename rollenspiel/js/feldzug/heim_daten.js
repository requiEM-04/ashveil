// Heimgesuchte Inseln (heim.js): Ränge, Lohn und was eine Insel dafür vergessen muss. Reine Daten ohne Browser-Zustand.
// Namen und Zahlen sind Vorschläge (Heimsuchung, Blutmond, Aschesplitter, Verfolger sind erfunden und austauschbar).
import { REGIONEN, regionVon } from '../regionen.js?v=n0.134';

export const HOECHSTER = 3;
// gibt/nimmt: Faktor auf den Schaden, den der Held macht und nimmt; mehr: zusätzliche Gegner je Gruppe; glut: Gefallene platzen;
// gier: Gruppen werden im Kampf stärker; jagd: ein Verfolger kommt dazu; splitter, taler: Lohn beim ersten Mal, danach wieder
export const RAENGE = [null,
  { name: 'I', gibt: 0.7, nimmt: 1.3, mehr: 1, splitter: 1, taler: 60, wieder: 1, regel: 'Blutmond', text: 'Mehr Gegner, zäher und härter' },
  { name: 'II', gibt: 0.6, nimmt: 1.45, mehr: 1, glut: true, splitter: 2, taler: 100, wieder: 1, regel: 'Glutherzen', text: 'Wer fällt, platzt' },
  { name: 'III', gibt: 0.5, nimmt: 1.65, mehr: 2, glut: true, gier: true, jagd: true, splitter: 4, taler: 160, wieder: 2, regel: 'Verfolger', text: 'Etwas jagt dich, und ihr Hass wächst' },
];
// Welche Inseln heimgesucht werden können: alle offenen außer dem Lager
export const HEIMINSELN = REGIONEN.filter(r => r.offen !== false).flatMap(r => r.inseln).filter(i => i !== '1');
// Erste Region: ihre Gegner kennen keinen Faktor, der Held kommt aber mit Stufe 8 oder mehr zurück. Im Wadi und am Fjord sind sie schon stärker (regionen.js)
const GRUND = { elbfurt: { gibt: 0.8, nimmt: 1.15 }, wadi: { gibt: 1.05, nimmt: 0.88 }, fjord: { gibt: 1.1, nimmt: 0.85 }, 24: { gibt: 1.2, nimmt: 0.78 }, 26: { gibt: 1.3, nimmt: 0.66 } };   // 24 und 26: Duell und Endkampf sind schon ohne Blutmond die härtesten
export const faktoren = (insel, rang, zeichen = 0) => { const R = RAENGE[rang], G = GRUND[insel] || GRUND[regionVon(insel).id] || { gibt: 1, nimmt: 1 }, N = ZEICHEN[zeichen]; return R ? { gibt: R.gibt * G.gibt * (N?.gibt ?? 1), nimmt: R.nimmt * G.nimmt * (N?.nimmt ?? 1) } : { gibt: 1, nimmt: 1 }; };
// Rang aus der Adresse (&heim=2), 0 = die Insel wie sonst. In der Nacht, in der sie ruft, steht das Vorzeichen als Zehner davor: &heim=32 = Rang 2, Zeichen 3
export const heimRang = (insel, wert) => HEIMINSELN.includes(String(insel)) ? Math.max(0, Math.min(HOECHSTER, Math.floor(+wert) % 10 || 0)) : 0;
export const heimZeichen = (insel, wert) => heimRang(insel, wert) && ZEICHEN[Math.floor(+wert / 10)] ? Math.floor(+wert / 10) : 0;
export const heimWert = (rang, zeichen = 0) => rang + 10 * zeichen;
// Der Ruf der Nacht (nacht.js): Jede Nacht ruft eine andere offene Insel, für alle Spieler dieselbe, unter einem Vorzeichen, das die Regeln verschiebt.
// gibt, nimmt: Faktor auf den Rang; werte: kommt zu den Werten des Helden (gaben.js); ulti: damit beginnt er; hast: Gegner laufen und greifen so viel
// schneller an; jagd: der Verfolger kommt in jedem Rang, nach so vielen s; regen: Glut fällt vom Himmel; luft: so sieht die Nacht aus (elbfurt.js, STIMMUNG)
export const ZEICHEN = [null,
  { id: 'adern', gibt: 0.85, ulti: 0.5, werte: { ulti: 2 }, luft: { wolken: -0.25, sicht: 1.15 } },
  { id: 'glas', gibt: 1.9, nimmt: 1.4, luft: { wolken: -0.6, sicht: 1.5, saett: 0.9 } },
  { id: 'asche', regen: { ruhe: [3.2, 5.2], kampf: [1.4, 2.6], r: 2.3, warn: 1.5, held: 12, feind: 60 }, luft: { sicht: 0.8, schneefall: 0.7, flocken: { asche: 0.4, wind: [1.6, 0, 1.1] } } },
  { id: 'durst', gibt: 1.15, werte: { sieg: 20, trank: -1 }, luft: { sicht: 0.9, saett: 1.16, wolken: 0.1 } },
  { id: 'hast', hast: 1.28, werte: { abkling: 0.33, lauf: 0.08 }, luft: { schneefall: 0.45, flocken: { asche: 0.3, wind: [7.5, 0, 4] } } },
  { id: 'spur', jagd: 12, luft: { sicht: 0.55, wolken: 0.2 } },
];
// Die Nacht wechselt um fünf Uhr früh. Lohn der ersten gebrochenen Insel je Nacht, über den Rang hinaus; Beute nach so vielen gebrochenen Nächten (sachen.js)
export const RUF = { ab: 5, splitter: 3, taler: 120, beute: { 3: 'mondsplitter', 7: 'nachtrock', 12: 'nachtklinge' } };
// Eine Region steht offen, wenn ihr Akt zu Ende ist: merke-Schlüssel der Geschichte
export const FREI = { elbfurt: m => Object.keys(m).some(k => k.startsWith('akt1_ende_')), wadi: m => !!m.akt2_ende, fjord: m => !!m.akt3_ende };
// Erbstück je Region (sachen.js), wenn jede ihrer Inseln wenigstens auf Rang I gebrochen ist
export const ERBE = { elbfurt: 'glutherz', wadi: 'spurhaut', fjord: 'torscherbe' };
// Was die Insel als Traum vergisst, damit ihre großen Gegner und Rätsel noch einmal von vorn beginnen (stand.js, traumSetzen)
// Manches bleibt, weil sonst niemand mehr da ist, der es auslöst: Auf dem Küstenhof ist das Fest schon vorbei
const BLEIBT = new Set(['w24_mitternacht']);
export const vergisst = insel => k => (k.startsWith(`w${insel}_`) && !BLEIBT.has(k)) || (insel === '7' && k === 'torZu') || (insel === '8' && k === 'bruecke_fertig');

// Karte für die Heimsuchung umbauen (elbfurt.js, bevor gebaut wird): keine Leute, mehr Gegner, nichts kehrt wieder
// Neue Stellen in der ersten Region, die sonst mit einer Gruppe auskommt: [x, y, z] mit 1,7 m Platz ringsum, dazu wer dort liegt oder steht
const DAZU = {
  2: [[-128, -1.26, 44, 'leib leib leib'], [-124, 0.39, -10, 'leib leib'], [-90, 3.16, -16, 'adept leib leib']],
  3: [[-66, 13.44, -64, 'leib leib leib'], [-92, 13.56, -64, 'leib leib leib']],
  4: [[-96, 13.89, -80, 'leib leib leib'], [-72, 13.88, -88, 'adept leib leib']],
  7: [[-66, 13.93, -122, 'leib leib leib'], [-44, 13.88, -122, 'leib leib leib']],
  8: [[46, -0.92, 50, 'leib leib leib'], [38, 0.09, -30, 'adept leib leib']],
  9: [[78, 0.38, -36, 'leib leib leib'], [86, 0.17, -28, 'adept leib leib']],
};
const EINZIG = new Set(['magister', 'hauptmann', 'besessener', 'konstrukt', 'kettenmeister', 'rabenwaechterin', 'entfesselter']);
export function heimKarte(D, rang, insel, zeichen = 0) {
  const M = D.marker, R = RAENGE[rang], N = ZEICHEN[zeichen]; M.gruppen ||= []; delete M.npc; delete M.menge; delete M.verwundeter;
  for (const G of M.gruppen) {
    G.wiederkehr = 0;
    const alle = G.plaetze, wahl = alle.filter(p => !EINZIG.has(p.art || G.art) && !p.ruf && !p.grab && !p.wache && !p.wasser && !((p.art || G.art) === 'nachtgaenger' && alle.length > 2)), mitte = [0, 1, 2].map(i => alle.reduce((s, p) => s + p.p[i], 0) / alle.length);
    const voll = regionVon(insel).id !== 'fjord' ? 99 : alle.some(p => EINZIG.has(p.art || G.art)) ? 4 : 5;   // am Fjord sind die Gruppen schon groß
    for (let i = 0; i < R.mehr && wahl.length && alle.length < voll; i++) {   // die Neuen stehen zwischen ihrem Vorbild und der Mitte der Gruppe, also auf begehbarem Boden
      const v = wahl[(i * 2 + 1) % wahl.length], dx = mitte[0] - v.p[0], dz = mitte[2] - v.p[2], l = Math.hypot(dx, dz), u = l > 2.4 ? 0.5 : 0, q = u ? [v.p[0] + dx * u, v.p[1], v.p[2] + dz * u] : [v.p[0] + (i ? -0.9 : 0.9), v.p[1], v.p[2] + 0.5];
      alle.push({ ...v, p: q, blick: (v.blick ?? 0) + 0.5, trank: false, laterne: false });
    }
    if (R.gier) G.wachsen ||= { je: 9, schaden: 0.08, tempo: 0.06, max: 4, still: true };
  }
  for (const [x, y, z, wer] of DAZU[insel] || []) {   // hinten angefügt: die Karte zählt ihre eigenen Gruppen durch
    const arten = wer.split(' ').concat(Array(R.mehr - 1).fill('leib')), n = arten.length;
    M.gruppen.push({ art: 'leib', radius: 9, wiederkehr: 0, wachsen: M.gruppen[0]?.wachsen?.still ? M.gruppen[0].wachsen : undefined, plaetze: arten.map((art, i) => { const w = i / n * 2 * Math.PI, q = [x + Math.sin(w) * 1.5, y, z + Math.cos(w) * 1.5]; return { art, p: q, blick: w + 1.3, ...(art === 'leib' ? { liegt: true } : { deckung: [q, [x, y, z]] }) }; }) });
  }
  // Der Verfolger: schläft als letzte Gruppe, heim.js weckt ihn hinter dem Helden
  if (N?.hast) for (const G of M.gruppen) G.hast = N.hast;
  const S = regionVon(insel).gegner?.[insel] || { leben: 1, schaden: 1 }, f = [1, 0.72, 0.86, 1][rang];   // ruft die Nacht ihn schon auf den ersten Rängen, ist er noch schwächer
  if (R.jagd || N?.jagd) M.gruppen.push({ art: 'besessener', titel: 'Der Verfolger', radius: 0, wiederkehr: 0, jagd: true, staerke: { ...S, leben: S.leben * f, schaden: S.schaden * f }, plaetze: [{ art: 'besessener', p: [...(M.start?.p || M.gruppen[0].plaetze[0].p)], blick: 0 }] });
}
// Stimmung der Insel unter dem Blutmond: der Nacht gehört fast alles, der Mond ist rot (himmel.js, LUFT.blut)
export const blutmond = (st, { sicht = 1, wolken = 0, saett = 1, ...luft } = {}) => ({ ...st, nachtFarbe: '#9a0f12', nacht: 0.86, himmel: 0.2, licht: 0.1, boden: 0.2, schatten: 0.06, blut: 1,
  // Schnee wirft alles Licht zurück: Er wird erst blutrot statt rosa, wenn auch Himmelslicht und Mond kräftig gefärbt sind. Das Nordlicht brennt mit
  ...(st.polar ? { himmel: 0.9, licht: 0.72, boden: 0.9, nordFarben: ['#d01824', '#4a0820'] } : {}),
  ...luft, sicht: (st.sicht ?? 1) * sicht, wolken: (st.wolken ?? 0) + wolken, saett: (st.saett ?? 1) * saett });
