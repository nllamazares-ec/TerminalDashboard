// Efectos hechos de cubitos: rayos de luz, relámpagos, estrellitas y el hongo nuclear. Miran siempre a la cámara, que está en +z.
import * as THREE from "three";

const { sin, cos, PI, max, exp, random } = Math;
const cubo = new THREE.BoxGeometry(1, 1, 1);
const lote = (n, color) => {
  const m = new THREE.InstancedMesh(cubo, new THREE.MeshBasicMaterial({ color }), n);
  m.frustumCulled = false; m.count = 0; return m;
};
const ESTRELLA = ["..n..", "..n..", "nnnnn", ".nnn.", ".n.n."], O = new THREE.Object3D();

// Hongo nuclear: un tronco que sube, un sombrero que gira sobre sí mismo (sube por adentro y baja por afuera), una
// falda de polvo y una onda que corre por el piso. Cada cubito tiene su lugar fijo y todo sale del tiempo t.
const GRANDE = 1.35, CALOR = ["#fffbe0", "#fff09a", "#ffd23c", "#ff9a24", "#f2611c", "#bf3a1a", "#7a3a2c"].map(c => new THREE.Color(c)), CENIZA = ["#8d8a84", "#75726c", "#a19e96", "#5f5b56"].map(c => new THREE.Color(c));
const sale = (t, k) => 1 - exp(-max(0, t) * k);
export class Hongo {
  constructor(n = 1900) {
    this.malla = new THREE.InstancedMesh(cubo, new THREE.MeshLambertMaterial({ color: "#ffffff" }), n);
    this.malla.frustumCulled = false; this.malla.count = 0; this.t = 99; this.dura = 5.6; this.c = new THREE.Color();
    this.cubos = Array.from({ length: n }, (_, i) => ({ parte: i < n * .56 ? "sombrero" : i < n * .8 ? "tronco" : i < n * .93 ? "falda" : "onda", a: random() * PI * 2, b: random() * PI * 2, r: Math.sqrt(random()), h: random(), s: .7 + random() * .9, g: Math.floor(random() * 4), z: random() }));
    this.cubos.forEach((_, i) => this.malla.setColorAt(i, this.c.set("#ffffff")));
  }
  soltar({ x, y, z }) { this.x = x; this.y = y; this.z = z; this.t = 0; }
  paso(dt) {
    this.t += dt; const { t, dura } = this;
    if (t > dura) { this.malla.count = 0; return; }
    const alto = 5 + 52 * sale(t, 1.15), R = 5 + 17 * sale(t, .95), m = 7 + 7.5 * sale(t, 1.3), aire = max(0, t - 3) * 5;
    this.cubos.forEach((q, i) => {
      let x, y, z, calor, s = 2.4 * q.s;
      if (q.parte === "sombrero") {
        const f = q.b - t * 2.4 * (1.2 - q.r * .4), d = R * (.35 + .65 * Math.min(1, q.h * 1.6)) + cos(f) * m * q.r;   // f: vuelta sobre sí mismo
        x = cos(q.a) * d; z = sin(q.a) * d; y = alto + sin(f) * m * q.r * .85 + (1 - d / (R + m)) * 6 + aire;
        calor = 1.25 - t * .3 - (sin(f) > 0 ? .3 : 0) * Math.min(1, t) - q.r * .15; s *= 1.25;
      } else if (q.parte === "tronco") {
        const h = (q.h + t * .55) % 1, d = (6 + 9 * (1 - h) ** 3 + 3 * h ** 4) * (.45 + .55 * q.r) * (.5 + .5 * sale(t, 3));
        x = cos(q.a + t * .5) * d; z = sin(q.a + t * .5) * d; y = h * alto + aire * h; calor = 1.05 - t * .28 - q.r * .2 + h * .15;
      } else if (q.parte === "falda") {
        const d = (8 + 26 * sale(t, 1.7)) * (.55 + .45 * q.r); x = cos(q.a) * d; z = sin(q.a) * d; y = 1 + q.h * (3 + 7 * sale(t, 1)) * (1 - q.r * .5); calor = .75 - t * .9;
      } else {
        const d = 6 + 95 * sale(t, 1.5); x = cos(q.a) * d; z = sin(q.a) * d; y = .8 + q.h * 1.6; calor = 1.1 - t * .9; s *= max(0, 1 - t / 1.1) * 1.1;
      }
      // al final se deshace de a poco, primero abajo: así reaparece Fran
      const fin = q.parte === "falda" || q.parte === "tronco" ? 2.5 + q.z * 1.4 : 3.3 + q.z * (dura - 3.6);
      s *= Math.min(1, .3 + t * 6) * max(0, Math.min(1, (fin - t) * 2.2));
      s *= GRANDE; O.position.set(this.x + x * GRANDE, this.y + max(y * GRANDE, s / 2), this.z + z * GRANDE); O.scale.setScalar(s); O.rotation.set(0, 0, 0); O.updateMatrix(); this.malla.setMatrixAt(i, O.matrix);
      const k = calor + (q.z - .5) * .28;
      if (k > .12) this.c.copy(CALOR[Math.min(6, Math.floor((1.1 - Math.min(1.1, k)) * 6.4))]).multiplyScalar(1 + k * .8); else this.c.copy(CENIZA[q.g]);
      this.malla.setColorAt(i, this.c);
    });
    this.malla.count = this.cubos.length; this.malla.instanceMatrix.needsUpdate = true; this.malla.instanceColor.needsUpdate = true;
  }
}

// Dibujos que flotan de frente, cada uno con su color: notas musicales, corazones, zetas y ondas expansivas.
const NOTAS = [["..#..", "..##.", "..#.#", "..#..", ".##..", "###..", ".#..."], [".#####", ".#...#", ".#...#", "##..##", "##..##"], ["..#", "..#", "..#", ".##", "###", ".#."]];
export const CORAZON = [".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."], ZETA = ["#####", "...#.", "..#..", ".#...", "#####"];
export class Dibujos {
  constructor(n = 1100) {
    this.malla = lote(n, "#ffffff"); this.n = n; this.lista = []; this.c = new THREE.Color();
    for (let i = 0; i < n; i++) this.malla.setColorAt(i, this.c.set("#ffffff"));
  }
  // forma: por defecto, una nota al azar · flota: a qué velocidad termina subiendo
  nota(p, v, color, { u = .62, dura = 1.7, forma = NOTAS[Math.floor(random() * NOTAS.length)], flota = 7 } = {}) { const o = { p: p.clone(), v: v.clone(), color: new THREE.Color(color), u, dura, t: 0, f: random() * 6, forma, flota, cx: forma.length === 7 ? 2 : (forma[0].length - 1) / 2, cy: (forma.length - 1) / 2 }; this.lista.push(o); return o; }
  // se abre en círculo por el piso (o de frente, si parada) y se afina hasta desaparecer
  onda(p, { radio = 24, dura = .7, color = "#ffe9a8", lado = 1.3, parada = false, n = 56 } = {}) { this.lista.push({ p: p.clone(), color: new THREE.Color(color), radio, dura, lado, parada, n, t: 0 }); }
  paso(dt) {
    let i = 0; const poner = (x, y, z, s, c) => { if (i >= this.n) return; O.position.set(x, y, z); O.scale.setScalar(s); O.rotation.set(0, 0, 0); O.updateMatrix(); this.malla.setMatrixAt(i, O.matrix); this.malla.setColorAt(i++, c); };
    this.lista = this.lista.filter(o => (o.t += dt) < o.dura);
    for (const o of this.lista) {
      const q = o.t / o.dura;
      if (o.forma) {                                           // sube frenándose y hamacándose
        const freno = exp(-dt * 2.2); o.v.x *= freno; o.v.z *= freno; o.v.y = o.flota + (o.v.y - o.flota) * freno; o.p.addScaledVector(o.v, dt);
        const u = o.u * Math.min(1, o.t / .12) * Math.min(1, (1 - q) / .25), x0 = o.p.x + sin(o.t * 5 + o.f) * .9, giro = sin(o.t * 5 + o.f) * .12;
        o.forma.forEach((f, r) => { for (let c = 0; c < f.length; c++) if (f[c] === "#") { const x = (c - o.cx) * u, y = (o.cy - r) * u; poner(x0 + x - y * giro, o.p.y + y + x * giro, o.p.z, u, o.color); } });
      } else {
        const d = 3 + (o.radio - 3) * (1 - (1 - q) ** 2.6), s = o.lado * (1 - q ** 2);
        for (let j = 0; j < o.n; j++) { const a = j / o.n * PI * 2, x = cos(a) * d, y = sin(a) * d; poner(o.p.x + x, o.p.y + (o.parada ? y : s / 2), o.p.z + (o.parada ? 0 : y), s, o.color); }
      }
    }
    this.malla.count = i; this.malla.instanceMatrix.needsUpdate = true; this.malla.instanceColor.needsUpdate = true;
  }
}

// Cajitas sueltas que vuelan girando y rebotan en el piso (las teclas del piano). Con "meta" caen justo ahí a los T segundos.
export class Sueltas {
  constructor(n = 40) {
    this.malla = new THREE.InstancedMesh(cubo, new THREE.MeshLambertMaterial(), n); this.malla.frustumCulled = false; this.malla.castShadow = true; this.malla.count = 0;
    this.n = n; this.lista = []; this.c = new THREE.Color(); this.piso = () => 0;
    for (let i = 0; i < n; i++) this.malla.setColorAt(i, this.c.set("#ffffff"));
  }
  soltar(o) { if (this.lista.length < this.n) this.lista.push({ vida: 2.6, t: 0, r: [random() * 6, random() * 6, random() * 6], w: [0, 0, 0].map(() => (random() - .5) * 26), ...o, p: o.p.clone(), v: o.v?.clone() || new THREE.Vector3() }); }
  paso(dt) {
    const G = 120; let i = 0;
    this.lista = this.lista.filter(o => (o.t += dt) < o.vida);
    for (const o of this.lista) {
      if (o.meta && o.t >= o.T) { o.meta = null; o.v.set(16, 34, 12); }                        // le pegó: sale rebotada
      if (o.meta) { const m = o.meta(), f = max(dt, o.T - o.t); o.v.set((m.x - o.p.x) / f, (m.y - o.p.y) / f + G * f / 2, (m.z - o.p.z) / f); }
      o.v.y -= G * dt; o.p.addScaledVector(o.v, dt);
      const s = this.piso(o.p.x, o.p.z) + o.tam[1] / 2;
      if (!o.meta && o.p.y < s && o.p.y > s - 6) { o.p.y = s; o.v.x *= .55; o.v.z *= .55; o.v.y = Math.abs(o.v.y) > 14 ? Math.abs(o.v.y) * .38 : 0; o.w = o.w.map(w => w * .5); if (!o.v.y) { o.w.fill(0); o.r[0] = o.r[2] = 0; o.v.set(0, 0, 0); } }
      for (let k = 0; k < 3; k++) o.r[k] += o.w[k] * dt;
      const f = Math.min(1, (o.vida - o.t) / .3);
      O.position.copy(o.p); O.rotation.set(...o.r); O.scale.set(o.tam[0] * f, o.tam[1] * f, o.tam[2] * f); O.updateMatrix(); this.malla.setMatrixAt(i, O.matrix); this.malla.setColorAt(i++, this.c.set(o.color));
    }
    this.malla.count = i; this.malla.instanceMatrix.needsUpdate = true; this.malla.instanceColor.needsUpdate = true;
  }
}

export class Efectos {
  constructor({ hongo = true, dibujos = false } = {}) {
    this.grupo = new THREE.Group();
    this.rayo = lote(90, "#ffc423"); this.relampago = lote(80, "#ffd21f"); this.estrella = lote(90, "#ffcf2e");
    this.luz = new THREE.PointLight("#ffc21a", 0, 60, 1.2);    // siempre en la escena: prenderla después obligaría a recompilar
    this.grupo.add(this.rayo, this.relampago, this.estrella, this.luz);
    if (hongo) { this.hongo = new Hongo(); this.grupo.add(this.hongo.malla); }
    if (dibujos) { this.dibujos = new Dibujos(); this.sueltas = new Sueltas(); this.grupo.add(this.dibujos.malla, this.sueltas.malla); }
    this.k = { rayos: 0, relampagos: 0, estrellas: 0 }; this.t = 0; this.chispas = []; this.cambio = 0;
  }
  limpiar() { if (this.dibujos) this.dibujos.lista = this.sueltas.lista = []; }
  // rayos: { pos, radio, desde, hasta, n } o null · relampagos: centro o null · estrellas: centro o null (Vector3 de la escena)
  paso(dt, { rayos, relampagos, estrellas }) {
    this.t += dt; const t = this.t; this.hongo?.paso(dt); this.dibujos?.paso(dt); this.sueltas?.paso(dt);
    if (rayos) this.r = rayos; if (relampagos) this.c = relampagos; if (estrellas) this.s = estrellas;
    for (const [n, x] of [["rayos", rayos], ["relampagos", relampagos], ["estrellas", estrellas]]) this.k[n] += ((x ? 1 : 0) - this.k[n]) * (1 - exp(-dt * (x ? 14 : 18)));
    let i = 0; const poner = (m, x, y, z, a, b = a) => { O.position.set(x, y, z); O.scale.set(a, b, a); O.rotation.set(0, 0, 0); O.updateMatrix(); m.setMatrixAt(i++, O.matrix); };
    if (this.k.rayos > .04 && this.r) {
      const { pos, radio, desde, hasta, n } = this.r;
      for (let j = 0; j < n; j++) {
        const a = (desde + (hasta - desde) * j / (n - 1)) * PI / 180, late = .5 + .5 * sin(t * 9 + j * 2.1), largo = 3 + Math.round(late * 3);
        for (let q = 0; q < largo; q++) { const d = radio + .6 * late + q * .95 * this.k.rayos; poner(this.rayo, pos.x + cos(a) * d, pos.y + sin(a) * d, pos.z, (1.15 - q * .09) * this.k.rayos); }
      }
    }
    this.rayo.count = i; this.rayo.instanceMatrix.needsUpdate = true;
    i = 0;
    if (this.k.relampagos > .1 && this.c) {
      this.cambio -= dt;
      if (this.cambio < 0) {                                   // cada tanto cambian de lugar
        this.cambio = .09;
        this.chispas = Array.from({ length: 5 }, () => { const a = random() * PI * 2, d = 12 + random() * 5; return { x: cos(a) * d, y: sin(a) * d * 1.25, l: random() > .5 ? 1 : -1 }; });
      }
      for (const { x, y, l } of this.chispas) for (let q = 0; q < 9; q++) {
        const tramo = q % 3, fila = Math.floor(q / 3);         // zigzag de tres escalones
        poner(this.relampago, this.c.x + x + l * (tramo - fila * 1.4) * .75, this.c.y + y - (tramo * .55 + fila * 1.5) * .9, this.c.z + 4, .85);
      }
    }
    this.relampago.count = i; this.relampago.instanceMatrix.needsUpdate = true;
    i = 0;
    if (this.k.estrellas > .05 && this.s) for (let j = 0; j < 4; j++) {
      const a = t * 3.2 + j * PI / 2, x = this.s.x + cos(a) * 9.5, z = this.s.z + sin(a) * 9.5, y = this.s.y + sin(a * 2 + 1) * .7, u = .62 * this.k.estrellas;
      ESTRELLA.forEach((f, r) => [...f].forEach((ch, c) => { if (ch === "n") poner(this.estrella, x + (c - 2) * u, y + (2 - r) * u, z, u); }));
    }
    this.estrella.count = i; this.estrella.instanceMatrix.needsUpdate = true;
  }
  brillar(pos, k, color) { this.luz.color.copy(color); this.luz.position.copy(pos); this.luz.intensity = max(0, k) * 130; }
}
