"""Lettering for the stones beside track 02, as one sheet: src/textures/tibetan.webp. Rows of 1024 x 256, white on clear.
Tibetan letters are stacked, so a browser shapes the text here once and it ships as a picture: a computer without a Tibetan
font still shows it right. Row order must match the use in src/scene/SnowPeaks.js. Run: python models/make_tibetan.py"""
from pathlib import Path
import subprocess, tempfile
from PIL import Image
W, H = 1024, 256
ROWS = [
    ('བཀྲ་ཤིས་བདེ་ལེགས།', '扎西德勒', 150),            # tashi delek, a greeting: may all be well
    ('ཁ་བ་དཀར་པོ།', '卡瓦格博 · 白色的雪山', 176),       # Kawagarbo, white snow
    ('སྨན་རི།', '梅里 · 药山', 190),                    # Menri, medicine mountain
    ('མི་ཉག་གངས་དཀར།', '木雅贡嘎', 168),               # Minyak Gangkar, Mount Gongga
    ('ཨོཾ་མ་ཎི་པདྨེ་ཧཱུྃ།', '', 214),                      # the mantra that mani stones are named after
]
rows = ''.join(f'<div class="r"><b style="font-size:{s}px">{bo}</b><i>{zh}</i></div>' for bo, zh, s in ROWS)
html = f'''<!doctype html><meta charset="utf-8"><style>*{{margin:0;box-sizing:border-box}}body{{background:#000;color:#fff;width:{W}px}}
.r{{height:{H}px;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden}}
b{{font-family:"Microsoft Himalaya";font-weight:400;line-height:1;white-space:nowrap}}i{{font:normal 46px/1 KaiTi;letter-spacing:.12em}}i:empty{{display:none}}</style><body lang="bo">{rows}'''
edge = next(p for p in map(Path, (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Google\Chrome\Application\chrome.exe')) if p.exists())
with tempfile.TemporaryDirectory() as tmp:
    page, shot = Path(tmp)/'p.html', Path(tmp)/'p.png'; page.write_text(html, encoding='utf8')
    subprocess.run([str(edge), '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--user-data-dir={tmp}\\profile', f'--window-size={W},{H*len(ROWS)}', f'--screenshot={shot}', page.as_uri()], check=True, capture_output=True, timeout=60)
    grey = Image.open(shot).convert('L').crop((0, 0, W, H*len(ROWS)))
out = Path(__file__).resolve().parent.parent/'src'/'textures'/'tibetan.webp'
sheet = Image.new('RGBA', grey.size, (255, 255, 255, 0)); sheet.putalpha(grey); sheet.save(out, quality=90, method=6)
print(out, sheet.size, out.stat().st_size)
