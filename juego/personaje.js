// Personaje: un aldeano de Armaduras-glb (preparado con tools/preparar-personajes.mjs) con sus animaciones.
//   quieto / andar / correr se mezclan según la velocidad, con el ritmo ajustado para que los pies no patinen tanto
//   el salto se parte en despegue, aire y aterrizaje (el clip «jump» del estudio lo trae todo junto)
//   voltereta y doble salto: la vuelta del clip «backflip»; nadar: «swim»; agachado y deslizándose: «crouch»
//   planear, colgarse de un borde o de la tirolina y pegarse a la pared: la pose del aire retocada por código
//   la caída larga es la pose del aire con un vaivén de brazos hecho por código
//   «victory» al llegar a la meta
// Lleva además una sombra redonda bajo los pies (ayuda a calcular dónde se cae, también sin sombras reales).
import * as THREE from 'three';

const suave = (k, dt) => 1 - Math.exp(-k * dt);

export class Personaje {
  constructor(scene) {
    this.scene = scene;
    this.raiz = new THREE.Group(); this.raiz.name = 'personaje';
    scene.add(this.raiz);
    this.sombra = crearSombra(); scene.add(this.sombra);
    this.pesos = {}; this.acciones = {}; this.listo = false;
    this.tAterriza = 0; this.victoria = false; this.t = 0;
  }

  async cargar(loader, ruta) {
    const gltf = await loader.loadAsync(ruta);
    if (this.modelo) { this.raiz.remove(this.modelo); this.mezclador.stopAllAction(); }
    const m = gltf.scene;
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
    // los pies en y = 0
    const caja = new THREE.Box3().setFromObject(m);
    m.position.y -= caja.min.y;
    this.altura = caja.max.y - caja.min.y;
    this.modelo = m; this.raiz.add(m);
    this.huesos = {};
    m.traverse(o => { if (o.name) this.huesos[o.name] = o; });
    this.mezclador = new THREE.AnimationMixer(m);
    const clips = {};
    for (const c of gltf.animations) clips[c.name] = c;
    // el salto y la voltereta sin la subida de la pelvis (la altura la pone la física); se deja el agacharse
    for (const n of ['jump', 'backflip']) {
      if (!clips[n]) continue;
      const j = clips[n].clone();
      for (const tr of j.tracks) if (/Pelvis\.position$/.test(tr.name)) for (let i = 1; i < tr.values.length; i += 3) tr.values[i] = Math.min(tr.values[i], 0.02);
      clips[n] = j;
    }
    this.acciones = {}; this.duracion = {};
    // pausadas: las que se ponen en un momento concreto del clip (salto, voltereta, agachado deslizándose)
    const PAUSADAS = ['jump', 'backflip'];
    for (const n of ['idle', 'walk', 'run', 'jump', 'victory', 'backflip', 'crouch', 'swim']) {
      if (!clips[n]) continue;
      const a = this.mezclador.clipAction(clips[n]);
      a.play(); a.setEffectiveWeight(0);
      if (PAUSADAS.includes(n)) a.paused = true;
      this.acciones[n] = a; this.pesos[n] = 0; this.duracion[n] = clips[n].duration;
    }
    this.duracionSalto = this.duracion.jump || 1;
    this.pesos.idle = 1;
    if (this.fantasma) this._volverFantasma();
    this.listo = true;
    return this;
  }

  // Copia translúcida para el «fantasma» del récord (sin sombras)
  // color: tinte (azul el del récord; verde el de «ver cómo se pasa»)
  hacerFantasma(color = '#9fd3ff', opacidad = 0.35) { this.fantasma = true; this.colorFantasma = color; this.opacidadFantasma = opacidad; this.sombra.visible = false; if (this.modelo) this._volverFantasma(); }
  _volverFantasma() {
    this.modelo.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = false;
      const pasar = m => { const c = m.clone(); c.transparent = true; c.opacity = this.opacidadFantasma; c.depthWrite = false; if (c.color) c.color.lerp(new THREE.Color(this.colorFantasma), 0.5); return c; };
      o.material = Array.isArray(o.material) ? o.material.map(pasar) : pasar(o.material);
    });
  }

  aterriza(vy) { this.tAterriza = vy < -9 ? 0.3 : 0.2; }
  celebrar() { this.victoria = true; }
  reiniciar() { this.victoria = false; this.tAterriza = 0; }

  // c: cuerpo de la física; sueloY: altura del suelo bajo el personaje (para la sombra)
  actualizar(dt, c, sueloY, V_SALTO) {
    this.t += dt;
    this.raiz.position.set(c.pos.x, c.pos.y, c.pos.z);
    // girar hacia donde va, sin saltos bruscos
    let d = c.rumbo - this.raiz.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.raiz.rotation.y += d * suave(c.enSuelo || c.modo === 'pared' || c.modo === 'colgado' ? 14 : 7, dt);
    // sombra redonda en el suelo
    const alto = Math.max(0, c.pos.y - sueloY);
    this.sombra.position.set(c.pos.x, sueloY + 0.06, c.pos.z);
    const k = Math.max(0.35, 1 - alto / 10);
    this.sombra.scale.setScalar(k);
    this.sombra.material.opacity = 0.5 * k;
    if (!this.listo) return;

    // tiempo desde el último salto (para la voltereta y el doble salto)
    if (c.salto !== this.saltoAnt) { this.saltoAnt = c.salto; this.tSalto = 0; } else this.tSalto = (this.tSalto || 0) + dt;
    // pesos objetivo
    const s = Math.hypot(c.vel.x, c.vel.z), A = this.acciones, obj = {};
    for (const n in A) obj[n] = 0;
    const ponTiempo = (n, u) => { if (A[n]) A[n].time = u * this.duracion[n]; };
    const pose = { brazosArriba: 0, abrirBrazos: 0, inclinar: 0 };
    let rapido = 10;
    if (this.victoria && A.victory) obj.victory = 1;
    else if (c.modo === 'nado' && A.swim) { obj.swim = 1; A.swim.timeScale = 0.5 + s / 3.5; }
    else if (c.modo === 'escalera') {
      // trepando: la pose del aire con los brazos arriba, alternando brazos y piernas al ritmo de la subida
      obj.jump = 1; ponTiempo('jump', 0.45); pose.brazosArriba = 0.8; rapido = 16;
      this.tTrepa = (this.tTrepa || 0) + Math.abs(c.vel.y) * dt * 2.2;
    }
    else if (c.modo === 'tirolina' || c.modo === 'colgado') {
      // colgado de las manos: la pose del aire (brazos arriba), más estirada
      obj.jump = 1; ponTiempo('jump', 0.5); pose.brazosArriba = 1; rapido = 16;
      if (c.modo === 'colgado' && c.tTrepar > 0) ponTiempo('jump', 0.8);
    } else if (c.modo === 'desliza' && A.crouch) { obj.crouch = 1; A.crouch.timeScale = 0; A.crouch.time = 0.3 * this.duracion.crouch; pose.inclinar = -0.25; rapido = 14; }
    else if (!c.enSuelo) {
      rapido = 18;
      if ((c.salto === 'voltereta' || c.salto === 'doble') && A.backflip) {
        // la vuelta del clip «backflip» (del 25 % al 78 %), en lo que dura el vuelo
        obj.backflip = 1; ponTiempo('backflip', 0.25 + 0.53 * Math.min(1, this.tSalto / (c.salto === 'doble' ? 0.6 : 1.0)));
      } else {
        obj.jump = 1;
        // 0,28 → 0,5 del clip subiendo; en lo alto y cayendo, la pose del aire (brazos arriba)
        const u = c.vel.y > 0 ? 0.28 + 0.22 * (1 - Math.min(1, c.vel.y / V_SALTO)) : 0.5 + Math.min(0.06, -c.vel.y / 200);
        ponTiempo('jump', u);
        if (c.planeando) { pose.abrirBrazos = 1; pose.inclinar = 0.35; }
        if (c.salto === 'largo') pose.inclinar = 0.6;          // en plancha
        if (c.salto === 'impulso') { pose.inclinar = 0.75; pose.abrirBrazos = 0.5; }   // lanzado hacia delante
        if (c.modo === 'pared') { ponTiempo('jump', 0.45); pose.brazosArriba = 0.6; }
      }
    } else if (this.tAterriza > 0 && s < 4.5) {
      // aterrizaje: el final del clip de salto (rodillas dobladas) y vuelta a la carrera
      rapido = 18;
      this.tAterriza -= dt;
      const f = Math.max(0, this.tAterriza / 0.25);
      obj.jump = f; obj.idle = 1 - f;
      ponTiempo('jump', 0.78 + 0.2 * (1 - f));
    } else if (c.agachado && A.crouch) {
      // agachado: el paso sigiloso, parado en su postura si no se mueve
      this.tAterriza = 0; obj.crouch = 1; A.crouch.timeScale = s < 0.3 ? 0 : Math.min(1.4, s / 2);
    } else {
      this.tAterriza = 0;
      obj.idle = Math.max(0, 1 - s / 1.2);
      obj.run = Math.min(1, Math.max(0, (s - 3) / 3));
      obj.walk = Math.max(0, 1 - obj.idle - obj.run);
    }
    if (A.walk) A.walk.timeScale = Math.min(1.7, Math.max(0.7, s / 1.6));
    if (A.run) A.run.timeScale = Math.min(1.55, Math.max(0.8, s / 5.4));
    for (const n in A) {
      this.pesos[n] += (obj[n] - this.pesos[n]) * suave(rapido, dt);
      A[n].setEffectiveWeight(this.pesos[n]);
    }
    this.mezclador.update(dt);
    // retoques por código, encima de la animación
    const H = this.huesos;
    // el armadillo hecho bola: la bola gira con lo que avanza (rodando, deslizándose o en una voltereta)
    if (H.bola) {
      const vh = Math.hypot(c.vel.x, c.vel.z);
      if (c.modo === 'desliza' || c.agachado) this.giroBola = (this.giroBola || 0) - vh * dt / 0.42;
      if (c.modo === 'desliza' || c.agachado) H.bola.rotation.x = this.giroBola;
    }
    if (H.Shoulder_L) {
      // caída larga: vaivén de brazos y piernas
      if (!c.enSuelo && c.modo === 'aire' && !c.planeando && c.vel.y < -6) {
        const f = Math.min(1, (-c.vel.y - 6) / 8), w = Math.sin(this.t * 14) * 0.35 * f;
        H.Shoulder_L.rotation.z += w; H.Shoulder_R.rotation.z += w;
        if (H.Hip_L) { H.Hip_L.rotation.x += w * 0.6; H.Hip_R.rotation.x -= w * 0.6; }
      }
      this.pose = this.pose || { brazosArriba: 0, abrirBrazos: 0, inclinar: 0 };
      for (const k in pose) this.pose[k] += (pose[k] - this.pose[k]) * suave(12, dt);
      const P = this.pose;
      if (P.brazosArriba > 0.01) { H.Shoulder_L.rotation.x -= 1.2 * P.brazosArriba; H.Shoulder_R.rotation.x -= 1.2 * P.brazosArriba; }
      if (P.abrirBrazos > 0.01) { H.Shoulder_L.rotation.z += 1.1 * P.abrirBrazos; H.Shoulder_R.rotation.z -= 1.1 * P.abrirBrazos; }
      if (H.Torso && Math.abs(P.inclinar) > 0.01) H.Torso.rotation.x += P.inclinar;
    }
    if (c.modo === 'escalera' && H.Shoulder_L) {
      const w = Math.sin(this.tTrepa || 0) * 0.45;
      H.Shoulder_L.rotation.x += w; H.Shoulder_R.rotation.x -= w;
      if (H.Hip_L) { H.Hip_L.rotation.x -= w * 0.8; H.Hip_R.rotation.x += w * 0.8; }
    }
    // inclinarse un poco hacia delante al correr
    if (H.Torso && c.enSuelo && c.modo === 'suelo') H.Torso.rotation.x += Math.min(0.12, s / 70);
  }
  get visible() { return this.raiz.visible; }
  set visible(v) { this.raiz.visible = v; this.sombra.visible = v && !this.fantasma; }
}

function crearSombra() {
  const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 64;
  const g = lienzo.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(lienzo);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.renderOrder = 3;
  return m;
}
