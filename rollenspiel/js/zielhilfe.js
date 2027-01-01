// Zielhilfe für Daumen (touch.js) und Controller (pad.js): beim Angreifen dreht der Blick weich zum Gegner nahe der Bildmitte.
// Nahkampf: Gegner bis 5 m im halben Blickfeld, nur waagerecht. Fernkampf und Zauber: enger Kegel um das Fadenkreuz, auch in der Höhe.
// selbst: der Spieler dreht gerade selbst, dann hilft es nur wenig nach
const wd = a => Math.atan2(Math.sin(a), Math.cos(a));
export function zielhilfe({ kam: k, waffen, steuerung }, dt, selbst = false) {
  const nah = waffen.waffe?.art === 'nah', f = steuerung.fuss, o = nah ? f : k.k.position;
  let best = null, wert = 0;
  for (const z of waffen.puppen.liste) {
    if (z.tot || z.weg) continue;
    const r = z.rumpf ?? z.p, dx = r.x - o.x, dz = r.z - o.z, h = Math.hypot(dx, dz);
    if (h < 0.4 || h > (nah ? 5.5 : 40) || Math.abs(r.y - f.y) > (nah ? 2.5 : 25)) continue;
    const a = Math.abs(wd(Math.atan2(-dx, -dz) - k.gier)), kegel = nah ? 1.1 : Math.min(0.3, 0.07 + 1.6 / h);
    const s = (1 - a / kegel) * (nah ? 1 - h / 9 : 1); if (s > wert) { wert = s; best = { z, r, dx, dz, h }; }
  }
  if (!best) return;
  const zug = 1 - Math.exp(-dt * (nah ? 7 : 6) * (selbst ? 0.25 : 1)), max = 5 * dt, eng = x => Math.max(-max, Math.min(max, x));
  k.gier += eng(wd(Math.atan2(-best.dx, -best.dz) - k.gier) * zug);
  if (nah) return;
  // Höhe: nur hinauf oder hinab, wenn das Kreuz über dem Kopf oder unter den Beinen liegt (der Kopf bleibt wählbar)
  const kopf = (best.z.kopf ?? best.r).y + 0.05, n = Math.atan2(Math.max(best.r.y - 0.4, Math.min(kopf, o.y + Math.tan(k.nick) * best.h)) - o.y, best.h);
  k.nick = Math.max(-1.25, Math.min(0.85, k.nick + eng((n - k.nick) * zug)));
}
