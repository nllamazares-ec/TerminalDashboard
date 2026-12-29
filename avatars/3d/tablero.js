// Lo que usan las páginas: el podio de index.html y el personaje grande de perfil.html, en 3D.
// Las dos funciones son asíncronas y fallan si el equipo no puede (sin WebGL, sin modelos.bin…): la página muestra el 2D.
// Si el problema aparece después, avisan una sola vez con alFallar(motivo) y se cierran solas.
import { escena, girar, THREE } from "./motor.js";
import { ahorrar } from "./formas.js";
import { montar } from "./voxel.js";
import { leerModelos } from "./modelos.js";
import { Particulas } from "./fisica.js";
import { ELENCO } from "./elenco.js";
import { crearPodio, LUGARES } from "./podio.js";

const { sin, cos, abs, max, min, tan, PI } = Math;
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;   // sin movimiento: una pose fija, que igual se puede girar

// Los personajes se nombran por su carpeta de sprites (ver AVATARES en players.js).
export const hay3D = id => Object.hasOwn(ELENCO, id);

// ───────────────────────── lo común ─────────────────────────
// La escena, las partículas y los personajes, que se arman recién cuando hacen falta.
async function preparar(caja, encuadre, alFallar) {
  // el mismo ?v= con el que se pidió este archivo, para no mezclar modelos viejos con código nuevo
  const modelos = await leerModelos(new URL("modelos.bin" + new URL(import.meta.url).search, import.meta.url));
  const e = escena(caja, encuadre), particulas = new Particulas(2600), P = {}, vigilar = vigilante(e);
  e.scene.add(particulas.malla, e.sol.target);
  let cerrada = false;
  const fallar = motivo => { if (cerrada) return; cerrada = true; e.cerrar(); alFallar(motivo); };
  e.renderer.domElement.addEventListener("webglcontextlost", () => fallar("se perdió el contexto gráfico"));
  const traer = id => P[id] ||= (() => {
    ahorrar(true);                                             // la forma ya está calculada en modelos.bin
    const p = ELENCO[id](particulas), voxs = Object.entries(p.cuerpos).map(([n, c]) => montar(c, modelos[n]));
    p.grupo = new THREE.Group(); p.grupo.add(...Object.values(p.cuerpos).map(c => c.raiz));
    e.scene.add(p.grupo, p.efectos.grupo);
    p.cubitos = () => { for (const x of voxs) x.actualizar(); };
    return p;
  })();
  const s = {
    e, particulas, traer, activos: [], avanzar: null, encuadrar: null,
    // deja a la vista solo a estos, sin restos de lo que había
    mostrar(ids) {
      s.activos = ids.map(traer);
      for (const p of Object.values(P)) p.grupo.visible = p.efectos.grupo.visible = s.activos.includes(p);
      for (const o of particulas.lista) o.vida = 0;
    },
    asentar() { if (quieto) for (let i = 0; i < 45; i++) s.avanzar(1 / 60); s.nuevo = true; },   // que la pose se acomode antes de quedar fija
  };
  let angulo = null;
  const paso = (ahora, ms) => {
    if (vigilar(ahora) === false) { fallar("el equipo es muy lento"); return false; }
    const dt = ms / 1000, a = s.giro.paso(dt);
    if (quieto && a === angulo && !s.nuevo) return false;
    angulo = a; s.nuevo = false;
    if (!quieto) s.avanzar(dt);
    s.encuadrar(a);
    for (const p of s.activos) p.cubitos();
  };
  e.alTic = (ahora, ms) => { try { return paso(ahora, ms); } catch (x) { console.error(x); fallar(x.message); return false; } };
  return s;
}

// Si no llega a 28 FPS baja la calidad, y si ni así llega a 15 devuelve false. Mira de a segundo y medio, y tienen que
// ser tres seguidos: abrir otra página o compilar los materiales traba un rato a cualquiera.
function vigilante(e) {
  let nivel = 0, malos = 0, cuadros = 0, desde = 0, antes = 0;
  const empezar = ahora => { cuadros = 0; desde = ahora; };
  return ahora => {
    if (quieto) return;
    if (ahora - antes > 900) { empezar(ahora); malos = 0; }      // estuvo detenida (otra pestaña, fuera de la vista)
    antes = ahora; cuadros++;
    if (ahora - desde < 1500) return;
    const fps = (cuadros - 1) * 1000 / (ahora - desde);
    empezar(ahora); cuadros = 1;
    malos = fps < (nivel < 2 ? 28 : 15) ? malos + 1 : 0;
    if (malos < 3) return;
    malos = 0;
    if (nivel === 2) return false;
    e.calidad(nivel = fps < 10 ? 2 : nivel + 1);
  };
}
const sacudon = activos => (Math.random() - .5) * max(0, ...activos.map(p => p.golpe)) * 1.6;

// ───────────────────────── podio ─────────────────────────
// La primera vez caen a su lugar y rebotan, en el orden de ORDEN_ENTRADA de avatars/engine.js.
const ENTRADA = { 3: 0, 2: .25, 1: .5, 4: .8 }, CAIDA = 58, TARDA = .5;
const caida = t => {                                           // alto a los t segundos de empezar a caer
  if (t < TARDA) return CAIDA * (1 - (t / TARDA) ** 2);
  t -= TARDA;
  for (const [dura, alto] of [[.24, 3.6], [.13, 1]]) { if (t < dura) return alto * 4 * (t / dura) * (1 - t / dura); t -= dura; }
  return 0;
};

// mostrar([1.º, 2.º, 3.º, 4.º], { entrada }): cada uno es un personaje, o null si no hay nadie.
// alMover({ 1: x, 2: x, 3: x, 4: x }): dónde quedó cada lugar a lo ancho (0 a 1), para poner los nombres abajo.
export async function podio3D(caja, { alFallar = () => {}, alMover = () => {} } = {}) {
  const s = await preparar(caja, {}, alFallar), { e, particulas } = s, podio = crearPodio(), TAN = tan(e.camera.fov * PI / 360), V = new THREE.Vector3();
  e.scene.add(podio.grupo); particulas.piso = podio.piso;
  Object.assign(e.sol.shadow.camera, { left: -150, right: 150, top: 110, bottom: -70, far: 330 }); e.sol.shadow.camera.updateProjectionMatrix();
  e.sol.position.y += 20; e.sol.target.position.set(0, 20, 0);
  s.giro = girar(e.renderer.domElement, { tope: .87 });
  e.camera.far = 1200; e.camera.updateProjectionMatrix();       // en un cuadro angosto se aleja mucho
  let reloj = 0, puestos = [], donde = [], ancho = 0;
  s.avanzar = dt => {
    podio.tic(reloj += dt);
    for (const { p, x, y, lugar } of puestos) {
      if (p.cae !== null) {
        const t = (p.cae += dt) - ENTRADA[lugar];
        p.grupo.visible = p.efectos.grupo.visible = t > 0;
        p.grupo.position.set(x, y + caida(max(0, t)), 0); p.grupo.updateMatrixWorld(true);
        if (t > 1) p.cae = null; else if (t <= 0) continue;
      }
      p.tic(dt);
    }
    particulas.paso(dt);
  };
  s.encuadrar = angulo => {                                    // se gira la cámara alrededor del podio
    const lejos = max(0, ...s.activos.map(p => p.lejos || 0)), a = -angulo;
    const d = max(141 / TAN, 268 / (TAN * e.camera.aspect)) / 2 * (1 + lejos * .06 + abs(sin(a)) * .3);
    const mirar = k => { e.camera.position.set(sin(a) * d + k, 78 + k, cos(a) * d); e.camera.lookAt(0, 54, 0); e.camera.updateMatrixWorld(); };
    mirar(0);
    const xs = [1, 2, 3, 4].map(l => (V.set(LUGARES[l][0], 0, 16).project(e.camera).x + 1) / 2);
    if (ancho !== e.renderer.domElement.width || xs.some((x, i) => abs(x - donde[i]) > .001)) { donde = xs; ancho = e.renderer.domElement.width; alMover({ 1: xs[0], 2: xs[1], 3: xs[2], 4: xs[3] }); }
    if (!quieto) mirar(sacudon(s.activos));
  };
  return {
    mostrar(ids, { entrada = false } = {}) {
      s.mostrar(ids.filter(Boolean));
      podio.ocupar(lugar => !!ids[lugar - 1]);
      puestos = ids.flatMap((id, i) => {
        if (!id) return [];
        const p = s.traer(id), lugar = i + 1, [x, y] = LUGARES[lugar];
        p.lado = lugar > 2 ? -1 : 1; p.cae = entrada && !quieto ? 0 : null;
        p.animar(p.podio[lugar]); p.grupo.position.set(x, y, 0); p.grupo.rotation.y = p.rumbo; p.grupo.updateMatrixWorld(true);
        return [{ p, x, y, lugar }];
      });
      s.asentar();
    },
  };
}

// ───────────────────────── perfil ─────────────────────────
// animar(nombre): los mismos nombres que en el atlas 2D · tiene(nombre): si esa animación existe en 3D
export async function perfil3D(caja, id, { alFallar = () => {} } = {}) {
  const s = await preparar(caja, { objetivo: [0, 24, 0], distancia: 148, altura: 9 }, alFallar), { e } = s, p = s.traer(id), camara = e.camera.position.clone();
  const piso = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.ShadowMaterial({ opacity: .45 }));
  piso.rotation.x = -PI / 2; piso.receiveShadow = true; e.scene.add(piso);
  s.giro = girar(e.renderer.domElement);
  const mira = [0, 0], lim = v => max(-1, min(1, v));          // en la espera sigue el mouse con la mirada
  addEventListener("pointermove", ev => {
    const r = caja.getBoundingClientRect();
    mira[0] = lim((ev.clientX - r.left - r.width / 2) / 400); mira[1] = lim((r.top + r.height * .4 - ev.clientY) / 400);
  });
  s.avanzar = dt => {
    const a = s.giro.angulo; p.grupo.rotation.y = a;
    p.tic(dt, cos(a) > .2 && !s.giro.agarrado ? [mira[0] - sin(a) * .6, mira[1]] : [0, 0]);
    s.particulas.paso(dt);
  };
  s.encuadrar = angulo => {
    p.grupo.rotation.y = angulo;
    const atras = (1 + (p.lejos || 0)) * max(1, .9 / e.camera.aspect), k = quieto ? 0 : sacudon(s.activos);   // se aleja si la animación lo pide o si el cuadro es angosto
    e.camera.position.set(camara.x + k, camara.y + (atras - 1) * 27 + k, camara.z * atras);
  };
  return {
    tiene: nombre => Object.hasOwn(p.animaciones, nombre),
    animar(nombre) {
      s.mostrar([id]);
      p.animar(nombre); s.giro.angulo = p.rumbo + .07; s.giro.vel = 0;
      s.asentar();
    },
  };
}
