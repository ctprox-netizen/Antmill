# 1~3장 세력 전장 소품(realms.glb). 앞 = -Y. 원점은 바닥 가운데. 게임은 높이(나무·바위) 또는 긴 변(집)으로 크기를 맞춘다.
# 남방 붉은 모래: palmTall, palmPair, cactus, mudHouse, mudHouse2, rockRed
# 서방 잿빛 철왕국: stoneHouse, forgeHouse, ironStakes
# 불탄 집 (마을 지키기의 민가): mudHouseBurnt, stoneHouseBurnt
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

def frond(base, ang, L, droop, m='leaf'):
    """A palm frond from the crown: a strip arching out and down, leaflets as a zigzag."""
    bx, by, bz = base; c, s = math.cos(ang), math.sin(ang)
    pts = []; n = 6
    for k in range(n + 1):
        t = k / n; r = L * t; z = bz + 0.18 * L * math.sin(t * math.pi * 0.6) - droop * t * t
        pts.append((bx + c * r, by + s * r, z))
    vs, fs = [], []
    for k, (x, y, z) in enumerate(pts):
        w = 0.22 * L * math.sin((k / n) * math.pi) + 0.02
        vs += [(x - s * w, y + c * w, z - 0.04 * L), (x, y, z), (x + s * w, y - c * w, z - 0.04 * L)]
    for k in range(n):
        a = k * 3
        fs += [(a, a + 3, a + 4, a + 1), (a + 1, a + 4, a + 5, a + 2)]
    poly(vs, fs, m, 0.02)

def palm(x, y, h, lean, seed, crown=8):
    random.seed(seed)
    segs = 9; px, py, pz = x, y, 0.0; la, lb = lean
    for k in range(segs):
        t = (k + 1) / segs
        nx, ny, nz = x + la * h * t * t, y + lb * h * t * t, h * t
        r = 0.11 * (1 - 0.35 * t) * h / 3
        pole((px, py, pz), (nx, ny, nz + 0.02), r, 'bark' if k % 2 else 'wood2', 7)
        torus(r * 1.02, r * 0.22, nx, ny, nz - 0.02, 'wood', (0, 0, 0), 8, 3)
        px, py, pz = nx, ny, nz
    top = (px, py, pz)
    for k in range(3): ball(0.07 * h / 3, px + math.cos(k * 2.1) * 0.08, py + math.sin(k * 2.1) * 0.08, pz - 0.08, 'wood2', 1)
    for k in range(crown):
        a = k / crown * math.tau + J(0.25)
        frond(top, a, h * random.uniform(0.38, 0.48), h * random.uniform(0.18, 0.3), 'leaf' if k % 2 else 'leafD')
    for k in range(4):  # a few young fronds standing up
        a = k / 4 * math.tau + 0.4
        frond(top, a, h * 0.22, -h * 0.02, 'leaf')

# palmTall — one tall palm, leaning a little
palm(0, 0, 3.2, (0.12, 0.05), 3)
finish('palmTall')
# palmPair — a tall and a short palm leaning apart, a dry tuft at the foot
palm(-0.25, 0.05, 3.0, (-0.14, 0.03), 5)
palm(0.35, -0.1, 2.2, (0.16, -0.05), 9, 7)
for k in range(6): pole((0.05, -0.05, 0), (0.05 + math.cos(k) * 0.25, -0.05 + math.sin(k) * 0.25, 0.35), 0.015, 'straw', 4)
finish('palmPair')

# cactus — a column cactus with two arms, ribs by an 8-sided body, a small one beside it
def column(x, y, z0, h, r):
    cyl(r, h, x, y, z0 + h / 2, 'cactus', 8); ball(r, x, y, z0 + h, 'cactus', 1, (1, 1, 0.8))
column(0, 0, 0, 1.9, 0.17)
for sx, zj, hh in ((1, 0.7, 0.6), (-1, 1.0, 0.45)):
    beam((0, 0, zj), (sx * 0.38, 0, zj), 0.2, 'cactus'); column(sx * 0.38, 0, zj - 0.06, hh, 0.13)
column(0.5, 0.35, 0, 0.55, 0.12); column(-0.35, -0.3, 0, 0.35, 0.1)
for k in range(5): rock(J(0.6), J(0.5), 0.02, 0.09, 'sandstone', k, (1, 0.8, 0.4))
finish('cactus')

# rockRed — a red sandstone stack, flat layered tops
for k, (x, y, z, sx, sy, sz) in enumerate(((0, 0, 0.28, 1.2, 0.9, 0.56), (0.08, 0.05, 0.72, 0.95, 0.7, 0.34), (-0.05, 0.0, 1.0, 0.62, 0.5, 0.26), (0.6, -0.3, 0.16, 0.45, 0.4, 0.32))):
    box(sx, sy, sz, x, y, z, 'sandstone' if k % 2 == 0 else 'adobe', 0.08, (0, 0, J(0.3)))
for k in range(4): rock(J(0.8), J(0.7), 0.05, 0.12, 'sandstone', k + 7, (1, 0.9, 0.5))
finish('rockRed')

# mudHouse — a flat-roofed mud-brick house: protruding roof beams, a stair to the roof, a cloth awning, jars
def mud_block(w, d, h, x=0, y=0, z0=0, m='adobe'):
    box(w, d, h, x, y, z0 + h / 2, m, 0.05)
    box(w + 0.06, d + 0.06, 0.1, x, y, z0 + h + 0.03, 'adobeL', 0.03)  # the parapet lip
    for k in range(5):  # roof beams poking out of the front
        box(0.07, 0.25, 0.07, x - w / 2 + (k + 0.5) * w / 5, y - d / 2 - 0.05, z0 + h - 0.18, 'wood2')
mud_block(2.0, 1.6, 1.25)
box(0.42, 0.06, 0.8, -0.35, -0.81, 0.4, 'dark')  # doorway
box(0.28, 0.06, 0.24, 0.5, -0.81, 0.85, 'dark')  # window
for k in range(4): box(0.35, 0.3, 0.12, 1.15, 0.35 - k * 0.22 + 0.4, 0.06 + k * 0.28, 'adobeL', 0.02)  # the stair up the side
poly([(-0.75, -0.8, 1.05), (0.05, -0.8, 1.05), (0.05, -1.35, 0.85), (-0.75, -1.35, 0.85)], [(0, 1, 2, 3)], 'red', 0.02)
for x in (-0.75, 0.05): pole((x, -1.35, 0), (x, -1.35, 0.86), 0.025, 'wood2', 5)
for k, x in enumerate((0.45, 0.68)): cyl(0.13, 0.32, x, -0.95, 0.16, 'earth', 10, r2=0.09)
finish('mudHouse')
# mudHouse2 — two cubes stepped, a low courtyard wall, a dome on the tall one
mud_block(1.4, 1.4, 1.6, -0.35, 0.1)
mud_block(1.2, 1.1, 0.95, 0.75, -0.05, 0, 'adobeL')
ball(0.45, -0.35, 0.1, 1.68, 'adobeL', 2, (1, 1, 0.6))
box(0.38, 0.06, 0.75, 0.7, -0.62, 0.38, 'dark'); box(0.22, 0.06, 0.3, -0.35, -0.61, 1.15, 'dark')
box(2.2, 0.16, 0.4, 0.1, -1.05, 0.2, 'adobe', 0.04)
poly([(0.3, -0.62, 0.9), (1.2, -0.62, 0.9), (1.2, -1.0, 0.75), (0.3, -1.0, 0.75)], [(0, 1, 2, 3)], 'canvas', 0.02)
finish('mudHouse2')

# stoneHouse — the iron kingdom's grey stone house: dressed stone, a slate roof, a chimney, iron-strapped door
ashlar_box(2.0, 1.5, 1.3, 0, 0, 0.65)
prism([(-1.15, 1.3), (1.15, 1.3), (0, 2.15)], 1.7, 0, 'roofGrey')
box(0.3, 0.3, 0.9, 0.62, 0.35, 1.85, 'stone2', 0.02); box(0.36, 0.36, 0.08, 0.62, 0.35, 2.3, 'cap')
box(0.5, 0.06, 0.85, -0.3, -0.77, 0.43, 'wood2', 0.01)
for z in (0.2, 0.62): box(0.52, 0.03, 0.06, -0.3, -0.8, z, 'iron')
box(0.3, 0.05, 0.3, 0.5, -0.77, 0.8, 'dark'); box(0.3, 0.03, 0.04, 0.5, -0.8, 0.8, 'iron'); box(0.04, 0.03, 0.3, 0.5, -0.8, 0.8, 'iron')
box(0.08, 0.5, 0.5, 1.02, 0, 0.75, 'blue')  # a grey-blue banner cloth on the gable side
finish('stoneHouse')
# forgeHouse — a stone smithy: open front under a lean-to, glowing hearth, anvil, quench barrel
ashlar_box(1.6, 1.4, 1.2, -0.3, 0.1, 0.6)
prism([(-1.15, 1.2), (0.55, 1.2), (-0.3, 1.9)], 1.6, 0.1, 'roofGrey')
box(0.45, 0.45, 1.5, -0.75, 0.45, 2.0, 'stone2', 0.02)  # the forge chimney
for x in (0.65, 1.15): pole((x, -0.7, 0), (x, -0.7, 0.95), 0.05, 'wood2', 6)
poly([(0.45, 0.8, 1.2), (1.3, 0.8, 1.2), (1.3, -0.8, 0.9), (0.45, -0.8, 0.9)], [(0, 1, 2, 3)], 'roofGrey', 0.04)
box(0.7, 0.6, 0.5, 0.9, 0.35, 0.25, 'stone', 0.03); box(0.45, 0.35, 0.06, 0.9, 0.35, 0.52, 'ember')
box(0.22, 0.12, 0.22, 0.95, -0.3, 0.11, 'iron'); box(0.38, 0.14, 0.08, 0.95, -0.3, 0.26, 'iron', 0.01)
barrel(0.45, -0.55, 0.22, 0.17, 0.44)
box(0.45, 0.06, 0.8, -0.4, -0.62, 0.4, 'dark')
finish('forgeHouse')
# ironStakes — a cheval-de-frise: a beam with crossed iron-tipped stakes
L = 2.0
cyl(0.09, L, 0, 0, 0.42, 'wood2', 8, (0, math.pi / 2, 0))
for k in range(6):
    x = -L / 2 + 0.17 + k * (L - 0.34) / 5
    for s in (-1, 1):
        a = s * 0.75 + (k % 2) * 0.12
        p = (x, -math.sin(a) * 0.62, 0.42 - math.cos(a) * 0.62 * 0.0 + 0.0)
        q1 = (x, math.sin(a) * 0.55, 0.42 + abs(math.cos(a)) * 0.55)
        q0 = (x, -math.sin(a) * 0.45, 0.42 - abs(math.cos(a)) * 0.42)
        pole(q0, q1, 0.035, 'wood', 6)
        d = [q1[i] - q0[i] for i in range(3)]; n = math.sqrt(sum(v * v for v in d)); d = [v / n for v in d]
        cyl(0.04, 0.16, q1[0] + d[0] * 0.07, q1[1] + d[1] * 0.07, q1[2] + d[2] * 0.07, 'ironL', 6, (math.atan2(-d[1], d[2]), 0, 0), r2=0.0)
for s in (-1, 1): torus(0.1, 0.02, s * 0.7, 0, 0.42, 'iron', (0, math.pi / 2, 0), 10, 4)
finish('ironStakes')

# mudHouseBurnt — the mud house after the fire: walls stand, roof fallen in, soot over the openings, charred beams
for sx, sy, w, d in ((0, -0.75, 2.0, 0.1), (0, 0.75, 2.0, 0.1), (-0.95, 0, 0.1, 1.5), (0.95, 0, 0.1, 1.5)): box(w, d, 1.1, sx, sy, 0.55, 'adobe', 0.02)  # gutted: four walls
box(1.8, 1.4, 0.1, 0, 0, 0.3, 'coal')  # the burnt floor
for sx, sy, w, d in ((0, -0.81, 1.9, 0.04), (0, 0.81, 1.9, 0.04), (-1.01, 0, 0.04, 1.5), (1.01, 0, 0.04, 1.5)): box(w, d, 0.25, sx, sy, 0.98, 'soot')  # soot along the tops
box(0.42, 0.06, 0.8, -0.35, -0.81, 0.4, 'soot'); box(0.34, 0.06, 0.3, 0.5, -0.81, 0.82, 'soot')
for k in range(4): beam((-0.8 + k * 0.5, -0.7, 1.05), (-0.6 + k * 0.45, 0.6, 0.5 + 0.15 * (k % 2)), 0.08, 'coal')
for k in range(5): rock(J(1.1), -0.95 + J(0.2), 0.04, 0.12, 'adobeL', k + 21, (1, 0.9, 0.45))
for k in range(3): ball(0.12, 0.3 + J(0.4), J(0.3), 0.95, 'ash', 1, (1, 1, 0.5))
finish('mudHouseBurnt')
# stoneHouseBurnt — the stone house roofless: walls blackened at the top, a few charred rafters, the chimney stands
ashlar_box(2.0, 1.5, 1.2, 0, 0, 0.6)
box(1.86, 1.36, 0.12, 0, 0, 1.02, 'soot')
box(0.3, 0.3, 1.0, 0.62, 0.35, 1.5, 'stone2', 0.02)
for k in range(3): beam((-0.85 + k * 0.7, -0.6, 1.2), (-0.5 + k * 0.6, 0.65, 1.35 - 0.3 * (k % 2)), 0.07, 'coal')
box(0.5, 0.06, 0.85, -0.3, -0.77, 0.43, 'soot')
for k in range(5): rock(J(1.1), -0.95 + J(0.2), 0.05, 0.13, 'stone2', k + 31, (1, 0.9, 0.5))
finish('stoneHouseBurnt')
export()
