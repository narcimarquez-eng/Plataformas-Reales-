// Efectos pequeños que dan respuesta a lo que pasa: polvo al saltar y al aterrizar (del color del suelo de cada mundo),
// destellos al coger monedas y gemas, y confeti en los puntos de control. Son ráfagas de puntos que se reutilizan
// (una docena como mucho a la vez): cuestan muy poco, también en el móvil.
import * as THREE from 'three';

const POLVO = { templado: '#d8c7a0', otono: '#c49a6c', desierto: '#efd8a6', nevado: '#ffffff', volcanico: '#8a7a70' };
const N_MAX = 28, RAFAGAS = 12;

function texturaRedonda() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Efectos {
  constructor(scene, movil) {
    this.scene = scene; this.movil = movil; this.bioma = 'templado';
    const mapa = texturaRedonda();
    this.rafagas = [];
    for (let i = 0; i < RAFAGAS; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_MAX * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N_MAX * 3), 3));
      const mat = new THREE.PointsMaterial({ size: 0.3, map: mapa, transparent: true, depthWrite: false, vertexColors: true, sizeAttenuation: true });
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 2;
      scene.add(pts);
      this.rafagas.push({ pts, vel: new Float32Array(N_MAX * 3), n: 0, vida: 0, dur: 1, grav: 0, freno: 0 });
    }
    this.sig = 0;
  }
  poner(bioma) { this.bioma = bioma; }
  _rafaga(x, y, z, n, { colores, vel, sube = 0, grav = 0, freno = 2, dur = 0.6, tam = 0.3, brillo = false, anillo = false }) {
    const r = this.rafagas[this.sig]; this.sig = (this.sig + 1) % RAFAGAS;
    n = Math.min(N_MAX, Math.round(n * (this.movil ? 0.7 : 1)));
    const pos = r.pts.geometry.attributes.position.array, col = r.pts.geometry.attributes.color.array, c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = anillo ? (i / n) * Math.PI * 2 + Math.random() * 0.3 : Math.random() * Math.PI * 2;
      const v = vel * (anillo ? 0.75 + Math.random() * 0.5 : Math.random());
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      r.vel[i * 3] = Math.cos(a) * v; r.vel[i * 3 + 2] = Math.sin(a) * v; r.vel[i * 3 + 1] = sube * (0.5 + Math.random());
      c.set(colores[i % colores.length]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    r.pts.geometry.setDrawRange(0, n);
    r.pts.geometry.attributes.position.needsUpdate = true; r.pts.geometry.attributes.color.needsUpdate = true;
    r.pts.material.size = tam; r.pts.material.blending = brillo ? THREE.AdditiveBlending : THREE.NormalBlending;
    r.pts.material.opacity = 1; r.pts.visible = true;
    Object.assign(r, { n, vida: dur, dur, grav, freno });
  }
  // polvo en los pies: f de 0 (paso) a 1 (caída fuerte)
  polvo(x, y, z, f = 0.5) {
    if (this.bioma === 'volcanico' && Math.random() < 0.5) f *= 0.8;
    this._rafaga(x, y + 0.08, z, 8 + 14 * f, { colores: [POLVO[this.bioma] || POLVO.templado], vel: 1.4 + 2.6 * f, sube: 0.4 + 0.8 * f, grav: -0.6, freno: 3.2, dur: 0.45 + 0.35 * f, tam: 0.35 + 0.35 * f, anillo: true });
  }
  chapuzon(x, y, z) { this._rafaga(x, y, z, 24, { colores: ['#ffffff', '#cfe8ff'], vel: 2.2, sube: 4.2, grav: 11, freno: 1, dur: 0.8, tam: 0.22 }); }
  moneda(x, y, z) { this._rafaga(x, y, z, 12, { colores: ['#fff3a0', '#ffd34d', '#ffffff'], vel: 2.6, sube: 2.4, grav: 5, freno: 2, dur: 0.55, tam: 0.22, brillo: true }); }
  gema(x, y, z) { this._rafaga(x, y, z, 26, { colores: ['#9ff3ff', '#ff9cf3', '#ffffff', '#b6a2ff'], vel: 3.6, sube: 3.5, grav: 3, freno: 1.5, dur: 1.0, tam: 0.3, brillo: true }); }
  confeti(x, y, z) { this._rafaga(x, y + 2.5, z, 28, { colores: ['#ff5d5d', '#ffd34d', '#5dd39e', '#5db7ff', '#c77dff'], vel: 4, sube: 4.5, grav: 7, freno: 0.8, dur: 1.4, tam: 0.26 }); }
  actualizar(dt) {
    for (const r of this.rafagas) {
      if (!r.pts.visible) continue;
      r.vida -= dt;
      if (r.vida <= 0) { r.pts.visible = false; continue; }
      const pos = r.pts.geometry.attributes.position.array, k = Math.exp(-r.freno * dt);
      for (let i = 0; i < r.n; i++) {
        r.vel[i * 3] *= k; r.vel[i * 3 + 2] *= k; r.vel[i * 3 + 1] = r.vel[i * 3 + 1] * k - r.grav * dt;
        pos[i * 3] += r.vel[i * 3] * dt; pos[i * 3 + 1] += r.vel[i * 3 + 1] * dt; pos[i * 3 + 2] += r.vel[i * 3 + 2] * dt;
      }
      r.pts.geometry.attributes.position.needsUpdate = true;
      const f = r.vida / r.dur; r.pts.material.opacity = Math.min(1, f * 1.8);
    }
  }
}
