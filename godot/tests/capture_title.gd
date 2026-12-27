extends Node

func _ready():
	var scene = load("res://main.tscn").instantiate()
	add_child(scene)
	await get_tree().create_timer(2.0).timeout
	Sim.G.powerB = 63.0
	await get_tree().create_timer(0.5).timeout
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png("cap.png")
	print("CAPTURED")
	get_tree().quit()
