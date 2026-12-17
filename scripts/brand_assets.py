#!/usr/bin/env python3
"""Rebuild VueSift's original vector identity and PNG assets. Dev-only: Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / 'public' / 'icons'
BRAND = ROOT / 'branding'
STORE = ROOT / 'docs' / 'chrome-web-store' / 'assets'
for folder in [ICONS, BRAND, STORE]:
    folder.mkdir(parents=True, exist_ok=True)
C = {'night':'#101820', 'panel':'#19242F', 'line':'#2C3A47', 'mint':'#62E4B7', 'iris':'#8D9BFF', 'white':'#F5F7F2', 'muted':'#A7B7C5'}
REG = '/System/Library/Fonts/Supplemental/Arial.ttf'
BOLD = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
MONO = '/System/Library/Fonts/Menlo.ttc'

def font(size, bold=False, mono=False):
    path = MONO if mono and Path(MONO).exists() else BOLD if bold else REG
    return ImageFont.truetype(path, round(size))

def rounded(draw, box, fill, radius=18, outline=None, width=1):
    draw.rounded_rectangle(tuple(round(v) for v in box), radius=round(radius), fill=fill, outline=outline, width=round(width))

def txt(draw, xy, content, size=20, color=None, bold=False, mono=False):
    draw.text(tuple(round(v) for v in xy), content, fill=color or C['white'], font=font(size,bold,mono), spacing=7)

def mark(size=512, surface=True, light=False):
    # Render vectors at 4x so every shipped toolbar size has clean edges.
    k = 4
    im = Image.new('RGBA', (size*k,size*k), (0,0,0,0)); d = ImageDraw.Draw(im)
    pad = .125*size*k; unit = .75*size*k/100
    def p(values):return tuple(pad+v*unit for v in values)
    if surface:rounded(d, p((0,0,100,100)), C['night'], 23*unit)
    if size <= 20:
        rounded(d,p((21,21,77,77)),None,11*unit,C['mint'],8*unit)
        d.ellipse(p((45,45,59,59)),fill=C['mint'])
    else:
        rounded(d,p((19,19,64,64)),None,9*unit,C['iris'],5.5*unit)
        rounded(d,p((36,36,81,81)),C['night'] if surface else (C['white'] if light else C['night']),9*unit,C['mint'],6*unit)
        d.ellipse(p((51,51,66,66)),fill=C['mint'])
    im = im.resize((size,size),Image.Resampling.LANCZOS)
    # Keep the store's declared transparent padding exact after antialiasing.
    margin = round(size * .125)
    alpha = im.getchannel('A')
    for box in [(0,0,size,margin),(0,size-margin,size,size),(0,0,margin,size),(size-margin,0,size,size)]:
        alpha.paste(0,box)
    im.putalpha(alpha)
    return im

svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><title>VueSift nested frame focus mark</title><g transform="translate(16 16) scale(.96)"><rect width="100" height="100" rx="23" fill="#101820"/><rect x="19" y="19" width="45" height="45" rx="9" fill="none" stroke="#8D9BFF" stroke-width="5.5"/><rect x="36" y="36" width="45" height="45" rx="9" fill="#101820" stroke="#62E4B7" stroke-width="6"/><circle cx="58.5" cy="58.5" r="7.5" fill="#62E4B7"/></g></svg>'''
(ICONS/'mark.svg').write_text(svg)
for size in [16,32,48,128,256,512]:mark(size).save(ICONS/f'{size}.png')
mark(512).save(BRAND/'symbol.png')
(BRAND/'symbol.svg').write_text(svg)
for suffix, fg in [('dark',C['white']),('light',C['night'])]:
    word = f'''<svg xmlns="http://www.w3.org/2000/svg" width="520" height="128" viewBox="0 0 520 128"><title>VueSift wordmark</title>{svg[svg.index('<g'):svg.rindex('</svg>')]}<text x="142" y="85" font-family="Arial,Helvetica,sans-serif" font-size="65" font-weight="700" letter-spacing="-2.7" fill="{fg}">VueSift</text></svg>'''
    (BRAND/f'wordmark-{suffix}.svg').write_text(word)

# This is an original promotional illustration of the UI, not an application screenshot.
def ui_panel(im, box):
    x,y,w,h=box; s=w/600; d=ImageDraw.Draw(im)
    def q(a,b,c,e):return(x+a*s,y+b*s,x+c*s,y+e*s)
    rounded(d,(x,y,x+w,y+h),C['panel'],22*s,C['line'],2*s)
    icon=mark(round(56*s));im.alpha_composite(icon,(round(x+14*s),round(y+9*s)))
    txt(d,(x+76*s,y+19*s),'VueSift',25*s,bold=True)
    txt(d,(x+76*s,y+47*s),'Vue State Inspector',12*s,C['muted'])
    rounded(d,q(460,23,574,54),C['line'],8*s)
    txt(d,(x+480*s,y+29*s),'Refresh',14*s)
    d.line(q(0,80,600,80),fill=C['line'],width=max(1,round(s)))
    d.line(q(226,80,226,h/s),fill=C['line'],width=max(1,round(s)))
    txt(d,(x+20*s,y+103*s),'COMPONENTS',12*s,C['muted'],bold=True)
    rounded(d,q(16,134,210,170),C['night'],7*s)
    txt(d,(x+27*s,y+144*s),'Search components...',12*s,C['muted'])
    txt(d,(x+20*s,y+195*s),'PAGE',11*s,C['muted'],bold=True)
    txt(d,(x+25*s,y+225*s),'AppShell',15*s)
    txt(d,(x+20*s,y+275*s),'IFRAME 1',11*s,C['iris'],bold=True)
    txt(d,(x+25*s,y+307*s),'Checkout',15*s)
    rounded(d,q(16,340,210,380),'#23473F',8*s)
    txt(d,(x+37*s,y+350*s),'OrderForm',15*s,C['mint'],bold=True)
    txt(d,(x+43*s,y+396*s),'SummaryCard',14*s,C['muted'])
    txt(d,(x+20*s,y+448*s),'IFRAME 2',11*s,C['iris'],bold=True)
    txt(d,(x+25*s,y+480*s),'LegacyWidget',14*s)
    txt(d,(x+250*s,y+104*s),'OrderForm',25*s,bold=True)
    txt(d,(x+250*s,y+140*s),'Vue 3  /  iframe 1',12*s,C['muted'],mono=True)
    for i,(key,value) in enumerate([('title','"Draft order"'),('expanded','true'),('items','[ { id: 1, qty: 2 } ]')]):
        yy=201+i*103
        txt(d,(x+250*s,y+yy*s),key,15*s,C['white'],mono=True)
        rounded(d,q(500,yy-4,578,yy+24),C['line'],6*s)
        txt(d,(x+518*s,y+(yy+1)*s),'Edit',12*s,C['mint'])
        txt(d,(x+250*s,y+(yy+35)*s),value,14*s,C['mint'],mono=True)
        d.line(q(250,yy+77,578,yy+77),fill=C['line'],width=max(1,round(s)))
    txt(d,(x+250*s,y+181*s),'PROPS',11*s,C['mint'],bold=True)
    txt(d,(x+250*s,y+(h/s-39)*s),'Illustrative UI',10*s,C['muted'])

def wordmark(im, xy, size=55, light=False):
    x,y=xy; icon=mark(round(size*1.45));im.alpha_composite(icon,(round(x),round(y-size*.12)))
    d=ImageDraw.Draw(im);txt(d,(x+size*1.5,y),'VueSift',size,C['night'] if light else C['white'],True)

# Wide store promotion: copy is short, product benefit is visible at a glance.
im=Image.new('RGBA',(1400,560),C['night']);d=ImageDraw.Draw(im)
for i in range(4):
    rounded(d,(850+i*40,-180+i*50,1450+i*40,420+i*50),None,100,C['line'],1)
wordmark(im,(57,45),42)
txt(d,(66,161),'Find the component.',57,bold=True)
txt(d,(66,224),'Inspect the state.',57,C['mint'],True)
txt(d,(68,325),'Vue 2 + Vue 3. Nested frames.',25,C['muted'])
for x,t,w in [(68,'Component tree',174),(254,'Edit props',125),(391,'Undo',85)]:
    rounded(d,(x,397,x+w,439),'#1D2E38',22)
    txt(d,(x+17,408),t,16,C['white'])
ui_panel(im,(830,47,500,485))
im.convert('RGB').save(STORE/'promo-1400x560.png')

im=Image.new('RGBA',(880,560),C['night']);d=ImageDraw.Draw(im)
wordmark(im,(34,32),45)
txt(d,(52,176),'Vue state,',66,bold=True)
txt(d,(52,247),'in focus.',66,C['mint'],True)
txt(d,(55,370),'Inspect components across frames.',26,C['muted'])
for i in range(3):
    rounded(d,(640+i*29,178+i*31,797+i*29,335+i*31),C['night'],25,C['iris'] if i==0 else C['mint'],7)
d.ellipse((732,273,751,292),fill=C['mint'])
im.resize((440,280),Image.Resampling.LANCZOS).convert('RGB').save(STORE/'promo-440x280.png')

# Presentation sheet designed for README/GitHub preview and review by the owner.
im=Image.new('RGBA',(1600,1080),C['night']);d=ImageDraw.Draw(im)
txt(d,(70,47),'VUESIFT  /  VISUAL IDENTITY',14,C['muted'],True)
wordmark(im,(52,105),81)
txt(d,(74,245),'Vue State Inspector',29,C['muted'])
txt(d,(70,338),'Find the component.',65,bold=True)
txt(d,(70,414),'Inspect the state.',65,C['mint'],True)
for x,t,w in [(74,'Vue 2 + Vue 3',163),(249,'Nested frames',168),(429,'Manual edits + undo',231)]:
    rounded(d,(x,536,x+w,578),'#21332F',21)
    txt(d,(x+17,547),t,17,C['mint'])
ui_panel(im,(907,54,620,578))
# Three identity tiles.
rounded(d,(70,677,520,1016),C['panel'],22)
txt(d,(99,705),'THE MARK',13,C['muted'],True)
im.alpha_composite(mark(168),(105,761))
for i,n in enumerate([16,32,48]):
    im.alpha_composite(mark(n),(302+i*63,829-n//2))
    txt(d,(300+i*63,883),str(n),13,C['muted'])
txt(d,(101,960),'Nested frames. One focal point.',18)
rounded(d,(545,677,1060,1016),C['white'],22)
wordmark(im,(572,718),58,True)
txt(d,(582,836),'Vue State Inspector',28,C['night'])
txt(d,(582,918),'Original mark · SVG + PNG',18,'#546875')
rounded(d,(1085,677,1530,1016),C['panel'],22)
txt(d,(1115,705),'COLOUR SYSTEM',13,C['muted'],True)
for i,(name,color) in enumerate([('Midnight',C['night']),('Mint',C['mint']),('Iris',C['iris']),('Warm white',C['white'])]):
    y=754+i*54
    rounded(d,(1114,y,1153,y+37),color,8,C['line'],1)
    txt(d,(1173,y+4),name,17,C['white'])
    txt(d,(1362,y+7),color.upper(),14,C['muted'],mono=True)
im.convert('RGB').save(BRAND/'brand-board.png')

(BRAND/'tokens.json').write_text(json.dumps({'brand':'VueSift','descriptor':'Vue State Inspector','tagline':'Find the component. Inspect the state.','colors':C},indent=2)+'\n')
(BRAND/'ASSETS.md').write_text('''# VueSift identity assets\n\nOriginal nested-frame focus mark. It is not the official Vue logo.\n\n- Editable source: `symbol.svg`, `wordmark-dark.svg`, `wordmark-light.svg`.\n- Runtime PNG icons: `../public/icons/{16,32,48,128,256,512}.png`. The 128 icon has a 96px square artwork area with 16px transparent padding.\n- Store promotions: `../docs/chrome-web-store/assets/promo-440x280.png`, `promo-1400x560.png`.\n- Preview: `brand-board.png`.\n- `tokens.json` contains the shared colour palette and naming.\n\nThe product UI on the board and marquee is an **illustration with synthetic data**, not an installed-extension screenshot. Obtain real screenshots before submitting a store listing. No search-volume chart, install count or competitor superiority claim is pictured.\n\nRegeneration: `python3 scripts/brand_assets.py`. This development-only script uses an existing Pillow installation and macOS Arial fonts; no extension runtime dependency is added.\n''')
for size in [16,32,48,128,256,512]:
    image=Image.open(ICONS/f'{size}.png'); assert image.size==(size,size) and image.mode=='RGBA'
    assert image.getpixel((0,0))[3]==0
for name,size in [('promo-440x280.png',(440,280)),('promo-1400x560.png',(1400,560))]:assert Image.open(STORE/name).size==size
print('VueSift assets generated: 6 PNG icon sizes, 3 SVG sources, 2 store promotions, brand board. Dimensions and alpha checked.')
