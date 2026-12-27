extends Node2D

# 스프라이트 전용 그리기 노드 — 레드팀 셰이더 머티리얼이 이 노드에만 적용돼
# 부모의 그림자·오로라·링 드로잉이 셰이더 영향을 받지 않게 분리
var cur = null  # {"t": tex, "src": Rect2, "dst": Rect2}

func _draw() -> void:
	if cur and cur.t:
		draw_texture_rect_region(cur.t, cur.dst, cur.src)
