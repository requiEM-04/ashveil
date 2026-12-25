// Farben je Element für Vorräte, die sich mehrere Zauber teilen. Im Mehrspieler zaubern zwei Spieler zugleich in verschiedenen
// Elementen: jedes Teilchen, jeder Körper und jeder Blitz behält darum das Element, in dem er entstanden ist, statt die Farben des
// eigenen Helden anzunehmen (vorher: Blut eines Mitspielers als graues Wasser, seine Dunklen Blitze orange).
//   Körper mit eigenem Stoff (Feuer, Blitzkugel, Brandfleck): eigene Farb-Uniforms, beim Holen aus dem Vorrat gesetzt.
//   Instanzen in einem gemeinsamen Netz (Ballen, Blitze, Glutbrocken, Gestein): Kennzahl je Instanz, Farbe aus der Tafel hier.
import * as T from 'drei';
import { ELEMENTE } from './elemente.js?v=n0.129';
const { uniformArray, varying, int } = T.TSL;

// Das Element, das gerade gilt (zauberbild.js stilFelder): der eigene Held oder, während ein fremder Zauber läuft, dessen Blatt
export const JETZT = { E: ELEMENTE.schwarzfeuer, nr: 0 };
const BLAETTER = Object.values(ELEMENTE), NR = new Map(BLAETTER.map((E, i) => [E.name, i]));
export function elementJetzt(E) { JETZT.E = E; JETZT.nr = NR.get(E.name) ?? 0; }

// fünf Farben kühl → heiß; fehlt der heißeste Kern, wird er aus der vierten Farbe aufgehellt
export const fuenf = f => (f.length > 4 ? f.slice(0, 5) : [...f, '#' + new T.Color(f[3]).lerp(new T.Color(1, 1, 1), 0.45).getHexString()]);

// Spalten der Tafel: Hex-Farben (sRGB) oder [r, g, b] linear, eine Zeile je Element
const SPALTEN = {
  p1: E => fuenf(E.palette)[1], p2: E => fuenf(E.palette)[2], p3: E => fuenf(E.palette)[3], p4: E => fuenf(E.palette)[4],
  rauch: E => E.rauch, rauchGlut: E => E.rauchGlut, glut: E => E.glut, koerperGlut: E => E.koerperGlut, leucht: E => E.paletteMarke[2],
  oel: E => E.oel ?? [0, 1, 1], stufen: E => E.glutStufen ?? [0.32, 0.72, 0.66, 1.1],   // vier Zahlen: roh
  blitzKern: E => E.blitzKern, blitzHuelle: E => E.blitzHuelle, blitzMitte: E => E.blitzMitte,
};
const NAMEN = Object.keys(SPALTEN), c = new T.Color();
const wert = x => { if (Array.isArray(x)) c.setRGB(...x); else c.set(x); return c; };
const TAFEL = uniformArray(BLAETTER.flatMap(E => NAMEN.map(n => { const x = SPALTEN[n](E); if (x.length === 4 && Array.isArray(x)) return new T.Vector4(...x); wert(x); return new T.Vector4(c.r, c.g, c.b, n === 'blitzHuelle' ? E.blitzHuelleDeck ?? 0.85 : n === 'blitzMitte' ? E.blitzDunkel ?? 0 : 1); })), 'vec4');
// Farbe einer Spalte für die Kennzahl nr (Attribut je Instanz), im Eckpunkt nachgeschlagen
export const elementFarbe = (nr, name) => varying(TAFEL.element(int(nr.add(0.5)).mul(NAMEN.length).add(NAMEN.indexOf(name))));
// Schwarzes Feuer (E.oel = [ab, hoch, stark]): der Ruß um die Flamme deckt voll (Deckung hoch 'hoch' unter 1), Glut zeigt sich erst über 'ab'.
// So werden aus denselben Bildfolgen schwarze Zungen mit glühendem Kern. Andere Elemente: [0, 1, 1] ändert nichts
export const OEL_OHNE = [0, 1, 1];
export const oelig = (s, o) => { const { vec4, clamp, max, pow } = T.TSL, d = clamp(s.x, 0, 1).add(1e-4), d2 = pow(d, o.y), k = d2.div(d); return vec4(d2, max(s.y.sub(o.x), 0).div(o.x.oneMinus()).mul(o.z), s.z.mul(k), s.w.mul(o.x.mul(0.8).oneMinus())); };
// Farb-Uniform aus dem Blatt setzen
export const farbeSetzen = (u, x) => { u.value.copy(wert(x)); };
