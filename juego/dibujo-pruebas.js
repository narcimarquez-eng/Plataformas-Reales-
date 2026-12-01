// Dibujo de las pruebas del circuito (pruebas.js): cada pieza de la física con el aspecto del resto del mundo (la roca y
// el suelo del bioma, tablones y troncos de madera: las mismas fotos que usa Mundos- para sus islotes y adornos), movida
// cada fotograma desde la física (posición, giro, altura, si está, inclinación) o desde la función de estado de sus
// riesgos. En el laboratorio, también el agua de cada plató.
import * as THREE from 'three';

// Fotos de la copia de Mundos- (assets/), con la misma carpeta base que su escena
const ruta = r => (r.startsWith('polyhaven/') ? '' : globalThis.MUNDOS_BASE || '') + r;
const fotos = new Map();
function foto(r) {
  if (!fotos.has(r)) {
    const t = new THREE.TextureLoader().load(ruta(r));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (!/_n\.jpg$/.test(r)) t.colorSpace = THREE.SRGBColorSpace;
    fotos.set(r, t);
  }
  return fotos.get(r);
}
// UV en metros (proyección por la cara dominante de cada vértice): la foto no se estira con el tamaño de la pieza
function uvMetros(geo, metros = 1.5) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [a, b] = ay >= ax && ay >= az ? [p.getX(i), p.getZ(i)] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = a / metros; uv[i * 2 + 1] = b / metros;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
// Roca rugosa: una caja con divisiones cada ~0,5 m y cada vértice movido según su posición (el mismo vértice en dos caras
// se mueve igual: no se abren grietas). Solo el dibujo: la física sigue siendo la caja.
function ruido(x, y, z) { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return s - Math.floor(s) - 0.5; }
function cajaRugosa(an, al, fo, amp = 0.14) {
  const d = v => Math.max(1, Math.round(v / 0.5));
  const g = new THREE.BoxGeometry(an, al, fo, d(an), d(al), d(fo)), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(x * 20) / 20, l = Math.round(y * 20) / 20, m = Math.round(z * 20) / 20;
    p.setXYZ(i, x + ruido(k, l, m) * amp * 2, y + ruido(m, k, l) * amp, z + ruido(l, m, k) * amp * 2);
  }
  g.computeVertexNormals();
  return g;
}
// Texturas de Poly Haven (polyhaven.com, CC0; las baja tools/polyhaven.mjs a polyhaven/<id>/, y polyhaven/texturas.json
// dice cuál es cada una y de quién): roca y suelo de cada bioma, tablones, corteza y madera
const PH = {
  roca: { templado: 'rock_wall_02', otono: 'mossy_rock', desierto: 'sandstone_cracks', nevado: 'rock_boulder_dry', volcanico: 'cliff_side' },
  suelo: { templado: 'leafy_grass', otono: 'leaves_forest_ground', desierto: 'coast_sand_01', nevado: 'snow_02', volcanico: 'burned_ground_01' },
  tablon: 'weathered_brown_planks', corteza: 'bark_brown_02', madera: 'rough_wood'
};
// (el color, la normal y un tinte: el volcán, más oscuro)
const TINTE = { volcanico: '#6f6660' };
function matPH(id, extra = {}) {
  const map = foto(`polyhaven/${id}/color.jpg`), normalMap = foto(`polyhaven/${id}/normal.jpg`);
  return new THREE.MeshStandardMaterial({ color: '#ffffff', map, normalMap, roughness: 0.92, ...extra });
}

export class DibujoPruebas {
  constructor(scene, movil) {
    this.scene = scene; this.movil = movil;
    this.grupo = new THREE.Group(); this.grupo.name = 'pruebas'; scene.add(this.grupo);
    this._materiales('templado');
    this.piezas = []; this.riesgos = []; this.extras = [];
  }
  // Materiales del bioma: roca (bloques, pistones, bolas, paredes), suelo encima de los bloques, madera (tablones,
  // puertas, cajas) y corteza (troncos, brazos)
  _materiales(bioma) {
    const m = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
    const b = PH.roca[bioma] ? bioma : 'templado', tinte = TINTE[b] || '#ffffff';
    const rocaMat = matPH(PH.roca[b], { color: tinte, roughness: 0.95 });
    const tablon = matPH(PH.tablon, { roughness: 0.85 });
    const corteza = matPH(PH.corteza);
    const madera = matPH(PH.madera);
    this.mat = {
      roca: rocaMat, techo: Object.assign(rocaMat.clone(), { transparent: true }), suelo: matPH(PH.suelo[b], { color: tinte, roughness: 1 }),
      tablon, corteza, caja: madera, puerta: madera,
      pie: m('#e9dcc2', { roughness: 0.8 }), seta: m(bioma === 'volcanico' ? '#6b4a3a' : bioma === 'nevado' ? '#b98c6a' : '#9c5a3a', { roughness: 0.7 }),
      saco: m('#a8784a', { roughness: 0.95 }), cuerda: new THREE.LineBasicMaterial({ color: 0x3a2a1a }),
      // (plataformas al ritmo: losas de piedra con una veta que brilla cuando aguantan)
      ritmo: matPH(PH.roca[b], { emissive: bioma === 'volcanico' ? 0xff6a2a : 0x6fd6ff, emissiveIntensity: 0.4 }),
      agua: new THREE.MeshStandardMaterial({ color: 0x2a86c8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.82 }),
      barro: new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.6, transparent: true, opacity: 0.92 }),
      lava: new THREE.MeshStandardMaterial({ color: 0xff5a1a, emissive: 0xff3a00, emissiveIntensity: 1.2 })
    };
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
    // la roca de los islotes del nivel (si los hay) y el bioma
    const esc = partida.esc;
    this._materiales(esc && esc.terreno && esc.terreno.bioma);
    const fondoDe = pr => pr.plato.nivel - 0.4;
    const todas = partida.pruebas.flatMap(pr => pr.plataformas.map(p => [p, fondoDe(pr), pr]));
    if (partida.lab) for (const p of partida.lab.plataformas) todas.push([p, partida.lab.y - 3, null]);
    for (const [p, fondo] of todas) this.piezas.push(this._pieza(p, fondo));
    for (const pr of partida.pruebas) for (const r of pr.riesgos || []) this.riesgos.push(this._riesgo(r, pr));
    // paredes de los platós (pr.muros): muretes de la roca del bioma; los tramos seguidos, en una pieza
    for (const pr of partida.pruebas) {
      const tramos = [];
      for (const q of pr.muros || []) {
        const ult = tramos[tramos.length - 1], lado = q.id.replace(/\d+$/, ''), k = +q.id.match(/(\d+)$/)[1];
        if (ult && ult.lado === lado && ult.k1 === k - 1) { ult.k1 = k; ult.piezas.push(q); } else tramos.push({ lado, k0: k, k1: k, piezas: [q] });
      }
      for (const t of tramos) {
        const a = t.piezas[0], b = t.piezas[t.piezas.length - 1], largo = t.piezas.reduce((l, q) => l + Math.max(q.ancho, q.fondo), 0) - 0.02 * t.piezas.length;
        const alto = a.arriba - pr.plato.nivel, m = this._malla(uvMetros(cajaRugosa(0.8, alto, largo, 0.1), 1.6), this.mat.roca);
        m.position.set((a.x + b.x) / 2, pr.plato.nivel + alto / 2, (a.z + b.z) / 2); m.rotation.y = a.rot || 0;
      }
    }
    if (partida.lab) for (const a of partida.lab.aguas) {
      const pl = partida.pruebas.find(pr => Math.hypot(pr.plato.x - a.x, pr.plato.z - a.z) < 1);
      const mat = a.lava ? this.mat.lava : pl && pl.plato.liquido === 'barro' ? this.mat.barro : this.mat.agua;
      const agua = this._malla(new THREE.BoxGeometry(a.ancho, 0.3, a.largo), mat, false); agua.position.set(a.x, a.nivel - 0.15, a.z); agua.rotation.y = a.rot;
      // un vaso de la piscina, para que no flote el agua
      const vaso = this._malla(uvMetros(new THREE.BoxGeometry(a.ancho + 0.6, 2.5, a.largo + 0.6)), this.mat.roca, false); vaso.position.set(a.x, a.nivel - 1.6, a.z); vaso.rotation.y = a.rot;
    }
  }
  _pieza(p, fondo) {
    const alto = Math.max(0.3, p.arriba - Math.max(p.abajo, fondo)), e = p.estilo, M = this.mat;
    const caja = (an, al, fo, mat, metros) => this._malla(uvMetros(new THREE.BoxGeometry(an, al, fo), metros), mat);
    let m, extra = null;
    // piedras del agua: cantos de la roca del bioma, un poco más anchos abajo
    if (e === 'piedra-prueba') m = this._malla(uvMetros(new THREE.CylinderGeometry(p.ancho / 2, p.ancho / 2 * 1.2, alto, 9), 1.2), M.roca);
    else if (e === 'seta') {
      // setas gigantes del bosque: pie claro y sombrero pardo
      m = new THREE.Group(); this.grupo.add(m);
      const pie = new THREE.Mesh(new THREE.CylinderGeometry(p.ancho * 0.16, p.ancho * 0.22, alto, 10), M.pie); pie.position.y = -alto / 2; pie.castShadow = !this.movil; m.add(pie);
      const som = new THREE.Mesh(new THREE.SphereGeometry(p.ancho / 2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.seta); som.scale.y = 0.5; som.position.y = -0.25; som.castShadow = !this.movil; m.add(som);
      m.userData.alto = 0;
    } else if (e === 'rodillo') {
      // tronco con su corteza, tumbado a lo ancho, que gira sobre su eje
      m = new THREE.Group(); this.grupo.add(m);
      // (las UV con el tronco de pie: la veta de la corteza va a lo largo)
      const tronco = new THREE.Mesh(uvMetros(new THREE.CylinderGeometry(0.55, 0.55, p.ancho, 16), 1.2), M.corteza); tronco.castShadow = !this.movil;
      m.add(tronco); m.userData.tronco = tronco;
    }
    else if (e === 'disco') m = this._malla(uvMetros(new THREE.CylinderGeometry(p.ancho / 2, p.ancho / 2, alto, 40), 2), M.roca);
    else if (e === 'balancin') {
      m = caja(p.ancho, 0.25, p.fondo, M.tablon, 1.2);
      extra = this._malla(uvMetros(new THREE.ConeGeometry(0.8, Math.max(0.5, p.arriba - fondo), 5), 1.2), M.roca); extra.position.set(p.x, (p.arriba + fondo) / 2 - 0.15, p.z); extra.rotation.y = p.rot;
    } else if (e === 'rampa') m = caja(p.ancho, 0.5, Math.hypot(p.fondo, p.arriba - p.abajo), M.roca, 1.6);
    else if (e === 'puerta') m = caja(p.ancho, p.arriba - p.abajo, p.fondo, M.puerta, 1.2);
    else if (e === 'cinta') {
      // tablones que corren: la foto de la madera se desplaza con la cinta
      const mat = M.tablon.clone(); mat.map = M.tablon.map.clone(); mat.map.needsUpdate = true;
      m = caja(p.ancho, alto, p.fondo, [M.roca, M.roca, mat, M.roca, M.roca, M.roca], 1.2); m.userData.cinta = true;
    }
    else if (e === 'ritmo') m = caja(p.ancho, 0.5, p.fondo, M.ritmo.clone(), 1.6);
    else if (e === 'caja') m = caja(p.ancho, p.arriba - p.abajo, p.fondo, M.caja, 1);
    // roca sola: suelos y paredes de las cuevas; el techo, aparte (se aclara con el personaje debajo)
    else if (e === 'roca') m = this._malla(uvMetros(cajaRugosa(p.ancho, alto, p.fondo, p.ancho < 1 ? 0.08 : 0.05), 1.6), M.roca);
    else if (e === 'techo') m = this._malla(uvMetros(cajaRugosa(p.ancho, p.arriba - p.abajo, p.fondo, 0.12), 1.6), M.techo);
    else if (e === 'tablas') {
      // pasarela de tablones (arriba, 30 cm) sobre postes que bajan al agua, por parejas cada ~2,5 m
      m = this._malla(uvMetros(new THREE.BoxGeometry(p.ancho, 0.3, p.fondo), 1.2).translate(0, alto / 2 - 0.15, 0), M.tablon);
      const n = Math.max(2, Math.round(p.fondo / 2.5) + 1);
      for (let k = 0; k < n; k++) for (const sx of [-1, 1]) {
        const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, alto, 7), M.corteza);
        poste.position.set(sx * (p.ancho / 2 - 0.15), -0.15, -p.fondo / 2 + 0.2 + (p.fondo - 0.4) * k / (n - 1)); m.add(poste);
      }
    }
    else {
      // bloques (andenes, suelos, pasarelas): roca del bioma con una capa del suelo encima
      m = p.forma === 'elipse' ? this._malla(uvMetros(new THREE.CylinderGeometry(p.ancho / 2, p.ancho / 2, alto, 24), 1.6), M.roca) : this._malla(uvMetros(cajaRugosa(p.ancho, alto, p.fondo, 0.05), 1.6), M.roca);
      const capa = new THREE.Mesh(uvMetros(p.forma === 'elipse' ? new THREE.CylinderGeometry(p.ancho / 2 + 0.03, p.ancho / 2 + 0.03, 0.1, 24) : new THREE.BoxGeometry(p.ancho + 0.06, 0.1, p.fondo + 0.06), 2), M.suelo);
      capa.position.y = alto / 2 - 0.04; capa.receiveShadow = true; m.add(capa);
    }
    return { p, m, extra, alto, fondo };
  }
  _riesgo(r, pr) {
    const k = r.clase, q = r.p, M = this.mat;
    if (k === 'barra') {
      // un tronco que gira sobre un tocón de roca
      const g = new THREE.Group(); this.grupo.add(g);
      const brazo = new THREE.Mesh(uvMetros(new THREE.CylinderGeometry(q.radio, q.radio, q.largo, 12), 1.2), M.corteza); brazo.castShadow = !this.movil;
      brazo.rotation.z = Math.PI / 2; brazo.position.x = q.largo / 2; g.add(brazo);
      const eje = new THREE.Mesh(uvMetros(new THREE.CylinderGeometry(0.45, 0.6, 1.4, 9), 1.2), M.roca); eje.position.y = -0.2; g.add(eje);
      return { r, g, tipo: k };
    }
    if (k === 'pendulo') {
      const saco = this._malla(new THREE.CapsuleGeometry(q.radio * 0.85, 0.7, 6, 12), M.saco);
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const cuerda = new THREE.Line(geo, M.cuerda); this.grupo.add(cuerda);
      return { r, g: saco, cuerda, tipo: k };
    }
    // rocas que bajan rodando
    if (k === 'rodante') { const b = this._malla(uvMetros(new THREE.IcosahedronGeometry(q.radio, 2), 1.2), M.roca); return { r, g: b, tipo: k }; }
    if (k === 'muro') {
      // bloques de roca (pistones, paredes del laberinto)
      const g = new THREE.Group(); this.grupo.add(g);
      const cuerpo = new THREE.Mesh(uvMetros(cajaRugosa(q.ancho, q.alto, q.fondo, 0.06), 1.6), M.roca); cuerpo.position.y = q.alto / 2; cuerpo.castShadow = !this.movil; cuerpo.receiveShadow = true; g.add(cuerpo);
      g.rotation.y = q.rot || 0;
      return { r, g, tipo: k };
    }
    return { r, g: null, tipo: k };
  }
  // pos: los pies del personaje (para aclarar el techo de una cueva cuando está debajo)
  actualizar(dt, t, pos) {
    let bajoTecho = false;
    if (pos) for (const { p } of this.piezas) {
      if (p.estilo !== 'techo' || pos.y > p.abajo || pos.y < p.abajo - 4) continue;
      const dx = pos.x - p.x, dz = pos.z - p.z, c = Math.cos(p.rot), sn = Math.sin(p.rot);
      if (Math.abs(dx * c - dz * sn) < p.ancho / 2 + 1 && Math.abs(dx * sn + dz * c) < p.fondo / 2 + 1) { bajoTecho = true; break; }
    }
    const M = this.mat; if (M.techo) { const o = bajoTecho ? 0.35 : 1; M.techo.opacity += (o - M.techo.opacity) * Math.min(1, dt * 8); M.techo.depthWrite = M.techo.opacity > 0.9; }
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
      if (e === 'cinta' && m.material[2].map) m.material[2].map.offset.y -= dt * (p.velCinta || 2) / 1.2;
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
