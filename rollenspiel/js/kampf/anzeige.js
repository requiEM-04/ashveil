import { PAD } from '../pad.js?v=n0.136';
import { KLASSEN } from './klassen_daten.js?v=n0.136';

// Zeichen der Fähigkeiten (einfache Linien). Feuer: Kette aus Irrlicht, Glutring, Schlund (Kugel mit Riss und Ringen).
// Dunkle Blitze: Gabelblitz (Blitz teilt sich), Blitzsprung (Blitz mit Pfeil), Gewitter (Wolke mit Blitz)
const ZEICHEN = {
  kette: '<svg viewBox="0 0 32 32"><path d="M5 22l7-6-2 7 9-10-2 7 10-9"/><circle cx="5" cy="22" r="1.6"/><circle cx="27" cy="11" r="1.6"/></svg>',
  glut: '<svg viewBox="0 0 32 32"><circle cx="16" cy="18" r="10"/><path d="M16 6c-3 4 2 5-1 9 3-1 4-3 3-5 2 2 2 5 0 7"/></svg>',
  schlund: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="7"/><path d="M16 10.5c1.3 2.2 1.3 8.8 0 11-1.3-2.2-1.3-8.8 0-11z"/><ellipse cx="16" cy="16" rx="13" ry="4.5" transform="rotate(-24 16 16)"/></svg>',
  gabel: '<svg viewBox="0 0 32 32"><path d="M6 6l7 8-3 2 6 5"/><path d="M16 21l-4 6M16 21l10 3M16 21l5-9 6-3"/></svg>',
  sprung: '<svg viewBox="0 0 32 32"><path d="M4 24l7-8-1 5 8-9-1 5 9-8"/><path d="M21 6h6v6"/></svg>',
  gewitter: '<svg viewBox="0 0 32 32"><path d="M8 17a5 5 0 0 1 1-9.9 7 7 0 0 1 13.4 1.3A4.4 4.4 0 0 1 23 17z"/><path d="M17 17l-4 6h5l-3 6"/></svg>',
  // Pesthauch: Seuche (Tropfen springt von Ziel zu Ziel), Faulnebel (Schwaden um einen Punkt), Pestwolke (schwere Wolke mit Tropfen)
  seuche: '<svg viewBox="0 0 32 32"><path d="M8 9c-2.4 3-3.6 4.8-3.6 6.6a3.6 3.6 0 0 0 7.2 0c0-1.8-1.2-3.6-3.6-6.6z"/><path d="M12 13c3-4 7-4 9 0M20 19c2-3 5-3 7 0"/><circle cx="21" cy="16" r="1.8"/><circle cx="27" cy="22" r="1.6"/></svg>',
  faulnebel: '<svg viewBox="0 0 32 32"><circle cx="16" cy="20" r="2"/><path d="M4 24c3-2 6 2 9 0s6 2 9 0 5 2 6 1"/><path d="M6 17c3-2 5 1 7-1M19 16c2 1 4-2 7 0"/><path d="M9 11c2-2 4 0 6-1s4 1 6-1"/></svg>',
  pest: '<svg viewBox="0 0 32 32"><path d="M7 19a5 5 0 0 1 1.5-9.7A7.5 7.5 0 0 1 23 10a4.6 4.6 0 0 1 1.6 9z"/><path d="M11 23v3M16 22v5M21 23v3"/></svg>',
  // Schwarzwasser: Sog (Strudel), Welle (rollt nach rechts), Sturzflut (hohe Wand, die sich überschlägt)
  sog: '<svg viewBox="0 0 32 32"><path d="M16 16a1.5 1.5 0 0 1 3 0 3 3 0 0 1-6 0 4.5 4.5 0 0 1 9 0 6 6 0 0 1-12 0 7.5 7.5 0 0 1 15 0"/><path d="M16 9V4M13 6l3-3 3 3"/></svg>',
  welle: '<svg viewBox="0 0 32 32"><path d="M3 23c5 0 6-10 12-10 4 0 6 2.6 6 5.6-1.8-1.6-4.6-1.2-5.2 1.4"/><path d="M3 27c3-1.2 5 1.2 8 0s5 1.2 8 0 5 1.2 8 0"/><path d="M23 11l5-2M24 16h5"/></svg>',
  sturzflut: '<svg viewBox="0 0 32 32"><path d="M4 27h24"/><path d="M7 27c0-10 4-21 13-21 5 0 8 3 8 7-2.2-2-5.4-2-6.4 0 1.8.2 2.8 2 2 3.8-3-1.8-6.2 0-7.2 3.2-.8 2.4-.8 4.6-.8 7"/></svg>',
  // Grabeserde: Erdwall (Platten im Bogen), Steinhagel (fallende Steine), Grabeinsturz (Grube, Steine stürzen hinein); Spitzen: siehe unten
  erdwall: '<svg viewBox="0 0 32 32"><path d="M3 27h26"/><path d="M5 27v-7l4-2v9M12 27V14l4-1.6 4 1.6v13M23 27v-9l4 2v7"/></svg>',
  steinhagel: '<svg viewBox="0 0 32 32"><path d="M4 27h24"/><circle cx="10" cy="15" r="2.2"/><circle cx="21" cy="11" r="2.4"/><circle cx="15" cy="22" r="2"/><path d="M13 7l-2 4M24 3l-2 4M18 14l-2 4"/></svg>',
  grabeinsturz: '<svg viewBox="0 0 32 32"><path d="M3 21h7l3 6h6l3-6h7"/><circle cx="16" cy="8" r="2.4"/><circle cx="9" cy="5" r="1.6"/><circle cx="23" cy="6" r="1.8"/><path d="M16 12v8M13 17l3 3 3-3"/></svg>',
  // Klassen (klassen.js)
  dash: '<svg viewBox="0 0 32 32"><path d="M4 16h16M14 10l6 6-6 6"/><path d="M4 10h6M4 22h6"/><path d="M25 7v18"/></svg>',
  schild: '<svg viewBox="0 0 32 32"><path d="M16 4l10 4v7c0 7-5 11-10 13-5-2-10-6-10-13V8z"/><path d="M16 9v14"/></svg>',
  ruf: '<svg viewBox="0 0 32 32"><path d="M5 13h5l9-6v18l-9-6H5z"/><path d="M23 11c2 3 2 7 0 10M26 8c3 5 3 11 0 16"/></svg>',
  schlag: '<svg viewBox="0 0 32 32"><path d="M16 3v13M11 11l5 5 5-5"/><path d="M5 27h22M8 23l-3 4M24 23l3 4M16 21v6"/></svg>',
  wut: '<svg viewBox="0 0 32 32"><path d="M16 28c-6 0-9-4-9-9 0-6 5-8 6-14 2 3 3 5 3 8 2-2 3-4 3-6 4 3 6 7 6 12 0 5-3 9-9 9z"/><path d="M12 19l3 2M20 19l-3 2"/></svg>',
  schatten: '<svg viewBox="0 0 32 32"><path d="M11 26a9 9 0 0 1 0-20"/><path d="M14 16h14M23 11l5 5-5 5"/></svg>',
  schnitt: '<svg viewBox="0 0 32 32"><path d="M5 27L27 5"/><path d="M9 14c3 1 5 3 6 6M17 7c2 1 4 3 4 5"/><path d="M22 22v5M26 20v4"/></svg>',
  nebel: '<svg viewBox="0 0 32 32"><path d="M4 12h15M8 17h20M4 22h14"/><circle cx="24" cy="10" r="2"/></svg>',
  zielen: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="1.8"/><path d="M16 2v7M16 23v7M2 16h7M23 16h7"/></svg>',
  streu: '<svg viewBox="0 0 32 32"><path d="M4 16h6"/><path d="M10 16l16-9M10 16l17-3M10 16l17 3M10 16l16 9"/></svg>',
  nagel: '<svg viewBox="0 0 32 32"><path d="M16 4v17M11 4h10"/><path d="M16 21l-2 5h4z"/><path d="M7 28h18"/></svg>',
  heil: '<svg viewBox="0 0 32 32"><path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z"/></svg>',
  segen: '<svg viewBox="0 0 32 32"><path d="M16 3l3 8 8 1-6 6 2 9-7-4-7 4 2-9-6-6 8-1z"/></svg>',
  huelle: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12"/><path d="M16 9l5 2v4c0 4-2 6-5 8-3-2-5-4-5-8v-4z"/></svg>',
  strahl: '<svg viewBox="0 0 32 32"><path d="M4 24l20-16"/><path d="M4 19l17-13M9 27l19-15"/><circle cx="26" cy="7" r="2.5"/></svg>',
  blut: '<svg viewBox="0 0 32 32"><path d="M16 4c5 6 8 10 8 15a8 8 0 0 1-16 0c0-5 3-9 8-15z"/><path d="M12 20a4 4 0 0 0 4 4"/></svg>',
  fluch: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="11"/><path d="M16 5v22M7 11l18 10M7 21l18-10"/></svg>',
  spitzen: '<svg viewBox="0 0 32 32"><path d="M3 27h26"/><path d="M6 27l3-10 3 10M13 27l3-16 3 16M20 27l3-12 3 12"/></svg>',
  sammeln: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="3"/><circle cx="16" cy="16" r="8"/><circle cx="16" cy="16" r="13"/></svg>',
  zurueck: '<svg viewBox="0 0 32 32"><path d="M25 16a9 9 0 1 1-3-6.7"/><path d="M23 4v6h-6"/></svg>',
  zone: '<svg viewBox="0 0 32 32"><ellipse cx="16" cy="23" rx="12" ry="5"/><path d="M16 4v19M16 4l7 3-7 3"/></svg>',
  // Klingenwelle (Ulti Schwert): Schwert schickt eine Sichel nach vorn (vorher schräg mit Bögen, sah aus wie eine Spitzhacke)
  klinge: '<svg viewBox="0 0 32 32"><path d="M4 14c5-8.5 19-8.5 24 0-6.5-4.6-17.5-4.6-24 0z"/><path d="M16 13v11M12 24h8M16 24v4.5"/></svg>',
  // Krieger: Konter (gekreuzte Klingen mit Funke), Sprungschlag (Bogen hinauf, Schlag nach unten, Aufschlag)
  konter: '<svg viewBox="0 0 32 32"><path d="M6 27L23 10M26 27L9 10"/><path d="M5 22l5 5M22 27l5-5"/><path d="M16 3v4M12.5 5l1.6 2.6M19.5 5l-1.6 2.6"/></svg>',
  sprungschlag: '<svg viewBox="0 0 32 32"><path d="M3 22c2-9 9-15 17-12"/><path d="M21 10v11M17.5 17.5l3.5 3.5 3.5-3.5"/><path d="M9 27h22M16 27l-2-3M26 27l2-3"/></svg>',
  erde: '<svg viewBox="0 0 32 32"><path d="M3 24h26"/><path d="M16 24l-3-8 3-3 3 3zM8 24l2-5M24 24l-2-5"/><path d="M5 19c2-1 4-1 6 0M21 19c2-1 4-1 6 0"/></svg>',
  salve: '<svg viewBox="0 0 32 32"><path d="M4 11h12M4 16h16M4 21h12"/><circle cx="22" cy="11" r="1.5"/><circle cx="25" cy="16" r="1.5"/><circle cx="22" cy="21" r="1.5"/></svg>',
  durchschuss: '<svg viewBox="0 0 32 32"><path d="M3 16h26"/><path d="M24 11l5 5-5 5"/><circle cx="12" cy="16" r="4"/><circle cx="20" cy="16" r="3"/></svg>',
  // Fähigkeiten zum Tauschen (faehig_neu.js)
  ansturm: '<svg viewBox="0 0 32 32"><path d="M5 9l8 7-8 7M13 7l10 9-10 9"/><path d="M27 6v20"/></svg>',
  wirbel: '<svg viewBox="0 0 32 32"><path d="M26 11A11 11 0 0 0 7 10M6 21a11 11 0 0 0 19 1"/><path d="M7 4v6h6M25 28v-6h-6"/><path d="M12 20l8-8M11 17l4 4"/></svg>',
  faecher: '<svg viewBox="0 0 32 32"><path d="M16 27V5M16 5l-1.600 4h3.200z"/><path d="M14 27L7 8M7 8l-.200 4.300 3-1.100zM18 27l7-19M25 8l.200 4.300-3-1.100z"/><path d="M11 28h10"/></svg>',
  jagd: '<svg viewBox="0 0 32 32"><path d="M4 24l6-12 6 9 6-13 5 9"/><circle cx="10" cy="12" r="1.8"/><circle cx="16" cy="21" r="1.8"/><circle cx="22" cy="8" r="1.8"/><path d="M27 17l-3.500-.500M27 17l.500-3.500"/></svg>',
  splitter: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="4.500"/><path d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3.500 3.500M21.500 21.500L25 25M25 7l-3.500 3.500M10.500 21.500L7 25"/></svg>',
  absprung: '<svg viewBox="0 0 32 32"><path d="M27 23c-2-10-10-14-18-9"/><path d="M14 8l-6 6 7 4"/><path d="M4 27h24"/></svg>',
  hagel: '<svg viewBox="0 0 32 32"><path d="M10 4L7 13M18 3l-3 9M26 5l-3 9M13 14l-2 7M21 14l-2 7"/><ellipse cx="16" cy="25" rx="12" ry="3.500"/></svg>',
  einschlag: '<svg viewBox="0 0 32 32"><circle cx="17" cy="16" r="5"/><path d="M21 12l7-8M19.500 9.500L24 3M23 14.500l6-4"/><path d="M4 27h24M9 27l-2-4M25 27l2-4M16 27v-3"/></svg>',
  siegel: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="6"/><path d="M16 4v24M4 16h24"/></svg>',
};
const START = { q: 'kette', e: 'glut', r: 'strahl', f: 'schlund' };
export { ZEICHEN };
// Bildschirm-Werte nur schreiben, wenn sie sich ändern: jedes Schreiben (auch derselbe Wert) kann den Browser im nächsten Bild
// Stil- und Layout-Arbeit kosten, und die Anzeigen schreiben sonst jedes Bild dutzende Werte
export const setzText = (el, t) => { t = String(t); if (el._wt !== t) { el._wt = t; el.textContent = t; } };
export const setzStil = (el, k, v) => { const m = el._ws ??= {}; if (m[k] !== v) { m[k] = v; if (k.charCodeAt(0) === 45) el.style.setProperty(k, v); else el.style[k] = v; } };
export const schalt = (el, cls, an) => { an = !!an; if (el.classList.contains(cls) !== an) el.classList.toggle(cls, an); };
// Ringe im Medaillon (Leben, Schild, Erfahrung): 270° von unten links über oben nach unten rechts, unten sitzt die Stufe
const BOGEN = 270;
const ring = (cls, r, breite) => `<circle class="ring ${cls}" cx="70" cy="70" r="${r}" stroke-width="${breite}" pathLength="360" stroke-dasharray="${BOGEN} 360"/>`;
const MEDAILLON = '<div class="medaillon"><svg viewBox="0 0 140 140" aria-hidden="true"><defs>'
  + '<radialGradient id="mdGrund" cx=".5" cy=".36" r=".62"><stop offset="0" stop-color="#2c2920"/><stop offset="1" stop-color="#090908"/></radialGradient>'
  + '<linearGradient id="mdLeben" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7d121c"/><stop offset=".5" stop-color="#e8434e"/><stop offset="1" stop-color="#a81d29"/></linearGradient></defs>'
  + '<circle class="grund" cx="70" cy="70" r="44"/>' + ring('rand', 66.5, 0.8)
  + ring('bahn', 62.5, 4) + ring('schild-wert', 62.5, 3) + ring('bahn', 53.5, 11) + ring('leben-nach', 53.5, 8.5) + ring('leben-wert', 53.5, 8.5)
  + ring('bahn', 45.6, 2.6) + ring('xp-wert', 45.6, 1.8) + '<g class="kerben"></g>'
  + '<path class="zier" d="M70 0l4.5 4.5L70 9l-4.5-4.5zM131 70l4.5-4.5L140 70l-4.5 4.5zM0 70l4.5-4.5L9 70l-4.5 4.5z"/></svg>'
  + '<svg class="wappen" viewBox="0 0 32 32" aria-hidden="true"></svg><div class="stufe"><b>1</b></div></div>'
  + '<div class="zahlen"><b></b><span><svg viewBox="0 0 26 28" aria-hidden="true"><path d="M13 2l10 4v8c0 6.500-5 10.500-10 12.500C8 24.500 3 20.500 3 14V6z"/></svg><em></em></span></div>';
const bogen = anteil => (Math.max(0, Math.min(1, anteil)) * BOGEN).toFixed(1) + ' 360';

// Anzeige für den Kampf (Aussehen in hud.css): Medaillon, Fähigkeiten, Meldungen, Hinweis zur Waffe, Ladung und Nachladen am Fadenkreuz.
export class Kampfanzeige {
  constructor() {
    const leiste = document.createElement('div');
    leiste.id = 'waffenleiste';
    this.leiste = leiste;
    this.felder = [];
    for (let i = 0; i < 5; i++) {
      const f = document.createElement('div');
      f.className = 'feld';
      f.innerHTML = `<kbd>${i + 1}</kbd><span></span>`;
      leiste.appendChild(f);
      this.felder.push(f);
    }
    this.hinweis = document.createElement('div');
    this.hinweis.id = 'waffenhinweis';
    this.ladung = document.createElement('div');
    this.ladung.id = 'ladung';
    this.ladung.innerHTML = '<i></i>';
    // Leben und Stufe unten links, Meldungen oben, roter Rand bei Treffern, Tafel beim Fallen
    this.lage = document.createElement('div');
    this.lage.id = 'lebenslage';
    this.lage.innerHTML = MEDAILLON;
    this.meldungEl = document.createElement('div');
    this.meldungEl.id = 'meldung';
    this.meldungEl.innerHTML = '<b></b><span></span>';
    this.schmerzEl = document.createElement('div');
    this.schmerzEl.id = 'schmerz';
    this.gefallen = document.createElement('div');
    this.gefallen.id = 'gefallen';
    this.gefallen.innerHTML = '<b>Gefallen</b><span>Gleich geht es am Rand des Kampfplatzes weiter</span>';
    // Fähigkeiten: Q, E und R klein, F (Ulti) groß
    this.faehig = document.createElement('div');
    this.faehig.id = 'faehig';
    this.kreise = {};
    for (const [k, taste, gross] of [['q', 'Q', false], ['e', 'E', false], ['r', 'R', false], ['f', 'F', true]]) {
      const c = document.createElement('div');
      c.className = 'kreis' + (gross ? ' gross' : '');
      c.innerHTML = (gross ? '<span class="titel"></span><i class="kerben"></i><span class="feuer"><i></i><i></i></span>' : '') + ZEICHEN[START[k]] + '<i class="abkl"></i><span class="sek"></span><kbd>' + taste + '</kbd>';
      c.dataset.zeichen = START[k];
      this.faehig.appendChild(c);
      this.kreise[k] = c;
    }
    // Zu früh gedrückt: kurz in Worten, warum (Abklingzeit oder Ulti noch nicht voll)
    this.grund = document.createElement('div');
    this.grund.className = 'grund';
    this.faehig.appendChild(this.grund);
    document.body.append(this.hinweis, leiste, this.ladung, this.lage, this.meldungEl, this.schmerzEl, this.gefallen, this.faehig);
    this.bereitAlt = {};
    this.klasse = null;
    this.wahl = -1;
    this.nach = 1; this.stufe = 0; this.weh = 0;
  }

  // Leben (mit nachlaufendem hellen Rest), Erfahrung und Stufe
  zustand(z, dt) {
    const anteil = Math.max(0, z.leben / z.max);
    this.nach += (anteil - this.nach) * Math.min(1, dt * (this.nach > anteil ? 1.8 : 30));
    if (this.nach < anteil) this.nach = anteil;
    const q = this.lage, e = this.lageEl ??= {
      wert: q.querySelector('.leben-wert'), nach: q.querySelector('.leben-nach'), schild: q.querySelector('.schild-wert'), xp: q.querySelector('.xp-wert'),
      zahl: q.querySelector('.zahlen b'), schildZeile: q.querySelector('.zahlen span'), schildZahl: q.querySelector('.zahlen em'), kerben: q.querySelector('.kerben'), stufe: q.querySelector('.stufe b') };
    setzStil(e.wert, 'strokeDasharray', bogen(anteil));
    setzStil(e.nach, 'strokeDasharray', bogen(this.nach));
    setzStil(e.schild, 'strokeDasharray', bogen(z.schildMax ? z.schild / z.schildMax : 0));
    setzStil(e.xp, 'strokeDasharray', bogen(z.xp / z.noetig()));
    setzText(e.zahl, Math.ceil(z.leben));
    setzText(e.schildZahl, Math.ceil(z.schild || 0));
    setzStil(e.schildZeile, 'display', z.schildMax ? '' : 'none');
    schalt(e.schildZeile, 'leer', !(z.schild > 0));
    if (z.max !== this.maxAlt) {   // eine Kerbe je 25 Leben
      this.maxAlt = z.max; let k = '';
      for (let v = 25; v < z.max; v += 25) { const w = (135 + BOGEN * v / z.max) * Math.PI / 180, c = Math.cos(w), d = Math.sin(w); k += `<path d="M${(70 + c * 48.5).toFixed(2)} ${(70 + d * 48.5).toFixed(2)}L${(70 + c * 58.5).toFixed(2)} ${(70 + d * 58.5).toFixed(2)}"/>`; }
      e.kerben.innerHTML = k;
    }
    schalt(q, 'knapp', anteil < 0.3 && !z.tot);
    if (z.stufe !== this.stufe) {
      const hoch = this.stufe > 0;
      this.stufe = z.stufe;
      e.stufe.textContent = z.stufe;
      if (hoch) { q.classList.remove('aufstieg'); void q.offsetWidth; q.classList.add('aufstieg'); }
    }
    this.weh = Math.max(0, this.weh - dt * 2.2);
    setzStil(this.schmerzEl, 'opacity', this.weh.toFixed(3));
    schalt(this.gefallen, 'an', z.tot);
  }
  schmerz(staerke) { this.ortWeg(); this.weh = Math.min(1, Math.max(this.weh, staerke)); }
  // Kreuz am Fadenkreuz: der Schlag oder Schuss hat gesessen, rot: der Gegner fällt
  treffer(faellt = false) {
    this.ortWeg();
    const t = this.trefferEl ??= document.querySelector('#fadenkreuz .treffer'); if (!t) return;
    t.classList.toggle('faellt', faellt); t.classList.remove('an'); void t.getBoundingClientRect(); t.classList.add('an');
  }
  // { text, unter, ort }: ort = Name der Insel beim Ankommen, bleibt länger stehen. Lange Hinweise auch, je nach Länge bis 5,5 s
  meldung(m) {
    if (!m) return;
    this.meldungEl.classList.toggle('ort', !!m.ort);
    this.meldungEl.querySelector('b').textContent = m.text;
    this.meldungEl.querySelector('span').textContent = m.unter || '';
    this.meldungEl.classList.remove('an'); void this.meldungEl.offsetWidth; this.meldungEl.classList.add('an');
    const dauer = m.ort ? 5400 : Math.max(2800, 1400 + 48 * (m.unter || '').length); this.meldungEl.style.animationDuration = dauer + 'ms'; this.meldungBis = performance.now() + dauer;   // so lange steht sie (hud.css); am Handy warten Untertitel darauf
    clearTimeout(this.meldungUhr); this.meldungUhr = setTimeout(() => this.meldungEl.classList.remove('an'), dauer + 50);
  }

  // Beginnt der Kampf schon beim Ankommen, macht der Name der Insel Platz: er lag sonst über Namen und Schadenszahlen der Gegner
  ortWeg() {
    const m = this.meldungEl; if (!m.classList.contains('ort') || !m.classList.contains('an')) return;
    const o = getComputedStyle(m).opacity; clearTimeout(this.meldungUhr); m.classList.remove('an'); m.animate([{ opacity: o }, { opacity: 0 }], { duration: 320, easing: 'ease-out' }); this.meldungBis = performance.now() + 320;
  }

  // Taste k ist neu gelernt: der Kreis glüht auf und schlägt eine Zeit lang, bis er einmal gedrückt wurde
  erwacht(k) { const c = this.kreise[k]; if (!c) return; c.classList.remove('erwacht'); void c.offsetWidth; c.classList.add('erwacht'); }

  bild(stand, zielt, block = null) {
    if (stand.wahl !== this.wahl || stand.klasse !== this.klasse || stand.element !== this.element) {
      this.wahl = stand.wahl; this.klasse = stand.klasse; this.element = stand.element;
      const K = KLASSEN[stand.klasse];
      this.lage.querySelector('.wappen').innerHTML = K?.zeichen || ''; this.lage.style.setProperty('--k', K?.farbe || '#c9a96a');
      this.leiste.hidden = stand.waffen.length < 2;   // eine Waffe: nichts zu wählen
      this.felder.forEach((f, i) => { f.hidden = i >= stand.waffen.length; });
      stand.waffen.forEach((w, i) => { this.felder[i].querySelector('span').textContent = w.titel; this.felder[i].classList.toggle('an', i === stand.wahl); });
      this.platz = null;
    }
    // Schlund setzen: Hinweis tauscht, der Ulti-Kreis zeigt, dass er wartet
    if (!!stand.platz !== this.platz) {
      this.platz = !!stand.platz;
      this.hinweis.textContent = PAD.worte(this.platz ? 'Schlund setzen: linke Maus oder F · rechte Maus: abbrechen' : stand.waffen[stand.wahl]?.hinweis || '');
      this.hinweis.classList.toggle('setzen', this.platz);
      // je Waffe nur einmal je Sitzung (Video 16.12.: stand nach jedem Inselwechsel wieder 8 s über der Leiste)
      let gesehen = false;
      if (!this.platz) try { const k = 'ashveil.hinweis.' + (stand.waffen[stand.wahl]?.name || ''); gesehen = sessionStorage.getItem(k) === '1'; sessionStorage.setItem(k, '1'); } catch (e) { /* ohne Speicher */ }
      if (!gesehen) { this.hinweis.classList.remove('neu'); void this.hinweis.offsetWidth; this.hinweis.classList.add('neu'); }
      this.hinweisAb = gesehen ? -1e9 : performance.now();
      this.kreise.f.classList.toggle('setzt', this.platz);
    }
    // Der Waffenhinweis ist eine Lernhilfe: nach 8 s blendet er aus (beim Schlund setzen bleibt er)
    schalt(this.hinweis, 'still', !this.platz && performance.now() - (this.hinweisAb ?? 0) > 8000);
    // Fähigkeiten: Abklingzeit als dunkler Kreisausschnitt mit Sekunden, die Ulti füllt ihren Rand
    schalt(this.faehig, 'an', stand.faehig);
    if (stand.faehig) for (const k in this.kreise) { const weg = !stand.faehig.some(f => f.k === k); if (this.kreise[k].hidden !== weg) this.kreise[k].hidden = weg; }
    if (stand.faehig) for (const f of stand.faehig) {
      const c = this.kreise[f.k];
      // Element gewechselt: anderes Zeichen, Ulti-Kreis in der Kante des Elements
      if (f.zeichen && c.dataset.zeichen !== f.zeichen && ZEICHEN[f.zeichen]) { c.querySelector('svg').outerHTML = ZEICHEN[f.zeichen]; c.dataset.zeichen = f.zeichen; }
      if (f.farbe && c.dataset.farbe !== f.farbe) { c.style.setProperty('--f', f.farbe); c.dataset.farbe = f.farbe; }
      const bereit = !f.zu && (f.ulti ? f.ladung >= 1 : f.rest <= 0);
      const sek = c._sek ??= c.querySelector('.sek');
      schalt(c, 'zu', f.zu);
      if (f.zu) {   // noch nicht gelernt (feldzug/weg.js): nur die Stufe, ab der sie da ist
        setzText(sek, f.zu); setzStil(c, '--r', '0'); setzStil(c, '--l', '0');
      } else if (f.ulti) {
        setzStil(c, '--l', f.ladung.toFixed(3));
        setzText(c._titel ??= c.querySelector('.titel'), f.titel);
        setzText(sek, bereit ? '' : Math.floor(f.ladung * 100) + '%');
        setzStil(c, '--r', '0');
      } else {
        setzStil(c, '--r', (f.rest / f.max).toFixed(3));
        setzText(sek, f.rest > 0 ? (f.rest < 1 ? f.rest.toFixed(1) : Math.ceil(f.rest)) : '');
      }
      schalt(c, 'bereit', bereit);
      if (!bereit && !f.zu && c.classList.contains('erwacht')) c.classList.remove('erwacht');   // benutzt: der Ruf hat gewirkt
      if (bereit && this.bereitAlt[f.k] === false) { c.classList.remove('frisch'); void c.offsetWidth; c.classList.add('frisch'); }
      this.bereitAlt[f.k] = bereit;
      if (c.title !== f.titel) c.title = f.titel;
    }
    if (stand.wartet) {
      const c = this.kreise[stand.wartet];
      if (c && !c.classList.contains('nein')) {
        c.classList.add('nein'); setTimeout(() => c.classList.remove('nein'), 320);
        const f = stand.faehig?.find(x => x.k === stand.wartet);
        if (f) {
          this.grund.textContent = stand.wartetGrund ? stand.wartetGrund : f.ulti ? `${f.titel}: lädt noch (${Math.floor(f.ladung * 100)} %)`
            : `${f.titel}: noch ${f.rest < 1 ? f.rest.toFixed(1).replace('.', ',') : Math.ceil(f.rest)} s`;
          this.grund.classList.add('an'); clearTimeout(this.grundUhr); this.grundUhr = setTimeout(() => this.grund.classList.remove('an'), 1400);
        }
      }
    }
    // Nachladen (Muskete, Pistole): Ring ums Fadenkreuz, der sich schließt
    const w = stand.waffen[stand.wahl], N = this.nachladen ??= document.querySelector('#fadenkreuz .nachladen'), laedt = !!w?.schuss && w.laden > 0;
    schalt(N, 'an', laedt);
    if (laedt) setzStil(N.firstElementChild, 'strokeDasharray', ((1 - w.laden) * 100).toFixed(1) + ' 100');
    const l = stand.ladung;
    schalt(this.ladung, 'an', l > 0.01);
    schalt(this.ladung, 'voll', l >= 1);
    setzStil(this.ladung.firstChild, 'transform', `scaleX(${l.toFixed(3)})`);
    schalt(document.body, 'zielt', zielt);
    // Schusslinie blockiert: Fadenkreuz grau, kleines Kreuz dort, wo der Schuss an der Wand endet
    schalt(document.body, 'blockiert', block);
    if (block) { this.block ??= document.getElementById('blockpunkt'); if (this.block) setzStil(this.block, 'transform', `translate(${block.x.toFixed(1)}px, ${block.y.toFixed(1)}px)`); }
  }
}
