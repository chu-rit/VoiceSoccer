# -*- coding: utf-8 -*-
# v3: 플러드필 배경 제거(마젠타+초록 계열) + 1px 침식 + 고립섬 제거
import base64
from collections import deque
from PIL import Image

SRC = r"C:\Work\VoiceSoccer\assets\slide_raw_seed2002.png"
OUTW = 72

def is_bg(r, g, b):
    if r > 120 and b > 100 and g < 140 and (r - g) > 40: return True   # 마젠타 계열
    if g > 90 and g > r + 25 and g > b + 25: return True               # 잔디 초록
    return False

def floodfill_bg(im):
    im = im.convert("RGBA")
    w, h = im.size
    px = im.load()
    bg = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if is_bg(r, g, b) and not bg[y][x]: bg[y][x] = True; q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, a = px[x, y]
            if is_bg(r, g, b) and not bg[y][x]: bg[y][x] = True; q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not bg[ny][nx]:
                r, g, b, a = px[nx, ny]
                # 배경색과 유사하거나, 배경에 가까운 반투명 블렌드 픽셀
                if is_bg(r, g, b):
                    bg[ny][nx] = True; q.append((nx, ny))
    for y in range(h):
        for x in range(w):
            if bg[y][x]: px[x, y] = (0, 0, 0, 0)
    return im

def erode_and_clean(im):
    w, h = im.size
    px = im.load()
    # 고립 섬 제거 (주변 8방향 중 불투명 3개 이하면 삭제)
    kill = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0: continue
            nb = 0
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 0: nb += 1
            if nb <= 3: kill.append((x, y))
    for x, y in kill: px[x, y] = (0, 0, 0, 0)
    # 마젠타 잔여 틴트 제거: 불투명인데 마젠타 성분 강한 픽셀
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 150 and b > 120 and g < 130 and (r - g) > 50:
                px[x, y] = (0, 0, 0, 0)
    return im

def autocrop(im):
    bbox = im.getbbox()
    return im.crop(bbox) if bbox else im

def blue_to_red(im):
    im = im.copy()
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and b > 100 and b > r + 30:
                v = b / 255.0
                px[x, y] = (min(255, int(224 * v * 1.1)), int(51 * v + 15), int(43 * v + 12), a)
    return im

im = Image.open(SRC)
im = floodfill_bg(im)
im = erode_and_clean(im)
im = im.transpose(Image.FLIP_LEFT_RIGHT)
im = autocrop(im)
w, h = im.size
outh = max(1, round(h * OUTW / w))
small = im.resize((OUTW, outh), Image.NEAREST)
small.save(r"C:\Work\VoiceSoccer\assets\slide_blue.png")
blue_to_red(small).save(r"C:\Work\VoiceSoccer\assets\slide_red.png")

def b64(path): return base64.b64encode(open(path, "rb").read()).decode()
with open(r"C:\Work\VoiceSoccer\assets\slide_b64.txt", "w", newline="") as out:
    out.write("B:" + b64(r"C:\Work\VoiceSoccer\assets\slide_blue.png") + "\n")
    out.write("R:" + b64(r"C:\Work\VoiceSoccer\assets\slide_red.png") + "\n")
# 프리뷰
z = 6
sheet = Image.new("RGBA", (OUTW * z * 2 + 30, outh * z + 20), (42, 107, 42, 255))
sheet.paste(small.resize((OUTW * z, outh * z), Image.NEAREST), (5, 10))
sheet.paste(blue_to_red(small).resize((OUTW * z, outh * z), Image.NEAREST), (OUTW * z + 25, 10))
sheet.convert("RGB").save(r"C:\Work\VoiceSoccer\assets\slide_final_preview.png")
print("done", OUTW, outh)
