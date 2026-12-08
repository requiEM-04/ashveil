// Daten der Menü-Szene „Der Schlund“: Hintergrund und Tiefe (aus Blender, Irrlicht-Kerne entfernt), Kerzenflammen und
// Irrlicht-Plätze (Anteile der Bildgröße), das Ashveil-Zeichen als GLB
const HIER = new URL('./', import.meta.url).href;
export const HG = HIER + 'schlund.jpg';
export const HG_GROESSE = [2048, 1152];
export const TIEFE = HIER + 'schlund_tiefe.png';
export const KERZEN = [[0.57378, 0.65148, 0.00781], [0.69299, 0.65148, 0.00781], [0.58459, 0.65234, 0.00781], [0.57652, 0.66102, 0.00781], [0.68506, 0.66797, 0.00781], [0.59668, 0.67144, 0.00781], [0.58032, 0.67318, 0.00781], [0.592, 0.67405, 0.00781], [0.68839, 0.67665, 0.00781], [0.51588, 0.8329, 0.00781], [0.52144, 0.83464, 0.00781], [0.50708, 0.83724, 0.00781], [0.53604, 0.84071, 0.00781], [0.51413, 0.84332, 0.00608], [0.54529, 0.84418, 0.00781], [0.54825, 0.84679, 0.00781], [0.53169, 0.85634, 0.00781], [0.91174, 0.64887, 0.00781], [0.93, 0.64887, 0.00781], [0.91431, 0.65668, 0.00781]];
export const WISPS = [[0.418, 0.344], [0.315, 0.342]];
export const LOGO = new URL('../../modelle/logo/ashveil_logo.glb?v=n0.14b', import.meta.url).href;
