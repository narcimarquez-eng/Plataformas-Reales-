// Servidor estático para probar el juego: node tools/servir.mjs [puerto]
// (los módulos y los .glb no se pueden abrir como archivo: hace falta servirlos por web)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

export function servir(puerto = 0) {
  const s = http.createServer((req, res) => {
    let f = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(RAIZ)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f)) { res.writeHead(404); return res.end('No existe'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok => s.listen(puerto, () => ok(s)));
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const s = await servir(+process.argv[2] || 8080);
  console.log(`Juego en http://localhost:${s.address().port}/`);
}
