extends SceneTree

# 게임 실행 후 N초 뒤 뷰포트 캡처 → cap.png
func _init():
	var scene = load("res://main.tscn").instantiate()
	root.add_child(scene)
	var wait = 8.0
	if OS.get_cmdline_user_args().size() > 0:
		wait = float(OS.get_cmdline_user_args()[0])
	var t = 0.0
	while t < wait:
		await process_frame
		t += 1.0 / 60.0
	await process_frame
	var img = root.get_viewport().get_texture().get_image()
	img.save_png("cap.png")
	print("CAPTURED ", img.get_width(), "x", img.get_height())
	quit()
