extends Node

# 음성 입력 — 네이티브: sherpa-onnx 파이썬 헬퍼(UDP) / 웹: JavaScriptBridge Web Speech API
# 인식 텍스트는 normalizeVoiceText를 거쳐 Sim.parseAndRun으로

signal voice_status(msg)
signal voice_transcript(txt, is_final)

var udp = PacketPeerUDP.new()
var voice_proc_pid = -1
var enabled = false
var VN = null
var last_partial = ""
var last_fired_text = ""
var last_fire_t = 0.0
var web_mode = false
var active = false

const UDP_PORT = 49317
const PY = "C:/Work/ComfyUI_windows_portable/python_embeded/python.exe"

func _ready() -> void:
	VN = load("res://sim/voice_norm.gd")

func start() -> void:
	if active:
		return
	active = true
	if OS.has_feature("web"):
		_start_web()
	else:
		_start_native()

func stop() -> void:
	active = false
	enabled = false
	if voice_proc_pid > 0:
		OS.kill(voice_proc_pid)
		voice_proc_pid = -1
	udp.close()
	voice_status.emit("음성 지휘 중지")

func _start_native() -> void:
	var err = udp.bind(UDP_PORT)
	if err != OK:
		voice_status.emit("UDP 바인드 실패 — 게임이 두 개 떠있을 수 있어요")
		return
	# 좀비 음성서버 정리 — 이전 세션에서 안 죽고 남은 프로세스가 마이크를 잡고 있으면 인식 불가
	OS.execute("powershell", PackedStringArray(["-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"Name='python.exe'\" | Where-Object {$_.CommandLine -match 'voice_server_udp'} | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"]), [], false)
	var dir = ProjectSettings.globalize_path("res://voice")
	var args = PackedStringArray([
		"-X", "utf8",
		dir + "/voice_server_udp.py",
		dir + "/sherpa-onnx-streaming-zipformer-korean-2024-06-16",
	])
	voice_proc_pid = OS.create_process(PY, args)
	if voice_proc_pid <= 0:
		voice_status.emit("음성 서버 시작 실패 — python 경로 확인")
		return
	enabled = true
	voice_status.emit("🎙 음성 지휘 준비 중… (모델 로드 2~3초)")

func _start_web() -> void:
	web_mode = true
	if not OS.has_feature("web"):
		return
	enabled = true
	# 웹 브릿지는 export 시 index shell에 webspeech 핸들러가 있어야 함 — export 단계에서 주입
	voice_status.emit("🎙 웹 음성 지휘 (브라우저 인식)")

# 웹에서 JS가 호출하는 엔트리 — JavaScriptBridge 콜백으로 연결
func on_web_voice_text(txt, is_final) -> void:
	var norm = VN.normalizeVoiceText(str(txt))
	if bool(is_final):
		_fire(norm, true)
	elif _is_complete_command(norm):
		_fire(norm, false)

func _process(_delta: float) -> void:
	if not active or web_mode:
		return
	while udp.get_available_packet_count() > 0:
		var pkt = udp.get_packet()
		var line = pkt.get_string_from_utf8().strip_edges()
		if line == "READY":
			voice_status.emit("🎙 음성 지휘 중 — 명령을 말하세요")
			continue
		if line.begins_with("P:"):
			last_partial = line.substr(2)
			voice_transcript.emit(last_partial, false)
			# 중간 결과라도 완성된 명령이면 즉시 실행 (JS interim fast-path)
			var norm = VN.normalizeVoiceText(last_partial)
			if _is_complete_command(norm):
				_fire(norm, false)
		elif line.begins_with("F:"):
			var final = line.substr(2)
			last_partial = ""
			if final.strip_edges() != "":
				voice_transcript.emit(final, true)
			var norm = VN.normalizeVoiceText(final)
			_fire(norm, true)

func _is_complete_command(norm) -> bool:
	# JS voiceIsComplete 단순화판: 주어 생략 명령 또는 번호/이름+명령 조합이면 완성
	if norm == "":
		return false
	var solo = ['슛','패스','드리블','뺏어','태클']
	for s in solo:
		if norm == s:
			return true
	# 번호+명령
	if _re("\\d{1,2}번").search(norm):
		for kw in ['패스','슛','드리블','마크','칭찬','질책','박스']:
			if kw in norm:
				return true
	for kw in ['라인 업','라인 다운','전방 압박','압박 해제','폭 넓게','폭 좁게']:
		if kw in norm:
			return true
	return false

var _re_cache = {}
func _re(p):
	if not _re_cache.has(p):
		var r = RegEx.new()
		r.compile(p)
		_re_cache[p] = r
	return _re_cache[p]

func _fire(norm, is_final) -> void:
	if norm == "" or norm.length() < 1:
		return
	# 같은 텍스트 1.2초 내 중복 실행 방지
	var now = Time.get_ticks_msec() / 1000.0
	if norm == last_fired_text and now - last_fire_t < 1.2:
		return
	last_fired_text = norm
	last_fire_t = now
	Sim.parseAndRun(norm)

func _exit_tree() -> void:
	stop()
