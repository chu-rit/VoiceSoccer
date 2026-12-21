# -*- coding: utf-8 -*-
# 대기모션 단일 프레임 가공: 흰 배경 제거 + 헤일로 침식 + 크롭 → 높이 128
import base64
from PIL import Image

im = Image.open(r"C:\Work\VoiceSoccer\assets\idle1_src.png").convert("RGBA")
w, h = im.size
px = im.load()
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        if r > 232 and g > 232 and b > 232:
            px[x, y] = (0, 0, 0, 0)
# 헤일로 침식
for _ in range(2):
    kill = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0: continue
            if r > 180 and g > 180 and b > 180:
                for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                    nx, ny = x+dx, y+dy
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 0:
                        kill.append((x, y)); break
    for x, y in kill: px[x, y] = (0, 0, 0, 0)
bbox = im.getbbox()
im = im.crop(bbox)
nw = max(1, round(im.width * 256 / im.height))
im = im.resize((nw, 256), Image.LANCZOS)
im.save(r"C:\Work\VoiceSoccer\assets\idle1.png")
b = base64.b64encode(open(r"C:\Work\VoiceSoccer\assets\idle1.png", "rb").read()).decode()
open(r"C:\Work\VoiceSoccer\assets\idle1_b64.txt", "w", newline="").write(b)
print("size:", im.size, "b64:", len(b))
