// Der Held als Darsteller auf der Bühne (heldenbuehne.js): eine durchgehende Bewegung statt Kampf-Clips, dazu Kopf, Blick und ein Hauch Mimik.
// Clips je Klasse in modelle/clips/buehne_<klasse>.glb: Ruhe (Schleife), Halten (läuft mit dem Finger vor und zurück), Tat (Ausbruch bis zurück in
// die Ruhe, ein Zug), Gruss (Geste bei der Klassenwahl). Alle beginnen und enden in Bild 0 der Ruhe, darum schneidet nichts hart.
// Übergänge (uebergang.js) und Knöchel (fuss_ik.js) sind dieselben wie im Spiel; sie rechnen mit den Knochen beider three-Fassungen.
import * as THREE from '../../vendor/drei.js?v=2.13.1';
import { Uebergang } from '../js/uebergang.js?v=n0.132';
import { FussIK } from '../js/fuss_ik.js?v=n0.132';

const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a)); return t * t * (3 - 2 * t); }, G = Math.PI / 180;
const TEILE = ['Ruhe', 'Halten', 'Tat', 'Gruss'], NAME = { krieger: 'Krieger', schurke: 'Schurke', schuetze: 'Schuetze', magier: 'Magier' };
export const buehnenClips = klasse => TEILE.map(t => [`clips/buehne_${klasse}.glb`, `Buehne_${NAME[klasse]}_${t}`]);
// Kopf: so viel vom Blick tragen Brust, Hals und Kopf
const TRAGEN = [['Chest', 0.14], ['Neck', 0.36], ['Head', 0.50]];
const Z = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), p = new THREE.Quaternion(), r = new THREE.Quaternion(), wurzel = new THREE.Quaternion();
// Feder ohne Überschwingen: [Lage, Tempo] läuft auf das Ziel zu, k = Eile (je s)
const folgen = (z, ziel, k, dt) => { const a = z[0] - ziel, b = (z[1] + k * a) * dt, e = Math.exp(-k * dt); z[0] = ziel + (a + b) * e; z[1] = (z[1] - k * b) * e; return z[0]; };
const wuerfel = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export class Darsteller {
  // figur: Skelett aus profilheld.js in Ruhelage. dreher: die Gruppe, die den Helden zur Kamera dreht. clips: wie buehnenClips
  constructor(figur, dreher, clips) {
    const f = this.figur = figur, m = f.mixer; this.dreher = dreher; m.stopAllAction(); m.uncacheRoot(f.innen);
    for (const [k, o, d, s] of f.ruhe) { k.position.copy(o); k.quaternion.copy(d); k.scale.copy(s); }
    dreher.updateWorldMatrix(true, true); dreher.getWorldQuaternion(wurzel).invert();
    this.k = {}; this.ruhelage = {}; for (const [k] of f.ruhe) { const n = k.name.replace('.', ''); this.k[n] = k; } for (const [n] of TRAGEN) this.ruhelage[n] = this.k[n].getWorldQuaternion(new THREE.Quaternion()).premultiply(wurzel).invert();
    this.roh = f.ruhe.map(([k]) => ({ k, p: k.position.clone(), q: k.quaternion.clone() }));
    const an = (c, einmal) => { const a = m.clipAction(c); if (einmal) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } a.play(); a.setEffectiveWeight(0); return a; };
    [this.ruhe, this.halten, this.tat, this.gruss] = clips.map((c, i) => an(c, i > 0)); for (const a of [this.halten, this.tat, this.gruss]) a.paused = true;
    this.ueber = new Uebergang(f.innen, null); this.ik = new FussIK(f.innen);
    this.zeit = 0; this.lauf = null; this.grussG = 0; this.gier = [0, 0]; this.nick = [0, 0]; this.blickG = [0, 0]; this.augen = [[0, 0], [0, 0]]; this.stossS = [0, 0]; this.stossN = [0, 0];
    this.mimik = { lid: 0, braue: 0, zorn: 0, gier: 0, nick: 0 }; this.zu = 0; this.lidNr = 0; this.lidAn = 1.4; this.braue = [0, 0]; this.zorn = [0, 0]; this.weite = [0, 0]; this.bild(0);
  }
  get inTat() { return this.lauf === this.tat; }
  // Ausbruch: setzt an der vollen Spannung an und endet in der Ruhe
  ausbruch() { this.starten(this.tat); this.tatAn = 0.3 * (1 - glatt(0.2, 0.9, this.spannung || 0)); }   // ohne Halten (Bedienhilfe) blendet er kurz ein
  // Geste bei der Klassenwahl; läuft eine noch, zählt der Druck erst gegen ihr Ende
  gruessen(ab = 0) { if (ab > 0) { this.grussAb = ab; return; } if (this.inTat || this.lauf === this.gruss && this.gruss.time < this.gruss.getClip().duration - 0.5) return; this.starten(this.gruss); this.grussG = 0; }
  starten(a) { this.lauf = a; a.time = 0; }
  // zurück in die Ruhe (anderes Element, anderer Held)
  ruhen() { this.lauf = null; this.ruhe.time = 0; }
  // Der Körper steckt einen Stoß weg: vor (+) oder zurück (-), seite (+ links)
  stoss(vor, seite = 0) { this.stossN[1] += vor; this.stossS[1] += seite; }

  // h: Spannung 0..1. beben: Zittern 0..1. schau: Weltpunkt oder null, schauG: wie sehr er zählt. tief: liest eigenes (Augen folgen dem Kopf)
  bild(dt, { h = 0, beben = 0, schau = null, schauG = 0, eng = 0, weit = 0 } = {}) {
    const f = this.figur; this.zeit += dt; if (this.grussAb > 0 && (this.grussAb -= dt) <= 0) this.gruessen(); const L = this.lauf;
    for (const b of this.roh) { b.k.position.copy(b.p); b.k.quaternion.copy(b.q); }
    // Gewichte: Ausbruch allein; sonst Ruhe oder Geste, darüber die Spannung
    if (L) { L.time += dt; const rest = L.getClip().duration - L.time; if (rest <= 0) { this.lauf = null; this.ruhe.time = -rest % this.ruhe.getClip().duration; } }
    const T = this.lauf === this.tat ? 1 : 0, tg = T && this.tatAn > 0.02 ? glatt(0, this.tatAn, this.tat.time) : T; if (!T) this.spannung = h; this.grussG = this.lauf === this.gruss ? Math.min(1, this.grussG + dt / 0.35) : 0;
    const hg = T ? 0 : glatt(0, 0.3, h), gg = T ? 0 : this.grussG * this.grussG * (3 - 2 * this.grussG);
    this.tat.setEffectiveWeight(tg); this.halten.setEffectiveWeight(hg); this.gruss.setEffectiveWeight((1 - hg) * gg); this.ruhe.setEffectiveWeight(T ? 1 - tg : (1 - hg) * (1 - gg)); this.halten.time = klemm(h) * (this.halten.getClip().duration - 1e-4);
    f.mixer.update(dt); for (const b of this.roh) { b.p.copy(b.k.position); b.q.copy(b.k.quaternion); }
    this.ueber.wechsel('o', T ? 0 : 0.6, dt); this.ueber.wechsel('u', T ? 0 : 0.6, dt); this.ueber.bild(dt);
    // Muskelbeben und Stöße: Rumpf voran, der Kopf holt nach
    const t = this.zeit, k = this.k, zi = (a, b) => Math.sin(t * a + b) + 0.6 * Math.sin(t * a * 0.63 + 2 * b), n = Math.max(1, Math.ceil(dt / 0.008)), s = dt / n;
    for (const F of [this.stossN, this.stossS]) for (let i = 0; i < n; i++) { F[1] += (-210 * F[0] - 13 * F[1]) * s; F[0] += F[1] * s; }
    const N = this.stossN[0], S = this.stossS[0]; this.drehe('Torso', N * 0.5 + beben * 0.0035 * zi(55, 1), 0, S * 0.5); this.drehe('Chest', N * 0.6 + beben * 0.005 * zi(58, 2), beben * 0.004 * zi(51, 3), S * 0.5); this.drehe('Head', -N * 0.5 + this.stossN[1] * 0.012 + beben * 0.004 * zi(47, 4), 0, -S * 0.5);
    if (beben > 0) for (const x of ['UpperArmL', 'UpperArmR', 'LowerArmL', 'LowerArmR']) k[x]?.quaternion.multiply(q.setFromAxisAngle(v.set(1, 0, 0), beben * 0.008 * zi(53, x.length + x.charCodeAt(8))));
    this.ik.schliessen(false, dt); this.schauen(dt, schau, schauG, h, T); this.gesicht(dt, h, T, eng, weit);
  }
  // Knochen um die Achsen des Helden drehen: x vor, y links herum, z zur Seite
  drehe(n, x, y, z) { const b = this.k[n]; if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-6) return; b.parent.updateWorldMatrix(true, false); this.dreher.getWorldQuaternion(wurzel); b.parent.getWorldQuaternion(p).invert().multiply(wurzel); r.copy(p).invert(); q.setFromEuler(EUL.set(x, y, z, 'YXZ')); b.quaternion.premultiply(r).premultiply(q).premultiply(p); }
  // Kopf und Augen auf einen Punkt. Die Augen sind zuerst da, der Kopf kommt nach, der Rest bleibt den Augen
  schauen(dt, ziel, gew, h, T) {
    const K = this.k.Head; this.dreher.updateWorldMatrix(true, true); this.dreher.getWorldQuaternion(wurzel); const ist = b => { b.getWorldQuaternion(q).premultiply(p.copy(wurzel).invert()).multiply(this.ruhelage[b.name.replace('.', '')]); v.copy(Z).applyQuaternion(q); return [Math.atan2(v.x, v.z), Math.atan2(v.y, Math.hypot(v.x, v.z))]; };
    const [g0, n0] = ist(K); let dg = 0, dn = 0, da = 1;
    if (ziel) {
      K.getWorldPosition(w); v.copy(ziel).sub(w); v.y -= 0.08; v.applyQuaternion(p.copy(wurzel).invert()); const g = Math.atan2(v.x, v.z), n = Math.atan2(v.y, Math.hypot(v.x, v.z)); da = 1 - glatt(75 * G, 105 * G, Math.abs(g));   // was hinter ihm ist, lässt er los
      this.sg = klemm(g, -80 * G, 80 * G); this.sn = klemm(n, -40 * G, 42 * G);
    } else da = 0;
    const W = folgen(this.blickG, gew * da, 5, dt); if (this.sg != null) { dg = klemm(this.sg - g0, -62 * G, 62 * G) * W * 0.8; dn = klemm(this.sn - n0, -30 * G, 34 * G) * W * 0.75; }
    folgen(this.gier, dg, 6.5, dt); folgen(this.nick, dn, 7.5, dt); for (const [n, a] of TRAGEN) this.drehe(n, -this.nick[0] * a, this.gier[0] * a, n === 'Head' ? -this.gier[0] * 0.10 : 0);
    // Augen: was dem Kopf zum Ziel fehlt; ohne Ziel in Ruhe kleine Sprünge
    const [g1, n1] = [g0 + this.gier[0], n0 + this.nick[0]], ruhig = 1 - klemm(W * 1.5), sprung = Math.floor(this.zeit / 1.7 + 0.3 * Math.sin(this.zeit)), eg = this.sg != null ? (this.sg - g1) * klemm(W * 1.6) : 0, en = this.sn != null ? (this.sn - n1) * klemm(W * 1.6) : 0;
    const zg = klemm(eg + ruhig * (wuerfel(sprung) - 0.5) * 9 * G, -17 * G, 17 * G), zn = klemm(en + ruhig * (wuerfel(sprung + 50) - 0.5) * 4 * G - h * 5 * G, -10 * G, 9 * G);
    if (Math.abs(zg - this.augen[0][0]) > 11 * G && this.zu <= 0 && !T && this.zeit - (this.lidZeit || 0) > 1.2) this.lidAn = this.zeit;   // beim großen Blickwechsel blinzelt man
    this.mimik.gier = folgen(this.augen[0], zg, 34, dt); this.mimik.nick = folgen(this.augen[1], zn, 34, dt);
  }
  // Lider und Brauen: 0 = wie gemalt
  gesicht(dt, h, T, eng, weit) {
    if (this.zeit >= this.lidAn && this.zu <= 0) { this.zu = 0.19; this.lidZeit = this.zeit; this.lidNr++; this.lidAn = this.zeit + 2.4 + 3.4 * wuerfel(this.lidNr + 9) * (wuerfel(this.lidNr) < 0.18 ? 0.1 : 1); }
    this.zu = Math.max(0, this.zu - dt); const x = 0.19 - this.zu, lid = this.zu > 0 ? glatt(0, 0.07, x) * (1 - glatt(0.085, 0.19, x)) : 0, M = this.mimik;
    folgen(this.zorn, Math.max(h * 0.9, eng), 7, dt); folgen(this.braue, weit, 9, dt); folgen(this.weite, eng * 0.55 + h * 0.30 - weit * 0.22, 10, dt); M.zorn = this.zorn[0]; M.braue = this.braue[0]; M.lid = Math.max(lid, this.weite[0]) - Math.max(0, M.nick) * 0.4;
  }
}
const EUL = new THREE.Euler();
