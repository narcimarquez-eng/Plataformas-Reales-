# Modela, anima y exporta los enemigos del juego con Blender (bpy como módulo de Python, sin interfaz):
#   python tools/enemigos/modelar.py [nombre…]      (con bpy instalado: pip install bpy)
# Deja enemigos/<nombre>.glb y vistas previas hechas con Cycles (en $VISTAS, /tmp/enemigos-vistas si no se dice).
# Después: node tools/enemigos/comprimir.mjs (meshopt).
# Cada enemigo mira hacia −Y en Blender (+Z en el juego), con los pies en el suelo (z = 0) y unas medidas de
# referencia (alto ≈ 0,6–1 m): el juego lo escala al tamaño que pone Mundos- (radio y alto de la patrulla).
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from base import *

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SALIDA, VISTAS = os.path.join(RAIZ, 'enemigos'), os.environ.get('VISTAS', '/tmp/enemigos-vistas')


def curva(puntos, radios, seg=8):
    """Tubo curvo por varios puntos (cuernos, colas), de radio variable; origen en el primer punto."""
    p0 = Vector(puntos[0])
    partes = []
    for i in range(len(puntos) - 1):
        a, b = Vector(puntos[i]) - p0, Vector(puntos[i + 1]) - p0
        bm = cono(radios[i], radios[i + 1], (b - a).length, seg, a, b - a)
        partes.append(bm)
        partes.append(esfera((radios[i + 1],) * 3, seg, 6, b))
    return juntar(*partes)


# ======================================================================================================
# Escarabajo cornudo (Prado): patrulla y, si te ve delante, rasca el suelo y embiste con el cuerno.
# ======================================================================================================
def escarabajo():
    caparazon = material('caparazon', (0.03, 0.2, 0.16), 0.22, 0.55, capa=1.0)
    quitina = material('quitina', (0.05, 0.04, 0.035), 0.35, 0.1, capa=0.4)
    cuerno = material('cuerno', (0.16, 0.08, 0.035), 0.3, 0.0, capa=0.6)
    ojo = material('ojo', (1.0, 0.6, 0.15), 0.15, emision=(1.0, 0.45, 0.05), fuerza=1.2)

    raiz = vacio('escarabajo')
    cuerpo = vacio('cuerpo', raiz, (0, 0, 0.25))
    # élitros (dos mitades con el surco en medio) y la cara de abajo; el pronoto con su cuerno pequeño
    for s in (-1, 1):
        objeto(f'elitro{s}', esfera((0.17, 0.44, 0.19), 20, 14, (s * 0.14, 0.17, 0.05),
                                   deformar=lambda x, y, z, s=s: (x + (0.12 * s * (1 - y * y) if z < 0 else 0), y, z * (1.0 if z > 0 else 0.4))), caparazon, cuerpo)
    objeto('vientre', esfera((0.28, 0.4, 0.1), 16, 8, (0, 0.14, -0.04)), quitina, cuerpo)
    objeto('pronoto', esfera((0.26, 0.21, 0.17), 20, 12, (0, -0.25, 0.07),
                             deformar=lambda x, y, z: (x, y, z * (1.0 if z > 0 else 0.6))), caparazon, cuerpo)
    objeto('cuernito', curva([(0, 0, 0), (0, -0.12, 0.06), (0, -0.2, 0.06)], [0.05, 0.03, 0.008]), cuerno, cuerpo, (0, -0.33, 0.18))
    # cabeza (gira para bajar el cuerno al embestir): cuerno grande curvo, ojos y mandíbulas
    cabeza = vacio('cabeza', cuerpo, (0, -0.42, 0.03))
    objeto('craneo', esfera((0.15, 0.14, 0.11), 18, 10, (0, -0.07, 0)), quitina, cabeza)
    objeto('cuerno', curva([(0, 0, 0), (0, -0.13, 0.08), (0, -0.2, 0.22), (0, -0.15, 0.35)], [0.07, 0.05, 0.03, 0.008], 10), cuerno, cabeza, (0, -0.12, 0.05))
    for s in (-1, 1):
        objeto(f'ojo{s}', esfera((0.028,) * 3, 10, 6), ojo, cabeza, (s * 0.11, -0.12, 0.04))
        objeto(f'mandibula{s}', curva([(0, 0, 0), (s * 0.04, -0.07, -0.02), (s * 0.01, -0.12, -0.03)], [0.022, 0.015, 0.004], 6), quitina, cabeza, (s * 0.06, -0.17, -0.05))
    # 6 patas de dos piezas (muslo desde la cadera, tibia con espinas y uña desde la rodilla)
    patas = {}
    for i, y in enumerate((-0.27, -0.03, 0.2)):
        for s in (-1, 1):
            dy = -0.06 + 0.06 * i
            rod = (s * 0.2, dy, 0.07)
            muslo = objeto(f'muslo{i}{s}', juntar(tubo((0, 0, 0), rod, 0.045, 0.038), esfera((0.04,) * 3, 8, 5, rod)), quitina, cuerpo, (s * 0.15, y, -0.03))
            pie = (s * 0.14, dy * 1.5, -0.29)
            tibia = objeto(f'tibia{i}{s}', juntar(tubo((0, 0, 0), pie, 0.034, 0.02),
                                                     tubo((s * 0.05, dy * 0.5, -0.1), (s * 0.1, dy * 0.5, -0.08), 0.012, 0.002, 5),
                                                     tubo((s * 0.09, dy, -0.19), (s * 0.14, dy, -0.17), 0.01, 0.002, 5),
                                                     tubo(pie, (pie[0] + s * 0.06, pie[1] - 0.03, -0.3), 0.016, 0.004, 6)), quitina, muslo, rod)
            patas[(i, s)] = (muslo, tibia)

    def paso(an, f0, largo, amp=0.35, alza=0.3, rapido=False):
        # trípode: delantera y trasera de un lado con la del medio del otro
        for (i, s), (muslo, tibia) in patas.items():
            fase = 0 if (i % 2 == 0) == (s > 0) else 0.5
            for k in range(5):
                t = k / 4
                u = (t + fase) % 1
                giro = math.cos(u * 2 * math.pi) * amp            # adelante/atrás (alrededor de z)
                sube = max(0.0, math.sin(u * 2 * math.pi)) * alza  # al ir hacia delante, levantada
                an.clave(muslo, f0 + t * largo, rot=(0, -s * sube, giro * s * -1))
                an.clave(tibia, f0 + t * largo, rot=(0, s * sube * 0.6, 0))
        return an

    andar = paso(Animacion('andar', 24), 0, 24)
    for k in range(5):
        andar.clave(cuerpo, k * 6, loc=(0, 0, 0.012 * (k % 2)), rot=(0, 0.03 * (1 if k % 4 == 1 else -1 if k % 4 == 3 else 0), 0))
        andar.clave(cabeza, k * 6, rot=(0, 0, 0.06 * math.sin(k * math.pi / 2)))
    andar.crear()

    quieto = Animacion('quieto', 60)
    for k, f in enumerate((0, 20, 40, 60)):
        quieto.clave(cuerpo, f, loc=(0, 0, 0.006 * (k % 2)))
        quieto.clave(cabeza, f, rot=(0.05 * (k % 2), 0, 0.12 * (1 if k == 1 else -1 if k == 2 else 0)))
    for (i, s), (muslo, tibia) in patas.items():
        quieto.clave(muslo, 0).clave(muslo, 60)
    quieto.crear()

    # preparar la embestida: agacha la cabeza, echa el cuerpo atrás y rasca con una pata delantera
    prepara = Animacion('prepara', 18)
    for f in (0, 9, 18):
        prepara.clave(cuerpo, f, rot=(0.12, 0, 0), loc=(0, 0.05, -0.04))
        prepara.clave(cabeza, f, rot=(0.35, 0, 0))
    m, t = patas[(0, 1)]
    for f, g in ((0, 0.5), (5, -0.3), (9, 0.5), (14, -0.3), (18, 0.5)):
        prepara.clave(m, f, rot=(0, -0.25, g))
        prepara.clave(t, f, rot=(0, 0.15, 0))
    for (i, s), (muslo, tibia) in patas.items():
        if (i, s) != (0, 1):
            prepara.clave(muslo, 0).clave(muslo, 18)
    prepara.crear()

    embestir = paso(Animacion('embestir', 12), 0, 12, amp=0.5, alza=0.45)
    for f in (0, 3, 6, 9, 12):
        embestir.clave(cuerpo, f, rot=(0.1, 0, 0), loc=(0, 0, 0.02 * ((f // 3) % 2)))
        embestir.clave(cabeza, f, rot=(0.6, 0, 0))
    embestir.crear()

    aturdido = Animacion('aturdido', 30)
    for k, f in enumerate((0, 7.5, 15, 22.5, 30)):
        aturdido.clave(cuerpo, f, rot=(0, 0.22 * math.sin(k * math.pi / 2), 0), loc=(0, 0, -0.03))
        aturdido.clave(cabeza, f, rot=(0.2, 0, 0.35 * math.sin(k * math.pi / 2 + 1)))
    aturdido.crear()

    sombrear(raiz, 0.75, 0.45)
    return raiz, {'objetivo': (0, -0.05, 0.3), 'dist': 2.4, 'anims': [('andar', 6), ('prepara', 5), ('embestir', 3)]}


def ruido(x, y, z, k=1.0):
    """Ruido suave determinista (para rocas)."""
    return (math.sin(x * 5.1 * k + y * 1.7) * math.cos(y * 4.3 * k - z * 2.1) + math.sin(z * 6.7 * k + x * 2.9) * 0.6) * 0.5


def roca(r, centro=(0, 0, 0), sub=2, k=1.0, fuerza=0.18, semilla=0.0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        f = 1 + fuerza * ruido(x + semilla, y - semilla, z + semilla * 0.5, k)
        v.co = Vector((x * f * r[0] + centro[0], y * f * r[1] + centro[1], z * f * r[2] + centro[2]))
    return bm


# ======================================================================================================
# Erizo (Otoño): va y viene; si te acercas se hace una bola de púas (encima pincha).
# ======================================================================================================
def erizo():
    pua = material('pua', (0.22, 0.13, 0.07), 0.55)
    piel = material('piel', (0.62, 0.45, 0.3), 0.8)
    negro = material('nariz', (0.02, 0.02, 0.02), 0.15, capa=0.8)
    raiz = vacio('erizo')
    cuerpo = vacio('cuerpo', raiz, (0, 0, 0.24))
    objeto('tronco', esfera((0.27, 0.34, 0.23), 20, 12, (0, 0.05, 0)), material('lomo', (0.3, 0.2, 0.12), 0.8), cuerpo)
    objeto('panza', esfera((0.2, 0.28, 0.12), 14, 8, (0, 0.02, -0.1)), piel, cuerpo)
    # púas: conos por la mitad de arriba y de atrás, en la dirección de la superficie, algo echadas hacia atrás
    conos = []
    n = 0
    for i in range(10):
        for j in range(18):
            th = (j + (i % 2) * 0.5) / 18 * 2 * math.pi
            fi = -0.3 + i / 9 * 1.7     # de bajo el ecuador hasta arriba
            d = Vector((math.cos(fi) * math.sin(th), math.cos(fi) * math.cos(th), math.sin(fi)))
            if d.y < -0.3 and d.z < 0.8 or d.z < -0.2 and abs(d.x) < 0.5:
                continue                  # la cara y la frente quedan libres
            base = Vector((d.x * 0.25, d.y * 0.33 + 0.03, d.z * 0.21))
            dirp = (d + Vector((0, 0.9, 0.1))).normalized()
            largo = 0.08 + 0.035 * ((i * 7 + j * 3) % 5) / 4
            conos.append(cono(0.024, 0.002, largo, 5, base, dirp, tapas=False))
            n += 1
    puas = objeto('puas', juntar(*conos), pua, cuerpo, suave=False)
    cabeza = vacio('cabeza', cuerpo, (0, -0.37, -0.03))
    objeto('cara', juntar(esfera((0.16, 0.15, 0.14), 16, 10, (0, -0.05, 0.01)), cono(0.1, 0.035, 0.19, 12, (0, -0.14, -0.01), (0, -1, -0.15))), piel, cabeza)
    objeto('hocico', esfera((0.042, 0.035, 0.036), 10, 6, (0, -0.34, -0.04)), negro, cabeza)
    for s in (-1, 1):
        objeto(f'ojo{s}', esfera((0.034, 0.024, 0.04), 10, 6, (s * 0.085, -0.16, 0.06)), negro, cabeza)
        objeto(f'brillo{s}', esfera((0.01,) * 3, 6, 4, (s * 0.075, -0.185, 0.075)), material('brillo', (1, 1, 1), 0.2, emision=(1, 1, 1), fuerza=1), cabeza)
        objeto(f'oreja{s}', esfera((0.045, 0.018, 0.04), 8, 5, (s * 0.12, -0.02, 0.12)), piel, cabeza)
    patas = []
    for i, y in enumerate((-0.17, 0.2)):
        for s in (-1, 1):
            patas.append(objeto(f'pata{i}{s}', esfera((0.06, 0.08, 0.06), 10, 6, (0, -0.02, -0.17)), piel, cuerpo, (s * 0.15, y, 0)))
    andar = Animacion('andar', 16)
    for f in range(0, 17, 4):
        u = f / 16 * 2 * math.pi
        andar.clave(cuerpo, f, loc=(0, 0, 0.015 * abs(math.sin(u))), rot=(0, 0.05 * math.sin(u), 0))
        andar.clave(cabeza, f, rot=(0.06 * math.sin(2 * u), 0, 0))
        for k, pt in enumerate(patas):
            andar.clave(pt, f, loc=(0, 0.06 * math.sin(u + (k in (0, 3)) * math.pi), 0.02 * max(0, math.cos(u + (k in (0, 3)) * math.pi))))
    andar.crear()
    quieto = Animacion('quieto', 60)
    for f, k in ((0, 0), (20, 1), (40, 2), (60, 0)):
        quieto.clave(cabeza, f, rot=(0.08 * (k == 1), 0, 0.15 * (k == 1) - 0.15 * (k == 2)))
        quieto.clave(cuerpo, f, esc=(1, 1, 1 + 0.02 * (k == 1)))
    quieto.crear()
    # bola de púas: la cabeza y las patas se esconden, el cuerpo se redondea y las púas se erizan
    eriza = Animacion('erizado', 20)
    for f in (0, 10, 20):
        eriza.clave(cuerpo, f, rot=(0.5, 0, 0), loc=(0, 0, -0.02), esc=(1.12, 0.92, 1.1))
        eriza.clave(puas, f, esc=(1.25, 1.25, 1.3) if f != 10 else (1.32, 1.32, 1.38))
        eriza.clave(cabeza, f, rot=(1.2, 0, 0), loc=(0, 0.2, -0.06), esc=(0.6, 0.6, 0.6))
        for pt in patas:
            eriza.clave(pt, f, esc=(0.3, 0.3, 0.3), loc=(0, 0, 0.1))
    eriza.crear()
    sombrear(raiz, 0.55, 0.45, tinte=lambda w, nn, f: (f, f, f) if w.z < 0.42 else (min(1, f * 1.25),) * 3)
    return raiz, {'objetivo': (0, 0, 0.24), 'dist': 1.9, 'anims': [('andar', 4), ('erizado', 10)]}


# ======================================================================================================
# Escorpión (Desierto): si estás delante y cerca, levanta la cola y pica.
# ======================================================================================================
def escorpion():
    coraza = material('coraza', (0.62, 0.4, 0.14), 0.32, capa=0.7)
    oscuro = material('oscuro', (0.2, 0.08, 0.03), 0.3, capa=0.6)
    aguijon = material('aguijon', (0.35, 0.03, 0.03), 0.25, emision=(0.6, 0.05, 0.02), fuerza=0.6)
    ojo = material('ojo', (0.02, 0.02, 0.02), 0.1, capa=1)
    raiz = vacio('escorpion')
    cuerpo = vacio('cuerpo', raiz, (0, 0, 0.17))
    objeto('prosoma', esfera((0.17, 0.19, 0.07), 16, 8, (0, -0.16, 0.0)), coraza, cuerpo)
    for k in range(5):
        objeto(f'seg{k}', esfera((0.19 - k * 0.012, 0.07, 0.07 - k * 0.003), 14, 8, (0, 0.04 + k * 0.08, 0.005 * k)), coraza, cuerpo)
    for s in (-1, 1):
        objeto(f'ojo{s}', esfera((0.018,) * 3, 8, 5), ojo, cuerpo, (s * 0.05, -0.31, 0.04))
    # cola: 5 segmentos colgados uno de otro, en arco por encima del lomo, y el aguijón
    cola = []
    padre, loc = cuerpo, (0, 0.42, 0.03)
    for k in range(5):
        seg = objeto(f'cola{k}', juntar(esfera((0.06 - k * 0.004, 0.06, 0.055 - k * 0.003), 12, 7, (0, 0.06, 0)), tubo((0, 0, 0), (0, 0.11, 0), 0.04 - k * 0.003)), coraza if k % 2 == 0 else oscuro, padre, loc)
        seg.rotation_euler = (0.42 if k == 0 else 0.38, 0, 0)
        cola.append(seg)
        padre, loc = seg, (0, 0.11, 0)
    punta = objeto('aguijon', juntar(esfera((0.06, 0.08, 0.06), 12, 7, (0, 0.06, 0)), curva([(0, 0.12, 0), (0, 0.19, -0.04), (0, 0.17, -0.12)], [0.025, 0.012, 0.002], 6)), aguijon, padre, loc)
    punta.rotation_euler = (0.5, 0, 0)
    # pinzas: brazo, antebrazo y pinza con dedo móvil
    pinzas = []
    for s in (-1, 1):
        brazo = objeto(f'brazo{s}', tubo((0, 0, 0), (s * 0.14, -0.12, 0.02), 0.03, 0.035), oscuro, cuerpo, (s * 0.1, -0.28, 0.0))
        ante = objeto(f'antebrazo{s}', tubo((0, 0, 0), (-s * 0.02, -0.14, 0.01), 0.035, 0.045), coraza, brazo, (s * 0.14, -0.12, 0.02))
        mano = objeto(f'mano{s}', juntar(esfera((0.07, 0.1, 0.05), 12, 7, (0, -0.07, 0)), cono(0.03, 0.005, 0.12, 6, (-s * 0.03, -0.15, 0), (0, -1, 0))), coraza, ante, (-s * 0.02, -0.14, 0.01))
        dedo = objeto(f'dedo{s}', cono(0.025, 0.004, 0.13, 6, (0, 0, 0), (s * 0.15, -1, 0)), oscuro, mano, (s * 0.04, -0.1, 0))
        pinzas.append((brazo, ante, mano, dedo))
    patas = {}
    for i in range(4):
        for s in (-1, 1):
            y = -0.14 + i * 0.09
            m = objeto(f'pata{i}{s}', tubo((0, 0, 0), (s * 0.15, 0.03 * (i - 1.5), 0.07), 0.02, 0.017), coraza, cuerpo, (s * 0.12, y, -0.01))
            t = objeto(f'tibia{i}{s}', tubo((0, 0, 0), (s * 0.1, 0.03 * (i - 1.5), -0.23), 0.016, 0.006), oscuro, m, (s * 0.15, 0.03 * (i - 1.5), 0.07))
            patas[(i, s)] = (m, t)

    def andar_patas(an, largo, amp=0.3):
        for (i, s), (m, t) in patas.items():
            fase = (i * 0.25 + (0.5 if s > 0 else 0)) % 1
            for k in range(5):
                u = (k / 4 + fase) % 1
                an.clave(m, k / 4 * largo, rot=(0, -s * max(0, math.sin(u * 2 * math.pi)) * 0.3, -s * math.cos(u * 2 * math.pi) * amp))
        return an
    andar = andar_patas(Animacion('andar', 20), 20)
    for k in range(5):
        andar.clave(cola[0], k * 5, rot=(0, 0, 0.08 * math.sin(k * math.pi / 2)))
        andar.clave(cuerpo, k * 5, rot=(0, 0.03 * math.sin(k * math.pi / 2), 0))
    andar.crear()
    quieto = Animacion('quieto', 60)
    for f, k in ((0, 0), (30, 1), (60, 0)):
        quieto.clave(cola[0], f, rot=(0.05 * k, 0, 0))
        for (b, a, mano, d) in pinzas:
            quieto.clave(d, f, rot=(0, 0, 0.25 * k * (1 if b.name.endswith('1') else -1)))
    quieto.crear()
    # levantar la cola (amenaza) y picar: la cola se tensa hacia atrás y luego cae hacia delante por encima
    prepara = Animacion('prepara', 12)
    for f in (0, 6, 12):
        prepara.clave(cola[0], f, rot=(0.25, 0, 0))
        prepara.clave(cola[2], f, rot=(0.15, 0, 0))
        prepara.clave(punta, f, rot=(-0.3, 0, 0.05 * (f == 6)))
        prepara.clave(cuerpo, f, rot=(-0.08, 0, 0))
        for (b, a, mano, d) in pinzas:
            prepara.clave(b, f, rot=(0.3, 0, 0)).clave(d, f, rot=(0, 0, 0.4 if b.name.endswith('1') else -0.4))
    prepara.crear()
    pica = Animacion('picar', 8)
    for f, g in ((0, 0.25), (3, -0.55), (8, -0.6)):
        pica.clave(cola[0], f, rot=(g * 0.6, 0, 0))
        pica.clave(cola[1], f, rot=(g * 0.5, 0, 0))
        pica.clave(cola[3], f, rot=(g * 0.5, 0, 0))
        pica.clave(punta, f, rot=(g, 0, 0))
        pica.clave(cuerpo, f, rot=(0.06 * (f > 0), 0, 0))
    pica.crear()
    sombrear(raiz, 0.6, 0.5)
    return raiz, {'objetivo': (0, 0.05, 0.22), 'dist': 2.1, 'anims': [('andar', 5), ('prepara', 6), ('picar', 5)]}


# ======================================================================================================
# Pingüino (Nieve): va y viene y te tira bolas de nieve.
# ======================================================================================================
def pinguino():
    negro = material('plumas', (0.04, 0.05, 0.08), 0.55)
    blanco = material('pecho', (0.92, 0.93, 0.95), 0.7)
    naranja = material('pico', (1.0, 0.5, 0.08), 0.4)
    bufanda = material('bufanda', (0.75, 0.08, 0.08), 0.85)
    ojo = material('ojo', (0.01, 0.01, 0.01), 0.1, capa=1)
    nieve = material('nieve', (0.95, 0.97, 1.0), 0.9)
    raiz = vacio('pinguino')
    cuerpo = vacio('cuerpo', raiz, (0, 0, 0.08))
    objeto('torso', esfera((0.24, 0.22, 0.34), 20, 14, (0, 0.02, 0.32), deformar=lambda x, y, z: (x * (1 - 0.15 * z), y * (1 - 0.15 * z), z)), negro, cuerpo)
    objeto('barriga', esfera((0.19, 0.12, 0.27), 18, 12, (0, -0.1, 0.27)), blanco, cuerpo)
    objeto('bufanda', juntar(esfera((0.19, 0.18, 0.045), 16, 6, (0, 0.0, 0.58)), cono(0.045, 0.035, 0.22, 8, (0.12, -0.12, 0.58), (0.15, -0.2, -1))), bufanda, cuerpo)
    cabeza = vacio('cabeza', cuerpo, (0, 0, 0.6))
    objeto('craneo', esfera((0.17, 0.17, 0.16), 18, 12, (0, 0, 0.11)), negro, cabeza)
    objeto('cara', esfera((0.12, 0.08, 0.09), 14, 8, (0, -0.1, 0.09)), blanco, cabeza)
    objeto('pico', cono(0.045, 0.005, 0.12, 10, (0, -0.15, 0.08), (0, -1, -0.15)), naranja, cabeza)
    for s in (-1, 1):
        objeto(f'ojo{s}', esfera((0.025, 0.02, 0.03), 10, 6), ojo, cabeza, (s * 0.06, -0.16, 0.13))
    aletas, pies = [], []
    for s in (-1, 1):
        a = objeto(f'aleta{s}', esfera((0.035, 0.1, 0.2), 10, 8, (s * 0.03, 0, -0.17)), negro, cuerpo, (s * 0.22, 0.0, 0.48))
        a.rotation_euler = (0, -s * 0.25, 0)
        aletas.append(a)
        pies.append(objeto(f'pie{s}', esfera((0.07, 0.1, 0.025), 10, 6, (0, -0.06, 0)), naranja, raiz, (s * 0.1, 0, 0.025)))
    bola = objeto('bola', roca((0.09, 0.09, 0.09), (0, 0, -0.33), 2, 2.0, 0.08), nieve, aletas[1])
    andar = Animacion('andar', 20)
    for f in range(0, 21, 5):
        u = f / 20 * 2 * math.pi
        andar.clave(cuerpo, f, rot=(0, 0.14 * math.sin(u), 0), loc=(0, 0, 0.015 * abs(math.sin(u))))
        andar.clave(cabeza, f, rot=(0, -0.08 * math.sin(u), 0.05 * math.sin(u)))
        for k, p in enumerate(pies):
            andar.clave(p, f, loc=(0, 0.07 * math.sin(u + k * math.pi), 0.025 * max(0, math.sin(u + k * math.pi + 1.5))))
        for k, a in enumerate(aletas):
            andar.clave(a, f, rot=(0, (-1 if k == 0 else 1) * 0.15 * max(0, math.sin(u + k * math.pi)), 0))
    andar.crear()
    quieto = Animacion('quieto', 60)
    for f, k in ((0, 0), (20, 1), (40, 2), (60, 0)):
        quieto.clave(cabeza, f, rot=(0, 0, 0.25 * (k == 1) - 0.25 * (k == 2)))
        quieto.clave(cuerpo, f, esc=(1, 1, 1 + 0.015 * (k == 1)))
    quieto.crear()
    # lanzar: la aleta derecha (con la bola) atrás y adelante de golpe; la bola desaparece al soltarla
    lanza = Animacion('lanzar', 18)
    for f, g, gira, b in ((0, 0, 0, 1), (7, 1.8, 0.35, 1), (11, -1.0, -0.3, 1), (12, -1.1, -0.3, 0.01), (18, 0, 0, 0.01)):
        lanza.clave(aletas[1], f, rot=(g, 0, 0))
        lanza.clave(cuerpo, f, rot=(0, 0, gira))
        lanza.clave(bola, f, esc=(b, b, b))
    lanza.crear()
    sombrear(raiz, 1.0, 0.55)
    return raiz, {'objetivo': (0, 0, 0.45), 'dist': 2.3, 'anims': [('andar', 5), ('lanzar', 7)]}


# ======================================================================================================
# Gólem de magma (Volcán): lento; si te acercas levanta los brazos y golpea el suelo (onda de fuego).
# ======================================================================================================
def golem():
    basalto = material('basalto', (0.09, 0.08, 0.08), 0.85)
    magma = material('magma', (1.0, 0.35, 0.05), 0.4, emision=(1.0, 0.3, 0.03), fuerza=3.5)
    raiz = vacio('golem')
    cuerpo = vacio('cuerpo', raiz, (0, 0, 0.3))
    objeto('nucleo', esfera((0.25, 0.21, 0.29), 14, 10, (0, 0, 0.31)), magma, cuerpo)
    placas = [((0.2, 0.17, 0.17), (0.12, -0.08, 0.45), 1.1), ((0.2, 0.17, 0.17), (-0.12, -0.08, 0.44), 2.3), ((0.24, 0.16, 0.14), (0.0, -0.12, 0.16), 3.7),
              ((0.19, 0.17, 0.16), (0.15, 0.06, 0.2), 4.1), ((0.19, 0.17, 0.16), (-0.15, 0.07, 0.21), 5.3), ((0.24, 0.17, 0.22), (0, 0.13, 0.36), 6.2),
              ((0.13, 0.12, 0.12), (0.0, -0.17, 0.3), 7.1), ((0.16, 0.15, 0.13), (0, 0.02, 0.55), 8.3)]
    objeto('torso', juntar(*[roca(r, c, 2, 1.3, 0.22, sem) for r, c, sem in placas]), basalto, cuerpo, suave=False)
    cabeza = vacio('cabeza', cuerpo, (0, -0.02, 0.6))
    objeto('craneo', roca((0.14, 0.13, 0.12), (0, 0, 0.08), 2, 1.5, 0.2, 7.7), basalto, cabeza, suave=False)
    for s in (-1, 1):
        objeto(f'ojo{s}', esfera((0.03, 0.02, 0.018), 8, 5), magma, cabeza, (s * 0.055, -0.12, 0.09))
    brazos = []
    for s in (-1, 1):
        hombro = objeto(f'hombro{s}', roca((0.12, 0.11, 0.11), (0, 0, 0), 2, 1.4, 0.2, 8 + s), basalto, cuerpo, (s * 0.3, 0, 0.48))
        brazo = objeto(f'brazo{s}', juntar(roca((0.08, 0.08, 0.14), (0, 0, -0.14), 1, 1.6, 0.2, 9 + s), esfera((0.06,) * 3, 8, 5, (0, 0, -0.27))), basalto, hombro, (s * 0.04, 0, -0.05))
        puno = objeto(f'puno{s}', roca((0.13, 0.13, 0.12), (0, 0, -0.1), 2, 1.2, 0.22, 10 + s), basalto, brazo, (0, 0, -0.3))
        objeto(f'grieta{s}', esfera((0.07, 0.07, 0.06), 8, 5, (0, -0.06, -0.1)), magma, puno)
        brazos.append((hombro, brazo, puno))
    piernas = []
    for s in (-1, 1):
        piernas.append(objeto(f'pierna{s}', roca((0.11, 0.12, 0.17), (0, 0, -0.15), 2, 1.3, 0.2, 12 + s), basalto, cuerpo, (s * 0.14, 0, 0.05)))
    andar = Animacion('andar', 30)
    for f in range(0, 31, 5):
        u = f / 30 * 2 * math.pi
        andar.clave(cuerpo, f, rot=(0, 0.06 * math.sin(u), 0), loc=(0, 0, 0.02 * abs(math.cos(u))))
        for k, p in enumerate(piernas):
            andar.clave(p, f, rot=(0.35 * math.sin(u + k * math.pi), 0, 0), loc=(0, 0, 0.04 * max(0, math.sin(u + k * math.pi + 1.4))))
        for k, (h, b, pu) in enumerate(brazos):
            andar.clave(h, f, rot=(-0.3 * math.sin(u + k * math.pi), 0, 0))
    andar.crear()
    quieto = Animacion('quieto', 60)
    for f, k in ((0, 0), (30, 1), (60, 0)):
        quieto.clave(cuerpo, f, esc=(1 + 0.02 * k, 1 + 0.02 * k, 1 + 0.01 * k))
        quieto.clave(cabeza, f, rot=(0.05 * k, 0, 0))
    quieto.crear()
    prepara = Animacion('prepara', 20)
    for f in (0, 10, 20):
        prepara.clave(cuerpo, f, rot=(-0.15, 0, 0), loc=(0, 0.04, 0.03))
        prepara.clave(cabeza, f, rot=(-0.2, 0, 0))
        for k, (h, b, pu) in enumerate(brazos):
            prepara.clave(h, f, rot=(-2.6, 0, (0.25 if k else -0.25)))
            prepara.clave(b, f, rot=(-0.3, 0, 0))
    prepara.crear()
    golpe = Animacion('golpear', 12)
    for f, g, c in ((0, -2.6, -0.15), (4, -0.6, 0.35), (12, -0.5, 0.3)):
        golpe.clave(cuerpo, f, rot=(c, 0, 0), loc=(0, -0.03 * (f > 0), -0.06 * (f > 0)))
        for k, (h, b, pu) in enumerate(brazos):
            golpe.clave(h, f, rot=(g, 0, (0.25 if k else -0.25) * (f == 0)))
    golpe.crear()
    sombrear(raiz, 1.0, 0.5)
    return raiz, {'objetivo': (0, 0, 0.5), 'dist': 2.6, 'anims': [('andar', 8), ('prepara', 10), ('golpear', 5)]}


ENEMIGOS = {'escarabajo': escarabajo, 'erizo': erizo, 'escorpion': escorpion, 'pinguino': pinguino, 'golem': golem}

if __name__ == '__main__':
    nombres = [a for a in sys.argv[1:] if a in ENEMIGOS] or list(ENEMIGOS)
    os.makedirs(SALIDA, exist_ok=True); os.makedirs(VISTAS, exist_ok=True)
    for n in nombres:
        limpiar()
        raiz, vis = ENEMIGOS[n]()
        exportar(os.path.join(SALIDA, n + '.glb'))
        if '--sin-vistas' in sys.argv:
            continue
        vista(os.path.join(VISTAS, f'{n}.png'), vis['objetivo'], vis['dist'])
        vista(os.path.join(VISTAS, f'{n}-lado.png'), vis['objetivo'], vis['dist'], giro=-1.9)
        for anim, f in vis['anims'][1:]:
            vista(os.path.join(VISTAS, f'{n}-{anim}.png'), vis['objetivo'], vis['dist'], giro=-0.9, anim=anim, frame=f)
        print('✔', n)
