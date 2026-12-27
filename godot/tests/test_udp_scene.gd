extends Node

func _ready() -> void:
	# 1) 기본 바인드(*) 테스트
	var u1 = PacketPeerUDP.new()
	var e1 = u1.bind(49317)
	print("bind* err:", e1)
	# 2) 명시적 IPv4 바인드 테스트
	var u2 = PacketPeerUDP.new()
	var e2 = u2.bind(49318, "0.0.0.0")
	print("bind0.0.0.0 err:", e2)
	var u3 = PacketPeerUDP.new()
	var e3 = u3.bind(49319, "127.0.0.1")
	print("bind127 err:", e3)
	# 파이썬 송신
	OS.execute("C:/Work/ComfyUI_windows_portable/python_embeded/python.exe", PackedStringArray(["-c", "import socket;s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM);[s.sendto(b'PING',('127.0.0.1',p)) for p in (49317,49318,49319)];print('sent')"]), [], true)
	await get_tree().create_timer(1.0).timeout
	print("u1(*):", u1.get_available_packet_count(), " u2(0.0.0.0):", u2.get_available_packet_count(), " u3(127):", u3.get_available_packet_count())
	print("DONE")
	get_tree().quit()
