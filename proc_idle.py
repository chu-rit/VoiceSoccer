# -*- coding: utf-8 -*-
# 대기모션 4프레임 가공 v2: 배경 제거 → 분할 → 높이 32 축소 → 발바닥 정렬 스트립
import base64
from PIL import Image

SRC = r"C:\Work\VoiceSoccer\assets\idle_src.png"
TARGET_H = 128

im = Image.open(SRC).convert("RGBA")
w, h = im.size
px = im.load()
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        if r > 232 and g > 232 and b > 232:
            px[x, y] = (0, 0, 0, 0)

# 가장자리 흰 헤일로 제거: 투명 인접 밝은 픽셀 반복 침식
for _ in range(2):
    kill=[]
    for y in range(h):
        for x in range(w):
            r,g,b,a=px[x,y]
            if a==0: continue
            if r>180 and g>180 and b>180:
                for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    nx,ny=x+dx,y+dy
                    if 0<=nx<w and 0<=ny<h and px[nx,ny][3]==0:
                        kill.append((x,y)); break
    for x,y in kill: px[x,y]=(0,0,0,0)

colhas = []
for x in range(w):
    found = False
    for y in range(h):
        if px[x, y][3] > 10: found = True; break
    colhas.append(found)
segs = []
x = 0
while x < w:
    if colhas[x]:
        x0 = x
        while x < w and colhas[x]: x += 1
        segs.append((x0, x))
    else: x += 1
segs = [s for s in segs if s[1] - s[0] > 15]
assert len(segs) == 4, "4프레임 분리 실패: %d개" % len(segs)

frames = []
for x0, x1 in segs:
    y0, y1 = h, 0
    for yy in range(h):
        for xx in range(x0, x1):
            if px[xx, yy][3] > 10:
                y0 = min(y0, yy); y1 = max(y1, yy); break
    fr = im.crop((x0, y0, x1, y1 + 1))
    nw = max(1, round(fr.width * TARGET_H / fr.height))
    fr = fr.resize((nw, TARGET_H), Image.LANCZOS)
    frames.append(fr)

cellw = max(f.width for f in frames)
strip = Image.new("RGBA", (cellw * 4, TARGET_H), (0, 0, 0, 0))
for i, fr in enumerate(frames):
    strip.paste(fr, (i * cellw + (cellw - fr.width) // 2, TARGET_H - fr.height))
strip.save(r"C:\Work\VoiceSoccer\assets\idle_strip.png")
b = base64.b64encode(open(r"C:\Work\VoiceSoccer\assets\idle_strip.png", "rb").read()).decode()
open(r"C:\Work\VoiceSoccer\assets\idle_b64.txt", "w", newline="").write(b)
print("strip:", strip.size, "cellw:", cellw, "b64 len:", len(b))
