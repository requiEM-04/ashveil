// Wind-Streifen am Bildrand beim Rennen und im Flug (Bewegung nach Reel 192, Rückmeldung 10.12.).
// Dünne, blasse Aschestreifen ziehen vom Rand nach außen, nie in der Bildmitte. Stärke 0…1 kommt von der Kamera
// (tempoSicht: hängt schon am Wackel-Regler und ist beim Zielen 0). Eigene 2D-Ebene über dem Spiel, halbe Auflösung.
export class Windstreifen {
  constructor() {
    const c = this.c = document.createElement('canvas');
    c.id = 'windstreifen'; c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '3' });
    document.body.appendChild(c);
    this.g = c.getContext('2d');
    this.liste = []; this.rest = 0; this.leer = true;
  }
  bild(dt, st) {
    const c = this.c, g = this.g;
    const w = Math.max(1, Math.round(innerWidth / 2)), h = Math.max(1, Math.round(innerHeight / 2));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    if (st < 0.04 && !this.liste.length) { if (!this.leer) { g.clearRect(0, 0, w, h); this.leer = true; } return; }
    this.leer = false;
    g.clearRect(0, 0, w, h);
    // neue Streifen: je nach Stärke bis 34 je Sekunde
    this.rest += dt * 34 * st;
    // Lage auf einer Ellipse wie das Bild (r = 1 ist der Bildrand), Streifen ziehen nach außen
    const mx = w / 2, my = h / 2;
    while (this.rest >= 1) {
      this.rest -= 1;
      const a = Math.random() * Math.PI * 2;
      this.liste.push({ a, r: 0.55 + Math.random() * 0.22, v: 0.7 + Math.random() * 0.6, l: 0.1 + Math.random() * 0.1, t: 0, d: 0.28 + Math.random() * 0.2, k: 0.5 + Math.random() * 0.5 });
    }
    g.lineCap = 'round';
    for (const s of this.liste) {
      s.t += dt; s.r += s.v * dt;
      const u = s.t / s.d, deck = Math.sin(Math.min(1, u) * Math.PI) * 0.32 * s.k * Math.max(st, 0.3);
      const cx = Math.cos(s.a), cy = Math.sin(s.a);
      g.strokeStyle = `rgba(214, 206, 196, ${deck.toFixed(3)})`;
      g.lineWidth = 0.6 + s.k * 0.8;
      g.beginPath(); g.moveTo(mx + cx * s.r * mx, my + cy * s.r * my); g.lineTo(mx + cx * (s.r + s.l) * mx, my + cy * (s.r + s.l) * my); g.stroke();
    }
    this.liste = this.liste.filter(s => s.t < s.d);
  }
}
