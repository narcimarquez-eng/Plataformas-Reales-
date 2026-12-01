// Plataformas Reales: arranque, menús, bucle del juego y calidad gráfica.
// El escenario lo genera y lo dibuja Mundos- (js/, copia con versión fijada); aquí va el juego.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Escena3D } from '../js/escena-3d.js';
import { AJUSTES, sueloBajo, situar } from './fisica.js';
import { Partida, estrellas } from './nivel.js';
import { Controles, esTactil } from './controles.js';
import { CamaraTercera } from './camara.js';
import { Personaje } from './personaje.js';
import { Sonido } from './sonido.js';
import { Grabador, estadoFantasma } from './fantasma.js';
import { Ambiente } from './ambiente.js';
import { Musica } from './musica.js';
import { Efectos } from './efectos.js';
import { Guia } from './guia.js';
import { DibujoEnemigos } from './dibujo-enemigos.js';
import { DibujoPruebas } from './dibujo-pruebas.js';
import { NOMBRES_PRUEBA } from './pruebas.js';
import { demostracion } from './ayuda.js';
import { puedePantallaCompleta, enPantallaCompleta, comoApp, esIOS, ponerPantallaCompleta, alCambiarPantalla } from './pantalla.js';
import { MUNDOS, FASES, NOMBRES, faseAleatoria, semillaAlAzar, nombreDificultad, fasePorId, opcionesFase, tiempoOro, leerProgreso, guardarProgreso, apuntarResultado, abierta, estrellasMundo, gemasMundo, leerFantasma, guardarFantasma, totales, personajeAbierto, textoRequisito } from './fases.js';

const E = window.Escenario;
const $ = id => document.getElementById(id);
const tactil = esTactil();
const progreso = leerProgreso();
const ajustes = Object.assign({ calidad: 'auto', sonido: true, sensibilidad: 1, fps: false, pantallaCompleta: tactil, musica: 0.5, vibracion: true, guia: true, ayuda: false }, progreso.ajustes);

// --- Calidad: la hierba, las sombras y la resolución son lo que más pesa en un móvil ---
const CALIDADES = {
  // terreno: 'completo' (toda la malla, ~525 000 triángulos) o 'adaptativo' (detalle completo solo cerca: ~3 veces menos)
  alta: { escena: 'media', pr: 2, sombras: 2048, radioSombra: 55, pueblos: true, terreno: 'completo' },
  media: { escena: 'media', pr: 1.5, sombras: 2048, radioSombra: 45, pueblos: true, terreno: 'adaptativo' },
  baja: { escena: 'baja', pr: 1.25, sombras: 1024, radioSombra: 28, pueblos: false, terreno: 'adaptativo' },
  minima: { escena: 'baja', pr: 0.9, sombras: 0, radioSombra: 0, pueblos: false, sinPradera: true, terreno: 'adaptativo' }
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
// sombras suaves: PCF suave en el ordenador; en el móvil, PCF con algo de difuminado (más barato)
renderer.shadowMap.type = Q.escena === 'baja' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
$('lienzo').appendChild(renderer.domElement);
const scene = new THREE.Scene();
// plano cercano a 0,35 m (la cámara nunca se acerca tanto): con 0,1 la profundidad pierde precisión y las superficies
// casi juntas (azoteas, suelos de las casas) parpadean, sobre todo en el móvil
const camara = new THREE.PerspectiveCamera(tactil ? 68 : 60, innerWidth / innerHeight, 0.35, 6000);

const escena = new Escena3D({
  scene, renderer, editor: false, calidad: Q.escena, etiquetas: false, mostrarAreas: false,
  pueblosReales: Q.pueblos, arbolesRealistas: true, texturasSuelo: true, detalleTerreno: Q.terreno,
  // el reloj de la partida: así los géiseres y las plataformas móviles que dibuja Mundos- van a la par que la física
  tiempo: () => (partida ? partida.mundo.t : 0),
  alAviso: t => console.warn(t)
});
// sombras: solo cerca del personaje, con un mapa pequeño (nítidas y baratas)
escena.sol.castShadow = Q.sombras > 0;
if (Q.sombras) { escena.sol.shadow.mapSize.set(Q.sombras, Q.sombras); if (escena.sol.shadow.map) { escena.sol.shadow.map.dispose(); escena.sol.shadow.map = null; } }

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const sonido = new Sonido(); sonido.setMudo(!ajustes.sonido);
const musica = new Musica(sonido); musica.setVolumen(ajustes.musica);
// vibración del móvil (si lo deja el navegador y está en los ajustes)
const vibrar = ms => { if (tactil && ajustes.vibracion && navigator.vibrate) navigator.vibrate(ms); };
const controles = new Controles(renderer.domElement, { joystick: $('joystick'), palanca: $('palanca'), botonSalto: $('btn-salto'), botonAgachar: $('btn-agachar') });
controles.sensibilidad = ajustes.sensibilidad;
const personaje = new Personaje(scene);
// el fantasma del récord: el mismo aldeano, translúcido
const fantasma = new Personaje(scene); fantasma.hacerFantasma(); fantasma.visible = false;
// el guía de «ver cómo se pasa»: verde y algo más visible
const guiaFantasma = new Personaje(scene); guiaFantasma.hacerFantasma('#7dffb0', 0.5); guiaFantasma.visible = false;
let demo = null, caidasTramo = 0;
// Modo ayuda: más margen para saltar desde el borde y para el salto guardado (y en la partida, reaparecer en el último suelo firme)
const AJ0 = { COYOTE: AJUSTES.COYOTE, BUFFER: AJUSTES.BUFFER };
function aplicarAyuda() {
  AJUSTES.COYOTE = ajustes.ayuda ? 0.22 : AJ0.COYOTE; AJUSTES.BUFFER = ajustes.ayuda ? 0.24 : AJ0.BUFFER;
  if (partida) partida.ayuda = ajustes.ayuda;
}
let personajes = [], datosFantasma = null, grabador = null, guia = null;
const ambiente = new Ambiente(scene, Q.escena === 'baja');
const efectos = new Efectos(scene, Q.escena === 'baja');
const dibujoEnemigos = new DibujoEnemigos(scene, loader, Q.escena === 'baja');
const dibujoPruebas = new DibujoPruebas(scene, Q.escena === 'baja');
// laboratorio de pruebas: ?laboratorio=todas (o nombres separados por comas)&dif=0.5
const labNombres = params.get('laboratorio') ? (params.get('laboratorio') === 'todas' ? NOMBRES_PRUEBA : params.get('laboratorio').split(',')) : null;

// --- Estado ---
let estado = 'carga';          // carga | menu | jugando | pausa | fin
let fase = null, esc = null, partida = null, camCtl = null;
aplicarAyuda();
let pantallaAnterior = 'inicio';

// --- Pantallas ---
const PANTALLAS = ['carga', 'inicio', 'mundos', 'fases', 'personaje', 'ajustes', 'pausa', 'fin', 'aleatoria'];
function mostrar(nombre) {
  if (nombre !== 'ajustes') pantallaAnterior = nombre;
  for (const p of PANTALLAS) $('pantalla-' + p).hidden = p !== nombre;
  if (nombre === 'mundos') pintarMundos();
  if (nombre === 'personaje') pintarPersonajes();
  if (nombre === 'ajustes') pintarAjustes();
  if (nombre === 'aleatoria') pintarAleatoria();
  const btn = document.querySelector(`#pantalla-${nombre} .boton.primario, #pantalla-${nombre} .tarjeta:not(:disabled)`);
  if (btn && !tactil) btn.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ir]');
  if (!b) return;
  sonido.activar(); sonido.clic();
  const ir = b.dataset.ir;
  if (tactil && ir !== 'inicio' && ir !== 'ajustes') pantallaAlJugar();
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
      <span class="detalle">★ ${estrellasMundo(progreso, m)}/${m.fases.length * 3}${gemasMundo(progreso, m)[1] ? ` · 💎 ${gemasMundo(progreso, m)[0]}/${gemasMundo(progreso, m)[1]}` : ''}</span>${ok ? '' : '<span class="candado">🔒</span>'}`;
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
      <span class="detalle">${r ? '⏱ ' + fmt(r.tiempo) : ok ? 'Nueva' : ''}${r && r.totalGemas ? ` · 💎 ${(r.gemas || []).length}/${r.totalGemas}` : ''}</span>${ok ? '' : '<span class="candado">🔒</span>'}`;
    b.onclick = () => { sonido.clic(); empezarFase(f); };
    l.appendChild(b);
  }
  mostrar('fases');
}
function pintarPersonajes() {
  const l = $('lista-personajes'); l.innerHTML = '';
  const t = totales(progreso);
  $('txt-totales').textContent = `★ ${t.estrellas}/${t.maxEstrellas} · 💎 ${t.gemas}/${t.maxGemas}`;
  for (const p of personajes) {
    const abierto = personajeAbierto(progreso, p.id, t) || p.id === progreso.personaje;
    const b = document.createElement('button');
    b.className = 'tarjeta' + (p.id === progreso.personaje ? ' elegido' : '') + (abierto ? '' : ' cerrado'); b.disabled = !abierto;
    b.innerHTML = `<img src="${p.miniatura}" alt="" loading="lazy"><span class="detalle">${abierto ? p.nombre : '🔒 ' + textoRequisito(p.id)}</span>`;
    b.onclick = async () => {
      sonido.clic(); progreso.personaje = p.id; guardarProgreso(progreso); pintarPersonajes();
      await cargarPersonaje();
    };
    l.appendChild(b);
  }
}
// --- Fase aleatoria: mundo (de los abiertos), dificultad y semilla ---
const azar = { mundo: MUNDOS[0], dificultad: 0.3 };
function pintarAleatoria() {
  const l = $('azar-mundos'); l.innerHTML = '';
  for (const m of MUNDOS) {
    const ok = abierta(progreso, FASES.find(f => f.mundo === m));
    const b = document.createElement('button');
    b.className = 'tarjeta mundo' + (m === azar.mundo ? ' elegido' : ''); b.style.setProperty('--color', m.color); b.disabled = !ok;
    b.innerHTML = `<span class="icono">${m.icono}</span><span class="detalle">${m.nombre}</span>`;
    b.onclick = () => { sonido.clic(); azar.mundo = m; pintarAleatoria(); };
    l.appendChild(b);
  }
  $('azar-dif').value = azar.dificultad; $('azar-dif-txt').textContent = nombreDificultad(azar.dificultad);
}
$('azar-dif').oninput = e => { azar.dificultad = +e.target.value; $('azar-dif-txt').textContent = nombreDificultad(azar.dificultad); };
$('azar-dado').onclick = () => { sonido.clic(); $('azar-semilla').value = semillaAlAzar(); };
$('azar-jugar').onclick = () => {
  sonido.clic();
  const v = parseInt($('azar-semilla').value, 10);
  empezarFase(faseAleatoria(azar.mundo, azar.dificultad, v > 0 ? v : semillaAlAzar()));
};
// Enlace que abre directamente esta fase aleatoria
function enlaceAleatoria(f) {
  const u = new URL(location.href); u.search = '';
  u.searchParams.set('azar', f.semilla); u.searchParams.set('mundo', f.mundo.id); u.searchParams.set('dif', f.dificultad);
  return u.toString();
}

function pintarAjustes() {
  $('sel-calidad').value = ajustes.calidad; $('chk-sonido').checked = ajustes.sonido;
  $('inp-sensibilidad').value = ajustes.sensibilidad; $('chk-fps').checked = ajustes.fps;
  $('chk-pantalla').checked = ajustes.pantallaCompleta;
  $('chk-guia').checked = ajustes.guia; $('chk-ayuda').checked = ajustes.ayuda;
  $('inp-musica').value = ajustes.musica; $('chk-vibracion').checked = ajustes.vibracion;
  $('campo-vibracion').hidden = !tactil || !navigator.vibrate;
  $('campo-pantalla').hidden = !puedePantallaCompleta() || comoApp();
  $('txt-pantalla-ios').hidden = puedePantallaCompleta() || comoApp() || !esIOS();
}
function guardarAjustes() { progreso.ajustes = ajustes; guardarProgreso(progreso); }
$('sel-calidad').onchange = e => { ajustes.calidad = e.target.value; guardarAjustes(); location.reload(); };
$('chk-sonido').onchange = e => { ajustes.sonido = e.target.checked; sonido.setMudo(!ajustes.sonido); guardarAjustes(); };
$('inp-sensibilidad').oninput = e => { ajustes.sensibilidad = +e.target.value; controles.sensibilidad = ajustes.sensibilidad; guardarAjustes(); };
$('chk-fps').onchange = e => { ajustes.fps = e.target.checked; $('fps').hidden = !ajustes.fps; guardarAjustes(); };
$('btn-borrar').onclick = () => { if (confirm('¿Borrar todas las estrellas y tiempos?')) { progreso.fases = {}; guardarProgreso(progreso); mostrar('inicio'); } };
$('fps').hidden = !ajustes.fps;
$('chk-ayuda').onchange = e => { ajustes.ayuda = e.target.checked; guardarAjustes(); aplicarAyuda(); };
$('chk-guia').onchange = e => { ajustes.guia = e.target.checked; guardarAjustes(); };
$('inp-musica').oninput = e => { ajustes.musica = +e.target.value; musica.setVolumen(ajustes.musica); guardarAjustes(); };
$('chk-vibracion').onchange = e => { ajustes.vibracion = e.target.checked; guardarAjustes(); vibrar(30); };
$('chk-pantalla').onchange = e => { ajustes.pantallaCompleta = e.target.checked; guardarAjustes(); ponerPantallaCompleta(ajustes.pantallaCompleta, tactil); };

// --- Pantalla completa: botón ⛶ del marcador, tecla F y, si está en los ajustes, al ponerse a jugar ---
function pintarBotonPantalla() {
  $('btn-pantalla').hidden = !puedePantallaCompleta() || comoApp();
  $('btn-pantalla').textContent = enPantallaCompleta() ? '🗗' : '⛶';
  $('btn-pantalla').setAttribute('aria-label', enPantallaCompleta() ? 'Salir de pantalla completa' : 'Pantalla completa');
}
$('btn-pantalla').onclick = () => { sonido.clic(); ponerPantallaCompleta(!enPantallaCompleta(), tactil); };
alCambiarPantalla(() => { pintarBotonPantalla(); setTimeout(ajustarTamano, 100); });
addEventListener('keydown', e => {
  if (e.code === 'KeyF' && !e.repeat && !(e.target instanceof HTMLInputElement)) ponerPantallaCompleta(!enPantallaCompleta(), false);
});
// (las peticiones solo valen dentro de un gesto: se piden al tocar «Jugar», una fase, «Continuar»…)
function pantallaAlJugar() {
  if (navigator.userActivation && !navigator.userActivation.isActive) return;   // (sin gesto, p. ej. al abrir ?fase=…)
  if (ajustes.pantallaCompleta && !enPantallaCompleta()) ponerPantallaCompleta(true, tactil);
}
pintarBotonPantalla();

// --- Carga ---
function carga(txt, f) { $('txt-carga').textContent = txt; if (f != null) $('barra-carga').style.width = Math.round(f * 100) + '%'; }
const fotograma = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

async function cargarPersonaje() {
  const p = personajes.find(x => x.id === progreso.personaje) || personajes[0];
  if (!p) return;
  try { await personaje.cargar(loader, p.archivo); } catch (e) { console.error('No se pudo cargar el personaje', e); }
  fantasma.cargar(loader, p.archivo).catch(() => {});
  guiaFantasma.cargar(loader, p.archivo).catch(() => {});
}

// Genera el nivel de una fase y lo dibuja
async function prepararFase(f) {
  fase = f;
  carga(f.aleatoria ? `Generando una fase aleatoria de ${f.mundo.nombre}…` : `Generando ${f.mundo.nombre} ${f.numero}…`, 0.2);
  $('pantalla-carga').hidden = false;
  await fotograma();
  const t0 = performance.now();
  esc = E.crear(opcionesFase(f));
  // aleatoria: si la semilla no pasara la comprobación del generador, la siguiente
  for (let k = 0; f.aleatoria && esc.juego && !esc.juego.jugable && k < 6; k++) {
    Object.assign(f, faseAleatoria(f.mundo, f.dificultad, f.semilla + 1)); fase = f;
    esc = E.crear(opcionesFase(f));
  }
  console.info(`Nivel ${f.id} (semilla ${f.semilla}) en ${Math.round(performance.now() - t0)} ms`, esc.juego);
  carga('Dibujando el escenario…', 0.6);
  await fotograma();
  // hora dorada del mundo (el sol se irá moviendo mientras se juega: ver luzDinamica)
  esc.ambiente.hora = f.mundo.luz[0];
  escena.construir(esc);
  ponerHora(f.mundo.luz[0]);
  ambiente.poner(f.mundo.bioma); efectos.poner(f.mundo.bioma);
  musica.poner(f.mundo.bioma, f.semilla);
  if (Q.sinPradera) escena.pradera.grupo.visible = false;
  // marcas del editor que no pintan nada en el juego
  for (const el of esc.elementos) if (el.tipo === 'inicio' || el.tipo === 'camara') { const o = escena.objetos.get(el.id); if (o) o.visible = false; }
  partida = nuevaPartida();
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
function nuevaPartida() {
  const p = new Partida(E, esc, { alEvento, habilidades: fase.mundo.habilidades, ayuda: ajustes.ayuda,
    laboratorio: labNombres ? { nombres: labNombres, dificultad: +(params.get('dif') || fase.dificultad || 0.5) } : null });
  dibujoPruebas.poner(p);
  demo = null; caidasTramo = 0; guiaFantasma.visible = false; $('btn-ver').hidden = true;
  // los bichos los dibuja el juego (con sus modelos y animaciones): fuera el dibujo sencillo de Mundos-
  for (const el of esc.elementos) if (el.tipo === 'peligro' && el.props.clase === 'patrulla') { const o = escena.objetos.get(el.id); if (o) o.visible = false; }
  dibujoEnemigos.poner(p.enemigos).catch(e => console.warn('Enemigos:', e));
  for (const x of [...p.monedas, ...p.gemas, ...p.potenciadores, ...p.mundo.moviles, ...p.peligros]) { const o = escena.objetos.get(x.id); if (o) o.visible = true; }
  // las gemas ya cogidas en otra partida se ven translúcidas… y se pueden volver a coger (cuentan una vez)
  datosFantasma = leerFantasma(fase.id);
  grabador = new Grabador();
  fantasma.visible = false;
  guia = new Guia(p.juego && p.juego.ruta); guia.reiniciar(p.cuerpo.pos);
  return p;
}
function reiniciarPartida() {
  partida = nuevaPartida();
  camCtl = new CamaraTercera(camara, partida.mundo); camCtl.colocar(partida.cuerpo);
  personaje.reiniciar();
}
function jugar() {
  for (const p of PANTALLAS) $('pantalla-' + p).hidden = true;
  // la primera vez en un mundo: qué habilidad se estrena
  const m = fase.mundo;
  if (!progreso.vistos[m.id]) {
    estado = 'pausa';
    $('estreno-icono').textContent = m.icono; $('estreno-titulo').textContent = m.estreno.titulo; $('estreno-texto').textContent = m.estreno.texto;
    $('pantalla-estreno').hidden = false;
    $('btn-estreno').onclick = () => { sonido.clic(); progreso.vistos[m.id] = true; guardarProgreso(progreso); $('pantalla-estreno').hidden = true; jugar(); };
    return;
  }
  estado = 'jugando';
  pantallaAlJugar(); musica.nivel(1);
  $('hud').hidden = false; $('tactil').hidden = !tactil;
  controles.soltarTodo();
  actualizarHud(true);
  if (tactil) setTimeout(() => $('pista-camara').classList.add('oculta'), 5000);
}
function pausar() {
  if (estado !== 'jugando') return;
  estado = 'pausa'; controles.soltarTodo(); $('tactil').hidden = true; mostrar('pausa'); musica.nivel(0.6, true);
}
$('btn-pausa').onclick = () => { sonido.clic(); pausar(); };
$('btn-continuar').onclick = () => { sonido.clic(); jugar(); };
// «Ver cómo se pasa»: el bot juega el tramo desde aquí (o desde el punto de control) y se ve como un fantasma verde
function verComoSePasa() {
  const c = partida.cuerpo;
  const d = demostracion(E, esc, fase.mundo.habilidades,
    { x: c.pos.x, y: c.pos.y, z: c.pos.z, rumbo: c.rumbo, t: partida.mundo.t, orden: partida.reaparicion.orden || 0, enSuelo: c.enSuelo,
      fuera: partida.peligros.filter(q => !q.vivo).map(q => q.id), enemigos: partida.enemigos,
      prueba: partida.prueba && !partida.prueba.hecha ? partida.prueba.plato.id : null }, partida.reaparicion);
  $('btn-ver').hidden = true;
  if (!d) { aviso('Este tramo no sé enseñártelo 😅', 2); return; }
  // si empieza en el punto de control, el jugador va allí
  if (d.desdeControl && Math.hypot(c.pos.x - partida.reaparicion.x, c.pos.z - partida.reaparicion.z) > 3) {
    partida.caida('menu'); partida.caidas--; camCtl.colocar(partida.cuerpo); personaje.reiniciar(); guia.reiniciar(partida.cuerpo.pos);
  }
  demo = d; caidasTramo = 0;
  aviso('👻 Sigue al fantasma verde', 2.2);
}
$('btn-ver').onclick = () => { sonido.clic(); verComoSePasa(); };
$('btn-ver-pausa').onclick = () => { sonido.clic(); jugar(); verComoSePasa(); };
$('btn-control').onclick = () => { sonido.clic(); partida.caida('menu'); partida.caidas--; jugar(); };
$('btn-reiniciar').onclick = () => { sonido.clic(); reiniciarPartida(); jugar(); };
$('btn-salir').onclick = () => { sonido.clic(); salirAMenu(fase && fase.aleatoria ? 'aleatoria' : 'fases'); };
$('btn-repetir').onclick = () => { sonido.clic(); reiniciarPartida(); jugar(); };
$('btn-fin-salir').onclick = () => { sonido.clic(); salirAMenu(fase && fase.aleatoria ? 'aleatoria' : 'fases'); };
$('btn-compartir').onclick = async () => {
  sonido.clic();
  const url = enlaceAleatoria(fase);
  try { await navigator.clipboard.writeText(url); $('btn-compartir').textContent = '✔ Enlace copiado'; }
  catch (e) { prompt('Enlace de esta fase:', url); }
};
$('btn-siguiente').onclick = () => {
  sonido.clic();
  if (fase.aleatoria) { empezarFase(faseAleatoria(fase.mundo, fase.dificultad, semillaAlAzar())); return; }
  const i = FASES.indexOf(fase), sig = FASES[i + 1];
  if (sig) { mundoElegido = sig.mundo; empezarFase(sig); } else salirAMenu('mundos');
};
function salirAMenu(p) {
  estado = 'menu'; $('hud').hidden = true; $('tactil').hidden = true; musica.nivel(0.55);
  if (p === 'fases') elegirMundo(fase ? fase.mundo : mundoElegido); else mostrar(p);
}
addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

// --- Eventos de la partida ---
let tAviso = 0, tCartel = 0;
// cartel grande de las pruebas (arriba, unos segundos)
function cartel(a, b, c) {
  $('cartel-a').textContent = a; $('cartel-b').textContent = b; $('cartel-c').textContent = c || '';
  $('cartel').classList.add('ver'); tCartel = 3.2;
}
function aviso(txt, dur = 1.6) { $('aviso').textContent = txt; $('aviso').classList.add('ver'); tAviso = dur; }
function alEvento(tipo, d) {
  switch (tipo) {
    case 'salto': sonido.salto(); if (d.pos.y - d.ySuelo < 0.3) efectos.polvo(d.pos.x, d.ySuelo, d.pos.z, 0.15); break;
    case 'salto_pared': sonido.salto(); break;
    case 'salto_largo': sonido.salto(); sonido.desliza(); break;
    case 'voltereta': case 'doble_salto': sonido.voltereta(); break;
    case 'impulso': sonido.planeo(); sonido.salto(); break;
    case 'pared': sonido.pared(); break;
    case 'borde': case 'escalera': sonido.agarre(); break;
    case 'trepa': sonido.brazada(); break;
    case 'rebote': sonido.rebote(); vibrar(25); break;
    case 'chapuzon': sonido.chapuzon(); efectos.chapuzon(d.pos.x, d.pos.y + 0.6, d.pos.z); break;
    case 'sale_agua': sonido.brazada(); break;
    case 'desliza': sonido.desliza(); break;
    case 'planeo': sonido.planeo(); break;
    case 'tirolina': sonido.tirolina(); break;
    case 'hoyo': sonido.caida(); break;
    case 'pisoton': {
      sonido.pisoton(); vibrar(30); efectos.polvo(d.x, d.y, d.z, 0.6); efectos.moneda(d.x, d.y + 0.5, d.z);
      const o = escena.objetos.get(d.id); if (o) o.visible = false;
      aviso('¡Chof!', 0.8); break;
    }
    case 'golpe': sonido.golpe(); camCtl.sacudir(0.25); vibrar([50, 30, 50]); aviso('¡Ay!', 0.9); break;
    case 'quema': sonido.quema(); vibrar(80); break;
    case 'prueba': cartel(`Prueba ${d.orden} de ${partida.pruebas.length}`, d.titulo, d.texto); sonido.control(); break;
    case 'prueba_hecha': cartel('¡Superada!', d.titulo, `${d.tiempo.toFixed(1).replace('.', ',')} s`); sonido.potenciador(); efectos.confeti(d.plato.llegada.x, d.plato.llegada.y, d.plato.llegada.z); vibrar([30, 40, 30]); break;
    case 'puerta': sonido.golpe(); aviso('¡De pega!', 1); break;
    case 'enemigo': {
      // solo si está cerca (los de lejos no se oyen)
      const c = partida.cuerpo; if (Math.hypot(d.x - c.pos.x, d.z - c.pos.z) > 25) break;
      sonido.enemigo(d.tipo);
      if (d.tipo === 'nieve') efectos.chapuzon(d.x, d.y, d.z);
      if (d.tipo === 'golpea') { efectos.polvo(d.x, d.y, d.z, 1); if (Math.hypot(d.x - c.pos.x, d.z - c.pos.z) < 10) camCtl.sacudir(0.15); }
      break;
    }
    case 'gema': {
      sonido.gema(); aviso(`💎 Gema ${partida.gemasCogidas}/${partida.gemas.length}`);
      efectos.gema(d.x, d.y, d.z); vibrar([20, 40, 30]);
      const o = escena.objetos.get(d.id); if (o) o.visible = false;
      break;
    }
    case 'potenciador': {
      sonido.potenciador(); aviso(`✨ ${NOMBRES[d.tipo] || d.tipo}`);
      const o = escena.objetos.get(d.id); if (o) o.visible = false;
      break;
    }
    case 'potenciador_vuelve': { const o = escena.objetos.get(d.id); if (o) o.visible = true; break; }
    case 'aterriza': {
      const v = -(d.vyAterrizaje || 0), f = Math.max(0, Math.min(1, (v - 5) / 15));
      sonido.aterriza(v > 14); personaje.aterriza(d.vyAterrizaje);
      if (v > 4 && d.modo !== 'nado') efectos.polvo(d.pos.x, d.pos.y, d.pos.z, f);
      if (v > 14) { camCtl.sacudir(0.08 + 0.12 * f); vibrar(Math.round(15 + 30 * f)); }
      break;
    }
    case 'moneda': {
      sonido.moneda(); efectos.moneda(d.x, d.y, d.z); vibrar(8);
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
      camCtl.colocar(partida.cuerpo); personaje.reiniciar(); guia.reiniciar(partida.cuerpo.pos);
      if (++caidasTramo >= 3 && !demo) $('btn-ver').hidden = false;
      aviso({ agua: '¡Al agua!', hoyo: '¡Sin salida!', pinchos: '¡Pinchos!', fuego: '¡Quema!', atajo: '¡Sin atajos! Por la prueba' }[d.tipo] || '¡Cuidado!', 1.2);
      if (navigator.vibrate) navigator.vibrate(60);
      break;
    }
    case 'control': caidasTramo = 0; $('btn-ver').hidden = true; sonido.control(); efectos.confeti(d.x, d.y, d.z); vibrar(30); aviso(`Punto de control ${d.orden}/${partida.controles.length}`); break;
    case 'meta': terminar(d); break;
  }
}
function terminar(r) {
  sonido.meta(); personaje.celebrar(); musica.nivel(0.25); vibrar([40, 60, 40, 60, 80]);
  const n = estrellas(r, fase);
  const antes = totales(progreso);
  const record = apuntarResultado(progreso, fase.id, { estrellas: n, tiempo: r.tiempo, monedas: r.monedas, gemas: r.gemas, totalGemas: r.totalGemas });
  if (record && grabador) { grabador.grabar(partida.cuerpo, r.tiempo + 1); guardarFantasma(fase.id, grabador.datos(r.tiempo, progreso.personaje)); }
  const despues = totales(progreso);
  const nuevos = personajes.filter(p => !personajeAbierto(progreso, p.id, antes) && personajeAbierto(progreso, p.id, despues));
  setTimeout(() => {
    estado = 'fin'; $('tactil').hidden = true; $('hud').hidden = true;
    $('fin-titulo').textContent = fase.aleatoria ? `¡Fase aleatoria de ${fase.mundo.nombre} superada!` : `¡${fase.mundo.nombre} ${fase.numero} superada!`;
    $('fin-estrellas').innerHTML = [0, 1, 2].map(i => `<span class="${i < n ? 'si' : ''}" style="animation-delay:${0.15 + i * 0.25}s">★</span>`).join('');
    $('fin-datos').innerHTML = `<span>⏱ Tiempo</span><span class="v">${fmt(r.tiempo)}</span>
      <span>Estrella de tiempo</span><span class="v">${r.tiempo <= fase.tiempoOro ? '✔' : fmt(fase.tiempoOro)}</span>
      <span>🪙 Monedas</span><span class="v">${r.monedas}/${r.total}</span>
      ${r.totalGemas ? `<span>💎 Gemas</span><span class="v">${r.gemas.length}/${r.totalGemas}</span>` : ''}
      <span>Caídas</span><span class="v">${r.caidas}</span>${record ? '<span class="record">¡Nuevo récord!</span>' : ''}
      ${nuevos.map(p => `<span class="record">🎉 Nuevo personaje: ${p.nombre}</span>`).join('')}
      ${fase.aleatoria ? `<span>🎲 Semilla</span><span class="v">${fase.semilla} · ${nombreDificultad(fase.dificultad)}</span>` : ''}`;
    $('btn-siguiente').hidden = !fase.aleatoria && !FASES[FASES.indexOf(fase) + 1];
    $('btn-siguiente').textContent = fase.aleatoria ? '🎲 Otra fase aleatoria' : 'Siguiente fase ▶';
    $('btn-fin-salir').textContent = fase.aleatoria ? '🎲 Cambiar opciones' : '☰ Fases';
    musica.nivel(0.55);
    $('btn-compartir').hidden = !fase.aleatoria; $('btn-compartir').textContent = '🔗 Copiar enlace de esta fase';
    mostrar('fin');
  }, 1600);
}
let ultimoHud = '';
function actualizarHud(forzar) {
  const c = partida.cuerpo, poten = Object.keys(c.poten).map(k => `${NOMBRES[k] || k} ${Math.ceil(c.poten[k])}`).join(' · ');
  const t = `${partida.cogidas}/${partida.totalMonedas}|${fmt(partida.tiempo)}|${partida.gemasCogidas}|${poten}`;
  if (t === ultimoHud && !forzar) return;
  ultimoHud = t;
  $('txt-monedas').textContent = `${partida.cogidas}/${partida.totalMonedas}`;
  $('hud-tiempo').textContent = fmt(partida.tiempo);
  $('hud-gemas').hidden = !partida.gemas.length;
  $('txt-gemas').textContent = `${partida.gemasCogidas}/${partida.gemas.length}`;
  $('hud-poten').hidden = !poten; $('hud-poten').textContent = poten ? '✨ ' + poten : '';
}

// Flecha del camino: hacia dónde sigue la ruta, vista desde la cámara, y los metros que quedan.
// Casi transparente mientras se avanza bien; se ve del todo si se va en otra dirección o se está parado un rato.
let guiaTxt = '';
function actualizarGuia(dt) {
  const el = $('hud-guia');
  if (!ajustes.guia || !guia) { el.hidden = true; return; }
  const g = guia.actualizar(partida.cuerpo.pos, dt); el.hidden = !g; if (!g) return;
  const p = partida.cuerpo.pos, dx = g.objetivo.x - p.x, dz = g.objetivo.z - p.z, yaw = camCtl.yaw;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx;
  const a = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
  $('guia-flecha').style.transform = `rotate(${a.toFixed(2)}rad)`;
  const t = g.restante > 15 ? `${Math.round(g.restante / 5) * 5} m` : '¡Meta!';
  if (t !== guiaTxt) { $('txt-guia').textContent = t; guiaTxt = t; }
  el.classList.toggle('ver', Math.abs(a) > 1.1 || g.parado > 7);
}

// Plataformas que caen: el dibujo sigue a la física (las que se mueven las anima Mundos- con el reloj de la partida)
function moverDibujos() {
  for (const p of partida.mundo.moviles) {
    const o = escena.objetos.get(p.id);
    if (!o || !p.cae) continue;
    o.visible = !p.oculta;
    const tiembla = p.cae && p.estado === 'quieta' && p.tPisada > 0 ? (Math.random() - 0.5) * 0.08 : 0;
    o.position.set(p.x + tiembla, p.y0 + (p.arriba - p.base.arriba), p.z + tiembla);
  }
}

// --- Luz dinámica: el sol avanza por la hora dorada del mundo mientras se juega (10 minutos de una punta a otra) ---
let horaPuesta = null;
function luzDinamica() {
  if (!fase || !partida) return;
  const [h0, h1] = fase.mundo.luz, h = h0 + (h1 - h0) * Math.min(1, partida.tiempo / 600);
  if (horaPuesta == null || Math.abs(h - horaPuesta) > 0.004) { ponerHora(h); }
}
// La hora de Mundos- y, encima, el color de la hora dorada del mundo: sol cálido y fuerte, cielo y suelo que rellenan
// las sombras con tonos melocotón (no negras), niebla dorada y algo más de exposición (Mundos- la baja al atardecer)
const _c = new THREE.Color();
function ponerHora(h) {
  escena.setHora(h); horaPuesta = h;
  const t = fase.mundo.tono; if (!t) return;
  const sol = escena.sol, hemi = escena.hemi, dia = escena._dia == null ? 1 : escena._dia;
  sol.color.set(t.sol); sol.intensity = Math.max(sol.intensity, 3.0 + 0.6 * dia);
  hemi.color.lerp(_c.set(t.cielo), 0.7); hemi.groundColor.lerp(_c.set(t.suelo), 0.7); hemi.intensity = Math.max(hemi.intensity, 1.35);
  scene.fog.color.lerp(_c.set(t.niebla), 0.6); if (scene.background && scene.background.isColor) scene.background.copy(scene.fog.color);
  renderer.toneMappingExposure = Math.max(renderer.toneMappingExposure, 0.82);
  if (scene.environment) scene.environmentIntensity = Math.max(scene.environmentIntensity || 0, 0.35);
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
      partida.paso({ x: dir.x, z: dir.z, salto: ent.salto, saltoPulsado: pulsado, agachar: ent.agachar }, DT);
      pulsado = false; acumulado -= DT;
      if (partida.empezada) grabador.grabar(partida.cuerpo, partida.tiempo);
    }
    sonidoPasos(dt);
    actualizarHud();
    actualizarGuia(dt);
    luzDinamica();
  } else if (estado === 'pausa' && ent.pausa) jugar();
  if (partida) {
    const c = partida.cuerpo;
    if (estado === 'jugando' || estado === 'fin') camCtl.actualizar(dt, c, estado === 'jugando' ? ent : { camara: { x: 0, y: 0 } });
    else if (estado === 'menu' || estado === 'carga') { // en los menús, la cámara da vueltas despacio alrededor del personaje
      camCtl.actualizar(dt, c, { camara: { x: dt * 0.12, y: 0 } });
    }
    const suelo = sueloBajo(partida.mundo, c.pos.x, c.pos.z, c.pos.y + 0.1).h;
    personaje.actualizar(dt, c, suelo, AJUSTES.V_SALTO);
    moverDibujos();
    // fantasma del récord, a la vez que el jugador (desde que empieza a moverse)
    const ef = datosFantasma && partida.empezada && estado === 'jugando' ? estadoFantasma(datosFantasma, partida.tiempo) : null;
    fantasma.visible = !!ef && !ef.terminado;
    if (ef) fantasma.actualizar(dt, ef, ef.pos.y, AJUSTES.V_SALTO);
    // guía de «ver cómo se pasa», a la hora del mundo en que se calculó
    const eg = demo && estado !== 'menu' ? estadoFantasma(demo, partida.mundo.t - demo.t0) : null;
    if (demo && (!eg || eg.terminado)) demo = null;
    const verGuia = !!(eg && !eg.terminado);
    guiaFantasma.visible = verGuia;
    if (verGuia) guiaFantasma.actualizar(dt, eg, eg.pos.y, AJUSTES.V_SALTO);
    escena.setFoco(c.pos.x, c.pos.z, Q.radioSombra || 40);
  }
  if (tAviso > 0) { tAviso -= dt; if (tAviso <= 0) $('aviso').classList.remove('ver'); }
  if (tCartel > 0) { tCartel -= dt; if (tCartel <= 0) $('cartel').classList.remove('ver'); }
  escena.actualizar(dt, camara);
  ambiente.actualizar(dt, camara);
  efectos.actualizar(dt);
  dibujoEnemigos.actualizar(estado === 'jugando' || estado === 'fin' ? dt : 0);
  if (partida) dibujoPruebas.actualizar(dt, partida.mundo.t);
  musica.actualizar();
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
// caché de los archivos (sw.js): la segunda vez carga al momento, y se puede jugar sin conexión a lo ya visitado
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('Sin caché de archivos:', e.message));
}
(async () => {
  ajustarTamano();
  const ayuda = tactil
    ? 'Joystick a la izquierda para moverte, botón grande para saltar (mantenlo para llegar más alto), botón pequeño para agacharte y arrastra a la derecha para girar la cámara.'
    : 'WASD o flechas para moverte, Espacio para saltar (mantenlo para llegar más alto), Mayús o C para agacharte, arrastra con el ratón o Q/E para girar la cámara, Esc para pausa. También con mando (A saltar, B agacharse).';
  $('ayuda-controles').textContent = ayuda;
  try {
    const v = await (await fetch('MUNDOS_VERSION.json')).json();
    $('txt-version').textContent = `Niveles de Mundos- ${v.commit.slice(0, 8)} · calidad ${nivelCalidad}`;
  } catch (e) { /* sin versión */ }
  carga('Cargando personajes…', 0.05);
  personajes = await (await fetch('personajes/indice.json')).json();
  const cargaPersonaje = cargarPersonaje();
  // la fase de la dirección (?fase=prado-1) o la última abierta
  // ?azar=semilla&mundo=desierto&dif=0.5: una fase aleatoria concreta (el enlace de «compartir»)
  const mAzar = MUNDOS.find(m => m.id === params.get('mundo')) || MUNDOS[0];
  const pedida = params.get('azar') ? faseAleatoria(mAzar, +(params.get('dif') || 0.3), parseInt(params.get('azar'), 10) || semillaAlAzar()) : fasePorId(params.get('fase'));
  const ultima = [...FASES].reverse().find(f => abierta(progreso, f)) || FASES[0];
  await prepararFase(pedida || ultima);
  mundoElegido = fase.mundo; azar.mundo = fase.mundo;
  await cargaPersonaje;
  requestAnimationFrame(bucle);
  if (pedida) { $('pantalla-carga').hidden = true; jugar(); }
  else { estado = 'menu'; mostrar('inicio'); musica.nivel(0.55); }
  // Gancho para las pruebas (tools/probar-navegador.mjs): avanza la simulación «segundos» con una entrada fija,
  // sin depender de los fps del navegador (sin GPU, Chromium dibuja a ~1 fps)
  window.__juego = {
    partida: () => partida, estado: () => estado, fase: () => fase, esc: () => esc, renderer, escena, camara, controles, dibujoEnemigos,
    congelar(v) { congelado = !!v; },
    // estado de las ayudas y la música (pruebas)
    extra: () => ({ demo: !!demo, guia: !$('hud-guia').hidden, guiaTxt: $('txt-guia').textContent, musica: musica.tema && musica.tema.bpm, verPausa: !$('btn-ver-pausa').hidden, guiaVisible: [guiaFantasma.raiz.visible, !!guiaFantasma.modelo, demo && +(partida.mundo.t - demo.t0).toFixed(1), demo && demo.tiempo], guiaPos: guiaFantasma.raiz.position.toArray().map(v => +v.toFixed(1)), jugador: partida.cuerpo.pos }),
    // lleva al personaje a un punto (para las capturas de los elementos)
    situar(x, z, rumbo, y) { situar(partida.cuerpo, partida.mundo, x, z, rumbo, y); camCtl.colocar(partida.cuerpo); },
    // el bot juega «segundos» (o hasta que «parar(partida)» diga basta), con la cámara siguiéndolo (capturas)
    async jugarBot(segundos, parar) {
      const { Bot } = await import('./bot.js');
      if (!this._bot) this._bot = new Bot(esc.juego, partida.mundo, { peligros: partida.peligros });
      const bot = this._bot;
      for (let t = 0, k = 0; t < segundos; t += DT, k++) {
        partida.paso(bot.decidir(partida.cuerpo, DT), DT);
        if (k % 2 === 0) { camCtl.actualizar(DT * 2, partida.cuerpo, { camara: { x: 0, y: 0 } }); personaje.actualizar(DT * 2, partida.cuerpo, sueloBajo(partida.mundo, partida.cuerpo.pos.x, partida.cuerpo.pos.z, partida.cuerpo.pos.y + 0.1).h, AJUSTES.V_SALTO); }
        if (parar && parar(partida)) break;
      }
      const c = partida.cuerpo; return { x: c.pos.x, y: c.pos.y, z: c.pos.z, modo: c.modo, plataforma: c.plataforma && c.plataforma.id };
    },
    simular(ent, segundos) {
      let pulsado = !!ent.saltoPulsado, t = 0;
      while (t < segundos) {
        const dir = camCtl.direccion({ x: ent.x || 0, y: ent.y || 0 });
        partida.paso({ x: dir.x, z: dir.z, salto: !!ent.salto, saltoPulsado: pulsado, agachar: !!ent.agachar }, DT);
        pulsado = false; t += DT;
        if (Math.round(t / DT) % 2 === 0) { camCtl.actualizar(DT * 2, partida.cuerpo, { camara: { x: 0, y: 0 } }); personaje.actualizar(DT * 2, partida.cuerpo, sueloBajo(partida.mundo, partida.cuerpo.pos.x, partida.cuerpo.pos.z, partida.cuerpo.pos.y + 0.1).h, AJUSTES.V_SALTO); }
      }
      const c = partida.cuerpo;
      return { x: c.pos.x, y: c.pos.y, z: c.pos.z, enSuelo: c.enSuelo, monedas: partida.cogidas, caidas: partida.caidas };
    }
  };
})().catch(e => { console.error(e); carga('Error al cargar: ' + e.message, 0); });
