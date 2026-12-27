extends PanelContainer

# 2단계 지휘부 패널 (JS cmdzone 이식) — 1단계: 주어 선택 / 2단계: 명령 / 하위목록: 대인마크·교체·포지션
# 버튼은 음성 명령 문자열을 조합해 Sim.parseAndRun에 넣는 프론트엔드일 뿐

var ui_stage = 1
var ui_list = ""  # "" | "opp" | "bench" | "pos"
var touch = {"team": "", "num": -1, "grp": ""}  # team: "B"|"G"|"R"|""

var head_title: Label = null
var back_btn: Button = null
var cd_tag: Label = null
var body_scroll: ScrollContainer = null
var body: VBoxContainer = null
var grid: GridContainer = null
var pl_bars = []  # [barbg, bar, val, player] 갱신용
var live_btns = []  # [btn, "tac", key] 전술 하이라이트 갱신용

const GROUPS = {"DF": {"label": "🛡 수비수", "name": "수비수"}, "MF": {"label": "⚙ 미드", "name": "미드필더"}, "FW": {"label": "⚡ 공격수", "name": "공격수"}}
const POS_NAMES = {"DF": "수비수", "MF": "미드필더", "FW": "공격수"}

func _ready() -> void:
	custom_minimum_size = Vector2(300, 0)
	size_flags_vertical = Control.SIZE_EXPAND_FILL
	var sb = StyleBoxFlat.new()
	sb.bg_color = Color(0.04, 0.09, 0.12, 0.92)
	sb.set_corner_radius_all(10)
	sb.set_content_margin_all(8)
	add_theme_stylebox_override("panel", sb)
	var vb = VBoxContainer.new()
	vb.add_theme_constant_override("separation", 6)
	add_child(vb)
	var hb = HBoxContainer.new()
	hb.add_theme_constant_override("separation", 6)
	vb.add_child(hb)
	back_btn = Button.new()
	back_btn.text = "← 주어"
	back_btn.add_theme_font_size_override("font_size", 13)
	back_btn.pressed.connect(back_step)
	hb.add_child(back_btn)
	head_title = Label.new()
	head_title.text = "👤 주어 선택"
	head_title.add_theme_font_size_override("font_size", 15)
	head_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hb.add_child(head_title)
	cd_tag = Label.new()
	cd_tag.add_theme_font_size_override("font_size", 12)
	cd_tag.add_theme_color_override("font_color", Color(1, 0.8, 0.4))
	hb.add_child(cd_tag)
	body_scroll = ScrollContainer.new()
	body_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	body_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	vb.add_child(body_scroll)
	body = VBoxContainer.new()
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body_scroll.add_child(body)
	render_stage()

func blue_by_num(n):
	for p in Sim.blue:
		if p.num == n:
			return p
	return null

func grp_players(role):
	var out = []
	for p in Sim.blue:
		if p.on and p.role == role:
			out.append(p)
	return out

func subject_label() -> String:
	if touch.team == "B" and touch.num > 0:
		var p = blue_by_num(touch.num)
		if p:
			return "🎯 %d번 %s" % [p.num, p.name]
	if touch.team == "G" and GROUPS.has(touch.grp):
		var nums = []
		for p in grp_players(touch.grp):
			nums.append(str(p.num))
		return "%s (%s번)" % [GROUPS[touch.grp].label, "·".join(nums)]
	return "🌐 전체"

func go_stage1() -> void:
	ui_stage = 1
	ui_list = ""
	touch = {"team": "", "num": -1, "grp": ""}
	render_stage()

func select_subject(team, num = -1, grp = "") -> void:
	ui_list = ""
	ui_stage = 2
	if team == "ALL":
		touch = {"team": "", "num": -1, "grp": ""}
		Sim.toast("🌐 전체 — 팀 명령을 고르세요")
	elif team == "G":
		if grp_players(grp).is_empty():
			Sim.toast("출장 중인 선수가 없어요")
			go_stage1()
			return
		touch = {"team": "G", "num": -1, "grp": grp}
		Sim.toast(GROUPS[grp].label + " — 명령을 고르세요")
	else:
		var p = blue_by_num(num)
		if not p or not p.on:
			Sim.toast("출장 중인 선수를 고르세요")
			go_stage1()
			return
		touch = {"team": "B", "num": num, "grp": ""}
		Sim.toast("🎯 %d번 %s — 명령을 고르세요" % [p.num, p.name])
	render_stage()

func open_sub_list(kind) -> void:
	if touch.team != "B" or touch.num <= 0:
		Sim.toast("우리 선수를 먼저 고르세요")
		return
	if kind == "bench" and not Sim.blue.any(func(p): return not p.on):
		Sim.toast("벤치에 들어갈 선수가 없어요")
		return
	ui_list = kind
	render_stage()

func back_step() -> void:
	if ui_list != "":
		ui_list = ""
		render_stage()
		return
	go_stage1()

# 피치에서 선수 탭 (main.gd 클릭 연동) — JS tapPlayer 이식
func tap_player(p) -> void:
	if p.team == 'B':
		if touch.team == "R" and touch.num > 0:
			run_cmd("%d번 상대 %d번 대인마크" % [p.num, touch.num])
			return
		touch = {"team": "B", "num": p.num, "grp": ""}
		ui_stage = 2
		ui_list = ""
		render_stage()
		Sim.toast("🎯 %d번 %s — 명령을 고르세요" % [p.num, p.name])
		visible = true
		return
	if touch.team == "B" and touch.num > 0:
		run_cmd("%d번 상대 %d번 대인마크" % [touch.num, p.num])
		return
	if touch.team == "R" and touch.num == p.num:
		touch = {"team": "", "num": -1, "grp": ""}
		render_stage()
		Sim.toast("상대 선택 해제")
		return
	touch.team = "R"
	touch.num = p.num
	Sim.toast("상대 %d번 지목 — 우리 선수를 탭하면 대인마크" % p.num)

func run_cmd(raw) -> void:
	Sim.parseAndRun(raw)
	ui_stage = 1
	ui_list = ""
	touch = {"team": "", "num": -1, "grp": ""}
	render_stage()

func press_cmd(cmd, kind) -> void:
	var raw
	if kind == "tactic":
		raw = cmd
	elif kind == "teamact":
		raw = "전체 " + cmd
	elif kind == "act":
		if touch.team == "G" and GROUPS.has(touch.grp):
			raw = GROUPS[touch.grp].name + " " + cmd
		elif touch.team == "B" and touch.num > 0:
			raw = "%d번 %s" % [touch.num, cmd]
		else:
			raw = "전체 " + cmd
	else:
		raw = cmd
	run_cmd(raw)

func mk_btn(text, fs = 14) -> Button:
	var b = Button.new()
	b.text = text
	b.add_theme_font_size_override("font_size", fs)
	b.custom_minimum_size = Vector2(0, 40)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.clip_text = true
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	var sb = StyleBoxFlat.new()
	sb.bg_color = Color(0.1, 0.16, 0.22, 0.95)
	sb.set_corner_radius_all(7)
	sb.set_content_margin_all(7)
	b.add_theme_stylebox_override("normal", sb)
	var sh = sb.duplicate()
	sh.bg_color = Color(0.16, 0.26, 0.34, 1)
	b.add_theme_stylebox_override("hover", sh)
	return b

func clear_body() -> void:
	for c in body.get_children():
		c.queue_free()
	pl_bars.clear()
	live_btns.clear()
	grid = null

func new_grid(cols) -> GridContainer:
	var g = GridContainer.new()
	g.columns = cols
	g.add_theme_constant_override("h_separation", 6)
	g.add_theme_constant_override("v_separation", 6)
	g.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body.add_child(g)
	return g

func render_stage() -> void:
	clear_body()
	back_btn.visible = ui_stage == 2
	if ui_stage == 1:
		head_title.text = "👤 주어 선택"
		render_stage1()
		return
	render_stage2()

func render_stage1() -> void:
	grid = new_grid(3)
	var allb = mk_btn("🌐 전체\n팀 전술·공통", 13)
	allb.pressed.connect(func(): select_subject("ALL"))
	grid.add_child(allb)
	for role in ["DF", "MF", "FW"]:
		var ps = grp_players(role)
		var nums = []
		for p in ps:
			nums.append(str(p.num))
		var gb = mk_btn("%s\n%s번" % [GROUPS[role].label, "·".join(nums) if nums.size() else "없음"], 13)
		var r = role
		gb.pressed.connect(func(): select_subject("G", -1, r))
		grid.add_child(gb)
	for p in Sim.blue:
		if not p.on:
			continue
		var pb = mk_btn("", 13)
		var vb = VBoxContainer.new()
		vb.set_anchors_preset(Control.PRESET_FULL_RECT)
		vb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		pb.add_child(vb)
		var top = Label.new()
		top.text = "%d %s" % [p.num, p.name]
		top.add_theme_font_size_override("font_size", 13)
		top.mouse_filter = Control.MOUSE_FILTER_IGNORE
		vb.add_child(top)
		var stat = HBoxContainer.new()
		stat.mouse_filter = Control.MOUSE_FILTER_IGNORE
		stat.add_theme_constant_override("separation", 4)
		vb.add_child(stat)
		var rl = Label.new()
		rl.text = p.role
		rl.add_theme_font_size_override("font_size", 10)
		rl.add_theme_color_override("font_color", Color(0.7, 0.8, 0.9))
		rl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		stat.add_child(rl)
		var barbg = ColorRect.new()
		barbg.color = Color(0.2, 0.24, 0.28)
		barbg.custom_minimum_size = Vector2(34, 7)
		barbg.mouse_filter = Control.MOUSE_FILTER_IGNORE
		stat.add_child(barbg)
		var bar = ColorRect.new()
		bar.color = Color(0.49, 0.86, 0.6)
		bar.set_anchors_preset(Control.PRESET_FULL_RECT)
		bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
		barbg.add_child(bar)
		var val = Label.new()
		val.add_theme_font_size_override("font_size", 10)
		val.mouse_filter = Control.MOUSE_FILTER_IGNORE
		stat.add_child(val)
		var n = p.num
		pb.pressed.connect(func(): select_subject("B", n))
		grid.add_child(pb)
		pl_bars.append([barbg, bar, val, p])
	var bench = Sim.blue.filter(func(q): return not q.on)
	if bench.size() > 0:
		var names = []
		for b in bench:
			names.append("%d %s" % [b.num, b.name])
		var ib = mk_btn("🪑 벤치 %d명\n%s" % [bench.size(), " · ".join(names)], 11)
		ib.pressed.connect(func(): Sim.toast("교체하려면 선수를 고른 뒤 🔄교체를 누르세요"))
		grid.add_child(ib)

func render_stage2() -> void:
	var p = blue_by_num(touch.num) if touch.team == "B" else null
	var grp = touch.grp if touch.team == "G" and GROUPS.has(touch.grp) else ""
	if ui_list == "opp" and p:
		head_title.text = subject_label() + " → 상대"
		back_btn.text = "← 명령"
		grid = new_grid(3)
		for o in Sim.red:
			if o.get("on", true) == false:
				continue
			var mk = null
			for q in Sim.blue:
				if q.on and q.markId == o.num:
					mk = q
					break
			var txt = "%d %s\n%s%s" % [o.num, o.name, o.role, (" · 🎯%d번 마크중" % mk.num) if mk else ""]
			var ob = mk_btn(txt, 12)
			var onum = o.num
			ob.pressed.connect(func(): run_cmd("%d번 상대 %d번 대인마크" % [touch.num, onum]))
			grid.add_child(ob)
		return
	if ui_list == "pos" and p:
		head_title.text = subject_label() + " → 포지션"
		back_btn.text = "← 명령"
		grid = new_grid(3)
		for role in ["DF", "MF", "FW"]:
			var cnt = Sim.blue.filter(func(q): return q.on and q.role == role).size()
			var txt = "%s%s\n%s · 현재 %d명" % [POS_NAMES[role], " · 현재" if p.role == role else "", role, cnt]
			var pb2 = mk_btn(txt, 12)
			var r = role
			pb2.pressed.connect(func(): run_cmd("%d번 %s로" % [touch.num, POS_NAMES[r]]))
			grid.add_child(pb2)
		return
	if ui_list == "bench" and p:
		head_title.text = subject_label() + " → 교체"
		back_btn.text = "← 명령"
		grid = new_grid(2)
		for b in Sim.blue:
			if b.on:
				continue
			var txt = "%d %s\n%s · 체력 %d%s" % [b.num, b.name, b.role, int(b.st), " · 쌩쌩" if b.st >= 90 else ""]
			var bb = mk_btn(txt, 12)
			var inum = b.num
			bb.pressed.connect(func(): run_cmd("%d번 나가고 %d번 들어가" % [touch.num, inum]))
			grid.add_child(bb)
		return
	back_btn.text = "← 주어"
	if p:
		head_title.text = "🎯 %d번 %s" % [p.num, p.name]
		grid = new_grid(3)
		for c in [["패스해", "⚽패스해"], ["슛 때려", "🔥슛 때려"], ["박스 침투", "📦박스 침투"], ["지연 수비", "🛡수비 집중"], ["잘했어", "👍칭찬"], ["제대로 해", "💢질책"]]:
			var cb = mk_btn(c[1], 13)
			var cmd = c[0]
			cb.pressed.connect(func(): press_cmd(cmd, "act"))
			grid.add_child(cb)
		for c in [["🎯대인마크", "opp"], ["🔄교체", "bench"], ["🔀포지션", "pos"]]:
			var sb2 = mk_btn(c[0], 13)
			var k = c[1]
			sb2.pressed.connect(func(): open_sub_list(k))
			grid.add_child(sb2)
		return
	if grp != "":
		head_title.text = subject_label()
		grid = new_grid(3)
		for c in [["패스해", "⚽패스해"], ["슛 때려", "🔥슛 때려"], ["박스 침투", "📦박스 침투"], ["수비 집중", "🛡수비 집중"], ["잘했어", "👍칭찬"], ["제대로 해", "💢질책"]]:
			var cb = mk_btn(c[1], 13)
			var cmd = c[0]
			cb.pressed.connect(func(): press_cmd(cmd, "act"))
			grid.add_child(cb)
		return
	head_title.text = "🌐 전체"
	grid = new_grid(2)
	var tacs = [
		["전방 압박", "⚡전방 압박", "press"], ["지연 수비", "🛡지연 수비", "delay"],
		["시간 끌어", "⏱시간 끌어", "timekill"], ["사이드로 벌려", "↔벌려", "widthP"],
		["간격 좁혀", "↕좁혀", "widthM"], ["원터치로 돌려", "원터치", "onetouch"],
		["라인 올려", "▲라인 업", "lineUp"], ["라인 내려", "▼라인 다운", "lineDn"],
	]
	for c in tacs:
		var tb = mk_btn(c[1], 13)
		var cmd = c[0]
		tb.pressed.connect(func(): press_cmd(cmd, "tactic"))
		grid.add_child(tb)
		live_btns.append([tb, "tac", c[2]])
	for c in [["잘했어", "👍전체 칭찬"], ["제대로 해", "💢전체 질책"]]:
		var cb = mk_btn(c[1], 13)
		var cmd = c[0]
		cb.pressed.connect(func(): press_cmd(cmd, "teamact"))
		grid.add_child(cb)
	for f in ["4-4-2", "4-3-3", "3-5-2", "5-3-2", "3-4-3", "4-5-1"]:
		var fb = mk_btn("📐" + f, 13)
		var fm = f
		fb.pressed.connect(func(): press_cmd("포메이션 " + fm, "tactic"))
		grid.add_child(fb)

func _process(_delta) -> void:
	if not visible:
		return
	for e in pl_bars:
		var p = e[3]
		if not is_instance_valid(e[0]):
			continue
		var frac = clampf(p.st / maxf(1, p.maxSt), 0, 1)
		e[0].size.x = maxf(4, 34 * frac)
		e[1].color = Color(0.49, 0.86, 0.6) if frac > 0.5 else (Color(1, 0.83, 0.37) if frac > 0.25 else Color(0.96, 0.36, 0.36))
		e[2].text = str(int(p.st))
	cd_tag.text = ("⏳콜 %d초" % int(ceil(Sim.G.cooldown))) if Sim.G.get("cooldown", 0) > 0 else ""
	var T = Sim.G.get("tactic", {})
	for e in live_btns:
		if not is_instance_valid(e[0]):
			continue
		var on = false
		match e[2]:
			"press": on = T.get("press", 0) > 0
			"delay": on = T.get("delay", false)
			"timekill": on = T.get("timekill", false)
			"onetouch": on = T.get("onetouch", false)
			"widthP": on = T.get("width", 0) > 0
			"widthM": on = T.get("width", 0) < 0
			"lineUp": on = T.get("line", 0) > 0
			"lineDn": on = T.get("line", 0) < 0
		e[0].modulate = Color(0.6, 1, 0.7) if on else Color.WHITE
