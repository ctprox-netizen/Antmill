# 4장 왕궁 결전(throne.glb) 12종. 앞 = -Y(게임 +z). 큰 문(greatDoors)만 문짝이 X를 본다(옆벽에 yaw 0/π로, 정면 벽엔 π/2로 놓임): 앞 = +X.
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
ST = ('stone2', 'stone', 'rock2')
def candle(x, y, z, h=0.12): cyl(0.025, h, x, y, z + h / 2, 'candle', 6); ball(0.018, x, y, z + h + 0.02, 'ember', 0, (1, 1, 1.6))
def steps(w, d, n, rise, x=0.0, y=0.0, z=0.0, m='stone2', carpet=None):
    for k in range(n):
        box(w - k * 0.25, d - k * d / n, rise, x, y + k * d / n / 2, z + rise * (k + 0.5), m, 0.01)
    if carpet:
        for k in range(n): box(carpet, d / n + 0.01, 0.012, x, y - d / 2 + d / n * (k + 0.5), z + rise * (k + 1) + 0.006, 'red')
def throne_chair(x, y, z, broken=False):
    box(0.9, 0.75, 0.42, x, y, z + 0.21, 'stone', 0.02)  # 좌대
    box(0.95, 0.8, 0.06, x, y, z + 0.45, 'gold', 0.01)
    box(0.7, 0.6, 0.08, x, y - 0.03, z + 0.52, 'red', 0.03)  # 방석
    back = box(0.9, 0.16, 1.35, x, y + 0.32, z + 1.1, 'stone2', 0.02)
    box(0.62, 0.05, 1.05, x, y + 0.23, z + 1.05, 'red', 0.01)
    for s in (-1, 1):
        box(0.14, 0.7, 0.32, x + s * 0.4, y, z + 0.66, 'stone2', 0.02); box(0.16, 0.72, 0.05, x + s * 0.4, y, z + 0.83, 'gold', 0.005)
        if not (broken and s > 0):
            cyl(0.06, 0.35, x + s * 0.42, y + 0.32, z + 1.95, 'gold', 6, r2=0.0)
    if not broken:
        cyl(0.08, 0.3, x, y + 0.32, z + 1.92, 'gold', 6, r2=0.0)
        prism([(x - 0.45, z + 1.78), (x + 0.45, z + 1.78), (x, z + 2.05)], 0.16, y + 0.32, 'stone2')
    else:
        prism([(x - 0.45, z + 1.78), (x + 0.1, z + 1.78), (x - 0.1, z + 1.95)], 0.16, y + 0.32, 'stone2')
        for k in range(4): rock(x + 0.5 + J(0.3), y + J(0.4), z + 0.05, random.uniform(0.06, 0.12), 'stone2', k + 90, (1.2, 1, 0.7))
    return back

# brokenThrone 1.09:1:.85 — 무너진 옥좌: 금 간 좌대와 계단, 부서진 등받이, 찢긴 카펫, 쓰러진 촛대
steps(2.6, 2.0, 3, 0.15, 0, 0.0, 0, 'stone2')
throne_chair(0, 0.35, 0.45, True)
poly([(-0.35, -1.0, 0.46), (0.35, -1.0, 0.46), (0.42, -1.6, 0.01), (0.1, -1.75, 0.01), (-0.38, -1.6, 0.01)], [(0, 1, 2, 3, 4)], 'red', 0.012)
for k in range(3): box(0.6, 0.02, 0.02, 0, -1.0 + k * 0.34, 0.47 - k * 0.15, 'gold')
beam((1.0, -0.4, 0.05), (1.45, -1.1, 0.12), 0.04, 'gold'); cyl(0.09, 0.03, 1.45, -1.1, 0.06, 'gold', 8)
beam((-1.25, -0.6, 0.0), (-1.25, -0.6, 1.0), 0.04, 'gold'); cyl(0.12, 0.04, -1.25, -0.6, 0.02, 'gold', 8); candle(-1.25, -0.6, 1.0)
finish('brokenThrone')
# balustrade 1.69:1:.44 — 돌 난간: 받침, 병 모양 동자 다섯, 손잡이돌
box(1.8, 0.46, 0.14, 0, 0, 0.07, 'stone2', 0.01)
for k in range(6):
    x = -0.75 + k * 0.3
    cyl(0.08, 0.06, x, 0, 0.17, 'stone', 8); ball(0.11, x, 0, 0.34, 'stone', 1, (1, 1, 1.25)); cyl(0.045, 0.32, x, 0, 0.6, 'stone', 8); cyl(0.08, 0.05, x, 0, 0.76, 'stone', 8)
for s in (-1, 1): box(0.26, 0.4, 0.86, s * 0.85, 0, 0.43, 'stone2', 0.015)
box(1.86, 0.4, 0.12, 0, 0, 0.84, 'stoneL', 0.015)
finish('balustrade')
# fallenChandelier 1.18:1:1.06 — 떨어진 샹들리에: 바닥돌 깨지고, 휜 쇠 고리, 쓰러진 초, 끊긴 사슬
for k in range(8): box(0.6, 0.6, 0.06, -0.9 + (k % 3) * 0.62 + J(0.04), -0.6 + (k // 3) * 0.62 + J(0.04), 0.03, random.choice(['stone2', 'stone', 'rock2']), 0.01, (J(0.1), J(0.1), J(0.2)))
torus(0.65, 0.04, 0, 0, 0.18, 'iron', (0.25, 0.1, 0), 20, 5); torus(0.4, 0.035, 0.05, 0.05, 0.3, 'iron', (0.35, -0.2, 0), 16, 5)
for k in range(8):
    a = k / 8 * math.tau; x, y = math.cos(a) * 0.65, math.sin(a) * 0.65; z = 0.18 + math.sin(a) * 0.15
    if k % 3 == 0: beam((x, y, z), (x + math.cos(a) * 0.25, y + math.sin(a) * 0.25, 0.04), 0.04, 'candle')
    else: cyl(0.05, 0.03, x, y, z + 0.02, 'iron', 8); candle(x, y, z + 0.03, 0.14)
for k in range(6): beam((0.05, 0.05, 0.3), (math.cos(k) * 0.62, math.sin(k) * 0.62, 0.18 + math.sin(k) * 0.12), 0.025, 'iron')
for k in range(7): torus(0.05, 0.012, 0.05 + k * 0.09, 0.08 + k * 0.05, 0.4 + k * 0.06, 'iron', ((k % 2) * 1.57, 0, 0.5), 8, 4)
finish('fallenChandelier')
# wallBallista 1.81:1:1.87 — 성벽 노포: 돌 받침 판 위 회전대, 큰 활과 몸대(앞 -Y로 쏨)
steps(1.9, 1.9, 1, 0.14, 0, 0, 0, 'stone2')
for k in range(9): box(0.6, 0.6, 0.02, -0.62 + (k % 3) * 0.62, -0.62 + (k // 3) * 0.62, 0.15, random.choice(['stone', 'stoneL']), 0.005)
cyl(0.3, 0.12, 0, 0, 0.22, 'wood2', 12); box(0.26, 0.26, 0.4, 0, 0, 0.48, 'wood2', 0.01)
box(0.16, 1.6, 0.12, 0, -0.1, 0.72, 'wood', 0.01)
box(0.36, 0.2, 0.22, 0, -0.65, 0.74, 'wood2', 0.01)
for s in (-1, 1):
    beam((s * 0.15, -0.66, 0.76), (s * 0.6, -0.55, 0.82), 0.07, 'wood'); beam((s * 0.6, -0.55, 0.82), (s * 0.9, -0.3, 0.82), 0.05, 'wood')
    pole((s * 0.9, -0.3, 0.82), (0, 0.45, 0.78), 0.01, 'rope', 4)
    cyl(0.08, 0.06, s * 0.1, 0.55, 0.72, 'iron', 8, (0, math.pi / 2, 0))
beam((0, 0.6, 0.72), (0, 0.8, 0.72), 0.05, 'wood2')
pole((0, 0.5, 0.8), (0, -0.92, 0.8), 0.025, 'woodL', 6); cyl(0.05, 0.14, 0, -0.98, 0.8, 'ironL', 6, (math.pi / 2, 0, 0), r2=0.0)
finish('wallBallista')
# altar .70:1:.84 — 제단(화로 받침): 돌 단, 문장 새긴 앞면, 위 쇠 그릇에 불
steps(1.0, 1.2, 1, 0.15, 0, 0, 0, 'stone2')
box(0.72, 0.85, 0.85, 0, 0, 0.57, 'stone', 0.02); box(0.8, 0.92, 0.08, 0, 0, 1.03, 'stoneL', 0.01)
box(0.3, 0.03, 0.34, 0, -0.44, 0.6, 'gold', 0.01); box(0.16, 0.035, 0.16, 0, -0.45, 0.62, 'red', 0.005, (0, 0.785, 0))
cyl(0.3, 0.2, 0, 0, 1.17, 'iron', 12, r2=0.36); torus(0.36, 0.03, 0, 0, 1.27, 'ironL', (0, 0, 0), 14, 4)
for k in range(6): ball(0.08, J(0.15), J(0.15), 1.27, 'ember' if k % 2 else 'coal', 1, (1, 1, 0.7))
finish('altar')
# brokenPillar 2.31:1:1.62 — 쓰러진 기둥: 부러진 몸통 둘, 주두, 남은 밑동
cyl(0.32, 0.5, -0.95, 0.15, 0.25, 'stone', 10); cyl(0.4, 0.12, -0.95, 0.15, 0.06, 'stone2', 10)
cyl(0.3, 1.1, -0.1, 0.0, 0.3, 'stone', 10, (0, math.pi / 2, 0.15)); torus(0.31, 0.03, -0.25, 0.02, 0.3, 'gold', (0, math.pi / 2, 0.15), 12, 4)
cyl(0.3, 0.8, 0.9, -0.35, 0.3, 'stone', 10, (0, math.pi / 2, -0.5))
box(0.75, 0.75, 0.3, 1.0, 0.45, 0.15, 'stone2', 0.02, (0, 0, 0.3))
for k in range(8): rock(J(1.2), J(0.6), 0.05, random.uniform(0.06, 0.14), 'stone', k + 50, (1.2, 1, 0.7))
finish('brokenPillar')
# pillar .39:1:.40 — 알현실 기둥: 받침돌, 홈 판 몸통(돌 띠), 금 띠, 주두
box(0.95, 0.95, 0.3, 0, 0, 0.15, 'stone2', 0.02); box(0.82, 0.82, 0.12, 0, 0, 0.36, 'stone', 0.015)
cyl(0.33, 2.0, 0, 0, 1.42, 'stoneL', 12)
for k in range(12): a = k / 12 * math.tau; box(0.05, 0.05, 1.9, math.cos(a) * 0.33, math.sin(a) * 0.33, 1.42, 'stone', 0, (0, 0, a))
for z in (0.7, 2.25): torus(0.35, 0.03, 0, 0, z, 'gold', (0, 0, 0), 14, 4)
cyl(0.33, 0.25, 0, 0, 2.55, 'stone', 12, r2=0.42); box(0.95, 0.95, 0.18, 0, 0, 2.76, 'stone2', 0.02)
finish('pillar')
# throne .96:1:.98 — 옥좌: 세 단 계단에 붉은 카펫, 금 테 돌 옥좌, 양옆 촛대
steps(2.6, 2.4, 3, 0.16, 0, 0.0, 0, 'stone2', carpet=0.8)
throne_chair(0, 0.45, 0.48)
for s in (-1, 1):
    beam((s * 1.05, 0.55, 0.48), (s * 1.05, 0.55, 1.4), 0.04, 'gold'); cyl(0.12, 0.04, s * 1.05, 0.55, 0.5, 'gold', 8)
    for k in (-1, 0, 1): candle(s * 1.05 + k * 0.1, 0.55, 1.4, 0.1)
    box(0.25, 0.02, 0.04, s * 1.05, 0.55, 1.4, 'gold')
finish('throne')
# brazier .51:1:.53 — 큰 화로: 세 다리 쇠 받침, 넓은 그릇, 숯불(불꽃은 게임이 위에 붙인다)
for k in range(3):
    a = k / 3 * math.tau; c, s = math.cos(a), math.sin(a)
    beam((c * 0.1, s * 0.1, 0.85), (c * 0.27, s * 0.27, 0.0), 0.05, 'iron'); box(0.1, 0.1, 0.03, c * 0.27, s * 0.27, 0.015, 'iron', 0.005)
cyl(0.1, 0.85, 0, 0, 0.45, 'iron', 8); torus(0.17, 0.02, 0, 0, 0.35, 'iron', (0, 0, 0), 12, 4)
cyl(0.24, 0.2, 0, 0, 0.95, 'iron', 14, r2=0.33); torus(0.33, 0.03, 0, 0, 1.05, 'ironL', (0, 0, 0), 16, 5)
for k in range(9): ball(0.08, J(0.16), J(0.16), 1.04, 'ember' if k % 2 else 'coal', 1, (1, 1, 0.6))
finish('brazier')
# greatDoors .63:1:.81 — 아치 돌문틀 안 두 짝 나무문(쇠 띠·고리). 문은 Y로 펼쳐지고 앞은 +X
fr = box(0.5, 2.4, 3.0, 0, 0, 1.5, 'stone', 0.02)
cut(fr, prism([(-0.75, -0.1), (0.75, -0.1)] + [(math.cos(math.pi * k / 12) * 0.75, 2.05 + math.sin(math.pi * k / 12) * 0.75) for k in range(13)], 1.0, 0, 'dark'))
for o in parts[-1:]: pass
fr.rotation_euler = (0, 0, 0)
for s in (-1, 1): box(0.12, 0.73, 2.6, 0.0, s * 0.37, 1.3, 'wood2', 0.01)
for o in parts[-2:]: pass
for k in range(9):
    a = math.pi * k / 8; box(0.56, 0.22, 0.2, 0, math.cos(a) * 0.88, 2.05 + math.sin(a) * 0.88, 'stoneL' if k != 4 else 'cap', 0.01, (-(a - math.pi / 2), 0, 0))
for s in (-1, 1):
    for z in (0.5, 1.3, 2.1): box(0.15, 0.7, 0.06, 0.02, s * 0.37, z, 'iron')
    torus(0.07, 0.015, 0.09, s * 0.08, 1.25, 'gold', (0, math.pi / 2, 0), 10, 4)
box(0.7, 2.6, 0.12, 0, 0, 0.06, 'stone2', 0.01)
finish('greatDoors')
# chandelier .66:1:.72 — 샹들리에: 위 사슬, 쇠 고리 두 단, 초 여덟
for k in range(8): torus(0.04, 0.012, 0, 0, 1.6 - k * 0.075, 'iron', ((k % 2) * 1.57, 0, 0), 8, 4)
cyl(0.03, 0.5, 0, 0, 0.75, 'iron', 6); ball(0.07, 0, 0, 0.5, 'iron', 1)
torus(0.42, 0.03, 0, 0, 0.45, 'iron', (0, 0, 0), 20, 4); torus(0.24, 0.025, 0, 0, 0.62, 'iron', (0, 0, 0), 16, 4)
for k in range(8):
    a = k / 8 * math.tau; beam((0, 0, 1.0), (math.cos(a) * 0.42, math.sin(a) * 0.42, 0.45), 0.012, 'iron')
    cyl(0.05, 0.03, math.cos(a) * 0.42, math.sin(a) * 0.42, 0.47, 'iron', 8); candle(math.cos(a) * 0.42, math.sin(a) * 0.42, 0.48, 0.15)
for k in range(4): a = k / 4 * math.tau + 0.4; candle(math.cos(a) * 0.24, math.sin(a) * 0.24, 0.63, 0.12)
finish('chandelier')
# tapestry .27:1:.34 — 걸개 깃발(T자 받침대): 붉은 천에 검은 왕관 문장, 금 술
for k in range(2): beam((-0.3 + k * 0.6, 0.0, 0.02), (0.3 - k * 0.6, 0.0, 0.02), 0.06, 'wood2') if False else None
beam((-0.35, 0, 0.03), (0.35, 0, 0.03), 0.07, 'wood2'); beam((0, -0.4, 0.03), (0, 0.4, 0.03), 0.07, 'wood2')
cyl(0.03, 2.9, 0, 0.05, 1.47, 'wood2', 8); ball(0.05, 0, 0.05, 2.95, 'gold', 1)
beam((-0.4, 0.0, 2.8), (0.4, 0.0, 2.8), 0.04, 'wood')
poly([(-0.36, -0.03, 2.78), (0.36, -0.03, 2.78), (0.36, -0.03, 0.75), (0.0, -0.03, 0.5), (-0.36, -0.03, 0.75)], [(0, 1, 2, 3, 4)], 'red', 0.025)
poly([(-0.36, -0.05, 2.76), (0.36, -0.05, 2.76), (0.36, -0.05, 2.7), (-0.36, -0.05, 2.7)], [(0, 1, 2, 3)], 'gold', 0.01)
poly([(-0.18, -0.055, 1.9), (0.18, -0.055, 1.9), (0.18, -0.055, 2.15), (0.09, -0.055, 2.05), (0.0, -0.055, 2.2), (-0.09, -0.055, 2.05), (-0.18, -0.055, 2.15)], [(0, 1, 2, 3, 4, 5, 6)], 'blackCloth', 0.01)
for s in (-1, 1): pole((s * 0.36, -0.03, 0.75), (s * 0.36, -0.03, 0.62), 0.015, 'gold', 4)
pole((0, -0.03, 0.5), (0, -0.03, 0.36), 0.015, 'gold', 4)
finish('tapestry')
export()
