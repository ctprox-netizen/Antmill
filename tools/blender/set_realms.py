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

# ── 북방 침략자 ──
def longhouse(burnt=False):
    L, W = 2.6, 1.3
    for s in (-1, 1): box(L, 0.14, 0.75, 0, s * W / 2, 0.375, 'wood2', 0.02)  # low plank walls (long sides along X)
    for s in (-1, 1): box(0.14, W, 0.9, s * L / 2, 0, 0.45, 'wood', 0.02)  # gable ends
    for k in range(7): box(0.06, 0.02, 0.7, -L / 2 + 0.25 + k * (L - 0.5) / 6, -W / 2 - 0.075, 0.38, 'dark')  # plank seams
    box(0.4, 0.05, 0.62, -L / 2 - 0.05, 0, 0.31, 'soot' if burnt else 'dark')  # door in the gable end (-X)
    if not burnt:
        for s in (-1, 1):  # the turf-and-thatch roof, a bowed ridge
            poly([(-L / 2 - 0.15, s * (W / 2 + 0.2), 0.62), (L / 2 + 0.15, s * (W / 2 + 0.2), 0.62), (L / 2 + 0.1, 0, 1.45), (-L / 2 - 0.1, 0, 1.45)], [(0, 1, 2, 3)], 'thatch', 0.06)
        box(L + 0.2, 0.12, 0.08, 0, 0, 1.47, 'wood2')
        for s in (-1, 1):  # crossed carved gable boards: dragon heads
            beam((s * (L / 2 + 0.12), -0.35, 1.05), (s * (L / 2 + 0.12), 0.18, 1.75), 0.06, 'wood2'); beam((s * (L / 2 + 0.12), 0.35, 1.05), (s * (L / 2 + 0.12), -0.18, 1.75), 0.06, 'wood2')
        for k, x in enumerate((-0.7, 0.1, 0.9)): cyl(0.13, 0.03, x, -W / 2 - 0.1, 0.5, 'red' if k % 2 else 'blue', 10, (math.pi / 2, 0, 0))  # shields on the wall
        box(0.5, 0.4, 0.35, L / 2 + 0.45, 0.2, 0.17, 'bark')  # woodpile
    else:
        box(L - 0.2, W - 0.2, 0.06, 0, 0, 0.05, 'coal')
        for k in range(4): beam((-1.0 + k * 0.65, -0.55, 0.75 - 0.2 * (k % 2)), (-0.8 + k * 0.6, 0.5, 0.15), 0.08, 'coal')
        for s in (-1, 1): box(L - 0.1, 0.16, 0.12, 0, s * W / 2, 0.76, 'soot')
        for k in range(4): ball(0.13, J(1.0), J(0.4), 0.12, 'ash', 1, (1, 1, 0.5))
longhouse(); finish('longhouse')
longhouse(True); finish('longhouseBurnt')
# runeStone — a tall carved standing stone, a serpent band of red-painted runes, snow on its shoulder
prism([(-0.28, 0), (0.3, 0), (0.24, 1.2), (0.05, 1.42), (-0.22, 1.25)], 0.2, 0, 'stone2')
for k in range(7):
    z = 0.2 + k * 0.15; x = 0.18 * math.sin(k * 0.9)
    box(0.12, 0.03, 0.05, x, -0.105, z, 'red')
torus(0.17, 0.025, 0, -0.1, 0.75, 'red', (math.pi / 2, 0, 0), 14, 4)
box(0.36, 0.24, 0.07, 0.02, 0, 1.3, 'marble', 0.03, (0, 0.25, 0))
for k in range(3): rock(J(0.4), J(0.3), 0.03, 0.09, 'rock2', k + 41, (1, 0.9, 0.5))
finish('runeStone')

# ── 해적단 ──
# cannon — a ship's gun on a wooden truck carriage, pointing -Y, a few balls
box(0.5, 0.9, 0.22, 0, 0.05, 0.28, 'wood2', 0.02)
for sx in (-1, 1):
    for sy in (-0.3, 0.35): cyl(0.13, 0.08, sx * 0.28, sy, 0.13, 'wood', 10, (0, math.pi / 2, 0))
cyl(0.13, 1.1, 0, -0.1, 0.52, 'iron', 12, (math.pi / 2 - 0.08, 0, 0), r2=0.1)
torus(0.13, 0.03, 0, -0.62, 0.57, 'ironL', (math.pi / 2, 0, 0), 12, 4); ball(0.12, 0, 0.45, 0.48, 'iron', 1)
for k in range(3): ball(0.07, 0.45 + (k % 2) * 0.12, 0.3 + k * 0.08, 0.07, 'iron', 1)
finish('cannon')
# powderKegs — kegs stacked, one marked, a coil of slow match
for x, y in ((-0.25, 0.1), (0.2, 0.15), (0, -0.25)): barrel(x, y, 0.22, 0.17, 0.44)
barrel(-0.02, 0.12, 0.6, 0.16, 0.4)
box(0.12, 0.02, 0.12, 0, -0.42, 0.25, 'blackCloth')
torus(0.1, 0.02, 0.45, -0.3, 0.03, 'rope', (0, 0, 0), 12, 4)
finish('powderKegs')
# pirateFlag — a pole with a black flag, a skull mark, a red streamer
pole((0, 0, 0), (0, 0, 2.4), 0.04, 'wood2', 6)
poly([(0.03, 0, 2.35), (0.95, 0, 2.3), (0.92, 0, 1.75), (0.03, 0, 1.8)], [(0, 1, 2, 3)], 'blackCloth', 0.02)
ball(0.1, 0.48, -0.02, 2.08, 'marble', 1, (1, 0.4, 1)); box(0.32, 0.03, 0.05, 0.48, -0.02, 1.92, 'marble', 0, (0, 0.6, 0)); box(0.32, 0.03, 0.05, 0.48, -0.02, 1.92, 'marble', 0, (0, -0.6, 0))
poly([(0.03, 0, 2.4), (0.5, 0, 2.43), (0.03, 0, 2.48)], [(0, 1, 2)], 'red', 0.015)
for k in range(5): rock(math.cos(k * 1.25) * 0.18, math.sin(k * 1.25) * 0.18, 0.05, 0.08, 'rock', k + 51, (1, 1, 0.7))
finish('pirateFlag')

# ── 1~3장 상륙선 ──
# raidHull — a raiders' longship, simplified: a clinker hull pinched at both ends, an open deck, curled stem and stern posts,
# a mast with its yard. Bow toward +Y (game -z). Sail and shields are added in the game in each fleet's colours.
# Size as the old code ship: 2.3 long, 0.7 wide, deck at 0.2 above the water line (z 0).
L2, W2 = 1.15, 0.36
def half_w(y): return W2 * (1 - (y / L2) ** 2 * 0.92)
N = 14; secs = []
for k in range(N + 1):
    y = -L2 + 2 * L2 * k / N; w = half_w(y); rise = 0.14 * (y / L2) ** 2
    secs.append([(-w, y, 0.32 + rise), (-w * 0.82, y, 0.08 + rise * 0.6), (0, y, -0.12 + rise * 0.4), (w * 0.82, y, 0.08 + rise * 0.6), (w, y, 0.32 + rise)])
vs = [p for s in secs for p in s]; fs = []
for k in range(N):
    for j in range(4): a = k * 5 + j; fs.append((a, a + 1, a + 6, a + 5))
o = poly(vs, fs, 'wood', 0.03)
for k in range(N + 1):  # the strakes: dark lines along the hull
    pass
for zz in (0.14, 0.24):
    for s in (-1, 1):
        pts = [(s * half_w(-L2 + 2 * L2 * k / N) * (0.86 + 0.14 * (zz - 0.08) / 0.24) + s * 0.012, -L2 + 2 * L2 * k / N, zz + 0.14 * ((-L2 + 2 * L2 * k / N) / L2) ** 2 * (0.6 + 0.4 * (zz - 0.08) / 0.24)) for k in range(1, N)]
        for a, b in zip(pts, pts[1:]): beam(a, b, 0.018, 'wood2')
# the deck: planks across, inside the hull
for k in range(12):
    y = -0.85 + k * 0.155; w = half_w(y) * 0.86
    box(2 * w, 0.14, 0.03, 0, y, 0.2, 'plank' if k % 2 else 'woodL')
# gunwale rail
for s in (-1, 1):
    pts = [(s * half_w(-L2 + 2 * L2 * k / N), -L2 + 2 * L2 * k / N, 0.33 + 0.14 * ((-L2 + 2 * L2 * k / N) / L2) ** 2) for k in range(N + 1)]
    for a, b in zip(pts, pts[1:]): beam(a, b, 0.035, 'wood2')
# stem and stern posts curling up and in
for s in (1, -1):
    prev = (0, s * L2, 0.46)
    for k in range(1, 7):
        a = k / 6 * 2.4; p = (0, s * (L2 + 0.08 * math.sin(a)), 0.46 + 0.32 * (1 - math.cos(a * 0.7)))
        beam(prev, p, 0.07 - k * 0.006, 'dark'); prev = p
    ball(0.06, *prev, 'dark', 1)
# mast, yard, a few chests (the rowing benches) along the deck
pole((0, 0.05, 0.18), (0, 0.05, 1.75), 0.035, 'dark', 7)
pole((-0.5, 0.05, 1.6), (0.5, 0.05, 1.6), 0.02, 'dark', 6)
for y in (-0.7, 0.62): box(0.2, 0.14, 0.1, 0.18, y, 0.26, 'wood2', 0.01); box(0.2, 0.14, 0.1, -0.18, y, 0.26, 'wood2', 0.01)
finish('raidHull')

# ── 3장: 백십자 용병연맹 (산간) ──
def chalet(burnt=False):
    ashlar_box(2.0, 1.5, 0.6, 0, 0, 0.3)  # a stone ground floor
    if not burnt:
        box(1.9, 1.4, 0.75, 0, 0, 0.98, 'woodL', 0.02)  # the timber upper storey
        for k in range(6): box(0.04, 0.02, 0.72, -0.85 + k * 0.34, -0.71, 0.98, 'wood2')
        box(1.9, 0.25, 0.06, 0, -0.85, 0.72, 'wood2'); [box(0.03, 0.03, 0.22, -0.85 + k * 0.17, -0.95, 0.85, 'wood2') for k in range(11)]  # the balcony
        for s in (-1, 1): poly([(-1.25, s * 0.95, 1.25), (1.25, s * 0.95, 1.25), (1.25, 0, 1.75), (-1.25, 0, 1.75)], [(0, 1, 2, 3)], 'roofGrey', 0.06)  # a wide low roof
        for x in (-0.6, 0.2, 0.8): box(0.18, 0.18, 0.12, x, 0.3 + 0.2 * (x > 0), 1.62, 'stone2', 0.03)  # stones holding the roof down
        box(0.4, 0.06, 0.55, 0.45, -0.76, 0.28, 'wood2')
    else:
        box(1.86, 1.36, 0.1, 0, 0, 0.62, 'coal')
        for k in range(4): beam((-0.9 + k * 0.6, -0.65, 0.62), (-0.7 + k * 0.55, 0.6, 1.1 - 0.25 * (k % 2)), 0.08, 'coal')
        box(1.95, 0.08, 0.15, 0, -0.72, 0.62, 'soot'); box(1.95, 0.08, 0.15, 0, 0.72, 0.62, 'soot')
chalet(); finish('chalet')
chalet(True); finish('chaletBurnt')
# crossShrine — a wayside stone cross on a stepped base, a little roof over it
box(0.7, 0.7, 0.15, 0, 0, 0.075, 'stone2', 0.02); box(0.5, 0.5, 0.15, 0, 0, 0.22, 'stone', 0.02)
box(0.14, 0.14, 1.1, 0, 0, 0.85, 'marble', 0.02); box(0.6, 0.14, 0.14, 0, 0, 1.15, 'marble', 0.02)
for s in (-1, 1): poly([(-0.25, s * 0.0, 1.62), (0.25, 0, 1.62), (0.25, s * 0.22, 1.45), (-0.25, s * 0.22, 1.45)], [(0, 1, 2, 3)], 'wood2', 0.03)
box(0.12, 0.05, 0.1, 0, -0.26, 0.33, 'candle')
finish('crossShrine')

def banner_pole(cloth, mark, h=2.2, mark2=None):
    pole((0, 0, 0), (0, 0, h), 0.04, 'wood2', 6); ball(0.06, 0, 0, h + 0.03, 'gold', 1)
    pole((-0.02, 0, h - 0.08), (0.6, 0, h - 0.08), 0.02, 'wood2', 5)
    poly([(0.02, 0, h - 0.1), (0.58, 0, h - 0.1), (0.58, 0, h - 0.95), (0.3, 0, h - 1.1), (0.02, 0, h - 0.95)], [(0, 1, 2, 3, 4)], cloth, 0.02)
    mark()
    for k in range(5): rock(math.cos(k * 1.25) * 0.16, math.sin(k * 1.25) * 0.16, 0.05, 0.08, 'rock', k + 61, (1, 1, 0.7))
# whiteBanner — red field, the white cross
banner_pole('red', lambda: (box(0.1, 0.03, 0.8, 0.3, -0.005, 1.65, 'marble'), box(0.5, 0.03, 0.1, 0.3, -0.005, 1.75, 'marble')))
finish('whiteBanner')

# ── 3장: 황금사자 왕가 ──
def timber_house(burnt=False):
    box(1.9, 1.4, 0.95 if not burnt else 0.8, 0, 0, 0.475 if not burnt else 0.4, 'plaster' if not burnt else 'ash', 0.02)
    for x in (-0.95, -0.32, 0.32, 0.95): box(0.07, 0.03, 0.95, x, -0.71, 0.475, 'timber')
    for z in (0.05, 0.92): box(1.92, 0.03, 0.07, 0, -0.71, z, 'timber')
    beam((-0.95, -0.72, 0.1), (-0.32, -0.72, 0.9), 0.05, 'timber'); beam((0.95, -0.72, 0.1), (0.32, -0.72, 0.9), 0.05, 'timber')
    box(0.36, 0.05, 0.62, 0, -0.71, 0.31, 'soot' if burnt else 'wood2')
    if not burnt:
        prism([(-1.08, 0.95), (1.08, 0.95), (0, 1.75)], 1.6, 0, 'roofRed')
        box(0.26, 0.26, 0.6, -0.55, 0.3, 1.6, 'stone2', 0.02)
        box(0.28, 0.05, 0.28, 0.6, -0.72, 0.6, 'dark'); box(0.28, 0.05, 0.28, -0.6, -0.72, 0.6, 'dark')
        poly([(0.55, -0.74, 0.3), (0.85, -0.74, 0.3), (0.85, -0.74, 0.05)], [(0, 1, 2)], 'yellow', 0.01)
    else:
        box(1.8, 1.3, 0.1, 0, 0, 0.2, 'coal')
        for s in (-1, 1): box(1.92, 0.06, 0.3, 0, s * 0.71, 0.85, 'soot')
        for k in range(3): beam((-0.8 + k * 0.7, -0.6, 0.95), (-0.5 + k * 0.6, 0.6, 0.4 + 0.2 * (k % 2)), 0.08, 'coal')
timber_house(); finish('timberHouse')
timber_house(True); finish('timberHouseBurnt')
# lionBanner — a gold field, a red lion's shield shape, a red tail
banner_pole('yellow', lambda: (prism([(0.18, 1.85), (0.42, 1.85), (0.42, 1.6), (0.3, 1.45), (0.18, 1.6)], 0.035, -0.01, 'red'), ball(0.05, 0.3, -0.03, 1.7, 'gold', 1)), 2.4)
finish('lionBanner')

# ── 3장: 푸른늑대 칸국 (초원) ──
def yurt(burnt=False):
    cyl(0.95, 0.75, 0, 0, 0.375, 'canvas' if not burnt else 'soot', 16)
    for k in range(16): box(0.03, 0.03, 0.75, math.cos(k * math.tau / 16) * 0.96, math.sin(k * math.tau / 16) * 0.96, 0.375, 'wood2', 0, (0, 0, k * math.tau / 16))
    torus(0.96, 0.03, 0, 0, 0.5, 'blue', (0, 0, 0), 16, 4)
    box(0.4, 0.06, 0.6, 0, -0.95, 0.3, 'red' if not burnt else 'coal')  # the painted door
    if not burnt:
        cyl(0.98, 0.45, 0, 0, 0.97, 'canvas2', 16, r2=0.22); cyl(0.24, 0.08, 0, 0, 1.22, 'wood2', 10)
        torus(0.6, 0.025, 0, 0, 1.0, 'rope', (0, 0, 0), 16, 4)
    else:
        cyl(0.85, 0.06, 0, 0, 0.78, 'coal', 16)
        for k in range(5): pole((0, 0, 0.9), (math.cos(k * 1.3) * 0.9, math.sin(k * 1.3) * 0.9, 0.75), 0.03, 'coal', 5)
yurt(); finish('yurt')
yurt(True); finish('yurtBurnt')
# cairn — an ovoo: a cone of stones, a pole on top hung with blue cloth
for r, z, n in ((0.55, 0.15, 9), (0.4, 0.38, 7), (0.25, 0.6, 5), (0.1, 0.78, 2)):
    for k in range(n): rock(math.cos(k * math.tau / n) * r, math.sin(k * math.tau / n) * r, z, 0.16, 'rock' if k % 2 else 'rock2', k + int(z * 100), (1, 1, 0.7))
pole((0, 0, 0.6), (0, 0, 1.7), 0.03, 'wood2', 6)
for k in range(4):
    a = k * math.tau / 4; poly([(0, 0, 1.6 - k * 0.08), (math.cos(a) * 0.5, math.sin(a) * 0.5, 1.2 - k * 0.05), (math.cos(a) * 0.5, math.sin(a) * 0.5, 1.15 - k * 0.05)], [(0, 1, 2)], 'blue', 0.01)
finish('cairn')
# wolfTotem — a carved post with a wolf's head, blue streamers
cyl(0.09, 1.7, 0, 0, 0.85, 'wood2', 8)
box(0.24, 0.3, 0.26, 0, -0.06, 1.8, 'ash', 0.04); box(0.14, 0.22, 0.12, 0, -0.28, 1.74, 'ash', 0.03)  # the head and muzzle
for s in (-1, 1): cyl(0.05, 0.14, s * 0.08, 0.02, 2.0, 'ash', 4, r2=0.0)  # ears
for z in (0.9, 1.25): torus(0.1, 0.02, 0, 0, z, 'blue', (0, 0, 0), 10, 4)
for s in (-1, 1): poly([(s * 0.09, 0, 1.55), (s * 0.4, 0.05, 1.0), (s * 0.35, 0.05, 0.95)], [(0, 1, 2)], 'blue', 0.01)
for k in range(5): rock(math.cos(k * 1.25) * 0.2, math.sin(k * 1.25) * 0.2, 0.05, 0.09, 'rock', k + 71, (1, 1, 0.7))
finish('wolfTotem')
# horsePost — a hitching rail: two posts, a bar, a saddle thrown over it, a water bucket
for x in (-0.6, 0.6): cyl(0.06, 0.9, x, 0, 0.45, 'wood2', 7)
pole((-0.68, 0, 0.82), (0.68, 0, 0.82), 0.045, 'wood', 7)
box(0.4, 0.3, 0.12, -0.15, 0, 0.88, 'leather', 0.04); box(0.3, 0.03, 0.3, -0.15, -0.16, 0.72, 'red'); box(0.3, 0.03, 0.3, -0.15, 0.16, 0.72, 'red')
cyl(0.13, 0.22, 0.4, -0.3, 0.11, 'wood', 10, r2=0.11); torus(0.12, 0.012, 0.4, -0.3, 0.18, 'iron', (0, 0, 0), 10, 4)
finish('horsePost')

# ── 1장: 망자 (안개 낀 군도) ──
def gnarl(x, y, z, length, ang, tilt, depth, seed, m='bark'):
    """A twisted bare branch and its forks."""
    random.seed(seed)
    ex = x + math.cos(ang) * math.sin(tilt) * length; ey = y + math.sin(ang) * math.sin(tilt) * length; ez = z + math.cos(tilt) * length
    mx, my, mz = (x + ex) / 2 + J(0.08), (y + ey) / 2 + J(0.08), (z + ez) / 2
    r = 0.05 * depth + 0.015
    pole((x, y, z), (mx, my, mz), r, m, 6); pole((mx, my, mz), (ex, ey, ez), r * 0.8, m, 6)
    if depth > 0:
        for k in range(2 if depth < 3 else 3):
            gnarl(ex, ey, ez, length * 0.62, ang + (k - 0.5) * 1.3 + J(0.4), min(1.45, tilt + 0.35 + J(0.2)), depth - 1, seed * 7 + k + 1, m)
def dead_tree(seed, h=1.0, lean=0.12):
    random.seed(seed)
    cyl(0.13 * h, 0.15, 0, 0, 0.07, 'bark', 7, r2=0.1 * h)
    for k in range(4): pole((0, 0, 0.05), (math.cos(k * 1.6) * 0.3 * h, math.sin(k * 1.6) * 0.3 * h, -0.02), 0.035 * h, 'bark', 5)  # roots
    pole((0, 0, 0), (lean * h, 0, 0.75 * h), 0.1 * h, 'bark', 7)
    for k in range(3): gnarl(lean * h, 0, 0.75 * h, 0.5 * h, k * 2.1 + J(0.3), 0.55 + J(0.2), 3 if k == 0 else 2, seed + k * 13)
dead_tree(3); finish('deadTree')
dead_tree(17, 0.85, -0.18); finish('deadTree2')
# ruinWall — a fallen chapel wall: a gothic window arch, broken top, stones lying about, ivy
ashlar_box(1.6, 0.35, 1.4, 0, 0, 0.7)
box(0.42, 0.4, 0.75, -0.25, 0, 0.75, 'soot')  # the window opening, dark
prism([(-0.46, 1.12), (-0.04, 1.12), (-0.25, 1.38)], 0.4, 0, 'soot')
for k, (x, z) in enumerate(((0.55, 1.5), (0.2, 1.6), (-0.6, 1.48))): box(0.3, 0.32, 0.2 + 0.1 * k, x, 0, z, 'stone2', 0.03)
for k in range(6): rock(J(1.0), -0.35 + J(0.3), 0.06, 0.13, 'stone2' if k % 2 else 'stone', k + 81, (1.2, 0.9, 0.6))
for k in range(5): ball(0.1, 0.5 + J(0.2), -0.19, 0.3 + k * 0.22, 'grass', 1, (1, 0.4, 1))  # ivy
finish('ruinWall')
# gibbet — a gallows post with a hanging iron cage, bones inside
cyl(0.07, 2.0, 0, 0, 1.0, 'wood2', 7); beam((0, 0, 1.92), (0.75, 0, 1.92), 0.08, 'wood2'); beam((0, 0, 1.45), (0.4, 0, 1.92), 0.05, 'wood2')
pole((0.7, 0, 1.9), (0.7, 0, 1.55), 0.012, 'iron', 4)
for k in range(8): a = k * math.tau / 8; pole((0.7 + math.cos(a) * 0.17, math.sin(a) * 0.17, 1.55), (0.7 + math.cos(a) * 0.17, math.sin(a) * 0.17, 0.95), 0.012, 'iron', 4)
for z in (0.95, 1.55): torus(0.17, 0.015, 0.7, 0, z, 'iron', (0, 0, 0), 12, 4)
ball(0.08, 0.7, 0, 1.08, 'marble', 1); pole((0.66, 0, 1.0), (0.76, 0.05, 1.25), 0.02, 'marble', 4)
for k in range(4): rock(math.cos(k * 1.6) * 0.2, math.sin(k * 1.6) * 0.2, 0.05, 0.09, 'rock2', k + 91, (1, 1, 0.7))
finish('gibbet')
# lanternPost — a crooked post with a lantern, a sickly glow inside
pole((0, 0, 0), (0.05, 0, 1.2), 0.045, 'wood2', 6); beam((0.05, 0, 1.15), (0.35, 0, 1.2), 0.04, 'wood2')
pole((0.33, 0, 1.2), (0.33, 0, 1.05), 0.01, 'iron', 4)
box(0.16, 0.16, 0.2, 0.33, 0, 0.94, 'iron', 0.01); box(0.12, 0.12, 0.15, 0.33, 0, 0.94, 'candle'); cyl(0.11, 0.08, 0.33, 0, 1.08, 'iron', 4, r2=0.02)
for k in range(3): rock(J(0.2), J(0.2), 0.04, 0.07, 'rock2', k + 95, (1, 1, 0.7))
finish('lanternPost')

# ── 1장: 도적단 (까마귀 숲) ──
# crowTree — a dead tree with crows on its branches
dead_tree(29, 1.0, 0.08)
for k, (x, y, z) in enumerate(((0.35, 0.1, 1.05), (-0.3, 0.2, 0.98), (0.1, -0.3, 1.2))):
    ball(0.06, x, y, z + 0.06, 'blackCloth', 1, (1.4, 0.8, 1)); ball(0.035, x + 0.06, y, z + 0.12, 'blackCloth', 1); cyl(0.012, 0.04, x + 0.1, y, z + 0.12, 'yellow', 4, (0, math.pi / 2, 0), r2=0.0)
finish('crowTree')
# lootCart — a stolen handcart heaped with sacks, a chest, a candlestick
box(1.0, 0.6, 0.08, 0, 0, 0.42, 'plank', 0.01)
for s in (-1, 1): box(1.0, 0.05, 0.22, 0, s * 0.3, 0.55, 'wood2', 0.01)
for s in (-1, 1): cyl(0.24, 0.06, 0, s * 0.36, 0.24, 'wood2', 12, (math.pi / 2, 0, 0)); torus(0.24, 0.025, 0, s * 0.36, 0.24, 'iron', (math.pi / 2, 0, 0), 12, 4)
for s in (-1, 1): beam((0.5, s * 0.22, 0.45), (1.05, s * 0.2, 0.15), 0.05, 'wood2')
for k, (x, y) in enumerate(((-0.25, 0.1), (0.05, -0.1), (-0.05, 0.15))): sack(x, y, 0.46, 0.17, k)
box(0.3, 0.22, 0.2, 0.3, 0.05, 0.56, 'wood', 0.02); box(0.32, 0.24, 0.04, 0.3, 0.05, 0.67, 'gold', 0.01)
pole((-0.35, -0.15, 0.5), (-0.35, -0.15, 0.85), 0.02, 'gold', 5)
finish('lootCart')
# crowBanner — a black banner on a crooked pole, a white crow mark, a skull on top
pole((0, 0, 0), (0.08, 0, 2.2), 0.04, 'wood2', 6); ball(0.08, 0.08, 0, 2.27, 'marble', 1, (1, 1, 1.1))
pole((0.06, 0, 2.1), (0.62, 0, 2.08), 0.02, 'wood2', 5)
poly([(0.08, 0, 2.06), (0.6, 0, 2.04), (0.6, 0, 1.25), (0.45, 0, 1.4), (0.34, 0, 1.2), (0.22, 0, 1.4), (0.08, 0, 1.25)], [(0, 1, 2, 3, 4, 5, 6)], 'blackCloth', 0.02)
prism([(0.2, 1.75), (0.34, 1.82), (0.48, 1.75), (0.34, 1.62)], 0.035, -0.012, 'marble')
for k in range(5): rock(math.cos(k * 1.25) * 0.16, math.sin(k * 1.25) * 0.16, 0.05, 0.08, 'rock', k + 101, (1, 1, 0.7))
finish('crowBanner')
# stumpAxe — a chopping stump, an axe bitten into it, split logs
cyl(0.3, 0.42, 0, 0, 0.21, 'bark', 10); cyl(0.27, 0.02, 0, 0, 0.43, 'woodL', 10)
beam((0.05, 0, 0.42), (0.35, 0.05, 0.85), 0.04, 'wood'); box(0.18, 0.04, 0.12, 0.02, 0, 0.45, 'ironL', 0.01, (0, 0.6, 0))
for k in range(3): box(0.12, 0.12, 0.42, 0.45 + k * 0.05, -0.3 + k * 0.17, 0.06, 'woodL', 0.02, (0, math.pi / 2, J(0.4)))
finish('stumpAxe')
export()
