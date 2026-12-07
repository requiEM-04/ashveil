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

export class Effekte {
  constructor(szene) {
    this.szene = szene;
    this.liste = [];
    this.glanz = leuchtTextur(1, 0.55);
    this.kern = leuchtTextur(1, 0.3);
    this.streifen = streifenTextur();
    this.wackeln = 0;
    this.stopp = 0;
  }

  _neu(obj, dauer, schritt) {
    this.szene.add(obj);
    const e = { obj, t: 0, dauer, schritt };
    this.liste.push(e);
    return e;
  }

  sprite(farbe, groesse, map = this.glanz) {
    const s = new T.Sprite(new T.SpriteMaterial({ map, color: farbe, ...ADD }));
    s.scale.setScalar(groesse);
    return s;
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
    const m = new T.Mesh(new T.RingGeometry(0.8, 1, 48), new T.MeshBasicMaterial({ color: farbe, side: T.DoubleSide, ...ADD }));
    m.rotation.x = -Math.PI / 2; m.position.copy(p).y += 0.06;
    this._neu(m, dauer, (e, u) => { const r = 0.3 + radius * (1 - (1 - u) ** 3); m.scale.setScalar(r); m.material.opacity = (1 - u) ** 1.3; });
  }

  // Hiebbogen: ein leuchtender Halbkreis vor der Figur, entlang der Schlagebene
  hiebBogen(mitte, blick, farbe = '#ffd08a', radius = 1.6, schwer = false) {
    const g = new T.Group();
    const bogen = new T.Mesh(new T.RingGeometry(radius * 0.72, radius, 40, 1, -Math.PI * 0.55, Math.PI * 1.1),
      new T.MeshBasicMaterial({ color: farbe, side: T.DoubleSide, map: this.streifen, ...ADD }));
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
  weg(obj) { this.szene.remove(obj); obj.traverse(o => { o.material?.dispose?.(); }); }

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
        const m = new T.Mesh(new T.PlaneGeometry(l, br), new T.MeshBasicMaterial({ color: f, map: this.glanz, side: T.DoubleSide, ...ADD }));
        m.position.copy(p0).lerp(p1, 0.5);
        m.lookAt(p1); m.rotateY(Math.PI / 2);
        g.add(m);
        const m2 = m.clone(); m2.rotateX(Math.PI / 2); g.add(m2);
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
  bodenKreis(farbe, radius, gefuellt = 0.18) {
    const g = new T.Group();
    const rand = new T.Mesh(new T.RingGeometry(radius - 0.08, radius, 64), new T.MeshBasicMaterial({ color: farbe, side: T.DoubleSide, ...ADD }));
    const flaeche = new T.Mesh(new T.CircleGeometry(radius, 64), new T.MeshBasicMaterial({ color: farbe, opacity: gefuellt, side: T.DoubleSide, ...ADD }));
    rand.rotation.x = flaeche.rotation.x = -Math.PI / 2;
    g.add(flaeche, rand); g.userData.flaeche = flaeche; g.userData.rand = rand;
    this.szene.add(g);
    return g;
  }
  bodenKegel(farbe, laenge, winkel, gefuellt = 0.18) {
    const g = new T.Group();
    const flaeche = new T.Mesh(new T.CircleGeometry(laenge, 40, Math.PI / 2 - winkel / 2, winkel), new T.MeshBasicMaterial({ color: farbe, opacity: gefuellt, side: T.DoubleSide, ...ADD }));
    const rand = new T.Mesh(new T.RingGeometry(laenge - 0.1, laenge, 40, 1, Math.PI / 2 - winkel / 2, winkel), new T.MeshBasicMaterial({ color: farbe, side: T.DoubleSide, ...ADD }));
    flaeche.rotation.x = rand.rotation.x = -Math.PI / 2;
    g.add(flaeche, rand); g.userData.flaeche = flaeche; g.userData.rand = rand;
    this.szene.add(g);
    return g;
  }
  bodenRechteck(farbe, breite, laenge, gefuellt = 0.18) {
    const g = new T.Group();
    const geo = new T.PlaneGeometry(breite, laenge); geo.translate(0, laenge / 2, 0);
    const flaeche = new T.Mesh(geo, new T.MeshBasicMaterial({ color: farbe, opacity: gefuellt, side: T.DoubleSide, ...ADD }));
    const randGeo = new T.EdgesGeometry(geo);
    const rand = new T.LineSegments(randGeo, new T.LineBasicMaterial({ color: farbe, ...ADD }));
    flaeche.rotation.x = rand.rotation.x = -Math.PI / 2;
    g.add(flaeche, rand); g.userData.flaeche = flaeche; g.userData.rand = rand;
    this.szene.add(g);
    return g;
  }
  entfernen(obj) { if (!obj) return; this.szene.remove(obj); obj.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); }

  // Bildschirm: Wackeln und kurzer Treffer-Stopp
  wucht({ wackeln = 0, stopp = 0 } = {}) { this.wackeln = Math.max(this.wackeln, wackeln); this.stopp = Math.max(this.stopp, stopp); }

  bild(dt) {
    for (const e of this.liste) {
      e.t += dt;
      const u = Math.min(1, e.t / e.dauer);
      e.schritt?.(e, u, dt);
      if (u >= 1) { this.szene.remove(e.obj); e.weg = true; }
    }
    if (this.liste.some(e => e.weg)) {
      for (const e of this.liste) if (e.weg) e.obj.traverse(o => { o.geometry?.dispose?.(); if (o.material && !o.isSprite) o.material.dispose?.(); if (o.isSprite) o.material.dispose(); });
      this.liste = this.liste.filter(e => !e.weg);
    }
    this.wackeln = Math.max(0, this.wackeln - dt * 30);
  }
}
