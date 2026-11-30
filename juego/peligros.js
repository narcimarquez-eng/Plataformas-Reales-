// Peligros y enemigos del mundo pequeño (elementos «peligro» de Mundos-): dónde están en cada instante lo dice
// Escenario.estadoPeligro(el, t), la misma función con la que los anima el dibujo; aquí va el choque con el jugador.
//   patrulla (bicho que va y viene): si se le cae encima, rebote y desaparece; si no, empujón
//   rodante (roca, castaña, bola de nieve…) y pendulo (tronco, hacha): empujón
//   pinchos y llamarada (cuando están activos): vuelta al último punto de control
// Sin three.js ni DOM: lo usan la partida, el bot y las pruebas.
import { AJUSTES as A } from './fisica.js';

const RAD = Math.PI / 180;

// Lista de peligros de un escenario: { id, clase, el, s, cx, cz, alcance, vivo, estado(t) }
export function crearPeligros(E, esc) {
  if (!E.estadoPeligro) return [];
  const sDe = new Map(((esc.juego && esc.juego.peligros) || []).map(q => [q.id, q.s]));
  // (las patrullas no: son los enemigos del juego, en enemigos.js)
  return esc.elementos.filter(e => e.tipo === 'peligro' && e.props.clase !== 'patrulla').map(el => {
    const p = el.props;
    // centro y radio de la zona que puede tocar (para no mirarlo si se está lejos)
    let cx = el.x, cz = el.z, alcance = 3;
    if (p.clase === 'patrulla') alcance = (p.movimiento ? p.movimiento.amplitud : 4) + 2;
    if (p.clase === 'rodante') { cx = (p.puntos[0].x + p.puntos[p.puntos.length - 1].x) / 2; cz = (p.puntos[0].z + p.puntos[p.puntos.length - 1].z) / 2; alcance = p.largo / 2 + 2 + (p.ancho || 0) / 2; }
    if (p.clase === 'pendulo') { cx = p.pivote.x; cz = p.pivote.z; alcance = p.largo + 2; }
    if (p.clase === 'pinchos') alcance = Math.hypot(p.ancho, p.fondo) / 2 + 1.5;
    const rot = (el.rotY || 0) * RAD;
    return { id: el.id, clase: p.clase, el, p, s: sDe.get(el.id), cx, cz, alcance, vivo: true, c: Math.cos(rot), sn: Math.sin(rot), estado: t => E.estadoPeligro(el, t) };
  });
}

// Distancia de un punto al eje del jugador (de los pies + RADIO a la cabeza − RADIO)
function distEje(pos, x, y, z) {
  const y0 = pos.y + A.RADIO, y1 = pos.y + A.ALTO - A.RADIO, yc = Math.max(y0, Math.min(y1, y));
  return Math.hypot(x - pos.x, y - yc, z - pos.z);
}

// ¿Toca el jugador (pos de los pies; vy, su velocidad vertical) el peligro en el estado «e»?
// → null | { tipo: 'golpe', dx, dz } | { tipo: 'pisoton' } | { tipo: 'quema' }
export function contacto(pz, e, pos, vy) {
  const p = pz.p;
  if (!e.visible) return null;
  if (pz.clase === 'patrulla') {
    if (!pz.vivo) return null;
    const dh = Math.hypot(pos.x - e.x, pos.z - e.z), arriba = e.y + p.alto / 2, abajo = e.y - p.alto / 2;
    if (dh > p.radio + A.RADIO * 0.9 || pos.y > arriba + 0.05 || pos.y + A.ALTO < abajo) return null;
    if (vy < 0 && pos.y > e.y) return { tipo: 'pisoton' };   // cayendo y con los pies por encima de su centro
    return { tipo: 'golpe', dx: pos.x - e.x, dz: pos.z - e.z };
  }
  // tronco que baja rodando por un paso, atravesado de lado a lado (cilindro de «ancho» m a lo ancho de la ruta)
  if (pz.clase === 'rodante' && p.ancho && p.paso) {
    const tx = p.paso.tx, tz = p.paso.tz, dx = pos.x - e.x, dz = pos.z - e.z;
    const aLo = dx * tz - dz * tx, aLargo = dx * tx + dz * tz;   // a lo ancho (eje del tronco) y a lo largo de la ruta
    if (Math.abs(aLo) > p.ancho / 2 + A.RADIO) return null;
    const y0 = pos.y + A.RADIO, y1 = pos.y + A.ALTO - A.RADIO, yc = Math.max(y0, Math.min(y1, e.y));
    if (Math.hypot(aLargo, e.y - yc) > p.radio + A.RADIO * 0.85) return null;
    const s = Math.sign(aLargo) || 1;
    return { tipo: 'golpe', dx: tx * s, dz: tz * s };
  }
  if (pz.clase === 'rodante' || pz.clase === 'pendulo') {
    const r = p.radio + A.RADIO * 0.85;
    if (distEje(pos, e.x, e.y, e.z) > r) return null;
    let dx = pos.x - e.x, dz = pos.z - e.z;
    // el péndulo empuja de lado (en su plano, hacia el lado en que está el jugador); la roca, lejos de su centro
    if (pz.clase === 'pendulo') { const lado = Math.sign(dx * p.plano[0] + dz * p.plano[2]) || 1; dx = p.plano[0] * lado; dz = p.plano[2] * lado; }
    return { tipo: 'golpe', dx, dz };
  }
  // brazo que gira (pruebas): una barra desde el centro, a la altura e.y
  if (pz.clase === 'barra') {
    if (pos.y > e.y + p.radio || pos.y + A.ALTO < e.y - p.radio) return null;
    const ux = Math.cos(e.giro), uz = Math.sin(e.giro), dx = pos.x - e.x, dz = pos.z - e.z, a = dx * ux + dz * uz;
    if (a < 0 || a > p.largo) return null;
    const lado = dx * -uz + dz * ux;
    if (Math.abs(lado) > p.radio + A.RADIO) return null;
    const s = p.sentido || 1;   // empuja hacia donde va el brazo
    return { tipo: 'golpe', dx: -uz * s, dz: ux * s, fuerza: 8, sube: 6 };
  }
  // muro o bloque que se mueve (pistones, paredes del laberinto): caja girada «rot», de e.y a e.y + alto
  if (pz.clase === 'muro') {
    if (pos.y > e.y + p.alto || pos.y + A.ALTO < e.y) return null;
    const c = Math.cos(p.rot || 0), sn = Math.sin(p.rot || 0), dx = pos.x - e.x, dz = pos.z - e.z, lx = dx * c - dz * sn, lz = dx * sn + dz * c;
    if (Math.abs(lx) > p.ancho / 2 + A.RADIO || Math.abs(lz) > p.fondo / 2 + A.RADIO) return null;
    return { tipo: 'golpe', dx: p.empuje.x, dz: p.empuje.z, fuerza: Math.hypot(p.empuje.x, p.empuje.z), sube: 4 };
  }
  if (!e.activo) return null;
  if (pz.clase === 'pinchos') {
    if (pos.y > e.y + (p.alto || 0.6) - 0.05) return null;
    const dx = pos.x - e.x, dz = pos.z - e.z, lx = dx * pz.c - dz * pz.sn, lz = dx * pz.sn + dz * pz.c;
    return Math.abs(lx) <= p.ancho / 2 + A.RADIO * 0.5 && Math.abs(lz) <= p.fondo / 2 + A.RADIO * 0.5 ? { tipo: 'quema' } : null;
  }
  if (pz.clase === 'llamarada') {
    if (pos.y > e.y + p.alto || Math.hypot(pos.x - e.x, pos.z - e.z) > p.radio + A.RADIO * 0.6) return null;
    return { tipo: 'quema' };
  }
  return null;
}

// Los que están cerca de (x, z)
export function cercanos(lista, x, z, margen = 0) {
  return lista.filter(pz => pz.vivo && Math.hypot(pz.cx - x, pz.cz - z) < pz.alcance + margen);
}
