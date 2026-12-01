// Enemigos del juego, en los tramos de patrulla que pone Mundos- (elementos «peligro» de clase patrulla: van y
// vienen entre a y b). Mundos- dice dónde; el juego decide qué bicho es (según el mundo) y cómo se comporta:
//   escarabajo (Prado)    si te ve delante, rasca el suelo y embiste; al final de la carrera queda aturdido
//   erizo (Otoño)         si te acercas se hace una bola de púas (encima pincha)
//   escorpion (Desierto)  si estás delante y cerca, levanta la cola y pica
//   pinguino (Nieve)      te tira bolas de nieve (apunta adonde vas)
//   golem (Volcán)        si te acercas, golpea el suelo: una onda de fuego que hay que saltar
// En los mundos de después también salen los de antes. A todos se les puede caer encima para quitarlos de en medio,
// salvo cuando se protegen (bola de púas, cola levantada, brazos arriba): entonces pincha.
// Sin three.js ni DOM. El estado se puede copiar (clonar) para que el bot prediga qué harán (bot.js).
import { sueloBajo, AJUSTES as A } from './fisica.js';

// escala: la del modelo de Blender; radio y alto: su choque (se saltan: el salto llega a 3,4 m)
export const TIPOS = {
  escarabajo: { vel: 1.4, radio: 0.68, alto: 0.8, escala: 1.4, mundo: 0 },
  erizo: { vel: 1.1, radio: 0.62, alto: 0.75, escala: 1.6, mundo: 1 },
  escorpion: { vel: 1.3, radio: 0.62, alto: 0.6, escala: 1.45, mundo: 2 },
  pinguino: { vel: 0.9, radio: 0.45, alto: 1.25, escala: 1.3, mundo: 3 },
  golem: { vel: 0.8, radio: 0.62, alto: 1.4, escala: 1.25, mundo: 4 }
};
const POR_MUNDO = ['escarabajo', 'erizo', 'escorpion', 'pinguino', 'golem'];
const BIOMA = { templado: 0, otono: 1, desierto: 2, nevado: 3, volcanico: 4 };
const G_NIEVE = 14, V_NIEVE = 9, R_NIEVE = 0.28, V_ONDA = 6.5, R_ONDA_MAX = 6;

// (de la semilla del nivel, no de esc.id: ese lo pone Mundos- al azar en cada carga)
const semillaDe = esc => String((esc.terreno && esc.terreno.gen && esc.terreno.gen.semilla) || 1) + ':' + String(esc.juego && esc.juego.dificultad);
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// El bicho de una patrulla: el del mundo, más a menudo; y alguno de los mundos de antes
export function tipoDe(id, bioma) {
  const n = BIOMA[bioma] || 0, h = hash(id);
  return n === 0 || h % 100 < 55 ? POR_MUNDO[n] : POR_MUNDO[(h >>> 8) % n];
}

export class Enemigos {
  // lista: elementos de Mundos- (tipo «peligro», clase «patrulla»)
  // (opts.tipo: todos de ese tipo, para las pruebas)
  constructor(lista, mundo, bioma, opts = {}) {
    this.mundo = mundo; this.bichos = []; this.bolas = []; this.ondas = []; this.eventos = [];
    for (const el of lista || []) {
      const p = el.props, a = p.a, b = p.b, L = Math.hypot(b.x - a.x, b.z - a.z) || 1, tipo = opts.tipo || tipoDe(el.id, bioma), T = TIPOS[tipo];
      const u = L * ((hash(el.id + 'u') % 1000) / 1000);
      const e = { id: el.id, tipo, ax: a.x, az: a.z, ay: a.y, bx: b.x, bz: b.z, by: b.y, L, u, dir: hash(el.id) % 2 ? 1 : -1,
        x: 0, y: 0, z: 0, rumbo: 0, estado: 'patrulla', t: 0, enfriar: 1, vivo: true, tMuerto: 0, radio: T.radio, alto: T.alto, vel: T.vel, escala: T.escala, moviendo: true };
      this._colocar(e);
      this.bichos.push(e);
    }
    // el bicho propio del mundo sale siempre (si el azar no lo ha puesto, el primero lo es)
    const propio = POR_MUNDO[BIOMA[bioma] || 0];
    if (!opts.tipo && this.bichos.length && !this.bichos.some(e => e.tipo === propio)) {
      const e = this.bichos[0], T = TIPOS[propio];
      Object.assign(e, { tipo: propio, radio: T.radio, alto: T.alto, vel: T.vel, escala: T.escala });
    }
  }
  // Copia para predecir (comparte el mundo, que no cambia)
  clonar() {
    const c = Object.create(Enemigos.prototype);
    c.mundo = this.mundo; c.eventos = [];
    c.bichos = this.bichos.map(e => ({ ...e }));
    c.bolas = this.bolas.map(b => ({ ...b }));
    c.ondas = this.ondas.map(o => ({ ...o }));
    return c;
  }
  _colocar(e) {
    const f = e.u / e.L, yl = e.ay + (e.by - e.ay) * f;
    e.x = e.ax + (e.bx - e.ax) * f; e.z = e.az + (e.bz - e.az) * f;
    e.y = sueloBajo(this.mundo, e.x, e.z, yl + 1).h;
  }
  _evento(tipo, e, extra) { this.eventos.push({ tipo, id: e.id, bicho: e.tipo, x: e.x, y: e.y, z: e.z, ...extra }); }

  // j: el jugador { x, y, z, vx, vz, enSuelo } (pies)
  paso(dt, j) {
    for (const e of this.bichos) {
      if (!e.vivo) { e.tMuerto += dt; continue; }
      e.t += dt; e.enfriar -= dt;
      const fx = (e.bx - e.ax) / e.L * e.dir, fz = (e.bz - e.az) / e.L * e.dir;   // hacia donde va
      const rx = j.x - e.x, rz = j.z - e.z, dy = j.y - e.y, d = Math.hypot(rx, rz);
      const delante = rx * fx + rz * fz, lado = Math.abs(rx * fz - rz * fx);
      let vel = 0;
      switch (e.tipo) {
        case 'escarabajo':
          if (e.estado === 'patrulla') {
            vel = e.vel;
            if (e.enfriar <= 0 && Math.abs(dy) < 1.2 && lado < 1.6 && Math.abs(delante) < 6.5) {
              if (delante < 0) e.dir = -e.dir;   // se da la vuelta
              this._estado(e, 'prepara'); this._evento('prepara', e);
            }
          } else if (e.estado === 'prepara') { if (e.t > 0.65) { this._estado(e, 'embiste'); this._evento('embiste', e); } }
          else if (e.estado === 'embiste') {
            vel = 7.5;
            const fin = e.dir > 0 ? e.u >= e.L - 0.05 : e.u <= 0.05;
            if (fin || e.t > 1.8) { this._estado(e, fin ? 'aturdido' : 'patrulla'); e.enfriar = 1.6; }
          } else if (e.estado === 'aturdido' && e.t > 1.1) this._estado(e, 'patrulla');
          break;
        case 'erizo':
          if (e.estado === 'patrulla') {
            vel = e.vel;
            if (e.enfriar <= 0 && d < 3 && Math.abs(dy) < 1.5) { this._estado(e, 'erizado'); this._evento('eriza', e); }
          } else if (e.estado === 'erizado' && e.t > 1.8) { this._estado(e, 'patrulla'); e.enfriar = 1.2; }
          break;
        case 'escorpion':
          if (e.estado === 'patrulla') {
            vel = e.vel;
            if (e.enfriar <= 0 && delante > 0 && delante < 2.8 && lado < 1.3 && Math.abs(dy) < 1) { this._estado(e, 'prepara'); this._evento('prepara', e); }
          } else if (e.estado === 'prepara') { if (e.t > 0.45) { this._estado(e, 'pica'); this._evento('pica', e); } }
          else if (e.estado === 'pica') { if (e.t > 0.3) this._estado(e, 'recupera'); }
          else if (e.estado === 'recupera' && e.t > 0.7) { this._estado(e, 'patrulla'); e.enfriar = 0.8; }
          break;
        case 'pinguino':
          if (e.estado === 'patrulla') {
            vel = e.vel;
            if (e.enfriar <= 0 && d < 10 && d > 2 && Math.abs(dy) < 5 && j.enSuelo !== false) { this._estado(e, 'lanza'); e.objetivo = { x: j.x, z: j.z }; }
          } else if (e.estado === 'lanza') {
            e.rumbo = Math.atan2(rx, rz);
            if (!e.lanzada && e.t > 0.35) { e.lanzada = true; this._lanzar(e, j); }
            if (e.t > 0.6) { this._estado(e, 'patrulla'); e.lanzada = false; e.enfriar = 2.4; }
          }
          break;
        case 'golem':
          if (e.estado === 'patrulla') {
            vel = e.vel;
            if (e.enfriar <= 0 && d < 5.5 && Math.abs(dy) < 2) { this._estado(e, 'prepara'); this._evento('prepara', e); e.rumbo = Math.atan2(rx, rz); }
          } else if (e.estado === 'prepara') {
            if (e.t > 0.75) { this._estado(e, 'golpea'); this.ondas.push({ x: e.x, y: e.y, z: e.z, r: 0.6, t: 0, id: e.id }); this._evento('golpea', e); }
          } else if (e.estado === 'golpea') { if (e.t > 0.4) this._estado(e, 'recupera'); }
          else if (e.estado === 'recupera' && e.t > 1.4) { this._estado(e, 'patrulla'); e.enfriar = 1.0; }
          break;
      }
      // andar por su tramo (y dar la vuelta en los extremos)
      e.moviendo = vel > 0;
      if (vel > 0) {
        e.u += e.dir * vel * dt;
        if (e.u > e.L) { e.u = e.L; if (e.estado === 'patrulla') e.dir = -1; }
        if (e.u < 0) { e.u = 0; if (e.estado === 'patrulla') e.dir = 1; }
        this._colocar(e);
        if (e.tipo !== 'pinguino' || e.estado !== 'lanza') e.rumbo = Math.atan2((e.bx - e.ax) * e.dir, (e.bz - e.az) * e.dir);
      }
    }
    // bolas de nieve: tiro parabólico; se deshacen al tocar el suelo
    for (const b of this.bolas) {
      b.t += dt; b.vy -= G_NIEVE * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const g = this.mundo.altura(b.x, b.z);
      if (b.y - R_NIEVE < g || b.t > 4) { b.fin = true; this.eventos.push({ tipo: 'nieve', x: b.x, y: Math.max(g, b.y), z: b.z }); }
    }
    if (this.bolas.length) this.bolas = this.bolas.filter(b => !b.fin);
    // ondas del gólem: un anillo que crece por el suelo
    for (const o of this.ondas) { o.t += dt; o.r += V_ONDA * dt; }
    if (this.ondas.length) this.ondas = this.ondas.filter(o => o.r < R_ONDA_MAX);
  }
  _estado(e, s) { e.estado = s; e.t = 0; }
  _lanzar(e, j) {
    // apunta adonde estará el jugador cuando llegue la bola
    const x0 = e.x, y0 = e.y + 1.1, z0 = e.z;
    let tx = j.x, tz = j.z;
    const tf = Math.min(1.6, Math.max(0.5, Math.hypot(tx - x0, tz - z0) / V_NIEVE));
    tx += (j.vx || 0) * tf; tz += (j.vz || 0) * tf;
    const ty = j.y + 0.9;
    this.bolas.push({ x: x0, y: y0, z: z0, vx: (tx - x0) / tf, vz: (tz - z0) / tf, vy: (ty - y0) / tf + G_NIEVE * tf / 2, t: 0, id: e.id });
    this._evento('lanza', e);
  }

  // ¿Qué le pasa al jugador (pies en pos, velocidad vertical vy)? null | { tipo: 'pisoton', e } | { tipo: 'golpe', dx, dz, fuerza, sube }
  contacto(pos, vy) {
    for (const e of this.bichos) {
      if (!e.vivo) continue;
      const dx = pos.x - e.x, dz = pos.z - e.z, dh = Math.hypot(dx, dz);
      // el escorpión pica delante de él
      if (e.tipo === 'escorpion' && e.estado === 'pica') {
        const px = e.x + Math.sin(e.rumbo) * 1.5, pz = e.z + Math.cos(e.rumbo) * 1.5;
        if (Math.hypot(pos.x - px, pos.z - pz) < 0.6 + A.RADIO && pos.y < e.y + 0.9 && pos.y + A.ALTO > e.y) return { tipo: 'golpe', dx: pos.x - e.x, dz: pos.z - e.z, fuerza: 7, sube: 6, e };
      }
      if (dh > e.radio + A.RADIO * 0.9 || pos.y > e.y + e.alto + 0.05 || pos.y + A.ALTO < e.y) continue;
      const protegido = (e.tipo === 'erizo' && e.estado === 'erizado') || (e.tipo === 'escorpion' && (e.estado === 'prepara' || e.estado === 'pica')) || (e.tipo === 'golem' && e.estado === 'prepara');
      if (vy < 0 && pos.y > e.y + e.alto * 0.5 && !protegido) return { tipo: 'pisoton', e };
      const fuerte = e.tipo === 'escarabajo' && e.estado === 'embiste';
      return { tipo: 'golpe', dx: fuerte ? Math.sin(e.rumbo) : dx, dz: fuerte ? Math.cos(e.rumbo) : dz, fuerza: fuerte ? 9 : 7, sube: protegido ? 9 : 6.5, e };
    }
    for (const b of this.bolas) {
      const y0 = pos.y + A.RADIO, y1 = pos.y + A.ALTO - A.RADIO, yc = Math.max(y0, Math.min(y1, b.y));
      if (Math.hypot(b.x - pos.x, b.y - yc, b.z - pos.z) < R_NIEVE + A.RADIO * 0.85) { b.fin = true; return { tipo: 'golpe', dx: b.vx, dz: b.vz, fuerza: 1.6, sube: 2, bola: true }; }   // (solo desequilibra: no tira de un borde)
    }
    for (const o of this.ondas) {
      const g = this.mundo.altura(pos.x, pos.z), dh = Math.hypot(pos.x - o.x, pos.z - o.z);
      if (Math.abs(dh - o.r) < 0.5 && pos.y < g + 0.4 && Math.abs(g - o.y) < 1.5) return { tipo: 'golpe', dx: pos.x - o.x, dz: pos.z - o.z, fuerza: 6, sube: 7, onda: true };
    }
    return null;
  }
  // Pisado: fuera
  quitar(e) { e.vivo = false; e.tMuerto = 0; }
  // Los que están cerca (para no predecir con todos)
  cerca(x, z, r) { return this.bichos.some(e => e.vivo && Math.hypot(e.x - x, e.z - z) < r + e.L) || this.bolas.length > 0 || this.ondas.length > 0; }
}

// Patrullas que pone el juego, además de las de Mundos- (que en las fases fáciles no pone ninguna): en tramos llanos o
// en rampa del recorrido, de 4–6 m (también en la cumbre, guardando la meta), lejos de los saltos (3 m), de la salida, los puntos de control y la meta (8 m),
// de los peligros y unas de otras (12 m). Cuántas: de 3 (dificultad 0) a 10 (dificultad 1), contando las de Mundos-.
export function patrullasExtra(esc) {
  const j = esc.juego; if (!j || !j.ruta || !j.ruta.length) return [];
  const R = j.ruta, d = j.dificultad == null ? 0.5 : j.dificultad;
  const deMundos = esc.elementos.filter(e => e.tipo === 'peligro' && e.props.clase === 'patrulla');
  const quiere = Math.round(3 + d * 7) - deMundos.length;
  if (quiere <= 0) return [];
  const lejosDe = [];
  for (const sl of j.saltos || []) lejosDe.push([sl.desde, 3], [sl.hasta, 3]);
  for (const g of j.gemas || []) { lejosDe.push([g.desde, 4]); for (const sl of g.saltos || []) lejosDe.push([sl.desde, 5], [sl.hasta, 5]); }
  for (const e of esc.elementos) {
    if (['inicio', 'checkpoint', 'meta', 'potenciador', 'trampolin', 'apilado', 'escalera_mano'].includes(e.tipo)) lejosDe.push([e, 8]);
    if (e.tipo === 'peligro') lejosDe.push([e.props.clase === 'patrulla' ? e.props.a : e, 12], [e.props.clase === 'patrulla' ? e.props.b : e, 12]);
  }
  const libre = q => lejosDe.every(([p, r]) => Math.hypot(p.x - q.x, p.z - q.z) >= r);
  const tramoDe = s => (j.tramos || []).find(t => s >= t.s0 && s <= t.s1);
  // huecos: tramos de ruta con suelo, en llano o rampa (no tejados ni pasos), con todos sus puntos libres; también el
  // patio del castillo (de guardia)
  const cast = esc.juego && esc.juego.tramos && esc.juego.tramos.find(t => t.tipo === 'castillo' && t.patio);
  const vale = (t, s) => t && (t.tipo === 'llano' || t.tipo === 'rampa' || (t === cast && s >= cast.patio[0] + 1 && s <= cast.patio[1] - 1));
  const cand = [];
  for (let i = 15; i + 10 < R.length; i++) {
    const t = tramoDe(R[i].s); if (!vale(t, R[i].s)) continue;
    const largo = 4 + (hash(semillaDe(esc) + ':' + i) % 3);
    let ok = true;
    for (let k = i; k <= i + largo && ok; k++) { const q = R[k], tk = tramoDe(q.s); ok = q.y != null && vale(tk, q.s) && libre(q); }
    if (ok) cand.push([i, i + largo]);
  }
  const elegidos = [];
  // repartidas por el recorrido: se van cogiendo huecos en orden, separados
  const paso = Math.max(1, Math.floor(cand.length / quiere));
  const orden = [];
  for (let k = hash(semillaDe(esc)) % paso; k < cand.length; k += paso) orden.push(k);
  for (let k = 0; k < cand.length; k++) orden.push(k);   // (y si faltan, cualquier otro hueco libre)
  for (const k of orden) {
    if (elegidos.length >= quiere) break;
    const [i0, i1] = cand[k], a = R[i0], b = R[i1];
    if (elegidos.some(e => Math.hypot(e.x - (a.x + b.x) / 2, e.z - (a.z + b.z) / 2) < 12)) continue;
    elegidos.push({ id: 'bicho_' + elegidos.length, tipo: 'peligro', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2,
      props: { clase: 'patrulla', a: { x: a.x, y: a.y, z: a.z }, b: { x: b.x, y: b.y, z: b.z } } });
  }
  return elegidos;
}
