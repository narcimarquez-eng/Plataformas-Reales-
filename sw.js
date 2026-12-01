// Service worker: guarda lo descargado para que la segunda vez el juego cargue al momento (y sin conexión).
//  - Pesado (texturas, también las de Poly Haven, modelos .glb, personajes y el generador de Mundos-): primero la caché. Va ligado a la versión
//    de Mundos- (la línea MUNDOS la reescribe tools/actualizar-mundos.sh): al cambiar, se borra y se baja de nuevo.
//  - three.js del CDN: primero la caché (la dirección lleva la versión).
//  - El juego (index.html, juego/*.js, *.json…): primero la red, para que los cambios lleguen enseguida; sin red, la caché.
const MUNDOS = '8b5c9c26';
const PERSONAJES = '1';
const PESADO = `pesado-${MUNDOS}-${PERSONAJES}`, THREE = 'three-0.186.1', JUEGO = 'juego';
const RUTAS_PESADAS = /\/(assets|glb|personajes|js|polyhaven)\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (![PESADO, THREE, JUEGO].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

async function primeroCache(nombre, req) {
  const c = await caches.open(nombre);
  const r = await c.match(req);
  if (r) return r;
  const res = await fetch(req);
  if (res.ok && (res.type === 'basic' || res.type === 'cors')) c.put(req, res.clone());
  return res;
}
async function primeroRed(req) {
  const c = await caches.open(JUEGO);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === 'basic') c.put(req, res.clone());
    return res;
  } catch (e) {
    const r = await c.match(req) || await c.match(req, { ignoreSearch: true });
    if (r) return r;
    throw e;
  }
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    const ruta = u.pathname.slice(new URL(self.registration.scope).pathname.length - 1);
    e.respondWith(RUTAS_PESADAS.test(ruta) && !ruta.endsWith('.json') ? primeroCache(PESADO, req) : primeroRed(req));
  } else if (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('/three@0.186.1/')) {
    e.respondWith(primeroCache(THREE, req));
  }
});
