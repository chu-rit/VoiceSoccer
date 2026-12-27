# JS WebAudio 절차적 sfx를 numpy로 베이크 — tone/noiseHit/crowdSwell 1:1 포팅
import numpy as np, wave, os

SR = 22050
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets", "sfx")

def osc_type(t_phase, typ):
    if typ == 'sine': return np.sin(t_phase)
    if typ == 'square': return np.sign(np.sin(t_phase))
    if typ == 'triangle': return 2/np.pi * np.arcsin(np.sin(t_phase))
    if typ == 'sawtooth': return (t_phase/np.pi) % 2 - 1
    return np.sin(t_phase)

def tone(f, dur, delay, typ, vol, fEnd=None, vib=None, n=0, buf=None):
    i0 = int(delay*SR); ln = int(dur*SR)+8
    if buf is None or i0+ln > len(buf): return n
    t = np.arange(ln)/SR
    if fEnd:
        k = np.log(max(1,fEnd)/f)/dur
        ph = 2*np.pi*f/k*(np.exp(k*t)-1)
    else:
        ph = 2*np.pi*f*t
    if vib:
        ph = ph + 2*np.pi*f*0.035/vib*(1-np.cos(2*np.pi*vib*t))/ (2*np.pi) * vib
        # 간단화: LFO 진동수 변조 — 위상에 sin항 추가
        ph = 2*np.pi*f*t + (f*0.035/vib)*np.sin(2*np.pi*vib*t)*2*np.pi/ (2*np.pi)
        ph = 2*np.pi*f*t + (f*0.035/vib)*np.sin(2*np.pi*vib*t)
    w = osc_type(ph, typ)
    g = vol*np.exp(-t/dur*np.log(vol/0.001*vol)/1)  # exp 램프 근사
    g = vol*np.power(0.001/vol, t/dur)
    buf[i0:i0+ln] += w*g
    return max(n, i0+ln)

def noise_hit(dur, delay, freq, vol, typ='lowpass', fEnd=None, q=0.8, attack=None, n=0, buf=None, rng=None):
    i0 = int(delay*SR); ln = int(dur*SR)+8
    if buf is None or i0+ln > len(buf): return n
    nz = rng.standard_normal(ln)
    # FFT 영역 필터 (노이즈 버스트엔 충분한 근사)
    spec = np.fft.rfft(nz)
    fr = np.fft.rfftfreq(ln, 1/SR)
    if typ == 'lowpass':
        fe = fEnd if fEnd else freq
        cf = np.linspace(freq, fe, ln)
        # 프레임별 cutoff가 다르므로 — 간단히 평균 cutoff로
        cm = (freq+fe)/2
        resp = 1/(1+(fr/cm)**2)
    elif typ == 'highpass':
        resp = (fr/freq)**2/(1+(fr/freq)**2)
    else:  # bandpass
        cm = (freq+(fEnd or freq*0.4))/2
        bw = cm*0.9/max(q,0.1)
        resp = 1/(1+((fr-cm)/max(bw,1))**2)
        resp[fr < cm*0.15] *= 0.2
    nz = np.fft.irfft(spec*resp, ln)
    nz /= max(np.abs(nz).max(), 1e-9)
    t = np.arange(ln)/SR
    if attack:
        g = np.minimum(t/attack, 1.0)*vol
        g *= np.power(0.001/vol, t/dur)
    else:
        g = vol*np.power(0.001/vol, t/dur)
    buf[i0:i0+ln] += nz*g*0.55
    return max(n, i0+ln)

def crowd(vol, dur, delay, f0=900, f1=350, **kw):
    return noise_hit(dur, delay, f0, vol, 'bandpass', f1, 0.6, 0.12, **kw)

def build(events, extra_tail=0.1):
    # events: list of (kind, args...) — 총 길이 산출 후 렌더
    total = 1.0
    for ev in events:
        d = ev[2] + (ev[1] if ev[0] in ('t','n') else 0)
        total = max(total, d+extra_tail+0.1)
    buf = np.zeros(int(total*SR)+16)
    rng = np.random.default_rng(7)
    n = 0
    for ev in events:
        if ev[0] == 't':
            _, dur, delay, f, typ, vol, fEnd, vib = ev
            n = tone(f, dur, delay, typ, vol, fEnd, vib, n, buf)
        else:
            _, dur, delay, freq, vol, typ, fEnd, q, attack = ev
            n = noise_hit(dur, delay, freq, vol, typ, fEnd, q, attack, n, buf, rng)
    return buf[:n]

def T(dur, delay, f, typ='square', vol=0.2, fEnd=None, vib=None):
    return ('t', dur, delay, f, typ, vol, fEnd, vib)
def N(dur, delay, freq, vol, typ='lowpass', fEnd=None, q=0.8, attack=None):
    return ('n', dur, delay, freq, vol, typ, fEnd, q, attack)
def C(vol, dur, delay, f0=900, f1=350):
    return ('n', dur, delay, f0, vol, 'bandpass', f1, 0.6, 0.12)

SFX = {
 'kickSoft':   [N(0.045,0,800,0.22), T(0.06,0,150,'sine',0.28,62)],
 'kickHard':   [N(0.06,0,1300,0.3), T(0.11,0,170,'sine',0.5,48)],
 'shootPower': [N(0.09,0,1600,0.38), T(0.2,0,150,'sine',0.6,40), T(0.3,0.02,600,'sawtooth',0.22,220), C(0.3,1.1,0.03)],
 'header':     [N(0.04,0,500,0.2), T(0.07,0,115,'sine',0.24,58)],
 'tackle':     [N(0.07,0,600,0.3), T(0.12,0,95,'sine',0.34,45)],
 'bounce':     [T(0.045,0,135,'sine',0.06,70)],
 'post':       [T(0.55,0,1568,'triangle',0.16), T(0.55,0,2093,'triangle',0.16), T(0.55,0,2637,'triangle',0.16), N(0.03,0,3200,0.14,'highpass')],
 'save':       [N(0.05,0,900,0.25), T(0.08,0,140,'sine',0.3,55), C(0.28,0.9,0.05,1000,420)],
 'whistle':    [T(0.32,0,2350,'square',0.13,None,23)],
 'whistleLong':[T(0.95,0,2350,'square',0.14,None,19)],
 'whistleFoul':[T(0.16,0,2350,'square',0.13,None,23), T(0.28,0.2,2350,'square',0.13,None,23)],
 'goalBlue':   [C(0.5,2.4,0,850,340)] + [T(0.16,0.06+i*0.11,f,'triangle',0.2) for i,f in enumerate([523,659,784,1047])],
 'goalRed':    [C(0.3,1.6,0,420,240), T(0.3,0,392,'triangle',0.14), T(0.45,0.24,311,'triangle',0.14)],
 'golden':     [T(0.5,0,2350,'square',0.14,None,20), C(0.35,1.6,0.2,700,350)],
 'endWin':     [T(0.2,i*0.13,f,'triangle',0.18) for i,f in enumerate([523,659,784,1047,1319])] + [C(0.4,2.6,0,800,350)],
 'endLose':    [T(0.35,i*0.24,f,'triangle',0.15) for i,f in enumerate([392,330,262])],
 'click':      [T(0.028,0,1200,'square',0.035)],
 'confirm':    [T(0.06,0,660,'square',0.09), T(0.08,0.06,990,'square',0.09)],
 'error':      [T(0.17,0,210,'sawtooth',0.08,150)],
 'praise':     [T(0.1,i*0.07,f,'sine',0.13) for i,f in enumerate([523,659,784])],
 'scold':      [T(0.2,0,165,'square',0.08), T(0.2,0,175,'square',0.08)],
 'sub':        [T(0.07,0,520,'square',0.09), T(0.09,0.07,780,'square',0.09)],
 'micOn':      [T(0.05,0,880,'sine',0.1), T(0.07,0.05,1320,'sine',0.1)],
 'micOff':     [T(0.05,0,1320,'sine',0.09), T(0.07,0.05,880,'sine',0.09)],
 'soGoal':     [N(0.05,0,1300,0.3), T(0.11,0,170,'sine',0.45,48), C(0.35,1.4,0.08,800,380)],
 'soMiss':     [N(0.05,0,1300,0.25), T(0.11,0,170,'sine',0.4,48), C(0.25,1.0,0.08,380,220)],
}

os.makedirs(OUT, exist_ok=True)
for name, events in SFX.items():
    buf = build(events)
    peak = np.abs(buf).max()
    if peak > 0.95: buf = buf/peak*0.95
    pcm = (buf*32767).astype(np.int16)
    p = os.path.join(OUT, name+'.wav')
    with wave.open(p, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print(name, round(len(buf)/SR,2), 's')
print('BAKED', len(SFX))
