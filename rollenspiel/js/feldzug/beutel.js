// Beutel und Ausrüstung des Helden: Taler, Sachen, Heiltränke (Taste 1), Beute von Gegnern, großen Gegnern und Truhen. Daten: sachen.js.
// Drei Plätze wirken über waffen.fk.gaben auf den Kampf. Speicher (stand.js): Bereiche „beutel“ und „ausruestung“. Jeder Spieler hat seinen eigenen.
// Dienste für andere Bausteine: geben, hat, nehmen, zahlen, taler, bonus (unten); markt() kommt aus markt.js.
import { bereich, sichern } from './stand.js?v=n0.134';
import { heldtafel } from './heldtafel.js?v=n0.134';
import { HOECHSTE } from './weg_daten.js?v=n0.134';
import { Beutebild } from './beutebild.js?v=n0.134';
import { spiele } from '../kampf/toene_datei.js?v=n0.134';
import { SACHEN, PLAETZE, TRANK, VERKAUF, PROBEN, BEUTE, BOSSBEUTE, TRUHENBEUTE, BILDER, FEINKOSTEN, titel, wirkung, wertFein } from './sachen.js?v=n0.134';

const GOLD = '#e8cf94', MEISTER = 25;   // Taler je Stufe nach der letzten des Wegs (weg_daten.js)
export const beutelStand = () => bereich('beutel', { taler: 0, sachen: [], traenke: 1, geholt: {}, neu: [], fein: {} });   // fein: { glocke: 2 } = zweimal veredelt
export const angelegt = () => bereich('ausruestung', { waffe: null, ruestung: null, talisman: null });
const wuerfel = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));

export function beutel(k) {
  const { waffen, zustand, steuerung, anzeige } = k, fk = waffen.fk, gaben = fk.gaben, tafel = heldtafel(k), D = k.dienste, bild = new Beutebild(k.grafik.szene);
  fk.eigenart.aus = !!k.test;   // auf dem Testgelände kämpfen Helden gegeneinander: ohne Eigenarten
  fk.eigenart.beiRettung = () => anzeige.meldung({ text: titel(angelegt().ruestung, waffen.klasse), unter: 'Nur einmal an diesem Ort' });
  const kl = () => waffen.klasse, name = id => titel(id, kl()), zahl = (n, farbe = GOLD) => waffen.zahlen.zeige(fk.brust(), 0, { text: n, farbe });
  const fein = id => beutelStand().fein[id] || 0, zeichen = f => f ? `<em class="bt-fein" aria-label="${f} mal veredelt">${'<i></i>'.repeat(f)}</em>` : '';
  // Was die drei angelegten Sachen zusammen geben
  const werte = () => { const w = {}; for (const id of Object.values(angelegt())) for (const [n, x] of Object.entries(SACHEN[id]?.werte || {})) { const y = wertFein(x, fein(id)); w[n] = (w[n] || 0) + (n === 'sieg' ? Math.round(y) : y); } return w; };
  const neu = () => { gaben.ausruestungSetzen(werte()); trankZeigen(); tafel.neu(); D.markt?.neu?.(); };
  const anlegen = (id, an = true) => { const a = angelegt(), p = SACHEN[id]?.platz; if (!(p in a) || (an && !beutelStand().sachen.includes(id))) return; a[p] = an ? id : null; sichern('ausruestung'); neu(); };

  // Veredeln: kostet Aschesplitter von heimgesuchten Inseln (heim.js), geht mit jeder Sache, die einen Platz hat
  const veredeln = id => {
    const f = fein(id), p = FEINKOSTEN[f]; if (!p || !beutelStand().sachen.includes(id) || !D.heim?.zahlen(p)) return;
    beutelStand().fein[id] = f + 1; sichern('beutel'); spiele('taler', { pegel: 1 }); neu();
  };

  // Einsammeln klingt nach Leder und Münzen; mehrere Beutel im selben Augenblick nur einmal. Im Gespräch und beim Händler bleibt es still
  const klingen = (sache, taler) => { if (sache) spiele('sache', { abstand: 0.12 }); if (taler) spiele('taler', { nach: sache ? 0.16 : 0, pegel: Math.min(1.25, 0.8 + taler / 100), abstand: 0.09 }); };

  // ---------- Dienste ----------
  // geben({ taler, sache: Kennung oder Liste, trank, xp, still }): legt alles in den Beutel. Doppeltes wird zu Talern. Gibt zurück, was ankam
  D.geben = ({ taler = 0, sache = null, trank = 0, xp = 0, still = false } = {}) => {
    const b = beutelStand(), da = [], a = angelegt(); let t = Math.max(0, Math.round(taler));
    for (const id of [].concat(sache || [])) {
      const s = SACHEN[id]; if (!s) { console.warn('Unbekannte Sache', id); continue; }
      if (b.sachen.includes(id)) { if (!s.fest) t += Math.round((s.preis || 0) * VERKAUF); continue; }
      b.sachen.push(id); da.push(id);
      if (s.platz in a) { b.neu.push(id); if (!a[s.platz]) { a[s.platz] = id; sichern('ausruestung'); } }   // freier Platz: gleich angelegt
    }
    b.taler += t;
    const mehr = Math.max(0, trank - (TRANK.max - b.traenke)), kam = trank - mehr; b.traenke += kam; b.taler += mehr * Math.round(TRANK.preis * VERKAUF);
    sichern('beutel'); if (xp) zustand.erfahrung(xp); neu();
    if (!still && !document.body.classList.contains('im-gespraech')) {   // im Gespräch steht der Lohn als Randnotiz (geschichte.js)
      // Was von einem großen Gegner oder aus der Tiefe einer Insel kommt, bekommt die große Tafel, der Rest eine Zeile
      const gross = D.fund ? da.filter(id => SACHEN[id].herkunft && SACHEN[id].platz in a) : [], klein = da.filter(id => !gross.includes(id));
      for (const id of gross) D.fund({ kopf: SACHEN[id].herkunft, bild: BILDER[SACHEN[id].platz], titel: name(id), text: wirkung(id), fuss: a[SACHEN[id].platz] === id ? 'Schon angelegt' : globalThis.HANDY?.an ? 'Anlegen: oben links' : 'Anlegen: Taste I' });
      if (klein.length) anzeige.meldung({ text: klein.map(name).join(', '), unter: SACHEN[klein[0]].platz === 'auftrag' ? 'Im Beutel' : wirkung(klein[0]) });
      klingen(da.length || kam, t); if (t) zahl(`+${t} Taler`); if (kam) zahl(kam > 1 ? `+${kam} Heiltränke` : '+1 Heiltrank', '#9be07a');
    }
    return { taler: t, sachen: da, traenke: kam };
  };
  D.hat = id => beutelStand().sachen.includes(id);
  D.nehmen = id => { const b = beutelStand(), i = b.sachen.indexOf(id); if (i < 0) return false; b.sachen.splice(i, 1); b.neu = b.neu.filter(x => x !== id);
    const f = b.fein[id] || 0; if (f) { delete b.fein[id]; D.heim?.geben(FEINKOSTEN.slice(0, f).reduce((s, n) => s + n, 0)); }   // die Splitter kommen heraus
    const a = angelegt(); for (const p in a) if (a[p] === id) a[p] = null; sichern('ausruestung'); sichern('beutel'); neu(); return true; };
  D.taler = () => beutelStand().taler;
  D.zahlen = n => { const b = beutelStand(); n = Math.max(0, Math.round(n)); if (b.taler < n) return false; b.taler -= n; sichern('beutel'); neu(); return true; };
  // Zahl für Proben in Gesprächen: Wert des Helden (Bereich „held“, sonst der Grundwert der Klasse), dazu höchstens 1 aus der Ausrüstung
  D.bonus = probe => (bereich('held', { werte: null }).werte?.[probe] ?? PROBEN[kl()]?.[probe] ?? 0) + (Object.values(angelegt()).some(id => SACHEN[id]?.probe?.[probe]) ? 1 : 0);

  // ---------- Heiltrank ----------
  const el = document.createElement('div'); el.className = 'kreis trank'; el.innerHTML = BILDER.trank + '<i class="abkl"></i><span class="sek"></span><b class="menge"></b><kbd>1</kbd>'; document.querySelector('#faehig')?.prepend(el);
  let warte = 0;
  function trankZeigen() { const n = beutelStand().traenke; el.querySelector('.menge').textContent = n; el.classList.toggle('bereit', n > 0 && warte <= 0); el.classList.toggle('leer', !n); }
  const trinken = () => {
    const b = beutelStand();
    if (warte > 0 || b.traenke < 1 || zustand.leben >= zustand.max) { el.classList.remove('nein'); void el.offsetWidth; el.classList.add('nein'); return; }
    if (gaben.wert('trank') <= -1) { anzeige.meldung({ text: 'Der Trank schmeckt nach Asche', unter: 'In dieser Nacht heilt er nicht' }); return; }   // Vorzeichen Blutdurst (nacht.js)
    b.traenke--; sichern('beutel'); warte = TRANK.warte; fk.heilen(TRANK.heil * (1 + gaben.wert('trank'))); fk.eigenart.trank(); waffen.zauberbild.heilFunken(fk.heldF(), 1.2, 1.3); spiele('trank'); trankZeigen();
  };

  // ---------- Beute ----------
  const talerMal = n => Math.round(n * (1 + gaben.wert('taler')));
  const fallen = (p, art, nehmen, i = 0, weit = 0.5) => {
    const w = Math.random() * 6.28, r = weit + i * 0.35, von = p.clone(); von.y += 0.9;
    const q = p.clone(); q.x += Math.cos(w) * r; q.z += Math.sin(w) * r; q.y += 0.6; const boden = waffen.boden(q, 6) || p.clone(); boden.y += 0.01;
    bild.neu({ von, boden, art, nehmen });
  };
  const besiegt = (ziel, folge, spaeter = false) => {
    const B = BEUTE[ziel.art] || (ziel.w?.magier && BEUTE.magister); if (!B || !ziel.p) return;
    if (B.nach && !spaeter) { setTimeout(() => { try { besiegt(ziel, folge, true); } catch (e) { /* Insel schon verlassen */ } }, B.nach * 1000); return; }
    const b = beutelStand(), n = talerMal(wuerfel(B.taler)); let i = 0;
    fallen(ziel.p, 'taler', () => D.geben({ taler: n }), i++, B.weit);
    if (ziel.platz?.trank || Math.random() < (B.trank || 0)) fallen(ziel.p, 'trank', () => D.geben({ trank: 1 }), i++, B.weit);
    const frei = (B.aus || []).filter(id => !b.sachen.includes(id)), sicher = B.sicher && !b.geholt[ziel.art] && !b.sachen.includes(B.sicher) ? B.sicher : null;
    if (sicher) { b.geholt[ziel.art] = 1; sichern('beutel'); }
    const s = sicher || (frei.length && Math.random() < (B.sache || 0) * (1 + gaben.wert('fund')) ? frei[Math.floor(Math.random() * frei.length)] : null);
    if (s) fallen(ziel.p, 'sache', () => D.geben({ sache: s }), i++, B.weit);
  };
  D.beute = ziel => besiegt(ziel);   // ein Mitspieler hat ihn besiegt (gemeinsam.js): jeder bekommt seine eigene Beute
  // Truhen und Beute der Karte: jede einmal je Held
  const truhe = b => { const T = TRUHENBEUTE[b.merke], s = beutelStand(); if (!T || s.geholt[b.merke]) return; s.geholt[b.merke] = 1; sichern('beutel'); setTimeout(() => D.geben({ ...T, taler: talerMal(T.taler || 0) }), 900); };
  // Großer Gegner: wer dabei war, wenn er fällt, bekommt seinen Teil (auch wenn ein Mitspieler den letzten Treffer hatte)
  const bossTot = () => !!k.boss?.besiegt;
  let bossAlt = null, bossUhr = 0;
  const bossSchritt = dt => {
    const B = BOSSBEUTE[k.marker?.boss?.art]; if (!B) return;
    if (bossUhr < 3) { bossUhr += dt; bossAlt = bossTot(); return; }   // beim Ankommen schon besiegt: nichts
    const tot = bossTot(); if (tot === bossAlt) return; bossAlt = tot; if (!tot) return;
    const s = beutelStand(), key = 'boss_' + k.marker.boss.art, erst = !s.geholt[key]; s.geholt[key] = 1; sichern('beutel');
    waffen.spaeter(2.5, () => D.geben({ taler: talerMal(erst ? B.taler : B.taler / 3), sache: erst ? B.sache : null, trank: 1 }));
  };

  // ---------- Seite „Ausrüstung“ in der Heldtafel ----------
  const zeigen = s => {
    const b = beutelStand(), a = angelegt(), w = wirkungGesamt();
    const karte = (id, an) => `<button type="button" class="bt-sache${an ? ' an' : ''}${b.neu.includes(id) ? ' neu' : ''}" data-id="${id}" aria-pressed="${an}">${BILDER[SACHEN[id].platz]}<span><b>${name(id)}${zeichen(fein(id))}</b><small>${wirkung(id, fein(id))}</small></span></button>`;
    // Angelegtes lässt sich veredeln, sobald es Splitter gibt
    const splitter = D.heim?.bekannt() ? D.heim.splitter() : null, kosten = id => FEINKOSTEN[fein(id)];
    const edel = id => splitter == null || !kosten(id) || a[SACHEN[id].platz] !== id ? '' : `<button type="button" class="bt-edel" data-edel="${id}"${splitter < kosten(id) ? ' disabled' : ''}><b>${name(id)} veredeln</b><small>${wirkung(id, fein(id) + 1)}</small><span>${BILDER.splitter}${kosten(id)}</span></button>`;
    s.innerHTML = `<div class="bt-kopf"><span>${BILDER.taler}<b>${b.taler}</b> Taler</span><span>${BILDER.trank}<b>${b.traenke}</b> von ${TRANK.max} Heiltränken</span>${splitter != null ? `<span>${BILDER.splitter}<b>${splitter}</b> Aschesplitter</span>` : ''}</div>`
      + PLAETZE.map(([p, wort]) => { const l = b.sachen.filter(id => SACHEN[id]?.platz === p).sort((x, y) => (SACHEN[x].preis || 999) - (SACHEN[y].preis || 999));
        return `<div class="bt-platz"><h3>${wort}</h3><div class="bt-liste">${l.map(id => karte(id, a[p] === id)).join('') + l.map(edel).join('') || '<p class="bt-leer">Noch nichts gefunden</p>'}</div></div>`; }).join('')
      + (b.sachen.some(id => SACHEN[id]?.platz === 'auftrag') ? `<p class="bt-auftrag">Dabei: ${b.sachen.filter(id => SACHEN[id]?.platz === 'auftrag').map(name).join(', ')}</p>` : '')
      + `<p class="tl-hinweis">${w || 'Beute gibt es von Gegnern, aus Truhen und beim Marketender im Lager.'}</p>`;
    s.querySelectorAll('.bt-sache').forEach(e => { e.onclick = () => anlegen(e.dataset.id, !e.classList.contains('an')); });
    s.querySelectorAll('.bt-edel').forEach(e => { e.onclick = () => veredeln(e.dataset.edel); });
    if (b.neu.length) { b.neu = []; sichern('beutel'); }
  };
  const wirkungGesamt = () => Object.values(angelegt()).filter(Boolean).map(id => wirkung(id, fein(id))).join(' · ');
  tafel.seite({ id: 'ausruestung', titel: 'Ausrüstung', zeigen, hinweis: () => (beutelStand().neu.length ? 'Neue Ausrüstung' : '') });
  neu();

  return {
    schritt(dt, spielt) {
      if (warte > 0) { warte = Math.max(0, warte - dt); el.style.setProperty('--r', (warte / TRANK.warte).toFixed(3)); el.querySelector('.sek').textContent = warte > 0 ? Math.ceil(warte) : ''; if (!warte) trankZeigen(); }
      if (spielt && k.eingabe.neu('Digit1')) trinken();
      bild.schritt(dt, steuerung.fuss, zustand.tot); bossSchritt(dt);
    },
    bild: dt => bild.bild(dt, k.grafik.kamera),
    besiegt, beute: truhe,
    ereignis: ev => { if (ev === 'stufe' && zustand.stufe > HOECHSTE) D.geben({ taler: MEISTER }); },
  };
}
