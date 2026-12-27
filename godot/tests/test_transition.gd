extends SceneTree

func _init() -> void:
	var title = load("res://title.tscn").instantiate()
	root.add_child(title)
	await create_timer(0.3).timeout
	# 시작 버튼 직접 트리거
	title._on_diff(3)
	title._on_start()
	await create_timer(2.0).timeout
	var sc = current_scene
	print("SCENE:", sc.scene_file_path if sc else "NULL")
	if sc and sc.scene_file_path.ends_with("main.tscn"):
		print("HALF:", Sim.G.half, " CLOCK:", Sim.G.clock, " DIFF:", Sim.G.diffDelta)
		print("PLAYERS:", Sim.players.size(), " BALL:", Sim.ball.x != null)
	print("TRANSITION TEST DONE")
	quit()
