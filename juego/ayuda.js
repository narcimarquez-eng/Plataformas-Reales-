// «Ver cómo se pasa»: el bot juega el tramo siguiente desde donde está el jugador, en una copia de la partida que
// empieza a la misma hora del mundo (así las plataformas que se mueven y los géiseres van igual), y se graba como un
// fantasma. Se para al pasar el siguiente punto de control (o la meta) y un poco más. Si el jugador está en el aire o
// sobre una plataforma que se mueve, o el bot no lo pasa desde ahí, se prueba desde el último punto de control.
// Sin three.js ni DOM.
import { Partida } from './nivel.js';
import { Bot } from './bot.js';
import { Grabador } from './fantasma.js';
import { situar } from './fisica.js';

// desde: { x, y, z, rumbo, t (hora del mundo), orden (último punto de control tocado), enSuelo, fuera: [ids de peligros quitados],
//          enemigos (los de la partida del jugador, que se copian) }
// control: { x, z, rumbo } (el último punto de control)
// Devuelve los datos del fantasma (con t0 = hora del mundo en que empieza) o null si el bot no lo pasa sin caerse.
export function demostracion(E, esc, habilidades, desde, control, opts = {}) {
  const intentos = desde.enSuelo === false ? [] : [desde];
  if (control) intentos.push({ ...control, y: null, t: desde.t, orden: desde.orden, control: true });
  for (const d of intentos) { const r = intentar(E, esc, habilidades, d, opts); if (r) return r; }
  return null;
}

function intentar(E, esc, habilidades, desde, opts) {
  const DT = 1 / 120, tMax = opts.tMax || 50, despues = 1.5;
  let fin = null, cae = false, t = 0;
  const p = new Partida(E, esc, {
    habilidades,
    alEvento: (tipo, d) => {
      if ((tipo === 'control' && d.orden > (desde.orden || 0)) || tipo === 'meta') fin = fin == null ? t + despues : fin;
      if (tipo === 'reaparece' || tipo === 'golpe') cae = true;
    }
  });
  p.mundo.t = desde.t; p.mundo.actualizar(0);   // las plataformas que se mueven, donde están ahora
  // los puntos de control ya pasados no cuentan
  for (const k of p.controles) if (k.orden <= (desde.orden || 0)) k.tocado = true;
  // los bichos que el jugador ya ha quitado de en medio
  for (const q of p.peligros) if ((desde.fuera || []).includes(q.id)) q.vivo = false;
  // los enemigos, como están ahora en la partida del jugador
  if (desde.enemigos) { p.enemigos = desde.enemigos.clonar(); p.enemigos.mundo = p.mundo; }
  situar(p.cuerpo, p.mundo, desde.x, desde.z, desde.rumbo, desde.y);
  if (!desde.control && p.cuerpo.plataforma && p.mundo.moviles.includes(p.cuerpo.plataforma)) return null;
  const bot = new Bot(esc.juego, p.mundo, { peligros: p.peligros, enemigos: p.enemigos });
  bot.recolocar(p.cuerpo.pos);
  const g = new Grabador(0.05);
  for (; t < tMax && !cae && (fin == null || t < fin); t += DT) {
    p.paso(bot.decidir(p.cuerpo, DT), DT);
    g.grabar(p.cuerpo, t);
    if (p.terminada && fin == null) fin = t + despues;
  }
  if (cae || fin == null) return null;
  const datos = g.datos(t, null); datos.t0 = desde.t; datos.desdeControl = !!desde.control;
  return datos;
}
