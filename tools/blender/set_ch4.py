# 4장 소품(ch4.glb) 30종. 앞 = -Y(게임 +z, 놓을 때 바라보는 쪽). 노포는 앞으로 쏜다. 상륙선은 이물이 -X(갑판·뱃전을 게임이 읽는다).
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
def wheel(x, y, z, r, axis='x', m='wood2', spokes=6, w=0.06):
    rot = (0, math.pi / 2, 0) if axis == 'x' else (math.pi / 2, 0, 0)
    torus(r * 0.9, r * 0.12, x, y, z, m, rot, 16, 5); torus(r * 0.98, r * 0.06, x, y, z, 'iron', rot, 16, 4)
    cyl(r * 0.18, w * 1.6, x, y, z, 'dark', 8, rot)
    for k in range(spokes):
        a = k / spokes * math.pi
        if axis == 'x': beam((x, y + math.cos(a) * r * 0.85, z + math.sin(a) * r * 0.85), (x, y - math.cos(a) * r * 0.85, z - math.sin(a) * r * 0.85), r * 0.09, m)
        else: beam((x + math.cos(a) * r * 0.85, y, z + math.sin(a) * r * 0.85), (x - math.cos(a) * r * 0.85, y, z - math.sin(a) * r * 0.85), r * 0.09, m)
def planks(x0, x1, y, z, h, n, m='plank', d=0.04, gap=0.012):
    w = (x1 - x0) / n
    for k in range(n): box(w - gap, d, h * random.uniform(0.94, 1.0), x0 + (k + 0.5) * w, y, z + h / 2, random.choice([m, 'wood', 'woodL']), 0.004)
def arrow(p, d, L=0.35, m='wood'):
    q = (p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L); pole(p, q, 0.008, m, 4)
    poly([(q[0], q[1], q[2]), (q[0] + d[0] * 0.06, q[1] + d[1] * 0.06 + 0.03, q[2] + d[2] * 0.06), (q[0] + d[0] * 0.06, q[1] + d[1] * 0.06 - 0.03, q[2] + d[2] * 0.06)], [(0, 1, 2)], 'red', 0.004)

# crates 1.70:1:1.32 — 상자 더미와 통 둘, 자루
crate(-0.5, 0.05, 0.28, 0.56, 0.08); crate(0.12, 0.12, 0.26, 0.52, -0.25); crate(-0.38, 0.1, 0.78, 0.46, 0.3)
barrel(0.62, 0.25, 0.3, 0.22, 0.6); barrel(0.55, -0.32, 0.28, 0.21, 0.56)
for x, y, r in ((-0.1, -0.45, 0.4), (0.2, -0.5, 1.1)): sack(x, y, 0, 0.19, r)
finish('crates')
# barrels 1.99:1:1.88 — 통 무더기(하나는 누움), 자루, 밧줄
for x, y in ((-0.45, 0.25), (0.05, 0.4), (0.5, 0.15), (-0.2, -0.15)): barrel(x, y, 0.33, 0.25, 0.66, False, J(1))
barrel(0.1, 0.12, 0.92, 0.23, 0.6)
barrel(0.45, -0.45, 0.23, 0.22, 0.62, True, 0.4)
for x, y, r in ((-0.7, -0.5, 0.2), (-0.35, -0.65, 1.3), (0.85, 0.55, 2.2)): sack(x, y, 0, 0.2, r)
torus(0.12, 0.028, -0.75, 0.55, 0.03, 'rope', (0, 0, 0), 12, 5)
finish('barrels')
# brazier 0.98:1:0.94 — 쇠 화로: 네 굽은 다리, 테 두른 그릇, 숯불
cyl(0.42, 0.22, 0, 0, 0.78, 'iron', 14, r2=0.47); torus(0.47, 0.035, 0, 0, 0.89, 'ironL', (0, 0, 0), 16, 5)
cyl(0.36, 0.05, 0, 0, 0.66, 'iron', 14)
for k in range(9): ball(0.1, math.cos(k * 0.7) * 0.25 * (k % 3) / 2, math.sin(k * 0.7) * 0.25 * (k % 3) / 2, 0.88, 'ember' if k % 2 else 'coal', 1, (1, 1, 0.6))
for k in range(4):
    a = k * math.pi / 2 + math.pi / 4; c, s = math.cos(a), math.sin(a)
    beam((c * 0.32, s * 0.32, 0.68), (c * 0.42, s * 0.42, 0.3), 0.06, 'iron'); beam((c * 0.42, s * 0.42, 0.3), (c * 0.48, s * 0.48, 0.0), 0.06, 'iron')
    box(0.12, 0.12, 0.03, c * 0.48, s * 0.48, 0.015, 'iron', 0.005)
torus(0.32, 0.02, 0, 0, 0.3, 'iron', (0, 0, 0), 16, 4)
finish('brazier')
# dummy 0.51:1:0.68 — 짚 허수아비: 말뚝, 짚 몸통, 가로 팔, 왼팔(+X)에 둥근 방패
cyl(0.04, 1.0, 0, 0, 0.5, 'wood2', 8)
cyl(0.13, 0.34, 0, 0, 0.62, 'straw', 10); cyl(0.12, 0.06, 0, 0, 0.47, 'straw', 10, r2=0.06)
torus(0.13, 0.015, 0, 0, 0.55, 'rope', (0, 0, 0), 12, 4); torus(0.13, 0.015, 0, 0, 0.7, 'rope', (0, 0, 0), 12, 4)
ball(0.09, 0, 0, 0.88, 'sack', 2, (1, 1, 1.1)); box(0.07, 0.02, 0.02, 0, -0.085, 0.9, 'dark')
beam((-0.24, 0, 0.74), (0.2, 0, 0.74), 0.035, 'wood')
cyl(0.16, 0.035, 0.22, -0.08, 0.68, 'wood', 14, (math.pi / 2, 0, 0.35)); cyl(0.05, 0.05, 0.22, -0.1, 0.68, 'iron', 8, (math.pi / 2, 0, 0.35))
box(0.32, 0.5, 0.04, 0, 0.05, 0.02, 'wood2', 0.01, (0, 0, 0.2)); box(0.5, 0.06, 0.04, 0, 0.05, 0.02, 'wood2', 0.01)
finish('dummy')
# trough 1.58:1:1.83 — 길쭉한(Y) 물통, 다리, 위에 두레박
L = 1.6
for s in (-1, 1): box(0.06, L, 0.4, s * 0.34, 0, 0.42, 'plank', 0.008)
for s in (-1, 1): box(0.74, 0.06, 0.4, 0, s * (L / 2 - 0.03), 0.42, 'wood', 0.008)
box(0.62, L - 0.1, 0.05, 0, 0, 0.25, 'wood2'); box(0.62, L - 0.12, 0.02, 0, 0, 0.55, 'water')
for s in (-1, 1):
    for t in (-1, 1): box(0.07, 0.07, 0.3, s * 0.3, t * (L / 2 - 0.12), 0.12, 'wood2', 0.008, (0, s * 0.15, 0))
cyl(0.13, 0.2, 0.18, -0.55, 0.72, 'wood', 10, r2=0.11); torus(0.12, 0.012, 0.18, -0.55, 0.78, 'iron', (0, 0, 0), 12, 4)
torus(0.1, 0.008, 0.18, -0.55, 0.84, 'iron', (0, math.pi / 2, 0), 10, 4)
finish('trough')
# spearRack 0.89:1:0.88 — A자 틀, 창 다섯, 앞(-Y)에 문장 방패 셋
for s in (-1, 1):
    beam((s * 0.4, -0.38, 0), (s * 0.4, 0.0, 0.72), 0.06, 'wood'); beam((s * 0.4, 0.38, 0), (s * 0.4, 0.0, 0.72), 0.06, 'wood')
beam((-0.43, 0, 0.7), (0.43, 0, 0.7), 0.06, 'wood2'); beam((-0.43, -0.2, 0.32), (0.43, -0.2, 0.32), 0.05, 'wood2')
for k in range(5):
    x = -0.3 + k * 0.15; pole((x, -0.14, 0.02), (x, 0.05, 0.92), 0.014, 'wood', 6)
    cyl(0.03, 0.1, x, 0.052, 0.95, 'ironL', 6, (-0.2, 0, 0), r2=0.0)
for k, x in enumerate((-0.27, 0.0, 0.27)):
    poly([(x - 0.11, -0.25, 0.62), (x + 0.11, -0.25, 0.62), (x + 0.1, -0.24, 0.42), (x, -0.23, 0.32), (x - 0.1, -0.24, 0.42)], [(0, 1, 2, 3, 4)], 'blackCloth', 0.03)
    box(0.07, 0.02, 0.07, x, -0.27, 0.5, 'gold', 0.005, (0, 0.785, 0))
finish('spearRack')
# brokenCart 1.57:1:1.16 — 바퀴 하나 빠져 기운 짐수레, 손잡이 -X, 빠진 바퀴는 바닥에
bed = []
for o in [box(0.9, 0.7, 0.05, 0.1, 0, 0.42, 'plank', 0.01)]: bed.append(o)
for s in (-1, 1): bed.append(box(0.9, 0.04, 0.25, 0.1, s * 0.35, 0.56, 'wood', 0.006)); 
bed.append(box(0.04, 0.7, 0.25, 0.55, 0, 0.56, 'wood', 0.006))
for s in (-1, 1): bed.append(beam((0.5, s * 0.25, 0.4), (-0.75, s * 0.2, 0.2), 0.05, 'wood2'))
for o in bed: o.select_set(True)
bpy.context.view_layer.objects.active = bed[0]; bpy.ops.transform.rotate(value=0.25, orient_axis='X', center_override=(0, 0, 0)); bpy.ops.object.select_all(action='DESELECT')
wheel(0.15, 0.42, 0.33, 0.33, 'x')
wheel(0.25, -0.62, 0.05, 0.32, 'z'); 
for k in range(3): box(0.3, 0.06, 0.03, -0.2 + k * 0.16, -0.25 + J(0.1), 0.02, 'plank', 0.004, (0, 0, J(1)))
finish('brokenCart')
# mantlet 0.83:1:0.78 — 바퀴 달린 이동 방패: 널판 벽(앞 -Y)에 화살이 박히고, 뒤 버팀대
planks(-0.4, 0.4, -0.15, 0.05, 0.92, 7, 'plank', 0.05)
for z in (0.25, 0.7): box(0.82, 0.04, 0.06, 0, -0.11, z, 'wood2', 0.005)
box(0.08, 0.04, 0.6, 0, -0.11, 0.5, 'wood2', 0.004, (0, 0.9, 0))
for s in (-1, 1): beam((s * 0.32, -0.1, 0.85), (s * 0.3, 0.35, 0.05), 0.05, 'wood'); wheel(s * 0.42, -0.1, 0.12, 0.12, 'x')
box(0.06, 0.04, 0.12, 0, -0.18, 0.62, 'dark')  # 엿보는 틈
for p in ((-0.2, 0.7), (0.1, 0.5), (0.25, 0.78), (-0.05, 0.3), (0.3, 0.3)): arrow((p[0], -0.17, p[1]), (J(0.2), -0.95, 0.15 + J(0.1)), 0.3)
finish('mantlet')
# catapultWreck 1.68:1:1.18 — 바퀴 달린 투석기 틀, 부러진 팔과 바구니(+X)
for s in (-1, 1): box(1.4, 0.08, 0.1, 0, s * 0.33, 0.25, 'wood', 0.01)
for x in (-0.6, 0.0, 0.6): box(0.08, 0.74, 0.08, x, 0, 0.25, 'wood2', 0.008)
for s in (-1, 1):
    beam((-0.15, s * 0.33, 0.3), (-0.05, s * 0.3, 0.88), 0.08, 'wood'); beam((0.35, s * 0.33, 0.3), (-0.05, s * 0.3, 0.88), 0.08, 'wood')
    for x in (-0.5, 0.5): wheel(x, s * 0.42, 0.18, 0.18, 'z')
beam((-0.12, -0.32, 0.84), (-0.12, 0.32, 0.84), 0.07, 'wood2')
cyl(0.12, 0.5, -0.4, 0, 0.36, 'rope', 10, (math.pi / 2, 0, 0))
beam((-0.4, 0, 0.36), (0.35, 0.05, 0.55), 0.08, 'wood')  # 부러진 팔
beam((0.45, 0.1, 0.12), (0.75, 0.2, 0.05), 0.07, 'woodL')
cyl(0.15, 0.1, 0.72, -0.2, 0.06, 'wood2', 10, (0.4, 0, 0))
finish('catapultWreck')
# ballista 1.67:1:1.60 — 바퀴 달린 받침 위 큰 쇠뇌, 앞(-Y)으로 쏜다
for s in (-1, 1): box(0.1, 1.2, 0.1, s * 0.3, 0, 0.22, 'wood', 0.01)
for y in (-0.45, 0.45): box(0.7, 0.08, 0.08, 0, y, 0.22, 'wood2', 0.008)
for s in (-1, 1):
    for y in (-0.4, 0.4): wheel(s * 0.4, y, 0.17, 0.17, 'x')
box(0.14, 0.14, 0.32, 0, 0, 0.42, 'wood2', 0.01)
box(0.12, 1.3, 0.08, 0, -0.05, 0.62, 'wood', 0.01)  # 몸대(Y)
box(0.3, 0.16, 0.16, 0, -0.55, 0.62, 'wood2', 0.01)
for s in (-1, 1):
    beam((s * 0.12, -0.55, 0.64), (s * 0.55, -0.45, 0.7), 0.05, 'wood'); beam((s * 0.55, -0.45, 0.7), (s * 0.8, -0.25, 0.7), 0.04, 'wood')
    pole((s * 0.8, -0.25, 0.7), (0, 0.35, 0.67), 0.008, 'rope', 4)
cyl(0.06, 0.25, 0, 0.6, 0.62, 'wood2', 8, (0, math.pi / 2, 0)); 
pole((0, 0.45, 0.68), (0, -0.82, 0.68), 0.018, 'woodL', 6); cyl(0.04, 0.12, 0, -0.86, 0.68, 'ironL', 6, (math.pi / 2, 0, 0), r2=0.0)
finish('ballista')
# fascines 1.49:1:1.28 — 섶나무 단 다섯을 밧줄로 묶어 쌓음(길이 X)
for i, (y, z) in enumerate(((-0.3, 0.17), (0.0, 0.17), (0.3, 0.17), (-0.15, 0.48), (0.15, 0.48), (0.0, 0.79))):
    cyl(0.17, 1.4, J(0.05), y, z, 'bark' if i % 2 else 'wood2', 9, (0, math.pi / 2, 0))
    for k in range(6): pole((-0.7, y + J(0.1), z + J(0.1)), (0.7, y + J(0.1), z + J(0.1)), 0.02, 'wood', 4)
    for x in (-0.45, 0.0, 0.45): torus(0.175, 0.018, x, y, z, 'rope', (0, math.pi / 2, 0), 10, 4)
finish('fascines')
# oars 6.46:1:7.41 — 바닥에 흩어진 노 넷과 판자
for k in range(4):
    a = k * 0.8 + 0.3; c, s = math.cos(a), math.sin(a)
    pole((-c * 0.55, -s * 0.55, 0.04 + k * 0.03), (c * 0.45, s * 0.45, 0.04 + k * 0.03), 0.025, 'woodL', 6)
    box(0.26, 0.1, 0.02, c * 0.55, s * 0.55, 0.04 + k * 0.03, 'plank', 0.004, (0, 0, a))
for k in range(3): box(0.5, 0.1, 0.03, J(0.4), J(0.4), 0.015, 'plank', 0.004, (0, 0, J(3)))
finish('oars')
# rock 2.45:1:2.59 — 납작한 바위
rock(0, 0, 0.25, 0.6, 'rock', 1, (1, 1.05, 0.42)); rock(0.45, 0.35, 0.12, 0.25, 'rock2', 2, (1, 1, 0.5))
finish('rock')
# hedgehog 1.11:1:0.95 — 끝을 깎은 통나무 셋이 가운데서 엇갈려 묶인 대마(對馬) 방어물
for k in range(3):
    a = k / 3 * math.pi; c, sn = math.cos(a), math.sin(a)
    tilt = 0.75
    d = (c * math.cos(tilt), sn * math.cos(tilt), math.sin(tilt) * (1 if k != 1 else -1))
    p0 = (-d[0] * 0.62, -d[1] * 0.62, 0.42 - d[2] * 0.62); p1 = (d[0] * 0.62, d[1] * 0.62, 0.42 + d[2] * 0.62)
    if p0[2] < 0.04: p0 = (p0[0], p0[1], 0.04)
    pole(p0, p1, 0.055, 'wood' if k % 2 else 'wood2', 7)
    for e, sg in ((p1, 1), (p0, -1)):
        q = (e[0] + sg * d[0] * 0.12, e[1] + sg * d[1] * 0.12, e[2] + sg * d[2] * 0.12)
        o = cyl(0.055, 0.14, 0, 0, 0, 'woodL', 7, r2=0.0); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (mathutils.Vector(q) - mathutils.Vector(e)).to_track_quat('Z', 'Y'); o.location = (mathutils.Vector(e) + mathutils.Vector(q)) / 2
torus(0.07, 0.025, 0, 0, 0.42, 'rope', (0, 0, 0), 10, 4); torus(0.07, 0.025, 0, 0, 0.42, 'rope', (math.pi / 2, 0, 0), 10, 4)
finish('hedgehog')
# boulder 0.93:1:0.96 — 둥글고 큰 바위, 발치 자갈
rock(0, 0, 0.5, 0.5, 'rock', 4, (0.95, 1, 1.05))
for k in range(6): rock(math.cos(k) * 0.42, math.sin(k) * 0.42, 0.04, 0.07, 'stoneL', k + 10, (1, 1, 0.6))
finish('boulder')
# beacon 0.86:1:0.87 — 돌 받침 위 쇠 바구니 봉화, 장작
ashlar_box(0.8, 0.8, 0.5, 0, 0, 0.25, course=0.17, block=0.28)
box(0.84, 0.84, 0.05, 0, 0, 0.52, 'cap', 0.01)
for k in range(10):
    a = k / 10 * math.tau; pole((math.cos(a) * 0.26, math.sin(a) * 0.26, 0.54), (math.cos(a) * 0.33, math.sin(a) * 0.33, 0.98), 0.015, 'iron', 4)
torus(0.33, 0.02, 0, 0, 0.97, 'iron', (0, 0, 0), 16, 4); torus(0.29, 0.02, 0, 0, 0.75, 'iron', (0, 0, 0), 16, 4)
for k in range(7): beam((J(0.15), J(0.15), 0.56), (J(0.2), J(0.2), 0.85), 0.07, 'bark')
finish('beacon')
# breastwork 2.16:1:2.10 — 흙둔덕을 통나무로 받친 흉벽(길이 X, 앞 -Y)
prism([(-1.0, 0), (1.0, 0), (1.0, 0.5), (-1.0, 0.5)], 0.5, 0.25, 'earth')
poly([(-1.05, 0.0, 0), (1.05, 0.0, 0), (1.05, 0.95, 0), (-1.05, 0.95, 0)], [(0, 1, 2, 3)], 'earth', 0.02)
for z in (0.12, 0.34, 0.56, 0.78): pole((-1.0, -0.02, z), (1.0, -0.02, z + J(0.03)), 0.11, 'bark' if z > 0.3 else 'wood2', 8)
for x in (-0.95, -0.3, 0.35, 0.95): stake(x, -0.14, 1.0, 0.06, 'wood', (0, 0), 0.15)
for k in range(5): rock(-0.8 + k * 0.4, 0.6, 0.05, 0.12, 'earth', k, (1.2, 1, 0.5))
finish('breastwork')
# netRack 1.09:1:0.97 — 그물 너는 틀(기둥 둘과 가로대), 늘어진 그물, 발치에 통발
for s in (-1, 1): beam((s * 0.48, 0, 0), (s * 0.46, 0, 0.98), 0.07, 'wood'); beam((s * 0.47, 0, 0.55), (s * 0.47, 0.35, 0.02), 0.04, 'wood2')
beam((-0.55, 0, 0.92), (0.55, 0, 0.92), 0.06, 'wood2')
vs, fs = [], []
for i in range(9):
    for j in range(5):
        x = -0.44 + i * 0.11; z = 0.9 - j * 0.16 - math.sin(i / 8 * math.pi) * 0.12 * (j / 4); vs.append((x, -0.02 + J(0.02), z))
for i in range(8):
    for j in range(4): fs.append((i * 5 + j, (i + 1) * 5 + j, (i + 1) * 5 + j + 1, i * 5 + j + 1))
poly(vs, fs, 'rope', 0.008)
cyl(0.15, 0.32, 0.25, -0.25, 0.16, 'straw', 10, r2=0.09)
finish('netRack')
# signpost 0.66:1:0.54 — 돌 받친 말뚝, 화살 모양 판 셋
cyl(0.05, 1.0, 0, 0, 0.5, 'wood2', 8)
for k, (z, a) in enumerate(((0.85, 0.2), (0.68, 2.6), (0.52, 1.0))):
    c, s = math.cos(a), math.sin(a)
    o = prism([(0.03, -0.05), (0.26, -0.05), (0.32, 0.0), (0.26, 0.05), (0.03, 0.05)], 0.025, 0, 'plank')
    o.rotation_euler = (0, 0, a); o.location.z = z
for k in range(4): rock(math.cos(k * 1.6) * 0.1, math.sin(k * 1.6) * 0.1, 0.04, 0.07, 'stone', k, (1, 1, 0.7))
finish('signpost')
# fallenTree 2.47:1:3.59 — 쓰러진 고목(길이 Y), 뿌리 쪽 +Y, 가지 몇
cyl(0.22, 2.4, 0, -0.1, 0.25, 'bark', 9, (math.pi / 2, 0, 0.1), r2=0.15)
for k in range(7):
    a = k / 7 * math.tau; beam((0.1 * math.cos(a), 1.05, 0.25 + 0.1 * math.sin(a)), (0.55 * math.cos(a), 1.25 + J(0.1), 0.25 + 0.5 * math.sin(a) * (1 if math.sin(a) > -0.3 else 0.2)), 0.07, 'bark')
for y, s in ((-0.4, 1), (0.1, -1), (-0.8, -1)): beam((0, y, 0.35), (s * 0.55, y - 0.3, 0.7), 0.05, 'bark'); beam((s * 0.55, y - 0.3, 0.7), (s * 0.7, y - 0.55, 0.62), 0.03, 'bark')
cyl(0.16, 0.04, 0, -1.3, 0.24, 'woodL', 9, (math.pi / 2, 0, 0.1))
finish('fallenTree')
# bridge 2.31:1:3.31 — 개울 위 나무다리(길이 Y): 둔덕 진 상판, 난간
n = 12
for k in range(n):
    t = k / (n - 1); y = -1.5 + t * 3.0; z = 0.35 + math.sin(t * math.pi) * 0.18
    box(1.5, 0.24, 0.06, J(0.02), y, z, random.choice(['plank', 'wood', 'woodL']), 0.008, (math.cos(t * math.pi) * 0.18, 0, 0))
for s in (-1, 1):
    for k in range(n - 1):
        t0, t1 = k / (n - 1), (k + 1) / (n - 1)
        beam((s * 0.68, -1.5 + t0 * 3, 0.3 + math.sin(t0 * math.pi) * 0.18), (s * 0.68, -1.5 + t1 * 3, 0.3 + math.sin(t1 * math.pi) * 0.18), 0.08, 'wood2')
    for t in (0.0, 0.25, 0.5, 0.75, 1.0):
        y = -1.5 + t * 3; z = 0.38 + math.sin(t * math.pi) * 0.18
        beam((s * 0.75, y, 0.0), (s * 0.75, y, z + 0.42), 0.06, 'wood')
    for k in range(4):
        t0, t1 = k / 4, (k + 1) / 4
        beam((s * 0.75, -1.5 + t0 * 3, 0.76 + math.sin(t0 * math.pi) * 0.18), (s * 0.75, -1.5 + t1 * 3, 0.76 + math.sin(t1 * math.pi) * 0.18), 0.05, 'wood')
finish('bridge')
def gable_roof(w, L, z, h, m='roofRed', over=0.08, y=0.0, x=0.0):
    """Two roof slopes over a w (X) by L (Y) house, ridge along Y, eaves at z, ridge h above."""
    for s in (-1, 1):
        poly([(x, y - L / 2 - over, z + h), (x, y + L / 2 + over, z + h), (x + s * (w / 2 + over), y + L / 2 + over, z - over * 0.6), (x + s * (w / 2 + over), y - L / 2 - over, z - over * 0.6)], [(0, 1, 2, 3)], m, 0.04)
    box(0.06, L + over * 2 + 0.02, 0.06, x, y, z + h + 0.01, 'timber')
def gable_ends(w, L, z, h, m='plaster', y=0.0, x=0.0):
    for s in (-1, 1): poly([(x - w / 2, y + s * L / 2, z), (x + w / 2, y + s * L / 2, z), (x, y + s * L / 2, z + h)], [(0, 1, 2)], m, 0.03)

# crownTent 1.48:1:1.28 — 왕관군 장교 천막: 사각 벽, 뾰족 지붕, 검은 띠와 금 장식, 입구 앞(-Y) 차양
W, D = 1.2, 1.0
box(W, D, 0.42, 0, 0, 0.21, 'canvas', 0.01)
for k in range(8): box(0.02, D + 0.01, 0.42, -W / 2 + (k + 0.5) * W / 8, 0, 0.21, 'canvas2')
box(W + 0.02, D + 0.02, 0.06, 0, 0, 0.43, 'blackCloth')
for k in range(12): poly([(-W / 2 + k * W / 12, -D / 2 - 0.012, 0.4), (-W / 2 + (k + 1) * W / 12, -D / 2 - 0.012, 0.4), (-W / 2 + (k + 0.5) * W / 12, -D / 2 - 0.012, 0.33)], [(0, 1, 2)], 'blackCloth', 0.004)
prism([(-W / 2 - 0.04, 0.45), (W / 2 + 0.04, 0.45), (0.06, 0.92), (-0.06, 0.92)], D + 0.08, 0, 'canvas2')
box(0.12, D * 0.72, 0.02, 0, 0, 0.93, 'blackCloth')
pole((0, -D * 0.3, 0.9), (0, -D * 0.3, 1.02), 0.012, 'wood2'); ball(0.03, 0, -D * 0.3, 1.03, 'gold', 1)
pole((0, D * 0.3, 0.9), (0, D * 0.3, 1.02), 0.012, 'wood2'); ball(0.03, 0, D * 0.3, 1.03, 'gold', 1)
box(0.32, 0.02, 0.36, 0, -D / 2 - 0.005, 0.18, 'dark')
poly([(-0.25, -D / 2, 0.45), (0.25, -D / 2, 0.45), (0.25, -D / 2 - 0.3, 0.38), (-0.25, -D / 2 - 0.3, 0.38)], [(0, 1, 2, 3)], 'canvas', 0.015)
for s in (-1, 1): pole((s * 0.25, -D / 2 - 0.3, 0), (s * 0.25, -D / 2 - 0.3, 0.4), 0.012, 'wood2')
for s in (-1, 1):
    for y in (-0.3, 0.3): pole((s * W / 2, y, 0.42), (s * (W / 2 + 0.12), y * 1.1, 0.01), 0.006, 'rope', 4)
finish('crownTent')
# commandTent 1.46:1:1.45 — 지휘 천막: 큰 원형 파빌리온, 두 단 지붕, 깃발 둘, 앞에 지도 탁자
R = 0.62
cyl(R, 0.4, 0, 0, 0.2, 'canvas', 18)
for k in range(18):
    a = k / 18 * math.tau; box(0.02, 0.02, 0.4, math.cos(a) * (R + 0.005), math.sin(a) * (R + 0.005), 0.2, 'blackCloth' if k % 2 else 'canvas2', 0, (0, 0, a))
cyl(R + 0.06, 0.25, 0, 0, 0.52, 'canvas2', 18, r2=0.3); cyl(R + 0.07, 0.06, 0, 0, 0.42, 'blackCloth', 18)
cyl(0.31, 0.14, 0, 0, 0.71, 'canvas', 14); cyl(0.34, 0.2, 0, 0, 0.88, 'canvas2', 14, r2=0.02)
for k in range(18): poly([(math.cos(k / 18 * math.tau) * (R + 0.07), math.sin(k / 18 * math.tau) * (R + 0.07), 0.39), (math.cos((k + 1) / 18 * math.tau) * (R + 0.07), math.sin((k + 1) / 18 * math.tau) * (R + 0.07), 0.39), (math.cos((k + 0.5) / 18 * math.tau) * (R + 0.08), math.sin((k + 0.5) / 18 * math.tau) * (R + 0.08), 0.33)], [(0, 1, 2)], 'gold' if k % 3 == 0 else 'blackCloth', 0.004)
pole((0, 0, 0.95), (0, 0, 1.12), 0.012, 'wood2'); poly([(0.01, 0, 1.12), (0.01, 0, 1.03), (0.2, 0, 1.08)], [(0, 1, 2)], 'blackCloth', 0.006)
box(0.36, 0.02, 0.36, 0, -R + 0.01, 0.18, 'dark')
for s in (-1, 1):
    poly([(s * 0.18, -R, 0.4), (s * 0.3, -R - 0.08, 0.02), (s * 0.12, -R - 0.12, 0.02)], [(0, 1, 2)], 'canvas', 0.015)
    pole((s * 0.42, -R - 0.18, 0), (s * 0.42, -R - 0.18, 0.75), 0.012, 'wood2')
    poly([(s * 0.42, -R - 0.17, 0.74), (s * 0.42, -R - 0.17, 0.5), (s * 0.42 + s * 0.12, -R - 0.17, 0.52), (s * 0.42 + s * 0.12, -R - 0.17, 0.72)], [(0, 1, 2, 3)], 'blackCloth', 0.006)
box(0.36, 0.22, 0.03, 0, -R - 0.3, 0.25, 'plank', 0.006); box(0.3, 0.16, 0.005, 0, -R - 0.3, 0.268, 'canvas')
for s in (-1, 1): box(0.03, 0.18, 0.24, s * 0.15, -R - 0.3, 0.12, 'wood2')
finish('commandTent')
# stable 1.56:1:0.97 — 마구간: 긴(X) 목조 헛간, 앞(-Y) 반문 칸 넷, 짚 지붕, 옆 건초 더미
W, D, Hh = 1.4, 0.72, 0.5
box(W, D, Hh, 0, 0.04, Hh / 2, 'plank', 0.01)
for x in (-W / 2, -W / 4, 0, W / 4, W / 2): box(0.07, 0.07, Hh + 0.02, x, -D / 2 + 0.04, Hh / 2, 'timber', 0.008)
box(W + 0.04, 0.07, 0.07, 0, -D / 2 + 0.04, Hh, 'timber', 0.008)
for k in range(4):
    x = -W / 2 + (k + 0.5) * W / 4
    box(0.26, 0.02, 0.2, x, -D / 2 + 0.02, 0.32, 'dark'); box(0.26, 0.04, 0.2, x, -D / 2 + 0.0, 0.11, 'wood', 0.006)
    beam((x - 0.12, -D / 2 - 0.015, 0.02), (x + 0.12, -D / 2 - 0.015, 0.2), 0.025, 'wood2')
gable_roof(D + 0.06, W + 0.0, Hh, 0.38, 'thatch', 0.1) if False else None
for s in (-1, 1): poly([(-W / 2 - 0.08, 0.04, Hh + 0.42), (W / 2 + 0.08, 0.04, Hh + 0.42), (W / 2 + 0.08, 0.04 + s * (D / 2 + 0.14), Hh - 0.04), (-W / 2 - 0.08, 0.04 + s * (D / 2 + 0.14), Hh - 0.04)], [(0, 1, 2, 3)], 'thatch', 0.05)
for s in (-1, 1): poly([(s * W / 2, 0.04 - D / 2, Hh), (s * W / 2, 0.04 + D / 2, Hh), (s * W / 2, 0.04, Hh + 0.42)], [(0, 1, 2)], 'plank', 0.03)
box(W + 0.18, 0.06, 0.06, 0, 0.04, Hh + 0.43, 'thatch')
for x, y, z in ((-0.62, -0.45, 0.12), (-0.48, -0.47, 0.12), (-0.55, -0.45, 0.3)): box(0.22, 0.14, 0.15, x, y, z, 'straw', 0.03, (0, 0, J(0.3)))
finish('stable')
# crownBanner 0.44:1:0.20 — 큰 장대 깃발: 돌 받침, 장대, 가로대, 검은 천에 금 왕관, 아래 제비꼬리
cyl(0.09, 0.08, 0, 0, 0.04, 'stone', 10); cyl(0.07, 0.05, 0, 0, 0.1, 'stone2', 10)
cyl(0.018, 1.0, 0, 0, 0.5, 'wood2', 8); ball(0.03, 0, 0, 1.0, 'gold', 1)
beam((-0.2, 0, 0.93), (0.2, 0, 0.93), 0.022, 'wood')
poly([(-0.18, -0.02, 0.92), (0.18, -0.02, 0.92), (0.18, -0.02, 0.42), (0.0, -0.02, 0.5), (-0.18, -0.02, 0.42)], [(0, 1, 2, 3, 4)], 'blackCloth', 0.012)
poly([(-0.17, -0.035, 0.9), (0.17, -0.035, 0.9), (0.17, -0.035, 0.87), (-0.17, -0.035, 0.87)], [(0, 1, 2, 3)], 'gold', 0.004)
poly([(-0.08, -0.04, 0.66), (0.08, -0.04, 0.66), (0.08, -0.04, 0.72), (0.04, -0.04, 0.69), (0.0, -0.04, 0.75), (-0.04, -0.04, 0.69), (-0.08, -0.04, 0.72)], [(0, 1, 2, 3, 4, 5, 6)], 'gold', 0.006)
for s in (-1, 1): pole((s * 0.2, 0, 0.93), (s * 0.18, -0.01, 0.5), 0.004, 'gold', 4)
finish('crownBanner')
# siegeTower 0.52:1:0.67 — 공성탑: 바퀴 위 사다리꼴 나무 탑, 젖은 가죽 덮개, 꼭대기 도개교(앞 -Y)
def tower_at(z): return 0.44 - z * 0.12, 0.6 - z * 0.15
for z0, z1 in ((0.1, 0.38), (0.38, 0.66), (0.66, 0.9)):
    w0, d0 = tower_at(z0); w1, d1 = tower_at(z1)
    for sx in (-1, 1):
        for sy in (-1, 1): beam((sx * w0 / 2, sy * d0 / 2, z0), (sx * w1 / 2, sy * d1 / 2, z1), 0.04, 'timber')
    for sx in (-1, 1): poly([(sx * w0 / 2 * 0.98, -d0 / 2, z0), (sx * w0 / 2 * 0.98, d0 / 2, z0), (sx * w1 / 2 * 0.98, d1 / 2, z1), (sx * w1 / 2 * 0.98, -d1 / 2, z1)], [(0, 1, 2, 3)], 'leather' if z0 < 0.6 else 'plank', 0.015)
    poly([(-w0 / 2, d0 / 2 * 0.98, z0), (w0 / 2, d0 / 2 * 0.98, z0), (w1 / 2, d1 / 2 * 0.98, z1), (-w1 / 2, d1 / 2 * 0.98, z1)], [(0, 1, 2, 3)], 'plank', 0.015)
    poly([(-w0 / 2, -d0 / 2 * 0.98, z0), (w0 / 2, -d0 / 2 * 0.98, z0), (w1 / 2, -d1 / 2 * 0.98, z1), (-w1 / 2, -d1 / 2 * 0.98, z1)], [(0, 1, 2, 3)], 'leather' if z0 < 0.6 else 'plank', 0.015)
    w, d = tower_at(z1); box(w + 0.03, d + 0.03, 0.03, 0, 0, z1, 'wood2', 0.004)
w, d = tower_at(0.9)
for sx in (-1, 1):
    for sy in (-1, 1): box(0.04, 0.04, 0.1, sx * w / 2, sy * d / 2, 0.95, 'timber')
for s in (-1, 1): box(0.02, d, 0.06, s * w / 2, 0, 0.95, 'plank'); 
box(w, 0.02, 0.06, 0, d / 2, 0.95, 'plank')
box(w * 0.85, 0.04, 0.3, 0, -d / 2 - 0.04, 0.82, 'plank', 0.006, (-0.25, 0, 0))  # 도개교(살짝 들림)
for s in (-1, 1): pole((s * w * 0.4, -d / 2 - 0.1, 0.96), (s * w / 2, 0, 1.0), 0.005, 'rope', 4)
w0, d0 = tower_at(0.1); box(w0 + 0.08, d0 + 0.08, 0.06, 0, 0, 0.1, 'wood2', 0.006)
for sx in (-1, 1):
    for sy in (-0.3, 0.3): wheel(sx * (w0 / 2 + 0.03), sy, 0.08, 0.08, 'x', spokes=4)
finish('siegeTower')
# shipwreck 1.32:1:2.62 — 바닷가 난파선(길이 Y): 기운 선체, 드러난 늑골, 부러진 돛대와 찢긴 돛
def hull_half(t):  # t 0..1 along the ship -> half width
    return 0.42 * math.sin(math.pi * (0.08 + t * 0.84)) ** 0.7
N = 12; ribs = []
for k in range(N + 1):
    t = k / N; y = -1.2 + t * 2.4; hw = hull_half(t)
    for j in range(6):
        a0, a1 = math.pi * j / 6, math.pi * (j + 1) / 6
        p0 = (-math.cos(a0) * hw, y, 0.55 - math.sin(a0) * 0.5 * (0.6 + 0.4 * hw / 0.42)); p1 = (-math.cos(a1) * hw, y, 0.55 - math.sin(a1) * 0.5 * (0.6 + 0.4 * hw / 0.42))
        beam(p0, p1, 0.05, 'bark')
# 판자: 왼쪽(-X)은 거의 덮이고 오른쪽은 부서져 늑골이 드러남
for j in range(5):
    for k in range(N):
        if j >= 3 and k in (4, 5, 6, 7): continue
        t0, t1 = k / N, (k + 1) / N; a = math.pi * (j + 0.5) / 6
        for s in ((-1,) if j < 3 else (-1, 1)):
            q = lambda t: (s * math.cos(a) * hull_half(t), -1.2 + t * 2.4, 0.55 - math.sin(a) * 0.5 * (0.6 + 0.4 * hull_half(t) / 0.42))
            beam(q(t0), q(t1), 0.07, random.choice(['plank', 'wood', 'wood2']), 0.03)
for k in range(N):
    if k in (5, 6): continue
    t0, t1 = k / N, (k + 1) / N
    for s in (-1, 1): beam((s * hull_half(t0), -1.2 + t0 * 2.4, 0.56), (s * hull_half(t1), -1.2 + t1 * 2.4, 0.56), 0.05, 'wood2')
beam((0, -1.25, 0.08), (0, 1.25, 0.08), 0.08, 'dark'); beam((0, -1.2, 0.08), (0, -1.38, 0.82), 0.07, 'bark')
pole((0, 0.1, 0.1), (0.15, 0.25, 0.95), 0.04, 'wood'); pole((0.15, 0.25, 0.95), (0.6, 0.6, 0.15), 0.035, 'wood')
poly([(0.12, 0.22, 0.88), (0.0, 0.0, 0.55), (0.3, 0.15, 0.45), (0.25, 0.3, 0.75)], [(0, 1, 2, 3)], 'canvas2', 0.008)
for k in range(4): crate(J(0.25), J(0.8), 0.12, 0.16, J(2)) if k < 2 else barrel(0.35 + J(0.1), -0.7 + k * 0.3, 0.1, 0.09, 0.22, True, J(2))
finish('shipwreck')
# watchtower 0.44:1:0.57 — 나무 감시탑: 네 다리, 엇댄 가새, 사다리(앞 -Y), 지붕 덮인 망루, 깃발
for sx in (-1, 1):
    for sy in (-1, 1): beam((sx * 0.19, sy * 0.25, 0), (sx * 0.14, sy * 0.19, 0.7), 0.045, 'timber')
for z0, z1 in ((0.05, 0.35), (0.35, 0.66)):
    for sx in (-1, 1): beam((sx * (0.19 - z0 * 0.07), -0.25 + z0 * 0.08, z0), (sx * (0.19 - z1 * 0.07), 0.25 - z1 * 0.08, z1), 0.025, 'wood2')
    for sy in (-1, 1): beam((-0.19 + z0 * 0.07, sy * (0.25 - z0 * 0.08), z0), (0.19 - z1 * 0.07, sy * (0.25 - z1 * 0.08), z1), 0.025, 'wood2')
box(0.4, 0.5, 0.04, 0, 0, 0.7, 'plank', 0.006)
for sx in (-1, 1): box(0.02, 0.5, 0.14, sx * 0.19, 0, 0.79, 'plank')
for sy in (-1, 1): box(0.4, 0.02, 0.14, 0, sy * 0.24, 0.79, 'plank')
for sx in (-1, 1):
    for sy in (-1, 1): box(0.03, 0.03, 0.2, sx * 0.18, sy * 0.23, 0.82, 'timber')
prism([(-0.25, 0.9), (0.25, 0.9), (0.0, 1.0)], 0.6, 0, 'roofGrey')
pole((0, 0.0, 0.98), (0, 0, 1.06), 0.008, 'wood2'); poly([(0, 0.005, 1.06), (0, 0.005, 1.0), (0.1, 0.005, 1.03)], [(0, 1, 2)], 'blackCloth', 0.004)
for s in (-1, 1): beam((s * 0.07, -0.42, 0), (s * 0.07, -0.25, 0.7), 0.02, 'wood')
for k in range(8): z = 0.07 + k * 0.08; beam((-0.07, -0.42 + z / 0.7 * 0.17, z), (0.07, -0.42 + z / 0.7 * 0.17, z), 0.015, 'wood2')
finish('watchtower')
# burntFarm 1.42:1:1.19 — 불탄 농가: 그을린 돌벽, 무너진 지붕 뼈대, 쓰러진 서까래, 잿더미와 남은 불씨
W, D = 1.1, 0.8
for s in (-1, 1): ashlar_box(W, 0.12, 0.52, 0, s * D / 2, 0.26, ('soot', 'stone2', 'ash'), 0.13, 0.22)
ashlar_box(0.12, D, 0.62, -W / 2, 0, 0.31, ('soot', 'stone2', 'ash'), 0.13, 0.22)
ashlar_box(0.12, D * 0.5, 0.34, W / 2, D * 0.25, 0.17, ('soot', 'stone2', 'ash'), 0.13, 0.22)
gable_ends(D + 0.12, 0.12, 0.62, 0.32, 'soot', 0, -W / 2) if False else poly([(-W / 2, -D / 2 - 0.06, 0.62), (-W / 2, D / 2 + 0.06, 0.62), (-W / 2, 0, 0.94)], [(0, 1, 2)], 'soot', 0.12)
for k in range(5):
    x = -W / 2 + 0.1 + k * 0.22
    if k < 3:
        for s in (-1, 1): beam((x, s * (D / 2 + 0.04), 0.52), (x, 0, 0.92 - k * 0.05), 0.045, 'coal')
beam((-W / 2, 0, 0.93), (0.05, 0, 0.82), 0.05, 'coal')
beam((0.1, 0.1, 0.52), (0.55, -0.3, 0.03), 0.05, 'coal'); beam((0.2, -0.2, 0.5), (0.6, 0.2, 0.04), 0.045, 'soot')
for k in range(7): ball(0.12, J(0.35), J(0.25), 0.03, 'ash', 1, (1.4, 1.2, 0.4))
for k in range(3): ball(0.03, J(0.3), J(0.2), 0.07, 'ember', 0)
box(0.22, 0.04, 0.32, -0.2, -D / 2 - 0.0, 0.16, 'dark')
finish('burntFarm')
# landingBoat 1:.42:.41 — 상륙선(이물 -X, 고물 +X는 평평한 판). 게임이 단면을 읽는다: 가운데 반폭 .203, 뱃전 .175, 바닥판 .07,
# 이물 끝 깃대. 노는 게임이 단다(여기엔 노걸이만).
def bw(t): return 0.205 * (math.sin(math.pi * min(t, 0.4) / 0.8) ** 0.3) * (1 - 0.27 * max(0, (t - 0.62) / 0.38) ** 2)
def brail(t): return 0.168 + 0.022 * ((t - 0.5) * 2) ** 2 + (0.05 * (0.06 - t) / 0.06 if t < 0.06 else 0)
def bbot(t): return 0.07 * max(0, (0.18 - t) / 0.18) ** 1.5
NS = 26; prof = [(-1, 1), (-0.98, 0.6), (-0.86, 0.22), (-0.5, 0.02), (0, 0)]
prof = prof + [(-x, z) for x, z in reversed(prof[:-1])]
vs, fs = [], []
for i in range(NS + 1):
    t = 0.01 + 0.99 * i / NS; x = -0.5 + t; w = bw(t); r = brail(t); b = bbot(t)
    for px, pz in prof: vs.append((x, px * w, b + pz * (r - b) if pz > 0 else b))
n = len(prof)
for i in range(NS):
    for j in range(n - 1): fs.append((i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j))
poly(vs, fs, 'wood2', 0.012)
for i in range(NS + 1):  # 클링커 판자 줄: 뱃전 바깥에 띠 셋
    pass
for zf, m in ((0.95, 'dark'), (0.62, 'wood'), (0.32, 'wood')):
    pts = []
    for i in range(NS + 1):
        t = 0.01 + 0.99 * i / NS; w = bw(t); r = brail(t); b = bbot(t)
        pts.append((-0.5 + t, w * (0.98 if zf < 0.9 else 1.0) + 0.004, b + zf * (r - b)))
    for s2 in (-1, 1):
        for i in range(NS): beam((pts[i][0], s2 * pts[i][1], pts[i][2]), (pts[i + 1][0], s2 * pts[i + 1][1], pts[i + 1][2]), 0.012 if zf < 0.9 else 0.016, m)
t = 1.0; w = bw(t); r = brail(t)
poly([(0.5, -w, r), (0.5, w, r), (0.5, w * 0.86, r * 0.22), (0.5, w * 0.5, 0.0), (0.5, -w * 0.5, 0.0), (0.5, -w * 0.86, r * 0.22)], [(0, 1, 2, 3, 4, 5)], 'wood2', 0.014)
box(0.012, w * 2 + 0.01, 0.02, 0.505, 0, r, 'dark')
for k in range(18): box(0.046, 0.26, 0.008, -0.38 + k * 0.05, 0, 0.058, random.choice(['plank', 'wood', 'woodL']))  # 바닥 판자
for k in range(18): box(0.046, 0.03, 0.004, -0.38 + k * 0.05, 0, 0.063, 'wood2')  # 가운데 덧댄 판(게임이 바닥 높이를 여기서 읽는다)
for f in (-0.2, 0.0, 0.2): box(0.03, bw(f + 0.5) * 1.9, 0.012, f, 0, 0.115, 'wood')  # 노잡이 걸상
beam((-0.49, 0, 0.0), (0.49, 0, 0.0), 0.02, 'dark')  # 용골
pts = [(-0.49 - 0.03 * math.sin(a), 0, brail(0.01) * 0.3 + a / 1.57 * 0.12) for a in [k * 0.2 for k in range(9)]]
for i in range(len(pts) - 1): beam(pts[i], pts[i + 1], 0.022, 'wood2')  # 이물 기둥(살짝 휨)
pole((-0.47, 0, 0.1), (-0.47, 0, 0.42), 0.007, 'wood2', 6)
poly([(-0.468, 0, 0.415), (-0.468, 0, 0.33), (-0.38, 0, 0.36), (-0.4, 0, 0.375), (-0.38, 0, 0.39)], [(0, 1, 2, 3, 4)], 'red', 0.004)
for k in range(7):  # 바깥 뱃전 둥근 방패(높이는 뱃전 아래)
    t = 0.22 + k * 0.095; w = bw(t); r = brail(t)
    for s2 in (-1, 1):
        cyl(0.028, 0.006, -0.5 + t, s2 * (w + 0.01), r - 0.03, ('blue', 'canvas', 'red')[(k + (s2 > 0)) % 3], 12, (math.pi / 2, 0, 0))
        cyl(0.008, 0.008, -0.5 + t, s2 * (w + 0.014), r - 0.03, 'iron', 6, (math.pi / 2, 0, 0))
finish('landingBoat')
export()
