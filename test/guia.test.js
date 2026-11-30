// Flecha del camino: sigue el avance por la ruta, no retrocede por un tropiezo y señala de vuelta tras un desvío.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Guia } from '../juego/guia.js';
import { FASES, opcionesFase } from '../juego/fases.js';
const require = createRequire(import.meta.url);
const E = require('../js/escenario-core.js');

test('guía: avanza con el jugador por la ruta y cuenta lo que queda', () => {
  const R = E.crear(opcionesFase(FASES[3])).juego.ruta, g = new Guia(R);
  g.reiniciar(R[0]);
  let ant = Infinity;
  for (let k = 0; k < R.length; k += 3) {
    const q = R[k], r = g.actualizar({ x: q.x, y: q.y ?? 0, z: q.z }, 0.3);
    assert.ok(r.restante <= ant + 0.01, `retrocede en s=${q.s}`); ant = r.restante;
  }
  assert.ok(ant < 5, `al final quedan ${ant} m`);
  // apunta hacia delante: el objetivo está más cerca del punto 18 m más allá que del de atrás
  g.reiniciar(R[100]);
  const r = g.actualizar({ x: R[100].x, y: R[100].y ?? 0, z: R[100].z }, 0.1);
  assert.ok(Math.hypot(r.objetivo.x - R[118].x, r.objetivo.z - R[118].z) < 3);
  // un desvío lejos de la ruta no cambia el avance, y el tiempo parado crece
  const r2 = g.actualizar({ x: R[100].x + 40, y: 0, z: R[100].z + 40 }, 5);
  assert.equal(r2.restante, r.restante); assert.ok(r2.parado >= 5);
});
