extends Node
## Sim autoload — VoiceSoccer JS 로직 1:1 이식 (커스텀 물리, 고도 물리엔진 미사용)

var absT: float = 0.0

# ---------- squad ----------
func mk_player(num, name, role, base, per, team) -> Dictionary:
	return {"num": num, "name": name, "role": role, "per": per, "team": team,
		"spd": base[0], "pass": base[1], "shoot": base[2], "def": base[3],
		"st": 100.0, "maxSt": 100.0, "sprint": false, "sprintCtx": "idle", "exhausted": false, "mental": 100.0,
		"x": 0.0, "y": 0.0, "z": 0.0, "vx": 0.0, "vy": 0.0, "vz": 0.0, "dvx": 0.0, "dvy": 0.0,
		"bubble": null, "bubbleT": 0.0, "buffUntil": 0.0, "buffMult": 1.0, "buffBonus": 0, "buffTier": 0, "buffKind": "",
		"passIgnoreUsed": false, "scoldCount": 0, "lastScoldT": -99.0, "cool": 0.0, "markId": null, "boxMode": false,
		"jumpCd": 0.0, "headCd": 0.0, "kickLock": 0.0, "touchCd": 0.0, "tackleCd": 0.0, "kickAnim": 0.0, "decideT": 0.0, "cmdNow": false, "runDir": null, "urgentCmd": null,
		"slideT": 0.0, "slideCd": 0.0, "downT": 0.0, "sdx": 0.0, "sdy": 0.0, "on": true, "slotI": 0}

var blue: Array = []
var red: Array = []

func build_squads() -> void:
	blue = [
		mk_player(1, '김도율', 'GK', [55,70,40,82], '모범생', 'B'),
		mk_player(2, '박지후', 'DF', [70,72,50,74], '모범생', 'B'),
		mk_player(3, '이준서', 'DF', [76,60,55,80], '투지형', 'B'),
		mk_player(4, '한승우', 'DF', [72,68,48,78], '모범생', 'B'),
		mk_player(5, '조성민', 'DF', [68,64,46,76], '모범생', 'B'),
		mk_player(6, '최민석', 'MF', [74,80,70,58], '독불장군', 'B'),
		mk_player(7, '정하늘', 'MF', [72,84,62,60], '유리멘탈', 'B'),
		mk_player(8, '윤재민', 'MF', [72,78,64,60], '모범생', 'B'),
		mk_player(9, '배도현', 'MF', [70,74,60,62], '투지형', 'B'),
		mk_player(10, '강태양', 'FW', [85,66,84,45], '독불장군', 'B'),
		mk_player(11, '서철수', 'FW', [78,70,76,48], '모범생', 'B'),
		mk_player(12, '강민호', 'FW', [82,64,78,42], '유리멘탈', 'B'),
		mk_player(13, '임하준', 'DF', [70,62,46,74], '모범생', 'B'),
		mk_player(14, '문시우', 'MF', [72,76,58,60], '투지형', 'B'),
	]
	var redNames = {1:'오세림',2:'나도윤',3:'고익현',4:'안재혁',5:'류승민',6:'임태윤',7:'윤도경',8:'유정식',9:'정우진',10:'문성렬',11:'하재구'}
	var rs = [
		[1,'GK',[55,70,40,80],'모범생'], [2,'DF',[72,70,50,76],'모범생'], [3,'DF',[74,64,52,78],'투지형'],
		[4,'DF',[72,66,48,77],'모범생'], [5,'DF',[70,64,50,75],'모범생'], [6,'MF',[75,80,68,58],'독불장군'],
		[7,'MF',[73,78,64,58],'유리멘탈'], [8,'MF',[75,80,68,58],'모범생'], [9,'FW',[82,66,80,46],'독불장군'],
		[10,'MF',[76,82,72,56],'투지형'], [11,'FW',[83,66,82,46],'모범생'],
	]
	red = []
	for r in rs:
		red.append(mk_player(r[0], redNames[r[0]], r[1], r[2], r[3], 'R'))
	for p in blue:
		p.on = p.num <= 11
	for p in red:
		p.on = true
	assignSlots(blue)
	assignSlots(red)
	build_aliases()

func all_players() -> Array:
	return blue + red

func onField() -> Array:
	return all_players().filter(func(p): return p.on != false)

func onFieldBlue() -> Array:
	return blue.filter(func(p): return p.on)

# ---------- game state ----------
var G: Dictionary = {}

func reset_G() -> void:
	G = {
		"phase": "ready", "half": 1, "t": 0.0, "HALF": 90.0, "GOLDEN": 30.0,
		"scoreB": 0, "scoreR": 0,
		"ball": {"x": C.FW/2, "y": C.FH/2, "z": 0.0, "vx": 0.0, "vy": 0.0, "vz": 0.0, "spin": 0.0, "lastTouch": null, "shot": false, "shooter": null, "passTo": null, "gkMissed": null, "barCd": 0.0, "stillT": 0.0, "shotStyle": null},
		"tactic": {"line": 0, "press": 0, "width": 0, "onetouch": false, "timekill": false, "delay": false},
		"cooldown": 0.0,
		"redCmdCd": 4.5, "redCmd": "",
		"powerB": 0.0, "powerR": 0.0,
		"stats": {"shotsB": 0, "shotsR": 0, "posB": 0.0, "posR": 0.0},
		"freeze": 0.0, "banner": "", "bannerT": 0.0, "bannerDur": 0.0,
		"marks": {},
		"so": {"b": [], "r": [], "turn": 0, "done": false},
		"ctrl": null, "gkHold": null, "setPiece": null, "goalNet": null,
		"diffDelta": 0, "freeMode": false, "freeP": null,
	}

const DIFFS = [
	{"delta": -5, "name": '쉬움'},
	{"delta": 0, "name": '보통'},
	{"delta": 3, "name": '어려움'},
	{"delta": 6, "name": '매우 어려움'},
	{"delta": 9, "name": '최상'},
]

func diffInfo(delta):
	for d in DIFFS:
		if d.delta == delta:
			return d
	return DIFFS[1]

func setDifficulty(delta) -> void:
	var found = false
	for d in DIFFS:
		if d.delta == delta:
			found = true
	if not found:
		return
	G.diffDelta = delta

# ---------- formation ----------
const FORM_Y = {
	"GK": [68.0],
	"DF": {3: [28.0,57.0,88.0], 4: [30.0,57.0,79.0,106.0], 5: [22.0,44.0,62.0,80.0,100.0]},
	"MF": {3: [30.0,62.0,95.0], 4: [25.0,56.0,80.0,111.0], 5: [20.0,42.0,60.0,80.0,100.0]},
	"FW": {1: [62.0], 2: [57.0,79.0], 3: [38.0,65.0,92.0]},
}
func formY(role, cnt) -> Array:
	var t = FORM_Y[role]
	if t is Array:
		return t
	for k in [cnt, 5, 4, 3, 2, 1]:
		if t.has(k):
			return t[k]
	return [C.FH/2]

const LINE_X = {"GK": 9.0, "DF": 55.0, "MF": 98.0, "FW": 134.0}

func baseSlot(p) -> Dictionary:
	var bl = p.team == 'B'
	var xs = LINE_X.get(p.role, 55.0)
	var team = blue if p.team == 'B' else red
	var cnt = team.filter(func(q): return q.on and q.role == p.role).size()
	var ys = formY(p.role, cnt)
	var y = ys[clampi(p.slotI, 0, ys.size()-1)]
	if p.role == 'GK':
		y = C.FH / 2
	if bl:
		return {"x": xs, "y": y}
	return {"x": C.FW - xs, "y": C.FH - y}

func slotYSign(p) -> float:
	var team = blue if p.team == 'B' else red
	var cnt = team.filter(func(q): return q.on and q.role == p.role).size()
	var ys = formY(p.role, cnt)
	var y = C.FH/2 if p.role == 'GK' else ys[clampi(p.slotI, 0, ys.size()-1)]
	return -1.0 if y < C.FH/2 else 1.0

func assignSlots(team) -> void:
	for role in ['DF','MF','FW']:
		var i = 0
		for q in team:
			if q.on and q.role == role:
				q.slotI = i
				i += 1

func placeFormation() -> void:
	for p in onField():
		var b = baseSlot(p)
		p.x = b.x; p.y = b.y; p.z = 0.0
		p.vx = 0.0; p.vy = 0.0; p.vz = 0.0; p.dvx = 0.0; p.dvy = 0.0

func targetPos(p) -> Dictionary:
	var b = baseSlot(p)
	var bl = p.team == 'B'
	var ball = G.ball
	var x: float = b.x
	var y: float = b.y
	var follow = 4.0 if p.role == 'GK' else (16.0 if p.role == 'DF' else (26.0 if p.role == 'MF' else 30.0))
	if p.role != 'GK':
		y += (ball.y - C.FH/2) * 0.35
	x += (ball.x - C.FW/2) * (follow / 30.0)
	if p.role == 'FW':
		x = maxf(x, C.FW/2 - 8) if bl else minf(x, C.FW/2 + 8)
	if bl and p.role != 'GK':
		x += G.tactic.line * 11
	var w = G.tactic.width
	if bl and p.role != 'GK':
		y = C.FH/2 + (y - C.FH/2) * (1 + w * 0.35)
	if p.boxMode and bl and p.role != 'GK':
		x = C.clampf(x, C.FW - 40, C.FW - 10)
		y = C.clampf(y, C.FH/2 - 24, C.FH/2 + 24)
	return {"x": C.clampf(x, 3, C.FW - 3), "y": C.clampf(y, 4, C.FH - 4)}

# ---------- misc engine helpers ----------
signal player_say(p, text, dur)
signal banner_sig(msg, dur)
signal toast_sig(msg)
signal sfx_sig(name)
signal halftime_started
signal second_half_started
signal golden_started
signal shootout_started
signal match_finished(win_text)

func say(p, text, dur = 2.2) -> void:
	p.bubble = text
	p.bubbleT = dur
	player_say.emit(p, text, dur)

func banner(msg, dur = 1.2) -> void:
	G.banner = msg
	G.bannerT = dur
	G.bannerDur = dur
	banner_sig.emit(msg, dur)

func toast(msg) -> void:
	toast_sig.emit(msg)

func sfx(_name) -> void:
	sfx_sig.emit(_name)

func stFrac(p) -> float:
	return C.clampf(p.st / maxf(1.0, p.maxSt), 0, 1)

func buffTierCount(n) -> int:
	return 1 if n <= 1 else (2 if n <= 4 else 3)

func buffActive(p) -> bool:
	return p.buffUntil > absT

func buffCol(p) -> Dictionary:
	return C.BUFF_TIER.get(p.buffTier if p.buffTier else 1, C.BUFF_TIER[1])

func effStat(p, key) -> float:
	return p[key] + (G.diffDelta if p.team == 'R' else 0) + (p.buffBonus if buffActive(p) else 0)

func buffMul(p) -> float:
	return p.buffMult if buffActive(p) else 1.0

func setBuff(p, tier, kind = '지시', mult = 1.0) -> void:
	var t = C.BUFF_TIER.get(tier, C.BUFF_TIER[1])
	p.buffUntil = absT + 6
	p.buffTier = tier
	p.buffBonus = t.bonus
	p.buffKind = kind
	p.buffMult = mult

func commandKick(p) -> void:
	if not p:
		return
	p.decideT = 0
	p.cmdNow = true

func speedOf(p) -> float:
	var stF = 0.6 + 0.4 * stFrac(p)
	var menF = (0.8 + 0.2 * (p.mental / 100.0)) if p.team == 'B' else 1.0
	return 22.5 * effStat(p, 'spd') / 75.0 * stF * menF * buffMul(p)

func acc(p, base) -> float:
	var m = base * (0.7 + 0.3 * (p.mental / 100.0)) * (0.75 + 0.25 * stFrac(p))
	if buffActive(p):
		m *= (1 + p.buffBonus / 100.0)
	m *= buffMul(p)
	return m

func massOf(p) -> float:
	return 1 + effStat(p, 'def') * 0.003 + p.st * 0.002


# ---------- shot evaluation ----------
func shotEval(p) -> Dictionary:
	var b = G.ball
	var bl = p.team == 'B'
	var gx = C.FW if bl else 0.0
	var dGoal = Vector2(gx - b.x, C.FH/2 - b.y).length()
	var gk = null
	for q in onField():
		if q.team != p.team and q.role == 'GK':
			gk = q
			break
	var yLo = C.GOAL_Y1 + 1.6
	var yHi = C.GOAL_Y2 - 1.6
	var bestY = C.FH / 2
	var bestSc = -1e9
	var ty = yLo
	while ty <= yHi + 0.001:
		var blocked = laneBlockers(p, gx, ty, 2.6)
		var gkCov = 0.0
		if gk:
			var dx = gx - b.x
			var dy = ty - b.y
			var dd = Vector2(dx, dy).length()
			if dd == 0: dd = 1.0
			var ux = dx / dd
			var uy = dy / dd
			var along = (gk.x - b.x) * ux + (gk.y - b.y) * uy
			if along > 0:
				var kt = minf(along, dd)
				var kpx = b.x + ux * kt
				var kpy = b.y + uy * kt
				gkCov = maxf(0, 1 - Vector2(gk.x - kpx, gk.y - kpy).length() / 9)
		var wideAng = absf(ty - C.FH/2) / 10
		var offLine = absf(gx - b.x)
		var sc = -blocked * 10 - gkCov * 5.5 + wideAng * (1.5 if offLine > 21 else 0.5) - wideAng * wideAng * 0.5
		if sc > bestSc:
			bestSc = sc
			bestY = ty
		ty += 1.5
	var blockers = mini(3, laneBlockers(p, gx, bestY, 2.2))
	var a1 = atan2(C.GOAL_Y1 - b.y, gx - b.x)
	var a2 = atan2(C.GOAL_Y2 - b.y, gx - b.x)
	var ang = absf(a2 - a1)
	if ang > PI:
		ang = 2 * PI - ang
	var central = C.clampf(1 - absf(b.y - C.FH/2) / (C.FH/2 - 4), 0, 1)
	var distQ = C.clampf(1 - (dGoal - 10) / 54.0, 0, 1)
	var angQ = C.clampf(ang / 0.43, 0, 1)
	var quality = C.clampf(distQ * 0.55 + central * 0.15 + angQ * 0.35 - blockers * 0.26, 0, 1)
	return {"dGoal": dGoal, "blockers": blockers, "quality": quality, "aimY": bestY, "ang": ang, "gk": gk, "gx": gx}

func evalPassOptions(p, opts = {}) -> Array:
	var b = G.ball
	var bl = p.team == 'B'
	var dir = 1 if bl else -1
	var allowBack
	if opts.has("allowBack"):
		allowBack = opts.allowBack
	else:
		allowBack = (bl and G.tactic.timekill) or C.distf(p, nearestOpp(p)) < 8.5 or forwardBlocked(p)
	var buffed = p.buffUntil > absT
	var res = []
	for m in onField():
		if m == p or m.team != p.team or m.role == 'GK':
			continue
		var d = Vector2(m.x - b.x, m.y - b.y).length()
		if d < 6 or d > 76:
			continue
		var fwd = (m.x - b.x) * dir
		if not allowBack and fwd < -1:
			continue
		var open = minf(16, nearestOppDistTo(m))
		var blocked = laneBlockers(p, m.x, m.y, 2.8)
		var room = spaceAheadOf(m)
		var lead = C.clampf(5 + maxf(0, m.vx * dir) * 0.25, 5, 11)
		var lx = m.x + dir * lead
		var tcap = (C.FW if bl else 0.0) - dir * 10
		lx = minf(lx, tcap) if dir > 0 else maxf(lx, tcap)
		lx = C.clampf(lx, 3, C.FW - 3)
		var ly = C.clampf(m.y + m.vy * 0.2, 4, C.FH - 4)
		var through = fwd > 4 and blocked == 0 and d > 9 and d < 55 and room >= 7 and (m.role == 'FW' or m.role == 'MF') and laneBlockers(p, lx, ly, 2.6) == 0
		var s = fwd * 1.0 + open * 2.2 - d * 0.21 - blocked * 24
		if through:
			s += (11 if m.role == 'FW' else 7) + minf(12, room * 0.45) + maxf(0, m.vx * dir) * 0.28
		if open < 4 and not through:
			s -= 8
		s += effStat(p, 'pass') * 0.015 * open
		s += C.clampf(stFrac(m) - 0.5, -0.5, 0.5) * 5
		if buffed and blocked == 0:
			s += 2.5
		if bl and G.tactic.timekill:
			s -= fwd * 1.4
		elif fwd < 0:
			s += fwd * 0.47
		if p.boxMode:
			s += 6
		res.append({"mate": m, "score": s, "fwd": fwd, "d": d, "open": open, "blocked": blocked, "through": through, "room": room})
	res.sort_custom(func(a, c): return a.score > c.score)
	return res

func bestPassOption(p, opts = {}):
	var l = evalPassOptions(p, opts)
	return l[0].mate if l.size() else null

# ---------- kicks ----------
func doPass(p, mate, opts = {}) -> void:
	var b = G.ball
	var dir = atkDirOf(p.team)
	var gx = goalOf(p.team).x
	var d = Vector2(mate.x - b.x, mate.y - b.y).length()
	if d == 0: d = 1.0
	var blocked = laneBlockers(p, mate.x, mate.y, 2.8) > 0
	var useLob = opts.lob if opts.has("lob") else (d > 29 or blocked)
	var errAng = (1 - C.clampf(acc(p, 1), 0.3, 1.05)) * 0.22
	var T = 1.0 if useLob else C.clampf(d / 63.0, 0.2, 1.1)
	var tx
	var ty
	if opts.has("aim"):
		tx = opts.aim.x
		ty = opts.aim.y
	elif opts.get("through", false):
		var lead = C.clampf(3.2 + maxf(0, mate.vx * dir) * 0.32, 3.2, 9.5)
		tx = mate.x + dir * lead + mate.vx * T * 0.25
		var cap = gx - dir * 13
		tx = minf(tx, cap) if dir > 0 else maxf(tx, cap)
		ty = mate.y + mate.vy * T * 0.35
	else:
		tx = mate.x + mate.vx * T * 0.5
		ty = mate.y + mate.vy * T * 0.5
	tx = C.clampf(tx, 3, C.FW - 3)
	ty = C.clampf(ty, 4, C.FH - 4)
	if b.y < 8 and ty < b.y + 4.8:
		ty = minf(C.FH - 4, b.y + 4.8)
	elif b.y > C.FH - 8 and ty > b.y - 4.8:
		ty = maxf(4, b.y - 4.8)
	if b.x < 8 and tx < b.x + 3:
		tx = b.x + 3
	elif b.x > C.FW - 8 and tx > b.x - 3:
		tx = b.x - 3
	d = Vector2(tx - b.x, ty - b.y).length()
	if d == 0: d = 1.0
	var ang = atan2(ty - b.y, tx - b.x) + C.rndf(-1, 1) * errAng
	var vh
	var vz = 0.0
	if useLob:
		var h = C.clampf(3.6 + d * 0.035, 3.8, 6.5)
		vz = sqrt(2 * C.G_BALL * h)
		T = 2 * vz / C.G_BALL
		vh = d / T * 1.04
	else:
		T = C.clampf(d / 63.0, 0.18, 1.2)
		vh = d * C.ROLL_FRIC / (1 - exp(-C.ROLL_FRIC * T))
	b.vx = cos(ang) * vh
	b.vy = sin(ang) * vh
	b.vz = vz
	if not useLob:
		b.z = minf(b.z, 0.02)
	b.lastTouch = p
	b.passTo = mate
	b.shot = false
	b.shooter = null
	b.gkMissed = null
	b.barCd = 0
	b.stillT = 0
	p.kickLock = 0.42
	p.touchCd = 0.3
	p.kickAnim = 0.14
	sfx('kickSoft')
	if p.per == '독불장군':
		say(p, C.pick(['가라죠','받아요']))
	elif p.per == '모범생' and randf() < 0.4:
		say(p, '패스!')

func kickGroundToPoint(p, tx, ty, errMul = 1.0) -> void:
	sfx('kickSoft')
	var b = G.ball
	var d = Vector2(tx - b.x, ty - b.y).length()
	if d == 0: d = 1.0
	var errAng = (1 - C.clampf(acc(p, 1), 0.3, 1.05)) * 0.22 * errMul
	var ang = atan2(ty - b.y, tx - b.x) + C.rndf(-1, 1) * errAng
	var T = C.clampf(d / 63.0, 0.18, 1.2)
	var vh = d * C.ROLL_FRIC / (1 - exp(-C.ROLL_FRIC * T))
	b.vx = cos(ang) * vh
	b.vy = sin(ang) * vh
	b.vz = 0
	b.z = minf(b.z, 0.02)
	b.lastTouch = p
	b.passTo = null
	b.shot = false
	b.shooter = null
	b.gkMissed = null
	b.barCd = 0
	b.stillT = 0
	p.kickLock = 0.42
	p.touchCd = 0.3
	p.kickAnim = 0.14

func lobPassTo(tx, ty, p, forceVz = 0.0) -> void:
	sfx('kickSoft')
	var b = G.ball
	var d = Vector2(tx - b.x, ty - b.y).length()
	if d == 0: d = 1.0
	var vz = forceVz if forceVz else sqrt(2 * C.G_BALL * C.clampf(3.4 + d * 0.035, 3.6, 6.2))
	var T = 2 * vz / C.G_BALL
	var vh = d / T * 1.04
	var err = (1 - C.clampf(acc(p, 1), 0.3, 1))
	var ang = atan2(ty - b.y, tx - b.x) + C.rndf(-1, 1) * err * 0.22
	b.vx = cos(ang) * vh
	b.vy = sin(ang) * vh
	b.vz = vz
	b.lastTouch = p
	b.passTo = null
	b.shot = false
	b.shooter = null
	b.gkMissed = null
	b.barCd = 0
	b.stillT = 0
	p.kickLock = 0.42
	p.touchCd = 0.3
	p.kickAnim = 0.14

func doShoot(p, style = null) -> void:
	if p.team == 'R' and G.powerR >= 100:
		style = 'special'
		G.powerR = 0
	var special = style == 'special'
	sfx('shootPower' if special else 'kickHard')
	var bl = p.team == 'B'
	var gx = C.FW if bl else 0.0
	var b = G.ball
	if p.team == 'B':
		G.stats.shotsB += 1
	else:
		G.stats.shotsR += 1
	var ev = shotEval(p)
	var d = ev.dGoal
	var accv = C.clampf(acc(p, 1.05), 0.3, 1.06)
	var buffed = p.buffUntil > absT
	var aimNoise = 0.65 if (buffed and p.buffKind == '슈팅') else 1.0
	var ty = ev.aimY + C.rndf(-1, 1) * (1 - accv) * 6.7 * aimNoise * (0.35 if special else 1.0) + C.rndf(-1, 1) * 0.67
	ty = C.clampf(ty, C.GOAL_Y1 + 1.0, C.GOAL_Y2 - 1.0)
	var spdBase = (48 + effStat(p, 'shoot') * 0.23) * 1.45
	if not style:
		if ev.gk and absf(ev.gk.x - gx) > 7 and d < 32 and effStat(p, 'shoot') >= 58:
			style = 'chip'
		elif d > 38:
			style = 'power'
		else:
			style = 'ground'
	var dd = Vector2(gx - b.x, ty - b.y).length()
	if dd == 0: dd = 1.0
	if special:
		var spd = spdBase * 1.9
		b.vx = (gx - b.x) / dd * spd
		b.vy = (ty - b.y) / dd * spd
		b.vz = C.rndf(0.8, 1.6)
		if p.team == 'R':
			banner('🔥 상대 팀 필살기!', 1.4)
			toast('🔥 상대 팀 필살기!')
			say(p, '필살기!', 2.4)
		else:
			banner('🔥 필살기 파워슛!')
			say(p, C.pick(['필살기다!!','받아라!!','폭발한다!!']))
	elif style == 'chip':
		var vz = 12.5
		var T = 2 * vz / C.G_BALL
		var vh = C.clampf(dd / T, 16, 50)
		b.vx = (gx - b.x) / dd * vh
		b.vy = (ty - b.y) / dd * vh
		b.vz = vz
		b.z = maxf(b.z, 0.05)
	else:
		var spd = spdBase * 1.1 if style == 'power' else spdBase
		b.vx = (gx - b.x) / dd * spd
		b.vy = (ty - b.y) / dd * spd
		b.vz = C.rndf(2.0, 3.4) if style == 'power' else C.rndf(0.0, 0.6)
	b.shot = true
	b.shooter = p
	b.passTo = null
	b.gkMissed = null
	b.lastTouch = p
	b.barCd = 0
	b.stillT = 0
	b.shotStyle = style
	p.kickLock = 0.45
	p.touchCd = 0.3
	p.kickAnim = 0.16
	if not (special and p.team == 'R'):
		say(p, C.pick(['칩슛!', '살짝 띄운다!']) if style == 'chip' else C.pick(['슛!', '때린다!', '가라!']))

# ---------- set pieces ----------
func setupSetPiece(type, team, bx, by, opts = {}) -> void:
	var b = G.ball
	b.x = C.clampf(bx, 1, C.FW - 1)
	b.y = C.clampf(by, 1, C.FH - 1)
	b.z = 0
	b.vx = 0; b.vy = 0; b.vz = 0; b.spin = 0
	b.shot = false; b.shooter = null; b.passTo = null; b.gkMissed = null; b.barCd = 0; b.stillT = 0
	G.gkHold = null
	G.ctrl = null
	for p in onField():
		p.urgentCmd = null
	var taker = null
	if opts.has("taker") and opts.taker:
		taker = opts.taker
	elif type == 'goalkick':
		for p in onField():
			if p.team == team and p.role == 'GK':
				taker = p
				break
	else:
		var bestd = 1e9
		for p in onField():
			if p.team == team and p.role != 'GK':
				var d = Vector2(p.x - b.x, p.y - b.y).length()
				if d < bestd:
					bestd = d
					taker = p
	if not taker:
		for p in onField():
			if p.team == team:
				taker = p
				break
	if taker:
		var dx = 0.0
		var dy = 0.0
		if type == 'goalkick' or type == 'kickoff':
			dx = -1.0 if team == 'B' else 1.0
		elif type == 'freekick':
			var gx = C.FW if team == 'B' else 0.0
			var ax = gx - b.x
			var ay = C.FH/2 - b.y
			var al = Vector2(ax, ay).length()
			if al == 0: al = 1.0
			dx = -ax / al
			dy = -ay / al
		else:
			var ax = C.FW/2 - b.x
			var ay = C.FH/2 - b.y
			var al = Vector2(ax, ay).length()
			if al == 0: al = 1.0
			dx = ax / al
			dy = ay / al
		taker.x = C.clampf(b.x + dx * 3.0, 1.6, C.FW - 1.6)
		taker.y = C.clampf(b.y + dy * 3.0, 1.6, C.FH - 1.6)
		taker.vx = 0; taker.vy = 0; taker.z = 0; taker.vz = 0; taker.dvx = 0; taker.dvy = 0
		taker.touchCd = 0; taker.kickLock = 0; taker.headCd = 0
	# 상대팀 간격 강제
	var both = type == 'kickin'
	var MIN_D = 11.0 if both else 9.0
	for p in onField():
		if p.role == 'GK' or p == taker or p.team == team:
			continue
		var dx = p.x - b.x
		var dy = p.y - b.y
		var d = Vector2(dx, dy).length()
		if d < MIN_D:
			var l = d if d else 0.01
			p.x = C.clampf(b.x + dx / l * MIN_D, 1.6, C.FW - 1.6)
			p.y = C.clampf(b.y + dy / l * MIN_D, 1.6, C.FH - 1.6)
			p.vx = 0; p.vy = 0
	G.setPiece = {"type": type, "team": team, "taker": taker, "t": opts.get("t", 0.55), "spot": {"x": b.x, "y": b.y}}
	if opts.has("banner"):
		banner(opts.banner, 1.1)


func executeSetPiece(sp) -> void:
	var b = G.ball
	var p = sp.taker
	if not p:
		return
	sfx('whistle')
	var bl = p.team == 'B'
	var dir = 1 if bl else -1
	p.touchCd = 0
	p.kickLock = 0
	if sp.type == 'kickoff':
		var mate = bestPassOption(p)
		if not mate:
			mate = nearestMate(p)
		if mate:
			doPass(p, mate, {"lob": false})
		else:
			b.vx = dir * 12
			b.vy = C.rndf(-3, 3)
			b.vz = 0
			b.lastTouch = p
			p.kickLock = 0.3
	elif sp.type == 'corner':
		var gx = C.FW if bl else 0.0
		var tx = gx - dir * C.rndf(6, 9)
		var ty = C.FH/2 + C.rndf(-9, 9)
		lobPassTo(tx, ty, p)
		say(p, '크로스!', 1.4)
	elif sp.type == 'goalkick':
		var out = gkBestOutlet(p)
		var safe = out and out.blocked == 0 and out.open >= 7 and out.d <= 32 and out.score > -6
		if safe:
			doPass(p, out.mate, {"lob": out.d > 17})
		else:
			var tx = C.clampf(b.x + dir * C.rndf(46, 61), 21, C.FW - 21)
			var ty = C.clampf(C.FH/2 + C.rndf(-27, 27), 16, C.FH - 16)
			lobPassTo(tx, ty, p, C.rndf(13, 15))
			say(p, C.pick(['길게!','올린다!']), 1.2)
	elif sp.type == 'kickin':
		var dirIn = 1 if b.y < C.FH/2 else -1
		var best = null
		var bestSc = -1e9
		for m in onField():
			if m.team != p.team or m == p or m.role == 'GK':
				continue
			var dm = Vector2(m.x - b.x, m.y - b.y).length()
			var infield = (m.y - b.y) * dirIn
			var near = 0
			for o in onField():
				if o.team != p.team and Vector2(o.x - m.x, o.y - m.y).length() < 8:
					near += 1
			var sc = infield * 1.6 - near * 14 - absf(dm - 20) * 0.7
			if sc > bestSc:
				bestSc = sc
				best = m
		var pickM = best if best and bestSc > -20 else null
		if pickM:
			var tx = C.clampf(pickM.x + pickM.vx * 0.3, 4, C.FW - 4)
			var ty = C.clampf(pickM.y + pickM.vy * 0.3 + dirIn * 3, 14, C.FH - 14)
			lobPassTo(tx, ty, p, throwVz(tx, ty, b))
			say(p, C.pick(['받아!','간다!']), 1.1)
		else:
			var tx = C.clampf(b.x + C.rndf(-8, 8), 6, C.FW - 6)
			var ty = C.clampf(b.y + dirIn * 26, 16, C.FH - 16)
			lobPassTo(tx, ty, p, throwVz(tx, ty, b))
	else: # freekick
		var mate = bestPassOption(p)
		var d = Vector2(mate.x - b.x, mate.y - b.y).length() if mate else 999.0
		var attackDist = absf((C.FW if bl else 0.0) - b.x)
		if attackDist < 42 and randf() < 0.55:
			doShoot(p)
		elif mate and d < 53:
			doPass(p, mate, {"lob": d > 23})
		else:
			lobPassTo(C.clampf(b.x + dir * 42, 10, C.FW - 10), C.clampf(C.FH/2 + C.rndf(-20, 20), 16, C.FH - 16), p, 12.5)
	p.kickLock = maxf(p.kickLock, 0.35)
	p.touchCd = 0.3
	p.kickAnim = 0.14

func throwVz(tx, ty, b) -> float:
	return sqrt(2 * C.G_BALL * C.clampf(7 + Vector2(tx - b.x, ty - b.y).length() * 0.12, 8, 12))

func setPieceTarget(p, sp) -> Dictionary:
	var tp = targetPos(p)
	if sp.type == 'corner' or sp.type == 'freekick':
		var gx = C.FW if sp.team == 'B' else 0.0
		var dirx = 1.0 if sp.team == 'B' else -1.0
		if p.team == sp.team:
			if p.role == 'FW':
				return {"x": C.clampf(gx - dirx * 7, 4, C.FW - 4), "y": C.FH/2 + slotYSign(p) * 6}
			if p.role == 'MF':
				return {"x": C.clampf(gx - dirx * 16, 4, C.FW - 4), "y": C.FH/2 + slotYSign(p) * 15}
			if p.role == 'DF':
				return {"x": C.clampf(gx - dirx * 34, 4, C.FW - 4), "y": C.FH/2}
		else:
			if p.role == 'DF':
				return {"x": C.clampf(gx - dirx * 4, 4, C.FW - 4), "y": C.FH/2 + slotYSign(p) * 8}
			if p.role == 'MF':
				return {"x": C.clampf(gx - dirx * 9, 4, C.FW - 4), "y": C.FH/2 + slotYSign(p) * 4}
			if p.role == 'FW':
				return {"x": C.clampf(gx - dirx * 32, 4, C.FW - 4), "y": C.FH/2}
	if sp.type == 'goalkick' and p.team == sp.team and p.role != 'GK':
		return {"x": C.clampf(p.x, 34, C.FW - 34), "y": tp.y}
	return tp

# ---------- out of play ----------
func handleTouchlineOut() -> void:
	var b = G.ball
	var lastTeam = b.lastTouch.team if b.lastTouch else null
	var team = 'R' if lastTeam == 'B' else 'B'
	var by = 3.5 if b.y < 0 else C.FH - 3.5
	setupSetPiece('kickin', team, C.clampf(b.x, 3, C.FW - 3), by, {"t": 0.5, "banner": '드로인'})

func handleGoalLineOut() -> void:
	var b = G.ball
	var right = b.x >= C.FW
	var atkTeam = 'B' if right else 'R'
	var defTeam = 'R' if right else 'B'
	var lastTeam = b.lastTouch.team if b.lastTouch else defTeam
	if lastTeam == defTeam:
		var cx = C.FW - 1.1 if right else 1.1
		var cy = 1.5 if b.y < C.FH/2 else C.FH - 1.5
		setupSetPiece('corner', atkTeam, cx, cy, {"t": 0.6, "banner": '코너킥'})
	else:
		var gk = null
		for p in onField():
			if p.team == defTeam and p.role == 'GK':
				gk = p
				break
		var gx = 11.0 if defTeam == 'B' else C.FW - 11
		if gk:
			gk.x = 8.0 if defTeam == 'B' else C.FW - 8
			gk.y = C.FH / 2
			gk.vx = 0; gk.vy = 0; gk.z = 0; gk.vz = 0
		setupSetPiece('goalkick', defTeam, gx, C.FH/2, {"t": 0.55, "banner": '골킥', "taker": gk})

func foul(p, victim) -> void:
	var b = G.ball
	say(p, '미안…', 1.5)
	setupSetPiece('freekick', victim.team, C.clampf(b.x, 2, C.FW - 2), C.clampf(b.y, 2, C.FH - 2), {"t": 0.55, "banner": '파울! 프리킥'})
	sfx('whistleFoul')

var confetti: Array = []
func spawnConfetti(team) -> void:
	var cols = ['#7CFC4D','#3fa9f5','#ffe27a','#ffffff'] if team == 'B' else ['#f55b5b','#ffe27a','#ffffff','#ffb35e']
	for i in 90:
		confetti.append({"x": randf(), "y": -0.05 - randf() * 0.3, "vx": (randf() - 0.5) * 0.08, "vy": 0.25 + randf() * 0.35, "r": randf() * PI, "vr": (randf() - 0.5) * 8, "c": cols[i % cols.size()], "t0": absT})

func goal(team) -> void:
	if team == 'B':
		G.scoreB += 1
	else:
		G.scoreR += 1
	toast('⚽ 우리팀 골!' if team == 'B' else '⚽ 상대팀 골…')
	G.setPiece = null
	G.gkHold = null
	G.ctrl = null
	for p in onField():
		p.urgentCmd = null
	var b = G.ball
	b.shot = false
	b.passTo = null
	G.goalNet = {"team": team, "t": 1.15}
	spawnConfetti(team)
	G.freeze = 1.25
	G.banner = 'GOAL!'
	G.bannerT = 1.25
	G.bannerDur = 1.25
	sfx('goalBlue' if team == 'B' else 'goalRed')
	if G.phase == 'golden':
		G.goalNet = null
		finishMatch()

# ---------- player AI: carrier ----------
func carrierTouch(p, dir) -> void:
	var b = G.ball
	if p.touchCd > 0 or p.z > 0.2 or b.z > 0.9 or not dir:
		return
	var dx = b.x - p.x
	var dy = b.y - p.y
	var bd = Vector2(dx, dy).length()
	if bd < 1e-6 or bd > C.CONTROL_R:
		return
	var ahead = dx * dir.x + dy * dir.y
	if ahead < -0.2:
		return
	# 감독의 드리블 지시(2배속) 중엔 공 목표 속도도 같이 올려 선수가 공을 앞지르지 않게 한다 (탈진 시엔 2배속 미적용)
	# 목표는 2배속 선수 속도의 약 1.14배, 선수가 아직 가속 중일 땐 현재 속도에 맞춰 따라 올려 공이 멀리 튀어나가 점유를 잃지 않게 한다
	var dribbleBoost = p.urgentCmd and p.urgentCmd.kind == 'dribble' and p.urgentCmd.until > absT and not p.exhausted
	var target = speedOf(p) * (1.0 if p.sprint else C.WALK_MUL) * 1.1 + 0.8
	if dribbleBoost:
		target = minf(speedOf(p) * 2.3 + 0.8, Vector2(p.vx, p.vy).length() * 1.10 + 12.0)
	var vAlong = b.vx * dir.x + b.vy * dir.y
	if ahead > 3.0 and vAlong > target * 0.85:
		return
	var dvx = dir.x * target - b.vx
	var dvy = dir.y * target - b.vy
	b.vx += dvx * 0.85
	b.vy += dvy * 0.85
	b.vz = maxf(0, b.vz)
	b.lastTouch = p
	b.passTo = null
	b.shot = false
	b.gkMissed = null
	b.stillT = 0
	p.touchCd = 0.17 + randf() * 0.05
	p.kickLock = 0.14
	p.kickAnim = 0.1

func dribbleSprint(p, oppD) -> bool:
	if p.exhausted:
		return false
	var bl = p.team == 'B'
	var dir = 1 if bl else -1
	var gx = C.FW if bl else 0.0
	var b = G.ball
	if bl and G.tactic.timekill:
		return false
	if bl and p.buffUntil > absT:
		return true
	if oppD < 9.5:
		return true
	var dGoal = Vector2(gx - b.x, C.FH/2 - b.y).length()
	if dGoal < 35 and laneBlockers(p, gx, C.FH/2, 5.0) == 0:
		return true
	if bl:
		if b.x > C.FW * 0.75:
			return true
	else:
		if b.x < C.FW * 0.25:
			return true
	var oppBetween = 0
	for q in onField():
		if q.team == p.team or q.role == 'GK':
			continue
		if (q.x - b.x) * dir > 0:
			oppBetween += 1
	if oppBetween <= 2:
		return true
	return false

func carrierAI(p, dt) -> void:
	var b = G.ball
	var bl = p.team == 'B'
	var gx = C.FW if bl else 0.0
	var dir = 1.0 if bl else -1.0
	var buffed = p.buffUntil > absT
	var hold = bl and G.tactic.timekill
	var gdx = gx - p.x
	var gdy = C.FH/2 - p.y
	var gl = Vector2(gdx, gdy).length()
	if gl == 0: gl = 1.0
	var dirx = gdx / gl
	var diry = gdy / gl
	if b.y < 8:
		diry += (8 - b.y) * 0.22
	elif b.y > C.FH - 8:
		diry -= (b.y - (C.FH - 8)) * 0.22
	if b.x < 5 and bl:
		dirx += 0.5
	if b.x > C.FW - 5 and not bl:
		dirx -= 0.5
	var l = Vector2(dirx, diry).length()
	if l == 0: l = 1.0
	dirx /= l
	diry /= l
	var opp = nearestOpp(p)
	if opp.x > -50:
		var ox = opp.x - p.x
		var oy = opp.y - p.y
		var aheado = ox * dirx + oy * diry
		if aheado > 0 and aheado < 8:
			var side = (-ox * diry + oy * dirx)
			var sgn = (-1 if side > 0 else 1) * 0.55
			var px2 = -diry
			var py2 = dirx
			dirx += px2 * sgn
			diry += py2 * sgn
			var l2 = Vector2(dirx, diry).length()
			if l2 == 0: l2 = 1.0
			dirx /= l2
			diry /= l2
	# 감독의 드리블 지시: 빈 레인 스캔 돌파 + 속도 2배
	var dribbleCmd = p.urgentCmd and p.urgentCmd.kind == 'dribble' and p.urgentCmd.until > absT
	if dribbleCmd:
		var ga = atan2(C.FH/2 - p.y, gx - p.x)
		var bestS = -1e9
		var bestA = ga
		for off in [-1.05, -0.7, -0.45, -0.2, 0, 0.2, 0.45, 0.7, 1.05]:
			var a = ga + off
			var dx = cos(a)
			var dy = sin(a)
			var lane = 99.0
			for q in onField():
				if q.team == p.team or q == p:
					continue
				var rx = q.x - p.x
				var ry = q.y - p.y
				var fwd = rx * dx + ry * dy
				if fwd < 0 or fwd > 24:
					continue
				var lat = absf(rx * (-dy) + ry * dx) + fwd * 0.22
				if lat < lane:
					lane = lat
			var sc = lane - absf(off) * 6.5
			if p.y + dy * 18 < 4 or p.y + dy * 18 > C.FH - 4:
				sc -= 8
			if sc > bestS:
				bestS = sc
				bestA = a
		dirx = cos(bestA)
		diry = sin(bestA)
	var oppD = Vector2(opp.x - p.x, opp.y - p.y).length()
	var bdx = b.x - p.x
	var bdy = b.y - p.y
	var bd = Vector2(bdx, bdy).length()
	if bd == 0: bd = 1.0
	var ahead = bdx * dirx + bdy * diry
	var dribbleBoost = dribbleCmd and not p.exhausted # 탈진 중엔 드리블 2배속·질주 금지(걷기 유지)
	var sprint = dribbleSprint(p, oppD) or dribbleBoost
	p.sprint = sprint
	p.sprintCtx = 'dribble' if sprint else 'walk'
	var eff = 1.03
	if hold:
		eff = 0.95
	var sp = speedOf(p) * eff * (1.0 if sprint else C.WALK_MUL) * (2.0 if dribbleBoost else 1.0)
	if bd < 1.3 or ahead > 0.3:
		steer(p, dirx * sp * (1.12 if bd > 5 else 1.0), diry * sp * (1.12 if bd > 5 else 1.0))
		carrierTouch(p, {"x": dirx, "y": diry})
	else:
		var lat = bdx * (-diry) + bdy * dirx
		var sgn = 1.0 if lat > 0 else -1.0
		var tx = C.clampf(b.x - dirx * (C.R_PLAYER + C.R_BALL + 1.0) + (-diry) * sgn * 2.2, 2, C.FW - 2)
		var ty = C.clampf(b.y - diry * (C.R_PLAYER + C.R_BALL + 1.0) + (dirx) * sgn * 2.2, 2, C.FH - 2)
		var dx2 = tx - p.x
		var dy2 = ty - p.y
		var dl = Vector2(dx2, dy2).length()
		if dl == 0: dl = 1.0
		steer(p, dx2 / dl * sp, dy2 / dl * sp)
		if bd < C.CONTROL_R and ahead > -0.2:
			carrierTouch(p, {"x": dirx, "y": diry})
	p.runDir = {"x": dirx, "y": diry}
	# decisions
	p.decideT = p.decideT + dt
	if p.urgentCmd and p.urgentCmd.until <= absT:
		p.urgentCmd = null
	var bdC = Vector2(b.x - p.x, b.y - p.y).length()
	if p.urgentCmd and bdC <= C.CONTROL_R:
		if p.urgentCmd.kind == 'pass':
			var topU = evalPassOptions(p)
			if topU.size():
				p.urgentCmd = null
				p.decideT = 0
				doPass(p, topU[0].mate, {"through": topU[0].through})
				return
		elif p.urgentCmd.kind == 'shoot':
			var evU = shotEval(p)
			if evU.dGoal < 58 and evU.quality > 0.05:
				p.urgentCmd = null
				p.decideT = 0
				doShoot(p)
				return
	# 감독의 슛 지시: 아직 사거리·각도가 안 되면 일반 패스/크로스/슛 판단으로 떨어지지 않고 계속 몰며 기회를 기다린다 (만료되면 위에서 정리)
	if p.urgentCmd and p.urgentCmd.kind == 'shoot' and p.urgentCmd.until > absT:
		return
	# 감독의 드리블 지시: 유효 시간 동안 패스·슛·크로스를 억제하고 계속 볼을 운반한다
	if p.urgentCmd and p.urgentCmd.kind == 'dribble' and p.urgentCmd.until > absT:
		return
	var stLow = 1.0 if p.exhausted else C.clampf((40 - p.st) / 28.0, 0, 1)
	var gap = (0.28 if (bl and G.tactic.onetouch) else 0.42) * (1 - 0.45 * stLow)
	if p.decideT < gap and not p.cmdNow:
		return
	# 공이 발끝 닿는 거리(CONTROL_R) 밖에 있으면 패스·슛하지 않고 먼저 다가간다 — 닿을 때까지 cmdNow·decideT 보존
	if bdC > C.CONTROL_R:
		return
	p.cmdNow = false
	p.decideT = 0
	var ev = shotEval(p)
	var dGoal = ev.dGoal
	var pressured = oppD < 8.5
	var closePress = oppD < 5.5
	# shot value
	var pShoot = 0.0
	if dGoal < 55 and ev.quality > 0.12:
		pShoot = C.clampf((ev.quality - 0.12) * 1.45, 0, 0.95)
		if dGoal > 46:
			pShoot *= 0.65
		if effStat(p, 'shoot') >= 78:
			pShoot *= 1.15
		elif effStat(p, 'shoot') < 60:
			pShoot *= 0.8
		if p.per == '독불장군':
			pShoot *= 1.45
		elif p.per == '투지형':
			pShoot *= 1.12
		elif p.per == '모범생':
			pShoot *= 0.94
		elif p.per == '유리멘탈' and p.mental < 65:
			pShoot *= 0.82
		if buffed:
			if p.buffKind == '슈팅':
				pShoot *= 1.45
			elif p.buffKind == '칭찬':
				pShoot *= 1.12
			elif p.buffKind == '질책' and p.per == '유리멘탈':
				pShoot *= 0.85
		if bl and G.tactic.onetouch:
			pShoot *= 0.85
		if bl and G.tactic.timekill:
			pShoot *= 0.08
		if ev.blockers > 0:
			pShoot *= 0.5
		if stLow > 0:
			pShoot *= (1 - 0.5 * stLow)
		if dGoal < 16 and ev.blockers == 0:
			pShoot = maxf(pShoot, 0.82)
		pShoot = C.clampf(pShoot, 0, 0.97)
	# pass value
	var allowBack = pressured or forwardBlocked(p) or (bl and G.tactic.timekill)
	var passOpts = evalPassOptions(p, {"allowBack": allowBack})
	var top = passOpts[0] if passOpts.size() else null
	var pPass = 0.0
	if top:
		if top.blocked == 0:
			pPass += 0.2
		else:
			pPass -= 0.15
		if top.through:
			pPass += 0.28
		if top.score > 26:
			pPass += 0.3
		elif top.score > 16:
			pPass += 0.14
		if pressured:
			pPass += 0.42
		if closePress:
			pPass += 0.28
		if bl and G.tactic.onetouch:
			pPass += 0.55
		if bl and G.tactic.timekill:
			pPass += 0.12
		if p.per == '모범생':
			pPass += 0.15
		elif p.per == '독불장군':
			pPass -= 0.26
		elif p.per == '유리멘탈' and p.mental < 70:
			pPass += 0.16
		if buffed and (p.buffKind == '지시' or p.buffKind == '패스' or p.buffKind == '칭찬'):
			pPass += 0.16
		if buffed and p.buffKind == '슈팅':
			pPass -= 0.14
		if stLow > 0:
			pPass += 0.55 * stLow
		if top.fwd <= 0:
			pPass *= 0.55
		pPass = C.clampf(pPass, 0, 0.96)
	# wide and deep: cross / cutback
	var wideDeep = not hold and absf(gx - b.x) < 34 and (b.y < 38 or b.y > C.FH - 38) and absf(b.y - C.FH/2) > 27
	var boxMate = bestBoxTarget(p) if wideDeep else null
	if boxMate and wideDeep and (pShoot < 0.62 or ev.blockers > 0 or dGoal > 11 or absf(b.y - C.FH/2) > 38):
		p.urgentCmd = null
		doCross(p, boxMate)
		return
	if wideDeep and not boxMate:
		var mate = null
		var ms = -1e9
		for m in onField():
			if m.team != p.team or m == p or m.role == 'GK':
				continue
			var adv = m.x if bl else C.FW - m.x
			var d = Vector2(m.x - b.x, m.y - b.y).length()
			var sc = adv * 1.2 - absf(m.y - C.FH/2) * 0.8 - d * 0.15 + minf(14, nearestOppDistTo(m)) * 0.8
			if sc > ms:
				ms = sc
				mate = m
		if mate:
			p.urgentCmd = null
			doPass(p, mate, {"lob": true})
			say(p, '길게 간다!', 1.4)
			return
	# 2) shoot when the look is genuinely on
	if pShoot > 0.26 and pShoot >= pPass and (pShoot > 0.55 or closePress or dGoal < 17 or ev.blockers == 0):
		p.urgentCmd = null
		doShoot(p)
		return
	# 3) pass when a mate is the better option
	if top and pPass > 0.3 and (pPass >= pShoot - 0.05 - 0.35 * stLow or closePress or (bl and G.tactic.onetouch)):
		if p.per == '독불장군' and p.passIgnoreUsed == false and not buffed and not closePress:
			p.passIgnoreUsed = true
			say(p, '내가 다 털고 갈게요', 2)
		else:
			p.urgentCmd = null
			doPass(p, top.mate, {"through": top.through})
			return
	# 4) otherwise keep dribbling


# ---------- off-ball attacking support ----------
func supportAI(p, dt) -> void:
	p.supT = p.get("supT", 0.0) - dt
	if p.supT > 0 and p.get("supTX") != null:
		moveTo(p, p.supTX, p.supTY, dt, 0.88, wantsSprint(p, p.get("supSprint", false) or G.ball.passTo == p), 'run' if p.get("supPen", false) else 'support')
		return
	p.supT = 0.22 + randf() * 0.06
	var b = G.ball
	var bl = p.team == 'B'
	var dir = 1.0 if bl else -1.0
	var base = targetPos(p)
	var hold = bl and G.tactic.timekill
	var widthT = G.tactic.width if bl else 0
	var lineT = G.tactic.line if bl else 0
	var adv = b.x if bl else C.FW - b.x
	var tx = base.x
	var ty = base.y
	if not hold and absf(p.y - b.y) < 58:
		tx += dir * 9
	# penetrating run
	var penetrating = false
	if not hold and not p.boxMode and (p.role == 'FW' or p.role == 'MF') and adv > C.FW * 0.34:
		var lineAdv = null
		for q in onField():
			if q.team == p.team or q.role == 'GK':
				continue
			var qa = q.x if bl else C.FW - q.x
			if lineAdv == null or qa > lineAdv:
				lineAdv = qa
		if lineAdv != null:
			var spaceBehind = C.FW - lineAdv
			var need = 34.0 if lineT < 0 else (27.0 if p.role == 'MF' else 23.0)
			if spaceBehind > need and (p.role == 'FW' or adv > C.FW * 0.425):
				var runAdv = minf(C.FW - 17, C.FW - C.clampf(spaceBehind * 0.38, 8, 29)) + lineT * 4
				if lineT < 0:
					runAdv -= 6
				if runAdv > lineAdv + 7:
					var baseBias = C.FH/2 + (base.y - C.FH/2) * 0.8
					var sideSign = slotYSign(p)
					var offs = [-27, -16, 16, 27, 0] if widthT > 0 else ([-8, 0, 8] if widthT < 0 else [-19, -10, 0, 10, 19])
					var bestS = -1e9
					var bx = null
					var by = null
					var rx = C.clampf(runAdv if bl else C.FW - runAdv, 6, C.FW - 6)
					for of in offs:
						var ry = C.clampf(baseBias + of * sideSign, 19 if p.role == 'FW' else 24, (C.FH - 19) if p.role == 'FW' else (C.FH - 24))
						var open = openSpaceAt(p, rx, ry)
						if open < 6:
							continue
						var blk = laneBlockers(p, rx, ry, 2.2)
						var crowd = 0.0
						for m in onField():
							if m == p or m.team != p.team or m.role == 'GK':
								continue
							var dm = Vector2(m.x - rx, m.y - ry).length()
							if dm < 9:
								crowd += (9 - dm)
						var s = open * 1.8 - blk * 3.6 - crowd * 1.1 - absf(ry - ty) * 0.09
						if s > bestS:
							bestS = s
							bx = rx
							by = ry
					if bx != null and bestS > -12:
						tx = bx
						ty = by
						penetrating = true
	# otherwise: step to an open lane
	if not penetrating:
		var span = 24.0 if p.role == 'FW' else (22.0 if p.role == 'MF' else 12.0)
		var bestS = -1e9
		var bx = tx
		var by = ty
		var dxs = [0] if p.role == 'DF' else [-4, 0, 4]
		for f in [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]:
			for dxo in dxs:
				var cx = C.clampf(tx + dir * dxo, 5, C.FW - 5)
				var cy = C.clampf(ty + f * span, 8, C.FH - 8)
				if widthT < 0:
					cy = C.clampf(cy, C.FH/2 - (absf(base.y - C.FH/2) + 4), C.FH/2 + (absf(base.y - C.FH/2) + 4))
				if p.boxMode and bl:
					cx = C.clampf(cx, C.FW - 40, C.FW - 10)
					cy = C.clampf(cy, C.FH/2 - 24, C.FH/2 + 24)
				if lineT < 0:
					cx = minf(cx, base.x + 4) if bl else maxf(cx, base.x - 4)
				var blk = laneBlockers(p, cx, cy, 2.6)
				var open = minf(14, openSpaceAt(p, cx, cy))
				var forward = (cx - base.x) * dir
				var crowd = 0.0
				for m in onField():
					if m == p or m.team != p.team or m.role == 'GK':
						continue
					var dm = Vector2(m.x - cx, m.y - cy).length()
					if dm < 8:
						crowd += 8 - dm
				var behindPen = -25.0 if (hold and (cx - b.x) * dir > 8) else 0.0
				var s = -blk * 15 + open * 1.5 - absf(f) * 3.0 - absf(dxo) * 0.45 + forward * 0.1 - crowd * 0.9 + behindPen
				if s > bestS:
					bestS = s
					bx = cx
					by = cy
		tx = bx
		ty = by
	p.supTX = tx
	p.supTY = ty
	p.supPen = penetrating
	var runSprint = false
	if p.boxMode and bl and not hold:
		runSprint = true
	elif penetrating and p.st >= 15 and adv >= C.FW * 0.3:
		runSprint = true
	p.supSprint = runSprint
	moveTo(p, tx, ty, dt, 0.88, wantsSprint(p, runSprint or G.ball.passTo == p), 'run' if runSprint else 'support')

func mostDangerousOpp(p, bl):
	var ownX = 0.0 if bl else C.FW
	var ctrl = G.ctrl
	var best = null
	var bs = -1e9
	for q in onField():
		if q.team == p.team or q.role == 'GK' or q == ctrl:
			continue
		var ownDist = absf(q.x - ownX)
		if ownDist > C.FW * 0.45:
			continue
		var open = minf(14, nearestOppDistTo(q))
		var s = -ownDist * 0.76 + (1 - absf(q.y - C.FH/2) / (C.FH/2)) * 15 + open * 0.45 - absf(q.y - p.y) * 0.21
		if s > bs:
			bs = s
			best = q
	return best

# ---------- defensive read ----------
func markTargetOf(p):
	if p.markId == null:
		return null
	for q in all_players():
		if q.num == p.markId and q.team != p.team and q.on != false:
			return q
	return null

func interceptTimeFor(q, c, vx, vy, vd) -> float:
	var rx = c.x - q.x
	var ry = c.y - q.y
	var v2 = vx * vx + vy * vy
	var vd2 = vd * vd
	var a = v2 - vd2
	var bq = 2 * (rx * vx + ry * vy)
	var cq = rx * rx + ry * ry
	var d0 = sqrt(cq)
	var t = d0 / maxf(1, vd)
	if a < -0.05:
		var disc = bq * bq - 4 * a * cq
		if disc >= 0:
			var sq = sqrt(disc)
			var cand = []
			for x in [(-bq - sq) / (2 * a), (-bq + sq) / (2 * a)]:
				if x > 0:
					cand.append(x)
			cand.sort()
			if cand.size():
				t = cand[0]
	else:
		t = d0 / maxf(1, vd) + 0.16 * (1 + minf(1, d0 / 30))
	return C.clampf(t, 0.08, 1.15)

func interceptPointFor(q, c, ctrl, g, threat) -> Dictionary:
	var vd = maxf(1, speedOf(q))
	var spd = Vector2(ctrl.vx, ctrl.vy).length()
	var lead = interceptTimeFor(q, c, ctrl.vx, ctrl.vy, vd)
	if not threat:
		lead = minf(lead, 0.5)
	var px = c.x + ctrl.vx * lead
	var py = c.y + ctrl.vy * lead
	var along = (px - c.x) * g.x + (py - c.y) * g.y
	var minAlong = 1.6 + C.clampf(spd, 0, 16) * 0.18
	if along < minAlong:
		px += g.x * (minAlong - along)
		py += g.y * (minAlong - along)
	return {"x": C.clampf(px, 2, C.FW - 2), "y": C.clampf(py, 2, C.FH - 2), "lead": lead}

func computeDefensePlan(team) -> Dictionary:
	var b = G.ball
	var ctrl = G.ctrl
	var bl = team == 'B'
	var ownX = 0.0 if bl else C.FW
	var pressTac = bl and G.tactic.press > 0
	var oppHasBall = ctrl and ctrl.team != team
	var ballOwnDist = absf(ownX - b.x)
	var dangerZone = ballOwnDist < C.DEF_THIRD
	var pressZone = ballOwnDist < C.PRESS_ZONE
	var cand = onField().filter(func(q): return q.team == team and q.role != 'GK' and not markTargetOf(q))
	var plan = {"t": absT, "team": team, "oppHasBall": oppHasBall, "ctrl": ctrl, "ownX": ownX, "pressTac": pressTac, "ballOwnDist": ballOwnDist, "dangerZone": dangerZone, "pressZone": pressZone, "threat": false, "primary": null, "secondary": null}
	if not oppHasBall:
		cand.sort_custom(func(a, c2): return Vector2(a.x - b.x, a.y - b.y).length() < Vector2(c2.x - b.x, c2.y - b.y).length())
		plan.primary = cand[0] if cand.size() else null
		plan.secondary = (cand[1] if cand.size() > 1 else null) if (pressTac or (plan.primary and plan.primary.per == '투지형')) else null
		return plan
	var c = {"x": ctrl.x, "y": ctrl.y}
	var gx = ownX - c.x
	var gy = C.FH/2 - c.y
	var gl = Vector2(gx, gy).length()
	if gl == 0: gl = 1.0
	var g = {"x": gx / gl, "y": gy / gl}
	var perp = {"x": -g.y, "y": g.x}
	var spd = Vector2(ctrl.vx, ctrl.vy).length()
	var closing = ctrl.vx * g.x + ctrl.vy * g.y
	var incoming = spd > 4.5 and closing > 1.5
	var threat = (pressZone and (incoming or closing > 2.0 or dangerZone)) or (pressTac and ballOwnDist < C.FW * 0.75)
	var scored = []
	for q in cand:
		var IP = interceptPointFor(q, c, ctrl, g, threat)
		var goalSide = (q.x - c.x) * g.x + (q.y - c.y) * g.y
		var dC = Vector2(q.x - c.x, q.y - c.y).length()
		var sc = Vector2(IP.x - q.x, IP.y - q.y).length() + dC * 0.25
		if goalSide < 0:
			sc += (-goalSide) * 1.8 + 6
		scored.append({"q": q, "IP": IP, "goalSide": goalSide, "sc": sc})
	scored.sort_custom(func(a, b2): return a.sc < b2.sc)
	if not scored.size():
		return plan
	var first = scored[0]
	plan.threat = threat
	plan.spd = spd
	plan.closing = closing
	plan.g = g
	plan.perp = perp
	plan.primary = first.q
	plan.primaryIP = first.IP
	if not threat:
		return plan
	var along1 = (first.IP.x - c.x) * g.x + (first.IP.y - c.y) * g.y
	var lat1 = (first.IP.x - c.x) * perp.x + (first.IP.y - c.y) * perp.y
	var side
	if absf(lat1) < 1.2:
		var inside = perp.y * (C.FH/2 - c.y)
		side = C.signf(inside) if absf(inside) > 0.01 else 1.0
	else:
		side = -C.signf(lat1)
	var coverAlong = C.clampf(maxf(along1 + 2.6, 7.5), 7.5, 17)
	var width = C.clampf(3.8 + coverAlong * 0.18, 3.8, 6.4)
	var cover = {"x": C.clampf(c.x + g.x * coverAlong + perp.x * side * width, 2, C.FW - 2), "y": C.clampf(c.y + g.y * coverAlong + perp.y * side * width, 2, C.FH - 2)}
	var second = null
	var bs2 = 1e9
	for i in range(1, scored.size()):
		var q2 = scored[i].q
		var sc2 = Vector2(cover.x - q2.x, cover.y - q2.y).length()
		if scored[i].goalSide < 0:
			sc2 += (-scored[i].goalSide) * 1.8 + 6
		if sc2 < bs2:
			bs2 = sc2
			second = q2
	if second:
		var d2c = Vector2(second.x - c.x, second.y - c.y).length()
		var doublePress = d2c < 9.5 or (pressTac and d2c < 13)
		var doubleIP = {"x": C.clampf(first.IP.x + g.x * 1.5 + perp.x * side * 2.6, 2, C.FW - 2), "y": C.clampf(first.IP.y + g.y * 1.5 + perp.y * side * 2.6, 2, C.FH - 2)}
		plan.secondary = second
		plan.cover = cover
		plan.doublePress = doublePress
		plan.doubleIP = doubleIP
	return plan


# ---------- goalkeeper ----------
func gkAI(p, dt) -> void:
	var b = G.ball
	var bl = p.team == 'B'
	var ownX = 0.0 if bl else C.FW
	var dir = 1.0 if bl else -1.0
	var ownBall = G.ctrl and G.ctrl.team == p.team
	var oppBall = not ownBall and G.ctrl and G.ctrl.team != p.team
	var toward = (bl and b.vx < -3) or (not bl and b.vx > 3)
	var shotAtMe = b.shot and b.shooter and b.shooter.team != p.team and toward and absf(b.vx) > 8
	var dGoal = Vector2(b.x - ownX, b.y - C.FH/2).length()
	var tx = ownX + dir * 6.5
	var ty = C.clampf(C.FH/2 + (b.y - C.FH/2) * 0.42, C.FH/2 - 19, C.FH/2 + 19)
	var eff = 1.0
	var gkWant = false
	if shotAtMe:
		if not p.get("rxSeen", false):
			p.rxSeen = true
			p.rxT = 0.0
		p.rxT += dt
		if p.rxT > 0.10:
			var tc = (ownX - b.x) / b.vx
			if tc > 0 and tc < 1.0:
				ty = C.clampf(b.y + b.vy * tc, C.GOAL_Y1 - 2, C.GOAL_Y2 + 2)
				tx = ownX + dir * (3.4 if absf(b.x - ownX) < 13 else 6.0)
				eff = 1.05
				gkWant = true
	else:
		p.rxSeen = false
		p.rxT = 0.0
		var threat = dGoal < 50 and not ownBall and (oppBall or dGoal < 32)
		if threat and not G.setPiece:
			var vx = b.x - ownX
			var vy = b.y - C.FH/2
			var vl = Vector2(vx, vy).length()
			if vl == 0: vl = 1.0
			var out = C.clampf(6 + (dGoal - 15) * 0.085, 6, 11)
			var step = minf(out, maxf(0, vl - 3))
			tx = ownX + vx / vl * step
			ty = C.clampf(C.FH/2 + vy / vl * step, C.GOAL_Y1 - 5, C.GOAL_Y2 + 5)
			eff = 1.0
		elif not G.ctrl and not b.shot and dGoal < 23 and b.z < 2.0 and Vector2(b.x - p.x, b.y - p.y).length() < 14 and not G.setPiece:
			tx = C.clampf(b.x - 2.2, 4, 22) if bl else C.clampf(b.x + 2.2, C.FW - 22, C.FW - 4)
			ty = C.clampf(b.y, 46, 90)
			eff = 1.25
			gkWant = true
		elif ownBall:
			tx = ownX + dir * C.clampf(8 + absf(G.ctrl.x - ownX) * 0.055, 7, 14)
			ty = C.clampf(C.FH/2 + (b.y - C.FH/2) * 0.35, 52, 84)
	moveTo(p, tx, ty, dt, eff, wantsSprint(p, gkWant), 'gk' if gkWant else 'walk')

func tryJump(p) -> void:
	if p.z > 0 or p.jumpCd > 0:
		return
	var b = G.ball
	if b.z < 1.1 and b.vz <= 0.5:
		return
	var rx = b.x - p.x
	var ry = b.y - p.y
	var rvx = b.vx - p.vx
	var rvy = b.vy - p.vy
	var rv2 = rvx * rvx + rvy * rvy
	if rv2 < 1:
		return
	var tca = -(rx * rvx + ry * rvy) / rv2
	if tca < 0 or tca > 0.34:
		return
	var cx = rx + rvx * tca
	var cy = ry + rvy * tca
	if Vector2(cx, cy).length() > C.HEAD_REACH + 0.25:
		return
	var pz = b.z + b.vz * tca - 0.5 * C.G_BALL * tca * tca
	if pz < 1.5 or pz > C.H_PLAYER + C.JUMP_APEX + 0.55:
		return
	p.vz = C.JUMP_V
	p.jumpCd = 0.9
	p.z = 0.001
	exertMax(p, 0.15)

# keeper outlet (real implementation — replaces the simple version)
func gkBestOutlet(p):
	var b = G.ball
	var bl = p.team == 'B'
	var ownX = 0.0 if bl else C.FW
	var dir = 1.0 if bl else -1.0
	var best = null
	for m in onField():
		if m.team != p.team or m.role == 'GK':
			continue
		var d = Vector2(m.x - b.x, m.y - b.y).length()
		if d < 7.5 or d > 69:
			continue
		var open = minf(18, nearestOppDistTo(m))
		var blocked = laneBlockers(p, m.x, m.y, 2.8)
		var fwd = (m.x - b.x) * dir
		var nearOwnBox = absf(m.x - ownX) < 27
		var s = open * 2.1 - blocked * 24 - d * 0.11 + fwd * 0.3
		if nearOwnBox and open < 7.5:
			s -= 40
		if open < 5.5:
			s -= 25
		if blocked > 0:
			s -= 15
		if not best or s > best.score:
			best = {"mate": m, "score": s, "open": open, "blocked": blocked, "d": d}
	return best

func distributeGK(p) -> void:
	G.gkHold = null
	var b = G.ball
	var bl = p.team == 'B'
	var dir = 1.0 if bl else -1.0
	var out = gkBestOutlet(p)
	var safe = out and out.blocked == 0 and out.open >= 7 and out.d <= 53 and out.score > -6
	if safe:
		doPass(p, out.mate, {"lob": out.d > 23})
		say(p, '여기!', 1.2)
	else:
		var bestT = null
		var bs = -1e9
		for cand in [{"x": C.clampf(b.x + dir * 55, 19, C.FW - 19), "y": 33.0}, {"x": C.clampf(b.x + dir * 55, 19, C.FW - 19), "y": C.FH - 33}, {"x": C.clampf(b.x + dir * 48, 19, C.FW - 19), "y": C.FH/2}]:
			var crowd = 0
			var mates = 0
			for q in onField():
				var dl = Vector2(q.x - cand.x, q.y - cand.y).length()
				if dl < 16:
					if q.team != p.team and q.role != 'GK':
						crowd += 1
					elif q.team == p.team and q.role != 'GK':
						mates += 1
			var sc = -crowd * 3 + mates * 2
			if sc > bs:
				bs = sc
				bestT = cand
		var tx = bestT.x if bestT else C.clampf(b.x + dir * 55, 19, C.FW - 19)
		var ty = C.clampf(bestT.y + C.rndf(-8, 8), 14, C.FH - 14) if bestT else C.clampf(C.FH/2 + C.rndf(-24, 24), 16, C.FH - 16)
		lobPassTo(tx, ty, p, C.rndf(12.5, 14.5))
		say(p, C.pick(['길게!','올린다!']), 1.2)
	p.kickLock = 0.4
	p.touchCd = 0.3
	p.kickAnim = 0.14

# ---------- player collisions ----------
func resolvePlayerCollisions() -> void:
	var ps = onField()
	var minD = 2 * C.R_PLAYER
	for i in ps.size():
		var a = ps[i]
		for j in range(i + 1, ps.size()):
			var c = ps[j]
			var dx = c.x - a.x
			var dy = c.y - a.y
			var d = Vector2(dx, dy).length()
			if d >= minD:
				continue
			if d < 1e-4:
				dx = C.rndf(-1, 1)
				dy = C.rndf(-1, 1)
				d = Vector2(dx, dy).length()
				if d == 0: d = 1.0
			var nx = dx / d
			var ny = dy / d
			var overlap = minD - d
			var ma = massOf(a)
			var mb = massOf(c)
			var corr = overlap * 0.7
			a.x -= nx * corr * (mb / (ma + mb))
			a.y -= ny * corr * (mb / (ma + mb))
			c.x += nx * corr * (ma / (ma + mb))
			c.y += ny * corr * (ma / (ma + mb))
			var rvx = c.vx - a.vx
			var rvy = c.vy - a.vy
			var vn = rvx * nx + rvy * ny
			if vn < 0:
				var e = 0.25
				var jimp = -(1 + e) * vn / (1 / ma + 1 / mb)
				a.vx -= jimp / ma * nx
				a.vy -= jimp / ma * ny
				c.vx += jimp / mb * nx
				c.vy += jimp / mb * ny

# ---------- main update ----------
func update(dt) -> void:
	absT += dt
	if G.bannerT > 0:
		G.bannerT -= dt
		if G.bannerT <= 0:
			G.banner = ''
			G.bannerT = 0
	if G.cooldown > 0:
		G.cooldown -= dt
	if G.phase == 'half':
		halfTimer -= dt
		if halfTimer <= 0.0:
			startSecondHalf()
		return
	if G.phase == 'shootout':
		soTimer -= dt
		if soTimer <= 0.0:
			soTimer = 0.9
			if decidedSo():
				finishMatch()
			else:
				soKick()
				if decidedSo():
					finishMatch()
		return
	if G.phase != 'play' and G.phase != 'golden':
		return
	if G.freeze > 0:
		G.freeze -= dt
		if G.goalNet:
			stepBallNet(dt)
		if G.freeze <= 0 and G.goalNet:
			var conceding = 'R' if G.goalNet.team == 'B' else 'B'
			G.goalNet = null
			if G.phase == 'play' or G.phase == 'golden':
				resetKickoff(conceding)
		return
	var limit = G.GOLDEN if G.phase == 'golden' else G.HALF
	G.t += dt
	if G.t >= limit and absf(G.ball.x - C.FW * 0.5) <= C.FW * 0.18:
		endPeriod()
		return
	var b = G.ball
	for p in onField():
		if p.bubbleT > 0:
			p.bubbleT -= dt
			if p.bubbleT <= 0:
				p.bubble = null
		if p.tackleCd > 0: p.tackleCd -= dt
		if p.slideCd > 0: p.slideCd -= dt
		if p.touchCd > 0: p.touchCd -= dt
		if p.kickLock > 0: p.kickLock -= dt
		if p.headCd > 0: p.headCd -= dt
		if p.jumpCd > 0: p.jumpCd -= dt
		if p.kickAnim > 0: p.kickAnim -= dt
		if p.urgentCmd and p.urgentCmd.until <= absT:
			p.urgentCmd = null
		if p.cmdNow and p.buffUntil <= absT:
			p.cmdNow = false
	for p in onField():
		if p.st <= C.ST_LOW:
			p.exhausted = true
		elif p.st >= C.ST_HIGH:
			p.exhausted = false
		p.sprint = false
		p.sprintCtx = 'idle'
	# keeper holding
	if G.gkHold:
		var h = G.gkHold
		var p = h.gk
		if p.on == false or p.role != 'GK':
			G.gkHold = null
		else:
			h.t += dt
			b.x = p.x + (1.0 if p.team == 'B' else -1.0)
			b.y = p.y
			b.z = 1.4
			b.vx = 0; b.vy = 0; b.vz = 0
			b.lastTouch = p
			moveTo(p, C.clampf(p.x, 7, 19) if p.team == 'B' else C.clampf(p.x, C.FW - 19, C.FW - 7), C.clampf(C.FH/2 + (p.y - C.FH/2) * 0.3, C.FH/2 - 19, C.FH/2 + 19), dt, 0.6)
			if h.t > 0.9:
				distributeGK(p)
	# set piece countdown
	if G.setPiece and not G.gkHold:
		var sp = G.setPiece
		sp.t -= dt
		if sp.type == 'kickin' and sp.taker:
			b.x = sp.taker.x
			b.y = sp.taker.y
			b.z = 2.1
			b.vx = 0; b.vy = 0; b.vz = 0
			b.lastTouch = sp.taker
			var MIN_D = 11.0
			for op in onField():
				if op.role == 'GK' or op == sp.taker or op.team == sp.team:
					continue
				var ox = op.x - sp.spot.x
				var oy = op.y - sp.spot.y
				var od = Vector2(ox, oy).length()
				if od < MIN_D:
					var ol = od if od else 0.01
					op.x = C.clampf(sp.spot.x + ox / ol * MIN_D, 1.6, C.FW - 1.6)
					op.y = C.clampf(sp.spot.y + oy / ol * MIN_D, 1.6, C.FH - 1.6)
					op.vx = 0; op.vy = 0
		if sp.t <= 0:
			G.setPiece = null
			executeSetPiece(sp)
	# possession stat
	var possTeam = G.ctrl.team if G.ctrl else (b.lastTouch.team if b.lastTouch else null)
	if possTeam == 'B':
		G.stats.posB += dt
	elif possTeam == 'R':
		G.stats.posR += dt
	var prevCtrl = G.ctrl
	G.ctrl = computeCarrier()
	# 예약 음성 지시 발동
	if pendingVoice:
		if absT > pendingVoice.until:
			pendingVoice = null
			toast('공을 못 잡아 지시 취소됨')
		elif G.ctrl and G.ctrl.team == 'B' and G.ctrl.on:
			var cv = pendingVoice
			pendingVoice = null
			applyTargeted(G.ctrl, {"wantPass": cv.kind == 'pass', "wantShoot": cv.kind == 'shoot', "wantDribble": cv.kind == 'dribble', "tier": 1, "bonus": C.BUFF_TIER[1].bonus})
			toast('✔ ' + str(G.ctrl.num) + '번 ' + ('패스' if cv.kind == 'pass' else ('슛' if cv.kind == 'shoot' else '드리블')) + ' — 공 잡자마자 실행')
			sfx('confirm')
	if G.ctrl:
		if G.ctrl.team == 'B':
			G.powerB = minf(100, G.powerB + dt * 100 / 5.0)
		else:
			G.powerR = minf(100, G.powerR + dt * 100 / 5.0)
	if prevCtrl and prevCtrl != G.ctrl:
		prevCtrl.urgentCmd = null
		prevCtrl.cmdNow = false
	# 적 팀 감독 AI
	if not G.setPiece and not G.gkHold:
		if G.redCmdCd > 0:
			G.redCmdCd -= dt
		if G.redCmdCd <= 0:
			G.redCmdCd = redCoachCommand()
	# outfield AI
	for p in onField():
		if p.role == 'GK':
			continue
		if slideUpdate(p, dt):
			continue
		if G.setPiece:
			if p == G.setPiece.taker:
				steer(p, 0, 0)
				continue
			var tp = setPieceTarget(p, G.setPiece)
			moveTo(p, tp.x, tp.y, dt, 0.85)
			continue
		if G.gkHold:
			var tp2 = targetPos(p)
			moveTo(p, tp2.x, tp2.y, dt, 0.8)
			continue
		if G.ctrl == p:
			carrierAI(p, dt)
		elif G.ctrl and G.ctrl.team == p.team:
			supportAI(p, dt)
		elif p.buffUntil > absT and p.buffKind == '태클' and G.ctrl and G.ctrl.team != p.team:
			tackleHuntAI(p, dt)
		else:
			defendAI(p, dt)
	# keeper AI
	for p in onField():
		if p.role != 'GK':
			continue
		if G.gkHold and G.gkHold.gk == p:
			continue
		if G.setPiece:
			if p == G.setPiece.taker:
				steer(p, 0, 0)
				continue
			var tp3 = setPieceTarget(p, G.setPiece)
			moveTo(p, tp3.x, tp3.y, dt, 0.9)
			continue
		gkAI(p, dt)
	for p in onField():
		tryJump(p)
	for p in onField():
		updateStamina(p, dt)
	# integrate players
	for p in onField():
		if p.slideT > 0:
			var spd = 20 + 10 * (p.slideT / 0.55)
			p.vx = p.sdx * spd
			p.vy = p.sdy * spd
			p.dvx = 0; p.dvy = 0
		else:
			var accr = C.P_AIR_ACCEL if p.z > 0 else C.P_ACCEL
			var ax = p.dvx - p.vx
			var ay = p.dvy - p.vy
			var al = Vector2(ax, ay).length()
			var mx = accr * dt
			if al > mx and al > 1e-6:
				p.vx += ax / al * mx
				p.vy += ay / al * mx
			else:
				p.vx = p.dvx
				p.vy = p.dvy
			p.dvx = 0; p.dvy = 0
		p.x += p.vx * dt
		p.y += p.vy * dt
		if p.z > 0 or p.vz > 0:
			p.vz -= C.G_PLAYER * dt
			p.z += p.vz * dt
			if p.z <= 0:
				p.z = 0
				p.vz = 0
		if p.x < 1.6:
			p.x = 1.6
			if p.vx < 0: p.vx = 0
		elif p.x > C.FW - 1.6:
			p.x = C.FW - 1.6
			if p.vx > 0: p.vx = 0
		if p.y < 1.6:
			p.y = 1.6
			if p.vy < 0: p.vy = 0
		elif p.y > C.FH - 1.6:
			p.y = C.FH - 1.6
			if p.vy > 0: p.vy = 0
	resolvePlayerCollisions()
	stepBall(dt)
	# anti-stuck
	if not G.setPiece and not G.gkHold and not G.ctrl:
		var bsp = Vector2(b.vx, b.vy).length()
		if bsp < 0.6 and b.z < 0.3 and absf(b.vz) < 0.3:
			b.stillT += dt
			if b.stillT > 2.2:
				var tx2 = C.clampf(b.x + (C.FW/2 - b.x) * 0.08 + C.rndf(-4, 4), 4, C.FW - 4)
				var ty2 = C.clampf(b.y + C.rndf(-11, 11), 4, C.FH - 4)
				var dx2 = tx2 - b.x
				var dy2 = ty2 - b.y
				var dl2 = Vector2(dx2, dy2).length()
				if dl2 == 0: dl2 = 1.0
				b.vx = dx2 / dl2 * 6
				b.vy = dy2 / dl2 * 6
				b.z = 0.25
				b.vz = 2.6
				b.stillT = 0
		else:
			b.stillT = 0
	else:
		b.stillT = 0

# ---------- commands (다음 파트에서 실구현 예정 — 임시 스텁) ----------
var pendingVoice = null
var halfTimer: float = 0.0
var soTimer: float = 0.0
var lastBounceSfx = 0.0


# ---------- repair: movement / stamina / possession (part1 누락분) ----------
func wantsSprint(p, base) -> bool:
	if p.exhausted:
		return false
	return base

func exertMax(p, amt) -> void:
	p.maxSt = C.clampf(p.maxSt - amt, C.MAXST_FLOOR, 100)
	if p.st > p.maxSt:
		p.st = p.maxSt

func updateStamina(p, dt) -> void:
	var moving = Vector2(p.dvx, p.dvy).length() > 1.0
	if p.sprint:
		var rate = C.ST_DRAIN.get(p.sprintCtx, C.ST_DRAIN.sprint)
		p.st = C.clampf(p.st - rate * dt, 0, p.maxSt)
	else:
		p.st = minf(p.maxSt, p.st + (C.ST_REC_WALK if moving else C.ST_REC_STAND) * dt)
	var decay = C.MAXST_DECAY_T + (C.MAXST_DECAY_SPRINT if p.sprint else (C.MAXST_DECAY_WALK if moving else 0.0))
	var before = p.maxSt
	p.maxSt = C.clampf(p.maxSt - decay * dt, C.MAXST_FLOOR, 100)
	if p.maxSt < before and p.st > p.maxSt:
		p.st = p.maxSt

func computeCarrier():
	if G.gkHold or G.setPiece or G.freeze > 0:
		return null
	var b = G.ball
	var prev = G.ctrl
	var best = null
	var bd = 1e9
	for p in onField():
		if p.role == 'GK':
			continue
		if p.headCd > 0 or b.shot:
			continue
		var d = Vector2(p.x - b.x, p.y - b.y).length()
		if d > C.CONTROL_R + 0.2:
			continue
		if b.z > p.z + C.CONTROL_Z + 0.35:
			continue
		var rs = Vector2(b.vx - p.vx, b.vy - p.vy).length()
		if rs > 40 and b.passTo != p and p != prev:
			continue
		if d < bd:
			bd = d
			best = p
	if prev and prev != best and prev.role != 'GK' and prev.headCd <= 0 and prev.on != false:
		var dp = Vector2(prev.x - b.x, prev.y - b.y).length()
		var rs2 = Vector2(b.vx - prev.vx, b.vy - prev.vy).length()
		if dp <= C.CONTROL_R + 0.2 and b.z <= prev.z + C.CONTROL_Z + 0.35 and (rs2 <= 40 or b.passTo == prev) and dp <= bd + 1.2:
			best = prev
	return best

func steer(p, dvx, dvy) -> void:
	p.dvx = dvx
	p.dvy = dvy
	if not dvx and not dvy:
		p.sprint = false
		p.sprintCtx = 'idle'

func moveTo(p, tx, ty, dt, eff = 1.0, sprintWant = false, ctx = '') -> void:
	var dx = tx - p.x
	var dy = ty - p.y
	var d = Vector2(dx, dy).length()
	var sprint = sprintWant and not p.exhausted and d > 1.5
	p.sprint = sprint
	p.sprintCtx = (ctx if ctx else 'run') if sprint else 'walk'
	var sp = speedOf(p) * eff * (1.0 if sprint else C.WALK_MUL)
	if d < 0.25 or sp < 0.01:
		p.dvx = 0
		p.dvy = 0
		if not sprint:
			p.sprintCtx = 'idle'
		return
	var f = minf(1, d / (sp * 0.25 + 0.001))
	p.dvx = dx / d * sp * f
	p.dvy = dy / d * sp * f

func nearestOpp(p):
	var best = null
	var bd = 1e9
	for q in onField():
		if q.team == p.team:
			continue
		var d = C.distf(q, p)
		if d < bd:
			bd = d
			best = q
	return best if best else {"x": -99, "y": -99}

func nearestMate(p):
	var best = null
	var bd = 1e9
	for m in onField():
		if m == p or m.team != p.team or m.role == 'GK':
			continue
		var d = C.distf(p, m)
		if d < bd:
			bd = d
			best = m
	return best

func laneBlockedCount(p, tx, ty) -> int:
	var b = G.ball
	var d = Vector2(tx - b.x, ty - b.y).length()
	if d == 0: d = 1.0
	var n = 0
	for q in onField():
		if q.team == p.team or q.role == 'GK':
			continue
		var t = ((q.x - b.x) * (tx - b.x) + (q.y - b.y) * (ty - b.y)) / (d * d)
		if t > 0.05 and t < 0.95:
			var px = b.x + (tx - b.x) * t
			var py = b.y + (ty - b.y) * t
			if Vector2(q.x - px, q.y - py).length() < 2.8:
				n += 1
	return n

func forwardBlocked(p) -> bool:
	var b = G.ball
	var dir = 1.0 if p.team == 'B' else -1.0
	for q in onField():
		if q.team == p.team or q.role == 'GK':
			continue
		var dx = (q.x - b.x) * dir
		if dx < -1 or dx > 34:
			continue
		var dy = absf(q.y - b.y)
		if dy < 4.1 + maxf(0, dx) * 0.44:
			return true
	return false

func goalOf(team) -> Dictionary:
	return {"x": C.FW, "y": C.FH/2} if team == 'B' else {"x": 0.0, "y": C.FH/2}

func atkDirOf(team) -> float:
	return 1.0 if team == 'B' else -1.0

func laneBlockers(p, tx, ty, laneW = 2.8) -> int:
	var b = G.ball
	var dx = tx - b.x
	var dy = ty - b.y
	var d2 = dx * dx + dy * dy
	if d2 == 0: d2 = 1.0
	var n = 0
	for q in onField():
		if q.team == p.team or q.role == 'GK':
			continue
		var t = ((q.x - b.x) * dx + (q.y - b.y) * dy) / d2
		if t > 0.04 and t < 0.96:
			var px = b.x + dx * t
			var py = b.y + dy * t
			if Vector2(q.x - px, q.y - py).length() < laneW:
				n += 1
	return n

func openSpaceAt(p, x, y) -> float:
	var md = 60.0
	for q in onField():
		if q.team == p.team:
			continue
		var d = Vector2(q.x - x, q.y - y).length()
		if d < md:
			md = d
	return md

func nearestOppDistTo(m) -> float:
	var bd = 99.0
	for q in onField():
		if q.team == m.team:
			continue
		var d = Vector2(q.x - m.x, q.y - m.y).length()
		if d < bd:
			bd = d
	return bd

func spaceAheadOf(m) -> float:
	var dir = atkDirOf(m.team)
	var room = 32.0
	for q in onField():
		if q.team == m.team:
			continue
		var ahead = (q.x - m.x) * dir
		if ahead > -2 and ahead < 21 and absf(q.y - m.y) < 14:
			room = minf(room, maxf(0, ahead))
	return room


# ---------- repair: tackle / slide (part4 누락분) ----------
func tackleAttempt(p, c) -> void:
	var b = G.ball
	if p.tackleCd > 0 or p.kickLock > 0 or b.z > 1.0:
		return
	var db = Vector2(p.x - b.x, p.y - b.y).length()
	if db <= C.KICK_R:
		p.tackleCd = 0.5
		p.kickAnim = 0.14
		p.vx += (b.x - p.x) * 1.1
		p.vy += (b.y - p.y) * 1.1
		exertMax(p, 0.25)
		var chance = C.clampf((effStat(p, 'def') * acc(p, 1) - effStat(c, 'spd') * 0.25) / 100.0, 0.08, 0.85)
		if c.urgentCmd and c.urgentCmd.until > absT:
			chance *= 0.35
		if randf() < chance:
			var dx = c.x - p.x
			var dy = c.y - p.y
			var dl = Vector2(dx, dy).length()
			if dl == 0: dl = 1.0
			b.vx = dx / dl * C.rndf(15, 25) + C.rndf(-4, 4)
			b.vy = dy / dl * C.rndf(15, 25) + C.rndf(-6, 6)
			b.vz = C.rndf(1.5, 3.2)
			b.lastTouch = p
			b.passTo = null
			b.shot = false
			b.gkMissed = null
			b.stillT = 0
			c.kickLock = 0.42
			c.touchCd = 0.32
			say(p, C.pick(['가지마!','뺏는다!','여기 없다!']))
			sfx('tackle')
		elif randf() < 0.10 and p.per == '투지형':
			foul(p, c)

func slideAttempt(p, c, anyRole = false) -> void:
	var b = G.ball
	if p.role != 'DF' and not anyRole:
		return
	if p.slideT > 0 or p.downT > 0 or p.slideCd > 0 or p.tackleCd > 0 or p.kickLock > 0 or b.z > 1.2:
		return
	var d = Vector2(c.x - p.x, c.y - p.y).length()
	if d < 8 or d > 14:
		return
	if randf() >= 0.7:
		p.slideCd = 1.5
		return
	p.slideCd = 5
	p.slideT = 0.55
	var dx = b.x - p.x
	var dy = b.y - p.y
	var dl = Vector2(dx, dy).length()
	if dl == 0: dl = 1.0
	p.sdx = dx / dl
	p.sdy = dy / dl
	var SP = 30.0
	p.vx = p.sdx * SP
	p.vy = p.sdy * SP
	exertMax(p, 0.6)
	say(p, C.pick(['들어간다!','뺏는다!!','슬라이딩!']))
	sfx('tackle')
	var dodgeP = 0.7 if (c.urgentCmd and c.urgentCmd.until > absT) else 0.3
	if randf() < dodgeP:
		c.vz = C.JUMP_V * 0.55
		if c.z <= 0:
			c.z = 0.01
		b.vz = maxf(b.vz, 3.4)
		b.lastTouch = c
		say(c, C.pick(['점프!','피한다!','호호!']))

func slideUpdate(p, dt) -> bool:
	var b = G.ball
	if p.slideT > 0:
		p.slideT -= dt
		steer(p, 0, 0)
		if Vector2(p.x - b.x, p.y - b.y).length() < C.KICK_R * 1.15 and b.z < 0.9:
			b.vx = p.sdx * C.rndf(20, 30) + C.rndf(-4, 4)
			b.vy = p.sdy * C.rndf(20, 30) + C.rndf(-5, 5)
			b.vz = C.rndf(1, 2.5)
			b.lastTouch = p
			b.passTo = null
			b.shot = false
			b.gkMissed = null
			b.stillT = 0
			if G.ctrl and G.ctrl.team != p.team:
				G.ctrl.kickLock = 0.5
				G.ctrl.touchCd = 0.35
			say(p, C.pick(['가지마!','여기 없다!','뺏었다!']))
			sfx('tackle')
			p.slideT = 0
			p.downT = 0.9
		elif p.slideT <= 0:
			var c = G.ctrl
			if c and c.team != p.team and c.z < 0.4 and Vector2(c.x - p.x, c.y - p.y).length() < 2.6 and randf() < 0.25:
				foul(p, c)
			p.slideT = 0
			p.downT = 0.9
		return true
	if p.downT > 0:
		p.downT -= dt
		steer(p, 0, 0)
		return true
	return false


# ---------- repair: ball physics (part3 누락분) ----------
func stepBallNet(dt) -> void:
	var b = G.ball
	var right = b.x > C.FW/2
	var lineX = C.FW if right else 0.0
	var dir = 1.0 if right else -1.0
	if b.z > 0 or b.vz > 0:
		b.vz -= C.G_BALL * dt
		b.z += b.vz * dt
		if b.z <= 0:
			b.z = 0
			b.vz = -b.vz * 0.3
			if absf(b.vz) < 1:
				b.vz = 0
	var ad = exp(-8 * dt)
	b.vx *= ad
	b.vy *= ad
	b.x += b.vx * dt
	b.y += b.vy * dt
	var rel = (b.x - lineX) * dir
	var maxRel = C.NET_D - C.R_BALL
	if rel > maxRel:
		b.x = lineX + dir * maxRel
		b.vx = -b.vx * 0.15
	if rel < 0:
		b.x = lineX
		b.vx = b.vx * 0.25
	if b.y < C.GOAL_Y1 + C.R_BALL:
		b.y = C.GOAL_Y1 + C.R_BALL
		b.vy = absf(b.vy) * 0.2
	if b.y > C.GOAL_Y2 - C.R_BALL:
		b.y = C.GOAL_Y2 - C.R_BALL
		b.vy = -absf(b.vy) * 0.2
	b.spin += (Vector2(b.vx, b.vy).length() * dt) / C.R_BALL * 1.2

func stepBall(dt) -> void:
	var b = G.ball
	var sp = Vector3(b.vx, b.vy, b.vz).length()
	var n = int(C.clampf(ceil((sp * dt + Vector2(b.vx, b.vy).length() * dt) / 0.45), 1, 10))
	var h = dt / n
	for i in n:
		if G.freeze > 0 or G.setPiece or G.gkHold:
			break
		stepBallOnce(h)

func stepBallOnce(h) -> void:
	var b = G.ball
	var prevX = b.x
	var airborne = (b.z > 0.0001) or (b.vz > 0.0001)
	if airborne:
		b.vz -= C.G_BALL * h
		var ad = exp(-C.AIR_DRAG * h)
		b.vx *= ad
		b.vy *= ad
	else:
		var fr = exp(-C.ROLL_FRIC * h)
		b.vx *= fr
		b.vy *= fr
		if Vector2(b.vx, b.vy).length() < 0.12:
			b.vx = 0
			b.vy = 0
	b.x += b.vx * h
	b.y += b.vy * h
	b.z += b.vz * h
	if b.z <= 0:
		b.z = 0
		if b.vz < -1.4:
			if absT - lastBounceSfx > 0.12:
				lastBounceSfx = absT
				sfx('bounce')
			b.vz = -b.vz * C.REST_GROUND
			b.vx *= 0.88
			b.vy *= 0.88
			if b.vz < 1.0:
				b.vz = 0
		else:
			b.vz = 0
	if b.barCd > 0:
		b.barCd -= h
	b.spin += (Vector2(b.vx, b.vy).length() * h) / C.R_BALL * 1.2
	# goal posts
	if b.z < C.H_GOAL:
		for post in C.POSTS:
			var dx = b.x - post.x
			var dy = b.y - post.y
			var dd = Vector2(dx, dy).length()
			var minD = C.R_POST + C.R_BALL
			if dd < minD and dd > 1e-6:
				var nx = dx / dd
				var ny = dy / dd
				b.x = post.x + nx * minD
				b.y = post.y + ny * minD
				var vn = b.vx * nx + b.vy * ny
				if vn < 0:
					b.vx -= (1 + 0.68) * vn * nx
					b.vy -= (1 + 0.68) * vn * ny
					b.vz *= 0.55
					b.barCd = 0.15
					b.shot = false
					b.passTo = null
					banner('골대!', 0.8)
					sfx('post')
	# crossbar & goal mouth
	if b.barCd <= 0 and b.y > C.GOAL_Y1 - 0.3 and b.y < C.GOAL_Y2 + 0.3:
		var cz = b.z + C.R_BALL
		for lineX in [0.0, C.FW]:
			var crossing = (prevX < lineX and b.x >= lineX) or (prevX > lineX and b.x <= lineX)
			var near = absf(b.x - lineX) < C.R_BALL + 0.5
			if not crossing and not near:
				continue
			if absf(cz - C.H_GOAL) < C.R_BALL + 0.12:
				var dir = 1.0 if lineX == 0 else -1.0
				var into = b.vx * dir < 0
				b.x = lineX + dir * (C.R_BALL + 0.45)
				if into:
					b.vx = -b.vx * 0.5
				b.vz = maxf(0, -b.vz * 0.4 + 1.0)
				b.vy *= 0.8
				b.barCd = 0.25
				b.shot = false
				b.passTo = null
				banner('크로스바!', 0.9)
				sfx('post')
				continue
			if crossing and b.y > C.GOAL_Y1 and b.y < C.GOAL_Y2 and (b.z + 2 * C.R_BALL) < C.H_GOAL:
				goal('B' if lineX == C.FW else 'R')
				return
	# out of play
	if b.y < 0 or b.y > C.FH:
		handleTouchlineOut()
		return
	if b.x < 0 or b.x > C.FW:
		handleGoalLineOut()
		return
	ballVsPlayers(h)
	if not G.setPiece and b.z <= 0.001 and Vector2(b.vx, b.vy).length() < 10:
		b.passTo = null

func ballVsPlayers(h) -> void:
	var b = G.ball
	if G.setPiece or G.gkHold:
		return
	var ps = onField()
	ps.sort_custom(func(a, c): return Vector2(a.x - b.x, a.y - b.y).length() < Vector2(c.x - b.x, c.y - b.y).length())
	for p in ps:
		var dx = p.x - b.x
		var dy = p.y - b.y
		var d = Vector2(dx, dy).length()
		# keeper save on a shot
		if p.role == 'GK' and b.shot and b.shooter and b.shooter.team != p.team and b.gkMissed != p and (not G.gkHold or G.gkHold.gk != p):
			var reach = C.GK_REACH + p.z * 0.6
			var top = p.z + C.H_PLAYER + 1.3
			if d < reach and b.z < top:
				var spd = Vector2(b.vx, b.vy).length()
				var chance = C.clampf(0.42 + (effStat(p, 'def') - effStat(b.shooter, 'shoot')) * 0.009 - spd * 0.0022, 0.15, 0.84)
				if randf() < chance:
					b.shot = false
					b.passTo = null
					b.gkMissed = null
					if randf() < 0.62:
						G.gkHold = {"gk": p, "t": 0.0}
						b.vx = 0; b.vy = 0; b.vz = 0
						say(p, '캐치!', 1.6)
						toast('🧤 선방!')
						sfx('save')
					else:
						var side = -1.0 if b.y < p.y else 1.0
						var goalDir = -1.0 if p.team == 'B' else 1.0
						b.vx = goalDir * C.rndf(6, 13)
						b.vy = side * C.rndf(13, 28)
						b.vz = C.rndf(4, 8)
						b.lastTouch = p
						say(p, '선방!', 1.8)
						toast('🧤 선방!')
						sfx('save')
					return
				else:
					b.gkMissed = p
					continue
		# header / volley
		var zLo = p.z + C.CONTROL_Z
		var zHi = p.z + C.H_PLAYER + 0.45
		if p.headCd <= 0 and p.kickLock <= 0 and b.z > zLo and b.z <= zHi and d < C.HEAD_REACH:
			doHeader(p)
			return
		if b.z > p.z + C.H_PLAYER:
			continue
		var minD = C.R_PLAYER + C.R_BALL
		if p.role == 'GK':
			minD += 0.35
		if d < minD and d > 1e-6:
			var nx = dx / d
			var ny = dy / d
			if G.ctrl == p:
				continue
			var relx = b.vx - p.vx
			var rely = b.vy - p.vy
			var vn = relx * nx + rely * ny
			var rspd = Vector2(relx, rely).length()
			var canPlay = p.kickLock <= 0 and b.z <= p.z + C.CONTROL_Z + 0.15
			if canPlay and not b.shot and (vn > 0 or rspd < 14):
				var trapChance
				if b.passTo == p:
					trapChance = 0.95
				elif rspd < 16:
					trapChance = 0.95
				else:
					trapChance = C.clampf(0.25 + (effStat(p, 'def') * 0.6 + effStat(p, 'pass') * 0.4) / 220.0 - rspd * 0.006, 0.1, 0.85)
				if p.role == 'GK' and rspd < 30:
					trapChance = maxf(trapChance, 0.92)
				if randf() < trapChance:
					b.vx = p.vx * 0.92
					b.vy = p.vy * 0.92
					b.vz = 0
					b.z = minf(b.z, 0.05)
					b.lastTouch = p
					b.passTo = null
					b.shot = false
					b.gkMissed = null
					p.touchCd = 0
					p.kickLock = 0.04
					if p.role == 'GK':
						G.gkHold = {"gk": p, "t": 0.0}
					return
			# body deflection
			if vn > 0:
				b.x = p.x - nx * minD
				b.y = p.y - ny * minD
				b.vx -= (1 + 0.42) * vn * nx
				b.vy -= (1 + 0.42) * vn * ny
				b.vz *= 0.7
				b.lastTouch = p
				b.shot = false
				b.passTo = null
				b.gkMissed = null
				return

func doHeader(p) -> void:
	sfx('header')
	var b = G.ball
	var bl = p.team == 'B'
	var gx = C.FW if bl else 0.0
	var distGoal = Vector2(gx - p.x, C.FH/2 - p.y).length()
	p.headCd = 0.55
	p.kickLock = 0.4
	p.kickAnim = 0.14
	exertMax(p, 0.2)
	var accv = C.clampf(acc(p, 1), 0.3, 1.05)
	if p.role == 'GK':
		var dirx = 1.0 if bl else -1.0
		b.vx = dirx * C.rndf(16, 24) + p.vx * 0.2
		b.vy = (-1.0 if p.y < C.FH/2 else 1.0) * C.rndf(5, 20)
		b.vz = C.rndf(5, 8)
		b.shot = false
		b.shooter = null
		say(p, '펀칭!', 1.5)
	elif distGoal < 36 and randf() < (0.85 if p.role == 'FW' else 0.55):
		var ty = C.clampf(C.FH/2 + C.rndf(-12, 12) * (1.05 - accv + 0.35), C.GOAL_Y1 + 2, C.GOAL_Y2 - 2)
		var dd = Vector2(gx - b.x, ty - b.y).length()
		if dd == 0: dd = 1.0
		var spd = 30 + effStat(p, 'shoot') * 0.14
		b.vx = (gx - b.x) / dd * spd
		b.vy = (ty - b.y) / dd * spd
		b.vz = -C.rndf(1.2, 3.2)
		b.shot = true
		b.shooter = p
		b.gkMissed = null
		if bl:
			G.stats.shotsB += 1
		else:
			G.stats.shotsR += 1
		say(p, '헤딩 슛!', 1.6)
	else:
		var mate = bestPassOption(p)
		var tx
		var ty2
		if mate and randf() < 0.6:
			tx = C.clampf(mate.x + mate.vx * 0.4, 4, C.FW - 4)
			ty2 = C.clampf(mate.y + mate.vy * 0.4, 4, C.FH - 4)
		else:
			var dirx2 = 1.0 if bl else -1.0
			tx = C.clampf(p.x + dirx2 * C.rndf(17, 27), 4, C.FW - 4)
			ty2 = C.clampf(b.y + C.rndf(-14, 14), 8, C.FH - 8)
		var dd2 = Vector2(tx - b.x, ty2 - b.y).length()
		if dd2 == 0: dd2 = 1.0
		var spd2 = C.rndf(20, 28)
		b.vx = (tx - b.x) / dd2 * spd2 + p.vx * 0.3
		b.vy = (ty2 - b.y) / dd2 * spd2 + p.vy * 0.3
		b.vz = C.rndf(3.5, 6)
		b.shot = false
		b.shooter = null
		say(p, '헤딩!', 1.4)
	b.passTo = null
	b.lastTouch = p
	b.barCd = 0
	b.stillT = 0


# ---------- repair: defense plan wrapper + hunt + defendAI (part5 누락분) ----------
func defensePlanFor(team) -> Dictionary:
	if not G.get("_defPlan") or G._defPlan.t != absT:
		G._defPlan = {"t": absT}
	if not G._defPlan.has(team):
		G._defPlan[team] = computeDefensePlan(team)
	return G._defPlan[team]

func tackleHuntAI(p, dt) -> void:
	var c = G.ctrl
	if not c or c.team == p.team:
		defendAI(p, dt)
		return
	var tx = C.clampf(c.x + c.vx * 0.14, 2, C.FW - 2)
	var ty = C.clampf(c.y + c.vy * 0.14, 2, C.FH - 2)
	moveTo(p, tx, ty, dt, 1, wantsSprint(p, true), 'chase')
	tackleAttempt(p, c)
	slideAttempt(p, c, true)
	if p.tackleCd <= 0 and p.slideT <= 0 and p.downT <= 0 and Vector2(p.x - c.x, p.y - c.y).length() < C.KICK_R + 1.5 and p.bubbleT <= 0:
		say(p, C.pick(['뺏는다!','여기다!','태클!']), 0.9)

func defendAI(p, dt) -> void:
	var b = G.ball
	var ctrl = G.ctrl
	var bl = p.team == 'B'
	var atkDir = 1.0 if bl else -1.0
	var ownX = 0.0 if bl else C.FW
	var delayTactic = bl and (G.tactic.delay or (p.buffUntil > absT and p.buffKind == '수비'))
	if p.markId != null:
		var m = markTargetOf(p)
		if m:
			var dx = ownX - m.x
			var dy = C.FH/2 - m.y
			var dl = Vector2(dx, dy).length()
			if dl == 0: dl = 1.0
			var stand = 5.2 if delayTactic else 4.4
			var depthLeft = maxf(0.4, (absf(ownX - m.x) - 1.5) * 0.75)
			var standEff = minf(stand, depthLeft)
			var mtx = m.x + dx / dl * standEff
			var mty = m.y + dy / dl * standEff
			var dMark = Vector2(mtx - p.x, mty - p.y).length()
			var markDanger = absf(ownX - m.x) < C.DEF_THIRD
			moveTo(p, mtx, mty, dt, 0.92 if delayTactic else 1.0, wantsSprint(p, not delayTactic and dMark > 5 and (markDanger or (bl and G.tactic.press > 0))), 'chase')
			if ctrl == m and not delayTactic:
				tackleAttempt(p, m)
				slideAttempt(p, m)
			return
	var ix = b.x + b.vx * 0.26
	var iy = b.y + b.vy * 0.26
	if b.z > 0.5 or b.vz > 1:
		var tLand = (b.vz + sqrt(maxf(0, b.vz * b.vz + 2 * C.G_BALL * b.z))) / C.G_BALL
		ix = b.x + b.vx * tLand
		iy = b.y + b.vy * tLand
	ix = C.clampf(ix, 2, C.FW - 2)
	iy = C.clampf(iy, 2, C.FH - 2)
	var plan = defensePlanFor(p.team)
	var oppHasBall = plan.oppHasBall
	var pressTac = plan.pressTac
	var ballOwnDist = plan.ballOwnDist
	var dangerZone = plan.dangerZone
	var dToBall = Vector2(b.x - p.x, b.y - p.y).length()
	var isPrimary = plan.primary == p
	var isSecondary = plan.get("secondary") == p
	var tx = 0.0
	var ty = 0.0
	var eff = 1.0
	var wantSprint = false
	var sctx = 'run'
	var chaseLoose = false
	if isPrimary and oppHasBall:
		if delayTactic:
			var g = plan.g
			var stand = C.clampf(4.0 + slotYSign(p) * 0.22, 3.5, 4.5)
			tx = C.clampf(ctrl.x + g.x * stand + ctrl.vx * 0.10, 2, C.FW - 2)
			ty = C.clampf(ctrl.y + g.y * stand + ctrl.vy * 0.10, 2, C.FH - 2)
			eff = 0.9
		else:
			tx = plan.primaryIP.x
			ty = plan.primaryIP.y
		wantSprint = not delayTactic and (dangerZone or dToBall < 13 or pressTac or (plan.threat and dToBall < 30 and (plan.get("closing", 0.0) > 1.6 or plan.get("spd", 0.0) > 4.5)))
		sctx = 'press' if (pressTac and oppHasBall) else 'chase'
	elif isSecondary and oppHasBall:
		if delayTactic:
			tx = plan.cover.x
			ty = plan.cover.y
			eff = 0.9
		else:
			var t2 = plan.doubleIP if plan.get("doublePress") else plan.cover
			tx = t2.x
			ty = t2.y
			eff = 1.0
			var dT = Vector2(tx - p.x, ty - p.y).length()
			wantSprint = (plan.get("doublePress", false) or dangerZone or pressTac or plan.get("closing", 0.0) > 1.6 or plan.get("spd", 0.0) > 4.5) and dT > 4
			sctx = 'press' if plan.get("doublePress", false) else 'recovery'
	elif isPrimary and not oppHasBall:
		tx = ix
		ty = iy
		wantSprint = dToBall < 14 or dangerZone
		sctx = 'chase'
	elif isSecondary and not oppHasBall:
		tx = C.clampf(ix - atkDir * 5, 2, C.FW - 2)
		ty = C.clampf(iy + (C.FH/2 - iy) * 0.3 + slotYSign(p) * 2.5, 2, C.FH - 2)
		eff = 0.95
		wantSprint = dToBall < 14 or dangerZone
		sctx = 'chase'
	else:
		var outlet = p.role == 'FW' and oppHasBall
		var tp = targetPos(p)
		tx = tp.x
		ty = tp.y
		eff = 0.88
		if outlet:
			var floorx = C.FW/2 - 8 if bl else C.FW/2 + 8
			tx = maxf(tx, floorx) if bl else minf(tx, floorx)
		var wT = G.tactic.width if bl else 0
		var compact = (0.66 if wT < 0 else (0.84 if wT > 0 else 0.76)) if dangerZone else (0.78 if wT < 0 else (1.0 if wT > 0 else 0.9))
		ty = C.FH/2 + (ty - C.FH/2) * compact + (b.y - C.FH/2) * 0.1
		if ballOwnDist > 14 and not outlet:
			var maxAdvX = b.x - atkDir * 3
			tx = minf(tx, maxAdvX) if bl else maxf(tx, maxAdvX)
		if oppHasBall:
			var drop = 0.0 if outlet else C.clampf((C.FW * 0.3 - ballOwnDist) * 0.29, 0, 7)
			tx -= atkDir * drop
			var markThreat = null if outlet else mostDangerousOpp(p, bl)
			if markThreat:
				var btvx = markThreat.x - b.x
				var btvy = markThreat.y - b.y
				var btl = Vector2(btvx, btvy).length()
				if btl == 0: btl = 1.0
				var step = minf(5.5, btl * 0.35)
				var laneX = markThreat.x - btvx / btl * step
				var laneY = markThreat.y - btvy / btl * step
				var gtx = ownX - markThreat.x
				var gty = C.FH/2 - markThreat.y
				var gtl = Vector2(gtx, gty).length()
				if gtl == 0: gtl = 1.0
				var gsStep = minf(4.5, maxf(1.1, (absf(ownX - markThreat.x) - 1.5) * 0.7))
				var gsX = markThreat.x + gtx / gtl * gsStep
				var gsY = markThreat.y + gty / gtl * gsStep
				var cx = C.clampf(laneX * 0.55 + gsX * 0.45, 3, C.FW - 3)
				var cy = C.clampf(laneY * 0.55 + gsY * 0.45, 4, C.FH - 4)
				var blend = 0.62 if absf(ownX - markThreat.x) < C.FW * 0.15 else 0.5
				tx = tx * (1 - blend) + cx * blend
				ty = ty * (1 - blend) + cy * blend
				var limX = 18.0
				var limY = 35.0
				tx = C.clampf(tx, tp.x - limX, tp.x + limX)
				ty = C.clampf(ty, tp.y - limY, tp.y + limY)
		elif not ctrl:
			if Vector2(b.x - ownX, b.y - C.FH/2).length() < 18 and Vector2(b.x - p.x, b.y - p.y).length() < 12:
				tx = b.x
				ty = b.y
				eff = 1.0
				chaseLoose = true
			elif absf(ownX - b.x) < 13 and absf(b.y - C.FH/2) < 27 and Vector2(b.x - p.x, b.y - p.y).length() < 10:
				tx = b.x
				ty = b.y
				eff = 1.0
				chaseLoose = true
		tx = C.clampf(tx, 2, C.FW - 2)
		ty = C.clampf(ty, 2, C.FH - 2)
		var dTarget = Vector2(tx - p.x, ty - p.y).length()
		if oppHasBall and not delayTactic and dTarget > 7 and (dangerZone or pressTac or (plan.threat and dTarget > 5)):
			wantSprint = true
			sctx = 'recovery'
		elif chaseLoose and dTarget > 4:
			wantSprint = true
			sctx = 'chase'
	if oppHasBall and not delayTactic and ctrl:
		tackleAttempt(p, ctrl)
		slideAttempt(p, ctrl)
	moveTo(p, tx, ty, dt, eff, wantsSprint(p, wantSprint), sctx)


# ---------- repair: periods / kickoff / finish (part6 누락분) ----------
func resetKickoff(team) -> void:
	pendingVoice = null # 킥오프 전환 시 예약된 음성 지시 잔존 제거
	G.gkHold = null
	G.setPiece = null
	G.goalNet = null
	G.ctrl = null
	G.redCmdCd = 4 + randf()
	var b = G.ball
	b.x = C.FW/2; b.y = C.FH/2; b.z = 0
	b.vx = 0; b.vy = 0; b.vz = 0; b.spin = 0
	b.shot = false; b.shooter = null; b.passTo = null; b.lastTouch = null; b.gkMissed = null; b.barCd = 0; b.stillT = 0
	for p in onField():
		var bs = baseSlot(p)
		p.x = bs.x; p.y = bs.y; p.z = 0
		p.vx = 0; p.vy = 0; p.vz = 0; p.dvx = 0; p.dvy = 0
		p.tackleCd = 0; p.decideT = 0; p.cmdNow = false; p.touchCd = 0; p.kickLock = 0; p.kickAnim = 0; p.jumpCd = 0; p.headCd = 0; p.urgentCmd = null
	var k = null
	for p in onField():
		if p.team == team and p.role == 'FW':
			k = p
			break
	if not k:
		for p in onField():
			if p.team == team and p.role != 'GK':
				k = p
				break
	setupSetPiece('kickoff', team, C.FW/2, C.FH/2, {"t": 0.35, "banner": '', "taker": k})
	G.freeze = 0.9

func endPeriod() -> void:
	sfx('whistleLong')
	if G.phase == 'play' and G.half == 1:
		startHalftime()
	elif G.phase == 'play' and G.half == 2:
		if G.scoreB == G.scoreR:
			startGolden()
		else:
			finishMatch()
	elif G.phase == 'golden':
		finishMatch()

func startHalftime() -> void:
	pendingVoice = null
	G.phase = 'half'
	halfTimer = 15.0
	for p in onField():
		p.st = p.maxSt
		p.exhausted = false
		p.sprint = false
		p.sprintCtx = 'idle'
	halftime_started.emit()

func startSecondHalf() -> void:
	pendingVoice = null
	halfTimer = 0.0
	G.half = 2
	G.t = 0
	G.phase = 'play'
	second_half_started.emit()
	resetKickoff('R')

func startGolden() -> void:
	G.phase = 'golden'
	G.t = 0
	toast('동점! 30초 골든골 — 다음 골이 승부')
	sfx('golden')
	golden_started.emit()
	resetKickoff('B' if randf() < 0.5 else 'R')

func startShootout() -> void:
	G.phase = 'shootout'
	G.so = {"b": [], "r": [], "turn": 0}
	soTimer = 0.0
	shootout_started.emit()

func decidedSo() -> bool:
	var bs = 0
	for v in G.so.b:
		if v: bs += 1
	var rs = 0
	for v in G.so.r:
		if v: rs += 1
	var bl = G.so.b.size()
	var rl = G.so.r.size()
	if bl <= 3 and rl <= 3:
		var bRem = maxi(0, 3 - bl)
		var rRem = maxi(0, 3 - rl)
		if bs - rs > rRem or rs - bs > bRem:
			return true
	if bl >= 3 and rl >= 3 and bl == rl and bs != rs:
		return true
	return false

func soKick() -> bool:
	var blueTurn = G.so.b.size() <= G.so.r.size()
	var scored = randf() < (0.72 if blueTurn else 0.68)
	if blueTurn:
		G.so.b.append(scored)
	else:
		G.so.r.append(scored)
	sfx('soGoal' if scored else 'soMiss')
	return decidedSo()

func finishMatch() -> void:
	pendingVoice = null
	if G.scoreB != G.scoreR:
		match_finished.emit('승리!' if G.scoreB > G.scoreR else '패배…')
	elif G.so.b.is_empty() and G.so.r.is_empty():
		match_finished.emit('무승부')
	else:
		var kb = 0
		for v in G.so.b:
			if v: kb += 1
		var kr = 0
		for v in G.so.r:
			if v: kr += 1
		match_finished.emit(('승리! (승부차기)' if kb > kr else '패배… (승부차기)') + '|' + str(kb) + ':' + str(kr))
	G.phase = 'end'
	G.freeze = 0
	G.banner = ''
	G.bannerT = 0
	G.goalNet = null
	G.setPiece = null
	G.gkHold = null
	sfx('whistleLong')


func bestBoxTarget(p):
	var bl = p.team == 'B'
	var gx = C.FW if bl else 0.0
	var best = null
	var bs = -1e9
	for m in onField():
		if m.team != p.team or m == p or m.role == 'GK':
			continue
		var adv = m.x if bl else C.FW - m.x
		if adv < C.FW - 52:
			continue
		if m.y < 33 or m.y > C.FH - 33:
			continue
		var dGoal = Vector2(gx - m.x, C.FH/2 - m.y).length()
		var open = minf(14, nearestOppDistTo(m))
		var blk = laneBlockers(p, m.x, m.y, 2.8)
		var sc = -dGoal * 0.5 + open * 1.8 - blk * 10 + (5.0 if m.role == 'FW' else 0.0)
		if sc > bs:
			bs = sc
			best = m
	return best

func doCross(p, mate) -> void:
	var b = G.ball
	var bl = p.team == 'B'
	var gx = C.FW if bl else 0.0
	var dir = 1.0 if bl else -1.0
	var gk = null
	for q in onField():
		if q.team != p.team and q.role == 'GK':
			gk = q
			break
	var offLine = absf(gx - b.x)
	var cbX = C.clampf(gx - dir * 22, 12, C.FW - 12)
	var cbY = C.clampf(C.FH/2 + (mate.y - C.FH/2) * 0.35, C.FH/2 - 19, C.FH/2 + 19)
	if offLine < 20 and laneBlockers(p, cbX, cbY, 2.2) == 0:
		doPass(p, mate, {"lob": false, "aim": {"x": cbX, "y": cbY}})
		say(p, '컷백!', 1.4)
		return
	var farY = ((C.GOAL_Y2 - 7) if gk.y < C.FH/2 else (C.GOAL_Y1 + 7)) if gk else C.FH/2
	var txA = gx - dir * 14
	var txB = gx - dir * 6
	var tx = C.clampf(mate.x + dir * 2, minf(txA, txB), maxf(txA, txB))
	var ty = C.clampf(mate.y * 0.45 + farY * 0.55, C.GOAL_Y1 + 3, C.GOAL_Y2 - 3)
	doPass(p, mate, {"lob": true, "aim": {"x": tx, "y": ty}})
	say(p, '크로스!', 1.4)

# ---------- commands: parseAndRun / applyTargeted / tackleOrder / redCoach / sub ----------
var NAME_ALIAS = {}

func build_aliases() -> void:
	NAME_ALIAS.clear()
	for p in blue:
		NAME_ALIAS[p.name] = p.num
		if p.name.length() >= 3:
			NAME_ALIAS[p.name.substr(0, 2)] = p.num
			NAME_ALIAS[p.name.substr(1)] = p.num

func applyFormation(df, mf, fw) -> void:
	if df + mf + fw != 10:
		return
	var line = []
	for p in blue:
		if p.on and p.role != 'GK':
			line.append(p)
	line.sort_custom(func(a, b2): return a.num < b2.num)
	if line.size() != 10:
		toast('출장 중인 필드 플레이어가 10명이 아니에요')
		return
	for i in line.size():
		line[i].role = 'DF' if i < df else ('MF' if i < df + mf else 'FW')
	assignSlots(blue)
	toast('📐 포메이션 ' + str(df) + '-' + str(mf) + '-' + str(fw))
	sfx('confirm')

func changeRole(p, role) -> void:
	var POS_ROLE_NAME = {"DF": "수비수", "MF": "미드필더", "FW": "공격수"}
	if not p or not p.on:
		toast('출장 중인 선수만 포지션을 바꿀 수 있어요')
		return
	if p.role == role:
		toast(str(p.num) + '번 ' + p.name + ' 이미 ' + POS_ROLE_NAME[role] + '예요')
		return
	var from = p.role
	p.role = role
	assignSlots(blue)
	say(p, POS_ROLE_NAME[role] + '로 갑니다!', 2.2)
	toast('🔀 포지션 변경: ' + str(p.num) + '번 ' + p.name + ' ' + POS_ROLE_NAME[from] + ' → ' + POS_ROLE_NAME[role])
	sfx('sub')

func applyTargeted(p, c) -> bool:
	var ts = absT
	p.urgentCmd = null
	if c.get("scold", false):
		if ts - p.lastScoldT < 10:
			p.scoldCount += 1
		else:
			p.scoldCount = 1
		p.lastScoldT = ts
		if p.scoldCount >= 2:
			say(p, '아 알았다고요;;', 2.5)
			p.mental = C.clampf(p.mental - 25, 10, 100)
			p.buffUntil = 0
			toast(p.name + ' 연속 질책 — 역효과! (-25 멘탈)')
			return false
	if p.per == '독불장군' and c.get("wantPass", false) and not p.passIgnoreUsed:
		p.passIgnoreUsed = true
		say(p, '내가 다 털고 갈게요', 2.2)
		toast(p.name + ' 패스 지시 무시 — 한 번 더 불러주세요')
		return false
	var kind = '칭찬' if c.get("praise") else ('질책' if c.get("scold") else ('슈팅' if c.get("wantShoot") else ('패스' if c.get("wantPass") else ('태클' if c.get("wantTackle") else ('수비' if (c.get("wantMark") or c.get("wantDelay")) else '지시')))))
	setBuff(p, c.get("tier", 1), kind, 1.5 if (p.per == '유리멘탈' and c.get("praise")) else 1.0)
	commandKick(p)
	if c.get("wantPass") or c.get("wantShoot") or c.get("wantDribble"):
		p.urgentCmd = {"kind": 'pass' if c.get("wantPass") else ('shoot' if c.get("wantShoot") else 'dribble'), "until": absT + (2.8 if c.get("wantDribble") else 1.5)}
	p.st = C.clampf(p.st - 8, 0, p.maxSt)
	if c.get("praise"):
		p.mental = C.clampf(p.mental + 12, 0, 100)
	if c.get("scold"):
		p.mental = C.clampf(p.mental - (22 if p.per == '유리멘탈' else 12), 10, 100)
	if c.get("wantMark") and c.get("oppTarget"):
		G.marks[p.num] = c.oppTarget
		p.markId = c.oppTarget
	if c.get("wantBox"):
		p.boxMode = c.get("boxSet") if c.get("boxSet") != null else not p.boxMode
	var line = ''
	if c.get("praise"):
		line = '헤헤, 더 잘할게요!' if p.per == '유리멘탈' else '감사합니다 감독!'
	elif c.get("scold"):
		line = '죄…죄송해요…' if p.per == '유리멘탈' else '제대로 해보죠.'
	elif c.get("wantPass"):
		line = '마.. 알았어요, 패스해요' if p.per == '독불장군' else '패스합니다!'
	elif c.get("wantShoot"):
		line = '슛 갑니다!'
	elif c.get("wantDribble"):
		line = '치고 올라갑니다!'
	elif c.get("wantTackle"):
		line = '태클 갑니다!'
	elif c.get("wantMark"):
		line = '그 번호 붙습니다'
	elif c.get("wantDelay"):
		line = '길만 맞으면서 갑니다'
	elif c.get("wantBox"):
		line = '박스로 들어갑니다'
	else:
		line = '명령 받들겠습니다!'
	if p.per == '투지형' and not c.get("scold"):
		line = C.pick(['아직 힘 남았습니다!','막판까지 뛰겠습니다!'])
	say(p, line, 2.4)
	return true

func tackleOrder() -> void:
	var b = G.ball
	var trio = []
	for p in onFieldBlue():
		if p.role != 'GK':
			trio.append(p)
	trio.sort_custom(func(a, c2): return Vector2(a.x - b.x, a.y - b.y).length() < Vector2(c2.x - b.x, c2.y - b.y).length())
	trio = trio.slice(0, 3)
	if not trio.size():
		toast('태클할 우리 필드 선수가 없어요')
		sfx('error')
		return
	for p in trio:
		setBuff(p, 2, '태클', 1)
		commandKick(p)
		p.urgentCmd = null
		say(p, C.pick(['태클!','뺏는다!','달려든다!']), 2.0)
	toast('✔ 공 주변 ' + str(trio.size()) + '명 태클 유도 + 버프(+5)')
	sfx('confirm')

func redCoachCommand() -> float:
	var c = G.ctrl
	var b = G.ball
	var out = []
	for p in onField():
		if p.team == 'R' and p.role != 'GK':
			out.append(p)
	if not out.size():
		return 3.0
	if not c:
		if randf() < 0.35:
			for p in out:
				setBuff(p, 3, '지시', 1)
			G.redCmd = '압박'
			toast('📣 적 감독: 압박!')
			return 3 + randf() * 2
		return 1.2 + randf() * 0.8
	if c.team == 'R':
		var ev = shotEval(c)
		var nearGoal = ev.dGoal < 38 and ev.quality > 0.10
		var kind = '슈팅' if nearGoal else '패스'
		for p in out:
			setBuff(p, 3, kind, 1) # 버프는 팀 전체
		commandKick(c)
		c.urgentCmd = {"kind": 'shoot' if nearGoal else 'pass', "until": absT + 1.5} # 즉시 명령은 캐리어에게만
		say(c, '슛!' if nearGoal else '패스!', 2.0)
		G.redCmd = '슛' if nearGoal else '패스'
		toast('📣 적 감독: 슛!' if nearGoal else '📣 적 감독: 패스!')
		return 8 + randf() * 3
	var trio = out.duplicate()
	trio.sort_custom(func(a, c2): return Vector2(a.x - b.x, a.y - b.y).length() < Vector2(c2.x - b.x, c2.y - b.y).length())
	trio = trio.slice(0, 3)
	for p in trio:
		setBuff(p, 2, '태클', 1)
		commandKick(p)
		p.urgentCmd = null
		say(p, '태클!', 2.0)
	G.redCmd = '태클'
	toast('📣 적 감독: 뺏어!')
	return 8 + randf() * 3

func regex_search(text, pattern) -> String:
	var re = RegEx.new()
	if re.compile(pattern) != OK:
		return ""
	var m = re.search(text)
	if m:
		return m.get_string(1)
	return ""

func doSub(outTok, inTok) -> void:
	var findP = func(tok):
		var nm = regex_search(tok, "(\\d{1,2})\\s*번")
		if nm != "":
			for p in blue:
				if p.num == int(nm):
					return p
		for a in NAME_ALIAS:
			if a in tok:
				for p in blue:
					if p.num == NAME_ALIAS[a]:
						return p
		return null
	var outp = findP.call(outTok)
	var inn = findP.call(inTok)
	if not outp or not inn or outp == inn:
		toast('교체 대상을 못 찾겠어요 — "철수 나가고 민호 들어가"')
		return
	if not outp.on:
		var tmp = outp
		outp = inn
		inn = tmp
	if outp.on and inn and not inn.on:
		outp.on = false
		inn.on = true
		inn.x = outp.x; inn.y = outp.y; inn.z = 0
		inn.vx = 0; inn.vy = 0; inn.vz = 0
		inn.maxSt = 100; inn.st = 100
		inn.exhausted = false; inn.sprint = false
		inn.buffUntil = 0; inn.buffBonus = 0; inn.buffTier = 0; inn.buffMult = 1
		inn.role = outp.role
		inn.slotI = outp.slotI
		inn.enterT = absT
		say(inn, '들어갑니다!', 2.5)
		say(outp, '수고했습니다', 2)
		toast('교체 완료: ' + outp.name + ' → ' + inn.name)
		sfx('sub')
		if G.marks.has(outp.num):
			G.marks.erase(outp.num)
	else:
		toast('벤치 선수를 넣어주세요')

func parseAndRun(raw) -> void:
	var t = raw.strip_edges()
	if not t:
		return
	var re_clean = RegEx.new()
	re_clean.compile("[.!?]+$")
	t = re_clean.sub(t, "", true)
	# 교체: "A 나가고 B 들어가"
	var re_out = RegEx.new()
	re_out.compile("([\\d]{1,2}번|[가-힣]{2,3})\\s*나가")
	var re_in = RegEx.new()
	re_in.compile("([\\d]{1,2}번|[가-힣]{2,3})\\s*들어")
	var outM = re_out.search(t)
	var inM = re_in.search(t)
	if outM and inM:
		doSub(outM.get_string(1), inM.get_string(1))
		return
	# 포메이션
	var re_fm = RegEx.new()
	re_fm.compile("([2-5])\\s*[-–—]?\\s*([2-5])\\s*[-–—]?\\s*([1-3])(?!\\d)")
	var fmM = re_fm.search(t)
	if fmM and int(fmM.get_string(1)) + int(fmM.get_string(2)) + int(fmM.get_string(3)) == 10 and (t.contains("포메이션") or t.contains("포메") or t.contains("진형") or t.contains("으로") or t.contains("로")):
		applyFormation(int(fmM.get_string(1)), int(fmM.get_string(2)), int(fmM.get_string(3)))
		return
	# 포지션 변경
	var re_pos = RegEx.new()
	re_pos.compile("(공격수|스트라이커|미드필더|미드|수비수)\\s*로")
	var posM = re_pos.search(t)
	if posM:
		var numS = regex_search(t, "(\\d{1,2})\\s*번")
		var p = null
		if numS != "":
			for q in blue:
				if q.num == int(numS):
					p = q
					break
		if not p:
			for a in NAME_ALIAS:
				if a in t:
					for q in blue:
						if q.num == NAME_ALIAS[a]:
							p = q
							break
					if p:
						break
		if p:
			var role = 'FW' if (posM.get_string(1) in ["공격수", "스트라이커"]) else ('DF' if posM.get_string(1) == "수비수" else 'MF')
			changeRole(p, role)
		else:
			toast('누구의 포지션을 바꿀까요? — "9번 공격수로"처럼 말하세요')
		return
	var targets = []
	var oppTarget = null
	var re_opp = RegEx.new()
	re_opp.compile("상대\\s*(\\d{1,2})\\s*번")
	var oppM = re_opp.search(t)
	if oppM:
		oppTarget = int(oppM.get_string(1))
	var numSrc = re_opp.sub(t, " ", true)
	var grp = null
	if t.contains("수비수") or t.contains("수비진"):
		grp = 'DF'
	elif t.contains("미드필더") or t.contains("미드") or t.contains("중원"):
		grp = 'MF'
	elif t.contains("공격수") or t.contains("스트라이커"):
		grp = 'FW'
	var targetsAll = false
	if t.contains("전체") or t.contains("다들") or t.contains("모두") or t.contains("전원"):
		targetsAll = true
	elif grp:
		for p in onFieldBlue():
			if p.role == grp:
				targets.append(p.num)
	var re_num = RegEx.new()
	re_num.compile("(\\d{1,2})\\s*번")
	for m in re_num.search_all(numSrc):
		var n = int(m.get_string(1))
		var found = null
		for q in blue:
			if q.num == n:
				found = q
				break
		if found and found.on and not targets.has(n):
			targets.append(n)
	for a in NAME_ALIAS:
		if a in t:
			var n2 = NAME_ALIAS[a]
			for q in blue:
				if q.num == n2 and q.on and not targets.has(n2):
					targets.append(n2)
			t = t.replace(a, " ")
	var targeted = targets.size() > 0
	if (t.contains("뺏어") or t.contains("빼서") or t.contains("태클")) and not t.contains("뺏지") and not targeted:
		tackleOrder()
		return
	var acted = []
	var praise = t.contains("칭찬") or t.contains("잘했") or t.contains("좋아") or t.contains("훌륭") or t.contains("멋있") or t.contains("굿") or t.contains("최고")
	var scoldT = t.replace("수비 집중", " ")
	var scold = scoldT.contains("제대로") or scoldT.contains("뭐하") or scoldT.contains("혼나") or scoldT.contains("정신") or scoldT.contains("집중") or scoldT.contains("왜그래") or scoldT.contains("어이") or scoldT.contains("질책")
	var wantPass = t.contains("패스") or t.contains("찔러") or t.contains("돌려")
	var wantShoot = t.contains("슛") or t.contains("때려") or t.contains("슈팅")
	var wantDribble = t.contains("드리블") or t.contains("돌파")
	var wantMark = t.contains("마크")
	var wantDelay = t.contains("지연") or t.contains("막아") or t.contains("떨어") or t.contains("수비 집중")
	var wantBox = t.contains("박스")
	if t.contains("벌려") or t.contains("사이드") or t.contains("넓"):
		G.tactic.width = 1
		acted.append('폭 넓게')
	if t.contains("좁혀") or t.contains("압축") or t.contains("좁게"):
		G.tactic.width = -1
		acted.append('폭 좁게')
	var re_line_up = RegEx.new()
	re_line_up.compile("라인\\s*업(?![가-힣])")
	var re_line_dn = RegEx.new()
	re_line_dn.compile("라인\\s*다운(?![가-힣])")
	var lineUpCmd = re_line_up.search(t) != null or (t.contains("라인") and (t.contains("올려") or t.contains("올리") or t.contains("올림")))
	var lineDnCmd = re_line_dn.search(t) != null or (t.contains("라인") and (t.contains("내려") or t.contains("내리") or t.contains("내림")))
	if lineUpCmd:
		G.tactic.line = int(C.clampf(G.tactic.line + 1, -1, 1))
		acted.append('라인 업')
	elif lineDnCmd:
		G.tactic.line = int(C.clampf(G.tactic.line - 1, -1, 1))
		acted.append('라인 다운')
	if t.contains("압박") or t.contains("프레싱"):
		G.tactic.press = 0 if G.tactic.press > 0 else 1
		acted.append('전방 압박' if G.tactic.press > 0 else '압박 해제')
	if t.contains("원터치"):
		G.tactic.onetouch = not G.tactic.onetouch
		acted.append('원터치 전환')
	if (t.contains("시간") or t.contains("볼키")) and t.contains("끌"):
		G.tactic.timekill = not G.tactic.timekill
		acted.append('시간 끌기')
	if not targeted and (t.contains("지연") or t.contains("뺏지") or t.contains("길만")):
		G.tactic.delay = not G.tactic.delay
		acted.append('지연 수비' if G.tactic.delay else '지연 해제')

	# 주어 생략 패스·슛·드리블 → 캐리어 자동
	if not targeted and (wantPass or wantShoot or wantDribble) and G.ctrl and G.ctrl.team == 'B' and G.ctrl.on:
		targets = [G.ctrl.num]
		targeted = true
	var wantTackle = (t.contains("뺏어") or t.contains("뺏기") or t.contains("빼서") or t.contains("빼앗") or t.contains("태클")) and not t.contains("뺏지")
	if not targeted and targetsAll and (praise or scold or wantPass or wantShoot or wantBox):
		targets = []
		for p in onFieldBlue():
			targets.append(p.num)
		targeted = true
	if targeted:
		var liveTgts = []
		for n in targets:
			for q in blue:
				if q.num == n and q.on:
					liveTgts.append(n)
		var tier = buffTierCount(liveTgts.size() if liveTgts.size() else 1)
		var bonus = C.BUFF_TIER[tier].bonus
		var anyTried = false
		var anyApplied = false
		var boxState = false
		var boxSet = null
		if wantBox:
			var allBoxed = true
			for n in targets:
				for q in blue:
					if q.num == n and not (q.on and q.boxMode):
						allBoxed = false
			boxSet = not allBoxed
		var okNums = []
		for n in targets:
			var p = null
			for q in blue:
				if q.num == n:
					p = q
					break
			if not p or not p.on:
				continue
			var ok = applyTargeted(p, {"praise": praise, "scold": scold, "wantPass": wantPass, "wantShoot": wantShoot, "wantDribble": wantDribble, "wantTackle": wantTackle, "wantMark": wantMark, "wantDelay": wantDelay, "wantBox": wantBox, "boxSet": boxSet, "oppTarget": oppTarget, "tier": tier, "bonus": bonus})
			anyTried = true
			if ok:
				anyApplied = true
				okNums.append(n)
				if wantBox:
					boxState = p.boxMode
		if not anyTried:
			toast('벤치 선수예요 — 벤치 칩이나 "이름 들어가고 이름 나가"로 교체하세요')
		if anyApplied and acted.size() == 0:
			var who = str(okNums[0]) + '번' if okNums.size() == 1 else '전체 ' + str(okNums.size()) + '명'
			var what = '지시'
			if wantPass: what = '패스'
			elif wantShoot: what = '슛'
			elif wantDribble: what = '드리블'
			elif wantTackle: what = '태클'
			elif wantBox: what = '박스 침투' if boxState else '박스 침투 해제'
			elif praise: what = '칭찬'
			elif scold: what = '질책'
			elif wantMark and oppTarget: what = '상대 ' + str(oppTarget) + '번 대인마크'
			elif wantDelay: what = '수비'
			toast('✔ ' + who + ' ' + what + ' + 버프(+' + str(bonus) + ')')
			sfx('praise' if praise else ('scold' if scold else 'confirm'))
	elif acted.size() == 0:
		if (wantPass or wantShoot or wantDribble) and not (G.ctrl and G.ctrl.team == 'B' and G.ctrl.on):
			var kind2 = 'pass' if wantPass else ('shoot' if wantShoot else 'dribble')
			pendingVoice = {"kind": kind2, "until": absT + 3}
			toast('⏳ 공 잡으면 ' + ('패스' if kind2 == 'pass' else ('슛' if kind2 == 'shoot' else '드리블')) + ' 바로 실행 (3초 대기)')
			sfx('confirm')
		else:
			toast('누구에게? 선수를 탭하거나 "9번 패스해"처럼 말하세요')
	if acted.size():
		if not targeted:
			for p in onFieldBlue():
				setBuff(p, 3, '전술', 1)
		if G.ctrl and G.ctrl.team == 'B':
			commandKick(G.ctrl)
		toast('✔ ' + ' · '.join(acted) + (' + 전원 버프(+2)' if not targeted else ' + 버프'))
		sfx('praise' if praise else ('scold' if scold else 'confirm'))
