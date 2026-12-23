"""Encode the rendered stems for the game. Usage: python encode_suzuka.py WAVDIR"""
import sys
from pathlib import Path
import soundfile as sf
src, dst = Path(sys.argv[1]), Path(__file__).resolve().parent.parent/'src'/'audio'/'music'
dst.mkdir(parents=True, exist_ok=True)
for name, level in dict(beat=.62, melody=.62, heat=.75, intro=.7).items():
    x, sr = sf.read(src/f'suzuka-{name}.wav')
    out = dst/f'suzuka-{name}.mp3'
    sf.write(out, x, sr, format='MP3', subtype='MPEG_LAYER_III', compression_level=level, bitrate_mode='CONSTANT')
    y, _ = sf.read(out)
    print(name, out.stat().st_size//1024, 'KB', round(out.stat().st_size*8/1000/(len(x)/sr)), 'kbps', len(x), len(y))
