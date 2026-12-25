// Der Weg des Helden (reine Daten): was jede Stufe bringt. Der Held beginnt mit Angriff, Aufladen und einer Fähigkeit und lernt den Rest
// unterwegs: zuerst seine Tasten, dann neue Fähigkeiten zum Tauschen, dazu Talentpunkte. weg.js macht daraus Tafel, Meldung und Kampfwerte,
// das Aussehen je Stufe fragt schritt() und glut(). Nur hier stehen Stufen, wer schieben will, ändert nur diese Datei.
export const HOECHSTE = 12;                       // Meister: ab hier bleibt das Aussehen, weitere Stufen geben Talentpunkte und Taler
export const FAEHIG_AB = [1, 2, 4];               // die drei Fähigkeiten der Klasse, in der Reihenfolge reihe()
export const ULTI_AB = 3;
export const TAUSCH_AB = { q: 6, e: 8, r: 10 };   // eine zweite Fähigkeit für die Taste (ZWEITE), getauscht wird in der Heldtafel
export const PUNKT_AB = 5;                        // ab hier je Stufe ein Talentpunkt
export const BEIDE_AB = 11;                       // ab hier darf eine Taste beide Talente haben
export const MEISTER = { ulti: 0.25 };            // Stufe 12: die Ulti lädt ein Viertel schneller

// Je Klasse und Taste eine zweite Fähigkeit (Kennung in kampf/faehig_neu.js)
export const ZWEITE = {
  krieger: { q: 'ansturm', e: 'raserei', r: 'wirbel' },
  schurke: { q: 'messerfaecher', e: 'wundmal', r: 'schattenjagd' },
  schuetze: { q: 'splitterkugel', e: 'absprung', r: 'kugelhagel' },
  magier: { q: 'bodenriss', e: 'druckwelle', r: 'einschlag' },
};

// Reihenfolge, in der er sie lernt: zuerst die aus der Heldenerschaffung, dann Q, E, R
export const reihe = (erste = 'q') => ['q', 'e', 'r'].sort((a, b) => (b === erste) - (a === erste));
export const abStufe = (k, erste) => (k === 'f' ? ULTI_AB : FAEHIG_AB[reihe(erste).indexOf(k)]);
export const punkteBis = stufe => Math.max(0, stufe - PUNKT_AB + 1);

// Was Stufe n bringt: { art: 'faehigkeit' | 'ulti' | 'tausch' | 'punkt' | 'meister', taste }
export function bringt(n, klasse, erste) {
  const l = [], i = FAEHIG_AB.indexOf(n);
  if (i >= 0) l.push({ art: 'faehigkeit', taste: reihe(erste)[i] });
  if (n === ULTI_AB) l.push({ art: 'ulti', taste: 'f' });
  for (const k of ['q', 'e', 'r']) if (TAUSCH_AB[k] === n && ZWEITE[klasse]?.[k]) l.push({ art: 'tausch', taste: k });
  if (n === HOECHSTE) l.push({ art: 'meister', taste: 'f' });
  if (n >= PUNKT_AB) l.push({ art: 'punkt' });
  return l;
}

// Aussehen: 0 bis 7 = welcher sichtbare Schritt gilt (je einer mit jeder neuen Fähigkeit), glut 0 bis 1 = wie stark das Element auf
// Klinge, Kleidung und Haut steht, wächst mit jeder Stufe
const SCHRITTE = [1, 2, 3, 4, 6, 8, 10, 12];
export const schritt = stufe => Math.max(0, SCHRITTE.filter(s => stufe >= s).length - 1);
export const glut = stufe => Math.max(0, Math.min(1, (stufe - 1) / (HOECHSTE - 1)));
