// Lo que hace Dante: la espera, las tres animaciones del podio y dormido. Cada una es una sola actividad y cierra donde empezó.
//   festejo (1.º): arranca la moto, hace willy, gira en trompo cada vez más rápido, salta dando una vuelta y saluda
//   moto (2.º y 3.º): mira al ganador y acelera de bronca, cada vez más, hasta que se le ahoga y lo tapa su propio humo
//   derrota (4.º): empieza y termina sentado en el piso; la moto no arranca, le explota, la patea y se lastima
//   dormido: sentado al lado del casco cabecea, le pega con la cabeza y se le cierra la visera; al final se duerme encima
import * as THREE from "three";
import { clip, mezcla } from "./animador.js";
import { actuar, taller, entre, alguno, CUERPO } from "./actor.js";
import { Resorte } from "./fisica.js";
import { ZETA } from "./efectos.js";

const { sin, cos, abs, max, min, random, PI } = Math, RAD = PI / 180, uno = x => max(0, min(1, x)), suave = x => x * x * (3 - 2 * x);
const GRIS = ["#b9bcbf", "#9ea1a4", "#d2d4d6"], NEGRO = ["#4a4846", "#34322f", "#605d5a"], FUEGO = ["#fff09a", "#ffd23c", "#ff9a24", "#f2611c"];
const EJE = new THREE.Vector3(0, 5.2, -11);                    // el de la rueda de atrás: el willy gira alrededor de ahí

// ───────────────────────── poses que se repiten ─────────────────────────
const DE_PIE = { cad: [0, 0, 0], sienta: 0, tor: [0, 0, 0], cab: [0, 0, 0], pI: [0, 0], pD: [0, 0], kI: 0, kD: 0 };
const ANDANDO = { sienta: 0, cad: [0, 5.2, -4.6], tor: [13, 0, 0], cab: [-9, -8, 0], pI: [-50, -14], pD: [-50, 14], kI: 48, kD: 48 };
const AGARRA = { gI: 1, gD: 1 }, SUELTA = { gI: 0, gD: 0, mI: [-7.3, .3, .8], mD: [7.3, .3, .8] };
// la patada de arranque está del lado derecho de la moto (-x), que es el que da a la cámara
const PATEA = { cad: [-1, 8.6, -2.6], tor: [20, 0, 4], cab: [-4, -10, 0], pI: [-86, -14], kI: 84, pD: [-34, 14], kD: 16, pat: 0 };
const PISA = { cad: [-1, 5, -3.6], tor: [10, 0, 3], pI: [-14, -10], kI: 6, pat: 1 };
const PISO = [13, 0, 3], MOTO_4 = { posM: [-9, 0, -5], girM: 66 };
const SENTADO = { lug: PISO, gira: -12, cad: [0, -4.7, 1], sienta: 1, tor: [10, 0, 0], cab: [6, 0, 0], pI: [-116, -8], pD: [-108, 8], kI: 100, kD: 84, gI: 0, gD: 0, mI: [-3.4, 2.4, 7.2], mD: [3.4, 2.2, 7.4] };

const CON_EL_CASCO = { lug: [-6, 0, 0], gira: 6, cad: [0, -4.7, 0], sienta: 1, pI: [-116, -10], pD: [-112, 4], kI: 104, kD: 100, gI: 0, gD: 0 }, CASCO = [7.5, 0, 6];

export function vivirDante(p, moto, casco, particulas) {
  const { punto, pies, nube, trozos, polvo, soplo } = taller(p, particulas), V = new THREE.Vector3(), H = p.huesos, M = moto.huesos, fx = () => p.efectos;
  const deMoto = (hueso, x, y, z) => punto(hueso, x, y, z, moto), rumbo = (x, y, z) => deMoto("chasis", x, y, z).sub(deMoto("chasis", 0, 0, 0));
  const goma = (hueso = "ruedaT") => { const v = deMoto(hueso, 0, 0, 0); v.y -= 5; return v; };

  // el haz del faro: un cono que se desvanece
  const haz = new THREE.Mesh(new THREE.CylinderGeometry(8, 1.5, 30, 20, 6, true).rotateX(PI / 2).translate(0, 0, 15), new THREE.MeshBasicMaterial({ color: "#ffe28a", vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  { const g = haz.geometry, z = g.attributes.position, c = new Float32Array(z.count * 4).fill(1); for (let i = 0; i < z.count; i++) c[i * 4 + 3] = .26 * (1 - z.getZ(i) / 30) ** 1.6; g.setAttribute("color", new THREE.BufferAttribute(c, 4)); }
  haz.position.set(0, -.2, 4.4); M.horquilla.add(haz);

  // ───────────── humo, fuego y chispas ─────────────
  const escapes = f => { const atras = rumbo(0, .12, -1); for (const l of [-1, 1]) f(deMoto("chasis", l * 3, -1.1, -2.6), atras, l); };
  const bocanada = (n, { fuerza = 1, tam = [.5, 1.1], colores = GRIS, vida = [.6, 1.2] } = {}) => escapes((c, a) => { for (let i = 0; i < n; i++) particulas.soltar("humo", V.copy(c).clone(), a.clone().multiplyScalar(entre(14, 34) * fuerza).add(new THREE.Vector3(entre(-4, 4), entre(1, 8), entre(-4, 4))), entre(...tam), alguno(colores), entre(...vida)); });
  const llamarada = (n, k = 1) => escapes((c, a) => { for (let i = 0; i < n; i++) particulas.soltar(i % 4 ? "fuego" : "chispa", c.clone(), a.clone().multiplyScalar(entre(26, 100) * k).add(new THREE.Vector3(entre(-5, 5), entre(-2, 7), entre(-5, 5))), entre(.7, 1.6) * (.7 + k * .3) * (i % 4 ? 1 : .4), alguno(FUEGO), entre(.28, .6)); });
  const quemaGoma = (n, tam = [.6, 1.4]) => nube(goma(), n, { radio: 1.6, tam, vida: [.7, 1.5], fuerza: 13, sube: 4, chato: .3, colores: ["#d9dadb", "#c2c4c6", "#eceded"] });
  const chispear = (pos, n, fuerza = 26) => nube(pos, n, { tipo: "chispa", radio: .6, tam: [.25, .55], vida: [.3, .8], fuerza, sube: 6, colores: ["#ffe9a8", "#ffd21a", "#ffffff", "#ff9f2e"] });
  const aro = (radio = 20, n = 90) => { const c = pies(); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, d = new THREE.Vector3(cos(a), 0, sin(a)); particulas.soltar("humo", d.clone().multiplyScalar(13).add(c).setY(c.y + entre(.8, 2)), d.multiplyScalar(entre(.9, 1.1) * radio * 2.4).setY(entre(0, 3)), entre(1.1, 2.1), alguno(["#e6e7e8", "#cfd1d3"]), entre(.9, 1.5)); } };
  const onda = (radio, color = "#ffe08a") => { const c = pies(); fx().dibujos.onda(c.setY(c.y + .5), { radio, color }); };
  const arranque = (k = 1) => { bocanada(12, { fuerza: 1.2 * k, tam: [.7, 1.6] }); p.golpe = max(p.golpe, .3 * k); };
  const rugido = k => { llamarada(10 + k * 9, .7 + k * .25); bocanada(5 + k * 4, { fuerza: 1.3, tam: [.6, 1.5], colores: k > 2 ? NEGRO : GRIS }); p.golpe = max(p.golpe, .18 + k * .2); };
  const humito = () => particulas.soltar("humo", deMoto("chasis", entre(-1.5, 1.5), entre(4, 6), entre(8, 12)), V.set(entre(-1, 1), entre(6, 11), entre(-1, 1)), entre(.4, .9), alguno(["#8d8f91", "#77797b", "#a5a7a9"]), entre(.9, 1.6));
  const tapar = (n, radio = 9) => nube(punto("torso", 0, 6, 2), n, { radio, tam: [2, 4.6], vida: [1.4, 2.7], fuerza: 9, sube: 2, colores: ["#6d6b68", "#7f7d7a", "#5b5956", "#918f8c"] });
  const explotar = () => {
    const c = deMoto("chasis", 0, 4, 10); p.golpe = 1.5; onda(34, "#ffb347");
    nube(c, 70, { tipo: "fuego", radio: 5, tam: [1.6, 3.8], vida: [.5, 1.1], fuerza: 60, sube: 14 }); nube(c, 60, { radio: 6, tam: [1.8, 3.8], vida: [1, 2.1], fuerza: 26, sube: 8, colores: NEGRO });
    chispear(c, 50, 70); trozos(c, 20, ["#5e564c", "#948b7e", "#33332d"], 44, [.35, .9]);
  };
  const lagrimas = () => { for (const l of [-1, 1]) particulas.soltar("gota", punto("cabeza", l * 5, 6, 7), V.set(l * entre(8, 16), entre(14, 26), entre(2, 8)), entre(.3, .5), "#8fd0f0", 1); };
  const ceniza = n => nube(punto("cabeza", 0, 8, 0), n, { tipo: "trozo", radio: 8, tam: [.25, .6], vida: [.5, 1], fuerza: 22, sube: 6, colores: ["#1d1b1a", "#2c2a28"] });
  const TOS = 620, tosiendo = colores => () => { if (p.anim.enPaso % TOS < 120) soplo(3, colores, 1.1); };

  // ───────────── animaciones ─────────────
  const canales = {
    // girM, posM: la moto · incl: cuánto se levanta de adelante y cuánto se acuesta · dir: el manubrio · pat: la patada de arranque
    reposo: { ...CUERPO, girM: [0], posM: [0, 0, 0], incl: [0, 0], dir: [0], pat: [0], visera: [-58] },
    // gI, gD: 1 = la mano va al manubrio · monta: 1 = va arriba de la moto · motor: 0 apagado, .3 regulando, 1 o más acelerando · velT, velD: vueltas por segundo de cada rueda · calor: cuánto se pone al rojo la de atrás · pie: 1 = se agarra el pie golpeado · casI, casD: 1 = la mano va al casco
    suaves: { gI: [1], gD: [1], monta: [1], motor: [0], velT: [0], velD: [0], calor: [0], pie: [0], casI: [0], casD: [0] },
    cara: { objeto: "moto", abre: false, faro: "apagado", trompo: false, vuelta: 0, vuela: true, titila: 0, tose: false, abanica: false, sacude: 0, humea: 0, duele: false, estrellas: false },
  };
  const acelera = (k, extra) => ({ motor: .9 + k * .5, fs: 7, f: 4.5, tor: [19, 0, 0], cab: [-6, -8, 0], incl: [k * 2.5, 0], ...extra });
  const suelta = { mov: "", motor: .45, fs: 4, tor: [9, 0, 0], cab: [-7, -8, 0], incl: [0, 0], velT: 0 };

  const clips = {
    espera: clip([
      { ms: 3400, mov: "respira", ...ANDANDO, faro: "prendido", motor: .3 },
      { ms: 1900, cab: [-6, -26, 0], dir: 10 },
      { ms: 1700, cab: [-9, 6, 0], dir: -6 },
    ], canales),

    festejo: clip([
      { ms: 900, mov: "respira", ...ANDANDO, faro: "apagado", motor: 0 },
      { ms: 520, mov: "", f: 3.4, ...PATEA, boca: "seria" },
      { ms: 260, mov: "cae:.6", f: 6, fs: 8, ...PISA, motor: 1.5, faro: "prendido", boca: "dientes", al: () => arranque(1) },             // la arranca de una patada
      { ms: 900, mov: "", f: 2.7, fs: 3, ...ANDANDO, pat: 0, motor: .35, ojos: "felices", boca: "sonrisa" },
      { ms: 480, ...acelera(1), boca: "dientes", ojos: "abiertos", al: () => rugido(1) }, { ms: 330, ...suelta },
      { ms: 620, ...acelera(2), boca: "dientes", al: () => rugido(2) }, { ms: 330, ...suelta },
      { ms: 420, mov: "agacha", f: 4, tor: [27, 0, 0], cab: [-16, -8, 0], cad: [0, 4.6, -3.4], motor: .8, ojos: "enojados" },            // toma impulso
      { ms: 800, mov: "", f: 1.9, fs: 6, incl: [50, 0], velT: 3, velD: 2.4, motor: 1.8, cad: [0, 5.4, -5], tor: [24, 0, 0], cab: [6, -14, 0], posM: [2, 0, 0], ojos: "felices", boca: "abierta", al: () => { rugido(2); polvo(10); }, cada: [.03, () => quemaGoma(2)] },
      { ms: 1300, incl: [40, 5], posM: [4, 0, 0], tor: [28, 0, 0], cada: [.04, () => quemaGoma(1, [.6, 1.4])] },                          // y sostiene el willy, buscando el equilibrio
      { ms: 1200, incl: [54, -5], posM: [2, 0, 0], tor: [20, 0, 0], cab: [2, -26, 4], boca: "grito", cada: [.04, () => quemaGoma(1, [.6, 1.4])] },
      { ms: 620, f: 2.6, incl: [0, 0], posM: [0, 0, 0], ...ANDANDO, velD: 0, velT: .5, motor: .6, boca: "dientes", ojos: "abiertos" },
      { ms: 1500, f: 2.4, trompo: true, incl: [0, -9], dir: -30, velT: 3.5, motor: 1.4, tor: [15, 0, 4], cab: [-8, 14, -4], ojos: "enojados", cada: [.03, () => quemaGoma(2)] },   // el trompo
      { ms: 2300, motor: 1.9, velT: 5, incl: [0, -14], boca: "abierta", ojos: "felices", cada: [.025, () => { quemaGoma(3); if (random() < .5) chispear(goma(), 2, 30); }] },
      { ms: 1700, motor: 2.5, velT: 7, incl: [3, -18], boca: "grito", lejos: .12, al: () => { aro(); onda(30); }, cada: [.025, () => { quemaGoma(3, [.7, 1.8]); chispear(goma(), 2, 40); if (random() < .3) llamarada(2, .8); }] },
      { ms: 1000, motor: 1, velT: 2, incl: [0, -6], lejos: .06, boca: "dientes", ojos: "abiertos", al: () => aro(24, 70), cada: [.04, () => quemaGoma(1)] },
      { ms: 340, mov: "agacha:1.3", f: 4.5, trompo: false, incl: [0, 0], dir: 0, velT: 0, motor: 1.2, tor: [28, 0, 0], cab: [-14, -8, 0], cad: [0, 4.4, -4.6] },
      { ms: 880, mov: "salto:16", f: 3, lejos: .14, vuelta: 1, incl: [20, 0], velT: 4, velD: 3, motor: 2.3, cad: [0, 6.6, -5.4], tor: [6, 0, 0], cab: [-10, -10, 0], ojos: "felices", boca: "grito", al: () => { rugido(3); polvo(16); }, cada: [.03, () => llamarada(1, 1.2)] },  // salta y da una vuelta en el aire
      { ms: 620, mov: "cae:1.3", f: 4, vuelta: 0, ...ANDANDO, incl: [0, 0], velT: 0, velD: 0, motor: .5, lejos: 0, tor: [22, 0, 0], ojos: "apretados", boca: "dientes", al: () => { p.golpe = 1; onda(32); polvo(26); aro(16, 50); } },
      { ms: 1900, mov: "mece:1.6", f: 3, motor: .35, cad: [0, 7.6, -3.6], tor: [-2, 0, 0], cab: [-10, -14, 0], pI: [-34, -14], pD: [-34, 14], kI: 26, kD: 26, gD: 0, mD: [13, 17.5, 4], sacude: 1, titila: 7, ojos: "felices", boca: "grito" },    // puño arriba y guiña el faro
      { ms: 900, mov: "", f: 2.6, ...ANDANDO, ...AGARRA, sacude: 0, titila: 0, boca: "sonrisa" },
      { ms: 800, mov: "suspira", motor: 0, faro: "apagado", ojos: "abiertos", al: () => bocanada(4) },
    ], canales),

    moto: clip([
      { ms: 1000, mov: "respira", ...ANDANDO, faro: "prendido", motor: .3, boca: "seria" },
      { ms: 1100, f: 2.2, gana: .35, cab: [-4, 0, 0], ojos: "enojados" },                                    // mira al ganador
      { ms: 1000, mov: "tiembla:.7", boca: "dientes", tor: [18, 0, 0], cab: [2, 0, 0], motor: .5, cada: [.16, () => soplo(3, ["#d6d9dc", "#b9bdc2"], .8)] },
      { ms: 300, mov: "", gana: .25, tor: [7, 0, 0] },
      { ms: 750, mov: "salto:2.5", ...acelera(1), calor: .3, velT: 3, al: () => rugido(1), cada: [.05, () => quemaGoma(1)] }, { ms: 450, ...suelta, calor: .2 },          // una
      { ms: 480, mov: "salto:4", ...acelera(2), calor: .65, velT: 5, al: () => rugido(2), cada: [.04, () => { quemaGoma(2); llamarada(1, .9); }] },
      { ms: 480, mov: "salto:3", al: () => rugido(2), cada: [.04, () => { quemaGoma(2); llamarada(1, .9); }] }, { ms: 450, ...suelta, calor: .5 },                          // dos
      ...[5, 6, 7].map((h, i) => ({ ms: 440 + i * 30, mov: `salto:${h}`, ...acelera(3, { motor: 2.4 + i * .2 }), incl: [i % 2 ? 1 : 9, i % 2 ? 4 : -4], calor: 1, velT: 8, boca: "grito", ojos: "apretados", lejos: .1, al: () => rugido(3), cada: [.03, () => { quemaGoma(3); llamarada(2, 1.3); chispear(goma(), 1, 30); }] })),   // y tres
      { ms: 1500, mov: "tiembla:2", f: 3.4, incl: [0, 0], cad: [0, 8, -3.4], pI: [-34, -14], pD: [-34, 14], kI: 26, kD: 26, tor: [8, 0, 0], cab: [-20, -8, 0], al: () => { onda(32, "#ff9a24"); p.golpe = 1; }, cada: [.03, () => { quemaGoma(2); llamarada(2, 1.4); if (random() < .25) bocanada(1, { colores: NEGRO, tam: [.8, 1.8] }); }] },   // grita parado en los estribos
      { ms: 420, mov: "cae:1", f: 5, fs: 9, ...ANDANDO, motor: 0, velT: 0, faro: "apagado", lejos: 0, ojos: "sorpresa", boca: "o", al: () => { p.golpe = .8; bocanada(26, { fuerza: 1, tam: [1, 2.6], colores: NEGRO, vida: [.9, 1.8] }); } },                 // se le ahoga
      { ms: 1300, mov: "tiembla:.5", f: 3, fs: 1.2, calor: 0, ojos: "apretados", boca: "seria", cab: [8, -8, 0], tor: [18, 0, 0], al: () => tapar(80, 13), cada: [.05, () => tapar(5, 11)] },                     // y lo tapa su propio humo
      { ms: TOS * 3, mov: "", tose: true, boca: "grito", gI: 0, mI: [-3, 9, 8.4], tor: [15, 0, 0], cab: [6, -10, 0], cada: [.03, tosiendo(["#7f7d7a", "#a5a39f"])] },                                        // tose
      { ms: 1500, tose: false, abanica: true, mI: [-11, 13, 9.5], ojos: "cerrados", boca: "dientes", tor: [4, 0, 0], cab: [-8, 4, 0], cada: [.07, () => nube(punto("manoI", 0, -4, 0), 1, { radio: 2, tam: [.8, 1.7], vida: [.4, .8], fuerza: 22, colores: ["#918f8c", "#a9a7a4"] })] },   // lo disipa con la mano
      { ms: 1500, mov: "suspira", f: 2.2, abanica: false, ...AGARRA, fs: 2.6, tor: [18, 0, 0], cab: [10, -8, 0], boca: "triste", humea: 5, al: () => soplo(10) },                                           // suspira y se calma
      { ms: 480, mov: "", f: 3.4, gana: 0, humea: 0, ...PATEA, ojos: "abiertos", boca: "seria" },
      { ms: 260, mov: "cae:.5", f: 6, fs: 6, ...PISA, motor: .8, faro: "prendido", al: () => arranque(.6) },
      { ms: 800, mov: "respira", f: 2.6, fs: 3, ...ANDANDO, pat: 0, motor: .3 },
    ], canales),

    derrota: clip([
      { ms: 1500, mov: "respira:1.5", ...MOTO_4, ...SENTADO, monta: 0, faro: "apagado", motor: 0, boca: "triste", ojos: "cerrados", humea: 5 },
      { ms: 1000, mov: "suspira", cab: [13, 0, 0], al: () => soplo(8) },
      { ms: 750, mov: "", ojos: "abiertos", cab: [-2, -46, 0], tor: [6, -14, 0], humea: 0 },                 // mira la moto
      { ms: 560, f: 3, ...DE_PIE, ...SUELTA, gira: -60, ojos: "enojados", al: () => polvo(5) },
      { ms: 900, mov: "camina", f: 1.2, lug: [0, 0, 9], gira: 10, cab: [0, -10, 0] },
      { ms: 600, mov: "salto:8", f: 3.2, fs: 1.5, ...ANDANDO, ...AGARRA, monta: 1, vuela: false, boca: "seria" },            // se sube
      { ms: 520, mov: "", vuela: true, f: 3.4, ...PATEA },
      { ms: 260, mov: "cae:.5", f: 6, ...PISA, al: () => { bocanada(3, { tam: [.4, .8] }); p.golpe = .15; } },                                         // primera patada: apenas un humito
      { ms: 750, mov: "", f: 2.8, ...ANDANDO, pat: 0, ojos: "abiertos", cab: [6, -12, 0], boca: "o" },
      { ms: 480, f: 3.6, ...PATEA, boca: "dientes", ojos: "enojados" },
      { ms: 260, mov: "cae:.7", f: 6, fs: 8, ...PISA, motor: .9, faro: "prendido", titila: 5, al: () => arranque(.8) },                                // segunda: tose y el faro parpadea
      { ms: 1000, mov: "tiembla:1.4", f: 3, fs: 2, ...ANDANDO, pat: 0, motor: .45, ojos: "felices", boca: "abierta", cada: [.19, () => bocanada(3, { colores: NEGRO, tam: [.6, 1.4] })] },
      { ms: 750, mov: "", fs: 5, motor: 0, titila: 0, faro: "apagado", ojos: "abiertos", boca: "triste", tor: [18, 0, 0], cab: [9, -10, 0], al: () => bocanada(5, { fuerza: .5 }) },
      { ms: 700, mov: "tiembla:.8", f: 3.4, ...PATEA, cad: [-1, 10, -2.6], pI: [-104, -14], kI: 104, boca: "dientes", ojos: "apretados" },
      { ms: 240, mov: "cae:1", f: 7, fs: 9, ...PISA, motor: 2.4, faro: "prendido", al: () => arranque(1.4) },                                            // tercera…
      { ms: 520, mov: "tiembla:3.4", f: 4, ...ANDANDO, pat: 0, ojos: "sorpresa", boca: "o", cada: [.05, () => bocanada(2, { colores: NEGRO, tam: [.8, 1.8] })] },
      { ms: 620, mov: "salto:9", f: 5, fs: 12, motor: 0, faro: "apagado", hollin: .5, incl: [16, 0], tor: [-8, 0, 0], cab: [-16, -8, 0], boca: "grito", lejos: .1, al: explotar },     // ¡explota!
      { ms: 1500, mov: "", f: 2.8, fs: 3, lejos: 0, incl: [0, 0], ...ANDANDO, tor: [4, 0, 0], cab: [0, -30, 0], ojos: "abiertos", boca: "seria", humea: 9, cada: [.05, () => { if (p.anim.enPaso < 500) tapar(2, 7); }] },   // queda negro de hollín
      { ms: TOS * 2, tose: true, boca: "o", cada: [.03, tosiendo(NEGRO)] },
      { ms: 800, mov: "tiembla:1", tose: false, ojos: "enojados", boca: "dientes", tor: [12, 0, 0], cab: [4, -14, 0], humea: 4 },
      { ms: 640, mov: "salto:9", f: 3, fs: 1.5, ...DE_PIE, ...SUELTA, monta: 0, lug: [14.6, 0, 2.6], gira: -82, boca: "seria" },                             // se baja
      { ms: 520, mov: "agacha:.6", f: 3.6, tor: [-6, 0, 0], cab: [4, 26, 0], pD: [52, 6], kD: 60, mI: [-9, 5, 4], mD: [9, 5, -3], boca: "dientes" },        // y le pega una patada
      { ms: 190, mov: "", f: 8, tor: [-12, 0, 0], pD: [-84, 4], kD: 0 },
      { ms: 420, f: 5, ojos: "sorpresa", boca: "o", incl: [7, -7], duele: true, al: () => { p.golpe = .7; const c = deMoto("ruedaD", 0, 0, 5.6); chispear(c, 22, 34); trozos(c, 5, ["#948b7e", "#5e564c"], 20, [.3, .6]); } },
      ...[[15.5, 380], [18, 400], [16.5, 380], [14.5, 400]].map(([x, ms], i) => ({ ms, mov: "salto:5", f: 4, lug: [x, 0, 4 + i % 2], gira: -30 + i * 8, incl: [0, 0], cad: [0, 0, 0], tor: [12, 0, i % 2 ? 6 : -6], cab: [-10, 6, i % 2 ? -8 : 8], pD: [-92, 6], kD: 92, pI: [-6, -4], kI: 12, fs: 5, pie: 1, ojos: "apretados", boca: "grito", cada: [.09, lagrimas] })),   // salta en una pata
      { ms: 480, mov: "salto:4", f: 2.6, ...SENTADO, lug: PISO, fs: 5, pie: 0, duele: false, tor: [-12, 0, 0], cab: [-8, 0, 0], pI: [-104, -16], pD: [-96, 16], kI: 30, kD: 20, mI: [-11, 10, 2], mD: [11, 10, 2], ojos: "sorpresa" },
      { ms: 700, mov: "cae:1.5", f: 4, pI: [-88, -14], pD: [-88, 14], kI: 6, kD: 6, mI: [-8.6, -1, -1.2], mD: [8.6, -1, -1.2], tor: [6, 0, 0], cab: [10, 0, 0], ojos: "apretados", boca: "dientes", al: () => { p.golpe = 1; polvo(26); ceniza(16); } },   // y se cae sentado
      { ms: 1900, mov: "mece:3", f: 2.4, tor: [2, 0, 0], cab: [4, 0, 6], ojos: "mareado", boca: "seria", estrellas: true },
      { ms: 900, mov: "", f: 3, fs: 1.6, estrellas: false, hollin: 0, sacude: 2, cab: [4, 0, 0], ojos: "apretados", cada: [.05, () => ceniza(4)] },          // se sacude el hollín
      { ms: 1400, mov: "suspira", f: 2.2, fs: 2.6, sacude: 0, ...SENTADO, ojos: "cerrados", boca: "triste", humea: 5, al: () => soplo(9) },
    ], canales),
  };
  // dormido
  const golpeCasco = new Resorte(2, 3.2, .16), ATENTO = { tor: [8, 14, 0], cab: [4, -6, 0] }, ABRAZA = { mI: [-3.4, 3, 7.4], mD: [6, 6, 6] };
  const zeta = () => fx().dibujos.nota(punto("cabeza", 5, 14, 5), V.set(entre(5, 8), 6, 0), "#cfe0f5", { forma: ZETA, u: entre(.5, .75), dura: 2.1, flota: 6 });
  const toc = () => { p.golpe = .35; golpeCasco.v[0] += 1.1; golpeCasco.v[1] -= 1.6; chispear(casco.huesos.casco.localToWorld(new THREE.Vector3(-1, 12, 2)), 12, 18); };
  clips.dormido = clip([
    { ms: 1900, mov: "respira", objeto: "casco", ...CON_EL_CASCO, ...ABRAZA, ...ATENTO, monta: 0, motor: 0, faro: "apagado", casD: 1, visera: -58, boca: "seria" },   // sentado, con una mano en el casco
    { ms: 1200, cab: [2, 22, 0] },                                                                                                                 // lo mira
    { ms: 1600, mov: "", f: 1.5, cab: [-20, -4, -4], tor: [-4, 8, 0], ojos: "apretados", boca: "grito", mI: [-3, 9.4, 9], },                      // bosteza tapándose la boca
    { ms: 900, mov: "respira", f: 1.8, ...ATENTO, ...ABRAZA, ojos: "abiertos", boca: "seria" },
    { ms: 1300, f: .75, tor: [15, 14, -10], cab: [18, 0, -8], ojos: "cerrados" },                                                                  // cabecea para el lado del casco…
    { ms: 230, mov: "", f: 5, tor: [20, 14, -26], cab: [16, 0, -16] },
    { ms: 330, f: 5.5, visera: 0, tor: [14, 14, -20], cab: [4, 0, -8], ojos: "apretados", boca: "dientes", al: toc },                               // …toc, y se cierra la visera
    { ms: 700, f: 4, tor: [-3, 10, 3], cab: [-8, 0, 4], casD: 0, mD: [6.4, 16.6, 7], ojos: "sorpresa", boca: "o" },
    { ms: 900, f: 2.6, tor: [5, 12, 0], cab: [10, -8, -4], ojos: "apretados", boca: "dientes", sacude: 3 },                                         // se frota la frente
    { ms: 700, f: 2.4, fs: 3, sacude: 0, casD: 1, abre: true, tor: [14, 20, -4], cab: [10, 22, 0], ojos: "abiertos", boca: "seria" },                 // y vuelve a abrir la visera
    { ms: 700, visera: -58, f: 2.2 },
    { ms: 1100, mov: "respira", abre: false, f: 2, ...ATENTO },
    { ms: 1200, f: .8, tor: [16, 12, -6], cab: [24, 0, 2], ojos: "cerrados" },
    { ms: 520, f: 3.4, ...ATENTO, ojos: "abiertos" },                                                                                              // pelea para no dormirse
    { ms: 2100, mov: "suspira", f: .6, casI: 1, tor: [25, 16, -29], cab: [6, -10, -22], ojos: "cerrados" },                                           // y se recuesta sobre el casco
    { ms: 5600, mov: "respira:2.4", f: 1.2, tor: [26, 16, -31], cab: [7, -10, -24], cada: [1.1, zeta] },
    { ms: 480, mov: "", f: 3.2, casI: 0, tor: [10, 14, -8], cab: [2, 0, -4], ojos: "abiertos", boca: "o" },
    { ms: 1200, mov: "respira", f: 1.6, ...ATENTO, ...ABRAZA, boca: "seria" },
  ], canales);
  p.podio = { 1: "festejo", 2: "moto", 3: "moto", 4: "derrota" };

  // el trompo y el salto son vueltas completas: el ángulo sale del tiempo, así terminan mirando justo a donde empezaron
  const deTrompo = clips.festejo.pasos.filter(x => x.pose.trompo), T0 = deTrompo[0].inicio, T1 = deTrompo.at(-1).inicio + deTrompo.at(-1).ms, VUELTAS = 9;
  const vueltas = pose => { const a = p.anim, q = a.enPaso / a.paso.ms; return pose.trompo ? -VUELTAS * suave(((a.paso.inicio + a.enPaso - T0) / (T1 - T0)) ** 1.35) : pose.vuelta ? -suave(min(1, q * 1.05)) : 0; };

  // ───────────── cada cuadro ─────────────
  let acelerando = 0, humo = 0, brasa = 0, alzada = 0, vivo = 0;
  const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Zeta = new THREE.Vector3(0, 0, 1), QY = new THREE.Quaternion(), QR = new THREE.Quaternion(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), S = new THREE.Vector3(), brillo = new THREE.Color("#ffc870"), rojo = new THREE.Color("#ff7a30");
  const deAtras = () => M.ruedaT.children.filter(o => o.userData.voxel);
  p.aterriza = () => polvo(12);
  p.acelerar = () => { acelerando = 1.5; rugido(2); };          // botón de la espera

  const r = actuar(p, { clips, canales, particulas, dibujos: true, rumbos: { espera: .72, festejo: .85, moto: .8, derrota: 0, dormido: .1 }, espejan: ["moto"],
    antes(r, dt, pose, t) {
      moto.raiz.visible = pose.objeto === "moto"; casco.raiz.visible = pose.objeto === "casco";
      if (pose.objeto === "casco") {                           // se hamaca cuando le pega, y apenas con cada ronquido
        const g = golpeCasco.paso([0, 0], dt), K = casco.huesos; casco.raiz.position.set(...CASCO); casco.raiz.rotation.set(g[0] * .5, .1, g[1] * .5);
        K.visera.rotation.x = r.visera[0] * RAD; casco.raiz.updateMatrixWorld(true); p.raiz.updateMatrixWorld(true);
        const en = (x, y, z, h = "casco") => H.torso.worldToLocal(K[h].localToWorld(new THREE.Vector3(x, y, z))).toArray();
        if (pose.sacude === 3) { r.mD[0] += sin(t * 13) * 1.6; r.mD[1] += cos(t * 13) * .5; }
        r.mD = mezcla(r.mD, pose.abre ? en(-3, -1.6, 7.6, "visera") : en(-2.6, 12, 3.2), uno(r.casD[0])); r.mI = mezcla(r.mI, en(-6.6, 7, 5.4), uno(r.casI[0]));
        return;
      }
      acelerando = max(0, acelerando - dt);
      if (acelerando) { const k = min(1, acelerando * 3); r.motor[0] += 1.9 * k; r.velT[0] += 4 * k; r.incl[0] += 4 * k + sin(t * 31) * k; H.torso.rotation.x += .12 * k; }
      vivo = max(0, r.motor[0]); const m = suave(uno(r.monta[0])), monta = pose.vuela ? +pose.monta : 0, vib = min(2.4, vivo);
      // la moto: vibra con el motor, se levanta sobre el eje de atrás y salta con él arriba
      if (r.incl[0] < 0) r.incl[0] *= -.25;                    // la rueda de adelante pica contra el piso
      if (alzada > 14 && r.incl[0] < 3) { alzada = 0; p.golpe = max(p.golpe, .5); nube(goma("ruedaD"), 16, { radio: 2, tam: [.5, 1.1], fuerza: 18, chato: .1, colores: ["#8b8f96", "#a5a9b0"] }); } alzada = max(r.incl[0], alzada * .97);
      moto.raiz.position.set(r.posM[0], r.posM[1] + r.y * monta + abs(sin(t * 47)) * .14 * vib, r.posM[2]);
      moto.raiz.rotation.y = r.girM[0] * RAD + vueltas(pose) * 2 * PI;
      const e = r.e * m; moto.raiz.scale.set(1 - e * .3, 1 + e * .7, 1 - e * .3);
      M.chasis.rotation.set(-r.incl[0] * RAD, 0, r.incl[1] * RAD + sin(t * 61) * .008 * vib); M.horquilla.rotation.set(0, r.dir[0] * RAD, 0); M.patada.rotation.set(-uno(r.pat[0]) * 1.75, 0, 0);
      M.ruedaT.rotation.x += r.velT[0] * 2 * PI * dt; M.ruedaD.rotation.x += r.velD[0] * 2 * PI * dt;
      // él: arriba de la moto se mueve con ella; al subir y al bajar pasa de un lugar al otro
      QY.setFromAxisAngle(Y, moto.raiz.rotation.y); QR.setFromAxisAngle(X, M.chasis.rotation.x).multiply(QB.setFromAxisAngle(Zeta, r.incl[1] * RAD));
      S.copy(EJE).applyQuaternion(QR).negate().add(EJE).applyQuaternion(QY).add(moto.raiz.position); S.y += r.y * (1 - monta);
      p.raiz.position.lerp(S, m); QA.setFromAxisAngle(Y, r.gira[0] * RAD).slerp(QY.multiply(QR), m); p.raiz.quaternion.copy(QA);
      if (pose.tose) { const q = p.anim.enPaso % TOS / TOS, k = q < .45 ? sin(q / .45 * PI) : 0; H.torso.rotation.x += k * .3; H.cabeza.rotation.x += k * .24; }
      if (pose.sacude === 2) { H.cabeza.rotation.y += sin(t * 24) * .4; H.torso.rotation.y += sin(t * 24 - .7) * .14; }
      moto.raiz.updateMatrixWorld(true); p.raiz.updateMatrixWorld(true);
      const alManubrio = l => H.torso.worldToLocal(deMoto("horquilla", l * 5.8, 3.1, -2.8)).toArray(), alPie = l => H.torso.worldToLocal(punto("rodillaD", l * 2, -3.6, 1)).toArray();
      if (pose.sacude === 1) r.mD[1] += sin(t * 15) * 1.5;
      if (pose.abanica) { r.mI[0] += sin(t * 15) * 4; r.mI[1] += cos(t * 15) * .8; }
      if (r.pie[0] > .01) { const k = uno(r.pie[0]); r.mI = mezcla(r.mI, alPie(-1), k); r.mD = mezcla(r.mD, alPie(1), k); }
      r.mI = mezcla(r.mI, alManubrio(-1), uno(r.gI[0])); r.mD = mezcla(r.mD, alManubrio(1), uno(r.gD[0]));
    },
    cuadro(r, dt, pose, t) {
      if (pose.objeto === "casco") return {};
      const prendido = pose.faro === "prendido" && !(pose.titila && sin(t * pose.titila * 2 * PI) < 0); moto.cara({ faro: prendido ? "prendido" : "apagado" }); haz.visible = prendido;
      if (acelerando) { p.cara({ ojos: "enojados", boca: "dientes" }); if (random() < .5) llamarada(1, .9); quemaGoma(1); }
      if (vivo > .08) for (humo += dt * (5 + 16 * vivo); humo > 1; humo--) bocanada(1, { fuerza: .35 + vivo * .3, tam: [.3, .5 + vivo * .3], vida: [.4, .9] });   // el escape
      if (pose.humea) for (brasa += dt * pose.humea; brasa > 1; brasa--) humito();
      const c = uno(r.calor[0]); for (const o of deAtras()) o.material.emissive.setRGB(c * .95, c * c * .24, c * c * c * .05);       // la rueda, al rojo
      moto.raiz.updateMatrixWorld(true);
      if (c > .05) fx().brillar(goma(), c * .3 * (.9 + .1 * sin(t * 40)), rojo); else fx().brillar(deMoto("horquilla", 0, 0, 9), prendido ? .3 : 0, brillo);
      return { rayos: pose.duele ? { pos: punto("rodillaD", 0, -4.4, 2), radio: 3.6, desde: 20, hasta: 340, n: 7 } : null, estrellas: pose.estrellas ? punto("cabeza", 0, 21, 0) : null };
    } });
  return r;
}
