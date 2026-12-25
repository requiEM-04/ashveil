// Hänger merken (25.12.): Auf dem Handy lässt sich kein Messwerkzeug anschließen. Darum schreibt das Spiel selbst mit, wann ein Bild
// deutlich länger dauerte als die Bilder davor, was der Held gerade tat und was die Grafik in dem Moment Neues anlegte.
// Ansehen: Pause, Einstellungen, „Hakt es?“ (eine Seite, gemacht für ein Bildschirmfoto). Läuft auf dem Handy immer, sonst mit ?haenger.
//
// Ablauf je Bild: beginn(jetzt) ganz vorn in der Schleife (misst das Bild davor), ende() ganz hinten (Rechenzeit), stand(…) dazwischen.
// Kosten: ein paar Vergleiche je Bild. Sortiert wird nur alle 30 Bilder, gezeichnet nur auf Knopfdruck.
const AN = !!globalThis.HANDY?.an || new URLSearchParams(location.search).has('haenger');
const MERKEN = 60, NACH = 1.6;   // so viele Hänger bleiben, so lange (s) gilt ein Zauber noch als Auslöser (Flug und Einschlag)

class Haenger {
  constructor() {
    this.an = AN; this.liste = []; this.zahl = 0; this.ort = null; this.zeit = 0; this.bilder = 0; this.laeuft = false;
    this.letzte = new Float32Array(60); this.n = 0; this.norm = 1000 / 60;
    this.t0 = 0; this.rechnen = 0; this.neu = this.leer(); this.davor = [];
    this.tun = ''; this.tunSeit = 9; this.gang = ''; this.rest = {}; this.nun = null; this.gier = 0; this.fenster = ''; this.ruhe = 0;
  }
  leer() { return { shader: 0, bilder: 0, groesste: 0, teile: 0, ton: 0, sichern: 0, stufe: '', fenster: false }; }

  // Zählwerke an die Grafik hängen (einmal je Seite, der Renderer bleibt über Inselwechsel). Gezählt wird nur, was selten vorkommt
  anhaengen(grafik) {
    this.grafik = grafik;
    const gl = grafik.r?.backend?.gl; if (!this.an || !gl || gl.haenger) return;
    gl.haenger = true;
    const um = (o, name, vorher) => { const f = o[name]; if (f) o[name] = function (...a) { vorher(...a); return f.apply(this, a); }; };
    um(gl, 'linkProgram', () => { this.neu.shader++; });
    um(gl, 'texStorage2D', (z, s, f, b, h) => { this.neu.bilder++; this.neu.groesste = Math.max(this.neu.groesste, b, h); });
    um(gl, 'texStorage3D', (z, s, f, b, h) => { this.neu.bilder++; this.neu.groesste = Math.max(this.neu.groesste, b, h); });
    const alt = grafik.aufloesung; grafik.aufloesung = f => { const vor = grafik.skala ?? 1; alt.call(grafik, f); if ((grafik.skala ?? 1) !== vor) this.neu.stufe = Math.round(grafik.skala * 100) + ' %'; };
    const S = Storage.prototype, setzen = S.setItem, ich = this;
    S.setItem = function (...a) { const t = performance.now(); setzen.apply(this, a); ich.neu.sichern += performance.now() - t; };
    const A = globalThis.AudioContext?.prototype || globalThis.webkitAudioContext?.prototype;
    if (A) for (const n of ['createBuffer', 'decodeAudioData']) um(A, n, () => { this.neu.ton++; });
  }

  // Anfang eines Bildes: Zeit seit dem letzten Anfang = Dauer des letzten Bildes
  beginn(jetzt, spielt) {
    if (!this.an) return;
    const ms = jetzt - this.t0; this.t0 = jetzt;
    const teile = this.grafik?.r._objects?._renderObjects?.size || 0;
    if (this.teile && teile > this.teile) this.neu.teile = teile - this.teile; this.teile = teile;
    const f = innerWidth + '×' + innerHeight; if (this.fenster && f !== this.fenster) this.neu.fenster = true; this.fenster = f;
    // Nach Pause, Tabwechsel oder Tafel zählen die ersten Bilder nicht
    if (!spielt || !this.laeuft || document.hidden) { this.laeuft = !!spielt; this.ruhe = 3; }
    else if (this.ruhe > 0) this.ruhe--;
    else if (ms < 5000) {
      this.zeit += ms / 1000; this.bilder++; this.tunSeit += ms / 1000;
      if (this.n > 30 && ms > Math.max(this.norm * 2.4, this.norm + 24)) this.merken(ms);
      this.letzte[this.n++ % 60] = ms;
      if (this.n % 30 === 0) { const s = Array.from(this.letzte.subarray(0, Math.min(60, this.n))).sort((a, b) => a - b); this.norm = s[s.length >> 1]; }
    }
    // Neues wirkt oft erst ein, zwei Bilder später (die Grafik arbeitet hinterher)
    this.davor.unshift(this.neu); if (this.davor.length > 2) this.davor.length = 2; this.neu = this.leer();
  }
  ende() { if (this.an) this.rechnen = performance.now() - this.t0; }

  // Was tut der Held? s: waffen.stand(), dazu die laufende Bewegung. Eine Fähigkeit erkennt man daran, dass ihre Wartezeit hochspringt
  stand(waffen, s, { tempo = 0, amBoden = true, gier = 0, dt = 0.016 } = {}) {
    if (!this.an) return;
    for (const f of s.faehig || []) {
      const war = this.rest[f.k], ist = f.k === 'f' ? 1 - (f.ladung ?? 0) : f.rest || 0;
      if (war != null && ist > war + 0.4) this.tat(f.titel || f.taste); this.rest[f.k] = ist;
    }
    const nun = waffen.zauberNun || waffen.angriff;
    if (nun && nun !== this.nun) { if (nun.art === 'lang' || nun.art === 'laden' || nun.laden) this.tat('Aufladen'); else if (nun.art === 'kurz') this.tat('Wurf'); else if (nun === waffen.angriff) this.tat(nun.art === 'schuss' ? 'Schuss' : 'Hieb'); }
    else if (nun?.phase && nun.phase !== this.phase && nun.phase !== 'laden') this.tat('Geladener Wurf');
    if (nun?.phase === 'laden' || nun?.laden) this.tunSeit = 0;   // Aufladen dauert, solange der Finger hält
    this.nun = nun; this.phase = nun?.phase;
    const dreh = Math.abs(Math.atan2(Math.sin(gier - this.gier), Math.cos(gier - this.gier))) / Math.max(0.001, dt); this.gier = gier;
    this.gang = !amBoden ? 'Sprung' : tempo > 0.6 ? 'Laufen' : dreh > 0.5 ? 'Umsehen' : 'Stehen';
  }
  tat(name) { this.tun = name; this.tunSeit = 0; }

  merken(ms) {
    const js = Math.min(ms, this.rechnen), g = [], alle = [this.neu, ...this.davor], summe = k => alle.reduce((a, b) => a + b[k], 0);
    const stufe = alle.find(a => a.stufe)?.stufe, shader = summe('shader'), bilder = summe('bilder'), teile = summe('teile');
    if (stufe) g.push('Auflösung ' + stufe);
    if (alle.some(a => a.fenster)) g.push('Fenster');
    if (shader) g.push(shader + ' Shader');
    if (bilder && !stufe) g.push(bilder + (bilder > 1 ? ' Bilder' : ' Bild') + ' bis ' + Math.max(...alle.map(a => a.groesste)));
    if (teile) g.push(teile + ' neue Teile');
    if (summe('ton')) g.push('Ton');
    if (summe('sichern') > 4) g.push('Speichern');
    if (!g.length) g.push(js > ms * 0.6 ? 'Rechnen' : 'Grafik');
    this.zahl++;
    this.liste.push({ t: this.zeit, ms: Math.round(ms), js: Math.round(js), tun: this.tunSeit < NACH ? this.tun + (this.tunSeit > 0.25 ? ' +' + this.tunSeit.toFixed(1).replace('.', ',') + ' s' : '') : this.gang, grund: g.join(', ') });
    if (this.liste.length > MERKEN) this.liste.shift();
  }

  // ---------- Ansicht ----------
  knopf() {
    const k = document.querySelector('#haengerZeigen'); if (!k) return;
    if (!this.an) return;
    k.closest('.zeile').classList.remove('nur-handy');
    k.onclick = () => this.zeigen();
  }
  zeigen() {
    document.getElementById('haenger')?.remove();
    const uhr = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    const el = (t, text, k) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (k) e.className = k; return e; };
    const m = el('div'); m.id = 'haenger'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Hänger');
    const L = this.liste, kopf = el('div', null, 'kopf'), zurueck = el('button', 'Zurück'); zurueck.type = 'button'; zurueck.onclick = () => m.remove();
    kopf.append(el('h2', L.length ? `${this.zahl === 1 ? 'Ein Hänger' : this.zahl + ' Hänger'} in ${uhr(this.zeit)} min` : 'Bisher kein Hänger'), zurueck);
    const r = this.grafik, zahlen = el('p', `${this.zeit > 1 ? Math.round(this.bilder / this.zeit) : 0} Bilder/s · Auflösung ${Math.round((r?.skala ?? 1) * 100)} %`);
    // Was auf ein Bildschirmfoto passt: die 20 längsten, die neuesten zuerst
    const lang = [...L].sort((a, b) => b.ms - a.ms).slice(0, 20), o = el('ol');
    for (const h of [...L].reverse()) {
      if (!lang.includes(h)) continue;
      const z = el('li'); z.append(el('i', uhr(h.t)), el('b', h.ms + ' ms'), el('span', h.tun), el('em', h.grund + (h.js >= h.ms * 0.4 && h.grund !== 'Rechnen' ? ', Rechnen' : ''))); o.append(z);
    }
    m.append(kopf, zahlen, o, el('small', [this.ort?.(), globalThis.HANDY?.technik?.()].filter(Boolean).join(' · ')));
    document.body.append(m);
  }
}

export const HAENGER = globalThis.HAENGER ??= new Haenger();
