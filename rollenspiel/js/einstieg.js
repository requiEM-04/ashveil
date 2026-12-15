// Einstieg: erst das Hauptmenü, „Feldzug beginnen“ startet das Testgelände.
// Mit ?ohnefang (automatische Prüfungen), ?direkt oder einem Einladelink (?raum=…) geht es gleich ins Spiel.
import './browser_tasten.js?v=n0.104';
const P = new URLSearchParams(location.search);
const $ = s => document.querySelector(s);
const RUHIG = 'ashveil.ruhig', GRAFIK = 'ashveil.grafik', ZEIT = 'ashveil.tageszeit';
// Profil (Name für das Spiel zu zweit): nur hier im Hauptmenü änderbar (Tafel „Profil“). Gleicher Speicher wie netz/konto.js.
const VOR = 'ashveil.' + (P.get('profil') ? P.get('profil') + '.' : ''), ICH = VOR + 'ich';
const nameOk = n => typeof n === 'string' && n.trim().length >= 2 && n.trim().length <= 16 && /^[A-Za-zÄÖÜäöüß0-9 _.-]+$/.test(n.trim());
// Tageszeit wie im Spiel (tageszeit.js): { stand: 'tag' | 'nacht', lauf: true | false }
const zeitLesen = () => { try { const d = JSON.parse(lies(ZEIT)); if (d && (d.stand === 'tag' || d.stand === 'nacht')) return { stand: d.stand, lauf: d.lauf !== false }; } catch (e) { /* leer */ } return { stand: 'tag', lauf: true }; };
const lies = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } };
// Schlägt das Laden des Spiels fehl (Datei kam nicht, etwa kurz nach einem Update), einmal von selbst neu laden,
// danach den Hinweis mit „Neu laden“ zeigen (Ladewächter in index.html). Ohne das blieb der Start bei „Starte …“ stehen.
const spiel = () => import('./start.js?v=n0.104').catch(e => {
  console.error('Spiel nicht geladen', e);
  let zuletzt = 0; try { zuletzt = +sessionStorage.getItem('ashveil.neuGeladen') || 0; } catch (x) { /* ohne Speicher */ }
  if (Date.now() - zuletzt > 120000) { try { sessionStorage.setItem('ashveil.neuGeladen', String(Date.now())); } catch (x) { /* ohne Speicher */ } location.reload(); return; }
  window.ladeHaengt?.('Das Spiel konnte nicht geladen werden.', true);
});
// Töne: gleiche Wahl wie in der Pause (ton_einstellung.js)
const tonModul = () => import('./ton_einstellung.js?v=n0.104');
// Blitze und Wackeln: gleiche Wahl wie in der Pause (ruhe.js)
const ruheModul = () => import('./ruhe.js?v=n0.104');

// Was das Spiel gleich braucht, schon während des Menüs in den Zwischenspeicher holen (nur laden, nicht auswerten)
const VORAUS = [
  '../../vendor/gpu/drei-gpu.js?v=r187', '../../vendor/gpu/rapier.js?v=0.21.0',
  '../../modelle/schmal/koerper/mann.glb', '../../modelle/schmal/kleidung/mann/wams2_m.glb', '../../modelle/schmal/kleidung/mann/hose2_m.glb', '../../modelle/schmal/kleidung/mann/stiefel2_m.glb', '../../modelle/schmal/kleidung/mann/guertel2_m.glb',
  '../../modelle/clips/angriffe_clips.glb', '../../modelle/clips/zauber_clips_v3.glb', '../../modelle/clips/fernkampf_clips.glb', '../../modelle/clips/nahkampf_clips.glb', '../../modelle/clips/nahkampf_clips_v2.glb', '../../modelle/clips/nahkampf_varianten.glb', '../../modelle/clips/bewegung_clips_v2.glb', '../../modelle/clips/bewegung_varianten.glb', '../../modelle/clips/buch_schicht.glb', '../../modelle/clips/pistole_clips_v3.glb', '../../modelle/clips/treffer_varianten.glb', '../../modelle/clips/nahkampf_kombo.glb', '../../modelle/clips/aufladen_v2.glb',
  '../../modelle/waffen/schwert.glb', '../../modelle/waffen/dampfhammer.glb', '../../modelle/waffen/pistole_v3.glb', '../../modelle/waffen/muskete.glb', '../../modelle/waffen/zauberbuch_v2.glb',
  '../../modelle/wald/baum_eiche.glb', '../../modelle/wald/baum_buche.glb', '../../modelle/wald/baum_tanne.glb', '../../modelle/wald/baum_tot.glb', '../../modelle/wald/wald_felsen.glb', '../../modelle/wald/wald_totholz.glb', '../../modelle/wald/wald_boden.glb',
];
function vorausLaden() {
  for (const u of VORAUS) { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = new URL(u, import.meta.url).href; document.head.appendChild(l); }
}

if (P.has('ohnefang') || P.has('direkt') || P.has('raum')) spiel();   // Einladelink: gleich ins Spiel
else menue();

async function menue() {
  const laden = $('#laden'), hm = $('#hauptmenue');
  laden.hidden = true;
  hm.hidden = false;
  let profilHeld = null;   // Held in 3D auf der Profil-Tafel (menue/profilheld.js), gibt beim Spielstart seinen Zeichner frei
  const zumSpiel = () => { profilHeld?.weg(); profilHeld = null; hm.remove(); document.body.classList.remove('menue-da', 'aufbruch', 'einstellungen-offen', 'ohne-webgl'); document.body.classList.add('vom-menue'); laden.hidden = false; spiel(); };
  let M;
  try { M = await import('../menue/menue.js?v=n0.104'); }
  catch (e) { console.error(e); zumSpiel(); return; }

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

  // Das Niemandsland: die Lore-Karte als eigene Seite (aus dem alten Spiel übernommen), kurz abblenden
  $('#hauptmenue .punkt[data-karte]').addEventListener('click', () => {
    document.body.style.transition = 'opacity .25s'; document.body.style.opacity = '0';
    setTimeout(() => location.assign('../karte.html'), 260);
  });
  addEventListener('pageshow', e => { if (e.persisted) document.body.style.opacity = ''; });

  // ---------- Tafeln (Einstellungen, Profil, Raum, Beitreten): stehen an der Stelle des Menüs, immer nur eine offen ----------
  const tafeln = [...document.querySelectorAll('#hauptmenue [data-tafel]')];
  const tafelVon = n => tafeln.find(t => t.dataset.tafel === n);
  let offen = null;
  // Passt die Tafel nicht unter das Logo (kleines Fenster, viele Zeilen), rückt sie so weit nach oben, dass „Zurück“ sichtbar bleibt
  const einpassen = t => {
    t.style.marginTop = '';
    const r = t.getBoundingClientRect(), ueber = r.bottom - (innerHeight - 12);
    if (ueber > 0) t.style.marginTop = -Math.max(0, Math.min(ueber, r.top - 12)) + 'px';
  };
  addEventListener('resize', () => { if (offen) einpassen(offen); });
  const tafelZeigen = (n, fokus = true) => {
    offen = n ? tafelVon(n) : null;
    for (const t of tafeln) t.hidden = t !== offen;
    document.body.classList.toggle('einstellungen-offen', !!offen);
    if (!offen) return;
    einpassen(offen);
    if (fokus) offen.querySelector('[data-code-feld], button.an, .wahl button, .zurueck')?.focus();
  };
  // Zurück und Esc schließen; im Raum heißt das: Raum verlassen
  for (const t of tafeln) t.querySelector('.zurueck')?.addEventListener('click', () => { if (t.dataset.tafel === 'raum') raumVerlassen(); tafelZeigen(null); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && offen) { if (offen.dataset.tafel === 'raum') raumVerlassen(); tafelZeigen(null); } });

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
    else if (art === 'zeit') schreib(ZEIT, JSON.stringify({ ...zeitLesen(), stand: b.dataset.wert }));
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
      const [{ KLASSEN, waffeTitel }, { ELEMENTE }] = await Promise.all([import('./kampf/klassen_daten.js?v=n0.104'), import('./kampf/elemente.js?v=n0.104')]);
      const h = JSON.parse(lies('ashveil.held') || 'null'), K = KLASSEN[h?.klasse];   // wie heldenwahl.heldLesen
      if (!K || K.test) return null;
      const waffe = K.waffen.includes(h.waffe) ? h.waffe : K.waffen[0];
      return { klasse: h.klasse, titel: K.titel, farbe: K.farbe, zeichen: K.zeichen, waffeName: waffe, waffe: waffeTitel(h.klasse, waffe), elementName: h.element, element: ELEMENTE[h.element]?.name || h.element };
    } catch (e) { console.warn('Profil: Held nicht lesbar', e); return null; }
  }
  async function profilZeigen() {
    const i = ichMitId();
    nameFeld.value = i.name || ''; nameFeld.classList.remove('falsch', 'gemerkt');
    import('./netz/konto.js?v=n0.104').then(({ codeVon }) => { profil.querySelector('[data-freundescode]').textContent = codeVon(i.id); }).catch(() => {});
    const bildEl = profil.querySelector('.held-bild img');
    let bild = null; try { bild = JSON.parse(lies(VOR + 'profilbild')); } catch (e) { /* keins */ }
    bildEl.hidden = !bild; if (bild) bildEl.src = bild;
    profil.querySelector('.held-bild').classList.toggle('mit-bild', !!bild);
    const h = await heldDaten();
    const karte = profil.querySelector('.held-karte');
    karte.style.setProperty('--k', h?.farbe || '#8e9b6c');
    profil.querySelector('.held-bild .zeichen').innerHTML = h?.zeichen || '';
    profil.querySelector('[data-held-titel]').textContent = h ? h.titel : 'Noch kein Held';
    profil.querySelector('[data-held-mehr]').textContent = h ? `${h.waffe} · ${h.element}` : 'Er entsteht beim ersten Feldzug.';
    if (offen === profil) einpassen(profil);
    profilHeldZeigen(h);
  }
  // Der Held in 3D: fest in Dreiviertel-Ansicht, Pose je Klasse und Waffe, Element als Licht und Teilchen (Ruhig: steht still); ohne Held eine Schattenfigur.
  // Lädt beim ersten Öffnen (die Dateien liegen durch VORAUS meist schon im Zwischenspeicher); geht etwas schief, bleibt Umriss bzw. Bild.
  async function profilHeldZeigen(h) {
    if (document.body.classList.contains('ohne-webgl')) return;
    try {
      const { ProfilHeld } = await import('../menue/profilheld.js?v=n0.104');
      profilHeld ||= new ProfilHeld(profil.querySelector('.held-bild'), { ruhig: () => M.ruhigIst(), pixel: lies(GRAFIK) === 'leicht' ? 1 : 2 });
      await profilHeld.zeigen(h ? { klasse: h.klasse, waffe: h.waffeName, element: h.elementName, farbe: h.farbe } : null);
    } catch (e) { console.warn('Profil: Held in 3D nicht da', e); }
  }
  $('#hauptmenue .punkt[data-profil]').addEventListener('click', () => { tafelZeigen('profil'); profilZeigen(); });
  // Schon beim Darüberfahren laden, dann steht der Held beim Klick meist schon
  for (const art of ['pointerenter', 'focus']) $('#hauptmenue .punkt[data-profil]').addEventListener(art, () => { if (!profilHeld) heldDaten().then(profilHeldZeigen); }, { once: true });

  // ---------- Raum: erzeugen (vierstelliger Code) oder beitreten, wer da ist, gemeinsam starten ----------
  const raumTafel = tafelVon('raum'), beiTafel = tafelVon('beitreten');
  const codeFeld = beiTafel.querySelector('[data-code-feld]'), beiKnopf = beiTafel.querySelector('[data-beitreten]'), meldung = beiTafel.querySelector('[data-raum-meldung]');
  const losKnopf = raumTafel.querySelector('[data-raum-los]');
  let wr = null, gestartet = false;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Profil im Raum: Name sofort, der Held kommt nach (seine Daten brauchen die Spielmodule)
  async function raumProfil() {
    const i = ichMitId(), { codeVon } = await import('./netz/konto.js?v=n0.104');
    return { id: i.id, name: i.name || 'Gast ' + codeVon(i.id).slice(0, 3), klasse: null, held: '' };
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
      : 'Du bist in der Gruppe. ' + (wr.ersteller?.name || 'Der Ersteller') + ' startet den Feldzug.';
    losKnopf.hidden = !ersteller;
    losKnopf.disabled = !mit;
    if (offen === raumTafel) einpassen(raumTafel);
  }
  // Start: Warteraum verlassen, das Spiel betritt den Raum wie über einen Einladelink (gleicher Code), mit dem Aufbruch des Menüs
  function raumStart() {
    if (!wr?.code || gestartet) return;
    gestartet = true;
    const q = new URLSearchParams(location.search);
    q.set('raum', wr.code); q.set('gruppe', wr.binErsteller ? 'ersteller' : 'gast');
    history.replaceState(null, '', location.pathname + '?' + q + location.hash);
    wr.verlassen(); wr = null;
    tafelZeigen(null);
    $('#hauptmenue .punkt[data-spiel]').click();
  }
  function raumVerlassen() { wr?.verlassen(); wr = null; }
  async function warteraum() {
    const { Warteraum } = await import('./netz/warteraum.js?v=n0.104');
    raumVerlassen();
    wr = new Warteraum(await raumProfil(), {
      beiAenderung: raumAnzeigen,
      beiStart: raumStart,
      beiEnde: grund => { raumVerlassen(); suche++; codeFeld.value = ''; beiKnopf.disabled = true; meldung.textContent = grund === 'voll' ? 'Der Raum ist schon voll.' : 'Der Ersteller hat den Raum geschlossen.'; tafelZeigen('beitreten'); },
    });
    return wr;
  }
  // Module schon beim Überfahren holen, dann geht Erzeugen und Beitreten ohne Wartezeit
  const raumVorladen = () => { import('./netz/warteraum.js?v=n0.104').catch(() => {}); import('./netz/konto.js?v=n0.104').catch(() => {}); };
  for (const k of document.querySelectorAll('#hauptmenue .paar .punkt')) { k.addEventListener('pointerenter', raumVorladen, { once: true }); k.addEventListener('focus', raumVorladen, { once: true }); }
  $('#hauptmenue .punkt[data-raum-neu]').addEventListener('click', async () => {
    tafelZeigen('raum'); raumVerlassen(); raumAnzeigen();
    const w = await warteraum();
    await w.erzeugen();
    if (wr === w) { raumAnzeigen(); heldNachreichen(w); }
  });
  losKnopf.addEventListener('click', () => { if (wr?.starten()) setTimeout(raumStart, 250); });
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
  addEventListener('pagehide', raumVerlassen);

  await M.menueStarten({ los: () => { M.menueBeenden(); zumSpiel(); } });
  setTimeout(vorausLaden, 4000);
}
