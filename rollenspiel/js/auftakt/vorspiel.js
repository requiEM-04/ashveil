// Das Vorspiel: ein stummer Film (film/vorspiel.mp4, im Spiel gedreht), Untertitel und Töne kommen von hier. So gelten Lautstärke und Aus-Schalter
// des Spiels, und die Texte lassen sich ohne neuen Dreh ändern. Jederzeit zu überspringen.
import { VORSPIEL } from './texte.js?v=n0.128';
import { ton, vorab } from './klang.js?v=n0.128';

const FILM = new URL('../../film/', import.meta.url).href, V = 'n0.128';
// [Sekunde, Ton, Einstellungen]: an die Schnitte des Films gelegt
const TOENE = [
  [0.4, 'grollen', { pegel: 0.5, dauer: 3.4 }], [3.0, 'verbergen', { pegel: 0.35 }], [4.25, 'glocke', { pegel: 0.55, tief: 5 }], [4.3, 'herz', { kraft: 0.9 }], [5.2, 'herz', { kraft: 1 }],
  [6.1, 'grollen', { pegel: 1, dauer: 4.4, hoch: 240 }], [7.3, 'erdstoss', { pegel: 0.8 }], [8.6, 'erde_spitzen', { pegel: 0.55, tief: 4 }], [10.4, 'erde_strahl', { pegel: 0.4, tief: 5 }], [12.3, 'feuer_ulti', { pegel: 0.5, tief: 3 }],
  [13.9, 'feuer_knistern', { pegel: 1.3 }], [18.5, 'feuer_strahl', { pegel: 0.4, tief: 4 }], [18.5, 'grollen', { pegel: 0.8, dauer: 4 }],
  [22.95, 'erdstoss', { pegel: 0.5, tief: 2 }], [24.0, 'erde_spitzen', { pegel: 0.6 }], [25.4, 'siech_atem', { pegel: 0.9 }],
  [27.2, 'glocke', { pegel: 0.9, tief: 3 }], [28.3, 'brecher_aechzen', { pegel: 0.9 }], [29.9, 'brecher_tritt', { pegel: 0.8 }], [31.0, 'brecher_kette', { pegel: 0.5 }],
  [31.7, 'grollen', { pegel: 0.9, dauer: 4.6, hoch: 210 }], [32.6, 'herz', { kraft: 0.8 }], [33.5, 'herz', { kraft: 0.9 }], [34.4, 'herz', { kraft: 1 }], [35.1, 'nacht_faucht', { pegel: 0.7 }],
];
export const VORSPIEL_TOENE = [...new Set(TOENE.map(t => t[1]))].filter(n => n !== 'herz' && n !== 'grollen');

export class Vorspiel {
  // el: Kasten .au-film. Der Film lädt sofort (schon hinter der Anmeldung), gespielt wird erst mit spielen()
  constructor(el) {
    this.el = el;
    el.innerHTML = `<div class="au-bild"><video muted playsinline disablepictureinpicture disableremoteplayback preload="auto" tabindex="-1" aria-hidden="true"></video></div><p class="au-text" aria-live="polite"></p>
      <button type="button" class="au-start" hidden></button><button type="button" class="au-weg"></button>`;
    this.film = el.querySelector('video'); this.text = el.querySelector('.au-text'); this.start = el.querySelector('.au-start'); this.aus = el.querySelector('.au-weg');
    this.film.muted = true; this.film.src = FILM + 'vorspiel.mp4?v=' + V; this.start.textContent = VORSPIEL.ansehen; this.aus.textContent = VORSPIEL.ueberspringen;
  }
  // Löst auf, wenn der Film zu Ende ist, übersprungen wurde oder nicht läuft. bei(t): jede Zeichnung, für Vorarbeit im Hintergrund
  spielen({ bei = () => {} } = {}) {
    const { film, text, el } = this; el.hidden = false; vorab(VORSPIEL_TOENE);
    return new Promise(ok => {
      let lauf = 0, nr = 0, zeile = null, warte = 0, fertig = false;
      const ende = art => { if (fertig) return; fertig = true; cancelAnimationFrame(lauf); clearTimeout(warte); removeEventListener('keydown', taste, true); film.pause(); el.classList.add('geht'); setTimeout(() => { el.hidden = true; el.classList.remove('geht', 'an'); this.weg(); ok(art); }, 480); };
      const taste = e => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); ende('uebersprungen'); } };
      const bild = () => {
        lauf = requestAnimationFrame(bild); const t = film.currentTime; bei(t);
        const z = VORSPIEL.zeilen.find(z => t >= z[0] && t < z[1]) || null; if (z !== zeile) { zeile = z; text.classList.toggle('an', !!z); if (z) text.textContent = z[2]; }
        while (nr < TOENE.length && TOENE[nr][0] <= t) { const [ab, name, o] = TOENE[nr++]; if (t - ab < 0.5) ton(name, o); }
      };
      const los = () => { this.start.hidden = true; clearTimeout(warte); warte = setTimeout(() => { if (film.currentTime < 0.05) klemmt(); }, 9000);
        film.play().then(() => { el.classList.add('an'); if (!lauf) bild(); }, () => { if (!fertig) { el.classList.add('an'); this.start.hidden = false; } }); };   // Stromsparmodus: Film erst nach Tippen
      const klemmt = () => { console.warn('Vorspiel kam nicht'); ende('fehlt'); };
      film.onended = () => ende('gesehen'); film.onerror = klemmt; this.start.onclick = los; this.aus.onclick = () => ende('uebersprungen'); addEventListener('keydown', taste, true);
      if (film.error) klemmt(); else los();
    });
  }
  // Film loslassen (Speicher am Handy)
  weg() { const f = this.film; f.onended = f.onerror = null; f.pause(); f.removeAttribute('src'); f.load(); }
}
