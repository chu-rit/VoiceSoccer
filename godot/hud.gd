extends Control

# HUD — 스코어보드·미니맵·토스트·말풍선·번호를 화면 공간에 그림 (JS 캔버스 오버레이와 동일 구조)
# 하단 퀵바: 버튼 지시 + 텍스트 명령 입력

var main = null
var toasts = []  # {msg, t}
var cam: Camera2D = null
var cmd_input: LineEdit = null
var font: Font = null

# 라이브판 퀵바: 원탭 3종 — 슛/패스는 전체 명령, 태클은 tackleOrder
const QUICK = [
	["⚽\n슛", "전체 슛"], ["🎯\n패스", "전체 패스"], ["💥\n태클", "@tackle"],
]

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_resize_to_viewport()
	get_viewport().size_changed.connect(_resize_to_viewport)
	font = ThemeDB.fallback_font
	if main:
		var vi = main.get_node_or_null("VoiceInput")
		if vi:
			vi.voice_status.connect(func(msg):
				toasts.append({"msg": msg, "t": 4.0})
			)
			vi.voice_transcript.connect(func(txt, is_final):
				transcript = txt
				transcript_final = is_final
				transcript_t = 3.0
				if is_final:
					# 확정 인식은 항상 토스트로 — 명령이 아니어도 인식 활동이 보이게
					toasts.append({"msg": "🎙 \"" + txt + "\"", "t": 2.5})
				queue_redraw()
			)

	# 다시하기 버튼 (종료 화면용, 평소 숨김)
	restart_btn = Button.new()
	restart_btn.text = "다시 하기"
	restart_btn.custom_minimum_size = Vector2(220, 60)
	restart_btn.add_theme_font_size_override("font_size", 24)
	restart_btn.visible = false
	var rsb = StyleBoxFlat.new()
	rsb.bg_color = Color(0.85, 0.65, 0.15)
	rsb.set_corner_radius_all(8)
	restart_btn.add_theme_stylebox_override("normal", rsb)
	restart_btn.pressed.connect(func(): get_tree().change_scene_to_file("res://title.tscn"))
	add_child(restart_btn)
	Sim.toast_sig.connect(func(msg):
		toasts.append({"msg": msg, "t": 4.0})
		if toasts.size() > 5:
			toasts.pop_front()
	)
	# 하단 퀵바 — 라이브판 스타일: 원탭 아이콘 버튼(슛/패스/태클) + 명령 입력
	var bar = HBoxContainer.new()
	bar.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	bar.offset_top = -74
	bar.offset_left = 10
	bar.offset_right = 560
	bar.add_theme_constant_override("separation", 8)
	add_child(bar)
	for q in QUICK:
		var b = Button.new()
		b.text = q[0]
		b.custom_minimum_size = Vector2(64, 62)
		b.add_theme_font_size_override("font_size", 15)
		var qsb = StyleBoxFlat.new()
		qsb.bg_color = Color(0.05, 0.1, 0.14, 0.85)
		qsb.set_corner_radius_all(14)
		qsb.border_color = Color(0.4, 0.55, 0.5, 0.5)
		qsb.set_border_width_all(1)
		b.add_theme_stylebox_override("normal", qsb)
		var qsh = qsb.duplicate()
		qsh.bg_color = Color(0.12, 0.22, 0.2, 0.95)
		b.add_theme_stylebox_override("hover", qsh)
		var cmd = q[1]
		b.pressed.connect(func(): run_cmd(cmd))
		bar.add_child(b)
	cmd_input = LineEdit.new()
	cmd_input.placeholder_text = "명령 입력… (예: 9번 패스해)"
	cmd_input.custom_minimum_size = Vector2(200, 40)
	cmd_input.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cmd_input.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	cmd_input.text_submitted.connect(func(txt):
		if txt.strip_edges() != "":
			Sim.parseAndRun(txt)
		cmd_input.text = ""
	)
	bar.add_child(cmd_input)
	# 우상단: 📋 지휘부 토글 + 🎤 말하기
	var tr = HBoxContainer.new()
	tr.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	tr.offset_left = -180
	tr.offset_right = -10
	tr.offset_top = 10
	tr.offset_bottom = 56
	tr.add_theme_constant_override("separation", 8)
	add_child(tr)
	var drawerb = Button.new()
	drawerb.text = "📋"
	drawerb.custom_minimum_size = Vector2(46, 44)
	drawerb.add_theme_font_size_override("font_size", 20)
	drawerb.tooltip_text = "지휘부 열기/닫기"
	drawerb.pressed.connect(func():
		if main and main.has_node("HudLayer/CmdPanel"):
			var pn = main.get_node("HudLayer/CmdPanel")
			pn.visible = not pn.visible
			Sim.sfx("click")
	)
	tr.add_child(drawerb)
	var micb = Button.new()
	micb.text = "🎤 말하기"
	micb.custom_minimum_size = Vector2(110, 44)
	micb.add_theme_font_size_override("font_size", 15)
	micb.tooltip_text = "눌러서 음성 지휘 시작"
	micb.pressed.connect(func():
		var vi = main.get_node_or_null("VoiceInput")
		if vi:
			if vi.active:
				vi.stop()
				micb.modulate = Color(1, 1, 1)
			else:
				vi.start()
				micb.modulate = Color(0.5, 1, 0.6)
	)
	tr.add_child(micb)
	# 우하단: 🔥 필살기 — 라이브판처럼 버튼 자체가 게이지인 단일 칩
	var powb = Button.new()
	powb.text = "🔥 필살기"
	powb.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	powb.offset_left = -160
	powb.offset_right = -12
	powb.offset_top = -64
	powb.offset_bottom = -14
	powb.add_theme_font_size_override("font_size", 15)
	var psb = StyleBoxFlat.new()
	psb.bg_color = Color(0.05, 0.08, 0.16, 0.88)
	psb.set_corner_radius_all(8)
	psb.border_color = Color(0.5, 0.55, 0.7, 0.4)
	psb.set_border_width_all(1)
	powb.add_theme_stylebox_override("normal", psb)
	powb.pressed.connect(use_special)
	add_child(powb)
	# 칩 하단 게이지 채움 바 (버튼 안쪽)
	var fillbg = ColorRect.new()
	fillbg.color = Color(0.15, 0.12, 0.1, 0.9)
	fillbg.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	fillbg.offset_left = 8
	fillbg.offset_right = -8
	fillbg.offset_top = -9
	fillbg.offset_bottom = -4
	fillbg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	powb.add_child(fillbg)
	var fill = ColorRect.new()
	fill.color = Color(1, 0.55, 0.15)
	fill.set_anchors_preset(Control.PRESET_FULL_RECT)
	fill.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fillbg.add_child(fill)
	powb.add_theme_color_override("font_color", Color(0.95, 0.9, 0.8))
	pow_btn = powb
	pow_fill = fill

func _resize_to_viewport() -> void:
	position = Vector2.ZERO
	size = get_viewport().get_visible_rect().size

func run_cmd(txt) -> void:
	if txt == "@special":
		use_special()
		return
	if txt == "@tackle":
		Sim.tackleOrder()
		return
	Sim.parseAndRun(txt)

# 필살기 발동 (JS qbPow): 풀게이지+점유 시 캐리어가 즉시 스페셜 슛
func use_special() -> void:
	if Sim.G.powerB < 100:
		toasts.append({"msg": "필살기 게이지 " + str(int(Sim.G.powerB)) + "% — 점유로 채우세요", "t": 3.0})
		return
	if not (Sim.G.ctrl and Sim.G.ctrl.team == 'B'):
		toasts.append({"msg": "우리가 공을 잡고 있을 때만", "t": 3.0})
		return
	Sim.G.powerB = 0
	Sim.doShoot(Sim.G.ctrl, 'special')

var confetti = []
var restart_btn: Button = null
var pow_btn: Button = null
var last_score = -1
var transcript = ""
var transcript_final = false
var transcript_t = 0.0
var pow_fill: ColorRect = null

func _process(delta: float) -> void:
	for t in toasts:
		t.t -= delta
	while toasts.size() and toasts[0].t <= 0:
		toasts.pop_front()
	# 골 감지 → 컨페티
	var sc = Sim.G.scoreB + Sim.G.scoreR
	if last_score >= 0 and sc > last_score:
		for i in range(70):
			confetti.append({
				"x": randf(), "y": randf() * 0.3 - 0.1,
				"vx": randf() * 0.1 - 0.05, "vy": randf() * 0.25 + 0.15,
				"r": randf() * TAU, "vr": randf() * 6 - 3,
				"c": [Color("ffd45e"), Color("7CFC4D"), Color("5ef28c"), Color("9ad2ff"), Color("ff9d5e")][randi() % 5],
				"t": 2.2
			})
	last_score = sc
	# 종료 화면 버튼 토글
	if restart_btn:
		var fin = Sim.G.phase == 'end'
		if fin != restart_btn.visible:
			restart_btn.visible = fin
		if fin:
			restart_btn.position = Vector2(get_viewport().get_visible_rect().size.x / 2 - 110, get_viewport().get_visible_rect().size.y * 0.62)

	# 필살기 칩 라이브 상태 (JS renderCooldown — 텍스트·게이지 채움·풀게이지 점멸)
	if pow_btn:
		var pw = Sim.G.get("powerB", 0.0)
		var full = pw >= 100
		var tx = "🔥 필살기!" if full else "🔥 필살기 %d%%" % int(pw)
		if pow_btn.text != tx:
			pow_btn.text = tx
		if pow_fill:
			pow_fill.anchor_right = clampf(pw / 100.0, 0.02, 1.0)
			pow_fill.color = Color(1, 0.75, 0.2) if full else Color(1, 0.55, 0.15)
		pow_btn.modulate = Color(1, 0.85 + 0.15 * sin(Time.get_ticks_msec() / 90.0), 0.6) if full else Color.WHITE
	if transcript_t > 0:
		transcript_t -= delta
		if transcript_t <= 0:
			transcript = ""
	for cf in confetti:
		cf.t -= delta
	queue_redraw()

func w2s(wp: Vector2) -> Vector2:
	# 피치 좌표(유닛) → 화면 픽셀
	return get_viewport().get_canvas_transform() * (wp * main.PPM)

# 등번호+체력바 라벨 — JS drawLabel 1:1 (화면 픽셀 공간, 머리 위)
func draw_labels(vp: Vector2) -> void:
	var vscale = main.PPM * cam.zoom.x if cam and is_instance_valid(cam) else main.PPM
	var s = vscale / 2.7  # JS sprScale
	for pl in Sim.onField():
		if not pl.on:
			continue
		var sp = w2s(Vector2(pl.x, pl.y))
		if sp.x < -60 or sp.x > vp.x + 60 or sp.y < -60 or sp.y > vp.y + 60:
			continue
		var ground_y = sp.y
		var cx = sp.x
		var lift = pl.z * vscale * 1.5
		var top_y = ground_y - 32 * s + 3 * s - lift - maxf(1, s)
		var bw = maxf(13, 24 * s)
		var bar_h = maxf(2, 3.4 * s)
		var pad = maxf(1, 1.4 * s)
		var num_w = (11.0 if str(pl.num).length() > 1 else 6.5) * s
		var gap = 3 * s
		var tw = bw + num_w + gap + 2 * pad
		var th = maxf(bar_h + 2 * pad, 10 * s)
		var bx0 = clampf(cx - tw / 2, 4, maxf(4, vp.x - 4 - tw))
		var by0 = top_y - th
		var by = by0 + (th - bar_h) / 2
		var num_right = cx < 44 * s * 0.5  # 왼쪽 끝(GK)은 번호를 바 오른쪽에
		var bx = bx0 if num_right else bx0 + num_w + gap
		# 배경 + 최대체력 프레임
		draw_rect(Rect2(bx - pad, by - pad, bw + 2 * pad, bar_h + 2 * pad), Color(0, 0, 0, 0.72))
		var max_w = maxf(1, bw * clampf(pl.maxSt / 100.0, 0, 1))
		var st_w = minf(max_w, bw * clampf(pl.st / 100.0, 0, 1))
		draw_rect(Rect2(bx, by, max_w, bar_h), Color(1, 1, 1, 0.16))
		if max_w < bw:
			draw_rect(Rect2(bx + max_w, by, bw - max_w, bar_h), Color(0.96, 0.36, 0.36, 0.55))
		var st_r = pl.st / maxf(pl.maxSt, 1.0)
		var fill_col
		if st_r > 0.5:
			fill_col = Color("5ef28c")
		elif st_r > 0.25:
			fill_col = Color("ffd45e")
		else:
			fill_col = Color("ff5555") if sin(Sim.absT * 8.0) > 0 else Color("ff2222")
		draw_rect(Rect2(bx, by, st_w, bar_h), fill_col)
		# 세그먼트 눈금 + 최대체력 흰 틱
		var sx2 = bx + 5 * s
		while sx2 < bx + st_w:
			draw_rect(Rect2(sx2, by, maxf(1, s), bar_h), Color(0, 0, 0, 0.35))
			sx2 += 6 * s
		if max_w < bw:
			var tick_w = maxf(1, s)
			draw_rect(Rect2(clampf(bx + max_w - tick_w / 2, bx, bx + bw - tick_w), by, tick_w, bar_h), Color(1, 1, 1, 0.95))
		# 등번호 (검은 외곽선 + 흰 글자)
		var nfs = maxf(7, round(9 * s))
		var num_x = bx + bw + pad + gap - s if num_right else bx - pad - gap + s - num_w
		var ny = by + bar_h / 2 + nfs * 0.38
		var numstr = str(pl.num)
		for off in [Vector2(-1, 0), Vector2(1, 0), Vector2(0, -1), Vector2(0, 1)]:
			draw_string(font, Vector2(num_x, ny) + off, numstr, HORIZONTAL_ALIGNMENT_LEFT, -1, nfs, Color(0, 0, 0, 0.65))
		draw_string(font, Vector2(num_x, ny), numstr, HORIZONTAL_ALIGNMENT_LEFT, -1, nfs, Color.WHITE)
		# 버프 표기
		if Sim.buffActive(pl):
			var col = Color.html(Sim.buffCol(pl).color)
			var bt = "[버프+" + str(pl.get("buffBonus", 0)) + "]"
			var bwid = font.get_string_size(bt, HORIZONTAL_ALIGNMENT_LEFT, -1, round(9 * s)).x
			draw_string(font, Vector2(bx0 + tw / 2 - bwid / 2, by0 - 2), bt, HORIZONTAL_ALIGNMENT_LEFT, -1, round(9 * s), col)
		# 지침 표기
		var sub_y = ground_y + 11 * s
		if pl.get("exhausted", false):
			var et = "😮‍💨 지침"
			var ewid = font.get_string_size(et, HORIZONTAL_ALIGNMENT_LEFT, -1, round(8 * s)).x
			draw_string(font, Vector2(cx - ewid / 2, sub_y + 8 * s), et, HORIZONTAL_ALIGNMENT_LEFT, -1, round(8 * s), Color("ffb35e"))
			sub_y += 9 * s

func clock_text() -> String:
	return "%02d:%02d" % [int(Sim.G.t) / 60, int(Sim.G.t) % 60]

func clock_sub_text() -> String:
	var phase = Sim.G.get("phase", "")
	var half = "전반" if Sim.G.half == 1 else ("후반" if Sim.G.half == 2 else "연장")
	if phase == "half":
		half = "하프타임 " + str(maxi(0, int(ceil(Sim.halfTimer)))) + "초"
	elif phase == "golden":
		half = "골든골"
	elif phase == "shootout":
		half = "승부차기"
	elif phase == "end":
		half = "종료"
	var info = Sim.diffInfo(Sim.G.diffDelta)
	var sdelta = ("+" if info.delta > 0 else "") + str(info.delta)
	return half + "  난이도 " + info.name + " " + sdelta

func _draw() -> void:
	if not main or not is_instance_valid(main):
		return
	var vp = get_viewport().get_visible_rect().size
	# ── 스코어보드 (JS topbar 칩 디자인: 팀칩+시계+팀칩)
	var chip_sb = StyleBoxFlat.new()
	chip_sb.bg_color = Color(0.04, 0.09, 0.2, 0.92)
	chip_sb.set_corner_radius_all(6)
	chip_sb.border_color = Color(0.35, 0.55, 0.85, 0.5)
	chip_sb.set_border_width_all(1)
	var fsz = 20
	var cy = 6.0
	var cxm = vp.x / 2
	# 시계 칩 (중앙)
	var clockt = clock_text()
	var sub = clock_sub_text()
	var swid = font.get_string_size(sub, HORIZONTAL_ALIGNMENT_LEFT, -1, 10).x
	var cw = maxf(92.0, swid + 14.0)
	draw_style_box(chip_sb, Rect2(cxm - cw / 2, cy, cw, 42))
	var cwid = font.get_string_size(clockt, HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x
	draw_string(font, Vector2(cxm - cwid / 2, cy + 24), clockt, HORIZONTAL_ALIGNMENT_LEFT, -1, 22, Color.WHITE)
	draw_string(font, Vector2(cxm - swid / 2, cy + 37), sub, HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(0.65, 0.75, 0.9))
	# 우리팀 칩 (시계 왼쪽)
	var bw2 = 130.0
	draw_style_box(chip_sb, Rect2(cxm - cw / 2 - 8 - bw2, cy, bw2, 42))
	draw_rect(Rect2(cxm - cw / 2 - 8 - bw2 + 8, cy + 12, 14, 18), Color(0.25, 0.55, 1), true)
	var nm1 = "우리팀"
	draw_string(font, Vector2(cxm - cw / 2 - 8 - bw2 + 28, cy + 27), nm1, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(0.7, 0.85, 1))
	var sc1 = str(Sim.G.scoreB)
	var sc1w = font.get_string_size(sc1, HORIZONTAL_ALIGNMENT_LEFT, -1, 24).x
	draw_string(font, Vector2(cxm - cw / 2 - 16 - sc1w, cy + 28), sc1, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color.WHITE)
	# 상대팀 칩 (시계 오른쪽)
	draw_style_box(chip_sb, Rect2(cxm + cw / 2 + 8, cy, bw2, 42))
	var sc2 = str(Sim.G.scoreR)
	draw_string(font, Vector2(cxm + cw / 2 + 16, cy + 28), sc2, HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color.WHITE)
	var nm2 = "상대팀"
	var nm2w = font.get_string_size(nm2, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x
	draw_string(font, Vector2(cxm + cw / 2 + 8 + bw2 - 24 - nm2w, cy + 27), nm2, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color(1, 0.75, 0.7))
	draw_rect(Rect2(cxm + cw / 2 + 8 + bw2 - 18, cy + 12, 14, 18), Color(1, 0.3, 0.25), true)
	# ── 미니맵 (왼쪽 위 — 골대·센터라인·박스 디테일)
	var mw = 190.0
	var mh = mw * C.FH / C.FW
	var mx = 10.0
	var my = 10.0
	var mm_sb = StyleBoxFlat.new()
	mm_sb.bg_color = Color(0.06, 0.22, 0.09, 0.92)
	mm_sb.set_corner_radius_all(8)
	mm_sb.border_color = Color(0.55, 0.8, 0.55, 0.6)
	mm_sb.set_border_width_all(2)
	draw_style_box(mm_sb, Rect2(mx - 4, my - 4, mw + 8, mh + 8))
	# 잔디 스트라이프
	for i in range(6):
		if i % 2 == 0:
			draw_rect(Rect2(mx + i * mw / 6, my, mw / 6, mh), Color(0.1, 0.32, 0.12, 0.5), true)
	var mapx = func(wx): return mx + wx / C.FW * mw
	var mapy = func(wy): return my + wy / C.FH * mh
	# 라인 디테일
	var mlc = Color(1, 1, 1, 0.55)
	draw_rect(Rect2(mx, my, mw, mh), mlc, false, 1.0)
	draw_line(Vector2(mapx.call(C.FW / 2), my), Vector2(mapx.call(C.FW / 2), my + mh), mlc, 1.0)
	draw_arc(Vector2(mapx.call(C.FW / 2), mapy.call(C.FH / 2)), 18.3 / C.FW * mw, 0, TAU, 24, mlc, 1.0)
	for side in [0, 1]:
		var pgx = mx if side == 0 else mapx.call(C.FW - 33)
		draw_rect(Rect2(pgx, mapy.call(C.FH / 2 - 20), 33.0 / C.FW * mw, 40.0 / C.FH * mh), mlc, false, 1.0)
		# 골대
		var ggx = mx - 3 if side == 0 else mx + mw
		draw_rect(Rect2(ggx, mapy.call(C.GOAL_Y1), 3, (C.GOAL_Y2 - C.GOAL_Y1) / C.FH * mh), Color(1, 1, 1, 0.9), true)
	for pl in Sim.onField():
		if not pl.on:
			continue
		var col = Color(0.35, 0.6, 1) if pl.team == 'B' else Color(1, 0.4, 0.35)
		draw_circle(Vector2(mapx.call(pl.x), mapy.call(pl.y)), 2.4, col)
		draw_circle(Vector2(mapx.call(pl.x), mapy.call(pl.y)), 2.4, Color(0, 0, 0, 0.5), false, 0.8)
	var b = Sim.G.ball
	draw_circle(Vector2(mapx.call(b.x), mapy.call(b.y)), 2.2, Color.WHITE)
	draw_circle(Vector2(mapx.call(b.x), mapy.call(b.y)), 3.2, Color(1, 1, 1, 0.4), false, 1.0)
	# 카메라 뷰 사각형
	if cam and is_instance_valid(cam):
		var tl = get_viewport().get_canvas_transform().affine_inverse() * Vector2.ZERO
		var br = get_viewport().get_canvas_transform().affine_inverse() * vp
		var rx = mx + tl.x / main.PPM / C.FW * mw
		var ry = my + tl.y / main.PPM / C.FH * mh
		var rw = (br.x - tl.x) / main.PPM / C.FW * mw
		var rh = (br.y - tl.y) / main.PPM / C.FH * mh
		draw_rect(Rect2(rx, ry, rw, rh), Color(1, 1, 1, 0.35), false, 1.0)
	draw_labels(vp)
	# ── 말풍선 (코믹 스타일: 라운드 박스+테두리+꼬리, 번호는 월드 라벨이 담당)
	for pl in Sim.onField():
		if not pl.on:
			continue
		if not (pl.get("bubble") and pl.get("bubbleT", 0) > 0):
			continue
		var sp = w2s(Vector2(pl.x, pl.y))
		if sp.x < -40 or sp.x > vp.x + 40 or sp.y < -40 or sp.y > vp.y + 40:
			continue
		var bt = pl.bubble
		var fs = 15
		var btw2 = font.get_string_size(bt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x + 16
		var bh = 24.0
		var bx = clampf(sp.x - btw2 / 2, 2, vp.x - btw2 - 2)
		var vsc2 = main.PPM * (cam.zoom.x if cam and is_instance_valid(cam) else 1.0)
		var s2 = vsc2 / 2.7
		var by = sp.y - 78 * s2 - pl.z * vsc2 * 1.5  # JS: 라벨top - 48*s
		var bsb = StyleBoxFlat.new()
		bsb.bg_color = Color(1, 1, 1, 0.97)
		bsb.set_corner_radius_all(7)
		bsb.border_color = Color(0.04, 0.12, 0.07, 0.55)
		bsb.set_border_width_all(1)
		draw_style_box(bsb, Rect2(bx, by, btw2, bh))
		# 꼬리
		var tx = clampf(sp.x, bx + 9, bx + btw2 - 9)
		var tri = PackedVector2Array([Vector2(tx - 5, by + bh - 1), Vector2(tx + 5, by + bh - 1), Vector2(tx, by + bh + 7)])
		draw_colored_polygon(tri, Color(1, 1, 1, 0.97))
		draw_line(Vector2(tx - 5, by + bh - 1), Vector2(tx, by + bh + 7), Color(0.04, 0.12, 0.07, 0.55), 1.0)
		draw_line(Vector2(tx + 5, by + bh - 1), Vector2(tx, by + bh + 7), Color(0.04, 0.12, 0.07, 0.55), 1.0)
		draw_string(font, Vector2(bx + 8, by + 17), bt, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color("0d2014"))
	# (필살기 게이지는 우하단 버튼 칩에 통합됨)

	# ── 토스트 (왼쪽 아래, 퀵바 위)
	var ty = vp.y - 60
	for i in range(toasts.size() - 1, -1, -1):
		var tt = toasts[i]
		var alpha = clampf(tt.t, 0, 1)
		var msg = tt.msg
		var mwid = font.get_string_size(msg, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x + 16
		draw_rect(Rect2(10, ty - 22, mwid, 24), Color(0, 0, 0, 0.65 * alpha), true)
		draw_string(font, Vector2(18, ty - 5), msg, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color(1, 1, 1, alpha))
		ty -= 28
	# ── 컨페티
	var dnow = Time.get_ticks_msec() / 1000.0
	for cf in confetti:
		if cf.t <= 0:
			continue
		var age = 2.2 - cf.t
		var cxx = (cf.x + cf.vx * age) * vp.x
		var cyy = (cf.y + cf.vy * age + 0.12 * age * age) * vp.y
		var al = clampf(cf.t / 2.2, 0, 1)
		var col = cf.c
		col.a = al
		# 회전 사각형 근사
		var ang = cf.r + cf.vr * age
		var rc = Vector2(cxx, cyy)
		var sz = Vector2(4, 2)
		var cs = cos(ang)
		var sn = sin(ang)
		var pts = PackedVector2Array()
		for corner in [Vector2(-sz.x, -sz.y), Vector2(sz.x, -sz.y), Vector2(sz.x, sz.y), Vector2(-sz.x, sz.y)]:
			pts.append(rc + Vector2(corner.x * cs - corner.y * sn, corner.x * sn + corner.y * cs))
		draw_colored_polygon(pts, col)
	# ── 경기 종료 화면
	if Sim.G.phase == 'end':
		draw_rect(Rect2(Vector2.ZERO, vp), Color(0, 0, 0, 0.55))
		var win = Sim.G.scoreB > Sim.G.scoreR
		var draw_game = Sim.G.scoreB == Sim.G.scoreR
		var res = "경기 종료 — 승리!" if win else ("경기 종료 — 무승부" if draw_game else "경기 종료 — 패배…")
		var rcol = Color("7CFC4D") if win else (Color("ffd45e") if draw_game else Color("ff5555"))
		var rfs = 44
		var rw = font.get_string_size(res, HORIZONTAL_ALIGNMENT_LEFT, -1, rfs).x
		draw_string(font, Vector2(vp.x / 2 - rw / 2 + 2, vp.y * 0.32 + 2), res, HORIZONTAL_ALIGNMENT_LEFT, -1, rfs, Color(0, 0, 0, 0.8))
		draw_string(font, Vector2(vp.x / 2 - rw / 2, vp.y * 0.32), res, HORIZONTAL_ALIGNMENT_LEFT, -1, rfs, rcol)
		var fin = str(Sim.G.scoreB) + "  :  " + str(Sim.G.scoreR)
		var ffs = 60
		var fw3 = font.get_string_size(fin, HORIZONTAL_ALIGNMENT_LEFT, -1, ffs).x
		draw_string(font, Vector2(vp.x / 2 - fw3 / 2, vp.y * 0.32 + ffs + 16), fin, HORIZONTAL_ALIGNMENT_LEFT, -1, ffs, Color.WHITE)
		var pt = Sim.G.stats.get("posB", 0.0) + Sim.G.stats.get("posR", 0.0)
		var posp = int(Sim.G.stats.get("posB", 0.0) / pt * 100) if pt > 0 else 50
		var st = "우리 점유율 " + str(posp) + "%   슛 " + str(Sim.G.stats.get("shotsB", 0)) + ":" + str(Sim.G.stats.get("shotsR", 0))
		var stw = font.get_string_size(st, HORIZONTAL_ALIGNMENT_LEFT, -1, 18).x
		draw_string(font, Vector2(vp.x / 2 - stw / 2, vp.y * 0.32 + ffs + 52), st, HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color(0.8, 0.85, 0.95))
	# ── 배너 (골 등 중앙 큰 메시지)
	if Sim.G.get("banner") and Sim.G.get("bannerT", 0) > 0:
		var bt2 = Sim.G.banner
		var bs = 44
		var bwid2 = font.get_string_size(bt2, HORIZONTAL_ALIGNMENT_LEFT, -1, bs).x
		draw_string(font, Vector2(vp.x / 2 - bwid2 / 2 + 2, vp.y * 0.3 + 2), bt2, HORIZONTAL_ALIGNMENT_LEFT, -1, bs, Color(0, 0, 0, 0.7))
		draw_string(font, Vector2(vp.x / 2 - bwid2 / 2, vp.y * 0.3), bt2, HORIZONTAL_ALIGNMENT_LEFT, -1, bs, Color(1, 0.9, 0.3))
	# ── 음성 인식 트랜스크립트 (JS '🎙 interim…' 토스트 — 실시간 무엇을 들었는지 표시)
	if transcript != "":
		var tt = "🎙 " + transcript + ("" if transcript_final else "…")
		var tfs = 20
		var tw = font.get_string_size(tt, HORIZONTAL_ALIGNMENT_LEFT, -1, tfs).x
		var tx = vp.x / 2 - tw / 2
		var ty2 = vp.y - 108
		draw_rect(Rect2(tx - 12, ty2 - tfs - 8, tw + 24, tfs + 14), Color(0.03, 0.06, 0.1, 0.85), true, 6)
		draw_string(font, Vector2(tx, ty2 - 4), tt, HORIZONTAL_ALIGNMENT_LEFT, -1, tfs, Color(0.6, 1, 0.7) if transcript_final else Color(0.9, 0.95, 1, 0.9))
