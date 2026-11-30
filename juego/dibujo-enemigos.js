// Dibujo de los enemigos (enemigos.js) con sus modelos de Blender (enemigos/*.glb, tools/enemigos/modelar.py):
// cada bicho es una copia del modelo con su mezclador de animaciones; la animación sale de su estado (andar, quieto,
// prepara, embestir, aturdido, erizado, picar, lanzar, golpear). Además: las bolas de nieve, el anillo de fuego de
// los gólems, estrellitas al quedar aturdido y un aplastado al pisarlos.
import * as THREE from 'three';

const CLIP = {
  escarabajo: { patrulla: 'andar', prepara: 'prepara', embiste: 'embestir', aturdido: 'aturdido' },
  erizo: { patrulla: 'andar', erizado: 'erizado' },
  escorpion: { patrulla: 'andar', prepara: 'prepara', pica: 'picar', recupera: 'quieto' },
  pinguino: { patrulla: 'andar', lanza: 'lanzar' },
  golem: { patrulla: 'andar', prepara: 'prepara', golpea: 'golpear', recupera: 'quieto' }
};
const UNA_VEZ = new Set(['lanzar', 'golpear', 'picar']);

export class DibujoEnemigos {
  constructor(scene, loader, movil) {
    this.scene = scene; this.loader = loader; this.movil = movil;
    this.modelos = new Map(); this.items = new Map();
    this.grupo = new THREE.Group(); this.grupo.name = 'enemigos'; scene.add(this.grupo);
    // bolas de nieve y ondas: unas pocas mallas que se reutilizan
    this.matNieve = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.85 });
    this.geoNieve = new THREE.IcosahedronGeometry(0.28, 1);
    this.bolas = [];
    // onda de fuego: un muro bajo y abierto (al escalarlo en x y z no engorda), con brillo y más intenso abajo
    this.matOnda = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    this.geoOnda = new THREE.CylinderGeometry(1, 1, 0.8, 56, 3, true); this.geoOnda.translate(0, 0.4, 0);
    const pos = this.geoOnda.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) { const f = Math.pow(1 - pos.getY(i) / 0.8, 1.4); col.push(1 * f, 0.5 * f, 0.1 * f); }
    this.geoOnda.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.ondas = [];
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
    g.fillStyle = '#ffe14d'; g.font = 'bold 28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', 16, 17);
    this.matEstrella = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false });
  }
  async _modelo(tipo) {
    if (!this.modelos.has(tipo)) this.modelos.set(tipo, this.loader.loadAsync(`enemigos/${tipo}.glb`).then(g => {
      g.scene.traverse(o => { if (o.isMesh) { o.castShadow = !this.movil; o.receiveShadow = false; o.frustumCulled = true; } });
      return g;
    }));
    return this.modelos.get(tipo);
  }
  // Los bichos de una partida nueva
  async poner(enemigos) {
    for (const it of this.items.values()) this.grupo.remove(it.raiz);
    this.items.clear();
    this.enemigos = enemigos;
    if (!enemigos) return;
    const tipos = [...new Set(enemigos.bichos.map(e => e.tipo))];
    await Promise.all(tipos.map(t => this._modelo(t).catch(err => console.warn('Sin modelo de', t, err))));
    if (this.enemigos !== enemigos) return;   // (ya se cambió de partida)
    for (const e of enemigos.bichos) {
      const g = await this._modelo(e.tipo).catch(() => null); if (!g) continue;
      const raiz = new THREE.Group(), modelo = g.scene.clone(true);
      modelo.scale.setScalar(e.escala || 1);
      raiz.add(modelo); this.grupo.add(raiz);
      // el magma (gólem), con su propio material: brilla más cuando va a golpear
      const magma = [];
      modelo.traverse(o => { if (o.isMesh && o.material && /magma/.test(o.material.name)) { o.material = o.material.clone(); magma.push(o.material); } });
      const mezclador = new THREE.AnimationMixer(modelo), acciones = {};
      for (const clip of g.animations) {
        const a = mezclador.clipAction(clip); acciones[clip.name] = a;
        if (UNA_VEZ.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      }
      const estrellas = new THREE.Group();
      for (let k = 0; k < 3; k++) { const s = new THREE.Sprite(this.matEstrella); s.scale.setScalar(0.22); estrellas.add(s); }
      estrellas.visible = false; raiz.add(estrellas);
      this.items.set(e.id, { raiz, modelo, mezclador, acciones, actual: null, estrellas, alto: e.alto, magma, brillo: magma.map(m => m.emissiveIntensity) });
    }
  }
  _anim(it, nombre) {
    if (it.actual === nombre || !it.acciones[nombre]) return;
    const a = it.acciones[nombre], b = it.actual && it.acciones[it.actual];
    a.reset().play();
    if (b) a.crossFadeFrom(b, 0.15, false);
    it.actual = nombre;
  }
  actualizar(dt) {
    const en = this.enemigos; if (!en) return;
    for (const e of en.bichos) {
      const it = this.items.get(e.id); if (!it) continue;
      if (!e.vivo) {
        // aplastado y fuera
        const f = Math.min(1, e.tMuerto / 0.3);
        it.raiz.scale.set(1 + f * 0.4, Math.max(0.05, 1 - f), 1 + f * 0.4);
        it.raiz.visible = e.tMuerto < 0.6;
        continue;
      }
      it.raiz.visible = true; it.raiz.scale.set(1, 1, 1);
      it.raiz.position.set(e.x, e.y, e.z);
      // gira hacia donde va, sin saltos bruscos
      let d = e.rumbo - it.raiz.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      it.raiz.rotation.y += d * Math.min(1, dt * 10);
      const nombre = (CLIP[e.tipo] && CLIP[e.tipo][e.estado]) || 'quieto';
      this._anim(it, nombre === 'andar' && !e.moviendo ? 'quieto' : nombre);
      it.mezclador.timeScale = nombre === 'andar' ? 0.6 + e.vel * 0.45 : 1;
      it.mezclador.update(dt);
      if (it.magma.length) {
        const f = e.estado === 'prepara' ? 2.5 + Math.sin(e.t * 30) * 0.8 : e.estado === 'golpea' ? 3 : 1;
        it.magma.forEach((m, k) => { m.emissiveIntensity = it.brillo[k] * f; });
      }
      // estrellitas dando vueltas sobre el escarabajo aturdido
      it.estrellas.visible = e.estado === 'aturdido';
      if (it.estrellas.visible) it.estrellas.children.forEach((s, k) => { const a = e.t * 5 + k * 2.1; s.position.set(Math.cos(a) * 0.3, it.alto + 0.35, Math.sin(a) * 0.3); });
    }
    // bolas de nieve
    while (this.bolas.length < en.bolas.length) { const m = new THREE.Mesh(this.geoNieve, this.matNieve); m.castShadow = !this.movil; this.grupo.add(m); this.bolas.push(m); }
    this.bolas.forEach((m, k) => { const b = en.bolas[k]; m.visible = !!b; if (b) { m.position.set(b.x, b.y, b.z); m.rotation.x += dt * 8; } });
    // ondas de fuego
    while (this.ondas.length < en.ondas.length) { const m = new THREE.Mesh(this.geoOnda, this.matOnda.clone()); this.grupo.add(m); this.ondas.push(m); }
    this.ondas.forEach((m, k) => {
      const o = en.ondas[k]; m.visible = !!o;
      if (o) { m.position.set(o.x, o.y - 0.05, o.z); m.scale.set(o.r, 1, o.r); m.material.opacity = 0.95 * (1 - o.r / 6.2); }
    });
  }
}
