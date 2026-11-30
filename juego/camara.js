import { arribaEn } from './fisica.js';

// Cámara en tercera persona para plataformas:
//   - gira con el ratón, el dedo o el stick derecho; si no se toca, se va poniendo poco a poco detrás de la carrera
//   - en el aire no sube y baja con cada salto (mira a la altura del último suelo) salvo que se suba o se caiga mucho,
//     así se ve bien dónde se va a caer
//   - mira un poco por delante del personaje
//   - no atraviesa el terreno ni las plataformas: se acerca si hay algo entre ella y el personaje
const lerpAng = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const suave = (k, dt) => 1 - Math.exp(-k * dt);

export class CamaraTercera {
  constructor(camara, mundo) {
    this.cam = camara; this.mundo = mundo;
    this.yaw = 0; this.pitch = 0.36; this.dist = 7.5; this.distReal = 7.5;
    this.foco = null; this.focoY = 0; this.tManual = 9;
    this.sacudida = 0;
  }
  // Sacudida corta (caída fuerte, golpe): f ≈ metros de desplazamiento máximo; se apaga en ~0,3 s
  sacudir(f) { this.sacudida = Math.max(this.sacudida, f); }
  // Pone la cámara detrás del personaje (al empezar y al reaparecer)
  colocar(cuerpo) {
    this.yaw = cuerpo.rumbo + Math.PI; this.pitch = 0.36; this.tManual = 9;
    this.foco = { x: cuerpo.pos.x, y: cuerpo.pos.y, z: cuerpo.pos.z }; this.focoY = cuerpo.pos.y;
    this.distReal = this.dist;
    this.actualizar(1, cuerpo, { camara: { x: 0, y: 0 } });
  }
  // Dirección en el mundo de una entrada {x: derecha, y: adelante} vista desde la cámara
  direccion(mover) {
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = -fz, rz = fx;
    return { x: rx * mover.x + fx * mover.y, z: rz * mover.x + fz * mover.y };
  }
  actualizar(dt, c, entrada) {
    const p = c.pos, v = c.vel;
    // 1. Giro del jugador y seguimiento automático
    if (entrada.camara.x || entrada.camara.y) this.tManual = 0; else this.tManual += dt;
    this.yaw += entrada.camara.x;
    this.pitch = Math.min(1.15, Math.max(-0.1, this.pitch + entrada.camara.y));
    const vh = Math.hypot(v.x, v.z);
    if (this.tManual > 1.0 && vh > 2) {
      const detras = Math.atan2(-v.x, -v.z);
      // no da la vuelta si se corre hacia la cámara
      const hacia = -(Math.sin(this.yaw) * v.x + Math.cos(this.yaw) * v.z) / vh;
      if (hacia > -0.3) this.yaw = lerpAng(this.yaw, detras, suave(0.9 * Math.min(1, vh / 8), dt));
      this.pitch += (0.36 - this.pitch) * suave(0.5, dt);
    }
    // 2. Altura del foco: la del último suelo mientras salta
    const objetivoY = c.enSuelo ? p.y : (p.y > c.ySuelo + 2.6 || p.y < c.ySuelo - 1.2 ? p.y : c.ySuelo);
    this.focoY += (objetivoY - this.focoY) * suave(c.enSuelo ? 8 : 3.5, dt);
    // 3. Foco un poco por delante
    const fx = p.x + v.x * 0.22, fz = p.z + v.z * 0.22;
    if (!this.foco) this.foco = { x: fx, y: this.focoY, z: fz };
    this.foco.x += (fx - this.foco.x) * suave(10, dt);
    this.foco.z += (fz - this.foco.z) * suave(10, dt);
    this.foco.y = this.focoY;
    const ojo = { x: this.foco.x, y: this.foco.y + 1.5, z: this.foco.z };
    // 4. Choque con el terreno y las plataformas a lo largo del brazo
    const cp = Math.cos(this.pitch);
    const dir = { x: Math.sin(this.yaw) * cp, y: Math.sin(this.pitch), z: Math.cos(this.yaw) * cp };
    const libre = this._libre(ojo, dir, this.dist);
    if (libre < this.distReal) this.distReal = libre; else this.distReal += (libre - this.distReal) * suave(2.5, dt);
    const d = this.distReal;
    this.cam.position.set(ojo.x + dir.x * d, ojo.y + dir.y * d, ojo.z + dir.z * d);
    // si está muy cerca, mira más a la cabeza
    this.cam.lookAt(ojo.x, ojo.y + (d < 3 ? 0.2 : 0), ojo.z);
    if (this.sacudida > 0.002) {
      const s = this.sacudida;
      this.cam.position.x += (Math.random() - 0.5) * s; this.cam.position.y += (Math.random() - 0.5) * s; this.cam.position.z += (Math.random() - 0.5) * s;
      this.sacudida *= Math.exp(-12 * dt);
    } else this.sacudida = 0;
  }
  // Distancia libre desde «o» en la dirección «dir» (hasta «max»)
  _libre(o, dir, max) {
    const m = this.mundo, PASO = 0.25, HOLGURA = 0.45;
    for (let t = 0.6; t <= max; t += PASO) {
      const x = o.x + dir.x * t, y = o.y + dir.y * t, z = o.z + dir.z * t;
      if (m.altura(x, z) + HOLGURA > y) return Math.max(1.2, t - PASO);
      for (const pl of m.cerca(x, z)) {
        // (rampas, escaleras y tejados a dos aguas: su altura en ese punto, no la más alta)
        if (y > pl.abajo - 0.3 && y < arribaEn(pl, x, z) + 0.3 && m.dentro(pl, x, z, 0.3)) return Math.max(1.2, t - PASO);
      }
    }
    return max;
  }
}
