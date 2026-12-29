// Andy: rulos cobrizos, buzo crema, música y mate. Referencia: tools/sprites/hojas/andy*.png
import * as THREE from "three";
import { ovoide, capsula, caja, unir, cortar, comun, espejo, suave, mechones, malla, pieza } from "./formas.js";
import { personaje } from "./motor.js";
import { cabeza, tonoCara, tronco, arrugas, armar, mano, flexible, prioridad, azar } from "./cuerpo.js";
import { vivirAndy } from "./andy_clips.js";

const { sin, cos, sqrt, abs, max, min, hypot, floor } = Math;
const C = { piel: "#eeb48c", pelo: "#8c533a", buzo: "#d2b08a", pantalon: "#443c30", zapa: "#dcc4a2", suela: "#fff3dc", cordon: "#c9a983",
  rojo: "#c81f2a", hueso: "#f3e6cc", madera: "#7a4527", oscuro: "#2a1712", metal: "#bdb3a4", calabaza: "#96502f", piano: "#6a3322", pianoL: "#8f4c30" };

// ───────────────────────── rulos ─────────────────────────
const casco = cortar(1, ovoide(0, 9.6, -.9, 8.1, 7.1, 7.2, 2.3), ovoide(0, 3.4, 8, 7.6, 7, 7.6, 2.8));
const rulos = [];
for (let i = 0, N = 96; i < N; i++) {
  const a = i * 2.39996, h = 1 - (i + .5) / N * 1.62, r = sqrt(max(0, 1 - h * h)), ux = cos(a) * r, uz = sin(a) * r;
  const p = [ux * 7.2, 9.7 + h * 6.2, -.9 + uz * 6.4];
  if (p[2] > 1.5 && p[1] < 11.4) continue;                     // la cara queda libre
  if (abs(p[0]) > 5 && p[1] < 6.6 && p[2] > -3) continue;      // y las orejas
  // cada rulo sale, se enrosca hacia un costado y cae
  const g = a + (azar(i) > .5 ? 1 : -1) * 1.5, vx = cos(g), vz = sin(g), k = .85 + azar(i + 5) * .55;
  const q = (s, l, y) => [p[0] + ux * s * k + vx * l * k, p[1] + h * s * k + y * k, p[2] + uz * s * k + vz * l * k];
  rulos.push({ pts: [p, q(1.7, .1, .6), q(2.9, 1, .9), q(3.1, 2.4, .1), q(2.2, 3.1, -.9)], radios: [1.6, 1.45, 1.2, .95, .4] });
}
for (let i = 0; i < 9; i++) {                                  // flequillo: cae sobre la frente, desparejo
  const x = (i - 4) * 1.75, z = 7.2 - abs(x) * .3, l = azar(i + 20) * 1.1;
  rulos.push({ pts: [[x * .9, 14.6, z - 1.6], [x, 13, z + .3], [x + .5, 11.4, z + .8], [x + (i % 2 ? .9 : -.4), 10 - l, z + .4]], radios: [1.6, 1.5, 1.2, .55] });
}
const pelo = mechones(.2, casco, rulos);
const tonoPelo = (x, y, z) => { const n = pelo.cual(x, y, z), lejos = suave(7.4, 10.6, hypot(x, (y - 9.7) * 1.1, z + .9)), t = (n < 0 ? .5 : .74 + azar(n + 7) * .55) * (.55 + .5 * lejos), l = lejos * .3; return [t * (1 + l), t * (1 + l * 1.2), t * (1 + l * 1.1)]; };

// ───────────────────────── ropa ─────────────────────────
const buzo = unir(.5, tronco(.35), comun(.3, tronco(.75), (x, y) => max(-2.4 - y, y + .6)));
const tejido = (x, y, z) => arrugas(.13)(x, y, z) * (y < -.6 ? .9 + .1 * (floor(Math.atan2(x, z) * 9) & 1) : 1);
const cuelloBuzo = comun(.2, capsula([0, 9.3, .1], [0, 9.7, .2], 3.6), (x, y) => abs(y - 9.4) - .75);
const cuello = capsula([0, 8.6, .1], [0, 11, .3], 2.4);
const manga = unir(.6, capsula([0, .2, 0], [0, -4.1, 0], 2.35, 2.5), ovoide(0, -3, -.3, 2.6, 2.4, 2.6));
const puno = caja(0, -1.4, 0, 2.2, .75, 2.2, .7);

// ───────────────────────── guitarra (x = hacia el clavijero, z = hacia adelante) ─────────────────────────
const chapa = (f, z, e) => (x, y, zz) => { const a = f(x, y, 0), b = abs(zz - z) - e; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0); };
const cuerpoG = chapa(unir(1.2, capsula([-5.6, .1, 0], [-4.6, .2, 0], 3.7), capsula([-1.6, .2, 0], [-1, .1, 0], 2.9), capsula([-1, 2.1, 0], [2, 3.4, 0], 1.05, .8), capsula([-1, -1.9, 0], [1.5, -3, 0], 1, .7)), 0, .8);
const plancha = chapa(unir(.8, capsula([-4.6, -.9, 0], [-.8, -.2, 0], 1.7, 2.3), capsula([-.6, 1.4, 0], [1, 2.6, 0], .9, .5), capsula([-.6, -1.4, 0], [.6, -2.3, 0], .9, .5)), 1, .3);
function guitarra() {
  const m = (f, b, c, pr = 1) => prioridad(pieza(malla(f, b, .3), c), pr);
  return {
    cuerpoG: m(cuerpoG, [-10.5, -5, -2, 4, 5.5, 2], C.rojo), plancha: m(plancha, [-7.5, -4, 0, 3, 4, 2], C.hueso, 2),
    mastil: m(caja(6, .1, .75, 6.6, .75, .55, .2), [-1.5, -1.5, -.5, 13.5, 1.6, 2], C.madera, 3),
    clavijero: m(caja(14, .4, .5, 1.9, 1.15, .45, .3), [11, -1.5, -.6, 17, 2.5, 1.6], C.madera, 3),
    clavijas: m(unir(.05, ...[0, 1, 2].map(i => ovoide(12.9 + i * 1.1, 1.75, .5, .35, .4, .4))), [11, .8, -.3, 16.5, 2.8, 1.3], C.hueso, 4),
    pastillas: m(unir(.05, ...[-3.9, -2.5, -1.1].map(x => caja(x, 0, 1.4, .3, 1.15, .35, .1))), [-5, -2, .6, 0, 2, 2.2], C.oscuro, 4),
    puente: m(caja(-5.7, 0, 1.15, .4, 1.2, .5, .15), [-7, -2, 0, -4.5, 2, 2.2], C.metal, 4),
    cuerdas: m(caja(3.6, .1, 1.4, 9.2, .25, .28, .1), [-6.5, -.8, .6, 13.6, 1, 2.2], "#e8dcc2", 3),
  };
}
const correa = comun(.1, comun(.1, tronco(.95), (x, y, z) => -tronco(.3)(x, y, z)), (x, y, z) => abs(y - 5.2 + x * .95 + (z < 0 ? x * -.2 : 0)) * .72 - .75);

// ───────────────────────── mate y termo (y = 0 es el medio) ─────────────────────────
const calabaza = cortar(.3, unir(.6, ovoide(0, -.5, 0, 2.75, 2.5, 2.75), capsula([0, .4, 0], [0, .9, 0], 2)), (x, y) => 1.3 - y);
function mate() {
  const m = (f, b, c, pr) => prioridad(pieza(malla(f, b, .3), c), pr);
  return {
    calabaza: m(calabaza, [-3.5, -3.8, -3.5, 3.5, 3.6, 3.5], C.calabaza, 1), virola: m(comun(.1, (x, y, z) => max(hypot(x, z) - 2.5, abs(y - 1.75) - .6), (x, y, z) => 1.4 - hypot(x, z)), [-3.2, .6, -3.2, 3.2, 3, 3.2], "#e9e2d2", 2),
    yerba: m(ovoide(0, .9, 0, 1.6, .55, 1.6), [-2.2, 0, -2.2, 2.2, 1.9, 2.2], "#5f7a2c", 1),
    bombilla: m(unir(.1, capsula([.5, 1, 0], [-.6, 5.2, .1], .36), capsula([-.6, 5.2, .1], [-1.5, 5.7, .1], .4)), [-2.5, 0, -1, 1.5, 6.6, 1], C.metal, 3),
  };
}
function termo() {
  const m = (f, b, c, pr) => prioridad(pieza(malla(f, b, .35), c), pr);
  return {
    termo: prioridad(pieza(malla(unir(.3, capsula([0, -3.4, 0], [0, 2.6, 0], 2.05), caja(0, -4, 0, 2.1, 1, 2.1, 1.2)), [-3, -6, -3, 3, 5.3, 3], .35, { tono: (x, y) => 1 + .25 * suave(.8, 0, abs(x + .9)) - .2 * suave(1, 2.1, x) }), "#a89c8e"), 1),
    tapaT: m(unir(.2, caja(0, 4.7, 0, 1.45, .8, 1.45, .9), caja(0, 5.7, 0, 1, .5, 1, .5)), [-2, 3.4, -2, 2, 6.8, 2], "#6b6259", 2),
    faja: m(comun(.1, caja(0, -3.7, 0, 2.35, .4, 2.35, 2), (x, y) => abs(y + 3.7) - .4), [-3, -4.8, -3, 3, -2.8, 3], "#6b6259", 2),
  };
}

// ───────────────────────── piano (el teclado mira hacia +z) ─────────────────────────
function crearPiano() {
  const m = (f, b, c, pr = 1, tono) => prioridad(pieza(malla(f, b, .5, { tono }), c), pr);
  const veta = (x, y, z) => .9 + .14 * sin(x * .5 + sin(y * .35) * 1.6 + z * 2) * .7;
  const caja2 = unir(.1, caja(0, 11.6, -2.4, 10.4, 11.6, 3.6, .4), caja(0, 8.2, 4, 10.2, 1.1, 3.6, .4), espejo(caja(9.6, 8.7, 4, .9, 1.9, 3.7, .5)), espejo(caja(9.4, 4, 6.7, .8, 4, .8, .3)), caja(0, .8, -1.8, 10.7, .8, 4.3, .3));
  const teclas = Object.fromEntries([0, 1, 2, 3, 4].map(k => ["tecla" + k, { pos: [0, 9.7, .6], piezas: {     // cinco juegos de teclas: se hunden por separado
    ["blancas" + k]: m(unir(.01, ...[0, 1, 2].map(i => caja(-7.8 + (i * 5 + k) * 1.115, 0, 3.4, .5, .55, 3.1, .1))), [-9, -1.2, -.5, 9, 1.2, 7.4], "#fbf3e2"),
    ["negras" + k]: m(unir(.01, ...[0, 1, 2].filter(i => (i * 5 + k) % 7 % 4 !== 3 && i * 5 + k < 14).map(i => caja(-7.25 + (i * 5 + k) * 1.115, .8, 2, .3, .5, 1.8, .1)), caja(0, -.2, .4, .3, .2, .2, .1)), [-9, -1, -.5, 9, 1.8, 4.6], "#1b1412", 2) } }]));
  const p = personaje({
    huesos: {
      mueble: { pos: [0, 0, 0], piezas: { mueble: m(caja2, [-12, -.6, -7, 12, 24, 9], C.piano, 1, veta), tapaP: m(caja(0, 23.7, -2, 11, .7, 4.4, .4), [-12, 22, -7.5, 12, 25.4, 3.5], C.pianoL, 2),
        panel: m(unir(.05, caja(0, 18.4, 1.3, 8.6, 3.2, .3, .15), caja(0, 4.4, 1.3, 8.4, 2.6, .3, .15)), [-9.5, 1, .4, 9.5, 22.4, 2.4], C.pianoL, 2, veta),
        pedales: m(unir(.01, ...[-1.6, 0, 1.6].map(x => caja(x, .9, 3, .5, .3, 1.3, .2))), [-3, 0, 1, 3, 1.8, 5], "#d9a441", 2) } },
      ...teclas,
      tapa: { pos: [0, 11, .9], piezas: { tapa: m(caja(0, 2.9, 0, 8.7, 2.9, .45, .3), [-9.5, -.6, -1.2, 9.5, 6.4, 1.2], C.pianoL, 1, veta) } },
      banco: { pos: [0, 0, 11.6], piezas: { asiento: m(unir(.1, caja(0, 6, 0, 4.8, .9, 3.2, .5), espejo(unir(.01, caja(3.9, 2.8, 2.3, .6, 2.9, .6, .2), caja(3.9, 2.8, -2.3, .6, 2.9, .6, .2)))), [-6, -.6, -4, 6, 7.6, 4], C.piano, 1, veta) } },
    },
    poses: { parado: {} }, variantes: {}, caraNormal: {},
  });
  p.flexibles = [];
  return p;
}

// ───────────────────────── Andy ─────────────────────────
const colorada = l => pieza(malla((x, y, z) => mano(l)(x, y, z) - .4, [-4, -7, -3.6, 4, -.2, 4], .4), "#d8382c");   // la mano después del tapazo
export function crearAndy(particulas) {
  const uPelo = { value: new THREE.Vector4() };
  const p = armar({
    c: { piel: C.piel, pantalon: C.pantalon, zapa: C.zapa, suela: C.suela, cordon: C.cordon },
    caras: { tinta: { c: "#6b3520" } },
    torso: {
      buzo: pieza(malla(buzo, [-7.5, -4, -6, 7.5, 11, 6], .45, { tono: tejido }), C.buzo),
      cuelloBuzo: prioridad(pieza(malla(cuelloBuzo, [-4.5, 8, -4.5, 4.5, 10.8, 4.8], .4), C.buzo), 2), cuello: prioridad(pieza(malla(cuello, [-3, 6, -3, 3, 13.5, 3]), C.piel), 0),
    },
    cabeza: {
      cara: prioridad(pieza(malla(cabeza, [-10.5, -1.5, -8.5, 10.5, 15.5, 9], .5, { tono: tonoCara, tapa: casco }), C.piel), 0),
      pelo: pieza(malla(pelo, [-14, -1, -13, 14, 22, 12], .45, { tono: tonoPelo, peso: (x, y, z) => suave(8, 13, hypot(x, y - 9.5, z + 1)) ** 1.3 }), C.pelo, { rezago: uPelo }),
    },
    brazo: () => pieza(malla(manga, [-3.5, -7.5, -3.5, 3.5, 3.2, 3.5], .5, { tono: arrugas(.12, 1.3) }), C.buzo),
    antebrazo: (l, L) => ({ ["puno" + L]: prioridad(pieza(malla(puno, [-3, -3, -3, 3, 0, 3], .4), "#d4b48c"), 2) }),
    extra: {
      correa: { en: "torso", pos: [0, 0, 0], piezas: { correa: pieza(malla(correa, [-7.5, -3, -6, 7.5, 11, 6], .35), "#3a2318") } },
      guitarra: { en: "torso", pos: [.6, .9, 5.9], piezas: guitarra() },
      mate: { en: "torso", pos: [6.6, 1.6, 7.4], piezas: mate() },
      termo: { en: "torso", pos: [-3.6, 1.6, 6.6], piezas: termo() },
      espuma: { en: "mate", pos: [0, 0, 0], piezas: { espuma: pieza(malla(ovoide(0, 0, 0, 1.75, .6, 1.75), [-2.4, -1.2, -2.4, 2.4, 1.2, 2.4], .3, { tono: (x, y, z) => .9 + .25 * azar(floor(x * 2) * 7 + floor(z * 2) * 3) }), "#9db83e") } },
      pua: { en: "manoI", pos: [0, -5.6, .8], piezas: { pua: pieza(malla((x, y, z) => max(abs(z) - .3, abs(x) * .85 - .75 - y * .45, abs(y) - .9), [-2, -1.6, -1, 2, 1.6, 1], .25), "#ffcf2e") } },
      cuernos: { en: "manoI", pos: [0, 0, 0], piezas: { cuernos: pieza(malla(unir(.1, capsula([1.2, -4.4, 0], [2, -8.2, 0], .7), capsula([-1.2, -4.4, 0], [-2, -8.2, 0], .7)), [-3.6, -9.6, -1.4, 3.6, -3.2, 1.4], .3), C.piel) } },
      rojaI: { en: "manoI", pos: [0, 0, 0], piezas: { rojaI: colorada(-1) } }, rojaD: { en: "manoD", pos: [0, 0, 0], piezas: { rojaD: colorada(1) } },
    },
  });
  flexible(p, "cabeza", [0, 17, -1], uPelo, { frec: 2.9, amort: .15, tope: 1.7, giro: .28 });
  const piano = p.piano = crearPiano();
  p.cuerpos = { andy: p, piano };

  return vivirAndy(p, piano, particulas);
}
