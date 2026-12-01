// Prepara los aldeanos de Armaduras-glb para el juego (móvil incluido):
//   - deja solo las animaciones que usa el juego
//   - simplifica la malla, une piezas del mismo material bajo el mismo hueso y reduce las texturas a 256 px (WebP)
//   - comprime con meshopt (el juego carga con MeshoptDecoder)
//   - copia la miniatura de cada uno y escribe personajes/indice.json
// Uso: node tools/preparar-personajes.mjs [carpeta con los .glb exportados] [ids separados por comas]
//   por defecto ../Armaduras-glb/personajes/aldeanos (el repositorio al lado de este)
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, weld, simplify, join, prune, dedup, textureCompress, quantize, meshopt, palette } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ORIGEN = path.resolve(process.argv[2] || path.join(RAIZ, '../Armaduras-glb/personajes/aldeanos'));
const SOLO = process.argv[3] ? process.argv[3].split(',') : null;
const DESTINO = path.join(RAIZ, 'personajes');
const CLIPS = ['idle', 'walk', 'run', 'jump', 'victory', 'backflip', 'crouch', 'swim'];

await MeshoptSimplifier.ready; await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

fs.mkdirSync(DESTINO, { recursive: true });
const exportados = JSON.parse(fs.readFileSync(path.join(ORIGEN, 'exportados.json'), 'utf8'));
const indice = [];
for (const p of exportados) {
  const id = p.archivo.replace(/\.glb$/, '');
  if (SOLO && !SOLO.includes(id)) continue;
  const doc = await io.read(path.join(ORIGEN, p.archivo));
  const root = doc.getRoot();
  for (const a of root.listAnimations()) if (!CLIPS.includes(a.getName())) a.dispose();
  // altura real (de la caja de las posiciones, ya en metros) antes de tocar nada
  await doc.transform(
    dequantize(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.3, error: 0.004 }),
    palette({ min: 2 }),
    join({ keepNamed: false }),
    dedup(), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256], quality: 80 }),
    quantize(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );
  const salida = path.join(DESTINO, p.archivo);
  await io.write(salida, doc);
  let tris = 0, mallas = 0;
  for (const m of root.listMeshes()) for (const pr of m.listPrimitives()) { mallas++; const ind = pr.getIndices(); tris += (ind ? ind.getCount() : pr.getAttribute('POSITION').getCount()) / 3; }
  const kb = Math.round(fs.statSync(salida).size / 1024);
  console.log(`${p.archivo}: ${kb} KB · ${Math.round(tris / 1000)}k triángulos · ${mallas} piezas · ${root.listAnimations().map(a => a.getName()).join(' ')}`);
  // miniatura para el menú (la hace el exportador de Armaduras-glb)
  const mini = path.join(ORIGEN, id + '.jpg');
  if (fs.existsSync(mini)) { fs.mkdirSync(path.join(DESTINO, 'miniaturas'), { recursive: true }); fs.copyFileSync(mini, path.join(DESTINO, 'miniaturas', id + '.jpg')); }
  indice.push({ id, archivo: 'personajes/' + p.archivo, miniatura: 'personajes/miniaturas/' + id + '.jpg', nombre: p.nombre.replace(/ \/.*/, ''), genero: p.genero, kb });
}
// (los personajes propios del juego, como el armadillo de tools/personajes/, se conservan: «propio»)
if (!SOLO) {
  const antes = fs.existsSync(path.join(DESTINO, 'indice.json')) ? JSON.parse(fs.readFileSync(path.join(DESTINO, 'indice.json'), 'utf8')) : [];
  fs.writeFileSync(path.join(DESTINO, 'indice.json'), JSON.stringify(indice.concat(antes.filter(p => p.propio)), null, 2));
}
