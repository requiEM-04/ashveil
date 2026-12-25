// Kleines Profilbild des eigenen Helden: Klon mit sichtbarer Waffe, im Stand, Brustbild vor dunklem Grund.
// Gezeichnet mit dem Renderer des Spiels in ein eigenes Ziel und zurückgelesen. Geht das nicht, bleibt die Silhouette.
import * as T from 'drei';

const B0 = 144, H0 = 176;

// Leere Silhouette (Kopf und Schultern), wenn es keinen Helden oder kein Bild gibt
export const SILHOUETTE = 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${B0} ${H0}"><rect width="${B0}" height="${H0}" fill="#151918"/>` +
  `<path d="M72 34c-15 0-26 12-26 28 0 11 5 20 13 25-20 6-35 22-39 46l-2 43h108l-2-43c-4-24-19-40-39-46 8-5 13-14 13-25 0-16-11-28-26-28z" fill="#2a302e"/></svg>`);

const toSRGB = c => c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;

export async function profilbildMachen(grafik, held, B = B0, H = H0) {
  const r = grafik?.r;
  if (!r || !r.readRenderTargetPixelsAsync || !held?.klon) return null;
  const szene = new T.Scene();
  szene.add(new T.HemisphereLight(0xd8d2c4, 0x2a2622, 1.4));
  const licht = new T.DirectionalLight(0xffe2c0, 2.6); licht.position.set(1.6, 2.6, 2.2); szene.add(licht);
  const kante = new T.DirectionalLight(0x9fc4c0, 1.4); kante.position.set(-2, 2.2, -1.6); szene.add(kante);
  const k = held.klon({});
  k.stufeFest = 0;                  // nahes Netz, egal wo die Spielkamera steht
  k.huelle.rotation.y = 0.38;
  for (let i = 0; i < 4; i++) k.bild(0.05, { tempo: 0, amBoden: true, steigt: false });
  szene.add(k.huelle);
  const kam = new T.PerspectiveCamera(22, B / H, 0.1, 20);
  kam.position.set(0.05, 1.5, 2.7); kam.lookAt(0, 1.3, 0);
  const ziel = new T.RenderTarget(B, H);
  const vorher = r.getRenderTarget(), farbe = r.getClearColor(new T.Color()), alpha = r.getClearAlpha();
  try {
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(ziel);
    r.render(szene, kam);
    r.setRenderTarget(vorher);
    r.setClearColor(farbe, alpha);
    const px = await r.readRenderTargetPixelsAsync(ziel, 0, 0, B, H);
    const umdrehen = !r.backend?.isWebGPUBackend;     // WebGL liest von unten nach oben
    const c = document.createElement('canvas'); c.width = B; c.height = H;
    const g = c.getContext('2d');
    // Grund: dunkler Verlauf wie die Tafeln
    const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, '#202624'); v.addColorStop(1, '#0f1211');
    g.fillStyle = v; g.fillRect(0, 0, B, H);
    const bild = g.getImageData(0, 0, B, H), d = bild.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < B; x++) {
      const q = ((umdrehen ? H - 1 - y : y) * B + x) * 4, z = (y * B + x) * 4, a = px[q + 3] / 255;
      if (a <= 0) continue;
      for (let i = 0; i < 3; i++) d[z + i] = Math.round(d[z + i] * (1 - a) + 255 * Math.min(1, toSRGB(px[q + i] / 255 / Math.max(a, 1e-3)) * 1.05) * a);
    }
    g.putImageData(bild, 0, 0);
    return c.toDataURL('image/webp', 0.82);
  } catch (e) {
    console.warn('Netz: Profilbild', e);
    r.setRenderTarget(vorher); r.setClearColor(farbe, alpha);
    return null;
  } finally {
    ziel.dispose();
    szene.remove(k.huelle);
    k.innen.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) m.dispose(); });   // der Klon hat eigene
  }
}
