// Abgang zur Krypta (Blender: modelle/welt/krypta_abgang.glb): Ruinenmauer mit Spitzbogen im Hügel, 22 Stufen hinab,
// steigendes Gewölbe, unten ein Seitengang zum glühenden Riss. Echt begehbar: das Innere liegt ganz unter dem Hügel und dem
// Boden (die Karte schneidet das Bodennetz dort aus, lichtung.js KRYPTA), daher braucht es keinen Stencil-Trick.
// Innen gilt eigenes Licht (Fackel, Riss, schwaches Restlicht), Sonne und Himmel wirken dort nicht. Steigt der Held hinab,
// dunkelt die Welt ab (drinnen 0 … 1, start.js); die Fackel leuchtet auch ihn an.
// Farben aus dem Regie-Blatt (konzept/eingang.md): Fackel Glutorange #e07a2a, unten Karmesin #9e1c26.
import * as T from 'drei';
import { festesNetz, festerQuader } from './physik.js?v=n0.123';
import { feuerKoerper } from './kampf/feuer.js?v=n0.123';

const MODELL = new URL('../../modelle/welt/krypta_abgang.glb', import.meta.url).href;
const UNSICHTBAR = ['schwelle_maske', 'schwelle_ausloeser', 'schwelle_kollision_aussen', 'schwelle_kollision_innen'];
const KOLLISION = ['schwelle_kollision_aussen', 'schwelle_kollision_innen', 'schwelle_huegel'];
// Innenraum im Rahmen des Modells (x links/rechts, z: Tor bei 0, Treppe nach −z): Held darin = drinnen
const INNEN = { x0: -4.6, x1: 1.6, z0: -9.7, z1: -0.42 };
const MATS = ['name', 'map', 'normalMap', 'normalScale', 'roughnessMap', 'metalnessMap', 'roughness', 'metalness', 'color', 'emissive',
  'emissiveMap', 'emissiveIntensity', 'vertexColors', 'side', 'transparent', 'opacity', 'alphaTest', 'aoMap', 'aoMapIntensity'];

// In der Datei (v6) verschließen zwei Wandkästen der Kollision den Durchgang zum Seitengang (lokal x −1,18 … −0,78, z −9,0 … −7,02).
// Ihre senkrechten Flächen fallen weg (Boden und Sturz bleiben), dafür kommen die zwei Laibungen neben der Öffnung als Quader.
const LAIBUNGEN = [[-0.98, -3.01, -8.775, 0.2, 0.95, 0.225], [-0.98, -3.01, -7.285, 0.2, 0.95, 0.265]];
function durchgang(geo) {
  const P = geo.attributes.position, alt = geo.index ? geo.index.array : Array.from({ length: P.count }, (_, i) => i), neu = [];
  const drin = i => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); return x > -1.19 && x < -0.77 && z > -9.01 && z < -7.01 && y > -3.97 && y < -1.9; };
  for (let i = 0; i < alt.length; i += 3) {
    const a = alt[i], b = alt[i + 1], c = alt[i + 2];
    const flach = Math.abs(P.getY(a) - P.getY(b)) < 0.02 && Math.abs(P.getY(a) - P.getY(c)) < 0.02;
    if (drin(a) && drin(b) && drin(c) && !flach) continue;
    neu.push(a, b, c);
  }
  geo.setIndex(neu);
}

export class Krypta {
  constructor(szene, welt, lage) {
    Object.assign(this, { szene, welt, lage });
    this.gruppe = new T.Group();
    this.gruppe.position.set(lage.x, lage.y ?? 0, lage.z);
    this.gruppe.rotation.y = lage.dreh ?? 0;
    szene.add(this.gruppe);
    this.drinnen = 0;
    this.drin = false;     // Held steht hinter der Torschwelle (Ego-Sicht, start.js)
    this.flammen = [];
    this._v = new T.Vector3(); this._inv = new T.Matrix4();
    this.zeit = 0;
  }

  // boden: Material des Geländes (Hügel und Erde auf der Mauerkrone sehen dann aus wie der Waldboden ringsum)
  async laden(loader, stufe = 'mittel', { boden = null } = {}) {
    const g = await loader.loadAsync(MODELL);
    this.gruppe.add(g.scene);
    this.gruppe.updateMatrixWorld(true);
    this._inv.copy(this.gruppe.matrixWorld).invert();
    const knoten = n => g.scene.getObjectByName(n);
    const netze = o => { const l = []; o?.traverse(m => { if (m.isMesh) l.push(m); }); return l; };
    const welt = (n, dx = 0, dy = 0, dz = 0) => { const k = knoten(n); return k ? k.localToWorld(new T.Vector3(dx, dy, dz)) : null; };

    for (const n of UNSICHTBAR) { const k = knoten(n); if (k) k.visible = false; }
    // Kollision: Mauer und Schwelle, Rampe über die Stufen mit Wänden und Decke, Hügel (Kanten glatt, sonst hakt die Kapsel)
    for (const n of KOLLISION) for (const m of netze(knoten(n))) {
      const geo = m.geometry.clone();
      // Seitengang: Decke der Kollision 1,85 m über dem Boden, die Kapsel (1,8 m + Abstand) passte nicht durch; 16 cm höher
      if (n === 'schwelle_kollision_innen') {
        const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (x < -0.7 && z < -7.0 && z > -9.1 && y > -2.2 && y < -1.9) P.setY(i, -1.95); }
        durchgang(geo);
      }
      geo.applyMatrix4(m.matrixWorld);
      festesNetz(this.welt, geo, n !== 'schwelle_kollision_aussen');
    }
    const dreh = new T.Quaternion().setFromEuler(this.gruppe.rotation);
    for (const [x, y, z, hx, hy, hz] of LAIBUNGEN) festerQuader(this.welt, this.gruppe.localToWorld(new T.Vector3(x, y, z)), { x: hx, y: hy, z: hz }, dreh);
    for (const n of ['schwelle_bogen', 'schwelle_huegel', 'schwelle_schutt']) for (const m of netze(knoten(n))) {
      m.castShadow = n !== 'schwelle_schutt'; m.receiveShadow = true;
      if (boden && m.material?.name === 'erde') m.material = boden;
    }

    // ---------- Licht ----------
    // Fackel auf halber Treppe (in der Szene: leuchtet auch den Helden an; liegt unter dem Boden, draußen trifft sie nichts)
    this.fackel = new T.PointLight('#e07a2a', 0, 9, 1.6);
    const fp = welt('fackel_innen', -0.12, 0.12, 0); if (fp) this.fackel.position.copy(fp);
    this.szene.add(this.fackel);
    // Laterne am Tor (warm, klein)
    this.laterne = new T.PointLight('#ffb35c', 0, 6, 1.8);
    const lp = welt('fackel_laterne', 0, 0.06, 0); if (lp) this.laterne.position.copy(lp);
    this.szene.add(this.laterne);
    // nur innen: Riss (Karmesin, im Spalt) und schwaches Restlicht, damit die Stufen nicht ganz schwarz sind
    this.riss = new T.PointLight('#9e1c26', 12, 8, 1.4);
    const rp = welt('riss_licht'); if (rp) this.riss.position.copy(rp);
    this.riss.updateMatrixWorld(true);
    this.rest = new T.HemisphereLight('#39424c', '#0a0b0d', 0.5);   // etwas heller: in der Ego-Sicht leuchtet die Fackel den Helden nicht mehr sichtbar an
    this.rest.position.set(0, 1, 0); this.rest.updateMatrixWorld(true);
    const lichter = T.TSL.lights([this.fackel, this.riss, this.rest]);
    const kopien = new Map();
    for (const m of netze(knoten('schwelle_innen'))) {
      m.castShadow = false; m.receiveShadow = false;
      const alt = m.material;
      if (!kopien.has(alt)) {
        const neu = new T.MeshStandardNodeMaterial();
        for (const k of MATS) if (alt[k] !== undefined) neu[k] = alt[k]?.isColor || alt[k]?.isVector2 ? alt[k].clone() : alt[k];
        neu.lightsNode = lichter;
        kopien.set(alt, neu);
      }
      m.material = kopien.get(alt);
    }

    // ---------- Flammen: Fackel, Laterne, Kerzen vor dem Riss ----------
    const klein = stufe === 'leicht';
    const flamme = (p, o) => { if (!p) return; const K = feuerKoerper('flamme', { palette: 'feuer', rauch: 0, tempo: 1.2, saat: Math.random() * 7, ...o }); K.gruppe.position.copy(p); this.szene.add(K.gruppe); this.flammen.push(K); };
    flamme(welt('fackel_innen'), { radius: 0.07, hoehe: 0.26, schritte: klein ? 14 : 24 });
    flamme(welt('fackel_laterne'), { radius: 0.022, hoehe: 0.06, schritte: 10 });
    for (let i = 1; i <= 5; i++) flamme(welt('kerze_' + i), { radius: 0.016, hoehe: 0.045, schritte: 8 });
    return this;
  }

  // je Bild (nacht 0 … 1, kamera für die Nähe der Flammen): Flammen, Flackern, wie tief der Held drinnen ist (weich, 0 draußen … 1 ab etwa 1,5 m unter der Schwelle)
  bild(dt, fuss, nacht = 0, kamera = null) {
    if (!this.fackel) return;
    this.zeit += dt;
    // Flammen: ganz nah an der Kamera (sie streift beim Hinaufgehen die Fackel) ausblenden, sonst füllt ein Feuerball das Bild
    for (const K of this.flammen) { K.U.zeit.value += dt; K.gruppe.visible = !kamera || K.gruppe.position.distanceToSquared(kamera.position) > 0.6; }
    const t = this.zeit, flacker = 0.82 + 0.1 * Math.sin(t * 13.1) + 0.08 * Math.sin(t * 27.7 + 1.3);
    this.fackel.intensity = 14 * flacker;
    this.laterne.intensity = (1.5 + 3.5 * nacht) * (0.9 + 0.1 * Math.sin(t * 9.3));
    this.riss.intensity = 9 * (0.85 + 0.15 * Math.sin(t * 1.7));
    const q = this._v.copy(fuss).applyMatrix4(this._inv);
    const drin = q.x > INNEN.x0 && q.x < INNEN.x1 && q.z > INNEN.z0 && q.z < INNEN.z1 && q.y < 0.3;
    this.drin = drin;
    const ziel = drin ? Math.max(0, Math.min(1, (-q.y + 0.1) / 1.6)) : 0;
    this.drinnen += (ziel - this.drinnen) * (1 - Math.exp(-dt / 0.45));
  }
}
