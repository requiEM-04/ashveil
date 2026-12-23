// Gezeichnete, leuchtende Effekte (Funken, Blitz, Ringe, Hiebbogen, Kugeln, Strahlen) und Bodenformen
// für Ankündigungen und Zauber-Vorschau. Alles additiv, ohne Tiefe zu schreiben, damit es leuchtet und nicht verdeckt.
import * as T from 'drei';

function leuchtTextur(innen = 1, weich = 0.5) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  v.addColorStop(0, `rgba(255,255,255,${innen})`);
  v.addColorStop(weich * 0.35, 'rgba(255,255,255,0.75)');
  v.addColorStop(weich, 'rgba(255,255,255,0.22)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function streifenTextur() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 32;
  const g = c.getContext('2d');
  const v = g.createLinearGradient(0, 0, 256, 0);
  v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(0.75, 'rgba(255,255,255,0.8)'); v.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = v; g.fillRect(0, 0, 256, 32);
  const q = g.createLinearGradient(0, 0, 0, 32);
  q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.5, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(0, 0, 256, 32);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

const ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false };
// Gemeinsame Formen (nie freigegeben): Ebene 1 × 1 (Strahl, Splitter, skaliert), Ring (Druckwelle), Bogen (Hieb, Halbmesser 1)
const EBENE = new T.PlaneGeometry(1, 1);
const RING = new T.RingGeometry(0.8, 1, 48);
const BOGEN = new T.RingGeometry(0.72, 1, 40, 1, -Math.PI * 0.55, Math.PI * 1.1);
for (const g of [EBENE, RING, BOGEN]) g.userData.fest = true;
const POOL_MAX = 600;   // je Art höchstens so viele ruhende Objekte
// Auf hellem Grund (graues Testgelände) verschwindet additives Licht: dort normal mischen und Farben satter machen
const DECKEND = { transparent: true, depthWrite: false, blending: T.NormalBlending, toneMapped: false };

export class Effekte {
  constructor(szene, { hell = false } = {}) {
    this.szene = szene;
    this.hell = hell;
    this.art = hell ? DECKEND : ADD;
    this.liste = [];
    this.bleibend = [];      // Materialien, die lange leben (Schweif): wechseln mit Tag und Nacht mit
    this.schweife = [];      // Netze der Schweife (zum Vorwärmen sichtbar, sonst nur beim Schwingen)
    this.glanz = leuchtTextur(1, 0.55);
    this.kern = leuchtTextur(1, 0.3);
    this.streifen = streifenTextur();
    this.wackeln = 0;
    this.stopp = 0;
    // Pools (Review Punkt 2): Funke, Blitz, Ring, Strahl, Rauch und Splitter samt eigenem Material werden nach dem Effekt
    // zurückgelegt und wiederverwendet. Kein neues Material und kein Freigeben je Schuss oder Hieb (sonst baut WebGPU
    // Pipelines neu und der Speicher sägt).
    this.pools = new Map();
  }

  _hole(art, bauen) {
    const p = this.pools.get(art), o = (p && p.pop()) || bauen();
    o.userData.pool = art; o.visible = true;
    return o;
  }
  // Objekt (oder die gepoolten Kinder einer Gruppe) zurücklegen; was nicht aus einem Pool kommt, wird freigegeben
  _weg(obj) {
    obj.removeFromParent();
    const legen = o => {
      const art = o.userData.pool; if (!art) return false;
      o.removeFromParent(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.material.opacity = 1;
      let p = this.pools.get(art); if (!p) this.pools.set(art, p = []);
      if (p.length < POOL_MAX) p.push(o); else o.material.dispose();
      return true;
    };
    if (legen(obj)) return;
    for (const c of [...obj.children]) if (!legen(c)) c.traverse(o => { if (o.geometry && !o.geometry.userData.fest) o.geometry.dispose(); o.material?.dispose?.(); });
    if (!obj.children.length && obj.geometry && !obj.userData.pool) { if (!obj.geometry.userData.fest) obj.geometry.dispose(); obj.material?.dispose?.(); }
  }
  // Ruhende Objekte je Art (für den Messlauf und Prüfungen)
  poolStand() { let n = 0; for (const p of this.pools.values()) n += p.length; return { arten: this.pools.size, ruhend: n, laufend: this.liste.length }; }

  // Tag (heller Grund): deckend mischen. Nacht: additiv leuchten. Neue Effekte nehmen die Art beim Entstehen.
  hellSetzen(hell) {
    if (hell === this.hell) return;
    this.hell = hell; this.art = hell ? DECKEND : ADD;
    for (const b of this.bleibend) { b.mat.blending = this.art.blending; b.mat.color.set(this.f(b.farbe)); b.mat.needsUpdate = true; }
  }

  // Farbe für den Untergrund: auf hellem Grund satter und etwas dunkler, Weiß bleibt Weiß
  f(farbe) {
    if (!this.hell) return farbe;
    const c = new T.Color(farbe), hsl = {};
    c.getHSL(hsl);
    if (hsl.s < 0.05) return c;
    return c.setHSL(hsl.h, Math.min(1, hsl.s * 1.1 + 0.25), Math.min(hsl.l, 0.6));
  }

  // Shader vorab bauen und behalten: je Effekt-Art ein Exemplar, das nie freigegeben wird. Sonst wirft das Freigeben
  // des letzten Exemplars Shader und Pipeline weg, und der nächste Schuss oder Hieb baut sie neu (Ruckler bis 2 Bilder/s).
  vorwaermen(p) {
    const n0 = this.liste.length, V = p.clone();
    this.blitz(V, '#ffd08a', 1, 0.1); this.funken(V, '#ffc06a', 4, 2, 0.2);
    this.rauch(V, { n: 2, farbe: '#b3ada3', groesse: 0.4, dauer: 0.5, richtung: new T.Vector3(0, 0, 1) }); this.rauch(V, { n: 2 });
    this.strahl(V, V.clone().add(new T.Vector3(0, 0, 2)), '#ffe2b0', 0.04, 0.07, false); this.strahl(V, V.clone().add(new T.Vector3(0, 0, 2)));
    this.splitter(V, { n: 3 }); this.splitter(V, { n: 3, richtung: new T.Vector3(0, 1, 0) }); this.ring(V, '#e8cf94', 1, 0.3);
    this.halter = this.liste.splice(n0).map(e => e.obj);
    for (const sw of this.schweife) if (!sw.m.visible) { sw.warm = true; sw.m.visible = true; }   // Shader beim Laden bauen
    for (const o of this.halter) o.traverse(x => { x.frustumCulled = false; });
  }
  vorwaermenEnde() {
    for (const o of this.halter || []) o.visible = false;
    for (const sw of this.schweife) if (sw.warm) { sw.warm = false; sw.m.visible = false; }
  }

  _neu(obj, dauer, schritt) {
    this.szene.add(obj);
    const e = { obj, t: 0, dauer, schritt };
    this.liste.push(e);
    return e;
  }

  sprite(farbe, groesse, map = this.glanz) {
    const art = 'sp' + (map === this.kern ? 'k' : map === this.glanz ? 'g' : map.uuid) + (this.hell ? 'h' : 'a'), a = this.art;
    const s = this._hole(art, () => new T.Sprite(new T.SpriteMaterial({ map, ...a })));
    s.material.color.set(this.f(farbe)); s.material.opacity = 1;
    s.scale.setScalar(groesse);
    return s;
  }
  // Fläche aus gemeinsamer Form mit eigenem (gepooltem) Material
  _flaeche(art, geo, mat) {
    const voll = art + (this.hell ? 'h' : 'a');
    const m = this._hole(voll, () => new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, forceSinglePass: true, ...mat })));
    m.material.opacity = 1;
    return m;
  }

  // Lichtblitz an einem Punkt
  blitz(p, farbe = '#ffd9a0', groesse = 2.4, dauer = 0.22) {
    const s = this.sprite(farbe, groesse, this.kern); s.position.copy(p);
    this._neu(s, dauer, (e, u) => { s.material.opacity = (1 - u) ** 1.6; s.scale.setScalar(groesse * (0.7 + u * 0.6)); });
  }

  // Funken fliegen auseinander und fallen
  funken(p, farbe = '#ffb15a', n = 14, tempo = 6, dauer = 0.5) {
    for (let i = 0; i < n; i++) {
      const s = this.sprite(farbe, 0.16 + Math.random() * 0.12, this.kern);
      s.position.copy(p);
      const v = new T.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(tempo * (0.4 + Math.random() * 0.8));
      this._neu(s, dauer * (0.6 + Math.random() * 0.6), (e, u, dt) => {
        v.y -= 14 * dt; s.position.addScaledVector(v, dt);
        s.material.opacity = 1 - u; s.scale.setScalar((0.2 + 0.1 * (1 - u)) * (1 - u * 0.5));
      });
    }
  }

  // Ring am Boden, der sich ausbreitet (Druckwelle)
  ring(p, farbe = '#ff8a3c', radius = 3, dauer = 0.45) {
    const m = this._flaeche('ring', RING, this.art); m.material.color.set(this.f(farbe));
    m.rotation.x = -Math.PI / 2; m.position.copy(p).y += 0.06;
    this._neu(m, dauer, (e, u) => { const r = 0.3 + radius * (1 - (1 - u) ** 3); m.scale.setScalar(r); m.material.opacity = (1 - u) ** 1.3; });
  }

  // Hiebbogen: ein leuchtender Halbkreis vor der Figur, entlang der Schlagebene
  hiebBogen(mitte, blick, farbe = '#ffd08a', radius = 1.6, schwer = false) {
    const g = new T.Group();
    const bogen = this._flaeche('bogen', BOGEN, { map: this.streifen, ...this.art }); bogen.material.color.set(this.f(farbe));
    bogen.scale.setScalar(radius);
    bogen.rotation.set(-Math.PI / 2 + (schwer ? 1.1 : 0.35), 0, 0);
    g.add(bogen);
    g.position.copy(mitte); g.rotation.y = blick;
    this._neu(g, schwer ? 0.32 : 0.22, (e, u) => { bogen.material.opacity = (1 - u) ** 1.5; bogen.rotation.z = -u * 0.9; g.scale.setScalar(1 + u * 0.15); });
  }

  // Leuchtende Kugel (Geschoss); gibt das Objekt zurück, Bewegung macht der Aufrufer
  kugel(farbe = '#ff7a2a', groesse = 0.7) {
    const g = new T.Group();
    const a = this.sprite(farbe, groesse * 1.8); const b = this.sprite('#fff1d6', groesse * 0.6, this.kern);
    g.add(a, b);
    this.szene.add(g);
    return g;
  }
  weg(obj) { this._weg(obj); }

  // Spur hinter einer Kugel
  spur(p, farbe, groesse = 0.5) {
    const s = this.sprite(farbe, groesse); s.position.copy(p);
    this._neu(s, 0.25, (e, u) => { s.material.opacity = (1 - u) * 0.6; s.scale.setScalar(groesse * (1 - u * 0.6)); });
  }

  // Strahl von a nach b (Blitz, Linie)
  strahl(a, b, farbe = '#8fe6ff', breite = 0.5, dauer = 0.28, zacken = true) {
    const g = new T.Group();
    const teile = zacken ? 9 : 1;
    const pkt = [a.clone()];
    for (let i = 1; i < teile; i++) {
      const p = a.clone().lerp(b, i / teile);
      if (zacken) p.add(new T.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6));
      pkt.push(p);
    }
    pkt.push(b.clone());
    for (let i = 0; i < pkt.length - 1; i++) {
      const p0 = pkt[i], p1 = pkt[i + 1], l = p0.distanceTo(p1);
      for (const [br, f] of [[breite, farbe], [breite * 0.35, '#ffffff']]) {
        // zwei gekreuzte Flächen, jede mit eigenem Pool-Material (beide blenden gleich aus)
        for (let k = 0; k < 2; k++) {
          const m = this._flaeche('strahl', EBENE, { map: this.glanz, ...this.art }); m.material.color.set(this.f(f));
          m.scale.set(l, br, 1);
          m.position.copy(p0).lerp(p1, 0.5);
          m.lookAt(p1); m.rotateY(Math.PI / 2); if (k) m.rotateX(Math.PI / 2);
          g.add(m);
        }
      }
    }
    this._neu(g, dauer, (e, u) => g.children.forEach(m => { m.material.opacity = (1 - u) ** 1.2; }));
  }

  // Flammenzunge (Kegel): viele Glutpunkte fliegen in den Kegel
  kegel(p, richtung, laenge = 7, winkel = 0.9, farbe = '#ff7a2a') {
    for (let i = 0; i < 46; i++) {
      const w = (Math.random() - 0.5) * winkel;
      const d = richtung.clone().applyAxisAngle(new T.Vector3(0, 1, 0), w);
      d.y += (Math.random() - 0.4) * 0.25;
      const s = this.sprite(i % 3 ? farbe : '#ffd08a', 0.6 + Math.random() * 0.6);
      s.position.copy(p);
      const v = d.multiplyScalar(laenge * (0.9 + Math.random() * 0.5) / 0.45);
      this._neu(s, 0.35 + Math.random() * 0.15, (e, u, dt) => {
        s.position.addScaledVector(v, dt * (1 - u * 0.7));
        s.material.opacity = (1 - u) ** 1.4; s.scale.setScalar((0.5 + u * 1.6));
      });
    }
  }

  // Feuer an einer Stelle (für Wand, Aura, Brand): kurz flackernde Flammenpunkte
  flamme(p, farbe = '#ff7a2a', hoehe = 1.6) {
    const s = this.sprite(Math.random() < 0.3 ? '#ffd08a' : farbe, 0.5 + Math.random() * 0.5);
    s.position.copy(p);
    const v = 0.8 + Math.random() * 1.4;
    this._neu(s, hoehe / v * 0.7, (e, u, dt) => { s.position.y += v * dt; s.material.opacity = Math.sin(u * Math.PI) * 0.9; s.scale.setScalar(0.4 + (1 - u) * 0.6); });
  }

  // Bodenformen: Kreis, Kegel, Rechteck (für Ankündigungen und Zauber-Vorschau). Bleiben, bis man sie entfernt.
  bodenKreis(farbe, radius, gefuellt = 0.18, breite = 0.08) {
    const g = new T.Group();
    const rand = new T.Mesh(new T.RingGeometry(radius - breite, radius, Math.max(64, Math.round(radius * 6))), new T.MeshBasicMaterial({ color: farbe, side: T.DoubleSide, forceSinglePass: true, ...this.art }));
    const flaeche = new T.Mesh(new T.CircleGeometry(radius, 64), new T.MeshBasicMaterial({ color: farbe, opacity: gefuellt, side: T.DoubleSide, forceSinglePass: true, ...this.art }));
    rand.rotation.x = flaeche.rotation.x = -Math.PI / 2;
    g.add(flaeche, rand); g.userData.flaeche = flaeche; g.userData.rand = rand;
    this.szene.add(g);
    return g;
  }
  bodenKegel(farbe, laenge, winkel, gefuellt = 0.18) {
    const g = new T.Group();
    const flaeche = new T.Mesh(new T.CircleGeometry(laenge, 40, Math.PI / 2 - winkel / 2, winkel), new T.MeshBasicMaterial({ color: farbe, opacity: gefuellt, side: T.DoubleSide, forceSinglePass: true, ...this.art }));
    const rand = new T.Mesh(new T.RingGeometry(laenge - 0.1, laenge, 40, 1, Math.PI / 2 - winkel / 2, winkel), new T.MeshBasicMaterial({ color: farbe, side: T.DoubleSide, forceSinglePass: true, ...this.art }));
    flaeche.rotation.x = rand.rotation.x = -Math.PI / 2;
    g.add(flaeche, rand); g.userData.flaeche = flaeche; g.userData.rand = rand;
    this.szene.add(g);
    return g;
  }
  bodenRechteck(farbe, breite, laenge, gefuellt = 0.18) {
    const g = new T.Group();
    const geo = new T.PlaneGeometry(breite, laenge); geo.translate(0, laenge / 2, 0);
    const flaeche = new T.Mesh(geo, new T.MeshBasicMaterial({ color: farbe, opacity: gefuellt, side: T.DoubleSide, forceSinglePass: true, ...this.art }));
    const randGeo = new T.EdgesGeometry(geo);
    const rand = new T.LineSegments(randGeo, new T.LineBasicMaterial({ color: farbe, ...this.art }));
    flaeche.rotation.x = rand.rotation.x = -Math.PI / 2;
    g.add(flaeche, rand); g.userData.flaeche = flaeche; g.userData.rand = rand;
    this.szene.add(g);
    return g;
  }
  entfernen(obj) { if (!obj) return; this._weg(obj); }

  // Rauch (nicht leuchtend): graue Wolken steigen auf und vergehen (Pulver, Explosion)
  rauch(p, { n = 6, farbe = '#8d8a84', groesse = 0.7, dauer = 1.4, richtung = null, tempo = 0.6 } = {}) {
    for (let i = 0; i < n; i++) {
      const s = this._hole('rauch', () => new T.Sprite(new T.SpriteMaterial({ map: this.glanz, transparent: true, depthWrite: false })));
      s.material.color.set(farbe); s.material.opacity = 0.5;
      s.position.copy(p).add(new T.Vector3((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2));
      const v = new T.Vector3((Math.random() - 0.5) * tempo, 0.25 + Math.random() * 0.35, (Math.random() - 0.5) * tempo);
      if (richtung) v.addScaledVector(richtung, tempo * (1.5 + Math.random()));
      const g0 = groesse * (0.6 + Math.random() * 0.5);
      this._neu(s, dauer * (0.7 + Math.random() * 0.6), (e, u, dt) => {
        v.multiplyScalar(1 - dt * 1.6); v.y += dt * 0.3;
        s.position.addScaledVector(v, dt);
        s.material.opacity = 0.45 * (1 - u) ** 1.3;
        s.scale.setScalar(g0 * (1 + u * 2.2));
      });
    }
  }

  // Splitter (nicht leuchtend): Stroh, Sägemehl, Steinstaub fliegen weg und fallen
  splitter(p, { n = 14, farbe = '#c9b27a', tempo = 4, richtung = null, dauer = 0.8, groesse = 0.07 } = {}) {
    for (let i = 0; i < n; i++) {
      const m = this._hole('splitter', () => new T.Mesh(EBENE, new T.MeshBasicMaterial({ side: T.DoubleSide, forceSinglePass: true, transparent: true })));
      m.material.color.set(farbe); m.material.opacity = 1;
      m.scale.set(groesse * (0.6 + Math.random()), groesse * 0.35, 1);
      m.position.copy(p);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const v = new T.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar(tempo * (0.4 + Math.random() * 0.8));
      if (richtung) v.addScaledVector(richtung, tempo * 0.6);
      const dreh = new T.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 12);
      this._neu(m, dauer * (0.7 + Math.random() * 0.6), (e, u, dt) => {
        v.y -= 9 * dt; m.position.addScaledVector(v, dt);
        if (m.position.y < 0.02) { m.position.y = 0.02; v.set(0, 0, 0); }
        m.rotation.x += dreh.x * dt; m.rotation.y += dreh.y * dt;
        m.material.opacity = u < 0.7 ? 1 : (1 - u) / 0.3;
      });
    }
  }

  // Schweif hinter einer Klinge: ein schmales Band aus den letzten Lagen von Wurzel und Spitze, die Spitze hell, hinten verblassend
  schweif(farbe = '#ffe2a8', laenge = 14) {
    const n = laenge;
    const pos = new Float32Array(n * 2 * 3);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const idx = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    // Farbe je Ecke über Vertex-Farben mit Alpha (ohne eigenen Shader); die Grundfarbe kommt über material.color
    const col = new Float32Array(n * 2 * 4);
    geo.setAttribute('color', new T.BufferAttribute(col, 4));
    const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, forceSinglePass: true, color: this.f(farbe), ...this.art });
    const effekte = this, merk = { mat, farbe };
    this.bleibend.push(merk);
    const m = new T.Mesh(geo, mat);
    m.frustumCulled = false;
    m.visible = false;   // von Anfang an aus: Schweife ruhender Gegner aus dem Vorrat bekommen nie ein bild() (11 leere Aufrufe je Bild)
    this.szene.add(m);
    const punkte = [];
    let leer = true;   // nichts zu zeigen: Netz aus, keine Puffer hochladen (Leistung: jede Figur hat einen Schweif)
    const sw = {
      m, an: false, warm: false,
      farbe(c) { merk.farbe = c; mat.color.set(effekte.f(c)); },
      // Neue Lage: Wurzel und Spitze der Klinge in Weltkoordinaten
      lage(w, s) { if (!this.an) return; punkte.unshift([w.clone(), s.clone(), 1]); if (punkte.length > n) punkte.pop(); },
      bild(dt) {
        // kurz und angeheftet: läuft der Schweif aus, verlischt er schnell statt als Band hinter der Klinge stehen zu bleiben
        for (const p of punkte) p[2] -= dt / (this.an ? 0.09 : 0.04);
        while (punkte.length && punkte[punkte.length - 1][2] <= 0) punkte.pop();
        if (punkte.length < 2) { if (!leer) { leer = true; m.visible = false; } return; }
        if (leer) { leer = false; m.visible = true; }
        for (let i = 0; i < n; i++) {
          const p = punkte[Math.min(i, punkte.length - 1)];
          const ok = i < punkte.length && punkte.length > 1;
          const a = ok ? Math.max(0, p[2]) * (1 - i / n) : 0;
          // Band nur im äußeren Teil der Klinge: von 45 % bis zur Spitze, nach hinten schmaler
          const w = p ? p[0] : null, sp = p ? p[1] : null;
          for (let k = 0; k < 2; k++) {
            const j = (i * 2 + k) * 3, jc = (i * 2 + k) * 4;
            if (!ok) { pos[j] = pos[j + 1] = pos[j + 2] = 0; col[jc + 3] = 0; continue; }
            const f = k === 0 ? 0.45 + 0.4 * (i / n) : 1;
            pos[j] = w.x + (sp.x - w.x) * f; pos[j + 1] = w.y + (sp.y - w.y) * f; pos[j + 2] = w.z + (sp.z - w.z) * f;
            const h = a * (k === 1 ? 1 : 0.15);
            col[jc] = col[jc + 1] = col[jc + 2] = 1; col[jc + 3] = h;
          }
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
        geo.computeBoundingSphere();
      },
    };
    this.schweife.push(sw);
    return sw;
  }

  // Leuchtende Kugel, die man selbst bewegt und groß/klein macht (Ladung in der Hand)
  glut(farbe = '#ff7a2a') {
    const g = new T.Group();
    const a = this.sprite(farbe, 1), b = this.sprite('#fff1d6', 0.35, this.kern);
    g.add(a, b);
    g.userData.groesse = s => { a.scale.setScalar(s * 1.9); b.scale.setScalar(s * 0.7); a.material.opacity = Math.min(1, s * 3); };
    this.szene.add(g);
    return g;
  }

  // Bildschirm: Wackeln und kurzer Treffer-Stopp
  wucht({ wackeln = 0, stopp = 0 } = {}) { this.wackeln = Math.max(this.wackeln, wackeln); this.stopp = Math.max(this.stopp, stopp); }

  bild(dt) {
    for (const e of this.liste) {
      e.t += dt;
      const u = Math.min(1, e.t / e.dauer);
      e.schritt?.(e, u, dt);
      if (u >= 1) e.weg = true;
    }
    if (this.liste.some(e => e.weg)) {
      for (const e of this.liste) if (e.weg) this._weg(e.obj);
      this.liste = this.liste.filter(e => !e.weg);
    }
    this.wackeln = Math.max(0, this.wackeln - dt * 30);
  }
}
