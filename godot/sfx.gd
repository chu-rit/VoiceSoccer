extends Node

# 효과음 재생 — JS sfx() 이식 (베이크된 wav 재생, 풀 방식)
# Sim.sfx_sig 시그널을 받아 재생 — sim 쪽 호출부는 이미 이식돼 있음
var streams = {}
var pool = []
var idx = 0
const POOL_SIZE = 10

func _ready() -> void:
	var dir = DirAccess.open("res://assets/sfx")
	if dir:
		for f in dir.get_files():
			if f.ends_with(".wav"):
				streams[f.get_basename()] = load("res://assets/sfx/" + f)
	for i in range(POOL_SIZE):
		var p = AudioStreamPlayer.new()
		p.bus = "Master"
		add_child(p)
		pool.append(p)
	Sim.sfx_sig.connect(play)

func play(name, _vol_db = 0.0) -> void:
	if not streams.has(name):
		return
	var p = pool[idx]
	idx = (idx + 1) % POOL_SIZE
	p.stream = streams[name]
	p.play()
