# -*- coding: utf-8 -*-
"""Extract grid cells -> transparent strips per direction -> playback preview assets.
Usage: process_sheet.py assets/gtest_311_768.png out_prefix"""
import sys, os, json
from PIL import Image
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from analyze_sheet import load_mask, cell_bbox

def floodfill_bg(im):
    """remove background by floodfilling from edges over near-white/near-uniform bg"""
    a = np.array(im.convert("RGBA")).copy()
    h, w = a.shape[:2]
    rgb = a[:,:,:3].astype(int)
    white = (rgb.sum(axis=2) >= 690)
    # simple: near-white -> transparent, then fringe erosion later
    a[white, 3] = 0
    return Image.fromarray(a)

def erode_fringe(im, iters=1):
    a = np.array(im)
    for _ in range(iters):
        alpha = a[:,:,3]
        rgb = a[:,:,:3].astype(int)
        bright = (rgb.sum(axis=2) >= 600) & (alpha > 0)
        # bright pixel adjacent to transparent -> remove
        transp = alpha == 0
        for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
            shifted = np.roll(transp, (dy,dx), (0,1))
            kill = bright & shifted
            a[kill, 3] = 0
    return Image.fromarray(a)

def process(path, prefix, grid=4):
    im = Image.open(path).convert("RGBA")
    W, H = im.size
    _, fg = load_mask(path)
    cw, ch = W / grid, H / grid
    outdir = os.path.dirname(os.path.abspath(path))
    names = [["down1","down2","down3","celebrate"],
             ["left1","left2","left3","jumpleft"],
             ["right1","right2","right3","jumpright"],
             ["up1","up2","up3","lying"]]
    meta = {}
    cells = {}
    for ri in range(grid):
        for ci in range(grid):
            r0, r1 = int(ri*ch), int((ri+1)*ch)-1
            c0, c1 = int(ci*cw), int((ci+1)*cw)-1
            bb = cell_bbox(fg, r0, r1, c0, c1)
            if not bb: continue
            x0,y0,x1,y1,_ = bb
            pad = 4
            x0=max(0,x0-pad); y0=max(0,y0-pad); x1=min(W-1,x1+pad); y1=min(H-1,y1+pad)
            crop = im.crop((x0,y0,x1+1,y1+1))
            crop = floodfill_bg(crop)
            crop = erode_fringe(crop, 2)
            nm = names[ri][ci]
            cells[nm] = crop
            meta[nm] = {"bbox":[x0,y0,x1,y1]}
    # build strips for the 4 directions: normalize height to 96px, feet-anchored
    strips = {}
    for d, keys in (("down",["down1","down2","down3"]),
                    ("left",["left1","left2","left3"]),
                    ("right",["right1","right2","right3"]),
                    ("up",["up1","up2","up3"])):
        imgs = [cells[k] for k in keys]
        # normalize: scale each so its visible height = 96, feet aligned bottom
        TH = 96
        scaled = []
        maxw = 0
        for cim in imgs:
            a = np.array(cim)
            alpha = a[:,:,3]
            ys, xs = np.nonzero(alpha > 10)
            if len(ys)==0: continue
            hvis = ys.max()-ys.min()+1
            sc = TH / hvis
            nw = max(1,int(cim.width*sc)); nh = max(1,int(cim.height*sc))
            sim = cim.resize((nw,nh), Image.NEAREST)
            # crop to content
            a2 = np.array(sim); al=a2[:,:,3]
            ys2,xs2 = np.nonzero(al>10)
            sim = sim.crop((xs2.min(), ys2.min(), xs2.max()+1, ys2.max()+1))
            scaled.append(sim)
            maxw = max(maxw, sim.width)
        if not scaled: continue
        strip = Image.new("RGBA", (maxw*len(scaled), TH+8), (0,0,0,0))
        for i, sim in enumerate(scaled):
            strip.paste(sim, (i*maxw + (maxw-sim.width)//2, TH+8 - sim.height), sim)
        sp = os.path.join(outdir, f"{prefix}_{d}_strip.png")
        strip.save(sp)
        strips[d] = sp
    # bonus poses
    for k in ("celebrate","jumpleft","jumpright","lying"):
        if k in cells:
            cells[k].save(os.path.join(outdir, f"{prefix}_{k}.png"))
    print(json.dumps({"strips": strips, "cells": len(cells)}, indent=1))

if __name__ == "__main__":
    process(sys.argv[1], sys.argv[2])
