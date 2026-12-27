extends Node2D

# 경기 중 마커들 — JS render() 묶음13 이식 (월드 유닛 좌표)
# px 크기를 vScale로 나눈 값: s/vScale = 1/2.7

func _process(_delta):
	queue_redraw()

func _draw() -> void:
	var k = 1.0 / 2.7  # JS px→월드 변환 (sprScale 기준)
	# 스프린트 흙먼지 — 달리는 선수 발밑 뒤쪽 픽셀 2점
	for p in Sim.onField():
		var spd = Vector2(p.vx, p.vy).length()
		if not (p.sprint and spd > 5):
			continue
		var ux = p.vx / spd
		var uy = p.vy / spd
		for i in range(2):
			var ph = fmod(Sim.absT * 9 + p.num * 0.37 + i * 0.5, 1.0)
			var back = (13 + ph * 9) * k * 2.7 / 2.7  # px→월드: (13+ph*9)/2.7
			back = (13 + ph * 9) / 2.7
			var side = (1 if i else -1) * (1 + ph * 2.5) / 2.7
			var dxp = p.x - ux * back - uy * side
			var dyp = p.y - uy * back * 0.55 + ux * side * 0.55
			var dot = 1.5 / 2.7
			draw_rect(Rect2(dxp - dot / 2, dyp - dot / 2, dot, dot), Color(0.957, 0.925, 0.839, 0.72 * (1 - ph * 0.55)))
	# 대인마크 연결선 (블루 → 레드 대상)
	for p in Sim.onField():
		if p.team != 'B' or p.get("markId") == null:
			continue
		var o = null
		for q in Sim.red:
			if q.num == p.markId and q.on:
				o = q
				break
		if o == null:
			continue
		# 점선 근사: 짧은 세그먼트들
		var a = Vector2(p.x, p.y)
		var c = Vector2(o.x, o.y)
		var dist = a.distance_to(c)
		if dist > 1:
			var n = int(dist / 0.9)
			for i in range(n):
				if i % 2 == 0:
					var t1 = i / float(n)
					var t2 = minf(1, (i + 0.6) / float(n))
					draw_line(a.lerp(c, t1), a.lerp(c, t2), Color(1, 0.83, 0.37, 0.4), 0.28)
		draw_arc(c, 12.0 / 2.7, 0, TAU, 20, Color(0.96, 0.36, 0.36, 0.9), 0.35)
	# 볼 소유 링
	if Sim.G.ctrl and Sim.G.ctrl.get("on", true):
		var c = Vector2(Sim.G.ctrl.x, Sim.G.ctrl.y)
		var col = Color(0.37, 0.74, 1, 0.95) if Sim.G.ctrl.team == 'B' else Color(1, 0.5, 0.5, 0.95)
		_ring(c, 13.5 / 2.7, col, 0.45)
	# 패스 받을 선수 삼각형 + 링
	var pt = Sim.G.ball.get("passTo")
	if pt and pt.get("on", true) and pt != Sim.G.ctrl:
		var c2 = Vector2(pt.x, pt.y)
		var bob = sin(Sim.absT * 7) * 1.6 / 2.7
		var ty = c2.y - 34.0 / 2.7 + bob
		var tri = PackedVector2Array([
			Vector2(c2.x - 5.0 / 2.7, ty), Vector2(c2.x + 5.0 / 2.7, ty), Vector2(c2.x, ty + 7.0 / 2.7)
		])
		draw_colored_polygon(tri, Color(0.65, 1, 0.48, 0.95))
		_ring(c2, 11.0 / 2.7, Color(0.65, 1, 0.48, 0.55), 0.3)
	# 세트피스 지점 링
	if Sim.G.setPiece and Sim.G.setPiece.get("spot"):
		var sp2 = Sim.G.setPiece.spot
		var c3 = Vector2(sp2.x if sp2 is Dictionary else sp2[0], sp2.y if sp2 is Dictionary else sp2[1])
		var pr = (9 + sin(Sim.absT * 6) * 1.8) / 2.7
		_ring(c3, pr, Color(1, 1, 1, 0.85), 0.35)

func _ring(c: Vector2, r: float, col: Color, w: float) -> void:
	# 타원 링 (y 스쿼시 0.43)
	var pts = PackedVector2Array()
	for i in range(28):
		var a = i / 28.0 * TAU
		pts.append(c + Vector2(cos(a) * r, sin(a) * r * 0.43))
	for i in range(28):
		draw_line(pts[i], pts[(i + 1) % 28], col, w)
