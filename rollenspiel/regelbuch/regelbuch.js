// Regelbuch (17.12.): Kapitel links, Erklär-Tafel rechts. Szenen laufen von selbst weiter (auch ins nächste Kapitel) und halten
// am Ende des Buchs an. Pfeile links/rechts blättern, Bild auf/ab wechselt das Kapitel, Leertaste hält an, Esc schließt.
// Eingebettet (?eingebettet, Ebene über dem Hauptmenü): „Zurück“ schickt „regelbuch-zu“ an das Menü, sonst zurück auf ./
// Bewegung reduzieren (Menü-Einstellung „Ruhig“ oder System): Szenen stehen gleich fertig da, nichts läuft von selbst.
import { tafelSetzen, leeren, laufende } from './zeichnen.js?v=n0.121';
import { KAPITEL } from './szenen.js?v=n0.121';

const $ = s => document.querySelector(s);
const EINGEBETTET = window.parent !== window && new URLSearchParams(location.search).has('eingebettet');
const RUHIG = (() => {
  try { const r = localStorage.getItem('ashveil.ruhig'); if (r) return r === 'an'; } catch (e) { /* ohne Speicher */ }
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
})();
const ROEMISCH = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

const svg = $('#tafel'), titelEl = $('#szeneTitel'), merke = $('#merke'), fort = $('#fortschritt'), zaehler = $('#zaehler'), halt = $('#halt');
tafelSetzen(svg);

let kap = 0, sz = 0, uhr = null, pausiert = false, verdeckt = document.hidden, ende = false;
const gesehen = new Set();

// ---------- Kapitel-Liste ----------
const nav = $('#kapitel');
KAPITEL.forEach((K, k) => {
  const b = document.createElement('button');
  b.className = 'kap'; b.dataset.k = k;
  b.innerHTML = `<span class="nr">${ROEMISCH[k] || k + 1}</span><span>${K.titel}</span>`;
  b.addEventListener('click', () => zeigen(k, 0));
  const ul = document.createElement('ul');
  ul.className = 'szenen';
  K.szenen.forEach((S, s) => {
    const li = document.createElement('li'), sb = document.createElement('button');
    sb.textContent = S.titel; sb.dataset.k = k; sb.dataset.s = s;
    sb.addEventListener('click', () => zeigen(k, s));
    li.appendChild(sb); ul.appendChild(li);
  });
  nav.append(b, ul);
});

function navAuffrischen() {
  nav.querySelectorAll('.kap').forEach(b => { const an = +b.dataset.k === kap; b.classList.toggle('an', an); b.setAttribute('aria-current', an ? 'true' : 'false'); });
  nav.querySelectorAll('.szenen button').forEach(b => {
    const k = +b.dataset.k, s = +b.dataset.s;
    b.classList.toggle('an', k === kap && s === sz);
    b.classList.toggle('gesehen', gesehen.has(k + '.' + s));
  });
  nav.querySelector('.kap.an')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

// ---------- Fortschritt des Kapitels ----------
let balken = [];
function fortschrittBauen() {
  const n = KAPITEL[kap].szenen.length;
  fort.innerHTML = Array.from({ length: n }, (_, i) => `<button aria-label="Szene ${i + 1}" data-s="${i}"><i><b></b></i></button>`).join('');
  balken = [...fort.querySelectorAll('b')];
}
fort.addEventListener('click', e => { const b = e.target.closest('button'); if (b) zeigen(kap, +b.dataset.s); });

// ---------- Abspielen ----------
function zeigen(k, s) {
  uhr?.cancel(); uhr = null;
  k = (k + KAPITEL.length) % KAPITEL.length;
  const kapitelNeu = k !== kap || !balken.length;
  kap = k; sz = s; ende = false;
  const K = KAPITEL[kap], S = K.szenen[sz];
  if (kapitelNeu) fortschrittBauen();
  leeren();
  titelEl.textContent = `${K.titel}: ${S.titel}`;
  let dauer = 6000;
  try { dauer = S.bild() || dauer; } catch (e) { console.error('Regelbuch-Szene', K.id, sz, e); }
  merke.innerHTML = '';
  const b = document.createElement('b'); b.textContent = 'Kurz';
  merke.append(b, document.createTextNode(S.merke || ''));
  zaehler.textContent = `${sz + 1} / ${K.szenen.length}`;
  gesehen.add(kap + '.' + sz);
  navAuffrischen();
  try { history.replaceState(null, '', '#' + K.id + (sz ? '-' + (sz + 1) : '')); } catch (e) { /* egal */ }
  balken.forEach((x, j) => { x.getAnimations().forEach(a => a.cancel()); x.style.transform = j < sz ? 'scaleX(1)' : 'scaleX(0)'; });
  if (RUHIG) { laufende().forEach(a => a.finish()); balken[sz].style.transform = 'scaleX(1)'; return; }
  uhr = balken[sz].animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: dauer, fill: 'forwards' });
  uhr.onfinish = () => { if (uhr && !pausiert && !verdeckt) naechste(true); };
  if (pausiert || verdeckt) anhalten(true);
}
function naechste(selbst = false) {
  const K = KAPITEL[kap];
  if (sz + 1 < K.szenen.length) return zeigen(kap, sz + 1);
  if (kap + 1 < KAPITEL.length) return zeigen(kap + 1, 0);
  if (selbst) { ende = true; pausiert = true; halt.textContent = 'Von vorn'; return; }
  zeigen(0, 0);
}
function vorige() {
  if (sz > 0) return zeigen(kap, sz - 1);
  const k = (kap - 1 + KAPITEL.length) % KAPITEL.length;
  zeigen(k, KAPITEL[k].szenen.length - 1);
}
function anhalten(an) {
  for (const a of [...laufende(), uhr]) {
    if (!a) continue;
    if (an) { if (a.playState === 'running') a.pause(); }
    else if (a.playState === 'paused') a.play();
  }
}
function umschalten() {
  if (ende) { pausiert = false; halt.textContent = 'Pause'; zeigen(0, 0); return; }
  pausiert = !pausiert;
  halt.textContent = pausiert ? 'Weiter' : 'Pause';
  halt.setAttribute('aria-pressed', String(pausiert));
  anhalten(pausiert);
}

$('#weiter').addEventListener('click', () => naechste());
$('#zurueck').addEventListener('click', () => vorige());
halt.addEventListener('click', umschalten);
if (RUHIG) halt.hidden = true;

// ---------- Schließen ----------
function schliessen() {
  if (EINGEBETTET) { parent.postMessage('regelbuch-zu', location.origin); return; }
  location.href = './';
}
$('#zu').addEventListener('click', schliessen);

addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape') { e.preventDefault(); schliessen(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); naechste(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); vorige(); }
  else if (e.key === 'PageDown') { e.preventDefault(); zeigen(kap + 1, 0); }
  else if (e.key === 'PageUp') { e.preventDefault(); zeigen(kap - 1, 0); }
  else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (!RUHIG) umschalten(); }
});
document.addEventListener('visibilitychange', () => {
  verdeckt = document.hidden;
  if (!verdeckt && !pausiert && uhr?.playState === 'finished') naechste(true);
  else anhalten(pausiert || verdeckt);
});
// Rechtsklick und Ziehen aus wie im Spiel
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('dragstart', e => e.preventDefault());

// ---------- Start: Kapitel aus dem Anker (#elemente, #klassen-3) ----------
function start() {
  const m = /^#([a-z]+)(?:-(\d+))?$/.exec(location.hash || '');
  const k = m ? KAPITEL.findIndex(K => K.id === m[1]) : -1;
  const s = m && m[2] ? Math.max(0, Math.min(KAPITEL[Math.max(0, k)].szenen.length - 1, +m[2] - 1)) : 0;
  balken = [];
  zeigen(Math.max(0, k), k >= 0 ? s : 0);
  if (EINGEBETTET) $('#zu').focus({ preventScroll: true });
}
// Breiten der Marker-Titel hängen an der Schrift: kurz auf Figtree warten
const schrift = Promise.race([
  Promise.all(['700 30px Figtree', '600 24px Figtree', '500 20px Figtree'].map(f => document.fonts.load(f))),
  new Promise(r => setTimeout(r, 1500)),
]);
schrift.catch(() => {}).finally(start);
