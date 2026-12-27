# Re-pixelate a Nano Banana sprite sheet into crisp uniform pixel art.
# 1. chroma-key magenta (noise tolerant)  2. segment sprites  3. shared palette
# 4. majority-vote re-pixelation onto integer grid  5. export sheet + frames
import sys, os
import numpy as np
from PIL import Image

def key_magenta(a, tol=90):
    """binary mask: True = sprite pixel"""
    return alpha_magenta(a) > 0.5

def alpha_magenta(a):
    """fractional alpha 0..1: distance from magenta in normalized chroma space"""
    r, g, b = a[:,:,0].astype(float)/255, a[:,:,1].astype(float)/255, a[:,:,2].astype(float)/255
    # magenta-ness: how much red+blue dominate green
    magness = np.clip((r + b)/2 - g, 0, 1) * np.clip(np.minimum(r, b)*1.5, 0, 1)
    # fully magenta ~1 -> alpha 0; sprite colors ~0 -> alpha 1
    alpha = 1 - np.clip(magness * 2.2, 0, 1)
    return alpha

def segment(mask, min_area=200):
    """find sprite bounding boxes via row bands then column profiles"""
    rows = mask.sum(axis=1)
    bands = []
    inb = False
    for y, v in enumerate(rows):
        if v > 2 and not inb: start = y; inb = True
        elif v <= 2 and inb:
            if y - start > 20: bands.append((start, y))
            inb = False
    if inb: bands.append((start, len(rows)))
    boxes = []
    for y0, y1 in bands:
        sub = mask[y0:y1]
        cols = sub.sum(axis=0)
        spans = []
        inc = False
        for x, v in enumerate(cols):
            if v > 0 and not inc: sx = x; inc = True
            elif v == 0 and inc:
                if x - sx > 15: spans.append((sx, x))
                inc = False
        if inc: spans.append((sx, len(cols)))
        # merge spans separated by tiny gaps (inside one sprite)
        merged = []
        for sx, ex in spans:
            if merged and sx - merged[-1][1] < 12:
                merged[-1] = (merged[-1][0], ex)
            else:
                merged.append((sx, ex))
        for sx, ex in merged:
            subm = mask[y0:y1, sx:ex]
            area = int(subm.sum())
            if area >= min_area:
                ys, xs = np.where(subm)
                boxes.append((sx+int(xs.min()), y0+int(ys.min()), sx+int(xs.max())+1, y0+int(ys.max())+1))
    return boxes

def main(inp, outdir, target_h=48, ncolors=32):
    im = Image.open(inp).convert('RGB')
    a = np.array(im)
    alpha = alpha_magenta(a)
    mask = alpha > 0.4
    boxes = segment(mask)
    print('sprites found:', len(boxes))
    if not boxes: sys.exit(1)
    hs = [b[3]-b[1] for b in boxes]
    print('heights:', hs)

    # global palette from all sprite pixels (median-cut via PIL)
    sprite_px = []
    for x0,y0,x1,y1 in boxes:
        reg = a[y0:y1, x0:x1][mask[y0:y1, x0:x1]]
        sprite_px.append(reg)
    allpx = np.concatenate(sprite_px)
    tmp = Image.fromarray(allpx.reshape(1, -1, 3).astype(np.uint8), 'RGB')
    q = tmp.quantize(colors=ncolors, method=Image.MEDIANCUT)
    pal = np.array(q.getpalette()[:ncolors*3]).reshape(-1,3)
    print('palette colors:', len(pal))

    os.makedirs(outdir, exist_ok=True)
    frames = []
    for i, (x0,y0,x1,y1) in enumerate(boxes):
        reg = a[y0:y1, x0:x1].astype(float)
        m = mask[y0:y1, x0:x1]
        am = alpha[y0:y1, x0:x1]
        h, w = m.shape
        # estimate art pixel size: source pixels per cell
        scale = h / target_h
        cw = max(1, int(round(w / scale)))
        out = np.zeros((target_h, cw, 4), dtype=np.uint8)
        for cy in range(target_h):
            for cx in range(cw):
                sy0, sy1 = int(cy*scale), max(int((cy+1)*scale), int(cy*scale)+1)
                sx0, sx1 = int(cx*scale), max(int((cx+1)*scale), int(cx*scale)+1)
                cella = am[sy0:sy1, sx0:sx1]
                cov = float((cella > 0.4).mean())
                if cov < 0.5:
                    continue  # mostly background -> transparent
                cellm = cella > 0.4
                px = reg[sy0:sy1, sx0:sx1][cellm]
                if len(px) < 2: continue
                # center-weighted: cell-center source pixels represent the cell best
                hh, ww = cellm.shape
                yy, xx = np.mgrid[0:hh, 0:ww]
                dist2 = ((yy - (hh-1)/2) / max(hh/2, 1))**2 + ((xx - (ww-1)/2) / max(ww/2, 1))**2
                wall = 1 - np.clip(dist2, 0, 1) * 0.8
                wsel = wall[cellm].copy()
                # magenta-family fringe pixels vote zero
                fringe = (px[:,0] > px[:,1]*1.5) & (px[:,2] > px[:,1]*1.5) & (px[:,2] > px[:,0]*0.8) & (px[:,1] < 120)
                wsel[fringe] = 0
                tot = wsel.sum()
                if tot < 0.5: continue
                mean = (px * wsel[:,None]).sum(axis=0) / tot
                dd = ((pal - mean)**2).sum(axis=1)
                c = pal[int(dd.argmin())]
                out[cy, cx, :3] = c
                out[cy, cx, 3] = 255
        fimg = Image.fromarray(out, 'RGBA')
        frames.append(fimg)
        fimg.save(os.path.join(outdir, 'frame%d.png' % i))
    # contact sheet: grid 5 per row, upscale x6 for viewing
    cols = 5
    rowsn = (len(frames)+cols-1)//cols
    cwmax = max(f.width for f in frames)
    S = 6
    sheet = Image.new('RGBA', (cols*cwmax*S, rowsn*target_h*S), (0,0,0,0))
    for i, f in enumerate(frames):
        big = f.resize((f.width*S, f.height*S), Image.NEAREST)
        sheet.paste(big, ((i%cols)*cwmax*S, (i//cols)*target_h*S), big)
    sheet.save(os.path.join(outdir, 'sheet.png'))
    print('saved sheet +', len(frames), 'frames to', outdir)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv)>3 else 48)
