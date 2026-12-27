# -*- coding: utf-8 -*-
"""Sheet analyzer: detects grid layout, sprite boxes, consistency metrics.
Usage: analyze_sheet.py sheet.png [--rows 4] [--cols 4]
Outputs JSON report + annotated debug image."""
import sys, json
from PIL import Image, ImageDraw
import numpy as np

def load_mask(path):
    im = Image.open(path).convert("RGBA")
    a = np.array(im)
    # foreground = non-white, non-transparent
    rgb = a[:,:,:3].astype(int)
    alpha = a[:,:,3]
    nonwhite = (rgb.sum(axis=2) < 720)  # not near-white
    fg = (alpha > 10) & nonwhite
    return im, fg

def segment(fg):
    """connected components via simple floodfill on downscaled? use scipy-free approach:
    column/row projection profiling to find cells, then bbox per cell."""
    h, w = fg.shape
    colsum = fg.sum(axis=0)
    rowsum = fg.sum(axis=1)
    def runs(proj, min_gap=3, min_val=1):
        active = proj >= min_val
        out = []
        start = None
        gap = 0
        for i, v in enumerate(active):
            if v:
                if start is None: start = i
                gap = 0
            else:
                if start is not None:
                    gap += 1
                    if gap > min_gap:
                        out.append((start, i - gap))
                        start = None
        if start is not None: out.append((start, len(active) - 1))
        return out
    return runs(rowsum), runs(colsum)

def cell_bbox(fg, r0, r1, c0, c1):
    sub = fg[r0:r1+1, c0:c1+1]
    ys, xs = np.nonzero(sub)
    if len(xs) == 0: return None
    return (c0 + xs.min(), r0 + ys.min(), c0 + xs.max(), r0 + ys.max(), len(xs))

def analyze(path, grid_rows=4, grid_cols=4):
    im, fg = load_mask(path)
    W, H = im.size
    rruns, cruns = segment(fg)
    report = {"file": path, "size": [W, H], "row_bands": rruns, "col_bands": cruns}
    # if grid uniform: divide into grid_rows x grid_cols and measure each cell
    cells = []
    cw, ch = W / grid_cols, H / grid_rows
    for ri in range(grid_rows):
        row = []
        for ci in range(grid_cols):
            r0, r1 = int(ri*ch), int((ri+1)*ch)-1
            c0, c1 = int(ci*cw), int((ci+1)*cw)-1
            bb = cell_bbox(fg, r0, r1, c0, c1)
            if bb:
                x0,y0,x1,y1,npx = bb
                row.append({"cell":[ri,ci],"bbox":[x0,y0,x1,y1],"w":x1-x0+1,"h":y1-y0+1,"px":npx,
                            "cx":(x0+x1)/2-cw*(ci+0.5), "cy":(y0+y1)/2-ch*(ri+0.5)})
            else:
                row.append({"cell":[ri,ci],"empty":True})
        cells.append(row)
    report["cells"] = cells
    # metrics: per-row height consistency, size variance across walking cells
    heights = []
    widths = []
    for row in cells:
        hs = [c["h"] for c in row if "h" in c]
        if hs: heights.append(hs)
    report["row_heights"] = heights
    allh = [c["h"] for row in cells for c in row if "h" in c]
    allw = [c["w"] for row in cells for c in row if "w" in c]
    if allh:
        report["h_mean"] = sum(allh)/len(allh)
        report["h_var"] = max(allh)/min(allh) if min(allh)>0 else None
        report["w_mean"] = sum(allw)/len(allw)
    # occupancy per cell count
    occ = sum(1 for row in cells for c in row if "h" in c)
    report["occupied_cells"] = occ
    report["total_cells"] = grid_rows*grid_cols
    # annotated image
    dbg = im.convert("RGB").copy()
    d = ImageDraw.Draw(dbg)
    for row in cells:
        for c in row:
            if "bbox" in c:
                x0,y0,x1,y1 = c["bbox"]
                d.rectangle([x0,y0,x1,y1], outline=(255,0,0), width=2)
    for ri in range(1, grid_rows):
        d.line([(0, ri*ch),(W, ri*ch)], fill=(0,255,0), width=1)
    for ci in range(1, grid_cols):
        d.line([(ci*cw, 0),(ci*cw, H)], fill=(0,255,0), width=1)
    dbgpath = path.rsplit(".",1)[0] + "_debug.png"
    dbg.save(dbgpath)
    report["debug_image"] = dbgpath
    return report

if __name__ == "__main__":
    rep = analyze(sys.argv[1])
    print(json.dumps({k:v for k,v in rep.items() if k not in ("cells","row_bands","col_bands")}, indent=1, default=int))
    # compact cell summary
    for row in rep["cells"]:
        line = []
        for c in row:
            if "empty" in c and c["empty"]: line.append("  EMPTY  ")
            else: line.append("%3dx%-3d" % (c["w"], c["h"]))
        print(" | ".join(line))
