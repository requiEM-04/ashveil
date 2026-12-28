// Tagebuch: Reiter in der Pause (index.html), Taste J. Aufträge, was die Leute vom Helden halten, Funde und was bisher geschah.
import { FIGUREN, MAECHTE, gunstWort, rufWort, VERFALL } from './lage.js?v=n0.133';
import { liste } from './auftraege.js?v=n0.133';
import { RAENGE, HOECHSTER, RUF } from './heim_daten.js?v=n0.133';
import { ortsname } from './ort.js?v=n0.133';
import { HEIMTEXTE as TX } from './texte/heim.js?v=n0.133';
import { titel, wirkung } from './sachen.js?v=n0.133';
import { regionVon } from '../regionen.js?v=n0.133';

const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const BILDER = new URL('../../menue/laden/klein/', import.meta.url).href;

export class Tagebuch {
  constructor(k, lage, { trinken, vonVorn }) {
    Object.assign(this, { k, lage, trinken, vonVorn }); this.ort = document.querySelector('[data-reiter-inhalt="tagebuch"] .tagebuch'); this.pause = document.getElementById('pause'); this.war = false; this.sicher = false; this.rang = k.heim || 0;   // rang: Heimsuchung, die zum Reisen gewählt ist (heim.js), 0 = wie sonst
    if (!this.ort) return;
    // J öffnet und schließt; nimmt J gerade eine Einladung an (netz/tafel.js), hat die Vorrang
    addEventListener('keydown', e => { if (e.code === 'KeyJ' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.target.matches?.('input, textarea')) setTimeout(() => { if (!e.defaultPrevented) this.umschalten(); }); });
    this.ort.addEventListener('click', e => {
      const o = e.target.closest('[data-reise]')?.dataset.reise; if (o) { this.reisen(o); return; }
      if (e.target.closest('[data-ruf]')) { this.reisen('ruf'); return; }
      const h = e.target.closest('[data-heim]')?.dataset.heim; if (h) { this.rang = +h; this.ziel = null; this.warum = ''; this.fuellen(); return; }
      const t = e.target.closest('[data-tat]')?.dataset.tat; if (t) this.tat(t);
    });
  }
  umschalten() {
    const { eingabe, tafeln } = this.k, knopf = this.pause.querySelector('[data-reiter="tagebuch"]');
    if (tafeln.offen) return;
    if (!this.pause.hidden) { if (knopf.classList.contains('an')) eingabe.fangen(); else knopf.click(); return; }
    if (!eingabe.gefangen) return;
    knopf.click(); eingabe.loesen();
    if (new URLSearchParams(location.search).has('ohnefang')) { eingabe.gefangen = false; document.body.classList.remove('gefangen'); this.pause.hidden = false; }
  }
  tat(t) {
    if (t === 'trinken') this.trinken();
    if (t === 'vorn') { if (!this.sicher) this.sicher = true; else { this.sicher = false; this.vonVorn(); return; } }
    this.fuellen();
  }
  // Zu einem bekannten Ort: erster Druck fragt nach, der zweite reist
  reisen(o) {
    if (this.ziel !== o) { this.ziel = o; this.warum = ''; } else { const r = o === 'ruf' && this.k.dienste.heim.ruf(); this.warum = r ? this.k.dienste.reisen(r.insel, r.wert) : this.k.dienste.reisen(o, this.rang); this.ziel = null; if (!this.warum) return; }
    this.fuellen();
  }
  // je Bild: beim Öffnen der Pause frisch füllen
  bild() { const auf = !this.pause.hidden; if (auf && !this.war) { this.sicher = false; this.ziel = null; this.warum = ''; this.fuellen(); } this.war = auf; }
  // Der Ruf der Nacht (nacht.js): die eine Insel dieser Nacht mit ihrem Vorzeichen, zuoberst. Erster Druck fragt nach, der zweite bricht auf
  rufTafel(r) {
    const N = this.k.dienste.heim.naechte(), hier = String(this.k.insel) === r.insel && this.k.heimWert === r.wert, frage = this.ziel === 'ruf' && !hier && !r.da;
    const d = el('section', 'tb-ruf' + (r.da ? ' da' : '')), b = el('button', 'tb-ort' + (hier ? ' hier' : frage ? ' frage' : '')), bild = el('img'), t = el('div'); b.type = 'button'; b.disabled = hier || r.da; b.dataset.ruf = '';
    bild.src = BILDER + `insel${r.insel}.webp?v=n0.133`; bild.alt = ''; bild.draggable = false; b.append(bild, el('span', '', ortsname(r.insel)), el('small', '', hier ? 'Du bist hier' : frage ? 'Aufbrechen?' : r.da ? 'Gebrochen' : ''));
    t.append(el('h3', '', TX.ruf.kopf), el('h4', '', r.name + (r.da ? '' : ` · Rang ${RAENGE[r.rang].name}`)), el('p', '', r.da ? TX.ruf.da : r.regel + '.'));
    if (this.warum) t.append(el('p', 'tb-warum', this.warum));
    t.append(el('p', 'tb-lohn', (r.da ? '' : `Dazu ${RUF.splitter} Aschesplitter und ${RUF.taler} Taler. `) + (N.bis ? `${N.zahl} von ${N.bis} Nächten bis: ${N.beute}` : `${N.zahl} Nächte gebrochen`)));
    d.append(b, t); return d;
  }
  fuellen() {
    if (!this.ort) return;
    const L = this.lage, teile = [], A = liste(L), hundert = x => Math.round(x * L.verfall * 400);
    const ruf = this.k.dienste.heim?.ruf(); if (ruf) teile.push(this.rufTafel(ruf));
    const auftraege = el('div', 'tb-auftraege');
    if (!A.length) auftraege.append(el('p', 'tb-leer', 'Noch kein Auftrag. Sprich im Lager mit dem Feldherrn.'));
    for (const a of A) {
      const b = el('article', 'tb-auftrag' + (a.fertig ? ' fertig' : '')); b.append(el('h3', '', a.name), el('p', 'tb-ziel', a.fertig ? 'Abgeschlossen' : a.ziel));
      const u = el('ul'); for (const s of a.schritte) u.append(el('li', s.da ? 'da' : '', s.t)); b.append(u); auftraege.append(b);
    }
    teile.push(auftraege);
    const leute = el('div', 'tb-leute');
    const reihe = (titel, l) => { if (!l.length) return; const d = el('div'); d.append(el('h3', '', titel)); for (const [name, wort, n] of l) { const p = el('p', n > 0 ? 'gut' : n < 0 ? 'schlecht' : ''); p.append(el('span', '', name), el('i', '', wort), el('b', '', (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n))); d.append(p); } leute.append(d); };
    reihe('Gunst', Object.entries(FIGUREN).filter(([f]) => L.merke('kennt_' + f)).map(([f, F]) => [F.name, gunstWort(L.gunst(f)), L.gunst(f)]));
    reihe('Ruf', Object.entries(MAECHTE).filter(([m]) => L.ruf(m)).map(([m, M]) => [M.name, rufWort(L.ruf(m)), L.ruf(m)]));
    if (leute.children.length) teile.push(leute);
    if (L.hat('phiole') || L.verderbnis) {
      const d = el('div', 'tb-phiole'); d.append(el('h3', '', L.hat('phiole') ? 'Phiole mit Dämonenblut' : 'Verderbnis'));
      d.append(el('p', '', L.hat('phiole') ? (L.schwur('wacht') ? 'Dein Schwur verbietet dir, davon zu trinken.' : 'Heilt ganz. Bindet dich an die Hölle: Verderbnis +1.') + (L.verderbnis ? ` In dir ist schon Stufe ${L.verderbnis}.` : '') : `Stufe ${L.verderbnis}. Du schlägst ${hundert(VERFALL.schaden)} % härter zu, Heiltränke heilen ${hundert(-VERFALL.trank)} % weniger. Man sieht es dir an.`));
      if (L.hat('phiole') && !L.schwur('wacht')) { const b = el('button', 'klein-knopf', 'Trinken'); b.type = 'button'; b.dataset.tat = 'trinken'; d.append(b); }
      teile.push(d);
    }
    const orte = this.k.dienste.orte?.() || [];
    if (orte.length > 1) {
      const d = el('div', 'tb-orte'), regionen = [...new Set(orte.map(o => o.region))]; d.append(el('h3', '', 'Reisen'));
      const H = this.k.dienste.heim, heim = H?.bekannt(), rang = heim ? this.rang : 0;
      if (heim) {   // wie sonst oder heimgesucht, in drei Rängen
        const w = el('div', 'tb-heim'); [['Wie sonst', 0], ...RAENGE.slice(1).map((R, i) => ['Heimsuchung ' + R.name, i + 1])].forEach(([t, n]) => { const b = el('button', rang === n ? 'an' : '', t); b.type = 'button'; b.dataset.heim = n; b.setAttribute('aria-pressed', rang === n); w.append(b); });
        const R = RAENGE[rang]; d.append(w, el('p', 'tb-regel', R ? `${R.regel}: ${R.text}. Lohn: ${R.splitter} Aschesplitter, ${R.taler} Taler.` : 'Die Inseln, wie du sie kennst.'));
      }
      d.classList.toggle('heim', !!rang);
      if (this.warum && !ruf) d.append(el('p', 'tb-warum', this.warum));
      for (const r of regionen) {
        if (regionen.length > 1) d.append(el('h4', '', r));
        const g = el('div', 'tb-karten');
        for (const o of orte.filter(x => x.region === r)) {
          const hier = o.hier && rang === (this.k.heimWert || 0), zu = rang && !H.darf(o.insel, rang), frage = !hier && !zu && this.ziel === o.insel;
          if (rang && !H.frei(o.insel)) continue;   // das Lager und Regionen, deren Akt noch läuft
          const b = el('button', 'tb-ort' + (hier ? ' hier' : frage ? ' frage' : '') + (zu ? ' zu' : '')), bild = el('img'); b.type = 'button'; b.disabled = hier || zu; if (!b.disabled) b.dataset.reise = o.insel;
          bild.src = BILDER + `insel${o.insel}.webp?v=n0.133`; bild.alt = ''; bild.draggable = false;
          b.append(bild, el('span', '', o.name), el('small', '', hier ? 'Du bist hier' : frage ? (rang ? 'Aufbrechen?' : 'Dorthin reisen?') : zu ? `Erst Rang ${RAENGE[rang - 1].name} brechen` : ''));
          if (heim && H.frei(o.insel)) { const m = el('i', 'tb-raenge'); m.setAttribute('aria-label', `${H.rang(o.insel)} von ${HOECHSTER} Rängen gebrochen`); for (let n = 1; n <= HOECHSTER; n++) m.append(el('q', n <= H.rang(o.insel) ? 'da' : '')); b.append(m); }
          g.append(b);
        }
        if (!g.children.length) { if (regionen.length > 1) d.lastChild.remove(); continue; } d.append(g);
        const e = rang && H.erbe(regionVon(orte.find(o => o.region === r).insel).id);   // das Erbstück der Region
        if (e) { const z = el('p', 'tb-erbe' + (e.hat ? ' da' : '')); z.append(el('b', '', titel(e.id)), ` ${wirkung(e.id)}. `, el('span', '', e.hat ? 'Gehört dir.' : `${e.da} von ${e.von} Inseln gebrochen.`)); d.append(z); }
      }
      teile.push(d);
    }
    if (L.chronik.length) { const d = el('div', 'tb-chronik'); d.append(el('h3', '', 'Was bisher geschah')); const o = el('ol'); for (const c of L.chronik) o.append(el('li', '', c)); d.append(o); teile.push(d); }
    const B = this.k.dienste.bilanz?.(); if (A.length && B) { const d = el('div', 'tb-bilanz'); d.append(el('h3', '', 'In Zahlen'), el('p', '', B.join(' · '))); teile.push(d); }
    if (A.length) {
      const d = el('div', 'tb-vorn'), b = el('button', 'klein-knopf', this.sicher ? 'Wirklich von vorn?' : 'Feldzug von vorn'); b.type = 'button'; b.dataset.tat = 'vorn';
      d.append(b, el('p', '', 'Entscheidungen, Ruf und Gunst beginnen neu. Dein Held behält Stufe und Ausrüstung.')); teile.push(d);
    }
    this.ort.replaceChildren(...teile);
  }
}
