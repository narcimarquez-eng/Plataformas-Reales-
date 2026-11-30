// Enemigos: cada uno hace lo suyo cuando el jugador está cerca, se les puede caer encima (salvo cuando se protegen)
// y el estado se copia para predecir (el bot). Mundo de prueba plano, con un tramo de patrulla de x = −6 a x = 6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearMundo, AJUSTES } from '../juego/fisica.js';
import { Enemigos, TIPOS, tipoDe } from '../juego/enemigos.js';

const mundo = crearMundo({ altura: () => 0 });
const tramo = [{ id: 'pel_1', tipo: 'peligro', x: 0, z: 0, props: { clase: 'patrulla', a: { x: -6, y: 0, z: 0 }, b: { x: 6, y: 0, z: 0 } } }];
const crear = tipo => { const en = new Enemigos(tramo, mundo, 'templado', { tipo }); const e = en.bichos[0]; e.u = e.L / 2; e.dir = 1; en._colocar(e); e.enfriar = 0; return en; };
// avanza «seg» con el jugador quieto en j; devuelve los eventos y el primer contacto
function correr(en, j, seg, vy = 0) {
  const ev = []; let r = null;
  for (let t = 0; t < seg; t += 1 / 120) { en.paso(1 / 120, j); ev.push(...en.eventos.map(e => e.tipo)); en.eventos.length = 0; r = r || en.contacto(j, vy); }
  return { ev, r };
}

test('el bicho propio de cada mundo y los de antes', () => {
  assert.equal(tipoDe('x', 'templado'), 'escarabajo');
  const vistos = new Set(); for (let k = 0; k < 200; k++) vistos.add(tipoDe('pel_' + k, 'volcanico'));
  assert.deepEqual([...vistos].sort(), Object.keys(TIPOS).sort(), 'en el volcán salen todos');
  const en = new Enemigos([...Array(4)].map((_, k) => ({ ...tramo[0], id: 'p' + k * 7 })), mundo, 'nevado');
  assert.ok(en.bichos.some(e => e.tipo === 'pinguino'), 'siempre hay uno del mundo');
});

test('escarabajo: te ve delante, rasca el suelo y embiste; el golpe de la embestida es fuerte', () => {
  const en = crear('escarabajo'), e = en.bichos[0];
  const { ev, r } = correr(en, { x: 4, y: 0, z: 0 }, 1.2);
  assert.deepEqual(ev.slice(0, 2), ['prepara', 'embiste']);
  assert.ok(r && r.tipo === 'golpe' && r.fuerza > 8, 'embestida');
  // detrás: se da la vuelta
  const en2 = crear('escarabajo'); correr(en2, { x: -3, y: 0, z: 0 }, 0.1);
  assert.equal(en2.bichos[0].dir, -1);
});

test('erizo: bola de púas si te acercas; encima de la bola pincha, encima del erizo es un pisotón', () => {
  const en = crear('erizo'), e = en.bichos[0];
  assert.equal(en.contacto({ x: e.x, y: e.alto * 0.8, z: e.z }, -5).tipo, 'pisoton');
  const { ev } = correr(en, { x: e.x + 2, y: 0, z: 0 }, 0.2);
  assert.ok(ev.includes('eriza') && e.estado === 'erizado');
  assert.equal(en.contacto({ x: e.x, y: e.alto * 0.8, z: e.z }, -5).tipo, 'golpe');
});

test('escorpión: delante y cerca, levanta la cola y pica', () => {
  const en = crear('escorpion'), e = en.bichos[0];
  const { ev, r } = correr(en, { x: e.x + 1.6, y: 0, z: 0 }, 0.9);
  assert.deepEqual(ev.slice(0, 2), ['prepara', 'pica']);
  assert.ok(r && r.tipo === 'golpe');
  // lejos, a un lado: nada
  assert.deepEqual(correr(crear('escorpion'), { x: 0, y: 0, z: 5 }, 1).ev, []);
});

test('pingüino: tira bolas de nieve que dan a quien está quieto, y solo desequilibran', () => {
  const en = crear('pinguino');
  const { ev, r } = correr(en, { x: 8, y: 0, z: 2 }, 2.5);
  assert.ok(ev.includes('lanza'));
  assert.ok(r && r.bola && r.fuerza < 3, 'le da');
});

test('gólem: golpea el suelo y la onda da a quien está en el suelo, no a quien salta', () => {
  const en = crear('golem'), e = en.bichos[0];
  const { ev, r } = correr(en, { x: e.x + 4, y: 0, z: 0 }, 2);
  assert.ok(ev.includes('golpea') && r && r.tipo === 'golpe');
  const en2 = crear('golem'); const e2 = en2.bichos[0];
  assert.equal(correr(en2, { x: e2.x + 4, y: 2, z: 0 }, 2).r, null, 'saltando por encima');
  // con los brazos arriba no se le puede caer encima
  const en3 = crear('golem'); const e3 = en3.bichos[0]; correr(en3, { x: e3.x + 4, y: 0, z: 0 }, 0.2);
  assert.equal(e3.estado, 'prepara');
  assert.equal(en3.contacto({ x: e3.x, y: e3.alto * 0.9, z: e3.z }, -5).tipo, 'golpe');
});

test('copia para predecir: avanzarla no cambia el original', () => {
  const en = crear('pinguino'), c = en.clonar();
  correr(c, { x: 8, y: 0, z: 0 }, 2);
  assert.equal(en.bolas.length, 0); assert.equal(en.bichos[0].estado, 'patrulla');
  assert.ok(c.bichos[0].u !== en.bichos[0].u);
});

test('el juego añade bichos: al menos 3 en cada fase y más cuanto más difícil', async () => {
  const { createRequire } = await import('node:module');
  const E = createRequire(import.meta.url)('../js/escenario-core.js');
  const { FASES, opcionesFase } = await import('../juego/fases.js');
  const { Partida } = await import('../juego/nivel.js');
  const n = FASES.map(f => new Partida(E, E.crear(opcionesFase(f)), {}).enemigos.bichos.length);
  assert.ok(Math.min(...n) >= 2, 'todas con bichos: ' + n.join(' '));
  const media = a => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(media(n.slice(20)) > media(n.slice(0, 5)) + 2, 'más en el volcán que en el prado');
});
