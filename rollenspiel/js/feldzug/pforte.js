// Die Steinplatte in der Pforte zur Krypta (Insel 3): zu, bis der Held die Zeichen kennt oder liest, dann sinkt sie in den Boden.
// Jeder Spieler hat seine eigene Platte. Maße aus marker.pforteStein { p: [x, Fußhöhe, z], b, h, blick }, sonst die der jetzigen Pforte.
import * as T from 'drei';
import { festerQuader } from '../physik.js?v=n0.119';

const MASSE = { p: [-107.5, 13.95, -67.86], b: 1.9, h: 2.8, blick: 0 }, DICKE = 0.3, SINKEN = 2.4;

// Eingeritzte Zeichen: dunkle Rille, darunter ein heller Grat. Bewusst abstrakt (Striche, Kreise), die Bedeutung legt Toto fest
function zeichenBild() {
  const c = document.createElement('canvas'); c.width = 384; c.height = 512; const x = c.getContext('2d'); x.lineCap = 'round';
  const kreis = (a, b, r) => { x.moveTo(a + r, b); x.arc(a, b, r, 0, Math.PI * 2); }, strich = (a, b, e, f) => { x.moveTo(a, b); x.lineTo(e, f); };
  const formen = [
    () => { strich(118, 96, 112, 168); strich(140, 94, 136, 170); kreis(196, 132, 27); },
    () => { kreis(268, 128, 22); strich(268, 84, 268, 176); },
    () => { strich(96, 236, 146, 300); strich(146, 236, 96, 300); strich(121, 224, 121, 312); },
    () => { kreis(200, 268, 38); kreis(200, 268, 13); },
    () => { strich(262, 236, 262, 304); strich(262, 236, 298, 262); strich(262, 270, 298, 296); },
    () => { strich(104, 372, 160, 372); strich(108, 394, 156, 394); strich(132, 350, 132, 420); },
    () => { kreis(214, 384, 24); strich(190, 420, 238, 348); },
    () => { strich(272, 352, 286, 420); strich(300, 352, 286, 420); },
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
  oeffnen(sofort = false) { if (this.t >= 0) return; this.t = sofort ? SINKEN : 0; this.fest.setEnabled(false); }
  bild(dt) {
    if (this.t < 0 || !this.g.visible) return;
    this.t += dt; const u = Math.min(1, this.t / SINKEN), w = u * u * (3 - 2 * u); this.g.position.y = this.y - w * (this.h + 0.1);
    if (u >= 1) this.g.visible = false;
  }
}
