// Peligros y enemigos: el choque con cada clase (con Escenario.estadoPeligro, la función con la que los dibuja Mundos-)
// y lo que pasa en una partida: empujón, rebote sobre un bicho (y se va) y vuelta al punto de control con pinchos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { contacto } from '../juego/peligros.js';
import { Partida } from '../juego/nivel.js';
import { FASES, opcionesFase } from '../juego/fases.js';
const E = createRequire(import.meta.url)('../js/escenario-core.js');

const pz = el => ({ clase: el.props.clase, p: el.props, el, vivo: true, c: 1, sn: 0, estado: t => E.estadoPeligro(el, t) });
const en = (x, y, z) => ({ x, y, z });

test('patrulla: de lado empuja, cayendo encima es un pisotón, lejos nada', () => {
  const el = { x: 0, z: 0, props: { clase: 'patrulla', suelo: 0, alto: 0.8, radio: 0.6, movimiento: { eje: [1, 0, 0], amplitud: 3, periodo: 2 * Math.PI * 3 / 2, fase: 0 } } };
  const b = pz(el), e = b.estado(0);
  assert.ok(Math.abs(e.x) < 1e-9 && Math.abs(e.y - 0.4) < 1e-9, 'a t = 0, en el centro');
  assert.equal(contacto(b, e, en(0.7, 0, 0), 0).tipo, 'golpe');
  assert.equal(contacto(b, e, en(0.3, 0.6, 0), -5).tipo, 'pisoton');
  assert.equal(contacto(b, e, en(0.3, 0.9, 0), -5), null, 'por encima, aún no la toca');
  assert.equal(contacto(b, e, en(3, 0, 0), 0), null);
  // un cuarto de periodo después está a «amplitud» m
  const e2 = b.estado(el.props.movimiento.periodo / 4);
  assert.ok(Math.abs(e2.x - 3) < 1e-6);
  b.vivo = false; assert.equal(contacto(b, e, en(0.7, 0, 0), 0), null, 'ya quitado');
});

test('rodante, péndulo, pinchos y llamarada', () => {
  const ro = pz({ x: 5, z: 0, props: { clase: 'rodante', suelo: 0, puntos: [{ x: 0, y: 5, z: 0 }, { x: 10, y: 0, z: 0 }], largo: Math.hypot(10, 5), radio: 0.5, vel: 5, periodo: 5, fase: 0 } });
  const er = ro.estado(1);   // ha rodado 5 m
  assert.ok(er.visible && Math.abs(er.x - 5 * 10 / Math.hypot(10, 5)) < 1e-6);
  assert.equal(contacto(ro, er, en(er.x, er.y - 0.5, 0), 0).tipo, 'golpe');
  assert.equal(contacto(ro, er, en(er.x, er.y + 0.8, 0), 3), null, 'saltándola');
  assert.equal(ro.estado(4.5).visible, false, 'al final del recorrido no está (hueco)');

  // el tronco de un paso: cilindro a lo ancho de la ruta (aquí la ruta va por x; el tronco, a lo largo de z)
  const tr = pz({ x: 5, z: 0, props: { clase: 'rodante', suelo: 0, puntos: [{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }], largo: 10, radio: 0.45, vel: 4, periodo: 4, fase: 0, ancho: 4, paso: { variante: 'puente', ancho: 3, tx: 1, tz: 0 } } });
  const et = tr.estado(1);   // a 4 m
  assert.equal(contacto(tr, et, en(4.2, 0, 1.6), 0).tipo, 'golpe', 'en un lado del tronco también da');
  assert.equal(contacto(tr, et, en(4.2, 0, 2.8), 0), null, 'fuera de su largo');
  assert.equal(contacto(tr, et, en(4.2, 1.2, 0), -2), null, 'saltándolo');

  const pe = pz({ x: 0, z: 0, props: { clase: 'pendulo', suelo: 0, pivote: { x: 0, y: 6, z: 0 }, largo: 5, amplitud: 1, periodo: 3, fase: 0, plano: [1, 0, 0], radio: 0.55 } });
  const ep = pe.estado(0);
  assert.ok(Math.abs(ep.y - 1) < 1e-9, 'abajo del todo a t = 0');
  assert.equal(contacto(pe, ep, en(0, 0, 0), 0).tipo, 'golpe');
  assert.ok(contacto(pe, pe.estado(0.75), en(0, 0, 0), 0) === null, 'en lo alto del vaivén deja pasar');

  const pi = pz({ x: 0, z: 0, props: { clase: 'pinchos', suelo: 2, ancho: 3, fondo: 1.2, alto: 0.6, ciclo: { periodo: 4, fuera: 0.5, fase: 0 } } });
  assert.equal(contacto(pi, pi.estado(0.5), en(0.5, 2, 0.3), 0).tipo, 'quema');
  assert.equal(contacto(pi, pi.estado(2.5), en(0.5, 2, 0.3), 0), null, 'escondidos');
  assert.equal(contacto(pi, pi.estado(0.5), en(0.5, 3, 0.3), 0), null, 'por encima');
  assert.equal(contacto(pi, pi.estado(0.5), en(0.5, 2, 1.5), 0), null, 'al lado');

  const ll = pz({ x: 0, z: 0, props: { clase: 'llamarada', suelo: 0, radio: 1, alto: 3, ciclo: { periodo: 3, fuera: 0.4, fase: 0 } } });
  assert.equal(contacto(ll, ll.estado(0.2), en(0.5, 0, 0), 0).tipo, 'quema');
  assert.equal(contacto(ll, ll.estado(2), en(0.5, 0, 0), 0), null);
});

test('en una partida: pinchos al punto de control; las patrullas ya no son peligros, son enemigos', () => {
  const f = FASES.find(x => x.id === 'desierto-2');
  const esc = E.crear({ ...opcionesFase(f), pruebas: false }), ev = [];   // (sin el circuito: los peligros de Mundos-)
  const p = new Partida(E, esc, { habilidades: f.mundo.habilidades, alEvento: (t, d) => ev.push(t) });
  assert.ok(!p.peligros.some(q => q.clase === 'patrulla'), 'patrullas fuera de los peligros');
  assert.ok(p.enemigos.bichos.length > 0, 'y dentro de los enemigos');
  const pinchos = p.peligros.find(q => q.clase === 'pinchos');
  assert.ok(pinchos, 'desierto-2 tiene pinchos');
  const c = p.cuerpo, nada = { x: 0, z: 0, salto: false, saltoPulsado: false };
  let t = p.mundo.t; while (!pinchos.estado(t).activo) t += 0.05;
  p.mundo.t = t - 1 / 120;
  c.pos.x = pinchos.el.x; c.pos.z = pinchos.el.z; c.pos.y = pinchos.p.suelo; c.vel.y = 0; c.tGolpe = 0;
  p.paso(nada, 1 / 120);
  assert.ok(ev.includes('quema') && ev.includes('reaparece'), 'pinchos → punto de control');
});
