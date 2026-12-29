"""Summit: original race music for circuit 02 (Apex Grand Prix, the snow peaks). Every sound is synthesised here, no samples.

Five lamps (4.25 s) of ground rumble, one timpani stroke at lights out, held synth chords, a dry broken groove, drums alone,
a wordless voice over the snow (bars 15-22), then the same tune on electric guitar with power chords, ending in D major.
112.94 BPM, so the five lamps are exactly two bars. Loop: 32 bars, 68 s.

  python compose_apex.py OUTDIR [--encode]     -> apex-beat / melody / heat / intro (wav), a preview; --encode also writes the mp3 files
"""
import sys
from pathlib import Path
import numpy as np, soundfile as sf
from numba import njit
from scipy.signal import butter, sosfilt, fftconvolve, lfilter
from scipy.ndimage import maximum_filter1d, uniform_filter1d
SR=44100; S16=.1328125*SR; BAR=16*S16; LAMP=.85*SR; M=int(round(5*LAMP)); BARS=32; N=int(M+BAR*BARS+4*SR)
rng=np.random.default_rng(41); hz=lambda m:440*2**((np.asarray(m,float)-69)/12); at=lambda bar,s=0:int(round(M+(bar-1)*BAR+s*S16)); T=np.arange(N)/SR
def saw(f,ph=None):
    f=np.asarray(f,float); d=f/SR; p=((rng.random() if ph is None else ph)+np.cumsum(d))%1.; y=2*p-1
    a=p<d; u=p[a]/d[a]; y[a]-=2*u-u*u-1; a=p>1-d; u=(p[a]-1)/d[a]; y[a]-=u*u+2*u+1; return y
@njit(cache=True)
def svf(x,cut,q,mode):
    n=len(x); out=np.empty(n); a=b=0.; k=1./q
    for i in range(n):
        g=np.tan(np.pi*min(cut[i],18000.)/44100.); h=1./(1.+g*(g+k)); hp=(x[i]-(g+k)*a-b)*h
        v=g*hp; bp=v+a; a=bp+v; v=g*bp; lp=v+b; b=lp+v; out[i]=lp if mode==0 else bp*k
    return out
def lp24(x,cut,q=.9):
    f=lambda c:svf(svf(c,cut,.6,0),cut,q,0); return f(x) if x.ndim==1 else np.stack([f(c) for c in x])
def filt(x,kind,f,o=2): return sosfilt(butter(o,np.asarray(f)/(SR/2),kind,output='sos'),x,axis=-1)
def env(n,a,r): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.clip((n/SR-t)/r,0,1)
def add(bus,s,i,g=1.):
    m=min(s.shape[-1],bus.shape[-1]-i); bus[...,i:i+m]+=g*s[...,:m]
def pan(x,p): a=(p+1)*np.pi/4; return np.stack([x*np.cos(a),x*np.sin(a)])*1.41
def hall(rt,bright):
    n=int(rt*1.2*SR); t=np.arange(n)/SR; w=rng.standard_normal((2,n)); lo=filt(w,'low',1200); hi=filt(w,'low',bright)-lo
    x=(lo*np.exp(-6.9*t/rt)+.8*hi*np.exp(-6.9*t/(rt*.6)))*np.minimum(1,t/.03); x=filt(x,'high',170); return x/np.sqrt((x**2).sum(1,keepdims=True))
def wet(x,ir): return np.stack([fftconvolve(c,k)[:N] for c,k in zip(x,ir)])
def lufs(x):
    a=lfilter([1.5308412300503478,-2.6509799951547297,1.169079079921587],[1,-1.6636551132560204,.7125954280732254],x); a=lfilter([1.,-2.,1.],[1,-1.9891696736297957,.9891990357870394],a); return -.691+10*np.log10((a**2).mean(-1).sum()+1e-12)

# ---------------------------------------------------------------- harmony: one chord for two bars. (bar, bars, sub, wall, choir)
CH=[(1,2,26,[38,45,50,57,62],[57,62,65]),(3,2,26,[38,46,50,58,62],[58,62,65]),
    (5,2,26,[38,45,50,57,62],[57,62,65]),(7,2,26,[38,43,50,55,62],[58,62,67]),(9,2,34,[46,53,58,62,65],[58,65,70]),(11,1,33,[45,52,57,62,64],[57,62,64]),(12,1,33,[45,52,57,61,64],[57,61,64])]
TH=[(1,2,69),(3,2,70),(5,2,74),(7,1,74),(8,1,70),(9,2,77),(11,1,76),(12,1,73)]   # one long note at a time
Z=lambda:np.zeros((2,N)); wall,choir,lead,rum,tim,drm,snr,hat,swp,bed=[Z() for _ in range(10)]; sub,pulse=np.zeros(N),np.zeros(N)
def deep(m,i,n,g=1.,a=.01): t=np.arange(n)/SR; add(sub,np.tanh(1.4*np.sin(2*np.pi*hz(m)*t))/.88*env(n,a,.08),i,g)
FORM=((650,1.,7),(1080,.55,8),(2650,.28,10),(3300,.16,10))
def ooh(notes,i,n,g):
    src=np.zeros((2,n)); t=np.arange(n)/SR
    for m in notes:
        for c in(-1,-.4,.4,1): src+=pan(saw(hz(m+.09*c+.14*np.minimum(1,t/.9)*np.sin(2*np.pi*(4.7+.5*rng.random())*t+6*rng.random()))),c*.9)
    y=sum(a*np.stack([svf(s,np.full(n,float(f)),q,1) for s in src]) for f,a,q in FORM); add(choir,(y+.12*filt(src,'low',900))*env(n,.45,.3),i,g)
end=lambda bar,k,n:np.exp(-np.maximum(0,np.arange(n)/SR-k*BAR/SR)/.8)
def chord(bar,k,root,notes,vo):
    last=bar==25; n=int(k*BAR+.12*SR)+(int(2.8*SR) if last else 0); a={1:.9,3:.35}.get(bar,.03); w=[.6,.5,.75,.65,.75,.7]; tmp=np.zeros((2,n))
    for j,m in enumerate(notes):
        for c in np.linspace(-1,1,7): tmp+=pan(saw(np.full(n,hz(m+c*.12+rng.uniform(-.015,.015)))),c*(.3 if j==0 else .85))*w[j]*.1
    e=end(bar,k,n) if last else 1; add(wall,tmp*env(n,a,.12)*e,at(bar)); deep(root,at(bar),n,1. if not last else .9,.25 if bar==1 else .01)
    if bar>=5: ooh(vo,at(bar),n,.55 if bar<13 else 1.)
    if bar>=5 and not last or last:
        for s in range(0,16*k,2):
            q=int(1.8*S16); u=np.arange(q)/SR; f=np.full(q,hz(root+12)); add(pulse,np.tanh(1.3*svf(saw(f)+.7*saw(f*1.006),180+(800 if bar<13 else 1500)*np.exp(-u/.07),1.3,0))*env(q,.003,.02),at(bar,s),(1. if s%4==0 else .7)*(.8 if bar<13 else 1.))
for c in CH: chord(*c)
rng.random(580)                              # keeps the noise of the opening identical to v3
prev=62
for bar,k,m in TH:
    n=int(k*BAR+.08*SR); t=np.arange(n)/SR; p=m+(prev-m)*np.exp(-t/.045)*(bar!=1)+.12*np.clip((t-.6)/.8,0,1)*np.sin(2*np.pi*4.9*t)
    x=sum(pan(saw(hz(p+c*.07)),c*.5) for c in(-1,0,1))+.8*pan(saw(hz(p-12)),0); br=2300 if bar<5 else 3300 if bar<13 else 5600; sw=.55 if bar<5 else .22
    x=lp24(x,450+br*(1-np.exp(-t/sw))*(.72+.28*np.exp(-t/1.5)),1.)*env(n,.30 if bar<5 else .06,.09); add(lead,x,at(bar)); prev=m
rng.random(24)
# ---------------------------------------------------------------- the ground: low noise and two beating tones that swell like something huge moving, no hits
n=int(M+3.*SR); t=np.arange(n)/SR; slow=lambda f:(lambda x:x/np.abs(x).max())(filt(np.concatenate([rng.standard_normal(3*SR),rng.standard_normal(n)]),'low',f)[3*SR:])
shape=np.where(t<4.25,.30+.70*(np.minimum(t,4.25)/4.25)**1.5,np.exp(-np.maximum(0,t-4.25)/.9))*np.minimum(1,t/.5)
g1=np.stack([filt(filt(rng.standard_normal(n),'low',85,3),'high',28) for _ in(0,1)]); g1/=np.abs(g1).max(); g1*=1+.75*slow(2.2)
tone=np.sin(2*np.pi*hz(26)*t)+.8*np.sin(2*np.pi*(hz(26)+.8)*t+1)+.35*np.sin(2*np.pi*hz(38)*t+.5*slow(3))
growl=svf(saw(hz(26)*(1+.012*slow(1.5)))+saw(hz(26.12)*np.ones(n)),130+330*(np.minimum(t,4.25)/4.25)**2,1.4,0)
stone=np.stack([filt(rng.standard_normal(n),'band',[140,420]) for _ in(0,1)])*np.maximum(0,slow(5))**2*.9       # cracks and grit, so small speakers hear it too
ground=(1.5*g1+.42*tone+.55*growl+1.3*stone)*shape; add(rum,ground,0)
# ---------------------------------------------------------------- timpani: membrane modes over D, a soft roll that grows into one stroke
def timp(m,g=1.,l=2.6,hard=1.):
    n=int(l*SR); t=np.arange(n)/SR; f=hz(m)*(1+.02*np.exp(-t/.06)); ph=2*np.pi*np.cumsum(f)/SR; x=np.zeros(n)
    for r,a,d in((1,1.,.95),(1.504,.62,.65),(1.983,.42,.5),(2.44,.26,.36),(2.89,.18,.28),(3.42,.10,.2)): x+=a*(hard if r>1.6 else 1)*np.sin(r*ph+r)*np.exp(-t/(d*l/2.6))
    x+=.5*hard*filt(rng.standard_normal(n),'band',[120,1400])*np.exp(-t/.018); return np.tanh(1.2*x)*np.minimum(1,t/.0015)*np.minimum(1,(l-t)/.05)*g
roll=Z()
for j in range(14): add(roll,pan(timp(38,.05+.27*(j/13)**2,.9,.35+.4*j/13),(-.12,.12)[j%2]),M-int((14-j)*S16*.5))
def stroke(bar,g): add(tim,pan(timp(38,1.),0),at(bar),g); add(tim,pan(timp(26,.9,2.2,.5),0),at(bar),g*.75)
for bar,g in((1,1.),(2,.42),(3,.8),(4,.5),(5,.8),(9,.6),(15,.45),(19,.40),(23,1.),(27,.7),(31,1.)): stroke(bar,g)
for j,s in enumerate((8,11,12,13,14,15)): [add(tim,pan(timp((38,38,45,45,38,38)[j],(.35+.09*j)*h,1.,.8),0),at(q,s)) for q,h in((4,1.),(22,.8),(30,.9))]
# ---------------------------------------------------------------- second half: one note (A) never moves while the bass walks under it
def seg(bar,s,l,root,notes,vo,g,gv,gp):
    last=bar==31; n=int(l*S16+.12*SR)+(int(2.8*SR) if last else 0); w=[.6,.5,.7,.65,.7,.55]; e=np.exp(-np.maximum(0,np.arange(n)/SR-l*S16/SR)/.8) if last else 1; tmp=np.zeros((2,n))
    for j,m in enumerate(notes):
        for c in np.linspace(-1,1,7): tmp+=pan(saw(np.full(n,hz(m+c*.12+rng.uniform(-.015,.015)))),c*(.3 if j==0 else .85))*w[j]*.1
    add(wall,tmp*env(n,.03,.12)*e,at(bar,s),g); deep(root,at(bar,s),n)
    if gv: ooh(vo,at(bar,s),n,gv)
    for k in range(0,l,2):
        q=int(1.8*S16); u=np.arange(q)/SR; f=np.full(q,hz(root+12-(12 if root>33 else 0))); add(pulse,np.tanh(1.3*svf(saw(f)+.7*saw(f*1.006),180+1300*np.exp(-u/.07),1.3,0))*env(q,.003,.02),at(bar,s+k),(1. if k%4==0 else .7)*gp)
Dm,Bb,F,C,Cs,Gm=(26,[38,45,50,57,62,69],[62,65,69]),(34,[46,53,58,65,69],[62,65,69]),(29,[41,48,53,60,65,69],[60,65,69]),(36,[48,55,60,64,69],[60,64,67]),(37,[49,57,61,64,69],[61,64,69]),(31,[43,50,58,62,69],[62,67,70])
LOOP=[(0,0,16,Dm),(1,0,16,Bb),(2,0,16,F),(3,0,8,C),(3,8,8,Cs),(4,0,16,Dm),(5,0,16,Gm),(6,0,16,Bb),(7,0,8,C),(7,8,8,Cs)]
marks2=[]
for first,g,gv,gp in((15,.13,.55,.55),(23,1.,.9,1.)):
    for b,s,l,(root,notes,vo) in LOOP:
        if first==23 and b==7: root,notes,vo,s,l=(*C,s,l);
        up=1.45 if first==15 and b>3 else 1.
        seg(first+b,s,l,root,notes,vo,g*up,gv*up,gp*(first==23 or b>3)); marks2.append(at(first+b,s))
seg(31,0,32,26,[38,50,57,62,66,69],[66,69,74],1.,1.,0.); marks2.append(at(31))
# the held note: A in two octaves, breathing slowly, from the first bar of the tune to the last
anchor=Z(); n=int(16*BAR+2*BAR+2.6*SR); t=np.arange(n)/SR; br=.72+.28*np.sin(2*np.pi*t/(2*BAR/SR)-1.2)
for m,g in((69,1.),(81,.55)):
    for c in(-1,-.35,.35,1): add(anchor,pan(saw(np.full(n,hz(m+.08*c))),c*.9)*g*.2,at(15))
anchor[:,at(15):at(15)+n]=lp24(anchor[:,at(15):at(15)+n],900+np.interp(t,[0,8*BAR/SR,16*BAR/SR],[900,2200,4200])*br,.8)*br*env(n,1.2,2.6)
# the tune: a short upbeat that reaches for a long note, an answer, the same upbeat reaching further, the peak, the fall.
# (bar, sixteenth, length, note, tongued) - notes that are not tongued are slurred from the one before
A1=[(0,6,2,69,1),(0,8,6,74,1),(0,14,2,76,0),(1,0,9,77,0),(1,12,2,76,1),(1,14,2,74,0),(2,0,7,72,0),(2,8,3,69,1),(2,11,5,72,1),(3,0,6,74,0),(3,6,2,72,0),(3,8,7,76,1)]
A2=[(4,6,2,69,1),(4,8,6,74,1),(4,14,2,77,0),(5,0,9,79,0),(5,12,2,77,1),(5,14,2,76,0),(6,0,6,74,0),(6,6,2,77,1),(6,8,8,81,0),(7,0,6,79,0),(7,6,2,77,0),(7,8,7,76,0)]
B2=[(4,3,3,74,1),(4,6,2,74,1),(4,8,6,77,1),(4,14,2,79,0),(5,0,10,79,0),(5,11,3,77,1),(5,14,2,79,0),(6,0,6,81,1),(6,6,2,79,0),(6,8,8,77,0),(7,0,6,76,0),(7,6,2,77,1),(7,8,8,79,0),(8,0,32,81,0)]
# ---- guitars. The tune is note for note that of v5.
import guitar as G
grng=np.random.default_rng(77); q16=S16/SR
def line(notes,shift=None):
    out=[];
    for b,s,l,m,tg in notes:
        if shift: m={(3,8):73,(7,8):76}.get((b,s),shift[m])
        long=l>=5; out.append(((b*16+s)*q16,(l*q16+(2.4 if l==32 else 0))*(.94 if tg and not long else 1),m,tg,1. if long else .74,0))
    return out
def solo(first,notes,gain,sus=9.,shift=None,top=3900,vib=.17):
    ns=line(notes,shift); n=int((ns[-1][0]+ns[-1][1]+.25)*SR); x=G.string(grng,n,ns,sustain=sus,damp=.2,vib=vib); y=G.amp(x,gain,top)
    gate=np.zeros(n)                                         # the hand mutes the string where the tune breathes
    for t0,l,*_ in ns: gate[max(0,int((t0-.004)*SR)):int((t0+l)*SR)]=1
    gate=np.convolve(np.pad(gate,(700,700)),np.hanning(1401)/np.hanning(1401).sum(),'valid')[:n]; t=np.arange(n)/SR
    if notes[-1][2]==32: gate*=np.exp(-np.maximum(0,t-ns[-1][0]-2*BAR/SR)/.7)
    y=G.bell(G.bell(y,700,.6,6.),2900,.8,-4.5); return y*gate          # warm and vocal, not sharp
gtr,gtr2,pick,rhy=Z(),Z(),Z(),Z()
add(gtr,pan(solo(23,A1+B2,13.),-.08),at(23),1.)
third={69:65,72:69,74:69,76:72,77:74,79:74,81:77}
add(gtr2,pan(solo(23,A1+B2[:-1],11.,shift=third,vib=.13),.45),at(23)); add(gtr2,pan(solo(31,[(0,0,32,78,1)],11.),.45),at(31))
# clean picked chords, three-three-two, the strings left ringing into each other: two passes, thinner in the second
ARP={26:(50,57,62,69,65,69),34:(46,53,62,69,65,69),29:(53,60,65,69,72,69),36:(48,55,64,69,67,69),37:(49,57,64,69,73,69),31:(50,55,62,70,69,62)}
for first,g in((23,1.),):
    for b,s,l,(root,notes,vo) in LOOP:
        for k,st in enumerate((0,3,6,8,11,14)):
            if st>=l: break
            m=ARP[root][k]; n=int(2.0*SR); x=G.string(grng,n,[(0,1.9,m,1,1.,0)],sustain=3.2,damp=.12,hard=7500,vib=0,jitter=0); x=G.bell(G.sos(x,'high',110),2800,.8,4.); x=np.tanh(.5*x/(np.abs(x).max()+1e-9)*2)
            add(pick,pan(x*np.minimum(1,(n-np.arange(n))/(.4*SR)),(-.5,.2,.55,-.2,.5,-.4)[k]),at(first+b,s+st)+int(grng.normal(0,.003)*SR)*(s+st>0),g*(1. if st in(0,8) else .8))
# two separate takes of power chords, hard left and right: a long stroke, then palm-muted answers with the kick
PW={26:(38,45,50),34:(46,53,58),29:(41,48,53),36:(48,55,60),37:(45,52,57),31:(43,50,55)}
def strokes(l): return [(0,5,0),(6,2,1),(8,2,1),(10,4,0),(14,2,1)] if l==16 else [(0,4,0),(4,2,1),(6,2,1)]
for side in(-1,1):
    n=int(10*BAR+2.6*SR); mixd=np.zeros(n)
    for v in range(3):
        ns=[((b*16+s+st)*q16,ln*q16*.97,PW[root][v]+grng.normal(0,.03),1,(.8 if mu else 1.),mu) for b,s,l,(root,_,_) in LOOP for st,ln,mu in strokes(l)]
        ns.append((8*16*q16,2*BAR/SR+2.4,(38,45,50)[v]+.02*side,1,1.,0)); mixd+=G.string(grng,n,ns,sustain=7.,damp=.24,hard=4200,vib=0,jitter=.007)*(1.,.85,.7)[v]
    t=np.arange(n)/SR; y=G.amp(mixd,7.5 if side<0 else 6.5,4300 if side<0 else 4700,2.5)*np.exp(-np.maximum(0,t-10*BAR/SR)/.7); y=G.bell(G.bell(y,230,.8,3.5),2800,.8,-3.); add(rhy,np.stack([y,.06*y]) if side<0 else np.stack([.06*y,y]),at(23))
def echo(x,step,fb,taps=4):
    out=np.zeros_like(x); d=int(step*S16); src=filt(filt(x,'low',2600),'high',300)
    for k in range(1,taps+1): y=np.roll(src,k*d,1); y[:,:k*d]=0; out+=(fb**k)*(y if k%2 else y[::-1])
    return out
gtr=gtr+.55*echo(gtr,6,.45); pick=pick+.5*echo(pick,3,.45)
# ---- bars 15-22: one wordless voice over a snow valley. The tune is the same; every note is sung, none is struck.
vrng=np.random.default_rng(91)
VOW=dict(oo=((370,70),(820,90),(2700,150),(3700,200)),ah=((780,95),(1220,110),(2900,160),(3900,220)))
AMP=dict(oo=(1.,.55,.20,.10),ah=(1.,1.15,.62,.34))
def chant(first,notes,cents,seed):
    r=np.random.default_rng(seed); ns=[((b*16+s)*S16/SR,l*S16/SR,m) for b,s,l,m,_ in notes]; n=int((ns[-1][0]+ns[-1][1]+1.2)*SR); t=np.arange(n)/SR
    p=np.full(n,float(ns[0][2])); e=np.zeros(n); mix_=np.zeros(n)                    # mix_: 0 = oo, 1 = ah; the mouth opens on long notes
    smooth=lambda x,sec:(lambda k:fftconvolve(np.pad(x,(k,k),'edge'),np.hanning(2*k+1)/np.hanning(2*k+1).sum(),'valid'))(int(sec*SR))
    for t0,l,m in ns:
        i,j=int(max(0,t0+r.normal(0,.008))*SR),int((t0+l)*SR); p[i:]=m; u=np.linspace(0,1,j-i); long=l>.6
        e[i:j]=(.80+.30*np.sin(np.pi*u**.8)) if long else .72; mix_[i:j]=np.clip(1.35*np.sin(np.pi*u),0,1) if long else .25
    p=smooth(p,.055); e=smooth(e,.075); mix_=smooth(mix_,.12); vib=np.zeros(n)
    for t0,l,m in ns:
        if l>.6: i,j=int(t0*SR),int((t0+l)*SR); u=np.arange(j-i)/SR; vib[i:j]=np.clip((u-.35)/.6,0,1)
    vib=smooth(vib,.05); wob=np.cumsum(5.1+.35*np.interp(t,np.arange(0,n/SR+1,.4),r.normal(0,1,len(np.arange(0,n/SR+1,.4)))))/SR
    drift=np.interp(t,np.arange(0,n/SR+1,.25),r.normal(0,.045,len(np.arange(0,n/SR+1,.25)))); q=p+cents/100+drift+.24*vib*np.sin(2*np.pi*wob); f=hz(q)
    src=filt(saw(f,r.random()),'low',2400,1); src=filt(src,'low',5200,1); air=filt(r.standard_normal(n),'band',[1800,6500])*.07*(.5+.5*np.sin(2*np.pi*np.cumsum(f)/SR))
    out=np.zeros(n)
    for k in range(4):
        F=(1-mix_)*VOW['oo'][k][0]+mix_*VOW['ah'][k][0]; bw=(1-mix_)*VOW['oo'][k][1]+mix_*VOW['ah'][k][1]
        if k==0: F=np.maximum(F,f*1.02)                                              # a high voice opens the jaw so the first resonance follows the note
        g=(1-mix_)*AMP['oo'][k]+mix_*AMP['ah'][k]; out+=g*svf(src+air*(k>1)*3,F,float(np.median(F/bw))*.55,1)
    return (out+.10*src+.35*air)*e*(1+.10*vib*np.sin(2*np.pi*wob+.6))
solo_v,far_v,wind,glass=Z(),Z(),Z(),Z()
add(solo_v,pan(chant(15,A1+A2,0,1),0),at(15)); add(solo_v,pan(chant(15,A1+A2,-6,2),-.5),at(15),.38); add(solo_v,pan(chant(15,A1+A2,7,3),.5),at(15),.38)
low_=[(b,s,l,{69:62,72:65,74:65,76:67,77:69,79:70,81:74}[m],0) for b,s,l,m,_ in A2]; low_=[(b,s,l,{(7,8):69,(7,0):72}.get((b,s),m),0) for b,s,l,m,_ in low_]
add(far_v,pan(chant(15,low_,4,4),-.7),at(15)+0,.5); add(far_v,pan(chant(15,low_,-5,5),.7),at(15),.5)     # a second voice answers from farther away, bars 19-22
# mountain wind: a slow whistle that wanders, very soft
n=int(9*BAR); t=np.arange(n)/SR
for c in(0,1):
    way=np.interp(t,np.arange(0,n/SR+1,1.1),vrng.uniform(330,900,len(np.arange(0,n/SR+1,1.1)))); y=svf(vrng.standard_normal(n),way,7.,1)+.5*svf(vrng.standard_normal(n),way*1.52,9.,1)
    add(wind[c],y*env(n,1.5,2.2)*(.6+.4*np.sin(2*np.pi*.11*t+2*c)),at(14,8))
# ice: the held A as pure, slowly beating tones instead of saws
n=int(8*BAR+.5*SR); t=np.arange(n)/SR
for m,g in((69,.5),(81,1.),(88,.28),(93,.16)):
    for c,pp in((-.05,-.7),(.05,.7)): add(glass,pan(np.sin(2*np.pi*float(hz(m+c))*t+c*40)*(.65+.35*np.sin(2*np.pi*(.13+.02*(m%5))*t+m)),pp)*env(n,2.,1.)*g,at(15))
# inner voice, one slow step for each chord
inner=Z()
for first,g in((23,1.),):
    for (b,s,l,_),m in zip(LOOP,(62,62,60,60,61,62,62,65,64,64)):
        n=int(l*S16+.1*SR); t=np.arange(n)/SR; x=lp24(sum(pan(saw(np.full(n,hz(m-12*(o)+c*.08))),c*.7) for c in(-1,1) for o in(0,)),400+1100*(1-np.exp(-t/.25)),.9); add(inner,x*env(n,.09,.1),at(first+b,s),g)
# ---------------------------------------------------------------- the groove: dry crack on two and four, broken kick over four bars, small even hats
def kick():
    n=int(.40*SR); t=np.arange(n)/SR; x=np.sin(2*np.pi*np.cumsum(52+95*np.exp(-t/.035)+230*np.exp(-t/.006))/SR)*np.exp(-t/.15); return np.tanh(2.6*x)*env(n,.0006,.05)
def snare():
    n=int(.20*SR); t=np.arange(n)/SR; x=.9*np.sin(2*np.pi*np.cumsum(178+235*np.exp(-t/.022))/SR)*np.exp(-t/.05); w=rng.standard_normal((2,n)); w[1]=.7*w[0]+.7*w[1]
    return np.tanh(1.8*(np.stack([x,x])+.46*filt(w,'band',[900,7000])*np.exp(-t/.036)+.09*filt(w,'high',3000)*np.exp(-t/.075)))*env(n,.0004,.03)
def tick(g):
    n=int(.06*SR); t=np.arange(n)/SR; x=sum(np.sin(2*np.pi*f*t+k) for k,f in enumerate((6130,7420,8890,10350)))/4; return pan((x+.5*filt(rng.standard_normal(n),'high',7000))*np.exp(-t/.011)*env(n,.0004,.01),.22)*g
KICK=([0,15],[0,3,6,13],[0,9,15],[0,3,6]); duck=np.zeros(N)
def boom(i,g): add(drm,pan(kick(),0),i,g); m=min(int(.3*SR),N-i); duck[i:i+m]=np.maximum(duck[i:i+m],np.exp(-np.arange(m)/SR/.10))
for bar in range(3,32):
    if bar<5:
        for s in range(0,16,1 if bar==4 else 2): add(hat,tick(.45+.03*s*(bar==4)),at(bar,s))
        continue
    if bar in(15,16,17,18): continue
    lift={19:.42,20:.5,21:.7,22:.85}.get(bar,1.); k=(bar-1)%4 if bar<15 else (bar-15)%4; stop=bar in(12,22,30)
    if bar==31: boom(at(bar),1.); continue
    for s in KICK[k]:
        if not(stop and s>6): boom(at(bar,s),(1. if s in(0,6,9) else .88)*lift)
    for s in(4,12):
        if not(stop and s==12 and bar==12): bar in(19,20) or add(snr,snare(),at(bar,s),lift)
    for s in range(16):
        if s!=5 and not(stop and s>9): add(hat,tick((1.,.72,.85,.72)[s%4]*lift),at(bar,s))
    if bar in(22,30):
        for j,s in enumerate((13,14,15)): add(snr,snare(),at(bar,s),.45+.2*j)
# falling wind at each change of section, one rise into the return
def fall(k): n=int(k*BAR); u=np.linspace(0,1,n); return np.stack([svf(rng.standard_normal(n),6500*(700/6500)**u,2.2,1) for _ in(0,1)])*(1-u)**1.6*np.minimum(1,u/.004)
for bar in(5,13,23): add(swp,fall(1.8),at(bar))
n=int(1.5*BAR); u=np.linspace(0,1,n); add(swp,np.stack([svf(rng.standard_normal(n),260*16**u,2.5,1) for _ in(0,1)])*u**3,at(23)-n,.9); add(swp,np.stack([svf(rng.standard_normal(n),260*16**u,2.5,1) for _ in(0,1)])*u**3,at(31)-n,.6)
# drums alone in 13-14 over a held sub and a faint mist
n=int(2*BAR); t=np.arange(n)/SR; deep(26,at(13),n,.75,.05)
for m in(50,57,62):
    for c in(-1,-.3,.4,1): add(bed,pan(saw(np.full(n,hz(m+.1*c))),c)*env(n,.6,.4)*.1,at(13))
bed=filt(bed,'low',900)

# ---------------------------------------------------------------- mix
bars=(np.arange(N)-M)/BAR; since=np.zeros(N); marks=[at(c[0]) for c in CH]+marks2
for i,j in zip(marks,marks[1:]+[N]): since[i:j]=np.arange(j-i)/SR
base=np.interp(bars,[0,1.2,4,8,12,22,27,32],[500,1700,2600,3400,4200,5200,8500,11500]); wall=lp24(np.tanh(wall),base*(1+.8*np.exp(-since/.5)*(bars>3.9)))
wall=filt(wall,'high',75); wall=wall-.40*filt(wall,'band',[130,330],1)+.15*filt(wall,'band',[900,2600],1)
big,rm,valley=hall(4.,6500),hall(.7,7000),np.pad(hall(4.8,5200),((0,0),(int(.09*SR),0))); mono=lambda x:np.stack([x,x])
raw=dict(wall=wall+.40*wet(wall,big),sub=mono(sub),pulse=mono(pulse),choir=choir+.8*wet(choir,big),lead=lead+.5*wet(lead,big),voice=solo_v+.50*wet(solo_v,valley)+.22*echo(solo_v,6,.5),far=.35*far_v+1.1*wet(far_v,valley),wind=swp+.3*wet(swp,big),gale=wind+.4*wet(wind,valley),glass=glass+.8*wet(glass,valley),gtr=gtr+.22*wet(gtr,big),gtr2=gtr2+.25*wet(gtr2,big),pick=pick+.30*wet(pick,big),rhy=rhy+.07*wet(rhy,rm),inner=inner+.35*wet(inner,big),anchor=anchor+.45*wet(anchor,big),ground=rum+.12*wet(rum,big),timp=tim+roll+.30*wet(tim+roll,big),kick=drm,snare=snr+.16*wet(snr,rm)+.05*wet(snr,big),hat=hat,bed=bed+.6*wet(bed,big))
span=dict(ground=(0,M),timp=(at(1),at(2)),bed=(at(13),at(15)),gtr=(at(23),at(31)),gtr2=(at(23),at(31)),pick=(at(23),at(31)),voice=(at(15),at(23)),far=(at(19),at(23)),gale=(at(15),at(23)),glass=(at(15),at(23)),rhy=(at(23),at(31)),inner=(at(23),at(31)),anchor=(at(23),at(31)),wind=(at(13),at(15)),kick=(at(13),at(15)),snare=(at(13),at(15)),hat=(at(13),at(15)))
goal=dict(wall=-19.5,sub=-25.5,pulse=-27.,choir=-25.,lead=-19.5,gtr=-16.3,gtr2=-22.5,pick=-28.,voice=-16.6,far=-25.5,gale=-34.,glass=-33.,rhy=-17.6,inner=-26.,anchor=-27.,ground=-19.5,timp=-14.5,kick=-17.5,snare=-21.,hat=-35.,wind=-31.,bed=-36.)
dk=dict(wall=.45,sub=.85,pulse=.7,choir=.3,lead=.12,gtr=.05,rhy=.2,anchor=.35,inner=.2,timp=.2,bed=.3); parts={}
for k,v in raw.items():
    a,z=span.get(k,(at(5),at(13))); parts[k]=v*10**((goal[k]-lufs(v[:,a:z]))/20)*(1-dk.get(k,0)*duck)
    if k=='timp': parts['roll']=(roll+.30*wet(roll,big))*10**((goal[k]-lufs(v[:,a:z]))/20)*(1-dk[k]*duck); parts['timp']=parts['timp']-parts['roll']
parts['lead']*=np.interp(bars,[-1,4,4.2],[.9,.9,1.1]); parts['anchor']*=np.interp(bars,[21.5,22.2],[.30,1]); parts['sub']*=np.interp(bars,[13.95,14.05,18,21.9,22],[1,.55,.6,.85,1]); parts['wall']*=np.interp(bars,[21.9,22.1],[1,.62]); parts['choir']*=np.interp(bars,[13,13.9,14,21.9,22.1],[1,1,1.25,1.25,.5]);
# ---- master. Every step is either a linear filter or one gain curve for all, so the layers always add up to the full mix.
dip=np.interp(bars,[13.97,14.03,18,21.95,22],[1,.66,.72,.95,1])
master=lambda x:(lambda y:y+.45*filt(y,'high',3200,1))(filt(x,'high',24)*dip)
# The bright half of the held chords belongs to the speed layer: the same wall, darker when the car is slow, complete at speed.
for k in('wall','lead'): hi=filt(parts[k],'high',1100,1); parts[k+'_air']=hi; parts[k]=parts[k]-hi
LAYER=dict(intro=('ground','roll'),beat=('kick','snare','timp','sub'),heat=('hat','pulse','gtr2','rhy','pick','anchor','gale','wall_air','lead_air'))
LAYER['melody']=tuple(k for k in parts if not any(k in v for v in LAYER.values()))
bus={n:master(sum(parts[k] for k in ks)) for n,ks in LAYER.items()}; mix=sum(bus.values())
gain=10**((-12.8-lufs(mix[:,at(5):at(32)]))/20); pk=maximum_filter1d(np.abs(mix*gain).max(0),1765); g=gain*uniform_filter1d(np.minimum(1,.89/np.maximum(pk,1e-6)),883)
g[-int(.5*SR):]*=np.linspace(1,0,int(.5*SR)); bus={n:v*g for n,v in bus.items()}
# ---- files. A race starts at bar 1 as heard in the sketch; the loop runs from bar 3 to bar 35, so the last chord rings into bars 33-34.
P=int(round(32*BAR)); two=int(round(2*BAR)); out=Path(sys.argv[1]); out.mkdir(parents=True,exist_ok=True); files={}
for n in('beat','melody','heat'):
    x=bus[n][:,M:]; again=x[:,:two].copy(); tail=x[:,P:P+two]; again[:,:tail.shape[1]]+=tail; files[n]=np.concatenate([x[:,:P],again,x[:,two:two+SR//2]],1)
end=M+int(3.2*SR); files['intro']=bus['intro'][:,:end]*np.minimum(1,(end-np.arange(end))/(.6*SR))
for n,x in files.items(): sf.write(out/f'apex-{n}.wav',x.T,SR,subtype='PCM_16')
full=files['beat']+files['melody']+files['heat']; demo=np.zeros((2,M+two+2*P)); demo[:,:end]+=files['intro']; demo[:,M:M+two+P]+=full[:,:two+P]; demo[:,M+two+P:]+=full[:,two:two+P]
sf.write(out/'apex-full.wav',demo[:,:M+two+P+int(20*SR)].T,SR,subtype='PCM_16')
print('loop %.4f s from %.4f s, lights out %.3f s, peak with everything %.2f'%(P/SR,two/SR,M/SR,np.abs(demo).max()))
for a,z in((1,5),(5,13),(13,15),(15,19),(19,23),(23,31),(31,33)):
    i,j=int((a-1)*BAR),int((z-1)*BAR); print('bars %2d-%2d'%(a,z-1),*['%s %.1f'%(n,lufs(v[:,i:j]+1e-9)) for n,v in files.items() if n!='intro'],'full %.1f'%lufs(full[:,i:j]),'speed layer adds %.1f dB'%(lufs(full[:,i:j])-lufs((full-files['heat'])[:,i:j])))
if '--encode' in sys.argv:
    dst=Path(__file__).resolve().parent.parent/'src'/'audio'/'music'
    for n,x in files.items(): p=dst/f'apex-{n}.mp3'; sf.write(p,x.T,SR,format='MP3',subtype='MPEG_LAYER_III',compression_level=.35); y,_=sf.read(p); print(p.name,p.stat().st_size//1024,'KB',round(p.stat().st_size*8/1000/(x.shape[1]/SR)),'kbps',x.shape[1],len(y))
