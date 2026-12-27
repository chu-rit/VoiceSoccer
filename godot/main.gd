extends Node2D

# VoiceSoccer Godot — 렌더러 + 게임 쉘
# 시뮬레이션은 Sim autoload(피치 단위 좌표계), 렌더링은 PPM 배율 월드 노드

const PPM = 8.0  # 피치 1유닛(0.5m) 당 픽셀

var world: Node2D
var pitch_node: Node2D
var actors: Node2D
var ball_node: Node2D
var cam: Camera2D
var player_nodes = {}  # player dict -> Node2D (dict 해시 키 대신 num+team 사용)
var panel: Control = null
var time_acc = 0.0

# 피치 탭 — 가장 가까운 선수 지목 (JS 탭 지휘 이식): 우리 선수 탭=주어 선택, 상대 탭=대인마크 흐름
func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if not panel:
			return
		var wp = get_viewport().get_mouse_position()
		var world_pos = get_viewport().get_canvas_transform().affine_inverse() * wp
		var pitch_pos = world_pos / PPM
		var best = null
		var bd = 1e9
		for p in Sim.onField():
			if not p.on:
				continue
			var d = Vector2(p.x, p.y).distance_to(pitch_pos)
			if d < bd:
				bd = d
				best = p
		if best and bd < 7.0:  # JS 26*sprScale 근사 — 피치 유닛으로 약 7
			panel.visible = true
			panel.tap_player(best)

func _ready() -> void:
	var keep_diff = Sim.G.get("diffDelta", 0)
	Sim.reset_G()
	Sim.setDifficulty(keep_diff)
	Sim.build_squads()
	Sim.placeFormation()
	Sim.G.phase = "play"
	Sim.resetKickoff("B")

	world = Node2D.new()
	world.scale = Vector2(PPM, PPM)
	add_child(world)

	pitch_node = preload("res://pitch.gd").new()
	world.add_child(pitch_node)

	var markers = preload("res://markers.gd").new()
	world.add_child(markers)

	actors = Node2D.new()
	world.add_child(actors)
	for p in Sim.all_players():
		if not p.on:
			continue
		var n = preload("res://player_sprite.gd").new()
		n.p = p
		actors.add_child(n)
		player_nodes[str(p.team, p.num)] = n

	ball_node = preload("res://ball_dot.gd").new()
	world.add_child(ball_node)

	cam = Camera2D.new()
	add_child(cam)
	cam.make_current()
	_fit_zoom()
	get_viewport().size_changed.connect(_fit_zoom)
	# 카메라 한계: 피치 + 마진
	var m = 8 * PPM
	cam.limit_left = -m
	cam.limit_top = -m
	cam.limit_right = int((C.FW + 8) * PPM)
	cam.limit_bottom = int((C.FH + 8) * PPM)
	cam.position_smoothing_enabled = true
	cam.position_smoothing_speed = 6.0

	var voice = preload("res://voice_input.gd").new()
	voice.name = "VoiceInput"
	add_child(voice)

	var layer = CanvasLayer.new()
	layer.name = "HudLayer"
	add_child(layer)
	var hud = preload("res://hud.gd").new()
	hud.main = self
	layer.add_child(hud)
	hud.cam = cam
	# 지휘부 패널 (우측 서랍 — 기본 숨김, 📋 토글)
	panel = preload("res://cmdpanel.gd").new()
	panel.name = "CmdPanel"
	panel.set_anchors_preset(Control.PRESET_CENTER_RIGHT)
	panel.offset_left = -316
	panel.offset_right = -8
	panel.offset_top = -290
	panel.offset_bottom = 290
	panel.visible = false
	layer.add_child(panel)

# JS computeView 이식: 화면에 월드 114.7u(가로)·77.2u(세로) 중 제약 큰 쪽이 보이게
func _fit_zoom() -> void:
	var vp = get_viewport().get_visible_rect().size
	if vp.x < 10 or vp.y < 10:
		return
	var z = minf(vp.x / (114.7 * PPM), vp.y / (77.2 * PPM))
	cam.zoom = Vector2(z, z)

func _process(delta: float) -> void:
	# 고정 스텝 시뮬레이션 (60Hz)
	time_acc += delta
	var step = 1.0 / 60.0
	var guard = 0
	while time_acc >= step and guard < 5:
		Sim.update(step)
		time_acc -= step
		guard += 1
	# 액터 위치 갱신 (피치 좌표 → 월드 픽셀은 scale이 처리)
	for key in player_nodes:
		player_nodes[key].queue_redraw()
	ball_node.queue_redraw()
	pitch_node.queue_redraw()
	# 카메라: 볼 추적
	var b = Sim.G.ball
	var target = Vector2(b.x, b.y) * PPM
	cam.global_position = cam.global_position.lerp(target, minf(1, delta * 5))
