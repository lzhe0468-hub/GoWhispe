"""Rain Line: original race music for circuit 03 (Suzuka). Every sound is synthesised here, no samples.

Tempo comes from the start gantry: one lamp every 0.85 s = two beats, so 141.18 BPM.
The lights go out on the downbeat of bar 1.

  python compose_suzuka.py OUTDIR      -> beat / melody / heat stems, intro, full preview (wav)
Stems are periodic: every note, delay and reverb tail wraps round, so any window one loop long repeats cleanly.
"""
import sys
import numpy as np
from numba import njit
from scipy.signal import butter, sosfilt, lfilter
from scipy.fft import rfft, irfft

SR = 44100
BEAT = .425
BAR = int(round(4*BEAT*SR))          # 74970 samples
S16 = BAR/16
BARS = 32
N = BAR*BARS
rng = np.random.default_rng(3)
hz = lambda m: 440*2**((np.asarray(m, float)-69)/12)
at = lambda bar, step=0: int(round((bar-1)*BAR+step*S16))   # bar counts from 1

# ---------------------------------------------------------------- oscillators and filters
@njit(cache=True)
def osc(freq, phase, kind, pw):
    """PolyBLEP saw (kind 0) or pulse (kind 1)."""
    n = len(freq); out = np.empty(n); p = phase % 1.
    def blep(t, d):
        if t < d:
            t /= d; return t+t-t*t-1.
        if t > 1.-d:
            t = (t-1.)/d; return t*t+t+t+1.
        return 0.
    for i in range(n):
        d = freq[i]/SR
        if kind == 0: v = 2.*p-1.-blep(p, d)
        else:
            q = (p+1.-pw) % 1.
            v = (1. if p < pw else -1.)+blep(p, d)-blep(q, d)
        out[i] = v; p += d
        if p >= 1.: p -= 1.
    return out

@njit(cache=True)
def svf(x, cut, q, mode):
    """Zero-delay state variable filter with a moving cutoff. mode 0 low, 1 band (unit peak), 2 high."""
    n = len(x); out = np.empty(n); a = b = 0.; k = 1./q
    for i in range(n):
        g = np.tan(np.pi*min(cut[i], .45*SR)/SR); h = 1./(1.+g*(g+k))
        hp = (x[i]-(g+k)*a-b)*h; v1 = g*hp; bp = v1+a; a = bp+v1; v2 = g*bp; lp = v2+b; b = lp+v2
        out[i] = lp if mode == 0 else bp*k if mode == 1 else hp
    return out

def filt(x, kind, f, order=2):
    sos = butter(order, np.asarray(f)/(SR/2), kind, output='sos')
    return sosfilt(sos, x, axis=-1)
def wrapfilt(x, kind, f, order=2):          # steady state of the periodic signal
    return filt(np.concatenate([x[..., -SR:], x], -1), kind, f, order)[..., SR:]
def adsr(n, a, d, s, r, hold=None):
    """Seconds. The release starts at `hold` and the array is n samples long."""
    t = np.arange(n)/SR; hold = n/SR-r if hold is None else hold
    e = np.where(t < a, t/max(a, 1e-4), s+(1-s)*np.exp(-(t-a)/max(d, 1e-4)))
    end = np.interp(hold, t, e)
    e = np.where(t > hold, end*np.exp(-(t-hold)/max(r, 1e-4)*4), e)
    e[-64:] *= np.linspace(1, 0, 64)
    return e
sat = lambda x, d: np.tanh(x*d)/np.tanh(d)
def pan(x, p):
    a = (p+1)*np.pi/4
    return np.stack([x*np.cos(a), x*np.sin(a)])*1.2

class Bus:
    def __init__(s): s.x = np.zeros((2, N))
    def add(s, sig, start, gain=1., p=0.):
        if sig.ndim == 1: sig = pan(sig, p)
        start %= N; n = sig.shape[1]; i = 0
        while i < n:
            k = min(n-i, N-start); s.x[:, start:start+k] += gain*sig[:, i:i+k]; i += k; start = 0
        return s

def circ(x, ir):                             # circular convolution keeps the loop seamless
    k = np.zeros((2, x.shape[1])); m = min(ir.shape[1], x.shape[1]); k[:, :m] = ir[:, :m]
    return irfft(rfft(x)*rfft(k), x.shape[1])
def hall(rt, bright=6500, pre=.022, length=None):
    n = int((length or rt*1.3)*SR); t = np.arange(n)/SR
    w = rng.standard_normal((2, n))
    lo = filt(w, 'low', 900); mid = filt(w, 'low', bright)
    x = (.55*mid*np.exp(-t*6.9/(rt*.55))+.8*lo*np.exp(-t*6.9/rt))*np.minimum(1, t/.012)
    x = filt(x, 'high', 180)
    x /= np.sqrt((x**2).sum(1, keepdims=True))
    return np.concatenate([np.zeros((2, int(pre*SR))), x], 1)
def gated(hold=.27):                         # flat burst of room that is cut dead
    n = int((hold+.03)*SR); t = np.arange(n)/SR
    x = filt(filt(rng.standard_normal((2, n)), 'low', 7200), 'high', 240)
    x *= np.minimum(1, t/.004)*(1-.35*t/hold)*np.clip((hold+.02-t)/.02, 0, 1)
    return x/np.sqrt((x**2).sum(1, keepdims=True))
def pingpong(x, steps, fb, taps=6, lo=3800):
    out = np.zeros_like(x); src = wrapfilt(wrapfilt(x, 'low', lo), 'high', 350)
    for k in range(1, taps+1):
        y = np.roll(src, int(round(k*steps*S16)), 1)*fb**k
        out += y if k % 2 else y[::-1]
    return out

# ---------------------------------------------------------------- drums
def kick(punch=1., low=47, length=.42):
    n = int(length*SR); t = np.arange(n)/SR
    f = low+150*np.exp(-t/.018)+60*np.exp(-t/.06)
    x = np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/(.16*length/.42))
    x += .35*filt(rng.standard_normal(n), 'high', 2500)*np.exp(-t/.0035)*punch
    return sat(x, 1.9)*adsr(n, .0006, 9, 1, .03)
def snare(tone=185, bright=1., length=.24):
    n = int(length*SR); t = np.arange(n)/SR
    x = .8*np.sin(2*np.pi*np.cumsum(tone*(1+.9*np.exp(-t/.012)))/SR)*np.exp(-t/.055)
    x += .45*np.sin(2*np.pi*tone*1.62*t)*np.exp(-t/.035)
    w = rng.standard_normal(n)
    x += bright*(.75*filt(w, 'band', [1300, 8500])*np.exp(-t/.075)+.4*filt(w, 'high', 6000)*np.exp(-t/.03))
    return sat(x, 1.7)
def clap():
    n = int(.22*SR); t = np.arange(n)/SR; x = np.zeros(n)
    for d in (0, .011, .021, .031):
        u = t-d; x += np.where(u > 0, np.exp(-np.maximum(u, 0)/(.007 if d < .03 else .075)), 0)
    return filt(rng.standard_normal(n), 'band', [900, 5200])*x
def hat(length=.05, tone=1.):
    n = int(max(.05, length*3)*SR); t = np.arange(n)/SR; x = np.zeros(n)
    for f in (3170, 4210, 5430, 6310, 7680, 8840): x += np.sign(np.sin(2*np.pi*f*tone*t+rng.random()*6))
    x = filt(.16*x+.7*rng.standard_normal(n), 'high', 7200, 4)
    return x*np.exp(-t/length)*adsr(n, .0004, 9, 1, .01)
def tom(f0, length=.34):
    n = int(length*SR); t = np.arange(n)/SR
    x = np.sin(2*np.pi*np.cumsum(f0*(1+.75*np.exp(-t/.03)))/SR)*np.exp(-t/.13)
    return sat(x+.18*filt(rng.standard_normal(n), 'low', 3000)*np.exp(-t/.02), 1.8)
def crash(length=2.4):
    n = int(length*SR); t = np.arange(n)/SR
    w = rng.standard_normal((2, n))
    return (filt(w, 'high', 4800)*np.exp(-t/.55)+.5*filt(w, 'band', [2300, 6000])*np.exp(-t/.22))*adsr(n, .001, 9, 1, .1)

RUSH = [*range(1, 9), *range(25, 33)]        # hook sections, full speed
VERSE = [*range(9, 25)]                      # half-time sections
dry, room, kicks = Bus(), Bus(), np.zeros(N)
def hit(bar, step, s, g=1., p=0., send=0.):
    dry.add(s, at(bar, step), g, p)
    if send: room.add(s, at(bar, step), g*send, p)
def boom(bar, step, g=1., **k):
    hit(bar, step, kick(**k), g); i = at(bar, step) % N; kicks[i] = max(kicks[i], g)
for b in RUSH:
    odd = b % 2
    for s in ([0, 3, 6, 10] if odd else [0, 3, 7, 10, 11]): boom(b, s, .95 if s in (0, 10) else .8, length=.3)
    for s in (4, 12): hit(b, s, snare(196, 1.15, .2), .82, 0, .5); hit(b, s, clap(), .3, .15, .3)
    for s in ((7, 15) if odd else (9, 14, 15)): hit(b, s, snare(215, .8, .12), .26, -.1, .12)
    for s in range(0, 16, 2): hit(b, s, hat(.055 if s % 4 else .035), .30 if s % 4 else .2, .25)
    if b % 4 == 1: dry.add(crash(), at(b), .34)
for b in VERSE:
    k = (b-1) % 4
    for s in ([0, 3, 10], [0, 6, 7, 11], [0, 3, 10, 13], [0, 7, 10])[k]: boom(b, s, .95 if s in (0, 10) else .72, low=43, length=.55)
    hit(b, 8, snare(172, .95, .3), .95, 0, 1.); hit(b, 8, clap(), .42, .1, .6)
    for s in range(0, 16, 2): hit(b, s, hat(.028), .20+.06*(s % 4 == 2), -.25)
    if k in (1, 3):                          # 32nd hat rolls
        for j in range(6): hit(b, 13+j*.5, hat(.018, 1.1), .10+.02*j, -.3+.1*j)
    hit(b, 14 if k % 2 == 0 else 5, hat(.17), .17, .3)
    for s, f in ([(6, 118), (14, 92)], [(12, 150), (14.67, 118)], [(6, 118), (15, 150)], [(3, 92), (13, 118)])[k]:
        hit(b, s, tom(f), .30, -.35 if f > 110 else .35, .35)
# big tom fills into each section and round the loop point
for b, hits in {8: [(8, 150), (10, 150), (12, 118), (13, 118), (14, 88), (15, 88)],
                24: [(0, 165), (2, 165), (4, 140), (6, 140), (8, 118), (9, 118), (10, 118), (12, 88), (13, 88), (14, 74), (15, 74)],
                32: [(8, 165), (9, 165), (10, 140), (12, 118), (13, 118), (14, 88), (15, 74)]}.items():
    for i, (s, f) in enumerate(hits): hit(b, s, tom(f, .3), .55, -.5+i/len(hits), .7)
for j in range(16): hit(23+j//8, (j % 8)*2, snare(200, .9, .1), .05+.02*j)
gate = circ(room.x, gated())
drums = dry.x+.95*gate
duck = np.zeros(N)                           # sidechain curve from the kicks
n = int(.24*SR); shape = np.exp(-np.linspace(0, 1, n)*3.2)*np.minimum(1, np.arange(n)/200)
for i in np.flatnonzero(kicks): duck[(i+np.arange(n)) % N] = np.maximum(duck[(i+np.arange(n)) % N], kicks[i]*shape)
pump = lambda depth: 1-depth*duck

# ---------------------------------------------------------------- harmony: (bass, voices) two bars each
A = [(30, (57, 61, 64, 68)), (38, (57, 61, 64, 66)), (35, (57, 61, 62, 66)), (37, (56, 59, 64, 66))]
B = [(38, (57, 62, 66, 69)), (40, (56, 59, 64, 71)), (42, (57, 61, 66, 69)), (33, (57, 61, 64, 71))]
chord = lambda bar: (B if bar in RUSH else A)[((bar-1) % 8)//2]

# bass
bass = Bus()
def bassnote(m, steps, drive, cut, gain=1.):
    n = int(steps*S16*.97); f = np.full(n, float(hz(m))); t = np.arange(n)/SR
    f *= 1+.03*np.exp(-t/.012)
    x = osc(f, 0., 0, .5)+.8*osc(f*1.006, .4, 0, .5)
    x = svf(x, cut*(.35+np.exp(-t/.11))+90, 1.5, 0)
    x = sat(.55*x, drive)*.62+.75*np.sin(2*np.pi*np.cumsum(f)/SR)
    return x*adsr(n, .003, 9, 1, .02)*gain
for b in range(1, BARS+1):
    m = chord(b)[0]; m += 12 if m < 33 else 0
    if b in RUSH:                            # driving eighths with an octave kick-up
        for s in range(0, 16, 2): bass.add(bassnote(m+(12 if s in (6, 14) else 0), 2, 3.6, 2100, .8 if s % 4 else .95), at(b, s))
    else:
        for s, l, o in ([(0, 3, 0), (3, 6, 0), (10, 5, 0)] if b % 2 else [(0, 6, 0), (6, 4, 0), (11, 3, 12), (14, 2, 10)]):
            bass.add(bassnote(m+o-(12 if m > 40 else 0), l, 2.6, 900), at(b, s))
low = wrapfilt(bass.x*pump(.62), 'low', 5200)

# ---------------------------------------------------------------- synths
def supersaw(m, n, cut, detune=.13, voices=7):
    out = np.zeros((2, n)); f = float(hz(m))
    for v in range(voices):
        d = (v/(voices-1)*2-1)
        out += pan(osc(np.full(n, f*2**(d*detune/12)), rng.random(), 0, .5), d*.85)
    return np.stack([svf(c, cut, .75, 0) for c in out])/np.sqrt(voices)
pads, keys, arp, lead, vox = (Bus() for _ in range(5))
for b in range(1, BARS+1, 2):
    n = int(2*BAR*1.12); t = np.arange(n)/SR; rush = b in RUSH
    cut = (4300 if rush else 1700+1100*(b >= 17))*(1+.35*np.sin(2*np.pi*(t/6.8+b/16)))+200
    for m in chord(b)[1]: pads.add(supersaw(m, n, cut)*adsr(n, .05 if rush else .35, 9, 1, .4, 2*BAR/SR), at(b), .16)
    if rush:                                 # short brass-like stabs on the off beats
        for s in (0, 3, 6, 11, 16, 19, 22, 27, 30):
            k = int(2.2*S16); u = np.arange(k)/SR
            for m in chord(b)[1][1:]: pads.add(supersaw(m+12, k, 5200*np.exp(-u/.09)+500, .1, 5)*adsr(k, .002, .12, .3, .05), at(b, s), .15)
def bell(m, vel=1.):                         # two-operator FM electric piano
    n = int(1.5*SR); t = np.arange(n)/SR; f = float(hz(m))
    x = np.sin(2*np.pi*f*t+1.9*vel*np.exp(-t/.22)*np.sin(2*np.pi*f*t)+.7*np.exp(-t/.03)*np.sin(2*np.pi*f*14*t))
    return x*np.exp(-t/.5)*adsr(n, .002, 9, 1, .1)*vel
motif = [[(0, 73), (3, 76), (6, 80), (11, 76), (14, 73), (20, 71), (22, 73), (27, 69)],
         [(0, 73), (3, 76), (6, 78), (11, 76), (14, 73), (20, 69), (24, 66)],
         [(0, 74), (3, 73), (6, 69), (11, 73), (14, 74), (20, 78), (22, 76), (27, 73)],
         [(0, 71), (3, 73), (6, 76), (10, 74), (14, 71), (20, 68), (24, 64)]]
for b in range(9, 25, 2):
    for s, m in motif[((b-1) % 8)//2]:
        keys.add(bell(m, .75+.25*(s % 8 == 0)), at(b, s), .30, .35*np.sin(m)); keys.add(bell(m-12, .5), at(b, s), .14, -.2)
def pluck(m, k=1., cut=3400):
    n = int(.2*SR); t = np.arange(n)/SR
    return svf(osc(np.full(n, float(hz(m))), 0., 1, .3), cut*np.exp(-t/.055)+300, 2.2, 0)*adsr(n, .001, .08, .2, .04)*k
heat = Bus()                                 # top layer: fades in with speed and on the last lap
for b in range(1, BARS+1):
    v = chord(b)[1]; order = [0, 2, 1, 3, 2, 3, 1, 2]
    for s in range(16):
        m = v[order[s % 8]]+12*(1+(s % 4 == 3))
        heat.add(pluck(m, 1. if s % 4 == 0 else .72, 5200 if b in RUSH else 3000), at(b, s), .22, .7*np.sin(s*1.7))
        heat.add(hat(.02, 1.25), at(b, s), .17 if s % 2 else .1, -.45)
        if s % 4 == 2: heat.add(hat(.12, .92), at(b, s), .15, .4)
# lead line of the hook: portamento saw, answers the voice
def line(notes, total):
    """notes: (step, midi, steps) -> glided pitch curve and gate."""
    n = int(total*S16); f = np.zeros(n); g = np.zeros(n); prev = notes[0][1]
    for s, m, l in notes:
        i, j = int(s*S16), min(n, int((s+l)*S16)); u = np.arange(n-i)/SR
        f[i:] = m+(prev-m)*np.exp(-u/.022); prev = m
        if l > 3: f[i:j] += .22*np.sin(2*np.pi*5.6*u[:j-i])*np.clip((u[:j-i]-.16)/.2, 0, 1)
        g[i:j] = 1
    g = lfilter([1-np.exp(-1/(.006*SR))], [1, -np.exp(-1/(.006*SR))], g)
    return hz(f), g
hook = [(0, 78, 3), (3, 76, 3), (6, 73, 6), (14, 71, 2), (16, 73, 3), (19, 76, 3), (22, 74, 4), (27, 73, 2), (29, 71, 3),
        (32, 73, 3), (35, 69, 3), (38, 73, 8), (48, 76, 3), (51, 78, 3), (54, 80, 4), (59, 78, 2), (61, 76, 3)]
f, g = line(hook, 64)
x = osc(f, 0., 0, .5)+osc(f*1.007, .3, 0, .5)+.6*osc(f/2, .1, 1, .5)
x = svf(x, 900+3400*g, 1.1, 0)*g
for b in (5, 25, 29): lead.add(x, at(b), .16)

# ---------------------------------------------------------------- voice: glottal pulse through moving formants
VOWEL = {'oo': ((350, 1.), (900, .8), (2350, .4), (3300, .3)), 'oh': ((490, 1.), (930, 1.1), (2550, .6), (3400, .45)),
         'ah': ((760, 1.), (1200, 1.3), (2700, 1.1), (3600, .8)), 'eh': ((560, 1.), (1860, 1.3), (2650, 1.1), (3700, .8)),
         'ee': ((300, 1.), (2250, 1.2), (2950, 1.), (3600, .8))}
def sing(notes, total, seed=0, shift=0, formant=1.08):
    """notes: (step, midi, steps, vowel from, vowel to)."""
    r = np.random.default_rng(seed)
    f, g = line([(s, m+shift, l) for s, m, l, *_ in notes], total); n = len(f)
    f *= 2**(np.interp(np.arange(n), np.arange(0, n+900, 900), r.standard_normal(n//900+2))*.10/12)
    src = osc(f, r.random(), 0, .5); src = svf(src, 3.2*f+2600, .6, 0)*2
    src += .16*filt(r.standard_normal(n), 'high', 1500)*(.35+.65*g)
    out = np.zeros(n)
    for k in range(4):
        c = np.full(n, 500.); a = np.zeros(n)
        for s, m, l, v0, v1 in notes:
            i, j = int(s*S16), n; u = np.clip((np.arange(j-i)/S16)/max(1, l*.55), 0, 1); u = u*u*(3-2*u)
            c[i:j] = VOWEL[v0][k][0]*(1-u)+VOWEL[v1][k][0]*u; a[i:j] = VOWEL[v0][k][1]*(1-u)+VOWEL[v1][k][1]*u
        c = lfilter([.004], [1, -.996], c-c[0])+c[0]
        out += svf(src, c*formant, (5, 8, 11, 12)[k], 1)*a
    return out*g
def choir(notes, total, bar, gain, step=0, parts=((0, 0.),), dest=vox):
    for i, (sh, p) in enumerate(parts):
        for d in (-1, 1): dest.add(sing(notes, total, 10*i+d+5, sh+.06*d), at(bar, step), gain, np.clip(p+.35*d, -1, 1))
verse1 = [(2, 69, 3, 'oo', 'oo'), (6, 71, 2, 'oo', 'oh'), (8, 73, 7, 'oh', 'ah'), (18, 73, 2, 'ah', 'oh'), (20, 71, 2, 'oh', 'oo'), (22, 69, 6, 'oh', 'oo')]
verse2 = [(2, 69, 3, 'oo', 'oo'), (6, 73, 2, 'oh', 'ah'), (8, 74, 6, 'ah', 'eh'), (16, 73, 3, 'eh', 'oh'), (19, 71, 3, 'oh', 'oo'), (22, 68, 8, 'oo', 'oo')]
choir(verse1, 32, 13, .30); choir(verse2, 32, 15, .30)
choir(verse1, 32, 17, .30, parts=((0, 0.), (-12, .1))); choir(verse2, 32, 19, .30, parts=((0, 0.), (-12, -.1)))
choir(verse1, 32, 21, .26, parts=((0, 0.), (3, .5), (-12, -.4)))
# chopped "sample": one sung vowel cut to the grid, repeated and re-pitched
def chops(bar, pattern, gain):
    for s, m, l, v in pattern:
        for i, (sh, p) in enumerate(((0, -.1), (5 if m % 12 in (1, 6) else 4, .45), (-12, 0.))):
            c = sing([(0, m+sh, 5, v, v)], 5.2, 40+i, 0, 1.16)[int(.03*SR):]
            n = int(l*S16*.86); c = c[:n]*adsr(n, .002, 9, 1, .012); vox.add(c, at(bar, s), gain*(1, .6, .7)[i], p)
stab = [(0, 73, 2, 'eh'), (3, 73, 1, 'eh'), (4, 73, 1, 'eh'), (6, 76, 2, 'ah'), (10, 73, 2, 'eh'), (12, 71, 1, 'oh'), (13, 71, 1, 'oh'), (14, 71, 2, 'oh')]
turn = [(0, 74, 2, 'ah'), (3, 73, 2, 'eh'), (6, 69, 3, 'oh'), (11, 69, 1, 'eh'), (12, 69, 1, 'eh'), (13, 71, 1, 'eh'), (14, 73, 2, 'ah')]
for b in (1, 3, 25, 27, 29, 31): chops(b, stab, .34)
for b in (2, 4, 26, 28, 30): chops(b, turn, .34)
chops(24, [(8, 73, 1, 'ah'), (9, 73, 1, 'ah'), (10, 73, 1, 'ah'), (11, 73, 1, 'ah'), (12, 76, .5, 'eh'), (12.5, 76, .5, 'eh'), (13, 76, .5, 'eh'), (13.5, 76, .5, 'eh'), (14, 78, 2, 'ah')], .34)

# risers and reverse hits
def riser(sec, top=9000):
    n = int(sec*SR); u = np.linspace(0, 1, n)
    return np.stack([svf(rng.standard_normal(n), 300*(top/300)**u, 3., 1) for _ in range(2)])*u**2.2
fx = Bus()
fx.add(riser(2*BAR/SR), at(23), .5)
for b in (9, 25, 1):
    c = crash(1.7)[:, ::-1]; fx.add(c, at(b)-c.shape[1], .22)

big, plate = hall(2.9), hall(1.5, 8500, .012)
wet = lambda x, ir, g: circ(x, ir)*g
eq = lambda x, f, w, db: x+(10**(db/20)-1)*wrapfilt(x, 'band', (f/w, f*w), 1)   # broad bell
padbus = eq(wrapfilt(pads.x+wet(pads.x, big, .5), 'high', 170), 480, 1.7, -7.)*pump(.55)
keybus = eq(keys.x, 2800, 2.2, 7.)+.55*pingpong(keys.x, 3, .55)+wet(keys.x, big, .6)
leadbus = lead.x+.5*pingpong(lead.x, 3, .5)+wet(lead.x, plate, .4)
v = wrapfilt(vox.x, 'high', 190); v = sat(eq(v, 3000, 2.2, 3.)*1.4, 1.2)
voxbus = v+.45*pingpong(v, 3, .5, lo=4500)+wet(v, big, .5)
heatbus = heat.x+.35*pingpong(heat.x, 3, .45)+wet(heat.x, plate, .22)

def level(x, db):                            # RMS over the loop
    return x*10**(db/20)/np.sqrt((x**2).mean())
# section dynamics: the verse steps back so the hook can hit. Half-bar ramps.
def ride(verse_db):
    g = np.ones(N)*10**(verse_db/20); g[:8*BAR] = 1; g[24*BAR:] = 1
    h = BAR//2; w = np.concatenate([g[-h:], g, g[:h]]); c = np.cumsum(np.insert(w, 0, 0.)); return (c[2*h:]-c[:-2*h])[:N]/(2*h)
parts = dict(drums=level(drums*ride(-3.), -15.3), low=level(low*ride(-2.), -18.6), pad=level(padbus*ride(-2.), -22.5), key=level(keybus, -27.),
             lead=level(leadbus, -27.), vox=level(voxbus*ride(-.5), -21.8), fx=level(fx.x, -34.))
beat = sat(1.05*(parts['drums']+parts['low']), 1.25)
melody = sat(parts['pad']+parts['key']+parts['lead']+parts['vox']+parts['fx'], 1.1)
hot = sat(level(heatbus*pump(.35), -27.), 1.05)

# ---------------------------------------------------------------- intro: five lamps, ten beats
M = int(round(10*BEAT*SR)); t = np.arange(M)/SR; intro = np.zeros((2, M+int(.25*SR)))
def put(sig, start, gain, p=0.):
    if sig.ndim == 1: sig = pan(sig, p)
    n = min(sig.shape[1], intro.shape[1]-start); intro[:, start:start+n] += gain*sig[:, :n]
for i in range(5):                           # one heartbeat per lamp
    put(kick(.3, 41, .6), int(i*.85*SR), .5+.08*i); put(kick(.2, 39, .5), int((i*.85+.2125)*SR), .3+.05*i)
swell = sum(supersaw(m, M, 250*(14**(t/4.25))+150, .15) for m in (54, 57, 61, 64, 68))*(t/4.25)**1.6
put(swell, 0, .10); put(riser(4.25, 8000), 0, .28)
voice = sing([(0, 61, 20, 'oo', 'oo'), (20, 64, 12, 'oo', 'oh'), (32, 68, 8, 'oh', 'ah')], 40, 7)
put(voice[:M]*(t[:len(voice)]/4.25)**.8, 0, .28, -.2)
for j in range(16): put(snare(190+3*j, .9, .09), int((3.4+j*.85/16)*SR), .06+.022*j)
intro[:, M-int(.055*SR):] *= np.clip(1-np.arange(intro.shape[1]-M+int(.055*SR))/(.012*SR), 0, 1)   # breath before the drop
intro = sat(intro, 1.3)

if __name__ == '__main__':
    import soundfile as sf
    from pathlib import Path
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    peak = np.abs(beat+melody+hot).max(); k = .93/peak
    stems = dict(beat=beat*k, melody=melody*k, heat=hot*k)
    for name, x in stems.items():            # half a second of extra period for the loop points
        sf.write(out/f'suzuka-{name}.wav', np.concatenate([x, x[:, :SR//2]], 1).T, SR, subtype='PCM_16')
    ik = .5/np.abs(intro).max(); sf.write(out/'suzuka-intro.wav', (intro*ik).T, SR, subtype='PCM_16')
    full = np.zeros((2, M+N+BAR)); full[:, :M] = intro[:, :M]*ik
    mix = sum(stems.values()); full[:, M:M+N] += mix
    full[:, M+N:] += mix[:, :BAR]*np.linspace(1, 0, BAR)**1.5
    sf.write(out/'suzuka-full.wav', full.T, SR, subtype='PCM_16')
    np.savez(out/'parts.npz', **{a: (b*k).astype('f4') for a, b in parts.items()}, heat=(hot*k).astype('f4'))
    print('loop', N/SR, 's  peak', round(float(peak), 3))
