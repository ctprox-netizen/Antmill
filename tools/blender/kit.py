# 4장 소품 공용 도구: 모든 세트(공성·4장 소품·도시·왕좌실)가 같은 팔레트·같은 음영 규칙으로 만들어져 한 벌처럼 보이게.
# 게임은 이 파일들을 '물체 하나 = 메시 하나 = 재질 하나(색 그림)'로 읽는다(decor.piece, view.fitKit). 그래서 물체마다
# 조각을 하나로 합치고, 면마다 팔레트 그림의 한 칸을 가리키게 UV를 준다. 칸은 색마다 명암 5단계: 아래쪽 면일수록 어둡게,
# 조금씩 무작위로(손으로 칠한 듯). 크기는 예전 모델의 상자(dims.json, glTF 축: x 폭, y 높이, z 깊이)에 맞춘다.
# 블렌더 축: 폭 X, 깊이 Y(앞 = -Y → glTF +Z), 높이 Z. 원점은 바닥 가운데.
import bpy, bmesh, math, random, json, sys, mathutils
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = args[0] if args else '/tmp/kit.glb'
DIMS = json.load(open(args[1]))[args[3]] if len(args) > 3 else {}
ONLY = set(args[2].split(',')) if len(args) > 2 and args[2] else None
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(11)
J = lambda a: random.uniform(-a, a)

PAL = dict(
  wood='#6f4e33', wood2='#5a3e28', woodL='#8a6644', dark='#3a2a1c', plank='#7d5a3a', bark='#4d3826',
  iron='#3b3936', ironL='#5c5955', gold='#b08a3a', rope='#9b8460', leather='#7a5236',
  canvas='#d2c5a2', canvas2='#bcae8a', blackCloth='#2b2724', red='#8e2b23', redL='#a8473a', blue='#2f4c7a', yellow='#c49a3c',
  stone='#8c877e', stone2='#77736b', stoneL='#a39e94', cap='#9d978c', mortar='#6a665f', marble='#cfc8ba',
  plaster='#d6cbb2', timber='#4a3523', roofRed='#9c4e38', roofBlue='#56657c', roofGrey='#6e6a64', thatch='#a88d55',
  straw='#c9b06a', sack='#c2ab7e', water='#4e7e98', ember='#e0702a', coal='#2a2420', ash='#5d5852', soot='#2f2b28',
  earth='#7a6146', grass='#5f7040', rock='#8b8780', rock2='#6f6b65', candle='#e8dcb8', purple='#5a3a7a',
  leaf='#5f7a36', leafD='#46602a', adobe='#b98a5a', adobeL='#d2a676', sandstone='#b06e46', cactus='#5d7a4a',
)
NAMES = list(PAL)
SHADES = [0.72, 0.82, 0.92, 1.0, 1.08]
CELL, GRID = 8, 16
def _palette_image():
    img = bpy.data.images.new('kitPalette', GRID * CELL, GRID * CELL, alpha=False)
    px = [0.0] * (GRID * CELL * GRID * CELL * 4)
    for i, n in enumerate(NAMES):
        h = PAL[n]; c = [int(h[k:k + 2], 16) / 255 for k in (1, 3, 5)]
        for s, f in enumerate(SHADES):
            idx = i * len(SHADES) + s; gx, gy = idx % GRID, idx // GRID
            col = [min(1, v * f) for v in c]
            for yy in range(CELL):
                for xx in range(CELL):
                    p = ((gy * CELL + yy) * GRID * CELL + gx * CELL + xx) * 4
                    px[p:p + 4] = [*col, 1]
    img.pixels = px; img.file_format = 'PNG'; img.pack()
    return img
IMG = _palette_image()
MAT = bpy.data.materials.new('kit'); MAT.use_nodes = True
_t = MAT.node_tree.nodes.new('ShaderNodeTexImage'); _t.image = IMG; _t.interpolation = 'Closest'
MAT.node_tree.links.new(_t.outputs['Color'], MAT.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
MAT.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
TAG = {}  # per-object colour name (kept on the mesh as a material slot name until baked)
def _matfor(n):
    m = bpy.data.materials.get('c_' + n) or bpy.data.materials.new('c_' + n); return m

parts = []
def _add(o, m):
    o.data.materials.clear(); o.data.materials.append(_matfor(m)); parts.append(o); return o
def _bevel(o, b):
    if not b: return
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=1, affect='EDGES'); bm.to_mesh(o.data); bm.free()
def box(sx, sy, sz, x, y, z, m='wood', bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z), rotation=rot)
    o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    _bevel(o, bevel); return _add(o, m)
def cyl(r, h, x, y, z, m='wood', v=12, rot=(0, 0, 0), r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=v, location=(x, y, z), rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=v, location=(x, y, z), rotation=rot)
    return _add(bpy.context.object, m)
def ball(r, x, y, z, m='stone', sub=1, sc=(1, 1, 1), jit=0.0):
    bpy.ops.mesh.primitive_ico_sphere_add(radius=r, subdivisions=sub, location=(x, y, z))
    o = bpy.context.object; o.scale = sc; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if jit:
        for v in o.data.vertices: v.co += mathutils.Vector((J(jit), J(jit), J(jit))) * r
    return _add(o, m)
def torus(R, r, x, y, z, m='iron', rot=(0, 0, 0), maj=16, mn=6):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=maj, minor_segments=mn, location=(x, y, z), rotation=rot)
    return _add(bpy.context.object, m)
def poly(verts, faces, m='canvas', solid=0.0):
    me = bpy.data.meshes.new('p'); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new('p', me); bpy.context.collection.objects.link(o)
    if solid:
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = solid; md.offset = 0
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
    return _add(o, m)
def beam(p, q, w, m='wood', h=None):
    """A squared timber from point p to point q (w across, h deep)."""
    p, q = mathutils.Vector(p), mathutils.Vector(q); d = q - p; L = d.length
    o = box(w, h or w, L, 0, 0, 0, m, min(w, h or w) * 0.12)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); o.location = (p + q) / 2
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.select_set(False)
    return o
def pole(p, q, r, m='wood', v=8):
    p, q = mathutils.Vector(p), mathutils.Vector(q); d = q - p
    o = cyl(r, d.length, 0, 0, 0, m, v)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); o.location = (p + q) / 2
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.select_set(False)
    return o
def stake(x, y, h, r, m='wood', lean=(0, 0), tip=0.25):
    """A sharpened post standing at (x, y): body then a point."""
    a = cyl(r, h * (1 - tip), x, y, h * (1 - tip) / 2, m, 7)
    b = cyl(r, h * tip, x, y, h * (1 - tip) + h * tip / 2, m, 7, r2=0.0)
    if lean != (0, 0):
        for o in (a, b):
            o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.transform.rotate(value=lean[0], orient_axis='X', center_override=(x, y, 0)); bpy.ops.transform.rotate(value=lean[1], orient_axis='Y', center_override=(x, y, 0)); o.select_set(False)
    return a, b
def barrel(x, y, z, r=0.3, h=0.8, lying=False, rotz=0.0):
    rot = (0, math.pi / 2, rotz) if lying else (0, 0, rotz)
    out = [cyl(r * 0.92, h, x, y, z, 'wood', 12, rot)]
    mid = cyl(r, h * 0.6, x, y, z, 'woodL', 12, rot); out.append(mid)
    for k in (-0.38, 0.38):
        off = mathutils.Vector((0, 0, k * h)); off.rotate(mathutils.Euler(rot))
        out.append(cyl(r * 0.97, 0.05, x + off.x, y + off.y, z + off.z, 'iron', 12, rot))
    return out
def crate(x, y, z, s=0.6, rotz=0.0, m='plank'):
    out = [box(s, s, s, x, y, z, m, 0.02, (0, 0, rotz))]
    for sx in (-1, 1):  # framed edges
        for sy in (-1, 1):
            off = mathutils.Vector((sx * s / 2, sy * s / 2, 0)); off.rotate(mathutils.Euler((0, 0, rotz)))
            out.append(box(0.08 * s, 0.08 * s, s * 1.02, x + off.x, y + off.y, z, 'wood2', 0, (0, 0, rotz)))
    out.append(box(s * 1.01, s * 0.08, s * 1.2, x, y, z, 'wood2', 0, (0, rotz, 0)) if False else box(s * 1.02, s * 1.02, 0.08 * s, x, y, z + s / 2, 'wood2', 0, (0, 0, rotz)))
    return out
def sack(x, y, z, s=0.35, rotz=0.0, m='sack'):
    o = ball(s, x, y, z + s * 0.6, m, 2, (1, 0.8, 0.75), 0.06); o.rotation_euler = (0, 0, rotz)
    ball(s * 0.32, x, y, z + s * 1.15, m, 1, (1, 1, 0.8))
    return o
def rock(x, y, z, r, m='rock', seed=0, sc=(1, 1, 0.7)):
    random.seed(seed + 1000)
    o = ball(r, x, y, z, m, 2, sc, 0.22); return o
def stones_ring(cx, cy, R, n, r, m='stone'):
    for k in range(n):
        a = k / n * math.tau + J(0.1); rock(cx + math.cos(a) * R, cy + math.sin(a) * R, r * 0.35, r, m, k, (1, 0.8, 0.55))
def ashlar_box(sx, sy, sz, x, y, z, m=('stone', 'stone2', 'stoneL'), course=0.3, block=0.55, gap=0.025, faces='all'):
    """A block of masonry: a mortar core with stones laid in courses on its four sides."""
    box(sx - gap * 2, sy - gap * 2, sz, x, y, z, 'mortar')
    zz = z - sz / 2; row = 0
    while zz < z + sz / 2 - 0.01:
        h = min(course, z + sz / 2 - zz)
        for side, (L, ax) in enumerate(((sx, 'x'), (sy, 'y'), (sx, 'x'), (sy, 'y'))):
            if faces != 'all' and side not in faces: continue
            off = (row % 2) * block / 2; t = -L / 2 - off
            while t < L / 2 - 0.01:
                a, b = max(t, -L / 2), min(t + block * random.uniform(0.8, 1.2), L / 2)
                if b - a > 0.05:
                    w = b - a - gap; c = (a + b) / 2; d = 0.06
                    if side == 0: box(w, d, h - gap, x + c, y - sy / 2 + d / 2 - 0.01, zz + h / 2, random.choice(m), 0.01)
                    if side == 2: box(w, d, h - gap, x + c, y + sy / 2 - d / 2 + 0.01, zz + h / 2, random.choice(m), 0.01)
                    if side == 1: box(d, w, h - gap, x + sx / 2 - d / 2 + 0.01, y + c, zz + h / 2, random.choice(m), 0.01)
                    if side == 3: box(d, w, h - gap, x - sx / 2 + d / 2 - 0.01, y + c, zz + h / 2, random.choice(m), 0.01)
                t = b
        zz += h; row += 1

built = []
def finish(name):
    """Join what was made since the last finish into one object named `name`, fitted to its old box, coloured from the palette."""
    global parts
    if not parts: return
    if ONLY is not None and name not in ONLY:
        for o in parts: bpy.data.objects.remove(o)
        parts.clear(); return
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join()
    o = bpy.context.object; o.name = name; o.data.name = name; parts.clear()
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    vs = [v.co for v in o.data.vertices]; mn = [min(v[k] for v in vs) for k in range(3)]; mx = [max(v[k] for v in vs) for k in range(3)]
    size = [mx[k] - mn[k] for k in range(3)]
    for v in o.data.vertices: v.co -= mathutils.Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]))
    if name in DIMS:
        # the game scales a piece uniformly (by its height or its longest side), so only proportions matter: keep ours,
        # scaled to the old height, and report how the footprint compares with the old one
        tw, th, td = DIMS[name]; f = th / size[2]
        for v in o.data.vertices: v.co *= f
        rx, ry = size[0] * f / tw, size[1] * f / td
        print(f'FIT {name}: footprint x{rx:.2f} y{ry:.2f} of old' + ('  <-- check' if max(rx, ry, 1 / rx, 1 / ry) > 1.3 else ''))
    # colour: each face -> its colour's cell, shade by height (lower darker) with a little noise
    me = o.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    uv = me.uv_layers.new(name='UVMap'); zmax = max(v.co.z for v in me.vertices) or 1
    random.seed(hash(name) & 0xffff)
    for p in me.polygons:
        cname = me.materials[p.material_index].name[2:] if me.materials else 'wood'
        ci = NAMES.index(cname) if cname in NAMES else 0
        hz = p.center.z / zmax; up = p.normal.z
        s = 1.6 + hz * 1.6 + up * 0.8 + J(0.9) - (0.8 if up < -0.5 else 0)
        si = max(0, min(len(SHADES) - 1, int(round(s)))) if cname not in ('ember', 'candle', 'gold') else 4
        idx = ci * len(SHADES) + si; gx, gy = idx % GRID, idx // GRID
        u = (gx * CELL + CELL / 2) / (GRID * CELL); w = (gy * CELL + CELL / 2) / (GRID * CELL)
        for li in p.loop_indices: uv.data[li].uv = (u, w)
        p.use_smooth = False
    me.materials.clear(); me.materials.append(MAT)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free()
    o.location.x = len(built) * 4.0; built.append(o)
    print(f'OBJ {name} tris {sum(len(p.vertices) - 2 for p in me.polygons)}')

def export():
    for m in list(bpy.data.materials):
        if m.name.startswith('c_'): bpy.data.materials.remove(m)
    for o in built: o.location = (0, 0, 0)
    bpy.ops.object.select_all(action='DESELECT')
    for o in built: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True,
                              export_normals=False, export_vertex_color='NONE' if bpy.app.version >= (4, 2, 0) else None) if False else \
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_normals=False)
    print('EXPORT', OUT, len(built))

def cut(target, cutter):
    """Carve `cutter` out of `target` (both made with the helpers); the cutter goes."""
    md = target.modifiers.new('c', 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.object = cutter; md.solver = 'EXACT'
    bpy.context.view_layer.objects.active = target; bpy.ops.object.modifier_apply(modifier='c')
    if cutter in parts: parts.remove(cutter)
    bpy.data.objects.remove(cutter)
    return target
def prism(profile, depth, y=0.0, m='stone'):
    """A solid from a closed outline in the XZ plane, `depth` thick along Y (centred on y)."""
    n = len(profile); vs = [(x, y - depth / 2, z) for x, z in profile] + [(x, y + depth / 2, z) for x, z in profile]
    faces = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me = bpy.data.meshes.new('pr'); me.from_pydata(vs, [], faces); me.update()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('pr', me); bpy.context.collection.objects.link(o); return _add(o, m)
def arch_outline(w, top, z0=0.0, x=0.0, v=12):
    r = w / 2; spring = top - r
    pts = [(x - r, z0), (x + r, z0)] + [(x + math.cos(math.pi * k / v) * r, spring + math.sin(math.pi * k / v) * r) for k in range(v + 1)]
    return pts
def arch_cutter(w, top, depth, x=0, y=0, z0=-0.05, v=12):
    """A doorway shape (straight sides, round head) w wide, reaching `top`, for cut()."""
    return prism(arch_outline(w, top, z0, x, v), depth, y, 'dark')
