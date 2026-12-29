// Los modelos en cubitos ya calculados, en un solo archivo comprimido (modelos.bin). Calcularlos en el navegador tarda
// varios segundos; leerlos, una fracción. Lo genera tools/3d/hornear.html: hay que volver a generarlo si cambia un modelo.
// Formato: 4 bytes con el largo del índice, el índice en JSON y, después, los números de todas las mallas en fila.
const TIPOS = { pos: Int16Array, dir: Uint8Array, som: Uint8Array, col: Uint8Array, man: Uint8Array, pes: Uint8Array };
const pasar = (datos, transforma) => new Response(new Blob([datos]).stream().pipeThrough(transforma)).arrayBuffer();

// modelos: { nombre: lo que devuelve cubicar() }
export async function empacar(modelos) {
  const trozos = []; let n = 0;
  const guardar = a => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), donde = [n, a.length]; trozos.push(b); n += b.length; if (n % 2) { trozos.push(new Uint8Array(1)); n++; } return donde; };
  const indice = Object.fromEntries(Object.entries(modelos).map(([nombre, { v, mallas, aguas }]) => [nombre, { v, aguas: aguas.map(guardar),
    mallas: mallas.map(({ caras, ...m }) => ({ ...m, caras: Object.fromEntries(Object.entries(caras).filter(([, a]) => a).map(([k, a]) => [k, guardar(a)])) })) }]));
  let texto = JSON.stringify(indice); while (new TextEncoder().encode(texto).length % 2) texto += " ";
  const cab = new TextEncoder().encode(texto);
  return pasar(await new Blob([new Uint32Array([cab.length]), cab, ...trozos]).arrayBuffer(), new CompressionStream("gzip"));
}
export async function leerModelos(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`falta ${url}: hay que generarlo con tools/3d/hornear.html`);
  let datos = await r.arrayBuffer();
  if (new Uint8Array(datos, 0, 2).join() === "31,139") datos = await pasar(datos, new DecompressionStream("gzip"));   // algunos servidores ya lo mandan descomprimido
  const largo = new Uint32Array(datos, 0, 1)[0], indice = JSON.parse(new TextDecoder().decode(new Uint8Array(datos, 4, largo)));
  const leer = (T, [d, n]) => new T(datos, 4 + largo + d, n);
  for (const m of Object.values(indice)) {
    m.aguas = m.aguas.map(a => leer(Int16Array, a));
    for (const x of m.mallas) x.caras = Object.fromEntries(Object.entries(x.caras).map(([k, a]) => [k, leer(TIPOS[k], a)]));
  }
  return indice;
}
