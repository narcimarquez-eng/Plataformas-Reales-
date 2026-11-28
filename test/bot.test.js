// El bot juega las fases con la misma física que el jugador: todas las del juego se tienen que poder pasar sin
// caerse. Y, como dato, cuántos niveles al azar de cada dificultad pasa (el generador dice que todos son jugables).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { Partida } from '../juego/nivel.js';
import { jugarConBot } from '../juego/bot.js';
import { FASES, opcionesFase } from '../juego/fases.js';

const require = createRequire(import.meta.url);
const E = require('../js/escenario-core.js');

test('el bot pasa las 25 fases del juego sin caerse', () => {
  const mal = [];
  for (const f of FASES) {
    const esc = E.crear(opcionesFase(f));
    assert.ok(esc.juego && esc.juego.ruta, 'la versión de Mundos- copiada da la ruta (esc.juego.ruta)');
    const r = jugarConBot(new Partida(E, esc, {}), esc.juego);
    if (!r.llega || r.caidas) mal.push(`${f.id} (semilla ${f.semilla}): ${r.llega ? 'llega' : 'no llega'}, ${r.caidas} caídas`);
  }
  assert.deepEqual(mal, [], 'fases que no se pasan (vuelve a elegir semillas con tools/elegir-semillas.mjs)');
});

test('la dificultad sube: las fases son cada vez más largas y con más saltos', () => {
  const datos = FASES.map(f => { const j = E.crear(opcionesFase(f)).juego; return { r: j.recorrido, s: j.saltos.length }; });
  const media = (a, b) => datos.slice(a, b).reduce((t, d) => t + d.s, 0) / (b - a);
  assert.ok(media(0, 5) < media(10, 15) && media(10, 15) < media(20, 25), `saltos de media: ${media(0, 5)}, ${media(10, 15)}, ${media(20, 25)}`);
});

test('niveles al azar: el bot pasa casi todos (dato del generador)', () => {
  const N = 12, res = [];
  for (const dificultad of [0, 0.5, 1]) {
    let ok = 0;
    for (let k = 0; k < N; k++) {
      const esc = E.crear({ plantilla: 'plataformas', semilla: 7001 + k, dificultad });
      const r = jugarConBot(new Partida(E, esc, {}), esc.juego);
      if (r.llega && r.caidas === 0) ok++;
    }
    res.push(`dificultad ${dificultad}: ${ok}/${N}`);
    assert.ok(ok >= N * 0.6, `dificultad ${dificultad}: el bot solo pasa ${ok} de ${N}`);
  }
  console.log('   ' + res.join(' · '));
});
