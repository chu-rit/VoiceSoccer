"""Read a Gemini pixel-art image on its OWN pixel grid (whatever pitch it chose), losslessly.
usage: native.py <image> [--out dir]"""
import sys, json, numpy as np
from PIL import Image

def edge_profiles(rgb, fg):
    a = rgb.astype(np.int32)
    dx = (np.abs(np.diff(a, axis=1)).sum(2) > 40) & fg[:, 1:] & fg[:, :-1]
    dy = (np.abs(np.diff(a, axis=0)).sum(2) > 40) & fg[1:, :] & fg[:-1, :]
    return dx.sum(0).astype(float), dy.sum(1).astype(float)   # edge count at boundary between i and i+1

def fit_pitch(prof, lo=3.0, hi=12.0):
    """dominant period of the edge profile (comb score over pitch, every phase), largest pitch whose comb holds the edges."""
    n = len(prof); idx = np.arange(n) + 1.0; tot = prof.sum() + 1e-9
    scores = []
    for p in np.arange(lo, hi, 0.01):
        best = 0
        for ph in np.arange(0, p, 0.2):
            d = np.abs(((idx - ph) / p + 0.5) % 1 - 0.5) * p
            best = max(best, prof[d < 0.6].sum() / tot)
        scores.append((p, best))
    sc = np.array(scores)
    top = sc[:, 1].max()
    # a true pitch p also scores well at p/2, p/3: take the LARGEST pitch within 92% of the top score
    good = sc[sc[:, 1] >= 0.92 * top]
    p = good[:, 0].max()
    best = (0, p, 0)
    for ph in np.arange(0, p, 0.05):
        d = np.abs(((idx - ph) / p + 0.5) % 1 - 0.5) * p
        v = prof[d < 0.6].sum() / tot
        if v > best[0]: best = (v, p, ph)
    return best

def _old_fit_pitch(prof, lo=2.5, hi=10.0):
    """best (pitch, phase): boundaries at phase + k*pitch should hold the edge energy."""
    n = len(prof); idx = np.arange(n) + 0.5   # boundary position between pixel i and i+1 = i+1 (use i+0.5 center of diff)
    best = (0, 0, 0)
    tot = prof.sum() + 1e-9
    for p in np.arange(lo, hi, 0.005):
        # distance of each boundary to nearest grid line, in pixels
        for ph in np.arange(0, p, 0.25):
            d = np.abs(((idx + 0.5 - ph) / p + 0.5) % 1 - 0.5) * p
            s = prof[d < 0.5].sum() / tot          # share of edges sitting on a grid line
            s -= 0.5 * (1.0 / p)                    # penalty: smaller pitch catches more by chance (~1/p)
            if s > best[0]: best = (s, p, ph)
    return best

def refine(prof, p0, ph0):
    best = (0, p0, ph0); idx = np.arange(len(prof)) + 1.0; tot = prof.sum() + 1e-9
    for p in np.arange(p0 - 0.02, p0 + 0.02, 0.0005):
        for ph in np.arange(ph0 - 0.3, ph0 + 0.3, 0.02):
            d = np.abs(((idx - ph) / p + 0.5) % 1 - 0.5) * p
            s = prof[d < 0.5].sum() / tot
            if s > best[0]: best = (s, p, ph)
    return best

def main():
    path = sys.argv[1]
    rgb = np.array(Image.open(path).convert('RGB'))
    mag = (np.abs(rgb.astype(int) - [255, 0, 255]).sum(2) < 120)
    fg = ~mag
    px, py = edge_profiles(rgb, fg)
    sx, pxp, phx = fit_pitch(px); sx, pxp, phx = refine(px, pxp, phx)
    sy, pyp, phy = fit_pitch(py); sy, pyp, phy = refine(py, pyp, phy)
    print(f"pitch x {pxp:.4f} (phase {phx:.2f}, edges on grid {sx:.2f})  y {pyp:.4f} (phase {phy:.2f}, edges on grid {sy:.2f})")
    # sample: cell k spans [phase + k*p, phase + (k+1)*p); take the median color of its inner 50%
    H, W = rgb.shape[:2]
    kx0 = int(np.ceil(-phx / pxp)); kx1 = int((W - phx) / pxp)
    ky0 = int(np.ceil(-phy / pyp)); ky1 = int((H - phy) / pyp)
    out = np.zeros((ky1 - ky0, kx1 - kx0, 4), np.uint8); spread = []
    for j, ky in enumerate(range(ky0, ky1)):
        y0 = phy + ky * pyp; ya, yb = int(round(y0 + pyp * 0.25)), int(round(y0 + pyp * 0.75))
        for i, kx in enumerate(range(kx0, kx1)):
            x0 = phx + kx * pxp; xa, xb = int(round(x0 + pxp * 0.25)), int(round(x0 + pxp * 0.75))
            blk = rgb[ya:max(yb, ya + 1), xa:max(xb, xa + 1)].reshape(-1, 3).astype(int)
            m = mag[ya:max(yb, ya + 1), xa:max(xb, xa + 1)].reshape(-1)
            if m.mean() > 0.5: continue
            c = np.median(blk[~m], 0) if (~m).any() else blk.mean(0)
            spread.append(np.abs(blk[~m] - c).sum(1).max() if (~m).any() else 0)
            out[j, i, :3] = c; out[j, i, 3] = 255
    spread = np.array(spread)
    print(f"cells {out.shape[1]}x{out.shape[0]}, opaque {len(spread)}; cell interior max-dev: median {np.median(spread):.0f}, "
          f"cells clean (<60) {np.mean(spread < 60) * 100:.1f}%")
    o = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else 'native'
    Image.fromarray(out).save(f"{o}/native.png")
    json.dump({"pitch": [pxp, pyp], "phase": [phx, phy], "on_grid": [sx, sy]}, open(f"{o}/native.json", "w"))

main()
