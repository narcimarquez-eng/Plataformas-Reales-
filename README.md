# Plataformas Reales

Juego de plataformas en 3D para móvil y ordenador. Los niveles los genera
[Mundos-](https://github.com/narcimarquez-eng/Mundos-) (plantilla «Plataformas en el terreno») y los personajes son
los aldeanos con ropa actual de [Armaduras-glb](https://github.com/narcimarquez-eng/Armaduras-glb).
JavaScript sin compilación, con three.js 0.186.1 por importmap.

**Jugar en línea:** <https://narcimarquez-eng.github.io/Plataformas-Reales-/> (GitHub Pages, publicado desde la rama
`ccr-063f7737-0xseqy`: cada vez que se sube algo a esa rama la web se actualiza en un par de minutos). En el móvil,
en horizontal; desde el menú del navegador se puede «Añadir a pantalla de inicio».

**Pantalla completa:** botón ⛶ arriba a la derecha o tecla F. En el móvil se pone sola al empezar a jugar (se puede
quitar en Ajustes) y se fija en horizontal. En el iPhone, Safari no lo permite: Compartir → «Añadir a pantalla de
inicio», y desde ese icono se abre sin barras. Instalado así (o con «Instalar aplicación» en Android) arranca a
pantalla completa y en horizontal (`manifest.webmanifest`).

**Carga:** la primera vez se bajan unos 30 MB; después, `sw.js` los guarda en el teléfono y el juego arranca al
momento, también sin conexión (lo ya visitado). Las texturas, los modelos y el generador se guardan ligados a la
versión de Mundos- (al actualizarla, se bajan de nuevo); el código del juego se pide siempre primero a la red.

**Cómo jugar en local:** sirve la carpeta por web (`npm run servir` → <http://localhost:8080>) o publícala en GitHub Pages.
Como usa módulos y modelos `.glb`, no se puede abrir el `index.html` haciendo doble clic.
`?fase=prado-1` en la dirección entra directo en una fase; `?calidad=baja` fuerza una calidad.

| Ordenador | Móvil (en horizontal) | Mando |
|---|---|---|
| WASD o flechas: moverse | Joystick: donde apoyes el dedo, en la mitad izquierda | Stick izquierdo |
| Espacio (o J/K): saltar; mantenerlo, más alto | Botón grande: saltar; mantenerlo, más alto | A o Y |
| Mayús, C o Ctrl: agacharse | Botón pequeño ⤓: agacharse | B, X o gatillos |
| Arrastrar con el ratón, o Q/E: girar la cámara | Arrastrar en la derecha: girar la cámara | Stick derecho |
| Esc o P: pausa | ⏸ arriba a la derecha | Start |

## Qué hay
- **Fase aleatoria** (🎲 en el menú): un nivel nuevo generado al momento con el bioma y las habilidades del mundo que se
  elija (de los abiertos), la dificultad del deslizador (de «Paseo» a «Muy difícil») y una semilla al azar o escrita.
  Al acabar: otra aleatoria, repetir o copiar un enlace que abre esa misma fase
  (`?azar=semilla&mundo=desierto&dif=0.6`). Guarda récord y fantasma, pero no cuenta para abrir mundos.
- **5 mundos × 5 fases**: Prado, Otoño, Desierto, Nieve y Volcán. Cada fase es una semilla fija del generador con
  el bioma del mundo y una dificultad que sube poco a poco de 0 (la primera del Prado: 200 m y 13 saltos) a 1 (la
  última del Volcán: 600 m y casi 60 saltos).
- **Pruebas por el camino** (`juego/pruebas.js`): cada fase tiene de 6 a 10 pruebas (más cuanto más difícil)
  repartidas por el recorrido, sin repetir ninguna en la fase, con el aspecto del resto del mundo: la roca y el suelo
  de cada bioma con texturas de [Poly Haven](https://polyhaven.com) (CC0), pasarelas de tablones sobre postes, troncos con corteza,
  puertas y cajas de madera, bolas y pistones de roca, y muretes de piedra a los lados del estanque. Sin carteles ni
  público: se entra andando y, si caes, vuelves al principio de esa prueba. 12 pruebas de cuatro familias. Agua y
  equilibrio: *piedras traidoras* (algunas se hunden), *troncos locos* (giran y arrastran), *setas gigantes*,
  *balancines*. Cosas que te tiran: *tronco barredor*, *sacos colgantes*, *rocas cuesta abajo*, *pistones de roca*.
  Puertas y laberintos: *muro de puertas* (una buena por muro), *laberinto móvil*. Ritmo: *cintas en contra*, *losas al
  ritmo*. La dificultad cambia medidas,
  velocidades y trampas, y el bot las pasa todas. Para probarlas sueltas: `?fase=prado-2&laboratorio=todas&dif=0.5` (o
  `laboratorio=piedras,setas`). En las fases van en los estanques que reserva Mundos- (su feria de gradas, banderines
  y arco no se pone): si se rodea el estanque saltando el murete, al llegar al final sin cruzar se vuelve al principio
  («¡Sin atajos!») ([capturas](docs/capturas/pruebas-en-fases.jpg)). Para hacer más: `node tools/vista-platos.mjs carpeta desierto-1`.
- **Murallas** (Mundos-, opción `castillos`, parte 1 de 3; [capturas](docs/capturas/murallas.jpg)): en cada fase,
  una muralla sobre un barranco: se pasa bajo el arco de su puerta, se sube por una escalera de piedra, se recorre el
  adarve entre parapetos, se salta un tramo roto y se va de torre en torre (cada una más alta) hasta el otro lado.
  Piedra de cada mundo; en la nieve, con nieve en las almenas.
- **Castillo en la meta e interiores** (Mundos-, castillos parte 2; [capturas](docs/capturas/castillo.jpg)): cada fase
  acaba en un castillo: puerta con rastrillo, patio (con algún bicho de guardia) y torre del homenaje, que se sube por
  una escalera y repisas en zigzag hasta la meta, arriba. Por el camino, pasillos de sillería con antorchas, salas con
  un foso y su puente levadizo, y rastrillos que suben y bajan con su ritmo. Rastrillos y puente son de la física (se
  mueven con `Escenario.estadoMecanismo`): cerrado no se pasa, alzado no se pisa; el bot espera a que estén abiertos
  el rato de cruzar.
- **Castillos de decorado** (castillos parte 3): en lo alto de las colinas, lejos del camino, castillos con su
  torre y bandera, ruinas y murallas que siguen el terreno (unos 3 por fase); solo se ven.
- **Rulo, el armadillo** (personaje propio; [capturas](docs/capturas/armadillo.jpg)): modelado y animado con
  Blender por `tools/personajes/armadillo.py` (por piezas, como los enemigos; ~250 KB). Tiene la habilidad *rodar*:
  agachándose mientras anda se hace bola, rueda hasta 15 m/s (corriendo se va a 8,5), acelera cuesta abajo, se dirige
  bien y tumba a los bichos que se encuentra (salvo a un erizo hecho bola de púas). Las voltereta y el doble salto,
  hecho bola también. Se elige en el menú de personajes (⚡); `personajes/indice.json` lo marca `propio` para que
  `tools/preparar-personajes.mjs` no lo borre al rehacer los aldeanos.
- **Montañas con cueva y desfiladeros** (Mundos-, opción `cuevas`; [capturas](docs/capturas/cuevas-y-desfiladeros.jpg)):
  el camino atraviesa montañas por túneles (de 3,4 a 4,6 m, con tramos estrechos de 1,3 m, salas con un foso que
  saltar, peldaños y antorchas; los largos, a oscuras) y pasa por gargantas entre paredes de 8–12 m con pasos donde
  solo cabe uno (entre dos peñascos, por una grieta o por una cornisa con el vacío al lado). No hay forma de rodearlos.
  Las paredes y el techo son sólidos (`esc.juego.solidos`): saltando te das con la cabeza, y la cámara se acerca bajo
  el techo. En cada fase, entre las pruebas: 1 (2 si la dificultad pasa de 0,5), alternando túnel y desfiladero.
- **Texturas de Poly Haven** (`polyhaven/`, licencia CC0): 13 texturas a 1K (color y normal) para las pruebas: roca y
  suelo de cada bioma (prado: *rock_wall_02* y *leafy_grass*; otoño: *mossy_rock* y *leaves_forest_ground*;
  desierto: *sandstone_cracks* y *coast_sand_01*; nieve: *rock_boulder_dry* y *snow_02*; volcán: *cliff_side* y
  *burned_ground_01*), tablones (*weathered_brown_planks*), corteza (*bark_brown_02*) y madera (*rough_wood*). Cada
  fase carga solo las de su bioma (~2 MB) y el service worker las guarda. Autores y enlaces en
  `polyhaven/texturas.json`; para cambiar o añadir alguna, `USOS` en `tools/polyhaven.mjs` y `node tools/polyhaven.mjs`.
- **Formas de nivel** ([vistas aéreas](docs/capturas/formas-de-nivel.jpg)): según la semilla, la ruta va por una cresta,
  en zigzag por una ladera, por un valle, alrededor de un lago, en terrazas o en espiral alrededor de una montaña (en
  las 25 fases salen las seis). El pueblo, junto a la salida; la primera casa se sube de muchas maneras: rampa,
  escalera, escalera de mano, andamio o piezas apiladas (cajas y barriles, carro con toldo, porche, pacas, huerto, pozo
  o balcón) por el frente, el costado o la esquina ([capturas](docs/capturas/entradas-y-pasos.jpg)).
- **Pasos estrechos**: los pinchos, las llamaradas, los péndulos y los troncos que ruedan están en puentes, pasillos
  entre paredes o cornisas: no se pueden rodear.
- **Cada fase es distinta de principio a fin**: el generador elige por semilla el primer bloque (entre 9 comienzos
  fáciles), el orden de los del medio, el gran final (abismo, pared con repisas, pilares, plataformas móviles,
  escalera de roca, trampolín o géiser, tirolina, grieta-rampa-abismo… y chimenea o planeo si el mundo tiene esa
  habilidad) y la cumbre (meseta ancha, pico estrecho o mirador con vallas). En las 25 fases hay 15 finales y 9
  comienzos distintos ([capturas](docs/capturas/)).
- **Enemigos con habilidades** (`juego/enemigos.js`, modelos hechos con Blender en `enemigos/`): Mundos- dice dónde
  patrullan y el juego decide qué bicho es y cómo se porta; además el juego pone los suyos en los tramos llanos (lejos de
  los saltos), de 3 en las primeras fases a 9 en las últimas. Cada mundo estrena el suyo y en los de después salen
  también los de antes: el **escarabajo cornudo** (Prado) rasca el suelo y embiste si te ve delante; el **erizo**
  (Otoño) se hace una bola de púas si te acercas; el **escorpión** (Desierto) levanta la cola y pica delante; el
  **pingüino** (Nieve) tira bolas de nieve adonde vas (solo desequilibran); el **gólem de magma** (Volcán) golpea el
  suelo y sale una onda de fuego que hay que saltar. Caerles encima los quita, salvo cuando se protegen (bola de púas,
  cola levantada, brazos arriba). [Modelos](docs/capturas/enemigos-blender.jpg) y [en el juego](docs/capturas/enemigos-juego.jpg).
  Los modelos se rehacen con `python tools/enemigos/modelar.py` (bpy, Blender como módulo de Python: piezas
  colgadas unas de otras, animaciones andar/quieto/prepara/ataque y sombreado en los vértices) y
  `node tools/enemigos/comprimir.mjs`; `node tools/vista-enemigos.mjs carpeta fase…` los fotografía en el juego.
- **Peligros** (los pone Mundos-; aquí, el choque en `juego/peligros.js`): Otoño estrena castañas y troncos que bajan
  rodando por las cuestas; Desierto, pinchos fijos o que salen y se esconden; Nieve, troncos que se balancean sobre el
  camino; Volcán, llamaradas que salen y se apagan. Lo que rueda y los troncos empujan (y pueden tirarte al vacío);
  los pinchos y el fuego devuelven al punto de control. Siempre lejos de los saltos y con hueco para pasar. El bot
  esquiva peligros y enemigos: predice dónde estarán (los peligros son una función del tiempo; los enemigos se copian
  y se simulan a la vez) y salta, rodea o espera.
- **Movimiento**: carrera con inercia y derrape al cambiar de sentido, salto de altura variable (soltar pronto =
  salto corto), 0,12 s de margen para saltar después de dejar el borde y salto guardado si se pulsa hasta 0,14 s
  antes de tocar el suelo. Control en el aire.
- **Mecánicas y habilidades por mundo** (todo en [docs/HABILIDADES.md](docs/HABILIDADES.md)): salto largo, voltereta,
  agarre a bordes y nadar desde el principio; salto de pared (Otoño), deslizarse (Desierto), doble salto (Nieve) y
  planeador (Volcán). Además trampolines, géiseres, viento, plataformas que se mueven y que caen, tirolinas,
  potenciadores (velocidad, doble salto, planeador, imán), 3 gemas por fase y el fantasma del récord. Cada mundo
  presenta su habilidad la primera vez que se entra. Los elementos nuevos los pone el generador de Mundos- (encargo en
  marcha en su rama `claude/plataformas-juego`); el juego ya los lee y los simula.
- **Física medida para `Escenario.SALTO`** (5 m de largo y 2,4 m de subida): con carrerilla se pasan 5,8 m subiendo
  2,4 m a la vez, y a la misma altura más de 7 m. Así sobra margen para lo que el generador da por jugable.
- **Colisiones** con el terreno (mapa de alturas: se suben peldaños de 45 cm andando, lo demás saltando; las cuestas
  de más de 52° no se bajan andando, se cae) y con las plataformas giradas (cajas las de madera y de colores, elipses
  los islotes y las piedras, igual que se dibujan). Las repisas de madera se atraviesan desde abajo y se pisan al caer
  encima.
- **Caídas**: al agua, al vacío (6 m por debajo del último suelo) o a un hoyo junto a la ruta del que no se sale
  (2,8 m por debajo del camino) → vuelta al último punto de control.
- **Monedas, cronómetro y estrellas**: una por llegar, otra por el tiempo (el del bot + 30 %) y otra por coger el 80 %
  de las monedas. Récords y estrellas guardados en el navegador; cada fase abre la siguiente.
- **Cámara** en tercera persona: se pone sola detrás de la carrera, no sube y baja con cada salto (mira al último
  suelo), mira un poco por delante y se acerca si hay terreno o una plataforma en medio.
- **Personajes**: 12 aldeanos con ropa actual, con sus animaciones (quieto, andar y correr mezclados según la
  velocidad; salto partido en despegue, aire y aterrizaje; caída por código; celebración en la meta) y sombra redonda
  bajo los pies para calcular los saltos.
- **Sonido y música** hechos con WebAudio (sin archivos): pasos según el suelo (hierba, roca, madera), salto,
  aterrizaje, moneda, chapuzón, punto de control y meta; y una música por mundo compuesta al momento
  (`juego/musica.js`): Prado en sol mayor y punteado, Otoño en re dórico con flauta, Desierto en la frigio dominante
  con laúd y tambores, Nieve en mi lidio con campanillas y Volcán en do menor con sintetizador. La melodía cambia
  con la fase y cada 32 compases; en la pausa suena más baja y apagada. Volumen aparte en Ajustes.
- **Respuesta** (`juego/efectos.js`): polvo al saltar y al aterrizar del color del suelo de cada mundo, destellos al
  coger monedas y gemas, confeti en los puntos de control, sacudida de cámara en las caídas fuertes y vibración en
  el móvil (se puede quitar).
- **Flecha del camino** (`juego/guia.js`): bajo el cronómetro, hacia dónde sigue la ruta (no en línea recta a la
  meta) y los metros que quedan. Casi transparente mientras se avanza; se ve del todo si se va hacia otro lado o se
  está parado.
- **Ayudas**: tras 3 caídas en el mismo tramo sale «👻 Ver cómo se pasa» (y siempre en la pausa): el bot juega el
  tramo desde donde estás hasta el siguiente punto de control y se ve como un fantasma verde al que seguir
  (`juego/ayuda.js`). Con el **modo ayuda** (Ajustes), al caer se vuelve al último suelo firme y no al punto de
  control, y hay más margen para saltar desde el borde y para el salto guardado.
- **Personajes que se ganan**: 4 desde el principio; 6 más con estrellas (6, 12, 20, 30, 42 y 55) y 2 con gemas (15
  y 45). Solo cuentan las 25 fases, no las aleatorias. Al ganar uno, se avisa en la pantalla final.
- **Calidad**: alta, media, baja (móvil: hierba cerca, sombras de 1024 solo alrededor del personaje, menos
  resolución, sin pueblos completos) y mínima. En automática, si van menos de 48 fps baja la resolución, luego quita
  las sombras y luego la hierba.

## Archivos
| Ruta | Qué es |
|---|---|
| `index.html`, `juego/juego.css` | La página: menús, marcador y controles táctiles. |
| `juego/principal.js` | Arranque, menús, bucle (física a pasos fijos de 1/120 s), eventos y calidad. |
| `juego/fisica.js` | Física y colisiones, sin three.js: la misma en el juego y en las pruebas. |
| `juego/nivel.js` | Una fase: el escenario como mundo de colisión, monedas, puntos de control, meta, hoyos y estrellas. |
| `juego/fantasma.js` | Graba la partida del récord y la reproduce (el «fantasma»). |
| `juego/musica.js`, `juego/efectos.js` | Música de cada mundo compuesta al momento; polvo, destellos y confeti. |
| `juego/enemigos.js`, `juego/dibujo-enemigos.js`, `enemigos/` | Enemigos: comportamiento (sin three.js) y dibujo con sus modelos y animaciones. |
| `juego/pruebas.js`, `juego/dibujo-pruebas.js` | Pruebas: montaje de cada una en su estanque (física, riesgos, camino del bot) y su dibujo con las texturas del bioma. |
| `juego/peligros.js` | Choque con los peligros y enemigos (su posición la da `Escenario.estadoPeligro`). |
| `juego/guia.js`, `juego/ayuda.js` | Flecha del camino; «ver cómo se pasa» (el bot juega el tramo y se graba como fantasma). |
| `juego/pantalla.js`, `sw.js`, `manifest.webmanifest` | Pantalla completa y horizontal; caché de archivos; instalar como aplicación. |
| `juego/bot.js` | Bot que juega una fase siguiendo `esc.juego.ruta` y `esc.juego.saltos` (solo decide la entrada, como un mando). |
| `juego/camara.js`, `juego/controles.js`, `juego/personaje.js`, `juego/sonido.js` | Cámara, controles, personaje animado y sonido. |
| `juego/fases.js`, `juego/semillas.js` | Mundos, fases, dificultad, estrellas y progreso. Las semillas comprobadas las escribe `tools/elegir-semillas.mjs`. |
| `js/`, `assets/`, `glb/`, `MUNDOS_VERSION.json` | **Copia de Mundos-** (generador y dibujo del escenario). No se edita aquí. |
| `personajes/` | Aldeanos preparados para el juego (~1,3 MB cada uno) y sus miniaturas. |
| `test/` | Pruebas de la física y del bot: `npm test`. |
| `tools/` | Scripts (ver abajo). `docs/capturas/` tiene capturas de la última prueba en el navegador. |

## Mundos- (niveles)
Los módulos de Mundos- se **copian** con su versión fijada, en lugar de cargarlos de su GitHub Pages: cada fase es una
semilla, y si el generador cambiara solo, cambiarían los niveles (y los récords dejarían de valer). Además piden
sus texturas con rutas relativas a la página, así que se copian con las mismas rutas (`js/`, `assets/`, `glb/`).

```bash
npm run mundos -- claude/plataformas-juego      # o: bash tools/actualizar-mundos.sh <rama|commit> [carpeta de Mundos-]
npm test                                        # ¿siguen pasándose todas las fases?
node tools/elegir-semillas.mjs                  # si no, elige otras semillas comprobadas con el bot
```

La copia actual viene de la rama `claude/plataformas-juego`, que añade al generador `bioma`, `dificultad` y, en
`esc.juego`, la ruta (`ruta`), los saltos (`saltos`) y los tramos (`tramos`). El juego los usa para el bot, los hoyos
y la estrella de tiempo.

## Personajes (Armaduras-glb)
Los aldeanos los genera el «Wardrobe Studio» de Armaduras-glb; allí `tools/aldeanos/exportar-aldeanos.cjs` exporta
los 12 looks de ropa actual a `.glb` (piezas rígidas colgadas de una jerarquía de huesos fija, en metros, mirando a
+Z, con 48 animaciones). Aquí `npm run personajes` (con Armaduras-glb al lado) los prepara para el móvil: deja 7
animaciones, simplifica la malla, une piezas, pasa las texturas a WebP de 256 px y comprime con meshopt.

## Pruebas
- `npm test` (49 pruebas): enemigos (habilidad de cada uno, pisotones, bolas y ondas, copia para predecir),
  peligros (choque de cada clase, empujón, pisotón y pinchos en una partida; el bot pasa las
  25 fases sin caerse y con algún golpe suelto como mucho), flecha del camino, modo ayuda y «ver cómo se pasa», personajes que se ganan, variedad entre fases (comienzos, finales y cumbres), mecánicas nuevas con y sin cada habilidad (`test/mecanicas.test.js`), el fantasma, física con mundos de prueba (altura del salto, huecos de la medida de `Escenario.SALTO`, tiempo de
  coyote, salto guardado, peldaños y paredes, cuestas y cortados, plataformas giradas, repisas atravesables, agua y
  vacío) y el bot en las 25 fases y en 36 niveles al azar de tres dificultades.
- `node tools/probar-navegador.mjs [fase] [carpeta]`: abre el juego en Chromium (escritorio 1280×720 y un Pixel 7 en
  horizontal), recorre los menús, mueve al personaje con el teclado, el joystick táctil y el botón de salto, comprueba la pantalla completa, la
  flecha del camino, la música, «ver cómo se pasa» y los personajes por ganar,
  la pantalla completa, la flecha del camino, la música y «ver cómo se pasa», que no haya errores ni archivos que falten y guarda capturas. Sin GPU, Chromium dibuja a ~1 fps: la carrera se
  simula con un gancho del juego (`window.__juego.simular`).
