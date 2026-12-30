// Ladebild (n0.116): Standbild des Zielorts mit langsamer Fahrt, Nebel und Glut darüber, unten links Ortsname, Fortschrittslinie
// und Ladeschritt, unten rechts eine Tipp-Zeile zur Steuerung und ein drehendes Siegel. Alles Bewegte nutzt nur transform und
// opacity (ui.css): das läuft im Compositor weiter, auch wenn der Hauptfaden beim Laden (Shader, Gelände) lange belegt ist.
// Klassisches Skript (kein Modul), damit das Bild steht, bevor die Module da sind. ladebild.zeigen() liest Karte und Insel aus der
// Adresse (oder aus der übergebenen Zieladresse); start.js ruft es beim Inselwechsel im Tab, bevor das Ladebild aufgeht,
// einstieg.js beim Weg aus dem Hauptmenü.
(() => {
  // Ortsnamen wie in modelle/elbfurt/inselN.json (titel; Zeile darunter = letzter Teil von unter, ohne „Entwurf“)
  const ORTE = {
    1: ['Belagerungslager an der Elbfurt', 'Lager und Waldweg'],
    2: ['Die Furt', 'Furt und Nordufer'],
    3: ['Der Friedhof', 'Friedhof vor dem Kloster'],
    4: ['Kreuzgang und Archiv', ''],
    5: ['Die Krypta', 'Unter dem Kloster'],
    6: ['Der Werkstatthof', 'Werkstatthof des Klosters'],
    7: ['Die Apsis', 'Das Tor'],
    8: ['Die Brücke', 'Elbbrücke und Brückenturm'],
    9: ['Die Vorstadt', 'Vorstadt und Stadttor'],
    11: ['Der erste Brunnen', 'Lager, Schlucht und Stufenbrunnen'],
    12: ['Die Palmengärten', 'Zwei Gärten, ein Kanal, eine Speicherburg'],
    13: ['Die trockenen Schluchten', 'Klamm, Felsbogen und Talkessel'],
    14: ['Das Hospiz von Safra', 'Dächer, Krankensaal und Innenhof'],
    15: ['Die Brücke von Safra', 'Flussbett, Bögen und Sandsturm'],
    16: ['Die alte Quelle', 'Schlucht, Quellhaus und Zisterne'],
    21: ['Die Sperre', 'Anleger, Eis und Holzsperre'],
    22: ['Der Ankerplatz', 'Drei Schiffe, ein Bootshaus und das Hafenbecken'],
    23: ['Der Rabenstieg', 'Rinne, Sims und Eisfall, sechzig Meter hinauf'],
    24: ['Der Küstenhof', 'Ein Fest, eine Kette und eine Mitternacht'],
    25: ['Die Felsgänge', 'Etwas schleift durch den Berg'],
    26: ['Der Steingang', 'Sie halten es offen, mit bloßen Händen'],
  };
  // Nur Steuerung, keine Geschichte (die kommt aus Totos Texten)
  const TIPPS = window.HANDY?.an ? [
    'Den linken Daumen weit hinausschieben: rennen.',
    'In der Luft noch einmal springen.',
    'Der Doppelpfeil rutscht aus dem Lauf, in der Luft ist er ein Dash.',
    'Angriff halten lädt einen starken Schlag auf.',
    'Halte den Angriff und zieh dabei: so zielst du.',
    'Die große Fähigkeit wirkt, sobald ihr Ring voll ist.',
    'Rote Blitze an Klinge oder Lauf warnen vor dem Treffer: zur Seite.',
  ] : [
    'Umschalt in der Luft: Dash.',
    'Leertaste in der Luft: zweiter Sprung.',
    'T bringt dich zum letzten Kontrollpunkt.',
    'F löst die Ulti aus, sobald der Ring voll ist.',
    'C im Lauf: Slide.',
    'Rechte Maus zielen, linke Maus angreifen.',
    'X: gehen. Leise kommst du näher heran.',
    'Rote Blitze an Klinge oder Lauf warnen vor dem Treffer: zur Seite.',
  ];
  const V = (document.querySelector('script[src*="ladebild.js"]')?.src.match(/v=([^&]+)/) || [])[1] || '';
  const $ = s => document.querySelector(s);
  let tipp = -1;
  try { tipp = +sessionStorage.getItem('ashveil.tipp'); } catch (e) { /* ohne Speicher */ }

  function glutAnlegen() {
    const g = $('#ladeGlut'); if (!g || g.childElementCount) return;
    let s = '';
    for (let i = 0; i < 26; i++) {
      const gr = (0.22 + Math.random() * 0.4).toFixed(2), d = (7 + Math.random() * 9).toFixed(1), v = (-Math.random() * 16).toFixed(1), l = (4 + Math.random() * 92).toFixed(1);
      s += `<i style="left:${l}%;--g:${gr};--d:${d}s;--v:${v}s"></i>`;
    }
    g.innerHTML = s;
  }

  let vorn = 0;
  function zeigen(ziel, rueck) {   // ziel: Adresse der Insel, die gleich lädt (sonst die aktuelle); rueck: { zeilen, ziel }, was bisher geschah (feldzug/rueckblick.js)
    const l = $('#laden'); if (!l) return;
    glutAnlegen();
    let q; try { q = new URL(ziel || location.href, location.href).searchParams; } catch (e) { q = new URLSearchParams(location.search); }
    const karte = q.get('karte') || (q.has('messen') ? 'lichtung' : 'elbfurt');
    const nr = karte === 'elbfurt' ? (q.get('insel') || '1').replace(/[^0-9]/g, '') : '';
    const ort = ORTE[nr], schnee = nr === '1' && !!window.ladebild?.winter?.();   // das Lager liegt nach dem zweiten Akt im Schnee (feldzug/ort.js)
    // zwei Bildebenen: die neue blendet über die alte (Inselwechsel im Tab)
    const B = [$('#ladeBildA'), $('#ladeBildB')], neu = B[1 - vorn], alt = B[vorn];
    vorn = 1 - vorn;
    if (neu) {
      neu.classList.remove('an');
      const grund = `url(menue/laden/testgelaende.webp?v=${V})`;   // liegt darunter, falls ein Inselbild fehlt
      neu.style.backgroundImage = ort ? `url(menue/laden/insel${nr}${schnee ? '_winter' : ''}.webp?v=${V}), ${grund}` : grund;
      void neu.offsetWidth; neu.classList.add('an');
    }
    alt?.classList.remove('an');
    const o = $('#ladeOrt'), z = $('#ladeZeile');
    const test = karte === 'lichtung' || karte === 'test';
    const u = $('#laden .unter'); if (u) u.textContent = karte === 'elbfurt' ? (+nr > 20 || schnee ? 'Akt III · ' + (schnee ? 'Elbfurt' : 'Kaltfjord') : +nr > 10 ? 'Akt II · Wadi Zahir' : 'Akt I · Elbfurt 1574') : 'Ashveil';
    if (o) { o.classList.remove('an'); o.textContent = ort ? ort[0] : test ? 'Testgelände' : 'Ashveil'; void o.offsetWidth; o.classList.add('an'); }
    const heim = ort ? Math.min(3, Math.floor(+q.get('heim')) % 10 || 0) : 0; l.classList.toggle('heim', !!heim);   // heimgesuchte Insel (feldzug/heim.js): Bild unter dem Blutmond
    if (z) z.textContent = heim ? (+q.get('heim') > 9 ? 'Diese Insel hat gerufen · Rang ' : 'Heimsuchung ') + 'I'.repeat(heim) : schnee ? 'Der erste Schnee, und zu wenig Rauch' : ort ? ort[1] : test ? 'Laufen, Springen, Parkour und Übungsplatz' : '';
    tipp = (tipp + 1) % TIPPS.length;
    try { sessionStorage.setItem('ashveil.tipp', String(tipp)); } catch (e) { /* ohne Speicher */ }
    const t = $('#ladeTipp'); if (t) t.textContent = TIPPS[tipp];
    const r = $('#ladeRueck'); if (!r) return;
    r.hidden = !rueck; r.querySelector('ul').replaceChildren(...(rueck?.zeilen || []).map(x => { const li = document.createElement('li'); li.textContent = x; return li; }));
    const d = r.querySelector('.lb-dann'); d.hidden = !rueck?.ziel; d.lastElementChild.textContent = rueck?.ziel || '';
  }
  window.ladebild = { zeigen, ort: nr => ORTE[nr]?.[0] || '' };
  zeigen();
})();
