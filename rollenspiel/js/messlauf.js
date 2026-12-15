// Messlauf (Review Punkt 2): Leistung auf dem eigenen Rechner messen, immer gleich ablaufend.
// Vier Szenarien hintereinander, je 5 s Anlauf (zählt nicht) und 90 s Messung. Der Messlauf steuert Held und Kamera selbst
// (Maus und Tasten ruhen), der Held nimmt keinen Schaden. Esc hält an, weiter mit Klick ins Bild.
// Gemessen je Bild: Bildzeit (Abstand der Bilder), CPU-Zeit (Rechnen und Zeichnen-Befehle dieses Bildes), Zeichenaufrufe,
// Dreiecke; je Sekunde: sichtbare Objekte, Geometrien, Texturen, JS-Speicher. Ergebnis als Text zum Kopieren.
// Ziel (Review): 60 Bilder/s, 95 % der Bilder ≤ 20 ms, 99 % ≤ 33 ms, keine Spitzen über 100 ms nach dem Anlauf.
export const ZIEL = { fps: 58, p95: 20, p99: 33, spitze: 100 };

const SZENARIEN = [
  { id: 'leerlauf', titel: 'Leerlauf', text: 'Lichtung, Kamera dreht sich' },
  { id: 'gegner', titel: 'Gegner', text: 'ganze Welle (5) greift an, Held schlägt zurück' },
  { id: 'feuer', titel: 'Zauber', text: 'Feuerball voll, Kette, Ring, Kugel im Wechsel' },
  { id: 'ulti', titel: 'Ulti', text: 'Ulti des Magiers alle 7 s' },
];

const TASTE = { Maus0: 'Maus', KeyQ: 'Q', KeyE: 'E', KeyR: 'R', KeyF: 'Ulti' };
const quantil = (s, q) => s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0;
const mittel = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const z = (x, n = 1) => Number.isFinite(x) ? x.toFixed(n).replace('.', ',') : '–';

export class Messlauf {
  // k: { steuerung, kam, waffen, gegner, kampfplatz, zustand, eingabe, grafik, version, meldung(text, unter), fertig(bericht) }
  constructor(k, { dauer = 90, anlauf = 5, nur = null } = {}) {
    this.k = k; this.dauer = dauer; this.anlauf = anlauf;
    this.liste = nur?.length ? SZENARIEN.filter(s => nur.includes(s.id)) : SZENARIEN;
    this.aktiv = false;
  }

  starten() {
    const { waffen } = this.k;
    this.vorher = { klasse: waffen.klasse, waffe: waffen.waffe?.name };
    this.ergebnisse = [];
    this.i = -1; this.aktiv = true;
    this.k.zustand.unverwundbar = true;
    this.beginn = new Date();
    this.spitzen = [];
    this.pipelinesZaehlen();
    this.naechstes();
  }

  // Neue Shader (Pipelines) je Bild zählen: unter WebGPU kostet jede neue Pipeline den Treiber oft Dutzende ms
  pipelinesZaehlen() {
    const be = this.k.grafik.r.backend;
    this.neuePipes = []; this.ereignisse = [];
    if (!be || be._messZaehler) return;
    be._messZaehler = true;
    for (const f of ['createRenderPipeline', 'createComputePipeline']) {
      const alt = be[f]; if (typeof alt !== 'function') continue;
      const ml = this;
      be[f] = function (...a) {
        if (ml.aktiv) { const m = a[0]?.material; ml.neuePipes.push(m ? (m.type || 'Material').replace(/NodeMaterial$|Material$/, '') + (m.name ? ' ' + m.name : '') : f === 'createComputePipeline' ? 'Compute' : '?'); }
        return alt.apply(this, a);
      };
    }
  }
  merke(text) { if (this.aktiv && this.ereignisse.length < 8) this.ereignisse.push(text); }

  abbrechen() { if (this.aktiv) this.ende(true); }

  naechstes() {
    this.i++;
    if (this.i >= this.liste.length) return this.ende(false);
    const s = this.sz = this.liste[this.i];
    this.t = 0; this.takt = 0; this.zeiten = []; this.cpu = []; this.zeichnen = []; this.gpu = []; this.aufrufe = []; this.dreiecke = []; this.objekte = []; this.sek = 0;
    this.speicherVor = this.speicher(); this.davor = null;
    this.k.grafik.gpuZeiten?.splice(0);   // Grafikkarten-Zeiten vom Szenario davor verwerfen
    const { steuerung, kam, waffen, gegner, kampfplatz, eingabe } = this.k;
    this.loslassen();
    gegner.allesZurueck();
    for (const key of ['q', 'e', 'r']) { waffen.cd[key] = 0; waffen.fk.cd[key] = 0; }
    const ort = steuerung.fuss.clone().set(24.2, steuerung.fuss.y, 26);   // vor der Puppengruppe (Testgelände und Lichtung)
    if (s.id === 'gegner') {
      waffen.klasseSetzen(this.vorher.klasse, this.vorher.waffe);
      steuerung.zurueck(kampfplatz.mitte.clone(), 0); kam.gier = -Math.PI; kam.nick = -0.2;
    } else {
      if (s.id === 'feuer' || s.id === 'ulti') waffen.klasseSetzen('magier', 'buch');
      else waffen.klasseSetzen(this.vorher.klasse, this.vorher.waffe);
      steuerung.zurueck(ort, 0); kam.gier = -Math.PI; kam.nick = -0.12;
    }
    kam.kinoEnde?.();
    eingabe.unten.clear();
    this.k.meldung(`Messlauf ${this.i + 1}/${this.liste.length}: ${s.titel}`, `${s.text} · ${this.anlauf + this.dauer} s · Esc hält an`);
  }

  ende(abgebrochen) {
    const { waffen, zustand } = this.k;
    this.aktiv = false;
    this.loslassen();
    zustand.unverwundbar = false;
    this.k.gegner.allesZurueck();
    if (this.vorher) waffen.klasseSetzen(this.vorher.klasse, this.vorher.waffe);
    for (const key of ['q', 'e', 'r']) { waffen.cd[key] = 0; waffen.fk.cd[key] = 0; }
    this.k.kam.kinoEnde?.();
    const bericht = this.bericht(abgebrochen);
    try { localStorage.setItem('ashveil.messbericht', bericht); } catch (e) { /* ohne Speicher */ }
    this.k.fertig?.(bericht);
  }

  // Simulierte Eingaben (gelten wie echte Tasten, auch für die Fähigkeiten)
  druecken(code) { const e = this.k.eingabe; if (!e.unten.has(code)) { e.gedrueckt.add(code); this.merke(TASTE[code] || code); } e.unten.add(code); }
  loslassen(code = null) {
    const e = this.k.eingabe;
    for (const c of code ? [code] : [...e.unten]) if (e.unten.delete(c)) { e.losgelassen.add(c); this.merke((TASTE[c] || c) + ' los'); }
  }
  tippen(code) { const e = this.k.eingabe; e.gedrueckt.add(code); this.merke(TASTE[code] || code); }

  // vor den Spielschritten eines Bildes: Held und Kamera steuern
  steuern(dt) {
    if (!this.aktiv) return;
    const { kam, waffen, gegner, steuerung, kampfplatz } = this.k;
    const s = this.sz, t = this.t;
    if (s.id === 'leerlauf') { kam.gier = -Math.PI + t * 0.21; kam.nick = -0.12 + Math.sin(t * 0.3) * 0.08; }
    if (s.id === 'gegner') {
      // ganze Welle; fällt sie, kommt sie neu. Der Held dreht sich langsam und schlägt alle 0,9 s
      if (gegner.phase !== 'kampf' || !gegner.liste.some(g => g.aktiv && !g.tot)) { gegner.welle = 3; gegner.aufstellen(3, steuerung.fuss); gegner.phase = 'kampf'; gegner.phaseT = 0; this.merke('Welle'); }
      kam.gier = -Math.PI + Math.sin(t * 0.25) * 1.2; kam.nick = -0.2;
      const p = t % 0.9;
      if (p < dt) this.druecken('Maus0'); else if (p > 0.12 && this.k.eingabe.unten.has('Maus0')) this.loslassen('Maus0');
      if (steuerung.fuss.distanceTo(kampfplatz.mitte) > kampfplatz.radius * 0.6) steuerung.zurueck(kampfplatz.mitte.clone(), steuerung.blick);
    }
    if (s.id === 'feuer') {
      // 7,5 s Takt: 0–2,3 Feuerball laden, loslassen; 3,8 Q; 5,0 E; 6,2 und 6,9 kurze Kugeln
      const p = t % 7.5, war = (t - dt + 7.5) % 7.5, bei = x => (war < x && p >= x) || (x === 0 && (p < war || t < dt));
      kam.gier = -Math.PI + Math.sin(t * 0.2) * 0.25; kam.nick = -0.08;
      if (bei(0)) this.druecken('Maus0');
      if (bei(2.3)) this.loslassen('Maus0');
      if (bei(3.8)) { waffen.cd.q = 0; this.tippen('KeyQ'); }
      if (bei(5.0)) { waffen.cd.e = 0; this.tippen('KeyE'); }
      if (bei(6.2) || bei(6.9)) { this.druecken('Maus0'); this.loslassenBald = 0.06; }
    }
    if (s.id === 'ulti') {
      const p = t % 7, war = (t - dt + 7) % 7;
      kam.nick = kam.kino ? kam.nick : -0.1;
      if (!kam.kino) kam.gier = -Math.PI;
      if (war > p || t < dt) { waffen.ulti = 1; this.tippen('KeyF'); }
      if (war < 5.5 && p >= 5.5) kam.kinoEnde?.();
    }
    if (this.loslassenBald != null && (this.loslassenBald -= dt) <= 0) { this.loslassenBald = null; this.loslassen('Maus0'); }
  }

  // nach dem Zeichnen eines Bildes: messen. laeuft = Spiel nicht pausiert (sonst ruht der Messlauf)
  bild(dtEcht, cpuMs, laeuft) {
    if (!this.aktiv || !laeuft) return;
    // nach einer Pause zählt das erste Bild nicht (sein Abstand enthält die Pause)
    if (this.warPause) { this.warPause = false; return; }
    this.t += dtEcht;
    // was im Bild davor geschah (dessen Arbeit steckt im Abstand zu diesem Bild), danach für dieses Bild neu sammeln
    const davor = this.davor || {}, toteJetzt = this.k.gegner.liste.reduce((n, g) => n + (g.aktiv && g.tot ? 1 : 0), 0);
    const heap = performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null, mem = this.k.grafik.r.info.memory || {};
    this.davor = { cpu: cpuMs, pipes: this.neuePipes || [], ereignisse: this.ereignisse || [], heap, geo: mem.geometries ?? 0, tex: mem.textures ?? 0, tote: toteJetzt };
    this.neuePipes = []; this.ereignisse = [];
    if (this.t < this.anlauf) return;
    if (dtEcht * 1000 > ZIEL.spitze && this.spitzen.length < 40) {
      const was = [...(davor.ereignisse || [])];
      if (davor.tote != null && toteJetzt > davor.tote) was.push((toteJetzt - davor.tote) + ' Gegner fällt');
      if (davor.pipes?.length || this.davor.pipes.length) { const p = [...(davor.pipes || []), ...this.davor.pipes]; was.push(p.length + ' neue Shader (' + [...new Set(p)].slice(0, 4).join(', ') + ')'); }
      if (davor.heap != null && heap != null && heap - davor.heap < -4) was.push('Speicher ' + z(heap - davor.heap, 0) + ' MB (Aufräumen)');
      if (davor.geo != null && this.davor.geo !== davor.geo) was.push('Geometrien ' + (this.davor.geo > davor.geo ? '+' : '') + (this.davor.geo - davor.geo));
      if (davor.tex != null && this.davor.tex !== davor.tex) was.push('Texturen ' + (this.davor.tex > davor.tex ? '+' : '') + (this.davor.tex - davor.tex));
      this.spitzen.push({ titel: this.sz.titel, t: this.t - this.anlauf, ms: dtEcht * 1000, cpuDavor: davor.cpu, cpu: cpuMs, was });
    }
    const { grafik } = this.k, info = grafik.r.info;
    this.zeiten.push(dtEcht * 1000); this.cpu.push(cpuMs);
    if (grafik.zeitBild != null) this.zeichnen.push(grafik.zeitBild);
    if (grafik.gpuZeiten?.length) this.gpu.push(...grafik.gpuZeiten.splice(0));
    this.aufrufe.push(info.render.drawCalls ?? info.render.calls ?? 0);
    this.dreiecke.push(info.render.triangles ?? 0);
    this.sek += dtEcht;
    if (this.sek >= 1) { this.sek = 0; this.objekte.push(this.sichtbar()); }
    if (this.t >= this.anlauf + this.dauer) { this.auswerten(); this.naechstes(); }
  }
  pausiert() { if (this.aktiv) this.warPause = true; }

  sichtbar() {
    let n = 0;
    this.k.grafik.szene.traverseVisible(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) n++; });
    return n;
  }
  speicher() {
    const m = this.k.grafik.r.info.memory || {};
    return { geo: m.geometries ?? 0, tex: m.textures ?? 0, heap: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null };
  }

  auswerten() {
    const s = [...this.zeiten].sort((a, b) => a - b), c = [...this.cpu].sort((a, b) => a - b), zb = [...this.zeichnen].sort((a, b) => a - b), gp = [...this.gpu].sort((a, b) => a - b);
    const sum = this.zeiten.reduce((a, b) => a + b, 0);
    const nach = this.speicher();
    const r = {
      id: this.sz.id, titel: this.sz.titel, bilder: s.length,
      fps: sum > 0 ? s.length / (sum / 1000) : 0,
      median: quantil(s, 0.5), p95: quantil(s, 0.95), p99: quantil(s, 0.99), max: s[s.length - 1] || 0,
      ueber33: s.filter(x => x > 33).length, ueber100: s.filter(x => x > 100).length,
      cpu50: quantil(c, 0.5), cpu95: quantil(c, 0.95), zeichnen50: zb.length ? quantil(zb, 0.5) : NaN,
      gpu50: gp.length ? quantil(gp, 0.5) : NaN, gpu95: gp.length ? quantil(gp, 0.95) : NaN,
      aufrufe: mittel(this.aufrufe), aufrufeMax: Math.max(0, ...this.aufrufe),
      dreiecke: mittel(this.dreiecke), objekte: mittel(this.objekte),
      vor: this.speicherVor, nach,
    };
    r.ok = r.fps >= ZIEL.fps && r.p95 <= ZIEL.p95 && r.p99 <= ZIEL.p99 && r.ueber100 === 0;
    this.ergebnisse.push(r);
  }

  bericht(abgebrochen) {
    const { grafik, version } = this.k, cv = grafik.r.domElement;
    const ua = navigator.userAgent.match(/(Edg|OPR|Chrome|Firefox|Version)\/[\d.]+/g)?.join(' ') || navigator.userAgent;
    const kopf = [
      `Ashveil Messlauf ${version} · ${this.beginn.toLocaleString('de-DE')}${abgebrochen ? ' · ABGEBROCHEN' : ''}`,
      `Technik ${grafik.backend} · Grafik ${grafik.stufe} · Pixeldichte ${z(grafik.r.getPixelRatio?.() ?? devicePixelRatio, 2)} · Bild ${cv.width}×${cv.height} · Fenster ${innerWidth}×${innerHeight}`,
      `Browser ${ua} · Kerne ${navigator.hardwareConcurrency || '?'}${navigator.deviceMemory ? ' · ' + navigator.deviceMemory + ' GB' : ''} · je Szenario ${this.anlauf} s Anlauf + ${this.dauer} s`,
      `Grafikkarte ${grafik.karte?.() || '?'}`,
      `Ziel: ${ZIEL.fps}+ Bilder/s, p95 ≤ ${ZIEL.p95} ms, p99 ≤ ${ZIEL.p99} ms, keine Spitze über ${ZIEL.spitze} ms`,
      '',
    ];
    const spalten = ['Szenario', 'Bilder/s', 'Median', 'p95', 'p99', 'Max', '>33', '>100', 'CPU 50/95', 'Zeichnen', 'GPU 50/95', 'Aufrufe', 'Dreiecke', 'Objekte', 'Geo/Tex', 'Speicher', 'Ziel'];
    const zeilen = this.ergebnisse.map(r => [
      r.titel, z(r.fps, 0), z(r.median), z(r.p95), z(r.p99), z(r.max, 0), String(r.ueber33), String(r.ueber100),
      z(r.cpu50) + '/' + z(r.cpu95), z(r.zeichnen50), Number.isFinite(r.gpu50) ? z(r.gpu50) + '/' + z(r.gpu95) : '–', Math.round(r.aufrufe) + ' (' + r.aufrufeMax + ')', Math.round(r.dreiecke / 1000) + ' k', String(Math.round(r.objekte)),
      `${r.vor.geo}→${r.nach.geo}/${r.vor.tex}→${r.nach.tex}`,
      r.nach.heap != null ? `${Math.round(r.vor.heap)}→${Math.round(r.nach.heap)} MB` : '–',
      r.ok ? 'ja' : 'nein',
    ]);
    const breite = spalten.map((sp, i) => Math.max(sp.length, ...zeilen.map(zl => zl[i].length)));
    const fmt = zl => zl.map((x, i) => i === 0 ? x.padEnd(breite[i]) : x.padStart(breite[i])).join('  ');
    const fuss = [
      '',
      'Zeiten in ms. CPU = Rechnen und Zeichen-Befehle je Bild, Zeichnen = davon die Zeichen-Befehle (Median). GPU = Rechenzeit der Grafikkarte je Bild',
      '(nur WebGPU, Start über „Leistung messen“). Liegt die Bildzeit weit über CPU und GPU, wartet das Spiel auf den Browser.',
      'Objekte = sichtbare Meshes/Teilchen-Gruppen im Mittel. Geo/Tex und Speicher: vor → nach dem Szenario (wächst es stetig, bleibt etwas liegen).',
      'Zu zweit (Mitspieler) misst der Lauf noch nicht.',
    ];
    const sp = this.spitzen || [];
    const spitzen = !sp.length ? [] : [
      '',
      `Spitzen über ${ZIEL.spitze} ms (Zeit im Szenario · Bildabstand · CPU des Bildes davor / dieses Bildes · was im Bild davor geschah):`,
      ...sp.slice(0, 25).map(x => `${x.titel.padEnd(9)} ${z(x.t).padStart(5)} s  ${z(x.ms, 0).padStart(4)} ms  CPU ${z(x.cpuDavor ?? NaN, 0)}/${z(x.cpu, 0)} ms  ${x.was.join(' · ') || 'nichts Bekanntes (Browser, Grafiktreiber oder Speicher)'}`),
      ...(sp.length > 25 ? [`… und ${sp.length - 25} weitere`] : []),
    ];
    return [...kopf, fmt(spalten), ...zeilen.map(fmt), ...spitzen, ...fuss].join('\n');
  }
}
