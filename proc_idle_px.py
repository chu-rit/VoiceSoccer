# -*- coding: utf-8 -*-
# 픽셀아트 양자화 버전: 32px 네이티브 + 팔레트 양자화 + 하드 알파 — 게임 내 다른 도트와 같은 규격
import base64
from PIL import Image

src = Image.open(r"C:\Work\VoiceSoccer\assets\idle1.png").convert("RGBA")  # 이미 배경제거·크롭된 256버전
nw = max(1, round(src.width * 32 / src.height))
small = src.resize((nw, 32), Image.LANCZOS)

# 알파 하드화 (반투명 프린지 제거 — 도트는 뚜렷한 외곽)
px = small.load()
for y in range(small.height):
    for x in range(small.width):
        r, g, b, a = px[x, y]
        px[x, y] = (r, g, b, 255 if a >= 110 else 0)

# RGB 팔레트 양자화 (안티앨리어싱 그라데이션 제거 → 평탄한 클러스터)
rgb = Image.new("RGB", small.size)
rgb.paste(small, (0, 0), small)
q = rgb.quantize(colors=24, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")

out = Image.new("RGBA", small.size)
out.paste(q, (0, 0))
op, sp, qp = out.load(), small.load(), q.load()
for y in range(small.height):
    for x in range(small.width):
        a = sp[x, y][3]
        if a == 0:
            op[x, y] = (0, 0, 0, 0)
        else:
            r, g, b = qp[x, y]
            op[x, y] = (r, g, b, 255)

out.save(r"C:\Work\VoiceSoccer\assets\idle1px.png")
b = base64.b64encode(open(r"C:\Work\VoiceSoccer\assets\idle1px.png", "rb").read()).decode()
open(r"C:\Work\VoiceSoccer\assets\idle1px_b64.txt", "w", newline="").write(b)
print("size:", out.size, "b64:", len(b))
