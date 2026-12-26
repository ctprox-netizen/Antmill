# 시가전 바리케이드 모듈 3종 (Blender bpy, 직접 제작)
# 단위: 1 = 게임 1. 각 모듈 폭(X) 3.0, 깊이(Z) 2.0, 높이(Y) ~1.7. 원점 = 바닥 가운데. -Z(블렌더 +Y) 쪽이 공격자 정면.
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix, Euler

out = sys.argv[sys.argv.index('--') + 1]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, hexc, rough=0.9):
    m = bpy.data.materials.new(name); m.use_nodes = True
    c = tuple(int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    bsdf = m.node_tree.nodes['Principled BSDF']; bsdf.inputs['Base Color'].default_value = (*[x ** 2.2 for x in c], 1); bsdf.inputs['Roughness'].default_value = rough
    return m

M = {
    'plank': mat('plank', '#7a6248'), 'plankDark': mat('plankDark', '#4f3d2c'), 'plankPale': mat('plankPale', '#93806a'),
    'iron': mat('iron', '#3b3a38'), 'crate': mat('crate', '#86704f'), 'sack': mat('sack', '#a3967c'), 'stone': mat('stone', '#8b847a'),
    'cloth': mat('cloth', '#7a2a24'), 'tip': mat('tip', '#c9b28a'),
}

parts = []  # (module, obj)

def box(mod, size, loc, rot=(0, 0, 0), m='plank', bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object; o.scale = size; o.location = loc; o.rotation_euler = rot
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES'); bm.to_mesh(o.data); bm.free()
    o.data.materials.append(M[m]); parts.append((mod, o)); return o

def cyl(mod, r, depth, loc, rot=(0, 0, 0), m='plank', verts=8):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts, location=loc, rotation=rot)
    o = bpy.context.object; o.data.materials.append(M[m]); parts.append((mod, o)); return o

def cone(mod, r, depth, loc, rot, m='tip'):
    bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=0, depth=depth, vertices=6, location=loc, rotation=rot)
    o = bpy.context.object; o.data.materials.append(M[m]); parts.append((mod, o)); return o

J = lambda a: random.uniform(-a, a)

def stake(mod, x, y, z, ang, length=1.9):
    # 앞(-Y)으로 기운 뾰족 말뚝: Rx(ang)는 +Z를 (0, -sin, cos)로 돌린다
    d = Vector((0, -math.sin(ang), math.cos(ang)))
    cyl(mod, 0.07, length, Vector((x, y, z)) + d * (length / 2), (ang, 0, 0), 'plankDark', 6)
    cone(mod, 0.07, 0.26, Vector((x, y, z)) + d * (length + 0.13), (ang, 0, 0))

def plank_wall(mod, x0, x1, y, h, lean=0.12):
    # 뒷줄: 세운 판자 벽 + 가로 버팀목 2줄 + 뒤 받침대
    n = int((x1 - x0) / 0.26)
    for i in range(n):
        x = x0 + (i + 0.5) * (x1 - x0) / n
        hh = h + J(0.18)
        box(mod, (0.24, 0.06, hh), (x, y + math.sin(lean) * hh / 2, hh / 2), (lean + J(0.03), J(0.04), J(0.03)), random.choice(['plank', 'plank', 'plankDark', 'plankPale']), 0.012)
    for zz in (0.45, h - 0.35):
        box(mod, (x1 - x0 + 0.1, 0.07, 0.12), ((x0 + x1) / 2, y - 0.05 + math.sin(lean) * zz, zz), (lean, 0, J(0.02)), 'plankDark', 0.015)
    for x in (x0 + 0.3, (x0 + x1) / 2, x1 - 0.3):  # 뒤 받침
        box(mod, (0.1, 0.1, h * 1.1), (x, y + 0.42, h * 0.45), (0.62, 0, 0), 'plankDark', 0.015)

def crate(mod, x, y, z, s, rz=0):
    box(mod, (s, s, s), (x, y, z + s / 2), (0, 0, rz), 'crate', 0.03)
    for ax in (0, 1):  # 가장자리 띠
        for sx in (-1, 1):
            off = Vector((sx * s * 0.47, 0, 0)) if ax == 0 else Vector((0, sx * s * 0.47, 0))
            off.rotate(Euler((0, 0, rz)))
            box(mod, (0.06 if ax == 0 else s * 1.01, s * 1.01 if ax == 0 else 0.06, s * 1.01), (x + off.x, y + off.y, z + s / 2), (0, 0, rz), 'plankDark', 0.01)

def barrel(mod, x, y, z, lying=False, rz=0):
    r, h = 0.3, 0.8
    rot = (math.pi / 2, 0, rz) if lying else (0, 0, 0)
    loc = (x, y, z + (r if lying else h / 2))
    cyl(mod, r, h, loc, rot, 'plank', 12)
    for t in (-0.3, 0.3):
        o = Vector((0, 0, t * h)); o.rotate(Euler(rot))
        cyl(mod, r * 1.04, 0.05, (loc[0] + o.x, loc[1] + o.y, loc[2] + o.z), rot, 'iron', 12)

def sack(mod, x, y, z, rz):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=5, radius=0.3, location=(x, y, z + 0.16))
    o = bpy.context.object; o.scale = (1.1, 0.7, 0.45); o.rotation_euler = (0, 0, rz); o.data.materials.append(M['sack']); parts.append((mod, o))

def cheval(mod, x0, x1, y):
    # 앞줄: 통나무에 X자로 꽂은 뾰족 말뚝 (마름쇠 울타리)
    cyl(mod, 0.11, x1 - x0, ((x0 + x1) / 2, y, 0.42), (0, math.pi / 2, 0), 'plankDark', 8)
    n = int((x1 - x0) / 0.45)
    for i in range(n):
        x = x0 + (i + 0.5) * (x1 - x0) / n
        for sgn in (-1, 1):
            a = sgn * 0.75 + J(0.08)  # X자
            d = Vector((0, -math.sin(a), math.cos(a)))
            L = 1.15
            c = Vector((x, y, 0.42)) + d * 0.0
            cyl(mod, 0.055, L, c, (a, 0, 0), 'plank', 6)
            for e in (1, -1):
                cone(mod, 0.055, 0.2, c + d * e * (L / 2 + 0.1), (a if e > 0 else a + math.pi, 0, 0))

def rubble(mod, x, y, n=5):
    for _ in range(n):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(0.12, 0.25), location=(x + J(0.5), y + J(0.3), 0.08))
        o = bpy.context.object; o.scale = (1, random.uniform(0.6, 1), random.uniform(0.5, 0.8)); o.rotation_euler = (J(1), J(1), J(3)); o.data.materials.append(M['stone']); parts.append((mod, o))

W = 3.0  # 모듈 폭
# --- A: 판자 벽 + 상자·자루 + 앞 마름쇠
plank_wall('A', -W / 2, W / 2, 0.45, 1.65)
crate('A', -0.8, -0.05, 0, 0.62, 0.1); crate('A', -0.75, -0.02, 0.62, 0.5, -0.2); crate('A', 0.55, 0.0, 0, 0.58, -0.15)
sack('A', 0.05, -0.15, 0, 0.3); sack('A', 1.15, -0.2, 0, -0.4); sack('A', 0.1, -0.1, 0.3, 0.1)
cheval('A', -W / 2 + 0.1, W / 2 - 0.1, -0.7)
# --- B: 뒤집힌 수레 (옆으로 눕힘) + 통 + 앞 말뚝
bed = box('B', (2.5, 0.12, 1.25), (0, 0.35, 0.68), (0.18, 0, 0), 'plankDark', 0.02)  # 수레 바닥이 앞을 향해 섬
for i in range(5):
    box('B', (2.5, 0.05, 0.2), (0, 0.27 + 0.02 * i * 0, 0.18 + i * 0.26), (0.18, 0, 0), random.choice(['plank', 'plankPale']), 0.01)
for sx in (-1, 1):
    box('B', (0.08, 0.9, 1.3), (sx * 1.22, 0.75, 0.62), (0.18, 0, 0), 'plank', 0.015)  # 옆판
cyl('B', 0.5, 0.1, (1.0, 0.95, 1.25), (0, math.pi / 2, 0), 'plankDark', 14)  # 하늘로 들린 바퀴
cyl('B', 0.5, 0.1, (-1.0, 0.95, 1.25), (0, math.pi / 2, 0.15), 'plankDark', 14)
for sx in (1, -1):
    cyl('B', 0.12, 0.14, (sx * 1.0, 0.95, 1.25), (0, math.pi / 2, 0), 'iron', 8)
    for k in range(6):
        a = k * math.pi / 3
        box('B', (0.05, 0.05, 0.9), (sx * 1.0, 0.95, 1.25), (a, 0, 0), 'plank', 0)
box('B', (0.1, 1.9, 0.1), (0.15, 1.0, 0.2), (0, 0, 0.3), 'plankDark', 0.01)  # 끌채
barrel('B', -1.25, -0.25, 0, False); barrel('B', 1.3, -0.15, 0, True, 0.3); barrel('B', 1.2, -0.25, 0.0, False)
for x in (-0.9, -0.3, 0.3, 0.9):
    stake('B', x + J(0.1), -0.45, 0.0, 0.55 + J(0.08), 1.2)
# --- C: 돌무더기·자루 둑 + 그 위 판자 방패 + 통, 앞 마름쇠
for row in range(3):
    n = 6 - row
    for i in range(n):
        x = -W / 2 + 0.3 + (i + row * 0.5) * (W - 0.6) / 5.5
        sack('C', x + J(0.05), 0.1 + row * 0.06, row * 0.27, J(0.3))
plank_wall('C', -W / 2 + 0.2, W / 2 - 0.2, 0.55, 1.5, 0.2)
barrel('C', -1.1, -0.35, 0, False); barrel('C', -0.55, -0.4, 0, False)
crate('C', 0.9, -0.3, 0, 0.55, 0.35)
rubble('C', 0.2, -0.6, 7)
cheval('C', -W / 2 + 0.3, W / 2 - 0.3, -1.05)

# 모듈별 합치기, 원점 바닥 가운데. glTF는 Y-up: 블렌더 +Y(뒤) -> glTF -Z
for name in ('A', 'B', 'C'):
    objs = [o for m, o in parts if m == name]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object; o.name = 'bar' + name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for p in o.data.polygons: p.use_smooth = False
    # 면마다 명암 섞기 (나뭇결·때 대신): 꼭짓점 색 COLOR_0
    ca = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for p in o.data.polygons:
        k = random.uniform(0.72, 1.0)
        for li in p.loop_indices: ca.data[li].color = (k, k * random.uniform(0.97, 1.0), k * random.uniform(0.93, 1.0), 1)
    o.location.x = {'A': -4, 'B': 0, 'C': 4}[name]

bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True, export_materials='EXPORT')
print('ok', [(o.name, tuple(round(v, 2) for v in o.dimensions)) for o in bpy.data.objects], sum(len(o.data.polygons) for o in bpy.data.objects))
