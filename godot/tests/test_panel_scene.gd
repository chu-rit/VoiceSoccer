extends Node

func _ready() -> void:
	var scene = load("res://main.tscn").instantiate()
	add_child(scene)
	await get_tree().create_timer(1.5).timeout
	var pn = scene.get_node("HudLayer/CmdPanel")
	# 1) 선수 선택 → 패스 명령 E2E
	pn.select_subject("B", 9)
	pn.press_cmd("패스해", "act")
	var p9 = null
	for p in Sim.blue:
		if p.num == 9:
			p9 = p
	print("P9 buff:", p9.buffMult if p9 else "?", " bubble:", p9.bubble if p9 else "?")
	# 2) 전체 전술 명령
	pn.select_subject("ALL")
	pn.press_cmd("전방 압박", "tactic")
	print("TACTIC press:", Sim.G.tactic.get("press", "none"))
	# 3) 포메이션
	pn.press_cmd("포메이션 4-3-3", "tactic")
	print("FORMATION:", Sim.G.get("formation", "?"))
	# 4) 하위목록 렌더
	pn.select_subject("B", 9)
	pn.open_sub_list("bench")
	print("UILIST:", pn.ui_list, " grid kids:", pn.grid.get_child_count() if pn.grid else 0)
	pn.open_sub_list("opp")
	print("UILIST:", pn.ui_list, " grid kids:", pn.grid.get_child_count() if pn.grid else 0)
	# 5) 태클 퀵커맨드
	Sim.tackleOrder()
	print("TACKLEORDER OK")
	print("PANEL TEST DONE")
	get_tree().quit()
