// Blutstein als echtes 3D-Stück: facettierte Kristalle mit innerem Glühen, Herzschlag-Puls, langsam drehend.
// Ein eigener kleiner Renderer, der nur lebt, solange der Moment zu sehen ist (weg() gibt alles frei).
import * as T from '../vendor/drei.js?v=2.13.0';

// Sechskantiger Kristall mit Spitze, als Drehkörper
function kristall(r0, hoch, spitze) {
  return new T.LatheGeometry([new T.Vector2(0, -0.12 * hoch), new T.Vector2(r0 * 0.82, 0), new T.Vector2(r0, hoch * 0.55), new T.Vector2(r0 * 0.9, hoch), new T.Vector2(0, hoch + spitze)], 6);
}

export class Blutstein {
  // menge: 1 = ein Stein mit kleinen Splittern, 2–3 = größere Gruppe
  constructor(canvas, { menge = 1 } = {}) {
    this.c = canvas; this.t = 0; this.an = true;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(canvas.clientWidth, canvas.clientHeight, false);
    r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.25; r.setClearColor(0, 0);
    const s = this.s = new T.Scene();
    this.pmrem = new T.PMREMGenerator(r);
    s.environment = this.pmrem.fromScene(new T.RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.45;
    const kam = this.kam = new T.PerspectiveCamera(28, canvas.clientWidth / Math.max(1, canvas.clientHeight), 0.1, 50);
    kam.position.set(0, 0.55, 4.4); kam.lookAt(0, 0.45, 0);
    // Warmes Hauptlicht, kühler Teal-Rand von hinten, rotes Glühen von innen
    const l = new T.DirectionalLight('#ffd9b0', 2.4); l.position.set(-2, 3, 3); s.add(l);
    const rand = new T.DirectionalLight('#6fd0bd', 2.2); rand.position.set(2.5, 1.5, -3); s.add(rand);
    this.innen = new T.PointLight('#ff3a2a', 9, 3.5, 1.6); this.innen.position.set(0, 0.5, 0.15); s.add(this.innen);
    this.mat = new T.MeshPhysicalMaterial({ color: '#7d0f1a', emissive: '#5a0710', emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true, transparent: true, opacity: 0.94, sheen: 0.4, sheenColor: new T.Color('#ff6a50') });
    this.kern = new T.MeshBasicMaterial({ color: '#ff5a40', transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false });
    const g = this.g = new T.Group(); s.add(g);
    const stueck = (r0, h, sp, x, z, rz, rx) => {
      const k = new T.Mesh(kristall(r0, h, sp), this.mat); k.position.set(x, 0, z); k.rotation.set(rx, 0, rz); g.add(k);
      const kk = new T.Mesh(kristall(r0 * 0.45, h * 0.8, sp * 0.6), this.kern); kk.position.copy(k.position); kk.rotation.copy(k.rotation); kk.position.y += h * 0.08; g.add(kk);
    };
    stueck(0.26, 0.95, 0.38, 0, 0, 0.04, 0.05);
    stueck(0.15, 0.52, 0.22, -0.3, 0.1, 0.5, 0.1); stueck(0.13, 0.42, 0.2, 0.3, 0.05, -0.55, -0.05); stueck(0.09, 0.26, 0.12, 0.12, 0.28, -0.25, 0.5);
    if (menge > 1) stueck(0.11, 0.34, 0.16, -0.18, -0.25, 0.3, -0.5);
    if (menge > 2) stueck(0.12, 0.46, 0.18, 0.34, -0.22, -0.35, -0.35);
    g.position.y = 0.05;
    this.bild(0);
  }
  // Auftritt: der Stein steigt aus der Tiefe und wächst (0..1)
  bild(dt) {
    this.t += dt;
    const t = this.t, auf = Math.min(1, t / 0.9), e = 1 - (1 - auf) ** 3;
    const p = t % 1.6, schlag = Math.exp(-((p - 0.05) ** 2) * 90) + 0.6 * Math.exp(-((p - 0.32) ** 2) * 90);
    this.g.rotation.y = 0.6 + t * 0.35; this.g.position.y = 0.05 + Math.sin(t * 1.3) * 0.04 - (1 - e) * 0.8;
    this.g.scale.setScalar(0.4 + 0.6 * e);
    this.mat.emissiveIntensity = 0.55 + schlag * 0.9; this.innen.intensity = 8 + schlag * 10; this.kern.opacity = 0.45 + schlag * 0.4;
    this.r.render(this.s, this.kam);
  }
  // Standbild als Bild-Adresse (für den Flug in den Vorrat): direkt nach dem Zeichnen auslesen
  bildUrl() { this.r.render(this.s, this.kam); return this.c.toDataURL(); }
  laufen() {
    let vorher = performance.now();
    const schritt = jetzt => { if (!this.an) return; const dt = Math.min(0.05, (jetzt - vorher) / 1000); vorher = jetzt; this.bild(dt); this.raf = requestAnimationFrame(schritt); };
    this.raf = requestAnimationFrame(schritt);
    return this;
  }
  weg() {
    this.an = false; cancelAnimationFrame(this.raf);
    this.s.traverse(o => { o.geometry?.dispose(); });
    this.mat.dispose(); this.kern.dispose(); this.s.environment?.dispose(); this.pmrem.dispose();
    this.r.dispose(); this.r.forceContextLoss();
  }
}
