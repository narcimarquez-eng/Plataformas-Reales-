// Pantalla completa y orientación horizontal.
// - En Android (Chrome, Firefox, Samsung) y en el ordenador: la API de pantalla completa; en el móvil además se
//   intenta fijar la orientación en horizontal (solo se deja dentro de la pantalla completa).
// - En el iPhone, Safari no deja poner una página a pantalla completa: hay que añadirla a la pantalla de inicio
//   (manifest.webmanifest y las etiquetas apple-mobile-web-app-*), y entonces se abre sin barras.
// Todas las peticiones tienen que salir de un gesto (toque, clic o tecla).
const doc = document;

export const puedePantallaCompleta = () => !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
export const enPantallaCompleta = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);
// abierta como aplicación instalada (ya sin barras del navegador)
export const comoApp = () => !!(navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);
export const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export async function ponerPantallaCompleta(v, horizontal) {
  try {
    if (v && !enPantallaCompleta()) {
      const el = doc.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      if (horizontal && screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape').catch(() => {});
    } else if (!v && enPantallaCompleta()) {
      if (doc.exitFullscreen) await doc.exitFullscreen(); else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    }
  } catch (e) { /* el navegador no lo deja (sin gesto, o en un marco): se sigue igual */ }
}

export function alCambiarPantalla(fn) {
  doc.addEventListener('fullscreenchange', fn);
  doc.addEventListener('webkitfullscreenchange', fn);
}
