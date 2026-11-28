// Una fase: el escenario de Mundos- convertido en mundo de colisión, y el estado de la partida (monedas, puntos de
// control, meta, cronómetro). Sin three.js ni DOM: lo usan el juego y las pruebas de Node.
import { crearMundo, crearCuerpo, situar, pasoFisica } from './fisica.js';

const RAD = Math.PI / 180;

// Parte de arriba y de abajo de cada estilo de plataforma, como las dibuja js/escena-3d.js (plataformaNatural)
function solidoPlataforma(E, esc, el) {
  const p = el.props, base = E.alturaEn(esc, el.x, el.z) + (el.y || 0), arriba = base + (p.grosor || 0);
  let abajo, forma = 'caja';
  if (p.estilo === 'madera') abajo = arriba - 0.35;
  else if (p.estilo === 'islote') { forma = 'elipse'; abajo = arriba - Math.max(2.2, Math.min(p.ancho, p.fondo) * 0.75); }
  else if (p.estilo === 'piedra') { forma = 'elipse'; abajo = arriba - Math.max(1.2, p.grosor * 1.6); }
  else abajo = base;
  // las repisas de madera (tablones de 35 cm) se atraviesan desde abajo: en la pared están unas encima de otras
  const atravesable = p.estilo === 'madera';
  return { id: el.id, x: el.x, z: el.z, rot: (el.rotY || 0) * RAD, ancho: p.ancho * (el.escala || 1), fondo: p.fondo * (el.escala || 1), arriba, abajo, forma, atravesable, estilo: p.estilo || 'color' };
}

// Mundo de colisión de un escenario (E = Escenario de Mundos-)
export function mundoDeEscenario(E, esc) {
  const els = esc.elementos;
  return crearMundo({
    altura: (x, z) => E.alturaEn(esc, x, z),
    limite: esc.terreno.tam / 2,
    plataformas: els.filter(e => e.tipo === 'plataforma').map(e => solidoPlataforma(E, esc, e)),
    aguas: els.filter(e => e.tipo === 'agua').map(e => ({
      id: e.id, x: e.x, z: e.z, rot: (e.rotY || 0) * RAD, ancho: e.props.ancho, largo: e.props.largo,
      nivel: E.alturaEn(esc, e.x, e.z) + (e.y || 0), lava: !!e.props.lava
    }))
  });
}

// Partida en una fase. Avisa de lo que pasa con alEvento(tipo, datos).
export class Partida {
  constructor(E, esc, opts) {
    opts = opts || {};
    this.E = E; this.esc = esc; this.alEvento = opts.alEvento || (() => {});
    this.mundo = mundoDeEscenario(E, esc);
    const els = esc.elementos;
    const inicio = els.find(e => e.tipo === 'inicio') || { x: 0, z: 0, rotY: 0 };
    this.inicio = { x: inicio.x, z: inicio.z, rumbo: (inicio.rotY || 0) * RAD, orden: 0 };
    this.controles = els.filter(e => e.tipo === 'checkpoint').sort((a, b) => a.props.orden - b.props.orden)
      .map(e => ({ id: e.id, x: e.x, z: e.z, y: E.alturaEn(esc, e.x, e.z), rumbo: (e.rotY || 0) * RAD, orden: e.props.orden, radio: Math.max(3, (e.props.ancho || 10) / 2), tocado: false }));
    const meta = els.find(e => e.tipo === 'meta');
    this.meta = meta && { id: meta.id, x: meta.x, z: meta.z, y: E.alturaEn(esc, meta.x, meta.z), radio: Math.max(3, (meta.props.ancho || 12) / 2) };
    this.monedas = els.filter(e => e.tipo === 'moneda')
      .map(e => ({ id: e.id, x: e.x, z: e.z, y: E.alturaEn(esc, e.x, e.z) + (e.y || 0) + (e.props.tam || 1), cogida: false }));
    this.cuerpo = crearCuerpo(0, 0, 0, this.inicio.rumbo);
    situar(this.cuerpo, this.mundo, this.inicio.x, this.inicio.z, this.inicio.rumbo);
    this.reaparicion = this.inicio;
    this.tiempo = 0; this.caidas = 0; this.terminada = false; this.cogidas = 0;
    this.empezada = false;
    this.hoyos = crearDetectorHoyos(esc.juego && esc.juego.ruta);
  }
  get totalMonedas() { return this.monedas.length; }

  // Un paso fijo de simulación. entrada: la de pasoFisica.
  paso(entrada, dt) {
    if (this.terminada) return [];
    if (!this.empezada && (Math.hypot(entrada.x || 0, entrada.z || 0) > 0.05 || entrada.saltoPulsado)) this.empezada = true;
    if (this.empezada) this.tiempo += dt;
    const c = this.cuerpo, ev = pasoFisica(c, entrada, this.mundo, dt);
    for (const e of ev) this.alEvento(e, c);
    if (ev.includes('agua') || ev.includes('vacio')) { this.caida(ev.includes('agua') ? 'agua' : 'vacio'); return ev; }
    const p = c.pos;
    // en un hoyo junto a la ruta del que no se puede salir (una grieta poco honda, el pie de un cortado)
    if (c.enSuelo && this.hoyos && this.hoyos(p.x, p.z, p.y)) { this.alEvento('hoyo', c); this.caida('hoyo'); return ev; }
    // monedas: a 1,3 m del centro del cuerpo
    for (const m of this.monedas) {
      if (m.cogida) continue;
      const dx = m.x - p.x, dz = m.z - p.z, dy = m.y - (p.y + 0.9);
      if (dx * dx + dz * dz < 1.3 * 1.3 && Math.abs(dy) < 1.6) { m.cogida = true; this.cogidas++; this.alEvento('moneda', m); }
    }
    // puntos de control: en el suelo, dentro del arco
    for (const k of this.controles) {
      if (k.tocado || !c.enSuelo) continue;
      if (Math.hypot(k.x - p.x, k.z - p.z) < k.radio && Math.abs(p.y - k.y) < 4) {
        k.tocado = true;
        if (k.orden >= (this.reaparicion.orden || 0)) this.reaparicion = k;
        this.alEvento('control', k);
      }
    }
    if (this.meta && Math.hypot(this.meta.x - p.x, this.meta.z - p.z) < this.meta.radio && Math.abs(p.y - this.meta.y) < 4) {
      this.terminada = true; this.alEvento('meta', { tiempo: this.tiempo, monedas: this.cogidas, total: this.totalMonedas, caidas: this.caidas });
    }
    return ev;
  }

  // Caer al agua o al vacío: vuelve al último punto de control
  caida(tipo) {
    this.caidas++;
    const r = this.reaparicion;
    situar(this.cuerpo, this.mundo, r.x, r.z, r.rumbo);
    this.alEvento('reaparece', { tipo, punto: r });
  }
}

// Detector de hoyos: con la ruta de Mundos- (esc.juego.ruta, el eje cada metro con la altura del suelo transitable),
// estar de pie más de HOYO m por debajo de todo el eje que pasa a menos de 4 m es haberse caído a un sitio del que no
// se sale saltando. Al pie de la pared o de un escalón no salta, porque el eje de antes del obstáculo está a esa altura.
const HOYO = 2.8;
function crearDetectorHoyos(ruta) {
  if (!ruta || !ruta.length) return null;
  const CEL = 4, celdas = new Map(), k = (i, j) => i * 100003 + j;
  for (const q of ruta) {
    if (q.y == null) continue;
    const c = k(Math.floor(q.x / CEL), Math.floor(q.z / CEL));
    if (!celdas.has(c)) celdas.set(c, []);
    celdas.get(c).push(q);
  }
  return (x, z, y) => {
    const ci = Math.floor(x / CEL), cj = Math.floor(z / CEL);
    let min = Infinity;
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      for (const q of celdas.get(k(i, j)) || []) if (Math.hypot(q.x - x, q.z - z) < 4 && q.y < min) min = q.y;
    }
    return min !== Infinity && y < min - HOYO;
  };
}

// Estrellas de una fase (0–3): una por llegar, otra por el tiempo y otra por las monedas
export function estrellas(res, fase) {
  let n = 1;
  if (res.tiempo <= fase.tiempoOro) n++;
  if (res.monedas >= Math.ceil(res.total * 0.8)) n++;
  return n;
}
