// Castillos (Mundos-, opción castillos): los rastrillos y el puente levadizo son de la física (se mueven con
// Escenario.estadoMecanismo) y la meta está arriba de la torre del homenaje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Partida } from '../juego/nivel.js';
import { FASES, opcionesFase } from '../juego/fases.js';
const E = createRequire(import.meta.url)('../js/escenario-core.js');
const esc = E.crear(opcionesFase(FASES[0]));

test('la meta, arriba de la torre del homenaje', () => {
  const p = new Partida(E, esc, {});
  assert.ok(esc.juego.castillo, 'la fase tiene castillo');
  assert.ok(Math.abs(p.meta.y - esc.juego.castillo.meta.y) < 0.01);
});

test('rastrillo: cerrado no deja pasar; abierto, sí', () => {
  const p = new Partida(E, esc, {}), m = esc.juego.mecanismos.find(q => q.clase === 'rastrillo');
  const pl = p.mundo.plataformas ? p.mundo.plataformas.find(q => q.id === m.id) : null;
  const pieza = pl || p.mundo.cerca(m.x, m.z).find(q => q.id === m.id);
  assert.ok(pieza, 'el rastrillo está en el mundo de la física');
  // un instante cerrado y otro abierto
  let tC = null, tA = null;
  for (let t = 0; t < 60 && (tC == null || tA == null); t += 0.1) { const e = E.estadoMecanismo(m, t); if (e.nivel === 0 && tC == null) tC = t; if (e.paso && tA == null) tA = t; }
  const dentro = t => { p.mundo.t = t; pieza.anim(pieza, t, 0, p.mundo); return pieza.abajo < m.suelo + 1.75; };
  assert.ok(dentro(tC), 'cerrado: la reja baja hasta el suelo');
  assert.ok(!dentro(tA), 'abierto: la reja por encima de la cabeza');
});

test('puente levadizo: alzado no se pisa; tendido, sí', () => {
  const p = new Partida(E, esc, {}), m = esc.juego.mecanismos.find(q => q.clase === 'puente');
  if (!m) return;
  const pieza = p.mundo.cerca(m.bisagra.x, m.bisagra.z).find(q => q.id === m.id);
  assert.ok(pieza, 'el puente está en el mundo de la física');
  let tC = null, tA = null;
  for (let t = 0; t < 60 && (tC == null || tA == null); t += 0.1) { const e = E.estadoMecanismo(m, t); if (e.nivel === 0 && tC == null) tC = t; if (e.paso && tA == null) tA = t; }
  pieza.anim(pieza, tC); assert.ok(pieza.oculta, 'alzado');
  pieza.anim(pieza, tA); assert.ok(!pieza.oculta, 'tendido');
});
