// Effekte der Welt und der Gegner: Mündungsfeuer, Pulverrauch, Splitter, Druckwellen, Vorwarnungen, Explosionen, Bannfäden.
// Gleicher Stoff wie die Zauber des Helden: zauberbild.js hängt sich als `bilder` an und leiht seine Teilchen (Funken, Rauch, Gestein,
// Lichter); dazu kommen Zeichen am Boden (zeichen.js), Lichtpunkte, rote Bannfäden und zwei Explosionen aus dem Bilderbuch.
// Früher flache Sprites mit Farbverlauf und Plättchen ohne Licht (daher das weiße Dreieck, das bei Treffern durchs Bild flog).
import * as T from 'drei';
import { Zeichen } from './zeichen.js?v=n0.118';
import { Blitze, Feuerballen, Lichtpunkte, zuf, zw } from './teilchen.js?v=n0.118';
import { feuerKoerper, paletteU, paletteSetzen } from './feuer.js?v=n0.118';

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
const ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false };
// Gemeinsame Form (nie freigegeben): Ebene 1 × 1 (gerader Strahl, skaliert)
const EBENE = new T.PlaneGeometry(1, 1); EBENE.userData.fest = true;
const POOL_MAX = 600;   // je Art höchstens so viele ruhende Objekte
// Auf hellem Grund (graues Testgelände) verschwindet additives Licht: dort normal mischen und Farben satter machen
const DECKEND = { transparent: true, depthWrite: false, blending: T.NormalBlending, toneMapped: false };
// Feuer der Gegner: Pulver brennt gelb und rußig, der Zirkel karmesin mit fast schwarzem Leib
paletteSetzen('pulver', ['#0c0301', '#4a1003', '#d8420a', '#ff962e', '#ffdc96']);
paletteSetzen('zirkel', ['#000000', '#160203', '#7c0b10', '#e23a1c', '#ffa468']);
const _c = new T.Color(), linear = (farbe, k = 1) => { _c.set(farbe); return [_c.r * k, _c.g * k, _c.b * k]; };
// Farbe als Licht: auf gleiche Helligkeit gebracht, damit dunkles Karmesin genauso glüht wie Gelb
const glut = (farbe, k) => { _c.set(farbe); const m = Math.max(_c.r, _c.g, _c.b, 0.05); return [_c.r / m * k, _c.g / m * k, _c.b / m * k]; };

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
    this.bilder = null;      // Zauberbild (hängt sich im Konstruktor an): Kamera, Funken, Ballen, Gestein, Lichter
    this.zeichen = new Zeichen(szene);
    this.punkte = new Lichtpunkte(szene, 48);
    this.faden = new Blitze(szene, 6);
    this.faden.U.huelle.value.set('#070203'); this.faden.U.kern.value.setRGB(5.2, 1.5, 0.9); this.faden.U.mitte.value.setRGB(2.6, 0.18, 0.14);
    const russ = T.TSL.uniform(new T.Color('#1c1815'));
    this.brand = { pulver: new Feuerballen(szene, 40, paletteU('pulver'), russ), zirkel: new Feuerballen(szene, 110, paletteU('zirkel'), russ) };
    this.koerper = [];
    for (const palette of ['pulver', 'zirkel']) for (let i = 0; i < 2; i++) {
      const k = feuerKoerper('explosion', { palette, rauchFarbe: palette === 'pulver' ? '#2e2a26' : '#191012' }); k.palette = palette; k.frei = true; k.seit = 0;
      k.gruppe.position.set(0, -500, 0); k.gruppe.visible = false; szene.add(k.gruppe); this.koerper.push(k);
    }
    this.uhr = 0;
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
    this.strahl(V, V.clone().add(new T.Vector3(0, 0, 2)), '#ffe2b0', 0.04, 0.07, false);
    this._neu(this.sprite('#ffd38a', 0.1, this.kern), 1);
    this.halter = this.liste.splice(n0).map(e => e.obj);
    for (const sw of this.schweife) if (!sw.m.visible) { sw.warm = true; sw.m.visible = true; }   // Shader beim Laden bauen
    for (const o of this.halter) o.traverse(x => { x.frustumCulled = false; });
    // Pools mit einem Teilchen weit unter der Welt; die Netze bleiben sichtbar, bis vorwaermenEnde sie leert
    this.zeichen.vorwaermen(); this.punkte.setzen({ p: V.clone(), dauer: 0.05 });
    for (const B of Object.values(this.brand)) B.setzen({ p: V.clone(), leben: 0.05 });
    this.faden.setzen(V.clone(), V.clone().add(new T.Vector3(0, 1, 0)), { leben: 0.05, breite: 0.3 });
    const kam = this.bilder?.kam;
    if (kam) { this.punkte.schritt(0.001, kam); this.faden.schritt(0.001, kam); for (const B of Object.values(this.brand)) B.schritt(0.001, kam); }
    for (const k of this.koerper) { k.gruppe.position.copy(V); k.gruppe.visible = true; }
  }
  vorwaermenEnde() {
    for (const o of this.halter || []) o.visible = false;
    for (const sw of this.schweife) if (sw.warm) { sw.warm = false; sw.m.visible = false; }
    for (const k of this.koerper) if (k.frei) { k.gruppe.visible = false; k.gruppe.position.set(0, -500, 0); }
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

  // Lichtblitz an einem Punkt: heißer Kern mit Hof, ab gut 1 m Größe auch Licht auf Boden und Figuren
  blitz(p, farbe = '#ffd9a0', groesse = 2.4, dauer = 0.22) {
    this.punkte.setzen({ p: p.clone(), farbe: glut(farbe, 3.2), groesse, dauer: dauer * 1.25, hof: 0.3 });
    if (groesse >= 1.2) this._licht(p, farbe, Math.min(9, groesse * 2.4), Math.min(12, 2 + groesse * 2.2), dauer * 1.6);
  }
  // Boden dicht unter p (Strahl ab knapp darüber, damit er nicht auf dem Körper darüber landet); nichts da: weit unten
  _boden(p) { const h = this.bilder.bodenHoehe?.(p.x, p.z, p.y - 3); return h == null || !isFinite(h) ? p.y - 8 : h; }
  // Eigener Aufruf am Netz-Spiegel vorbei (spiegel.js umwickelt die öffentlichen Methoden; sonst käme alles doppelt beim Mitspieler an)
  _eigen(name, ...a) { return Effekte.prototype[name].apply(this, a); }
  // Licht auf der Umgebung: weich an, stetig aus (kein Flackern)
  _licht(p, farbe, spitze, weite, dauer) {
    const B = this.bilder; if (!B) return;
    const c = glut(farbe, 1), L = B.licht(_c.setRGB(...c).clone(), weite), s = spitze * B.nachtF() * 0.55;
    B.lauf(e => { const u = e.t / dauer; if (u >= 1) { L.aus(); return false; } L.setzen(p, s * Math.min(1, e.t / 0.05) * (1 - u) ** 2); }, true);
  }

  // Funken fliegen auseinander, ziehen eine Spur, kühlen ab und prallen am Boden ab
  funken(p, farbe = '#ffb15a', n = 14, tempo = 6, dauer = 0.5) {
    const B = this.bilder; if (!B) return;
    const boden = this._boden(p), f = glut(farbe, 5);
    for (let i = 0; i < n; i++) {
      const v = new T.Vector3(zw(-1, 1), zw(-0.15, 1), zw(-1, 1)).normalize();
      B.funken.setzen({ p: p.clone().addScaledVector(v, zw(0.02, 0.14)), v: v.multiplyScalar(tempo * zw(0.35, 1.25)), leben: dauer * zw(0.6, 1.6), farbe: f, breite: zw(0.008, 0.017), schwer: 0.85, luft: 1.4, wirr: 3, boden });
    }
  }

  // Druckwelle über den Boden. In der Luft (Wasserspiegel, Schild) trägt sie nichts, dort zieht Dunst nach außen
  ring(p, farbe = '#ff8a3c', radius = 3, dauer = 0.45) {
    const R = radius + 0.3;
    this.zeichen.setzen({ art: 'welle', p, farbe, r: 0.3, dauer: dauer * 1.3, fn: (h, u) => { h.r = 0.3 + (R - 0.3) * (1 - (1 - u) ** 2.6); h.kraft = (1 - u) ** 1.2; } });
  }

  // Explosion aus dem Bilderbuch mit Licht, Funken, Druckwelle und aufgeworfenem Boden. stoff: 'pulver' (Fass, Kanone) oder 'zirkel'
  feuer(p, r = 1.5, { stoff = 'pulver', dauer = 1.6, erde = true, welle = r * 2 } = {}) {
    const B = this.bilder; if (!B) return;
    const by = this._boden(p), am = p.y - by < r * 0.9 + 0.3, farbe = stoff === 'pulver' ? '#ff9a3c' : '#ff3a24';
    const L = this.koerper.filter(k => k.palette === stoff), k = L.find(x => x.frei) || L.reduce((a, b) => (a.seit < b.seit ? a : b)), griff = k.griff = {};
    k.frei = false; k.seit = this.uhr; k.gruppe.visible = true; k.U.saat.value = zuf() * 7; k.U.kraft.value = stoff === 'pulver' ? 0.8 : 0.7; k.U.rauch.value = 1.3; k.form({ radius: r });
    k.gruppe.position.set(p.x, am ? by - 0.04 * r : p.y - r * 0.5, p.z);
    B.lauf(e => {
      if (k.griff !== griff) return false;
      const a = Math.min(1, e.t / dauer); k.U.alter.value = 0.04 + 0.96 * a ** 0.82; k.U.deck.value = 1 - Math.max(0, (a - 0.8) / 0.2);
      if (a >= 1) { k.frei = true; k.gruppe.visible = false; k.gruppe.position.set(0, -500, 0); return false; }
    }, true);
    this._licht(p.clone().setY(Math.max(p.y, by + 0.6)), farbe, 5 + r * 3, 4 + r * 3.4, 0.7);
    for (let i = 0, n = Math.round(4 + r * 3); i < n; i++) {
      const v = new T.Vector3(zw(-1, 1), zw(0.2, 1.1), zw(-1, 1)).normalize();
      this.brand[stoff].setzen({ p: p.clone().addScaledVector(v, r * 0.3), v: v.multiplyScalar(r * zw(2.2, 5)), groesse: [0.1 * r, zw(0.22, 0.4) * r], leben: zw(0.35, 0.7), kraft: 1, luft: 2.2, auftrieb: 1.6, boden: by });
    }
    this._eigen('funken', p, farbe, Math.round(14 + 12 * r), 4 + 3 * r, 0.7);
    if (welle && p.y - by < r * 2) this._eigen('ring', p.clone().setY(by + 0.04), farbe, welle, 0.5);
    if (am && erde) {
      B._stoss?.(p.clone().setY(by), r * 1.15, { staub: 0.3 });
      this._eigen('splitter', p.clone().setY(by + 0.15), { n: Math.round(6 + 5 * r), tempo: 3 + 1.6 * r, groesse: 0.07 + 0.02 * r });
    }
  }

  // Feuerspur: eine Flammenwand rennt in dauer s von a nach b über den Boden (Peitsche des Gefäßes)
  feuerspur(a, b, { stoff = 'zirkel', dauer = 0.2, hoehe = 1 } = {}) {
    const B = this.bilder; if (!B) return;
    const d = b.clone().sub(a), weit = d.length(), farbe = stoff === 'pulver' ? '#ff9a3c' : '#ff3a24'; d.divideScalar(weit || 1);
    let bis = 0, stoss = 1;
    B.lauf(e => {
      const ziel = Math.min(weit, weit * e.t / dauer);
      for (; bis < ziel; bis += 0.36) {
        const p = a.clone().addScaledVector(d, bis); p.y = this._boden(p.setY(p.y + 0.4)) + 0.06;
        for (let i = 0; i < 3; i++) this.brand[stoff].setzen({ p: p.clone().add(new T.Vector3(zw(-0.3, 0.3), zw(0, 0.2), zw(-0.25, 0.25))), v: new T.Vector3(zw(-0.5, 0.5), zw(1.4, 3.6) * hoehe, zw(-0.5, 0.5)).addScaledVector(d, zw(0.5, 2.4)), groesse: [0.2, zw(0.5, 0.95) * hoehe], leben: zw(0.5, 0.95), kraft: 0.8, von: 0.03, luft: 2.2, auftrieb: 1.2, boden: p.y });
        if (bis >= stoss) { stoss += 1.5; B._stoss?.(p, zw(0.6, 0.9) * hoehe, { staub: 0.35 }); this._eigen('funken', p, farbe, 6, 4, 0.5); this._eigen('splitter', p, { n: 3, tempo: 3, groesse: 0.06 }); }
      }
      return bis >= weit ? false : undefined;
    }, true);
    this._licht(a.clone().lerp(b, 0.5).add(new T.Vector3(0, 0.8, 0)), farbe, 7, weit * 0.75, 0.6);
  }

  // Mündungsfeuer: kurze Stichflamme in Schussrichtung, zwei seitliche Zungen, Licht auf Hand und Boden
  muendung(m, r, kraft = 1) {
    const quer = new T.Vector3(-r.z, 0, r.x).normalize(), g = 0.16 * kraft;
    for (let i = 0; i < 6; i++) this.brand.pulver.setzen({ p: m.clone().addScaledVector(r, 0.06 + i * 0.07 * kraft), v: r.clone().multiplyScalar((5 + i * 1.6) * kraft), groesse: [g * 0.5, g * (1.35 - i * 0.12)], leben: zw(0.09, 0.15), kraft: 1.5, von: 0.02, luft: 9, auftrieb: 0.4 });
    for (const s of [-1, 1]) this.brand.pulver.setzen({ p: m.clone().addScaledVector(quer, s * 0.03), v: quer.clone().multiplyScalar(s * 3 * kraft).addScaledVector(r, 1.4), groesse: [g * 0.3, g * 0.75], leben: 0.1, kraft: 1.3, von: 0.02, luft: 9 });
    this._eigen('blitz', m.clone().addScaledVector(r, 0.16 * kraft), '#ffc27a', 1.25 * kraft, 0.07);
    this._eigen('funken', m.clone().addScaledVector(r, 0.12), '#ffb060', Math.round(9 * kraft), 5, 0.22);
    this._eigen('rauch', m.clone().addScaledVector(r, 0.3), { n: Math.round(7 * kraft), farbe: '#a8a298', groesse: 0.34 * kraft, dauer: 1.7, richtung: r, tempo: 0.9 });
  }
  // Leuchtspur einer Kugel: ein Faden, der wirklich fliegt (statt eines Strichs, der kurz in der Luft steht)
  leuchtspur(a, b, { farbe = '#ffd9a0', tempo = 240, breite = 0.016 } = {}) {
    const B = this.bilder; if (!B) return; const d = b.clone().sub(a), weit = d.length(); if (weit < 0.3) return;
    B.funken.setzen({ p: a.clone(), v: d.multiplyScalar(tempo / weit), leben: weit / tempo, farbe: glut(farbe, 7), breite, schwer: 0, luft: 0, wirr: 0, streck: 0.02 });
  }
  weg(obj) { this._weg(obj); }

  // Strahl von a nach b: mit zacken ein Bannfaden (verästelt, rot glühend, danach steht kurz ein schwarzer Riss), sonst eine gerade Linie
  strahl(a, b, farbe = '#8fe6ff', breite = 0.5, dauer = 0.28, zacken = true) {
    if (zacken) { this.faden.setzen(a, b, { leben: dauer, breite: Math.min(1, breite * 3.4), neu: [0, 0.35], wild: 0.12 }); return; }
    const g = new T.Group(), l = a.distanceTo(b);
    for (const [br, f] of [[breite, farbe], [breite * 0.35, '#ffffff']]) {
      // zwei gekreuzte Flächen, jede mit eigenem Pool-Material (beide blenden gleich aus)
      for (let k = 0; k < 2; k++) {
        const m = this._flaeche('strahl', EBENE, { map: this.glanz, ...this.art }); m.material.color.set(this.f(f));
        m.scale.set(l, br, 1);
        m.position.copy(a).lerp(b, 0.5);
        m.lookAt(b); m.rotateY(Math.PI / 2); if (k) m.rotateX(Math.PI / 2);
        g.add(m);
      }
    }
    this._neu(g, dauer, (e, u) => g.children.forEach(m => { m.material.opacity = (1 - u) ** 1.2; }));
  }

  // Kreis am Boden (Segen). Bleibt, bis man ihn entfernt.
  bodenKreis(farbe, radius, gefuellt = 0.18, breite = 0.08) {
    const g = new T.Group();
    const rand = new T.Mesh(new T.RingGeometry(radius - breite, radius, Math.max(64, Math.round(radius * 6))), new T.MeshBasicMaterial({ color: farbe, side: T.DoubleSide, forceSinglePass: true, ...this.art }));
    const flaeche = new T.Mesh(new T.CircleGeometry(radius, 64), new T.MeshBasicMaterial({ color: farbe, opacity: gefuellt, side: T.DoubleSide, forceSinglePass: true, ...this.art }));
    rand.rotation.x = flaeche.rotation.x = -Math.PI / 2;
    g.add(flaeche, rand); g.userData.flaeche = flaeche; g.userData.rand = rand;
    this.szene.add(g);
    return g;
  }
  entfernen(obj) { if (!obj) return; this._weg(obj); }

  // Rauch und Staub: quellende Schwaden, vom Himmel beleuchtet (Pulver, Explosion, Schutt)
  rauch(p, { n = 6, farbe = '#8d8a84', groesse = 0.7, dauer = 1.4, richtung = null, tempo = 0.6 } = {}) {
    const B = this.bilder; if (!B) return;
    const f = linear(farbe, 0.42), boden = this._boden(p), rot = f[0] > f[1] * 1.6;   // dunkelroter Rauch des Zirkels glimmt von unten
    for (let i = 0, m = Math.max(1, Math.round(n * 0.7)); i < m; i++) {
      const v = new T.Vector3(zw(-1, 1) * tempo, zw(0.1, 0.5), zw(-1, 1) * tempo);
      if (richtung) v.addScaledVector(richtung, tempo * zw(1.2, 3.2));
      const h = zw(0.75, 1.15); 
      B.ballen.setzen({ p: p.clone().add(new T.Vector3(zw(-0.12, 0.12), zw(-0.1, 0.12), zw(-0.12, 0.12)).multiplyScalar(1 + groesse)), v, leben: dauer * zw(0.8, 1.45),
        groesse: [groesse * zw(0.28, 0.42), groesse * zw(0.85, 1.25)], deck: zw(0.45, 0.7), farbe: [f[0] * h, f[1] * h, f[2] * h], glut: rot ? 0.5 : 0, glutAb: 2.5, auftrieb: 0.3, luft: 1.7, boden });
    }
  }

  // Splitter. stoff: 'stein' (echte Bruchstücke, beleuchtet), 'holz' (Späne und Stroh), 'glut' (glühende Scherben), 'wasser' (Tropfen)
  splitter(p, { n = 14, farbe = '#c9b27a', tempo = 4, richtung = null, dauer = 0.8, groesse = 0.07, stoff = 'stein' } = {}) {
    const B = this.bilder; if (!B?.nah) return;
    const boden = this._boden(p), f = linear(farbe, stoff === 'wasser' ? 0.8 : 1), g = glut(farbe, 4.5);
    for (let i = 0; i < n; i++) {
      const v = new T.Vector3(zw(-1, 1), zw(0, 1.7), zw(-1, 1)).normalize().multiplyScalar(tempo * zw(0.4, 1.2));
      if (richtung) v.addScaledVector(richtung, tempo * 0.6);
      const q = p.clone().add(new T.Vector3(zw(-0.1, 0.1), zw(-0.05, 0.1), zw(-0.1, 0.1)));
      if (stoff === 'stein' || (stoff === 'holz' && i % 5 < 2)) B.nah.splitter.setzen({ p: q, v, groesse: stoff === 'stein' ? groesse * zw(0.45, 1.25) : [groesse * 0.3, groesse * zw(1, 2.2), groesse * 0.22], leben: dauer * zw(1.6, 2.8), prall: 0.35, boden });
      else if (stoff === 'glut') B.funken.setzen({ p: q, v, leben: dauer * zw(0.6, 1.2), farbe: g, breite: groesse * zw(0.2, 0.45), schwer: 0.9, luft: 0.8, streck: 0.03, wirr: 0, boden });
      else B.nah.fasern.setzen({ p: q, v, leben: dauer * zw(0.8, 1.4), farbe: [f[0] * zw(0.7, 1.2), f[1] * zw(0.7, 1.15), f[2] * zw(0.7, 1.1)], breite: groesse * (stoff === 'holz' ? zw(0.2, 0.42) : zw(0.16, 0.34)), schwer: stoff === 'holz' ? 0.8 : 1, luft: stoff === 'holz' ? 1.6 : 0.3, streck: stoff === 'holz' ? 0.012 : 0.03, wirr: 0, boden });
    }
    // Staub dazu, sonst fliegen nackte Körner
    if (stoff === 'stein' && n >= 10) this._eigen('rauch', p, { n: 3, farbe, groesse: 0.35 + groesse * 3, dauer: 0.9, tempo: tempo * 0.25 });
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
    this.uhr += dt;
    this.zeichen.schritt(dt);
    const kam = this.bilder?.kam;
    if (kam) { this.punkte.schritt(dt, kam); this.faden.schritt(dt, kam); this.brand.pulver.schritt(dt, kam); this.brand.zirkel.schritt(dt, kam); }
    for (const k of this.koerper) if (!k.frei) k.U.zeit.value = this.uhr;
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
