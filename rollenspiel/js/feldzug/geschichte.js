// Die Geschichte von Akt 1 im Spiel: hängt Gespräche an die Leute der Karte, führt Aufträge und Tagebuch, zeigt Untertitel.
// Der Stand liegt in lage.js, die Texte in texte/. Jeder Spieler führt seinen eigenen Feldzug, auch im Raum.
import * as T from 'drei';
import { Lage, gemerkt, merken, FIGUREN } from './lage.js?v=n0.119';
import { Gespraech } from './gespraech.js?v=n0.119';
import { Tagebuch } from './tagebuch.js?v=n0.119';
import { AUFTRAEGE, liste } from './auftraege.js?v=n0.119';
import { verlassenErlauben } from '../browser_tasten.js?v=n0.119';
import * as LAGER from './texte/lager.js?v=n0.119';

const SACHEN = { phiole: 'Phiole mit Dämonenblut', reliquie: 'Reliquie', schutzzeichen: 'Schutzzeichen', geschuetzplaene: 'Geschützpläne', stadtbrief: 'Schutzbrief der Stadt' };
const zahl = n => (n > 0 ? '+' : '−') + Math.abs(n);

// Eine Folge als Randnotiz; was Leute denken, die der Held nicht kennt, steht erst im Tagebuch
function folgenText(L, f) {
  if (f.art === 'gunst') return Object.entries(FIGUREN).some(([id, F]) => F.kurz === f.name && L.merke('kennt_' + id)) ? { text: `${f.name} ${zahl(f.n)}`, art: f.n > 0 ? 'gut' : 'schlecht' } : null;
  if (f.art === 'ruf') return { text: `${f.name} ${zahl(f.n)}`, art: f.n > 0 ? 'gut' : 'schlecht' };
  if (f.art === 'verderbnis') return { text: `Verderbnis ${zahl(f.n)}`, art: 'schlecht' };
  if (f.art === 'auftrag') return f.neu ? { text: 'Neuer Auftrag: ' + AUFTRAEGE[f.name].name, art: 'auftrag' } : null;
  if (f.art === 'heilen') return { text: 'Wieder bei Kräften', art: 'gut' };
  if (f.art === 'weg') return { text: 'Abgegeben: ' + (SACHEN[f.name] || f.name) };
  if (f.art === 'lohn') return { text: [...[].concat(f.sache || []).map(s => SACHEN[s] || s), f.taler && L.dienste.geben && f.taler + ' Taler', f.xp && '+' + f.xp + ' Erfahrung'].filter(Boolean).join(' · '), art: 'gut' };
  return null;
}

// Untertitel ohne Gespräch: Rufe der Wachen, Gedanken des Helden, neue Ziele. Einer nach dem anderen
class Untertitel {
  constructor() { const e = this.el = document.createElement('p'); e.id = 'untertitel'; e.hidden = true; e.setAttribute('aria-live', 'polite'); document.body.append(e); this.reihe = []; this.t = 0; }
  sagen(text, name = '') { this.reihe.push({ text, name }); }
  sofort(text, name = '') { this.reihe = [{ text, name }]; this.t = 0; }
  bild(dt, still) {
    if (still) { if (!this.el.hidden) { this.el.hidden = true; this.t = 0; } return; }
    if ((this.t -= dt) > 0) return;
    const n = this.reihe.shift(); this.el.hidden = !n; if (!n) { this.t = 0; return; }
    this.el.replaceChildren(...(n.name ? [Object.assign(document.createElement('b'), { textContent: n.name })] : []), n.text);
    this.el.classList.remove('neu'); void this.el.offsetWidth; this.el.classList.add('neu'); this.t = 1.8 + n.text.length * 0.055;
  }
}

export function geschichte(k) {
  if (k.karte !== 'elbfurt' || k.test) return {};
  const I = String(k.insel);
  const stil = document.createElement('link'); stil.rel = 'stylesheet'; stil.href = new URL('../../feldzug.css?v=n0.119', import.meta.url).href; if (!document.querySelector('link[href*="feldzug.css"]')) document.head.append(stil);

  const L = new Lage({ dienste: k.dienste, klasse: () => k.waffen.klasse, element: () => k.waffen.element, zustand: k.zustand });
  const U = new Untertitel(), rand = document.createElement('div'); rand.className = 'gs-folgen'; rand.id = 'feldzugRand'; document.body.append(rand);
  const notiz = (text, art = '', dauer = 5200) => { const e = document.createElement('p'); e.className = 'gs-folge ' + art; e.textContent = text; e.style.animationDuration = dauer + 'ms'; rand.append(e); setTimeout(() => e.remove(), dauer); };
  const zeigen = l => { for (const f of l) { const t = folgenText(L, f); if (t?.text) notiz(t.text, t.art); } };

  const G = new Gespraech(k, L, { folgenText: f => folgenText(L, f), beiEnde: () => zielZeigen(), aktionen: {
    markt: () => k.dienste.markt?.({ preis: L.merke('feilschen_gut') ? 0.85 : L.merke('feilschen_schlecht') ? 1.1 : 1 }),
  } });
  const T_ = new Tagebuch(k, L, {
    trinken: () => { if (L.hat('phiole')) zeigen(L.wirken({ nehmen: 'phiole', heilen: true, verderbnis: 1, merke: 'phiole_getrunken', chronik: 'Du hast das Dämonenblut getrunken.' })); },
    vonVorn: () => { L.neuBeginnen(); const q = new URLSearchParams(location.search); q.set('karte', 'elbfurt'); q.set('insel', '1'); for (const x of ['von', 'an', 'merke']) q.delete(x); q.set('direkt', ''); verlassenErlauben(); location.search = String(q).replace(/=(&|$)/g, '$1'); },
  });
  k.dienste.auftrag = () => liste(L);

  // ---------- Ziel des wichtigsten offenen Auftrags: am Rand, sobald es sich ändert ----------
  let zielWar = null;
  const zielZeigen = (immer = false) => {
    const a = liste(L).find(x => !x.fertig), z = a ? a.ziel : null;
    if (z && (immer || z !== zielWar)) notiz(z, 'ziel', 7000);
    zielWar = z;
  };

  // ---------- Leute ansprechen ----------
  const NAMEN = { feldherr: 'dem Feldherrn', konrad: 'Bruder Konrad', yahya: 'Yahya', jost: 'Jost', heiler: 'dem Feldscher', haendler: 'dem Marketender', verwundeter: 'dem Verwundeten' };
  for (const f of k.figuren) {
    const P = LAGER[f.art];
    if (P?.knoten && NAMEN[f.art]) {
      k.ansprechen.neu({ p: () => f.k.huelle.position, r: 3, hoch: f.liegt ? 0.6 : 1.4, text: 'Mit ' + NAMEN[f.art] + ' reden', wenn: () => !G.offen,
        los: () => G.starten(f.art, P, { rollen: { [f.art]: f }, wer: f.art }) });
    } else if (LAGER.WACHEN[f.art]) {
      let nr = 0; const reden = () => { const l = LAGER.WACHEN[f.art](L); U.sofort(l[nr++ % l.length], 'Wache'); };
      k.ansprechen.neu({ p: () => f.k.huelle.position, r: 2.8, text: 'Mit der Wache reden', wenn: () => !G.offen, los: reden });
    }
    f.nach = dt => G.figurBild(f, dt);
  }

  // ---------- Insel 1: Spuren am Waldweg, Phiole beim Verwundeten ----------
  if (I === '1') {
    const p = new T.Vector3(-9, 0, 119.6); p.y = k.marker.irrlicht?.[3]?.[1] - 1 || 0;
    k.ansprechen.neu({ p, r: 3.2, hoch: 0.2, text: 'Spuren ansehen', wenn: () => !G.offen && !L.gesagt('spuren.lesen') && k.gegner?.gruppen?.[0]?.zustand !== 'besiegt', los: () => G.starten('spuren', LAGER.spuren, { rollen: {}, wer: null }) });
  }
  let nachsehen = 0;
  const folgenDerLage = () => {   // was sich noch während des Besuchs ändert
    if (I === '1') {
      const G1 = k.gegner?.gruppen?.[0]; if (G1 && L.merke('spuren_gut')) G1.hinterhalt = 2;
      const ph = k.gruppe?.getObjectByName('phiole'); if (ph) ph.visible = !L.merke('phiole_gefunden');
    }
  };

  // ---------- Ankommen ----------
  merken('besucht_' + I);
  const start = {}; if (+I >= 3 && +I <= 7) start.tor = 'weg'; if (I === '8' || I === '9') start.bruecke = 'gehoert'; if (gemerkt('archiv')) start.archiv = 'gehoert';
  for (const a of Object.keys(start)) if (L.stufe(a)) delete start[a];
  let da = 0, gedacht = false, archivWar = gemerkt('archiv'), torWar = gemerkt('torZu');
  folgenDerLage();

  return {
    schritt(dt, spielt) {
      G.schritt(dt);
      if (spielt && !k.kam.kino) {
        da += dt;
        if (!gedacht && da > 3.5) {
          gedacht = true;
          if (Object.keys(start).length) zeigen(L.wirken({ stufe: start }));
          const marke = 'gedanke_' + I + (I === '1' && L.merke('torZu') ? 'b' : ''); const g = !L.merke(marke) && LAGER.GEDANKEN[I]?.(L); if (g) { merken(marke); U.sagen(g); }
          if (L.stufe('tor')) zielZeigen(true);
        }
      }
      if ((nachsehen -= dt) > 0) return; nachsehen = 0.5;
      folgenDerLage();
      if (!archivWar && gemerkt('archiv')) { archivWar = true; zeigen(L.wirken({ stufe: { archiv: 'gesichert' }, chronik: 'Du hast die Bücher und Pläne des Klosters gesichert.' })); U.sagen('Das ist schwerer, als es aussieht.'); }
      if (!torWar && gemerkt('torZu')) { torWar = true; zeigen(L.wirken({ stufe: { tor: 'zu' }, chronik: 'Das Tor liegt unter den Mauern der Apsis begraben.' })); }
      if (gedacht && !G.offen) zielZeigen();
    },
    kamera(dt) { G.kameraBild(dt); },
    bild(dt) { U.bild(dt, G.offen || !k.eingabe.gefangen); T_.bild(); },
    // für Prüfungen (__tg.feldzug.pruef)
    pruef: { G, L, U, T: T_ },
  };
}
