// Circuito de pruebas: las 12 se montan en el laboratorio (platós flotando delante de la salida de una fase) y el bot
// las pasa en las tres dificultades, con la misma física que el jugador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Partida } from '../juego/nivel.js';
import { jugarConBot } from '../juego/bot.js';
import { NOMBRES_PRUEBA, PRUEBAS } from '../juego/pruebas.js';
import { FASES, opcionesFase } from '../juego/fases.js';
const E = createRequire(import.meta.url)('../js/escenario-core.js');
const esc = E.crear(opcionesFase(FASES[0]));

test('hay 14 pruebas de cinco familias (con cuevas y pasos estrechos)', () => {
  assert.equal(NOMBRES_PRUEBA.length, 14);
  assert.deepEqual([...new Set(Object.values(PRUEBAS).map(p => p.familia))].sort(), ['agua', 'cueva', 'empujon', 'puertas', 'ritmo']);
});

test('el bot pasa las 14 pruebas en las tres dificultades', () => {
  const mal = []; let caidas = 0;
  for (const n of NOMBRES_PRUEBA) for (const d of [0, 0.5, 1]) {
    const ev = [];
    const p = new Partida(E, esc, { habilidades: ['salto_largo', 'doble_salto'], laboratorio: { nombres: [n], dificultad: d }, alEvento: t => ev.push(t) });
    const r = jugarConBot(p, p.juego, { tMax: 120 });
    caidas += r.caidas;
    if (!r.llega) mal.push(`${n} (${d}): no llega`);
    if (!ev.includes('prueba') || !ev.includes('prueba_hecha')) mal.push(`${n} (${d}): sin avisos de prueba`);
  }
  console.log(`   caídas en ${NOMBRES_PRUEBA.length * 3} pruebas: ${caidas}`);
  assert.deepEqual(mal, []);
  assert.ok(caidas <= 4, `${caidas} caídas`);
});

test('las puertas de pega echan atrás y la buena se abre', () => {
  const p = new Partida(E, esc, { laboratorio: { nombres: ['puertas'], dificultad: 0.5 } });
  const pr = p.pruebas[0], mala = pr.puertas.find(q => !q.buena), buena = pr.puertas.find(q => q.buena);
  const c = p.cuerpo, ev = [];
  p.alEvento = t => ev.push(t);
  // delante de la de pega, andando hacia ella
  c.pos.x = mala.x - mala.s * 0.45; c.pos.z = mala.z - mala.c * 0.45; c.pos.y = mala.abajo; c.vel.x = c.vel.y = c.vel.z = 0; c.tGolpe = 0;
  for (let k = 0; k < 10 && !ev.includes('puerta'); k++) p.paso({ x: mala.s, z: mala.c, salto: false, saltoPulsado: false }, 1 / 120);
  assert.ok(ev.includes('puerta'), 'la de pega echa');
  c.pos.x = buena.x - buena.s * 0.8; c.pos.z = buena.z - buena.c * 0.8; c.pos.y = buena.abajo;
  for (let k = 0; k < 30; k++) p.paso({ x: 0, z: 0, salto: false, saltoPulsado: false }, 1 / 120);
  assert.ok(buena.abierta && buena.atravesable, 'la buena se abre');
});

// En las fases, los platós de Mundos-: vallas a los lados, sin cortar el camino; y rodear el estanque no vale
test('en una fase: sus platós con prueba, vallas, y rodear el estanque es un atajo', async () => {
  const { situar } = await import('../juego/fisica.js');
  const eventos = [];
  const p = new Partida(E, esc, { alEvento: (t, d) => eventos.push([t, d]) });
  assert.equal(p.pruebas.length, esc.juego.pruebas.length);
  assert.ok(p.pruebas.every(pr => pr.muros.length > 0));
  // ninguna valla a menos de 1,2 m del camino
  const camino = esc.juego.ruta.filter(r => r.y != null);
  for (const pr of p.pruebas) for (const m of pr.muros) assert.ok(!camino.some(r => Math.hypot(r.x - m.x, r.z - m.z) < 1.2), m.id);
  // en la salida de la primera, empieza; y aparecer al final por la orilla, sin cruzar, devuelve al principio
  const pr = p.pruebas[0], pl = pr.plato, nada = { x: 0, z: 0, salto: false, saltoPulsado: false };
  situar(p.cuerpo, p.mundo, pl.salida.x, pl.salida.z, 0, pl.salida.y);
  for (let k = 0; k < 30; k++) p.paso(nada, 1 / 120);
  assert.equal(p.prueba, pr);
  const u = pl.largo / 2 + 1, v = pl.ancho / 2 + 3;
  situar(p.cuerpo, p.mundo, pl.x + pl.tx * u - pl.tz * v, pl.z + pl.tz * u + pl.tx * v, 0, pl.y);
  for (let k = 0; k < 30; k++) p.paso(nada, 1 / 120);
  assert.ok(eventos.some(([t, d]) => t === 'reaparece' && d.tipo === 'atajo'));
  assert.ok(!pr.hecha);
  assert.ok(Math.hypot(p.cuerpo.pos.x - pr.camino[0].desde.x, p.cuerpo.pos.z - pr.camino[0].desde.z) < 1);
});

test('en cada fase hay al menos una cueva o paso estrecho (las dos con 8 pruebas o más)', () => {
  for (const f of FASES) {
    const p = new Partida(E, E.crear(opcionesFase(f)), {});
    const n = p.pruebas.filter(pr => pr.familia === 'cueva').length;
    assert.ok(n >= (p.pruebas.length >= 8 ? 2 : 1), `${f.id}: ${n} de ${p.pruebas.length}`);
    assert.equal(new Set(p.pruebas.map(pr => pr.nombre)).size, p.pruebas.length, `${f.id}: sin repetir`);
  }
});
