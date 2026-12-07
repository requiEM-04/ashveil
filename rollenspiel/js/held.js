// Der Held: schmaler Körper aus Blender mit Kleidung. Die Animation läuft in zwei Hälften:
// unten (Hüfte, Beine) meist der Gang, oben (Rumpf, Arme, Kopf, Finger) eine Haltung (Waffe bereit, Zielen, Buch)
// oder eine einzelne Bewegung (Hieb, Schuss, Zauber). So läuft der Held beim Zielen weiter und schlägt im Stand mit dem ganzen Körper.
// Sprung bis zu den Sprung-Clips: eingefrorene Laufhaltung. Keine Seitenneigung in Kurven.
import * as T from 'drei';
import { W } from './werte.js?v=n0.2';
import { FussIK } from './fuss_ik.js?v=n0.2';

const MODELLE = new URL('../../modelle/', import.meta.url).href;
const KLEIDUNG = ['hemd', 'hose', 'stiefel'];
// Eigene Clips aus Blender; sie ersetzen gleichnamige ältere Clips im Körper (z. B. Pistole_Zielen)
const CLIP_DATEIEN = ['clips/angriffe_clips.glb', 'clips/zauber_clips.glb', 'clips/fernkampf_clips.glb', 'clips/nahkampf_clips.glb'];
// Farben der Materialrollen der Kleidung (die Rollen heißen in den Dateien nach Stoffen)
const ROLLEN = { stoff: '#4b4740', leder: '#4a3424', akzent: '#6e1d24', metall: '#77736a', holz: '#5a4330', fell: '#5b5045', seil: '#776a52' };
// Obere Hälfte: alles ab dem Rumpf aufwärts, mit Armen, Fingern und den Griffrahmen
const OBEN = /^(Torso|Chest|Neck|Head|Shoulder|UpperArm|LowerArm|Wrist|Index|Middle|Ring|Pinky|Thumb|Knick_|Griff|Kopf|Hutsitz|Ruecken)/;
const klemm = (x, a, b) => Math.max(a, Math.min(b, x));

export class Held {
  async laden(loader, art = 'mann') {
    const k = art === 'frau' ? 'f' : 'm';
    const [koerper, ...teile] = await Promise.all([
      loader.loadAsync(MODELLE + 'schmal/koerper/' + art + '.glb'),
      ...KLEIDUNG.map(t => loader.loadAsync(MODELLE + 'schmal/kleidung/' + art + '/' + t + '_' + k + '.glb').catch(() => null)),
    ]);
    const extra = await Promise.all(CLIP_DATEIEN.map(p => loader.loadAsync(MODELLE + p).catch(() => null)));
    const innen = koerper.scene;
    this.clips = new Map(koerper.animations.map(c => [c.name, c]));
    for (const g of extra) if (g) for (const c of g.animations) this.clips.set(c.name, c);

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
    this.neiger = new T.Group();       // Vorlehnen
    this.huelle.add(this.neiger);
    this.neiger.add(innen);
    this.innen = innen;
    this.breiteSetzen(W.breite);

    // Animation in zwei Hälften
    this.mixer = new T.AnimationMixer(innen);
    this.teilCache = new Map();
    this.aktionen = new Map();
    this.gang = null;
    this.gangSetzen({ stand: 'Idle', gehen: 'Walk', laufen: 'Run' });
    this.haltung = null;               // Haltung der oberen Hälfte
    this.haltAus = [];                 // ausklingende Haltungen
    this.einmal = null;                // einzelne Bewegung
    this.einAus = [];
    this.phase = 0;
    this.standZeit = 0;
    this.luftAnteil = 0;
    this.gewichte = { stand: 1, gehen: 0, laufen: 0 };
    this.neigung = 0;
    this.ruck = 0;          // kurzes Vorkippen (Landung, Doppelsprung), klingt ab
    this.ik = new FussIK(innen);
    this.waffen = {};
    this.zielKorrektur = null;         // { an, richtung (Welt), vorwaerts(ziel) } dreht die Brust, damit Lauf oder Hand aufs Ziel zeigen
    this.zielAnteil = 0;
    this.brust = innen.getObjectByName('Chest');
    return this;
  }

  // Breite gleich in x und z: eine ungleiche Skalierung würde die Glieder beim Drehen verzerren
  breiteSetzen(b) { this.innen.scale.set(this.skala * b, this.skala, this.skala * b); }

  // ---------- Clips und Aktionen ----------
  hat(name) { return this.clips.has(name); }
  dauer(name) { return this.clips.get(name)?.duration || 0; }
  // kanal: eigene Aktion für denselben Clip (Haltung 'h', Luft 'l'), sonst teilen sich Haltung und Bewegung
  // bzw. Laufen und Luft eine Aktion und überschreiben sich Zeit und Gewicht
  teilClip(name, teil, kanal = '') {
    const key = name + ':' + teil + ':' + kanal;
    if (!this.teilCache.has(key)) {
      const c = this.clips.get(name);
      if (!c) return null;
      const oben = teil === 'oben';
      const spuren = c.tracks.filter(t => OBEN.test(t.name.split('.')[0]) === oben);
      this.teilCache.set(key, new T.AnimationClip(c.name + '_' + teil + kanal, c.duration, spuren));
    }
    return this.teilCache.get(key);
  }
  aktion(name, teil, kanal = '') {
    const key = name + ':' + teil + ':' + kanal;
    let a = this.aktionen.get(key);
    if (!a) {
      const c = this.teilClip(name, teil, kanal);
      if (!c) return null;
      a = this.mixer.clipAction(c);
      a.setLoop(T.LoopRepeat, Infinity); a.timeScale = 0; a.setEffectiveWeight(0); a.play();
      this.aktionen.set(key, a);
    }
    return a;
  }

  gangSetzen(g) {
    const alt = this.gang;
    this.gangNamen = { ...(this.gangNamen || {}), ...g };
    const n = this.gangNamen;
    const paar = (name, kanal = '') => ({ o: this.aktion(name, 'oben', kanal), u: this.aktion(name, 'unten', kanal) });
    this.gang = { stand: paar(this.hat(n.stand) ? n.stand : 'Idle'), gehen: paar(this.hat(n.gehen) ? n.gehen : 'Walk'), laufen: paar(this.hat(n.laufen) ? n.laufen : 'Run') };
    // Luft: eine Laufhaltung mit gestreckten Beinen (bis Blender die Sprung-Clips liefert)
    this.gang.luft = paar('Run', 'l');
    if (alt) for (const k of Object.keys(alt)) for (const h of ['o', 'u']) {
      const a = alt[k][h];
      if (a && !Object.values(this.gang).some(p => p[h] === a)) a.setEffectiveWeight(0);
    }
  }

  // Halter an einem Rahmen: 'R' (Griff_R), 'L' (Griff_L), sonst Rahmenname (Griff_Pistole, Griff_Gewehr).
  // Die Rahmen kommen aus Blender (+Y oben): -90° um X ergibt die Spielkonvention (Klinge/Lauf +Z, Oberseite +Y).
  // Waffen sind in Spielmaßen gebaut, die Skalierung des Körpers wird für sie aufgehoben.
  halterBauen(rahmen) {
    const r = this.innen.getObjectByName(rahmen === 'R' ? 'Griff_R' : rahmen === 'L' ? 'Griff_L' : rahmen);
    if (!r) return null;
    const halter = new T.Group(); halter.rotation.x = -Math.PI / 2;
    this.huelle.updateMatrixWorld(true);
    const ws = r.getWorldScale(new T.Vector3()); halter.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z);
    r.add(halter);
    return halter;
  }
  waffeAn(name, obj, rahmen) {
    const halter = this.halterBauen(rahmen);
    if (!halter) return null;
    halter.add(obj);
    obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.waffen[name] = { obj, halter, neben: {} };
    halter.visible = false;
    return halter;
  }
  // Waffe vorübergehend an einen anderen Rahmen hängen (z. B. die linke Hand beim Nachladen), lage = Versatz im Halter.
  // Ohne rahmen zurück an den eigenen Halter.
  umhaengen(name, rahmen = null, lage = null) {
    const w = this.waffen[name]; if (!w) return;
    let ziel = w.halter;
    if (rahmen) { ziel = w.neben[rahmen] || (w.neben[rahmen] = this.halterBauen(rahmen)); if (!ziel) return; }
    if (w.obj.parent !== ziel) ziel.add(w.obj);
    w.obj.position.set(lage ? lage[0] : 0, lage ? lage[1] : 0, lage ? lage[2] : 0);
    for (const h of Object.values(w.neben)) if (h) h.visible = w.halter.visible;
  }
  waffeZeigen(namen) { for (const [n, w] of Object.entries(this.waffen)) { w.halter.visible = namen.includes(n); for (const h of Object.values(w.neben)) if (h) h.visible = w.halter.visible; } }

  // Haltung der oberen Hälfte: schleife = Clip läuft weiter, sonst festes Bild bei zeit; voll = im Stand auch die Beine; null löst sie
  // lauf: Anteil der Haltung beim Laufen (0 = beim Laufen übernimmt der Gang den Oberkörper, 1 = Haltung bleibt)
  halte(name, { zeit = 0, schleife = false, tempo = 1, ein = 0.15, voll = false, lauf = 1 } = {}) {
    if (this.haltung && this.haltung.name === name) { Object.assign(this.haltung, { zeit, schleife, tempo, voll, lauf }); return; }
    if (this.haltung) this.haltAus.push(this.haltung);
    this.haltung = null;
    if (!name) return;
    const o = this.aktion(name, 'oben', 'h'), u = this.aktion(name, 'unten', 'h');
    if (!o) return;
    const alt = this.haltAus.find(h => h.name === name);
    this.haltAus = this.haltAus.filter(h => h !== alt);
    this.haltung = { name, o, u, w: alt ? alt.w : 0, schleife, zeit, tempo, voll, lauf, t: alt ? alt.t : 0, ein };
  }

  // Einzelne Bewegung: von/bis in Sekunden des Clips, tempo; voll = im Stand auch die Beine, halten = am Ende stehen bleiben
  spiele(name, { von = 0, bis = null, tempo = 1, ein = 0.07, aus = 0.18, voll = true, halten = false } = {}) {
    const o = this.aktion(name, 'oben'), u = this.aktion(name, 'unten');
    if (!o) return 0;
    const ende = bis ?? this.dauer(name);
    const alt = this.einmal?.name === name ? this.einmal : this.einAus.find(e => e.name === name);
    if (this.einmal && this.einmal !== alt) this.einAus.push(this.einmal);
    this.einAus = this.einAus.filter(e => e.name !== name);
    this.einmal = { name, o, u, von, ende, tempo, ein, aus, voll, halten, t: 0, w: alt ? alt.w : 0 };
    return (ende - von) / tempo;
  }
  // Zeit im Clip der laufenden Bewegung (oder null)
  clipZeit(name) { const e = this.einmal; return e && e.name === name ? Math.min(e.ende, e.von + e.t * e.tempo) : null; }
  laeuft(name) { return !!this.einmal && (!name || this.einmal.name === name) && !this.einmal.fertig; }
  // Die gehaltene Bewegung weiterspielen lassen (z. B. nach dem Aufladen): neues Ende und Tempo
  weiter({ bis = null, tempo = 1, halten = false } = {}) {
    const e = this.einmal; if (!e) return 0;
    const jetzt = this.clipZeit(e.name);
    Object.assign(e, { von: jetzt, t: 0, ende: bis ?? this.dauer(e.name), tempo, halten, fertig: false });
    return (e.ende - jetzt) / tempo;
  }
  einmalStop() { if (this.einmal) { this.einAus.push(this.einmal); this.einmal = null; } }

  // Weltlage eines Knochens oder Objekts
  punkt(name, ziel = new T.Vector3()) { const o = this.innen.getObjectByName(name); return o ? o.getWorldPosition(ziel) : null; }

  // tempo: waagrechtes Tempo (m/s), amBoden, steigt, ereignis: 'sprung' | 'doppel' | 'landung', fall: Aufpralltempo
  // grund: { welt, ohne, fuss } für die Füße am Hang; klettert: zieht sich gerade an einer Kante hoch
  bild(dt, { tempo, amBoden, steigt, ereignis = null, fall = 0, grund = null, klettert = false }) {
    if (ereignis === 'doppel') this.ruck = 0.22;
    if (ereignis === 'landung') this.ruck = Math.min(0.16, Math.max(0, (fall - 5) * 0.012));
    // Gang-Mischung nach Tempo: Stand, Gehen, Laufen
    const zielStand = 1 - Math.min(1, tempo / 0.9);
    const t = klemm((tempo - W.gehen) / Math.max(0.1, W.laufen - W.gehen), 0, 1);
    const ziele = { stand: zielStand, gehen: (1 - zielStand) * (1 - t), laufen: (1 - zielStand) * t };
    const f = Math.min(1, dt * 10);
    for (const k of Object.keys(ziele)) this.gewichte[k] += (ziele[k] - this.gewichte[k]) * f;
    this.luftAnteil += ((amBoden ? 0 : 1) - this.luftAnteil) * Math.min(1, dt * (amBoden ? 14 : 9));

    // Schritte von Gehen und Laufen im Gleichtakt (gemeinsame Phase)
    const g = this.gang;
    const dG = g.gehen.o?.getClip().duration || 1, dL = g.laufen.o?.getClip().duration || 1;
    const freqG = Math.max(0.55, tempo / 1.45) / dG, freqL = Math.max(0.7, tempo / 4.0) / dL;
    this.phase = (this.phase + dt * (freqG + (freqL - freqG) * t) * (amBoden ? 1 : 0.25)) % 1;
    this.standZeit = (this.standZeit + dt) % (g.stand.o?.getClip().duration || 1);
    for (const h of ['o', 'u']) {
      if (g.gehen[h]) g.gehen[h].time = this.phase * dG;
      if (g.laufen[h]) g.laufen[h].time = this.phase * dL;
      if (g.luft[h]) g.luft[h].time = (g.luft.o?.getClip().duration || 1) * 0.3;
      if (g.stand[h]) g.stand[h].time = this.standZeit;
    }

    // Einzelne Bewegung fortschreiben
    const e = this.einmal;
    if (e) {
      e.t += dt;
      const ct = e.von + e.t * e.tempo;
      const zeit = Math.min(ct, e.ende);
      e.o.time = zeit; if (e.u) e.u.time = zeit;
      if (ct >= e.ende && !e.halten) { e.fertig = true; e.w -= dt / e.aus; if (e.w <= 0) { e.w = 0; this.einAus.push(e); this.einmal = null; } }
      else e.w = Math.min(1, e.w + dt / e.ein);
    }
    for (const x of this.einAus) x.w -= dt / 0.12;
    // Haltung
    const hz = this.haltung;
    if (hz) {
      hz.t += dt * hz.tempo;
      const d = hz.o.getClip().duration || 1;
      const zeit = hz.schleife ? hz.t % d : hz.zeit;
      hz.o.time = zeit; if (hz.u) hz.u.time = zeit;
      hz.w = Math.min(1, hz.w + dt / hz.ein);
    }
    for (const x of this.haltAus) x.w -= dt / 0.15;
    const weg = x => { if (x.w > 0) return true; x.o.setEffectiveWeight(0); x.u?.setEffectiveWeight(0); return false; };
    this.einAus = this.einAus.filter(weg);
    this.haltAus = this.haltAus.filter(weg);

    // Gewichte je Hälfte nach Vorrang: Bewegung, ausklingende Bewegungen, Haltung, ausklingende Haltungen, Gang.
    // Unten zählen Bewegung und Haltung nur, wenn sie voll sind und die Figur steht.
    const bewegt = klemm(tempo / 1.2, 0, 1);
    const schichten = [];
    if (this.einmal) schichten.push(this.einmal);
    schichten.push(...this.einAus);
    if (this.haltung) schichten.push(this.haltung);
    schichten.push(...this.haltAus);
    let restO = 1, restU = 1;
    for (const s of schichten) {
      const w = klemm(s.w, 0, 1) * (s.lauf == null ? 1 : 1 - (1 - s.lauf) * t);
      s.o.setEffectiveWeight(w * restO); restO *= 1 - w;
      const wu = s.voll ? w * (1 - bewegt) : 0;
      s.u?.setEffectiveWeight(wu * restU); restU *= 1 - wu;
    }
    const boden = 1 - this.luftAnteil;
    for (const [h, rest] of [['o', restO], ['u', restU]]) {
      g.stand[h]?.setEffectiveWeight(this.gewichte.stand * boden * rest);
      g.gehen[h]?.setEffectiveWeight(this.gewichte.gehen * boden * rest);
      g.laufen[h]?.setEffectiveWeight(this.gewichte.laufen * boden * rest);
      g.luft[h]?.setEffectiveWeight(this.luftAnteil * rest);
    }
    this.mixer.update(dt);
    if (grund) this.ik.anwenden(dt, grund.welt, grund.ohne, grund.fuss, amBoden && !klettert && restU > 0.5);
    this.zielen(dt);

    // Leicht vorlehnen beim Rennen, in der Luft beim Steigen etwas zurück; Ruck klingt schnell ab. Keine Seitenneigung.
    const zielNeig = klettert ? 0.3 : amBoden ? Math.max(0, tempo - W.laufen) / Math.max(1, W.rennen - W.laufen) * 0.07 : (steigt ? -0.05 : 0.03);
    this.neigung += (zielNeig - this.neigung) * Math.min(1, dt * 6);
    this.ruck = Math.max(0, this.ruck - dt * 0.9);
    this.neiger.rotation.z = 0;
    this.neiger.rotation.x = this.neigung + this.ruck;
  }

  // Zielkorrektur: Brust so drehen, dass die Vorwärtsachse der Waffe (oder Hand) zur gewünschten Richtung zeigt.
  // Weich ein- und ausgeblendet, höchstens 50°.
  zielen(dt) {
    const z = this.zielKorrektur;
    this.zielAnteil += ((z && z.an ? 1 : 0) - this.zielAnteil) * Math.min(1, dt * 12);
    if (!z || !this.brust || this.zielAnteil < 0.01) return;
    this.innen.updateMatrixWorld(true);
    const jetzt = z.vorwaerts(new T.Vector3());
    if (!jetzt || jetzt.lengthSq() < 1e-6) return;
    jetzt.normalize();
    const soll = z.richtung.clone().normalize();
    const q = new T.Quaternion().setFromUnitVectors(jetzt, soll);
    const winkel = 2 * Math.acos(klemm(Math.abs(q.w), 0, 1));
    const anteil = this.zielAnteil * (winkel > 0.87 ? 0.87 / winkel : 1);
    q.slerp(new T.Quaternion(), 1 - anteil);
    const bw = this.brust.getWorldQuaternion(new T.Quaternion());
    const pw = this.brust.parent.getWorldQuaternion(new T.Quaternion());
    this.brust.quaternion.copy(pw.invert().multiply(q).multiply(bw));
    this.brust.updateMatrixWorld(true);
  }
}
