// Guía del camino: por dónde sigue la ruta (esc.juego.ruta) desde lo que ya se ha recorrido.
// No apunta a la meta en línea recta (cruzaría abismos y montañas): apunta a un punto de la ruta ADELANTE metros por
// delante del avance, y cuenta los metros que quedan por la ruta. «Avance» = el punto del eje más lejano al que se
// ha llegado (a menos de 7 m en planta y 5 m en altura); si se sale de la ruta (un desvío a por una gema), la flecha
// señala de vuelta al camino. Sin three.js ni DOM: se prueba en Node.
const ADELANTE = 18;

export class Guia {
  constructor(ruta) {
    this.ruta = ruta || []; this.i = 0; this.tParado = 0; this.mejor = 0;
  }
  reiniciar(pos) { this.i = 0; this.mejor = 0; this.tParado = 0; if (pos) this._buscar(pos, true); }
  _buscar(p, todo) {
    const R = this.ruta; if (!R.length) return;
    let mejor = -1, md = Infinity;
    const desde = todo ? 0 : Math.max(0, this.i - 30), hasta = todo ? R.length : Math.min(R.length, this.i + 60);
    for (let k = desde; k < hasta; k++) {
      const q = R[k], d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d > 7 || (q.y != null && Math.abs(q.y - p.y) > 5)) continue;
      if (d < md - 0.5 || (Math.abs(d - md) <= 0.5 && k > mejor)) { md = d; mejor = k; }
    }
    if (mejor >= 0) this.i = todo ? mejor : Math.max(this.i - 2, mejor);   // (no retrocede por un tropiezo)
  }
  // Devuelve { objetivo: {x,z}, restante (m), parado (s sin avanzar) }
  actualizar(pos, dt) {
    const R = this.ruta; if (!R.length) return null;
    this._buscar(pos, false);
    if (this.i > this.mejor + 1) { this.mejor = this.i; this.tParado = 0; } else this.tParado += dt;
    const q = R[Math.min(R.length - 1, this.i + ADELANTE)];
    return { objetivo: { x: q.x, z: q.z }, restante: Math.max(0, R[R.length - 1].s - R[this.i].s), parado: this.tParado };
  }
}
