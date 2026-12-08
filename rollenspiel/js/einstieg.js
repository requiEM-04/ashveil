// Einstieg: erst das Hauptmenü, „Feldzug beginnen“ startet das Testgelände.
// Mit ?ohnefang (automatische Prüfungen), ?direkt oder einem Einladelink (?raum=…) geht es gleich ins Spiel.
const P = new URLSearchParams(location.search);
const $ = s => document.querySelector(s);
const RUHIG = 'ashveil.ruhig', GRAFIK = 'ashveil.grafik', ZEIT = 'ashveil.tageszeit';
// Profil (Name für das Spiel zu zweit): nur hier im Hauptmenü änderbar. Gleicher Speicher wie netz/konto.js.
const ICH = 'ashveil.' + (P.get('profil') ? P.get('profil') + '.' : '') + 'ich';
const nameOk = n => typeof n === 'string' && n.trim().length >= 2 && n.trim().length <= 16 && /^[A-Za-zÄÖÜäöüß0-9 _.-]+$/.test(n.trim());
// Tageszeit wie im Spiel (tageszeit.js): { stand: 'tag' | 'nacht', lauf: true | false }
const zeitLesen = () => { try { const d = JSON.parse(lies(ZEIT)); if (d && (d.stand === 'tag' || d.stand === 'nacht')) return { stand: d.stand, lauf: d.lauf !== false }; } catch (e) { /* leer */ } return { stand: 'tag', lauf: true }; };
const lies = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ohne Speicher */ } };
const spiel = () => import('./start.js?v=n0.27');
// Töne: gleiche Wahl wie in der Pause (ton_einstellung.js)
const tonModul = () => import('./ton_einstellung.js?v=n0.27');
// Blitze und Wackeln: gleiche Wahl wie in der Pause (ruhe.js)
const ruheModul = () => import('./ruhe.js?v=n0.27');

// Was das Spiel gleich braucht, schon während des Menüs in den Zwischenspeicher holen (nur laden, nicht auswerten)
const VORAUS = [
  '../../vendor/gpu/drei-gpu.js?v=r187', '../../vendor/gpu/rapier.js?v=0.21.0',
  '../../modelle/schmal/koerper/mann.glb', '../../modelle/schmal/kleidung/mann/wams2_m.glb', '../../modelle/schmal/kleidung/mann/hose2_m.glb', '../../modelle/schmal/kleidung/mann/stiefel2_m.glb', '../../modelle/schmal/kleidung/mann/guertel2_m.glb',
  '../../modelle/clips/angriffe_clips.glb', '../../modelle/clips/zauber_clips_v2.glb', '../../modelle/clips/fernkampf_clips.glb', '../../modelle/clips/nahkampf_clips.glb', '../../modelle/clips/nahkampf_clips_v2.glb', '../../modelle/clips/nahkampf_varianten.glb', '../../modelle/clips/bewegung_clips_v2.glb', '../../modelle/clips/bewegung_varianten.glb', '../../modelle/clips/buch_schicht.glb', '../../modelle/clips/pistole_clips_v2.glb', '../../modelle/clips/treffer_varianten.glb',
  '../../modelle/waffen/schwert.glb', '../../modelle/waffen/dampfhammer.glb', '../../modelle/waffen/pistole.glb', '../../modelle/waffen/muskete.glb', '../../modelle/waffen/zauberbuch_v2.glb',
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
  const zumSpiel = () => { hm.remove(); document.body.classList.remove('menue-da', 'aufbruch', 'einstellungen-offen', 'ohne-webgl'); document.body.classList.add('vom-menue'); laden.hidden = false; spiel(); };
  let M;
  try { M = await import('../menue/menue.js?v=n0.27'); }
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

  // Einstellungen: Grafikstufe, Tageszeit und Töne (gelten im Spiel) und Bewegung (Ruhig)
  const tafel = $('#hauptmenue .einstellungen');
  const zeigen = () => {
    const g = lies(GRAFIK) || 'mittel', r = M.ruhigIst() ? 'an' : 'aus';
    for (const b of tafel.querySelectorAll('[data-wahl="grafik"] button')) b.classList.toggle('an', b.dataset.wert === g);
    for (const b of tafel.querySelectorAll('[data-wahl="ruhig"] button')) b.classList.toggle('an', b.dataset.wert === r);
    const z = zeitLesen();
    for (const b of tafel.querySelectorAll('[data-wahl="zeit"] button')) b.classList.toggle('an', b.dataset.wert === z.stand);
    for (const b of tafel.querySelectorAll('[data-wahl="lauf"] button')) b.classList.toggle('an', (b.dataset.wert === 'an') === z.lauf);
    tonModul().then(t => { const w = t.tonLesen(); for (const b of tafel.querySelectorAll('[data-wahl="ton"] button')) b.classList.toggle('an', b.dataset.wert === w); }).catch(() => {});
    ruheModul().then(r => { for (const art of ['blitze', 'wackeln']) { const w = r.ruheLesen(art); for (const b of tafel.querySelectorAll(`[data-wahl="${art}"] button`)) b.classList.toggle('an', b.dataset.wert === w); } }).catch(() => {});
  };
  // Name: beim Verlassen des Feldes oder mit Enter merken (die Nummer des Gasts bleibt)
  const nameFeld = tafel.querySelector('.name');
  const ich = () => { try { return JSON.parse(lies(ICH)) || {}; } catch (e) { return {}; } };
  nameFeld.value = ich().name || '';
  const nameMerken = () => {
    const n = nameFeld.value.trim(), alt = ich();
    nameFeld.classList.remove('falsch', 'gemerkt');
    if (n === (alt.name || '')) return;
    if (!nameOk(n)) { nameFeld.classList.add('falsch'); nameFeld.title = '2 bis 16 Zeichen: Buchstaben, Ziffern, Leerzeichen, _ . -'; return; }
    nameFeld.title = '';
    schreib(ICH, JSON.stringify({ ...alt, id: alt.id || crypto.randomUUID(), name: n }));
    nameFeld.classList.add('gemerkt');
  };
  nameFeld.addEventListener('change', nameMerken);
  nameFeld.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') nameFeld.blur(); if (e.key === 'Escape') { nameFeld.value = ich().name || ''; nameFeld.blur(); } });
  // Passt die Tafel nicht unter das Logo (kleines Fenster, viele Zeilen), rückt sie so weit nach oben, dass „Zurück“ sichtbar bleibt
  const einpassen = () => {
    tafel.style.marginTop = '';
    const r = tafel.getBoundingClientRect(), ueber = r.bottom - (innerHeight - 12);
    if (ueber > 0) tafel.style.marginTop = -Math.max(0, Math.min(ueber, r.top - 12)) + 'px';
  };
  addEventListener('resize', () => { if (!tafel.hidden) einpassen(); });
  const offen = an => { tafel.hidden = !an; document.body.classList.toggle('einstellungen-offen', an); if (an) { zeigen(); einpassen(); tafel.querySelector('button.an, button')?.focus(); } };
  $('#hauptmenue .punkt[data-einstellungen]').addEventListener('click', () => offen(true));
  tafel.querySelector('.zurueck').addEventListener('click', () => offen(false));
  addEventListener('keydown', e => { if (e.key === 'Escape' && !tafel.hidden) offen(false); });
  tafel.addEventListener('click', e => {
    const b = e.target.closest('.wahl button'); if (!b) return;
    const art = b.parentElement.dataset.wahl;
    if (art === 'grafik') schreib(GRAFIK, b.dataset.wert);
    else if (art === 'zeit') schreib(ZEIT, JSON.stringify({ ...zeitLesen(), stand: b.dataset.wert }));
    else if (art === 'lauf') schreib(ZEIT, JSON.stringify({ ...zeitLesen(), lauf: b.dataset.wert === 'an' }));
    else if (art === 'blitze' || art === 'wackeln') { const w = b.dataset.wert; ruheModul().then(r => { r.ruheSetzen(art, w); zeigen(); }).catch(() => {}); return; }
    else if (art === 'ton') { const w = b.dataset.wert; tonModul().then(t => { t.tonMerken(w); t.tonAnwenden(w); zeigen(); }).catch(() => {}); return; }
    else { schreib(RUHIG, b.dataset.wert); M.ruhigSetzen(b.dataset.wert === 'an'); }
    zeigen();
  });

  await M.menueStarten({ los: () => { M.menueBeenden(); zumSpiel(); } });
  setTimeout(vorausLaden, 4000);
}
