# -*- coding: utf-8 -*-
# 범용 모션 가공: 플러드필 배경제거 → 세로투영 분할 → 발바닥 정렬 균일 셀 스트립 → 256 높이 + base64
# 사용: python proc_motion.py <입력png> <출력태그> [기대프레임수]
import base64, sys
from PIL import Image
from collections import deque

src = sys.argv[1]
tag = sys.argv[2]
expect = int(sys.argv[3]) if len(sys.argv) > 3 else 3

im = Image.open(src).convert("RGBA")
w, h = im.size
px = im.load()

def is_bg(r, g, b):
    return r > 225 and g > 225 and b > 225

visited = [[False] * w for _ in range(h)]
dq = deque()
for x in range(w):
    for y in (0, h - 1):
        r, g, b, a = px[x, y]
        if is_bg(r, g, b): dq.append((x, y))
for y in range(h):
    for x in (0, w - 1):
        r, g, b, a = px[x, y]
        if is_bg(r, g, b): dq.append((x, y))
while dq:
    x, y = dq.popleft()
    if not (0 <= x < w and 0 <= y < h) or visited[y][x]: continue
    visited[y][x] = True
    r, g, b, a = px[x, y]
    if not is_bg(r, g, b): continue
    px[x, y] = (0, 0, 0, 0)
    dq.extend(((x+1,y),(x-1,y),(x,y+1),(x,y-1)))

colsum = [0] * w
for x in range(w):
    for y in range(h):
        if px[x, y][3] > 0: colsum[x] += 1
segs = []
in_seg = False
for x in range(w):
    if colsum[x] > 2 and not in_seg:
        start = x; in_seg = True
    elif colsum[x] <= 2 and in_seg:
        if x - start > 30: segs.append((start, x))
        in_seg = False
if in_seg: segs.append((start, w))
print("segments:", len(segs), segs)
if len(segs) != expect:
    print("WARN: expected", expect, "got", len(segs))
    sys.exit(1)

frames = []
for x0, x1 in segs:
    col_nonempty = [y for y in range(h) for x in range(x0, x1) if px[x, y][3] > 0]
    y0, y1 = min(col_nonempty), max(col_nonempty)
    row_nonempty = [x for x in range(x0, x1) for y in range(y0, y1+1) if px[x, y][3] > 0]
    x0c, x1c = min(row_nonempty), max(row_nonempty)
    frames.append(im.crop((x0c, y0, x1c + 1, y1 + 1)))

cw = max(f.width for f in frames) + 4
ch = max(f.height for f in frames) + 2
strip = Image.new("RGBA", (cw * len(frames), ch), (0, 0, 0, 0))
for i, f in enumerate(frames):
    strip.paste(f, (i * cw + (cw - f.width) // 2, ch - f.height), f)

scale = 256 / ch
nw = round(strip.width * scale)
strip = strip.resize((nw, 256), Image.LANCZOS)
out = r"C:\Work\VoiceSoccer\assets\%s_strip.png" % tag
strip.save(out)
b = base64.b64encode(open(out, "rb").read()).decode()
open(r"C:\Work\VoiceSoccer\assets\%s_b64.txt" % tag, "w", newline="").write(b)
print("strip:", strip.size, "cell w:", nw // len(frames), "b64:", len(b))
