// Himmel, Luft und Himmelslicht aus einem Guss: Himmel, Nebel und Spiegelungen rechnen mit derselben Funktion (himmelGrund), darum
// verschwimmt die Ferne nahtlos im Himmel, und der Dunst leuchtet dort, wo Sonne oder Mond stehen.
//
// Die Kuppel wird NACH allen festen Teilen gezeichnet (ganz hinten in der Tiefe): Bildpunkte, vor denen etwas steht, kosten nichts.
// Der frühere Hintergrund von three.js lag zuerst im ganzen Bild und wurde dann übermalt.
// Werte setzt tageszeit.js je Bild, die Grundfarbe je Insel steckt schon darin.
import * as T from 'drei';

const TSL = T.TSL;
const { uniform: u0, renderGroup, texture, vec3, vec4, float, mix, dot, exp, sqrt, max, min, smoothstep, normalize, length,
  positionGeometry, positionWorld, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, normalWorld, reflectVector, roughness } = TSL;
// Werte je Bild (renderGroup): in der Objekt-Gruppe bekämen unbewegte Teile (Kulisse) neue Werte nur bei eigener Änderung (WebGPU, 15.12.)
const uniform = v => u0(v).setGroup(renderGroup);

export const LUFT = {
  gestirn: uniform(new T.Vector3(0.5, 0.6, -0.6)),    // Richtung zur Sonne, nachts zum Mond
  horizont: uniform(new T.Color('#b9c0c4')), zenit: uniform(new T.Color('#5f7488')),
  schein: uniform(new T.Color('#ffd9a0')),            // Licht im Dunst rund um Sonne oder Mond (schon mit Stärke)
  wolkeHell: uniform(new T.Color('#d8d2c8')), wolkeDunkel: uniform(new T.Color('#6d747a')),
  bedeckt: uniform(0.62), wind: uniform(new T.Vector2()), sterne: uniform(0), mond: uniform(0), blut: uniform(0),   // blut: Blutmond der heimgesuchten Inseln, größer und rot (feldzug/heim.js)
  sicht: uniform(170),                                // Meter, nach denen gut 60 % der Farbe Dunst sind
  deckel: uniform(0.94),                              // ganz ferne Berge bleiben als Schattenriss
  talBoden: uniform(-2), talHoehe: uniform(4), talDichte: uniform(0), zeit: uniform(0),
  morgen: uniform(0),                                 // Insel 26: 0 … 1, die Sonne kommt über den Rand (tageszeit.js)
  scheibe: uniform(1),                                // 0: die Sonne bleibt unter dem Horizont, nur ihr Schein steht im Dunst (Polarnacht)
  nord: uniform(0), nordUnten: uniform(new T.Color('#3fe08a')), nordOben: uniform(new T.Color('#4f3f9c')),   // Nordlicht: Stärke, Farbe am Saum und in den Strahlen
};

let wolkenT = null;
function wolkenTextur() {
  if (wolkenT) return wolkenT;
  wolkenT = new T.TextureLoader().load(new URL('../texturen/wolken.webp', import.meta.url).href);
  wolkenT.wrapS = wolkenT.wrapT = T.RepeatWrapping; wolkenT.colorSpace = T.NoColorSpace;
  return wolkenT;
}

// Himmel ohne Wolken in Richtung dir (Länge 1): dichter, heller Dunst am Horizont, oben tief; dazu der Schein um das Gestirn
export const himmelGrund = dir => {
  const dunst = exp(max(dir.y, 0).mul(-4.2));
  const s = max(dot(dir, LUFT.gestirn), 0), s2 = s.mul(s), s4 = s2.mul(s2), s8 = s4.mul(s4), s32 = s8.mul(s8).mul(s8).mul(s8);
  return mix(LUFT.zenit, LUFT.horizont, dunst).add(LUFT.schein.mul(s4.mul(0.22).add(s32.mul(0.5))).mul(dunst.mul(0.6).add(0.4)));
};

// ---------- Nordlicht ----------
// Drei Vorhänge, die ringsum stehen, am kräftigsten im Norden (−z): ein scharfer, gewellter Saum, darüber Strahlen, die nach oben ausbleichen.
// Alles über den Winkel um die Hochachse gerechnet (ganze Kacheln je Umlauf, darum ohne Naht), je Vorhang drei Abfragen im gebackenen Rauschen.
const VORHANG = [{ hoch: 0.20, welle: 0.30, mal: 2, strahl: 0.26, kraft: 0.52, tempo: 0.0032 }, { hoch: 0.36, welle: 0.40, mal: 3, strahl: 0.24, kraft: 0.34, tempo: -0.0024 }, { hoch: 0.12, welle: 0.16, mal: 4, strahl: 0.13, kraft: 0.30, tempo: 0.0045 }];
export const nordlicht = (dir, zahl = 3) => {
  const W = wolkenTextur(), az = TSL.atan(dir.x, dir.z).div(Math.PI * 2).toVar(), t = LUFT.zeit, hol = (u, v) => texture(W, TSL.vec2(u, v)).level(0).r;
  const nord = smoothstep(0.75, -0.55, dir.z).mul(0.85).add(0.15);
  let summe = vec3(0);
  for (const [i, V] of VORHANG.slice(0, zahl).entries()) {
    const n = hol(az.mul(V.mal).add(t.mul(V.tempo)), 0.13 + i * 0.31).toVar(), saum = n.sub(0.5).mul(V.welle).add(V.hoch), hoch = dir.y.sub(saum).toVar();
    // Strahlen: breite Falten, darin feinere; nur so viel Unterschied, dass es Schleier bleiben und keine Striche werden
    const falte = az.mul(V.mal).add(n.mul(0.35)), fein = hol(falte.mul(5).sub(t.mul(V.tempo * 3)), 0.47 + i * 0.23).mul(0.76).add(hol(falte.mul(17).sub(t.mul(V.tempo * 5)), 0.09 + i * 0.27).mul(0.24)).toVar(), maske = smoothstep(0.34, 0.66, hol(az.mul(V.mal).add(0.31 * i).sub(t.mul(V.tempo * 0.7)), 0.81 - i * 0.2));
    const lang = fein.mul(1.7).sub(0.25).max(0.15).mul(V.strahl), licht = smoothstep(-0.035, 0.03, hoch).mul(exp(max(hoch, 0).div(lang).negate())).mul(smoothstep(0.22, 0.85, fein).mul(0.95).add(0.24)).mul(maske).mul(V.kraft);
    summe = summe.add(mix(LUFT.nordUnten, LUFT.nordOben, smoothstep(0.03, V.strahl * 1.5, hoch)).mul(licht));
  }
  return summe.mul(nord).mul(LUFT.nord);
};

// ---------- Nebel ----------
// Luftperspektive (Farbe der Himmelsrichtung, in die man schaut) plus Taldunst, der mit der Höhe dünner wird und in Schwaden zieht.
// Ein Knoten für alle Karten: ein neuer Nebel-Knoten baute alle Shader neu, darum wechseln nur die Werte in LUFT.
export function nebelKnoten() {
  const v = positionWorld.sub(cameraPosition), d = length(v).toVar(), dir = v.div(max(d, 0.001));
  const a = d.div(LUFT.sicht);
  const weit = a.mul(sqrt(a));
  // Taldunst: Dichte exp(−Höhe über dem Talboden), über den Sehstrahl gemittelt (Mitte zwischen Kamera und Punkt)
  const mitte = min(positionWorld.y, positionWorld.y.add(cameraPosition.y).mul(0.5)).sub(LUFT.talBoden);
  const p = positionWorld.xz, t = LUFT.zeit;
  const schwaden = p.x.mul(0.071).add(t.mul(0.11)).sin().mul(p.y.mul(0.059).sub(t.mul(0.07)).sin())
    .add(p.x.mul(0.023).sub(p.y.mul(0.031)).add(t.mul(0.05)).sin().mul(0.6)).mul(0.45).add(1);
  const tal = exp(max(mitte, 0).div(LUFT.talHoehe).negate()).mul(d).mul(LUFT.talDichte).mul(schwaden);
  const f = min(exp(weit.add(tal).negate()).oneMinus(), LUFT.deckel);
  nebelAnteil = f;
  return TSL.fog(himmelGrund(vec3(dir.x, max(dir.y, 0), dir.z)), f);
}
// Leuchtendes (additiv) wird im Nebel nur schwächer. Die Nebelfarbe obendrauf zeichnete ein helles Rechteck um jede Bildkarte.
let nebelAnteil = null;
const nebelNormal = T.NodeMaterial.prototype.setupFog;
T.NodeMaterial.prototype.setupFog = function (builder, aus) {
  if (this.blending !== T.AdditiveBlending || !nebelAnteil || !builder.fogNode) return nebelNormal.call(this, builder, aus);
  const v = vec4(aus).toVar(); return vec4(v.rgb.mul(nebelAnteil.oneMinus()), v.a);
};

// ---------- Himmelslicht ----------
// Wie HemisphereLight, dazu zwei Dinge, die ohne Umgebungsbild fehlten: Flächen zum Gestirn hin bekommen Licht aus dem hellen Dunst
// (seite), und jedes Material spiegelt den Himmel schwach mit (nasser Boden glänzt, Eisen ist nicht mehr schwarz).
class HimmelslichtKnoten extends T.HemisphereLightNode {
  static get type() { return 'HimmelslichtKnoten'; }
  constructor(licht = null) {
    super(licht);
    this.seite = uniform(new T.Color()); this.staerke = uniform(1);
  }
  update(frame) {
    super.update(frame);
    this.seite.value.copy(this.light.seite).multiplyScalar(this.light.intensity);
    this.staerke.value = this.light.intensity / Math.max(1e-4, this.light.voll);
  }
  setup(builder) {
    super.setup(builder);
    const zu = dot(normalWorld, normalize(vec3(LUFT.gestirn.x, 0.25, LUFT.gestirn.z))).mul(0.5).add(0.5);
    builder.context.irradiance.addAssign(this.seite.mul(zu.mul(zu)));
    // Schattenseiten: ein Streif Himmelslicht quer zur Sonne, sonst verlieren Pfeiler, Laibungen und Fugen dort jede Form
    const quer = dot(normalWorld, normalize(vec3(LUFT.gestirn.z.negate(), 0.45, LUFT.gestirn.x))).mul(0.5).add(0.5);
    builder.context.irradiance.mulAssign(mix(0.5, 1.4, quer));
    // Spiegelung: Boden unten, Himmel oben, je rauer desto weicher der Übergang
    const R = reflectVector, weich = roughness.mul(0.75).add(0.04);
    const oben = smoothstep(weich.negate(), weich, R.y);
    const himmel = mix(LUFT.horizont, LUFT.zenit, max(R.y, 0).mul(1.3).min(1)).mul(0.8);
    const s = max(dot(R, LUFT.gestirn), 0), s2 = s.mul(s), glanz = mix(s2.mul(s2).mul(s2).mul(s2), s2, roughness);
    const spiegel = mix(this.groundColorNode.mul(1 / Math.PI), himmel.add(LUFT.schein.mul(glanz).mul(0.45)).mul(this.staerke), oben);
    builder.context.radiance.addAssign(spiegel);
  }
}
export class Himmelslicht extends T.HemisphereLight {
  constructor(...a) {
    super(...a);
    this.seite = new T.Color(0, 0, 0);
    this.voll = this.intensity;       // volle Stärke der Tageszeit: wird es drinnen dunkler (Krypta), dunkelt die Spiegelung mit
  }
}
Himmelslicht.registerNode(HimmelslichtKnoten);

// ---------- Laub, Gras, Farn: Gegenlicht scheint durch ----------
// material: MeshStandardNodeMaterial mit map. Sonst bleibt alles, wie es ist; mehrfacher Aufruf schadet nicht.
export const LAUBTON = uniform(new T.Color(1, 1, 1));       // Eigenfarbe des Laubs: nachts gedämpft, sonst steht es im Mondlicht wie beschneit
export const GEGENLICHT = uniform(new T.Color(0, 0, 0));   // Farbe × Stärke der Sonne (nachts des Monds), dunkelt drinnen mit ab
const DURCHSCHEINEND = new WeakSet();
// Der Randglanz glatter Flächen gilt für raue nicht: Stein, Erde und Holz glänzten bei flachem Blick gegen das Licht weiß wie Schnee
const rauerRand = rau => mix(float(1), float(0.22), smoothstep(0.45, 0.85, rau));
T.MeshStandardNodeMaterial.prototype.setupSpecular = function () {
  const { specularColor, specularColorBlended, specularF90, diffuseColor, metalness, roughness } = T.TSL, grund = vec3(0.04);
  specularColor.assign(grund); specularColorBlended.assign(mix(grund, diffuseColor.rgb, metalness)); specularF90.assign(mix(rauerRand(roughness), 1, metalness));
};
// Laub und Halme noch matter: ihre Normalen zeigen alle nach oben, der Glanz träfe jede Fläche gleich
function mattesLaub() { const { specularColor, specularColorBlended, specularF90 } = T.TSL; specularColor.assign(vec3(0.02)); specularColorBlended.assign(vec3(0.02)); specularF90.assign(0.12); }
export function laubLicht(material, { durch = 0.5 } = {}) {
  if (!material?.map || DURCHSCHEINEND.has(material)) return material;
  DURCHSCHEINEND.add(material);
  const blick = normalize(positionWorld.sub(cameraPosition));
  const gegen = max(dot(blick, LUFT.gestirn), 0), g2 = gegen.mul(gegen);
  const blatt = texture(material.map).rgb.mul(vec3(1.15, 1.05, 0.6));   // durchs Blatt wird das Licht wärmer
  material.setupSpecular = mattesLaub;
  material.colorNode = vec4(material.colorNode ?? T.TSL.materialColor).mul(vec4(LAUBTON, 1));
  material.emissiveNode = blatt.mul(GEGENLICHT).mul(g2.mul(g2).mul(0.5).add(g2.mul(0.1)).add(0.03)).mul(durch);
  return material;
}

// ---------- Kuppel, Mond, Sterne ----------
// Ecken als Richtungen von der Kamera aus, Tiefe ganz hinten; Lage und Matrix des Netzes spielen keine Rolle
const ganzHinten = richtung => {
  const p = cameraProjectionMatrix.mul(vec4(cameraViewMatrix.mul(vec4(richtung, 0)).xyz, 1));
  return vec4(p.xy, p.w.mul(0.999999), p.w);
};
const wolkenDecke = dir => {
  const eben = dir.xz.div(max(dir.y, 0).add(0.16));
  const uv = eben.mul(0.085).add(LUFT.wind);
  const W = wolkenTextur();
  const gross = texture(W, uv).r, fein = texture(W, uv.mul(3.1).add(LUFT.wind.mul(1.7))).r;
  const h = gross.mul(0.76).add(fein.mul(0.24));
  const dichte = smoothstep(LUFT.bedeckt.oneMinus(), LUFT.bedeckt.oneMinus().add(0.4), h);
  return { uv, h, gross, dichte };
};

// Ein Dreieck über das ganze Bild statt eines Würfels um die Kamera: Lag eine Würfelkante genau in der Bildmitte, rechnete die Tiefe an der
// Schnittkante (w = 0) falsch, und der Himmel deckte für ein Bild alles zu, was weiter weg war (Weißblitz)
const vollbild = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); return g; };

export class Himmel {
  constructor(szene) {
    const teil = (geo, mat, ordnung) => {
      const m = new T.Mesh(geo, mat);
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = ordnung; m.raycast = () => {}; m.name = 'himmel';
      szene.add(m); return m;
    };
    this.kuppel = teil(vollbild(), this.kuppelMaterial(), 9000);   // letztes der festen Teile
    this.sterne = teil(sternGeometrie(), this.sternMaterial(), -30);               // erste der durchsichtigen
    this.mond = teil(new T.PlaneGeometry(2, 2), this.mondMaterial(), -29);
  }

  kuppelMaterial() {
    const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, depthWrite: false, fog: false });
    m.vertexNode = vec4(positionGeometry.xy, 0.999999, 1);
    const strahl = TSL.varying(TSL.cameraWorldMatrix.mul(vec4(TSL.cameraProjectionMatrixInverse.mul(vec4(positionGeometry.xy, 1, 1)).xyz, 0)).xyz);
    m.colorNode = TSL.Fn(() => {
      const dir = normalize(strahl).toVar();
      const grund = himmelGrund(dir).toVar();
      const W = wolkenDecke(dir);
      // Rand zum Gestirn hin hell, abgewandte Seite dunkel: Dichte ein Stück weiter zum Licht vergleichen
      const zumLicht = texture(wolkenTextur(), W.uv.add(LUFT.gestirn.xz.mul(0.02))).r;
      const licht = W.gross.sub(zumLicht).mul(1.7).add(0.42).sub(W.dichte.mul(0.2)).clamp(0, 1);
      const nah = max(dot(dir, LUFT.gestirn), 0), n4 = nah.mul(nah).mul(nah).mul(nah);
      const wolke = mix(LUFT.wolkeDunkel, LUFT.wolkeHell, licht).add(LUFT.schein.mul(n4).mul(W.dichte.mul(-0.75).add(0.95)).mul(0.6));
      // Sonnenscheibe hinter dünnen Wolken, nachts nur der Mond (eigenes Netz)
      const scheibe = smoothstep(0.99955, 0.99985, dot(dir, LUFT.gestirn)).mul(LUFT.mond.oneMinus()).mul(LUFT.scheibe).mul(W.dichte.mul(0.85).oneMinus());
      const c = mix(grund.add(LUFT.schein.mul(scheibe).mul(9)), wolke, W.dichte.mul(smoothstep(0.015, 0.3, dir.y)).mul(0.94)).toVar();
      TSL.If(LUFT.nord.greaterThan(0.005).and(dir.y.greaterThan(0)), () => { c.addAssign(nordlicht(dir).mul(W.dichte.mul(-0.7).add(1))); });   // dünne Wolken davor
      return c;
    })();
    return m;
  }

  // Mond: Scheibe mit Meeren aus dem Wolkenrauschen, dünne Wolken ziehen davor
  mondMaterial() {
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    const RADIUS = 0.034;                                   // gut dreimal so groß wie echt: Nachtgotik
    const vor = LUFT.gestirn, rechts = normalize(vec3(vor.z.negate(), 0, vor.x)), hoch = TSL.cross(rechts, vor);
    m.vertexNode = ganzHinten(vor.add(rechts.mul(positionGeometry.x).add(hoch.mul(positionGeometry.y)).mul(LUFT.blut.mul(0.8).add(1).mul(RADIUS * 1.02))));
    const q = positionGeometry.xy, r = length(q);
    const meere = texture(wolkenTextur(), q.mul(0.12).add(0.31)).r.mul(0.7).add(texture(wolkenTextur(), q.mul(0.4)).r.mul(0.3));
    const W = wolkenDecke(normalize(vor.add(rechts.mul(q.x).add(hoch.mul(q.y)).mul(RADIUS))));
    const kugel = sqrt(max(float(1).sub(r.mul(r)), 0));
    m.colorNode = mix(vec3(1.0, 0.97, 0.9), vec3(0.62, 0.035, 0.02), LUFT.blut).mul(smoothstep(0.15, 0.75, meere).mul(0.62).add(0.38)).mul(kugel.mul(0.35).add(0.75)).mul(2.1);
    m.opacityNode = smoothstep(1.0, 0.955, r).mul(W.dichte.mul(0.9).oneMinus()).mul(LUFT.mond);
    return m;
  }

  sternMaterial() {
    const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending });
    m.vertexNode = ganzHinten(positionGeometry);
    const farbe = TSL.attribute('farbe', 'vec4');
    const dir = normalize(positionGeometry), W = wolkenDecke(dir);
    const funkeln = LUFT.zeit.mul(farbe.w.mul(3).add(1.5)).add(farbe.w.mul(40)).sin().mul(0.25).add(0.8);
    m.colorNode = farbe.rgb.mul(funkeln).mul(LUFT.sterne).mul(W.dichte.oneMinus()).mul(smoothstep(0.03, 0.3, dir.y));
    return m;
  }

  bild(dt) {
    LUFT.zeit.value = (LUFT.zeit.value + dt) % 7200;
    LUFT.wind.value.x = (LUFT.wind.value.x + dt * 0.0011) % 1; LUFT.wind.value.y = (LUFT.wind.value.y + dt * 0.0005) % 1;
    this.sterne.visible = LUFT.sterne.value > 0.01; this.mond.visible = LUFT.mond.value > 0.01;
  }
}

// Sterne als winzige Vierecke (WebGPU-Punkte sind immer nur einen Bildpunkt groß)
function sternGeometrie(anzahl = 900) {
  let saat = 1574; const zufall = () => ((saat = (saat * 16807) % 2147483647) / 2147483647);
  const pos = [], farbe = [], idx = [], d = new T.Vector3(), r = new T.Vector3(), h = new T.Vector3(), e = new T.Vector3();
  for (let i = 0; i < anzahl; i++) {
    const y = 0.04 + zufall() * 0.96, w = zufall() * Math.PI * 2, k = Math.sqrt(1 - y * y);
    d.set(Math.cos(w) * k, y, Math.sin(w) * k);
    r.set(-d.z, 0, d.x).normalize(); h.crossVectors(r, d);
    const glanz = Math.pow(zufall(), 5), gr = 0.0009 + 0.0013 * glanz, hell = 0.18 + 1.6 * glanz, warm = zufall(), takt = zufall();
    for (const [a, b] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
      e.copy(d).addScaledVector(r, a * gr).addScaledVector(h, b * gr); pos.push(e.x, e.y, e.z);
      farbe.push(hell * (0.8 + 0.2 * warm), hell * 0.9, hell * (1.05 - 0.25 * warm), takt);
    }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('farbe', new T.Float32BufferAttribute(farbe, 4)); g.setIndex(idx);
  return g;
}
