// Pruebas de las mecánicas nuevas con mundos hechos a mano: salto largo, voltereta, doble salto, salto de pared,
// agarre a bordes, planeador, nadar, deslizar, trampolines, géiseres, plataformas que se mueven y que caen, viento
// y tirolina. Cada habilidad, con y sin ella.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AJUSTES, crearMundo, crearCuerpo, pasoFisica, situar } from '../juego/fisica.js';

const DT = 1 / 120;
function simular(mundo, c, piloto, tMax = 6) {
  const eventos = [];
  let antes = false;
  for (let t = 0; t < tMax; t += DT) {
    const e = piloto(c, t, eventos);
    const ent = { x: e.x || 0, z: e.z || 0, salto: !!e.salto, saltoPulsado: !!e.salto && !antes, agachar: !!e.agachar };
    antes = !!e.salto;
    mundo.actualizar(DT);
    for (const ev of pasoFisica(c, ent, mundo, DT)) eventos.push({ ev, t, x: c.pos.x, y: c.pos.y, z: c.pos.z });
    if (e.fin && e.fin(c)) break;
  }
  return eventos;
}
const cuerpo = (mundo, x, z, hab) => { const c = crearCuerpo(x, 0, z, Math.PI / 2, hab); situar(c, mundo, x, z, Math.PI / 2); return c; };
const hueco = (largo, sube = 0) => crearMundo({ altura: x => x < 0 ? 0 : x < largo ? -40 : sube });

test('salto largo (correr, agacharse y saltar): pasa 9,5 m; el salto normal no', () => {
  const mundo = hueco(9.5);
  for (const [hab, agachar, pasa] of [[['salto_largo'], true, true], [[], true, false], [['salto_largo'], false, false]]) {
    const c = cuerpo(mundo, -14, 0, hab);
    const ev = simular(mundo, c, (c) => ({ x: 1, salto: c.pos.x > -0.4, agachar: agachar && c.pos.x > -0.6, fin: c => c.pos.y < -10 || c.pos.x > 12 }), 4);
    assert.equal(c.pos.x > 9.5 && c.pos.y === 0, pasa, `habilidades ${hab}, agachado ${agachar}: x=${c.pos.x.toFixed(2)} y=${c.pos.y.toFixed(2)}`);
    if (pasa) assert.ok(ev.some(e => e.ev === 'salto_largo'));
  }
});

test('voltereta (quieto, agacharse y saltar): sube más que el salto normal', () => {
  const mundo = crearMundo({ altura: () => 0 });
  const alto = (hab) => { const c = cuerpo(mundo, 0, 0, hab); let m = 0; simular(mundo, c, (c, t) => { m = Math.max(m, c.pos.y); return { salto: t > 0.05 && t < 0.8, agachar: t < 0.8 }; }, 2); return m; };
  assert.ok(alto(['salto_largo']) >= AJUSTES.VOLTERETA_ALTO - 0.15, 'voltereta');
  assert.ok(alto([]) <= AJUSTES.ALTURA_SALTO + 0.05, 'sin la habilidad, salto normal');
});

test('doble salto: la segunda pulsación en el aire sube más; sin la habilidad no hace nada', () => {
  const mundo = crearMundo({ altura: () => 0 });
  const alto = (hab) => {
    const c = cuerpo(mundo, 0, 0, hab); let m = 0;
    simular(mundo, c, (c, t) => { m = Math.max(m, c.pos.y); return { salto: t < 0.4 || (t > 0.5 && t < 1.0) }; }, 3);
    return m;
  };
  const con = alto(['doble_salto']), sin = alto([]);
  assert.ok(con > 5, `con doble salto llega a ${con.toFixed(2)} m`);
  assert.ok(sin < AJUSTES.ALTURA_SALTO + 0.05, `sin él, ${sin.toFixed(2)} m`);
});

test('salto de pared: sube por una chimenea de 3,2 m de ancho y 14 m de alto; sin la habilidad no', () => {
  // dos paredes de 14 m en x = ±1.6 y suelo a 0 entre ellas; arriba, a 14 m, una repisa a los lados para salir
  const mundo = crearMundo({ altura: (x) => Math.abs(x) > 1.6 ? 14 : 0 });
  for (const [hab, sube] of [[['salto_pared'], true], [[], false]]) {
    const c = cuerpo(mundo, 0, 0, hab);
    let lado = 1, maxY = 0;
    simular(mundo, c, (c, t, ev) => {
      maxY = Math.max(maxY, c.pos.y);
      // empuja hacia una pared; al pegarse, salta y empuja hacia la otra
      const ultimo = ev[ev.length - 1];
      let salto = t < 0.3;
      if (c.modo === 'pared') { salto = true; }
      if (ultimo && ultimo.ev === 'salto_pared' && t - ultimo.t < DT * 1.5) lado = -lado;
      return { x: lado, salto, fin: c => c.pos.y >= 13.9 && c.modo === 'suelo' };
    }, 12);
    assert.equal(maxY > 10, sube, `habilidades ${hab}: llega a ${maxY.toFixed(1)} m`);
  }
});

test('planeador: desde 10 m de alto llega a más de 30 m; sin él, cae enseguida', () => {
  const mundo = crearMundo({ altura: x => x < 0 ? 10 : 0 });
  for (const [hab, lejos] of [[['planeador'], true], [[], false]]) {
    const c = cuerpo(mundo, -3, 0, hab);
    simular(mundo, c, (c, t) => ({ x: 1, salto: (c.pos.x > -0.5 && c.pos.x < 0.5) || (c.modo === 'aire' && c.vel.y < 0 && t > 0) ? (c.pos.x < 0.6 || c.pos.y > 0.2) : false, fin: c => c.modo === 'suelo' && c.pos.x > 0.5 }), 12);
    assert.equal(c.pos.x > 30, lejos, `habilidades ${hab}: aterriza en x=${c.pos.x.toFixed(1)}`);
  }
});

test('nadar: el agua nadable se cruza nadando y se sale por una orilla baja; la no nadable y la lava son caída', () => {
  // poza de 20 m: el fondo a −5, el agua a 0, la orilla de salida a +0,5
  const agua = { id: 'a', x: 10, z: 0, rot: 0, ancho: 20, largo: 20, nivel: 0, nadable: true };
  const altura = x => x < 0 ? 0.5 : x < 20 ? -5 : 0.5;
  const mundo = crearMundo({ altura, aguas: [agua] });
  const c = cuerpo(mundo, -3, 0, []);
  const ev = simular(mundo, c, () => ({ x: 1, fin: c => c.pos.x > 22 && c.modo === 'suelo' }), 15);
  assert.ok(ev.some(e => e.ev === 'chapuzon'), 'se mete en el agua');
  assert.ok(!ev.some(e => e.ev === 'agua' || e.ev === 'vacio'), 'no cuenta como caída');
  assert.ok(c.pos.x > 20 && Math.abs(c.pos.y - 0.5) < 0.01, `sale por la otra orilla (x=${c.pos.x.toFixed(1)} y=${c.pos.y.toFixed(2)})`);
  for (const a of [{ ...agua, nadable: false }, { ...agua, lava: true }]) {
    const m2 = crearMundo({ altura, aguas: [a] });
    const d = cuerpo(m2, -3, 0, []);
    const ev2 = simular(m2, d, () => ({ x: 1, fin: c => c.pos.y < -1 }), 5);
    assert.ok(ev2.some(e => e.ev === 'agua'), a.lava ? 'lava' : 'no nadable');
  }
});

test('nadar: la brazada saca del agua a una piedra que asoma, y la corriente arrastra', () => {
  const piedra = { id: 'p', x: 4, z: 0, rot: 0, ancho: 2.5, fondo: 2.5, arriba: 0.4, abajo: -3, forma: 'elipse' };
  const agua = { id: 'a', x: 0, z: 0, rot: 0, ancho: 40, largo: 40, nivel: 0, nadable: true, corriente: [0, 1.5] };
  const mundo = crearMundo({ altura: () => -6, aguas: [agua], plataformas: [piedra] });
  const c = crearCuerpo(0, -1.25, 0, Math.PI / 2, []); c.modo = 'nado'; c.pos.y = -1.25;
  simular(mundo, c, (c) => ({ x: c.pos.x < 3.2 ? 1 : 0.4, salto: c.pos.x > 2.6 && c.modo === 'nado', fin: c => c.modo === 'suelo' }), 6);
  assert.ok(c.modo === 'suelo' && c.plataforma === piedra, `de pie en la piedra (modo ${c.modo}, y=${c.pos.y.toFixed(2)})`);
  const d = crearCuerpo(-10, -1.25, -10, 0, []); d.modo = 'nado'; d.pos.y = -1.25;
  simular(mundo, d, () => ({}), 2);
  assert.ok(d.pos.z > -8, `la corriente lo lleva (z=${d.pos.z.toFixed(2)})`);
});

test('deslizar: el hielo en cuesta empuja cuesta abajo; agachado corriendo se desliza', () => {
  // cuesta de 30° hacia −x con hielo
  const zona = { x: 0, z: 0, rot: 0, ancho: 100, largo: 100, superficie: 'hielo' };
  const mundo = crearMundo({ altura: x => x * 0.577, zonas: [zona] });
  const c = cuerpo(mundo, 20, 0, ['deslizar']);
  const ev = simular(mundo, c, () => ({}), 2);
  assert.ok(ev.some(e => e.ev === 'desliza') && c.pos.x < 10, `baja solo por el hielo (x=${c.pos.x.toFixed(1)})`);
  const llano = crearMundo({ altura: () => 0 });
  const d = cuerpo(llano, 0, 0, []);
  const ev2 = simular(llano, d, (c, t) => ({ x: t < 1 ? 1 : 0, agachar: t > 1 }), 2);
  assert.ok(ev2.some(e => e.ev === 'desliza'), 'agachado corriendo se desliza');
  const e = cuerpo(llano, 0, 0, []);
  simular(llano, e, (c, t) => ({ x: t < 1 ? 1 : 0 }), 2);
  assert.ok(d.pos.x > e.pos.x + 1, 'deslizándose llega más lejos que frenando de pie');
});

test('trampolín y géiser: lanzan a su altura; el géiser apagado no', () => {
  const tramp = { id: 't', x: 0, z: 0, rot: 0, ancho: 2, fondo: 2, arriba: 0.5, abajo: 0, forma: 'elipse', impulso: 7 };
  const mundo = crearMundo({ altura: () => 0, plataformas: [tramp] });
  const c = crearCuerpo(0, 3, 0, 0, []); c.modo = 'aire'; c.pos.y = 3;
  let maxY = 0;
  const ev = simular(mundo, c, (c) => { maxY = Math.max(maxY, c.pos.y); return {}; }, 2.5);
  assert.ok(ev.some(e => e.ev === 'rebote') && maxY > 0.5 + 6.5, `rebota a ${maxY.toFixed(1)} m`);
  for (const [fase, lanza] of [[0, true], [0.5, false]]) {
    const g = { x: 0, z: 0, radio: 1.2, base: 0, alto: 8, periodo: 4, activo: 2, fase };
    const m2 = crearMundo({ altura: () => 0, geiseres: [g] });
    const d = cuerpo(m2, 0, 0, []);
    let my = 0; simular(m2, d, (c) => { my = Math.max(my, c.pos.y); return {}; }, 1.5);
    assert.equal(my > 6, lanza, `géiser ${lanza ? 'encendido' : 'apagado'}: ${my.toFixed(1)} m`);
  }
});

test('plataformas que se mueven llevan al personaje; las que caen se hunden al rato de pisarlas', () => {
  const movil = { id: 'm', x: 0, z: 0, rot: 0, ancho: 3, fondo: 3, arriba: 1, abajo: 0.6, forma: 'caja', mov: { tipo: 'vaiven', eje: [1, 0, 0], amplitud: 4, periodo: 4, fase: 0 } };
  const mundo = crearMundo({ altura: () => -30, plataformas: [movil] });
  const c = crearCuerpo(0, 1, 0, 0, []); situar(c, mundo, 0, 0); c.pos.y = 1; c.modo = 'suelo'; c.plataforma = movil;
  let maxX = 0;
  const ev = simular(mundo, c, (c) => { maxX = Math.max(maxX, c.pos.x); return {}; }, 1.2);
  assert.ok(maxX > 3 && !ev.some(e => e.ev === 'vacio'), `va con la plataforma (x hasta ${maxX.toFixed(1)})`);
  const cae = { id: 'c', x: 0, z: 0, rot: 0, ancho: 3, fondo: 3, arriba: 1, abajo: 0.6, forma: 'caja', cae: 0.6 };
  const m2 = crearMundo({ altura: () => -30, plataformas: [cae] });
  const d = crearCuerpo(0, 1, 0, 0, []); d.pos.y = 1; d.modo = 'suelo'; d.plataforma = cae;
  const ev2 = simular(m2, d, () => ({ fin: c => c.pos.y < -8 }), 4);
  assert.ok(ev2.some(e => e.ev === 'vacio'), 'cae con ella');
  assert.ok(ev2[0].t > 0.5, 'aguanta un momento antes de caer');
});

test('viento: la corriente ascendente sube al que planea; la lateral empuja', () => {
  const sube = { x: 0, z: 0, rot: 0, ancho: 10, largo: 10, base: 0, alto: 20, dir: [0, 1, 0], fuerza: 45 };
  const mundo = crearMundo({ altura: () => 0, vientos: [sube] });
  const c = crearCuerpo(0, 5, 0, 0, ['planeador']); c.modo = 'aire'; c.pos.y = 5; c.puedePlanear = true;
  let maxY = 0;
  simular(mundo, c, (c) => { maxY = Math.max(maxY, c.pos.y); return { salto: true }; }, 2);
  assert.ok(maxY > 8, `sube con el viento (${maxY.toFixed(1)} m)`);
  const lado = { x: 0, z: 0, rot: 0, ancho: 40, largo: 40, dir: [0, 0, 1], fuerza: 10 };
  const m2 = crearMundo({ altura: () => 0, vientos: [lado] });
  const d = cuerpo(m2, 0, 0, []);
  simular(m2, d, (c, t) => ({ salto: t < 0.4 }), 1);
  assert.ok(d.pos.z > 0.5, `lo empuja (z=${d.pos.z.toFixed(2)})`);
});

test('tirolina: se agarra saltando al cable, baja acelerando y suelta al final', () => {
  const t = { a: { x: 0, y: 6, z: 0 }, b: { x: 40, y: 0.5 + 2, z: 0 } };
  const mundo = crearMundo({ altura: x => x < 1 ? 4 : x > 41 ? 0.5 : -20, tirolinas: [t] });
  const c = cuerpo(mundo, -3, 0, []);
  const ev = simular(mundo, c, (c) => ({ x: c.modo === 'tirolina' ? 0 : 1, salto: c.pos.x > -1.5 && c.pos.x < 0.5, fin: c => c.modo === 'suelo' && c.pos.x > 41 }), 10);
  assert.ok(ev.some(e => e.ev === 'tirolina'), 'se agarra');
  assert.ok(ev.some(e => e.ev === 'suelta'), 'suelta');
  assert.ok(!ev.some(e => e.ev === 'vacio'), 'no cuenta como caída');
  assert.ok(c.pos.x > 41 && c.modo === 'suelo', `llega al otro lado (x=${c.pos.x.toFixed(1)}, ${c.modo})`);
});

test('potenciadores: velocidad corre más y el doble salto sirve aunque no se tenga la habilidad', () => {
  const mundo = crearMundo({ altura: () => 0 });
  const c = cuerpo(mundo, 0, 0, []); c.poten.velocidad = 5;
  simular(mundo, c, () => ({ x: 1 }), 1.5);
  assert.ok(Math.hypot(c.vel.x, c.vel.z) > AJUSTES.VEL_MAX * 1.3, 'corre más');
  const d = cuerpo(mundo, 0, 0, []); d.poten.doble_salto = 5;
  let m = 0; simular(mundo, d, (c, t) => { m = Math.max(m, c.pos.y); return { salto: t < 0.4 || (t > 0.5 && t < 1) }; }, 3);
  assert.ok(m > 5, `doble salto con el potenciador (${m.toFixed(1)} m)`);
});

test('tejado a dos aguas: se pisa a la altura del faldón y la cumbrera es lo más alto', async () => {
  const { arribaEn } = await import('../juego/fisica.js');
  const casa = { id: 'c', x: 0, z: 0, rot: 0, ancho: 8, fondo: 6, abajo: 0, alero: 3, arriba: 5, forma: 'caja' };
  const mundo = crearMundo({ altura: () => 0, plataformas: [casa] });
  assert.equal(arribaEn(casa, 0, 0), 5); assert.equal(arribaEn(casa, 0, 3), 3); assert.equal(arribaEn(casa, 2, 1.5), 4);
  // cae encima a 1,5 m de la cumbrera: queda de pie a 4 m
  const c = crearCuerpo(1, 7, 1.5, 0, []); c.modo = 'aire'; c.pos.y = 7;
  simular(mundo, c, () => ({ fin: c => c.modo === 'suelo' }), 2);
  assert.ok(Math.abs(c.pos.y - 4) < 0.05, `de pie en el faldón (y=${c.pos.y.toFixed(2)})`);
});

test('subir a una casa: rampa, escalera de peldaños, escalera de mano y andamio', () => {
  // casa de 5 m de alto (azotea plana) entre x = 4 y x = 10
  const casa = { id: 'casa', x: 7, z: 0, rot: 0, ancho: 6, fondo: 6, abajo: 0, arriba: 5, forma: 'caja' };
  const enLaAzotea = c => c.modo === 'suelo' && c.plataforma === casa && Math.abs(c.pos.y - 5) < 0.05;
  // 1. rampa pegada a la casa: sube a lo largo de su z local (girada para subir hacia +x)
  const rampa = { id: 'r', x: 0, z: 0, rot: Math.PI / 2, ancho: 2, fondo: 8, abajo: 0, arriba: 5, forma: 'caja', rampa: true };
  let m = crearMundo({ altura: () => 0, plataformas: [casa, rampa] });
  let c = cuerpo(m, -8, 0, []);
  simular(m, c, () => ({ x: 1, fin: enLaAzotea }), 6);
  assert.ok(enLaAzotea(c), `por la rampa (y=${c.pos.y.toFixed(2)}, ${c.modo})`);
  // 2. escalera de piedra: peldaños de 0,3 m de alto y 0,35 de huella
  const peldanos = [];
  for (let k = 0; k < 16; k++) peldanos.push({ id: 'p' + k, x: 4 - 0.35 * 16 + 0.35 * (k + 0.5), z: 0, rot: 0, ancho: 0.35, fondo: 1.2, abajo: 0, arriba: 0.3125 * (k + 1), forma: 'caja' });
  m = crearMundo({ altura: () => 0, plataformas: [casa, ...peldanos] });
  c = cuerpo(m, -6, 0, []);
  simular(m, c, () => ({ x: 1, fin: enLaAzotea }), 6);
  assert.ok(enLaAzotea(c), `por los peldaños (y=${c.pos.y.toFixed(2)}, ${c.modo})`);
  // 3. escalera de mano apoyada en la fachada (mira hacia −x)
  const escalera = { x: 4, z: 0, rot: -Math.PI / 2, ancho: 0.8, base: 0, alto: 5 };
  m = crearMundo({ altura: () => 0, plataformas: [casa], escaleras: [escalera] });
  c = cuerpo(m, 1, 0, []);
  const ev = simular(m, c, () => ({ x: 1, fin: enLaAzotea }), 6);
  assert.ok(ev.some(e => e.ev === 'escalera'), 'se agarra a la escalera');
  assert.ok(enLaAzotea(c), `por la escalera de mano (y=${c.pos.y.toFixed(2)}, ${c.modo})`);
  // 4. andamio: tablones atravesables a 1,7 m, 3,4 m y en lo alto, delante de la fachada
  const tablon = (y, i) => ({ id: 't' + i, x: 2.8, z: 0, rot: 0, ancho: 2.2, fondo: 1.5, abajo: y - 0.2, arriba: y, forma: 'caja', atravesable: true });
  m = crearMundo({ altura: () => 0, plataformas: [casa, tablon(1.7, 1), tablon(3.4, 2), tablon(5, 3)] });
  c = cuerpo(m, 2.8, 0, []);
  let saltos = 0;
  simular(m, c, (c, t) => { const s = (c.modo === 'suelo' && (t % 0.8) < 0.3) || c.vel.y > 0; if (s) saltos++; return { salto: s, x: c.pos.y > 4.9 ? 1 : 0, fin: enLaAzotea }; }, 8);
  assert.ok(enLaAzotea(c), `por el andamio (y=${c.pos.y.toFixed(2)}, ${c.modo})`);
});

test('plataformas móviles precisas: al saltar se conserva su velocidad y, si se mueven contra el personaje, lo empujan', () => {
  // plataforma de 4 m que va y viene en x (amplitud 6 m, periodo 4 s: hasta ~9,4 m/s)
  const mov = () => ({ id: 'm', x: 0, z: 0, rot: 0, ancho: 4, fondo: 4, arriba: 1, abajo: 0.5, forma: 'caja', mov: { tipo: 'vaiven', eje: [1, 0, 0], amplitud: 6, periodo: 4, fase: 0 } });
  // salta quieto encima justo cuando va más deprisa (t = 0): aterriza lejos de donde saltó, en el sentido del movimiento
  const m1 = crearMundo({ altura: () => -40, plataformas: [mov()] });
  const c = crearCuerpo(0, 1, 0, 0, []); c.pos.y = 1; c.modo = 'suelo'; c.plataforma = m1.plataformas[0];
  let xSalto = null, maxX = 0;
  simular(m1, c, (c, t) => { if (t > 0.02 && xSalto == null) xSalto = c.pos.x; if (c.modo !== 'suelo') maxX = Math.max(maxX, c.pos.x); return { salto: t > 0.01 && t < 0.4 }; }, 0.9);
  assert.ok(maxX - xSalto > 5, `en el aire avanza con la plataforma (${(maxX - xSalto).toFixed(1)} m)`);
  // de pie en el suelo, la plataforma (baja, a la altura del pecho) le viene encima: lo empuja
  const baja = Object.assign(mov(), { arriba: 1.4, abajo: 0.2, x: -3 });
  const m2 = crearMundo({ altura: () => 0, plataformas: [baja] });
  const d = cuerpo(m2, 1.2, 0, []);
  simular(m2, d, () => ({}), 0.6);
  assert.ok(d.pos.x > 1.8, `lo empuja (x=${d.pos.x.toFixed(2)})`);
});

test('impulso en el aire: agacharse en el aire da un empujón horizontal, una vez por salto', () => {
  const mundo = hueco(10);
  for (const [hab, pasa] of [[['impulso'], true], [[], false]]) {
    const c = cuerpo(mundo, -14, 0, hab);
    simular(mundo, c, (c, t) => ({ x: 1, salto: c.pos.x > -0.4 && c.vel.y >= 0, agachar: c.modo === 'aire' && c.vel.y < 2, fin: c => c.pos.y < -10 || (c.modo === 'suelo' && c.pos.x > 10) }), 4);
    assert.equal(c.pos.x > 10 && c.pos.y === 0, pasa, `habilidades ${hab}: x=${c.pos.x.toFixed(1)} y=${c.pos.y.toFixed(1)}`);
  }
});

test('modo ayuda: al caer vuelve al último suelo firme, no al punto de control', async () => {
  const { Partida } = await import('../juego/nivel.js');
  const { jugarConBot } = await import('../juego/bot.js');
  const { FASES, opcionesFase } = await import('../juego/fases.js');
  const { createRequire } = await import('node:module');
  const E = createRequire(import.meta.url)('../js/escenario-core.js');
  const esc = E.crear({ ...opcionesFase(FASES[2]), pruebas: false });   // (sin el circuito: en una prueba, a su salida)
  for (const ayuda of [false, true]) {
    const p = new Partida(E, esc, { ayuda });
    jugarConBot(p, p.juego, { tMax: 25 });   // un trozo de la fase
    const antes = { ...p.cuerpo.pos };
    p.caida('vacio');
    const d = Math.hypot(p.cuerpo.pos.x - antes.x, p.cuerpo.pos.z - antes.z);
    const r = p.reaparicion, enControl = Math.hypot(p.cuerpo.pos.x - r.x, p.cuerpo.pos.z - r.z) < 0.5;
    if (ayuda) assert.ok(d < 14 && !enControl, `ayuda: reaparece a ${d.toFixed(1)} m (en el control: ${enControl})`);
    else assert.ok(enControl, 'sin ayuda: en el punto de control');
  }
});

test('«ver cómo se pasa»: el bot pasa el tramo desde un punto de la fase sin caerse', async () => {
  const { Partida } = await import('../juego/nivel.js');
  const { jugarConBot } = await import('../juego/bot.js');
  const { demostracion } = await import('../juego/ayuda.js');
  const { estadoFantasma } = await import('../juego/fantasma.js');
  const { FASES, opcionesFase } = await import('../juego/fases.js');
  const { createRequire } = await import('node:module');
  const E = createRequire(import.meta.url)('../js/escenario-core.js');
  let hechas = 0;
  for (const f of [FASES[4], FASES[12], FASES[20]]) {
    const esc = E.crear(opcionesFase(f));
    const p = new Partida(E, esc, { habilidades: f.mundo.habilidades });
    jugarConBot(p, p.juego, { tMax: 30 });
    const c = p.cuerpo;
    const d = demostracion(E, esc, f.mundo.habilidades, { x: c.pos.x, y: c.pos.y, z: c.pos.z, rumbo: c.rumbo, t: p.mundo.t, orden: p.reaparicion.orden, enSuelo: c.enSuelo, prueba: p.prueba && !p.prueba.hecha ? p.prueba.plato.id : null }, p.reaparicion);
    assert.ok(d, `${f.id}: sin demostración`);
    const o = d.desdeControl ? p.reaparicion : c.pos, e0 = estadoFantasma(d, 0), e1 = estadoFantasma(d, d.tiempo);
    assert.ok(Math.hypot(e0.pos.x - o.x, e0.pos.z - o.z) < 1, 'empieza donde está el jugador (o en su punto de control)');
    assert.ok(Math.hypot(e1.pos.x - o.x, e1.pos.z - o.z) > 15, 'y avanza');
    hechas++;
  }
  assert.equal(hechas, 3);
});

test('rodar (el armadillo): agachado andando se hace bola y rueda más deprisa que corriendo; sin la habilidad, no', () => {
  const mundo = crearMundo({ altura: () => 0 });
  const prueba = (hab) => {
    const c = cuerpo(mundo, 0, 0, hab); let vMax = 0, bola = false;
    simular(mundo, c, (c, t) => { vMax = Math.max(vMax, Math.hypot(c.vel.x, c.vel.z)); bola = bola || c.modo === 'desliza'; return { x: 0, z: 1, agachar: t > 0.3 }; }, 4);
    return { vMax, bola };
  };
  const con = prueba(['rodar']), sin = prueba([]);
  assert.ok(con.bola && con.vMax > AJUSTES.VEL_MAX * 1.5, `rodando: ${con.vMax.toFixed(1)} m/s`);
  assert.ok(sin.vMax <= AJUSTES.VEL_MAX + 0.1, `sin la habilidad: ${sin.vMax.toFixed(1)} m/s`);
});

test('rodando hecho bola, el armadillo tumba a los bichos que se encuentra (sin rebotar)', async () => {
  const { Partida } = await import('../juego/nivel.js');
  const { FASES, opcionesFase } = await import('../juego/fases.js');
  const { createRequire } = await import('node:module');
  const E = createRequire(import.meta.url)('../js/escenario-core.js');
  const f = FASES[0], esc = E.crear(opcionesFase(f)), ev = [];
  const p = new Partida(E, esc, { habilidades: ['rodar'], alEvento: (t, d) => ev.push([t, d]) });
  const b = p.enemigos.bichos.find(e => e.vivo && e.tipo !== 'erizo'), c = p.cuerpo;
  // rodando, justo delante del bicho y yendo hacia él
  situar(c, p.mundo, b.x - 1.2, b.z, Math.PI / 2, b.y); c.modo = 'desliza'; c.vel.x = 10; c.vel.z = 0;
  for (let k = 0; k < 40 && b.vivo; k++) p.paso({ x: 1, z: 0, agachar: true, salto: false, saltoPulsado: false }, 1 / 120);
  assert.ok(!b.vivo, 'el bicho, tumbado');
  assert.ok(ev.some(([t]) => t === 'pisoton') && !ev.some(([t]) => t === 'golpe'), 'sin golpe');
});
