# 성채 정문 (castleGate 대체) — 치수는 view.ts castleGate 그대로
# 게임 좌표: 정면 +z, 바닥 y=0, 가운데 x=0. 블렌더: 정면 -Y, 위 +Z. 폭 x -21.3..21.3
import bpy, bmesh, math, random, sys
from mathutils import Vector, Euler

out = sys.argv[sys.argv.index('--') + 1]
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, hexc):
    m = bpy.data.materials.new(name); m.use_nodes = True
    c = tuple(int(hexc[i:i + 2], 16) / 255 for i in (1, 3, 5))
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*[x ** 2.2 for x in c], 1)
    return m
M = {k: mat(k, v) for k, v in dict(stone='#8a857c', stone2='#75716a', cap='#9a958b', dark='#1a1612', wood='#5e4430', woodDark='#41301f', iron='#34322f', roof='#4a4f5a').items()}
objs = []
J = lambda a: random.uniform(-a, a)

def box(sx, sy, sz, x, y, z, m='stone', bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot)
    o = bpy.context.object; o.scale = (sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES'); bm.to_mesh(o.data); bm.free()
    o.data.materials.append(M[m]); objs.append(o); return o

def cyl(r, h, x, y, z, m='stone', v=16, r2=None, rot=(0, 0, 0)):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v, location=(x, y, z), rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=v, location=(x, y, z), rotation=rot)
    o = bpy.context.object; o.data.materials.append(M[m]); objs.append(o); return o

def ashlar(x0, x1, z0, z1, yface, side, bh=0.46):
    """돌 블록 줄눈: 면(y=yface) 위에 살짝 튀어나온 블록을 엇갈려 쌓음. side=-1 앞, +1 뒤"""
    z = z0; row = 0
    while z < z1 - 0.05:
        h = min(bh + J(0.06), z1 - z)
        x = x0 - (0.45 if row % 2 else 0) + J(0.1)
        while x < x1 - 0.02:
            w = random.uniform(0.7, 1.15); a, b = max(x, x0), min(x + w, x1)
            if b - a > 0.08:
                box(b - a - 0.05, 0.07, h - 0.05, (a + b) / 2, yface + side * 0.03, z + h / 2, random.choice(['stone', 'stone', 'stone', 'stone2', 'cap']), 0.018)
            x += w
        z += h; row += 1

def crenels(x0, x1, y, ztop, step=1.15, mw=0.62, mh=0.75, md=0.42):
    n = int((x1 - x0) / step)
    for i in range(n):
        x = x0 + (i + 0.5) * (x1 - x0) / n
        box(mw, md, mh, x, y, ztop + mh / 2, 'stone', 0.03)

H_WALL, H_TOW, GW, GH, TW = 5.6, 8.6, 4.4, 4.6, 4.2

# --- 성벽 (양쪽): 깊이 1.9 (y -0.95..0.95), 높이 5.6
for s in (-1, 1):
    a, b = GW / 2 + TW, 19.0
    x0, x1 = (a, b) if s > 0 else (-b, -a)
    box(x1 - x0, 1.9, H_WALL, (x0 + x1) / 2, 0, H_WALL / 2, 'stone2')
    ashlar(x0, x1, 0, H_WALL - 0.3, -0.95, -1); ashlar(x0, x1, 0, H_WALL - 0.3, 0.95, 1)
    box(x1 - x0, 0.7, 0.32, (x0 + x1) / 2, 0, H_WALL, 'cap', 0.02)  # 길 바닥
    box(x1 - x0, 0.34, 0.5, (x0 + x1) / 2, -1.02, H_WALL - 0.15, 'cap', 0.03)  # 앞 처마 돌
    box(x1 - x0, 0.3, 0.45, (x0 + x1) / 2, 1.0, H_WALL - 0.15, 'cap', 0.03)
    box(x1 - x0, 0.3, 0.35, (x0 + x1) / 2, -0.95, H_WALL + 0.25, 'stone', 0.02)  # 흉벽 아랫단
    crenels(x0 + 0.2, x1 - 0.2, -0.95, H_WALL + 0.42)
    crenels(x0 + 0.2, x1 - 0.2, 0.95, H_WALL + 0.1, 1.4, 0.55, 0.6, 0.3)  # 안쪽 낮은 난간
    for x in [x0 + 2 + i * 3.4 for i in range(int((x1 - x0 - 2) / 3.4))]:  # 앞 버팀벽
        box(0.9, 0.6, 2.4, x, -1.15, 1.2, 'stone2', 0.05)
        box(0.9, 0.5, 0.5, x, -1.0, 2.55, 'cap', 0.04, (0.6, 0, 0))
    # 끝 원탑 r 2.0~2.3, 높이 8.6
    tx = s * 19.0
    cyl(2.3, 1.2, tx, 0, 0.6, 'stone2', 20, 2.15)
    cyl(2.1, H_TOW - 1.8, tx, 0, 1.2 + (H_TOW - 1.8) / 2, 'stone', 20, 2.0)
    for k in range(int((H_TOW - 1.8) / 0.5)):  # 돌 띠
        if k % 2: cyl(2.08 - k * 0.003, 0.08, tx, 0, 1.4 + k * 0.5, 'stone2', 20)
    cyl(2.45, 0.45, tx, 0, H_TOW - 0.35, 'cap', 20)  # 내민 돌
    for k in range(10):  # 받침 까치발
        a2 = k * math.tau / 10; box(0.35, 0.35, 0.6, tx + math.cos(a2) * 2.15, math.sin(a2) * 2.15, H_TOW - 0.85, 'stone2', 0.03, (0, 0, a2))
    for k in range(10):  # 총안 머리
        a2 = (k + 0.5) * math.tau / 10; box(0.75, 0.42, 0.8, tx + math.cos(a2) * 2.2, math.sin(a2) * 2.2, H_TOW + 0.28, 'stone', 0.03, (0, 0, a2 + math.pi / 2))
    for zz in (3.2, 5.6):  # 화살 구멍
        for a2 in (-math.pi / 2 - 0.5, -math.pi / 2 + 0.5):
            box(0.14, 0.2, 0.9, tx + math.cos(a2) * 2.03, math.sin(a2) * 2.03, zz, 'dark', 0, (0, 0, a2 + math.pi / 2))
    cyl(2.2, 2.6, tx, 0, H_TOW + 1.4, 'roof', 20, 0.05)  # 뾰족 지붕

# --- 문루 두 탑: 폭 4.2, 깊이 3.2, 가운데 x=±4.3, y -0.3 쪽으로 (게임 z+0.3 = 블렌더 y-0.3)
for s in (-1, 1):
    x = s * (GW / 2 + TW / 2); y = -0.3
    box(TW, 3.2, H_TOW, x, y, H_TOW / 2, 'stone2')
    ashlar(x - TW / 2, x + TW / 2, 0, H_TOW - 0.6, y - 1.6, -1); ashlar(x - TW / 2, x + TW / 2, 0, H_TOW - 0.6, y + 1.6, 1)
    box(TW + 0.3, 3.5, 0.9, x, y, 0.45, 'stone', 0.05)  # 밑단
    for ax_, d in ((0, 1), (1, 0)):  # 모서리 돌 (귀돌)
        pass
    for k in range(2, int(H_TOW / 0.6)):
        for cx in (x - TW / 2, x + TW / 2):
            for cy in (y - 1.6, y + 1.6):
                w = 0.6 if k % 2 else 0.4
                box(w, 0.4 if k % 2 else 0.6, 0.55, cx - math.copysign(w / 2 - 0.15, cx - x), cy - math.copysign((0.4 if k % 2 else 0.6) / 2 - 0.15, cy - y), 0.3 + k * 0.6, 'cap', 0.03)
    # 까치발 + 내민 총안
    for i in range(6):
        box(0.32, 0.6, 0.55, x - TW / 2 + 0.35 + i * (TW - 0.7) / 5, y - 1.75, H_TOW - 0.5, 'stone', 0.03)
    box(TW + 0.6, 3.9, 0.45, x, y, H_TOW - 0.05, 'cap', 0.03)
    for i in range(4): box(0.7, 0.5, 0.8, x + (i - 1.5) * 1.12, y - 1.75, H_TOW + 0.55, 'stone', 0.03)
    for i in range(4): box(0.7, 0.5, 0.8, x + (i - 1.5) * 1.12, y + 1.75, H_TOW + 0.55, 'stone', 0.03)
    for j in (-1, 1): box(0.5, 0.7, 0.8, x + s * (TW / 2 + 0.05) * 1, y + j * 1.0, H_TOW + 0.55, 'stone', 0.03)
    for zz in (2.6, 5.4):  # 화살 구멍 (십자)
        for xx in (x - 0.8, x + 0.8):
            box(0.16, 0.2, 1.1, xx, y - 1.66, zz, 'dark'); box(0.5, 0.2, 0.14, xx, y - 1.66, zz + 0.15, 'dark')

# --- 아치 문 (가운데): 폭 4.4, 높이 4.6, 위 몸체 깊이 2.8 (y -0.2)
cy0 = -0.2
mid = box(GW + 0.02, 2.8, H_TOW, 0, cy0, H_TOW / 2, 'stone2')
cut = box(GW - 0.4, 4.0, GH - 1.6, 0, cy0, (GH - 1.6) / 2 - 0.01, 'dark')
arc = cyl((GW - 0.4) / 2, 4.0, 0, cy0, GH - 1.6, 'dark', 24, None, (math.pi / 2, 0, 0))
for c in (cut, arc):
    mod = mid.modifiers.new('cut', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = c
    bpy.context.view_layer.objects.active = mid; bpy.ops.object.modifier_apply(modifier='cut')
for c in (cut, arc): objs.remove(c); bpy.data.objects.remove(c)
ashlar(-GW / 2, GW / 2, GH + 0.6, H_TOW - 0.6, cy0 - 1.4, -1)
r0 = (GW - 0.4) / 2
for k in range(13):  # 아치 홍예돌
    a2 = math.pi * k / 12
    box(0.55, 0.5, 0.42, math.cos(a2) * (r0 + 0.25), cy0 - 1.45, GH - 1.6 + math.sin(a2) * (r0 + 0.25), 'cap', 0.03, (0, -(a2 - math.pi / 2), 0))
box(GW - 0.42, 2.7, 0.06, 0, cy0, 0.04, 'dark')  # 통로 바닥 그늘
box(GW - 0.42, 0.1, GH, 0, cy0 + 1.3, GH / 2, 'dark')  # 통로 안쪽
for i in range(5):  # 들어올린 철창
    box(0.12, 0.12, 1.3, (i - 2) * 0.82, cy0 - 0.9, GH - 0.7 + 0.2, 'iron')
box(GW - 0.5, 0.14, 0.14, 0, cy0 - 0.9, GH - 1.25, 'iron'); box(GW - 0.5, 0.14, 0.14, 0, cy0 - 0.9, GH - 0.55, 'iron')
for i in range(5): cyl(0.07, 0.22, (i - 2) * 0.82, cy0 - 0.9, GH - 1.45, 'iron', 6, 0.0, (math.pi, 0, 0))
# 문짝 (안쪽으로 활짝, 통로 벽에 붙음): 경첩 = 아치 앞쪽 양옆
for s_ in (-1, 1):
    hx, hy = s_ * (GW / 2 - 0.35), cy0 - 1.1
    lw, lh = GW / 2 - 0.3, GH - 1.0
    dx, dy = -s_ * math.cos(1.35), math.sin(1.35)
    rz = math.atan2(dy, dx)
    for p_ in range(5):
        t = (p_ + 0.5) / 5 * lw
        box(lw / 5 - 0.02, 0.16, lh - abs(J(0.06)), hx + dx * t, hy + dy * t, (lh) / 2 + 0.05, random.choice(['wood', 'woodDark', 'wood']), 0.01, (0, 0, rz))
    for zz in (0.6, lh * 0.5, lh - 0.5):
        t = lw / 2
        box(lw, 0.2, 0.12, hx + dx * t + s_ * 0.03, hy + dy * t, zz, 'iron', 0, (0, 0, rz))

# --- 합치기 + 면 명암
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
o = bpy.context.object; o.name = 'castleGate'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
ca = o.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
for p in o.data.polygons:
    p.use_smooth = False
    k = random.uniform(0.8, 1.0) * (0.86 if p.normal.z < -0.5 else 1.0)
    for li in p.loop_indices: ca.data[li].color = (k, k, k * random.uniform(0.96, 1.0), 1)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_yup=True)
print('ok', tuple(round(v, 2) for v in o.dimensions), len(o.data.polygons))
