// El libro con el que se quedan dormidos Fran y Nico: es el mismo, con otro color y otro dibujo en la tapa.
// El origen está en el medio del lomo; las hojas miran hacia -z (al que lee) y la tapa hacia +z. Se abre como una V.
import { caja, unir, malla, pieza } from "./formas.js";
import { personaje } from "./motor.js";
import { prioridad } from "./cuerpo.js";

const { abs, max, min, sin, floor, PI } = Math, RAD = PI / 180, uno = x => max(0, min(1, x)), suave = x => x * x * (3 - 2 * x);
export const ATOMO = [".....#.....", "....#.#....", "##..#.#..##", "#.##...##.#", ".#.#...#.#.", "..#..#..#..", ".#.#...#.#.", "#.##...##.#", "##..#.#..##", "....#.#....", ".....#....."];
export const HUELLA = ["....##....", "....##....", "##..##..##", "##..##..##", ".##.##.##.", "..######..", "...####...", "...####...", "....##...."];

export function crearLibro({ tapa, dibujo, tinta = "#f3e6c8" }) {
  const m = (f, b, c, pr = 1, tono) => prioridad(pieza(malla(f, b, .3, { tono }), c), pr);
  const renglones = l => (x, y) => { x *= l; return x > 1.1 && x < 5.9 && abs(y) < 3.8 && floor((y + 20) / .5) % 3 === 0 ? .55 : 1; };
  const medio = l => {
    const L = l < 0 ? "I" : "D";
    return { en: "lomo", pos: [0, 0, 0], piezas: {
      ["tapa" + L]: m(caja(l * 3.75, 0, 0, 3.75, 5.25, .5, .1), [l < 0 ? -8.2 : -.8, -6, -1, l < 0 ? .8 : 8.2, 6, 1], tapa, 1, (x, y) => abs(y) > 4.7 || abs(x) > 6.9 ? .72 : 1),
      ["hojas" + L]: m(caja(l * 3.4, 0, -1, 3.35, 4.75, .5, .1), [l < 0 ? -7.4 : -.7, -5.4, -2, l < 0 ? .7 : 7.4, 5.4, 0], "#f3ead6", 2, renglones(l)),
      ...(l > 0 && { dibujo: m(unir(.01, ...dibujo.flatMap((f, r) => [...f].flatMap((ch, c) => ch === "#" ? [caja(3.75 + (c - floor((f.length - 1) / 2)) * .5, 1.25 + (floor((dibujo.length - 1) / 2) - r) * .5, .6, .2, .2, .3, .02)] : []))), [.4, -2.4, 0, 7.2, 4.8, 1.4], tinta, 4) }),
    } };
  };
  const p = personaje({
    huesos: {
      lomo: { pos: [0, 0, 0], piezas: { lomo: m(caja(0, 0, .1, .75, 5.25, .5, .2), [-1.5, -6, -1, 1.5, 6, 1.4], tapa, 1, () => .72) } },
      medioI: medio(-1), medioD: medio(1),
      hoja: { en: "lomo", pos: [0, 0, -1.6], piezas: { hoja: m(caja(3.4, 0, 0, 3.25, 4.6, .25, .05), [-.6, -5.4, -.8, 7.4, 5.4, .8], "#fbf4e4", 3, renglones(1)) } },
    },
    poses: { parado: {} }, variantes: {}, caraNormal: {},
  });
  p.flexibles = [];
  return p;
}

// Canales que suma a los del personaje: dónde está (en el espacio del personaje, no del torso: al cabecear no se mueve con él),
// cuánto se inclina hacia adelante y hacia el costado, y cuánto está cerrado, en grados · libro: 1 = a la vista · lee: 1 = sigue los
// renglones con la cabeza · ronca: 1 = el aire levanta una hoja · pasa: durante este paso da vuelta una hoja
export const LIBRO = { reposo: { pL: [0, 8.6, 10], rL: [44, 0], cierra: [22] }, suaves: { libro: [0], lee: [0], ronca: [0] }, cara: { pasa: false } };

// q: por dónde va el paso (0 a 1). Devuelve de dónde lo agarra cada mano, en la escena.
export function llevarLibro(libro, r, pose, q, t) {
  const k = uno(r.libro[0]), H = libro.huesos, a = r.cierra[0] * RAD;
  libro.raiz.visible = k > .05; libro.raiz.scale.setScalar(max(.05, k));
  libro.raiz.position.set(r.pL[0], r.pL[1] + r.y, r.pL[2]); libro.raiz.rotation.set(r.rL[0] * RAD, 0, r.rL[1] * RAD);
  H.medioD.rotation.y = a; H.medioI.rotation.y = -a;
  // la hoja va de la derecha del que lee (-x) a su izquierda; dormido, cada soplido la levanta un poco
  const sopla = uno(r.ronca[0]) * max(0, sin(t * 2.4 + PI)) ** 1.5, vuela = pose.pasa ? sin(q * PI) : 0;
  H.hoja.visible = pose.pasa || sopla > .02;
  H.hoja.rotation.y = pose.pasa ? PI - a + (2 * a - PI) * suave(q) : a + sopla * (.75 + sin(t * 37) * .05);
  libro.raiz.updateMatrixWorld(true);
  const de = (h, x, y, z) => { const v = libro.raiz.position.clone().set(x, y, z); return H[h].localToWorld(v); };
  const I = de("medioI", -7.6, -2.2, .2), D = de("medioD", 7.6, -2.2, .2);
  if (pose.pasa) I.lerp(de("hoja", 6.2, 2.6, -.4), min(1, vuela * 2.2) * (q < .5 ? 1 : vuela));   // acompaña la hoja y vuelve
  return { I, D };
}
