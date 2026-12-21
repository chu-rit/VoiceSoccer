# -*- coding: utf-8 -*-
# 워크시트 가공: 플러드필 배경제거 → 세로 투영 분할 → 발바닥 정렬 균일 셀 → 256 높이 스트립
import base64
from PIL import Image
from collections import deque

im = Image.open(r"C:\Work\VoiceSoccer\assets\wk2_seed555.png").convert("RGBA")
w, h = im.size
px = im.load()

# 가장자리에서 시작하는 플러드필 — 밝은 배경만 제거 (신발 등 내부 흰색 보호)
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

# 세로 투영으로 스프라이트 분할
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
assert len(segs) == 3, "expected 3 sprites"

# 각 세그먼트 크롭 → 균일 셀 (하단 발바닥 정렬, 수평 중앙)
frames = []
for x0, x1 in segs:
    col_nonempty = [y for y in range(h) for x in range(x0, x1) if px[x, y][3] > 0]
    y0, y1 = min(col_nonempty), max(col_nonempty)
    # x 범위도 실제 내용으로 조정
    row_nonempty = [x for x in range(x0, x1) for y in range(y0, y1+1) if px[x, y][3] > 0]
    x0c, x1c = min(row_nonempty), max(row_nonempty)
    frames.append(im.crop((x0c, y0, x1c + 1, y1 + 1)))
    print("frame", len(frames)-1, "size", (x1c-x0c+1, y1-y0+1))

cw = max(f.width for f in frames) + 4
ch = max(f.height for f in frames) + 2
strip = Image.new("RGBA", (cw * 3, ch), (0, 0, 0, 0))
for i, f in enumerate(frames):
    strip.paste(f, (i * cw + (cw - f.width) // 2, ch - f.height), f)

# 높이 256으로 축소
scale = 256 / ch
nw = round(strip.width * scale)
strip = strip.resize((nw, 256), Image.LANCZOS)
strip.save(r"C:\Work\VoiceSoccer\assets\walk_strip.png")
b = base64.b64encode(open(r"C:\Work\VoiceSoccer\assets\walk_strip.png", "rb").read()).decode()
open(r"C:\Work\VoiceSoccer\assets\walk_b64.txt", "w", newline="").write(b)
print("strip:", strip.size, "cell w:", nw // 3, "b64:", len(b))
