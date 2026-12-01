// Bot que juega una fase con la misma física que el jugador: sigue esc.juego.ruta (el eje del recorrido que da
// Mundos-) y salta en cada salto de esc.juego.saltos, frenando en el aire para caer en la plataforma.
// Sirve para comprobar que lo que el generador da por jugable se pasa de verdad (test/bot.test.js).
// No hace trampas: solo decide la entrada (dirección y botón de salto), como un mando.

import { posicionMovil, sueloBajo, AJUSTES as A } from './fisica.js';
import { contacto, cercanos } from './peligros.js';

const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// entradas a las casas con piezas apiladas (saltos «apilado» antes del «acceso»)
const APILADOS = new Set(['cajas', 'carro', 'porche', 'pacas', 'huerto', 'pozo', 'balcon']);

// Dónde está ahora un punto del plan: fijo, o pegado a una plataforma que se mueve (rel)
const donde = q => q.rel ? { x: q.rel.p.x + q.rel.dx, z: q.rel.p.z + q.rel.dz, y: q.y } : q;

// Plataforma en la que está un punto de un salto (por su caja, como mide Mundos-, y a su altura). Las que se mueven,
// en el instante t del ciclo (el «momento» del salto). Devuelve { p, x, z } (centro en ese instante) o null.
function plataformaDe(mundo, pt, t) {
  if (!mundo) return null;
  let mejor = null, md = Infinity;
  for (const q of mundo.plataformas) {
    let cx = q.x, cz = q.z, arriba = q.arriba;
    if (q.mov) { const m = posicionMovil(q, t || 0); cx = m.x; cz = m.z; arriba = q.base.arriba + m.y; }
    else if (q.base) { cx = q.base.x; cz = q.base.z; arriba = q.base.arriba; }
    if (Math.abs(arriba - pt.y) > 0.35 || Math.hypot(cx - pt.x, cz - pt.z) > Math.hypot(q.ancho, q.fondo) / 2 + 0.5) continue;
    const dx = pt.x - cx, dz = pt.z - cz, lx = dx * q.c - dz * q.s, lz = dx * q.s + dz * q.c;
    const dentro = Math.abs(lx) <= q.ancho / 2 + 0.3 && Math.abs(lz) <= q.fondo / 2 + 0.3;
    const d = Math.hypot(dx, dz);
    if (dentro && d < md) { md = d; mejor = { p: q, x: cx, z: cz }; }
  }
  return mejor;
}

// Lista de puntos de paso: el eje (cada 2 m donde hay suelo) y, en cada salto, el despegue y el aterrizaje.
// Si el salto sale de una plataforma o llega a una, se toma carrerilla desde su centro y se apunta a su centro:
// así vale aunque la plataforma sea redonda (islotes y piedras) y el salto se haya medido hasta la esquina de su caja.
export const sinVuelta = g => (g.saltos || []).some(sl => sl.subida < -1.6);
export function planDeRuta(juego, mundo, opts = {}) {
  const ruta = juego.ruta, saltos = juego.saltos || [];
  // s de un punto: el del punto del eje más cercano
  const sDe = (p, desde) => {
    let mejor = Math.max(0, desde), md = Infinity;
    for (let i = Math.max(0, desde - 5); i < ruta.length; i++) { const d = d2(ruta[i], p); if (d < md) { md = d; mejor = i; } if (i > desde + 80 && md < 3) break; }
    return mejor;
  };
  const marcas = [];
  let sAnt = 0;
  // Las grietas se saltan por el eje (Mundos- a veces da el punto de despegue en un lado, fuera del camino):
  // del último punto con suelo antes del hueco al primero después, en el tramo de grieta que toca
  const grietas = (juego.tramos || []).filter(t => t.tipo === 'grieta');
  let nGrieta = 0;
  const conSuelo = (i, paso) => { while (i >= 0 && i < ruta.length && ruta[i].y == null) i += paso; return ruta[Math.max(0, Math.min(ruta.length - 1, i))]; };
  // (si un punto ya es suelo firme a su altura, se deja: está bien aunque el eje vaya por otro lado)
  const firme = p => mundo && Math.abs(mundo.altura(p.x, p.z) - p.y) < 0.3;
  for (let k = 0; k < saltos.length; k++) {
    let sl = saltos[k];
    if (sl.tipo === 'grieta' && grietas[nGrieta]) {
      const t = grietas[nGrieta++];
      const a = conSuelo(Math.floor(t.s0), -1), b = conSuelo(Math.ceil(t.s1), 1);
      const ok = d2(a, sl.desde) > 2.5 && !(firme(sl.desde) && firme(sl.hasta));   // solo si el de Mundos- está fuera del eje (y no en suelo firme)
      if (ok) sl = Object.assign({}, sl, { desde: { x: a.x, y: a.y, z: a.z }, hasta: { x: b.x, y: b.y, z: b.z }, distancia: +d2(a, b).toFixed(2), corregido: true });
    }
    // despegue o llegada en el terreno lejos del eje (fuera del camino): el punto del eje con suelo más cercano
    const ejeCerca = (p, desde, paso) => {
      let i = sDe(p, desde);
      if (ruta[i].y != null && d2(ruta[i], p) < 2.5) return null;
      while (i >= 0 && i < ruta.length && ruta[i].y == null) i += paso;
      const q = ruta[Math.max(0, Math.min(ruta.length - 1, i))];
      return d2(q, p) > 2.5 ? { x: q.x, y: q.y, z: q.z } : null;
    };
    // (solo al salir del camino y al volver a él: dentro de una cadena, pilares y piedras están de lado a propósito)
    const ant = saltos[k - 1], sig = saltos[k + 1];
    const primero = !ant || d2(ant.hasta, sl.desde) > 8, ultimo = !sig || d2(sig.desde, sl.hasta) > 8;
    // (los saltos de los elementos nuevos —móviles, trampolines, géiseres, tirolinas, nado— vienen bien medidos)
    const clasico = !['moviles', 'trampolin', 'geiser', 'tirolina', 'nado', 'tejados', 'gema', 'acceso', 'andamio', 'apilado', 'prueba', 'andar', 'obstaculo', 'rastrillo', 'puente_levadizo'].includes(sl.tipo);
    if (clasico && primero && !plataformaDe(mundo, sl.desde) && !firme(sl.desde)) { const q = ejeCerca(sl.desde, sAnt, -1); if (q) sl = Object.assign({}, sl, { desde: q, corregido: true }); }
    if (clasico && ultimo && !plataformaDe(mundo, sl.hasta) && !firme(sl.hasta)) { const q = ejeCerca(sl.hasta, sAnt, 1); if (q) sl = Object.assign({}, sl, { hasta: q, corregido: true }); }
    const s0 = sDe(sl.desde, sAnt);
    let s1 = Math.max(s0, sDe(sl.hasta, s0));
    // al acabar una cadena (la última piedra a la orilla), se vuelve al eje pasado el final del tramo
    if (ultimo) { const t = (juego.tramos || []).find(t => s0 >= t.s0 - 1 && s0 <= t.s1 + 1 && t.tipo !== 'llano'); if (t && !['escalones', 'muro', 'tunel', 'desfiladero'].includes(t.tipo)) s1 = Math.max(s1, Math.ceil(t.s1)); }   // (en un túnel o un desfiladero, no: son largos y con curvas)
    marcas.push({ k, sl, s0, s1 });
    sAnt = s0;
  }
  const P = [];
  // los tres puntos de un salto: carrerilla, despegue y caída. Si salen de una plataforma que se mueve o llegan a
  // una, van pegados a ella (rel) y el salto espera su momento (sl.momento del ciclo sl.periodo)
  const pega = (pt, pl) => (pl && pl.p.mov ? Object.assign(pt, { rel: { p: pl.p, dx: pt.x - pl.x, dz: pt.z - pl.z } }) : pt);
  const puntosDeSalto = (sl, dirSiNo) => {
    // tobogán: se baja deslizándose (agachado) por la línea de la canaleta
    if (sl.tipo === 'tobogan') {
      const dx = sl.hasta.x - sl.desde.x, dz = sl.hasta.z - sl.desde.z, l = Math.hypot(dx, dz) || 1;
      P.push({ x: sl.desde.x, z: sl.desde.z, y: sl.desde.y, tipo: 'eje' });
      for (let k = 1; k <= 4; k++) P.push({ x: sl.desde.x + dx * k / 5, z: sl.desde.z + dz * k / 5, y: sl.desde.y + (sl.hasta.y - sl.desde.y) * k / 5, tipo: 'eje', agachar: true });
      P.push({ x: sl.hasta.x + dx / l * 2, z: sl.hasta.z + dz / l * 2, y: sl.hasta.y, tipo: 'caer' });
      return;
    }
    // chimenea: se sube rebotando entre sus dos caras (salto de pared)
    if (sl.tipo === 'pared' && sl.caras) {
      const cara = c => ({ x: (c.a.x + c.b.x) / 2, z: (c.a.z + c.b.z) / 2 });
      const c0 = cara(sl.caras[0]), c1 = cara(sl.caras[1]);
      const centro = { x: (c0.x + c1.x) / 2, z: (c0.z + c1.z) / 2 };
      P.push({ x: centro.x, z: centro.z, y: sl.desde.y, tipo: 'chimenea', salto: sl, caras: [c0, c1] });
      const dx = sl.hasta.x - centro.x, dz = sl.hasta.z - centro.z, l = Math.hypot(dx, dz) || 1;
      P.push({ x: sl.hasta.x + dx / l * 1.2, z: sl.hasta.z + dz / l * 1.2, y: sl.hasta.y, tipo: 'caer' });
      return;
    }
    // acceso a la primera casa del pueblo: por rampa o escalera de piedra se sube andando; por escalera de mano,
    // andando hacia la fachada (se agarra y trepa sola mientras se empuja hacia ella)
    // pruebas: tramo que se cruza andando (disco, pasarela, rampa…), punto a punto; los riesgos los esquiva _esquivar
    if (sl.tipo === 'andar') {
      const dx = sl.hasta.x - sl.desde.x, dz = sl.hasta.z - sl.desde.z, l = Math.hypot(dx, dz) || 1, n = Math.max(1, Math.round(l / 2));
      // (en un pasillo estrecho, cada punto se pisa: si no, se cortan las esquinas contra la pared)
      for (let k = 0; k <= n; k++) P.push({ x: sl.desde.x + dx * k / n, z: sl.desde.z + dz * k / n, y: sl.desde.y + (sl.hasta.y - sl.desde.y) * k / n, tipo: 'eje', ...(sl.preciso ? { cerca: 0.35 } : {}) });
      return;
    }
    // castillo: rastrillo o puente levadizo: se espera delante a que esté abierto (o tendido) el rato de cruzar, y se anda
    if (sl.tipo === 'rastrillo' || sl.tipo === 'puente_levadizo') {
      const dx = sl.hasta.x - sl.desde.x, dz = sl.hasta.z - sl.desde.z, l = Math.hypot(dx, dz) || 1, n = Math.max(1, Math.round(l / 2));
      P.push({ x: sl.desde.x - dx / l * 0.6, z: sl.desde.z - dz / l * 0.6, y: sl.desde.y, tipo: 'carrera', espera: sl });
      for (let k = 0; k <= n; k++) P.push({ x: sl.desde.x + dx * k / n, z: sl.desde.z + dz * k / n, y: sl.desde.y + (sl.hasta.y - sl.desde.y) * k / n, tipo: 'eje' });
      P.push({ x: sl.hasta.x + dx / l * 1, z: sl.hasta.z + dz / l * 1, y: sl.hasta.y, tipo: 'eje' });
      return;
    }
    // saltar un obstáculo en mitad de una plataforma (cajas en una cinta): carrerilla corta, salto y caer al otro lado
    if (sl.tipo === 'obstaculo') {
      const dx = sl.hasta.x - sl.desde.x, dz = sl.hasta.z - sl.desde.z, l = Math.hypot(dx, dz) || 1, dir = { x: dx / l, z: dz / l };
      P.push({ x: sl.desde.x - dir.x * 1.2, z: sl.desde.z - dir.z * 1.2, y: sl.desde.y, tipo: 'carrera', espera: null });
      P.push({ x: sl.desde.x, z: sl.desde.z, y: sl.desde.y, tipo: 'salto', salto: sl, dir, caer: { x: sl.hasta.x + dir.x * 0.6, z: sl.hasta.z + dir.z * 0.6 }, plataforma: null });
      P.push({ x: sl.hasta.x + dir.x * 0.6, z: sl.hasta.z + dir.z * 0.6, y: sl.hasta.y, tipo: 'caer' });
      return;
    }
    // piezas apiladas (cajas, barriles, carro, porche, pozo…): se sube trepando, de pieza en pieza, sin carrerilla
    if (sl.tipo === 'apilado') {
      const pH = plataformaDe(mundo, sl.hasta, 0), caer = pH ? { x: pH.x, z: pH.z } : sl.hasta;
      let dx = caer.x - sl.desde.x, dz = caer.z - sl.desde.z, l = Math.hypot(dx, dz);
      if (l < 0.05) { dx = dirSiNo.x; dz = dirSiNo.z; l = 1; }
      const dir = { x: dx / l, z: dz / l };
      P.push({ x: sl.desde.x - dir.x * 0.5, z: sl.desde.z - dir.z * 0.5, y: sl.desde.y, tipo: 'carrera', espera: null });
      P.push({ x: sl.desde.x, z: sl.desde.z, y: sl.desde.y, tipo: 'salto', salto: sl, dir, caer: { x: caer.x, z: caer.z }, plataforma: pH ? pH.p : null });
      P.push({ x: caer.x, z: caer.z, y: sl.hasta.y, tipo: 'caer' });
      return;
    }
    if (sl.tipo === 'acceso' && (sl.medio === 'andamio' || APILADOS.has(sl.medio))) {   // ya en el último tablón o pieza: a la azotea
      P.push({ x: sl.hasta.x, z: sl.hasta.z, y: sl.hasta.y, tipo: 'caer' });
      return;
    }
    if (sl.tipo === 'acceso') {
      const dx = sl.hasta.x - sl.desde.x, dz = sl.hasta.z - sl.desde.z, l = Math.hypot(dx, dz) || 1;
      P.push({ x: sl.desde.x, z: sl.desde.z, y: sl.desde.y, tipo: 'eje' });
      P.push({ x: sl.hasta.x + dx / l * 0.8, z: sl.hasta.z + dz / l * 0.8, y: sl.hasta.y, tipo: 'caer' });
      return;
    }
    // a nado: se entra en el agua andando y se sale por la otra orilla
    if (sl.tipo === 'nado') {
      const dx = sl.hasta.x - sl.desde.x, dz = sl.hasta.z - sl.desde.z, l = Math.hypot(dx, dz) || 1;
      P.push({ x: sl.desde.x, z: sl.desde.z, y: sl.desde.y, tipo: 'eje' });
      P.push({ x: sl.hasta.x + dx / l * 1.4, z: sl.hasta.z + dz / l * 1.4, y: sl.hasta.y, tipo: 'caer' });
      return;
    }
    const t = sl.momento || 0;
    const pDesde = plataformaDe(mundo, sl.desde, t), pHasta = plataformaDe(mundo, sl.hasta, t);
    const inicio = pDesde ? { x: pDesde.x, z: pDesde.z } : sl.desde;
    let caer = pHasta ? { x: pHasta.x, z: pHasta.z } : null;
    const dir = { x: (caer || sl.hasta).x - inicio.x, z: (caer || sl.hasta).z - inicio.z };
    let l = Math.hypot(dir.x, dir.z);
    if (l < 0.01) { dir.x = dirSiNo.x; dir.z = dirSiNo.z; l = 1; }
    dir.x /= l; dir.z /= l;
    // plataformas grandes (más de 1,8 m del borde al centro): se apunta un poco dentro del borde, no al centro
    // (a lo largo del salto, 1,1 m dentro del borde; de lado, en la línea del centro: en las torres de una muralla el
    // borde que da Mundos- está junto al parapeto)
    if (pHasta && sl.tipo !== 'prueba' && Math.hypot(pHasta.x - sl.hasta.x, pHasta.z - sl.hasta.z) > 1.8) {
      const a = (sl.hasta.x - pHasta.x) * dir.x + (sl.hasta.z - pHasta.z) * dir.z + 1.1;
      caer = { x: pHasta.x + dir.x * a, z: pHasta.z + dir.z * a };
    } else if (pHasta && Math.hypot(pHasta.x - sl.hasta.x, pHasta.z - sl.hasta.z) > 1.8) caer = { x: sl.hasta.x + dir.x * 1.1, z: sl.hasta.z + dir.z * 1.1 };
    // (pruebas: cada una ya da el punto bueno, p. ej. delante de la puerta que se abre)
    if (sl.tipo === 'prueba' && pHasta && !pHasta.p.mov) caer = { x: sl.hasta.x + dir.x * 0.3, z: sl.hasta.z + dir.z * 0.3 };
    // al terreno: siguiendo el salto, 1,4 m dentro de la orilla
    if (!caer) caer = { x: sl.hasta.x + dir.x * 1.4, z: sl.hasta.z + dir.z * 1.4 };
    // despegue: en el borde de la plataforma (o el que da Mundos- si sale del terreno); a la tirolina, junto al poste
    let desde = { x: sl.desde.x, z: sl.desde.z };
    if (sl.tipo === 'tirolina') desde = { x: sl.desde.x - dir.x * 0.7, z: sl.desde.z - dir.z * 0.7 };
    // (desde el borde de la plataforma en la dirección del salto: su medida en esa dirección, no la más corta)
    let rDesde = 0;
    if (pDesde && sl.tipo !== 'tirolina') {
      const q = pDesde.p, lx = dir.x * q.c - dir.z * q.s, lz = dir.x * q.s + dir.z * q.c, a = q.ancho / 2, b = q.fondo / 2;
      rDesde = (q.forma === 'elipse' ? 1 / Math.hypot(lx / a, lz / b) : Math.min(Math.abs(lx) > 1e-6 ? a / Math.abs(lx) : 1e9, Math.abs(lz) > 1e-6 ? b / Math.abs(lz) : 1e9)) - 0.3;
      desde = { x: pDesde.x + dir.x * rDesde, z: pDesde.z + dir.z * rDesde };
    }
    // (despegue desde el terreno en el mismo borde, donde ya baja: un poco atrás, hasta el último suelo a su altura)
    if (!pDesde && mundo && sl.tipo !== 'tirolina') for (let k = 0; k < 15 && mundo.altura(desde.x, desde.z) < sl.desde.y - 0.2; k++) { desde.x -= dir.x * 0.1; desde.z -= dir.z * 0.1; }
    const atras = sl.distancia > 0.5 && sl.tipo !== 'muro' ? 3 : 1.5;
    // (en una cinta, sin volver atrás a coger carrerilla: la cinta empuja hacia atrás; desde el borde mismo)
    // (y en las pruebas que esperan su momento, como las losas al ritmo: la de atrás puede estar apagada)
    const carrera = pDesde && (pDesde.p.arrastre || sl.listo) ? { x: desde.x - dir.x * 0.6, z: desde.z - dir.z * 0.6 } : pDesde ? (rDesde > 2.2 ? { x: desde.x - dir.x * Math.min(3, 2 * rDesde - 0.6), z: desde.z - dir.z * Math.min(3, 2 * rDesde - 0.6) } : { x: pDesde.x - dir.x * 0.6, z: pDesde.z - dir.z * 0.6 })
      : { x: desde.x - dir.x * atras, z: desde.z - dir.z * atras };
    const plat = pHasta ? pHasta.p : null;
    P.push(pega({ x: carrera.x, z: carrera.z, y: sl.desde.y, tipo: 'carrera', espera: sl.periodo || sl.listo ? sl : null }, pDesde));
    P.push(pega({ x: desde.x, z: desde.z, y: sl.desde.y, tipo: 'salto', salto: sl, dir, caer: pega({ x: caer.x, z: caer.z }, pHasta), plataforma: plat }, pDesde));
    P.push(pega({ x: caer.x, z: caer.z, y: sl.hasta.y, tipo: 'caer' }, pHasta));
  };
  // desvío a una gema (esc.juego.gemas): del eje al ramal de islotes, la gema y vuelta por el mismo camino
  // (sin las que no tienen vuelta: un último salto que baja más de lo que se puede subir; pendiente en Mundos-)
  const gemas = opts.gemas ? (juego.gemas || []).filter(g => !sinVuelta(g)) : [];
  const desvio = (g) => {
    const d = g.desde;
    P.push({ x: d.x, z: d.z, y: d.y, tipo: 'eje' });
    const q = ruta[Math.min(ruta.length - 1, d.s)], dir = { x: q.tx, z: q.tz };
    for (const sl of g.saltos) puntosDeSalto(sl, dir);
    P.push({ x: g.x, z: g.z, y: g.y, tipo: 'caer', gema: g.id });
    for (const sl of g.saltos.slice().reverse()) puntosDeSalto({ tipo: sl.tipo, desde: sl.hasta, hasta: sl.desde, distancia: sl.distancia, subida: -sl.subida }, dir);
    P.push({ x: d.x, z: d.z, y: d.y, tipo: 'eje' });
  };
  let s = 0;
  const sUltimo = marcas.length ? marcas[marcas.length - 1].s1 + 3 : 0;
  const ejeHasta = (sFin) => {
    for (; s < sFin; s += 2) {
      const q = ruta[s];
      if (q && q.y != null) P.push({ x: q.x, z: q.z, y: q.y, tipo: 'eje' });
      // (sin «y» pasados todos los saltos: el terreno no siguió el perfil previsto, pero se anda por él hasta la meta)
      else if (q && s > sUltimo && mundo) P.push({ x: q.x, z: q.z, y: mundo.altura(q.x, q.z), tipo: 'eje' });
      // (también si su salida quedó justo detrás, en lo que se salta tras un salto: se vuelve unos metros)
      for (let k = gemas.length - 1; k >= 0; k--) if (gemas[k].desde.s < s + 2) { desvio(gemas[k]); gemas.splice(k, 1); }
    }
  };
  for (let i = 0; i < marcas.length; i++) {
    const m = marcas[i], sl = m.sl;
    ejeHasta(m.s0 - 1);
    // (un ramal que sale en el mismo borde del salto, antes de saltar: después ya no se puede volver, p. ej. tras una tirolina)
    for (let k = gemas.length - 1; k >= 0; k--) if (gemas[k].desde.s <= m.s0 + 3) { desvio(gemas[k]); gemas.splice(k, 1); }
    const q = ruta[Math.min(ruta.length - 1, m.s0)];
    puntosDeSalto(sl, { x: q.tx, z: q.tz });
    s = Math.max(s, m.s1 + 3);   // y vuelta al eje un poco después del hueco (no en su borde, ni en línea recta al siguiente salto: puede cruzar agua)
  }
  ejeHasta(ruta.length);
  // (con castillo, la meta arriba de la torre del homenaje: el último punto)
  const mc = juego.castillo && juego.castillo.meta;
  if (mc) P.push({ x: mc.x, z: mc.z, y: mc.y, tipo: 'eje' });
  return P;
}

export class Bot {
  constructor(juego, mundo, opts) {
    this.plan = planDeRuta(juego, mundo, opts);
    this.mundo = mundo;
    this.i = 0; this.enSalto = null; this.tSalto = 0;
    this.peligros = (opts && opts.peligros) || []; this.saltoPeligro = null;
    this.enemigos = (opts && opts.enemigos) || null;
  }
  // Lanzado por un trampolín o un géiser: el salto que toca es el siguiente con «impulso»
  _rebote(cercano) {
    if (!cercano) {   // el primero con impulso que venga
      for (let k = this.i; k < Math.min(this.plan.length, this.i + 6); k++) {
        const q = this.plan[k];
        if (q.tipo === 'salto' && q.salto.impulso) { if (this.enSalto !== q) { this.enSalto = q; this.i = k; this.tSalto = 0; } return true; }
      }
      return false;
    }
    // (setas: el que sale de la seta en la que acaba de rebotar: el de despegue más cercano, no el primero)
    let mejor = null, md = Infinity, km = -1;
    for (let k = this.i; k < Math.min(this.plan.length, this.i + 9); k++) {
      const q = this.plan[k];
      if (q.tipo !== 'salto' || !q.salto.impulso) continue;
      const d = Math.hypot(q.salto.desde.x - this.cuerpoPos.x, q.salto.desde.z - this.cuerpoPos.z);
      if (d < md) { md = d; mejor = q; km = k; }
    }
    if (!mejor) return false;
    if (this.enSalto !== mejor) { this.enSalto = mejor; this.i = km; this.tSalto = 0; }
    return true;
  }
  // ¿Es buen momento para salir hacia un salto a una plataforma que se mueve? (llegar cuando está más cerca)
  _momento(sl) {
    if (sl.listo) return sl.listo(this.mundo.t);   // (pruebas: el salto dice cuándo es buen momento)
    const adelanto = 0.95, d = ((this.mundo.t + adelanto - sl.momento) % sl.periodo + sl.periodo) % sl.periodo;
    return d < 0.22 || d > sl.periodo - 0.22;
  }
  // Vuelve al punto del plan más cercano (después de reaparecer en un punto de control)
  // (desde/hasta: solo en ese tramo del plan)
  recolocar(pos, desde = 0, hasta = this.plan.length) {
    let mejor = Math.max(0, desde), md = Infinity;
    for (let i = Math.max(0, desde); i < Math.min(this.plan.length, hasta); i++) { const d = d2(donde(this.plan[i]), pos) + Math.abs(this.plan[i].y - pos.y) * 2; if (d < md) { md = d; mejor = i; } }
    // ya en el punto de caída de un salto (reaparece en la llegada de una prueba, p. ej.): a lo siguiente
    const pm = this.plan[mejor];
    if (pm && pm.tipo === 'caer' && d2(donde(pm), pos) < 1.5 && Math.abs(pm.y - pos.y) < 1) { this.i = mejor + 1; this.enSalto = null; return; }
    // si el más cercano es parte de un salto, empieza por su carrera
    while (mejor > 0 && this.plan[mejor].tipo !== 'eje' && this.plan[mejor].tipo !== 'carrera') mejor--;
    this.i = mejor; this.enSalto = null;
  }
  // Entrada para este paso: { x, z, salto, saltoPulsado }
  // Entrada para este paso, esquivando los peligros que haya cerca
  decidir(c, dt) {
    const e = this._decidir(c, dt);
    return this.peligros.length || (this.enemigos && this.enemigos.bichos.length) ? this._esquivar(c, e) : e;
  }
  // ¿Con qué peligro choca y cuándo, si sigue en la dirección (ux, uz) (y si salta ahora)? Simula su carrera
  // (aceleración, gravedad, suelo) 1,5 s y mira dónde estará cada peligro en cada instante (estadoPeligro es una
  // función del tiempo). Los pisotones no cuentan como choque.
  // (evitarCaida: andar por un cortado también cuenta como choque; para los quiebros)
  _choque(c, ux, uz, saltar, lista, pisarVale = true, evitarCaida = false, vel = 1) {
    const DT = 0.04, H = 1.5, t0 = this.mundo.t;
    // los enemigos reaccionan al jugador: se copia su estado y se simula a la vez
    const en = this._hayEnemigos(c) ? this.enemigos.clonar() : null;
    let x = c.pos.x, z = c.pos.z, y = c.pos.y, vx = c.vel.x, vz = c.vel.z, vy = saltar ? A.V_SALTO : 0, aire = saltar;
    for (let t = DT; t <= H; t += DT) {
      const acel = (aire ? A.ACEL_AIRE : A.ACEL_SUELO) * DT, ox = ux * A.VEL_MAX * vel - vx, oz = uz * A.VEL_MAX * vel - vz, ol = Math.hypot(ox, oz);
      if (ol > acel) { vx += ox / ol * acel; vz += oz / ol * acel; } else { vx += ox; vz += oz; }
      // contra un muro (suelo más alto que un peldaño) se para, como el cuerpo de verdad
      const nx = x + vx * DT, nz = z + vz * DT;
      // (y andando no se tira por un cortado: se queda en el borde)
      const gn = sueloBajo(this.mundo, nx, nz, y + A.PELDANO).h;
      if (!aire && gn < y - 1.5 && evitarCaida) return { t, caida: true, pz: { clase: 'cortado', p: {} } };
      if (this.mundo.altura(nx, nz) > y + A.PELDANO || (!aire && gn < y - 1.5)) { vx = 0; vz = 0; } else { x = nx; z = nz; }
      const g = sueloBajo(this.mundo, x, z, y + A.PELDANO).h;
      if (aire) { vy -= A.GRAVEDAD * (vy < 0 ? A.GRAVEDAD_CAIDA : 1) * DT; y += vy * DT; if (y <= g) { y = g; vy = 0; aire = false; } }
      else y = g;
      for (const pz of lista) {
        const r = contacto(pz, pz.estado(t0 + t), { x, y, z }, vy)
          // (el péndulo, con margen: también un poco antes y un poco después)
          || ((pz.clase === 'pendulo' || pz.clase === 'llamarada' || (pz.clase === 'pinchos' && pz.p.ciclo)) &&
              (contacto(pz, pz.estado(t0 + t - 0.15), { x, y, z }, vy) || contacto(pz, pz.estado(t0 + t + 0.2), { x, y, z }, vy)));
        if (r && (r.tipo !== 'pisoton' || !pisarVale)) return { t, pz };
      }
      if (en) {
        en.paso(DT, { x, y, z, vx, vz, enSuelo: !aire });
        const r = en.contacto({ x, y, z }, vy);
        if (r && (r.tipo !== 'pisoton' || !pisarVale)) return { t, pz: { clase: 'enemigo', e: r.e, p: {} } };
      }
    }
    return null;
  }
  // Esquivar: seguir si no choca; saltar si el choque está cerca y saltando no choca; rodear un poco; con los bichos y
  // las rocas, seguir hasta tenerlos cerca (entonces se saltan); si no, esperar (pinchos y fuego que van y vienen,
  // el péndulo) frenando.
  _hayEnemigos(c) { return !!(this.enemigos && this.enemigos.cerca(c.pos.x, c.pos.z, 16)); }
  _esquivar(c, e) {
    // al caer de un salto por un peligro, de vuelta al plan (si ha pasado por encima del despegue de un salto, vuelve a él)
    if (c.enSuelo && this.saltoPeligro) { const i0 = this.saltoPeligro.i; this.saltoPeligro = null; this.recolocar(c.pos, i0 - 2, i0 + 10); }
    else if (this.saltoPeligro) {
      // en el aire (también si rebota en un bicho): hacia un punto un poco más allá del peligro, frenando encima;
      // el salto entero y sin doble salto
      const o = this.saltoPeligro, dx = o.x - c.pos.x, dz = o.z - c.pos.z, d = Math.hypot(dx, dz), vh = Math.hypot(c.vel.x, c.vel.z);
      // (pasado el punto: si había un despegue justo delante, frena; si no, sigue su camino, como predijo)
      const mando = d > 0.6 ? { x: dx / d, z: dz / d } : !o.tope ? { x: e.x, z: e.z } : vh > 0.5 ? { x: -c.vel.x / vh, z: -c.vel.z / vh } : { x: 0, z: 0 };
      return { ...mando, salto: c.vel.y > 0, saltoPulsado: false };
    }
    // un salto del recorrido (subir a algo, un hueco): no despegar si se caería encima de un bicho o se chocaría con
    // algo (el rebote lo desbarataría); se espera un momento a que se aparte
    if (c.enSuelo && e.saltoPulsado && !e.agachar) {
      const lista = cercanos(this.peligros, c.pos.x, c.pos.z, 13), l = Math.hypot(e.x, e.z);
      const ch = (lista.length || this._hayEnemigos(c)) && l > 0.1 && this._choque(c, e.x / l, e.z / l, true, lista, false);
      // (y el salto, sin empezar: si no, en el paso siguiente iría hacia la caída sin haber saltado)
      if (ch) { if (this.enSalto && this.tSalto === 0) this.enSalto = null; return { x: 0, z: 0, salto: false, saltoPulsado: false }; }
    }
    if (!c.enSuelo || c.modo !== 'suelo' || e.salto || e.agachar || this.enSalto) return e;
    const l = Math.hypot(e.x, e.z);
    const lista = cercanos(this.peligros, c.pos.x, c.pos.z, 13); if (!lista.length && !this._hayEnemigos(c)) return e;
    if (l < 0.1) {
      // esperando quieto (a una plataforma, p. ej.): si le va a dar algo (una bola de nieve, una onda), salta en el
      // sitio o se aparta un poco
      const q = this._choque(c, 0, 0, false, lista);
      if (!q || q.t > 0.5) return e;
      const pt = this.plan[this.i];
      if (pt && pt.tipo === 'carrera' && pt.espera) return e;   // (esperando a una plataforma, junto al borde: mejor aguantar)
      if (!this._choque(c, 0, 0, true, lista)) return { x: 0, z: 0, salto: true, saltoPulsado: true };
      return e;
    }
    const ux = e.x / l, uz = e.z / l, ch = this._choque(c, ux, uz, false, lista);
    if (!ch) return e;
    // muros que se mueven en fila (pistones): si el choque es con uno de más allá y los de antes dejan pasar, se
    // avanza hasta el hueco entre ellos (allí ya esperará al siguiente)
    if (ch.pz.clase === 'muro') {
      const ade = pz => (pz.cx - c.pos.x) * ux + (pz.cz - c.pos.z) * uz, dCh = ade(ch.pz);
      const antes = lista.filter(pz => pz !== ch.pz && pz.clase === 'muro' && ade(pz) > -1 && ade(pz) < dCh - 1);
      if (antes.length && !this._choque(c, ux, uz, false, antes)) return e;
    }
    // se saltan los bichos, las rocas y los pinchos (bajos); el fuego (alto) y el péndulo se esperan
    const saltable = ch.pz.clase === 'enemigo' || ch.pz.clase === 'rodante' || ch.pz.clase === 'pinchos' || ch.pz.clase === 'barra';
    if (saltable && ch.t < 0.45 && !this._choque(c, ux, uz, true, lista)) {
      let lejos = Math.min(7, Math.max(3.5, Math.hypot(c.vel.x, c.vel.z) * ch.t + 3)), tope = false;
      // sin pasar del despegue del próximo salto del recorrido
      for (let k = this.i; k < Math.min(this.plan.length, this.i + 10); k++) {
        const q = this.plan[k];
        if (q.tipo === 'salto' || q.tipo === 'carrera' || q.tipo === 'chimenea') { const lim = Math.max(2.5, d2(donde(q), c.pos) - 1); if (lim < lejos) { lejos = lim; tope = true; } break; }
      }
      this.saltoPeligro = { x: c.pos.x + ux * lejos, z: c.pos.z + uz * lejos, i: this.i, tope };
      return { ...e, salto: true, saltoPulsado: true };
    }
    // (rodear no sirve con el péndulo: barre el camino de lado a lado)
    // (ni en un paso estrecho: de lado a lado es el peligro, y a los lados, el vacío o la pared)
    // (con un muro que se mueve, también de lado, siguiendo el hueco)
    for (const ang of ch.pz.clase === 'pendulo' || (ch.pz.p && ch.pz.p.paso) ? [] : ch.pz.clase === 'muro' ? [0.45, -0.45, 0.8, -0.8, 1.25, -1.25, 1.57, -1.57] : [0.45, -0.45, 0.8, -0.8]) {
      const ca = Math.cos(ang), sa = Math.sin(ang), rx = ux * ca - uz * sa, rz = ux * sa + uz * ca;
      if (!this._choque(c, rx, rz, false, lista, true, true)) return { ...e, x: rx * l, z: rz * l };
    }
    // lo que se salta (bichos, rocas, brazos, pinchos): seguir hasta tenerlo cerca, y entonces saltar
    if (saltable && ch.t >= 0.45) return e;
    // esperar, pero cerca: mientras el choque quede lejos, se acerca despacio (desde lejos no daría tiempo a cruzar
    // en el hueco); ya cerca, frena y espera su momento
    // (lejos todavía: se acerca a buen paso; si hay que pararse, desde 0,6 s antes da tiempo)
    if (ch.t > 0.6) { if (ch.t > 1.0) return e; const lento = this._choque(c, ux, uz, false, lista, true, false, 0.35); if (!lento || lento.t > 0.8) { this.esperaPeligro = 3; return { x: ux * 0.35, z: uz * 0.35, salto: false, saltoPulsado: false }; } }
    // ¿y quedarse aquí es seguro? (un pistón o una pared que viene hasta donde espera): si no, atrás
    this.esperaPeligro = 3;   // (esperando a propósito: no es estar bloqueado contra un escalón)
    const quieto = this._choque(c, 0, 0, false, lista);
    if (quieto && quieto.pz && quieto.t < 1.3) {
      // apartarse hacia delante o hacia atrás: hacia donde no le dé (o le dé más tarde)
      const t = (sx) => { const q = this._choque(c, ux * sx, uz * sx, false, lista, true, true, 0.6); return q ? q.t : 9; };
      const sx = t(1) >= t(-1) ? 1 : -1;
      return { x: ux * sx * 0.6, z: uz * sx * 0.6, salto: false, saltoPulsado: false };
    }
    const vh = Math.hypot(c.vel.x, c.vel.z);
    return { x: vh > 0.5 ? -c.vel.x / vh : 0, z: vh > 0.5 ? -c.vel.z / vh : 0, salto: false, saltoPulsado: false };
  }
  _decidir(c, dt) {
    const P = this.plan, nada = { x: 0, z: 0, salto: false, saltoPulsado: false };
    if (c.modo === 'tirolina') return nada;                       // colgado del cable: dejarse llevar
    if (c.modo === 'escalera') { const q = donde(P[this.i] || P[P.length - 1]), dx = q.x - c.pos.x, dz = q.z - c.pos.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l, salto: false, saltoPulsado: false }; }   // trepando: hacia arriba
    this.cuerpoPos = c.pos;
    // (el salto que toca se elige al rebotar, una vez: en el aire ya no cambia)
    // (un rebote nuevo: la velocidad vertical pega un salto hacia arriba)
    const reboteNuevo = c.vel.y - (this.vyAnt == null ? c.vel.y : this.vyAnt) > 4;
    this.vyAnt = c.vel.y;
    // (setas de las pruebas: se elige al rebotar; trampolines y géiseres de las fases: como siempre, en cada paso)
    if (c.modo === 'aire' && c.salto === 'rebote') {
      if (this.plan[this.i] && this.plan[this.i].salto && this.plan[this.i].salto.tipo === 'seta') { if (!this.enRebote || reboteNuevo) { this.enRebote = true; this._rebote(true); } }
      else this._rebote(true);
    } else this.enRebote = false;   // lanzado por un trampolín o un géiser
    if (this.enSalto) {
      // en el aire: hacia el punto de caída (que va con la plataforma, si se mueve), frenando al llegar encima
      this.tSalto += dt;
      const sl = this.enSalto, obj = donde(sl.caer);
      const pl = sl.caer.rel && sl.caer.rel.p, adel = pl ? 0.25 / dt : 0;
      const dx = obj.x + (pl ? pl.dx * adel : 0) - c.pos.x, dz = obj.z + (pl ? pl.dz * adel : 0) - c.pos.z, dist = Math.hypot(dx, dz);
      const v = Math.hypot(c.vel.x - (pl ? pl.dx / dt : 0), c.vel.z - (pl ? pl.dz / dt : 0));
      // distancia que hace falta para frenar empujando hacia atrás (22 m/s²)
      const frenar = v * v / (2 * 22);
      let ix = 0, iz = 0;
      if (dist > 0.15 && dist > frenar * 0.9) { ix = dx / dist; iz = dz / dist; }
      else if (v > 0.4) { ix = -c.vel.x / Math.hypot(c.vel.x, c.vel.z); iz = -c.vel.z / Math.hypot(c.vel.x, c.vel.z); }   // frena empujando hacia atrás
      const sube = sl.salto.subida > 0.3 || sl.salto.distancia > 3.2 || sl.salto.impulso;
      let salto = c.vel.y > 0 && (sube || this.tSalto < 0.12), pulsa = false;
      // doble salto: segunda pulsación al llegar arriba
      if (sl.salto.requiere === 'doble_salto' && c.saltosAire === 0 && c.vel.y < 1.5 && this.tSalto > 0.2) { pulsa = true; salto = true; }
      if (sl.salto.requiere === 'doble_salto' && c.saltosAire > 0 && c.vel.y > 0) salto = true;
      // planeo: el botón mantenido todo el vuelo
      if (sl.salto.requiere === 'planeador' || sl.salto.tipo === 'planeo') { salto = true; if (dist > 1.5) { ix = dx / dist; iz = dz / dist; } }
      if ((c.enSuelo || c.modo === 'nado') && this.tSalto > 0.05) { this.enSalto = null; this.i++; }
      return { x: ix, z: iz, salto, saltoPulsado: pulsa };
    }
    let p = P[this.i];
    if (!p) return nada;
    // avanza el objetivo cuando se llega cerca (en la carrerilla de un salto a una plataforma móvil, espera su momento)
    // (en el tobogán se baja deprisa: un punto cuenta como pasado si se está cerca o ya por debajo de él)
    while (p && p.tipo !== 'salto' && p.tipo !== 'chimenea' && (d2(donde(p), c.pos) < (p.cerca || (p.tipo === 'caer' ? 0.8 : 1.6)) || (p.agachar && (d2(p, c.pos) < 5 || c.pos.y < p.y - 1)))) {
      if (p.espera && !this._momento(p.espera)) { const q = donde(p), dx = q.x - c.pos.x, dz = q.z - c.pos.z, l = Math.hypot(dx, dz); return l > 0.3 ? { x: dx / l * 0.5, z: dz / l * 0.5, salto: false, saltoPulsado: false } : nada; }
      this.i++; p = P[this.i];
    }
    if (!p) return nada;
    const q = donde(p);
    if (p.tipo === 'chimenea') return this._chimenea(c, p, dt);
    if (p.tipo === 'salto') {
      const sl = p.salto;
      // géiser: ponerse encima y esperar a que salga
      if (sl.tipo === 'geiser' && !sl.distancia) {
        const dx = q.x - c.pos.x, dz = q.z - c.pos.z, l = Math.hypot(dx, dz);
        return l > 0.35 ? { x: dx / l * 0.6, z: dz / l * 0.6, salto: false, saltoPulsado: false } : nada;
      }
      // ¿ha llegado al borde (o lo ha pasado)? salta
      const rel = (c.pos.x - q.x) * p.dir.x + (c.pos.z - q.z) * p.dir.z;
      const cerca = sl.distancia === 0 ? d2(q, c.pos) < 0.9 : rel > -0.35;
      // (pruebas: si el salto tiene su momento y no lo es, espera quieto en el borde)
      if (cerca && c.enSuelo && sl.listo && !sl.listo(this.mundo.t)) return nada;
      if (cerca || (!c.enSuelo && c.modo !== 'nado')) {
        this.enSalto = p; this.tSalto = 0;
        // los que piden salto largo, corriendo y agachado
        return { x: p.dir.x, z: p.dir.z, salto: true, saltoPulsado: true, agachar: sl.requiere === 'salto_largo' };
      }
    }
    // pasillo estrecho: por la línea del punto anterior a este, apuntando 1 m por delante en ella (corrige lo que se
    // desvía de lado), algo más despacio; pasado el final de la línea, al siguiente
    const ant = p.cerca && this.i > 0 && P[this.i - 1].tipo === 'eje' ? donde(P[this.i - 1]) : null;
    if (ant && c.enSuelo) {
      const lx = q.x - ant.x, lz = q.z - ant.z, L = Math.hypot(lx, lz);
      if (L > 0.05) {
        const tx = lx / L, tz = lz / L, a = (c.pos.x - ant.x) * tx + (c.pos.z - ant.z) * tz;
        if (a >= L - 0.15) this.i++;
        const s = Math.min(L + 0.6, Math.max(0, a) + 1), ox = ant.x + tx * s - c.pos.x, oz = ant.z + tz * s - c.pos.z, ol = Math.hypot(ox, oz) || 1;
        const v = L - a < 1.2 ? 0.4 : 0.65;   // (despacio al llegar al recodo: si no, se pasa por fuera)
        return { x: ox / ol * v, z: oz / ol * v, salto: false, saltoPulsado: false };
      }
    }
    const dx = q.x - c.pos.x, dz = q.z - c.pos.z, l = Math.hypot(dx, dz) || 1;
    // en los peldaños (distancia 0) llega despacio para no chocar de frente sin haber saltado
    const vel = p.tipo === 'salto' && p.salto.distancia === 0 ? 0.7 : 1;
    // si choca con un desnivel (empuja y no avanza), salta, como haría cualquiera (nadando: brazada)
    this.tBloqueo = (c.enSuelo || c.modo === 'nado') && Math.hypot(c.vel.x, c.vel.z) < (c.modo === 'nado' ? 0.6 : 1) ? (this.tBloqueo || 0) + dt : 0;
    if (this.esperaPeligro > 0) { this.esperaPeligro--; this.tBloqueo = 0; }
    if (this.tBloqueo > 0.3 && !p.agachar) { this.tBloqueo = 0; return { x: dx / l, z: dz / l, salto: true, saltoPulsado: true }; }
    return { x: dx / l * vel, z: dz / l * vel, salto: false, saltoPulsado: false, agachar: !!p.agachar };
  }

  // Chimenea: ir al centro, saltar hacia una cara, y al quedarse pegado saltar hacia la otra, hasta salir por arriba
  _chimenea(c, p, dt) {
    const sl = p.salto, ch = this.ch || (this.ch = { lado: 0, t: 0, antes: false });
    ch.t += dt;
    if (c.pos.y >= sl.hasta.y - 0.2 && c.enSuelo) { this.ch = null; this.i++; return { x: 0, z: 0, salto: false, saltoPulsado: false }; }
    const caraObj = p.caras[ch.lado];
    const dx = caraObj.x - c.pos.x, dz = caraObj.z - c.pos.z, l = Math.hypot(dx, dz) || 1;
    // arriba del todo: seguir empujando contra la pared hasta agarrarse a su borde y subir (luego, a la salida)
    if (c.modo === 'colgado') return { x: Math.sin(c.rumbo), z: Math.cos(c.rumbo), salto: false, saltoPulsado: false };   // subir al borde
    if (c.pos.y > sl.hasta.y - 1.7) { ch.antes = false; return { x: dx / l, z: dz / l, salto: c.vel.y > 0, saltoPulsado: false }; }
    let pulsa = false;
    if (c.enSuelo) {
      // abajo: primero al centro, luego salto hacia la cara (y si se queda en la ladera del pie de una pared, salta)
      const cx = p.x - c.pos.x, cz = p.z - c.pos.z, cl = Math.hypot(cx, cz), v = Math.hypot(c.vel.x, c.vel.z);
      if (c.pos.y < sl.desde.y + 1 && ch.t < 4) {
        // abajo: colocarse en el centro y pararse antes de empezar (llegue corriendo o de lado)
        if (cl > 0.35) return { x: cx / cl * Math.min(1, cl), z: cz / cl * Math.min(1, cl), salto: false, saltoPulsado: false };
        if (v > 0.6) return { x: 0, z: 0, salto: false, saltoPulsado: false };
      }
      pulsa = !ch.antes;
    }
    if (c.modo === 'pared' && !ch.antes) { pulsa = true; ch.lado = 1 - ch.lado; }
    ch.antes = pulsa;
    return { x: dx / l, z: dz / l, salto: pulsa || c.vel.y > 0, saltoPulsado: pulsa };
  }
}

// Juega una partida entera con el bot. Devuelve { llega, tiempo, caidas, fallos: [{ salto, tipo }] }
export function jugarConBot(partida, juego, opts = {}) {
  const DT = 1 / 120, tMax = opts.tMax || 600;
  const bot = new Bot(juego, partida.mundo, { gemas: !!opts.gemas, peligros: partida.peligros, enemigos: partida.enemigos });
  const fallos = [];
  let llega = false, donde = null;
  const antes = partida.alEvento;
  partida.alEvento = (tipo, d) => {
    if (tipo === 'meta') llega = true;
    if (tipo === 'agua' || tipo === 'vacio' || tipo === 'hoyo') donde = { ...partida.cuerpo.pos };
    if (tipo === 'reaparece') { fallos.push({ salto: bot.enSalto && bot.enSalto.salto, tipo: d.tipo, i: bot.i, pos: donde }); bot.recolocar(partida.cuerpo.pos); }
    antes(tipo, d);
  };
  let atascado = 0, ultimo = { x: 0, z: 0 }, tUltimo = 0;
  for (let t = 0; t < tMax && !llega; t += DT) {
    const e = bot.decidir(partida.cuerpo, DT);
    partida.paso(e, DT);
    // atasco: si en 8 s no avanza 2 m, lo apunta y salta al siguiente punto del plan
    if (t - tUltimo > 8) {
      if (d2(partida.cuerpo.pos, ultimo) < 2) { atascado++; fallos.push({ tipo: 'atasco', i: bot.i, pos: { ...partida.cuerpo.pos } }); bot.i++; bot.enSalto = null; }
      ultimo = { ...partida.cuerpo.pos }; tUltimo = t;
    }
    if (fallos.length > (opts.maxFallos || 12)) break;
  }
  return { llega, tiempo: partida.tiempo, caidas: partida.caidas, fallos, atascado, gemas: partida.gemasCogidas, totalGemas: partida.gemas.length, golpes: partida.golpes || 0, pisotones: partida.pisotones || 0 };
}
