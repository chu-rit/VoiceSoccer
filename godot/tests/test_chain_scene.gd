extends Node

func _ready() -> void:
	Sim.reset_G()
	Sim.build_squads()
	Sim.placeFormation()
	Sim.G.phase = "play"
	Sim.resetKickoff("B")
	var vi = preload("res://voice_input.gd").new()
	add_child(vi)
	# UDP 바인드만 (프로세스는 띄우지 않음)
	vi.udp.bind(49317)
	vi.enabled = true
	vi.active = true
	# 가짜 음성 패킷 주입
	var sender = PacketPeerUDP.new()
	sender.set_dest_address("127.0.0.1", 49317)
	await get_tree().create_timer(0.1).timeout
	sender.put_packet("P:슛".to_utf8_buffer())
	await get_tree().create_timer(0.1).timeout
	vi._process(0)  # 수동 폴링
	print("chain1: urgentCmd on carrier? ctrl=", Sim.G.ctrl.num if Sim.G.ctrl else -1)
	if Sim.G.ctrl and Sim.G.ctrl.team == 'B':
		print("carrier urgentCmd=", Sim.G.ctrl.urgentCmd)
	sender.put_packet("F:구번 패스해".to_utf8_buffer())
	await get_tree().create_timer(0.1).timeout
	vi._process(0)
	var p9 = null
	for q in Sim.blue:
		if q.num == 9: p9 = q
	print("chain2: p9 bubble=", p9.bubble if p9 else "none", " buffUntil=", p9.buffUntil if p9 else -1)
	print("CHAINTEST DONE")
	get_tree().quit(0)
