# Habilidades, mecánicas y medidas

Las medidas salen de `juego/fisica.js` (`AJUSTES`) y las comprueban `test/fisica.test.js` y `test/mecanicas.test.js`.
El generador de Mundos- usa las mismas para poner solo obstáculos que se puedan pasar con las habilidades del mundo
(`Escenario.crear({ plantilla: 'plataformas', …, habilidades })`).

## Controles
| Acción | Teclado | Mando | Táctil |
|---|---|---|---|
| Moverse | WASD / flechas | stick izquierdo | joystick (mitad izquierda) |
| Saltar (mantener = más alto; cayendo, planear) | Espacio, J, K | A, Y | botón grande |
| Agacharse | Mayús, C, Ctrl | B, X, gatillos | botón pequeño ⤓ |
| Cámara | ratón (arrastrar), Q/E | stick derecho | arrastrar a la derecha |
| Pausa | Esc, P | Start | ⏸ |

## Por mundo
| Mundo | Se estrena | Habilidades del jugador | Obstáculos del generador |
|---|---|---|---|
| Prado | doble salto, salto largo, voltereta, agarre a bordes, nadar; trampolines y plataformas que se mueven | `salto_largo`, `doble_salto` | `salto_largo` |
| Otoño | **salto de pared**; plataformas que caen | + `salto_pared` | + `salto_pared` |
| Desierto | **deslizarse**; corrientes de aire caliente | + `deslizar` | + `deslizar` |
| Nieve | **impulso en el aire**; hielo, toboganes, viento lateral | + `impulso` | + `doble_salto` |
| Volcán | **planeador**; géiseres, lava | + `planeador` | + `planeador` |

El jugador tiene el doble salto desde el principio (más dinámico); el generador solo pone obstáculos que lo exijan
desde la Nieve, así que los niveles son los mismos.

La primera vez que se entra en un mundo, el juego explica su habilidad nueva.

## Movimientos y medidas
| Movimiento | Cómo | Medida |
|---|---|---|
| Salto normal | saltar | sube 3,4 m; con carrerilla pasa 5,8 m subiendo 2,4 m y más de 7 m a la misma altura. Soltar pronto: ~1,5 m |
| Tiempo de coyote / salto guardado | — | 0,12 s después de dejar el borde / 0,14 s antes de tocar el suelo |
| Salto largo | corriendo (> 5 m/s), agacharse y saltar | ~10 m de largo, 1,6 m de alto |
| Voltereta | quieto, agacharse y saltar | sube 4,3 m (hacia atrás) |
| Agarre a bordes | en el aire, cayendo contra un borde | bordes entre 0,45 y 1,75 m por encima de los pies; arriba o saltar para subir, agacharse o atrás para soltarse. Con el salto, se suben paredes de hasta ~5 m |
| Doble salto | saltar otra vez en el aire | el segundo sube 2,2 m más (≥ 5 m en total) |
| Salto de pared | saltar contra una pared y volver a saltar | sube 3 m por rebote y empuja 7,5 m/s hacia fuera; se baja a 3 m/s pegado. Chimeneas de 2,6–4 m |
| Impulso en el aire | agacharse en el aire (una vez por salto) | empujón de 13 m/s hacia donde se empuje (o hacia delante) y 3 m/s hacia arriba: con salto normal, ~10 m de largo |
| Planeador | cayendo, mantener saltar | cae a 2,4 m/s y avanza a 7,5 m/s: desde h m de alto, ~5 + 3·h m |
| Deslizarse | corriendo, agacharse; o en hielo, arena o barro en cuesta | poca tracción y empuje cuesta abajo (hasta 18 m/s); con la habilidad se dirige mejor |
| Nadar | en agua nadable | 3,5 m/s; saltar = brazada para salir (llega a orillas y piedras de ≤ 0,6 m sobre el agua); la corriente arrastra |
| Trampolín / géiser | caer encima / ponerse encima cuando sale | lanzan a su `impulso` (el trampolín, un 15 % más con el botón pulsado) |
| Tirolina | saltar al cable | baja acelerando hasta 16 m/s; saltar para soltarse, o suelta sola al final |
| Viento | entrar en la zona | empuja con su fuerza (más planeando, menos de pie) |
| Escalera de mano | empujar hacia ella (de pie o en el aire) | sube a 3 m/s empujando hacia ella y baja empujando hacia atrás; arriba pasa a lo alto de la pared; saltar o agacharse para soltarse |
| Rampa y escalera de piedra | andar | suelo inclinado (las escaleras de piedra chocan como una rampa: se suben sin saltar) |
| Andamio | saltar | tablones que se atraviesan desde abajo y se pisan al caer encima |

## Potenciadores (temporales, se pierden al caer)
`velocidad` (×1,35), `doble_salto`, `planeador` (aunque el mundo no los tenga) e `iman` (coge las monedas a 7 m).

## Caídas
Agua no nadable o lava, más de 6 m por debajo del último suelo (no cuenta lo que se baja planeando o en tirolina), o un
hoyo junto a la ruta del que no se sale (de pie o nadando 2,8 m por debajo del eje de la ruta) → último punto de
control.

## Extras
- **Gemas**: 3 por fase en desvíos; se apuntan al llegar a la meta (las de todas las partidas se suman).
- **Fantasma**: al batir el récord de una fase se graba la partida (10 muestras por segundo) y en la siguiente una copia
  translúcida del personaje corre a la vez.
