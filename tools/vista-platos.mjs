// Capturas de las pruebas en su sitio, en los platós de una fase de verdad: la cámara en diagonal por encima de
// cada estanque.   node tools/vista-platos.mjs carpeta fase [n1,n2…] (números de prueba, desde 1)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { servir } from './servir.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const carpeta = process.argv[2] || 'capturas-tmp', fase = process.argv[3] || 'prado-1';
fs.mkdirSync(carpeta, { recursive: true });
const s = await servir(0), nav = await chromium.launch();
const p = await nav.newPage({ viewport: { width: 1280, height: 720 } });
const errores = []; p.on('pageerror', e => errores.push(e.message));
await p.goto(`http://127.0.0.1:${s.address().port}/?fase=${fase}&calidad=${process.env.CALIDAD || 'media'}`);
await p.waitForFunction(() => { const e = document.getElementById('pantalla-estreno'); if (e && !e.hidden) document.getElementById('btn-estreno').click(); return window.__juego && window.__juego.estado() === 'jugando'; }, null, { timeout: 240000, polling: 500 });
const total = await p.evaluate(() => window.__juego.partida().pruebas.length);
const cuales = process.argv[4] ? process.argv[4].split(',').map(Number) : Array.from({ length: total }, (_, k) => k + 1);
await p.evaluate(() => { window.__juego.simular({}, 1.3); window.__juego.congelar(true); });
for (const n of cuales) {
  const nombre = await p.evaluate((n) => {
    const J = window.__juego, pr = J.partida().pruebas[n - 1], pl = pr.plato, lx = -pl.tz, lz = pl.tx;
    J.camara.position.set(pl.x - pl.tx * (pl.largo * 0.55) + lx * pl.largo * 0.55, pl.y + pl.largo * 0.42, pl.z - pl.tz * (pl.largo * 0.55) + lz * pl.largo * 0.55);
    J.camara.lookAt(pl.x, pl.y, pl.z); J.escena.setFoco(pl.x, pl.z, 40);
    return pr.nombre;
  }, n);
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `${carpeta}/${fase}-${n}-${nombre}.png`, timeout: 180000 }); console.log('📷', n, nombre, errores.length ? '❌ ' + errores.slice(0, 2).join(' | ') : '');
}
await nav.close(); s.close();
