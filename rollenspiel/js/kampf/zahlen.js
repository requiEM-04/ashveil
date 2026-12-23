// Schadenszahlen über dem Treffer: springen auf, steigen, verblassen. Farbe nach Höhe, kritische und hohe Treffer rot und größer.
// Als HTML über dem Bild (scharf in jeder Auflösung), jedes Bild an den Punkt in der Welt projiziert.
import * as T from 'drei';

// Farbe nach Betrag: blass, gold, orange, rot
export function zahlFarbe(betrag, krit) {
  if (krit || betrag >= 70) return '#ff3b2f';
  if (betrag >= 40) return '#ff9a3c';
  if (betrag >= 20) return '#ffd27a';
  return '#ece6da';
}

export class Zahlen {
  constructor(kamera) {
    this.k = kamera;
    this.el = document.createElement('div');
    this.el.id = 'zahlen';
    document.body.appendChild(this.el);
    this.liste = [];
    this._v = new T.Vector3();
  }

  // eigen: Schaden am Helden (karmesinrot mit Minus, kleiner), text: statt einer Zahl (z. B. "Stufe 2")
  zeige(p, betrag, { krit = false, zusatz = '', eigen = false, text = null, farbe = null } = {}) {
    const d = document.createElement('div');
    d.className = 'zahl' + (eigen ? ' eigen' : text ? ' text' : krit ? ' krit' : betrag >= 70 ? ' hoch' : '');
    d.textContent = text ?? ((eigen ? '−' : '') + Math.round(betrag) + (krit ? '!' : ''));
    if (zusatz) { const z = document.createElement('small'); z.textContent = zusatz; d.appendChild(z); }
    d.style.color = farbe || (eigen ? '#e0414b' : zahlFarbe(betrag, krit));
    this.el.appendChild(d);
    // leicht seitlich versetzt und bei mehreren Treffern zugleich gestaffelt, damit die Zahlen nicht übereinander stehen
    const seite = (this.links = !this.links) ? -0.5 - Math.random() * 0.4 : 0.5 + Math.random() * 0.4;   // abwechselnd links und rechts, der Name über dem Kopf bleibt frei
    const zugleich = this.liste.filter(z => z.t < 0.12).length;
    const q = p.clone(); q.y += zugleich * 0.38;
    this.liste.push({ d, p: q, t: 0, dauer: text ? 1.8 : krit ? 1.3 : 1.0, seite: text ? 0 : seite, krit, groesse: text || eigen || krit || betrag >= 70 ? 1 : Math.min(1, 0.72 + betrag / 180) });
  }

  bild(dt, breite, hoehe) {
    for (const z of this.liste) {
      z.t += dt;
      const u = z.t / z.dauer;
      const v = this._v.copy(z.p);
      v.y += 0.35 + u * 0.9;
      v.project(this.k);
      if (v.z > 1 || u >= 1) { z.d.remove(); z.weg = true; continue; }
      const x = (v.x * 0.5 + 0.5) * breite, y = (-v.y * 0.5 + 0.5) * hoehe;
      // Aufspringen (über das Ziel hinaus, dann zurück), am Ende verblassen
      const sprung = u < 0.12 ? 0.4 + (u / 0.12) * 1.0 : u < 0.22 ? 1.4 - ((u - 0.12) / 0.1) * 0.4 : 1;
      const s = z.groesse * sprung;
      const wackel = z.krit && u < 0.3 ? Math.sin(z.t * 70) * 3 * (1 - u / 0.3) : 0;
      z.d.style.transform = `translate(${x + z.seite * (44 + 40 * u) + wackel}px, ${y}px) translate(-50%, -50%) scale(${s.toFixed(3)})`;
      z.d.style.opacity = u < 0.7 ? 1 : (1 - u) / 0.3;
    }
    this.liste = this.liste.filter(z => !z.weg);
  }
}
