// Física de los personajes 3D: líquidos que se inclinan y salpican, partes flexibles que quedan rezagadas y
// partículas con gravedad. Todo se calcula en unidades del personaje (unos 37 de alto) y en segundos.
import * as THREE from "three";

export const GRAVEDAD = 170;
const PASO = 1 / 240;                                          // paso fijo: el resultado no depende de los FPS
const { min, max, abs, hypot, sin, cos, atan2, PI } = Math;

// Resorte amortiguado sobre una lista de números. frec: rebotes por segundo; amort: 0 no frena nunca, 1 no rebota.
export class Resorte {
  constructor(n, frec, amort) { this.x = new Array(n).fill(0); this.v = new Array(n).fill(0); this.w = frec * 2 * PI; this.c = 2 * amort * this.w; }
  paso(meta, dt) {
    for (let t = dt; t > 1e-6; t -= PASO) {
      const h = min(PASO, t);
      for (let i = 0; i < this.x.length; i++) { this.v[i] += ((meta[i] - this.x[i]) * this.w ** 2 - this.v[i] * this.c) * h; this.x[i] += this.v[i] * h; }
    }
    return this.x;
  }
}

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Vector3();

// Parte flexible: un punto del hueso arrastra a otro atado con un resorte, y la diferencia dobla la malla.
// Cada vértice se mueve según su "peso" (0 = pegado al cuerpo, 1 = punta suelta).
export class Rezago {
  constructor(hueso, ancla, { frec = 2.5, amort = .22, tope = 1.6, giro = .35 } = {}) {
    Object.assign(this, { hueso, ancla: new THREE.Vector3(...ancla), tope, giro, r: new Resorte(3, frec, amort), a: new Resorte(1, frec * .9, amort), angulo: null, total: 0 });
    this.uniforme = { value: new THREE.Vector4() };
  }
  paso(dt) {
    const p = this.hueso.localToWorld(V.copy(this.ancla)).toArray();
    this.hueso.getWorldQuaternion(Q);
    E.set(0, 0, 1).applyQuaternion(Q);
    const ang = atan2(E.x, E.z);
    if (this.angulo === null) this.r.x = [...p];
    else { let d = ang - this.angulo; d -= Math.round(d / (2 * PI)) * 2 * PI; this.total += d; }
    this.angulo = ang;
    const x = this.r.paso(p, dt), g = this.a.paso([this.total], dt)[0] - this.total;
    V.set(x[0] - p[0], x[1] - p[1], x[2] - p[2]);
    V.clampLength(0, this.tope).applyQuaternion(Q.invert());
    this.uniforme.value.set(V.x, V.y, V.z, max(-this.giro, min(this.giro, g)));
  }
}

// Líquido dentro de un recipiente de revolución (perfil interior: [radio, altura] de abajo hacia arriba).
// La superficie es un plano que busca quedar horizontal y oscila cuando el recipiente acelera. Conserva el volumen:
// con puntos repartidos adentro del recipiente se busca a qué altura del plano queda siempre la misma cantidad.
export class Liquido {
  constructor(perfil, nivel, color) {
    const radio = y => { for (let i = 1; i < perfil.length; i++) { const [r1, y1] = perfil[i - 1], [r2, y2] = perfil[i]; if (y >= y1 && y <= y2 && y2 > y1) return r1 + (r2 - r1) * (y - y1) / (y2 - y1); } return 0; };
    const y1 = perfil[0][1], y2 = perfil[perfil.length - 1][1], rm = max(...perfil.map(p => p[0]));
    this.radio = radio;
    this.puntos = [];
    let s = 11; const azar = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    while (this.puntos.length < 900) { const x = (azar() * 2 - 1) * rm, z = (azar() * 2 - 1) * rm, y = y1 + azar() * (y2 - y1); if (hypot(x, z) < radio(y)) this.puntos.push([x, y, z]); }
    this.alturas = new Float32Array(this.puntos.length);
    this.plano = { value: new THREE.Vector4(0, 1, 0, nivel) }; this.ola = { value: new THREE.Vector2() };
    this.nivel(nivel);

    this.grupo = new THREE.Group();                            // acá cuelga voxel.js los cubitos
    this.color = new THREE.Color(color);
    this.r = new Resorte(2, 1.9, .085);
    this.pos = null; this.vel = new THREE.Vector3(); this.ac = new THREE.Vector3(); this.t = 0; this.energia = 0;
  }
  nivel(y) { this.fraccion = this.puntos.filter(p => p[1] < y).length / this.puntos.length; }
  paso(dt) {
    if (dt <= 0) return;
    this.t += dt;
    const p = this.grupo.getWorldPosition(V);
    if (!this.pos) this.pos = p.clone();
    const v = E.copy(p).sub(this.pos).divideScalar(dt), k = 1 - Math.exp(-dt * 30);
    this.ac.lerp(v.clone().sub(this.vel).divideScalar(dt).clampLength(0, 900), k);
    this.vel.copy(v); this.pos.copy(p);
    // gravedad aparente: al acelerar hacia un lado, el líquido se amontona del otro
    const g = max(GRAVEDAD * .35, GRAVEDAD + this.ac.y), tope = 1.25;
    const s = this.r.paso([this.ac.x / g, this.ac.z / g].map(a => max(-tope, min(tope, a))), dt);
    for (const i of [0, 1]) if (abs(s[i]) > tope) { s[i] = Math.sign(s[i]) * tope; this.r.v[i] *= -.3; }   // golpea la pared
    this.energia += (min(1, hypot(...this.r.v) / 9) - this.energia) * (1 - Math.exp(-dt * 5));
    const n = E.set(s[0], 1, s[1]).normalize().applyQuaternion(this.grupo.getWorldQuaternion(Q).invert());
    this.puntos.forEach((q, i) => { this.alturas[i] = n.x * q[0] + n.y * q[1] + n.z * q[2]; });
    this.alturas.sort();
    this.plano.value.set(n.x, n.y, n.z, this.fraccion ? this.alturas[min(this.alturas.length - 1, Math.floor(this.fraccion * this.alturas.length))] : -99);
    this.ola.value.set(this.energia * .3, this.t);
  }
  inclinacion() { return hypot(...this.r.x); }
}

const BRASAS = ["#fff3b0", "#ffe25a", "#ffc02e", "#ff8f1f", "#ee5a1c", "#b8371a", "#5e4a44"];
// Partículas, todas cubitos. chorro: cae hasta que se le acaba la vida. gota: cae, rebota en el piso y se seca. burbuja: sube flotando, se hamaca y explota.
const escalones = new THREE.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, THREE.RedFormat); escalones.needsUpdate = true;   // luz en tres tonos
const PLANO = (x, z) => hypot(x, z) < 60 ? 0 : -999;
export class Particulas {
  constructor(cuantas = 80) {                                  // humo: se infla y se deshace · fuego: igual, y se va apagando · trozo: cae y rebota
    this.malla = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), new THREE.MeshToonMaterial({ gradientMap: escalones }), cuantas);
    this.malla.castShadow = true; this.malla.frustumCulled = false;
    this.lista = Array.from({ length: cuantas }, () => ({ vida: 0 }));
    this.piso = PLANO;                                         // (x, z) => alto del piso ahí; el podio pone el suyo
    this.m = new THREE.Matrix4(); this.m.makeScale(0, 0, 0); this.c = new THREE.Color();
    this.lista.forEach((_, i) => { this.malla.setMatrixAt(i, this.m); this.malla.setColorAt(i, new THREE.Color("#ffffff")); });
  }
  soltar(tipo, pos, vel, radio, color, vida) {
    let i = this.sigue = this.sigue || 0, n = this.lista.length;   // busca lugar desde el último que usó
    while (n-- && this.lista[i].vida > 0) i = (i + 1) % this.lista.length;
    if (n < 0) return;
    this.sigue = (i + 1) % this.lista.length;
    this.lista[i] = { tipo, p: pos.clone(), v: vel.clone(), radio, vida, total: vida, fase: Math.random() * 6 };
    this.c.set(color); if (tipo === "chispa") this.c.multiplyScalar(1.7);
    this.malla.setColorAt(i, this.c); this.malla.instanceColor.needsUpdate = true;
  }
  paso(dt) {
    let tinte = false;
    this.lista.forEach((o, i) => {
      if (!o.p) return;
      o.vida -= dt;
      let sx = o.radio, sy = o.radio, s = o.vida > 0 ? this.piso(o.p.x, o.p.z) : 0;
      if (s > o.p.y + 3) { if (o.tipo === "trozo" || o.tipo === "gota") { o.v.x *= -.4; o.v.z *= -.4; o.p.x += o.v.x * dt * 2; o.p.z += o.v.z * dt * 2; } s = -999; }   // chocó de costado con algo más alto
      if (o.vida <= 0) { sx = sy = 0; o.p = o.vida <= -1 ? null : o.p; if (o.p) V.copy(o.p); }
      else if (o.tipo === "gota") {
        o.v.y -= GRAVEDAD * dt; o.p.addScaledVector(o.v, dt);
        if (o.p.y < s + o.radio * .4) { o.p.y = s + o.radio * .4; o.v.multiplyScalar(.45); o.v.y = abs(o.v.y) > 14 ? abs(o.v.y) * .6 : 0; if (!o.v.y) { o.v.set(0, 0, 0); sx *= 1.7; sy *= .35; } }
        const f = min(1, o.vida / .5); sx *= f; sy *= f;
      } else if (o.tipo === "chorro") { o.v.y -= GRAVEDAD * dt; o.p.addScaledVector(o.v, dt); }
      else if (o.tipo === "trozo") {
        o.v.y -= GRAVEDAD * .7 * dt; o.p.addScaledVector(o.v, dt);
        if (o.p.y < s + o.radio * .85) { o.p.y = s + o.radio * .85; o.v.x *= .5; o.v.z *= .5; o.v.y = abs(o.v.y) > 12 ? abs(o.v.y) * .35 : 0; }
        const f = min(1, o.vida / .25); sx *= f; sy *= f;
      } else if (o.tipo === "humo" || o.tipo === "fuego") {
        const q = 1 - o.vida / o.total, freno = Math.exp(-dt * (o.tipo === "fuego" ? 6 : 3));
        o.v.x *= freno; o.v.z *= freno; o.v.y = 5 + (o.v.y - 5) * freno;
        o.p.addScaledVector(o.v, dt); o.p.y = max(o.p.y, s + o.radio * .8);
        const f = min(1, q / .12 + .25) * (1 - q ** 3); sx *= f; sy *= f;
        if (o.tipo === "fuego") { this.malla.setColorAt(i, this.c.set(BRASAS[min(BRASAS.length - 1, Math.floor((q * .8 + o.fase / 6 * .35) * BRASAS.length))])); tinte = true; }
      } else if (o.tipo === "chispa") {                         // fuegos artificiales: se abren de golpe, quedan flotando y caen
        const q = 1 - o.vida / o.total, freno = Math.exp(-dt * 2.6);
        o.v.multiplyScalar(freno); o.v.y -= 9 * dt; o.p.addScaledVector(o.v, dt);
        const f = (1 - q ** 2.5) * (q > .5 ? .75 + .25 * sin(o.vida * 40 + o.fase) : 1); sx *= f; sy *= f;
      } else {
        const e = o.total - o.vida;
        o.v.y += (9 - o.v.y) * dt * 2;
        o.p.addScaledVector(o.v, dt); o.p.x += sin(e * 4 + o.fase) * dt * 2.4; o.p.z += cos(e * 3.3 + o.fase) * dt * 1.8;
        const f = min(1, e / .3) * (o.vida < .09 ? 1 + (.09 - o.vida) * 9 : 1);
        sx *= f * (1 + sin(e * 9 + o.fase) * .07); sy *= f * (1 - sin(e * 9 + o.fase) * .07);
      }
      this.m.makeScale(sx, sy, sx);
      if (o.p) this.m.setPosition(o.p);
      this.malla.setMatrixAt(i, this.m);
    });
    this.malla.instanceMatrix.needsUpdate = true;
    if (tinte) this.malla.instanceColor.needsUpdate = true;
  }
}
