// Captura de una fase vista desde lejos (para ver el mundo pequeño entero): node tools/vista-mundo.mjs [fase] [archivo]
import { createRequire } from 'node:module';
import { servir } from './servir.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const fase = process.argv[2] || 'prado-1', archivo = process.argv[3] || `capturas-tmp/vista-${fase}.png`;
const s = await servir(0);
const nav = await chromium.launch();
const p = await nav.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://127.0.0.1:${s.address().port}/?fase=${fase}&calidad=media`);
await p.waitForFunction(() => {
  const e = document.getElementById('pantalla-estreno'); if (e && !e.hidden) document.getElementById('btn-estreno').click();
  return window.__juego && window.__juego.estado() === 'jugando';
}, null, { timeout: 180000, polling: 500 });
await p.evaluate(() => {
  const J = window.__juego, esc = J.esc(), E = window.Escenario, ini = esc.elementos.find(e => e.tipo === 'inicio');
  // desde fuera, por el lado de la salida, a media altura: se ven la espiral, el pueblo y el valle
  const a = Math.atan2(ini.z, ini.x), d = 330, h = E.alturaEn(esc, 0, 0);
  J.congelar(true);
  document.getElementById('hud').hidden = true; document.getElementById('tactil').hidden = true;
  J.camara.fov = 55; J.camara.updateProjectionMatrix();
  J.camara.position.set(Math.cos(a) * d, h + 110, Math.sin(a) * d);
  J.camara.lookAt(0, h - 10, 0);
  J.escena.setFoco(0, 0, 300);
});
await p.waitForTimeout(4000);
await p.screenshot({ path: archivo, timeout: 180000 });
console.log('📷', archivo);
await nav.close(); s.close();
