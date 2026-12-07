// Der Held: schmaler Körper aus Blender mit Kleidung, Clips Idle, Walk, Run. Bis die Sprung-Clips aus Blender da sind,
// ist der Sprung eine eingefrorene Laufhaltung, in die weich übergeblendet wird. Keine Seitenneigung in Kurven
// (sah aus, als knicke die Figur weg), nur ein leichtes Vorlehnen beim Rennen und ein kurzes Abfangen bei Landung und Doppelsprung.
import * as T from 'drei';
import { W } from './werte.js?v=n0.2';
import { FussIK } from './fuss_ik.js?v=n0.2';

const MODELLE = new URL('../../modelle/schmal/', import.meta.url).href;
const KLEIDUNG = ['hemd', 'hose', 'stiefel'];
// Farben der Materialrollen der Kleidung (die Rollen heißen in den Dateien nach Stoffen)
const ROLLEN = { stoff: '#4b4740', leder: '#4a3424', akzent: '#6e1d24', metall: '#77736a', holz: '#5a4330', fell: '#5b5045', seil: '#776a52' };

export class Held {
  async laden(loader, art = 'mann') {
    const k = art === 'frau' ? 'f' : 'm';
    const [koerper, ...teile] = await Promise.all([
      loader.loadAsync(MODELLE + 'koerper/' + art + '.glb'),
      ...KLEIDUNG.map(t => loader.loadAsync(MODELLE + 'kleidung/' + art + '/' + t + '_' + k + '.glb').catch(() => null)),
    ]);
    const innen = koerper.scene;
    this.clips = koerper.animations;

    // Kleidung auf das Skelett des Körpers umbinden, verdeckte Körperbereiche ausblenden
    const knochen = {}, bereiche = {};
    let ziel = null;
    innen.traverse(o => {
      if (o.isBone) knochen[o.name] = o;
      if (o.isMesh && o.name.startsWith('Koerper_')) bereiche[o.name.slice(8)] = o;
      if (!ziel && o.isSkinnedMesh) ziel = o.parent;
    });
    for (const g of teile) {
      if (!g) continue;
      let netz = null;
      g.scene.traverse(o => { if (!netz && o.userData.verdeckt) netz = o; });
      if (!netz) g.scene.traverse(o => { if (!netz && o.isSkinnedMesh) netz = o; });
      if (!netz) continue;
      netz.traverse(o => {
        if (!o.isSkinnedMesh) return;
        o.bind(new T.Skeleton(o.skeleton.bones.map(b => knochen[b.name] || b), o.skeleton.boneInverses), o.bindMatrix.clone());
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          const rolle = Object.keys(ROLLEN).find(r => (m.name || '').toLowerCase().includes(r));
          if (rolle) m.color?.set(ROLLEN[rolle]);
          m.roughness = Math.max(m.roughness ?? 0.8, 0.7);
        }
      });
      ziel.add(netz);
      for (const b of netz.userData.verdeckt || []) if (bereiche[b]) bereiche[b].visible = false;
    }
    innen.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });

    // Größe: Kopfknochen auf 1,62 m (Figur etwa 1,78 m), Breite nach W.breite
    innen.updateMatrixWorld(true);
    const kopf = innen.getObjectByName('Head');
    const hy = kopf ? kopf.getWorldPosition(new T.Vector3()).y : 1.62;
    this.skala = 1.62 / Math.max(0.1, hy);
    this.huelle = new T.Group();       // Position und Blickrichtung
    this.neiger = new T.Group();       // Neigen in Kurven
    this.huelle.add(this.neiger);
    this.neiger.add(innen);
    this.innen = innen;
    this.breiteSetzen(W.breite);

    // Animation
    this.mixer = new T.AnimationMixer(innen);
    const clip = n => this.clips.find(c => c.name === n);
    const aktion = (n, schleife = true) => {
      const c = clip(n); if (!c) return null;
      const a = this.mixer.clipAction(c);
      a.setLoop(schleife ? T.LoopRepeat : T.LoopOnce, Infinity);
      a.enabled = true; a.setEffectiveWeight(0); a.play();
      return a;
    };
    this.a = { stand: aktion('Idle'), gehen: aktion('Walk'), laufen: aktion('Run') };
    // Luft: eine Laufhaltung mit gestreckten Beinen, eingefroren (bis Blender die Sprung-Clips liefert)
    const run = clip('Run');
    if (run) {
      const luft = run.clone(); luft.name = 'Luft';
      this.a.luft = this.mixer.clipAction(luft);
      this.a.luft.play(); this.a.luft.setEffectiveWeight(0);
      this.a.luft.time = run.duration * 0.3; this.a.luft.timeScale = 0;
    }
    this.phase = 0;
    this.luftAnteil = 0;
    this.gewichte = { stand: 1, gehen: 0, laufen: 0 };
    this.neigung = 0;
    this.ruck = 0;          // kurzes Vorkippen (Landung, Doppelsprung), klingt ab
    this.ik = new FussIK(innen);
    return this;
  }

  // Breite gleich in x und z: eine ungleiche Skalierung würde die Glieder beim Drehen verzerren
  breiteSetzen(b) { this.innen.scale.set(this.skala * b, this.skala, this.skala * b); }

  // tempo: waagrechtes Tempo (m/s), amBoden, steigt, ereignis: 'sprung' | 'doppel' | 'landung', fall: Aufpralltempo
  // grund: { welt, ohne, fuss } für die Füße am Hang; klettert: zieht sich gerade an einer Kante hoch
  bild(dt, { tempo, amBoden, steigt, ereignis = null, fall = 0, grund = null, klettert = false }) {
    if (ereignis === 'doppel') this.ruck = 0.22;
    if (ereignis === 'landung') this.ruck = Math.min(0.16, Math.max(0, (fall - 5) * 0.012));
    const { stand, gehen, laufen, luft } = this.a;
    // Gang-Mischung nach Tempo: Stand → Gehen → Laufen
    const zielStand = 1 - Math.min(1, tempo / 0.9);
    const t = Math.max(0, Math.min(1, (tempo - W.gehen) / Math.max(0.1, W.laufen - W.gehen)));
    const ziele = { stand: zielStand, gehen: (1 - zielStand) * (1 - t), laufen: (1 - zielStand) * t };
    const f = Math.min(1, dt * 10);
    for (const k of Object.keys(ziele)) this.gewichte[k] += (ziele[k] - this.gewichte[k]) * f;

    // Luft-Haltung ein- und ausblenden
    const luftZiel = amBoden ? 0 : 1;
    this.luftAnteil += (luftZiel - this.luftAnteil) * Math.min(1, dt * (amBoden ? 14 : 9));
    const boden = 1 - this.luftAnteil;

    // Schritte von Gehen und Laufen im Gleichtakt (gemeinsame Phase), Tempo der Clips passend zur Geschwindigkeit
    const dG = gehen?.getClip().duration || 1, dL = laufen?.getClip().duration || 1;
    const freqG = Math.max(0.55, tempo / 1.45) / dG, freqL = Math.max(0.7, tempo / 4.0) / dL;
    const freq = freqG + (freqL - freqG) * t;
    this.phase = (this.phase + dt * freq * (amBoden ? 1 : 0.25)) % 1;
    if (gehen) { gehen.timeScale = 0; gehen.time = this.phase * dG; }
    if (laufen) { laufen.timeScale = 0; laufen.time = this.phase * dL; }

    stand?.setEffectiveWeight(this.gewichte.stand * boden);
    gehen?.setEffectiveWeight(this.gewichte.gehen * boden);
    laufen?.setEffectiveWeight(this.gewichte.laufen * boden);
    luft?.setEffectiveWeight(this.luftAnteil);
    this.mixer.update(dt);
    if (grund) this.ik.anwenden(dt, grund.welt, grund.ohne, grund.fuss, amBoden && !klettert);

    // Leicht vorlehnen beim Rennen, in der Luft beim Steigen etwas zurück; Ruck klingt schnell ab. Keine Seitenneigung.
    const zielNeig = klettert ? 0.3 : amBoden ? Math.max(0, tempo - W.laufen) / Math.max(1, W.rennen - W.laufen) * 0.07 : (steigt ? -0.05 : 0.03);
    this.neigung += (zielNeig - this.neigung) * Math.min(1, dt * 6);
    this.ruck = Math.max(0, this.ruck - dt * 0.9);
    this.neiger.rotation.z = 0;
    this.neiger.rotation.x = this.neigung + this.ruck;
  }
}
