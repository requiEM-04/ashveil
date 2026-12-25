// Der Körper beim Zaubern und in der Ulti: wie hell und wie weit die Adern glühen, wie der Stoff im Sog weht, Zittern unter Last, Rückstoß.
// Alles wird aus der laufenden Bewegung der Figur abgelesen (einmal, haltung). Die kommt bei Mitspielern ohnehin über das Netz, darum sieht
// man es bei ihnen genauso, ohne neue Nachrichten. Figuren ohne held.adern (Gegner, Leute) bleiben unberührt.
//   held.adern = { kraft, weg, puls } je 0..1: Helligkeit, wie weit von den Händen zum Gesicht, Lage einer hellen Welle (0 = keine)
//   Farbe und Haut: Werkstoff der Figur; die Stufe des Helden rechnet dort, nicht hier
const klemm = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const glatt = x => { x = klemm(x); return x * x * (3 - 2 * x); };

const VOLL = /_(Laden_Voll|Feuerball_Halten)$/, LADEN = /_(Laden|Spannen|Feuerball_Start)$/, ULTI = /_(Ulti|Blutmond)$/;
// Fähigkeiten mit Wucht (Q, E, R und geladene Schläge); normale Kugeln und Hiebe nur schwach
const STARK = /^(Magier_(Wurf|Ruf|Heben|Ring|Welle|Sprung|Landung|Strahl|Hagel)|Zauber_(Glutring|Feuerball_Wurf)|Geste_(Erdblock|Peitsche|Bodenschlag)|Krieger_(Rundschlag|Sturm|Sprungschlag|Konterhieb)|Schurke_(Ausfall|Schatten|Schnitt)|Schuetze_(Wucht|Streu|Nagel|Gezielt))/;
const LEICHT = /^(Magier_(K\d|Funke|Faust|Peitsche|Schaufel)|Zauber_Feuerkugel|Geste_Stoss)/;

export function koerperGlut(h, dt) {
  const A = h.adern; if (!A) return;
  const M = (h._glut ||= { art: '', t: 0, welle: -1, abfall: 1.2, zitter: 0, stoss: null, hx: 0, hz: 0, uhr: 0 });
  const e = h.einmal && !h.einmal.fertig ? h.einmal : h.einmal?.halten ? h.einmal : null, name = e?.name ?? '', halt = h.haltung?.name ?? '';
  // Was gerade läuft. Laden: Clip „Laden“, danach die gehaltene Haltung „Laden_Voll“
  let art = ULTI.test(name) ? 'ulti' : /_Strahl_Halten$/.test(name || halt) ? 'strahl' : LADEN.test(name) || VOLL.test(name) || !name && VOLL.test(halt) ? 'laden' : STARK.test(name) ? 'stark' : LEICHT.test(name) ? 'leicht' : '';
  M.uhr += dt;
  if (art !== M.art || art && e && e.t < M.et - 1e-6) {
    const vor = M.art; M.art = art; M.t = 0;
    if (art === 'stark' || art === 'leicht') {
      M.welle = 0; M.abfall = 1.3;
      if (vor === 'laden' && /^(Magier|Zauber|Schuetze)_/.test(name)) M.stoss = 0.1;   // geladener Wurf: kurz nach dem Loslassen schlägt der Rückstoß in den Rumpf
    } else if (art === 'ulti') { M.welle = 0; M.abfall = 0.5; }
  }
  M.et = e?.t ?? 0; M.t += dt;
  // Laden_Voll kommt erst, wenn der Clip durch ist: dann ist der Held voll geladen
  const u = art === 'laden' ? klemm(M.t / 1.25) : 0, voll = art === 'laden' && u >= 1;
  const soll = art === 'laden' ? 0.12 + 0.5 * glatt(u) + (voll ? 0.1 * Math.sin(M.t * 9) : 0) : art === 'ulti' ? 0.88 + 0.12 * Math.sin(M.uhr * 7) : art === 'strahl' ? 0.72 + 0.06 * Math.sin(M.uhr * 11) : art === 'stark' ? (M.t < 0.22 ? 1 : 0.35) : art === 'leicht' ? (M.t < 0.16 ? 0.5 : 0.15) : 0;
  const weit = art === 'laden' ? 0.25 + 0.6 * glatt(u) : art === 'ulti' ? glatt(M.t / 0.7) : art === 'stark' || art === 'strahl' ? 0.8 : art === 'leicht' ? 0.4 : 0;
  A.kraft += (soll - A.kraft) * (1 - Math.exp(-dt * (soll > A.kraft ? 16 : 2.4 * M.abfall)));
  A.weg += (Math.max(weit, 0.1) - A.weg) * (1 - Math.exp(-dt * (weit > A.weg ? 9 : 1.6 * M.abfall)));
  if (A.kraft < 0.004 && !soll) A.kraft = 0;
  // helle Welle von den Händen zum Herzen: beim Wurf einmal, voll geladen und in der Ulti etwa 1,5-mal je Sekunde (unter 3 Blitzen je Sekunde)
  if (M.welle < 0 && (voll || art === 'ulti')) M.welle = 0;
  if (M.welle >= 0) { M.welle += dt / (voll || art === 'ulti' ? 0.65 : 0.38); if (M.welle >= 1) M.welle = -1; }
  A.puls = M.welle < 0 ? 0 : M.welle;

  const ry = h.huelle.rotation.y, vx = Math.sin(ry), vz = Math.cos(ry);
  // Zittern unter der Last der vollen Kugel, Rückstoß beim Wurf (Feder im Rumpf, held.js zucken)
  if (art === 'laden' && u > 0.55 && dt > 0 && (M.zitter -= dt) <= 0) { M.zitter = 0.055 + Math.random() * 0.05; const w = Math.random() * 6.28; h.zucken({ x: Math.sin(w), z: Math.cos(w) }, 0.09 * glatt((u - 0.55) / 0.45)); }
  if (M.stoss != null && (M.stoss -= dt) <= 0) { M.stoss = null; h.zucken({ x: -vx, z: -vz }, 0.95); M.boe = 0.28; }
  // Hauch auf den Stoff: beim Laden drückt es Mantel und Haare nach hinten, der Wurf reißt sie zurück, in der Ulti kreist es um den Helden
  let sx = 0, sz = 0;
  if (art === 'strahl') { sx = -vx * 4; sz = -vz * 4; }
  else if (art === 'laden') { const k = -(1.2 + 3.6 * glatt(u)) * (0.75 + 0.25 * Math.sin(M.uhr * 13)); sx = vx * k; sz = vz * k; }
  else if (art === 'ulti') { const w = M.uhr * 2.6, k = 4.2 * glatt(M.t / 0.6); sx = Math.sin(w) * k; sz = Math.cos(w) * k; }
  if (M.boe > 0) { M.boe -= dt; sx -= vx * 9; sz -= vz * 9; }
  const n = 1 - Math.exp(-dt * 10); M.hx += (sx - M.hx) * n; M.hz += (sz - M.hz) * n;
  h.hauch = Math.abs(M.hx) + Math.abs(M.hz) > 0.02 ? { x: M.hx, z: M.hz } : null;
}
