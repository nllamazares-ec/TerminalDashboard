// Motor 3D: articula los personajes y los muestra con Three.js. Las piezas se modelan con formas.js y voxel.js las convierte
// en cubitos. Las versiones en pixel art siguen en avatars/engine.js.
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// ───────────────────────── personaje ─────────────────────────
// def.huesos: { nombre: { en: hueso padre, pos: [x, y, z], piezas: { nombre: malla } } }, padres antes que hijos.
// Una pose es { hueso: [rx, ry, rz] } en grados; lo que no figura queda en 0.
const RAD = Math.PI / 180;
export function personaje(def) {
  const raiz = new THREE.Group(), huesos = {}, piezas = {};
  for (const [nombre, h] of Object.entries(def.huesos)) {
    const g = huesos[nombre] = new THREE.Group();
    g.name = nombre;
    g.position.set(...h.pos);
    (h.en ? huesos[h.en] : raiz).add(g);
    for (const [n, malla] of Object.entries(h.piezas || {})) { piezas[n] = malla; g.add(malla); }
  }
  const p = {
    raiz, huesos, piezas, def,
    posar(pose) {
      for (const [nombre, g] of Object.entries(huesos)) {
        const [x, y, z] = pose[nombre] || [0, 0, 0];
        g.rotation.set(x * RAD, y * RAD, z * RAD);
      }
    },
    // deja visible una sola variante de cada grupo: cara({ ojos: "abiertos", boca: "seria" })
    cara(elegidas) {
      for (const [grupo, cual] of Object.entries(elegidas))
        for (const [variante, n] of Object.entries(def.variantes[grupo])) piezas[n].visible = variante === cual;
    },
  };
  p.posar(def.poses.parado);
  p.cara(def.caraNormal);
  return p;
}
// ───────────────────────── escena ─────────────────────────
// Un canvas dentro de "caja": luces, sombras, cámara y un reloj que se detiene cuando no se ve.
// alTic(ahora, dt) va antes de cada cuadro; si devuelve false, no cambió nada y no se vuelve a dibujar.
export function escena(caja, { objetivo = [0, 21, 0], distancia = 112, altura = 8 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  caja.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 600);
  camera.position.set(objetivo[0], objetivo[1] + altura, objetivo[2] + distancia);
  const pmrem = new THREE.PMREMGenerator(renderer);            // reflejos suaves de una habitación
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .4;
  scene.add(new THREE.HemisphereLight("#eef2ff", "#5a5048", .9));
  const sol = new THREE.DirectionalLight("#fff1dc", 2.3);
  sol.position.set(35, 52, 78);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -70, right: 70, top: 70, bottom: -40, near: 1, far: 220 });
  sol.shadow.normalBias = .15;
  sol.shadow.radius = 1.5;
  scene.add(sol);
  // contraluz frío: separa el pelo y el pantalón oscuros del fondo oscuro
  const contra = new THREE.DirectionalLight("#b4c8ee", .8);
  contra.position.set(-40, 35, -60);
  scene.add(contra);

  camera.lookAt(...objetivo);

  const e = { scene, camera, renderer, sol, alTic: null };
  let visible = true, antes = 0, cambio = true;                // cambio: hay que dibujar aunque alTic diga que no
  const medir = () => {
    const w = caja.clientWidth, h = caja.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    cambio = true;
  };
  const tic = ahora => {
    const dt = Math.min(100, ahora - antes); antes = ahora;
    if (e.alTic?.(ahora, dt) === false && !cambio) return;
    cambio = false;
    renderer.shadowMap.needsUpdate = true;                     // las sombras se calculan una vez por cuadro
    renderer.render(scene, camera);
  };
  const actualizar = () => renderer.setAnimationLoop(visible && !document.hidden ? tic : null);
  const tamano = new ResizeObserver(medir), vista = new IntersectionObserver(([x]) => { visible = x.isIntersecting; actualizar(); });
  tamano.observe(caja); vista.observe(caja);
  document.addEventListener("visibilitychange", actualizar);
  medir(); actualizar();
  // 0: todo · 1: menos píxeles y sombras más simples · 2: aún menos píxeles y sin sombras
  e.calidad = n => {
    renderer.setPixelRatio(Math.min([2, 1, .7][n], devicePixelRatio || 1));
    if (n === 1) { sol.shadow.mapSize.set(1024, 1024); sol.shadow.map?.dispose(); sol.shadow.map = null; }
    if (n === 2) sol.castShadow = false;
    cambio = true;
  };
  e.cerrar = () => {
    tamano.disconnect(); vista.disconnect(); document.removeEventListener("visibilitychange", actualizar);
    renderer.setAnimationLoop(null); renderer.dispose(); renderer.domElement.remove();
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();   // libera la placa de video sin esperar
  };
  return e;
}

// El ángulo de lo que se gira arrastrando, con inercia: al soltarlo sigue y se va frenando. tope: hasta dónde llega, en radianes.
export function girar(canvas, { tope = Infinity } = {}) {
  const g = { angulo: 0, vel: 0, agarrado: false };
  let x = 0, t = 0;
  canvas.style.cursor = "grab"; canvas.style.touchAction = "pan-y";   // con el dedo: de costado gira, hacia arriba y abajo desplaza la página
  canvas.addEventListener("pointerdown", e => { g.agarrado = true; g.vel = 0; x = e.clientX; t = e.timeStamp; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; });
  canvas.addEventListener("pointermove", e => {
    if (!g.agarrado) return;
    const d = (e.clientX - x) * .012, dt = Math.max(1, e.timeStamp - t) / 1000;
    g.angulo += d; g.vel = g.vel * .6 + Math.max(-14, Math.min(14, d / dt)) * .4; x = e.clientX; t = e.timeStamp;
  });
  for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, e => { g.agarrado = false; canvas.style.cursor = "grab"; if (e.timeStamp - t > 80) g.vel = 0; });
  g.paso = dt => {
    if (!g.agarrado) { g.angulo += g.vel * dt; g.vel *= Math.exp(-dt * 2.2); }
    if (Math.abs(g.angulo) > tope) { g.angulo = Math.sign(g.angulo) * tope; g.vel = 0; }
    return g.angulo;
  };
  return g;
}

export { THREE };
