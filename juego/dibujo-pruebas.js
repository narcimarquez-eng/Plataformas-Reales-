// Dibujo de las pruebas del circuito (pruebas.js): cada pieza de la física con su aspecto de feria (colores vivos,
// rayas, lunares) y movida cada fotograma desde la física (posición, giro, altura, si está, inclinación) o desde la
// función de estado de sus riesgos. En el laboratorio, también el agua de cada plató.
import * as THREE from 'three';

const C = { rojo: 0xe63946, amarillo: 0xffd166, azul: 0x1d8fd1, verde: 0x2ec4a0, blanco: 0xf5f3ee, naranja: 0xf78c3b, morado: 0x8e6dd8, rosa: 0xff6f9f, madera: 0xb07a46, piedra: 0x8c8a86, oscuro: 0x2b2d35 };

function texturaRayas(a, b, n = 8, vertical = false) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; if (vertical) g.fillRect(i * 64 / n, 0, 64 / n + 1, 64); else g.fillRect(0, i * 64 / n, 64, 64 / n + 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function texturaLunares(fondo, lunar) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = fondo; g.fillRect(0, 0, 128, 128); g.fillStyle = lunar;
  for (const [x, y, r] of [[25, 30, 11], [80, 20, 8], [100, 70, 12], [45, 85, 10], [15, 110, 7], [75, 110, 9], [60, 50, 6]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function texturaGajos() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  ['#e63946', '#ffd166', '#1d8fd1', '#f5f3ee', '#2ec4a0', '#ff6f9f'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 128 / 6, 0, 128 / 6 + 1, 64); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class DibujoPruebas {
  constructor(scene, movil) {
    this.scene = scene; this.movil = movil;
    this.grupo = new THREE.Group(); this.grupo.name = 'pruebas'; scene.add(this.grupo);
    const m = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
    this.mat = {
      deck: m(C.azul), anden: m(C.blanco), piedra: m(C.piedra, { roughness: 0.9 }), disco: m(C.amarillo), rampa: m(C.naranja),
      caja: m(C.naranja, { roughness: 0.7 }), balancin: m(C.verde), fulcro: m(C.oscuro), poste: m(C.blanco),
      rodillo: m(0xffffff, { map: texturaRayas('#e63946', '#f5f3ee', 6, true) }),
      seta: m(0xffffff, { map: texturaLunares('#e63946', '#fff7e6') }), pie: m(0xf3e3c3),
      cinta: m(0xffffff, { map: texturaRayas('#2b2d35', '#ffd166', 10) }),
      barra: m(0xffffff, { map: texturaRayas('#e63946', '#f5f3ee', 10, true) }),
      saco: m(0xa8784a, { roughness: 0.95 }), cuerda: new THREE.LineBasicMaterial({ color: 0x3a2a1a }),
      bola: m(0xffffff, { map: texturaGajos(), roughness: 0.4 }), piston: m(C.morado), vastago: m(0xb8bcc6, { metalness: 0.6, roughness: 0.3 }),
      pared: m(C.rosa), valla: m(0xffffff, { map: texturaRayas('#e63946', '#f5f3ee', 4, true) }),
      cristal: new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }), puertas: [m(C.rojo), m(C.amarillo), m(C.azul), m(C.verde)],
      ritmo: m(C.verde, { emissive: C.verde, emissiveIntensity: 0.6 }), agua: new THREE.MeshStandardMaterial({ color: 0x2a86c8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.82 }),
      barro: new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.6, transparent: true, opacity: 0.92 }),
      lava: new THREE.MeshStandardMaterial({ color: 0xff5a1a, emissive: 0xff3a00, emissiveIntensity: 1.2 })
    };
    this.piezas = []; this.riesgos = []; this.extras = [];
  }
  _malla(geo, mat, sombra = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = sombra && !this.movil; m.receiveShadow = true; this.grupo.add(m); return m; }
  limpiar() {
    for (const o of [...this.grupo.children]) { this.grupo.remove(o); o.geometry && o.geometry.dispose(); }
    this.piezas = []; this.riesgos = []; this.extras = [];
  }
  // Monta el dibujo de las pruebas de una partida (y del laboratorio, sus andenes y su agua)
  poner(partida) {
    this.limpiar();
    if (!partida || !partida.pruebas.length) return;
    const fondoDe = pr => pr.plato.nivel - 0.4;
    const todas = partida.pruebas.flatMap(pr => pr.plataformas.map(p => [p, fondoDe(pr), pr]));
    if (partida.lab) for (const p of partida.lab.plataformas) todas.push([p, partida.lab.y - 3, null]);
    for (const [p, fondo] of todas) this.piezas.push(this._pieza(p, fondo));
    for (const pr of partida.pruebas) for (const r of pr.riesgos || []) this.riesgos.push(this._riesgo(r, pr));
    // vallas de los platós (pr.muros, solo en la física): una barrera baja de rayas y, encima, un cristal que casi no
    // se ve (el muro de la física es más alto: no se salta), todas en dos mallas instanciadas
    const vallas = partida.pruebas.flatMap(pr => (pr.muros || []).map(q => [q, pr.plato.y]));
    if (vallas.length) {
      const caja = new THREE.BoxGeometry(1, 1, 1), baja = new THREE.InstancedMesh(caja, this.mat.valla, vallas.length), cristal = new THREE.InstancedMesh(caja, this.mat.cristal, vallas.length);
      const o = new THREE.Object3D();
      vallas.forEach(([q, y], k) => {
        o.position.set(q.x, y + 0.45, q.z); o.rotation.set(0, q.rot || 0, 0); o.scale.set(q.ancho, 1.3, q.fondo); o.updateMatrix(); baja.setMatrixAt(k, o.matrix);
        o.position.y = y + 2.35; o.scale.set(Math.min(q.ancho, 0.08), 2.5, q.fondo); o.updateMatrix(); cristal.setMatrixAt(k, o.matrix);
      });
      baja.receiveShadow = true; baja.castShadow = !this.movil; cristal.renderOrder = 2;
      this.grupo.add(baja, cristal);
    }
    if (partida.lab) for (const a of partida.lab.aguas) {
      const pl = partida.pruebas.find(pr => Math.hypot(pr.plato.x - a.x, pr.plato.z - a.z) < 1);
      const mat = a.lava ? this.mat.lava : pl && pl.plato.liquido === 'barro' ? this.mat.barro : this.mat.agua;
      const agua = this._malla(new THREE.BoxGeometry(a.ancho, 0.3, a.largo), mat, false); agua.position.set(a.x, a.nivel - 0.15, a.z); agua.rotation.y = a.rot;
      // un vaso de la piscina, para que no flote el agua
      const vaso = this._malla(new THREE.BoxGeometry(a.ancho + 0.6, 2.5, a.largo + 0.6), this.mat.pared, false); vaso.position.set(a.x, a.nivel - 1.6, a.z); vaso.rotation.y = a.rot;
    }
  }
  _pieza(p, fondo) {
    const alto = Math.max(0.3, p.arriba - Math.max(p.abajo, fondo)), e = p.estilo;
    let m, extra = null;
    if (e === 'piedra-prueba') m = this._malla(new THREE.CylinderGeometry(p.ancho / 2, p.ancho / 2 * 1.15, alto, 14), this.mat.piedra);
    else if (e === 'seta') {
      m = new THREE.Group(); this.grupo.add(m);
      const pie = this._malla(new THREE.CylinderGeometry(p.ancho * 0.18, p.ancho * 0.24, alto, 10), this.mat.pie); pie.position.y = -alto / 2; this.grupo.remove(pie); m.add(pie);
      const som = this._malla(new THREE.SphereGeometry(p.ancho / 2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.mat.seta); som.scale.y = 0.55; som.position.y = -0.25; this.grupo.remove(som); m.add(som);
      m.userData.alto = 0;
    } else if (e === 'rodillo') {
      // grupo orientado con la prueba; dentro, el tronco tumbado a lo ancho, que gira sobre su eje
      m = new THREE.Group(); this.grupo.add(m);
      const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, p.ancho, 18), this.mat.rodillo); tronco.castShadow = !this.movil; m.add(tronco); m.userData.tronco = tronco;
    }
    else if (e === 'disco') m = this._malla(new THREE.CylinderGeometry(p.ancho / 2, p.ancho / 2, alto, 40), this.mat.disco);
    else if (e === 'balancin') {
      m = this._malla(new THREE.BoxGeometry(p.ancho, 0.25, p.fondo), this.mat.balancin);
      extra = this._malla(new THREE.ConeGeometry(0.7, Math.max(0.5, p.arriba - fondo), 3), this.mat.fulcro); extra.position.set(p.x, (p.arriba + fondo) / 2 - 0.15, p.z); extra.rotation.y = p.rot;
    } else if (e === 'rampa') m = this._malla(new THREE.BoxGeometry(p.ancho, 0.4, Math.hypot(p.fondo, p.arriba - p.abajo)), this.mat.rampa);
    else if (e === 'puerta') m = this._malla(new THREE.BoxGeometry(p.ancho, p.arriba - p.abajo, p.fondo), this.mat.puertas[Math.abs(p.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0)) % 4]);
    else if (e === 'cinta') { m = this._malla(new THREE.BoxGeometry(p.ancho, alto, p.fondo), [this.mat.deck, this.mat.deck, this.mat.cinta.clone(), this.mat.deck, this.mat.deck, this.mat.deck]); m.userData.cinta = true; m.material[2].map = this.mat.cinta.map.clone(); m.material[2].map.repeat.set(1, p.fondo / 2); m.material[2].map.needsUpdate = true; }
    else if (e === 'ritmo') m = this._malla(new THREE.BoxGeometry(p.ancho, 0.5, p.fondo), this.mat.ritmo.clone());
    else if (e === 'caja') m = this._malla(new THREE.BoxGeometry(p.ancho, p.arriba - p.abajo, p.fondo), this.mat.caja);
    else m = this._malla(p.forma === 'elipse' ? new THREE.CylinderGeometry(p.ancho / 2, p.ancho / 2, alto, 24) : new THREE.BoxGeometry(p.ancho, alto, p.fondo), e === 'anden' ? this.mat.anden : this.mat.deck);
    return { p, m, extra, alto, fondo };
  }
  _riesgo(r, pr) {
    const k = r.clase, q = r.p;
    if (k === 'barra') {
      const g = new THREE.Group(); this.grupo.add(g);
      const brazo = new THREE.Mesh(new THREE.CylinderGeometry(q.radio, q.radio, q.largo, 12), this.mat.barra); brazo.castShadow = !this.movil;
      brazo.rotation.z = Math.PI / 2; brazo.position.x = q.largo / 2; g.add(brazo);
      const eje = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.4, 12), this.mat.fulcro); eje.position.y = -0.2; g.add(eje);
      return { r, g, tipo: k };
    }
    if (k === 'pendulo') {
      const saco = this._malla(new THREE.CapsuleGeometry(q.radio * 0.85, 0.7, 6, 12), this.mat.saco);
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const cuerda = new THREE.Line(geo, this.mat.cuerda); this.grupo.add(cuerda);
      return { r, g: saco, cuerda, tipo: k };
    }
    if (k === 'rodante') { const b = this._malla(new THREE.SphereGeometry(q.radio, 20, 14), this.mat.bola); return { r, g: b, tipo: k }; }
    if (k === 'muro') {
      const g = new THREE.Group(); this.grupo.add(g);
      const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(q.ancho, q.alto, q.fondo), q.alto > 2 ? this.mat.pared : this.mat.piston); cuerpo.position.y = q.alto / 2; cuerpo.castShadow = !this.movil; g.add(cuerpo);
      g.rotation.y = q.rot || 0;
      return { r, g, tipo: k };
    }
    return { r, g: null, tipo: k };
  }
  actualizar(dt, t) {
    for (const { p, m, extra, alto } of this.piezas) {
      if (!m) continue;
      m.visible = !p.oculta;
      const e = p.estilo;
      if (e === 'seta') { m.position.set(p.x, p.arriba, p.z); continue; }
      if (e === 'rodillo') { m.position.set(p.x, p.arriba - 0.55, p.z); m.rotation.y = p.rot; m.userData.giro = (m.userData.giro || 0) + dt * (p.giraVel || 0); m.userData.tronco.rotation.set(m.userData.giro, 0, Math.PI / 2); continue; }
      if (e === 'rampa') { const ang = Math.atan2(p.arriba - p.abajo, p.fondo); m.position.set(p.x, (p.arriba + p.abajo) / 2 - 0.2, p.z); m.rotation.order = 'YXZ'; m.rotation.set(-ang, p.rot, 0); continue; }
      if (e === 'balancin') { m.position.set(p.x, p.arriba - 0.12, p.z); m.rotation.order = 'YXZ'; m.rotation.set(-(p.inclina || 0), p.rot, 0); continue; }
      if (e === 'puerta') {
        // la buena se abre (gira sobre su lado); las de pega tiemblan al tocarlas
        m.position.set(p.x, (p.arriba + p.abajo) / 2, p.z); m.rotation.order = 'YXZ';
        const a = (p.apertura || 0) * 1.45; m.rotation.set(-a, p.rot, 0);
        if (p.tocada) { p.tocada = Math.max(0, p.tocada - dt * 2); m.position.x += Math.sin(t * 60) * 0.05 * p.tocada; }
        continue;
      }
      if (e === 'cinta' && m.material[2].map) m.material[2].map.offset.y += dt * (p.velCinta || 2) / 2;
      if (e === 'ritmo') {
        const mat = m.material; mat.emissiveIntensity = p.aviso ? (Math.sin(t * 30) > 0 ? 1.2 : 0.1) : 0.6;
        m.position.set(p.x, p.arriba - 0.25, p.z); m.rotation.y = p.rot; continue;
      }
      const tiembla = p.tiembla ? (Math.random() - 0.5) * 0.06 : 0;
      m.position.set(p.x + tiembla, p.arriba - alto / 2, p.z + tiembla); m.rotation.y = p.rot || 0;
    }
    for (const it of this.riesgos) {
      if (!it.g) continue;
      const s = it.r.estado(t);
      it.g.visible = s.visible !== false;
      if (it.tipo === 'barra') { it.g.position.set(s.x, s.y, s.z); it.g.rotation.y = -s.giro; }
      else if (it.tipo === 'pendulo') {
        it.g.position.set(s.x, s.y, s.z); it.g.rotation.set(0, 0, 0);
        const pv = it.r.p.pivote, pos = it.cuerda.geometry.attributes.position;
        pos.setXYZ(0, pv.x, pv.y, pv.z); pos.setXYZ(1, s.x, s.y + 0.6, s.z); pos.needsUpdate = true;
      } else if (it.tipo === 'rodante') { it.g.position.set(s.x, s.y, s.z); it.g.rotation.x = s.giro; }
      else if (it.tipo === 'muro') it.g.position.set(s.x, s.y, s.z);
    }
  }
}
