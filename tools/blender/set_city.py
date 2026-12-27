# 4장 왕도(city.glb) 26종. 앞 = -Y(게임 +z: 집은 길 쪽, 감옥은 문 쪽, 궁전은 광장 쪽). 집은 chapter4Street.HOUSE_DIMS의 폭×깊이 비율 그대로.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
def gable(w, L, z, h, m, ov, axis='x', x=0.0, y=0.0):
    """Roof: ridge along `axis` (the long run), eaves at z, ridge h higher, overhang ov."""
    if axis == 'x':
        for s in (-1, 1): poly([(x - w / 2 - ov, y, z + h), (x + w / 2 + ov, y, z + h), (x + w / 2 + ov, y + s * (L / 2 + ov), z - ov * 0.5), (x - w / 2 - ov, y + s * (L / 2 + ov), z - ov * 0.5)], [(0, 1, 2, 3)], m, 0.08)
        for s in (-1, 1): poly([(x + s * w / 2, y - L / 2, z), (x + s * w / 2, y + L / 2, z), (x + s * w / 2, y, z + h)], [(0, 1, 2)], 'plaster', 0.05)
        box(w + ov * 2 + 0.1, 0.14, 0.14, x, y, z + h + 0.03, 'timber')
    else:
        for s in (-1, 1): poly([(x, y - L / 2 - ov, z + h), (x, y + L / 2 + ov, z + h), (x + s * (w / 2 + ov), y + L / 2 + ov, z - ov * 0.5), (x + s * (w / 2 + ov), y - L / 2 - ov, z - ov * 0.5)], [(0, 1, 2, 3)], m, 0.08)
        for s in (-1, 1): poly([(x - w / 2, y + s * L / 2, z), (x + w / 2, y + s * L / 2, z), (x, y + s * L / 2, z + h)], [(0, 1, 2)], 'plaster', 0.05)
        box(0.14, L + ov * 2 + 0.1, 0.14, x, y, z + h + 0.03, 'timber')
def frame(w, d, z0, z1, x=0.0, y=0.0, posts=3, cross=True, sides='fblr'):
    """Half-timbering on the walls of a w x d storey from z0 to z1."""
    T = 0.12
    for side in sides:
        if side in 'fb':
            yy = y + (-d / 2 - 0.02 if side == 'f' else d / 2 + 0.02)
            box(w + 0.04, T, T, x, yy, z0 + T / 2, 'timber'); box(w + 0.04, T, T, x, yy, z1 - T / 2, 'timber')
            for k in range(posts + 1): box(T, T, z1 - z0, x - w / 2 + k * w / posts, yy, (z0 + z1) / 2, 'timber')
            if cross:
                for k in range(posts):
                    if k % 2 == 0: beam((x - w / 2 + k * w / posts, yy, z0 + T), (x - w / 2 + (k + 1) * w / posts, yy, z1 - T), T * 0.8, 'timber')
        else:
            xx = x + (-w / 2 - 0.02 if side == 'l' else w / 2 + 0.02)
            box(T, d + 0.04, T, xx, y, z0 + T / 2, 'timber'); box(T, d + 0.04, T, xx, y, z1 - T / 2, 'timber')
            for k in range(3): box(T, T, z1 - z0, xx, y - d / 2 + k * d / 2, (z0 + z1) / 2, 'timber')
def window(x, y, z, w=0.5, h=0.65, face='f', shutters=True, m='blue'):
    if face == 'f':
        box(w, 0.06, h, x, y - 0.03, z, 'dark'); box(w + 0.14, 0.1, 0.08, x, y - 0.05, z - h / 2 - 0.04, 'stoneL')
        box(0.05, 0.08, h, x, y - 0.05, z, 'timber'); box(w, 0.08, 0.05, x, y - 0.05, z, 'timber')
        if shutters:
            for s in (-1, 1): box(w / 2, 0.05, h, x + s * (w * 0.75 + 0.02), y - 0.04, z, m, 0.01)
    else:
        sx = 1 if face == 'r' else -1
        box(0.06, w, h, x + sx * 0.03, y, z, 'dark'); box(0.08, 0.05, h, x + sx * 0.05, y, z, 'timber')
def door(x, y, w=0.8, h=1.5, m='wood2', arch=False):
    box(w + 0.16, 0.1, h + 0.1, x, y - 0.03, h / 2, 'stoneL'); box(w, 0.12, h, x, y - 0.05, h / 2, m, 0.01)
    for k in range(3): box(0.03, 0.13, h * 0.95, x - w / 3 + k * w / 3, y - 0.06, h / 2, 'wood')
    box(w * 0.9, 0.14, 0.05, x, y - 0.07, h * 0.3, 'iron'); box(w * 0.9, 0.14, 0.05, x, y - 0.07, h * 0.75, 'iron')
    box(w + 0.3, 0.25, 0.12, x, y - 0.1, 0.06, 'stone')
def chimney(x, y, z0, h):
    box(0.4, 0.4, h, x, y, z0 + h / 2, 'stone2', 0.02); box(0.48, 0.48, 0.1, x, y, z0 + h, 'cap', 0.01)

# ---- townHouse 3.5 x 3.7, 키 5.45: 좁고 높은 집, 박공이 길 쪽(용마루 Y), 2층이 앞으로 내밈
W, D = 3.2, 3.2; h1, h2 = 2.0, 1.75
box(W, D, h1, 0, 0.1, h1 / 2, 'stone', 0.02); box(W + 0.08, D + 0.08, 0.3, 0, 0.1, 0.15, 'stone2', 0.01)
box(W + 0.1, D + 0.25, h2, 0, 0.0, h1 + h2 / 2, 'plaster', 0.01)
frame(W + 0.1, D + 0.25, h1, h1 + h2, 0, 0.0, 3)
for x in (-1.2, 0, 1.2): box(0.14, 0.4, 0.14, x, -D / 2 - 0.08, h1 - 0.05, 'timber')  # 내민 들보 끝
gable(W + 0.1, D + 0.25, h1 + h2, 1.65, 'roofRed', 0.15, 'y', 0, 0.0)
poly([(-W / 2, -D / 2 - 0.15, h1 + h2), (W / 2, -D / 2 - 0.15, h1 + h2), (0, -D / 2 - 0.15, h1 + h2 + 1.6)], [(0, 1, 2)], 'plaster', 0.06)
beam((-W / 2, -D / 2 - 0.2, h1 + h2), (0, -D / 2 - 0.2, h1 + h2 + 1.6), 0.12, 'timber'); beam((W / 2, -D / 2 - 0.2, h1 + h2), (0, -D / 2 - 0.2, h1 + h2 + 1.6), 0.12, 'timber')
box(0.12, 0.12, 1.5, 0, -D / 2 - 0.2, h1 + h2 + 0.75, 'timber')
door(-0.6, -D / 2 + 0.1); window(0.85, -D / 2 + 0.1, 1.15, 0.6, 0.7)
window(-0.8, -D / 2 - 0.13, h1 + 0.9); window(0.8, -D / 2 - 0.13, h1 + 0.9); window(0, -D / 2 - 0.2, h1 + h2 + 0.55, 0.35, 0.45, shutters=False)
window(W / 2, 0.4, 1.1, 0.5, 0.6, 'r'); window(-W / 2 - 0.05, 0.0, h1 + 0.9, 0.5, 0.6, 'l')
chimney(0.9, 0.9, h1 + h2, 2.0)
box(0.5, 0.06, 0.4, -0.6, -D / 2 - 0.35, 2.2, 'gold', 0.01); box(0.05, 0.4, 0.05, -0.6, -D / 2 - 0.15, 2.45, 'iron')  # 간판
finish('townHouse')

# ---- shopHouse 4.8 x 3.9, 키 4.03: 단층+다락, 앞이 트인 가게(차양·계산대·물건), 용마루 X
W, D, h1 = 4.4, 3.3, 2.2
box(W, D, h1, 0, 0.15, h1 / 2, 'plaster', 0.02); box(W + 0.06, D + 0.06, 0.3, 0, 0.15, 0.15, 'stone2', 0.01)
frame(W, D, 0.3, h1, 0, 0.15, 4, False)
box(2.4, 0.1, 1.4, -0.6, -D / 2 + 0.12, 1.15, 'dark')  # 가게 앞 트인 곳
box(2.6, 0.5, 0.85, -0.6, -D / 2 - 0.12, 0.43, 'plank', 0.02)  # 계산대
for k in range(5): box(0.32, 0.3, 0.22, -1.5 + k * 0.45, -D / 2 - 0.2, 0.97, random.choice(['straw', 'red', 'sack', 'yellow', 'woodL']), 0.03)
for k in range(8): poly([(-2.0 + k * 0.35, -D / 2 + 0.1, 2.1), (-1.65 + k * 0.35, -D / 2 + 0.1, 2.1), (-1.65 + k * 0.35, -D / 2 - 0.65, 1.7), (-2.0 + k * 0.35, -D / 2 - 0.65, 1.7)], [(0, 1, 2, 3)], 'redL' if k % 2 else 'canvas', 0.03)
for x in (-1.95, 0.75): box(0.07, 0.07, 1.7, x, -D / 2 - 0.62, 0.85, 'wood2')
door(1.4, -D / 2 + 0.15, 0.75, 1.55)
gable(W, D, h1, 1.5, 'roofBlue', 0.2, 'x', 0, 0.15)
for x in (-1.0, 1.0):  # 다락 지붕창
    box(0.7, 0.8, 0.7, x, -0.35, h1 + 0.6, 'plaster', 0.01); window(x, -0.75, h1 + 0.6, 0.35, 0.4, shutters=False)
    poly([(x - 0.45, -0.8, h1 + 0.95), (x + 0.45, -0.8, h1 + 0.95), (x, -0.8, h1 + 1.3)], [(0, 1, 2)], 'roofBlue', 0.5)
chimney(-1.6, 0.9, h1 + 0.6, 1.2)
finish('shopHouse')

# ---- cornerHouse 4.0 x 4.2, 키 5.15: 2층 돌·회벽 집, 모서리 둥근 탑(퇴창), 회청 지붕
W, D, h1, h2 = 3.5, 3.7, 1.9, 1.7
box(W, D, h1, 0, 0.1, h1 / 2, 'stoneL', 0.02); box(W + 0.08, D + 0.08, 0.3, 0, 0.1, 0.15, 'stone2', 0.01)
box(W, D, h2, 0, 0.1, h1 + h2 / 2, 'plaster', 0.01); box(W + 0.12, D + 0.12, 0.14, 0, 0.1, h1, 'stone', 0.01)
frame(W, D, h1 + 0.07, h1 + h2, 0, 0.1, 3, True, 'fl')
gable(W, D, h1 + h2, 1.35, 'roofGrey', 0.15, 'x', 0, 0.1)
cyl(0.5, h1 + h2 + 0.2, W / 2 - 0.15, -D / 2 + 0.3, (h1 + h2 + 0.2) / 2, 'stone', 12); cyl(0.6, 1.2, W / 2 - 0.15, -D / 2 + 0.3, h1 + h2 + 0.8, 'roofGrey', 12, r2=0.02)
for z in (1.0, h1 + 0.85):
    box(0.3, 0.06, 0.55, W / 2 - 0.15, -D / 2 - 0.22, z, 'dark')
door(-0.7, -D / 2 + 0.1, 0.85, 1.55); window(0.6, -D / 2 + 0.1, 1.15)
for x in (-1.0, 0.3): window(x, -D / 2 + 0.1, h1 + 0.85)
window(-W / 2, 0.8, 1.1, 0.5, 0.6, 'l'); window(-W / 2, 0.8, h1 + 0.85, 0.5, 0.6, 'l')
chimney(-1.0, 1.1, h1 + h2, 1.7)
finish('cornerHouse')

# ---- rowHouse 6.2 x 3.6, 키 5.07: 붙은 두 집(벽 색 다름), 2층, 용마루 X, 문 둘
W, D, h1, h2 = 5.8, 3.0, 1.9, 1.6
for i, (x0, m) in enumerate(((-W / 4, 'plaster'), (W / 4, 'canvas'))):
    box(W / 2 - 0.02, D, h1, x0, 0.15, h1 / 2, 'stone' if i == 0 else 'stoneL', 0.02)
    box(W / 2, D + 0.2, h2, x0, 0.05, h1 + h2 / 2, m, 0.01)
    frame(W / 2, D + 0.2, h1, h1 + h2, x0, 0.05, 2 + i, i == 0, 'f')
    door(x0 - 0.6, -D / 2 + 0.15, 0.75, 1.5, 'red' if i else 'wood2'); window(x0 + 0.6, -D / 2 + 0.15, 1.15, 0.55, 0.65, m='blue' if i == 0 else 'grass')
    for x in (-0.65, 0.65): window(x0 + x, -D / 2 - 0.06, h1 + 0.8, 0.5, 0.6, m='blue' if i == 0 else 'grass')
    chimney(x0 + 0.9, 0.7, h1 + h2, 1.8)
box(W + 0.1, D + 0.1, 0.3, 0, 0.15, 0.15, 'stone2', 0.01)
box(0.16, D + 0.3, h1 + h2 + 0.1, 0, 0.05, (h1 + h2) / 2, 'stone', 0.01)
gable(W, D + 0.2, h1 + h2, 1.5, 'roofRed', 0.15, 'x', 0, 0.05)
finish('rowHouse')

# ---- burntHouse 3.8 x 3.7, 키 4.75: 불탄 집 — 그을린 돌벽, 숯이 된 지붕 뼈대, 잿더미
W, D, h1 = 3.4, 3.3, 2.6
for s in (-1, 1): ashlar_box(W, 0.3, h1, 0, s * (D / 2 - 0.15), h1 / 2, ('soot', 'stone2', 'ash'), 0.42, 0.7)
for s in (-1, 1): ashlar_box(0.3, D - 0.6, h1, s * (W / 2 - 0.15), 0, h1 / 2, ('soot', 'stone2', 'ash'), 0.42, 0.7)
for s in (-1, 1): poly([(s * (W / 2 - 0.15), -D / 2, h1), (s * (W / 2 - 0.15), D / 2, h1), (s * (W / 2 - 0.15), 0, h1 + 1.7)], [(0, 1, 2)], 'soot', 0.3)
for k in range(4):
    y = -D / 2 + 0.3 + k * 0.9
    if k != 2:
        for s in (-1, 1): beam((s * (W / 2 - 0.1), y, h1 + 0.1 - (0.35 if k == 3 and s > 0 else 0)), (0, y, h1 + 1.65 - (0.5 if k == 3 else 0)), 0.14, 'coal')
beam((0, -D / 2, h1 + 1.65), (0, D / 2 - 0.5, h1 + 1.4), 0.16, 'coal')
beam((-0.5, -0.3, 0.2), (1.2, 0.8, 1.9), 0.15, 'coal'); beam((0.3, -1.0, 0.1), (-1.1, 0.6, 0.9), 0.14, 'soot')
for k in range(9): ball(0.5, J(1.1), J(1.0), 0.05, random.choice(['ash', 'soot', 'coal']), 1, (1.3, 1.1, 0.4))
for k in range(4): ball(0.1, J(0.9), J(0.8), 0.2, 'ember', 0)
for x in (-0.7, 0.8): box(0.7, 0.35, 0.85 if x < 0 else 0.7, x, -D / 2 + 0.15, 1.6, 'dark')
box(0.9, 0.35, 1.6, -0.0, -D / 2 + 0.15, 0.8, 'dark') if False else box(0.85, 0.36, 1.5, 0.0, -D / 2 + 0.15, 0.75, 'coal')
finish('burntHouse')

# ---- ruinHouse 4.5 x 3.5, 키 4.9: 허물어진 집 — 박공벽 하나만 서고, 무너진 벽, 돌무더기
W, D = 4.2, 3.2
ashlar_box(W, 0.3, 2.4, 0, D / 2 - 0.15, 1.2, course=0.4, block=0.7)
poly([(-W / 2, D / 2 - 0.15, 2.4), (W / 2, D / 2 - 0.15, 2.4), (0, D / 2 - 0.15, 4.4)], [(0, 1, 2)], 'stone', 0.3)
box(0.6, 0.32, 0.7, 0.0, D / 2 - 0.15, 3.0, 'dark')
ashlar_box(0.3, D - 0.3, 2.0, -W / 2 + 0.15, 0, 1.0, course=0.4, block=0.7)
prism([(-1.6, 0), (1.6, 0), (1.6, 0.6), (0.4, 1.4), (-0.8, 0.9), (-1.6, 1.2)], 0.3, 0, 'stone')  # 앞벽 남은 부분
for o in parts[-1:]: o.rotation_euler = (0, 0, 0); o.location = (-0.3, -D / 2 + 0.15, 0)
prism([(-1.0, 0), (1.0, 0), (1.0, 1.6), (0.2, 0.9), (-1.0, 0.5)], 0.3, 0, 'stone2')
for o in parts[-1:]: o.rotation_euler = (0, 0, math.pi / 2); o.location = (W / 2 - 0.15, 0.4, 0)
for k in range(14): rock(J(1.6), J(1.2), 0.1, random.uniform(0.18, 0.35), random.choice(['stone', 'stone2', 'stoneL']), k, (1.2, 1, 0.7))
beam((-1.5, -0.6, 0.15), (1.0, 1.2, 1.6), 0.16, 'timber'); beam((0.4, -1.2, 0.1), (1.6, 0.6, 0.4), 0.14, 'timber')
finish('ruinHouse')

# ---- palace 1 : .63 : .55 (폭 15) — 왕궁 정면: 가운데 높은 본채와 정문, 양쪽 날개, 네 모서리 탑, 계단
W, D = 14.0, 7.6
ashlar_box(8.0, 5.6, 5.0, 0, 0.6, 2.5, ('marble', 'stoneL', 'cap'), 0.6, 1.1, faces=(0, 1, 3))
for s in (-1, 1): ashlar_box(3.4, 4.4, 3.6, s * 5.2, 1.0, 1.8, ('stoneL', 'stone', 'marble'), 0.6, 1.1, faces=(0, 1, 3))
box(8.3, 5.9, 0.3, 0, 0.6, 5.1, 'cap', 0.02); box(3.6, 4.6, 0.25, -5.2, 1.0, 3.7, 'cap', 0.02); box(3.6, 4.6, 0.25, 5.2, 1.0, 3.7, 'cap', 0.02)
for x in (-3.8, -2.6, -1.4, -0.2, 1.0, 2.2, 3.4): box(0.5, 0.5, 0.5, x + 0.2, -2.15, 5.5, 'marble', 0.02)  # 흉벽
prism([(-4.1, 5.25), (4.1, 5.25), (0, 7.1)], 5.9, 0.6, 'roofBlue')
for s in (-1, 1): prism([(-1.8, 3.8), (1.8, 3.8), (0, 4.9)], 4.6, 1.0, 'roofBlue'); parts[-1].location.x = s * 5.2
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * 6.6, 1.0 + sy * 2.4
        cyl(0.75, 5.2, x, y, 2.6, 'stoneL', 12); cyl(0.85, 0.3, x, y, 5.3, 'cap', 12); cyl(0.95, 2.0, x, y, 6.4, 'roofBlue', 12, r2=0.05)
        pole((x, y, 7.3), (x, y, 8.6), 0.05, 'wood2'); poly([(x, y, 8.6), (x, y, 8.0), (x + 0.9, y, 8.3)], [(0, 1, 2)], 'blackCloth', 0.03)
cut(parts[0], arch_cutter(2.0, 3.4, 1.0, 0, -2.1))
box(1.9, 0.2, 3.0, 0, -1.75, 1.5, 'red', 0.02)  # 큰 문
for z in (0.8, 1.6, 2.4): box(1.9, 0.25, 0.08, 0, -1.8, z, 'iron')
for s in (-1, 1):
    box(0.6, 0.6, 4.4, s * 1.5, -2.35, 2.2, 'marble', 0.03); box(0.75, 0.75, 0.3, s * 1.5, -2.35, 4.5, 'cap', 0.02)
    for z in (1.4, 3.2): window(s * 3.0, -2.15, z, 0.7, 1.1, shutters=False)
    for z in (1.3, 2.7): window(s * 5.2, -1.15, z, 0.6, 0.9, shutters=False)
box(3.2, 0.4, 1.1, 0, -2.4, 4.0, 'gold', 0.02); box(1.0, 0.45, 0.9, 0, -2.45, 4.0, 'blackCloth', 0.02)
for k in range(4): box(4.0 - k * 0.3, 0.45, 0.2, 0, -2.4 - (3 - k) * 0.45, 0.1 + k * 0.2, 'stoneL', 0.01)  # 계단
for s in (-1, 1): poly([(s * 0.9, -2.17, 4.4), (s * 0.9, -2.17, 2.6), (s * 0.4, -2.17, 2.8), (s * 0.4, -2.17, 4.4)], [(0, 1, 2, 3)], 'blackCloth', 0.03) if False else None
for s in (-1, 1): poly([(s * 3.6, -2.2, 4.8), (s * 2.6, -2.2, 4.8), (s * 2.6, -2.2, 2.6), (s * 3.1, -2.2, 2.9), (s * 3.6, -2.2, 2.6)], [(0, 1, 2, 3, 4)], 'blackCloth', 0.04)
finish('palace')

# ---- prison 1 : 1.04 : .96 — 감옥: 두꺼운 돌 건물, 쇠창살 창, 쇠 문(앞 -Y), 망대, 평지붕 흉벽
ashlar_box(3.6, 3.4, 2.8, 0, 0.1, 1.4, ('stone2', 'stone', 'rock2'), 0.5, 0.8)
box(3.8, 3.6, 0.25, 0, 0.1, 2.9, 'cap', 0.02)
for k in range(5):
    for s in (-1, 1): box(0.4, 0.4, 0.4, -1.6 + k * 0.8, 0.1 + s * 1.6, 3.2, 'stone', 0.02)
    for s in (-1, 1): box(0.4, 0.4, 0.4, s * 1.7, -1.4 + k * 0.7, 3.2, 'stone', 0.02) if k < 5 else None
door(0, -1.6, 0.9, 1.6, 'iron')
for x in (-1.1, 1.1):
    box(0.55, 0.08, 0.55, x, -1.62, 1.8, 'dark')
    for k in range(4): box(0.04, 0.12, 0.6, x - 0.21 + k * 0.14, -1.66, 1.8, 'iron')
for s in (-1, 1):
    box(0.08, 0.55, 0.55, s * 1.82, 0.4, 1.8, 'dark')
    for k in range(4): box(0.12, 0.04, 0.6, s * 1.86, 0.19 + k * 0.14, 1.8, 'iron')
ashlar_box(1.3, 1.3, 1.6, 1.1, 1.0, 3.6, ('stone2', 'stone', 'rock2'), 0.4, 0.6)
prism([(0.35, 4.4), (1.85, 4.4), (1.1, 5.2)], 1.5, 1.0, 'roofGrey'); 
box(0.4, 0.08, 0.5, 1.1, 0.33, 3.7, 'dark')
for k in range(3): box(0.04, 0.1, 0.5, 0.97 + k * 0.13, 0.31, 3.7, 'iron')
pole((-1.4, -1.4, 3.0), (-1.4, -1.4, 4.6), 0.04, 'wood2'); poly([(-1.4, -1.4, 4.6), (-1.4, -1.4, 4.0), (-0.7, -1.4, 4.3)], [(0, 1, 2)], 'blackCloth', 0.02)
box(1.6, 0.3, 0.12, 0, -1.85, 2.35, 'stone', 0.01)
for s in (-1, 1): torus(0.12, 0.03, s * 0.75, -1.75, 1.1, 'iron', (math.pi / 2, 0, 0), 10, 4)
finish('prison')

# ---- 길가 소품 ----
# stallFallen .29,.18,.27 — 쓰러진 노점: 기운 차양 틀, 엎어진 탁자, 흩어진 과일 바구니
box(1.2, 0.7, 0.07, 0.0, 0.1, 0.5, 'plank', 0.01, (0.35, 0, 0.1))
for x in (-0.55, 0.55): beam((x, -0.1, 0.0), (x + 0.05, 0.3, 0.75), 0.05, 'wood2')
poly([(-0.7, -0.5, 0.75), (0.7, -0.4, 0.75), (0.8, 0.6, 0.15), (-0.6, 0.65, 0.1)], [(0, 1, 2, 3)], 'red', 0.03)
for k in range(5): poly([(-0.7 + k * 0.28, -0.49, 0.75), (-0.42 + k * 0.28, -0.47, 0.75), (-0.32 + k * 0.28, 0.62, 0.13), (-0.6 + k * 0.28, 0.64, 0.11)], [(0, 1, 2, 3)], 'canvas', 0.032) if k % 2 else None
for x, y in ((-0.4, -0.6), (0.3, -0.7), (0.6, -0.35)): cyl(0.15, 0.12, x, y, 0.06, 'straw', 10, (0.4, 0.2, 0))
for k in range(10): ball(0.04, J(0.7), -0.6 + J(0.3), 0.04, random.choice(['red', 'yellow', 'grass']), 1)
finish('stallFallen')
# handCart .33,.16,.22 — 손수레: 두 바퀴, 짐칸, 앞으로 뻗은 손잡이(X), 자루 둘
box(0.9, 0.6, 0.05, 0.1, 0, 0.42, 'plank', 0.01)
for s in (-1, 1): box(0.9, 0.04, 0.22, 0.1, s * 0.3, 0.54, 'wood', 0.005)
box(0.04, 0.6, 0.22, 0.55, 0, 0.54, 'wood', 0.005)
for s in (-1, 1): beam((0.55, s * 0.22, 0.42), (-0.85, s * 0.2, 0.42), 0.04, 'wood2')
for s in (-1, 1): torus(0.26, 0.035, 0.2, s * 0.38, 0.28, 'wood2', (math.pi / 2, 0, 0), 14, 5); cyl(0.05, 0.08, 0.2, s * 0.38, 0.28, 'iron', 8, (math.pi / 2, 0, 0))
for k in range(4): beam((0.2 + math.cos(k * 0.785) * 0.24, -0.38, 0.28 + math.sin(k * 0.785) * 0.24), (0.2 - math.cos(k * 0.785) * 0.24, -0.38, 0.28 - math.sin(k * 0.785) * 0.24), 0.025, 'wood2'); beam((0.2 + math.cos(k * 0.785) * 0.24, 0.38, 0.28 + math.sin(k * 0.785) * 0.24), (0.2 - math.cos(k * 0.785) * 0.24, 0.38, 0.28 - math.sin(k * 0.785) * 0.24), 0.025, 'wood2')
beam((0.2, -0.38, 0.28), (0.2, 0.38, 0.28), 0.04, 'iron')
beam((-0.4, 0, 0.42), (-0.5, 0, 0.0), 0.04, 'wood2')
sack(0.0, -0.1, 0.44, 0.17, 0.3); sack(0.3, 0.12, 0.44, 0.15, 1.2)
finish('handCart')
# sacks .28,.15,.23 — 쌓인 곡식 자루
for x, y, z, r in ((-0.35, 0.1, 0, 0.2), (0.0, 0.15, 0, 0.9), (0.35, 0.05, 0, 1.6), (-0.15, 0.1, 0.28, 2.3), (0.2, 0.12, 0.28, 0.4), (-0.3, -0.3, 0, 1.0), (0.3, -0.32, 0, 2.0)): sack(x, y, z, 0.2, r)
finish('sacks')
# brokenWall .28,.11,.15 — 허물어진 담 한 토막과 떨어진 돌
prism([(-1.3, 0), (1.3, 0), (1.3, 0.55), (0.6, 0.9), (0.1, 0.7), (-0.6, 1.0), (-1.3, 0.8)], 0.4, 0, 'stone')
for k in range(9): box(0.35, 0.03, 0.2, -1.1 + (k % 5) * 0.5 + (k // 5) * 0.25, -0.21, 0.15 + (k // 5) * 0.28, random.choice(['stone2', 'stoneL']), 0.01)
for k in range(8): rock(J(1.2), -0.45 + J(0.3), 0.08, random.uniform(0.1, 0.18), random.choice(['stone', 'stone2']), k + 20, (1.3, 1, 0.7))
finish('brokenWall')
# burntHeap .25,.12,.22 — 불탄 잔해 더미: 숯 들보, 재, 불씨
for k in range(8): ball(0.3, J(0.6), J(0.5), 0.05, random.choice(['ash', 'soot', 'coal']), 1, (1.4, 1.2, 0.5))
for k in range(6): beam((J(0.8), J(0.7), 0.05), (J(0.8), J(0.7), 0.3 + J(0.2)), 0.08, random.choice(['coal', 'soot']))
for k in range(4): ball(0.05, J(0.4), J(0.4), 0.2, 'ember', 0)
finish('burntHeap')
# noticeBoard .15,.23,.18 — 게시판: 두 기둥, 작은 지붕, 붙인 종이
for s in (-1, 1): box(0.07, 0.07, 1.25, s * 0.38, 0, 0.62, 'wood2', 0.01)
box(0.8, 0.06, 0.55, 0, 0, 0.8, 'plank', 0.01)
prism([(-0.5, 1.2), (0.5, 1.2), (0, 1.38)], 0.3, 0, 'roofRed')
for k in range(5): box(0.16, 0.01, 0.2, -0.25 + (k % 3) * 0.24 + J(0.03), -0.035, 0.7 + (k // 3) * 0.24 + J(0.03), 'candle', 0, (0, J(0.15), 0))
for s in (-1, 1): beam((s * 0.38, 0, 0.3), (s * 0.55, 0.35, 0.0), 0.04, 'wood2')
finish('noticeBoard')
# rubble .19,.11,.15 — 돌무더기와 부서진 들보
for k in range(16): rock(J(0.7), J(0.45), 0.1 + random.random() * 0.3, random.uniform(0.12, 0.25), random.choice(['stone', 'stone2', 'stoneL', 'rock']), k + 40, (1.2, 1, 0.75))
beam((-0.7, -0.2, 0.15), (0.5, 0.3, 0.55), 0.09, 'timber')
finish('rubble')
# stall .23,.18,.16 — 노점: 줄무늬 차양, 물건 놓인 탁자, 바구니
box(1.2, 0.6, 0.06, 0, 0, 0.55, 'plank', 0.01)
for sx in (-1, 1):
    for sy in (-1, 1): box(0.05, 0.05, 0.55 if sy > 0 else 0.55, sx * 0.55, sy * 0.26, 0.27, 'wood2')
    beam((sx * 0.6, -0.42, 0.85), (sx * 0.6, 0.3, 1.0), 0.04, 'wood2'); box(0.05, 0.05, 1.0, sx * 0.6, 0.3, 0.5, 'wood2'); box(0.05, 0.05, 0.85, sx * 0.6, -0.42, 0.43, 'wood2')
for k in range(6): poly([(-0.65 + k * 0.217, -0.45, 0.85), (-0.433 + k * 0.217, -0.45, 0.85), (-0.433 + k * 0.217, 0.33, 1.02), (-0.65 + k * 0.217, 0.33, 1.02)], [(0, 1, 2, 3)], 'blue' if k % 2 else 'canvas', 0.02)
for k in range(4): cyl(0.11, 0.1, -0.4 + k * 0.27, 0, 0.63, 'straw', 10)
for k in range(12): ball(0.035, -0.4 + (k % 4) * 0.27 + J(0.04), J(0.05), 0.7, random.choice(['red', 'yellow', 'grass', 'redL']), 1)
cyl(0.14, 0.2, 0.45, -0.45, 0.1, 'straw', 10, r2=0.17)
finish('stall')
# well .19,.22,.14 — 돌 우물: 둥근 돌 둘레, 지붕 얹은 도르래 틀, 두레박
cyl(0.42, 0.5, 0, 0, 0.25, 'stone', 16); cyl(0.32, 0.52, 0, 0, 0.26, 'dark', 16); cyl(0.3, 0.02, 0, 0, 0.35, 'water', 16)
torus(0.38, 0.06, 0, 0, 0.52, 'cap', (0, 0, 0), 16, 5)
for s in (-1, 1): box(0.08, 0.08, 0.85, s * 0.4, 0, 0.85, 'wood2', 0.01)
beam((-0.45, 0, 1.15), (0.45, 0, 1.15), 0.05, 'wood'); cyl(0.07, 0.4, 0, 0, 1.15, 'wood2', 8, (0, math.pi / 2, 0))
prism([(-0.62, 1.25), (0.62, 1.25), (0, 1.5)], 0.6, 0, 'roofRed')
pole((0, 0, 1.1), (0, 0, 0.75), 0.006, 'rope', 4); cyl(0.08, 0.13, 0, 0, 0.7, 'wood', 10, r2=0.07)
beam((0.45, 0, 1.15), (0.6, 0, 1.15), 0.03, 'iron'); beam((0.6, 0, 1.15), (0.6, 0, 1.0), 0.03, 'iron')
finish('well')
# cartTipped .18,.1,.14 — 옆으로 넘어진 짐수레(바리케이드용), 쏟아진 상자
box(1.1, 0.06, 0.65, 0, 0.0, 0.33, 'plank', 0.01)
for z in (0.0, 0.65): box(1.1, 0.25, 0.05, 0, -0.12, z + 0.02, 'wood', 0.005)
box(0.05, 0.25, 0.65, 0.55, -0.12, 0.33, 'wood', 0.005)
torus(0.3, 0.04, 0.1, 0.12, 0.62, 'wood2', (0, 0, 0), 14, 5); torus(0.3, 0.04, 0.1, 0.12, 0.03, 'wood2', (0, 0, 0), 14, 5)
for k in range(4): beam((0.1 + math.cos(k * 0.785) * 0.28, 0.12 + math.sin(k * 0.785) * 0.28, 0.62), (0.1 - math.cos(k * 0.785) * 0.28, 0.12 - math.sin(k * 0.785) * 0.28, 0.62), 0.025, 'wood2')
beam((0.1, 0.12, 0.03), (0.1, 0.12, 0.62), 0.04, 'iron')
for s in (-1, 1): beam((-0.55, 0.05, 0.33 + s * 0.2), (-1.05, 0.15, 0.33 + s * 0.15), 0.04, 'wood2')
crate(0.3, -0.45, 0.15, 0.3, 0.4); crate(-0.2, -0.5, 0.13, 0.26, 1.0); sack(0.65, -0.35, 0, 0.14, 0.4)
finish('cartTipped')
# crateHeap .2,.1,.13 — 상자 더미
crate(-0.4, 0.05, 0.2, 0.4, 0.1); crate(0.05, 0.1, 0.19, 0.38, -0.2); crate(0.45, -0.05, 0.18, 0.36, 0.4); crate(-0.15, 0.08, 0.57, 0.34, 0.25)
barrel(0.15, -0.35, 0.17, 0.15, 0.34)
finish('crateHeap')
# innerGate .21,.18,.15 — 안쪽 성문: 두 돌기둥 사이 아치 문, 열린 쇠살 문짝
body = box(1.6, 0.9, 1.4, 0, 0, 0.7, 'stone', 0.02)
cut(body, arch_cutter(0.8, 1.05, 1.2, 0, 0))
for s in (-1, 1): box(0.4, 1.0, 1.5, s * 0.8, 0, 0.75, 'stoneL', 0.02); box(0.48, 1.08, 0.12, s * 0.8, 0, 1.56, 'cap', 0.01)
box(1.7, 0.95, 0.1, 0, 0, 1.45, 'cap', 0.01)
for k in range(6): box(0.04, 0.04, 0.82, -0.38 + k * 0.15, -0.52, 0.85, 'iron') if False else None
for s in (-1, 1):  # 열린 쇠살 문짝(앞으로 젖혀짐)
    for k in range(4): box(0.03, 0.03, 0.9, s * 0.4 + s * (-0.03 - k * 0.1) * 0.3, -0.48 - k * 0.09, 0.47, 'iron')
    for z in (0.15, 0.5, 0.85): beam((s * 0.4, -0.46, z), (s * 0.31, -0.76, z), 0.025, 'iron')
for s in (-1, 1): box(0.15, 0.06, 0.3, s * 0.8, -0.53, 1.0, 'blackCloth')
finish('innerGate')
# fountain .17,.19,.17 — 분수: 둥근 돌 수반, 가운데 기둥과 위 접시, 물
cyl(0.85, 0.35, 0, 0, 0.175, 'stoneL', 20); cyl(0.75, 0.36, 0, 0, 0.19, 'stone2', 20); cyl(0.74, 0.02, 0, 0, 0.3, 'water', 20)
torus(0.8, 0.07, 0, 0, 0.36, 'cap', (0, 0, 0), 20, 5)
cyl(0.12, 0.8, 0, 0, 0.6, 'marble', 10); cyl(0.4, 0.12, 0, 0, 1.0, 'marble', 14, r2=0.15); cyl(0.38, 0.02, 0, 0, 1.07, 'water', 14)
cyl(0.07, 0.4, 0, 0, 1.25, 'marble', 8); ball(0.12, 0, 0, 1.5, 'marble', 2)
for k in range(4):  # 접시에서 떨어지는 물: 짧은 물방울 줄기
    a = k * math.pi / 2 + 0.4; cyl(0.05, 0.6, math.cos(a) * 0.41, math.sin(a) * 0.41, 0.66, 'water', 6, r2=0.025)
finish('fountain')
# bannerRed / bannerBlue .09,.33,.14 — 장대 깃발: 돌 받침, 장대 위 가로대, 길게 늘어진 천(제비꼬리)과 문양
def banner(name, m, mark):
    cyl(0.18, 0.12, 0, 0, 0.06, 'stone', 10); cyl(0.12, 0.1, 0, 0, 0.17, 'stone2', 10)
    cyl(0.035, 3.0, 0, 0, 1.5, 'wood2', 8); ball(0.07, 0, 0, 3.02, 'gold', 1)
    beam((-0.42, 0, 2.85), (0.42, 0, 2.85), 0.04, 'wood')
    poly([(-0.38, -0.04, 2.84), (0.38, -0.04, 2.84), (0.38, -0.04, 1.3), (0.0, -0.04, 1.55), (-0.38, -0.04, 1.3)], [(0, 1, 2, 3, 4)], m, 0.03)
    poly([(-0.36, -0.065, 2.78), (0.36, -0.065, 2.78), (0.36, -0.065, 2.72), (-0.36, -0.065, 2.72)], [(0, 1, 2, 3)], 'gold', 0.01)
    if mark == 'crown': poly([(-0.2, -0.07, 2.1), (0.2, -0.07, 2.1), (0.2, -0.07, 2.35), (0.1, -0.07, 2.25), (0.0, -0.07, 2.4), (-0.1, -0.07, 2.25), (-0.2, -0.07, 2.35)], [(0, 1, 2, 3, 4, 5, 6)], 'gold', 0.012)
    else: poly([(0.0, -0.07, 2.45), (0.18, -0.07, 2.2), (0.0, -0.07, 1.95), (-0.18, -0.07, 2.2)], [(0, 1, 2, 3)], 'canvas', 0.012)
    for s in (-1, 1): pole((s * 0.4, 0, 2.85), (s * 0.37, -0.04, 1.35), 0.008, 'gold', 4)
    finish(name)
banner('bannerRed', 'red', 'crown'); banner('bannerBlue', 'blue', 'diamond')
# prison above; scaffold .28,.16,.32 — 공사 비계: 나무 기둥 틀, 발판 두 층, 사다리, 돌 더미
for x in (-0.9, 0.0, 0.9):
    for y in (-0.6, 0.6): box(0.07, 0.07, 1.1, x, y, 0.55, 'wood2', 0.01)
for z in (0.5, 1.05):
    for k in range(5): box(1.9, 0.22, 0.04, 0, -0.5 + k * 0.25, z, random.choice(['plank', 'woodL']), 0.005)
for y in (-0.6, 0.6): beam((-0.9, y, 0.05), (0.9, y, 1.0), 0.04, 'wood'); 
for s in (-1, 1): beam((1.05, -0.2 + s * 0.15, 0), (1.05, -0.2 + s * 0.15, 1.1), 0.03, 'wood')
for k in range(6): beam((1.05, -0.35, 0.1 + k * 0.17), (1.05, -0.05, 0.1 + k * 0.17), 0.02, 'wood2')
for k in range(5): box(0.3, 0.2, 0.15, -0.6 + J(0.3), -0.9 + J(0.1), 0.08 + (k // 3) * 0.15, random.choice(['stoneL', 'stone']), 0.01, (0, 0, J(0.3)))
cyl(0.15, 0.15, 0.6, -0.95, 0.08, 'wood', 10); torus(0.2, 0.02, -0.5, 0.0, 0.55, 'rope', (0, 0, 0), 12, 4)
finish('scaffold')
# lantern .08,.31,.08 — 가로등: 돌 받침, 쇠 기둥, 위 등롱
cyl(0.16, 0.15, 0, 0, 0.075, 'stone', 8); cyl(0.04, 2.3, 0, 0, 1.25, 'iron', 8)
for z in (0.4, 1.9): torus(0.06, 0.015, 0, 0, z, 'ironL', (0, 0, 0), 8, 4)
box(0.3, 0.3, 0.38, 0, 0, 2.5, 'candle', 0.01)
for sx in (-1, 1):
    for sy in (-1, 1): box(0.04, 0.04, 0.4, sx * 0.15, sy * 0.15, 2.5, 'iron')
cyl(0.26, 0.2, 0, 0, 2.79, 'iron', 4, (0, 0, math.pi / 4), r2=0.02); box(0.34, 0.34, 0.05, 0, 0, 2.3, 'iron')
finish('lantern')
# fallenStatue .33,.13,.19 — 쓰러진 왕 석상: 받침대, 누운 몸통과 떨어진 머리·왕관
box(0.9, 0.9, 0.5, -1.1, 0.1, 0.25, 'stoneL', 0.02); box(1.0, 1.0, 0.1, -1.1, 0.1, 0.52, 'cap', 0.01)
cyl(0.3, 1.6, 0.1, 0.0, 0.3, 'marble', 10, (0, math.pi / 2, 0.1), r2=0.22)
for s in (-1, 1): cyl(0.1, 0.6, 0.2, s * 0.32, 0.28, 'marble', 8, (0, math.pi / 2 + 0.2, s * 0.3))
ball(0.22, 1.25, -0.3, 0.22, 'marble', 2)
cyl(0.18, 0.12, 1.1, -0.55, 0.12, 'gold', 8, (0.8, 0, 0))
for k in range(6): rock(-0.7 + J(1.2), J(0.6), 0.05, random.uniform(0.06, 0.12), 'marble', k + 70, (1, 1, 0.7))
cyl(0.25, 0.35, -1.1, 0.1, 0.72, 'marble', 10)  # 남은 발목
finish('fallenStatue')
export()
