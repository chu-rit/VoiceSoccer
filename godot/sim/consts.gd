class_name C
## constants & helpers — JS 원본 1:1 이식

# world & 2.5D physics constants (1 unit = 0.5m)
const FW = 210.0
const FH = 136.0
const CAM_M = 8.0
const PEN_D = 33.0
const PEN_W = 40.0
const SIX_D = 11.0
const SIX_W = 18.0
const PEN_SPOT = 22.0
const CIRCLE_R = 18.3
static var DEF_THIRD: float = FW * 0.34
static var PRESS_ZONE: float = FW * 0.44
static var MID_ZONE: float = FW * 0.5
const GOAL_Y1 = FH / 2 - 10
const GOAL_Y2 = FH / 2 + 10
const H_GOAL = 5.0
const R_POST = 0.7
const NET_D = 4.6
const R_BALL = 0.7
const R_PLAYER = 2.2
const H_PLAYER = 3.4
const G_BALL = 32.0
const REST_GROUND = 0.56
const AIR_DRAG = 0.22
const ROLL_FRIC = 0.95
const G_PLAYER = 52.0
const JUMP_V = 13.2
static var JUMP_APEX: float = JUMP_V * JUMP_V / (2 * G_PLAYER)
const P_ACCEL = 70.0
const P_AIR_ACCEL = 14.0
const CONTROL_Z = 1.25
const CONTROL_R = R_PLAYER + R_BALL + 0.2
const KICK_R = R_PLAYER + R_BALL + 0.45
const HEAD_REACH = R_PLAYER + R_BALL + 0.25
const GK_REACH = R_PLAYER + R_BALL + 0.95
static var POSTS: Array = [
	{"x": 0.0, "y": GOAL_Y1}, {"x": 0.0, "y": GOAL_Y2},
	{"x": FW, "y": GOAL_Y1}, {"x": FW, "y": GOAL_Y2}]
const LIFT = 1.5

# movement & stamina
const WALK_MUL = 0.30
const ST_LOW = 10.0
const ST_HIGH = 22.0
const ST_DRAIN = {"dribble": 6.5, "press": 5.6, "recovery": 4.9, "run": 4.9, "chase": 4.7, "sprint": 4.7, "gk": 3.2}
const ST_REC_WALK = 1.8
const ST_REC_STAND = 2.5
const MAXST_FLOOR = 48.0
const MAXST_DECAY_T = 0.11
const MAXST_DECAY_SPRINT = 0.10
const MAXST_DECAY_WALK = 0.025

# buff tiers
const BUFF_TIER = {
	1: {"bonus": 10, "color": "#ff5b5b", "rgb": "255,91,91"},
	2: {"bonus": 5, "color": "#ffd45e", "rgb": "255,212,94"},
	3: {"bonus": 2, "color": "#6fe38a", "rgb": "111,227,138"},
}

static func clampf(v: float, a: float, b: float) -> float:
	return a if v < a else (b if v > b else v)

static func distf(a, b) -> float:
	return Vector2(a.x - b.x, a.y - b.y).length()

static func rndf(a: float, b: float) -> float:
	return a + randf() * (b - a)

static func pick(arr: Array):
	return arr[randi() % arr.size()]

static func hypot(x: float, y: float) -> float:
	return Vector2(x, y).length()

static func signf(v: float) -> float:
	return 1.0 if v >= 0 else -1.0
