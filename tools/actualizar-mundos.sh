#!/usr/bin/env bash
# Copia en este juego los módulos de Mundos- (generador y dibujo de escenarios) y fija la versión.
#
#   tools/actualizar-mundos.sh [rama|commit] [carpeta-de-Mundos-]
#
# Sin carpeta, clona https://github.com/narcimarquez-eng/Mundos- en un temporal. Copia js/, assets/ y glb/ con las
# MISMAS rutas que en Mundos- (sus módulos piden 'assets/…' y 'js/…' relativos a la página) y escribe el commit en
# MUNDOS_VERSION.json. Las fases son semillas fijas: si el generador cambia, los niveles cambian, así que tras
# actualizar hay que pasar las pruebas (npm test) para ver que todas las fases siguen siendo jugables.
set -euo pipefail
REF="${1:-claude/world-generator-viewer-kk0hn3}"
ORIGEN="${2:-}"
JUEGO="$(cd "$(dirname "$0")/.." && pwd)"
if [ -z "$ORIGEN" ]; then
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  git clone -q --depth 1 --branch "$REF" https://github.com/narcimarquez-eng/Mundos- "$TMP/Mundos-" 2>/dev/null \
    || { git clone -q https://github.com/narcimarquez-eng/Mundos- "$TMP/Mundos-" && git -C "$TMP/Mundos-" checkout -q "$REF"; }
  ORIGEN="$TMP/Mundos-"
else
  git -C "$ORIGEN" checkout -q "$REF"
fi
COMMIT="$(git -C "$ORIGEN" rev-parse HEAD)"

# Módulos que usa el juego: núcleo, dibujo 3D y lo que este carga (pradera, rocas, agua, cielo, pueblos…)
JS="escenario-core escena-3d vegetacion pradera pradera-atlas suelos rocas agua cielo-foto pueblos3d texturas-lib
    casa-madera puestos-datos three-puente arboles pueblo-edits casas-glb village-core"
rm -rf "$JUEGO/js" "$JUEGO/assets" "$JUEGO/glb"
mkdir -p "$JUEGO/js" "$JUEGO/glb"
for f in $JS; do cp "$ORIGEN/js/$f.js" "$JUEGO/js/"; done
# En Node, los scripts de Mundos- (UMD) se cargan con require(): el juego es "type": "module"
echo '{ "type": "commonjs" }' > "$JUEGO/js/package.json"
cp -r "$ORIGEN/assets" "$JUEGO/assets"
for d in arboles pueblo edificios; do cp -r "$ORIGEN/glb/$d" "$JUEGO/glb/$d"; done
cp "$ORIGEN"/glb/*.glb "$JUEGO/glb/"   # puentes y muelles (los ríos del valle los usan)

cat > "$JUEGO/MUNDOS_VERSION.json" <<JSON
{
  "repositorio": "narcimarquez-eng/Mundos-",
  "rama": "$REF",
  "commit": "$COMMIT",
  "copiado": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "nota": "js/, assets/ y glb/ son copia de Mundos-: no se editan aquí, se actualizan con tools/actualizar-mundos.sh"
}
JSON
# la caché del service worker va ligada a esta versión: así los jugadores bajan los archivos nuevos
sed -i "s/^const MUNDOS = '.*';/const MUNDOS = '${COMMIT:0:8}';/" "$JUEGO/sw.js"
echo "Mundos- $REF @ ${COMMIT:0:8} copiado en $JUEGO ($(du -sh "$JUEGO/js" "$JUEGO/assets" "$JUEGO/glb" | awk '{print $1}' | paste -sd+))"
