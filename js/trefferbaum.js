// Schnelle Strahltests gegen den Grundkörper: ein Baum aus Hüllquadern über den Dreiecken (einmal je Körperteil gebaut).
// Ersetzt beim Anpassen der Ausrüstung den Raycaster, der jedes Mal jedes Dreieck prüft. Ergebnis wie dort:
// der nächste Treffer auf der Strecke, beidseitig, mit der Flächennormale.

const BLATT = 6; // höchstens so viele Dreiecke je Blatt

// pos: Dreiecke in Weltkoordinaten, je 9 Zahlen (a, b, c)
export function baumBauen(pos) {
  const n = pos.length / 9, idx = new Uint32Array(n), mitte = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    idx[i] = i;
    for (let k = 0; k < 3; k++) mitte[i * 3 + k] = (pos[i * 9 + k] + pos[i * 9 + 3 + k] + pos[i * 9 + 6 + k]) / 3;
  }
  const maxK = Math.max(1, 2 * Math.ceil(n / BLATT) * 2);
  let box = new Float32Array(maxK * 6), info = new Int32Array(maxK * 2), k = 0;
  const neu = () => {
    if (k * 6 >= box.length) { const b = new Float32Array(box.length * 2); b.set(box); box = b; const f = new Int32Array(info.length * 2); f.set(info); info = f; }
    return k++;
  };
  // info[2k] >= 0: Blatt ab idx[info[2k]] mit info[2k+1] Dreiecken; sonst innerer Knoten, Kinder k+1 und -info[2k]-1
  const stapel = [[neu(), 0, n]];
  while (stapel.length) {
    const [kn, von, bis] = stapel.pop();
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    let mx0 = Infinity, my0 = Infinity, mz0 = Infinity, mx1 = -Infinity, my1 = -Infinity, mz1 = -Infinity;
    for (let i = von; i < bis; i++) {
      const t = idx[i] * 9;
      for (let v = 0; v < 9; v += 3) {
        const x = pos[t + v], y = pos[t + v + 1], z = pos[t + v + 2];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      const m = idx[i] * 3, x = mitte[m], y = mitte[m + 1], z = mitte[m + 2];
      if (x < mx0) mx0 = x; if (x > mx1) mx1 = x; if (y < my0) my0 = y; if (y > my1) my1 = y; if (z < mz0) mz0 = z; if (z > mz1) mz1 = z;
    }
    box.set([x0, y0, z0, x1, y1, z1], kn * 6);
    const anz = bis - von;
    if (anz <= BLATT) { info[kn * 2] = von; info[kn * 2 + 1] = anz; continue; }
    // Längste Achse der Mittelpunkte in der Mitte teilen; klappt das nicht, nach Anzahl halbieren
    const ax = mx1 - mx0 >= my1 - my0 && mx1 - mx0 >= mz1 - mz0 ? 0 : my1 - my0 >= mz1 - mz0 ? 1 : 2;
    const grenze = ax === 0 ? (mx0 + mx1) / 2 : ax === 1 ? (my0 + my1) / 2 : (mz0 + mz1) / 2;
    let l = von, r = bis - 1;
    while (l <= r) {
      if (mitte[idx[l] * 3 + ax] < grenze) l++;
      else { const t = idx[l]; idx[l] = idx[r]; idx[r] = t; r--; }
    }
    let teil = l;
    if (teil === von || teil === bis) {
      const s = Array.from(idx.subarray(von, bis)).sort((a, b) => mitte[a * 3 + ax] - mitte[b * 3 + ax]);
      idx.set(s, von); teil = von + (anz >> 1);
    }
    const links = neu(), rechts = neu();
    info[kn * 2] = -rechts - 1; info[kn * 2 + 1] = links;
    stapel.push([rechts, teil, bis], [links, von, teil]);
  }
  return { pos, idx, box, info };
}

// Nächster Treffer der Strecke o + t·d (d Einheitsvektor, 0 ≤ t ≤ weit). Gibt { t, tri } oder null.
// Rechnet wie der Raycaster von three (Möller-Trumbore, beidseitig).
export function baumStrahl(baum, ox, oy, oz, dx, dy, dz, weit) {
  const { pos, idx, box, info } = baum;
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
  let bestT = weit, bestTri = -1;
  const stapel = [0];
  while (stapel.length) {
    const kn = stapel.pop(), b = kn * 6;
    // Strecke gegen Quader
    let t0 = 0, t1 = bestT, a, c;
    a = (box[b] - ox) * ix; c = (box[b + 3] - ox) * ix; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
    a = (box[b + 1] - oy) * iy; c = (box[b + 4] - oy) * iy; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
    a = (box[b + 2] - oz) * iz; c = (box[b + 5] - oz) * iz; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) continue;
    const i0 = info[kn * 2];
    if (i0 < 0) { stapel.push(-i0 - 1, info[kn * 2 + 1]); continue; }
    for (let j = i0, e = i0 + info[kn * 2 + 1]; j < e; j++) {
      const tri = idx[j], p = tri * 9;
      const axx = pos[p], ayy = pos[p + 1], azz = pos[p + 2];
      const e1x = pos[p + 3] - axx, e1y = pos[p + 4] - ayy, e1z = pos[p + 5] - azz;
      const e2x = pos[p + 6] - axx, e2y = pos[p + 7] - ayy, e2z = pos[p + 8] - azz;
      const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      let DdN = dx * nx + dy * ny + dz * nz, sign;
      if (DdN > 0) sign = 1; else if (DdN < 0) { sign = -1; DdN = -DdN; } else continue;
      const qx = ox - axx, qy = oy - ayy, qz = oz - azz;
      // q × e2 und e1 × q
      const DdQxE2 = sign * (dx * (qy * e2z - qz * e2y) + dy * (qz * e2x - qx * e2z) + dz * (qx * e2y - qy * e2x));
      if (DdQxE2 < 0) continue;
      const DdE1xQ = sign * (dx * (e1y * qz - e1z * qy) + dy * (e1z * qx - e1x * qz) + dz * (e1x * qy - e1y * qx));
      if (DdE1xQ < 0 || DdQxE2 + DdE1xQ > DdN) continue;
      const QdN = -sign * (qx * nx + qy * ny + qz * nz);
      if (QdN < 0) continue;
      const t = QdN / DdN;
      if (t <= bestT) { bestT = t; bestTri = tri; }
    }
  }
  return bestTri < 0 ? null : { t: bestT, tri: bestTri };
}
