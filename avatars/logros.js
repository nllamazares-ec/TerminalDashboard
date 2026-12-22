// Logros del crucigrama: trofeos (lo muy difícil) y medallas de oro, plata y bronce.
// Se calculan en el navegador a partir de public_scores (no hace falta tocar la base de datos).
// Los usan index.html (al lado del nombre y "últimos desbloqueados") y perfil.html (estante y medallero).
//
// Para cambiar las reglas: editá DEFS (texto y nivel) y la función calcular() (condiciones).
// Las imágenes: avatars/trofeos.png y avatars/medallas.png (las arma tools/sprites/medallas.py, en el orden
// de DEFS); si falta alguna, se dibujan íconos provisorios en pixel art.
(function (global) {
  "use strict";

  // nivel = qué tan difícil es: define el dibujo y el orden (primero los trofeos).
  // El orden dentro de los trofeos y dentro de las medallas es la posición en su hoja (izquierda a derecha, arriba a abajo).
  const DEFS = [
    { id: "relampago",   nombre: "Relámpago",            nivel: "trofeo", desc: "100% en menos de 10 minutos" },
    { id: "racha10",     nombre: "Racha de 10",          nivel: "trofeo", desc: "Ganar 10 días de juego seguidos" },
    { id: "semperfecta", nombre: "Semana perfecta",      nivel: "trofeo", desc: "Ganar los 5 días hábiles de una semana" },
    { id: "mes",         nombre: "Ganador del mes",      nivel: "trofeo", desc: "Sumar más puntos en un mes completo" },
    { id: "record",      nombre: "Récord histórico",     nivel: "trofeo", desc: "Tener el mejor puntaje de todos" },
    { id: "v50",         nombre: "50 victorias",         nivel: "trofeo", desc: "Ganar 50 días" },

    { id: "semana",      nombre: "Ganador de la semana", nivel: "oro",    desc: "Sumar más puntos en una semana completa" },
    { id: "perfecto",    nombre: "Perfecto",             nivel: "oro",    desc: "Completar el 100% de las palabras" },
    { id: "racha5",      nombre: "Racha de 5",           nivel: "oro",    desc: "Ganar 5 días de juego seguidos" },
    { id: "maraton",     nombre: "Maratón",              nivel: "oro",    desc: "Jugar 20 días de juego seguidos sin faltar" },
    { id: "v25",         nombre: "25 victorias",         nivel: "oro",    desc: "Ganar 25 días" },
    { id: "racha3",      nombre: "Racha de 3",           nivel: "plata",  desc: "Ganar 3 días de juego seguidos" },
    { id: "remontada",   nombre: "Remontada",            nivel: "plata",  desc: "Ganar el día después de salir último" },
    { id: "photo",       nombre: "Photo finish",         nivel: "plata",  desc: "Ganar un día por menos de 10 puntos" },
    { id: "v10",         nombre: "10 victorias",         nivel: "plata",  desc: "Ganar 10 días" },
    { id: "primera",     nombre: "Primera victoria",     nivel: "bronce", desc: "Ganar un día" },
    { id: "constante",   nombre: "Constante",            nivel: "bronce", desc: "Jugar los 5 días hábiles de una semana" },
  ];
  const TROFEOS = DEFS.filter(d => d.nivel === "trofeo"), MEDALLAS = DEFS.filter(d => d.nivel !== "trofeo");
  const POR_ID = Object.fromEntries([TROFEOS, MEDALLAS].flatMap(g => g.map((d, i) => [d.id, { ...d, i }])));   // i: celda en su hoja
  const PESO = { trofeo: 4, oro: 3, plata: 2, bronce: 1 };

  // ───────────────────────── fechas ("YYYY-MM-DD", en UTC) ─────────────────────────
  const parse = s => new Date(s + "T00:00:00Z");
  const fmt = d => d.toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return fmt(d); };
  const lunes = s => addDays(s, -((parse(s).getUTCDay() + 6) % 7));

  // ───────────────────────── días que suman ─────────────────────────
  // Un día suma para los rankings (semana/mes/total y "ganador de la semana") solo si jugaron todos
  // los jugadores activos que ya habían arrancado (primera partida ese día o antes). Así sumar a alguien
  // nuevo no anula el historial. Si alguien deja de jugar: update players set active = false where name = '...';
  function diasValidos(scores, jugadores) {
    const primera = new Map(), porDia = new Map();
    for (const s of scores) {
      if (!primera.has(s.name) || s.play_date < primera.get(s.name)) primera.set(s.name, s.play_date);
      if (!porDia.has(s.play_date)) porDia.set(s.play_date, new Set());
      porDia.get(s.play_date).add(s.name);
    }
    const ok = new Set();
    for (const [d, quienes] of porDia)
      if (jugadores.every(p => !primera.has(p) || primera.get(p) > d || quienes.has(p))) ok.add(d);
    return ok;
  }

  // ───────────────────────── cálculo ─────────────────────────
  // scores: filas de public_scores · hoy: "YYYY-MM-DD" · jugadores: nombres activos (para los días que suman)
  // → { de: { nombre: { id: { veces, primera, ultima } } }, eventos: [{ name, id, fecha }] (más nuevo primero) }
  function calcular(scores, hoy, jugadores) {
    const de = {}, eventos = [];
    const add = (name, id, fecha) => {
      const m = de[name] || (de[name] = {});
      const r = m[id] || (m[id] = { veces: 0, primera: fecha, ultima: fecha });
      r.veces++;
      if (fecha < r.primera) r.primera = fecha;
      if (fecha > r.ultima) r.ultima = fecha;
      eventos.push({ name, id, fecha });
    };
    const validos = scores.filter(s => s.play_date <= hoy);
    const porDia = new Map();
    for (const s of validos) { if (!porDia.has(s.play_date)) porDia.set(s.play_date, []); porDia.get(s.play_date).push(s); }
    const dias = [...porDia.keys()].sort();             // "días de juego": fechas en que jugó alguien
    const nombres = [...new Set(validos.map(s => s.name))];

    const ganados = {}, racha = {}, seguidos = {}, porSemana = {};   // porSemana: lunes → nombre → días hábiles ganados
    let ultimosAyer = new Set();
    for (const d of dias) {
      const ss = porDia.get(d).slice().sort((a, b) => b.score - a.score || a.elapsed - b.elapsed);
      const max = ss[0].score;
      const ganadores = new Set(ss.filter(s => s.score === max && max > 0).map(s => s.name));
      for (const name of ganadores) {
        if (!ganados[name]) add(name, "primera", d);
        ganados[name] = (ganados[name] || 0) + 1;
        for (const [n, id] of [[10, "v10"], [25, "v25"], [50, "v50"]]) if (ganados[name] === n) add(name, id, d);
        if (ultimosAyer.has(name)) add(name, "remontada", d);
        if (d <= addDays(lunes(d), 4)) {
          const sem = porSemana[lunes(d)] || (porSemana[lunes(d)] = {});
          sem[name] = (sem[name] || 0) + 1;
          if (sem[name] === 5) add(name, "semperfecta", d);
        }
      }
      if (ganadores.size === 1 && ss.length > 1 && max - ss[1].score < 10) add(ss[0].name, "photo", d);
      for (const name of nombres) {
        racha[name] = ganadores.has(name) ? (racha[name] || 0) + 1 : 0;
        for (const [n, id] of [[3, "racha3"], [5, "racha5"], [10, "racha10"]]) if (racha[name] === n) add(name, id, d);
        const jugo = ss.some(s => s.name === name);
        seguidos[name] = jugo ? (seguidos[name] || 0) + 1 : 0;
        if (seguidos[name] === 20) add(name, "maraton", d);
      }
      for (const s of ss) {
        if (s.total > 0 && s.ok === s.total) {
          add(s.name, "perfecto", d);
          if (s.elapsed < 600) add(s.name, "relampago", d);
        }
      }
      // último del día (con al menos 3 jugadores): si gana el siguiente día de juego, es remontada
      const min = ss[ss.length - 1].score;
      ultimosAyer = ss.length >= 3 ? new Set(ss.filter(s => s.score === min).map(s => s.name)) : new Set();
    }

    // semanas: "constante" (jugó lunes a viernes) y "ganador de la semana" (solo semanas ya terminadas)
    const semanas = new Map();
    for (const s of validos) {
      const l = lunes(s.play_date);
      if (!semanas.has(l)) semanas.set(l, []);
      semanas.get(l).push(s);
    }
    const lunesHoy = lunes(hoy);
    const suma = jugadores ? diasValidos(validos, jugadores) : null;
    for (const [l, ss] of [...semanas].sort()) {
      const viernes = addDays(l, 4);
      const diasDe = {};
      for (const s of ss) (diasDe[s.name] || (diasDe[s.name] = new Set())).add(s.play_date);
      for (const [name, set] of Object.entries(diasDe)) if (set.size >= 5) add(name, "constante", viernes);
      if (l < lunesHoy) {
        const tot = {};
        for (const s of ss) if (!suma || suma.has(s.play_date)) tot[s.name] = (tot[s.name] || 0) + s.score;
        const max = Math.max(0, ...Object.values(tot));
        if (max > 0) for (const [name, t] of Object.entries(tot)) if (t === max) add(name, "semana", viernes);
      }
    }

    // meses ya terminados: más puntos, solo con los días que suman (igual que la semana)
    const meses = new Map();
    for (const s of validos) {
      const m = s.play_date.slice(0, 7);
      if (m >= hoy.slice(0, 7) || (suma && !suma.has(s.play_date))) continue;
      const t = meses.get(m) || meses.set(m, { ultimo: s.play_date, tot: {} }).get(m);
      if (s.play_date > t.ultimo) t.ultimo = s.play_date;
      t.tot[s.name] = (t.tot[s.name] || 0) + s.score;
    }
    for (const { ultimo, tot } of meses.values()) {
      const max = Math.max(0, ...Object.values(tot));
      if (max > 0) for (const [name, t] of Object.entries(tot)) if (t === max) add(name, "mes", ultimo);
    }

    // récord histórico: quien tiene hoy el mejor puntaje
    const best = Math.max(0, ...validos.map(s => s.score));
    if (best > 0) for (const s of validos) if (s.score === best && !de[s.name]?.record) add(s.name, "record", s.play_date);

    eventos.sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : PESO[POR_ID[b.id].nivel] - PESO[POR_ID[a.id].nivel]);
    return { de, eventos };
  }

  // Trofeos y medallas de un jugador, de la más valiosa a la menos (nivel y después la más reciente)
  function ordenadas(res, name) {
    const m = res.de[name] || {};
    return Object.entries(m).map(([id, r]) => ({ ...POR_ID[id], ...r }))
      .sort((a, b) => PESO[b.nivel] - PESO[a.nivel] || (a.ultima < b.ultima ? 1 : -1));
  }

  // ───────────────────────── íconos ─────────────────────────
  const METAL = {
    oro:    { m: "#e8b04a", l: "#ffe08a", d: "#a8762a", g: "#6b4a14", c: "#3f86c4" },
    plata:  { m: "#c8ccd2", l: "#eef0f3", d: "#8e939a", g: "#4b5058", c: "#5aa9e6" },
    bronce: { m: "#c07a48", l: "#e0a070", d: "#8a5230", g: "#4e2c16", c: "#c0463e" },
    gris:   { m: "#3a3f47", l: "#4a5059", d: "#2c3036", g: "#22262b", c: "#33373e" },
  };
  // símbolos de 5×5 (# = color del símbolo)
  const GLIFOS = {
    primera: ["#...#", "#####", ".###.", "..#..", ".###."],
    racha3: ["..#..", ".##..", ".###.", "#####", ".###."],
    racha5: ["#.#..", "#.##.", "##.#.", "#####", ".###."],
    racha10: ["#.#.#", "#####", "#####", "#####", ".###."],
    perfecto: ["..#..", "#####", ".###.", ".#.#.", "#...#"],
    relampago: ["..##.", ".##..", "####.", "..##.", ".##.."],
    constante: ["#####", "#.#.#", "#####", "#.#.#", "#####"],
    maraton: [".....", "#....", "###..", "#####", "....."],
    remontada: ["..#..", ".###.", "#.#.#", "..#..", "###.."],
    semana: ["#.#.#", "#####", "#####", ".....", "....."],
    record: [".###.", "#####", ".###.", "..#..", "....."],
    photo: ["#.#..", "##.#.", "#.#..", "#....", "#...."],
    v10: ["#.###", "#.#.#", "#.#.#", "#.#.#", "#.###"],
    v25: ["##.##", ".#.#.", "##.##", "#...#", "##.##"],
  };
  const COPA = ["mmmmmmmmmmm", "m.lmmmmmd.m", "m.lmmmmmd.m", ".mlmmmmmdm.", "...lmmmd...", "....mmm....", ".....m.....", ".....m.....", "....mmm....", "..ggggggg..", ".ggggggggg."];
  // medalla de 11×13: cinta (2 filas) + disco de 11×11 con el símbolo en el centro
  function mapa(id) {
    if (POR_ID[id].nivel === "trofeo") return COPA;
    const rows = [];
    rows.push("...cc.cc...", "....ccc....");
    for (let y = 0; y < 11; y++) {
      let r = "";
      for (let x = 0; x < 11; x++) {
        const dx = x - 5, dy = y - 5, d2 = dx * dx + dy * dy;
        if (d2 > 26) { r += "."; continue; }
        const gy = y - 3, gx = x - 3, g = GLIFOS[id] || GLIFOS.perfecto;
        if (gy >= 0 && gy < 5 && gx >= 0 && gx < 5 && g[gy][gx] === "#") { r += "g"; continue; }
        r += d2 > 17 ? (dx + dy < 0 ? "l" : "d") : "m";
      }
      rows.push(r);
    }
    return rows;
  }

  // hojas de imágenes reales (avatars/trofeos.png y avatars/medallas.png): si están, reemplazan a los provisorios
  const HOJAS = {};
  function cargar(base = "avatars/") {
    const v = global.AVATARES_VERSION ? "?v=" + encodeURIComponent(global.AVATARES_VERSION) : "";
    const una = (clave, archivo, cols, n) => new Promise(res => {
      const im = new Image();
      im.onload = () => {
        const aw = im.naturalWidth, ah = im.naturalHeight;
        HOJAS[clave] = { src: im.src, cols, w: aw / cols, h: ah / Math.ceil(n / cols), aw, ah };
        res();
      };
      im.onerror = () => res();
      im.src = base + archivo + v;
    });
    return Promise.all([una("trofeo", "trofeos.png", 3, TROFEOS.length), una("medalla", "medallas.png", 4, MEDALLAS.length)]);
  }

  function medalla(id, alto = 16, bloqueada = false) {
    const d = POR_ID[id];
    if (!d) return "";
    const trofeo = d.nivel === "trofeo", H = HOJAS[trofeo ? "trofeo" : "medalla"];
    const clase = `medalla${trofeo ? " trofeo" : ""}${bloqueada ? " bloq" : ""}`;
    const tit = ` title="${trofeo ? "Trofeo: " : ""}${d.nombre} — ${d.desc}"`;
    if (H) {
      const k = alto / H.h, col = d.i % H.cols, fila = Math.floor(d.i / H.cols);
      return `<span class="${clase}"${tit} style="width:${(H.w * k).toFixed(1)}px;height:${alto}px;background:url('${H.src}') ${(-col * H.w * k).toFixed(1)}px ${(-fila * H.h * k).toFixed(1)}px / ${(H.aw * k).toFixed(1)}px ${(H.ah * k).toFixed(1)}px no-repeat"></span>`;
    }
    const svg = global.Avatares.pixelArte(mapa(id), METAL[bloqueada ? "gris" : trofeo ? "oro" : d.nivel], alto, "medalla-svg");
    return `<span class="${clase}"${tit}>${svg}</span>`;
  }

  global.Logros = { DEFS, TROFEOS, MEDALLAS, POR_ID, calcular, diasValidos, ordenadas, medalla, cargar };
})(typeof window !== "undefined" ? window : globalThis);
