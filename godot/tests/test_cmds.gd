extends SceneTree

func _initialize() -> void:
	var sim = load("res://sim/sim.gd").new()
	root.add_child(sim)
	sim.reset_G()
	sim.build_squads()
	sim.placeFormation()
	sim.build_aliases()
	sim.G.phase = "play"
	sim.resetKickoff("B")
	var cmdSchedule = [
		[5.0, "슛"],
		[8.0, "패스"],
		[11.0, "드리블"],
		[14.0, "뺏어"],
		[17.0, "9번 패스해"],
		[20.0, "전체 압박"],
		[23.0, "라인 올려"],
		[26.0, "칭찬해"],
		[29.0, "5번 상대 9번 마크"],
		[32.0, "태클"],
		[35.0, "전체 칭찬"],
	]
	var ci = 0
	var fired = 0
	for i in 2400:
		sim.update(1.0/60.0)
		if ci < cmdSchedule.size() and sim.absT >= cmdSchedule[ci][0]:
			sim.parseAndRun(cmdSchedule[ci][1])
			fired += 1
			ci += 1
	print("fired=", fired, " absT=", snapped(sim.absT, 0.1), " phase=", sim.G.phase, " score=", sim.G.scoreB, ":", sim.G.scoreR)
	print("redCmd=", sim.G.redCmd, " tacticPress=", sim.G.tactic.press, " line=", sim.G.tactic.line)
	var urg = 0
	var buffed = 0
	for p in sim.onField():
		if p.urgentCmd != null: urg += 1
		if p.buffUntil > sim.absT: buffed += 1
	print("urgentCmds=", urg, " buffed=", buffed)
	print("CMDTEST DONE")
	quit(0)
