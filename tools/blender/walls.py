# 공성전 성벽 세트 (siege.glb의 wWall/wGate/kFooting/kDoors/doorSmashed 대체). 비율은 기존 조각 그대로:
#  깊이 D=1 (성벽 전체 두께), wWall 길이 1.783·높이 1.081, wGate 1.819·1.009, kFooting 2.052·0.728, kDoors 1:1(두께 0.2), doorSmashed 1.261·0.218
#  걷는 길 = 높이의 0.8, 총안 틈 바닥 = 0.9, 흉벽 머리 = 1.0, 틈 위치 = 길이의 [0.145,0.325,0.505,0.68,0.855]
#  성문: 아치 폭 = 길이의 0.39, 아치 꼭대기 = 높이의 0.58
# 블렌더: 길이 X, 깊이 Y(앞=-Y), 높이 Z. 원점 바닥 가운데.
import bpy, bmesh, math, random, sys
out = sys.argv[sys.argv.index('--') + 1]
random.seed(3)
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, hexc):
    m = bpy.data.materials.new(name); m.use_nodes = True
    c = tuple(int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*[x ** 2.2 for x in c], 1)
    return m
M = {k: mat(k, v) for k, v in dict(stone='#8a857c', stone2='#75716a', cap='#9a958b', walk='#8f877a', dark='#1a1612', wood='#5e4430', woodDark='#41301f', iron='#34322f').items()}
parts = []
J = lambda a: random.uniform(-a, a)
GAPS = [0.145, 0.325, 0.505, 0.68, 0.855]

def box(mod, sx, sy, sz, x, y, z, m='stone', bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot)
    o = bpy.context.object; o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES'); bm.to_mesh(o.data); bm.free()
    o.data.materials.append(M[m]); parts.append((mod, o)); return o

def cyl(mod, r, h, x, y, z, m='dark', v=20, rot=(math.pi / 2, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v, location=(x, y, z), rotation=rot)
    o = bpy.context.object; o.data.materials.append(M[m]); parts.append((mod, o)); return o

def cut(target, cutter):
    md = target.modifiers.new('c', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = cutter
    bpy.context.view_layer.objects.active = target; bpy.ops.object.modifier_apply(modifier='c')
    parts[:] = [(a, b) for a, b in parts if b is not cutter]; bpy.data.objects.remove(cutter)

S = 1 / 9.4  # 게임 1 = 성벽 두께 9.4 기준의 정규화 1/9.4 (블록 크기를 성채와 같게)
def ashlar(mod, x0, x1, z0, z1, yface, side, skip=None):
    z = z0; row = 0
    while z < z1 - 0.004:
        h = min((0.46 + J(0.06)) * S, z1 - z)
        x = x0 - (0.45 * S if row % 2 else 0)
        while x < x1 - 0.002:
            w = random.uniform(0.7, 1.15) * S; a, b = max(x, x0), min(x + w, x1)
            if b - a > 0.08 * S and not (skip and skip((a + b) / 2, z + h / 2)):
                box(mod, b - a - 0.05 * S, 0.07 * S, h - 0.05 * S, (a + b) / 2, yface + side * 0.03 * S, z + h / 2, random.choice(['stone', 'stone', 'stone', 'stone2', 'cap']))
            x += w
        z += h; row += 1

def wall_piece(mod, L, H, arch=None):
    walk = 0.8 * H
    core = box(mod, L, 1.0, walk, 0, 0, walk / 2, 'stone2')
    skip = None
    if arch:
        aw, ah = arch  # 폭, 꼭대기 높이
        r = aw / 2
        c1 = box(mod, aw, 1.4, ah - r, 0, 0, (ah - r) / 2 - 0.001, 'dark'); c2 = cyl(mod, r, 1.4, 0, 0, ah - r)
        cut(core, c1); cut(core, c2)
        skip = lambda x, z: abs(x) < r + 0.02 and (z < ah - r or math.hypot(x, z - (ah - r)) < r + 0.03)
        box(mod, aw - 0.01, 0.9, 0.004, 0, 0, 0.002, 'dark')
        for k in range(15):  # 홍예돌 (앞뒤)
            a = math.pi * k / 14
            for sy in (-1, 1):
                box(mod, 0.6 * S, 0.5 * S, 0.45 * S, math.cos(a) * (r + 0.25 * S), sy * 0.52, ah - r + math.sin(a) * (r + 0.25 * S), 'cap', 0.03 * S, (0, -(a - math.pi / 2), 0))
        for i in range(7):  # 들어올린 철창 이빨
            box(mod, 0.12 * S, 0.12 * S, 1.2 * S, (i - 3) * aw / 7.5, -0.3, ah - r - 0.2 * S, 'iron')
        box(mod, aw * 0.95, 0.12 * S, 0.14 * S, 0, -0.3, ah - r + 0.3 * S, 'iron')
    for sy in (-1, 1):
        ashlar(mod, -L / 2, L / 2, 0, walk - 0.4 * S, sy * 0.5, sy, skip)
        box(mod, L, 0.34 * S, 0.5 * S, 0, sy * (0.5 + 0.08 * S), walk - 0.2 * S, 'cap', 0.03 * S)  # 처마 돌
    # 걷는 길: 판석
    n = max(1, int(L / (1.2 * S)))
    for i in range(n):
        for j in range(int(0.8 / (1.1 * S))):
            y = -0.4 + (j + 0.5) * 0.8 / int(0.8 / (1.1 * S))
            box(mod, L / n - 0.05 * S, 0.8 / int(0.8 / (1.1 * S)) - 0.05 * S, 0.12 * S, -L / 2 + (i + 0.5) * L / n, y, walk + 0.02 * S, random.choice(['walk', 'walk', 'cap']))
    # 흉벽 (앞뒤 모두): 0.8~0.9 통벽, 0.9~1.0 머리 (틈 사이)
    pd = 0.09
    for sy in (-1, 1):
        y = sy * (0.5 - pd / 2)
        box(mod, L, pd, 0.025 * H, 0, y, walk + 0.0125 * H, 'stone', 0.02 * S)
        edges = [0.0] + GAPS + [1.0]
        gw = 0.07  # 틈 폭 (길이 비율)
        for k in range(len(edges) - 1):
            a = edges[k] + (gw / 2 if k > 0 else 0); b = edges[k + 1] - (gw / 2 if k < len(edges) - 2 else 0)
            if b - a > 0.01:
                box(mod, (b - a) * L - 0.02 * S, pd + 0.02, 0.035 * H, -L / 2 + (a + b) / 2 * L, y, 0.8425 * H, 'stone', 0.03 * S)
                box(mod, (b - a) * L + 0.04 * S, pd + 0.04, 0.12 * S, -L / 2 + (a + b) / 2 * L, y, 0.86 * H + 0.06 * S, 'cap', 0.02 * S)
        for g in GAPS:  # 틈 아래 화살 구멍
            box(mod, 0.14 * S, pd + 0.03, 0.9 * S, -L / 2 + g * L, y, walk - 2.4 * S, 'dark')

# wWall
wall_piece('W', 1.783, 1.081)
# wGate: 아치 폭 0.39L, 꼭대기 0.58H, 양옆 문루 기둥
LG, HG = 1.819, 1.009
wall_piece('G', LG, HG, (0.39 * LG, 0.58 * HG))
for sx in (-1, 1):
    x = sx * (0.39 * LG / 2 + 0.16 * LG / 2 + 0.02)
    box('G', 0.16 * LG, 0.12, 0.8 * HG, x, -0.55, 0.4 * HG, 'stone', 0.05 * S)  # 앞으로 내민 기둥
    for k in range(int(0.8 * HG / (0.6 * S))):
        w = 0.62 * S if k % 2 else 0.42 * S
        for xx in (x - 0.08 * LG, x + 0.08 * LG):
            box('G', w, 0.14, 0.55 * S, xx - math.copysign(w / 2 - 0.1 * S, xx - x), -0.56, 0.3 * S + k * 0.6 * S, 'cap', 0.02 * S)
    for zz in (0.35, 0.55):
        box('G', 0.16 * S, 0.02, 1.1 * S, x, -0.615, zz * HG, 'dark'); box('G', 0.5 * S, 0.02, 0.14 * S, x, -0.615, zz * HG + 0.15 * S, 'dark')
    box('G', 0.16 * LG + 0.04, 0.16, 0.05 * HG, x, -0.55, 0.8 * HG + 0.025 * HG, 'cap', 0.02 * S)
# kFooting: 2.052 x 1 x 0.728, 거친 돌 기단
LF, HF = 2.052, 0.728
box('F', LF, 1.0, HF, 0, 0, HF / 2, 'stone2')
S2 = S * 1.6
for sy in (-1, 1):
    z = 0; row = 0
    while z < HF - 0.004:
        h = min((0.55 + J(0.08)) * S2, HF - z); x = -LF / 2 - (0.5 * S2 if row % 2 else 0)
        while x < LF / 2:
            w = random.uniform(0.8, 1.3) * S2; a, b = max(x, -LF / 2), min(x + w, LF / 2)
            if b - a > 0.05 * S2: box('F', b - a - 0.06 * S, 0.1 * S, h - 0.06 * S, (a + b) / 2, sy * (0.5 + 0.04 * S), z + h / 2, random.choice(['stone2', 'stone2', 'stone']))
            x += w
        z += h; row += 1
# kDoors: 1 x 0.2 x 1 (두 짝, 정면 -Y)
for sx in (-1, 1):
    for p in range(4):
        x = sx * (0.02 + (p + 0.5) * 0.48 / 4)
        box('D', 0.48 / 4 - 0.006, 0.16, 0.97 - abs(J(0.01)), x, 0, 0.49, random.choice(['wood', 'woodDark', 'wood']), 0.004)
    for zz in (0.18, 0.5, 0.82):
        box('D', 0.47, 0.2, 0.05, sx * 0.255, -0.01, zz, 'iron')
        for k in range(5): cyl('D', 0.012, 0.22, sx * (0.06 + k * 0.095), -0.01, zz, 'iron', 6)
    cyl('D', 0.03, 0.22, sx * 0.4, -0.12, 0.45, 'iron', 10)  # 문고리
box('D', 1.0, 0.12, 0.06, 0, 0.02, 0.97, 'woodDark')
# doorSmashed: 1.261 x 1 x 0.218 부서진 판자 더미
for i in range(26):
    L2 = random.uniform(0.3, 0.75)
    box('X', L2, 0.1, 0.035, J(0.5), J(0.38), random.uniform(0.02, 0.17), random.choice(['wood', 'woodDark']), 0.004, (J(0.25), J(0.25), J(3.1)))
for i in range(4):
    box('X', random.uniform(0.3, 0.5), 0.04, 0.02, J(0.45), J(0.35), random.uniform(0.05, 0.19), 'iron', 0, (0, J(0.2), J(3.1)))

names = {'W': 'wWall', 'G': 'wGate', 'F': 'kFooting', 'D': 'kDoors', 'X': 'doorSmashed'}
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
        kk = random.uniform(0.8, 1.0)
        for li in p.loop_indices: ca.data[li].color = (kk, kk, kk * random.uniform(0.96, 1.0), 1)
    o.location.x = i * 3
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True)
print('ok', [(o.name, tuple(round(v, 3) for v in o.dimensions), len(o.data.polygons)) for o in bpy.data.objects])
