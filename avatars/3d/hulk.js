// Fran transformado en Hulk. Comparte con Fran las formas de la cabeza; el cuerpo es propio.
import * as THREE from "three";
import { ovoide, capsula, caja, unir, cortar, comun, espejo, suave, malla, pieza } from "./formas.js";
import { personaje } from "./motor.js";
import { Rezago } from "./fisica.js";

const VERDE = "#62ad1c", { abs, max, sin, hypot } = Math;
export const MEDIDAS_HULK = { hombro: [8.6, 10.6, 0], a: 6.4, b: 7.4, cadera: 8.6, agarre: 4 };

const tronco = unir(1.5, ovoide(0, 9, -.4, 8.6, 5, 4.9, 2.3), ovoide(0, 3, 0, 5.9, 5.6, 4, 2.4));
const torso = unir(.25, tronco,
  espejo(ovoide(3.5, 9.6, 3.1, 3.5, 2.5, 2.2, 2.4)),                                                  // pectorales
  ...[0, 1, 2].map(i => espejo(ovoide(1.5, 5.9 - i * 2.15, 3.5 - i * .15, 1.45, 1.05, 1.15, 2.6))),   // abdominales
  espejo(capsula([2.2, 13.6, -.8], [7.4, 11.8, -.6], 2, 1.7)));                                       // trapecios
const surcos = (x, y, z) => { const s = suave(.7, .1, abs(x)) * suave(1, 3, z) * suave(-1, 1, y); return 1 - .28 * s; };
const cadera = ovoide(0, .2, 0, 6, 2.9, 4.1, 2.6);
// chaleco: lo que quedó del guardapolvo, abierto adelante y con el borde rasgado
const borde = (x, z) => -3.2 + 1.5 * sin(Math.atan2(x, z) * 9) + .8 * sin(Math.atan2(x, z) * 23);
const chaleco = comun(.2, cortar(.2, (x, y, z) => tronco(x, y, z) - 1.15 - .25 * suave(4, -3, y) * (1 + sin(Math.atan2(x, z) * 8)), (x, y, z) => tronco(x, y, z) - .3),
  (x, y, z) => max(borde(x, z) - y, y - 12.2, z > 0 ? 4.4 + .12 * max(0, 9 - y) - abs(x) : -9));
const pesoTela = (x, y) => suave(4, -4, y) ** 1.5;
const biceps = unir(.6, ovoide(0, -.4, 0, 3.3, 3.2, 3.2), ovoide(0, -3.9, .5, 2.75, 3, 2.9), ovoide(0, -4.1, -1.1, 2.3, 2.7, 2.1));
const puno = unir(.4, ovoide(0, -2.7, 0, 2.7, 3.5, 2.6), capsula([0, -4, 0], [0, -6.2, 0], 2, 1.9),
  caja(0, -7.7, 0, 2.5, 2, 2.4, 1.1), ...[-1.5, -.5, .5, 1.5].map(z => capsula([-1.5, -9.3, z * 1.15], [1.6, -9.3, z * 1.15], .72)));
const muslo = unir(.6, capsula([0, 0, 0], [0, -4, 0], 3.1, 2.9), capsula([0, -4, 0], [0, -5.2, 0], 2.85));
const rasgado = comun(.15, muslo, (x, y, z) => -5 + .9 * sin(Math.atan2(x, z) * 7) - y);
const pie = unir(.4, capsula([0, -4.4, 0], [0, -7, 0], 2.4, 2.1), comun(.3, ovoide(0, -7.6, 1.6, 3.1, 1.9, 4.1, 2.4), (x, y) => -8.6 - y),
  ...[-1.9, -.65, .65, 1.9].map(x => ovoide(x, -7.8, 5.2 - abs(x) * .3, .85, .8, 1)));

// f: el Fran normal (se reusan sus mallas) · partes: funciones de fran.js para los accesorios y las caras
export function crearHulk(f, { antiparras, pegatina }) {
  const uPelo = { value: new THREE.Vector4() }, uTela = { value: new THREE.Vector4() }, g = n => f.piezas[n].geometry;
  const M = { torso: malla(torso, [-10.5, -3.5, -6.5, 10.5, 17, 7.5], .5, { tono: surcos }), biceps: malla(biceps, [-4.5, -8, -5, 4.5, 4, 5]), puno: malla(puno, [-4, -11.5, -4, 4, 2, 4], .5),
    muslo: malla(rasgado, [-4.5, -8, -4.5, 4.5, 4, 4.5]), pie: malla(pie, [-4.5, -10, -4, 4.5, -2, 7.5], .5) };
  const lado = l => { const L = l < 0 ? "I" : "D"; return {
    ["brazo" + L]: { en: "torso", pos: [l * 8.6, 10.6, 0], piezas: { ["biceps" + L]: pieza(M.biceps, VERDE) } },
    ["mano" + L]: { en: "brazo" + L, pos: [0, -6.4, 0], piezas: { ["punoH" + L]: pieza(M.puno, VERDE) } },
    ["pierna" + L]: { en: "cadera", pos: [l * 3.6, 0, 0], piezas: { ["muslo" + L]: pieza(M.muslo, "#282824"), ["pie" + L]: pieza(M.pie, VERDE) } },
  }; };
  const I = lado(-1), D = lado(1);
  const h = personaje({
    huesos: {
      cadera: { pos: [0, 8.6, 0], piezas: { caderaH: pieza(malla(cadera, [-7, -4, -5.5, 7, 4.5, 5.5]), "#282824") } },
      torso: { en: "cadera", pos: [0, 0, 0], piezas: { torsoH: pieza(M.torso, VERDE),
        chaleco: pieza(malla(chaleco, [-11.5, -6.5, -8, 11.5, 13.5, 8], .45, { peso: pesoTela }), "#d9d6cc", { rezago: uTela }) } },
      cabeza: { en: "torso", pos: [0, 11.6, 1.6], piezas: {
        cara: pieza(g("cara"), VERDE), barba: pieza(g("barba"), "#84220c"), pelo: pieza(g("pelo"), "#5e2410", { rezago: uPelo }),
        anteojos: pieza(g("anteojos"), "#14120f"), antiparras: antiparras(),
        ojos_enojados: pegatina("enojados"), boca_grito: pegatina("grito"), boca_dientes: pegatina("dientes") } },
      ...I, ...D,
    },
    poses: { parado: {} },
    variantes: { ojos: { enojados: "ojos_enojados" }, boca: { grito: "boca_grito", dientes: "boca_dientes" } },
    caraNormal: { ojos: "enojados", boca: "dientes" },
  });
  h.raiz.scale.setScalar(1.12);
  const flexible = (hueso, ancla, uniforme, ops) => Object.assign(new Rezago(h.huesos[hueso], ancla, ops), { uniforme });
  h.flexibles = [flexible("cabeza", [0, 18, -1], uPelo, { frec: 2.7, amort: .16, tope: 2.2, giro: .3 }), flexible("torso", [0, -3, 0], uTela, { frec: 2.1, amort: .2, tope: 1.5, giro: .25 })];
  h.uTela = uTela; h.medidas = MEDIDAS_HULK;
  return h;
}
