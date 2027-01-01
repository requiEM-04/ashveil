// Regler-Tafel (Tab): alle Werte für Bewegung, Sprung, Kamera und Figur direkt im Spiel einstellen.
// Änderungen wirken sofort und bleiben im Browser gespeichert. "Werte kopieren" legt sie als Text in die Zwischenablage.
import { W, STANDARD, speichern, zuruecksetzen } from './werte.js?v=n0.136';

const GRUPPEN = [
  ['Bewegung', [
    ['laufen', 'Laufen', 2, 10, 0.1, 'm/s'],
    ['rennen', 'Rennen (Umschalt)', 4, 16, 0.1, 'm/s'],
    ['gehen', 'Gehen (X)', 0.8, 5, 0.1, 'm/s'],
    ['beschleunigung', 'Anlaufen', 5, 120, 1, 'm/s²'],
    ['bremsen', 'Bremsen', 5, 120, 1, 'm/s²'],
    ['wenden', 'Richtungswechsel', 5, 120, 1, 'm/s²'],
    ['drehen', 'Drehen zur Laufrichtung', 3, 45, 0.5, ''],
    ['luftkontrolle', 'Lenken in der Luft', 0, 1.5, 0.05, ''],
  ]],
  ['Sprung', [
    ['sprunghoehe', 'Sprunghöhe', 0.4, 3, 0.05, 'm'],
    ['doppelsprung', 'Doppelsprung (0 = aus)', 0, 3, 0.05, 'm'],
    ['luftdash', 'Luft-Dash (Umschalt in der Luft, 0 = aus)', 0, 14, 0.5, 'm/s'],
    ['dashPause', 'Pause nach Luft-Dash und Slide', 0, 3, 0.1, 's'],
    ['kurzsprung', 'Kurzer Sprung (Rest)', 0.15, 1, 0.05, ''],
    ['schwerkraft', 'Schwerkraft', 10, 50, 0.5, 'm/s²'],
    ['fallfaktor', 'Fallen schneller als Steigen', 1, 3, 0.05, '×'],
    ['kojote', 'Springen nach der Kante', 0, 0.3, 0.01, 's'],
    ['puffer', 'Zu früh gedrückt zählt', 0, 0.3, 0.01, 's'],
  ]],
  ['Kamera', [
    ['kamAbstand', 'Abstand', 1.5, 8, 0.1, 'm'],
    ['kamHoehe', 'Höhe', 0.9, 2.3, 0.05, 'm'],
    ['kamSchulter', 'Über die Schulter', 0, 1.2, 0.02, 'm'],
    ['sichtfeld', 'Sichtfeld', 45, 100, 1, '°'],
    ['maus', 'Maus-Empfindlichkeit', 0.2, 3, 0.05, '×'],
    ['mausYUmkehren', 'Maus hoch und runter umkehren', 0, 1, 1, 'schalter'],
  ]],
  ['Figur', [
    ['breite', 'Breite', 0.75, 1.1, 0.01, '×'],
  ]],
];

const zahl = (v, schritt) => {
  const st = Math.max(0, -Math.floor(Math.log10(schritt)));
  return Number(v).toFixed(st).replace('.', ',');
};

export class Regler {
  constructor(beiAenderung) {
    this.beiAenderung = beiAenderung;
    const el = document.createElement('aside');
    el.id = 'regler';
    el.hidden = true;
    el.innerHTML = `<div class="rg-kopf"><b>Regler</b><span>Tab schließt · Klick ins Bild spielt weiter</span></div>`;
    for (const [titel, liste] of GRUPPEN) {
      const g = document.createElement('section');
      g.innerHTML = `<h3>${titel}</h3>`;
      for (const [k, name, min, max, schritt, einheit] of liste) {
        const z = document.createElement('label');
        z.className = 'rg-zeile';
        if (einheit === 'schalter') {
          z.innerHTML = `<span>${name}</span><input type="checkbox" data-k="${k}">`;
        } else {
          z.innerHTML = `<span>${name}</span><output></output><input type="range" min="${min}" max="${max}" step="${schritt}" data-k="${k}" data-e="${einheit}">`;
        }
        g.appendChild(z);
      }
      el.appendChild(g);
    }
    const fuss = document.createElement('div');
    fuss.className = 'rg-fuss';
    fuss.innerHTML = `<button data-a="zurueck">Zurücksetzen</button><button data-a="kopieren">Werte kopieren</button>`;
    el.appendChild(fuss);
    document.body.appendChild(el);
    this.el = el;

    el.addEventListener('input', ev => {
      const i = ev.target; const k = i.dataset.k; if (!k) return;
      W[k] = i.type === 'checkbox' ? i.checked : Number(i.value);
      speichern(); this.zeigen(); this.beiAenderung?.(k);
    });
    fuss.addEventListener('click', async ev => {
      const a = ev.target.dataset.a;
      if (a === 'zurueck') { zuruecksetzen(); this.zeigen(); this.beiAenderung?.('alles'); }
      if (a === 'kopieren') {
        const geaendert = Object.fromEntries(Object.entries(W).filter(([k, v]) => v !== STANDARD[k]));
        const text = JSON.stringify(Object.keys(geaendert).length ? geaendert : W, null, 1);
        try { await navigator.clipboard.writeText(text); ev.target.textContent = 'Kopiert'; } catch (e) { ev.target.textContent = 'Kopieren ging nicht'; }
        setTimeout(() => { ev.target.textContent = 'Werte kopieren'; }, 1500);
      }
    });
    this.zeigen();
  }

  zeigen() {
    for (const i of this.el.querySelectorAll('input')) {
      const k = i.dataset.k;
      if (i.type === 'checkbox') { i.checked = !!W[k]; continue; }
      i.value = W[k];
      const e = i.dataset.e;
      i.previousElementSibling.textContent = zahl(W[k], Number(i.step)) + (e ? ' ' + e : '');
      i.closest('.rg-zeile').classList.toggle('geaendert', W[k] !== STANDARD[k]);
    }
  }

  get offen() { return !this.el.hidden; }
  umschalten(an = this.el.hidden) { this.el.hidden = !an; if (an) this.zeigen(); }
}
