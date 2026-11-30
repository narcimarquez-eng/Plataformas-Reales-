// Vista aérea de la forma de una o varias fases (para ver el recorrido entero): la cámara por encima del centro del
// recorrido, mirando hacia abajo, sin marcador.   node tools/vista-forma.mjs carpeta fase1 [fase2…]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { servir } from './servir.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [carpeta, ...fases] = process.argv.slice(2);
fs.mkdirSync(carpeta, { recursive: true });
const s = await servir(0), nav = await chromium.launch();
for (const fase of fases) {
  const p = await nav.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(`http://127.0.0.1:${s.address().port}/?fase=${fase}&calidad=${process.env.CALIDAD || 'media'}`);
  await p.waitForFunction(() => { const e = document.getElementById('pantalla-estreno'); if (e && !e.hidden) document.getElementById('btn-estreno').click(); return window.__juego && window.__juego.estado() === 'jugando'; }, null, { timeout: 240000, polling: 500 });
  const forma = await p.evaluate(() => {
    const J = window.__juego, esc = J.esc(), R = esc.juego.ruta, E = window.Escenario;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, ymax = 0;
    for (const q of R) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); ymax = Math.max(ymax, q.y || 0); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, lado = Math.max(x1 - x0, z1 - z0);
    J.congelar(true);
    document.getElementById('hud').hidden = true; document.getElementById('tactil').hidden = true;
    const cam = J.camara; cam.far = 8000; cam.updateProjectionMatrix();
    cam.position.set(cx, E.alturaEn(esc, cx, cz) + lado * 0.85 + 40, cz + lado * 0.55);
    cam.lookAt(cx, E.alturaEn(esc, cx, cz), cz);
    J.escena.setFoco(cx, cz, lado);
    return esc.juego.forma;
  });
  await p.waitForTimeout(5000);
  const nombre = `${carpeta}/forma-${forma}-${fase}.png`;
  await p.screenshot({ path: nombre, timeout: 180000 }); console.log('📷', nombre);
  await p.close();
}
await nav.close(); s.close();
