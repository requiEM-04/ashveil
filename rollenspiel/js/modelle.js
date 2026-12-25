// GLTFLoader liest gepackte Modelle (entpacken.js) und nimmt je Stufe die großen oder die kleinen Bilder. Vor dem ersten Laden importieren.
import * as T from 'drei';
import { entpacken, kleinesBild } from './entpacken.js?v=n0.127';

const lesen = T.GLTFLoader.prototype.parse;
T.GLTFLoader.prototype.parse = function (daten, pfad, ja, nein) {
  if (!(daten instanceof ArrayBuffer)) return lesen.call(this, daten, pfad, ja, nein);
  entpacken(daten).then(d => lesen.call(this, d, pfad, ja, nein)).catch(e => { if (nein) nein(e); else console.error(e); });
};

let klein = true;
/** Große oder kleine Bilder für alles, was ab jetzt lädt */
export const bilderKlein = an => { klein = an; };
T.DefaultLoadingManager.setURLModifier(u => klein ? kleinesBild(u) : u);
