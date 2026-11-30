// Capturas de las pruebas del circuito en el laboratorio (?laboratorio=nombre): la cámara en diagonal por encima del
// plató, con el personaje en la salida.   node tools/vista-pruebas.mjs carpeta [prueba1,prueba2…] [dificultad]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { servir } from './servir.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const carpeta = process.argv[2] || 'capturas-tmp', dif = process.argv[4] || '0.6';
const { NOMBRES_PRUEBA } = await import('../juego/pruebas.js');
const nombres = process.argv[3] ? process.argv[3].split(',') : NOMBRES_PRUEBA;
fs.mkdirSync(carpeta, { recursive: true });
const s = await servir(0), nav = await chromium.launch();
for (const n of nombres) {
  const p = await nav.newPage({ viewport: { width: 1280, height: 720 } });
  const errores = []; p.on('pageerror', e => errores.push(e.message));
  await p.goto(`http://127.0.0.1:${s.address().port}/?fase=prado-2&calidad=${process.env.CALIDAD || 'media'}&laboratorio=${n}&dif=${dif}`);
  await p.waitForFunction(() => { const e = document.getElementById('pantalla-estreno'); if (e && !e.hidden) document.getElementById('btn-estreno').click(); return window.__juego && window.__juego.estado() === 'jugando'; }, null, { timeout: 240000, polling: 500 });
  await p.evaluate(() => {
    const J = window.__juego, P = J.partida(), pl = P.lab.platos[0];
    J.simular({}, 1.3);   // (que se mueva algo)
    J.congelar(true);
    const lx = -pl.tz, lz = pl.tx;
    J.camara.position.set(pl.x - pl.tx * (pl.largo * 0.55) + lx * pl.largo * 0.55, pl.y + pl.largo * 0.42, pl.z - pl.tz * (pl.largo * 0.55) + lz * pl.largo * 0.55);
    J.camara.lookAt(pl.x, pl.y, pl.z); J.escena.setFoco(pl.x, pl.z, 40);
  });
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${carpeta}/prueba-${n}.png`, timeout: 180000 }); console.log('📷', n, errores.length ? '❌ ' + errores.slice(0, 2).join(' | ') : '');
  await p.close();
}
await nav.close(); s.close();
