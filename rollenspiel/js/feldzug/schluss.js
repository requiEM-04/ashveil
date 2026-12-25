// Schlussbild eines Akts: die Kamera steigt auf (Akt 1 über dem Lager, Akt 2 über dem Bach der alten Quelle), dazu Zeile für Zeile, was der
// Held entschieden hat. Leertaste oder Klick zeigt gleich alles, danach geht es weiter. Man bleibt auf der Insel und kann weiterspielen.
import * as T from 'drei';

const DAUER = 26, TAKT = 2.3;   // s Fahrt, s je Zeile
const weich = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };

export class Schluss {
  // von, bis: [Ort der Kamera, Punkt, auf den sie sieht]
  constructor(k, { von, bis }) {
    Object.assign(this, { k, von, bis }); this.an = false; this.t = 0; this.w = 0; this.p = new T.Vector3(); this.z = new T.Vector3(); this.q = new T.Quaternion(); this.m = new T.Matrix4();
    const F = this.f = el('div'); F.id = 'schluss'; F.hidden = true; F.setAttribute('role', 'dialog'); document.body.append(F);
    F.addEventListener('click', () => this.weiter()); addEventListener('keydown', e => { if (this.an && !e.repeat && ['Space', 'Enter', 'NumpadEnter', 'KeyG', 'KeyE'].includes(e.code)) { e.preventDefault(); this.weiter(); } });
  }
  zeigen({ ort, titel, zeilen, ende }) {
    if (this.an) return; this.an = true; this.t = 0; this.alle = false;
    const l = [el('p', 'sl-ort', ort), el('h2', '', titel), ...zeilen.map(z => el('p', 'sl-zeile', z)), el('p', 'sl-bilanz', (this.k.dienste.bilanz?.() || []).join(' · ')), el('p', 'sl-ende', ende)];
    l.forEach((e, i) => { e.style.animationDelay = (0.9 + i * TAKT * (i > 1 ? 1 : 0.6)) + 's'; }); this.fertig = 0.9 + l.length * TAKT;
    this.f.classList.remove('alle'); this.f.replaceChildren(el('div', 'sl-blatt'), el('p', 'sl-weiter', globalThis.HANDY?.an ? 'Tippen' : 'Leertaste')); this.f.firstChild.append(...l);
    this.tafel = this.k.tafeln.auf({ el: this.f, beiZu: () => { this.an = false; document.body.classList.remove('im-gespraech', 'im-schluss'); } });
    document.body.classList.add('im-gespraech', 'im-schluss');
  }
  weiter() { if (!this.an || this.t < 0.6) return; if (!this.alle && this.t < this.fertig) { this.alle = true; this.f.classList.add('alle'); return; } this.tafel.zu(); }
  kamera(dt) {
    this.w = Math.max(0, Math.min(1, this.w + (this.an ? dt / 1.6 : -dt / 0.9))); if (this.w <= 0) return;
    this.t += dt; const u = weich(this.t / DAUER), K = this.k.kam.k;
    this.p.lerpVectors(this.von[0], this.bis[0], u); this.z.lerpVectors(this.von[1], this.bis[1], u);
    this.q.setFromRotationMatrix(this.m.lookAt(this.p, this.z, K.up)); const w = weich(this.w); K.position.lerp(this.p, w); K.quaternion.slerp(this.q, w); K.updateMatrixWorld();
  }
}
