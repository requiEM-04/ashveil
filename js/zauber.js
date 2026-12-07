// Zauber- und Fähigkeits-Effekte, gebaut in Schichten, wie man einen Zauber zerlegt:
// Runenkreis am Boden, Ladung in der Hand, Strahl oder Geschoss mit Spiralbändern, Funkeln und Sternenstaub,
// Säule aus Feuer, Schwefel oder Licht, Giftfontäne mit Säurefleck, Aura mit Geisterschädel und kreisenden Seelenlichtern,
// Schockwelle. Runen, Schädel, Flammen und Flecken werden hier selbst gezeichnet, nichts kommt von außen.
// Teilchen laufen in zwei Punktwolken (leuchtend und Rauch): zwei Zeichenaufrufe, egal wie viele Funken fliegen.
import * as T from '../vendor/drei.js?v=2.11.1';
import * as klang from './klang.js?v=2.11.1';

// Farben je Art (Nachtgotik: Teal und Schwarzgrün, Altgold, Glutorange; Schwefel gelbgrün, Gift grün, Blut dunkelrot)
export const FARBEN = {
  schwefel: { kern: '#FFE27A', rand: '#E0461E', band: '#C8E04A', funken: '#FFE9A0', rune: '#D8B03A', rauch: '#4a4a26', licht: '#FF9A40' },
  feuer: { kern: '#FFD49A', rand: '#FF5E1A', band: '#FF8A3C', funken: '#FFD08A', rune: '#FF7A2A', rauch: '#2e2622', licht: '#FF8A3C' },
  gift: { kern: '#D2FF8A', rand: '#4FB83A', band: '#8FE060', funken: '#E4FFB0', rune: '#6FD050', rauch: '#34502a', licht: '#7FE060', fleck: '#1d3312' },
  licht: { kern: '#FFF6DA', rand: '#E3B95A', band: '#F6DE96', funken: '#FFF6D8', rune: '#E8C770', rauch: '#8a8270', licht: '#FFE2A0' },
  dunkel: { kern: '#C8FFE8', rand: '#1E6A56', band: '#5FC8A0', funken: '#D8FFF0', rune: '#3FA886', rauch: '#08100e', licht: '#4FD39A', geist: '#A8F0D4' },
  blut: { kern: '#FFB0A0', rand: '#A8141E', band: '#E03A3A', funken: '#FFC8B8', rune: '#B0262E', rauch: '#22080a', licht: '#E04040' },
  dampf: { kern: '#F4F1EA', rand: '#A8B4B0', band: '#D8E0DC', funken: '#FFFFFF', rune: '#C8D2CE', rauch: '#cfd4d0', licht: '#E8F0EC' },
};
// Farbe eines Zaubers nach der Quelle der Kraft: Häretiker dunkel, Freistaat Gift, sonst Licht
const farbeVon = (fa, ober) => ober === 'haeretiker' ? FARBEN.dunkel : ober === 'freistaat' ? FARBEN.gift : FARBEN.licht;
const C = h => new T.Color(h);
const zuf = (a, b) => a + Math.random() * (b - a);

// ---------- Selbst gezeichnete Bilder ----------
const zufall = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
function leinwand(b, h, malen, wdh = false) {
  const c = document.createElement('canvas'); c.width = b; c.height = h; malen(c.getContext('2d'), b, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  if (wdh) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
// Kachelbares Wertrauschen (für Flammen und Rauch), Periode px × py Gitterzellen
function rauschen(px, py, saat) {
  const R = zufall(saat), g = []; for (let i = 0; i < px * py; i++) g.push(R());
  const w = (x, y) => g[((y % py + py) % py) * px + ((x % px + px) % px)];
  return (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    return (w(ix, iy) * (1 - ux) + w(ix + 1, iy) * ux) * (1 - uy) + (w(ix, iy + 1) * (1 - ux) + w(ix + 1, iy + 1) * ux) * uy; };
}
let TX = null;
function bilder() {
  if (TX) return TX;
  TX = {};
  TX.glanz = leinwand(64, 64, (g) => { const v = g.createRadialGradient(32, 32, 0, 32, 32, 32); v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.25, 'rgba(255,255,255,.6)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 64, 64); });
  TX.rauch = leinwand(64, 64, (g) => {
    const R = zufall(11); for (let i = 0; i < 9; i++) { const x = 32 + (R() - 0.5) * 22, y = 32 + (R() - 0.5) * 22, r = 10 + R() * 14, v = g.createRadialGradient(x, y, 0, x, y, r); v.addColorStop(0, 'rgba(255,255,255,.35)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 64, 64); }
  });
  // Runenkreis: Doppelring, Band aus eckigen Zeichen, Teilstriche, Sechsstern innen
  TX.runen = leinwand(512, 512, (g) => {
    const R = zufall(7); g.translate(256, 256); g.strokeStyle = '#fff'; g.lineCap = 'square';
    const kreis = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
    kreis(238, 7); kreis(224, 2); kreis(170, 2.5); kreis(158, 5);
    for (let i = 0; i < 72; i++) { g.save(); g.rotate(i / 72 * Math.PI * 2); g.lineWidth = i % 6 ? 2 : 4; g.beginPath(); g.moveTo(0, -226); g.lineTo(0, i % 6 ? -232 : -238); g.stroke(); g.restore(); }
    for (let i = 0; i < 18; i++) {
      g.save(); g.rotate(i / 18 * Math.PI * 2); g.translate(0, -197); g.lineWidth = 4; g.beginPath();
      g.moveTo(0, -15); g.lineTo(0, 15);
      const n = 1 + Math.floor(R() * 3);
      for (let k = 0; k < n; k++) { const y = -13 + R() * 26, s = R() < 0.5 ? -1 : 1; g.moveTo(0, y); g.lineTo(s * 11, y + (R() - 0.5) * 18); }
      if (R() < 0.45) { g.moveTo(-8, -15); g.lineTo(8, -15); }
      if (R() < 0.3) { g.moveTo(-9, 15); g.lineTo(0, 7); g.lineTo(9, 15); }
      g.stroke(); g.restore();
    }
    g.lineWidth = 3.5; for (const d of [0, Math.PI]) { g.beginPath(); for (let k = 0; k <= 3; k++) { const a = d + k / 3 * Math.PI * 2 - Math.PI / 2; g[k ? 'lineTo' : 'moveTo'](Math.cos(a) * 152, Math.sin(a) * 152); } g.stroke(); }
    kreis(64, 3); kreis(26, 6);
    for (let i = 0; i < 6; i++) { g.save(); g.rotate(i / 6 * Math.PI * 2 + Math.PI / 6); g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -64); g.lineTo(0, -128); g.stroke(); g.restore(); }
  });
  // Strahl-Kern: hell in der Mitte, Längsschlieren, kachelt in Längsrichtung
  TX.strahl = leinwand(64, 256, (g) => {
    const v = g.createLinearGradient(0, 0, 64, 0); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(0.5, 'rgba(255,255,255,.75)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v; g.fillRect(0, 0, 64, 256); g.globalCompositeOperation = 'lighter';
    const R = zufall(5); for (let i = 0; i < 46; i++) { const x = 32 + (R() - 0.5) * 30, y = R() * 256, l = 20 + R() * 90, a = 0.15 + R() * 0.45; const s = g.createLinearGradient(0, y, 0, y + l); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.5, `rgba(255,255,255,${a})`); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(x - 1.2, y, 2.4, l); if (y + l > 256) g.fillRect(x - 1.2, y - 256, 2.4, l); }
  }, true);
  // Energieband für die Spiralen: einzelne Stücke mit weichen Enden, kachelt längs
  TX.band = leinwand(256, 32, (g) => {
    const R = zufall(3); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) { const x = R() * 256, l = 24 + R() * 70; for (const dx of [0, -256]) { const s = g.createLinearGradient(x + dx, 0, x + dx + l, 0); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.3, 'rgba(255,255,255,.9)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(x + dx, 4, l, 24); } }
    g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, 0, 0, 32); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 32);
  }, true);
  // Flammen: verwirbeltes Rauschen, kachelt rundum und nach oben
  TX.flamme = leinwand(128, 256, (g) => {
    const n1 = rauschen(8, 8, 21), n2 = rauschen(16, 16, 22), n3 = rauschen(32, 32, 23), d = g.createImageData(128, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) {
      const u = x / 128 * 8, v = y / 256 * 8, w = n2(u * 2 + 3.1, v * 2) * 1.5;
      let f = n1(u + w, v + w * 0.5) * 0.6 + n2(u * 2, v * 2 + w) * 0.3 + n3(u * 4, v * 4) * 0.15;
      f = Math.max(0, Math.min(1, (f - 0.42) * 2.6));
      const i = (y * 128 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; d.data[i + 3] = f * 255;
    }
    g.putImageData(d, 0, 0);
  }, true);
  // Geisterschädel (eigene Zeichnung): Schädeldach, Kiefer, Augenhöhlen und Nase ausgespart, weich leuchtend
  TX.schaedel = leinwand(128, 128, (g) => {
    g.shadowColor = '#fff'; g.shadowBlur = 10; g.fillStyle = 'rgba(255,255,255,.92)';
    g.beginPath(); g.ellipse(64, 54, 38, 36, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(42, 74); g.lineTo(86, 74); g.lineTo(82, 100); g.lineTo(72, 106); g.lineTo(56, 106); g.lineTo(46, 100); g.closePath(); g.fill();
    g.shadowBlur = 0; g.globalCompositeOperation = 'destination-out';
    for (const x of [49, 79]) { g.beginPath(); g.ellipse(x, 62, 11, 12.5, x < 64 ? 0.25 : -0.25, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.moveTo(64, 72); g.lineTo(58, 84); g.lineTo(70, 84); g.closePath(); g.fill();
    for (let i = 0; i < 6; i++) g.fillRect(50 + i * 5, 92, 2.2, 12);
    g.fillRect(44, 90, 40, 2.5);
  });
  // Schockwellen-Ring
  TX.ring = leinwand(128, 128, (g) => { const v = g.createRadialGradient(64, 64, 0, 64, 64, 64); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(0.72, 'rgba(255,255,255,0)'); v.addColorStop(0.9, 'rgba(255,255,255,1)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 128, 128); });
  // Säurefleck: unregelmäßiger Klecks mit Spritzern
  TX.fleck = leinwand(128, 128, (g) => {
    const R = zufall(17); g.fillStyle = '#fff';
    for (let i = 0; i < 14; i++) { const a = R() * Math.PI * 2, r = R() * 26, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 14 + R() * 18, v = g.createRadialGradient(x, y, 0, x, y, s); v.addColorStop(0, 'rgba(255,255,255,.9)'); v.addColorStop(0.7, 'rgba(255,255,255,.6)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 18; i++) { const a = R() * Math.PI * 2, r = 40 + R() * 20; g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1.5 + R() * 3, 0, Math.PI * 2); g.fill(); }
  });
  // Blase
  TX.blase = leinwand(32, 32, (g) => { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2.5; g.beginPath(); g.arc(16, 16, 12, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(11, 11, 3, 0, Math.PI * 2); g.fill(); });
  return TX;
}

// ---------- Punktwolke für viele Teilchen ----------
const WOLKE_VS = `attribute vec4 farbe; attribute float groesse; varying vec4 vF; uniform float skala;
void main() { vF = farbe; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(groesse * skala / max(0.1, -mv.z), 360.0); gl_Position = projectionMatrix * mv; }`;
const WOLKE_FS = `uniform sampler2D map; varying vec4 vF;
void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vF.rgb * t.rgb, vF.a * t.a); if (gl_FragColor.a < 0.003) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
class Wolke {
  constructor(max, map, additiv) {
    this.max = max; this.n = 0;
    this.pos = new Float32Array(max * 3); this.far = new Float32Array(max * 4); this.gr = new Float32Array(max);
    this.v = new Float32Array(max * 3); this.d = new Float32Array(max * 8); // t, dauer, schwer, zieh, gr0, wachs, a0, flacker
    const geo = new T.BufferGeometry();
    this.aPos = new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage);
    this.aFar = new T.BufferAttribute(this.far, 4).setUsage(T.DynamicDrawUsage);
    this.aGr = new T.BufferAttribute(this.gr, 1).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos); geo.setAttribute('farbe', this.aFar); geo.setAttribute('groesse', this.aGr);
    this.mat = new T.ShaderMaterial({ uniforms: { map: { value: map }, skala: { value: 600 } }, vertexShader: WOLKE_VS, fragmentShader: WOLKE_FS,
      transparent: true, depthWrite: false, blending: additiv ? T.AdditiveBlending : T.NormalBlending });
    this.punkte = new T.Points(geo, this.mat); this.punkte.frustumCulled = false; this.punkte.renderOrder = additiv ? 6 : 5;
    geo.setDrawRange(0, 0);
  }
  // Ein Teilchen: Ort, Geschwindigkeit, Farbe, Größe, Lebensdauer; schwer = Fall, zieh = Bremsen, wachs = Größenzuwachs
  aus(p, v, farbe, gr, dauer, { schwer = 0, zieh = 0, wachs = 0, a = 1, flacker = 0 } = {}) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.pos.set([p.x, p.y, p.z], i * 3); this.v.set([v.x, v.y, v.z], i * 3);
    this.far.set([farbe.r, farbe.g, farbe.b, a], i * 4); this.gr[i] = gr;
    this.d.set([0, dauer, schwer, zieh, gr, wachs, a, flacker], i * 8);
  }
  bewegen(dt) {
    let i = 0;
    while (i < this.n) {
      const d = this.d, o = i * 8; d[o] += dt;
      if (d[o] >= d[o + 1]) { this.n--; if (i < this.n) this.kopieren(this.n, i); continue; }
      const p = d[o] / d[o + 1], z = Math.max(0, 1 - d[o + 3] * dt);
      this.v[i * 3] *= z; this.v[i * 3 + 1] = this.v[i * 3 + 1] * z - d[o + 2] * dt; this.v[i * 3 + 2] *= z;
      this.pos[i * 3] += this.v[i * 3] * dt; this.pos[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      this.gr[i] = d[o + 4] * (1 + d[o + 5] * p);
      const ein = Math.min(1, p * 10), fl = d[o + 7] ? 0.6 + 0.4 * Math.sin(d[o] * d[o + 7] + i) : 1;
      this.far[i * 4 + 3] = d[o + 6] * ein * (1 - p) * (1 - p * 0.3) * fl;
      i++;
    }
    this.punkte.geometry.setDrawRange(0, this.n);
    this.aPos.needsUpdate = this.aFar.needsUpdate = this.aGr.needsUpdate = true;
  }
  kopieren(von, nach) {
    this.pos.copyWithin(nach * 3, von * 3, von * 3 + 3); this.v.copyWithin(nach * 3, von * 3, von * 3 + 3);
    this.far.copyWithin(nach * 4, von * 4, von * 4 + 4); this.gr[nach] = this.gr[von]; this.d.copyWithin(nach * 8, von * 8, von * 8 + 8);
  }
  leeren() { this.n = 0; this.punkte.geometry.setDrawRange(0, 0); }
}

// Röhre mit Alpha-Verlauf an den Enden (Vertexfarben mit Alpha): für Strahl und Säule
function roehre(r0, r1, hoch, seg = 16, ringe = 12, rand = 0.15) {
  const geo = new T.CylinderGeometry(r1, r0, hoch, seg, ringe, true); geo.translate(0, hoch / 2, 0);
  const p = geo.attributes.position, col = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) / hoch, a = Math.min(1, v / rand, (1 - v) / rand); col.set([1, 1, 1, Math.max(0, a)], i * 4); }
  geo.setAttribute('color', new T.BufferAttribute(col, 4)); return geo;
}
// Spirale um die Achse (y von 0 bis lang), als Röhre; dreh = Windungen
function spirale(lang, r, dreh, phase, dicke = 0.025, verj = true) {
  const pts = []; const n = Math.max(24, Math.round(dreh * 24));
  for (let i = 0; i <= n; i++) { const v = i / n, a = phase + v * dreh * Math.PI * 2, rr = r * (verj ? Math.min(1, v * 5, (1 - v) * 5) * 0.8 + 0.2 : 1); pts.push(new T.Vector3(Math.cos(a) * rr, v * lang, Math.sin(a) * rr)); }
  return new T.TubeGeometry(new T.CatmullRomCurve3(pts), n * 2, dicke, 5, false);
}
const mischen = (farbe, opacity, map, extra = {}) => new T.MeshBasicMaterial({ color: farbe, map, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, ...extra });
const OBEN = new T.Vector3(0, 1, 0);

// ---------- Der Baukasten ----------
export class Zauber {
  constructor(buehne) { this.B = buehne; this.szene = buehne.szene; this.teile = []; this.zeit = 0; }
  get leuchten() { this.wolken(); return this._leuchten; }
  get qualm() { this.wolken(); return this._qualm; }
  wolken() {
    if (this._leuchten) return;
    const X = bilder();
    this._leuchten = new Wolke(900, X.glanz, true); this._qualm = new Wolke(260, X.rauch, false); this._blasen = new Wolke(60, X.blase, true);
    this.szene.add(this._qualm.punkte, this._leuchten.punkte, this._blasen.punkte);
  }
  leeren() {
    for (const t of this.teile) t.weg?.(false);
    this.teile = [];
    if (this._leuchten) { this._leuchten.leeren(); this._qualm.leeren(); this._blasen.leeren(); if (!this._leuchten.punkte.parent) this.szene.add(this._qualm.punkte, this._leuchten.punkte, this._blasen.punkte); }
  }
  // Ein Teil: jedes Bild bewegen(t, dt), weg() räumt auf. Läuft, bis t >= dauer.
  teil(dauer, bewegen, weg, nach = 0) { const t = { t: -nach, dauer, bewegen, weg, gestartet: false }; this.teile.push(t); return t; }
  spaeter(nach, fn) { this.teil(0, () => {}, null, nach).start = fn; }
  bewegen(dt) {
    this.zeit += dt;
    if (this._leuchten) {
      const k = this.B.kamera, h = this.B.r.domElement.height, s = h / (2 * Math.tan(k.fov * Math.PI / 360)) * (k.view?.enabled ? k.view.fullHeight / k.view.height : 1);
      this._leuchten.mat.uniforms.skala.value = this._qualm.mat.uniforms.skala.value = this._blasen.mat.uniforms.skala.value = s;
    }
    const alt = this.teile; this.teile = [];
    const bleiben = alt.filter(t => {
      t.t += dt;
      if (t.t < 0) return true;
      if (!t.gestartet) { t.gestartet = true; t.start?.(); }
      if (t.t >= t.dauer) { t.weg?.(true); return false; }
      t.bewegen(t.t, dt, t.t / t.dauer);
      return true;
    });
    this.teile = bleiben.concat(this.teile);
    if (this._leuchten) { this._leuchten.bewegen(dt); this._qualm.bewegen(dt); this._blasen.bewegen(dt); }
  }
  mesh(geo, mat) { const m = new T.Mesh(geo, mat); m.renderOrder = 6; m.frustumCulled = false; this.szene.add(m); return m; }
  entsorgen(...o) { for (const m of o) { m.removeFromParent(); m.geometry?.dispose(); m.material?.dispose(); } }

  // --- Orte ---
  hand(fig) {
    const h = fig?.obj?.getObjectByName('WristR');
    if (h) return h.getWorldPosition(new T.Vector3());
    return fig.gruppe.position.clone().setY(fig.gruppe.position.y + 1.25 * (fig.rz?.groesse || 1));
  }
  brust(fig) { return fig.gruppe.position.clone().setY(fig.gruppe.position.y + 1.05 * (fig.rz?.groesse || 1)); }
  fuss(fig) { return fig.gruppe.position.clone().setY(fig.gruppe.position.y + 0.06); }

  // --- Schicht: Runenkreis am Boden (dreht, wächst auf, verglimmt); brand = dunkler Brandfleck darunter ---
  kreis(ort, farbe, gross, dauer, { dreh = 0.5, brand = false, nach = 0, staerke = 0.9 } = {}) {
    const X = bilder();
    const m = this.mesh(new T.PlaneGeometry(1, 1), mischen(farbe, 0, X.runen)); m.rotation.x = -Math.PI / 2; m.position.copy(ort).setY(ort.y + 0.07);
    const glimm = this.mesh(new T.PlaneGeometry(1, 1), mischen(farbe, 0, X.glanz)); glimm.rotation.x = -Math.PI / 2; glimm.position.copy(m.position).setY(ort.y + 0.06);
    let fleck = null;
    if (brand) { fleck = this.mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#000', map: X.fleck, transparent: true, opacity: 0, depthWrite: false })); fleck.rotation.x = -Math.PI / 2; fleck.position.copy(ort).setY(ort.y + 0.05); fleck.renderOrder = 4; fleck.scale.setScalar(gross * 1.1); }
    m.visible = glimm.visible = false; if (fleck) fleck.visible = false;
    this.teil(dauer, (t, dt, p) => {
      m.visible = glimm.visible = true; if (fleck) fleck.visible = true;
      const auf = Math.min(1, t / 0.28), e = 1 - (1 - auf) ** 3, aus = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
      m.scale.setScalar(gross * (0.6 + 0.4 * e)); m.rotation.z += dt * dreh;
      m.material.opacity = staerke * e * aus * (0.85 + 0.15 * Math.sin(t * 9));
      glimm.scale.setScalar(gross * 1.2 * e); glimm.material.opacity = 0.35 * e * aus;
      if (fleck) fleck.material.opacity = 0.55 * e * (p > 0.85 ? (1 - p) / 0.15 : 1);
    }, () => this.entsorgen(m, glimm, ...(fleck ? [fleck] : [])), nach);
  }
  // --- Schicht: Ladung in der Hand, Lichtteilchen strömen hinein ---
  ladung(fig, P, dauer, { nach = 0 } = {}) {
    const X = bilder(), kern = new T.Sprite(new T.SpriteMaterial({ map: X.glanz, color: P.kern, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    const hof = new T.Sprite(new T.SpriteMaterial({ map: X.glanz, color: P.rand, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    kern.renderOrder = hof.renderOrder = 7; this.szene.add(kern, hof); kern.visible = hof.visible = false;
    const cf = C(P.funken), cb = C(P.band);
    this.teil(dauer, (t, dt, p) => {
      kern.visible = hof.visible = true;
      const h = this.hand(fig), w = Math.min(1, p * 1.4);
      kern.position.copy(h); hof.position.copy(h);
      kern.scale.setScalar(0.12 + w * 0.32 + Math.sin(t * 30) * 0.02); hof.scale.setScalar(0.4 + w * 0.9);
      kern.material.opacity = 0.9 * w; hof.material.opacity = 0.45 * w;
      // Teilchen fliegen von außen in die Hand
      if (Math.random() < 0.9) for (let k = 0; k < 2; k++) {
        const r = new T.Vector3(zuf(-1, 1), zuf(-0.6, 1), zuf(-1, 1)).normalize().multiplyScalar(zuf(0.5, 0.9));
        const q = h.clone().add(r); this.leuchten.aus(q, r.clone().multiplyScalar(-3.2), k ? cf : cb, zuf(0.05, 0.09), 0.26, { zieh: 0.5 });
      }
    }, () => { kern.removeFromParent(); hof.removeFromParent(); kern.material.dispose(); hof.material.dispose(); }, nach);
  }
  // --- Schicht: Lichtblitz mit Schockwelle (Einschlag, Mündung) ---
  blitz(ort, P, gross = 1, { boden = null, nach = 0 } = {}) {
    const X = bilder(), s = new T.Sprite(new T.SpriteMaterial({ map: X.glanz, color: P.kern, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    s.renderOrder = 8; this.szene.add(s); s.visible = false;
    const ring = this.mesh(new T.PlaneGeometry(1, 1), mischen(P.rand, 0, X.ring)); ring.rotation.x = -Math.PI / 2; ring.visible = false;
    const cf = C(P.funken), cr = C(P.rand);
    this.teil(0.5, (t, dt, p) => {
      if (!s.visible) {
        s.visible = ring.visible = true; s.position.copy(ort); ring.position.copy(ort).setY((boden ?? ort.y - 0.9) + 0.08);
        for (let k = 0; k < 26 * gross; k++) { const v = new T.Vector3(zuf(-1, 1), zuf(-0.3, 1), zuf(-1, 1)).normalize().multiplyScalar(zuf(2, 5.5) * gross); this.leuchten.aus(ort, v, k % 3 ? cf : cr, zuf(0.05, 0.1), zuf(0.25, 0.5), { schwer: 5, zieh: 2.5 }); }
        this.B.blitzLicht?.(ort, P.licht, 10 * gross, 0.35);
      }
      const e = 1 - (1 - Math.min(1, p * 4)) ** 2;
      s.scale.setScalar(gross * (0.6 + 1.8 * e)); s.material.opacity = (1 - p) ** 2 * 1.1;
      ring.scale.setScalar(gross * (0.4 + 3.6 * (1 - (1 - p) ** 3))); ring.material.opacity = 0.9 * (1 - p) ** 1.5;
    }, () => { s.removeFromParent(); s.material.dispose(); this.entsorgen(ring); }, nach);
  }
  // --- Strahl in 5 Schichten (Nr. 80): Kern, Runenkreis, zwei Spiralbänder, Funken, Blitz mit Schockwelle ---
  strahl(von, nach, P, dauer, { start = 0, boden = null } = {}) {
    const X = bilder();
    const d = nach.clone().sub(von), lang = d.length(), q = new T.Quaternion().setFromUnitVectors(OBEN, d.clone().normalize());
    const gruppe = new T.Group(); gruppe.position.copy(von); gruppe.quaternion.copy(q); this.szene.add(gruppe); gruppe.visible = false;
    const kTex = X.strahl.clone(); kTex.needsUpdate = true; kTex.repeat.set(1, lang / 2.2);
    const kern = new T.Mesh(roehre(0.07, 0.07, lang, 10, 8, 0.04), mischen(P.kern, 1, kTex, { vertexColors: true }));
    const huelle = new T.Mesh(roehre(0.2, 0.2, lang, 12, 8, 0.06), mischen(P.rand, 0.5, kTex, { vertexColors: true }));
    const bTex = X.band.clone(); bTex.needsUpdate = true; bTex.repeat.set(Math.max(1, lang * 1.5), 1);
    const sp1 = new T.Mesh(spirale(lang, 0.22, lang * 0.9, 0), mischen(P.band, 0.9, bTex));
    const sp2 = new T.Mesh(spirale(lang, 0.26, lang * 0.75, Math.PI), mischen(P.band, 0.75, bTex));
    for (const m of [kern, huelle, sp1, sp2]) { m.renderOrder = 6; m.frustumCulled = false; gruppe.add(m); }
    const cf = C(P.funken), cr = C(P.rand);
    this.teil(dauer, (t, dt, p) => {
      gruppe.visible = true;
      const auf = Math.min(1, t / 0.12), aus = p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1, w = auf * aus;
      // Der Strahl schießt vor: Länge wächst in den ersten 0,12 s
      gruppe.scale.set(0.4 + 0.6 * w + Math.sin(t * 40) * 0.05 * w, Math.max(0.001, auf), 0.4 + 0.6 * w);
      kTex.offset.y -= dt * 3.5; bTex.offset.x -= dt * 2.6;
      kern.material.opacity = w; huelle.material.opacity = 0.45 * w;
      sp1.material.opacity = 0.9 * w; sp2.material.opacity = 0.7 * w;
      sp1.rotation.y += dt * 7; sp2.rotation.y -= dt * 5;
      for (let k = 0; k < 3; k++) { const u = Math.random() * auf, o = von.clone().addScaledVector(d, u); const v = new T.Vector3(zuf(-1, 1), zuf(-1, 1), zuf(-1, 1)).multiplyScalar(1.4); this.leuchten.aus(o, v, k ? cf : cr, zuf(0.04, 0.08), zuf(0.2, 0.4), { zieh: 2 }); }
    }, () => { for (const m of [kern, huelle, sp1, sp2]) { m.geometry.dispose(); m.material.dispose(); } kTex.dispose(); bTex.dispose(); gruppe.removeFromParent(); }, start);
    this.blitz(nach, P, 1, { boden, nach: start + 0.1 });
  }
  // --- Geschoss in 5 Schichten (Nr. 86): Kern, Spiral-Schweif, Funkeln, Sternenstaub, Mündungs- und Einschlagblitz ---
  geschoss(von, nach, P, dauer, { start = 0, bogen = 0.4, boden = null, groesse = 1, anders = null } = {}) {
    const X = bilder(), kern = new T.Sprite(new T.SpriteMaterial({ map: X.glanz, color: P.kern, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    const hof = new T.Sprite(new T.SpriteMaterial({ map: X.glanz, color: P.rand, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending }));
    kern.renderOrder = hof.renderOrder = 7; kern.visible = hof.visible = false; this.szene.add(kern, hof);
    const d = nach.clone().sub(von), quer = new T.Vector3().crossVectors(d, OBEN).normalize(), hoch2 = new T.Vector3().crossVectors(quer, d).normalize();
    const cf = C(P.funken), cb = C(P.band), cr = C(P.rand);
    const ort = u => von.clone().addScaledVector(d, u).setY(von.y + d.y * u + Math.sin(u * Math.PI) * bogen);
    let alt = von.clone();
    this.teil(dauer, (t, dt, p) => {
      if (!kern.visible) { kern.visible = hof.visible = true; this.blitz(von, P, 0.45 * groesse, { boden: (boden ?? von.y - 1) }); }
      const e = p, o = ort(e);
      kern.position.copy(o); hof.position.copy(o);
      // Strecken in Flugrichtung, Stauchen quer (auf dem Bildschirm)
      const [ax, ay] = this.B.bildschirm(alt.x, alt.y, alt.z), [bx, by] = this.B.bildschirm(o.x, o.y, o.z);
      const rot = -Math.atan2(by - ay, bx - ax); kern.material.rotation = hof.material.rotation = rot;
      const st = 1 + Math.min(1.4, Math.hypot(bx - ax, by - ay) / 18);
      kern.scale.set(0.34 * groesse * st, 0.34 * groesse / Math.sqrt(st), 1); hof.scale.set(0.9 * groesse * st, 0.9 * groesse / Math.sqrt(st), 1);
      // Spiral-Schweif: zwei Punkte kreisen um die Bahn und lassen Teilchen zurück
      for (let k = 0; k < 2; k++) {
        const a = t * 22 + k * Math.PI, r = 0.16 * groesse;
        const s = o.clone().addScaledVector(quer, Math.cos(a) * r).addScaledVector(hoch2, Math.sin(a) * r);
        this.leuchten.aus(s, new T.Vector3(), k ? cb : cr, 0.11 * groesse, 0.32, { wachs: -0.6 });
      }
      // Funkeln und Sternenstaub
      this.leuchten.aus(o, new T.Vector3(zuf(-1, 1), zuf(-0.5, 1), zuf(-1, 1)).multiplyScalar(0.8), cf, zuf(0.03, 0.06), zuf(0.4, 0.8), { flacker: 40, zieh: 1 });
      if (Math.random() < 0.5) this.leuchten.aus(o.clone().add(new T.Vector3(zuf(-0.3, 0.3), zuf(-0.3, 0.3), zuf(-0.3, 0.3))), new T.Vector3(0, -0.15, 0), cf, 0.025, zuf(0.8, 1.4), { flacker: 25 });
      alt.copy(o);
    }, fertig => { kern.removeFromParent(); hof.removeFromParent(); kern.material.dispose(); hof.material.dispose(); if (fertig) (anders || (() => this.blitz(nach, P, groesse, { boden })))(); }, start);
  }
  // --- Säule (Nr. 82): Flammenkern, zwei Flammen-Spiralen, verbrannter Runenkreis, Glut und Funken, Rauch am Fuß ---
  saeule(ort, P, dauer, { start = 0, hoch = 3, breit = 0.55, runen = true } = {}) {
    const X = bilder(), gruppe = new T.Group(); gruppe.position.copy(ort); gruppe.visible = false; this.szene.add(gruppe);
    const fTex = X.flamme.clone(); fTex.needsUpdate = true; fTex.repeat.set(2, 1.2);
    const fTex2 = X.flamme.clone(); fTex2.needsUpdate = true; fTex2.repeat.set(3, 0.8);
    const kern = new T.Mesh(roehre(breit * 0.55, breit * 0.25, hoch, 16, 10, 0.18), mischen(P.kern, 1, fTex, { vertexColors: true }));
    const mantel = new T.Mesh(roehre(breit, breit * 0.5, hoch * 1.1, 16, 10, 0.22), mischen(P.rand, 0.8, fTex2, { vertexColors: true }));
    const bTex = X.band.clone(); bTex.needsUpdate = true; bTex.repeat.set(3, 1);
    const sp1 = new T.Mesh(spirale(hoch, breit * 1.25, 2.2, 0, 0.035), mischen(P.band, 0.85, bTex));
    const sp2 = new T.Mesh(spirale(hoch * 0.9, breit * 1.45, 1.7, Math.PI, 0.03), mischen(P.band, 0.6, bTex));
    for (const m of [mantel, kern, sp1, sp2]) { m.renderOrder = 6; m.frustumCulled = false; gruppe.add(m); }
    if (runen) this.kreis(ort, P.rune, breit * 5.5, dauer + 0.6, { brand: true, nach: start, dreh: 0.8 });
    const cf = C(P.funken), cr = C(P.rand), cq = C(P.rauch);
    this.teil(dauer, (t, dt, p) => {
      gruppe.visible = true;
      const auf = Math.min(1, t / 0.18), e = 1 - (1 - auf) ** 3, aus = p > 0.65 ? 1 - (p - 0.65) / 0.35 : 1;
      gruppe.scale.set(0.5 + 0.5 * e + (1 - aus) * 0.3, Math.max(0.01, e * (0.4 + 0.6 * aus)), 0.5 + 0.5 * e + (1 - aus) * 0.3);
      fTex.offset.y -= dt * 1.6; fTex2.offset.y -= dt * 2.3; fTex2.offset.x += dt * 0.15; bTex.offset.x -= dt * 2;
      kern.material.opacity = aus; mantel.material.opacity = 0.75 * aus;
      sp1.material.opacity = 0.85 * aus * e; sp2.material.opacity = 0.6 * aus * e;
      sp1.rotation.y += dt * 4.5; sp2.rotation.y -= dt * 3.2;
      // Glut steigt auf, Funken spritzen, Rauch am Fuß und oben
      for (let k = 0; k < 3; k++) { const a = Math.random() * Math.PI * 2, r = Math.random() * breit; this.leuchten.aus(ort.clone().add(new T.Vector3(Math.cos(a) * r, Math.random() * hoch * 0.5, Math.sin(a) * r)), new T.Vector3(Math.cos(a) * 0.4, zuf(1.5, 3.5), Math.sin(a) * 0.4), k ? cf : cr, zuf(0.05, 0.1), zuf(0.5, 1), { zieh: 0.8, flacker: 30 }); }
      if (Math.random() < 0.6 * aus) { const a = Math.random() * Math.PI * 2; this.qualm.aus(ort.clone().add(new T.Vector3(Math.cos(a) * breit, 0.15, Math.sin(a) * breit)), new T.Vector3(Math.cos(a) * 0.8, zuf(0.2, 0.6), Math.sin(a) * 0.8), cq, zuf(0.6, 1), zuf(0.9, 1.5), { zieh: 1, wachs: 1.6, a: 0.55 }); }
      if (Math.random() < 0.35 * aus) this.qualm.aus(ort.clone().setY(ort.y + hoch * zuf(0.7, 1)), new T.Vector3(zuf(-0.2, 0.2), zuf(0.6, 1.1), zuf(-0.2, 0.2)), cq, zuf(0.6, 0.9), zuf(1, 1.6), { wachs: 1.4, a: 0.4 });
    }, () => { for (const m of [mantel, kern, sp1, sp2]) { m.geometry.dispose(); m.material.dispose(); } fTex.dispose(); fTex2.dispose(); bTex.dispose(); gruppe.removeFromParent(); }, start);
    this.spaeter(start, () => { this.B.blitzLicht?.(ort.clone().setY(ort.y + 0.8), P.licht, 14, dauer * 0.9); });
  }
  // --- Giftfontäne (Nr. 83): spritzende Flüssigkeit, Säurefleck, Spritzer beim Aufschlag, Giftnebel mit Blasen ---
  fontaene(ort, P, dauer, { start = 0, hoch = 2.4 } = {}) {
    const X = bilder(), fleck = this.mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: P.fleck || P.rand, map: X.fleck, transparent: true, opacity: 0, depthWrite: false }));
    fleck.rotation.x = -Math.PI / 2; fleck.position.copy(ort).setY(ort.y + 0.05); fleck.renderOrder = 4; fleck.visible = false;
    const glanzFleck = this.mesh(new T.PlaneGeometry(1, 1), mischen(P.band, 0, X.fleck)); glanzFleck.rotation.x = -Math.PI / 2; glanzFleck.position.copy(fleck.position).setY(ort.y + 0.06); glanzFleck.visible = false;
    const tropfen = [], ck = C(P.kern), cb = C(P.band), cr = C(P.rand), cq = C(P.rauch);
    this.teil(dauer + 0.8, (t, dt, p) => {
      fleck.visible = glanzFleck.visible = true;
      const s = Math.min(1, t / 0.4); fleck.scale.setScalar(2.6 * s); glanzFleck.scale.setScalar(2.4 * s);
      const aus = t > dauer ? 1 - (t - dauer) / 0.8 : 1;
      fleck.material.opacity = 0.8 * aus; glanzFleck.material.opacity = (0.25 + Math.sin(t * 5) * 0.08) * aus;
      // Fontäne: Tropfen fliegen in Bögen hoch und fallen
      if (t < dauer * 0.8) for (let k = 0; k < 7; k++) {
        const a = Math.random() * Math.PI * 2, w = zuf(0.3, 1.6), v = new T.Vector3(Math.cos(a) * w, zuf(hoch * 1.6, hoch * 2.6), Math.sin(a) * w);
        tropfen.push({ p: ort.clone().setY(ort.y + 0.1), v, t: 0 });
      }
      for (let i = tropfen.length - 1; i >= 0; i--) {
        const q = tropfen[i]; q.t += dt; q.v.y -= 9 * dt; q.p.addScaledVector(q.v, dt);
        this.leuchten.aus(q.p, new T.Vector3(), i % 3 ? cb : ck, 0.15, 0.18, { wachs: -0.5 });
        if (q.p.y < ort.y + 0.05) { tropfen.splice(i, 1); for (let k = 0; k < 3; k++) this.leuchten.aus(q.p.clone().setY(ort.y + 0.08), new T.Vector3(zuf(-0.8, 0.8), zuf(0.8, 1.8), zuf(-0.8, 0.8)), cb, 0.05, 0.3, { schwer: 6 }); }
      }
      // Giftnebel und Blasen
      if (Math.random() < 0.7 * aus) { const a = Math.random() * Math.PI * 2, r = zuf(0, 1.2); this.qualm.aus(ort.clone().add(new T.Vector3(Math.cos(a) * r, 0.2, Math.sin(a) * r)), new T.Vector3(Math.cos(a) * 0.3, zuf(0.1, 0.4), Math.sin(a) * 0.3), Math.random() < 0.5 ? cq : cr, zuf(0.9, 1.4), zuf(1.2, 2), { wachs: 1.4, a: 0.6 }); }
      if (Math.random() < 0.3 * aus) { const a = Math.random() * Math.PI * 2, r = zuf(0, 1); this._blasen.aus(ort.clone().add(new T.Vector3(Math.cos(a) * r, 0.1, Math.sin(a) * r)), new T.Vector3(0, zuf(0.3, 0.7), 0), cb, zuf(0.06, 0.12), zuf(0.5, 0.9), { wachs: 0.6 }); }
    }, () => this.entsorgen(fleck, glanzFleck), start);
    this.blitz(ort.clone().setY(ort.y + 0.4), P, 0.7, { boden: ort.y, nach: start });
    // Mitte der Fontäne: ein kurzer, spritzender Strahl aus Gift
    this.saeule(ort, P, dauer * 0.8, { start, hoch: 1.7, breit: 0.32, runen: false });
  }
  // --- Aura (Nr. 84): Geisterschädel steigt auf, Runenkreis, kreisende Seelenlichter, Nebel ---
  aura(fig, P, dauer, { start = 0, schaedel = true, lichter = 6 } = {}) {
    const X = bilder(), fuss = () => this.fuss(fig);
    this.kreis(fuss(), P.rune, 3.4, dauer, { nach: start, dreh: -0.7 });
    let kopf = null;
    if (schaedel) { kopf = new T.Sprite(new T.SpriteMaterial({ map: X.schaedel, color: P.geist || P.kern, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); kopf.renderOrder = 8; kopf.visible = false; this.szene.add(kopf); }
    const seelen = []; for (let i = 0; i < lichter; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: X.glanz, color: P.kern, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); s.renderOrder = 7; s.visible = false; this.szene.add(s); seelen.push(s); }
    const cs = C(P.band), cq = C(P.rauch), cr = C(P.rand);
    this.teil(dauer, (t, dt, p) => {
      const f = fuss(), auf = Math.min(1, t / 0.3), aus = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1, w = auf * aus;
      if (kopf) {
        kopf.visible = true; const g = fig.rz?.groesse || 1;
        kopf.position.copy(f).setY(f.y + (1.7 + p * 1.1) * g); kopf.position.x += Math.sin(t * 3) * 0.05;
        kopf.scale.setScalar((0.9 + p * 0.6) * g); kopf.material.opacity = 0.75 * w * (0.8 + 0.2 * Math.sin(t * 13));
      }
      seelen.forEach((s, i) => {
        s.visible = true; const a = t * (2.2 + (i % 2) * 0.6) + i / seelen.length * Math.PI * 2, r = 0.95 + Math.sin(t * 2 + i) * 0.12;
        s.position.set(f.x + Math.cos(a) * r, f.y + 0.4 + (i % 3) * 0.45 + Math.sin(t * 3 + i) * 0.15, f.z + Math.sin(a) * r);
        s.scale.setScalar(0.28 + Math.sin(t * 9 + i * 2) * 0.05); s.material.opacity = 0.9 * w;
        this.leuchten.aus(s.position, new T.Vector3(0, 0.15, 0), cs, 0.1, 0.35, { wachs: -0.6, a: 0.8 * w });
      });
      if (Math.random() < 0.8 * w) { const a = Math.random() * Math.PI * 2, r = zuf(0.2, 1); this.qualm.aus(f.clone().add(new T.Vector3(Math.cos(a) * r, 0.2, Math.sin(a) * r)), new T.Vector3(Math.cos(a) * 0.25, zuf(0.3, 0.7), Math.sin(a) * 0.25), Math.random() < 0.6 ? cq : cr, zuf(0.6, 1), zuf(1, 1.6), { wachs: 1.2, a: 0.5 }); }
    }, () => { if (kopf) { kopf.removeFromParent(); kopf.material.dispose(); } for (const s of seelen) { s.removeFromParent(); s.material.dispose(); } }, start);
  }
  // --- Schockwelle am Boden (Donnerpredigt, Überdruck): Ringe, Staub, Lichtblitz ---
  welle(ort, P, { start = 0, gross = 4, ringe = 2, staub = true } = {}) {
    const X = bilder(), cq = C(P.rauch), cf = C(P.funken);
    for (let i = 0; i < ringe; i++) {
      const ring = this.mesh(new T.PlaneGeometry(1, 1), mischen(i ? P.rand : P.kern, 0, X.ring)); ring.rotation.x = -Math.PI / 2; ring.position.copy(ort).setY(ort.y + 0.09 + i * 0.01); ring.visible = false;
      this.teil(0.7, (t, dt, p) => { ring.visible = true; ring.scale.setScalar(0.5 + gross * 2.2 * (1 - (1 - p) ** 2.5)); ring.material.opacity = (i ? 0.7 : 1) * (1 - p) ** 1.4; }, () => this.entsorgen(ring), start + i * 0.12);
    }
    this.spaeter(start, () => {
      this.B.blitzLicht?.(ort.clone().setY(ort.y + 0.5), P.licht, 12, 0.4);
      if (staub) for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2 + zuf(0, 0.15), s = zuf(3, 6); this.qualm.aus(ort.clone().setY(ort.y + 0.2), new T.Vector3(Math.cos(a) * s, zuf(0.2, 0.8), Math.sin(a) * s), cq, zuf(0.5, 0.9), zuf(0.7, 1.2), { zieh: 2.6, wachs: 1.5, a: 0.5 }); }
      for (let k = 0; k < 24; k++) { const a = Math.random() * Math.PI * 2, s = zuf(2, 5); this.leuchten.aus(ort.clone().setY(ort.y + 0.4), new T.Vector3(Math.cos(a) * s, zuf(0.5, 2), Math.sin(a) * s), cf, zuf(0.04, 0.08), zuf(0.3, 0.6), { zieh: 2, schwer: 3 }); }
    });
  }
  // --- Heilendes Licht: Funken steigen am Körper auf, ein kleiner Kreis am Boden ---
  heilLicht(fig, P, { start = 0, staerke = 1 } = {}) {
    const ck = C(P.kern), cb = C(P.band);
    this.kreis(this.fuss(fig), P.rune, 1.6, 1.1, { nach: start, dreh: 1, staerke: 0.7 });
    this.teil(0.9, (t) => {
      const f = this.fuss(fig), g = fig.rz?.groesse || 1;
      for (let k = 0; k < 2 * staerke; k++) { const a = Math.random() * Math.PI * 2, r = zuf(0.25, 0.5); this.leuchten.aus(f.clone().add(new T.Vector3(Math.cos(a) * r, zuf(0, 0.6) * g, Math.sin(a) * r)), new T.Vector3(0, zuf(0.8, 1.6), 0), k % 2 ? ck : cb, zuf(0.06, 0.11), zuf(0.6, 1), { flacker: 20, zieh: 0.6 }); }
    }, null, start);
  }

  // ---------- Abläufe je Fähigkeit ----------
  // Gibt zurück, wie lange das Gefecht warten soll (Sekunden), oder 0, wenn die Fähigkeit hier nichts Eigenes zeigt.
  wirken({ fa, fig, ziel, feld, unter, ober, ton }) {
    if (!fa || !fig) return 0;
    const B = this.B, hand = () => this.hand(fig), fuss = this.fuss(fig);
    const feldOrt = feld ? B.welt(feld[0], feld[1]) : null;
    const laut = f => { if (ton) f(); };
    switch (fa.art) {
      case 'gas_feld': {
        if (!feldOrt) return 0;
        const schwefel = unter === 'baphomet' || /Schwefel|Schlund/.test(fa.name);
        if (schwefel) {
          // Ladung, dann Schwefelstrahl aufs Feld, dort bricht eine Säule aus Schwefelfeuer auf
          const P = FARBEN.schwefel;
          this.kreis(fuss, P.rune, 2.4, 1.5, { dreh: 0.9 }); this.ladung(fig, P, 0.45);
          const von = hand(), nach = feldOrt.clone().setY(feldOrt.y + 0.3);
          this.strahl(von, nach, P, 0.55, { start: 0.42, boden: feldOrt.y });
          this.saeule(feldOrt, P, 0.95, { start: 0.55, hoch: 3.2 });
          laut(() => klang.laden()); B.termin?.(0.42, () => laut(() => klang.strahl())); B.termin?.(0.55, () => laut(() => klang.feuersaeule()));
          return 1.2;
        }
        // Chemie: Ladung, Geschoss im Bogen, Giftfontäne am Ziel
        const P = FARBEN.gift;
        this.ladung(fig, P, 0.35);
        this.geschoss(hand(), feldOrt.clone().setY(feldOrt.y + 0.35), P, 0.5, { start: 0.32, bogen: 1.4, boden: feldOrt.y, anders: () => {} });
        this.fontaene(feldOrt, P, 0.9, { start: 0.82 });
        laut(() => klang.laden()); B.termin?.(0.32, () => laut(() => klang.geschoss())); B.termin?.(0.82, () => laut(() => klang.gift()));
        return 1.15;
      }
      case 'gas_um': {
        // Schwarzer Atem: dunkle Aura mit Geisterschädel, dann bricht der Dunst ringsum aus
        const P = FARBEN.dunkel;
        this.aura(fig, P, 1.5);
        this.welle(fuss, { ...P, rauch: '#0c1412' }, { start: 0.45, gross: 2.2, ringe: 1 });
        laut(() => klang.aura());
        return 1.0;
      }
      case 'flaeche_brand': {
        if (!feldOrt) return 0;
        const P = FARBEN.feuer;
        this.ladung(fig, P, 0.3);
        this.geschoss(hand(), feldOrt.clone().setY(feldOrt.y + 0.3), P, 0.5, { start: 0.28, bogen: 1.6, boden: feldOrt.y, groesse: 0.8, anders: () => {} });
        this.saeule(feldOrt, P, 0.9, { start: 0.78, hoch: 2.6, breit: 0.7 });
        this.welle(feldOrt, P, { start: 0.78, gross: 2.2, ringe: 1, staub: false });
        laut(() => klang.laden()); B.termin?.(0.28, () => laut(() => klang.geschoss())); B.termin?.(0.78, () => laut(() => { klang.explosion(); klang.feuersaeule(); }));
        return 0.95;
      }
      case 'saugen': {
        if (!ziel) return 0;
        const P = FARBEN.blut;
        this.kreis(fuss, P.rune, 2.2, 1.3, { dreh: -1 }); this.ladung(fig, P, 0.35);
        this.geschoss(hand(), this.brust(ziel), P, 0.42, { start: 0.32, bogen: 0.5 });
        this.blutVon = { fig: ziel, bis: performance.now() + 4000 };
        // Einschlag: Blut spritzt aus dem Opfer, danach zieht ein Sog aus Blutfäden zur Hand
        const ck = C(P.kern), cb = C(P.band), cd = C('#6a0a10');
        this.spaeter(0.74, () => { const z = this.brust(ziel); for (let k = 0; k < 44; k++) { const v = new T.Vector3(zuf(-1, 1), zuf(0, 1.3), zuf(-1, 1)).normalize().multiplyScalar(zuf(1.4, 3.4)); this.qualm.aus(z, v, cd, zuf(0.07, 0.13), zuf(0.45, 0.8), { schwer: 9, zieh: 1, a: 0.95 }); } });
        this.teil(0.4, () => { const z = this.brust(ziel), h = hand(); for (let k = 0; k < 4; k++) { const p = z.clone().add(new T.Vector3(zuf(-0.2, 0.2), zuf(-0.3, 0.3), zuf(-0.2, 0.2))); this.leuchten.aus(p, h.clone().sub(p).multiplyScalar(1 / 0.4), k % 2 ? cb : ck, zuf(0.05, 0.09), 0.4, { flacker: 10 }); } }, null, 0.82);
        laut(() => klang.laden()); B.termin?.(0.32, () => laut(() => klang.geschoss())); B.termin?.(0.74, () => laut(() => klang.einschlagZauber()));
        return 1.0;
      }
      case 'segen': {
        const P = /Falsch/.test(fa.name) ? FARBEN.dunkel : FARBEN.licht;
        this.saeule(fuss, P, 1.0, { hoch: 3.4, breit: 0.45 });
        this.kreis(fuss, P.rune, 8.6, 1.5, { dreh: 0.35, staerke: 0.7 });
        for (const [, g] of B.figuren) if (g !== fig && !g.nieder && g.team === fig.team && g.gruppe.position.distanceTo(fig.gruppe.position) < 4.3) this.heilLicht(g, P, { start: 0.35 });
        laut(() => klang.segen(P === FARBEN.dunkel));
        return 1.1;
      }
      case 'bruellen': {
        const P = FARBEN.licht;
        this.kreis(fuss, P.rune, 2.4, 0.9, { dreh: 1.4 });
        this.welle(fuss, { ...P, rauch: '#7a7262' }, { start: 0.2, gross: 4.2, ringe: 3 });
        B.termin?.(0.2, () => { laut(() => klang.donner()); B.treffWucht?.({ wackeln: 8 }); });
        return 0.9;
      }
      case 'wall': {
        const P = FARBEN.licht;
        this.aura(fig, P, 1.3, { schaedel: false, lichter: 8 });
        laut(() => klang.segen(false));
        return 0.9;
      }
      case 'selbstheilung': case 'naehen': {
        const P = /Blut/.test(fa.name) ? FARBEN.blut : FARBEN.licht;
        this.heilLicht(fa.art === 'naehen' && ziel ? ziel : fig, P, { staerke: 1.5 });
        laut(() => klang.segen(P === FARBEN.blut));
        return 0.75;
      }
      case 'wirbel': {
        const P = FARBEN.dampf;
        this.welle(fuss, { ...P, rauch: '#d8dcd8' }, { gross: 2.2, ringe: 2 });
        for (let k = 0; k < 30; k++) { const a = k / 30 * Math.PI * 2, s = zuf(2, 4); this.qualm.aus(fuss.clone().setY(fuss.y + zuf(0.6, 1.4)), new T.Vector3(Math.cos(a) * s, zuf(0.5, 1.5), Math.sin(a) * s), C('#e8ece8'), zuf(0.5, 0.8), zuf(0.8, 1.3), { zieh: 2, wachs: 2, a: 0.6 }); }
        laut(() => klang.zischen(false));
        return 0;
      }
      // ---------- Klassen-Fähigkeiten (2.11.0), aus denselben Bausteinen ----------
      case 'grundformel': case 'fluch': case 'pfaenden': case 'herausfordern': {
        if (!ziel) return 0;
        const P = farbeVon(fa, ober), klein = fa.art === 'grundformel';
        this.ladung(fig, P, 0.3);
        if (fa.art === 'herausfordern') { this.welle(fuss, { ...P, rauch: '#5a5246' }, { gross: 1.4, ringe: 1, staub: false }); this.kreis(this.fuss(ziel), P.rune, 1.6, 1, { nach: 0.25, dreh: 1.2 }); laut(() => klang.donner()); return 0.7; }
        this.geschoss(hand(), this.brust(ziel), P, 0.4, { start: 0.28, bogen: klein ? 0.3 : 0.6, groesse: klein ? 0.7 : 0.9 });
        if (!klein) this.kreis(this.fuss(ziel), P.rune, 1.8, 1.2, { nach: 0.62, dreh: -1.1 });
        laut(() => klang.laden()); B.termin?.(0.28, () => laut(() => klang.geschoss())); B.termin?.(0.68, () => laut(() => klang.einschlagZauber()));
        return 0.85;
      }
      case 'strahl': {
        if (!feldOrt) return 0;
        const P = farbeVon(fa, ober);
        this.kreis(fuss, P.rune, 2.2, 1.2, { dreh: 1.1 }); this.ladung(fig, P, 0.4);
        this.strahl(hand(), feldOrt.clone().setY(feldOrt.y + 0.9), P, 0.6, { start: 0.38, boden: feldOrt.y });
        laut(() => klang.laden()); B.termin?.(0.38, () => laut(() => klang.strahl()));
        return 1.0;
      }
      case 'entfesselt': {
        if (!ziel) return 0;
        const P = FARBEN.blut, z = this.fuss(ziel);
        this.aura(fig, P, 1.0, { lichter: 4 }); this.ladung(fig, P, 0.45);
        this.strahl(hand(), this.brust(ziel), P, 0.45, { start: 0.45, boden: z.y });
        this.saeule(z, P, 0.8, { start: 0.6, hoch: 3, breit: 0.6 });
        this.welle(z, P, { start: 0.6, gross: 2.2, ringe: 2 });
        laut(() => klang.aura()); B.termin?.(0.45, () => laut(() => klang.strahl())); B.termin?.(0.6, () => { laut(() => klang.explosion()); B.treffWucht?.({ wackeln: 9 }); });
        return 1.2;
      }
      case 'barriere': case 'banner': {
        if (!feldOrt) return 0;
        const P = fa.art === 'banner' ? FARBEN.licht : farbeVon(fa, ober);
        this.ladung(fig, P, 0.3);
        this.kreis(feldOrt, P.rune, fa.art === 'banner' ? 4.6 : 2.4, 1.4, { nach: 0.25, dreh: 0.6 });
        this.welle(feldOrt, { ...P, rauch: '#6a6458' }, { start: 0.3, gross: fa.art === 'banner' ? 2.6 : 1.4, ringe: 1 });
        laut(() => fa.art === 'banner' ? klang.segen(false) : klang.donner());
        return 0.8;
      }
      case 'reliquie': case 'letzte_weihe': case 'prozession': case 'choral': case 'sammeln': case 'befehl_marsch': case 'befehl_fern': {
        const P = FARBEN.licht, gross = { reliquie: 3.2, letzte_weihe: 3.4, prozession: 2.2, choral: 4.4, sammeln: 2.2, befehl_marsch: 4, befehl_fern: 3 }[fa.art];
        if (fa.art === 'reliquie' || fa.art === 'letzte_weihe') this.saeule(fuss, P, 0.9, { hoch: 3.6, breit: 0.4 });
        this.kreis(fuss, P.rune, gross * 2, 1.4, { dreh: 0.4, staerke: 0.7 });
        this.welle(fuss, { ...P, rauch: '#7a7262' }, { start: 0.15, gross, ringe: fa.art === 'letzte_weihe' ? 3 : 1, staub: fa.art === 'reliquie' || fa.art === 'letzte_weihe' });
        if (fa.art === 'choral' || fa.art === 'sammeln') for (const [, g] of B.figuren) if (!g.nieder && g.team === fig.team) this.heilLicht(g, P, { start: 0.3, staerke: 0.7 });
        laut(() => fa.art === 'letzte_weihe' || fa.art === 'reliquie' ? klang.donner() : klang.segen(false));
        return 0.95;
      }
      case 'unbeugsam': case 'schutzwort': case 'erste_hilfe': {
        const P = FARBEN.licht, wer = ziel || fig;
        if (fa.art === 'unbeugsam') this.aura(fig, P, 1.1, { schaedel: false, lichter: 6 });
        else { this.kreis(this.fuss(wer), P.rune, 1.8, 1, { dreh: 1 }); this.heilLicht(wer, P, { staerke: 1.2 }); }
        laut(() => klang.segen(false));
        return 0.75;
      }
      case 'pakt': case 'verbergen': case 'geisseln': {
        const P = fa.art === 'geisseln' ? FARBEN.blut : FARBEN.dunkel;
        this.aura(fig, P, fa.art === 'pakt' ? 1.4 : 0.9, { schaedel: fa.art === 'pakt', lichter: fa.art === 'verbergen' ? 3 : 6 });
        laut(() => klang.aura());
        return fa.art === 'pakt' ? 1.0 : 0.6;
      }
    }
    return 0;
  }
  // Heilung nach Blutschuld: Blut fließt vom Opfer zum Verbündeten
  heilung(fig, ton) {
    if (this.blutVon && this.blutVon.bis > performance.now() && this.blutVon.fig !== fig) {
      const P = FARBEN.blut, von = this.brust(this.blutVon.fig); this.blutVon = null;
      this.geschoss(von, this.brust(fig), P, 0.45, { bogen: 0.8, groesse: 1.1, anders: () => this.heilLicht(fig, P, { staerke: 1.6 }) });
      if (ton) klang.geschoss();
      return true;
    }
    return false;
  }
}
