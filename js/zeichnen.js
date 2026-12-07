// Die Bühne: Schlachtfeld in 3D, Miniaturen mit sichtbarer Ausrüstung, Markierungen, Effekte und Nachbearbeitung.
// Leben, Zahlen und Texte liegen auf einer 2D-Ebene darüber. Die Oberfläche spielt die Ereignisse des Gefechts
// nacheinander ab (abspielen), die Bühne hält dafür ihren eigenen sichtbaren Stand jeder Figur.
import * as T from '../vendor/drei.js?v=2.13.1';
import { Bausatz, figurBauen, rezeptVon, sockel, teilModell } from './ruestung.js?v=2.13.1';
import { feldBauen, weltPos, hoehe, BX, BZ, R } from './feld.js?v=2.13.1';
import { fleckPatch } from './backen.js?v=2.13.1';
import { kachelnLaden } from './kacheln.js?v=2.13.1';
import { SPALTEN, REIHEN, abschnitt } from './regeln.js?v=2.13.1';
import { koerperNeu } from './koerper.js?v=2.13.1';
import { spaeter } from './hintergrund.js?v=2.13.1';
import * as klang from './klang.js?v=2.13.1';
import { Zauber } from './zauber.js?v=2.13.1';
import { bildHolen, bildAblegen, alleHolen, aufraeumen } from './bildspeicher.js?v=2.13.1';

const MODELLE = ['King', 'Swat', 'Worker', 'Suit', 'Adventurer', 'Farmer', 'Hoodie', 'F_Witch', 'F_Medieval', 'F_Soldier'];
const bausatz = new Bausatz();
let bereit = false;
// Die Kacheln (Stoff, Leder, Metall) mitladen: Porträts werden je Version gespeichert und sollen sie schon tragen
export const geladen = Promise.all([bausatz.laden(MODELLE, new URL('../modelle/figuren/', import.meta.url).href), kachelnLaden()]).then(() => { bereit = true; });
export const istBereit = () => bereit;

const TEAM = { a: '#D6CDB8', b: '#9A3F33' };
const LEISTE = { a: '#D9D0BD', b: '#B0473A' };
// Farbe der Wahl-Markierung: eigene Leute hell, Gegner rot
const WAHL = { a: '#EEF2D0', b: '#E0705A' };

// Trefferkörper fürs Anwählen: unsichtbare Zylinder um Körper und Sockel. Ein Klick trifft so die Figur, die man sieht,
// und bei Überdeckung die vordere.
const TREFFER_KOERPER = new T.CylinderGeometry(0.36, 0.4, 1.9, 10, 1); TREFFER_KOERPER.translate(0, 0.95, 0);
const TREFFER_SOCKEL = new T.CylinderGeometry(0.62, 0.62, 0.22, 16, 1); TREFFER_SOCKEL.translate(0, 0.06, 0);
const TREFFER_MAT = new T.MeshBasicMaterial();
const WAHL_RING = new T.TorusGeometry(0.7, 0.05, 6, 48);

// Ansicht im Gefecht: Drehung um die Hochachse, Neigung, Zoom (1 = ganzes Feld) und Verschiebung auf dem Boden
const NEIG0 = Math.atan2(0.92, 1), NEIG_MIN = 0.45, NEIG_MAX = 1.25, ZOOM_MAX = 3.4;
const ANSICHT0 = () => ({ dreh: 0, neig: NEIG0, zoom: 1, x: 0, z: 0 });

// ---------- Vorlagen: jede Kombination aus Charakter und Ausrüstung wird einmal gebaut und gebacken ----------
const vorlagen = new Map();
function vorlage(id, ausr = {}, unter) {
  const key = id + '|' + unter + '|' + JSON.stringify(ausr);
  if (!vorlagen.has(key)) {
    const rz = rezeptVon(id, ausr, unter), f = figurBauen(bausatz, rz);
    vorlagen.set(key, { wurzel: f.wurzel, clips: f.clips, rz, neu: f.neu, handL: f.handL });
  }
  return vorlagen.get(key);
}
// Im Hintergrund schon bauen, was gleich gebraucht wird (z. B. die Bande im Lager): Liste von { id, ausr, unter }
export function vorlagenVorbereiten(liste) {
  for (const { id, ausr = {}, unter } of liste) spaeter('vorlage|' + id + '|' + unter + '|' + JSON.stringify(ausr), () => geladen.then(() => { vorlage(id, ausr, unter); }));
}
const figurSchluessel = e => e.id + '|' + e.unter + '|' + JSON.stringify(e.ausr || {}) + '|' + e.team;
function glanzTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.3, 'rgba(255,255,255,.55)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
const GLANZ = glanzTextur();
export function glanzSprite(farbe, gross = 0.5, staerke = 0.8) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: GLANZ, color: farbe, transparent: true, opacity: staerke, depthWrite: false, blending: T.AdditiveBlending }));
  s.scale.setScalar(gross); return s;
}

// ---------- Eine Miniatur ----------
export class Figur {
  constructor({ id, ausr, unter, team }, erde) {
    const v = vorlage(id, ausr, unter);
    this.id = id; this.rz = v.rz; this.clips = v.clips; this.team = team; this.v = v; this.neu = !!v.neu;
    this.obj = T.skelettKlonen(v.wurzel);
    // Linke Faust (neue Körper, wenn die linke Hand etwas hält): Knochen dieser Figur und ihre feste Drehung
    this.handL = v.handL ? v.handL.map(([n, q]) => [this.obj.getObjectByName(n), q]).filter(([k]) => k) : null;
    this.mats = []; this.alleMats = [];
    this.obj.traverse(o => { if (o.isSkinnedMesh) { const alt = o.material; o.material = alt.clone(); if (alt.userData.flecken) fleckPatch(o.material); this.alleMats.push(o.material); if (o.material.emissive) { o.material.emissive = new T.Color(0); this.mats.push(o.material); } } });
    const gluehen = []; this.obj.traverse(o => { if (o.name === 'glut' || o.name === 'muendung') gluehen.push(o); });
    for (const o of gluehen) if (o.name === 'glut') o.add(glanzSprite(o.userData.farbe || '#ff8a3c', 0.5, 0.75));
    this.muendung = gluehen.find(o => o.name === 'muendung') || null;
    // Die Schusswaffe, an der die Mündung hängt: wird beim Schießen aufs Ziel gerichtet
    let w = this.muendung; while (w && !w.userData.schusswaffe) w = w.parent;
    this.waffe = w || null; this.waffeQ0 = w ? w.quaternion.clone() : null;
    // Stielwerkzeug mit Ruhehaltung
    this.stiel = null; this.obj.traverse(o => { if (o.userData.ruhe && !this.stiel) this.stiel = o; });
    if (this.stiel) this.stielQ = { ruhe: new T.Quaternion().fromArray(this.stiel.userData.ruhe), kampf: new T.Quaternion().fromArray(this.stiel.userData.kampf) };
    this.obj.scale.setScalar(this.rz.groesse); this.obj.position.y = 0.085;
    this.gruppe = new T.Group();
    this.erde = erde; this.sockel = sockel(0.6, TEAM[team], erde);
    this.gruppe.add(this.sockel, this.obj);
    this.ring = new T.Mesh(WAHL_RING, new T.MeshBasicMaterial({ color: WAHL[team] || WAHL.a, transparent: true, opacity: 0.95, depthWrite: false }));
    this.ring.rotation.x = Math.PI / 2; this.ring.position.y = 0.07; this.ring.renderOrder = 3; this.ring.visible = false; this.gruppe.add(this.ring);
    this.treffer = new T.Group(); this.treffer.visible = false;
    this.trefferKoerper = new T.Mesh(TREFFER_KOERPER, TREFFER_MAT); this.trefferKoerper.scale.y = this.rz.groesse;
    this.treffer.add(this.trefferKoerper, new T.Mesh(TREFFER_SOCKEL, TREFFER_MAT)); this.gruppe.add(this.treffer);
    this.mixer = new T.AnimationMixer(this.obj);
    this.aktionen = {}; this.basis = null; this.basisName = null; this.einmalBis = 0; this.nieder = false;
    this.blick = team === 'a' ? Math.PI : 0; this.obj.rotation.y = this.blick;
    this.weg = null; this.blitz = 0; this.blitzVon = 0.2; this.blitzStark = 0.6; this.leben = 1; this.max = 1;
    this.spiele(this.rz.anim.idle);
  }
  aktion(name) {
    if (!this.aktionen[name]) { const c = this.clips.find(x => x.name === name); if (!c) return null; this.aktionen[name] = this.mixer.clipAction(c); }
    return this.aktionen[name];
  }
  spiele(name) {
    if (this.nieder || this.basisName === name) return;
    const neu = this.aktion(name); if (!neu) return;
    neu.reset().setLoop(T.LoopRepeat).fadeIn(0.2).play();
    if (!this.basis) neu.time = Math.random() * neu.getClip().duration;
    if (this.basis && this.basis !== neu) this.basis.fadeOut(0.2);
    this.basis = neu; this.basisName = name;
  }
  einmal(name, tempo = 1) {
    if (this.nieder) return 0;
    const a = this.aktion(name); if (!a) return 0;
    if (this.einmalAkt && this.einmalAkt !== a) this.einmalAkt.fadeOut(0.08);
    this.basisWeg(a);
    a.reset().setLoop(T.LoopOnce, 1); a.clampWhenFinished = false; a.timeScale = tempo; a.setEffectiveWeight(1).fadeIn(0.08).play();
    this.einmalAkt = a; this.einmalBis = a.getClip().duration / tempo;
    return this.einmalBis;
  }
  // Nahkampf-Hieb: der Clip läuft bis zum Ausholen, hält dort (halt Sekunden, setzt die Bühne passend zum Wurf) und
  // schlägt dann zu. los() kommt, wenn der Schlag losgeht. Gibt die Zeiten in echten Sekunden zurück.
  hieb(name, tempo = 1.4, los = null) {
    if (!this.einmal(name, tempo)) return null;
    const z = this.schlagZeiten(name);
    this.hiebAkt = { a: this.einmalAkt, aus: z.aus, treffer: z.treffer, tempo, halt: 0, gehalten: false, los };
    return { aus: z.aus / tempo, treffer: z.treffer / tempo };
  }
  // Nahkampf-Clip vermessen (einmal je Vorlage und Clip): wann die rechte Hand am weitesten ausgeholt hat (langsamster
  // Punkt vor dem Schlag) und wann sie am schnellsten ist (der Treffer), in Clip-Sekunden.
  schlagZeiten(clip) {
    const S = this.v.schlag ||= {};
    if (S[clip]) return S[clip];
    const c = this.clips.find(x => x.name === clip), hand = this.obj.getObjectByName('WristR');
    const D = c?.duration || 1;
    if (!c || !hand) return (S[clip] = { aus: D * 0.3, treffer: D * 0.45 });
    const knochen = []; this.obj.traverse(o => { if (o.isBone) knochen.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
    const m = new T.AnimationMixer(this.obj), a = m.clipAction(c); a.play();
    const N = 48, pkt = [];
    for (let i = 0; i <= N; i++) { m.setTime(D * i / N * 0.999); this.obj.updateMatrixWorld(true); pkt.push(hand.getWorldPosition(new T.Vector3())); }
    m.stopAllAction(); m.uncacheRoot(this.obj);
    for (const [b, p, q, sc] of knochen) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(sc); }
    this.obj.updateMatrixWorld(true);
    const v = pkt.slice(1).map((p, i) => p.distanceTo(pkt[i]));
    let ti = Math.round(N * 0.15);
    for (let i = ti; i < Math.round(N * 0.85); i++) if (v[i] > v[ti]) ti = i;
    let ai = Math.max(1, Math.round(N * 0.05));
    for (let i = ai; i < ti - 1; i++) if (v[i] < v[ai]) ai = i;
    const treffer = D * (ti + 1) / N, aus = ai < ti - 1 ? D * ai / N : treffer * 0.6;
    return (S[clip] = { aus, treffer });
  }
  // Kurzer Versatz des Körpers (Rückstoß beim Treffer, Ausfallschritt beim Hieb, Ausweichen): in hin Sekunden weg,
  // federnd zurück in zurueck; quetsch staucht ihn dabei kurz (Treffer)
  versatz(x, z, weite, hin = 0.05, zurueck = 0.35, quetsch = 0) {
    if (this.nieder && !quetsch) return;
    const l = Math.hypot(x, z) || 1;
    this.vs = { x: x / l, z: z / l, weite, hin, zurueck, quetsch, t: 0 };
  }
  blitzen(dauer = 0.2, staerke = 0.6) { this.blitz = this.blitzVon = dauer; this.blitzStark = staerke; }
  basisWeg(a) { if (this.basis && this.basis !== a) { this.basis.stopFading(); this.basis.fadeOut(0.1); } }
  basisZurueck() { const b = this.basis; if (!b || this.nieder) return; b.enabled = true; b.setEffectiveWeight(1); b.fadeIn(0.18); }
  // Schuss: Waffe hochreißen, kurz anlegen, dann erst feuern (die Mündung steht dann vorne, nicht unten)
  schiessen(feuer, zielPunkt) {
    if (this.neu && !this.nieder && this.aktion('Gewehr_Zielen') && this.aktion('Gewehr_Schuss')) return this.schiessenNeu(feuer);
    const a = this.nieder ? null : this.aktion(this.rz.anim.fern);
    if (!a) { feuer(); return; }
    if (this.waffe && zielPunkt) this.anlegen = { ziel: zielPunkt, w: 0, nach: -1 };
    if (this.einmalAkt && this.einmalAkt !== a) this.einmalAkt.fadeOut(0.08);
    this.basisWeg(a);
    a.reset().setLoop(T.LoopOnce, 1); a.clampWhenFinished = false; a.timeScale = 1.4; a.setEffectiveWeight(1).fadeIn(0.06).play();
    this.einmalAkt = a; this.einmalBis = 9; this.zielen = { a, halt: 0.17, feuer };
  }
  // Neue Körper: Kolben an die Schulter (Gewehr_Zielen), kurz halten, dann der Schuss mit Rückstoß (Gewehr_Schuss).
  // Die Waffe sitzt dabei fest in beiden Händen, sie wird nicht getrennt vom Körper aufs Ziel gedreht.
  schiessenNeu(feuer) {
    const a = this.aktion('Gewehr_Zielen');
    if (this.einmalAkt && this.einmalAkt !== a) this.einmalAkt.fadeOut(0.08);
    this.basisWeg(a);
    a.reset().setLoop(T.LoopRepeat); a.timeScale = 1; a.setEffectiveWeight(1).fadeIn(0.18).play();
    this.einmalAkt = a; this.einmalBis = 9; this.zielen = { a, halt: 0.38, feuer, neu: true };
  }
  // Die Waffe aus der Animation heraus auf das Ziel drehen; danach mit kleinem Rückstoß zurück in die Haltung
  waffeRichten(dt) {
    const A = this.anlegen, w = this.waffe;
    if (!A || !w) return;
    if (A.nach < 0) A.w = this.zielen?.gehalten ? 1 : Math.min(1, (this.zielen?.a.time || 0) / 0.2);
    else {
      A.nach += dt;
      A.w = A.nach < 0.2 ? 1 : 1 - (A.nach - 0.2) / 0.3;
      if (A.w <= 0 || this.nieder) { w.quaternion.copy(this.waffeQ0); this.anlegen = null; return; }
    }
    const pq = w.parent.getWorldQuaternion(new T.Quaternion());
    const p = w.getWorldPosition(new T.Vector3());
    const d = A.ziel.clone().sub(p).normalize();
    if (A.nach >= 0 && A.nach < 0.2) { d.y += Math.sin(A.nach / 0.2 * Math.PI) * 0.16; d.normalize(); }
    const x = new T.Vector3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x);
    const soll = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, d));
    const ist = pq.clone().multiply(this.waffeQ0);
    w.quaternion.copy(pq.invert().multiply(ist.slerp(soll, A.w)));
  }
  sterben(clip = 'Death') {
    if (this.nieder) return;
    this.mixer.stopAllAction(); this.basis = null; this.basisName = null; this.einmalAkt = null; if (this.zielen) { const f = this.zielen.feuer; this.zielen = null; f(); }
    const a = this.aktion(clip) || this.aktion('Death'); if (a) { a.reset().setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.play(); }
    this.nieder = true; this.trefferKoerper.scale.y = 0.2;
  }
  // Mögliche Tode, in dieser Reihenfolge versucht. Neue Körper: nach hinten (mit Gewehr eigener Sturz) oder nach vorn
  // auf die Knie; die Tode tragen den Körper 0,6 bis 1 m weit, deshalb wählt die Bühne den, für den Platz ist.
  todesClips() {
    if (!this.neu) return ['Death'];
    const liste = this.rz.anim.idle === 'Idle_Gun' ? ['Tod_Gewehr', 'Tod', 'Tod_vorn'] : ['Tod', 'Tod_vorn'];
    if (Math.random() < 0.35) liste.push(liste.shift());
    return liste.filter(n => this.clips.some(c => c.name === n));
  }
  // Wo der Körper am Ende eines Todes liegt: Punkte (Hüfte, Brust, Kopf, Hände) relativ zum Standpunkt, in Weltmaßen und
  // in der Blickrichtung 0. Einmal je Vorlage und Clip aus dem letzten Bild gemessen, ohne die sichtbare Pose zu ändern.
  liegePunkte(clip = 'Death') {
    const L = this.v.liege ||= {};
    if (L[clip]) return L[clip];
    const c = this.clips.find(x => x.name === clip); if (!c) return (L[clip] = []);
    const knochen = []; this.obj.traverse(o => { if (o.isBone) knochen.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
    const rot = this.obj.rotation.y; this.obj.rotation.y = 0;
    const m = new T.AnimationMixer(this.obj), a = m.clipAction(c);
    a.setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.play(); m.update(c.duration);
    this.obj.updateMatrixWorld(true);
    const s = this.obj.scale.x, basis = this.obj.getWorldPosition(new T.Vector3());
    L[clip] = ['Hips', 'Chest', 'Head', 'WristL', 'WristR'].map(n => this.obj.getObjectByName(n)).filter(Boolean)
      .map(b => b.getWorldPosition(new T.Vector3()).sub(basis)).map(p => ({ x: p.x, z: p.z }));
    m.stopAllAction(); m.uncacheRoot(this.obj);
    for (const [b, p, q, sc] of knochen) { b.position.copy(p); b.quaternion.copy(q); b.scale.copy(sc); }
    this.obj.rotation.y = rot; this.obj.updateMatrixWorld(true);
    return L[clip];
  }
  // Marionette: der Leib kämpft für die andere Seite, Sockel und Ring wechseln die Farbe
  seiteWechseln(team) {
    if (this.team === team) return;
    this.team = team;
    this.gruppe.remove(this.sockel); this.sockel = sockel(0.6, TEAM[team], this.erde); this.gruppe.add(this.sockel);
    this.ring.material.color.set(WAHL[team] || WAHL.a);
  }
  aufstehen() {
    if (!this.nieder) return;
    this.liegt = null;
    this.nieder = false; this.mixer.stopAllAction(); this.basis = null; this.basisName = null; this.trefferKoerper.scale.y = this.rz.groesse;
    this.spiele(this.rz.anim.idle);
  }
  // Laufen von Feldmitte zu Feldmitte; über Hindernisse an der Feldkante (Grabenwand, Sandsäcke) wird gesprungen.
  // sprung: Menge der Abschnitte (Index des Startpunkts), auf denen gesprungen wird. Gibt die Dauer zurück.
  laufe(punkte, proFeld = 0.3, sprung = new Set()) {
    const teile = [];
    for (let i = 0; i < punkte.length - 1; i++) {
      const a = punkte[i], b = punkte[i + 1];
      if (!sprung.has(i)) { teile.push({ a, b, dauer: proFeld }); continue; }
      const e1 = a.clone().lerp(b, 0.3).setY(a.y), e2 = a.clone().lerp(b, 0.7).setY(b.y);
      teile.push({ a, b: e1, dauer: proFeld * 0.3 }, { a: e1, b: e2, dauer: proFeld * 0.4 + 0.16, sprung: true }, { a: e2, b, dauer: proFeld * 0.3 });
    }
    this.weg = { teile, i: 0, t: 0 }; this.spiele('Run');
    return teile.reduce((s, t) => s + t.dauer, 0);
  }
  update(dt) {
    if (this.weg) {
      const w = this.weg; w.t += dt;
      while (w.i < w.teile.length && w.t >= w.teile[w.i].dauer) { w.t -= w.teile[w.i].dauer; w.i++; }
      if (w.i >= w.teile.length) { this.gruppe.position.copy(w.teile[w.teile.length - 1].b); this.weg = null; this.spiele(this.rz.anim.idle); }
      else {
        const s = w.teile[w.i], f = w.t / s.dauer;
        this.gruppe.position.lerpVectors(s.a, s.b, f);
        if (s.sprung) {
          // Bogen über die Kante, sicher über die höhere Seite hinweg
          this.gruppe.position.y += Math.sin(f * Math.PI) * (0.42 + Math.max(s.a.y, s.b.y) - this.gruppe.position.y);
        }
        this.blick = Math.atan2(s.b.x - s.a.x, s.b.z - s.a.z);
      }
    }
    const d = Math.atan2(Math.sin(this.blick - this.obj.rotation.y), Math.cos(this.blick - this.obj.rotation.y));
    this.obj.rotation.y += d * Math.min(1, dt * 9);
    this.mixer.update(dt);
    if (this.handL) for (const [k, q] of this.handL) k.quaternion.copy(q);
    if (this.zielen?.neu) {
      const z = this.zielen;
      if ((z.halt -= dt) <= 0) {
        this.zielen = null;
        const s = this.aktion('Gewehr_Schuss');
        z.a.fadeOut(0.06);
        s.reset().setLoop(T.LoopOnce, 1); s.clampWhenFinished = true; s.timeScale = 1; s.setEffectiveWeight(1).fadeIn(0.04).play();
        this.einmalAkt = s; this.einmalBis = s.getClip().duration + 0.3;
        this.obj.updateMatrixWorld(true); z.feuer();
      }
    } else if (this.zielen) {
      const z = this.zielen;
      if (!z.gehalten && z.a.time >= 0.2) { z.a.timeScale = 0; z.gehalten = true; }
      if (z.gehalten && (z.halt -= dt) <= 0) {
        this.zielen = null; z.a.timeScale = 1.5; this.einmalBis = (z.a.getClip().duration - z.a.time) / 1.5;
        if (this.anlegen) this.anlegen.nach = 0;
        this.obj.updateMatrixWorld(true); z.feuer();
      }
    }
    if (this.hiebAkt) {
      const h = this.hiebAkt;
      if (this.nieder || h.a !== this.einmalAkt) this.hiebAkt = null;
      else {
        if (!h.gehalten && !h.losGemeldet && h.halt > 0 && h.a.time >= h.aus) { h.a.timeScale = 0; h.gehalten = true; }
        if (h.gehalten) { this.einmalBis += dt; if ((h.halt -= dt) <= 0) { h.a.timeScale = h.tempo; h.gehalten = false; } }
        if (!h.gehalten && !h.losGemeldet && h.a.time >= h.aus) { h.losGemeldet = true; h.los?.(); }
        if (h.a.time >= h.treffer) this.hiebAkt = null;
      }
    }
    if (this.vs) {
      const s = this.vs, G = this.rz.groesse; s.t += dt;
      const u = s.t < s.hin ? s.t / s.hin : Math.min(1, (s.t - s.hin) / s.zurueck);
      const k = s.t < s.hin ? 1 - (1 - u) * (1 - u) : 1 - u * u * (3 - 2 * u), q = s.quetsch * k;
      this.obj.position.x = s.x * s.weite * k; this.obj.position.z = s.z * s.weite * k;
      this.obj.scale.set(G * (1 + q * 0.5), G * (1 - q), G * (1 + q * 0.5));
      if (s.t >= s.hin + s.zurueck) { this.vs = null; this.obj.position.x = this.obj.position.z = 0; this.obj.scale.setScalar(G); }
    }
    this.waffeRichten(dt);
    if (this.stiel) { const ziel = this.einmalAkt && !this.zielen ? this.stielQ.kampf : this.stielQ.ruhe; this.stiel.quaternion.slerp(ziel, Math.min(1, dt * 14)); }
    if (this.einmalBis > 0) { this.einmalBis -= dt; if (this.einmalBis <= 0.12 && this.einmalAkt) { this.einmalAkt.fadeOut(0.15); this.einmalAkt = null; this.basisZurueck(); } }
    // Aufleuchten beim Treffer: die ersten Bilder fast weiß, dann schnell weg
    if (this.blitz > 0) { this.blitz -= dt; const u = Math.min(1, Math.max(0, this.blitz) / this.blitzVon * 1.35), v = u * u * this.blitzStark * 2.4; for (const m of this.mats) m.emissive.setRGB(v, v * 0.88, v * 0.8); }
  }
  entsorgen() { this.mixer.stopAllAction(); this.gruppe.removeFromParent(); for (const m of this.alleMats) m.dispose(); this.ring.material.dispose(); }
}

const schussArt = waffe => ({ gaswerfer: 'gas', flammenwerfer: 'feuer', giesskelle: 'feuer' }[waffe] || 'kugel');
const FLUG = { kugel: 0.11, gas: 0.34, feuer: 0.34 };

// ---------- Hex-Markierungen ----------
function hexForm(rad) {
  const s = new T.Shape();
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3, x = Math.cos(a) * rad, y = Math.sin(a) * rad; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  s.closePath(); return s;
}
const HEX_FLAECHE = new T.ShapeGeometry(hexForm(R * 0.93)); HEX_FLAECHE.rotateX(-Math.PI / 2);
const HEX_RAND = (() => { const s = hexForm(R * 0.95), loch = new T.Path(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3, x = Math.cos(a) * R * 0.8, y = Math.sin(a) * R * 0.8; i ? loch.lineTo(x, y) : loch.moveTo(x, y); } s.holes.push(loch); const g = new T.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g; })();
const MARK_ART = {
  erreichbar: { geo: HEX_FLAECHE, farbe: '#C9D19A', alpha: 0.075 },
  rennen: { geo: HEX_FLAECHE, farbe: '#C9B98F', alpha: 0.07 },
  pfad: { geo: HEX_FLAECHE, farbe: '#DDE4AE', alpha: 0.2 },
  aufstellen: { geo: HEX_FLAECHE, farbe: '#C9D19A', alpha: 0.07 },
  nah: { geo: HEX_RAND, farbe: '#D0533F', alpha: 0.85 },
  fern: { geo: HEX_RAND, farbe: '#E39A45', alpha: 0.85 },
  freund: { geo: HEX_RAND, farbe: '#8FB878', alpha: 0.85 },
  feld: { geo: HEX_FLAECHE, farbe: '#E3B35A', alpha: 0.09 },
  flaeche: { geo: HEX_FLAECHE, farbe: '#E3833A', alpha: 0.24 },
  hover: { geo: HEX_RAND, farbe: '#F2E6C8', alpha: 0.9 },
  info: { geo: HEX_RAND, farbe: '#A9C7DA', alpha: 0.95 },
  hinweis: { geo: HEX_RAND, farbe: '#E8C46A', alpha: 0.95, puls: true },
  hinweisFlaeche: { geo: HEX_FLAECHE, farbe: '#E8C46A', alpha: 0.16, puls: true },
  bereit: { geo: HEX_RAND, farbe: '#BFD88A', alpha: 0.9, puls: true },
  reichweite: { geo: HEX_FLAECHE, farbe: '#E39A45', alpha: 0.06 },
  gesperrt: { geo: HEX_RAND, farbe: '#8C8A84', alpha: 0.7 },
};

export class Buehne {
  // fokus (optional): liefert den Bereich im Canvas, in dessen Mitte die Figur stehen soll ({ x, b } in CSS-Pixeln)
  constructor(canvas, fokus = null) {
    this.c = canvas; this.fokus = fokus;
    this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.2; this.r.outputColorSpace = T.SRGBColorSpace;
    this.szene = new T.Scene();
    this.kamera = new T.PerspectiveCamera(30, 1, 0.5, 140);
    this.feld = feldBauen(this.r, this.szene);
    this.ueber = document.createElement('canvas');
    this.ueber.className = 'ueber'; this.ueber.setAttribute('aria-hidden', 'true');
    canvas.after(this.ueber);
    this.g = this.ueber.getContext('2d');
    this.dpr = 1; this.b = 0; this.h = 0; this.s = 30; this.stufe = 1; this.festgelegt = false; this.hochVersucht = false;
    this.rand = { oben: 60, unten: 120, links: 20, rechts: 20 };
    this.figuren = new Map(); this.effekte = []; this.zahlen = []; this.texte = [];
    // Treffer-Wucht: wucht nur im echten Gefecht (das Gefecht hinter dem Menü bleibt still und ruhig), wackelnAn aus den
    // Einstellungen. termine: kleine Zeitpläne in echter Zeit (Hieb passend zum Wurf), stopp: Anhalten beim Treffer.
    this.wucht = false; this.wackelnAn = true; this.termine = []; this.stopp = 0; this.wackel = null; this.schlagBild = 0;
    // Zauber- und Fähigkeits-Effekte in Schichten (js/zauber.js)
    this.zauber = new Zauber(this);
    this.ray = new T.Raycaster(); this.ebene = new T.Plane(new T.Vector3(0, 1, 0), 0);
    this.markGruppe = new T.Group(); this.szene.add(this.markGruppe); this.markPool = [];
    this.gefecht = null; this.letzteZeit = 0; this.messung = { n: 0, t: 0, start: 0 };
    // Wahl-Feld unter der gewählten Figur: Fläche und Rand, folgt der Figur auch beim Laufen
    this.wahlFlaeche = new T.Mesh(HEX_FLAECHE, new T.MeshBasicMaterial({ color: WAHL.a, transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.wahlRand = new T.Mesh(HEX_RAND, new T.MeshBasicMaterial({ color: WAHL.a, transparent: true, opacity: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    for (const m of [this.wahlFlaeche, this.wahlRand]) { m.renderOrder = 2; m.visible = false; this.szene.add(m); }
    this.ansicht = ANSICHT0(); this.ansichtSoll = ANSICHT0(); this.steuerAn = false; this.gezogen = false; this.geste = null;
    this.steuerungBauen(canvas);
    this.nachbearbeitung();
    this.blitzLicht(new T.Vector3(0, -50, 0), '#000000', 0, 0.01); this.blitzLicht(new T.Vector3(0, -50, 0), '#000000', 0, 0.01);
  }

  // ---------- Nachbearbeitung: leichte Unschärfe oben/unten, Farbe, Vignette, Korn ----------
  nachbearbeitung() {
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    this.komp = new T.EffectComposer(this.r, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 2 }));
    this.komp.addPass(new T.RenderPass(this.szene, this.kamera));
    this.komp.addPass(new T.OutputPass());
    const unschaerfe = (rx, ry) => new T.ShaderPass({
      uniforms: { tDiffuse: { value: null }, aufl: { value: new T.Vector2(1, 1) }, richtung: { value: new T.Vector2(rx, ry) }, fokus: { value: 0.5 }, breite: { value: 0.32 }, staerke: { value: 1.5 } },
      vertexShader: vs,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 aufl, richtung; uniform float fokus, breite, staerke; varying vec2 vUv;
      void main(){ float d = abs(vUv.y - fokus); float b = smoothstep(breite, breite + 0.28, d) * staerke; if (b < 0.05) { gl_FragColor = texture2D(tDiffuse, vUv); return; } vec4 s = vec4(0.0); float w = 0.0;
        for (int i = -4; i <= 4; i++) { float f = float(i) * 1.5; float g = exp(-f * f / 14.0); s += texture2D(tDiffuse, vUv + richtung * f * b / aufl) * g; w += g; }
        gl_FragColor = s / w; }`,
    });
    this.tsH = unschaerfe(1, 0); this.tsV = unschaerfe(0, 1);
    this.komp.addPass(this.tsH); this.komp.addPass(this.tsV);
    this.abschluss = new T.ShaderPass({
      uniforms: { tDiffuse: { value: null }, aufl: { value: new T.Vector2(1, 1) }, zeit: { value: 0 }, schlag: { value: 0 } },
      vertexShader: vs,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 aufl; uniform float zeit, schlag; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 0.82);
        c *= mix(vec3(0.93, 0.98, 1.03), vec3(1.04, 1.0, 0.93), smoothstep(0.05, 0.6, l));
        c = (c - 0.5) * 1.07 + 0.5 + vec3(0.008, 0.01, 0.012);
        vec2 v = (vUv - 0.5) * vec2(1.05, 1.2); c *= clamp(1.0 - dot(v, v) * 0.6, 0.0, 1.0);
        c += (hash(vUv * aufl + fract(zeit)) - 0.5) * 0.028;
        // Einschlag-Bild (kritischer Treffer, Tod): ein, zwei Bilder hart schwarz-weiß und umgekehrt
        if (schlag > 0.0) { float s = smoothstep(0.16, 0.26, dot(c, vec3(0.299, 0.587, 0.114))); c = mix(c, mix(vec3(0.93, 0.89, 0.8), vec3(0.05, 0.04, 0.035), s), schlag); }
        gl_FragColor = vec4(c, 1.0); }`,
    });
    this.komp.addPass(this.abschluss);
  }

  // ---------- Größe und Kamera ----------
  groesse(erzwingen = false) {
    const STUFEN = [Math.min(devicePixelRatio || 1, 1.5), 1, 0.8, 0.66];
    const dpr = STUFEN[this.stufe], b = this.c.clientWidth, h = this.c.clientHeight;
    if (erzwingen || b !== this.b || h !== this.h || dpr !== this.dpr) {
      this.b = b; this.h = h; this.dpr = dpr;
      this.r.setPixelRatio(dpr); this.r.setSize(b, h, false);
      this.komp.setPixelRatio(dpr); this.komp.setSize(b, h);
      for (const p of [this.tsH, this.tsV, this.abschluss]) p.uniforms.aufl.value.set(b * dpr, h * dpr);
      const du = Math.min(2, devicePixelRatio || 1);
      this.ueber.width = Math.round(b * du); this.ueber.height = Math.round(h * du); this.uDpr = du;
      this.layout();
    }
  }
  setzeRand(r) { this.rand = r; this.layout(); }
  // Titelszene: tiefe Kamera, die langsam über das Feld schwenkt, ohne Raster und Balken
  kino(an, links = 0.4) {
    this.kinoModus = an; this.kinoLinks = links;
    this.r.toneMappingExposure = an ? 1.45 : 1.2;
    this.feld.raster(!an); this.feld.irrlichterZeigen(an);
    if (!an) this.layout();
  }
  kinoKamera(zeit) {
    const k = this.kamera;
    k.aspect = this.b / this.h; k.clearViewOffset(); k.fov = 34;
    // Ziel: die Figur, die gerade handelt (sonst die Mitte aller), weich nachgeführt
    let ziel = null;
    const fokus = this.kinoFokus != null ? this.figuren.get(this.kinoFokus) : null;
    if (fokus) ziel = fokus.gruppe.position.clone().setY(fokus.gruppe.position.y + 0.9);
    else {
      let sx = 0, sz = 0, n = 0;
      for (const f of this.figuren.values()) if (!f.nieder) { sx += f.gruppe.position.x; sz += f.gruppe.position.z; n++; }
      ziel = new T.Vector3(n ? sx / n : 0, 0.9, n ? sz / n : 0);
    }
    this.kinoZiel = this.kinoZiel || ziel.clone();
    this.kinoZiel.lerp(ziel, 0.012);
    const w = 0.5 + Math.sin(zeit * 0.03) * 0.9, abst = 10.5 + Math.sin(zeit * 0.045) * 1.5;
    k.position.set(this.kinoZiel.x + Math.sin(w) * abst, this.kinoZiel.y + 3.6 + Math.sin(zeit * 0.06) * 0.7, this.kinoZiel.z + Math.cos(w) * abst);
    k.lookAt(this.kinoZiel);
    // Bild nach rechts schieben, links bleibt Platz für das Menü
    if (this.kinoLinks) k.setViewOffset(this.b, this.h, -this.b * this.kinoLinks * 0.5, 0, this.b, this.h);
    k.updateProjectionMatrix();
    this.szene.fog.near = 7; this.szene.fog.far = 30;
    this.tsH.uniforms.fokus.value = this.tsV.uniforms.fokus.value = 0.42;
    this.tsH.uniforms.breite.value = this.tsV.uniforms.breite.value = 0.12;
  }
  // Kamera fürs Gefecht. Zoom 1 zeigt das ganze Feld im freien Bereich zwischen den Tafeln; gedreht, geneigt,
  // gezoomt und verschoben wird um einen Punkt am Boden, der in der Mitte des freien Bereichs liegt.
  layout() {
    if (!this.b || this.kinoModus) return;
    const k = this.kamera, A = this.ansicht, Q = this.rand;
    k.fov = 30; k.aspect = this.b / this.h; k.clearViewOffset();
    const frei = { x: Q.links, y: Q.oben, b: Math.max(50, this.b - Q.links - Q.rechts), h: Math.max(50, this.h - Q.oben - Q.unten) };
    const schluessel = [this.b, this.h, Q.oben, Q.unten, Q.links, Q.rechts].join(',');
    if (this.passSchluessel !== schluessel) { this.passSchluessel = schluessel; this.pass = new Map(); this.mitte = this.mitteFinden(frei); }
    const pk = A.dreh.toFixed(3) + '|' + A.neig.toFixed(3);
    let d0 = this.pass.get(pk);
    if (d0 == null) { d0 = this.abstandFinden(frei, A.dreh, A.neig, this.mitte); if (this.pass.size > 300) this.pass.clear(); this.pass.set(pk, d0); }
    const ziel = new T.Vector3(this.mitte.x + A.x, 0, this.mitte.z + A.z), d = d0 / A.zoom;
    this.kameraStellen(ziel, A.dreh, A.neig, d);
    this.fokusPunkt = [frei.x + frei.b / 2, frei.y + frei.h / 2];
    k.setViewOffset(this.b, this.h, this.b / 2 - this.fokusPunkt[0], this.h / 2 - this.fokusPunkt[1], this.b, this.h);
    k.updateProjectionMatrix(); k.updateMatrixWorld();
    this.szene.fog.near = d + 4; this.szene.fog.far = d + 38;
    const fokus = 1 - this.fokusPunkt[1] / this.h;
    this.tsH.uniforms.fokus.value = this.tsV.uniforms.fokus.value = fokus;
    this.tsH.uniforms.breite.value = this.tsV.uniforms.breite.value = Math.max(0.22, frei.h / this.h * 0.48);
    this.tsH.uniforms.staerke.value = this.tsV.uniforms.staerke.value = 1.5 / A.zoom;
    // Größe eines Felds auf dem Bildschirm (Radius in Pixeln) an der Bildmitte, für Leisten und Abstände
    const [ax, ay] = this.bildschirm(ziel.x, 0, ziel.z), [bx, by] = this.bildschirm(ziel.x + Math.cos(A.dreh) * R, 0, ziel.z - Math.sin(A.dreh) * R);
    this.s = Math.hypot(bx - ax, by - ay);
  }
  kameraStellen(ziel, dreh, neig, d) {
    const k = this.kamera;
    k.position.set(ziel.x + Math.sin(dreh) * Math.cos(neig) * d, ziel.y + Math.sin(neig) * d, ziel.z + Math.cos(dreh) * Math.cos(neig) * d);
    k.lookAt(ziel); k.updateProjectionMatrix(); k.updateMatrixWorld();
  }
  // Ausdehnung des Felds (mit Figurenhöhe) auf dem Bildschirm, ohne Bildverschiebung
  feldRahmen() {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const p = new T.Vector3();
    for (const x of [-BX + 0.3, BX - 0.3]) for (const z of [-BZ + 0.3, BZ - 0.1]) for (const y of [0, 1.7]) {
      p.set(x, y, z).project(this.kamera);
      const sx = (p.x + 1) / 2 * this.b, sy = (1 - p.y) / 2 * this.h;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { x0, x1, y0, y1 };
  }
  // Kleinster Abstand, bei dem das ganze Feld in den freien Bereich passt
  abstandFinden(frei, dreh, neig, mitte) {
    let lo = 4, hi = 200;
    for (let i = 0; i < 26; i++) { const d = (lo + hi) / 2; this.kameraStellen(mitte, dreh, neig, d); const q = this.feldRahmen(); if (q.x1 - q.x0 <= frei.b && q.y1 - q.y0 <= frei.h) hi = d; else lo = d; }
    return hi;
  }
  // Bodenpunkt, um den gedreht wird: so gewählt, dass das Feld in der Grundansicht mittig im freien Bereich sitzt
  mitteFinden(frei) {
    let m = new T.Vector3(0, 0, 0.4);
    for (let i = 0; i < 3; i++) {
      this.kameraStellen(m, 0, NEIG0, this.abstandFinden(frei, 0, NEIG0, m));
      const q = this.feldRahmen(), p = this.bodenUnter((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2);
      if (p) m = p;
    }
    return m;
  }
  bodenUnter(sx, sy, y = 0) {
    const ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(sx / this.b * 2 - 1, -(sy / this.h) * 2 + 1), this.kamera);
    const p = new T.Vector3(); return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), p) ? p : null;
  }

  // ---------- Ansicht steuern: Maus, Finger und Tasten ----------
  // Links ziehen schiebt, rechts (oder mittlere Taste, Umschalt + links) ziehen dreht und neigt, Mausrad zoomt zum Mauszeiger.
  // Zwei Finger: zusammenziehen zoomt, drehen dreht, gemeinsam ziehen schiebt.
  steuerung(an) { this.steuerAn = an; this.zeiger?.clear(); this.geste = null; this.gezogen = false; }
  klickGesperrt() { const g = this.gezogen; this.gezogen = false; return g; }
  ziehtGerade() { return !!this.geste?.aktiv; }
  // Zurück zur Grundansicht, dabei auf dem kürzesten Weg zurückdrehen statt alle Umdrehungen zurückzuspulen
  ansichtZuruecksetzen(sofort = false) {
    if (sofort) { this.ansichtSoll = ANSICHT0(); this.ansicht = ANSICHT0(); this.layout(); return; }
    const u = Math.PI * 2, voll = Math.round(this.ansicht.dreh / u) * u;
    this.ansichtSoll = { ...ANSICHT0(), dreh: voll };
  }
  // Ansicht wie vor dem Neuladen der Seite, sofort
  ansichtSetzen(a) {
    const n = ANSICHT0();
    for (const k of Object.keys(n)) if (Number.isFinite(a?.[k])) n[k] = a[k];
    this.ansichtBegrenzen(n); this.ansichtSoll = n; this.ansicht = { ...n }; this.layout();
  }
  ansichtDrehen(w) { this.ansichtSoll.dreh += w; }
  ansichtNeigen(w) { this.ansichtSoll.neig += w; this.ansichtBegrenzen(this.ansichtSoll); }
  ansichtZoom(f) { const [x, y] = this.fokusPunkt || [this.b / 2, this.h / 2]; this.zoomUm(x, y, f); }
  // Verschieben in Blickrichtung: rechts/vor in Welt-Einheiten
  ansichtSchieben(rechts, vor) {
    const S = this.ansichtSoll, d = S.dreh;
    S.x += Math.cos(d) * rechts - Math.sin(d) * vor; S.z += -Math.sin(d) * rechts - Math.cos(d) * vor;
    this.ansichtBegrenzen(S);
  }
  ansichtGeaendert() { const A = this.ansichtSoll; return Math.abs(A.dreh) > 0.01 || Math.abs(A.neig - NEIG0) > 0.01 || A.zoom > 1.01 || Math.abs(A.x) > 0.05 || Math.abs(A.z) > 0.05; }
  ansichtBegrenzen(S) {
    S.zoom = Math.min(ZOOM_MAX, Math.max(1, S.zoom));
    S.neig = Math.min(NEIG_MAX, Math.max(NEIG_MIN, S.neig));
    const m = this.mitte || { x: 0, z: 0 };
    S.x = Math.min(BX - m.x, Math.max(-BX - m.x, S.x)); S.z = Math.min(BZ - m.z, Math.max(-BZ - m.z, S.z));
  }
  zoomUm(sx, sy, f, sofort = false) {
    const S = this.ansichtSoll, alt = S.zoom, neu = Math.min(ZOOM_MAX, Math.max(1, alt * f));
    if (Math.abs(neu - alt) < 1e-5) return;
    const G = this.bodenUnter(sx, sy), m = this.mitte || { x: 0, z: 0 };
    if (G) { const t = 1 - alt / neu; S.x += (G.x - m.x - S.x) * t; S.z += (G.z - m.z - S.z) * t; }
    S.zoom = neu;
    // Ganz herausgezoomt: wieder das ganze Feld zeigen
    if (!sofort && neu <= 1.0001) { S.x = 0; S.z = 0; }
    this.ansichtBegrenzen(S);
    if (sofort) this.ansichtSofort();
  }
  ansichtSofort() { Object.assign(this.ansicht, this.ansichtSoll); this.layout(); }
  // Weicher Übergang zur Soll-Ansicht (Tasten, Knöpfe, Mausrad)
  ansichtBewegen(dt) {
    const A = this.ansicht, S = this.ansichtSoll, a = 1 - Math.exp(-dt * 11);
    let an = false;
    for (const k of ['dreh', 'neig', 'zoom', 'x', 'z']) {
      const d = S[k] - A[k];
      if (!d) continue;
      A[k] = Math.abs(d) < 1e-4 ? S[k] : A[k] + d * a; an = true;
    }
    return an;
  }
  steuerungBauen(c) {
    const Z = this.zeiger = new Map();
    const mitte = p => ({ x: p.reduce((s, q) => s + q.x, 0) / p.length, y: p.reduce((s, q) => s + q.y, 0) / p.length });
    const abst = p => p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0;
    const winkel = p => p.length > 1 ? Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) : 0;
    const neu = () => {
      const p = [...Z.values()];
      if (!p.length) { this.geste = null; return; }
      const m = mitte(p);
      this.geste = { aktiv: this.geste?.aktiv || false, n: p.length, x0: m.x, y0: m.y, lx: m.x, ly: m.y, abst: abst(p), winkel: winkel(p), boden: null,
        art: p.length > 1 ? 'zwei' : (p[0].knopf === 1 || p[0].knopf === 2 || p[0].shift) ? 'drehen' : 'schieben' };
    };
    c.addEventListener('pointerdown', e => {
      if (!this.steuerAn || this.kinoModus) return;
      if (!Z.size) this.gezogen = false;
      Z.set(e.pointerId, { x: e.clientX, y: e.clientY, knopf: e.button, shift: e.shiftKey, touch: e.pointerType === 'touch' });
      try { c.setPointerCapture(e.pointerId); } catch { /* egal */ }
      neu();
    });
    c.addEventListener('pointermove', e => {
      const p = Z.get(e.pointerId), G = this.geste;
      if (!p || !G || !this.steuerAn) return;
      p.x = e.clientX; p.y = e.clientY;
      const pts = [...Z.values()], m = mitte(pts), S = this.ansichtSoll;
      if (!G.aktiv) {
        if (G.n < 2 && Math.hypot(m.x - G.x0, m.y - G.y0) < (p.touch ? 10 : 5)) return;
        G.aktiv = true; this.gezogen = true;
      }
      if (G.art === 'schieben') {
        if (!G.boden) G.boden = this.bodenUnter(G.lx, G.ly);
        const jetzt = this.bodenUnter(m.x, m.y);
        if (G.boden && jetzt) { S.x += G.boden.x - jetzt.x; S.z += G.boden.z - jetzt.z; }
      } else if (G.art === 'drehen') {
        S.dreh -= (m.x - G.lx) * 0.006; S.neig += (m.y - G.ly) * 0.004;
      } else {
        const a = this.bodenUnter(G.lx, G.ly), b = this.bodenUnter(m.x, m.y);
        if (a && b) { S.x += a.x - b.x; S.z += a.z - b.z; }
        const ab = abst(pts), w = winkel(pts);
        if (G.abst > 0 && ab > 0) this.zoomUm(m.x, m.y, ab / G.abst, true);
        S.dreh -= Math.atan2(Math.sin(w - G.winkel), Math.cos(w - G.winkel));
        G.abst = ab; G.winkel = w;
      }
      G.lx = m.x; G.ly = m.y;
      this.ansichtBegrenzen(S); this.ansichtSofort();
    });
    const los = e => { if (!Z.has(e.pointerId)) return; Z.delete(e.pointerId); neu(); };
    c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los);
    c.addEventListener('wheel', e => {
      if (!this.steuerAn || this.kinoModus) return;
      e.preventDefault();
      this.zoomUm(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016)));
    }, { passive: false });
  }
  bildschirm(x, y, z) { const p = new T.Vector3(x, y, z).project(this.kamera); return [(p.x + 1) / 2 * this.b, (1 - p.y) / 2 * this.h, p.z]; }
  hexPos(c, r, y = 0) { const [x, z] = weltPos(c, r); return this.bildschirm(x, this.feld.boden(c, r) + y, z); }
  welt(c, r) { const [x, z] = weltPos(c, r); return new T.Vector3(x, this.feld.boden(c, r), z); }
  frontMalen() {
    const g = this.gefecht;
    if (!g?.front) { this.feld.frontZeigen(null); return; }
    this.feld.frontZeigen((c, r) => r >= g.front[abschnitt(c)] ? 'a' : 'b', { a: TEAM.a, b: TEAM.b });
  }
  // Liegt zwischen zwei Nachbarfeldern etwas, über das man springen muss? (Grabenwand, Sandsackring)
  hindernis([ac, ar], [bc, br]) {
    const g = this.gefecht, fa = g?.feld(ac, ar), fb = g?.feld(bc, br);
    if (!fa || !fb) return false;
    const [ax, az] = weltPos(ac, ar), [bx, bz] = weltPos(bc, br);
    const i = ((Math.round((Math.atan2(bz - az, bx - ax) - Math.PI / 3) / (Math.PI / 3)) % 6) + 6) % 6, j = (i + 3) % 6;
    const sack = [0, 1, 3, 4];
    if ((fa.typ === 'graben') !== (fb.typ === 'graben')) return true;
    if (fa.typ === 'deckung' && sack.includes(i)) return true;
    if (fb.typ === 'deckung' && sack.includes(j)) return true;
    return false;
  }
  hexUnter(sx, sy) {
    this.ray.setFromCamera(new T.Vector2(sx / this.b * 2 - 1, -(sy / this.h) * 2 + 1), this.kamera);
    // Zweimal schneiden: erst auf Höhe 0, dann auf der Höhe des getroffenen Felds (Anhöhen, Brücken)
    let best = null, bd = Infinity, y = 0;
    for (let runde = 0; runde < 3; runde++) {
      this.ebene.constant = -y;
      const p = new T.Vector3(); if (!this.ray.ray.intersectPlane(this.ebene, p)) return null;
      best = null; bd = Infinity;
      for (let r = 0; r < REIHEN; r++) for (let c = 0; c < SPALTEN; c++) { const [x, z] = weltPos(c, r), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = { c, r }; } }
      const ny = Math.max(-0.5, this.feld.boden(best.c, best.r));
      if (Math.abs(ny - y) < 0.05) break;
      y = ny;
    }
    this.ebene.constant = 0;
    return bd < R * 1.02 ? best : null;
  }
  // Figur unter dem Zeiger: Strahl gegen die Trefferkörper, die vorderste stehende Figur gewinnt
  figurUnter(sx, sy) {
    if (!this.figuren.size) return null;
    this.ray.setFromCamera(new T.Vector2(sx / this.b * 2 - 1, -(sy / this.h) * 2 + 1), this.kamera);
    const zuN = new Map(), ziele = [];
    for (const [n, f] of this.figuren) { zuN.set(f.treffer, n); ziele.push(f.treffer); }
    const treffer = this.ray.intersectObjects(ziele, true);
    let liegend = null;
    for (const t of treffer) {
      const n = zuN.get(t.object.parent); if (n == null) continue;
      if (!this.figuren.get(n).nieder) return n;
      if (liegend == null) liegend = n;
    }
    return liegend;
  }
  figurBildschirm(n, hoeheY = 2.1) { const f = this.figuren.get(n); if (!f) return null; const p = f.gruppe.position; return this.bildschirm(p.x, p.y + hoeheY * f.rz.groesse, p.z); }

  // ---------- Gefecht anzeigen ----------
  zeigeGefecht(g) {
    for (const f of this.figuren.values()) f.entsorgen();
    this.figuren.clear(); this.effekte.forEach(e => { if (e.fest) e.o.intensity = 0; else e.o.removeFromParent(); }); this.effekte = []; this.zahlen = []; this.texte = [];
    this.termine = []; this.stopp = 0; this.wackel = null; this.schlagBild = 0; this.angriffJetzt = null; this.letzterSchlag = null; this.schweifWeg(); this.zauber.leeren();
    this.gefecht = g;
    if (!g) { this.feld.frontZeigen(null); return; }
    // Modelle noch nicht da: Gelände schon zeigen, Figuren kommen nach dem Laden
    if (!bereit) { this.feld.gelaende(g.felder); geladen.then(() => { if (this.gefecht === g) this.zeigeGefecht(g); }); return; }
    this.feld.gelaende(g.felder);
    for (const st of g.stellungen || []) if (st.team) this.feld.feldzeichenFarbe(st.c, st.r, TEAM[st.team]);
    this.frontMalen();
    this.feld.wolken(g.felder);
    for (const f of g.figuren) {
      if (f.c < 0) continue;
      const e = { id: f.id, ausr: f.ausr, unter: f.unter, team: f.team };
      const fig = this.vorrat?.get(figurSchluessel(e))?.pop() || new Figur(e, this.feld.sockelErde);
      fig.gruppe.position.copy(this.welt(f.c, f.r));
      fig.leben = f.leben; fig.max = f.max; fig.c = f.c; fig.r = f.r;
      this.szene.add(fig.gruppe); this.figuren.set(f.n, fig);
      if (f.nieder) { this.niederlegen(fig, true); fig.mixer.update(5); }
    }
    // Was im Vorrat übrig ist, später wegräumen (erst wenn das Gefecht einmal gezeichnet ist, dann bleiben die Shader)
    if (this.vorrat?.size) { const rest = [...this.vorrat.values()].flat(); this.vorrat.clear(); setTimeout(() => { for (const f of rest) f.entsorgen(); }, 8000); }
  }
  // ---------- Vorrat: das nächste Gefecht im Hintergrund vorbereiten ----------
  // Figuren bauen und ihre Shader übersetzen, das Gelände schon aufbauen. eintraege: { id, ausr, unter, team }
  vorwaermen(eintraege, felder = null) {
    if (!this.vorrat) { this.vorrat = new Map(); this.vorratRunde = 0; }
    const runde = ++this.vorratRunde, soll = new Map();
    for (const e of eintraege) { const k = figurSchluessel(e); soll.set(k, (soll.get(k) || 0) + 1); }
    if (felder) spaeter('gelaende|' + runde, () => { if (!this.gefecht && runde === this.vorratRunde) this.feld.gelaende(felder); }, true);
    eintraege.forEach((e, i) => spaeter('vorrat|' + runde + '|' + i, () => geladen.then(() => {
      if (this.gefecht || runde !== this.vorratRunde) return;
      const k = figurSchluessel(e), da = this.vorrat.get(k) || [];
      if (da.length >= soll.get(k)) return;
      const fig = new Figur(e, this.feld.sockelErde);
      da.push(fig); this.vorrat.set(k, da);
      this.uebersetzen(fig.gruppe);
    }), true));
    spaeter('szene|' + runde, () => { if (!this.gefecht) this.uebersetzen(this.szene); }, true);
  }
  // Shader übersetzen lassen, ohne zu warten (der Browser macht das nebenher). Gezeichnet wird ins Bild der
  // Nachbearbeitung, also auch so übersetzen, sonst passen die Shader nicht (Farbraum, Tonwerte).
  uebersetzen(obj) {
    if (!this.r.compileAsync) return;
    const vorher = this.r.getRenderTarget();
    this.r.setRenderTarget(this.komp.readBuffer);
    try { this.r.compileAsync(obj, this.kamera, this.szene).catch(() => {}); } finally { this.r.setRenderTarget(vorher); }
  }
  // Tod ohne Durchdringen: neue Körper wählen den Sturz (nach hinten oder nach vorn) und drehen sich wenn nötig in die
  // nächste Richtung, in der der liegende Körper weder Mauern, Sandsäcke, ansteigenden Boden noch andere Figuren schneidet.
  // Zuerst die eigene Blickrichtung mit jedem Sturz, dann schrittweise weiter gedreht.
  niederlegen(fig, sofort = false) {
    if (fig.nieder) return;
    let clip = 'Death';
    if (fig.neu) {
      const f = this.fallRichtung(fig);
      fig.blick = f.blick; clip = f.clip;
      if (sofort) fig.obj.rotation.y = fig.blick;
    }
    fig.sterben(clip);
  }
  fallRichtung(fig) {
    const arten = fig.todesClips().map(clip => ({ clip, pkt: fig.liegePunkte(clip) })).filter(a => a.pkt.length);
    if (!arten.length) return { blick: fig.blick, clip: 'Death' };
    const o = fig.gruppe.position;
    const hindernisse = [];
    const sichtbar = x => { for (let p = x; p; p = p.parent) if (!p.visible) return false; return true; };
    this.feld.gruppe.traverse(m => {
      if (!m.isMesh || !m.material || Array.isArray(m.material)) return;
      if (m.material.transparent || m.material.depthWrite === false || !sichtbar(m)) return;
      hindernisse.push(m);
    });
    const strahl = new T.Raycaster(), hoch = 0.25, rand = 0.3;
    const abstand = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz; const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0; return Math.hypot(px - ax - t * dx, pz - az - t * dz); };
    const andere = [...this.figuren.values()].filter(f => f !== fig && f.gruppe.parent);
    const istFrei = (pkt, w) => {
      const cos = Math.cos(w), sin = Math.sin(w);
      let frei = true;
      for (const p of pkt) {
        const x = p.x * cos + p.z * sin, z = -p.x * sin + p.z * cos, l = Math.hypot(x, z);
        if (l < 0.05) continue;
        strahl.set(new T.Vector3(o.x, o.y + hoch, o.z), new T.Vector3(x / l, 0, z / l)); strahl.far = l + 0.1;
        if (strahl.intersectObjects(hindernisse, false).length) { frei = false; break; }
        for (const a of andere) {
          const ap = a.gruppe.position;
          if (!a.nieder && abstand(ap.x, ap.z, o.x, o.z, o.x + x, o.z + z) < rand) { frei = false; break; }
          if (a.nieder && a.liegt && (abstand(a.liegt.x, a.liegt.z, o.x, o.z, o.x + x, o.z + z) < rand || abstand(o.x + x, o.z + z, ap.x, ap.z, a.liegt.x, a.liegt.z) < rand)) { frei = false; break; }
        }
        if (!frei) break;
      }
      return frei;
    };
    let best = null;
    for (let k = 0; k <= 12 && !best; k++) {
      const w = fig.blick + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 6;
      const a = arten.find(a => istFrei(a.pkt, w));
      if (a) best = { blick: w, ...a };
    }
    if (!best) best = { blick: fig.blick, ...arten[0] };
    // Für spätere Tote: wo der Kopf dieses Körpers liegt
    const pkt = best.pkt, kopf = pkt[2] || pkt[pkt.length - 1], c = Math.cos(best.blick), s = Math.sin(best.blick);
    fig.liegt = { x: o.x + kopf.x * c + kopf.z * s, z: o.z - kopf.x * s + kopf.z * c };
    return { blick: best.blick, clip: best.clip };
  }
  // Sichtbaren Stand an den echten Stand angleichen (nach Aufstellung oder wenn alles abgespielt ist)
  angleichen() {
    const g = this.gefecht; if (!g) return;
    for (const f of g.figuren) {
      let fig = this.figuren.get(f.n);
      if (f.c < 0) { if (fig) { fig.entsorgen(); this.figuren.delete(f.n); } continue; }
      if (!fig) { fig = new Figur({ id: f.id, ausr: f.ausr, unter: f.unter, team: f.team }, this.feld.sockelErde); this.szene.add(fig.gruppe); this.figuren.set(f.n, fig); }
      if (!fig.weg) fig.gruppe.position.copy(this.welt(f.c, f.r));
      fig.c = f.c; fig.r = f.r; fig.leben = f.leben; fig.max = f.max;
      if (f.nieder && !fig.nieder) { this.niederlegen(fig, true); fig.mixer.update(5); }
      if (!f.nieder && fig.nieder) fig.aufstehen();
      if (fig.team !== f.team) fig.seiteWechseln(f.team);
    }
    this.feld.wolken(g.felder);
  }
  blickeZu(n, c, r) { const f = this.figuren.get(n); if (!f) return; const p = this.welt(c, r); f.blick = Math.atan2(p.x - f.gruppe.position.x, p.z - f.gruppe.position.z); }
  blickeAufGegner(n) {
    const f = this.figuren.get(n); if (!f) return;
    let best = null, bd = Infinity;
    for (const [m, o] of this.figuren) if (o.team !== f.team && !o.nieder) { const d = o.gruppe.position.distanceTo(f.gruppe.position); if (d < bd) { bd = d; best = o; } }
    if (best) f.blick = Math.atan2(best.gruppe.position.x - f.gruppe.position.x, best.gruppe.position.z - f.gruppe.position.z);
  }

  // Ein Ereignis abspielen; gibt zurück, wie lange es dauert (Sekunden)
  abspielen(e) {
    const g = this.gefecht, F = n => this.figuren.get(n), fig = e.n != null ? F(e.n) : null;
    const pos = f => f.gruppe.position.clone();
    switch (e.art) {
      case 'runde': return 0.5;
      case 'aktiv': if (fig) fig.ring.visible = true; this.kinoFokus = e.n; return 0.05;
      case 'fertig': if (fig) fig.ring.visible = false; return 0.05;
      case 'laufen': {
        if (!fig || !e.weg || e.weg.length < 2) return 0;
        const punkte = e.weg.map(([c, r]) => this.welt(c, r)), sprung = new Set();
        for (let i = 0; i < e.weg.length - 1; i++) if (this.hindernis(e.weg[i], e.weg[i + 1])) sprung.add(i);
        const dauer = fig.laufe(punkte, e.gestossen ? 0.18 : 0.28, sprung); fig.c = e.weg[e.weg.length - 1][0]; fig.r = e.weg[e.weg.length - 1][1];
        return dauer + 0.05;
      }
      case 'angriff': {
        const ziel = F(e.an); if (!fig || !ziel) return 0.3;
        fig.blick = Math.atan2(ziel.gruppe.position.x - fig.gruppe.position.x, ziel.gruppe.position.z - fig.gruppe.position.z);
        if (!ziel.nieder) ziel.blick = Math.atan2(fig.gruppe.position.x - ziel.gruppe.position.x, fig.gruppe.position.z - ziel.gruppe.position.z);
        const A = { fig, ziel, e };
        this.letzterSchlag = { von: fig, an: e.an, nah: e.nah, waffe: e.waffe };
        if (e.nah) {
          // Der Hieb startet über einen Termin: angriffTakt verschiebt ihn so, dass er trifft, wenn der Schaden erscheint
          A.start = this.termin(0, () => {
            const p = fig.gruppe.position, q = ziel.gruppe.position, dx = q.x - p.x, dz = q.z - p.z;
            const z = fig.hieb(fig.rz.anim.nah, 1.4, () => { fig.versatz(dx, dz, 0.2, 0.12, 0.45); this.schweif(fig, z); });
            if (fig.hiebAkt) fig.hiebAkt.halt = A.halt || 0;
          });
        } else fig.schiessen(() => this.schuss(fig, ziel, e.erfolg, e.waffe), ziel.gruppe.position.clone().setY(ziel.gruppe.position.y + 1.0 * (ziel.rz.groesse || 1)));
        this.angriffJetzt = A;
        return 0.95;
      }
      case 'schaden': {
        if (!fig) return 0.2;
        fig.leben = Math.max(0, fig.leben - e.wert);
        const farbe = { brand: '#F5A04A', blutung: '#C0504A', gas: '#C9C060', seuche: '#9DB06A', draht: '#C8C2B6', magie: '#C9B8E8' }[e.quelle] || (e.krit ? '#FFD36E' : '#F1EBDD');
        this.zahl(pos(fig), '−' + e.wert, farbe, e.krit ? 1.35 : 1);
        const S = this.letzterSchlag;
        if ((e.quelle === 'nah' || e.quelle === 'fern') && S && S.an === e.n && S.von !== fig) { this.letzterSchlag = null; this.treffer(fig, S, e); }
        else if (e.quelle === 'nah' || e.quelle === 'fern' || e.quelle === 'granate') { fig.blitzen(0.2, 0.5); this.funken(pos(fig).setY(fig.gruppe.position.y + 1.1), e.krit ? '#FFD36E' : '#E8D9BE', e.krit ? 12 : 6, 2); if (fig.leben > 0) fig.einmal('HitRecieve', 1.5); }
        else fig.blitzen(0.2, 0.3);
        if (e.quelle === 'brand') this.funken(pos(fig).setY(fig.gruppe.position.y + 0.6), '#FF8A3C', 8, 1.2, -1);
        return 0.35;
      }
      case 'heilung': if (fig) { fig.leben = Math.min(fig.max, fig.leben + e.wert); this.zahl(pos(fig), '+' + e.wert, '#9ED68A', 1); if (!this.zauber.heilung(fig, this.wucht)) this.funken(pos(fig).setY(fig.gruppe.position.y + 0.3), '#9ED68A', 8, 1, -1.5); } return 0.35;
      case 'nieder': if (fig) { this.niederlegen(fig); fig.ring.visible = false; fig.leben = 0; this.text(pos(fig), 'niedergestreckt', '#D0B9A2'); if (this.wucht) this.termin(0.55, () => { klang.sturz(); this.treffWucht({ wackeln: 3 }); }); } return 0.8;
      case 'aufstehen':
        if (fig) {
          if (e.team) fig.seiteWechseln(e.team);
          fig.aufstehen(); fig.leben = e.wert;
          const farbe = e.marionette ? '#B0473A' : '#9ED68A';
          this.text(pos(fig), e.marionette ? 'Marionette' : 'steht wieder auf', farbe); this.ringEffekt(pos(fig), farbe, 1.2, 0.7);
        }
        return 0.6;
      case 'seite': if (fig) fig.seiteWechseln(e.team); return 0;
      // Zeichenkreis und aufgestellte Reliquie: ein Feldzeichen zeigt, wo sie wirken
      case 'zone': {
        const p = this.welt(e.c, e.r).setY(this.feld.boden(e.c, e.r) + 0.3), kreis = e.typ === 'zeichenkreis';
        this.ringEffekt(p, kreis ? '#E07A2A' : '#E3B95A', kreis ? 2.4 : 4.2, 1);
        this.text(p, kreis ? 'Zeichenkreis' : 'Reliquie', kreis ? '#F2C08A' : '#F2DFA8');
        this.feld.banner?.(e.c, e.r, kreis ? '#E07A2A' : TEAM[e.team]);
        return 0.6;
      }
      case 'zoneWeg': this.feld.bannerWeg?.(e.c, e.r); return 0.2;
      case 'takt': if (fig) { fig.leben = 1; this.text(pos(fig), 'Der Glaube hält ihn auf den Beinen', '#E8D9BE'); } return 0.7;
      case 'faehigkeit': {
        if (fig) {
          this.text(pos(fig), e.name, '#E8D9BE', true);
          if (e.an != null && F(e.an)) { const z = F(e.an); fig.blick = Math.atan2(z.gruppe.position.x - fig.gruppe.position.x, z.gruppe.position.z - fig.gruppe.position.z); }
          else if (e.feld) this.blickeZu(e.n, e.feld[0], e.feld[1]);
          const nahart = ['durchschlag', 'amputation', 'blutung_hieb', 'stoss', 'stehlen', 'doppel', 'hieb_plus', 'schuss_gezielt', 'nieten', 'flaeche_fern', 'schuss_nah', 'attacke', 'feuer_frei', 'schattenschritt', 'wirbelhieb', 'vorruecken', 'antreiben', 'naehen'];
          const gf = g?.figuren[e.n], fa = (gf && g.faehVon?.(gf, e.fid)) || (e.fart ? { art: e.fart, name: e.name } : gf?.def.faehigkeit);
          if (!fa || !nahart.includes(fa.art)) {
            fig.einmal(fig.rz.anim.zauber, 1.2);
            // Eigene Schichten-Effekte (Strahl, Säule, Fontäne, Aura ...) geben ihre Dauer zurück, sonst der schlichte Ring
            const d = this.zauber.wirken({ fa, fig, ziel: e.an != null ? F(e.an) : null, feld: e.feld, unter: gf?.unter, ober: gf?.ober, ton: this.wucht });
            if (d) return d;
            this.ringEffekt(pos(fig), '#D8C69A', 2.2, 0.7);
          }
        }
        return 0.7;
      }
      case 'hilfs': if (fig) { this.text(pos(fig), e.name, '#E8D9BE', true); fig.einmal(e.feld ? 'Punch_Right' : 'Interact', 1.3); if (e.feld) this.blickeZu(e.n, e.feld[0], e.feld[1]); } return 0.6;
      case 'explosion': { const p = this.welt(e.c, e.r).setY(this.feld.boden(e.c, e.r) + 0.4); this.funken(p, '#FFB15A', 22, 3.2); this.funken(p, '#6E6A62', 14, 1.6, 1); this.ringEffekt(p, '#FF9A4A', 2.6, 0.6); this.blitzLicht(p, '#FFB066', 12, 0.25); if (this.wucht) { klang.explosion(); this.treffWucht({ stopp: 0.05, wackeln: 12 }); } return 0.5; }
      case 'feuer': for (const [c, r] of e.felder) { const p = this.welt(c, r).setY(this.feld.boden(c, r) + 0.3); this.funken(p, '#FF8A3C', 8, 1.6, -1); } this.blitzLicht(this.welt(...e.felder[0]), '#FF8A3C', 8, 0.4); if (this.wucht) klang.zischen(true); return 0.6;
      case 'gas': case 'rauch': case 'rundenende': if (g) this.feld.wolken(g.felder); return e.art === 'rundenende' ? 0.2 : 0.4;
      case 'mauer': this.feld.mauer(e.c, e.r); this.funken(this.welt(e.c, e.r).setY(0.5), '#A39E92', 12, 1.5); return 0.5;
      case 'mauerWeg': this.feld.mauerWeg?.(e.c, e.r); this.funken(this.welt(e.c, e.r).setY(0.5), '#A39E92', 10, 1.2); return 0.3;
      case 'banner': { const p = this.welt(e.c, e.r).setY(this.feld.boden(e.c, e.r) + 0.3); this.ringEffekt(p, '#E3B95A', 4.2, 1); this.text(p, 'Lebendes Banner', '#F2DFA8'); this.feld.banner?.(e.c, e.r, TEAM[e.team]); return 0.6; }
      case 'bannerWeg': this.feld.bannerWeg?.(e.c, e.r); return 0.2;
      case 'strahl': return 0.1;
      case 'wut': if (fig) this.text(pos(fig), `Wut ${e.wert}`, '#E06A5A'); return 0.2;
      case 'verderbnis': if (fig) this.text(pos(fig), `${g?.figuren[e.n]?.def?.verfall ? 'Verfall' : 'Verderbnis'} ${e.wert}`, '#5FC8A0'); return 0.3;
      case 'stellung': {
        this.feld.feldzeichenFarbe(e.c, e.r, e.team ? TEAM[e.team] : null);
        this.text(this.welt(e.c, e.r).setY(this.feld.boden(e.c, e.r) + 0.3), e.team === 'a' ? 'Feldzeichen genommen' : 'Gegner nimmt das Feldzeichen', e.team === 'a' ? '#E8DFC8' : '#E06A5A');
        return 0.45;
      }
      case 'punkte': return 0.9;
      case 'front': {
        this.frontMalen();
        const c = e.abschnitt * 3 + 1, r = Math.max(0, Math.min(REIHEN - 1, e.team === 'a' ? e.reihe : e.reihe - 1));
        this.text(this.welt(c, r).setY(this.feld.boden(c, r) + 0.4), e.team === 'a' ? 'Die Front rückt vor' : 'Die Front weicht', e.team === 'a' ? '#E8DFC8' : '#E06A5A');
        return 0.6;
      }
      case 'gebiet': return 0.9;
      case 'kristall': this.feld.kristallWeg(e.c, e.r); if (fig) this.text(pos(fig), 'Kiste geborgen', '#D8C9A4'); return 0.5;
      case 'kristallFall': for (const [c, r] of e.felder) this.feld.kristallHin(c, r); return 0.2;
      case 'zustand': if (fig) { const t = { brand: 'brennt', blutung: 'blutet', seuche: 'Seuche', traenen: 'Tränengas', verwirrt: 'eingeschüchtert', genietet: 'festgenietet', gepfaendet: 'gebannt', bestohlen: 'bestohlen', markiert: 'markiert', verborgen: 'verborgen', fluch: 'verflucht', gefordert: 'herausgefordert', schutz: 'Schutzwort', unbeugsam: 'unbeugsam', pakt: 'Pakt', erkannt: 'aufgedeckt', konserve: 'Blutkonserve', uebermensch: 'übermenschlich' }[e.z] || e.z; this.text(pos(fig), t, '#D8B48A'); } return 0.25;
      case 'text': if (fig) this.text(pos(fig), e.text, '#E8D9BE'); return 0.4;
      case 'wurf': return 0.7;
      case 'wirbel': if (fig) { fig.einmal('Sword_Slash', 1.6); this.ringEffekt(pos(fig), '#D8C69A', 2.6, 0.6); } return 0.5;
      default: return 0;
    }
  }
  // ---------- Treffer-Wucht ----------
  termin(nach, fn) { const t = { nach, fn }; this.termine.push(t); return t; }
  // Nach einem Angriff sagt das Gefecht, wie lange es bis zum nächsten Ereignis wartet (Wurf auf dem Brett).
  // Der Hieb soll genau dann treffen und die Kugel genau dann einschlagen, wenn der Schaden erscheint.
  angriffTakt(warte) {
    const A = this.angriffJetzt; this.angriffJetzt = null;
    if (!A) return;
    const { fig, ziel, e } = A;
    if (A.start) {
      // Erst ruhig stehen, dann ausholen, höchstens eine halbe Sekunde halten, zuschlagen
      const frei = Math.max(0, warte - fig.schlagZeiten(fig.rz.anim.nah).treffer / 1.4);
      A.halt = Math.min(0.5, frei); A.start.nach = frei - A.halt;
      if (!e.erfolg) this.termin(warte, () => this.ausweichen(fig, ziel));
    } else if (fig.zielen) {
      // Anlegen und zielen, solange die Würfel rollen; der Schuss bricht so, dass die Kugel mit dem Ergebnis ankommt
      const z = fig.zielen, flug = FLUG[schussArt(e.waffe)];
      z.halt = Math.max(z.halt, warte - flug - (z.neu ? 0 : 0.15));
    }
  }
  // Hieb ins Leere: das Ziel weicht zur Seite aus, ein Luftzug
  ausweichen(fig, ziel) {
    if (ziel.nieder) return;
    const p = fig.gruppe.position, q = ziel.gruppe.position, dx = q.x - p.x, dz = q.z - p.z, seite = Math.random() < 0.5 ? 1 : -1;
    ziel.versatz(-dz * seite + dx * 0.4, dx * seite + dz * 0.4, 0.28, 0.1, 0.42);
    if (this.wucht) klang.daneben();
  }
  // Treffer durch Hieb oder Kugel: Aufleuchten, Funken in Schlagrichtung, Rückstoß mit Stauchen, kurz anhalten, wackeln, Ton
  treffer(fig, S, e) {
    const p = fig.gruppe.position, von = S.von.gruppe.position, G = fig.rz.groesse || 1;
    const dx = p.x - von.x, dz = p.z - von.z, l = Math.hypot(dx, dz) || 1, richt = new T.Vector3(dx / l, 0, dz / l);
    const ort = new T.Vector3(p.x - richt.x * 0.2, p.y + 1.05 * G, p.z - richt.z * 0.2);
    const toedlich = fig.leben <= 0, hart = e.krit || toedlich;
    fig.blitzen(e.krit ? 0.2 : 0.16, e.krit ? 0.75 : 0.6);
    this.funkenRichtung(ort, richt, e.krit ? '#FFD36E' : '#F4E9D0', e.krit ? 26 : 14, S.nah ? 3.6 : 2.8);
    this.partikel(ort, e.krit ? '#FFE6A8' : '#FFF6E6', new T.Vector3(), 0.1, e.krit ? 1.1 : 0.7);
    this.tropfen(ort, richt, e.krit ? 7 : 4);
    if (!toedlich) fig.einmal('HitRecieve', 1.5);
    fig.versatz(richt.x, richt.z, e.krit ? 0.28 : 0.16, 0.05, 0.38, e.krit ? 0.12 : 0.07);
    if (!this.wucht) return;
    this.treffWucht({ stopp: S.nah ? (hart ? 0.12 : 0.075) : (hart ? 0.08 : 0.045), wackeln: S.nah ? (hart ? 10 : 5) : (hart ? 7 : 3), schlag: hart });
    if (S.nah) klang.hieb({ waffe: S.waffe, krit: e.krit }); else klang.einschlag({ krit: e.krit });
  }
  // stopp: Sekunden, die Figuren und Effekte fast stillstehen. wackeln: Ausschlag in Pixeln (bei 900 px Höhe).
  // schlag: ein Einschlag-Bild. Wackeln und Einschlag-Bild lassen sich in den Einstellungen abschalten.
  treffWucht({ stopp = 0, wackeln = 0, schlag = false }) {
    this.stopp = Math.max(this.stopp, stopp);
    if (!this.wackelnAn || this.kinoModus) return;
    if (wackeln) this.wackel = { t: 0, dauer: 0.14 + wackeln * 0.02, px: wackeln * Math.min(this.b, this.h) / 900, ph: Math.random() * 9 };
    if (schlag) this.schlagBild = 0.075;
  }
  wackelnSetzen(dt) {
    const w = this.wackel;
    if (!w || !this.fokusPunkt) return;
    w.t += dt;
    const k = this.kamera;
    if (w.t >= w.dauer || this.kinoModus) { this.wackel = null; this.layout(); return; }
    const a = w.px * (1 - w.t / w.dauer) ** 2;
    k.setViewOffset(this.b, this.h, this.b / 2 - this.fokusPunkt[0] + Math.sin(w.t * 95 + w.ph) * a, this.h / 2 - this.fokusPunkt[1] + Math.cos(w.t * 77 + w.ph * 1.7) * a * 0.8, this.b, this.h);
    k.updateProjectionMatrix();
  }
  // Funken, die in Schlagrichtung wegspritzen (leicht aufgefächert, etwas nach oben)
  funkenRichtung(pos, richt, farbe, n, kraft) {
    for (let k = 0; k < n; k++) {
      const s = kraft * (0.45 + Math.random() * 0.75), quer = (Math.random() - 0.5) * 1.4;
      const v = new T.Vector3((richt.x - richt.z * quer) * s, (0.2 + Math.random() * 0.9) * kraft * 0.55, (richt.z + richt.x * quer) * s);
      this.partikel(pos, farbe, v, 0.22 + Math.random() * 0.28, 0.09 + Math.random() * 0.1, 7);
    }
  }
  // Dunkle Tropfen, die in Schlagrichtung fallen (normal gemischt, nicht leuchtend)
  tropfen(pos, richt, n) {
    for (let k = 0; k < n; k++) {
      const s = 1 + Math.random() * 1.5, quer = (Math.random() - 0.5) * 1.2;
      const m = new T.Sprite(new T.SpriteMaterial({ map: GLANZ, color: '#4e120d', transparent: true, opacity: 0.95, depthWrite: false }));
      m.scale.setScalar(0.07 + Math.random() * 0.06); m.position.copy(pos); this.szene.add(m);
      this.effekte.push({ art: 'p', o: m, v: new T.Vector3((richt.x - richt.z * quer) * s, 0.5 + Math.random() * 1.3, (richt.z + richt.x * quer) * s), t: 0, dauer: 0.45 + Math.random() * 0.3, gr: m.scale.x, schwer: 9 });
    }
  }
  // Schweif hinter dem Hieb: ein leuchtendes Band über den letzten Bildern, von der Faust nach außen
  schweif(fig, z) {
    const hand = fig.obj.getObjectByName('WristR'), arm = fig.obj.getObjectByName('LowerArmR');
    if (!z || !hand || !arm) return;
    const N = 12;
    if (!this.schweifNetz) {
      const geo = new T.BufferGeometry(), idx = [];
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 2 * 3), 3));
      geo.setAttribute('color', new T.BufferAttribute(new Float32Array(N * 2 * 3), 3));
      for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      geo.setIndex(idx);
      this.schweifNetz = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
      this.schweifNetz.frustumCulled = false; this.schweifNetz.renderOrder = 4;
    }
    this.szene.add(this.schweifNetz);
    const lang = (this.gefecht?.figuren[[...this.figuren].find(([, f]) => f === fig)?.[0]]?.ausr?.nah ? 0.62 : 0.22) * (fig.rz.groesse || 1);
    this.schweifAkt = { fig, hand, arm, lang, N, punkte: [], bis: (z.treffer - z.aus) + 0.1 };
  }
  schweifBewegen(dt) {
    const S = this.schweifAkt; if (!S) return;
    S.bis -= dt;
    if (S.bis > 0 && !S.fig.nieder) {
      const h = S.hand.getWorldPosition(new T.Vector3()), a = S.arm.getWorldPosition(new T.Vector3());
      S.punkte.push([h, h.clone().addScaledVector(h.clone().sub(a).normalize(), S.lang)]);
      if (S.punkte.length > S.N) S.punkte.shift();
    } else if (S.punkte.length) { S.punkte.shift(); S.punkte.shift(); }
    if (!S.punkte.length && S.bis <= 0) { this.schweifWeg(); return; }
    const pos = this.schweifNetz.geometry.attributes.position, col = this.schweifNetz.geometry.attributes.color, n = S.punkte.length;
    for (let i = 0; i < S.N; i++) {
      const [h, t] = S.punkte[Math.max(0, Math.min(n - 1, i - (S.N - n)))] || [new T.Vector3(), new T.Vector3()];
      const w = i < S.N - n ? 0 : ((i - (S.N - n) + 1) / n) ** 1.6 * 0.75;
      pos.setXYZ(i * 2, h.x, h.y, h.z); pos.setXYZ(i * 2 + 1, t.x, t.y, t.z);
      col.setXYZ(i * 2, w * 0.35, w * 0.33, w * 0.3); col.setXYZ(i * 2 + 1, w, w * 0.95, w * 0.85);
    }
    pos.needsUpdate = true; col.needsUpdate = true;
  }
  schweifWeg() { this.schweifAkt = null; this.schweifNetz?.removeFromParent(); }
  schuss(von, an, treffer, waffe) {
    // Wird aufgerufen, wenn die Figur angelegt hat: die Mündung steht jetzt vorne
    const ziel = an.gruppe.position.clone().setY(an.gruppe.position.y + (treffer ? 1.05 : 0.15)).add(new T.Vector3(treffer ? 0 : (Math.random() - 0.5) * 1.6, 0, treffer ? 0 : (Math.random() - 0.5) * 1.6));
    const art = schussArt(waffe);
    const pulver = ['muskete', 'pistole', 'revolver', 'nagelbuechse', 'schrotflinte'].includes(waffe);
    this.effekte.push({ art: 'schuss', t: 0, dauer: FLUG[art], von, an, ziel, treffer, typ: art, pulver, waffe, o: new T.Group() });
  }
  muendungVon(fig) {
    if (fig.muendung) return fig.muendung.getWorldPosition(new T.Vector3());
    return fig.gruppe.position.clone().setY(fig.gruppe.position.y + 1.25 * (fig.rz.groesse || 1));
  }
  // Rauchwölkchen mit normaler Mischung (nicht leuchtend)
  rauch(pos, farbe, n, groesse, dauer, steigen = 0.5) {
    if (!this.rauchTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(.6, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); this.rauchTex = new T.CanvasTexture(c); }
    for (let i = 0; i < n; i++) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: this.rauchTex, color: farbe, transparent: true, opacity: 0.55, depthWrite: false }));
      s.position.copy(pos).add(new T.Vector3((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.25));
      s.scale.setScalar(groesse * (0.6 + Math.random() * 0.5)); this.szene.add(s);
      this.effekte.push({ art: 'rauch', o: s, t: 0, dauer: dauer * (0.8 + Math.random() * 0.5), v: new T.Vector3((Math.random() - 0.5) * 0.35, steigen * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * 0.35), gr: s.scale.x });
    }
  }
  blitzLicht(p, farbe, staerke, dauer) {
    // Zwei feste Lichter, die reihum benutzt werden: die Zahl der Lichter bleibt gleich, kein Neubau der Shader
    if (!this.blitze) { this.blitze = [0, 1].map(() => { const l = new T.PointLight('#ffffff', 0, 6, 1.6); this.szene.add(l); return l; }); this.blitzNr = 0; }
    const l = this.blitze[this.blitzNr++ % 2];
    l.color.set(farbe); l.intensity = staerke; l.position.copy(p).setY(p.y + 0.6);
    this.effekte.push({ art: 'licht', o: l, t: 0, dauer, staerke, fest: true });
  }

  // ---------- Effekte ----------
  partikel(pos, farbe, v, dauer, gr = 0.3, schwer = 0) {
    const m = glanzSprite(farbe, gr, 1);
    m.position.copy(pos); this.szene.add(m);
    this.effekte.push({ art: 'p', o: m, v: v.clone(), t: 0, dauer, gr, schwer });
  }
  funken(pos, farbe, n, kraft, schwer = 4) {
    for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2, s = kraft * (0.4 + Math.random() * 0.6); this.partikel(pos, farbe, new T.Vector3(Math.cos(a) * s, 0.8 + Math.random() * kraft, Math.sin(a) * s), 0.45 + Math.random() * 0.35, 0.16 + Math.random() * 0.14, schwer); }
  }
  ringEffekt(pos, farbe, gross, dauer) {
    const m = new T.Mesh(new T.RingGeometry(0.75, 1, 48), new T.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos).setY(pos.y + 0.09); this.szene.add(m);
    this.effekte.push({ art: 'r', o: m, t: 0, dauer, gross });
  }
  effekteBewegen(dt) {
    // Effekte, die während des Durchlaufs neu entstehen (Mündungsfeuer, Rauchspur), landen in einer frischen Liste
    const alt = this.effekte; this.effekte = [];
    const bleiben = alt.filter(e => {
      e.t += dt;
      if (e.art === 'schuss') {
        if (e.t < 0) return true;
        if (!e.gestartet) {
          e.gestartet = true;
          e.start = this.muendungVon(e.von);
          const richt = e.ziel.clone().sub(e.start).normalize();
          if (e.typ === 'kugel') {
            // Mündungsfeuer, Licht, Pulverdampf
            this.partikel(e.start.clone().addScaledVector(richt, 0.1), '#FFE3A8', new T.Vector3(), 0.07, 0.28);
            this.partikel(e.start.clone().addScaledVector(richt, 0.22), '#FF9C4A', richt.clone().multiplyScalar(1.5), 0.1, 0.2);
            this.blitzLicht(e.start, '#FFC07A', 6, 0.12);
            this.rauch(e.start.clone().addScaledVector(richt, 0.3), e.pulver ? '#c9c4b8' : '#8d8a84', e.pulver ? 7 : 3, e.pulver ? 0.55 : 0.3, e.pulver ? 1.8 : 0.9, 0.35);
            e.o = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.7, 4), new T.MeshBasicMaterial({ color: '#FFE9C0', transparent: true, opacity: 0.9 }));
          } else {
            // Gas- und Feuerballen: fliegen im Bogen und strecken sich in Flugrichtung
            e.o = glanzSprite(e.typ === 'gas' ? '#D8D070' : '#FF9A4A', 0.5, 1);
            e.bogen = e.ziel.distanceTo(e.start) * 0.1;
            this.blitzLicht(e.start, e.typ === 'gas' ? '#C9C060' : '#FF8A3C', 4, 0.3);
          }
          this.szene.add(e.o);
          if (this.wucht) klang.schuss({ waffe: e.waffe, pulver: e.pulver, typ: e.typ });
        }
        const p = Math.min(1, e.t / e.dauer), d = e.ziel.clone().sub(e.start);
        e.o.position.copy(e.start).addScaledVector(d, p);
        if (e.typ === 'kugel') e.o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
        else {
          e.o.position.y += Math.sin(p * Math.PI) * e.bogen;
          const vor = e.start.clone().addScaledVector(d, Math.min(1, p + 0.05)); vor.y += Math.sin(Math.min(1, p + 0.05) * Math.PI) * e.bogen;
          const [ax, ay] = this.bildschirm(e.o.position.x, e.o.position.y, e.o.position.z), [bx, by] = this.bildschirm(vor.x, vor.y, vor.z);
          e.o.material.rotation = -Math.atan2(by - ay, bx - ax);
          const streck = 1 + Math.sin(p * Math.PI) * 1.3;
          e.o.scale.set(0.5 * streck, 0.5 / Math.sqrt(streck), 1);
        }
        if (e.typ !== 'kugel' && Math.random() < 0.8) this.partikel(e.o.position, e.typ === 'gas' ? '#C9C060' : '#FF8A3C', new T.Vector3(0, 0.3, 0), 0.4, 0.45);
        if (p >= 1) {
          // Einschlag: Treffer spritzt, Fehlschuss wirft Dreck auf
          if (e.typ === 'kugel') {
            if (e.treffer) { this.funken(e.ziel, '#E8D9BE', 5, 1.4); this.rauch(e.ziel, '#5a1a14', 3, 0.28, 0.6, 0.1); }
            else { this.rauch(e.ziel, '#5b4d3c', 5, 0.35, 0.9, 0.8); this.funken(e.ziel, '#8a7a62', 4, 1.2, 6); if (this.wucht) klang.boden(); }
          } else { this.funken(e.ziel, e.typ === 'gas' ? '#D8D070' : '#FF9A4A', 10, 1.8, 2); this.rauch(e.ziel, e.typ === 'gas' ? '#9c9a5a' : '#6e5a48', 4, 0.4, 0.9, 0.6); }
          e.o.removeFromParent(); e.o.geometry?.dispose(); e.o.material.dispose(); return false;
        }
        return true;
      }
      if (e.art === 'rauch') {
        const p = e.t / e.dauer;
        if (p >= 1) { e.o.removeFromParent(); e.o.material.dispose(); return false; }
        e.o.position.addScaledVector(e.v, dt); e.v.multiplyScalar(1 - dt * 0.8);
        e.o.scale.setScalar(e.gr * (1 + p * 1.6)); e.o.material.opacity = 0.55 * (1 - p) * Math.min(1, p * 8 + 0.3);
        return true;
      }
      const p = e.t / e.dauer;
      if (p >= 1) { if (e.fest) { e.o.intensity = 0; return false; } e.o.removeFromParent(); if (e.o.material) e.o.material.dispose(); if (e.art === 'r') e.o.geometry.dispose(); return false; }
      if (e.art === 'p') { e.o.position.addScaledVector(e.v, dt); e.v.y -= e.schwer * dt; e.o.material.opacity = 1 - p; e.o.scale.setScalar(e.gr * (1 - p * 0.4)); }
      else if (e.art === 'r') { e.o.scale.setScalar(0.3 + e.gross * p); e.o.material.opacity = 0.8 * (1 - p); }
      else if (e.art === 'licht') e.o.intensity = e.staerke * (1 - p);
      return true;
    });
    this.effekte = bleiben.concat(this.effekte);
  }
  zahl(pos, text, farbe, gross = 1) { this.zahlen.push({ pos: pos.clone().setY(pos.y + 2.2), dx: (Math.random() - 0.5) * 12, text, farbe, gross, t0: performance.now() / 1000, dauer: 1.1 }); }
  text(pos, text, farbe, gross = false) { this.zahlen.push({ pos: pos.clone().setY(pos.y + 2.65), dx: 0, text, farbe, gross: gross ? 1 : 0.8, name: true, t0: performance.now() / 1000, dauer: 1.5 }); }

  // ---------- Markierungen ----------
  // Gewählte Figur: kräftiger Ring, helles Feld darunter (pulsiert leicht), über dem Kopf ein Pfeil (in leiste)
  wahlZeigen(n, zeit) {
    const fig = n != null ? this.figuren.get(n) : null, puls = 0.5 + 0.5 * Math.sin(zeit * 4.2);
    for (const [m, f] of this.figuren) f.ring.visible = m === n && !f.nieder;
    const an = !!fig && !fig.nieder && !this.kinoModus;
    this.wahlFlaeche.visible = this.wahlRand.visible = an;
    if (!an) return;
    const farbe = WAHL[fig.team] || WAHL.a, p = fig.gruppe.position;
    fig.ring.material.opacity = 0.7 + 0.3 * puls;
    this.wahlFlaeche.material.color.set(farbe); this.wahlRand.material.color.set(farbe);
    this.wahlFlaeche.material.opacity = 0.14 + 0.12 * puls;
    for (const m of [this.wahlFlaeche, this.wahlRand]) m.position.set(p.x, p.y + 0.05, p.z);
  }
  markierungen(liste, zeit = 0) {
    let i = 0;
    for (const [art, c, r] of liste) {
      const a = MARK_ART[art]; if (!a) continue;
      let m = this.markPool[i];
      if (!m) { m = new T.Mesh(HEX_FLAECHE, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.renderOrder = 2; this.markGruppe.add(m); this.markPool.push(m); }
      m.geometry = a.geo; m.material.color.set(a.farbe); m.material.opacity = a.alpha * (a.puls ? 0.55 + 0.45 * Math.sin(zeit * 3.6) : 1);
      const [x, z] = weltPos(c, r); m.position.set(x, this.feld.boden(c, r) + 0.045, z); m.visible = true;
      i++;
    }
    for (; i < this.markPool.length; i++) this.markPool[i].visible = false;
  }

  // ---------- Zeichnen ----------
  zeichnen(zeit, sicht = {}) {
    this.groesse();
    const dt = this.letzteZeit ? Math.min(0.1, zeit - this.letzteZeit) : 0; this.letzteZeit = zeit;
    const g = this.g, du = this.uDpr || 1;
    g.setTransform(du, 0, 0, du, 0, 0); g.clearRect(0, 0, this.b, this.h);
    if (this.kinoModus) this.kinoKamera(zeit);
    this.feld.update(dt, zeit);
    if (!this.kinoModus && this.ansichtBewegen(dt)) this.layout();
    // Termine laufen in echter Zeit (passend zum Gefecht), Figuren und Effekte stehen beim Treffer kurz fast still
    if (this.termine.length) { const jetzt = this.termine; this.termine = []; for (const t of jetzt) { if ((t.nach -= dt) <= 0) t.fn(); else this.termine.push(t); } }
    let fdt = dt; if (this.stopp > 0) { this.stopp -= dt; fdt = dt * 0.04; }
    for (const f of this.figuren.values()) f.update(fdt);
    this.schweifBewegen(fdt);
    this.wahlZeigen(sicht.aktiv, zeit);
    this.markierungen(sicht.markierungen || [], zeit);
    this.effekteBewegen(fdt);
    this.zauber.bewegen(fdt);
    this.wackelnSetzen(dt);
    this.abschluss.uniforms.schlag.value = this.schlagBild > 0 ? 1 : 0; if (this.schlagBild > 0) this.schlagBild -= dt;
    this.abschluss.uniforms.zeit.value = zeit;
    if (sicht.ohne3d) { this.r.clear(); } else this.komp.render();
    this.messen(dt);
    if (!bereit) { this.ladeText(); return; }
    if (sicht.linien?.length && !this.kinoModus) this.linienZeichnen(sicht.linien, zeit);
    if (sicht.leisten !== false && !this.kinoModus) for (const [n, f] of this.figuren) if (!f.nieder) this.leiste(n, f, sicht, zeit);
    if (this.kinoModus) this.zahlen = []; else this.zahlenZeichnen();
  }
  messen(dt) {
    // Bildrate messen und die Qualität anpassen: zuerst Pixeldichte, dann Schattenauflösung
    const m = this.messung;
    if (++m.start < 20 || this.festgelegt) return;
    m.n++; m.t += dt;
    if (m.n < 45) return;
    const fps = m.n / m.t;
    m.n = 0; m.t = 0; m.start = 0;
    if (fps < 40 && this.stufe < 3) {
      if (this.hochVersucht && this.stufe === 0) { this.stufe = 1; this.festgelegt = true; this.groesse(true); return; }
      this.stufe++; this.groesse(true);
      if (this.stufe >= 2) { this.feld.sonne.shadow.mapSize.set(1024, 1024); this.feld.sonne.shadow.map?.dispose(); this.feld.sonne.shadow.map = null; }
    } else if (fps >= 57 && this.stufe === 1 && !this.hochVersucht && (devicePixelRatio || 1) > 1) { this.hochVersucht = true; this.stufe = 0; this.groesse(true); }
    else if (fps >= 45) this.festgelegt = true;
  }
  ladeText() {
    const g = this.g; g.fillStyle = 'rgba(231,226,214,.6)'; g.font = '600 14px Figtree, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('Das Schlachtfeld wird geladen …', this.rand.links + (this.b - this.rand.links - this.rand.rechts) / 2, this.h / 2);
  }
  // Angriffslinien: Nahkampf rot und durchgezogen, Schuss orange gestrichelt (die Striche laufen zum Ziel), am Ziel eine Spitze
  // bzw. ein Fadenkreuz. Schwach zu allen möglichen Zielen, kräftig zum Gegner unter dem Zeiger.
  linienZeichnen(liste, zeit) {
    const g = this.g;
    g.save();
    for (const l of liste) {
      const a = this.figuren.get(l.von), b = this.figuren.get(l.an); if (!a || !b) continue;
      const pa = a.gruppe.position, pb = b.gruppe.position;
      const [x1, y1] = this.bildschirm(pa.x, pa.y + 1.1 * a.rz.groesse, pa.z), [x2, y2] = this.bildschirm(pb.x, pb.y + 1.0 * b.rz.groesse, pb.z);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); if (len < 24) continue;
      const ux = dx / len, uy = dy / len, fern = l.art === 'fern', farbe = fern ? '#E39A45' : '#D0533F';
      const ax = x1 + ux * 12, ay = y1 + uy * 12, bx = x2 - ux * (fern ? 15 : 13), by = y2 - uy * (fern ? 15 : 13);
      const linie = () => { g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); };
      g.globalAlpha = l.stark ? 1 : 0.5;
      g.setLineDash(fern ? [11, 7] : []); g.lineDashOffset = fern ? -zeit * 34 : 0; g.lineCap = 'butt';
      g.lineWidth = l.stark ? 5.5 : 3.5; g.strokeStyle = 'rgba(10,10,10,.72)'; linie();
      g.lineWidth = l.stark ? 2.6 : 1.6; g.strokeStyle = farbe; linie();
      g.setLineDash([]);
      if (fern) {
        // Fadenkreuz um das Ziel
        const r = l.stark ? 13 : 10;
        g.lineWidth = l.stark ? 4.5 : 3; g.strokeStyle = 'rgba(10,10,10,.72)'; g.beginPath(); g.arc(x2, y2, r, 0, Math.PI * 2); g.stroke();
        g.lineWidth = l.stark ? 2 : 1.4; g.strokeStyle = farbe; g.beginPath(); g.arc(x2, y2, r, 0, Math.PI * 2); g.stroke();
        if (l.stark) for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.beginPath(); g.moveTo(x2 + sx * (r - 5), y2 + sy * (r - 5)); g.lineTo(x2 + sx * (r + 5), y2 + sy * (r + 5)); g.stroke(); }
      } else {
        // Spitze am Ziel
        const s = l.stark ? 12 : 9, nx = -uy, ny = ux;
        g.beginPath(); g.moveTo(bx + ux * s * 0.6, by + uy * s * 0.6); g.lineTo(bx - ux * s * 0.5 + nx * s * 0.6, by - uy * s * 0.5 + ny * s * 0.6); g.lineTo(bx - ux * s * 0.5 - nx * s * 0.6, by - uy * s * 0.5 - ny * s * 0.6); g.closePath();
        g.lineWidth = 3; g.strokeStyle = 'rgba(10,10,10,.75)'; g.lineJoin = 'miter'; g.stroke(); g.fillStyle = farbe; g.fill();
      }
    }
    g.restore();
  }
  leiste(n, f, sicht, zeit = 0) {
    const g = this.g, p = f.gruppe.position, [x, y] = this.bildschirm(p.x, p.y + 2.05 * f.rz.groesse, p.z);
    const bw = Math.max(26, Math.min(46, this.s * 0.95));
    const fertig = sicht.fertig?.has?.(n), gewaehlt = sicht.aktiv === n;
    g.globalAlpha = fertig && !gewaehlt ? 0.55 : 1;
    if (gewaehlt) {
      // Pfeil über dem Kopf der gewählten Figur, wippt leicht
      const farbe = WAHL[f.team] || WAHL.a, oy = y - 22 - 3 * Math.sin(zeit * 4.2);
      g.beginPath(); g.moveTo(x - 9, oy - 9); g.lineTo(x + 9, oy - 9); g.lineTo(x, oy + 2); g.closePath();
      g.lineWidth = 3; g.strokeStyle = 'rgba(10,10,10,.85)'; g.lineJoin = 'miter'; g.stroke(); g.fillStyle = farbe; g.fill();
      g.fillStyle = farbe; g.fillRect(x - bw / 2 - 2, y - 2, bw + 4, 8);
    }
    g.fillStyle = 'rgba(12,12,12,.8)'; g.fillRect(x - bw / 2 - 1, y - 1, bw + 2, 6);
    g.fillStyle = LEISTE[f.team]; g.fillRect(x - bw / 2, y, bw * Math.max(0, f.leben / f.max), 4);
    g.font = '700 10px Figtree, system-ui, sans-serif'; g.textAlign = 'center';
    g.lineWidth = 3; g.strokeStyle = 'rgba(10,10,10,.85)'; g.strokeText(String(Math.max(0, f.leben)), x, y - 3); g.fillStyle = '#EDE6D8'; g.fillText(String(Math.max(0, f.leben)), x, y - 3);
    const symbole = sicht.zustaende?.get?.(n);
    if (symbole) { g.font = '600 9px Figtree, system-ui, sans-serif'; g.fillStyle = '#D8B48A'; g.fillText(symbole, x, y + 15); }
    g.globalAlpha = 1;
  }
  zahlenZeichnen() {
    const g = this.g, jetzt = performance.now() / 1000;
    this.zahlen = this.zahlen.filter(z => jetzt - z.t0 < z.dauer);
    for (const z of this.zahlen) {
      const p = (jetzt - z.t0) / z.dauer, [x, y] = this.bildschirm(z.pos.x, z.pos.y, z.pos.z);
      g.globalAlpha = p < 0.12 ? p / 0.12 : 1 - Math.max(0, (p - 0.65) / 0.35);
      const gr = (z.name ? 13 : 17) * z.gross * (p < 0.15 ? 1 + (0.15 - p) * 2.5 : 1);
      g.font = `${z.name ? 400 : 800} ${Math.round(gr)}px ${z.name ? 'Fell, Georgia, serif' : 'Figtree, system-ui, sans-serif'}`;
      g.textAlign = 'center'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(10,10,10,.85)'; g.lineJoin = 'round';
      const yy = y - p * (z.name ? 14 : 30);
      g.strokeText(z.text, x + z.dx, yy); g.fillStyle = z.farbe; g.fillText(z.text, x + z.dx, yy);
    }
    g.globalAlpha = 1;
  }
}

// ---------- Porträts für Karten und Dialoge ----------
// Gerendert wird höchstens ein Porträt je Bild (kein Stocken beim Öffnen einer Liste), fertige Porträts bleiben
// im Browser gespeichert und sind nach dem Neuladen sofort da. Bis ein Porträt fertig ist, bleibt das Feld leer
// und blendet dann weich ein.
let pr = null;
const portraetCache = new Map(), portraetHolen = new Map(), KOERPER_ART = koerperNeu() ? 'neu' : 'alt';
const portraetSchluessel = (id, ausr, unter, team, nah) => id + '|' + unter + '|' + JSON.stringify(ausr) + team + (nah ? '|nah' : '');
// Ein Bild nach dem anderen, jeweils im nächsten Bild des Browsers
let takt = Promise.resolve();
const imTakt = f => (takt = takt.then(() => new Promise(ok => requestAnimationFrame(() => { try { ok(f()); } catch (e) { console.warn('[Wisp] Porträt', e); ok(null); } }))));
function portraetRendern(id, ausr, unter, team = 'a', nah = false) {
  if (!pr) {
    const c = document.createElement('canvas'); c.width = 400; c.height = 500;
    const r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.45; r.setClearColor(0x000000, 0);
    const szene = new T.Scene();
    szene.environment = new T.PMREMGenerator(r).fromScene(new T.RoomEnvironment(), 0.04).texture; szene.environmentIntensity = 0.45;
    szene.add(new T.HemisphereLight('#C4CBD0', '#3A332B', 1.6));
    const l = new T.DirectionalLight('#F6EEDF', 3.2); l.position.set(-2, 4, 4); szene.add(l);
    const k = new T.DirectionalLight('#B5C8D6', 2.2); k.position.set(3, 3, -4); szene.add(k);
    const kam = new T.PerspectiveCamera(24, 400 / 500, 0.1, 50);
    const erde = new T.MeshStandardMaterial({ color: '#4a4236', roughness: 1 });
    pr = { c, r, szene, kam, erde };
  }
  const f = new Figur({ id, ausr, unter, team }, pr.erde);
  f.blick = 0.38; f.obj.rotation.y = 0.38;
  const g = f.rz.groesse || 1;
  if (nah) { pr.kam.fov = 13; pr.kam.position.set(0.8, 1.62 * g, 4.6); pr.kam.lookAt(0, 1.5 * g, 0); f.sockel.visible = false; }
  else { pr.kam.fov = 24; pr.kam.position.set(1.1, 1.75, 4.6); pr.kam.lookAt(0, 0.95, 0); }
  pr.kam.updateProjectionMatrix();
  pr.szene.add(f.gruppe); f.mixer.update(0.4);
  pr.r.render(pr.szene, pr.kam);
  const bild = document.createElement('canvas'); bild.width = 400; bild.height = 500; bild.getContext('2d').drawImage(pr.c, 0, 0);
  f.entsorgen();
  return bild;
}
// Porträt besorgen: aus dem Speicher, sonst rendern (im Takt) und speichern. Liefert ein Bild (Canvas oder ImageBitmap).
function portraetBesorgen(key, args) {
  if (portraetCache.has(key)) return Promise.resolve(portraetCache.get(key));
  if (portraetHolen.has(key)) return portraetHolen.get(key);
  const dauerhaft = 'portraet|' + KOERPER_ART + '|' + key;
  const p = (async () => {
    const blob = await bildHolen(dauerhaft);
    if (blob && typeof createImageBitmap === 'function') {
      try { const bm = await createImageBitmap(blob); portraetCache.set(key, bm); return bm; } catch { /* neu rendern */ }
    }
    await geladen;
    const bild = portraetCache.get(key) || await imTakt(() => portraetCache.get(key) || portraetRendern(...args));
    if (!bild) return null;
    if (!portraetCache.has(key)) {
      portraetCache.set(key, bild);
      bild.toBlob?.(b => { if (b) bildAblegen(dauerhaft, b); }, 'image/webp', 0.92);
    }
    return bild;
  })().finally(() => portraetHolen.delete(key));
  portraetHolen.set(key, p);
  return p;
}
function portraetMalen(canvas, bild, nah) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), b = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
  canvas.width = Math.round(b * dpr); canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d'), sk = nah ? Math.max(canvas.width / bild.width, canvas.height / bild.height) : Math.min(canvas.width / bild.width, canvas.height / bild.height);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bild, (canvas.width - bild.width * sk) / 2, nah ? (canvas.height - bild.height * sk) / 2 : canvas.height - bild.height * sk, bild.width * sk, bild.height * sk);
}
export function portraet(canvas, id, ausr = {}, unter, team = 'a', nah = false) {
  if (!id || !canvas) return;
  const key = portraetSchluessel(id, ausr, unter, team, nah);
  canvas.dataset.portraet = key;
  if (portraetCache.has(key)) { canvas.style.opacity = ''; portraetMalen(canvas, portraetCache.get(key), nah); return; }
  canvas.style.transition = 'opacity .28s ease'; canvas.style.opacity = '0';
  portraetBesorgen(key, [id, ausr, unter, team, nah]).then(bild => {
    if (!bild || !canvas.isConnected || canvas.dataset.portraet !== key) return;
    portraetMalen(canvas, bild, nah); canvas.style.opacity = '1';
  });
}
// Im Hintergrund vorbereiten: Liste von [id, ausr, unter, team, nah]
export function portraetsVorbereiten(liste) {
  for (const [id, ausr = {}, unter, team = 'a', nah = false] of liste) {
    const key = portraetSchluessel(id, ausr, unter, team, nah);
    if (!portraetCache.has(key)) spaeter('portraet|' + key, () => portraetBesorgen(key, [id, ausr, unter, team, nah]));
  }
}

// ---------- Vitrine: eine einzelne Figur groß, beleuchtet, langsam drehend, mit der Maus drehbar ----------
export class Vitrine {
  // fokus (optional): liefert den Bereich im Canvas, in dessen Mitte die Figur stehen soll ({ x, b } in CSS-Pixeln)
  constructor(canvas, fokus = null) {
    this.c = canvas; this.fokus = fokus;
    this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.r.outputColorSpace = T.SRGBColorSpace; this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.4; this.r.setClearColor(0x000000, 0);
    this.r.shadowMap.enabled = true;
    this.szene = new T.Scene();
    this.szene.environment = new T.PMREMGenerator(this.r).fromScene(new T.RoomEnvironment(), 0.04).texture; this.szene.environmentIntensity = 0.4;
    this.szene.add(new T.HemisphereLight('#C4CBD0', '#3A332B', 1.4));
    const l = new T.DirectionalLight('#F6EEDF', 3.4); l.position.set(-2.5, 5, 4); l.castShadow = true; l.shadow.mapSize.set(1024, 1024);
    Object.assign(l.shadow.camera, { left: -3, right: 3, top: 3.5, bottom: -2, near: 0.5, far: 18 }); this.szene.add(l);
    const k = new T.DirectionalLight('#B5C8D6', 2.6); k.position.set(3, 3.5, -4); this.szene.add(k);
    const boden = new T.Mesh(new T.CircleGeometry(3, 40), new T.ShadowMaterial({ opacity: 0.45 })); boden.rotation.x = -Math.PI / 2; boden.position.y = -0.12; boden.receiveShadow = true; this.szene.add(boden);
    // Sockel wie bei einer bemalten Miniatur: Erdscheibe mit abgeschrägtem Rand, Steinchen und Grasbüscheln
    this.sockel = new T.Group(); this.szene.add(this.sockel);
    {
      const erde = new T.MeshStandardMaterial({ color: '#4a4134', roughness: 1, flatShading: true });
      const rand = new T.MeshStandardMaterial({ color: '#1d1b19', roughness: 0.6, metalness: 0.2 });
      const platte = new T.Mesh(new T.CylinderGeometry(0.62, 0.68, 0.1, 48), rand); platte.position.y = -0.06; platte.receiveShadow = true;
      const deckel = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 0.02, 48), erde); deckel.position.y = 0.0; deckel.receiveShadow = true;
      this.ringMat = new T.MeshBasicMaterial({ color: '#cdd69c', transparent: true, opacity: 0.55 });
      const ring = new T.Mesh(new T.TorusGeometry(0.66, 0.008, 6, 64), this.ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = -0.03;
      this.sockel.add(platte, deckel, ring);
      const stein = new T.DodecahedronGeometry(0.035, 0), steinMat = new T.MeshStandardMaterial({ color: '#5b564d', roughness: 1, flatShading: true });
      const gras = new T.ConeGeometry(0.012, 0.09, 3), grasMat = new T.MeshStandardMaterial({ color: '#59573f', roughness: 1 });
      for (let i = 0; i < 7; i++) { const w = i * 2.4, r = 0.3 + (i % 3) * 0.08; const m = new T.Mesh(stein, steinMat); m.position.set(Math.cos(w) * r, 0.015, Math.sin(w) * r); m.rotation.set(i, i * 2, 0); m.scale.setScalar(0.6 + (i % 4) * 0.25); this.sockel.add(m); }
      for (let i = 0; i < 14; i++) { const w = i * 1.7 + 0.4, r = 0.38 + (i % 5) * 0.04; const m = new T.Mesh(gras, grasMat); m.position.set(Math.cos(w) * r, 0.05, Math.sin(w) * r); m.rotation.set((i % 3 - 1) * 0.3, 0, (i % 2 - 0.5) * 0.4); this.sockel.add(m); }
      this.sockel.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    }
    this.kam = new T.PerspectiveCamera(26, 1, 0.1, 50);
    this.erde = new T.MeshStandardMaterial({ color: '#4a4236', roughness: 1 });
    this.fig = null; this.dreh = 0; this.ziehen = null; this.laeuft = false; this.zeit = 0;
    // Ziehen dreht die Figur genau mit der Maus (nach rechts ziehen dreht nach rechts), und sie bleibt dann so stehen.
    // Bis zum ersten Ziehen wiegt sie sich nur leicht hin und her.
    this.gezogen = false;
    canvas.addEventListener('pointerdown', e => {
      if (!this.gezogen && this.fig) this.dreh = this.fig.blick;
      this.gezogen = true; this.ziehen = { x: e.clientX, d: this.dreh }; canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => { if (this.ziehen) this.dreh = this.ziehen.d + (e.clientX - this.ziehen.x) * (Math.PI * 2 / Math.max(240, canvas.clientWidth * 1.4)); });
    canvas.addEventListener('pointerup', () => { this.ziehen = null; });
  }
  zeige(id, ausr, unter, team = 'a') {
    const schluessel = id + '|' + unter + '|' + JSON.stringify(ausr);
    if (schluessel === this.schluessel) return;
    this.schluessel = schluessel;
    const bauen = () => {
      if (this.schluessel !== schluessel) return;
      // Derselbe Kämpfer mit anderer Ausrüstung (Anprobe): gleiche Haltung und Stelle, nur das Teil wechselt
      const alt = this.fig, gleich = alt && alt.id === id && alt.team === team;
      const zeit = gleich && alt.basis ? alt.basis.time : null;
      if (alt) { alt.entsorgen(); this.fig = null; }
      const f = new Figur({ id, ausr, unter, team }, this.erde);
      f.sockel.visible = false; f.obj.position.y = 0;
      f.obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.szene.add(f.gruppe); this.fig = f;
      if (zeit != null && f.basis) {
        // Einblenden der Grundhaltung überspringen und genau dort weitermachen, wo die alte Figur war
        const d = f.basis.getClip().duration || 1; f.basis.time = (((zeit - 0.25) % d) + d) % d; f.mixer.update(0.25);
      } else f.mixer.update(Math.random() * 2);
      if (gleich) { f.blick = alt.blick; f.obj.rotation.y = alt.blick; } else this.auftritt = 0;
    };
    if (bereit) bauen(); else geladen.then(bauen);
  }
  // Schon vor dem ersten Zeigen bauen und die Shader übersetzen lassen
  vorwaermen(id, ausr, unter, team = 'a') {
    this.zeige(id, ausr, unter, team);
    geladen.then(() => { if (this.fig) this.r.compileAsync?.(this.szene, this.kam).catch(() => {}); });
  }
  start() { if (this.laeuft) return; this.laeuft = true; let alt = performance.now(); const tick = t => { if (!this.laeuft) return; this.bild((t - alt) / 1000); alt = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  stopp() { this.laeuft = false; }
  bild(dt) {
    const b = this.c.clientWidth, h = this.c.clientHeight;
    if (!b || !h || !this.c.offsetParent) return;
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    if (this.c.width !== Math.round(b * dpr) || this.c.height !== Math.round(h * dpr)) { this.r.setPixelRatio(dpr); this.r.setSize(b, h, false); }
    this.zeit += dt;
    const f = this.fig;
    if (f) {
      f.blick = this.gezogen ? this.dreh : 0.35 + Math.sin(this.zeit * 0.35) * 0.3; f.obj.rotation.y = f.blick;
      f.mixer.update(dt);
      this.auftritt = Math.min(1, (this.auftritt || 0) + dt * 2.5);
      f.gruppe.position.y = (1 - this.auftritt) * -0.25;
      // Figur samt Sockel genau in die Mitte und ganz ins Bild: Höhe von −0,12 bis Kopf, Breite des Sockels
      const fk = this.fokus?.(), fb = fk && fk.b > 40 ? Math.min(b, fk.b) : b, fx = fk && fk.b > 40 ? fk.x : 0;
      const g = f.rz.groesse || 1, tan = Math.tan(T.MathUtils.degToRad(this.kam.fov / 2)), asp = fb / h;
      const oben = 2.0 * g, unten = -0.16, mitte = (oben + unten) / 2, halb = (oben - unten) / 2 + 0.08;
      const abst = Math.max(halb / tan, 0.72 / (tan * asp));
      this.kam.aspect = asp; this.kam.position.set(0, mitte + abst * 0.12, abst); this.kam.lookAt(0, mitte, 0);
      // Die Figur steht in der Mitte des Fokusbereichs, das Bild reicht aber über das ganze Canvas
      if (fb !== b || fx) this.kam.setViewOffset(fb, h, -fx, 0, b, h); else this.kam.clearViewOffset();
      this.kam.updateProjectionMatrix();
    }
    this.vorRender?.(dt);
    this.r.render(this.szene, this.kam);
  }
}

// ---------- Symbole für Ausrüstung: das Teil selbst, schräg gerendert ----------
// Einmal gerendert bleiben die Bilder im Browser gespeichert; was noch fehlt, wird im Hintergrund nachgerendert.
const teilCache = new Map();
let tr = null;
export const teileGespeichert = alleHolen('teil|').then(m => { for (const [k, blob] of m) { const id = k.slice(5); if (!teilCache.has(id)) teilCache.set(id, URL.createObjectURL(blob)); } });
// Bilder älterer Versionen nach dem Start einmal wegräumen
spaeter('bilder-aufraeumen', () => aufraeumen());
// Rendert das Teil in die Leinwand des Werkzeugs; false, wenn es kein Modell hat
function teilRendern(id) {
  const modell = teilModell(id);
  if (!modell) return false;
  if (!tr) {
    const c = document.createElement('canvas'); c.width = c.height = 160;
    const r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.6; r.setClearColor(0x000000, 0);
    const szene = new T.Scene();
    szene.environment = new T.PMREMGenerator(r).fromScene(new T.RoomEnvironment(), 0.04).texture; szene.environmentIntensity = 0.7;
    szene.add(new T.HemisphereLight('#D4D8D8', '#3A332B', 1.6));
    const l = new T.DirectionalLight('#F6EEDF', 3); l.position.set(-2, 4, 5); szene.add(l);
    const k = new T.DirectionalLight('#B5C8D6', 2); k.position.set(3, 2, -4); szene.add(k);
    tr = { c, r, szene, kam: new T.PerspectiveCamera(30, 1, 0.01, 50) };
  }
  // Längste Achse diagonal ins Bild legen
  const innen = new T.Group(), aussen = new T.Group();
  innen.add(modell); aussen.add(innen);
  const box = new T.Box3().setFromObject(modell), g = box.getSize(new T.Vector3());
  const lang = g.x >= g.y && g.x >= g.z ? 'x' : g.y >= g.z ? 'y' : 'z';
  const flach = Math.max(g.x, g.y, g.z) < Math.min(g.x, g.y, g.z) * 2.2;
  if (flach) { aussen.rotation.set(0.55, -0.5, 0); }
  else {
    if (lang === 'z') innen.rotation.y = Math.PI / 2;
    aussen.rotation.set(0.3, 0, lang === 'y' ? -Math.PI / 4 : Math.PI / 4);
  }
  tr.szene.add(aussen); aussen.updateMatrixWorld(true);
  const b2 = new T.Box3().setFromObject(aussen), mitte = b2.getCenter(new T.Vector3()), kugel = b2.getBoundingSphere(new T.Sphere());
  aussen.position.sub(mitte);
  const abst = kugel.radius / Math.sin(T.MathUtils.degToRad(15)) * 1.02;
  tr.kam.position.set(0, 0, abst); tr.kam.lookAt(0, 0, 0); tr.kam.near = abst / 20; tr.kam.far = abst * 4; tr.kam.updateProjectionMatrix();
  tr.r.render(tr.szene, tr.kam);
  tr.szene.remove(aussen);
  aussen.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  return true;
}
// Sofort gebraucht (z. B. beim Aufbau einer Liste): notfalls gleich rendern
export function teilBild(id) {
  if (teilCache.has(id)) return teilCache.get(id);
  if (!teilRendern(id)) { teilCache.set(id, null); return null; }
  const url = tr.c.toDataURL('image/png');
  teilCache.set(id, url);
  tr.c.toBlob(b => { if (b) bildAblegen('teil|' + id, b); }, 'image/webp', 0.95);
  return url;
}
// Im Hintergrund vorbereiten (nach dem Laden der gespeicherten Bilder)
export function teileVorbereiten(ids) {
  teileGespeichert.then(() => {
    for (const id of ids) {
      if (teilCache.has(id)) continue;
      spaeter('teil|' + id, () => new Promise(ok => {
        if (teilCache.has(id)) { ok(); return; }
        if (!teilRendern(id)) { teilCache.set(id, null); ok(); return; }
        tr.c.toBlob(b => {
          if (b && !teilCache.has(id)) { teilCache.set(id, URL.createObjectURL(b)); bildAblegen('teil|' + id, b); }
          ok();
        }, 'image/webp', 0.95);
      }));
    }
  });
}

// ---------- Bandenbild: eine Gruppe im Nebel als Banner (bis echte Illustrationen da sind) ----------
const bannerCache = new Map();
let br = null;
const PLAETZE_BANNER = [[0, 0.55, 0.05], [-0.95, -0.15, 0.35], [0.95, -0.1, -0.3], [-1.85, -0.95, 0.55], [1.8, -0.9, -0.5]];
export function bandenBild(ids, unter, akzent = '#cdd69c', ausrVon = () => ({})) {
  const key = ids.join(',') + '|' + unter;
  if (bannerCache.has(key)) return Promise.resolve(bannerCache.get(key));
  return geladen.then(() => {
    if (bannerCache.has(key)) return bannerCache.get(key);
    if (!br) {
      const c = document.createElement('canvas'); c.width = 480; c.height = 600;
      const r = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
      r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.3;
      r.shadowMap.enabled = true;
      const szene = new T.Scene(); szene.background = new T.Color('#17191a'); szene.fog = new T.Fog('#17191a', 6.5, 14);
      szene.environment = new T.PMREMGenerator(r).fromScene(new T.RoomEnvironment(), 0.04).texture; szene.environmentIntensity = 0.25;
      szene.add(new T.HemisphereLight('#8f979c', '#2a241d', 0.9));
      const key2 = new T.DirectionalLight('#efe4d0', 2.4); key2.position.set(-3, 5, 5); key2.castShadow = true; key2.shadow.mapSize.set(1024, 1024);
      Object.assign(key2.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2, near: 0.5, far: 20 }); szene.add(key2);
      const rand = new T.DirectionalLight('#ffffff', 3.2); rand.position.set(1.5, 3, -6); szene.add(rand);
      const boden = new T.Mesh(new T.CircleGeometry(12, 48), new T.MeshStandardMaterial({ color: '#3a332a', roughness: 1 })); boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; szene.add(boden);
      const kam = new T.PerspectiveCamera(30, 480 / 600, 0.1, 40); kam.position.set(0, 1.25, 6.6); kam.lookAt(0, 1.15, -0.3);
      br = { c, r, szene, kam, rand, erde: new T.MeshStandardMaterial({ color: '#4a4236', roughness: 1 }) };
    }
    br.rand.color.set(akzent);
    const figuren = ids.slice(0, 5).map((id, i) => {
      const f = new Figur({ id, ausr: ausrVon(id), unter, team: 'a' }, br.erde);
      const [x, z, dreh] = PLAETZE_BANNER[i];
      f.sockel.visible = false; f.obj.position.y = 0; f.gruppe.position.set(x, 0, z); f.blick = dreh; f.obj.rotation.y = dreh;
      f.obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      br.szene.add(f.gruppe); f.mixer.update(0.3 + i * 0.37);
      return f;
    });
    br.r.render(br.szene, br.kam);
    const url = br.c.toDataURL('image/jpeg', 0.86);
    for (const f of figuren) f.entsorgen();
    bannerCache.set(key, url);
    return url;
  });
}
