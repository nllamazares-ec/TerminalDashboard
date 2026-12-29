// Lo que hace Andy: la espera, las tres animaciones del podio y dormido. Cada una es una sola actividad y cierra donde empezó.
//   festejo (1.º): solo de guitarra, tres saltos, cae de rodillas entre chispas y hace los cuernitos
//   mate (2.º y 3.º): mira al ganador, ceba, se quema, vuelve a cebar, se le pasa y termina convidándole
//   piano (4.º): empieza y termina abrazado a las rodillas; toca cada vez más rápido hasta que se le cae la tapa
//   dormido: sentado en el piso toma mate, cabecea, se despierta de golpe y al final se duerme abrazado al mate
import * as THREE from "three";
import { clip, mezcla } from "./animador.js";
import { actuar, taller, entre, alguno, CUERPO } from "./actor.js";
import { ZETA } from "./efectos.js";

const { sin, cos, abs, max, min, exp, floor, random, PI } = Math, RAD = PI / 180, uno = x => max(0, min(1, x));
const CUERDAS = ["#ff5a5a", "#ff9f2e", "#ffe03a", "#63e06a", "#4cc3ff", "#b77bff"];       // un color por cuerda
const AGUA = "#6fc4ea", VAPOR = ["#eef2f4", "#d9e0e4"];

// ───────────────────────── poses que se repiten ─────────────────────────
const DE_PIE = { cad: [0, 0, 0], sienta: 0, pI: [0, 0], pD: [0, 0], kI: 0, kD: 0 };
const RELAX = { tor: [0, 0, 0], cab: [0, 0, 0] }, ABRE = { pI: [0, -13], pD: [0, 13] };
const TOCA = { gI: 1, gD: 1, rG: [0, 0, 26] }, LIBRE_I = { gI: 0, cuernos: false };
const ARRODILLADO = { cad: [0, -2.6, 0], pI: [-4, -12], pD: [-4, 12], kI: 94, kD: 94 };
// el piano, de costado, con el teclado hacia la derecha; el banco queda adelante de las teclas
const PIANO = { x: -15, z: -4, giro: 1.42 }, BANCO = 11.6, alPiano = z => [PIANO.x + sin(PIANO.giro) * z, PIANO.z + cos(PIANO.giro) * z];
const [bx, bz] = alPiano(BANCO), DE_FRENTE_AL_PIANO = PIANO.giro / RAD - 180;
const ABRAZADO = { lug: [8, 0, 3], gira: 20, cad: [0, -5, 0], sienta: 1, tor: [12, 0, 0], cab: [10, 0, 0], pI: [-122, -4], pD: [-122, 4], kI: 118, kD: 118, mI: [-3, 2.2, 7.4], mD: [3, 2.2, 7.4], gI: 0, gD: 0 };
const EN_EL_PISO = { cad: [0, -4.7, -1], sienta: 1, pI: [-88, -15], pD: [-88, 15], kI: 5, kD: 5 }, TERMO_EN_EL_PISO = [-14, 5.1, 3];
const SENTADO_AL_PIANO = { lug: [bx, 0, bz], gira: DE_FRENTE_AL_PIANO, cad: [0, 1.3, 0], pI: [-74, -7], pD: [-74, 7], kI: 74, kD: 74 };

export function vivirAndy(p, piano, particulas) {
  const { punto, pies, nube, trozos, polvo, soplo, chorro } = taller(p, particulas), V = new THREE.Vector3(), H = p.huesos, fx = () => p.efectos;

  // ───────────── música y efectos ─────────────
  let cuerda = 0;
  const deLaGuitarra = (n, fuerza = 1) => { for (let i = 0; i < n; i++) { const l = cuerda % 3 ? 1 : -1; fx().dibujos.nota(punto("guitarra", l > 0 ? entre(9, 14) : entre(-11, -8), 0, 2), V.set(l * entre(14, 34), entre(14, 34), entre(-3, 6)).multiplyScalar(fuerza), CUERDAS[cuerda++ % 6], { u: entre(.55, .8), dura: entre(1.3, 2) }); } };
  const delPiano = (n, fuerza = 1) => { for (let i = 0; i < n; i++) fx().dibujos.nota(punto("mueble", entre(-8, 8), 25, entre(-3, 1), piano), V.set(entre(-22, 6), entre(8, 26), entre(-4, 8)).multiplyScalar(fuerza), CUERDAS[cuerda++ % 6], { u: entre(.55, .8), dura: entre(1.4, 2.1) }); };
  const chispear = (pos, n, fuerza = 26, colores = ["#ffe9a8", "#ffd21a", "#ffffff"]) => nube(pos, n, { tipo: "chispa", radio: .6, tam: [.25, .55], vida: [.3, .8], fuerza, sube: 4, colores });
  const acorde = (k = 1) => {                                  // el golpe a las seis cuerdas juntas
    const c = pies(); p.golpe = max(p.golpe, .55 * k);
    fx().dibujos.onda(c.clone().setY(c.y + .5), { radio: 20 + 8 * k, color: "#ffe08a" }); fx().dibujos.onda(punto("guitarra", -2, 0, 1), { radio: 13 + 9 * k, color: alguno(CUERDAS), parada: true, lado: 1.4, dura: .5 });
    deLaGuitarra(6 + floor(4 * k), 1.2); chispear(punto("guitarra", -3, 0, 2.5), 24 * k, 34);
  };
  // columnas de chispas a los costados, como en un recital
  const columnas = () => { const c = pies(); for (const l of [-1, 1]) for (let i = 0; i < 3; i++) particulas.soltar("chispa", V.set(c.x + l * 15 + entre(-.6, .6), c.y + .5, c.z + entre(-3, -1)).clone(), new THREE.Vector3(entre(-7, 7), entre(70, 112), entre(-5, 5)), entre(.35, .7), alguno(["#ffe9a8", "#ffd21a", "#ff9f2e", "#ffffff"]), entre(.6, 1.1)); };
  const vapor = () => particulas.soltar("humo", punto("mate", entre(-.8, .8), 2.6, entre(-.8, .8)), V.set(entre(-1, 1), entre(5, 9), 0), entre(.3, .6), alguno(VAPOR), entre(.6, 1.1));
  const cebar = () => {
    if (p.anim.enPaso < 260) return;                           // primero termina de inclinarse
    chorro(punto("termo", 0, 6.6, 0), punto("mate", .3, 1.9, 0), AGUA, .22, .62); if (random() < .3) vapor();
    if (random() < .12) particulas.soltar("gota", punto("mate", 0, 2.6, 0), V.set(entre(-8, 8), entre(12, 20), entre(-5, 5)), entre(.18, .3), AGUA, .7);
  };
  const lagrimas = () => { for (const l of [-1, 1]) particulas.soltar("gota", punto("cabeza", l * 5, 6, 7), V.set(l * entre(8, 16), entre(14, 26), entre(2, 8)), entre(.3, .5), "#8fd0f0", 1); };
  const dolor = () => { for (const l of ["manoI", "manoD"]) particulas.soltar("humo", punto(l, 0, -4.5, 0), V.set(entre(-2, 2), entre(6, 11), 0), entre(.3, .55), alguno(["#ffb0a0", "#f2d8d0"]), entre(.4, .7)); };
  const tecla = (extra = {}) => { const negra = random() < .3; fx().sueltas.soltar({ p: punto("mueble", entre(-8, 8), 11.5, 4, piano), v: V.set(entre(-32, 5), entre(52, 84), entre(-4, 30)), tam: negra ? [.7, 1, 3.6] : [1.05, 1.05, 6], color: negra ? "#1b1412" : "#fbf3e2", ...extra }); };
  const revienta = () => { for (let i = 0; i < 16; i++) tecla(); delPiano(12, 1.5); nube(punto("mueble", 0, 12, 5, piano), 34, { radio: 7, tam: [.6, 1.5], fuerza: 20, colores: ["#b9a08c", "#d6c4b2", "#8f7a69"] }); trozos(punto("mueble", 0, 12, 5, piano), 18, ["#6a3322", "#8f4c30"], 34, [.3, .7]); };
  const COCO = () => punto("cabeza", 0, 17.4, 0);              // adonde cae la última tecla

  // ───────────── animaciones ─────────────
  const canales = {
    reposo: { ...CUERPO, rG: [0, 0, 26], pM: [6.6, 1.6, 7.4], rM: [0, 0], pT: [-3.6, 1.6, 6.6], rT: [0, 0], tapa: [0], banco: [0] },
    // gI, gD: 1 = la mano va a su objeto (la guitarra, las teclas, el termo, el mate) · ras: cuánto se mueve la púa · agua: cuánta hay en el mate · ofrece: 1 = estira el mate hacia el ganador · abraza: 1 = la otra mano también va al mate · apoya: 1 = el termo queda en el piso
    suaves: { gI: [1], gD: [1], ras: [1], sube: [0], cabecea: [0], agua: [.1], ofrece: [0], temblor: [0], abraza: [0], apoya: [0] },
    cara: { objeto: "guitarra", ritmo: 0, notas: 1, marca: 0, molino: 0, toca: 0, sacude: 0, pua: true, cuernos: false, rojas: false, brilla: null },
  };
  const LLEVA_MATE = { pM: [6.6, 1.6, 7.4], rM: [0, 0], pT: [-3.6, 1.6, 6.6], rT: [0, 0] };
  const ACERCA = { pM: [3.2, -1.8, 9.6], pT: [-3, 5.4, 9.6], rT: [0, -25] }, VUELCA = { ...ACERCA, pT: [-3.2, 6.8, 9.6], rT: [0, -118] };
  const A_LA_BOCA = { pM: [1.6, 6.4, 8.3], pT: [-5.4, .6, 6.2], rT: [0, 0] };

  const clips = {
    espera: clip([
      { ms: 3600, mov: "respira", objeto: "guitarra", boca: "sonrisa", ...TOCA },
      { ms: 2100, mov: "mece:1.2", ritmo: 1.9, cab: [5, 10, 0], ojos: "abiertos" },
      { ms: 1300, mov: "respira", ritmo: 0, cab: [0, 0, 0] },
    ], canales),

    festejo: clip([
      { ms: 900, mov: "respira", objeto: "guitarra", boca: "sonrisa", ...TOCA },
      { ms: 900, ...LIBRE_I, mI: [-12.5, 17, 4], cab: [-13, -16, 0], tor: [-3, -6, 0], brilla: "pua", cada: [.09, () => chispear(punto("pua"), 2, 16)] },   // la púa brilla
      { ms: 1600, mov: "mece:1.5", brilla: null, marca: 2.6, mI: [-9.2, 9, 5], cab: [6, 6, 0], tor: [0, 0, 0], boca: "seria" },                                                     // marca el tiempo con el pie
      { ms: 260, mov: "agacha", f: 4, marca: 0, mI: [-9, 16.5, 1], cab: [-8, 0, 0], tor: [-7, -8, 0], boca: "dientes", ...ABRE },
      { ms: 850, molino: 2, f: 4 },                                                                       // el molinete
      { ms: 1150, mov: "tiembla:.7", molino: 0, f: 4, fs: 7, gI: 1, tor: [12, 6, 0], cab: [8, 0, 0], ojos: "apretados", boca: "grito", pI: [-10, -20], pD: [6, 20], al: () => acorde(1) },
      { ms: 2800, f: 3.4, fs: 3, ritmo: 4.4, cabecea: 1, tor: [10, 0, 0], cab: [6, 0, 0], boca: "dientes", ojos: "apretados", pI: [-6, -17], pD: [-6, 17], kI: 10, kD: 10 },              // el riff, revoleando los rulos
      { ms: 3100, f: 2.2, fs: 2, ritmo: 7, cabecea: .12, sube: 1, notas: 1, rG: [0, 0, 50], tor: [-19, 0, 5], cab: [-13, 14, 8], ojos: "cerrados", boca: "abierta", pI: [-18, -14], pD: [-6, 16], kI: 24, kD: 22, cad: [0, -.6, 1.5],
        cada: [.05, () => chispear(punto("guitarra", 7 + sin(p.anim.t * 3) * 3, 0, 1.6), 1, 14)] },        // el solo, echado para atrás
      ...[8, 12, 17].flatMap((h, i) => [
        { ms: 250, mov: "agacha:1.2", f: 4.5, ritmo: 0, sube: 0, cabecea: 0, ...DE_PIE, pI: [-26, -10], pD: [-26, 10], kI: 42, kD: 42, cad: [0, -1.4, 0], tor: [12, 0, 0], cab: [-4, 0, 0], rG: [0, 0, 26], ojos: "abiertos", boca: "dientes" },
        { ms: 480 + i * 80, mov: `salto:${h}`, f: 4, cad: [0, 0, 0], ritmo: 5, tor: [-6, 0, 0], cab: [-10, i === 1 ? -14 : 12, 0], rG: [0, 0, 40], ojos: "felices", boca: "abierta", al: () => acorde(.35 + i * .2),
          ...(i === 2 ? { pI: [-14, -58], pD: [-14, 58], kI: 0, kD: 0 } : i ? { pI: [26, -10], pD: [-46, 12], kI: 60, kD: 40 } : { pI: [-46, -12], pD: [26, 10], kI: 40, kD: 60 }) },
      ]),
      { ms: 520, mov: "cae:1.2", f: 4.5, ritmo: 0, ...ARRODILLADO, ...LIBRE_I, mI: [-9, 17, 0], tor: [-14, 0, 0], cab: [-10, 0, 0], ojos: "apretados", boca: "dientes", al: () => { p.golpe = .7; polvo(22); } },  // cae de rodillas
      { ms: 460, molino: 1, f: 4 },
      { ms: 2300, mov: "tiembla:.8", molino: 0, f: 3.4, fs: 7, gI: 1, tor: [-24, 0, 0], cab: [-14, 0, 0], rG: [0, 0, 44], boca: "grito", lejos: .14, al: () => acorde(1.5), cada: [.022, columnas] },  // y el último acorde
      { ms: 500, mov: "", f: 3, fs: 3, lejos: 0, ...DE_PIE, ...ABRE, tor: [6, 0, 0], cab: [4, 0, 0], rG: [0, 0, 26], ojos: "abiertos", boca: "abierta" },
      { ms: 1500, mov: "mece:2.4", ...LIBRE_I, pua: false, cuernos: true, mI: [-13.6, 17.8, 5], tor: [-3, 0, 0], cab: [-6, -8, 6], ojos: "felices", brilla: "cuernos", al: () => deLaGuitarra(4) },  // los cuernitos
      { ms: 1300, cuernos: false, brilla: null, sacude: 1, mI: [-13.2, 14.5, 4.5], cab: [0, 6, -4], boca: "sonrisa", ...DE_PIE },                                                                                    // saluda
      { ms: 800, mov: "respira", sacude: 0, pua: true, ...TOCA, ...RELAX, ojos: "abiertos" },
    ], canales),

    mate: clip([
      { ms: 900, mov: "respira", objeto: "mate", boca: "seria", gI: 1, gD: 1, agua: .1, ...LLEVA_MATE },
      { ms: 1100, gana: 1, cab: [2, 0, 0], ojos: "enojados", f: 2.2 },                                       // mira de reojo al ganador
      { ms: 1000, mov: "tiembla:.6", boca: "dientes", tor: [5, 0, 0], cab: [8, 0, 0], cada: [.16, () => soplo(3, ["#d6d9dc", "#b9bdc2"], .8)] },            // bufa
      { ms: 550, mov: "", gana: 0, boca: "triste", ...ACERCA, tor: [0, 0, 0], cab: [15, 5, 0] },
      { ms: 1900, ...VUELCA, agua: 1, fs: .32, cab: [17, 6, 0], cada: [.016, cebar] },                       // ceba
      { ms: 450, ...ACERCA, fs: 2.6, ojos: "abiertos", boca: "seria", cada: [.08, vapor] },
      { ms: 900, ...A_LA_BOCA, cab: [5, 4, 0], agua: .85, cada: [.1, vapor] },                               // primer sorbo
      { ms: 420, mov: "salto:4", f: 4.5, pM: [8, 3, 9], cab: [-16, -8, 0], tor: [-9, 0, 0], pI: [-20, -10], pD: [14, 10], ojos: "sorpresa", boca: "grito", al: () => { p.golpe = .3; soplo(16, ["#fff2e0", "#ffc9a0", "#e8e4dc"], 1.2); } },  // ¡quema!
      { ms: 1100, mov: "tiembla:1.6", f: 3, ...DE_PIE, ojos: "apretados", boca: "grito", tor: [-4, 0, 0], cab: [-6, 0, 0], cada: [.05, () => { soplo(1, ["#fff2e0", "#e8e4dc", "#d5d0c8"], .7); if (random() < .3) lagrimas(); }] },
      { ms: 1500, mov: "", pM: [2.2, 3.4, 10.6], pT: [-5.4, .6, 6.2], cab: [15, 4, 0], tor: [4, 0, 0], ojos: "abiertos", boca: "o", cada: [.05, () => { if (p.anim.enPaso % 700 < 450) soplo(2, VAPOR, .8); }] },   // lo sopla
      { ms: 500, ...ACERCA, cab: [13, 5, 0], tor: [0, 0, 0], boca: "seria" },
      { ms: 1300, ...VUELCA, agua: 1.05, fs: .5, cab: [16, 6, 0], cada: [.016, cebar] },                     // vuelve a cebar
      { ms: 450, ...ACERCA, fs: 2.6 },
      { ms: 2700, mov: "respira", ...A_LA_BOCA, cab: [-2, 2, 0], agua: 0, fs: .22, ojos: "cerrados" },        // sorbo largo
      { ms: 1300, mov: "suspira", f: 2.2, fs: 2.6, pM: [5, 3, 8.8], cab: [-6, 0, 4], tor: [-3, 0, 0], ojos: "felices", boca: "sonrisa", al: () => soplo(9, VAPOR, .6) },                                   // se le pasó
      { ms: 550, ...ACERCA, cab: [13, 5, 0], tor: [0, 0, 0], ojos: "abiertos" },
      { ms: 900, ...VUELCA, agua: .9, fs: .8, cada: [.016, cebar] },
      { ms: 1700, mov: "mece:1.3", fs: 2.6, gana: 1, ofrece: 1, pM: [4.4, 5.4, 11], pT: [-4.6, 1, 6.2], rT: [0, 0], cab: [-3, 6, 3], boca: "sonrisa", cada: [.12, vapor] },  // y le convida
      { ms: 700, mov: "", gana: .5, ofrece: 0, cab: [6, 0, 0], boca: "seria" },
      { ms: 900, mov: "respira", gana: 0, ...LLEVA_MATE, ...RELAX, agua: .1, fs: 1 },
    ], canales),

    piano: clip([
      { ms: 1400, mov: "respira:1.5", objeto: "piano", ...ABRAZADO, boca: "triste", pua: false },
      { ms: 1000, mov: "suspira", ojos: "cerrados", cab: [14, 0, 0], al: () => soplo(7) },
      { ms: 750, mov: "", ojos: "abiertos", boca: "seria", cab: [0, -58, 0], tor: [6, -14, 0] },              // mira el piano
      { ms: 550, f: 3, ...DE_PIE, ...RELAX, mI: [-7.3, .3, .8], mD: [7.3, .3, .8], gira: -40, al: () => polvo(5) },
      { ms: 850, mov: "camina", f: 1.1, lug: [bx + 6.4, 0, bz + 1.8], gira: DE_FRENTE_AL_PIANO, cab: [4, 0, 0] },
      { ms: 420, mov: "salto:4.5", f: 3, ...SENTADO_AL_PIANO, tor: [4, 0, 0] },                              // se sienta de un saltito
      { ms: 1000, mov: "tiembla:.4", f: 3.4, mI: [-1.7, 5.6, 8.4], mD: [1.7, 5.6, 8.4], cab: [10, 16, 0], ojos: "cerrados", boca: "sonrisa" },               // se hace sonar los dedos
      { ms: 2700, mov: "mece:1.3", f: 2.7, fs: 3, gI: 1, gD: 1, toca: 5, tor: [3, 8, 0], cab: [4, 54, 0], ojos: "abiertos" },                                   // toca tranquilo
      { ms: 2300, mov: "mece:2.4", toca: 9, notas: 1, cabecea: .35, tor: [5, 8, 0], cab: [-3, 58, 0], ojos: "felices", boca: "abierta" },                       // se entusiasma
      { ms: 1900, mov: "tiembla:1", toca: 15, cabecea: .5, temblor: 1, tor: [2, 8, 0], cab: [2, 52, 0], ojos: "apretados", boca: "dientes", lejos: .1, cada: [.1, () => nube(punto("mueble", entre(-9, 9), 23, 0, piano), 2, { radio: 2, tam: [.4, .8], fuerza: 6, colores: ["#d6c4b2", "#b9a08c"] })] },  // y el piano tiembla
      { ms: 420, mov: "", f: 6, fs: 6, toca: 0, cabecea: 0, temblor: 0, lejos: 0, tapa: 68, tor: [4, 0, 0], cab: [-10, 40, 0], ojos: "sorpresa", boca: "grito",
        al: () => { p.golpe = .9; delPiano(6, 1.6); nube(punto("mueble", 0, 12, 7, piano), 16, { radio: 6, tam: [.4, .9], fuerza: 18, colores: ["#d6c4b2", "#f3ead9"] }); } },           // ¡la tapa!
      { ms: 850, mov: "tiembla:2.4", f: 3, tor: [-6, 0, 0], cab: [-16, 44, 0], ojos: "apretados", cada: [.13, lagrimas] },
      { ms: 460, mov: "salto:9", f: 4, fs: 7, gI: 0, gD: 0, rojas: true, tapa: 0, ...DE_PIE, lug: [bx, 6.9, bz], gira: -8, tor: [-6, 0, 0], cab: [-10, 0, 0], mI: [-9.5, 13.5, 5], mD: [9.5, 13.5, 5], pI: [-34, -14], pD: [20, 14], kI: 40, kD: 50, ojos: "sorpresa", boca: "grito", brilla: "manos" },  // salta parado al banco
      { ms: 400, mov: "salto:6", sacude: 2, pI: [20, -14], pD: [-34, 14], kI: 50, kD: 40, cada: [.05, dolor] },
      { ms: 400, mov: "salto:4", pI: [-24, -12], pD: [12, 12], kI: 30, kD: 40, cada: [.05, dolor] },
      { ms: 1500, mov: "mece:2.6", f: 3, ...DE_PIE, sacude: 0, brilla: null, mI: [-2.6, 9.6, 9.6], mD: [2.6, 9.6, 9.6], tor: [4, 0, 0], cab: [12, 0, 0], ojos: "cerrados", boca: "o", cada: [.05, () => { if (p.anim.enPaso % 700 < 480) soplo(2); }] },  // se las sopla
      { ms: 620, mov: "", f: 3.2, sacude: 3, banco: 24, tor: [-12, 0, -16], cab: [-6, 0, -10], mI: [-13, 9, 2], mD: [13, 12, 2], pI: [-30, -10], pD: [4, 14], ojos: "sorpresa", boca: "grito" },      // el banco se inclina
      { ms: 480, mov: "salto:6", f: 2.4, sacude: 0, ...ABRAZADO, gira: 14, tor: [-10, 0, 0], cab: [-6, 0, 0], pI: [-104, -16], pD: [-96, 16], kI: 34, kD: 20, mI: [-11, 10, 2], mD: [11, 10, 2] },
      { ms: 700, mov: "cae:1.4", f: 4, banco: 0, pI: [-88, -14], pD: [-88, 14], kI: 6, kD: 6, mI: [-8.6, -1, -1.2], mD: [8.6, -1, -1.2], cab: [10, 0, 0], tor: [6, 0, 0], ojos: "apretados", boca: "dientes",
        al: () => { p.golpe = 1; polvo(26); revienta(); tecla({ p: punto("mueble", 4, 12, 4, piano), meta: COCO, T: 1.85, vida: 4, w: [9, 2, 5], color: "#fbf3e2", tam: [1.15, 1.15, 6.4] }); } },   // cae sentado y saltan las teclas
      { ms: 1150, f: 3, tor: [-3, 0, 0], cab: [-24, 6, 0], ojos: "sorpresa", boca: "o" },                    // las mira volar
      { ms: 380, f: 7, tor: [9, 0, 0], cab: [24, -4, 8], ojos: "apretados", boca: "dientes", al: () => { p.golpe = .5; chispear(COCO(), 14, 20); } },          // y la última le pega en la cabeza
      { ms: 1500, mov: "mece:3", f: 2.4, tor: [3, 0, 0], cab: [6, 0, 6], ojos: "mareado", boca: "seria", estrellas: true },
      { ms: 900, mov: "", mD: [8, 17.5, 8.6], cab: [14, -8, -6], estrellas: false, rojas: false, ojos: "cerrados", boca: "triste" },                           // se frota
      { ms: 1000, mov: "suspira", f: 2.2, ...ABRAZADO, ojos: "abiertos", al: () => soplo(9) },
    ], { ...canales, cara: { ...canales.cara, estrellas: false } }),
  };
  // dormido: el mate en la falda, con las dos manos
  const EN_LA_FALDA = { pM: [1.6, 1.4, 8.8], rM: [0, 0], abraza: 1, gI: 0, gD: 1, mI: [-4, 2, 7.6] }, SORBE = { ...EN_LA_FALDA, pM: [1.6, 6.2, 8.4] };
  const zeta = () => fx().dibujos.nota(punto("cabeza", 9, 9, 13), V.set(entre(7, 10), 6, 0), "#cfe0f5", { forma: ZETA, u: entre(.5, .75), dura: 2.1, flota: 6 });
  const salpica = () => { p.golpe = .15; for (let i = 0; i < 9; i++) particulas.soltar("gota", punto("mate", 0, 2.6, 0), V.set(entre(-12, 12), entre(14, 28), entre(-2, 10)), entre(.2, .38), AGUA, .9); };
  clips.dormido = clip([
    { ms: 700, mov: "respira", objeto: "mate", boca: "seria", ...EN_EL_PISO, ...EN_LA_FALDA, tor: [4, 0, 0], cab: [6, 0, 0], agua: .1, apoya: 1 },
    { ms: 600, mov: "", f: 2.2, fs: 2, abraza: 0, gI: 1, apoya: 0, pM: [3, 1, 9.4], pT: [-3, 7.6, 9.4], rT: [0, -25], cab: [13, 5, 0] },     // agarra el termo
    { ms: 1100, pT: [-3.2, 9.2, 9.4], rT: [0, -118], agua: 1, fs: .6, cab: [15, 6, 0], cada: [.016, cebar] },                                   // ceba
    { ms: 800, f: 1.8, fs: 2, apoya: 1, rT: [0, 0], pT: [-5.4, 2, 7], cab: [10, -14, 0], cada: [.1, vapor] },                                   // lo deja en el piso
    { ms: 600, f: 2.4, ...EN_LA_FALDA, cab: [6, 0, 0], cada: [.1, vapor] },
    { ms: 1900, mov: "respira", f: 1.7, ...SORBE, cab: [0, 2, 0], agua: .45, fs: .5, ojos: "cerrados" },                                        // un sorbo largo
    { ms: 900, mov: "suspira", fs: 2, ...EN_LA_FALDA, cab: [-4, 0, 3], tor: [-1, 0, 0], ojos: "felices", boca: "sonrisa", al: () => soplo(7, VAPOR, .6) },
    { ms: 1500, mov: "", f: 1.5, cab: [-20, 5, 4], tor: [-8, 0, 0], ojos: "apretados", boca: "grito", al: () => {} },                           // bosteza
    { ms: 800, mov: "respira", f: 1.8, cab: [4, 0, 0], tor: [4, 0, 0], ojos: "abiertos", boca: "seria" },
    { ms: 1500, f: .7, cab: [22, -4, 7], tor: [12, 0, 4], ojos: "cerrados", rM: [10, 0] },                                                      // cabecea…
    { ms: 420, mov: "salto:1.6", f: 5, cab: [-14, 6, 0], tor: [-8, 0, 0], pM: [1.6, 3.6, 9.4], rM: [-6, 0], pI: [-98, -18], pD: [-98, 18], ojos: "sorpresa", boca: "o", al: salpica },   // …y se despierta de golpe
    { ms: 550, mov: "", f: 2.6, ...EN_EL_PISO, ...EN_LA_FALDA, cab: [2, -26, 0], tor: [2, 0, 0], ojos: "abiertos" },                            // mira si lo vieron
    { ms: 650, cab: [2, 24, 0] },
    { ms: 1200, f: 2.2, ...SORBE, cab: [0, 2, 0], agua: .25, fs: .8, boca: "seria" },                                                          // otro sorbo, para no dormirse
    { ms: 700, mov: "respira", ...EN_LA_FALDA, cab: [6, 0, 0], tor: [4, 0, 0], fs: 2 },
    { ms: 1200, f: .8, cab: [18, 6, -6], tor: [12, 0, -4], ojos: "cerrados" },
    { ms: 500, f: 3.4, cab: [8, 4, 0], tor: [5, 0, 0], ojos: "abiertos" },
    { ms: 2000, mov: "suspira", f: .6, pM: [2.6, 3.2, 8.2], cab: [2, 4, -20], tor: [20, 0, -9], rM: [-14, 6], ojos: "cerrados", boca: "seria" },   // se le cierran los ojos y se duerme
    { ms: 5600, mov: "respira:2.4", f: 1.2, cab: [2, 4, -25], tor: [24, 0, -11], cada: [1.1, zeta] },
    { ms: 450, mov: "", f: 3.4, cab: [4, 4, -6], tor: [8, 0, -3], ojos: "abiertos" },
    { ms: 1100, mov: "respira", f: 1.6, fs: 1, ...EN_LA_FALDA, tor: [4, 0, 0], cab: [6, 0, 0], agua: .1 },
  ], canales);
  p.podio = { 1: "festejo", 2: "mate", 3: "mate", 4: "piano" };

  // ───────────── cada cuadro ─────────────
  let fase = 0, golpes = 0, compas = 0, turno = 0, tocado = 0;
  const dedos = [{ n: 10, x: 10, baja: 0 }, { n: 4, x: 4, baja: 0 }], hunde = [0, 0, 0, 0, 0], Q = new THREE.Quaternion(), ARRIBA_2 = new THREE.Quaternion(), ARRIBA = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), PI);
  const enTorso = (hueso, x, y, z) => { H[hueso].updateMatrix(); return V.set(x, y, z).applyMatrix4(H[hueso].matrix).toArray(); };
  p.aterriza = () => polvo(12);
  p.tocar = () => { tocado = 1.6; acorde(.7); };                // botón de la espera

  const r = actuar(p, { clips, canales, particulas, dibujos: true, rumbos: { piano: 0, dormido: .3 }, espejan: ["mate"],
    antes(r, dt, pose, t) {
      const gI = uno(r.gI[0]), gD = uno(r.gD[0]);
      H.guitarra.visible = H.correa.visible = pose.objeto === "guitarra"; H.mate.visible = H.termo.visible = pose.objeto === "mate"; piano.raiz.visible = pose.objeto === "piano";
      H.pua.visible = pose.pua && pose.objeto === "guitarra"; H.cuernos.visible = pose.cuernos; H.rojaI.visible = H.rojaD.visible = pose.rojas;
      tocado = max(0, tocado - dt);
      const ritmo = tocado ? 5 : pose.ritmo, revolea = max(r.cabecea[0], min(.8, tocado * 2)) * sin(t * 14);
      H.cabeza.rotation.x += revolea * .36; H.torso.rotation.x += revolea * .1;                       // cabecea
      if (pose.marca) { const q = max(0, sin(t * 2 * PI * pose.marca)); H.piernaD.rotation.x -= q * .34; H.rodillaD.rotation.x += q * .3; H.cabeza.rotation.x += q * .14; }
      if (pose.molino) { const a = p.anim.enPaso / p.anim.paso.ms * pose.molino * 2 * PI; r.mI = [-9, 8 + 8.4 * cos(a), 1 + 8.4 * sin(a)]; }
      if (pose.sacude) { const a = t * (pose.sacude === 1 ? 15 : 24), k = pose.sacude === 1 ? 2.4 : 1.7; r.mI[0] += sin(a) * k; r.mI[1] += cos(a * .9) * .5; if (pose.sacude > 1) { r.mD[0] += sin(a + 1.3) * k; r.mD[1] += cos(a) * .8; } }

      if (pose.objeto === "guitarra") {
        const G = H.guitarra, tiembla = ritmo ? sin(t * 60) * .012 : 0; G.rotation.set(r.rG[0] * RAD, r.rG[1] * RAD, r.rG[2] * RAD + tiembla);
        fase += dt * ritmo * 2 * PI;
        const n = floor(fase / (2 * PI)); if (n !== golpes) { golpes = n; if (gI > .5) deLaGuitarra(pose.notas, r.sube[0] > .5 ? 1.2 : .9); }
        r.mI = mezcla(r.mI, enTorso("guitarra", -4.2, ritmo ? cos(fase) * 1.9 : 0, 2.5), gI);
        r.mD = mezcla(r.mD, enTorso("guitarra", 8.4 + uno(r.sube[0]) * (sin(t * 3) * 3 + sin(t * 31) * .25) + (ritmo && r.sube[0] < .5 ? Math.round(sin(t * 2.2)) * 1.3 : 0), -.2, .8), gD);
      } else if (pose.objeto === "mate") {
        if (p.lado < 0) r.pM[0] -= 6.5 * r.ofrece[0];      // en el 3.º, el ganador le queda del otro lado
        H.mate.position.set(...r.pM); H.mate.rotation.set(r.rM[0] * RAD, 0, r.rM[1] * RAD); H.termo.position.set(...r.pT); H.termo.rotation.set(r.rT[0] * RAD, 0, r.rT[1] * RAD);
        H.espuma.position.y = .5 + max(0, min(1.05, r.agua[0])) * 1.8;
        const apoya = uno(r.apoya[0]), abraza = uno(r.abraza[0]);
        if (apoya > .01) {                                     // en el piso no se mueve con el torso
          p.raiz.updateMatrixWorld(true); H.termo.position.lerp(H.torso.worldToLocal(p.raiz.localToWorld(V.set(...TERMO_EN_EL_PISO))), apoya);
          H.termo.quaternion.slerp(H.torso.getWorldQuaternion(Q).invert().multiply(p.raiz.getWorldQuaternion(ARRIBA_2)), apoya);
        }
        r.mI = mezcla(r.mI, enTorso("mate", -2.7, -1.2, -.6), abraza); r.mI = mezcla(r.mI, enTorso("termo", -2.3, -.6, -1), gI); r.mD = mezcla(r.mD, enTorso("mate", 2.5, -1.2, -1), gD);
      } else {
        const T = r.temblor[0], P = piano.huesos;
        piano.raiz.position.set(PIANO.x + sin(t * 71) * .22 * T, abs(sin(t * 23)) * .5 * T, PIANO.z + sin(t * 63) * .16 * T); piano.raiz.rotation.set(0, PIANO.giro, sin(t * 19) * .012 * T);
        P.tapa.rotation.x = (max(0, r.tapa[0]) + abs(sin(t * 21)) * 9 * T) * RAD;
        const b = max(-6, r.banco[0]) * RAD, pata = b < 0 ? -2.9 : 2.9; P.banco.rotation.x = b; P.banco.position.set(0, pata * sin(b), BANCO + pata * (1 - cos(b)));   // se inclina sobre las patas de un lado
        if (pose.toca) for (compas -= dt; compas < 0; compas += 1 / pose.toca) {
          turno ^= 1; const d = dedos[turno]; d.n = turno ? floor(entre(1, 7)) : floor(entre(8, 14)); d.baja = 1; hunde[d.n % 5] = 1;
          if (pose.toca < 12 || random() < .75) delPiano(pose.notas, pose.toca > 8 ? 1.15 : .85);
        }
        const suelta = exp(-dt * max(7, pose.toca * 1.3)); hunde.forEach((h, k) => { P["tecla" + k].position.y = 9.7 - h * .6; hunde[k] *= suelta; });
        piano.raiz.updateMatrixWorld(true); p.raiz.updateMatrixWorld(true);
        dedos.forEach((d, i) => {
          d.x += (d.n - d.x) * (1 - exp(-dt * 26)); d.baja *= suelta; const meta = H.torso.worldToLocal(punto("mueble", -7.8 + d.x * 1.115, r.tapa[0] > 30 ? 11 : 13 - d.baja * 1.5, 5.2, piano)).toArray();
          if (i) r.mD = mezcla(r.mD, meta, gD); else r.mI = mezcla(r.mI, meta, gI);
        });
      }
    },
    cuadro(r, dt, pose) {
      if (tocado && pose.objeto === "guitarra") p.cara({ ojos: "felices", boca: "abierta" });
      if (pose.cuernos) {                                      // los dedos siempre derechos y de frente, gire como gire la mano
        const q = H.cuernos.quaternion; H.manoI.getWorldQuaternion(q).invert().multiply(H.torso.getWorldQuaternion(Q)).multiply(ARRIBA);
        H.cuernos.position.set(0, -3.5, 0).sub(V.set(0, -3.5, 0).applyQuaternion(q));
      }
      const sobre = { pua: () => ({ pos: punto("pua"), radio: 2.6, desde: 20, hasta: 160, n: 5 }), cuernos: () => ({ pos: punto("manoI", 0, -5, 1), radio: 4.6, desde: 20, hasta: 160, n: 5 }), manos: () => ({ pos: punto("cabeza", 0, 8, 2), radio: 14, desde: 28, hasta: 152, n: 6 }) }[pose.brilla];
      return { rayos: sobre?.() || null, estrellas: pose.estrellas ? punto("cabeza", 0, 21, 0) : null };
    } });
  fx().sueltas.piso = (x, z) => particulas.piso(x, z);
  return r;
}
