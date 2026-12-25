// Die Steinplatte in der Pforte zur Krypta (Insel 3): zu, bis der Held die Zeichen kennt oder liest, dann sinkt sie in den Boden.
// Jeder Spieler hat seine eigene Platte. Maße aus marker.pforteStein { p: [x, Fußhöhe, z], b, h, blick }, sonst die der jetzigen Pforte.
import * as T from 'drei';
import { festerQuader } from '../physik.js?v=n0.127';
import { spiele } from '../kampf/toene_datei.js?v=n0.127';

const MASSE = { p: [-107.5, 13.95, -67.86], b: 1.9, h: 2.8, blick: 0 }, DICKE = 0.3, SINKEN = 2.4;

// Eingeritztes Siegel aus Ringen, Bögen, Punkten und Kerben: bewusst keine Runen und keine Buchstaben, die Bedeutung ist noch offen
function zeichenBild() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 512; const x = c.getContext('2d'); x.lineCap = 'round';
  const M = 192, N = 236, bogen = (a, b, r, von = 0, bis = Math.PI * 2) => { x.moveTo(a + r * Math.cos(von), b + r * Math.sin(von)); x.arc(a, b, r, von, bis); }, strich = (a, b, e, f) => { x.moveTo(a, b); x.lineTo(e, f); };
  const formen = [
    () => { bogen(M, N, 164, 0.12, 3.02); bogen(M, N, 164, 3.3, 6.12); bogen(M, N, 148); },
    () => { bogen(M + 12, N, 36); strich(M - 46, N - 40, M - 48, N + 38); strich(M - 66, N - 36, M - 67, N + 42); },   // zwei Striche und ein Kreis
    () => { bogen(M, N, 100, 3.75, 5.67); bogen(M, N, 116, 3.95, 5.47); bogen(M, N, 100, 0.62, 2.52); bogen(M, N, 116, 0.82, 2.32); },
    () => { for (const w of [0, 0.22, -0.22]) for (const s of [0, Math.PI]) bogen(M + 122 * Math.cos(w + s), N + 122 * Math.sin(w + s), 4); },
    () => { for (let i = 0; i < 7; i++) strich(M - 78 + i * 26, 434 + (i % 2) * 5, M - 80 + i * 26, 470 - (i % 3) * 7); },
  ];
  for (const [dx, dy, farbe, dicke] of [[1.5, 3, 'rgba(188,196,190,.34)', 7], [0, 0, 'rgba(6,8,8,.88)', 6.5]]) { x.save(); x.translate(dx, dy); x.strokeStyle = farbe; x.lineWidth = dicke; for (const f of formen) { x.beginPath(); f(); x.stroke(); } x.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class Pforte {
  constructor(k) {
    const m = { ...MASSE, ...k.marker.pforteStein }; this.h = m.h; this.t = -1;
    let stoff = null; k.gruppe?.traverse(o => { if (!stoff && o.isMesh && o.material?.name === 'stein') stoff = o.material; });
    const G = this.g = new T.Group(); G.name = 'pforteStein'; G.position.set(m.p[0], m.p[1], m.p[2]); G.rotation.y = m.blick;
    const platte = new T.Mesh(new T.BoxGeometry(m.b, m.h, DICKE), stoff || new T.MeshStandardMaterial({ color: 0x4a4d4b, roughness: 0.95 }));
    platte.position.y = m.h / 2; platte.receiveShadow = true;
    const bild = zeichenBild(), rillen = new T.Mesh(new T.PlaneGeometry(1.35, 1.8), new T.MeshStandardMaterial({ map: bild, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    rillen.position.set(0, 1.4, DICKE / 2 + 0.004); G.add(platte, rillen); (k.gruppe || k.grafik.szene).add(G);
    this.y = m.p[1]; this.fest = festerQuader(k.welt, { x: m.p[0], y: m.p[1] + m.h / 2, z: m.p[2] }, { x: m.b / 2, y: m.h / 2, z: DICKE / 2 }, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), m.blick));
  }
  mitte() { const p = this.g.position; return new T.Vector3(p.x, this.y + 1.55, p.z); }
  // ton: 1 normal, 0 lautlos (mit Ilkas Zeichen), darüber lauter (falsches Zeichen: alle darin hören es)
  oeffnen(ton = 1, sofort = false) { if (this.t >= 0) return; this.t = sofort ? SINKEN : 0; this.fest.setEnabled(false); if (ton && !sofort) spiele('steinplatte', { p: this.mitte(), pegel: ton }); }
  bild(dt) {
    if (this.t < 0 || !this.g.visible) return;
    this.t += dt; const u = Math.min(1, this.t / SINKEN), w = u * u * (3 - 2 * u); this.g.position.y = this.y - w * (this.h + 0.1);
    if (u >= 1) this.g.visible = false;
  }
}
