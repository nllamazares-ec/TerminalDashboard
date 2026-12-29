// Lo que hace Fran: la espera, las tres animaciones del podio y dormido, con las poses y los tiempos de tools/sprites/fran.py.
//   invento (1.º): mezcla, se enciende, lo levanta, salta dos veces y cae sentado; se acomoda y vuelve a empezar
//   hulk (2.º y 3.º): mezcla, toma, se transforma, ruge, golpea el piso y vuelve mareado a ser él
//   explosion (4.º): empieza y termina sentado en el piso; el experimento le explota
//   dormido: estudia sentado en el piso, cabecea, se despierta de golpe y termina durmiendo sobre el libro
import * as THREE from "three";
import { Resorte, Particulas } from "./fisica.js";
import { Animador, clip as armarClip, alcanzar, agarre, mezcla, RAD } from "./animador.js";
import { Efectos, ZETA } from "./efectos.js";
import { LIBRO, llevarLibro } from "./libro.js";
import { suave } from "./formas.js";

const { min, max, sin, cos, sqrt, exp, PI, random } = Math;
const MEDIDAS = { hombro: [5.6, 7.6, 0], a: 4, b: 3.7, cadera: 8, agarre: 4.2 };
// En cada historia hay un color que ya tiene, uno que agrega y uno que se forma, y ninguno se repite entre las tres.
const MEZCLAS = {
  invento: { base: "#35b8ff", agrega: "#ff4fa8", forma: "#8a22e0" },
  hulk: { base: "#2250e8", agrega: "#ffd21a", forma: "#3fbf12" },
  explosion: { base: "#ffcf1a", agrega: "#d8141c", forma: "#ff6a10" },
};
const VIOLETA = "#7d17a6", TELA = "#d9d6cc", FIESTA = ["#ff4fa8", "#ffd21a", "#35d0ff", "#6cf05a", "#b56bff", "#ff7a2a", "#ffffff"];
const entre = (a, b) => a + random() * (b - a), alguno = l => l[Math.floor(random() * l.length)];

// poses que se repiten
const DETRAS_D = { fD: [7.6, 1.5, -6], lD: 0 }, DETRAS_I = { fI: [-7.6, 1.5, -6], lI: 0 };
const TIENE_D = { fD: [7.4, 2.8, 8.5], tD: [0, 0], usaD: 1, lD: 1 }, TIENE_I = { fI: [-7.4, 2.8, 8.5], tI: [0, 0], usaI: 1, lI: 1 };
const SUELTA_I = { usaI: 0, mI: [-7.3, .3, .8] }, SUELTA_D = { usaD: 0, mD: [7.3, .3, .8] };
// para volcar: el frasco grande abajo y el otro bien arriba, así se ve caer el líquido
const ACERCA = { fD: [5, -1.2, 11], fI: [.2, 10.4, 12.6], tI: [0, -50], cab: [-2, 14, 0], tor: [-3, 0, 0] }, VUELCA = { ...ACERCA, tI: [0, -112] };
const SENTADO = { cad: [0, -4.7, -1], sienta: 1, pI: [-86, -10], pD: [-86, 10] }, DE_PIE = { cad: [0, 0, 0], sienta: 0, pI: [0, 0], pD: [0, 0] };
const RUGE = { tor: [-8, 0, 0], cab: [-10, 0, 0], mI: [-15.5, 17.6, 3.5], mD: [15.5, 17.6, 3.5], pI: [0, -12], pD: [0, 12], rayos: "cabeza" };
const PISO_I = { usaI: 0, mI: [-8.6, -1, -1.2] };
// el libro: leeI, leeD: 1 = la mano lo sostiene
const CANALES = { reposo: LIBRO.reposo, suaves: { ...LIBRO.suaves, leeI: [0], leeD: [0] }, cara: LIBRO.cara }, clip = pasos => armarClip(pasos, CANALES);
const LEE = { libro: 1, lee: 1, leeI: 1, leeD: 1, pL: [0, 8.4, 10.6], rL: [44, 0], cierra: [24], tor: [6, 0, 0], cab: [12, 0, 0], ojos: "abiertos", boca: "seria" };

export function vivir(p, h, libro, particulas = new Particulas(1500)) {
  const anim = new Animador(CANALES), fx = p.efectos = new Efectos({ dibujos: true }), pt = p.particulas = particulas;
  const mirada = new Resorte(2, 1.2, .8), V = new THREE.Vector3(), W = new THREE.Vector3(), Z = new THREE.Vector3(), E = new THREE.Euler(), Q = new THREE.Quaternion();
  const colores = p.liquidos.map(() => new THREE.Color(VIOLETA)), meta = new THREE.Color();
  let t = 0, parpadeo = 2, burbuja = 0, goteo = 0, agita = 0, nombre = "espera";
  p.golpe = 0;                                                 // sacudón de cámara: 1 al explotar, y se apaga solo

  // ───────────── partículas ─────────────
  const cuerpo = () => anim.paso.pose.forma === "hulk" ? h : p;
  const lugar = () => (p.raiz.parent || p.raiz).getWorldPosition(new THREE.Vector3());   // dónde está parado: su puesto en el podio
  const punto = (hueso, x = 0, y = 0, z = 0) => cuerpo().huesos[hueso].localToWorld(new THREE.Vector3(x, y, z));
  const nube = (c, n, { radio = 3, tam = [.8, 2], vida = [.5, 1.1], fuerza = 14, sube = 6, colores: cs, tipo = "humo", chato = 1 }) => {
    for (let i = 0; i < n; i++) {
      const a = random() * PI * 2, y = random() * 2 - 1, r = sqrt(1 - y * y), d = radio * random() ** .4;
      V.set(cos(a) * r, y * chato, sin(a) * r);
      pt.soltar(tipo, W.copy(c).addScaledVector(V, d), Z.copy(V).multiplyScalar(fuerza * entre(.5, 1.2)).add(new THREE.Vector3(0, sube, 0)), entre(...tam), alguno(cs), entre(...vida));
    }
  };
  const trozos = (c, n, color, fuerza = 26, tam = [.3, .75]) => { for (let i = 0; i < n; i++) { const a = random() * PI * 2; pt.soltar("trozo", W.copy(c).add(V.set(cos(a) * 3, entre(-2, 2), sin(a) * 3)), Z.set(cos(a) * fuerza * entre(.4, 1), entre(12, 34), sin(a) * fuerza * entre(.4, 1)), entre(...tam), Array.isArray(color) ? alguno(color) : color, entre(.8, 1.4)); } };
  // chorro de un frasco al otro, con la parábola justa para caer adentro; salpica al llegar
  const chorro = () => {
    const a = p.huesos.frasco2.localToWorld(new THREE.Vector3(.6, 4.6, 0)), b = p.huesos.frasco.localToWorld(new THREE.Vector3(0, .6, 0)), T = .3, c = "#" + colores[1].getHexString();
    if (anim.enPaso < 220) return;                             // primero termina de inclinarse
    const v = b.clone().sub(a).divideScalar(T).add(new THREE.Vector3(0, 85 * T, 0));
    for (let i = 0; i < 4; i++) { const q = i / 4 / 60; pt.soltar("chorro", W.copy(a).addScaledVector(v, q).add(V.set(entre(-.2, .2), entre(-.1, .1), entre(-.2, .2))), Z.copy(v).add(V.set(0, -170 * q, 0)), entre(.42, .6), c, T - q); }
    if (random() < .35) pt.soltar("gota", p.huesos.frasco.localToWorld(W.set(0, 4.4, 0)), V.set(entre(-9, 9), entre(16, 26), entre(-6, 6)), entre(.2, .38), c, .9);
  };
  // fuegos artificiales: un cohete sale del frasco dejando estela y se abre arriba en esfera, en anillo o en dos colores
  const cohetes = [];
  const cohete = () => { const o = punto("frasco", 0, 4.6, 0), T = entre(.42, .6), hasta = lugar().add(V.set(entre(-24, 24), entre(46, 57), entre(-8, 4))); cohetes.push({ p: o.clone(), v: hasta.sub(o).divideScalar(T), t: T, color: alguno(FIESTA), otro: alguno(FIESTA), forma: alguno(["esfera", "esfera", "anillo", "doble"]) }); };
  const volar = dt => {
    for (let i = cohetes.length - 1; i >= 0; i--) {
      const o = cohetes[i]; o.t -= dt; o.p.addScaledVector(o.v, dt);
      pt.soltar("chispa", o.p, V.set(entre(-2, 2), entre(-6, 0), entre(-2, 2)), entre(.35, .6), "#ffe9a8", .35);
      if (o.t > 0) continue;
      cohetes.splice(i, 1);
      const n = o.forma === "anillo" ? 40 : 84, giro = random() * PI, fuerza = entre(26, 36);
      for (let j = 0; j < n; j++) {
        if (o.forma === "anillo") { const a = j / n * PI * 2; V.set(cos(a), sin(a) * .45, sin(a)).applyAxisAngle(Z.set(0, 0, 1), giro); }
        else { const y = 1 - 2 * (j + .5) / n, r = sqrt(1 - y * y), a = j * 2.39996; V.set(cos(a) * r, y, sin(a) * r); }
        const dentro = o.forma === "doble" && j % 2;
        pt.soltar("chispa", o.p, V.multiplyScalar(fuerza * (dentro ? .5 : 1) * entre(.92, 1.08)), entre(.5, .85), dentro ? o.otro : o.color, entre(.8, 1.35));
      }
    }
  };
  const hierve = color => () => pt.soltar("burbuja", punto("frasco", entre(-.7, .7), 4.3, entre(-.7, .7)), V.set(entre(-4, 4), entre(8, 15), entre(-3, 3)), entre(.35, .8), color, entre(.5, 1));
  const humito = (color = "#4c4640") => () => pt.soltar("humo", punto("cabeza", entre(-6, 6), entre(13, 18), entre(-5, 3)), V.set(entre(-1, 1), entre(8, 12), 0), entre(.35, .75), color, entre(.9, 1.5));
  const polvo = (n = 10) => nube(lugar().add(V.set(0, .8, 0)), n, { radio: 4, tam: [.4, .9], vida: [.3, .6], fuerza: 16, sube: 2, chato: .1, colores: ["#8b8f96", "#a5a9b0"] });
  const soplo = (n, cs = ["#c9c9c4", "#a9aaa6"]) => { const b = punto("cabeza", 0, 2.5, 10); for (let i = 0; i < n; i++) pt.soltar("humo", W.copy(b), V.set(entre(-2, 2), entre(-1, 3), 0).add(punto("cabeza", 0, 2.5, 20).sub(b).multiplyScalar(entre(1, 2))), entre(.4, .9), alguno(cs), entre(.4, .8)); };

  // ───────────── animaciones ─────────────
  const { invento: M1, hulk: M2, explosion: M3 } = MEZCLAS, CLIPS = {
    espera: clip([{ ms: 6500, mov: "respira", cD: VIOLETA }]),

    invento: clip([
      { ms: 1100, mov: "respira", cD: M1.base, nD: .5, nI: 0, ...TIENE_D, ...SUELTA_I },
      { ms: 700, mI: [-6.9, 14.6, 6.6], cab: [7, -4, 0] },                                          // se acomoda los anteojos
      { ms: 170, mI: [-13.5, 9, 3], cab: [5, -8, 0] },                                              // la baja por afuera: en línea recta el brazo cruza el hombro y se da vuelta
      { ms: 250, ...DETRAS_I, usaI: 1, cab: [4, -10, 0], cI: M1.agrega, nI: .75, nD: .5 },
      { ms: 650, ...TIENE_I, cab: [6, -16, 0] },                                                    // saca el otro frasco
      { ms: 500, ...ACERCA },
      { ms: 2000, ...VUELCA, cD: M1.forma, vc: 1.5, fs: .3, nI: 0, nD: .8, vierte: true, cada: [.016, chorro] },
      { ms: 500, ...TIENE_D, ...TIENE_I, vierte: false, tor: [0, 0, 0], cab: [8, 12, 0], cada: [.07, hierve("#c98bff")] },
      { ms: 900, mov: "tiembla:.6", ...DETRAS_I, fD: [6.5, 2.6, 10], cab: [12, 14, 0], cada: [.045, hierve("#c98bff")] },
      { ms: 800, mov: "tiembla:1.1", ...SUELTA_I, luz: .8, rayos: "frasco", boca: "abierta", cab: [2, 14, 0], cada: [.03, hierve("#e6c4ff")] },
      { ms: 650, f: 2.2, fD: [13, 19, 3], cab: [-14, 24, -4], mI: [-6.6, .5, 4] },                  // lo levanta
      { ms: 700, mov: "mece:2", lejos: .3, fs: 1, al: cohete },                                                       // y sale el primer cohete
      { ms: 2300, mov: "mece:2", rayos: null, cab: [-20, 8, 0], mI: [-10, 14, 3], cada: [.26, cohete] },
      ...[9, 11, 13].flatMap((h, i) => [
        { ms: 230, mov: "agacha", f: 4, pI: [0, 0], pD: [0, 0], al: cohete },
        { ms: i === 2 ? 420 : 540, mov: `salto:${h}`, f: 4, mI: [-10.5, 16.5, 2], fD: [13.5, 21, 2], cab: [-12, i % 2 ? -8 : 8, 0], pI: i % 2 ? [32, -30] : [-22, -30], pD: i % 2 ? [-22, 30] : [34, 32], cada: [.2, cohete] },
      ]),
      { ms: 230, f: 4.5, ...SENTADO },
      { ms: 1500, mov: "cae:.6", f: 4, lejos: 0, usaD: 0, lD: 0, luz: 0, mD: [7.6, 14.6, 6], mI: [-9.4, 3, 2], tor: [-6, 0, 0], cab: [8, -8, 6], ojos: "apretados", boca: "dientes",
        al: () => { const c = p.huesos.frasco.getWorldPosition(new THREE.Vector3()); trozos(c, 30, [M1.forma, "#b56bff", "#6a14b8"], 22, [.35, .8]); trozos(c, 12, "#dff3f5", 18, [.2, .4]); p.golpe = .35; } },
      { ms: 550, f: 3, ...DE_PIE, tor: [0, 0, 0], mD: [3.4, 13, 9.4], ...SUELTA_I, cab: [4, 0, 0], ojos: "cerrados", boca: "seria", al: () => polvo(8) },   // se levanta y se limpia la cara
      { ms: 350, ...SUELTA_D, ojos: "abiertos" },
      { ms: 700, mI: [-6.9, 14.6, 6.6], cab: [7, -4, 0], ...DETRAS_D, usaD: 1, cD: M1.base, nD: .5 },
      { ms: 600, mov: "respira", ...SUELTA_I, cab: [0, 0, 0], ...TIENE_D },
      { ms: 800, mov: "respira" },
    ]),

    hulk: clip([
      { ms: 1000, mov: "respira", cD: M2.base, cI: M2.agrega, nD: .5, nI: .75, ...TIENE_D, ...TIENE_I, boca: "dientes" },
      { ms: 500, ...ACERCA },
      { ms: 2000, ...VUELCA, cD: M2.forma, vc: 1.5, fs: .3, nI: 0, nD: .8, vierte: true, cada: [.016, chorro] },
      { ms: 450, vierte: false, ...TIENE_D, ...TIENE_I, tor: [0, 0, 0], cab: [0, 0, 0] },
      { ms: 600, ...DETRAS_I, fD: [5.6, 3, 10.5], cab: [10, 12, 0], boca: "seria", cada: [.05, hierve("#a8f07a")] },
      { ms: 800, mov: "respira", ...SUELTA_I, luz: .6, rayos: "frasco", cada: [.07, hierve("#a8f07a")] },
      { ms: 450, fD: [6.4, 10, 11.5], tD: [0, 25], cab: [-4, 10, 0], boca: "abierta", rayos: null },
      { ms: 1300, f: 3.2, fs: .5, fD: [4.4, 15.6, 11.4], tD: [0, 112], cab: [-20, 4, 0], tor: [-5, 0, 0], nD: 0, luz: 0, ojos: "cerrados" },                         // la toma
      { ms: 260, mov: "tiembla:1", fD: [10, 3, 7], tD: [0, 0], tor: [6, 0, 0], cab: [6, 0, 0], verde: .15, boca: "dientes", ojos: "apretados", relampagos: true },   // baja el frasco por el costado…
      { ms: 640, ...DETRAS_D },                                                                    // …y lo guarda
      { ms: 650, mov: "tiembla:1.5", ...SUELTA_D, mD: [3, 6.4, 8], mI: [-3, 6.4, 8], tor: [14, 0, 0], verde: .6, esc: .95, al: () => trozos(punto("torso", 0, 6, 0), 8, TELA) },
      { ms: 650, mov: "tiembla:2.2", verde: 1, esc: 1.1, tor: [0, 0, 0], cab: [-6, 0, 0], ojos: "cerrados", relampagos: false, al: () => trozos(punto("torso", 0, 6, 0), 12, TELA) },
      { ms: 420, forma: "hulk", corte: true, mov: "cae:.7", esc: .82, tor: [12, 0, 0], cab: [4, 0, 0], mI: [-10.5, 1.5, 5], mD: [10.5, 1.5, 5], pI: [0, -8], pD: [0, 8], verde: 0,
        al: () => { trozos(punto("torso", 0, 7, 0), 30, [TELA, TELA, "#2c2c28"], 34, [.4, 1]); nube(punto("torso", 0, 5, 0), 36, { radio: 8, tam: [.7, 1.5], fuerza: 22, vida: [.25, .5], colores: ["#8fd940", "#c8f08a", "#eef7dc"] }); p.golpe = .4; } },
      { ms: 430, f: 2.4, mov: "cae:.6", esc: 1, tor: [2, 0, 0], boca: "grito", mI: [-13.5, 1, 3], mD: [13.5, 1, 3] },
      { ms: 1500, mov: "tiembla:.8", f: 2.8, ...RUGE, al: () => { p.golpe = .5; } },
      // salta de un lado al otro, cada vez más alto; el piso tiembla en cada caída
      ...[[-7, 7], [7, 9], [-6, 11], [6, 13], [0, 16]].flatMap(([x, h], i) => [
        { ms: 230, mov: "agacha:.8", f: 4, lejos: .28, fs: 1, rayos: null, mI: [-12, 2, 4], mD: [12, 2, 4], cab: [4, 0, 0], tor: [8, 0, 0], pI: [0, -8], pD: [0, 8] },
        { ms: 420 + i * 45, mov: `salto:${h}`, f: 3.4, fs: 1, cad: [x, 0, 0], tor: [-4, 0, 0], mI: [-13, 21, 2], mD: [13, 21, 2], cab: [-12, 0, 0], pI: i % 2 ? [20, -14] : [-24, -16], pD: i % 2 ? [-24, 16] : [20, 14] },
      ]),
      { ms: 1100, mov: "cae:1.2", f: 5, cad: [0, -3.2, 0], sienta: .3, tor: [38, 0, 0], cab: [-30, 0, 0], mI: [-8.5, 3.4, 9.5], mD: [8.5, 3.4, 9.5], pI: [-48, -22], pD: [-48, 22],                       // golpea el piso
        al: () => { const c = punto("cadera").add(V.set(0, 0, 8)).setY(lugar().y + 1); trozos(c, 44, ["#6b6f76", "#8b8f96", "#4c5057"], 46, [.4, 1.3]); nube(c, 60, { radio: 9, tam: [.8, 1.8], fuerza: 38, sube: 5, chato: .15, vida: [.5, 1], colores: ["#dcdcd4", "#b9bab4", "#9c9e9a"] }); p.golpe = 1.2; } },
      { ms: 1100, mov: "tiembla:.8", f: 2.8, ...DE_PIE, ...RUGE, lejos: 0, fs: 1 },
      { ms: 900, mov: "respira:2", f: 2.4, tor: [4, 0, 0], cab: [0, 0, 0], mI: [-13, 1, 4], mD: [13, 1, 4], pI: [0, -8], pD: [0, 8], rayos: null },
      { ms: 330, mov: "tiembla:.5", boca: "dientes", cada: [.02, () => nube(punto("cadera", 0, 13, 5), 26, { radio: 16, tam: [.9, 2.2], vida: [.7, 1.1], fuerza: 5, sube: 5, colores: ["#f3f1e2", "#dedccb", "#c9c7b6"] })] },
      { ms: 330, forma: "fran", corte: true, ...DE_PIE, tor: [0, 0, 0], esc: 1, ...SUELTA_D, ...SUELTA_I, hollin: .3, ojos: "mareado", boca: "seria", lD: 0, lI: 0, estrellas: true,
        cada: [.03, () => nube(punto("cadera", 0, 11, 0), 6, { radio: 13, tam: [.8, 2], vida: [.4, .8], fuerza: 5, sube: 7, colores: ["#f3f1e2", "#dedccb"] })] },
      { ms: 1700, mov: "mece:3.4" },                                                                 // mareado
      { ms: 700, estrellas: false, hollin: 0, mD: [4.2, 14, 8.6], cab: [6, 0, 4], ojos: "cerrados", ...DETRAS_I, usaI: 1, cD: M2.base, cI: M2.agrega, nD: .5, nI: .75 },
      { ms: 800, mov: "respira", cab: [0, 0, 0], ojos: "abiertos", boca: "dientes", ...TIENE_D, ...TIENE_I },
    ]),

    explosion: clip([
      { ms: 1300, mov: "respira:1.5", ...SENTADO, ...PISO_I, cD: M3.base, nD: .5, hollin: .42, ...TIENE_D, fD: [7.6, 4.4, 8.4], cab: [6, 0, 0], cada: [.22, humito()] },
      { ms: 700, mov: "mece:1.5", mI: [-7.4, 14.2, 5.6], ojos: "apretados", cab: [10, -6, 4] },      // se agarra la cabeza
      { ms: 600, ojos: "abiertos", boca: "abierta", cab: [2, 8, 0], ...PISO_I, al: () => soplo(8) },
      { ms: 650, f: 3, ...DE_PIE, ...TIENE_D, ...SUELTA_I, hollin: 0, boca: "seria", cab: [0, 0, 0], al: () => nube(punto("torso", 0, 6, 0), 26, { radio: 7, tam: [.3, .7], fuerza: 14, vida: [.4, .8], colores: ["#3a3632", "#5a554f"] }) },
      { ms: 250, ...DETRAS_I, usaI: 1, cab: [4, -10, 0], cI: M3.agrega, nI: .75 },
      { ms: 650, ...TIENE_I, cab: [6, -16, 0], boca: "dientes" },                                    // vuelve a probar
      { ms: 500, ...ACERCA },
      { ms: 2000, ...VUELCA, cD: M3.forma, vc: 1.5, fs: .3, nI: 0, nD: .85, vierte: true, cada: [.016, chorro] },
      { ms: 220, mov: "tiembla:.5", vierte: false, ...TIENE_D, fI: [-10, 3, 7], tI: [0, 0], tor: [0, 0, 0], fD: [6, 2.8, 10.6], cab: [10, 12, 0], boca: "seria", cada: [.05, hierve("#ffb27a")] },
      { ms: 380, ...DETRAS_I, cada: [.05, hierve("#ffb27a")] },
      { ms: 700, mov: "tiembla:1.1", ...SUELTA_I, mI: [-6.5, 5, 6.5], lD: 1.4, luz: .5, rayos: "frasco", boca: "abierta", fD: [5.6, 3.4, 12], cada: [.035, hierve("#ffb27a")] },
      { ms: 800, mov: "tiembla:1.7", lD: 1.8, luz: .8, fD: [5.4, 4.4, 14], tor: [-6, -6, 0], cab: [-4, 14, 0], mI: [-8.5, 11, 6], cada: [.025, hierve("#ffd080")] },
      { ms: 900, mov: "tiembla:2.6", lD: 2.3, luz: 1.2, fD: [5, 5.4, 16], tor: [-10, -8, 0], boca: "dientes", lejos: .5, fs: 1.2, cada: [.015, hierve("#fff0b0")] },
      { ms: 260, fs: 2.6, rayos: null, lD: 0, luz: 0, ojos: "apretados", lejos: .95, al: () => {       // ¡bum!
        const c = punto("cabeza", 0, -1, 7), r = lugar();
        nube(c, 420, { tipo: "fuego", radio: 15, tam: [1.2, 3], vida: [.35, .7], fuerza: 60, sube: 6, colores: ["#fff0a0"] });
        trozos(c, 24, "#dff3f5", 70, [.3, .7]); fx.hongo.soltar(r); fx.destello = 1.6; p.golpe = 2.4; } },
      { ms: 2700, corte: true, oculto: true, ...SENTADO, tor: [-4, 0, 0], cab: [0, 0, 0], hollin: .75, usaD: 1, ...DETRAS_D, usaI: 0, mI: [-8.6, -1, -1.2], nD: .5, boca: "seria", cD: M3.base,
        cada: [.05, () => { p.golpe = max(p.golpe, 1.1 - anim.enPaso / 2700); }] },
      { ms: 1500, oculto: false, fs: .7, lejos: 0, ojos: "mareado", al: () => nube(punto("torso", 0, 12, 5), 220, { radio: 16, tam: [1.1, 2.6], vida: [.6, 1.4], fuerza: 7, sube: 7, colores: ["#8f908c", "#a7a8a3", "#77786f"] }), cada: [.07, humito()] },
      { ms: 1200, mov: "respira:1.5", fs: 2.6, ...TIENE_D, fD: [7.6, 4.4, 8.4], tor: [0, 0, 0], cab: [4, 10, 0], ojos: "abiertos", cada: [.09, humito("#5a534b")] },
      { ms: 900, mov: "tiembla:.7", mI: [-2.6, 10.6, 9.6], cab: [14, 0, 0], ojos: "apretados", cada: [.12, () => soplo(2, ["#6f7069", "#55564f"])] },                    // tose
      { ms: 800, mI: [-4.6, 15.6, 9.6], cab: [6, -6, 0], hollin: .5, ojos: "cerrados" },              // se limpia los anteojos
      { ms: 900, mov: "suspira", ...PISO_I, cab: [8, 0, 0], ojos: "abiertos", al: () => soplo(12) },
      { ms: 1000, mov: "respira:1.5", hollin: .42, cab: [6, 0, 0], cada: [.22, humito()] },
    ]),
  };

  const zeta = () => fx.dibujos.nota(punto("cabeza", 8, 15, 5), V.set(entre(5, 8), 6, 0), "#cfe0f5", { forma: ZETA, u: entre(.5, .75), dura: 2.1, flota: 6 });
  const polvillo = () => nube(libro.huesos.lomo.localToWorld(new THREE.Vector3(0, 1, -2)), 16, { radio: 5, tam: [.3, .7], vida: [.5, 1], fuerza: 9, sube: 5, colores: ["#e9dfc8", "#cfc4ab"] });
  CLIPS.dormido = clip([
    { ms: 1700, mov: "respira", ...SENTADO, usaD: 0, usaI: 0, lD: 0, lI: 0, mI: [-6, 5, 7], mD: [6, 5, 7], ...LEE },                     // estudia
    { ms: 800, mov: "", pasa: true, cab: [14, 6, 0] },
    { ms: 1500, mov: "respira", pasa: false, cab: [12, 0, 0] },
    { ms: 700, mov: "", f: 2.4, lee: 0, leeI: 0, mI: [-11, 11, 6], cab: [6, 0, 0] },                                                    // se acomoda los anteojos
    { ms: 700, mI: [-6.9, 14.6, 7.4], cab: [2, -4, 0] },
    { ms: 420, mI: [-12, 10, 5], cab: [8, 0, 0] },
    { ms: 1100, mov: "respira", ...LEE },
    { ms: 1600, mov: "", f: 1.5, lee: 0, cab: [-20, 4, 4], tor: [-6, 0, 0], ojos: "cerrados", boca: "abierta" },                          // bosteza
    { ms: 900, mov: "respira", f: 1.8, ...LEE },
    { ms: 1500, f: .7, lee: 0, cab: [24, -4, 7], tor: [12, 0, 4], pL: [0, 7.6, 10.6], rL: [54, 0], ojos: "cerrados" },                     // cabecea…
    { ms: 420, mov: "salto:1.6", f: 5, cab: [-14, 0, 0], tor: [-8, 0, 0], pL: [0, 11, 11], rL: [30, 0], pI: [-96, -14], pD: [-96, 14], ojos: "abiertos", boca: "dientes", al: () => { p.golpe = .15; } },   // …y se despierta de golpe
    { ms: 550, mov: "", f: 2.6, ...SENTADO, ...LEE, lee: 0, cab: [2, -26, 0] },                                                         // mira si lo vieron
    { ms: 650, cab: [2, 24, 0] },
    { ms: 700, pasa: true, cab: [14, 4, 0] },
    { ms: 1200, mov: "respira", pasa: false, lee: 1, cab: [14, 0, 0] },
    { ms: 1200, f: .8, lee: 0, cab: [28, 4, -6], tor: [14, 0, -3], pL: [0, 7.6, 10.6], rL: [54, 0], ojos: "cerrados" },
    { ms: 480, f: 3.4, ...LEE, cab: [8, 0, 0] },
    { ms: 1700, mov: "suspira", f: .7, lee: 0, cab: [8, 0, -10], tor: [24, 0, -4], pL: [0, 7.6, 11.4], rL: [62, 0], cierra: [14], ojos: "cerrados" },
    { ms: 420, mov: "", f: 3.6, cab: [-13, 4, -24], tor: [37, 0, -5], pL: [0, 7, 11.8], rL: [72, 0], cierra: [8], al: polvillo },              // cae sobre las hojas
    { ms: 5600, mov: "respira:2.4", f: 1.4, fs: 1.4, ronca: 1, cada: [1.1, zeta] },
    { ms: 480, mov: "", f: 3, fs: 3, ronca: 0, cab: [2, 0, 3], tor: [10, 0, 0], pL: [0, 7.6, 11], rL: [58, 0], cierra: [18], ojos: "abiertos", boca: "seria" },
    { ms: 1200, mov: "respira", f: 1.7, ...LEE },
  ]);

  p.animaciones = Object.fromEntries(Object.entries(CLIPS).map(([n, c]) => [n, c.dura]));
  p.animar = n => { nombre = n; p.rumbo = n === "dormido" ? -.12 : .38; agita = 0; cohetes.length = 0; fx.hongo.t = 99; anim.poner(CLIPS[n], {}); };
  p.sacudir = () => { if (nombre !== "espera") p.animar("espera"); agita = 1.3; };
  p.saltar = () => { if (nombre !== "espera") p.animar("espera"); if (!anim.y) { anim.g = 170; anim.vy = 55; anim.y = .01; anim.aplasta.v[0] = 2.2; } };
  p.anim = anim;
  p.animar("espera");
  colores[0].set(VIOLETA); colores[1].set(MEZCLAS.invento.agrega);

  // ───────────── cada cuadro ─────────────
  const raizQ = new THREE.Quaternion(), luzColor = new THREE.Color(), CLARO = new THREE.Color("#ffd890");
  const aterriza = () => {
    if (cuerpo() === p) return polvo();
    const c = h.huesos.cadera.getWorldPosition(new THREE.Vector3()).setY(lugar().y + 1); p.golpe = .7;
    trozos(c, 14, ["#6b6f76", "#8b8f96", "#4c5057"], 34, [.3, .9]); nube(c, 26, { radio: 7, tam: [.6, 1.4], vida: [.3, .65], fuerza: 30, sube: 3, chato: .1, colores: ["#dcdcd4", "#b9bab4", "#9c9e9a"] });
  };
  p.tic = (dt, mira = [0, 0]) => {
    dt = min(dt, .05); t += dt;
    const r = anim.avanzar(dt, { aterriza }), pose = anim.paso.pose, es = nombre === "espera", c = cuerpo(), m = c === h ? h.medidas : MEDIDAS;
    p.raiz.visible = c === p && !pose.oculto; h.raiz.visible = c === h; p.lejos = r.lejos[0];
    // en la espera sigue el mouse con la mirada, revuelve el frasco cada tanto y se lo puede sacudir
    agita = max(0, agita - dt);
    const ciclo = t % 6.5, revuelve = es ? suave(3.6, 4, ciclo) * suave(5.6, 5.1, ciclo) : 0, fuerte = suave(0, .25, agita), vuelo = es ? min(1, anim.y / 4) : 0;
    const v = mirada.paso(es ? [mira[0] * 24, -mira[1] * 11] : [0, 0], dt);
    r.fD = [r.fD[0] + sin(t * 7.5) * .55 * revuelve + sin(t * 23) * 1.6 * fuerte, r.fD[1] + cos(t * 19) * .9 * fuerte + vuelo * 4, r.fD[2] + cos(t * 7.5) * .55 * revuelve + cos(t * 21) * 1.2 * fuerte];
    r.tD = [r.tD[0] + sin(t * 7.5) * 4 * revuelve + sin(t * 23) * 14 * fuerte, r.tD[1] + cos(t * 7.5) * 4 * revuelve];
    r.mI = [r.mI[0] - vuelo * 3, r.mI[1] + vuelo * 11, r.mI[2] + vuelo * 2];
    r.cab = [r.cab[0] + v[1] + revuelve * 9, r.cab[1] + v[0] * .8 + revuelve * 13, r.cab[2] - revuelve * 3];

    const base = (c === h ? 1.12 : 1) * r.esc[0], e = r.e;
    c.raiz.position.set(r.tiembla[0], r.y + r.tiembla[1], r.tiembla[2]);
    c.raiz.scale.set(base * (1 - e * .45), base * (1 + e), base * (1 - e * .45));
    c.posar({ cadera: [0, 0, sin(t * 1.2) * .8 + sin(t * 3.6) * r.mece * .8], torso: [r.tor[0], r.tor[1] + v[0] * .15, r.tor[2]], cabeza: r.cab, piernaI: [r.pI[0] - vuelo * 24, 0, r.pI[1] - vuelo * 8], piernaD: [r.pD[0] + vuelo * 20, 0, r.pD[1] + vuelo * 8] });
    c.huesos.cadera.position.set(r.cad[0], m.cadera + r.cad[1], r.cad[2]);
    c.huesos.torso.scale.set(1 + r.resp * .008, 1 + r.resp * .012, 1 + r.resp * .014);
    if (r.lee[0] > .01) c.huesos.cabeza.rotation.y += sin(t * 2.6) * .1 * r.lee[0];
    const L = llevarLibro(libro, r, pose, anim.enPaso / anim.paso.ms, t);
    if (r.libro[0] > .01) { p.raiz.updateMatrixWorld(true); const T = p.huesos.torso; r.mI = mezcla(r.mI, T.worldToLocal(L.I).toArray(), max(0, min(1, r.leeI[0]))); r.mD = mezcla(r.mD, T.worldToLocal(L.D).toArray(), max(0, min(1, r.leeD[0]))); }
    // brazos: la palma va a su lugar libre o al frasco
    const palma = (libre, f, usa, lado) => mezcla(libre, agarre(f, m, lado, m.agarre), max(0, min(1, usa)));
    alcanzar(c.huesos.brazoD, c.huesos.manoD, palma(r.mD, r.fD, r.usaD[0], 1), m, 1);
    alcanzar(c.huesos.brazoI, c.huesos.manoI, palma(r.mI, r.fI, r.usaI[0], -1), m, -1);
    c.raiz.updateMatrixWorld(true);
    if (c === p) {                                             // los frascos van derechos salvo que la pose los incline
      p.raiz.getWorldQuaternion(raizQ);
      for (const [n, f, giro, lleno, mano] of [["frasco", r.fD, r.tD, r.lD[0], "manoD"], ["frasco2", r.fI, r.tI, r.lI[0], "manoI"]]) {
        const b = p.huesos[n], M = p.huesos[mano];
        b.position.copy(M.worldToLocal(p.huesos.torso.localToWorld(V.set(...f))));
        b.quaternion.copy(M.getWorldQuaternion(Q).invert()).multiply(raizQ).multiply(Q.setFromEuler(E.set(giro[0] * RAD, 0, giro[1] * RAD)));
        b.scale.setScalar(max(.02, lleno)); b.visible = lleno > .06;
      }
      p.raiz.updateMatrixWorld(true);
    }

    parpadeo -= dt; if (parpadeo < -.12) parpadeo = 1.6 + random() * 3;
    if (c === p) p.cara({ ojos: fuerte > .6 ? "apretados" : pose.ojos === "abiertos" && parpadeo < 0 ? "cerrados" : pose.ojos, boca: pose.boca });
    else h.cara({ boca: pose.boca === "grito" ? "grito" : "dientes" });
    p.tinte(r.verde[0], r.hollin[0]);

    // física: líquidos, partes flexibles, burbujas que salen del frasco y gotas si se lo sacude mucho
    p.liquidos.forEach((L, i) => {
      colores[i].lerp(meta.set(i ? pose.cI : pose.cD), 1 - exp(-dt * anim.paso.vc)); L.color.copy(colores[i]);
      L.fraccion = max(0, min(1, i ? r.nI[0] : r.nD[0])); L.brillo = i ? 0 : r.luz[0];
      L.agregado = colores[1]; L.vetas = (L.vetas || 0) + ((!i && pose.vierte && anim.enPaso > 450 ? .5 : 0) - (L.vetas || 0)) * (1 - exp(-dt * 5));
      if (c === p) L.paso(dt);
    });
    for (const f of c.flexibles) f.paso(dt);
    // sentado, el guardapolvo se junta contra el piso
    (c === p ? p.uTela : h.uTela).value.y += r.sienta[0] * 2.6;
    if (c === p && r.lD[0] > .7 && r.nD[0] > .2) {
      burbuja -= dt * (1 + p.liquidos[0].energia * 5);
      if (burbuja < 0) { burbuja = entre(.5, 1.1); pt.soltar("burbuja", punto("frasco", entre(-.7, .7), 4.2, entre(-.7, .7)), V.set(entre(-1, 1), 5, entre(-1, 1)), entre(.28, .73), "#" + meta.copy(colores[0]).lerp(new THREE.Color("#ffffff"), .7).getHexString(), entre(1, 1.9)); }
    }
    goteo -= dt;
    if (es && goteo < 0 && p.liquidos[0].inclinacion() > .95) {
      goteo = .045; const [sx, sz] = p.liquidos[0].r.x;
      pt.soltar("gota", punto("frasco", 0, 4.2, 0), V.set(-sx * 14 + entre(-7, 7), entre(22, 40), -sz * 14 + entre(-7, 7)), entre(.3, .62), VIOLETA, entre(1.6, 2.6));
    }
    volar(dt);

    const cabeza = punto("cabeza", 0, 9, 0), frasco = p.huesos.frasco.getWorldPosition(new THREE.Vector3());
    fx.paso(dt, {
      rayos: pose.rayos === "frasco" ? { pos: frasco.clone().add(V.set(0, 1.5, 2)), radio: 5.5 * max(1, r.lD[0]), desde: 25, hasta: 155, n: 6 } : pose.rayos === "cabeza" ? { pos: cabeza.clone().add(V.set(0, -1, 2)), radio: 14.5, desde: 28, hasta: 152, n: 7 } : null,
      relampagos: pose.relampagos ? punto("torso", 0, 11, 0) : null,
      estrellas: pose.estrellas ? punto("cabeza", 0, 21, 0) : null,
    });
    fx.destello = max(0, (fx.destello || 0) - dt * 3.5);
    fx.brillar(fx.destello > .01 ? cabeza.add(V.set(3, 0, 14)) : frasco.add(V.set(0, 4, 5)), max(r.luz[0], fx.destello * 9), fx.destello > .01 ? CLARO : luzColor.copy(colores[0]).lerp(CLARO, .5));
    p.golpe *= exp(-dt * 6);
  };
}
