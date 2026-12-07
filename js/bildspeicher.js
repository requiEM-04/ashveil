// Gerenderte Bilder (Porträts, Ausrüstung) bleiben im Browser gespeichert, auch nach dem Neuladen.
// Je Spielversion ein eigener Satz: nach einem Update wird neu gerendert, alte Einträge fliegen raus.
import { VERSION } from './config.js?v=2.10.0';

let db = null;
function oeffnen() {
  if (db) return db;
  db = new Promise((ok, fehl) => {
    try {
      const r = indexedDB.open('wisp-bilder', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('bilder');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fehl(r.error);
      r.onblocked = () => fehl(new Error('blockiert'));
    } catch (e) { fehl(e); }
  }).catch(() => null);
  return db;
}
const vorsatz = VERSION + '|';
async function vorgang(modus, f) {
  const d = await oeffnen(); if (!d) return null;
  return new Promise(ok => {
    try {
      const t = d.transaction('bilder', modus), s = t.objectStore('bilder'), r = f(s);
      t.oncomplete = () => ok(r?.result ?? null); t.onerror = t.onabort = () => ok(null);
    } catch { ok(null); }
  });
}
export const bildHolen = schluessel => vorgang('readonly', s => s.get(vorsatz + schluessel));
export const bildAblegen = (schluessel, blob) => vorgang('readwrite', s => s.put(blob, vorsatz + schluessel));
// Alle Bilder einer Art (z. B. 'teil|') auf einmal: Map von Schlüssel ohne Vorsatz zu Blob
export async function alleHolen(art) {
  const von = vorsatz + art, bis = von + '￿', out = new Map();
  const d = await oeffnen(); if (!d) return out;
  return new Promise(ok => {
    try {
      const t = d.transaction('bilder', 'readonly'), r = t.objectStore('bilder').openCursor(IDBKeyRange.bound(von, bis));
      r.onsuccess = () => { const c = r.result; if (!c) return; out.set(c.key.slice(vorsatz.length), c.value); c.continue(); };
      t.oncomplete = () => ok(out); t.onerror = t.onabort = () => ok(out);
    } catch { ok(out); }
  });
}
// Bilder älterer Versionen löschen
export function aufraeumen() {
  return vorgang('readwrite', s => {
    const r = s.openKeyCursor();
    r.onsuccess = () => { const c = r.result; if (!c) return; if (!String(c.key).startsWith(vorsatz)) s.delete(c.key); c.continue(); };
    return null;
  });
}
