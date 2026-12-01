// Fases aleatorias: id estable (mundo, dificultad, semilla) y nivel jugable con el bioma del mundo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { MUNDOS, FASES, faseAleatoria, opcionesFase, nombreDificultad } from '../juego/fases.js';

const require = createRequire(import.meta.url);
const E = require('../js/escenario-core.js');

test('fase aleatoria: id, dificultad acotada y nivel generado con el bioma y las habilidades del mundo', () => {
  const f = faseAleatoria(MUNDOS[2], 1.7, 4242);
  assert.equal(f.dificultad, 1); assert.equal(f.id, 'azar-desierto-100-4242'); assert.ok(f.aleatoria);
  assert.equal(nombreDificultad(0.05), 'Paseo'); assert.equal(nombreDificultad(0.5), 'Normal');
  const esc = E.crear(opcionesFase(faseAleatoria(MUNDOS[2], 0.6, 4242)));
  assert.equal(esc.terreno.bioma, 'desierto');
  assert.ok(esc.juego.jugable, 'el generador lo da por jugable');
  assert.deepEqual(esc.juego.habilidades, MUNDOS[2].nivel);
});

test('las fases no se parecen entre sí: comienzos y finales variados; todas acaban en un castillo', () => {
  const ini = new Set(), fin = new Set();
  for (const f of FASES) {
    const T = E.crear(opcionesFase(f)).juego.tramos;
    const duros = T.filter(t => t.tipo !== 'llano' && t.tipo !== 'tejados').map(t => t.tipo);
    ini.add(duros.slice(0, 2).join('>')); fin.add(duros.slice(-4, -1).join('>'));
  }
  assert.ok(fin.size >= 10, `solo ${fin.size} finales distintos en ${FASES.length} fases`);
  assert.ok(ini.size >= 5, `solo ${ini.size} comienzos distintos`);
  // (con castillos, la cumbre de cada fase es un castillo con la meta arriba de la torre del homenaje)
  for (const f of FASES) assert.equal(E.crear(opcionesFase(f)).juego.tramos.at(-1).tipo, 'castillo', f.id);
});

test('personajes: 5 abiertos al empezar (4 aldeanos y el armadillo); los demás se ganan con estrellas o gemas', async () => {
  const { personajeAbierto, totales, DESBLOQUEOS } = await import('../juego/fases.js');
  const indice = JSON.parse((await import('node:fs')).readFileSync(new URL('../personajes/indice.json', import.meta.url)));
  const nuevo = { fases: {} };
  assert.equal(indice.filter(p => personajeAbierto(nuevo, p.id)).length, 5);
  assert.ok(personajeAbierto(nuevo, 'armadillo'), 'el armadillo, desde el principio');
  for (const id of Object.keys(DESBLOQUEOS)) assert.ok(indice.some(p => p.id === id), `no existe ${id}`);
  // todo conseguido: todos abiertos; las fases aleatorias no cuentan
  const todo = { fases: Object.fromEntries(FASES.map(f => [f.id, { estrellas: 3, gemas: ['a', 'b', 'c'] }])) };
  todo.fases['azar-prado-50-7'] = { estrellas: 3, gemas: ['x'] };
  assert.deepEqual([totales(todo).estrellas, totales(todo).gemas], [75, 75]);
  assert.ok(indice.every(p => personajeAbierto(todo, p.id)));
});
