// Die Bühne: Schlachtfeld in 3D, Miniaturen mit sichtbarer Ausrüstung, Markierungen, Effekte und Nachbearbeitung.
// Leben, Zahlen und Texte liegen auf einer 2D-Ebene darüber. Die Oberfläche spielt die Ereignisse des Gefechts
// nacheinander ab (abspielen), die Bühne hält dafür ihren eigenen sichtbaren Stand jeder Figur.
import * as T from '../vendor/drei.js?v=2.0.1';
import { Bausatz, figurBauen, rezeptVon, sockel, teilModell } from './ruestung.js?v=2.0.1';
import { feldBauen, weltPos, hoehe, BX, BZ, R } from './feld.js?v=2.0.1';
import { fleckPatch } from './backen.js?v=2.0.1';
import { SPALTEN, REIHEN } from './regeln.js?v=2.0.1';

const MODELLE = ['King', 'Swat', 'Worker', 'Suit', 'Adventurer', 'Farmer', 'Hoodie', 'F_Witch', 'F_Medieval', 'F_Soldier'];
const bausatz = new Bausatz();
let bereit = false;
export const geladen = bausatz.laden(MODELLE, new URL('../modelle/figuren/', import.meta.url).href).then(() => { bereit = true; });
export const istBereit = () => bereit;

const TEAM = { a: '#D6CDB8', b: '#9A3F33' };
const LEISTE = { a: '#D9D0BD', b: '#B0473A' };

// ---------- Vorlagen: jede Kombination aus Charakter und Ausrüstung wird einmal gebaut und gebacken ----------
const vorlagen = new Map();
function vorlage(id, ausr = {}, unter) {
  const key = id + '|' + unter + '|' + JSON.stringify(ausr);
  if (!vorlagen.has(key)) {
    const rz = rezeptVon(id, ausr, unter), f = figurBauen(bausatz, rz);
    vorlagen.set(key, { wurzel: f.wurzel, clips: f.clips, rz });
  }
  return vorlagen.get(key);
}
function glanzTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), v = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.3, 'rgba(255,255,255,.55)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v; g.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
const GLANZ = glanzTextur();
function glanzSprite(farbe, gross = 0.5, staerke = 0.8) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: GLANZ, color: farbe, transparent: true, opacity: staerke, depthWrite: false, blending: T.AdditiveBlending }));
  s.scale.setScalar(gross); return s;
}

// ---------- Eine Miniatur ----------
class Figur {
  constructor({ id, ausr, unter, team }, erde) {
    const v = vorlage(id, ausr, unter);
    this.rz = v.rz; this.clips = v.clips; this.team = team;
    this.obj = T.skelettKlonen(v.wurzel);
    this.mats = []; this.alleMats = [];
    this.obj.traverse(o => { if (o.isSkinnedMesh) { const alt = o.material; o.material = alt.clone(); if (alt.userData.flecken) fleckPatch(o.material); this.alleMats.push(o.material); if (o.material.emissive) { o.material.emissive = new T.Color(0); this.mats.push(o.material); } } });
    const gluehen = []; this.obj.traverse(o => { if (o.name === 'glut' || o.name === 'muendung') gluehen.push(o); });
    for (const o of gluehen) if (o.name === 'glut') o.add(glanzSprite(o.userData.farbe || '#ff8a3c', 0.5, 0.75));
    this.muendung = gluehen.find(o => o.name === 'muendung') || null;
    this.obj.scale.setScalar(this.rz.groesse); this.obj.position.y = 0.085;
    this.gruppe = new T.Group();
    this.sockel = sockel(0.6, TEAM[team], erde);
    this.gruppe.add(this.sockel, this.obj);
    this.ring = new T.Mesh(new T.TorusGeometry(0.66, 0.025, 6, 40), new T.MeshBasicMaterial({ color: '#F2E6C8', transparent: true, opacity: 0.9, depthWrite: false }));
    this.ring.rotation.x = Math.PI / 2; this.ring.position.y = 0.05; this.ring.visible = false; this.gruppe.add(this.ring);
    this.mixer = new T.AnimationMixer(this.obj);
    this.aktionen = {}; this.basis = null; this.basisName = null; this.einmalBis = 0; this.nieder = false;
    this.blick = team === 'a' ? Math.PI : 0; this.obj.rotation.y = this.blick;
    this.weg = null; this.blitz = 0; this.leben = 1; this.max = 1;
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
    a.reset().setLoop(T.LoopOnce, 1); a.clampWhenFinished = false; a.timeScale = tempo; a.setEffectiveWeight(1).fadeIn(0.08).play();
    this.einmalAkt = a; this.einmalBis = a.getClip().duration / tempo;
    return this.einmalBis;
  }
  sterben() {
    if (this.nieder) return;
    this.mixer.stopAllAction(); this.basis = null; this.basisName = null; this.einmalAkt = null;
    const a = this.aktion('Death'); if (a) { a.reset().setLoop(T.LoopOnce, 1); a.clampWhenFinished = true; a.play(); }
    this.nieder = true;
  }
  aufstehen() {
    if (!this.nieder) return;
    this.nieder = false; this.mixer.stopAllAction(); this.basis = null; this.basisName = null;
    this.spiele(this.rz.anim.idle);
  }
  laufe(punkte, proFeld = 0.3) { this.weg = { punkte, t: 0, proFeld }; this.spiele('Run'); }
  update(dt) {
    if (this.weg) {
      const w = this.weg; w.t += dt / w.proFeld;
      const i = Math.min(w.punkte.length - 2, Math.floor(w.t)), f = Math.min(1, w.t - i);
      if (w.t >= w.punkte.length - 1) { this.gruppe.position.copy(w.punkte[w.punkte.length - 1]); this.weg = null; this.spiele(this.rz.anim.idle); }
      else {
        const a = w.punkte[i], b = w.punkte[i + 1];
        this.gruppe.position.lerpVectors(a, b, f);
        this.blick = Math.atan2(b.x - a.x, b.z - a.z);
      }
    }
    const d = Math.atan2(Math.sin(this.blick - this.obj.rotation.y), Math.cos(this.blick - this.obj.rotation.y));
    this.obj.rotation.y += d * Math.min(1, dt * 9);
    this.mixer.update(dt);
    if (this.einmalBis > 0) { this.einmalBis -= dt; if (this.einmalBis <= 0.12 && this.einmalAkt) { this.einmalAkt.fadeOut(0.15); this.einmalAkt = null; } }
    if (this.blitz > 0) { this.blitz -= dt; const v = Math.max(0, this.blitz) * 3; for (const m of this.mats) m.emissive.setRGB(v, v * 0.85, v * 0.75); }
  }
  entsorgen() { this.mixer.stopAllAction(); this.gruppe.removeFromParent(); for (const m of this.alleMats) m.dispose(); this.ring.geometry.dispose(); this.ring.material.dispose(); }
}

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
};

export class Buehne {
  constructor(canvas) {
    this.c = canvas;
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
    this.ray = new T.Raycaster(); this.ebene = new T.Plane(new T.Vector3(0, 1, 0), 0);
    this.markGruppe = new T.Group(); this.szene.add(this.markGruppe); this.markPool = [];
    this.gefecht = null; this.letzteZeit = 0; this.messung = { n: 0, t: 0, start: 0 };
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
      uniforms: { tDiffuse: { value: null }, aufl: { value: new T.Vector2(1, 1) }, zeit: { value: 0 } },
      vertexShader: vs,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 aufl; uniform float zeit; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = mix(vec3(l), c, 0.82);
        c *= mix(vec3(0.93, 0.98, 1.03), vec3(1.04, 1.0, 0.93), smoothstep(0.05, 0.6, l));
        c = (c - 0.5) * 1.07 + 0.5 + vec3(0.008, 0.01, 0.012);
        vec2 v = (vUv - 0.5) * vec2(1.05, 1.2); c *= clamp(1.0 - dot(v, v) * 0.6, 0.0, 1.0);
        c += (hash(vUv * aufl + fract(zeit)) - 0.5) * 0.028;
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
  layout() {
    if (!this.b || this.kinoModus) return;
    this.kamera.fov = 30;
    const Q = this.rand, frei = { x: Q.links, y: Q.oben, b: Math.max(50, this.b - Q.links - Q.rechts), h: Math.max(50, this.h - Q.oben - Q.unten) };
    const ziel = new T.Vector3(0, 0, 0.4), richtung = new T.Vector3(0, 0.92, 1).normalize();
    const ecken = [];
    for (const x of [-BX + 0.3, BX - 0.3]) for (const z of [-BZ + 0.3, BZ - 0.1]) for (const y of [0, 1.7]) ecken.push(new T.Vector3(x, y, z));
    this.kamera.aspect = this.b / this.h; this.kamera.clearViewOffset();
    const stellen = d => { this.kamera.position.copy(ziel).addScaledVector(richtung, d); this.kamera.lookAt(ziel); this.kamera.updateProjectionMatrix(); this.kamera.updateMatrixWorld(); };
    const rahmen = () => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const e of ecken) { const p = e.clone().project(this.kamera), sx = (p.x + 1) / 2 * this.b, sy = (1 - p.y) / 2 * this.h; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); } return { x0, x1, y0, y1 }; };
    let lo = 8, hi = 200;
    for (let k = 0; k < 28; k++) { const d = (lo + hi) / 2; stellen(d); const q = rahmen(); if (q.x1 - q.x0 <= frei.b && q.y1 - q.y0 <= frei.h) hi = d; else lo = d; }
    stellen(hi);
    this.szene.fog.near = hi + 4; this.szene.fog.far = hi + 38;
    const q = rahmen();
    this.kamera.setViewOffset(this.b, this.h, (q.x0 + q.x1) / 2 - (frei.x + frei.b / 2), (q.y0 + q.y1) / 2 - (frei.y + frei.h / 2), this.b, this.h);
    this.kamera.updateProjectionMatrix();
    const fokus = 1 - (frei.y + frei.h / 2) / this.h;
    this.tsH.uniforms.fokus.value = this.tsV.uniforms.fokus.value = fokus;
    this.tsH.uniforms.breite.value = this.tsV.uniforms.breite.value = Math.max(0.22, frei.h / this.h * 0.48);
    const [ax] = this.hexPos(0, 5), [bx] = this.hexPos(1, 5);
    this.s = Math.abs(bx - ax) / Math.sqrt(3);
  }
  bildschirm(x, y, z) { const p = new T.Vector3(x, y, z).project(this.kamera); return [(p.x + 1) / 2 * this.b, (1 - p.y) / 2 * this.h, p.z]; }
  hexPos(c, r, y = 0) { const [x, z] = weltPos(c, r); return this.bildschirm(x, this.feld.boden(c, r) + y, z); }
  welt(c, r) { const [x, z] = weltPos(c, r); return new T.Vector3(x, this.feld.boden(c, r), z); }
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
  figurUnter(sx, sy) {
    let best = null, bd = Infinity;
    for (const [n, f] of this.figuren) {
      const p = f.gruppe.position, [x, yf] = this.bildschirm(p.x, p.y, p.z), [, yk] = this.bildschirm(p.x, p.y + (f.nieder ? 0.4 : 1.9) * f.rz.groesse, p.z);
      if (sx < x - this.s * 0.55 || sx > x + this.s * 0.55 || sy < yk - 4 || sy > yf + this.s * 0.35) continue;
      const d = Math.abs(sx - x) + Math.abs(sy - (yf + yk) / 2) * 0.4 + (f.nieder ? 30 : 0);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  figurBildschirm(n, hoeheY = 2.1) { const f = this.figuren.get(n); if (!f) return null; const p = f.gruppe.position; return this.bildschirm(p.x, p.y + hoeheY * f.rz.groesse, p.z); }

  // ---------- Gefecht anzeigen ----------
  zeigeGefecht(g) {
    for (const f of this.figuren.values()) f.entsorgen();
    this.figuren.clear(); this.effekte.forEach(e => { e.o.removeFromParent(); }); this.effekte = []; this.zahlen = []; this.texte = [];
    this.gefecht = g;
    if (!g) return;
    // Modelle noch nicht da: Gelände schon zeigen, Figuren kommen nach dem Laden
    if (!bereit) { this.feld.gelaende(g.felder); geladen.then(() => { if (this.gefecht === g) this.zeigeGefecht(g); }); return; }
    this.feld.gelaende(g.felder);
    this.feld.wolken(g.felder);
    for (const f of g.figuren) {
      if (f.c < 0) continue;
      const fig = new Figur({ id: f.id, ausr: f.ausr, unter: f.unter, team: f.team }, this.feld.sockelErde);
      fig.gruppe.position.copy(this.welt(f.c, f.r));
      fig.leben = f.leben; fig.max = f.max; fig.c = f.c; fig.r = f.r;
      if (f.nieder) { fig.sterben(); fig.mixer.update(5); }
      this.szene.add(fig.gruppe); this.figuren.set(f.n, fig);
    }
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
      if (f.nieder && !fig.nieder) { fig.sterben(); fig.mixer.update(5); }
      if (!f.nieder && fig.nieder) fig.aufstehen();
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
        const punkte = e.weg.map(([c, r]) => this.welt(c, r));
        fig.laufe(punkte, e.gestossen ? 0.18 : 0.28); fig.c = e.weg[e.weg.length - 1][0]; fig.r = e.weg[e.weg.length - 1][1];
        return (punkte.length - 1) * (e.gestossen ? 0.18 : 0.28) + 0.05;
      }
      case 'angriff': {
        const ziel = F(e.an); if (!fig || !ziel) return 0.3;
        fig.blick = Math.atan2(ziel.gruppe.position.x - fig.gruppe.position.x, ziel.gruppe.position.z - fig.gruppe.position.z);
        if (!ziel.nieder) ziel.blick = Math.atan2(fig.gruppe.position.x - ziel.gruppe.position.x, fig.gruppe.position.z - ziel.gruppe.position.z);
        fig.einmal(e.nah ? fig.rz.anim.nah : fig.rz.anim.fern, e.nah ? 1.4 : 1.6);
        if (!e.nah) this.schuss(fig, ziel, e.erfolg, e.waffe);
        return 0.95;
      }
      case 'schaden': {
        if (!fig) return 0.2;
        fig.leben = Math.max(0, fig.leben - e.wert); fig.blitz = 0.2;
        const farbe = { brand: '#F5A04A', blutung: '#C0504A', gas: '#C9C060', seuche: '#9DB06A', draht: '#C8C2B6', magie: '#C9B8E8' }[e.quelle] || (e.krit ? '#FFD36E' : '#F1EBDD');
        this.zahl(pos(fig), '−' + e.wert, farbe, e.krit ? 1.35 : 1);
        if (e.quelle === 'nah' || e.quelle === 'fern' || e.quelle === 'granate') { this.funken(pos(fig).setY(fig.gruppe.position.y + 1.1), e.krit ? '#FFD36E' : '#E8D9BE', e.krit ? 12 : 6, 2); if (fig.leben > 0) fig.einmal('HitRecieve', 1.5); }
        if (e.quelle === 'brand') this.funken(pos(fig).setY(fig.gruppe.position.y + 0.6), '#FF8A3C', 8, 1.2, -1);
        return 0.35;
      }
      case 'heilung': if (fig) { fig.leben = Math.min(fig.max, fig.leben + e.wert); this.zahl(pos(fig), '+' + e.wert, '#9ED68A', 1); this.funken(pos(fig).setY(fig.gruppe.position.y + 0.3), '#9ED68A', 8, 1, -1.5); } return 0.35;
      case 'nieder': if (fig) { fig.sterben(); fig.ring.visible = false; fig.leben = 0; this.text(pos(fig), 'niedergestreckt', '#D0B9A2'); } return 0.8;
      case 'aufstehen': if (fig) { fig.aufstehen(); fig.leben = e.wert; this.text(pos(fig), 'steht wieder auf', '#9ED68A'); this.ringEffekt(pos(fig), '#9ED68A', 1.2, 0.7); } return 0.6;
      case 'takt': if (fig) { fig.leben = 1; this.text(pos(fig), 'Der Takt hält ihn auf den Beinen', '#E8D9BE'); } return 0.7;
      case 'faehigkeit': {
        if (fig) {
          this.text(pos(fig), e.name, '#E8D9BE', true);
          if (e.an != null && F(e.an)) { const z = F(e.an); fig.blick = Math.atan2(z.gruppe.position.x - fig.gruppe.position.x, z.gruppe.position.z - fig.gruppe.position.z); }
          else if (e.feld) this.blickeZu(e.n, e.feld[0], e.feld[1]);
          const nahart = ['durchschlag', 'amputation', 'blutung_hieb', 'stoss', 'stehlen', 'doppel', 'hieb_plus', 'schuss_gezielt', 'nieten', 'flaeche_fern', 'schuss_nah', 'attacke'];
          const fa = g?.figuren[e.n]?.def.faehigkeit;
          if (!fa || !nahart.includes(fa.art)) { fig.einmal(fig.rz.anim.zauber, 1.2); this.ringEffekt(pos(fig), '#D8C69A', 2.2, 0.7); }
        }
        return 0.7;
      }
      case 'hilfs': if (fig) { this.text(pos(fig), e.name, '#E8D9BE', true); fig.einmal(e.feld ? 'Punch_Right' : 'Interact', 1.3); if (e.feld) this.blickeZu(e.n, e.feld[0], e.feld[1]); } return 0.6;
      case 'explosion': { const p = this.welt(e.c, e.r).setY(this.feld.boden(e.c, e.r) + 0.4); this.funken(p, '#FFB15A', 22, 3.2); this.funken(p, '#6E6A62', 14, 1.6, 1); this.ringEffekt(p, '#FF9A4A', 2.6, 0.6); this.blitzLicht(p, '#FFB066', 12, 0.25); return 0.5; }
      case 'feuer': for (const [c, r] of e.felder) { const p = this.welt(c, r).setY(this.feld.boden(c, r) + 0.3); this.funken(p, '#FF8A3C', 8, 1.6, -1); } this.blitzLicht(this.welt(...e.felder[0]), '#FF8A3C', 8, 0.4); return 0.6;
      case 'gas': case 'rauch': case 'rundenende': if (g) this.feld.wolken(g.felder); return e.art === 'rundenende' ? 0.2 : 0.4;
      case 'mauer': this.feld.mauer(e.c, e.r); this.funken(this.welt(e.c, e.r).setY(0.5), '#A39E92', 12, 1.5); return 0.5;
      case 'kristall': this.feld.kristallWeg(e.c, e.r); if (fig) this.text(pos(fig), 'Blutstein geborgen', '#E06A5A'); return 0.5;
      case 'kristallFall': for (const [c, r] of e.felder) this.feld.kristallHin(c, r); return 0.2;
      case 'zustand': if (fig) { const t = { brand: 'brennt', blutung: 'blutet', seuche: 'Seuche', traenen: 'Tränengas', verwirrt: 'eingeschüchtert', genietet: 'festgenietet', gepfaendet: 'gepfändet', bestohlen: 'bestohlen' }[e.z] || e.z; this.text(pos(fig), t, '#D8B48A'); } return 0.25;
      case 'text': if (fig) this.text(pos(fig), e.text, '#E8D9BE'); return 0.4;
      case 'wurf': return 0.7;
      case 'wirbel': if (fig) { fig.einmal('Sword_Slash', 1.6); this.ringEffekt(pos(fig), '#D8C69A', 2.6, 0.6); } return 0.5;
      default: return 0;
    }
  }
  schuss(von, an, treffer, waffe) {
    const start = von.muendung ? von.muendung.getWorldPosition(new T.Vector3()) : von.gruppe.position.clone().setY(von.gruppe.position.y + 1.3);
    const ziel = an.gruppe.position.clone().setY(an.gruppe.position.y + (treffer ? 1.1 : 1.6)).add(new T.Vector3(treffer ? 0 : (Math.random() - 0.5) * 1.4, 0, treffer ? 0 : (Math.random() - 0.5) * 1.4));
    const art = { gaswerfer: 'gas', flammenwerfer: 'feuer', giesskelle: 'feuer' }[waffe] || 'kugel';
    const verzug = 0.28;
    this.effekte.push({ art: 'schuss', t: -verzug, dauer: 0.22, start, ziel, typ: art, o: new T.Group() });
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
          if (e.typ === 'kugel') { this.partikel(e.start, '#FFD9A0', new T.Vector3(), 0.12, 0.7); this.blitzLicht(e.start, '#FFC07A', 5, 0.12); }
          e.o = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.9, 4), new T.MeshBasicMaterial({ color: e.typ === 'gas' ? '#D8D070' : e.typ === 'feuer' ? '#FF8A3C' : '#FFE2B0', transparent: true }));
          this.szene.add(e.o);
        }
        const p = Math.min(1, e.t / e.dauer), d = e.ziel.clone().sub(e.start);
        e.o.position.copy(e.start).addScaledVector(d, p);
        e.o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
        if (e.typ !== 'kugel' && Math.random() < 0.7) this.partikel(e.o.position, e.typ === 'gas' ? '#C9C060' : '#FF8A3C', new T.Vector3(0, 0.3, 0), 0.4, 0.45);
        if (p >= 1) { e.o.removeFromParent(); e.o.geometry.dispose(); e.o.material.dispose(); return false; }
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
  markierungen(liste) {
    let i = 0;
    for (const [art, c, r] of liste) {
      const a = MARK_ART[art]; if (!a) continue;
      let m = this.markPool[i];
      if (!m) { m = new T.Mesh(HEX_FLAECHE, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.renderOrder = 2; this.markGruppe.add(m); this.markPool.push(m); }
      m.geometry = a.geo; m.material.color.set(a.farbe); m.material.opacity = a.alpha;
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
    for (const f of this.figuren.values()) { f.update(dt); if (sicht.aktiv === undefined) continue; }
    for (const [n, f] of this.figuren) f.ring.visible = sicht.aktiv === n;
    this.markierungen(sicht.markierungen || []);
    this.effekteBewegen(dt);
    this.abschluss.uniforms.zeit.value = zeit;
    if (sicht.ohne3d) { this.r.clear(); } else this.komp.render();
    this.messen(dt);
    if (!bereit) { this.ladeText(); return; }
    if (sicht.leisten !== false && !this.kinoModus) for (const [n, f] of this.figuren) if (!f.nieder) this.leiste(n, f, sicht);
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
  leiste(n, f, sicht) {
    const g = this.g, p = f.gruppe.position, [x, y] = this.bildschirm(p.x, p.y + 2.05 * f.rz.groesse, p.z);
    const bw = Math.max(26, Math.min(46, this.s * 0.95));
    const fertig = sicht.fertig?.has?.(n);
    g.globalAlpha = fertig ? 0.55 : 1;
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
let pr = null;
const portraetCache = new Map(), warteschlange = [];
// Porträts: groß gerendert und zwischengespeichert. nah = Brustbild statt ganzer Figur.
function portraetBild(id, ausr, unter, team = 'a', nah = false) {
  const key = id + '|' + unter + '|' + JSON.stringify(ausr) + team + (nah ? '|nah' : '');
  if (portraetCache.has(key)) return portraetCache.get(key);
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
  portraetCache.set(key, bild);
  return bild;
}
function portraetMalen(canvas, id, ausr, unter, team, nah) {
  const bild = portraetBild(id, ausr, unter, team, nah), dpr = Math.min(2, window.devicePixelRatio || 1), b = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
  canvas.width = Math.round(b * dpr); canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d'), sk = nah ? Math.max(canvas.width / bild.width, canvas.height / bild.height) : Math.min(canvas.width / bild.width, canvas.height / bild.height);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bild, (canvas.width - bild.width * sk) / 2, nah ? (canvas.height - bild.height * sk) / 2 : canvas.height - bild.height * sk, bild.width * sk, bild.height * sk);
}
export function portraet(canvas, id, ausr = {}, unter, team = 'a', nah = false) {
  if (!id) return;
  if (bereit) { portraetMalen(canvas, id, ausr, unter, team, nah); return; }
  warteschlange.push([canvas, id, ausr, unter, team, nah]);
}

// ---------- Vitrine: eine einzelne Figur groß, beleuchtet, langsam drehend, mit der Maus drehbar ----------
export class Vitrine {
  constructor(canvas) {
    this.c = canvas;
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
    canvas.addEventListener('pointerdown', e => { this.ziehen = { x: e.clientX, d: this.dreh }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (this.ziehen) this.dreh = this.ziehen.d + (e.clientX - this.ziehen.x) * 0.012; });
    canvas.addEventListener('pointerup', () => { this.ziehen = null; });
  }
  zeige(id, ausr, unter, team = 'a') {
    const schluessel = id + '|' + unter + '|' + JSON.stringify(ausr);
    if (schluessel === this.schluessel) return;
    this.schluessel = schluessel;
    const bauen = () => {
      if (this.schluessel !== schluessel) return;
      if (this.fig) { this.fig.entsorgen(); this.fig = null; }
      const f = new Figur({ id, ausr, unter, team }, this.erde);
      f.sockel.visible = false; f.obj.position.y = 0;
      f.obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
      this.szene.add(f.gruppe); this.fig = f;
      f.mixer.update(Math.random() * 2);
      this.auftritt = 0;
    };
    if (bereit) bauen(); else geladen.then(bauen);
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
      if (!this.ziehen) this.dreh += dt * 0.12;
      f.blick = 0.35 + Math.sin(this.dreh) * 0.7; f.obj.rotation.y = f.blick;
      f.mixer.update(dt);
      this.auftritt = Math.min(1, (this.auftritt || 0) + dt * 2.5);
      f.gruppe.position.y = (1 - this.auftritt) * -0.25;
      // Figur samt Sockel genau in die Mitte und ganz ins Bild: Höhe von −0,12 bis Kopf, Breite des Sockels
      const g = f.rz.groesse || 1, tan = Math.tan(T.MathUtils.degToRad(this.kam.fov / 2)), asp = b / h;
      const oben = 2.0 * g, unten = -0.16, mitte = (oben + unten) / 2, halb = (oben - unten) / 2 + 0.08;
      const abst = Math.max(halb / tan, 0.72 / (tan * asp));
      this.kam.aspect = asp; this.kam.position.set(0, mitte + abst * 0.12, abst); this.kam.lookAt(0, mitte, 0); this.kam.updateProjectionMatrix();
    }
    this.r.render(this.szene, this.kam);
  }
}
geladen.then(() => { for (const [c, ...rest] of warteschlange.splice(0)) if (c.isConnected) portraetMalen(c, ...rest); });

// ---------- Symbole für Ausrüstung: das Teil selbst, schräg gerendert ----------
const teilCache = new Map();
let tr = null;
export function teilBild(id) {
  if (teilCache.has(id)) return teilCache.get(id);
  const modell = teilModell(id);
  if (!modell) { teilCache.set(id, null); return null; }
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
  const url = tr.c.toDataURL('image/png');
  tr.szene.remove(aussen);
  aussen.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  teilCache.set(id, url);
  return url;
}
