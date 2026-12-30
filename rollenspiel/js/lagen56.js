// Lagen der Kleidung: Schwingt ein Bein unter Rock oder Mantel, liegt der Schenkel in manchen Bildern ein paar Zentimeter vor dem Tuch und sticht hindurch.
// Darum gibt jede Lage beim Zeichnen eine Tiefe an, die ein Stück näher an der Kamera liegt, die äußere weiter als die innere. Bildort, Licht, Schatten
// und Nebel rechnen mit dem echten Ort, nur die Tiefe entscheidet zugunsten der äußeren Lage. Kostet ein paar Rechenschritte je Punkt und keinen Bildpunkt.
// _LAGE steht in der Datei (ein Byte, 128 = nichts, 1,25 Millimeter je Schritt): positiv nur auf der zugewandten Seite, damit man durch einen Schlitz
// weiter die Innenseite hinter dem Bein sieht; negativ rundum gleich viel (Arme, Hände, Waffe).
// Dazu der Kontakt aus kontakt56.js: Die Punkte der Kleidung weichen Beinen und Armen aus (Stärke und Luft in den anderen drei Bytes von _LAGE).
import * as T from 'drei';
import { BEINE, ARME, WERTE, LUFT, NICHTS } from './kontakt56.js?v=n0.135';

const { attribute, positionView, positionGeometry, positionLocal, normalLocal, modelViewMatrix, cameraProjectionMatrix, referenceBuffer, Fn, If, Loop, int, vec2, vec3, vec4, float, dot, normalize, length, clamp, mix, step, abs, max, sqrt, select, smoothstep } = T.TSL;
function tiefe(bild) {
  const l = attribute('_lage', 'vec4').x.mul(255).sub(128).div(800), weit = length(positionView);
  const zu = clamp(dot(normalize(modelViewMatrix.mul(vec4(normalLocal, 0)).xyz), positionView.negate().div(weit)).mul(4), 0, 1);
  const vor = abs(l).mul(mix(float(1), zu, step(0, l))).min(weit.mul(.5));
  const nah = cameraProjectionMatrix.mul(vec4(positionView.mul(float(1).sub(vor.div(weit))), 1));
  return vec4(bild.xy, nah.z.div(nah.w).mul(bild.w), bild.w);
}
const P = T.MeshStandardNodeMaterial.prototype, sonst = P.setupModelViewProjection;
P.setupModelViewProjection = function (b) {
  const bild = sonst.call(this, b);
  return b.geometry?.attributes?._lage ? tiefe(bild) : bild;
};

// ---------- Kontakt: nach dem Skelett, vor Licht und Tiefe; dieselbe Rechnung wie GLSL in kontakt56.js ----------
T.Mesh.prototype.kontakt56 = NICHTS;   // held.js setzt an der Kleidung die Kapseln der Figur
const ausweichen = Fn(() => {
  const K = referenceBuffer('kontakt56.wert', 'vec4', WERTE), l = attribute('_lage', 'vec4'), m = K.element(int(WERTE - 1)).x.toVar(), luft = l.w.mul(LUFT).mul(m).toVar();
  If(m.greaterThan(0).and(l.y.add(l.z).greaterThan(0.008)), () => {
    const P = positionLocal.toVar(), P0 = positionLocal.toVar(), um = vec3(0).toVar(), oN = vec3(0).toVar(), oD = vec3(0).toVar(), oB = vec3(0).toVar();
    If(l.z.greaterThan(0.004), () => { Loop({ start: int(0), end: int(ARME), type: 'int', condition: '<' }, ({ i }) => {
      const A = K.element(i.mul(2).add(BEINE * 4)), B = K.element(i.mul(2).add(BEINE * 4 + 1)), d = B.xyz.sub(A.xyz).toVar(), e = P.sub(A.xyz).toVar(), t = clamp(dot(e, d).div(dot(d, d)), 0, 1).toVar(); e.subAssign(d.mul(t));
      const r = mix(A.w, B.w, t).add(luft.mul(0.5)).toVar(), w = length(e).toVar(); If(w.lessThan(r).and(w.greaterThan(1e-5)), () => { P.addAssign(e.mul(r.div(w).sub(1).mul(l.z))); });
    }); });
    If(l.y.greaterThan(0.004), () => { Loop({ start: int(0), end: int(BEINE), type: 'int', condition: '<' }, ({ i }) => {
      const j = i.mul(4).toVar(), A = K.element(j), B = K.element(j.add(1)), X = K.element(j.add(2)), Z = K.element(j.add(3)), d = B.xyz.sub(A.xyz).toVar(), lang = length(d).toVar(); d.divAssign(lang);
      const e = P.sub(A.xyz).toVar(), a = dot(e, d).toVar(), t = clamp(a, 0, lang).toVar(), ue = abs(a.sub(t)).toVar(), r = mix(A.w, B.w, t.div(lang)).add(luft).toVar(), glied = i.mod(int(3)).toVar(); e.subAssign(d.mul(t));
      const q0 = normalize(positionGeometry.xz.sub(vec2(X.w, Z.w)).add(vec2(1e-5))).toVar(), n = X.xyz.mul(q0.x).add(Z.xyz.mul(q0.y)).toVar(); n.subAssign(d.mul(dot(n, d))); const nl = length(n).toVar(); n.divAssign(max(nl, 1e-4));
      If(glied.equal(int(0)), () => { oN.assign(n); oD.assign(d); oB.assign(B.xyz); });
      If(ue.lessThan(r), () => {
        If(glied.equal(int(2)), () => { const w = length(e).toVar(); If(w.lessThan(r).and(w.greaterThan(1e-5)), () => { P.addAssign(e.mul(r.div(w).sub(1).mul(l.y))); um.assign(e.div(w)); }); }).ElseIf(nl.greaterThan(0.05), () => {
          const g = e.sub(d.mul(dot(e, d))).toVar(), h = dot(g, n).toVar(), q = sqrt(max(dot(g, g).sub(h.mul(h)), 0)).toVar(), s = select(q.lessThan(r.mul(0.7071)), sqrt(max(r.mul(r).sub(q.mul(q)), 0)), r.mul(1.41421).sub(q)).sub(h).toVar();
          If(s.greaterThan(0), () => {
            const tief = select(glied.equal(int(0)), float(0.10), float(0.08)).mul(m).toVar(), f = smoothstep(tief, tief.mul(1.4), s).oneMinus().mul(smoothstep(r.mul(0.25), r, ue).oneMinus()).mul(smoothstep(0.05, 0.4, nl)).mul(smoothstep(r.mul(0.95), r.mul(1.3), q).oneMinus()).toVar();
            // Stark gebeugtes Knie: Was auf dem Schenkel liegt, liegt nicht unter dem Unterschenkel
            If(glied.equal(int(1)), () => { const v = P.sub(oB).toVar(); f.mulAssign(smoothstep(0, r, h.negate()).mul(smoothstep(0, r.mul(0.6), dot(v, oN))).mul(smoothstep(0, r, dot(v, oD)).oneMinus()).oneMinus()); });
            s.mulAssign(f.mul(l.y));
            P.addAssign(n.mul(s)); um.assign(normalize(g.add(n.mul(s))));
          });
        });
      });
    }); });
    const k = smoothstep(0, m.mul(0.02), length(P.sub(P0))).mul(0.8).toVar();
    If(k.greaterThan(0).and(dot(um, um).greaterThan(0.5)), () => { const n = normalize(normalLocal).toVar(); normalLocal.assign(normalize(mix(n, um.mul(select(dot(n, um).lessThan(0), float(-1), float(1))), k))); });
    positionLocal.assign(P);
  });
}, 'void');
const N = T.NodeMaterial.prototype, ortSonst = N.setupPosition;   // auch der Schattenwurf rechnet damit
N.setupPosition = function (b) {
  const ort = ortSonst.call(this, b);
  if (b.object.isSkinnedMesh && b.geometry?.attributes?._lage) ausweichen();
  return ort;
};
