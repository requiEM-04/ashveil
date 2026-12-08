// Der andere Held im Raum, als Ziel für die eigenen Waffen (gleiche Schnittstelle wie Puppen und Gegner, für Ziele).
// Figur: Klon des eigenen Helden (vor dem Anhängen der Waffen gebaut), Waffen danach als Kopien an dieselben Griffe.
// Lage kommt 20-mal pro Sekunde über das Netz und wird 0,1 s versetzt weich gezeigt. Clips und Effekte kommen als Ereignisse.
// Treffer auf ihn rechnet hier niemand aus: Der Schaden geht an seinen Browser, dort zieht er ihn selbst ab.
import * as T from 'drei';
import { Kapsel, GRUPPE_GEGNER } from '../physik.js?v=n0.16b';
import { AKTIV } from '../kampf/elemente.js?v=n0.16b';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const VERSATZ = 110;        // ms: so weit hinter dem Neuesten zeigen, damit immer zwei Stände zum Mischen da sind

export class Mitspieler {
  constructor({ szene, welt, kamera, vorlage, effekte }) {
    Object.assign(this, { szene, welt, kamera, vorlage, effekte });
    this.liste = [];
    this.handles = new Map();
    this.senden = null;       // (m, sicher) → vom Netz gesetzt
    this.puffer = [];
    this.leisten = document.createElement('div');
    this.leisten.id = 'mitspielerleisten';
    document.body.appendChild(this.leisten);
    this.bauen();
  }

  // Muss vor waffen.laden_ laufen (wie bei den Gegnern), sonst wandern die Waffen mit in den Klon
  bauen() {
    const held = this.held = this.vorlage.klon({});
    held.huelle.visible = false;
    this.szene.add(held.huelle);
    this.mats = [];
    held.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.emissive) this.mats.push(m); });
    this.kapsel = new Kapsel(this.welt, V(0, -60, 0), { radius: 0.3, hoehe: 1.8, gruppen: GRUPPE_GEGNER });
    this.kapsel.collider.setEnabled(false);
    this.schweif = this.effekte.schweif('#ffffff', 14);
    const leiste = this.leiste = document.createElement('div');
    leiste.className = 'gleiste mitspieler';
    leiste.innerHTML = '<span></span><b><i class="nach"></i><i class="wert"></i></b>';
    this.leisten.appendChild(leiste);
    this.z = { gruppe: this, p: V(0, -60, 0), rumpf: V(0, -59, 0), kopf: V(0, -58, 0), kopfAb: 1.48, radius: 0.3, tot: true, mitspieler: true };
    this.handles.set(this.kapsel.collider.handle, { puppe: this.z, teil: 'rumpf' });
    this.aktiv = false; this.leben = 100; this.max = 100; this.nach = 1; this.leuchten = 0; this.name = '';
  }

  // Waffen des eigenen Helden als Kopien an dieselben Griffe (nach waffen.laden_)
  waffenVon(vorlage) {
    for (const [name, w] of Object.entries(vorlage.waffen)) {
      if (this.held.waffen[name]) continue;
      const g = w.halter.parent?.name;
      const rahmen = g === 'Griff_R' ? 'R' : g === 'Griff_L' ? 'L' : g;
      if (rahmen) this.held.waffeAn(name, w.obj.clone(true), rahmen);
    }
  }

  // ---------- Kommen und Gehen ----------
  kommt(profil) {
    this.name = profil?.name || 'Mitspieler';
    this.leiste.querySelector('span').textContent = this.name;
    this.puffer = [];
    this.aktiv = true;
    this.erster = true;
  }
  geht() {
    this.aktiv = false; this.z.tot = true; this.liste = [];
    this.held.huelle.visible = false;
    this.kapsel.collider.setEnabled(false); this.kapsel.setzen(V(0, -60, 0));
    this.schweif.an = false;
    this.leiste.classList.remove('an');
  }

  // ---------- Vom Netz ----------
  stand(m) {
    if (!this.aktiv) return;
    const s = { t: performance.now(), p: V(...m.p), r: m.r, m };
    this.puffer.push(s);
    if (this.puffer.length > 30) this.puffer.shift();
    this.leben = m.l; this.max = m.mx || 100;
    this.z.tot = !!m.tot;
    this.liste = this.z.tot ? [] : [this.z];
    this.ziel = m.z ? V(...m.z) : null;
    this.klinge = m.sw || null;
    if (m.ev) this.ereignisOffen = m.ev;
    if (this.erster) { this.erster = false; this.held.huelle.visible = true; this.kapsel.collider.setEnabled(true); this.held.huelle.position.copy(s.p); this.held.huelle.rotation.y = s.r; }
  }

  clip(m) {
    const h = this.held;
    if (m.a === 'gang') h.gangSetzen(m.g);
    else if (m.a === 'halt') { h.halte(m.n, m.o || {}); h.buchArm = !!m.o?.buch; }
    else if (m.a === 'spiel') { h.spiele(m.n, m.o); if (h.einmal && m.t) h.einmal.t = m.t; }
    else if (m.a === 'weiter') { if (h.einmal?.name === m.n) Object.assign(h.einmal, { von: m.von, t: 0, ende: m.o.bis ?? h.dauer(m.n), tempo: m.o.tempo, halten: m.o.halten, fertig: false }); }
    else if (m.a === 'stop') h.einmalStop();
    else if (m.a === 'waffen') h.waffeZeigen(m.n);
    else if (m.a === 'umh') h.umhaengen(m.n, m.r, m.lage);
    else if (m.a === 'swf') this.schweif.farbe(m.c);
  }

  // ---------- Treffer von mir (über Ziele) ----------
  schaden(z, n, { richtung = V(0, 0, 1), wucht = 0.5, krit = false, art = null } = {}) {
    if (z.tot || !this.aktiv) return null;
    this.leuchten = 1;
    this.senden?.({ a: 'treffer', n: Math.round(n), r: [+richtung.x.toFixed(3), +richtung.y.toFixed(3), +richtung.z.toFixed(3)], w: +(+wucht).toFixed(2), k: krit ? 1 : 0, art }, true);
    return null;     // keine Erfahrung für Treffer am Mitspieler
  }
  stoss() { /* der Stoß steckt in der Wucht des Treffers */ }
  zug(z, v) { if (this.aktiv && !z.tot) this.senden?.({ a: 'zug', v: [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)] }, true); }

  // ---------- Je Bild, nach dem Physikschritt ----------
  nachher(dt, breite, hoehe) {
    if (!this.aktiv || !this.puffer.length) return;
    const h = this.held;
    // Weich gezeigte Lage: zwischen den zwei Ständen um (jetzt − Versatz), sonst kurz weiterrechnen
    const t = performance.now() - VERSATZ, b = this.puffer;
    let p = V(), r;
    let i = b.length - 1;
    while (i > 0 && b[i - 1].t > t) i--;
    if (i > 0 && b[i].t >= t) {
      const a = b[i - 1], c = b[i], u = (t - a.t) / Math.max(1, c.t - a.t);
      p.lerpVectors(a.p, c.p, u); r = a.r + wd(c.r, a.r) * u;
    } else {
      const c = b[b.length - 1], a = b[b.length - 2];
      p.copy(c.p); r = c.r;
      if (a) { const vor = Math.min(0.15, (t - c.t) / 1000); if (vor > 0) p.addScaledVector(c.p.clone().sub(a.p), vor / Math.max(0.016, (c.t - a.t) / 1000)); }
    }
    const neu = b[b.length - 1].m;
    h.huelle.position.copy(p);
    h.huelle.rotation.y = r;
    this.kapsel.setzen(p);
    this.z.p.copy(p);
    this.z.rumpf.set(p.x, p.y + 1.15, p.z);
    this.z.kopf.set(p.x, p.y + 1.62, p.z);
    // Zielen: Brust auf die Richtung drehen, mit der Waffe als Vorwärtsachse (Lauf zeigt +Z)
    if (this.ziel) {
      const ws = Object.values(h.waffen).find(w => w.halter.visible);
      h.zielKorrektur = { an: true, richtung: this.ziel, vorwaerts: v => ws ? ws.obj.localToWorld(v.set(0, 0, 1)).sub(ws.obj.getWorldPosition(V())) : null };
    } else if (h.zielKorrektur) h.zielKorrektur.an = false;
    const ereignis = this.ereignisOffen || null; this.ereignisOffen = null;
    // Ohne Fuß-IK (wie bei den Gegnern): die IK verschiebt Fußknochen relativ und lief beim Klon weg (Stiefel bis in den Himmel)
    h.bild(dt, { tempo: neu.tp, amBoden: !!neu.ab, steigt: !!neu.st, ereignis, fall: neu.fa, rueck: neu.rk, klettert: !!neu.kl });
    // Schweif an der Klinge
    this.schweif.an = !!this.klinge;
    if (this.klinge) {
      const ws = Object.values(h.waffen).find(w => w.halter.visible);
      if (ws) { ws.obj.updateWorldMatrix(true, false); this.schweif.lage(ws.obj.localToWorld(V(0, 0, this.klinge[0])), ws.obj.localToWorld(V(0, 0, this.klinge[1]))); }
    }
    this.schweif.bild(dt);
    // Aufleuchten bei eigenen Treffern
    this.leuchten = Math.max(0, this.leuchten - dt * 5);
    const l = this.leuchten * this.leuchten;
    const [er, eg, eb] = AKTIV.trefferRGB;
    for (const m of this.mats) m.emissive.setRGB(l * er, l * eg, l * eb);   // Kante des Elements beim Treffer
    // Name und Leben über dem Kopf
    const anteil = Math.max(0, Math.min(1, this.leben / this.max));
    this.nach += (anteil - this.nach) * Math.min(1, dt * (this.nach > anteil ? 2.2 : 20));
    const v = this.z.kopf.clone(); v.y += 0.45;
    const abstand = v.distanceTo(this.kamera.position);
    v.project(this.kamera);
    const sichtbar = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && abstand < 60;
    this.leiste.classList.toggle('an', sichtbar);
    this.leiste.classList.toggle('tot', this.z.tot);
    if (sichtbar) {
      this.leiste.style.transform = `translate(${((v.x + 1) / 2 * breite).toFixed(1)}px, ${((1 - v.y) / 2 * hoehe).toFixed(1)}px) translate(-50%, -100%)`;
      this.leiste.querySelector('.wert').style.transform = `scaleX(${anteil.toFixed(3)})`;
      this.leiste.querySelector('.nach').style.transform = `scaleX(${this.nach.toFixed(3)})`;
    }
  }
}
