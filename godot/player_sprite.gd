extends Node2D

# 선수 스프라이트 — 팀별 치비 시트(128px 셀, JS chibiSprite 1:1 이식)
# 블루는 chibi_B_*, 레드·GK는 chibi_R_* 원본 아트 (팔레트 스왑 없음)
var p = null

static var TEX = {}
const CELL = 128.0
# 셀 높이 125px → 화면상 월드 유닛 높이: 125*32/(2.7*120) (JS sprScale=vScale/2.7, scaleFix=32/120)
const DRAW_H = 125.0 * 32.0 / (2.7 * 120.0)
const LIFT = 1.5

static func tex(path) -> Texture2D:
	if not TEX.has(path):
		TEX[path] = load("res://assets/chibi/" + path + ".png")
	return TEX[path]

func sheet(base):
	var tm = 'B' if p.team == 'B' else 'R'
	return tex("chibi_" + tm + "_" + base)

func nframes(t) -> int:
	return maxi(1, int(t.get_width() / CELL))

# 프레임별 지속시간(ms) 배열 기반 누적 진행 프레임 (JS chibiAtProgress)
static func ms_frame(prog, ms_arr) -> int:
	var total = 0.0
	for m in ms_arr: total += m
	var t = clampf(prog, 0.0, 0.9999) * total
	for i in range(ms_arr.size()):
		if t < ms_arr[i]: return i
		t -= ms_arr[i]
	return ms_arr.size() - 1

func _ready() -> void:
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST

# 이동 방향 히스토리 기반 8방향 섹터 (JS updateFacing)
func update_facing() -> bool:
	if p.slideT > 0 or p.downT > 0:
		return false
	if not p.has("hist"):
		p.hist = []
	p.hist.append({"t": Sim.absT, "x": p.x, "y": p.y})
	while p.hist.size() > 2 and p.hist[0].t < Sim.absT - 0.45:
		p.hist.pop_front()
	if p.hist.size() > 2:
		var h0 = p.hist[0]
		var mdx = p.x - h0.x
		var mdy = p.y - h0.y
		if Vector2(mdx, mdy).length() > 1.2:
			var ang = rad_to_deg(atan2(mdy, mdx))
			var snap = func(a): return round(a / 45.0) * 45.0
			if not p.has("dir8"):
				p.dir8 = snap.call(ang)
			else:
				var diff = ang - p.dir8
				while diff > 180: diff -= 360
				while diff < -180: diff += 360
				if absf(diff) > 40.5 and Sim.absT - p.get("dirT", 0.0) > 0.09:
					p.dir8 += 45 if diff > 0 else -45
					if p.dir8 > 180: p.dir8 -= 360
					elif p.dir8 < -180: p.dir8 += 360
					p.dirT = Sim.absT
			var sec = int(((int(p.dir8) % 360) + 360) % 360) / 45
			if sec == 0: p.vmode = 'E'; p.face = 1
			elif sec == 4: p.vmode = 'E'; p.face = -1
			elif sec == 1: p.vmode = 'SE'; p.face = 1
			elif sec == 3: p.vmode = 'SE'; p.face = -1
			elif sec == 2: p.vmode = 'S'; p.face = 1
			elif sec == 7: p.vmode = 'NE'; p.face = 1
			elif sec == 5: p.vmode = 'NE'; p.face = -1
			else: p.vmode = 'N'; p.face = 1
	if not p.has("vmode"):
		p.vmode = 'S'
		p.face = 1
	return true

# 어떤 시트·프레임을 그릴지 결정 (JS chibiSprite) → {t, f, fl}
func pick_sprite():
	var flip = p.get("face", 1) < 0
	var vm = p.get("vmode", 'S')
	# 드로인 3F
	if Sim.G.setPiece and Sim.G.setPiece.type == 'kickin' and Sim.G.setPiece.get("taker") == p:
		var sp = Sim.G.setPiece
		if sp.get("t0") == null:
			sp.t0 = maxf(sp.t, 0.01)
		var prog = 1.0 - clampf(sp.t / sp.t0, 0.0, 1.0)
		var t = sheet("throwin")
		return {"t": t, "f": ms_frame(prog, [150, 130, 160]), "fl": flip}
	# 킥 3F — kickAnim 0.14초 진행률
	if p.kickAnim > 0:
		var prog2 = 1.0 - maxf(0.0, p.kickAnim) / 0.14
		var t2 = sheet("kick")
		return {"t": t2, "f": ms_frame(prog2, [220, 180, 320]), "fl": flip}
	# 점프/헤더 4F — vz로 상승·정점·하강, 반전 없음
	if p.z > 0.12:
		var prog3 = clampf((1.0 - p.vz / C.JUMP_V) / 2.0, 0.0, 1.0)
		var t3 = sheet("jump_header")
		return {"t": t3, "f": mini(3, int(prog3 * 4)), "fl": false}
	var spd = Vector2(p.vx, p.vy).length()
	if spd > 2.2:
		var side = false if (vm == 'S' or vm == 'N') else flip
		if p.sprint:
			var base = "run_" + vm
			var t4 = sheet(base)
			if t4 == null:
				t4 = sheet("run_E")
			var ms = 110.0 if (vm == 'S' or vm == 'N') else 90.0
			var fi = int(floor(Sim.absT * 1000.0 / ms + p.num * 0.37)) % nframes(t4)
			return {"t": t4, "f": fi, "fl": side}
		else:
			var base2 = "walk_" + vm
			var t5 = sheet(base2)
			if t5 == null:
				t5 = sheet("walk_E")
			var fi2 = int(floor(Sim.absT * 1000.0 / 180.0 + p.num * 0.37)) % nframes(t5)
			return {"t": t5, "f": fi2, "fl": side}
	# 대기 8F (150ms)
	var ifl = false if (vm == 'S' or vm == 'N') else flip
	var t6 = sheet("idle")
	var fi3 = int(floor(Sim.absT * 1000.0 / 150.0 + p.num * 0.37)) % nframes(t6)
	return {"t": t6, "f": fi3, "fl": ifl}

func _process(_delta):
	if p:
		position = Vector2(p.x, p.y)
		update_facing()
	queue_redraw()

func _draw() -> void:
	if not p:
		return
	draw_ellipse_shadow()
	if p.slideT > 0 or p.downT > 0:
		draw_slide()
	else:
		var s = pick_sprite()
		if s.t == null:
			return
		var fw = CELL
		var fh = s.t.get_height()
		var draw_h = DRAW_H
		var draw_w = fw / fh * draw_h
		var zoff = -p.z * LIFT
		var x = -draw_w / 2.0
		# 셀 하단(접지선)이 발밑 지점에 오게: JS dy = groundY - dh + 3s
		var y = zoff - draw_h + 0.3
		var src = Rect2(fw * s.f, 0, fw, fh)
		var dst = Rect2(x, y, draw_w, draw_h)
		var buf = buff_active_visual()
		if buf.a > 0:
			# 버프 오로라 — 발밑 펄스 타원 (JS radial gradient 근사)
			var pulse = 0.75 + 0.25 * sin(Sim.absT * 5.0)
			draw_circle(Vector2(0, 0.1), 2.3, Color(buf.r, buf.g, buf.b, 0.18 * pulse))
			draw_arc(Vector2(0, 0.1), 1.5, 0, TAU, 24, Color(buf.r, buf.g, buf.b, 0.7 * pulse), 0.22)
		if s.fl:
			# 좌우 반전: x축 미러 (dst는 원점 대칭이라 그대로 그리면 됨)
			draw_set_transform(Vector2.ZERO, 0.0, Vector2(-1, 1))
			draw_texture_rect_region(s.t, dst, src)
			draw_set_transform(Vector2.ZERO, 0.0, Vector2(1, 1))
		else:
			draw_texture_rect_region(s.t, dst, src)
	# 지시 실행 중 회전 링
	if p.urgentCmd and p.urgentCmd.get("until", 0) > Sim.absT:
		var rot = Sim.absT * 3.0
		draw_arc(Vector2(0, 0.1), 2.0, rot, rot + PI * 1.5, 20, Color(1, 1, 1, 0.85), 0.25)
		draw_arc(Vector2(0, 0.1), 1.6, -rot, -rot + PI * 1.2, 20, Color(0.6, 0.85, 1, 0.6), 0.18)


func draw_ellipse_shadow() -> void:
	# JS drawShadow 1:1 — 오프셋 + 외곽 소프트링 2중 타원
	var z = p.z
	var ox = z * 0.16
	var oy = z * 0.2
	var sc = 1.0 / (1.0 + z * 0.1)
	var rx = C.R_PLAYER * 1.05 * sc
	var al = maxf(0.04, 0.42 / (1.0 + z * 0.55))
	for layer in [[1.45, al * 0.35], [1.0, al]]:
		var pts = PackedVector2Array()
		for i in range(14):
			var a = i / 14.0 * TAU
			pts.append(Vector2(cos(a) * rx * layer[0] + ox, sin(a) * rx * 0.55 * layer[0] + oy))
		draw_colored_polygon(pts, Color(0, 0, 0, layer[1]))

func draw_slide() -> void:
	var t = sheet("slide")
	if t == null:
		return
	var dirn = 1.0 if (p.sdx if p.slideT > 0 else p.vx) >= 0 else -1.0
	var fi
	if p.slideT > 0:
		var prog = 1.0 - clampf(p.slideT / 0.55, 0.0, 1.0)
		fi = mini(3, int(prog * 4))
	else:
		fi = 3
	var fw = CELL
	var fh = t.get_height()
	var draw_h = DRAW_H
	var draw_w = fw / fh * draw_h
	# JS: 진행 방향으로 눕힘, 셀 하단이 발밑 + 약간 위
	var dst = Rect2(-draw_w / 2.0, -draw_h + 0.8, draw_w, draw_h)
	# 슬라이딩 스키드 스트릭
	if p.slideT > 0:
		for li in range(3):
			var lx = -dirn * (1.3 + li * 1.0)
			var ly = 0.4 + li * 0.3
			draw_line(Vector2(lx, ly), Vector2(lx - dirn * 0.9, ly), Color(1, 1, 1, 0.25), 0.12)
	if dirn < 0:
		draw_set_transform(Vector2.ZERO, 0.0, Vector2(-1, 1))
		draw_texture_rect_region(t, dst, Rect2(fw * fi, 0, fw, fh))
		draw_set_transform(Vector2.ZERO, 0.0, Vector2(1, 1))
	else:
		draw_texture_rect_region(t, dst, Rect2(fw * fi, 0, fw, fh))

func buff_active_visual() -> Color:
	if Sim.buffActive(p):
		return Color.html(Sim.buffCol(p).color)
	return Color(0, 0, 0, 0)
