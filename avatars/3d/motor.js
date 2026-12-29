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
// zona: el elemento que tiene que estar a la vista para que se mueva (si la escena se muestra en más de un lugar).
// Un canvas dentro de "caja": luces, sombras, cámara y un reloj que se detiene cuando no se ve.
export function escena(caja, { objetivo = [0, 21, 0], distancia = 112, altura = 8, zona = caja } = {}) {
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

  const medir = () => {
    const w = caja.clientWidth, h = caja.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(medir).observe(caja);
  medir();

  const e = { scene, camera, renderer, sol, alTic: null, dibujar: null, cuadros: 0 };
  let visible = true, antes = 0;
  const tic = ahora => {
    const dt = Math.min(100, ahora - antes); antes = ahora;
    if (e.alTic) e.alTic(ahora, dt);
    renderer.shadowMap.needsUpdate = true;                     // las sombras se calculan una vez por cuadro
    if (e.dibujar) e.dibujar(); else renderer.render(scene, camera);
    e.cuadros++;
  };
  const actualizar = () => renderer.setAnimationLoop(visible && !document.hidden ? tic : null);
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; actualizar(); }).observe(zona);
  document.addEventListener("visibilitychange", actualizar);
  actualizar();
  return e;
}

// Girar un objeto arrastrando, con inercia: al soltarlo sigue y se va frenando.
export function girar(canvases, objeto, { inicial = .55 } = {}) {
  const g = { angulo: inicial, vel: 0, agarrado: false };
  let x = 0, t = 0;
  for (const canvas of canvases) {
    canvas.addEventListener("pointerdown", e => { g.agarrado = true; g.vel = 0; x = e.clientX; t = e.timeStamp; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener("pointermove", e => {
      if (!g.agarrado) return;
      const d = (e.clientX - x) * .012, dt = Math.max(1, e.timeStamp - t) / 1000;
      g.angulo += d; g.vel = g.vel * .6 + Math.max(-14, Math.min(14, d / dt)) * .4; x = e.clientX; t = e.timeStamp;
    });
    for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, e => { g.agarrado = false; if (e.timeStamp - t > 80) g.vel = 0; });
  }
  g.paso = dt => { if (!g.agarrado) { g.angulo += g.vel * dt; g.vel *= Math.exp(-dt * 2.2); } objeto.rotation.y = g.angulo; };
  return g;
}

export { THREE };
