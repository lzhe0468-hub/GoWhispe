"""A modelled electric guitar: a plucked string (delay loop at twice the sample rate), pickup, overdrive and a speaker cabinet. No samples."""
import numpy as np
from numba import njit
from scipy.signal import butter, sosfilt, resample_poly, lfilter
SR=44100; R=2*SR; hz=lambda m:440*2**((np.asarray(m,float)-69)/12)
@njit(cache=True)
def loop(e,f,g,b,rate):
    n=len(e); L=4096; buf=np.zeros(L); out=np.empty(n); last=0.
    for i in range(n):
        d=rate/f[i]-b[i]; k=int(d); x=d-k; j=i-k
        a,c,h,q=buf[(j+1)%L],buf[j%L],buf[(j-1)%L],buf[(j-2)%L]          # third-order interpolation keeps the pitch true while it bends
        v=a*(-x*(x-1)*(x-2)/6)+c*((x+1)*(x-1)*(x-2)/2)+h*(-(x+1)*x*(x-2)/2)+q*((x+1)*x*(x-1)/6)
        y=g[i]*((1-b[i])*v+b[i]*last); last=v; buf[i%L]=y+e[i]; out[i]=buf[i%L]
    return out
def sos(x,kind,f,o=2,rate=SR): return sosfilt(butter(o,np.asarray(f)/(rate/2),kind,output='sos'),x,axis=-1)
def bell(x,f,q,db,rate=SR):
    A=10**(db/40); w=2*np.pi*f/rate; al=np.sin(w)/(2*q); a0=1+al/A
    return lfilter(np.array([1+al*A,-2*np.cos(w),1-al*A])/a0,np.array([1,-2*np.cos(w)/a0,(1-al/A)/a0]),x)
def pluck(rng,f0,hard,pos=.14):
    p=int(R/f0); e=rng.uniform(-1,1,p); e=sos(np.concatenate([e,np.zeros(p)]),'low',hard,1,R); e-=np.roll(e,int(pos*p))*.9; e[:8]*=np.linspace(0,1,8); return e/np.sqrt((e**2).mean())
def string(rng,n,notes,sustain=5.,damp=.22,hard=5200,vib=.17,jitter=.004):
    """notes: (start s, length s, pitch, picked, strength, muted). Not picked = hammered or bent from the note before. Returns n samples at SR."""
    m=2*n; e,p=np.zeros(m+R),np.full(m,60.); T=np.full(m,.05); b=np.full(m,.45); prev=notes[0][2]; p[:]=prev
    for t0,l,note,pick,v,mute in notes:
        i=max(0,int((t0+rng.normal(0,jitter)*(t0>0))*R)); k=min(int(l*R),m-i)
        if k<=0: continue
        u=np.arange(k)/R; step=note-prev; g=.030 if abs(step)<3 else .018
        p[i:]=note; c=p[i:i+k]; c[:]=note+(0 if pick else step and -step*np.exp(-u/g)); c+=.10*np.exp(-u/.02)*pick*v
        if l>.55 and not mute: c+=vib*np.clip((u-.28)/.45,0,1)*np.sin(2*np.pi*5.3*(u-.28))
        T[i:i+k]=.16 if mute else sustain; b[i:i+k]=.42 if mute else damp
        q=int(.004*R)
        if pick: T[max(0,i-q):i]=.004                                   # the hand stops the string before the next stroke
        x=pluck(rng,float(hz(note)),hard*(.45 if mute else 1),.14+rng.uniform(-.02,.02))*v*(1 if pick else .22); j=min(len(x),len(e)-i); e[i:i+j]+=x[:j]; prev=note
    f=hz(p); return resample_poly(loop(e[:m],f,10**(-3/(np.maximum(T,.002)*f)),b,float(R)),1,2)[:n]
def cab(x,top=4600):
    x=sos(x,'high',85); x=bell(x,130,1.1,2.5); x=bell(x,420,.9,-3.5); x=bell(x,2300,1.,1.5); return sos(sos(x,'low',top,4),'low',top*1.35,2)
def amp(x,gain,top=4600,mid=5.):
    x=x/(np.sqrt((x**2).mean())*3+1e-9); x=bell(sos(x,'high',140,1),850,.7,mid); y=resample_poly(x,4,1); q=4*SR
    y=np.tanh(gain*y+.18)-np.tanh(.18); y=sos(sos(y,'high',60,1,q),'low',7500,1,q); y=np.tanh(1.6*y+.08)-np.tanh(.08); return cab(resample_poly(y,1,4)[:len(x)],top)
