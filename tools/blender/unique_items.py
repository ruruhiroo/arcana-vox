# 特別な品(ユニーク)の模型。一品に一つずつ作る。build_items.py から同じ名前空間で読み込まれる(prim / mat / shape_prism などをそのまま使う)。
#   品の一覧は tools/blender/uniques.json (public/js/equipment.js から書き出したもの: uq, slot, el, motif, style)
#   模型の名前は item_gear_u_<uq>
# 見た目の決め方: 部位の形 × 属性の色と素材 × 紋(その品のきっかけ・効き目を表す浮き彫り) × 作りの違い(style 0〜2)
import json

U_SPEC = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'uniques.json'), encoding='utf-8'))
U_HEX = dict(EL_HEX, none=0xff7a4a)
U_DARK = dict(EL_DARK, none=0x3a2418)
# 属性ごとの地金と布
U_METAL = {'fire': (0xb8782e, 0.32), 'ice': (0xc8d2dc, 0.22), 'thunder': (0xd8b850, 0.25), 'wind': (0x8a9a6a, 0.38), 'holy': (0xe8dcb0, 0.2), 'void': (0x3a3444, 0.4), 'none': (0xc89a48, 0.3)}
U_CLOTH = {'fire': 0x8a2a18, 'ice': 0x9cc4dc, 'thunder': 0x4a3a8a, 'wind': 0x4a7a56, 'holy': 0xe4dcc4, 'void': 0x2a1c3a, 'none': 0x6a4426}
U_HOLE = lambda: mat('hole', 0x080604, rough=1)


def u_metal(el):
    c, ro = U_METAL[el]
    return mat('um_' + el, c, rough=ro, metal=1.0)


def u_glow(el):
    return mat('ug_' + el, U_HEX[el], rough=0.3, metal=0.5, emit=U_HEX[el], emit_str=1.8)


def u_cloth(el, k=0):
    c = U_CLOTH[el]
    if k:  # 作りの違いで少し色を振る
        r_, g_, b_ = (c >> 16) & 255, (c >> 8) & 255, c & 255
        f = (1.0, 0.72, 1.22)[k % 3]
        c = (min(255, int(r_ * f)) << 16) | (min(255, int(g_ * f)) << 8) | min(255, int(b_ * f))
    return mat('uc_%s_%d' % (el, k), c, rough=0.85)


def circ(r, n=20, cx=0.0, cz=0.0, a0=0.0, a1=None):
    a1 = TAU if a1 is None else a1
    m = n if a1 - a0 >= TAU - 1e-6 else n + 1
    return [(cx + r * math.cos(a0 + (a1 - a0) * k / n), cz + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(m)]


def heart_pts(s=1.0, cz=0.0):
    out = []
    for k in range(24):
        t = k / 24 * TAU
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        out.append((x * 0.0165 * s, cz + z * 0.0165 * s + 0.03 * s))
    return list(reversed(out))


def drop_pts(s=1.0):
    return [(0, 0.3 * s)] + [(0.17 * s * math.cos(a), -0.08 * s + 0.17 * s * math.sin(a)) for a in (math.radians(20 - 220 * k / 14) for k in range(15))]


def motif(kind, parent, y0, s=1.0, cx=0.0, cz=0.0, m=None, depth=0.03):
    """その品のきっかけ・効き目を表す紋を、浮き彫りで置く。面は -Y(手前)向き。大きさは半径およそ 0.3*s"""
    d = U_HOLE()
    P = lambda pts: [(cx + x * s, cz + z * s) for x, z in pts]
    sp = lambda name, pts, mm=None, dp=depth, bev=0.004, yy=0.0: shape_prism('mt_' + name, P(pts), dp, mm or m, parent, y0 - yy, bev)
    if kind == 'blast':
        sp('burst', star_pts(8, 0.32, 0.15))
        sp('core', circ(0.1), d, depth * 1.5)
    elif kind in ('hitheal', 'fullhp', 'hurt'):
        sp('heart', heart_pts(1.0))
        if kind == 'fullhp':
            sp('ring', arc_pts(0, 0.02, 0.36, 0.06, TAU - 0.06, 0.035, 28))
        if kind == 'hurt':
            sp('crack', [(-0.03, 0.2), (0.05, 0.07), (-0.04, 0.0), (0.04, -0.12), (-0.01, -0.24), (0.0, -0.1), (-0.09, 0.0), (0.0, 0.08)], d, depth * 1.5, 0)
    elif kind == 'mates':
        for sx in (-0.15, 0.15):
            shape_prism('mt_h', [(cx + (x * 0.55 + sx) * s, cz + z * 0.55 * s) for x, z in heart_pts(1.0)], depth, m, parent, y0, 0.004)
    elif kind == 'ally':
        for sx, h in ((-0.14, 0.0), (0.14, -0.04)):
            sp('head', circ(0.08, 14, sx, 0.16 + h))
            sp('body', [(sx - 0.1, -0.24), (sx + 0.1, -0.24), (sx + 0.07, 0.04 + h), (sx - 0.07, 0.04 + h)])
    elif kind == 'twin':
        for sx in (-0.15, 0.15):
            sp('dia', [(sx, 0.26), (sx + 0.12, 0), (sx, -0.26), (sx - 0.12, 0)])
    elif kind in ('guard', 'shield', 'hitshield'):
        sp('shield', [(-0.24, 0.27), (0.24, 0.27), (0.24, -0.02), (0.14, -0.2), (0, -0.32), (-0.14, -0.2), (-0.24, -0.02)])
        if kind == 'guard':
            sp('bar', rect_pts(0, 0.02, 0.06, 0.44), d, depth * 1.5, 0)
            sp('bar2', rect_pts(0, 0.1, 0.34, 0.06), d, depth * 1.5, 0)
        elif kind == 'hitshield':
            sp('star', [(x, z + 0.02) for x, z in star_pts(4, 0.16, 0.06)], d, depth * 1.5, 0)
        else:
            sp('boss', circ(0.09, 14, 0, 0.02), d, depth * 1.5, 0)
    elif kind == 'fullmp':
        sp('orb', circ(0.22, 24))
        sp('ring', arc_pts(0, 0, 0.33, 0.06, TAU - 0.06, 0.035, 28))
    elif kind == 'lowmp':
        sp('ring', arc_pts(0, 0.04, 0.26, 0.06, TAU - 0.06, 0.045, 28))
        sp('drip', [(x * 0.45, z * 0.45 - 0.2) for x, z in drop_pts()])
    elif kind == 'killmp':
        sp('drop', drop_pts())
        sp('shine', circ(0.045, 10, -0.06, -0.08), d, depth * 1.5, 0)
    elif kind == 'low':
        sp('drop', drop_pts())
        sp('crack', [(0.02, 0.22), (-0.05, 0.06), (0.04, -0.02), (-0.03, -0.2), (0.0, -0.04), (-0.08, 0.05)], d, depth * 1.5, 0)
    elif kind == 'haste':
        sp('wing', [(-0.3, -0.1), (-0.12, 0.26), (0.02, 0.3), (-0.02, 0.18), (0.16, 0.24), (0.1, 0.1), (0.28, 0.12), (0.18, -0.02), (0.32, -0.06), (0.1, -0.2), (-0.14, -0.22)])
    elif kind == 'run':
        for k in range(3):
            x = -0.2 + k * 0.2
            sp('chev', [(x - 0.1, 0.24), (x - 0.02, 0.24), (x + 0.12, 0), (x - 0.02, -0.24), (x - 0.1, -0.24), (x + 0.04, 0)])
    elif kind == 'kill':
        sp('skull', circ(0.24, 22, 0, 0.06))
        sp('jaw', rect_pts(0, -0.2, 0.26, 0.2))
        for sx in (-0.1, 0.1):
            sp('eye', circ(0.065, 12, sx, 0.06), d, depth * 1.6, 0)
        sp('nose', [(0, -0.02), (0.035, -0.1), (-0.035, -0.1)], d, depth * 1.6, 0)
        for sx in (-0.07, 0, 0.07):
            sp('tooth', rect_pts(sx, -0.25, 0.015, 0.1), d, depth * 1.6, 0)
    elif kind == 'dice':
        sp('die', rect_pts(0, 0, 0.48, 0.48), None, depth, 0.02)
        for x, z in ((-0.13, 0.13), (0.13, -0.13), (0, 0), (-0.13, -0.13), (0.13, 0.13)):
            sp('pip', circ(0.045, 10, x, z), d, depth * 1.6, 0)
    elif kind == 'strike':
        sp('bolt', [(0.07, 0.33), (-0.15, 0.0), (-0.02, 0.0), (-0.09, -0.33), (0.16, 0.05), (0.03, 0.05), (0.13, 0.33)])
    elif kind == 'blink':
        for i, (r, a0, a1) in enumerate(((0.3, 0.3, 4.6), (0.19, 3.4, 7.8), (0.08, 0.0, 5.4))):
            sp('sw%d' % i, arc_pts(0, 0, r, a0, a1, 0.055, 18))
    elif kind == 'cast':
        sp('wand', rect_pts(-0.06, -0.08, 0.06, 0.5, -0.7))
        sp('spark', [(x + 0.15, z + 0.17) for x, z in star_pts(4, 0.16, 0.05)])
    elif kind == 'mul':
        sp('gem', [(0, 0.3), (0.17, 0.08), (0.1, -0.26), (-0.1, -0.26), (-0.17, 0.08)])
        sp('facet', [(0, 0.18), (0.09, 0.06), (0, -0.14), (-0.09, 0.06)], d, depth * 1.5, 0)
        for sx in (-1, 1):
            sp('ray', rect_pts(sx * 0.27, 0.2, 0.03, 0.14, sx * -0.7))
    elif kind == 'regen':
        sp('v', rect_pts(0, 0, 0.14, 0.56))
        sp('h', rect_pts(0, 0, 0.56, 0.14))
    elif kind == 'jump':
        sp('arrow', [(0, 0.33), (0.2, 0.08), (0.07, 0.08), (0.07, -0.12), (-0.07, -0.12), (-0.07, 0.08), (-0.2, 0.08)])
        sp('base', arc_pts(0, -0.1, 0.24, math.pi + 0.5, TAU - 0.5, 0.05, 12))
    elif kind == 'hit':
        sp('ring', arc_pts(0, 0, 0.28, 0.06, TAU - 0.06, 0.05, 28))
        sp('dot', circ(0.09, 14))
        for a in range(4):
            sp('tick', rect_pts(0.3 * math.cos(a * math.pi / 2), 0.3 * math.sin(a * math.pi / 2), 0.14, 0.035, a * math.pi / 2))
    elif kind == 'costmul':
        sp('half', circ(0.3, 16, 0, 0, math.pi / 2, math.pi * 1.5))
        sp('rim', arc_pts(0, 0, 0.3, -math.pi / 2 + 0.05, math.pi / 2 - 0.05, 0.03, 16))
    elif kind == 'nextfree':
        sp('vane', [(0.0, 0.34), (0.13, 0.16), (0.14, -0.04), (0.06, -0.2), (0.0, -0.24), (-0.1, -0.14), (-0.14, 0.04), (-0.1, 0.2)])
        sp('shaft', rect_pts(0.0, -0.03, 0.022, 0.66, 0.0), d, depth * 1.5, 0)
    elif kind == 'near':
        sp('eye', [(-0.33, 0), (-0.17, 0.15), (0, 0.19), (0.17, 0.15), (0.33, 0), (0.17, -0.15), (0, -0.19), (-0.17, -0.15)])
        sp('iris', circ(0.11, 16), d, depth * 1.5, 0)
        sp('pupil', circ(0.045, 10), None, depth * 2.0, 0)
    elif kind == 'fan':
        for a in (-0.5, 0.0, 0.5):
            sp('prong', rect_pts(math.sin(a) * 0.17, -0.06 + math.cos(a) * 0.17, 0.05, 0.42, -a))
            sp('tip', [(math.sin(a) * 0.36 + x * math.cos(a) + z * math.sin(a), -0.06 + math.cos(a) * 0.36 - x * math.sin(a) + z * math.cos(a)) for x, z in ((-0.06, 0), (0, 0.11), (0.06, 0))])
        sp('grip', rect_pts(0, -0.24, 0.07, 0.16))
    elif kind == 'killheal':
        sp('leaf', [(0, 0.33), (0.15, 0.17), (0.18, 0.0), (0.1, -0.16), (0, -0.24), (-0.1, -0.16), (-0.18, 0.0), (-0.15, 0.17)])
        sp('vein', rect_pts(0, -0.02, 0.022, 0.64), d, depth * 1.5, 0)
    elif kind == 'still':
        sp('shaft', rect_pts(0, 0, 0.18, 0.4))
        sp('cap', rect_pts(0, 0.24, 0.36, 0.08))
        sp('foot', rect_pts(0, -0.24, 0.4, 0.09))
        for sx in (-0.045, 0.045):
            sp('flute', rect_pts(sx, 0, 0.025, 0.34), d, depth * 1.5, 0)
    elif kind == 'thorns':
        sp('spikes', star_pts(10, 0.34, 0.2))
        sp('hole', circ(0.12, 16), d, depth * 1.5, 0)
    elif kind == 'free':
        sp('ring', arc_pts(0, 0, 0.26, 0.06, TAU - 0.06, 0.07, 28))
        sp('star', star_pts(4, 0.12, 0.04))
    elif kind == 'idle':
        sp('top', [(-0.2, 0.3), (0.2, 0.3), (0.02, 0.0), (-0.02, 0.0)])
        sp('bot', [(-0.02, 0.0), (0.02, 0.0), (0.2, -0.3), (-0.2, -0.3)])
        sp('capt', rect_pts(0, 0.31, 0.5, 0.045))
        sp('capb', rect_pts(0, -0.31, 0.5, 0.045))
    elif kind == 'air':
        for x, z, r in ((-0.16, -0.02, 0.13), (0.0, 0.07, 0.17), (0.17, -0.01, 0.12)):
            sp('puff', circ(r, 16, x, z))
        sp('base', rect_pts(0, -0.09, 0.5, 0.1))
    elif kind == 'add':
        sp('blade', [(0, 0.34), (0.07, 0.02), (-0.07, 0.02)])
        sp('guard', rect_pts(0, -0.01, 0.3, 0.05))
        sp('hilt', rect_pts(0, -0.15, 0.05, 0.24))
        sp('pommel', circ(0.05, 10, 0, -0.29))
    else:
        sp('dot', circ(0.2, 20))


def u_medal(parent, x, y, z, rad, metal, el, kind, face=None):
    """紋を載せる円い台座(縁つき)。手前(-Y)向き"""
    prim('cyl', 'medal', metal, parent, loc=(x, y, z), rot=(math.pi / 2, 0, 0), scale=(rad, rad, 0.014), vertices=32)
    prim('torus', 'medal_rim', metal, parent, loc=(x, y - 0.012, z), rot=(math.pi / 2, 0, 0), major_radius=rad * 0.96, minor_radius=rad * 0.07, major_segments=32, minor_segments=6)
    prim('cyl', 'medal_in', face or mat('uface_' + el, U_DARK[el], rough=0.6), parent, loc=(x, y - 0.012, z), rot=(math.pi / 2, 0, 0), scale=(rad * 0.86, rad * 0.86, 0.004), vertices=32)
    motif(kind, parent, y - 0.016, rad * 2.2, x, z, u_glow(el), 0.02)


def u_bookmark(key, el, style, kind):
    m, g, c = u_metal(el), u_glow(el), u_cloth(el, style)
    if style == 2:  # 羽根の栞: 羽根の根元に紋の護符
        hexs = U_HEX[el]
        r = feather(key, 1.12, U_CLOTH[el], U_METAL[el][0], 0.6, hexs)
        prim('cyl', 'cap', m, r, loc=(0, 0, -0.52), scale=(0.024, 0.024, 0.06), vertices=10)
        charm_hook(r, -0.64, m)
        u_medal(r, 0, -0.012, -0.8, 0.14, m, el, kind)
        return r
    r = root(key)
    if style == 0:  # 布の栞: 帯と、上に下がる紋の護符
        ribbon_mesh('ribbon', c, r)
        for z in (0.4, 0.33):
            prim('cube', 'band', m, r, loc=(0.03, -0.012, z), scale=(0.14, 0.004, 0.012), smooth=False)
        charm_hook(r, 0.6, m)
        u_medal(r, 0, -0.012, 0.8, 0.17, m, el, kind)
        prim('ico', 'gem', g, r, loc=(0, -0.02, 0.995), scale=(0.035, 0.02, 0.035), subdivisions=1, smooth=False)
    else:  # 金属の栞: 透かしの板に紋を彫り、房を下げる
        shape_prism('plate', [(-0.13, 0.52), (0.13, 0.52), (0.13, -0.46), (0, -0.64), (-0.13, -0.46)], 0.016, m, r, 0.008, 0.006)
        for z in (-0.02, -0.2, -0.36):
            prim('cyl', 'hole', U_HOLE(), r, loc=(0, -0.006, z), rot=(math.pi / 2, 0, 0), scale=(0.028, 0.028, 0.012), vertices=12)
            prim('torus', 'filig', m, r, loc=(0, -0.012, z), rot=(math.pi / 2, 0, 0), major_radius=0.05, minor_radius=0.008, major_segments=18, minor_segments=4)
        motif(kind, r, -0.009, 0.36, 0, 0.3, g, 0.02)
        charm_hook(r, 0.58, m)
        tassel(r, 0.62, c)
    r.rotation_euler = (0.1, 0.55, 0.12)
    return r


def u_glove(key, el, style, kind):
    r = root(key)
    m, g = u_metal(el), u_glow(el)
    leather = u_cloth(el, style)
    palm = prim('cube', 'palm', leather, r, loc=(0, 0, 0), scale=(0.2, 0.07, 0.22), smooth=True)
    bevel(palm, 0.05, 3)
    for k, (x, L, a) in enumerate(((-0.135, 0.27, 0.05), (-0.045, 0.31, 0.0), (0.045, 0.29, -0.02), (0.135, 0.23, -0.06))):
        Lf = L * (0.55 if style == 2 else 1.0)  # style 2 は指先の無い手袋
        prim('cyl', 'finger', leather, r, loc=(x + math.sin(a) * Lf / 2, 0, 0.2 + Lf / 2), rot=(0, a, 0), scale=(0.042, 0.04, Lf / 2), vertices=12)
        tip = (x + math.sin(a) * Lf, 0, 0.2 + Lf * math.cos(a))
        if style == 2:
            prim('torus', 'fband', m, r, loc=tip, rot=(0, a, 0), major_radius=0.042, minor_radius=0.008, major_segments=14, minor_segments=5).scale = (1, 0.95, 1)
            prim('cyl', 'skin', mat('uskin', 0xd0a888, rough=0.7), r, loc=(tip[0] + math.sin(a) * 0.05, 0, tip[2] + 0.05), rot=(0, a, 0), scale=(0.036, 0.034, 0.06), vertices=10)
            prim('uv', 'skintip', MATS['uskin'], r, loc=(tip[0] + math.sin(a) * 0.11, 0, tip[2] + 0.11), scale=(0.036, 0.034, 0.04), segments=10, ring_count=6)
        else:
            prim('uv', 'tip', leather, r, loc=tip, scale=(0.042, 0.04, 0.045), segments=12, ring_count=8)
        if style == 1:  # 指に小札を重ねた籠手
            for j in range(3):
                pl = prim('cube', 'fplate', m, r, loc=(x + math.sin(a) * L * (0.2 + j * 0.3), -0.04, 0.2 + L * (0.2 + j * 0.3)), rot=(0, a, 0), scale=(0.046, 0.015, L * 0.13), smooth=False)
                bevel(pl, 0.008)
    prim('cyl', 'thumb', leather, r, loc=(0.25, 0, 0.0), rot=(0, -0.9, 0), scale=(0.045, 0.042, 0.11), vertices=12)
    prim('uv', 'thumbtip', leather, r, loc=(0.33, 0, 0.07), scale=(0.045, 0.042, 0.05), segments=12, ring_count=8)
    cf = lathe('cuff', [(0.2, -0.2), (0.24, -0.34), (0.29, -0.48), (0.28, -0.5)], m if style == 1 else leather, r, segs=28)
    cf.scale = (1, 0.42, 1)
    for z in (-0.22, -0.47):
        prim('torus', 'cufftrim', m, r, loc=(0, 0, z), major_radius=0.205 if z > -0.3 else 0.285, minor_radius=0.014, major_segments=28, minor_segments=5).scale = (1, 0.42, 1)
    if style == 0:
        prim('cube', 'strap', mat('strap', 0x4a2a14, rough=0.8), r, loc=(0, -0.08, -0.13), scale=(0.21, 0.01, 0.022), smooth=False)
        prim('cube', 'buckle', m, r, loc=(0.12, -0.092, -0.13), scale=(0.025, 0.006, 0.03), smooth=False)
    # 手の甲に、紋の円盤
    u_medal(r, 0, -0.078, 0.02, 0.15, m, el, kind)
    for sx in (-0.17, 0.17):
        prim('ico', 'gem', g, r, loc=(sx, -0.07, -0.33), scale=(0.028, 0.018, 0.028), subdivisions=1, smooth=False)
    r.rotation_euler = (0.1, 0.35, 0.2)
    return r


def u_cover(key, el, style, kind):
    m, g = u_metal(el), u_glow(el)
    r, yF = make_book(key, board=mat('ucv_%s_%d' % (el, style), U_DARK[el], rough=0.62), spine=u_cloth(el, 1), corner_mat=m,
                      strap=(mat('strap', 0x4a2a14, rough=0.8), m) if style % 2 == 0 else None)
    for z in (0.5, -0.5):
        prim('cube', 'rule', m, r, loc=(0.03, yF - 0.004, z), scale=(0.3, 0.004, 0.008), smooth=False)
    for x in (-0.27, 0.33):
        prim('cube', 'rulev', m, r, loc=(x, yF - 0.004, 0), scale=(0.008, 0.004, 0.5), smooth=False)
    u_medal(r, 0.03, yF - 0.008, 0.05, 0.25, m, el, kind)
    for z in (0.4, -0.32):
        prim('ico', 'gem', g, r, loc=(0.03, yF - 0.02, z), scale=(0.035, 0.02, 0.035), subdivisions=1, smooth=False)
    return r


def u_ring(key, el, style, kind):
    r = root(key)
    m, g = u_metal(el), u_glow(el)
    ring_band(r, m, minor=0.055)
    for sx in (-1, 1):  # 肩の飾り
        prim('uv', 'shoulder', m, r, loc=(sx * 0.2, 0, 0.3), scale=(0.07, 0.075, 0.06), segments=12, ring_count=8)
        prim('ico', 'sgem', g, r, loc=(sx * 0.27, -0.02, 0.24), scale=(0.028, 0.03, 0.028), subdivisions=1, smooth=False)
    # 印章の台に紋
    lathe('bezel', [(0.0, 0.36), (0.13, 0.36), (0.19, 0.42), (0.19, 0.46), (0.0, 0.46)], m, r, segs=24)
    prim('cyl', 'signet', m, r, loc=(0, -0.02, 0.62), rot=(math.pi / 2, 0, 0), scale=(0.23, 0.23, 0.05), vertices=32)
    u_medal(r, 0, -0.07, 0.62, 0.21, m, el, kind)
    r.rotation_euler = (0.35, 0, 0.3)
    return r


def u_cloak(key, el, style, kind):
    r = root(key)
    m, g = u_metal(el), u_glow(el)
    cm = u_cloth(el, style + 1)
    bm = bmesh.new()
    segs, rows = 44, 16
    rings = []
    span = TAU * 0.86
    for k in range(rows + 1):
        t = k / rows
        z = 0.55 - t * 1.15
        rad = 0.13 + t * 0.42
        ring = []
        for i in range(segs + 1):
            a = -span / 2 + i / segs * span + math.pi
            fold = 1 + 0.08 * t * math.sin(i * 1.3) + 0.045 * t * math.sin(i * 3.1)
            ring.append(bm.verts.new((rad * fold * math.sin(a), rad * fold * math.cos(a), z - 0.04 * t * math.sin(i * 0.9))))
        rings.append(ring)
    for a_, b_ in zip(rings, rings[1:]):
        for i in range(segs):
            bm.faces.new((a_[i], a_[i + 1], b_[i + 1], b_[i]))
    ob = new_obj('body', bm, cm, r)
    ob.modifiers.new('sol', 'SOLIDIFY').thickness = 0.02
    prim('uv', 'hood', cm, r, loc=(0, 0.06, 0.66), scale=(0.2, 0.2, 0.2), segments=24, ring_count=12)
    hem = lathe('hem', [(0.555, -0.6), (0.56, -0.66)], m, r, segs=44)
    prim('torus', 'collar', m, r, loc=(0, 0, 0.5), major_radius=0.15, minor_radius=0.022, major_segments=24, minor_segments=6)
    # 胸元の留め具に紋
    u_medal(r, 0, -0.17, 0.42, 0.14, m, el, kind)
    for sx in (-1, 1):
        prim('cyl', 'cord', m, r, loc=(sx * 0.1, -0.16, 0.45), rot=(0, sx * 1.2, 0), scale=(0.01, 0.01, 0.07), vertices=6)
        prim('ico', 'gem', g, r, loc=(sx * 0.2, -0.2, 0.3 - 0.3 * 0), scale=(0.03, 0.02, 0.03), subdivisions=1, smooth=False)
    r.rotation_euler = (0, 0, 0.45)
    return r


def u_necklace(key, el, style, kind):
    r = root(key)
    m, g = u_metal(el), u_glow(el)
    chain(r, m, 'chain' if style % 2 == 0 else 'cord')
    prim('torus', 'bail', m, r, loc=(0, 0, 0.0), rot=(math.pi / 2, 0, 0), major_radius=0.035, minor_radius=0.01, major_segments=14, minor_segments=5)
    u_medal(r, 0, -0.012, -0.22, 0.2, m, el, kind)
    for a in (-2.2, -1.57, -0.94):  # 下がる雫
        prim('ico', 'gem', g, r, loc=(0.24 * math.cos(a), -0.014, -0.22 + 0.24 * math.sin(a)), scale=(0.03, 0.02, 0.045), subdivisions=1, smooth=False)
    r.rotation_euler = (0.15, 0, 0.25)
    return r


U_FORM = {'bookmark': u_bookmark, 'gloves': u_glove, 'cover': u_cover, 'ring': u_ring, 'cloak': u_cloak, 'necklace': u_necklace}
U_ROOTS = [U_FORM[u['slot']]('gear_u_' + u['uq'], u['el'] or 'none', u['style'] % 3, u['motif']) for u in U_SPEC]
print('UNIQUES', len(U_ROOTS))
