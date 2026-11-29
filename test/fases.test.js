// Fases aleatorias: id estable (mundo, dificultad, semilla) y nivel jugable con el bioma del mundo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { MUNDOS, faseAleatoria, opcionesFase, nombreDificultad } from '../juego/fases.js';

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
