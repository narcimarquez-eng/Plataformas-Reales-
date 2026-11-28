// Física del personaje: carrera con inercia, salto de altura variable, tiempo de coyote, salto guardado y
// colisiones con el terreno (mapa de alturas) y las plataformas. Sin three.js ni DOM: la usan el juego y las
// pruebas de Node (test/fisica.test.js) exactamente igual.
//
// Ejes como en three.js y en Mundos-: x y z en el suelo, y hacia arriba, en metros.
// El personaje es un cilindro vertical: los pies en `pos.y`, radio RADIO y altura ALTO.

// --- Ajustes del movimiento ---
// Están medidos para Escenario.SALTO (5 m en horizontal y 2,4 m de subida): con carrerilla, el salto completo
// llega a 2,4 m más arriba a más de 6 m de distancia, y a la misma altura pasa de 7 m. Así los saltos que el
// generador da por buenos (y los que se desvían algo de lado) se pasan con margen. test/fisica.test.js lo comprueba.
export const AJUSTES = {
  RADIO: 0.35,            // radio del cilindro del personaje
  ALTO: 1.75,             // altura (para los golpes de cabeza)
  VEL_MAX: 8.5,           // m/s corriendo
  ACEL_SUELO: 38,         // m/s² al arrancar
  FRENADA_SUELO: 46,      // m/s² al soltar el mando
  FRENADA_GIRO: 70,       // m/s² al cambiar de sentido (derrape)
  ACEL_AIRE: 22,          // control en el aire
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
  MARGEN_BORDE: 0.18      // m de más alrededor de las plataformas para apoyarse (perdona los bordes)
};
AJUSTES.V_SALTO = Math.sqrt(2 * AJUSTES.GRAVEDAD * AJUSTES.ALTURA_SALTO);

// --- Mundo de colisión ---
// datos: { altura(x, z) → m, plataformas: [Plataforma], aguas: [Agua], limite: tam/2 }
// Plataforma: { id, x, z, rot (rad), ancho, fondo, arriba, abajo, forma: 'caja' | 'elipse', atravesable }
//   atravesable: se cruza desde abajo y de lado y solo se pisa al caer encima (las repisas finas de madera)
// Agua: { id, x, z, rot, ancho, largo, nivel }
export function crearMundo(datos) {
  const plataformas = datos.plataformas || [], aguas = datos.aguas || [];
  // rejilla de 16 m para buscar plataformas cerca
  const CEL = 16, celdas = new Map();
  const clave = (i, j) => i * 100003 + j;
  for (const p of plataformas) {
    const r = Math.hypot(p.ancho, p.fondo) / 2 + 1;
    p.c = Math.cos(p.rot || 0); p.s = Math.sin(p.rot || 0);
    for (let i = Math.floor((p.x - r) / CEL); i <= Math.floor((p.x + r) / CEL); i++)
      for (let j = Math.floor((p.z - r) / CEL); j <= Math.floor((p.z + r) / CEL); j++) {
        const k = clave(i, j); if (!celdas.has(k)) celdas.set(k, []); celdas.get(k).push(p);
      }
  }
  for (const a of aguas) { a.c = Math.cos(a.rot || 0); a.s = Math.sin(a.rot || 0); }
  const vacio = [];
  const cerca = (x, z) => celdas.get(clave(Math.floor(x / CEL), Math.floor(z / CEL))) || vacio;
  return {
    altura: datos.altura,
    plataformas, aguas, limite: datos.limite || Infinity,
    cerca,
    // ¿está (x, z) dentro de la planta de la plataforma, agrandada «margen» metros?
    dentro(p, x, z, margen) {
      const dx = x - p.x, dz = z - p.z;
      // a coordenadas de la plataforma (rotación como Object3D.rotation.y de three.js)
      const lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c;
      const ax = p.ancho / 2 + margen, az = p.fondo / 2 + margen;
      if (p.forma === 'elipse') return (lx * lx) / (ax * ax) + (lz * lz) / (az * az) <= 1;
      return Math.abs(lx) <= ax && Math.abs(lz) <= az;
    },
    // Nivel del agua en (x, z) o null
    agua(x, z) {
      for (const a of aguas) {
        const dx = x - a.x, dz = z - a.z;
        const lx = dx * a.c - dz * a.s, lz = dx * a.s + dz * a.c;
        if (Math.abs(lx) <= a.ancho / 2 && Math.abs(lz) <= a.largo / 2) return a.nivel;
      }
      return null;
    }
  };
}

const PUNTOS_APOYO = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

// Suelo más alto bajo el personaje que no esté por encima de yMax: { h, plataforma }
export function sueloBajo(mundo, x, z, yMax) {
  const A = AJUSTES, r = A.RADIO * 0.55;
  let h = -Infinity, plat = null;
  for (const [ox, oz] of PUNTOS_APOYO) {
    const t = mundo.altura(x + ox * r, z + oz * r);
    if (t <= yMax && t > h) h = t;
  }
  if (h === -Infinity) h = mundo.altura(x, z); // dentro de una pared: el suelo del centro
  for (const p of mundo.cerca(x, z)) {
    if (p.arriba <= yMax && p.arriba > h && mundo.dentro(p, x, z, A.MARGEN_BORDE)) { h = p.arriba; plat = p; }
  }
  return { h, plataforma: plat };
}

// ¿Choca el personaje (pies en y) contra una pared en (x, z) moviéndose en la dirección (dx, dz)?
function choca(mundo, x, z, y, dx, dz) {
  const A = AJUSTES, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
  // terreno: el punto de delante (y dos a los lados, a 45°) no puede estar más alto que un peldaño
  const lim = y + A.PELDANO;
  for (const [a, b] of [[ux, uz], [ux * 0.7 - uz * 0.7, uz * 0.7 + ux * 0.7], [ux * 0.7 + uz * 0.7, uz * 0.7 - ux * 0.7]]) {
    if (mundo.altura(x + a * A.RADIO, z + b * A.RADIO) > lim) return true;
  }
  // plataformas: el cuerpo (de los pies a la cabeza) se mete en su volumen (las atravesables, no: se cruzan de lado y desde abajo)
  for (const p of mundo.cerca(x, z)) {
    if (p.atravesable || p.arriba <= lim || p.abajo >= y + A.ALTO) continue;
    if (mundo.dentro(p, x, z, A.RADIO)) return true;
  }
  return false;
}

// --- Cuerpo del personaje ---
export function crearCuerpo(x, y, z, rumbo) {
  return {
    pos: { x, y, z }, vel: { x: 0, y: 0, z: 0 },
    rumbo: rumbo || 0,           // hacia dónde mira (rad; 0 = +z)
    enSuelo: true, tCoyote: AJUSTES.COYOTE, tBuffer: 0, saltando: false, cortado: false,
    ySuelo: y,                   // altura del último suelo firme (para saber si cae al vacío)
    plataforma: null, tAire: 0, vyAterrizaje: 0
  };
}

// Un paso de simulación (dt ≤ 1/60; el juego usa pasos fijos de 1/120 s).
// entrada: { x, z } dirección deseada en el mundo (longitud 0–1), salto (botón pulsado), saltoPulsado (se acaba de pulsar)
// Devuelve una lista de eventos: 'salto', 'aterriza', 'agua', 'vacio', 'cabeza'.
export function pasoFisica(c, entrada, mundo, dt) {
  const A = AJUSTES, ev = [];
  // 1. Tiempos de coyote y salto guardado
  if (c.enSuelo) c.tCoyote = A.COYOTE; else c.tCoyote -= dt;
  if (entrada.saltoPulsado) c.tBuffer = A.BUFFER; else c.tBuffer -= dt;

  // 2. Velocidad horizontal con inercia
  let ix = entrada.x || 0, iz = entrada.z || 0;
  const m = Math.hypot(ix, iz);
  if (m > 1) { ix /= m; iz /= m; }
  const qx = ix * A.VEL_MAX, qz = iz * A.VEL_MAX;
  let acel;
  if (c.enSuelo) acel = m < 0.05 ? A.FRENADA_SUELO : (qx * c.vel.x + qz * c.vel.z < 0 ? A.FRENADA_GIRO : A.ACEL_SUELO);
  else acel = A.ACEL_AIRE;
  const ex = qx - c.vel.x, ez = qz - c.vel.z, el = Math.hypot(ex, ez), dv = acel * dt;
  if (el <= dv) { c.vel.x = qx; c.vel.z = qz; } else { c.vel.x += ex / el * dv; c.vel.z += ez / el * dv; }
  if (m > 0.05) c.rumbo = Math.atan2(ix, iz);

  // 3. Salto (con coyote y salto guardado)
  if (c.tBuffer > 0 && c.tCoyote > 0) {
    c.vel.y = A.V_SALTO; c.enSuelo = false; c.tCoyote = 0; c.tBuffer = 0; c.saltando = true; c.cortado = false;
    ev.push('salto');
  }
  // salto variable: soltar el botón mientras sube lo acorta
  let g = A.GRAVEDAD;
  if (c.vel.y > 0) { if (c.saltando && !entrada.salto) { g *= A.GRAVEDAD_CORTE; c.cortado = true; } }
  else g *= A.GRAVEDAD_CAIDA;
  if (!c.enSuelo || c.vel.y > 0) c.vel.y = Math.max(c.vel.y - g * dt, -A.V_TERMINAL);

  // 4. Movimiento horizontal con choques (deslizando por las paredes)
  const y0 = c.pos.y, x0 = c.pos.x, z0 = c.pos.z, mx = c.vel.x * dt, mz = c.vel.z * dt;
  if (mx || mz) {
    if (!choca(mundo, c.pos.x + mx, c.pos.z + mz, y0, mx, mz)) { c.pos.x += mx; c.pos.z += mz; }
    else if (mx && !choca(mundo, c.pos.x + mx, c.pos.z, y0, mx, 0)) { c.pos.x += mx; c.vel.z = 0; }
    else if (mz && !choca(mundo, c.pos.x, c.pos.z + mz, y0, 0, mz)) { c.pos.z += mz; c.vel.x = 0; }
    else { c.vel.x = 0; c.vel.z = 0; }
  }
  const L = mundo.limite - A.RADIO;
  if (Math.abs(c.pos.x) > L) { c.pos.x = Math.sign(c.pos.x) * L; c.vel.x = 0; }
  if (Math.abs(c.pos.z) > L) { c.pos.z = Math.sign(c.pos.z) * L; c.vel.z = 0; }

  // 5. Movimiento vertical: aterrizar, seguir el suelo o caer
  c.pos.y += c.vel.y * dt;
  // golpe de cabeza contra la parte de abajo de una plataforma
  if (c.vel.y > 0) for (const p of mundo.cerca(c.pos.x, c.pos.z)) {
    if (p.atravesable) continue;
    const cab = c.pos.y + A.ALTO;
    if (y0 + A.ALTO <= p.abajo + 0.05 && cab > p.abajo && mundo.dentro(p, c.pos.x, c.pos.z, -0.05)) {
      c.pos.y = p.abajo - A.ALTO; c.vel.y = 0; ev.push('cabeza');
    }
  }
  const estabaEnSuelo = c.enSuelo;
  const s = sueloBajo(mundo, c.pos.x, c.pos.z, (estabaEnSuelo ? y0 + A.PELDANO : y0 + 0.02));
  if (c.vel.y <= 0 && c.pos.y <= s.h) {
    if (!estabaEnSuelo) { c.vyAterrizaje = c.vel.y; ev.push('aterriza'); }
    c.pos.y = s.h; c.vel.y = 0; c.enSuelo = true; c.saltando = false;
  } else if (estabaEnSuelo && c.vel.y <= 0 && y0 - s.h <= Math.min(A.PEGARSE, 0.03 + A.PENDIENTE_BAJADA * Math.hypot(c.pos.x - x0, c.pos.z - z0))) {
    // cuesta abajo se sigue pegado al suelo, pero solo si la pendiente se puede bajar andando; por un cortado, se cae
    c.pos.y = s.h; c.vel.y = 0; c.enSuelo = true;
  } else c.enSuelo = false;
  c.plataforma = c.enSuelo ? s.plataforma : null;
  if (c.enSuelo) { c.ySuelo = c.pos.y; c.tAire = 0; } else c.tAire += dt;

  // 6. Agua y vacío
  const nivel = mundo.agua(c.pos.x, c.pos.z);
  if (nivel != null && c.pos.y < nivel - 0.25) ev.push('agua');
  else if (c.pos.y < c.ySuelo - A.CAIDA_MAX) ev.push('vacio');
  return ev;
}

// Coloca el cuerpo de pie en el suelo de un punto (salida o punto de control): en el terreno o en una plataforma
// a ras de él, nunca encima de una que pase por arriba
export function situar(c, mundo, x, z, rumbo) {
  const s = sueloBajo(mundo, x, z, mundo.altura(x, z) + AJUSTES.PELDANO);
  c.pos.x = x; c.pos.z = z; c.pos.y = s.h;
  c.vel.x = c.vel.y = c.vel.z = 0;
  c.enSuelo = true; c.ySuelo = s.h; c.tBuffer = 0; c.saltando = false; c.tAire = 0;
  if (rumbo != null) c.rumbo = rumbo;
}
