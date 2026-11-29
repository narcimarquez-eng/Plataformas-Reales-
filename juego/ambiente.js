// Ambiente con vida alrededor de la cámara, según el bioma: motas de polen (prado), hojas que caen (otoño), arena que
// arrastra el viento (desierto), copos de nieve (nieve) y pavesas que suben (volcán). Son puntos en una caja que va con
// la cámara (al salir por un lado, vuelven por el otro): cuesta muy poco, también en el móvil.
import * as THREE from 'three';

const TIPOS = {
  templado: { n: 260, color: '#fff2b0', tam: 0.09, caida: -0.05, viento: [0.25, 0.08], vaiven: 0.35, brillo: true },
  otono: { n: 140, color: '#d9792f', color2: '#a8432a', tam: 0.32, caida: 0.9, viento: [0.6, 0.2], vaiven: 1.2, brillo: false },
  desierto: { n: 320, color: '#f1d7a5', tam: 0.07, caida: 0.15, viento: [3.2, 0.6], vaiven: 0.2, brillo: false },
  nevado: { n: 420, color: '#ffffff', tam: 0.13, caida: 1.1, viento: [0.5, 0.2], vaiven: 0.5, brillo: false },
  volcanico: { n: 220, color: '#ff8a3a', color2: '#ffd06a', tam: 0.11, caida: -0.8, viento: [0.3, 0.1], vaiven: 0.6, brillo: true }
};
const CAJA = 36, ALTO = 18;

function texturaPunto(hoja) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  if (hoja) {   // hoja: una elipse con nervio
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(16, 16, 13, 7, 0.6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(6, 22); g.lineTo(26, 10); g.stroke();
  } else {
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Ambiente {
  constructor(scene, movil) { this.scene = scene; this.movil = movil; this.puntos = null; this.t = 0; }
  // Cambia al bioma de la fase
  poner(bioma) {
    if (this.puntos) { this.scene.remove(this.puntos); this.puntos.geometry.dispose(); this.puntos.material.dispose(); this.puntos = null; }
    const T = TIPOS[bioma]; if (!T) return;
    this.T = T;
    const n = Math.round(T.n * (this.movil ? 0.45 : 1));
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), fase = new Float32Array(n);
    const c1 = new THREE.Color(T.color), c2 = new THREE.Color(T.color2 || T.color), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * CAJA; pos[i * 3 + 1] = Math.random() * ALTO - 3; pos[i * 3 + 2] = (Math.random() - 0.5) * CAJA;
      c.copy(c1).lerp(c2, Math.random()); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      fase[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.fase = fase; this.base = new THREE.Vector3();
    const mat = new THREE.PointsMaterial({ size: T.tam, map: texturaPunto(bioma === 'otono'), vertexColors: true, transparent: true,
      depthWrite: false, sizeAttenuation: true, opacity: 0.9, blending: T.brillo ? THREE.AdditiveBlending : THREE.NormalBlending, fog: true });
    this.puntos = new THREE.Points(geo, mat);
    this.puntos.frustumCulled = false; this.puntos.renderOrder = 4; this.porColocar = true;
    this.scene.add(this.puntos);
  }
  // Cada fotograma: se mueven y se recolocan en la caja que rodea la cámara
  actualizar(dt, camara) {
    if (!this.puntos) return;
    this.t += dt;
    const T = this.T, p = this.puntos.geometry.attributes.position, a = p.array, cam = camara.position;
    const hx = CAJA / 2, n = p.count;
    if (this.porColocar) { for (let i = 0; i < n; i++) { a[i * 3] += cam.x; a[i * 3 + 1] += cam.y; a[i * 3 + 2] += cam.z; } this.porColocar = false; }
    for (let i = 0; i < n; i++) {
      const k = i * 3, f = this.fase[i];
      a[k] += (T.viento[0] + Math.sin(this.t * 0.9 + f) * T.vaiven) * dt;
      a[k + 2] += (T.viento[1] + Math.cos(this.t * 0.7 + f * 1.3) * T.vaiven) * dt;
      a[k + 1] -= (T.caida + Math.sin(this.t * 1.3 + f) * T.vaiven * 0.3) * dt;
      // envolver alrededor de la cámara
      let dx = a[k] - cam.x, dz = a[k + 2] - cam.z, dy = a[k + 1] - cam.y;
      if (dx > hx) a[k] -= CAJA; else if (dx < -hx) a[k] += CAJA;
      if (dz > hx) a[k + 2] -= CAJA; else if (dz < -hx) a[k + 2] += CAJA;
      if (dy < -6) a[k + 1] += ALTO; else if (dy > ALTO - 6) a[k + 1] -= ALTO;
    }
    p.needsUpdate = true;
  }
  set visible(v) { if (this.puntos) this.puntos.visible = v; }
}
