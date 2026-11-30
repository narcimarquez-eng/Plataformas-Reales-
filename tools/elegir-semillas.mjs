// Elige las semillas de las fases: para cada fase prueba su semilla y, si el bot no la completa sin caerse, las
// siguientes (+1000, +2000…) hasta dar con una que sí. Escribe la lista en juego/semillas.js.
// Tras actualizar Mundos- (tools/actualizar-mundos.sh) los niveles pueden cambiar: se vuelve a ejecutar.
//   node tools/elegir-semillas.mjs            (todas)
//   node tools/elegir-semillas.mjs nieve-5    (solo esa)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { Partida } from '../juego/nivel.js';
import { jugarConBot } from '../juego/bot.js';
import { MUNDOS, FASES, opcionesFase, SEMILLAS_BASE } from '../juego/fases.js';

const require = createRequire(import.meta.url);
const E = require('../js/escenario-core.js');
const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ARCHIVO = path.join(RAIZ, 'juego/semillas.js');
const solo = process.argv[2];
const actual = fs.existsSync(ARCHIVO) ? (await import(ARCHIVO + '?' + Date.now())).SEMILLAS : {};
const version = JSON.parse(fs.readFileSync(path.join(RAIZ, 'MUNDOS_VERSION.json'), 'utf8')).commit;

const resultado = { mundos: version, fases: {} };
for (const f of FASES) {
  if (solo && f.id !== solo) { resultado.fases[f.id] = (actual.fases || {})[f.id]; continue; }
  const base = SEMILLAS_BASE[f.id];
  let elegida = null;
  for (let k = 0; k < 40 && !elegida; k++) {
    const semilla = base + k * 1000;   // otras semillas lejos de las de las demás fases
    const esc = E.crear(opcionesFase(Object.assign({}, f, { semilla })));
    if (!esc.juego || !esc.juego.jugable) continue;
    const r = jugarConBot(new Partida(E, esc, {}), esc.juego);
    // y con los desvíos a las gemas: todas (salvo un ramal junto a la meta) sin caerse
    let gemasOk = true;
    if (r.llega && r.caidas === 0 && (esc.juego.gemas || []).length) {
      const pg = new Partida(E, esc, {}), rg = jugarConBot(pg, esc.juego, { gemas: true });
      const meta = esc.elementos.find(e => e.tipo === 'meta');
      const cuentan = pg.gemas.filter(g => { const jg = esc.juego.gemas.find(x => x.id === g.id); return !(jg && meta && Math.hypot(jg.desde.x - meta.x, jg.desde.z - meta.z) < 8); });
      gemasOk = rg.llega && rg.caidas === 0 && cuentan.every(g => g.cogida);
    }
    const ok = r.llega && r.caidas === 0 && gemasOk;
    console.log(`${f.id.padEnd(11)} semilla ${String(semilla).padStart(6)}: ${ok ? '✔' : '✘'} ${r.tiempo.toFixed(0)} s, ${r.caidas} caídas${gemasOk ? '' : ', gemas mal'}, ${esc.juego.recorrido} m, ${esc.juego.saltos.length} saltos`);
    if (ok) elegida = { semilla, recorrido: esc.juego.recorrido, saltos: esc.juego.saltos.length, tiempoBot: +r.tiempo.toFixed(1) };
  }
  if (!elegida) console.log(`${f.id}: ninguna semilla sirve`);
  resultado.fases[f.id] = elegida;
}
fs.writeFileSync(ARCHIVO, '// Semillas comprobadas con el bot (tools/elegir-semillas.mjs). No editar a mano.\nexport const SEMILLAS = ' + JSON.stringify(resultado, null, 2) + ';\n');
console.log('Escrito', path.relative(RAIZ, ARCHIVO), `(${MUNDOS.length} mundos, Mundos- ${version.slice(0, 8)})`);
