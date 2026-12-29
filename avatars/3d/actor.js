// Lo que hace que un personaje de cuerpo.js se mueva: reproduce sus clips, respira, pestañea, lleva las manos a donde
// diga la pose y mueve lo flexible. Lo propio de cada uno (la guitarra, la moto, el dino) va en "cuadro".
import * as THREE from "three";
import { Resorte } from "./fisica.js";
import { Animador, alcanzar } from "./animador.js";
import { Efectos } from "./efectos.js";
import { MEDIDAS } from "./cuerpo.js";

const { min, max, sin, random } = Math, RAD = Math.PI / 180;

// Canales que tienen los tres, además de los de animador.js: dónde está parado dentro de su lugar, giro del cuerpo
// entero y rodillas (en grados), y cuánto mira hacia el 1.º del podio (0 a 1).
export const CUERPO = { lug: [0, 0, 0], gira: [0], kI: [0], kD: [0], gana: [0] };

// Las partículas que usan todos. p: el personaje · pt: las partículas, que son compartidas
const entre = (a, b) => a + random() * (b - a), alguno = l => Array.isArray(l) ? l[Math.floor(random() * l.length)] : l;
export { entre, alguno };
export function taller(p, pt) {
  const V = new THREE.Vector3(), W = new THREE.Vector3(), Z = new THREE.Vector3(), { cos, sqrt, PI } = Math;
  const punto = (hueso, x = 0, y = 0, z = 0, de = p) => de.huesos[hueso].localToWorld(new THREE.Vector3(x, y, z));
  const pies = () => { const v = p.raiz.getWorldPosition(new THREE.Vector3()); v.y -= p.anim.y; return v; };
  const nube = (c, n, { radio = 3, tam = [.8, 2], vida = [.5, 1.1], fuerza = 14, sube = 6, colores = ["#c9c9c4", "#a9aaa6"], tipo = "humo", chato = 1 } = {}) => {
    for (let i = 0; i < n; i++) {
      const a = random() * PI * 2, y = random() * 2 - 1, r = sqrt(1 - y * y); V.set(cos(a) * r, y * chato, sin(a) * r);
      pt.soltar(tipo, W.copy(c).addScaledVector(V, radio * random() ** .4), Z.copy(V).multiplyScalar(fuerza * entre(.5, 1.2)).setY(V.y * fuerza + sube), entre(...tam), alguno(colores), entre(...vida));
    }
  };
  const trozos = (c, n, color, fuerza = 26, tam = [.3, .75]) => { for (let i = 0; i < n; i++) { const a = random() * PI * 2; pt.soltar("trozo", W.copy(c).add(V.set(cos(a) * 2, entre(-1, 1), sin(a) * 2)), Z.set(cos(a) * fuerza * entre(.4, 1), entre(12, 34), sin(a) * fuerza * entre(.4, 1)), entre(...tam), alguno(color), entre(.8, 1.4)); } };
  const polvo = (n = 10) => nube(pies().add(V.set(0, .8, 0)), n, { radio: 4, tam: [.4, .9], vida: [.3, .6], fuerza: 16, sube: 2, chato: .1, colores: ["#8b8f96", "#a5a9b0"] });
  const soplo = (n, colores = ["#dfe3e6", "#c3c7cb"], fuerza = 1) => { const b = punto("cabeza", 0, 2.4, 9), d = punto("cabeza", 0, 1.6, 19).sub(b); for (let i = 0; i < n; i++) pt.soltar("humo", W.copy(b), V.set(entre(-2, 2), entre(-1, 2), 0).addScaledVector(d, entre(1, 2.2) * fuerza), entre(.35, .8), alguno(colores), entre(.35, .7)); };
  // un hilo de líquido de a hasta b, con la parábola justa; T: cuánto tarda en caer
  const chorro = (a, b, color, T = .22, r = .42) => { const v = b.clone().sub(a).divideScalar(T).add(Z.set(0, 85 * T, 0)); for (let i = 0; i < 4; i++) { const q = i / 4 / 60; pt.soltar("chorro", W.copy(a).addScaledVector(v, q).add(V.set(entre(-.15, .15), 0, entre(-.15, .15))), Z.copy(v).add(V.set(0, -170 * q, 0)), entre(r * .85, r * 1.15), color, T - q); } };
  return { punto, pies, nube, trozos, polvo, soplo, chorro };
}

// clips: { nombre: clip(…) } · rumbos: { nombre: hacia dónde mira en el podio, en radianes } · canales: ver clip()
// espejan: animaciones que en el 3.º se dan vuelta para mirar al ganador · espejos: { nombre: clip } que las reemplaza ahí · antes(r, dt, pose, t): ubica los objetos y corrige las manos,
// con el cuerpo ya en su pose · cuadro(…): lo que va después; puede devolver los rayos o estrellas de efectos.js · dibujos: si usa notas y ondas
export function actuar(p, { clips, rumbos = {}, espejan = [], espejos = {}, canales, antes, cuadro, particulas, dibujos = false }) {
  const anim = p.anim = new Animador(canales), fx = p.efectos = new Efectos({ hongo: false, dibujos }), mirada = new Resorte(2, 1.2, .8), CERO = [0, 0, 0];
  let nombre = "espera", parpadeo = 1 + random() * 2;
  p.particulas = particulas; p.golpe = 0; p.lejos = 0; p.rumbo = 0; p.lado = 1;                  // lado: 1 si el ganador le queda a la izquierda (2.º), -1 si a la derecha (3.º)
  p.animaciones = Object.fromEntries(Object.entries(clips).map(([n, c]) => [n, c.dura]));
  p.animar = n => { nombre = n; p.rumbo = (rumbos[n] ?? .38) * (espejan.includes(n) ? p.lado : 1); fx.limpiar(); anim.poner(p.lado < 0 && espejos[n] || clips[n], p); p.asentar(); };
  p.saltar = () => { if (!anim.y) { anim.g = 170; anim.vy = 55; anim.y = .01; anim.aplasta.v[0] = 2.2; } };
  p.asentar = () => { anim.cuerpo.x = [...anim.paso.cuerpo]; anim.cuerpo.v.fill(0); anim.suaves.x = [...anim.paso.suaves]; };   // directo a la pose
  p.tic = (dt, mira = [0, 0]) => {
    dt = min(dt, .05);
    const r = anim.avanzar(dt, p), pose = anim.paso.pose, e = r.e, t = anim.t, H = p.huesos;
    const v = mirada.paso(nombre === "espera" ? [mira[0] * 24, -mira[1] * 11] : [0, 0], dt);
    p.lejos = r.lejos[0];
    const pasos = sin(t * 12) * r.camina, gana = r.gana[0] * p.lado;
    p.raiz.position.set(r.lug[0] + r.tiembla[0], r.lug[1] + r.y + r.tiembla[1] + Math.abs(pasos) * .7, r.lug[2] + r.tiembla[2]);
    p.raiz.rotation.y = (r.gira?.[0] || 0) * RAD;
    p.raiz.scale.set(r.esc[0] * (1 - e * .45), r.esc[0] * (1 + e), r.esc[0] * (1 - e * .45));
    p.posar({ ...pose.huesos, cadera: r.rCad || CERO, torso: [r.tor[0], r.tor[1] + v[0] * .15 + gana * 13, r.tor[2]], cabeza: [r.cab[0] + v[1], r.cab[1] + v[0] * .8 + gana * 25, r.cab[2]], piernaI: [r.pI[0] + pasos * 30, 0, r.pI[1]], piernaD: [r.pD[0] - pasos * 30, 0, r.pD[1]], rodillaI: [r.kI[0] + max(0, pasos) * 30, 0, 0], rodillaD: [r.kD[0] + max(0, -pasos) * 30, 0, 0] });
    H.cadera.position.set(r.cad[0], MEDIDAS.cadera + r.cad[1], r.cad[2]);
    H.torso.scale.set(1 + r.resp * .008, 1 + r.resp * .012, 1 + r.resp * .014);
    antes?.(r, dt, pose, t);
    alcanzar(H.brazoD, H.manoD, r.mD, MEDIDAS, 1); alcanzar(H.brazoI, H.manoI, r.mI, MEDIDAS, -1);
    parpadeo -= dt; if (parpadeo < -.12) parpadeo = 1.6 + random() * 3;
    p.cara({ ojos: pose.ojos === "abiertos" && parpadeo < 0 ? "cerrados" : pose.ojos, boca: pose.boca });
    p.uTinte.value.y = max(0, min(1, r.hollin[0]));
    p.raiz.updateMatrixWorld(true);
    const luces = cuadro?.(r, dt, pose, t);
    p.raiz.updateMatrixWorld(true);
    for (const f of p.flexibles) f.paso(dt);
    fx.paso(dt, luces || {});
    p.golpe *= Math.exp(-dt * 6);
  };
  p.animar("espera"); p.asentar();
  return p;
}
export const lento = (t, f, a) => sin(t * f) * a;
