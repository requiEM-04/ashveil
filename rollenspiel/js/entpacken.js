// Gepackte Modelle (werkzeuge/modelle_packen.py): GLB-Dateien sind mit gzip gepackt, vorher sind die Zahlen so sortiert, dass sie sich gut
// packen lassen (Unterschied zum vorigen Eintrag, Bytes nach ihrer Stelle). Rund ein Viertel der Größe. Gewöhnliche GLB gehen weiter, wie sie sind.
// Bilder der Figuren liegen daneben: Von „…_g.webp“ (groß) gibt es „…_k.webp“ (klein), die laden „leicht“, das Handy und das Menü.

const text = new TextDecoder();

export async function entpacken(b) {
  const kopf = new Uint8Array(b, 0, 2);
  if (kopf[0] !== 0x1f || kopf[1] !== 0x8b) return b;
  b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(b).getUint32(4, true), tafel = JSON.parse(text.decode(new Uint8Array(b, 8, n))), von = new Uint8Array(b, 8 + n), aus = von.slice();
  // [Anfang, Einträge, Bytes je Eintrag, Bytes je Zahl]
  for (const [o, zeilen, schritt, breite] of tafel) {
    for (let s = 0; s < schritt; s += breite) {
      let p = o + s * zeilen, z = o + s, v = 0;
      if (breite === 1) for (let i = 0; i < zeilen; i++, z += schritt) aus[z] = v += von[p + i];
      else if (breite === 2) for (let i = 0; i < zeilen; i++, z += schritt) {
        const u = von[p + i] | von[p + zeilen + i] << 8;
        v = v + ((u >>> 1) ^ -(u & 1)) & 0xffff; aus[z] = v; aus[z + 1] = v >>> 8;
      } else for (let i = 0; i < zeilen; i++, z += schritt) {
        const u = von[p + i] | von[p + zeilen + i] << 8 | von[p + 2 * zeilen + i] << 16 | von[p + 3 * zeilen + i] << 24;
        v = v + ((u >>> 1) ^ -(u & 1)) | 0; aus[z] = v; aus[z + 1] = v >>> 8; aus[z + 2] = v >>> 16; aus[z + 3] = v >>> 24;
      }
    }
  }
  return aus.buffer;
}

/** Adresse der kleinen Fassung, wenn es eine gibt */
export const kleinesBild = u => u.replace(/_g\.(webp|jpg|png)$/, '_k.webp');
