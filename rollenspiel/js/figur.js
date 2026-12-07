// Figuren aus den neuen Körpern: Vorlagen laden (Körper, Kleidung, Clip-Dateien, Waffen) und je Figur klonen.
// Eine Figur mischt Gang-Clips nach Tempo (im Gleichtakt), spielt einzelne Bewegungen darüber (Hieb, Treffer, Tod)
// und kann eine Haltung festhalten (Block, Zielen).
import * as T from 'drei';

const MODELLE = new URL('../../modelle/', import.meta.url).href;
const ROLLEN = { stoff: '#4b4740', leder: '#4a3424', akzent: '#6e1d24', metall: '#77736a', holz: '#5a4330', fell: '#5b5045', seil: '#776a52' };
const CLIP_DATEIEN = ['clips/angriffe_clips.glb'];

export class Vorlagen {
  constructor() {
    this.loader = new T.GLTFLoader();
    this.cache = new Map();
    this.figuren = new Map();
  }
  glb(pfad) {
    if (!this.cache.has(pfad)) this.cache.set(pfad, this.loader.loadAsync(MODELLE + pfad));
    return this.cache.get(pfad);
  }
  async clips(art) {
    const k = await this.glb('koerper/' + art + '.glb');
    const extra = await Promise.all(CLIP_DATEIEN.map(p => this.glb(p).catch(() => null)));
    const liste = [...k.animations];
    for (const g of extra) if (g) for (const c of g.animations) if (!liste.some(x => x.name === c.name)) liste.push(c);
    return liste;
  }
  // Körper mit Kleidung einmal zusammensetzen, danach nur noch klonen
  async vorlage(art, kleidung) {
    const schluessel = art + ':' + kleidung.join(',');
    if (!this.figuren.has(schluessel)) this.figuren.set(schluessel, (async () => {
      const kz = art === 'frau' ? 'f' : 'm';
      const [koerper, ...teile] = await Promise.all([
        this.glb('koerper/' + art + '.glb'),
        ...kleidung.map(t => this.glb('kleidung/' + art + '/' + t + '_' + kz + '.glb').catch(() => null)),
      ]);
      const innen = T.SkeletonUtils.clone(koerper.scene);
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
        const kopie = netz.clone();
        kopie.traverse(o => {
          if (!o.isSkinnedMesh) return;
          o.bind(new T.Skeleton(o.skeleton.bones.map(b => knochen[b.name] || b), o.skeleton.boneInverses), o.bindMatrix.clone());
          o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(m => {
            const n = m.clone();
            const rolle = Object.keys(ROLLEN).find(r => (m.name || '').toLowerCase().includes(r));
            if (rolle) { n.color?.set(ROLLEN[rolle]); n.userData.rolle = rolle; }
            n.roughness = Math.max(n.roughness ?? 0.8, 0.7);
            return n;
          });
          if (o.material.length === 1) o.material = o.material[0];
        });
        ziel.add(kopie);
        for (const b of netz.userData.verdeckt || []) if (bereiche[b]) bereiche[b].visible = false;
      }
      innen.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
      return { innen, clips: await this.clips(art) };
    })());
    return this.figuren.get(schluessel);
  }
  async waffe(name) {
    const g = await this.glb('waffen/' + name + '.glb');
    const w = g.scene.clone(true);
    w.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return w;
  }
}

export class Figur {
  // farben: { rolle: '#hex' } färbt Kleidung um (z. B. Gegner dunkel)
  constructor(vorlage, { breite = 1, groesse = 1, farben = null, haut = null } = {}) {
    const innen = T.SkeletonUtils.clone(vorlage.innen);
    innen.traverse(o => {
      if (!o.isMesh) return;
      if (farben || haut) {
        o.material = (Array.isArray(o.material) ? o.material : [o.material]).map(m => {
          const r = m.userData.rolle;
          if (r && farben?.[r]) { const n = m.clone(); n.color.set(farben[r]); return n; }
          if (!r && haut && o.name.startsWith('Koerper')) { const n = m.clone(); n.color?.multiply(new T.Color(haut)); return n; }
          return m;
        });
        if (o.material.length === 1) o.material = o.material[0];
      }
    });
    this.innen = innen;
    this.clips = new Map(vorlage.clips.map(c => [c.name, c]));
    innen.updateMatrixWorld(true);
    const kopf = innen.getObjectByName('Head');
    const hy = kopf ? kopf.getWorldPosition(new T.Vector3()).y : 1.62;
    this.skala = 1.62 * groesse / Math.max(0.1, hy);
    this.huelle = new T.Group();
    this.neiger = new T.Group();
    this.huelle.add(this.neiger);
    this.neiger.add(innen);
    this.breiteSetzen(breite);

    this.mixer = new T.AnimationMixer(innen);
    this.aktionen = new Map();
    this.gang = { stand: 'Idle', gehen: 'Walk', laufen: 'Run' };
    this.gangAktionen();
    const run = this.clips.get('Run');
    if (run) {
      const luft = run.clone(); luft.name = 'Luft';
      this.luft = this.mixer.clipAction(luft);
      this.luft.play(); this.luft.setEffectiveWeight(0); this.luft.time = run.duration * 0.3; this.luft.timeScale = 0;
    }
    this.phase = 0;
    this.luftAnteil = 0;
    this.gew = { stand: 1, gehen: 0, laufen: 0 };
    this.neigung = 0;
    this.einmal = null;   // einzelne Bewegung über allem
    this.pose = null;     // festgehaltene Haltung
    this.ausblenden = []; // Bewegungen, die gerade ausklingen
  }

  breiteSetzen(b) { this.innen.scale.set(this.skala * b, this.skala, this.skala * (0.5 + b * 0.5)); }

  aktion(name) {
    if (!this.clips.has(name)) return null;
    let a = this.aktionen.get(name);
    if (!a) {
      a = this.mixer.clipAction(this.clips.get(name));
      a.setLoop(T.LoopRepeat, Infinity); a.timeScale = 0; a.setEffectiveWeight(0); a.play();
      this.aktionen.set(name, a);
    }
    return a;
  }
  hat(name) { return this.clips.has(name); }

  gangSetzen(g) { Object.assign(this.gang, g); this.gangAktionen(); }
  gangAktionen() {
    for (const a of this.aktionen.values()) a.setEffectiveWeight(0);
    this.stand = this.aktion(this.gang.stand) || this.aktion('Idle');
    this.gehen = this.aktion(this.gang.gehen) || this.aktion('Walk');
    this.laufen = this.aktion(this.gang.laufen) || this.aktion('Run');
    if (this.stand) this.stand.timeScale = 1;
  }

  // Waffe in die rechte Hand: Gruppe unter dem Griffrahmen, um -90° um X gedreht (Stiel in der Faust)
  waffeAn(obj, rahmen = 'Griff_R') {
    const r = this.innen.getObjectByName(rahmen);
    if (!r) return null;
    if (this.waffe) this.waffe.parent?.remove(this.waffe);
    const g = new T.Group();
    g.rotation.x = -Math.PI / 2;
    g.add(obj);
    r.add(g);
    this.waffe = g;
    return g;
  }

  // Einzelne Bewegung: von/bis in Sekunden des Clips, tempo, Ein- und Ausblenden; halten: am Ende stehen bleiben
  spiele(name, { von = 0, bis = null, tempo = 1, ein = 0.08, aus = 0.16, halten = false } = {}) {
    const a = this.aktion(name);
    if (!a) return 0;
    const ende = bis ?? a.getClip().duration;
    if (this.einmal && this.einmal.a !== a) this.ausblenden.push({ a: this.einmal.a, w: this.einmal.w, aus: 0.1 });
    this.ausblenden = this.ausblenden.filter(x => x.a !== a);
    this.einmal = { a, name, von, ende, tempo, ein, aus, halten, t: 0, w: this.einmal?.a === a ? this.einmal.w : 0 };
    a.time = von;
    return (ende - von) / tempo;
  }
  // Zeit im Clip der laufenden Bewegung (oder null)
  clipZeit(name) { return this.einmal && this.einmal.name === name ? this.einmal.von + this.einmal.t * this.einmal.tempo : null; }
  einmalStop() { if (this.einmal) { this.ausblenden.push({ a: this.einmal.a, w: this.einmal.w, aus: this.einmal.aus }); this.einmal = null; } }

  // Haltung festhalten (Bild bei zeit), null löst sie
  halte(name, zeit = 0) {
    if (!name) { if (this.pose) this.pose.los = true; return; }
    const a = this.aktion(name);
    if (!a) return;
    if (this.pose && this.pose.a !== a) this.ausblenden.push({ a: this.pose.a, w: this.pose.w, aus: 0.12 });
    this.pose = { a, zeit, w: this.pose?.a === a ? this.pose.w : 0, los: false };
  }

  bild(dt, { tempo = 0, amBoden = true, dreh = 0, steigt = false, laufTempo = 4.4, gehTempo = 1.7 } = {}) {
    // Einzelne Bewegung
    let wE = 0;
    if (this.einmal) {
      const e = this.einmal;
      e.t += dt;
      const ct = e.von + e.t * e.tempo;
      e.a.time = Math.min(ct, e.ende);
      if (ct >= e.ende && !e.halten) { e.w -= dt / e.aus; if (e.w <= 0) { e.a.setEffectiveWeight(0); this.einmal = null; } }
      else e.w = Math.min(1, e.w + dt / e.ein);
      wE = this.einmal ? Math.max(0, e.w) : 0;
    }
    // Haltung
    let wP = 0;
    if (this.pose) {
      const p = this.pose;
      p.a.time = p.zeit;
      p.w = p.los ? p.w - dt / 0.14 : Math.min(1, p.w + dt / 0.12);
      if (p.w <= 0) { p.a.setEffectiveWeight(0); this.pose = null; } else wP = p.w;
    }
    // Ausklingende
    for (const x of this.ausblenden) { x.w -= dt / x.aus; x.a.setEffectiveWeight(Math.max(0, x.w)); }
    this.ausblenden = this.ausblenden.filter(x => x.w > 0);

    // Gang nach Tempo
    const zStand = 1 - Math.min(1, tempo / 0.9);
    const t = Math.max(0, Math.min(1, (tempo - gehTempo) / Math.max(0.1, laufTempo - gehTempo)));
    const ziele = { stand: zStand, gehen: (1 - zStand) * (1 - t), laufen: (1 - zStand) * t };
    const f = Math.min(1, dt * 10);
    for (const k of Object.keys(ziele)) this.gew[k] += (ziele[k] - this.gew[k]) * f;
    this.luftAnteil += ((amBoden ? 0 : 1) - this.luftAnteil) * Math.min(1, dt * (amBoden ? 14 : 9));

    const dG = this.gehen?.getClip().duration || 1, dL = this.laufen?.getClip().duration || 1;
    const freqG = Math.max(0.55, tempo / 1.45) / dG, freqL = Math.max(0.7, tempo / 4.0) / dL;
    this.phase = (this.phase + dt * (freqG + (freqL - freqG) * t) * (amBoden ? 1 : 0.25)) % 1;
    if (this.gehen) this.gehen.time = this.phase * dG;
    if (this.laufen) this.laufen.time = this.phase * dL;

    const ueber = Math.min(1, wE + wP * (1 - wE));
    const luft = this.luftAnteil * (1 - ueber);
    const gang = (1 - ueber) * (1 - this.luftAnteil);
    this.einmal?.a.setEffectiveWeight(wE);
    this.pose?.a.setEffectiveWeight(wP * (1 - wE));
    this.stand?.setEffectiveWeight(this.gew.stand * gang);
    this.gehen?.setEffectiveWeight(this.gew.gehen * gang);
    this.laufen?.setEffectiveWeight(this.gew.laufen * gang);
    this.luft?.setEffectiveWeight(luft);
    this.mixer.update(dt);

    const zielNeig = Math.max(-0.16, Math.min(0.16, -dreh * tempo * 0.012));
    this.neigung += (zielNeig - this.neigung) * Math.min(1, dt * 8);
    this.neiger.rotation.z = this.neigung;
    if (!this.rolle) this.neiger.rotation.x = amBoden ? 0 : (steigt ? -0.06 : 0.04);
  }
}
