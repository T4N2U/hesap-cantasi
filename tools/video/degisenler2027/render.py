"""'2027'de ne değişti?' — data-driven long video (publish 29 Dec 2026).
Every figure comes from data.json (data.mjs reads the site's engine). Items still waiting for an official
figure say "Açıklanınca güncellenecek"; while any item is pending the render carries an ÖRNEK watermark.
Re-render when figures land: `node data.mjs > data.json && python3 render.py`  (stills: `python3 render.py stills`).
Look: warm paper ground, calendar-page accent (a "1 Ocak" tear-off sheet in the opening only), green = kesin,
amber = aralık, grey = bekleniyor. Scenes are held stills with a fade, encoded per scene and joined (video-making rules).
"""
import json, os, subprocess, sys, tempfile, shutil
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
import endscreen as ES
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1920, 1080, 30
HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(os.path.join(HERE, 'data.json'), encoding='utf-8'))
SAMPLE = not D['official']
FD = '/usr/share/fonts/opentype/inter/'
_fc = {}
def F(w, s):
    if (w, s) not in _fc:
        _fc[(w, s)] = ImageFont.truetype(FD + {'b': 'InterDisplay-Bold.otf', 'k': 'InterDisplay-Black.otf', 's': 'InterDisplay-SemiBold.otf'}[w], s)
    return _fc[(w, s)]

PAPER = (247, 243, 235); INK = (30, 30, 34); MUTED = (118, 114, 106); CARD = (255, 255, 255); LINE = (226, 220, 208)
RED = (205, 58, 46); GREEN = (22, 120, 84); AMBER = (214, 140, 30); GREY = (150, 146, 138)
COL = {'kesin': GREEN, 'aralik': AMBER, 'bekleniyor': GREY}
LBL = {'kesin': 'KESİN', 'aralik': 'ARALIK BELLİ', 'bekleniyor': 'BEKLENİYOR'}
LOGO = Image.open(os.path.join(HERE, '..', 'logo.png')).convert('RGBA')

def T(d, xy, s, f, fill=INK, a='la'): d.text(xy, s, font=f, fill=fill, anchor=a)
def wrap(d, text, f, width):
    out, cur = [], ''
    for w in text.split():
        nxt = (cur + ' ' + w).strip()
        if d.textlength(nxt, font=f) <= width: cur = nxt
        else: out.append(cur); cur = w
    return out + ([cur] if cur else [])

def base():
    im = Image.new('RGB', (W, H), PAPER); d = ImageDraw.Draw(im)
    lg = LOGO.resize((64, 64)); im.paste(lg, (90, 60), lg); T(d, (170, 92), 'Hesap Çantası', F('b', 34), INK, 'lm')
    return im, d

def stamp(im):
    if not SAMPLE: return im
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
    T(ld, (W // 2, H // 2), 'ÖRNEK', F('k', 300), (205, 58, 46, 60), 'mm')
    lay = lay.rotate(18, center=(W // 2, H // 2)); im.paste(lay, (0, 0), lay); return im

def intro():
    im, d = base()
    # tear-off calendar sheet: the topic accent, opening scene only
    x0, y0 = 1260, 250
    d.rounded_rectangle((x0, y0, x0 + 460, y0 + 520), 36, fill=CARD, outline=LINE, width=4)
    d.rounded_rectangle((x0, y0, x0 + 460, y0 + 130), 36, fill=RED); d.rectangle((x0, y0 + 90, x0 + 460, y0 + 130), fill=RED)
    T(d, (x0 + 230, y0 + 68), 'OCAK', F('k', 64), CARD, 'mm')
    T(d, (x0 + 230, y0 + 330), '1', F('k', 300), INK, 'mm')
    T(d, (x0 + 230, y0 + 470), str(D['yil']), F('b', 52), MUTED, 'mm')
    T(d, (150, 330), f"{D['yil']}'de", F('k', 110), INK)
    T(d, (150, 460), 'ne değişti?', F('k', 110), RED)
    T(d, (150, 640), 'Yeni yılda maaşını ve cebini etkileyen', F('s', 46), MUTED)
    T(d, (150, 705), f"{len(D['items'])} başlık, tek videoda", F('s', 46), MUTED)
    return stamp(im)

def item_scene(i, it):
    im, d = base(); c = COL[it['durum']]
    T(d, (W - 90, 92), f"{i + 1} / {len(D['items'])}", F('b', 34), MUTED, 'rm')
    d.rounded_rectangle((120, 190, W - 120, 900), 40, fill=CARD, outline=LINE, width=4)
    d.rectangle((120, 230, 140, 860), fill=c)
    chip = LBL[it['durum']]; fc = F('k', 40); cw = d.textlength(chip, font=fc) + 60
    d.rounded_rectangle((200, 250, 200 + cw, 320), 35, fill=c); T(d, (200 + cw / 2, 285), chip, fc, CARD, 'mm')
    T(d, (200, 380), it['konu'], F('k', 92), INK)
    if it['deger']:
        fv = F('k', 170)
        while d.textlength(it['deger'], font=fv) > W - 420: fv = F('k', fv.size - 10)
        T(d, (200, 520), it['deger'], fv, c)
    else:
        T(d, (200, 545), 'Açıklanınca güncellenecek', F('k', 80), GREY)
    for j, ln in enumerate(wrap(d, it['not'], F('s', 48), W - 440)[:2]):
        T(d, (200, 720 + j * 62), ln, F('s', 48), MUTED)
    T(d, (W // 2, 975), it['sayfa'], F('b', 44), INK, 'mm')
    return stamp(im)

def summary():
    im, d = base()
    T(d, (150, 190), 'Özet', F('k', 80), INK)
    for i, it in enumerate(D['items']):
        y = 320 + i * 105; c = COL[it['durum']]
        d.ellipse((150, y, 200, y + 50), fill=c)
        T(d, (230, y + 25), it['konu'], F('b', 50), INK, 'lm')
        T(d, (W - 150, y + 25), it['deger'] or 'bekleniyor', F('k', 50), c, 'rm')
    return stamp(im)

def closing():
    im, d = base()
    T(d, (W // 2, 230), 'Kesin rakamlar açıklandığı gün', F('k', 72), INK, 'mm')
    T(d, (W // 2, 330), 'hesaplayıcılar güncelleniyor', F('k', 72), GREEN, 'mm')
    d.rounded_rectangle((W // 2 - 420, 400, W // 2 + 420, 490), 45, fill=INK)
    T(d, (W // 2, 445), 'hesapcantasi.com', F('k', 54), CARD, 'mm')
    ES.labels(d, F('b', 34), MUTED)
    return stamp(im)

SCENES = [(intro, 5.0)] + [((lambda i=i, it=it: item_scene(i, it)), 6.5) for i, it in enumerate(D['items'])] + [(summary, 7.0), (closing, ES.CTA_SEC)]

def main():
    if 'stills' in sys.argv:
        for k, (fn, _) in enumerate(SCENES):
            im = fn()
            if fn is closing: ES.guides(im)
            im.save(os.path.join(HERE, f'still{k}.jpg'), quality=85)
        return
    tmp = tempfile.mkdtemp(); parts = []
    for k, (fn, dur) in enumerate(SCENES):
        png, mp4 = os.path.join(tmp, f'{k}.png'), os.path.join(tmp, f'{k}.mp4')
        fn().save(png)
        vf = f'format=yuv420p,loop=-1:1,trim=duration={dur},fade=t=in:st=0:d=0.3,fade=t=out:st={dur - 0.3}:d=0.3'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', png, '-vf', vf, '-r', str(FPS),
                        '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', mp4], check=True)
        parts.append(mp4)
    lst = os.path.join(tmp, 'l.txt'); open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
    silent, wav = os.path.join(tmp, 's.mp4'), os.path.join(tmp, 'm.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', silent], check=True)
    total = sum(dur for _, dur in SCENES)
    subprocess.run([sys.executable, os.path.join(HERE, '..', 'music.py'), str(total), wav, 'playful-marimba'], check=True)
    name = '2027-degisenler-ORNEK.mp4' if SAMPLE else '2027-degisenler.mp4'
    out = os.path.join(HERE, name); part = out + '.part.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
                    '-c:a', 'aac', '-b:a', '160k', '-shortest', part], check=True)
    os.replace(part, out); shutil.rmtree(tmp)
    print(f'ok {name} {total:.1f}s, end screen from {ES.start_time(SCENES):.1f}s')

main()
