
'use strict';
/* ================= helpers ================= */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=arr=>arr[Math.floor(Math.random()*arr.length)];

/* ================= world & 2.5D physics constants ================= */
const FW=210, FH=136, CAM_M=8;                 // 실제 축구장 비율(1 unit=0.5m): x 0..210 (105m, 왼쪽 골라인..오른쪽), y 0..136 (68m, 터치라인)
const PEN_D=33, PEN_W=40, SIX_D=11, SIX_W=18, PEN_SPOT=22, CIRCLE_R=18.3; // 실제 규격(0.5m 단위): 페널티박스 깊이 16.5m·폭 40m, 골에어리어 5.5m·36m, 페널티 스팟 11m, 센터서클 9.15m
const DEF_THIRD=FW*0.34, PRESS_ZONE=FW*0.44, MID_ZONE=FW*0.5; // x-bands: our defensive third, squeeze start line (defensive ~44%)
const GOAL_Y1=FH/2-10, GOAL_Y2=FH/2+10, H_GOAL=5.0, R_POST=0.7, NET_D=4.6; // 골문 y 68±10 (폭 20 units=10m — 11대11 아케이드 밸런스)
const R_BALL=0.7, R_PLAYER=2.2, H_PLAYER=3.4;  // z = height above the grass (0 = resting on the pitch)
const G_BALL=32, REST_GROUND=0.56, AIR_DRAG=0.22, ROLL_FRIC=0.95;
const G_PLAYER=52, JUMP_V=13.2, JUMP_APEX=JUMP_V*JUMP_V/(2*G_PLAYER);
const P_ACCEL=70, P_AIR_ACCEL=14;
const CONTROL_Z=1.25;                          // ball-bottom height a grounded player can play with feet / dribble
const CONTROL_R=R_PLAYER+R_BALL+0.2;           // dribble / control / kick envelope radius (≈3.1: 발끝이 닿을 때만)
const KICK_R=R_PLAYER+R_BALL+0.45;             // tackle reach (≈3.35)
const HEAD_REACH=R_PLAYER+R_BALL+0.25;         // header / volley horizontal reach (≈3.15)
const GK_REACH=R_PLAYER+R_BALL+0.95;           // keeper dive reach (hands)
const POSTS=[{x:0,y:GOAL_Y1},{x:0,y:GOAL_Y2},{x:FW,y:GOAL_Y1},{x:FW,y:GOAL_Y2}];
const LIFT=1.5;                                // how much height z is lifted on screen (visual clarity)

/* ================= squad ================= */
function P(num,name,role,base,per){return{num,name,role,per,
  spd:base[0],pass:base[1],shoot:base[2],def:base[3],
  st:100,maxSt:100,sprint:false,sprintCtx:'idle',exhausted:false,mental:100,team:'B',x:0,y:0,z:0,vx:0,vy:0,vz:0,dvx:0,dvy:0,
  bubble:null,bubbleT:0,buffUntil:0,buffMult:1,buffBonus:0,buffTier:0,buffKind:'',
  passIgnoreUsed:false,scoldCount:0,lastScoldT:-99,cool:0,markId:null,boxMode:false,
  jumpCd:0,headCd:0,kickLock:0,touchCd:0,tackleCd:0,kickAnim:0,decideT:0,cmdNow:false,runDir:null,urgentCmd:null,
  slideT:0,slideCd:0,downT:0,sdx:0,sdy:0};}
const blue=[
  P(1,'김도율','GK',[55,70,40,82],'모범생'),
  P(2,'박지후','DF',[70,72,50,74],'모범생'),
  P(3,'이준서','DF',[76,60,55,80],'투지형'),
  P(4,'한승우','DF',[72,68,48,78],'모범생'),
  P(5,'조성민','DF',[68,64,46,76],'모범생'),
  P(6,'최민석','MF',[74,80,70,58],'독불장군'),
  P(7,'정하늘','MF',[72,84,62,60],'유리멘탈'),
  P(8,'윤재민','MF',[72,78,64,60],'모범생'),
  P(9,'배도현','MF',[70,74,60,62],'투지형'),
  P(10,'강태양','FW',[85,66,84,45],'독불장군'),
  P(11,'서철수','FW',[78,70,76,48],'모범생'),
  P(12,'강민호','FW',[82,64,78,42],'유리멘탈'),   // bench
  P(13,'임하준','DF',[70,62,46,74],'모범생'),     // bench
  P(14,'문시우','MF',[72,76,58,60],'투지형')      // bench
];
const redNames={1:'오세림',2:'나도윤',3:'고익현',4:'안재혁',5:'류승민',6:'임태윤',7:'윤도경',8:'유정식',9:'정우진',10:'문성렬',11:'하재구'};
function mkRed(num,role,base,per){return{num,name:redNames[num],role,per,team:'R',
  spd:base[0],pass:base[1],shoot:base[2],def:base[3],
  st:100,maxSt:100,sprint:false,sprintCtx:'idle',exhausted:false,mental:100,x:0,y:0,z:0,vx:0,vy:0,vz:0,dvx:0,dvy:0,
  bubble:null,bubbleT:0,buffUntil:0,buffMult:1,buffBonus:0,buffTier:0,buffKind:'',
  passIgnoreUsed:false,scoldCount:0,lastScoldT:-99,cool:0,markId:null,boxMode:false,
  jumpCd:0,headCd:0,kickLock:0,touchCd:0,tackleCd:0,kickAnim:0,decideT:0,cmdNow:false,runDir:null,urgentCmd:null,
  slideT:0,slideCd:0,downT:0,sdx:0,sdy:0};}
// 레드도 블루 선발 11명과 같은 포지션별 성격 분포(모범생 6·독불장군 2·투지형 2·유리멘탈 1)로 배분
const red=[
  mkRed(1,'GK',[55,70,40,80],'모범생'),
  mkRed(2,'DF',[72,70,50,76],'모범생'),
  mkRed(3,'DF',[74,64,52,78],'투지형'),
  mkRed(4,'DF',[72,66,48,77],'모범생'),
  mkRed(5,'DF',[70,64,50,75],'모범생'),
  mkRed(6,'MF',[75,80,68,58],'독불장군'),
  mkRed(7,'MF',[73,78,64,58],'유리멘탈'),
  mkRed(8,'MF',[75,80,68,58],'모범생'),
  mkRed(9,'FW',[82,66,80,46],'독불장군'),
  mkRed(10,'MF',[76,82,72,56],'투지형'),
  mkRed(11,'FW',[83,66,82,46],'모범생')
];
const all=()=>blue.concat(red);
const onField=()=>all().filter(p=>p.on!==false);
const onFieldBlue=()=>blue.filter(p=>p.on);
blue.forEach(p=>p.on=p.num<=11); // starters 1~11, bench 12~14
red.forEach(p=>p.on=true);

/* ================= game state ================= */
const G={
  phase:'ready', // ready|play|half|golden|shootout|end
  half:1, t:0, HALF:90, GOLDEN:30,
  scoreB:0, scoreR:0,
  ball:{x:FW/2,y:FH/2,z:0,vx:0,vy:0,vz:0,spin:0,lastTouch:null,shot:false,shooter:null,passTo:null,gkMissed:null,barCd:0,stillT:0},
  tactic:{line:0,press:0,width:0,onetouch:false,timekill:false,delay:false},
  cooldown:0, // coach buff cooldown
  redCmdCd:4.5, redCmd:'', // 적 팀 감독 AI 명령 타이머(초) — 킥오프 4~5초 뒤 첫 명령, 이후 8~11초 간격
  powerB:0, powerR:0, // 필살기 게이지 0~100 — 점유 중에만 참 (블루·레드 모두 5초 점유 = 풀게이지)
  stats:{shotsB:0,shotsR:0,posB:0,posR:0},
  freeze:0, banner:'', bannerT:0,
  marks:{}, // blue player num -> red player num (man-mark)
  so:{b:[],r:[],turn:0,done:false},
  ctrl:null,      // player currently controlling the ball (derived every frame, NOT stored on the ball)
  gkHold:null,    // {gk, t} keeper holding the ball in hands
  setPiece:null,  // {type, team, taker, t, spot}
  goalNet:null,   // {team, t} ball rolling into the net during the GOAL freeze
  diffDelta:0,    // red-team stat adjustment for the selected difficulty (-5/0/+3/+6/+9), added on top of base stats in effStat
  err:null
};
/* ── 난이도 5단계: 상대(빨간 팀) 선수 spd·pass·shoot·def에 원본 스탯 대비 보정치를 더한다 ── */
const DIFFS=[
  {delta:-5, name:'쉬움'},
  {delta:0,  name:'보통'},
  {delta:3,  name:'어려움'},
  {delta:6,  name:'매우 어려움'},
  {delta:9,  name:'최상'}
];
const DIFF_KEY='vs_diff';
function diffInfo(delta){ return DIFFS.find(d=>d.delta===delta)||DIFFS[1]; }
function signedDelta(d){ return (d>0?'+':'')+d; }
function setDifficulty(delta,opts){
  delta=+delta;
  if(!DIFFS.some(d=>d.delta===delta)) return;
  G.diffDelta=delta;
  if(!(opts&&opts.silentSave)){ try{ localStorage.setItem(DIFF_KEY,String(delta)); }catch(e){} }
  syncDiffUI();
}
function syncDiffUI(){
  const info=diffInfo(G.diffDelta);
  const tag=$('diffTag');
  if(tag) tag.textContent='난이도 '+info.name+' '+signedDelta(info.delta);
  for(const b of document.querySelectorAll('[data-diff]')){
    const on=+b.dataset.diff===G.diffDelta;
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',on?'true':'false');
  }
}
(function loadDifficulty(){
  let saved=null;
  try{ saved=localStorage.getItem(DIFF_KEY); }catch(e){}
  if(saved!=null&&DIFFS.some(d=>String(d.delta)===saved)) G.diffDelta=+saved;
})();

/* ================= formation ================= */
// x is measured from the left goal line: blue defends x=0, attacks towards x=FW=210 (105m); red defends x=FW
// 11v11 4-4-2: GK 1 · DF 4 · MF 4 · FW 2. y slots run from the left/top touchline (low y) to the right/bottom (FH=136, 68m).
// 인원수별 라인 배치: 4-4-2 기본값은 기존과 동일, 포메이션 변경으로 인원이 달라지면 해당 수의 분산 배치 사용
const FORM_Y={
  GK:[68],
  DF:{3:[28,57,88], 4:[30,57,79,106], 5:[22,44,62,80,100]},
  MF:{3:[30,62,95], 4:[25,56,80,111], 5:[20,42,60,80,100]},
  FW:{1:[62], 2:[57,79], 3:[38,65,92]}
};
function formY(role,cnt){
  const t=FORM_Y[role];
  if(Array.isArray(t))return t;
  return t[cnt]||t[5]||t[4]||t[3]||t[2]||t[1];
}
const LINE_X={GK:9, DF:55, MF:98, FW:134};
function baseSlot(p){
  const bl=p.team==='B';
  const xs=LINE_X[p.role]!=null?LINE_X[p.role]:55;
  const cnt=(p.team==='B'?blue:red).filter(q=>q.on&&q.role===p.role).length;
  const ys=formY(p.role,cnt)||[FH/2];
  let y=ys[clamp(p.slotI||0,0,ys.length-1)];
  if(p.role==='GK') y=FH/2;
  return bl?{x:xs,y}:{x:FW-xs,y:FH-y};
}
function slotYSign(p){ // -1: left/top side of the formation · +1: right/bottom side
  const cnt=(p.team==='B'?blue:red).filter(q=>q.on&&q.role===p.role).length;
  const ys=formY(p.role,cnt)||[FH/2];
  const y=p.role==='GK'?FH/2:ys[clamp(p.slotI||0,0,ys.length-1)];
  return y<FH/2?-1:1;
}
function assignSlots(team){
  for(const role of ['DF','MF','FW']){
    team.filter(q=>q.on&&q.role===role).forEach((q,i)=>{ q.slotI=i; });
  }
}
assignSlots(blue); assignSlots(red);

function placeFormation(){
  for(const p of onField()){
    const b=baseSlot(p); p.x=b.x;p.y=b.y;p.z=0;p.vx=0;p.vy=0;p.vz=0;p.dvx=0;p.dvy=0;
  }
}

function targetPos(p){
  const b=baseSlot(p), bl=p.team==='B';
  const ball=G.ball;
  let x=b.x, y=b.y;
  const follow = p.role==='GK'?4 : p.role==='DF'?16 : p.role==='MF'?26 : 30;
  y += (ball.y-FH/2)*0.35*(p.role==='GK'?0:1);
  x += (ball.x-FW/2)*(follow/30);
  // 공격수는 볼을 따라 자기 진영까지 내려오지 않는다 — 하프라인 부근에 남아 역습 출발점 유지
  if(p.role==='FW') x=bl?Math.max(x,FW/2-8):Math.min(x,FW/2+8);
  if(bl && p.role!=='GK'){ x += G.tactic.line*11; }
  const w=G.tactic.width;
  if(bl && p.role!=='GK'){ y = FH/2 + (y-FH/2)*(1+w*0.35); }
  if(p.boxMode && bl && p.role!=='GK'){ x=clamp(x,FW-40,FW-10); y=clamp(y,FH/2-24,FH/2+24); }
  return {x:clamp(x,3,FW-3), y:clamp(y,4,FH-4)};
}

/* ================= misc engine helpers ================= */
let absT=0;
function say(p,text,dur){p.bubble=text;p.bubbleT=dur||2.2;}
function banner(msg,dur){G.banner=msg;G.bannerT=dur||1.2;G.bannerDur=G.bannerT;}
function stFrac(p){ return clamp(p.st/Math.max(1,p.maxSt),0,1); } // current stamina relative to this player's (shrinking) ceiling
/* ── 지목 버프: 대상 수에 따른 차등 스탯 가산 (+10 빨강 / +5 노랑 / +2 초록) ── */
const BUFF_TIER={
  1:{bonus:10, color:'#ff5b5b', rgb:'255,91,91'},   // 1명 지목 — 빨강 오로라
  2:{bonus:5,  color:'#ffd45e', rgb:'255,212,94'},   // 2~4명 지목 — 노랑 오로라
  3:{bonus:2,  color:'#6fe38a', rgb:'111,227,138'}   // 5명 이상·전체/포지션 그룹(4명) — 초록 오로라
};
function buffTierCount(n){ return n<=1?1:n<=4?2:3; }
function buffActive(p){ return p.buffUntil>absT; }
function buffCol(p){ const t=BUFF_TIER[p.buffTier||1]||BUFF_TIER[1]; return t; }
function effStat(p,key){ return p[key]+(p.team==='R'?G.diffDelta:0)+(buffActive(p)?(p.buffBonus||0):0); } // 상대 팀은 난이도 보정치(G.diffDelta) + 버프 중이면 spd·pass·shoot·def에 가산값 적용 (원본 p[key]는 건드리지 않아 중복 누적 없음)
function buffMul(p){ return buffActive(p)?(p.buffMult||1):1; }
function setBuff(p,tier,kind,mult){
  const t=BUFF_TIER[tier]||BUFF_TIER[1];
  p.buffUntil=absT+6; p.buffTier=tier; p.buffBonus=t.bonus; p.buffKind=kind||'지시'; p.buffMult=mult||1;
}
/* 감독 명령 즉시 반응: decideT를 0으로 비우고 cmdNow로 다음 판단 1회만 0.42초 판단 간격을 건너뛴다 */
function commandKick(p){ if(!p) return; p.decideT=0; p.cmdNow=true; }
function speedOf(p){
  const stF=0.6+0.4*stFrac(p), menF=p.team==='B'?(0.8+0.2*(p.mental/100)):1;
  return 22.5*effStat(p,'spd')/75*stF*menF*buffMul(p); // 11v11 105m pitch(0.5m unit): 3분 경기 템포 유지용 속도
}
function acc(p,base){ // accuracy multiplier
  let m=base*(0.7+0.3*(p.mental/100))*(0.75+0.25*stFrac(p));
  if(buffActive(p)) m*=(1+(p.buffBonus||0)/100); // 버프 스탯 가산(+10/+5/+2)을 정확도에도 반영
  m*=buffMul(p);
  return m; // 성격은 정확도·능력치 배율에 관여하지 않음(순수 플레이 스타일·코칭 반응만)
}
function massOf(p){ return 1 + effStat(p,'def')*0.003 + p.st*0.002; } // stronger players shove more in body duels

/* ================= movement mode (sprint / walk) & two-tier stamina ================= */
const WALK_MUL=0.30;                    // walking pace is ~30% of the sprint pace (~3.3x difference) — 걷기와 전력질주의 극적 대비
const ST_LOW=10, ST_HIGH=22;            // exhausted at st<=10 (forced walk) until st>=22 (hysteresis)
const ST_DRAIN={dribble:6.5, press:5.6, recovery:4.9, run:4.9, chase:4.7, sprint:4.7, gk:3.2}; // st per second while sprinting — 소모 더 빠르게 (최대치 감소는 별개 유지)
const ST_REC_WALK=1.8, ST_REC_STAND=2.5; // st per second recovered while walking / standing
const MAXST_FLOOR=48;                   // fatigue ceiling floor
const MAXST_DECAY_T=0.11, MAXST_DECAY_SPRINT=0.10, MAXST_DECAY_WALK=0.025; // maxSt lost per second of play: time + effort
// does this player want to sprint? coach-targeted buff = always pushing, unless out of gas
function wantsSprint(p,base){
  if(p.exhausted) return false;
  return !!base; // 버프는 능력치만 올리고 스프린트는 상황 판단에만 맡긴다 — 상시 버프 상태에서 포지션 정렬까지 전력질주해 스테미나가 마르는 부작용 방지
}
function exertMax(p,amt){ // body duels (tackles, headers, jumps) chip away at the ceiling
  p.maxSt=clamp(p.maxSt-amt,MAXST_FLOOR,100);
  if(p.st>p.maxSt) p.st=p.maxSt;
}
function updateStamina(p,dt){
  const moving=Math.hypot(p.dvx,p.dvy)>1.0;
  if(p.sprint){
    const rate=ST_DRAIN[p.sprintCtx]||ST_DRAIN.sprint;
    p.st=clamp(p.st-rate*dt,0,p.maxSt);
  }else{
    p.st=Math.min(p.maxSt,p.st+(moving?ST_REC_WALK:ST_REC_STAND)*dt);
  }
  // accumulating fatigue: time on the pitch + effort lowers the ceiling for the rest of the match
  const decay=MAXST_DECAY_T+(p.sprint?MAXST_DECAY_SPRINT:moving?MAXST_DECAY_WALK:0);
  const before=p.maxSt;
  p.maxSt=clamp(p.maxSt-decay*dt,MAXST_FLOOR,100);
  if(p.maxSt<before&&p.st>p.maxSt) p.st=p.maxSt;
}

/* ================= ball control (derived, no magnet) ================= */
function computeCarrier(){
  if(G.gkHold||G.setPiece||G.freeze>0) return null;
  const b=G.ball; const prev=G.ctrl;
  let best=null,bd=1e9;
  for(const p of onField()){
    if(p.role==='GK') continue; // keepers gather the ball with their hands (gkHold), not as dribblers
    if(p.headCd>0||b.shot) continue;
    const d=Math.hypot(p.x-b.x,p.y-b.y);
    if(d>CONTROL_R+0.2) continue;
    if(b.z > p.z+CONTROL_Z+0.35) continue;
    const rs=Math.hypot(b.vx-p.vx,b.vy-p.vy);
    if(rs>40 && b.passTo!==p && p!==prev) continue; // flying fast: not under control
    if(d<bd){ bd=d; best=p; }
  }
  // the player already on the ball keeps it unless someone is clearly closer
  if(prev&&prev!==best&&prev.role!=='GK'&&prev.headCd<=0&&prev.on!==false){
    const dp=Math.hypot(prev.x-b.x,prev.y-b.y);
    const rs=Math.hypot(b.vx-prev.vx,b.vy-prev.vy);
    if(dp<=CONTROL_R+0.2 && b.z<=prev.z+CONTROL_Z+0.35 && (rs<=40||b.passTo===prev) && dp<=bd+1.2) best=prev;
  }
  return best;
}

/* ================= AI steering ================= */
function steer(p,dvx,dvy){ p.dvx=dvx; p.dvy=dvy; if(!dvx&&!dvy){ p.sprint=false; p.sprintCtx='idle'; } }
function moveTo(p,tx,ty,dt,eff,sprintWant,ctx){
  const dx=tx-p.x, dy=ty-p.y, d=Math.hypot(dx,dy);
  // sprint only when there is real ground to cover; close to the target the player settles into a walk
  const sprint=!!sprintWant&&!p.exhausted&&d>1.5;
  p.sprint=sprint; p.sprintCtx=sprint?(ctx||'run'):'walk';
  const sp=speedOf(p)*eff*(sprint?1:WALK_MUL);
  if(d<0.25||sp<0.01){ p.dvx=0; p.dvy=0; if(!sprint){ p.sprintCtx='idle'; } return; }
  const f=Math.min(1, d/(sp*0.25+0.001)); // ease into arrival
  p.dvx=dx/d*sp*f; p.dvy=dy/d*sp*f;
}
function nearestOpp(p){
  const o=onField().filter(q=>q.team!==p.team);
  let best=null,bd=1e9;
  for(const q of o){const d=dist(q,p); if(d<bd){bd=d;best=q;}}
  return best||{x:-99,y:-99};
}
function nearestMate(p){
  let best=null,bd=1e9;
  for(const m of onField()){
    if(m===p||m.team!==p.team||m.role==='GK')continue;
    const d=dist(p,m); if(d<bd){bd=d;best=m;}
  }
  return best;
}
function laneBlockedCount(p,tx,ty){
  const b=G.ball; const d=Math.hypot(tx-b.x,ty-b.y)||1; let n=0;
  for(const q of onField()){
    if(q.team===p.team||q.role==='GK')continue;
    const t=((q.x-b.x)*(tx-b.x)+(q.y-b.y)*(ty-b.y))/(d*d);
    if(t>0.05&&t<0.95){ const px=b.x+(tx-b.x)*t, py=b.y+(ty-b.y)*t; if(Math.hypot(q.x-px,q.y-py)<2.8) n++; }
  }
  return n;
}
// Is the way forward (toward the opponent goal) actually shut by a defender standing in the lane?
// A back pass is only justified when this is true, or when the carrier is under close pressure.
function forwardBlocked(p){
  const b=G.ball, dir=p.team==='B'?1:-1;
  for(const q of onField()){
    if(q.team===p.team||q.role==='GK') continue; // keepers stay out of the lane check
    const dx=(q.x-b.x)*dir;
    if(dx<-1||dx>34) continue;              // behind the ball or too far away to block the advance
    const dy=Math.abs(q.y-b.y);
    if(dy<4.1+Math.max(0,dx)*0.44) return true; // standing in the widening lane toward goal
  }
  return false;
}
/* ================= reading the picture: lanes, space, shot & pass value ================= */
function goalOf(team){ return team==='B'?{x:FW,y:FH/2}:{x:0,y:FH/2}; }
function atkDirOf(team){ return team==='B'?1:-1; }
// opponents (outfield) lying in the lane from the ball to a target point
function laneBlockers(p,tx,ty,laneW){
  const b=G.ball; const w=laneW==null?2.8:laneW;
  const dx=tx-b.x, dy=ty-b.y; const d2=dx*dx+dy*dy||1;
  let n=0;
  for(const q of onField()){
    if(q.team===p.team||q.role==='GK') continue;
    const t=((q.x-b.x)*dx+(q.y-b.y)*dy)/d2;
    if(t>0.04&&t<0.96){
      const px=b.x+dx*t, py=b.y+dy*t;
      if(Math.hypot(q.x-px,q.y-py)<w) n++;
    }
  }
  return n;
}
function openSpaceAt(p,x,y){
  let md=60;
  for(const q of onField()){
    if(q.team===p.team) continue;
    const d=Math.hypot(q.x-x,q.y-y);
    if(d<md) md=d;
  }
  return md;
}
function nearestOppDistTo(m){
  let bd=99;
  for(const q of onField()){
    if(q.team===m.team) continue;
    const d=Math.hypot(q.x-m.x,q.y-m.y);
    if(d<bd) bd=d;
  }
  return bd;
}
// open grass in front of a mate toward the opponent goal (how viable a through ball into his run is)
function spaceAheadOf(m){
  const dir=atkDirOf(m.team);
  let room=32;
  for(const q of onField()){
    if(q.team===m.team) continue;
    const ahead=(q.x-m.x)*dir;
    if(ahead>-2&&ahead<21&&Math.abs(q.y-m.y)<14) room=Math.min(room,Math.max(0,ahead));
  }
  return room;
}
// shot value: distance, goal-mouth angle, blockers in the lane, and the most open corner to aim at
function shotEval(p){
  const b=G.ball, bl=p.team==='B', gx=bl?FW:0;
  const dGoal=Math.hypot(gx-b.x,FH/2-b.y);
  const gk=onField().find(q=>q.team!==p.team&&q.role==='GK');
  const yLo=GOAL_Y1+1.6, yHi=GOAL_Y2-1.6;
  let bestY=FH/2,bestSc=-1e9;
  for(let ty=yLo;ty<=yHi+0.001;ty+=1.5){
    const blocked=laneBlockers(p,gx,ty,2.6);
    let gkCov=0;
    if(gk){
      const dx=gx-b.x, dy=ty-b.y; const dd=Math.hypot(dx,dy)||1;
      const ux=dx/dd, uy=dy/dd;
      const along=(gk.x-b.x)*ux+(gk.y-b.y)*uy;
      if(along>0){
        const kt=Math.min(along,dd);
        const kpx=b.x+ux*kt, kpy=b.y+uy*kt;
        gkCov=Math.max(0,1-Math.hypot(gk.x-kpx,gk.y-kpy)/9); // keeper covering that line
      }
    }
    const wideAng=Math.abs(ty-FH/2)/10;            // 0 centre .. ~1 corner (골문 반폭 10)
    const offLine=Math.abs(gx-b.x);
    let sc=-blocked*10-gkCov*5.5+wideAng*(offLine>21?1.5:0.5)-wideAng*wideAng*0.5;
    if(sc>bestSc){bestSc=sc;bestY=ty;}
  }
  const blockers=Math.min(3,laneBlockers(p,gx,bestY,2.2));
  const a1=Math.atan2(GOAL_Y1-b.y,gx-b.x), a2=Math.atan2(GOAL_Y2-b.y,gx-b.x);
  let ang=Math.abs(a2-a1); if(ang>Math.PI) ang=2*Math.PI-ang;
  const central=clamp(1-Math.abs(b.y-FH/2)/(FH/2-4),0,1);
  const distQ=clamp(1-(dGoal-10)/54,0,1);
  const angQ=clamp(ang/0.43,0,1);
  let quality=clamp(distQ*0.55+central*0.15+angQ*0.35-blockers*0.26,0,1);
  return {dGoal,blockers,quality,aimY:bestY,ang,gk,gx};
}
function evalPassOptions(p,opts){
  opts=opts||{};
  const b=G.ball;
  const list=onField().filter(q=>q!==p&&q.team===p.team&&q.role!=='GK');
  const bl=p.team==='B';
  const dir=bl?1:-1;
  // back pass only when the coach called for it (time kill), the carrier is pressed, or forward is blocked
  const allowBack = opts.allowBack!==undefined ? opts.allowBack
    : ((bl&&G.tactic.timekill) || dist(p,nearestOpp(p))<8.5 || forwardBlocked(p));
  const buffed=p.buffUntil>absT;
  const res=[];
  for(const m of list){
    const d=Math.hypot(m.x-b.x,m.y-b.y); if(d<6||d>76)continue;
    const fwd=(m.x-b.x)*dir;
    if(!allowBack && fwd<-1) continue;   // front is open: never play it backward
    const open=Math.min(16,nearestOppDistTo(m));
    const blocked=laneBlockers(p,m.x,m.y,2.8);
    const room=spaceAheadOf(m);
    // through ball: a forward mate with clear grass ahead of him and an unblocked lane into it
    const lead=clamp(5+Math.max(0,m.vx*dir)*0.25,5,11);
    let lx=m.x+dir*lead; const tcap=(bl?FW:0)-dir*10; lx=dir>0?Math.min(lx,tcap):Math.max(lx,tcap);
    lx=clamp(lx,3,FW-3); const ly=clamp(m.y+m.vy*0.2,4,FH-4);
    const through = fwd>4 && blocked===0 && d>9 && d<55 && room>=7 && (m.role==='FW'||m.role==='MF') && laneBlockers(p,lx,ly,2.6)===0;
    let s=fwd*1.0+open*2.2-d*0.21-blocked*24;
    if(through) s+=(m.role==='FW'?11:7)+Math.min(12,room*0.45)+Math.max(0,m.vx*dir)*0.28;
    if(open<4&&!through) s-=8;             // a marked mate is a poor receiver unless the ball goes into space
    s+=effStat(p,'pass')*0.015*open;                  // good passers find the open man more reliably
    s+=clamp(stFrac(m)-0.5,-0.5,0.5)*5;    // a fresher mate is a better outlet (slight: ±2.5)
    if(buffed&&blocked===0) s+=2.5;        // a coach-buffed player picks out the safe option
    if(bl&&G.tactic.timekill)s-=fwd*1.4;
    else if(fwd<0)s+=fwd*0.47;             // even when allowed, a backward option must clearly beat the forward ones
    if(p.boxMode)s+=6;
    res.push({mate:m,score:s,fwd,d,open,blocked,through,room});
  }
  res.sort((a,c)=>c.score-a.score);
  return res;
}
function bestPassOption(p,opts){ const l=evalPassOptions(p,opts); return l.length?l[0].mate:null; }

/* ================= kicks: impulses only ================= */
function doPass(p,mate,opts){
  opts=opts||{};
  const b=G.ball;
  const dir=atkDirOf(p.team), gx=goalOf(p.team).x;
  let d=Math.hypot(mate.x-b.x,mate.y-b.y)||1;
  const blocked=laneBlockers(p,mate.x,mate.y,2.8)>0;
  const useLob = opts.lob!==undefined ? opts.lob : (d>29||blocked);
  const errAng=(1-clamp(acc(p,1),0.3,1.05))*0.22;
  let T = useLob ? 1.0 : clamp(d/63,0.2,1.1);
  let tx,ty;
  if(opts.aim){
    tx=opts.aim.x; ty=opts.aim.y;
  } else if(opts.through){
    // through ball: push it into the space ahead of the runner, not to his feet
    const lead=clamp(3.2+Math.max(0,mate.vx*dir)*0.32,3.2,9.5);
    tx=mate.x+dir*lead+mate.vx*T*0.25;
    const cap=gx-dir*13;                // stop it on the edge of the six-yard box, not in the keeper's hands
    tx=dir>0?Math.min(tx,cap):Math.max(tx,cap);
    ty=mate.y+mate.vy*T*0.35;
  } else {
    tx=mate.x+mate.vx*T*0.5; ty=mate.y+mate.vy*T*0.5;
  }
  tx=clamp(tx,3,FW-3); ty=clamp(ty,4,FH-4);
  // never aim a pass straight out of play when the ball sits near a line
  if(b.y<8&&ty<b.y+4.8) ty=Math.min(FH-4,b.y+4.8); else if(b.y>FH-8&&ty>b.y-4.8) ty=Math.max(4,b.y-4.8);
  if(b.x<8&&tx<b.x+3) tx=b.x+3; else if(b.x>FW-8&&tx>b.x-3) tx=b.x-3;
  d=Math.hypot(tx-b.x,ty-b.y)||1;
  const ang=Math.atan2(ty-b.y,tx-b.x)+rnd(-1,1)*errAng;
  let vh, vz=0;
  if(useLob){
    const h=clamp(3.6+d*0.035,3.8,6.5);
    vz=Math.sqrt(2*G_BALL*h); T=2*vz/G_BALL; vh=d/T*1.04;
  } else {
    T=clamp(d/63,0.18,1.2);
    vh=d*ROLL_FRIC/(1-Math.exp(-ROLL_FRIC*T));
  }
  b.vx=Math.cos(ang)*vh; b.vy=Math.sin(ang)*vh; b.vz=vz;
  if(!useLob) b.z=Math.min(b.z,0.02);
  b.lastTouch=p; b.passTo=mate; b.shot=false; b.shooter=null; b.gkMissed=null; b.barCd=0; b.stillT=0;
  p.kickLock=0.42; p.touchCd=0.3; p.kickAnim=0.14;
  sfx('kickSoft');
  if(p.per==='독불장군')say(p,pick(['가라죠','받아요']));
  else if(p.per==='모범생'&&Math.random()<0.4)say(p,'패스!');
}
function kickGroundToPoint(p,tx,ty,errMul){
  sfx('kickSoft');
  const b=G.ball;
  const d=Math.hypot(tx-b.x,ty-b.y)||1;
  const errAng=(1-clamp(acc(p,1),0.3,1.05))*0.22*(errMul==null?1:errMul);
  const ang=Math.atan2(ty-b.y,tx-b.x)+rnd(-1,1)*errAng;
  const T=clamp(d/63,0.18,1.2);
  const vh=d*ROLL_FRIC/(1-Math.exp(-ROLL_FRIC*T));
  b.vx=Math.cos(ang)*vh; b.vy=Math.sin(ang)*vh; b.vz=0; b.z=Math.min(b.z,0.02);
  b.lastTouch=p; b.passTo=null; b.shot=false; b.shooter=null; b.gkMissed=null; b.barCd=0; b.stillT=0;
  p.kickLock=0.42; p.touchCd=0.3; p.kickAnim=0.14;
}
function lobPassTo(tx,ty,p,forceVz){
  sfx('kickSoft');
  const b=G.ball;
  const d=Math.hypot(tx-b.x,ty-b.y)||1;
  const vz=forceVz||Math.sqrt(2*G_BALL*clamp(3.4+d*0.035,3.6,6.2));
  const T=2*vz/G_BALL;
  const vh=d/T*1.04;
  const err=(1-clamp(acc(p,1),0.3,1));
  const ang=Math.atan2(ty-b.y,tx-b.x)+rnd(-1,1)*err*0.22;
  b.vx=Math.cos(ang)*vh; b.vy=Math.sin(ang)*vh; b.vz=vz;
  b.lastTouch=p; b.passTo=null; b.shot=false; b.shooter=null; b.gkMissed=null; b.barCd=0; b.stillT=0;
  p.kickLock=0.42; p.touchCd=0.3; p.kickAnim=0.14;
}
function doShoot(p,style){
  // 레드팀 필살기: 게이지가 차면 슛이 자동으로 파워슛으로 강화됨
  if(p.team==='R'&&G.powerR>=100){ style='special'; G.powerR=0; }
  const special=style==='special';
  sfx(special?'shootPower':'kickHard');
  const bl=p.team==='B', gx=bl?FW:0;
  const b=G.ball;
  if(p.team==='B')G.stats.shotsB++;else G.stats.shotsR++;
  const ev=shotEval(p);
  const d=ev.dGoal;
  const accv=clamp(acc(p,1.05),0.3,1.06);
  const buffed=p.buffUntil>absT;
  const aimNoise=(buffed&&p.buffKind==='슈팅')?0.65:1;
  // aim for the open corner (far post / away from the keeper and defenders); inaccuracy pulls it around
  let ty=ev.aimY+rnd(-1,1)*(1-accv)*6.7*aimNoise*(special?0.35:1)+rnd(-1,1)*0.67;
  ty=clamp(ty, GOAL_Y1+1.0, GOAL_Y2-1.0);
  const spdBase=(48+effStat(p,'shoot')*0.23)*1.45;
  if(!style){
    if(ev.gk&&Math.abs(ev.gk.x-(bl?FW:0))>7&&d<32&&effStat(p,'shoot')>=58) style='chip';
    else if(d>38) style='power'; else style='ground';
  }
  const dd=Math.hypot(gx-b.x, ty-b.y)||1;
  if(special){
    const spd=spdBase*1.9; // 필살기 파워슛 — 골키퍼 선방율은 공 속도에 반비례해 자연히 급감
    b.vx=(gx-b.x)/dd*spd; b.vy=(ty-b.y)/dd*spd; b.vz=rnd(0.8,1.6);
    if(p.team==='R'){ banner('🔥 상대 팀 필살기!',1.4); toast('🔥 상대 팀 필살기!'); say(p,'필살기!',2.4); }
    else { banner('🔥 필살기 파워슛!'); say(p,pick(['필살기다!!','받아라!!','폭발한다!!'])); }
  } else if(style==='chip'){
    const vz=12.5, T=2*vz/G_BALL;
    const vh=clamp(dd/T,16,50);
    b.vx=(gx-b.x)/dd*vh; b.vy=(ty-b.y)/dd*vh; b.vz=vz; b.z=Math.max(b.z,0.05);
  } else {
    const spd=style==='power'?spdBase*1.1:spdBase;
    b.vx=(gx-b.x)/dd*spd; b.vy=(ty-b.y)/dd*spd; b.vz=style==='power'?rnd(2.0,3.4):rnd(0,0.6);
  }
  b.shot=true; b.shooter=p; b.passTo=null; b.gkMissed=null; b.lastTouch=p; b.barCd=0; b.stillT=0; b.shotStyle=style;
  p.kickLock=0.45; p.touchCd=0.3; p.kickAnim=0.16;
  if(!(special&&p.team==='R')) say(p, style==='chip'?pick(['칩슛!','살짝 띄운다!']):pick(['슛!','때린다!','가라!'])); // 레드 필살기 말풍선 '필살기!'는 유지
}
// wide and deep: pick the best runner around the box and deliver a cutback or a far-post cross
function bestBoxTarget(p){
  const bl=p.team==='B';
  const gx=bl?FW:0;
  let best=null,bs=-1e9;
  for(const m of onField()){
    if(m.team!==p.team||m===p||m.role==='GK') continue;
    const adv=bl?m.x:FW-m.x;
    if(adv<FW-52) continue;                        // around or inside the box only
    if(m.y<33||m.y>FH-33) continue;                // not hugging the touchline
    const dGoal=Math.hypot(gx-m.x,FH/2-m.y);
    const open=Math.min(14,nearestOppDistTo(m));
    const blk=laneBlockers(p,m.x,m.y,2.8);
    let s=-dGoal*0.5+open*1.8-blk*10+(m.role==='FW'?5:0);
    if(s>bs){bs=s;best=m;}
  }
  return best;
}
function doCross(p,mate){
  const b=G.ball, bl=p.team==='B', gx=bl?FW:0, dir=bl?1:-1;
  const gk=onField().find(q=>q.team!==p.team&&q.role==='GK');
  const offLine=Math.abs(gx-b.x);
  // cutback: from right by the byline, pull it back to the penalty spot for a runner
  const cbX=clamp(gx-dir*22,12,FW-12);
  const cbY=clamp(FH/2+(mate.y-FH/2)*0.35,FH/2-19,FH/2+19);
  if(offLine<20&&laneBlockers(p,cbX,cbY,2.2)===0){
    doPass(p,mate,{lob:false,aim:{x:cbX,y:cbY}});
    say(p,'컷백!',1.4);
    return;
  }
  // otherwise hang a cross toward the far post / the runner, away from the keeper
  const farY=gk?(gk.y<FH/2?GOAL_Y2-7:GOAL_Y1+7):FH/2;
  const txA=gx-dir*14, txB=gx-dir*6;
  const tx=clamp(mate.x+dir*2, Math.min(txA,txB), Math.max(txA,txB));
  const ty=clamp(mate.y*0.45+farY*0.55, GOAL_Y1+3, GOAL_Y2-3);
  doPass(p,mate,{lob:true,aim:{x:tx,y:ty}});
  say(p,'크로스!',1.4);
}
function doHeader(p){
  sfx('header');
  const b=G.ball, bl=p.team==='B';
  const gx=bl?FW:0;
  const distGoal=Math.hypot(gx-p.x, FH/2-p.y);
  p.headCd=0.55; p.kickLock=0.4; p.kickAnim=0.14; exertMax(p,0.2);
  const accv=clamp(acc(p,1),0.3,1.05);
  if(p.role==='GK'){
    // keeper punches clear: wide and high, away from own goal
    const dirx=bl?1:-1;
    b.vx=dirx*rnd(16,24)+p.vx*0.2; b.vy=(p.y<FH/2?-1:1)*rnd(5,20); b.vz=rnd(5,8);
    b.shot=false; b.shooter=null;
    say(p,'펀칭!',1.5);
  } else if(distGoal<36 && Math.random()<(p.role==='FW'?0.85:0.55)){
    // attacking header toward goal (downward)
    const ty=clamp(FH/2+rnd(-12,12)*(1.05-accv+0.35), GOAL_Y1+2, GOAL_Y2-2);
    const dd=Math.hypot(gx-b.x, ty-b.y)||1;
    const spd=30+effStat(p,'shoot')*0.14;
    b.vx=(gx-b.x)/dd*spd; b.vy=(ty-b.y)/dd*spd; b.vz=-rnd(1.2,3.2);
    b.shot=true; b.shooter=p; b.gkMissed=null;
    if(bl)G.stats.shotsB++;else G.stats.shotsR++;
    say(p,'헤딩 슛!',1.6);
  } else {
    // clearance / knock-down header toward a mate or upfield
    const mate=bestPassOption(p);
    let tx,ty;
    if(mate&&Math.random()<0.6){ tx=clamp(mate.x+mate.vx*0.4,4,FW-4); ty=clamp(mate.y+mate.vy*0.4,4,FH-4); }
    else { const dirx=bl?1:-1; tx=clamp(p.x+dirx*rnd(17,27),4,FW-4); ty=clamp(b.y+rnd(-14,14),8,FH-8); }
    const dd=Math.hypot(tx-b.x, ty-b.y)||1;
    const spd=rnd(20,28);
    b.vx=(tx-b.x)/dd*spd+p.vx*0.3; b.vy=(ty-b.y)/dd*spd+p.vy*0.3; b.vz=rnd(3.5,6);
    b.shot=false; b.shooter=null;
    say(p,'헤딩!',1.4);
  }
  b.passTo=null; b.lastTouch=p; b.barCd=0; b.stillT=0;
}

/* ================= set pieces ================= */
function setupSetPiece(type, team, bx, by, opts){
  opts=opts||{};
  const b=G.ball;
  b.x=clamp(bx,1,FW-1); b.y=clamp(by,1,FH-1); b.z=0; b.vx=0; b.vy=0; b.vz=0; b.spin=0;
  b.shot=false; b.shooter=null; b.passTo=null; b.gkMissed=null; b.barCd=0; b.stillT=0;
  G.gkHold=null; G.ctrl=null;
  for(const p of onField()) p.urgentCmd=null;
  let taker=null;
  if(opts.taker) taker=opts.taker;
  else if(type==='goalkick') taker=onField().find(p=>p.team===team&&p.role==='GK');
  else taker=onField().filter(p=>p.team===team&&p.role!=='GK').sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y))[0];
  if(!taker) taker=onField().find(p=>p.team===team);
  if(taker){
    let dx=0,dy=0;
    if(type==='goalkick'||type==='kickoff'){
      dx=team==='B'?-1:1; dy=0; // stand on own side of the ball
    } else if(type==='freekick'){
      const gx=team==='B'?FW:0; const ax=gx-b.x, ay=FH/2-b.y; const al=Math.hypot(ax,ay)||1; dx=-ax/al; dy=-ay/al;
    } else { // corner, kick-in: stand on the pitch side of the ball
      const ax=FW/2-b.x, ay=FH/2-b.y; const al=Math.hypot(ax,ay)||1; dx=ax/al; dy=ay/al;
    }
    taker.x=clamp(b.x+dx*3.0,1.6,FW-1.6); taker.y=clamp(b.y+dy*3.0,1.6,FH-1.6);
    taker.vx=0; taker.vy=0; taker.z=0; taker.vz=0; taker.dvx=0; taker.dvy=0;
    taker.touchCd=0; taker.kickLock=0; taker.headCd=0;
  }
  // 상대팀은 재시작 지점에서 최소 거리 밖으로 밀려남 — 붙어 있으면 드로인·프리킥이 연달아 나가는 꼴이라 실축처럼 간격 강제
  {
    // 킥인은 양팀 모두 간격 강제 (아군도 붙어 있으면 패스가 다리에 맞고 연쇄 킥인) — 그 외는 상대만
    const both=type==='kickin';
    const MIN_D=both?11:9;
    for(const p of onField()){
      if(p.role==='GK'||p===taker||p.team===team) continue;
      const dx=p.x-b.x, dy=p.y-b.y; const d=Math.hypot(dx,dy);
      if(d<MIN_D){
        const l=d||0.01;
        p.x=clamp(b.x+dx/l*MIN_D,1.6,FW-1.6); p.y=clamp(b.y+dy/l*MIN_D,1.6,FH-1.6);
        p.vx=0; p.vy=0;
      }
    }
  }
  G.setPiece={type, team, taker, t: opts.t||0.55, spot:{x:b.x,y:b.y}};
  if(opts.banner) banner(opts.banner,1.1);
}
function executeSetPiece(sp){
  const b=G.ball, p=sp.taker;
  if(!p){ return; }
  sfx('whistle');
  const bl=p.team==='B'; const dir=bl?1:-1;
  p.touchCd=0; p.kickLock=0;
  if(sp.type==='kickoff'){
    const mate=bestPassOption(p)||nearestMate(p);
    if(mate) doPass(p,mate,{lob:false});
    else { b.vx=dir*12; b.vy=rnd(-3,3); b.vz=0; b.lastTouch=p; p.kickLock=0.3; }
  } else if(sp.type==='corner'){
    const gx=bl?FW:0;
    const tx=gx-dir*rnd(6,9), ty=FH/2+rnd(-9,9);
    lobPassTo(tx,ty,p,null);
    say(p,'크로스!',1.4);
  } else if(sp.type==='goalkick'){
    const out=gkBestOutlet(p);
    const safe=out&&out.blocked===0&&out.open>=7&&out.d<=32&&out.score>-6;
    if(safe){ doPass(p,out.mate,{lob:out.d>17}); }
    else {
      const tx=clamp(b.x+dir*rnd(46,61),21,FW-21), ty=clamp(FH/2+rnd(-27,27),16,FH-16);
      lobPassTo(tx,ty,p,rnd(13,15));
      say(p,pick(['길게!','올린다!']),1.2);
    }
  } else if(sp.type==='kickin'){
    // 드로인: 머리 위에서 포물선으로 던짐 — 라인에 붙은 상대 다리에 맞지 않게 띄워서, 되도록 라인에서 떨어진 아군에게
    const dirIn=b.y<FH/2?1:-1; // 인필드 방향 (y축)
    const mates=onField().filter(m=>m.team===p.team&&m!==p&&m.role!=='GK');
    const open=mates.map(m=>{
      const dm=Math.hypot(m.x-b.x,m.y-b.y);
      const infield=(m.y-b.y)*dirIn; // 안쪽으로 얼마나 들어와 있나
      const near=onField().filter(o=>o.team!==p.team&&Math.hypot(o.x-m.x,o.y-m.y)<8).length;
      return {m,dm,infield,near,score:infield*1.6-near*14-Math.abs(dm-20)*0.7};
    }).sort((a,c)=>c.score-a.score);
    const pickM=open.length&&open[0].score>-20?open[0].m:null;
    // 높이 띄워 던지기 — 일반 로브(고도 4~6)보다 훨씬 높게 (8~12): 라인 위로 떠서 들어가는 게 드로인답게 보임
    const throwVz=(tx,ty)=>Math.sqrt(2*G_BALL*clamp(7+Math.hypot(tx-b.x,ty-b.y)*0.12,8,12));
    if(pickM){
      const tx=clamp(pickM.x+pickM.vx*0.3,4,FW-4), ty=clamp(pickM.y+pickM.vy*0.3+dirIn*3,14,FH-14);
      lobPassTo(tx,ty,p,throwVz(tx,ty));
      say(p,pick(['받아!','간다!']),1.1);
    } else {
      // 아무도 없으면 인필드 깊은 공간으로
      const tx=clamp(b.x+rnd(-8,8),6,FW-6), ty=clamp(b.y+dirIn*26,16,FH-16);
      lobPassTo(tx,ty,p,throwVz(tx,ty));
    }
  } else { // freekick
    const mate=bestPassOption(p);
    const d=mate?Math.hypot(mate.x-b.x,mate.y-b.y):999;
    const attackDist=Math.abs((bl?FW:0)-b.x);
    if(attackDist<42&&Math.random()<0.55){ doShoot(p); }
    else if(mate&&d<53){ doPass(p,mate,{lob:d>23}); }
    else { lobPassTo(clamp(b.x+dir*42,10,FW-10), clamp(FH/2+rnd(-20,20),16,FH-16), p, 12.5); }
  }
  p.kickLock=Math.max(p.kickLock,0.35);
  p.touchCd=0.3; p.kickAnim=0.14;
}
function setPieceTarget(p, sp){
  const tp=targetPos(p);
  if(sp.type==='corner'||sp.type==='freekick'){
    const gx=sp.team==='B'?FW:0;         // goal being attacked at this set piece
    const dirx=sp.team==='B'?1:-1;
    if(p.team===sp.team){ // attackers crash the box
      if(p.role==='FW') return {x:clamp(gx-dirx*7,4,FW-4), y:FH/2+slotYSign(p)*6};
      if(p.role==='MF') return {x:clamp(gx-dirx*16,4,FW-4), y:FH/2+slotYSign(p)*15};
      if(p.role==='DF') return {x:clamp(gx-dirx*34,4,FW-4), y:FH/2};
    } else { // defenders pack the six-yard area
      if(p.role==='DF') return {x:clamp(gx-dirx*4,4,FW-4), y:FH/2+slotYSign(p)*8};
      if(p.role==='MF') return {x:clamp(gx-dirx*9,4,FW-4), y:FH/2+slotYSign(p)*4};
      if(p.role==='FW') return {x:clamp(gx-dirx*32,4,FW-4), y:FH/2};
    }
  }
  if(sp.type==='goalkick'&&p.team===sp.team&&p.role!=='GK'){
    return {x:clamp(p.x,34,FW-34), y:tp.y};
  }
  return tp;
}

/* ================= out of play ================= */
function handleTouchlineOut(){
  const b=G.ball;
  const lastTeam=b.lastTouch?b.lastTouch.team:null;
  const team=lastTeam==='B'?'R':'B';
  const by=b.y<0?3.5:FH-3.5;
  setupSetPiece('kickin', team, clamp(b.x,3,FW-3), by, {t:0.5, banner:'드로인'});
}
function handleGoalLineOut(){
  const b=G.ball;
  const right=b.x>=FW;
  const atkTeam=right?'B':'R', defTeam=right?'R':'B';
  const lastTeam=b.lastTouch?b.lastTouch.team:defTeam;
  if(lastTeam===defTeam){
    const cx=right?FW-1.1:1.1, cy=b.y<FH/2?1.5:FH-1.5;
    setupSetPiece('corner', atkTeam, cx, cy, {t:0.6, banner:'코너킥'});
  } else {
    const gk=onField().find(p=>p.team===defTeam&&p.role==='GK');
    const gx=defTeam==='B'?11:FW-11;
    if(gk){ gk.x=defTeam==='B'?8:FW-8; gk.y=FH/2; gk.vx=0; gk.vy=0; gk.z=0; gk.vz=0; }
    setupSetPiece('goalkick', defTeam, gx, FH/2, {t:0.55, banner:'골킥', taker:gk});
  }
}
function foul(p,victim){
  const b=G.ball;
  say(p,'미안…',1.5);
  setupSetPiece('freekick', victim.team, clamp(b.x,2,FW-2), clamp(b.y,2,FH-2), {t:0.55, banner:'파울! 프리킥'});
  sfx('whistleFoul');
}
let confetti=[];
function spawnConfetti(team){const cols=team==='B'?['#7CFC4D','#3fa9f5','#ffe27a','#ffffff']:['#f55b5b','#ffe27a','#ffffff','#ffb35e'];for(let i=0;i<90;i++)confetti.push({x:Math.random(),y:-0.05-Math.random()*0.3,vx:(Math.random()-0.5)*0.08,vy:0.25+Math.random()*0.35,r:Math.random()*Math.PI,vr:(Math.random()-0.5)*8,c:cols[i%cols.length],t0:absT});}
function goal(team){
  if(team==='B')G.scoreB++;else G.scoreR++;
  updateScore();
  toast(team==='B'?'⚽ 우리팀 골!':'⚽ 상대팀 골…');
  G.setPiece=null; G.gkHold=null; G.ctrl=null;
  for(const p of onField()) p.urgentCmd=null;
  const b=G.ball; b.shot=false; b.passTo=null;
  G.goalNet={team, t:1.15};
  spawnConfetti(team); G.freeze=1.25; G.banner='GOAL!'; G.bannerT=1.25; G.bannerDur=1.25;
  sfx(team==='B'?'goalBlue':'goalRed');
  if(G.phase==='golden'){ G.goalNet=null; finishMatch(); }
}

/* ================= ball physics: (x,y,z) rigid ball, sub-stepped ================= */
function stepBallNet(dt){ // during GOAL freeze: ball runs into the net and is slowed by it
  const b=G.ball;
  const right=b.x>FW/2; const lineX=right?FW:0, dir=right?1:-1;
  if(b.z>0||b.vz>0){ b.vz-=G_BALL*dt; b.z+=b.vz*dt; if(b.z<=0){ b.z=0; b.vz=-b.vz*0.3; if(Math.abs(b.vz)<1)b.vz=0; } }
  const ad=Math.exp(-8*dt); b.vx*=ad; b.vy*=ad;
  b.x+=b.vx*dt; b.y+=b.vy*dt;
  const rel=(b.x-lineX)*dir;
  const maxRel=NET_D-R_BALL;
  if(rel>maxRel){ b.x=lineX+dir*maxRel; b.vx=-b.vx*0.15; }
  if(rel<0){ b.x=lineX; b.vx=b.vx*0.25; }
  if(b.y<GOAL_Y1+R_BALL){ b.y=GOAL_Y1+R_BALL; b.vy=Math.abs(b.vy)*0.2; }
  if(b.y>GOAL_Y2-R_BALL){ b.y=GOAL_Y2-R_BALL; b.vy=-Math.abs(b.vy)*0.2; }
  b.spin+=(Math.hypot(b.vx,b.vy)*dt)/R_BALL*1.2;
}
function stepBall(dt){
  const b=G.ball;
  const sp=Math.hypot(b.vx,b.vy,b.vz);
  const n=clamp(Math.ceil((sp*dt+Math.hypot(b.vx,b.vy)*dt)/0.45),1,10);
  const h=dt/n;
  for(let i=0;i<n;i++){
    if(G.freeze>0||G.setPiece||G.gkHold) break;
    stepBallOnce(h);
  }
}
function stepBallOnce(h){
  const b=G.ball;
  const prevX=b.x, prevY=b.y;
  const airborne=(b.z>0.0001)||(b.vz>0.0001);
  if(airborne){
    b.vz-=G_BALL*h;
    const ad=Math.exp(-AIR_DRAG*h); b.vx*=ad; b.vy*=ad;
  } else {
    const fr=Math.exp(-ROLL_FRIC*h); b.vx*=fr; b.vy*=fr;
    if(Math.hypot(b.vx,b.vy)<0.12){ b.vx=0; b.vy=0; }
  }
  b.x+=b.vx*h; b.y+=b.vy*h; b.z+=b.vz*h;
  // ---- grass collision (z<=0): restitution bounce, then rolling friction
  if(b.z<=0){
    b.z=0;
    if(b.vz<-1.4){ if(absT-lastBounceSfx>0.12){ lastBounceSfx=absT; sfx('bounce'); } b.vz=-b.vz*REST_GROUND; b.vx*=0.88; b.vy*=0.88; if(b.vz<1.0)b.vz=0; }
    else b.vz=0;
  }
  if(b.barCd>0) b.barCd-=h;
  b.spin+=(Math.hypot(b.vx,b.vy)*h)/R_BALL*1.2;
  // ---- goal posts (4 upright cylinders, height H_GOAL)
  if(b.z<H_GOAL){
    for(const post of POSTS){
      const dx=b.x-post.x, dy=b.y-post.y; const dd=Math.hypot(dx,dy);
      const minD=R_POST+R_BALL;
      if(dd<minD&&dd>1e-6){
        const nx=dx/dd, ny=dy/dd;
        b.x=post.x+nx*minD; b.y=post.y+ny*minD;
        const vn=b.vx*nx+b.vy*ny;
        if(vn<0){
          b.vx-=(1+0.68)*vn*nx; b.vy-=(1+0.68)*vn*ny; b.vz*=0.55;
          b.barCd=0.15; b.shot=false; b.passTo=null;
          banner('골대!',0.8); sfx('post');
        }
      }
    }
  }
  // ---- crossbar (ball at bar height while crossing / touching the goal plane) & goal mouth
  if(b.barCd<=0 && b.y>GOAL_Y1-0.3 && b.y<GOAL_Y2+0.3){
    const cz=b.z+R_BALL; // ball centre height
    for(const lineX of [0,FW]){
      const crossing=(prevX<lineX&&b.x>=lineX)||(prevX>lineX&&b.x<=lineX);
      const near=Math.abs(b.x-lineX)<R_BALL+0.5;
      if(!crossing&&!near) continue;
      if(Math.abs(cz-H_GOAL)<R_BALL+0.12){ // hits the crossbar
        const dir=lineX===0?1:-1;
        const into=(b.vx*dir<0); // moving toward the goal from the field
        b.x=lineX+dir*(R_BALL+0.45);
        if(into) b.vx=-b.vx*0.5;
        b.vz=Math.max(0,-b.vz*0.4+1.0);
        b.vy*=0.8; b.barCd=0.25; b.shot=false; b.passTo=null;
        banner('크로스바!',0.9); sfx('post');
        continue;
      }
      if(crossing && b.y>GOAL_Y1 && b.y<GOAL_Y2 && (b.z+2*R_BALL)<H_GOAL){
        goal(lineX===FW?'B':'R'); return;
      }
    }
  }
  // ---- out of play
  if(b.y<0||b.y>FH){ handleTouchlineOut(); return; }
  if(b.x<0||b.x>FW){ handleGoalLineOut(); return; }
  // ---- players (bodies, feet, heads, keeper hands)
  ballVsPlayers(h);
  if(!G.setPiece && b.z<=0.001 && Math.hypot(b.vx,b.vy)<10) b.passTo=null;
}
function ballVsPlayers(h){
  const b=G.ball;
  if(G.setPiece||G.gkHold) return;
  const ps=onField();
  // nearest first so the closest body wins the contact
  ps.sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y));
  for(const p of ps){
    const dx=p.x-b.x, dy=p.y-b.y; const d=Math.hypot(dx,dy);
    // ---- keeper save on a shot
    if(p.role==='GK'&&b.shot&&b.shooter&&b.shooter.team!==p.team&&b.gkMissed!==p&&G.gkHold!==p){
      const reach=GK_REACH+p.z*0.6;
      const top=p.z+H_PLAYER+1.3;
      if(d<reach&&b.z<top){
        const spd=Math.hypot(b.vx,b.vy);
        const chance=clamp(0.42+(effStat(p,'def')-effStat(b.shooter,'shoot'))*0.009-spd*0.0022,0.15,0.84);
        if(Math.random()<chance){
          b.shot=false; b.passTo=null; b.gkMissed=null;
          if(Math.random()<0.62){
            G.gkHold={gk:p,t:0}; b.vx=0; b.vy=0; b.vz=0;
            say(p,'캐치!',1.6); toast('🧤 선방!'); sfx('save');
          } else {
            const side=(b.y<p.y)?-1:1;
            const goalDir=p.team==='B'?-1:1;
            b.vx=goalDir*rnd(6,13); b.vy=side*rnd(13,28); b.vz=rnd(4,8); b.lastTouch=p;
            say(p,'선방!',1.8); toast('🧤 선방!'); sfx('save');
          }
          return;
        } else { b.gkMissed=p; continue; }
      }
    }
    // ---- header / volley on an airborne ball (not right after your own kick/pass/shot)
    const zLo=p.z+CONTROL_Z, zHi=p.z+H_PLAYER+0.45;
    if(p.headCd<=0 && p.kickLock<=0 && b.z>zLo && b.z<=zHi && d<HEAD_REACH){
      doHeader(p);
      return;
    }
    // ---- can the ball reach this body vertically?
    if(b.z>p.z+H_PLAYER) continue; // above the head: passes over a grounded player
    let minD=R_PLAYER+R_BALL;
    if(p.role==='GK') minD+=0.35;
    if(d<minD&&d>1e-6){
      const nx=dx/d, ny=dy/d; // from ball to player
      if(G.ctrl===p) continue; // carrier's touch is handled in carrierTouch
      const relx=b.vx-p.vx, rely=b.vy-p.vy;
      const vn=relx*nx+rely*ny; // >0: ball moving toward the player
      const rspd=Math.hypot(relx,rely);
      const canPlay=p.kickLock<=0 && b.z<=p.z+CONTROL_Z+0.15;
      if(canPlay&&!b.shot&&(vn>0||rspd<14)){
        let trapChance;
        if(b.passTo===p) trapChance=0.95;
        else if(rspd<16) trapChance=0.95;
        else trapChance=clamp(0.25+(effStat(p,'def')*0.6+effStat(p,'pass')*0.4)/220-rspd*0.006,0.1,0.85);
        if(p.role==='GK'&&rspd<30) trapChance=Math.max(trapChance,0.92); // keeper's hands
        if(Math.random()<trapChance){
          b.vx=p.vx*0.92; b.vy=p.vy*0.92; b.vz=0; b.z=Math.min(b.z,0.05);
          b.lastTouch=p; b.passTo=null; b.shot=false; b.gkMissed=null;
          p.touchCd=0; p.kickLock=0.04;
          if(p.role==='GK'){ G.gkHold={gk:p,t:0}; }
          return;
        }
      }
      // body deflection: bounce off the player with restitution, positional correction
      if(vn>0){
        b.x=p.x-nx*minD; b.y=p.y-ny*minD;
        b.vx-=(1+0.42)*vn*nx; b.vy-=(1+0.42)*vn*ny; b.vz*=0.7;
        b.lastTouch=p; b.shot=false; b.passTo=null; b.gkMissed=null;
        return;
      }
    }
  }
}

/* ================= player AI ================= */
function carrierTouch(p,dir){
  const b=G.ball;
  if(p.touchCd>0||p.z>0.2||b.z>0.9||!dir) return;
  const dx=b.x-p.x, dy=b.y-p.y;
  const bd=Math.hypot(dx,dy);
  if(bd<1e-6||bd>CONTROL_R) return; // 발끝이 닿을 만큼 다가갔을 때만 touched (멀리서 공이 밀리지 않게)
  const ahead=dx*dir.x+dy*dir.y;
  if(ahead<-0.2) return; // never knock the ball backwards while chasing it
  const target=speedOf(p)*(p.sprint?1:WALK_MUL)*1.1+0.8;
  const vAlong=b.vx*dir.x+b.vy*dir.y;
  if(ahead>3.0&&vAlong>target*0.85) return;
  // impulse: knock the ball ahead so it rolls on its own and the player chases it
  const dvx=dir.x*target-b.vx, dvy=dir.y*target-b.vy;
  b.vx+=dvx*0.85; b.vy+=dvy*0.85;
  b.vz=Math.max(0,b.vz);
  b.lastTouch=p; b.passTo=null; b.shot=false; b.gkMissed=null; b.stillT=0;
  p.touchCd=0.17+Math.random()*0.05; p.kickLock=0.14; p.kickAnim=0.1;
}
// Should the carrier sprint with the ball, or walk it to save stamina?
// Walk when there is no pressure and no turning point; sprint when a defender is on him,
// a clear road into the box opens, the counter is on, or the coach called him out (timekill = walk).
function dribbleSprint(p,oppD){
  if(p.exhausted) return false;
  const bl=p.team==='B', dir=bl?1:-1, gx=bl?FW:0, b=G.ball;
  if(bl&&G.tactic.timekill) return false;
  if(bl&&p.buffUntil>absT) return true;                    // coach-targeted buff: push hard
  if(oppD<9.5) return true;                                // defender closing in: dribble away at speed
  const dGoal=Math.hypot(gx-b.x,FH/2-b.y);
  if(dGoal<35&&laneBlockers(p,gx,FH/2,5.0)===0) return true; // open road to goal in range: drive at it
  if(bl?b.x>FW*0.75:b.x<FW*0.25) return true;              // carrying it into the box (25% of the pitch from goal)
  let oppBetween=0;                                         // opponents between the ball and their goal
  for(const q of onField()){
    if(q.team===p.team||q.role==='GK') continue;
    if((q.x-b.x)*dir>0) oppBetween++;
  }
  if(oppBetween<=2) return true;                           // their line is broken: counter-attack
  return false;
}
function carrierAI(p,dt){
  const b=G.ball, bl=p.team==='B';
  const gx=bl?FW:0, dir=bl?1:-1;
  const buffed=p.buffUntil>absT;
  const hold=bl&&G.tactic.timekill;
  // desired dribble direction: toward goal, avoiding the keeper/defenders ahead, away from touchlines
  let gdx=gx-p.x, gdy=FH/2-p.y; const gl=Math.hypot(gdx,gdy)||1; let dirx=gdx/gl, diry=gdy/gl;
  if(b.y<8) diry+=(8-b.y)*0.22; else if(b.y>FH-8) diry-=(b.y-(FH-8))*0.22;
  if(b.x<5&&bl) dirx+=0.5; if(b.x>FW-5&&!bl) dirx-=0.5;
  { const l=Math.hypot(dirx,diry)||1; dirx/=l; diry/=l; }
  const opp=nearestOpp(p);
  if(opp.x>-50){
    const ox=opp.x-p.x, oy=opp.y-p.y; const ahead=ox*dirx+oy*diry;
    if(ahead>0&&ahead<8){
      const side=(-ox*diry+oy*dirx); // opponent's lateral side
      const sgn=(side>0?-1:1)*0.55;
      const px2=-diry, py2=dirx;
      dirx+=px2*sgn; diry+=py2*sgn;
      const l=Math.hypot(dirx,diry)||1; dirx/=l; diry/=l;
    }
  }
  // 감독의 드리블 지시: 골 방향 부채꼴(±60°)을 훑어 가장 비어있는 레인을 골라 전력 돌파 + 순간 속도 1.4배
  const dribbleCmd=!!(p.urgentCmd&&p.urgentCmd.kind==='dribble'&&p.urgentCmd.until>absT);
  if(dribbleCmd){
    const ga=Math.atan2(FH/2-p.y,gx-p.x);
    let bestS=-1e9,bestA=ga;
    for(const off of [-1.05,-0.7,-0.45,-0.2,0,0.2,0.45,0.7,1.05]){
      const a=ga+off, dx=Math.cos(a), dy=Math.sin(a);
      let lane=99;
      for(const q of onField()){
        if(q.team===p.team||q===p) continue;
        const rx=q.x-p.x, ry=q.y-p.y, fwd=rx*dx+ry*dy;
        if(fwd<0||fwd>24) continue;
        const lat=Math.abs(rx*(-dy)+ry*dx)+fwd*0.22; // 측면 이격이 클수록 빈 레인, 전방 근접은 감점
        if(lat<lane) lane=lat;
      }
      let sc=lane-Math.abs(off)*6.5;                 // 골 정면에 가까울수록 가산
      if(p.y+dy*18<4||p.y+dy*18>FH-4) sc-=8;         // 터치라인 밖으로 나가는 방향은 회피
      if(sc>bestS){ bestS=sc; bestA=a; }
    }
    dirx=Math.cos(bestA); diry=Math.sin(bestA);
  }
  const no=opp; const oppD=Math.hypot(no.x-p.x,no.y-p.y);
  const bdx=b.x-p.x, bdy=b.y-p.y; const bd=Math.hypot(bdx,bdy)||1;
  const ahead=bdx*dirx+bdy*diry;
  // movement mode: walk the ball to save legs when there is time and space; sprint only when it matters
  const sprint=dribbleSprint(p,oppD)||dribbleCmd;
  p.sprint=sprint; p.sprintCtx=sprint?'dribble':'walk';
  let eff=1.03;
  if(hold){ eff=0.95; }
  const sp=speedOf(p)*eff*(sprint?1:WALK_MUL)*(dribbleCmd?2:1);
  if(bd<1.3||ahead>0.3){
    // ball at the feet or ahead: dribble toward the goal (impulses on the ball)
    steer(p, dirx*sp*(bd>5?1.12:1), diry*sp*(bd>5?1.12:1));
    carrierTouch(p,{x:dirx,y:diry});
  } else {
    // ball behind / beside: circle around to the back of the ball first, then drive it goal-ward
    const lat=bdx*(-diry)+bdy*dirx; // lateral side of the ball
    const sgn=lat>0?1:-1;
    const tx=clamp(b.x-dirx*(R_PLAYER+R_BALL+1.0)+(-diry)*sgn*2.2,2,FW-2);
    const ty=clamp(b.y-diry*(R_PLAYER+R_BALL+1.0)+(dirx)*sgn*2.2,2,FH-2);
    const dx=tx-p.x, dy=ty-p.y, dl=Math.hypot(dx,dy)||1;
    steer(p, dx/dl*sp, dy/dl*sp);
    if(bd<CONTROL_R&&ahead>-0.2) carrierTouch(p,{x:dirx,y:diry});
  }
  p.runDir={x:dirx,y:diry};
  // ---- decisions: read the picture (shot quality, open passing lanes, box runners), not a coin flip ----
  p.decideT=(p.decideT||0)+dt;
  if(p.urgentCmd&&p.urgentCmd.until<=absT) p.urgentCmd=null; // 만료 정리
  const bdC=Math.hypot(b.x-p.x,b.y-p.y);
  // 감독의 패스/슛 지시: 판단 간격(0.42s)을 기다리지 않고 공이 발끝에 닿은 다음 프레임에 바로 실행
  if(p.urgentCmd&&bdC<=CONTROL_R){
    if(p.urgentCmd.kind==='pass'){
      const topU=evalPassOptions(p,{})[0];
      if(topU){ p.urgentCmd=null; p.decideT=0; doPass(p,topU.mate,{through:topU.through}); return; }
    } else if(p.urgentCmd.kind==='shoot'){
      const evU=shotEval(p);
      if(evU.dGoal<58&&evU.quality>0.05){ p.urgentCmd=null; p.decideT=0; doShoot(p); return; }
    }
  }
  // 감독의 드리블 지시: 유효 시간 동안 패스·슛·크로스를 억제하고 계속 볼을 운반한다
  if(p.urgentCmd&&p.urgentCmd.kind==='dribble'&&p.urgentCmd.until>absT) return;
  // tired legs: a gassed carrier looks to release the ball sooner and less often goes it alone
  const stLow=p.exhausted?1:clamp((40-p.st)/28,0,1); // 0 at st>=40 → 1 at st<=12
  const gap=((bl&&G.tactic.onetouch)?0.28:0.42)*(1-0.45*stLow);
  if(p.decideT<gap&&!p.cmdNow) return; // 명령 직후(cmdNow)는 판단 간격을 기다리지 않고 다음 프레임에 바로 판단
  p.cmdNow=false;
  p.decideT=0;
  // 공이 발끝 닿는 거리(CONTROL_R) 밖에 있으면 패스·슛하지 않고 먼저 다가간다
  if(bdC>CONTROL_R) return;
  const ev=shotEval(p);
  const dGoal=ev.dGoal;
  const pressured=oppD<8.5;
  const closePress=oppD<5.5;

  // --- shot value: distance + goal angle + lane blockers, personality & coach buff ---
  let pShoot=0;
  if(dGoal<55&&ev.quality>0.12){
    pShoot=clamp((ev.quality-0.12)*1.45,0,0.95);
    if(dGoal>46) pShoot*=0.65;
    if(effStat(p,'shoot')>=78) pShoot*=1.15; else if(effStat(p,'shoot')<60) pShoot*=0.8;
    if(p.per==='독불장군') pShoot*=1.45;
    else if(p.per==='투지형') pShoot*=1.12;
    else if(p.per==='모범생') pShoot*=0.94;
    else if(p.per==='유리멘탈'&&p.mental<65) pShoot*=0.82;
    if(buffed){
      if(p.buffKind==='슈팅') pShoot*=1.45;
      else if(p.buffKind==='칭찬') pShoot*=1.12;
      else if(p.buffKind==='질책'&&p.per==='유리멘탈') pShoot*=0.85;
    }
    if(bl&&G.tactic.onetouch) pShoot*=0.85;
    if(bl&&G.tactic.timekill) pShoot*=0.08;
    if(ev.blockers>0) pShoot*=0.5;        // a defender in the lane: still shoot if the look is good enough
    if(stLow>0) pShoot*=(1-0.5*stLow);    // low stamina: less willing to take it on alone
    if(dGoal<16&&ev.blockers===0) pShoot=Math.max(pShoot,0.82);
    pShoot=clamp(pShoot,0,0.97);
  }

  // --- pass value: open mates, through balls into space, pressure, personality & buff ---
  const allowBack=pressured||forwardBlocked(p)||(bl&&G.tactic.timekill);
  const passOpts=evalPassOptions(p,{allowBack});
  const top=passOpts[0]||null;
  let pPass=0;
  if(top){
    if(top.blocked===0) pPass+=0.2; else pPass-=0.15;
    if(top.through) pPass+=0.28;
    if(top.score>26) pPass+=0.3; else if(top.score>16) pPass+=0.14;
    if(pressured) pPass+=0.42;
    if(closePress) pPass+=0.28;
    if(bl&&G.tactic.onetouch) pPass+=0.55;
    if(bl&&G.tactic.timekill) pPass+=0.12;
    if(p.per==='모범생') pPass+=0.15;
    else if(p.per==='독불장군') pPass-=0.26;
    else if(p.per==='유리멘탈'&&p.mental<70) pPass+=0.16;
    if(buffed&&(p.buffKind==='지시'||p.buffKind==='패스'||p.buffKind==='칭찬')) pPass+=0.16;
    if(buffed&&p.buffKind==='슈팅') pPass-=0.14;
    if(stLow>0) pPass+=0.55*stLow;         // low stamina: pass first, dribble less
    if(top.fwd<=0) pPass*=0.55;            // a backward pass must be clearly better (no unjustified back pass)
    pPass=clamp(pPass,0,0.96);
  }

  // --- wide and deep: look for a cutback / cross to a runner in the box ---
  const wideDeep=!hold&&Math.abs(gx-b.x)<34&&(b.y<38||b.y>FH-38)&&Math.abs(b.y-FH/2)>27;
  const boxMate=wideDeep?bestBoxTarget(p):null;

  // 1) from the wide byline, feed the box runner first (cutback/cross beats a tight-angle shot)
  if(boxMate&&wideDeep&&(pShoot<0.62||ev.blockers>0||dGoal>11||Math.abs(b.y-FH/2)>38)){
    p.urgentCmd=null; doCross(p,boxMate); return;
  }
  // 1b) wide and deep but nobody in the box: don't dribble it out — launch a long ball toward a mate anyway
  if(wideDeep&&!boxMate){
    let mate=null,ms=-1e9;
    for(const m of onField()){
      if(m.team!==p.team||m===p||m.role==='GK') continue;
      const adv=bl?m.x:FW-m.x;
      const d=Math.hypot(m.x-b.x,m.y-b.y);
      const sc=adv*1.2-Math.abs(m.y-FH/2)*0.8-d*0.15+Math.min(14,nearestOppDistTo(m))*0.8;
      if(sc>ms){ms=sc;mate=m;}
    }
    if(mate){ p.urgentCmd=null; doPass(p,mate,{lob:true}); say(p,'길게 간다!',1.4); return; }
  }
  // 2) shoot when the look is genuinely on (clear lane/angle, or right in front of goal)
  if(pShoot>0.26&&pShoot>=pPass&&(pShoot>0.55||closePress||dGoal<17||ev.blockers===0)){
    p.urgentCmd=null; doShoot(p); return;
  }
  // 3) pass when a mate (or the space ahead of him) is the better option (tired carriers accept a thinner edge)
  if(top&&pPass>0.3&&(pPass>=pShoot-0.05-0.35*stLow||closePress||(bl&&G.tactic.onetouch))){
    if(p.per==='독불장군'&&p.passIgnoreUsed===false&&!buffed&&!closePress){
      p.passIgnoreUsed=true; say(p,'내가 다 털고 갈게요',2);
    } else {
      p.urgentCmd=null; doPass(p,top.mate,{through:top.through});
      return;
    }
  }
  // 4) otherwise keep dribbling (steering above already evades the nearest defender)
}
function tackleAttempt(p,c){
  const b=G.ball;
  if(p.tackleCd>0||p.kickLock>0||b.z>1.0) return;
  const db=Math.hypot(p.x-b.x,p.y-b.y);
  if(db<=KICK_R){ // 발끝이 닿을 만큼 다가갔을 때만 태클·볼 임펄스
    p.tackleCd=0.5; p.kickAnim=0.14;
    p.vx+=(b.x-p.x)*1.1; p.vy+=(b.y-p.y)*1.1; // lunge in
    exertMax(p,0.25); // duel effort accumulates fatigue
    let chance=clamp((effStat(p,'def')*acc(p,1)-effStat(c,'spd')*0.25)/100,0.08,0.85); // 성격 보정 없음 — 투지형은 협동 압박·파울 성향 같은 플레이 스타일로만
    if(c.urgentCmd&&c.urgentCmd.until>absT) chance*=0.35; // 지시 집중: 음성 명령 실행 중엔 몸사려 공을 지킴 — 명령의 체감 효과
    if(Math.random()<chance){
      const dx=c.x-p.x, dy=c.y-p.y; const dl=Math.hypot(dx,dy)||1;
      b.vx=dx/dl*rnd(15,25)+rnd(-4,4); b.vy=dy/dl*rnd(15,25)+rnd(-6,6); b.vz=rnd(1.5,3.2);
      b.lastTouch=p; b.passTo=null; b.shot=false; b.gkMissed=null; b.stillT=0;
      c.kickLock=0.42; c.touchCd=0.32;
      say(p,pick(['가지마!','뺏는다!','여기 없다!']));
      sfx('tackle');
    } else if(Math.random()<0.10&&p.per==='투지형'){ foul(p,c); }
  }
}
/* ── 슬라이딩 태클: 스탠딩 태클이 닿지 않는 먼 거리(8~14)에서 70% 확률로 돌진 시도.
   성공하면 공을 강하게 걷어내지만, 빗맞거나 피해지면 잠시 쓰러져 전력 이탈.
   공격수는 30% 확률로 점프+공 띄우기로 피한다 ── */
function slideAttempt(p,c,anyRole){
  const b=G.ball;
  if(p.role!=='DF'&&!anyRole) return;         // 수비수만 (anyRole: 감독의 퀵바 태클 지시를 받은 선수)
  if(p.slideT>0||p.downT>0||p.slideCd>0||p.tackleCd>0||p.kickLock>0||b.z>1.2) return;
  const d=Math.hypot(c.x-p.x,c.y-p.y);
  if(d<8||d>14) return;                      // 충분히 멀 때만 — 가까우면 스탠딩 태클 영역
  if(Math.random()>=0.7){ p.slideCd=1.5; return; } // 시도 여부 70% — 실패해도 매 프레임 재시도하지 않게 쿨다운
  p.slideCd=5; p.slideT=0.55;
  const dx=b.x-p.x, dy=b.y-p.y; const dl=Math.hypot(dx,dy)||1;
  p.sdx=dx/dl; p.sdy=dy/dl;
  const SP=30;
  p.vx=p.sdx*SP; p.vy=p.sdy*SP;               // 돌진 속도 버스트
  exertMax(p,0.6);
  say(p,pick(['들어간다!','뺏는다!!','슬라이딩!']));
  sfx('tackle');
  // 공격수 회피 판정 30%: 점프 + 공 띄우기 (지시 집중 중엔 70%로 상승)
  const dodgeP=(c.urgentCmd&&c.urgentCmd.until>absT)?0.7:0.3;
  if(Math.random()<dodgeP){
    c.vz=JUMP_V*0.55; if(c.z<=0)c.z=0.01;
    b.vz=Math.max(b.vz,3.4); b.lastTouch=c;
    say(c,pick(['점프!','피한다!','호호!']));
  }
}
// 슬라이드 진행 프레임 처리 — true면 이번 프레임 AI 생략
function slideUpdate(p,dt){
  const b=G.ball;
  if(p.slideT>0){
    p.slideT-=dt;
    steer(p,0,0);                              // 조향 없음 — 던진 방향 그대로 몸이 미끄러짐 (속도는 통합 루프에서 유지)
    if(Math.hypot(p.x-b.x,p.y-b.y)<KICK_R*1.15&&b.z<0.9){
      // 성공: 공을 강하게 걷어냄
      b.vx=p.sdx*rnd(20,30)+rnd(-4,4); b.vy=p.sdy*rnd(20,30)+rnd(-5,5); b.vz=rnd(1,2.5);
      b.lastTouch=p; b.passTo=null; b.shot=false; b.gkMissed=null; b.stillT=0;
      if(G.ctrl&&G.ctrl.team!==p.team){ G.ctrl.kickLock=0.5; G.ctrl.touchCd=0.35; }
      say(p,pick(['가지마!','여기 없다!','뺏었다!']));
      sfx('tackle');
      p.slideT=0; p.downT=0.9;
    } else if(p.slideT<=0){
      // 빗맞음: 쓰러지며 전력 이탈 — 점프로 피하지 못한 캐리어와 충돌했으면 25% 파울
      const c=G.ctrl;
      if(c&&c.team!==p.team&&c.z<0.4&&Math.hypot(c.x-p.x,c.y-p.y)<2.6&&Math.random()<0.25) foul(p,c);
      p.slideT=0; p.downT=0.9;
    }
    return true;
  }
  if(p.downT>0){ p.downT-=dt; steer(p,0,0); return true; }
  return false;
}
/* ---- off-ball attacking support: open passing lanes, penetrating runs behind the line / into the box ---- */
function supportAI(p,dt){
  // recompute the off-ball target at ~4Hz; move toward the cached point every frame (no jitter)
  p.supT=(p.supT||0)-dt;
  if(p.supT>0&&p.supTX!=null){ moveTo(p,p.supTX,p.supTY,dt,0.88,wantsSprint(p,p.supSprint||G.ball.passTo===p),p.supPen?'run':'support'); return; }
  p.supT=0.22+Math.random()*0.06;
  const b=G.ball, bl=p.team==='B';
  const dir=bl?1:-1, gx=bl?FW:0;
  const base=targetPos(p);
  const hold=bl&&G.tactic.timekill;
  const widthT=bl?G.tactic.width:0, lineT=bl?G.tactic.line:0;
  const adv=bl?b.x:FW-b.x;                     // ball progress toward the opponent goal
  let tx=base.x, ty=base.y;
  if(!hold&&Math.abs(p.y-b.y)<58) tx+=dir*9; // existing attacking push (unless holding)

  // 1) penetrating run: FW/MF attack the open space behind the defensive line or into the box
  let penetrating=false;
  if(!hold&&!p.boxMode&&(p.role==='FW'||p.role==='MF')&&adv>FW*0.34){
    let lineAdv=null;                          // deepest outfield opponent, measured in attack progress
    for(const q of onField()){
      if(q.team===p.team||q.role==='GK') continue;
      const qa=bl?q.x:FW-q.x;
      if(lineAdv===null||qa>lineAdv) lineAdv=qa;
    }
    if(lineAdv!=null){
      const spaceBehind=FW-lineAdv;
      const need=lineT<0?34:(p.role==='MF'?27:23); // dropping the line: fewer, later runs
      if(spaceBehind>need&&(p.role==='FW'||adv>FW*0.425)){
        let runAdv=Math.min(FW-17,FW-clamp(spaceBehind*0.38,8,29))+lineT*4;
        if(lineT<0) runAdv-=6;
        if(runAdv>lineAdv+7){
          // scan the channels behind the line and pick the most open patch (wide/central by width tactic)
          const baseBias=FH/2+(base.y-FH/2)*0.8;
          const sideSign=slotYSign(p);
          const offs=widthT>0?[-27,-16,16,27,0]:widthT<0?[-8,0,8]:[-19,-10,0,10,19];
          let bestS=-1e9,bx=null,by=null;
          const rx=clamp(bl?runAdv:FW-runAdv,6,FW-6);
          for(const of of offs){
            const ry=clamp(baseBias+of*sideSign,p.role==='FW'?19:24,p.role==='FW'?FH-19:FH-24);
            const open=openSpaceAt(p,rx,ry);
            if(open<6) continue;
            const blk=laneBlockers(p,rx,ry,2.2);
            let crowd=0;
            for(const m of onField()){
              if(m===p||m.team!==p.team||m.role==='GK') continue;
              const dm=Math.hypot(m.x-rx,m.y-ry); if(dm<9) crowd+=(9-dm);
            }
            const s=open*1.8-blk*3.6-crowd*1.1-Math.abs(ry-ty)*0.09;
            if(s>bestS){bestS=s;bx=rx;by=ry;}
          }
          if(bx!=null&&bestS>-12){ tx=bx; ty=by; penetrating=true; }
        }
      }
    }
  }

  // 2) without a penetrating run: step off the defender's shadow to a lane that is actually open
  if(!penetrating){
    const span=p.role==='FW'?24:p.role==='MF'?22:12;
    let bestS=-1e9,bx=tx,by=ty;
    const dxs=p.role==='DF'?[0]:[-4,0,4];
    for(const f of [-1,-0.66,-0.33,0,0.33,0.66,1]){
      for(const dx of dxs){
        let cx=clamp(tx+dir*dx,5,FW-5);
        let cy=clamp(ty+f*span,8,FH-8);
        if(widthT<0) cy=clamp(cy,FH/2-(Math.abs(base.y-FH/2)+4),FH/2+(Math.abs(base.y-FH/2)+4));
        if(p.boxMode&&bl){ cx=clamp(cx,FW-40,FW-10); cy=clamp(cy,FH/2-24,FH/2+24); }
        if(lineT<0) cx=bl?Math.min(cx,base.x+4):Math.max(cx,base.x-4);
        const blk=laneBlockers(p,cx,cy,2.6);
        const open=Math.min(14,openSpaceAt(p,cx,cy));
        const forward=(cx-base.x)*dir;
        let crowd=0;
        for(const m of onField()){
          if(m===p||m.team!==p.team||m.role==='GK') continue;
          const dm=Math.hypot(m.x-cx,m.y-cy);
          if(dm<8) crowd+=8-dm;
        }
        const behindPen=(hold&&(cx-b.x)*dir>8)?-25:0;
        const s=-blk*15+open*1.5-Math.abs(f)*3.0-Math.abs(dx)*0.45+forward*0.1-crowd*0.9+behindPen;
        if(s>bestS){bestS=s;bx=cx;by=cy;}
      }
    }
    tx=bx; ty=by;
  }
  p.supTX=tx; p.supTY=ty; p.supPen=penetrating;
  // off-ball support walks to hold shape and recover; it sprints into a penetrating run only when the run is real:
  // not while the build-up is still deep, not into a covered pass lane, not into traffic, not when gassed (st<35)
  let runSprint=false;
  if(p.boxMode&&bl&&!hold) runSprint=true;   // coach ordered him into the box
  else if(penetrating&&p.st>=15&&adv>=FW*0.3) runSprint=true; // 침투 러닝은 기본적으로 전력 — 스태미나 관리는 감독의 몫
  p.supSprint=runSprint;
  moveTo(p,tx,ty,dt,0.88,wantsSprint(p,runSprint||G.ball.passTo===p),runSprint?'run':'support');
}
function mostDangerousOpp(p,bl){
  const ownX=bl?0:FW, ctrl=G.ctrl;
  let best=null,bs=-1e9;
  for(const q of onField()){
    if(q.team===p.team||q.role==='GK'||q===ctrl) continue;
    const ownDist=Math.abs(q.x-ownX);
    if(ownDist>FW*0.45) continue;
    const open=Math.min(14,nearestOppDistTo(q));
    let s=-ownDist*0.76+(1-Math.abs(q.y-FH/2)/(FH/2))*15+open*0.45-Math.abs(q.y-p.y)*0.21;
    if(s>bs){bs=s;best=q;}
  }
  return best;
}
/* ================= defensive read: path-prediction intercept & two-man squeeze ================= */
function markTargetOf(p){
  if(p.markId==null) return null;
  const m=all().find(q=>q.num===p.markId&&q.team!==p.team&&q.on!==false);
  return m||null;
}
// Time for defender q (speed vd) to meet a carrier at c moving with velocity (vx,vy): solve |c + v·t − q| = vd·t.
// The lead therefore grows with the carrier's speed and with the distance between them.
function interceptTimeFor(q,c,vx,vy,vd){
  const rx=c.x-q.x, ry=c.y-q.y;
  const v2=vx*vx+vy*vy, vd2=vd*vd;
  const a=v2-vd2, bq=2*(rx*vx+ry*vy), cq=rx*rx+ry*ry;
  const d0=Math.sqrt(cq);
  let t=d0/Math.max(1,vd);
  if(a<-0.05){
    const disc=bq*bq-4*a*cq;
    if(disc>=0){
      const sq=Math.sqrt(disc);
      const cand=[(-bq-sq)/(2*a),(-bq+sq)/(2*a)].filter(x=>x>0).sort((x,y)=>x-y);
      if(cand.length) t=cand[0];
    }
  } else {
    t=d0/Math.max(1,vd)+0.16*(1+Math.min(1,d0/30)); // carrier as fast or faster: lead the sprint a little further
  }
  return clamp(t,0.08,1.15);
}
// Where the defender should meet the carrier: on the predicted path, always on our goal side of him (never behind).
function interceptPointFor(q,c,ctrl,g,threat){
  const vd=Math.max(1,speedOf(q));
  const spd=Math.hypot(ctrl.vx,ctrl.vy);
  let lead=interceptTimeFor(q,c,ctrl.vx,ctrl.vy,vd);
  if(!threat) lead=Math.min(lead,0.5);
  let px=c.x+ctrl.vx*lead, py=c.y+ctrl.vy*lead;
  const along=(px-c.x)*g.x+(py-c.y)*g.y;
  const minAlong=1.6+clamp(spd,0,16)*0.18; // slow/standing carrier 1.6m ahead (close enough to tackle), running carrier wider
  if(along<minAlong){ px+=g.x*(minAlong-along); py+=g.y*(minAlong-along); }
  return {x:clamp(px,2,FW-2), y:clamp(py,2,FH-2), lead};
}
// One shared read per team per frame: who presses the path, who squeezes the goal-side angle beside him.
function computeDefensePlan(team){
  const b=G.ball, ctrl=G.ctrl, bl=team==='B', ownX=bl?0:FW;
  const pressTac=bl&&G.tactic.press>0;
  const oppHasBall=!!(ctrl&&ctrl.team!==team);
  const ballOwnDist=Math.abs(ownX-b.x);
  const dangerZone=ballOwnDist<DEF_THIRD;  // ball inside our defensive third / around our box
  const pressZone=ballOwnDist<PRESS_ZONE;  // our half plus a little: the squeeze starts as the attack enters our half
  const cand=onField().filter(q=>q.team===team&&q.role!=='GK'&&!markTargetOf(q));
  const plan={t:absT,team,oppHasBall,ctrl,ownX,pressTac,ballOwnDist,dangerZone,pressZone,threat:false,primary:null,secondary:null};
  if(!oppHasBall){
    cand.sort((a,c)=>Math.hypot(a.x-b.x,a.y-b.y)-Math.hypot(c.x-b.x,c.y-b.y));
    plan.primary=cand[0]||null;
    plan.secondary=(pressTac||(plan.primary&&plan.primary.per==='투지형'))?(cand[1]||null):null;
    return plan;
  }
  const c={x:ctrl.x,y:ctrl.y};
  const gx=ownX-c.x, gy=FH/2-c.y, gl=Math.hypot(gx,gy)||1;
  const g={x:gx/gl,y:gy/gl}, perp={x:-g.y,y:g.x};
  const spd=Math.hypot(ctrl.vx,ctrl.vy);
  const closing=ctrl.vx*g.x+ctrl.vy*g.y;   // how fast the carrier is gaining ground toward our goal
  const incoming=spd>4.5&&closing>1.5;
  const threat=(pressZone&&(incoming||closing>2.0||dangerZone))||(pressTac&&ballOwnDist<FW*0.75);
  // score every available defender by how well he can cut the predicted path from the goal side
  const scored=[];
  for(const q of cand){
    const IP=interceptPointFor(q,c,ctrl,g,threat);
    const goalSide=(q.x-c.x)*g.x+(q.y-c.y)*g.y; // >0: q is already closer to our goal than the carrier
    const dC=Math.hypot(q.x-c.x,q.y-c.y);
    let sc=Math.hypot(IP.x-q.x,IP.y-q.y)+dC*0.25;
    if(goalSide<0) sc+=(-goalSide)*1.8+6;       // a defender behind the carrier is never the first presser
    scored.push({q,IP,goalSide,sc});
  }
  scored.sort((a,b)=>a.sc-b.sc);
  if(!scored.length) return plan;
  const first=scored[0];
  plan.threat=threat; plan.spd=spd; plan.closing=closing; plan.g=g; plan.perp=perp;
  plan.primary=first.q; plan.primaryIP=first.IP;
  if(!threat) return plan;
  // 2nd defender: goal-side cover on the side opposite the 1st presser, sealing the inside/cut-back lane
  // (and joining a double-team press once he is already close).
  const along1=(first.IP.x-c.x)*g.x+(first.IP.y-c.y)*g.y;
  const lat1=(first.IP.x-c.x)*perp.x+(first.IP.y-c.y)*perp.y;
  let side;
  if(Math.abs(lat1)<1.2){ // presser is square in front: cover the side toward the middle (inside)
    const inside=perp.y*(FH/2-c.y);
    side=Math.abs(inside)>0.01?Math.sign(inside):1;
  } else side=-Math.sign(lat1);
  const coverAlong=clamp(Math.max(along1+2.6,7.5),7.5,17);
  const width=clamp(3.8+coverAlong*0.18,3.8,6.4);
  const cover={x:clamp(c.x+g.x*coverAlong+perp.x*side*width,2,FW-2), y:clamp(c.y+g.y*coverAlong+perp.y*side*width,2,FH-2)};
  let second=null,bs=1e9;
  for(let i=1;i<scored.length;i++){
    const q=scored[i].q;
    let sc2=Math.hypot(cover.x-q.x,cover.y-q.y);
    if(scored[i].goalSide<0) sc2+=(-scored[i].goalSide)*1.8+6;
    if(sc2<bs){bs=sc2;second=q;}
  }
  if(second){
    const d2c=Math.hypot(second.x-c.x,second.y-c.y);
    const doublePress=d2c<9.5||(pressTac&&d2c<13);
    const doubleIP={x:clamp(first.IP.x+g.x*1.5+perp.x*side*2.6,2,FW-2), y:clamp(first.IP.y+g.y*1.5+perp.y*side*2.6,2,FH-2)};
    plan.secondary=second; plan.cover=cover; plan.doublePress=doublePress; plan.doubleIP=doubleIP;
  }
  return plan;
}
function defensePlanFor(team){
  if(!G._defPlan||G._defPlan.t!==absT) G._defPlan={t:absT};
  if(!G._defPlan[team]) G._defPlan[team]=computeDefensePlan(team);
  return G._defPlan[team];
}
/* ── 퀵바 [태클] 지시: 공 주변 3명(버프 kind '태클')이 상대 캐리어에게 곧장 달려들어 스탠딩·슬라이딩 태클 시도 ── */
function tackleHuntAI(p,dt){
  const c=G.ctrl; if(!c||c.team===p.team){ defendAI(p,dt); return; } // 양 팀 공용 — 상대 캐리어에게 달려든다
  const tx=clamp(c.x+c.vx*0.14,2,FW-2), ty=clamp(c.y+c.vy*0.14,2,FH-2);
  moveTo(p,tx,ty,dt,1,wantsSprint(p,true),'chase');
  tackleAttempt(p,c);
  slideAttempt(p,c,true);
  if(p.tackleCd<=0&&p.slideT<=0&&p.downT<=0&&Math.hypot(p.x-c.x,p.y-c.y)<KICK_R+1.5&&p.bubbleT<=0) say(p,pick(['뺏는다!','여기다!','태클!']),0.9);
}
function defendAI(p,dt){
  const b=G.ball, ctrl=G.ctrl, bl=p.team==='B';
  const atkDir=bl?1:-1;
  const ownX=bl?0:FW;
  // 지연 수비: 전역 지연 전술(감독 명령) 또는 지연 지시 버프를 받은 선수
  const delayTactic=bl&&(G.tactic.delay||(p.buffUntil>absT&&p.buffKind==='수비'));
  if(p.markId!=null){
    const m=markTargetOf(p);
    if(m){
      const dx=ownX-m.x, dy=FH/2-m.y; const dl=Math.hypot(dx,dy)||1;
      const stand=delayTactic?5.2:4.4;
      // 뒤에 공간이 없으면(공격수가 이미 골라인 근처) 물러나지 않고 타이트하게 붙는다
      const depthLeft=Math.max(0.4,(Math.abs(ownX-m.x)-1.5)*0.75);
      const standEff=Math.min(stand,depthLeft);
      const mtx=m.x+dx/dl*standEff, mty=m.y+dy/dl*standEff;
      const dMark=Math.hypot(mtx-p.x,mty-p.y);
      const markDanger=Math.abs(ownX-m.x)<DEF_THIRD;
      moveTo(p, mtx, mty, dt, delayTactic?0.92:1, wantsSprint(p,!delayTactic&&dMark>5&&(markDanger||(bl&&G.tactic.press>0))), 'chase');
      if(ctrl===m&&!delayTactic){ tackleAttempt(p,m); slideAttempt(p,m); }
      return;
    }
  }
  let ix=b.x+b.vx*0.26, iy=b.y+b.vy*0.26;
  if(b.z>0.5||b.vz>1){ // aim for the landing spot of a lofted ball
    const tLand=(b.vz+Math.sqrt(Math.max(0,b.vz*b.vz+2*G_BALL*b.z)))/G_BALL;
    ix=b.x+b.vx*tLand; iy=b.y+b.vy*tLand;
  }
  ix=clamp(ix,2,FW-2); iy=clamp(iy,2,FH-2);
  const plan=defensePlanFor(p.team);
  const oppHasBall=plan.oppHasBall;
  const pressTac=plan.pressTac;
  const ballOwnDist=plan.ballOwnDist;
  const dangerZone=plan.dangerZone;
  const dToBall=Math.hypot(b.x-p.x,b.y-p.y);
  const isPrimary=plan.primary===p;
  const isSecondary=plan.secondary===p;
  let tx,ty,eff=1,wantSprint=false,sctx='run',chaseLoose=false;
  if(isPrimary&&oppHasBall){
    if(delayTactic){
      // don't dive in: jockey 3.5~4.5m in front of the carrier on the goal side, shading his path
      const g=plan.g;
      const stand=clamp(4.0+slotYSign(p)*0.22,3.5,4.5);
      tx=clamp(ctrl.x+g.x*stand+ctrl.vx*0.10,2,FW-2);
      ty=clamp(ctrl.y+g.y*stand+ctrl.vy*0.10,2,FH-2);
      eff=0.9;
    } else {
      // cut the predicted path: meet the carrier where he is going, on our goal side
      tx=plan.primaryIP.x; ty=plan.primaryIP.y;
    }
    // react as soon as an attacker is running at us in our half — not only once the ball reaches the box
    wantSprint=!delayTactic&&(dangerZone||dToBall<13||pressTac||
      (plan.threat&&dToBall<30&&(plan.closing>1.6||plan.spd>4.5)));
    sctx=(pressTac&&oppHasBall)?'press':'chase';
  } else if(isSecondary&&oppHasBall){
    if(delayTactic){
      tx=plan.cover.x; ty=plan.cover.y; eff=0.9;
    } else {
      // 2nd defender: squeeze the goal-side angle beside the presser, join the double-team once close
      const t2=plan.doublePress?plan.doubleIP:plan.cover;
      tx=t2.x; ty=t2.y; eff=1;
      const dT=Math.hypot(tx-p.x,ty-p.y);
      wantSprint=(plan.doublePress||dangerZone||pressTac||plan.closing>1.6||plan.spd>4.5)&&dT>4;
      sctx=plan.doublePress?'press':'recovery';
    }
  } else if(isPrimary&&!oppHasBall){
    tx=ix; ty=iy;
    wantSprint=dToBall<14||dangerZone;
    sctx='chase';
  } else if(isSecondary&&!oppHasBall){
    // 루즈볼 이중 추격 방지: 2차는 같은 점이 아니라 공의 골사이드 커버 위치로
    tx=clamp(ix-atkDir*5,2,FW-2); ty=clamp(iy+(FH/2-iy)*0.3+slotYSign(p)*2.5,2,FH-2); eff=0.95;
    wantSprint=dToBall<14||dangerZone;
    sctx='chase';
  } else {
    // ---- off-ball defenders: compact goal-side block, cutting the dangerous passing lane ----
    // 역습 아울렛: FW는 수비 상황에서도 하프라인 부근 전방에 남는다 (빠른 역습의 출발점) — 위기 귀환 없음
    const outlet=p.role==='FW'&&oppHasBall;
    const tp=targetPos(p);
    tx=tp.x; ty=tp.y; eff=0.88;
    if(outlet){ const floor=bl?FW/2-8:FW/2+8; tx=bl?Math.max(tx,floor):Math.min(tx,floor); } // 아웃렛은 하프라인 뒤로 안 내려감
    const wT=bl?G.tactic.width:0;
    // 압축은 위기 때만 — 평소엔 포메이션 폭을 유지해 뭉침을 막는다
    const compact=dangerZone?(wT<0?0.66:wT>0?0.84:0.76):(wT<0?0.78:wT>0?1.0:0.9);
    ty=FH/2+(ty-FH/2)*compact+(b.y-FH/2)*0.1;
    // stay on the goal side of the ball (never ahead of it toward the opponent goal) while it is in open play
    if(ballOwnDist>14&&!outlet){
      const maxAdvX=b.x-atkDir*3;
      tx=bl?Math.min(tx,maxAdvX):Math.max(tx,maxAdvX);
    }
    if(oppHasBall){
      // drop toward our goal as the ball closes in (outlet forward stays up)
      const drop=outlet?0:clamp((FW*0.3-ballOwnDist)*0.29,0,7);
      tx-=atkDir*drop;
      // sit on the passing lane to the most dangerous open opponent, goal-side of him
      const markThreat=outlet?null:mostDangerousOpp(p,bl);
      if(markThreat){
        const btvx=markThreat.x-b.x, btvy=markThreat.y-b.y; const btl=Math.hypot(btvx,btvy)||1;
        const step=Math.min(5.5,btl*0.35);
        const laneX=markThreat.x-btvx/btl*step, laneY=markThreat.y-btvy/btl*step; // between ball and threat
        const gtx=ownX-markThreat.x, gty=FH/2-markThreat.y; const gtl=Math.hypot(gtx,gty)||1;
        const gsStep=Math.min(4.5,Math.max(1.1,(Math.abs(ownX-markThreat.x)-1.5)*0.7)); // 뒤에 공간 없으면 억지로 더 물러나지 않음
        const gsX=markThreat.x+gtx/gtl*gsStep, gsY=markThreat.y+gty/gtl*gsStep;  // goal-side of threat
        const cx=clamp(laneX*0.55+gsX*0.45,3,FW-3);
        const cy=clamp(laneY*0.55+gsY*0.45,4,FH-4);
        const blend=Math.abs(ownX-markThreat.x)<FW*0.15?0.62:0.5;
        tx=tx*(1-blend)+cx*blend;
        ty=ty*(1-blend)+cy*blend;
        // compact: stay connected to the block, don't chase a threat out of our shape
        const limX=18, limY=35;
        tx=clamp(tx,tp.x-limX,tp.x+limX); ty=clamp(ty,tp.y-limY,tp.y+limY);
      }
    } else if(!ctrl){
      if(Math.hypot(b.x-ownX,b.y-FH/2)<18&&Math.hypot(b.x-p.x,b.y-p.y)<12){ tx=b.x; ty=b.y; eff=1; chaseLoose=true; }
      else if(Math.abs(ownX-b.x)<13&&Math.abs(b.y-FH/2)<27&&Math.hypot(b.x-p.x,b.y-p.y)<10){ tx=b.x; ty=b.y; eff=1; chaseLoose=true; }
    }
    tx=clamp(tx,2,FW-2); ty=clamp(ty,2,FH-2);
    // off-ball defenders walk inside the block to hold shape; a danger-zone recovery run back into position
    // (or a reachable loose ball) is a sprint — and when an attacker is driving into our half they run back too
    const dTarget=Math.hypot(tx-p.x,ty-p.y);
    if(oppHasBall&&!delayTactic&&dTarget>7&&(dangerZone||pressTac||(plan.threat&&dTarget>5))){ wantSprint=true; sctx='recovery'; }
    else if(chaseLoose&&dTarget>4){ wantSprint=true; sctx='chase'; }
  }
  if(oppHasBall&&!delayTactic){ tackleAttempt(p,ctrl); if(ctrl) slideAttempt(p,ctrl); }
  moveTo(p,tx,ty,dt,eff,wantsSprint(p,wantSprint),sctx);
}
function gkAI(p,dt){
  const b=G.ball, bl=p.team==='B', ownX=bl?0:FW, dir=bl?1:-1;
  const ownBall=!!(G.ctrl&&G.ctrl.team===p.team);
  const oppBall=!ownBall&&!!(G.ctrl&&G.ctrl.team!==p.team);
  const toward=(bl&&b.vx<-3)||(!bl&&b.vx>3);
  const shotAtMe=!!(b.shot&&b.shooter&&b.shooter.team!==p.team&&toward&&Math.abs(b.vx)>8);
  const dGoal=Math.hypot(b.x-ownX,b.y-FH/2);
  let tx=ownX+dir*6.5, ty=clamp(FH/2+(b.y-FH/2)*0.42,FH/2-19,FH/2+19), eff=1.0, gkWant=false;
  if(shotAtMe){
    // reaction delay: the keeper only starts moving to the predicted crossing after ~0.1s
    if(!p.rxSeen){ p.rxSeen=true; p.rxT=0; }
    p.rxT+=dt;
    if(p.rxT>0.10){
      const tc=(ownX-b.x)/b.vx;
      if(tc>0&&tc<1.0){
        ty=clamp(b.y+b.vy*tc,GOAL_Y1-2,GOAL_Y2+2);
        tx=ownX+dir*(Math.abs(b.x-ownX)<13?3.4:6);
        eff=1.05; gkWant=true;
      }
    }
  } else {
    p.rxSeen=false; p.rxT=0;
    // opponent in shooting range: come out along the goal-centre ↔ ball bisector to narrow the angle
    const threat=dGoal<50&&!ownBall&&(oppBall||dGoal<32);
    if(threat&&!G.setPiece){
      const vx=b.x-ownX, vy=b.y-FH/2; const vl=Math.hypot(vx,vy)||1;
      const out=clamp(6+(dGoal-15)*0.085,6,11);
      const step=Math.min(out,Math.max(0,vl-3));
      tx=ownX+vx/vl*step;
      ty=clamp(FH/2+vy/vl*step,GOAL_Y1-5,GOAL_Y2+5);
      eff=1.0;
    } else if(!G.ctrl&&!b.shot&&dGoal<23&&b.z<2.0&&Math.hypot(b.x-p.x,b.y-p.y)<14&&!G.setPiece){
      // loose ball in the six-yard area: come and claim it
      tx=bl?clamp(b.x-2.2,4,22):clamp(b.x+2.2,FW-22,FW-4); ty=clamp(b.y,46,90); eff=1.25; gkWant=true;
    } else if(ownBall){
      // push up as a safe outlet while we have the ball
      tx=ownX+dir*clamp(8+Math.abs(G.ctrl.x-ownX)*0.055,7,14);
      ty=clamp(FH/2+(b.y-FH/2)*0.35,52,84);
    }
  }
  moveTo(p,tx,ty,dt,eff,wantsSprint(p,gkWant),gkWant?'gk':'walk');
}
function tryJump(p){
  if(p.z>0||p.jumpCd>0) return;
  const b=G.ball;
  if(b.z<1.1&&b.vz<=0.5) return;
  const rx=b.x-p.x, ry=b.y-p.y; const rvx=b.vx-p.vx, rvy=b.vy-p.vy;
  const rv2=rvx*rvx+rvy*rvy; if(rv2<1) return;
  const tca=-(rx*rvx+ry*rvy)/rv2;
  if(tca<0||tca>0.34) return;
  const cx=rx+rvx*tca, cy=ry+rvy*tca;
  if(Math.hypot(cx,cy)>HEAD_REACH+0.25) return;
  const pz=b.z+b.vz*tca-0.5*G_BALL*tca*tca;
  if(pz<1.5||pz>H_PLAYER+JUMP_APEX+0.55) return;
  p.vz=JUMP_V; p.jumpCd=0.9; p.z=0.001; exertMax(p,0.15);
}
// keeper outlet: only a genuinely open mate is worth a short roll out; a marked defender near the box is a trap
function gkBestOutlet(p){
  const b=G.ball, bl=p.team==='B', ownX=bl?0:FW;
  const dir=bl?1:-1;
  let best=null;
  for(const m of onField()){
    if(m.team!==p.team||m.role==='GK') continue;
    const d=Math.hypot(m.x-b.x,m.y-b.y); if(d<7.5||d>69) continue;
    const open=Math.min(18,nearestOppDistTo(m));
    const blocked=laneBlockers(p,m.x,m.y,2.8);
    const fwd=(m.x-b.x)*dir;
    const nearOwnBox=Math.abs(m.x-ownX)<27;
    let s=open*2.1-blocked*24-d*0.11+fwd*0.3;
    if(nearOwnBox&&open<7.5) s-=40;       // a marked mate right in front of the box is a trap
    if(open<5.5) s-=25;
    if(blocked>0) s-=15;
    if(!best||s>best.score) best={mate:m,score:s,open,blocked,d};
  }
  return best;
}
function distributeGK(p){
  G.gkHold=null;
  const b=G.ball, bl=p.team==='B';
  const dir=bl?1:-1;
  const out=gkBestOutlet(p);
  const safe=out&&out.blocked===0&&out.open>=7&&out.d<=53&&out.score>-6;
  if(safe){
    doPass(p,out.mate,{lob:out.d>23});
    say(p,'여기!',1.2);
  } else {
    // under pressure or no safe short option: clear it long, toward the less crowded flank
    let bestT=null,bs=-1e9;
    for(const cand of [{x:clamp(b.x+dir*55,19,FW-19),y:33},{x:clamp(b.x+dir*55,19,FW-19),y:FH-33},{x:clamp(b.x+dir*48,19,FW-19),y:FH/2}]){
      let crowd=0,mates=0;
      for(const q of onField()){
        const dl=Math.hypot(q.x-cand.x,q.y-cand.y);
        if(dl<16){ if(q.team!==p.team&&q.role!=='GK') crowd++; else if(q.team===p.team&&q.role!=='GK') mates++; }
      }
      const sc=-crowd*3+mates*2;
      if(sc>bs){bs=sc;bestT=cand;}
    }
    const tx=bestT?bestT.x:clamp(b.x+dir*55,19,FW-19);
    const ty=bestT?clamp(bestT.y+rnd(-8,8),14,FH-14):clamp(FH/2+rnd(-24,24),16,FH-16);
    lobPassTo(tx,ty,p,rnd(12.5,14.5));
    say(p,pick(['길게!','올린다!']),1.2);
  }
  p.kickLock=0.4; p.touchCd=0.3; p.kickAnim=0.14;
}

/* ================= player physics ================= */
function resolvePlayerCollisions(){
  const ps=onField();
  const minD=2*R_PLAYER;
  for(let i=0;i<ps.length;i++){
    const a=ps[i];
    for(let j=i+1;j<ps.length;j++){
      const c=ps[j];
      let dx=c.x-a.x, dy=c.y-a.y; let d=Math.hypot(dx,dy);
      if(d>=minD) continue;
      if(d<1e-4){ dx=rnd(-1,1); dy=rnd(-1,1); d=Math.hypot(dx,dy)||1; }
      const nx=dx/d, ny=dy/d;
      const overlap=minD-d;
      const ma=massOf(a), mb=massOf(c);
      const corr=overlap*0.7;
      a.x-=nx*corr*(mb/(ma+mb)); a.y-=ny*corr*(mb/(ma+mb));
      c.x+=nx*corr*(ma/(ma+mb)); c.y+=ny*corr*(ma/(ma+mb));
      const rvx=c.vx-a.vx, rvy=c.vy-a.vy; const vn=rvx*nx+rvy*ny;
      if(vn<0){
        const e=0.25;
        const jimp=-(1+e)*vn/(1/ma+1/mb);
        a.vx-=jimp/ma*nx; a.vy-=jimp/ma*ny;
        c.vx+=jimp/mb*nx; c.vy+=jimp/mb*ny;
      }
    }
  }
}

/* ================= main update ================= */
function update(dt){
  absT+=dt;
  if(G.bannerT>0){G.bannerT-=dt; if(G.bannerT<=0){G.banner='';G.bannerT=0;}}
  if(G.cooldown>0)G.cooldown-=dt;
  if(G.phase!=='play'&&G.phase!=='golden')return;
  if(G.freeze>0){
    G.freeze-=dt;
    if(G.goalNet) stepBallNet(dt);
    if(G.freeze<=0&&G.goalNet){
      const conceding=G.goalNet.team==='B'?'R':'B';
      G.goalNet=null;
      if(G.phase==='play'||G.phase==='golden') resetKickoff(conceding);
    }
    return;
  }
  // clock
  const limit=G.phase==='golden'?G.GOLDEN:G.HALF;
  G.t+=dt;
  if(G.t>=limit){ endPeriod(); return; }
  const b=G.ball;

  for(const p of onField()){
    if(p.bubbleT>0){p.bubbleT-=dt; if(p.bubbleT<=0)p.bubble=null;}
    if(p.tackleCd>0)p.tackleCd-=dt;
    if(p.slideCd>0)p.slideCd-=dt;
    if(p.touchCd>0)p.touchCd-=dt;
    if(p.kickLock>0)p.kickLock-=dt;
    if(p.headCd>0)p.headCd-=dt;
    if(p.jumpCd>0)p.jumpCd-=dt;
    if(p.kickAnim>0)p.kickAnim-=dt;
    if(p.urgentCmd&&p.urgentCmd.until<=absT)p.urgentCmd=null; // 명령 만료 정리
    if(p.cmdNow&&p.buffUntil<=absT)p.cmdNow=false; // 명령 버프와 같은 시간에 즉시판단 플래그도 만료
  }
  // movement mode reset + stamina hysteresis: out of gas at ST_LOW → forced walk until recovered to ST_HIGH
  for(const p of onField()){
    if(p.st<=ST_LOW) p.exhausted=true; else if(p.st>=ST_HIGH) p.exhausted=false;
    p.sprint=false; p.sprintCtx='idle';
  }
  // keeper holding the ball (hands, not owner): pinned to the keeper, released within 0.9s
  if(G.gkHold){
    const h=G.gkHold, p=h.gk;
    if(p.on===false||p.role!=='GK'){ G.gkHold=null; }
    else{
      h.t+=dt;
      b.x=p.x+(p.team==='B'?1.0:-1.0); b.y=p.y; b.z=1.4; b.vx=0; b.vy=0; b.vz=0; b.lastTouch=p;
      moveTo(p, p.team==='B'?clamp(p.x,7,19):clamp(p.x,FW-19,FW-7), clamp(FH/2+(p.y-FH/2)*0.3,FH/2-19,FH/2+19), dt, 0.6);
      if(h.t>0.9) distributeGK(p);
    }
  }
  // set piece countdown → taker plays the ball
  if(G.setPiece&&!G.gkHold){
    const sp=G.setPiece; sp.t-=dt;
    if(sp.type==='kickin'&&sp.taker){
      // 드로인: 카운트 동안 공은 던지는 선수 머리 위에 들려 있고, 상대는 계속 최소 거리 밖으로 밀려남 — 붙으면 연쇄 드로인
      b.x=sp.taker.x; b.y=sp.taker.y; b.z=2.1; b.vx=0; b.vy=0; b.vz=0; b.lastTouch=sp.taker;
      const MIN_D=11;
      for(const op of onField()){
        if(op.role==='GK'||op===sp.taker||op.team===sp.team) continue;
        const ox=op.x-sp.spot.x, oy=op.y-sp.spot.y; const od=Math.hypot(ox,oy);
        if(od<MIN_D){
          const ol=od||0.01;
          op.x=clamp(sp.spot.x+ox/ol*MIN_D,1.6,FW-1.6); op.y=clamp(sp.spot.y+oy/ol*MIN_D,1.6,FH-1.6);
          op.vx=0; op.vy=0;
        }
      }
    }
    if(sp.t<=0){ G.setPiece=null; executeSetPiece(sp); }
  }
  // possession stat (derived from control / last touch)
  const possTeam=G.ctrl?G.ctrl.team:(b.lastTouch?b.lastTouch.team:null);
  if(possTeam==='B')G.stats.posB+=dt; else if(possTeam==='R')G.stats.posR+=dt;

  const prevCtrl=G.ctrl;
  G.ctrl=computeCarrier();
  // 예약된 음성 지시 발동: 우리 팀이 공을 가지게 된 순간 캐리어에게 즉시 실행
  if(pendingVoice){
    if(absT>pendingVoice.until){ pendingVoice=null; toast('공을 못 잡아 지시 취소됨'); }
    else if(G.ctrl&&G.ctrl.team==='B'&&G.ctrl.on){
      const c=pendingVoice; pendingVoice=null;
      applyTargeted(G.ctrl,{wantPass:c.kind==='pass',wantShoot:c.kind==='shoot',wantDribble:c.kind==='dribble',tier:1,bonus:BUFF_TIER[1].bonus});
      toast('✔ '+G.ctrl.num+'번 '+(c.kind==='pass'?'패스':c.kind==='shoot'?'슛':'드리블')+' — 공 잡자마자 실행');
      sfx('confirm');
    }
  }
  if(G.ctrl) { if(G.ctrl.team==='B') G.powerB=Math.min(100,G.powerB+dt*100/5); else G.powerR=Math.min(100,G.powerR+dt*100/5); } // 필살기 게이지: 점유 중에만 충전 — 블루·레드 모두 5초 점유 = 100%
  if(prevCtrl&&prevCtrl!==G.ctrl){ prevCtrl.urgentCmd=null; prevCtrl.cmdNow=false; } // 소유가 바뀌면 이전 점유자의 대기 명령 정리
  // ---- 적 팀 감독 AI: 4~5초 뒤 첫 명령, 이후 8~11초마다 상황에 맞는 지휘(슛/패스/태클) + 버프
  if(!G.setPiece&&!G.gkHold){
    if(G.redCmdCd>0) G.redCmdCd-=dt;
    if(G.redCmdCd<=0) G.redCmdCd=redCoachCommand();
  }

  // ---- outfield AI: only sets desired velocities (dvx,dvy)
  for(const p of onField()){
    if(p.role==='GK') continue;
    if(G.freeMode&&p===G.freeP){ if(!slideUpdate(p,dt)) freeInput(p); continue; }
    if(slideUpdate(p,dt)) continue; // 슬라이딩 중·쓰러진 동안은 일반 AI 없음
    if(G.setPiece){
      if(p===G.setPiece.taker){ steer(p,0,0); continue; }
      const tp=setPieceTarget(p,G.setPiece);
      moveTo(p,tp.x,tp.y,dt,0.85);
      continue;
    }
    if(G.gkHold){ const tp=targetPos(p); moveTo(p,tp.x,tp.y,dt,0.8); continue; }
    if(G.ctrl===p){ carrierAI(p,dt); }
    else if(G.ctrl&&G.ctrl.team===p.team){ supportAI(p,dt); }
    else if(p.role!=='GK'&&p.buffUntil>absT&&p.buffKind==='태클'&&G.ctrl&&G.ctrl.team!==p.team){ tackleHuntAI(p,dt); } // 태클 지시를 받은 선수는 양 팀 모두 상대 캐리어에게 달려든다
    else { defendAI(p,dt); }
  }
  for(const p of onField()){
    if(p.role!=='GK') continue;
    if(G.gkHold&&G.gkHold.gk===p) continue;
    if(G.setPiece){ if(p===G.setPiece.taker){ steer(p,0,0); continue; } const tp=setPieceTarget(p,G.setPiece); moveTo(p,tp.x,tp.y,dt,0.9); continue; }
    gkAI(p,dt);
  }
  for(const p of onField()) tryJump(p);
  // ---- stamina: sprint drains st, walking/standing recovers up to maxSt, and maxSt slowly wears down
  for(const p of onField()) updateStamina(p,dt);

  // ---- integrate players: acceleration-limited velocity, momentum, jump gravity
  for(const p of onField()){
    if(p.slideT>0){
      // 슬라이딩: 조향 없이 던진 방향으로만 — 속도는 시간이 지나며 감속
      const spd=20+10*(p.slideT/0.55);
      p.vx=p.sdx*spd; p.vy=p.sdy*spd;
      p.dvx=0; p.dvy=0;
    } else {
      const acc=p.z>0?P_AIR_ACCEL:P_ACCEL;
      const ax=p.dvx-p.vx, ay=p.dvy-p.vy; const al=Math.hypot(ax,ay);
      const mx=acc*dt;
      if(al>mx&&al>1e-6){ p.vx+=ax/al*mx; p.vy+=ay/al*mx; } else { p.vx=p.dvx; p.vy=p.dvy; }
      p.dvx=0; p.dvy=0;
    }
    p.x+=p.vx*dt; p.y+=p.vy*dt;
    if(p.z>0||p.vz>0){
      p.vz-=G_PLAYER*dt; p.z+=p.vz*dt;
      if(p.z<=0){ p.z=0; p.vz=0; }
    }
    if(p.x<1.6){p.x=1.6; if(p.vx<0)p.vx=0;} else if(p.x>FW-1.6){p.x=FW-1.6; if(p.vx>0)p.vx=0;}
    if(p.y<1.6){p.y=1.6; if(p.vy<0)p.vy=0;} else if(p.y>FH-1.6){p.y=FH-1.6; if(p.vy>0)p.vy=0;}
  }
  resolvePlayerCollisions();

  // ---- ball physics (sub-stepped: gravity, bounce, friction, posts, bar, players)
  stepBall(dt);

  // ---- anti-stuck: a dead ball nobody can reach gets nudged toward open space
  if(!G.setPiece&&!G.gkHold&&!G.ctrl){
    const bs=Math.hypot(b.vx,b.vy);
    if(bs<0.6&&b.z<0.3&&Math.abs(b.vz)<0.3){
      b.stillT+=dt;
      if(b.stillT>2.2){
        const tx=clamp(b.x+(FW/2-b.x)*0.08+rnd(-4,4),4,FW-4), ty=clamp(b.y+rnd(-11,11),4,FH-4);
        const dx=tx-b.x, dy=ty-b.y, dl=Math.hypot(dx,dy)||1;
        b.vx=dx/dl*6; b.vy=dy/dl*6; b.z=0.25; b.vz=2.6; b.stillT=0;
      }
    } else b.stillT=0;
  } else b.stillT=0;
}

function resetKickoff(team){
  G.gkHold=null; G.setPiece=null; G.goalNet=null; G.ctrl=null;
  G.redCmdCd=4+Math.random()*1; // 적 감독 첫 명령은 킥오프 후 4~5초
  const b=G.ball;
  b.x=FW/2;b.y=FH/2;b.z=0;b.vx=0;b.vy=0;b.vz=0;b.spin=0;b.shot=false;b.shooter=null;b.passTo=null;b.lastTouch=null;b.gkMissed=null;b.barCd=0;b.stillT=0;
  for(const p of onField()){
    const bs=baseSlot(p);
    p.x=bs.x;p.y=bs.y;p.z=0;p.vx=0;p.vy=0;p.vz=0;p.dvx=0;p.dvy=0;
    p.tackleCd=0;p.decideT=0;p.cmdNow=false;p.touchCd=0;p.kickLock=0;p.kickAnim=0;p.jumpCd=0;p.headCd=0;p.urgentCmd=null;
  }
  const k=onField().find(p=>p.team===team&&p.role==='FW')||onField().find(p=>p.team===team&&p.role!=='GK');
  setupSetPiece('kickoff', team, FW/2, FH/2, {t:0.35, banner:'', taker:k});
  G.freeze=0.9;
}

/* ================= periods ================= */
function endPeriod(){
  sfx('whistleLong');
  if(G.phase==='play'&&G.half===1){ startHalftime(); }
  else if(G.phase==='play'&&G.half===2){
    if(G.scoreB===G.scoreR){ startGolden(); } else finishMatch();
  }
  else if(G.phase==='golden'){ startShootout(); }
}
function startHalftime(){
  G.phase='half';
  // halftime: st refills to the current ceiling (maxSt is fatigue accumulated over the match, so it stays)
  for(const p of onField()){ p.st=p.maxSt; p.exhausted=false; p.sprint=false; p.sprintCtx='idle'; }
  $('phaseLbl').textContent='하프타임';
  $('halfTitle').textContent='하프타임 라커룸';
  const posTot=G.stats.posB+G.stats.posR||1;
  const posPct=Math.round(G.stats.posB/posTot*100);
  $('halfStats').innerHTML=
    `<span class="statscore">${G.scoreB} : ${G.scoreR}</span><br>`+
    `우리 점유율 ${posPct}%<div class="statbar"><b style="width:${posPct}%"></b></div>`+
    `슛 ${G.stats.shotsB} : ${G.stats.shotsR}<br>`+
    `<span style="color:var(--dim);font-size:12px">15초 후 자동 시작 · 선수 탭 → 👍칭찬 한 번 어때요?</span>`;
  $('ovHalf').classList.remove('hidden');
  setTimeout(()=>{ if(G.phase==='half') startSecondHalf(); },15000);
}
function startSecondHalf(){
  $('ovHalf').classList.add('hidden');
  G.half=2;G.t=0;G.phase='play';
  $('phaseLbl').textContent='후반';
  resetKickoff('R');
}
onTap($('btnSecond'),()=>{ if(G.phase==='half')startSecondHalf(); });
function startGolden(){
  G.phase='golden';G.t=0;
  $('phaseLbl').textContent='골든골 연장 30초';
  toast('동점! 30초 골든골 — 다음 골이 승부'); sfx('golden');
  resetKickoff(Math.random()<0.5?'B':'R');
}
function startShootout(){
  G.phase='shootout';
  $('ovSo').classList.remove('hidden');
  $('soBlue').innerHTML='';$('soRed').innerHTML='';
  G.so={b:[],r:[],turn:0};
  $('soMsg').textContent='3구씩…';
  runSoKick();
}
function runSoKick(){
  const so=G.so, bKicks=so.b.length, rKicks=so.r.length;
  if(decidedSo()){ finishMatch(); return; }
  const blueTurn = bKicks<=rKicks;
  const scored=Math.random()<(blueTurn?0.72:0.68);
  const col=blueTurn?so.b:so.r;
  col.push(scored);
  sfx(scored?'soGoal':'soMiss');
  renderSo();
  if(decidedSo()){ finishMatch(); return; }
  setTimeout(runSoKick,900);
}
function decidedSo(){
  const b=G.so.b.reduce((s,v)=>s+(v?1:0),0), r=G.so.r.reduce((s,v)=>s+(v?1:0),0);
  const bl=G.so.b.length, rl=G.so.r.length;
  if(bl<=3&&rl<=3){
    const bRem=Math.max(0,3-bl), rRem=Math.max(0,3-rl);
    if(b-r>rRem||r-b>bRem)return true;
  }
  if(bl>=3&&rl>=3&&bl===rl&&b!==r)return true;
  return false;
}
function renderSo(){
  const mk=(el,arr)=>{el.innerHTML=arr.map((v,i)=>`<span class="soDot ${v?'goal':'miss'}">${v?'⚽':'✕'}</span>`).join('');};
  mk($('soBlue'),G.so.b); mk($('soRed'),G.so.r);
  const b=G.so.b.reduce((s,v)=>s+(v?1:0),0), r=G.so.r.reduce((s,v)=>s+(v?1:0),0);
  $('soMsg').textContent=`${b} : ${r}`;
}
function finishMatch(){
  G.phase='end';G.freeze=0;G.banner='';G.bannerT=0;G.goalNet=null;G.setPiece=null;G.gkHold=null;
  $('ovSo').classList.add('hidden');
  $('ovHalf').classList.add('hidden');
  let win, soLine='';
  if(G.scoreB!==G.scoreR){ win=G.scoreB>G.scoreR?'승리!':'패배…'; }
  else{
    const kb=G.so.b.reduce((s,v)=>s+(v?1:0),0), kr=G.so.r.reduce((s,v)=>s+(v?1:0),0);
    win=kb>kr?'승리! (승부차기)':'패배… (승부차기)';
    soLine=`<br>승부차기 ${kb} : ${kr}`;
  }
  $('endTitle').textContent=`경기 종료 — ${win}`;
  const posTot=G.stats.posB+G.stats.posR||1;
  $('ovEnd').classList.toggle('win',win.startsWith('승리'));
  $('ovEnd').classList.toggle('lose',!win.startsWith('승리'));
  const endPos=Math.round(G.stats.posB/posTot*100);
  $('endStats').innerHTML=
    `<span class="statscore">${G.scoreB} : ${G.scoreR}</span>${soLine}<br>우리 점유율 ${endPos}%<div class="statbar"><b style="width:${endPos}%"></b></div>슛 ${G.stats.shotsB}:${G.stats.shotsR}`;
  $('ovEnd').classList.remove('hidden');
  $('phaseLbl').textContent='종료';
  stopCrowd();
  sfx('whistleLong');
  sfx(win.startsWith('승리')?'endWin':'endLose',0.5);
}

/* ================= command parser ================= */
const NAME_ALIAS={};
for(const p of blue){
  NAME_ALIAS[p.name]=p.num;
  if(p.name.length>=3){NAME_ALIAS[p.name.slice(0,2)]=p.num; NAME_ALIAS[p.name.slice(1)]=p.num;}
}
const POS_ROLE_NAME={DF:'수비수',MF:'미드필더',FW:'공격수'};
function applyFormation(df,mf,fw){
  if(df+mf+fw!==10)return;
  // 번호 순으로 라인 배정: 낮은 번호부터 DF → MF → FW (GK 1번 제외, 출장 중인 필드 플레이어 10명)
  const line=blue.filter(p=>p.on&&p.role!=='GK').sort((a,b)=>a.num-b.num);
  if(line.length!==10){ toast('출장 중인 필드 플레이어가 10명이 아니에요'); return; }
  line.forEach((p,i)=>{ p.role=i<df?'DF':i<df+mf?'MF':'FW'; });
  assignSlots(blue);
  for(const p of line) say(p,'',0);
  toast(`📐 포메이션 ${df}-${mf}-${fw} — ${POS_ROLE_NAME.DF} ${df} · ${POS_ROLE_NAME.MF} ${mf} · ${POS_ROLE_NAME.FW} ${fw}`);
  sfx('confirm');
}
function changeRole(p,role){
  if(!p||!p.on){ toast('출장 중인 선수만 포지션을 바꿀 수 있어요'); return; }
  if(p.role===role){ toast(`${p.num}번 ${p.name} 이미 ${POS_ROLE_NAME[role]}예요`); return; }
  const from=p.role;
  p.role=role;
  assignSlots(blue); // 새 역할 그룹 안에서 슬롯 재배정
  say(p,POS_ROLE_NAME[role]+'로 갑니다!',2.2);
  toast(`🔀 포지션 변경: ${p.num}번 ${p.name} ${POS_ROLE_NAME[from]} → ${POS_ROLE_NAME[role]}`);
  sfx('sub');
}
let pendingVoice=null;   // 공 없을 때 걸어둔 패스·슛·드리블 예약 {kind,until} — 우리 팀이 공 잡는 순간 발동
function parseAndRun(raw){
  let t=raw.trim(); if(!t)return;
  t=t.replace(/[.!?]+$/,'');
  const outM=t.match(/([\d]{1,2}번|[가-힣]{2,3})\s*나가/);
  const inM=t.match(/([\d]{1,2}번|[가-힣]{2,3})\s*들어/);
  if(outM&&inM){ doSub(outM[1],inM[1]); return; }
  // 포메이션 변경: "포메이션 4-3-3", "433으로 가자" — 3개 숫자 합 10 검증
  const fmM=t.match(/([2-5])\s*[-–—]?\s*([2-5])\s*[-–—]?\s*([1-3])(?!\d)/);
  if(fmM&&+fmM[1]+(+fmM[2])+(+fmM[3])===10&&(/포메이션|포메|진형/.test(t)||/으로|로/.test(t))){
    applyFormation(+fmM[1],+fmM[2],+fmM[3]);
    return;
  }
  // 포지션 변경: "9번 공격수로", "태양이 미드로 전환" — 역할 키워드 + '로'
  const posM=t.match(/(공격수|스트라이커|미드필더|미드|수비수)\s*로/);
  if(posM){
    const numM=t.match(/(\d{1,2})\s*번/);
    let p=numM?blue.find(q=>q.num===+numM[1]):null;
    if(!p){ for(const a in NAME_ALIAS){ if(t.includes(a)){ const pl=blue.find(q=>q.num===NAME_ALIAS[a]); if(pl){ p=pl; break; } } } }
    if(p) changeRole(p, /공격수|스트라이커/.test(posM[1])?'FW':/수비수/.test(posM[1])?'DF':'MF');
    else toast('누구의 포지션을 바꿀까요? — "9번 공격수로"처럼 말하세요');
    return;
  }
  let targets=[], oppTarget=null;
  const oppM=t.match(/상대\s*(\d{1,2})\s*번/);
  if(oppM)oppTarget=+oppM[1];
  const numSrc=t.replace(/상대\s*\d{1,2}\s*번/g,' '); // '상대 N번'의 번호는 우리 선수 지목 번호로 읽지 않는다
  // 포지션 그룹 주어 키워드 (수비수 · 미드 · 공격수)
  let grp=null;
  if(/수비수|수비진/.test(t)) grp='DF';
  else if(/미드필더|미드|중원/.test(t)) grp='MF';
  else if(/공격수|스트라이커/.test(t)) grp='FW';
  if(/전체|다들|모두|전원/.test(t))targets='ALL';
  else if(grp)targets=onFieldBlue().filter(p=>p.role===grp).map(p=>p.num);
  else if(/수비/.test(t)&&!/상대/.test(t.slice(0,t.indexOf('수비')+2))&&!/지연\s*수비|뺏지\s*말고/.test(t))targets=onFieldBlue().filter(p=>p.role==='DF').map(p=>p.num);
  else if(/미드|중원/.test(t))targets=onFieldBlue().filter(p=>p.role==='MF').map(p=>p.num);
  else if(/공격|전진/.test(t)&&!/압박/.test(t))targets=onFieldBlue().filter(p=>p.role==='FW').map(p=>p.num);
  const numM=numSrc.match(/(\d{1,2})\s*번/g);
  if(numM){
    for(const m of numM){
      const n=+m.match(/\d+/)[0];
      const pl=blue.find(p=>p.num===n);
      if(pl&&!pl.on){ continue; }
      if(pl){ if(targets!=='ALL')targets=(Array.isArray(targets)?targets:[]); if(!targets.includes(n))targets.push(n); }
    }
  }
  for(const alias in NAME_ALIAS){
    if(t.includes(alias)){
      const n=NAME_ALIAS[alias];
      const pl=blue.find(p=>p.num===n);
      if(pl&&pl.on){ if(targets!=='ALL'){targets=Array.isArray(targets)?targets:[]; if(!targets.includes(n))targets.push(n);} }
      t=t.split(alias).join(' ');
    }
  }
  if(Array.isArray(targets)&&targets.length===0)targets=[];
  let targeted=Array.isArray(targets)&&targets.length>0;
  // '뺏어 · 빼서 · 태클(단독 '에서')': 지목이 없거나 '전체'면 공 주변 3명 태클 지시(tackleOrder)로 바로 실행
  if(/뺏어|빼서|태클/.test(t)&&!/뺏지\s*말고/.test(t)&&!targeted){ tackleOrder(); return; }
  const acted=[];
  const run=(fn,desc)=>{fn();acted.push(desc);};
  if(/벌려|사이드|넓/.test(t)) run(()=>{G.tactic.width=1;syncTactics();},'폭 넓게');
  if(/좁혀|압축|좁게/.test(t)) run(()=>{G.tactic.width=-1;syncTactics();},'폭 좁게');
  const lineUpCmd=/라인\s*업(?![가-힣])/.test(t)||(/라인/.test(t)&&/올려|올리|올림/.test(t));
  const lineDnCmd=/라인\s*다운(?![가-힣])/.test(t)||(/라인/.test(t)&&/내려|내리|내림/.test(t));
  if(lineUpCmd) run(()=>{G.tactic.line=clamp(G.tactic.line+1,-1,1);syncTactics();},'라인 업');
  else if(lineDnCmd) run(()=>{G.tactic.line=clamp(G.tactic.line-1,-1,1);syncTactics();},'라인 다운');
  if(/압박|프레싱/.test(t)){ const np=G.tactic.press>0?0:1; G.tactic.press=np; syncTactics(); acted.push(np?'전방 압박':'압박 해제'); }
  if(/원터치/.test(t)) run(()=>{G.tactic.onetouch=!G.tactic.onetouch;syncTactics();},'원터치 전환');
  if(/시간|볼키/.test(t)&&/끌/.test(t)) run(()=>{G.tactic.timekill=!G.tactic.timekill;syncTactics();},'시간 끌기');
  if(!targeted&&/지연|뺏지\s*말고|길만\s*막/.test(t)){ const nd=!G.tactic.delay; G.tactic.delay=nd; syncTactics(); acted.push(nd?'지연 수비':'지연 해제'); }
  const praise=/칭찬|잘했|좋아|훌륭|멋있|굿|최고/.test(t);
  const scold=/제대로|뭐하|혼나|정신|집중|왜그래|어이|질책/.test(t.replace(/수비\s*집중/g,' '));
  const wantPass=/패스|찔러|돌려/.test(t);
  const wantShoot=/슛|때려|슈팅/.test(t);
  const wantDribble=/드리블|돌파/.test(t);
  const wantMark=/마크/.test(t);
  const wantDelay=/지연|막아|떨어|수비\s*집중/.test(t);
  const wantBox=/박스/.test(t);
  // 주어 생략 패스·슛·드리블: 우리 팀이 공을 가지고 있으면 볼 캐리어가 자동으로 주어가 된다
  if(!targeted&&(wantPass||wantShoot||wantDribble)&&G.ctrl&&G.ctrl.team==='B'&&G.ctrl.on){
    targets=[G.ctrl.num]; targeted=true;
  }
  const wantTackle=/뺏어|뺏기|빼서|빼앗|태클/.test(t)&&!/뺏지\s*말고/.test(t);
  // 대상 '전체' + 개별 명령(패스·슛·박스·칭찬·질책)은 우리 팀 전원에게 지시(지목 버프)로 실행
  if(!targeted && targets==='ALL' && (praise||scold||wantPass||wantShoot||wantBox)){
    targets=onFieldBlue().map(p=>p.num); targeted=true;
  }
  if(targeted){
    // 대상 수 기준 차등 버프: 1명 +10(빨강) / 2~4명 +5(노랑) / 5명 이상(+전체) +2(초록)
    const liveTgts=Array.isArray(targets)?targets.filter(n=>{const q=blue.find(x=>x.num===n); return q&&q.on;}):[];
    const tier=buffTierCount(liveTgts.length||1);
    const bonus=BUFF_TIER[tier].bonus;
    let anyTried=false, anyApplied=false, boxState=false;
    // 박스 침투는 대상 전원을 같은 상태로 토글 (라인 일부만 켜져 있어도 한 번에 통일)
    const boxSet=wantBox?!(Array.isArray(targets)&&targets.length>0&&targets.every(n=>{const q=blue.find(x=>x.num===n); return q&&q.on&&q.boxMode;})):null;
    const okNums=[];
    for(const n of targets){
      const p=blue.find(q=>q.num===n); if(!p||!p.on)continue;
      const ok=applyTargeted(p,{praise,scold,wantPass,wantShoot,wantDribble,wantTackle,wantMark,wantDelay,wantBox,boxSet,oppTarget,t,tier,bonus});
      anyTried=true;
      if(ok){ anyApplied=true; okNums.push(n); if(wantBox) boxState=p.boxMode; }
    }
    if(!anyTried) toast('벤치 선수예요 — 벤치 칩이나 "이름 들어가고 이름 나가"로 교체하세요');
    if(anyApplied&&acted.length===0){
      const grpName=grp&&grpPlayers(grp).length?GROUP[grp].name:null;
      const who=grpName?`${grpName} ${okNums.length}명`:okNums.length>1?`전체 ${okNums.length}명`:`${okNums[0]}번`;
      let what='지시';
      if(wantPass) what='패스';
      else if(wantShoot) what='슛';
      else if(wantDribble) what='드리블';
      else if(wantTackle) what='태클';
      else if(wantBox) what=boxState?'박스 침투':'박스 침투 해제';
      else if(praise) what='칭찬';
      else if(scold) what='질책';
      else if(wantMark&&oppTarget) what=`상대 ${oppTarget}번 대인마크`;
      else if(wantDelay) what='수비';
      toast(`✔ ${who} ${what} + 버프(+${bonus})`);
      sfx(praise?'praise':scold?'scold':'confirm');
    }
  }else if(acted.length===0){
    if((wantPass||wantShoot||wantDribble)&&!(G.ctrl&&G.ctrl.team==='B'&&G.ctrl.on)){
      const kind=wantPass?'pass':wantShoot?'shoot':'dribble';
      pendingVoice={kind,until:absT+3};
      toast('⏳ 공 잡으면 '+(kind==='pass'?'패스':kind==='shoot'?'슛':'드리블')+' 바로 실행 (3초 대기)');
      sfx('confirm');
    }
    else toast('누구에게? 선수를 탭하거나 "9번 패스해"처럼 말하세요');
  }
  if(acted.length){
    // 전체 전술 지시: 우리 팀 출장 선수 전원에게 +2(초록 오로라) 버프
    if(!targeted) for(const p of onFieldBlue()) setBuff(p,3,'전술',1);
    if(G.ctrl&&G.ctrl.team==='B') commandKick(G.ctrl); // 전술 명령도 다음 프레임에 바로 반영
    toast('✔ '+acted.join(' · ')+(targeted?' + 버프':(!targeted?' + 전원 버프(+2)':'')));
    sfx(praise?'praise':scold?'scold':'confirm');
  }
}
function applyTargeted(p,c){
  const ts=absT;
  p.urgentCmd=null; // 새 지시가 이전 대기 명령을 대체
  if(c.scold){
    if(ts-p.lastScoldT<10)p.scoldCount++;else p.scoldCount=1;
    p.lastScoldT=ts;
    if(p.scoldCount>=2){
      say(p,'아 알았다고요;;',2.5);
      p.mental=clamp(p.mental-25,10,100);
      p.buffUntil=0;
      toast(`${p.name} 연속 질책 — 역효과! (-25 멘탈)`);
      return false;
    }
  }
  if(p.per==='독불장군'&&c.wantPass&&!p.passIgnoreUsed){
    p.passIgnoreUsed=true;
    say(p,'내가 다 털고 갈게요',2.2);
    toast(`${p.name} 패스 지시 무시 — 한 번 더 불러주세요`);
    return false;
  }
  setBuff(p,c.tier||1,c.praise?'칭찬':c.scold?'질책':c.wantShoot?'슈팅':c.wantPass?'패스':c.wantTackle?'태클':c.wantMark||c.wantDelay?'수비':'지시',(p.per==='유리멘탈'&&c.praise)?1.5:1);
  commandKick(p); // decideT=0 + cmdNow — 다음 물리 프레임에서 바로 판단
  if(c.wantPass||c.wantShoot||c.wantDribble) p.urgentCmd={kind:c.wantPass?'pass':c.wantShoot?'shoot':'dribble',until:absT+(c.wantDribble?2.8:1.5)};
  p.st=clamp(p.st-8,0,p.maxSt);
  if(c.praise)p.mental=clamp(p.mental+12,0,100);
  if(c.scold)p.mental=clamp(p.mental-(p.per==='유리멘탈'?22:12),10,100);
  if(c.wantMark&&c.oppTarget){ G.marks[p.num]=c.oppTarget; p.markId=c.oppTarget; }
  if(c.wantBox)p.boxMode=c.boxSet!=null?!!c.boxSet:!p.boxMode;
  let line=null;
  if(c.praise)line=p.per==='유리멘탈'?'헤헤, 더 잘할게요!':'감사합니다 감독!';
  else if(c.scold)line=p.per==='유리멘탈'?'죄…죄송해요…':'제대로 해보죠.';
  else if(c.wantPass)line=p.per==='독불장군'?'마.. 알았어요, 패스해요':'패스합니다!';
  else if(c.wantShoot)line='슛 갑니다!';
  else if(c.wantDribble)line='치고 올라갑니다!';
  else if(c.wantTackle)line='태클 갑니다!';
  else if(c.wantMark)line='그 번호 붙습니다';
  else if(c.wantDelay)line='길만 맞으면서 갑니다';
  else if(c.wantBox)line='박스로 들어갑니다';
  else line='명령 받들겠습니다!';
  if(p.per==='투지형'&&!c.scold)line=pick(['아직 힘 남았습니다!','막판까지 뛰겠습니다!']);
  say(p,line,2.4);
  return true;
}
function doSub(outTok,inTok){
  const find=tok=>{
    const n=tok.match(/(\d{1,2})\s*번/);
    if(n)return blue.find(p=>p.num===+n[1]);
    for(const a in NAME_ALIAS){ if(tok.includes(a)){const pl=blue.find(p=>p.num===NAME_ALIAS[a]);if(pl)return pl;} }
    return null;
  };
  let out=find(outTok), inn=find(inTok);
  if(!out||!inn||out===inn){toast('교체 대상을 못 찾겠어요 — "철수 나가고 민호 들어가"');return;}
  if(!out.on){const tmp=out;out=inn;inn=tmp;}
  if(out.on&&inn&&!inn.on){
    out.on=false;inn.on=true;
    const sx=out.x,sy=out.y;
    inn.x=sx;inn.y=sy;inn.z=0;inn.vx=0;inn.vy=0;inn.vz=0;inn.maxSt=100;inn.st=100;inn.exhausted=false;inn.sprint=false;inn.buffUntil=0;inn.buffBonus=0;inn.buffTier=0;inn.buffMult=1;
    inn.role=out.role; inn.slotI=out.slotI;
    inn.enterT=absT; say(inn,'들어갑니다!',2.5); say(out,'수고했습니다',2);
    toast(`교체 완료: ${out.name} → ${inn.name}`); sfx('sub');
    if(G.marks[out.num]){delete G.marks[out.num];}
  }else toast('벤치 선수를 넣어주세요');
}
function syncTactics(){
  $('tacLine').textContent='라인 '+(G.tactic.line>0?'업':G.tactic.line<0?'다운':'중간');
  $('tacLine').classList.toggle('on',G.tactic.line!==0);
  $('tacPress').textContent=G.tactic.press>0?'전방 압박':'압박 보통';
  $('tacPress').classList.toggle('on',G.tactic.press>0);
  $('tacWidth').textContent=G.tactic.width>0?'폭 넓게':G.tactic.width<0?'폭 좁게':'폭 보통';
  $('tacWidth').classList.toggle('on',G.tactic.width!==0);
  $('tacOwn').textContent=G.tactic.delay?'지연 수비':G.tactic.timekill?'시간 끌기':G.tactic.onetouch?'원터치':'볼유직 관대';
  $('tacOwn').classList.toggle('on',G.tactic.delay||G.tactic.timekill||G.tactic.onetouch);
}

/* ================= 키보드 없는 지휘부: 주어 → 명령 자동 전환 (2단계) ================= */
const touch={team:null,num:null,grp:null}; // team: null=전체/선택없음, 'B'=우리 선수, 'G'=포지션 그룹(grp=DF|MF|FW), 'R'=상대 선수(경기장 선탭 흐름)
// 포지션 그룹 주어 3종 (라인 전체 지시)
const GROUP={
  DF:{name:'수비수', label:'🛡 수비수'},
  MF:{name:'미드',   label:'⚙ 미드'},
  FW:{name:'공격수', label:'⚡ 공격수'}
};
const GROUP_ORDER=['DF','MF','FW'];
function grpPlayers(role){return blue.filter(p=>p.on&&p.role===role);}
let uiStage=1;   // 1=주어 선택 화면, 2=명령 화면
let uiList=null; // 2단계 안의 하위 목록: null | 'opp' | 'bench'
let liveBtns=[]; // 현재 그려진 전술·박스 버튼 캐시
let subjNodes=[]; // 현재 그려진 주어 버튼 캐시
function blueByNum(n){return blue.find(p=>p.num===n)||null;}
function redByNum(n){return red.find(p=>p.num===n)||null;}
function targetPlayer(){return touch.team==='B'?blueByNum(touch.num):touch.team==='R'?redByNum(touch.num):null;}
function subjectLabel(){
  if(touch.team==='B'&&touch.num!=null){
    const p=blueByNum(touch.num);
    if(p) return `🎯 ${p.num}번 ${p.name}`;
  }
  if(touch.team==='G'&&touch.grp&&GROUP[touch.grp]){
    const nums=grpPlayers(touch.grp).map(p=>p.num).join('·');
    return `${GROUP[touch.grp].label} (${nums}번)`;
  }
  return '🌐 전체';
}
function goStage1(){
  clearVoiceCall();
  uiStage=1; uiList=null; touch.team=null; touch.num=null; touch.grp=null;
  refreshTouchUI();
}
function selectSubject(team,num,grp){
  clearVoiceCall();
  uiList=null; uiStage=2;
  if(team==='ALL'){
    touch.team=null; touch.num=null; touch.grp=null;
    toast('🌐 전체 — 팀 명령을 고르세요');
  }else if(team==='G'){
    const ps=grp&&GROUP[grp]?grpPlayers(grp):[];
    if(!ps.length){ toast(grp&&GROUP[grp]?`${GROUP[grp].name}로 출장 중인 선수가 없어요`:'포지션을 찾을 수 없어요'); goStage1(); return; }
    touch.team='G'; touch.num=null; touch.grp=grp;
    toast(`${GROUP[grp].label} ${ps.map(p=>p.num).join('·')}번 — 라인 명령을 고르세요`);
  }else{
    const p=blueByNum(num);
    if(!p||!p.on){ toast('출장 중인 선수를 고르세요'); goStage1(); return; }
    touch.team='B'; touch.num=num; touch.grp=null;
    toast(`🎯 ${p.num}번 ${p.name} — 명령을 고르세요`);
  }
  refreshTouchUI();
}
function openSubList(kind){
  if(touch.team!=='B'||touch.num==null){ toast('우리 선수를 먼저 고르세요'); return; }
  if(kind==='bench'&&!blue.some(p=>!p.on)){ toast('벤치에 들어갈 선수가 없어요'); return; }
  uiList=kind; refreshTouchUI();
  toast(kind==='opp'?'대인마크할 상대를 고르세요':kind==='pos'?'바꿀 포지션을 고르세요':'넣을 벤치 선수를 고르세요');
}
function backStep(){
  if(uiList){ uiList=null; refreshTouchUI(); toast('명령 선택으로'); return; }
  goStage1(); toast('주어 선택');
}
function refreshTouchUI(){
  // 선택 유효성 검사 (교체로 빠진 선수·없는 상대 정리)
  if(touch.team==='B'){
    const p=blueByNum(touch.num);
    if(!p||!p.on){ uiStage=1; uiList=null; touch.team=null; touch.num=null; touch.grp=null; }
  }else if(touch.team==='G'){
    if(!touch.grp||!GROUP[touch.grp]||grpPlayers(touch.grp).length===0){ uiStage=1; uiList=null; touch.team=null; touch.grp=null; }
    else if(uiList){ uiList=null; }
  }else if(touch.team==='R'){
    const p=redByNum(touch.num);
    if(!p){ touch.team=null; touch.num=null; }
    else if(uiStage===2){ uiStage=1; uiList=null; } // 상대 단독 선택은 1단계(우리 선수 탭 대기)
  }
  renderStage();
}
function renderStage(){
  const zone=$('cmdzone'), head=$('stageTitle'), back=$('btnBack'), body=$('stagebody');
  zone.dataset.stage=String(uiStage);
  zone.dataset.list=uiList||'';
  subjNodes=[]; liveBtns=[];
  if(uiStage===1){
    back.classList.add('hidden');
    back.textContent='← 주어';
    head.textContent='👤 주어 선택';
    let html='<div class="sgrid">';
    html+='<button class="sbtn all" type="button" data-subject="ALL"><span class="sname">🌐 전체</span><span class="sdesc">팀 전술 · 공통</span></button>';
    for(const role of GROUP_ORDER){
      const g=GROUP[role], ps=grpPlayers(role);
      const nums=ps.length?ps.map(p=>p.num).join('·')+'번':'없음';
      html+='<button class="sbtn grp" type="button" data-subject="G" data-grp="'+role+'">'
        +'<span class="gname">'+g.label+'</span><span class="gnum">'+nums+'</span>'
        +'</button>';
    }
    for(const p of blue.filter(q=>q.on)){
      html+='<button class="sbtn pl" type="button" data-subject="B" data-num="'+p.num+'">'
        +'<span class="stop"><span class="snum">'+p.num+'</span> <span class="snm">'+p.name+'</span></span>'
        +'<span class="sstat"><span class="srole">'+p.role+'</span> <span class="stbar"><b></b></span> <em class="stval"></em> <span class="sbuf"></span></span>'
        +'</button>';
    }
    { // 선수 11명 = 3열 4행에서 마지막 칸이 비므로 벤치 카드로 채움(퇴장 등으로 더 비면 안내 카드 추가)
      const onCnt=blue.filter(q=>q.on).length, bench=blue.filter(q=>!q.on);
      const empties=(3-(onCnt%3))%3;
      if(empties>0) html+='<button class="sbtn benchinfo" type="button" data-benchinfo="1" title="교체하려면 선수를 고른 뒤 교체 버튼을 누르세요">'
        +'<span class="bttl">🪑 벤치 '+bench.length+'명</span>'
        +'<span class="bnames">'+(bench.length?bench.map(b=>b.num+' '+b.name).join(' · '):'교체 자원 없음')+'</span></button>';
      if(empties>1) html+='<button class="sbtn benchinfo" type="button" data-benchinfo="1"><span class="bttl">🔄 교체 안내</span><span class="bnames">선수 선택 → 교체</span></button>';
    }
    html+='</div>';
    body.innerHTML=html;
    subjNodes=[...body.querySelectorAll('.sbtn[data-subject="B"]')];
    renderSubjectStatus();
    return;
  }
  // ── 2단계: 명령 화면 ──
  back.classList.remove('hidden');
  const p=touch.team==='B'&&touch.num!=null?blueByNum(touch.num):null;
  const grp=touch.team==='G'&&touch.grp&&GROUP[touch.grp]?touch.grp:null;
  if(uiList==='opp'&&p){
    back.textContent='← 명령';
    head.textContent=subjectLabel()+' → 상대';
    let html='<div class="cgrid opp">';
    for(const o of red.filter(q=>q.on!==false)){
      const mk=blue.find(q=>q.on&&q.markId===o.num);
      html+='<button class="cbtn oppbtn'+(mk?' marked':'')+'" type="button" data-opp="'+o.num+'"><span class="l1">'+o.num+' '+o.name+'</span><span class="l2">'+o.role+(mk?' · <span class="marktag">🎯'+mk.num+'번 마크중</span>':'')+'</span></button>';
    }
    if(red.filter(q=>q.on!==false).length%3===2) html+='<button class="cbtn fillinfo" type="button" data-benchinfo="1"><span class="l1">🎯 대인마크</span><span class="l2">마크할 상대를 고르세요</span></button>';
    html+='</div>';
    body.innerHTML=html;
    return;
  }
  if(uiList==='pos'&&p){
    back.textContent='← 명령';
    head.textContent=subjectLabel()+' → 포지션';
    let html='<div class="cgrid bench">';
    for(const role of ['DF','MF','FW']){
      const cur=p.role===role;
      const cnt=blue.filter(q=>q.on&&q.role===role).length;
      html+='<button class="cbtn sub benchbtn" type="button" data-pos="'+role+'"><span class="l1">'+POS_ROLE_NAME[role]+(cur?' · 현재':'')+'</span><span class="l2">'+role+' · 현재 '+cnt+'명</span></button>';
    }
    html+='</div>';
    body.innerHTML=html;
    return;
  }
  if(uiList==='bench'&&p){
    back.textContent='← 명령';
    head.textContent=subjectLabel()+' → 교체';
    let html='<div class="cgrid bench">';
    for(const b of blue.filter(q=>!q.on)){
      html+='<button class="cbtn sub benchbtn" type="button" data-bench="'+b.num+'"><span class="l1">'+b.num+' '+b.name+'</span><span class="l2">'+b.role+' · 체력 '+Math.round(b.st)+(b.st>=90?' · <span class="fresh">쌩쌩</span>':'')+'</span></button>';
    }
    if(blue.filter(q=>!q.on).length%2===1) html+='<button class="cbtn fillinfo" type="button" data-benchinfo="1"><span class="l1">🔄 교체</span><span class="l2">'+(p?p.num+'번 '+p.name+' 나가고 들어갈 선수 선택':'들어갈 선수 선택')+'</span></button>';
    html+='</div>';
    body.innerHTML=html;
    return;
  }
  back.textContent='← 주어';
  if(p){
    head.textContent=`🎯 ${p.num}번 ${p.name}`;
    const cmds=[
      ['패스해','act','⚽패스해',''],
      ['슛 때려','act','🔥슛 때려',''],
      ['박스 침투','act','📦박스 침투',' data-box="1"'],
      ['지연 수비','act','🛡수비 집중',''],
      ['잘했어','act','👍칭찬',''],
      ['제대로 해','act','💢질책','']
    ];
    let html='<div class="cgrid solo">';
    for(const [cmd,kind,label,attr] of cmds){
      html+='<button class="cbtn act" type="button" data-cmd="'+cmd+'" data-kind="'+kind+'"'+attr+'>'+label+'</button>';
    }
    html+='<button class="cbtn sub" type="button" data-action="mark">🎯대인마크</button>';
    html+='<button class="cbtn sub" type="button" data-action="sub">🔄교체</button>';
    html+='<button class="cbtn sub" type="button" data-action="pos">🔀포지션</button>';
    html+='</div>';
    body.innerHTML=html;
    liveBtns=[...body.querySelectorAll('.cbtn[data-tac],.cbtn[data-box]')];
    renderLiveStates();
    return;
  }
  if(grp){
    head.textContent=subjectLabel();
    const cmds=[
      ['패스해','act','⚽패스해',''],
      ['슛 때려','act','🔥슛 때려',''],
      ['박스 침투','act','📦박스 침투',' data-box="1"'],
      ['수비 집중','act','🛡수비 집중',''],
      ['잘했어','act','👍칭찬',''],
      ['제대로 해','act','💢질책','']
    ];
    let html='<div class="cgrid grp">';
    for(const [cmd,kind,label,attr] of cmds){
      html+='<button class="cbtn act" type="button" data-cmd="'+cmd+'" data-kind="'+kind+'"'+attr+'>'+label+'</button>';
    }
    html+='</div>';
    body.innerHTML=html;
    liveBtns=[...body.querySelectorAll('.cbtn[data-tac],.cbtn[data-box]')];
    renderLiveStates();
    return;
  }
  // 주어 = 전체
  head.textContent='🌐 전체';
  const tacs=[
    ['전방 압박','⚡전방 압박','press'],
    ['지연 수비','🛡지연 수비','delay'],
    ['시간 끌어','⏱시간 끌어','timekill'],
    ['사이드로 벌려','↔벌려','widthP'],
    ['간격 좁혀','↕좁혀','widthM'],
    ['원터치로 돌려','원터치','onetouch'],
    ['라인 올려','▲라인 업','lineUp'],
    ['라인 내려','▼라인 다운','lineDn']
  ];
  let html='<div class="cgrid team">';
  for(const [cmd,label,tac] of tacs){
    html+='<button class="cbtn tac" type="button" data-cmd="'+cmd+'" data-kind="tactic" data-tac="'+tac+'">'+label+'</button>';
  }
  html+='<button class="cbtn act" type="button" data-cmd="잘했어" data-kind="teamact">👍전체 칭찬</button>';
  html+='<button class="cbtn act" type="button" data-cmd="제대로 해" data-kind="teamact">💢전체 질책</button>';
  for(const f of ['4-4-2','4-3-3','3-5-2','5-3-2','3-4-3','4-5-1']){
    html+='<button class="cbtn tac" type="button" data-cmd="포메이션 '+f+'" data-kind="tactic">📐'+f+'</button>';
  }
  html+='</div>';
  body.innerHTML=html;
  liveBtns=[...body.querySelectorAll('.cbtn[data-tac],.cbtn[data-box]')];
  renderLiveStates();
}
function renderSubjectStatus(){
  for(const b of subjNodes){
    const p=blueByNum(+b.dataset.num); if(!p) continue;
    const bar=b.querySelector('.stbar b');
    if(bar){
      bar.style.width=Math.round(clamp(p.st/Math.max(1,p.maxSt),0,1)*100)+'%';
      const c=stFrac(p)>0.5?'#7ddc9a':stFrac(p)>0.25?'#ffd45e':'#f55b5b';
      if(bar.style.background!==c) bar.style.background=c;
    }
    const val=b.querySelector('.stval');
    if(val){ const tx=String(Math.round(p.st)); if(val.textContent!==tx) val.textContent=tx; }
    const bf=b.querySelector('.sbuf');
    if(bf){ const tx=p.buffUntil>absT?'✨':''; if(bf.textContent!==tx) bf.textContent=tx; }
    b.classList.toggle('buffed',p.buffUntil>absT);
    b.classList.toggle('lowst',stFrac(p)<=0.25);
  }
}
function renderLiveStates(){
  const T=G.tactic;
  for(const b of liveBtns){
    let on=false;
    if(b.dataset.tac){
      const k=b.dataset.tac;
      on=k==='press'?T.press>0:k==='delay'?T.delay:k==='timekill'?T.timekill:k==='onetouch'?T.onetouch:k==='widthP'?T.width>0:k==='widthM'?T.width<0:k==='lineUp'?T.line>0:k==='lineDn'?T.line<0:false;
    }else if(b.dataset.box){
      if(touch.team==='G'&&touch.grp){ const ps=grpPlayers(touch.grp); on=ps.length>0&&ps.every(q=>q.boxMode); }
      else{ const p=touch.team==='B'&&touch.num!=null?blueByNum(touch.num):null; on=!!(p&&p.boxMode); }
    }
    if(b.classList.contains('live')!==on) b.classList.toggle('live',on);
  }
}
function renderCooldown(){
  const el=$('cdTag'); const v=G.cooldown>0?'⏳콜 '+Math.ceil(G.cooldown)+'초':'';
  if(el.textContent!==v) el.textContent=v;
  el.classList.toggle('on',G.cooldown>0);
  renderLiveStates();
  if(uiStage===1) renderSubjectStatus();
  const qp=$('qbPow');
  if(qp){
    const full=G.powerB>=100;
    qp.classList.toggle('live',full);
    const lb=qp.querySelector('b');
    const tx=full?'필살기!':'필살기 '+Math.floor(G.powerB)+'%';
    if(lb&&lb.textContent!==tx) lb.textContent=tx;
  }
}
function runCommand(raw){
  parseAndRun(normalizeVoiceText(raw));
  clearVoiceCall();
  // 명령 실행 후 자동으로 1단계(주어 선택 화면)로 복귀
  uiStage=1; uiList=null; touch.team=null; touch.num=null; touch.grp=null;
  refreshTouchUI();
  return $('toast').textContent;
}
/* 퀵바 [태클]: 공에서 가장 가까운 우리 필드 선수 3명(GK 제외)에게 +5 노랑 버프(6초)를 주고
   바로 공 캐리어에게 달려들어 태클·슬라이딩 태클을 시도하게 한다 */
function tackleOrder(){
  if(G.cooldown>0){ toast(`감독 콜 쿨타임 ${Math.ceil(G.cooldown)}초`); sfx('error'); return; }
  const b=G.ball;
  const d2=p=>Math.hypot(p.x-b.x,p.y-b.y);
  const trio=onFieldBlue().filter(p=>p.role!=='GK').sort((a,c)=>d2(a)-d2(c)).slice(0,3);
  if(!trio.length){ toast('태클할 우리 필드 선수가 없어요'); sfx('error'); return; }
  for(const p of trio){
    setBuff(p,2,'태클',1);       // 2~4명 +5 노랑 오로라, 6초
    commandKick(p); p.urgentCmd=null;
    say(p,pick(['태클!','뺏는다!','달려든다!']),2.0);
  }
  G.cooldown=6;
  toast(`✔ 공 주변 ${trio.length}명 태클 유도 + 버프(+5)`);
  sfx('confirm');
}
/* ── 적 팀(레드) 감독 AI: 상황을 읽어 Blue와 같은 버프 티어로 명령을 내린다 ──
   · 레드 점유 + 슛 각도 좋음 → 슛: 레드 필드 전원 +2(초록), buffKind '슈팅', 캐리어 즉시 슛
   · 레드 점유 그 외           → 패스: 레드 필드 전원 +2(초록), buffKind '패스', 캐리어 즉시 패스
   · 블루 점유                → 태클: 공에 가까운 레드 필드 3명 +5(노랑, 6초), buffKind '태클' → tackleHuntAI가 달려들어 태클
   · 루즈볼                   → 가끔 가벼운 압박(+2 초록) 또는 점유가 잡힐 때까지 짧게 넘김
   반환값: 다음 명령까지의 간격(초) */
function redCoachCommand(){
  const c=G.ctrl, b=G.ball;
  const out=onField().filter(p=>p.team==='R'&&p.role!=='GK');
  if(!out.length) return 3;
  if(!c){
    if(Math.random()<0.35){
      for(const p of out) setBuff(p,3,'지시',1);
      G.redCmd='압박';
      toast('📣 적 감독: 압박!');
      return 3+Math.random()*2;
    }
    return 1.2+Math.random()*0.8; // 점유가 정해질 때까지 넘김
  }
  if(c.team==='R'){
    const ev=shotEval(c);
    const nearGoal=ev.dGoal<38&&ev.quality>0.10;
    const kind=nearGoal?'슈팅':'패스';
    for(const p of out){ setBuff(p,3,kind,1); commandKick(p); p.urgentCmd={kind:nearGoal?'shoot':'pass',until:absT+1.5}; }
    commandKick(c);
    say(c,nearGoal?'슛!':'패스!',2.0);
    G.redCmd=nearGoal?'슛':'패스';
    toast(nearGoal?'📣 적 감독: 슛!':'📣 적 감독: 패스!');
    return 8+Math.random()*3;
  }
  // 블루 점유 → 태클: 공에 가장 가까운 레드 필드 3명에게 +5 노랑 버프(6초)
  const d2=p=>Math.hypot(p.x-b.x,p.y-b.y);
  const trio=out.slice().sort((a,c2)=>d2(a)-d2(c2)).slice(0,3);
  for(const p of trio){
    setBuff(p,2,'태클',1);
    commandKick(p); p.urgentCmd=null;
    say(p,'태클!',2.0);
  }
  G.redCmd='태클';
  toast('📣 적 감독: 뺏어!');
  return 8+Math.random()*3;
}
function pressCommandButton(cmd,kind){
  let raw;
  if(kind==='tactic') raw=cmd;
  else if(kind==='teamact') raw=`전체 ${cmd}`;
  else if(kind==='act'){
    if(touch.team==='G'&&touch.grp&&GROUP[touch.grp]) raw=`${GROUP[touch.grp].name} ${cmd}`;
    else if(touch.team==='B'&&touch.num!=null) raw=`${touch.num}번 ${cmd}`;
    else raw=`전체 ${cmd}`;
  }else raw=cmd;
  const msg=runCommand(raw);
  toast(msg);
}
function tapPlayer(p){
  clearVoiceCall();
  if(p.team==='B'){
    if(touch.team==='R'&&touch.num!=null){
      const oppN=touch.num;
      const msg=runCommand(`${p.num}번 상대 ${oppN}번 대인마크`);
      toast(msg); return;
    }
    touch.team='B'; touch.num=p.num; touch.grp=null; uiStage=2; uiList=null;
    refreshTouchUI();
    toast(`🎯 ${p.num}번 ${p.name} — 명령을 고르세요`);
    return;
  }
  // 상대 선수 탭
  if(touch.team==='B'&&touch.num!=null){
    const myN=touch.num;
    const msg=runCommand(`${myN}번 상대 ${p.num}번 대인마크`);
    toast(msg); return;
  }
  if(touch.team==='R'&&touch.num===p.num){
    touch.team=null; touch.num=null; touch.grp=null; refreshTouchUI(); toast('상대 선택 해제'); return;
  }
  touch.team='R'; touch.num=p.num; touch.grp=null; uiStage=1; uiList=null;
  refreshTouchUI();
  toast(`상대 ${p.num}번 ${p.name} 선택 — 우리 선수를 탭하면 대인마크`);
}
/* ── 마이크 실시간 연속 지휘 (SpeechRecognition 지원 브라우저에서만) ── */
// 1회성 무전기(continuous=false, onend에서 실행) → continuous=true + onresult 즉시 실행 + 자동 재시작.
// 2박자 음성 지휘: ① 주어만 부르면 즉시 호명 응답(말풍선·선택·응답음, 버프 없음)
//              ② 6초 안에 이어 말한 명령을 기억한 주어와 결합해 실행(+ 버프)
const VOICE_RESTART_MS=200;   // 침묵·구간 종료(onend/no-speech) 후 자동 재시작 지연
const VOICE_RESET_MS=260;     // 명령 실행 후 세션을 끊었다 다시 붙이기까지의 지연(Safari continuous 버퍼 비우기)
const VOICE_CALL_TTL=6000;    // 호명(1박자) 기억 유지 시간
const VOICE_GRP_WORD={DF:'수비수',MF:'미드',FW:'공격수'};
let rec=null, recOn=false, recWantOn=false, recRestartT=null, recResetT=null, recGen=0, recPendingClear=null;
let voiceCall=null, voiceCallT=null;

function clearVoiceCall(){
  voiceCall=null;
  if(voiceCallT){ clearTimeout(voiceCallT); voiceCallT=null; }
}
function voiceCallLive(){
  if(voiceCall && Date.now()>voiceCall.until){ clearVoiceCall(); return null; }
  return voiceCall;
}
/* ── 음성인식 자동 교정 — 한글 자모 분해 편집 거리 · 번호/이름/명령 동의어 스냅 ── */
const HG_BASE=0xAC00, HG_END=0xD7A3;
function jamoSeq(s){
  const out=[];
  for(const ch of String(s||'')){
    const c=ch.charCodeAt(0);
    if(c>=HG_BASE&&c<=HG_END){
      const x=c-HG_BASE;
      out.push(Math.floor(x/588));              // 초성 0..18
      out.push(21+Math.floor((x%588)/28));      // 중성 21..41
      const fin=x%28; if(fin) out.push(42+fin); // 종성 42..69
    }else if(ch.trim()) out.push(10000+c);      // 공백 제외, 숫자·영문은 기호로
  }
  return out;
}
function jamoDist(a,b){
  const A=jamoSeq(a), B=jamoSeq(b);
  if(!A.length||!B.length) return Math.max(A.length,B.length);
  let prev=[]; for(let j=0;j<=B.length;j++) prev[j]=j;
  for(let i=1;i<=A.length;i++){
    const cur=[i];
    for(let j=1;j<=B.length;j++){
      cur[j]=Math.min(prev[j]+1, cur[j-1]+1, prev[j-1]+(A[i-1]===B[j-1]?0:1));
    }
    prev=cur;
  }
  return prev[B.length];
}
/* 흔한 비명령 단어가 우연히 키워드로 스냅되지 않도록 막는 안전 목록 */
const VOICE_STOPWORDS=new Set(['다시','지금','저기','여기','그거','이거','아니','잠깐','빨리','진짜','우리','너무','정말','버스','주스','수미','지면','하는','사람','선수','감독','축구','하나','둘','셋','넷','처음','마지막','오케이','알았어','고마워','미안']);
/* 번호 발음 오인식: 일번/일본 → 1번, 구번/국번/그번/구본/구분 → 9번, 십번 → 10번, 십일번 → 11번 … */
const VOICE_KO_NUM={'일':1,'이':2,'삼':3,'사':4,'오':5,'육':6,'유':6,'칠':7,'질':7,'팔':8,'구':9,'국':9,'그':9,'선':3};
function fixVoiceNumbers(t){
  t=t.replace(/(\d{1,2})\s*번/g,'$1번');
  t=t.replace(/(\d{1,2}번)(?=[가-힣])/g,'$1 ');                 // "9번패스" → "9번 패스"
  t=t.replace(/십일\s*[번본분]/g,'11번').replace(/십이\s*[번본분]/g,'12번').replace(/십\s*[번본분]/g,'10번');
  t=t.replace(/(^|[\s,.!?]|상대)([일이삼사오육유칠질팔구국그선])\s*([번본분])/g,(m,pre,ch,suf,off,str)=>{
    const n=VOICE_KO_NUM[ch]; if(!n) return m;
    const next=str.charAt(off+m.length);
    const amb=(ch==='이'&&suf==='번')||(ch==='구'&&suf==='분')||(ch==='오'&&suf==='분');
    if(amb&&next&&/[에은는도만엔의이가과와부터까지처럼해하되된할합]/.test(next)) return m; // '이번에'·'구분해' 같은 일반 단어 보호
    return pre+n+'번';
  });
  return t;
}
/* 선수 이름 사전 (블루 11명 + 벤치 3명): 풀네임·이름 2글자·성+이름 첫자 */
const VOICE_NAME_SET=[];
for(const p of blue){
  VOICE_NAME_SET.push({key:p.name, num:p.num, full:p.name});
  if(p.name.length>=3){
    VOICE_NAME_SET.push({key:p.name.slice(1), num:p.num, full:p.name, given:true});
    VOICE_NAME_SET.push({key:p.name.slice(0,2), num:p.num, full:p.name});
  }
}
const VOICE_NAME_BY_KEY={};
for(const e of VOICE_NAME_SET) if(!(e.key in VOICE_NAME_BY_KEY)) VOICE_NAME_BY_KEY[e.key]=e;
function voiceStripVocative(tok){
  const m=String(tok||'').match(/^(.*?)(아|야|씨|님)$/);
  return (m&&m[1].length>=2)?m[1]:tok;
}
function voiceFuzzyName(tok){
  if(!tok||tok.length<2||VOICE_STOPWORDS.has(tok)) return null;
  let best=null,bestD=99;
  for(const e of VOICE_NAME_SET){
    if(!(e.given||e.key.length===3)) continue;       // 2글자 '성+이름첫자'(김도 등)는 정확 일치만
    if(e.key.length!==tok.length) continue;
    const lim=e.key.length===3?2:1;                    // 풀네임은 2자모, 이름 2글자는 1자모까지
    const d=jamoDist(tok,e.key);
    if(d<=lim&&d<bestD){ bestD=d; best=e; }
    if(d===0) break;
  }
  return best;
}
function normalizeVoicePlayerNames(t){
  for(const p of blue){                                // '강 태양'처럼 띄어 쓴 풀네임 합치기
    if(p.name.length!==3) continue;
    t=t.replace(new RegExp(p.name.split('').join('\\s*'),'g'),p.name);
  }
  const parts=t.split(' ');
  for(let i=0;i<parts.length;i++){
    const tok=parts[i];
    if(!tok||tok.indexOf('\uE000')>=0) continue;
    let split=false;
    for(const p of blue){                              // '강태양쏴'처럼 이름 뒤에 명령이 붙은 경우 분리
      if(tok.length>p.name.length&&tok.startsWith(p.name)){ parts.splice(i,1,p.name,tok.slice(p.name.length)); split=true; break; }
    }
    if(split){ i--; continue; }
    const core=voiceStripVocative(tok);
    const hit=VOICE_NAME_BY_KEY[tok]||VOICE_NAME_BY_KEY[core];
    if(hit){ parts[i]=hit.full; continue; }
    const fz=voiceFuzzyName(core)||voiceFuzzyName(tok);
    if(fz) parts[i]=fz.full;
  }
  return parts.join(' ');
}
/* 명령 동의어 + 자모 유사 스냅 사전: [정규 명령, 정확 변형들, [[자모 스냅 기준어, 허용 거리], …]] */
const VOICE_CMD_LEX=[
  {canon:'패스', keys:['패스','패쓰','패스해','패스해요','패스줘','패스해줘','찔러','찔러줘','돌려','돌려줘','넘겨','넘겨줘','줘','줘요'], fuzzy:[['패스',2],['돌려',1],['넘겨',1],['찔러',1]]},
  {canon:'슛', keys:['슛','슈팅','슛해','슛해요','슛줘','때려','때려줘','때리','쏴','쏘','쏴라','차','차라','차줘','슈트'], fuzzy:[['슛',1],['슈팅',2],['때려',1],['슈트',1]]},
  {canon:'드리블', keys:['드리블','드리블해','드리블해줘','드리블해요','돌파','돌파해','돌파해줘','돌파해요','치고가','치고 가','치고 올라가'], fuzzy:[['드리블',2],['돌파',1]]},
  {canon:'뺏어', keys:['뺏어','뺏어줘','뺏어라','뺏어요','뺏어와','뺏기','빼앗','빼앗아','태클','태클해','태클해줘'], fuzzy:[['뺏어',1],['태클',1]]},
  {canon:'박스 침투', keys:['박스 침투','박스침투','박스','침투','침투해','침투해요','들어가','들어가줘','올라가','올라가줘','뛰어','뛰어봐','박스로'], fuzzy:[['침투',1],['들어가',1],['올라가',1]]},
  {canon:'수비 집중', keys:['수비 집중','수비집중','수비해','수비해요','수비해줘','막아','막아줘','막아라','내려와','내려와요','지켜','지켜라','지켜줘'], fuzzy:[['막아',1],['지켜',1],['내려와',1],['수비해',1]]},
  {canon:'전방 압박', keys:['전방 압박','전방압박','압박해','압박해요','압박','프레스','붙어','붙어라','붙어요'], fuzzy:[['압박',1],['프레스',2],['붙어',1]]},
  {canon:'태클', keys:['뺏어','빼서','뺏어와','공 뺏어','공뺏어','태클','태클해','뺏으라','뺏어라','뺏'], fuzzy:[['뺏어',1],['빼서',1],['태클',1]]},
  {canon:'지연 수비', keys:['지연 수비','지연수비','지연','지연해','지연해요','천천히','늦춰','늦춰줘','기다려','기다려줘','기다려요'], fuzzy:[['지연',1],['천천히',2],['기다려',1],['늦춰',1]]},
  {canon:'라인 업', keys:['라인 업','라인업','라인업해','라인업해줘','라인 올리기','라인 올리','라인 올려','라인 올려요','라인 올려줘','라인 올려라','라인 업해','라인 업해줘'], fuzzy:[]},
  {canon:'라인 다운', keys:['라인 다운','라인다운','라인다운해','라인 다운해','라인 다운해줘','라인 내리기','라인 내리','라인 내려','라인 내려요','라인 내려줘','라인 내려라'], fuzzy:[]},
  {canon:'폭 넓게', keys:['폭 넓게','폭넓게','넓게','넓혀','넓혀줘','벌려','벌려줘','사이드','사이드로','사이드로 벌려'], fuzzy:[['넓게',1],['벌려',1],['사이드',1]]},
  {canon:'폭 좁게', keys:['폭 좁게','폭좁게','좁게','좁혀','좁혀줘','압축','압축해'], fuzzy:[['좁게',1],['좁혀',1],['압축',1]]},
  {canon:'원터치', keys:['원터치','원터치로','원터치 패스'], fuzzy:[['원터치',1]]},
  {canon:'시간 끌기', keys:['시간 끌기','시간끌기','시간 끌어','시간끌어','시간 끌어요','시간 끌어줘'], fuzzy:[['시간끌기',1]]},
  {canon:'칭찬', keys:['칭찬','칭찬해','잘했어','잘했어요','잘했','잘한다','나이스','굿','좋아','좋아요','훌륭','멋있','최고','굿잡'], fuzzy:[['칭찬',1],['나이스',2],['잘했어',1],['훌륭',1]]},
  {canon:'질책', keys:['질책','질책해','정신차려','정신 차려','정신','뭐해','뭐하','뭐해요','똑바로','분발','분발해','제대로','제대로 해','제대로해','혼나','어이','왜그래'], fuzzy:[['질책',1],['분발',1],['똑바로',2],['정신차려',2]]}
];
const VOICE_CMD_TOKEN={};
for(const e of VOICE_CMD_LEX) for(const k of e.keys) if(!k.includes(' ')&&!(k in VOICE_CMD_TOKEN)) VOICE_CMD_TOKEN[k]=e.canon;
const VOICE_CMD_FUZZY=[];
for(const e of VOICE_CMD_LEX) for(const [word,lim] of e.fuzzy) VOICE_CMD_FUZZY.push({word,lim,canon:e.canon});
function voiceTokenVariants(tok){
  const out=[tok];
  const m=tok.match(/^(.*?)(해요|해줘|해|줘요|줘|요|라|봐|아|야)$/);
  if(m&&m[1].length>=2) out.push(m[1]);
  return out;
}
function voiceFuzzyCommand(tok){
  if(!tok||VOICE_STOPWORDS.has(tok)) return null;
  const vars=voiceTokenVariants(tok);
  let best=null,bestD=99;
  for(const f of VOICE_CMD_FUZZY){
    for(const v of vars){
      const d=jamoDist(v,f.word);
      const lim=v.length<f.word.length?Math.min(f.lim,1):f.lim; // 짧게 끊긴 말토막("패", "페")은 1자모 차이까지만
      if(d<=lim&&d<bestD){ bestD=d; best=f; }
    }
  }
  return best?best.canon:null;
}
function normalizeVoiceCommandTokens(t,hold){
  const phrases=[];
  for(const e of VOICE_CMD_LEX) for(const k of e.keys) if(k.includes(' ')) phrases.push([k,e.canon]);
  phrases.sort((a,b)=>b[0].length-a[0].length);
  for(const [k,canon] of phrases){
    const re=new RegExp('(^|\\s)'+k.split(' ').map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('\\s+')+'(?=\\s|$|[,.!?])','g');
    t=t.replace(re,(m,pre)=>pre+hold(canon));
  }
  const parts=t.split(' ');
  for(let i=0;i<parts.length;i++){
    const tok=parts[i];
    if(!tok||tok.indexOf('\uE000')>=0) continue;
    if(VOICE_CMD_TOKEN[tok]){ parts[i]=hold(VOICE_CMD_TOKEN[tok]); continue; }
    const fz=voiceFuzzyCommand(tok);
    if(fz){ parts[i]=hold(fz); continue; }
  }
  return parts.join(' ');
}
/* 포지션·그룹 동의어 (명령 플레이스홀더는 건드리지 않는다) */
const VOICE_POS_LEX=[
  {canon:'수비수', keys:['수비수','수비진','수비라인','디펜','디펜스','풀백','센터백','백','수비'], fuzzy:[['수비수',1],['디펜',1]]},
  {canon:'미드', keys:['미드필더','미드','미들','중원','중앙','허리'], fuzzy:[['미들',1],['미드',1]]},
  {canon:'공격수', keys:['공격수','공격진','스트라이커','포워드','공격','톱'], fuzzy:[['공격수',1],['공격진',1]]},
  {canon:'전체', keys:['전체','전원','다들','모두','모두들','팀'], fuzzy:[['전체',1]]}
];
const VOICE_POS_TOKEN={};
for(const e of VOICE_POS_LEX) for(const k of e.keys) if(!(k in VOICE_POS_TOKEN)) VOICE_POS_TOKEN[k]=e.canon;
const VOICE_POS_FUZZY=[];
for(const e of VOICE_POS_LEX) for(const [word,lim] of e.fuzzy) VOICE_POS_FUZZY.push({word,lim,canon:e.canon});
function voiceFuzzyPos(tok){
  if(!tok||tok.length<2||VOICE_STOPWORDS.has(tok)) return null;
  let best=null,bestD=99;
  for(const f of VOICE_POS_FUZZY){
    const d=jamoDist(tok,f.word);
    if(d<=f.lim&&d<bestD){ bestD=d; best=f; }
  }
  return best?best.canon:null;
}
function normalizeVoicePositions(t){
  const parts=t.split(' ');
  for(let i=0;i<parts.length;i++){
    const tok=parts[i];
    if(!tok||tok.indexOf('\uE000')>=0) continue;
    if(VOICE_POS_TOKEN[tok]){ parts[i]=VOICE_POS_TOKEN[tok]; continue; }
    const fz=voiceFuzzyPos(tok);
    if(fz) parts[i]=fz;
  }
  return parts.join(' ');
}
/* 라인 올리기/내리기 발화 보정 — "라인 올리기"·"라인 올려"·"라인업"·"라임 올려"·"나인 업" → '라인 업' / '라인 다운'
   토큰 '올려'/'내려'가 명령 유사도 스냅에서 '패스'/'슛'으로 오인식되는 것도 이 단계에서 먼저 잡는다. */
function voiceLineWord(tok){
  if(!tok) return false;
  const raw=String(tok).replace(/[,.!?~]+$/,'');
  const isLine=x=>x==='라인'||(x.length===2&&jamoDist(x,'라인')<=1);   // 라임·나인·라이 등 자모 1개 오인식
  return isLine(raw)||isLine(raw.replace(/(으로|을|를|이|가|은|는|도|로|의)$/,''));
}
function voiceLineDir(tok){
  if(!tok) return 0;
  const x=String(tok).replace(/[,.!?~]+$/,'');
  const m=x.match(/^(올려|올리|업|내려|내리|다운)(?:해줘|해주세요|해요|해라|해|줘요|줘|요|라|봐|까|세요|주세요|줄래|줄까|놔|놓고|놓아|기|으로|고)?$/);
  if(m) return (m[1]==='올려'||m[1]==='올리'||m[1]==='업')?1:-1;
  if(x==='올림'||x==='올린다'||x==='위로') return 1;
  if(x==='내림'||x==='내린다'||x==='아래로') return -1;
  if(x.length>=2&&x.length<=3){
    if(jamoDist(x,'올려')<=1||jamoDist(x,'올리')<=1) return 1;
    if(jamoDist(x,'내려')<=1||jamoDist(x,'내리')<=1) return -1;
  }
  return 0;
}
function normalizeVoiceLineTactic(t,hold){
  const parts=t.split(' '), out=[];
  for(let i=0;i<parts.length;i++){
    const tok=parts[i];
    if(!tok||tok.indexOf('\uE000')>=0){ out.push(tok); continue; }
    // 한 토큰으로 붙어 들어온 형태: 라인업·라인올려·라인내리기·라인다운해 …
    if(tok.length>=3){
      const pre=tok.slice(0,2), rest=tok.slice(2);
      if(pre==='라인'||jamoDist(pre,'라인')<=1){
        const dir=voiceLineDir(rest);
        if(dir){ out.push(hold(dir>0?'라인 업':'라인 다운')); continue; }
      }
    }
    // 두 토큰: [라인] [올려] (사이에 '좀'·'더'·'살짝' 하나 허용)
    if(voiceLineWord(tok)){
      let j=i+1;
      if(parts[j]&&/^(좀|더|살짝)$/.test(parts[j])) j++;
      const dir=voiceLineDir(parts[j]);
      if(dir){ out.push(hold(dir>0?'라인 업':'라인 다운')); i=j; continue; }
    }
    out.push(tok);
  }
  return out.join(' ');
}
/* 음성인식이 "빼서"를 "에서"로 받아쓰는 오인식 보정 —
   문장 끝의 단독 '에서'(앞에 호명·수식어만 있는 경우)와 '전체에서'·'수비수에서'처럼 주어 뒤에 붙어 끝난 '에서'만
   '태클' 명령으로 바꾼다. '박스에서 패스'·'박스 에서' 같은 조사는 건드리지 않는다. */
const VOICE_ESEO_FILLER=/^(?:야|빨리|지금|좀|어서|얼른|와서)$/;
function voiceIsEseoSubjectTok(tok){
  if(/^(?:전체|다들|모두|모두들|전원)$/.test(tok)) return true;
  if(/^(?:수비수|수비진|수비|미드필더|미드|미들|중원|공격수|공격진|스트라이커|포워드|공격)$/.test(tok)) return true;
  if(/^\d{1,2}번$/.test(tok)) return true;
  for(const p of blue) if(tok===p.name) return true;
  return false;
}
function voiceFixEseoCommand(t,hold){
  if(t.indexOf('에서')<0) return t;
  const parts=t.split(' ');
  const lastI=parts.length-1, last=parts[lastI];
  if(last==='에서'){
    const prev=parts.slice(0,lastI);
    if(prev.every(x=>VOICE_ESEO_FILLER.test(x)||voiceIsEseoSubjectTok(x))){ parts[lastI]=hold('태클'); return parts.join(' '); }
    return t;
  }
  if(last.length>=3&&last.endsWith('에서')){
    const stem=last.slice(0,-2);
    if(voiceIsEseoSubjectTok(stem)){ parts[lastI]=stem+' '+hold('태클'); return parts.join(' '); }
  }
  return t;
}
function normalizeVoiceText(raw){
  let t=String(raw||'').trim().replace(/[.!?。！？]+$/,'').replace(/\s+/g,' ').trim();
  if(!t) return '';
  t=fixVoiceNumbers(t);
  const isSub=/나가/.test(t)&&/들어/.test(t);     // "철수 나가고 민호 들어가" 교체 문장은 명령 스냅을 건너뛴다
  const held=[];
  const hold=s=>{ held.push(s); return '\uE000'+(held.length-1)+'\uE001'; };
  t=normalizeVoicePlayerNames(t);                // '강태양쏴' 분리·이름 자모 스냅을 먼저
  if(!isSub) t=voiceFixEseoCommand(t,hold);      // "빼서" 오인식 '에서'(문장 끝 단독) → '태클'
  if(!isSub) t=normalizeVoiceLineTactic(t,hold); // '라인 올려'의 '올려'가 '패스'로 오스냅되지 않게 먼저 처리
  if(!isSub) t=normalizeVoiceCommandTokens(t,hold);
  if(!isSub) t=normalizeVoicePositions(t);
  t=t.replace(/\uE000(\d+)\uE001/g,(m,i)=>held[+i]||m);
  const dedup=[];
  for(const w of t.replace(/\s+/g,' ').trim().split(' ')){ if(w&&dedup[dedup.length-1]!==w) dedup.push(w); }
  return dedup.join(' ');
}
function normVoice(raw){ return normalizeVoiceText(raw); }
function voiceSubjectLabel(sub){
  if(!sub) return '';
  if(sub.team==='B') return sub.nums.map(n=>n+'번'+(blueByNum(n)?' '+blueByNum(n).name:'')).join(' · ');
  if(sub.team==='G') return VOICE_GRP_WORD[sub.grp]||sub.grp;
  return '전체';
}
/* 문장에서 명시적 주어(선수·포지션 그룹·전체)를 뽑는다 — parseAndRun의 주어 판정 순서와 동일 */
function voiceSubjectFromText(raw){
  const t=normVoice(raw); if(!t) return null;
  if(/전체|다들|모두|전원/.test(t)) return {team:'ALL',prefix:'전체',key:'ALL'};
  let grp=null;
  if(/수비수|수비진/.test(t)) grp='DF';
  else if(/미드필더|미드|중원/.test(t)) grp='MF';
  else if(/공격수|스트라이커/.test(t)) grp='FW';
  const numSrc=t.replace(/상대\s*\d{1,2}\s*번/g,' '); // '상대 N번'은 우리 선수 번호로 읽지 않는다
  const nums=[];
  const numM=numSrc.match(/(\d{1,2})\s*번/g);
  if(numM){
    for(const m of numM){
      const n=+m.match(/\d+/)[0];
      const p=blueByNum(n);
      if(p&&p.on&&!nums.includes(n)) nums.push(n);
    }
  }
  for(const alias in NAME_ALIAS){
    if(t.includes(alias)){
      const n=NAME_ALIAS[alias]; const p=blueByNum(n);
      if(p&&p.on&&!nums.includes(n)) nums.push(n);
    }
  }
  if(nums.length) return {team:'B',nums,prefix:nums.map(n=>n+'번').join(' '),key:'B:'+nums.join(',')};
  if(grp&&grpPlayers(grp).length) return {team:'G',grp,prefix:VOICE_GRP_WORD[grp],key:'G:'+grp};
  return null;
}
/* 문장 전체가 주어 하나뿐인지 ("9번", "강태양", "수비수", "미드", "공격수", "전체") */
function voiceParsePureSubject(raw){
  const t=normVoice(raw).replace(/\s+/g,'');
  if(!t) return null;
  if(/^(전체|다들|모두|전원|모두들)$/.test(t)) return {team:'ALL',prefix:'전체',key:'ALL'};
  if(/^(수비수|수비진)$/.test(t)) return grpPlayers('DF').length?{team:'G',grp:'DF',prefix:'수비수',key:'G:DF'}:null;
  if(/^(미드필더|미드|중원)$/.test(t)) return grpPlayers('MF').length?{team:'G',grp:'MF',prefix:'미드',key:'G:MF'}:null;
  if(/^(공격수|스트라이커)$/.test(t)) return grpPlayers('FW').length?{team:'G',grp:'FW',prefix:'공격수',key:'G:FW'}:null;
  const m=t.match(/^(\d{1,2})번(?:선수)?$/);
  if(m){ const n=+m[1]; const p=blueByNum(n); if(p&&p.on) return {team:'B',nums:[n],prefix:n+'번',key:'B:'+n}; return null; }
  for(const alias in NAME_ALIAS){
    if(t===alias){
      const n=NAME_ALIAS[alias]; const p=blueByNum(n);
      if(p&&p.on) return {team:'B',nums:[n],prefix:n+'번',key:'B:'+n};
    }
  }
  return null;
}
function voiceIsTeamTactic(t){
  if(/벌려|사이드|넓|좁혀|압축|좁게/.test(t)) return true;
  if(/라인/.test(t)&&/올려|올리|업|내려|내리|다운/.test(t)) return true;
  if(/압박|프레싱/.test(t)) return true;
  if(/원터치/.test(t)) return true;
  if(/(시간|볼키)/.test(t)&&/끌/.test(t)) return true;
  if(/지연|뺏지\s*말고|길만\s*막/.test(t)&&!/수비\s*집중/.test(t)) return true;
  if(/뺏어|빼서|태클/.test(t)&&!/뺏지\s*말고/.test(t)) return true; // 태클 지시 — 주어 없이도 성립(공 주변 3명 자동)
  return false;
}
function voiceIsTargetAction(t){
  if(/패스|찔러|돌려|슛|때려|슈팅|드리블|돌파|뺏어|빼앗|태클|마크|박스|칭찬|질책|잘했|좋아|훌륭|멋있|굿|최고|제대로|뭐하|혼나|정신|집중|왜그래|어이|막아|떨어/.test(t)) return true;
  if(/나가/.test(t)&&/들어/.test(t)) return true;
  return false;
}
/* 핵심 명령 단독 발화 판정 — 공 점유와 무관하게(공이 상대에게 있어도) interim에서 바로 실행한다.
   '슛/슛해/때려/슈팅' '패스/패스해/찔러/돌려' '드리블/돌파해' '뺏어/뺏기/빼서/빼앗/태클해'
   '압박/프레스/붙어/마크/지연' 등 + 앞 수식어(야·빨리·지금·좀·얼른·다…) + 끝맺음(해/라/야/줘)만 허용.
   '박스에서 패스'처럼 다른 말이 섞이면 false(기존 규칙대로 처리), '뺏지 말고'는 팀 전술(지연 수비)로만 간다. */
const VOICE_CORE_LEAD=/^(?:야|빨리|지금|좀|얼른|다|어서|당장|제발|그냥)$/;
const VOICE_CORE_CMD=/^(?:슛|슟|슈팅|슈|때려|패스|찔러|돌려|드리블|돌파|뺏어|뺏기|빼서|빼앗|태클|압박|프레스|붙어|마크|지연|수비|공격|전방압박|수비집중|지연수비)(?:해요|해줘|해라|해|라|야|줘)?$/;
function voiceIsCoreCommandNow(t){
  const toks=String(t||'').split(' ').filter(Boolean);
  let i=0;
  while(i<toks.length-1&&VOICE_CORE_LEAD.test(toks[i])) i++;
  if(i>=toks.length) return false;
  return VOICE_CORE_CMD.test(toks.slice(i).join(''));
}
/* interim/최종 문장이 실행 가능한 완성 명령인지 판정 (버프·상태 변경 없음) */
function voiceIsComplete(raw, callActive){
  const t=normVoice(raw); if(!t) return false;
  if(voiceParsePureSubject(t)) return false;
  const teamTac=voiceIsTeamTactic(t);
  const hasAction=teamTac||voiceIsTargetAction(t);
  if(!hasAction) return false;
  if(voiceSubjectFromText(t)) return true;   // 주어 + 명령
  if(teamTac) return true;                   // 주어 없이 성립하는 팀 전술
  // 주어 생략 패스·슛·드리블: 볼 캐리어가 자동 주어로 성립하면 완성 명령 (isFinal을 기다리지 않고 interim에서 즉시 실행)
  if(/패스|찔러|돌려|슛|때려|슈팅|드리블|돌파/.test(t)&&G.ctrl&&G.ctrl.team==='B'&&G.ctrl.on) return true;
  if(/뺏어|빼앗|태클/.test(t)) return true;   // 뺏기는 공에 가장 가까운 우리 선수가 자동 주어
  if(/수비\s*집중/.test(t)) return true;     // 파서가 수비수 라인으로 자동 처리
  if(callActive) return true;                // 호명 기억 + 맨 명령
  if(voiceIsCoreCommandNow(t)) return true;  // 핵심 명령 단독(오인식 포함)은 공 점유·호명 없이도 interim 즉시 실행
  return false;
}
function voiceTouchMatches(c){
  if(!c) return false;
  if(c.team==='B') return touch.team==='B'&&c.nums&&touch.num===c.nums[0];
  if(c.team==='G') return touch.team==='G'&&touch.grp===c.grp;
  return touch.team==null&&uiStage===2;
}
/* 1박자: 호명 즉시 응답 (말풍선·선택 링/화살표·2단계 UI·응답음) — 버프/쿨타임 없음 */
function voiceRespond(sub, origTx, normTx){
  if(!sub) return;
  clearVoiceCall();
  const c={team:sub.team,nums:sub.nums||null,grp:sub.grp||null,prefix:sub.prefix,key:sub.key,until:Date.now()+VOICE_CALL_TTL};
  voiceCall=c;
  voiceCallT=setTimeout(()=>{
    voiceCallT=null;
    if(voiceCall&&voiceCall.key===c.key){
      clearVoiceCall();
      if(voiceTouchMatches(c)) goStage1(); // 호명만 하고 명령이 없으면 선택 해제 (직접 바꾼 선택은 유지)
    }
  },VOICE_CALL_TTL+30);
  if(sub.team==='B'){ touch.team='B'; touch.num=sub.nums[0]; touch.grp=null; }
  else if(sub.team==='G'){ touch.team='G'; touch.num=null; touch.grp=sub.grp; }
  else { touch.team=null; touch.num=null; touch.grp=null; }
  uiStage=2; uiList=null;
  refreshTouchUI();
  const targets=sub.team==='B'?sub.nums.map(blueByNum).filter(Boolean)
    :sub.team==='G'?grpPlayers(sub.grp):onFieldBlue();
  for(const p of targets){
    if(!p) continue;
    let line;
    if(p.per==='투지형') line=pick(['네, 감독님!','듣고 있어요!']);
    else if(p.per==='유리멘탈') line=pick(['네!','듣고 있어요!']);
    else if(p.per==='독불장군') line=pick(['감독님!','네!']);
    else line=pick(['네!','듣고 있어요!','감독님!']);
    say(p,line,1.6);
  }
  initAudio(); sfx('confirm');
  const corr=origTx&&normTx&&origTx!==normTx ? '“'+origTx+'” → ' : '';
  toast('🎙 '+corr+voiceSubjectLabel(sub)+' 호명 — 명령을 말하세요');
}
function setMicUI(on){
  recOn=on;
  const b=$('btnMic');
  b.classList.toggle('listening',on);
  b.textContent=on?'⏹ 실시간 지휘 중':'🎤 말하기';
  b.setAttribute('aria-pressed',on?'true':'false');
  b.title=on?'듣는 중 — 눌러서 음성 지휘 종료':'눌러서 음성 지휘 시작';
}
/* Safari는 continuous=true 세션을 오래 두면 버퍼가 쌓여 뒷문장일수록 인식이 늦어진다 —
   명령 하나를 처리할 때마다 세션만 조용히 끊었다가 기존 onend→자동 재시작 경로로 새 세션을 붙인다.
   듣기 상태(recWantOn)는 유지하고, 이미 재시작 대기 중(rec=null)이거나 꺼졌으면 건너뛴다. */
function queueRecReset(){
  if(!recWantOn||!rec) return;
  if(recResetT) clearTimeout(recResetT); // 연속 명령은 마지막 명령 기준으로 한 번만
  recResetT=setTimeout(()=>{
    recResetT=null;
    if(!recWantOn||!rec) return;
    const r=rec;
    try{ r.onresult=null; r.onerror=null; }catch(e){} // 끊는 사이 들어오는 늦은 결과/오류로 중복 실행·토스트 방지
    try{
      if(typeof r.abort==='function') r.abort();
      else if(typeof r.stop==='function') r.stop();
    }catch(e){}
  },VOICE_RESET_MS);
}
function stopMic(){
  // 끄기 요청 즉시 상태를 먼저 끝내고(잔여 onresult/onend가 되살리지 못하게) 세션 핸들러를 비운 뒤 abort한다
  recWantOn=false;
  if(recRestartT){ clearTimeout(recRestartT); recRestartT=null; }
  if(recResetT){ clearTimeout(recResetT); recResetT=null; }
  recGen++;
  if(recPendingClear){ try{ recPendingClear(); }catch(e){} }
  recPendingClear=null;
  setMicUI(false);
  const r=rec; rec=null;
  if(r){
    try{ r.onresult=null; r.onerror=null; r.onend=null; }catch(e){}
    try{
      if(typeof r.abort==='function') r.abort();
      else if(typeof r.stop==='function') r.stop();
    }catch(e){
      try{ if(typeof r.stop==='function') r.stop(); }catch(err){}
    }
  }
  toast('🎙 실시간 지휘 종료'); sfx('micOff');
}
function launchRecSession(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){ recWantOn=false; setMicUI(false); toast('음성인식 미지원 환경 — 버튼으로 지시하세요'); return false; }
  if(!recWantOn) return false;
  let r;
  try{ r=new SR(); }catch(e){ recWantOn=false; setMicUI(false); toast('음성인식 시작 실패 — 버튼으로 지시하세요'); return false; }
  const gen=++recGen;
  if(recResetT){ clearTimeout(recResetT); recResetT=null; } // 이전 세션의 리셋 예약 정리
  const done=new Set();    // 처리 완료된 resultIndex (뒤늦은 isFinal 중복 실행 방지)
  const called=new Map();  // resultIndex → 이미 1박자 응답한 호명 key (중복 응답 방지)
  try{ r.lang='ko-KR'; r.continuous=true; r.interimResults=true; r.maxAlternatives=3; }catch(e){}
  // 한 문장 실행: 순수 호명이면 응답만, 명령이면 (명시 주어 또는 기억한 호명 + 명령) 실행
  const runUtterance=(tx,idx,orig)=>{
    const t=normalizeVoiceText(tx); if(!t) return;
    const origTx=String(orig==null?tx:orig).trim();
    const pure=voiceParsePureSubject(t);
    if(pure){
      if(called.get(idx)!==pure.key){ called.set(idx,pure.key); voiceRespond(pure,origTx,t); }
      return;
    }
    const subj=voiceSubjectFromText(t);
    const call=voiceCallLive();
    let raw=t, respSubj=null;
    if(subj){
      raw=t;
      if(called.get(idx)!==subj.key){ called.set(idx,subj.key); respSubj=subj; }
    }else if(call){
      // 호명 기억 + 맨 명령 결합. 선수 지목 + "수비 집중"은 파서가 수비 라인으로 새지 않게 "지연 수비"로 옮긴다
      let cmd=t;
      if(call.team==='B'&&/수비\s*집중/.test(cmd)) cmd=cmd.replace(/수비\s*집중/g,'지연 수비');
      raw=call.prefix+' '+cmd;
    }
    if(respSubj) voiceRespond(respSubj,origTx,t);
    const res=runCommand(raw);
    clearVoiceCall();
    queueRecReset(); // 명령 처리 완료 — 세션을 조용히 끊었다 다시 붙여 다음 문장 인식 지연을 막는다
    if(origTx&&origTx!==raw) toast('🎙 “'+origTx+'” → '+raw+(res?' · '+res:''));
    else toast('🎙 “'+raw+'”'+(res?' → '+res:''));
  };
  // 후보 0~2번(0~2순위)을 교정해 순서대로 검사: 가장 먼저 유효한 호명/명령으로 해석되는 후보를 채택
  const altTexts=res=>{
    const out=[];
    const n=Math.min((res&&res.length)||1,3);
    for(let a=0;a<n;a++){
      const raw=(res[a]&&res[a].transcript)||'';
      if(!raw) continue;
      const norm=normalizeVoiceText(raw);
      if(norm) out.push({orig:String(raw).trim(),norm});
    }
    return out;
  };
  const pickAlt=(alts,callActive)=>{
    let subjOnly=null;
    for(const a of alts){
      const pure=voiceParsePureSubject(a.norm);
      if(pure) return Object.assign({},a,{pure});
      const subj=voiceSubjectFromText(a.norm);
      if(voiceIsComplete(a.norm,callActive||!!subj)) return Object.assign({},a,{subj,complete:true});
      if(!subjOnly&&subj) subjOnly=Object.assign({},a,{subj,complete:false});
    }
    return subjOnly;
  };
  r.onresult=e=>{
    if(gen!==recGen) return;
    let interim='';
    try{
      const rs=e.results||[]; const from=e.resultIndex||0;
      for(let i=from;i<rs.length;i++){
        if(done.has(i)) continue;
        const res=rs[i]; if(!res) continue;
        const alts=altTexts(res);
        if(!alts.length) continue;
        const callActive=!!voiceCallLive();
        const best=pickAlt(alts,callActive);
        if(res.isFinal){
          done.add(i);
          const chosen=best||alts[0];
          runUtterance(chosen.norm,i,chosen.orig);
          continue;
        }
        // ── interim 실시간 처리 ──
        if(best&&best.pure){
          if(called.get(i)!==best.pure.key){ called.set(i,best.pure.key); voiceRespond(best.pure,best.orig,best.norm); }
          continue;
        }
        const pick=best||alts[0];
        const subj=pick.subj||voiceSubjectFromText(pick.norm);
        if(subj&&called.get(i)!==subj.key){
          called.set(i,subj.key);
          voiceRespond(subj,pick.orig,pick.norm); // 한 문장으로 이어 말해도 호명 응답을 먼저 1회
        }
        if(best&&best.complete){
          // 완성된 명령은 대기(450ms) 없이 즉시 실행. done에 넣어 뒤늦은 isFinal 중복 실행을 막는다
          done.add(i);
          runUtterance(pick.norm,i,pick.orig);
          continue;
        }
        interim=pick.norm;
      }
    }catch(err){}
    if(interim) toast('🎙 '+interim+'…');
  };
  r.onerror=e=>{
    if(gen!==recGen) return;
    const code=(e&&e.error)||'error';
    if(code==='not-allowed'||code==='service-not-allowed'){
      // 권한 거부: 무한 재시작하지 않고 즉시 깔끔히 종료
      recWantOn=false;
      if(recRestartT){ clearTimeout(recRestartT); recRestartT=null; }
      if(recResetT){ clearTimeout(recResetT); recResetT=null; }
      if(recPendingClear){ try{ recPendingClear(); }catch(e){} recPendingClear=null; }
      recGen++; rec=null;
      setMicUI(false);
      toast('마이크 권한이 없어요 — 브라우저 설정에서 허용해 주세요');
      try{ r.onresult=null; r.onerror=null; r.onend=null; }catch(e){}
      try{ if(typeof r.abort==='function') r.abort(); }catch(err){}
      return;
    }
    if(code==='no-speech'||code==='aborted') return; // onend에서 자동 재시작
    toast('음성인식 오류('+code+') — 다시 듣는 중');
  };
  r.onend=()=>{
    if(gen!==recGen) return;
    rec=null;
    if(recWantOn){
      if(!recRestartT){
        recRestartT=setTimeout(()=>{
          recRestartT=null;
          if(recWantOn&&!rec) launchRecSession();
        },VOICE_RESTART_MS);
      }
      if(!recOn) setMicUI(true);
    }else{
      setMicUI(false);
    }
  };
  rec=r;
  setMicUI(true);
  try{ r.start(); toast('🎙 실시간 지휘 중 — 말해 주세요'); sfx('micOn'); }
  catch(e){
    rec=null; recGen++;
    recWantOn=false; setMicUI(false);
    toast('음성인식 시작 실패 — 버튼으로 지시하세요');
    return false;
  }
  return true;
}
function startMic(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){ toast('음성인식 미지원 환경 — 버튼으로 지시하세요'); return; }
  if(recWantOn){ stopMic(); return; }
  recWantOn=true;
  initAudio();
  launchRecSession();
}

/* ================= render: pixel grid & cached dot sprites ================= */
const cv=$('cv'), ctx=cv.getContext('2d');
ctx.imageSmoothingEnabled=false;
let dpr=1, bgc=null;
let vScale=1, vW=100, vH=100; // CSS px per world unit, visible world size (units)
let sprScale=1;               // 선수·공 도트 스프라이트 배율: 폰 가로 기준(vScale≈3.52)에서 1배, 화면이 커질수록 정수 배(2x·3x…)로 선명하게 확대
let camX=FW/2, camY=FH/2;     // camera centre in world x / y
let rotated=false;            // 세로 뷰포트 → 앱 셸을 90도 회전해 가로 화면으로 고정
let topH=30, sideW=250, viewOffX=0; // 지휘부 폭·경기장 중심 오프셋(시안: 패널은 경기장 밖 솔리드 영역)                  // 상단 점수판 오버레이의 로컬 높이(CSS px) — 지휘부·미니맵이 그 아래에서 시작하게
function isPortraitViewport(){ return window.innerHeight > window.innerWidth; }
function applyOrientation(){
  rotated=isPortraitViewport();
  document.documentElement.classList.toggle('rot',rotated);
}
function tryLockLandscape(){
  // 지원 브라우저(안드로이드 등)에서는 네이티브 가로 잠금도 시도. 실패해도 CSS 회전으로 항상 가로 고정.
  try{
    const so=screen.orientation;
    if(so && typeof so.lock==='function'){
      const pr=so.lock('landscape');
      if(pr && typeof pr.catch==='function') pr.catch(()=>{});
    }
  }catch(e){}
}
function computeView(){
  const w=cv.width/dpr, h=cv.height/dpr;
  const pw=w; // 풀블리드: 경기장은 화면 전체 폭에 깔고 지휘부는 반투명 오버레이로 위에 뜬다
  viewOffX=0;
  // 실제 비율 경기장(210×136)이 화면에 보이는 배율: 세로는 FH의 1.4~2.1배(1.4*h/FH), 가로는 FW의 약 1.5배(1.5*w/FW)가 보이도록 줌아웃한다.
  // 두 조건 중 큰 배율을 써서 어떤 가로 비율에서도 화면이 경기장보다 좁아 공 추적 카메라가 움직인다.
  // 시안처럼 경기장 전체가 패널 왼쪽 영역에 들어오게 핏 + 살짝 줌(공 추적 여지)
  vScale=Math.min(pw/(FW+2*CAM_M), Math.max(200,h-16)/(FH+2*CAM_M))*0.985*2; // 카메라 2배 줌 (추적·클램프는 vW/vH 기준이라 그대로 동작)
  vW=w/vScale; vH=h/vScale;
  sprScale=Math.max(0.6, vScale/2.7); // 경기장과 같은 연속 배율 — 어떤 화면 크기에서도 캐릭터:경기장 비율 고정
}
function camLimits(){
  if(vW>=FW+2*CAM_M) return [FW/2,FW/2];
  return [vW/2-CAM_M, FW+CAM_M-vW/2];
}
function camLimitsY(){
  if(vH>=FH+2*CAM_M) return [FH/2,FH/2];
  return [vH/2-CAM_M, FH+CAM_M-vH/2];
}
function resize(){
  applyOrientation();
  dpr=Math.min(window.devicePixelRatio||1,2);
  const r=cv.getBoundingClientRect();
  // 회전 상태에서 getBoundingClientRect는 회전된 축 정렬 박스를 주므로, 캔버스 로컬 폭/높이는 맞바꿔 읽는다
  const cw=Math.max(1, rotated ? r.height : r.width);
  const ch=Math.max(1, rotated ? r.width : r.height);
  const w=Math.max(1,Math.round(cw*dpr)), h=Math.max(1,Math.round(ch*dpr));
  if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; }
  const appH=Math.round(rotated?window.innerWidth:window.innerHeight);
  document.documentElement.style.setProperty('--appH', appH+'px');
  document.documentElement.classList.toggle('compactH', appH<345);
  topH=$('topbar').offsetHeight||30;
  sideW=($('side').offsetWidth||250)+16;
  document.documentElement.style.setProperty('--sideW', sideW+'px');
  document.documentElement.style.setProperty('--topH', topH+'px');
  computeView();
  const lim=camLimits(); camX=clamp(camX,lim[0],lim[1]);
  const limY=camLimitsY(); camY=clamp(camY,limY[0],limY[1]);
  buildBg();
  try{ layoutTitleHint(); }catch(e){}
}
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',()=>{ tryLockLandscape(); setTimeout(resize,60); setTimeout(resize,250); });
if(window.visualViewport) window.visualViewport.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) resize(); });
function fieldToPx(x,y){
  const left=camX-vW/2, top=camY-vH/2;
  return {x:(x-left)*vScale+viewOffX, y:(y-top)*vScale};
}
function updateCamera(dt){
  const lim=camLimits(), limY=camLimitsY();
  const b=G.ball;
  const active=G.phase==='play'||G.phase==='golden';
  let tx=active? b.x+clamp((b.vx||0)*0.16,-10,10) : FW/2;
  let ty=active? b.y+clamp((b.vy||0)*0.25,-10,10) : FH/2;
  tx=clamp(tx,lim[0],lim[1]); ty=clamp(ty,limY[0],limY[1]);
  const k=G.freeze>0?1:1-Math.exp(-clamp(dt,0,0.05)*6);
  camX=clamp(camX+(tx-camX)*k,lim[0],lim[1]);
  camY=clamp(camY+(ty-camY)*k,limY[0],limY[1]);
}

/* ---- pixel font digits (3x5) & tiny sprite factory ---- */
const DIG={
'0':['111','101','101','101','111'],
'1':['010','110','010','010','111'],
'2':['111','001','111','100','111'],
'3':['111','001','111','001','111'],
'4':['101','101','111','001','001'],
'5':['111','100','111','001','111'],
'6':['111','100','111','101','111'],
'7':['111','001','010','010','010'],
'8':['111','101','111','101','111'],
'9':['111','101','111','001','111']
};
const HAIRS=['#2a1c14','#4a2f1a','#141414','#6b4423','#3a2a2a','#101014','#5a3b22','#241a2e','#3b2416','#20242c','#552b1b','#2f3a2a'];
function outlineCanvas(c,rgb){
  const g=c.getContext('2d'); const w=c.width,h=c.height;
  const id=g.getImageData(0,0,w,h); const d=id.data;
  const a=(x,y)=>(x<0||y<0||x>=w||y>=h)?0:d[(y*w+x)*4+3];
  const add=[];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(a(x,y)<40&&(a(x-1,y)>150||a(x+1,y)>150||a(x,y-1)>150||a(x,y+1)>150)) add.push([x,y]);
  }
  for(const [x,y] of add){ const i=(y*w+x)*4; d[i]=rgb[0]; d[i+1]=rgb[1]; d[i+2]=rgb[2]; d[i+3]=255; }
  g.putImageData(id,0,0);
}
function makePlayerSprite(team,num,role,pose){
  const W=24,H=32;
  const c=document.createElement('canvas'); c.width=W; c.height=H;
  const g=c.getContext('2d');
  const R=(x,y,w,h,col)=>{g.fillStyle=col; g.fillRect(x,y,w,h);};
  const T=team==='B'?{shirt:'#2b7de0',light:'#5dbcff',dark:'#174a96',short:'#f2f5f8',shortDark:'#c3ccd6'}
                    :{shirt:'#e0332b',light:'#ff7a6b',dark:'#961a16',short:'#8a1a14',shortDark:'#5e100c'};
  let shirt=T.shirt,light=T.light,dark=T.dark,short=T.short,shortDark=T.shortDark,numCol='#ffffff';
  if(role==='GK'){
    shirt=team==='B'?'#f2d81e':'#25c24e'; light=team==='B'?'#fff27a':'#6bf28c'; dark=team==='B'?'#b09a10':'#148236';
    short='#2a2e33'; shortDark='#171a1e'; numCol=team==='B'?'#3a3208':'#06280f';
  }
  const skins=[['#f2c9a0','#d6a377'],['#e8b58c','#c68f5e'],['#c98a5a','#a66a3e'],['#f6d3ae','#e0b183']];
  const [skin,skinDark]=skins[(num*3+(team==='B'?0:1))%skins.length];
  const hair=HAIRS[(num*7+(team==='B'?0:3))%HAIRS.length];
  const shoe='#14171c', sock=team==='B'?'#eef4fb':'#f6e8e8';
  const sockStripe=team==='B'?'#2b7de0':'#e0332b';
  // legs (poses: 0 stand, 1/2 run stride, 3 jump, 4 kick)
  const leg=(x,y,len,bend)=>{
    R(x,y,3,len,skin); R(x+2,y,1,len,skinDark);
    R(x,y+len-3,3,3,sock); R(x,y+len-3,3,1,sockStripe);
    R(x-1+bend,y+len,5,2,shoe); R(x-1+bend,y+len,5,1,'#3a4048');
  };
  if(pose===0){ leg(7,24,6,0); leg(14,24,6,0); }
  else if(pose===1){ leg(6,24,6,-1); R(14,24,3,3,skin); R(14,27,3,2,sock); R(15,29,5,2,shoe); }
  else if(pose===2){ leg(14,24,6,1); R(7,24,3,3,skin); R(7,27,3,2,sock); R(4,29,5,2,shoe); }
  else if(pose===3){ R(7,24,3,3,skin); R(14,24,3,3,skin); R(6,27,5,2,shoe); R(13,27,5,2,shoe); }
  else { leg(7,24,6,0); R(14,23,6,3,skin); R(18,22,3,3,sock); R(20,21,4,2,shoe); }
  // shorts with shading + side stripe
  R(6,20,12,5,short); R(6,20,12,1,shortDark); R(6,24,12,1,shortDark);
  R(6,20,1,5,sockStripe); R(17,20,1,5,sockStripe);
  if(pose===1||pose===2){ R(6,24,4,1,short); R(14,24,4,1,short); }
  // torso: gradient-ish shading, stripes, collar, hem
  R(6,10,12,10,shirt);
  R(6,10,3,10,light); R(15,10,3,10,dark);
  if(role!=='GK'){ R(9,11,2,8,dark); R(13,11,2,8,dark); R(10,11,1,8,light); }
  else { R(6,14,12,2,dark); }
  R(6,10,12,1,dark);
  R(9,10,6,2,'#ffffff'); R(10,11,4,1,dark); // collar V
  R(6,19,12,1,dark); // hem
  // arms: sleeves + forearms, pose-dependent
  const arm=(x,y,up)=>{
    R(x,y,3,5,dark); R(x,y,3,1,light); R(x,y+4,3,1,'#ffffff');
    if(up){ R(x,y-4,3,4,skin); R(x,y-5,3,1,skin); }
    else { R(x,y+5,3,4,skin); R(x+2,y+5,1,4,skinDark); R(x,y+9,3,1,skin); }
  };
  if(pose===3){ arm(3,10,true); arm(18,10,true); }
  else if(pose===4){ arm(3,11,false); arm(18,9,false); }
  else if(pose===1){ arm(3,10,false); arm(18,12,false); }
  else if(pose===2){ arm(3,12,false); arm(18,10,false); }
  else { arm(3,10,false); arm(18,10,false); }
  // shirt number (3x5 pixel digits, shadowed)
  const str=String(num); const nw=str.length*3+(str.length-1)*1;
  let nx=Math.floor((W-nw)/2); const ny=13;
  for(const ch of str){
    const gl=DIG[ch];
    if(gl) for(let r=0;r<5;r++) for(let cx=0;cx<3;cx++) if(gl[r][cx]==='1'){ R(nx+cx,ny+r+1,1,1,'rgba(0,0,0,0.45)'); R(nx+cx,ny+r,1,1,numCol); }
    nx+=4;
  }
  // head: hair with highlight, face, ears, neck
  R(10,9,4,2,skinDark); // neck
  R(6,4,1,3,skin); R(17,4,1,3,skin); // ears
  R(7,2,10,8,skin); R(15,2,2,8,skinDark);
  R(6,0,12,4,hair); R(6,0,12,1,'rgba(255,255,255,0.28)');
  R(6,3,2,4,hair); R(16,3,2,4,hair);
  R(7,4,10,1,hair); // fringe
  if(num%3===0){ R(11,0,2,2,hair); } // tuft variation
  R(9,6,2,2,'#1a1410'); R(13,6,2,2,'#1a1410'); // eyes
  R(9,6,1,1,'#ffffff'); R(13,6,1,1,'#ffffff');
  R(11,8,2,1,skinDark); // nose/mouth shadow
  R(8,8,2,1,'rgba(240,140,120,0.55)'); R(14,8,2,1,'rgba(240,140,120,0.55)'); // cheeks
  outlineCanvas(c,[6,14,10]);
  return c;
}
/* 슬라이딩 태클 전용 스프라이트 — 옆모습 비트맵, 오른쪽으로 발 뻗은 자세 (36x20) */
const KICK_IMG=new Image();
KICK_IMG.src="DATA_URI";
const JMP_IMG=new Image();
JMP_IMG.src="DATA_URI";
// 8방향 픽셀 스트립 (walk 4프레임/idle 2프레임, 셀 26x48, 발=하단) — 좌측은 플립 파생
const WALK_STRIPS={}, IDLE_STRIPS={};
WALK_STRIPS.S=new Image();
WALK_STRIPS.S.src="DATA_URI";
IDLE_STRIPS.S=new Image();
IDLE_STRIPS.S.src="DATA_URI";
WALK_STRIPS.SE=new Image();
WALK_STRIPS.SE.src="DATA_URI";
IDLE_STRIPS.SE=new Image();
IDLE_STRIPS.SE.src="DATA_URI";
WALK_STRIPS.E=new Image();
WALK_STRIPS.E.src="DATA_URI";
IDLE_STRIPS.E=new Image();
IDLE_STRIPS.E.src="DATA_URI";
WALK_STRIPS.NE=new Image();
WALK_STRIPS.NE.src="DATA_URI";
IDLE_STRIPS.NE=new Image();
IDLE_STRIPS.NE.src="DATA_URI";
WALK_STRIPS.N=new Image();
WALK_STRIPS.N.src="DATA_URI";
IDLE_STRIPS.N=new Image();
IDLE_STRIPS.N.src="DATA_URI";
const THROW_IMG=new Image();
THROW_IMG.src="DATA_URI";
const RUN_STRIP=new Image();
RUN_STRIP.src="DATA_URI";
/* ===== 팀별 치비 스프라이트 15종 — B: 우리팀(블루) 10번(mini-apps/chibi-preview/sprites), R: 상대팀(레드)(downloads/chibi-red-15/sprites) =====
   128×128 셀 · 접지선 y125. 기존 strips96은 96px 셀×32/96로 캐릭터가 화면 32px이고 발바닥이 셀 바닥 —
   치비는 실측 캐릭터 키 120px이므로 32/120, 아래 3px(125~127) 빈 여백을 잘라 캔버스 바닥=발바닥으로 맞춘다. */
const CHIBI_CELL=128, CHIBI_FOOT=125, CHIBI_K=32/120;
const CHIBI_SHEETS={
  B:{
  idle:{src:"DATA_URI",f:8,ms:150},
  kick:{src:"DATA_URI",f:3,ms:[220,180,320]},
  walk_S:{src:"DATA_URI",f:4,ms:180},
  walk_SE:{src:"DATA_URI",f:4,ms:180},
  walk_E:{src:"DATA_URI",f:4,ms:180},
  walk_NE:{src:"DATA_URI",f:4,ms:180},
  walk_N:{src:"DATA_URI",f:4,ms:180},
  run_S:{src:"DATA_URI",f:4,ms:110},
  run_SE:{src:"DATA_URI",f:6,ms:90},
  run_E:{src:"DATA_URI",f:6,ms:90},
  run_NE:{src:"DATA_URI",f:6,ms:90},
  run_N:{src:"DATA_URI",f:4,ms:110},
  jump_header:{src:"DATA_URI",f:4,ms:130},
  slide:{src:"DATA_URI",f:4,ms:120},
  throwin:{src:"DATA_URI",f:3,ms:[150,130,160]},
  },
  R:{ // 상대팀(레드) 치비 — 블루와 같은 128×128 셀·접지선 y125·15종, 빨강 치환 없이 원본 색 그대로
  idle:{src:"DATA_URI",f:8,ms:150},
  kick:{src:"DATA_URI",f:3,ms:[220,180,320]},
  walk_S:{src:"DATA_URI",f:4,ms:180},
  walk_SE:{src:"DATA_URI",f:4,ms:180},
  walk_E:{src:"DATA_URI",f:4,ms:180},
  walk_NE:{src:"DATA_URI",f:4,ms:180},
  walk_N:{src:"DATA_URI",f:4,ms:180},
  run_S:{src:"DATA_URI",f:4,ms:110},
  run_SE:{src:"DATA_URI",f:6,ms:90},
  run_E:{src:"DATA_URI",f:6,ms:90},
  run_NE:{src:"DATA_URI",f:6,ms:90},
  run_N:{src:"DATA_URI",f:4,ms:110},
  jump_header:{src:"DATA_URI",f:4,ms:130},
  slide:{src:"DATA_URI",f:4,ms:120},
  throwin:{src:"DATA_URI",f:3,ms:[150,130,160]},
  }};
const CHIBI_LOADED={B:0,R:0}, CHIBI_TOTAL={B:Object.keys(CHIBI_SHEETS.B).length,R:Object.keys(CHIBI_SHEETS.R).length}; // 팀별 로드 수
for(const tm in CHIBI_SHEETS){ for(const k in CHIBI_SHEETS[tm]){ const sh=CHIBI_SHEETS[tm][k]; sh.img=new Image(); sh.img.onload=()=>{CHIBI_LOADED[tm]++;}; sh.img.src=sh.src; } }
function chibiTeam(p){ return p&&p.team==='B'?'B':'R'; } // 블루 외 전원(레드·골키퍼 포함)은 레드 치비
function chibiReady(team){ team=(team==='B')?'B':'R'; return CHIBI_LOADED[team]>=CHIBI_TOTAL[team]; }
function chibiFrame(team,key,fi,flip){
  const set=CHIBI_SHEETS[team]||CHIBI_SHEETS.B, sh=set[key];
  if(!sh||!sh.img.complete||!sh.img.naturalWidth) return null;
  const n=sh.f; fi=((fi%n)+n)%n;
  const ck='cb'+team+key+fi+(flip?'f':'');
  let c=spriteCache.get(ck);
  if(!c){
    c=document.createElement('canvas'); c.width=CHIBI_CELL; c.height=CHIBI_FOOT;
    const g=c.getContext('2d'); g.imageSmoothingEnabled=false;
    if(flip){ g.translate(CHIBI_CELL,0); g.scale(-1,1); }
    g.drawImage(sh.img, fi*CHIBI_CELL, 0, CHIBI_CELL, CHIBI_FOOT, 0, 0, CHIBI_CELL, CHIBI_FOOT);
    c.cb=true; c.scaleFix=CHIBI_K;
    spriteCache.set(ck,c);
  }
  return c;
}
function chibiAtProgress(team,key,prog){ // 프레임별 지속시간(ms) 배열이면 누적 시간으로, 상수면 균등 분할
  const sh=CHIBI_SHEETS[team][key]; const p=Math.max(0,Math.min(0.9999,prog));
  if(Array.isArray(sh.ms)){ let t=p*sh.ms.reduce((a,b)=>a+b,0); for(let i=0;i<sh.f;i++){ if(t<sh.ms[i]) return i; t-=sh.ms[i]; } return sh.f-1; }
  return Math.min(sh.f-1, Math.floor(p*sh.f));
}
function sliceFrame(img,nf,i,red,flip){ // 스트립에서 프레임 하나 — scaleFix로 화면 크기 보정
  const nh=img.naturalHeight, cw=Math.round(img.naturalWidth/nf);
  const c=document.createElement('canvas'); c.width=cw; c.height=nh;
  const g=c.getContext('2d');
  if(flip){ g.translate(cw,0); g.scale(-1,1); }
  g.drawImage(img, i*cw, 0, cw, nh, 0, 0, cw, nh);
  if(red){
    const id=g.getImageData(0,0,cw,256), d=id.data;
    for(let k=0;k<d.length;k+=4){
      if(d[k+3]>0&&d[k+2]>100&&d[k+2]>d[k]+30){ const v=d[k+2]/255;
        d[k]=Math.min(255,224*v*1.1); d[k+1]=51*v+15; d[k+2]=43*v+12; }
    }
    g.putImageData(id,0,0);
  }
  c.scaleFix=32/nh;
  return c;
}
function updateFacing(p){ // 실제 이동 방향 추론 — 레드 기존 경로와 블루 치비가 공유 (렌더 전용, 슬라이딩 중엔 갱신 안 함)
  if(p.slideT>0||p.downT>0) return false;
  // 실제 이동 방향 = 실제 변위: 최근 0.45초간 위치 변화가 임계 이상일 때만 방향 갱신 — 의도(속도)가 아니라 몸이 실제로 간 방향
  if(!p.hist)p.hist=[];
  p.hist.push({t:absT,x:p.x,y:p.y});
  while(p.hist.length>2&&p.hist[0].t<absT-0.45)p.hist.shift();
  if(p.hist.length>2){
    const h0=p.hist[0], mdx=p.x-h0.x, mdy=p.y-h0.y;
    if(Math.hypot(mdx,mdy)>1.2){
      const ax=Math.abs(mdx),ay=Math.abs(mdy);
      // 8방향 섹터 양자화 + 히스테리시스: 인접 섹터로만 전환 가능 — 절대 반대편으로 안 돔 (클래식 게임 방식)
      const ang=Math.atan2(mdy,mdx)*180/Math.PI, snap=a=>Math.round(a/45)*45;
      if(p.dir8===undefined)p.dir8=snap(ang);
      else{
        let diff=ang-p.dir8;
        while(diff>180)diff-=360; while(diff<-180)diff+=360;
        if(Math.abs(diff)>40.5&&absT-(p.dirT||0)>0.09){ // 스텝당 90ms — 실제 선회는 0.2~0.4초에 걸쳐 회전하듯 따라감
          p.dir8+=diff>0?45:-45;
          if(p.dir8>180)p.dir8-=360; else if(p.dir8<-180)p.dir8+=360;
          p.dirT=absT;
        }
      }
      const sec=(((p.dir8%360)+360)%360)/45;
      if(sec===0){p.vmode='E';p.face=1;}
      else if(sec===4){p.vmode='E';p.face=-1;}
      else if(sec===1){p.vmode='SE';p.face=1;}
      else if(sec===3){p.vmode='SE';p.face=-1;}
      else if(sec===2){p.vmode='S';p.face=1;}
      else if(sec===7){p.vmode='NE';p.face=1;}
      else if(sec===5){p.vmode='NE';p.face=-1;}
      else {p.vmode='N';p.face=1;}
    }
  }
  if(!p.vmode){p.vmode='E';p.face=1;}
  return true;
}
function motionSprite(p){ // 우선순위: 슬라이딩(기존 경로) > 킥 > 점프 > 이동(방향별) — 해당 없으면 null
  if(!updateFacing(p)) return null;
  const flip=(p.face||1)<0;
  const red=p.team==='R', gk=p.role==='GK'?'G':'';
  const grab=(img,nf,fi,fl,tag)=>{
    if(!img.complete||!img.naturalWidth)return null;
    const key=p.team+gk+p.num+tag+fi+(fl?'f':'');
    let s=spriteCache.get(key);
    if(!s){ s=sliceFrame(img,nf,fi,red,fl); spriteCache.set(key,s); }
    return s;
  };
  if(G.setPiece&&G.setPiece.type==='kickin'&&G.setPiece.taker===p){ const s=grab(THROW_IMG,1,0,false,'th'); if(s)return s; }
  if(p.kickAnim>0){ const s=grab(KICK_IMG,1,0,flip,'ki'); if(s)return s; }
  if(p.z>0.12){ const s=grab(JMP_IMG,1,0,flip,'jp'); if(s)return s; }
  const spd=Math.hypot(p.vx,p.vy);
  if(spd>2.2){
    const hz=p.sprint?12:6;
    const fi=Math.floor(absT*hz+p.num*0.37)%4;
    const img=(p.sprint&&p.vmode==='E'&&RUN_STRIP.complete&&RUN_STRIP.naturalWidth)?RUN_STRIP:(WALK_STRIPS[p.vmode]||WALK_STRIPS.E);
    const fl=(p.vmode==='S'||p.vmode==='N')?false:flip;
    const s=grab(img,4,fi,fl,p.vmode+(p.sprint?'r':'w'));
    if(s)return s;
  }
  return null;
}
/* ===== 팀별 치비 상태별 프레임 선택 — 블루(B)·레드(R) 동일 규칙, 레드는 sliceFrame 빨강 치환 없이 PNG 원본 색 그대로 ===== */
function chibiSprite(p){
  const tm=chibiTeam(p), SET=CHIBI_SHEETS[tm];
  if(!chibiReady(tm)) return null;
  if(p.slideT>0||p.downT>0) return null; // 슬라이딩·쓰러짐은 슬라이딩 분기에서 그림
  updateFacing(p);
  const flip=(p.face||1)<0, vm=p.vmode||'S';
  if(G.setPiece&&G.setPiece.type==='kickin'&&G.setPiece.taker===p){ // 드로인 3F
    const sp=G.setPiece;
    if(sp.t0===undefined) sp.t0=Math.max(sp.t,0.01);
    const f=chibiFrame(tm,'throwin',chibiAtProgress(tm,'throwin',1-Math.max(0,Math.min(1,sp.t/sp.t0))),flip); if(f) return f;
  }
  if(p.kickAnim>0){ // 킥 3F — 기존 kickAnim(0.14초) 진행률에 맞춰 재생
    const f=chibiFrame(tm,'kick',chibiAtProgress(tm,'kick',1-Math.max(0,p.kickAnim)/0.14),flip); if(f) return f;
  }
  if(p.z>0.12){ // 점프/헤더 4F — 체공 0.508초≈4F×130ms, vz로 상승·정점·하강 투영 (정면 3/4 아트라 반전 없이 등번호 유지)
    const prog=Math.max(0,Math.min(1,(1-p.vz/JUMP_V)/2));
    const f=chibiFrame(tm,'jump_header',Math.min(3,Math.floor(prog*4)),false); if(f) return f;
  }
  const spd=Math.hypot(p.vx,p.vy);
  if(spd>2.2){
    const side=(vm==='S'||vm==='N')?false:flip; // 기존 규칙: 정면(S)·후면(N)은 반전 없음, 측면·대각만 좌우 플립
    if(p.sprint){ // 달리기 — 5방향 시트, SE·E·NE 6F(90ms), S·N 4F(110ms)
      const key=SET['run_'+vm]?'run_'+vm:'run_E', sh=SET[key];
      const fi=Math.floor(absT*1000/(sh.ms||90)+p.num*0.37)%sh.f;
      const f=chibiFrame(tm,key,fi,side); if(f) return f;
    } else { // 걷기 — 5방향 시트 각 4F(180ms)
      const key=SET['walk_'+vm]?'walk_'+vm:'walk_E', sh=SET[key];
      const fi=Math.floor(absT*1000/(sh.ms||180)+p.num*0.37)%sh.f;
      const f=chibiFrame(tm,key,fi,side); if(f) return f;
    }
  }
  const idlFlip=(vm==='S'||vm==='N')?false:flip; // 대기 8F(150ms) — 호흡·깜빡임 내장
  return chibiFrame(tm,'idle',Math.floor(absT*1000/150+p.num*0.37)%8,idlFlip);
}
function chibiSlideFrame(p){ // 슬라이딩 4F(120ms) — slideT 진행률, 쓰러진(downT) 동안은 마지막 감속 프레임
  const tm=chibiTeam(p);
  if(!chibiReady(tm)) return null;
  const fi=p.slideT>0?chibiAtProgress(tm,'slide',1-Math.max(0,Math.min(1,p.slideT/0.55))):3;
  return chibiFrame(tm,'slide',fi,false);
}
const SLIDE_IMG_B=new Image(), SLIDE_IMG_R=new Image();
SLIDE_IMG_B.onload=SLIDE_IMG_R.onload=()=>{ try{ for(const k of [...spriteCache.keys()]) if(k.endsWith('_slide')) spriteCache.delete(k); }catch(e){} };
SLIDE_IMG_B.src="DATA_URI";
SLIDE_IMG_R.src="DATA_URI";
const SLIDE_BITS=[
'..HHHHHH............................',
'.HHFFFFFH...........................',
'.HFFFFFFF...........................',
'.HFFFFFEF...........................',
'.HHFFFFFf...........................',
'...ff...............................',
'......LLLTT.........................',
'....DDLLTTTT...................oooo.',
'.FFFFF..LLTTT...........CCCCCCCOOOO.',
'FFff......DTTTPPPPFFFFFFSSSSSSSOOOO.',
'...........DpPPPPPFFFFFFfffffff.....',
'............PPPPPPffffff............',
'............ppFFFFFF................',
'..............FFFFFFF...............',
'......OOOO...ff.....FF..............',
'......OOOOSSSSSSSSSS................',
'......OOOOffffffffff................',
'....................................',
'....................................',
'....................................'
];
function makeSlideSprite(team,num,role){
  const W=72,H=32;
  const c=document.createElement('canvas'); c.width=W; c.height=H;
  const g=c.getContext('2d');
  const T=team==='B'?{shirt:'#2b7de0',light:'#5dbcff',dark:'#174a96',short:'#f2f5f8',shortDark:'#c3ccd6'}
                    :{shirt:'#e0332b',light:'#ff7a6b',dark:'#961a16',short:'#8a1a14',shortDark:'#5e100c'};
  let shirt=T.shirt,light=T.light,dark=T.dark,short=T.short,shortDark=T.shortDark;
  if(role==='GK'){
    shirt=team==='B'?'#f2d81e':'#25c24e'; light=team==='B'?'#fff27a':'#6bf28c'; dark=team==='B'?'#b09a10':'#148236';
    short='#2a2e33'; shortDark='#171a1e';
  }
  const skins=[['#f2c9a0','#d6a377'],['#e8b58c','#c68f5e'],['#c98a5a','#a66a3e'],['#f6d3ae','#e0b183']];
  const [skin,skinDark]=skins[(num*3+(team==='B'?0:1))%skins.length];
  const pal={
    H:HAIRS[(num*7+(team==='B'?0:3))%HAIRS.length],
    F:skin, f:skinDark, E:'#1a1410',
    T:shirt, L:light, D:dark, P:short, p:shortDark,
    S:team==='B'?'#eef4fb':'#f6e8e8', C:team==='B'?'#2b7de0':'#e0332b',
    O:'#14171c', o:'#3a4048'
  };
  const simg=(team==='B'?SLIDE_IMG_B:SLIDE_IMG_R);
  if(simg.complete&&simg.naturalWidth>0){ c.width=simg.naturalWidth; c.height=simg.naturalHeight; const g2=c.getContext('2d'); g2.imageSmoothingEnabled=false; g2.drawImage(simg,0,0); outlineCanvas(c,[6,14,10]); return c; }
  for(let y=0;y<H;y++){ const row=SLIDE_BITS[y];
    for(let x=0;x<W;x++){ const ch=row[x];
      if(ch!=='.'&&pal[ch]){ g.fillStyle=pal[ch]; g.fillRect(x,y,1,1); }
    }
  }
  outlineCanvas(c,[6,14,10]);
  return c;
}
function makeBallFrames(){
  const frames=[];
  for(let f=0;f<8;f++){
    const c=document.createElement('canvas'); c.width=11; c.height=11; const g=c.getContext('2d');
    const ang=f*Math.PI/4;
    for(let py=0;py<11;py++)for(let px=0;px<11;px++){
      const dx=px-5, dy=py-5; const r=Math.hypot(dx,dy);
      if(r>5.45) continue;
      let col;
      if(r>4.4) col='#141414';
      else{
        const rx=dx*Math.cos(-ang)-dy*Math.sin(-ang), ry=dx*Math.sin(-ang)+dy*Math.cos(-ang);
        let dark=Math.hypot(rx,ry)<1.25;
        if(!dark){ for(const sx of [-3.2,3.2]){ if(Math.hypot(rx-sx,ry)<1.25){ dark=true; break; } } }
        col=dark?'#171717':'#f7f3e3';
      }
      g.fillStyle=col; g.fillRect(px,py,1,1);
    }
    frames.push(c);
  }
  return frames;
}
const BALL_FRAMES=makeBallFrames();
const spriteCache=new Map();
function poseOf(p){
  if(p.z>0.12) return 3;
  if(p.kickAnim>0) return 4;
  const sp=Math.hypot(p.vx,p.vy);
  if(sp>2.2){
    const hz=p.sprint?12:4; // fixed cadence: walk 4Hz stride, sprint 12Hz (no speed-jitter frame flips)
    return 1+(Math.floor(absT*hz+p.num*0.37)&1);
  }
  return 0;
}
function getSprite(p){
  const pose=poseOf(p);
  const key=p.team+(p.role==='GK'?'G':'')+p.num+'_'+pose;
  let s=spriteCache.get(key);
  if(!s){ s=makePlayerSprite(p.team,p.num,p.role,pose); spriteCache.set(key,s); }
  return s;
}
function getSlideSprite(p){
  const key=p.team+(p.role==='GK'?'G':'')+p.num+'_slide';
  let s=spriteCache.get(key);
  if(!s){ s=makeSlideSprite(p.team,p.num,p.role); spriteCache.set(key,s); }
  return s;
}


/* 생성 텍스처: 잔디·관중 (data URI, 로드되면 배경 재빌드) */
const GRASS_IMG=new Image(), CROWD_IMG=new Image();
GRASS_IMG.onload=()=>{ try{buildBg();}catch(e){} };
CROWD_IMG.onload=()=>{ try{buildBg();}catch(e){} };
GRASS_IMG.src="DATA_URI";
CROWD_IMG.src="DATA_URI";

/* ---- pitch backdrop (cached, redrawn on resize) ---- */
function buildBg(){
  const pu=vScale*dpr;
  const bw=Math.max(1,Math.round((FW+2*CAM_M)*pu)), bh=Math.max(1,Math.round((FH+2*CAM_M)*pu));
  if(!bgc) bgc=document.createElement('canvas');
  bgc.width=bw; bgc.height=bh;
  const c=bgc.getContext('2d');
  c.setTransform(pu,0,0,pu,CAM_M*pu,CAM_M*pu);
  c.fillStyle='#050f22'; c.fillRect(-CAM_M,-CAM_M,FW+2*CAM_M,FH+2*CAM_M);
  // 관중석 텍스처 띠 (상·하) + 광고판
  if(CROWD_IMG.complete&&CROWD_IMG.naturalWidth){
    const cw=52; // world units per tile
    for(let x=-CAM_M,i=0;x<FW+CAM_M;x+=cw,i++){
      c.save();
      if(i%2){ c.translate(x+cw,0); c.scale(-1,1); c.drawImage(CROWD_IMG,0,-CAM_M,cw,CAM_M-2.2); }
      else c.drawImage(CROWD_IMG,x,-CAM_M,cw,CAM_M-2.2);
      c.restore();
      c.save();
      if(i%2){ c.translate(x+cw,0); c.scale(-1,1); c.drawImage(CROWD_IMG,0,FH+2.2,cw,CAM_M-2.2); }
      else c.drawImage(CROWD_IMG,x,FH+2.2,cw,CAM_M-2.2);
      c.restore();
    }
    c.fillStyle='rgba(3,10,26,0.28)';
    c.fillRect(-CAM_M,-CAM_M,FW+2*CAM_M,CAM_M-2.2); c.fillRect(-CAM_M,FH+2.2,FW+2*CAM_M,CAM_M-2.2);
  }
  {
    const ads=[['#1555a8','보이스 감독'],['#0b3636','🎤 목소리로 지휘하라!'],['#7a1612','함께 외쳐라!'],['#123a6b','감독의 목소리, 팀의 심장']];
    const aw=FW/8;
    c.textAlign='center'; c.textBaseline='middle';
    for(let i=0;i<8;i++){
      const [col,txt]=ads[i%4];
      for(const yy of [-2.2,FH]){
        const grd=c.createLinearGradient(0,yy,0,yy+2.2);
        grd.addColorStop(0,col); grd.addColorStop(1,'#04101f');
        c.fillStyle=grd; c.fillRect(i*aw+0.15,yy,aw-0.3,2.2);
        c.strokeStyle='rgba(160,210,255,0.5)'; c.lineWidth=0.12; c.strokeRect(i*aw+0.15,yy,aw-0.3,2.2);
        c.fillStyle='rgba(255,255,255,0.95)'; c.font='800 1.35px NeoDunggeunmo, Pretendard, sans-serif';
        c.fillText(txt,i*aw+aw/2,yy+1.12);
      }
    }
    // 좌·우 여백: 어두운 관중 그라데이션 + 세로 광고판
    for(const xx of [-CAM_M,FW]){
      const grd=c.createLinearGradient(xx,0,xx+CAM_M,0);
      grd.addColorStop(0,'#0a1e3c'); grd.addColorStop(1,'#123a1e');
      c.fillStyle=grd; c.fillRect(xx,0,CAM_M,FH);
    }
  }
  // mowing stripes (시안: 밝은 잔디)
  const sw=FW/18;
  for(let i=0;i<18;i++){
    c.fillStyle=i%2?'#41b84b':'#31963a';
    c.fillRect(i*sw,0,sw,FH);
  }
  // 잔디 텍스처 오버레이
  if(GRASS_IMG.complete&&GRASS_IMG.naturalWidth){
    c.save();
    c.globalAlpha=0.42; c.globalCompositeOperation='overlay';
    const tile=30;
    for(let x=0;x<FW;x+=tile) for(let y=0;y<FH;y+=tile) c.drawImage(GRASS_IMG,x,y,tile,tile);
    c.restore();
    c.save();
    c.globalAlpha=0.16;
    const tile2=17;
    for(let x=-8;x<FW;x+=tile2) for(let y=-6;y<FH;y+=tile2) c.drawImage(GRASS_IMG,x,y,tile2,tile2);
    c.restore();
  }
  // floodlight glow + vignette (시안 조명)
  for(const [gx,gy] of [[0,0],[FW,0],[0,FH],[FW,FH]]){
    const fg=c.createRadialGradient(gx,gy,4,gx,gy,FW*0.42);
    fg.addColorStop(0,'rgba(190,225,255,0.20)'); fg.addColorStop(1,'rgba(190,225,255,0)');
    c.fillStyle=fg; c.fillRect(0,0,FW,FH);
  }
  const glow=c.createRadialGradient(FW/2,FH/2,10,FW/2,FH/2,FW*0.62);
  glow.addColorStop(0,'rgba(255,255,220,0.13)'); glow.addColorStop(0.72,'rgba(0,0,0,0)'); glow.addColorStop(1,'rgba(0,10,4,0.30)');
  c.fillStyle=glow; c.fillRect(0,0,FW,FH);
  // pixel grass speckle (deterministic)
  let seed=1337; const rng=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
  for(let i=0;i<900;i++){
    const x=rng()*FW, y=rng()*FH;
    c.fillStyle=rng()<0.5?'rgba(255,255,255,0.05)':'rgba(0,0,0,0.10)';
    c.fillRect(Math.floor(x*2)/2, Math.floor(y*2)/2, 0.5, 0.5);
  }
  // chalk lines
  c.strokeStyle='rgba(255,255,255,0.95)'; c.lineWidth=Math.max(0.45,2/pu); c.shadowColor='rgba(255,255,255,0.55)'; c.shadowBlur=3;
  const ln=(x1,y1,x2,y2)=>{c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();};
  c.strokeRect(0,0,FW,FH);
  ln(FW/2,0,FW/2,FH);
  c.beginPath(); c.arc(FW/2,FH/2,CIRCLE_R,0,Math.PI*2); c.stroke();
  c.beginPath(); c.arc(FW/2,FH/2,0.75,0,Math.PI*2); c.fillStyle='rgba(255,255,255,0.92)'; c.fill();
  c.strokeRect(0,FH/2-PEN_W,PEN_D,PEN_W*2); c.strokeRect(FW-PEN_D,FH/2-PEN_W,PEN_D,PEN_W*2); // penalty boxes
  c.strokeRect(0,FH/2-SIX_W,SIX_D,SIX_W*2); c.strokeRect(FW-SIX_D,FH/2-SIX_W,SIX_D,SIX_W*2); // six-yard boxes
  c.beginPath(); c.arc(PEN_SPOT,FH/2,0.65,0,7); c.fill(); c.beginPath(); c.arc(FW-PEN_SPOT,FH/2,0.65,0,7); c.fill();
  // 묶음16 페널티 아크(D): 박스 바깥으로 나온 부분만
  const arcA=Math.acos((PEN_D-PEN_SPOT)/CIRCLE_R);
  c.beginPath(); c.arc(PEN_SPOT,FH/2,CIRCLE_R,-arcA,arcA); c.stroke();
  c.beginPath(); c.arc(FW-PEN_SPOT,FH/2,CIRCLE_R,Math.PI-arcA,Math.PI+arcA); c.stroke();
  // corner arcs
  c.beginPath(); c.arc(0,0,1.6,0,Math.PI/2); c.stroke();
  c.beginPath(); c.arc(FW,0,1.6,Math.PI/2,Math.PI); c.stroke();
  c.beginPath(); c.arc(0,FH,1.6,-Math.PI/2,0); c.stroke();
  c.beginPath(); c.arc(FW,FH,1.6,Math.PI,Math.PI*1.5); c.stroke();
  c.shadowBlur=0;
  c.setTransform(1,0,0,1,0,0);
}

function rrect(x,y,w2,h2,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w2,y,x+w2,y+h2,r);ctx.arcTo(x+w2,y+h2,x,y+h2,r);ctx.arcTo(x,y+h2,x,y,r);ctx.arcTo(x,y,x+w2,y,r);ctx.closePath();}
function drawMini(w,h){
  // 치비 액자형 미니맵: 화면 왼쪽 위, 점수판(#topbar top:10px)과 같은 높이 — 중앙 점수판 옆 빈 공간 활용 (1600x900 기준 330x214, 여백 16)
  const ms=clamp(Math.min(w/1600,h/900),0.5,1.2);
  const mw=Math.round(310*ms), mh=Math.round(194*ms), pad=Math.round(10*ms);
  const mx=Math.round(16*ms)+pad, my=Math.round(10)+pad;
  const px=x=>mx+clamp(x/FW,0,1)*mw, py=y=>my+clamp(y/FH,0,1)*mh;
  ctx.save();
  rrect(mx-pad+Math.round(4*ms),my-pad+Math.round(6*ms),mw+pad*2,mh+pad*2,Math.round(22*ms));
  ctx.fillStyle='rgba(0,0,0,0.43)'; ctx.fill();
  rrect(mx-pad,my-pad,mw+pad*2,mh+pad*2,Math.round(22*ms));
  ctx.fillStyle='rgba(26,21,49,0.95)'; ctx.fill();
  ctx.strokeStyle='#ffd45e'; ctx.lineWidth=Math.max(2,3*ms); ctx.stroke();
  for(let i=0;i<10;i++){ ctx.fillStyle=i%2?'#298e4d':'#34a65c'; ctx.fillRect(mx+i*mw/10,my,mw/10+1,mh); }
  ctx.strokeStyle='#f6f5f4'; ctx.lineWidth=Math.max(1.2,2*ms);
  ctx.strokeRect(mx,my,mw,mh);
  ctx.beginPath(); ctx.moveTo(mx+mw/2,my); ctx.lineTo(mx+mw/2,my+mh); ctx.stroke();
  ctx.beginPath(); ctx.arc(mx+mw/2,my+mh/2,mh*0.18,0,7); ctx.stroke();
  for(const sd of [0,1]){
    const bw=mw*0.14, bh=mh*0.55, bx=sd?mx+mw-bw:mx;
    ctx.strokeRect(bx,my+(mh-bh)/2,bw,bh);
    const gw=mw*0.05, gh=mh*0.25, gx=sd?mx+mw-gw:mx;
    ctx.strokeRect(gx,my+(mh-gh)/2,gw,gh);
  }
  // 공격 방향: 우리(블루) 오른쪽, 상대(레드) 왼쪽
  const tri=(x,dir,col)=>{ ctx.beginPath();
    ctx.moveTo(x,my+10*ms); ctx.lineTo(x+dir*20*ms,my+18*ms); ctx.lineTo(x,my+26*ms);
    ctx.closePath(); ctx.fillStyle=col; ctx.fill();
    ctx.strokeStyle='#1a1531'; ctx.lineWidth=Math.max(1,1.5*ms); ctx.stroke(); };
  tri(mx+14*ms,1,'#3f8cff'); tri(mx+mw-14*ms,-1,'#ff5a5a');
  const dr=Math.max(3,5*ms);
  for(const p of onField()){
    ctx.beginPath(); ctx.arc(px(p.x),py(p.y),dr,0,7);
    ctx.fillStyle=p.team==='B'?'#3f8cff':'#ff5a5a'; ctx.fill();
    ctx.strokeStyle='#1a1531'; ctx.lineWidth=Math.max(1.2,2*ms); ctx.stroke();
  }
  const sel=targetPlayer();
  if(sel&&sel.on!==false){
    ctx.beginPath(); ctx.arc(px(sel.x),py(sel.y),dr+5*ms,0,7);
    ctx.strokeStyle='#ffd45e'; ctx.lineWidth=Math.max(2,3*ms); ctx.stroke();
  }
  const b=G.ball;
  ctx.beginPath(); ctx.arc(px(b.x),py(b.y),11*ms,0,7);
  ctx.strokeStyle='#ffd45e'; ctx.lineWidth=Math.max(1.2,2*ms); ctx.stroke();
  ctx.beginPath(); ctx.arc(px(b.x),py(b.y),Math.max(3.5,6*ms),0,7);
  ctx.fillStyle='#f6f5f4'; ctx.fill();
  ctx.strokeStyle='#1a1531'; ctx.lineWidth=Math.max(1.2,2*ms); ctx.stroke();
  ctx.beginPath(); ctx.arc(px(b.x),py(b.y),Math.max(1.2,2*ms),0,7);
  ctx.fillStyle='#1a1531'; ctx.fill();
  ctx.restore();
}
function drawGoal(side){
  const lineX=side?FW:0, dir=side?1:-1;
  const left=camX-vW/2;
  if(lineX+dir*NET_D<left-3||lineX-dir*2>left+vW+3) return;
  const x1=lineX+dir*NET_D;
  const gA=fieldToPx(lineX,GOAL_Y1), gB=fieldToPx(lineX,GOAL_Y2);
  const bA=fieldToPx(x1,GOAL_Y1), bB=fieldToPx(x1,GOAL_Y2);
  const H=H_GOAL*vScale, HB=H*0.72;
  const ax=Math.round(Math.min(gA.x,bA.x)), ay=Math.round(Math.min(gA.y,gB.y));
  const aw=Math.round(Math.abs(bA.x-gA.x)), ah=Math.round(Math.abs(gB.y-gA.y));
  // net floor
  ctx.fillStyle='rgba(120,160,135,0.14)'; ctx.fillRect(ax,ay,aw,ah);
  ctx.fillStyle='rgba(232,243,236,0.38)'; // 묶음10 골대 그물
  for(let yy=0;yy<=ah;yy+=3) for(let xx=0;xx<=aw;xx+=3) ctx.fillRect(ax+xx+((yy/3)%2),ay+yy,1,1);
  // back net plane (vertical plane at x1)
  const bx=Math.round(bA.x);
  const y0=Math.round(Math.min(bA.y,bB.y)), y1=Math.round(Math.max(bA.y,bB.y));
  ctx.fillStyle='rgba(180,210,195,0.08)';
  ctx.fillRect(bx,y0-Math.round(HB),1,y1-y0+Math.round(HB));
  ctx.fillStyle='rgba(232,243,236,0.34)';
  const sY=Math.max(3,Math.round(2.2*vScale)), sH=Math.max(3,Math.round(1.6*vScale));
  for(let yy=y0; yy<=y1; yy+=sY){
    for(let hh=0; hh<=HB; hh+=sH){
      ctx.fillRect(bx-((Math.round(hh/sH)%2)?1:0), Math.round(yy-hh), 1, 1);
    }
  }
  // top side net lines: front post top -> back post top
  ctx.strokeStyle='rgba(232,243,236,0.42)'; ctx.lineWidth=1;
  ctx.beginPath();
  ctx.moveTo(Math.round(gA.x)+0.5, Math.round(gA.y-H)+0.5); ctx.lineTo(bx+0.5, Math.round(bA.y-HB)+0.5);
  ctx.moveTo(Math.round(gB.x)+0.5, Math.round(gB.y-H)+0.5); ctx.lineTo(bx+0.5, Math.round(bB.y-HB)+0.5);
  ctx.stroke();
  // back posts
  ctx.fillStyle='#cfdcd3';
  ctx.fillRect(bx, y0-Math.round(HB), 1, Math.round(HB)+ (y1-y0));
  // front posts + crossbar (uprights at goal line, height H_GOAL)
  const pax=Math.round(gA.x), pay=Math.round(gA.y);
  const pbx=Math.round(gB.x), pby=Math.round(gB.y);
  ctx.fillStyle='#0a1410';
  ctx.fillRect(pax-2,pay-Math.round(H)-1,4,Math.round(H)+2);
  ctx.fillRect(pbx-2,pby-Math.round(H)-1,4,Math.round(H)+2);
  ctx.fillStyle='#ffffff';
  ctx.fillRect(pax-1,pay-Math.round(H),2,Math.round(H));
  ctx.fillRect(pbx-1,pby-Math.round(H),2,Math.round(H));
  ctx.fillStyle='rgba(255,212,94,0.9)'; // 포스트 캡
  ctx.fillRect(pax-2,pay-Math.round(H)-2,4,2); ctx.fillRect(pbx-2,pby-Math.round(H)-2,4,2);
  ctx.fillStyle='rgba(0,0,0,0.25)'; // 포스트 그림자
  ctx.fillRect(pax+2,pay-2,6,3); ctx.fillRect(pbx+2,pby-2,6,3);
  // crossbar across the top (runs along the goal line at height H)
  ctx.fillStyle='#0a1410'; ctx.fillRect(pax-2,pay-Math.round(H)-2,2,pby-pay+4);
  ctx.fillStyle='#ffffff'; ctx.fillRect(pax-1,pay-Math.round(H)-1,2,pby-pay+2);
}
function drawShadow(x,y,z,rWorld,alphaBase){
  const p=fieldToPx(x+z*0.16, y+z*0.2);
  const sc=1/(1+z*0.1);
  const rx=Math.max(1,rWorld*vScale*sc), ry=Math.max(1,rx*0.55);
  const al=Math.max(0.04,alphaBase/(1+z*0.55));
  ctx.fillStyle='rgba(0,0,0,'+(al*0.35).toFixed(3)+')';
  ctx.beginPath(); ctx.ellipse(p.x,p.y,rx*1.45,ry*1.45,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='rgba(0,0,0,'+al.toFixed(3)+')';
  ctx.beginPath(); ctx.ellipse(p.x,p.y,rx,ry,0,0,Math.PI*2); ctx.fill();
}
const ballTrail=[]; // 묶음11 공 궤적
function drawBall(){
  const b=G.ball;
  const spd=Math.hypot(b.vx||0,b.vy||0);
  if(spd>14){ ballTrail.push({x:b.x,y:b.y,z:b.z}); if(ballTrail.length>10) ballTrail.shift(); }
  else if(ballTrail.length) ballTrail.shift();
  ballTrail.forEach((t,i)=>{
    const tp=fieldToPx(t.x,t.y), a=(i+1)/ballTrail.length*0.28;
    ctx.fillStyle='rgba(255,255,255,'+a.toFixed(3)+')';
    ctx.beginPath(); ctx.arc(tp.x,tp.y-Math.round(t.z*vScale*LIFT),Math.max(1.5,sprScale*1.6*(i+1)/ballTrail.length),0,7); ctx.fill();
  });
  if(b.z>0.4){ const gp=fieldToPx(b.x,b.y); ctx.strokeStyle='rgba(255,212,94,0.75)'; ctx.lineWidth=1.5; ctx.beginPath(); ctx.ellipse(gp.x,gp.y,Math.max(4,R_BALL*vScale*2.2),Math.max(2,R_BALL*vScale*1.1),0,0,7); ctx.stroke(); }
  const p=fieldToPx(b.x,b.y);
  const lift=Math.round(b.z*vScale*LIFT);
  const f=Math.floor(b.spin/(Math.PI/4))%8;
  const fr=BALL_FRAMES[((f%8)+8)%8];
  ctx.imageSmoothingEnabled=false; // 도트가 흐려지지 않고 각진 픽셀 그대로 확대되게
  const bw=Math.max(1,Math.round(fr.width*sprScale)), bh=Math.max(1,Math.round(fr.height*sprScale));
  ctx.drawImage(fr, Math.round(p.x-bw/2), Math.round(p.y-bh/2-lift), bw, bh);
}
function render(){
  const w=cv.width/dpr,h=cv.height/dpr;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.imageSmoothingEnabled=false;
  ctx.fillStyle='#07110c'; ctx.fillRect(0,0,cv.width,cv.height);
  if(bgc){
    const left=camX-vW/2, top=camY-vH/2;
    ctx.drawImage(bgc, Math.round(((-CAM_M-left)*vScale+viewOffX)*dpr), Math.round((-CAM_M-top)*vScale*dpr));
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.imageSmoothingEnabled=false;
  drawGoal(0); drawGoal(1);
  // 묶음16 코너 플래그: 네 모서리 노란 폴 + 흔들리는 삼각 깃발
  {
    const s=sprScale, ph=Math.round(15*s);
    for(const [fx,fy,dir] of [[0,0,1],[FW,0,-1],[0,FH,1],[FW,FH,-1]]){
      const p=fieldToPx(fx,fy);
      if(p.x<-30||p.x>w+30||p.y<-40||p.y>h+20) continue;
      const cx=Math.round(p.x), gy=Math.round(p.y);
      const wave=Math.sin(absT*6+fx*0.1+fy*0.07)*1.6*s;
      ctx.fillStyle='rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(cx,gy,5*s,2*s,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#ffd45e'; ctx.fillRect(cx-Math.max(1,Math.round(s*0.7)),gy-ph,Math.max(2,Math.round(1.4*s)),ph);
      ctx.fillStyle=dir>0?'#3fa9f5':'#f55b5b';
      ctx.beginPath();
      ctx.moveTo(cx,gy-ph);
      ctx.lineTo(cx+dir*Math.round(11*s),gy-ph+Math.round(3.5*s)+wave);
      ctx.lineTo(cx,gy-ph+Math.round(7*s));
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle='rgba(0,0,0,0.45)'; ctx.lineWidth=Math.max(1,s*0.7); ctx.stroke();
    }
  }
  // shadows first
  for(const p of onField()) drawShadow(p.x,p.y,p.z,R_PLAYER*1.05,0.42);
  if(G.freeMode&&G.freeP&&G.freeP.on!==false){
    const fp=fieldToPx(G.freeP.x,G.freeP.y), rs=sprScale*R_PLAYER*1.3;
    ctx.strokeStyle='#ffd45e'; ctx.lineWidth=Math.max(2,sprScale*1.2);
    ctx.beginPath(); ctx.ellipse(fp.x,fp.y,rs,rs*0.45,0,0,Math.PI*2); ctx.stroke();
  }
  drawShadow(G.ball.x,G.ball.y,G.ball.z,R_BALL*1.6,0.5);
  // 달리는 선수만: 발밑 뒤쪽에 작은 픽셀 흙먼지 2점 (걷기와 한눈에 구분)
  {
    const s=sprScale, dot=Math.max(1,Math.round(1.5*s));
    for(const p of onField()){
      const sp=Math.hypot(p.vx,p.vy);
      if(!(p.sprint&&sp>5)) continue;
      const px=fieldToPx(p.x,p.y);
      const ux=p.vx/sp, uy=p.vy/sp;
      for(let i=0;i<2;i++){
        const ph=(absT*9+p.num*0.37+i*0.5)%1;
        const back=(13+ph*9)*s, side=(i?1:-1)*(1+ph*2.5)*s; // behind the 24px-wide sprite so the puffs stay visible
        const dxp=px.x-ux*back-uy*side, dyp=px.y-uy*back*0.55+ux*side*0.55;
        ctx.fillStyle='rgba(244,236,214,'+(0.72*(1-ph*0.55)).toFixed(3)+')';
        ctx.fillRect(Math.round(dxp-dot/2),Math.round(dyp-dot/2),dot,dot);
      }
    }
  }
  // 묶음13 가독성: 대인마크 연결선·대상 링 / 볼 소유 링 / 패스 받을 선수 표시 / 세트피스 지점 링
  {
    const s=sprScale;
    ctx.save();
    for(const p of onField()){
      if(p.team!=='B'||p.markId==null) continue;
      const o=red.find(q=>q.num===p.markId&&q.on!==false); if(!o) continue;
      const a=fieldToPx(p.x,p.y), c=fieldToPx(o.x,o.y);
      ctx.strokeStyle='rgba(255,212,94,0.4)'; ctx.lineWidth=Math.max(1,1.2*s);
      ctx.setLineDash([5*s,5*s]); ctx.lineDashOffset=-absT*18*s;
      ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(c.x,c.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle='rgba(245,91,91,0.9)'; ctx.lineWidth=Math.max(1,1.6*s);
      ctx.beginPath(); ctx.ellipse(c.x,c.y,12*s,5*s,0,0,Math.PI*2); ctx.stroke();
    }
    if(G.ctrl&&G.ctrl.on!==false){
      const c=fieldToPx(G.ctrl.x,G.ctrl.y);
      ctx.strokeStyle=G.ctrl.team==='B'?'rgba(95,188,255,0.95)':'rgba(255,128,128,0.95)';
      ctx.lineWidth=Math.max(1.2,2*s);
      ctx.beginPath(); ctx.ellipse(c.x,c.y,13.5*s,5.8*s,0,0,Math.PI*2); ctx.stroke();
    }
    const pt=G.ball.passTo;
    if(pt&&pt.on!==false&&pt!==G.ctrl){
      const c=fieldToPx(pt.x,pt.y), bob=Math.sin(absT*7)*1.6*s;
      ctx.fillStyle='rgba(166,255,122,0.95)';
      ctx.beginPath(); ctx.moveTo(c.x-5*s,c.y-34*s+bob); ctx.lineTo(c.x+5*s,c.y-34*s+bob); ctx.lineTo(c.x,c.y-27*s+bob); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='rgba(166,255,122,0.55)'; ctx.lineWidth=Math.max(1,1.3*s);
      ctx.beginPath(); ctx.ellipse(c.x,c.y,11*s,4.6*s,0,0,Math.PI*2); ctx.stroke();
    }
    // 지시 집중 표시: 음성 명령 실행 중인 선수 발밑 회전 이중 링 — 내 지시가 눈에 보이게
    for(const p of onField()){
      if(!(p.urgentCmd&&p.urgentCmd.until>absT)) continue;
      const c=fieldToPx(p.x,p.y), pulse=0.75+0.25*Math.sin(absT*10);
      ctx.strokeStyle='rgba(255,255,255,'+(0.9*pulse).toFixed(3)+')'; ctx.lineWidth=Math.max(1.2,1.8*s);
      ctx.setLineDash([4*s,4*s]); ctx.lineDashOffset=-absT*30*s;
      ctx.beginPath(); ctx.ellipse(c.x,c.y,15*s,6.4*s,0,0,Math.PI*2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle='rgba(120,220,255,'+(0.7*pulse).toFixed(3)+')'; ctx.lineWidth=Math.max(1,1.3*s);
      ctx.beginPath(); ctx.ellipse(c.x,c.y,10.5*s,4.4*s,0,0,Math.PI*2); ctx.stroke();
    }
    if(G.setPiece&&G.setPiece.spot){
      const c=fieldToPx(G.setPiece.spot.x,G.setPiece.spot.y);
      const pr=(9+Math.sin(absT*6)*1.8)*s;
      ctx.strokeStyle='rgba(255,255,255,0.85)'; ctx.lineWidth=Math.max(1,1.6*s);
      ctx.beginPath(); ctx.ellipse(c.x,c.y,pr,pr*0.45,0,0,Math.PI*2); ctx.stroke();
    }
    ctx.restore();
  }
  // 버프 오로라: 버프 활성 선수 발밑에 티어 색(1명 빨강 · 2~4명 노랑 · 5명 이상/전체 초록)의 빛나는 링 + 글로우
  const aurT=(typeof performance!=='undefined'?performance.now():Date.now())/1000;
  for(const p of onField()){
    if(!buffActive(p)) continue;
    const col=buffCol(p);
    const px=fieldToPx(p.x,p.y);
    const cx=Math.round(px.x), gy=Math.round(px.y);
    const s=sprScale;
    const wave=Math.sin(aurT*5+p.num*1.7), pulse=0.74+0.26*wave;
    ctx.save();
    const grd=ctx.createRadialGradient(cx,gy,1,cx,gy,18*s);
    grd.addColorStop(0,'rgba('+col.rgb+','+(0.55*pulse).toFixed(3)+')');
    grd.addColorStop(0.55,'rgba('+col.rgb+','+(0.24*pulse).toFixed(3)+')');
    grd.addColorStop(1,'rgba('+col.rgb+',0)');
    ctx.fillStyle=grd;
    ctx.beginPath(); ctx.ellipse(cx,gy,18*s,9.5*s,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='rgba('+col.rgb+','+(0.95*pulse).toFixed(3)+')';
    ctx.lineWidth=2*s;
    ctx.shadowColor='rgba('+col.rgb+',0.95)'; ctx.shadowBlur=Math.round(9*s);
    ctx.beginPath(); ctx.ellipse(cx,gy,(12+wave*1.3)*s,(5+wave*0.5)*s,0,0,Math.PI*2); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle=col.color; ctx.lineWidth=1.4*s; ctx.globalAlpha=0.65;
    ctx.beginPath(); ctx.ellipse(cx,gy,8.5*s,3.4*s,0,0,Math.PI*2); ctx.stroke();
    ctx.globalAlpha=1;
  }
  // entities sorted by ground y (ball in the air drawn on top)
  const ents=[];
  for(const p of onField()) ents.push({y:p.y,p});
  const b=G.ball;
  ents.push({y:(b.z>H_PLAYER?9999:b.y), ball:true});
  ents.sort((a,c)=>a.y-c.y);
  for(const e of ents){
    if(e.ball){ drawBall(); continue; }
    const p=e.p;
    const px=fieldToPx(p.x,p.y);
    let spr, breathing=false;
    if(chibiReady(p.team)) spr=chibiSprite(p); // 블루·레드 모두 팀별 치비 아트 (레드는 원본 색 그대로)
    if(!spr&&poseOf(p)===0){
      breathing=true;
      const vm=p.vmode||'S', ifl=(vm==='S'||vm==='N')?false:(p.face||1)<0;
      const im=IDLE_STRIPS[vm]||IDLE_STRIPS.S;
      if(im.complete&&im.naturalWidth>0){
        const fi=Math.floor(absT*1.5+p.num*0.53)%2;
        const key=p.team+(p.role==='GK'?'G':'')+p.num+'idl'+vm+fi+(ifl?'f':'');
        spr=spriteCache.get(key);
        if(!spr){ spr=sliceFrame(im,2,fi,p.team==='R',ifl); spriteCache.set(key,spr); }
      }
    }
    if(!spr){
      spr=motionSprite(p);
      if(!spr)spr=getSprite(p);
    }
    const s=sprScale*(spr.scaleFix||(breathing?32/spr.height:1)); // 고해상 스프라이트는 네이티브가 크므로 화면 크기 맞춤 보정
    const dw=Math.round(spr.width*s);
    let dh=Math.round(spr.height*s);
    const sx=Math.round(px.x-dw/2);
    const groundY=Math.round(px.y);
    let dy=groundY - dh + Math.round(3*s) - Math.round(p.z*vScale*LIFT);
    if(breathing){ // 호흡 스쿼시 — 발바닥 앵커 유지하며 세로로 3% 숨쉼 (0.6Hz, 선수마다 위상 다름)
      const br=Math.sin(absT*3.8+p.num*1.7+(p.team==='B'?0:2.1))*0.03;
      const dh2=Math.max(1,Math.round(dh*(1+br)));
      dy+=dh-dh2; dh=dh2;
    }
    const buffed=buffActive(p);
    ctx.imageSmoothingEnabled=false; // 도트 nearest 고정
    const sliding=p.slideT>0||p.downT>0;
    if(sliding){ // 슬라이딩·쓰러진 동안: 몸을 지면에 수평으로 눕히고 스키드 자국
      ctx.save();
      const dirn=((p.slideT>0?p.sdx:p.vx)>=0?1:-1);
      const cxp=sx+dw/2;
      if(p.slideT>0){ // 돌진 중 뒤로 스키드 스트릭
        ctx.strokeStyle='rgba(255,255,255,0.28)'; ctx.lineWidth=Math.max(1,Math.round(1.2*s));
        for(let li=0;li<3;li++){
          const lx=cxp-dirn*(10+li*9)*s, ly=groundY-(1.5+li*2.2)*s;
          ctx.beginPath(); ctx.moveTo(lx,ly); ctx.lineTo(lx-dirn*7*s,ly); ctx.stroke();
        }
        ctx.fillStyle='rgba(120,200,110,0.5)'; // 풀 흙먼지
        for(let li=0;li<4;li++){ ctx.fillRect(Math.round(cxp-dirn*(8+li*6+Math.sin(absT*30+li)*2)*s),Math.round(groundY-(1+li%2*2.5)*s),Math.max(1,Math.round(1.6*s)),Math.max(1,Math.round(1.6*s))); }
      }
      let ss=chibiSlideFrame(p); // 팀별 치비 슬라이딩 4F (블루·레드)
      if(!ss) ss=getSlideSprite(p); // 전용 슬라이딩 스프라이트 — AI 생성 옆모습, 발이 진행 방향 앞
      if(ss.cb){ // 우리팀 치비 슬라이딩 4F — 일반 치비와 같은 키(32/120)·접지선, 진행 방향 좌우 반전
        const cs=sprScale*ss.scaleFix;
        const sw2=Math.round(ss.width*cs), sh2=Math.round(ss.height*cs);
        ctx.translate(Math.round(px.x), groundY+Math.round(3*sprScale)-sh2);
        if(dirn<0) ctx.scale(-1,1);
        ctx.drawImage(ss,-Math.round(sw2/2),0,sw2,sh2);
      } else {
        const hs=s*1.05*(42/ss.height); // 슬라이드 스프라이트 밀도 보정 — 42px 높이 기준 1.05배가 실측으로 맞았던 값, 해상도 바뀌어도 동일 크기 유지
        const sw2=Math.round(ss.width*hs), sh2=Math.round(ss.height*hs);
        ctx.translate(Math.round(px.x), groundY+Math.round(2*s)-sh2);
        if(dirn<0) ctx.scale(-1,1);
        ctx.drawImage(ss,-Math.round(sw2/2),0,sw2,sh2);
      }
      ctx.restore();
    } else if(buffed){
      const col=buffCol(p);
      ctx.save();
      ctx.shadowColor='rgba('+col.rgb+',0.95)'; ctx.shadowBlur=Math.round(11*s);
      ctx.drawImage(spr,sx,dy,dw,dh);
      ctx.restore();
    } else {
      ctx.drawImage(spr,sx,dy,dw,dh);
    }
  }

  for(const p of onField()){ if(p.enterT&&absT-p.enterT<2.5){const px=fieldToPx(p.x,p.y);const a=1-(absT-p.enterT)/2.5;
    ctx.save();ctx.globalAlpha=a;ctx.strokeStyle='#7CFC4D';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(px.x,px.y,(14+Math.sin(absT*8)*2)*sprScale,6*sprScale,0,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#7CFC4D';ctx.font='bold '+Math.max(10,Math.round(11*sprScale))+'px NeoDunggeunmo, Pretendard, sans-serif';ctx.textAlign='center';
    ctx.fillText('IN ▲',px.x,px.y-34*sprScale);ctx.restore();}}
  // overlays: 등번호+체력바 라벨 — 머리 위 고정 위치, 겹침 허용하되 항상 선수를 따라다님
  {
    const s=sprScale;
    const drawLabel=(p)=>{
      const px=fieldToPx(p.x,p.y);
      const groundY=Math.round(px.y), cx=Math.round(px.x);
      const topY=groundY-Math.round(32*s)+Math.round(3*s)-Math.round(p.z*vScale*LIFT)-Math.max(1,Math.round(s));
      const selected=(touch.team===p.team&&touch.num===p.num)||(touch.team==='G'&&p.team==='B'&&p.role===touch.grp);
      const buffed=buffActive(p);
      const bw=Math.max(13,Math.round(24*s)), barH=Math.max(2,Math.round(3.4*s)), pad=Math.max(1,Math.round(1.4*s));
      const numW=Math.round((String(p.num).length>1?11:6.5)*s), gap=Math.round(3*s);
      const tw=bw+numW+gap+2*pad, th=Math.max(barH+2*pad,Math.round(10*s));
      const bx0=clamp(Math.round(cx-tw/2),4,Math.max(4,w-4-tw));
      const by0=Math.round(topY-th);
      const by=by0+Math.round((th-barH)/2);
      const numRight=cx<44*s; // 왼쪽 끝(GK)은 번호를 바 오른쪽에 둬 잘림 방지
      const bx=numRight?bx0:bx0+numW+gap;
      ctx.fillStyle='rgba(0,0,0,0.72)'; ctx.fillRect(bx-pad,by-pad,bw+2*pad,barH+2*pad);
      const maxW=Math.max(1,Math.round(bw*p.maxSt/100));
      const stW=Math.min(maxW,Math.round(bw*p.st/100));
      const stR=stFrac(p);
      ctx.fillStyle='rgba(255,255,255,0.16)'; ctx.fillRect(bx,by,maxW,barH);
      if(maxW<bw){ ctx.fillStyle='rgba(245,91,91,0.55)'; ctx.fillRect(bx+maxW,by,bw-maxW,barH); }
      ctx.fillStyle=stR>0.5?'#5ef28c':stR>0.25?'#ffd45e':(Math.sin(absT*8)>0?'#ff5555':'#ff2222');
      ctx.fillRect(bx,by,stW,barH);
      ctx.fillStyle='rgba(0,0,0,0.35)'; for(let sx=bx+Math.round(5*s);sx<bx+stW;sx+=Math.round(6*s)) ctx.fillRect(sx,by,Math.max(1,Math.round(s)),barH);
      if(maxW<bw){
        const tickW=Math.max(1,Math.round(s));
        ctx.fillStyle='rgba(255,255,255,0.95)';
        ctx.fillRect(clamp(bx+maxW-Math.floor(tickW/2),bx,bx+bw-tickW),by,tickW,barH);
      }
      ctx.font='bold '+Math.max(7,Math.round(9*s))+'px NeoDunggeunmo, Pretendard, sans-serif';
      ctx.textBaseline='middle'; ctx.lineWidth=Math.max(2,2.4*s); ctx.strokeStyle='rgba(0,0,0,0.65)';
      ctx.textAlign=numRight?'left':'right';
      const numX=numRight?bx+bw+pad+gap-Math.round(s):bx-pad-gap+Math.round(s);
      ctx.strokeText(String(p.num),numX,by+barH/2);
      ctx.fillStyle='#ffffff'; ctx.fillText(String(p.num),numX,by+barH/2);
      ctx.textAlign='center';
      if(buffed){ const col=buffCol(p); ctx.fillStyle=col.color; ctx.font='bold '+Math.round(9*s)+'px NeoDunggeunmo, Pretendard, sans-serif'; ctx.fillText('[버프+'+(p.buffBonus||0)+']',bx0+tw/2,by0-Math.round(6*s)); }
      let subY=groundY+Math.round(11*s);
      if(p.exhausted){
        ctx.fillStyle='#ffb35e'; ctx.font='bold '+Math.round(8*s)+'px NeoDunggeunmo, Pretendard, sans-serif';
        ctx.fillText('😮‍💨 지침',cx,subY); subY+=Math.round(9*s);
      }
      if(p.team==='B'&&p.mental<70){
        ctx.fillStyle='#9ad2ff'; ctx.font=Math.round(8*s)+'px NeoDunggeunmo, Pretendard, sans-serif'; ctx.fillText('💧'+Math.round(p.mental),cx,subY);
      }
      if(selected){
        const pulse=1+Math.sin(absT*6)*0.12;
        ctx.strokeStyle='rgba(255,212,94,0.45)'; ctx.lineWidth=3*s;
        ctx.beginPath(); ctx.ellipse(cx,groundY,13*s*pulse,5.5*s*pulse,0,0,Math.PI*2); ctx.stroke();
        ctx.strokeStyle='#ffd45e'; ctx.lineWidth=1.5*s;
        ctx.beginPath(); ctx.ellipse(cx,groundY,11*s,4.5*s,0,0,Math.PI*2); ctx.stroke();
        ctx.fillStyle='#ffd45e';
        ctx.beginPath(); ctx.moveTo(cx-5*s,topY-30*s); ctx.lineTo(cx+5*s,topY-30*s); ctx.lineTo(cx,topY-24*s); ctx.closePath(); ctx.fill();
      }
    };
    const all=onField();
    for(const p of all) if(!((touch.team===p.team&&touch.num===p.num)||(touch.team==='G'&&p.team==='B'&&p.role===touch.grp))) drawLabel(p);
    for(const p of all){ const sel=(touch.team===p.team&&touch.num===p.num)||(touch.team==='G'&&p.team==='B'&&p.role===touch.grp); if(sel) drawLabel(p); } // 선택 라벨은 마지막에 그려 위에 오게
  }

  for(const p of onField()){
    if(!p.bubble) continue;
    const px=fieldToPx(p.x,p.y);
    const groundY=Math.round(px.y);
    const s=sprScale;
    const dh=Math.round(32*s);
    const lift=Math.round(p.z*vScale*LIFT);
    const topY=groundY - dh + Math.round(3*s) - lift - Math.max(1,Math.round(s));
    const fs=Math.round(10*s), padX=Math.round(6*s), bh=Math.round(16*s), br=Math.round(7*s);
    ctx.font=fs+'px NeoDunggeunmo, Pretendard, sans-serif'; ctx.textAlign='left'; ctx.textBaseline='middle';
    const tw=ctx.measureText(p.bubble).width+padX*2;
    const bx=clamp(Math.round(px.x-tw/2),2,w-tw-2), by=topY-Math.round(48*s);
    // 말풍선 가독성 묶음5: 테두리+꼬리+굵은 글자
    ctx.font='bold '+fs+'px NeoDunggeunmo, Pretendard, sans-serif';
    ctx.fillStyle='rgba(255,255,255,0.97)';
    rrect(bx,by,tw,bh,br); ctx.fill();
    ctx.strokeStyle='rgba(10,30,18,0.55)'; ctx.lineWidth=Math.max(1,s); ctx.stroke();
    ctx.beginPath(); const tx=clamp(Math.round(px.x),bx+br+2,bx+tw-br-2);
    ctx.moveTo(tx-4*s,by+bh-1); ctx.lineTo(tx+4*s,by+bh-1); ctx.lineTo(tx,by+bh+5*s); ctx.closePath();
    ctx.fillStyle='rgba(255,255,255,0.97)'; ctx.fill(); ctx.stroke();
    ctx.fillStyle='#0d2014'; ctx.fillText(p.bubble,bx+padX,by+bh/2+0.5);
    ctx.textAlign='center';
  }

  if(confetti.length){
    confetti=confetti.filter(c=>absT-c.t0<2.2);
    for(const c of confetti){const age=absT-c.t0;const x=(c.x+c.vx*age)*w, y=(c.y+c.vy*age+0.12*age*age)*h;
      ctx.save();ctx.translate(x,y);ctx.rotate(c.r+c.vr*age);ctx.globalAlpha=Math.max(0,1-age/2.2);
      ctx.fillStyle=c.c;ctx.fillRect(-4,-2,8,4);ctx.restore();}
  }
  if(G.banner){
    // 골 배너 묶음5 + 묶음13: 종류별 색·등장 팝·퇴장 페이드·작은 화면 크기 보정
    const isGoal=G.banner.indexOf('GOAL')>=0;
    const isFoul=G.banner.indexOf('파울')>=0||G.banner.indexOf('상대 팀 필살기')>=0;
    const isPost=G.banner.indexOf('골대')>=0||G.banner.indexOf('크로스바')>=0;
    const isCorner=G.banner.indexOf('코너킥')>=0, isKick=G.banner.indexOf('킥인')>=0||G.banner.indexOf('골킥')>=0||G.banner.indexOf('킥오프')>=0;
    const bfs=Math.round(Math.min(isGoal?54:30, w*(isGoal?0.11:0.075)));
    const dur=G.bannerDur||1.2, age=dur-G.bannerT;
    const pop=age<0.18?0.8+0.2*(age/0.18):1;
    const fade=G.bannerT<0.25?Math.max(0,G.bannerT/0.25):1;
    ctx.save();
    ctx.globalAlpha=fade;
    const bcx=(w-sideW)/2; ctx.translate(bcx,h*0.42); ctx.scale(pop,pop); ctx.translate(-bcx,-h*0.42);
    ctx.font='bold '+bfs+'px NeoDunggeunmo, Pretendard, sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
    const btw=ctx.measureText(G.banner).width, bpad=isGoal?34:22, bh2=bfs+22;
    ctx.fillStyle=isGoal?'rgba(20,60,28,0.85)':isFoul?'rgba(70,18,18,0.85)':isCorner?'rgba(60,44,8,0.85)':isKick?'rgba(14,40,64,0.85)':'rgba(6,18,11,0.8)';
    rrect(bcx-btw/2-bpad,h*0.42-bh2/2,btw+bpad*2,bh2,14); ctx.fill();
    ctx.strokeStyle=isGoal?'rgba(124,252,77,0.95)':isFoul?'rgba(245,91,91,0.9)':isPost?'rgba(255,179,94,0.9)':'rgba(255,212,94,0.8)'; ctx.lineWidth=2; ctx.stroke();
    ctx.lineWidth=5; ctx.strokeStyle='rgba(0,0,0,0.65)'; ctx.strokeText(G.banner,bcx,h*0.42);
    ctx.fillStyle=isGoal?'#a6ff7a':isFoul?'#ffb1b1':isPost?'#ffc98a':isCorner?'#ffe27a':isKick?'#a8d8ff':'rgba(255,212,94,0.98)';
    ctx.fillText(G.banner,bcx,h*0.42);
    ctx.restore();
  }
  drawMini(w,h);
  ctx.setTransform(1,0,0,1,0,0);
}

/* ================= UI wiring ================= */
function toast(msg){
  const el=$('toast'); el.textContent=msg;
  el.dataset.kind=/^🎙/.test(msg)?'voice':/^✔|교체 완료|우리팀 골/.test(msg)?'ok'
    :/쿨타임|못 찾|없어요|미지원|실패|권한|오류|먼저 고르|넣어주세요|역효과|무시|적 감독|상대 팀 필살기/.test(msg)?'warn'
    :msg.indexOf('🎙')===0?'voice':'';
  if(msg.indexOf('🎙')!==0){ el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
}
let prevScoreB=0, prevScoreR=0;
function updateScore(){
  const sb=$('scoreBlue'), sr=$('scoreRed');
  sb.textContent=G.scoreB; sr.textContent=G.scoreR;
  if(G.scoreB!==prevScoreB){ sb.classList.remove('pop'); void sb.offsetWidth; sb.classList.add('pop'); }
  if(G.scoreR!==prevScoreR){ sr.classList.remove('pop'); void sr.offsetWidth; sr.classList.add('pop'); }
  prevScoreB=G.scoreB; prevScoreR=G.scoreR;
}
// 화면(clientX,clientY) → 캔버스 로컬(CSS px) 좌표. 회전 상태를 실제 회전 행렬대로 역변환한다.
// rotate(90deg) 시계방향: 로컬 x축 → 화면 +y(아래), 로컬 y축 → 화면 -x(왼쪽)
//   screenX = rect.right - ly,  screenY = rect.top + lx  →  lx = clientY - rect.top, ly = rect.right - clientX
function framePoint(e){
  const r=cv.getBoundingClientRect();
  if(rotated) return {x:e.clientY-r.top, y:r.right-e.clientX};
  return {x:e.clientX-r.left, y:e.clientY-r.top};
}
/* ── iOS 빠른 탭 헬퍼: pointerup(이동<20px)에서 즉시 실행, 뒤따르는 합성 click은 차단·디듀프 ── */
let __tapClickGuard=null;
function suppressNextClick(){
  if(__tapClickGuard) return;
  const stop=e=>{ e.stopPropagation(); e.preventDefault(); };
  __tapClickGuard=stop;
  document.addEventListener('click',stop,{capture:true});
  setTimeout(()=>{ if(__tapClickGuard===stop){ document.removeEventListener('click',stop,{capture:true}); __tapClickGuard=null; } },400);
}
function onTap(el, handler){
  if(!el) return el;
  let down=null, handledAt=0;
  const fire=ev=>{ handledAt=Date.now(); suppressNextClick(); initAudio(); sfx('click'); handler(ev); };
  el.addEventListener('pointerdown',e=>{ down={x:e.clientX,y:e.clientY,id:e.pointerId}; },{passive:true});
  el.addEventListener('pointerup',e=>{
    if(!down||down.id!==e.pointerId) return;
    const d=Math.hypot(e.clientX-down.x,e.clientY-down.y);
    down=null;
    if(d>=20) return;
    fire(e);
    try{ e.preventDefault(); }catch(err){}
  },{passive:false});
  el.addEventListener('pointercancel',()=>{ down=null; },{passive:true});
  el.addEventListener('touchend',e=>{
    if(Date.now()-handledAt<350) return;
    const t=e.changedTouches&&e.changedTouches[0]; if(!t) return;
    if(down){ const d=Math.hypot(t.clientX-down.x,t.clientY-down.y); down=null; if(d>=20) return; }
    fire(e);
  },{passive:true});
  el.addEventListener('click',e=>{
    if(Date.now()-handledAt<350){ handledAt=0; return; } // pointerup/touchend가 이미 처리한 탭의 뒤따른 click은 무시
    handler(e);
  });
  return el;
}
// 경기장 선수 탭 → 대상 선택(우리 선수 / 상대 선수 / 대인마크 / 벤치 교체)
onTap(cv,e=>{
  const pt=framePoint(e);
  const cx=pt.x, cy=pt.y;
  let best=null,bd=1e9;
  for(const p of onField()){
    const px=fieldToPx(p.x,p.y);
    const sx=px.x, sy=px.y-16*sprScale-p.z*vScale*LIFT; // scaled sprite torso centre
    const d=Math.hypot(sx-cx,sy-cy);
    if(d<bd){bd=d;best=p;}
  }
  if(best&&bd<26*sprScale) tapPlayer(best);
});
// 2단계 지휘부 (1단계 주어 선택 · 2단계 명령 · 2단계 하위 목록: 위임)
onTap($('stagebody'),e=>{
  if(e.target.closest('[data-benchinfo]')){ toast(uiStage===1?'교체하려면 선수를 고른 뒤 🔄교체를 누르세요':'대상을 고르세요'); return; }
  const sb=e.target.closest('[data-subject]');
  if(sb){ selectSubject(sb.dataset.subject, sb.dataset.num!=null?+sb.dataset.num:null, sb.dataset.grp||null); return; }
  const cmd=e.target.closest('[data-cmd]');
  if(cmd){ pressCommandButton(cmd.dataset.cmd, cmd.dataset.kind||'tactic'); return; }
  const act=e.target.closest('[data-action]');
  if(act){
    if(act.dataset.action==='mark') openSubList('opp');
    else if(act.dataset.action==='sub') openSubList('bench');
    else if(act.dataset.action==='pos') openSubList('pos');
    return;
  }
  const pos=e.target.closest('[data-pos]');
  if(pos){
    const my=touch.team==='B'?touch.num:null;
    if(my==null){ toast('우리 선수를 먼저 고르세요'); goStage1(); return; }
    const msg=runCommand(`${my}번 ${POS_ROLE_NAME[pos.dataset.pos]}로`);
    toast(msg); return;
  }
  const opp=e.target.closest('[data-opp]');
  if(opp){
    const my=touch.team==='B'?touch.num:null;
    if(my==null){ toast('우리 선수를 먼저 고르세요'); goStage1(); return; }
    const msg=runCommand(`${my}번 상대 ${+opp.dataset.opp}번 대인마크`);
    toast(msg); return;
  }
  const bench=e.target.closest('[data-bench]');
  if(bench){
    const out=touch.team==='B'?blueByNum(touch.num):null;
    const inn=blueByNum(+bench.dataset.bench);
    if(!out||!out.on||!inn||inn.on){ toast('교체 대상을 찾지 못했어요'); goStage1(); return; }
    const msg=runCommand(`${out.num}번 나가고 ${inn.num}번 들어가`);
    toast(msg); return;
  }
});
onTap($('btnBack'),backStep);
// 마이크 무전기
onTap($('btnMic'),startMic);
// 퀵바: 슛·패스·태클 원탭 지시 + 지휘부 서랍 토글
onTap($('qbShoot'),()=>toast(runCommand('전체 슛')));
onTap($('qbPass'),()=>toast(runCommand('전체 패스')));
onTap($('qbTackle'),tackleOrder);
onTap($('btnDrawer'),()=>document.documentElement.classList.toggle('drawer'));
onTap($('qbPow'),()=>{
  if(G.powerB<100){ toast(`필살기 게이지 ${Math.floor(G.powerB)}% — 점유로 채우세요`); sfx('error'); return; }
  if(!(G.ctrl&&G.ctrl.team==='B')){ toast('우리가 공을 잡고 있을 때만'); sfx('error'); return; }
  G.powerB=0;
  doShoot(G.ctrl,'special');
});
onTap($('btnKick'),()=>{
  tryLockLandscape(); // 사용자 제스처 안에서 네이티브 가로 잠금 재시도
  const ov=$('ovReady'); ov.classList.add('leaving'); setTimeout(()=>ov.classList.add('hidden'),360);
  const fx=$('kickFx'); fx.classList.remove('go'); void fx.offsetWidth; fx.classList.add('go');
  G.phase='play';G.half=1;G.t=0;
  $('phaseLbl').textContent='전반';
  resetKickoff('B');
  initAudio(); startCrowd();
  if(T_TITLE.voice && !recWantOn){ try{ startMic(); }catch(e){} }
});
onTap($('btnRestart'),()=>location.reload());
// ---- 자유모드: 키보드 직접 조작
const freeKeys=new Set();
addEventListener('keydown',e=>{
  if(!G.freeMode)return;
  const k=e.key.toLowerCase();
  if(['arrowup','arrowdown','arrowleft','arrowright',' ','tab'].includes(k)||k===' ')e.preventDefault();
  if(k==='tab'){
    const xs=blue.filter(p=>p.role!=='GK'&&p.on!==false);
    const i=xs.indexOf(G.freeP);
    G.freeP=xs[(i+1)%xs.length];
    return;
  }
  freeKeys.add(k===' '? 'space':k);
  if(e.key==='Shift')freeKeys.add('shift');
});
addEventListener('keyup',e=>{
  const k=e.key.toLowerCase();
  freeKeys.delete(k===' '?'space':k);
  if(e.key==='Shift')freeKeys.delete('shift');
});
function freeInput(p){
  const ix=((freeKeys.has('arrowright')||freeKeys.has('d'))?1:0)-((freeKeys.has('arrowleft')||freeKeys.has('a'))?1:0);
  const iy=((freeKeys.has('arrowdown')||freeKeys.has('s'))?1:0)-((freeKeys.has('arrowup')||freeKeys.has('w'))?1:0);
  if(!ix&&!iy){ steer(p,0,0); return; }
  const l=Math.hypot(ix,iy), spr=freeKeys.has('shift')&&!p.exhausted;
  p.sprint=spr; p.sprintCtx=spr?'run':'walk';
  const sp=speedOf(p)*(spr?1:WALK_MUL)*0.9;
  steer(p, ix/l*sp, iy/l*sp);
}
onTap($('btnFree'),()=>{
  G.freeMode=true;
  G.freeP=blue.find(p=>p.role!=='GK'&&p.num===10)||blue.find(p=>p.role!=='GK');
  const ov=$('ovReady'); ov.classList.add('leaving'); setTimeout(()=>ov.classList.add('hidden'),360);
  G.phase='play';G.half=1;G.t=0;
  $('phaseLbl').textContent='전반';
  resetKickoff('B');
  initAudio(); startCrowd();
  toast('자유모드 — 화살표/WASD 이동 · Shift 달리기 · Tab 선수 변경');
});
// 난이도 5단계 버튼 (킥오프·종료 오버레이 공용)
for(const b of document.querySelectorAll('[data-diff]')) onTap(b,()=>setDifficulty(+b.dataset.diff));

/* ================= 타이틀 화면: 음성·사운드 토글 / 선수단·설정·도움말 모달 ================= */
const T_PERS_ICON={'독불장군':'🔥','모범생':'🧊','유리멘탈':'💧','투지형':'⚡'};
const T_ROLE_NAME={GK:'골키퍼',DF:'수비수',MF:'미드필더',FW:'공격수'};
const T_TITLE={sound:true, voice:true};
try{ T_TITLE.sound=localStorage.getItem('vs_sound')!=='0'; T_TITLE.voice=localStorage.getItem('vs_voice')!=='0'; }catch(e){}
let SOUND_ON=T_TITLE.sound;
function tSyncToggles(){
  const chip=$('tVoice');
  if(chip){ chip.classList.toggle('off',!T_TITLE.voice); chip.setAttribute('aria-pressed',T_TITLE.voice?'true':'false'); chip.title=T_TITLE.voice?'음성 명령 끄기 (경기 시작 시 마이크 자동 켜기)':'음성 명령 켜기'; }
  const st=$('tVoiceState'); if(st) st.textContent=T_TITLE.voice?'ON':'OFF';
  const sb=$('tSound');
  if(sb){ sb.classList.toggle('muted',!SOUND_ON); sb.setAttribute('aria-pressed',SOUND_ON?'true':'false'); sb.title=SOUND_ON?'사운드 끄기':'사운드 켜기'; }
  const ms=$('setSound'); if(ms){ ms.textContent=SOUND_ON?'켜짐':'꺼짐'; ms.classList.toggle('off',!SOUND_ON); ms.setAttribute('aria-pressed',SOUND_ON?'true':'false'); }
  const mv=$('setVoice'); if(mv){ mv.textContent=T_TITLE.voice?'켜짐':'꺼짐'; mv.classList.toggle('off',!T_TITLE.voice); mv.setAttribute('aria-pressed',T_TITLE.voice?'true':'false'); }
}
function tSetSound(on){
  SOUND_ON=!!on; T_TITLE.sound=SOUND_ON;
  try{ localStorage.setItem('vs_sound',SOUND_ON?'1':'0'); }catch(e){}
  tSyncToggles();
  if(SOUND_ON){ initAudio(); sfx('confirm'); }
}
function tSetVoice(on){
  T_TITLE.voice=!!on;
  try{ localStorage.setItem('vs_voice',T_TITLE.voice?'1':'0'); }catch(e){}
  if(!T_TITLE.voice && recWantOn) stopMic();
  tSyncToggles();
}
function tSquadHTML(){
  const perNote=Object.entries(T_PERS_ICON).map(([k,v])=>v+k).join(' ');
  const card=p=>{
    const bench=p.num>11;
    return '<div class="t-pcard'+(bench?' bench':'')+'">'
      +'<div class="t-pc-top"><span class="t-pnum">'+p.num+'</span><span class="t-pname">'+p.name+'</span>'
      +'<span class="t-prole r-'+p.role+'">'+p.role+' <em>'+T_ROLE_NAME[p.role]+'</em></span>'+(bench?'<span class="t-pbench">벤치</span>':'')+'</div>'
      +'<div class="t-pc-per">'+(T_PERS_ICON[p.per]||'')+' '+p.per+'</div>'
      +'<div class="t-pc-stats"><span>속도<b>'+p.spd+'</b></span><span>패스<b>'+p.pass+'</b></span><span>슈팅<b>'+p.shoot+'</b></span><span>수비<b>'+p.def+'</b></span></div>'
      +'</div>';
  };
  const starters=blue.filter(p=>p.num<=11), bench=blue.filter(p=>p.num>11);
  return '<div class="t-sec-hd">우리 선발 '+starters.length+'명 <span>·</span> 벤치 '+bench.length+'명</div>'
    +'<div class="t-pgrid">'+starters.map(card).join('')+bench.map(card).join('')+'</div>'
    +'<div class="t-modal-note">능력치 4종(속도·패스·슈팅·수비) 100 만점 · 체력은 전원 동일 · 성격: '+perNote+'</div>';
}
function tSettingsHTML(){
  const diffs=[[-5,'쉬움'],[0,'보통'],[3,'어려움'],[6,'매우 어려움'],[9,'⭐ 최상']];
  return '<div class="t-setrow"><div class="t-setlbl"><b>🔊 사운드</b><span>효과음 켜기/끄기</span></div><button class="t-switch" id="setSound" type="button"></button></div>'
    +'<div class="t-setrow"><div class="t-setlbl"><b>🎙 경기 시작 시 마이크 자동 켜기</b><span>켜 두면 ▶ 경기 시작과 함께 실시간 음성 지휘가 시작됩니다</span></div><button class="t-switch" id="setVoice" type="button"></button></div>'
    +'<div class="t-setrow col"><div class="t-setlbl"><b>🎮 난이도</b><span>상대 선수 4개 스탯 보정</span></div><div class="t-setdiff">'
    +diffs.map(d=>'<button class="diffbtn" type="button" data-diff="'+d[0]+'" data-diffset="1">'+d[1]+' <b>'+(d[0]>0?'+':'')+d[0]+'</b></button>').join('')
    +'</div></div><div class="t-modal-note">설정은 이 기기에 저장됩니다.</div>';
}
function tHelpHTML(){
  return '<div class="t-help-sec"><b>🎙 음성 지휘</b><p>경기 중 <b>🎤 말하기</b>를 누르고 말하세요. 먼저 “9번”처럼 선수를 부르면 잠시 기억해 두고, 이어지는 명령이 그 선수에게 전달됩니다.</p>'
    +'<div class="t-ex"><span>“9번 패스해”</span><span>“전체 슛 때려”</span><span>“수비 집중”</span><span>“전방 압박”</span><span>“지연 수비”</span><span>“라인 업”</span><span>“폭 넓게”</span><span>“원터치로”</span><span>“시간 끌기”</span><span>“잘했어”</span><span>“제대로 해”</span></div></div>'
    +'<div class="t-help-sec"><b>👆 터치 지휘</b><p>오른쪽 지휘부에서 ① 주어(전체·포지션·선수)를 고르고 ② 명령을 누르세요. 경기장의 선수를 탭해도 같은 방식으로 지목됩니다.</p><p>선수 지목 → 상대 선수 탭 = <b>대인마크</b> · 선수 → <b>🔄교체</b> = 벤치 선수와 교체.</p></div>'
    +'<div class="t-help-sec"><b>✨ 지목 버프</b><p>선수를 지목해 명령하면 6초 동안 능력치가 올라갑니다 — 1명 <b>+10</b>, 2~3명 <b>+5</b>, 전체·포지션 그룹 <b>+2</b>.</p></div>'
    +'<div class="t-help-sec"><b>⚽ 경기 규칙</b><p>11대11 (4-4-2) · 전반 90초 + 후반 90초 · 하프타임 15초 · 동점 시 30초 골든골, 그래도 비기면 승부차기 3구.</p></div>'
    +'<div class="t-modal-note">폰트: Neo둥근모 (SIL OFL 1.1) © Eunbin Jeong (Dalgona)</div>';
}
function tBindModalBody(){
  const modal=$('tModal');
  const sb=$('setSound'); if(sb) onTap(sb,()=>tSetSound(!SOUND_ON));
  const mv=$('setVoice'); if(mv) onTap(mv,()=>tSetVoice(!T_TITLE.voice));
  for(const b of modal.querySelectorAll('[data-diffset]')) onTap(b,()=>{ setDifficulty(+b.dataset.diff); tSyncToggles(); });
}
function openTitleModal(title,html){
  $('tModalTitle').innerHTML=title;
  $('tModalBd').innerHTML=html;
  $('tModal').classList.remove('hidden');
  $('tModalBd').scrollTop=0;
  tBindModalBody();
  tSyncToggles(); syncDiffUI();
}
function closeTitleModal(){ $('tModal').classList.add('hidden'); }
$('tModal').addEventListener('click',e=>{ if(e.target===$('tModal')) closeTitleModal(); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('tModal').classList.contains('hidden')) closeTitleModal(); });
onTap($('tModalX'),closeTitleModal);
onTap($('tVoice'),()=>tSetVoice(!T_TITLE.voice));
onTap($('tSound'),()=>tSetSound(!SOUND_ON));
onTap($('tHelp'),()=>openTitleModal('도움말',tHelpHTML()));
onTap($('tSquad'),()=>openTitleModal('<svg class="pxi" viewBox="0 0 18 12" shape-rendering="crispEdges" aria-hidden="true" fill="currentColor"><path d="M7 1h4v1H7zM6 2h6v3H6zM7 5h4v1H7zM4 7h10v1H4zM4 8h10v4H4zM1 4h3v3H1zM0 8h3v4H0zM14 4h3v3h-3zM15 8h3v4h-3z"/></svg> 선수단',tSquadHTML()));
onTap($('tSettings'),()=>openTitleModal('<svg class="pxi" viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M6 0h2v2H6zM2 2h2v2H2zM10 2h2v2h-2zM0 6h2v2H0zM12 6h2v2h-2zM2 10h2v2H2zM10 10h2v2h-2zM6 12h2v2H6zM5 2h4v1H5zM4 3h6v1H4zM3 4h8v1H3zM2 5h10v4H2zM3 9h8v1H3zM4 10h6v1H4zM5 11h4v1H5z"/><path fill="#0d2547" d="M5 5h4v4H5z"/></svg> 설정',tSettingsHTML()));
/* 우하단 안내 배지는 작은 화면에서 중앙 버튼·난이도 패널과 겹치면 안전하게 숨긴다 */
function layoutTitleHint(){
  const ov=$('ovReady'), hint=$('tHint'); if(!ov||!hint||ov.classList.contains('hidden')) return;
  hint.classList.remove('hide');
  const r=hint.getBoundingClientRect(); if(!r.width) return;
  const hit=(a,b)=>!(a.right+4<=b.left||a.left-4>=b.right||a.bottom+4<=b.top||a.top-4>=b.bottom);
  for(const el of [$('tBottom'),$('btnKick'),ov.querySelector('.t-diff')]){
    if(el){ const b=el.getBoundingClientRect(); if(hit(r,b)){ hint.classList.add('hide'); return; } }
  }
  if(r.left<0||r.right>window.innerWidth||r.top<0||r.bottom>window.innerHeight) hint.classList.add('hide');
}
tSyncToggles(); layoutTitleHint();

/* ================= audio: procedural sfx synth (no assets — all sound is generated) ================= */
let AC=null, noiseBuf=null, crowd=null, lastBounceSfx=0;
function initAudio(){
  try{
    if(!AC)AC=new (window.AudioContext||window.webkitAudioContext)();
    if(AC&&AC.state==='suspended'&&AC.resume){ const pr=AC.resume(); if(pr&&pr.catch)pr.catch(()=>{}); }
    if(AC&&!noiseBuf){
      noiseBuf=AC.createBuffer(1,AC.sampleRate,AC.sampleRate);
      const d=noiseBuf.getChannelData(0);
      for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    }
  }catch(e){AC=null;}
}
// generic tone: pitch envelope f→fEnd, optional vibrato for whistles
function tone(f,dur,delay,type,vol,fEnd,vib){
  try{
    if(!SOUND_ON||!AC)return;
    const t=AC.currentTime+(delay||0);
    const o=AC.createOscillator(),g=AC.createGain();
    o.type=type||'square';
    o.frequency.setValueAtTime(f,t);
    if(fEnd)o.frequency.exponentialRampToValueAtTime(Math.max(1,fEnd),t+dur);
    if(vib){ // vibrato: LFO on frequency — whistle warble
      const lfo=AC.createOscillator(),lg=AC.createGain();
      lfo.frequency.value=vib; lg.gain.value=f*0.035;
      lfo.connect(lg); lg.connect(o.frequency);
      lfo.start(t); lfo.stop(t+dur);
    }
    g.gain.setValueAtTime(vol,t);
    g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+dur);
  }catch(e){}
}
// filtered noise burst: kick impacts, crowd swells
function noiseHit(dur,delay,freq,vol,type,fEnd,q,attack){
  try{
    if(!SOUND_ON||!AC||!noiseBuf)return;
    const t=AC.currentTime+(delay||0);
    const src=AC.createBufferSource(); src.buffer=noiseBuf; src.loop=true;
    src.playbackRate.value=0.7+Math.random()*0.6; // take variation — kills machine-gun repeat
    const flt=AC.createBiquadFilter();
    flt.type=type||'lowpass'; flt.frequency.setValueAtTime(freq,t); flt.Q.value=q||0.8;
    if(fEnd)flt.frequency.exponentialRampToValueAtTime(Math.max(20,fEnd),t+dur);
    const g=AC.createGain();
    if(attack){ g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+attack); }
    else g.gain.setValueAtTime(vol,t);
    g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    src.connect(flt);flt.connect(g);g.connect(AC.destination);
    src.start(t);src.stop(t+dur+0.05);
  }catch(e){}
}
function crowdSwell(vol,dur,delay,f0,f1){ noiseHit(dur,delay||0,f0||900,vol,'bandpass',f1||350,0.6,0.12); }
function sfx(name,dl){
  if(!SOUND_ON||!AC)return;
  const d=dl||0;
  try{
    switch(name){
      // ---- match: ball & body ----
      case 'kickSoft': noiseHit(0.045,d,800,0.22); tone(150,0.06,d,'sine',0.28,62); break;
      case 'kickHard': noiseHit(0.06,d,1300,0.3); tone(170,0.11,d,'sine',0.5,48); break;
      case 'shootPower': noiseHit(0.09,d,1600,0.38); tone(150,0.2,d,'sine',0.6,40); tone(600,0.3,d+0.02,'sawtooth',0.22,220); crowdSwell(0.3,1.1,d+0.03); break;
      case 'header':   noiseHit(0.04,d,500,0.2); tone(115,0.07,d,'sine',0.24,58); break;
      case 'tackle':   noiseHit(0.07,d,600,0.3); tone(95,0.12,d,'sine',0.34,45); break;
      case 'bounce':   tone(135,0.045,d,'sine',0.06,70); break;
      case 'post':     for(const pf of [1568,2093,2637])tone(pf,0.55,d,'triangle',0.16); noiseHit(0.03,d,3200,0.14,'highpass'); break;
      case 'save':     noiseHit(0.05,d,900,0.25); tone(140,0.08,d,'sine',0.3,55); crowdSwell(0.28,0.9,d+0.05,1000,420); break;
      // ---- match: whistle ----
      case 'whistle':    tone(2350,0.32,d,'square',0.13,null,23); break;
      case 'whistleLong':tone(2350,0.95,d,'square',0.14,null,19); break;
      case 'whistleFoul':tone(2350,0.16,d,'square',0.13,null,23); tone(2350,0.28,d+0.2,'square',0.13,null,23); break;
      // ---- goals & periods ----
      case 'goalBlue':
        crowdSwell(0.5,2.4,d,850,340);
        for(let i=0;i<4;i++)tone([523,659,784,1047][i],0.16,d+0.06+i*0.11,'triangle',0.2);
        break;
      case 'goalRed':
        crowdSwell(0.3,1.6,d,420,240);
        tone(392,0.3,d,'triangle',0.14); tone(311,0.45,d+0.24,'triangle',0.14);
        break;
      case 'golden':  tone(2350,0.5,d,'square',0.14,null,20); crowdSwell(0.35,1.6,d+0.2,700,350); break;
      case 'endWin':  for(let i=0;i<5;i++)tone([523,659,784,1047,1319][i],0.2,d+i*0.13,'triangle',0.18); crowdSwell(0.4,2.6,d,800,350); break;
      case 'endLose': for(let i=0;i<3;i++)tone([392,330,262][i],0.35,d+i*0.24,'triangle',0.15); break;
      // ---- manager / UI ----
      case 'click':   tone(1200,0.028,d,'square',0.035); break;
      case 'confirm': tone(660,0.06,d,'square',0.09); tone(990,0.08,d+0.06,'square',0.09); break;
      case 'error':   tone(210,0.17,d,'sawtooth',0.08,150); break;
      case 'praise':  for(let i=0;i<3;i++)tone([523,659,784][i],0.1,d+i*0.07,'sine',0.13); break;
      case 'scold':   tone(165,0.2,d,'square',0.08); tone(175,0.2,d,'square',0.08); break;
      case 'sub':     tone(520,0.07,d,'square',0.09); tone(780,0.09,d+0.07,'square',0.09); break;
      case 'micOn':   tone(880,0.05,d,'sine',0.1); tone(1320,0.07,d+0.05,'sine',0.1); break;
      case 'micOff':  tone(1320,0.05,d,'sine',0.09); tone(880,0.07,d+0.05,'sine',0.09); break;
      case 'soGoal':  noiseHit(0.05,d,1300,0.3); tone(170,0.11,d,'sine',0.45,48); crowdSwell(0.35,1.4,d+0.08,800,380); break;
      case 'soMiss':  noiseHit(0.05,d,1300,0.25); tone(170,0.11,d,'sine',0.4,48); crowdSwell(0.25,1.0,d+0.08,380,220); break;
    }
  }catch(e){}
}
// crowd ambience bed: looped filtered noise, subtle — started at kickoff, stopped at full time
function startCrowd(){
  try{
    if(!SOUND_ON||!AC||!noiseBuf||crowd)return;
    const src=AC.createBufferSource(); src.buffer=noiseBuf; src.loop=true; src.playbackRate.value=0.5;
    const flt=AC.createBiquadFilter(); flt.type='lowpass'; flt.frequency.value=340;
    const g=AC.createGain(); g.gain.value=0.016;
    // slow random swell LFO keeps the bed alive instead of static hiss
    const lfo=AC.createOscillator(),lg=AC.createGain();
    lfo.frequency.value=0.11; lg.gain.value=0.007;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(flt);flt.connect(g);g.connect(AC.destination);
    src.start(); lfo.start();
    crowd={src,lfo,g};
  }catch(e){}
}
function stopCrowd(){
  try{
    if(!crowd)return;
    const t=AC.currentTime;
    crowd.g.gain.setTargetAtTime(0.0001,t,0.4);
    const c=crowd; crowd=null;
    setTimeout(()=>{ try{c.src.stop();c.lfo.stop();}catch(e){} },1500);
  }catch(e){}
}

/* ================= clock & loop ================= */
function fmt(t){const s=Math.floor(t);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
let lastTs=0;
function loop(ts){
  requestAnimationFrame(loop); // scheduled first: an exception below must never kill the game loop
  const dt=Math.min((ts-lastTs)/1000,0.05)||0.016;lastTs=ts;
  try{
    update(dt);
    updateCamera(dt);
    if(G.phase==='play'||G.phase==='golden'){
      const ck=$('clock'), tx=fmt(G.t);
      if(ck.textContent!==tx) ck.textContent=tx;
      ck.classList.toggle('urgent', (G.phase==='golden'?G.GOLDEN:G.HALF)-G.t<=10);
    }
    render();
    renderCooldown();
  }catch(err){
    if(!G.err){G.err=String(err);try{console.error(err);}catch(e){}}
  }
}
placeFormation();
updateScore();syncTactics();syncDiffUI();resize();refreshTouchUI();renderCooldown();
tryLockLandscape();
document.addEventListener('pointerdown',()=>{ if(isPortraitViewport()) tryLockLandscape(); },{once:true,passive:true});
requestAnimationFrame(loop);
