// Blitzfiguren am Boden: verästelte Brandspuren wie nach echtem Blitzeinschlag (Lichtenberg-Muster).
// Rot-Kanal der Textur = Ruß (dunkle Spur, bleibt), Grün = glühender Kern (leuchtet in der Element-Farbe und klingt ab).
// Muster werden einmal auf Canvas gemalt (6 Varianten) und wiederverwendet; je Fleck nur Uniforms.
import * as T from 'drei';
const { Fn, uniform, texture, uv, vec4, vec3, float, clamp, smoothstep, pow } = T.TSL;

function malen(N, saat) {
  let s = saat * 9301 + 49297; const zuf = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
  const M = N / 2, R = N * 0.47;
  // Brandkern in der Mitte
  const rg = g.createRadialGradient(M, M, 0, M, M, N * 0.13); rg.addColorStop(0, 'rgba(255,150,0,1)'); rg.addColorStop(0.5, 'rgba(200,40,0,0.7)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, N, N);
  const aeste = [];
  const ast = (x, y, w, br, laenge, tiefe) => {
    const pts = [[x, y]]; let a = w, l = 0;
    while (l < laenge) {
      const sch = N * (0.008 + zuf() * 0.012);
      a += (zuf() - 0.5) * 1.1; x += Math.cos(a) * sch; y += Math.sin(a) * sch; l += sch; pts.push([x, y]);
      if (Math.hypot(x - M, y - M) > R) break;
      if (tiefe < 4 && zuf() < 0.07) ast(x, y, a + (zuf() < 0.5 ? -1 : 1) * (0.4 + zuf() * 0.6), br * 0.6, (laenge - l) * (0.4 + zuf() * 0.4), tiefe + 1);
    }
    aeste.push({ pts, br });
  };
  const n = 6 + Math.floor(zuf() * 4);
  for (let i = 0; i < n; i++) { const w = (i / n) * Math.PI * 2 + zuf() * 0.6; ast(M + Math.cos(w) * N * 0.03, M + Math.sin(w) * N * 0.03, w, N * (0.012 + zuf() * 0.008), R * (0.55 + zuf() * 0.45), 0); }
  const zeichne = (farbe, faktor, blur) => {
    g.shadowColor = farbe; g.shadowBlur = blur; g.strokeStyle = farbe;
    for (const A of aeste) for (let i = 1; i < A.pts.length; i++) {
      const u = i / A.pts.length; g.lineWidth = Math.max(0.6, A.br * faktor * (1 - u * 0.75));
      g.beginPath(); g.moveTo(...A.pts[i - 1]); g.lineTo(...A.pts[i]); g.stroke();
    }
  };
  zeichne('rgba(255,0,0,0.55)', 3.2, N * 0.012);   // Ruß: breit und weich
  zeichne('rgba(0,255,0,0.9)', 0.8, N * 0.004);    // Kern: schmal, hell
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export class Blitzfiguren {
  constructor(szene, n = 10, N = 512) {
    this.texturen = Array.from({ length: 6 }, (_, i) => malen(N, i + 1));
    this.U = { farbe: uniform(new T.Color('#7a2cff')), kern: uniform(new T.Color(3.2, 2.2, 6)) };
    this.liste = Array.from({ length: n }, () => {
      const U = { glut: uniform(0), deck: uniform(0), map: texture(this.texturen[0]) };
      const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4 });
      m.toneMapped = false; m.blending = T.CustomBlending; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor;
      m.colorNode = Fn(() => {
        const t = U.map.sample(uv());
        const russ = clamp(t.r, 0, 1), kern = clamp(t.g, 0, 1);
        // Glut: Kern in Element-Farbe, die hellsten Linien fast weiß; Ruß deckt den Boden ab
        const g = vec3(this.U.farbe).mul(kern.mul(1.6).add(russ.mul(0.25))).add(vec3(this.U.kern).mul(pow(kern, 3.0).mul(0.5))).mul(U.glut);
        const a = russ.mul(0.8).add(kern.mul(0.2)).mul(U.deck);
        return vec4(g.add(vec3(0.0)), a);
      })();
      const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), m); mesh.rotation.x = -Math.PI / 2; mesh.visible = false; mesh.renderOrder = 5; szene.add(mesh);
      return { mesh, U, frei: true };
    });
  }
  // p: Mitte am Boden, radius in m, dauer: wie lange die Spur bleibt, glut/glutDauer: Nachglühen
  setzen(o) {
    const f = this.liste.find(x => x.frei) || this.liste.reduce((a, b) => (a.t > b.t ? a : b));
    f.frei = false; f.t = 0; f.o = { radius: 1.5, dauer: 8, glut: 1, glutDauer: 1.6, ...o };
    f.U.map.value = this.texturen[Math.floor(Math.random() * this.texturen.length)];
    f.mesh.position.set(o.p.x, (o.p.y ?? 0) + 0.015, o.p.z); f.mesh.rotation.z = Math.random() * Math.PI * 2;
    f.mesh.scale.setScalar(f.o.radius * 2); f.mesh.visible = true;
    return f;
  }
  schritt(dt) {
    for (const f of this.liste) {
      if (f.frei) continue;
      f.t += dt; const o = f.o;
      const ein = Math.min(1, f.t / 0.05);
      f.U.glut.value = o.glut * ein * Math.exp(-f.t / Math.max(0.05, o.glutDauer) * 2.2) * (0.85 + 0.15 * Math.sin(f.t * 60));
      f.U.deck.value = ein * (1 - Math.max(0, (f.t - o.dauer + 1.5) / 1.5));
      if (f.t > o.dauer) { f.frei = true; f.mesh.visible = false; }
    }
  }
  leeren() { for (const f of this.liste) { f.frei = true; f.mesh.visible = false; } }
}
