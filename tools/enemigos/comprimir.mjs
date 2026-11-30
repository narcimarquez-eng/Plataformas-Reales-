// Comprime los enemigos que exporta modelar.py (enemigos/*.glb): une las piezas con el mismo material cuando no se
// animan por separado, quita lo repetido, cuantiza y comprime con meshopt (el juego carga con MeshoptDecoder).
//   node tools/enemigos/comprimir.mjs
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, quantize, meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const f of fs.readdirSync('enemigos').filter(f => f.endsWith('.glb'))) {
  const ruta = 'enemigos/' + f, antes = fs.statSync(ruta).size;
  const doc = await io.read(ruta);
  await doc.transform(weld(), dedup(), prune({ keepAttributes: true }), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(ruta, doc);
  console.log(f, Math.round(antes / 1024), '→', Math.round(fs.statSync(ruta).size / 1024), 'KB');
}
