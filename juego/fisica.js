// Física del personaje. Sin three.js ni DOM: la usan el juego y las pruebas de Node (test/) exactamente igual.
//
// Ejes como en three.js y en Mundos-: x y z en el suelo, y hacia arriba, en metros.
// El personaje es un cilindro vertical: los pies en `pos.y`, radio RADIO y altura ALTO.
//
// Modos del cuerpo (c.modo):
//   suelo     de pie o corriendo, con inercia y derrape
//   aire      saltando o cayendo (con control en el aire)
//   desliza   deslizándose (agachado corriendo, o en hielo, arena o barro en cuesta)
//   pared     pegado a una pared en el aire, bajando despacio (salto de pared)
//   colgado   agarrado a un borde; arriba o salto para subir, agacharse para soltarse
//   nado      nadando en agua nadable
//   tirolina  colgado del cable
//   escalera  subiendo o bajando por una escalera de mano
// Saltos: normal (altura variable, coyote, salto guardado), largo (corriendo + agacharse), voltereta (quieto +
// agacharse), doble (en el aire), de pared, de agua (brazada para salir) y rebote (trampolines).
// Habilidades (c.habilidades, más los potenciadores temporales c.poten): salto_largo, salto_pared, deslizar,
// doble_salto, planeador, impulso (empujón en el aire), velocidad, iman. Las medidas están en AJUSTES y en
// docs/HABILIDADES.md. Al dejar una plataforma que se mueve, el cuerpo se lleva su velocidad; si se mueve contra él,
// lo empuja.

// --- Ajustes del movimiento ---
// Medidos para Escenario.SALTO (5 m en horizontal y 2,4 m de subida): con carrerilla el salto completo pasa 5,8 m
// subiendo 2,4 m a la vez, y a la misma altura más de 7 m. test/fisica.test.js lo comprueba.
export const AJUSTES = {
  RADIO: 0.35,            // radio del cilindro del personaje
  ALTO: 1.75,             // altura (para los golpes de cabeza)
  VEL_MAX: 8.5,           // m/s corriendo
  ACEL_SUELO: 38,         // m/s² al arrancar
  FRENADA_SUELO: 46,      // m/s² al soltar el mando
  FRENADA_GIRO: 70,       // m/s² al cambiar de sentido (derrape)
  ACEL_AIRE: 22,          // control en el aire
  FRENO_AIRE: 0.25,       // × ACEL_AIRE al soltar el mando en el aire (se conserva el impulso; para frenar, mando atrás)
  GRAVEDAD: 28,           // m/s² subiendo con el botón pulsado
  GRAVEDAD_CAIDA: 1.3,    // × la gravedad al caer (salto más vivo)
  GRAVEDAD_CORTE: 3.4,    // × la gravedad al subir con el botón suelto (salto corto)
  ALTURA_SALTO: 3.4,      // m que sube el salto completo
  V_TERMINAL: 32,         // m/s de caída máxima
  COYOTE: 0.12,           // s para saltar después de dejar el borde
  BUFFER: 0.14,           // s que se guarda una pulsación de salto antes de tocar el suelo
  PELDANO: 0.45,          // m que se suben andando sin saltar (bordillos, piedras)
  PEGARSE: 0.45,          // m que se baja andando sin despegarse del suelo (cuestas abajo)…
  PENDIENTE_BAJADA: 1.3,  // …si la cuesta no es más empinada que esto (tangente: 1,3 ≈ 52°)
  CAIDA_MAX: 6,           // m de caída por debajo del último suelo que cuenta como caer al vacío
  MARGEN_BORDE: 0.18,     // m de más alrededor de las plataformas para apoyarse (perdona los bordes)
  AGACHADO_VEL: 3,        // m/s andando agachado
  // salto largo (corriendo a más de LARGO_VEL_MIN, agacharse y saltar): ~10 m de largo (el normal, ~7,9)
  LARGO_VEL_MIN: 5, LARGO_VEL: 16, LARGO_ALTO: 1.6,
  // voltereta hacia atrás (quieto, agacharse y saltar): más alta que el salto normal
  VOLTERETA_ALTO: 4.3, VOLTERETA_ATRAS: 2.5,
  // doble salto: el segundo sube esto desde donde se dé
  DOBLE_ALTO: 2.2,
  // salto de pared
  PARED_CAIDA: 3,         // m/s como mucho bajando pegado a la pared
  PARED_ALTO: 3.0, PARED_IMPULSO: 7.5, PARED_CONTROL: 0.22,   // altura, empuje hacia fuera y s sin apenas control
  // agarrarse a un borde: el borde entre PELDANO y AGARRE_ALTO por encima de los pies
  AGARRE_ALTO: 1.75, TREPAR: 0.35,   // s que se tarda en subir
  // planeador
  PLANEO_CAIDA: 2.4, PLANEO_VEL: 7.5,
  // nadar
  NADO_VEL: 3.5, NADO_ACEL: 12, NADO_HONDO: 1.25,   // m bajo la superficie a los que flotan los pies
  NADO_SALTO: 1.7,        // m que sube la brazada para salir (llega a orillas de 0,6 m sobre el agua)
  // deslizar: tracción (× la aceleración en el suelo) y empuje cuesta abajo
  TRACCION: { hielo: 0.12, arena: 0.45, barro: 0.3, hierba: 0.6, desliza: 0.08, rodar: 0.55 },
  // rodar (el armadillo): se hace bola agachándose a más de RODAR_VEL_MIN y rueda hasta RODAR_VEL m/s
  RODAR_VEL_MIN: 1.5, RODAR_VEL: 15,
  EMPUJE_CUESTA: 18,      // m/s² por unidad de pendiente (tangente)
  DESLIZA_VEL_MIN: 6,     // m/s para empezar a deslizarse agachado
  // potenciador de velocidad
  VELOCIDAD_EXTRA: 1.35,
  // impulso en el aire (agacharse en el aire): velocidad horizontal y empujón hacia arriba
  IMPULSO_VEL: 13, IMPULSO_SUBE: 3,
  // tirolina
  TIROLINA_MANO: 2.0, TIROLINA_ALCANCE: 0.9, TIROLINA_VEL_MAX: 16,
  // escalera de mano
  ESCALERA_VEL: 3
};
const A = AJUSTES;
const vSalto = h => Math.sqrt(2 * A.GRAVEDAD * h);
A.V_SALTO = vSalto(A.ALTURA_SALTO);

// --- Mundo de colisión ---
// datos: { altura(x, z) → m, limite: tam/2, plataformas, aguas, zonas, vientos, geiseres, tirolinas }
// Plataforma: { id, x, z, rot (rad), ancho, fondo, arriba, abajo, forma: 'caja' | 'elipse',
//   alero (si es un tejado a dos aguas: arriba es la cumbrera, a lo largo del ancho),
//   atravesable (se cruza desde abajo y de lado, solo se pisa al caer encima: repisas de madera),
//   impulso (m: trampolín, rebota a esa altura), cae (s: cae al rato de pisarla),
//   mov: { tipo: 'vaiven' | 'circular', eje: [dx, dy, dz], amplitud, periodo, fase } }
// Agua: { id, x, z, rot, ancho, largo, nivel, nadable, lava, corriente: [vx, vz] (m/s) }
// Zona de deslizar: { x, z, rot, ancho, largo, superficie }
// Viento: { x, z, rot, ancho, largo (o radio), base, alto, dir: [dx, dy, dz], fuerza (m/s²) }
// Géiser: { x, z, radio, base, alto (m que lanza), periodo, activo (s encendido por periodo), fase }
// Tirolina: { a: {x, y, z}, b: {x, y, z} } (el cable, de a a b, bajando)
// Escalera de mano: { x, z, rot, ancho, base, alto } apoyada en una pared; se sube desde el lado al que mira (rot: 0 = +z)
export function crearMundo(datos) {
  const plataformas = datos.plataformas || [], aguas = datos.aguas || [];
  const CEL = 16, celdas = new Map(), moviles = [];
  const clave = (i, j) => i * 100003 + j;
  for (const p of plataformas) {
    p.c = Math.cos(p.rot || 0); p.s = Math.sin(p.rot || 0);
    p.dx = 0; p.dy = 0; p.dz = 0;
    if (p.mov || p.cae || p.anim) {   // las que se mueven, caen o se animan: aparte, siempre se miran (son pocas)
      p.base = { x: p.x, z: p.z, arriba: p.arriba, abajo: p.abajo };
      p.estado = 'quieta'; p.tPisada = 0; p.tEstado = 0;
      moviles.push(p); continue;
    }
    const r = Math.hypot(p.ancho, p.fondo) / 2 + 1;
    for (let i = Math.floor((p.x - r) / CEL); i <= Math.floor((p.x + r) / CEL); i++)
      for (let j = Math.floor((p.z - r) / CEL); j <= Math.floor((p.z + r) / CEL); j++) {
        const k = clave(i, j); if (!celdas.has(k)) celdas.set(k, []); celdas.get(k).push(p);
      }
  }
  const rect = o => { o.c = Math.cos(o.rot || 0); o.s = Math.sin(o.rot || 0); return o; };
  aguas.forEach(rect);
  const zonas = (datos.zonas || []).map(rect), vientos = (datos.vientos || []).map(rect);
  const geiseres = datos.geiseres || [], tirolinas = datos.tirolinas || [];
  const escaleras = (datos.escaleras || []).map(o => Object.assign(o, { nx: Math.sin(o.rot || 0), nz: Math.cos(o.rot || 0) }));
  const dentroRect = (o, x, z) => {
    const dx = x - o.x, dz = z - o.z;
    if (o.radio) return dx * dx + dz * dz <= o.radio * o.radio;
    const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
    return Math.abs(lx) <= o.ancho / 2 && Math.abs(lz) <= o.largo / 2;
  };
  const cercaFijas = (x, z) => celdas.get(clave(Math.floor(x / CEL), Math.floor(z / CEL)));
  const mundo = {
    altura: datos.altura, plataformas, aguas, zonas, vientos, geiseres, tirolinas, escaleras, moviles,
    limite: datos.limite || Infinity, t: 0,
    cerca(x, z) {
      const f = cercaFijas(x, z);
      if (!moviles.length) return f || VACIO;
      const m = moviles.filter(p => !p.oculta);
      return f ? f.concat(m) : m;
    },
    // ¿está (x, z) dentro de la planta de la plataforma, agrandada «margen» metros?
    dentro(p, x, z, margen) {
      const dx = x - p.x, dz = z - p.z;
      // a coordenadas de la plataforma (rotación como Object3D.rotation.y de three.js)
      const lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c;
      const ax = p.ancho / 2 + margen, az = p.fondo / 2 + margen;
      if (p.forma === 'elipse') return (lx * lx) / (ax * ax) + (lz * lz) / (az * az) <= 1;
      return Math.abs(lx) <= ax && Math.abs(lz) <= az;
    },
    // Agua en (x, z): { nivel, nadable, lava, corriente } o null
    agua(x, z) { for (const a of aguas) if (dentroRect(a, x, z)) return a; return null; },
    // Superficie que hace deslizar en (x, z) o null
    zona(x, z) { for (const o of zonas) if (dentroRect(o, x, z)) return o.superficie || 'hielo'; return null; },
    // Viento en (x, z, y): aceleración [ax, ay, az] o null
    viento(x, z, y) {
      for (const o of vientos) if (y >= (o.base == null ? -Infinity : o.base) && y <= (o.base == null ? Infinity : o.base + o.alto) && dentroRect(o, x, z))
        return [o.dir[0] * o.fuerza, o.dir[1] * o.fuerza, o.dir[2] * o.fuerza];
      return null;
    },
    // Géiser encendido en (x, z, y): altura hasta la que empuja o null
    geiser(x, z, y) {
      for (const g of geiseres) {
        if ((x - g.x) ** 2 + (z - g.z) ** 2 > g.radio * g.radio || y < g.base - 0.5 || y > g.base + g.alto) continue;
        if (geiserActivo(g, mundo.t)) return g.base + g.alto;
      }
      return null;
    },
    // Avanza el tiempo: plataformas que se mueven y que caen
    actualizar(dt) {
      mundo.t += dt;
      for (const p of moviles) moverPlataforma(p, mundo.t, dt, mundo);
    }
  };
  return mundo;
}
const VACIO = [];

export function geiserActivo(g, t) {
  if (!g.periodo) return true;
  const u = ((t / g.periodo + (g.fase || 0)) % 1 + 1) % 1;
  return u * g.periodo < (g.activo == null ? g.periodo / 2 : g.activo);
}

// Posición de una plataforma que se mueve en el tiempo t (la misma fórmula que documenta Mundos-)
export function posicionMovil(p, t) {
  const m = p.mov, b = p.base;
  if (!m) return { x: b.x, z: b.z, y: 0 };
  const w = 2 * Math.PI * (t / m.periodo + (m.fase || 0));
  if (m.tipo === 'circular') return { x: b.x + Math.cos(w) * m.amplitud, z: b.z + Math.sin(w) * m.amplitud, y: 0 };
  const e = m.eje || [1, 0, 0], k = Math.sin(w) * m.amplitud;
  return { x: b.x + e[0] * k, y: e[1] * k, z: b.z + e[2] * k };
}

function moverPlataforma(p, t, dt, mundo) {
  const x0 = p.x, z0 = p.z, a0 = p.arriba;
  // animadas (pruebas): una función pone su posición, giro, altura, si está y si es sólida
  if (p.anim) {
    const r0 = p.rot || 0;
    p.anim(p, t, dt, mundo);
    p.c = Math.cos(p.rot || 0); p.s = Math.sin(p.rot || 0);
    p.drot = (p.rot || 0) - r0;
    p.dx = p.x - x0; p.dz = p.z - z0; p.dy = p.arriba - a0;
    p.pisada = false;
    return;
  }
  const q = posicionMovil(p, t);
  let caida = 0;
  if (p.cae) {
    // quieta → tiembla (pisada durante «cae» s) → cae (1,5 s, y desaparece) → oculta (vuelve a los 4 s)
    p.tEstado += dt;
    if (p.estado === 'quieta' && p.pisada) { p.tPisada += dt; if (p.tPisada >= p.cae) { p.estado = 'cae'; p.tEstado = 0; p.vy = 0; } }
    else if (p.estado === 'quieta') p.tPisada = Math.max(0, p.tPisada - dt * 0.5);
    if (p.estado === 'cae') { p.vy = (p.vy || 0) + A.GRAVEDAD * 2 * dt; p.hundido = (p.hundido || 0) + p.vy * dt; if (p.tEstado > 1.5) { p.estado = 'oculta'; p.oculta = true; p.tEstado = 0; } }
    if (p.estado === 'oculta' && p.tEstado > 4) { p.estado = 'quieta'; p.oculta = false; p.hundido = 0; p.tPisada = 0; }
    caida = p.hundido || 0;
  }
  p.pisada = false;
  p.x = q.x; p.z = q.z;
  p.arriba = p.base.arriba + q.y - caida; p.abajo = p.base.abajo + q.y - caida;
  p.dx = p.x - x0; p.dz = p.z - z0; p.dy = p.arriba - a0;
}

// Altura de la cara de arriba de una plataforma en (x, z): plana, o un tejado a dos aguas (del alero a la cumbrera,
// que va a lo largo del ancho, en el centro del fondo)
export function arribaEn(p, x, z) {
  if (p.alero == null && !p.rampa && !p.inclina) return p.arriba;
  const lz = (x - p.x) * p.s + (z - p.z) * p.c;
  // balancín: inclinado «inclina» rad a lo largo del fondo, con «arriba» en el centro
  if (p.inclina) return p.arriba + Math.tan(p.inclina) * Math.max(-p.fondo / 2, Math.min(p.fondo / 2, lz));
  // rampa: sube a lo largo del fondo (z local), de «abajo» en −fondo/2 a «arriba» en +fondo/2
  if (p.rampa) return p.abajo + (p.arriba - p.abajo) * Math.min(1, Math.max(0, (lz + p.fondo / 2) / p.fondo));
  return p.alero + (p.arriba - p.alero) * Math.max(0, 1 - Math.abs(lz) / (p.fondo / 2));
}

const PUNTOS_APOYO = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

// Suelo más alto bajo el personaje que no esté por encima de yMax: { h, plataforma }
export function sueloBajo(mundo, x, z, yMax) {
  const r = A.RADIO * 0.55;
  let h = -Infinity, plat = null;
  for (const [ox, oz] of PUNTOS_APOYO) {
    const t = mundo.altura(x + ox * r, z + oz * r);
    if (t <= yMax && t > h) h = t;
  }
  if (h === -Infinity) h = mundo.altura(x, z); // dentro de una pared: el suelo del centro
  for (const p of mundo.cerca(x, z)) {
    const a = arribaEn(p, x, z);
    if (a <= yMax && a > h && mundo.dentro(p, x, z, A.MARGEN_BORDE)) { h = a; plat = p; }
  }
  return { h, plataforma: plat };
}

// ¿Choca el personaje (pies en y) contra una pared en (x, z) moviéndose en la dirección (dx, dz)? Devuelve
// null o { tipo: 'terreno' | 'plataforma', h (altura de lo que tapa), p }
function choca(mundo, x, z, y, dx, dz, peldano = A.PELDANO, ignorar = null) {
  const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
  // terreno: el punto de delante (y dos a los lados, a 45°) no puede estar más alto que un peldaño
  const lim = y + peldano;
  for (const [a, b] of [[ux, uz], [ux * 0.7 - uz * 0.7, uz * 0.7 + ux * 0.7], [ux * 0.7 + uz * 0.7, uz * 0.7 - ux * 0.7]]) {
    const h = mundo.altura(x + a * A.RADIO, z + b * A.RADIO);
    if (h > lim) return { tipo: 'terreno', h };
  }
  // plataformas: el cuerpo (de los pies a la cabeza) se mete en su volumen (las atravesables, no)
  for (const p of mundo.cerca(x, z)) {
    if (p === ignorar || p.atravesable || p.abajo >= y + A.ALTO) continue;
    const a = arribaEn(p, x, z);
    if (a <= lim) continue;
    if (mundo.dentro(p, x, z, A.RADIO)) return { tipo: 'plataforma', h: a, p };
  }
  return null;
}

// Pendiente del terreno en (x, z): [gx, gz] (subida por metro en x y en z)
function pendiente(mundo, x, z) {
  const e = 0.6;
  return [(mundo.altura(x + e, z) - mundo.altura(x - e, z)) / (2 * e), (mundo.altura(x, z + e) - mundo.altura(x, z - e)) / (2 * e)];
}
// La de la cuesta por la que se anda: en un borde o un cortado (más empinado de lo que se baja andando) no empuja
function pendienteSuelo(mundo, x, z) {
  const g = pendiente(mundo, x, z);
  return Math.hypot(g[0], g[1]) > A.PENDIENTE_BAJADA ? [0, 0] : g;
}

// --- Cuerpo del personaje ---
export function crearCuerpo(x, y, z, rumbo, habilidades) {
  return {
    pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 },
    rumbo: rumbo || 0,           // hacia dónde mira (rad; 0 = +z)
    modo: 'suelo', enSuelo: true, tCoyote: A.COYOTE, tBuffer: 0, saltando: false, cortado: false,
    salto: null,                 // tipo del último salto: normal, largo, voltereta, doble, pared, agua, rebote
    ySuelo: y,                   // altura del último suelo firme (para saber si cae al vacío)
    plataforma: null, tAire: 0, vyAterrizaje: 0, agachado: false,
    habilidades: new Set(habilidades || []), poten: {},
    saltosAire: 0, puedePlanear: false, planeando: false,
    pared: null, tPared: 0, tControl: 0,
    borde: null, tTrepar: 0, tirolina: null, tSinTirolina: 0, sueloAgua: false
  };
}
export const tiene = (c, h) => c.habilidades.has(h) || (c.poten[h] > 0);

// Un paso de simulación (dt ≤ 1/60; el juego usa pasos fijos de 1/120 s).
// entrada: { x, z } dirección deseada en el mundo (longitud 0–1), salto (botón pulsado), saltoPulsado (se acaba
// de pulsar), agachar (botón pulsado). Devuelve la lista de eventos: salto, salto_largo, voltereta, doble_salto,
// salto_pared, pared, borde, trepa, aterriza, rebote, chapuzon, sale_agua, desliza, tirolina, suelta, planeo,
// cabeza, agua (caída a agua no nadable o lava), vacio.
export function pasoFisica(c, e, mundo, dt) {
  const ev = [];
  for (const k in c.poten) { c.poten[k] -= dt; if (c.poten[k] <= 0) delete c.poten[k]; }
  if (e.saltoPulsado) c.tBuffer = A.BUFFER; else c.tBuffer -= dt;
  c.tControl = Math.max(0, c.tControl - dt);
  c.tSinTirolina = Math.max(0, c.tSinTirolina - dt);
  // la plataforma en la que está de pie lo lleva consigo
  const pl = c.plataforma;
  if (pl && (c.modo === 'suelo' || c.modo === 'desliza') && pl.estado !== 'cae') {
    if (pl.dx || pl.dy || pl.dz) { c.pos.x += pl.dx; c.pos.z += pl.dz; c.pos.y += pl.dy; }
    // gira con ella (plataformas giratorias)
    if (pl.drot) {
      const ox = c.pos.x - pl.x, oz = c.pos.z - pl.z, cs = Math.cos(pl.drot), sn = Math.sin(pl.drot);
      c.pos.x = pl.x + ox * cs + oz * sn; c.pos.z = pl.z - ox * sn + oz * cs; c.rumbo += pl.drot;
    }
    // cintas y troncos que ruedan: arrastran
    if (pl.arrastre) { c.pos.x += pl.arrastre.x * dt; c.pos.z += pl.arrastre.z * dt; }
  }
  if (pl && (pl.cae || pl.anim)) { pl.pisada = true; pl.pisadaEn = c.pos; }

  if (c.modo === 'tirolina') pasoTirolina(c, e, mundo, dt, ev);
  else if (c.modo === 'escalera') pasoEscalera(c, e, mundo, dt, ev);
  else if (c.modo === 'colgado') pasoColgado(c, e, mundo, dt, ev);
  else if (c.modo === 'nado') pasoNado(c, e, mundo, dt, ev);
  else pasoNormal(c, e, mundo, dt, ev);
  c.enSuelo = c.modo === 'suelo' || c.modo === 'desliza';
  if (c.enSuelo) { c.ySuelo = c.pos.y; c.tAire = 0; }
  else if (c.modo === 'aire' || c.modo === 'pared') { c.tAire += dt; if (c.planeando) c.ySuelo = Math.min(c.ySuelo, c.pos.y); }   // bajar planeando no es caer
  else { c.ySuelo = c.pos.y; c.tAire = 0; }
  // vacío: muy por debajo del último suelo
  if (c.modo === 'aire' && c.pos.y < c.ySuelo - A.CAIDA_MAX) ev.push('vacio');
  return ev;
}

// Al dejar una plataforma que se mueve (saltando o andando), el cuerpo se lleva su velocidad
function heredarPlataforma(c, dt) {
  const p = c.plataforma;
  if (!p || p.estado === 'cae' || !(p.dx || p.dz || p.dy)) return;
  c.vel.x += p.dx / dt; c.vel.z += p.dz / dt; c.vel.y += Math.max(0, p.dy / dt);
}
// Una plataforma que se mueve contra el cuerpo lo empuja (en vez de atravesarlo)
function empujarPlataformas(c, mundo) {
  for (const p of mundo.moviles) {
    if (p === c.plataforma || p.oculta || p.atravesable || p.noEmpuja || !(p.dx || p.dz)) continue;
    if (p.arriba <= c.pos.y + A.PELDANO || p.abajo >= c.pos.y + A.ALTO) continue;
    if (!mundo.dentro(p, c.pos.x, c.pos.z, A.RADIO)) continue;
    const nx = c.pos.x + p.dx, nz = c.pos.z + p.dz;
    if (!choca(mundo, nx, nz, c.pos.y, p.dx, p.dz, A.PELDANO, p)) { c.pos.x = nx; c.pos.z = nz; }
  }
}

// --- Suelo y aire ---
function pasoNormal(c, e, mundo, dt, ev) {
  if (mundo.moviles.length) empujarPlataformas(c, mundo);
  const enSuelo = c.modo === 'suelo' || c.modo === 'desliza';
  if (enSuelo) c.tCoyote = A.COYOTE; else c.tCoyote -= dt;
  let ix = e.x || 0, iz = e.z || 0;
  const m = Math.hypot(ix, iz);
  if (m > 1) { ix /= m; iz /= m; }
  const vh = Math.hypot(c.vel.x, c.vel.z);
  c.agachado = !!e.agachar && enSuelo;
  const velMax = A.VEL_MAX * (tiene(c, 'velocidad') ? A.VELOCIDAD_EXTRA : 1);

  // 1. Deslizarse: agachado corriendo, o en una zona resbaladiza en cuesta
  const zona = enSuelo ? mundo.zona(c.pos.x, c.pos.z) : null;
  const [gx, gz] = enSuelo ? pendienteSuelo(mundo, c.pos.x, c.pos.z) : [0, 0];
  const cuesta = Math.hypot(gx, gz);
  if (enSuelo) {
    // (con «rodar», el armadillo se hace bola en cuanto se agacha andando)
    const empieza = (e.agachar && vh > (tiene(c, 'rodar') ? A.RODAR_VEL_MIN : A.DESLIZA_VEL_MIN)) || (zona && cuesta > 0.2);
    if (c.modo === 'suelo' && empieza) { c.modo = 'desliza'; ev.push('desliza'); }
    else if (c.modo === 'desliza' && !(zona && cuesta > 0.2) && (!e.agachar || vh < 1.5)) c.modo = 'suelo';
  }

  // 2. Velocidad horizontal
  if (c.modo === 'desliza') {
    // poca tracción, empuje cuesta abajo; con la habilidad «deslizar» se dirige mejor
    // rodando hecho bola: buena tracción, acelera hasta RODAR_VEL y se dirige bien
    const rueda = tiene(c, 'rodar');
    const trac = rueda ? A.TRACCION.rodar : zona ? A.TRACCION[zona] || 0.3 : A.TRACCION.desliza;
    const control = rueda || tiene(c, 'deslizar') ? 1 : 0.5;
    const ax = ix * velMax * 2 * trac * control - gx * A.EMPUJE_CUESTA - c.vel.x * 0.15;
    const az = iz * velMax * 2 * trac * control - gz * A.EMPUJE_CUESTA - c.vel.z * 0.15;
    c.vel.x += ax * dt; c.vel.z += az * dt;
    const v = Math.hypot(c.vel.x, c.vel.z), vmax = rueda ? A.RODAR_VEL : 18;
    if (v > vmax) { c.vel.x *= vmax / v; c.vel.z *= vmax / v; }
    if (v > 0.5) c.rumbo = Math.atan2(c.vel.x, c.vel.z);
  } else {
    let objetivo = velMax;
    if (c.agachado) objetivo = A.AGACHADO_VEL;
    // en el aire se conserva el impulso de más (salto largo, rebotes) mientras se siga empujando
    if (!enSuelo && vh > objetivo && m > 0.3 && (ix * c.vel.x + iz * c.vel.z) / vh > 0.5) objetivo = vh;
    if (c.planeando) objetivo = Math.max(A.PLANEO_VEL, Math.min(vh, A.PLANEO_VEL * 1.3));
    const qx = ix * objetivo, qz = iz * objetivo;
    let acel;
    if (enSuelo) acel = m < 0.05 ? A.FRENADA_SUELO : (qx * c.vel.x + qz * c.vel.z < 0 ? A.FRENADA_GIRO : A.ACEL_SUELO);
    else acel = A.ACEL_AIRE * (c.tControl > 0 ? 0.25 : 1) * (m < 0.05 ? A.FRENO_AIRE : 1);
    if (enSuelo && zona) acel *= (A.TRACCION[zona] || 1);
    const ex = qx - c.vel.x, ez = qz - c.vel.z, el = Math.hypot(ex, ez), dv = acel * dt;
    if (el <= dv) { c.vel.x = qx; c.vel.z = qz; } else { c.vel.x += ex / el * dv; c.vel.z += ez / el * dv; }
    if (m > 0.05 && c.salto !== 'voltereta' && c.tControl <= 0) c.rumbo = Math.atan2(ix, iz);
  }

  // 3. Saltos
  if (c.tBuffer > 0 && c.tCoyote > 0) {
    // desde el suelo (o justo después de dejarlo)
    const v = Math.hypot(c.vel.x, c.vel.z);
    if (e.agachar && v > A.LARGO_VEL_MIN && tiene(c, 'salto_largo')) {
      c.vel.x = c.vel.x / v * A.LARGO_VEL; c.vel.z = c.vel.z / v * A.LARGO_VEL;
      c.vel.y = vSalto(A.LARGO_ALTO); c.salto = 'largo'; ev.push('salto_largo');
    } else if (e.agachar && v < 2 && tiene(c, 'salto_largo')) {
      c.vel.x = -Math.sin(c.rumbo) * A.VOLTERETA_ATRAS; c.vel.z = -Math.cos(c.rumbo) * A.VOLTERETA_ATRAS;
      c.vel.y = vSalto(A.VOLTERETA_ALTO); c.salto = 'voltereta'; ev.push('voltereta');
    } else { c.vel.y = A.V_SALTO; c.salto = 'normal'; ev.push('salto'); }
    heredarPlataforma(c, dt);
    c.modo = 'aire'; c.tCoyote = 0; c.tBuffer = 0; c.saltando = true; c.cortado = false;
    c.saltosAire = 0; c.puedePlanear = false; c.planeando = false;
  } else if (c.modo === 'aire' || c.modo === 'pared') {
    if (e.saltoPulsado && c.tPared > 0 && c.pared && tiene(c, 'salto_pared')) {
      // salto de pared: hacia arriba y hacia fuera
      c.vel.y = vSalto(A.PARED_ALTO);
      c.vel.x = c.pared.nx * A.PARED_IMPULSO; c.vel.z = c.pared.nz * A.PARED_IMPULSO;
      c.rumbo = Math.atan2(c.pared.nx, c.pared.nz);
      c.modo = 'aire'; c.tPared = 0; c.pared = null; c.tControl = A.PARED_CONTROL;
      c.salto = 'pared'; c.saltando = true; c.cortado = false; c.saltosAire = 0; c.tBuffer = 0; c.impulsoUsado = false;
      ev.push('salto_pared');
    } else if (e.saltoPulsado && c.saltosAire < 1 && tiene(c, 'doble_salto')) {
      c.vel.y = vSalto(A.DOBLE_ALTO); c.saltosAire++; c.salto = 'doble'; c.saltando = true; c.cortado = false;
      // cambia de dirección en el aire hacia donde se empuje
      if (m > 0.3) { const v = Math.max(Math.hypot(c.vel.x, c.vel.z), velMax * 0.8); c.vel.x = ix * v; c.vel.z = iz * v; }
      c.tBuffer = 0; c.puedePlanear = true; ev.push('doble_salto');
    } else if (e.saltoPulsado && tiene(c, 'planeador')) { c.puedePlanear = true; c.tBuffer = 0; }
  }
  const planeaba = c.planeando;
  // impulso en el aire: al pulsar agacharse en el aire, un empujón horizontal (una vez por salto)
  if ((c.modo === 'aire' || c.modo === 'pared') && e.agachar && !c.agacharAntes && !c.impulsoUsado && tiene(c, 'impulso')) {
    let dx = ix, dz = iz; if (Math.hypot(dx, dz) < 0.3) { dx = Math.sin(c.rumbo); dz = Math.cos(c.rumbo); }
    const l = Math.hypot(dx, dz);
    c.vel.x = dx / l * A.IMPULSO_VEL; c.vel.z = dz / l * A.IMPULSO_VEL; c.vel.y = Math.max(c.vel.y, A.IMPULSO_SUBE);
    c.rumbo = Math.atan2(dx, dz); c.impulsoUsado = true; c.modo = 'aire'; c.salto = 'impulso'; c.saltando = false;
    ev.push('impulso');
  }
  c.agacharAntes = !!e.agachar;
  // planear: con el botón de salto mantenido mientras se cae (o pulsándolo otra vez en el aire)
  c.planeando = c.modo === 'aire' && !!e.salto && c.vel.y < 0 && tiene(c, 'planeador');
  if (c.planeando && !planeaba) ev.push('planeo');
  if (!e.salto) c.puedePlanear = c.puedePlanear && tiene(c, 'planeador');

  // 4. Gravedad, viento y géiseres
  if (c.modo === 'aire' || c.modo === 'pared') {
    let g = A.GRAVEDAD;
    if (c.vel.y > 0) { if (c.saltando && !e.salto && (c.salto === 'normal' || c.salto === 'doble' || c.salto === 'pared')) { g *= A.GRAVEDAD_CORTE; c.cortado = true; } }
    else g *= A.GRAVEDAD_CAIDA;
    if (c.planeando) {
      // planeando: cae despacio (y si venía cayendo deprisa, frena en un momento)
      if (c.vel.y > -A.PLANEO_CAIDA) c.vel.y = Math.max(c.vel.y - g * 0.3 * dt, -A.PLANEO_CAIDA);
      else c.vel.y += (-A.PLANEO_CAIDA - c.vel.y) * Math.min(1, 7 * dt);
    } else c.vel.y = Math.max(c.vel.y - g * dt, -A.V_TERMINAL);
    if (c.modo === 'pared' && c.vel.y < -A.PARED_CAIDA) c.vel.y = -A.PARED_CAIDA;
  }
  const w = mundo.viento(c.pos.x, c.pos.z, c.pos.y);
  if (w) {
    const k = enSuelo ? 0.35 : (c.planeando ? 1.6 : 1);
    c.vel.x += w[0] * k * dt; c.vel.z += w[2] * k * dt;
    if (!enSuelo) c.vel.y += w[1] * k * dt;
    else if (w[1] * k > A.GRAVEDAD * 0.6) { c.vel.y = w[1] * k * dt; c.modo = 'aire'; }   // una corriente fuerte levanta
  }
  const tope = mundo.geiser(c.pos.x, c.pos.z, c.pos.y);
  if (tope != null) {
    const v = vSalto(Math.max(0.3, tope - c.pos.y)) + 1;
    if (c.vel.y < v) { c.vel.y = Math.min(v, c.vel.y + 90 * dt); if (c.modo !== 'aire') { c.modo = 'aire'; c.salto = 'rebote'; c.saltando = false; ev.push('rebote'); } }
  }

  // 5. Movimiento horizontal con choques (deslizando por las paredes)
  const y0 = c.pos.y, x0 = c.pos.x, z0 = c.pos.z, mx = c.vel.x * dt, mz = c.vel.z * dt;
  let golpe = null;
  if (mx || mz) {
    const g1 = choca(mundo, c.pos.x + mx, c.pos.z + mz, y0, mx, mz);
    if (!g1) { c.pos.x += mx; c.pos.z += mz; }
    else {
      golpe = { g: g1, dx: mx, dz: mz };
      if (mx && !choca(mundo, c.pos.x + mx, c.pos.z, y0, mx, 0)) { c.pos.x += mx; c.vel.z = 0; }
      else if (mz && !choca(mundo, c.pos.x, c.pos.z + mz, y0, 0, mz)) { c.pos.z += mz; c.vel.x = 0; }
      else { c.vel.x = 0; c.vel.z = 0; }
    }
  }
  const L = mundo.limite - A.RADIO;
  if (Math.abs(c.pos.x) > L) { c.pos.x = Math.sign(c.pos.x) * L; c.vel.x = 0; }
  if (Math.abs(c.pos.z) > L) { c.pos.z = Math.sign(c.pos.z) * L; c.vel.z = 0; }

  // 6. En el aire contra una pared: agarrarse al borde, o pegarse (salto de pared)
  const pisando = c.modo === 'suelo' || c.modo === 'desliza';   // después de los saltos de este paso
  if (!pisando && golpe) {
    const l = Math.hypot(golpe.dx, golpe.dz), ux = golpe.dx / l, uz = golpe.dz / l;
    const borde = c.vel.y <= 0 ? buscarBorde(mundo, c.pos.x, c.pos.z, y0, ux, uz) : null;
    if (borde && !e.agachar) {
      c.modo = 'colgado'; c.borde = borde; c.vel.x = c.vel.y = c.vel.z = 0; c.pos.y = borde.h - A.AGARRE_ALTO;
      c.rumbo = Math.atan2(ux, uz); c.tTrepar = 0; ev.push('borde');
      return;
    }
    if (tiene(c, 'salto_pared') && c.vel.y < 3) {
      let nx = -ux, nz = -uz;
      if (golpe.g.tipo === 'terreno') { const [px, pz] = pendiente(mundo, c.pos.x + ux * A.RADIO, c.pos.z + uz * A.RADIO); const pl = Math.hypot(px, pz); if (pl > 0.5) { nx = -px / pl; nz = -pz / pl; } }
      if (c.modo !== 'pared') ev.push('pared');
      c.modo = 'pared'; c.pared = { nx, nz }; c.tPared = 0.15; c.rumbo = Math.atan2(-nx, -nz);
    }
  }
  if (c.modo === 'pared') { c.tPared -= dt; if (c.tPared <= 0) { c.modo = 'aire'; } }

  // 7. Movimiento vertical: aterrizar, seguir el suelo o caer
  c.pos.y += c.vel.y * dt;
  if (c.vel.y > 0) for (const p of mundo.cerca(c.pos.x, c.pos.z)) {
    if (p.atravesable) continue;
    const cab = c.pos.y + A.ALTO;
    if (y0 + A.ALTO <= p.abajo + 0.05 && cab > p.abajo && mundo.dentro(p, c.pos.x, c.pos.z, -0.05)) {
      c.pos.y = p.abajo - A.ALTO; c.vel.y = 0; ev.push('cabeza');
    }
  }
  // al caer se apoya también en lo que asome hasta un peldaño por encima de los pies (bordes que se rozan)
  const yMax = pisando ? y0 + A.PELDANO : (c.vel.y <= 0 ? y0 + A.PELDANO : y0 + 0.02);
  const s = sueloBajo(mundo, c.pos.x, c.pos.z, yMax);
  if (c.vel.y <= 0 && c.pos.y <= s.h) {
    if (!pisando) { c.vyAterrizaje = c.vel.y; ev.push('aterriza'); }
    c.pos.y = s.h; c.vel.y = 0; if (c.modo !== 'desliza') c.modo = 'suelo';
    c.saltando = false; c.salto = null; c.planeando = false; c.puedePlanear = false; c.saltosAire = 0; c.pared = null; c.impulsoUsado = false;
    // trampolín
    if (s.plataforma && s.plataforma.impulso) {
      c.vel.y = vSalto(s.plataforma.impulso * (e.salto ? 1.15 : 1)); c.modo = 'aire'; c.salto = 'rebote'; c.saltando = false;
      ev.push('rebote');
    }
  } else if (pisando && c.vel.y <= 0 && y0 - s.h <= Math.min(A.PEGARSE, 0.03 + A.PENDIENTE_BAJADA * Math.hypot(c.pos.x - x0, c.pos.z - z0))) {
    // cuesta abajo se sigue pegado al suelo, pero solo si la pendiente se puede bajar andando; por un cortado, se cae
    c.pos.y = s.h; c.vel.y = 0;
  } else if (pisando) { c.modo = 'aire'; c.salto = null; heredarPlataforma(c, dt); }
  c.plataforma = (c.modo === 'suelo' || c.modo === 'desliza') ? s.plataforma : null;

  // 8. Agua: nadar o caer
  const a = mundo.agua(c.pos.x, c.pos.z);
  if (a) {
    if ((!a.nadable || a.lava) && c.pos.y < a.nivel - 0.25) ev.push('agua');
    else if (a.nadable && !a.lava && c.pos.y < a.nivel - A.NADO_HONDO + 0.05 && s.h < a.nivel - A.NADO_HONDO) {
      c.modo = 'nado'; c.vel.y *= 0.25; c.salto = null; c.planeando = false; ev.push('chapuzon');
    }
  }
  // tirolina: si las manos pasan cerca del cable
  if (c.modo === 'aire' && c.tSinTirolina <= 0 && mundo.tirolinas.length) agarrarTirolina(c, mundo, ev);
  // escalera de mano: empujando hacia ella, de pie o en el aire
  if ((c.modo === 'suelo' || c.modo === 'aire') && c.tSinTirolina <= 0 && mundo.escaleras.length) agarrarEscalera(c, e, mundo, ev);
}

// --- Escalera de mano ---
function agarrarEscalera(c, e, mundo, ev) {
  const ix = e.x || 0, iz = e.z || 0;
  if (Math.hypot(ix, iz) < 0.3) return;
  for (const l of mundo.escaleras) {
    const dx = c.pos.x - l.x, dz = c.pos.z - l.z;
    const fuera = dx * l.nx + dz * l.nz, lado = dx * l.nz - dz * l.nx;     // distancia a la pared y a lo ancho
    if (fuera < 0 || fuera > 0.8 || Math.abs(lado) > l.ancho / 2 + 0.15) continue;
    if (c.pos.y < l.base - 0.3 || c.pos.y > l.base + l.alto - 0.6) continue;
    if (ix * -l.nx + iz * -l.nz < 0.5) continue;                           // empujando hacia la escalera
    c.modo = 'escalera'; c.escalera = l; c.vel.x = c.vel.y = c.vel.z = 0;
    c.pos.x = l.x + l.nx * 0.42 + l.nz * lado; c.pos.z = l.z + l.nz * 0.42 - l.nx * lado;
    c.rumbo = Math.atan2(-l.nx, -l.nz); c.salto = null; c.planeando = false;
    ev.push('escalera');
    return;
  }
}
function pasoEscalera(c, e, mundo, dt, ev) {
  const l = c.escalera, ix = e.x || 0, iz = e.z || 0;
  // hacia la escalera = subir, hacia atrás = bajar
  const sube = ix * -l.nx + iz * -l.nz;
  c.vel.x = c.vel.z = 0;
  c.vel.y = Math.abs(sube) > 0.2 ? Math.sign(sube) * A.ESCALERA_VEL * Math.min(1, Math.abs(sube) * 1.3) : 0;
  c.pos.y += c.vel.y * dt;
  const arriba = l.base + l.alto;
  if (e.saltoPulsado) {   // saltar: hacia atrás, separándose de la pared
    c.modo = 'aire'; c.escalera = null; c.vel.x = l.nx * 4; c.vel.z = l.nz * 4; c.vel.y = A.V_SALTO * 0.75;
    c.salto = 'normal'; c.saltando = true; c.cortado = false; c.tSinTirolina = 0.3; c.tBuffer = 0; c.rumbo = Math.atan2(l.nx, l.nz);
    ev.push('salto'); return;
  }
  if (e.agachar) { c.modo = 'aire'; c.escalera = null; c.tSinTirolina = 0.4; return; }
  if (c.pos.y >= arriba - 0.15) {
    // arriba: pasar por encima, al otro lado de la pared
    const x = l.x - l.nx * 0.7, z = l.z - l.nz * 0.7, s = sueloBajo(mundo, x, z, arriba + A.PELDANO);
    c.pos.x = x; c.pos.z = z; c.pos.y = s.h; c.modo = 'suelo'; c.escalera = null; c.plataforma = s.plataforma; c.vel.y = 0;
    ev.push('aterriza'); return;
  }
  const s = sueloBajo(mundo, c.pos.x, c.pos.z, c.pos.y + 0.05);
  if (c.pos.y <= s.h && c.vel.y <= 0) { c.pos.y = s.h; c.modo = 'suelo'; c.escalera = null; c.tSinTirolina = 0.4; }
}

// Borde al que agarrarse delante: lo alto de la pared entre PELDANO y AGARRE_ALTO por encima de los pies, con suelo
// llano detrás. Devuelve { h, x, z } (dónde se queda de pie al subir) o null.
function buscarBorde(mundo, x, z, y, ux, uz) {
  // las paredes del terreno bajan en rampa (un punto de la malla, 1,25 m): el borde es donde, delante, el suelo se
  // vuelve llano a la altura de las manos
  let h = null, bx = 0, bz = 0;
  for (let d = A.RADIO + 0.2; d <= A.RADIO + 1.5 && h == null; d += 0.2) {
    const h1 = mundo.altura(x + ux * d, z + uz * d), h2 = mundo.altura(x + ux * (d + 0.4), z + uz * (d + 0.4));
    if (h1 > y + A.AGARRE_ALTO + 0.15) break;                     // la pared sigue por encima de las manos
    if (h1 > y + A.PELDANO && Math.abs(h2 - h1) < 0.35) { h = Math.max(h1, h2); bx = x + ux * (d + 0.35); bz = z + uz * (d + 0.35); }
  }
  const d = A.RADIO + 0.25;
  for (const p of mundo.cerca(x, z)) {
    const a = arribaEn(p, x + ux * (d + 0.35), z + uz * (d + 0.35));
    if (a > y + A.PELDANO && a <= y + A.AGARRE_ALTO + 0.15 && mundo.dentro(p, x + ux * d, z + uz * d, 0)
      && mundo.dentro(p, x + ux * (d + 0.4), z + uz * (d + 0.4), 0) && (h == null || a > h)) { h = a; bx = x + ux * (d + 0.35); bz = z + uz * (d + 0.35); }
  }
  return h == null ? null : { h, x: bx, z: bz };
}

function pasoColgado(c, e, mundo, dt, ev) {
  const b = c.borde;
  c.vel.x = c.vel.y = c.vel.z = 0;
  if (c.tTrepar > 0) {   // subiendo
    c.tTrepar += dt;
    const f = Math.min(1, c.tTrepar / A.TREPAR);
    c.pos.y = b.h - A.AGARRE_ALTO + A.AGARRE_ALTO * Math.min(1, f * 1.6);
    if (f >= 1) { c.pos.x = b.x; c.pos.z = b.z; c.pos.y = b.h; c.modo = 'suelo'; c.borde = null; c.ySuelo = b.h; ev.push('aterriza'); }
    return;
  }
  const fx = Math.sin(c.rumbo), fz = Math.cos(c.rumbo);
  const adelante = (e.x || 0) * fx + (e.z || 0) * fz;
  if (e.agachar || adelante < -0.6) { c.modo = 'aire'; c.borde = null; c.pos.x -= fx * 0.15; c.pos.z -= fz * 0.15; c.tSinTirolina = 0; return; }
  if (e.saltoPulsado || adelante > 0.5) { c.tTrepar = 1e-6; ev.push('trepa'); }
}

// --- Agua ---
function pasoNado(c, e, mundo, dt, ev) {
  const a = mundo.agua(c.pos.x, c.pos.z);
  let ix = e.x || 0, iz = e.z || 0;
  const m = Math.hypot(ix, iz);
  if (m > 1) { ix /= m; iz /= m; }
  const cx = a && a.corriente ? a.corriente[0] : 0, cz = a && a.corriente ? a.corriente[1] : 0;
  const qx = ix * A.NADO_VEL + cx, qz = iz * A.NADO_VEL + cz;
  const ex = qx - c.vel.x, ez = qz - c.vel.z, el = Math.hypot(ex, ez), dv = A.NADO_ACEL * dt;
  if (el <= dv) { c.vel.x = qx; c.vel.z = qz; } else { c.vel.x += ex / el * dv; c.vel.z += ez / el * dv; }
  if (m > 0.05) c.rumbo = Math.atan2(ix, iz);
  // flota: los pies a NADO_HONDO bajo la superficie
  const nivel = a ? a.nivel : c.pos.y + A.NADO_HONDO;
  const objetivo = nivel - A.NADO_HONDO;
  c.vel.y += ((objetivo - c.pos.y) * 30 - c.vel.y * 9) * dt;
  // brazada para salir del agua (a la orilla o a una piedra)
  if (e.saltoPulsado || c.tBuffer > 0) {
    c.vel.y = vSalto(A.NADO_SALTO); c.modo = 'aire'; c.salto = 'agua'; c.saltando = false; c.tBuffer = 0;
    c.pos.y = Math.max(c.pos.y, objetivo); ev.push('sale_agua');
    return;
  }
  // moverse: se sale andando por orillas bajas (hasta un peldaño sobre el agua)
  const mx = c.vel.x * dt, mz = c.vel.z * dt, y0 = c.pos.y;
  const peldano = nivel + 0.25 - y0 + A.PELDANO;
  if (mx || mz) {
    if (!choca(mundo, c.pos.x + mx, c.pos.z + mz, y0, mx, mz, peldano)) { c.pos.x += mx; c.pos.z += mz; }
    else { c.vel.x = 0; c.vel.z = 0; }
  }
  c.pos.y += c.vel.y * dt;
  const s = sueloBajo(mundo, c.pos.x, c.pos.z, nivel + 0.7);
  if (s.h >= nivel - A.NADO_HONDO + 0.1) {   // hay suelo: se pone de pie (orilla o fondo poco hondo)
    c.pos.y = s.h; c.vel.y = 0; c.modo = 'suelo'; c.plataforma = s.plataforma; ev.push('sale_agua');
  } else if (!mundo.agua(c.pos.x, c.pos.z)) { c.modo = 'aire'; }
}

// --- Tirolina ---
function agarrarTirolina(c, mundo, ev) {
  const mano = { x: c.pos.x, y: c.pos.y + A.TIROLINA_MANO, z: c.pos.z };
  for (const t of mundo.tirolinas) {
    const ax = t.b.x - t.a.x, ay = t.b.y - t.a.y, az = t.b.z - t.a.z, l2 = ax * ax + ay * ay + az * az;
    const u = Math.max(0, Math.min(1, ((mano.x - t.a.x) * ax + (mano.y - t.a.y) * ay + (mano.z - t.a.z) * az) / l2));
    const px = t.a.x + ax * u, py = t.a.y + ay * u, pz = t.a.z + az * u;
    if (Math.hypot(mano.x - px, mano.y - py, mano.z - pz) < A.TIROLINA_ALCANCE && u < 0.95) {
      const l = Math.sqrt(l2);
      c.modo = 'tirolina'; c.tirolina = { t, u, l, v: Math.max(3, (c.vel.x * ax + c.vel.z * az) / l) };
      c.vel.y = 0; c.rumbo = Math.atan2(ax, az); ev.push('tirolina');
      return;
    }
  }
}
function pasoTirolina(c, e, mundo, dt, ev) {
  const z = c.tirolina, t = z.t;
  const ax = t.b.x - t.a.x, ay = t.b.y - t.a.y, az = t.b.z - t.a.z;
  // baja acelerando por la pendiente del cable
  z.v = Math.min(A.TIROLINA_VEL_MAX, z.v + (-ay / z.l) * A.GRAVEDAD * 0.8 * dt);
  z.u += z.v * dt / z.l;
  const u = Math.min(1, z.u);
  c.pos.x = t.a.x + ax * u; c.pos.y = t.a.y + ay * u - A.TIROLINA_MANO; c.pos.z = t.a.z + az * u;
  const ux = ax / z.l, uy = ay / z.l, uz = az / z.l;
  c.vel.x = ux * z.v; c.vel.y = uy * z.v; c.vel.z = uz * z.v;
  if (e.saltoPulsado || z.u >= 1) {
    c.modo = 'aire'; c.tirolina = null; c.tSinTirolina = 0.5; c.tBuffer = 0;
    if (e.saltoPulsado) { c.vel.y = Math.max(c.vel.y, 0) + A.V_SALTO * 0.6; c.salto = 'normal'; c.saltando = true; }
    c.ySuelo = c.pos.y;   // no cuenta como caída lo que se baja colgado
    ev.push('suelta');
  }
}

// Empujón de un peligro: sale despedido (dx, dz) y hacia arriba, sin control de salto ni agarres; durante tGolpe no
// le vuelven a dar
export function empujar(c, dx, dz, fuerza = 7, sube = 6.5) {
  const l = Math.hypot(dx, dz) || 1;
  c.vel.x = dx / l * fuerza; c.vel.z = dz / l * fuerza; c.vel.y = sube;
  c.modo = 'aire'; c.enSuelo = false; c.plataforma = null; c.borde = null; c.pared = null; c.tirolina = null; c.escalera = null;
  c.salto = null; c.saltando = false; c.planeando = false; c.tCoyote = 0; c.tBuffer = 0;
  c.tGolpe = 1.2;
}
// Rebote al caer encima de un enemigo
export function rebotar(c, vy = 10) {
  c.vel.y = vy; c.modo = 'aire'; c.enSuelo = false; c.plataforma = null;
  c.salto = 'normal'; c.saltando = false; c.cortado = false; c.tCoyote = 0;
}

// Coloca el cuerpo de pie en el suelo de un punto (salida o punto de control): en el terreno o en una plataforma
// a ras de él, nunca encima de una que pase por arriba. Con «y», el suelo que haya justo bajo esa altura (encima de
// una plataforma, p. ej.)
export function situar(c, mundo, x, z, rumbo, y) {
  const s = sueloBajo(mundo, x, z, y != null ? y + 0.3 : mundo.altura(x, z) + A.PELDANO);
  c.pos.x = x; c.pos.z = z; c.pos.y = s.h;
  c.vel.x = c.vel.y = c.vel.z = 0;
  c.modo = 'suelo'; c.enSuelo = true; c.ySuelo = s.h; c.tBuffer = 0; c.saltando = false; c.tAire = 0;
  c.salto = null; c.planeando = false; c.puedePlanear = false; c.pared = null; c.borde = null; c.tirolina = null; c.escalera = null;
  c.plataforma = s.plataforma;
  if (rumbo != null) c.rumbo = rumbo;
}
