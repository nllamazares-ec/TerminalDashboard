// Podio en 3D, de cubitos: cada píxel del podio de avatars/engine.js es un cubito. Las medidas y los colores están
// copiados de ahí (BLOCKS, DIGITS, LAUREL y CONFETI son privados de engine.js); si cambian allá, hay que cambiarlos acá.
import * as THREE from "three";
import { geometria, clave } from "./voxel.js";

const { sin, cos, abs, max, min, floor, PI } = Math;
export const PIXEL = 37 / 44;                                  // Fran mide 37 de alto; en el podio 2D, 44 píxeles
const DIGITS = {
  1: ["...##...", "..###...", ".####...", "...##...", "...##...", "...##...", "...##...", "...##...", "...##...", ".######.", ".######."],
  2: [".#####..", "##...##.", ".....##.", ".....##.", "....##..", "...##...", "..##....", ".##.....", "##......", "#######.", "#######."],
  3: [".#####..", "##...##.", ".....##.", ".....##.", "..####..", ".....##.", ".....##.", ".....##.", "##...##.", ".#####..", "........"],
};
const LAUREL = ["...#.", "..##.", ".#.#.", "##.#.", ".#.##", "#..#.", "##.#.", ".###.", "..#.."];
const BLOCKS = [
  { lugar: 2, x: 6, h: 30, lid: "#9a9aa0", lidL: "#c6c6ca", lidD: "#6c6c72", front: "#38373d", speck: "#42414a", num: "#ebe6dc", laurel: "#8a8a90", frame: "left" },
  { lugar: 3, x: 118, h: 24, lid: "#b0623a", lidL: "#d08a5a", lidD: "#7e4128", front: "#45291f", speck: "#523126", num: "#efdcc4", laurel: "#a85a36" },
  { lugar: 1, x: 62, h: 40, lid: "#e0a93a", lidL: "#f4cb62", lidD: "#a8762a", front: "#3a3024", speck: "#45392a", num: "#f4cb62", laurel: "#d9a23a", frame: "both" },
];
const CONFETI = ["#e8b04a", "#ffe08a", "#e0566a", "#5aa9e6", "#7bd389", "#f4f1e8"];
const ANCHO = 290, MEDIO = 145, BW = 56, FONDO = 19;            // FONDO: medio bloque de profundidad, en cubitos
// dónde se para cada uno, en unidades: [x, alto]. El 4.º va en el piso, a la derecha.
export const LUGARES = { 1: [(90 - MEDIO) * PIXEL, 40 * PIXEL], 2: [(34 - MEDIO) * PIXEL, 30 * PIXEL], 3: [(146 - MEDIO) * PIXEL, 24 * PIXEL], 4: [(233 - MEDIO) * PIXEL, 0] };

const azar = (x, y = 0, z = 0) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
const rgb = {}, color = c => rgb[c] ||= new THREE.Color(c).toArray();
const aMalla = (celdas, dentro) => {
  const m = new THREE.Mesh(geometria(celdas, PIXEL, dentro ? { has: dentro } : celdas), new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.castShadow = m.receiveShadow = true;
  return m;
};
const deClave = k => [floor(k / 1048576) - 512, floor(k / 1024) % 1024 - 512, k % 1024 - 512];

// ───────────────────────── bloques ─────────────────────────
function bloque(b) {
  const celdas = new Map(), x1 = b.x - MEDIO, x2 = x1 + BW - 1, tapa = b.h - 6;   // la tapa ocupa los 6 de arriba y sobresale 1
  const dentro = id => { const [x, y, z] = deClave(id), s = y >= tapa ? 1 : 0; return y >= 0 && y < b.h && x >= x1 - s && x <= x2 + s && abs(z + .5) < FONDO + s; };
  const poner = (x, y, z, c) => celdas.set(clave(x, y, z), { c: color(c), peso: 0 });
  for (let y = 0; y < b.h; y++) {
    const s = y >= tapa ? 1 : 0, f = b.h - 1 - y;                // f: fila desde arriba, como en el dibujo
    for (let x = x1 - s; x <= x2 + s; x++) for (let z = -FONDO - s; z < FONDO + s; z++) {
      const borde = x === x1 - s || x === x2 + s || z === -FONDO - s || z === FONDO + s - 1;
      if (!borde && f) continue;                                // por dentro no hace falta: no se ve
      const u = z === FONDO + s - 1 ? x + MEDIO : x === x1 - s || x === x2 + s ? z + 200 : x + MEDIO;
      let c;
      if (s) c = f === 0 ? (borde ? b.lidL : (x * 5 + z * 3) % 9 === 0 ? b.lidL : b.lid) : f === 4 ? b.lidD : f === 5 ? b.lidD : (u * 5 + f * 3) % 9 === 0 ? b.lidL : b.lid;
      else c = b.frame && x - x1 < 2 || b.frame === "both" && x2 - x < 2 ? b.lidD : (u * 7 + f * 13) % 11 === 0 ? b.speck : b.front;
      poner(x, y, z, c);
    }
  }
  // número y laureles en relieve
  const dx = x1 + (BW - 8) / 2, arriba = tapa - 1 - (floor((b.h - 6 - 11) / 2) + 1);
  DIGITS[b.lugar].forEach((r, i) => [...r].forEach((ch, j) => { if (ch === "#") for (const k of [0, 1]) poner(dx + j, arriba - i, FONDO + k, b.num); }));
  LAUREL.forEach((r, i) => [...r].forEach((ch, j) => { if (ch === "#") for (const x of [dx - 8 + j, dx + 11 + 4 - j]) poner(x, arriba - 1 - i, FONDO, b.laurel); }));
  return aMalla(celdas, dentro);
}

// ───────────────────────── pasto ─────────────────────────
function pasto() {
  const celdas = new Map(), poner = (x, y, z, c) => celdas.set(clave(x, y, z), { c: color(c), peso: 0 });
  // isla de bordes redondeados y desparejos
  const esta = (x, z) => (abs(x + .5) / (MEDIO + 1)) ** 7 + (abs(z - 3) / 38) ** 4 < 1 - .16 * azar(floor(x / 3), floor(z / 3));
  const ocupado = (x, z) => BLOCKS.some(b => x > b.x - MEDIO && x < b.x - MEDIO + BW - 1 && abs(z + .5) < FONDO - 1);   // debajo de los bloques no se ve
  const CAPAS = ["#7d9a3e", "#5d7a2e", "#5d7a2e", "#3f5222"];
  for (let x = -MEDIO - 2; x < MEDIO + 2; x++) for (let z = -38; z < 44; z++) if (esta(x, z)) {
    const orilla = !esta(x + 1, z) || !esta(x - 1, z) || !esta(x, z + 1) || !esta(x, z - 1), r = azar(x, z);
    if (!ocupado(x, z)) poner(x, -1, z, r < .07 ? "#8dab49" : r > .92 ? "#6d8a34" : CAPAS[0]);
    if (orilla) for (let y = 1; y < 4; y++) poner(x, -1 - y, z, CAPAS[y]);
  }
  const mata = (x, z, h) => { for (let i = 0; i < h; i++) poner(x, i, z, i === h - 1 ? "#9ab84e" : "#6d8a34"); poner(x + 2, 0, z, "#6d8a34"); poner(x + 2, 1, z, "#9ab84e"); poner(x - 1, 0, z, "#6d8a34"); };
  // las matas del dibujo van adelante de los bloques, y hay otras repartidas
  [[2, 3], [12, 2], [36, 3], [58, 4], [70, 2], [96, 3], [114, 4], [124, 2], [150, 3], [168, 3], [176, 2], [214, 3], [252, 2], [272, 3], [286, 2]].forEach(([x, h], i) => { const X = max(-136, min(136, x - MEDIO)), z = 22 + floor(azar(i, 5) * 9); if (esta(X + 2, z) && esta(X - 1, z)) mata(X, z, h); });
  for (let i = 0; i < 26; i++) { const x = floor(azar(i, 1) * 268) - 134, z = floor(azar(i, 2) * 56) - 28; if (esta(x + 3, z) && esta(x - 2, z) && !BLOCKS.some(b => x > b.x - MEDIO - 4 && x < b.x - MEDIO + BW + 3 && abs(z) < FONDO + 3) && !(abs(x - 88) < 20 && abs(z) < 20)) mata(x, z, 2 + floor(azar(i, 3) * 2)); }
  const piedra = (x, z) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { poner(x + i, 0, z + k, i ? "#8a8680" : "#6e6a64"); poner(x + i, 1, z + k, "#8a8680"); if (i % 3 && k === 1) poner(x + i, 2, z + k, "#a8a49e"); } };
  piedra(16 - MEDIO, 27); piedra(165 - MEDIO, 24); piedra(120, -14);
  return aMalla(celdas);
}

// ───────────────────────── confeti ─────────────────────────
// Papelitos que caen siempre sobre el 1.º. Todo sale del tiempo, así no hay nada que acumular.
function confeti(n = 54) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(PIXEL * 1.9, PIXEL * .95, .22), new THREE.MeshLambertMaterial(), n), O = new THREE.Object3D(), [cx, piso] = LUGARES[1];
  m.frustumCulled = false; m.castShadow = true;
  for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(CONFETI[i % CONFETI.length]));
  return { malla: m, tic(t) {
    for (let i = 0; i < n; i++) {
      const dura = 3.4 + azar(i, 1) * 2.4, q = (t / dura + azar(i, 2)) % 1, f = azar(i, 3) * 6;
      O.position.set(cx + (azar(i, 4) - .5) * 58 + sin(t * 1.7 + f) * 2.2, piso + 60 * (1 - q) + .3, (azar(i, 5) - .5) * 34 + cos(t * 1.4 + f) * 1.6);
      const v = q > .985 ? 0 : 1;                              // recién apoyado, queda chato
      O.rotation.set((t * (2 + azar(i, 6) * 3) + f) * v + (1 - v) * PI / 2, f, sin(t * 3 + f) * .8 * v);
      O.scale.setScalar(min(1, q / .08) * min(1, (1 - q) / .04)); O.updateMatrix(); m.setMatrixAt(i, O.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  } };
}

// ───────────────────────── podio ─────────────────────────
// Está fijo, centrado en x = 0 y con el pasto en y = 0; cada personaje va a su lugar (LUGARES).
export function crearPodio() {
  const grupo = new THREE.Group(), papeles = confeti(), bloques = BLOCKS.map(bloque);
  grupo.add(...bloques, pasto(), papeles.malla);
  papeles.tic(0);
  return {
    grupo, tic: papeles.tic,
    // ocupado(lugar) => si hay alguien: los bloques vacíos se apagan, y sin 1.º no hay confeti
    ocupar(ocupado) {
      BLOCKS.forEach((b, i) => bloques[i].material.color.setScalar(ocupado(b.lugar) ? 1 : .32));
      papeles.malla.visible = ocupado(1);
    },
    // alto de lo que hay debajo de un punto, para que las gotas y los escombros caigan donde corresponde
    piso(x, z) {
      x = x / PIXEL + MEDIO; const alto = abs(z) > (FONDO + 1) * PIXEL ? 0 : max(0, ...BLOCKS.map(b => x > b.x - 1 && x < b.x + BW + 1 ? b.h : 0));
      return alto || x > 0 && x < ANCHO && abs(z) < 32 ? alto * PIXEL : -999;
    },
  };
}
