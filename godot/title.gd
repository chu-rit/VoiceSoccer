extends Control

# 타이틀 화면 — 스타디움 배경 + 경기 시작 + 난이도 선택 (JS ovReady 이식)
var bg: Texture2D = null
var logo: Texture2D = null
var font: Font = null
var diff = 0
var diff_btns = []

func _ready() -> void:
	bg = load("res://assets/sprites/stadium_bg.png")
	logo = load("res://assets/sprites/logo.png")
	font = ThemeDB.fallback_font
	set_anchors_preset(Control.PRESET_FULL_RECT)
	diff = Sim.G.get("diffDelta", 0)
	_build_ui()

func _build_ui() -> void:
	var center = CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(center)
	var vbox = VBoxContainer.new()
	vbox.alignment = BoxContainer.ALIGNMENT_CENTER
	vbox.add_theme_constant_override("separation", 14)
	center.add_child(vbox)
	# 상단 여백 (로고는 _draw로 그림)
	var spacer = Control.new()
	spacer.custom_minimum_size = Vector2(10, 240)
	vbox.add_child(spacer)
	# 경기 시작 버튼
	var start = Button.new()
	start.text = "▶  경기 시작"
	start.custom_minimum_size = Vector2(340, 72)
	var ss = StyleBoxFlat.new()
	ss.bg_color = Color(0.25, 0.75, 0.2)
	ss.set_corner_radius_all(10)
	ss.border_color = Color(0.6, 1, 0.5)
	ss.set_border_width_all(2)
	ss.set_content_margin_all(12)
	start.add_theme_stylebox_override("normal", ss)
	var ssh = ss.duplicate()
	ssh.bg_color = Color(0.35, 0.85, 0.28)
	start.add_theme_stylebox_override("hover", ssh)
	start.add_theme_font_size_override("font_size", 30)
	start.add_theme_color_override("font_color", Color.WHITE)
	start.pressed.connect(_on_start)
	vbox.add_child(start)
	var sub = Label.new()
	sub.text = "🎙 음성으로 지휘하는 축구 게임"
	sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub.add_theme_font_size_override("font_size", 15)
	vbox.add_child(sub)
	# 난이도
	var dlbl = Label.new()
	# 난이도 — 라이브판 스타일: 어두운 네이비 패널 안 버튼 행
	var dp = PanelContainer.new()
	var dsb = StyleBoxFlat.new()
	dsb.bg_color = Color(0.05, 0.1, 0.2, 0.9)
	dsb.set_corner_radius_all(10)
	dsb.border_color = Color(0.3, 0.45, 0.7, 0.5)
	dsb.set_border_width_all(1)
	dsb.set_content_margin_all(10)
	dp.add_theme_stylebox_override("panel", dsb)
	vbox.add_child(dp)
	var dv = VBoxContainer.new()
	dv.add_theme_constant_override("separation", 8)
	dp.add_child(dv)
	dlbl.text = "🎮 난이도"
	dlbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	dlbl.add_theme_font_size_override("font_size", 14)
	dv.add_child(dlbl)
	var hbox = HBoxContainer.new()
	hbox.alignment = BoxContainer.ALIGNMENT_CENTER
	hbox.add_theme_constant_override("separation", 8)
	dv.add_child(hbox)
	for d in Sim.DIFFS:
		var b = Button.new()
		b.text = d.name + "\n" + ("+" if d.delta > 0 else "") + str(d.delta) if d.delta != 0 else d.name + "\n0"
		b.custom_minimum_size = Vector2(96, 48)
		b.add_theme_font_size_override("font_size", 13)
		var nsb = StyleBoxFlat.new()
		nsb.bg_color = Color(0.12, 0.2, 0.34)
		nsb.set_corner_radius_all(6)
		b.add_theme_stylebox_override("normal", nsb)
		var delta = d.delta
		b.pressed.connect(func(): _on_diff(delta))
		hbox.add_child(b)
		diff_btns.append([b, delta])
	_update_diff_ui()

func _on_diff(delta) -> void:
	diff = delta
	Sim.G.diffDelta = delta
	_update_diff_ui()

func _update_diff_ui() -> void:
	for pair in diff_btns:
		var b = pair[0]
		var sb = StyleBoxFlat.new()
		sb.set_corner_radius_all(6)
		if pair[1] == diff:
			sb.bg_color = Color(0.3, 0.7, 0.25)
		else:
			sb.bg_color = Color(0.12, 0.2, 0.34)
		b.add_theme_stylebox_override("normal", sb)

func _on_start() -> void:
	Sim.G.diffDelta = diff
	get_tree().change_scene_to_file("res://main.tscn")

func _draw() -> void:
	var vp = size
	if vp.x < 10:
		vp = get_viewport().get_visible_rect().size
	if bg:
		var bs = bg.get_size()
		var sc = maxf(vp.x / bs.x, vp.y / bs.y)
		var dw = bs.x * sc
		var dh = bs.y * sc
		draw_texture_rect(bg, Rect2((vp.x - dw) / 2, (vp.y - dh) / 2, dw, dh), false)
	else:
		draw_rect(Rect2(Vector2.ZERO, vp), Color("07110c"))
	# 로고 아트 (JS title-logo-img — 915x452 일러스트)
	var cx = vp.x / 2
	if logo:
		var lw = minf(vp.x * 0.52, 560)
		var lh = lw * logo.get_size().y / logo.get_size().x
		draw_texture_rect(logo, Rect2(cx - lw / 2, vp.y * 0.06, lw, lh), false)
	else:
		var ty = vp.y * 0.22
		var t1 = "보이스감독"
		var fs1 = int(vp.y * 0.11)
		var w1 = font.get_string_size(t1, HORIZONTAL_ALIGNMENT_LEFT, -1, fs1).x
		draw_string(font, Vector2(cx - w1 / 2, ty), t1, HORIZONTAL_ALIGNMENT_LEFT, -1, fs1, Color(0.55, 1, 0.45))

func _notification(what):
	if what == NOTIFICATION_RESIZED:
		queue_redraw()
