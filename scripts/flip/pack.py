#!/usr/bin/env python3
"""구운 PNG 묶음 → 넘김 그림 파일(.flip).
python3 scripts/flip/pack.py <png 폴더> <나갈 .flip> <폭> [두 칸에 한 장 쓸 프레임 구간 a-b,c-d]
꼴: 'FLP1' · u16 그림 수 · u16 프레임 수 · u8[프레임] 그림 번호 · u32[그림] 바이트 · webp 줄줄이
색을 32개 안쪽으로 묶은 무손실 webp다(먹 그림은 색이 몇 개뿐이라 손실 방식보다 작고 선이 안 번진다)."""
import glob, io, struct, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

INK, PAPER, G1, G2, G3 = (26, 26, 32), (246, 239, 224), (213, 206, 189), (141, 136, 122), (67, 66, 70)
PT = {'lasttrain': (255, 210, 0), 'mixer': (194, 24, 91), 'safe': (47, 140, 93), 'chain': (211, 154, 98), 'swallow': (51, 70, 184)}

def palette(name):
    pt = PT[name]
    mid = lambda a, b, t: tuple(round(x + (y - x) * t) for x, y in zip(a, b))
    mul = lambda c, k: tuple(round(x * k) for x in c)
    tones = [PAPER, G1, mid(G1, G2, 0.5), G2, G3, INK]  # core.js ramp · tint와 같은 톤
    tints = [mid(pt, PAPER, 0.4), pt, mul(pt, 0.72), mul(pt, 0.45)]
    cols = [(c, 255) for c in tones + tints]
    cols += [(mid(INK, c, t), 255) for c in (PAPER, G1, pt) for t in (0.33, 0.67)] + [(mid(PAPER, pt, 0.75), 255)]
    cols += [(c, a) for c in (INK, G2, pt) for a in (85, 170)] + [((0, 0, 0), 0)]
    return np.array([(*c, a) for c, a in cols], float)

def encode(path, w, pal):
    im = np.array(Image.open(path).convert('RGBA')).astype(np.float32)
    im[..., :3] *= im[..., 3:] / 255  # 미리 곱해 줄인다
    h = w * im.shape[0] // im.shape[1]
    ch = [np.array(Image.fromarray(im[..., k]).resize((w, h), Image.BOX if im.shape[1] % w == 0 else Image.LANCZOS)) for k in range(4)]
    px = np.clip(np.stack(ch, -1), 0, 255)
    pm = pal.copy(); pm[:, :3] *= pm[:, 3:] / 255
    flat = px.reshape(-1, 4); key = (flat / 4).astype(np.uint32) @ np.array([1 << 18, 1 << 12, 1 << 6, 1], np.uint32)
    u, inv = np.unique(key, return_inverse=True)
    q = np.stack([(u >> 18) & 63, (u >> 12) & 63, (u >> 6) & 63, u & 63], -1) * 4.0 + 2
    q[q[:, 3] < 4] = 0
    d = ((q[:, None] - pm[None]) ** 2 * np.array([1, 1, 1, 1.4])).sum(-1)
    idx = d.argmin(1)[inv].reshape(h, w)
    b = io.BytesIO(); Image.fromarray(pal[idx].astype(np.uint8), 'RGBA').save(b, 'WEBP', lossless=True, quality=90, method=5, exact=False)
    return b.getvalue()

def main():
    src, out, w = sys.argv[1], sys.argv[2], int(sys.argv[3]); name = out.split('/')[-1].split('-')[0]
    fs = sorted(glob.glob(src + '/*.png')); n = len(fs); keep = list(range(n))
    for r in (sys.argv[4].split(',') if len(sys.argv) > 4 else []):
        a, b = map(int, r.split('-')); keep = [k for k in keep if not (a <= k <= b and (k - a) % 2)]
    seq = [max(i for i, k in enumerate(keep) if k <= f) for f in range(n)]; pal = palette(name)
    with ThreadPoolExecutor(4) as ex: blobs = list(ex.map(lambda k: encode(fs[k], w, pal), keep))
    with open(out, 'wb') as o:
        o.write(b'FLP1' + struct.pack('<HH', len(blobs), n) + bytes(seq) + b''.join(struct.pack('<I', len(b)) for b in blobs) + b''.join(blobs))
    print(f'{out}: 그림 {len(blobs)} · 프레임 {n} · {sum(map(len, blobs)) / 1024:.0f}KB')

main()
