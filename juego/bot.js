// Bot que juega una fase con la misma física que el jugador: sigue esc.juego.ruta (el eje del recorrido que da
// Mundos-) y salta en cada salto de esc.juego.saltos, frenando en el aire para caer en la plataforma.
// Sirve para comprobar que lo que el generador da por jugable se pasa de verdad (test/bot.test.js).
// No hace trampas: solo decide la entrada (dirección y botón de salto), como un mando.

const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Plataforma en la que está un punto de un salto (por su caja, como mide Mundos-, y a su altura)
function plataformaDe(mundo, p) {
  if (!mundo) return null;
  let mejor = null, md = Infinity;
  for (const q of mundo.cerca(p.x, p.z)) {
    if (Math.abs(q.arriba - p.y) > 0.35) continue;
    const forma = q.forma; q.forma = 'caja';
    const dentro = mundo.dentro(q, p.x, p.z, 0.3);
    q.forma = forma;
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (dentro && d < md) { md = d; mejor = q; }
  }
  return mejor;
}

// Lista de puntos de paso: el eje (cada 2 m donde hay suelo) y, en cada salto, el despegue y el aterrizaje.
// Si el salto sale de una plataforma o llega a una, se toma carrerilla desde su centro y se apunta a su centro:
// así vale aunque la plataforma sea redonda (islotes y piedras) y el salto se haya medido hasta la esquina de su caja.
export function planDeRuta(juego, mundo, opts = {}) {
  const ruta = juego.ruta, saltos = juego.saltos || [];
  // s de un punto: el del punto del eje más cercano
  const sDe = (p, desde) => {
    let mejor = desde, md = Infinity;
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
  for (let k = 0; k < saltos.length; k++) {
    let sl = saltos[k];
    if (sl.tipo === 'grieta' && grietas[nGrieta]) {
      const t = grietas[nGrieta++];
      const a = conSuelo(Math.floor(t.s0), -1), b = conSuelo(Math.ceil(t.s1), 1);
      const ok = d2(a, sl.desde) > 2.5;   // solo si el de Mundos- está fuera del eje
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
    if (primero && !plataformaDe(mundo, sl.desde)) { const q = ejeCerca(sl.desde, sAnt, -1); if (q) sl = Object.assign({}, sl, { desde: q, corregido: true }); }
    if (ultimo && !plataformaDe(mundo, sl.hasta)) { const q = ejeCerca(sl.hasta, sAnt, 1); if (q) sl = Object.assign({}, sl, { hasta: q, corregido: true }); }
    const s0 = sDe(sl.desde, sAnt);
    let s1 = Math.max(s0, sDe(sl.hasta, s0));
    // al acabar una cadena (la última piedra a la orilla), se vuelve al eje pasado el final del tramo
    if (ultimo) { const t = (juego.tramos || []).find(t => s0 >= t.s0 - 1 && s0 <= t.s1 + 1 && t.tipo !== 'llano'); if (t && t.tipo !== 'escalones' && t.tipo !== 'muro') s1 = Math.max(s1, Math.ceil(t.s1)); }
    marcas.push({ k, sl, s0, s1 });
    sAnt = s0;
  }
  const P = [];
  // los tres puntos de un salto: carrerilla, despegue y caída
  const puntosDeSalto = (sl, dirSiNo) => {
    const pDesde = plataformaDe(mundo, sl.desde), pHasta = plataformaDe(mundo, sl.hasta);
    const inicio = pDesde ? { x: pDesde.x, z: pDesde.z } : sl.desde;
    let caer = pHasta ? { x: pHasta.x, z: pHasta.z } : null;
    const dir = { x: (caer || sl.hasta).x - inicio.x, z: (caer || sl.hasta).z - inicio.z };
    let l = Math.hypot(dir.x, dir.z);
    if (l < 0.01) { dir.x = dirSiNo.x; dir.z = dirSiNo.z; l = 1; }
    dir.x /= l; dir.z /= l;
    // al terreno: siguiendo el salto, 1,4 m dentro de la orilla
    if (!caer) caer = { x: sl.hasta.x + dir.x * 1.4, z: sl.hasta.z + dir.z * 1.4 };
    // despegue: en el borde de la plataforma (o el que da Mundos- si sale del terreno)
    let desde = { x: sl.desde.x, z: sl.desde.z };
    if (pDesde) { const r = Math.min(pDesde.ancho, pDesde.fondo) / 2 - 0.3; desde = { x: pDesde.x + dir.x * r, z: pDesde.z + dir.z * r }; }
    const atras = sl.distancia > 0.5 && sl.tipo !== 'muro' ? 3 : 1.5;
    const carrera = pDesde ? { x: pDesde.x - dir.x * 0.6, z: pDesde.z - dir.z * 0.6 } : { x: desde.x - dir.x * atras, z: desde.z - dir.z * atras };
    P.push({ x: carrera.x, z: carrera.z, y: sl.desde.y, tipo: 'carrera' });
    P.push({ x: desde.x, z: desde.z, y: sl.desde.y, tipo: 'salto', salto: sl, dir, caer, plataforma: pHasta });
    P.push({ x: caer.x, z: caer.z, y: sl.hasta.y, tipo: 'caer' });
  };
  // desvío a una gema (esc.juego.gemas): del eje al ramal de islotes, la gema y vuelta por el mismo camino
  const gemas = opts.gemas ? (juego.gemas || []).slice() : [];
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
  const ejeHasta = (sFin) => {
    for (; s < sFin; s += 2) {
      const q = ruta[s]; if (q && q.y != null) P.push({ x: q.x, z: q.z, y: q.y, tipo: 'eje' });
      for (let k = gemas.length - 1; k >= 0; k--) if (gemas[k].desde.s >= s && gemas[k].desde.s < s + 2) { desvio(gemas[k]); gemas.splice(k, 1); }
    }
  };
  for (let i = 0; i < marcas.length; i++) {
    const m = marcas[i], sl = m.sl;
    ejeHasta(m.s0 - 1);
    const q = ruta[Math.min(ruta.length - 1, m.s0)];
    puntosDeSalto(sl, { x: q.tx, z: q.tz });
    s = Math.max(s, m.s1 + 3);   // y vuelta al eje un poco después del hueco (no en su borde, ni en línea recta al siguiente salto: puede cruzar agua)
  }
  ejeHasta(ruta.length);
  return P;
}

export class Bot {
  constructor(juego, mundo, opts) {
    this.plan = planDeRuta(juego, mundo, opts);
    this.i = 0; this.enSalto = null; this.tSalto = 0;
  }
  // Vuelve al punto del plan más cercano (después de reaparecer en un punto de control)
  recolocar(pos) {
    let mejor = 0, md = Infinity;
    for (let i = 0; i < this.plan.length; i++) { const d = d2(this.plan[i], pos) + Math.abs(this.plan[i].y - pos.y) * 2; if (d < md) { md = d; mejor = i; } }
    // si el más cercano es parte de un salto, empieza por su carrera
    while (mejor > 0 && this.plan[mejor].tipo !== 'eje' && this.plan[mejor].tipo !== 'carrera') mejor--;
    this.i = mejor; this.enSalto = null;
  }
  // Entrada para este paso: { x, z, salto, saltoPulsado }
  decidir(c, dt) {
    const P = this.plan;
    if (this.enSalto) {
      // en el aire: hacia el punto de caída, frenando al llegar encima
      this.tSalto += dt;
      const sl = this.enSalto, obj = sl.caer;
      const dx = obj.x - c.pos.x, dz = obj.z - c.pos.z, dist = Math.hypot(dx, dz);
      const v = Math.hypot(c.vel.x, c.vel.z);
      // distancia que hace falta para frenar empujando hacia atrás (22 m/s²)
      const frenar = v * v / (2 * 22);
      let ix = 0, iz = 0;
      if (dist > 0.15 && dist > frenar * 0.9) { ix = dx / dist; iz = dz / dist; }
      else if (v > 0.4) { ix = -c.vel.x / v; iz = -c.vel.z / v; }   // frena empujando hacia atrás (soltar apenas frena)
      const sube = sl.salto.subida > 0.3 || sl.salto.distancia > 3.2;
      const salto = c.vel.y > 0 && (sube || this.tSalto < 0.12);
      if (c.enSuelo && this.tSalto > 0.05) { this.enSalto = null; this.i++; }
      return { x: ix, z: iz, salto, saltoPulsado: false };
    }
    let p = P[this.i];
    if (!p) return { x: 0, z: 0, salto: false, saltoPulsado: false };
    // avanza el objetivo cuando se llega cerca
    while (p && p.tipo !== 'salto' && d2(p, c.pos) < (p.tipo === 'caer' ? 0.8 : 1.6)) { this.i++; p = P[this.i]; }
    if (!p) return { x: 0, z: 0, salto: false, saltoPulsado: false };
    if (p.tipo === 'salto') {
      // ¿ha llegado al borde (o lo ha pasado)? salta
      const rel = (c.pos.x - p.x) * p.dir.x + (c.pos.z - p.z) * p.dir.z;
      const cerca = p.salto.distancia === 0 ? d2(p, c.pos) < 0.9 : rel > -0.35;
      if (cerca || !c.enSuelo) {
        this.enSalto = p; this.tSalto = 0;
        return { x: p.dir.x, z: p.dir.z, salto: true, saltoPulsado: true };
      }
    }
    const dx = p.x - c.pos.x, dz = p.z - c.pos.z, l = Math.hypot(dx, dz) || 1;
    // en los peldaños (distancia 0) llega despacio para no chocar de frente sin haber saltado
    const vel = p.tipo === 'salto' && p.salto.distancia === 0 ? 0.7 : 1;
    // si choca con un desnivel (empuja y no avanza), salta, como haría cualquiera
    this.tBloqueo = c.enSuelo && Math.hypot(c.vel.x, c.vel.z) < 1 ? (this.tBloqueo || 0) + dt : 0;
    if (this.tBloqueo > 0.3) { this.tBloqueo = 0; return { x: dx / l, z: dz / l, salto: true, saltoPulsado: true }; }
    return { x: dx / l * vel, z: dz / l * vel, salto: false, saltoPulsado: false };
  }
}

// Juega una partida entera con el bot. Devuelve { llega, tiempo, caidas, fallos: [{ salto, tipo }] }
export function jugarConBot(partida, juego, opts = {}) {
  const DT = 1 / 120, tMax = opts.tMax || 600;
  const bot = new Bot(juego, partida.mundo, { gemas: !!opts.gemas });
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
  return { llega, tiempo: partida.tiempo, caidas: partida.caidas, fallos, atascado, gemas: partida.gemasCogidas, totalGemas: partida.gemas.length };
}
