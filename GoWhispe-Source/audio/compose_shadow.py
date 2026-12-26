"""Shadow Pulse (v3 demo): minimal, dark, crisp & airy racing music for circuit 04.

Refinements from v2 based on user feedback:
- Removed clutter -> clean, spacious "dark crisp" aesthetic (only 2-3 clear elements breathe at once).
- Replaced heavy saw pad with light, airy, floating sine/triangle atmospheric shimmer.
- Dropped heavy Phrygian Dominant (b2/augmented 2nd) -> clean cold A Minor / Dorian (A B C D E F# G), minimal exotic hint.
- Removed ALL harsh hi-hat / crash cymbal hiss -> ultra-clean tight kick, crisp dry snare/rim & deep frame drum solo.
- Replaced dense distorted power-chord wall with clean/lightly-driven cold electric guitar + deep tight bass.
- Kept 36 bars (~63.5 s) at 136 BPM with a clean 4-bar percussion solo.

All sound is synthesised from scratch (no samples, no lyrics).
"""
import sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
BPM = 136.0
BEAT = 60.0 / BPM          # 0.441176 s
BAR = int(round(4 * BEAT * SR))
S16 = BAR / 16.0
BARS = 36
N = BAR * BARS             # ~63.53 s
rng = np.random.default_rng(4043)

hz = lambda m: 440.0 * 2.0 ** ((np.asarray(m, float) - 69.0) / 12.0)


def lp(x, cutoff, order=2):
    sos = butter(order, min(cutoff, SR * 0.46) / (SR / 2.0), 'low', output='sos')
    return sosfilt(sos, x, axis=0)


def hp(x, cutoff, order=2):
    sos = butter(order, max(20.0, cutoff) / (SR / 2.0), 'high', output='sos')
    return sosfilt(sos, x, axis=0)


def bp(x, lo, hi, order=2):
    sos = butter(order, [max(20.0, lo) / (SR / 2.0), min(hi, SR * 0.46) / (SR / 2.0)], 'band', output='sos')
    return sosfilt(sos, x, axis=0)


def place(buf, seg, start_sample, gain=1.0, pan=0.0):
    i0 = int(round(start_sample))
    if i0 >= len(buf) or i0 + len(seg) <= 0:
        return
    s0 = max(0, -i0)
    d0 = max(0, i0)
    ln = min(len(seg) - s0, len(buf) - d0)
    if seg.ndim == 1:
        ang = (pan + 1.0) * (np.pi / 4.0)
        buf[d0:d0 + ln, 0] += seg[s0:s0 + ln] * gain * np.cos(ang)
        buf[d0:d0 + ln, 1] += seg[s0:s0 + ln] * gain * np.sin(ang)
    else:
        buf[d0:d0 + ln] += seg[s0:s0 + ln] * gain


def make_reverb_ir(dur=2.6, decay=2.5, bright=4800.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = np.exp(-t * decay)
    ir = np.stack([
        lp(rng.standard_normal(n) * env, bright, 2),
        lp(rng.standard_normal(n) * env, bright * 0.93, 2),
    ], axis=1)
    pd = int(0.016 * SR)
    ir[:pd] *= np.linspace(0, 1, pd)[:, None]
    ir /= (np.sqrt(np.mean(np.sum(ir ** 2, axis=0))) + 1e-9)
    return ir


def apply_reverb(stereo, ir, wet=0.22, hp_cut=260.0):
    out = np.empty_like(stereo)
    for c in range(2):
        out[:, c] = fftconvolve(stereo[:, c], ir[:, c], mode='full')[:len(stereo)]
    out = hp(out, hp_cut, 2)
    return stereo + wet * out


def stereo_delay(mono, delay_beats=0.75, feedback=0.38, wet=0.32):
    x = np.stack([mono, mono], axis=1) if mono.ndim == 1 else mono.copy()
    d = int(round(delay_beats * BEAT * SR))
    buf = np.zeros_like(x)
    g = feedback
    for tap in range(1, 5):
        off = tap * d
        if off >= len(x):
            break
        if tap % 2 == 1:
            buf[off:, 0] += x[:-off, 1] * g
            buf[off:, 1] += x[:-off, 0] * g * 0.6
        else:
            buf[off:, 0] += x[:-off, 0] * g * 0.6
            buf[off:, 1] += x[:-off, 1] * g
        g *= feedback
    return x + wet * lp(hp(buf, 320.0, 2), 4200.0, 2)


# ------------------------------------------------------------------ ultra-clean drums (NO hi-hats / cymbals!)
def hit_kick(dur=0.32):
    """Tight, clean, deep dark kick drum."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 48.0 + 135.0 * np.exp(-t * 42.0)
    body = np.sin(2.0 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11.0)
    thump = bp(rng.standard_normal(n) * np.exp(-t * 240.0), 800, 2600, 2) * 0.14
    return np.tanh((body * 1.1 + thump) * 1.35)


def hit_rim_snare(dur=0.14):
    """Crisp, dry, clean wood/rim snare (zero harsh cymbal hiss)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    tone = (np.sin(2 * np.pi * 210 * t) * 0.58 + np.sin(2 * np.pi * 430 * t) * 0.32) * np.exp(-t * 38.0)
    crack = bp(rng.standard_normal(n), 950, 2900, 2) * np.exp(-t * 36.0) * 0.48
    return np.tanh((tone + crack) * 1.15)


def hit_dum(pitch=64.0, dur=0.38):
    """Deep clean low tom / frame drum pulse."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = pitch * (1.0 + 1.65 * np.exp(-t * 32.0))
    body = np.sin(2.0 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9.0)
    return np.tanh(body * 1.25)


def hit_wood_tick(pitch=780.0, dur=0.055):
    """Minimal clean muted percussive tick (replaces annoying hi-hats)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * pitch * t) * np.exp(-t * 78.0)
    return x * 0.45


# ------------------------------------------------------------------ airy light synth, clean bass, cold electric guitar
def make_airy_pad(midis, dur):
    """Very light, floating, ethereal pad using pure sine + soft triangle shimmer (never heavy!)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out_l = np.zeros(n)
    out_r = np.zeros(n)
    for idx, m in enumerate(midis):
        f = hz(m)
        # Pure glassy sine + very faint octave shimmer
        s_l = np.sin(2 * np.pi * f * 0.999 * t + idx * 0.5) + 0.14 * np.sin(2 * np.pi * f * 2.001 * t)
        s_r = np.sin(2 * np.pi * f * 1.001 * t + idx * 0.8) + 0.14 * np.sin(2 * np.pi * f * 1.999 * t)
        out_l += s_l
        out_r += s_r
    out = np.stack([out_l, out_r], axis=1) / max(1, len(midis))
    out = lp(hp(out, 220.0, 2), 3400.0, 2)
    att = min(int(1.2 * SR), n // 3)
    rel = min(int(1.2 * SR), n // 3)
    env = np.ones(n)
    env[:att] = np.sin(np.linspace(0, np.pi / 2, att))
    env[-rel:] = np.cos(np.linspace(0, np.pi / 2, rel))
    # Gentle floating breath
    env *= 0.82 + 0.18 * np.sin(2 * np.pi * t / (BEAT * 8.0))
    return out * env[:, None]


def make_clean_bass(midi, dur, accent=1.0):
    """Tight, clean, deep bass (warm sine + subtle low-mid clarity, zero mud)."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(midi)
    sub = np.sin(2 * np.pi * f * t)
    harm = 0.28 * np.sin(4 * np.pi * f * t) + 0.10 * np.sin(6 * np.pi * f * t)
    env = (1.0 - np.exp(-t * 240.0)) * np.exp(-t * 5.6)
    return np.tanh((sub + harm) * env * 1.15) * accent


def ks_string(midi, dur, pick_pos=0.18, damp=0.996):
    """Karplus-Strong plucked electric guitar string (physically realistic transient & harmonics)."""
    n = int(dur * SR)
    f = hz(midi)
    period = max(2, int(round(SR / f)))
    # Filtered noise burst simulating a stiff guitar pick
    exc = bp(rng.standard_normal(period), 450.0, min(5800.0, SR * 0.44), 2)
    # Comb notch for realistic pick position
    shift = max(1, int(round(period * pick_pos)))
    if shift < period:
        exc = exc - 0.55 * np.roll(exc, shift)
    exc /= (np.max(np.abs(exc)) + 1e-9)
    buf = np.zeros(n + period)
    buf[:period] = exc
    # Fast vectorized ring-decay loop over periods
    out = np.empty(n)
    state = exc.copy()
    idx = 0
    for i in range(n):
        nxt = (idx + 1) % period
        val = 0.5 * (state[idx] + state[nxt]) * damp
        out[i] = state[idx]
        state[idx] = val
        idx = nxt
    return out


def make_cold_guitar(midi, dur, bend_from=None, driven=False):
    """Realistic cold electric guitar: Karplus-Strong string + tube overdrive + 4x12 cab shaping."""
    if not driven:
        sig = ks_string(midi, dur, pick_pos=0.22, damp=0.9968)
        sig = bp(sig, 180.0, 4600.0, 2)
        env = np.minimum(1.0, np.arange(len(sig)) / (0.004 * SR)) * np.exp(-np.arange(len(sig)) / (dur * SR * 0.85))
        return sig * env * 1.15

    # Rock-driven electric guitar (NO silly cartoon pitch bends — crisp, cold, authoritative!)
    core = ks_string(midi, dur, pick_pos=0.14, damp=0.9978)
    # Add subtle fifth body when in lower-mid range for rock authority
    fifth = ks_string(midi + 7, dur, pick_pos=0.16, damp=0.9965) * 0.28
    raw = core + fifth
    # Asymmetric tube overdrive (rich even/odd rock harmonics)
    drive = 3.4
    pos = np.tanh(raw * drive)
    neg = np.tanh(raw * drive * 0.82) * 0.92
    amp = np.where(raw >= 0, pos, neg)
    # Realistic 4x12 cabinet curve: tight bottom, woody bite around 1.2-3.8 kHz, zero harsh fizz
    amp = bp(amp, 140.0, 4600.0, 2)
    t = np.arange(len(amp)) / SR
    env = (1.0 - np.exp(-t * 420.0)) * np.minimum(1.0, np.exp(-np.maximum(0.0, t - dur * 0.65) * 6.5))
    return amp * env * 0.92


def make_rock_palm_chug(midi, dur=0.18):
    """Tight palm-muted rock guitar chug for subtle crisp drive."""
    s = ks_string(midi, dur, pick_pos=0.12, damp=0.962)
    s += ks_string(midi + 7, dur, pick_pos=0.12, damp=0.958) * 0.45
    amp = np.tanh(s * 3.8)
    t = np.arange(len(amp)) / SR
    env = (1.0 - np.exp(-t * 500.0)) * np.exp(-t * 16.5)
    return bp(amp * env, 110.0, 2600.0, 2) * 0.85


# ------------------------------------------------------------------ 36-bar arrangement (~63.5 s)
def compose():
    drums = np.zeros((N, 2))
    bass = np.zeros((N, 2))
    guitar = np.zeros((N, 2))
    pad = np.zeros((N, 2))

    kick = hit_kick()
    snare = hit_rim_snare()
    dum_lo = hit_dum(56.0, 0.44)
    dum = hit_dum(76.0, 0.32)
    tick = hit_wood_tick(760.0)
    tick_hi = hit_wood_tick(960.0)

    def add_clean_groove(bar0, bar_idx, full=False):
        # Ultra-clean, confident 4/4 pulse (NO hi-hats/cymbals!)
        place(drums, kick, bar0 + 0 * S16, 1.0, 0.0)
        place(drums, kick, bar0 + 8 * S16, 0.96, 0.0)
        if bar_idx % 2 == 1:
            place(drums, kick, bar0 + 14 * S16, 0.65, 0.0)
        place(drums, snare, bar0 + 4 * S16, 0.84, 0.0)
        place(drums, snare, bar0 + 12 * S16, 0.88, 0.0)
        # Subtle dry wooden off-beat pulse for crisp speed
        for st in (2, 6, 10, 14):
            place(drums, tick_hi if st in (6, 14) else tick, bar0 + st * S16, 0.32 if full else 0.22, 0.22 if st in (2, 10) else -0.22)
        if full:
            place(drums, dum_lo, bar0 + 6 * S16, 0.38, -0.15)
            place(drums, dum, bar0 + 10 * S16, 0.36, 0.15)

    # 1. Light floating pads — clean cold A minor / Dorian (zero heavy b2/Islamic cliché)
    chords = [
        [57, 64, 69, 72],  # Am add open
        [53, 60, 64, 69],  # Fmaj7 cold float
        [50, 57, 62, 69],  # Dm/open
        [52, 59, 64, 67],  # Em7 sleek dark
    ]
    # Intro (Bars 1-4)
    for b in range(4):
        place(pad, make_airy_pad(chords[b], BAR / SR * 1.2), b * BAR, 0.42, 0.0)
    # Barely-there whisper under drum solo (Bars 5-8)
    place(pad, make_airy_pad([57, 64, 72], 4 * BAR / SR), 4 * BAR, 0.14, 0.0)
    # Main sections (Bars 9-24) — airy & delicate behind the groove
    for b in range(8, 24):
        place(pad, make_airy_pad(chords[b % 4], BAR / SR * 1.15), b * BAR, 0.34 if b < 16 else 0.40, 0.0)
    # Break (Bars 25-28) — floating weightless breath
    for b in range(24, 28):
        place(pad, make_airy_pad(chords[b % 4], BAR / SR * 1.18), b * BAR, 0.46, 0.0)
    # Final climax (Bars 29-34)
    for b in range(28, 34):
        place(pad, make_airy_pad(chords[b % 4], BAR / SR * 1.15), b * BAR, 0.42, 0.0)
    # Outro (Bars 35-36)
    place(pad, make_airy_pad([57, 64, 69, 72], 2 * BAR / SR), 34 * BAR, 0.40, 0.0)

    # 2. Clean 4-bar Percussion Solo (Bars 5-8) — tight, hypnotic, zero harsh cymbals!
    for idx in range(4):
        bar0 = (4 + idx) * BAR
        place(drums, dum_lo, bar0 + 0 * S16, 1.0, 0.0)
        place(drums, snare, bar0 + 4 * S16, 0.80, -0.10)
        place(drums, dum, bar0 + 8 * S16, 0.92, 0.08)
        place(drums, snare, bar0 + 12 * S16, 0.84, 0.10)
        for st in range(0, 16, 2):
            place(drums, tick, bar0 + st * S16, 0.24 if st % 4 == 2 else 0.15, -0.22 if st % 4 else 0.22)
        if idx >= 1:
            place(drums, dum, bar0 + 6 * S16, 0.56, 0.22)
            place(drums, dum_lo, bar0 + 14 * S16, 0.60, -0.20)
        if idx == 2:
            place(drums, kick, bar0 + 0 * S16, 0.72, 0.0)
            place(drums, kick, bar0 + 8 * S16, 0.72, 0.0)
            place(drums, tick_hi, bar0 + 3 * S16, 0.34, 0.28)
            place(drums, tick_hi, bar0 + 11 * S16, 0.34, -0.28)
        if idx == 3:
            # Clean dry tom/snare build into bar 9
            for st in (8, 10, 12, 13, 14, 15):
                g = 0.46 + (st - 8) * 0.07
                place(drums, snare if st >= 12 else dum, bar0 + st * S16, g, -0.18 if st % 2 else 0.18)

    # 3. Main Groove (Bars 9-24 & 29-34)
    for b in range(8, 16):
        add_clean_groove(b * BAR, b, full=False)
    for b in range(16, 24):
        add_clean_groove(b * BAR, b, full=True)
        if b == 23:
            for st in (12, 14, 15):
                place(drums, snare, b * BAR + st * S16, 0.78, 0.0)

    # Break (Bars 25-28): calm pulse
    for b in range(24, 28):
        bar0 = b * BAR
        place(drums, dum_lo, bar0, 0.74, 0.0)
        place(drums, tick, bar0 + 8 * S16, 0.28, 0.18)
        if b == 27:
            for st in (8, 10, 12, 13, 14, 15):
                place(drums, snare if st >= 12 else dum, bar0 + st * S16, 0.45 + (st - 8) * 0.07, 0.0)

    # Final climax (Bars 29-34)
    for b in range(28, 34):
        add_clean_groove(b * BAR, b, full=True)

    # Outro gentle final pulse
    place(drums, dum_lo, 34 * BAR, 0.90, 0.0)
    place(drums, kick, 34 * BAR, 0.78, 0.0)

    # 4. Tight Clean 8th-note Bass (A1 -> F1 -> D1 -> E1, clean dark minor progression)
    bass_roots = [33, 29, 38, 28]
    for b in list(range(8, 24)) + list(range(28, 34)):
        bar0 = b * BAR
        r = bass_roots[b % 4]
        for i in range(8):
            acc = 1.0 if i % 2 == 0 else 0.74
            place(bass, make_clean_bass(r, BEAT * 0.50, acc), bar0 + i * 2 * S16, 0.72, 0.0)
    place(bass, make_clean_bass(33, 2.2, 0.90), 34 * BAR, 0.68, 0.0)

    # 5. Clean / Lightly-Driven Cold Electric Guitar (spacious, memorable, zero clutter!)
    # Intro sparse chime (Bars 2-4)
    intro_g = [(1, 0, 69), (1, 8, 72), (2, 0, 69), (2, 8, 64), (3, 0, 62), (3, 8, 64)]
    for b, st, m in intro_g:
        place(guitar, make_cold_guitar(m, 1.4, driven=False), b * BAR + st * S16, 0.44, -0.18 if b % 2 else 0.18)

    # Driving clean electric guitar arpeggio/riff (Bars 9-16)
    arp = [
        [(0, 64), (4, 69), (8, 72), (12, 69)],  # Am
        [(0, 60), (4, 64), (8, 69), (12, 64)],  # F
        [(0, 62), (4, 69), (8, 74), (12, 69)],  # Dm
        [(0, 59), (4, 64), (8, 67), (12, 64)],  # Em
    ]
    for b in range(8, 16):
        bar0 = b * BAR
        for st, m in arp[b % 4]:
            place(guitar, make_cold_guitar(m, 0.85, driven=False), bar0 + st * S16, 0.42, -0.22 if st % 8 == 0 else 0.22)

    # Rock-driven cold electric guitar melody (Bars 17-24 & high octave Bars 29-34)
    # Crisp, clean, authoritative rock phrasing — NO cheesy synth pitch bends!
    lead_seq = [
        [(0, 69, 1.0), (4, 72, 0.6), (6, 74, 0.6), (8, 76, 1.4), (14, 74, 0.5)],
        [(0, 72, 1.0), (4, 69, 0.8), (8, 69, 1.1), (12, 67, 0.8)],
        [(0, 74, 1.0), (4, 72, 0.6), (6, 69, 0.6), (8, 69, 1.3), (14, 67, 0.5)],
        [(0, 71, 1.2), (6, 69, 0.6), (8, 64, 1.7)],
    ]
    palm_roots = [45, 41, 38, 40]  # A2, F2, D2, E2
    for b in list(range(16, 24)) + list(range(28, 34)):
        bar0 = b * BAR
        pat = lead_seq[b % 4]
        oct_up = 0 if b < 28 else 12
        for st, m, db in pat:
            place(guitar, make_cold_guitar(m + oct_up, BEAT * db, driven=True), bar0 + st * S16, 0.48 if b < 28 else 0.42, 0.14)
        # Subtle crisp palm-muted rock chug on the opposite side for dark rock drive
        pr = palm_roots[b % 4]
        for st in (0, 2, 6, 8, 10, 14):
            place(guitar, make_rock_palm_chug(pr, 0.18), bar0 + st * S16, 0.24 if st in (0, 8) else 0.16, -0.36)

    # Outro gentle lingering note
    place(guitar, make_cold_guitar(69, 2.8, driven=False), 34 * BAR, 0.42, 0.0)

    # Effects: airy clean space
    ir = make_reverb_ir(2.6, 2.5, bright=5200.0)
    drums_fx = apply_reverb(drums, ir, wet=0.16, hp_cut=260.0)
    guitar_fx = apply_reverb(stereo_delay(guitar, delay_beats=0.75, feedback=0.40, wet=0.34), ir, wet=0.32, hp_cut=280.0)
    pad_fx = apply_reverb(pad, ir, wet=0.34, hp_cut=240.0)

    mix = drums_fx * 1.18 + bass * 0.96 + guitar_fx * 0.95 + pad_fx * 0.72
    mix = lp(mix, 12000.0, 2)
    mix = mix - np.mean(mix, axis=0, keepdims=True)
    # Clean dynamic mastering (-14.5 dBFS RMS, peak <= -1.0 dBFS so MP3 never clips)
    rms_cur = np.sqrt(np.mean(mix ** 2)) + 1e-9
    mix = mix / rms_cur * 0.21
    mix = np.tanh(mix * 1.15) / 1.15
    peak = np.max(np.abs(mix)) + 1e-9
    if peak > 0.85:
        mix = mix / peak * 0.85
    return mix


if __name__ == '__main__':
    out_mp3 = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / '本地资料' / '研发' / '音乐试听' / 'Shadow-04-demo-v4.mp3'
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    audio = compose()
    sf.write(out_mp3, audio, SR, format='MP3', subtype='MPEG_LAYER_III', compression_level=0.65)
    rms_db = 20 * np.log10(np.sqrt(np.mean(audio ** 2)) + 1e-9)
    print(f'Wrote {out_mp3} ({out_mp3.stat().st_size // 1024} KB, {len(audio)/SR:.1f}s, RMS {rms_db:.1f} dBFS)')
