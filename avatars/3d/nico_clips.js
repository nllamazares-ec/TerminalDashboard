// Lo que hacen Nico y su dino: la espera, las tres animaciones del podio y dormido. Cada una es una sola actividad y cierra donde empezó.
//   festejo (1.º): saltan por turnos, el dino corre alrededor, lo levanta, lo lanza por el aire, se abrazan y chocan los cinco
//   enojo (2.º y 3.º): el dino ve al ganador, bufa y se le escapa; Nico lo frena de la cola y lo calma a caricias
//   derrota (4.º): empiezan y terminan dormidos; juegan a la pelota, el dino se le cruza y la pelota le cae en la cabeza
//   dormido: le lee al dino, que se duerme primero; cabecea, se despierta de golpe y termina durmiendo sobre el libro
import * as THREE from "three";
import { clip, mezcla } from "./animador.js";
import { actuar, taller, entre, alguno, CUERPO } from "./actor.js";
import { CORAZON, ZETA } from "./efectos.js";
import { LIBRO, llevarLibro } from "./libro.js";

const { sin, cos, abs, max, min, exp, random, atan2, PI } = Math, RAD = PI / 180, uno = x => max(0, min(1, x)), suave = x => x * x * (3 - 2 * x);
const ROSA = ["#ff5a7a", "#ff8aa0", "#e8304f"], CASA = { dP: [14, 0, 3], dG: 58 };

// ───────────────────────── poses que se repiten ─────────────────────────
const DE_PIE = { cad: [0, 0, 0], sienta: 0, tor: [0, 0, 0], cab: [0, 0, 0], pI: [0, 0], pD: [0, 0], kI: 0, kD: 0 };
const QUIETAS = { mI: [-7.3, .3, .8], mD: [7.3, .3, .8], gI: 0, gD: 0 }, ARRIBA = { mI: [-10.5, 15.5, 3], mD: [10.5, 15.5, 3], gI: 0, gD: 0 };
const AGACHADO = { cad: [0, -1.4, 0], tor: [12, 0, 0], cab: [-4, 0, 0], pI: [-26, -9], pD: [-26, 9], kI: 42, kD: 42 };
const DINO = { dC: [0, 0, 0], dN: [0, 0, 0], dB: 0, dO: [0, 0], dI: 0, dD: 0 };
const DORMIDO = { lug: [0, 0, 0], gira: 0, cad: [0, -4.7, -1], sienta: 1, tor: [14, 0, 0], cab: [16, 0, 0], pI: [-120, -5], pD: [-120, 5], kI: 116, kD: 116, mI: [-3, 2.6, 7.4], mD: [3, 2.6, 7.4], gI: 0, gD: 0, vuelco: 0 };
const DINO_DORMIDO = { dP: [15, -2.8, 3], dG: 58, dC: [14, 0, 0], dN: [14, 0, 0], dB: 0, dO: [0, 0], dI: -102, dD: -102 };
const PELOTA = [23, 2.7, 11];                                  // donde queda la pelota mientras duermen

// Da vuelta una animación, izquierda por derecha: en el 3.º el ganador queda del otro lado.
const NEG = { dP: v => [-v[0], v[1], v[2]], lug: v => [-v[0], v[1], v[2]], cP: v => [-v[0], v[1], v[2]], cad: v => [-v[0], v[1], v[2]], dG: v => -v, gira: v => -v, cG: v => -v, tor: v => [v[0], -v[1], -v[2]], cab: v => [v[0], -v[1], -v[2]], dC: v => [v[0], -v[1], -v[2]], dN: v => [v[0], -v[1], -v[2]], dO: v => [v[0], -v[1]] };
const PAR = { mI: "mD", mD: "mI", pI: "pD", pD: "pI", kI: "kD", kD: "kI", gI: "gD", gD: "gI" }, X = { mI: 0, mD: 0, pI: 1, pD: 1 };
const espejar = pasos => pasos.map((o, i) => { const r = { ...(i ? {} : { zurdo: true }) }; for (const [k, v] of Object.entries(o)) r[PAR[k] || k] = NEG[k] ? NEG[k](v) : k in X ? v.map((x, j) => j === X[k] ? -x : x) : v; return r; });

const LEYENDO = { lug: [-4, 0, 0], gira: 0, cad: [0, -4.7, -1], sienta: 1, pI: [-88, -17], pD: [-88, 17], kI: 5, kD: 5, gI: 0, gD: 0, vuelco: 0 };

export function vivirNico(p, dino, pelota, libro, particulas) {
  const { punto, pies, nube, polvo, soplo } = taller(p, particulas), V = new THREE.Vector3(), H = p.huesos, D = dino.huesos, fx = () => p.efectos;
  const deDino = (hueso, x = 0, y = 0, z = 0) => punto(hueso, x, y, z, dino), aca = v => p.raiz.parent ? p.raiz.parent.worldToLocal(v) : v;   // de la escena a su lugar
  const patas = () => { const v = dino.raiz.getWorldPosition(new THREE.Vector3()); v.y = pies().y; return v; };

  // ───────────── efectos ─────────────
  const TIERRA = ["#8b8f96", "#a5a9b0"], tierra = (c, n, fuerza = 14) => nube(c.setY(c.y + .7), n, { radio: 2.4, tam: [.4, .95], vida: [.3, .6], fuerza, sube: 2, chato: .1, colores: TIERRA });
  const chispear = (pos, n, fuerza = 26, colores = ["#ffe9a8", "#ffd21a", "#ffffff"]) => nube(pos, n, { tipo: "chispa", radio: .6, tam: [.25, .55], vida: [.3, .8], fuerza, sube: 4, colores });
  const onda = (c, ops) => fx().dibujos.onda(c, ops);
  const corazoncito = () => fx().dibujos.nota(deDino("cabeza", entre(-1, 1), 8, 2), V.set(entre(-5, 5), entre(8, 12), 0), alguno(ROSA), { forma: CORAZON, u: entre(.32, .45), dura: 1.5, flota: 6 });
  const zeta = de => fx().dibujos.nota(de(), V.set(entre(5, 8), 6, 0), "#cfe0f5", { forma: ZETA, u: entre(.5, .75), dura: 2.1, flota: 6 });
  let grande = null;                                           // el corazón del abrazo, que después estalla
  const corazon = () => { grande = fx().dibujos.nota(punto("cabeza", 4, 27, 0), V.set(0, 3, 0), ROSA[0], { forma: CORAZON, u: 1.7, dura: 9, flota: 1 }); };
  const estallar = () => { if (!grande) return; const { p: c, u } = grande; CORAZON.forEach((f, r) => [...f].forEach((ch, k) => { if (ch !== "#") return; const x = (k - 4) * u, y = (3.5 - r) * u; for (let i = 0; i < 3; i++) particulas.soltar(i ? "chispa" : "trozo", new THREE.Vector3(c.x + x, c.y + y, c.z), new THREE.Vector3(x * entre(3, 7), y * entre(3, 7) + 8, entre(-24, 24)), entre(.35, .8), alguno([...ROSA, "#ffd0da"]), entre(.7, 1.4)); })); grande.t = 99; grande = null; p.golpe = .45; };
  const bufido = (n = 3) => { const de = deDino("cabeza", 0, 3.2, 6.6), a = deDino("cabeza", 0, 2.4, 16).sub(de); for (const l of [-1, 1]) for (let i = 0; i < n; i++) particulas.soltar("humo", deDino("cabeza", l * 1.6, 3.2, 6.8), a.clone().multiplyScalar(entre(.8, 1.9)).add(V.set(entre(-3, 3), entre(0, 4), entre(-3, 3))), entre(.35, .85), alguno(["#dfe3e6", "#c3c7cb", "#eef1f3"]), entre(.35, .75)); };
  const rugir = k => { p.golpe = max(p.golpe, .5 + k * .25); onda(deDino("cabeza", 0, 1, 7), { radio: 15 + k * 8, parada: true, color: alguno(["#ffb36b", "#ffd98a", "#ff8a5c"]), lado: 1.5, dura: .6 }); };
  const alarido = () => { const de = deDino("cabeza", 0, .6, 6), a = deDino("cabeza", 0, .6, 16).sub(de); particulas.soltar("chispa", de, a.multiplyScalar(entre(5, 9)).add(V.set(entre(-16, 16), entre(-14, 18), entre(-16, 16))), entre(.3, .6), alguno(["#ffb36b", "#ffd98a", "#ffffff"]), entre(.3, .55)); };
  const pisoton = l => { tierra(deDino(l ? "pataI" : "pataD", 0, -3.4, 0).setY(pies().y), 7, 18); p.golpe = max(p.golpe, .28); };
  const seCalla = () => { p.golpe = 1; polvo(24); };

  // ───────────── la pelota ─────────────
  // rueda: va hasta un lugar del piso · mano, boca: la lleva alguno de los dos · vuela: tiro con destino, que se corrige si el destino se mueve · libre: rebota sola
  const B = { p: new THREE.Vector3(...PELOTA), v: new THREE.Vector3(), modo: "rueda", meta: new THREE.Vector3(...PELOTA), t: 0, giro: new THREE.Quaternion() }, R = 2.7, EJE = new THREE.Vector3(), Q = new THREE.Quaternion();
  const EN_MANO = () => aca(punto("manoD", 0, -6.2, 1.2)), EN_BOCA = () => aca(deDino("cabeza", 0, .8, 8)), EN_LA_CABEZA = () => aca(punto("cabeza", 0, 18.4, 1.5));
  const tirar = (T, alto, meta) => { Object.assign(B, { modo: "vuela", t: T, g: 8 * alto / T ** 2, destino: meta }); };
  function moverPelota(dt) {
    const antes = B.p.clone();
    if (B.modo === "mano" || B.modo === "boca") { B.p.lerp(B.modo === "mano" ? EN_MANO() : EN_BOCA(), 1 - exp(-dt * 24)); B.v.set(0, 0, 0); }
    else if (B.modo === "rueda") { B.v.y -= 120 * dt; B.p.x += (B.meta.x - B.p.x) * (1 - exp(-dt * 3.2)); B.p.z += (B.meta.z - B.p.z) * (1 - exp(-dt * 3.2)); B.p.y += B.v.y * dt; }
    else if (B.modo === "vuela") {
      const m = B.destino(), f = max(dt, B.t -= dt); B.v.set((m.x - B.p.x) / f, (m.y - B.p.y) / f + B.g * f / 2 - B.g * dt, (m.z - B.p.z) / f); B.p.addScaledVector(B.v, dt);
    } else { B.v.y -= 120 * dt; B.p.addScaledVector(B.v, dt); if (B.p.y <= R + .1) { const freno = exp(-dt * 1.7); B.v.x *= freno; B.v.z *= freno; } }
    if (B.p.y < R) { B.p.y = R; if (B.v.y < -14) { if (B.modo === "libre") tierra(p.raiz.parent.localToWorld(B.p.clone()).setY(pies().y), 5, 10); B.v.y *= -.62; } else B.v.y = 0; }
    const d = B.p.clone().sub(antes); d.y = 0; const l = d.length(); if (l > .001 && B.modo !== "mano" && B.modo !== "boca") B.giro.premultiply(Q.setFromAxisAngle(EJE.set(d.z / l, 0, -d.x / l), l / R));
    if (B.modo === "vuela") B.giro.premultiply(Q.setFromAxisAngle(EJE.set(1, 0, .3).normalize(), dt * 7));
    pelota.raiz.position.copy(B.p); pelota.raiz.quaternion.copy(B.giro);
  }

  // ───────────── animaciones ─────────────
  const canales = {
    // dP, dG: dónde está el dino y para dónde mira · dC, dN, dB, dO, dI, dD: cuerpo, cabeza, boca, cola y patas · cP, cG: lo mismo, pero cuando lo lleva en brazos (en el espacio del torso) · vuelco: Nico cae de espaldas
    reposo: { ...CUERPO, ...CASA, dG: [58], dC: [0, 0, 0], dN: [0, 0, 0], dB: [0], dO: [0, 0], dI: [0], dD: [0], cP: [0, 22, 1], cG: [40], vuelco: [0], ...LIBRO.reposo },
    // gI, gD: 1 = la mano va al dino, a donde diga "toma" · carga: 1 = lo lleva en brazos · ronda: 1 = corre alrededor de Nico · busca: 1 = va hasta la pelota
    suaves: { gI: [0], gD: [0], carga: [0], corre: [0], ronda: [0], busca: [0], menea: [.3], infla: [0], ...LIBRO.suaves },
    // brinca: [alto, veces] y lanza: [alto, vueltas], repartidos en lo que dura el paso
    cara: { ...LIBRO.cara, ojoD: "abierto", toma: "cabeza", brinca: null, lanza: null, vuelta: 0, aplaude: false, pisa: false, ruge: 0, zurdo: false, pelota: false, choca: false, estrellas: false },
  };
  const ACARICIA = { toma: "cabeza", gD: 1 }, EN_ALTO = { carga: 1, cP: [0, 21.5, 2], cG: 78, toma: "lados", gI: 1, gD: 1 }, TOMA_IMPULSO = { ...AGACHADO, ...QUIETAS, mI: [-9, 2, -3], mD: [9, 2, -3] };
  const LADO = { dP: [8.5, 0, 3], dG: 62 };                    // en el enojo, el dino está entre Nico y el ganador
  const T_VUELO = [450, 800, 560, 520, 420];                   // lo que pasa mientras la pelota está en el aire

  const ENOJO = [
    { ms: 2100, mov: "respira", ...QUIETAS, ...ACARICIA, ...LADO, ...DINO, dN: [-6, 0, 7], lug: [-5, 0, 0], menea: 1, cab: [6, 16, 0], ojos: "abiertos", boca: "sonrisa", ojoD: "cerrado" },
    { ms: 800, mov: "", f: 4, gD: 0, menea: 0, dN: [-20, 26, 0], ojoD: "abierto", cab: [0, 24, 0], boca: "o" },                      // ve al ganador
    { ms: 1100, f: 3, ojoD: "furioso", dN: [6, 22, 0], dC: [9, 0, 0], dB: 13, dO: [24, 0], cab: [8, 18, 0], ruge: .5, boca: "seria", cada: [.2, () => bufido(1)] },   // gruñe
    { ms: 1900, pisa: true, dN: [2, 22, 0], ojos: "sorpresa", boca: "o", tor: [-5, 0, 0], ruge: .3, cada: [.38, () => bufido(4)] },                                          // patea el piso y bufa
    { ms: 420, pisa: false, f: 4, dP: [6, 0, 3], dC: [16, 0, 0], infla: .5, lug: [-6, 0, 0] },
    { ms: 400, mov: "agacha:.6", f: 4, dP: [12, 0, 3], dG: 82, dC: [10, 0, 0], corre: 1, fs: 6, infla: 0, toma: "cola", gI: 1, gD: 1, lug: [-5.5, 0, 1], gira: 52, cab: [0, 0, 0], tor: [16, 0, 0], boca: "grito", al: () => { tierra(patas(), 16, 26); p.golpe = .3; } },   // se escapa y lo agarra de la cola
    { ms: 1500, mov: "tiembla:1.6", f: 2.6, dP: [12.7, 0, 3], lug: [-3.8, 0, 1], tor: [-20, 0, 0], cad: [0, -1.6, -1], pI: [-44, -8], pD: [-40, 8], kI: 12, kD: 8, cab: [6, 0, 0], ojos: "apretados", boca: "dientes", ruge: .4, cada: [.05, () => { tierra(patas(), 1, 18); if (random() < .6) tierra(pies().add(V.set(entre(0, 5), 0, 2)), 1, 12); }] },   // y lo lleva a la rastra
    { ms: 1100, dP: [14, 0, 3], lug: [-2.2, 0, 1], tor: [-27, 0, 0], boca: "grito", cada: [.05, () => { tierra(patas(), 2, 20); if (random() < .6) tierra(pies().add(V.set(entre(0, 5), 0, 2)), 1, 12); }] },
    { ms: 600, mov: "", f: 3, fs: 4, dP: [9.5, 0, 3], lug: [-5, 0, 1], corre: 0, tor: [-14, 0, 0], boca: "dientes", ruge: 0, al: () => tierra(patas(), 12, 20) },       // tira y lo frena
    { ms: 480, gI: 0, gD: 0, mI: [-7.6, 12, 4], mD: [7.6, 12, 4], ...DE_PIE, tor: [-6, 0, 0], dG: 62, dC: [-14, 0, 0], dN: [-16, 14, 0], infla: 1, ojos: "sorpresa", boca: "o" },
    { ms: 700, mov: "tiembla:1.4", f: 4.5, fs: 7, infla: .3, dC: [8, 0, 0], dN: [-10, 18, 0], dB: 44, dO: [30, 0], ruge: 1.6, tor: [-11, 0, 0], cab: [-6, -8, 0], ojos: "apretados", boca: "dientes", lejos: .08, al: () => rugir(1), cada: [.02, alarido] },   // el rugido
    { ms: 700, mov: "tiembla:1.8", al: () => { rugir(2); const c = patas(); onda(c.setY(c.y + .5), { radio: 30, color: "#ffb36b" }); }, cada: [.02, alarido] },
    { ms: 700, mov: "tiembla:1.2", al: () => rugir(1.4), cada: [.03, alarido] },
    { ms: 950, mov: "", f: 2.6, fs: 3, lejos: 0, infla: 0, ruge: .2, dB: 8, dN: [6, 10, 0], dC: [4, 0, 0], dO: [8, 0], dP: [6.5, 0, 4], lug: [-4, 0, 0], gira: 26, cad: [0, -2.6, 0], pI: [-4, -10], pD: [-4, 10], kI: 94, kD: 94, tor: [10, 6, 0], cab: [4, 14, -10], toma: "abrazo", gI: 1, gD: 1, ojos: "cerrados", boca: "seria" },   // lo abraza
    { ms: 1200, mov: "mece:1.6", ojoD: "abierto", dB: 0, ruge: 0, dN: [0, 0, 0], dC: [0, 0, 0], al: () => bufido(3) },
    { ms: 2000, mov: "respira", toma: "caricia", gI: 0, mI: [-7.3, .3, .8], ojoD: "cerrado", dN: [-6, 0, 7], menea: 1, ojos: "felices", boca: "sonrisa", cada: [.7, corazoncito] },                                               // y lo calma
    { ms: 1100, f: 2.4, ...DE_PIE, gira: 0, lug: [-5, 0, 0], toma: "cabeza", cab: [6, 16, 0], ...LADO, ojos: "abiertos" },
  ];

  const clips = {
    espera: clip([
      { ms: 3000, mov: "respira", boca: "sonrisa", ...QUIETAS, ...CASA, ...DINO },
      { ms: 1700, dN: [-8, -34, 0], menea: 1 },                                                              // el dino lo mira
      { ms: 1500, dN: [10, 12, 6], menea: .5 },
      { ms: 1300, dN: [0, 0, 0], menea: .3 },
    ], canales),

    festejo: clip([
      { ms: 800, mov: "respira", ...QUIETAS, ...CASA, ...DINO, menea: .7, boca: "sonrisa" },
      { ms: 220, mov: "agacha", f: 4.5, ...TOMA_IMPULSO },
      { ms: 440, mov: "salto:6", f: 4, ...DE_PIE, ...ARRIBA, cab: [-6, 10, 0], pI: [-30, -10], pD: [16, 10], kI: 40, kD: 40, ojos: "felices", boca: "abierta" },                          // salta uno…
      { ms: 440, mov: "cae:.6", ...DE_PIE, ...QUIETAS, mI: [-9, 5, 4], mD: [9, 5, 4], cab: [4, 18, 0], brinca: [8, 1], dN: [-14, 0, 0], al: () => tierra(patas(), 6) },                     // …y salta el otro
      { ms: 220, mov: "agacha", f: 4.5, brinca: null, dN: [0, 0, 0], ...TOMA_IMPULSO, al: () => tierra(patas(), 8) },
      { ms: 540, mov: "salto:11", f: 4, ...DE_PIE, ...ARRIBA, cab: [-8, 10, 0], pI: [16, -12], pD: [-34, 12], kI: 50, kD: 50 },
      { ms: 540, mov: "cae:.8", ...DE_PIE, ...QUIETAS, mI: [-9, 5, 4], mD: [9, 5, 4], cab: [0, 18, 0], brinca: [13, 1], dN: [-14, 0, 0], al: () => tierra(patas(), 8) },
      { ms: 240, mov: "agacha:1.2", f: 4.5, brinca: null, dN: [0, 0, 0], ...TOMA_IMPULSO, al: () => tierra(patas(), 12) },
      { ms: 660, mov: "salto:17", f: 4, ...DE_PIE, ...ARRIBA, cab: [-10, 0, 0], pI: [-14, -52], pD: [-14, 52], brinca: [17, 1], dN: [-16, 0, 0], boca: "grito", al: () => tierra(patas(), 10) },   // y los dos juntos
      { ms: 360, mov: "cae:1.2", brinca: null, dN: [0, 0, 0], ...DE_PIE, ...QUIETAS, boca: "abierta", al: () => { p.golpe = .5; tierra(patas(), 14); } },
      { ms: 1700, mov: "mece:1.6", f: 3, fs: 3, ronda: 1, corre: 1, aplaude: true, mI: [-3, 8, 8.6], mD: [3, 8, 8.6], dC: [10, 0, 0], dN: [-10, 0, 0], menea: 0, boca: "sonrisa", cada: [.05, () => tierra(patas(), 1, 10)] },   // corre alrededor
      { ms: 2000, mov: "mece:2.4", boca: "abierta", cada: [.035, () => tierra(patas(), 1, 14)] },
      { ms: 420, mov: "agacha:.8", f: 4, fs: 4, ronda: 0, corre: 0, aplaude: false, ...AGACHADO, tor: [4, 10, 0], cab: [-2, 14, 0], mI: [-3, 5, 9], mD: [9, 5, 9], dC: [12, 0, 0], dN: [-14, 0, 0], ...CASA },
      { ms: 640, mov: "", f: 3.2, fs: 1.5, ...DE_PIE, lanza: [11, 0], ...EN_ALTO, tor: [-4, 0, 0], ...DINO, boca: "grito" },                                                                 // le salta a los brazos
      { ms: 500, mov: "cae:.7", lanza: null, menea: 1, dN: [-10, 0, 0] },
      { ms: 1900, mov: "camina:.5", vuelta: 1, tor: [-3, 0, 0], ojos: "felices", boca: "abierta" },                                                                                       // lo pasea en alto
      { ms: 280, mov: "agacha:1.4", f: 4.5, vuelta: 0, ...AGACHADO, tor: [2, 0, 0] },
      { ms: 700, mov: "", f: 3.6, ...DE_PIE, tor: [-5, 0, 0], cab: [-12, 0, 0], lanza: [15, 1], gI: 0, gD: 0, mI: [-9, 18.5, 4], mD: [9, 18.5, 4], ojos: "abiertos" },                    // lo lanza
      { ms: 340, mov: "cae:1", f: 4.5, fs: 6, lanza: null, gI: 1, gD: 1, ...AGACHADO, tor: [0, 0, 0], ojos: "felices" },
      { ms: 960, mov: "", f: 3.4, fs: 5, ...DE_PIE, tor: [-7, 0, 0], cab: [-16, 0, 0], lanza: [24, 2], gI: 0, gD: 0, ojos: "sorpresa", boca: "o", lejos: .16 },                              // y otra vez, más alto
      { ms: 420, mov: "cae:1.6", f: 4.5, fs: 6, lanza: null, gI: 1, gD: 1, ...AGACHADO, tor: [-2, 0, 0], ojos: "apretados", boca: "dientes", lejos: 0, al: () => { p.golpe = .3; polvo(14); } },
      { ms: 1000, mov: "mece:1", f: 2.6, fs: 2.4, ...DE_PIE, cP: [10.4, -1, 4.6], cG: 18, toma: "abrazo", tor: [0, 6, -3], cab: [2, 6, -12], ojos: "felices", boca: "sonrisa", ojoD: "cerrado", dN: [0, 0, 8] },   // el abrazo
      { ms: 1800, mov: "mece:2.2", al: corazon },
      { ms: 700, mov: "", cab: [-10, 4, 0], ojos: "abiertos", boca: "abierta", ojoD: "abierto", dN: [-12, 0, 0], al: estallar },                                                          // estalla el corazón
      { ms: 620, f: 3, fs: 2.6, ...AGACHADO, carga: 0, gI: 0, gD: 0, ...QUIETAS, dP: [16, 0, 4], dG: -62, dN: [0, 0, 0], boca: "sonrisa" },
      { ms: 420, mov: "agacha:.6", f: 3.6, ...DE_PIE, tor: [2, 14, 0], cab: [2, 20, 0], mD: [10, 15, 6], dC: [10, 0, 0] },
      { ms: 230, mov: "", f: 5, mD: [11.4, 10.5, 7.5], brinca: [8, .5], dC: [-10, 0, 0], dN: [-10, 0, 0], boca: "grito", ojos: "felices" },
      { ms: 230, brinca: [8, -.5], choca: true, al: () => { chispear(punto("manoD", 0, -5, 1), 34, 40); p.golpe = .5; } },                                                                 // ¡choque los cinco!
      { ms: 900, mov: "mece:1.4", f: 3, brinca: null, mD: [10.5, 15.5, 4], dC: [0, 0, 0], dN: [-8, 0, 0], menea: 1, boca: "abierta" },
      { ms: 900, mov: "respira", f: 2.4, choca: false, ...DE_PIE, ...QUIETAS, ...CASA, ...DINO, menea: .7, ojos: "abiertos", boca: "sonrisa" },
    ], canales),

    enojo: clip(ENOJO, canales),

    derrota: clip([
      { ms: 1900, mov: "respira:1.6", pelota: true, ...DORMIDO, ...DINO_DORMIDO, menea: 0, ojos: "cerrados", boca: "seria", ojoD: "cerrado", al: () => { if (B.modo !== "rueda") { B.modo = "rueda"; B.p.set(...PELOTA); } B.meta.set(...PELOTA); }, cada: [.95, () => zeta(random() < .6 ? () => punto("cabeza", 7, 13, 5) : () => deDino("cabeza", 0, 7, 4))] },
      { ms: 900, ojoD: "abierto", dP: [15, 0, 3], dC: [-8, 0, 0], dN: [-14, 0, 0], dI: 0, dD: 0, dB: 16, menea: .6 },                                                  // el dino se despierta
      { ms: 600, mov: "", f: 3.2, fs: 3, busca: 1, dG: 48, dC: [30, 0, 0], dN: [12, 0, 0], dB: 20, corre: .5 },
      { ms: 650, f: 3, busca: 0, corre: .6, dP: [16.5, 0, 5], dG: -66, dC: [0, 0, 0], dN: [0, 0, 0], dB: 14, al: () => { B.modo = "boca"; } },                       // va por la pelota
      { ms: 300, f: 4.5, corre: 0, dP: [14, 0, 4.4], dN: [10, 0, 0], tor: [14, 0, 5], cab: [14, 0, 8] },                                                              // y lo empuja con el hocico
      { ms: 300, dP: [16.5, 0, 5], dN: [-4, 0, 0], tor: [14, 0, 0], cab: [16, 0, 0] },
      { ms: 300, dP: [13.6, 0, 4.4], dN: [12, 0, 0], tor: [12, 0, 8], cab: [10, 0, 10], ojos: "sorpresa", boca: "o" },
      { ms: 750, f: 2.8, dP: [16.5, 0, 5], dN: [-6, 0, 0], menea: 1, tor: [4, 0, 0], cab: [0, 32, 0], ojos: "abiertos" },
      { ms: 650, f: 3, ...DE_PIE, ...QUIETAS, cab: [6, 26, 0], mD: [10.5, 4, 7], boca: "sonrisa", brinca: [4, 2] },                                                       // se levanta a jugar
      { ms: 550, f: 3, brinca: null, dB: 0, mD: [8.5, 6, 7], cab: [4, 12, 0], dP: [19, 0, 5], al: () => { B.modo = "mano"; } },
      { ms: 340, mov: "agacha", f: 4, ...AGACHADO, mD: [8.5, 1, 6], cab: [-6, 6, 0] },
      { ms: 900, mov: "", f: 3.6, ...DE_PIE, mD: [8.5, 10, 7], cab: [-20, 10, 0], tor: [-5, 0, 0], boca: "abierta", dN: [-22, 0, 0], al: () => tirar(.9, 17, EN_MANO) },   // la tira y la ataja
      { ms: 650, mov: "cae:.5", mD: [8.5, 5, 7], cab: [4, 12, 0], tor: [2, 0, 0], ojos: "felices", dN: [0, 0, 0], brinca: [6, 2], al: () => { B.modo = "mano"; } },
      { ms: 460, mov: "agacha:1.5", f: 4, ...AGACHADO, brinca: null, mD: [9, -1, 5], ojos: "apretados", boca: "dientes", dN: [-10, 0, 0] },
      { ms: T_VUELO[0], mov: "salto:4", f: 4, ...DE_PIE, mD: [9, 16, 5], cab: [-26, 0, 0], tor: [-8, 0, 0], ojos: "abiertos", boca: "abierta", dN: [-30, 0, 0], al: () => tirar(T_VUELO.reduce((a, b) => a + b) / 1000, 74, EN_LA_CABEZA) },   // la segunda, mucho más alta
      { ms: T_VUELO[1], mov: "camina", f: 2.4, lug: [-3, 0, -2], cab: [-30, 0, 0], ...ARRIBA, mI: [-7, 14, 7], mD: [7, 14, 7], dP: [23, 0, 1], dG: -88, dC: [12, 0, 0], dN: [-6, 0, 0], corre: 1 },   // retrocede mirando para arriba…
      { ms: T_VUELO[2], mov: "salto:15", f: 2.3, fs: 5, dP: [-20, 0, 1], vuelco: -82, lug: [-1, 0, 0], tor: [-4, 0, 0], cab: [8, 0, 0], mI: [-13, 10, 2], mD: [13, 10, 2], pI: [-34, -18], pD: [-8, 18], kI: 20, kD: 40, ojos: "sorpresa", boca: "grito", al: () => { p.golpe = .5; polvo(14); }, cada: [.03, () => tierra(patas(), 1, 14)] },   // …y el dino se le cruza
      { ms: T_VUELO[3], mov: "cae:1.6", f: 4, ...DORMIDO, tor: [4, 0, 0], cab: [10, 0, 0], pI: [-88, -15], pD: [-88, 15], kI: 6, kD: 6, mI: [-8.6, -1, -1.2], mD: [8.6, -1, -1.2], ojos: "apretados", boca: "dientes", corre: 0, dG: 40, dC: [0, 0, 0], dN: [0, 20, 0], al: seCalla },
      { ms: T_VUELO[4], f: 3, cab: [-4, 0, 0], ojos: "abiertos", boca: "seria" },
      { ms: 340, f: 7, cab: [26, 0, 6], tor: [12, 0, 0], ojos: "apretados", boca: "dientes", al: () => { B.modo = "libre"; B.v.set(5, 42, 8); p.golpe = .6; chispear(punto("cabeza", 0, 17, 1), 22, 26); } },   // y le pega en la cabeza
      { ms: 1700, mov: "mece:3", f: 2.4, cab: [4, 0, 6], tor: [4, 0, 0], ojos: "mareado", boca: "seria", estrellas: true, dN: [8, 26, 0] },
      { ms: 650, mov: "", f: 2.4, fs: 3, estrellas: false, ojos: "cerrados", boca: "triste", corre: 1, dP: [2, 0, 20], dG: 80, dN: [0, 0, 0], cada: [.06, () => tierra(patas(), 1, 10)] },   // el dino va a buscarla
      { ms: 850, f: 2.6, busca: 1, dG: 70, dC: [30, 0, 0], dN: [12, 0, 0], dB: 20, cab: [2, 24, 0], ojos: "abiertos", boca: "seria" },
      { ms: 900, busca: 0, corre: .8, fs: 2.6, dP: [15.5, 0, 6], dG: -66, dC: [0, 0, 0], dN: [0, 0, 0], dB: 14, al: () => { B.modo = "boca"; } },                                               // y se la devuelve
      { ms: 600, corre: 0, dB: 24, dN: [22, 0, 0], al: () => { B.modo = "rueda"; B.v.set(0, 0, 0); } },
      { ms: 2200, mov: "respira", dB: 0, dN: [4, 0, 6], dP: [13.5, 0, 5], ojoD: "cerrado", menea: 1, ...ACARICIA, cab: [8, 24, 4], ojos: "felices", boca: "sonrisa", cada: [.8, corazoncito] },                 // lo perdona
      { ms: 1300, mov: "suspira", f: 1.8, fs: 2, ...DORMIDO, ...DINO_DORMIDO, menea: 0, ojos: "cerrados", boca: "seria", al: () => soplo(6) },
    ], canales),
  };
  // dormido
  const LEE = { libro: 1, lee: 1, pL: [0, 8.4, 10.4], rL: [46, 0], cierra: [24], tor: [6, 0, 0], cab: [13, 0, 0], ojos: "abiertos", boca: "seria" }, zNico = () => punto("cabeza", 7, 13, 5), zDino = () => deDino("cabeza", 0, 7, 4);
  const AL_LADO = { dP: [13, -2.8, 6], dG: -28, dC: [8, 0, 0], dB: 0, dO: [0, 0], dI: -102, dD: -102 }, polvillo = () => nube(libro.huesos.lomo.localToWorld(new THREE.Vector3(0, 1, -2)), 16, { radio: 5, tam: [.3, .7], vida: [.5, 1], fuerza: 9, sube: 5, colores: ["#e9dfc8", "#cfc4ab"] });
  clips.dormido = clip([
    { ms: 1700, mov: "respira", ...LEYENDO, ...LEE, ...AL_LADO, dN: [-6, -26, 0], menea: .4, ojoD: "abierto" },                                    // le lee al dino
    { ms: 800, mov: "", pasa: true, cab: [15, 6, 0] },
    { ms: 1500, mov: "respira", pasa: false, cab: [13, 0, 0], dN: [2, -20, 0], menea: 0 },
    { ms: 700, f: 2, cab: [6, 36, 0], dN: [14, 0, 0], ojoD: "cerrado", lee: 0 },                                                                   // el dino se duerme primero
    { ms: 700, boca: "sonrisa", cada: [.5, () => zeta(zDino)] },
    { ms: 1600, mov: "", f: 1.5, cab: [-20, 4, 4], tor: [-6, 0, 0], ojos: "apretados", boca: "grito" },                                            // le contagia el bostezo
    { ms: 1100, mov: "respira", f: 1.8, ...LEE },
    { ms: 1500, f: .7, lee: 0, cab: [20, -4, 7], tor: [13, 0, 4], pL: [0, 7.6, 10.4], rL: [56, 0], ojos: "cerrados", cada: [1, () => zeta(zDino)] },   // cabecea…
    { ms: 420, mov: "salto:1.6", f: 5, cab: [-14, 0, 0], tor: [-8, 0, 0], pL: [0, 11, 11], rL: [30, 0], pI: [-98, -20], pD: [-98, 20], ojos: "sorpresa", boca: "o", al: () => { p.golpe = .15; } },   // …y se despierta de golpe
    { ms: 700, mov: "", f: 2.8, ...LEYENDO, ...LEE, lee: 0, cab: [2, 30, 0], ojos: "abiertos" },                                                   // mira al dino: sigue dormido
    { ms: 700, mov: "", pasa: true, cab: [14, 4, 0], boca: "seria" },
    { ms: 1200, mov: "respira", pasa: false, lee: 1, cab: [14, 0, 0], cada: [1, () => zeta(zDino)] },
    { ms: 1200, f: .8, lee: 0, cab: [18, 4, -7], tor: [13, 0, -4], pL: [0, 7.6, 10.4], rL: [56, 0], ojos: "cerrados" },
    { ms: 480, f: 3.4, ...LEE, cab: [9, 0, 0] },
    { ms: 1700, mov: "suspira", f: .7, lee: 0, cab: [8, 0, -10], tor: [24, 0, -4], pL: [0, 7.6, 11.4], rL: [62, 0], cierra: [14], ojos: "cerrados" },
    { ms: 420, mov: "", f: 3.6, cab: [-13, 4, -24], tor: [37, 0, -5], pL: [0, 7, 11.8], rL: [72, 0], cierra: [8], al: polvillo },                      // cae sobre las hojas
    { ms: 5600, mov: "respira:2.4", f: 1.4, fs: 1.4, ronca: 1, cada: [.95, () => zeta(random() < .65 ? zNico : zDino)] },
    { ms: 480, mov: "", f: 3, fs: 3, ronca: 0, cab: [2, 0, 3], tor: [10, 0, 0], ...{ pL: [0, 7.6, 11], rL: [58, 0], cierra: [18] }, ojos: "abiertos", boca: "o", ojoD: "abierto" },
    { ms: 1200, mov: "respira", f: 1.7, ...LEE, dN: [-6, -26, 0], menea: .4 },
  ], canales);
  p.podio = { 1: "festejo", 2: "enojo", 3: "enojo", 4: "derrota" };

  // la ronda son vueltas completas: el ángulo sale del tiempo, así termina justo donde empezó
  const deRonda = clips.festejo.pasos.filter(x => x.pose.ronda), T0 = deRonda[0].inicio, T1 = deRonda.at(-1).inicio + deRonda.at(-1).ms, VUELTAS = 4, A0 = atan2(CASA.dP[0], CASA.dP[2]);

  // ───────────── cada cuadro ─────────────
  let mimo = 0, trote = 0, patada = 0, manos = null, elClip = null;
  const EJE_Y = new THREE.Vector3(0, 1, 0), C = new THREE.Vector3();
  p.raiz.rotation.order = dino.raiz.rotation.order = "YXZ";
  p.aterriza = () => polvo(12);
  p.acariciar = () => { mimo = 2.4; for (let i = 0; i < 2; i++) corazoncito(); };   // botón de la espera

  const r = actuar(p, { clips, canales, particulas, dibujos: true, rumbos: { espera: .3, festejo: .25, enojo: .2, derrota: .15, dormido: -.12 }, espejan: ["enojo"], espejos: { enojo: clip(espejar(ENOJO), canales) },
    antes(r, dt, pose, t) {
      const a = p.anim, q = a.enPaso / a.paso.ms, l = pose.zurdo ? -1 : 1; if (elClip !== a.clip) { elClip = a.clip; manos = null; }
      mimo = max(0, mimo - dt); const m = mimo ? min(1, mimo * 2, (2.4 - mimo) * 4) : 0;
      // Nico: la vuelta con el dino en alto y la caída de espaldas, que gira alrededor de la cadera
      if (pose.vuelta) p.raiz.rotation.y += suave(q) * 2 * PI;
      p.raiz.rotation.x = r.vuelco[0] * RAD; p.raiz.position.add(C.set(0, 8, 0).applyEuler(p.raiz.rotation).negate().add(V.set(0, 8, 0)));
      p.raiz.updateMatrixWorld(true);

      // el dino: en el piso, corriendo alrededor, detrás de la pelota o en brazos
      const P = C.fromArray(r.dP).clone(), ronda = uno(r.ronda[0]), carga = suave(uno(r.carga[0])), busca = uno(r.busca[0]); let giro = r.dG[0] * RAD, vueltas = 0, alto = 0, lejosDelPiso = 0;
      if (pose.ronda || ronda > .01) {
        const u = uno((a.paso.inicio + a.enPaso - T0) / (T1 - T0)), w = A0 + VUELTAS * 2 * PI * suave(u ** 1.1), R0 = 15.5; V.set(sin(w) * R0, 0, cos(w) * R0 * .84);
        P.lerp(V, ronda); let d = atan2(cos(w), -sin(w) * .84) - w - PI / 2; d -= Math.round(d / (2 * PI)) * 2 * PI; giro += (w + PI / 2 + d - Math.round((w - A0) / (2 * PI)) * 2 * PI - giro) * ronda;   // la vuelta que falta se cuenta desde el arranque, para no girar de golpe
        if (cos(w) > -.2) H.cabeza.rotation.y += sin(w) * .5 * ronda;                                      // lo sigue con la mirada
      }
      if (busca > .01) P.lerp(V.set(B.p.x - sin(giro) * 9.5, 0, B.p.z - cos(giro) * 9.5), busca);
      if (carga > .01) { P.lerp(aca(punto("torso", ...r.cP)), carga); giro += (p.raiz.rotation.y + (r.cG[0] - r.dG[0]) * RAD) * carga; }
      if (pose.brinca) { const [h, n] = pose.brinca, f = n === .5 ? q / 2 : n === -.5 ? .5 + q / 2 : q * n % 1; alto = 4 * h * f * (1 - f); }
      if (pose.lanza) { const [h, n] = pose.lanza; alto = 4 * h * q * (1 - q); vueltas = -n * 2 * PI * suave(q); }
      const corre = r.corre[0]; trote += dt * 24 * (corre > .05 ? 1 : 0); alto += abs(sin(trote)) * .9 * corre;
      const enAire = uno(alto / 6), aplasta = 1 + r.infla[0] * .1, tiembla = pose.ruge; lejosDelPiso = max(enAire, carga);
      dino.raiz.rotation.set(vueltas, giro, 0); dino.raiz.scale.set(aplasta, aplasta * (1 + enAire * .06), aplasta);
      dino.raiz.position.copy(P).add(V.set(0, 7, 0)).sub(V.clone().applyEuler(dino.raiz.rotation)); dino.raiz.position.y += alto; dino.raiz.position.x += sin(t * 70) * .16 * tiembla; dino.raiz.position.z += sin(t * 57) * .12 * tiembla;
      const s = sin(t * 2.4 + 1), zancada = sin(trote) * 58 * corre, cuelga = sin(t * 9) * 16 * lejosDelPiso, cola = sin(t * 13) * 24 * (r.menea[0] + m * .7);
      let pi = 0, pd = 0;
      if (pose.pisa) { const f = a.enPaso / 380, lado = Math.floor(f) & 1, k = sin((f % 1) * PI); if (lado) pi = -k * 62; else pd = -k * 62; if (lado !== patada) { patada = lado; pisoton(!lado); } }
      dino.posar({ cuerpo: r.dC, cabeza: [r.dN[0] + s * 1.5 - m * 8, r.dN[1], r.dN[2] + m * 7 + sin(t * 8) * 3 * m], mandibula: [max(0, r.dB[0] + sin(t * 40) * tiembla * 3), 0, 0], cola: [r.dO[0] + s * 2, r.dO[1] + sin(t * 1.7) * 5 + cola, 0], bracitos: [s * 5 + sin(t * 26) * 22 * max(corre, lejosDelPiso * .8), 0, 0], pataI: [r.dI[0] + zancada + pi + cuelga, 0, 0], pataD: [r.dD[0] - zancada + pd - cuelga, 0, 0] });
      dino.raiz.updateMatrixWorld(true);

      // las manos sobre el dino; un filtro evita que salten cuando pasan de un lugar a otro
      const enTorso = v => H.torso.worldToLocal(v).toArray(), mimando = pose.toma === "cabeza" || pose.toma === "caricia" ? sin(t * 5.5) : 0;
      const donde = n => ({
        cabeza: () => deDino("cabeza", -l * 1, 7.4 - abs(mimando) * .3, 1.4 + mimando * 1.8), caricia: () => deDino("cabeza", -l * .6, 7.4, 1 + mimando * 1.8), lados: () => deDino("cuerpo", 0, -1, 0).add(V.set(n * 8.2, 0, 2.5).applyAxisAngle(EJE_Y, p.raiz.rotation.y + (p.raiz.parent?.rotation.y || 0))),
        cola: () => deDino("cola", n * 1, 1.4, -2.6), abrazo: () => n === l ? deDino("cuerpo", l * 3.6, 6, -.5) : deDino("cuerpo", -l * 1.6, 3.6, 5.6),
      }[pose.toma])();
      const L = llevarLibro(libro, r, pose, q, t), conLibro = uno(r.libro[0]);
      if (conLibro > .01) { r.mI = mezcla(r.mI, enTorso(L.I), conLibro); r.mD = mezcla(r.mD, enTorso(L.D), conLibro); H.cabeza.rotation.y += sin(t * 2.6) * .1 * r.lee[0]; }
      if (pose.aplaude) { const k = abs(sin(t * 11)) * 3.6; r.mI[0] = -1.4 - k; r.mD[0] = 1.4 + k; }
      const gI = uno(r.gI[0]), gD = max(uno(r.gD[0]), m); let mI = gI > .01 ? mezcla(r.mI, enTorso(donde(-1)), gI) : r.mI, mD = gD > .01 ? mezcla(r.mD, enTorso(donde(1)), gD) : r.mD;
      if (manos) { const k = 1 - exp(-dt * 26); mI = mezcla(manos[0], mI, k); mD = mezcla(manos[1], mD, k); }
      manos = [mI, mD]; r.mI = mI; r.mD = mD; H.cabeza.rotation.y += .3 * m; H.cabeza.rotation.x += .08 * m;
    },
    cuadro(r, dt, pose, t) {
      dino.cara({ ojo: mimo > .2 ? "cerrado" : pose.ojoD === "abierto" && t % 4.3 < .13 ? "cerrado" : pose.ojoD });
      if (mimo > .2) p.cara({ ojos: "felices", boca: "sonrisa" });
      pelota.raiz.visible = pose.pelota; if (pose.pelota) moverPelota(dt);
      return { rayos: pose.choca ? { pos: punto("manoD", 0, -5, 1), radio: 4.4, desde: 0, hasta: 300, n: 7 } : null, estrellas: pose.estrellas ? punto("cabeza", 0, 21, 0) : null };
    } });
  return r;
}
