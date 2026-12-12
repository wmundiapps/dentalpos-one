"""Gera todos os arquivos do mascote Cashbacksmart a partir de brand/mascote/mascote-original.png.
Uso: python3 brand/make-mascote.py   (precisa do Pillow)"""
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import os, sys
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/..'
src = Image.open(f'{ROOT}/brand/mascote/mascote-original.png').convert('RGB')
W = src.size[0]

# 1) Quadrado cheio: troca os cantos brancos arredondados pela cor do fundo (a Apple/Google aplicam a própria máscara)
mask = Image.new('L', (W, W), 0)
px = src.load()
seen = bytearray(W * W)
stack = [(0, 0), (W - 1, 0), (0, W - 1), (W - 1, W - 1)]
while stack:
    x, y = stack.pop()
    if x < 0 or y < 0 or x >= W or y >= W or seen[y * W + x]:
        continue
    r, g, b = px[x, y]
    if min(r, g, b) < 225:
        continue
    seen[y * W + x] = 1
    stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
mask.putdata([255 if v else 0 for v in seen])
mask = mask.filter(ImageFilter.MaxFilter(7))
full = src.copy()
fp, mp = full.load(), mask.load()
c = W / 2
for y in range(W):
    for x in range(W):
        if mp[x, y]:
            dx, dy = (c - x), (c - y)
            n = max(abs(dx), abs(dy)) or 1
            sx, sy = x, y
            for _ in range(400):
                sx += dx / n * 2
                sy += dy / n * 2
                ix, iy = int(sx), int(sy)
                if not mp[ix, iy]:
                    fp[x, y] = fp[ix, iy]
                    break
full.save(f'{ROOT}/brand/mascote/mascote-quadrado.png')

def sq(size):
    return full.resize((size, size), Image.LANCZOS)

def save(img, path, **kw):
    path = f'{ROOT}/{path}'
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, **kw)

# 2) Site (PWA, favicon, Apple)
save(sq(512), 'app/public/icon-512.png', optimize=True)
save(sq(192), 'app/public/icon-192.png', optimize=True)
save(sq(180), 'app/public/apple-touch-icon.png', optimize=True)
save(sq(32), 'app/public/favicon-32.png')
sq(256).save(f'{ROOT}/app/public/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
save(sq(640), 'app/public/mascote.png', optimize=True)

# 3) Imagem de compartilhamento (og.png 1200x628)
og = Image.new('RGB', (1200, 628), (7, 189, 142))
for y in range(628):
    t = y / 628
    ImageDraw.Draw(og).line([(0, y), (1200, y)], fill=(int(8 + 20 * t), int(196 - 40 * t), int(150 - 30 * t)))
m = sq(560)
rm = Image.new('L', (560, 560), 0)
ImageDraw.Draw(rm).rounded_rectangle([0, 0, 559, 559], radius=90, fill=255)
og.paste(m, (60, 34), rm)
d = ImageDraw.Draw(og)
bold = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 58)
reg = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 34)
d.text((650, 200), 'Cashbacksmart', font=bold, fill=(255, 255, 255))
d.text((654, 290), 'Cashback que volta', font=reg, fill=(255, 255, 255))
d.text((654, 335), 'para o seu bolso.', font=reg, fill=(255, 255, 255))
d.text((654, 420), 'cashbacksmart.com.br', font=reg, fill=(255, 235, 140))
save(og, 'app/public/og.png', optimize=True)

# 4) Apps (Capacitor): ícone, primeiro plano/fundo adaptativo e splash
save(sq(1024), 'mobile/assets/icon-only.png')
fg = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
inner = sq(680)
fg.paste(inner, (172, 172))
save(sq(1024), 'mobile/assets/icon-foreground.png')  # o recorte de 16,7% vem do XML adaptativo
bg = sq(1024).filter(ImageFilter.GaussianBlur(60))
save(bg, 'mobile/assets/icon-background.png')
for name, base in (('splash.png', (11, 196, 148)), ('splash-dark.png', (6, 120, 92))):
    s = Image.new('RGB', (2732, 2732), base)
    mm = sq(900)
    s.paste(mm, ((2732 - 900) // 2, (2732 - 900) // 2))
    save(s, f'mobile/assets/{name}')
save(sq(512), 'mobile/www/icon.png')
for n in (48, 72, 96, 128, 192, 256, 512):
    save(sq(n), f'mobile/icons/icon-{n}.webp', quality=92)

# 4b) Recursos nativos já gerados (Android: mipmaps e splash; iOS: ícone e splash)
import glob
res = f'{ROOT}/mobile/android/app/src/main/res'
for f in glob.glob(res + '/mipmap-*/ic_launcher*.png'):
    n = Image.open(f).size[0]
    base = os.path.basename(f)
    if base == 'ic_launcher_round.png':
        im = sq(n).convert('RGBA')
        mk = Image.new('L', (n, n), 0)
        ImageDraw.Draw(mk).ellipse([0, 0, n - 1, n - 1], fill=255)
        im.putalpha(mk)
        im.save(f)
    elif base == 'ic_launcher_background.png':
        bg.resize((n, n), Image.LANCZOS).save(f)
    else:
        sq(n).save(f)
for f in glob.glob(res + '/drawable*/splash.png'):
    w, h = Image.open(f).size
    base = (6, 120, 92) if 'night' in f else (11, 196, 148)
    s = Image.new('RGB', (w, h), base)
    k = int(min(w, h) * 0.5)
    s.paste(sq(k), ((w - k) // 2, (h - k) // 2))
    s.save(f)
ios = f'{ROOT}/mobile/ios/App/App/Assets.xcassets'
sq(1024).save(f'{ios}/AppIcon.appiconset/AppIcon-512@2x.png')
for f in glob.glob(ios + '/Splash.imageset/*.png'):
    w, h = Image.open(f).size
    base = (6, 120, 92) if 'dark' in f else (11, 196, 148)
    s = Image.new('RGB', (w, h), base)
    k = int(min(w, h) * 0.33)
    s.paste(sq(k), ((w - k) // 2, (h - k) // 2))
    s.save(f)
# fundo branco do ícone adaptativo vira verde-água (cor do mascote)
open(f'{res}/values/ic_launcher_background.xml', 'w').write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0BC494</color>\n</resources>\n')

# 5) Kit para outros sistemas (portfólio WMundi, redes sociais, parceiros)
for n in (128, 256, 512, 1024):
    save(sq(n), f'brand/mascote/kit/mascote-{n}.png')
print('ok')
