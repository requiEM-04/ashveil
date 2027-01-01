// Einstieg: erst das Hauptmenü, „Feldzug beginnen“ startet das Testgelände.
// Mit ?ohnefang (automatische Prüfungen), ?direkt oder einem Einladelink (?raum=…) geht es gleich ins Spiel.
import { alsApp } from './browser_tasten.js?v=n0.136';
import { pruefen, laedtNeu, direktZiel } from './fassung.js?v=n0.136';
import './pad.js?v=n0.136';   // Controller: gilt schon im Hauptmenü
import { kleinesBild } from './entpacken.js?v=n0.136';
import { ELEMENT56 } from './element56_daten.js?v=n0.136';
const P = new URLSearchParams(location.search);
const $ = s => document.querySelector(s);
const RUHIG = 'ashveil.ruhig', GRAFIK = 'ashveil.grafik', ZEIT = 'ashveil.tageszeit';
// Profil (Name für das Spiel zu zweit): nur hier im Hauptmenü änderbar (Tafel „Profil“). Gleicher Speicher wie netz/konto.js.
const VOR = 'ashveil.' + (P.get('profil') ? P.get('profil') + '.' : ''), ICH = VOR + 'ich';
const nameOk = n => typeof n === 'string' && n.trim().length >= 2 && n.trim().length <= 16 && /^[A-Za-zÄÖÜäöüß0-9 _.-]+$/.test(n.trim());
// Tageszeit wie im Spiel (tageszeit.js): { stand: 'tag' | 'nacht', lauf: true | false }
const zeitLesen = () => { try { const d = JSON.parse(lies(ZEIT)); if (d && (d.stand === 'tag' || d.stand === 'nacht')) return { ...d, lauf: d.lauf !== false }; } catch (e) { /* leer */ } return { stand: 'nacht', lauf: true }; };
const lies = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } };
// Schlägt das Laden des Spiels fehl (Datei kam nicht, etwa kurz nach einem Update), einmal von selbst neu laden,
// danach den Hinweis mit „Neu laden“ zeigen (Ladewächter in index.html). Ohne das blieb der Start bei „Starte …“ stehen.
// Ab dem zweiten Start (nach „Hauptmenü“ im Spiel) baut start.js das Spiel im Tab wieder auf, ohne Neuladen.
let spielModul = null;
let losgelegt = false;   // das Spiel lädt jetzt selbst
const spiel = () => {
  losgelegt = true; if (spielModul) return spielModul.wiederStarten?.();
  const frage = pruefen(direktZiel());   // Das Menü kann lange offen gewesen sein: gibt es inzwischen eine neue Fassung, lädt die Seite neu
  return import('./start.js?v=n0.136').then(m => { spielModul = m; }).catch(async e => { if (!laedtNeu() && !await frage && !await pruefen(direktZiel())) spielFehlt(e); });
};
const spielFehlt = e => {
  console.error('Spiel nicht geladen', e);
  if (globalThis.HANDY?.an) {   // Handy: gleich sagen, woran es liegt (ein stilles Neuladen sah aus wie ein Abbruch)
    HANDY.weg();
    HANDY.melden('Das Spiel lädt hier nicht', HANDY.zuAlt ? 'Dieser Browser ist zu alt dafür. Auf dem iPhone braucht es iOS 16.4 oder neuer (Einstellungen, Allgemein, Softwareupdate).' : 'Eine Datei kam nicht an oder ließ sich nicht lesen: ' + String(e?.message || e).slice(0, 140), [['Nochmal versuchen', () => location.reload()]]);
    return;
  }
  let zuletzt = 0; try { zuletzt = +sessionStorage.getItem('ashveil.neuGeladen') || 0; } catch (x) { /* ohne Speicher */ }
  if (Date.now() - zuletzt > 120000) { try { sessionStorage.setItem('ashveil.neuGeladen', String(Date.now())); } catch (x) { /* ohne Speicher */ } location.reload(); return; }
  window.ladeHaengt?.('Das Spiel konnte nicht geladen werden.', true);
};
// Töne: gleiche Wahl wie in der Pause (ton_einstellung.js)
const tonModul = () => import('./ton_einstellung.js?v=n0.136');
// Blitze und Wackeln: gleiche Wahl wie in der Pause (ruhe.js)
const ruheModul = () => import('./ruhe.js?v=n0.136');

// Was das Spiel gleich braucht, schon während des Menüs in den Zwischenspeicher holen (nur laden, nicht auswerten)
const VORAUS = [
  '../../vendor/gpu/drei-gpu.js?v=r187', '../../vendor/gpu/rapier.js?v=0.21.0',
  '../../modelle/schmal/koerper/mann.glb',
  '../../modelle/clips/angriffe_clips.glb', '../../modelle/clips/zauber_clips_v3.glb', '../../modelle/clips/fernkampf_clips.glb', '../../modelle/clips/nahkampf_clips.glb', '../../modelle/clips/nahkampf_clips_v2.glb', '../../modelle/clips/nahkampf_varianten.glb', '../../modelle/clips/bewegung_clips_v2.glb', '../../modelle/clips/bewegung_varianten.glb', '../../modelle/clips/buch_schicht.glb', '../../modelle/clips/pistole_clips_v3.glb', '../../modelle/clips/treffer_varianten.glb', '../../modelle/clips/nahkampf_kombo.glb', '../../modelle/clips/aufladen_v2.glb',
  '../../modelle/clips/sprint7.glb', '../../modelle/clips/gesten_magier.glb', '../../modelle/clips/schwert_gang.glb', '../../modelle/clips/muskete_gang.glb', '../../modelle/clips/schurke_gang.glb', '../../modelle/clips/krieger_kampf.glb', '../../modelle/clips/schurke_kampf.glb', '../../modelle/clips/schuetze_kampf.glb', '../../modelle/clips/magier_kampf.glb', '../../modelle/clips/gegner_kampf.glb', '../../modelle/clips/locker.glb', '../../modelle/clips/kampfgang.glb',
  '../../modelle/waffen/schwert56.glb', '../../modelle/waffen/muskete56.glb', '../../modelle/waffen/zauberbuch_v2.glb', '../../modelle/waffen/buch_guertel.glb',
  '../../modelle/wald/baum_eiche.glb', '../../modelle/wald/baum_buche.glb', '../../modelle/wald/baum_tanne.glb', '../../modelle/wald/baum_tot.glb', '../../modelle/wald/wald_felsen.glb', '../../modelle/wald/wald_totholz.glb', `../../modelle/wald/laub${globalThis.HANDY?.an ? '_k' : ''}.webp`,
];
// Das Lager, in dem jeder Feldzug beginnt. Wer schon weiter ist, holt stattdessen seine Insel (vorausladen in feldzug/reise.js)
const VORAUS_LAGER = [
  '../../modelle/elbfurt/lager_neu.glb', '../../modelle/elbfurt/feldlager.glb', '../../modelle/elbfurt/kulisse.glb', '../../modelle/figuren56/leib.glb', '../../modelle/figuren56/feldherr.glb', '../../modelle/figuren56/konrad.glb', '../../modelle/figuren56/kanonier.glb', '../../modelle/figuren56/soeldner.glb', '../../modelle/figuren56/knecht.glb', '../../modelle/figuren56/haendler.glb', '../../modelle/figuren56/heiler.glb', '../../modelle/figuren56/verwundeter.glb', '../../modelle/clips/waten.glb', '../../modelle/clips/leute.glb', '../../modelle/clips/leib_clips.glb', '../../modelle/elbfurt/insel1.json',
];
// Figur und Waffe der eigenen Klasse (figuren56.js: FIGUR56)
const VORAUS_KLASSE = { krieger: ['krieger', 'schwert'], schurke: ['schurkin', 'saebel'], schuetze: ['schuetze', 'muskete'], magier: ['magier', 'buch'] };
async function vorausLaden(insel = '1') {
  let klasse = 'krieger', element = '', stufe = globalThis.HANDY?.an ? 'leicht' : null;
  try { const h = JSON.parse(localStorage.getItem('ashveil.held')); klasse = h?.klasse || klasse; element = ELEMENT56[h?.element] ? '_' + ELEMENT56[h.element] : ''; stufe ||= localStorage.getItem('ashveil.grafik') || localStorage.getItem('ashveil.grafik.auto'); } catch (e) { /* ohne Speicher */ }
  const [figur, waffe] = VORAUS_KLASSE[klasse] || VORAUS_KLASSE.krieger;
  const liste = [`../../modelle/figuren56/${figur}${element}.glb`, `../../modelle/waffen/${waffe}${element}56.glb`, ...VORAUS, ...(insel === '1' ? VORAUS_LAGER : [])].map(u => new URL(u, import.meta.url).href);
  if (insel !== '1') import('./feldzug/reise.js?v=n0.136').then(m => m.vorausladen(insel)).catch(() => {});
  // Bilder der Figuren (modelle_packen.py): große oder kleine, wie es die Grafikstufe gleich verlangt. Beim allerersten Mal ist sie offen
  if (stufe) try {
    const B = await fetch(new URL('../../modelle/figuren56/bilder.json', import.meta.url)).then(r => r.json());
    for (const u of [...liste]) { const [, ort, n] = u.match(/^(.*\/figuren56\/)(\w+)\.glb$/) || []; for (const b of B[n] || []) liste.push(ort + (stufe === 'leicht' ? kleinesBild(b) : b)); }
  } catch (e) { /* lädt dann beim Start */ }
  const link = document.createElement('link');
  if (link.relList?.supports?.('prefetch')) { for (const u of liste) { const l = link.cloneNode(); l.rel = 'prefetch'; l.href = u; document.head.appendChild(l); } return; }
  // Safari kennt kein prefetch: selbst holen, drei zugleich, bis das Spiel beginnt
  const holen = async () => { while (liste.length && !losgelegt) try { await fetch(liste.shift(), { priority: 'low' }).then(r => r.arrayBuffer()); } catch (e) { /* lädt dann beim Start */ } };
  holen(); holen(); holen();
}

// Zurück ins Hauptmenü ohne Neuladen (n0.116, das Vollbild bleibt): start.js baut das Spiel ab und ruft hauptmenueZeigen.
// Das Menü kommt aus einer unberührten Kopie der Seite, menue.js wird frisch geladen (eigene Leinwand, eigener Zeichner).
const HM_VORLAGE = $('#hauptmenue')?.cloneNode(true);
let menueLaeufe = 0;
window.hauptmenueZeigen = () => menue({ zurueck: true });

if (P.has('ohnefang') || P.has('direkt') || P.has('raum')) spiel();   // Einladelink: gleich ins Spiel
else menue();

async function menue({ zurueck = false } = {}) {
  let hm = $('#hauptmenue');
  if (!hm && HM_VORLAGE) { hm = HM_VORLAGE.cloneNode(true); document.body.prepend(hm); }
  const laden = $('#laden');
  const lauf = ++menueLaeufe;
  if (zurueck) document.title = 'Ashveil';   // das Testgelände setzt seinen eigenen Titel
  laden.hidden = true;
  hm.hidden = false;
  // Lauscher an Fenster und Seite gelten nur für dieses Menü (beim Spielstart gelöst, sonst kämen sie beim nächsten Mal doppelt)
  const ab = new AbortController(), nurHier = { signal: ab.signal };
  let profilHeld = null;   // Held in 3D auf der Profil-Tafel (menue/profilheld.js), gibt beim Spielstart seinen Zeichner frei
  let wahl = null;         // Heldenerschaffung im Menü (heldenwahl.js), ihr Element geht mit dem Menü
  let rufWahl = null;      // der Ruf der Nacht (feldzug/ruf.js), wenn der Held von hier aus auf die gerufene Insel aufbricht
  let RB = null; import('./feldzug/rueckblick.js?v=n0.136').then(m => { RB = m; }, e => console.warn('Rückblick nicht geladen', e));
  const rueck = () => { try { return weiter && !rufWahl && new URLSearchParams(location.search).get('gruppe') !== 'gast' && RB?.rueckblick() || null; } catch (e) { console.warn('Rückblick', e); return null; } };
  let weiter = null;       // { insel, von, an }: dort steht der Held im Feldzug (feldzug/ort.js), null: er beginnt im Lager
  const zumSpiel = () => { ortSetzen(); ab.abort(); profilHeld?.weg(); profilHeld = null; wahl?.weg(); auftakt?.weg(); hm.remove(); document.body.classList.remove('menue-da', 'aufbruch', 'einstellungen-offen', 'ohne-webgl'); document.body.classList.add('vom-menue'); window.ladebild?.zeigen(null, rueck()); laden.hidden = false; globalThis.HANDY?.schritt('Spiel holen'); spiel(); };
  const menueModul = import('../menue/menue.js?v=n0.136' + (lauf > 1 ? '&n=' + lauf : '')); menueModul.catch(() => {});   // ab dem zweiten Mal frisch
  // Der Feldzug geht dort weiter, wo der Held zuletzt stand. Ein Ort in der Adresse (?karte, ?insel) geht vor, ein Gast folgt dem Ersteller
  const O = await import('./feldzug/ort.js?v=n0.136').catch(e => { console.warn('Ort des Helden nicht geladen', e); return null; });
  const N = O && await import('./feldzug/ruf.js?v=n0.136').catch(e => { console.warn('Ruf der Nacht nicht geladen', e); return null; }), rufKnopf = hm.querySelector('[data-ruf]');
  function rufZeigen(gast) {
    let r = null; try { r = !gast && weiter && N?.rufHeute(); } catch (e) { console.warn('Ruf der Nacht', e); }
    rufKnopf.hidden = !r || r.da; if (rufKnopf.hidden) return null;
    rufKnopf.querySelector('span').textContent = 'Heute Nacht ruft: ' + O.ortsname(r.insel); rufKnopf.querySelector('small').textContent = `${r.name} · Rang ${'I'.repeat(r.rang)}`; return r;
  }
  rufKnopf.addEventListener('click', () => { rufWahl = rufZeigen(false); if (rufWahl) hm.querySelector('[data-spiel]').click(); });
  function feldzugZeigen() {
    const q = new URLSearchParams(location.search), fest = q.has('insel') || q.has('karte') || q.has('messen');
    try { weiter = O?.letzterOrt() || null; if (fest && ((q.get('karte') || 'elbfurt') !== 'elbfurt' || q.get('insel') !== weiter?.insel)) weiter = null; } catch (e) { console.warn('Ort des Helden', e); weiter = null; }
    const o = hm.querySelector('[data-spiel-ort]'), insel = weiter?.insel || (q.get('karte') || 'elbfurt') === 'elbfurt' && q.get('insel');
    hm.querySelector('[data-spiel-text]').textContent = weiter ? 'Feldzug fortsetzen' : 'Feldzug beginnen';
    o.textContent = insel ? window.ladebild?.ort(insel) || '' : ''; o.hidden = !o.textContent;
    rufZeigen(q.get('gruppe') === 'gast' || fest && !weiter);
  }
  function ortSetzen() {
    const ruf = rufWahl; feldzugZeigen(); const q = new URLSearchParams(location.search); if (!weiter || q.get('gruppe') === 'gast') return;
    if (ruf) { O.ortInAdresse(q, { insel: ruf.insel }); q.set('heim', ruf.wert); } else O.ortInAdresse(q, weiter); history.replaceState(null, '', location.pathname + '?' + String(q).replace(/=(&|$)/g, '$1') + location.hash);
  }
  feldzugZeigen();
  let M;
  try { M = await menueModul; } catch (e) { console.error(e); zumSpiel(); return; }   // ohne Menü gleich ins Spiel, dorthin, wo der Held steht
  // Konto (Anmeldung, fester Held, Werte); fehlt das Modul, geht es ohne Anmeldung weiter
  const K = await import('./konto/konto.js?v=n0.136').catch(e => { console.warn('Konto nicht geladen', e); return null; });

  // Bewegung reduzieren: gemerkte Wahl, sonst Systemeinstellung
  const ruhigGemerkt = lies(RUHIG);
  if (ruhigGemerkt) M.ruhigSetzen(ruhigGemerkt === 'an');

  // Noch nicht da: kurz zucken und einen Hinweis zeigen
  const bald = $('#hauptmenue .bald');
  let baldUhr = 0;
  for (const p of document.querySelectorAll('#hauptmenue .punkt[data-bald]')) p.addEventListener('click', () => {
    p.classList.remove('zuckt'); void p.offsetWidth; p.classList.add('zuckt');
    bald.textContent = p.textContent.trim() + ' kommt später';
    bald.classList.add('an'); clearTimeout(baldUhr); baldUhr = setTimeout(() => bald.classList.remove('an'), 1800);
  });

  // Das Niemandsland: die Lore-Karte (karte.html, aus dem alten Spiel) als Ebene über dem Menü statt als eigene Seite.
  // Ein Seitenwechsel beendet im Browser das Vollbild (Rückmeldung 16.12.). „Zurück“ in der Karte meldet sich per Nachricht.
  let niemandsland = null;
  $('#hauptmenue .punkt[data-karte]').addEventListener('click', () => {
    if (niemandsland) return;
    const f = niemandsland = document.createElement('iframe');
    f.id = 'niemandsland'; f.title = 'Das Niemandsland'; f.allow = 'fullscreen';
    f.src = new URL('../../karte.html?eingebettet', import.meta.url).href;
    f.addEventListener('load', () => { try { f.contentWindow.focus(); } catch (e) { /* fremd */ } });
    document.body.appendChild(f);
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('da')));
    setTimeout(() => M.menueHalten?.(true), 260);
  });
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.data !== 'niemandsland-zu' || !niemandsland) return;
    const f = niemandsland; niemandsland = null;
    M.menueHalten?.(false);
    f.classList.remove('da');
    setTimeout(() => { f.remove(); $('#hauptmenue .punkt[data-karte]')?.focus({ preventScroll: true }); }, 260);
  }, nurHier);
  // Regelbuch (17.12.): Erklär-Grafiken (regelbuch.html) als Ebene über dem Menü wie das Niemandsland. „Zurück“ und Esc
  // melden sich per Nachricht „regelbuch-zu“; solange es offen ist, hält das Menü seine Bühne an.
  let regelbuch = null;
  $('#hauptmenue .punkt[data-regelbuch]')?.addEventListener('click', () => {
    if (regelbuch) return;
    const f = regelbuch = document.createElement('iframe');
    f.id = 'regelbuchEbene'; f.title = 'Regelbuch';
    f.src = new URL('../regelbuch.html?eingebettet', import.meta.url).href;
    f.addEventListener('load', () => { try { f.contentWindow.focus(); } catch (e) { /* fremd */ } });
    document.body.appendChild(f);
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('da')));
    setTimeout(() => M.menueHalten?.(true), 260);
  });
  addEventListener('message', e => {
    if (e.origin !== location.origin || e.data !== 'regelbuch-zu' || !regelbuch) return;
    const f = regelbuch; regelbuch = null;
    M.menueHalten?.(false);
    f.classList.remove('da');
    setTimeout(() => { f.remove(); $('#hauptmenue .punkt[data-regelbuch]')?.focus({ preventScroll: true }); }, 260);
  }, nurHier);
  addEventListener('pageshow', e => { if (e.persisted) document.body.style.opacity = ''; }, nurHier);

  // ---------- Tafeln (Einstellungen, Profil, Raum, Beitreten): stehen an der Stelle des Menüs, immer nur eine offen ----------
  const tafeln = [...document.querySelectorAll('#hauptmenue [data-tafel]')];
  const tafelVon = n => tafeln.find(t => t.dataset.tafel === n);
  let offen = null;
  // Passt die Tafel nicht unter das Logo (kleines Fenster, viele Zeilen), rückt sie so weit nach oben, dass „Zurück“ sichtbar bleibt
  // Breite Tafeln (Profil mit Werten) rücken außerdem so weit zur Seite, dass sie ganz im Fenster stehen
  const einpassen = t => {
    t.style.marginTop = ''; t.style.marginLeft = '';
    const r = t.getBoundingClientRect(), ueber = r.bottom - (innerHeight - 12);
    if (ueber > 0) t.style.marginTop = -Math.max(0, Math.min(ueber, r.top - 12)) + 'px';
    if (r.left < 12) t.style.marginLeft = (12 - r.left) + 'px';
    else if (r.right > innerWidth - 12) t.style.marginLeft = -Math.min(r.left - 12, r.right - (innerWidth - 12)) + 'px';
  };
  addEventListener('resize', () => { if (offen) einpassen(offen); }, nurHier);
  const tafelZeigen = (n, fokus = true) => {
    offen = n ? tafelVon(n) : null;
    for (const t of tafeln) t.hidden = t !== offen;
    document.body.classList.toggle('einstellungen-offen', !!offen);
    if (!offen) { feldzugZeigen(); return; }   // Konto oder Held können gewechselt haben
    einpassen(offen);
    if (fokus) offen.querySelector('[data-code-feld], button.an, .wahl button, .zurueck')?.focus({ preventScroll: true });
  };
  // Zurück und Esc schließen; im Raum heißt das: Raum verlassen
  // (die Anmeldung beim ersten Betreten bleibt offen, bis Konto oder Gast gewählt ist)
  let anmPflicht = false, nachAnmeldung = null;
  for (const t of tafeln) t.querySelector('.zurueck')?.addEventListener('click', () => { if (t.dataset.tafel === 'raum') raumVerlassen(); tafelZeigen({ anmeldung: nachAnmeldung, quellen: 'einstellungen' }[t.dataset.tafel] || null); });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !offen) return;
    if (offen.dataset.tafel === 'anmeldung') { if (!anmPflicht) tafelZeigen(nachAnmeldung); return; }
    if (offen.dataset.tafel === 'quellen') { tafelZeigen('einstellungen'); return; }
    if (offen.dataset.tafel === 'raum') raumVerlassen();
    tafelZeigen(null);
  }, nurHier);

  // ---------- Einstellungen: Grafikstufe, Tageszeit und Töne (gelten im Spiel) und Bewegung (Ruhig) ----------
  const tafel = tafelVon('einstellungen');
  // Töne: Aus-Knopf und stufenloser Regler (ton_einstellung.js verdrahtet beides, einmal)
  let tonVerdrahtet = null;
  const tonZeile = () => {
    if (tonVerdrahtet) { tonVerdrahtet(); return; }
    const z = tafel.querySelector('[data-ton]'); if (!z) return;
    tonModul().then(t => { tonVerdrahtet = t.tonZeile({ knopf: z.querySelector('[data-ton-aus]'), regler: z.querySelector('[data-ton-regler]'), zahl: z.querySelector('[data-ton-zahl]') }); t.tonAnwenden(); }).catch(() => {});
  };
  const zeigen = () => {
    const g = lies(GRAFIK) || 'mittel', r = M.ruhigIst() ? 'an' : 'aus';
    for (const b of tafel.querySelectorAll('[data-wahl="grafik"] button')) b.classList.toggle('an', b.dataset.wert === g);
    for (const b of tafel.querySelectorAll('[data-wahl="ruhig"] button')) b.classList.toggle('an', b.dataset.wert === r);
    const z = zeitLesen();
    for (const b of tafel.querySelectorAll('[data-wahl="zeit"] button')) b.classList.toggle('an', b.dataset.wert === z.stand);
    for (const b of tafel.querySelectorAll('[data-wahl="lauf"] button')) b.classList.toggle('an', (b.dataset.wert === 'an') === z.lauf);
    tonZeile();
    ruheModul().then(r => { for (const art of ['blitze', 'wackeln']) { const w = r.ruheLesen(art); for (const b of tafel.querySelectorAll(`[data-wahl="${art}"] button`)) b.classList.toggle('an', b.dataset.wert === w); } }).catch(() => {});
  };
  $('#hauptmenue .punkt[data-einstellungen]').addEventListener('click', () => { zeigen(); tafelZeigen('einstellungen'); });
  tafel.addEventListener('click', e => {
    const b = e.target.closest('.wahl button'); if (!b) return;
    const art = b.parentElement.dataset.wahl;
    if (art === 'grafik') schreib(GRAFIK, b.dataset.wert);
    else if (art === 'zeit') schreib(ZEIT, JSON.stringify({ ...zeitLesen(), stand: b.dataset.wert, uhr: b.dataset.wert === 'nacht' ? 0 : 12 }));
    else if (art === 'lauf') schreib(ZEIT, JSON.stringify({ ...zeitLesen(), lauf: b.dataset.wert === 'an' }));
    else if (art === 'blitze' || art === 'wackeln') { const w = b.dataset.wert; ruheModul().then(r => { r.ruheSetzen(art, w); zeigen(); }).catch(() => {}); return; }
    else { schreib(RUHIG, b.dataset.wert); M.ruhigSetzen(b.dataset.wert === 'an'); }
    zeigen();
  });

  // ---------- Profil: Name (für das Spiel zu zweit), Freundescode, der aktuelle Held ----------
  const profil = tafelVon('profil');
  const ich = () => { try { return JSON.parse(lies(ICH)) || {}; } catch (e) { return {}; } };
  // Gleiche Nummer wie netz/konto.js: fehlt sie, jetzt anlegen (der Freundescode hängt daran)
  const ichMitId = () => { const i = ich(); if (!i.id) { i.id = crypto.randomUUID(); i.name = i.name || ''; schreib(ICH, JSON.stringify(i)); } return i; };
  const nameFeld = profil.querySelector('.name');
  const nameMerken = () => {
    const n = nameFeld.value.trim(), alt = ichMitId();
    nameFeld.classList.remove('falsch', 'gemerkt');
    if (n === (alt.name || '')) return;
    if (!nameOk(n)) { nameFeld.classList.add('falsch'); nameFeld.title = '2 bis 16 Zeichen: Buchstaben, Ziffern, Leerzeichen, _ . -'; return; }
    nameFeld.title = '';
    schreib(ICH, JSON.stringify({ ...alt, name: n }));
    nameFeld.classList.add('gemerkt');
    wr?.profilNeu({ name: n });
  };
  nameFeld.addEventListener('change', nameMerken);
  nameFeld.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') nameFeld.blur(); if (e.key === 'Escape') { nameFeld.value = ich().name || ''; nameFeld.blur(); } });
  // Der Held: Klasse, Waffe, Element aus der Heldenerschaffung; Bild aus der Raum-Tafel im Spiel, sonst Umriss als Platzhalter
  async function heldDaten() {
    try {
      const [{ KLASSEN, waffeTitel }, { ELEMENTE }, { bereich }] = await Promise.all([import('./kampf/klassen_daten.js?v=n0.136'), import('./kampf/elemente.js?v=n0.136'), import('./feldzug/stand.js?v=n0.136')]);
      const h = JSON.parse(lies('ashveil.held') || 'null'), K = KLASSEN[h?.klasse];   // wie heldenwahl.heldLesen
      if (!K || K.test) return null;
      const waffe = K.waffen.includes(h.waffe) ? h.waffe : K.waffen[0];
      return { name: bereich('held').name || '', klasse: h.klasse, titel: K.titel, farbe: K.farbe, zeichen: K.zeichen, waffeName: waffe, waffe: waffeTitel(h.klasse, waffe), elementName: h.element, element: ELEMENTE[h.element]?.name || h.element, stufe: h.stufe || 1 };
    } catch (e) { console.warn('Profil: Held nicht lesbar', e); return null; }
  }
  async function profilZeigen() {
    const i = ichMitId();
    nameFeld.value = i.name || ''; nameFeld.classList.remove('falsch', 'gemerkt');
    kontoZeilen();
    werteZeigen();
    import('./netz/konto.js?v=n0.136').then(({ codeVon }) => { profil.querySelector('[data-freundescode]').textContent = codeVon(i.id); }).catch(() => {});
    const bildEl = profil.querySelector('.held-bild img');
    let bild = null; try { bild = JSON.parse(lies(VOR + 'profilbild')); } catch (e) { /* keins */ }
    bildEl.hidden = !bild; if (bild) bildEl.src = bild;
    profil.querySelector('.held-bild').classList.toggle('mit-bild', !!bild);
    const h = await heldDaten();
    const karte = profil.querySelector('.held-karte');
    karte.style.setProperty('--k', h?.farbe || '#8e9b6c');
    profil.querySelector('.held-bild .zeichen').innerHTML = h?.zeichen || '';
    profil.querySelector('[data-held-titel]').textContent = h ? h.name || h.titel : 'Noch kein Held';
    profil.querySelector('[data-held-mehr]').textContent = h ? [h.name ? h.titel : h.waffe, h.element, 'Stufe ' + (h.stufe || 1)].join(' · ') : 'Wird gleich am Anfang erschaffen.';
    if (offen === profil) einpassen(profil);
    profilHeldZeigen(h);
  }
  // Der Held in 3D: fest in Dreiviertel-Ansicht, Pose je Klasse und Waffe, Element als Licht und Teilchen (Ruhig: steht still); ohne Held eine Schattenfigur.
  // Lädt beim ersten Öffnen (die Dateien liegen durch VORAUS meist schon im Zwischenspeicher); geht etwas schief, bleibt Umriss bzw. Bild.
  async function profilHeldZeigen(h) {
    if (document.body.classList.contains('ohne-webgl')) return;
    try {
      const { ProfilHeld } = await import('../menue/profilheld.js?v=n0.136');
      profilHeld ||= new ProfilHeld(profil.querySelector('.held-bild'), { ruhig: () => M.ruhigIst(), pixel: lies(GRAFIK) === 'leicht' ? 1 : 2 });
      await profilHeld.zeigen(h ? { klasse: h.klasse, waffe: h.waffeName, element: h.elementName, stufe: h.stufe, farbe: h.farbe } : null);
    } catch (e) { console.warn('Profil: Held in 3D nicht da', e); }
  }
  $('#hauptmenue .punkt[data-profil]').addEventListener('click', () => { tafelZeigen('profil'); profilZeigen(); });
  // Schon beim Darüberfahren laden, dann steht der Held beim Klick meist schon
  for (const art of ['pointerenter', 'focus']) $('#hauptmenue .punkt[data-profil]').addEventListener(art, () => { if (!profilHeld) heldDaten().then(profilHeldZeigen); }, { once: true });

  // ---------- Der Feldzug im Konto (konto/feldzug_konto.js): nach der Anmeldung und bei jeder Rückkehr mit dem anderen Gerät vergleichen ----------
  const wahlTafel = tafelVon('feldzugwahl');
  let FK = null, abruf = null, ankunft = null, zuWaehlen = null, los = false, weggelegt = 0;   // los: der Held ist unterwegs, ab da bleibt der Stand im Browser, wie er ist
  const wann = t => { if (!(t > 1e12)) return ''; const d = new Date(t), tage = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5), uhr = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); return 'Zuletzt gespielt ' + (tage <= 0 ? 'heute' : tage === 1 ? 'gestern' : 'am ' + d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })) + ', ' + uhr + ' Uhr'; };
  const wieWeit = s => { const b = s.bereiche, orte = Object.keys(b.welt?.merke || {}).filter(k => /^besucht_\d+$/.test(k)).length, min = Math.floor((b.bilanz?.zeit || 0) / 60);
    return { punkte: orte * 1000 + min, text: [b.ort?.insel && O ? O.ortsname(b.ort.insel) : 'Noch nicht aufgebrochen', orte > 1 ? orte + ' Orte' : '', min >= 60 ? `${Math.floor(min / 60)} Std ${min % 60} Min` : min ? min + ' Min' : ''].filter(Boolean).join(' · ') }; };
  function wahlZeigen() {
    rufWahl = null; const w = { hier: wieWeit(zuWaehlen.hier), dort: wieWeit(zuWaehlen.dort) }, vorn = w.dort.punkte > w.hier.punkte ? 'dort' : 'hier';
    for (const n of ['hier', 'dort']) {
      const k = wahlTafel.querySelector(`[data-fw="${n}"]`), [ort, zeit] = k.querySelectorAll('small');
      k.classList.toggle('neu', n === vorn); k.disabled = false; ort.textContent = w[n].text; zeit.textContent = wann(zuWaehlen[n].zeit);
    }
    tafelZeigen('feldzugwahl');
  }
  function feldzugHolen() {
    if (!K?.angemeldet() || los) return null;
    return abruf ||= (async () => {
      FK ||= await import('./konto/feldzug_konto.js?v=n0.136');
      const r = await FK.holen(() => !los && !ab.signal.aborted); if (los || ab.signal.aborted) return;
      zuWaehlen = r.art === 'wahl' ? r : null;
      if (r.art === 'geholt') heldNeuZeigen(); else feldzugZeigen();
      if (zuWaehlen ? !offen || offen === wahlTafel : false) wahlZeigen(); else if (!zuWaehlen && offen === wahlTafel) tafelZeigen(null);
    })().catch(e => console.warn('Feldzug im Konto', e)).finally(() => { abruf = null; });
  }
  for (const k of wahlTafel.querySelectorAll('[data-fw]')) k.addEventListener('click', async () => {
    for (const x of wahlTafel.querySelectorAll('[data-fw]')) x.disabled = true;
    try { await Promise.race([FK.waehlen(k.dataset.fw), new Promise(ok => setTimeout(ok, 4000))]); } catch (e) { console.warn('Feldzug gewählt', e); }
    zuWaehlen = null; tafelZeigen(null); heldNeuZeigen(); hm.querySelector('[data-spiel]').focus({ preventScroll: true });
  });
  wahlTafel.querySelector('.zurueck').addEventListener('click', () => { zuWaehlen = null; });
  // Aufbrechen erst, wenn feststeht, welcher Stand gilt; antwortet das Konto nicht, geht es nach gut drei Sekunden mit dem im Browser los
  hm.addEventListener('click', async e => {
    const k = e.target.closest?.('[data-spiel]'); if (!k || los) return;
    const holt = ankunft || abruf; if (gestartet || !holt && !zuWaehlen) { los = true; return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (holt) { const o = k.querySelector('[data-spiel-ort]'); o.textContent = 'Dein Feldzug wird geholt …'; o.hidden = false; await Promise.race([holt, new Promise(ok => setTimeout(ok, 3500))]); if (!los) feldzugZeigen(); }
    if (los || ab.signal.aborted || offen) return; if (zuWaehlen) { wahlZeigen(); return; }
    los = true; k.click();
  }, { capture: true, signal: ab.signal });
  // Das Menü lag im Hintergrund: vielleicht ging es inzwischen auf dem anderen Gerät weiter
  document.addEventListener('visibilitychange', () => { if (document.hidden) weggelegt = Date.now(); else if (weggelegt && Date.now() - weggelegt > 30000) feldzugHolen(); }, nurHier);

  // ---------- Konto (15.12.): angemeldet oder Gast, Werte wie bei narrow.one, letzte Feldzüge ----------
  const kontoName = () => K?.kontoAbbild()?.name || '';
  function kontoZeilen() {
    const name = kontoName();
    nameFeld.hidden = !!name;
    const fest = profil.querySelector('[data-konto-name]'); fest.hidden = !name; fest.textContent = name;
    profil.querySelector('[data-konto-text]').textContent = name ? 'Angemeldet als ' + name : 'Als Gast unterwegs';
    profil.querySelector('[data-konto-knopf]').textContent = name ? 'Abmelden' : 'Anmelden';
    profil.querySelector('[data-konto-hinweis]').textContent = name ? { da: 'Held, Werte und Feldzug liegen in deinem Konto.', ohne: 'Held und Werte liegen in deinem Konto, der Feldzug auf diesem Gerät.', offen: 'Held und Werte liegen in deinem Konto. Der Feldzug kommt nach.', wahl: 'Dein Feldzug steht auf zwei Geräten verschieden. Vor dem Aufbruch wählst du.' }[FK?.lage()] || 'Held und Werte liegen in deinem Konto.' : K?.ohneServer() ? 'Anmelden geht gerade nicht (kein Server).' : 'Mit Konto bleiben Held und Werte auf jedem Gerät.';
    profil.querySelector('[data-konto-knopf]').hidden = !name && !!K?.ohneServer();
    profil.querySelector('[data-held-wechseln]').hidden = !!name || !istGast() || !K.heldImBrowser();   // nur Gäste, mit Konto steht der Held fest
  }
  let reiter = 'werte';
  async function werteZeigen(neuLaden = true) {
    try {
      const [Z, PW] = await Promise.all([import('./konto/zaehler.js?v=n0.136'), import('./konto/profil_werte.js?v=n0.136')]);
      const h = await heldDaten();
      const w = Z.anzeige();
      profil.querySelector('[data-werte]').innerHTML = PW.kachelnBauen(w, h);
      profil.querySelector('[data-verlauf]').innerHTML = PW.feldzuegeBauen(w.feldzuege);
      profil.querySelector('[data-werte]').hidden = reiter !== 'werte'; profil.querySelector('[data-verlauf]').hidden = reiter !== 'verlauf';
      for (const b of profil.querySelectorAll('[data-profil-reiter] button')) b.classList.toggle('an', b.dataset.reiter === reiter);
      if (offen === profil) einpassen(profil);
      // angemeldet: frischen Stand vom Server holen (anderes Gerät), dann noch einmal zeichnen
      if (neuLaden && K?.angemeldet()) K.kontoLaden().then(() => { if (offen === profil) werteZeigen(false); }).catch(() => {});
    } catch (e) { console.warn('Profil: Werte nicht da', e); }
  }
  profil.querySelector('[data-profil-reiter]').addEventListener('click', e => { const b = e.target.closest('button[data-reiter]'); if (!b) return; reiter = b.dataset.reiter; werteZeigen(false); });
  profil.querySelector('[data-konto-knopf]').addEventListener('click', async () => {
    if (!K) return;
    if (!kontoName()) { anmeldungZeigen({ pflicht: false, zurueck: 'profil' }); return; }
    const k = profil.querySelector('[data-konto-knopf]'); k.disabled = true;
    await K.abmelden(); zuWaehlen = null;
    k.disabled = false;
    profilHeld?.zeigen(null).catch?.(() => {});
    anmeldungZeigen({ pflicht: true });
  });

  // ---------- Anmeldung: Name + Passwort (Konto anlegen oder anmelden) oder als Gast; danach einmal der Held ----------
  const anm = tafelVon('anmeldung');
  const anmName = anm.querySelector('[data-anm-name]'), anmPw = anm.querySelector('[data-anm-pw]'), anmLos = anm.querySelector('[data-anm-los]'), anmMeldung = anm.querySelector('[data-anm-meldung]');
  // Zwei Schritte: erst der Weg (neu, schon hier, Gast), dann Name und Passwort
  const anmQ = n => anm.querySelector(`[data-anm-${n}]`), anmNameHinweis = anmQ('name-hinweis'), anmPwHinweis = anmQ('pw-hinweis'), anmAuge = anmQ('auge');
  let anmModus = 'anmelden';
  const anmMelden = (t, fehler = false) => { anmMeldung.textContent = t; anmMeldung.classList.toggle('fehler', fehler); };
  const anmSchritt = n => { anm.dataset.schritt = n; einpassen(anm); anm.scrollTop = 0; };
  // Schon beim Tippen sagen, was fehlt; rot wird es erst beim Abschicken
  const anmPruefen = () => {
    const neu = anmModus === 'neu', n = anmName.value.trim(), nf = K?.nameFehler(n, neu), pf = K?.passwortFehler(anmPw.value);
    anmNameHinweis.textContent = !neu ? '' : !n ? '3 bis 16 Zeichen, so kennen dich andere' : n.length < 3 ? 'Noch ' + (3 - n.length) + ' Zeichen' : nf || 'Der Name passt'; anmNameHinweis.classList.toggle('gut', neu && !nf);
    anmPwHinweis.textContent = !neu ? '' : !anmPw.value ? 'Mindestens 4 Zeichen, merk es dir gut' : pf ? 'Noch ' + (4 - anmPw.value.length) + ' Zeichen' : 'Das reicht'; anmPwHinweis.classList.toggle('gut', neu && !pf);
    for (const f of [anmName, anmPw]) f.classList.remove('falsch');
  };
  const augeSetzen = an => { anmPw.type = an ? 'text' : 'password'; anmAuge.setAttribute('aria-pressed', an); anmAuge.setAttribute('aria-label', an ? 'Passwort verbergen' : 'Passwort zeigen'); };
  const modusSetzen = m => {
    anmModus = m; const neu = m === 'neu';
    anmQ('titel').textContent = neu ? 'Neu anfangen' : 'Willkommen zurück';
    anmLos.textContent = neu ? 'Konto anlegen' : 'Anmelden';
    anmQ('wechsel').textContent = neu ? 'Ich habe schon ein Konto' : 'Noch kein Konto? Neu anfangen';
    anmPw.autocomplete = neu ? 'new-password' : 'current-password';
    augeSetzen(false); anmMelden(''); anmPruefen(); anmSchritt('konto');
    if (matchMedia('(pointer: fine)').matches) (anmName.value ? anmPw : anmName).focus({ preventScroll: true });
  };
  for (const b of anm.querySelectorAll('[data-anm-weg]')) b.addEventListener('click', () => { klangWecken(); modusSetzen(b.dataset.anmWeg); });
  anmQ('wechsel').addEventListener('click', () => modusSetzen(anmModus === 'neu' ? 'anmelden' : 'neu'));
  anmQ('wege').addEventListener('click', () => anmSchritt('wahl'));
  anmAuge.addEventListener('click', () => { augeSetzen(anmPw.type === 'password'); anmPw.focus({ preventScroll: true }); });
  for (const f of [anmName, anmPw]) { f.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); f.addEventListener('input', () => { anmPruefen(); if (anmMeldung.classList.contains('fehler')) anmMelden(''); }); }
  function anmeldungZeigen({ pflicht = false, zurueck = null } = {}) {
    anmPflicht = pflicht; nachAnmeldung = zurueck;
    anm.querySelector('[data-anm-zurueck]').hidden = pflicht;
    const ohne = !K || K.ohneServer(), gastHeld = !!K?.heldImBrowser() && !pflicht;
    for (const b of anm.querySelectorAll('[data-anm-weg]')) b.disabled = ohne;
    anmQ('ohne').hidden = !ohne; anmQ('gast').hidden = !pflicht && !ohne;   // wer aus dem Profil kommt, ist schon Gast
    anmQ('neu-text').textContent = gastHeld ? 'Konto anlegen. Dein Held zieht mit um und bleibt dann, wie er ist.' : 'Konto anlegen. Dein Held bleibt dir auf jedem Gerät.';
    anmMelden(''); anmPw.value = ''; augeSetzen(false); anmLos.disabled = false;
    tafelZeigen('anmeldung', false); anmSchritt('wahl');
    if (pflicht && !K?.heldImBrowser()) auftaktHolen().then(A => A.vorbereiten()).catch(() => {});   // Vorspiel und Bühne laden schon hinter der Anmeldung
  }
  anm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!K || anmLos.disabled) return;
    const name = anmName.value.trim(), pw = anmPw.value, neu = anmModus === 'neu';
    const f = K.nameFehler(name, neu) || K.passwortFehler(pw);
    if (f) { anmMelden(f, true); const feld = K.nameFehler(name, neu) ? anmName : anmPw; feld.classList.add('falsch'); feld.focus({ preventScroll: true }); return; }
    klangWecken(); anmLos.disabled = true; anmMelden(neu ? 'Konto wird angelegt …' : 'Melde an …');
    try {
      await K.anmelden(name, pw, neu);
      anmPw.value = '';
      anmMelden('Willkommen, ' + name + '. Dein Konto wird geladen …');
      let held = null;
      try { held = await K.abgleichen(); } catch (x) { console.warn('Konto: Abgleich später', x); held = K.heldImBrowser(); }
      anmMelden('');
      const zurueck = nachAnmeldung; anmPflicht = false;
      tafelZeigen(zurueck); if (held) feldzugHolen();
      if (zurueck === 'profil') profilZeigen();
      if (!held) heldErschaffen();
    } catch (x) { anmMelden(x.message, true); }
    finally { anmLos.disabled = false; }
  });
  anm.querySelector('[data-anm-gast]').addEventListener('click', () => {
    klangWecken(); K?.gastWaehlen();
    const zurueck = nachAnmeldung; anmPflicht = false;
    tafelZeigen(zurueck);
    if (!K?.heldImBrowser()) heldErschaffen();
  });
  // ---------- Der erste Einstieg (js/auftakt/): Vorspiel, Klasse auf der Bühne, Element binden, danach auf Wunsch die Vergangenheit ----------
  let auftakt = null;
  const istGast = () => !kontoName() && !!K?.gastGewaehlt();
  const auftaktHolen = async () => {
    const { Auftakt } = await import('./auftakt/auftakt.js?v=n0.136');
    return auftakt ||= new Auftakt({ ruhig: () => M.ruhigIst(), leicht: !!globalThis.HANDY?.an || lies(GRAFIK) === 'leicht', halten: an => M.menueHalten?.(an) });
  };
  // Safari gibt Töne nur in der Berührung selbst frei
  let klang = null; import('./auftakt/klang.js?v=n0.136').then(k => { klang = k; }).catch(() => {});
  const klangWecken = () => klang?.wecken();
  const heldNeuZeigen = () => { if (offen === profil) profilZeigen(); heldDaten().then(profilHeldZeigenWennOffen); feldzugZeigen(); };
  // wechsel: ein Gast tauscht Klasse und Element, Stufe und Feldzug bleiben (konto.js heldWechseln)
  async function heldErschaffen({ wechsel = false } = {}) {
    const alt = wechsel ? K?.heldImBrowser() : null;
    if (wechsel && (!alt || !istGast())) return;
    if (!document.body.classList.contains('ohne-webgl')) try {
      const A = await auftaktHolen(), frei = !offen, erzaehlt = alt && await import('./feldzug/stand.js?v=n0.136').then(m => !!m.bereich('held').fertig).catch(() => false);
      const r = await A.spielen({
        gast: istGast(), wechsel: alt && { ...alt, erzaehlt }, vorspiel: !alt && lies('ashveil.vorspiel') !== '1', aufbruch: frei, tauchen: frei ? () => M.menueTauchen?.() : null,
        festlegen: h => K ? (istGast() && K.heldImBrowser() ? K.heldWechseln(h) : K.heldFestlegen(h)) : h,
      });
      if (r?.danach === 'aufbruch') { M.menueBeenden(); zumSpiel(); return; }
      M.menueAuftauchen?.(); heldNeuZeigen();
      if (r?.danach === 'vergangenheit') vergangenheit(r.held, frei);
      return;
    } catch (e) { console.warn('Der Auftakt kam nicht, es gilt der Spieltisch', e); auftakt?.weg(); auftakt = null; M.menueHalten?.(false); M.menueAuftauchen?.(); }
    if (alt) return;
    vergangenheit(null, !offen);
  }
  // Der Spieltisch (erschaffung/): mit held nur die Vergangenheit, ohne held der ganze Held (Rückfall, wenn die Bühne nicht läuft).
  // „Aufbrechen“ am Ende beginnt gleich den Feldzug, außer es wartet noch eine Tafel (etwa ein Raum)
  async function vergangenheit(held, frei) {
    try {
      const { Heldenwahl } = await import('./heldenwahl.js?v=n0.136');
      wahl ||= new Heldenwahl(heldNeuZeigen);
      wahl.oeffnen({ held, abbrechbar: !!held, halten: an => M.menueHalten?.(an), aufbruch: frei ? () => hm.querySelector('[data-spiel]').click() : null });
    } catch (e) { console.warn('Heldenerschaffung im Menü ging nicht, sie kommt beim Spielstart', e); }
  }
  profil.querySelector('[data-held-wechseln]').addEventListener('click', () => { klangWecken(); tafelZeigen(null); heldErschaffen({ wechsel: true }); });
  // iPhone: Safari kennt kein Vollbild für Seiten. Als Symbol auf dem Home-Bildschirm läuft das Spiel ohne Leisten, hat dort aber
  // einen eigenen Speicher: Was im Konto liegt, kommt mit, der Rest nicht.
  const symbol = tafel.querySelector('[data-symbol]');
  symbol.hidden = alsApp || !!document.fullscreenEnabled || !globalThis.HANDY?.an;
  symbol.addEventListener('click', () => {
    const mit = !kontoName() ? 'Als Gast fängst du dort neu an. Mit einem Konto kommt dein Held mit.'
      : ['da', 'leer', 'offen', 'wahl'].includes(FK?.lage()) ? 'Melde dich dort einmal an, dann kommen Held und Feldzug mit.' : 'Melde dich dort einmal an. Held und Werte kommen mit, der Feldzug beginnt neu.';
    HANDY.melden('Ohne Leisten spielen', `Tippe im Browser auf „Teilen“ (in Safari meist hinter den drei Punkten) und dann auf „Zum Home-Bildschirm“. Von dort startet Ashveil im ganzen Bild. ${mit}`, [['Verstanden', null]]).querySelector('small').remove();
  });
  tafel.querySelector('[data-quellen]').addEventListener('click', () => tafelZeigen('quellen'));
  tafel.querySelector('[data-vorspiel]').addEventListener('click', async () => { klangWecken(); try { const A = await auftaktHolen(); await A.nurVorspiel(); } catch (e) { console.warn('Vorspiel', e); } });
  const profilHeldZeigenWennOffen = h => { if (profilHeld) profilHeldZeigen(h); };
  // Beim Betreten: gespeicherte Sitzung → Konto abgleichen; Gast gewählt → weiter; sonst Anmeldung zeigen (sobald das Menü da ist)
  const menueDa = () => new Promise(ok => {
    if (document.body.classList.contains('menue-da')) return ok();
    const b = new MutationObserver(() => { if (document.body.classList.contains('menue-da')) { b.disconnect(); ok(); } });
    b.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    setTimeout(() => { b.disconnect(); ok(); }, 6000);
  });
  async function kontoEinstieg() {
    if (!K) return;
    if (K.sitzungGemerkt()) {
      const ich = await K.sitzung();
      if (ich) {
        let held = null;
        try { held = await K.abgleichen(); } catch (e) { console.warn('Konto: Abgleich später', e); held = K.heldImBrowser(); }
        if (!held) { await menueDa(); heldErschaffen(); } else await feldzugHolen();
        return;
      }
      if (K.sitzungGemerkt() && K.heldImBrowser()) return;   // der Server antwortet nicht: mit dem Stand im Browser weiter, statt eine Anmeldung zu verlangen
    }
    if (K.gastGewaehlt()) { if (!K.heldImBrowser()) { await menueDa(); heldErschaffen(); } return; }
    await menueDa();
    if (!offen) anmeldungZeigen({ pflicht: true });
  }

  // ---------- Raum: erzeugen (vierstelliger Code) oder beitreten, wer da ist, gemeinsam starten ----------
  const raumTafel = tafelVon('raum'), beiTafel = tafelVon('beitreten');
  const codeFeld = beiTafel.querySelector('[data-code-feld]'), beiKnopf = beiTafel.querySelector('[data-beitreten]'), meldung = beiTafel.querySelector('[data-raum-meldung]');
  const losKnopf = raumTafel.querySelector('[data-raum-los]');
  const beginnZeile = raumTafel.querySelector('[data-raum-beginn]');
  let wr = null, gestartet = false, vomLager = false;   // vomLager: der Ersteller will im Lager beginnen, statt dort, wo sein Held steht
  const raumOrt = () => vomLager || !weiter ? { insel: '1' } : weiter;
  beginnZeile.addEventListener('click', e => { const b = e.target.closest('button[data-wert]'); if (!b) return; vomLager = b.dataset.wert === 'lager'; raumAnzeigen(); wr?.profilNeu({ ort: raumOrt().insel }); });
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Profil im Raum: Name sofort, der Held kommt nach (seine Daten brauchen die Spielmodule)
  async function raumProfil() {
    const i = ichMitId(), { codeVon } = await import('./netz/konto.js?v=n0.136');
    return { id: i.id, name: kontoName() || i.name || 'Gast ' + codeVon(i.id).slice(0, 3), klasse: null, held: '', ort: raumOrt().insel };
  }
  const heldNachreichen = w => heldDaten().then(h => { if (h && wr === w) w.profilNeu({ klasse: h.klasse, held: `${h.titel} · ${h.element}` }); });
  function raumAnzeigen() {
    const code = wr?.code || '';
    raumTafel.querySelectorAll('[data-raum-code] span').forEach((s, k) => { s.textContent = code[k] || '·'; });
    const liste = wr?.dabei || [], ersteller = wr?.binErsteller;
    const zeilen = liste.map(p => `<li class="${p.id === wr.profil.id ? 'ich' : ''}"><i class="raute"></i><b>${esc(p.name)}</b><small>${esc([p.ersteller ? 'Ersteller' : '', p.held].filter(Boolean).join(' · ') || 'Mitspieler')}</small></li>`);
    // Freie Plätze (bis zu vier): der erste wartet, die übrigen sind frei
    const plaetze = wr?.plaetze || 4;
    for (let i = liste.length; code && i < plaetze; i++) zeilen.push(`<li class="leer"><i class="raute"></i><b>${i === liste.length ? 'Wartet auf Mitspieler …' : 'Freier Platz'}</b></li>`);
    raumTafel.querySelector('[data-raum-liste]').innerHTML = zeilen.join('');
    const mit = wr?.mitspieler.length || 0;
    raumTafel.querySelector('[data-raum-hinweis]').textContent = !code ? 'Raum wird geöffnet …'
      : ersteller ? (mit ? `${mit + 1} von ${wr.plaetze || 4} im Raum. Ihr könnt gemeinsam starten.` : 'Nenne deinen Mitspielern den Code. Sie wählen „Raum beitreten“.')
      : 'Du bist in der Gruppe. ' + (wr.ersteller?.name || 'Der Ersteller') + ' startet den Feldzug' + (+wr.ersteller?.ort > 1 ? ' hier: ' + O.ortsname(wr.ersteller.ort) : '') + '.';
    losKnopf.hidden = !ersteller;
    beginnZeile.hidden = !ersteller || !weiter || weiter.insel === '1';
    if (!beginnZeile.hidden) for (const b of beginnZeile.querySelectorAll('button')) { b.classList.toggle('an', (b.dataset.wert === 'lager') === vomLager); if (b.dataset.wert === 'ort') b.textContent = O.ortsname(weiter.insel); }
    losKnopf.disabled = !mit;
    if (offen === raumTafel) einpassen(raumTafel);
  }
  // Start: Warteraum verlassen, das Spiel betritt den Raum wie über einen Einladelink (gleicher Code), mit dem Aufbruch des Menüs
  // ort: { insel, von, an }, dort beginnt die Gruppe
  function raumStart(ort) {
    if (!wr?.code || gestartet) return;
    gestartet = true;
    const q = new URLSearchParams(location.search);
    q.set('raum', wr.code); q.set('gruppe', wr.binErsteller ? 'ersteller' : 'gast');
    if (ort && O?.offenerOrt(ort.insel)) O.ortInAdresse(q, ort);
    history.replaceState(null, '', location.pathname + '?' + q + location.hash);
    wr.verlassen(); wr = null;
    tafelZeigen(null);
    $('#hauptmenue .punkt[data-spiel]').click();
  }
  function raumVerlassen() { wr?.verlassen(); wr = null; }
  async function warteraum() {
    const { Warteraum } = await import('./netz/warteraum.js?v=n0.136');
    raumVerlassen();
    wr = new Warteraum(await raumProfil(), {
      beiAenderung: raumAnzeigen,
      beiStart: raumStart,
      beiEnde: grund => { raumVerlassen(); suche++; codeFeld.value = ''; beiKnopf.disabled = true; meldung.textContent = grund === 'voll' ? 'Der Raum ist schon voll.' : 'Der Ersteller hat den Raum geschlossen.'; tafelZeigen('beitreten'); },
    });
    return wr;
  }
  // Module schon beim Überfahren holen, dann geht Erzeugen und Beitreten ohne Wartezeit
  const raumVorladen = () => { import('./netz/warteraum.js?v=n0.136').catch(() => {}); import('./netz/konto.js?v=n0.136').catch(() => {}); };
  for (const k of document.querySelectorAll('#hauptmenue .paar .punkt')) { k.addEventListener('pointerenter', raumVorladen, { once: true }); k.addEventListener('focus', raumVorladen, { once: true }); }
  $('#hauptmenue .punkt[data-raum-neu]').addEventListener('click', async () => {
    vomLager = false; tafelZeigen('raum'); raumVerlassen(); raumAnzeigen();
    const w = await warteraum();
    await w.erzeugen();
    if (wr === w) { raumAnzeigen(); heldNachreichen(w); }
  });
  losKnopf.addEventListener('click', () => { const o = raumOrt(); if (wr?.starten(o)) setTimeout(() => raumStart(o), 250); });
  $('#hauptmenue .punkt[data-raum-bei]').addEventListener('click', () => { suche++; raumVerlassen(); codeFeld.value = ''; beiKnopf.disabled = true; meldung.textContent = ''; tafelZeigen('beitreten'); });
  const codeAus = t => String(t || '').replace(/\D/g, '').slice(0, 4);
  // Jede Suche hat eine Nummer: ändert sich der Code währenddessen, bricht die alte ab
  let suche = 0;
  async function beitreten() {
    const code = codeAus(codeFeld.value);
    if (code.length !== 4) return;
    const nr = ++suche;
    beiKnopf.disabled = true; meldung.classList.remove('fehler'); meldung.textContent = 'Suche Raum ' + code + ' …';
    const w = await warteraum();
    if (nr !== suche) { w.verlassen(); return; }
    const e = await w.beitreten(code);
    if (nr !== suche || wr !== w) { w.verlassen(); return; }
    beiKnopf.disabled = false;
    if (e === 'ok') { meldung.textContent = ''; tafelZeigen('raum', false); raumAnzeigen(); heldNachreichen(w); return; }
    raumVerlassen();
    meldung.classList.add('fehler');
    meldung.textContent = e === 'voll' ? 'Der Raum ist schon voll.' : 'Unter ' + code + ' wartet gerade niemand. Stimmt der Code?';
  }
  codeFeld.addEventListener('input', () => {
    const c = codeAus(codeFeld.value); if (codeFeld.value !== c) codeFeld.value = c;
    suche++; raumVerlassen();
    beiKnopf.disabled = c.length !== 4; meldung.textContent = '';
    if (c.length === 4) beitreten();
  });
  codeFeld.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') beitreten(); if (e.key === 'Escape') { tafelZeigen(null); } });

  // ---------- Offener Raum (Rückmeldung 11.12.): wer im Spiel übers Hauptmenü aus dem Raum geht, kommt hier wieder hinein ----------
  // netz/netz.js merkt den Code im Tab (gleicher Schlüssel); der Raum bleibt für die anderen offen. Solange er gemerkt ist,
  // stehen „Zurück in Raum ####“ und „Raum verlassen“ an der Stelle von „Raum erzeugen“ und „Raum beitreten“.
  const RAUM_OFFEN = VOR + 'raumOffen', paarNeu = $('#hauptmenue [data-raum-paar]'), paarOffen = $('#hauptmenue [data-raum-offen]');
  const offenCode = () => { try { const c = sessionStorage.getItem(RAUM_OFFEN); return /^\d{4}$/.test(c || '') ? c : null; } catch (e) { return null; } };
  const offenZeigen = () => {
    const c = offenCode();
    paarOffen.hidden = !c; paarNeu.hidden = !!c;
    if (c) paarOffen.querySelector('[data-raum-offen-code]').textContent = c;
  };
  offenZeigen();
  paarOffen.querySelector('[data-raum-zurueck]').addEventListener('click', () => {
    const c = offenCode(); if (!c || gestartet) return;
    gestartet = true;
    const q = new URLSearchParams(location.search);
    q.set('raum', c); q.set('gruppe', 'gast');
    history.replaceState(null, '', location.pathname + '?' + String(q).replace(/=(&|$)/g, '$1') + location.hash);
    tafelZeigen(null);
    $('#hauptmenue .punkt[data-spiel]').click();
  });
  paarOffen.querySelector('[data-raum-aus]').addEventListener('click', () => {
    try { sessionStorage.removeItem(RAUM_OFFEN); sessionStorage.removeItem('ashveil.raumSeit'); } catch (e) { /* ohne Speicher */ }
    offenZeigen();
    paarNeu.querySelector('[data-raum-neu]').focus();
  });
  beiKnopf.addEventListener('click', beitreten);
  addEventListener('pagehide', raumVerlassen, nurHier);

  // Zurück aus dem Spiel: ohne die Einleitung (Zeichen und Menüpunkte gleich da); Konto und Held sind schon geklärt
  const szene = M.menueStarten({ los: () => { M.menueBeenden(); zumSpiel(); }, ohneIntro: zurueck });
  if (!zurueck) { const da = kontoEinstieg().then(() => { if (!los) feldzugZeigen(); }).catch(e => console.warn('Konto: Einstieg', e)); if (K?.sitzungGemerkt() && K.heldImBrowser()) { ankunft = da; da.then(() => { ankunft = null; }); } }
  else feldzugHolen();
  await szene;
  // Aus der Pause: „Klasse und Element wechseln“ (start.js)
  let wechseln = false; try { wechseln = sessionStorage.getItem('ashveil.wechsel') === '1'; sessionStorage.removeItem('ashveil.wechsel'); } catch (e) { /* ohne Speicher */ }
  if (wechseln) menueDa().then(() => heldErschaffen({ wechsel: true }));
  if (!zurueck) setTimeout(() => vorausLaden(weiter?.insel), 4000);
  else $('#hauptmenue .punkt[data-spiel]')?.focus({ preventScroll: true });
}
