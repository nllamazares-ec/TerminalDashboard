// Nico: jopo castaño, remera blanca, zapatillas celestes, y su dino. Referencia: tools/sprites/hojas/nico*.png
import * as THREE from "three";
import { ovoide, capsula, caja, unir, cortar, comun, suave, mechones, malla, pieza } from "./formas.js";
import { personaje } from "./motor.js";
import { cabeza, tonoCara, tronco, arrugas, armar, flexible, prioridad, azar } from "./cuerpo.js";
import { crearLibro, HUELLA } from "./libro.js";
import { vivirNico } from "./nico_clips.js";

const { sin, abs, max } = Math;
const C = { piel: "#eab083", pelo: "#5a3220", remera: "#e2cdb8", pantalon: "#322b3a", zapa: "#3f8fdc", suela: "#fbf6ec", cordon: "#d8ecfa", dino: "#47464b" };

// ───────────────────────── pelo ─────────────────────────
// Peinado hacia adelante y para arriba: los mechones nacen atrás, a la izquierda, y rematan en un jopo a la derecha.
const casco = cortar(.9, ovoide(0, 9.7, -.9, 8.1, 7.7, 7.4, 2.4), unir(1, ovoide(0, 2.6, 8, 7, 7.9, 7.6, 3.4), (x, y, z) => max(y - 7 + max(0, -z - 1) * .8, -z - 5)));
const mechas = [];
for (let i = 0; i < 46; i++) {
  const u = azar(i) * 2 - 1, w = azar(i + 60), x0 = u * 6.4, z0 = -6 + w * 8.4, alto = 14 + 1.6 * (1 - u * u) + w * .5, k = .8 + azar(i + 17) * .5, sube = .3 + w * .9 + max(0, u) * .5;
  mechas.push({ pts: [[x0 * .95, alto - 2.2, z0], [x0 * .96 + .5 * k, alto - .4, z0 + 2 * k], [x0 + 1.4 * k, alto + sube * .7, z0 + 4.4 * k], [x0 + 2.4 * k, alto + sube * 1.7 * k, z0 + 5.9 * k]], radios: [2, 1.9, 1.45, .4] });
}
for (let i = 0; i < 8; i++) { const x = -5.6 + i * 1.6; mechas.push({ pts: [[x, 11.6, 5], [x + .3, 13, 7], [x + .9, 14.8 + i * .16, 7.7], [x + 1.7, 16 + i * .27, 7.2]], radios: [1.4, 1.6, 1.35, .45] }); }   // el jopo
for (const l of [-1, 1]) for (let i = 0; i < 7; i++) { const z = -5.5 + i * 1.25; mechas.push({ pts: [[l * 7, 13, z], [l * 8, 10.6, z - .3], [l * 7.8, 7.6 - (i > 4 ? .6 : 0), z - .6]], radios: [1.4, 1.2, .5] }); }
for (let i = 0; i < 9; i++) { const x = (i - 4) * 1.6; mechas.push({ pts: [[x, 9, -7.2], [x * 1.02, 5.6, -7.9], [x * 1.04, 3.2 + azar(i) * 1.2, -8.2]], radios: [1.5, 1.3, .5] }); }
const pelo = mechones(.2, casco, mechas);
const tonoPelo = (x, y, z) => { const n = pelo.cual(x, y, z), t = (n < 0 ? .6 : .66 + azar(n + 4) * .7) * (.72 + .8 * suave(9, 17, y)); return [t, t, t * .96]; };

const remera = unir(.4, tronco(.15), comun(.3, tronco(.35), (x, y) => max(-2.2 - y, y + 1.2))), cuelloR = comun(.2, capsula([0, 9.1, .1], [0, 9.6, .2], 3.3), (x, y) => abs(y - 9.3) - .55), cuello = capsula([0, 8.6, .1], [0, 11, .3], 2.4);
const manga = comun(.3, unir(.4, capsula([0, .3, 0], [0, -3, 0], 2.3, 2.55)), (x, y) => -2.9 - y), brazo = capsula([0, -1.5, 0], [0, -4.4, 0], 1.6, 1.55);
const puntera = (x, y, z) => { const b = suave(3.7, 4.3, z) * suave(-5.6, -6.2, y); return [1 + b * 12, 1 + b * 2.6, 1 + b * .35]; };   // punta blanca

// ───────────────────────── el dino ─────────────────────────
// El del juego de Chrome: cada letra es un cuadradito del dibujo de perfil y dice a qué hueso va.
//   c cabeza · m mandíbula · t torso · o cola · b bracito · p pata de atrás · q pata de adelante
const PERFIL = [
  "...........cccccccc.",
  "..........cccccccccc",
  "..........cccccccccc",
  "..........cccccccccc",
  "..........cccccccccc",
  "..........cccccccccc",
  "..........mmmmmm....",
  "..........mmmmmmmmm.",
  "o........ttttt......",
  "o.......tttttt......",
  "oo....ttttttttbbb...",
  "ooo..tttttttttb.b...",
  "ooooottttttttt......",
  "ooooottttttttt......",
  ".oooottttttttt......",
  "..oootttttttt.......",
  "...oottttttt........",
  ".....tttttt.........",
  ".....ppp.qq.........",
  ".....pp...q.........",
  ".....p....q.........",
  ".....pp...qq........",
];
export const U = .72;                                          // lado de cada cuadradito
const grosor = { c: () => 2.35, m: () => 2.05, t: y => y > 12 ? 1.75 : 2.5, o: (y, x) => .55 + x * .4, b: () => .55, p: () => .85, q: () => .85 };
// forma de un hueso: una caja por cada tramo de letras iguales · (x, y) del perfil → (z, y) del personaje
function parte(letra, [ox, oy], lado = 0) {
  const cajas = [];
  PERFIL.forEach((f, r) => { for (let i = 0; i < 20; i++) if (f[i] === letra && f[i - 1] !== letra) {
    let j = i; while (f[j + 1] === letra) j++;
    const y = 21 - r, paso = letra === "o" ? 1 : j - i + 1;
    for (let a = i; a <= j; a += paso) cajas.push(caja(lado, (y + .5 - oy) * U, ((a + a + paso) / 2 - ox) * U, grosor[letra](y, a), .5 * U + .02, paso / 2 * U + .02, .08));
  } });
  return unir(.02, ...cajas);
}
export function crearDino() {
  const m = (f, b, c = C.dino, pr = 1, tono) => prioridad(pieza(malla(f, b, .3, { tono }), c), pr), lomo = (x, y, z) => 1 + .35 * suave(1, 5, y) + .1 * sin(z * 3) * sin(x * 4);
  const ojo = (n, filas) => { const g = new THREE.Group(), f = unir(.01, ...[-1, 1].flatMap(l => filas.map(([y, z, hy, hz]) => caja(l * 2.35, y, z, .35, hy, hz, .05)))); g.add(pieza(malla(f, [-3.2, 0, -1, 3.2, 6, 5], .2), { furioso: "#ff4a3a", cerrado: "#77757c" }[n] || "#fffdf6")); return prioridad(g, 4); };
  const CAD = [8, 5], CUE = [11.5, 13.5];                      // cadera y nuca, en cuadraditos del perfil
  const en = ([ax, ay], [bx, by], x = 0) => [x, (ay - by) * U, (ax - bx) * U];
  const p = personaje({
    huesos: {
      cuerpo: { pos: [0, 5 * U, 0], piezas: { cuerpo: m(parte("t", CAD), [-3.4, -2, -4, 3.4, 8.4, 6], C.dino, 1, lomo) } },
      cabeza: { en: "cuerpo", pos: en(CUE, CAD), piezas: { cabezaD: m(parte("c", CUE), [-3.2, -1, -2.2, 3.2, 7, 7], C.dino, 2, lomo),
        ojo_abierto: ojo("abierto", [[(19.5 - 13.5) * U, .9 * U, .72, .72]]), ojo_cerrado: ojo("cerrado", [[(19.1 - 13.5) * U, .9 * U, .2, .9]]), ojo_furioso: ojo("furioso", [[(19.4 - 13.5) * U, .9 * U, .5, .8]]) } },
      mandibula: { en: "cabeza", pos: [0, 2.2 * U, -.8 * U], piezas: { mandibula: m(parte("m", [CUE[0] - .8, CUE[1] + 2.2]), [-3, -3.4, -2, 3, 1.4, 7]), lengua: m(caja(0, .1, 2.6, 1.6, .28, 3, .1), [-2.2, -.6, -1, 2.2, .8, 6.4], "#d8404c", 3) } },
      cola: { en: "cuerpo", pos: en([5, 8.5], CAD), piezas: { cola: m(parte("o", [5, 8.5]), [-3.2, -3.6, -4.4, 3.2, 5, 1.2]) } },
      bracitos: { en: "cuerpo", pos: en([14, 11.5], CAD), piezas: { bracitos: m(unir(.01, parte("b", [14, 11.5], -1.6), parte("b", [14, 11.5], 1.6)), [-3, -1.6, -1, 3, 1.4, 3]) } },
      pataI: { en: "cuerpo", pos: en([6.5, 5], CAD, -1.5), piezas: { pataI: m(parte("p", [6.5, 5]), [-2, -4.4, -2, 2, 1.4, 2]) } },
      pataD: { en: "cuerpo", pos: en([10, 5], CAD, 1.5), piezas: { pataD: m(parte("q", [10, 5]), [-2, -4.4, -2, 2, 1.4, 2.4]) } },
    },
    poses: { parado: {} }, variantes: { ojo: { abierto: "ojo_abierto", cerrado: "ojo_cerrado", furioso: "ojo_furioso" } }, caraNormal: { ojo: "abierto" },
  });
  p.flexibles = [];
  return p;
}

// la pelota, roja con una franja blanca
function crearPelota() {
  const f = ovoide(0, 0, 0, 2.7, 2.7, 2.7), m = (f, c, pr) => prioridad(pieza(malla(f, [-3.4, -3.4, -3.4, 3.4, 3.4, 3.4], .3), c), pr);
  const p = personaje({ huesos: { pelota: { pos: [0, 0, 0], piezas: { goma: m(f, "#e5383b", 1), franja: m(comun(.05, ovoide(0, 0, 0, 2.8, 2.8, 2.8), (x, y) => abs(y) - .55), "#fff6e8", 2) } } }, poses: { parado: {} }, variantes: {}, caraNormal: {} });
  p.flexibles = [];
  return p;
}

// ───────────────────────── Nico ─────────────────────────
export function crearNico(particulas) {
  const uPelo = { value: new THREE.Vector4() }, m = (f, b, c, pr = 1, tono, paso = .4) => prioridad(pieza(malla(f, b, paso, { tono }), c), pr);
  const p = armar({
    c: { piel: C.piel, pantalon: C.pantalon, zapa: C.zapa, suela: C.suela, cordon: C.cordon }, puntera,
    caras: { tinta: { c: "#3d2116" } },
    torso: { remera: m(remera, [-7, -4, -6, 7, 11, 6], C.remera, 1, arrugas(.08)), cuelloR: m(cuelloR, [-4, 8, -4, 4, 10.6, 4.4], "#dcc3ab", 2), cuello: m(cuello, [-3, 6, -3, 3, 13.5, 3], C.piel, 0) },
    cabeza: {
      cara: prioridad(pieza(malla(cabeza, [-10.5, -1.5, -8.5, 10.5, 15.5, 9], .5, { tono: tonoCara, tapa: casco }), C.piel), 0),
      pelo: pieza(malla(pelo, [-13, 0, -13, 13, 23, 13], .45, { tono: tonoPelo, peso: (x, y, z) => suave(12, 20, y + z * .3) ** 1.4 }), C.pelo, { rezago: uPelo }),
    },
    brazo: l => { const g = new THREE.Group(); g.add(m(brazo, [-3, -7, -3, 3, 1, 3], C.piel, 1), m(manga, [-3.4, -4, -3.4, 3.4, 3.2, 3.4], C.remera, 1, arrugas(.1))); return g; },
  });
  flexible(p, "cabeza", [0, 18, 2], uPelo, { frec: 3, amort: .18, tope: 1.3, giro: .16 });
  const dino = p.dino = crearDino(), pelota = crearPelota(), libro = crearLibro({ tapa: "#8a4f2a", dibujo: HUELLA });
  p.cuerpos = { nico: p, dino, pelota, libroNico: libro };
  return vivirNico(p, dino, pelota, libro, particulas);
}
