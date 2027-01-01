// Verkohlen (Konzepttafel E1): Körper-Material für Gegner und Puppen, an das Brand-Spuren andocken.
// Tauscht die Materialien unter einer Wurzel gegen Node-Materialien (gleiche Werte, eigene Kopie je Körper) und legt darüber:
//  · Verkohlen: Körper dunkelt mit „kohle“ nach (0..0,85),
//  · Kruste (nur wenn VERKOHLEN.kruste = 1, also Feuer): schwarze Flecken wachsen mit „kohle“, darin dünne Glutrisse, am Rand ein Glutsaum,
//  · Glut der Risse folgt „hitze“: 1 solange der Körper brennt, danach kühlt sie in ~3 s ab; die schwarze Kruste bleibt.
// emissive der Materialien bleibt nutzbar (Element-Kante beim Treffer: m.emissive.setRGB wie bisher).
// Einbau: new Verkohlen(wurzel) VOR dem Sammeln der Materialien; brennen(dauer) beim Anzünden; schritt(dt) je Bild; zuruecksetzen() beim Wiederkehren.
import * as T from 'drei';
import { rauschTextur } from './feuer.js?v=n0.136';
import { figurDurchsicht } from '../durchsicht.js?v=n0.136';
import { nurGesicht } from '../gespraechslicht.js?v=n0.136';
const { uniform, float, vec3, smoothstep, abs, max, texture3D, positionLocal, materialColor, materialEmissive, time, normalView, positionViewDirection } = T.TSL;

// Aufleuchten beim Treffer: Glut läuft an den Kanten entlang, die Fläche bleibt Stoff und Fleisch. Vorher stand der ganze Körper einen Augenblick
// als flache rote Schablone da. Gerechnet wird mit m.emissive (Farbe × Stärke je Bild)
const trefferKante = () => { const f = float(1).sub(abs(normalView.dot(positionViewDirection))); return f.mul(f).mul(f).mul(2.4).add(0.015); };
const randLicht = () => { const f = float(1).sub(abs(normalView.dot(positionViewDirection))); return f.mul(f).mul(f); };
export function trefferGlut(mat) { if (!mat.emissiveNode || nurGesicht(mat)) { mat.emissiveNode = materialEmissive.mul(trefferKante()); mat.needsUpdate = true; } return mat; }

// gemeinsam für alle Körper, je Element setzen: VERKOHLEN.glut.value.setRGB(...E.koerperGlut); VERKOHLEN.dunkel.value = E.verkohlen; VERKOHLEN.kruste.value = E.art === 'feuer' ? 1 : 0
export const VERKOHLEN = { glut: uniform(new T.Color().setRGB(1.0, 0.22, 0.05)), dunkel: uniform(0.82), kruste: uniform(1), hell: uniform(1.3) };

const UEBERNEHMEN = ['name', 'color', 'map', 'normalMap', 'normalScale', 'roughness', 'roughnessMap', 'metalness', 'metalnessMap', 'aoMap', 'aoMapIntensity', 'emissive', 'emissiveMap', 'emissiveIntensity', 'alphaMap', 'transparent', 'opacity', 'alphaTest', 'side', 'vertexColors', 'flatShading', 'envMapIntensity', 'fog', 'depthWrite'];

export class Verkohlen {
  // o.massstab: Rauschen je Meter im Mesh-Raum (1 = wie in der Ansicht; bei Modellen in cm 0,01)
  constructor(wurzel, o = {}) {
    this.kohle = uniform(0); this.hitze = uniform(0); this.brennt = 0; this.mats = [];
    this.rand = uniform(new T.Color(0, 0, 0));   // Randlicht im Dunkeln in der Farbe des Elements (gegner.js setzt es je Bild)
    const TEX = rauschTextur(), s = o.massstab ?? 1, P = positionLocal.mul(s);
    const krN = texture3D(TEX, P.mul(1.7)).r, krN2 = texture3D(TEX, P.mul(3.6).add(vec3(3.1, 0, 1.7))).g;
    const riss = max(float(1).sub(smoothstep(0.0, 0.016, abs(krN.sub(0.5)))), float(1).sub(smoothstep(0.0, 0.01, abs(krN2.sub(0.5)))).mul(0.35));
    const krRoh = texture3D(TEX, P.mul(0.9).add(vec3(7, 2, 5))).g, krS = float(0.69).sub(this.kohle.mul(0.26));
    const an = smoothstep(0.05, 0.2, this.kohle).mul(VERKOHLEN.kruste);
    const kruste = smoothstep(krS, krS.add(0.04), krRoh).mul(an);
    const saum = float(1).sub(smoothstep(0.0, 0.009, abs(krRoh.sub(krS)))).mul(an);
    const flack = texture3D(TEX, P.mul(1.2).add(vec3(time.mul(0.3), 0, 0))).g;
    const glimm = this.hitze.mul(0.85).add(0.15);
    const glut = vec3(VERKOHLEN.glut).mul(riss.mul(kruste).mul(1.4).add(saum.mul(0.45))).mul(flack.mul(1.6).add(0.35)).mul(VERKOHLEN.hell).mul(glimm);
    this.colorNode = materialColor.mul(float(1).sub(this.kohle.mul(VERKOHLEN.dunkel))).mul(float(1).sub(kruste.mul(0.8)));
    this.emissiveNode = materialEmissive.mul(trefferKante().add(riss.mul(0.9))).add(glut).add(vec3(this.rand).mul(randLicht()));   // beim Treffer glühen auch die Risse kurz auf
    const kopien = new Map();
    wurzel.traverse(m => {
      if (!m.isMesh) return;
      const neu = (alt) => {
        if (!alt || !alt.isMeshStandardMaterial) return alt;
        if (kopien.has(alt)) return kopien.get(alt);
        const w = {}; for (const k of UEBERNEHMEN) if (alt[k] !== undefined && alt[k] !== null) w[k] = alt[k]?.clone && !k.endsWith('Map') && k !== 'map' ? alt[k].clone() : alt[k];
        const k = new T.MeshStandardNodeMaterial(); k.setValues(w);
        k.colorNode = this.colorNode; k.emissiveNode = this.emissiveNode; figurDurchsicht(k, true);   // dicht vor der Linse auflösen (die Kopie hatte das verloren)
        kopien.set(alt, k); this.mats.push(k); return k;
      };
      m.material = Array.isArray(m.material) ? m.material.map(neu) : neu(m.material);
    });
  }
  // anzünden oder verlängern (s)
  brennen(dauer = 3.5) { this.brennt = Math.max(this.brennt, dauer); }
  schritt(dt) {
    if (dt <= 0) return;
    if (this.brennt > 0) {
      this.brennt -= dt;
      this.kohle.value = Math.min(0.85, this.kohle.value + dt * 0.3);
      this.hitze.value = Math.min(1, this.hitze.value + dt * 4);
    } else this.hitze.value *= Math.exp(-dt / 1.1);
  }
  zuruecksetzen() { this.kohle.value = 0; this.hitze.value = 0; this.brennt = 0; }
}
