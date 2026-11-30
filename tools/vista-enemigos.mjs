// Capturas de los enemigos en el juego: uno de cada tipo, visto de cerca y de lado (la cámara se pone junto a él),
// andando y usando su habilidad (el personaje se coloca delante para provocarla).
//   node tools/vista-enemigos.mjs carpeta fase1 [fase2…]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { servir } from './servir.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const [carpeta, ...fases] = process.argv.slice(2);
fs.mkdirSync(carpeta, { recursive: true });
const s = await servir(0), nav = await chromium.launch(), hechos = new Set();
for (const fase of fases) {
  const p = await nav.newPage({ viewport: { width: 1280, height: 720 } });
  const errores = []; p.on('pageerror', e => errores.push(e.message));
  await p.goto(`http://127.0.0.1:${s.address().port}/?fase=${fase}&calidad=${process.env.CALIDAD || 'media'}`);
  await p.waitForFunction(() => { const e = document.getElementById('pantalla-estreno'); if (e && !e.hidden) document.getElementById('btn-estreno').click(); return window.__juego && window.__juego.estado() === 'jugando'; }, null, { timeout: 240000, polling: 500 });
  await p.waitForTimeout(4000);   // (modelos)
  const tipos = await p.evaluate(() => [...new Set(window.__juego.partida().enemigos.bichos.map(e => e.tipo))]);
  for (const tipo of tipos) {
    if (hechos.has(tipo)) continue; hechos.add(tipo);
    for (const [paso, ataca] of [['', false], ['-ataca', true]]) {
      await p.evaluate(({ tipo, ataca }) => {
        const J = window.__juego, P = J.partida(), e = P.enemigos.bichos.find(b => b.tipo === tipo && b.vivo);
        J.congelar(false);
        // el personaje: lejos (andando) o delante de él (ataca)
        const fx = (e.bx - e.ax) / e.L * e.dir, fz = (e.bz - e.az) / e.L * e.dir, d = ataca ? (tipo === 'pinguino' ? 7 : 2.6) : 30;
        J.situar(e.x + fx * d, e.z + fz * d, Math.atan2(-fx, -fz), e.y + 1);
        J.simular({}, 0.3);
        if (ataca) {
          for (let k = 0; k < 40 && e.estado === 'patrulla'; k++) J.simular({}, 0.05);
          J.simular({}, { pinguino: 0.5, golem: 0.95, escarabajo: 0.8, erizo: 0.3, escorpion: 0.5 }[tipo]);
        }
        J.dibujoEnemigos.actualizar(0.35);
        J.congelar(true);
        // la cámara, de lado y algo por encima, a 3 m
        const lx = -fz, lz = fx, cx = e.x + lx * 3.2 + fx * 1.2, cz = e.z + lz * 3.2 + fz * 1.2;
        J.camara.position.set(cx, e.y + 1.4, cz); J.camara.lookAt(e.x + fx * (ataca ? 0.8 : 0), e.y + 0.5, e.z + fz * (ataca ? 0.8 : 0));
        J.escena.setFoco(e.x, e.z, 30);
      }, { tipo, ataca });
      await p.waitForTimeout(3500);
      const nombre = `${carpeta}/enemigo-${tipo}${paso}.png`;
      await p.screenshot({ path: nombre, timeout: 180000 }); console.log('📷', nombre);
    }
  }
  if (errores.length) console.log('❌ errores:', errores.slice(0, 5).join(' | '));
  await p.close();
}
await nav.close(); s.close();
