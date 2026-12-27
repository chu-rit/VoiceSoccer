extends Node

# 음성 텍스트 정규화 — JS normalizeVoiceText 파이프라인 1:1 이식
# 자모 거리 기반 퍼지 보정: 번호·이름·명령·포지션·라인 전술

const HG_BASE = 0xAC00
const HG_END = 0xD7A3

static func jamoSeq(s) -> Array:
	var out = []
	for ch in str(s):
		var c = ch.unicode_at(0)
		if c >= HG_BASE and c <= HG_END:
			var x = c - HG_BASE
			out.append(int(x / 588))
			out.append(21 + int((x % 588) / 28))
			var fin = x % 28
			if fin:
				out.append(42 + fin)
		elif ch.strip_edges() != "":
			out.append(10000 + c)
	return out

static func jamoDist(a, b) -> int:
	var A = jamoSeq(a)
	var B = jamoSeq(b)
	if A.is_empty() or B.is_empty():
		return maxi(A.size(), B.size())
	var prev = []
	for j in range(B.size() + 1):
		prev.append(j)
	for i in range(1, A.size() + 1):
		var cur = [i]
		for j in range(1, B.size() + 1):
			cur.append(mini(prev[j] + 1, mini(cur[j - 1] + 1, prev[j - 1] + (0 if A[i - 1] == B[j - 1] else 1))))
		prev = cur
	return prev[B.size()]

const VOICE_STOPWORDS = ['다시','지금','저기','여기','그거','이거','아니','잠깐','빨리','진짜','우리','너무','정말','버스','주스','수미','지면','하는','사람','선수','감독','축구','하나','둘','셋','넷','처음','마지막','오케이','알았어','고마워','미안']

const VOICE_KO_NUM = {'일':1,'이':2,'삼':3,'사':4,'오':5,'육':6,'유':6,'칠':7,'질':7,'팔':8,'구':9,'국':9,'그':9,'선':3}

static func _re(p) -> RegEx:
	var r = RegEx.new()
	r.compile(p)
	return r

static func fixVoiceNumbers(t) -> String:
	t = _re("(\\d{1,2})\\s*번").sub(t, "$1번", true)
	t = _re("(\\d{1,2}번)(?=[가-힣])").sub(t, "$1 ", true)
	t = _re("십일\\s*[번본분]").sub(t, "11번", true)
	t = _re("십이\\s*[번본분]").sub(t, "12번", true)
	t = _re("십\\s*[번본분]").sub(t, "10번", true)
	# 한자리 번호 — 콜백이 필요해서 수동 순회
	var re = _re("(^|[\\s,.!?]|상대)([일이삼사오육유칠질팔구국그선])\\s*([번본분])")
	var out = ""
	var pos = 0
	while true:
		var m = re.search(t, pos)
		if not m:
			out += t.substr(pos)
			break
		var pre = m.get_string(1)
		var ch = m.get_string(2)
		var suf = m.get_string(3)
		var n = VOICE_KO_NUM.get(ch, 0)
		var replace_with = m.get_string(0)
		if n:
			var nextC = t.substr(m.get_end() , 1)
			var amb = (ch == '이' and suf == '번') or (ch == '구' and suf == '분') or (ch == '오' and suf == '분')
			var guard = "에은는도만엔의이가과와부터까지처럼해하되된할합"
			if not (amb and nextC != "" and nextC in guard):
				replace_with = pre + str(n) + "번"
		out += t.substr(pos, m.get_start() - pos) + replace_with
		pos = m.get_end()
	return out

# ---- 명령 동의어 사전 ----
const VOICE_CMD_LEX = [
	{"canon": '패스', "keys": ['패스','패쓰','패스해','패스해요','패스줘','패스해줘','찔러','찔러줘','돌려','돌려줘','넘겨','넘겨줘','줘','줘요'], "fuzzy": [['패스',2],['돌려',1],['넘겨',1],['찔러',1]]},
	{"canon": '슛', "keys": ['슛','슈팅','슛해','슛해요','슛줘','때려','때려줘','때리','쏴','쏘','쏴라','차','차라','차줘','슈트'], "fuzzy": [['슛',1],['슈팅',2],['때려',1],['슈트',1]]},
	{"canon": '드리블', "keys": ['드리블','드리블해','드리블해줘','드리블해요','돌파','돌파해','돌파해줘','돌파해요','치고가','치고 가','치고 올라가'], "fuzzy": [['드리블',2],['돌파',1]]},
	{"canon": '뺏어', "keys": ['뺏어','뺏어줘','뺏어라','뺏어요','뺏어와','뺏기','빼앗','빼앗아','태클','태클해','태클해줘'], "fuzzy": [['뺏어',1],['태클',1]]},
	{"canon": '박스 침투', "keys": ['박스 침투','박스침투','박스','침투','침투해','침투해요','들어가','들어가줘','올라가','올라가줘','뛰어','뛰어봐','박스로'], "fuzzy": [['침투',1],['들어가',1],['올라가',1]]},
	{"canon": '수비 집중', "keys": ['수비 집중','수비집중','수비해','수비해요','수비해줘','막아','막아줘','막아라','내려와','내려와요','지켜','지켜라','지켜줘'], "fuzzy": [['막아',1],['지켜',1],['내려와',1],['수비해',1]]},
	{"canon": '전방 압박', "keys": ['전방 압박','전방압박','압박해','압박해요','압박','프레스','붙어','붙어라','붙어요'], "fuzzy": [['압박',1],['프레스',2],['붙어',1]]},
	{"canon": '태클', "keys": ['빼서','공 뺏어','공뺏어','뺏으라','뺏'], "fuzzy": [['빼서',1]]},
	{"canon": '지연 수비', "keys": ['지연 수비','지연수비','지연','지연해','지연해요','천천히','늦춰','늦춰줘','기다려','기다려줘','기다려요'], "fuzzy": [['지연',1],['천천히',2],['기다려',1],['늦춰',1]]},
	{"canon": '라인 업', "keys": ['라인 업','라인업','라인업해','라인업해줘','라인 올리기','라인 올리','라인 올려','라인 올려요','라인 올려줘','라인 올려라','라인 업해','라인 업해줘'], "fuzzy": []},
	{"canon": '라인 다운', "keys": ['라인 다운','라인다운','라인다운해','라인 다운해','라인 다운해줘','라인 내리기','라인 내리','라인 내려','라인 내려요','라인 내려줘','라인 내려라'], "fuzzy": []},
	{"canon": '폭 넓게', "keys": ['폭 넓게','폭넓게','넓게','넓혀','넓혀줘','벌려','벌려줘','사이드','사이드로','사이드로 벌려'], "fuzzy": [['넓게',1],['벌려',1],['사이드',1]]},
	{"canon": '폭 좁게', "keys": ['폭 좁게','폭좁게','좁게','좁혀','좁혀줘','압축','압축해'], "fuzzy": [['좁게',1],['좁혀',1],['압축',1]]},
	{"canon": '원터치', "keys": ['원터치','원터치로','원터치 패스'], "fuzzy": [['원터치',1]]},
	{"canon": '시간 끌기', "keys": ['시간 끌기','시간끌기','시간 끌어','시간끌어','시간 끌어요','시간 끌어줘'], "fuzzy": [['시간끌기',1]]},
	{"canon": '칭찬', "keys": ['칭찬','칭찬해','잘했어','잘했어요','잘했','잘한다','나이스','굿','좋아','좋아요','훌륭','멋있','최고','굿잡'], "fuzzy": [['칭찬',1],['나이스',2],['잘했어',1],['훌륭',1]]},
	{"canon": '질책', "keys": ['질책','질책해','정신차려','정신 차려','정신','뭐해','뭐하','뭐해요','똑바로','분발','분발해','제대로','제대로 해','제대로해','혼나','어이','왜그래'], "fuzzy": [['질책',1],['분발',1],['똑바로',2],['정신차려',2]]},
]

const VOICE_POS_LEX = [
	{"canon": '수비수', "keys": ['수비수','수비진','수비라인','디펜','디펜스','풀백','센터백','백','수비'], "fuzzy": [['수비수',1],['디펜',1]]},
	{"canon": '미드', "keys": ['미드필더','미드','미들','중원','중앙','허리'], "fuzzy": [['미들',1],['미드',1]]},
	{"canon": '공격수', "keys": ['공격수','공격진','스트라이커','포워드','공격','톱'], "fuzzy": [['공격수',1],['공격진',1]]},
	{"canon": '전체', "keys": ['전체','전원','다들','모두','모두들','팀'], "fuzzy": [['전체',1]]},
]

static func voiceTokenVariants(tok) -> Array:
	var out = [tok]
	var m = _re("^(.*?)(해요|해줘|해|줘요|줘|요|라|봐|아|야)$").search(tok)
	if m and m.get_string(1).length() >= 2:
		out.append(m.get_string(1))
	return out

static func voiceFuzzyCommand(tok):
	if not tok or tok in VOICE_STOPWORDS:
		return null
	var vars = voiceTokenVariants(tok)
	var best = null
	var bestD = 99
	for e in VOICE_CMD_LEX:
		for f in e.fuzzy:
			for v in vars:
				var d = jamoDist(v, f[0])
				var lim = mini(f[1], 1) if v.length() < f[0].length() else f[1]
				if d <= lim and d < bestD:
					bestD = d
					best = e.canon
	return best

static func voiceFuzzyPos(tok):
	if not tok or tok.length() < 2 or tok in VOICE_STOPWORDS:
		return null
	var best = null
	var bestD = 99
	for e in VOICE_POS_LEX:
		for f in e.fuzzy:
			var d = jamoDist(tok, f[0])
			if d <= f[1] and d < bestD:
				bestD = d
				best = e.canon
	return best

# ---- 이름 정규화 (Sim.blue 참조) ----
static func _name_set():
	var out = []
	for p in Sim.blue:
		out.append({"key": p.name, "num": p.num, "full": p.name})
		if p.name.length() >= 3:
			out.append({"key": p.name.substr(1), "num": p.num, "full": p.name, "given": true})
			out.append({"key": p.name.substr(0, 2), "num": p.num, "full": p.name})
	return out

static func voiceStripVocative(tok):
	var m = _re("^(.*?)(아|야|씨|님)$").search(str(tok))
	return m.get_string(1) if (m and m.get_string(1).length() >= 2) else tok

static func voiceFuzzyName(tok):
	if not tok or tok.length() < 2 or tok in VOICE_STOPWORDS:
		return null
	var best = null
	var bestD = 99
	for e in _name_set():
		if not (e.get("given") or e.key.length() == 3):
			continue
		if e.key.length() != tok.length():
			continue
		var lim = 2 if e.key.length() == 3 else 1
		var d = jamoDist(tok, e.key)
		if d <= lim and d < bestD:
			bestD = d
			best = e
		if d == 0:
			break
	return best

static func normalizeVoicePlayerNames(t) -> String:
	for p in Sim.blue:
		if p.name.length() != 3:
			continue
		var pat = "\\s*".join(p.name.split())
		t = _re(pat).sub(t, p.name, true)
	var parts = Array(t.split(" "))
	var nameset = _name_set()
	var by_key = {}
	for e in nameset:
		if not by_key.has(e.key):
			by_key[e.key] = e
	var i = 0
	while i < parts.size():
		var tok = parts[i]
		if tok == "" or tok.find(char(0xE000)) >= 0:
			i += 1
			continue
		var split = false
		for p in Sim.blue:
			if tok.length() > p.name.length() and tok.begins_with(p.name):
				parts[i] = p.name
				parts.insert(i + 1, tok.substr(p.name.length()))
				split = true
				break
		if split:
			continue
		var core = voiceStripVocative(tok)
		var hit = by_key.get(tok, by_key.get(core))
		if hit:
			parts[i] = hit.full
			i += 1
			continue
		var fz = voiceFuzzyName(core)
		if not fz:
			fz = voiceFuzzyName(tok)
		if fz:
			parts[i] = fz.full
		i += 1
	return " ".join(parts)

# ---- 명령 토큰 정규화: 멀티워드 구문을 플레이스홀더로 보호하면서 ----
static func normalizeVoiceCommandTokens(t, held) -> String:
	var hold = func(s):
		held.append(s)
		return char(0xE000) + str(held.size() - 1) + char(0xE001)
	var phrases = []
	for e in VOICE_CMD_LEX:
		for k in e.keys:
			if k.contains(" "):
				phrases.append([k, e.canon])
	phrases.sort_custom(func(a, b): return a[0].length() > b[0].length())
	for ph in phrases:
		var esc = []
		for w in ph[0].split(" "):
			esc.append(w)
		var pat = "(^|\\s)" + "\\s+".join(esc) + "(?=\\s|$|[,.!?])"
		var re = _re(pat)
		var out = ""
		var pos = 0
		while true:
			var m = re.search(t, pos)
			if not m:
				out += t.substr(pos)
				break
			out += t.substr(pos, m.get_start() - pos) + m.get_string(1) + hold.call(ph[1])
			pos = m.get_end()
		t = out
	var token_map = {}
	for e in VOICE_CMD_LEX:
		for k in e.keys:
			if not k.contains(" ") and not token_map.has(k):
				token_map[k] = e.canon
	var parts = Array(t.split(" "))
	for i in parts.size():
		var tok = parts[i]
		if tok == "" or tok.find(char(0xE000)) >= 0:
			continue
		if token_map.has(tok):
			parts[i] = hold.call(token_map[tok])
			continue
		var fz = voiceFuzzyCommand(tok)
		if fz:
			parts[i] = hold.call(fz)
	return " ".join(parts)

static func normalizeVoicePositions(t) -> String:
	var token_map = {}
	for e in VOICE_POS_LEX:
		for k in e.keys:
			if not token_map.has(k):
				token_map[k] = e.canon
	var parts = Array(t.split(" "))
	for i in parts.size():
		var tok = parts[i]
		if tok == "" or tok.find(char(0xE000)) >= 0:
			continue
		if token_map.has(tok):
			parts[i] = token_map[tok]
			continue
		var fz = voiceFuzzyPos(tok)
		if fz:
			parts[i] = fz
	return " ".join(parts)

# ---- 라인 전술 보정 ----
static func voiceLineWord(tok) -> bool:
	if not tok:
		return false
	var raw = str(tok)
	raw = _re("[,.!?~]+$").sub(raw, "", true)
	var isLine = func(x):
		return x == '라인' or (x.length() == 2 and jamoDist(x, '라인') <= 1)
	if isLine.call(raw):
		return true
	return isLine.call(_re("(으로|을|를|이|가|은|는|도|로|의)$").sub(raw, "", true))

static func voiceLineDir(tok) -> int:
	if not tok:
		return 0
	var x = _re("[,.!?~]+$").sub(str(tok), "", true)
	var m = _re("^(올려|올리|업|내려|내리|다운)(해줘|해주세요|해요|해라|해|줘요|줘|요|라|봐|까|세요|주세요|줄래|줄까|놔|놓고|놓아|기|으로|고)?$").search(x)
	if m:
		return 1 if (m.get_string(1) in ['올려','올리','업']) else -1
	if x in ['올림','올린다','위로']:
		return 1
	if x in ['내림','내린다','아래로']:
		return -1
	if x.length() >= 2 and x.length() <= 3:
		if jamoDist(x, '올려') <= 1 or jamoDist(x, '올리') <= 1:
			return 1
		if jamoDist(x, '내려') <= 1 or jamoDist(x, '내리') <= 1:
			return -1
	return 0

static func normalizeVoiceLineTactic(t, held) -> String:
	var hold = func(s):
		held.append(s)
		return char(0xE000) + str(held.size() - 1) + char(0xE001)
	var parts = Array(t.split(" "))
	var out = []
	var i = 0
	while i < parts.size():
		var tok = parts[i]
		if tok == "" or tok.find(char(0xE000)) >= 0:
			out.append(tok)
			i += 1
			continue
		if tok.length() >= 3:
			var pre = tok.substr(0, 2)
			var rest = tok.substr(2)
			if pre == '라인' or jamoDist(pre, '라인') <= 1:
				var dir = voiceLineDir(rest)
				if dir:
					out.append(hold.call('라인 업' if dir > 0 else '라인 다운'))
					i += 1
					continue
		if voiceLineWord(tok):
			var j = i + 1
			if j < parts.size() and parts[j] in ['좀','더','살짝']:
				j += 1
			if j < parts.size():
				var dir2 = voiceLineDir(parts[j])
				if dir2:
					out.append(hold.call('라인 업' if dir2 > 0 else '라인 다운'))
					i = j + 1
					continue
		out.append(tok)
		i += 1
	return " ".join(out)

# ---- '에서' → 태클 오인식 보정 ----
static func _isEseoSubject(tok) -> bool:
	if tok in ['전체','다들','모두','모두들','전원','수비수','수비진','수비','미드필더','미드','미들','중원','공격수','공격진','스트라이커','포워드','공격']:
		return true
	if _re("^\\d{1,2}번$").search(tok):
		return true
	for p in Sim.blue:
		if tok == p.name:
			return true
	return false

static func voiceFixEseoCommand(t, held) -> String:
	if not t.contains('에서'):
		return t
	var hold = func(s):
		held.append(s)
		return char(0xE000) + str(held.size() - 1) + char(0xE001)
	var filler = ['야','빨리','지금','좀','어서','얼른','와서']
	var parts = Array(t.split(" "))
	var lastI = parts.size() - 1
	var last = parts[lastI]
	if last == '에서':
		var allSubj = true
		for x in parts.slice(0, lastI - 1):
			if not (x in filler or _isEseoSubject(x)):
				allSubj = false
				break
		if allSubj:
			parts[lastI] = hold.call('태클')
			return " ".join(parts)
		return t
	if last.length() >= 3 and last.ends_with('에서'):
		var stem = last.substr(0, last.length() - 2)
		if _isEseoSubject(stem):
			parts[lastI] = stem + " " + hold.call('태클')
			return " ".join(parts)
	return t

# ---- 메인 엔트리 ----
static func normalizeVoiceText(raw) -> String:
	var t = str(raw).strip_edges()
	t = _re("[.!?。！？]+$").sub(t, "", true)
	t = _re("\\s+").sub(t, " ", true).strip_edges()
	if t == "":
		return ""
	t = fixVoiceNumbers(t)
	var isSub = t.contains("나가") and t.contains("들어")
	var held = []
	t = normalizeVoicePlayerNames(t)
	if not isSub:
		t = voiceFixEseoCommand(t, held)
		t = normalizeVoiceLineTactic(t, held)
		t = normalizeVoiceCommandTokens(t, held)
		t = normalizeVoicePositions(t)
	# 플레이스홀더 복원
	for idx in held.size():
		t = t.replace(char(0xE000) + str(idx) + char(0xE001), held[idx])
	# 연속 중복 제거
	var dedup = []
	for w in t.split(" "):
		if w != "" and (dedup.is_empty() or dedup[dedup.size() - 1] != w):
			dedup.append(w)
	return " ".join(dedup)
