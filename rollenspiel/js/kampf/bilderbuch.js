// Bilderbuch: Feuer, Rauch und Staub aus einer eigenen 3D-Strömungs-Simulation (Werkzeug: ueberarbeitung-56/effekte/werkzeug/sim),
// vorab gerechnet und als Bildfolge abgespielt. Ersetzt den Strahlmarsch durch gerechnete Verwirbelung: echte Ballen, Glut in
// Rissen, Ruß, der davor zieht. Kostet je Bildpunkt nur zwei Bildabfragen statt 10 bis 48 Rauschschritten.
// Datei: Graustufen-WebP mit vier Vierteln (Deckung, Glut, Licht von oben, Streulicht der Glut), beim Laden zu einer
// RGBA-Textur gepackt. Alles vormultipliziert, damit Kanten sauber filtern. Farben kommen je Element aus den Paletten.
import * as T from 'drei';

const { uniform, float, vec2, vec3, vec4, texture, smoothstep, mix, clamp, min, fract, floor, dot, cross, normalize, pow,
  cameraPosition, cameraViewMatrix, cameraProjectionMatrix, cameraWorldMatrix } = T.TSL;

const ORDNER = new URL('../../texturen/effekte/', import.meta.url).href;
// sp × ze Bilder zu b × h Bildpunkten; schleife: läuft endlos (Anfang und Ende gehen ineinander über)
export const BLAETTER = {
  explosion: { datei: 'explosion.webp', sp: 8, ze: 8, b: 192, h: 192, klein: 0.75 },
  // Schwarzes Feuer: rußende Hülle platzt, brennende Ölstrahlen werden zu schwarzen Fäden (sim.py oel); am Boden und frei in der Luft
  oel: { datei: 'oel.webp', sp: 8, ze: 8, b: 192, h: 192, klein: 0.75 },
  oelluft: { datei: 'oelluft.webp', sp: 8, ze: 6, b: 192, h: 192, klein: 0.5 },
  luft: { datei: 'luft.webp', sp: 8, ze: 6, b: 192, h: 192, klein: 0.5 },
  flamme: { datei: 'flamme.webp', sp: 8, ze: 4, b: 128, h: 256, klein: 0.75, schleife: true },
  komet: { datei: 'komet.webp', sp: 4, ze: 8, b: 256, h: 128, klein: 0.75, schleife: true },
  strahl: { datei: 'strahl.webp', sp: 4, ze: 8, b: 256, h: 128, klein: 0.75, schleife: true },
  // Rauch, Staub, Gas: zwei quellende Schwaden zu je 32 Bildern, jede läuft endlos
  schwade: { datei: 'schwade.webp', sp: 8, ze: 8, b: 160, h: 160, klein: 0.5, schleife: true },
  // Pesthauch: Gas quillt zu einem Totenschädel, der Kiefer reißt auf, er zerfliegt (sim/schaedel.py)
  schaedel: { datei: 'schaedel.webp', sp: 8, ze: 6, b: 192, h: 192, klein: 0.75 },
  // Lichtenberg-Figuren (sechs Varianten): Ruß, Kern, Weg vom Ursprung, Hof
  blitzfigur: { datei: 'blitzfigur.webp', sp: 3, ze: 2, b: 512, h: 512, klein: 0.5 },
  // Wasser: Spritzkrone vom Boden (Fuß am unteren Rand), Aufschlag nach allen Seiten (zwei Varianten zu 32 Bildern);
  // Viertel: Deckung, Dicke (Wasserkörper), Licht, Glanz
  krone: { datei: 'krone.webp', sp: 8, ze: 8, b: 192, h: 192, klein: 0.75 },
  spritzer: { datei: 'spritzer.webp', sp: 8, ze: 8, b: 160, h: 160, klein: 0.5 },
  // Schaumnetz (gleichverteilt: Wert über 1 − Menge ist Schaum), Wellen-Neigung x und y, großes Rauschen
  schaum: { datei: 'schaum.webp', sp: 1, ze: 1, b: 1024, h: 1024, klein: 0.75, kachel: true },
  // Bodentexturen, kachelbar: verkohlte Kruste (Riss-Hitze, Relief-Licht, Asche, großes Rauschen)
  // Bruchstein (Neigung x, y, Helligkeit, Nähe zum nächsten Riss) und Erdreich aus Krumen (Neigung x, y, Helligkeit, Höhe)
  fels: { datei: 'fels.webp', sp: 1, ze: 1, b: 1024, h: 1024, klein: 0.5, kachel: true },
  erdreich: { datei: 'erdreich.webp', sp: 1, ze: 1, b: 1024, h: 1024, klein: 0.5, kachel: true },
  // Bannkreis des Schwarzen Zirkels (Strich, Reihenfolge, Hof, Brandfleck)
  zeichen: { datei: 'zeichen.webp', sp: 1, ze: 1, b: 1024, h: 1024, klein: 0.5, kachel: true },
  // aufgebrochener Boden, vier Bilder: Neigung x, y der Schollen, Spalt (Mitte = 1), lockere Erde
  aufbruch: { datei: 'aufbruch.webp', sp: 1, ze: 1, b: 1024, h: 1024, klein: 0.5, kachel: true },
  // Erdstoß vom Boden (Fuß am unteren Rand), zwei Varianten zu 32 Bildern: Deckung, Anteil Dreck (Rest Staub), Licht, helle Krumen
  erdstoss: { datei: 'erdstoss.webp', sp: 8, ze: 8, b: 192, h: 192, klein: 0.5 },
  // Nachlauf einer Klinge, längs endlos, drei Zeilen: Rauch und Glut eines Stadiums, dann Rauch und Glut des nächsten
  schwung: { datei: 'schwung.webp', sp: 1, ze: 1, b: 1024, h: 1023, klein: 0.5, kachel: true },
  // Feuersäule (Höllentor), Aufbau wie schwung: heißer Strahl reißt durch Rauch, die Mitte jeder Zeile ist die Achse
  saeule: { datei: 'saeule.webp', sp: 1, ze: 1, b: 768, h: 768, kachel: true },
  kruste: { datei: 'kruste.webp', sp: 1, ze: 1, b: 1024, h: 1024, klein: 0.5, kachel: true },
};
const GELADEN = {}, WARTEN = [];
// Auf „leicht“ liegen die Blätter kleiner auf der Grafikkarte (Speicher). start.js meldet die Stufe vor dem ersten Blatt, sie gilt bis zum
// nächsten Laden. klein: Anteil der Kantenlänge, je Blatt so gewählt, dass man es im halb so feinen Szenenbild nicht sieht. In dieser Größe liegen die Dateien
// auch bereit (<name>_k.webp, werkzeuge/bilder_klein.py)
let KLEIN = false;
export const blattStufe = stufe => { KLEIN = stufe === 'leicht'; };
// Rohdaten (Felsformen): Inhalt kommt nach, wie bei den Blättern
export const rohdaten = (datei, fertig) => WARTEN.push(fetch(ORDNER + datei).then(r => { if (!r.ok) throw new Error(datei + ' ' + r.status); return r.arrayBuffer(); }).then(fertig).catch(e => console.warn('Bilderbuch fehlt:', e.message)));

// Schwere Rechnungen beim Laden im Nebenprozess (bilder_arbeiter.js); ohne Worker rechnet die Seite selbst
let ARBEITER = null, nummer = 0, ruhe = 0;
const OFFEN = new Map(), HILFE = './bilder_arbeiter.js?v=n0.127';
const selbst = async ({ art, ...o }) => (await import('./bilder_arbeiter.js?v=n0.127'))[art](o);
function rufen(o) {
  if (ARBEITER === null) {
    try {
      if (typeof OffscreenCanvas === 'undefined') throw 0;
      ARBEITER = new Worker(new URL(HILFE, import.meta.url), { type: 'module' });
      ARBEITER.onmessage = ({ data: { nr, d, fehler } }) => { const w = OFFEN.get(nr); OFFEN.delete(nr); if (fehler) w.nein(new Error(fehler)); else w.ja(d); clearTimeout(ruhe); if (!OFFEN.size) ruhe = setTimeout(() => { if (!OFFEN.size && ARBEITER) { ARBEITER.terminate(); ARBEITER = null; } }, 5000); };
      ARBEITER.onerror = () => { ARBEITER = false; for (const w of OFFEN.values()) selbst(w.o).then(w.ja, w.nein); OFFEN.clear(); };
    } catch (e) { ARBEITER = false; }
  }
  if (!ARBEITER) return selbst(o);
  return new Promise((ja, nein) => { OFFEN.set(++nummer, { o, ja, nein }); ARBEITER.postMessage({ nr: nummer, ...o }); });
}
export const arbeit = (o, fertig) => WARTEN.push(rufen(o).then(fertig).catch(e => console.warn('Bilderbuch fehlt:', e.message)));

// Textur sofort (leer), Inhalt kommt nach; so hängt kein Shader-Bau am Netz
export function blatt(name) {
  if (GELADEN[name]) return GELADEN[name];
  const V = BLAETTER[name], m = (KLEIN ? V.klein ?? 1 : 1) * (globalThis.HANDY?.an ? HANDY.werte.blatt : 1), D = { ...V, b: Math.round(V.b * m), h: Math.round(V.h * m) }, B = D.sp * D.b, H = D.ze * D.h;
  const t = new T.DataTexture(new Uint8Array(B * H * 4), B, H, T.RGBAFormat, T.UnsignedByteType);
  t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = D.kachel ? 4 : 1; t.needsUpdate = true;
  if (D.kachel) t.wrapS = t.wrapT = T.RepeatWrapping;
  arbeit({ art: 'packen', url: new URL(KLEIN && V.klein ? D.datei.replace('.', '_k.') : D.datei, ORDNER).href, B, H }, d => { t.image.data.set(d); t.needsUpdate = true; });
  return (GELADEN[name] = { t, D });
}
export const blaetterFertig = () => Promise.all(WARTEN);

// Zwei Nachbarbilder weich gemischt. p: Lage im Bild (0..1, y nach oben), bild: laufende Bildnummer (nicht ganzzahlig)
// Ergebnis: Deckung, Glut (0..1,4), Licht, Streulicht (0..1,6), alles vormultipliziert
// teil { ab, n }: nur n Bilder ab Nummer ab (Varianten hintereinander im selben Blatt)
export function bildFolge(name, p, bild, teil = null) {
  const { t, D } = blatt(name), n = teil?.n ?? D.sp * D.ze, ab = teil?.ab ?? float(0), rand = vec2(1.5 / D.b, 1.5 / D.h);
  const q = clamp(p, rand, vec2(1, 1).sub(rand));
  const lage = i => vec2(i.mod(D.sp).add(q.x).div(D.sp), floor(i.div(D.sp)).add(float(1).sub(q.y)).div(D.ze));
  const i0 = D.schleife ? floor(bild).mod(n) : min(floor(bild), n - 1), i1 = D.schleife ? i0.add(1).mod(n) : min(i0.add(1), n - 1);
  const s = mix(texture(t, lage(i0.add(ab))), texture(t, lage(i1.add(ab))), fract(bild));
  return vec4(s.x, s.y.mul(s.y).mul(1.4), s.z, s.w.mul(s.w).mul(1.6));
}

// Glut → Farbe: dunkle Glut, Körper, heiß, Kern; oberhalb leuchtet es über 1 hinaus (Bloom). pal: fünf Farb-Uniforms (feuer.js paletteU)
// st: Grenzen der Stufen [heiß von, bis, Kern von, bis] als vec4-Uniform (Schwarzes Feuer: spät, nur die heißesten Stellen werden hell)
export const STUFEN = [0.32, 0.72, 0.66, 1.1];
export function glutHell(g, pal, kraft, st = vec4(...STUFEN)) {
  let c = mix(vec3(pal[1]).mul(0.6), vec3(pal[2]), smoothstep(0.05, 0.4, g));
  c = mix(c, vec3(pal[3]), smoothstep(st.x, st.y, g));
  c = mix(c, vec3(pal[4]), smoothstep(st.z, st.w, g));
  return c.mul(pow(g, 1.35)).mul(kraft).mul(mix(1.4, 2.9, smoothstep(0.3, 1.1, g)));
}

export const vormult = m => {
  m.transparent = true; m.forceSinglePass = true; m.depthWrite = false; m.fog = false;
  m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
  m.blendEquationAlpha = T.AddEquation; m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
  return m;
};

// Punkt der Szene hinter diesem Bildpunkt (Welt), aus der Szenentiefe: für Flecken und Licht, die sich ans Gelände legen.
// flaeche: Welt-Lage des gezeichneten Körpers an diesem Bildpunkt (varying)
export const szenePunkt = (flaeche, tiefe) => cameraPosition.add(flaeche.sub(cameraPosition).mul(tiefe.div(sichtTiefe(flaeche))));
// Normale der Szene aus den Nachbarpunkten (zeigt zur Kamera)
export const szeneNormale = p => { const n = normalize(cross(T.TSL.dFdx(p), T.TSL.dFdy(p))); return n.mul(T.TSL.sign(dot(n, cameraPosition.sub(p)))); };

// Bodenbilder nicht auf den eigenen Helden malen, der darin steht (sonst bunte Flecken auf Robe und Beinen): 0 auf ihm, sonst 1
export const HELD_FUSS = uniform(new T.Vector3(0, -999, 0));   // zauberbild.js setzt ihn je Bild
export const heldFrei = wp => { const d = wp.sub(HELD_FUSS), auf = smoothstep(0.05, 0.12, d.y).mul(smoothstep(2.4, 2.2, d.y)); return float(1).sub(auf.mul(smoothstep(0.85, 0.65, T.TSL.length(d.xz)))); };

// Tafel, die zur Kamera steht: mitte (Welt), hoch (Welt-Achse), p (−0,5..0,5), masse (Breite, Höhe), vor (m zur Kamera hin)
export function tafel(mitte, hoch, p, masse, vor = float(0)) {
  const zu = normalize(cameraPosition.sub(mitte)), re = normalize(cross(hoch, zu));
  return mitte.add(re.mul(p.x.mul(masse.x))).add(hoch.mul(p.y.mul(masse.y))).add(zu.mul(vor));
}
export const kameraHoch = () => cameraWorldMatrix.element(1).xyz;
export const clip = w => cameraProjectionMatrix.mul(cameraViewMatrix.mul(vec4(w, 1)));
export const sichtTiefe = w => cameraViewMatrix.mul(vec4(w, 1)).z.negate();
