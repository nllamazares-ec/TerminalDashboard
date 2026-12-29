// Formas suaves para los personajes 3D.
// Cada forma es una función (x, y, z) → distancia a la superficie (negativa adentro). Se combinan fundiéndose
// entre sí, como plastilina, y malla() las convierte en una superficie lisa. Sin modelos ni programas externos.
import * as THREE from "three";

const { min, max, abs, hypot } = Math;
const entre = (v, a, b) => v < a ? a : v > b ? b : v;
export const suave = (a, b, v) => { const t = entre((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ───────────────────────── formas básicas ─────────────────────────
// p = 2 es un elipsoide; más alto, más parecido a una caja de bordes blandos
export const ovoide = (cx, cy, cz, rx, ry, rz, p = 2) => {
  const r = min(rx, ry, rz);
  return (x, y, z) => ((abs((x - cx) / rx) ** p + abs((y - cy) / ry) ** p + abs((z - cz) / rz) ** p) ** (1 / p) - 1) * r;
};
// de un punto a otro, con radio distinto en cada punta
export const capsula = (a, b, ra, rb = ra) => {
  const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, l = dx * dx + dy * dy + dz * dz || 1;
  return (x, y, z) => {
    const t = entre(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l, 0, 1);
    return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - ra - (rb - ra) * t;
  };
};
export const caja = (cx, cy, cz, hx, hy, hz, r) => (x, y, z) => {
  const a = abs(x - cx) - hx + r, b = abs(y - cy) - hy + r, c = abs(z - cz) - hz + r;
  return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r;
};

// ───────────────────────── combinaciones ─────────────────────────
const fundir = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; };
export const unir = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = fundir(d, f[i](x, y, z), k); return d; };
export const cortar = (k, a, b) => (x, y, z) => -fundir(-a(x, y, z), b(x, y, z), k);          // a sin b
export const comun = (k, a, b) => (x, y, z) => -fundir(-a(x, y, z), -b(x, y, z), k);          // lo que comparten
export const espejo = f => (x, y, z) => f(abs(x), y, z);

// Muchos mechones sobre una base. Cada uno: { pts: [[x, y, z], …], radios: […] }. Los que están lejos se saltean.
export function mechones(k, base, lista) {
  const ms = lista.map(({ pts, radios }) => {
    const c = [0, 1, 2].map(i => pts.reduce((a, p) => a + p[i], 0) / pts.length);
    return { c, R: max(...pts.map((p, i) => hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + radios[i])), f: unir(.5, ...pts.slice(1).map((p, i) => capsula(pts[i], p, radios[i], radios[i + 1]))) };
  });
  const forma = (x, y, z) => {
    let d = base(x, y, z);
    for (const { c, R, f } of ms) if (hypot(x - c[0], y - c[1], z - c[2]) - R < d + k) d = fundir(d, f(x, y, z), k);
    return d;
  };
  // qué mechón está más cerca de un punto (-1 = la base), para darle un tono propio a cada uno
  forma.cual = (x, y, z) => {
    let d = base(x, y, z), n = -1;
    ms.forEach(({ c, R, f }, i) => { if (hypot(x - c[0], y - c[1], z - c[2]) - R < d) { const e = f(x, y, z); if (e < d) { d = e; n = i; } } });
    return n;
  };
  return forma;
}

// ───────────────────────── superficie ─────────────────────────
// caja: [x1, y1, z1, x2, y2, z2] que contiene la forma; paso: tamaño de la cuadrícula (más chico, más liso)
// tono(x, y, z): 1 = el color de la pieza; menos, más oscuro (o [r, g, b]). peso(x, y, z): cuánto se balancea (0 a 1).
// tapa: otra forma que también le hace sombra (por ejemplo, el pelo sobre la cara).
// Si los modelos se leen ya armados (modelos.js), las superficies no hacen falta: ahorrar(true) las deja vacías.
let ahorra = false;
export const ahorrar = si => { ahorra = si; };
export function malla(f, [x1, y1, z1, x2, y2, z2], paso = .6, { tono, peso, tapa } = {}) {
  if (ahorra) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([], 3)); g.setAttribute("color", new THREE.Float32BufferAttribute([], 3)); g.setIndex([]); return g; }
  const nx = Math.ceil((x2 - x1) / paso) + 1, ny = Math.ceil((y2 - y1) / paso) + 1, nz = Math.ceil((z2 - z1) / paso) + 1;
  const d = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  // por bloques: si el centro está lejos de la superficie, el bloque entero queda adentro o afuera
  const B = 5, lejos = B * paso * 1.6;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(x1 + (i + B / 2) * paso, y1 + (j + B / 2) * paso, z1 + (k + B / 2) * paso), directo = abs(c) > lejos;
    for (let kk = k; kk < min(nz, k + B); kk++) for (let jj = j; jj < min(ny, j + B); jj++) for (let ii = i; ii < min(nx, i + B); ii++)
      d[id(ii, jj, kk)] = directo ? c : f(x1 + ii * paso, y1 + jj * paso, z1 + kk * paso);
  }
  const vert = new Int32Array(d.length).fill(-1), pos = [], idx = [], col = [], pes = [];
  const todo = tapa ? (x, y, z) => min(f(x, y, z), tapa(x, y, z)) : f;
  const E = .03;
  const normal = (x, y, z) => {
    const a = f(x + E, y, z) - f(x - E, y, z), b = f(x, y + E, z) - f(x, y - E, z), c = f(x, y, z + E) - f(x, y, z - E), l = hypot(a, b, c) || 1;
    return [a / l, b / l, c / l, l / (2 * E)];
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0;
    const borde = (a, b, c, e, g, h) => {
      const p = d[id(i + a, j + b, k + c)], q = d[id(i + e, j + g, k + h)];
      if (p < 0 === q < 0) return;
      const t = p / (p - q); n++; sx += a + (e - a) * t; sy += b + (g - b) * t; sz += c + (h - c) * t;
    };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { borde(0, a, b, 1, a, b); borde(a, 0, b, a, 1, b); borde(a, b, 0, a, b, 1); }
    if (!n) continue;
    let p = [x1 + (i + sx / n) * paso, y1 + (j + sy / n) * paso, z1 + (k + sz / n) * paso], m;
    m = normal(...p);                                          // acercar el punto a la superficie exacta
    const e = entre(f(...p) / max(m[3], .3), -paso * .5, paso * .5);
    p = [p[0] - m[0] * e, p[1] - m[1] * e, p[2] - m[2] * e];
    m = normal(...p);
    vert[id(i, j, k)] = pos.length / 3; pos.push(...p);
    // rincones más oscuros: se mira si, alejándose de la superficie, hay algo cerca
    let o = 0;
    for (const h of [.7, 1.6, 3]) o += entre((h - todo(p[0] + m[0] * h, p[1] + m[1] * h, p[2] + m[2] * h)) / h, 0, 1);
    const luz = 1 - .6 * suave(.15, 2.2, o), c = tono ? tono(...p) : 1;
    for (let v = 0; v < 3; v++) col.push(luz * (c[v] ?? c));
    if (peso) pes.push(peso(...p));
  }
  const cara = (a, b, c, e, alReves) => { if (min(a, b, c, e) < 0) return; if (alReves) idx.push(a, c, b, a, e, c); else idx.push(a, b, c, a, c, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = d[id(i, j, k)] < 0;
    if (a !== d[id(i + 1, j, k)] < 0) cara(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !a);
    if (a !== d[id(i, j + 1, k)] < 0) cara(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !a);
    if (a !== d[id(i, j, k + 1)] < 0) cara(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  if (peso) g.setAttribute("peso", new THREE.Float32BufferAttribute(pes, 1));
  g.setIndex(idx);
  return g;
}

// z de la superficie vista de frente en (x, y): para apoyar ojos, boca y cejas sobre la cara
export function frente(f, x, y, desde = 14) {
  let z = desde;
  for (let i = 0; i < 200 && z > -desde; i++) { const d = f(x, y, z); if (d < .01) break; z -= max(.02, d * .5); }
  return z;
}

// ───────────────────────── pieza ─────────────────────────
// Una superficie con su color, colgada de un hueso. No se dibuja: voxel.js la convierte en cubitos. En las piezas que son
// variantes (ojos, boca, faro) "visible" elige cuál se ve. rezago: lo que la dobla según el peso de cada vértice (fisica.js).
export function pieza(geo, color, { rezago } = {}) {
  const m = new THREE.Mesh(geo);
  m.layers.disableAll();                                       // ni ella ni su sombra; lo que cuelga de ella, sí
  m.userData.color = new THREE.Color(color); m.userData.rezago = rezago;
  return m;
}
