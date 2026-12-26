# 충차 세트: ramShed(지붕 덮인 틀, 길이 Z… 블렌더 Y), ramLog(통나무+쇠머리, 길이 X, 머리 -X), wheel(바퀴, XZ 평면 → 앞면 -Y)
# 게임 쪽 크기: shed 1.55 x 1.55 x 2.3(길이), log 3.0 x 0.42 x 0.56, wheel 0.62 x 0.62 x 0.13
import bpy, bmesh, math, random, sys
out = sys.argv[sys.argv.index('--') + 1]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, hexc):
    m = bpy.data.materials.new(name); m.use_nodes = True
    c = tuple(int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*[x ** 2.2 for x in c], 1)
    return m
M = {k: mat(k, v) for k, v in dict(wood='#6a4b31', wood2='#573c26', dark='#3c2a1b', hide='#8a6a4a', hide2='#76583c', iron='#3a3835', rope='#9b8460').items()}
parts = []
J = lambda a: random.uniform(-a, a)
def box(mod, sx, sy, sz, x, y, z, m='wood', bevel=0.01, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot)
    o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES'); bm.to_mesh(o.data); bm.free()
    o.data.materials.append(M[m]); parts.append((mod, o)); return o
def cyl(mod, r, h, x, y, z, m='wood', v=12, rot=(0, 0, 0), r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v, location=(x, y, z), rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=v, location=(x, y, z), rotation=rot)
    o = bpy.context.object; o.data.materials.append(M[m]); parts.append((mod, o)); return o

# ---- ramShed: 폭 1.55(X), 길이 2.3(Y), 높이 1.55(Z). 바닥 틀 + 기둥 + A자 지붕(가죽 덮개) + 앞 가림판
W, L, H = 1.55, 2.3, 1.55
for sx in (-1, 1):
    box('S', 0.12, L, 0.12, sx * 0.62, 0, 0.12, 'wood2')  # 바닥 귀틀
    for y in (-1.0, 0, 1.0):
        box('S', 0.1, 0.1, 0.95, sx * 0.62, y, 0.62, 'wood')  # 기둥
    box('S', 0.1, L, 0.1, sx * 0.62, 0, 1.08, 'wood2')  # 처마 도리
for y in (-1.0, 0, 1.0):
    box('S', 1.36, 0.1, 0.1, 0, y, 0.12, 'wood2')
    box('S', 0.1, 0.1, 0.5, 0, y, 1.33, 'wood')  # 동자기둥
    for sx in (-1, 1):  # 서까래
        box('S', 0.08, 0.08, 0.86, sx * 0.33, y, 1.32, 'wood', 0.01, (0, -sx * 0.9, 0))
box('S', 0.12, L + 0.1, 0.12, 0, 0, 1.58 - 0.06, 'wood2')  # 마룻대
for sx in (-1, 1):  # 지붕: 가죽 판 여러 장
    n = 6
    for i in range(n):
        y = -L / 2 + (i + 0.5) * L / n
        box('S', 0.06, L / n + 0.04, 0.95, sx * 0.36, y, 1.3, random.choice(['hide', 'hide2']), 0.008, (0, -sx * (0.9 + J(0.03)), 0))
    for y in (-0.75, 0.0, 0.75):  # 묶은 밧줄
        box('S', 0.02, 0.04, 0.97, sx * 0.39, y, 1.33, 'rope', 0, (0, -sx * 0.9, 0))
# 통나무 매다는 사슬 고리
for y in (-0.6, 0.6):
    box('S', 0.03, 0.03, 0.55, 0, y, 0.95, 'iron', 0)
# 바퀴축 자리
for y in (-0.72, 0.72):
    cyl('S', 0.05, 1.75, 0, y, 0.31, 'iron', 8, (0, math.pi / 2, 0))

# ---- ramLog: 길이 3.0(X), 지름 ~0.42, 머리 -X
cyl('L', 0.19, 2.6, 0.2, 0, 0, 'wood2', 10, (0, math.pi / 2, 0))
for x in (-0.6, 0.3, 1.1):  # 쇠띠
    cyl('L', 0.205, 0.07, x, 0, 0, 'iron', 10, (0, math.pi / 2, 0))
cyl('L', 0.21, 0.4, -1.3, 0, 0, 'iron', 10, (0, math.pi / 2, 0))  # 쇠머리
cyl('L', 0.21, 0.22, -1.61, 0, 0, 'iron', 10, (0, -math.pi / 2, 0), 0.12)
for k in range(4):  # 쇠머리 돌기
    a = k * math.pi / 2 + math.pi / 4
    box('L', 0.16, 0.08, 0.08, -1.45, math.cos(a) * 0.2, math.sin(a) * 0.2, 'iron', 0)
for x in (-0.6, 1.1):  # 매다는 고리
    box('L', 0.05, 0.05, 0.18, x, 0, 0.26, 'iron', 0)

# ---- wheel: 지름 0.62(XZ), 두께 0.13(Y)
cyl('W', 0.31, 0.11, 0, 0, 0.31, 'wood2', 20, (math.pi / 2, 0, 0))
cyl('W', 0.32, 0.13, 0, 0, 0.31, 'iron', 20, (math.pi / 2, 0, 0))
cyl('W', 0.27, 0.15, 0, 0, 0.31, 'wood', 20, (math.pi / 2, 0, 0))
for k in range(6):
    a = k * math.pi / 3
    box('W', 0.05, 0.16, 0.5, 0, 0, 0.31, 'wood2', 0.005, (0, a, 0))
cyl('W', 0.07, 0.17, 0, 0, 0.31, 'iron', 10, (math.pi / 2, 0, 0))

names = {'S': 'ramShed', 'L': 'ramLog', 'W': 'wheel'}
order = {'S': 0, 'L': 1, 'W': 2}
# 바퀴: 바깥 테 위에 나무 테가 덮이지 않게 iron 테를 살짝 크게. 중앙 판은 얇게 비워 보이도록 순서 유지
for k, nm in names.items():
    objs = [o for m, o in parts if m == k]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    o = bpy.context.object; o.name = nm
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ca = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for p in o.data.polygons:
        p.use_smooth = False; kk = random.uniform(0.82, 1.0)
        for li in p.loop_indices: ca.data[li].color = (kk, kk, kk, 1)
    o.location.x = order[k] * 3
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True)
print('ok', [(o.name, tuple(round(v, 3) for v in o.dimensions), len(o.data.polygons)) for o in bpy.data.objects])
