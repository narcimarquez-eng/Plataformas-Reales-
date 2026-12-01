// Pruebas del circuito: cada una se monta en un «plató» (un estanque entre una plataforma de salida y otra de llegada)
// con piezas de la física (plataformas fijas, que se mueven, animadas, trampolines, cintas, balancines) y riesgos que
// empujan (brazo barredor, sacos, bolas, muros que se mueven). La dificultad (0–1) cambia medidas, velocidades y
// trampas. Cada prueba da también el camino del bot (saltos con el formato de esc.juego.saltos) para comprobar que se
// pasa. Sin three.js ni DOM.
//
// Plató: { id, x, z (centro del estanque), tx, tz (hacia dónde se avanza), largo, ancho, y (altura de salida y llegada),
//          nivel (del agua), liquido }. Coordenadas de la prueba: u a lo largo (−largo/2 en la salida, +largo/2 en la
//          llegada) y v de lado.
import { AJUSTES as A } from './fisica.js';

const TAU = Math.PI * 2;
function azar(semilla) { let s = semilla >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const hashTexto = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const lerp = (a, b, f) => a + (b - a) * f;

// Lo que se monta para un plató
function marco(pl) {
  const fx = pl.tx, fz = pl.tz, rx = -fz, rz = fx, rot = Math.atan2(fx, fz);
  const en = (u, v) => ({ x: pl.x + fx * u + rx * v, z: pl.z + fz * u + rz * v });
  return { fx, fz, rx, rz, rot, en, L: pl.largo, W: pl.ancho, y: pl.y, fondoY: pl.nivel - 2 };
}

// ======================================================================================================================
// Catálogo. construir(plató, d, rng, M) → { plataformas, riesgos, puertas, camino: [saltos], ritmo }
// ======================================================================================================================
export const PRUEBAS = {
  // ---------------- Agua y equilibrio ----------------
  piedras: {
    nombre: 'Piedras traidoras', familia: 'agua', texto: 'Unas aguantan, otras se hunden: no te quedes quieto.',
    construir(pl, d, r, M) {
      const filas = Math.max(5, Math.floor((M.L - 2) / 3)), sep = (M.L - 2) / filas, carriles = 3, plat = [], camino = [];
      let carril = 1, ant = { u: -M.L / 2 - 1, v: 0, y: M.y };
      for (let k = 0; k < filas; k++) {
        const u = -M.L / 2 + 1.5 + sep * (k + 0.5) - sep / 2;
        // el camino bueno cambia de carril a veces
        if (k > 0 && r() < 0.5) carril = Math.max(0, Math.min(carriles - 1, carril + (r() < 0.5 ? -1 : 1)));
        for (let c = 0; c < carriles; c++) {
          const v = (c - 1) * 3, buena = c === carril, falsa = !buena && r() < 0.35 + d * 0.5;
          const q = M.en(u, v);
          plat.push(piedra(`${pl.id}:p${k}${c}`, q, M, buena ? (d > 0.5 ? 'hunde' : 'firme') : falsa ? 'falsa' : 'hunde', d));
          if (buena) { camino.push(salto(M, ant, { u, v, y: M.y }, 'prueba')); ant = { u, v, y: M.y }; }
        }
      }
      camino.push(salto(M, ant, { u: M.L / 2 + 1, v: 0, y: M.y }, 'prueba'));
      return { plataformas: plat, camino };
    }
  },
  rodillos: {
    nombre: 'Troncos locos', familia: 'agua', texto: 'Los troncos giran y te arrastran: salta de uno a otro sin pararte.',
    construir(pl, d, r, M) {
      const n = Math.max(3, Math.floor(M.L / (3.6 - d * 0.6))), sep = M.L / (n + 1), plat = [], camino = [];
      let ant = { u: -M.L / 2 - 1, v: 0, y: M.y };
      for (let k = 0; k < n; k++) {
        const u = -M.L / 2 + sep * (k + 1), q = M.en(u, 0), sentido = k % 2 ? 1 : -1, vel = (1.4 + 2.4 * d) * sentido;
        plat.push({ id: `${pl.id}:t${k}`, x: q.x, z: q.z, rot: M.rot, ancho: M.W * 0.8, fondo: 1.1 - d * 0.25, arriba: M.y - 0.1, abajo: M.fondoY, forma: 'caja', estilo: 'rodillo',
          arrastre: { x: M.fx * vel, z: M.fz * vel }, noEmpuja: true, giraVel: vel / 0.55 });
        camino.push(salto(M, ant, { u, v: 0, y: M.y - 0.1 }, 'prueba')); ant = { u, v: 0, y: M.y - 0.1 };
      }
      camino.push(salto(M, ant, { u: M.L / 2 + 1, v: 0, y: M.y }, 'prueba'));
      return { plataformas: plat, camino };
    }
  },
  setas: {
    nombre: 'Setas saltarinas', familia: 'agua', texto: 'Rebota de seta en seta. Pulsa saltar al tocarlas para subir más.',
    construir(pl, d, r, M) {
      const n = Math.max(3, Math.floor(M.L / (5.2 + d * 1.2))), sep = M.L / (n + 1), plat = [], camino = [];
      let ant = { u: -M.L / 2 - 1, v: 0, y: M.y };
      for (let k = 0; k < n; k++) {
        const u = -M.L / 2 + sep * (k + 1), v = (r() - 0.5) * (1 + d * 3), q = M.en(u, v), alto = M.y - 0.6 + r() * 0.8;
        const radio = lerp(1.3, 0.8, d);
        plat.push({ id: `${pl.id}:s${k}`, x: q.x, z: q.z, rot: 0, ancho: radio * 2, fondo: radio * 2, arriba: alto, abajo: M.fondoY, forma: 'elipse', estilo: 'seta', impulso: 5.5 + d * 2 });
        // (el salto que sale de una seta lo da su rebote: «impulso»; el primero, desde el andén, es normal)
        const sl = salto(M, ant, { u, v, y: alto }, 'seta'); if (k > 0) sl.impulso = true; camino.push(sl); ant = { u, v, y: alto };
      }
      const fin = salto(M, ant, { u: M.L / 2 + 1, v: 0, y: M.y }, 'seta'); fin.impulso = true; camino.push(fin);
      return { plataformas: plat, camino };
    }
  },
  balancin: {
    nombre: 'Balancines', familia: 'agua', texto: 'Se inclinan hacia donde pisas: cruza deprisa por el centro.',
    construir(pl, d, r, M) {
      const n = Math.max(2, Math.floor(M.L / 8)), sep = M.L / n, plat = [], camino = [];
      let ant = { u: -M.L / 2 - 1, v: 0, y: M.y };
      for (let k = 0; k < n; k++) {
        const u = -M.L / 2 + sep * (k + 0.5), q = M.en(u, 0), largo = sep - 2.2 - d * 0.6;
        const b = { id: `${pl.id}:b${k}`, x: q.x, z: q.z, rot: M.rot, ancho: lerp(2.4, 1.4, d), fondo: largo, arriba: M.y - 0.2, abajo: M.y - 0.6, forma: 'caja', estilo: 'balancin', inclina: 0.0001, w: 0, sensible: 0.5 + d * 0.8, noEmpuja: true };
        b.anim = (p, t, dt) => {
          // el peso del jugador lo inclina hacia su lado; si no hay nadie, vuelve despacio a plano
          let par = -p.inclina * 1.2 - p.w * 0.8;
          if (p.pisada && p.pisadaEn) { const lz = (p.pisadaEn.x - p.x) * p.s + (p.pisadaEn.z - p.z) * p.c; par += lz / (p.fondo / 2) * 2.2 * p.sensible; }
          p.w += par * dt; p.inclina = Math.max(-0.42, Math.min(0.42, p.inclina + p.w * dt)) || 0.0001;
        };
        plat.push(b);
        camino.push(salto(M, ant, { u: u - largo / 2 + 0.8, v: 0, y: M.y - 0.2 }, 'prueba'));
        camino.push(salto(M, { u: u - largo / 2 + 0.8, v: 0, y: M.y - 0.2 }, { u: u + largo / 2 - 0.8, v: 0, y: M.y - 0.2 }, 'andar'));
        ant = { u: u + largo / 2 - 0.8, v: 0, y: M.y - 0.2 };
      }
      camino.push(salto(M, ant, { u: M.L / 2 + 1, v: 0, y: M.y }, 'prueba'));
      return { plataformas: plat, camino };
    }
  },
  // ---------------- Cosas que te tiran ----------------
  barredora: {
    nombre: 'Brazo barredor', familia: 'empujon', texto: 'Un brazo gira sobre la plataforma: sáltalo cuando llegue.',
    construir(pl, d, r, M) {
      const R = Math.min(M.W / 2 - 0.5, M.L / 2 - 4), centro = M.en(0, 0), periodo = lerp(5, 2.6, d), sentido = r() < 0.5 ? 1 : -1;
      const plat = [
        { id: `${pl.id}:disco`, x: centro.x, z: centro.z, rot: 0, ancho: R * 2, fondo: R * 2, arriba: M.y, abajo: M.fondoY, forma: 'elipse', estilo: 'disco' },
        pasarela(`${pl.id}:e`, M, -M.L / 2 - 0.5, -R + 0.5, 0, 2.2), pasarela(`${pl.id}:s`, M, R - 0.5, M.L / 2 + 0.5, 0, 2.2)
      ];
      if (d > 0.55) {   // el disco también gira
        const vg = (0.25 + d * 0.3) * -sentido;
        plat[0].anim = (p, t) => { p.rot = t * vg; };
      }
      const brazos = d > 0.75 ? 2 : 1, riesgos = [];
      for (let k = 0; k < brazos; k++) {
        const fase = k / brazos;
        riesgos.push(riesgo(`${pl.id}:brazo${k}`, 'barra', centro, R + 0.3, { largo: R + 0.2, radio: 0.32, sentido },
          t => ({ visible: true, activo: true, x: centro.x, y: M.y + 0.55, z: centro.z, giro: sentido * TAU * (t / periodo + fase) })));
      }
      return { plataformas: plat, riesgos, camino: [salto(M, { u: -M.L / 2 - 1, v: 0, y: M.y }, { u: M.L / 2 + 1, v: 0, y: M.y }, 'andar')] };
    }
  },
  sacos: {
    nombre: 'Sacos colgantes', familia: 'empujon', texto: 'Cruza la pasarela entre los sacos que se balancean.',
    construir(pl, d, r, M) {
      const n = Math.max(3, Math.floor(M.L / (6 - d * 2))), sep = M.L / (n + 1), plat = [pasarela(`${pl.id}:p`, M, -M.L / 2 - 0.5, M.L / 2 + 0.5, 0, lerp(2.2, 1.4, d))], riesgos = [];
      for (let k = 0; k < n; k++) {
        const u = -M.L / 2 + sep * (k + 1), q = M.en(u, 0), periodo = lerp(3.4, 2.2, d) * (0.85 + r() * 0.3), fase = r();
        const piv = { x: q.x, y: M.y + 5.2, z: q.z }, largo = 4.3, plano = [M.rx, 0, M.rz], amp = 0.75;
        riesgos.push(riesgo(`${pl.id}:saco${k}`, 'pendulo', q, largo + 1, { pivote: piv, largo, amplitud: amp, periodo, fase, plano, radio: 0.62 },
          t => { const th = amp * Math.sin(TAU * (t / periodo + fase)); return { visible: true, activo: true, x: piv.x + plano[0] * largo * Math.sin(th), y: piv.y - largo * Math.cos(th), z: piv.z + plano[2] * largo * Math.sin(th), giro: th }; }));
      }
      return { plataformas: plat, riesgos, camino: [salto(M, { u: -M.L / 2 - 1, v: 0, y: M.y }, { u: M.L / 2 + 1, v: 0, y: M.y }, 'andar')] };
    }
  },
  bolas: {
    nombre: 'Bolas cuesta abajo', familia: 'empujon', texto: 'Sube la rampa esquivando las bolas gigantes y salta abajo al final.',
    construir(pl, d, r, M) {
      // rampa de la salida hasta 5 m antes del final, meseta arriba y, al final, se salta abajo a la llegada
      const sube = 2.4 + d * 1.2, ancho = M.W - 2, uR = M.L / 2 - 5, cR = M.en((-M.L / 2 + uR) / 2, 0);
      const rampa = { id: `${pl.id}:rampa`, x: cR.x, z: cR.z, rot: M.rot, ancho, fondo: uR + M.L / 2, abajo: M.y, arriba: M.y + sube, forma: 'caja', rampa: true, estilo: 'rampa' };
      const cM = M.en(uR + 2.5, 0);
      const meseta = { id: `${pl.id}:arriba`, x: cM.x, z: cM.z, rot: M.rot, ancho, fondo: 5, abajo: M.fondoY, arriba: M.y + sube, forma: 'caja', estilo: 'deck' };
      const carriles = 3, riesgos = [], radio = lerp(0.8, 0.95, d), vel = lerp(5, 7.5, d);
      for (let k = 0; k < carriles + Math.round(d); k++) {
        const v = ((k % carriles) - 1) * (ancho / 3), a = M.en(uR, v), b = M.en(-M.L / 2 - 1, v);
        const largo = Math.hypot(b.x - a.x, b.z - a.z), periodo = largo / vel + lerp(3.4, 2.2, d) + r(), fase = r();
        const puntos = [{ x: a.x, y: M.y + sube, z: a.z }, { x: b.x, y: M.y, z: b.z }];
        riesgos.push(riesgo(`${pl.id}:bola${k}`, 'rodante', M.en(-5, v), M.L / 2 + 2, { puntos, largo, radio, vel, periodo, fase },
          t => { const dd = vel * (((t / periodo + fase) % 1 + 1) % 1) * periodo; if (dd > largo) return { visible: false, activo: false, x: a.x, y: M.y + sube + radio, z: a.z, giro: 0 }; const f = dd / largo; return { visible: true, activo: true, x: a.x + (b.x - a.x) * f, y: M.y + sube * (1 - f) + radio, z: a.z + (b.z - a.z) * f, giro: dd / radio }; }));
      }
      const camino = [salto(M, { u: -M.L / 2 - 1, v: 0, y: M.y }, { u: uR + 4, v: 0, y: M.y + sube }, 'andar'),
        salto(M, { u: uR + 4, v: 0, y: M.y + sube }, { u: M.L / 2 + 1.5, v: 0, y: M.y }, 'prueba')];
      return { plataformas: [rampa, meseta], riesgos, camino, sube };
    }
  },
  pistones: {
    nombre: 'Pistones', familia: 'empujon', texto: 'Los bloques salen de los lados y te echan al agua.',
    construir(pl, d, r, M) {
      const ancho = lerp(2.4, 1.6, d), plat = [pasarela(`${pl.id}:p`, M, -M.L / 2 - 0.5, M.L / 2 + 0.5, 0, ancho)];
      const n = Math.max(3, Math.floor(M.L / 6.2)), sep = M.L / (n + 1), riesgos = [];
      for (let k = 0; k < n; k++) {
        const u = -M.L / 2 + sep * (k + 1), lado = k % 2 ? 1 : -1, periodo = lerp(3.6, 2.6, d), fase = (k * 0.28 + r() * 0.08) % 1, fondo = 1.4;
        const fuera = M.en(u, lado * (ancho / 2 + 1.4)), dentro = M.en(u, lado * (ancho / 2 - 0.9));
        riesgos.push(riesgo(`${pl.id}:piston${k}`, 'muro', M.en(u, 0), 4, { ancho: 2.4, fondo, alto: 1.4, rot: M.rot, empuje: { x: -M.rx * lado * 7, z: -M.rz * lado * 7 } },
          t => { const f = 0.5 - 0.5 * Math.cos(TAU * (t / periodo + fase)); return { visible: true, activo: true, x: lerp(fuera.x, dentro.x, f), y: M.y, z: lerp(fuera.z, dentro.z, f), giro: 0, f }; }));
      }
      return { plataformas: plat, riesgos, camino: [salto(M, { u: -M.L / 2 - 1, v: 0, y: M.y }, { u: M.L / 2 + 1, v: 0, y: M.y }, 'andar')] };
    }
  },
  // ---------------- Puertas y laberintos ----------------
  puertas: {
    nombre: 'Muro de puertas', familia: 'puertas', texto: 'Solo una puerta de cada muro se abre. Las otras te echan al agua.',
    construir(pl, d, r, M) {
      const muros = Math.max(2, Math.min(4, Math.floor(M.L / 8))), sep = M.L / muros, n = d > 0.5 ? 4 : 3, plat = [], puertas = [], camino = [];
      let ant = { u: -M.L / 2 - 1, v: 0, y: M.y };
      for (let k = 0; k < muros; k++) {
        const u = -M.L / 2 + sep * (k + 0.5), buena = Math.floor(r() * n), anchoP = Math.min(2.4, (M.W - 1) / n);
        // un andén delante del muro (para elegir puerta) y la puerta en su borde
        const anden = M.en(u - 1.2, 0);
        plat.push({ id: `${pl.id}:a${k}`, x: anden.x, z: anden.z, rot: M.rot, ancho: M.W - 1, fondo: 2.6, arriba: M.y, abajo: M.fondoY, forma: 'caja', estilo: 'deck' });
        for (let j = 0; j < n; j++) {
          const v = (j - (n - 1) / 2) * anchoP, q = M.en(u + 0.35, v);
          const p = { id: `${pl.id}:puerta${k}${j}`, x: q.x, z: q.z, rot: M.rot, ancho: anchoP - 0.2, fondo: 0.3, arriba: M.y + 2.6, abajo: M.y, forma: 'caja', estilo: 'puerta', buena: j === buena, abierta: false, noEmpuja: true };
          p.anim = puertaAnim; plat.push(p); puertas.push(p);
        }
        // detrás de la buena, una pasarela hasta el siguiente andén
        const vb = (buena - (n - 1) / 2) * anchoP, hasta = k < muros - 1 ? u + sep - 2.5 : M.L / 2 + 0.5, mid = M.en((u + 0.6 + hasta) / 2, vb);
        plat.push({ id: `${pl.id}:d${k}`, x: mid.x, z: mid.z, rot: M.rot, ancho: anchoP - 0.3, fondo: hasta - u - 0.6, arriba: M.y, abajo: M.fondoY, forma: 'caja', estilo: 'deck' });
        camino.push(salto(M, ant, { u: u - 1, v: vb, y: M.y }, 'prueba'));
        camino.push(salto(M, { u: u - 1, v: vb, y: M.y }, { u: u + 1.6, v: vb, y: M.y }, 'andar'));
        ant = { u: u + 1.6, v: vb, y: M.y };
      }
      camino.push(salto(M, ant, { u: M.L / 2 + 1, v: 0, y: M.y }, 'prueba'));
      return { plataformas: plat, puertas, camino };
    }
  },
  laberinto: {
    nombre: 'Laberinto móvil', familia: 'puertas', texto: 'Las paredes se mueven: cuela por el hueco cuando pase por delante.',
    construir(pl, d, r, M) {
      const suelo = { id: `${pl.id}:suelo`, ...M.en(0, 0), rot: M.rot, ancho: M.W - 1, fondo: M.L + 1, arriba: M.y, abajo: M.fondoY, forma: 'caja', estilo: 'deck' };
      const n = Math.max(3, Math.floor(M.L / 6.5)), sep = M.L / (n + 1), riesgos = [], hueco = lerp(4.2, 2.8, d), Wm = M.W - 1;
      for (let k = 0; k < n; k++) {
        const u = -M.L / 2 + sep * (k + 1), periodo = lerp(7, 4.8, d) * (0.9 + r() * 0.2), fase = r(), amp = (Wm - hueco) / 2;
        // una pared de lado a lado con un hueco que va y viene: dos tramos que se mueven juntos
        for (const lado of [-1, 1]) {
          const largoTramo = Wm;
          riesgos.push(riesgo(`${pl.id}:pared${k}${lado}`, 'muro', M.en(u, 0), Wm, { ancho: largoTramo, fondo: 0.6, alto: 4, rot: M.rot, empuje: { x: -M.fx * 6, z: -M.fz * 6 } },
            t => { const c = amp * Math.sin(TAU * (t / periodo + fase)), v = c + lado * (hueco / 2 + largoTramo / 2), q = M.en(u, v); return { visible: true, activo: true, x: q.x, y: M.y, z: q.z, giro: 0, hueco: c }; }));
        }
      }
      return { plataformas: [suelo], riesgos, camino: [salto(M, { u: -M.L / 2 - 1, v: 0, y: M.y }, { u: M.L / 2 + 1, v: 0, y: M.y }, 'andar')] };
    }
  },
  // ---------------- Ritmo y velocidad ----------------
  cintas: {
    nombre: 'Cintas en contra', familia: 'ritmo', texto: 'Las cintas tiran hacia atrás: corre y salta los huecos.',
    construir(pl, d, r, M) {
      const n = Math.max(2, Math.floor(M.L / 8)), hueco = lerp(1.6, 2.8, d), largo = (M.L - hueco * (n - 1)) / n, plat = [], camino = [], vel = lerp(2.2, 4.4, d);
      let ant = { u: -M.L / 2 - 1, v: 0, y: M.y };
      for (let k = 0; k < n; k++) {
        const u0 = -M.L / 2 + k * (largo + hueco), q = M.en(u0 + largo / 2, 0);
        plat.push({ id: `${pl.id}:c${k}`, x: q.x, z: q.z, rot: M.rot, ancho: 2.6, fondo: largo, arriba: M.y, abajo: M.fondoY, forma: 'caja', estilo: 'cinta', arrastre: { x: -M.fx * vel, z: -M.fz * vel }, noEmpuja: true, velCinta: vel });
        camino.push(salto(M, ant, { u: u0 + 0.8, v: 0, y: M.y }, 'prueba'));
        // obstáculos para saltar encima de la cinta
        if (d > 0.3 && largo > 6) {
          const uo = u0 + largo / 2, qo = M.en(uo, 0);
          plat.push({ id: `${pl.id}:o${k}`, x: qo.x, z: qo.z, rot: M.rot, ancho: 2.4, fondo: 0.6, arriba: M.y + 0.7, abajo: M.y, forma: 'caja', estilo: 'caja' });
          camino.push(salto(M, { u: u0 + 0.8, v: 0, y: M.y }, { u: uo - 1.7, v: 0, y: M.y }, 'andar'));
          camino.push(salto(M, { u: uo - 1.7, v: 0, y: M.y }, { u: uo + 1.7, v: 0, y: M.y }, 'obstaculo'));
          camino.push(salto(M, { u: uo + 1.7, v: 0, y: M.y }, { u: u0 + largo - 0.6, v: 0, y: M.y }, 'andar'));
        } else camino.push(salto(M, { u: u0 + 0.8, v: 0, y: M.y }, { u: u0 + largo - 0.6, v: 0, y: M.y }, 'andar'));
        ant = { u: u0 + largo - 0.6, v: 0, y: M.y };
      }
      camino.push(salto(M, ant, { u: M.L / 2 + 1, v: 0, y: M.y }, 'prueba'));
      return { plataformas: plat, camino };
    }
  },
  ritmo: {
    nombre: 'Plataformas al ritmo', familia: 'ritmo', texto: 'Se encienden una tras otra, como una ola: salta al compás.',
    construir(pl, d, r, M) {
      // una ola: cada plataforma se enciende «paso» s después que la anterior y está encendida «on» s (con solape)
      const n = Math.max(4, Math.floor(M.L / 3.4)), sep = M.L / (n + 1), paso = lerp(1.15, 0.95, d), on = lerp(2.7, 2.3, d), periodo = on + lerp(1.6, 1.2, d);
      const plat = [], camino = [];
      const encendida = (k, t) => { const f = (((t - k * paso) / periodo) % 1 + 1) % 1; return f * periodo < on; };
      let ant = { u: -M.L / 2 - 1, v: 0, y: M.y };
      for (let k = 0; k < n; k++) {
        const u = -M.L / 2 + sep * (k + 1), v = (k % 2 ? 1 : -1) * (0.4 + d * 0.7), q = M.en(u, v);
        const p = { id: `${pl.id}:r${k}`, x: q.x, z: q.z, rot: M.rot, ancho: 2, fondo: 2, arriba: M.y, abajo: M.y - 0.5, forma: 'caja', estilo: 'ritmo', k, periodo, paso, on };
        p.anim = (pp, t) => { const f = (((t - pp.k * pp.paso) / pp.periodo) % 1 + 1) % 1 * pp.periodo; pp.oculta = f >= pp.on; pp.aviso = f >= pp.on - 0.45 && f < pp.on; };
        plat.push(p);
        const sl = salto(M, ant, { u, v, y: M.y }, 'prueba');
        // buen momento: la de destino estará encendida al llegar y un rato después
        sl.listo = t => encendida(k, t + 0.6) && encendida(k, t + 1.05) && (k === 0 || encendida(k - 1, t + 0.15));
        camino.push(sl); ant = { u, v, y: M.y };
      }
      const fin = salto(M, ant, { u: M.L / 2 + 1, v: 0, y: M.y }, 'prueba'); fin.listo = t => encendida(n - 1, t + 0.2);
      camino.push(fin);
      return { plataformas: plat, camino };
    }
  },
  // ---------------- Cuevas y pasos estrechos ----------------
  cueva: {
    nombre: 'Cueva', familia: 'cueva', texto: 'Un túnel de roca con el techo bajo: salta los agujeros sin darte en la cabeza.',
    construir(pl, d, r, M) {
      // techo a 2,3–2,6 m: el salto apenas sube (se da con la cabeza), así que los agujeros son cortos
      return pasillo(pl, M, r, { ancho: lerp(1.7, 1.3, d), alto: 3, techo: lerp(2.6, 2.3, d), amp: Math.min(M.W / 2 - 2, 1.5 + d * 1.2),
        huecos: (k) => (r() < 0.55 + d * 0.35 ? lerp(0.8, 1.3, d) : 0) });
    }
  },
  estrecho: {
    nombre: 'Paso estrecho', familia: 'cueva', texto: 'Una grieta entre paredes de roca por la que casi no cabes: escalones y huecos.',
    construir(pl, d, r, M) {
      return pasillo(pl, M, r, { ancho: lerp(1.15, 0.95, d), alto: 4.2, techo: null, amp: Math.min(M.W / 2 - 2, 1.8 + d * 1.2),
        huecos: (k) => (r() < 0.45 + d * 0.4 ? lerp(1.1, 2.0, d) : 0), escalon: () => (r() - 0.5) * 0.8 });
    }
  },
};
export const NOMBRES_PRUEBA = Object.keys(PRUEBAS);

// Pasillo de roca en zigzag sobre el estanque (cuevas y pasos estrechos): tramos rectos entre puntos (u, v), cada uno
// con su suelo (partido por los huecos), sus dos paredes y, en la cueva, su techo. Da las piezas y el camino del bot.
//   ancho: del pasillo · alto: de las paredes · techo: altura del techo sobre el suelo (o null) · huecos(k, largo):
//   largo del hueco del tramo k (0: sin hueco) · escalon(k): subida del suelo del tramo k (que se sube andando)
const preciso = sl => Object.assign(sl, { preciso: true });
function pasillo(pl, M, r, { ancho, alto, techo, amp, huecos, escalon }) {
  // (entrada y salida rectas, 3 m a lo largo del eje; en medio, el zigzag)
  const u0 = -M.L / 2 + 2, u1 = M.L / 2 - 2, m = Math.max(2, Math.round((u1 - u0) / 6.5)), pts = [{ u: -M.L / 2 - 1, v: 0 }];
  for (let k = 0; k <= m; k++) pts.push({ u: u0 + k * (u1 - u0) / m, v: k === 0 || k === m ? 0 : (k % 2 ? 1 : -1) * amp * (0.6 + 0.4 * r()) });
  pts.push({ u: M.L / 2 + 1, v: 0 });
  const n = pts.length - 1;
  const plat = [], camino = [];
  let yAnt = M.y, ant = { u: pts[0].u, v: pts[0].v, y: M.y };
  for (let k = 0; k < n; k++) {
    const a = pts[k], b = pts[k + 1], du = b.u - a.u, dv = b.v - a.v, Ls = Math.hypot(du, dv), tu = du / Ls, tv = dv / Ls;
    const w = { x: M.fx * tu + M.rx * tv, z: M.fz * tu + M.rz * tv }, rot = Math.atan2(w.x, w.z);
    const y = k === 0 || k === n - 1 ? M.y : yAnt + (escalon ? escalon(k) : 0);
    const en = (s, lat) => M.en(a.u + tu * s - tv * lat, a.v + tv * s + tu * lat);
    const caja = (id, s0, s1, lat, an, arriba, abajo, estilo, extra) => { const q = en((s0 + s1) / 2, lat); return { id: `${pl.id}:${id}${k}`, x: q.x, z: q.z, rot, ancho: an, fondo: s1 - s0, arriba, abajo, forma: 'caja', estilo, ...extra }; };
    // suelo (en las esquinas se alarga medio ancho, para que no queden picos), con su hueco en medio
    const hueco = k > 0 && k < n - 1 && huecos ? huecos(k, Ls) : 0, s0 = k === 0 ? 0 : -ancho / 2, s1 = k === n - 1 ? Ls : Ls + ancho / 2;
    const at = (s, yy) => ({ u: a.u + tu * s, v: a.v + tv * s, y: yy });
    if (hueco > 0) {
      const h0 = Ls / 2 - hueco / 2, h1 = Ls / 2 + hueco / 2;
      plat.push(caja('suelo', s0, h0, 0, ancho, y, M.fondoY, 'roca'), caja('suelob', h1, s1, 0, ancho, y, M.fondoY, 'roca'));
      camino.push(preciso(salto(M, ant, at(Math.max(0, h0 - 0.4), y), 'andar')), salto(M, at(Math.max(0, h0 - 0.4), y), at(h1 + 0.5, y), 'prueba'));
      ant = at(h1 + 0.5, y);
    } else plat.push(caja('suelo', s0, s1, 0, ancho, y, M.fondoY, 'roca'));
    // paredes (sin alargar: en la esquina de dentro se meterían en el tramo siguiente)
    // (recortadas medio metro en cada recodo, que no se metan en el pasillo del tramo de al lado)
    const giro = (i) => { const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1]; return Math.abs(Math.atan2(p2.v - p1.v, p2.u - p1.u) - Math.atan2(p1.v - p0.v, p1.u - p0.u)); };
    const recorte = (i) => (ancho / 2 + 0.7) * Math.tan(giro(i) / 2) + 0.25;
    const r0 = k === 0 ? 0 : recorte(k), r1 = k === n - 1 ? Ls : Ls - recorte(k + 1);
    for (const lado of [-1, 1]) plat.push(caja(`pared${lado > 0 ? 'i' : 'd'}`, r0, r1, lado * (ancho / 2 + 0.35), 0.7, y + alto, M.fondoY, 'roca'));
    if (techo) plat.push(caja('techo', -0.3, Ls + 0.3, 0, ancho + 1.4, y + techo + 0.9, y + techo, 'techo', { techo: true }));
    const fin = at(k === n - 1 ? Ls : Ls, y);
    camino.push(preciso(salto(M, ant, fin, 'andar'))); ant = fin; yAnt = y;
  }
  // a la llegada
  camino.push(salto(M, ant, { u: M.L / 2 + 1, v: 0, y: M.y }, 'andar'));
  return { plataformas: plat, camino };
}

// --- piezas ---
function piedra(id, q, M, tipo, d) {
  const p = { id, x: q.x, z: q.z, rot: 0, ancho: 1.8, fondo: 1.8, arriba: M.y, abajo: M.fondoY, forma: 'elipse', estilo: 'piedra-prueba', tipo, y0: M.y, hundido: 0, tPis: 0, noEmpuja: true };
  // firme: no se hunde; hunde: al pisarla, a los «aguanta» s empieza a hundirse y vuelve al rato; falsa: se hunde ya
  const aguanta = tipo === 'falsa' ? 0.12 : lerp(1.6, 0.9, d);
  p.anim = (pp, t, dt) => {
    if (pp.tipo === 'firme') return;
    if (pp.pisada) pp.tPis += dt; else if (pp.hundido <= 0) pp.tPis = Math.max(0, pp.tPis - dt);
    if (pp.tPis > aguanta) pp.hundido = Math.min(2.5, pp.hundido + dt * 2.2);
    else if (!pp.pisada && pp.hundido > 0) pp.hundido = Math.max(0, pp.hundido - dt * 0.8);
    if (!pp.pisada && pp.hundido >= 2.5) pp.tPis = 0;
    pp.arriba = pp.y0 - pp.hundido; pp.tiembla = pp.tPis > 0 && pp.hundido === 0;
  };
  return p;
}
function pasarela(id, M, u0, u1, v, ancho) {
  const q = M.en((u0 + u1) / 2, v);
  return { id, x: q.x, z: q.z, rot: M.rot, ancho, fondo: u1 - u0, arriba: M.y, abajo: M.fondoY, forma: 'caja', estilo: 'tablas' };
}
function puertaAnim(p, t, dt, mundo) {
  // la buena se abre al acercarse; las de pega no (y el juego te echa hacia atrás al tocarlas)
  const j = mundo.jugador;
  if (p.buena && !p.abierta && j && Math.hypot(j.x - p.x, j.z - p.z) < Math.max(1.3, p.ancho / 2 + 0.5) && j.y < p.arriba) p.abierta = true;
  p.atravesable = p.abierta;
  p.apertura = Math.min(1, (p.apertura || 0) + (p.abierta ? dt * 3 : 0));
}
function riesgo(id, clase, c, alcance, p, estado) { return { id, clase, cx: c.x, cz: c.z, alcance, p, estado, vivo: true, c: 1, sn: 0, prueba: true }; }
// un tramo del camino del bot, con el formato de esc.juego.saltos (desde y hasta en coordenadas del mundo)
function salto(M, a, b, tipo) {
  const pa = M.en(a.u, a.v), pb = M.en(b.u, b.v);
  return { tipo, desde: { x: pa.x, y: a.y, z: pa.z }, hasta: { x: pb.x, y: b.y, z: pb.z }, distancia: Math.hypot(pb.x - pa.x, pb.z - pa.z), subida: b.y - a.y };
}

// ======================================================================================================================
// Montar las pruebas de una fase: platós (de Mundos- o de laboratorio) → piezas para el mundo de colisión, riesgos y
// el camino del bot. elegir: lista de nombres (si no, por la semilla, sin repetir seguidas y de familias variadas).
// ======================================================================================================================
export function montarPruebas(platos, d, semilla, elegir) {
  const r = azar(hashTexto('pruebas:' + semilla)), lista = [];
  // sin repetir en la fase (hay 14 y una fase tiene como mucho 10): una baraja
  const baraja = NOMBRES_PRUEBA.slice();
  for (let i = baraja.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [baraja[i], baraja[j]] = [baraja[j], baraja[i]]; }
  // (en cada fase, al menos una cueva o paso estrecho; con 8 platós o más, las dos)
  const cuevas = baraja.filter(n => PRUEBAS[n].familia === 'cueva'), quiere = platos.length >= 8 ? 2 : 1;
  const enMano = baraja.slice(0, platos.length).filter(n => PRUEBAS[n].familia === 'cueva').length;
  for (let k = enMano; k < quiere; k++) {
    const c = cuevas.find(n => baraja.indexOf(n) >= platos.length);
    if (!c) break;
    // (se cambia por una de la mano que no sea otra cueva, en un sitio al azar)
    let j = Math.floor(r() * platos.length);
    while (PRUEBAS[baraja[j]].familia === 'cueva') j = (j + 1) % platos.length;
    const i = baraja.indexOf(c); [baraja[i], baraja[j]] = [baraja[j], baraja[i]];
  }
  platos.forEach((pl, k) => {
    const nombre = (elegir && elegir[k % elegir.length]) || baraja[k % baraja.length];
    const M = marco(pl), def = PRUEBAS[nombre];
    const res = def.construir(pl, d, azar(hashTexto(pl.id + ':' + nombre) ^ semilla), M);
    lista.push({ plato: pl, nombre, titulo: def.nombre, texto: def.texto, familia: def.familia, orden: k + 1, ...res });
  });
  return lista;
}

// Puertas de pega: al tocarlas, te echan hacia atrás (al agua)
export function tocarPuertas(pruebas, c) {
  for (const pr of pruebas) for (const p of pr.puertas || []) {
    if (p.buena || p.abierta) continue;
    const dx = c.pos.x - p.x, dz = c.pos.z - p.z, lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c;
    if (Math.abs(lx) < p.ancho / 2 + A.RADIO && Math.abs(lz) < p.fondo / 2 + A.RADIO + 0.05 && c.pos.y < p.arriba && c.pos.y + A.ALTO > p.abajo) {
      p.tocada = 1;
      const lado = Math.sign(lz) || -1;   // hacia el lado por el que se llega (atrás)
      return { dx: p.s * lado, dz: p.c * lado, puerta: p };
    }
  }
  return null;
}

// ======================================================================================================================
// Laboratorio: platós seguidos en línea recta delante de un punto (la salida de una fase), flotando por encima del
// terreno, con sus andenes de salida y llegada y su agua. Para probar las pruebas antes de que Mundos- haga los suyos.
// altura(x, z): la del terreno. Devuelve { platos, plataformas (andenes), aguas, inicio, meta }.
// ======================================================================================================================
export function laboratorio(altura, desde, rumbo, n, opts = {}) {
  const tx = Math.sin(rumbo), tz = Math.cos(rumbo), largo = opts.largo || 30, ancho = opts.ancho || 14, anden = 6, hueco = 8, final = 12;
  const total = anden + n * largo + (n - 1) * hueco + final;
  let ymax = -Infinity;
  for (let s = 0; s <= total; s += 2) for (const v of [-ancho / 2, 0, ancho / 2]) ymax = Math.max(ymax, altura(desde.x + tx * s - tz * v, desde.z + tz * s + tx * v));
  const y = ymax + 6, rot = Math.atan2(tx, tz), platos = [], plataformas = [], aguas = [];
  const deck = (id, s0, s1) => { const sm = (s0 + s1) / 2; plataformas.push({ id, x: desde.x + tx * sm, z: desde.z + tz * sm, rot, ancho, fondo: s1 - s0, arriba: y, abajo: y - 3, forma: 'caja', estilo: 'anden' }); };
  deck('lab:anden0', 0, anden);
  let s = anden;
  for (let k = 0; k < n; k++) {
    const c = s + largo / 2, x = desde.x + tx * c, z = desde.z + tz * c;
    platos.push({ id: `lab${k}`, x, z, tx, tz, largo, ancho, y, nivel: y - 1.2, liquido: opts.liquido || 'agua', laboratorio: true,
      salida: { x: desde.x + tx * (s - 1.5), y, z: desde.z + tz * (s - 1.5) }, llegada: { x: desde.x + tx * (s + largo + 1.5), y, z: desde.z + tz * (s + largo + 1.5) } });
    aguas.push({ id: `lab:agua${k}`, x, z, rot, ancho: ancho + 4, largo: largo + 1, nivel: y - 1.2, nadable: false, lava: opts.liquido === 'lava' });
    s += largo;
    deck(`lab:anden${k + 1}`, s, s + (k < n - 1 ? hueco : final));
    s += k < n - 1 ? hueco : final;
  }
  return { platos, plataformas, aguas, inicio: { x: desde.x + tx * 2, z: desde.z + tz * 2, y, rumbo }, meta: { x: desde.x + tx * (total - 2), z: desde.z + tz * (total - 2), y }, y, rot, total, tx, tz };
}
