"""Encodeur QR minimal (mode octet, version 4, correction Q), d'après la
spécification ISO 18004 et l'implémentation de référence de Nayuki.
Usage : python3 make_qr.py URL sortie_sans_extension couleur_hex"""
import sys, zlib, struct

URL, OUT, COLOR = sys.argv[1], sys.argv[2], sys.argv[3]
VER, SIZE = 4, 33
ECL_BITS = 3            # Q
EC_PER_BLOCK, NUM_BLOCKS, TOTAL_CW = 26, 2, 100
DATA_CW = TOTAL_CW - EC_PER_BLOCK * NUM_BLOCKS   # 48

data = URL.encode("utf-8")
assert len(data) <= 46, "URL trop longue pour la version 4-Q"

# --- Flux de bits ---
bits = []
def put(val, n):
    for i in reversed(range(n)):
        bits.append((val >> i) & 1)
put(0b0100, 4); put(len(data), 8)
for b in data: put(b, 8)
cap = DATA_CW * 8
put(0, min(4, cap - len(bits)))
put(0, (8 - len(bits) % 8) % 8)
pad = 0xEC
while len(bits) < cap:
    put(pad, 8); pad ^= 0xEC ^ 0x11
cw = [int("".join(map(str, bits[i:i+8])), 2) for i in range(0, cap, 8)]

# --- Reed-Solomon ---
def gmul(x, y):
    z = 0
    for i in reversed(range(8)):
        z = ((z << 1) ^ ((z >> 7) * 0x11D)) & 0xFF
        z ^= ((y >> i) & 1) * x
    return z
def divisor(deg):
    r = [0] * (deg - 1) + [1]; root = 1
    for _ in range(deg):
        for j in range(deg):
            r[j] = gmul(r[j], root)
            if j + 1 < deg: r[j] ^= r[j + 1]
        root = gmul(root, 2)
    return r
def remainder(d, div):
    r = [0] * len(div)
    for b in d:
        f = b ^ r.pop(0); r.append(0)
        for i, c in enumerate(div): r[i] ^= gmul(c, f)
    return r
div = divisor(EC_PER_BLOCK)
blen = DATA_CW // NUM_BLOCKS
blocks = [cw[i*blen:(i+1)*blen] for i in range(NUM_BLOCKS)]
ecs = [remainder(b, div) for b in blocks]
final = [b[i] for i in range(blen) for b in blocks] + [e[i] for i in range(EC_PER_BLOCK) for e in ecs]
assert len(final) == TOTAL_CW

# --- Matrice ---
M = [[False]*SIZE for _ in range(SIZE)]
F = [[False]*SIZE for _ in range(SIZE)]
def setf(x, y, v): M[y][x] = v; F[y][x] = True
for i in range(SIZE):
    setf(6, i, i % 2 == 0); setf(i, 6, i % 2 == 0)
for cx, cy in ((3, 3), (SIZE-4, 3), (3, SIZE-4)):
    for dy in range(-4, 5):
        for dx in range(-4, 5):
            x, y = cx+dx, cy+dy
            if 0 <= x < SIZE and 0 <= y < SIZE:
                setf(x, y, max(abs(dx), abs(dy)) not in (2, 4))
for dy in range(-2, 3):
    for dx in range(-2, 3):
        setf(26+dx, 26+dy, max(abs(dx), abs(dy)) != 1)

def draw_format(mask):
    d = ECL_BITS << 3 | mask; r = d
    for _ in range(10): r = (r << 1) ^ ((r >> 9) * 0x537)
    b = ((d << 10) | r) ^ 0x5412
    g = lambda i: (b >> i) & 1 == 1
    for i in range(6): setf(8, i, g(i))
    setf(8, 7, g(6)); setf(8, 8, g(7)); setf(7, 8, g(8))
    for i in range(9, 15): setf(14-i, 8, g(i))
    for i in range(8): setf(SIZE-1-i, 8, g(i))
    for i in range(8, 15): setf(8, SIZE-15+i, g(i))
    setf(8, SIZE-8, True)
draw_format(0)

i = 0; right = SIZE - 1
while right >= 1:
    if right == 6: right = 5
    for vert in range(SIZE):
        for j in range(2):
            x = right - j
            up = ((right + 1) & 2) == 0
            y = SIZE-1-vert if up else vert
            if not F[y][x] and i < len(final)*8:
                M[y][x] = (final[i >> 3] >> (7 - (i & 7))) & 1 == 1
                i += 1
    right -= 2

MASKS = [
    lambda x, y: (x+y) % 2 == 0, lambda x, y: y % 2 == 0, lambda x, y: x % 3 == 0,
    lambda x, y: (x+y) % 3 == 0, lambda x, y: (x//3 + y//2) % 2 == 0,
    lambda x, y: x*y % 2 + x*y % 3 == 0, lambda x, y: (x*y % 2 + x*y % 3) % 2 == 0,
    lambda x, y: ((x+y) % 2 + x*y % 3) % 2 == 0,
]
def apply(m):
    for y in range(SIZE):
        for x in range(SIZE):
            if not F[y][x] and MASKS[m](x, y): M[y][x] = not M[y][x]
def penalty():
    p = 0
    for grid in (M, [list(c) for c in zip(*M)]):
        for row in grid:
            run = 1
            for k in range(1, SIZE):
                if row[k] == row[k-1]:
                    run += 1
                else:
                    if run >= 5: p += run - 2
                    run = 1
            if run >= 5: p += run - 2
            s = "".join("1" if v else "0" for v in row)
            p += 40 * (s.count("10111010000") + s.count("00001011101"))
    for y in range(SIZE-1):
        for x in range(SIZE-1):
            if M[y][x] == M[y][x+1] == M[y+1][x] == M[y+1][x+1]: p += 3
    dark = sum(sum(r) for r in M)
    p += 10 * (abs(dark*20 - SIZE*SIZE*10) // (SIZE*SIZE))
    return p
best = None
for m in range(8):
    apply(m); draw_format(m)
    sc = penalty()
    if best is None or sc < best[0]: best = (sc, m)
    apply(m)
apply(best[1]); draw_format(best[1])

# --- Sorties : SVG (vectoriel, sans marge) et PNG de contrôle (marge 4) ---
d = "".join(f"M{x} {y}h1v1h-1z" for y in range(SIZE) for x in range(SIZE) if M[y][x])
open(OUT + ".svg", "w").write(
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {SIZE} {SIZE}" shape-rendering="crispEdges">'
    f'<path fill="#{COLOR}" d="{d}"/></svg>')
S, Q = 10, 4
W = (SIZE + 2*Q) * S
raw = b""
for py in range(W):
    raw += b"\x00"
    y = py // S - Q
    for px in range(W):
        x = px // S - Q
        on = 0 <= x < SIZE and 0 <= y < SIZE and M[y][x]
        raw += b"\x00" if on else b"\xff"
def chunk(t, c): return struct.pack(">I", len(c)) + t + c + struct.pack(">I", zlib.crc32(t + c) & 0xFFFFFFFF)
png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", W, W, 8, 0, 0, 0, 0)) \
    + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
open(OUT + "-controle.png", "wb").write(png)
print("ok, masque", best[1])
