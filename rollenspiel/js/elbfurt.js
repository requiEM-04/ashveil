// Akt I · Die Elbfurt, Insel für Insel (?karte=elbfurt&insel=N, ohne insel: 1).
//  Insel 1 „Lager und Waldweg“ (Belagerungslager, Hohlweg, Lichtung, bis ans Südufer der Furt).
//  Insel 2 „Die Furt“ (über die Trittsteine ans Nordufer, Gruppe 2, bis vors Friedhofstor).
//  Insel 3 „Der Friedhof“ (bis ans Haupttor des Klosters, Gruppe 4), Insel 4 „Kreuzgang und Archiv“ (Gruppe 5 mit dem Zirkelmagister).
//  Insel 5 „Die Krypta“ (Schleichweg unter dem Kloster: marker.drinnen macht dunkel, eng hält Zauber und Kamera zwischen den Wänden),
//  Insel 6 „Der Werkstatthof“ (der Glockenleib).
// Daten aus Blender/Werkzeug (modelle/elbfurt/): insel<N>.json (Plätze, Kollisionsformen, Marker; nennt Höhenkarte, Bodenmaske,
// Bausatz-GLB und Kulisse), Höhe als Uint16 (1 m), Maske (0,5 m: r Weg/Schlamm, g Gras, b Waldboden, a Ufer/Kies).
// Übergänge: marker.ausgaenge [{ p, r, dy, ziel, an, text, wenn, ruf }] laden die Nachbarinsel neu (gleiche Seite mit &insel=ziel&von=N&direkt,
// ein Raum bleibt über ?raum erhalten); dort setzt marker.ankunft[an] oder ankunft[N] Ort und Blick. dy: Höhenfenster (Standard 5 m).
// Gleiche Schnittstelle wie lichtung.js, dazu laden() vorher (Höhe muss für hoehe() synchron da sein) und bild(dt) je Bild.
// Koordinaten wie im Level-Plan: x Ost, z Süd, Mitte der Region = 0. Fehlt eine GLB, steht an ihrem Platz eine schlichte Form.
import * as T from 'drei';
import { festeSaeule, festerQuader, R, GRUPPE_FIGUR } from './physik.js?v=n0.136';
import { durchsicht } from './durchsicht.js?v=n0.136';
import { Wald } from './wald.js?v=n0.136';
import { feuerKoerper } from './kampf/feuer.js?v=n0.136';
import { Feuerstellen, glutMat, hornMat } from './kampf/feuerstellen.js?v=n0.136';
import { Hoellentor } from './kampf/hoellentor.js?v=n0.136';
import { spiele } from './kampf/toene_datei.js?v=n0.136';
import { Irrlicht } from './irrlicht.js?v=n0.136';
import { Lichtstreifen } from './lichtstreifen.js?v=n0.136';
import { Schneefall } from './kampf/schneefall.js?v=n0.136';
import { gemerkt, merken } from './feldzug/lage.js?v=n0.136';
import { leuteSetzen, weltSetzen, bodenSetzen, tuchFaerben, langerWinter } from './feldzug/leute.js?v=n0.136';
import { geraetLaden, ueberziehen, einfaerben, WACHROCK, WACHROCK_STOFF } from './kampf/ueberzug.js?v=n0.136';
import { gesichtGeben } from './gesicht56.js?v=n0.136';
import { clipDateienDazu, Held } from './held.js?v=n0.136';
import { figurAnziehen } from './figuren56.js?v=n0.136';
import { verlassenErlauben } from './browser_tasten.js?v=n0.136';
import { rauschTextur } from './rauschen.js?v=n0.136';
import { Bildfiguren } from './bildfiguren.js?v=n0.136';
import { SICHT } from './sicht.js?v=n0.136';
import { Sammelzug } from './sammelzug.js?v=n0.136';
import { SCHATTEN_EBENE } from './grafik.js?v=n0.136';
import { Schattenwurf } from './schattenwurf.js?v=n0.136';
import { Bewuchs } from './bewuchs.js?v=n0.136';
import { LUFT, GEGENLICHT, LAUBTON, himmelGrund, nordlicht } from './himmel.js?v=n0.136';
import { truhenDazu } from './feldzug/truhen.js?v=n0.136';
import { wagenDazu } from './feldzug/reise.js?v=n0.136';
import { werkstoffe, werkstoffeBereit, dauerBild, INSEL_BILDER, SANDTON, schneeSetzen } from './werkstoffe.js?v=n0.136';
import { regionVon, verschneit, datei } from './regionen.js?v=n0.136';
import { DURCHGANG } from './durchgang.js?v=n0.136';
import { ZEICHEN, heimRang, heimZeichen, heimKarte, blutmond, vergisst } from './feldzug/heim_daten.js?v=n0.136';
import { traumSetzen } from './feldzug/stand.js?v=n0.136';

const ORDNER = new URL('../../modelle/elbfurt/', import.meta.url).href;   // was alle Regionen teilen (Fernwald); alles andere über pfad()
const KLINGE = new URL('../../modelle/waffen/schwert56.glb', import.meta.url).href;   // Schwert der Wachen
const TEXTUREN = new URL('../texturen/', import.meta.url).href;

const Q = new URLSearchParams(location.search);
export const INSEL = (Q.get('insel') || '1').replace(/[^0-9a-z_]/gi, '') || '1';
export const HEIM = heimRang(INSEL, Q.get('heim'));   // Rang der Heimsuchung (feldzug/heim.js), 0 = wie sonst
export const NACHT = heimZeichen(INSEL, Q.get('heim'));   // Vorzeichen der Nacht, wenn die Insel gerufen hat (feldzug/nacht.js), 0 = ohne
traumSetzen(HEIM ? vergisst(INSEL) : null);
const VON = Q.get('von');
// zweiter Ankunftspunkt (&an=, Ausgang mit an): marker.ankunft[an] vor ankunft[VON] (Kletterstelle Klostermauer: an 'mauer')
const AN = Q.get('an');
const ankunftVon = (M) => (AN && M.ankunft?.[AN]) || (VON && M.ankunft?.[VON]) || null;
// Titel, Start und Blick kommen aus insel<N>.json (start.js liest sie nach laden())
export let TITEL = 'Belagerungslager', UNTER = 'Akt I · Elbfurt 1574 · Lager und Waldweg (Entwurf)';
export const BODEN_TON = 'erde';
export const START = new T.Vector3(47.5, 1, 124.5);   // y kommt aus laden()
// Stimmung je Insel (Grafik-Ziel 15.12.: eine Grundfarbe je Gebiet, farbiger Dunst in der Tiefe, kräftige Farben), Farben in regionen.js.
// farbe (Tag) und nachtFarbe ziehen Himmel, Nebel und Licht in ihre Richtung (Helligkeit bleibt); tag/nacht = Stärke,
// himmel/boden/licht = Anteil fürs Himmelslicht von oben/unten und die Sonne; sicht skaliert die Sichtweite im Dunst, wolken die Bedeckung.
// abend = Farbe des Dunstes in der Dämmerung (ohne: grau). schatten = Grundfarbe in Schatten und Mitten, saett = Sättigung (Nachbild).
// nachtHell: Inseln unter Bäumen und hohen Mauern bekommen nachts mehr Himmelslicht, damit Gegner und Wege zu sehen sind.
// Mit ?stimmung=aus wie vorher.
const S0 = { tag: 0.4, nacht: 0.32, sicht: 0.85, himmel: 0.4, boden: 0.2, licht: 0.2, schatten: 0.06, saett: 1.07 };
export const REGION = !HEIM && langerWinter() ? verschneit(INSEL) : regionVon(INSEL), SCHNEE = !!REGION.schnee;   // SCHNEE: Schritte klingen nach Schnee
const STIMMUNG_ = Q.get('stimmung') === 'aus' || !REGION.stimmung?.[INSEL] ? null : { ...S0, ...REGION.stimmung[INSEL], tal: REGION.tal };
export const STIMMUNG = HEIM && STIMMUNG_ ? blutmond(STIMMUNG_, { rot: REGION.sand ? 0.38 : 0.27, ...ZEICHEN[NACHT]?.luft }) : STIMMUNG_;   // rot: so viel Grün nimmt der Blutmond dem Licht, auf gelbem Sand mehr
export const NACHT_HELL = !HEIM && STIMMUNG?.nachtHell || 1;
export let START_BLICK = 0.95;                         // Insel 1: Kamera nach Nordwesten, Zelte, dahinter über dem Fluss der Klosterberg

let D = null, HQ = null, MASKE = null, STUFE = 'mittel';
const pfad = name => datei(INSEL, name);
const holen = (name, art) => fetch(pfad(name)).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r[art](); });

// ---------- Laden (vor gelaendeBauen) ----------
export async function laden() {
  clipDateienDazu('clips/leib_clips.glb');   // Leiber (Gruppen) und der sitzende Verwundete; nur hier geladen
  D = wagenDazu(truhenDazu(await holen('insel' + INSEL + '.json', 'json'), INSEL), INSEL);
  SANDTON.value.set(...(REGION.sand?.[INSEL] || [1, 1, 1]));
  schneeSetzen(REGION.schnee);
  leuteSetzen(D.marker, String(INSEL)); weltSetzen(D, String(INSEL)); if (HEIM) heimKarte(D, HEIM, INSEL, NACHT);   // wer hier steht und welche Fahnen hängen, hängt von der Geschichte ab
  if (D.marker.gruppen?.some(G => G.art === 'konstrukt' || G.plaetze.some(p => p.art === 'konstrukt'))) clipDateienDazu('clips/konstrukt_clips.glb');
  if (D.marker.gruppen?.some(G => G.art === 'krugwerfer' || G.plaetze.some(p => p.art === 'krugwerfer'))) clipDateienDazu('clips/pfleger_clips.glb');
  if (D.marker.gruppen?.some(G => G.art === 'siecher' || G.plaetze.some(p => p.art === 'siecher'))) clipDateienDazu('clips/siech_clips.glb');
  if (D.marker.gruppen?.some(G => G.plaetze.some(p => /^(laeufer|nachtgaenger)$/.test(p.art || G.art)))) clipDateienDazu('clips/laeufer_clips.glb');
  if (D.marker.npc || D.marker.menge) clipDateienDazu('clips/leute.glb');   // Haltungen und Gesten der Leute (Lager, Stadttor)
  if (D.marker.knien) clipDateienDazu('clips/knien.glb');   // einer sitzt am Ende auf den Fersen im Schnee (Insel 24)
  const [roh, maske] = await Promise.all([holen(D.hoehe.datei || 'hoehe.r16', 'arrayBuffer'), new T.TextureLoader().loadAsync(pfad(D.maske.datei || 'boden_maske.png'))]);
  const h = D.hoehe, u = new Uint16Array(roh);       // little-endian (alle üblichen Geräte)
  if (u.length !== h.nx * h.nz) throw new Error((h.datei || 'hoehe.r16') + ' hat ' + u.length + ' statt ' + h.nx * h.nz + ' Werte');
  HQ = new Float32Array(u.length);
  const k = (h.hmax - h.hmin) / 65535;
  for (let i = 0; i < u.length; i++) HQ[i] = h.hmin + u[i] * k;
  bodenSetzen(D, hoehe);
  maske.flipY = false; maske.colorSpace = T.NoColorSpace; maske.generateMipmaps = true;
  maske.wrapS = maske.wrapT = T.ClampToEdgeWrapping;
  MASKE = maske; INSEL_BILDER.add(maske);
  GLATT = D.maske.glatt ? await glattLesen(pfad(D.maske.glatt)).catch(() => null) : null;
  if (D.titel) { TITEL = D.titel; UNTER = D.unter || ''; }
  // Ankunft von der Nachbarinsel (&von=N), sonst der Start der Insel
  const an = ankunftVon(D.marker) || D.marker.start;
  START.fromArray(an.p);
  if (an.gier != null) START_BLICK = an.gier;
  // Alte Form (Insel 1 bis n0.87): ein Ausgang ausgang_furt { p, r, ziel: 'insel2_furt' }
  if (!D.marker.ausgaenge && D.marker.ausgang_furt) D.marker.ausgaenge = [{ ...D.marker.ausgang_furt, ziel: '2', text: 'Zur Furt' }];
  // Gibt es die Zielinsel schon? Sonst bleibt der Ausgang ein Hinweis
  // (bereit: false in den Daten spart die Nachfrage, solange die Insel noch nicht gebaut ist)
  await Promise.all((D.marker.ausgaenge || []).map(async a => {
    if (a.bereit === false) return;
    a.bereit = await fetch(datei(a.ziel, 'insel' + a.ziel + '.json'), { method: 'HEAD' }).then(r => r.ok).catch(() => false);
  }));
}

// Wasserspiegel der Elbe an (x, z), außerhalb der Wasserfläche null (Waten: Tiefe = Spiegel − Fuß, Rückmeldung Video 16.12.)
// Blankes Eis (dritte Region): Bild ohne Alpha, ein Bildpunkt je Meter, hell = glatt. Nur wer auf Höhe des Eises steht (y um 0), rutscht
let GLATT = null;
async function glattLesen(url) {
  const b = await new T.ImageLoader().loadAsync(url), c = document.createElement('canvas'); c.width = b.width; c.height = b.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, w = new Uint8Array(c.width * c.height);
  for (let i = 0; i < w.length; i++) w[i] = d[i * 4];
  return { w, nx: c.width, nz: c.height, x0: D.maske.x0, z0: D.maske.z0 };
}
export function glatt(x, y, z) {
  if (!GLATT || y > 0.35 || y < -0.4) return 0;
  const i = Math.round(x - GLATT.x0), j = Math.round(z - GLATT.z0);
  return i < 0 || j < 0 || i >= GLATT.nx || j >= GLATT.nz ? 0 : GLATT.w[j * GLATT.nx + i] / 255;
}
export function wasserSpiegel(x, z) {
  const w = D?.marker?.wasser; if (!w) return null;
  if (w.flaechen) { const f = w.flaechen.find(f => Math.hypot(x - f.x, z - f.z) < f.r); return f ? f.y : null; }   // Becken und Teiche statt des Flusses
  if (w.feld) return x > w.feld[0] && x < w.feld[1] && z > w.feld[2] && z < w.feld[3] ? w.y : null;   // offenes Meer (Region 3)
  return x > -560 && x < 540 && z > -46 && z < 74 ? w.y : null;   // Fläche wie das Wasser-Netz in gelaendeBauen (1100 × 120 um −10 | 14)
}

// Bodenhöhe (bilinear, gleich wie das Werkzeug)
export function hoehe(x, z) {
  if (!HQ) return 0;
  const h = D.hoehe, fx = (x - h.x0) / h.raster, fz = (z - h.z0) / h.raster;
  const i = Math.max(0, Math.min(h.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(h.nz - 2, Math.floor(fz)));
  const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fz - j)), n = h.nx;
  return HQ[j * n + i] * (1 - u) * (1 - v) + HQ[j * n + i + 1] * u * (1 - v) + HQ[(j + 1) * n + i] * (1 - u) * v + HQ[(j + 1) * n + i + 1] * u * v;
}

// ---------- Boden-Material: Masken mischen Laub, Gras, Schlamm und Kies; steil = Fels ----------
// Je Boden zwei Bilder (texturen/boden): <name>_f = Farbe mit Höhe im Alpha, <name>_n = Normale XY und Rauheit im Blau. Die Höhe
// entscheidet am Übergang, wer oben liegt (Laub sammelt sich in den Mulden, Steine schauen heraus) und wo Pfützen stehen.
// Jeder Bildpunkt holt nur die Böden, die dort liegen (meist einen oder zwei): die Abfragen stehen in Verzweigungen, darum gehen die
// Ableitungen für die Mipmaps ausdrücklich mit.
const BODEN = REGION.boden ? { ...REGION.boden, ...REGION.bodenJe?.[INSEL] } : { wald: REGION.waldboden?.[INSEL] || ['laub', 2.6], gras: ['gras', 2.4], schlamm: ['schlamm', 2.2], kies: ['kies', 2.4], fels: ['fels', 3.2] };
const BODEN_FARBE = { ...REGION.bodenTon, ...REGION.bodenTonJe?.[INSEL] };
// land: das Land jenseits der Insel (Kulisse); die Bodenanteile stehen dort je Ecke in der Eckfarbe statt im Bild der Maske
function bodenMaterial(stufe, land = false) {
  const { attribute, positionWorld, normalWorldGeometry, mix, smoothstep, vec2, vec3, vec4, float, texture, max, dot, If, Fn, dFdx, dFdy, transformNormalToView, property, positionView, log2, cameraPosition, normalize } = T.TSL;
  // „leicht“: Mip-Stufe einmal je Bildpunkt gerechnet statt Ableitungen je Abfrage (Software-Grafik, Insel 4: 530 → 405 ms je Bild), Relief nur in der Nähe
  const leicht = stufe === 'leicht', aniso = stufe === 'hoch' ? 8 : stufe === 'mittel' ? 4 : 1;
  MASKE.anisotropy = stufe === 'hoch' ? 4 : 1;
  const lade = (name, farbe) => {
    const t = dauerBild('boden/' + name, () => {
      const t = new T.TextureLoader().load(TEXTUREN + 'boden/' + name + (globalThis.HANDY?.an ? '_k.webp' : '.webp'));
      t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = aniso; t.flipY = false;
      if (farbe) t.colorSpace = T.SRGBColorSpace;
      return t;
    });
    if (t.anisotropy !== aniso) { t.anisotropy = aniso; if (t.image) t.needsUpdate = true; }   // andere Grafikstufe
    return t;
  };
  const M = D.maske, nxm = (D.hoehe.nx - 1) * (D.hoehe.raster / M.raster) + 1, nzm = (D.hoehe.nz - 1) * (D.hoehe.raster / M.raster) + 1;
  const m = new T.MeshStandardNodeMaterial({ metalness: 0 });
  const normale = property('vec3', 'bodenNormale'), rauheit = property('float', 'bodenRauheit'), spiegelung = property('vec3', 'bodenSpiegelung');

  m.colorNode = Fn(() => {
    const p = positionWorld.xz.toVar(), px = dFdx(p).toVar(), py = dFdy(p).toVar();
    // Maske: Texelmitte i liegt bei x0 + i·raster
    const mk = (land ? attribute('color', 'vec4') : texture(MASKE, vec2(p.x.sub(M.x0).div(M.raster).add(0.5).div(nxm), p.y.sub(M.z0).div(M.raster).add(0.5).div(nzm)))).toVar();
    const g1 = texture(rauschTextur(), p.div(178)).sub(0.5).mul(2).toVar(), g2 = texture(rauschTextur(), p.div(31).add(0.37)).sub(0.5).mul(2).toVar();   // 178 m und 31 m je Kachel
    const mip = leicht ? log2(px.length().mul(py.length()).sqrt().mul(globalThis.HANDY?.an ? HANDY.werte.boden : 1024).max(1e-4)).toVar() : null, weit = positionView.z.negate().toVar();
    const steil = smoothstep(0.14, 0.36, normalWorldGeometry.y.oneMinus().add(g2.a.mul(0.05)));
    // Anteile: spätere Böden liegen über den früheren, wie die Maske gemalt ist
    const ohneFels = steil.oneMinus(), ohneKies = mk.a.oneMinus().mul(ohneFels), ohneSchlamm = mk.r.oneMinus().mul(ohneKies);
    const anteil = { wald: mk.g.oneMinus().mul(ohneSchlamm), gras: mk.g.mul(ohneSchlamm), schlamm: mk.r.mul(ohneKies), kies: mk.a.mul(ohneFels), fels: steil };

    const summe = vec4(0).toVar(), quer = vec3(0).toVar(), gewicht = float(0).toVar(), schlammHoehe = float(1).toVar();
    for (const [art, [name, kachel]] of Object.entries(BODEN)) {
      const F = texture(lade(name + '_f', true)), N = texture(lade(name + '_n', false)), w = anteil[art].toVar();
      If(w.greaterThan(0.02), () => {
        // leicht verzogen, damit sich die Kachel nicht als Raster zeigt
        const u = p.add(g2.xy.mul(0.12)).div(kachel), dx = px.div(kachel), dy = py.div(kachel);
        const f = (leicht ? F.sample(u).level(mip.sub(Math.log2(kachel))) : F.sample(u).grad(dx, dy)).toVar(), n = vec3(0.5, 0.5, 0.75).toVar();
        if (leicht) If(weit.lessThan(26), () => { n.assign(N.sample(u).level(mip.sub(Math.log2(kachel))).xyz); }); else n.assign(N.sample(u).grad(dx, dy).xyz);
        const oben = w.mul(f.a.mul(f.a).mul(3).add(0.06)).toVar();
        const c = f.rgb.toVar();
        if (REGION.schnee) {
          // Eis ist klar: dieselben Risse noch einmal tiefer im Eis, mit dem Blick verschoben (unter „leicht“ nur die Oberfläche)
          if (art === 'gras' && !leicht) {
            const ein = normalize(positionWorld.sub(cameraPosition)), tief = ein.xz.div(ein.y.abs().max(0.22)).mul(0.16).toVar(), q = u.add(tief.div(kachel));
            const unten = F.sample(q.mul(0.71).add(0.23)).grad(dx.mul(1.6), dy.mul(1.6)).rgb;
            c.assign(c.add(unten.mul(vec3(0.30, 0.46, 0.52)).mul(f.r.oneMinus())));
          }
          // Schwarzes Eis (regionen.js eisTon): der Grund dunkel, Risse und Reif bleiben hell
          if (art === 'gras' && REGION.eisTon?.[INSEL]) c.assign(c.mul(mix(vec3(...REGION.eisTon[INSEL]), vec3(0.86, 0.94, 1), smoothstep(0.20, 0.62, f.g))));
          // Auf Felshängen bleibt der Schnee in den Tritten liegen
          if (art === 'fels') c.assign(mix(c, vec3(0.60, 0.65, 0.725), smoothstep(0.50, 0.72, normalWorldGeometry.y.add(f.a.sub(0.5).mul(0.35)).add(g2.g.mul(0.12)))));
        }
        else if (REGION.trocken) { if (art === 'schlamm') schlammHoehe.assign(f.a); }   // Farben wie im Bild, kein Moos
        else if (art === 'wald') {
          c.assign(mix(vec3(dot(c, vec3(0.33))), c, 0.72).mul(vec3(0.98, 0.86, 0.78)));   // welkes Laub: weniger Gelb
          const moos = smoothstep(0.02, 0.34, g1.r.negate()).mul(smoothstep(-0.25, 0.3, g2.b)).mul(0.75);
          c.assign(mix(c, vec3(0.062, 0.078, 0.028).mul(f.a.mul(1.1).add(0.35)), moos));
        }
        else if (art === 'gras') c.assign(c.mul(mix(vec3(1.35, 1.02, 0.9), vec3(0.72, 0.72, 0.66), smoothstep(-0.4, 0.4, g2.r.add(g1.g)))));   // Spätherbst: strohige und dunkle Flecken
        else if (art === 'kies') c.assign(c.mul(vec3(0.8, 0.79, 0.8)));
        else if (art === 'schlamm') { schlammHoehe.assign(f.a); c.assign(c.mul(vec3(0.9, 0.94, 1.0))); }
        if (BODEN_FARBE[art]) c.assign(c.mul(vec3(...BODEN_FARBE[art])));   // Schnee an der Elbe: bedeckter Himmel, zertretene Wege; im Lager nasse, zertretene Erde
        summe.addAssign(vec4(c, f.a).mul(oben)); quer.addAssign(n.mul(oben)); gewicht.addAssign(oben);
      });
    }
    summe.divAssign(gewicht); quer.divAssign(gewicht);
    // Nässe: Pfützen in den Mulden des Schlamms, feuchter Rand; am Fluss sind Kies und Schlamm nass
    const stand = smoothstep(0.05, 0.5, g2.g.add(g1.b.mul(0.6))).mul(0.62).add(0.1).mul(anteil.schlamm).mul(REGION.trocken ? 0 : 1).toVar();
    // Um Lager- und Kochfeuer ist die Erde trocken: dort stand die Flamme als gelber Fleck in der Pfütze
    for (const f of D.marker.feuer) if (f.art === 'lagerfeuer' || f.art === 'kochfeuer') stand.subAssign(smoothstep(f.art === 'lagerfeuer' ? 12 : 7, f.art === 'lagerfeuer' ? 7 : 3.5, positionWorld.xz.sub(vec2(f.p[0], f.p[2])).length()));
    const pfuetze = smoothstep(0.03, -0.07, schlammHoehe.sub(stand)).mul(smoothstep(0.55, 0.9, anteil.schlamm)).mul(smoothstep(0.978, 0.993, normalWorldGeometry.y)).toVar();   // Wasser steht nur auf ebenem Grund
    const amWasser = smoothstep(D.marker.wasser.y + 1.0, D.marker.wasser.y + 0.1, positionWorld.y);
    const feucht = max(max(pfuetze, smoothstep(0.22, 0.0, schlammHoehe.sub(stand)).mul(anteil.schlamm)), amWasser.mul(anteil.kies.add(anteil.schlamm))).toVar();
    const nq = quer.xy.mul(2).sub(1).mul(pfuetze.oneMinus()).mul(1.25);
    normale.assign(vec3(nq.x, 1, nq.y.negate()));
    // fern rauer und flacher: die feine Zeichnung mittelt sich weg, ohne das glitzerte der nasse Schlamm
    const fern = leicht ? smoothstep(6, 26, weit) : smoothstep(6, 45, weit);
    normale.xz.mulAssign(fern.mul(leicht ? 1 : 0.6).oneMinus());
    // Pfützen: für Sonne und Feuer rau (glatt gerechnet standen sie als kalkweiße Flecken im Schlamm), dafür spiegelt sich der Himmel darin
    rauheit.assign(mix(mix(quer.z.mul(0.4).add(0.6), 0.6, feucht.mul(0.7)).add(fern.mul(0.2)), 0.95, pfuetze));
    const blick = normalize(positionWorld.sub(cameraPosition)).toVar(), flach = blick.y.abs().oneMinus().toVar();
    if (REGION.schnee) {
      // Blankes Eis: glatt, wo keine Risse und kein Reif sind; der Himmel mit dem Nordlicht steht darin
      const eis = smoothstep(0.35, 0.8, anteil.gras).toVar(), blank = smoothstep(0.42, 0.12, quer.z).mul(eis).toVar();
      // Morgensonne flach über dem Eis (Insel 26): spiegelglatt stand sie als weißer Fleck vor den Leuten im Rat, rauer liegt sie als Bahn darauf
      rauheit.assign(mix(rauheit, max(quer.z.add(fern.mul(0.12)).clamp(0.12, 0.95), LUFT.morgen.mul(0.6)), eis));
      normale.xz.mulAssign(eis.mul(0.7).oneMinus());
      const r = normalize(vec3(blick.x.add(normale.x.mul(0.10)), blick.y.abs().add(0.01), blick.z.add(normale.z.mul(0.10)))).toVar(), f5 = flach.mul(flach).mul(flach).mul(flach).mul(0.62).add(0.05);
      spiegelung.assign(vec3(0));
      If(blank.greaterThan(0.01), () => { spiegelung.assign(himmelGrund(r).add(nordlicht(r, leicht ? 1 : 2)).mul(f5).mul(blank)); });
    } else spiegelung.assign(himmelGrund(vec3(blick.x, blick.y.abs(), blick.z)).mul(flach.mul(flach).mul(flach).mul(flach).mul(0.6).add(0.09)).mul(pfuetze));
    const gross = g1.r.mul(0.16).add(g2.a.mul(0.12)).add(1);
    if (REGION.schnee) return summe.rgb.mul(gross.mul(0.5).add(0.5)).mul(mix(float(1), float(0.55), amWasser.mul(anteil.kies)));   // nass ist nur der Kies am offenen Wasser
    return (REGION.trocken ? summe.rgb.mul(mix(vec3(1), SANDTON, 0.8)) : summe.rgb).mul(gross).mul(mix(float(1.2), float(0.7), feucht)).mul(mix(float(1), float(0.3), pfuetze));
  })();
  m.roughnessNode = rauheit;
  m.emissiveNode = spiegelung;
  // Textur liegt in x/z: Kartennormale auf die Geländeneigung setzen
  m.normalNode = transformNormalToView(vec3(normale.x, 0, normale.z).mul(0.9).add(normalWorldGeometry).normalize());
  return m;
}

// Wasser der Elbe: spiegelt den Himmel (Himmelslicht, himmel.js), kleine Wellen ziehen stromab. Am Ufer wird es seicht und schlammig,
// an der Wasserkante liegt ein Schaumsaum. Die Tiefe kommt aus der Höhenkarte der Insel.
function wasserMaterial() {
  const { positionWorld, cameraPosition, mix, color, vec2, vec3, float, texture, smoothstep, length, transformNormalToView } = T.TSL;
  const h = D.hoehe, spiegel = D.marker.wasser.y, SPANNE = 4;      // Textur: 0 = 3 m unter dem Spiegel, 1 = 1 m darüber
  const roh = new Uint8Array(h.nx * h.nz);
  for (let i = 0; i < roh.length; i++) roh[i] = Math.max(0, Math.min(255, Math.round((HQ[i] - spiegel + 3) / SPANNE * 255)));
  const grundT = new T.DataTexture(roh, h.nx, h.nz, T.RedFormat);
  grundT.magFilter = grundT.minFilter = T.LinearFilter; grundT.unpackAlignment = 1; grundT.needsUpdate = true; INSEL_BILDER.add(grundT);

  const m = new T.MeshStandardNodeMaterial({ metalness: 0 });
  const p = positionWorld.xz, zeit = LUFT.zeit;
  const uvG = vec2(p.x.sub(h.x0).div(h.raster).add(0.5).div(h.nx), p.y.sub(h.z0).div(h.raster).add(0.5).div(h.nz));
  // jenseits der Höhenkarte ist überall tiefer Fluss
  const innen = smoothstep(0.5, 0.49, uvG.x.sub(0.5).abs()).mul(smoothstep(0.5, 0.49, uvG.y.sub(0.5).abs()));
  const tiefe = mix(float(3), float(3).sub(texture(grundT, uvG).r.mul(SPANNE)), innen);
  const W = wellenTextur();
  const w1 = texture(W, p.mul(0.115).add(vec2(zeit.mul(0.021), zeit.mul(0.006)))).xy, w2 = texture(W, vec2(p.y, p.x).mul(0.041).add(vec2(zeit.mul(-0.004), zeit.mul(0.011)))).xy;
  const welle = w1.add(w2).sub(1);
  const fern = length(positionWorld.sub(cameraPosition)).mul(0.02).add(1);
  m.normalNode = transformNormalToView(vec3(welle.x, fern.mul(4.2), welle.y).normalize());
  const seicht = smoothstep(0.9, 0.0, tiefe);
  // Schaumsaum: zerfranst, atmet mit den Wellen
  const saum = smoothstep(0.13, 0.02, tiefe.add(welle.x.mul(0.16)).add(zeit.mul(0.7).add(p.x.mul(0.3)).sin().mul(0.02))).mul(smoothstep(0.42, 0.6, texture(W, p.mul(0.31)).z)).mul(innen);
  const ton = REGION.schnee ? ['#06141b', '#12303a', '#a9bcc6'] : ['#0b1718', '#2c2a1f', '#8f8f86'];   // Tiefe, seicht, Saum (am Fjord Eisschlamm)
  m.colorNode = mix(mix(color(ton[0]), color(ton[1]), seicht), color(ton[2]), saum.mul(0.7));
  m.roughnessNode = mix(float(0.09), float(0.8), saum).add(fern.sub(1).mul(0.05).min(0.12));
  return m;
}
// Kleine Wellen als Normalen (rg) und ihre Höhe (b), einmal aus dem Bodenrauschen gerechnet
const wellenTextur = () => dauerBild('wellen', () => {
  const R0 = rauschTextur().image, n = R0.width, q = R0.data, aus = new Uint8Array(n * n * 4);
  const H = (i, j) => { const k = (((j + n) % n) * n + ((i + n) % n)) * 4; return q[k + 3] * 0.55 + q[k + 2] * 0.45; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (j * n + i) * 4, wert = x => Math.max(0, Math.min(255, Math.round(127.5 + x * 14)));
    aus[k] = wert(H(i - 1, j) - H(i + 1, j)); aus[k + 1] = wert(H(i, j - 1) - H(i, j + 1)); aus[k + 2] = H(i, j); aus[k + 3] = 255;
  }
  const t = new T.DataTexture(aus, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
});

// ---------- Gelände-Kacheln (höchstens 256 × 256 Felder) aus der Höhenkarte, Normalen aus der Höhe ----------
// hoehe.luecken [Zeile, erste Spalte, letzte Spalte, …]: Diese Felder werden nicht gezeichnet, dort steht die gebaute Felswand davor. Die Kollision behält sie
// hoehe.saum [Zeile, erste Spalte, letzte Spalte, …]: Felder, in die man vom Boden aus noch hineinsieht, weil die Wand knapp daneben endet. Dort läuft der Boden eben weiter (ohne Kollision), sonst sähe man den hellen Himmel
function kachel(i0, i1, j0, j1) {
  const h = D.hoehe, n = h.nx, w = i1 - i0 + 1, d = j1 - j0 + 1;
  const saum = []; for (let q = 0, S = h.saum || []; q < S.length; q += 3) if (S[q] >= j0 && S[q] < j1) for (let i = Math.max(i0, S[q + 1]); i <= Math.min(i1 - 1, S[q + 2]); i++) saum.push([i, S[q]]);
  const n4 = w * d + saum.length * 4, pos = new Float32Array(n4 * 3), nor = new Float32Array(n4 * 3), idx = new Uint32Array(((w - 1) * (d - 1) + saum.length) * 6);
  const H = (i, j) => HQ[Math.max(0, Math.min(h.nz - 1, j)) * n + Math.max(0, Math.min(n - 1, i))];
  // Klippen (h.luecken): ohne = Felder, die nicht gezeichnet werden, kante = Ecken an solchen Feldern
  const ohne = new Set(), kante = new Set(), L = h.luecken || [];
  for (let q = 0; q < L.length; q += 3) for (let i = L[q + 1]; i <= L[q + 2]; i++) { const f = L[q] * n + i; ohne.add(f); for (const e of [f, f + 1, f + n, f + n + 1]) kante.add(e); }
  let k = 0;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++, k++) {
    pos[k * 3] = h.x0 + i * h.raster; pos[k * 3 + 1] = H(i, j); pos[k * 3 + 2] = h.z0 + j * h.raster;
    let nx = H(i - 1, j) - H(i + 1, j), nz = H(i, j - 1) - H(i, j + 1); const ny = 2 * h.raster;
    if (h.luecken) {   // an der Abbruchkante zählt die flache Seite (Schnee bis an den Rand), am freien Hang die steile, sonst liefen Schneestreifen senkrecht über den Fels
      const flach = kante.has(j * n + i), m = H(i, j), seite = (a, b) => 2 * (Math.abs(a) > Math.abs(b) !== flach ? a : b), w = H(i - 1, j) - m, o = m - H(i + 1, j), v = H(i, j - 1) - m, s = m - H(i, j + 1);
      if (Math.max(Math.abs(w), Math.abs(o)) > 3) nx = seite(w, o); if (Math.max(Math.abs(v), Math.abs(s)) > 3) nz = seite(v, s);
    }
    const l = Math.hypot(nx, ny, nz);
    nor[k * 3] = nx / l; nor[k * 3 + 1] = ny / l; nor[k * 3 + 2] = nz / l;
  }
  k = 0;
  for (let j = 0; j < d - 1; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, b = a + 1, c = a + w, e = c + 1; if (ohne.has((j + j0) * n + i + i0)) continue;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = e;
  }
  // Höhe einer Ecke: am gezeichneten Boden dessen Höhe, im Fels die tiefste ringsum. Sie hängt nur an der Ecke, so schließen Nachbarn ohne Stufe an
  const unten = (i, j) => {
    for (const [a, b] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (!ohne.has((j + b) * n + i + a)) { const e = [H(i + a, j + b), H(i + a + 1, j + b), H(i + a, j + b + 1), H(i + a + 1, j + b + 1)]; if (Math.max(...e) - Math.min(...e) < 1.5) return H(i, j); }
    let m = 1e9; for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) m = Math.min(m, H(i + a, j + b)); return m;
  };
  saum.forEach(([i, j], q) => {
    const a = w * d + q * 4; for (let e = 0; e < 4; e++) { const o = (a + e) * 3, x = i + (e & 1), z = j + (e >> 1); pos[o] = h.x0 + x * h.raster; pos[o + 1] = unten(x, z); pos[o + 2] = h.z0 + z * h.raster; nor[o + 1] = 1; }
    idx[k++] = a; idx[k++] = a + 2; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = a + 2; idx[k++] = a + 3;
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setIndex(new T.BufferAttribute(k < idx.length ? idx.slice(0, k) : idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// Kollision des Bodens: festes Dreiecksnetz im selben 1-m-Raster wie die Grafik (innere Kanten ausgeglichen, sonst hakt
// die Kapsel). Ein Rapier-Höhenfeld wäre billiger, ließ die Kapsel in der Probe aber an manchen Stellen durchfallen.
function bodenKollision(welt) {
  const h = D.hoehe, n = h.nx, pos = new Float32Array(h.nx * h.nz * 3), idx = new Uint32Array((h.nx - 1) * (h.nz - 1) * 6);
  for (let j = 0, k = 0; j < h.nz; j++) for (let i = 0; i < n; i++, k++) { pos[k * 3] = h.x0 + i * h.raster; pos[k * 3 + 1] = HQ[k]; pos[k * 3 + 2] = h.z0 + j * h.raster; }
  for (let j = 0, k = 0; j < h.nz - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, e = c + 1;
    idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = e;
  }
  const f = R.TriMeshFlags ? R.TriMeshFlags.FIX_INTERNAL_EDGES : undefined;
  const desc = f != null ? R.ColliderDesc.trimesh(pos, idx, f) : R.ColliderDesc.trimesh(pos, idx);
  return welt.createCollider(desc.setFriction(0.8));
}

// ---------- Bausatz-Teile: eine oder mehrere GLB (D.bausatz, Insel 1 lager_neu.glb) mit einem Knoten je Art, alle Plätze als InstancedMesh; fehlt ein Knoten: schlichte Form ----------
const ERSATZ_FARBE = { zelt: '#6b6253', holz: '#3b2d22', eisen: '#2b2b2a', erde: '#3a3026', stroh: '#7a6a45', tuch: '#5e1a1f' };
function ersatzForm(art, formen) {
  const f = formen[0];
  if (art === 'zelt_glocke') { const g = new T.ConeGeometry(2.45, 3.6, 18, 1); g.translate(0, 1.8, 0); return [g, ERSATZ_FARBE.zelt]; }
  if (art.startsWith('zelt')) { const h = f.halb || [1.65, 1.2, 2.1]; const g = new T.CylinderGeometry(0.01, h[0] * 1.15, h[2] * 2, 3, 1); g.rotateX(Math.PI / 2); g.rotateZ(Math.PI); g.scale(1, 1.6, 1); g.translate(0, h[1] * 0.95, 0); return [g, ERSATZ_FARBE.zelt]; }
  const farbe = art === 'fahne' ? ERSATZ_FARBE.tuch : art === 'strohballen' ? ERSATZ_FARBE.stroh : ['feldschlange', 'kugeln', 'laterne'].includes(art) ? ERSATZ_FARBE.eisen : art === 'schanzkorb' ? '#4a3a26' : ERSATZ_FARBE.holz;
  if (f.art === 'zyl') { const g = new T.CylinderGeometry(f.r, f.r, f.h, 12); g.translate(0, f.h / 2, 0); return [g, farbe]; }
  const g = new T.BoxGeometry(f.halb[0] * 2, f.halb[1] * 2, f.halb[2] * 2); g.translate(...f.mitte); return [g, farbe];
}

// Fugen unter dem Pflaster (Brücke, Straßen): nicht schwarz, sondern dunkle Erde mit Kies. Video 16.12.: fehlende Platten lagen als
// schwarze Kacheln im Raster und sahen wie Bildfehler aus; jetzt liest sich ein Loch als Platte, die fehlt
let FUGE = null;
const fugeMat = alt => (FUGE ||= Object.assign(alt.clone(), { name: 'fuge_erde' }, { color: new T.Color('#2e281f'), roughness: 1, metalness: 0 }));
// Was um die Flamme herum lebt, je Art der Feuerstelle: Schein (nur wo kein Punktlicht steht), Glut auf Asche und Scheiten, Funken und Rauch je s
const FEUERSTELLE = {
  lagerfeuer: { glut: 0.85, hoehe: 0.75, funken: 9, rauch: 2.6, schein: { st: 9, weite: 13, hoch: 1.0 } },
  kochfeuer: { glut: 0.5, hoehe: 0.4, funken: 3.5, rauch: 1.2, schein: { st: 4.2, weite: 6.5, hoch: 0.5 } },
  kohlenbecken: { funken: 2.5, rauch: 0.8, schein: { st: 3.6, weite: 5, hoch: 0.45 } },
  fackel: { funken: 1.5, rauch: 0.8, schein: { st: 3.0, weite: 6, hoch: 0.25 } },
  glut: { glut: 0.6, hoehe: 0.3, funken: 1.2, rauch: 0.9, schein: { st: 2.4, weite: 4.5, hoch: 0.3 } },
  leuchtfeuer: {},
};
// Verkohltes Holz (Material „kohle“ der Bausätze): die Textur ist zur Hälfte hellgrau, zur Hälfte schwarz in groben Flecken und las sich
// im Video 16.12. als Tarnmuster auf Balken und Blöcken. Jetzt fast gleichmäßig schwarzbraun, nur die hellsten Stellen als Asche
const KOHLE = new WeakSet();
function kohleMat(m) {
  if (!m || m.name !== 'kohle' || !m.map || KOHLE.has(m)) return m;
  const { texture, mix, color, smoothstep, dot, vec3 } = T.TSL;
  const l = dot(texture(m.map).rgb, vec3(0.2126, 0.7152, 0.0722));
  m.colorNode = mix(color('#171412').mul(smoothstep(0.003, 0.02, l).mul(0.4).add(0.8)), color('#4b4743'), smoothstep(0.032, 0.07, l));
  KOHLE.add(m);
  return m;
}
function netzeAus(knoten) {
  const out = [];
  knoten.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(knoten.matrixWorld).invert();
  knoten.traverse(o => {
    if (!o.isMesh || !o.visible || /^koll|^marker/i.test(o.name) || (o.material.name === 'ritual' && (/^linie/.test(o.name) || /^(k_ritual|ritualkreis)/.test(o.parent?.name || o.name) || /^k_ritual/.test(o.name)))) return;   // Ritualkreis: das Zeichen brennt über effekte.zeichen (start.js)
    const mat = Array.isArray(o.material) ? o.material : /^pflaster_fuge/.test(o.name) ? fugeMat(o.material) : /^(v_)?(glut|schmiede|gussofen|feuerschale|feuerstelle_w)/.test(o.name) && o.material.name === 'glut' ? glutMat(o.material) : o.material.name === 'horn' ? hornMat(o.material) : kohleMat(o.material);
    out.push({ geo: o.geometry, mat, m: inv.clone().multiply(o.matrixWorld), name: o.name });
  });
  return out;
}

const _m = new T.Matrix4(), _m2 = new T.Matrix4(), _q = new T.Quaternion(), _s = new T.Vector3(), _p = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
// Je Art zwei Detailstufen (Knoten <art> und <art>_LOD1); welche Instanz in welche Stufe kommt, entscheidet lagerLod() nach Abstand
const LAGER = [];
let BEUTE = null, SPRENG = null, ZUG = null;
const DRAUSSEN = [];   // Gelände, Fluss, Kulisse: aus, solange der Held in einem Innenraum ohne Blick nach draußen ist (marker.blind)
function instanzen(netze, anzahl, gruppe, schatten) {
  return netze.map(n => {
    const im = new T.InstancedMesh(n.geo, n.mat, anzahl);
    im.castShadow = schatten; im.receiveShadow = true;
    im.userData.m = n.m; im.frustumCulled = false; im.count = 0;
    for (const m of [].concat(n.mat)) durchsicht(m);   // vor Kamera und Held: um den Helden aufrastern (durchsicht.js)
    gruppe.add(im);
    return im;
  });
}
async function teileBauen(gruppe, welt, loader, schatten) {
  const arten = [...new Set(D.teile.map(t => t.art))];
  const fehlen = [];
  // D.bausatz: eine Datei oder eine Liste (Insel 6: hof_neu.glb + kreuzgang_neu.glb); ein Knoten wird in der ersten Datei gesucht, die ihn hat
  const dateien = [].concat(D.bausatz || 'lager_neu.glb');
  const lager = (await Promise.all(dateien.map(d => loader.loadAsync(pfad(d)).then(g => werkstoffe(g.scene, d.split('/').pop(), { stufe: STUFE }), e => { console.warn('Elbfurt: ' + d + ' fehlt', e); return null; })))).filter(Boolean);
  // Erst die oberste Ebene der Dateien, dann Blenders Doppelnamen (balken.004 heißt im Loader balken004), erst zuletzt tiefer liegende
  // Knoten. Vorher fand „balken“ in der Vorstadt die 15 Balken im Innern von v_ruine_a (Stürze hingen ohne Mauern in der Luft, Video
  // 16.12. „schwebende Blöcke“) und in der Apsis die Balken der Schuttwand, 17 m neben dem Platz
  const knoten = n => {
    const bunt = /^banner_(stadt|rom|weisheit|collegium)(.*)$/.exec(n); if (bunt) { const k = knoten('banner_rot' + bunt[2]); return k && tuchFaerben(k, bunt[1]); }
    for (const s of lager) for (const k of s.children) if (k.name === n) return k;
    const doppel = new RegExp('^' + n + '[._]?\\d{3}$');
    for (const s of lager) for (const k of s.children) if (doppel.test(k.name)) return k;
    for (const s of lager) { const k = s.getObjectByName(n); if (k) return k; }
    return null;
  };
  // Auf „leicht“ werfen alle festen Teile zusammen einen Schatten (schattenwurf.js) statt jedes für sich
  const sammel = schatten ? null : new Schattenwurf();
  ZUG = schatten || new URLSearchParams(location.search).has('ohnezug') ? null : new Sammelzug(gruppe);   // ?ohnezug: zum Vergleichen
  BEUTE?.modelle(knoten, schatten);
  if (sammel) for (const b of BEUTE?.liste || []) if (b.k) sammel.objekt(b.k);
  // Dieses Modul gibt es je Insel einmal, und der Browser behält alle: was an der Szene hängt, beim Verlassen loslassen
  DURCHGANG.beimAbbau(() => { ZUG = BEUTE = SPRENG = null; LAGER.length = DRAUSSEN.length = 0; });
  SPRENG?.modelle(knoten, true);   // die Mauer der Bresche fällt, ihr Schatten mit ihr
  for (const art of arten) {
    const liste = D.teile.filter(t => t.art === art);
    const k0 = knoten(art), k1 = knoten(art + '_LOD1');
    let n0, n1 = null;
    if (k0) { n0 = netzeAus(k0); if (k1) n1 = netzeAus(k1); }
    else { fehlen.push(art); const [g, farbe] = ersatzForm(art, D.formen[art]?.length ? D.formen[art] : [{ art: 'box', mitte: [0, 0.4, 0], halb: [0.4, 0.4, 0.4] }]); n0 = [{ geo: g, mat: new T.MeshStandardMaterial({ color: farbe, roughness: 0.9 }), m: new T.Matrix4() }]; }
    // <art>_SCHATTEN: einfache Form in einem Netz, die nur Schatten wirft (Ebene SCHATTEN_EBENE, die Kamera zeichnet sie nicht mit)
    const ks = knoten(art + '_SCHATTEN'), form = ks ? netzeAus(ks) : null, ns = schatten ? form : null;
    // „leicht“: Teile mit demselben Werkstoff zusammen in einem Netz (sammelzug.js)
    const zug = ZUG && Sammelzug.passt(n0) && (!n1 || Sammelzug.passt(n1));
    const stufen = [zug ? ZUG.dazu(n0, liste) : instanzen(n0, liste.length, gruppe, schatten && !ns)];
    stufen.push(!n1 ? stufen[0] : zug ? ZUG.dazu(n1, liste) : instanzen(n1, liste.length, gruppe, false));
    const wurf = ns ? instanzen(ns, liste.length, gruppe, true) : null;
    sammel?.dazu(liste, { wurf: form, voll: n0, grob: n1 });
    if (wurf) for (const im of wurf) { im.layers.set(SCHATTEN_EBENE); im.receiveShadow = false; }
    // Hülle des Teils für die Sichtprüfung (Mitte über dem Platz, Halbmesser), aus der vollen Stufe
    let r = 1, hy = 0.5;
    for (const n of n0) { if (!n.geo.boundingSphere) n.geo.computeBoundingSphere(); const c = n.geo.boundingSphere.center.clone().applyMatrix4(n.m); r = Math.max(r, Math.hypot(c.x, c.z) + n.geo.boundingSphere.radius * n.m.getMaxScaleOnAxis()); hy = Math.max(hy, c.y); }
    LAGER.push({ liste, stufen, wurf, r, hy, wirft: !!schatten, zug, stand: zug ? new Int8Array(liste.length).fill(-1) : null });
  }
  sammel?.bauen(gruppe);
  ZUG?.bauen();
  lagerLod(new T.Vector3(), true);
  if (fehlen.length) console.info('Elbfurt: noch ohne Modell (schlichte Form):', fehlen.join(', '));
}
// Sichtform der festen Teile für die Kamera-Wände (kamerawand.js): Detailstufe 1, nur Arten mit Collider und ab 1 m Halbmesser.
// marker.kamerafels: Anfang der Namen, die auch ohne Collider zählen (Insel 25: Wände und Decke der Höhle).
// Für sie gilt die volle Form: in engen Gängen steht die einfache bis zu einem halben Meter neben der sichtbaren Wand
// Wäsche, Gitter, Zäune und Holzgerüste halten die Kamera nicht auf (vom Gerüst zählen weiter die Bohlen als Kasten): durchsicht.js rastert sie auf, sonst sprang sie beim Kampf auf dem Dach (Insel 14) nach vorn
const DUENN = new Set(['g_innen', 'g_aussen', 'geruest', 'wachsgeruest', 'waescheleine', 'flechtzaun', 'grabgitter', 'zaun', 'zaun_kurz', 'v_zaun']);
// Im Kreuzgang zählt nur das Gewölbe (Dreiecke ab dieser Höhe): Säulchen, Sockel und der umgestürzte Balken ließen die Kamera beim Laufen rucken, Pfeiler und Mauern stehen als Kasten in der Hauptwelt
const OBEN = { kreuzgang_joch: 2.4, kreuzgang_joch_b: 2.4 };
// Volle Form: Dem Feldherrnzelt fehlen in der einfachen Stufe die offenen Eingangsbahnen, im Gespräch hing eine davon vor seinem Gesicht
const VOLL = new Set(['zelt_feldherr']);
export function kameraTeile() {
  const fels = L => D.marker.kamerafels && L.liste[0].art.startsWith(D.marker.kamerafels), netze = (L, i) => L.zug ? L.stufen[i].netze : L.stufen[i];
  return LAGER.filter(L => L.liste.length && (D.formen[L.liste[0].art]?.length || fels(L)) && L.r >= 1 && !DUENN.has(L.liste[0].art))
    .map(L => ({ liste: L.liste, r: L.r, netze: netze(L, fels(L) || VOLL.has(L.liste[0].art) ? 0 : 1).map(im => ({ geo: im.geometry, m: im.userData.m })), ab: OBEN[L.liste[0].art] }));
}
let lodNah = 45, lodMal = 0;
const lodLetzt = new T.Vector3(1e9, 0, 0);
// Sichtfeld (sicht.js): außer Sicht bleibt weg, was keinen Schatten ins Bild werfen kann (Stufe 1 ohne Schatten; ohne Stufe 1 alles
// weiter als LAGER_SCHATTEN vom Helden, der Sonnenschatten reicht 32 m um ihn). Auf „leicht“ wirft kein Teil selbst (schattenwurf.js)
const LAGER_SCHATTEN = 42;
let lodStand = -1;
function lagerLod(kp, sofort = false) {
  if (!LAGER.length) return;
  if (!sofort && (lodMal += 1) % 15 && lodLetzt.distanceToSquared(kp) < 25 && lodStand === SICHT.stand) return;
  lodLetzt.copy(kp); lodStand = SICHT.stand;
  const N2 = lodNah * lodNah, S2 = LAGER_SCHATTEN * LAGER_SCHATTEN;
  for (const { liste, stufen, wurf, r, hy, wirft, zug, stand } of LAGER) {
    if (zug) {
      const eine = stufen[0] === stufen[1];
      liste.forEach((t, i) => {
        const k = !SICHT.sieht(t.x, t.y + hy * t.gr, t.z, r * t.gr) || !SICHT.drin(t.x, t.y, t.z, r * t.gr) ? -1 : eine || (t.x - kp.x) ** 2 + (t.z - kp.z) ** 2 < N2 ? 0 : 1;
        if (k === stand[i]) return;
        if (stand[i] >= 0) stufen[stand[i]].zeigen(i, false);
        if (k >= 0) stufen[k].zeigen(i, true);
        stand[i] = k;
      });
      continue;
    }
    const gleich = stufen[0] === stufen[1], n = [0, 0], H2 = (lodNah * 0.6 + r) ** 2;   // Häuser: volle Stufe ab dem eigenen Rand gerechnet
    let nw = 0;
    for (const t of liste) {
      if (!SICHT.drin(t.x, t.y, t.z, r * t.gr)) continue;
      const d2 = (t.x - kp.x) ** 2 + (t.z - kp.z) ** 2;
      const k = gleich ? 0 : (d2 < (wurf ? H2 : N2) ? 0 : 1);
      if (wurf && Math.sqrt(d2) < LAGER_SCHATTEN + r * t.gr) {
        _m.compose(_p.set(t.x, t.y, t.z), _q.setFromAxisAngle(Y, t.dreh), _s.setScalar(t.gr));
        for (const im of wurf) im.setMatrixAt(nw, _m2.multiplyMatrices(_m, im.userData.m));
        nw++;
      }
      if ((k === 1 || wurf || !wirft || d2 > S2) && !SICHT.sieht(t.x, t.y + hy * t.gr, t.z, r * t.gr)) continue;
      _m.compose(_p.set(t.x, t.y, t.z), _q.setFromAxisAngle(Y, t.dreh), _s.setScalar(t.gr));
      for (const im of stufen[k]) im.setMatrixAt(n[k], _m2.multiplyMatrices(_m, im.userData.m));
      n[k]++;
    }
    stufen.forEach((ims, k) => { if (gleich && k) return; for (const im of ims) { im.count = n[k]; im.instanceMatrix.needsUpdate = true; } });
    if (wurf) for (const im of wurf) { im.count = nw; im.visible = nw > 0; im.instanceMatrix.needsUpdate = true; }
  }
  ZUG?.leereAus(!SICHT.bereit);
}

// Formen: box { mitte, halb } (dreht mit dem Teil um y; kipp/neig: zusätzlich um die eigene x- bzw. z-Achse, für Treppen-Rampen;
// gier: zusätzlich um die Hochachse, Insel 7: Wandstücke der Apsis),
// zyl { mitte, r, h } (steht immer senkrecht), kegel { mitte = Mitte der Grundfläche, r, h } (Spitze oben),
// huelle { punkte } (konvexe Hülle in Teil-Koordinaten, dreht mit dem Teil; Zeltdächer).
// rutschig: darauf steht man nicht, man rutscht ab, auch wenn die Fläche flach genug wäre (Zelte; Video 16.12.: Held stand auf
// den Zeltspitzen, die alte Säule hatte oben einen flachen Deckel)
const _e = new T.Euler(), _qk = new T.Quaternion();
function teileKollision(welt) {
  for (const t of D.teile) teilKollision(welt, t);
}
function teilKollision(welt, t) {
  const out = [];
  for (const f of D.formen[t.art] || []) {
    const gr = t.gr;
    _q.setFromAxisAngle(Y, t.dreh);
    const v = new T.Vector3(...(f.mitte || [0, 0, 0])).multiplyScalar(gr).applyQuaternion(_q);
    let c;
    if (f.art === 'zyl') c = festeSaeule(welt, { x: t.x + v.x, y: t.y + v.y + f.h * gr / 2, z: t.z + v.z }, f.h * gr / 2, f.r * gr);
    else if (f.art === 'kegel') c = welt.createCollider(R.ColliderDesc.cone(f.h * gr / 2, f.r * gr).setTranslation(t.x + v.x, t.y + v.y + f.h * gr / 2, t.z + v.z).setFriction(0.8));
    else if (f.art === 'huelle') {
      const pk = new Float32Array(f.punkte.flat().map(w => w * gr));
      const d = R.ColliderDesc.convexHull(pk);
      c = d ? welt.createCollider(d.setTranslation(t.x + v.x, t.y + v.y, t.z + v.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }).setFriction(0.8)) : null;
    } else {
      if (f.kipp || f.neig || f.gier) _q.multiply(_qk.setFromEuler(_e.set(f.kipp || 0, f.gier || 0, f.neig || 0)));
      c = festerQuader(welt, { x: t.x + v.x, y: t.y + v.y, z: t.z + v.z }, { x: f.halb[0] * gr, y: f.halb[1] * gr, z: f.halb[2] * gr }, _q);
    }
    if (!c) continue;
    if (f.rutschig) (welt.rutschig ||= new Set()).add(c.handle);   // Kapsel.untergrund meldet es, steuerung lässt abrutschen
    out.push(c);
  }
  return out;   // Sprengstellen nehmen ihre Collider wieder weg
}

// Unsichtbare Wände entlang der Grenze (dazu Fluss, Waldhang, Palisade und Schlagbäume als sichtbare Gründe), in Stücken bis 8 m, die
// jede für sich der Höhe des Bodens folgen (eine Wand je Kante steckte am Westhang von Insel 1 ganz im Boden)
function grenzWaende(welt) {
  const g = D.marker.grenze;
  for (let k = 0; k < g.length; k++) {
    const [ax, az] = g[k], [bx, bz] = g[(k + 1) % g.length], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 8)), dx = (bx - ax) / n, dz = (bz - az) / n, lang = Math.hypot(dx, dz);
    _q.setFromAxisAngle(Y, Math.atan2(-dz, dx));
    for (let i = 0; i < n; i++) {
      const x = ax + dx * i, z = az + dz * i, h = [0, 0.25, 0.5, 0.75, 1].map(u => hoehe(x + dx * u, z + dz * u)), unten = Math.min(...h) - 2, oben = Math.max(...h) + 10;
      festerQuader(welt, { x: x + dx / 2, y: (unten + oben) / 2, z: z + dz / 2 }, { x: lang / 2 + 0.3, y: (oben - unten) / 2, z: 0.3 }, _q);
    }
  }
}

// Steht der Held draußen am Boden, mehr als 1 m jenseits der Grenze (vom Kirchendach über die Wände gesprungen)? Hoch oben auf Dach und Steg gilt nicht
export function verirrt(f) {
  const g = D?.marker.grenze; if (!g || f.y > hoehe(f.x, f.z) + 9) return false;
  let drin = false, ab = Infinity;
  for (let i = 0, j = g.length - 1; i < g.length; j = i++) {
    const [ax, az] = g[i], [bx, bz] = g[j], dx = bx - ax, dz = bz - az;
    if ((az > f.z) !== (bz > f.z) && f.x < dx * (f.z - az) / dz + ax) drin = !drin;
    const u = Math.max(0, Math.min(1, ((f.x - ax) * dx + (f.z - az) * dz) / (dx * dx + dz * dz || 1)));
    ab = Math.min(ab, Math.hypot(ax + dx * u - f.x, az + dz * u - f.z));
  }
  return !drin && ab > 1 && ab < 60;
}

function waldKollision(welt) {
  const W = D.wald;
  for (const b of W.baeume) if (b.koll) festeSaeule(welt, { x: b.x, y: b.y + 4 * b.gr, z: b.z }, 4 * b.gr, b.koll);
  for (const f of W.felsen) welt.createCollider(R.ColliderDesc.ball(f.koll).setTranslation(f.x, f.y + f.koll * 0.35, f.z));
  for (const h of W.holz) {
    if (h.art.startsWith('stumpf')) festeSaeule(welt, { x: h.x, y: h.y + 0.6 * h.gr, z: h.z }, 0.6 * h.gr, 0.55 * h.gr);
    if (h.art === 'liegestamm') {
      _q.setFromAxisAngle(Y, h.dreh);
      welt.createCollider(R.ColliderDesc.cuboid(4.4 * h.gr, 0.42 * h.gr, 0.45 * h.gr).setTranslation(h.x, h.y + 0.42 * h.gr, h.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }));
    }
  }
}

// Ersatz, falls der Wald-Bausatz nicht lädt
function waldErsatz(gruppe) {
  const B = D.wald.baeume, stamm = new T.InstancedMesh(new T.CylinderGeometry(0.35, 0.5, 9, 7).translate(0, 4.5, 0), new T.MeshStandardMaterial({ color: '#241c16', roughness: 0.95 }), B.length);
  const krone = new T.InstancedMesh(new T.IcosahedronGeometry(3.4, 1).translate(0, 10.5, 0), new T.MeshStandardMaterial({ color: '#16241a', roughness: 0.9, flatShading: true }), B.length);
  B.forEach((b, k) => { _m.compose(_p.set(b.x, b.y, b.z), _q.setFromAxisAngle(Y, b.dreh), _s.setScalar(b.gr)); stamm.setMatrixAt(k, _m); krone.setMatrixAt(k, _m); });
  for (const m of [stamm, krone]) { m.castShadow = m.receiveShadow = true; gruppe.add(m); }
}

// ---------- Kulisse jenseits der Grenze (kulisse<N>.glb in Weltlage, ohne Kollision und Schatten; Werkzeug kulisse_bau.py) ----------
// gelaende_fein und fernland: das Land rundum mit den Höhen aller Inseln, gemalt mit demselben Boden wie die Insel. bau: die Bauten der
// Nachbarinseln und die ferne Stadt, je Stoff ein Netz. wald_fern: nur eine Liste (x, y, z, Höhe, Breite, Sorte) für die Bild-Bäume.
async function kulisseLaden(gruppe, loader) {
  const K = D.marker.kulisse;
  if (!K) return;
  try {
    const [gltf, bildBaeume] = await Promise.all([loader.loadAsync(pfad(K.datei)), Promise.all(['baeume_fern', 'baeume_fern_n'].map(b => dauerBild(b, () => new T.TextureLoader().loadAsync(ORDNER + b + '.webp')))).catch(() => null)]);
    const s = werkstoffe(gltf.scene, K.datei, { stufe: STUFE, kulisse: true });
    const land = bodenMaterial(STUFE, true);
    // nur das feine Gelände nah an der Insel (dort stehen echte Teile und Bäume) nimmt Schatten an
    s.traverse(o => { if (!o.isMesh) return; if (/^(fernland|gelaende_fein)/.test(o.name)) o.material = land; o.castShadow = false; o.receiveShadow = /^gelaende_fein/.test(o.name); kohleMat(o.material); });
    s.updateMatrixWorld(true);
    // Unter der Erde (Krypta) lag das ferne Gelände wie ein grauer Deckel über der Treppe: dort ausschneiden
    if (D.marker.drinnen?.length) {
      const { positionWorld: P } = T.TSL;
      land.maskNode = D.marker.drinnen.map(r => P.x.greaterThan(r.x0).and(P.x.lessThan(r.x1)).and(P.z.greaterThan(r.z0)).and(P.z.lessThan(r.z1))).reduce((a, b) => a.or(b)).not();
    }
    const liste = s.getObjectByName('wald_fern')?.userData.baeume;
    if (liste && bildBaeume) { const b = bildBaeumeBauen(liste, bildBaeume); gruppe.add(b); DRAUSSEN.push(b); }
    s.matrixAutoUpdate = false;
    gruppe.add(s); DRAUSSEN.push(s);
  } catch (e) { console.warn('Elbfurt: ' + K.datei + ' fehlt', e); }
}

// ---------- Bild-Bäume für die Kulisse ----------
// Je Baum eine Bildfläche, die sich um die Hochachse zur Kamera dreht. liste: sechs Zahlen je Baum (x, y, z, Höhe, Breite, Sorte 0 Eiche, 1 Buche, 2 Tanne, 3 Totbaum); auf den
// Nachbarinseln sind es deren echte Bäume. baeume_fern.webp (Farbe) und baeume_fern_n.webp (Richtung der Zweige): die vier Sorten
// nebeneinander, zwei Ansichten übereinander, aus den Wald-Modellen gezeichnet.
function bildBaeumeBauen(liste, [bild, richtung]) {
  const { texture, attribute, positionGeometry, varying, vec2, vec3, vec4, float, mix, smoothstep, normalize, cameraPosition, cameraViewMatrix, positionView, positionWorld, max, dot, fract } = T.TSL;
  bild.colorSpace = T.SRGBColorSpace; bild.anisotropy = STUFE === 'leicht' ? 1 : 4; richtung.anisotropy = STUFE === 'leicht' ? 1 : 2;
  // eine Fläche je Baum, Fuß bei 0, 1 × 1; sie dreht sich im Shader um die Hochachse zur Kamera. Das zweite Bild trägt die Richtung der
  // Zweige: so bekommt jede Krone vom Stand der Sonne eine helle und eine dunkle Seite statt einer gleichmäßig grauen Fläche
  const flaeche = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), geo = new T.InstancedBufferGeometry(), n = liste.length / 6;
  geo.setIndex(flaeche.index); for (const k of ['position', 'normal', 'uv']) geo.setAttribute(k, flaeche.attributes[k]);
  const ort = new Float32Array(n * 4), art = new Float32Array(n * 4);
  let saat = 7;
  const zuf = () => ((saat = (saat * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const [x, y, z, h, breit, sorte] = liste.slice(i * 6, i * 6 + 6);
    ort.set([x, y, z, h], i * 4); art.set([breit * (zuf() < 0.5 ? -1 : 1), sorte, zuf() < 0.5 ? 0 : 1, 0.86 + zuf() * 0.28], i * 4);   // Breite unter null: gespiegelt
  }
  geo.setAttribute('ort', new T.InstancedBufferAttribute(ort, 4)); geo.setAttribute('art', new T.InstancedBufferAttribute(art, 4)); geo.instanceCount = n;
  const O = attribute('ort', 'vec4'), A = attribute('art', 'vec4'), Q = positionGeometry, zu = normalize(vec3(cameraPosition.x.sub(O.x), 0, cameraPosition.z.sub(O.z))), quer = vec3(zu.z, 0, zu.x.negate());
  const mat = new T.MeshStandardNodeMaterial({ side: T.DoubleSide, alphaTest: 0.45, roughness: 0.95, metalness: 0 });
  mat.positionNode = O.xyz.add(quer.mul(Q.x.mul(A.x))).add(vec3(0, Q.y.mul(O.w), 0));
  const feld = varying(vec2(Q.x.add(0.5).add(A.y).mul(0.25), Q.y.add(A.z).mul(0.5))), seite = varying(vec4(quer.mul(A.x.sign()), A.w)), vorn = varying(zu), tex = texture(bild, feld), r = texture(richtung, feld).xyz.mul(2).sub(1);
  // Winter: auf den Zweigen, die nach oben zeigen, liegt Schnee, zum Wipfel hin mehr
  const krone = tex.rgb.mul(seite.w).mul(LAUBTON), last = REGION.schnee ? smoothstep(0.12, 0.62, r.y.add(tex.g.sub(0.12).mul(1.6)).add(fract(feld.y.mul(2)).mul(0.22))) : null;
  mat.colorNode = vec4(last ? mix(krone, vec3(0.56, 0.62, 0.70), last.mul(0.9)) : krone, tex.a);
  mat.alphaTestNode = mix(float(0.5), float(0.3), smoothstep(60, 260, positionView.z.negate()));
  mat.normalNode = normalize(cameraViewMatrix.mul(vec4(seite.xyz.mul(r.x).add(vec3(0, r.y, 0)).add(vorn.mul(r.z)), 0)).xyz);
  const gegen = max(dot(normalize(positionWorld.sub(cameraPosition)), LUFT.gestirn), 0), g2 = gegen.mul(gegen);
  mat.emissiveNode = tex.rgb.mul(GEGENLICHT).mul(g2.mul(g2).mul(0.3).add(0.02));
  const m = new T.Mesh(geo, mat);
  m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.name = 'bild_baeume';
  return m;
}

// Weiche runde Leuchttextur (Glut am Leuchtfeuer)
function leuchtTextur() {
  const w = 64, c = document.createElement('canvas'); c.width = c.height = w;
  const g = c.getContext('2d'), bild = g.createImageData(w, w);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot((x + 0.5) / w - 0.5, (y + 0.5) / w - 0.5) * 2, a = Math.exp(-r * r * 4.5) * (1 - Math.min(1, r)), i = (y * w + x) * 4;
    bild.data[i] = bild.data[i + 1] = bild.data[i + 2] = Math.round(a * 255); bild.data[i + 3] = 255;
  }
  g.putImageData(bild, 0, 0);
  return new T.CanvasTexture(c);
}
const leuchtMat = (tex, farbe, op) => new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: op, alphaMap: tex, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
// Glut über einem fernen Feuer (Leuchtfeuer am Brückenturm), durch den Nebel sichtbar
function glutBauen(gruppe, p, gr = 7) {
  const m = new T.Mesh(new T.PlaneGeometry(gr, gr), leuchtMat(leuchtTextur(), '#ff9a4a', 0.75));
  m.position.set(p[0], p[1] + 0.6, p[2]); m.renderOrder = 5; m.frustumCulled = false;
  gruppe.add(m);
  return m;
}

// ---------- Ferne Bäume (Stufe 2): ab „fernAb“ Metern zeichnet die Karte die Waldbäume selbst, mit stark vereinfachtem Holz
// (modelle/elbfurt/wald_fern.glb, ohne Bilder: Materialien kommen von den geladenen Wald-Bäumen, gleicher Name). Die Wald-Klasse
// bekommt dafür nur die nahen Bäume in ihre Liste. Messung 13.12.: Wald ~30 % der Bildzeit; Holz der Stufe 1 hat 2,4–2,9k Dreiecke
// je Baum, fern 0,4–0,5k (Laub-Karten bleiben gleich, sie tragen den Umriss).
function fernBauen(wald, gruppe, gltf) {
  if (!gltf) return null;
  const sorten = [];
  for (const [sorte, S] of Object.entries(wald.sorten)) {
    if (!S.liste.length) continue;
    const knoten = gltf.scene.getObjectByName(sorte + '_fern'), vorbild = S.stufen[1]?.length ? S.stufen[1] : S.stufen[0], netze = [];
    if (knoten && vorbild?.length) {
      knoten.updateMatrixWorld(true);
      const inv = knoten.matrixWorld.clone().invert();
      knoten.traverse(o => {
        if (!o.isMesh) return;
        const v = vorbild.find(m => m.material.name === o.material.name);
        if (!v) return;
        const im = new T.InstancedMesh(o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)), v.material, S.liste.length);
        im.count = 0; im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
        if (/_laub$/.test(o.material.name)) im.renderOrder = 12;   // nach den nahen Bäumen (wald.js: 10, 11)
        gruppe.add(im); netze.push(im);
      });
    }
    if (netze.length) sorten.push({ S, alle: S.liste, netze });
  }
  return sorten.length ? sorten : null;
}
// Verteilen nach Abstand zur Kamera: bis fernAb die Wald-Klasse (ihre zwei Stufen und die Schattenformen), dahinter das ferne Holz
function fernVerteilen(fern, kp, fernAb) {
  const F2 = fernAb * fernAb;
  for (const f of fern) {
    const nah = [];
    let k = 0;
    for (const b of f.alle) {
      if ((b.x - kp.x) ** 2 + (b.z - kp.z) ** 2 < F2) { nah.push(b); continue; }
      if (!SICHT.sieht(b.x, b.y + f.S.hy * b.gr, b.z, f.S.r * b.gr)) continue;   // fern, ohne Schatten: nur im Sichtfeld
      _m.compose(_p.set(b.x, b.y, b.z), _q.setFromAxisAngle(Y, b.dreh), _s.set(b.gr, b.gr, b.gr));
      for (const m of f.netze) m.setMatrixAt(k, _m);
      k++;
    }
    f.S.liste = nah;
    for (const m of f.netze) { m.count = k; m.instanceMatrix.needsUpdate = true; }
  }
}

// ---------- Figuren der Karte: Leute im Lager und der Verwundete auf der Lichtung ----------
// Nach dem Vorbild des Helden (held.klon mit eigenen Farben je Rolle, gleiche Clips). Kleidung 16. Jh. in gedeckten Farben;
// Rollen aus dem Akt-1-Entwurf (Namen Platzhalter). Wer in der Nähe ist, dreht langsam den Kopf, die Figur dreht sich mit.
const NPC = {
  feldherr: { farben: { stoff_wams: '#5a161b', stoff_hose: '#17171a', strumpf: '#1c1b1d', leder: '#1d1510', metall: '#8a7a55', leinen: '#b7ad98' }, stand: ['Leute_Verschraenkt', 'Leute_Feldherr', 'Idle_1'] },
  konrad: { farben: { stoff_wams: '#2b2d31', stoff_hose: '#1e1f22', strumpf: '#26272a', leder: '#1a1410', metall: '#8d8f91', leinen: '#a8a293' }, stand: ['Lager_Wache', 'Idle_Sword'], waffe: 'schwert' },
  jost: { farben: { stoff_wams: '#4a3524', stoff_hose: '#2a2620', strumpf: '#3a342b', leder: '#2a1d14', metall: '#4a4843', leinen: '#9c917c' }, stand: ['Leute_Hueften', 'Idle_2'] },
  haendler: { farben: { stoff_wams: '#5b4a2a', stoff_hose: '#3a2f22', strumpf: '#4a4032', leder: '#2c2016', metall: '#6b6047', leinen: '#a99f88' }, stand: ['Leute_Haendler', 'Idle_3'] },
  heiler: { farben: { stoff_wams: '#6f685a', stoff_hose: '#34312c', strumpf: '#4b463e', leder: '#2a2119', metall: '#55534e', leinen: '#c2b9a5' }, stand: ['Leute_Heiler', 'Idle'] },
  wache: { farben: { stoff_wams: '#3b2a22', stoff_hose: '#25201c', strumpf: '#2f2a25', leder: '#1c1610', metall: '#7d7f80', leinen: '#968d7b' }, stand: ['Lager_Wache', 'Idle_Sword'], waffe: 'schwert' },
  // Yahya, Übersetzer der Häuser der Weisheit
  yahya: { farben: { stoff_wams: '#6f6148', stoff_hose: '#3a342b', strumpf: '#4b463e', leder: '#2a2119', metall: '#8a7a55', leinen: '#2f4a63' }, stand: ['Leute_Heiler', 'Idle_2'] },
  // Wadi Zahir (Insel 11): eigene Namen, damit nicht die Gespräche von Akt 1 an ihnen hängen
  yahya_wadi: { farben: { stoff_wams: '#6f6148', stoff_hose: '#3a342b', strumpf: '#4b463e', leder: '#2a2119', metall: '#8a7a55', leinen: '#2f4a63' }, stand: ['Leute_Heiler', 'Idle_2'] },
  waechter: { farben: { stoff_wams: '#2c3a63', stoff_hose: '#3a342b', strumpf: '#4b463e', leder: '#2a2119', metall: '#8a7a55', leinen: '#c9b48a' }, stand: ['Lager_Wache', 'Idle_2'] },
  karawane: { farben: { stoff_wams: '#7a4a2a', stoff_hose: '#3a2f22', strumpf: '#4a4032', leder: '#2c2016', metall: '#6b6047', leinen: '#c9b48a' }, stand: ['Leute_Haendler', 'Idle_3'] },
  gaertner_west: { farben: { stoff_wams: '#5f6a3c', stoff_hose: '#3a342b', strumpf: '#4b463e', leder: '#2a2119', metall: '#8a7a55', leinen: '#c9b48a' }, stand: ['Leute_Verschraenkt', 'Idle_2'] },   // Insel 12
  gaertner_ost: { farben: { stoff_wams: '#7a3f2a', stoff_hose: '#3a342b', strumpf: '#4b463e', leder: '#2a2119', metall: '#8a7a55', leinen: '#c9b48a' }, stand: ['Leute_Hueften', 'Idle_2'] },
  // Insel 13: zwei Grenzritter des Kaliphats und der Maskierte, der aufgibt
  ritter: { farben: { stoff_wams: '#6a2a22', stoff_hose: '#3a2f22', strumpf: '#4a4032', leder: '#2a2119', metall: '#8d8f91', leinen: '#c9b48a' }, stand: ['Leute_Hueften', 'Idle_2'] },
  ritter_wund: { farben: { stoff_wams: '#6a2a22', stoff_hose: '#3a2f22', strumpf: '#4a4032', leder: '#2a2119', metall: '#8d8f91', leinen: '#c9b48a' }, stand: ['Idle_2'] },
  gefangener: { farben: { stoff_wams: '#5b4a2a', stoff_hose: '#3a2f22', strumpf: '#4a4032', leder: '#2c2016', metall: '#6b6047', leinen: '#a99f88' }, stand: ['Idle_2'] },
  // Insel 14: Vorsteherin des Hospizes, davor am Weg zur Brücke der Bruder des Karawanenführers
  vorsteherin: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.95, farben: { stoff: '#2c3a63', leder: '#2a2119', messing: '#8a7a55', haar: '#1b1512' }, stand: ['Leute_Heiler', 'Idle'] },
  bruder: { farben: { stoff_wams: '#3f5a56', stoff_hose: '#3a2f22', strumpf: '#4a4032', leder: '#2c2016', metall: '#6b6047', leinen: '#c9b48a' }, stand: ['Leute_Haendler', 'Idle_3'] },
  // Insel 15: zwei Geheilte aus dem Hospiz, wenn das Bruchstück dort geblieben ist
  geheilt_a: { farben: { stoff_wams: '#8a7d62', stoff_hose: '#4a4032', strumpf: '#5b5140', leder: '#2a2119', metall: '#8a7a55', leinen: '#c9b48a' }, stand: ['Leute_Reden', 'Idle_2'] },
  geheilt_b: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.93, farben: { stoff: '#6a4a2c', leder: '#2a2119', messing: '#8a7a55', haar: '#1b1512' }, stand: ['Leute_Heiler', 'Idle'] },
  ilka: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.95, farben: { stoff: '#3a1216', leder: '#1b1511', messing: '#5a4a35', haar: '#120e0c' }, stand: ['Leute_Verschraenkt', 'Idle_2'] },
  // Insel 21: Wachführerin im Erker, Lotse am Steg, die Sprecherin der neun Wartenden
  torunn: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.97, farben: { stoff: '#2b3a40', leder: '#2a2119', messing: '#8a7a55', haar: '#8a7f70' }, stand: ['Leute_Verschraenkt', 'Idle_2'] },
  eskil: { farben: { stoff_wams: '#3a4a58', stoff_hose: '#2f2a24', strumpf: '#3a342b', leder: '#2a2016', metall: '#6b6047', leinen: '#a99f88' }, stand: ['Leute_Hueften', 'Idle_3'] },
  sprecherin: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.92, farben: { stoff: '#4a3428', leder: '#2a2119', messing: '#5a4a35', haar: '#5a4634' }, stand: ['Leute_Heiler', 'Idle'] },
  // Insel 23: die Rabenwächterin, wenn sie aufgegeben hat
  ragna: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.95, farben: { stoff: '#6a1a20', leder: '#2a2119', messing: '#8a7a55', haar: '#3a3430' }, stand: ['Leute_Verschraenkt', 'Idle_2'] },
  // Insel 24: Hedda, die Erste des Hofs, Torunns Sohn Mikkel, ein Deserteur aus dem Heer, die Weberin Aline und der Koch Berend
  hedda: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.97, farben: { stoff: '#8a5a24', leder: '#2a2119', messing: '#c9a24a', haar: '#8a7f70' }, stand: ['Leute_Heiler', 'Idle'] },
  mikkel: { farben: { stoff_wams: '#6a1a20', stoff_hose: '#1a1d1c', strumpf: '#1f2321', leder: '#1d1610', metall: '#8d8f91', leinen: '#9a917e' }, stand: ['Leute_Hueften', 'Idle_2'] },
  deserteur: { farben: { stoff_wams: '#4a3a30', stoff_hose: '#25201c', strumpf: '#2f2a25', leder: '#1c1610', metall: '#7d7f80', leinen: '#968d7b' }, stand: ['Leute_Verschraenkt', 'Idle_3'] },
  weberin: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.93, farben: { stoff: '#3c4a5a', leder: '#2a2119', messing: '#5a4a35', haar: '#5a4634' }, stand: ['Leute_Verschraenkt', 'Idle_2'] },
  berend: { farben: { stoff_wams: '#7a6a4a', stoff_hose: '#34312c', strumpf: '#4b463e', leder: '#2a2119', metall: '#55534e', leinen: '#c2b9a5' }, stand: ['Leute_Haendler', 'Idle'] },
  // Insel 25: der Letzte in der Halle der Vorgänger (marker.liegende), sein Umhang kommt aus kampf/gang.js
  letzter: { farben: { stoff_wams: '#2c2a30', stoff_hose: '#232226', strumpf: '#2a282c', leder: '#1b1712', metall: '#4d4b46', leinen: '#6c6a70' } },
  // Auf der Brücke: Rottmeister des Heers und Wachtmeister der Stadt, sie kämpfen auch (feldzug/helfer.js)
  rottmeister: { farben: { stoff_wams: '#5a161b', stoff_hose: '#17171a', strumpf: '#1c1b1d', leder: '#1d1510', metall: '#8d8f91', leinen: '#b7ad98' }, stand: ['Lager_Wache', 'Idle_Sword'], waffe: 'schwert' },
  wachtmeister: { farben: { stoff_wams: '#16302b', stoff_hose: '#1a1d1c', strumpf: '#1f2321', leder: '#1d1610', metall: '#8d8f91', leinen: '#9a917e' }, stand: ['Lager_Wache', 'Idle_Sword'], waffe: 'schwert' },
  // Verwundeter: Kleidung verdreckt, Blut am Wams; liegt an der großen Eiche (bis Verwundet_Sitzen da ist: Rückenlage aus Tod_Rueckwaerts)
  verwundeter: { farben: { stoff_wams: '#3a2d26', stoff_hose: '#2a2722', strumpf: '#36312a', leder: '#21190f', metall: '#4d4b46', leinen: '#7c3a34', haut: '#b39580' } },
  // Insel 9 am Stadttor: Margarete Holl, Predigerin der Stadt (schwarzes Gewand, weißer Leinenkragen), Stadtwachen in Schwarzgrün.
  // Eigener Körper (frau), Kleidung: langer Rock, Mantel (hoher Kragen, Messingknöpfe), Schuhe, Haar im Dutt. Das lange Hemd
  // bleibt weg: unter dem Mantel sähe man nur seine Manschetten, und die hingen wie weiße Blätter über die Hände.
  margarete: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.97,
    farben: { stoff: '#141316', leder: '#1b1511', messing: '#8a7a55', haar: '#2a211b' }, stand: ['Leute_Predigt', 'Idle'] },
  buergerin: { koerper: 'frau', kleidung: ['rock_lang', 'mantel', 'schuhe', 'haar_dutt'], groesse: 0.92, farben: { stoff: '#4a3524', leder: '#1b1511', messing: '#5a4a35', haar: '#3a2a1c' }, stand: ['Leute_Heiler', 'Idle'] },   // nach der Brücke oder dem Rat
  stadtwache: { farben: { stoff_wams: '#16302b', stoff_hose: '#1a1d1c', strumpf: '#1f2321', leder: '#1d1610', metall: '#8d8f91', leinen: '#9a917e' }, stand: ['Lager_Wache', 'Idle_Sword'], waffe: 'schwert' },
};
// Figuren 5.6 (modelle/figuren56/): fertige Figur je Rolle. ton = Farbfaktor der Kleidung (rot, grün, blau), haut = Helligkeit der Haut,
// groesse = Anteil der Heldengröße. Fehlt die Datei, bleibt der umgefärbte Klon des Helden.
const FIGUR = {
  feldherr: { datei: 'feldherr' }, konrad: { datei: 'konrad', groesse: 1.02 }, jost: { datei: 'kanonier' }, haendler: { datei: 'haendler', groesse: 0.97 },
  heiler: { datei: 'heiler', groesse: 0.98 }, wache: { datei: 'soeldner' }, verwundeter: { datei: 'verwundeter' },
  yahya: { datei: 'yahya', groesse: 0.99 }, yahya_wadi: { datei: 'yahya', groesse: 0.99 }, waechter: { datei: 'yahya', groesse: 1.04, ton: [0.46, 0.82, 0.62], haut: 0.8 }, karawane: { datei: 'haendler', groesse: 0.99, ton: [1.05, 0.8, 0.62] }, ilka: { datei: 'ilka', groesse: 0.9 },
  gaertner_west: { datei: 'haendler', groesse: 0.97, ton: [0.78, 0.92, 0.62], haut: 0.86 }, gaertner_ost: { datei: 'yahya', groesse: 1.0, ton: [1.15, 0.66, 0.5], haut: 0.74 },
  ritter: { datei: 'yahya', groesse: 1.03, ton: [1.2, 0.5, 0.4], haut: 0.8 }, ritter_wund: { datei: 'yahya', groesse: 1.0, ton: [1.0, 0.46, 0.4], haut: 0.7 }, gefangener: { datei: 'kaempfer', groesse: 0.98, ton: [0.95, 0.72, 0.55], haut: 0.85 },   // Insel 13
  vorsteherin: { datei: 'margarete', groesse: 0.92, ton: [1.7, 2.0, 2.7], haut: 0.8 }, bruder: { datei: 'haendler', groesse: 1.02, ton: [0.42, 0.8, 0.92], haut: 0.8 },   // Insel 14
  geheilt_a: { datei: 'heiler', groesse: 0.97, ton: [1.1, 0.95, 0.72], haut: 0.82 }, geheilt_b: { datei: 'margarete', groesse: 0.91, ton: [4.6, 3.7, 2.5], haut: 0.76 },   // Insel 15
  // Insel 21, pelz: Netze aus modelle/fjord/ueberzug.glb über der Kleidung
  torunn: { datei: 'margarete', groesse: 0.96, ton: [1.9, 2.5, 2.8], haut: 1.02, pelz: ['mantel_margarete'] }, eskil: { datei: 'haendler', groesse: 0.99, ton: [1.25, 1.5, 1.8], haut: 1 }, sprecherin: { datei: 'margarete', groesse: 0.91, ton: [4.2, 3.0, 2.2], haut: 1 },
  sitzt_pelz: { datei: 'knecht', groesse: 0.98, ton: [0.8, 0.82, 0.88], haut: 1, pelz: ['kragen_knecht'] }, wartet_frau: { datei: 'margarete', groesse: 0.92, ton: [2.8, 2.6, 2.6], haut: 1.04, pelz: ['mantel_margarete'] }, wartet_mann: { datei: 'kanonier', groesse: 0.99, ton: [0.72, 0.70, 0.72], haut: 1.02, pelz: ['mantel_kanonier'] },
  ragna: { datei: 'margarete', groesse: 0.98, faerben: WACHROCK, pelz: ['mantel_margarete'] },   // Insel 23
  hedda: { datei: 'margarete', groesse: 0.95, ton: [1.75, 1.08, 0.56], haut: 1.03 }, mikkel: { datei: 'stadtwache', groesse: 1.0, faerben: WACHROCK_STOFF, haut: 1.02 }, deserteur: { datei: 'soeldner', groesse: 0.98, ton: [0.92, 0.8, 0.7], haut: 1 },   // Insel 24
  weberin: { datei: 'ilka', groesse: 0.92, faerben: { Kleidung: [0.85, 1.5, 2.0, 2.7] } }, berend: { datei: 'heiler', groesse: 1.02, ton: [1.35, 1.05, 0.72], haut: 1.05 },
  letzter: { datei: 'verwundeter', groesse: 1.0, ton: [0.5, 0.52, 0.62], haut: 0.88 },   // Insel 25
  rottmeister: { datei: 'konrad', groesse: 1.02 }, wachtmeister: { datei: 'stadtwache', ton: [1.15, 1.1, 0.95], groesse: 1.03 },
  margarete: { datei: 'margarete', groesse: 0.94 }, stadtwache: { datei: 'stadtwache' }, buergerin: { datei: 'margarete', groesse: 0.92, ton: [1.7, 1.25, 0.95], haut: 0.96 },
  posten: { datei: 'soeldner', ton: [0.94, 0.94, 0.96], haut: 0.94 }, posten_b: { datei: 'soeldner', ton: [0.66, 0.74, 0.80], haut: 0.86, groesse: 0.97 },
  sitzt_a: { datei: 'knecht' }, sitzt_b: { datei: 'kanonier', ton: [0.86, 0.90, 0.80], haut: 0.9, groesse: 0.98 },
  steht_a: { datei: 'kanonier', ton: [0.98, 0.86, 0.78], haut: 1.04 }, steht_b: { datei: 'soeldner', ton: [0.80, 0.86, 0.94], haut: 1.05, groesse: 1.02 },
  tross: { datei: 'knecht', ton: [1.0, 0.86, 0.72], haut: 0.92, groesse: 0.96 },
};
const figurDef = (art) => FIGUR[art.startsWith('verwundeter') ? 'verwundeter' : art.startsWith('wache') ? 'wache' : art.startsWith('stadtwache') ? 'stadtwache' : art.replace('_tisch', '')];   // am Tisch sitzen dieselben Leute
// Vorbild je Datei: Klon des Helden mit den neuen Netzen; die Leute sind Klone davon (Geometrie und Bilder geteilt)
async function vorbildHolen(vorbilder, vorlage, loader, datei) {
  if (!vorbilder.has(datei)) { const v = vorlage.klon(); vorbilder.set(datei, await figurAnziehen(loader, v, datei) ? v : null); }
  return vorbilder.get(datei);
}
const GERAET = {};   // Pelze der dritten Region
function figurKlonen(vorbild, def, name = '') {
  const k = vorbild.klon({}), [r, g, b] = def.ton || [1, 1, 1];
  for (const n of def.pelz || []) ueberziehen(k, GERAET.fjord?.[n]);
  k.skala = vorbild.skala * (def.groesse || 1); k.breiteSetzen(1);
  k.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { if (/^Kleidung/.test(m.name)) m.color.setRGB(r, g, b); else if (/^Haut/.test(m.name)) m.color.setScalar(def.haut || 1); } });
  if (def.faerben) einfaerben(k, def.faerben);
  gesichtGeben(k, name.replace('_tisch', ''), def.datei);
  k.stufenMass = 0.7; k.tuchBis = 0;   // viele auf einmal: Netzstufen früher wechseln, Stoff schwingt nur aus der Nähe
  return k;
}
// Stoff vor dem ersten Bild fallen lassen: Umhang und Schöße kommen aus der Haltung der Vorlage (Arme halb seitlich) und hingen sonst einen
// Augenblick lang wie Flügel. langsam: erst im ruhigen Stand, dann in die eigene Haltung überblenden, so liegen Hände hinter dem Rücken unter dem Umhang
function stoffSetzen(k, stand = null, schritte = 45) {
  if (!k.tuecher?.length) return;
  const fallen = (n) => { k.huelle.updateMatrixWorld(true); for (let i = 0; i < n; i++) for (const t of k.tuecher) t.bild(1 / 60, k.huelle.position.y, null); };
  if (stand && k.tuecher.some(t => t.name === 'umhang') && k.hat('Idle')) {
    const lage = { tempo: 0, amBoden: true, steigt: false };
    k.gangSetzen({ stand: 'Idle', gehen: 'Walk', laufen: 'Run' }); for (let i = 0; i < 6; i++) k.bild(0.1, lage);
    fallen(60);
    k.gangSetzen({ stand, gehen: 'Walk', laufen: 'Run' }); for (let i = 0; i < 70; i++) { k.bild(1 / 60, lage); fallen(1); }
  }
  fallen(schritte);
}
const npcDef = (art) => NPC[art.startsWith('verwundeter') ? 'verwundeter' : art.startsWith('wache') ? 'wache' : art.startsWith('stadtwache') ? 'stadtwache' : art];
const standVon = (k, l) => l.find(n => k.hat(n)) || 'Idle';
// Klinge der Wachen: ein Klon des Helden kommt ohne Waffen, jede Wache bekommt ihr eigenes Schwert an die rechte Hand
const waffeGeben = (k, klinge) => { if (klinge && !k.waffen.schwert) k.waffeAn('schwert', klinge.clone(true), 'R'); };
// Damit Leute mit derselben Haltung nicht im Gleichtakt wippen: jeder beginnt an einer eigenen Stelle nahe dem Anfang der Schleife
// (die Bildkarte zeigt den Anfang, der Wechsel Karte → Figur fällt so nicht auf) und atmet in eigenem Tempo
const eigenerTakt = (k) => { k.standZeit = 1.2 + Math.random() * 1.2; return 0.9 + Math.random() * 0.2; };
function figurBauen(vorlage, art, p, blick, gruppe, eigene = null, klinge = null) {
  const def = npcDef(art);
  const k = eigene || vorlage.klon(def.farben);
  if (def.waffe) waffeGeben(k, klinge);
  k.waffeZeigen(def.waffe ? [def.waffe] : []);
  if (def.stand) k.gangSetzen({ stand: standVon(k, def.stand), gehen: 'Walk', laufen: 'Run' });
  k.huelle.position.fromArray(p); k.huelle.rotation.y = blick;
  // Der Held zeichnet sich immer (frustumCulled aus). Für Figuren, die am Platz bleiben, reicht die Ruhe-Hülle, etwas größer
  // (Sitzen, Arme): außer Sicht kosten sie dann nichts, auch nicht im Schattendurchgang. Messung 13.12.: 13 Figuren ~35 % der Bildzeit.
  // Eigener Körper (Frau): Kleidung und Haar haben einen anderen Bindungsraum als ihre Lage im Bild, die Kugel aus der Geometrie
  // läge daneben (Haar verschwand aus der Nähe) → Kugel aus der Pose (SkinnedMesh.computeBoundingSphere)
  if (eigene) { k.mixer?.update(0); k.huelle.updateMatrixWorld(true); }
  k.innen.traverse(o => {
    if (!o.isMesh) return;
    if (eigene && o.isSkinnedMesh && o.computeBoundingSphere) { o.computeBoundingSphere(); o.boundingSphere.radius *= 1.35; }
    else {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      o.boundingSphere = o.geometry.boundingSphere.clone(); o.boundingSphere.radius *= 1.35;
    }
    o.frustumCulled = true;
  });
  gruppe.add(k.huelle);
  return { k, art, blick0: blick, blick, takt: 1, schatten: true };
}
// ---------- Menge im Lager als 2D-Figuren (bildfiguren.js) ----------
// Söldner und Tross des Belagerungsheers in gedeckten Farben (wie die Wachen), je Art eine Haltung. Sie stehen um die Feuer, an den
// Geschützen, bei den Waffenständern und als Posten an der Palisade. Fern als Bildkarte; die nächsten übernimmt eine echte 3D-Figur
// aus einem kleinen Vorrat (gleiche Clips und Kleidung, umgefärbt).
const MENGE = {
  posten: { farben: NPC.wache.farben, stand: ['Lager_Wache', 'Idle_Sword'], waffe: 'schwert' },
  posten_b: { farben: { stoff_wams: '#2a2624', stoff_hose: '#1b1a19', strumpf: '#24211f', leder: '#1a140f', metall: '#7d7f80', leinen: '#8f8774' }, stand: ['Leute_Verschraenkt', 'Idle_1'] },
  sitzt_a: { farben: NPC.jost.farben, stand: ['Lager_Sitzen', 'Idle_2'] },
  sitzt_b: { farben: { stoff_wams: '#2f3a2a', stoff_hose: '#22231f', strumpf: '#2a2b26', leder: '#1e1711', metall: '#6f6d66', leinen: '#9b927f' }, stand: ['Lager_Sitzen_B', 'Lager_Sitzen', 'Idle_1'] },
  steht_a: { farben: { stoff_wams: '#4d2a20', stoff_hose: '#262220', strumpf: '#332c27', leder: '#22180f', metall: '#5e5b54', leinen: '#a0937c' }, stand: ['Leute_Verschraenkt', 'Idle_3'] },
  steht_b: { farben: { stoff_wams: '#3a3d42', stoff_hose: '#1d1e21', strumpf: '#2a2b2e', leder: '#1b1510', metall: '#8a8c8e', leinen: '#a29a88' }, stand: ['Leute_Reden', 'Idle_1'] },
  tross: { farben: { stoff_wams: '#5e5547', stoff_hose: '#3a342c', strumpf: '#4a4339', leder: '#2b2017', metall: '#55524b', leinen: '#b3a993' }, stand: ['Leute_Hueften', 'Idle_2'] },
};
// Insel 21: die neun, die vor der Sperre warten
MENGE.sitzt_pelz = { ...MENGE.sitzt_a }; MENGE.wartet_frau = { farben: NPC.margarete.farben, stand: ['Leute_Verschraenkt', 'Idle_2'] }; MENGE.wartet_mann = { ...MENGE.steht_a, stand: ['Leute_Hueften', 'Idle_3'] };
// am Tisch unter den Sonnensegeln: dieselben Leute, Unterarme auf der Platte
MENGE.sitzt_tisch_a = { ...MENGE.sitzt_a, stand: ['Leute_Tisch', 'Lager_Sitzen', 'Idle_2'] };
MENGE.sitzt_tisch_b = { ...MENGE.sitzt_b, stand: ['Leute_Tisch_B', 'Lager_Sitzen', 'Idle_1'] };
// Plätze aus den Teilen des Lagers (insel1.json, teile + marker); jede Stelle wird gegen die Grundrisse der Teile, die Wege und die
// benannten Figuren geprüft, so steht niemand in einem Zelt oder auf dem Weg des Irrlichts
function mengePlaetze(M, teile) {
  if (!teile?.length) return [];
  const raus = [], frei = (x, z, r = 0.45) => {
    for (const t of teile) {
      const dx = x - t.x, dz = z - t.z, c = Math.cos(t.dreh), s = Math.sin(t.dreh);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;   // in die Achsen des Teils (Drehung um y)
      if (Math.abs(lx) < t.halb[0] + r && Math.abs(lz) < t.halb[1] + r) return false;
    }
    const nah = (p, d) => Math.hypot(x - p[0], z - p[2]) < d;
    for (const n of Object.values(M.npc || {})) if (nah(n.p, 1.6)) return false;
    for (const sp of M.spawns || []) if (nah(sp.p, 2.2)) return false;
    for (const a of M.ausgaenge || []) if (nah(a.p, (a.r || 2) + 2)) return false;
    for (const b of M.beute || []) if (nah(b.p, 2.2)) return false;
    const w = M.irrlicht || [];
    for (let i = 0; i + 1 < w.length; i++) {
      const ax = w[i][0], az = w[i][2], bx = w[i + 1][0] - ax, bz = w[i + 1][2] - az, l2 = bx * bx + bz * bz || 1;
      const u = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / l2));
      if (Math.hypot(x - ax - u * bx, z - az - u * bz) < 1.8) return false;
    }
    return !raus.some(q => Math.hypot(q.p[0] - x, q.p[2] - z) < 1.1);
  };
  const setzen = (art, x, z, blick) => { if (!frei(x, z)) return false; raus.push({ art, p: [x, hoehe(x, z), z], blick }); return true; };
  let saat = 7;
  const zufall = () => (saat = (saat * 16807) % 2147483647) / 2147483647;
  const sitzer = ['sitzt_a', 'sitzt_b'], steher = ['steht_a', 'steht_b', 'tross'];
  // um die Feuer: Lagerfeuer vier, Kochfeuer drei; sitzend und stehend gemischt, alle schauen in die Glut
  for (const f of M.feuer || []) {
    if (f.art !== 'lagerfeuer' && f.art !== 'kochfeuer') continue;
    const n = f.art === 'lagerfeuer' ? 5 : 3, r = f.art === 'lagerfeuer' ? 2.9 : 1.9, w0 = zufall() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      for (const dw of [0, 0.3, -0.3]) {
        const w = w0 + (i + dw) * Math.PI * 2 / n, x = f.p[0] + Math.sin(w) * r, z = f.p[2] + Math.cos(w) * r;
        const art = i % 2 ? steher[Math.floor(zufall() * 3)] : sitzer[i % 4 ? 1 : 0];
        if (setzen(art, x, z, Math.atan2(f.p[0] - x, f.p[2] - z))) break;
      }
    }
  }
  // Mitte des Lagers: Richtung „innen“ für Posten an der Palisade
  const zelte = teile.filter(t => t.art.startsWith('zelt'));
  const cx = zelte.reduce((a, t) => a + t.x, 0) / (zelte.length || 1), cz = zelte.reduce((a, t) => a + t.z, 0) / (zelte.length || 1);
  let pal = 0;
  for (const t of teile) {
    const c = Math.cos(t.dreh), s = Math.sin(t.dreh);
    if (t.art === 'palisade' && pal++ % 7 === 3) {
      // Normale des Zauns (lokale z-Achse), nach innen gedreht; der Posten steht innen und schaut hinaus
      let nx = s, nz = c;
      if ((cx - t.x) * nx + (cz - t.z) * nz < 0) { nx = -nx; nz = -nz; }
      setzen(pal % 2 ? 'posten' : 'posten_b', t.x + nx * 1.5, t.z + nz * 1.5, Math.atan2(-nx, -nz));
    } else if (t.art === 'feldschlange') {
      // Bedienung links und rechts vom Rohr, Blick in Schussrichtung (lokale +z)
      for (const sx of [-1, 1]) setzen(sx < 0 ? 'posten' : 'steht_b', t.x + c * sx * (t.halb[0] + 0.55) - s * 0.4, t.z - s * sx * (t.halb[0] + 0.55) - c * 0.4, t.dreh);
    } else if (t.art === 'waffenstaender') {
      // einer vor dem Ständer, mit Blick darauf (welche Seite frei ist)
      for (const sz of [1, -1]) if (setzen(steher[Math.floor(zufall() * 3)], t.x + s * sz * 1.05, t.z + c * sz * 1.05, Math.atan2(-s * sz, -c * sz))) break;
    }
  }
  return raus;
}

// Phiole des Verwundeten: Glas mit dunklem Inhalt (Dämonenblut, Akt-1-Entwurf), Korken; glimmt schwach karmesin
function phioleBauen(p) {
  const g = new T.Group(); g.name = 'phiole';
  const prof = [[0, 0], [0.016, 0], [0.019, 0.006], [0.019, 0.052], [0.012, 0.064], [0.007, 0.07], [0.007, 0.086], [0.009, 0.09]].map(([x, y]) => new T.Vector2(x, y));
  const glas = new T.Mesh(new T.LatheGeometry(prof, 14), new T.MeshStandardMaterial({ color: '#9fb3ad', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.35, depthWrite: false }));
  const inhalt = new T.Mesh(new T.CylinderGeometry(0.016, 0.0155, 0.042, 12).translate(0, 0.025, 0), new T.MeshStandardMaterial({ color: '#2a0508', emissive: '#9e1c26', emissiveIntensity: 0.55, roughness: 0.3 }));
  const korken = new T.Mesh(new T.CylinderGeometry(0.0085, 0.0075, 0.016, 8).translate(0, 0.094, 0), new T.MeshStandardMaterial({ color: '#5a4430', roughness: 0.9 }));
  g.add(inhalt, glas, korken);
  g.position.fromArray(p); g.rotation.set(0, 0.6, Math.PI / 2 - 0.25);   // liegt halb im Laub
  g.position.y += 0.012;
  return g;
}

// ---------- Lichtung: Blutspur zum Verwundeten, Fußspuren der Leiber, sein Spieß, Bodennebel ----------
// Daten aus marker.lichtung (plaetze.py): blut [x, y, z, größe, dreh, art 0 Tropfen | 1 Lache | 2 Schliere],
// spuren [x, y, z, dreh, seite 0 links | 1 rechts, schleift], spiess { a: Schaft-Ende, b: Spitze }.
function fleckTextur(art, n = 128) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'), r = (a, b) => a + Math.random() * (b - a);
  g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
  const fleck = (x, y, rx, ry, a) => {
    const v = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    v.addColorStop(0, `rgba(255,255,255,${a})`); v.addColorStop(0.65, `rgba(255,255,255,${a * 0.85})`); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.translate(x, y); g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); g.translate(-x, -y);
    g.fillStyle = v; g.beginPath(); g.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2); g.fill(); g.restore();
  };
  if (art === 'blut') {
    for (let i = 0; i < 9; i++) fleck(n / 2 + r(-14, 14), n / 2 + r(-14, 14), r(14, 30), r(12, 26), r(0.5, 0.9));
    for (let i = 0; i < 14; i++) { const w = r(0, 6.3), d = r(34, 56); fleck(n / 2 + Math.cos(w) * d, n / 2 + Math.sin(w) * d, r(1.5, 4.5), r(1.5, 4.5), 0.9); }
  } else if (art === 'schliere') {
    for (let i = 0; i < 12; i++) fleck(n / 2 + r(-10, 10), r(14, n - 14), r(6, 16), r(10, 22), r(0.35, 0.75));
  } else {
    // nackter Fuß im Schlamm, Zehen oben (+z der Fläche = Laufrichtung); „schleif“: Zehen ziehen eine Spur nach
    g.filter = 'blur(1.6px)';
    fleck(n / 2, n * 0.76, n * 0.12, n * 0.13, 0.95);                 // Ferse
    fleck(n / 2 + n * 0.03, n * 0.52, n * 0.12, n * 0.2, 0.8);       // Sohle (außen breiter)
    fleck(n / 2 - n * 0.01, n * 0.34, n * 0.15, n * 0.1, 0.9);       // Ballen
    [[-0.11, 0.2, 0.05], [-0.03, 0.17, 0.04], [0.04, 0.18, 0.035], [0.1, 0.2, 0.03], [0.15, 0.24, 0.028]].forEach(([dx, y, rr]) => fleck(n / 2 + dx * n, y * n, rr * n, rr * n * 1.1, 0.9));
    if (art === 'schleif') for (let i = 0; i < 6; i++) fleck(n / 2 + r(-8, 8), n * (0.22 - i * 0.035), n * 0.11, n * 0.05, 0.55 - i * 0.07);
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; return t;
}
function nebelKarte(w = 256, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) {
    const x = w * (0.15 + Math.random() * 0.7), y = h * (0.45 + Math.random() * 0.2), rr = h * (0.25 + Math.random() * 0.25);
    const v = g.createRadialGradient(x, y, 0, x, y, rr); v.addColorStop(0, 'rgba(255,255,255,0.35)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
  }
  // Rundum weich auslaufen, auch am Boden. Malend abdunkeln statt durchsichtig machen: alphaMap liest nur den Grünwert, ein
  // durchsichtiger Rand kommt dort ungeschwächt an und der Nebel endet als gerade Kante
  g.globalCompositeOperation = 'multiply';
  const rand = (x, y, st) => { const f = g.createLinearGradient(0, 0, x, y); for (const [o, v] of st) f.addColorStop(o, `rgb(${v},${v},${v})`); g.fillStyle = f; g.fillRect(0, 0, w, h); };
  rand(0, h, [[0, 0], [0.12, 60], [0.35, 205], [0.7, 255], [0.85, 130], [0.95, 20], [1, 0]]);
  rand(w, 0, [[0, 0], [0.07, 40], [0.2, 200], [0.3, 255], [0.7, 255], [0.8, 200], [0.93, 40], [1, 0]]);
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; return t;
}
function lichtungBauen(gruppe, L, stufe) {
  if (!L) return null;
  const _n = new T.Vector3(), _q2 = new T.Quaternion(), _qd = new T.Quaternion();
  const flaeche = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // Flecken liegen auf dem Gelände: an die Bodenneigung angelegt, knapp darüber, Tiefenversatz gegen Flimmern
  const fleckMat = (tex, farbe, op, rau) => new T.MeshStandardMaterial({ color: farbe, alphaMap: tex, transparent: true, opacity: op, roughness: rau, metalness: 0,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide });   // beidseitig: gespiegelte Füße
  const legen = (liste, mat, mass) => {
    if (!liste.length) return null;
    const im = new T.InstancedMesh(flaeche, mat, liste.length);
    liste.forEach((e, i) => {
      const [x, , z] = e, y = hoehe(x, z);
      _n.set(hoehe(x - 0.3, z) - hoehe(x + 0.3, z), 0.6, hoehe(x, z - 0.3) - hoehe(x, z + 0.3)).normalize();
      _q2.setFromUnitVectors(Y, _n); _qd.setFromAxisAngle(Y, mass(e).dreh); _q2.multiply(_qd);
      const m = mass(e);
      _m.compose(_p.set(x, y + 0.03, z), _q2, _s.set(m.sx, 1, m.sz));
      im.setMatrixAt(i, _m);
    });
    im.receiveShadow = true; im.renderOrder = 2; gruppe.add(im);
    return im;
  };
  const blut = L.blut || [], spuren = L.spuren || [];
  legen(blut.filter(b => b[5] !== 2), fleckMat(fleckTextur('blut'), '#3a0507', 0.92, 0.22), b => ({ dreh: b[4], sx: b[3], sz: b[3] * 0.85 }));
  legen(blut.filter(b => b[5] === 2), fleckMat(fleckTextur('schliere'), '#2e0406', 0.85, 0.3), b => ({ dreh: b[4], sx: b[3] * 0.45, sz: b[3] }));
  const fuss = (seite) => (e) => ({ dreh: e[3], sx: seite ? -0.32 : 0.32, sz: e[5] ? 0.44 : 0.36 });   // rechter Fuß gespiegelt
  // Abdrücke sind Schatten im Schlamm: ohne Glanz. Mit Glanz spiegelten sie den hellen Himmel und waren vom Laub nicht zu unterscheiden
  const abdruck = tex => new T.MeshLambertMaterial({ color: '#0c0704', alphaMap: tex, transparent: true, opacity: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide });
  legen(spuren.filter(e => !e[4]), abdruck(fleckTextur('fuss')), fuss(0));
  legen(spuren.filter(e => e[4] && !e[5]), abdruck(fleckTextur('fuss')), fuss(1));
  legen(spuren.filter(e => e[4] && e[5]), abdruck(fleckTextur('schleif')), fuss(1));

  // Spieß (Halbspieß, ~2,6 m): Eschenschaft, Blatt mit Tülle
  if (L.spiess) {
    const a = new T.Vector3(...L.spiess.a), b = new T.Vector3(...L.spiess.b);
    a.y = hoehe(a.x, a.z) + 0.025; b.y = hoehe(b.x, b.z) + 0.025;
    const lang = a.distanceTo(b), sp = new T.Group();
    const holz = new T.MeshStandardMaterial({ color: '#4a3524', roughness: 0.75 }), eisen = new T.MeshStandardMaterial({ color: '#55534f', roughness: 0.42, metalness: 0.85 });
    const schaft = new T.Mesh(new T.CylinderGeometry(0.016, 0.018, lang - 0.36, 8).translate(0, (lang - 0.36) / 2, 0), holz);
    const blatt = new T.Mesh(new T.LatheGeometry([[0, 0], [0.019, 0], [0.019, 0.1], [0.012, 0.12], [0.03, 0.16], [0.026, 0.26], [0.001, 0.36]].map(([x, y]) => new T.Vector2(x, y)), 4).scale(1, 1, 0.35).translate(0, lang - 0.36, 0), eisen);
    sp.add(schaft, blatt);
    sp.position.copy(a); sp.quaternion.setFromUnitVectors(Y, _n.subVectors(b, a).normalize());
    sp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    gruppe.add(sp);
  }

  // Bodennebel: stehende Karten, unten ausgeblendet, drehen sich zur Kamera („mittel“ 9, „hoch“ 16, „leicht“ keine)
  const karten = [], anzahl = stufe === 'hoch' ? 16 : stufe === 'mittel' ? 9 : 0;
  if (anzahl) {
    const tex = nebelKarte(), [mx, , mz] = L.p;
    for (let i = 0; i < anzahl; i++) {
      const w = i / anzahl * Math.PI * 2 + Math.random() * 0.5, d = L.r * (0.25 + 0.6 * Math.random());
      const x = mx + Math.cos(w) * d, z = mz + Math.sin(w) * d, br = 6 + Math.random() * 4, ho = 1.5 + Math.random() * 0.7;
      const k = new T.Mesh(new T.PlaneGeometry(br, ho).translate(0, ho / 2, 0),
        new T.MeshBasicMaterial({ color: '#8a9794', alphaMap: tex, transparent: true, opacity: 0.14, depthWrite: false, side: T.DoubleSide }));
      k.position.set(x, hoehe(x, z) - 0.2, z); k.renderOrder = 5;
      gruppe.add(k); karten.push({ k, x, z, saat: Math.random() * 10 });
    }
  }
  let zeit = 0;
  return {
    ausrichten(kp) {
      for (const { k } of karten) {
        const dx = kp.x - k.position.x, dz = kp.z - k.position.z;
        k.rotation.y = Math.atan2(dx, dz);
        // nah an der Kamera ausblenden, sonst liegt ein heller Schleier quer übers Bild
        const d = Math.hypot(dx, dz), t = Math.min(1, Math.max(0, (d - 2.5) / 4));
        k.material.opacity = 0.14 * t * t * (3 - 2 * t); k.visible = d > 2.5;
      }
    },
    bild(dt) {
      zeit += dt;
      // Farbe folgt dem Dunst der Tageszeit, sonst leuchtet der Nebel nachts
      const fog = LUFT.horizont.value;
      for (const c of karten) {
        c.k.position.x = c.x + Math.sin(zeit * 0.07 + c.saat) * 0.8; c.k.position.z = c.z + Math.cos(zeit * 0.05 + c.saat) * 0.6;
        c.k.material.color.copy(fog).multiplyScalar(1.12);
      }
    },
  };
}

// ---------- Übergänge zwischen den Inseln ----------
// Ausgang erst scharf, wenn der Held einmal außerhalb war (Ankunft liegt daneben). Gibt es die Zielinsel noch nicht, nur ein Hinweis.
// Wechsel: Schleier, dann die Seite mit &insel=ziel&von=N&direkt neu laden (ein Raum bleibt über ?raum, beide laden ihn neu).
function uebergaengeBauen(M) {
  // wenn schon gemerkt (Tab, über die Inselwechsel): gleich offen, ohne den Hinweis noch einmal
  const liste = (M.ausgaenge || []).map(a => ({ ...a, scharf: false, offen: !!(a.wenn && gemerkt(a.wenn)) }));
  if (!liste.length) return null;
  let schleier = null, hinweis = null, hinweisT = 0, fort = false;
  const dom = () => {
    if (schleier) return;
    schleier = document.createElement('div');
    schleier.style.cssText = 'position:fixed;inset:0;background:#050607;opacity:0;pointer-events:none;transition:opacity .7s ease;z-index:60';
    hinweis = document.createElement('div');
    hinweis.className = 'wegHinweis';
    document.body.append(schleier, hinweis);
  };
  const B = {
    liste,
    // kampf, kp (Kamera): im Kampf rückwärts in den Ausgang gewichen ist kein Wechsel, erst wenn der Held dorthin schaut
    bild(dt, hp, kampf = false, kp = null) {
      if (!hp || fort) return;
      if (hinweisT > 0 && (hinweisT -= dt) <= 0) hinweis.style.opacity = 0;
      for (const a of liste) {
        const d = Math.hypot(hp.x - a.p[0], hp.z - a.p[2]), war = a.scharf;
        if (d > a.r + 1) a.scharf = true;   // auch solange er noch zu ist: wer davor wartet, geht durch, sobald er aufgeht
        // wenn: erst offen, sobald M[wenn] gesetzt ist (Insel 7: torZu nach dem Einsturz, kampf/apsis.js); dann einmal ruf zeigen
        if (a.wenn && !M[a.wenn] && !a.offen) continue;
        if (a.wenn && !a.offen) {
          a.offen = true; merken(a.wenn);
          if (a.ruf) { dom(); hinweis.textContent = a.ruf; hinweis.style.opacity = 1; hinweisT = 4.5; }
        }
        if (!war || d > a.r || Math.abs(hp.y - a.p[1]) > (a.dy ?? 5)) continue;
        const an = kampf && kp && M.ankunft?.[a.ziel]?.p;
        if (an && (hp.x - kp.x) * (a.p[0] - an[0]) + (hp.z - kp.z) * (a.p[2] - an[2]) <= 0) continue;
        dom();
        a.scharf = false;
        if (!a.bereit) { hinweis.textContent = (a.text || 'Weiter') + ' · folgt'; hinweis.style.opacity = 1; hinweisT = 2.5; continue; }
        // Bosskampf (start.js: großer Gegner wach, Gruppe mit boss/titel/welle im Kampf): kein Weg hinaus, bis er vorbei ist
        if (U.gesperrt()) { hinweis.textContent = 'Nicht mitten im Kampf'; hinweis.style.opacity = 1; hinweisT = 2.0; continue; }
        const zu = U.zu?.(); if (zu) { hinweis.textContent = zu; hinweis.style.opacity = 1; hinweisT = 2.5; continue; }   // Heimsuchung noch nicht gebrochen (feldzug/heim.js)
        // gemeinsam: nur der Ersteller des Raums führt weiter, die anderen kommen mit (start.js setzt darf und beiWechsel)
        if (!U.darf()) { hinweis.textContent = 'Der Ersteller des Raums führt weiter'; hinweis.style.opacity = 1; hinweisT = 2.5; continue; }
        const heim = U.heimNach?.(a.ziel) || 0;   // aus einer heimgesuchten Insel geht es in die nächste, wenn der Held dort schon so weit ist
        U.beiWechsel?.(a.ziel, a.an, heim);
        U.folgen(a.ziel, a.text, a.an, heim);
        return;
      }
    },
  };
  // Wechsel zur Insel ziel: Schleier, dann neu laden (auch für Gäste, die dem Ersteller folgen)
  const U = {
    darf: () => true, gesperrt: () => false, beiWechsel: null, ohneNeuladen: null, vorWechsel: null,
    folgen(ziel, text = '', an = null, heim = 0) {
      if (fort) return;
      dom(); fort = true;
      U.vorWechsel?.();   // start.js: was über den Wechsel bleibt (Ulti)
      hinweis.textContent = text; hinweis.style.opacity = text ? 1 : 0; schleier.style.opacity = 1;
      setTimeout(() => {
        const q = new URLSearchParams(location.search);
        q.set('karte', 'elbfurt'); q.set('insel', ziel); q.set('von', INSEL); q.set('direkt', '');
        an ? q.set('an', an) : q.delete('an'); heim ? q.set('heim', heim) : q.delete('heim');
        const url = location.pathname + '?' + String(q).replace(/=(&|$)/g, '$1') + location.hash;
        // allein ohne Neuladen der Seite (start.js baut die Insel neu auf), sonst über die Adresse
        if (U.ohneNeuladen?.(url)) return;
        verlassenErlauben();
        location.replace(url);
      }, 800);
    },
  };
  return Object.assign(U, { liste, bild: B.bild });
}

// ---------- Fortschritt der Region (im Feldzug-Stand des Helden, feldzug/lage.js) ----------
// Schlüssel: archiv (Bücher und Pläne aus dem Archiv gesichert, Insel 4), truhe_dach (Truhe im Dachstuhl offen, Insel 7),
// torZu (Tor in der Apsis verschüttet, Insel 7), dazu alles, was in Gesprächen entschieden wird. Bleibt je Held, auch nach dem Neuladen.
export { gemerkt, merken };

// ---------- Beute und Ankunfts-Meldung ----------
// marker.beute [{ p, art, dreh, angel, text, unter, xp, merke, r, schein }] (Insel 7: Truhe im Dachstuhl, Insel 4: Bücher und Pläne).
// Mit art: eigenes Modell aus dem Bausatz (nicht instanziert, damit der Deckel aufklappen kann: Teil <art>_deckel am Scharnier angel,
// klappt um seine x-Achse), Kollision aus D.formen[art]; ohne art nur der Schein (schein: Höhe über p, Vorgabe 0,75). Über der
// geschlossenen Beute glimmt ein kleiner goldener Schein. Wer bis r (1,5 m) herankommt, nimmt sie (jeder Mitspieler seine eigene);
// mit merke einmal je Tab (bleibt über die Inselwechsel offen, gibt nichts mehr), sonst einmal je Besuch.
// ankunft[VON].meldung { text, unter, ohne: { merke, unter } } zeigt nach dem Ankommen eine Meldung (Insel 1 nach der Apsis);
// fehlt der Schlüssel ohne.merke, gilt ohne.unter. abholen() gibt beides an start.js (Erfahrung, Meldung).
function beuteBauen(gruppe, welt, M) {
  const liste = (M.beute || []).map(b => ({ ...b, offen: false, t: 0, k: null, deckel: null, q0: null }));
  const an = ankunftVon(M)?.meldung;
  if (!liste.length && !an) return null;
  const neu = [], tex = leuchtTextur(), _qx = new T.Quaternion(), X = new T.Vector3(1, 0, 0);
  let uhr = 0, angesagt = !an;
  for (const b of liste) {
    if (b.art) teilKollision(welt, { art: b.art, x: b.p[0], y: b.p[1], z: b.p[2], dreh: b.dreh || 0, gr: 1 });
    b.schein = new T.Mesh(new T.PlaneGeometry(1.4, 1.4), leuchtMat(tex, '#e8b860', 0.5));
    b.mitte = new T.Vector3(b.p[0], b.p[1] + (b.schein_hoch ?? 0.75), b.p[2]); b.schein.position.copy(b.mitte); b.schein.renderOrder = 5;
    gruppe.add(b.schein);
    if (b.auf || (b.merke && gemerkt(b.merke))) { b.offen = true; b.t = 99; b.schein.visible = false; }
  }
  const deckelStellen = (b) => {
    // Deckel klappt in 0,7 s auf (leicht über das Ziel, dann zurück)
    const u = Math.min(1, b.t / 0.7), w = 1 - Math.pow(1 - u, 3) + 0.06 * Math.sin(u * Math.PI);
    if (b.deckel) b.deckel.quaternion.copy(b.q0).multiply(_qx.setFromAxisAngle(X, -1.45 * w));
  };
  return {
    liste,
    // Modelle, sobald der Bausatz geladen ist (teileBauen); fehlt der Knoten, bleibt eine schlichte Kiste
    modelle(knoten, schatten) {
      for (const b of liste) {
        if (!b.art) continue;
        const k0 = knoten(b.art);
        const k = k0 ? k0.clone(true) : new T.Mesh(new T.BoxGeometry(1.1, 0.6, 0.7).translate(0, 0.3, 0), new T.MeshStandardMaterial({ color: '#5a4430', roughness: 0.9 }));
        k.position.set(b.p[0], b.p[1], b.p[2]); k.rotation.set(0, b.dreh || 0, 0); k.scale.setScalar(1);
        // Deckel als eigenes Teil (<art>_deckel, Ursprung am Scharnier, sitzt bei b.angel), sonst ein Kind „deckel…“ im Modell
        const kd = knoten(b.art + '_deckel');
        if (kd) { const d = kd.clone(true); d.position.fromArray(b.angel || [0, 0, 0]); d.rotation.set(0, 0, 0); k.add(d); b.deckel = d; }
        k.traverse(o => { if (o.isMesh) { o.castShadow = schatten; o.receiveShadow = true; } if (!b.deckel && /^deckel/.test(o.name)) b.deckel = o; });
        if (b.deckel) { b.q0 = b.deckel.quaternion.clone(); if (b.offen) deckelStellen(b); }
        gruppe.add(k); b.k = k;
      }
    },
    ausrichten(kp) { for (const b of liste) if (b.schein.visible) { b.schein.position.copy(b.mitte); b.schein.lookAt(kp); b.schein.translateZ(Math.min(0.5, b.mitte.distanceTo(kp) * 0.4));   // vor die Truhe gerückt, sonst schneidet der Deckel den Schein schräg ab
      b.nah = Math.min(1, Math.max(0, (32 - b.schein.position.distanceTo(kp)) / 14)); } },   // von fern kein Schein, sonst steht er quer übers Lager im Bild
    bild(dt, hp) {
      uhr += dt;
      if (!angesagt && uhr > 1.5) {
        angesagt = true;
        const fehlt = an.ohne?.merke && !gemerkt(an.ohne.merke);
        neu.push({ text: an.text, unter: fehlt ? an.ohne.unter : an.unter || '', xp: 0 });
      }
      for (const b of liste) {
        if (b.offen) {
          if (b.t > 2) continue;
          b.t += dt;
          deckelStellen(b);
          b.schein.material.opacity = 0.5 * Math.max(0, 1 - b.t / 0.5);
          b.schein.visible = b.schein.material.opacity > 0.01;
          continue;
        }
        b.schein.material.opacity = (0.38 + 0.12 * Math.sin((b.t += dt) * 2.2)) * (b.nah ?? 0);
        if (!hp || Math.hypot(hp.x - b.p[0], hp.z - b.p[2]) > (b.r ?? 1.5) || Math.abs(hp.y - b.p[1]) > 1.6) continue;
        b.offen = true; b.t = 0;
        spiele(b.art ? 'truhe' : 'sache', { p: new T.Vector3(...b.p) });   // Truhe: Riegel, Scharnier, Deckel schlägt mit dem Bild an (0,63 s)
        if (b.merke) merken(b.merke);
        neu.push({ text: b.text || 'Beute', unter: b.unter, xp: b.xp || 0, p: b.p, merke: b.merke });
      }
    },
    abholen() { return neu.length ? neu.splice(0) : null; },
  };
}

// ---------- Sprengstellen (Insel 6: die Bresche in der Ostmauer des Werkstatthofs, Levelplan Ablauf 4 „Bresche: mit Pulver“) ----------
// marker.sprengen [{ art, p: [x, y, z] Mitte der Mauer am Boden, dreh, r, seite (Mindestabstand nach außen), braucht (gemerkt: Pulver),
//   merke (gesprengt, je Tab), fass: [x, y, z] (Pulverfass an der Mauer, Knoten pulverfass), lunte s, knall: { r, schaden, wucht, weckt },
//   ohne / an / auf: { text, unter } }]
// Das Mauerstück (Knoten art, Collider aus D.formen[art]) steht, bis es gesprengt ist; ist merke gesetzt, fehlt es von Anfang an.
// Wer außen mit dem Pulver herankommt, legt das Fass an; nach lunte s Knall: Mauerstück und Fass weg, merke. Effekte, Schaden und den
// Glockenleib wecken macht start.js (abholen → { knall }). Mitspieler: beiAnlegen(i) meldet, ausloesen(i) zündet beim anderen dieselbe Lunte.
function sprengBauen(gruppe, welt, M) {
  const liste = (M.sprengen || []).map((s, i) => ({ ...s, i, zustand: s.merke && gemerkt(s.merke) ? 'offen' : 'zu', t: 0, k: null, fass3: null, glut: null, c: [], gesagt: false }));
  if (!liste.length) return null;
  const neu = [], tex = leuchtTextur();
  let fassVorlage = null;
  for (const s of liste) if (s.zustand === 'zu') s.c = teilKollision(welt, { art: s.art, x: s.p[0], y: s.p[1], z: s.p[2], dreh: s.dreh || 0, gr: 1 });
  const aussen = (s, hp) => (hp.x - s.p[0]) * Math.sin(s.dreh || 0) + (hp.z - s.p[2]) * Math.cos(s.dreh || 0);   // Abstand vor der Vorderseite
  const anlegen = (s, fremd) => {
    if (s.zustand !== 'zu') return;
    s.zustand = 'lunte'; s.t = 0;
    const fp = s.fass || s.p;
    if (fassVorlage) { s.fass3 = fassVorlage.clone(true); s.fass3.position.set(fp[0], fp[1], fp[2]); s.fass3.rotation.set(0, 0.6, 0); gruppe.add(s.fass3); }
    s.glut = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), leuchtMat(tex, '#ffb060', 0.9));
    s.glut.position.set(fp[0], fp[1] + 0.95, fp[2]); s.glut.renderOrder = 6; gruppe.add(s.glut);
    neu.push({ text: s.an?.text || 'Die Lunte brennt', unter: s.an?.unter || 'Weg von der Mauer', lunte: { p: [fp[0], fp[1] + 0.9, fp[2]], dauer: s.lunte ?? 4 } });
    if (!fremd) api.beiAnlegen?.(s.i);
  };
  const knallen = (s) => {
    s.zustand = 'offen';
    if (s.k) s.k.visible = false;
    if (s.fass3) s.fass3.visible = false;
    if (s.glut) s.glut.visible = false;
    for (const c of s.c) if (c) welt.removeCollider(c, false);
    s.c = [];
    if (s.merke) merken(s.merke);
    const fp = s.fass || s.p;
    neu.push({ text: s.auf?.text || 'Die Mauer ist offen', unter: s.auf?.unter || '', knall: { p: [fp[0], fp[1] + 0.6, fp[2]], mauer: [s.p[0], s.p[1] + 2.5, s.p[2]], dreh: s.dreh || 0, ...(s.knall || {}) } });
  };
  const api = {
    liste,
    beiAnlegen: null,
    modelle(knoten, schatten) {
      const f = knoten('pulverfass');
      if (f) { fassVorlage = f.clone(true); fassVorlage.position.set(0, 0, 0); fassVorlage.traverse(o => { if (o.isMesh) { o.castShadow = schatten; o.receiveShadow = true; } }); }
      for (const s of liste) {
        const k0 = knoten(s.art);
        if (!k0) { console.warn('Elbfurt: Sprengstelle ohne Modell', s.art); continue; }
        const k = k0.clone(true);
        k.position.set(s.p[0], s.p[1], s.p[2]); k.rotation.set(0, s.dreh || 0, 0); k.scale.setScalar(1);
        k.traverse(o => { if (o.isMesh) { o.castShadow = schatten; o.receiveShadow = true; } });
        k.visible = s.zustand === 'zu';
        gruppe.add(k); s.k = k;
      }
    },
    bild(dt, hp) {
      for (const s of liste) {
        if (s.zustand === 'lunte') {
          s.t += dt;
          if (s.glut) { s.glut.material.opacity = 0.6 + 0.4 * Math.abs(Math.sin(s.t * 23)); s.glut.scale.setScalar(0.8 + 0.4 * Math.abs(Math.sin(s.t * 11))); }
          if (s.t >= (s.lunte ?? 4)) knallen(s);
          continue;
        }
        if (s.zustand !== 'zu' || !hp) continue;
        const d = Math.hypot(hp.x - s.p[0], hp.z - s.p[2]), nah = d < (s.r ?? 3) && Math.abs(hp.y - s.p[1]) < 3 && aussen(s, hp) > (s.seite ?? 0.5);
        if (!nah) { if (d > (s.r ?? 3) + 3) s.gesagt = false; continue; }
        if (!s.braucht || gemerkt(s.braucht)) anlegen(s, false);
        else if (!s.gesagt) { s.gesagt = true; neu.push({ text: s.ohne?.text || 'Die Mauer ist hier mürbe', unter: s.ohne?.unter || '' }); }
      }
    },
    ausrichten(kp) { for (const s of liste) if (s.glut?.visible) s.glut.lookAt(kp); },
    // Mitspieler hat angelegt: dieselbe Lunte hier (ohne Pulver-Prüfung)
    ausloesen(i) { const s = liste[i]; if (s) anlegen(s, true); },
    // Gastgeber hat die Stelle schon offen (Beitritt nach dem Knall): still öffnen, ohne Knall, und für diesen Tab merken
    oeffnen(i) {
      const s = liste[i];
      if (!s || s.zustand === 'offen') return;
      s.zustand = 'offen';
      for (const o of [s.k, s.fass3, s.glut]) if (o) o.visible = false;
      for (const c of s.c) if (c) welt.removeCollider(c, false);
      s.c = [];
      if (s.merke) merken(s.merke);
    },
    abholen() { return neu.length ? neu.splice(0) : null; },
  };
  return api;
}

// ---------- Aufbau ----------
export function gelaendeBauen(szene, welt, { stufe = 'mittel' } = {}) {
  if (!D) throw new Error('elbfurt.js: erst await laden()');
  STUFE = stufe;
  const gruppe = new T.Group();
  gruppe.name = 'elbfurt_insel' + INSEL;
  LAGER.length = DRAUSSEN.length = 0;
  szene.add(gruppe);
  for (const o of szene.children) if (o.name === 'himmel') { o.visible = true; DRAUSSEN.push(o); }

  // Boden in Kacheln (höchstens 256 × 256 Felder)
  const h = D.hoehe, boden = bodenMaterial(stufe), KANTE = 160;
  for (let i0 = 0; i0 < h.nx - 1; i0 += KANTE) for (let j0 = 0; j0 < h.nz - 1; j0 += KANTE) {
    const netz = new T.Mesh(kachel(i0, Math.min(h.nx - 1, i0 + KANTE), j0, Math.min(h.nz - 1, j0 + KANTE)), boden);
    netz.receiveShadow = true; gruppe.add(netz); DRAUSSEN.push(netz);
  }
  bodenKollision(welt);

  // Fluss
  const feld = D.marker.wasser.feld || (REGION.trocken ? null : [-560, 540, -46, 74]);   // [x0, x1, z0, z1]
  if (feld) {
    const wasser = new T.Mesh(new T.PlaneGeometry(feld[1] - feld[0], feld[3] - feld[2]).rotateX(-Math.PI / 2), wasserMaterial());
    wasser.position.set((feld[0] + feld[1]) / 2, D.marker.wasser.y, (feld[2] + feld[3]) / 2);
    wasser.receiveShadow = true; gruppe.add(wasser); DRAUSSEN.push(wasser);
  }

  grenzWaende(welt);
  // Menge im Lager (2D-Figuren): Plätze schon hier, damit die Sitzenden eine Kiste als Hocker bekommen (mit Modell und Kollision; p.sitz: sitzt schon auf einem Teil)
  const mengePlan = (D.marker.menge || (INSEL === '1' ? mengePlaetze(D.marker, D.teile) : [])).filter(p => MENGE[p.art]);
  if (!D.hockerDa) {
    D.hockerDa = true;
    for (const p of mengePlan) {
      // Boden unter den Füßen; wer auf einem Stamm oder einer Bank sitzt, richtet sich nach dem Fuß dieses Teils (die Sitzhöhe steckt im Clip)
      const t = p.sitz && D.teile.filter(t => t.art === p.sitz).sort((a, b) => Math.hypot(a.x - p.p[0], a.z - p.p[2]) - Math.hypot(b.x - p.p[0], b.z - p.p[2]))[0];
      p.p[1] = t ? t.y : hoehe(p.p[0], p.p[2]);
      if (t?.art === 'sonnensegel') p.art = p.art.replace('sitzt_', 'sitzt_tisch_');
      // wer steht, steht nicht im Sitzstamm: einen Schritt dahinter, Blick über die Sitzenden hinweg ins Feuer
      if (!p.sitz) for (const st of D.teile) if (st.art === 'sitzstamm') {
        const dx = p.p[0] - st.x, dz = p.p[2] - st.z, c = Math.cos(st.dreh), s = Math.sin(st.dreh), lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (Math.abs(lx) > st.halb[0] + 0.15 || Math.abs(lz) > st.halb[1] + 0.3) continue;
        const v = -Math.sign(Math.cos(p.blick - st.dreh)) * (st.halb[1] + 0.5) - lz;   // entlang der Querachse des Stamms, weg vom Feuer
        p.p[0] += s * v; p.p[2] += c * v; p.p[1] = hoehe(p.p[0], p.p[2]);
      }
    }
    for (const p of mengePlan) if (p.art.startsWith('sitzt') && !p.sitz) D.teile.push({ art: 'kiste', x: p.p[0], y: p.p[1], z: p.p[2], dreh: p.blick, gr: 0.6, halb: [0.28, 0.19] });
  }
  teileKollision(welt);
  waldKollision(welt);

  // Wald über die Wald-Klasse (lädt in start.js mit wald.laden), Bausatz-Teile laden wir mit
  // Bodenbewuchs (bewuchs.js) statt der alten Bodendecker-Karten aus dem Wald-Bausatz
  const bewuchs = new Bewuchs(gruppe, { insel: INSEL, hoehe, maske: D.maske, stufe, farben: REGION.gras?.[INSEL], kahl: D.marker.kahl });
  DRAUSSEN.push(bewuchs.gruppe);
  const wald = new Wald(gruppe, welt, { ...D.wald, boden: [] }, { stufe });
  const waldLaden = wald.laden.bind(wald);
  let teileLaden = null;
  const teile = loader => (teileLaden ??= teileBauen(gruppe, welt, loader, stufe !== 'leicht'));
  let fern = null, fernMal = 0, fernStand = -1;
  const fernAlt = new T.Vector3(1e9, 0, 0), fernAb = stufe === 'leicht' ? 55 : stufe === 'hoch' ? 130 : 80;
  // Bäume werfen nur bis hier Schatten (der Schattenbereich der Sonne reicht 32 m um den Helden, dahinter fällt es nachts kaum auf)
  wald.schattenAb = stufe === 'leicht' ? 18 : stufe === 'hoch' ? 36 : 24;
  wald.laden = async loader => {
    const fernGltf = loader.loadAsync(ORDNER + 'wald_fern.glb').then(g => { werkstoffe(g.scene, 'wald'); return g; }).catch(e => { console.warn('Elbfurt: wald_fern.glb fehlt', e); return null; });
    await Promise.all([waldLaden(loader), teile(loader), kulisseLaden(gruppe, loader), bewuchs.laden(loader).catch(e => console.warn('Elbfurt: Bewuchs fehlt', e))]);
    await werkstoffeBereit();
    fern = fernBauen(wald, gruppe, await fernGltf);
    fernAlt.set(1e9, 0, 0);   // beim nächsten Bild verteilen
  };
  wald.platzhalter = () => { waldErsatz(gruppe); const l = new T.GLTFLoader(); teile(l); kulisseLaden(gruppe, l); };
  lodNah = stufe === 'leicht' ? 30 : stufe === 'hoch' ? 80 : 45;
  // start.js ruft je Bild wald.bild(kamera.position): dort hängen Detailstufe der Lager-Teile und, solange start.js
  // result.bild(dt) nicht selbst aufruft, auch Flammen und Licht mit dran
  const waldBild = wald.bild.bind(wald);
  let uhrAlt = performance.now(), bildExtern = false, imKampf = false;
  wald.bild = (kp, sofort) => {
    // nahe/ferne Bäume neu verteilen (alle 15 Bilder oder nach 5 m), dann die Wald-Klasse sofort mit der neuen Liste
    if (fern && (sofort || ++fernMal % 15 === 0 || fernAlt.distanceToSquared(kp) > 25 || fernStand !== SICHT.stand)) {
      fernAlt.copy(kp); fernStand = SICHT.stand; fernVerteilen(fern, kp, fernAb); waldBild(kp, true);
    } else waldBild(kp, sofort);
    lagerLod(kp, sofort);
    bewuchs.bild(kp, sofort);
    ausrichten(kp);
    const jetzt = performance.now(), dt = Math.min(0.1, (jetzt - uhrAlt) / 1000);
    uhrAlt = jetzt;
    if (!bildExtern) schritt(dt);
  };

  // Feuer: Lagerfeuer und Kochstellen mit Flamme und Licht; Laternen nur Flamme
  const flammen = [], lichter = [], stellen = new Feuerstellen(gruppe);
  const klein = stufe === 'leicht';
  for (const f of D.marker.feuer) {
    const gr = f.an != null && f.gr ? f.gr : f.art === 'lagerfeuer' ? 1 : f.art === 'leuchtfeuer' ? 0.75 : f.art === 'kohlenbecken' ? 0.28 : f.art === 'fackel' ? 0.16 : f.art === 'glut' ? 0.14 : 0.45;
    const K = feuerKoerper('flamme', { palette: 'feuer', rauch: klein ? 0 : 0.35, tempo: 1.0, saat: flammen.length * 1.9, radius: 0.55 * gr, hoehe: 1.5 * gr, schritte: klein ? 14 : 22 });
    // Glutnest: gehört auf seinen Trümmerhaufen (Marker und Haufen liegen auf Insel 9 einmal 1,6 m auseinander)
    if (f.art === 'glut') { const h = D.teile.find(t => t.art === 'v_glut' && Math.hypot(t.x - f.p[0], t.z - f.p[2]) < 2.5); if (h) f.p = [h.x, h.y + 0.1, h.z]; }
    K.gruppe.position.set(f.p[0], f.p[1] + 0.12, f.p[2]);
    gruppe.add(K.gruppe); flammen.push(K); if (f.an != null) K.m = f;   // an (0 … 1) am Marker: ein Feuer, das erst angezündet wird (kampf/sperre.js)
    // Jedes Punktlicht kostet auf allen beleuchteten Flächen (Messung 13.12.: sechs Lichter ~10 % der Bildzeit). Darum:
    // „hoch“ alle, „mittel“ Lagerfeuer + Kochstellen (Leuchtfeuer fern, dort reicht die Glut), „leicht“ nur das Lagerfeuer
    // Kohlenbecken (Insel 4), Fackeln und Glutnester (Insel 9) nie: dort leuchtet ein gemeinsames Licht (marker.lichter)
    const mitLicht = !['kohlenbecken', 'fackel', 'glut'].includes(f.art) && (stufe === 'hoch' || f.art === 'lagerfeuer' || (stufe === 'mittel' && f.art === 'kochfeuer'));
    // Glut, Funken und Rauch überall; der Schein ersetzt das Punktlicht, wo keins steht (kampf/feuerstellen.js)
    stellen.dazu({ p: new T.Vector3(...f.p), gr, ...FEUERSTELLE[f.art], ...(f.an != null ? { m: f, glut: 0 } : {}), schein: mitLicht ? null : f.an != null ? { ...FEUERSTELLE[f.art].schein, weite: 17, hoch: 1.2 } : FEUERSTELLE[f.art]?.schein });
    if (!mitLicht) continue;
    const [st, weit] = f.art === 'lagerfeuer' ? [16, 28] : f.art === 'leuchtfeuer' ? [14, 50] : [5, 12];
    const L = new T.PointLight('#ff9a4a', st, weit, 1.6);
    L.position.set(f.p[0], f.p[1] + 1.2 * gr + 0.3, f.p[2]);
    // Schatten vom Lagerfeuer kostet sechs Durchgänge (Würfel): nur auf „hoch“ (Messung 13.12.: ohne ihn ~20 % mehr Bilder auf „mittel“)
    L.castShadow = stufe === 'hoch' && f.art === 'lagerfeuer';
    if (L.castShadow) { L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.002; }
    gruppe.add(L); lichter.push({ L, grund: L.intensity, saat: lichter.length * 2.3, m: f.an != null ? f : null });
  }
  // weitere Punktlichter der Insel (marker.lichter [{ p, farbe, staerke, weite, name }], Insel 4: Ritualkreis, Kerzen im Archiv): ab „mittel“.
  // an (0 … 1) am Marker dimmt das Licht (Insel 7: kampf/apsis.js löscht die Glut des Tors)
  // Auf „leicht“ (rote Lichter schwächer, sie malten den Ritualkreis rosa) leuchten sie als Schein über die Szenentiefe: ohne sie standen Gruft, Archiv und Krypta dort ohne Kerzenlicht
  // Steht eins an einem Lagerfeuer (die Herde auf Insel 24), übernimmt dessen Punktlicht die Stärke: Scheine vervielfachen sich, wo sie sich überlagern, drei so nah beieinander malten die Halle grell orange
  if (stufe === 'leicht') for (const l of D.marker.lichter || []) {
    const p = new T.Vector3().fromArray(l.p), herd = lichter.find(q => q.L.position.distanceTo(p) < 2.5);
    if (herd) { herd.grund += l.staerke ?? 5; continue; }
    stellen.dazu({ p, m: l, schein: { st: l.schein ?? (l.staerke ?? 5) * (/^#[a-f0-9]{2}[0-3]/i.test(l.farbe || '') ? 0.12 : l.innen ? 1.7 : 1.5), weite: (l.weite ?? 12) * 0.8, farbe: l.farbe || '#ff9a4a', hoch: 0, innen: l.innen } });
  }
  else for (const l of D.marker.lichter || []) {
    const L = new T.PointLight(l.farbe || '#ff8a3c', l.staerke ?? 5, l.weite ?? 12, 1.6);
    L.position.fromArray(l.p);
    gruppe.add(L); lichter.push({ L, grund: L.intensity, saat: lichter.length * 2.3, m: l });
  }
  for (const l of D.marker.laternen) {
    const K = feuerKoerper('flamme', { palette: 'feuer', rauch: 0, tempo: 1.2, saat: flammen.length * 0.7, radius: 0.03, hoehe: 0.09, schritte: 10 });
    K.gruppe.position.fromArray(l.p); gruppe.add(K.gruppe); flammen.push(K);
    if (l.art === 'laterne') stellen.dazu({ p: new T.Vector3().fromArray(l.p), gr: 0.1, schein: { st: 1.7, weite: 5, hoch: 0 } });
  }

  // Insel 7 steht direkt am Höllentor: die Säule wirft Schein auf den Chor und Funken (geht mit ihr aus)
  if (D.marker.saeule?.breiten) { const p = D.marker.saeule.p; stellen.dazu({ p: new T.Vector3(p[0], p[1], p[2]), m: D.marker.saeule, funken: 11, schein: { st: 11, weite: 15, farbe: '#ff4522', hoch: 2.2, innen: true } }); }
  stellen.fertig();
  const saeule = D.marker.saeule ? new Hoellentor(gruppe, D.marker.saeule, stufe === 'hoch') : null;
  const gluten = D.marker.feuer.filter(f => f.art === 'leuchtfeuer').map(f => Object.assign(glutBauen(gruppe, f.p), { m: f }));
  let deko = null;   // Lichtung (Bodennebel-Karten drehen sich mit)
  const uhrKamera = new T.Vector3();   // letzter Ort der Kamera (Irrlicht: nah daran blasser)
  const ausrichten = (kp) => {
    uhrKamera.copy(kp);
    deko?.ausrichten(kp);
    saeule?.ausrichten(kp);
    for (const g of gluten) g.lookAt(kp);
    BEUTE?.ausrichten(kp);
    SPRENG?.ausrichten(kp);
  };
  const M = D.marker;
  deko = lichtungBauen(gruppe, M.lichtung, stufe);
  const spawns = M.spawns.map(s => ({ p: new T.Vector3(...s.p), blick: s.blick, ab: s.ab, oben: s.oben }));
  // Testkampf (Wellen) gibt es auf der Story-Insel nicht: Radius 0, die Lichtung gehört dem Verwundeten. zumKampf landet dort.
  const kp = M.kampfplatz, kampfplatz = { mitte: new T.Vector3(...kp.mitte), radius: 0 };
  kampfplatz.eingang = new T.Vector3(kampfplatz.mitte.x, kampfplatz.mitte.y, kampfplatz.mitte.z - kp.radius - 2.6);

  // Irrlicht: Insel 1 vom Lagerfeuer den Waldweg entlang bis ans Südufer der Furt, Insel 2 über die Trittsteine bis vors Friedhofstor
  const uebergaenge = uebergaengeBauen(M);
  gruppe.userData.uebergaenge = uebergaenge;
  const beute = BEUTE = beuteBauen(gruppe, welt, M);
  gruppe.userData.beute = beute;
  const spreng = SPRENG = sprengBauen(gruppe, welt, M);
  gruppe.userData.spreng = spreng;
  const streifen = M.strahlen ? new Lichtstreifen(gruppe, M.strahlen, hoehe) : null;   // Insel 13
  const irrlicht = M.irrlicht?.length > 1 ? new Irrlicht(gruppe, M.irrlicht, { stufe }) : null;
  let heldRef = null;
  const figurenListe = [];
  gruppe.userData.figuren = figurenListe; gruppe.userData.irrlicht = irrlicht;   // für Prüfskripte
  // 2D-Figuren: Bildkarten für ferne Leute (benannte Figuren ab NAH, die Menge im Lager), dazu ein kleiner Vorrat echter 3D-Figuren,
  // der die nächsten aus der Menge übernimmt
  const NAH = stufe === 'hoch' ? 30 : stufe === 'mittel' ? 22 : 16, VORRAT = stufe === 'hoch' ? 8 : stufe === 'mittel' ? 5 : 3;
  // aus der Nähe nie eine Bildkarte: wer näher als IMMER steht, ist auf jeder Stufe eine 3D-Figur (am Feuer sitzen bis zu sechs beisammen)
  const IMMER = 9, HOECHSTENS = 8;
  let bilder = null, klinge = null;
  const menge = [], vorrat = [];
  gruppe.userData.menge = menge; gruppe.userData.vorrat = vorrat;
  const posieren = (k) => { for (let i = 0; i < 14; i++) k.bild(0.1, { tempo: 0, amBoden: true, steigt: false }); };
  const umfaerben = (v, art) => {
    const def = MENGE[art];
    v.k.gangSetzen({ stand: standVon(v.k, def.stand), gehen: 'Walk', laufen: 'Run' });
    v.art = art;
    if (v.neu) return;   // Figur 5.6: Kleidung ist fertig gemalt
    v.k.innen.traverse(o => {
      if (!o.isMesh) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const rolle = Object.keys(def.farben).find(r => (m.name || '').toLowerCase().includes(r));
        if (rolle) m.color?.set(def.farben[rolle]);
      }
    });
    if (def.waffe) waffeGeben(v.k, klinge);
    v.k.waffeZeigen(def.waffe ? [def.waffe] : []);
  };
  const bildfigurenBauen = async (vorlage, renderer, loader, vorbilder) => {
    const plaetze = mengePlan;
    const arten = [], weg = [];
    for (const f of figurenListe) if (!f.liegt) { posieren(f.k); arten.push({ name: 'npc:' + f.art, k: f.k }); }
    for (const art of [...new Set(plaetze.map(p => p.art))].filter(a => MENGE[a])) {
      const def = figurDef(art), vb = def && loader ? await vorbildHolen(vorbilder, vorlage, loader, def.datei) : null;
      const k = vb ? figurKlonen(vb, def, art) : vorlage.klon(MENGE[art].farben);
      k.gangSetzen({ stand: standVon(k, MENGE[art].stand), gehen: 'Walk', laufen: 'Run' });
      if (MENGE[art].waffe) { waffeGeben(k, klinge); k.waffeZeigen([MENGE[art].waffe]); }
      posieren(k);
      arten.push({ name: art, k });
      if (!vb) { (vorrat.length < VORRAT ? vorrat : weg).push({ k, art, f: null }); continue; }
      // Figuren 5.6 lassen sich nicht umfärben: je Art ein paar eigene Klone (teilen Geometrie, Bilder und Clips), höchstens VORRAT zugleich zu sehen
      vorrat.push({ k, art, f: null, neu: true });
      // genug für die größte Runde, in der dieselbe Art beieinander sitzt oder steht
      const P = plaetze.filter(p => p.art === art), runde = Math.max(...P.map(a => P.filter(b => Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) < IMMER * 1.5).length));
      for (let n = Math.min(P.length, Math.max(Math.ceil(VORRAT * 0.6), Math.min(4, runde))); n > 1; n--) {
        const z = figurKlonen(vb, def, art + '#' + n); z.gangSetzen({ stand: standVon(z, MENGE[art].stand), gehen: 'Walk', laufen: 'Run' });
        if (MENGE[art].waffe) { waffeGeben(z, klinge); z.waffeZeigen([MENGE[art].waffe]); }
        vorrat.push({ k: z, art, f: null, neu: true });
      }
    }
    if (!arten.length) return;
    // auf „leicht“ werfen die Figuren keinen echten Schatten: dort bleibt der weiche Fleck auch unter den 3D-Figuren
    bilder = new Bildfiguren(renderer, { schattenImmer: SCHATTEN_AB === 0 }).backen(arten);
    gruppe.userData.bilder = bilder;
    DURCHGANG.beimAbbau(() => bilder.entsorgen());   // gemalte Bilder (rund 95 MB) sieht das Aufräumen der Szene nicht
    // überzählige Aufnahme-Figuren wieder weg (Geometrie teilen sie mit dem Helden, nur die Materialien sind eigen)
    for (const w of weg) w.k.innen.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
    for (const v of vorrat) {
      v.k.huelle.visible = false; gruppe.add(v.k.huelle);
      v.k.innen.traverse(o => { if (!o.isMesh) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        o.boundingSphere = o.geometry.boundingSphere.clone(); o.boundingSphere.radius *= 1.35; o.frustumCulled = true;
        o.castShadow = SCHATTEN_AB > 0 && o.userData.wirft !== false; });
    }
    const karten = [];
    for (const f of figurenListe) if (!f.liegt) { f.karte = karten.length; karten.push({ art: 'npc:' + f.art, p: f.k.huelle.position.clone(), blick: f.blick0 }); }
    for (const pl of plaetze) {
      if (!MENGE[pl.art]) continue;
      const m = { ...pl, karte: karten.length, v: null, blick0: pl.blick };
      karten.push({ art: pl.art, p: pl.p, blick: pl.blick });
      menge.push(m);
      // niemand läuft durch die Menge: schmale Säule je Figur
      m.saeule = festeSaeule(welt, { x: pl.p[0], y: pl.p[1] + 0.9, z: pl.p[2] }, 0.9, 0.3); m.saeule.setCollisionGroups(GRUPPE_FIGUR);
    }
    bilder.setzen(karten, gruppe);
  };
  const figuren = async (vorlage, loader, renderer = null) => {
    heldRef = vorlage;
    if (M.npc && loader) klinge = await loader.loadAsync(KLINGE).then(g => g.scene, () => null);
    const vorbilder = new Map();   // Figuren 5.6 je Datei; alle zugleich laden
    const dateien = new Set([...Object.keys(M.npc || {}), ...(M.verwundeter || M.liegende ? ['verwundeter'] : []), ...(renderer ? mengePlan.map(p => p.art) : [])].map(a => figurDef(a)?.datei).filter(Boolean));
    if (loader && REGION.schnee) await geraetLaden(GERAET, loader);
    if (loader) await Promise.all([...dateien].map(d => vorbildHolen(vorbilder, vorlage, loader, d)));
    for (const [name, n] of Object.entries(M.npc || {})) {
      // eigener Körper (koerper: 'frau'): einmal laden, Clips vom Helden; fehlt er, bleibt der Klon des Helden
      const def = npcDef(name);
      let eigene = null;
      const fd = figurDef(name), vb = fd && vorbilder.get(fd.datei);
      if (vb) eigene = figurKlonen(vb, fd, name);
      else if (def?.koerper && loader) {
        try {
          eigene = await new Held().laden(loader, def.koerper, { kleidung: def.kleidung, rollen: def.farben, clips: vorlage.clips, groesse: def.groesse });
          eigene._fp = vorlage._fp; eigene._dt = vorlage._dt;
        } catch (e) { console.warn('Figur ' + name + ': eigener Körper fehlt, Klon des Helden', e); eigene = null; }
      }
      const f = figurBauen(vorlage, name, n.p, n.blick, gruppe, eigene, klinge);
      if (vb) stoffSetzen(f.k, standVon(f.k, def.stand || []));
      figurenListe.push(f);
      // stehende Leute (Wachen, Margarete): schmale Säule, sonst lief der Held in sie hinein (Video 16.12.); Boden-Suche und Kamera übergehen sie
      f.saeule = festeSaeule(welt, { x: n.p[0], y: n.p[1] + 0.9, z: n.p[2] }, 0.9, 0.28); f.saeule.setCollisionGroups(GRUPPE_FIGUR);
    }
    for (const V0 of [M.verwundeter, ...(M.liegende || [])]) {
      if (!V0) continue;
      const vb = vorbilder.get('verwundeter'), f = figurBauen(vorlage, V0.art || 'verwundeter', V0.p, V0.blick, gruppe, vb ? figurKlonen(vb, FIGUR[V0.art] || FIGUR.verwundeter, V0.art || '') : null);
      if (f.k.hat('Verwundet_Sitzen')) f.k.halte('Verwundet_Sitzen', { schleife: true, voll: true, ein: 0 });
      else f.k.halte('Tod_Rueckwaerts', { zeit: f.k.dauer('Tod_Rueckwaerts'), voll: true, ein: 0 });
      f.liegt = true; if (vb) { posieren(f.k); stoffSetzen(f.k); }
      figurenListe.push(f);
      if (V0.phiole) gruppe.add(phioleBauen(V0.phiole));
    }
    if (renderer) try { await bildfigurenBauen(vorlage, renderer, loader, vorbilder); } catch (e) { console.warn('2D-Figuren:', e); bilder = null; }
    for (const f of figurenListe) if (!f.liegt) f.takt = eigenerTakt(f.k);
  };
  const _hv = new T.Vector3();
  const SCHATTEN_AB = stufe === 'hoch' ? 35 : stufe === 'mittel' ? 20 : 0, SICHT_AB = stufe === 'hoch' ? 140 : stufe === 'mittel' ? 100 : 70;
  // Menge: alle 0,25 s die nächsten (bis VORRAT, innerhalb NAH) an die 3D-Figuren aus dem Vorrat geben, die übrigen als Karte
  let mengeTakt = 0;
  gruppe.userData.mengeFort = () => { for (const m of menge) { m.fort = true; if (m.karte != null) bilder?.zeigen(m.karte, false); m.saeule?.setEnabled(false); } mengeTakt = 0; };   // die Leute sind gegangen (feldzug/fjord.js)
  const mengeBild = (dt, hp) => {
    mengeTakt -= dt;
    if (mengeTakt <= 0) {
      mengeTakt = 0.25;
      for (const m of menge) m.ab = Math.hypot(m.p[0] - hp.x, m.p[2] - hp.z);
      const nahe = menge.filter(m => !m.fort && m.ab < NAH + (m.v ? 2 : 0)).sort((a, b) => a.ab - b.ab).filter((m, i) => i < VORRAT || (i < HOECHSTENS && m.ab < IMMER));
      for (const v of vorrat) if (v.f && !nahe.includes(v.f)) { bilder.zeigen(v.f.karte, !v.f.fort); v.f.v = null; v.f = null; v.k.huelle.visible = false; }
      for (const m of nahe) {
        if (m.v) continue;
        const v = vorrat.find(x => !x.f && x.art === m.art) || vorrat.find(x => !x.f && !x.neu);
        if (!v) continue;
        if (v.art !== m.art) umfaerben(v, m.art);
        v.f = m; m.v = v; m.blick = m.blick0;
        v.k.huelle.position.fromArray(m.p); v.k.huelle.rotation.y = m.blick; v.k.huelle.visible = true; v.takt = eigenerTakt(v.k); stoffSetzen(v.k);
        bilder.zeigen(m.karte, false);
      }
    }
    for (const v of vorrat) {
      if (!v.f) continue;
      const m = v.f, dx = hp.x - m.p[0], dz = hp.z - m.p[2];
      // wer steht, schaut sich nach dem Helden um, wer sitzt, bleibt beim Feuer
      if (!m.art.startsWith('sitzt')) {
        const ziel = Math.hypot(dx, dz) < 6 ? Math.atan2(dx, dz) : m.blick0, wd = Math.atan2(Math.sin(ziel - m.blick), Math.cos(ziel - m.blick));
        m.blick += Math.max(-1.6 * dt, Math.min(1.6 * dt, wd));
        v.k.huelle.rotation.y = m.blick;
      }
      // ab 8 m bewegt sich die Figur nur jedes zweite Bild, das spart die Rechenzeit für die zusätzlichen Figuren wieder ein
      v.acc = (v.acc || 0) + dt;
      if (m.ab > 8 && v.acc < 0.03) continue;
      v.k.bild(v.acc * (v.takt || 1), { tempo: 0, amBoden: true, steigt: false }); v.acc = 0;
    }
  };
  const figurenBild = (dt) => {
    const hp = heldRef?.huelle?.position;
    for (const f of figurenListe) {
      if (hp && !f.liegt && !f.lage) {   // lage: läuft selbst (feldzug/helfer.js)
        // in 7 m Nähe langsam zum Helden drehen, sonst zurück in die eigene Richtung
        const dx = hp.x - f.k.huelle.position.x, dz = hp.z - f.k.huelle.position.z, d = Math.hypot(dx, dz);
        const ziel = d < 7 ? Math.atan2(dx, dz) : f.blick0, wd = Math.atan2(Math.sin(ziel - f.blick), Math.cos(ziel - f.blick));
        f.blick += Math.max(-1.6 * dt, Math.min(1.6 * dt, wd));
        f.k.huelle.rotation.y = f.blick;
      }
      // Nähe bestimmt den Aufwand: Schatten nur nah, Animation fern seltener, ganz fern gar nicht gezeichnet
      const ab = hp ? _hv.copy(f.k.huelle.position).distanceTo(hp) : 0;
      const schatten = ab < SCHATTEN_AB;
      if (schatten !== f.schatten) { f.schatten = schatten; f.k.innen.traverse(o => { if (o.isMesh) o.castShadow = schatten && o.userData.wirft !== false; }); }
      // mit Bildkarte: nah die 3D-Figur, fern die Karte (2 m Spielraum, damit es an der Grenze nicht flackert)
      if (bilder && f.karte != null) {
        const nah = ab < NAH + (f.k.huelle.visible ? 2 : 0);
        f.k.huelle.visible = nah; bilder.zeigen(f.karte, !nah);
      } else f.k.huelle.visible = ab < SICHT_AB;
      f.acc = (f.acc || 0) + dt;
      if (f.k.huelle.visible && (ab < 25 || f.acc > (ab < 60 ? 0.1 : 0.25))) { f.k.bild(f.acc * f.takt, f.lage || { tempo: 0, amBoden: true, steigt: false }); f.nach?.(f.acc); f.acc = 0; }   // nach: Gesten im Gespräch (feldzug/)
    }
    if (bilder && menge.length && hp) mengeBild(dt, hp);
    irrlicht?.bild(dt, hp || null, uhrKamera, imKampf);
    uebergaenge?.bild(dt, hp || null, imKampf, uhrKamera);
    beute?.bild(dt, hp || null);
    spreng?.bild(dt, hp || null);
    streifen?.bild(dt);
  };

  const schneefall = STIMMUNG?.schneefall ? new Schneefall(gruppe, { leicht: klein, menge: STIMMUNG.schneefall, ...STIMMUNG.flocken }) : null;   // Region 3, Asche in manchen Nächten
  let zeit = 0;
  const schritt = (dt) => {
    zeit += dt;
    figurenBild(dt);
    schneefall?.bild(dt, innen?.drin);
    bewuchs.schritt(dt, heldRef?.huelle?.position);
    deko?.bild(dt);
    for (const K of flammen) { K.U.zeit.value += dt; if (K.m) { K.gruppe.visible = K.m.an > 0.02; if (K.gruppe.visible) K.gruppe.scale.setScalar(0.35 + 0.65 * K.m.an); } }
    stellen.schritt(dt, uhrKamera);
    for (const l of lichter) l.L.intensity = l.grund * (l.m?.an ?? 1) * (0.86 + 0.09 * Math.sin(zeit * 7.3 + l.saat) + 0.05 * Math.sin(zeit * 17.1 + l.saat * 3));
    saeule?.schritt(dt);
    for (const g of gluten) g.material.opacity = (g.m.an ?? 1) * (0.62 + 0.1 * Math.sin(zeit * 6.1) + 0.05 * Math.sin(zeit * 13.7));
  };
  const bild = (dt, kampf = false) => { bildExtern = true; imKampf = kampf; schritt(dt); };

  // Innenräume (Insel 5, Krypta): marker.drinnen [{ x0, x1, z0, z1, oben, ego, eng }]. Wer darin unter oben + 0,3 steht, sieht in der Ego-Sicht
  // (drin); drinnen 0 … 1 dunkelt Himmel und Sonne ab, weich bis 1,6 m unter oben (start.js, wie die Krypta der Lichtung)
  // Handlicht (15.12.: auf „leicht“ gibt es keine Punktlichter der Insel, die Krypta war schwarz): warmes Licht knapp über dem Kopf des
  // Helden, flackert leicht, nur drinnen an. Es bleibt immer in der Szene (gleiche Lichterzahl, beim Betreten wird nichts neu gebaut).
  // marker.handlicht: Insel 25 leuchtet kalt und weiter. hinten 0 … 1: so weit rückt es vom Kopf zur Kamera, damit Bögen und Nischen, die
  // zu ihr zeigen, Licht bekommen statt schwarz zu bleiben; fuell: Grundlicht, unter das es innen nie fällt, auch nachts nicht (start.js); abfall klein: nahe Wände brennen nicht aus
  const hand = { farbe: '#ffb36b', staerke: 1, weite: 14, hinten: 0, fuell: 0, abfall: 1.3, ...M.handlicht };
  const handlicht = M.drinnen?.length ? new T.PointLight(hand.farbe, 0, hand.weite, hand.abfall) : null;
  if (handlicht) gruppe.add(handlicht);
  const HANDLICHT = (stufe === 'leicht' ? 7 : 4) * hand.staerke;
  let flacker = 0;
  const innen = M.drinnen?.length ? {
    drinnen: 0, zu: 0, drin: false, eng: false, blind: null, dunkel: stufe === 'leicht' ? 0.7 : 0.85, fuell: hand.fuell, licht: handlicht,
    bild(dt, fuss, auge = null) {
      let ziel = 0, zu = 0, drin = false, eng = false;
      for (const r of M.drinnen) {
        if (fuss.x < r.x0 || fuss.x > r.x1 || fuss.z < r.z0 || fuss.z > r.z1 || fuss.y > r.oben + 0.3) continue;
        if (r.first && fuss.y > r.first.y - Math.abs(fuss.z - r.first.z) * r.first.neigung - 0.9) continue;   // first { y, z, neigung }: Satteldach, wer obendrauf steht, ist draußen (Insel 24)
        if (r.ego !== false) drin = true;   // hohe Räume (Insel 14): dunkel, aber die Kamera bleibt hinter dem Helden
        if (r.eng) eng = true;               // niedrige Gänge (Insel 5): Zauber und Kamerafahrten bleiben zwischen den Wänden (kam.eng)
        const tief = Math.min(1, Math.max(0, (r.oben - fuss.y + 0.1) / 1.6)); if (r.zu) zu = Math.max(zu, tief);   // zu: hier scheint nie die Sonne, auch wenn hell steigt (die Schatten reichen nicht durch den ganzen Raum)
        ziel = Math.max(ziel, tief * (1 - 0.55 * (M.hell || 0)));   // hell 0 … 1: brennende Leuchter (kampf/hospiz.js)
      }
      this.drin = drin; this.eng = eng;
      // marker.blind [{ x0, x1, z0, z1, oben, rand, y1 }]: von hier sieht man nicht hinaus, also Gelände, Wald und Friedhof gar nicht erst zeichnen
      const blind = (M.blind || []).find(r => fuss.x > r.x0 && fuss.x < r.x1 && fuss.z > r.z0 && fuss.z < r.z1 && fuss.y < r.oben) || null;
      if (blind !== this.blind) {
        this.blind = blind;
        SICHT.nurIn(blind && { x0: blind.x0 - 2, x1: blind.x1 + 2, z0: blind.z0 - 2, z1: blind.z1 + blind.rand, y1: blind.y1 });
        for (const o of DRAUSSEN) o.visible = !blind;
        if (saeule) saeule.blind = !!blind;
      }
      this.drinnen += (ziel - this.drinnen) * (1 - Math.exp(-dt / 0.45)); this.zu += (zu - this.zu) * (1 - Math.exp(-dt / 0.45));
      flacker += dt;
      handlicht.position.set(fuss.x, fuss.y + 2.05, fuss.z); if (hand.hinten && auge) handlicht.position.lerp(auge, hand.hinten);
      handlicht.intensity = HANDLICHT * this.drinnen * (0.9 + 0.06 * Math.sin(flacker * 7.1) + 0.04 * Math.sin(flacker * 16.3));
    },
  } : null;

  gruppe.updateMatrixWorld(true);
  return {
    gruppe, plattformen: [], parkour: null, puppen: [], kampfplatz, spawns, wald, boden,
    // Gegner-Gruppen der Insel (gegner.js): marker.gruppen [{ art, radius, wiederkehr, ausloeser, plaetze: [{ art?, p, blick, liegt, wasser, deckung }] }].
    // Alte Form Insel 1: gruppe1 = drei bewegte Leiber am Waldweg, lauern bis der Held auf 14 m heran ist, kehren nach 60 s ohne Helden
    // wieder; zwei liegen wie Tote am Weg und stehen erst auf, wenn der Held kommt; der mittlere steht und schwankt
    gegnerGruppen: M.gruppen ? M.gruppen.map(G => ({ staerke: REGION.gegner?.[INSEL], ...G, plaetze: G.plaetze.map(pl => ({ ...pl })) }))
      : M.gruppe1 ? [{ art: 'leib', radius: 14, wiederkehr: 60, plaetze: M.gruppe1.map((p, i) => ({ ...p, liegt: i !== 1 })) }] : [],
    marker: M, bild, figuren, innen, beute, spreng, stellen,
    rituale: D.teile.filter(t => t.art === 'ritualkreis' || t.art === 'k_ritual').map(t => ({ p: new T.Vector3(t.x, t.y, t.z), r: (t.art === 'k_ritual' ? 2.1 : 3.4) * (t.gr || 1) })),
    uebergang: uebergaenge,   // start.js: gemeinsam führt der Ersteller (darf, beiWechsel, folgen)
  };
}
