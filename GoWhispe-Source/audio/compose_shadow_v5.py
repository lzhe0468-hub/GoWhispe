"""04 • Afterglow. Instrumental revision of compose_shadow, not part of game build.
Run with numpy, scipy and soundfile. Times below are bars at 120 BPM.
No external samples. The v4 kick and hand drums, A minor motif and descending
bass are retained. Bowed lead and harmonies take the place of octave guitar.
"""
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve
import compose_shadow as v4
from compose_shadow import SR, hz, bp, lp, hp, place

B = 0.5
BAR = int(4*B*SR)
TAU = np.pi*2
rng = np.random.default_rng(40405)

def time(d):
    return np.arange(round(d*SR))/SR

def env(t, a, hold, r):
    return np.sin(np.minimum(1,t/a)*np.pi/2)**2 * np.cos(np.clip((t-hold)/r,0,1)*np.pi/2)**2

def osc(p):
    # Smooth analog ramp, rounded fold at the phase transition.
    return np.arctan2(.86*np.sin(p),1-.86*np.cos(p))

def strings(notes, dur, open_up):
    t=time(dur+.49)
    y=np.zeros((len(t),2))
    for j,m in enumerate(notes):
        for i,cents in enumerate([-10,-3,3,10]):
            phase=TAU*hz(m)*2**((cents+rng.uniform(-1,1))/1200)*t
            phase+=rng.uniform(0,TAU)+.25*np.sin(TAU*rng.uniform(.26,.8)*t+j)
            wave=osc(phase)*.84+.23*np.sin(phase)
            y[:,i%2]+=wave
    a=env(t,.15 if open_up else .37,dur,.49)
    return hp(lp(y,3000 if open_up else 1420,2),148)*a[:,None]/np.sqrt(2*len(notes))

def bow(m,d,glide=0):
    # A soft, sustained middle register with a slow bloom instead of a bright attack.
    t=time(d+.32)
    bent=glide*np.exp(-t*44)+.105*np.sin(5.1*TAU*t)*np.minimum(1,t*2)**2
    p=np.cumsum(hz(m+bent))*TAU/SR
    y=np.zeros((len(t),2))
    for k,detune in enumerate([-.0033,.0033]):
        q=p*(1+detune)+.21*np.sin(4*t+k)
        y[:,k]=.59*np.sin(p)+.21*np.sin(2*p+.21)+.52*osc(q)+.14*osc(.5*q)
    a=env(t,min(.066,d*.2),d,.32)*(.84+.16*np.sin(t*4))
    return hp(lp(y,1750,3),105)*a[:,None]

def pulse(m,d):
    t=time(d)
    f=hz(m)
    p=TAU*t*f+.32*(1-np.exp(-t*78))
    y=.68*np.sin(p)+.19*np.sin(2*p)+.29*osc(p*1.002)+.48*osc(2*p)*np.exp(-t*18)
    return lp(np.tanh(y*1.38),900,2)*env(t,.004,d*.6,d*.4)*(.6+.4*np.exp(-t*13))

def key(m, clear=False):
    t=time(.81)
    p=TAU*t*hz(m)
    x=.52*np.sin(p+.75*np.sin(2.003*p)*np.exp(-t*12))+.42*osc(p*.998)
    return lp(x,3600 if clear else 1850)*env(t,.012,.18,.63)*np.exp(-t*6)

def noise(duration,lo,hi,decay):
    t=time(duration)
    x=bp(rng.standard_normal(len(t)),lo,hi)
    return x/x.std()*np.exp(-t*decay)*env(t,.002,duration*.65,duration*.35)

def space(x,decay,amount):
    wet=np.zeros_like(x)
    t=time(2.5)
    for c in range(2):
        ir=lp(rng.normal(size=len(t)),3700)*np.exp(-t*decay)*env(t,.045,2,.5)
        ir/=np.linalg.norm(ir)
        wet[:,c]=fftconvolve(x[:,c],ir)[:len(x)]
    return x+hp(wet,240)*amount

def echoes(x,amount):
    y=x.copy()
    for i in range(1,5):
        off=int(B*.75*i*SR)
        y[off:]+=x[:-off,::-1 if i%2 else 1]*amount*.49**(i-1)
    return y

def compose(stems=False, clear=False, home=False):
    global rng
    rng=np.random.default_rng(40405)
    length=36*BAR
    def bus():return np.zeros((length,2),dtype='f')
    drums,sub,pads,mel,arp=[bus() for _ in range(5)]
    v4.rng=np.random.default_rng(4043)
    kick=v4.hit_kick()
    clap=noise(.35,1100,6500,13)
    snare=noise(.45,370,4500,8)*.2
    snare[:len(clap)] += .35*clap
    for onset in [0,.008,.022]:
        hit=v4.hit_rim_snare()
        n=int(onset*SR)
        snare[n:n+len(hit)] += hit*(.83 if not n else .22)
    snare*=.73*env(time(.45),.0006,.21,.11)
    duck=np.ones(length)
    def put(dst,x,b,beat,g,pan=0):
        place(dst,x,(b+beat/4)*BAR,g,pan)
    def thump(b,beat,g):
        put(drums,kick,b,beat,g)
        start=round((b+beat/4)*BAR)
        t=time(.32)
        duck[start:start+len(t)]*=1-.64*env(t,.003,.035,.285)
    # First progression uses the same roots as v4. The second opens into a major lift.
    harmony=[(33,[52,57,60,64,71]),(29,[53,57,60,64,67]),
             (38,[50,57,60,65,69]),(28,[52,55,59,62,67]),
             (29,[53,57,60,64,69]),(31,[50,55,59,62,69]),
             (33,[52,57,60,64,72]),(36,[48,55,60,64,67])]
    sequence=[0,1,2,3]+[0,1,2,3]*2+[4,5,6,7]+[1,2,0,3]+[4,5,0,3]+[0,1,2,3,4,5,6,7]+[0,1,3,0]
    for b,ch in enumerate(sequence):
        root,notes=harmony[ch]
        peak=24<=b<32
        run=4<=b<16 or 20<=b<35
        put(pads,strings(notes,1.92 if b!=35 else 1.4,peak),b,0,
            .34 if peak else .215 if run else .19)
        if run and b!=23:
            for beat in ([0,1,2,3] if peak or 12<=b<16 else [0,1.75,2.5]):
                thump(b,beat,.96 if peak else .86)
            for beat in [1,3]:
                put(drums,snare,b,beat,.69 if peak else .59)
                put(drums,noise(.22,900,3700,12),b,beat+.025,.088,-.56)
            for i in range(4):
                put(drums,noise(.23,4300,9700,15 if peak else 32),b,i+.51,.059 if peak else .037,(-1)**i*.48)
            if b%4==3:
                for i in range(3):put(drums,v4.hit_dum(112-17*i),b,3.25+i*.25,.3+i*.075,.48-i*.42)
        elif b<4 or b in [16,18,23,35]:
            thump(b,0,.73)
            if b<4:
                for a in [1.5,3.5]:put(drums,v4.hit_dum(83),b,a,.4,.16)
        if run:
            for j in range(16):
                if b==23 and j>=8:break
                if not peak and j%2 and j not in (3,11,15):continue
                if peak and j in (4,12):continue
                shift=12 if j in (3,7,11,14) else 0
                gain=[.75,.32,.72,.44][j%4]
                put(sub,pulse(root+shift,.121 if peak or j%4!=0 else .23),b,j/4,gain)
        if b<16 or 20<=b<35:
            for j,n in enumerate([1,3,2,4,1,3,0,2]):
                if b<4 and j%2:continue
                if b==23 and j>=5:break
                put(arp,key(notes[n],clear),b,j*.5+.012,.16 if not peak else .115,(-1)**j*.55)
    if home:
        # Alternating strokes accelerate into the first downbeat at 48 s.
        for i in range(40):
            step=i if i<24 else 24+(i-24)*.5
            accent=1 if step%4==0 else .78 if step%1==0 else .55
            hit=snare if i%2==0 else np.interp(np.arange(len(snare))*1.04,np.arange(len(snare)),snare,right=0)
            put(drums,hit,22,step/4,(.115+.43*(step/32)**1.6)*accent,(-1)**i*.24)
        for j in [0,4,8,12,16,20,24,26,28,30,31]:
            put(drums,v4.hit_dum(86+j*1.95,.19),22,j/4,.26+j*.006,(-1)**(j//2)*.38)
        # First lift, main theme and brighter second half. Leave the opening soft.
        for b,weight in [(4,.45),(8,.63),(12,.75),(24,1),(28,1.08)]:
            root,notes=harmony[sequence[b]]
            t=time(.8)
            q=TAU*(hz(root+12 if root<32 else root)*t+1.2*(1-np.exp(-48*t)))
            impact=(np.sin(q)+.24*np.sin(2*q))*env(t,.021,.11,.69)*np.exp(-4*t)
            put(drums,impact,b,0,.52*weight)
            for pan,m in [(-.62,notes[2]),(.62,notes[3])]:
                put(arp,key(m+12,True),b,.01,.27*weight,pan)
                put(drums,v4.hit_dum(120+pan*36,.42),b,.025,.36*weight,pan)
        for b in (11,27):
            for i in range(8):
                put(drums,snare,b,3+i/8,.12+.024*i,(-1)**i*.28)
        for b in range(24,32):
            notes=harmony[sequence[b]][1]
            for j,h in [(0,1),(3,2),(6,3),(10,2),(14,1)]:
                put(arp,key(notes[h]+12,True),b,j/4,.117 if b<28 else .18,(-1)**h*.53)
    else:
        # Accelerating low tom build, then a breath on the last half beat.
        for j,beat in enumerate([0,1,2,2.5,3,3.5,4,4.5,5,5.25,5.5,5.75,6,6.25,6.5,6.75,7,7.125,7.25]):
            put(drums,v4.hit_dum(84+j*2.6,.21) if j<8 else snare,22,beat,.16+j*.021,(-1)**j*.28)
    for b in (4,12,24,28,32):
        air=noise(2,630,6350,1.98) * (.55 if clear else 1)
        put(drums,air[::-1],b-1,0,.085 if b==24 else .033,-.42)
        put(drums,air,b,0,.082,.45)
        put(drums,v4.hit_dum(54,.7),b,0,.36)
    # Recast the rising four-note cell of v4 in long phrases. No octave jump.
    theme=[
        [(0,57,1.4),(1.5,60,.46),(2,62,.49),(2.5,64,2.9)],
        [(1.5,62,.48),(2,60,1.42),(3.5,57,.46)],
        [(0,62,1.9),(2,60,.71),(2.75,57,1.13)],
        [(0,59,2.46),(2.5,55,.68),(3.25,52,.64)],
        [(0,60,.72),(.75,64,.68),(1.5,69,3.1)],
        [(.75,67,1.16),(2,62,.65),(2.75,59,1.1)],
        [(0,64,1.4),(1.5,60,.46),(2,57,2.33)],
        [(.5,55,.92),(1.5,60,1.46),(3,64,.86)]]
    for start,amp in [(8,.215),(24,.305)]:
        prev=57
        for k,bar in enumerate(theme):
            for beat,n,d in bar:
                put(mel,bow(n,d*B,np.clip(prev-n,-2,2)),start+k,beat,amp)
                if start==24:
                    put(mel,bow(n-12,d*B),start+k,beat+.022,.115)
                prev=n
    for b,beat,n,d in [(2,2,57,2),(3,0,59,2.5),(16,0,60,3),(17,2,57,2),(18,0,52,4),
                       (20,0,57,3),(21,0,59,3),(22,0,60,2),(22,2,62,2),(23,0,64,2.75),
                       (32,0,57,1.75),(32,2,60,1),(32,3,62,1),(33,0,64,3),(34,0,59,3),(35,0,57,2.8)]:
        put(mel,bow(n,d*B),b,beat,.19)
    if clear:
        # Keep the bowed lead soft. Give short notes and drum attacks more room.
        drums=space(drums+.52*hp(drums,1850),12,.06)
        mel=space(echoes(mel,.13),4.6,.15)
        pads=space(.78*hp(pads,275),3.8,.13)
        arp=space(echoes(arp,.19),5,.12)
        arp=1.18*arp+.56*hp(arp,1150)
        sub=hp(sub,34)
    else:
        drums=space(drums,8,.12)
        mel=space(echoes(mel,.25),2.5,.32)
        pads=space(pads,2.2,.24)
        arp=space(echoes(arp,.33),3,.25)
    if home:
        return dict(drums=drums,bass=sub*duck[:,None],strings=pads*(.36+.64*duck[:,None]),
                    keys=arp*(.36+.64*duck[:,None]),lead=mel*(.8+.2*duck[:,None]))
    lift=np.ones(length)
    lift[23*BAR:24*BAR]=np.interp(np.arange(BAR)/BAR,[0,.78,.9,1],[1,1,.15,.15])
    mix=drums+sub*duck[:,None]+(pads+arp)*(.36+.64*duck[:,None])+mel*(.8+.2*duck[:,None])
    mix=hp(lp(mix*lift[:,None],13200),26)
    mix*=env(np.arange(length)/SR,.003,70.54,1.46)[:,None]
    mastered=.66*np.tanh(mix*.88)
    if not stems:
        return mastered
    # Apply the same master gain to each bus so the full mix still equals v5.
    gain=np.divide(mastered,mix,out=np.full_like(mix,.66*.88),where=mix!=0)
    def render(bus):
        return hp(lp(bus*lift[:,None],13200),26)*gain*env(np.arange(length)/SR,.003,70.54,1.46)[:,None]
    beat=render(drums+.78*sub*duck[:,None])
    heat=render((.78*arp+.24*pads)*(.36+.64*duck[:,None])+.22*sub*duck[:,None])
    return dict(beat=beat,heat=heat,melody=mastered-beat-heat)

if __name__=='__main__':
    dest=Path(__file__).resolve().parents[2]/'本地资料'/'研发'/'音乐试听'
    dest.mkdir(parents=True,exist_ok=True)
    y=compose()
    sf.write(dest/'Shadow-04-demo-v5.wav',y,SR,subtype='PCM_24')
    sf.write(dest/'Shadow-04-demo-v5.mp3',y,SR,compression_level=.18)
    print('peak',np.abs(y).max(),'rms per 8s',np.round(10*np.log10(np.mean(y.reshape(9,-1)**2,axis=1)),1))

