// Prueba el juego en Chromium (Playwright): escritorio y móvil en horizontal. Juega unos segundos, comprueba que no
// hay errores ni archivos que falten y guarda capturas en capturas/.
//   node tools/probar-navegador.mjs [fase=prado-1] [carpeta=capturas]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { servir } from './servir.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const FASE = process.argv[2] || 'prado-1';
const SALIDA = path.resolve(process.argv[3] || 'capturas');
fs.mkdirSync(SALIDA, { recursive: true });

const servidor = await servir(0);
const base = `http://127.0.0.1:${servidor.address().port}/`;
const nav = await chromium.launch();
let fallos = 0;

async function probar(nombre, contexto, acciones) {
  const ctx = await nav.newContext(contexto);
  const p = await ctx.newPage();
  const errores = [], faltan = [];
  p.on('pageerror', e => errores.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errores.push(m.text()); if (m.type() === 'info' || m.type() === 'warning') console.log(`  [${nombre}] ${m.text().slice(0, 160)}`); });
  p.on('response', r => { if (r.status() >= 400) faltan.push(r.status() + ' ' + r.url()); });
  const t0 = Date.now();
  await p.goto(base + (acciones.url || ''), { waitUntil: 'load' });
  await acciones.correr(p, async (archivo) => { await p.screenshot({ path: path.join(SALIDA, `${nombre}-${archivo}.png`), timeout: 180000 }); console.log(`  📷 ${nombre}-${archivo}.png`); });
  console.log(`${nombre}: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (errores.length) { fallos++; console.log('  ❌ errores:\n   ' + errores.slice(0, 8).join('\n   ')); }
  if (faltan.length) { fallos++; console.log('  ❌ archivos que faltan:\n   ' + faltan.slice(0, 8).join('\n   ')); }
  await ctx.close();
}

// la primera vez en un mundo sale la presentación de su habilidad: se acepta
const esperarJuego = p => p.waitForFunction(() => {
  const e = document.getElementById('pantalla-estreno');
  if (e && !e.hidden) document.getElementById('btn-estreno').click();
  return window.__juego && window.__juego.estado() === 'jugando';
}, null, { timeout: 120000, polling: 500 });
const esperarMenu = p => p.waitForFunction(() => window.__juego && window.__juego.estado() === 'menu', null, { timeout: 120000 });
const pos = p => p.evaluate(() => { const c = window.__juego.partida().cuerpo; return { x: +c.pos.x.toFixed(1), y: +c.pos.y.toFixed(1), z: +c.pos.z.toFixed(1), monedas: window.__juego.partida().cogidas }; });

// --- Escritorio ---
await probar('escritorio', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }, {
  url: '?calidad=' + (process.env.CALIDAD || 'media'),
  async correr(p, captura) {
    await esperarMenu(p);
    await p.waitForTimeout(2500);
    await captura('1-menu');
    // sin GPU cada fotograma tarda ~1 s: los clics se hacen desde la página (p.click esperaría a que «se esté quieto»)
    const clic = sel => p.evaluate(s => document.querySelector(s).click(), sel);
    await clic('#pantalla-inicio [data-ir="personaje"]'); await p.waitForTimeout(1500); await captura('1b-personajes');
    const cerrados = await p.evaluate(() => document.querySelectorAll('#lista-personajes .tarjeta.cerrado').length);
    console.log('  personajes por ganar:', cerrados);
    if (cerrados !== 8) { fallos++; console.log('  ❌ deberían quedar 8 personajes por ganar'); }
    await clic('#pantalla-personaje [data-ir="inicio"]');
    await clic('#pantalla-inicio [data-ir="mundos"]'); await p.waitForTimeout(400); await captura('2-mundos');
    await clic('.tarjeta.mundo'); await p.waitForTimeout(400); await captura('3-fases');
    await clic('#lista-fases .tarjeta');
    await p.waitForFunction(() => !document.getElementById('pantalla-estreno').hidden, null, { timeout: 120000 });
    await p.waitForTimeout(800); await captura('3b-habilidad');
    await esperarJuego(p);
    await p.waitForTimeout(3000); await captura('4-salida');
    const a = await pos(p);
    // sin GPU el navegador va a ~1 fps: la carrera se simula con el gancho del juego y luego se dibuja
    await p.evaluate(() => window.__juego.simular({ y: 1 }, 1.2));
    // salto congelado en el aire para la foto
    await p.evaluate(() => { window.__juego.simular({ y: 1, salto: true, saltoPulsado: true }, 0.35); window.__juego.congelar(true); });
    await p.waitForTimeout(1500); await captura('5-saltando');
    await p.evaluate(() => { window.__juego.congelar(false); window.__juego.simular({ y: 1, salto: true }, 1.5); });
    // voltereta (quieto, agacharse y saltar), congelada en lo alto
    const volt = await p.evaluate(() => { window.__juego.simular({}, 0.8); const r = window.__juego.simular({ agachar: true, salto: true, saltoPulsado: true }, 0.45); window.__juego.congelar(true); return { y: r.y, salto: window.__juego.partida().cuerpo.salto }; });
    console.log('  voltereta:', volt);
    if (volt.salto !== 'voltereta') { fallos++; console.log('  ❌ no hace la voltereta'); }
    await p.waitForTimeout(1500); await captura('5b-voltereta');
    await p.evaluate(() => { window.__juego.congelar(false); window.__juego.simular({}, 1.5); });
    // las teclas llegan al juego: W unos fotogramas
    await p.keyboard.down('KeyW'); await p.waitForTimeout(3000); await p.keyboard.up('KeyW');
    const b = await pos(p);
    console.log('  se ha movido de', a, 'a', b);
    if (Math.hypot(b.x - a.x, b.z - a.z) < 3) { fallos++; console.log('  ❌ el personaje no avanza'); }
    // pantalla completa con el botón ⛶ del marcador
    const bp = await p.evaluate(() => { const r = document.getElementById('btn-pantalla').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await p.mouse.click(bp.x, bp.y);   // (un clic de verdad: la pantalla completa solo se deja pedir desde un gesto)
    const completa = await p.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 20000 }).then(() => true).catch(() => false);
    console.log('  pantalla completa:', completa);
    if (!completa) { fallos++; console.log('  ❌ el botón de pantalla completa no funciona'); }
    if (completa) await p.evaluate(() => document.exitFullscreen());
    const extra = await p.evaluate(() => window.__juego.extra());
    console.log('  flecha del camino y música:', extra);
    if (!extra.guia || !/m|Meta/.test(extra.guiaTxt)) { fallos++; console.log('  ❌ no se ve la flecha del camino'); }
    if (!extra.musica) { fallos++; console.log('  ❌ sin música'); }
    await p.keyboard.press('Escape'); await p.waitForFunction(() => window.__juego.estado() === 'pausa', null, { timeout: 60000 }); await captura('6-pausa');
    // «ver cómo se pasa» desde la pausa: fantasma verde del bot
    await clic('#btn-ver-pausa');
    await p.waitForFunction(() => window.__juego.estado() === 'jugando', null, { timeout: 60000 });
    const conDemo = await p.evaluate(() => window.__juego.extra().demo);
    console.log('  ver cómo se pasa:', conDemo);
    if (!conDemo) { fallos++; console.log('  ❌ «ver cómo se pasa» no da fantasma'); }
    await p.evaluate(() => { window.__juego.simular({}, 1.2); window.__juego.congelar(true); });
    await p.waitForTimeout(1500); await captura('6b-ver-como-se-pasa');
    await p.evaluate(() => window.__juego.congelar(false));
    // vista del mundo pequeño desde el punto de vista que pone Mundos- (elemento «camara»), alejada para verlo entero
    await p.evaluate(() => {
      const J = window.__juego, esc = J.esc(), E = window.Escenario, cam = esc.elementos.find(e => e.tipo === 'camara');
      const meta = esc.elementos.find(e => e.tipo === 'meta');
      const x = cam ? cam.x : 0, z = cam ? cam.z : 0, y = E.alturaEn(esc, x, z) + (cam ? cam.props.altura : 60) + 25;
      J.congelar(true);
      document.getElementById('pantalla-pausa').hidden = true; document.getElementById('hud').hidden = true;
      J.camara.position.set(x, y, z); J.camara.lookAt(meta ? meta.x * 0.5 : 0, E.alturaEn(esc, 0, 0), meta ? meta.z * 0.5 : 0);
      J.escena.setFoco(x, z, 400);
    });
    await p.waitForTimeout(3000); await captura('7-vista');
  }
});

// --- Móvil en horizontal ---
const movil = devices['Pixel 7 landscape'] || Object.assign({}, devices['Pixel 7'], { viewport: { width: 863, height: 360 } });
await probar('movil', movil, {
  url: `?fase=${FASE}&calidad=${process.env.CALIDAD || 'baja'}`,
  async correr(p, captura) {
    await esperarJuego(p);
    await p.waitForTimeout(3000); await captura('1-juego');
    // joystick: un dedo en la izquierda que se arrastra hacia arriba, y el botón de salto
    const cdp = await p.context().newCDPSession(p);
    const toque = (type, puntos) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: puntos });
    const vp = p.viewportSize();
    const jx = vp.width * 0.18, jy = vp.height * 0.7;
    await toque('touchStart', [{ x: jx, y: jy, id: 1 }]);
    for (let k = 1; k <= 6; k++) { await toque('touchMove', [{ x: jx, y: jy - k * 10, id: 1 }]); await p.waitForTimeout(30); }
    const mando = await p.evaluate(() => window.__juego.controles.toque.mover && { x: window.__juego.controles.toque.mover.x, y: window.__juego.controles.toque.mover.y });
    console.log('  joystick táctil:', mando);
    if (!mando || mando.y < 0.8) { fallos++; console.log('  ❌ el joystick no responde'); }
    await p.evaluate(() => window.__juego.simular({ y: 1 }, 1.5));
    await p.waitForTimeout(1500);
    await captura('2-joystick');
    await toque('touchEnd', []);
    const a = await pos(p);
    const caja = await p.locator('#btn-salto').boundingBox();
    const antes = await p.evaluate(() => window.__juego.partida().cuerpo.pos.y);
    await toque('touchStart', [{ x: caja.x + caja.width / 2, y: caja.y + caja.height / 2, id: 2 }]);
    await p.waitForFunction(y => window.__juego.partida().cuerpo.pos.y > y + 0.3, antes, { timeout: 60000 }).catch(() => { fallos++; console.log('  ❌ el botón de salto no salta'); });
    await toque('touchEnd', []);
    await p.waitForTimeout(200); await captura('3-salto');
    const fps = await p.evaluate(() => new Promise(ok => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else ok(n / 2); }; requestAnimationFrame(f); }));
    console.log('  posición', a, '· fps (SwiftShader, sin GPU):', fps.toFixed(1));
    if (Math.hypot(a.x, a.z) === 0) { fallos++; console.log('  ❌ sin posición'); }
  }
});

await nav.close(); servidor.close();
if (fallos) { console.log(`\n${fallos} fallo(s)`); process.exit(1); }
console.log('\nTodo bien');
