// Fran, el científico loco, en 3D. Referencia: tools/sprites/hojas/fran*.png
// Medidas: unos 37 de alto; mira hacia +z. "I" es el lado de -x (izquierda de la pantalla cuando mira de frente).
import * as THREE from "three";
import { ovoide, capsula, caja, unir, cortar, comun, espejo, suave, mechones, malla, frente, pieza } from "./formas.js";
import { personaje } from "./motor.js";
import { Rezago, Liquido } from "./fisica.js";
import { crearHulk } from "./hulk.js";
import { crearLibro, ATOMO } from "./libro.js";
import { vivir } from "./fran_clips.js";

const C = {
  piel: "#eda063", pelo: "#4d230f", barba: "#84220c", labio: "#d98468", marco: "#14120f", negro: "#14110e",
  goma: "#2f312c", metal: "#cfcabc", lente: "#8d9a94", tela: "#d9d6cc", remera: "#2c2c28", pantalon: "#282824",
  zapa: "#8d9088", suela: "#dedbd0", guante: "#5cb512", liquido: "#7d17a6",
};
const { abs, hypot, max, min, sin, cos, sqrt } = Math;
const azar = i => { const s = sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };

// ───────────────────────── cabeza (y = 0 es el mentón) ─────────────────────────
const craneo = ovoide(0, 7.2, 0, 7.9, 7.4, 6.9, 2.5);
const cara = unir(1.2, craneo, espejo(ovoide(8.1, 6.6, -.4, 1.5, 2.1, 1.3)), ovoide(0, 6.1, 7.2, 1.25, 1.05, 1.2));

// barba: una capa sobre la mandíbula que sube por las patillas, con el mentón más tupido y bigote
const bordeBarba = x => 3.9 + 4.2 * suave(3.6, 7.4, abs(x));
const mandibula = unir(.7,
  comun(1.1, unir(1.6, (x, y, z) => craneo(x, y, z) - .75, ovoide(0, 1.4, 4.2, 5.4, 3, 3.6)),
    (x, y, z) => max(y - bordeBarba(x), -1.2 - z + .25 * max(0, 4 - y)) * .8));
const pelitos = [];
for (let i = 0; i < 17; i++) {                                 // mechones que cuelgan de la mandíbula
  const a = (i / 16 - .5) * 2.9, fila = i % 2, x = sin(a), z = cos(a);
  const p = [x * 6.6, 1.5 + 1.7 * x * x + fila * .7, z * 5.6 + .7], largo = 1.7 + azar(i) * .6;
  pelitos.push({ pts: [p, [p[0] + x * .9, p[1] - largo * .75, p[2] + z * .9], [p[0] + x * 1.2 + (azar(i + 9) - .5), p[1] - largo * 1.35, p[2] + z * 1.5]], radios: [1.45, 1.05, .3] });
}
for (const l of [-1, 1]) for (let i = 0; i < 2; i++)           // bigote
  pelitos.push({ pts: [[l * .5, 4.5 - i * .25, 7.4], [l * (2.4 + i * .5), 4 - i * .6, 7.3], [l * (4.3 - i * .6), 3.5 - i * .8, 6.5]], radios: [.85, .75, .3] });
const barba = mechones(.35, mandibula, pelitos);
const tonoBarba = (x, y, z) => { const n = barba.cual(x, y, z); return (n < 0 ? .9 : .92 + azar(n + 40) * .3) * (.94 + .1 * sin(x * 4.2 + sin(y * 1.7) * 1.3)) * (.82 + .2 * suave(-1, 4, y)); };

// pelo: un casco con rulos que salen de la cabeza, se enroscan hacia un lado y terminan en punta
const casco = cortar(1.2, ovoide(0, 10.2, -1.3, 8.7, 7.7, 7.4, 2.2), ovoide(0, 5, 7.4, 7.6, 8.6, 7.2, 2.6));
const rulos = [];
for (let i = 0, N = 84; i < N; i++) {
  const a = i * 2.39996, h = 1 - (i + .5) / N * 1.6, r = sqrt(1 - h * h), ux = cos(a) * r, uz = sin(a) * r;
  const p = [ux * 7.6, 10.3 + h * 7, -1.3 + uz * 6.4];
  if (p[2] > 2.4 && p[1] < 14.2) continue;                     // la frente queda libre
  if (abs(p[0]) > 5 && p[1] < 9.4 && p[2] > -3) continue;      // las orejas también
  const L = 3.3 + azar(i + 3) * 1.5, giro = a + (azar(i) > .5 ? 1 : -1) * 1.6, vx = cos(giro) * (.6 + .4 * r), vz = sin(giro) * (.6 + .4 * r);
  const punto = (sale, lado, sube) => [p[0] + ux * L * sale + vx * lado, p[1] + h * L * sale + sube, p[2] + uz * L * sale + vz * lado];
  const pts = [p, punto(.55, .4, .3), punto(.95, 1.5, .7), punto(.95, 2.9, .6), punto(.7, 3.8, -.1)];
  if (pts.some(c => c[2] > 2.4 && c[1] < 19.3 && abs(c[0]) < 8.2)) continue;   // las antiparras van ahí
  rulos.push({ pts, radios: [1.9, 1.75, 1.35, .85, .25] });
}
const pelo = mechones(.22, casco, rulos);
const tonoPelo = (x, y, z) => {
  const n = pelo.cual(x, y, z), punta = suave(9, 13.5, hypot(x, y - 10.3, z + 1.3)), t = n < 0 ? .75 : .8 + azar(n + 70) * .45;
  return [t * (1 + punta * .75), t * (1 + punta * .55), t * (1 + punta * .45)];       // puntas más claras y rojizas
};
const pesoPelo = (x, y, z) => suave(8, 14.5, hypot(x, y - 10, z + 1.3)) ** 1.4;
const tonoCara = (x, y, z) => { const c = suave(2.6, .4, hypot(abs(x) - 5.4, y - 5.6)) * suave(2, 5, z), n = suave(1.8, .6, hypot(x, y - 6, z - 7.6)); const q = max(c, n) * .22; return [1, 1 - q, 1 - q]; };   // cachetes y nariz

// cejas, anteojos y ojos van apoyados sobre la cara
const OJO = { x: 3.55, y: 7.9 };
const rect = (x, y, hx, hy, r) => { const a = abs(x) - hx + r, b = abs(y) - hy + r; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; };
const Z_MARCO = frente(craneo, OJO.x, OJO.y) + .75;
const anteojos = unir(.3,
  espejo((x, y, z) => hypot(rect(x - OJO.x, y - OJO.y, 2.75, 2.45, 1.1), z - Z_MARCO + .05 * (x - OJO.x) ** 2) - .4),
  capsula([-.9, 8.6, Z_MARCO], [.9, 8.6, Z_MARCO], .36),
  espejo(capsula([6.1, 8.7, Z_MARCO - .3], [8.2, 8.6, 1], .34)));
const cejas = espejo(unir(.3, capsula([1.5, 11.2, frente(craneo, 1.5, 11.2)], [3.8, 11.8, frente(craneo, 3.8, 11.8)], .6, .7),
  capsula([3.8, 11.8, frente(craneo, 3.8, 11.8)], [5.8, 11.1, frente(craneo, 5.8, 11.1)], .7, .4)));

function ojos(tipo) {
  const g = new THREE.Group(), z = frente(craneo, OJO.x, OJO.y);
  for (const l of [-1, 1]) {
    const ojo = new THREE.Group();
    ojo.position.set(l * OJO.x, OJO.y - .1, z - .1);
    ojo.rotation.y = l * .16;
    if (tipo === "abiertos") {                                 // voxel.js lo dibuja sobre la grilla: de acá salen el lugar y el color
      const n = pieza(new THREE.SphereGeometry(1, 8, 6), C.negro); n.position.set(-l * .15, -.05, .38);
      n.userData.ojo = true; ojo.add(n);
    } else {
      const c = pieza(new THREE.TorusGeometry(1.25, .22, 10, 24, Math.PI), C.negro);
      c.rotation.z = Math.PI; c.scale.y = .5; c.position.z = .35;
      ojo.add(c);
    }
    g.add(ojo);
  }
  return g;
}
function boca() {
  const p = x => new THREE.Vector3(x, 2.55 + .05 * x * x, frente(barba, x, 2.55) + .02);
  return pieza(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1.6, -.8, 0, .8, 1.6].map(p)), 20, .3, 10), C.labio);
}

// ───────────────────────── gestos ─────────────────────────
// Dibujados de a cuadraditos de media unidad: cada uno es un cubito pegado sobre la cara (ver voxel.js).
// Los ojos se escriben para el lado derecho (la primera letra es la de la nariz) y el izquierdo es su espejo.
const TINTA = { n: "#14110e", b: "#fffdf6", g: "#bdb7a8", r: "#4a0f0c", l: "#d4485a", v: "#2f5a0d" };
const GESTOS = {
  abierta: { y: 2.3, filas: ["..nnnnnn..", ".nbbbbbbn.", ".nrrrrrrn.", ".nrllllrn.", "..nlllln..", "...nnnn..."] },
  dientes: { y: 2.4, filas: [".nnnnnnnn.", "nbbgbbgbbn", "nbbgbbgbbn", ".nnnnnnnn."] },
  grito: { y: 1.8, filas: ["..nnnnnnnnnn..", ".nbbgbbbbgbbn.", ".nbrrrrrrrrbn.", ".nrrrrrrrrrrn.", ".nrrrllllrrrn.", ".nrrllllllrrn.", "..nbllllllbn..", "..nbbgbbgbbn..", "...nnnnnnnn..."] },
  apretados: { ojo: true, filas: [".....nn.", "...nnn..", ".nnn....", ".nnn....", "...nnn..", ".....nn."] },
  mareado: { ojo: true, filas: [".bbbbbb.", "bbnnnnbb", "bnbbbbnb", "bnbnnbnb", "bnbnbbnb", "bnbbnnbb", ".bnbbbb."] },
  enojados: { ojo: true, filas: ["......vv", "....vvvv", "vvvvvvbb", "vvvbnnbb", ".vbbnnbb", "..bbbbb."] },
};
export function pegatina(tipo) {
  const { y = OJO.y - .15, filas, ojo } = GESTOS[tipo], ancho = filas[0].length * .5, o = new THREE.Object3D();
  o.userData.pegatina = { x0: ojo ? 3.5 - ancho / 2 : -ancho / 2, y0: y + filas.length * .25, filas, ojo, tinta: TINTA };
  return o;
}

function antiparras() {
  const g = new THREE.Group();
  for (const l of [-1, 1]) {
    const copa = new THREE.Group();
    copa.position.set(l * 3.75, 15.4, 5.3);
    copa.rotation.set(-.3, l * .14, 0);
    const perfil = [[2.6, -2.4], [3.2, -2], [3.45, 0], [3.5, 1.1], [3.2, 1.6], [2.6, 1.7]].map(([r, y]) => new THREE.Vector2(r, y));
    const goma = pieza(new THREE.LatheGeometry(new THREE.SplineCurve(perfil).getPoints(24), 40), C.goma);
    goma.rotation.x = Math.PI / 2;
    const aro = pieza(new THREE.TorusGeometry(2.85, .5, 16, 40), C.metal); aro.position.z = 1.6;
    const vidrio = pieza(new THREE.SphereGeometry(1, 32, 20), C.lente); vidrio.scale.set(2.6, 2.6, .7); vidrio.position.z = 1.4;
    const reflejo = pieza(new THREE.CapsuleGeometry(.32, 1.7, 6, 12), "#ffffff"); reflejo.position.set(-.75, .65, 2); reflejo.rotation.z = -.8; reflejo.scale.z = .25;
    copa.add(goma, aro, vidrio, reflejo);
    g.add(copa);
  }
  const puente = pieza(new THREE.CapsuleGeometry(.5, 1.2, 8, 16), C.metal);
  puente.rotation.z = Math.PI / 2; puente.position.set(0, 15.9, 6.6);
  const correa = (x, y, z) => { const d = (hypot(x / 9.7, (z + 1.2) / 8.9) - 1) * 9; return hypot(max(abs(d) - .15, 0), max(abs(y - 14.6 - z * .06) - .75, 0)) - .3; };
  g.add(puente, pieza(malla(cortar(.2, correa, caja(0, 15, 9, 6.2, 5, 6, .5)), [-11, 12, -11.5, 11, 17, 9], .4), C.goma));
  return g;
}

// ───────────────────────── cuerpo (y = 0 es la cadera) ─────────────────────────
const cono = (y, a, b) => a + (b - a) * suave(9.5, -5, y);
const silueta = extra => (x, y, z) => {
  const rx = cono(y, 5, 6.7) + extra, rz = cono(y, 3.5, 4.7) + extra;
  const lado = (hypot(x / rx, z / rz) - 1) * min(rx, rz), alto = max(y - 9.4 - extra + .035 * x * x, -4.6 - y);
  return hypot(max(lado + 1, 0), max(alto + 1, 0)) + min(max(lado, alto) + 1, 0) - 1;
};
const abertura = y => 1.7 + .1 * max(0, 6 - y) + .22 * max(0, y - 6);
const tajo = (x, y, z) => max(abs(x) - abertura(y), -z);
const pliegues = (x, y, z) => .2 * sin(Math.atan2(x, z) * 10 + y * .25) * suave(3.5, -4, y);
const guardapolvo = cortar(.5, cortar(.4, (x, y, z) => silueta(0)(x, y, z) + pliegues(x, y, z), (x, y, z) => max(silueta(-1.1)(x, y - .4, z) + pliegues(x, y, z), y - 7.5)), tajo);
const solapas = comun(.4, silueta(.38), (x, y, z) => max(abs(abs(x) - abertura(y) - .85 - .5 * suave(4, 8, y)) - .75 - .5 * suave(4, 8, y), 3 - y, 1 - z));
const bolsillos = unir(.05, comun(.25, silueta(.42), caja(3.95, 4.9, 4, 1.25, 1.25, 3, .3)), espejo(comun(.25, silueta(.5), caja(5, -.7, 3.4, 1.6, 1.5, 2.6, .3))));
const cinto = comun(.25, silueta(.42), caja(0, 1.6, -5, 3.6, .7, 3.6, .3));
const pesoTela = (x, y) => suave(1.5, -5, y) ** 1.6;
function detalles() {                                          // botones y lapicera
  const g = new THREE.Group();
  const boton = (x, y, z) => { const b = pieza(new THREE.SphereGeometry(.42, 16, 10), "#8f8b80"); b.scale.z = .5; b.position.set(x, y, z); g.add(b); };
  for (const y of [2.4, .2]) boton(-abertura(y) - .8, y, frente(silueta(0), -abertura(y) - .8, y) + .12);
  for (const l of [-1, 1]) { boton(l * 2.8, 1.6, -4.55); g.children[g.children.length - 1].position.z = -4.65; }
  const lapiz = pieza(new THREE.CapsuleGeometry(.26, 1.5, 6, 12), "#2f7fd6");
  lapiz.position.set(4.4, 6.5, frente(silueta(.42), 4.4, 5.6) - .05); lapiz.rotation.set(-.12, 0, -.08);
  g.add(lapiz);
  return g;
}
const remera = unir(.8, comun(.5, silueta(-.8), (x, y) => .2 - y), capsula([0, 8, 0], [0, 10.4, .3], 2.3));
const cadera = ovoide(0, .2, 0, 5.1, 2.4, 3.5, 2.6);

const manga = unir(.5, capsula([0, 0, 0], [0, -4.2, 0], 2.05, 2.2));
const puno = caja(0, -1.1, 0, 2.55, 1.05, 2.55, .95);
const guante = l => unir(.45, ovoide(0, -3.6, 0, 1.85, 1.9, 1.85, 2.4),
  ...[-1.05, 0, 1.05].map(z => capsula([0, -4.4, z], [-l * .35, -5.6, z * .9], .8, .68)), capsula([-l * 1.2, -3.2, .9], [-l * 1.9, -4.5, 1.5], .75, .62));
const piernaF = unir(.6, capsula([0, -.4, 0], [0, -5.4, 0], 2.45, 2.2));
const zapa = comun(.35, unir(.9, ovoide(0, -6.5, 1.5, 2.45, 1.75, 3.6, 2.3), ovoide(0, -5.7, -.3, 2.3, 1.6, 2.3)), (x, y) => -7.4 - y);
const cordones = unir(.05, ...[0, 1, 2].map(i => capsula([-1, -5.05 - i * .38, 2 + i * .75], [1, -5.05 - i * .38, 2 + i * .75], .24)));
const suela = comun(.45, ovoide(0, -7.3, 1.45, 2.65, 1.1, 3.85, 2.6), (x, y) => max(-8 - y, y + 6.8));

function frasco(n = "") {
  const perfil = (r, y) => new THREE.Vector2(r, y), g = {};
  const curva = pts => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map(p => perfil(...p))).getPoints(48), 48);
  g["vidrio" + n] = pieza(curva([[0, -3], [2.9, -3], [3.5, -2.5], [3.1, -1.3], [1.7, 1], [1.25, 2.2], [1.25, 3.6], [1.75, 4]]), "#dff3f5");
  const pico = g["pico" + n] = pieza(new THREE.TorusGeometry(1.7, .24, 12, 32), "#eefafa");
  pico.rotation.x = Math.PI / 2; pico.position.y = 4;
  return g;
}

export function crearFran(particulas) {
  // primero los uniformes de las partes flexibles; los huesos se completan después de armar el personaje
  const uPelo = { value: new THREE.Vector4() }, uTela = { value: new THREE.Vector4() };
  const liquidos = ["frasco", "frasco2"].map(hueso => Object.assign(new Liquido([[0, -2.75], [2.7, -2.75], [3.1, -2.4], [2.75, -1.3], [1.45, .95], [1.02, 2.2], [1.02, 3.6], [0, 3.6]], -.1, C.liquido), { hueso, brillo: 0 }));
  const deLado = l => {
    const L = l < 0 ? "I" : "D";
    return {
      ["brazo" + L]: { en: "torso", pos: [l * 5.6, 7.6, 0], piezas: { ["manga" + L]: pieza(malla(manga, [-3, -7, -3, 3, 3, 3]), C.tela) } },
      ["mano" + L]: { en: "brazo" + L, pos: [0, -4, 0], piezas: {
        ["puno" + L]: pieza(malla(puno, [-3.2, -3, -3.2, 3.2, 1, 3.2], .5), C.tela),
        ["guante" + L]: pieza(malla(guante(l), [-3.6, -7.5, -3.2, 3.6, -1, 3.6], .4, { tapa: puno }), C.guante) } },
      ["pierna" + L]: { en: "cadera", pos: [l * 2.75, 0, 0], piezas: {
        ["pantalon" + L]: pieza(malla(piernaF, [-3.5, -8.5, -3.5, 3.5, 3, 3.5]), C.pantalon),
        ["zapa" + L]: pieza(malla(zapa, [-3.5, -9, -3.5, 3.5, -3, 6], .45, { tapa: piernaF }), C.zapa),
        ["cordones" + L]: pieza(malla(cordones, [-1.8, -6.5, 1.2, 1.8, -4.2, 4.5], .24), C.suela),
        ["suela" + L]: pieza(malla(suela, [-3.5, -9, -3.5, 3.5, -6, 6.2], .36), C.suela) } },
    };
  };
  const I = deLado(-1), D = deLado(1);
  const p = personaje({
    huesos: {
      cadera: { pos: [0, 8, 0], piezas: { cadera: pieza(malla(cadera, [-6, -3, -5, 6, 4, 5]), C.pantalon) } },
      torso: { en: "cadera", pos: [0, 0, 0], piezas: {
        guardapolvo: pieza(malla(guardapolvo, [-8.5, -6, -7, 8.5, 11, 7], .36, { peso: pesoTela }), C.tela, { rezago: uTela }),
        solapas: pieza(malla(solapas, [-8, 1, 0, 8, 11.5, 6.5], .36), C.tela),
        bolsillos: pieza(malla(bolsillos, [-8.5, -3.5, 0, 8.5, 7, 7], .3, { peso: pesoTela }), C.tela, { rezago: uTela }),
        cinto: pieza(malla(cinto, [-4.5, 0, -7, 4.5, 3, 0], .36), C.tela),
        detalles: detalles(),
        remera: pieza(malla(remera, [-7, -1, -6, 7, 13.5, 6], .55, { tapa: guardapolvo }), C.remera) } },
      cabeza: { en: "torso", pos: [0, 9.6, .3], piezas: {
        cara: pieza(malla(cara, [-10.5, -1.5, -8.5, 10.5, 15.5, 9.5], .5, { tono: tonoCara, tapa: unir(.1, casco, mandibula) }), C.piel),
        barba: pieza(malla(barba, [-10.5, -4, -4, 10.5, 10, 10.5], .4, { tono: tonoBarba }), C.barba),
        pelo: pieza(malla(pelo, [-16, -1, -15, 16, 25.5, 11], .5, { tono: tonoPelo, peso: pesoPelo }), C.pelo, { rezago: uPelo }),
        cejas: pieza(malla(cejas, [-7.5, 9.5, 2, 7.5, 13.5, 8.5], .35), C.pelo),
        anteojos: pieza(malla(anteojos, [-9.5, 4.5, 0, 9.5, 11.5, 9.5], .26), C.marco),
        antiparras: antiparras(), ojos_abiertos: ojos("abiertos"), ojos_cerrados: ojos("cerrados"), ojos_apretados: pegatina("apretados"), ojos_mareado: pegatina("mareado"),
        boca_seria: boca(), boca_abierta: pegatina("abierta"), boca_dientes: pegatina("dientes") } },
      ...I, ...D,
      frasco: { en: "manoD", pos: [0, -7.9, 1.7], piezas: { ...frasco(), liquido: liquidos[0].grupo } },
      frasco2: { en: "manoI", pos: [0, -7.9, 1.7], piezas: { ...frasco("2"), liquido2: liquidos[1].grupo } },
    },
    poses: { parado: {} },
    variantes: { ojos: { abiertos: "ojos_abiertos", cerrados: "ojos_cerrados", apretados: "ojos_apretados", mareado: "ojos_mareado" }, boca: { seria: "boca_seria", abierta: "boca_abierta", dientes: "boca_dientes" } },
    caraNormal: { ojos: "abiertos", boca: "seria" },
  });
  const flexible = (hueso, ancla, uniforme, ops) => Object.assign(new Rezago(p.huesos[hueso], ancla, ops), { uniforme });
  p.liquidos = liquidos; p.uTela = uTela;
  p.flexibles = [flexible("cabeza", [0, 18, -1], uPelo, { frec: 2.7, amort: .16, tope: 1.9, giro: .3 }), flexible("torso", [0, -4, 0], uTela, { frec: 2.1, amort: .2, tope: 1.5, giro: .32 })];
  // verde: piel de Hulk (0 a 1) · hollín: manchas de la explosión. Lo aplica el material, cubito por cubito.
  p.uTinte = { value: new THREE.Vector2() };
  p.tinte = (verde, hollin) => p.uTinte.value.set(max(0, min(1, verde)), max(0, min(1, hollin)));
  p.hulk = crearHulk(p, { antiparras, pegatina });
  const libro = crearLibro({ tapa: "#7c2a1a", dibujo: ATOMO });
  vivir(p, p.hulk, libro, particulas);
  p.cuerpos = { fran: p, hulk: p.hulk, libroFran: libro }; p.rumbo = .38;
  p.podio = { 1: "invento", 2: "hulk", 3: "hulk", 4: "explosion" };
  return p;
}
