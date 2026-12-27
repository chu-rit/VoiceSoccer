extends SceneTree

func _initialize() -> void:
	var sim = load("res://sim/sim.gd").new()
	root.add_child(sim)
	sim.reset_G()
	sim.build_squads()
	sim.placeFormation()
	sim.G.phase = "play"
	sim.resetKickoff("B")
	var halftimeDone = false
	var maxSteps = int((sim.G.HALF * 2 + sim.G.GOLDEN + 200) * 60)
	for i in maxSteps:
		sim.update(1.0/60.0)
		if sim.G.phase == "half" and not halftimeDone:
			halftimeDone = true
			sim.startSecondHalf()
		if sim.G.phase == "shootout":
			# 승부차기 진행
			for k in 12:
				if sim.soKick():
					break
			sim.finishMatch()
		if sim.G.phase == "end":
			break
	print("TEST final: phase=", sim.G.phase, " score=", sim.G.scoreB, ":", sim.G.scoreR, " half=", sim.G.half)
	print("TEST shots=", sim.G.stats.shotsB, ":", sim.G.stats.shotsR)
	print("PASS full match sim" if sim.G.phase == "end" else "FAIL did not reach end")
	quit(0)
