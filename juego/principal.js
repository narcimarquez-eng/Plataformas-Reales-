// Plataformas Reales: arranque, menús, bucle del juego y calidad gráfica.
// El escenario lo genera y lo dibuja Mundos- (js/, copia con versión fijada); aquí va el juego.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Escena3D } from '../js/escena-3d.js';
import { AJUSTES, sueloBajo } from './fisica.js';
import { Partida, estrellas } from './nivel.js';
import { Controles, esTactil } from './controles.js';
import { CamaraTercera } from './camara.js';
import { Personaje } from './personaje.js';
import { Sonido } from './sonido.js';
import { MUNDOS, FASES, fasePorId, opcionesFase, tiempoOro, leerProgreso, guardarProgreso, apuntarResultado, abierta, estrellasMundo } from './fases.js';

const E = window.Escenario;
const $ = id => document.getElementById(id);
const tactil = esTactil();
const progreso = leerProgreso();
const ajustes = Object.assign({ calidad: 'auto', sonido: true, sensibilidad: 1, fps: false }, progreso.ajustes);

// --- Calidad: la hierba, las sombras y la resolución son lo que más pesa en un móvil ---
const CALIDADES = {
  alta: { escena: 'media', pr: 2, sombras: 2048, radioSombra: 55, pueblos: true },
  media: { escena: 'media', pr: 1.5, sombras: 2048, radioSombra: 45, pueblos: true },
  baja: { escena: 'baja', pr: 1.25, sombras: 1024, radioSombra: 28, pueblos: false },
  minima: { escena: 'baja', pr: 0.9, sombras: 0, radioSombra: 0, pueblos: false, sinPradera: true }
};
const params = new URLSearchParams(location.search);
// ?calidad=minima en la dirección manda sobre los ajustes (pruebas)
const pedidaCalidad = CALIDADES[params.get('calidad')] ? params.get('calidad') : null;
const nivelCalidad = pedidaCalidad || (ajustes.calidad === 'auto' ? (tactil ? 'baja' : 'media') : ajustes.calidad);
const Q = Object.assign({}, CALIDADES[nivelCalidad]);

// --- Render y escena de Mundos- ---
const renderer = new THREE.WebGLRenderer({ antialias: !tactil, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio || 1, Q.pr);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = Q.sombras > 0;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
$('lienzo').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(tactil ? 68 : 60, innerWidth / innerHeight, 0.1, 6000);

const escena = new Escena3D({
  scene, renderer, editor: false, calidad: Q.escena, etiquetas: false, mostrarAreas: false,
  pueblosReales: Q.pueblos, arbolesRealistas: true, texturasSuelo: true,
  alAviso: t => console.warn(t)
});
// sombras: solo cerca del personaje, con un mapa pequeño (nítidas y baratas)
escena.sol.castShadow = Q.sombras > 0;
if (Q.sombras) { escena.sol.shadow.mapSize.set(Q.sombras, Q.sombras); if (escena.sol.shadow.map) { escena.sol.shadow.map.dispose(); escena.sol.shadow.map = null; } }

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const sonido = new Sonido(); sonido.setMudo(!ajustes.sonido);
const controles = new Controles(renderer.domElement, { joystick: $('joystick'), palanca: $('palanca'), botonSalto: $('btn-salto') });
controles.sensibilidad = ajustes.sensibilidad;
const personaje = new Personaje(scene);
let personajes = [];

// --- Estado ---
let estado = 'carga';          // carga | menu | jugando | pausa | fin
let fase = null, esc = null, partida = null, camCtl = null;
let pantallaAnterior = 'inicio';

// --- Pantallas ---
const PANTALLAS = ['carga', 'inicio', 'mundos', 'fases', 'personaje', 'ajustes', 'pausa', 'fin'];
function mostrar(nombre) {
  if (nombre !== 'ajustes') pantallaAnterior = nombre;
  for (const p of PANTALLAS) $('pantalla-' + p).hidden = p !== nombre;
  if (nombre === 'mundos') pintarMundos();
  if (nombre === 'personaje') pintarPersonajes();
  if (nombre === 'ajustes') pintarAjustes();
  const btn = document.querySelector(`#pantalla-${nombre} .boton.primario, #pantalla-${nombre} .tarjeta:not(:disabled)`);
  if (btn && !tactil) btn.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ir]');
  if (!b) return;
  sonido.activar(); sonido.clic();
  const ir = b.dataset.ir;
  if (ir === 'atras') mostrar(estado === 'pausa' ? 'pausa' : 'inicio'); else mostrar(ir);
});
// el sonido solo se puede arrancar con un gesto
addEventListener('pointerdown', () => sonido.activar(), { capture: true });
addEventListener('keydown', () => sonido.activar(), { capture: true });

const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; };
const htmlEstrellas = n => [0, 1, 2].map(i => `<span class="${i < n ? 'si' : ''}">★</span>`).join('');

function pintarMundos() {
  const l = $('lista-mundos'); l.innerHTML = '';
  for (const m of MUNDOS) {
    const primera = FASES.find(f => f.mundo === m);
    const ok = abierta(progreso, primera);
    const b = document.createElement('button');
    b.className = 'tarjeta mundo'; b.style.setProperty('--color', m.color); b.disabled = !ok;
    b.innerHTML = `<span class="icono">${m.icono}</span><span class="nombre">${m.nombre}</span>
      <span class="detalle">★ ${estrellasMundo(progreso, m)}/${m.fases.length * 3}</span>${ok ? '' : '<span class="candado">🔒</span>'}`;
    b.onclick = () => { sonido.clic(); elegirMundo(m); };
    l.appendChild(b);
  }
}
let mundoElegido = MUNDOS[0];
function elegirMundo(m) {
  mundoElegido = m;
  $('titulo-mundo').textContent = `${m.icono} ${m.nombre}`;
  const l = $('lista-fases'); l.innerHTML = '';
  for (const f of FASES.filter(f => f.mundo === m)) {
    const ok = abierta(progreso, f), r = progreso.fases[f.id];
    const b = document.createElement('button');
    b.className = 'tarjeta'; b.disabled = !ok;
    b.innerHTML = `<span class="numero-fase">${f.numero}</span><span class="estrellas">${htmlEstrellas(r ? r.estrellas : 0)}</span>
      <span class="detalle">${r ? '⏱ ' + fmt(r.tiempo) : ok ? 'Nueva' : ''}</span>${ok ? '' : '<span class="candado">🔒</span>'}`;
    b.onclick = () => { sonido.clic(); empezarFase(f); };
    l.appendChild(b);
  }
  mostrar('fases');
}
function pintarPersonajes() {
  const l = $('lista-personajes'); l.innerHTML = '';
  for (const p of personajes) {
    const b = document.createElement('button');
    b.className = 'tarjeta' + (p.id === progreso.personaje ? ' elegido' : '');
    b.innerHTML = `<img src="${p.miniatura}" alt="" loading="lazy"><span class="detalle">${p.nombre}</span>`;
    b.onclick = async () => {
      sonido.clic(); progreso.personaje = p.id; guardarProgreso(progreso); pintarPersonajes();
      await cargarPersonaje();
    };
    l.appendChild(b);
  }
}
function pintarAjustes() {
  $('sel-calidad').value = ajustes.calidad; $('chk-sonido').checked = ajustes.sonido;
  $('inp-sensibilidad').value = ajustes.sensibilidad; $('chk-fps').checked = ajustes.fps;
}
function guardarAjustes() { progreso.ajustes = ajustes; guardarProgreso(progreso); }
$('sel-calidad').onchange = e => { ajustes.calidad = e.target.value; guardarAjustes(); location.reload(); };
$('chk-sonido').onchange = e => { ajustes.sonido = e.target.checked; sonido.setMudo(!ajustes.sonido); guardarAjustes(); };
$('inp-sensibilidad').oninput = e => { ajustes.sensibilidad = +e.target.value; controles.sensibilidad = ajustes.sensibilidad; guardarAjustes(); };
$('chk-fps').onchange = e => { ajustes.fps = e.target.checked; $('fps').hidden = !ajustes.fps; guardarAjustes(); };
$('btn-borrar').onclick = () => { if (confirm('¿Borrar todas las estrellas y tiempos?')) { progreso.fases = {}; guardarProgreso(progreso); mostrar('inicio'); } };
$('fps').hidden = !ajustes.fps;

// --- Carga ---
function carga(txt, f) { $('txt-carga').textContent = txt; if (f != null) $('barra-carga').style.width = Math.round(f * 100) + '%'; }
const fotograma = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

async function cargarPersonaje() {
  const p = personajes.find(x => x.id === progreso.personaje) || personajes[0];
  if (!p) return;
  try { await personaje.cargar(loader, p.archivo); } catch (e) { console.error('No se pudo cargar el personaje', e); }
}

// Genera el nivel de una fase y lo dibuja
async function prepararFase(f) {
  fase = f;
  carga(`Generando ${f.mundo.nombre} ${f.numero}…`, 0.2);
  $('pantalla-carga').hidden = false;
  await fotograma();
  const t0 = performance.now();
  esc = E.crear(opcionesFase(f));
  console.info(`Nivel ${f.id} (semilla ${f.semilla}) en ${Math.round(performance.now() - t0)} ms`, esc.juego);
  carga('Dibujando el escenario…', 0.6);
  await fotograma();
  escena.construir(esc);
  if (Q.sinPradera) escena.pradera.grupo.visible = false;
  // marcas del editor que no pintan nada en el juego
  for (const el of esc.elementos) if (el.tipo === 'inicio' || el.tipo === 'camara') { const o = escena.objetos.get(el.id); if (o) o.visible = false; }
  partida = new Partida(E, esc, { alEvento });
  fase.tiempoOro = tiempoOro(esc, fase);
  camCtl = new CamaraTercera(camara, partida.mundo);
  camCtl.colocar(partida.cuerpo);
  personaje.reiniciar();
  carga('¡Listo!', 1);
}

async function empezarFase(f) {
  estado = 'carga';
  if (!fase || fase.id !== f.id || !esc) await prepararFase(f);
  else reiniciarPartida();
  $('pantalla-carga').hidden = true;
  jugar();
}
function reiniciarPartida() {
  partida = new Partida(E, esc, { alEvento });
  for (const m of partida.monedas) { const o = escena.objetos.get(m.id); if (o) o.visible = true; }
  camCtl = new CamaraTercera(camara, partida.mundo); camCtl.colocar(partida.cuerpo);
  personaje.reiniciar();
}
function jugar() {
  for (const p of PANTALLAS) $('pantalla-' + p).hidden = true;
  estado = 'jugando';
  $('hud').hidden = false; $('tactil').hidden = !tactil;
  controles.soltarTodo();
  actualizarHud(true);
  if (tactil) setTimeout(() => $('pista-camara').classList.add('oculta'), 5000);
}
function pausar() {
  if (estado !== 'jugando') return;
  estado = 'pausa'; controles.soltarTodo(); $('tactil').hidden = true; mostrar('pausa');
}
$('btn-pausa').onclick = () => { sonido.clic(); pausar(); };
$('btn-continuar').onclick = () => { sonido.clic(); jugar(); };
$('btn-control').onclick = () => { sonido.clic(); partida.caida('menu'); partida.caidas--; jugar(); };
$('btn-reiniciar').onclick = () => { sonido.clic(); reiniciarPartida(); jugar(); };
$('btn-salir').onclick = () => { sonido.clic(); salirAMenu('fases'); };
$('btn-repetir').onclick = () => { sonido.clic(); reiniciarPartida(); jugar(); };
$('btn-fin-salir').onclick = () => { sonido.clic(); salirAMenu('fases'); };
$('btn-siguiente').onclick = () => {
  sonido.clic();
  const i = FASES.indexOf(fase), sig = FASES[i + 1];
  if (sig) { mundoElegido = sig.mundo; empezarFase(sig); } else salirAMenu('mundos');
};
function salirAMenu(p) {
  estado = 'menu'; $('hud').hidden = true; $('tactil').hidden = true;
  if (p === 'fases') elegirMundo(fase ? fase.mundo : mundoElegido); else mostrar(p);
}
addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

// --- Eventos de la partida ---
let tAviso = 0;
function aviso(txt, dur = 1.6) { $('aviso').textContent = txt; $('aviso').classList.add('ver'); tAviso = dur; }
function alEvento(tipo, d) {
  switch (tipo) {
    case 'salto': sonido.salto(); break;
    case 'aterriza': { sonido.aterriza(d.vyAterrizaje < -14); personaje.aterriza(d.vyAterrizaje); break; }
    case 'moneda': {
      sonido.moneda();
      const o = escena.objetos.get(d.id); if (o) o.visible = false;
      $('hud-monedas').classList.remove('pulso'); void $('hud-monedas').offsetWidth; $('hud-monedas').classList.add('pulso');
      break;
    }
    case 'agua': sonido.agua(); break;
    case 'vacio': sonido.caida(); break;
    case 'reaparece': {
      if (d.tipo === 'menu') break;
      $('fundido').classList.add('negro');
      setTimeout(() => { $('fundido').classList.remove('negro'); }, 280);
      camCtl.colocar(partida.cuerpo); personaje.reiniciar();
      aviso(d.tipo === 'agua' ? '¡Al agua!' : '¡Cuidado!', 1.2);
      if (navigator.vibrate) navigator.vibrate(60);
      break;
    }
    case 'control': sonido.control(); aviso(`Punto de control ${d.orden}/${partida.controles.length}`); break;
    case 'meta': terminar(d); break;
  }
}
function terminar(r) {
  sonido.meta(); personaje.celebrar();
  const n = estrellas(r, fase);
  const record = apuntarResultado(progreso, fase.id, { estrellas: n, tiempo: r.tiempo, monedas: r.monedas });
  setTimeout(() => {
    estado = 'fin'; $('tactil').hidden = true; $('hud').hidden = true;
    $('fin-titulo').textContent = `¡${fase.mundo.nombre} ${fase.numero} superada!`;
    $('fin-estrellas').innerHTML = [0, 1, 2].map(i => `<span class="${i < n ? 'si' : ''}" style="animation-delay:${0.15 + i * 0.25}s">★</span>`).join('');
    $('fin-datos').innerHTML = `<span>⏱ Tiempo</span><span class="v">${fmt(r.tiempo)}</span>
      <span>Estrella de tiempo</span><span class="v">${r.tiempo <= fase.tiempoOro ? '✔' : fmt(fase.tiempoOro)}</span>
      <span>🪙 Monedas</span><span class="v">${r.monedas}/${r.total}</span>
      <span>Caídas</span><span class="v">${r.caidas}</span>${record ? '<span class="record">¡Nuevo récord!</span>' : ''}`;
    $('btn-siguiente').hidden = !FASES[FASES.indexOf(fase) + 1];
    mostrar('fin');
  }, 1600);
}
let ultimoHud = '';
function actualizarHud(forzar) {
  const t = `${partida.cogidas}/${partida.totalMonedas}|${fmt(partida.tiempo)}`;
  if (t === ultimoHud && !forzar) return;
  ultimoHud = t;
  $('txt-monedas').textContent = `${partida.cogidas}/${partida.totalMonedas}`;
  $('hud-tiempo').textContent = fmt(partida.tiempo);
}

// --- Pasos: un sonido cada zancada, según el suelo ---
let zancada = 0;
function sonidoPasos(dt) {
  const c = partida.cuerpo, v = Math.hypot(c.vel.x, c.vel.z);
  if (!c.enSuelo || v < 0.8) { zancada = 0.6; return; }
  zancada += v * dt;
  const largo = v > 4 ? 2.1 : 1.3;
  if (zancada < largo) return;
  zancada = 0;
  let suelo = 'hierba';
  if (c.plataforma) suelo = c.plataforma.estilo === 'madera' ? 'madera' : 'roca';
  else {
    const m = E.materialEn ? E.materialEn(esc, c.pos.x, c.pos.z) : 1;
    if (m === 4 || m === 9 || m >= 14) suelo = 'roca';
  }
  sonido.paso(suelo);
}

// --- Calidad automática: si va lento, baja la resolución y luego quita sombras y hierba ---
const rendimiento = { t: 0, n: 0, espera: 3 };
function vigilarRendimiento(dt) {
  if (ajustes.calidad !== 'auto' || estado !== 'jugando') return;
  rendimiento.espera -= dt; if (rendimiento.espera > 0) return;
  rendimiento.t += dt; rendimiento.n++;
  if (rendimiento.t < 3) return;
  const fps = rendimiento.n / rendimiento.t;
  rendimiento.t = 0; rendimiento.n = 0;
  if (fps > 48) return;
  if (pixelRatio > 0.75) { pixelRatio = Math.max(0.75, pixelRatio - 0.2); renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight); console.info('Calidad: resolución', pixelRatio); }
  else if (escena.sol.castShadow) { escena.sol.castShadow = false; renderer.shadowMap.enabled = false; console.info('Calidad: sin sombras'); }
  else if (escena.pradera.grupo.visible) { escena.pradera.grupo.visible = false; console.info('Calidad: sin hierba'); }
  rendimiento.espera = 2;
}

// --- Bucle ---
const DT = 1 / 120;
let acumulado = 0, tAnterior = performance.now(), tFps = 0, nFps = 0, congelado = false;
function bucle(ahora) {
  requestAnimationFrame(bucle);
  const dt = Math.min(0.1, (ahora - tAnterior) / 1000); tAnterior = ahora;
  const ent = controles.leer(dt);
  if (congelado) { escena.actualizar(0, camara); renderer.render(scene, camara); return; }   // pruebas: foto quieta
  if (estado === 'jugando' && partida) {
    if (ent.pausa) pausar();
    const dir = camCtl.direccion(ent.mover);
    acumulado += dt;
    let pulsado = ent.saltoPulsado;
    while (acumulado >= DT) {
      partida.paso({ x: dir.x, z: dir.z, salto: ent.salto, saltoPulsado: pulsado }, DT);
      pulsado = false; acumulado -= DT;
    }
    sonidoPasos(dt);
    actualizarHud();
  } else if (estado === 'pausa' && ent.pausa) jugar();
  if (partida) {
    const c = partida.cuerpo;
    if (estado === 'jugando' || estado === 'fin') camCtl.actualizar(dt, c, estado === 'jugando' ? ent : { camara: { x: 0, y: 0 } });
    else if (estado === 'menu' || estado === 'carga') { // en los menús, la cámara da vueltas despacio alrededor del personaje
      camCtl.actualizar(dt, c, { camara: { x: dt * 0.12, y: 0 } });
    }
    const suelo = sueloBajo(partida.mundo, c.pos.x, c.pos.z, c.pos.y + 0.1).h;
    personaje.actualizar(dt, c, suelo, AJUSTES.V_SALTO);
    escena.setFoco(c.pos.x, c.pos.z, Q.radioSombra || 40);
  }
  if (tAviso > 0) { tAviso -= dt; if (tAviso <= 0) $('aviso').classList.remove('ver'); }
  escena.actualizar(dt, camara);
  renderer.render(scene, camara);
  vigilarRendimiento(dt);
  if (ajustes.fps) { tFps += dt; nFps++; if (tFps > 0.5) { $('fps').textContent = `${Math.round(nFps / tFps)} fps · ${renderer.info.render.calls} dibujos · ×${pixelRatio.toFixed(2)}`; tFps = 0; nFps = 0; } }
}

function ajustarTamano() {
  renderer.setSize(innerWidth, innerHeight);
  camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix();
  // en el móvil se juega en horizontal
  const vertical = tactil && innerHeight > innerWidth;
  $('girar').hidden = !vertical;
  if (vertical) pausar();
}
addEventListener('resize', ajustarTamano);

// --- Arranque ---
(async () => {
  ajustarTamano();
  const ayuda = tactil
    ? 'Joystick a la izquierda para moverte, botón grande para saltar (mantenlo para llegar más alto) y arrastra a la derecha para girar la cámara.'
    : 'WASD o flechas para moverte, Espacio para saltar (mantenlo para llegar más alto), arrastra con el ratón o Q/E para girar la cámara, Esc para pausa. También con mando.';
  $('ayuda-controles').textContent = ayuda;
  try {
    const v = await (await fetch('MUNDOS_VERSION.json')).json();
    $('txt-version').textContent = `Niveles de Mundos- ${v.commit.slice(0, 8)} · calidad ${nivelCalidad}`;
  } catch (e) { /* sin versión */ }
  carga('Cargando personajes…', 0.05);
  personajes = await (await fetch('personajes/indice.json')).json();
  const cargaPersonaje = cargarPersonaje();
  // la fase de la dirección (?fase=prado-1) o la última abierta
  const pedida = fasePorId(params.get('fase'));
  const ultima = [...FASES].reverse().find(f => abierta(progreso, f)) || FASES[0];
  await prepararFase(pedida || ultima);
  mundoElegido = fase.mundo;
  await cargaPersonaje;
  requestAnimationFrame(bucle);
  if (pedida) { $('pantalla-carga').hidden = true; jugar(); }
  else { estado = 'menu'; mostrar('inicio'); }
  // Gancho para las pruebas (tools/probar-navegador.mjs): avanza la simulación «segundos» con una entrada fija,
  // sin depender de los fps del navegador (sin GPU, Chromium dibuja a ~1 fps)
  window.__juego = {
    partida: () => partida, estado: () => estado, fase: () => fase, esc: () => esc, renderer, escena, camara, controles,
    congelar(v) { congelado = !!v; },
    simular(ent, segundos) {
      let pulsado = !!ent.saltoPulsado, t = 0;
      while (t < segundos) {
        const dir = camCtl.direccion({ x: ent.x || 0, y: ent.y || 0 });
        partida.paso({ x: dir.x, z: dir.z, salto: !!ent.salto, saltoPulsado: pulsado }, DT);
        pulsado = false; t += DT;
        if (Math.round(t / DT) % 2 === 0) { camCtl.actualizar(DT * 2, partida.cuerpo, { camara: { x: 0, y: 0 } }); personaje.actualizar(DT * 2, partida.cuerpo, sueloBajo(partida.mundo, partida.cuerpo.pos.x, partida.cuerpo.pos.z, partida.cuerpo.pos.y + 0.1).h, AJUSTES.V_SALTO); }
      }
      const c = partida.cuerpo;
      return { x: c.pos.x, y: c.pos.y, z: c.pos.z, enSuelo: c.enSuelo, monedas: partida.cogidas, caidas: partida.caidas };
    }
  };
})().catch(e => { console.error(e); carga('Error al cargar: ' + e.message, 0); });
