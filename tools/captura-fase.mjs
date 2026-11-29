// Captura del principio de una o varias fases (o del final, con FINAL=metros antes de la meta), desde la cámara del juego:
//   node tools/captura-fase.mjs carpeta fase1 [fase2…]   (con ?calidad=media; CALIDAD=baja para la del móvil)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { servir } from './servir.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [carpeta, ...fases] = process.argv.slice(2);
fs.mkdirSync(carpeta, { recursive: true });
const s = await servir(0);
const nav = await chromium.launch();
for (const fase of fases) {
  const p = await nav.newPage({ viewport: { width: 1280, height: 720 } });
  const errores = []; p.on('pageerror', e => errores.push(e.message));
  await p.goto(`http://127.0.0.1:${s.address().port}/?fase=${fase}&calidad=${process.env.CALIDAD || 'media'}`);
  await p.waitForFunction(() => {
    const e = document.getElementById('pantalla-estreno'); if (e && !e.hidden) document.getElementById('btn-estreno').click();
    return window.__juego && window.__juego.estado() === 'jugando';
  }, null, { timeout: 180000, polling: 500 });
  // FINAL=metros: pone al personaje en la ruta esos metros antes de la meta, mirando hacia ella (para ver la cumbre)
  if (process.env.FINAL) await p.evaluate(m => {
    const J = window.__juego, R = J.esc().juego.ruta, a = R[Math.max(0, R.length - 1 - m)], b = R[R.length - 1];
    J.situar(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
  }, +process.env.FINAL);
  if (process.env.AVANZAR) await p.evaluate(s => window.__juego.simular({ y: 1 }, +s), process.env.AVANZAR);
  await p.waitForTimeout(5000);
  await p.evaluate(() => window.__juego.congelar(true));
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${carpeta}/fase-${fase}.png`, timeout: 180000 });
  console.log('📷', `${carpeta}/fase-${fase}.png`, errores.length ? '❌ ' + errores.slice(0, 3).join(' | ') : '');
  await p.close();
}
await nav.close(); s.close();
