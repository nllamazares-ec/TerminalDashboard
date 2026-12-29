// Lo que comparten Andy, Dante y Nico: las proporciones, la cabeza, las piernas, las manos y los gestos de la cara.
// Son las mismas medidas de Fran (unos 37 de alto, miran hacia +z), así los cuatro se ven de la misma familia.
import * as THREE from "three";
import { ovoide, capsula, caja, unir, comun, espejo, suave, malla, pieza } from "./formas.js";
import { personaje } from "./motor.js";
import { Rezago } from "./fisica.js";

const { abs, hypot, max, min, sin } = Math;
export const azar = i => { const s = sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
export const MEDIDAS = { hombro: [5.6, 7.6, 0], a: 4, b: 3.7, cadera: 8, agarre: 2.6 };

// ───────────────────────── cabeza (y = 0 es el mentón) ─────────────────────────
export const craneo = ovoide(0, 7.2, 0, 7.6, 7.4, 6.9, 2.6);
export const cabeza = unir(.9, craneo, espejo(ovoide(7.9, 5.9, -.6, 1.4, 2, 1.3)), ovoide(0, 4.7, 6.9, .8, .6, .7));
export const tonoCara = (x, y, z) => { const c = suave(2.4, .4, hypot(abs(x) - 5, y - 3.9)) * suave(2, 5, z) * .16; return [1, 1 - c, 1 - c]; };   // cachetes

// Gestos dibujados de a cuadraditos de media unidad: cada uno es un cubito (los pega voxel.js sobre la cara).
// Los ojos se escriben para el lado derecho (la primera letra es la de la nariz) y el izquierdo es su espejo.
const TINTA = { n: "#14100f", b: "#fffdf6", r: "#4a0f0c", l: "#d4485a", g: "#bdb7a8", p: "#14100f" };
const OJOS = {
  abiertos: [".n.", "nnn", "nnn", "nnn", "nnn", "nnn", ".n."],
  cerrados: ["n...n", ".nnn."],
  felices: [".nnn.", "n...n", "n...n"],
  apretados: [".....nn.", "...nnn..", ".nnn....", ".nnn....", "...nnn..", ".....nn."],
  enojados: ["....cc", "..cccc", "cccc..", "ccnn..", ".nnn..", ".nnn..", "..n..."],
  sorpresa: ["..bb..", ".bbbb.", "bbnnbb", "bbnnbb", ".bbbb.", "..bb.."],
  mareado: [".bbbbbb.", "bbnnnnbb", "bnbbbbnb", "bnbnnbnb", "bnbnbbnb", "bnbbnnbb", ".bnbbbb."],
};
const BOCAS = {
  sonrisa: ["p......p", ".pp..pp.", "...pp..."],
  seria: ["pppp"],
  triste: ["..pppp..", ".p....p."],
  o: [".nn.", "nrrn", "nrrn", ".nn."],
  abierta: ["nnnnnnnn", "nbbbbbbn", "nrrrrrrn", ".nrllrn.", "..nnnn.."],
  dientes: [".nnnnnnnn.", "nbbgbbgbbn", "nbbgbbgbbn", ".nnnnnnnn."],
  grito: ["..nnnnnn..", ".nbbbbbbn.", "nrrrrrrrrn", "nrrrrrrrrn", "nrrllllrrn", ".nrllllrn.", "..nnnnnn.."],
};
// tinta: colores propios (c = cejas, p = labios) · boca: a qué altura va
export function gestos({ ojos = Object.keys(OJOS), bocas = Object.keys(BOCAS), tinta = {}, boca = 2.6, ojo = [2.95, 6.1] } = {}) {
  const T = { ...TINTA, ...tinta }, piezas = {}, variantes = { ojos: {}, boca: {} };
  const poner = (grupo, n, filas, esOjo, x, y) => {
    const o = piezas[`${grupo}_${n}`] = new THREE.Object3D(), ancho = filas[0].length * .5;
    o.userData.pegatina = { x0: esOjo ? x - ancho / 2 : -ancho / 2, y0: y + filas.length * .25, filas, ojo: esOjo, tinta: T };
    variantes[grupo][n] = `${grupo}_${n}`;
  };
  for (const n of ojos) poner("ojos", n, OJOS[n], true, ojo[0] - .25 + (OJOS[n][0].length % 2 ? .5 : .25) * .5, ojo[1]);
  for (const n of bocas) poner("boca", n, BOCAS[n], false, 0, boca);
  return { piezas, variantes };
}

// ───────────────────────── cuerpo (y = 0 es la cadera) ─────────────────────────
export const tronco = (extra = 0) => unir(1.4, ovoide(0, 5.4, 0, 5.3 + extra, 4.4 + extra, 3.9 + extra, 2.7), ovoide(0, 1.2, 0, 5.1 + extra, 3.4 + extra, 3.9 + extra, 2.7));
export const arrugas = (k, f = 1) => (x, y, z) => 1 - k * max(0, sin(x * 1.1 * f + y * 1.5 + sin(z * .9) * 2)) ** 3;
const cadera = ovoide(0, .1, 0, 4.7, 2.5, 3.2, 2.6);
export const RODILLA = 3.3;                                    // largo del muslo; la canilla cuelga de ahí
const muslo = capsula([0, -.4, 0], [0, -3.3, 0], 2.45, 2.35), canilla = (x, y, z) => capsula([0, -3.3, 0], [0, -5.5, 0], 2.35, 2.25)(x, y - RODILLA, z), baja = f => (x, y, z) => f(x, y - RODILLA, z);
const zapa = comun(.35, unir(.9, ovoide(0, -6.4, 1.5, 2.5, 1.8, 3.6, 2.4), ovoide(0, -5.6, -.3, 2.35, 1.6, 2.3)), (x, y) => -7.4 - y);
const suela = comun(.45, ovoide(0, -7.3, 1.45, 2.7, 1.1, 3.9, 2.6), (x, y) => max(-8 - y, y + 6.9));
const cordones = unir(.05, ...[0, 1].map(i => capsula([-1, -4.9 - i * .5, 2.3 + i * 1], [1, -4.9 - i * .5, 2.3 + i * 1], .26)));
export const mano = l => unir(.45, ovoide(0, -3.5, 0, 1.75, 2, 1.85, 2.4), capsula([-l * 1.1, -3.1, .9], [-l * 1.7, -4.2, 1.5], .75, .62));

// c: { pantalon, zapa, suela, cordon, piel } · brazo/puño(l): piezas de cada brazo · piezas: las del torso y la cabeza
export function armar({ c, torso, cabeza: cara, brazo, antebrazo, caras, extra = {}, normal, puntera }) {
  const deLado = l => {
    const L = l < 0 ? "I" : "D";
    return {
      ["brazo" + L]: { en: "torso", pos: [l * 5.6, 7.6, 0], piezas: { ["manga" + L]: brazo(l) } },
      ["mano" + L]: { en: "brazo" + L, pos: [0, -4, 0], piezas: { ["palma" + L]: pieza(malla(mano(l), [-3.6, -6.6, -3.2, 3.6, -.6, 3.6], .4), c.piel), ...antebrazo?.(l, L) } },
      ["pierna" + L]: { en: "cadera", pos: [l * 2.75, 0, 0], piezas: {
        ["pantalon" + L]: pieza(malla(muslo, [-3.5, -7, -3.5, 3.5, 3, 3.5], .5, { tono: arrugas(.12) }), c.pantalon) } },
      ["rodilla" + L]: { en: "pierna" + L, pos: [0, -RODILLA, 0], piezas: {
        ["canilla" + L]: pieza(malla(canilla, [-3.5, -5.2, -3.5, 3.5, 3, 3.5], .5, { tono: arrugas(.12) }), c.pantalon),
        ["zapa" + L]: pieza(malla(baja(zapa), [-3.6, -5.7, -3.6, 3.6, .3, 6.2], .4, { tapa: canilla, tono: puntera && baja(puntera) }), c.zapa),
        ["cordones" + L]: pieza(malla(baja(cordones), [-1.8, -3.2, 1.2, 1.8, -.7, 4.5], .24), c.cordon),
        ["suela" + L]: pieza(malla(baja(suela), [-3.6, -5.7, -3.6, 3.6, -2.7, 6.4], .36), c.suela) } },
    };
  };
  const G = gestos(caras), p = personaje({
    huesos: {
      cadera: { pos: [0, 8, 0], piezas: { cadera: pieza(malla(cadera, [-6, -3.5, -5, 6, 4, 5]), c.pantalon) } },
      torso: { en: "cadera", pos: [0, 0, 0], piezas: torso },
      cabeza: { en: "torso", pos: [0, 9.6, .3], piezas: { ...cara, ...G.piezas } },
      ...deLado(-1), ...deLado(1), ...extra,
    },
    poses: { parado: {} }, variantes: G.variantes, caraNormal: { ojos: "abiertos", boca: "sonrisa", ...normal },
  });
  p.uTinte = { value: new THREE.Vector2() };                   // y = hollín (la x, piel verde, es solo de Fran)
  p.flexibles = [];
  return p;
}
// una parte que se dobla y queda rezagada: el pelo, el borde de la campera…
export const flexible = (p, hueso, ancla, uniforme, ops) => p.flexibles.push(Object.assign(new Rezago(p.huesos[hueso], ancla, ops), { uniforme }));
export const prioridad = (pieza, pr) => { pieza.userData.pr = pr; return pieza; };
export { min, abs, max, hypot, sin, suave, caja };
