"""Turn raw generated art (art/raw) into game assets (src/assets). Run with the project venv:
   .venv/Scripts/python tools/process_art.py"""
import os, sys
from PIL import Image
import numpy as np

SS = 4                      # device pixels per world pixel
RAW, OUT = 'art/raw', 'src/assets'

def save(im, key, q=84):
    path = f'{OUT}/{key}.webp'; os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', quality=q, method=6); print(f'{key}: {im.size} {os.path.getsize(path)//1024} kB')

def bbox(im, thr=40):
    a = np.array(im)[..., 3]; ys, xs = np.where(a > thr)
    return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)

def layers(zone, n):
    for i in range(n):
        p = f'{RAW}/z{zone}_layer{i}.png'
        if not os.path.exists(p): continue
        im = Image.open(p).convert('RGBA'); h = 202 * SS
        if i > 0:
            # push background planes back into the night so the playfield and Tim read first
            a = np.array(im).astype(float); k = (0.5 if zone == 3 else 0.62) if i == 1 else 0.26
            tint = np.array([0.80, 0.78, 1.12]) if i == 1 else np.array([0.62, 0.6, 1.0])
            grey = a[..., :3].mean(axis=2, keepdims=True); mix = 0.72 if i == 1 else 0.45
            a[..., :3] = ((a[..., :3] * mix + grey * (1 - mix)) * k * tint).clip(0, 255)
            im = Image.fromarray(a.astype('uint8'), 'RGBA')
        save(im.resize((round(im.width * h / im.height), h), Image.LANCZOS), f'z{zone}/layer{i}', 82)

def cells(path, cols, rows):
    im = Image.open(path).convert('RGBA'); cw, ch = im.width / cols, im.height / rows
    return [im.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch))) for r in range(rows) for c in range(cols)]

def sprite(im, key, height_world, cell_world, anchor='bottom', scale=None):
    """Trim, scale to a world-pixel height, and centre on a square cell (feet on a fixed baseline)."""
    im = im.crop(bbox(im)); s = scale or (height_world * SS / im.height)
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    c = cell_world * SS; cell = Image.new('RGBA', (c, c))
    y = c - im.height - 2 * SS if anchor == 'bottom' else 0 if anchor == 'top' else (c - im.height) // 2
    cell.alpha_composite(im, ((c - im.width) // 2, max(0, y))); save(cell, key, 90); return s

def tim():
    ref = f'{RAW}/tim_ref.png'
    if not os.path.exists(ref): return
    r = Image.open(ref).convert('RGBA'); H = 21
    base = H * SS / r.crop(bbox(r)).height        # one scale for every pose so Tim never changes size
    sprite(r, 'tim/stand', H, 32, scale=base)
    for name, cols, rows in (('idle', 2, 2), ('run', 4, 2)):
        p = f'{RAW}/tim_{name}.png'
        if not os.path.exists(p): continue
        fr = cells(p, cols, rows)
        # frames in a sheet share one scale, set by the tallest frame matching the reference height
        tall = max(f.crop(bbox(f)).height for f in fr); s = H * SS / tall * (1.0 if name == 'idle' else 0.97)
        for i, f in enumerate(fr): sprite(f, f'tim/{name}_{i}', H, 32, scale=s)
    for name in ('jump', 'fall', 'dash', 'wall'):
        p = f'{RAW}/tim_{name}.png'
        if os.path.exists(p): sprite(Image.open(p).convert('RGBA'), f'tim/{name}', H, 32, scale=base * (0.92 if name == 'dash' else 1))

def kit(path, names, heights, cell=32):
    if not os.path.exists(path): return
    for im, name, h in zip(cells(path, 2, 2), names, heights):
        sprite(im, name, h, cell, anchor='bottom' if name.split('/')[-1] in ('check', 'spring', 'spikes') else 'center')

# per zone: fraction cropped off the top, then (where the decorative top band ends, how tall it should be)
GROUND = {1: (0.0, None), 2: (0.015, (0.23, 0.055)), 3: (0.115, None)}

def ground(zone):
    p = f'{RAW}/z{zone}_ground.png'
    if not os.path.exists(p): return
    im = Image.open(p).convert('RGB'); crop, band = GROUND[zone]
    im = im.crop((0, round(im.height * crop), im.width, im.height))
    if band:  # squeeze an over-tall cap (shag carpet) so it trims the top tile instead of filling it
        cut = round(im.height * band[0]); top = im.crop((0, 0, im.width, cut)).resize((512, round(512 * band[1])), Image.LANCZOS)
        body = im.crop((0, cut, im.width, im.height)).resize((512, 512 - top.height), Image.LANCZOS)
        im = Image.new('RGB', (512, 512)); im.paste(top, (0, 0)); im.paste(body, (0, top.height))
    save(im.resize((512, 512), Image.LANCZOS), f'z{zone}/ground', 86)

def keyart():
    for n in ('title', 'scene1', 'scene2', 'scene3', 'scene4', 'ending', 'map'):
        p = f'{RAW}/key_{n}.png'
        if os.path.exists(p):
            im = Image.open(p).convert('RGB'); save(im.resize((1440, round(im.height * 1440 / im.width)), Image.LANCZOS), f'key/{n}', 80)

def wide_sprite(im, key, width_world, cell_w, cell_h, top=0, crop_top=0.0):
    """Trim and scale to a world-pixel width; the art's top edge sits `top` world px below the cell's top."""
    im = im.crop(bbox(im)); im = im.crop((0, round(im.height * crop_top), im.width, im.height)); im = im.crop(bbox(im)); s = width_world * SS / im.width
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    cell = Image.new('RGBA', (cell_w * SS, cell_h * SS)); cell.alpha_composite(im.crop((0, 0, min(im.width, cell.width), min(im.height, cell.height - top * SS))), ((cell.width - min(im.width, cell.width)) // 2, top * SS)); save(cell, key, 90)

CRUMBLE_CROP = {1: 0.36}   # zone 1's film strip has a flame above it; keep just the strip

def kit2(zone):
    p = f'{RAW}/z{zone}_kit2.png'
    if not os.path.exists(p): return
    door, mover, crumble, laser = cells(p, 2, 2)
    sprite(door, f'z{zone}/exit', 36, 48)
    wide_sprite(mover, f'z{zone}/mover', 50, 64, 32)
    wide_sprite(crumble, f'z{zone}/crumble', 48, 48, 16, crop_top=CRUMBLE_CROP.get(zone, 0))
    sprite(laser, f'z{zone}/laser', 22, 32, anchor='top')

tim(); keyart()
kit(f'{RAW}/muse_kit.png', ['muse/drone', 'muse/seeker', 'muse/spikes', 'muse/node'], [17, 16, 12, 24])
if os.path.exists(f'{RAW}/fx_refill.png'): sprite(Image.open(f'{RAW}/fx_refill.png').convert('RGBA'), 'fx/refill', 15, 32, anchor='center')
for z in (1, 2, 3):
    layers(z, 3); ground(z); kit2(z)
    kit(f'{RAW}/z{z}_kit.png', [f'z{z}/key', f'z{z}/spark', f'z{z}/check', f'z{z}/spring'], [18, 11, 28, 14])
