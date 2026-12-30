// Was bisher geschah: Wer nach einer Pause aus dem Hauptmenü weiterspielt, liest im Ladebild die letzten Einträge der Chronik und was als
// Nächstes ansteht (einstieg.js ruft es, ladebild.js zeigt es). Ausführlich steht beides im Tagebuch.
import { alles } from './stand.js?v=n0.135';
import { Lage } from './lage.js?v=n0.135';
import { liste } from './auftraege.js?v=n0.135';

const PAUSE = 2 * 3600e3, ZEILEN = 2;   // so lange muss der letzte Stand her sein (ms); so viele Einträge
// { zeilen: [Text], ziel: Text } oder null: gerade erst gespielt oder noch nichts erlebt
export function rueckblick() {
  const s = alles(); if (!s.zeit || Date.now() - s.zeit < PAUSE) return null;
  const L = new Lage(), zeilen = L.chronik.slice(-ZEILEN), a = liste(L).find(x => !x.fertig);
  return zeilen.length ? { zeilen, ziel: a?.ziel || '' } : null;
}
