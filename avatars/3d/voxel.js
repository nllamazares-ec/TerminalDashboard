// Convierte las piezas de un personaje en cubitos, hueso por hueso, así conserva las articulaciones, el movimiento y la
// física. El líquido también es de cubitos: se ven los que quedan bajo la superficie que calcula fisica.js.
import * as THREE from "three";

const { abs, floor, ceil, min, max, hypot, sin } = Math;
const ruido = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
export const clave = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
const deClave = k => [floor(k / 1048576) - 512, floor(k / 1024) % 1024 - 512, k % 1024 - 512];
// si dos piezas caen en el mismo cubito gana la de número más alto (por defecto, 1)
const PRIORIDAD = { cara: 0, remera: 0, torsoH: 0, barba: 2, solapas: 2, bolsillos: 2, cinto: 2, chaleco: 2, cejas: 3, antiparras: 3, detalles: 3, anteojos: 5 };
const PIEL = { cara: 1, remera: 1 }, LIMPIO = { anteojos: 1 };          // lo que se pone verde y lo que no junta hollín

// ───────────────────────── de malla a cubitos ─────────────────────────
// Devuelve Map(clave → { c: [r, g, b], peso }). Las piezas macizas se llenan por dentro; las finas (un marco, un
// cordón) y las huecas (el frasco) se siguen por la superficie, porque entre cubito y cubito se perderían.
function cubitos(malla, matriz, v, hueca) {
  const g = malla.geometry, P = g.attributes.position, C = g.attributes.color, W = g.attributes.peso, I = g.index;
  const base = malla.userData.color, pts = [];
  for (let i = 0; i < P.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(matriz));
  const T = [];
  let area = 0, volumen = 0;
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < I.count; i += 3) {
    const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], [a, b, c] = t.map(j => pts[j]);
    n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    const A = n.length() / 2;
    if (A < 1e-7) continue;
    area += A; volumen += a.dot(n) / 6;
    T.push({ t, a, b, c, A, n: n.clone().normalize() });
  }
  const fina = hueca || 2 * abs(volumen) / area < 1.1 * v, celdas = new Map(), hundir = (volumen < 0 ? -1 : 1) * (fina ? min(.3 * v, abs(volumen) / area * .7) : .3 * v);   // siempre hacia adentro
  // color: promedio de puntos repartidos por la superficie
  for (const { t, a, b, c, A, n } of T) {
    const k = max(1, ceil(max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (v * .4))), peso = A / (k * k);
    for (let i = 0; i < k; i++) for (let j = 0; j < 2 * (k - i) - 1; j++) {
      const s = j % 2, u = (i + (s ? 2 : 1) / 3) / k, w = ((j - s) / 2 + (s ? 2 : 1) / 3) / k, q = 1 - u - w;
      const x = floor((a.x * q + b.x * u + c.x * w - n.x * hundir) / v), y = floor((a.y * q + b.y * u + c.y * w - n.y * hundir) / v), z = floor((a.z * q + b.z * u + c.z * w - n.z * hundir) / v);
      const id = clave(x, y, z);
      let e = celdas.get(id);
      if (!e) celdas.set(id, e = { c: [0, 0, 0], peso: 0, A: 0 });
      for (let h = 0; h < 3; h++) e.c[h] += peso * (C ? C.getComponent(t[0], h) * q + C.getComponent(t[1], h) * u + C.getComponent(t[2], h) * w : 1);
      if (W) e.peso += peso * (W.getX(t[0]) * q + W.getX(t[1]) * u + W.getX(t[2]) * w);
      e.A += peso;
    }
  }
  const B = [base.r, base.g, base.b], salida = new Map();
  const listo = e => ({ c: e.c.map((x, h) => x / e.A * B[h]), peso: e.peso / e.A });
  if (fina) { for (const [id, e] of celdas) if (e.A > .32 * v * v) salida.set(id, listo(e)); return salida; }
  // relleno: por cada columna se buscan los cruces con la superficie y se llena entre pares
  const col = new Map();
  for (const { a, b, c } of T) {
    const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
    if (abs(d) < 1e-9) continue;
    for (let x = floor(min(a.x, b.x, c.x) / v); x <= max(a.x, b.x, c.x) / v; x++) for (let y = floor(min(a.y, b.y, c.y) / v); y <= max(a.y, b.y, c.y) / v; y++) {
      const px = (x + .50013) * v, py = (y + .50037) * v;
      const u = ((b.y - c.y) * (px - c.x) + (c.x - b.x) * (py - c.y)) / d, w = ((c.y - a.y) * (px - c.x) + (a.x - c.x) * (py - c.y)) / d;
      if (u < 0 || w < 0 || u + w > 1) continue;
      const id = clave(x, y, 0);
      if (!col.has(id)) col.set(id, []);
      col.get(id).push(a.z * u + b.z * w + c.z * (1 - u - w));
    }
  }
  for (const [id, zs] of col) {
    const [x, y] = deClave(id);
    zs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < zs.length; i += 2) for (let z = ceil(zs[i] / v - .5); (z + .5) * v < zs[i + 1]; z++) {
      let e = celdas.get(clave(x, y, z));
      if (!e) {                                                // sin superficie propia: toma el color de los vecinos
        e = { c: [0, 0, 0], peso: 0, A: 0 };
        for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) { const o = celdas.get(clave(x + p, y + q, z + r)); if (o) { o.c.forEach((k, h) => { e.c[h] += k; }); e.peso += o.peso; e.A += o.A; } }
      }
      salida.set(clave(x, y, z), e.A ? listo(e) : { c: B, peso: 0 });
    }
  }
  return salida;
}

// ───────────────────────── de cubitos a malla ─────────────────────────
const CARAS = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] }, { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] }, { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const ESQUINAS = [[0, 0], [1, 0], [1, 1], [0, 1]], OCLUSION = [.6, .76, .89, 1];
const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
// Las caras a la vista, en números chicos para poder guardarlas (ver modelos.js): lugar del cubito, para dónde mira,
// sombra de cada esquina, color, mancha y peso. solidos: cubitos de otras mallas que también tapan caras y dan sombra.
export function caras(celdas, solidos = celdas, conPeso = false) {
  const pos = [], dir = [], som = [], col = [], man = [], pes = [];
  const hay = p => celdas.has(clave(...p)) || solidos.has(clave(...p)), byte = x => Math.round(max(0, min(1, x)) * 255);
  const pesoEn = q => {                                        // promedio de los cubitos que tocan la esquina: sin grietas al doblarse
    let s = 0, k = 0;
    for (let a = -1; a < 1; a++) for (let b = -1; b < 1; b++) for (let c = -1; c < 1; c++) { const e = celdas.get(clave(q[0] + a, q[1] + b, q[2] + c)); if (e) { s += e.peso; k++; } }
    return k ? s / k : 0;
  };
  for (const [id, e] of celdas) {
    const p = deClave(id), t = .95 + ruido(...p) * .1;
    const mancha = e.limpio ? 9 : .12 + .5 * ruido(floor(p[0] / 4), floor(p[1] / 4), floor(p[2] / 4)) + .4 * ruido(p[1], p[2], p[0]);   // manchones, no puntitos
    CARAS.forEach(({ n, u, v: w }, k) => {
      const f = suma(p, n);
      if (hay(f)) return;
      const o = p.map((x, i) => x + max(0, n[i]));
      let luz = 0;
      ESQUINAS.forEach(([a, b], h) => {
        const du = a ? 1 : -1, dv = b ? 1 : -1, s1 = +hay(suma(f, u, du)), s2 = +hay(suma(f, w, dv)), s3 = +hay(suma(suma(f, u, du), w, dv));
        luz |= (s1 && s2 ? 0 : 3 - s1 - s2 - s3) << 2 * h;
        if (conPeso) pes.push(byte(pesoEn(suma(suma(o, u, a), w, b))));
      });
      pos.push(...p); dir.push(k | (e.piel ? 8 : 0)); som.push(luz); man.push(byte(mancha / 1.1)); col.push(...e.c.map(x => byte(Math.sqrt(x * t))));
    });
  }
  return { pos: new Int16Array(pos), dir: new Uint8Array(dir), som: new Uint8Array(som), col: new Uint8Array(col), man: new Uint8Array(man), pes: conPeso ? new Uint8Array(pes) : null };
}
export function aGeometria({ pos, dir, som, col, man, pes }, v) {
  const n = dir.length, P = new Float32Array(n * 12), N = new Float32Array(n * 12), C = new Float32Array(n * 12), M = new Float32Array(n * 8), W = pes && new Float32Array(n * 4), I = new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const c = CARAS[dir[i] & 7], piel = dir[i] >> 3, sucia = man[i] === 255 ? 9 : man[i] / 255 * 1.1;
    for (let h = 0; h < 4; h++) {
      const k = i * 4 + h, [a, b] = ESQUINAS[h], l = OCLUSION[som[i] >> 2 * h & 3];
      for (let x = 0; x < 3; x++) {
        P[k * 3 + x] = (pos[i * 3 + x] + max(0, c.n[x]) + c.u[x] * a + c.v[x] * b) * v;
        N[k * 3 + x] = c.n[x]; C[k * 3 + x] = (col[i * 3 + x] / 255) ** 2 * l;
      }
      M[k * 2] = piel; M[k * 2 + 1] = sucia; if (W) W[k] = pes[k] / 255;
    }
    const l = h => som[i] >> 2 * h & 3, q = i * 4;
    I.set(OCLUSION[l(0)] + OCLUSION[l(2)] >= OCLUSION[l(1)] + OCLUSION[l(3)] ? [q, q + 1, q + 2, q, q + 2, q + 3] : [q + 1, q + 2, q + 3, q + 1, q + 3, q], i * 6);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, t] of [["position", P, 3], ["normal", N, 3], ["color", C, 3], ["marca", M, 2], ["peso", W, 1]]) if (a) g.setAttribute(k, new THREE.BufferAttribute(a, t));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
export const geometria = (celdas, v, solidos) => aGeometria(caras(celdas, solidos), v);

// Ojo dibujado sobre la grilla: la pupila queda justo en el medio del blanco, y los dos ojos son espejo uno del otro.
function ojo(malla, matriz, v, celdas) {
  const c = new THREE.Vector3().applyMatrix4(matriz), lado = c.x < 0 ? -1 : 1, z0 = floor(c.z / v), k = malla.userData.color;
  const medio = Math.round(2 * abs(c.x) / v), par = medio % 2;  // centro en medios cubitos: decide si el ancho es par o impar
  const w = max(2 - par, 2 * Math.round((1.7 / v - par) / 2) + par), h = max(2, Math.round(2.4 / v)), borde = max(1, Math.round(.8 / v));
  const x0 = (medio - w) / 2, y0 = Math.round(c.y / v - h / 2), W = w + 2 * borde;
  for (let i = -borde; i < w + borde; i++) for (let j = -1; j <= h; j++) {
    const lateral = i === -borde || i === w + borde - 1, punta = j < 0 || j === h;
    if (W > 3 && lateral && punta) continue;                   // esquinas redondeadas
    const x = lado > 0 ? x0 + i : -1 - x0 - i, negro = i >= 0 && i < w && !punta && !(w > 3 && (i === 0 || i === w - 1) && (j === 0 || j === h - 1));
    const luz = w > 3 && j === h - 2 && i === (lado > 0 ? w - 2 : 1);
    for (let z = 0; z < 3; z++) celdas.set(clave(x, y0 + j, z0 - z), { c: negro && !luz && !z ? [k.r, k.g, k.b] : [.9, .9, .87], peso: 0, limpio: true });
  }
}

// Gesto dibujado cubito por cubito (ver pegatina en fran.js y gestos en cuerpo.js): se apoya sobre lo que haya en la cara, parejo por delante.
function pegar({ x0, y0, filas, ojo: esOjo, tinta }, v, celdas, base, quien) {
  const frente = new Map(), c = new THREE.Color(), pintar = [];
  for (const id of base.keys()) { if (quien.get(id) > 2) continue; const [x, y, z] = deClave(id), k = clave(x, y, 0); if (!(frente.get(k) >= z)) frente.set(k, z); }
  let adelante = -99;
  for (const l of esOjo ? [-1, 1] : [1]) for (let y = floor((y0 - filas.length * .5) / v); y * v < y0; y++) for (let x = floor(x0 / v); x * v < x0 + filas[0].length * .5; x++) {
    const ch = filas[floor((y0 - (y + .5) * v) / .5)]?.[floor(((x + .5) * v - x0) / .5)], X = l > 0 ? x : -1 - x, z = frente.get(clave(X, y, 0));
    if (!ch || ch === "." || z === undefined) continue;
    adelante = max(adelante, z); pintar.push([X, y, z, ch]);
  }
  for (const [x, y, z, ch] of pintar) { c.set(tinta[ch]); for (let k = z; k <= adelante; k++) celdas.set(clave(x, y, k), { c: [c.r, c.g, c.b], peso: 0, limpio: true }); }
}

// ───────────────────────── personaje ─────────────────────────
// Dos pasos: cubicar() calcula los cubitos (lento; se puede hacer una sola vez y guardar) y montar() los pone en los huesos.
// p: lo que devuelve personaje() · v: lado de cada cubito (más chico, más detalle)
export function cubicar(p, v) {
  const mallas = [], variante = {}, inv = new THREE.Matrix4(), m = new THREE.Matrix4(), paredes = {};
  for (const vs of Object.values(p.def.variantes)) for (const n of Object.values(vs)) variante[n] = true;
  p.raiz.updateMatrixWorld(true);
  const agregar = (hueso, celdas, solidos, rezago, sigue, vidrio) => { if (celdas.size) mallas.push({ hueso, sigue: sigue || null, rezago: !!rezago, vidrio: !!vidrio, caras: caras(celdas, solidos, !!rezago) }); };
  for (const [nombre, h] of Object.entries(p.def.huesos)) {
    const hueso = p.huesos[nombre], base = new Map(), quien = new Map(), vars = {}, vidrio = new Map(), dibujados = [];
    let rezago = null;
    inv.copy(hueso.matrixWorld).invert();
    for (const [n, pieza] of Object.entries(h.piezas || {})) {
      const pr = pieza.userData.pr ?? PRIORIDAD[n] ?? 1, esVidrio = /^vidrio\d?$/.test(n);
      pieza.traverse(o => {
        if (o.userData.pegatina) { dibujados.push([n, o]); return; }
        if (!o.userData.color) return;
        if (o.userData.ojo) { dibujados.push([n, o]); return; }
        const cs = cubitos(o, m.multiplyMatrices(inv, o.matrixWorld), v, esVidrio);
        rezago ||= o.userData.rezago;
        const destino = esVidrio ? vidrio : variante[n] ? vars[n] ||= new Map() : base;
        if (PIEL[n] || LIMPIO[n]) for (const e of cs.values()) { e.piel = PIEL[n]; e.limpio = LIMPIO[n]; }
        for (const [id, e] of cs) if (destino !== base || !(quien.get(id) > pr)) { destino.set(id, e); if (destino === base) quien.set(id, pr); }
      });
      if (variante[n]) vars[n] ||= new Map();
    }
    for (const [n, o] of dibujados) if (o.userData.pegatina) pegar(o.userData.pegatina, v, vars[n], base, quien); else ojo(o, m.multiplyMatrices(inv, o.matrixWorld), v, vars[n] || base);
    // las variantes (de ojos o de boca) reemplazan los mismos cubitos de la cara; donde una no llega, va la cara
    const todas = new Map(base);
    for (const grupo of Object.values(p.def.variantes)) {
      const suyas = Object.values(grupo).filter(n => vars[n]), piel = new Map();
      for (const id of new Set(suyas.flatMap(n => [...vars[n].keys()]))) {
        if (quien.get(id) > 4) { for (const n of suyas) vars[n].delete(id); continue; }   // lo tapa el marco
        if (base.has(id)) { piel.set(id, base.get(id)); base.delete(id); }
      }
      for (const n of suyas) {
        for (const [id, e] of piel) if (!vars[n].has(id)) vars[n].set(id, e);
        agregar(nombre, vars[n], base, null, n);
      }
    }
    agregar(nombre, base, todas, rezago);
    agregar(nombre, vidrio, vidrio, null, null, true);
    if (vidrio.size) paredes[nombre] = vidrio;
  }

  // líquido: un cubito por celda dentro del frasco; se ven los que quedan bajo la superficie
  const aguas = (p.liquidos || []).map(L => {
    const celdas = [], pared = paredes[L.hueso];
    for (let x = -8; x < 8; x++) for (let z = -8; z < 8; z++) for (let y = -12; y < 12; y++)
      if (hypot((x + .5) * v, (z + .5) * v) < L.radio((y + .5) * v) + .3 * v && !pared.has(clave(x, y, z))) celdas.push(x, y, z);
    return new Int16Array(celdas);
  });
  return { v, mallas, aguas };
}

// Agrega a un material de Three.js lo que necesitan los cubitos:
//   rezago: dobla la malla según el peso de cada vértice
//   tinte: x = piel verde, y = hollín (atributo marca: x = 1 si es piel, y = a partir de cuánto hollín se mancha)
function inyectar(mat, { rezago, tinte }) {
  mat.onBeforeCompile = s => {
    let cab = "", v = "";
    if (rezago) {
      s.uniforms.uRezago = rezago;
      cab += "attribute float peso;\nuniform vec4 uRezago;\n";
      v = "{ float a = uRezago.w * peso; transformed = vec3(transformed.x * cos(a) + transformed.z * sin(a), transformed.y, transformed.z * cos(a) - transformed.x * sin(a)) + uRezago.xyz * peso; }\n";
    }
    if (tinte) {
      s.uniforms.uTinte = tinte; cab += "attribute vec2 marca;\nuniform vec2 uTinte;\n";
      s.vertexShader = s.vertexShader.replace("#include <color_vertex>", `#include <color_vertex>
        if (marca.x > .5) vColor.rgb = mix(vColor.rgb, vec3(.122, .418, .012) * clamp(dot(vColor.rgb, vec3(.3, .59, .11)) / .45, .7, 1.25), uTinte.x);
        if (marca.y < uTinte.y) vColor.rgb = vColor.rgb * .12 + vec3(.006);`);
    }
    s.vertexShader = cab + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n${v}`);
  };
  mat.customProgramCacheKey = () => [!!rezago, !!tinte].join();
  return mat;
}
// Devuelve { actualizar, destruir }: actualizar() va antes de dibujar cada cuadro.
export function montar(p, datos) {
  const { v } = datos, mallas = [], variantes = [], tirar = [], tinte = p.uTinte;
  for (const { hueso, sigue, rezago, vidrio, caras: q } of datos.mallas) {
    const g = aGeometria(q, v), H = p.huesos[hueso], dobla = rezago ? p.flexibles.find(f => f.hueso === H).uniforme : null;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, ...(vidrio && { transparent: true, opacity: .2, depthWrite: false }) });
    const malla = new THREE.Mesh(g, dobla || tinte ? inyectar(mat, { rezago: dobla, tinte }) : mat);
    malla.castShadow = malla.receiveShadow = !vidrio;
    if (dobla) malla.customDepthMaterial = inyectar(new THREE.MeshDepthMaterial(), { rezago: dobla });
    malla.userData.voxel = true;                               // para encontrarla entre las piezas (dante_clips.js le pone la rueda al rojo)
    if (sigue) variantes.push([malla, p.piezas[sigue]]);
    H.add(malla); mallas.push(malla); tirar.push(g, mat);
  }
  const aguas = datos.aguas.map((lugares, i) => {
    const L = p.liquidos[i], celdas = [];
    for (let k = 0; k < lugares.length; k += 3) celdas.push([0, 1, 2].map(h => (lugares[k + h] + .5) * v));
    const caja = new THREE.BoxGeometry(v, v, v), mat = new THREE.MeshLambertMaterial();
    const agua = new THREE.InstancedMesh(caja, mat, celdas.length), M = new THREE.Matrix4();
    agua.frustumCulled = false;
    L.grupo.add(agua); mallas.push(agua); tirar.push(caja, mat, agua);
    return { L, celdas, agua, mat, M };
  });
  const claro = new THREE.Color(), hondo = new THREE.Color(), BLANCO = new THREE.Color("#ffffff");

  return {
    actualizar() {
      for (const [malla, pieza] of variantes) malla.visible = pieza.visible;
      for (const { L, celdas, agua, mat, M } of aguas) {
        const { x, y, z, w } = L.plano.value, ola = L.ola.value;
        hondo.copy(L.color); claro.copy(hondo).lerp(BLANCO, .1); mat.emissive.copy(hondo).multiplyScalar(L.brillo * .45);
        const vetas = L.vetas || 0, giro = floor(L.ola.value.y * 9);       // mientras se mezcla, cubitos del color que se agrega dan vueltas adentro
        let n = 0;
        for (const c of celdas) {
          const d = w + ola.x * sin(c[0] * 2.3 + ola.y * 11) * Math.cos(c[2] * 2.1 + ola.y * 8) - (x * c[0] + y * c[1] + z * c[2]);
          if (d < 0) continue;
          agua.setMatrixAt(n, M.makeTranslation(...c)); agua.setColorAt(n, vetas > .02 && ruido(c[0], c[1] + giro * v, c[2]) < vetas * (d < v * 2 ? 1.6 : .7) ? L.agregado : d < v ? claro : hondo); n++;
        }
        agua.count = n; agua.instanceMatrix.needsUpdate = true;
        if (agua.instanceColor) agua.instanceColor.needsUpdate = true;
      }
    },
    destruir() { for (const x of mallas) x.removeFromParent(); for (const x of tirar) x.dispose(); },
  };
}
