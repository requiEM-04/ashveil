// Spielen mit dem Controller (Xbox, PlayStation und alles, was der Browser als „standard“ meldet), am PC und am Handy.
// Im Spiel setzt er dieselben Tasten wie Tastatur und Maus (Eingabe), der linke Stick die stufenlose Richtung wie der Daumenstick (touch.js).
// Überall sonst (Hauptmenü, Erschaffung, Gespräche, Tafeln, Pause) wandert ein goldener Rahmen mit Steuerkreuz oder linkem Stick über alles,
// was man anklicken kann: A drückt, B geht zurück, LB und RB blättern in Reitern, der rechte Stick rollt. Neue Tafeln brauchen dafür nichts,
// solange ihre Knöpfe echte <button>, <a>, <input> oder role="button" sind.
// Wer zuletzt etwas getan hat, bestimmt: body.pad steht, solange der Controller führt, und die Tastenschilder (<kbd>) zeigen seine Knöpfe.
// Der Browser fängt die Maus nur nach Klick oder Taste. Mit dem Controller spielt man darum ohne Fang (eingabe.padFangen).
// Dieses Modul lädt schon im Hauptmenü und bleibt über alle Inseln: nichts aus dem Spiel importieren, start.js meldet sich mit verbinden().
import { zurueck } from './browser_tasten.js?v=n0.136';
import { zielhilfe } from './zielhilfe.js?v=n0.136';

export const PAD = { an: false, da: false, art: 'xbox', spiel: null, blick: 'normal', hilfe: 'an', ruettelt: 'an', verbinden, worte, sticks: null };

const TOT = 0.17, TOT_BLICK = 0.12;                       // tote Zone der Sticks
const BLICK = { langsam: 2.0, normal: 2.9, schnell: 4.0 };  // rad/s bei vollem Ausschlag
const K = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, SICHT: 8, MENUE: 9, L3: 10, R3: 11, HOCH: 12, RUNTER: 13, LINKS: 14, RECHTS: 15 };
const lies = (k, d) => { try { return localStorage.getItem('ashveil.pad.' + k) || d; } catch (e) { return d; } };
const merke = (k, v) => { try { localStorage.setItem('ashveil.pad.' + k, v); } catch (e) { /* ohne Speicher */ } };
for (const [feld, name, erlaubt] of [['blick', 'blick', Object.keys(BLICK)], ['hilfe', 'zielhilfe', ['an', 'aus']], ['ruettelt', 'ruetteln', ['an', 'aus']]]) { const w = lies(name, PAD[feld]); if (erlaubt.includes(w)) PAD[feld] = w; }

// ---------- Schilder ----------
const kreuz = i => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 1.500h5v6h6v5h-6v6h-5v-6h-6v-5h6z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="${['M8.5 2.500h3v5h-3z', 'M8.5 12.500h3v5h-3z', 'M2.5 8.500h5v3h-5z', 'M12.5 8.500h5v3h-5z'][i]}" fill="currentColor"/></svg>`;
const form = d => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
const PS = { A: form('M4.5 4.500l11 11M15.5 4.500l-11 11'), B: form('M16 10a6 6 0 1 1-12 0a6 6 0 1 1 12 0z'), X: form('M4.5 4.500h11v11h-11z'), Y: form('M10 3.500l7 12.500h-14z'), LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', MENUE: 'Options', SICHT: 'Create' };
const XB = { MENUE: 'Menü', SICHT: 'Ansicht' };
const WORT_PS = { A: 'Kreuz', B: 'Kreis', X: 'Quadrat', Y: 'Dreieck' };
export const schild = k => k === 'HOCH' ? kreuz(0) : k === 'RUNTER' ? kreuz(1) : k === 'LINKS' ? kreuz(2) : k === 'RECHTS' ? kreuz(3) : (PAD.art === 'ps' ? PS : XB)[k] || k;
const wort = k => ({ HOCH: 'Steuerkreuz oben', RECHTS: 'Steuerkreuz rechts' })[k] || (PAD.art === 'ps' ? WORT_PS[k] || PS[k] : k);
// Taste auf der Tastatur → Knopf am Controller
const VON = { Q: 'LB', E: 'RB', R: 'X', F: 'Y', G: 'X', 1: 'HOCH', I: 'RECHTS', P: 'LINKS', J: 'SICHT', Esc: 'B' };
// Sätze, die Tasten nennen („Taste I“, „linke Maus“), für den Controller umschreiben
function worte(t) {
  if (!PAD.an || !t) return t;
  return t.replace(/\bTaste ([A-Z1])\b/g, (g, c) => VON[c] ? wort(VON[c]) : g).replace(/[Ll]inke Maus/g, wort('RT')).replace(/[Rr]echte Maus/g, wort('LT')).replace(/\boder F\b/g, 'oder ' + wort('Y'));
}
// Alle <kbd> und die Zeile „Leertaste“ tauschen; was später dazukommt, sieht der Beobachter. Die Liste unter Pause, Steuerung bleibt (sie hat eine eigene)
const OHNE = '.tastenliste, #tasten, .gs-antwort, .padliste';
const tauschen = (wurzel = document) => {
  const l = [...wurzel.querySelectorAll?.('kbd, .gs-weiter, .sl-weiter') || []]; if (wurzel.matches?.('kbd, .gs-weiter, .sl-weiter')) l.push(wurzel);
  for (const e of l) {
    if (e.closest(OHNE)) continue;
    const war = e.dataset.taste ?? e.textContent.trim(), neu = e.tagName === 'KBD' ? VON[war] : war === 'Leertaste' ? 'A' : null; if (!neu) continue;
    e.dataset.taste = war; const html = PAD.an ? schild(neu) : war; if (e.dataset.zeigt !== html) { e.dataset.zeigt = html; e.innerHTML = html; }
  }
};
const beobachter = new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.nodeType === 1 && n.tagName !== 'svg') tauschen(n); });
// Liste unter Pause, Steuerung und die Zeile zu Beginn
const LISTE = [['LS', 'laufen'], ['L3', 'rennen ein und aus (linken Stick drücken)'], ['RS', 'umsehen'], ['A', 'springen, in der Luft noch einmal'], ['B', 'rutschen aus dem Lauf, in der Luft: Dash nach vorn'],
  ['RT', 'angreifen, halten und loslassen: starker Schlag'], ['LT', 'zielen'], ['LB RB X', 'Fähigkeiten'], ['Y', 'Ulti, lädt sich durch Schaden'], ['X', 'ansprechen, ansehen, wenn das Schild dafür erscheint'],
  ['HOCH', 'Heiltrank'], ['RECHTS', 'Talente und Ausrüstung'], ['LINKS', 'Fotomodus'], ['SICHT', 'Tagebuch'], ['R3', 'Kamera näher oder weiter weg (rechten Stick drücken)'], ['MENUE', 'Pause']];
const sch = k => k.split(' ').map(x => `<kbd>${x === 'LS' ? 'L' : x === 'RS' ? 'R' : schild(x)}</kbd>`).join('');
const listen = () => {
  const s = document.querySelector('#pause [data-reiter-inhalt="steuerung"]'), t = document.getElementById('tasten');
  if (s) { let l = s.querySelector('.padliste'); if (!l) { l = document.createElement('dl'); l.className = 'padliste'; s.querySelector('h2').after(l); } l.innerHTML = LISTE.map(([k, w]) => `<dt>${sch(k)}</dt><dd>${w}</dd>`).join(''); }
  if (t) { t.querySelectorAll('.p').forEach(e => e.remove()); t.insertAdjacentHTML('beforeend', [['LS', 'Laufen'], ['L3', 'Rennen'], ['A', 'Springen'], ['B', 'Rutschen'], ['RT', 'Angriff'], ['MENUE', 'Pause']].map(([k, w]) => `<span class="p">${sch(k)}${w}</span>`).join('')); }
};

// ---------- Wer führt gerade: Controller oder Maus, Tasten, Finger ----------
function fuehren(an) {
  if (PAD.an === an) return; PAD.an = an;
  if (an) { listen(); beobachter.observe(document.body, { childList: true, subtree: true }); } else { beobachter.disconnect(); rahmen.hidden = true; ziel = null; }
  document.body.classList.toggle('pad', an); document.documentElement.dataset.pad = PAD.art; tauschen();
}
const andere = e => {
  if (!PAD.an || !e.isTrusted) return; const E = PAD.spiel?.eingabe;
  if (e.type === 'mousemove' && (E?.pad || Math.abs(e.movementX) + Math.abs(e.movementY) < 4)) return;   // im Spiel ohne Fang zählt erst ein Klick oder eine Taste
  fuehren(false); E?.padLassen();
};
for (const t of ['mousemove', 'mousedown', 'keydown', 'touchstart']) addEventListener(t, andere, { capture: true, passive: true });

// ---------- Rahmen in Menüs und Tafeln ----------
const rahmen = document.createElement('div'); rahmen.id = 'padRahmen'; rahmen.hidden = true; rahmen.setAttribute('aria-hidden', 'true');
let ziel = null;
const WAHL = 'button, a[href], input, select, textarea, [role="button"], [role="tab"], .gs-antwort';
const rollt = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/auto|scroll/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 2) return p; } return null; };
const trifft = (e, x, y) => { const o = document.elementFromPoint(x, y); return !!o && (o === e || e.contains(o) || o.contains(e) && o.closest(WAHL) === e); };
// Erreichbar heißt: sichtbar und von nichts verdeckt. Was nur aus seiner Rollfläche hinausragt, zählt mit, solange die Fläche selbst obenauf liegt
function erreichbar(e) {
  if (e.disabled || e.type === 'hidden' || e.tabIndex < 0 && !e.matches('button, .gs-antwort') || !e.getClientRects().length) return null;
  const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return null;
  const s = getComputedStyle(e); if (s.visibility !== 'visible' || s.pointerEvents === 'none' || +s.opacity < 0.05) return null;
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (x > 0 && y > 0 && x < innerWidth && y < innerHeight && (trifft(e, x, y) || trifft(e, r.left + 6, r.top + 6))) return r;
  const p = rollt(e); if (!p) return null; const q = p.getBoundingClientRect();
  if (y >= q.top && y <= q.bottom && x >= q.left && x <= q.right) return null;   // liegt im Ausschnitt und ist verdeckt
  const o = document.elementFromPoint(Math.min(innerWidth - 2, Math.max(1, q.left + q.width / 2)), Math.min(innerHeight - 2, Math.max(1, q.top + q.height / 2)));
  return o && (p === o || p.contains(o)) ? r : null;
}
const alle = () => [...document.querySelectorAll(WAHL)].map(e => [e, erreichbar(e)]).filter(x => x[1]);
let fokusWar = null; const wege = [];   // zuletzt besuchte Stellen: geht eine Tafel zu, steht der Rahmen wieder dort, wo man sie geöffnet hat
function setzen(e) {
  if (e && e !== ziel) { wege.push(e); if (wege.length > 12) wege.shift(); }
  ziel = e; if (!e) { rahmen.hidden = true; return; }
  e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (!e.matches('input:not([type="range"]), textarea')) e.focus({ preventScroll: true }); legen();
}
function legen() {
  if (!ziel) return; const r = ziel.getBoundingClientRect(), s = rahmen.style, z = [r.left - 3, r.top - 3, r.width + 6, r.height + 6].map(x => Math.round(x));
  if (!rahmen.isConnected) document.body.append(rahmen);
  s.transform = `translate(${z[0]}px, ${z[1]}px)`; s.width = z[2] + 'px'; s.height = z[3] + 'px'; rahmen.hidden = false;
}
// Wo der Rahmen zuerst steht: Hauptknopf, sonst was gerade gewählt ist, sonst oben links
let wunsch = null;   // Auswahl für das nächste Mal, etwa nach dem Öffnen des Tagebuchs
const anfang = l => { const w = wunsch && l.find(([e]) => e.matches(wunsch)); wunsch = null; return w ? w[0] : anfang_(l); };
const anfang_ = l => (l.find(([e]) => e.matches('.haupt, .au-haupt')) || l.find(([e]) => e.matches('.an, [aria-selected="true"]')) || [...l].sort((a, b) => a[1].top - b[1].top || a[1].left - b[1].left)[0])?.[0] || null;
const naechstes = (l, dx, dy) => {
  const a = ziel.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, wert = 1e9;
  for (const [e, r] of l) {
    if (e === ziel) continue; const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const vor = dx ? (dx > 0 ? r.left - a.right : a.left - r.right) : dy > 0 ? r.top - a.bottom : a.top - r.bottom;   // Abstand der Kanten in Richtung
    if ((dx ? (x - ax) * dx : (y - ay) * dy) < 3 || vor < -Math.min(dx ? a.width : a.height, dx ? r.width : r.height) * 0.5) continue;
    const quer = dx ? Math.max(0, r.top - a.bottom, a.top - r.bottom) : Math.max(0, r.left - a.right, a.left - r.right), mitte = dx ? Math.abs(y - ay) : Math.abs(x - ax);
    const w = Math.max(0, vor) + quer * 3 + mitte * 0.25; if (w < wert) { wert = w; best = e; }
  }
  // Von den Punkten der Pause hinüber in ihre Tafel: oben anfangen, nicht bei dem, was zufällig auf gleicher Höhe liegt
  const t = best?.closest('.pause-tafel'); return t && !t.contains(ziel) ? l.find(([e]) => t.contains(e))[0] : best;
};
const taste = (code, art = 'keydown', key = code) => { const e = new KeyboardEvent(art, { code, key, bubbles: true, cancelable: true }); (document.activeElement && document.activeElement !== document.body ? document.activeElement : window).dispatchEvent(e); return e.defaultPrevented; };
function bewegen(dx, dy) {
  if (ziel?.matches('input[type="range"]') && dx) { const s = +ziel.step || 1; ziel.value = +ziel.value + dx * Math.max(s, (ziel.max - ziel.min) / 20); for (const t of ['input', 'change']) ziel.dispatchEvent(new Event(t, { bubbles: true })); return; }
  const l = alle(); if (!ziel || !l.some(x => x[0] === ziel)) { setzen(anfang(l)); return; }
  const n = naechstes(l, dx, dy); if (n) setzen(n); else if (dy) rollt(ziel)?.scrollBy({ top: dy * 90 });
}
// Reiter: Heldentafel, Tagebuch, sonst die Punkte der Pause
function blaettern(d) {
  for (const q of ['#heldtafel .ht-reiter', '#pause .pause-menue']) {
    const l = [...document.querySelectorAll(q + ' :is(button, [role="tab"])')].filter(e => e.getClientRects().length && (e.dataset.reiter || !e.closest('#pause')) && erreichbar(e)); if (l.length < 2) continue;
    const i = l.findIndex(e => e.matches('.an, [aria-selected="true"]')), n = l[(i + d + l.length) % l.length]; n.click(); setTimeout(() => { if (PAD.an) setzen(n.isConnected ? n : anfang(alle())); }, 30); return;
  }
}

// ---------- Abfragen je Bild ----------
const war = new Array(17).fill(false); let uhr = 0, zuletzt = 0, halteT = 0, halteR = null, rennt = false, blickT = 0, wackel = 0, leben = null, stickLief = false, imMenue = null, suche = 0, kampf = 0;
const los = new Set();   // Tasten, die der Controller gerade hält
const stick = (x, y, tot) => { const d = Math.hypot(x, y); if (d < tot) return null; const m = Math.min(1, (d - tot) / (0.96 - tot)); return { x: x / d * m, y: y / d * m, m }; };
const ruetteln = (gp, stark, schwach, ms) => { if (PAD.ruettelt === 'an') gp.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, stark), weakMagnitude: Math.min(1, schwach) })?.catch?.(() => {}); };

function bild(z) {
  uhr = 0; const gp = [...navigator.getGamepads?.() || []].find(g => g?.connected && (g.mapping === 'standard' || g.buttons.length >= 12)); if (!gp) { if (PAD.da) getrennt(); return; }
  uhr = requestAnimationFrame(bild);
  const dt = Math.min(0.1, (z - zuletzt) / 1000 || 0); zuletzt = z;
  const neu = [], weg = [];
  for (let i = 0; i < 17; i++) { const b = gp.buttons[i], v = b ? Math.max(b.value, b.pressed ? 1 : 0) : 0, an = v > (war[i] ? 0.2 : 0.4); if (an && !war[i]) neu.push(i); else if (!an && war[i]) weg.push(i); war[i] = an; }
  const L = stick(gp.axes[0] || 0, gp.axes[1] || 0, TOT), R = stick(gp.axes[2] || 0, gp.axes[3] || 0, TOT_BLICK);
  const geweckt = !PAD.an; if (!PAD.an) { if (!neu.length && !(L?.m > 0.4) && !(R?.m > 0.4)) return; PAD.art = /054c|dualshock|dualsense|playstation|^wireless controller/i.test(gp.id) ? 'ps' : 'xbox'; fuehren(true); }
  if (!document.body.classList.contains('pad')) { document.body.classList.add('pad'); listen(); tauschen(); }   // neue Insel: der Abbau setzt die Klassen zurück (durchgang.js)
  const S = PAD.spiel, spielt = !!S?.eingabe.gefangen, film = document.body.classList.contains('im-schluss') || document.body.classList.contains('auftakt');
  if (spielt && !film) { if (imMenue !== false) { imMenue = false; rahmen.hidden = true; ziel = null; leben = null; } spielen(gp, S, dt, neu, weg, L, R); return; }
  if (imMenue !== true) { imMenue = true; allesLos(S); halteR = null; }
  // Der erste Druck holt in Menüs nur den Rahmen hervor, sonst löste er blind den Hauptknopf aus
  menue(dt, geweckt && !film && document.getElementById('klickHinweis')?.hidden !== false ? [] : neu, weg, L, R, film);
}

function allesLos(S) {
  const E = S?.eingabe; rennt = false; if (!E) return; for (const c of los) E.loslassen(c); los.clear(); if (stickLief) { stickLief = false; E.stick = null; for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) E.unten.delete(c); }
}
// Im Spiel: Knöpfe halten Tasten, Sticks laufen und drehen
function spielen(gp, S, dt, neu, weg, L, R) {
  const E = S.eingabe, halte = (i, c) => { if (neu.includes(i)) { E.druecken(c); los.add(c); } if (weg.includes(i) && los.delete(c)) E.loslassen(c); };
  halte(K.A, 'Space'); halte(K.RT, 'Maus0'); halte(K.LT, 'Maus2');
  for (const i of neu) {
    if (i === K.B) E.tippen(S.steuerung.amBoden ? 'KeyC' : 'ShiftLeft');
    else if (i === K.X) E.tippen(S.ansprechen?.jetzt ? 'KeyG' : 'KeyR');
    else if (i === K.MENUE) { allesLos(S); E.loesen(); return; }
    else if (i === K.SICHT) { allesLos(S); wunsch = '.tb-seiten .an, .pause-menue [data-reiter="tagebuch"]'; taste('KeyJ', 'keydown', 'j'); return; }
    else if (i === K.L3) rennt = !rennt;
    else if (i === K.R3) { const z = S.kam.zoom; S.kam.zoom = z < 0.9 ? 1 : z < 1.3 ? 1.6 : 0.7; }
    else { const c = { [K.LB]: 'KeyQ', [K.RB]: 'KeyE', [K.Y]: 'KeyF', [K.HOCH]: 'Digit1', [K.RECHTS]: 'KeyI', [K.LINKS]: 'KeyP' }[i]; if (c) E.tippen(c); }
    if ([K.LB, K.RB, K.X, K.Y, K.RT].includes(i)) kampf = 0.6;
  }
  // Laufen: halb hinausgeschoben geht er langsamer. Rennen schaltet der gedrückte Stick, loslassen beendet es
  if (L) {
    E.stick = { x: L.x, y: L.y }; stickLief = true;
    for (const [c, an] of [['KeyW', L.y < -0.38], ['KeyS', L.y > 0.38], ['KeyA', L.x < -0.38], ['KeyD', L.x > 0.38], ['ShiftLeft', rennt]]) if (an) E.unten.add(c); else E.unten.delete(c);
  } else { rennt = false; if (stickLief) { stickLief = false; E.stick = null; for (const c of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) E.unten.delete(c); } }
  // Umsehen: sanft in der Mitte, am Anschlag nach einem Augenblick schneller; beim Zielen ruhiger. Gerechnet in Mausweg, damit Kamera und Zielhilfe der Muskete gleich bleiben
  if (R) {
    blickT = R.m > 0.92 ? blickT + dt : 0; const zielt = E.taste('Maus2'), v = BLICK[PAD.blick] * (0.25 + 0.75 * R.m) * (zielt ? 0.55 : 1 + 0.5 * Math.min(1, Math.max(0, blickT - 0.25) / 0.35)) * dt / (0.0021 * (S.W.maus || 1));
    E.dx += R.x * v; E.dy += R.y * v * 0.62;
  } else blickT = 0;
  kampf = Math.max(0, kampf - dt); if (E.taste('Maus0')) kampf = 0.35;
  if (!S.kam.kino && PAD.hilfe === 'an' && (kampf > 0 || E.taste('Maus2'))) zielhilfe(S, dt, !!R);
  // Rütteln: Treffer am Helden kräftig, sonst mit dem Bildwackeln (Einschläge, schwere Hiebe, Ulti)
  const Z = S.zustand, w = S.kam.wackeln || 0;
  if (leben != null && Z.leben + (Z.schild || 0) < leben - 0.5) ruetteln(gp, 0.35 + (leben - Z.leben - (Z.schild || 0)) / 40, 0.5, 190); else if (w > wackel + 1.5) ruetteln(gp, w / 16, w / 9, 60 + w * 9);
  leben = Z.leben + (Z.schild || 0); wackel = w;
}
function menue(dt, neu, weg, L, R, film) {
  if (PAD.sticks) { PAD.sticks({ L, R, lt: war[K.LT] ? 1 : 0, rt: war[K.RT] ? 1 : 0, dt }); L = R = null; }   // Fotomodus: die Sticks führen die Kamera
  // Filme, Auftakt, Landkarte: dort hören die Seiten selbst auf Pfeile, Enter und Esc (auch Enter halten)
  const r = war[K.HOCH] || L?.y < -0.6 ? 'hoch' : war[K.RUNTER] || L?.y > 0.6 ? 'runter' : war[K.LINKS] || L?.x < -0.6 ? 'links' : war[K.RECHTS] || L?.x > 0.6 ? 'rechts' : null;
  let schritt = false; if (r !== halteR) { halteR = r; halteT = 0.36; schritt = !!r; } else if (r && (halteT -= dt) <= 0) { halteT = 0.12; schritt = true; }
  if (film) {
    rahmen.hidden = true; ziel = null;
    if (schritt) { const c = { hoch: 'ArrowUp', runter: 'ArrowDown', links: 'ArrowLeft', rechts: 'ArrowRight' }[r]; taste(c); }
    if (neu.includes(K.A)) taste('Enter'); if (weg.includes(K.A)) taste('Enter', 'keyup'); if (neu.includes(K.B)) taste('Escape'); return;
  }
  if (schritt) bewegen(r === 'links' ? -1 : r === 'rechts' ? 1 : 0, r === 'hoch' ? -1 : r === 'runter' ? 1 : 0);
  if (R) { const p = ziel && rollt(ziel) || [...document.querySelectorAll('.pause-tafel, .ht-seite, .spieltafel')].find(e => e.getClientRects().length && e.scrollHeight > e.clientHeight + 2); p?.scrollBy({ top: R.y * 900 * dt }); }
  for (const i of neu) {
    if (i === K.A) druecken(); else if (i === K.B) zurueck(); else if (i === K.LB || i === K.RB) blaettern(i === K.LB ? -1 : 1);
    else if (i === K.MENUE && PAD.spiel && !document.querySelector('#pause')?.hidden) PAD.spiel.eingabe.fangen();
    else if (i === K.SICHT && PAD.spiel) taste('KeyJ', 'keydown', 'j');
    else if (i === K.X && document.getElementById('klickHinweis')?.hidden === false) PAD.spiel?.eingabe.fangen();
  }
  // Steht der Rahmen noch richtig? Tafeln wechseln, Knöpfe verschwinden (viermal je Sekunde neu suchen, sonst nur nachführen)
  const f = document.activeElement; if (f !== fokusWar) { fokusWar = f; if (f && f !== ziel && f.matches(WAHL) && erreichbar(f)) ziel = f; }   // setzt die Seite selbst den Fokus (neue Tafel), geht der Rahmen mit
  if ((suche -= dt) <= 0) { suche = 0.25; if (!ziel || !ziel.isConnected || !erreichbar(ziel)) { const l = alle(), id = ziel?.dataset.id, gleich = id && l.find(x => x[0].dataset.id === id)?.[0]; const n = gleich || (wunsch ? null : [...wege].reverse().find(e => l.some(x => x[0] === e))) || anfang(l); if (n) { ziel = n; n.focus?.({ preventScroll: true }); } else { ziel = null; rahmen.hidden = true; } } }
  if (ziel) legen();
}
function druecken() {
  const h = document.getElementById('klickHinweis'); if (h && !h.hidden && PAD.spiel) { PAD.spiel.eingabe.fangen(); return; }   // „Klicke ins Bild“
  if (!ziel || !ziel.isConnected || !erreichbar(ziel)) { const l = alle(); if (!l.length) { taste('Enter'); return; } setzen(anfang(l)); }
  const t = ziel; if (t.matches('input:not([type="range"]), textarea')) { t.focus(); return; } t.click(); suche = 0;
}
function getrennt() {
  PAD.da = false; war.fill(false); allesLos(PAD.spiel); const E = PAD.spiel?.eingabe; if (PAD.an && E?.pad) E.loesen(); fuehren(false); document.body.classList.remove('pad-da');
}
const verbunden = () => { PAD.da = true; document.body.classList.add('pad-da'); if (!uhr) { zuletzt = performance.now(); uhr = requestAnimationFrame(bild); } };
addEventListener('gamepadconnected', verbunden);
if ([...navigator.getGamepads?.() || []].some(Boolean)) verbunden();

// start.js je Insel: das laufende Spiel. Zeilen in den Einstellungen wie beim Handy (touch.js)
function verbinden(s) {
  PAD.spiel = s; leben = null; imMenue = null; s.eingabe.mitPad = () => PAD.an; if (PAD.da) document.body.classList.add('pad-da');
  for (const [id, feld, name] of [['#padBlick', 'blick', 'blick'], ['#padHilfe', 'hilfe', 'zielhilfe'], ['#padRuetteln', 'ruettelt', 'ruetteln']]) {
    const l = [...document.querySelectorAll(id + ' button')], zeigen = () => l.forEach(b => b.classList.toggle('an', b.dataset.wert === PAD[feld]));
    l.forEach(b => { b.onclick = () => { PAD[feld] = b.dataset.wert; merke(name, b.dataset.wert); zeigen(); }; }); zeigen();
  }
  return () => { if (PAD.spiel === s) PAD.spiel = null; };
}
