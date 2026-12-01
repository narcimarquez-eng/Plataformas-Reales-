// Una fase: el escenario de Mundos- convertido en mundo de colisión, y el estado de la partida (monedas, gemas,
// potenciadores, puntos de control, meta, cronómetro). Sin three.js ni DOM: lo usan el juego y las pruebas de Node.
//
// Lee los elementos de la plantilla de plataformas de Mundos- (docs/FORMATO-ESCENARIO.md de Mundos-):
//   plataforma (estilo islote/piedra/madera; props.movimiento y props.cae), agua (props.nadable, lava, corriente),
//   trampolin, geiser, zona_deslizar, viento, tirolina, potenciador, gema, rampa, escalera_mano, y esc.juego.solidos
//   (casas, escaleras de piedra, tablones de andamio).
// Si una versión de Mundos- no trae alguno, simplemente no aparece.
import { crearMundo, crearCuerpo, situar, pasoFisica, sueloBajo, empujar, rebotar, tiene } from './fisica.js';
import { crearPeligros, contacto, cercanos } from './peligros.js';
import { Enemigos, patrullasExtra } from './enemigos.js';
import { montarPruebas, laboratorio, tocarPuertas } from './pruebas.js';

const RAD = Math.PI / 180;
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

// Parte de arriba y de abajo de cada estilo de plataforma, como las dibuja js/escena-3d.js (plataformaNatural)
function solidoPlataforma(E, esc, el) {
  const p = el.props, base = E.alturaEn(esc, el.x, el.z) + (el.y || 0), arriba = base + (p.grosor || 0);
  let abajo, forma = 'caja';
  if (p.estilo === 'madera') abajo = arriba - 0.35;
  else if (p.estilo === 'islote') { forma = 'elipse'; abajo = arriba - Math.max(2.2, Math.min(p.ancho, p.fondo) * 0.75); }
  else if (p.estilo === 'piedra') { forma = 'elipse'; abajo = arriba - Math.max(1.2, p.grosor * 1.6); }
  else abajo = base;
  // las repisas de madera (tablones de 35 cm) se atraviesan desde abajo
  const atravesable = p.estilo === 'madera';
  const s = { id: el.id, x: el.x, z: el.z, rot: (el.rotY || 0) * RAD, ancho: p.ancho * (el.escala || 1), fondo: p.fondo * (el.escala || 1), arriba, abajo, forma, atravesable, estilo: p.estilo || 'color', y0: base };
  const m = p.movimiento;
  if (m && m.periodo) s.mov = { tipo: m.tipo || 'vaiven', eje: m.eje || [1, 0, 0], amplitud: num(m.amplitud, 2), periodo: m.periodo, fase: num(m.fase, 0) };
  if (p.cae) s.cae = num(p.cae, 0.8);
  return s;
}

// Mundo de colisión de un escenario (E = Escenario de Mundos-)
// extra: { plataformas, aguas } que se añaden (las pruebas del circuito)
export function mundoDeEscenario(E, esc, extra = {}) {
  const els = esc.elementos, base = el => E.alturaEn(esc, el.x, el.z) + (el.y || 0);
  const de = t => els.filter(e => e.tipo === t);
  const plataformas = de('plataforma').map(e => solidoPlataforma(E, esc, e)).concat(extra.plataformas || []);
  // trampolines: un disco que rebota
  for (const e of de('trampolin')) {
    const p = e.props, r = num(p.radio, num(p.ancho, 2) / 2), alto = num(p.alto, 0.6);
    plataformas.push({ id: e.id, x: e.x, z: e.z, rot: 0, ancho: r * 2, fondo: r * 2, arriba: base(e) + alto, abajo: base(e), forma: 'elipse', impulso: num(p.impulso, 6), estilo: 'trampolin', y0: base(e) });
  }
  // sólidos sueltos: casas del pueblo (azotea o dos aguas), escaleras de piedra y rampas (forma 'rampa': sube a lo
  // largo del fondo), tablones de andamio (atravesable)
  for (const s of (esc.juego && esc.juego.solidos) || []) {
    plataformas.push({ id: s.id, x: s.x, z: s.z, rot: (s.rotY || 0) * RAD, ancho: s.ancho, fondo: s.fondo, arriba: s.arriba, abajo: s.abajo,
      forma: 'caja', alero: s.forma === 'dos_aguas' ? num(s.alero, s.arriba) : undefined, rampa: s.forma === 'rampa',
      atravesable: !!s.atravesable, estilo: s.atravesable ? 'madera' : 'tejado' });
  }
  // mecanismos del castillo (esc.juego.mecanismos, con Escenario.estadoMecanismo):
  //   rastrillo: una reja de lado a lado del paso, de la punta (estado.abajo) hasta arriba del arco
  //   puente levadizo: el tablero (de la bisagra, en el borde de allá, hacia −Z local) solo está tendido (casi)
  for (const m of (esc.juego && esc.juego.mecanismos) || []) {
    const r = (m.rotY || 0) * RAD;
    if (m.clase === 'rastrillo') {
      plataformas.push({ id: m.id, x: m.x, z: m.z, rot: r, ancho: m.ancho, fondo: m.grosor || 0.3, arriba: m.suelo + (m.alto || 4) + 0.6, abajo: m.suelo, forma: 'caja', estilo: 'rastrillo', noEmpuja: true,
        anim: (p, t) => { p.abajo = E.estadoMecanismo(m, t).abajo; } });
    } else if (m.clase === 'puente' && m.bisagra) {
      const L = m.largo || 5, cx = m.bisagra.x - Math.sin(r) * L / 2, cz = m.bisagra.z - Math.cos(r) * L / 2;
      plataformas.push({ id: m.id, x: cx, z: cz, rot: r, ancho: m.ancho, fondo: L, arriba: m.bisagra.y, abajo: m.bisagra.y - 0.4, forma: 'caja', estilo: 'puente', noEmpuja: true,
        anim: (p, t) => { p.oculta = E.estadoMecanismo(m, t).angulo > 12; } });
    }
  }
  // rampas sueltas (elemento «rampa» de Mundos-: ancho × largo, sube hacia +z local hasta «alto»)
  const yaSolidos = new Set(((esc.juego && esc.juego.solidos) || []).map(s => s.id));
  for (const e of de('rampa').filter(e => !yaSolidos.has(e.id))) {
    const p = e.props;
    plataformas.push({ id: e.id, x: e.x, z: e.z, rot: (e.rotY || 0) * RAD, ancho: num(p.ancho, 2), fondo: num(p.largo, 4), abajo: base(e), arriba: base(e) + num(p.alto, 1), forma: 'caja', rampa: true, estilo: 'rampa' });
  }
  const rect = e => ({ x: e.x, z: e.z, rot: (e.rotY || 0) * RAD, ancho: num(e.props.ancho, 4), largo: num(e.props.largo, num(e.props.fondo, 4)), radio: e.props.radio });
  return crearMundo({
    altura: (x, z) => E.alturaEn(esc, x, z),
    limite: esc.terreno.tam / 2,
    plataformas,
    aguas: (extra.aguas || []).concat(de('agua').map(e => {
      const p = e.props, rot = (e.rotY || 0) * RAD, v = num(p.corriente, 0) * 1.2;
      return {
        id: e.id, x: e.x, z: e.z, rot, ancho: p.ancho, largo: p.largo, nivel: base(e),
        lava: !!p.lava, nadable: !p.lava && p.nadable !== false,
        // la corriente va hacia −z local del rectángulo (como se mueve la textura del agua)
        corriente: v ? [-Math.sin(rot) * v, -Math.cos(rot) * v] : null
      };
    })),
    zonas: de('zona_deslizar').map(e => Object.assign(rect(e), { superficie: e.props.superficie || 'hielo' })),
    vientos: de('viento').map(e => {
      const d = e.props.direccion || [0, 1, 0], l = Math.hypot(d[0], d[1], d[2]) || 1;
      return Object.assign(rect(e), { base: base(e), alto: num(e.props.alto, 20), dir: [d[0] / l, d[1] / l, d[2] / l], fuerza: num(e.props.fuerza, 20) });
    }),
    geiseres: de('geiser').map(e => ({ id: e.id, x: e.x, z: e.z, radio: num(e.props.radio, 1.2), base: base(e), alto: num(e.props.impulso, 8), periodo: num(e.props.periodo, 0), activo: e.props.activo, fase: num(e.props.fase, 0) })),
    tirolinas: de('tirolina').filter(e => e.props.hasta).map(e => ({ id: e.id, a: { x: e.x, y: base(e) + num(e.props.alto, 4), z: e.z }, b: e.props.hasta })),
    // escaleras de mano: apoyadas en una pared, se suben desde el lado al que miran (rotY)
    escaleras: de('escalera_mano').map(e => ({ id: e.id, x: e.x, z: e.z, rot: (e.rotY || 0) * RAD, ancho: num(e.props.ancho, 0.8), base: base(e), alto: num(e.props.alto, 4) }))
  });
}

// Sin la feria que Mundos- pone alrededor de cada plató (gradas con público, banderines, focos y arco): las pruebas
// van con el aspecto del resto del mundo
const FERIA = ['grada', 'banderines', 'foco', 'arco'];
export function quitarFeria(esc) {
  esc.elementos = esc.elementos.filter(e => !(e.tipo === 'adorno' && FERIA.includes(e.props && e.props.tipo)));
  return esc;
}

// Partida en una fase. Avisa de lo que pasa con alEvento(tipo, datos).
// opts: { alEvento, habilidades: [...], ayuda: al caer, vuelve al último suelo firme en vez de al punto de control }
export class Partida {
  constructor(E, esc, opts) {
    opts = opts || {};
    this.E = E; this.esc = esc; this.alEvento = opts.alEvento || (() => {});
    // las del mundo (el juego las pasa); si no, las que dice el nivel (Mundos- las guarda en esc.juego.habilidades)
    this.habilidades = opts.habilidades || (esc.juego && esc.juego.habilidades) || ['salto_largo'];
    // circuito de pruebas: los platós de Mundos- (esc.juego.pruebas) o, para probar, los del laboratorio
    //   opts.laboratorio = { n, nombres: [...], dificultad }
    let extra = {}, lab = null;
    // (el estanque de verdad es algo más grande que largo × ancho, con las esquinas redondeadas: se mide en el
    // terreno dónde vuelve a estar a la altura de la orilla, por los dos ejes, y la prueba se monta en ese)
    const platos = esc.juego && esc.juego.pruebas ? esc.juego.pruebas.map(pl => {
      const h = (u, v) => E.alturaEn(esc, pl.x + pl.tx * u - pl.tz * v, pl.z + pl.tz * u + pl.tx * v);
      const borde = (fu, fv, ini) => { let s = ini * 0.6; while (s < ini + 8 && h(fu * s, fv * s) < pl.y - 0.05) s += 0.1; return Math.max(ini, s); };
      const uMas = borde(1, 0, pl.largo / 2), uMenos = borde(-1, 0, pl.largo / 2), du = (uMas - uMenos) / 2;
      const ancho = 2 * Math.max(borde(0, 1, pl.ancho / 2), borde(0, -1, pl.ancho / 2));
      return Object.assign({}, pl, { x: pl.x + pl.tx * du, z: pl.z + pl.tz * du, largo: uMas + uMenos, ancho });
    }) : null;
    if (opts.laboratorio) {
      const ini = esc.elementos.find(e => e.tipo === 'inicio') || { x: 0, z: 0, rotY: 0 };
      // (por encima del terreno y de todo lo que haya: casas, plataformas…)
      const solidos = ((esc.juego && esc.juego.solidos) || []).concat(esc.elementos.filter(e => e.tipo === 'plataforma').map(e => ({ x: e.x, z: e.z, ancho: e.props.ancho || 3, fondo: e.props.fondo || 3, arriba: E.alturaEn(esc, e.x, e.z) + (e.y || 0) + (e.props.grosor || 1) })));
      const alto = (x, z) => solidos.reduce((h, q) => Math.hypot(q.x - x, q.z - z) < Math.hypot(q.ancho || 3, q.fondo || 3) / 2 + 1 ? Math.max(h, q.arriba || h) : h, E.alturaEn(esc, x, z));
      lab = laboratorio(alto, ini, (ini.rotY || 0) * RAD, opts.laboratorio.n || (opts.laboratorio.nombres || [1]).length, opts.laboratorio);
    }
    const d = opts.laboratorio && opts.laboratorio.dificultad != null ? opts.laboratorio.dificultad : (esc.juego && esc.juego.dificultad) || 0.5;
    this.pruebas = lab || platos ? montarPruebas(lab ? lab.platos : platos, d, (esc.terreno.gen && esc.terreno.gen.semilla) || 1, opts.laboratorio && opts.laboratorio.nombres) : [];
    if (this.pruebas.length) extra = { plataformas: this.pruebas.flatMap(p => p.plataformas).concat(lab ? lab.plataformas : []), aguas: lab ? lab.aguas : [] };
    // platós de Mundos-: vallas a los dos lados del estanque, en su parte central (en las esquinas entra y sale el
    // camino, cada vez por un sitio), y nunca donde pase el camino; si aun así se rodea, al llegar al final sin haber
    // cruzado se vuelve al principio (_pruebas)
    if (this.pruebas.length && !lab) {
      const camino = esc.juego.ruta.filter(r => r.y != null);
      for (const pr of this.pruebas) {
        const pl = pr.plato, rot = Math.atan2(pl.tx, pl.tz), U = pl.largo / 2 - 3, V = pl.ancho / 2 + 0.4;
        const en = (u, v) => ({ x: pl.x + pl.tx * u - pl.tz * v, z: pl.z + pl.tz * u + pl.tx * v });
        pr.muros = [];
        const n = Math.max(1, Math.round(2 * U)), largo = 2 * U / n;
        for (const lado of [-1, 1]) for (let k = 0; k < n; k++) {
          const q = en(-U + largo * (k + 0.5), lado * V);
          if (camino.some(r => Math.hypot(r.x - q.x, r.z - q.z) < 1.6)) continue;
          pr.muros.push({ id: `${pl.id}:valla${lado > 0 ? 'i' : 'd'}${k}`, ...q, rot, ancho: 0.4, fondo: largo + 0.02, arriba: pl.y + 2.4, abajo: pl.nivel - 2, forma: 'caja', estilo: 'valla' });
        }
        extra.plataformas.push(...pr.muros);
      }
    }
    this.lab = lab;
    this.mundo = mundoDeEscenario(E, esc, extra);
    // en los estanques de las pruebas no se nada: se cae (y se vuelve al principio de la prueba)
    for (const a of this.mundo.aguas) if (this.pruebas.some(pr => Math.abs((a.x - pr.plato.x) * pr.plato.tx + (a.z - pr.plato.z) * pr.plato.tz) < pr.plato.largo / 2 + 3 && Math.abs(-(a.x - pr.plato.x) * pr.plato.tz + (a.z - pr.plato.z) * pr.plato.tx) < pr.plato.ancho / 2 + 3)) a.nadable = false;
    const els = esc.elementos, alto = e => E.alturaEn(esc, e.x, e.z) + (e.y || 0);
    const inicio = els.find(e => e.tipo === 'inicio') || { x: 0, z: 0, rotY: 0 };
    this.inicio = { x: inicio.x, z: inicio.z, rumbo: (inicio.rotY || 0) * RAD, orden: 0 };
    this.controles = els.filter(e => e.tipo === 'checkpoint').sort((a, b) => a.props.orden - b.props.orden)
      .map(e => ({ id: e.id, x: e.x, z: e.z, y: E.alturaEn(esc, e.x, e.z), rumbo: (e.rotY || 0) * RAD, orden: e.props.orden, radio: Math.max(3, (e.props.ancho || 10) / 2), tocado: false }));
    const meta = els.find(e => e.tipo === 'meta');
    // la meta cuenta al pasar bajo el arco (no en todo su ancho: con el mundo pequeño, los desvíos pasan cerca)
    this.meta = meta && { id: meta.id, x: meta.x, z: meta.z, y: E.alturaEn(esc, meta.x, meta.z), radio: Math.min(4, Math.max(3, (meta.props.ancho || 12) / 2)) };
    // (con castillo, la meta está arriba de la torre del homenaje)
    const mc = esc.juego && esc.juego.castillo && esc.juego.castillo.meta;
    if (this.meta && mc) Object.assign(this.meta, { x: mc.x, z: mc.z, y: mc.y, radio: 2.5 });
    this.monedas = els.filter(e => e.tipo === 'moneda').map(e => ({ id: e.id, x: e.x, z: e.z, y: alto(e) + (e.props.tam || 1), cogida: false }));
    this.gemas = els.filter(e => e.tipo === 'gema').map(e => ({ id: e.id, x: e.x, z: e.z, y: alto(e) + (e.props.tam || 1), cogida: false }));
    this.potenciadores = els.filter(e => e.tipo === 'potenciador').map(e => ({ id: e.id, x: e.x, z: e.z, y: alto(e) + 1, tipo: e.props.tipo || 'velocidad', duracion: num(e.props.duracion, 12), tVuelve: 0 }));
    this.cuerpo = crearCuerpo(0, 0, 0, this.inicio.rumbo, this.habilidades);
    situar(this.cuerpo, this.mundo, this.inicio.x, this.inicio.z, this.inicio.rumbo);
    if (lab) {   // laboratorio: se empieza en el primer andén y la meta está en el último
      this.inicio = { x: lab.inicio.x, z: lab.inicio.z, rumbo: lab.inicio.rumbo, orden: 0, y: lab.y };
      this.meta = { id: 'lab:meta', x: lab.meta.x, z: lab.meta.z, y: lab.y, radio: 3 };
      this.controles = [];
      situar(this.cuerpo, this.mundo, this.inicio.x, this.inicio.z, this.inicio.rumbo, lab.y);
    }
    this.reaparicion = this.inicio;
    this.prueba = null;
    // el recorrido para el bot: el de Mundos-, o en el laboratorio una recta por andenes y platós con los caminos de
    // cada prueba como saltos
    this.juego = esc.juego;
    // mecanismos del castillo (rastrillos y puentes levadizos): para el bot, un «paso» que espera a que esté abierto
    // (o tendido) el rato que se tarda en cruzar, y luego se anda
    const mecs = (esc.juego && esc.juego.mecanismos) || [];
    const abiertoDurante = (m, t0, dur) => { for (let t = t0; t <= t0 + dur; t += 0.1) if (!E.estadoMecanismo(m, t).paso) return false; return true; };
    for (const sl of (esc.juego && esc.juego.saltos) || []) if (sl.tipo === 'puente_levadizo') {
      const m = mecs.find(q => q.id === sl.mecanismo);
      if (m) sl.listo = t => abiertoDurante(m, t, sl.distancia / 4 + 1.2);
    }
    const pasosRastrillo = [];
    if (!lab && esc.juego && esc.juego.ruta) for (const m of mecs.filter(q => q.clase === 'rastrillo')) {
      const R = esc.juego.ruta, a = R[Math.max(0, Math.floor(m.s) - 2)], b = R[Math.min(R.length - 1, Math.ceil(m.s) + 2)];
      if (!a || !b || a.y == null || b.y == null) continue;
      const sl = { tipo: 'rastrillo', mecanismo: m.id, desde: { x: a.x, y: a.y, z: a.z }, hasta: { x: b.x, y: b.y, z: b.z }, distancia: Math.hypot(b.x - a.x, b.z - a.z), subida: b.y - a.y };
      sl.listo = t => abiertoDurante(m, t, sl.distancia / 4 + 1.2);
      pasosRastrillo.push([m.s - 2, sl]);
    }
    // con platós de Mundos-: los caminos de las pruebas, como saltos en su sitio del recorrido (y los rastrillos)
    if ((this.pruebas.length || pasosRastrillo.length) && !lab) {
      const R = esc.juego.ruta, sDe = q => { let m = 0, md = Infinity; for (const r of R) { const dd = Math.hypot(r.x - q.x, r.z - q.z); if (dd < md) { md = dd; m = r.s; } } return m; };
      // (los de Mundos- en su orden: la clave no baja nunca, p. ej. en las cajas apiladas de una entrada)
      let sMax = -Infinity;
      const todos = esc.juego.saltos.map((sl, k) => [(sMax = Math.max(sMax, sDe(sl.desde))) + k * 1e-6, sl]);
      for (const pr of this.pruebas) pr.camino.forEach((sl, k) => todos.push([pr.plato.s0 + 1 + k * 0.01 + sDe(sl.desde) * 0, sl]));
      todos.push(...pasosRastrillo);
      todos.sort((a, b) => a[0] - b[0]);
      this.juego = Object.assign({}, esc.juego, { saltos: todos.map(t => t[1]) });
    }
    if (lab) {
      const ruta = [];
      for (let k = 0; k <= Math.floor(lab.total); k++) {
        const x = lab.inicio.x - lab.tx * 2 + lab.tx * k, z = lab.inicio.z - lab.tz * 2 + lab.tz * k;
        const enEstanque = lab.platos.some(pl => Math.abs((x - pl.x) * pl.tx + (z - pl.z) * pl.tz) < pl.largo / 2 - 0.2);
        ruta.push({ s: k, x, z, y: enEstanque ? null : lab.y, tx: lab.tx, tz: lab.tz });
      }
      this.juego = { ruta, saltos: this.pruebas.flatMap(p => p.camino), tramos: [], gemas: [], dificultad: d };
    }
    this.tiempo = 0; this.caidas = 0; this.terminada = false; this.cogidas = 0; this.gemasCogidas = 0;
    this.empezada = false;
    this.hoyos = crearDetectorHoyos(esc.juego && esc.juego.ruta);
    this.ayuda = !!opts.ayuda; this.seguros = []; this.tSeguro = 0;
    this.peligros = crearPeligros(E, esc).concat(this.pruebas.flatMap(p => p.riesgos || [])); this.golpes = 0; this.pisotones = 0;
    // las patrullas de Mundos- y las que añade el juego (para que haya bichos en todas las fases)
    this.enemigos = new Enemigos(esc.elementos.filter(e => e.tipo === 'peligro' && e.props.clase === 'patrulla').concat(patrullasExtra(esc)), this.mundo, esc.terreno.bioma);
  }
  get totalMonedas() { return this.monedas.length; }

  // Un paso fijo de simulación. entrada: la de pasoFisica.
  paso(entrada, dt) {
    if (this.terminada) return [];
    if (!this.empezada && (Math.hypot(entrada.x || 0, entrada.z || 0) > 0.05 || entrada.saltoPulsado)) this.empezada = true;
    if (this.empezada) this.tiempo += dt;
    this.mundo.jugador = this.cuerpo.pos;
    this.mundo.actualizar(dt);
    const c = this.cuerpo, ev = pasoFisica(c, entrada, this.mundo, dt);
    // una caída larga que va a acabar en el suelo de la ruta (el fondo de una chimenea, el pie de un muro) no es caer
    // al vacío: se deja caer y sigue (a la física se le dice que ese suelo es su nueva referencia)
    const iv = ev.indexOf('vacio');
    if (iv >= 0 && this.hoyos) {
      const g = sueloBajo(this.mundo, c.pos.x, c.pos.z, c.pos.y).h, m = this.hoyos.ejeMin(c.pos.x, c.pos.z);
      if (m != null && g >= m - HOYO) { ev.splice(iv, 1); c.ySuelo = g + A_CAIDA; }
    }
    for (const e of ev) this.alEvento(e, c);
    if (ev.includes('agua') || ev.includes('vacio')) { this.caida(ev.includes('agua') ? 'agua' : 'vacio'); return ev; }
    const p = c.pos;
    // en un hoyo junto a la ruta del que no se puede salir (una grieta poco honda, el pie de un cortado, el río del
    // fondo de un cañón)
    if ((c.enSuelo || c.modo === 'nado') && this.hoyos && this.hoyos(p.x, p.z, p.y)) { this.alEvento('hoyo', c); this.caida('hoyo'); return ev; }
    // monedas (con el imán, desde lejos) y gemas
    const radio = c.poten.iman > 0 ? 7 : 1.3;
    for (const m of this.monedas) {
      if (m.cogida) continue;
      const dx = m.x - p.x, dz = m.z - p.z, dy = m.y - (p.y + 0.9);
      if (dx * dx + dz * dz < radio * radio && Math.abs(dy) < Math.max(1.6, radio * 0.6)) { m.cogida = true; this.cogidas++; this.alEvento('moneda', m); }
    }
    for (const g of this.gemas) {
      if (g.cogida) continue;
      if (Math.hypot(g.x - p.x, g.z - p.z) < 1.5 && Math.abs(g.y - (p.y + 0.9)) < 1.8) { g.cogida = true; this.gemasCogidas++; this.alEvento('gema', g); }
    }
    // potenciadores: vuelven a salir a los 20 s
    for (const q of this.potenciadores) {
      if (q.tVuelve > 0) { q.tVuelve -= dt; if (q.tVuelve <= 0) this.alEvento('potenciador_vuelve', q); continue; }
      if (Math.hypot(q.x - p.x, q.z - p.z) < 1.4 && Math.abs(q.y - (p.y + 0.9)) < 1.8) {
        c.poten[q.tipo] = q.duracion; q.tVuelve = 20; this.alEvento('potenciador', q);
      }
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
    if (c.tGolpe > 0) c.tGolpe -= dt;
    if (this.pruebas.length) this._pruebas(c);
    if (this.enemigos.bichos.length) this._enemigos(c, dt);
    if (this.peligros.length && this._peligros(c, dt)) return ev;
    if (this.ayuda) this._apuntarSeguro(c, dt);
    if (this.meta && Math.hypot(this.meta.x - p.x, this.meta.z - p.z) < this.meta.radio && Math.abs(p.y - this.meta.y) < 4) {
      this.terminada = true;
      this.alEvento('meta', { tiempo: this.tiempo, monedas: this.cogidas, total: this.totalMonedas, caidas: this.caidas,
        gemas: this.gemas.filter(g => g.cogida).map(g => g.id), totalGemas: this.gemas.length });
    }
    return ev;
  }

  // Peligros: empujón, rebote (y el enemigo se va) o vuelta al último punto de control. true si ha habido caída.
  // Pruebas: cuál se está haciendo (al pisar su salida: allí se reaparece si se cae), cuándo se termina y las
  // puertas de pega (echan hacia atrás)
  _pruebas(c) {
    for (const pr of this.pruebas) {
      const s = pr.plato.salida, l = pr.plato.llegada;
      // empieza en su salida, o al entrar en la franja de antes del estanque
      const du = (c.pos.x - pr.plato.x) * pr.plato.tx + (c.pos.z - pr.plato.z) * pr.plato.tz, dv = -(c.pos.x - pr.plato.x) * pr.plato.tz + (c.pos.z - pr.plato.z) * pr.plato.tx;
      // (o ya encima del estanque, por la primera mitad, si ha entrado saltando)
      const enFranja = du < 0 && du > -pr.plato.largo / 2 - 4 && Math.abs(dv) < pr.plato.ancho / 2 && c.pos.y > pr.plato.nivel;
      if (this.prueba !== pr && !pr.hecha && ((c.enSuelo && Math.hypot(c.pos.x - s.x, c.pos.z - s.z) < 2.5 && Math.abs(c.pos.y - s.y) < 1.5) || (enFranja && Math.abs(c.pos.y - s.y) < 4))) {
        this.prueba = pr; pr.t0 = this.tiempo;
        // (vuelta al principio de su camino: la salida de Mundos- puede quedar en la cuesta del estanque medido)
        const ini = pr.camino[0].desde;
        this.reaparicion = { x: ini.x, z: ini.z, y: ini.y, rumbo: Math.atan2(pr.plato.tx, pr.plato.tz), orden: this.reaparicion.orden || 0 };
        // (modo ayuda: dentro de la prueba, el suelo firme que valga empieza en su salida)
        this.seguros = [{ x: ini.x, z: ini.z, rumbo: this.reaparicion.rumbo, t: this.mundo.t - 1 }];
        this.alEvento('prueba', pr);
      }
      // superada: de pie más allá del final del estanque (a lo largo) y cerca de su eje, habiéndolo cruzado (lo más
      // lejos que ha llegado por encima del estanque, «avance»); sin cruzarlo, por la orilla, es un atajo: al principio
      const u = (c.pos.x - pr.plato.x) * pr.plato.tx + (c.pos.z - pr.plato.z) * pr.plato.tz, v = -(c.pos.x - pr.plato.x) * pr.plato.tz + (c.pos.z - pr.plato.z) * pr.plato.tx;
      if (this.prueba !== pr || pr.hecha) continue;
      const L2 = pr.plato.largo / 2, W2 = pr.plato.ancho / 2;
      if (Math.abs(u) < L2 && Math.abs(v) < W2 - 0.3 && c.pos.y > pr.plato.nivel) pr.avance = Math.max(pr.avance == null ? -Infinity : pr.avance, u);
      if (c.enSuelo && u > L2 - 0.3 && u < L2 + 8 && Math.abs(c.pos.y - l.y) < 4.5) {
        if (Math.abs(v) < W2 + 2 && pr.avance > L2 - 4) { pr.hecha = true; pr.tiempo = this.tiempo - pr.t0; const fin = pr.camino[pr.camino.length - 1].hasta; this.reaparicion = { x: fin.x, z: fin.z, y: fin.y, rumbo: this.reaparicion.rumbo, orden: this.reaparicion.orden || 0 }; this.alEvento('prueba_hecha', pr); }
        else if (Math.abs(v) < W2 + 8 && !(pr.avance > L2 - 4)) this.caida('atajo');
      }
    }
    const t = tocarPuertas(this.pruebas, c);
    if (t && !(c.tGolpe > 0)) { empujar(c, t.dx, t.dz, 6, 5); this.alEvento('puerta', t.puerta); }
  }
  // Enemigos: se mueven y atacan; caerles encima los quita (y rebota), si no empujan
  _enemigos(c, dt) {
    const en = this.enemigos;
    en.paso(dt, { x: c.pos.x, y: c.pos.y, z: c.pos.z, vx: c.vel.x, vz: c.vel.z, enSuelo: c.enSuelo });
    for (const e of en.eventos) this.alEvento('enemigo', e);
    en.eventos.length = 0;
    const r = en.contacto(c.pos, c.vel.y);
    if (!r) return;
    // (rodando hecho bola, el armadillo los tumba sin rebotar)
    const bola = c.modo === 'desliza' && tiene(c, 'rodar') && !(r.e && r.e.tipo === 'erizo' && r.e.estado === 'erizado');   // (contra un erizo hecho bola de púas, no)
    if (r.tipo === 'pisoton' || (bola && r.e)) {
      en.quitar(r.e); this.pisotones++; if (!bola) rebotar(c);
      this.alEvento('pisoton', { id: r.e.id, clase: 'patrulla', bicho: r.e.tipo, x: c.pos.x, y: c.pos.y, z: c.pos.z });
    } else if (!(c.tGolpe > 0)) {
      this.golpes++; empujar(c, r.dx, r.dz, r.fuerza, r.sube);
      this.alEvento('golpe', { id: r.e && r.e.id, clase: 'patrulla', bicho: r.e ? r.e.tipo : r.bola ? 'nieve' : 'onda', x: c.pos.x, y: c.pos.y, z: c.pos.z });
    }
  }
  _peligros(c, dt) {
    for (const pz of cercanos(this.peligros, c.pos.x, c.pos.z, 1)) {
      const r = contacto(pz, pz.estado(this.mundo.t), c.pos, c.vel.y);
      if (!r) continue;
      if (r.tipo === 'pisoton') { pz.vivo = false; this.pisotones++; rebotar(c); this.alEvento('pisoton', { id: pz.id, clase: pz.clase, x: c.pos.x, y: c.pos.y, z: c.pos.z }); continue; }
      if (r.tipo === 'golpe') {
        if (c.tGolpe > 0) continue;
        this.golpes++; empujar(c, r.dx, r.dz);
        this.alEvento('golpe', { id: pz.id, clase: pz.clase, x: c.pos.x, y: c.pos.y, z: c.pos.z });
        continue;
      }
      // pinchos o fuego
      this.golpes++; this.alEvento('quema', { id: pz.id, clase: pz.clase });
      this.caida(pz.clase === 'llamarada' ? 'fuego' : 'pinchos');
      return true;
    }
    return false;
  }
  // Modo ayuda: cada 0,25 s, dónde se pisa suelo firme (no plataformas que se mueven o caen, ni más de 1 m por
  // debajo del camino, que puede ser la cuesta de un hoyo). Se guardan los últimos 5 s.
  _apuntarSeguro(c, dt) {
    if ((this.tSeguro -= dt) > 0) return;
    if (!c.enSuelo || c.modo !== 'suelo' || (c.plataforma && (this.mundo.moviles.includes(c.plataforma) || c.plataforma.anim))) return;
    // (en un plató, el camino no tiene altura sobre el estanque: ahí no se mira)
    const enPlato = this.pruebas.some(pr => { const pl = pr.plato, dx = c.pos.x - pl.x, dz = c.pos.z - pl.z; return Math.abs(dx * pl.tx + dz * pl.tz) < pl.largo / 2 + 6 && Math.abs(-dx * pl.tz + dz * pl.tx) < pl.ancho / 2 + 6; });
    const m = !enPlato && this.hoyos && this.hoyos.ejeMin(c.pos.x, c.pos.z);
    if (m != null && m !== false && c.pos.y < m - 1) return;
    this.tSeguro = 0.25;
    this.seguros.push({ x: c.pos.x, z: c.pos.z, rumbo: c.rumbo, t: this.mundo.t });
    if (this.seguros.length > 20) this.seguros.shift();
  }
  // Caer al agua o al vacío: vuelve al último punto de control (los potenciadores se pierden); en el modo ayuda, al
  // suelo firme que se pisaba un segundo antes de caer
  caida(tipo) {
    this.caidas++;
    let r = this.reaparicion;
    if (this.prueba && !this.prueba.hecha) this.prueba.avance = null;   // (la prueba, otra vez desde el principio)
    if (this.ayuda && tipo !== 'menu' && tipo !== 'atajo' && this.seguros.length) {
      const antes = this.seguros.filter(q => this.mundo.t - q.t >= 1);
      const q = antes.length ? antes[antes.length - 1] : this.seguros[0];
      r = { x: q.x, z: q.z, rumbo: q.rumbo, orden: this.reaparicion.orden };
      this.seguros = [q];
    }
    situar(this.cuerpo, this.mundo, r.x, r.z, r.rumbo, r.y);
    this.cuerpo.poten = {}; this.cuerpo.tGolpe = 1;
    this.alEvento('reaparece', { tipo, punto: r });
  }
}

// Detector de hoyos: con la ruta de Mundos- (esc.juego.ruta, el eje cada metro con la altura del suelo transitable),
// estar de pie (o nadando) más de HOYO m por debajo de todo el eje que pasa a menos de 4 m es haberse caído a un sitio
// del que no se sale saltando. Al pie de la pared o de un escalón no salta, porque el eje de antes está a esa altura.
const HOYO = 2.8;
const A_CAIDA = 6;   // = AJUSTES.CAIDA_MAX: con la referencia en el suelo + 6 m, el aviso de vacío no se repite
function crearDetectorHoyos(ruta) {
  if (!ruta || !ruta.length) return null;
  const CEL = 4, celdas = new Map(), k = (i, j) => i * 100003 + j;
  for (const q of ruta) {
    if (q.y == null) continue;
    const c = k(Math.floor(q.x / CEL), Math.floor(q.z / CEL));
    if (!celdas.has(c)) celdas.set(c, []);
    celdas.get(c).push(q);
  }
  // altura más baja del eje a menos de 4 m (o null si no pasa cerca)
  const ejeMin = (x, z) => {
    const ci = Math.floor(x / CEL), cj = Math.floor(z / CEL);
    let min = Infinity;
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      for (const q of celdas.get(k(i, j)) || []) if (Math.hypot(q.x - x, q.z - z) < 4 && q.y < min) min = q.y;
    }
    return min === Infinity ? null : min;
  };
  const hoyo = (x, z, y) => { const m = ejeMin(x, z); return m != null && y < m - HOYO; };
  hoyo.ejeMin = ejeMin;
  return hoyo;
}

// Estrellas de una fase (0–3): una por llegar, otra por el tiempo y otra por las monedas
export function estrellas(res, fase) {
  let n = 1;
  if (res.tiempo <= fase.tiempoOro) n++;
  if (res.monedas >= Math.ceil(res.total * 0.8)) n++;
  return n;
}
