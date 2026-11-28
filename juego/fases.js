// Mundos y fases. Cada fase es una semilla fija del generador de Mundos- (plantilla 'plataformas'): el mismo
// número da siempre el mismo nivel con la versión copiada en js/ (MUNDOS_VERSION.json).
// bioma y dificultad se pasan al generador. Las semillas que se juegan están en semillas.js: las elige
// tools/elegir-semillas.mjs entre las de aquí (o las siguientes) comprobando que el bot pasa la fase sin caerse.
import { SEMILLAS } from './semillas.js';

export const MUNDOS = [
  { id: 'prado', nombre: 'Prado', icono: '🌿', bioma: 'templado', color: '#5cb85c',
    fases: [101, 102, 103, 104, 105] },
  { id: 'otono', nombre: 'Otoño', icono: '🍂', bioma: 'otono', color: '#d9822b',
    fases: [201, 202, 203, 204, 205] },
  { id: 'desierto', nombre: 'Desierto', icono: '🏜️', bioma: 'desierto', color: '#e0b25a',
    fases: [301, 302, 303, 304, 305] },
  { id: 'nieve', nombre: 'Nieve', icono: '❄️', bioma: 'nevado', color: '#9fc6e8',
    fases: [401, 402, 403, 404, 405] },
  { id: 'volcan', nombre: 'Volcán', icono: '🌋', bioma: 'volcanico', color: '#d9534f',
    fases: [501, 502, 503, 504, 505] }
];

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

// Opciones para Escenario.crear
export function opcionesFase(f) {
  return { plantilla: 'plataformas', semilla: f.semilla, bioma: f.mundo.bioma, dificultad: f.dificultad };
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
  try { return Object.assign({ fases: {}, personaje: 'streetwear', ajustes: {} }, JSON.parse(localStorage.getItem(CLAVE) || '{}')); }
  catch (e) { return { fases: {}, personaje: 'streetwear', ajustes: {} }; }
}
export function guardarProgreso(p) { try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch (e) { /* sin guardado */ } }

// Guarda un resultado y dice si es récord
export function apuntarResultado(p, faseId, res) {
  const a = p.fases[faseId] || {};
  const record = !a.tiempo || res.tiempo < a.tiempo;
  p.fases[faseId] = {
    estrellas: Math.max(a.estrellas || 0, res.estrellas),
    tiempo: record ? +res.tiempo.toFixed(2) : a.tiempo,
    monedas: Math.max(a.monedas || 0, res.monedas)
  };
  guardarProgreso(p);
  return record;
}

// Una fase está abierta si es la primera o la anterior está pasada. Un mundo, si su primera fase lo está.
export function abierta(p, f) {
  const i = FASES.indexOf(f);
  return i === 0 || !!p.fases[FASES[i - 1].id];
}
export function estrellasMundo(p, m) {
  return m.fases.reduce((s, _, k) => s + ((p.fases[`${m.id}-${k + 1}`] || {}).estrellas || 0), 0);
}
