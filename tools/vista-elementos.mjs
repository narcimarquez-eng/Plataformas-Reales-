// Capturas de los elementos del nivel desde la cámara del juego: el personaje se coloca a unos metros de cada uno,
// mirándolo. node tools/vista-elementos.mjs [fase] [carpeta] [tipos separados por comas: casa, movil, tramo:chimenea,
// peligro:pendulo…]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { servir } from './servir.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const fase = process.argv[2] || 'volcan-1', carpeta = process.argv[3] || 'capturas-tmp';
const tipos = (process.argv[4] || 'trampolin,geiser,tirolina,movil,potenciador,gema,casa').split(',');
fs.mkdirSync(carpeta, { recursive: true });
const s = await servir(0);
const nav = await chromium.launch();
const p = await nav.newPage({ viewport: { width: 1280, height: 720 } });
const errores = []; p.on('pageerror', e => errores.push(e.message));
await p.goto(`http://127.0.0.1:${s.address().port}/?fase=${fase}&calidad=media`);
await p.waitForFunction(() => {
  const e = document.getElementById('pantalla-estreno'); if (e && !e.hidden) document.getElementById('btn-estreno').click();
  return window.__juego && window.__juego.estado() === 'jugando';
}, null, { timeout: 180000, polling: 500 });
for (const tipo of tipos) {
  const ok = await p.evaluate((tipo) => {
    const J = window.__juego, esc = J.esc();
    // «tramo:chimenea»: unos metros antes del tramo, mirando por la ruta
    if (tipo.startsWith('tramo:')) {
      const t = esc.juego.tramos.find(t => t.tipo === tipo.slice(6)); if (!t) return false;
      const R = esc.juego.ruta, i = Math.max(0, Math.floor(t.s0) - 7);
      let q = R[i]; for (let k = i; k >= 0 && q.y == null; k--) q = R[k];
      const a = R[Math.min(R.length - 1, Math.floor(t.s0) + 4)];
      J.congelar(false); J.situar(q.x, q.z, Math.atan2(a.x - q.x, a.z - q.z)); J.simular({}, 0.6);
      return true;
    }
    // «peligro:pendulo»: un peligro de esa clase
    const el = esc.elementos.find(e => tipo === 'movil' ? e.tipo === 'plataforma' && e.props.movimiento
      : tipo.startsWith('peligro:') ? e.tipo === 'peligro' && e.props.clase === tipo.slice(8) : e.tipo === tipo);
    if (!el) return false;
    // un punto de la ruta a unos 6 m del elemento, mirándolo
    const ruta = esc.juego.ruta.filter(q => q.y != null);
    let mejor = ruta[0], md = 1e9;
    for (const q of ruta) { const d = Math.abs(Math.hypot(q.x - el.x, q.z - el.z) - 6); if (d < md) { md = d; mejor = q; } }
    J.congelar(false);
    J.situar(mejor.x, mejor.z, Math.atan2(el.x - mejor.x, el.z - mejor.z));
    J.simular({}, 0.6);
    return true;
  }, tipo);
  if (!ok) { console.log('  (sin', tipo + ')'); continue; }
  await p.waitForTimeout(3500);
  await p.evaluate(() => window.__juego.congelar(true));
  await p.waitForTimeout(1500);
  const nombre = `${carpeta}/elemento-${fase}-${tipo.replace(':', '-')}.png`;
  await p.screenshot({ path: nombre, timeout: 180000 });
  console.log('📷', nombre);
}
if (errores.length) console.log('❌ errores:', errores.slice(0, 5).join(' | '));
await nav.close(); s.close();
