# Rulo, el armadillo: personaje propio del juego (rápido, se hace bola y rueda). Modelado por piezas con Blender (bpy
# como módulo de Python, sin interfaz), con las mismas utilidades que los enemigos (tools/enemigos/base.py):
#   python tools/personajes/armadillo.py
# Deja personajes/armadillo.glb, su miniatura (personajes/miniaturas/armadillo.jpg) y vistas previas en $VISTAS.
# Mira hacia −Y en Blender (+Z en el juego) con los pies en z = 0; mide ~1,3 m. Las animaciones llevan los nombres que
# usa el juego (juego/personaje.js): idle, walk, run, jump, crouch (hecho bola), backflip (vuelta en bola), swim,
# victory. La pieza «bola» (el caparazón cerrado) solo se ve hecho bola: el juego la hace girar al rodar.
import sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'enemigos'))
from base import *

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
VISTAS = os.environ.get('VISTAS', '/tmp/armadillo-vistas')
CERO = 0.001   # (escala de lo que se esconde: 0 rompe las normales)


def armadillo():
    piel = material('piel', (0.62, 0.38, 0.22), 0.75)           # beis cálido
    panza = material('panza', (0.92, 0.74, 0.52), 0.8)
    concha = material('concha', (0.5, 0.17, 0.04), 0.45, capa=0.3)   # caparazón ocre anaranjado
    banda = material('banda', (0.22, 0.07, 0.02), 0.5, capa=0.3)
    negro = material('negro', (0.03, 0.03, 0.035), 0.15, capa=0.8)
    blanco = material('blanco', (0.98, 0.98, 0.97), 0.25)
    iris = material('iris', (0.16, 0.45, 0.28), 0.3)
    panuelo = material('panuelo', (0.02, 0.4, 0.16), 0.7)      # pañuelo verde
    bota = material('bota', (0.2, 0.09, 0.04), 0.65)
    brillo = material('brillo', (1, 1, 1), 0.2, emision=(1, 1, 1), fuerza=1)

    raiz = vacio('armadillo')
    cadera = vacio('cadera', raiz, (0, 0, 0.5))
    # tronco: barriga clara delante; caparazón por detrás y los lados, con bandas
    tronco = vacio('tronco', cadera, (0, 0, 0.02))
    objeto('cuerpo', esfera((0.24, 0.21, 0.31), 20, 12, (0, 0, 0.22)), piel, tronco)
    objeto('barriga', esfera((0.18, 0.12, 0.25), 16, 10, (0, -0.1, 0.2)), panza, tronco)
    objeto('caparazon', esfera((0.28, 0.24, 0.33), 22, 12, (0, 0.05, 0.23), deformar=lambda x, y, z: (x, max(y, -0.1), z)), concha, tronco)
    for k, z in enumerate((0.05, 0.15, 0.25, 0.35, 0.44)):
        r = 0.28 * math.sqrt(max(0.15, 1 - ((z - 0.23) / 0.36) ** 2)) + 0.012
        objeto(f'banda{k}', esfera((r, r * 0.88, 0.022), 22, 4, (0, 0.06, z), deformar=lambda x, y, z: (x, max(y, 0.0), z)), banda, tronco)
    # pañuelo al cuello, con la punta por detrás
    objeto('panuelo', juntar(esfera((0.2, 0.18, 0.05), 18, 6, (0, -0.01, 0.5)), cono(0.07, 0.01, 0.2, 6, (0, 0.14, 0.5), (0, 0.5, -1))), panuelo, tronco)
    # cabeza: hocico largo, orejas grandes, ojos grandes, una placa de concha encima
    cabeza = vacio('cabeza', tronco, (0, -0.02, 0.56))
    objeto('craneo', esfera((0.17, 0.17, 0.16), 18, 12, (0, 0, 0.12)), piel, cabeza)
    objeto('hocico', cono(0.09, 0.035, 0.24, 14, (0, -0.1, 0.07), (0, -1, -0.25)), piel, cabeza)
    objeto('nariz', esfera((0.035, 0.03, 0.03), 10, 6, (0, -0.34, 0.01)), negro, cabeza)
    objeto('placa', esfera((0.15, 0.15, 0.06), 16, 6, (0, 0.03, 0.25)), concha, cabeza)
    for s in (-1, 1):
        objeto(f'blanco{s}', esfera((0.06, 0.035, 0.075), 12, 8, (s * 0.075, -0.13, 0.15)), blanco, cabeza)
        objeto(f'iris{s}', esfera((0.035, 0.02, 0.045), 10, 6, (s * 0.07, -0.158, 0.145)), iris, cabeza)
        objeto(f'pupila{s}', esfera((0.018, 0.012, 0.024), 8, 5, (s * 0.068, -0.172, 0.145)), negro, cabeza)
        objeto(f'brillo{s}', esfera((0.009,) * 3, 6, 4, (s * 0.058, -0.178, 0.165)), brillo, cabeza)
        oreja = vacio(f'oreja{s}', cabeza, (s * 0.1, 0.02, 0.24))
        objeto(f'pabellon{s}', juntar(cono(0.055, 0.012, 0.2, 10, (0, 0, 0), (s * 0.35, 0.1, 1))), piel, oreja)
    # brazos (hombro → mano)
    brazos = []
    for s in (-1, 1):
        h = vacio(f'hombro{s}', tronco, (s * 0.22, -0.02, 0.4))
        objeto(f'brazo{s}', juntar(tubo((0, 0, 0), (s * 0.05, -0.02, -0.22), 0.045, 0.04), esfera((0.055, 0.05, 0.05), 10, 6, (s * 0.055, -0.03, -0.25))), piel, h)
        objeto(f'garras{s}', esfera((0.04, 0.035, 0.02), 8, 5, (s * 0.06, -0.06, -0.29)), negro, h)
        brazos.append(h)
    # piernas (cadera → pie con bota)
    piernas = []
    for s in (-1, 1):
        p = vacio(f'pierna{s}', cadera, (s * 0.12, 0.0, 0.02))
        objeto(f'muslo{s}', tubo((0, 0, 0), (0, 0, -0.42), 0.075, 0.055), piel, p)
        objeto(f'bota{s}', juntar(esfera((0.08, 0.13, 0.06), 12, 8, (0, -0.05, -0.46)), esfera((0.085, 0.08, 0.03), 10, 4, (0, -0.05, -0.505))), bota, p)
        piernas.append(p)
    # cola con anillos
    cola = vacio('cola', cadera, (0, 0.2, 0.05))
    objeto('colap', juntar(cono(0.06, 0.015, 0.36, 10, (0, 0, 0), (0, 1, -0.55))), concha, cola)
    # la bola: el caparazón cerrado (escondida; hecho bola se ve ella y se esconde todo lo demás)
    bola = vacio('bola', raiz, (0, 0, 0.42))
    cap = [esfera((0.4, 0.4, 0.4), 24, 16)]
    for k in range(7):
        a = -0.75 + k * 0.25
        cap.append(esfera((0.405 * math.cos(a) + 0.005, 0.405 * math.cos(a) + 0.005, 0.02), 24, 4, (0, 0, 0.4 * math.sin(a))))
    objeto('bolacap', juntar(*cap[:1]), concha, bola)
    objeto('bolabandas', juntar(*cap[1:]), banda, bola)
    objeto('bolacara', juntar(esfera((0.09, 0.05, 0.09), 10, 6, (0, -0.37, 0.0)), esfera((0.03,) * 3, 8, 5, (0, -0.42, 0.0))), piel, bola)
    bola.scale = (CERO, CERO, CERO)
    cuerpo = [tronco, *piernas, cola]   # lo que se esconde hecho bola

    def bola_hecha(anim, f, giro=0.0):
        """En el fotograma f: hecho bola (el cuerpo escondido, la bola a escala 1 girando «giro» vueltas)."""
        for o in cuerpo:
            anim.clave(o, f, esc=(CERO / 1, CERO, CERO))
        anim.clave(bola, f, esc=(1 / CERO,) * 3, rot=(giro * 2 * math.pi, 0, 0))

    def normal(anim, f):
        for o in cuerpo:
            anim.clave(o, f)
        anim.clave(bola, f)

    # --- quieto: respira, mira a los lados, mueve la cola y las orejas
    a = Animacion('idle', 72)
    for f, k in ((0, 0), (24, 1), (48, 2), (72, 0)):
        a.clave(tronco, f, esc=(1, 1, 1 + 0.015 * (k == 1)))
        a.clave(cabeza, f, rot=(0.05 * (k == 1), 0, 0.25 * (k == 1) - 0.25 * (k == 2)))
        a.clave(cola, f, rot=(0, 0, 0.3 * (k == 1) - 0.3 * (k == 2)))
        for s, h in zip((-1, 1), brazos):
            a.clave(h, f, rot=(0.05 * (k == 1), 0, -s * 0.12))
    normal(a, 0)
    a.crear()

    def paso(nombre, frames, amp, brazo, inclina, bote):
        an = Animacion(nombre, frames)
        for f in range(0, frames + 1, frames // 8):
            u = f / frames * 2 * math.pi
            an.clave(cadera, f, loc=(0, 0, bote * abs(math.sin(u))))
            an.clave(tronco, f, rot=(inclina, 0, 0.08 * math.sin(u)))
            an.clave(cabeza, f, rot=(-inclina * 0.6, 0, -0.06 * math.sin(u)))
            an.clave(cola, f, rot=(0.15, 0, 0.25 * math.sin(u)))
            for i, (s, p) in enumerate(zip((-1, 1), piernas)):
                an.clave(p, f, rot=(amp * math.sin(u + i * math.pi), 0, 0))
            for i, (s, h) in enumerate(zip((-1, 1), brazos)):
                # corriendo, los brazos echados atrás; andando, al compás de las piernas
                an.clave(h, f, rot=(brazo[0] + brazo[1] * math.sin(u + (1 - i) * math.pi), 0, -s * 0.15))
        normal(an, 0)
        an.crear()

    paso('walk', 32, 0.55, (0.0, 0.5), 0.05, 0.03)
    paso('run', 16, 1.05, (0.9, 0.25), 0.4, 0.07)

    # --- salto: agacharse (0–8), despegar (8–12), en el aire hecho un ovillo con los brazos arriba (12–26), caer (26–30)
    j = Animacion('jump', 30)
    for f, ag, br, pi in ((0, 0, 0, 0), (8, 1, 0.2, 0.6), (12, -0.3, -2.4, -0.2), (18, -0.2, -2.6, 0.9), (26, -0.1, -2.2, 0.4), (30, 0.6, 0.1, 0.4)):
        j.clave(cadera, f, loc=(0, 0, -0.1 * max(0, ag)))
        j.clave(tronco, f, rot=(0.25 * max(0, ag), 0, 0))
        for s, h in zip((-1, 1), brazos):
            j.clave(h, f, rot=(br, 0, -s * 0.3))
        for p in piernas:
            j.clave(p, f, rot=(-pi, 0, 0))
    normal(j, 0)
    j.crear()

    # --- hecho bola (agacharse y deslizarse/rodar): se cierra en 6 fotogramas y se queda así
    c = Animacion('crouch', 20)
    normal(c, 0)
    bola_hecha(c, 5)
    bola_hecha(c, 20)
    c.crear()

    # --- voltereta: hecho bola, una vuelta entera
    v = Animacion('backflip', 24)
    normal(v, 0)
    for f in (3, 9, 15, 21):
        bola_hecha(v, f, giro=-(f - 3) / 24)
    normal(v, 24)
    v.crear()

    # --- nadar: tumbado, brazos y piernas alternando
    n = Animacion('swim', 24)
    for f in range(0, 25, 3):
        u = f / 24 * 2 * math.pi
        n.clave(cadera, f, rot=(-1.25, 0, 0), loc=(0, 0, -0.15))
        n.clave(cabeza, f, rot=(1.0, 0, 0))
        for i, h in enumerate(brazos):
            n.clave(h, f, rot=(-1.5 + 1.2 * math.sin(u + i * math.pi), 0, 0))
        for i, p in enumerate(piernas):
            n.clave(p, f, rot=(0.4 * math.sin(u * 2 + i * math.pi), 0, 0))
    normal(n, 0)
    n.crear()

    # --- victoria: un salto con los brazos arriba y una vuelta sobre sí
    w = Animacion('victory', 40)
    for f, sube, giro, br in ((0, 0, 0, 0), (8, 0.25, 0.5, -2.8), (16, 0.35, 1.0, -2.9), (24, 0.15, 1.0, -2.6), (32, 0, 1.0, -2.8), (40, 0, 1.0, -0.3)):
        w.clave(cadera, f, loc=(0, 0, sube), rot=(0, 0, giro * 2 * math.pi))
        for s, h in zip((-1, 1), brazos):
            w.clave(h, f, rot=(br, 0, -s * 0.4))
        w.clave(cola, f, rot=(0.4, 0, 0.4 * math.sin(f / 4)))
    normal(w, 0)
    w.crear()

    sombrear(raiz, 1.3, 0.55)
    return raiz


if __name__ == '__main__':
    os.makedirs(VISTAS, exist_ok=True)
    limpiar()
    armadillo()
    exportar(os.path.join(RAIZ, 'personajes', 'armadillo.glb'))
    if '--sin-vistas' not in sys.argv:
        vista(os.path.join(VISTAS, 'armadillo.png'), (0, 0, 0.65), 2.9, giro=-0.5)
        vista(os.path.join(VISTAS, 'armadillo-espalda.png'), (0, 0, 0.65), 2.9, giro=2.6)
        vista(os.path.join(VISTAS, 'armadillo-correr.png'), (0, 0, 0.65), 2.9, giro=-1.4, anim='run', frame=4)
        vista(os.path.join(VISTAS, 'armadillo-bola.png'), (0, 0, 0.45), 2.4, giro=-0.6, anim='crouch', frame=10)
        # miniatura del menú: de frente, cuadrada
        vista(os.path.join(VISTAS, 'miniatura.png'), (0, 0, 0.62), 2.6, giro=-0.35, res=(240, 394), muestras=32)
        # (y a jpg en personajes/miniaturas, como las de los aldeanos)
        import subprocess
        subprocess.run(['convert', os.path.join(VISTAS, 'miniatura.png'), '-quality', '85', os.path.join(RAIZ, 'personajes', 'miniaturas', 'armadillo.jpg')], check=False)
    print('✔ armadillo')
