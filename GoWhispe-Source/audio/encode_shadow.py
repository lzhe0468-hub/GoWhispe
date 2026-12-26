"""Render the home arrangement. The race soundtrack is built separately."""
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfiltfilt
from compose_shadow_v5 import compose, SR, hp, lp

root=Path(__file__).resolve().parents[2]
dst=root/'GoWhispe-Source'/'src'/'audio'/'music'
out=root/'本地资料'/'研发'/'音乐试听'/'Home-Afterglow-v7'

def render():
    out.mkdir(exist_ok=True)
    tracks=compose(clear=True,home=True)
    t=np.arange(72*SR)/SR
    lift=np.interp(t,[0,7.9,8,15.9,16,23.9,24,31.8,32,40,44,47.96,48,55.96,56,63.75,64,69,70],
                   [1,1,1.04,1.04,1.09,1.09,1.13,1.13,.88,.88,.97,1,1.19,1.19,1.25,1.25,1,1,1])
    # One-bar pickup at 120 BPM. The last and first bars share A minor.
    n=2*SR
    angle=np.linspace(0,np.pi/2,n)[:,None]
    for k,x in tracks.items():
        x=hp(lp(x,14500),26)
        bright=sosfiltfilt(butter(2,1100,'highpass',fs=SR,output='sos'),x,axis=0)
        x+=dict(drums=.38,keys=.32,lead=.23,strings=.12,bass=.17)[k]*bright
        x*=lift[:,None]
        x[:132]*=np.linspace(0,1,132)[:,None]
        x[-n:]=x[-n:]*np.cos(angle)+x[:n]*np.sin(angle)
        tracks[k]=x
    mix=sum(tracks.values())
    peak=maximum_filter1d(abs(mix).max(1),2205)
    gain=uniform_filter1d(np.minimum(.148/np.sqrt(np.mean(mix**2)),.82/np.maximum(.001,peak)),1101)
    gain[-n:]+=np.sin(angle[:,0])**8*(gain[:n]-gain[-n:])
    for k,x in tracks.items():
        x*=gain[:,None]
        assert abs(x).max()<1
        sf.write(out/(k+'.wav'),x,SR,subtype='PCM_24')
    mix=sum(tracks.values())
    path=dst/'home.mp3'
    sf.write(path,np.vstack([mix,mix[n:n+SR//5]]),SR,compression_level=.12)
    y,rate=sf.read(path)
    assert rate==SR and len(y)==72*SR+SR//5 and abs(y).max()<1
    # Preview the exact decoded in-game wrap before fading the listening copy.
    preview=np.vstack([y[:72*SR],y[n:8*SR]])
    preview[-SR:]*=np.linspace(1,0,SR)[:,None]
    sf.write(out/'Afterglow-v7.mp3',preview,SR,compression_level=.1)
    for name,start,end in [('drop',42,62),('loop',68,78)]:
        clip=preview[start*SR:end*SR].copy()
        clip[:882]*=np.linspace(0,1,882)[:,None]
        clip[-4410:]*=np.linspace(1,0,4410)[:,None]
        sf.write(out/(name+'.wav'),clip,SR,subtype='PCM_24')

if __name__=='__main__':
    render()
