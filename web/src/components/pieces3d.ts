// Pièces 3D de forme Staunton, le modèle international des tournois.
// Tout est dessiné ici pour l'application : aucun modèle repris d'ailleurs.
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Pt = [number, number];                    // rayon (ou x), hauteur

// Courbe douce passant par des points.
function curve(points: Pt[], per = 6): Pt[] {
  const c = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return c.getPoints((points.length - 1) * per).map((p) => [Math.max(0, p.x), p.y]);
}
function ball(radius: number, center: number, from = -0.9): Pt[] {
  return Array.from({ length: 15 }, (_, i) => {
    const a = from + ((Math.PI / 2 - from) * i) / 14;
    return [Math.max(0, radius * Math.cos(a)), center + radius * Math.sin(a)] as Pt;
  });
}
const lathe = (points: Pt[], segments = 48) =>
  new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments, -Math.PI / 2);

// Socle lesté : pied, doucine, puis filet.
const foot = (r: number): Pt[] => [
  [0, 0], [r - 0.012, 0], [r, 0.012], [r, 0.05], [r - 0.012, 0.062], [r - 0.03, 0.066],
  ...curve([[r - 0.03, 0.07], [r - 0.045, 0.115], [r - 0.095, 0.155], [r - 0.12, 0.17]]),
  [r - 0.1, 0.174], [r - 0.092, 0.186], [r - 0.1, 0.198], [r - 0.125, 0.202],
];
// Fût creusé qui monte jusqu'à la collerette (hauteur h, rayon c).
function body(r: number, stem: number, h: number, c: number): Pt[] {
  const r0 = r - 0.128, dy = h - 0.205;
  return [
    ...foot(r),
    ...curve([[r0, 0.205], [stem + (r0 - stem) * 0.42, 0.205 + dy * 0.25], [stem + (r0 - stem) * 0.1, 0.205 + dy * 0.62], [stem, h]]),
    [c - 0.02, h + 0.008], [c, h + 0.02], [c - 0.02, h + 0.034], [stem + 0.03, h + 0.042],
    [c * 0.72, h + 0.048], [c * 0.75, h + 0.058], [c * 0.72, h + 0.068], [stem * 0.95, h + 0.074],
  ];
}

const pawn = () => [lathe([...body(0.27, 0.075, 0.4, 0.15), ...ball(0.125, 0.585)])];

function rook() {
  const tower = lathe([
    ...body(0.3, 0.155, 0.47, 0.215),
    ...curve([[0.165, 0.55], [0.175, 0.59], [0.225, 0.63]]), [0.232, 0.64], [0.232, 0.7], [0, 0.7],
  ]);
  // six créneaux
  const merlons = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3 + 0.13, b = ((i + 1) * Math.PI) / 3 - 0.13;
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.232, a, b, false);
    s.absarc(0, 0, 0.16, b, a, true);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.095, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(0, 0.695, 0);
  });
  return [tower, ...merlons];
}

function bishop() {
  const h = 0.6;
  const base = lathe([...body(0.3, 0.08, h, 0.165), [0, h + 0.076]]);
  const head = lathe([
    ...curve([[0.066, h + 0.07], [0.125, h + 0.135], [0.138, h + 0.2], [0.105, h + 0.3], [0.045, h + 0.385], [0.024, h + 0.4]], 14),
    ...ball(0.036, h + 0.432, -0.8),
  ], 96);
  // l'entaille oblique de la mitre
  const p = head.attributes.position as THREE.BufferAttribute;
  const n = new THREE.Vector2(-0.62, 0.785);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    if (y > h + 0.385 || x < 0.015) continue;
    const d = Math.abs((x - 0.06) * n.x + (y - (h + 0.235)) * n.y);
    if (d < 0.02) p.setX(i, 0.015 + (x - 0.015) * 0.25);
  }
  head.computeVertexNormals();
  return [base, head];
}

function queen() {
  const h = 0.8;
  const g = lathe([
    ...body(0.33, 0.095, h, 0.2),
    ...curve([[0.092, h + 0.08], [0.112, h + 0.16], [0.155, h + 0.24], [0.212, h + 0.3]], 8),
    [0.214, h + 0.31], [0.21, h + 0.332], [0.185, h + 0.334], [0.165, h + 0.3],
    ...curve([[0.16, h + 0.298], [0.12, h + 0.335], [0.05, h + 0.358], [0.026, h + 0.362]]),
    ...ball(0.042, h + 0.395, -0.85),
  ], 90);
  // couronne festonnée
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > h + 0.325 && y < h + 0.336 && Math.hypot(x, z) > 0.18)
      p.setY(i, y - 0.05 * Math.pow(Math.abs(Math.cos(Math.atan2(z, x) * 4.5)), 4));
  }
  g.computeVertexNormals();
  return [g];
}

function king() {
  const h = 0.87;
  const g = lathe([
    ...body(0.345, 0.105, h, 0.212),
    ...curve([[0.1, h + 0.08], [0.122, h + 0.17], [0.165, h + 0.26], [0.205, h + 0.32]], 8),
    [0.212, h + 0.328], [0.212, h + 0.345], [0.2, h + 0.355],
    ...curve([[0.195, h + 0.357], [0.13, h + 0.39], [0.055, h + 0.41], [0.04, h + 0.425], [0, h + 0.43]]),
  ]);
  // croix pattée
  const y = h + 0.51, a = 0.022, b = 0.045, l = 0.082;
  const s = new THREE.Shape();
  const pts: Pt[] = [[-b, -l - 0.015], [b, -l - 0.015], [a, -a], [l, -b], [l, b], [a, a], [b, l], [-b, l], [-a, a], [-l, b], [-l, -b], [-a, -a]];
  pts.forEach(([px, py], i) => (i ? s.lineTo(px, py) : s.moveTo(px, py)));
  s.closePath();
  const cross = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2 });
  cross.translate(0, y, -0.0175);
  return [g, cross];
}

function knight() {
  const base = lathe([...foot(0.31), [0.205, 0.21], [0.215, 0.222], [0.205, 0.236], [0, 0.24]]);
  // profil : poitrail, ganache, bouche, chanfrein, oreille, puis crinière en vagues
  const front = curve([[0.13, 0.23], [0.165, 0.33], [0.145, 0.43], [0.085, 0.51], [0.06, 0.57], [0.1, 0.585], [0.155, 0.565], [0.2, 0.54],
    [0.235, 0.545], [0.262, 0.585], [0.258, 0.635], [0.215, 0.7], [0.15, 0.785], [0.1, 0.845], [0.082, 0.875]], 5);
  const mane: Pt[] = [[0.074, 0.945], [0.045, 0.885], [0.0, 0.895], [-0.045, 0.872], [-0.052, 0.852], [-0.1, 0.835], [-0.108, 0.808],
    [-0.15, 0.772], [-0.15, 0.742], [-0.185, 0.695], [-0.18, 0.665], [-0.207, 0.61], [-0.198, 0.58], [-0.217, 0.52], [-0.205, 0.49], [-0.212, 0.42],
    [-0.195, 0.33], [-0.165, 0.23]];
  const s = new THREE.Shape();
  [...front, ...mane].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.022, bevelSegments: 5 });
  g.translate(0, 0, -0.07);
  // plus large à l'encolure, plus fin vers le museau et les oreilles
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const nose = 1 - 0.42 * THREE.MathUtils.smoothstep(x, 0.08, 0.27) * THREE.MathUtils.smoothstep(y, 0.45, 0.55);
    p.setZ(i, p.getZ(i) * nose * (1.2 - 0.42 * THREE.MathUtils.smoothstep(y, 0.25, 0.95)));
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = toCreasedNormals(mergeVertices(g, 1e-4), 0.75);
  const dot = (r: number, x: number, y: number, z: number) => new THREE.SphereGeometry(r, 14, 10).scale(1.25, 1, 0.6).translate(x, y, z);
  return [base, g, dot(0.02, 0.105, 0.74, 0.096), dot(0.02, 0.105, 0.74, -0.096), dot(0.011, 0.24, 0.625, 0.068), dot(0.011, 0.24, 0.625, -0.068)];
}

const MAKERS: Record<string, () => THREE.BufferGeometry[]> = { P: pawn, R: rook, N: knight, B: bishop, Q: queen, K: king };
const cache: Record<string, THREE.BufferGeometry[]> = {};
export const pieceGeometries = (type: string) => (cache[type] ??= MAKERS[type]());
// rayon du socle, pour le filet doré
export const BASE_RADIUS: Record<string, number> = { P: 0.27, R: 0.3, N: 0.31, B: 0.3, Q: 0.33, K: 0.345 };
