// Tag und Nacht: Himmel, Nebel und Licht folgen der Uhrzeit (0 bis 24). Tag ist 12 Uhr, Nacht 0 Uhr.
// Mit „Wechsel an“ läuft die Uhr von selbst (ein ganzer Tag in DAUER Sekunden), sonst bleibt es bei der gewählten Zeit.
// Ein Klick auf Tag oder Nacht dreht die Uhr im Zeitraffer vorwärts dorthin, nicht mit einem harten Schnitt.
import * as T from 'drei';

const SCHLUESSEL = 'ashveil.tageszeit';
const DAUER = 20 * 60;            // Sekunden für 24 Stunden
const RAFFER = 9;                 // Stunden je Sekunde beim Umstellen

// Stimmungen nach Sonnenhöhe (-1 Mitternacht, 1 Mittag). Himmel als Verlauf: Horizont (= Nebel) unten, Zenit oben.
// Nacht in Nachtgotik: schwarzgrüner Nebel am Horizont, fast schwarzer Zenit, kaltes schwaches Mondlicht.
const STIMMUNG = [
  { h: -1.0, horizont: '#121d22', zenit: '#04070a', nebel: [18, 130], oben: '#2a3a4c', unten: '#08090a', hemi: 0.38, licht: '#9cb4d6', staerke: 0.55 },
  { h: -0.3, horizont: '#131e24', zenit: '#05080b', nebel: [20, 140], oben: '#2b3b4e', unten: '#08090b', hemi: 0.38, licht: '#9cb4d6', staerke: 0.55 },
  { h: -0.1, horizont: '#3b3548', zenit: '#0f1522', nebel: [34, 200], oben: '#46526e', unten: '#131417', hemi: 0.5, licht: '#8ea4c8', staerke: 0.3 },
  { h: 0.06, horizont: '#c9875c', zenit: '#3b4157', nebel: [55, 250], oben: '#d4ab90', unten: '#4b3f3a', hemi: 0.9, licht: '#ffaa66', staerke: 1.7 },
  { h: 0.35, horizont: '#cdd6de', zenit: '#b3c2cf', nebel: [90, 320], oben: '#eef3f8', unten: '#8d8c86', hemi: 1.35, licht: '#fff4e4', staerke: 2.6 },
  { h: 1.0, horizont: '#cdd6de', zenit: '#b3c2cf', nebel: [90, 320], oben: '#eef3f8', unten: '#8d8c86', hemi: 1.35, licht: '#fff4e4', staerke: 2.6 },
];
const F = {};
const farbe = hex => F[hex] || (F[hex] = new T.Color(hex));
const glatt = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const _z = new T.Color(), _f = new T.Color();
const hell = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
// Farbe c in Richtung der Gebietsfarbe f ziehen (Anteil k), die Helligkeit bleibt; kein Kanal über 1 (Nebel und Himmel)
function toenen(c, f, k) {
  if (!(k > 0)) return;
  _z.copy(f).multiplyScalar(hell(c) / Math.max(1e-4, hell(f)));
  c.lerp(_z, k);
  const m = Math.max(c.r, c.g, c.b); if (m > 1) c.multiplyScalar(1 / m);
}

export function tageszeitLesen() {
  try { const d = JSON.parse(localStorage.getItem(SCHLUESSEL)); if (d && (d.stand === 'tag' || d.stand === 'nacht')) return { stand: d.stand, lauf: d.lauf !== false }; } catch (e) { /* ohne Speicher */ }
  return { stand: 'tag', lauf: true };
}
export function tageszeitMerken(d) { try { localStorage.setItem(SCHLUESSEL, JSON.stringify(d)); } catch (e) { /* ohne Speicher */ } }

export class Tageszeit {
  constructor(grafik, { beiHell = null } = {}) {
    this.g = grafik;
    this.beiHell = beiHell;
    const d = tageszeitLesen();
    this.lauf = d.lauf;
    this.uhr = d.stand === 'nacht' ? 0 : 12;
    this.ziel = null;                 // Zeitraffer bis zu dieser Stunde
    this.fremd = false;               // zu zweit als Gast: der Ersteller des Raums bestimmt die Zeit (nichts speichern)
    this.hell = null;
    this.nachtHell = 1;               // je Karte: dunkle Karten (dunkler Boden, Wald) brauchen nachts mehr Mond- und Himmelslicht
    this.stimmung = null;             // je Insel: { farbe, nachtFarbe?, tag, nacht, nah, fern, himmel, boden, licht } (Grafik-Ziel)
    this.c = { horizont: new T.Color(), zenit: new T.Color(), oben: new T.Color(), unten: new T.Color(), licht: new T.Color() };
    // Himmel: Verlauf vom Horizont (gleich dem Nebel, damit die Ferne nahtlos verschwimmt) zum Zenit
    const { uniform, mix, smoothstep, positionWorldDirection } = T.TSL;
    this.uHorizont = uniform(new T.Color('#cdd6de')); this.uZenit = uniform(new T.Color('#b3c2cf'));
    grafik.szene.backgroundNode = mix(this.uHorizont, this.uZenit, smoothstep(0.0, 0.5, positionWorldDirection.y));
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
  merken(stand) { if (!this.fremd) tageszeitMerken({ stand, lauf: this.lauf }); }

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
    } else if (this.lauf && laeuft) {
      this.uhr = (this.uhr + dt * 24 / DAUER) % 24;
      // Nur gespeicherten Stand nachziehen, wenn der Wechsel Tag/Nacht passiert
      const s = this.stand; if (s !== this._stand) { this._stand = s; this.merken(s); }
    }
    this.anwenden();
  }

  anwenden() {
    const g = this.g, w = (this.uhr - 6) / 24 * Math.PI * 2;
    const h = Math.sin(w);                       // Sonnenhöhe
    // Stimmung zwischen den Stützpunkten mischen
    let i = 0; while (i < STIMMUNG.length - 2 && h > STIMMUNG[i + 1].h) i++;
    const a = STIMMUNG[i], b = STIMMUNG[i + 1], t = glatt(a.h, b.h, h);
    const c = this.c;
    c.horizont.copy(farbe(a.horizont)).lerp(farbe(b.horizont), t);
    c.zenit.copy(farbe(a.zenit)).lerp(farbe(b.zenit), t);
    c.oben.copy(farbe(a.oben)).lerp(farbe(b.oben), t);
    c.unten.copy(farbe(a.unten)).lerp(farbe(b.unten), t);
    c.licht.copy(farbe(a.licht)).lerp(farbe(b.licht), t);
    // Stimmung der Insel: nachts stärker (dann trägt die Farbe die Szene), am Tag dezenter
    const st = this.stimmung;
    if (st) {
      const n = 1 - glatt(-0.3, 0.35, h), k = st.tag + (st.nacht - st.tag) * n;
      const f = st.nachtFarbe ? _f.copy(farbe(st.farbe)).lerp(farbe(st.nachtFarbe), n) : farbe(st.farbe);
      this.tonFarbe = (this.tonFarbe || new T.Color()).copy(f);   // aktuelle Grundfarbe (Nachbild: Schatten und Mitten)
      toenen(c.horizont, f, k); toenen(c.zenit, f, k * 0.55); toenen(c.oben, f, k * (st.himmel ?? 0.45)); toenen(c.unten, f, k * (st.boden ?? 0.3)); toenen(c.licht, f, k * (st.licht ?? 0.3));
    }
    g.szene.background.copy(c.horizont);
    this.uHorizont.value.copy(c.horizont); this.uZenit.value.copy(c.zenit);
    g.szene.fog.color.copy(c.horizont);
    g.szene.fog.near = (a.nebel[0] + (b.nebel[0] - a.nebel[0]) * t) * (st?.nah ?? 1);
    g.szene.fog.far = (a.nebel[1] + (b.nebel[1] - a.nebel[1]) * t) * (st?.fern ?? 1);
    g.himmel.color.copy(c.oben); g.himmel.groundColor.copy(c.unten);
    const nacht = 1 + (this.nachtHell - 1) * (1 - glatt(-0.3, 0.06, h));
    g.himmel.intensity = (a.hemi + (b.hemi - a.hemi) * t) * nacht;
    g.sonne.color.copy(c.licht);
    g.sonne.intensity = (a.staerke + (b.staerke - a.staerke) * t) * nacht;
    // Licht kommt von der Sonne, nachts vom Mond (gegenüber, fest hoch); dazwischen weich überblenden.
    // Sonne nie flacher als 10°, sonst werden die Schatten endlos lang.
    const az = w - 1.0, hs = Math.max(0.17, h * 0.82);   // mittags wie bisher: schräg von vorn rechts
    const sonne = new T.Vector3(Math.cos(az) * Math.cos(Math.asin(hs)), hs, Math.sin(az) * Math.cos(Math.asin(hs)));
    const mond = new T.Vector3(-0.45, 1, -0.3).normalize();
    g.sonnenRichtung.copy(mond).lerp(sonne, glatt(-0.14, 0.0, h)).normalize();
    // Effekte: am hellen Tag deckend, in Dämmerung und Nacht leuchtend (additiv)
    const hell = this.hell == null ? h > -0.05 : this.hell ? h > -0.08 : h > -0.02;
    if (hell !== this.hell) { this.hell = hell; this.beiHell?.(hell); }
    this.hoehe = h;
  }
}
