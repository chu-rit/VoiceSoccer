# -*- coding: utf-8 -*-
"""Hand-authored soccer player, 24x32, 4dir x 4-frame walk.
Rows auto-pad to 24; visual iteration decides placement."""
import json, os

W, H = 24, 32
PAL = {
 "o": "#20161f", "h": "#181820", "H": "#3f3f55",
 "s": "#f7c282", "S": "#d98a5e", "e": "#262b44",
 "j": "#2f6fd0", "J": "#1c4e9e", "l": "#6aa2f0",
 "p": "#232c4e", "P": "#161c36",
 "k": "#f2f2f2", "K": "#b8b8cc",
 "b": "#2a2a33", "w": "#e8e8f0",
}

def norm(rows):
    out = [r.ljust(W, ".")[:W] for r in rows]
    while len(out) < H: out.append("." * W)
    return out[:H]

def frame(name, dur, rows):
    return {"name": name, "duration_ms": dur, "rows": norm(rows)}

def flip_rows(rows):
    return [r[::-1] for r in norm(rows)]

# ---------------------------------------------------------------
# FRONT head rows 0-11 — shared by all front frames
# ---------------------------------------------------------------
FRONT_HEAD = [
 "........................",
 "........................",
 "........oooooooo........",
 ".......ohhhhhhhhho......",
 "......ohhhhhhhhhhhho....",
 "......ohHhhhhhhhHho....",
 "......ohhhhhhhhhhhho....",
 "......ohhssssssshho.....",
 "......osssssssssso......",
 "......oseessoee so......".replace(" ",""),
 "......osssssssssso......",
 ".......osssssssso.......",
]

# front torso rows 12-18: jersey; arms defined per-frame (rows 13-20)
# torso body block (no arms):
FRONT_TORSO = [
 "......ojjjjjjjjjo.......",  # 12 collar
 ".....ojjjjjjjjjjjo......",  # 13
 ".....ojlljjjjjjJjo......",  # 14 light/shade
 ".....ojlljjjjjjJjo......",  # 15
 ".....ojjljjjjjjJjo......",  # 16
 ".....ojjjjjjjjjJjo......",  # 17
 "......ojjjjjjjjjo.......",  # 18 hem
]
# shorts rows 19-21 shared
FRONT_SHORTS = [
 "......opppppppppo.......",  # 19
 "......opppPPpppppo......",  # 20 wait symmetric — fix visually later
 "......oppPpppppPpo......",  # 21  hmm — actually legs emerge here
]

# --- front leg variants (rows 22-31, 10 rows) ---
# stand/passing: legs together
LEGS_F_PASS = [
 "......okkkkppkkkko......".replace("pp","PP"),  # 22 hmm messy; explicit below
]
# write them explicitly instead:
LEGS_F_PASS = [
 "......okkko..okkko......",  # 22 socks, gap between legs
 "......okkko..okkko......",  # 23
 "......okkko..okkko......",  # 24
 "......okKko..okKko......",  # 25
 "......okKko..okKko......",  # 26
 "......okkko..okkko......",  # 27
 "......obbbo..obbbo......",  # 28 shoe
 ".....obwwbo..obwwbo.....",  # 29 shoe front
 ".....ooooo....ooooo.....",  # 30 sole
 "........................",  # 31
]
# contact-left: viewer-left leg (character right?) forward.
# Front view: forward leg appears LONGER (1px lower) and foot flatter;
# back leg shorter, heel up. Here: left leg straight down full length,
# right leg lifted 2px, angled slightly right.
LEGS_F_CL = [
 "......okkko...okko......",  # 22 right leg shifted right 1, gap wider
 "......okkko...okko......",
 "......okkko..okko.......",
 "......okkko..okko.......",
 "......okKko..okko.......",
 "......okkko..okKo.......",
 "......obbbo..okko.......",
 ".....obwwbo..obbo.......",
 ".....ooooo...obwbo......",
 ".............oooo.......",
]
# contact-right = mirror of contact-left
LEGS_F_CR = flip_rows(LEGS_F_CL)

# --- front arm variants overlay rows 13-20 ---
# arms at side (passing pose): sleeves rows 13-15, skin rows 16-19
def overlay(base_rows, ov_rows, start_row):
    """overlay non-dot chars of ov_rows onto base_rows starting at start_row"""
    base = [list(r) for r in norm(base_rows)]
    for i, r in enumerate(ov_rows):
        rr = norm([r])[0]
        for c, ch in enumerate(rr):
            if ch != ".":
                base[start_row + i][c] = ch
    return ["".join(r) for r in base]

ARMS_F_PASS = [
 "....ojjo......ojjo....",
 "....ojjo......ojjo....",
 "....osso......osso....",
 "....osso......osso....",
 "....osso......osso....",
 "....oSSo......oSSo....",
 "....osso......osso....",
 ".....oo........oo.....",
]
# contact-left: viewer-left arm back (slightly out+up), viewer-right arm forward(in+down)
ARMS_F_CL = [
 "....ojjo......ojjo....",
 "...ojjo.......ojjo.....",
 "...osso.......osso....",
 "...osso........osso...",
 "...oSSo........oSSo...",
 "....oo.........osso...",
 "...............oSSo...",
 "................oo....",
]
ARMS_F_CR = flip_rows(ARMS_F_CL)

def compose(head, torso, shorts, legs, arms):
    rows = list(head) + list(torso) + list(shorts) + list(legs)
    rows = norm(rows)
    rows = overlay(rows, arms, 13)
    return rows

def build():
    frames = []
    # down (front): 4-frame cycle CL, pass, CR, pass
    frames.append(frame("down-walk-1", 130, compose(FRONT_HEAD, FRONT_TORSO, FRONT_SHORTS, LEGS_F_CL, ARMS_F_CL)))
    frames.append(frame("down-walk-2", 130, compose(FRONT_HEAD, FRONT_TORSO, FRONT_SHORTS, LEGS_F_PASS, ARMS_F_PASS)))
    frames.append(frame("down-walk-3", 130, compose(FRONT_HEAD, FRONT_TORSO, FRONT_SHORTS, LEGS_F_CR, ARMS_F_CR)))
    frames.append(frame("down-walk-4", 130, compose(FRONT_HEAD, FRONT_TORSO, FRONT_SHORTS, LEGS_F_PASS, ARMS_F_PASS)))
    return {"version": 1, "name": "player", "canvas": [W, H], "pivot": [12, 31],
            "palette": PAL, "frames": frames}

if __name__ == "__main__":
    data = build()
    out = os.path.join(os.path.dirname(__file__), "player.json")
    json.dump(data, open(out, "w"), indent=1)
    print("wrote", out, len(data["frames"]), "frames")
