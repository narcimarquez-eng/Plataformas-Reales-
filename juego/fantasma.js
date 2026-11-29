// Fantasma del récord: se graba la partida (10 muestras por segundo) y, en la siguiente, una copia translúcida del
// personaje corre a la vez que el jugador. Sin three.js ni DOM.
//   datos guardados: { v: 1, paso: 0.1, tiempo, personaje, m: [x, y, z, rumbo, vx, vy, vz, modo, salto] × n }
const MODOS = ['suelo', 'aire', 'desliza', 'pared', 'colgado', 'nado', 'tirolina'];
const SALTOS = [null, 'normal', 'largo', 'voltereta', 'doble', 'pared', 'agua', 'rebote'];
const N = 9;   // números por muestra
const r2 = v => Math.round(v * 100) / 100;

export class Grabador {
  constructor(paso = 0.1) { this.paso = paso; this.t = 0; this.sig = 0; this.m = []; }
  // c: cuerpo de la física; t: tiempo de la partida
  grabar(c, t) {
    if (t < this.sig) return;
    this.sig = t + this.paso;
    this.m.push(r2(c.pos.x), r2(c.pos.y), r2(c.pos.z), r2(c.rumbo), r2(c.vel.x), r2(c.vel.y), r2(c.vel.z),
      Math.max(0, MODOS.indexOf(c.modo)) + (c.planeando ? 10 : 0) + (c.agachado ? 20 : 0), Math.max(0, SALTOS.indexOf(c.salto)));
  }
  datos(tiempo, personaje) { return { v: 1, paso: this.paso, tiempo: r2(tiempo), personaje, m: this.m }; }
}

// Estado del fantasma en el tiempo t (interpolado), con la forma de un cuerpo para Personaje.actualizar()
export function estadoFantasma(f, t) {
  const n = f.m.length / N;
  if (!n) return null;
  const u = Math.min(n - 1, Math.max(0, t / f.paso)), i = Math.min(n - 2, Math.floor(u)), k = n > 1 ? u - i : 0;
  const a = i * N, b = Math.min(n - 1, i + 1) * N, M = f.m;
  const lerp = j => M[a + j] + (M[b + j] - M[a + j]) * k;
  let dr = M[b + 3] - M[a + 3]; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
  const cod = M[a + 7], modo = MODOS[cod % 10] || 'suelo';
  return {
    pos: { x: lerp(0), y: lerp(1), z: lerp(2) }, vel: { x: lerp(4), y: lerp(5), z: lerp(6) }, rumbo: M[a + 3] + dr * k,
    modo, enSuelo: modo === 'suelo' || modo === 'desliza', planeando: cod % 20 >= 10, agachado: cod >= 20,
    salto: SALTOS[M[a + 8]] || null, tTrepar: 0, terminado: t > f.tiempo
  };
}
