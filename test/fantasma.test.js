// El fantasma graba la partida a 10 muestras por segundo y la reproduce interpolando.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Grabador, estadoFantasma } from '../juego/fantasma.js';

test('el fantasma reproduce la posición, el modo y el tipo de salto grabados', () => {
  const g = new Grabador(0.1);
  for (let k = 0; k <= 30; k++) {
    const t = k / 30;   // 1 s, grabando a 30 Hz: se quedan 10 muestras por segundo
    g.grabar({ pos: { x: t * 8, y: t < 0.5 ? 0 : 1, z: 0 }, vel: { x: 8, y: 0, z: 0 }, rumbo: Math.PI / 2, modo: t < 0.5 ? 'suelo' : 'aire', salto: t < 0.5 ? null : 'largo', planeando: false, agachado: false }, t);
  }
  const f = JSON.parse(JSON.stringify(g.datos(1, 'streetwear')));
  assert.ok(f.m.length / 9 >= 10 && f.m.length / 9 <= 12, 'unas 10 muestras por segundo');
  const a = estadoFantasma(f, 0.25);
  assert.ok(Math.abs(a.pos.x - 2) < 0.2 && a.modo === 'suelo' && a.enSuelo, `a los 0,25 s: x=${a.pos.x}`);
  const b = estadoFantasma(f, 0.8);
  assert.equal(b.modo, 'aire'); assert.equal(b.salto, 'largo');
  assert.ok(estadoFantasma(f, 2).terminado, 'después del tiempo grabado, terminado');
});
