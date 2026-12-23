"""Objective checks for the rendered stems: loudness per section, spectral balance, masking, loop seam."""
import sys, numpy as np, soundfile as sf
from scipy.signal import lfilter, welch, spectrogram
d=sys.argv[1]; SR=44100; BAR=74970; N=BAR*32
def lufs(x):
    a=lfilter([1.5308412300503478,-2.6509799951547297,1.169079079921587],[1,-1.6636551132560204,0.7125954280732254],x,axis=-1)
    a=lfilter([1.,-2.,1.],[1,-1.9891696736297957,0.9891990357870394],a,axis=-1)
    return -.691+10*np.log10((a**2).mean(-1).sum()+1e-12)
S={k:sf.read(f'{d}/suzuka-{k}.wav')[0].T for k in('beat','melody','heat','intro')}
P=np.load(f'{d}/parts.npz')
L={k:v[:,:N] for k,v in S.items() if k!='intro'}; mix=sum(L.values())
sec={'hook 1-8':(0,8),'verse 9-16':(8,16),'verse 17-24':(16,24),'hook 25-32':(24,32)}
print('peak',np.abs(mix).max().round(3),'LUFS',lufs(mix).round(1),'no heat',lufs(L['beat']+L['melody']).round(1),'intro',lufs(S['intro']).round(1))
for n,(a,b) in sec.items():
    print(n.ljust(12),*[f'{k} {lufs(v[:,a*BAR:b*BAR]):.1f}' for k,v in {**L,'mix':mix,**P}.items()])
bands=[(20,60),(60,120),(120,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,8000),(8000,16000)]
def bal(x):
    f,p=welch(x,SR,nperseg=8192); p=p.mean(0); t=p.sum()
    return [10*np.log10(p[(f>=a)&(f<b)].sum()/t+1e-9) for a,b in bands]
print('bands'.ljust(10),*[f'{a:>6}' for a,_ in bands])
for k,v in {'mix':mix,**P}.items(): print(k.ljust(10),*[f'{q:6.1f}' for q in bal(v)])
def vs(a,rest,lo,hi,r):
    f,p=welch(P[a][:,r],SR,nperseg=4096);_,q=welch(sum(P[k][:,r] for k in rest),SR,nperseg=4096)
    m=(f>=lo)&(f<hi);return 10*np.log10(p[:,m].sum()/q[:,m].sum())
for n,(a,b) in sec.items():
    r=slice(a*BAR,b*BAR); print(n,'vox vs rest 400-3k %.1f dB'%vs('vox',['pad','key','lead','drums','low'],400,3000,r),'vox vs pad %.1f'%vs('vox',['pad'],400,3000,r))
for k,v in S.items():
    if k!='intro': print(k,'periodic err',np.abs(v[:,N:]-v[:,:v.shape[1]-N]).max(),'corr LR %.2f'%np.corrcoef(v[0],v[1])[0,1],'low corr')
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig,ax=plt.subplots(5,1,figsize=(16,15))
for a,(k,x) in zip(ax,[('mix',mix),('beat',L['beat']),('pad+key+lead',P['pad']+P['key']+P['lead']),('vox',P['vox']),('intro',S['intro'])]):
    f,t,s=spectrogram(x.mean(0),SR,nperseg=4096,noverlap=2048);m=(f>30)&(f<12000)
    a.pcolormesh(t/1.7+1 if k!='intro' else t,f[m],10*np.log10(s[m]+1e-12),vmin=-95,vmax=-30,cmap='magma');a.set_yscale('log');a.set_title(k,loc='left')
plt.tight_layout();plt.savefig(f'{d}/spec.png',dpi=65)
