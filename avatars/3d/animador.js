// Reproduce animaciones por pasos. Cada paso dice cuánto dura y qué cambia de la pose; lo que no nombra queda como
// estaba. Los pasos no se interpolan: son metas, y unos resortes llevan el cuerpo hasta ahí. Por eso nada salta, los
// movimientos tienen peso y el bucle siempre cierra (después del último paso, la meta vuelve a ser la del primero).
import * as THREE from "three";
import { Resorte } from "./fisica.js";

const { min, max, sin, cos, acos, sqrt, exp, PI, random } = Math;
const RAD = PI / 180;

// Canales de la pose. Las manos y los frascos se ubican en el espacio del torso (y = 0 en la cadera, z hacia adelante);
// los giros van en grados. usaD/usaI: 1 = la mano agarra su frasco, 0 = va a mD/mI.
export const REPOSO = {
  cad: [0, 0, 0], tor: [0, 0, 0], cab: [0, 0, 0], pI: [0, 0], pD: [0, 0], esc: [1], sienta: [0],
  mI: [-7.3, .3, .8], mD: [7.3, .3, .8], fD: [7.4, 2.8, 8.5], tD: [0, 0], fI: [-7.4, 2.8, 8.5], tI: [0, 0],
};
// estos no rebotan: tamaño del frasco (0 = guardado), cuánto líquido tiene, tinte verde, hollín, brillo y cuánto se aleja la cámara
export const SUAVES = { usaD: [1], usaI: [0], lD: [1], lI: [0], nD: [.7], nI: [.7], verde: [0], hollin: [0], luz: [0], lejos: [0] };
export const CARA = { ojos: "abiertos", boca: "seria", cD: "#7d17a6", cI: "#1f7fd8", forma: "fran", rayos: null, relampagos: false, estrellas: false, vierte: false, oculto: false };

const plano = o => Object.values(o).flat();
function abrir(o, x) { const r = {}; let i = 0; for (const [k, v] of Object.entries(o)) { r[k] = x.slice(i, i + v.length); i += v.length; } return r; }

// Completa cada paso con lo que arrastra de los anteriores.
// canales: { reposo, suaves, cara } propios del personaje, que se suman a los comunes.
export function clip(pasos, { reposo, suaves, cara } = {}) {
  const R = { ...REPOSO, ...reposo }, S = { ...SUAVES, ...suaves };
  let pose = { ...R, ...S, ...CARA, ...cara }, t = 0;
  const listos = pasos.map(p => {
    pose = { ...pose }; for (const k of Object.keys(pose)) if (k in p) pose[k] = p[k];
    const { ms, mov = "", f = 2.7, fs = 2.6, vc = 7, al, cada, corte = false } = p, [nombre, fuerza] = mov.split(":");
    const r = { ms, inicio: t, f, fs, vc, al, cada, corte, mov: nombre, fuerza: fuerza ? +fuerza : 1, pose, cuerpo: plano(Object.fromEntries(Object.keys(R).map(k => [k, pose[k]]))), suaves: plano(Object.fromEntries(Object.keys(S).map(k => [k, pose[k]]))) };
    t += ms; return r;
  });
  return { pasos: listos, dura: t };
}

export class Animador {
  constructor({ reposo, suaves } = {}) {
    this.R = { ...REPOSO, ...reposo }; this.S = { ...SUAVES, ...suaves };
    const a = plano(this.R), b = plano(this.S);
    this.cuerpo = new Resorte(a.length, 2.7, .72); this.cuerpo.x = [...a];
    this.suaves = new Resorte(b.length, 2.6, 1); this.suaves.x = [...b];
    this.aplasta = new Resorte(1, 3.4, .22);
    this.y = 0; this.vy = 0; this.g = 170; this.t = 0; this.fase = {};
  }
  poner(c, x) { this.clip = c; this.i = -1; this.enPaso = 0; this.entrar(0, x); }
  entrar(i, x) {
    this.i = i; const p = this.paso = this.clip.pasos[i];
    this.proximo = 0;
    if (p.corte) { this.cuerpo.x = [...p.cuerpo]; this.cuerpo.v.fill(0); }   // cambio de cuerpo: arranca directo en la pose
    if (p.mov === "salto") { const T = p.ms / 1000; this.g = 8 * p.fuerza / T ** 2; this.vy = 4 * p.fuerza / T; this.y = max(this.y, .01); this.aplasta.v[0] = 2.2; }
    if (p.mov === "cae") this.aplasta.v[0] = -2.6 * p.fuerza;
    p.al?.(x);
  }
  // x: lo que reciben los eventos de cada paso (al: al empezar · cada: [segundos, función], mientras dura)
  avanzar(dt, x) {
    this.t += dt; this.enPaso += dt * 1000;
    while (this.enPaso >= this.paso.ms) { this.enPaso -= this.paso.ms; this.entrar((this.i + 1) % this.clip.pasos.length, x); }
    const p = this.paso;
    if (p.cada) { this.proximo -= dt; while (this.proximo <= 0) { this.proximo += p.cada[0]; p.cada[1](x); } }
    this.cuerpo.w = p.f * 2 * PI; this.cuerpo.c = 2 * .72 * this.cuerpo.w;
    this.suaves.w = p.fs * 2 * PI; this.suaves.c = 2 * this.suaves.w;   // fs: qué tan rápido se vacía o se llena un frasco
    if (this.y > 0) { this.vy -= this.g * dt; this.y += this.vy * dt; if (this.y <= 0) { this.aplasta.v[0] = max(-3.2, this.vy * .05); this.y = this.vy = 0; x.aterriza?.(); } }
    const r = { ...abrir(this.R, this.cuerpo.paso(p.cuerpo, dt)), ...abrir(this.S, this.suaves.paso(p.suaves, dt)) }, t = this.t, k = p.fuerza;
    r.e = this.aplasta.paso([p.mov === "agacha" ? -.1 * k : 0], dt)[0]; r.y = this.y;
    // los gestos que se suman a la pose entran y salen de a poco
    for (const n of ["respira", "suspira", "tiembla", "mece", "camina"]) this.fase[n] = (this.fase[n] || 0) + ((p.mov === n ? k : 0) - (this.fase[n] || 0)) * (1 - exp(-dt * 9));
    const { suspira, tiembla, mece } = this.fase, resp = 1 + this.fase.respira * .6;
    r.resp = sin(t * 2.4) * resp;
    r.tor = [r.tor[0] + r.resp * .7 + sin(t * 3) * suspira * 1.5, r.tor[1], r.tor[2] + sin(t * 3.6) * mece * 1.6];
    r.cab = [r.cab[0] - r.resp * .9 - suspira * 3, r.cab[1], r.cab[2] + sin(t * 1.2) * -1.2 + sin(t * 3.6 - .5) * mece * 2];
    r.tiembla = [sin(t * 71) * tiembla * .22, sin(t * 83 + 1) * tiembla * .1, sin(t * 64 + 2) * tiembla * .16];
    r.mece = mece; r.camina = this.fase.camina;
    return r;
  }
}

// ───────────────────────── brazos ─────────────────────────
const ABAJO = new THREE.Vector3(0, -1, 0), D = new THREE.Vector3(), P = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), Q = new THREE.Quaternion();
// Dobla el brazo para que la mano llegue a "meta" (en el espacio del torso). Si no alcanza, la manga se estira.
// m: { hombro, a: largo del brazo, b: del codo a la palma }
export function alcanzar(brazo, mano, meta, m, lado) {
  D.set(meta[0] - lado * m.hombro[0], meta[1] - m.hombro[1], meta[2] - m.hombro[2]);
  const largo = max(D.length(), Math.abs(m.a - m.b) + .6); D.normalize();
  let s = 1;
  if (largo >= m.a + m.b - .02) { s = min(2.2, (largo - m.b) / m.a); U.copy(D); F.copy(D); }
  else {
    const ang = acos((m.a ** 2 + largo ** 2 - m.b ** 2) / (2 * m.a * largo));
    P.set(lado * .7, -.5, -.6); P.addScaledVector(D, -P.dot(D)).normalize();   // el codo se dobla hacia afuera, abajo y atrás
    U.copy(D).multiplyScalar(cos(ang)).addScaledVector(P, sin(ang));
    F.copy(D).multiplyScalar(largo).addScaledVector(U, -m.a).normalize();
  }
  brazo.quaternion.setFromUnitVectors(ABAJO, U); brazo.scale.set(1, s, 1);
  mano.quaternion.setFromUnitVectors(ABAJO, F).premultiply(Q.copy(brazo.quaternion).invert()); mano.scale.set(1, 1 / s, 1);
}
// dónde va la palma para sostener un frasco: a un costado, del lado del hombro
export function agarre(f, m, lado, dist = 4) {
  D.set(lado * m.hombro[0] - f[0], m.hombro[1] - f[1], m.hombro[2] - f[2]).normalize();
  return [f[0] + D.x * dist, f[1] + D.y * dist, f[2] + D.z * dist];
}
export const mezcla = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
export { RAD, sqrt, random };
