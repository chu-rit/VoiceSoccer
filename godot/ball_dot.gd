extends Node2D

# 축구공 — JS makeBallFrames 8프레임 회전 스프라이트 (11px 셀, sprScale 비율)
# 화면상 월드 유닛 크기: 11/2.7 (JS 볼 너비 = 11*sprScale px, 월드 환산 11/2.7)
const CELL = 11.0
const DRAW_W = 11.0 / 2.7
const LIFT = 1.5

var tex: Texture2D = null

func _ready() -> void:
	texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	tex = load("res://assets/sprites/ball_frames.png")

func _process(_delta):
	var b = Sim.G.ball
	position = Vector2(b.x, b.y)
	queue_redraw()

func _draw() -> void:
	var b = Sim.G.ball
	# JS drawShadow(ball) — R_BALL*1.6, 2중 타원
	var z = b.z
	var sc = 1.0 / (1.0 + z * 0.1)
	var rx = C.R_BALL * 1.6 * sc
	var al = maxf(0.04, 0.5 / (1.0 + z * 0.55))
	for layer in [[1.45, al * 0.35], [1.0, al]]:
		var pts = PackedVector2Array()
		for i in range(10):
			var a = i / 10.0 * TAU
			pts.append(Vector2(cos(a) * rx * layer[0] + z * 0.16, sin(a) * rx * 0.55 * layer[0] + z * 0.2))
		draw_colored_polygon(pts, Color(0, 0, 0, layer[1]))
	# 높은 공 지점 링 (JS yellow ellipse)
	if b.z > 0.4:
		draw_arc(Vector2.ZERO, C.R_BALL * 2.2, 0, TAU, 20, Color(1, 0.83, 0.37, 0.5), 0.15)
	var zoff = -b.z * LIFT
	var f = int(floor(b.spin / (PI / 4.0))) % 8
	f = ((f % 8) + 8) % 8
	var dst = Rect2(-DRAW_W / 2.0, zoff - DRAW_W / 2.0, DRAW_W, DRAW_W)
	draw_texture_rect_region(tex, dst, Rect2(CELL * f, 0, CELL, CELL))
