#!/usr/bin/env python3
"""Build VueTweak's icon family, wordmarks and launch illustrations."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / 'public/icons'
BRAND = ROOT / 'branding'
STORE = ROOT / 'docs/chrome-web-store/assets'
for folder in [ICONS, BRAND, STORE]:
    folder.mkdir(parents=True, exist_ok=True)

NIGHT, PANEL, LINE = '#101820', '#19242F', '#2C3A47'
MINT, GREEN, IRIS, WHITE, MUTED = '#62E4B7', '#36BB8B', '#A49AFF', '#F5F7F2', '#A7B7C5'
NAME = 'VueTweak'
TAGLINE = 'Inspect. Tweak. See it live.'
SUPPORT = ('Vue 2 & 3 in DEV and PROD.', 'Even in nested iframes.')
DESCRIPTOR = 'Vue Component Inspector & State Editor'

# The two rails meet at the base of a V. The thumb sits on the rising rail.
LEFT = [(10, 20), (30, 20), (60, 80), (40, 80)]
RIGHT = [(70, 20), (90, 20), (60, 80), (40, 80)]
THUMB = (69, 42)
RADII = [(16, NIGHT), (12, IRIS), (4, WHITE)]

def mark(size):
    # Store artwork has 16px transparent margins at 128. Use all 16px in the toolbar.
    scale = 8 if size < 64 else 4
    image = Image.new('RGBA', (size * scale, size * scale))
    draw = ImageDraw.Draw(image)
    pad = 0 if size == 16 else 1 if size == 32 else round(size / 8)
    offset = pad * scale
    span = size * scale - 2 * offset
    def pt(x, y):
        return tuple(round(offset + v * span / 100) for v in (x, y))
    draw.rounded_rectangle((*pt(0, 0), *pt(100, 100)), round(.23 * span), NIGHT)
    draw.polygon([pt(*p) for p in LEFT], GREEN)
    draw.polygon([pt(*p) for p in RIGHT], MINT)
    x, y = THUMB
    for r, color in ([(18, NIGHT), (13, IRIS)] if size == 16 else RADII):
        draw.ellipse((*pt(x-r, y-r), *pt(x+r, y+r)), color)
    image = image.resize((size, size), Image.Resampling.LANCZOS)
    if pad:
        inside = (pad, pad, size-pad, size-pad)
        tile = image.crop(inside)
        image = Image.new('RGBA', image.size)
        image.paste(tile, inside)
    return image

def symbol():
    parts = [f'<rect width="100" height="100" rx="23" fill="{NIGHT}"/>']
    for path, color in [(LEFT, GREEN), (RIGHT, MINT)]:
        points = ' '.join(f'{x},{y}' for x, y in path)
        parts.append(f'<polygon points="{points}" fill="{color}"/>')
    x, y = THUMB
    for r, color in RADII:
        parts.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>')
    return '<g transform="translate(16 16) scale(.96)">' + ''.join(parts) + '</g>'

def vector(color=None):
    width = 448 if color else 128
    label = (f'<text x="126" y="86" font-family="Arial,Helvetica,sans-serif" '
             f'font-size="66" font-weight="700" letter-spacing="-3" fill="{color}">{NAME}</text>') if color else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="128" '
            f'viewBox="0 0 {width} 128"><title>{NAME}</title>{symbol()}{label}</svg>\n')

for size in [16, 32, 48, 128, 256, 512]:
    mark(size).save(ICONS / f'{size}.png')
mark(512).save(BRAND / 'symbol.png')
(BRAND / 'symbol.svg').write_text(vector())
(ICONS / 'mark.svg').write_text(vector())
for suffix, color in [('dark', WHITE), ('light', NIGHT)]:
    (BRAND / f'wordmark-{suffix}.svg').write_text(vector(color))

def text(draw, x, y, label, size, color=WHITE, bold=False, mono=False):
    face = 'Arial Bold' if bold else 'Arial'
    path = '/System/Library/Fonts/Menlo.ttc' if mono else f'/System/Library/Fonts/Supplemental/{face}.ttf'
    draw.text((x, y), label, fill=color, font=ImageFont.truetype(path, size), anchor='lt')

def logo(image, x, y, size):
    icon = mark(round(size * 1.85))
    image.paste(icon, (x-round(.43*size), y-round(.55*size)), icon)
    text(ImageDraw.Draw(image), x+round(1.23*size), y, NAME, size, bold=True)

def poster(width, height):
    image = Image.new('RGB', (width, height), NIGHT)
    d = ImageDraw.Draw(image)
    for x in range(width//2, width, 26):
        for y in range(10, height, 26):
            d.ellipse((x, y, x+2, y+2), fill='#273641')
    x, y = width-604, height//2-213
    d.rounded_rectangle((x,y,x+464,y+348), 28, '#1B2439', IRIS, 3)
    for dx in [30, 51, 72]:
        d.ellipse((x+dx,y+29,x+dx+10,y+39), IRIS)
    text(d,x+351,y+23,'Vue 2',24,IRIS,True)
    d.line((x,y+68,x+464,y+68), '#444869', 2)
    text(d,x+28,y+102,'<Checkout>',23,WHITE,mono=True)
    x, y = x+62, y+159
    d.rounded_rectangle((x,y,x+454,y+270), 26, '#142D30', MINT, 4)
    text(d,x+28,y+26,'iframe',22,MINT,mono=True)
    text(d,x+344,y+26,'Vue 3',24,MINT,True)
    d.line((x,y+69,x+454,y+69), '#32514F', 2)
    text(d,x+28,y+98,'<CartItem>',23,WHITE,mono=True)
    text(d,x+29,y+186,'quantity',26,MUTED,mono=True)
    text(d,x+228,y+172,'2',54,WHITE,True)
    d.line((x+291,y+192,x+343,y+192),MINT,5)
    d.line((x+331,y+180,x+343,y+192,x+331,y+204),MINT,5)
    text(d,x+380,y+172,'7',54,MINT,True)
    left = 84 if height > 600 else 64
    size = 108 if height > 600 else 88
    top = height//2-171
    logo(image,left,top,size)
    text(d,left,top+size+38,TAGLINE,55 if height>600 else 46,WHITE,True)
    text(d,left,top+size+135,SUPPORT[0],45 if height>600 else 39,MINT,True)
    text(d,left,top+size+191,SUPPORT[1],45 if height>600 else 39,MINT,True)
    return image

cover = poster(1600,800)
cover.save(BRAND / 'cover.png')
poster(1400,560).save(STORE / 'promo-1400x560.png')
tile = Image.new('RGB', (880,560), NIGHT)
d = ImageDraw.Draw(tile)
for radius in (0, 1, 2):
    x, y = 96-radius*54, 139-radius*54
    d.rounded_rectangle((x,y,880-x,560-y), 55, outline='#243643', width=3)
logo(tile,143,242,99)
tile.resize((440,280), Image.Resampling.LANCZOS).save(STORE / 'promo-440x280.png')
board = Image.new('RGB',(1600,1080),PANEL)
board.paste(cover)
d = ImageDraw.Draw(board)
text(d,84,865,DESCRIPTOR,34,WHITE,True)
text(d,85,943,'Chrome toolbar',22,MUTED)
for x, size in [(300,16),(364,32),(442,48),(578,128)]:
    icon = mark(size)
    board.paste(icon, (x-size//2,956-size//2), icon)
for index, color in enumerate([NIGHT,GREEN,MINT,IRIS,WHITE]):
    x = 830+index*142
    d.rounded_rectangle((x,873,x+108,949),15,fill=color)
    text(d,x,974,color,20,MUTED,mono=True)
board.save(BRAND / 'brand-board.png')
tokens = {'brand': NAME, 'descriptor': DESCRIPTOR, 'tagline': TAGLINE, 'support': ' '.join(SUPPORT),
          'colors': dict(night=NIGHT,panel=PANEL,line=LINE,mint=MINT,green=GREEN,iris=IRIS,white=WHITE,muted=MUTED)}
(BRAND / 'tokens.json').write_text(json.dumps(tokens,indent=2)+'\n')
