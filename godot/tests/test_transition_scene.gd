extends Node

func _ready() -> void:
	await get_tree().process_frame
	var title = load("res://title.tscn").instantiate()
	get_tree().root.add_child.call_deferred(title)
	await get_tree().create_timer(0.5).timeout
	title._on_diff(3)
	title._on_start()
	await get_tree().create_timer(2.5).timeout
	var sc = get_tree().current_scene
	print("NOW SCENE:", sc.scene_file_path if sc else "NULL")
	print("DIFF:", Sim.G.diffDelta, " PLAYERS:", Sim.players.size(), " HALF:", Sim.G.half)
	print("TRANSITION DONE")
	get_tree().quit()
