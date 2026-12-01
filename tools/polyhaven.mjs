// Texturas de Poly Haven (polyhaven.com, licencia CC0) para las pruebas: se bajan a 1K (color, normal OpenGL y
// rugosidad) en polyhaven/<id>/ y se apunta en polyhaven/texturas.json qué es cada una, sus autores y la licencia.
//   node tools/polyhaven.mjs            (baja las que falten)
// Para cambiar o añadir una, edita USOS y vuelve a lanzarlo.
import fs from 'node:fs';
import path from 'node:path';

// qué textura va a cada cosa: roca y suelo de cada bioma, y la madera
export const USOS = {
  'roca.templado': 'rock_wall_02', 'roca.otono': 'mossy_rock', 'roca.desierto': 'sandstone_cracks', 'roca.nevado': 'rock_boulder_dry', 'roca.volcanico': 'cliff_side',
  'suelo.templado': 'leafy_grass', 'suelo.otono': 'leaves_forest_ground', 'suelo.desierto': 'coast_sand_01', 'suelo.nevado': 'snow_02', 'suelo.volcanico': 'burned_ground_01',
  'tablon': 'weathered_brown_planks', 'corteza': 'bark_brown_02', 'madera': 'rough_wood'
};
const MAPAS = { color: 'Diffuse', normal: 'nor_gl' };   // (sin rugosidad: con un valor fijo basta, y pesa)
const RAIZ = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'polyhaven');

const json = async url => { const r = await fetch(url, { headers: { 'User-Agent': 'plataformas-reales-tools' } }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };
fs.mkdirSync(RAIZ, { recursive: true });
const lista = {};
for (const id of [...new Set(Object.values(USOS))]) {
  const [info, files] = await Promise.all([json(`https://api.polyhaven.com/info/${id}`), json(`https://api.polyhaven.com/files/${id}`)]);
  const dir = path.join(RAIZ, id); fs.mkdirSync(dir, { recursive: true });
  for (const [nombre, clave] of Object.entries(MAPAS)) {
    const dest = path.join(dir, `${nombre}.jpg`);
    if (fs.existsSync(dest)) continue;
    const r = await fetch(files[clave]['1k'].jpg.url);
    if (!r.ok) throw new Error(`${id} ${clave}: ${r.status}`);
    fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
    // (recomprimida: calidad 78, para que pese menos en el móvil)
    try { (await import('node:child_process')).execFileSync('convert', [dest, '-strip', '-sampling-factor', '4:2:0', '-quality', '78', '-interlace', 'JPEG', dest]); } catch { console.warn('sin ImageMagick: se queda como viene'); }
    console.log('⬇', id, nombre);
  }
  lista[id] = { nombre: info.name, autores: Object.keys(info.authors || {}), licencia: 'CC0', url: `https://polyhaven.com/a/${id}` };
}
fs.writeFileSync(path.join(RAIZ, 'texturas.json'), JSON.stringify({ usos: USOS, texturas: lista }, null, 2) + '\n');
console.log(Object.keys(lista).length, 'texturas en', RAIZ);
