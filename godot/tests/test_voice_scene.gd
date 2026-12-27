extends Node

func _ready() -> void:
	var VN = load("res://sim/voice_norm.gd")
	Sim.reset_G()
	Sim.build_squads()
	var cases = [
		["슛", "슛"],
		["패스", "패스"],
		["페스", "패스"],
		["싷", "슛"],
		["구번 패스", "9번 패스"],
		["일번 슛", "1번 슛"],
		["라인 올려", "라인 업"],
		["라임 업", "라인 업"],
		["전체 칭찬해", "전체 칭찬"],
		["빼서", "뺏어"],
		["수비수에서", "수비수 태클"],
		["드리불", "드리블"],
		["태클", "뺏어"],
		["9번패스해", "9번 패스"],
		["공격수 압박", "공격수 전방 압박"],
	]
	var passN = 0
	for c in cases:
		var got = VN.normalizeVoiceText(c[0])
		var ok = got == c[1]
		if ok: passN += 1
		print(("PASS " if ok else "FAIL ") + c[0] + " -> [" + got + "]" + ("" if ok else "  expect [" + c[1] + "]"))
	print("VOICETEST ", passN, "/", cases.size())
	get_tree().quit(0)
