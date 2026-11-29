// Pruebas de la física con mundos hechos a mano: alturas del salto, huecos de la medida de Escenario.SALTO,
// tiempo de coyote, salto guardado, paredes, plataformas y agua.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { AJUSTES, crearMundo, crearCuerpo, pasoFisica, situar } from '../juego/fisica.js';

const require = createRequire(import.meta.url);
const SALTO = require('../js/escenario-core.js').SALTO; // { largo: 5, alto: 2.4 }
const DT = 1 / 120;

// Simula con un «piloto» que decide la entrada en cada paso: piloto(cuerpo, t) → entrada
function simular(mundo, c, piloto, tMax = 6) {
  const eventos = [];
  let antes = false;
  for (let t = 0; t < tMax; t += DT) {
    const e = piloto(c, t);
    const ent = { x: e.x || 0, z: e.z || 0, salto: !!e.salto, saltoPulsado: !!e.salto && !antes, agachar: !!e.agachar };
    antes = !!e.salto;
    mundo.actualizar(DT);
    for (const ev of pasoFisica(c, ent, mundo, DT)) eventos.push({ ev, t, x: c.pos.x, y: c.pos.y });
    if (e.fin && e.fin(c)) break;
  }
  return eventos;
}

// Terreno con un hueco: suelo a 0 hasta x = 0, foso de 40 m y la otra orilla a «sube» m desde x = hueco
function mundoHueco(hueco, sube) {
  return crearMundo({ altura: (x) => x < 0 ? 0 : x < hueco ? -40 : sube });
}

// Corre hacia +x y salta en el borde. retraso > 0: salta ese tiempo después de dejar el suelo (coyote);
// retraso < 0: salta a |retraso| m antes del borde.
function cruzar(mundo, { retraso = 0, soltar = Infinity, lado = 0 } = {}) {
  const c = crearCuerpo(-14, 0, lado, Math.PI / 2);
  situar(c, mundo, -14, lado, Math.PI / 2);
  let tDespegue = null, pulsado = false, tPulsado = 0;
  simular(mundo, c, (c, t) => {
    if (!pulsado) {
      if (retraso < 0 && c.pos.x >= retraso) pulsado = true;
      if (retraso >= 0 && !c.enSuelo) { if (tDespegue == null) tDespegue = t; if (t - tDespegue >= retraso) pulsado = true; }
      if (pulsado) tPulsado = t;
    }
    const salto = pulsado && t - tPulsado < soltar;
    return { x: 1, salto, fin: c => c.pos.x > 30 || c.pos.y < -20 };
  }, 8);
  return c;
}

test('el salto completo sube ALTURA_SALTO y el corto mucho menos', () => {
  const mundo = crearMundo({ altura: () => 0 });
  for (const [soltar, min, max] of [[Infinity, AJUSTES.ALTURA_SALTO - 0.1, AJUSTES.ALTURA_SALTO + 0.05], [0.05, 0.6, 1.6]]) {
    const c = crearCuerpo(0, 0, 0);
    let maxY = 0;
    simular(mundo, c, (c, t) => { maxY = Math.max(maxY, c.pos.y); return { salto: t < soltar }; }, 2);
    assert.ok(maxY >= min && maxY <= max, `altura ${maxY.toFixed(2)} fuera de [${min}, ${max}] (soltar a ${soltar})`);
    assert.ok(c.enSuelo, 'vuelve al suelo');
  }
});

test(`pasa los huecos de Escenario.SALTO (${SALTO.largo} m y ${SALTO.alto} m de subida) con margen`, () => {
  for (const sube of [0, 1.2, SALTO.alto]) {
    for (const hueco of [3.4, SALTO.largo, SALTO.largo + 0.8]) {
      for (const retraso of [-0.25, 0, 0.06]) {
        const c = cruzar(mundoHueco(hueco, sube), { retraso });
        assert.ok(c.pos.x > hueco && Math.abs(c.pos.y - sube) < 0.01,
          `hueco ${hueco} m, subida ${sube} m, salto ${retraso < 0 ? 'antes del borde' : 'tras ' + retraso + ' s'}: acaba en x=${c.pos.x.toFixed(2)} y=${c.pos.y.toFixed(2)}`);
      }
    }
  }
});

test('con la misma altura, el salto llega a más de 7 m', () => {
  const c = cruzar(mundoHueco(7, 0), { retraso: 0 });
  assert.ok(c.pos.x > 7 && c.pos.y === 0, `x=${c.pos.x.toFixed(2)} y=${c.pos.y.toFixed(2)}`);
});

test('soltar pronto el botón da un salto corto que no pasa un hueco grande', () => {
  const c = cruzar(mundoHueco(SALTO.largo, SALTO.alto), { retraso: 0, soltar: 0.05 });
  assert.ok(c.pos.y < -5, 'cae al foso');
});

test('tiempo de coyote: se puede saltar 0,1 s después de dejar el borde, pero no 0,25 s', () => {
  const bien = cruzar(mundoHueco(4, 0), { retraso: 0.1 });
  assert.ok(bien.pos.x > 4 && bien.pos.y === 0, 'con 0,1 s pasa');
  const tarde = cruzar(mundoHueco(4, 0), { retraso: 0.25 });
  assert.ok(tarde.pos.y < -5, 'con 0,25 s cae');
});

test('salto guardado: pulsar justo antes de tocar el suelo salta al aterrizar', () => {
  const mundo = crearMundo({ altura: () => 0 });
  const c = crearCuerpo(0, 0, 0);
  situar(c, mundo, 0, 0);
  let segunda = false;
  const ev = simular(mundo, c, (c, t) => {
    // primer salto; segunda pulsación (una sola) cuando falta poco para aterrizar (cayendo y a menos de 0,5 m)
    if (t < 0.05) return { salto: true };
    if (!segunda && c.vel.y < 0 && c.pos.y < 0.5 && c.pos.y > 0) { segunda = true; return { salto: true }; }
    return { salto: false };
  }, 1.6);
  const saltos = ev.filter(e => e.ev === 'salto');
  assert.equal(saltos.length, 2, 'salta dos veces');
  const aterriza = ev.find(e => e.ev === 'aterriza');
  assert.ok(saltos[1].t - aterriza.t < 0.02, 'el segundo salto sale en cuanto toca el suelo');
});

test('paredes: 0,3 m se sube andando; 1,8 m saltando; 4 m saltando y agarrándose al borde; 6 m no', () => {
  for (const [alto, andando, saltando] of [[0.3, true, true], [1.8, false, true], [4, false, true], [6, false, false]]) {
    const mundo = crearMundo({ altura: x => x < 0 ? 0 : alto });
    const c = crearCuerpo(-6, 0, 0); situar(c, mundo, -6, 0);
    simular(mundo, c, () => ({ x: 1 }), 2);
    assert.equal(c.pos.x > 0.5, andando, `peldaño ${alto} m andando`);
    const c2 = crearCuerpo(-6, 0, 0); situar(c2, mundo, -6, 0);
    simular(mundo, c2, (c) => ({ x: 1, salto: c.pos.x > -1.2 && c.pos.x < 0 }), 3);
    assert.equal(c2.pos.x > 0.3 && Math.abs(c2.pos.y - alto) < 0.01, saltando, `pared de ${alto} m saltando (acaba en x=${c2.pos.x.toFixed(2)} y=${c2.pos.y.toFixed(2)})`);
  }
});

test('plataformas giradas: se aterriza encima, se choca de lado y la cabeza da en la de arriba', () => {
  const plat = { id: 'p', x: 6, z: 0, rot: Math.PI / 4, ancho: 3, fondo: 3, arriba: 2, abajo: 1.2, forma: 'caja' };
  const mundo = crearMundo({ altura: () => 0, plataformas: [plat] });
  // salto hacia ella desde 4 m
  const c = crearCuerpo(0, 0, 0); situar(c, mundo, 0, 0);
  simular(mundo, c, (c) => ({ x: c.pos.x < 5.6 ? 1 : 0, salto: c.pos.x > 2 && c.pos.x < 4 }), 3);
  assert.ok(Math.abs(c.pos.y - 2) < 0.01 && c.plataforma === plat, `encima de la plataforma (y=${c.pos.y.toFixed(2)})`);
  // andando por debajo choca (la plataforma está a 1,2 m y el personaje mide 1,75)
  const d = crearCuerpo(0, 0, 0); situar(d, mundo, 0, 0);
  simular(mundo, d, () => ({ x: 1 }), 2);
  assert.ok(d.pos.x < 6 - 1.5, 'no la atraviesa');
  // debajo de una plataforma alta, el salto choca con la cabeza
  const alta = { id: 'q', x: 0, z: 0, rot: 0, ancho: 4, fondo: 4, arriba: 3.5, abajo: 3, forma: 'caja' };
  const m2 = crearMundo({ altura: () => 0, plataformas: [alta] });
  const e = crearCuerpo(0, 0, 0); situar(e, m2, 0, 0);
  let maxY = 0;
  const ev = simular(m2, e, (c, t) => { maxY = Math.max(maxY, c.pos.y); return { salto: t < 0.5 }; }, 1.5);
  assert.ok(ev.some(x => x.ev === 'cabeza') && maxY <= 3 - AJUSTES.ALTO + 0.01, 'golpe de cabeza');
});

test('una cuesta suave se baja pegado al suelo; un cortado no (se cae y cuenta como caída)', () => {
  const rampa = crearMundo({ altura: x => x < 0 ? 0 : -x * 0.6 });     // 31°
  const c = crearCuerpo(-3, 0, 0); situar(c, rampa, -3, 0);
  let despegado = 0;
  simular(rampa, c, (c) => { if (!c.enSuelo) despegado++; return { x: 1, fin: c => c.pos.x > 10 }; }, 3);
  assert.ok(despegado < 3, `baja la rampa sin despegarse (${despegado} pasos en el aire)`);
  const cortado = crearMundo({ altura: x => x < 0 ? 0 : -x * 8 });    // 83°, 20 m de caída en 2,5 m
  const d = crearCuerpo(-3, 0, 0); situar(d, cortado, -3, 0);
  const ev = simular(cortado, d, () => ({ x: 1, fin: c => c.pos.y < -15 }), 4);
  assert.ok(ev.some(e => e.ev === 'vacio'), 'cae por el cortado y avisa');
});

test('las repisas atravesables se cruzan desde abajo y se pisan al caer encima', () => {
  const repisa = { id: 'r', x: 0, z: 0, rot: 0, ancho: 3, fondo: 3, arriba: 2.6, abajo: 2.25, forma: 'caja', atravesable: true };
  const mundo = crearMundo({ altura: () => 0, plataformas: [repisa] });
  const c = crearCuerpo(0, 0, 0); situar(c, mundo, 0, 0);
  const ev = simular(mundo, c, (c, t) => ({ salto: t < 0.6 }), 2);
  assert.ok(!ev.some(e => e.ev === 'cabeza'), 'no da con la cabeza');
  assert.ok(Math.abs(c.pos.y - 2.6) < 0.01 && c.plataforma === repisa, `acaba de pie encima (y=${c.pos.y.toFixed(2)})`);
});

test('caer al agua o al vacío avisa', () => {
  const agua = { id: 'a', x: 5, z: 0, rot: 0, ancho: 6, largo: 6, nivel: -1 };
  const mundo = crearMundo({ altura: x => x < 2 ? 0 : -3, aguas: [agua] });
  const c = crearCuerpo(0, 0, 0); situar(c, mundo, 0, 0);
  const ev = simular(mundo, c, () => ({ x: 1, fin: c => c.pos.y < -2 }), 3);
  assert.ok(ev.some(e => e.ev === 'agua'), 'agua');
  const m2 = mundoHueco(10, 0);
  const d = crearCuerpo(-3, 0, 0); situar(d, m2, -3, 0);
  const ev2 = simular(m2, d, () => ({ x: 1, fin: c => c.pos.y < -10 }), 3);
  assert.ok(ev2.some(e => e.ev === 'vacio'), 'vacío');
});
