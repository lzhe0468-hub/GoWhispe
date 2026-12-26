"""Night Drive / 04 v7. Run with numpy, scipy and soundfile. 120 BPM, F# minor.
No samples. Render individual post-fader tracks and the three in-game groups.
"""
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
import compose_shadow as kit
from compose_shadow import SR, hz, hp, lp, bp, place, apply_reverb, make_reverb_ir
from compose_shadow_v5 import time, env, osc, TAU

root=Path(__file__).resolve().parents[2]
out=root/'本地资料'/'研发'/'音乐试听'/'Shadow-04-v7'
out.mkdir(exist_ok=True)
dst=root/'GoWhispe-Source'/'src'/'audio'/'music'
rng=np.random.default_rng(604)
kit.rng=np.random.default_rng(406)
intro=round(4.25*SR)
loop=68*SR
N=intro+loop
tracks={k:np.zeros((N,2),'f') for k in
        'kick snare hats tom bass motor glass strings lead answer ride swell'.split()}
duck=np.ones(N,'f')
def put(k,b,j,s,g,p=0):
    place(tracks[k],s,intro+(b*16+j)*SR/8,g,p)

def pluck(m,bright=False):
    t=time(1.65 if bright else .24)
    q=TAU*hz(m)*t
    if bright:
        x=np.sin(q+.83*np.exp(-11*t)*np.sin(2.01*q))+.25*np.sin(2.002*q)+.1*np.sin(4.013*q)*np.exp(-6*t)
        return x*env(t,.005,.45,1.2)*np.exp(-2.65*t)
    x=.62*osc(q)+.42*np.sin(q)+.42*osc(2*q)*np.exp(-29*t)+.16*np.sin(3*q)
    return lp(x,4300)*env(t,.002,.064,.165)*np.exp(-13*t)

def voice(m,d,prev):
    t=time(d+.21)
    f=hz(m+np.clip(prev-m,-2,2)*np.exp(-t*65)+.085*np.sin(TAU*5.35*t)*np.minimum(1,t*2.7))
    q=TAU*np.cumsum(f)/SR
    y=np.zeros((len(t),2))
    for c,sign in enumerate([-1,1]):
        a=q*(1+sign*.0022)
        y[:,c]=.57*np.sin(q)+.49*osc(a)+.22*osc(q*(1-sign*.005))+.21*np.sin(2*a+.3)+.13*np.sin(q/2)
    return lp(y,3400)*((.77+.23*np.exp(-5*t))*env(t,.024,d,.21))[:,None]

def cloud(notes,d):
    t=time(d+.5)
    x=np.zeros((len(t),2))
    for m in notes:
        for c in range(2):
            for drift in [-.004,.004]:
                q=TAU*hz(m)*(1+drift+rng.uniform(-.002,.002))*t+rng.uniform(0,TAU)+.18*np.sin(4*t+c)
                x[:,c]+=.65*osc(q)+.34*np.sin(q)+.11*np.sin(2*q)
    return bp(x,235,4200)*env(t,.15,d,.5)[:,None]/3

def bass(m,d):
    t=time(d)
    q=TAU*hz(m)*t+.27*(1-np.exp(-105*t))
    return (.84*np.sin(q)+.26*osc(2*q)+.15*osc(3*q)*np.exp(-8*t))*env(t,.004,d-.046,.046)

def air(d,lo,hi,rate):
    t=time(d)
    x=bp(rng.normal(size=len(t)),lo,hi)
    return x/x.std()*np.exp(-t*rate)*env(t,.001,d*.64,d*.36)

kick=kit.hit_kick()
sn=air(.26,1300,9900,19)*.23
rim=kit.hit_rim_snare()
sn[:len(rim)]+=rim*.9
for i in [240,610,910]:
    sn[i:i+3100]+=.12*air(3100/SR,900,6400,55)
def hit(b,j,g):
    put('kick',b,j,kick,g)
    start=round(intro+(b*16+j)*SR/8)
    t=time(.24)
    duck[start:start+len(t)]*=1-.65*env(t,.002,.035,.205)

# Each chord has an independent bass and an open voicing for the high strings.
chords={'f':(30,[57,61,64,68,73]),'d':(38,[57,62,66,69,76]),
        'a':(33,[57,61,64,71,76]),'e':(40,[56,59,64,66,71]),
        'b':(35,[54,59,62,69,73]),'c':(37,[56,61,65,71,73])}
seq='ff'+'ffddffdd'+'baedec'+'daefdbec'+'fdaefdec'+'df'
assert len(seq)==34
for b,key in enumerate('ff'+seq,-2):
    m,notes=chords[key]
    fast=2<=b<10
    peak=16<=b<32
    last=24<=b<32
    run=fast or peak
    if b in (3,7):
        # A short lift to A before the D pedal.
        split=10
    else:split=16
    put('strings',b,0,cloud(notes,1.38 if b==15 else 1.95),.26 if peak else .12 if fast else .205)
    if not run:
        for j,h in [(0,2),(6,4),(11,3)]:
            if b==15 and j>6: continue
            put('glass',b,j,pluck(notes[h]+(12 if h==2 else 0),True),.26 if j==0 else .155,(-1)**(j//5)*.48)
        if b in (-2,-1,0,1,10,12,14,32):
            put('bass',b,0,bass(m,1.76),.31)
    if run or b in (14,15):
        for j in range(16):
            if b in (9,15,31) and j>=13:break
            if b==14 and j%2:continue
            r=m if j<split else 33
            if j%4 in (1,2,3):
                put('bass',b,j,bass(r+(12 if j%4==3 else 0),.123),[0,.53,.67,.32][j%4])
            elif j%4==0:
                put('bass',b,j,bass(r,.124),.48)
            # Rolling 16ths: octave pedal, fifth and upper chord accents.
            pattern=[12,19,24,12,19,12,24,31,12,19,24,12,31,24,19,24]
            pitch=r+pattern[j]-(12 if r>=38 and pattern[j]>24 else 0)
            if j in (3,11,15):pitch=notes[(j//4+b)%4]
            put('motor',b,j,pluck(pitch),[.31,.23,.36,.24][j%4]*(1.08 if fast else .92),.31*(-1)**(j//2))
    if run:
        for j in (0,4,8,12):
            if j==12 and b in (9,31):continue
            hit(b,j,(1.19 if j==0 else 1.06) if peak else .95)
            if j in (4,12):put('snare',b,j,sn,.73 if peak else .55)
            put('hats',b,j+2,air(.15,6800,14100,23),.095 if peak else .068,.38*(-1)**(j//4))
            put('ride',b,j+1,air(.073,5100,12200,46),.052,-.56)
            put('ride',b,j+3,kit.hit_wood_tick(1120),.14,.58)
        for j in ([2,7,10,14] if last else [2,10]):
            put('glass',b,j,pluck(notes[(j//4+b)%4]+12,True),.092 if peak else .115,.59*(-1)**(j//4))
    if b in (-1,0,1,5,9,13,19,23,27,31):
        for j,f in [(0,92),(6,119),(10,138),(13,101),(14.5,87)]:
            put('tom',b,j,kit.hit_dum(f),.39 if b<2 else .32,.48*(-1)**int(j/3))
    if b in (2,10,16,24,32):
        put('swell',b,0,air(1.9,4800,13200,3.3),.095,-.36)
        put('swell',b-1,0,air(1.8,1800,8500,2.55)[::-1],.077,.41)

# Five lamps. The intro ends independently so the race loop never repeats it.
for i in range(5):
    place(tracks['tom'],kit.hit_dum(78+i*9),round(i*.85*SR),.56)
# Four bars of pickup. Keep the quarter accents audible through the doubles.
for j in range(0,32,4):
    put('snare',12,j,sn,.075+.012*j/4,(-1)**(j//4)*.17)
for i in range(48):
    j=i if i<16 else 16+(i-16)/2
    accent=1 if j%4==0 else .83 if j%1==0 else .57
    stroke=sn if i%2==0 else np.interp(np.arange(len(sn))*1.035,np.arange(len(sn)),sn,right=0)*.94
    put('snare',14,j,stroke,(.16+.40*(j/32)**1.4)*accent,(-1)**i*.22)
for i,j in enumerate([0,4,6,8,10,11,12,13,14,15]):
    put('tom',15,j,kit.hit_dum(98+i*8,.15),.29+.016*i,(-1)**i*.41)
# Tension continues up to the first hit, with a second, shorter pickup later.
for b in (15,23):
    put('swell',b,8,air(1,1250,7800,4)[::-1],.078,-.24)
for i in range(12):
    put('snare',23,10+i/2,sn,.17+.018*i if i%2==0 else .12,(-1)**i*.33)
# Tuning the impact tails to each new bass root keeps the low end defined.
for b,g in [(2,.74),(6,.52),(16,1),(20,.72),(24,1.12),(28,.85)]:
    root_note,notes=chords[seq[b]]
    t=time(.92)
    q=TAU*(hz(root_note)*t+1.8*(1-np.exp(-45*t)))
    boom=(np.sin(q)+.33*np.sin(2*q))*env(t,.035,.12,.80)*np.exp(-3.9*t)
    put('tom',b,0,boom,.54*g)
    for side,m in [(-.6,notes[2]),(.6,notes[3])]:
        put('glass',b,0,pluck(m+12,True),.19*g,side)
        put('tom',b,.12,kit.hit_dum(115+side*35,.42),.41*g,side)
    put('swell',b,0,air(1.24,3450,11500,5.5),.104*g,.35)
# Octave strings lift the attack of the theme without brightening the lead.
for b in range(16,32):
    notes=chords[seq[b]][1]
    for j,h in [(0,1),(3,2),(6,3),(10,2),(14,1)]:
        put('strings',b,j,voice(notes[h],.135,notes[h]),.145 if b<24 else .19)
    if b%4==3:
        for j,h in [(10,143),(13,125),(15,98)]:
            put('tom',b,j,kit.hit_dum(h,.19),.34,.45 if j==13 else -.45)

# Long breath above a moving bass, then a higher answer at the second crest.
phrases={
  6:[(0,61,5),(6,64,3),(10,66,7)],7:[(3,68,3),(7,69,8)],
  8:[(0,66,7),(9,64,2),(12,62,6)],9:[(4,61,5)],
  10:[(2,66,12)],11:[(0,64,5),(6,61,8)],12:[(0,59,9),(10,64,6)],
  13:[(1,66,13)],14:[(0,68,6),(7,71,7)],15:[(0,73,10)],
  16:[(0,69,6),(7,73,3),(10,76,9)],17:[(4,73,4),(9,71,3),(12,69,4)],
  18:[(0,68,6),(6,66,2),(9,64,4),(14,68,2)],19:[(0,69,11),(12,64,3)],
  20:[(0,66,6),(6,69,4),(11,73,6)],21:[(3,71,3),(7,69,4),(12,66,4)],
  22:[(0,68,5),(6,71,5),(12,76,5)],23:[(2,73,8),(12,68,2),(14,65,2)],
  24:[(0,66,3),(3,69,3),(6,73,5),(12,76,3)],25:[(0,78,10),(11,76,2),(14,73,2)],
  26:[(0,76,6),(7,73,3),(10,71,2),(12,69,4)],27:[(0,68,9),(10,71,3),(14,76,2)],
  28:[(0,73,6),(6,76,4),(10,78,7)],29:[(3,76,3),(6,73,4),(11,69,5)],
  30:[(0,71,5),(6,68,4),(10,64,6)],31:[(0,65,7),(8,68,4)],32:[(0,66,12)]}
prev=61
for b,events in phrases.items():
    for j,m,d in events:
        put('lead',b,j,voice(m,d/8-.018,prev),.39 if 16<=b<32 else .225)
        prev=m
    if 16<=b<32:
        notes=chords[seq[b]][1]
        for j,h in [(0,0),(6,1),(10,2),(13,3)]:
            put('answer',b,j,voice(notes[h],.32,notes[h]),.19 if b>=24 else .13)
        if b>=24:
            put('strings',b,2,cloud([notes[2]+12,notes[3]+12],1.44),.155)

# Mix returns into their own instrument. Keep drum attacks dry.
for k,wet,decay in [('snare',.12,10),('tom',.17,7),('glass',.45,2.1),
                    ('lead',.23,3.6),('strings',.24,2.8),('answer',.15,5)]:
    x=tracks[k]
    if k in ('glass','lead'):
        for j in (2,1):
            n=round(.375*j*SR)
            x[n:]+=x[:-n,::-1]*((.32 if k=='glass' else .17)**j)
    x[:]=apply_reverb(x,make_reverb_ir(2.8,decay,5800),wet,350)
for k,amount in dict(bass=1,motor=.48,strings=.73,lead=.21,glass=.23,answer=.5).items():
    tracks[k]*=(1-amount+amount*duck[:,None])
# Balance the short attacks against sustained notes before bus limiting.
for k,level in dict(snare=1.85,hats=2.05,motor=1.52,strings=.71,
                    lead=.84,answer=.86,ride=1.85,tom=.87,glass=1.10).items():
    tracks[k]*=level
for k,amount in dict(lead=.75,motor=1.4,glass=.65,strings=.47,bass=.32).items():
    tracks[k]+=amount*hp(tracks[k],1550)
# The last lap and the lead-in share the same F# chord and beat grid.
# Match the pre-roll waveform before the wrap instead of fading to silence.
n=round(.98*SR)
theta=np.linspace(0,np.pi/2,n)[:,None]
for k,x in tracks.items():
    x[-n:]=x[-n:]*np.cos(theta)+x[intro-n:intro]*np.sin(theta)
    # Contrast between the suspended middle and both lifts, smooth transitions.
    seconds=np.arange(N)/SR-intro/SR
    x*=np.interp(seconds,[19,20,27,31.98,32,47.8,48,63,64],
                 [1,.87,.87,.94,1.12,1.12,1.21,1.21,1])[:,None]

groups={'beat':'kick snare hats tom bass','melody':'lead strings motor glass swell','heat':'ride answer'}
total=sum(tracks.values())
gain=.16/np.sqrt(np.mean(total**2))
peak=np.maximum(abs(total).max(1),abs(total-tracks['answer']-tracks['ride']).max(1))
limit=maximum_filter1d(peak,2205)
fader=uniform_filter1d(np.minimum(gain,.84/np.maximum(.001,limit)),1101)
# The limiter has look-ahead, so also match gain at the wrap.
fader[-n:]+=np.sin(theta[:,0])**8*(fader[intro-n:intro]-fader[-n:])
for k,x in tracks.items():
    x*=fader[:,None]
    sf.write(out/(k+'.wav'),x,SR,subtype='PCM_24')
mix=sum(tracks.values())
sf.write(out/'Night-Drive-v7.wav',mix,SR,subtype='PCM_24')
# Standalone listening copy resolves after one more downbeat.
preview=np.vstack([mix,mix[intro:intro+2*SR]])
preview[-SR:]*=np.linspace(1,0,SR)[:,None]
sf.write(out/'Night-Drive-v7.mp3',preview,SR,compression_level=.1)
def encode(k,x):
    path=dst/('shadow-'+k+'.mp3')
    sf.write(path,x,SR,compression_level=.12)
    y,sr=sf.read(path)
    assert sr==SR and y.shape==x.shape and abs(y).max()<1
    return y
encode('intro',mix[:intro])
head=SR//5
layers={k:encode(k,np.pad(sum(tracks[i][intro:] for i in names.split()),
                         ((head,head),(0,0)),mode='wrap')) for k,names in groups.items()}
for x in [sum(layers.values()),layers['beat']+layers['melody']]:
    print('peak',abs(x).max(),'rms',10*np.log10(np.mean(x*x)),
          np.round(10*np.log10(np.mean(x[head:-head].reshape(17,-1)**2,axis=1)),1))
    assert abs(x).max()<.99
