"""Render Winter Star v7 for track 05. Requires numpy, scipy, soundfile and imageio-ffmpeg."""
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
import soundfile as sf
from scipy import signal
from scipy.ndimage import maximum_filter1d, median_filter, uniform_filter1d

root = Path(__file__).resolve().parents[2]
source = root / '本地资料' / '研发' / '音乐试听' / '05-冬星-v7' / 'WinterStar-05-v7.wav'
dst = root / 'GoWhispe-Source' / 'src' / 'audio' / 'music'
sr = 44100
head = sr // 5
lap = 68 * sr
lights = round(4.25 * sr)


def arrange():
    audio, rate = sf.read(source, dtype='float32')
    assert rate == 48000 and audio.shape == (68 * rate, 2)
    # 40 bars at 144 BPM, retimed together so two beats take one lamp interval.
    # Overlap the final guitar decay with the opening instead of looping silence.
    length = 40 * 80000
    tail = audio[length:]
    audio[:len(tail)] += tail
    downbeat = 8 * 80000 - 720  # leave 15 ms for the drum attack
    cycle = np.roll(audio[:length], -downbeat, axis=0)
    return signal.resample_poly(cycle, 7497, 8000, axis=0, padtype='wrap')


def split(audio):
    # Only the stereo mix exists. Use the same time-frequency masks on both
    # channels, retaining the stereo image and exact sum at full speed.
    f, _, z = signal.stft(audio.mean(axis=1), sr, nperseg=2048, noverlap=1536)
    mag = np.abs(z)
    harmonic = median_filter(mag, size=(1, 15))
    attack = median_filter(mag, size=(13, 1))
    percussive = attack**2 / (attack**2 + harmonic**2 + 1e-12)
    bass = np.interp(f, [0, 95, 220], [1, 1, 0])[:, None]
    beat = bass + (1 - bass) * percussive
    # Keep the theme audible at every speed; bring forward the high strings,
    # guitar harmonics and cymbals under boost.
    bright = np.interp(f, [0, 350, 1400, 5500], [0, 0, .25, .58])[:, None]
    heat = bright * (1 - .6 * percussive)
    layers = {}
    for name, mask in [('beat', beat * (1 - heat)), ('heat', heat)]:
        channels = []
        for channel in audio.T:
            _, _, spec = signal.stft(channel, sr, nperseg=2048, noverlap=1536)
            _, part = signal.istft(spec * mask, sr, nperseg=2048, noverlap=1536)
            channels.append(part[:len(audio)])
        layers[name] = np.column_stack(channels)
    layers['melody'] = audio - layers['beat'] - layers['heat']
    return layers


def encode(name, data):
    path = dst / f'winter-{name}.mp3'
    sf.write(path, data, sr, compression_level=.12)
    decoded, rate = sf.read(path, dtype='float32')
    assert rate == sr and decoded.shape == data.shape and abs(decoded).max() < 1
    return decoded


def countdown(music):
    # Stretch five beats across the ten-beat grid without lowering the pitch.
    # Give the time stretcher real audio on either side of the pickup.
    lead = sr // 10
    pickup = np.vstack((music[-lights//2-lead:], music[:lead]))
    pcm = ['-f', 'f32le', '-ar', str(sr), '-ac', '2']
    audio = subprocess.check_output([
        imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'error', *pcm, '-i', 'pipe:0',
        '-af', 'atempo=0.5', *pcm, 'pipe:1'
    ], input=pickup.astype('<f4').tobytes())
    slow = np.frombuffer(audio, dtype='<f4').reshape(-1, 2)[2*lead:2*lead+lights]
    assert slow.shape == (lights, 2)
    t = np.arange(lights)[:, None] / sr
    # Soften the early attacks, then return to the original pickup for lights out.
    warm = signal.sosfiltfilt(signal.butter(2, 700, fs=sr, output='sos'), slow, axis=0)
    slow = .9 * warm + .1 * slow
    blend = .5 - .5 * np.cos(np.pi * np.clip((t - 2.55) / 1.5, 0, 1))
    intro = slow * (1 - blend) + music[-lights:] * blend
    fade = .5 - .5 * np.cos(np.pi * np.minimum(t / 3.7, 1))
    intro *= fade * np.interp(t, [0, 3.7, 4.12, 4.25], [.58, .76, .64, .53])
    intro[-441:] *= np.linspace(1, 0, 441)[:, None]
    return intro


def render():
    music = arrange()
    assert len(music) == lap
    encode('intro', countdown(music))

    # Analyze with real neighbours on both sides, then repeat those neighbours
    # around each MP3 so the decoder sees the same waveform across the seam.
    padded = np.pad(music, ((head, head), (0, 0)), mode='wrap')
    layers = split(padded)
    gain = .181 / np.sqrt(np.mean(music**2))
    peak = np.maximum(abs(padded), abs(padded - layers['heat'])).max(axis=1)
    limit = maximum_filter1d(peak, 2205)
    gain = uniform_filter1d(np.minimum(gain, .85 / np.maximum(limit, .001)), 1101)
    decoded = {}
    for name, part in layers.items():
        body = (part * gain[:, None])[head:-head]
        decoded[name] = encode(name, np.pad(body, ((head, head), (0, 0)), mode='wrap'))
    for heat in (0, 1):
        mix = decoded['beat'] + decoded['melody'] + heat * decoded['heat']
        assert abs(mix).max() < .99
        print('heat', heat, 'peak', abs(mix).max(), 'dB', 10*np.log10(np.mean(mix**2)))


if __name__ == '__main__':
    render()
