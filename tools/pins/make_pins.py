from PIL import Image, ImageDraw, ImageFont
import json, os

NAVY = (15, 42, 74)
GOLD = (212, 167, 44)
CREAM = (248, 244, 235)
WHITE = (255, 255, 255)
SOFT = (196, 210, 228)

HEAD = '/usr/share/fonts/truetype/google-fonts/ofl/archivoblack/ArchivoBlack-Regular.ttf'
BOLD = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
SEMI = '/usr/share/fonts/opentype/inter/Inter-SemiBold.otf'
REG = '/usr/share/fonts/opentype/inter/Inter-Regular.otf'
import sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LOGO = os.path.join(ROOT, 'breezy-logo.png')

W, H = 1000, 1500
PAD = 80


def wrap(draw, text, font, maxw):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=font) <= maxw:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def fit_head(draw, text, maxw, maxh):
    for size in range(104, 56, -4):
        f = ImageFont.truetype(HEAD, size)
        lines = wrap(draw, text, f, maxw)
        lh = int(size * 1.12)
        if lh * len(lines) <= maxh:
            return f, lines, lh
    return f, lines, lh


def render(p, out):
    im = Image.new('RGB', (W, H), CREAM)
    d = ImageDraw.Draw(im)
    top_h = 860
    d.rectangle([0, 0, W, top_h], fill=NAVY)
    # gold accent bar
    d.rectangle([PAD, 120, PAD + 90, 132], fill=GOLD)
    kf = ImageFont.truetype(BOLD, 34)
    d.text((PAD, 150), p['kicker'], font=kf, fill=GOLD)
    hf, lines, lh = fit_head(d, p['headline'], W - 2 * PAD, 470)
    y = 220
    for ln in lines:
        d.text((PAD, y), ln, font=hf, fill=WHITE)
        y += lh
    sf = ImageFont.truetype(REG, 36)
    y += 24
    for ln in wrap(d, p['sub'], sf, W - 2 * PAD):
        if y > top_h - 70:
            break
        d.text((PAD, y), ln, font=sf, fill=SOFT)
        y += 50
    # checklist
    bf = ImageFont.truetype(SEMI, 38)
    y = top_h + 60
    for b in p['bullets'][:4]:
        cx, cy = PAD + 22, y + 24
        d.ellipse([cx - 22, cy - 22, cx + 22, cy + 22], fill=GOLD)
        d.line([(cx - 10, cy + 1), (cx - 3, cy + 9), (cx + 11, cy - 8)], fill=NAVY, width=6)
        ly = y
        for ln in wrap(d, b, bf, W - 2 * PAD - 70):
            d.text((PAD + 70, ly), ln, font=bf, fill=NAVY)
            ly += 48
        y = ly + 22
    # footer
    lg = Image.open(LOGO).convert('RGBA')
    lw = 330
    lg = lg.resize((lw, int(lg.height * lw / lg.width)), Image.LANCZOS)
    fy = H - 150
    d.line([(PAD, fy - 30), (W - PAD, fy - 30)], fill=(222, 214, 196), width=2)
    im.paste(lg, (PAD - 10, fy - 5), lg)
    uf = ImageFont.truetype(BOLD, 30)
    tag = 'Free · No sign-up'
    d.text((W - PAD - d.textlength(tag, font=uf), fy + 22), tag, font=uf, fill=NAVY)
    im.save(out, quality=92)


if __name__ == '__main__':
    # usage: python3 tools/pins/make_pins.py new-pins.json OUT_DIR
    # each pin: {slug, kicker, headline, sub, bullets[4], ...}; writes OUT_DIR/<slug>.jpg (1000x1500)
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    pins = json.load(open(src))
    for p in pins:
        render(p, os.path.join(out, p['slug'] + '.jpg'))
    print(len(pins), 'pins written to', out)
