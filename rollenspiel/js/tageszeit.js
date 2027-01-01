// Tag und Nacht: Himmel, Nebel und Licht folgen der Uhrzeit (0 bis 24). Tag ist 12 Uhr, Nacht 0 Uhr.
// Mit „Wechsel an“ läuft die Uhr von selbst (ein ganzer Tag in DAUER Sekunden), sonst bleibt es bei der gewählten Zeit.
// Die Uhr geht beim nächsten Spielen dort weiter, wo sie stand. Ein neuer Feldzug beginnt in der blauen Stunde (BEGINN): das Feuer im Lager,
// die rote Säule am Himmel, danach die erste Nacht. Der helle Tag vergeht schneller als Abend und Nacht (GANG).
// Ein Klick auf Tag oder Nacht dreht die Uhr im Zeitraffer vorwärts dorthin, nicht mit einem harten Schnitt.
import * as T from 'drei';
import { LUFT, GEGENLICHT, LAUBTON } from './himmel.js?v=n0.135';

const SCHLUESSEL = 'ashveil.tageszeit';
const DAUER = 20 * 60;            // Sekunden für 24 Stunden bei GANG 1
const BEGINN = 18.75, MERKEN = 15;   // erste Stunde eines neuen Feldzugs; Sekunden Spielzeit zwischen zwei Speicherungen
const GANG = [[0, 1], [4.5, 1], [6, 0.8], [8, 1.7], [16, 1.7], [17, 0.75], [19.5, 0.75], [20.5, 1], [24, 1]];   // [Stunde, wie schnell]
const gang = u => { let i = 0; while (i < GANG.length - 2 && u > GANG[i + 1][0]) i++; const [a, x] = GANG[i], [b, y] = GANG[i + 1]; return x + (y - x) * Math.max(0, Math.min(1, (u - a) / (b - a))); };
const RAFFER = 9;                 // Stunden je Sekunde beim Umstellen

// Stimmungen nach Sonnenhöhe (-1 Mitternacht, 1 Mittag). Später Herbst in Nachtgotik: tiefe Sonne, bewölkter Himmel, Dunst.
// Himmel: horizont (= Farbe der Ferne) und zenit, schein = Leuchten im Dunst um Sonne oder Mond, wolkeHell/wolkeDunkel = Rand und Bauch
// der Wolken, bedeckt = Anteil. Licht: oben/unten/hemi = Himmelslicht, seite = Licht aus dem hellen Dunst, licht/staerke = Sonne, Mond.
// sicht = Meter, nach denen gut 60 % Dunst sind. belichtung = Blende. Die Nacht ist hell genug zum Kämpfen: kaltes Mondlicht, blaue Schatten.
const NACHT = { horizont: '#40545e', zenit: '#0a121a', schein: '#7f9cc0', wolkeHell: '#64798f', wolkeDunkel: '#1a2532', bedeckt: 0.5,
  oben: '#8b9db2', unten: '#2c2f32', seite: '#46545f', hemi: 1.6, licht: '#bed0e6', staerke: 2.8, sicht: 160, belichtung: 1.0 };
const MITTAG = { horizont: '#b8c0c4', zenit: '#46607c', schein: '#ffcf90', wolkeHell: '#efe6d6', wolkeDunkel: '#6f7a84', bedeckt: 0.6,
  oben: '#bcd0ea', unten: '#5a554e', seite: '#7a6a50', hemi: 2.0, licht: '#ffe0b2', staerke: 5.6, sicht: 260, belichtung: 0.95 };
export const STIMMUNG = [
  { ...NACHT, h: -1.0 },
  { ...NACHT, h: -0.3 },
  // Blaue Stunde: kühles Himmelslicht, am Rand glimmt es noch. Sonnenuntergang: nur die Sonne ist warm, die Schatten bleiben blau (sonst lag alles in Orange)
  { h: -0.1, horizont: '#6f6684', zenit: '#1a2542', schein: '#d0704a', wolkeHell: '#a8707a', wolkeDunkel: '#292c42', bedeckt: 0.55,
    oben: '#8794c4', unten: '#2f3040', seite: '#4a4664', hemi: 1.4, licht: '#b0b4dc', staerke: 1.5, sicht: 160, belichtung: 1.0 },
  { h: 0.06, horizont: '#d09a80', zenit: '#3e4c70', schein: '#ff8f4a', wolkeHell: '#ffb08a', wolkeDunkel: '#4c465e', bedeckt: 0.55,
    oben: '#93a0c4', unten: '#45404a', seite: '#6e566a', hemi: 1.35, licht: '#ffa45c', staerke: 4.9, sicht: 200, belichtung: 0.95 },
  { ...MITTAG, h: 0.4 },
  { ...MITTAG, h: 1.0 },
];
// Langer Winter im Norden (stimmung.polar): Die Sonne kommt nicht über den Rand. „Tag“ ist blaue Dämmerung mit einem warmen Streif im Süden, „Nacht“ die
// Nordlichtnacht. Schnee wirft viel Licht zurück, darum helles unten und weiche Schatten.
const POLARNACHT = { horizont: '#24424f', zenit: '#050a14', schein: '#7f9cc0', wolkeHell: '#3d5566', wolkeDunkel: '#0d1722', bedeckt: 0.34,
  oben: '#86a4bc', unten: '#4a5f70', seite: '#3d5a66', hemi: 1.15, licht: '#b4cfe6', staerke: 2.1, sicht: 190, belichtung: 1.0 };
const POLARTAG = { horizont: '#7c90a8', zenit: '#1c3254', schein: '#e8935f', wolkeHell: '#b59a96', wolkeDunkel: '#34455c', bedeckt: 0.56,
  oben: '#8fabd0', unten: '#5d6f86', seite: '#8a6a62', hemi: 1.12, licht: '#e6bda2', staerke: 1.75, sicht: 230, belichtung: 0.95 };
const POLAR = [{ ...POLARNACHT, h: -1.0 }, { ...POLARNACHT, h: -0.3 }, { ...POLARTAG, h: 0.1, horizont: '#8a7a88', zenit: '#14233f', schein: '#e07a4c', licht: '#dc9c86', staerke: 1.45, hemi: 1.0 }, { ...POLARTAG, h: 0.5 }, { ...POLARTAG, h: 1.0 }];
// Der erste Morgen nach dem langen Winter (Insel 26, this.morgen 0 … 1): Die Sonne kommt wirklich über den Rand, alles wird golden
const MORGEN = { horizont: '#e6a583', zenit: '#3f68a4', schein: '#ffcf80', wolkeHell: '#ffd9b4', wolkeDunkel: '#8b7488', bedeckt: 0.42,
  oben: '#a9bfe0', unten: '#8f7f70', seite: '#d08a50', hemi: 1.18, licht: '#ffc583', staerke: 4.6, sicht: 330, belichtung: 0.98 };
const FARBEN = ['horizont', 'zenit', 'schein', 'wolkeHell', 'wolkeDunkel', 'oben', 'unten', 'seite', 'licht'];
const F = {};
const farbe = hex => F[hex] || (F[hex] = new T.Color(hex));
const glatt = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const _z = new T.Color(), _f = new T.Color(), _s = new T.Vector3();
const MOND = new T.Vector3(-0.62, 0.5, -0.6).normalize();
const hell = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
// Farbe c in Richtung der Gebietsfarbe f ziehen (Anteil k), die Helligkeit bleibt; kein Kanal über 1 (Nebel und Himmel)
function toenen(c, f, k) {
  if (!(k > 0)) return;
  _z.copy(f).multiplyScalar(hell(c) / Math.max(1e-4, hell(f)));
  c.lerp(_z, k);
  const m = Math.max(c.r, c.g, c.b); if (m > 1) c.multiplyScalar(1 / m);
}

// Farbe c zu Anteil k in ein warmes Grau gleicher Helligkeit ziehen
function vergrauen(c, k) { const l = hell(c); _z.setRGB(l * 1.06, l * 0.985, l * 0.97); c.lerp(_z, k); }

export function tageszeitLesen() {
  try { const d = JSON.parse(localStorage.getItem(SCHLUESSEL)); if (d && (d.stand === 'tag' || d.stand === 'nacht')) return { stand: d.stand, lauf: d.lauf !== false, uhr: d.uhr >= 0 && d.uhr < 24 ? d.uhr : null }; } catch (e) { /* ohne Speicher */ }
  return { stand: 'nacht', lauf: true, uhr: null };
}
export function tageszeitMerken(d) { try { localStorage.setItem(SCHLUESSEL, JSON.stringify(d)); } catch (e) { /* ohne Speicher */ } }

export class Tageszeit {
  constructor(grafik, { beiHell = null } = {}) {
    this.g = grafik;
    this.beiHell = beiHell;
    const d = tageszeitLesen();
    this.lauf = d.lauf;
    this.uhr = d.uhr ?? (d.lauf ? BEGINN : d.stand === 'nacht' ? 0 : 12);
    this.gemerkt = 0;                 // Sekunden seit der letzten Speicherung
    this.ziel = null;                 // Zeitraffer bis zu dieser Stunde
    this.fremd = false;               // zu zweit als Gast: der Ersteller des Raums bestimmt die Zeit (nichts speichern)
    this.fest = false;                // Heimsuchung: die Uhr steht (festhalten), gespeichert wird dann nichts
    this.hell = null;
    this.nachtHell = 1;               // je Karte: dunkle Karten (dunkler Boden, Wald) brauchen nachts mehr Mond- und Himmelslicht
    this.sturm = null;                // Sandsturm: { k: 0 … 1, farbe, sicht: Anteil der Sicht bei k = 1 } (kampf/sturm.js)
    this.morgen = 0;                  // Sonnenaufgang im Norden (MORGEN), 0 … 1
    this.nord = null;                 // Nordlicht umstimmen: { kraft, farben: [Saum, Strahlen] }
    this.stimmung = null;             // je Insel: { farbe, nachtFarbe?, tag, nacht, nah, fern, himmel, boden, licht } (Grafik-Ziel)
    this.c = Object.fromEntries(FARBEN.map(k => [k, new T.Color()]));
    this.anwenden();
  }

  get stand() { return this.uhr >= 6 && this.uhr < 18 ? 'tag' : 'nacht'; }
  get uhrzeit() { const m = Math.floor(this.uhr * 60) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }

  waehlen(stand) {
    this.ziel = stand === 'nacht' ? 0 : 12;
    if (Math.abs(this.uhr - this.ziel) < 0.01) this.ziel = null;
    this.merken(stand);
  }
  laufSetzen(an) { this.lauf = an; this.merken(this.ziel != null ? (this.ziel === 0 ? 'nacht' : 'tag') : this.stand); }
  // u: Stunde, bei der die Uhr stehen bleibt; loesen dreht im Zeitraffer weiter bis zu einer anderen
  festhalten(u) { this.fest = true; this.uhr = u; this.ziel = null; this.anwenden(); }
  loesen(bis) { this.ziel = bis; }
  merken(stand) { if (!this.fremd && !this.fest) { this.gemerkt = 0; tageszeitMerken({ stand, lauf: this.lauf, uhr: +(this.ziel ?? this.uhr).toFixed(2) }); } }

  // Zeit des Raum-Erstellers übernehmen: { u: Uhr, z: Ziel seines Zeitraffers oder null, l: läuft }.
  // Liegt er bis 12 h voraus, dreht der Zeitraffer vorwärts dorthin; kleine Abweichungen direkt.
  uebernehmen({ u, z = null, l = true }) {
    if (!Number.isFinite(u)) return;
    this.lauf = !!l;
    if (z != null && Number.isFinite(z)) { this.ziel = z; return; }
    const vor = ((u - this.uhr) % 24 + 24) % 24;
    if (vor > 0.6 && vor <= 12) this.ziel = u;
    else { this.uhr = u; this.ziel = null; }
  }

  // dt: Spielzeit; laeuft: nur im Spiel zählt die Uhr von selbst weiter
  bild(dt, laeuft = true) {
    if (this.ziel != null) {
      const rest = ((this.ziel - this.uhr) % 24 + 24) % 24;
      const schritt = Math.min(rest, RAFFER * dt * (0.35 + 0.65 * Math.min(1, rest / 3)));
      this.uhr = (this.uhr + schritt) % 24;
      if (rest - schritt < 1e-3) { this.uhr = this.ziel; this.ziel = null; }
    } else if (this.lauf && laeuft && !this.fest) {
      this.uhr = (this.uhr + dt * gang(this.uhr) * 24 / DAUER) % 24;
      // Nachziehen, wenn Tag und Nacht wechseln und ab und zu dazwischen
      const s = this.stand; if (s !== this._stand || (this.gemerkt += dt) > MERKEN) { this._stand = s; this.merken(s); }
    }
    this.anwenden();
  }

  anwenden() {
    const g = this.g, w = (this.uhr - 6) / 24 * Math.PI * 2;
    const M = this.stimmung?.polar ? this.morgen : 0, h = this.stimmung?.dunkel ? -0.6 : Math.sin(w);   // Sonnenhöhe; dunkel: hier ist immer Nacht
    // Stimmung zwischen den Stützpunkten mischen
    const polar = !!this.stimmung?.polar, S_ = polar ? POLAR : STIMMUNG;
    let i = 0; while (i < S_.length - 2 && h > S_[i + 1].h) i++;
    const a = S_[i], b = S_[i + 1], t = glatt(a.h, b.h, h), zahl = k => { const z = a[k] + (b[k] - a[k]) * t; return M ? z + (MORGEN[k] - z) * M : z; };
    const c = this.c;
    for (const k of FARBEN) c[k].copy(farbe(a[k])).lerp(farbe(b[k]), t);
    // Stimmung der Insel: nachts stärker (dann trägt die Farbe die Szene), am Tag dezenter
    const st = this.stimmung;
    if (st) {
      const n = 1 - glatt(-0.3, 0.35, h), k = st.tag + (st.nacht - st.tag) * n;
      const f = st.nachtFarbe ? _f.copy(farbe(st.farbe)).lerp(farbe(st.nachtFarbe), n) : farbe(st.farbe);
      this.tonFarbe = (this.tonFarbe || new T.Color()).copy(f);   // aktuelle Grundfarbe (Nachbild: Schatten und Mitten)
      toenen(c.horizont, f, k); toenen(c.zenit, f, k * 0.55); toenen(c.schein, f, k * 0.35);
      toenen(c.wolkeHell, f, k * 0.4); toenen(c.wolkeDunkel, f, k * 0.6);
      toenen(c.oben, f, k * (st.himmel ?? 0.45)); toenen(c.unten, f, k * (st.boden ?? 0.3)); toenen(c.seite, f, k * 0.4); toenen(c.licht, f, k * (st.licht ?? 0.3));
    }
    if (M) for (const k of FARBEN) c[k].lerp(farbe(MORGEN[k]), M);
    // Zwischen Abendrot und Nachtblau mischt sich sonst grelles Violett in den Dunst: in der Dämmerung Dunst und Himmelslicht vergrauen
    const daemmer = polar ? 0 : glatt(-0.3, -0.12, h) * (1 - glatt(-0.02, 0.14, h));
    if (daemmer > 0) { vergrauen(c.horizont, 0.62 * daemmer); vergrauen(c.oben, 0.45 * daemmer); vergrauen(c.zenit, 0.25 * daemmer); vergrauen(c.wolkeDunkel, 0.3 * daemmer);
      // danach in die Abendfarbe der Insel (abend), sonst stand die Furt in der Dämmerung grau wie Beton
      if (st?.abend) { const f = farbe(st.abend); toenen(c.horizont, f, 0.4 * daemmer); toenen(c.oben, f, 0.25 * daemmer); } }
    // Blutmond (feldzug/heim.js): toenen hält die Helligkeit, aus dunklem Rot würde im Dunst sonst Rosa
    let blutDunkel = 1; if (st?.blut) { const d = 1 - glatt(-0.3, 0.1, h); if (polar) blutDunkel = 1 - 0.6 * d;   // auf Schnee braucht das Rot weniger Licht
      c.horizont.multiplyScalar(1 - 0.62 * d); c.zenit.multiplyScalar(1 - 0.5 * d); c.wolkeHell.multiplyScalar(1 - 0.45 * d); c.wolkeDunkel.multiplyScalar(1 - 0.5 * d); if (polar) toenen(c.seite, farbe(st.nachtFarbe), 0.9 * d);
      for (const n of ['horizont', 'zenit', 'wolkeHell', 'wolkeDunkel', 'schein', 'oben', 'seite', 'licht']) c[n].b *= 1 - (n === 'licht' ? (st.rot > 0.3 ? 0.2 : 0.42) : 0.52) * d;   // das Blau der Nacht machte aus dem Rot ein Violett,
      for (const n of ['licht', 'oben', 'unten', 'seite']) c[n].g *= 1 - (st.rot ?? 0.27) * d; }   // und Gras und Sand wurden orange
    // Sandsturm (kampf/sturm.js): die ganze Luft nimmt die Farbe des Sands an, das Gestirn dringt kaum durch
    const S = this.sturm, sk = S?.k > 0.002 ? S.k : 0;
    if (sk) { toenen(c.horizont, S.farbe, sk); toenen(c.zenit, S.farbe, sk * 0.9); toenen(c.schein, S.farbe, sk * 0.6); toenen(c.wolkeHell, S.farbe, sk); toenen(c.wolkeDunkel, S.farbe, sk); toenen(c.oben, S.farbe, sk * 0.6); toenen(c.unten, S.farbe, sk * 0.4); toenen(c.seite, S.farbe, sk * 0.7); toenen(c.licht, S.farbe, sk * 0.45); }
    const nachts = (1 - glatt(-0.22, 0.02, h)) * (1 - glatt(0, 0.7, M)), hemi = zahl('hemi') * (1 + (this.nachtHell - 1) * nachts) * blutDunkel, staerke = zahl('staerke') * (1 - 0.55 * sk) * blutDunkel;
    LUFT.horizont.value.copy(c.horizont); LUFT.zenit.value.copy(c.zenit);
    LUFT.wolkeHell.value.copy(c.wolkeHell); LUFT.wolkeDunkel.value.copy(c.wolkeDunkel);
    LUFT.schein.value.copy(c.schein).multiplyScalar(1 - 0.72 * nachts);
    LUFT.bedeckt.value = zahl('bedeckt') + (st?.wolken ?? 0) + 0.5 * sk; LUFT.sterne.value = nachts; LUFT.mond.value = nachts; LUFT.blut.value = st?.blut || 0;
    LUFT.sicht.value = zahl('sicht') * (st?.sicht ?? 1) * (sk ? Math.pow(S.sicht, sk) : 1);
    if (g.nachbild) g.nachbild.U.BELICHTUNG.value = zahl('belichtung') * (st?.belichtung ?? 1);
    g.himmel.color.copy(c.oben); g.himmel.groundColor.copy(c.unten); g.himmel.seite.copy(c.seite);
    g.himmel.intensity = g.himmel.voll = hemi;
    g.sonne.color.copy(c.licht); g.sonne.intensity = staerke;
    // Licht kommt von der Sonne, nachts vom Mond; dazwischen weich überblenden. Die Sonne steht mittags nur gut 35° hoch und eher vor
    // dem Helden als hinter ihm (der Feldzug läuft nach Norden): Streiflicht zeigt Formen, der Dunst leuchtet. Nie flacher als 10°.
    const az = w - 2.35, hs = Math.max(0.17, h * 0.6), q = Math.sqrt(1 - hs * hs);
    _s.set(Math.cos(az) * q, hs, Math.sin(az) * q);
    g.sonnenRichtung.copy(MOND).lerp(_s, glatt(-0.14, 0.0, h)).normalize();
    if (polar) {   // im Süden (+z), knapp über dem Rand; das Licht kommt etwas höher her, sonst lägen Tal und Sperre ganz im Schatten der Berge
      const q = (this.uhr - 12) / 24 * Math.PI * 1.5; _s.set(Math.sin(q) * 0.92, 0.46, Math.cos(q) * 0.92 * (this.stimmung.polarSeite ?? 1)).normalize();
      g.sonnenRichtung.copy(MOND).lerp(_s, Math.max(glatt(-0.2, 0.05, h), glatt(0, 0.35, M))).normalize();
      if (M) g.sonnenRichtung.lerp(_s.set(-0.16, 0.155 + 0.05 * M, this.stimmung.polarSeite ?? 1).normalize(), glatt(0.05, 0.9, M)).normalize();
    }
    LUFT.gestirn.value.copy(g.sonnenRichtung);
    if (polar && nachts < 0.98) LUFT.gestirn.value.setY(LUFT.gestirn.value.y * (0.12 + 0.88 * nachts) * (1 - M) + (-0.03 + 0.155 * M) * M).normalize();   // der Schein steht am Horizont
    LUFT.scheibe.value = polar ? M : 1; LUFT.morgen.value = M; LUFT.nord.value = st?.nordlicht ? (this.nord?.kraft ?? st.nordlicht) * (0.06 + 0.94 * nachts) * (1 - M) : 0;
    if (st?.nordlicht) { const f = this.nord?.farben || st.nordFarben; LUFT.nordUnten.value.set(f?.[0] || '#3fe08a'); LUFT.nordOben.value.set(f?.[1] || '#7a3fd0'); }
    GEGENLICHT.value.copy(c.licht).multiplyScalar(staerke * (1 - 0.7 * nachts));
    LAUBTON.value.setRGB(0.86, 0.9, 0.94).multiplyScalar(1 - 0.42 * nachts);
    // Effekte: am hellen Tag deckend, in Dämmerung und Nacht leuchtend (additiv)
    const hell = this.hell == null ? h > -0.05 : this.hell ? h > -0.08 : h > -0.02;
    if (hell !== this.hell) { this.hell = hell; this.beiHell?.(hell); }
    this.hoehe = h;
  }
}
