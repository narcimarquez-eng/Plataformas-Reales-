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

test('el bot pasa las 25 fases del juego sin caerse, esquivando los peligros y los enemigos', () => {
  const mal = []; let peligros = 0, golpes = 0, bichos = 0;
  for (const f of FASES) {
    const esc = E.crear(opcionesFase(f));
    assert.ok(esc.juego && esc.juego.ruta, 'la versión de Mundos- copiada da la ruta (esc.juego.ruta)');
    peligros += (esc.juego.peligros || []).length;
    const pa = new Partida(E, esc, {}); bichos += pa.enemigos.bichos.length;
    const r = jugarConBot(pa, esc.juego);
    if (!r.llega || r.caidas) mal.push(`${f.id} (semilla ${f.semilla}): ${r.llega ? 'llega' : 'no llega'}, ${r.caidas} caídas`);
    golpes += r.golpes;
  }
  // los bichos reaccionan (y una bola de nieve puede alcanzar al bot quieto): algún golpe suelto, sin caerse
  // (los bichos reaccionan: el bot se lleva algún golpe suelto; como mucho uno por cada diez bichos)
  console.log(`   ${bichos} bichos y ${golpes} golpes en las 25 fases`);
  assert.ok(bichos >= 75, `solo ${bichos} bichos`);
  assert.ok(golpes <= Math.ceil(bichos / 10), `${golpes} golpes`);
  console.log(`   ${peligros} peligros en las 25 fases`);
  assert.ok(peligros > 50, 'la versión de Mundos- pone peligros');
  assert.deepEqual(mal, [], 'fases que no se pasan (vuelve a elegir semillas con tools/elegir-semillas.mjs)');
});

test('el bot coge las gemas de las 25 fases (desvíos por esc.juego.gemas), sin caerse', () => {
  let cogidas = 0, total = 0;
  const mal = [], junto = [];
  for (const f of FASES) {
    const esc = E.crear(opcionesFase(f));
    const p = new Partida(E, esc, {});
    const r = jugarConBot(p, esc.juego, { gemas: true });
    if (!r.llega || r.caidas) mal.push(`${f.id}: ${r.llega ? 'llega' : 'no llega'}, ${r.caidas} caídas`);
    const meta = esc.elementos.find(e => e.tipo === 'meta');
    for (const g of p.gemas) {
      const jg = (esc.juego.gemas || []).find(x => x.id === g.id);
      // un ramal que sale junto a la meta no se puede hacer sin cruzarla (pendiente en Mundos-)
      if (jg && Math.hypot(jg.desde.x - meta.x, jg.desde.z - meta.z) < 8) { junto.push(`${f.id}/${g.id}`); continue; }
      total++; if (g.cogida) cogidas++; else mal.push(`${f.id}: no coge ${g.id}`);
    }
  }
  if (junto.length) console.log(`   ${junto.length} gemas con el ramal junto a la meta (no cuentan): ${junto.join(' ')}`);
  console.log(`   gemas cogidas: ${cogidas}/${total}`);
  assert.deepEqual(mal, []);
});

test('la dificultad sube: las fases son cada vez más largas y con más saltos', () => {
  const datos = FASES.map(f => { const j = E.crear(opcionesFase(f)).juego; return { r: j.recorrido, s: j.saltos.length }; });
  const media = (a, b) => datos.slice(a, b).reduce((t, d) => t + d.s, 0) / (b - a);
  assert.ok(media(0, 5) < media(10, 15) && media(10, 15) < media(20, 25), `saltos de media: ${media(0, 5)}, ${media(10, 15)}, ${media(20, 25)}`);
});

test('mundos pequeños al azar: el bot pasa casi todos (dato del generador)', () => {
  const N = 12, res = [];
  for (const dificultad of [0, 0.5, 1]) {
    let ok = 0;
    for (let k = 0; k < N; k++) {
      // cada dificultad en un bioma distinto: así salen chimeneas, toboganes y planeo (las habilidades de su mundo)
      const bioma = dificultad === 0 ? 'templado' : dificultad === 0.5 ? 'desierto' : 'volcanico';
      const esc = E.crear({ plantilla: 'plataformas', semilla: 7001 + k, dificultad, bioma, mundo: true });
      const r = jugarConBot(new Partida(E, esc, {}), esc.juego);
      if (r.llega && r.caidas === 0) ok++;
    }
    res.push(`dificultad ${dificultad} (${dificultad === 0 ? 'prado' : dificultad === 0.5 ? 'desierto' : 'volcán'}): ${ok}/${N}`);
    assert.ok(ok >= N * 0.6, `dificultad ${dificultad}: el bot solo pasa ${ok} de ${N}`);
  }
  console.log('   ' + res.join(' · '));
});
