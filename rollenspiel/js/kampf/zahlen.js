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

const NEBEN = 0.6;   // m links vom Helden

export class Zahlen {
  constructor(kamera) {
    this.k = kamera;
    this.el = document.createElement('div');
    this.el.id = 'zahlen';
    document.body.appendChild(this.el);
    this.liste = [];
    this.held = null;   // Brust des Helden, damit „+9 Taler“ mit ihm läuft (start.js)
    this._v = new T.Vector3(); this._r = new T.Vector3();
  }

  // eigen: Schaden am Helden (karmesinrot mit Minus, kleiner), text: was der Held bekommt („+12“, „+9 Taler“), steht links neben ihm untereinander
  zeige(p, betrag, { krit = false, zusatz = '', eigen = false, text = null, farbe = null } = {}) {
    // was der Held kurz nacheinander bekommt, zählt in derselben Zeile hoch („+4“, „+8“, „+12“; „+9 Taler“, „+17 Taler“)
    const teil = text && /^\+(\d+)( Taler)?$/.exec(text), alt = teil && this.liste.find(z => z.sorte === (teil[2] || '') + farbe && z.t < 1.1);
    if (alt) { alt.summe += +teil[1]; alt.d.textContent = '+' + alt.summe + (teil[2] || ''); alt.t = Math.min(alt.t, 0.2); return; }
    const d = document.createElement('div');
    d.className = 'zahl' + (eigen ? ' eigen' : text ? ' text' : krit ? ' krit' : betrag >= 70 ? ' hoch' : '');
    d.textContent = text ?? ((eigen ? '−' : '') + Math.round(betrag) + (krit ? '!' : ''));
    if (zusatz) { const z = document.createElement('small'); z.textContent = zusatz; d.appendChild(z); }
    d.style.color = farbe || (eigen ? '#e0414b' : zahlFarbe(betrag, krit));
    this.el.appendChild(d);
    // leicht seitlich versetzt und bei mehreren Treffern zugleich gestaffelt, damit die Zahlen nicht übereinander stehen
    const seite = (this.links = !this.links) ? -0.5 - Math.random() * 0.4 : 0.5 + Math.random() * 0.4;   // abwechselnd links und rechts, der Name über dem Kopf bleibt frei
    if (text) { let zeile = 0; while (this.liste.some(z => z.zeile === zeile && z.t < 1.1)) zeile++; this.liste.push({ d, p: p.clone(), t: 0, dauer: 1.8, groesse: 1, zeile, sorte: teil && (teil[2] || '') + farbe, summe: teil && +teil[1] }); return; }
    const zugleich = this.liste.filter(z => z.t < 0.12 && z.zeile == null).length;
    const q = p.clone(); q.y += zugleich * 0.38;
    this.liste.push({ d, p: q, t: 0, dauer: krit ? 1.3 : 1.0, seite, krit, groesse: eigen || krit || betrag >= 70 ? 1 : Math.min(1, 0.72 + betrag / 180) });
  }

  bild(dt, breite, hoehe) {
    for (const z of this.liste) {
      z.t += dt;
      const u = z.t / z.dauer;
      const text = z.zeile != null, v = this._v.copy(text && this.held ? this.held() : z.p);
      if (text) v.addScaledVector(this._r.setFromMatrixColumn(this.k.matrixWorld, 0), -NEBEN).y += u * 0.25;   // links neben dem Helden: Fadenkreuz, Gegner und Untertitel bleiben frei
      else v.y += 0.35 + u * 0.9;
      v.project(this.k);
      if (v.z > 1 || u >= 1) { z.d.remove(); z.weg = true; continue; }
      const x = (v.x * 0.5 + 0.5) * breite, y = (-v.y * 0.5 + 0.5) * hoehe;
      // Aufspringen (über das Ziel hinaus, dann zurück), am Ende verblassen
      if (text) {
        z.d.style.transform = `translate(${x}px, ${y}px) translate(-100%, ${(z.zeile * 1.15 - 0.5).toFixed(2)}em) scale(${u < 0.08 ? (0.7 + u * 3.75).toFixed(3) : 1})`;
        z.d.style.opacity = u < 0.7 ? 1 : (1 - u) / 0.3; continue;
      }
      const sprung = u < 0.12 ? 0.4 + (u / 0.12) * 1.0 : u < 0.22 ? 1.4 - ((u - 0.12) / 0.1) * 0.4 : 1;
      const s = z.groesse * sprung;
      const wackel = z.krit && u < 0.3 ? Math.sin(z.t * 70) * 3 * (1 - u / 0.3) : 0;
      z.d.style.transform = `translate(${x + z.seite * (44 + 40 * u) + wackel}px, ${y}px) translate(-50%, -50%) scale(${s.toFixed(3)})`;
      z.d.style.opacity = u < 0.7 ? 1 : (1 - u) / 0.3;
    }
    this.liste = this.liste.filter(z => !z.weg);
  }
}
