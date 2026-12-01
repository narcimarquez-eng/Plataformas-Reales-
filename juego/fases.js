// Mundos y fases. Cada fase es una semilla fija del generador de Mundos- (plantilla 'plataformas'): el mismo
// número da siempre el mismo nivel con la versión copiada en js/ (MUNDOS_VERSION.json).
// bioma y dificultad se pasan al generador. Las semillas que se juegan están en semillas.js: las elige
// tools/elegir-semillas.mjs entre las de aquí (o las siguientes) comprobando que el bot pasa la fase sin caerse.
import { SEMILLAS } from './semillas.js';

// luz: hora dorada de la fase, [al empezar, a los 10 minutos] (el sol se mueve despacio mientras se juega): por la
// tarde (sol bajando) o al amanecer (sol subiendo), con el sol a 5–10° y sombras largas.
// tono: color del sol, de la luz del cielo y del suelo, y de la niebla en esa hora dorada.
// habilidades: las que tiene el jugador en el mundo (cada uno añade la suya a las de los anteriores; el doble salto,
// desde el principio); nivel: las que se le dicen al generador para poner obstáculos (los niveles no dependen de que
// el jugador tenga más);
// estreno: lo que se cuenta la primera vez que se entra en el mundo.
export const MUNDOS = [
  { id: 'prado', tono: { sol: '#ffb36b', cielo: '#ffd9b0', suelo: '#6a5a3a', niebla: '#e8bf92' }, luz: [16.95, 17.5], nombre: 'Prado', icono: '🌿', bioma: 'templado', color: '#5cb85c',
    habilidades: ['salto_largo', 'doble_salto'], nivel: ['salto_largo'],
    estreno: { titulo: 'Saltos de todo tipo', texto: 'En el aire, vuelve a pulsar saltar para un doble salto. Corriendo, agáchate y salta para un salto largo; quieto, para una voltereta muy alta. Choca contra un borde en el aire y agárrate; empuja hacia él para subir. Y si caes al agua, nada. Ojo con los escarabajos cornudos: si te ven delante, rascan el suelo y embisten. Sáltalos, o cae encima de ellos para quitarlos de en medio.' },
    fases: [101, 102, 103, 104, 105] },
  { id: 'otono', tono: { sol: '#ffa65a', cielo: '#ffd0a0', suelo: '#6e4a2c', niebla: '#e2b183' }, luz: [16.9, 17.45], nombre: 'Otoño', icono: '🍂', bioma: 'otono', color: '#d9822b',
    habilidades: ['salto_largo', 'doble_salto', 'salto_pared'], nivel: ['salto_largo', 'salto_pared'],
    estreno: { titulo: 'Nueva habilidad: salto de pared', texto: 'Salta contra una pared de roca: te quedas pegado un momento. Vuelve a saltar y rebotas hacia el otro lado. Así se suben las chimeneas. Por algunas cuestas bajan rodando castañas y troncos: sáltalos. Los erizos se hacen una bola de púas si te acercas: entonces no les caigas encima.' },
    fases: [201, 202, 203, 204, 205] },
  { id: 'desierto', tono: { sol: '#ffbe78', cielo: '#ffe0b8', suelo: '#8a6a44', niebla: '#f0cfa2' }, luz: [6.55, 7.05], nombre: 'Desierto', icono: '🏜️', bioma: 'desierto', color: '#e0b25a',
    habilidades: ['salto_largo', 'doble_salto', 'salto_pared', 'deslizar'], nivel: ['salto_largo', 'salto_pared', 'deslizar'],
    estreno: { titulo: 'Nueva habilidad: deslizarse', texto: 'Por las laderas de arena se baja deslizándose: dirige con el mando y salta al final. Corriendo, agáchate para deslizarte por el suelo. Las corrientes de aire caliente te levantan. Cuidado con los pinchos: sáltalos o espera a que se escondan. Los escorpiones pican si te pones delante: cuando levantan la cola, ni encima.' },
    fases: [301, 302, 303, 304, 305] },
  { id: 'nieve', tono: { sol: '#ffc58e', cielo: '#ffe3cc', suelo: '#8a8da0', niebla: '#f1d6c2' }, luz: [6.6, 7.1], nombre: 'Nieve', icono: '❄️', bioma: 'nevado', color: '#9fc6e8',
    habilidades: ['salto_largo', 'doble_salto', 'salto_pared', 'deslizar', 'impulso'], nivel: ['salto_largo', 'salto_pared', 'deslizar', 'doble_salto'],
    estreno: { titulo: 'Nueva habilidad: impulso en el aire', texto: 'En el aire, pulsa agacharse para lanzarte hacia delante (una vez por salto): con el doble salto llegas mucho más lejos. Ojo con el hielo: resbala, frena con tiempo. Sobre algunos puentes se balancean troncos: espera tu momento y pasa corriendo. Los pingüinos te tiran bolas de nieve: no te quedes quieto.' },
    fases: [401, 402, 403, 404, 405] },
  { id: 'volcan', tono: { sol: '#ff8a4a', cielo: '#ffb48a', suelo: '#4a2a22', niebla: '#c9785a' }, luz: [17.1, 17.6], nombre: 'Volcán', icono: '🌋', bioma: 'volcanico', color: '#d9534f',
    habilidades: ['salto_largo', 'doble_salto', 'salto_pared', 'deslizar', 'impulso', 'planeador'], nivel: ['salto_largo', 'salto_pared', 'deslizar', 'doble_salto', 'planeador'],
    estreno: { titulo: 'Nueva habilidad: planeador', texto: 'Cayendo, mantén pulsado saltar para planear y llegar muy lejos. Los géiseres te lanzan hacia arriba: planea desde lo alto. La lava no se nada. Las llamaradas salen y se apagan: pasa cuando no quemen. Los gólems de magma golpean el suelo y sale una onda de fuego: sáltala.' },
    fases: [501, 502, 503, 504, 505] }
];

// Nombres de las habilidades y potenciadores (para el marcador)
export const NOMBRES = { salto_largo: 'Salto largo', salto_pared: 'Salto de pared', deslizar: 'Deslizarse', doble_salto: 'Doble salto',
  planeador: 'Planeador', impulso: 'Impulso en el aire', velocidad: 'Velocidad', iman: 'Imán de monedas' };

// Lista plana de fases con su dificultad: sube poco a poco de la primera del Prado (0) a la última del Volcán (1)
export const FASES = [];
export const SEMILLAS_BASE = {};
MUNDOS.forEach((m, im) => m.fases.forEach((base, k) => {
  const n = im * m.fases.length + k, total = MUNDOS.length * m.fases.length, id = `${m.id}-${k + 1}`;
  const elegida = SEMILLAS && SEMILLAS.fases && SEMILLAS.fases[id];
  SEMILLAS_BASE[id] = base;
  FASES.push({ id, mundo: m, numero: k + 1, semilla: elegida ? elegida.semilla : base, dificultad: +(n / (total - 1)).toFixed(3) });
}));
export const fasePorId = id => FASES.find(f => f.id === id);

// Fase aleatoria: cualquier semilla del generador, con el bioma y las habilidades de un mundo y la dificultad que se
// elija (0–1). No cuenta para abrir mundos, pero guarda su récord y su fantasma (su id lleva mundo, dificultad y semilla).
export function faseAleatoria(mundo, dificultad, semilla) {
  const d = Math.round(Math.min(1, Math.max(0, dificultad)) * 100) / 100;
  return { id: `azar-${mundo.id}-${Math.round(d * 100)}-${semilla}`, mundo, numero: '🎲', semilla, dificultad: d, aleatoria: true };
}
export const semillaAlAzar = () => 1 + Math.floor(Math.random() * 999998);
export function nombreDificultad(d) {
  return d < 0.15 ? 'Paseo' : d < 0.35 ? 'Fácil' : d < 0.6 ? 'Normal' : d < 0.85 ? 'Difícil' : 'Muy difícil';
}

// Opciones para Escenario.crear. mundo y habilidades son del encargo nuevo a Mundos- (cada fase, un mundo pequeño con
// obstáculos de las habilidades del mundo): una versión de Mundos- que no las conozca las ignora.
export function opcionesFase(f) {
  // (pruebas: de 6 a 10 pruebas en estanques según la dificultad; cuevas: montañas con túnel y desfiladeros. Mundos- aún
  // no los combina: la 2.ª y la 4.ª fase de cada mundo, con cuevas; las demás, con pruebas)
  const cuevas = f.numero === 2 || f.numero === 4;
  return { plantilla: 'plataformas', semilla: f.semilla, bioma: f.mundo.bioma, dificultad: f.dificultad, mundo: true, habilidades: f.mundo.nivel, ...(cuevas ? { cuevas: true } : { pruebas: true }) };
}

// Tiempo para la estrella de tiempo: el del bot (que va derecho pero sin atajos) con un 30 % de margen, o, sin
// él, a partir del recorrido (≈ 4 m/s de media contando los saltos). Redondeado a 5 s.
export function tiempoOro(esc, fase) {
  const elegida = fase && SEMILLAS && SEMILLAS.fases && SEMILLAS.fases[fase.id];
  const t = elegida && elegida.semilla === fase.semilla && elegida.tiempoBot ? elegida.tiempoBot * 1.3 : ((esc.juego || {}).recorrido || 500) / 4.2;
  return Math.ceil(t / 5) * 5;
}

// --- Progreso (localStorage; si no se puede guardar, el juego sigue sin guardar) ---
const CLAVE = 'plataformas-reales.progreso.v1';
export function leerProgreso() {
  const nuevo = () => ({ fases: {}, personaje: 'streetwear', ajustes: {}, vistos: {} });
  try { return Object.assign(nuevo(), JSON.parse(localStorage.getItem(CLAVE) || '{}')); }
  catch (e) { return nuevo(); }
}
export function guardarProgreso(p) { try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch (e) { /* sin guardado */ } }

// Guarda un resultado y dice si es récord
export function apuntarResultado(p, faseId, res) {
  const a = p.fases[faseId] || {};
  const record = !a.tiempo || res.tiempo < a.tiempo;
  p.fases[faseId] = {
    estrellas: Math.max(a.estrellas || 0, res.estrellas),
    tiempo: record ? +res.tiempo.toFixed(2) : a.tiempo,
    monedas: Math.max(a.monedas || 0, res.monedas),
    gemas: Array.from(new Set([...(a.gemas || []), ...(res.gemas || [])])),
    totalGemas: res.totalGemas || a.totalGemas || 0
  };
  guardarProgreso(p);
  return record;
}

// Una fase está abierta si es la primera o la anterior está pasada. Un mundo, si su primera fase lo está.
export function abierta(p, f) {
  const i = FASES.indexOf(f);
  return i === 0 || !!p.fases[FASES[i - 1].id];
}
export function gemasMundo(p, m) {
  return m.fases.reduce((s, _, k) => { const r = p.fases[`${m.id}-${k + 1}`] || {}; return [s[0] + (r.gemas || []).length, s[1] + (r.totalGemas || 0)]; }, [0, 0]);
}

// --- Fantasma del récord: posiciones a 10 por segundo, guardadas aparte (una clave por fase) ---
const CLAVE_FANTASMA = 'plataformas-reales.fantasma.';
export function leerFantasma(faseId) { try { return JSON.parse(localStorage.getItem(CLAVE_FANTASMA + faseId) || 'null'); } catch (e) { return null; } }
export function guardarFantasma(faseId, f) { try { localStorage.setItem(CLAVE_FANTASMA + faseId, JSON.stringify(f)); } catch (e) { /* sin sitio */ } }

export function estrellasMundo(p, m) {
  return m.fases.reduce((s, _, k) => s + ((p.fases[`${m.id}-${k + 1}`] || {}).estrellas || 0), 0);
}

// --- Personajes que se ganan: 4 desde el principio; el resto con estrellas o con gemas de las 25 fases ---
export const DESBLOQUEOS = {
  college: { estrellas: 6 }, biker: { estrellas: 12 }, worker: { estrellas: 20 }, winter: { estrellas: 30 },
  trench: { estrellas: 42 }, suit: { estrellas: 55 }, chic_dress: { gemas: 15 }, doctor: { gemas: 45 }
};
// estrellas y gemas de las fases fijas (las aleatorias no cuentan)
export function totales(p) {
  let estrellas = 0, gemas = 0;
  for (const f of FASES) { const r = p.fases[f.id]; if (r) { estrellas += r.estrellas || 0; gemas += (r.gemas || []).length; } }
  return { estrellas, gemas, maxEstrellas: FASES.length * 3, maxGemas: FASES.length * 3 };
}
export function personajeAbierto(p, id, t = totales(p)) {
  const r = DESBLOQUEOS[id];
  return !r || ((!r.estrellas || t.estrellas >= r.estrellas) && (!r.gemas || t.gemas >= r.gemas));
}
export const textoRequisito = id => { const r = DESBLOQUEOS[id]; return !r ? '' : r.estrellas ? `★ ${r.estrellas}` : `💎 ${r.gemas}`; };
