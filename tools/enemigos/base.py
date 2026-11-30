# Utilidades de Blender (bpy, sin interfaz) para modelar los enemigos por piezas, animarlos y exportarlos a glTF.
#  - Las piezas son mallas con el origen en su articulación, colgadas unas de otras (sin esqueleto ni pesos):
#    para animar basta girar cada pieza. Se exportan como nodos de glTF con animaciones de transformación.
#  - Cada animación es una pista NLA con su nombre en cada pieza animada; el exportador las junta por nombre.
#  - Sombreado: colores de vértice (oclusión aproximada por altura y por hueco) que multiplican el color del material.
#  - El modelo mira hacia −Y en Blender (= +Z en glTF, como los personajes del juego) y tiene los pies en z = 0.
import bpy, bmesh, math
from mathutils import Vector, Matrix, Euler

FPS = 30


def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = FPS


def material(nombre, color, rugosidad=0.6, metal=0.0, emision=None, fuerza=0.0, capa=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rugosidad
    b.inputs['Metallic'].default_value = metal
    if emision:
        b.inputs['Emission Color'].default_value = (*emision, 1)
        b.inputs['Emission Strength'].default_value = fuerza
    if capa:
        b.inputs['Coat Weight'].default_value = capa
        b.inputs['Coat Roughness'].default_value = 0.15
    return m


def vacio(nombre, padre=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(nombre, None)
    bpy.context.collection.objects.link(o)
    o.parent = padre
    o.location = loc
    o.empty_display_size = 0.1
    return o


def objeto(nombre, bm, mat, padre=None, loc=(0, 0, 0), suave=True):
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = suave
    me.materials.append(mat)
    o = bpy.data.objects.new(nombre, me)
    bpy.context.collection.objects.link(o)
    o.parent = padre
    o.location = loc
    return o


# --- formas (bmesh), con el origen donde se diga ---
def esfera(r=(1, 1, 1), seg=16, anillos=10, centro=(0, 0, 0), deformar=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=anillos, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co
        if deformar:
            x, y, z = deformar(x, y, z)
        v.co = Vector((x * r[0] + centro[0], y * r[1] + centro[1], z * r[2] + centro[2]))
    return bm


def cono(r1, r2, alto, seg=10, desde=(0, 0, 0), dir=(0, 0, 1), tapas=True):
    """Tronco de cono de r1 (en «desde») a r2, a lo largo de «dir» (alto m). El origen queda en «desde»."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=tapas, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=alto)
    for v in bm.verts:
        v.co.z += alto / 2
    d = Vector(dir).normalized()
    rot = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation(Vector(desde)) @ rot, verts=bm.verts)
    return bm


def tubo(p0, p1, r0, r1=None, seg=8):
    """Cilindro (o cono) de p0 a p1, con el origen en p0 (relativo)."""
    p0, p1 = Vector(p0), Vector(p1)
    return cono(r0, r1 if r1 is not None else r0, (p1 - p0).length, seg, (0, 0, 0), p1 - p0)


def juntar(*bms):
    """Une varias bmesh en una."""
    me = bpy.data.meshes.new('tmp')
    out = bmesh.new()
    for b in bms:
        b.to_mesh(me)
        out.from_mesh(me)
        b.free()
    bpy.data.meshes.remove(me)
    return out


# --- sombreado en los vértices: oclusión por altura (más oscuro abajo) y un tinte opcional ---
def sombrear(raiz, alto, minimo=0.5, tinte=None):
    bpy.context.view_layer.update()
    for o in [raiz] + list(raiz.children_recursive):
        if o.type != 'MESH':
            continue
        me = o.data
        if 'Col' in me.color_attributes:
            me.color_attributes.remove(me.color_attributes['Col'])
        ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
        mw = o.matrix_world
        for v in me.vertices:
            w = mw @ v.co
            f = minimo + (1 - minimo) * max(0.0, min(1.0, w.z / alto))
            # las caras que miran hacia abajo, un poco más oscuras
            n = (mw.to_3x3() @ v.normal).normalized()
            f *= 0.82 + 0.18 * (n.z * 0.5 + 0.5)
            c = tinte(w, n, f) if tinte else (f, f, f)
            ca.data[v.index].color = (*c, 1)
        me.color_attributes.active_color = ca


# --- animación: claves de rotación/posición/escala por pieza; cada animación, una pista NLA ---
class Animacion:
    def __init__(self, nombre, frames):
        self.nombre, self.frames, self.piezas = nombre, frames, {}

    def clave(self, o, f, rot=None, loc=None, esc=None):
        self.piezas.setdefault(o, []).append((f, rot, loc, esc))
        return self

    def crear(self):
        for o, claves in self.piezas.items():
            base_rot, base_loc, base_esc = o.rotation_euler.copy(), o.location.copy(), o.scale.copy()
            if 'reposo' not in o:
                o['reposo'] = [*base_rot, *base_loc, *base_esc]
            if not o.animation_data:
                o.animation_data_create()
            act = bpy.data.actions.new(f'{o.name}_{self.nombre}')
            o.animation_data.action = act
            for (f, rot, loc, esc) in claves:
                o.rotation_euler = Euler([base_rot[i] + (rot[i] if rot else 0) for i in range(3)])
                o.location = Vector([base_loc[i] + (loc[i] if loc else 0) for i in range(3)])
                o.scale = Vector([base_esc[i] * (esc[i] if esc else 1) for i in range(3)])
                o.keyframe_insert('rotation_euler', frame=f)
                o.keyframe_insert('location', frame=f)
                o.keyframe_insert('scale', frame=f)
            pista = o.animation_data.nla_tracks.new()
            pista.name = self.nombre
            pista.strips.new(self.nombre, 0, act)
            o.animation_data.action = None
            o.rotation_euler, o.location, o.scale = base_rot, base_loc, base_esc


def exportar(ruta):
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', export_apply=True,
                              export_animation_mode='NLA_TRACKS', export_vertex_color='ACTIVE',
                              export_yup=True, export_cameras=False, export_lights=False,
                              export_force_sampling=True, export_optimize_animation_size=False,
                              export_optimize_animation_keep_anim_armature=True, export_optimize_animation_keep_anim_object=True)


# --- vista previa con Cycles en la CPU ---
def vista(ruta, objetivo=(0, 0, 0.35), dist=2.6, alt=0.35, giro=-0.6, res=(640, 480), muestras=24, frame=None, anim=None):
    sc = bpy.context.scene
    if 'Camara' not in bpy.data.objects:
        cam = bpy.data.objects.new('Camara', bpy.data.cameras.new('Camara'))
        sc.collection.objects.link(cam)
        sol = bpy.data.objects.new('Sol', bpy.data.lights.new('Sol', 'SUN'))
        sol.data.energy = 3.5
        sol.data.angle = 0.2
        sol.rotation_euler = Euler((0.8, 0.2, -0.7))
        sc.collection.objects.link(sol)
        sc.world = bpy.data.worlds.new('Cielo')
        sc.world.use_nodes = True
        sc.world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.62, 0.7, 1)
        sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.9
        suelo = objeto('Suelo', esfera((6, 6, 0.01), 24, 4), material('suelo', (0.35, 0.32, 0.25), 0.9), loc=(0, 0, -0.01))
        sc.camera = cam
    cam = bpy.data.objects['Camara']
    o = Vector(objetivo)
    cam.location = o + Vector((math.sin(giro) * dist, -math.cos(giro) * dist, alt * dist))
    cam.rotation_euler = (o - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 40
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = muestras
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = ruta
    sc.view_settings.view_transform = 'AgX'
    # una animación concreta en un fotograma
    for ob in bpy.data.objects:
        ad = ob.animation_data
        if not ad:
            continue
        for t in ad.nla_tracks:
            t.mute = (anim is None) or (t.name != anim)
    # cada pieza a su pose de reposo (lo que no anime la pista elegida se queda así)
    for ob in bpy.data.objects:
        if 'reposo' in ob:
            r = list(ob['reposo'])
            ob.rotation_euler, ob.location, ob.scale = Euler(r[0:3]), Vector(r[3:6]), Vector(r[6:9])
    sc.frame_set((frame or 0) + 1)
    sc.frame_set(frame or 0)   # (dos veces: si ya estaba en ese fotograma no se recalcula)
    bpy.ops.render.render(write_still=True)
