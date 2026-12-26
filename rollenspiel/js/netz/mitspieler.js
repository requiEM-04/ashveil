// Die anderen Helden im Raum (bis zu drei), als Ziele für die eigenen Waffen (gleiche Schnittstelle wie Puppen und Gegner, für Ziele).
// Figuren: Klone des eigenen Helden (vor dem Anhängen der Waffen gebaut), Waffen danach als Kopien an dieselben Griffe.
// Drei Plätze liegen versteckt bereit und werden beim Kommen vergeben, beim Gehen frei.
// Lage kommt 20-mal pro Sekunde über das Netz und wird 0,11 s versetzt weich gezeigt. Clips und Effekte kommen als Ereignisse.
// Treffer auf sie rechnet hier niemand aus: Der Schaden geht an ihren Browser, dort zieht er ihn selbst ab.
// Auf den Inseln und während einer Welle (friedlich) sind sie keine Ziele: Geschosse fliegen durch, Hiebe treffen nicht.
// Gruppen-Anzeige links über dem eigenen Leben: Bild (eigener Held oder Umriss), Name, Leben, Verbindung.
import * as T from 'drei';
import { Kapsel, GRUPPE_GEGNER } from '../physik.js?v=n0.132';
import { AKTIV } from '../kampf/elemente.js?v=n0.132';
import { clipAnwenden } from './spiegel.js?v=n0.132';
import { SILHOUETTE } from './profilbild.js?v=n0.132';
import { klasseAnziehen, waffenAnziehen } from '../figuren56.js?v=n0.132';
import { verfallZeigen } from '../verfall.js?v=n0.132';
import { setzStil, schalt } from '../kampf/anzeige.js?v=n0.132';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const wd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const VERSATZ = 110;        // ms: so weit hinter dem Neuesten zeigen, damit immer zwei Stände zum Mischen da sind
const UNTEN = -60;          // Parkplatz der unbenutzten Figuren

// Ein Platz: Figur, Kapsel, Leiste über dem Kopf, Zeile in der Gruppen-Anzeige
class Figur {
  constructor(gruppe, nr) {
    this.gruppe = gruppe; this.nr = nr;
    const { szene, welt, vorlage, effekte } = gruppe;
    const held = this.held = vorlage.klon({});
    held.huelle.visible = false;
    held.glattBis = 80;
    held.adern = { kraft: 0, weg: 0.1, puls: 0 };   // glühende Adern beim Zaubern (kampf/koerperglut.js), abgelesen aus den gespiegelten Bewegungen
    szene.add(held.huelle);
    this.matsSammeln();
    this.kapsel = new Kapsel(welt, V(nr * 3, UNTEN, 0), { radius: 0.3, hoehe: 1.8, gruppen: GRUPPE_GEGNER });
    this.kapsel.collider.setEnabled(false); this.colliderAn = false;
    this.schweif = effekte.schweif('#ffffff');
    const leiste = this.leiste = document.createElement('div');
    leiste.className = 'gleiste mitspieler';
    leiste.innerHTML = '<span></span><b><i class="nach"></i><i class="wert"></i></b>';
    gruppe.leisten.appendChild(leiste);
    const zeile = this.zeile = document.createElement('div');
    zeile.className = 'mitglied'; zeile.hidden = true;
    zeile.innerHTML = '<img alt=""><span class="wer"><b></b><small></small></span><span class="leben"><i class="nach"></i><i class="wert"></i></span>';
    gruppe.anzeige.appendChild(zeile);
    this.z = { gruppe: this, p: V(0, UNTEN, 0), rumpf: V(0, UNTEN + 1, 0), kopf: V(0, UNTEN + 2, 0), kopfAb: 1.48, radius: 0.3, tot: true, mitspieler: true };
    this.handles = new Map([[this.kapsel.collider.handle, { puppe: this.z, teil: 'rumpf' }]]);
    this.id = null; this.senden = null; this.abspieler = null;
    this.liste = []; this.puffer = []; this.fussNeu = V(0, UNTEN, 0);
    this.aktiv = false; this.gesehen = false; this.verborgen = false;
    this.leben = 100; this.max = 100; this.nach = 1; this.leuchten = 0; this.name = '';
  }

  matsSammeln() {
    this.mats = [];
    this.held.innen.traverse(o => { if (o.isSkinnedMesh) for (const m of [].concat(o.material)) if (m.emissive) this.mats.push(m); });
  }
  // Figur und Waffe der Klasse dieses Spielers. Eigene Materialien, sonst leuchten bei einem Treffer alle Figuren derselben Datei auf
  // (Stoff und Haut im Element sind schon eigene, element56.js)
  async klasseZeigen({ klasse, element, stufe }) {
    const { loader } = this.gruppe, eigen = m => m.userData.el ? m : m.clone();
    if (loader && await klasseAnziehen(loader, this.held, klasse, element, stufe)) this.held.innen.traverse(o => { if (o.isSkinnedMesh) o.material = Array.isArray(o.material) ? o.material.map(eigen) : eigen(o.material); });
    verfallZeigen(this.held, this.verfall || 0); this.matsSammeln();
  }

  // Waffen des eigenen Helden als Kopien an dieselben Griffe (nach waffen.laden_)
  waffenVon(vorlage) {
    for (const [name, w] of Object.entries(vorlage.waffen)) {
      if (this.held.waffen[name]) continue;
      const g = w.halter.parent?.name;
      const rahmen = g === 'Griff_R' ? 'R' : g === 'Griff_L' ? 'L' : g;
      if (rahmen) this.held.waffeAn(name, w.obj.clone(true), rahmen);
    }
    if (this.gruppe.loader) waffenAnziehen(this.gruppe.loader, this.held);
  }

  // ---------- Kommen und Gehen ----------
  kommt(id, profil) {
    this.id = id;
    this.profil(profil);
    this.puffer = [];
    this.aktiv = true; this.gesehen = false;
    this.zeile.hidden = false;
  }
  profil(p) {
    this.name = p?.name || 'Mitspieler'; this.verfall = Math.max(0, Math.min(1, +p?.verfall || 0));
    if (p?.klasse) this.klasseZeigen(p);
    this.leiste.querySelector('span').textContent = this.name;
    this.zeile.querySelector('b').textContent = this.name;
    const bild = p?.bild || SILHOUETTE;
    const img = this.zeile.querySelector('img');
    if (img.getAttribute('src') !== bild) img.setAttribute('src', bild);
  }
  geht() {
    this.id = null; this.aktiv = false; this.gesehen = false; this.z.tot = true; this.liste = [];
    this.held.huelle.visible = false;
    this.kapsel.collider.setEnabled(false); this.colliderAn = false; this.kapsel.setzen(V(this.nr * 3, UNTEN, 0));
    this.z.p.set(0, UNTEN, 0); this.fussNeu.set(0, UNTEN, 0);
    this.schweif.an = false;
    this.leiste.classList.remove('an');
    this.zeile.hidden = true;
    this.abspieler?.lage([], [...(this.abspieler.folgen?.keys() || [])]);   // verfolgte Effekte des Gegangenen beenden
  }
  // Verbindung in der Gruppen-Anzeige (vom Netz, etwa zweimal pro Sekunde)
  verbindungZeigen(text, gut) {
    const s = this.zeile.querySelector('small');
    if (s.textContent !== text) s.textContent = text;
    this.zeile.classList.toggle('schwach', !gut);
  }

  // ---------- Vom Netz ----------
  stand(m) {
    if (!this.aktiv) return;
    const s = { t: performance.now(), p: V(...m.p), r: m.r, m };
    // Weiter Sprung (Übertritt Krypta ↔ Arena, Wiederkehr): alte Stände weg, sonst mischt das Bild quer durch die Welt
    const vor = this.puffer.at(-1);
    if (vor && vor.p.distanceToSquared(s.p) > 25 * 25) this.puffer.length = 0;
    this.puffer.push(s);
    if (this.puffer.length > 30) this.puffer.shift();
    this.fussNeu.copy(s.p);
    this.leben = m.l; this.max = m.mx || 100;
    this.z.tot = !!m.tot;
    this.verborgen = !!m.vb;
    this.liste = this.z.tot ? [] : [this.z];
    this.ziel = m.z ? V(...m.z) : null;
    this.klinge = m.sw || null;
    if (m.ev) this.ereignisOffen = m.ev;
    if (!this.gesehen) { this.gesehen = true; this.held.huelle.visible = true; this.held.huelle.position.copy(s.p); this.held.huelle.rotation.y = s.r; this.z.p.copy(s.p); }
  }

  clip(m) {
    if (m.a === 'swf') this.schweif.farbe(m.c);
    else clipAnwenden(this.held, m);
  }

  // ---------- Treffer von mir (über Ziele) ----------
  schaden(z, n, { richtung = V(0, 0, 1), wucht = 0.5, krit = false, art = null } = {}) {
    if (z.tot || !this.aktiv || this.gruppe.friedlich) return null;
    this.leuchten = 1;
    this.senden?.({ a: 'treffer', n: Math.round(n), r: [+richtung.x.toFixed(3), +richtung.y.toFixed(3), +richtung.z.toFixed(3)], w: +(+wucht).toFixed(2), k: krit ? 1 : 0, art }, true);
    return null;     // keine Erfahrung für Treffer am Mitspieler
  }
  stoss() { /* der Stoß steckt in der Wucht des Treffers */ }
  zug(z, v) { if (this.aktiv && !z.tot && !this.gruppe.friedlich) this.senden?.({ a: 'zug', v: [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)] }, true); }

  // ---------- Je Bild, nach dem Physikschritt ----------
  nachher(dt, breite, hoehe) {
    // Ziel nur, wenn sichtbar, lebend und keine Welle läuft (sonst fliegen Geschosse durch)
    const an = this.aktiv && this.gesehen && !this.z.tot && !this.gruppe.friedlich;
    if (an !== this.colliderAn) { this.kapsel.collider.setEnabled(an); this.colliderAn = an; }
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
    // Laufrichtung gegen den Blick aus den letzten beiden Ständen (Kampfgang: Beine laufen beim Zielen seitlich statt zu rutschen)
    const v0 = b[b.length - 2], v1 = b[b.length - 1], lx = v0 ? v1.p.x - v0.p.x : 0, lz = v0 ? v1.p.z - v0.p.z : 0;
    let richtung = Math.hypot(lx, lz) > 0.01 && neu.tp > 0.3 ? Math.atan2(lx, lz) - r : null;
    if (richtung != null) { richtung = Math.atan2(Math.sin(richtung), Math.cos(richtung)); if (Math.abs(richtung) < 0.5) richtung = null; }
    h.bild(dt, { tempo: neu.tp, richtung, amBoden: !!(neu.ab || neu.ru), steigt: !!neu.st, ereignis, fall: neu.fa, rueck: neu.rk, klettert: !!neu.kl, rutscht: !!neu.ru, dash: !!neu.da });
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
    // Name und Leben über dem Kopf, dazu die Zeile in der Gruppen-Anzeige
    const anteil = Math.max(0, Math.min(1, this.leben / this.max));
    this.nach += (anteil - this.nach) * Math.min(1, dt * (this.nach > anteil ? 2.2 : 20));
    const v = this.z.kopf.clone(); v.y += 0.45;
    const abstand = v.distanceTo(this.gruppe.kamera.position);
    v.project(this.gruppe.kamera);
    const sichtbar = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && abstand < 60;
    schalt(this.leiste, 'an', sichtbar);
    schalt(this.leiste, 'tot', this.z.tot);
    const L = this.leisteEl ??= { wert: this.leiste.querySelector('.wert'), nach: this.leiste.querySelector('.nach'),
      zWert: this.zeile.querySelector('.wert'), zNach: this.zeile.querySelector('.nach') };
    const a = `scaleX(${anteil.toFixed(3)})`, n = `scaleX(${this.nach.toFixed(3)})`;
    if (sichtbar) {
      setzStil(this.leiste, 'transform', `translate(${((v.x + 1) / 2 * breite).toFixed(1)}px, ${((1 - v.y) / 2 * hoehe).toFixed(1)}px) translate(-50%, -100%)`);
      setzStil(L.wert, 'transform', a);
      setzStil(L.nach, 'transform', n);
    }
    schalt(this.zeile, 'tot', this.z.tot);
    setzStil(L.zWert, 'transform', a);
    setzStil(L.zNach, 'transform', n);
  }
}

// Die Gruppe: bis zu drei Plätze. Für Ziele sieht sie aus wie eine Gruppe (handles, liste), getroffen wird die einzelne Figur.
export class Mitspieler {
  constructor({ szene, welt, kamera, vorlage, effekte, loader = null, plaetze = 3 }) {
    Object.assign(this, { szene, welt, kamera, vorlage, effekte, loader });
    this.senden = null;
    this.friedlich = false;   // Insel, oder eine Welle läuft: Spieler treffen sich nicht (gegnernetz.js)
    this.leisten = document.createElement('div');
    this.leisten.id = 'mitspielerleisten';
    document.body.appendChild(this.leisten);
    this.anzeige = document.createElement('div');
    this.anzeige.id = 'gruppe'; this.anzeige.hidden = true;
    this.anzeige.setAttribute('aria-label', 'Gruppe');
    document.body.appendChild(this.anzeige);
    // Muss vor waffen.laden_ laufen (wie bei den Gegnern), sonst wandern die Waffen mit in die Klone
    this.plaetze = Array.from({ length: plaetze }, (_, i) => new Figur(this, i));
    this.handles = new Map();
    for (const f of this.plaetze) for (const [h, i] of f.handles) this.handles.set(h, i);
  }
  get liste() { return this.friedlich ? [] : this.plaetze.flatMap(f => f.liste); }
  get alle() { return this.plaetze.map(f => f.z); }
  get aktive() { return this.plaetze.filter(f => f.aktiv); }
  get anzahl() { return this.aktive.length; }
  // Zu zweit: Lage des anderen (für ältere Stellen); zu viert: alle Lagen (Wiederkehr möglichst weit weg)
  get p() { return this.aktive.find(f => f.gesehen && !f.z.tot)?.z.p || null; }
  get punkte() { return this.aktive.filter(f => f.gesehen).map(f => f.z.p); }
  von(id) { return id ? this.plaetze.find(f => f.id === id) || null : null; }

  // Platz vergeben (oder den schon vergebenen nehmen); null, wenn alle drei belegt sind
  zuteilen(id, profil) {
    let f = this.von(id);
    if (f) { f.profil(profil); return f; }
    f = this.plaetze.find(x => !x.aktiv);
    if (!f) return null;
    f.kommt(id, profil);
    this.anzeige.hidden = false;
    return f;
  }
  frei(id) {
    const f = this.von(id);
    if (f) f.geht();
    this.anzeige.hidden = !this.anzahl;
  }

  waffenVon(vorlage) { for (const f of this.plaetze) f.waffenVon(vorlage); }
  nachher(dt, breite, hoehe) {
    for (const f of this.plaetze) f.nachher(dt, breite, hoehe);
    this.anzeige.classList.toggle('friedlich', this.friedlich && !!this.welle);
  }
}
