// Zeichen der Fähigkeiten (einfache Linien). Feuer: Kette aus Irrlicht, Glutring, Schlund (Kugel mit Riss und Ringen).
// Dunkle Blitze: Gabelblitz (Blitz teilt sich), Blitzsprung (Blitz mit Pfeil), Gewitter (Wolke mit Blitz)
const ZEICHEN = {
  kette: '<svg viewBox="0 0 32 32"><path d="M5 22l7-6-2 7 9-10-2 7 10-9"/><circle cx="5" cy="22" r="1.6"/><circle cx="27" cy="11" r="1.6"/></svg>',
  glut: '<svg viewBox="0 0 32 32"><circle cx="16" cy="18" r="10"/><path d="M16 6c-3 4 2 5-1 9 3-1 4-3 3-5 2 2 2 5 0 7"/></svg>',
  schlund: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="7"/><path d="M16 10.5c1.3 2.2 1.3 8.8 0 11-1.3-2.2-1.3-8.8 0-11z"/><ellipse cx="16" cy="16" rx="13" ry="4.5" transform="rotate(-24 16 16)"/></svg>',
  gabel: '<svg viewBox="0 0 32 32"><path d="M6 6l7 8-3 2 6 5"/><path d="M16 21l-4 6M16 21l10 3M16 21l5-9 6-3"/></svg>',
  sprung: '<svg viewBox="0 0 32 32"><path d="M4 24l7-8-1 5 8-9-1 5 9-8"/><path d="M21 6h6v6"/></svg>',
  gewitter: '<svg viewBox="0 0 32 32"><path d="M8 17a5 5 0 0 1 1-9.9 7 7 0 0 1 13.4 1.3A4.4 4.4 0 0 1 23 17z"/><path d="M17 17l-4 6h5l-3 6"/></svg>',
};
const START = { q: 'kette', e: 'glut', f: 'schlund' };
// Anzeige für den Kampf: Waffenleiste unten (Taste, Name, Nachladen), Hinweis zur gewählten Waffe, Ladebalken unter dem Fadenkreuz.
export class Kampfanzeige {
  constructor() {
    const leiste = document.createElement('div');
    leiste.id = 'waffenleiste';
    this.felder = [];
    for (let i = 0; i < 5; i++) {
      const f = document.createElement('div');
      f.className = 'feld';
      f.innerHTML = `<kbd>${i + 1}</kbd><span></span><i></i>`;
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
    this.lage.innerHTML = '<div class="stufe"><small>Stufe</small><b>1</b></div>'
      + '<div class="leisten"><div class="leben"><i class="nach"></i><i class="wert"></i><span></span></div><div class="xp"><i class="wert"></i></div></div>';
    this.meldungEl = document.createElement('div');
    this.meldungEl.id = 'meldung';
    this.meldungEl.innerHTML = '<b></b><span></span>';
    this.schmerzEl = document.createElement('div');
    this.schmerzEl.id = 'schmerz';
    this.gefallen = document.createElement('div');
    this.gefallen.id = 'gefallen';
    this.gefallen.innerHTML = '<b>Gefallen</b><span>Gleich geht es am Rand des Kampfplatzes weiter</span>';
    // Fähigkeiten: Q und E klein, F (Ulti) groß
    this.faehig = document.createElement('div');
    this.faehig.id = 'faehig';
    this.kreise = {};
    for (const [k, taste, gross] of [['q', 'Q', false], ['e', 'E', false], ['f', 'F', true]]) {
      const c = document.createElement('div');
      c.className = 'kreis' + (gross ? ' gross' : '');
      c.innerHTML = (gross ? '<span class="titel"></span><i class="fuell"></i>' : '') + ZEICHEN[START[k]] + '<i class="abkl"></i><span class="sek"></span><kbd>' + taste + '</kbd>';
      c.dataset.zeichen = START[k];
      this.faehig.appendChild(c);
      this.kreise[k] = c;
    }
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
    const q = this.lage;
    q.querySelector('.leben .wert').style.transform = `scaleX(${anteil.toFixed(4)})`;
    q.querySelector('.leben .nach').style.transform = `scaleX(${this.nach.toFixed(4)})`;
    q.querySelector('.leben span').textContent = Math.ceil(z.leben) + ' / ' + z.max;
    q.querySelector('.xp .wert').style.transform = `scaleX(${Math.min(1, z.xp / z.noetig()).toFixed(4)})`;
    q.classList.toggle('knapp', anteil < 0.3 && !z.tot);
    if (z.stufe !== this.stufe) {
      const hoch = this.stufe > 0;
      this.stufe = z.stufe;
      q.querySelector('.stufe b').textContent = z.stufe;
      if (hoch) { q.classList.remove('aufstieg'); void q.offsetWidth; q.classList.add('aufstieg'); }
    }
    this.weh = Math.max(0, this.weh - dt * 2.2);
    this.schmerzEl.style.opacity = this.weh.toFixed(3);
    this.gefallen.classList.toggle('an', z.tot);
  }
  schmerz(staerke) { this.weh = Math.min(1, Math.max(this.weh, staerke)); }
  meldung(m) {
    if (!m) return;
    this.meldungEl.querySelector('b').textContent = m.text;
    this.meldungEl.querySelector('span').textContent = m.unter || '';
    this.meldungEl.classList.remove('an'); void this.meldungEl.offsetWidth; this.meldungEl.classList.add('an');
  }

  bild(stand, zielt) {
    if (stand.wahl !== this.wahl || stand.klasse !== this.klasse || stand.element !== this.element) {
      this.wahl = stand.wahl; this.klasse = stand.klasse; this.element = stand.element;
      this.felder.forEach((f, i) => { f.hidden = i >= stand.waffen.length; });
      stand.waffen.forEach((w, i) => { this.felder[i].querySelector('span').textContent = w.titel; this.felder[i].classList.toggle('an', i === stand.wahl); });
      this.platz = null;
    }
    // Schlund setzen: Hinweis tauscht, der Ulti-Kreis zeigt, dass er wartet
    if (!!stand.platz !== this.platz) {
      this.platz = !!stand.platz;
      this.hinweis.textContent = this.platz ? 'Schlund setzen: linke Maus oder F · rechte Maus: abbrechen' : stand.waffen[stand.wahl]?.hinweis || '';
      this.hinweis.classList.toggle('setzen', this.platz);
      this.hinweis.classList.remove('neu'); void this.hinweis.offsetWidth; this.hinweis.classList.add('neu');
      this.kreise.f.classList.toggle('setzt', this.platz);
    }
    // Fähigkeiten: Abklingzeit als dunkler Kreisausschnitt mit Sekunden, die Ulti füllt ihren Rand
    this.faehig.classList.toggle('an', !!stand.faehig);
    if (stand.faehig) for (const f of stand.faehig) {
      const c = this.kreise[f.k];
      // Element gewechselt: anderes Zeichen, Ulti-Kreis in der Kante des Elements
      if (f.zeichen && c.dataset.zeichen !== f.zeichen && ZEICHEN[f.zeichen]) { c.querySelector('svg').outerHTML = ZEICHEN[f.zeichen]; c.dataset.zeichen = f.zeichen; }
      if (f.farbe && c.dataset.farbe !== f.farbe) { c.style.setProperty('--f', f.farbe); c.dataset.farbe = f.farbe; }
      const bereit = f.ulti ? f.ladung >= 1 : f.rest <= 0;
      if (f.ulti) {
        c.style.setProperty('--l', f.ladung.toFixed(3));
        c.querySelector('.titel').textContent = f.titel;
        c.querySelector('.sek').textContent = bereit ? '' : Math.floor(f.ladung * 100) + '%';
        c.style.setProperty('--r', '0');
      } else {
        c.style.setProperty('--r', (f.rest / f.max).toFixed(3));
        c.querySelector('.sek').textContent = f.rest > 0 ? (f.rest < 1 ? f.rest.toFixed(1) : Math.ceil(f.rest)) : '';
      }
      c.classList.toggle('bereit', bereit);
      if (bereit && this.bereitAlt[f.k] === false) { c.classList.remove('frisch'); void c.offsetWidth; c.classList.add('frisch'); }
      this.bereitAlt[f.k] = bereit;
      c.title = f.titel;
    }
    if (stand.wartet) { const c = this.kreise[stand.wartet]; if (c && !c.classList.contains('nein')) { c.classList.add('nein'); setTimeout(() => c.classList.remove('nein'), 320); } }
    stand.waffen.forEach((w, i) => {
      const f = this.felder[i];
      f.querySelector('i').style.transform = `scaleX(${w.laden.toFixed(3)})`;
      f.classList.toggle('laedt', w.laden > 0);
    });
    const l = stand.ladung;
    this.ladung.classList.toggle('an', l > 0.01);
    this.ladung.classList.toggle('voll', l >= 1);
    this.ladung.firstChild.style.transform = `scaleX(${l.toFixed(3)})`;
    document.body.classList.toggle('zielt', !!zielt);
  }
}
