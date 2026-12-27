extends Node

func _ready():
	var scene = load("res://main.tscn").instantiate()
	add_child(scene)
	var wait = 8.0
	var args = OS.get_cmdline_user_args()
	if args.size() > 0:
		wait = float(args[0])
	await get_tree().create_timer(wait).timeout
	await RenderingServer.frame_post_draw
	var img = get_viewport().get_texture().get_image()
	img.save_png("cap.png")
	print("CAPTURED ", img.get_width(), "x", img.get_height())
	get_tree().quit()
