"""Deterministic pixel-art reduction: any Gemini drawing -> exact H-cell sprite on a fixed palette.
No averaging (no in-between colors): source pixels snap to the palette, each target cell takes the weighted
mode, then lone pixels are cleaned and the silhouette gets a 1-cell outline.
usage: snapgrid.py <image> <spec.json> <palette_src_dir> <out_dir> [--H 48]"""
import sys, json, glob, numpy as np
from PIL import Image

def load_palette(d):
    cols = set()
    for f in glob.glob(f"{d}/f0*.png"):
        a = np.array(Image.open(f).convert('RGBA')).reshape(-1, 4)
        cols |= {tuple(int(v) for v in c[:3]) for c in a if c[3] > 0}
    pal = np.array(sorted(cols, key=lambda c: sum(c)), int)
    return pal

def snap(rgb, pal):
    d = ((rgb[:, :, None, :].astype(int) - pal[None, None]) ** 2).sum(3)
    return d.argmin(2)

def background(rgb):
    a = rgb.astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (np.abs(a - [255, 0, 255]).sum(2) < 150) | ((r > 150) & (b > 150) & (g < 0.6 * np.minimum(r, b)))   # magenta + magenta fringe

def reduce_frame(rgb, pal, s):
    """s: source px per target cell, shared by every frame of the image so poses keep one scale; feet anchor the grid."""
    from scipy import ndimage
    pad = int(2 * s) + 2                                 # cells at the edge may reach past the crop
    rgb = np.pad(rgb, ((pad, pad), (pad, pad), (0, 0)), constant_values=0); rgb[:pad] = rgb[-pad:] = rgb[:, :pad] = rgb[:, -pad:] = [255, 0, 255]
    bg = background(rgb)
    ys, xs = np.where(~bg)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    H = int(round((y1 - y0) / s)); y0 = y1 - H * s
    Wc = int(round((x1 - x0) / s))
    idx = snap(rgb, pal)
    # small dark features (eyes, brows, mouth) are about one cell: split over 4 cells they lose every vote, and a partial
    # win smears them into the hair. Take them out of the vote and place each by its own centre and size afterwards.
    lab, _ = ndimage.label(DARK[idx].astype(bool) & ~bg)
    feats, fmask = [], np.zeros(bg.shape, bool)
    for k, sl in enumerate(ndimage.find_objects(lab), 1):
        hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        comp = lab[sl] == k
        if hh > 2.6 * s or ww > 2.6 * s or comp.sum() < 0.12 * s * s:
            continue                                    # outlines / hair masses / specks stay in the vote
        cy, cx = ndimage.center_of_mass(comp)
        # a skin gap right above it in the source (eye under the bangs) must survive as one skin cell
        gx = sl[1].start + int(cx); gy = sl[0].start
        above = idx[max(0, gy - int(0.7 * s)):gy, gx]
        gap = len(above) > 0 and not DARK[above[-2:]].any() if len(above) >= 2 else False
        feats.append(((sl[0].start + cy - y0) / s, (sl[1].start + cx - x0) / s, max(1, round(hh / s)), max(1, round(ww / s)),
                      np.bincount(idx[sl][comp]).argmax(), gap))
        fmask[sl] |= comp
    out = np.full((H, Wc), -1, int)
    for j in range(H):
        for i in range(Wc):
            ya, yb = y0 + j * s, y0 + (j + 1) * s
            xa, xb = x0 + i * s, x0 + (i + 1) * s
            Y0, Y1, X0, X1 = int(ya), int(np.ceil(yb)), int(xa), int(np.ceil(xb))
            yy, xx = np.mgrid[Y0:Y1, X0:X1]
            cy, cx = (ya + yb) / 2 - 0.5, (xa + xb) / 2 - 0.5
            w = np.exp(-(((yy - cy) / (0.45 * s)) ** 2 + ((xx - cx) / (0.45 * s)) ** 2))   # centre-weighted vote
            m = bg[Y0:Y1, X0:X1]
            if (w * m).sum() > 0.5 * w.sum():
                continue
            keep = ~m & ~fmask[Y0:Y1, X0:X1]
            if not keep.any():
                keep = ~m
            votes = np.bincount(idx[Y0:Y1, X0:X1][keep], weights=w[keep], minlength=len(pal))
            dv = votes * DARK
            # thin dark lines (outline) are narrower than a cell: they win from DARK_SHARE of the vote
            out[j, i] = dv.argmax() if dv.sum() >= DARK_SHARE * votes.sum() else votes.argmax()
    for ty, tx, nh, nw, colr, gap in feats:
        jy, ix = int(ty - nh / 2 + 0.5), int(tx - nw / 2 + 0.5)
        if gap and jy >= 1:
            for ii in range(ix, ix + nw):
                if 0 <= ii < Wc and out[jy - 1, ii] >= 0 and DARK[out[jy - 1, ii]]:
                    nb = [out[jy + d, ii + e] for d in (0, 1, 2) for e in (-1, 0, 1)
                          if 0 <= jy + d < H and 0 <= ii + e < Wc and out[jy + d, ii + e] >= 0 and not DARK[out[jy + d, ii + e]]]
                    if nb: out[jy - 1, ii] = max(set(nb), key=nb.count)
        for jj in range(jy, jy + nh):
            for ii in range(ix, ix + nw):
                if 0 <= jj < H and 0 <= ii < Wc and out[jj, ii] >= 0:
                    out[jj, ii] = colr
    return out

def cleanup(o, pal):
    lum = pal.sum(1)
    dark = lum <= np.sort(lum)[2]                       # the darkest palette entries: outline / eyes, never removed
    H, W = o.shape
    res = o.copy()
    for j in range(H):
        for i in range(W):
            c = o[j, i]
            if c < 0 or dark[c]:
                continue
            n4 = [o[y, x] for y, x in ((j-1, i), (j+1, i), (j, i-1), (j, i+1)) if 0 <= y < H and 0 <= x < W]
            if c not in n4:                             # lone pixel: take the most common 8-neighbour color
                n8 = [o[y, x] for y in range(j-1, j+2) for x in range(i-1, i+2)
                      if (y, x) != (j, i) and 0 <= y < H and 0 <= x < W and o[y, x] >= 0]
                if n8:
                    res[j, i] = max(set(n8), key=n8.count)
    # 1-cell outline: opaque cells touching the background take the outline color unless already dark
    outline = int(np.argmin(lum))
    o = res.copy()
    for j in range(H):
        for i in range(W):
            if res[j, i] < 0 or dark[res[j, i]]:
                continue
            if any(not (0 <= y < H and 0 <= x < W) or res[y, x] < 0 for y, x in ((j-1, i), (j+1, i), (j, i-1), (j, i+1))):
                o[j, i] = outline
    return o

def to_img(o, pal):
    img = np.zeros(o.shape + (4,), np.uint8)
    m = o >= 0
    img[m, :3] = pal[o[m]]; img[m, 3] = 255
    return Image.fromarray(img)

if __name__ == '__main__':
    image, spec_f, pal_dir, out = sys.argv[1:5]
    H = int(sys.argv[sys.argv.index('--H') + 1]) if '--H' in sys.argv else 48
    spec = json.load(open(spec_f))
    rgb = np.array(Image.open(image).convert('RGB'))
    cpx = rgb.shape[0] / spec['cells'][1]
    pal = load_palette(pal_dir)
    lum = pal.sum(1)
    DARK = (lum <= np.sort(lum)[2]).astype(float)
    DARK_SHARE = 0.45
    print(f"palette {len(pal)} colors; result cell {cpx:g}px")
    crops = [rgb[int(fy0 * cpx):int(fy1 * cpx), int(fx0 * cpx):int(fx1 * cpx)] for fx0, fy0, fx1, fy1 in spec['frames']]
    hs = []
    for c in crops:
        ys = np.where(~background(c))[0]
        hs.append(ys.max() + 1 - ys.min() if len(ys) else 0)
    sc = np.median([h for h in hs if h]) / H
    print(f"frame heights (src px) {hs} -> {sc:.2f} px per cell")
    for k, crop in enumerate(crops):
        if not hs[k]:
            continue
        o = cleanup(reduce_frame(crop, pal, sc), pal)
        to_img(o, pal).save(f"{out}/f{k:02d}.png")
        print(f"frame {k}: {o.shape[1]}x{o.shape[0]}")
