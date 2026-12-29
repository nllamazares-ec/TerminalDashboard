// Dante: jopo oscuro, barba, campera de cuero con corderito, y su moto. Referencia: tools/sprites/hojas/dante*.png
import * as THREE from "three";
import { ovoide, capsula, caja, unir, cortar, comun, espejo, suave, mechones, malla, pieza } from "./formas.js";
import { personaje } from "./motor.js";
import { cabeza, craneo, tonoCara, tronco, arrugas, armar, flexible, prioridad, azar } from "./cuerpo.js";
import { vivirDante } from "./dante_clips.js";

const { sin, cos, abs, max, hypot, atan2, PI } = Math;
const C = { piel: "#eab07c", pelo: "#2a1b16", barba: "#1b110e", rapado: "#6d5140", cuero: "#6b3a1f", cueroO: "#4a2614", corderito: "#efe7d6", remera: "#f6f0e6", pantalon: "#2b2b25", zapa: "#efe6d6", suela: "#fffaf0", cordon: "#cdbfa8",
  goma: "#24231f", llanta: "#efe9dd", negro: "#33332d", negroL: "#4d4c44", cromo: "#948b7e", motor: "#5e564c", caño: "#5b5148", faro: "#ffd24a" };

// ───────────────────────── cabeza ─────────────────────────
// los costados van rapados: una capa finita que se aclara hacia abajo
const rapado = comun(.3, (x, y, z) => craneo(x, y, z) - .38, (x, y, z) => max(4.6 - y + max(0, z) * .9, z - 3.6 - max(0, y - 9) * .5, y - 14.5));
const tonoRapado = (x, y) => { const t = 1.45 - .85 * suave(5, 11.5, y); return [t, t, t]; };
const casco = comun(.8, ovoide(0, 11.2, -.5, 7.6, 4.8, 7.1, 2.4), (x, y, z) => 11.2 + max(0, z - 2) * .25 - y - max(0, -z - 3) * .7);
const mechas = [];
for (let i = 0; i < 58; i++) {                                 // jopo: nace adelante y va para arriba y para atrás, en puntas
  const u = azar(i) * 2 - 1, w = azar(i + 80) * 2 - 1, x = u * 6.3, z = -.6 + w * 5.8;
  if (hypot(u, w) > 1.08) continue;
  const alto = 12.6 + 2.9 * (1 - u * u * .75) * (1 - .35 * w * w), k = .9 + azar(i + 30) * .75 + max(0, w) * .45, dx = u * 1.1 + (azar(i + 11) - .5) * 1.8, dz = -.7 - azar(i + 50) * 1.4 + w * .8;
  mechas.push({ pts: [[x * .92, alto - 2, z], [x + dx * .3, alto - .2, z + .25 * k], [x + dx * k * .8, alto + 1.3 * k, z + dz * .45 * k], [x + dx * k * 1.5, alto + 2.5 * k, z + dz * 1.4 * k]], radios: [1.7, 1.45, .95, .25] });
}
for (let i = 0; i < 7; i++) { const x = (i - 3) * 1.8, h = azar(i + 90); mechas.push({ pts: [[x, 12.4 + abs(x) * -.05, 4.4], [x * 1.04, 13.7 + h * .5, 6.2], [x * 1.05 + (h - .5) * 1.4, 15.4 + h, 6.4], [x * 1.1 + (h - .5) * 3, 17.3 + h * 1.6, 5]], radios: [1.1, 1.25, 1, .25] }); }   // el frente, despeinado
const pelo = mechones(.2, casco, mechas);
const tonoPelo = (x, y, z) => { const n = pelo.cual(x, y, z), t = (n < 0 ? .6 : .65 + azar(n + 3) * .9) * (.75 + .9 * suave(12, 18.5, y)); return [t, t * .98, t * .95]; };

const bordeBarba = x => 3.5 + 4.2 * suave(5.7, 7.5, abs(x));
const mandibula = comun(.6, unir(1.2, (x, y, z) => craneo(x, y, z) - .5, ovoide(0, .9, 3.2, 5.2, 2.3, 3.8, 2.4)), (x, y, z) => max(y - bordeBarba(x), -1 - z + .2 * max(0, 4 - y)) * .8);
const bigote = espejo(capsula([.3, 3.7, 7], [3, 2.9, 6.5], .6, .55));
const barba = unir(.4, mandibula, bigote);
const tonoBarba = (x, y, z) => .85 + .35 * azar(Math.floor(x * 1.1) * 7 + Math.floor(y * .9) * 13 + Math.floor(z)) * suave(6, 0, y);

// ───────────────────────── campera ─────────────────────────
const abre = y => 1.5 + .14 * max(0, 7 - y);
const afuera = unir(.5, tronco(.75), comun(.3, tronco(1), (x, y) => max(-2.6 - y, y + 1)));
const campera = cortar(.3, cortar(.2, afuera, tronco(.05)), (x, y, z) => max(abs(x) - abre(y), -z));
const tonoCuero = (x, y, z) => arrugas(.22)(x, y, z) * (y < -1 ? .72 : 1) * (.9 + .2 * suave(-2, 9, y));
const lanas = [];
for (let i = 0; i < 24; i++) { const a = (i / 23 - .5) * 5.2 + PI; lanas.push(ovoide(sin(a) * 5.7, 8.7 - .7 * max(0, cos(a)) + azar(i) * .5, cos(a) * 4.5 + .1, 1.6, 1.45, 1.5)); }
const corderito = unir(.35, ...lanas, espejo(unir(.3, ...[0, 1, 2].map(i => ovoide(3.1 - i * .25, 7.6 - i * 1.5, 4.3 + i * .15, 1.5 - i * .2, 1.25, .95)))));
const remera = unir(.6, tronco(0), capsula([0, 8, 0], [0, 9.6, .2], 2.7)), cuello = capsula([0, 9, .1], [0, 11, .3], 2.3);
const cierre = espejo(comun(.1, comun(.1, afuera, (x, y, z) => -tronco(.3)(x, y, z)), (x, y, z) => max(abs(x - abre(y) - .2) - .2, -z, y - 4)));
const bolsillo = espejo(comun(.1, (x, y, z) => tronco(1.05)(x, y, z), capsula([3.3, 1.3, 4], [4.7, 2.7, 3.4], .5)));
const manga = unir(.6, capsula([0, .2, 0], [0, -4.1, 0], 2.4, 2.45), ovoide(0, -2.8, -.3, 2.6, 2.4, 2.6));
const puno = caja(0, -1.4, 0, 2.25, .75, 2.25, .7);

// ───────────────────────── moto ─────────────────────────
// El origen es el eje de la rueda de atrás: así, para el willy, alcanza con girar el chasis. Mira hacia +z.
export const EJE = [0, 5.2, -11];
function rueda(n) {
  const aro = (R, r) => (x, y, z) => hypot(hypot(y, z) - R, x) - r, m = (f, b, c, pr, tono) => prioridad(pieza(malla(f, b, .3, { tono }), c), pr), b = [-1.8, -5.8, -5.8, 1.8, 5.8, 5.8];
  return {
    ["goma" + n]: m(comun(.2, aro(3.95, 1.35), (x) => abs(x) - 1.15), b, C.goma, 1, (x, y, z) => hypot(y, z) > 4.6 ? .8 + .5 * (Math.floor(atan2(y, z) * 7) & 1) : 1.1),
    ["llanta" + n]: m(comun(.1, aro(2.85, .55), x => abs(x) - .85), b, C.llanta, 2),
    ["rayos" + n]: m((x, y, z) => max(abs(x) - .3, hypot(y, z) - 2.6), b, "#6b5a50", 1, (x, y, z) => abs(sin(atan2(y, z) * 4)) < .35 ? 2.1 : .7),
    ["maza" + n]: m((x, y, z) => max(abs(x) - 1.1, hypot(y, z) - .95), b, C.cromo, 3),
  };
}
function crearMoto() {
  const [, ey, ez] = EJE, local = f => (x, y, z) => f(x, y + ey, z + ez);                 // se dibuja en medidas de la escena
  const m = (f, [x1, y1, z1, x2, y2, z2], c, pr = 1, tono) => prioridad(pieza(malla(local(f), [x1, y1 - ey, z1 - ez, x2, y2 - ey, z2 - ez], .4, { tono: tono && local(tono) }), c), pr);
  const caños = espejo(unir(.2, capsula([.9, 12.4, 6.6], [1.2, 3.6, 3.4], .5), capsula([1.2, 3.6, 3.4], [1.4, 3.6, -4.6], .5), capsula([.8, 11.6, 6], [1.7, 9.6, -8.6], .5), capsula([1.6, 9.6, -5], [1.5, 4.2, -4.6], .5), capsula([1.7, 4.6, -4.4], [1.75, 5.2, -11], .55)));
  const guardabarros = (R, cz, cy, a1, a2) => (x, y, z) => { const a = atan2(y - cy, z - cz), d = abs(hypot(y - cy, z - cz) - R) - .3; return max(d, abs(x) - 1.55, (a1 - a) * R, (a - a2) * R); };
  const p = personaje({
    huesos: {
      chasis: { pos: EJE, piezas: {
        caños: m(caños, [-3, 2, -13, 3, 14, 8.5], C.caño, 1),
        motor: m(unir(.3, caja(0, 6.6, .4, 1.9, 2.5, 2.5, .6), ovoide(0, 4.6, -1.4, 2.4, 1.9, 3, 2.6), espejo(capsula([1.9, 4.9, -1.6], [2.6, 4.9, -1.6], 1.6, 1.3))), [-4.2, 2, -5.5, 4.2, 9.8, 4], C.motor, 2, (x, y) => y > 6.2 && Math.floor(y * 1.05) & 1 ? .6 : 1.12),
        tanque: m(ovoide(0, 12, 2.9, 2.75, 2.15, 4.6, 2.3), [-3.6, 9, -2.6, 3.6, 15, 8.4], C.negro, 2, (x, y) => 1 + .9 * suave(12.6, 13.8, y)),
        franja: m(comun(.1, ovoide(0, 12, 2.9, 2.9, 2.3, 4.75, 2.3), (x, y) => abs(y - 11.6) - .4), [-3.6, 10.5, -2.6, 3.6, 12.6, 8.4], C.cromo, 3),
        asiento: m(unir(.5, caja(0, 11.2, -5, 2.1, .95, 3.6, .8), ovoide(0, 11.7, -8.4, 2, 1, 1.6)), [-3, 9.4, -11, 3, 13.4, -.6], "#3a221a", 2),
        cola: m(guardabarros(6.35, ez, ey, .75, 2.75), [-2.2, 5, -19, 2.2, 13, -4], C.cromo, 1),
        lucecita: m(caja(0, 9.7, -16.4, .95, .7, .6, .3), [-2, 8, -18, 2, 11.4, -15], "#c2182a", 3),
        amortiguador: m(espejo(capsula([2.1, 9.8, -8], [2.1, 5.6, -10.6], .55)), [-3, 4.4, -12, 3, 11, -7], C.cromo, 2, (x, y) => Math.floor(y * 1.1) & 1 ? .6 : 1.1),
        escape: m(espejo(unir(.2, capsula([1.5, 6.6, 2.8], [2.7, 3.9, 2.6], .5), capsula([2.7, 3.9, 2.6], [2.9, 3.4, -4], .5), capsula([2.9, 3.4, -4], [3, 4.1, -13], .65, .85))), [-4.4, 2, -14.6, 4.4, 7.6, 4], C.cromo, 2),
        pedalin: m(espejo(capsula([1.8, 5, -1.4], [4.2, 5, -1.4], .45)), [-5, 4, -2.4, 5, 6, -.4], C.goma, 3) } },
      patada: { en: "chasis", pos: [-3.2, 0, 8.4], piezas: { patada: prioridad(pieza(malla(unir(.1, capsula([0, 0, 0], [-.4, 3.8, -.6], .5), capsula([-.4, 3.8, -.6], [-2.6, 3.8, -.6], .55)), [-3.6, -1, -1.6, 1, 5, .8], .3), C.cromo), 2) } },
      ruedaT: { en: "chasis", pos: [0, 0, 0], piezas: rueda("T") },
      // la dirección gira alrededor de la columna, un poco inclinada
      horquilla: { en: "chasis", pos: [0, 13.4 - ey, 7 - ez], piezas: (() => {
        const L = f => (x, y, z) => f(x, y + 13.4, z + 7), h = (f, [a, b, c, d, e, g], col, pr = 1, tono) => prioridad(pieza(malla(L(f), [a, b - 13.4, c - 7, d, e - 13.4, g - 7], .35, { tono }), col), pr);
        return {
          barrales: h(espejo(capsula([1.75, 14, 7], [1.75, 5.2, 11], .55)), [-3, 4, 5.6, 3, 15.4, 12.4], C.cromo),
          cristo: h(caja(0, 13.5, 7.3, 2.3, .6, .8, .4), [-3, 12.4, 6, 3, 14.8, 8.8], C.caño, 2),
          manubrio: h(espejo(unir(.2, capsula([0, 14.8, 7], [2.4, 16.4, 6.4], .42), capsula([2.4, 16.4, 6.4], [6, 16, 3.8], .42))), [-7, 13.8, 3, 7, 17.4, 8], C.caño, 2),
          puños: h(espejo(capsula([4.9, 16.12, 4.6], [6.7, 15.9, 3.3], .7)), [-8, 14.8, 2, 8, 17.2, 5.8], C.goma, 3),
          espejos: h(espejo(unir(.1, capsula([4.2, 16.2, 5.2], [5.2, 18.4, 5.6], .28), ovoide(5.6, 18.9, 5.6, 1.2, .85, .4))), [-7.4, 15.6, 4.6, 7.4, 20.4, 6.6], C.cromo, 2),
          optica: h(ovoide(0, 13.2, 9.4, 2.15, 2.15, 1.9), [-3, 10.6, 6.8, 3, 15.8, 11.8], C.negroL, 2),
          aro: h((x, y, z) => hypot(hypot(x, y - 13.2) - 1.95, z - 10.6) - .4, [-3, 10.6, 9.6, 3, 15.8, 11.6], C.cromo, 3),
          guarda: h(guardabarros(6.1, 11, 5.2, .5, 2.3), [-2.2, 5, 5, 2.2, 12, 18], C.cromo),
          faro_apagado: h(ovoide(0, 13.2, 10.7, 1.7, 1.7, .8), [-2.4, 11, 9, 2.4, 15.4, 12], "#a89a78", 4),
          faro_prendido: h(ovoide(0, 13.2, 10.7, 1.7, 1.7, .8), [-2.4, 11, 9, 2.4, 15.4, 12], C.faro, 4, (x, y, z) => { const k = suave(1.5, .3, hypot(x, y + .2)); return [1.1, 1.1 + k * .5, 1 + k * 7]; }) };
      })() },
      ruedaD: { en: "horquilla", pos: [0, 5.2 - 13.4, 4], piezas: rueda("D") },
    },
    poses: { parado: {} }, variantes: { faro: { apagado: "faro_apagado", prendido: "faro_prendido" } }, caraNormal: { faro: "prendido" },
  });
  p.flexibles = [];
  return p;
}

// ───────────────────────── casco ─────────────────────────
// Apoyado en el piso (y = 0) y mirando hacia +z. La visera es un hueso aparte: gira desde los costados.
function crearCasco() {
  const m = (f, b, c, pr = 1, tono) => prioridad(pieza(malla(f, b, .35, { tono }), c), pr), bola = (e = 0) => ovoide(0, 5.6, 0, 6.2 + e, 6 + e, 6.8 + e, 2.3), alza = f => (x, y, z) => f(x, y + 5.8, z);
  const ventana = caja(0, 5.6, 7, 5.6, 1.7, 5.4, .8), base = (x, y) => .2 - y;
  const p = personaje({
    huesos: {
      casco: { pos: [0, 0, 0], piezas: {
        concha: m(comun(.4, cortar(.3, bola(), ventana), base), [-7.4, -.6, -8, 7.4, 12.6, 8], "#3b3a35", 1, (x, y, z) => 1 + .8 * suave(8.5, 11, y) - .25 * suave(2.5, 0, y)),
        adentro: m(comun(.3, bola(-1.1), (x, y) => .8 - y), [-6, 0, -7, 6, 11.6, 7], "#12110f", 0),
        franja: m(comun(.1, comun(.2, bola(.3), (x, y, z) => -bola(-.4)(x, y, z)), (x, y, z) => max(abs(abs(x) - 1.7) - .55, 7.6 - y)), [-3.4, 7, -8, 3.4, 13, 8], "#d9d3c4", 3),
        borde: m(comun(.1, comun(.2, bola(.35), (x, y, z) => -bola(-.4)(x, y, z)), (x, y) => abs(y - .9) - .5), [-7.6, 0, -8.2, 7.6, 2.2, 8.2], "#1f1e1b", 2) } },
      visera: { en: "casco", pos: [0, 5.8, 0], piezas: {
        visera: m(alza(comun(.2, comun(.2, bola(.5), (x, y, z) => -bola(-.2)(x, y, z)), (x, y, z) => max(abs(y - 5.7) - 2.1, 1.4 - z))), [-7.8, -3, .4, 7.8, 3, 8.4], "#2b343b", 3, (x, y, z) => 1 + 1.5 * suave(.9, .2, abs(y - x * .25 - .6))),
        tornillos: m(espejo(ovoide(6.7, 0, .6, .5, 1.2, 1.2)), [-7.8, -1.8, -1.2, 7.8, 1.8, 2.4], C.cromo, 4) } },
    },
    poses: { parado: {} }, variantes: {}, caraNormal: {},
  });
  p.flexibles = [];
  return p;
}

// ───────────────────────── Dante ─────────────────────────
export function crearDante(particulas) {
  const uPelo = { value: new THREE.Vector4() }, m = (f, b, c, pr = 1, tono, paso = .4) => prioridad(pieza(malla(f, b, paso, { tono }), c), pr);
  const p = armar({
    c: { piel: C.piel, pantalon: C.pantalon, zapa: C.zapa, suela: C.suela, cordon: C.cordon },
    caras: { boca: 1.9, tinta: { c: C.barba, p: "#c98d68" } },
    torso: {
      remera: m(remera, [-7, -4, -6, 7, 13, 6], C.remera, 0, arrugas(.08)), cuello: m(cuello, [-3, 6, -3, 3, 14, 3], C.piel, 0),
      campera: m(campera, [-8.5, -4.5, -7, 8.5, 12, 7], C.cuero, 1, tonoCuero, .36), corderito: m(corderito, [-8, 2, -7, 8, 12.4, 7], C.corderito, 3, (x, y, z) => .88 + .2 * azar(Math.floor(x) * 5 + Math.floor(y) * 11 + Math.floor(z) * 3)),
      cierre: m(cierre, [-5, -3, 0, 5, 6.5, 7], "#9a8a68", 3), bolsillo: m(bolsillo, [-7, 0, 0, 7, 4, 7], C.cueroO, 2),
    },
    cabeza: {
      cara: m(cabeza, [-10.5, -1.5, -8.5, 10.5, 15.5, 9], C.piel, 0, tonoCara, .5),
      rapado: m(rapado, [-9.5, 3, -9, 9.5, 16, 7], C.rapado, 1, tonoRapado), barba: m(barba, [-10, -3.5, -4, 10, 10, 9.6], C.barba, 2, tonoBarba),
      pelo: pieza(malla(pelo, [-13, 9, -13, 13, 23, 12], .45, { tono: tonoPelo, peso: (x, y) => suave(14, 20, y) ** 1.4 }), C.pelo, { rezago: uPelo }),
    },
    brazo: () => m(manga, [-3.5, -7.5, -3.5, 3.5, 3.2, 3.5], C.cuero, 1, arrugas(.24, 1.3), .5),
    antebrazo: (l, L) => ({ ["puno" + L]: m(puno, [-3, -3, -3, 3, 0, 3], C.cueroO, 2) }),
    normal: { boca: "seria" },
  });
  flexible(p, "cabeza", [0, 18, 0], uPelo, { frec: 3.4, amort: .2, tope: .9, giro: .12 });
  const moto = p.moto = crearMoto(), casco = crearCasco();
  p.cuerpos = { dante: p, moto, casco };

  return vivirDante(p, moto, casco, particulas);
}
