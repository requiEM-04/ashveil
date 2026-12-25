// 2D-Figuren (Bildkarten, 15.12.): Leute in der Ferne als Bild statt als 3D-Figur. Die Bilder entstehen beim Laden aus unseren
// eigenen Figuren (gleiche Kleidung, Farben, Haltung), keine gemalten Fremdbilder: jede Art aus 12 Richtungen, Farbe und
// Oberflächen-Richtung (Normale) getrennt. So fällt das Licht der Szene (Lagerfeuer, Mond, Laternen) wie auf eine echte Figur, und
// der Nebel legt sich darüber wie über alles andere. Im Spiel steht jede Figur als Karte, die sich um die Hochachse zur Kamera dreht;
// gezeigt wird das Bild der nächsten Richtung (Überblenden ließ auf halbem Weg Arme und Beine verschwinden). Alle Karten zusammen sind ein
// Zeichenaufruf, die weichen Flecken unter den Füßen ein zweiter; den Schatten der Sonne werfen die Karten über die Schattenkarte.
//
// Atlas: Spalte = Art, Zeile = Richtung. Richtung w zeigt die Figur, wie die Kamera sie aus dem Winkel w·30° (in Blickrichtung der
// Figur gemessen, gegen den Uhrzeigersinn von oben) sieht.
import * as T from 'drei';
import { LUFT } from './himmel.js?v=n0.124';

export const WINKEL = 12;
const KLEIN = globalThis.HANDY?.an ? HANDY.werte.karte : 1;   // Handy: der Bildschirm hat halb so viele Zeilen
const ZB = Math.round(96 * KLEIN), ZH = Math.round(170 * KLEIN);          // Pixel je Zelle; die Karten zeigen sich erst ab etwa 18 m, dort ist eine Figur höchstens ~90 px hoch
export const KB = 1.3, KH = 2.3;  // Kartengröße in m (Figur 1,78 m, Rand für Arme und Waffen)
const TIEF = 2.4;                 // m, Spanne der gespeicherten Tiefe um die Figurmitte
const TAU = Math.PI * 2;

export class Bildfiguren {
  constructor(renderer, { schattenImmer = false } = {}) {
    this.r = renderer;
    this.schattenImmer = schattenImmer;   // Bodenfleck auch, wenn die 3D-Figur übernimmt (wenn die keinen echten Schatten wirft)
    this.spalten = new Map();     // Art → Spalte
    this.farbe = null; this.normale = null;
    this.netz = null; this.schatten = null;
    this.liste = [];
  }

  // arten: [{ name, k }] mit k = Held (fertig in Pose). Die Figur wird kurz in eine eigene Szene gehängt und danach zurückgegeben.
  backen(arten) {
    const r = this.r, V = arten.length;
    if (!V) return this;
    const B = ZB * V, H = ZH * WINKEL;
    const ziel = (name, srgb) => {
      const t = new T.RenderTarget(B, H, { type: T.UnsignedByteType, depthBuffer: true, generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
      t.texture.name = name;
      t.texture.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
      return t;
    };
    this.farbe = ziel('bildfiguren_farbe', true);
    this.normale = ziel('bildfiguren_normale', false);
    this.V = V;

    const szene = new T.Scene();
    // Blick entlang −z über den ganzen Atlas: Figur i der Richtung w steht bei x = KB·(i + ½), y = KH·w. Jede Richtung wird ohne
    // Löschen dazugezeichnet (ohne Ausschnitt-Rechtecke, deren Ursprung je nach Grafik-Schnittstelle oben oder unten liegt).
    const kam = new T.OrthographicCamera(0, KB * V, KH * WINKEL, 0, 0.1, 30);
    kam.position.set(0, 0, 12); kam.updateMatrixWorld(true);

    // Materialien je Durchgang: Farbe ohne Licht (Grundfarbe mit Karte), Normale in Kamera-Richtungen als n·½ + ½ (roh, ohne
    // Farbraum-Umrechnung; das fertige MeshNormalNodeMaterial rechnet sie wie eine sRGB-Farbe um). In der Deckkraft der Normale
    // steckt die Tiefe (wie weit der Punkt vor oder hinter der Figurmitte liegt), in der Farbe schon die Verdeckung (Falten, Achseln).
    const { normalView, positionView, vec4, texture, float, mix, uv } = T.TSL;
    const tiefe = positionView.z.add(kam.position.z).div(TIEF).add(0.5).clamp(0, 1);
    const tausch = new Map();
    const ersatz = (m, art) => {
      let e = tausch.get(m);
      if (!e) {
        const schnitt = m.alphaTest || (m.transparent ? 0.5 : 0);
        const normale = new T.MeshBasicNodeMaterial({ alphaTest: schnitt, side: m.side, fog: false });
        normale.colorNode = vec4(normalView.mul(0.5).add(0.5), schnitt && m.map ? texture(m.map).a : float(1));
        normale.outputNode = vec4(normalView.mul(0.5).add(0.5), tiefe);
        const farbe = new T.MeshBasicNodeMaterial({ color: m.color || 0xffffff, map: m.map || null, alphaMap: m.alphaMap || null, alphaTest: schnitt, side: m.side, fog: false });
        if (m.aoMap && m.map) { const b = texture(m.map); farbe.colorNode = vec4(b.rgb.mul(mix(float(1), texture(m.aoMap, uv()).r, 0.75)), b.a); }
        e = { farbe, normale };
        tausch.set(m, e);
      }
      return e[art];
    };
    const merk = arten.map(({ k }) => ({ k, eltern: k.huelle.parent, p: k.huelle.position.clone(), d: k.huelle.rotation.y, sicht: k.huelle.visible }));
    const netze = [];
    arten.forEach(({ name, k }, i) => {
      this.spalten.set(name, i);
      szene.add(k.huelle);
      k.huelle.visible = true;
      k.huelle.position.set(KB * (i + 0.5), 0, 0);
      k.huelle.traverse(o => { if (o.isMesh) netze.push({ o, m: o.material, fc: o.frustumCulled }); });
    });
    // three rechnet jedes Skelett nur einmal je Bild nach; hier wird im selben Bild zwölfmal gedreht, also selbst nachrechnen
    const skelette = [...new Set(netze.filter(n => n.o.isSkinnedMesh).map(n => n.o.skeleton))];
    for (const n of netze) n.o.frustumCulled = false;

    const alt = { ziel: r.getRenderTarget(), auto: r.autoClear, farbe: r.getClearColor(new T.Color()), alpha: r.getClearAlpha() };
    try {
      r.setClearColor(0x000000, 0);
      r.autoClear = false;
      for (const t of [this.farbe, this.normale]) { r.setRenderTarget(t); r.clear(); }
      for (let w = 0; w < WINKEL; w++) {
        // Kamera steht relativ zur Figur bei w·30° → Figur um −w·30° gedreht
        arten.forEach(({ k }, i) => { k.huelle.position.set(KB * (i + 0.5), KH * w, 0); k.huelle.rotation.y = -w * TAU / WINKEL; k.huelle.updateMatrixWorld(true); });
        for (const sk of skelette) sk.update();
        for (const [t, art] of [[this.farbe, 'farbe'], [this.normale, 'normale']]) {
          for (const n of netze) n.o.material = Array.isArray(n.m) ? n.m.map(m => ersatz(m, art)) : ersatz(n.m, art);
          r.setRenderTarget(t);
          r.render(szene, kam);
        }
      }
    } finally {
      for (const n of netze) { n.o.material = n.m; n.o.frustumCulled = n.fc; }
      r.setRenderTarget(alt.ziel); r.autoClear = alt.auto; r.setClearColor(alt.farbe, alt.alpha);
      for (const m of merk) {
        m.eltern ? m.eltern.add(m.k.huelle) : szene.remove(m.k.huelle);
        m.k.huelle.position.copy(m.p); m.k.huelle.rotation.y = m.d; m.k.huelle.visible = m.sicht; m.k.huelle.updateMatrixWorld(true);
      }
      for (const e of tausch.values()) { e.farbe.dispose(); e.normale.dispose(); }
    }
    return this;
  }

  // liste: [{ art, p: [x, y, z] | Vector3, blick, gr = 1 }] → ein Netz für alle Karten, eins für die Bodenschatten.
  // Gibt die Nummern zurück (für zeigen()).
  setzen(liste, eltern) {
    const L = this.liste = liste.filter(f => this.spalten.has(f.art));
    const n = L.length;
    if (!n || !this.farbe) return [];
    const pos = new Float32Array(n * 12), ecke = new Float32Array(n * 8), uvs = new Float32Array(n * 8), daten = new Float32Array(n * 16), sicht = new Float32Array(n * 4).fill(1);
    const idx = new Uint32Array(n * 6);
    const E = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]];
    L.forEach((f, i) => {
      const p = Array.isArray(f.p) ? f.p : [f.p.x, f.p.y, f.p.z];
      for (let j = 0; j < 4; j++) {
        pos.set(p, (i * 4 + j) * 3);
        ecke.set(E[j], (i * 4 + j) * 2);
        uvs.set([E[j][0] + 0.5, E[j][1]], (i * 4 + j) * 2);
        daten.set([this.spalten.get(f.art), f.blick || 0, (i * 2.399) % TAU, f.gr || 1], (i * 4 + j) * 4);
      }
      idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('ecke', new T.BufferAttribute(ecke, 2));
    geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
    geo.setAttribute('daten', new T.BufferAttribute(daten, 4));
    this.sicht = new T.BufferAttribute(sicht, 1); this.sicht.setUsage(T.DynamicDrawUsage);
    geo.setAttribute('sicht', this.sicht);
    geo.setIndex(new T.BufferAttribute(idx, 1));
    geo.computeBoundingSphere(); geo.boundingSphere.radius += KH;
    const geoS = geo.clone(); geoS.setAttribute('sicht', this.sicht); geoS.boundingSphere = geo.boundingSphere.clone();

    this.netz = new T.Mesh(geo, this.material());
    this.netz.name = 'bildfiguren'; this.netz.castShadow = true; this.netz.receiveShadow = true;
    this.schatten = new T.Mesh(geoS, this.schattenMaterial());
    this.schatten.name = 'bildfiguren_schatten'; this.schatten.renderOrder = 1;
    eltern.add(this.netz, this.schatten);
    return L.map((_, i) => i);
  }

  material() {
    const { attribute, cameraPosition, cameraViewMatrix, cameraProjectionMatrix, positionView, positionWorld, vec2, vec3, vec4, atan, sin, cos, floor, fract, mod, texture, time, varying, max, uv } = T.TSL;
    const mitte = attribute('position', 'vec3'), ecke = attribute('ecke', 'vec2'), daten = attribute('daten', 'vec4'), sicht = attribute('sicht', 'float');
    // Winkel der Kamera, von der Figur aus gesehen (0 = Kamera auf +z, π/2 = auf +x); alle vier Ecken rechnen mit der Mitte, so bleibt
    // der Wert über die Karte gleich
    const d = cameraPosition.xz.sub(mitte.xz);
    const a = atan(d.x, d.y), ca = cos(a), sa = sin(a);
    const gr = daten.w.mul(sicht);
    const atem = sin(time.mul(1.25).add(daten.z)).mul(0.004).add(1);   // kaum sichtbares Atmen, damit die Menge nicht erstarrt
    const lage = g => { const b = ecke.x.mul(KB).mul(g); return vec3(mitte.x.add(ca.mul(b)), mitte.y.add(ecke.y.mul(KH).mul(g).mul(atem)), mitte.z.sub(sa.mul(b))); };
    const m = new T.MeshStandardNodeMaterial({ name: 'bildfiguren', roughness: 0.82, metalness: 0, alphaTest: 0.5, shadowSide: T.DoubleSide });
    m.positionNode = lage(gr);
    // Im Schattenbild ist die Sonne die Kamera: die Karte dreht sich von selbst zu ihr und wirft den richtigen Umriss, alle zusammen
    // in einem Aufruf. Auf „leicht“ haben die 3D-Figuren keinen eigenen Schatten, dort wirft die Karte ihn auch für sie.
    m.castShadowPositionNode = lage(this.schattenImmer ? daten.w : gr);
    m.receivedShadowPositionNode = positionWorld.add(LUFT.gestirn.mul(0.8));   // sonst läge die halbe Karte im eigenen Schatten
    const kf = varying(fract(a.sub(daten.y).div(TAU)).mul(WINKEL), 'v_bfWinkel');
    const dreh = varying(vec2(ca, sa), 'v_bfDreh');
    const spalte = varying(daten.x, 'v_bfSpalte');
    const k = mod(floor(kf.add(0.5)), WINKEL);
    // Bild-Koordinaten wie bei WebGPU (v = 0 oben, three bildet das bei WebGL nach); Zeile w liegt von unten bei KH·w
    const zelle = vec2(spalte.add(uv().x).div(this.V), k.add(uv().y).div(WINKEL).oneMinus());
    const f = texture(this.farbe.texture, zelle), nt4 = texture(this.normale.texture, zelle);
    // Der Atlas ist außerhalb der Figur schwarz und leer. Beim Verkleinern mischt sich das in den Rand, Farbe, Normale und Tiefe sind
    // dort also schon mit der Deckung malgenommen: durch die Deckung teilen, sonst bekommt jede Figur einen dunklen Rand
    const teil = max(f.a, 1e-3);
    m.colorNode = vec4(f.rgb.div(teil), f.a);
    // Normale aus dem Atlas (Richtungen der Aufnahme-Kamera) um den Kamerawinkel in die Welt drehen, dann in Kamera-Richtungen
    const nt = nt4.div(teil), nb = nt.xyz.mul(2).sub(1);
    // Tiefe je Bildpunkt: Beine vor dem Baumstamm bleiben davor, Hände über dem Tisch darüber, statt dass alles in einer Ebene liegt
    const vorn = cameraProjectionMatrix.mul(vec4(positionView.xy, positionView.z.add(nt.w.sub(0.5).mul(TIEF)), 1)), ndc = vorn.z.div(vorn.w);
    m.depthNode = this.r.coordinateSystem === T.WebGPUCoordinateSystem ? ndc : ndc.mul(0.5).add(0.5);
    const nw = vec3(nb.x.mul(dreh.x).add(nb.z.mul(dreh.y)), nb.y, nb.z.mul(dreh.x).sub(nb.x.mul(dreh.y)));
    m.normalNode = cameraViewMatrix.mul(vec4(nw, 0)).xyz.normalize();
    return m;
  }

  // Weicher dunkler Fleck am Boden unter jeder Karte
  schattenMaterial() {
    const { attribute, vec3, uv, smoothstep, length, float } = T.TSL;
    const mitte = attribute('position', 'vec3'), ecke = attribute('ecke', 'vec2'), daten = attribute('daten', 'vec4'), sicht = attribute('sicht', 'float');
    const gr = (this.schattenImmer ? daten.w : daten.w.mul(sicht)).mul(1.15);
    const m = new T.MeshBasicNodeMaterial({ name: 'bildfiguren_schatten', color: 0x000000, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.positionNode = vec3(mitte.x.add(ecke.x.mul(gr)), mitte.y.add(0.05), mitte.z.add(ecke.y.sub(0.5).mul(gr)));
    m.opacityNode = smoothstep(float(0.5), float(0.08), length(uv().sub(0.5))).mul(0.42);
    return m;
  }

  // Einzelne Karte an- oder ausblenden (nah übernimmt die 3D-Figur)
  zeigen(i, an) {
    if (!this.sicht) return;
    const v = an ? 1 : 0, a = this.sicht.array;
    if (a[i * 4] === v) return;
    a[i * 4] = a[i * 4 + 1] = a[i * 4 + 2] = a[i * 4 + 3] = v;
    this.sicht.needsUpdate = true;
  }

  entsorgen() {
    for (const n of [this.netz, this.schatten]) if (n) { n.parent?.remove(n); n.geometry.dispose(); n.material.dispose(); }
    this.farbe?.dispose(); this.normale?.dispose();
  }
}
