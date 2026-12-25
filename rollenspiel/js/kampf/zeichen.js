// Zeichen am Boden: Bannkreis des Schwarzen Zirkels, Warnkreis, Warnbahn und Druckwelle. Alle liegen über die Szenentiefe auf dem
// Gelände (Stufen, Hügel, Wasserkanten), alle zusammen sind ein Aufruf. Ersetzt die flachen, glatt leuchtenden Ringe und Scheiben.
//   bann   – eingebranntes Zeichen, Striche ziehen sich nacheinander, die Bänder drehen gegeneinander, zum Ende wird alles weißglühend
//   warn   – der Boden glüht aus Rissen: fester Rand am Wirkradius, die Glut wächst von innen nach außen (u = 1: jetzt)
//   bahn   – dasselbe als Streifen (Start p, Richtung blick, laenge, breite)
//   welle  – Druckwelle, die über den Boden läuft: helle, zerfaserte Front, dahinter eine kurze Fahne
// Nichts davon blinkt: am Ende wird es stetig heller (höchstens drei Lichtwechsel je Sekunde, barrierefrei).
// neu(o) gibt einen festen Griff, den der Besitzer je Bild stellt (an, p, r, u, kraft …); setzen(o) läuft dauer s und vergeht selbst.
import * as T from 'drei';
import { szeneTiefe, UMGEBUNG } from './feuer.js?v=n0.127';
import { blatt, vormult, szenePunkt, szeneNormale, clip } from './bilderbuch.js?v=n0.127';
const { Fn, If, float, vec2, vec3, vec4, attribute, varying, texture, positionLocal, length, smoothstep, mix, clamp, max, min, exp, pow, abs, sin, cos, select } = T.TSL;

const ART = { bann: 0, warn: 1, bahn: 2, welle: 3 };
const KASTEN = new T.BoxGeometry(2, 3, 2);

export class Zeichen {
  constructor(szene, n = 48) {
    this.n = n; this.liste = []; this.zahl = 0; this._f = new T.Color();
    const g = new T.InstancedBufferGeometry(); g.index = KASTEN.index; g.setAttribute('position', KASTEN.getAttribute('position'));
    this.A = {}; for (const k of ['ort', 'dat', 'ton', 'bahn']) { this.A[k] = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute(k, this.A[k]); }
    g.instanceCount = 0;
    const m = vormult(new T.MeshBasicNodeMaterial({ fog: false })); m.side = T.BackSide; m.depthTest = false; m.toneMapped = false;
    const ort = attribute('ort', 'vec4'), welt = ort.xyz.add(positionLocal.mul(vec3(ort.w, 1, ort.w))), flaeche = varying(welt), o = varying(ort), d = varying(attribute('dat', 'vec4')), f = varying(attribute('ton', 'vec4')), b = varying(attribute('bahn', 'vec4'));
    m.vertexNode = clip(welt);
    const { t: ZEICHEN } = blatt('zeichen'), { t: KRUSTE } = blatt('kruste');
    m.colorNode = Fn(() => {
      // d: Art, Fortschritt, Kraft, Zeit; f: Farbe, Drehung; b: Richtung (x, z), halbe Breite, Länge
      const wp = szenePunkt(flaeche, szeneTiefe()).toVar(), lp = wp.sub(o.xyz).toVar(), r = length(lp.xz).div(o.w).toVar();
      // nach oben enger als nach unten, sonst glühen Rock und Beine mit, wer darin steht; weiter außen darf der Boden mehr steigen
      const steigt = min(length(lp.xz).mul(0.16), max(o.w.mul(0.05), 0.45));
      const eben = float(1).sub(select(lp.y.greaterThan(0), smoothstep(0.26, 0.5, lp.y.sub(steigt)), smoothstep(0.55, 1.1, lp.y.negate().sub(o.w.mul(0.05)))));
      // über dem Boden nur noch auf flachen Oberseiten (Steine, Stufen), nicht auf den Falten eines Rocksaums
      const saum = smoothstep(0.03, 0.14, lp.y.sub(steigt));
      const lage = smoothstep(mix(0.25, 0.76, saum), mix(0.55, 0.92, saum), szeneNormale(wp).y).mul(eben).mul(d.z);
      const u = d.y, farbe = vec3(f.xyz), heiss = mix(farbe, vec3(1, 0.62, 0.34), 0.72);
      const k = texture(KRUSTE, wp.xz.mul(0.36)).toVar(), glut = vec3(0).toVar(), dunkel = float(0).toVar();
      If(d.x.lessThan(0.5), () => {
        // Bann: innere Bänder drehen, jedes anders herum
        const w = f.w.add(select(r.lessThan(0.58), d.w.mul(0.5), select(r.lessThan(0.8), d.w.mul(-0.32), float(0)))), c = cos(w), s = sin(w), q = lp.xz.div(o.w), p = vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)));
        const t = texture(ZEICHEN, clamp(p.div(2.04).add(0.5), 0.002, 0.998)).toVar(), stand = u.mul(1.75), da = smoothstep(t.y.sub(0.02), t.y.add(0.05), stand), kopf = exp(pow(stand.sub(t.y).mul(9), 2).negate());
        const ende = smoothstep(0.62, 1.0, u), k2 = k.x.mul(0.5).add(0.62);
        // Strich glüht auf, wenn er gezogen wird, kühlt auf Karmesin ab, zum Ende steigt die Hitze stetig
        const hitze = max(kopf.mul(1.5), ende.mul(1.6).add(0.28)).toVar();
        glut.assign(mix(farbe, heiss, clamp(hitze.sub(0.25), 0, 1)).mul(t.x).mul(da).mul(hitze.mul(2.4).add(0.5)).mul(k2));
        glut.addAssign(farbe.mul(t.z.mul(t.z)).mul(da).mul(hitze.mul(0.34).add(0.12)));
        // von innen wächst die Glut in den Rissen des Bodens, bis sie den Rand erreicht
        const front = r.add(k.w.sub(0.5).mul(0.12)), innen = float(1).sub(smoothstep(u.sub(0.06), u, front)).mul(float(1).sub(smoothstep(0.96, 1.0, r)));
        glut.addAssign(farbe.mul(smoothstep(0.42, 0.95, k.x)).mul(innen).mul(ende.mul(1.5).add(0.3)));
        glut.addAssign(heiss.mul(exp(pow(front.sub(u.sub(0.03)).mul(o.w).mul(5), 2).negate())).mul(k.x.mul(0.9).add(0.1)).mul(float(1).sub(smoothstep(0.97, 1.0, r))).mul(0.55));
        glut.mulAssign(float(1).sub(smoothstep(1.0, 1.02, r)));   // außerhalb ist die Textur nur verlängerter Rand
        dunkel.assign(t.w.mul(0.62).mul(smoothstep(0, 0.2, u)).mul(float(1).sub(smoothstep(0.98, 1, r))));
      }).ElseIf(d.x.lessThan(2.5), () => {
        // Warnkreis und Bahn: a = Abstand zum Rand in m (innen positiv), v = Lauf der Glut 0..1
        const quer = lp.x.mul(b.y).sub(lp.z.mul(b.x)), laengs = lp.x.mul(b.x).add(lp.z.mul(b.y)), streif = d.x.greaterThan(1.5);
        const a = select(streif, min(min(b.z.sub(abs(quer)), laengs), b.w.sub(laengs)), float(1).sub(r).mul(o.w)).toVar(), v = select(streif, laengs.div(b.w), r);
        const drin = smoothstep(-0.02, 0.02, a), za = a.add(k.w.sub(0.5).mul(0.14)).add(k.y.sub(0.5).mul(0.05)), ende = smoothstep(0.6, 1.0, u);
        const riss = smoothstep(0.38, 0.92, k.x), vf = v.add(k.w.sub(0.5).mul(0.10)), voll = float(1).sub(smoothstep(u.sub(0.08), u, vf));
        // Rand: rissige Glut, zur Mitte hin schnell dunkler, dazu ein dünner Saum genau am Wirkradius
        const rand = exp(max(za, 0).mul(-3.4)), saum = exp(pow(a.sub(0.05).mul(17), 2).negate()).mul(k.y.mul(0.8).add(0.45));
        const h = rand.mul(riss.mul(1.5).add(0.12)).mul(ende.mul(0.9).add(0.75)).add(saum.mul(1.15)).add(voll.mul(riss.mul(ende.mul(1.5).add(0.45)).add(0.03))).add(exp(pow(vf.sub(u.sub(0.03)).mul(select(streif, b.w, o.w)).mul(4), 2).negate()).mul(riss.mul(0.8).add(0.12)).mul(smoothstep(0, 0.1, u))).mul(drin).toVar();
        glut.assign(mix(farbe, heiss, smoothstep(0.7, 2.2, h)).mul(h).mul(1.25));
        dunkel.assign(drin.mul(rand.mul(0.45).add(voll.mul(0.42)).add(0.08)).mul(k.w.mul(0.6).add(0.6)));
      }).Else(() => {
        // Druckwelle: Front bei r = 1, zerfasert; dahinter kurze Fahne
        const w = r.add(k.w.sub(0.5).mul(0.10)).add(k.y.sub(0.5).mul(0.05)), breite = min(float(0.34), float(0.55).div(o.w).add(0.08));
        const vorn = float(1).sub(smoothstep(0.94, 0.985, w)), fahne = smoothstep(float(0.965).sub(breite), 0.965, w).mul(vorn), linie = exp(pow(w.sub(0.955).mul(o.w).mul(9), 2).negate());
        const h = fahne.mul(fahne).mul(k.x.mul(1.1).add(0.12)).add(linie.mul(k.x.mul(1.2).add(0.35)));
        glut.assign(mix(farbe, mix(farbe, vec3(1, 0.86, 0.7), 0.4), linie).mul(h).mul(1.15)); dunkel.assign(fahne.mul(0.35));
      });
      const hell = mix(float(1), float(1.5), smoothstep(0.4, 1, UMGEBUNG));   // am Tag kräftiger, sonst verschwindet es auf hellem Boden
      return vec4(glut.mul(hell).mul(lage), clamp(dunkel, 0, 0.9).mul(lage));
    })();
    this.mesh = new T.Mesh(g, m); this.mesh.visible = false; this.mesh.renderOrder = 1.9; this.mesh.frustumCulled = false; szene.add(this.mesh);
  }
  // o: art, p, r, farbe, u (0..1), kraft, dreh, blick + breite + laenge (bahn)
  neu(o = {}) { const h = { art: 'warn', an: false, p: new T.Vector3(), r: 1, u: 0, kraft: 1, farbe: '#c0202c', dreh: Math.random() * 6.28, blick: 0, breite: 1, laenge: 1, t: 0, dauer: 0, ...o }; this.liste.push(h); return h; }
  // läuft dauer s: fn(h, u) stellt den Griff je Bild; ohne fn vergeht er stetig
  setzen(o) { const h = this.neu({ an: true, dauer: 0.5, ...o }); h.p = h.p.clone(); return h; }
  weg(h) { const i = this.liste.indexOf(h); if (i >= 0) this.liste.splice(i, 1); }
  schritt(dt) {
    if (!this.liste.length && !this.zahl) return;
    const A = this.A; let i = 0, ab = false;
    for (const h of this.liste) {
      if (h.an) h.t += dt; else if (!h.dauer) { h.t = 0; continue; }
      if (h.dauer && h.t >= h.dauer) { h.aus = ab = true; continue; }
      if (h.dauer) { const u = h.t / h.dauer; if (h.fn) h.fn(h, u); else h.kraft = 1 - u; }
      if (i >= this.n || h.kraft <= 0) continue;
      const bahn = h.art === 'bahn', c = this._f.set(h.farbe), s = Math.sin(h.blick), k = Math.cos(h.blick);
      A.ort.setXYZW(i, h.p.x, h.p.y, h.p.z, Math.max(0.05, bahn ? Math.hypot(h.laenge, h.breite) : h.r)); A.dat.setXYZW(i, ART[h.art], h.u, h.kraft, h.t);
      A.ton.setXYZW(i, c.r, c.g, c.b, h.dreh); A.bahn.setXYZW(i++, s, k, h.breite / 2, h.laenge);
    }
    if (ab) this.liste = this.liste.filter(h => !h.aus);
    this.zahl = i; this.mesh.geometry.instanceCount = i; this.mesh.visible = i > 0; if (i) for (const k in A) A[k].needsUpdate = true;
  }
  vorwaermen() { this.setzen({ p: new T.Vector3(0, -480, 0), dauer: 0.05 }); this.schritt(0.001); }
}
