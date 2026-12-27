extends Node2D

# 피치 라인 + 잔디 + 관중석 — JS buildBg 1:1 이식 (피치 유닛 좌표)
var grass: Texture2D = null
var crowd: Texture2D = null
var light_ov: Texture2D = null
static var speckles = null

func _ready() -> void:
	grass = load("res://assets/sprites/GRASS_IMG.png")
	crowd = load("res://assets/sprites/CROWD_IMG.png")
	light_ov = load("res://assets/sprites/light_overlay.png")
	if speckles == null:
		# 결정론적 잔디 스페클 900개 (JS buildBg 동일 시드)
		speckles = []
		var seed = 1337
		for i in range(900):
			seed = (seed * 1664525 + 1013904223) % 4294967296
			var x = (seed / 4294967296.0) * C.FW
			seed = (seed * 1664525 + 1013904223) % 4294967296
			var y = (seed / 4294967296.0) * C.FH
			seed = (seed * 1664525 + 1013904223) % 4294967296
			var white = (seed / 4294967296.0) < 0.5
			speckles.append([floor(x * 2) / 2, floor(y * 2) / 2, white])

func _draw() -> void:
	var FW = C.FW
	var FH = C.FH
	var CAM_M = 8.0
	# 외곽 — 어두운 관중석 배경
	draw_rect(Rect2(-CAM_M, -CAM_M, FW + 2 * CAM_M, FH + 2 * CAM_M), Color("050f22"))
	# 관중석 텍스처 띠 (상·하) — 52u 타일, 짝수 타일 좌우 반전
	if crowd:
		var cw = 52.0
		var band = CAM_M - 2.2
		var i = 0
		var x = -CAM_M
		while x < FW + CAM_M:
			for yy in [-CAM_M, FH + 2.2]:
				var r = Rect2(x, yy, cw, band)
				if i % 2 == 1:
					draw_texture_rect(crowd, Rect2(x + cw, yy, -cw, band), true, Color(1, 1, 1, 0.72))
				else:
					draw_texture_rect(crowd, r, true, Color(1, 1, 1, 0.72))
			x += cw
			i += 1
	# mowing stripes (JS 시안: 밝은 잔디)
	var sw = FW / 18.0
	for i in range(18):
		draw_rect(Rect2(i * sw, 0, sw, FH), Color("41b84b") if i % 2 == 1 else Color("31963a"))
	# 잔디 텍스처 오버레이 — JS 'overlay' 블렌드 근사로 알파 낮춤
	if grass:
		var x2 = 0.0
		while x2 < FW:
			var y2 = 0.0
			while y2 < FH:
				draw_texture_rect(grass, Rect2(x2, y2, 30, 30), true, Color(1, 1, 1, 0.2))
				y2 += 30
			x2 += 30
		var x3 = -8.0
		while x3 < FW:
			var y3 = -6.0
			while y3 < FH:
				draw_texture_rect(grass, Rect2(x3, y3, 17, 17), true, Color(1, 1, 1, 0.08))
				y3 += 17
			x3 += 17
	# 조명 오버레이 (투광등 글로우+비네트, 베이크된 텍스처)
	if light_ov:
		draw_texture_rect(light_ov, Rect2(0, 0, FW, FH), false)
	# 스페클
	for sp in speckles:
		draw_rect(Rect2(sp[0], sp[1], 0.5, 0.5), Color(1, 1, 1, 0.05) if sp[2] else Color(0, 0, 0, 0.10))
	# 라인 — 글로우(굵은 저알파) + 본선
	var lc = Color(1, 1, 1, 0.95)
	var lg = Color(1, 1, 1, 0.22)
	var w = 0.35
	for lp in [[lg, w + 0.35], [lc, w]]:
		var pc = lp[0]
		var pw = lp[1]
		draw_rect(Rect2(0, 0, FW, FH), pc, false, pw)
		draw_line(Vector2(FW/2, 0), Vector2(FW/2, FH), pc, pw)
		draw_arc(Vector2(FW/2, FH/2), 18.3, 0, TAU, 64, pc, pw)
		# 페널티·골 에어리어 + 페널티 아크
		for side in [0, 1]:
			var gx = 0.0 if side == 0 else FW
			var px = gx if side == 0 else gx - 33
			draw_rect(Rect2(px, FH/2 - 20, 33, 40), pc, false, pw)
			var sx = gx if side == 0 else gx - 11
			draw_rect(Rect2(sx, FH/2 - 9, 11, 18), pc, false, pw)
			# 페널티 아크 (D): 스팟 중심 반경 18.3, 박스 바깥 부분
			var spot_x = gx + (22.0 if side == 0 else -22.0)
			var arc_a = acos(clampf((33.0 - 22.0) / 18.3, -1, 1))
			var cen = Vector2(spot_x, FH/2)
			if side == 0:
				draw_arc(cen, 18.3, -arc_a, arc_a, 32, pc, pw)
			else:
				draw_arc(cen, 18.3, PI - arc_a, PI + arc_a, 32, pc, pw)
	draw_circle(Vector2(FW/2, FH/2), 0.6, lc, true)
	for side in [0, 1]:
		var gx = 0.0 if side == 0 else FW
		var d = 1.0 if side == 0 else -1.0
		draw_circle(Vector2(gx + d * 22, FH/2), 0.5, lc, true)
		# 골대
		draw_rect(Rect2(gx - (2.2 if side == 0 else -0.0), C.GOAL_Y1, 2.2 * d if side == 0 else 2.2, C.GOAL_Y2 - C.GOAL_Y1), Color(1, 1, 1, 0.5), true)
	# 코너 플래그 (노란 폴 + 삼각 깃발)
	for cf in [[0, 0, 1], [FW, 0, -1], [0, FH, 1], [FW, FH, -1]]:
		var fx = cf[0]; var fy = cf[1]; var dirn = cf[2]
		var sway = sin(Sim.absT * 2.2 + fx) * 0.25
		draw_line(Vector2(fx, fy), Vector2(fx, fy - 3.2), Color(1, 0.85, 0.2), 0.28)
		var tip = Vector2(fx + dirn * (1.6 + sway), fy - 2.7)
		var tri = PackedVector2Array([Vector2(fx, fy - 3.2), tip, Vector2(fx, fy - 2.2)])
		draw_colored_polygon(tri, Color(1, 0.6, 0.15))
