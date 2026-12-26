# 왕궁 조각: palWall(알현실 벽 1칸), palWing(정면 날개 1칸), palFlank(계단 사이 칸)
# 블렌더: 앞(바깥/안뜰 쪽) = -Y, 위 = +Z. 원점 = 바닥 가운데.
import bpy, bmesh, math, random, sys
out = sys.argv[sys.argv.index('--') + 1]
random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, hexc):
    m = bpy.data.materials.new(name); m.use_nodes = True
    c = tuple(int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*[x ** 2.2 for x in c], 1)
    return m
M = {k: mat(k, v) for k, v in dict(stone='#cdc2ae', stone2='#bcb09a', trim='#e0d7c4', base='#a89c86', dark='#2b2621', glass='#34465a', gold='#b8913a', roof='#5a4a3c').items()}
parts = []
J = lambda a: random.uniform(-a, a)

def box(mod, sx, sy, sz, x, y, z, m='stone', bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot)
    o = bpy.context.object; o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES'); bm.to_mesh(o.data); bm.free()
    o.data.materials.append(M[m]); parts.append((mod, o)); return o

def cyl(mod, r, h, x, y, z, m='stone', v=12, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v, location=(x, y, z), rotation=rot)
    o = bpy.context.object; o.data.materials.append(M[m]); parts.append((mod, o)); return o

def cut(target, cutter):
    md = target.modifiers.new('c', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = cutter
    bpy.context.view_layer.objects.active = target; bpy.ops.object.modifier_apply(modifier='c')
    parts[:] = [(a, b) for a, b in parts if b is not cutter]; bpy.data.objects.remove(cutter)

def arch_window(mod, wall, x, yface, side, z0, z1, w):
    """벽(wall)에 아치 창 구멍을 파고(앞뒤 관통 X, 얕게), 유리·틀·창턱"""
    depth = 0.35
    r = w / 2
    c1 = box(mod, w, depth * 2, z1 - z0 - r, x, yface, z0 + (z1 - z0 - r) / 2, 'dark')
    c2 = cyl(mod, r, depth * 2, x, yface, z1 - r, 'dark', 16, (math.pi / 2, 0, 0))
    cut(wall, c1); cut(wall, c2)
    box(mod, w - 0.02, 0.04, z1 - z0 - r, x, yface - side * (depth - 0.03), z0 + (z1 - z0 - r) / 2, 'glass')
    g = cyl(mod, r - 0.01, 0.04, x, yface - side * (depth - 0.03), z1 - r, 'glass', 16, (math.pi / 2, 0, 0))
    box(mod, 0.06, 0.06, z1 - z0, x, yface - side * (depth - 0.06), (z0 + z1) / 2, 'gold')  # 창살
    box(mod, w, 0.06, 0.06, x, yface - side * (depth - 0.06), z0 + (z1 - z0) * 0.45, 'gold')
    box(mod, w + 0.35, 0.3, 0.16, x, yface + side * 0.05, z0 - 0.08, 'trim', 0.02)  # 창턱
    for k in range(9):  # 아치 돌
        a = math.pi * k / 8
        box(mod, 0.22, 0.12, 0.3, x + math.cos(a) * (r + 0.12), yface + side * 0.04, z1 - r + math.sin(a) * (r + 0.12), 'trim', 0.015, (0, -(a - math.pi / 2), 0))
    box(mod, 0.3, 0.14, 0.42, x, yface + side * 0.05, z1 + 0.1, 'gold', 0.02)  # 쐐기돌

# ---------- palWall: 폭 4.0, 두께 1.6, 높이 8.3, 안 바닥선 2.7 ----------
W, D, H, FL = 4.0, 1.6, 8.3, 2.7
wall = box('W', W, D, H, 0, 0, H / 2, 'stone')
for side in (-1, 1):
    yf = side * D / 2
    arch_window('W', wall, 0, yf, -side if False else side, FL + 1.0, FL + 4.6, 1.3)
for side in (-1, 1):
    yf = side * D / 2
    for x in (-W / 2 + 0.2, W / 2 - 0.2):  # 벽기둥(필라스터)
        box('W', 0.4, 0.18, H - 0.9, x, yf + side * 0.09, (H - 0.9) / 2, 'stone2', 0.02)
        box('W', 0.55, 0.28, 0.3, x, yf + side * 0.12, H - 1.05, 'trim', 0.02)  # 기둥머리
    box('W', W, 0.3, 0.9, 0, yf + side * 0.12, 0.45, 'base', 0.03)  # 밑단
    box('W', W, 0.22, 0.18, 0, yf + side * 0.1, FL + 0.3, 'trim', 0.02)  # 바닥선 띠
    box('W', W, 0.45, 0.35, 0, yf + side * 0.18, H - 0.6, 'trim', 0.03)  # 처마
    box('W', W, 0.3, 0.15, 0, yf + side * 0.12, H - 0.85, 'stone2', 0.01)
for x in (-1.5, -0.5, 0.5, 1.5):  # 꼭대기 난간 기둥
    box('W', 0.22, 0.22, 0.5, x, -D / 2 + 0.25, H + 0.25, 'trim', 0.02)
box('W', W, 0.35, 0.14, 0, -D / 2 + 0.25, H + 0.55, 'trim', 0.02)
box('W', W, D, 0.12, 0, 0, H - 0.02, 'stone2')

# ---------- palWing: 폭 4.8, 깊이 3.3, 높이 5.3 (테라스선 2.75) ----------
W2, D2, H2, TL = 4.8, 3.3, 5.3, 2.75
wing = box('G', W2, D2, H2, 0, 0, H2 / 2, 'stone')
# 아래: 돌출 거친돌 줄눈 (테라스선까지)
z = 0; row = 0
while z < TL - 0.05:
    h = 0.42; x = -W2 / 2 - (0.4 if row % 2 else 0)
    while x < W2 / 2:
        w = random.uniform(0.8, 1.1); a, b2 = max(x, -W2 / 2), min(x + w, W2 / 2)
        if b2 - a > 0.1: box('G', b2 - a - 0.06, 0.1, h - 0.06, (a + b2) / 2, -D2 / 2 - 0.04, z + h / 2, random.choice(['base', 'stone2', 'base']), 0.03)
        x += w
    z += h; row += 1
box('G', W2, 0.3, 0.2, 0, -D2 / 2 - 0.1, TL + 0.05, 'trim', 0.02)
arch_window('G', wing, 0, -D2 / 2, -1, TL + 0.45, H2 - 0.6, 1.1)
for x in (-W2 / 2 + 0.25, W2 / 2 - 0.25):
    box('G', 0.45, 0.2, H2 - TL - 0.4, x, -D2 / 2 - 0.1, TL + (H2 - TL - 0.4) / 2, 'stone2', 0.02)
box('G', W2, 0.45, 0.32, 0, -D2 / 2 - 0.15, H2 - 0.2, 'trim', 0.03)
for x in [-W2 / 2 + 0.3 + i * (W2 - 0.6) / 7 for i in range(8)]:  # 난간
    cyl('G', 0.08, 0.45, x, -D2 / 2 + 0.25, H2 + 0.22, 'trim', 8)
box('G', W2, 0.3, 0.12, 0, -D2 / 2 + 0.25, H2 + 0.5, 'trim', 0.02)

# ---------- palFlank: 폭 4.65(X), 길이 13.5(Y), 높이 2.7 ----------
FW, FD, FH = 4.65, 13.5, 2.7
box('F', FW - 0.3, FD - 0.2, FH - 0.1, 0, 0, (FH - 0.1) / 2, 'stone2')
# 윗면 포장: 판석
for i in range(int(FD / 0.9)):
    for j in range(int(FW / 1.1)):
        box('F', FW / int(FW / 1.1) - 0.04, 0.86, 0.1, -FW / 2 + (j + 0.5) * FW / int(FW / 1.1), -FD / 2 + (i + 0.5) * FD / int(FD / 0.9), FH - 0.05, random.choice(['stone', 'trim', 'stone']), 0.015)
# 앞면(-Y, 안뜰 쪽): 판넬 장식
yf = -FD / 2
box('F', FW, 0.3, 0.6, 0, yf - 0.05, 0.3, 'base', 0.03)
box('F', FW, 0.35, 0.25, 0, yf - 0.05, FH - 0.2, 'trim', 0.03)
box('F', FW - 1.2, 0.08, FH - 1.3, 0, yf - 0.12, FH / 2 + 0.05, 'stone', 0.02)
box('F', FW - 1.5, 0.1, FH - 1.6, 0, yf - 0.15, FH / 2 + 0.05, 'stone2', 0.02)
cyl('F', 0.42, 0.08, 0, yf - 0.2, FH / 2 + 0.05, 'gold', 16, (math.pi / 2, 0, 0))  # 문장
# 옆면(±X, 계단 쪽): 판넬 띠
for sx in (-1, 1):
    xf = sx * FW / 2
    box('F', 0.3, FD, 0.25, xf - sx * 0.1, 0, FH - 0.2, 'trim', 0.03)
    box('F', 0.3, FD, 0.5, xf - sx * 0.1, 0, 0.25, 'base', 0.03)
    for k in range(5):
        yk = -FD / 2 + (k + 0.5) * FD / 5
        box('F', 0.1, FD / 5 - 0.8, FH - 1.2, xf + sx * 0.0, yk, FH / 2, 'stone', 0.02)
# 앞 모서리 받침대 + 항아리
for sx in (-1, 1):
    x = sx * (FW / 2 - 0.45)
    box('F', 0.8, 0.8, 0.8, x, yf + 0.45, FH + 0.4, 'trim', 0.04)
    box('F', 0.95, 0.95, 0.12, x, yf + 0.45, FH + 0.85, 'stone2', 0.02)
    cyl('F', 0.28, 0.5, x, yf + 0.45, FH + 1.16, 'gold', 12)
    cyl('F', 0.18, 0.12, x, yf + 0.45, FH + 1.47, 'gold', 12)

# 합치기
names = {'W': 'palWall', 'G': 'palWing', 'F': 'palFlank'}
for i, (k, nm) in enumerate(names.items()):
    objs = [o for m, o in parts if m == k]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    o = bpy.context.object; o.name = nm
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ca = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for p in o.data.polygons:
        p.use_smooth = False
        kk = random.uniform(0.86, 1.0)
        for li in p.loop_indices: ca.data[li].color = (kk, kk, kk * random.uniform(0.97, 1.0), 1)
    o.location.x = (i - 1) * 10
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True)
print('ok', [(o.name, tuple(round(v, 2) for v in o.dimensions), len(o.data.polygons)) for o in bpy.data.objects])
