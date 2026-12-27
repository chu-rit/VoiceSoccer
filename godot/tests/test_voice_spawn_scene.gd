extends Node

var vi = null
var got = []

func _ready() -> void:
	var scene = load("res://main.tscn").instantiate()
	add_child(scene)
	await get_tree().create_timer(1.0).timeout
	vi = scene.get_node_or_null("VoiceInput")
	vi.voice_status.connect(func(m): got.append("STATUS:" + m))
	vi.start()
	# 원본 _process 대신 직접 패킷 로깅 — vi의 소비와 경쟁하므로 매 프레임 직후 읽기
	await get_tree().create_timer(8.0).timeout
	for g in got:
		print("GOT:", g)
	print("UDP leftover:", vi.udp.get_available_packet_count())
	print("DONE")
	get_tree().quit()
