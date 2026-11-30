#!/usr/bin/env python3
"""Generates all Art Deco assets per building evolution level (levels 1..5):
   - lobby_lvl1..5.png (320x360)  : ground-floor lobby & Concierge Lodge evolution
   - facade_lvl1..5.png (512x512) : stone/marble/brass architectural facade texture
   - crown_lvl1..5.png (512x128)  : transparent rooftop Art Deco pediment / spire crown
   - badge_lvl1..5.png (128x128)  : Art Deco enamel rank medallion per level
   Also updates lobby_ground.png (level 3 baseline) & facade.png (level 3).
"""
from artdeco_common import deco_star, octagon_points, render_svg, sunburst_rays, svg_doc


# ==================== 1. LOBBY BY EVOLUTION LEVEL (1..5) ====================

def build_lobby_level(lvl: int) -> str:
    """320x360 ground-floor entrance & LOGE evolving dramatically from lvl 1 (Insalubre) to lvl 5 (Prestigieux)."""
    pal = {
        1: dict(wall_t='#25302e', wall_b='#161e1d', door='#223330', door_in='#172422',
                brass='#8a764d', brass_hi='#a89366', wood_t='#4f3828', wood_b='#2d1e14',
                glass='#9c8a5e', floor_a='#252928', floor_b='#8f8878', trim='#786846', frieze=False),
        2: dict(wall_t='#1d3b37', wall_b='#112623', door='#1c423b', door_in='#112c27',
                brass='#b5944a', brass_hi='#d1b062', wood_t='#634029', wood_b='#3a2416',
                glass='#dec078', floor_a='#1d2726', floor_b='#c4b79c', trim='#b5944a', frieze=False),
        3: dict(wall_t='#16453e', wall_b='#0b2622', door='#13453d', door_in='#0c2b26',
                brass='#cfa54a', brass_hi='#ebd083', wood_t='#73492c', wood_b='#422717',
                glass='#f5d684', floor_a='#141f1f', floor_b='#e5d4b0', trim='#d4ad52', frieze=True),
        4: dict(wall_t='#134c43', wall_b='#092420', door='#125247', door_in='#0a302a',
                brass='#e2be68', brass_hi='#f7e4a4', wood_t='#7a4424', wood_b='#472312',
                glass='#ffe496', floor_a='#101a1a', floor_b='#f0e2c2', trim='#e6c36c', frieze=True),
        5: dict(wall_t='#0e3832', wall_b='#061a18', door='#0e4a40', door_in='#072621',
                brass='#f0d07a', brass_hi='#fff2c2', wood_t='#6e2b1d', wood_b='#3b140c',
                glass='#fff0b5', floor_a='#0b1313', floor_b='#faf0d7', trim='#f2d582', frieze=True),
    }[lvl]

    extra = f'''
    <linearGradient id="lwG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{pal['wall_t']}"/><stop offset="100%" stop-color="{pal['wall_b']}"/>
    </linearGradient>
    <linearGradient id="lbW" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{pal['wood_t']}"/><stop offset="100%" stop-color="{pal['wood_b']}"/>
    </linearGradient>
    '''
    p = ['<rect width="320" height="360" fill="url(#lwG)"/>']

    # Upper architectural frieze (grows richer from lvl 1 to lvl 5)
    p.append(f'<rect x="0" y="0" width="320" height="34" fill="#081716" fill-opacity="{0.55 if lvl==1 else 0.92}"/>')
    p.append(f'<rect x="0" y="32" width="320" height="3.5" fill="{pal["trim"]}"/>')
    if pal['frieze']:
        for x in range(20, 320, 36):
            p.append(f'<polygon points="{x},8 {x+10},17 {x},26 {x-10},17" fill="none" stroke="{pal["brass_hi"]}" stroke-width="1.5" stroke-opacity="{0.65 if lvl==3 else 0.92}"/>')
            if lvl >= 5:
                p.append(f'<polygon points="{x},13 {x+4},17 {x},21 {x-4},17" fill="{pal["brass_hi"]}"/>')

    # Level 1 insalubre weathering: subtle cracks, damp stain & cobweb accent
    if lvl == 1:
        p.append('<path d="M12,42 Q60,55 48,78 Q22,68 12,88 Z" fill="#0d1211" fill-opacity="0.42"/>')
        p.append('<polyline points="172,46 184,62 178,78 192,92" fill="none" stroke="#0d1211" stroke-width="1.8" stroke-opacity="0.7"/>')
        p.append('<polyline points="292,50 284,70 295,86" fill="none" stroke="#0d1211" stroke-width="1.5" stroke-opacity="0.6"/>')
        # Subtle cobweb in top-right corner
        p.append('<path d="M278,36 Q296,52 320,66 M294,36 Q306,46 320,52 M320,36 L284,56" fill="none" stroke="#c8c2b4" stroke-opacity="0.32" stroke-width="1"/>')

    # Floor (plain stone lvl 1 -> checkered marble lvl 3-4 -> inlaid marble + crimson velvet runner lvl 5)
    p.append(f'<rect x="0" y="318" width="320" height="42" fill="{pal["floor_b"]}"/>')
    if lvl >= 2:
        for i in range(10):
            c = pal['floor_a'] if i % 2 == 0 else pal['floor_b']
            p.append(f'<polygon points="{i*32},318 {(i+1)*32},318 {(i+1)*36-18},360 {i*36-18},360" fill="{c}"/>')
    else:
        p.append('<rect x="0" y="318" width="320" height="42" fill="#4f524c"/>')
        p.append('<ellipse cx="95" cy="340" rx="44" ry="8" fill="#2b2d28" fill-opacity="0.55"/>')
    if lvl >= 4:
        # Crimson velvet red carpet runner exiting the grand entrance
        p.append('<polygon points="48,318 124,318 136,360 36,360" fill="#8f1c28" stroke="#e5c16a" stroke-width="2"/>')
        if lvl == 5:
            p.append('<polygon points="56,318 116,318 126,360 46,360" fill="none" stroke="#f7e4a4" stroke-width="1.2"/>')
    p.append(f'<rect x="0" y="316" width="320" height="3.5" fill="{pal["trim"]}"/>')

    # LEFT: Entrance Double Doors (evolving from weathered dull iron to grand palace gilded grille)
    p.append(f'<rect x="14" y="48" width="144" height="270" fill="#091514" stroke="{pal["brass"]}" stroke-width="{2.5 if lvl<=2 else 4}"/>')
    p.append(f'<rect x="20" y="54" width="132" height="264" fill="{pal["door"]}" stroke="{pal["brass_hi"]}" stroke-width="1.4"/>')
    # Fanlight transom
    p.append(f'<rect x="26" y="60" width="120" height="36" fill="{pal["glass"]}" stroke="{pal["brass"]}" stroke-width="1.8"/>')
    if lvl == 1:
        # Cracked glass transom pane
        p.append('<polyline points="42,60 56,78 48,96 M56,78 72,72" fill="none" stroke="#1c1914" stroke-width="1.6"/>')
    else:
        # Sunburst Art Deco ironwork in transom
        p.append('<line x1="86" y1="96" x2="86" y2="60" stroke="#162926" stroke-width="2.4"/>')
        p.append('<line x1="86" y1="96" x2="46" y2="60" stroke="#162926" stroke-width="2"/>')
        p.append('<line x1="86" y1="96" x2="126" y2="60" stroke="#162926" stroke-width="2"/>')
        p.append('<path d="M58,96 A28,28 0 0,1 114,96" fill="none" stroke="#162926" stroke-width="2.4"/>')
        if lvl >= 4:
            p.append(f'<path d="M48,96 A38,32 0 0,1 124,96" fill="none" stroke="{pal["brass_hi"]}" stroke-width="1.6"/>')

    # Door leaves
    p.append(f'<rect x="26" y="102" width="58" height="214" fill="{pal["door"]}" stroke="{pal["brass"]}" stroke-width="2"/>')
    p.append(f'<rect x="88" y="102" width="58" height="214" fill="{pal["door"]}" stroke="{pal["brass"]}" stroke-width="2"/>')
    p.append(f'<rect x="34" y="112" width="42" height="122" fill="{pal["door_in"]}" stroke="{pal["brass"]}" stroke-width="1.6"/>')
    p.append(f'<rect x="96" y="112" width="42" height="122" fill="{pal["door_in"]}" stroke="{pal["brass"]}" stroke-width="1.6"/>')

    if lvl >= 3:
        # Chevron gilded grilles (signature Art Deco doors)
        for lx in (34, 96):
            mx = lx + 21
            for cy in (146, 174, 202):
                p.append(f'<polyline points="{lx},{cy} {mx},{cy-22} {lx+42},{cy}" fill="none" stroke="{pal["brass_hi"]}" stroke-width="{1.6 if lvl==3 else 2.2}"/>')
            p.append(f'<line x1="{mx}" y1="112" x2="{mx}" y2="234" stroke="{pal["brass_hi"]}" stroke-width="1.4"/>')
    elif lvl == 2:
        for lx in (34, 96):
            p.append(f'<line x1="{lx+21}" y1="112" x2="{lx+21}" y2="234" stroke="{pal["brass"]}" stroke-width="1.5"/>')
            p.append(f'<line x1="{lx}" y1="173" x2="{lx+42}" y2="173" stroke="{pal["brass"]}" stroke-width="1.5"/>')

    # Lower panels & pulls
    p.append(f'<rect x="34" y="244" width="42" height="62" fill="{pal["door_in"]}" stroke="{pal["brass"]}" stroke-width="1.5"/>')
    p.append(f'<rect x="96" y="244" width="42" height="62" fill="{pal["door_in"]}" stroke="{pal["brass"]}" stroke-width="1.5"/>')
    if lvl >= 3:
        p.append(f'<polygon points="55,254 66,275 55,296 44,275" fill="none" stroke="{pal["brass_hi"]}" stroke-width="1.5"/>')
        p.append(f'<polygon points="117,254 128,275 117,296 106,275" fill="none" stroke="{pal["brass_hi"]}" stroke-width="1.5"/>')
    p.append(f'<rect x="77" y="186" width="5" height="44" rx="2" fill="{pal["brass_hi"]}" stroke="#2e2009" stroke-width="1"/>')
    p.append(f'<rect x="90" y="186" width="5" height="44" rx="2" fill="{pal["brass_hi"]}" stroke="#2e2009" stroke-width="1"/>')

    # Level 5 prestige gilded pediment above doors
    if lvl == 5:
        p.append('<polygon points="48,48 86,34 124,48" fill="url(#brassH)" stroke="#3a260a" stroke-width="1.5"/>')
        p.append(deco_star(86, 42, 6, '#fff7d4', 0.96))

    # RIGHT: Concierge Lodge Booth ('LOGE') evolving with level
    p.append(f'<rect x="168" y="88" width="140" height="12" fill="{pal["brass"]}" stroke="#2b1b0a" stroke-width="1.5"/>')
    p.append('<rect x="174" y="100" width="128" height="218" fill="url(#lbW)" stroke="#1e1108" stroke-width="2.4"/>')
    if lvl >= 3:
        p.append(f'<rect x="180" y="106" width="116" height="206" fill="none" stroke="{pal["brass"]}" stroke-width="1.4" stroke-opacity="0.75"/>')
    p.append(f'<rect x="188" y="118" width="60" height="84" fill="{pal["glass"]}" stroke="{pal["brass_hi"]}" stroke-width="2.2"/>')
    if lvl >= 2:
        p.append(f'<circle cx="218" cy="158" r="{44 + lvl*4}" fill="url(#lampGlow)" opacity="{0.35 + lvl*0.13:.2f}"/>')
    # Key board visible inside lodge
    p.append('<rect x="196" y="128" width="44" height="40" fill="#52331b" fill-opacity="0.32" stroke="#7d5320" stroke-width="1"/>')
    p.append('<line x1="202" y1="140" x2="234" y2="140" stroke="#7d5320" stroke-width="1.4"/>')
    p.append('<line x1="202" y1="154" x2="234" y2="154" stroke="#7d5320" stroke-width="1.4"/>')
    p.append(f'<rect x="184" y="200" width="68" height="7" fill="{pal["brass_hi"]}" stroke="#33200a" stroke-width="1.2"/>')
    p.append(f'<rect x="254" y="118" width="38" height="196" fill="{pal["wood_b"]}" stroke="{pal["brass"]}" stroke-width="1.6"/>')
    p.append(f'<rect x="260" y="128" width="26" height="78" fill="{pal["wood_t"]}" fill-opacity="0.45" stroke="{pal["brass"]}" stroke-width="1.1"/>')
    p.append(f'<rect x="260" y="216" width="26" height="86" fill="{pal["wood_t"]}" fill-opacity="0.45" stroke="{pal["brass"]}" stroke-width="1.1"/>')
    p.append(f'<circle cx="261" cy="210" r="3.5" fill="{pal["brass_hi"]}" stroke="#261708" stroke-width="1"/>')
    p.append(f'<rect x="188" y="218" width="60" height="86" fill="{pal["wood_b"]}" stroke="{pal["brass"]}" stroke-width="1.4"/>')
    if lvl >= 3:
        p.append(f'<polygon points="218,230 238,261 218,292 198,261" fill="none" stroke="{pal["brass_hi"]}" stroke-width="1.5"/>')

    # Brass Art Deco sconce (lvl 2+)
    if lvl >= 2:
        p.append(f'<polygon points="163,144 175,144 172,162 166,162" fill="#fff2be" stroke="{pal["brass"]}" stroke-width="1.5"/>')
        p.append(f'<rect x="165" y="139" width="8" height="5" fill="{pal["brass_hi"]}" stroke="#33200a" stroke-width="1"/>')

    # Engraved LOGE plaque (lvl 1 = crooked/faded, lvl 2..5 = increasingly gleaming)
    rot = ' transform="rotate(-4 238 78)"' if lvl == 1 else ''
    p.append(f'<g{rot}>')
    p.append(f'<rect x="200" y="69" width="76" height="19" rx="2" fill="#0b201e" stroke="{pal["brass_hi"]}" stroke-width="{1.2 if lvl==1 else 2}"/>')
    p.append(f'<text x="238" y="83" text-anchor="middle" font-family="Georgia, serif" font-size="12" font-weight="bold" letter-spacing="3" fill="{pal["brass_hi"]}">LOGE</text>')
    p.append('</g>')

    return svg_doc(320, 360, '\n'.join(p), extra)


# ==================== 2. FACADE TEXTURES BY LEVEL (1..5) ====================

def build_facade_level(lvl: int) -> str:
    pal = {
        1: ('#28302e', '#1e2422', '#6e6248', 0.25),
        2: ('#213634', '#162624', '#a88c4a', 0.42),
        3: ('#193834', '#102624', '#cfa54a', 0.60),
        4: ('#153d38', '#0c2623', '#e5c16a', 0.78),
        5: ('#0d2624', '#071716', '#f5df9c', 0.96),
    }[lvl]
    bg, inner, gold, op = pal
    p = [
        f'<rect width="512" height="512" fill="{bg}"/>',
        f'<rect x="12" y="12" width="488" height="488" fill="{inner}" stroke="{gold}" stroke-width="{2 + lvl*0.6:.1f}"/>',
        f'<rect x="24" y="24" width="464" height="464" fill="none" stroke="{gold}" stroke-width="1.4" stroke-opacity="{op}"/>',
    ]
    for x in range(44, 480, 32):
        p.append(f'<line x1="{x}" y1="24" x2="{x}" y2="488" stroke="#243f3d" stroke-opacity="{0.45 + lvl*0.1:.2f}" stroke-width="6"/>')
        if lvl >= 3:
            p.append(f'<line x1="{x+3}" y1="24" x2="{x+3}" y2="488" stroke="{gold}" stroke-opacity="{op*0.32:.2f}" stroke-width="1"/>')
    if lvl == 1:
        p.append('<polyline points="80,60 124,142 108,210 156,286" fill="none" stroke="#0b0f0e" stroke-width="3" stroke-opacity="0.65"/>')
        p.append('<polyline points="360,260 398,340 378,420" fill="none" stroke="#0b0f0e" stroke-width="2.5" stroke-opacity="0.55"/>')
    if lvl >= 2:
        for y0 in (40, 444):
            pts = ' '.join(f'{28 + i*24},{y0 + (0 if i%2==0 else 22)}' for i in range(20))
            p.append(f'<polyline points="{pts}" fill="none" stroke="{gold}" stroke-opacity="{op}" stroke-width="2.4"/>')
    if lvl >= 5:
        p.append(sunburst_rays(256, 256, 48, 200, 16, gold, 0.22, 1.8))
    return svg_doc(512, 512, '\n'.join(p))


# ==================== 3. ROOFTOP PEDIMENT / CROWN BY LEVEL (1..5) ====================

def upper_sunburst(cx: float, cy: float, r_in: float, r_out: float, count: int, color: str, opacity: float, width: float) -> str:
    import math
    lines = []
    for i in range(count):
        ang = math.radians(188 + (164 * i) / max(1, count - 1))
        x1, y1 = cx + math.cos(ang) * r_in, cy + math.sin(ang) * r_in
        x2, y2 = cx + math.cos(ang) * r_out, cy + math.sin(ang) * r_out
        lines.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-opacity="{opacity}" stroke-width="{width}"/>')
    return '\n'.join(lines)


def build_crown_level(lvl: int) -> str:
    """512x128 transparent Art Deco architectural rooftop crown rising progressively from lvl 1 to lvl 5."""
    p = []
    if lvl == 1:
        # Modest weathered stone coping + crooked soot-stained chimney stack
        p.append('<rect x="148" y="96" width="216" height="28" fill="#2a3331" stroke="#121817" stroke-width="2"/>')
        p.append('<rect x="142" y="92" width="228" height="7" fill="#4f544e" stroke="#181d1c" stroke-width="1.5"/>')
        p.append('<rect x="184" y="64" width="32" height="32" transform="rotate(-3 200 80)" fill="#242928" stroke="#121716" stroke-width="2"/>')
        p.append('<polyline points="240,96 250,110 245,122" fill="none" stroke="#111615" stroke-width="2"/>')
    elif lvl == 2:
        # Repaired clean Art Deco parapet + iron balustrade
        p.append('<rect x="116" y="90" width="280" height="34" fill="#213634" stroke="#101c1b" stroke-width="2"/>')
        p.append('<rect x="110" y="84" width="292" height="8" fill="#8f7842" stroke="#2c210e" stroke-width="1.5"/>')
        p.append('<rect x="206" y="70" width="100" height="16" fill="#2a4240" stroke="#a88c4a" stroke-width="1.6"/>')
    elif lvl == 3:
        # Stepped Art Deco ziggurat parapet with brushed-brass coping & central diamond
        p.append('<rect x="88" y="92" width="336" height="32" fill="#1b3a36" stroke="#c89f48" stroke-width="2"/>')
        p.append('<rect x="156" y="68" width="200" height="26" fill="#14302d" stroke="#d4ad52" stroke-width="2"/>')
        p.append('<rect x="212" y="48" width="88" height="22" fill="#0f2624" stroke="#ebd083" stroke-width="2"/>')
        p.append('<polygon points="256,30 270,48 256,64 242,48" fill="url(#brassDiag)" stroke="#38250a" stroke-width="1.8"/>')
    elif lvl == 4:
        # Ornate stepped Art Deco pediment with upward brass sunburst arch & flanking finial piers
        p.append(upper_sunburst(256, 94, 22, 74, 11, '#ebd083', 0.68, 2.0))
        p.append('<rect x="64" y="92" width="384" height="32" fill="#143d37" stroke="url(#brassH)" stroke-width="2.4"/>')
        p.append('<rect x="132" y="64" width="248" height="30" fill="#10332e" stroke="url(#brassH)" stroke-width="2.4"/>')
        p.append('<rect x="196" y="40" width="120" height="26" fill="#0c2623" stroke="url(#brassH)" stroke-width="2.4"/>')
        p.append('<polygon points="256,16 274,40 238,40" fill="url(#brassDiag)" stroke="#38250a" stroke-width="1.8"/>')
        for fx in (84, 428):
            p.append(f'<polygon points="{fx},66 {fx+10},92 {fx-10},92" fill="url(#brassV)" stroke="#38250a" stroke-width="1.5"/>')
    else:  # lvl 5 — Grand Palace Art Deco sunburst spire crown!
        p.append('<circle cx="256" cy="64" r="62" fill="url(#softGlow)"/>')
        p.append(upper_sunburst(256, 96, 28, 92, 13, '#f5df9c', 0.85, 2.3))
        p.append('<rect x="44" y="94" width="424" height="30" fill="#0d2b27" stroke="url(#brassH)" stroke-width="2.6"/>')
        p.append('<rect x="108" y="68" width="296" height="28" fill="#0a2421" stroke="url(#brassH)" stroke-width="2.6"/>')
        p.append('<rect x="172" y="44" width="168" height="26" fill="#081d1b" stroke="url(#brassH)" stroke-width="2.6"/>')
        p.append('<rect x="218" y="24" width="76" height="22" fill="#0d2b27" stroke="#fff0b8" stroke-width="2.2"/>')
        p.append('<polygon points="256,2 270,24 242,24" fill="url(#brassDiag)" stroke="#38250a" stroke-width="1.8"/>')
        for dx in (86, 146, 366, 426):
            p.append(f'<polygon points="{dx},99 {dx+9},109 {dx},119 {dx-9},109" fill="url(#brassV)" stroke="#38250a" stroke-width="1.2"/>')
        p.append(deco_star(256, 57, 11, '#fff6cf', 0.98))
        for fx in (64, 124, 388, 448):
            p.append(f'<polygon points="{fx},64 {fx+8},94 {fx-8},94" fill="url(#brassV)" stroke="#38250a" stroke-width="1.4"/>')
    return svg_doc(512, 128, '\n'.join(p))


# ==================== 4. LEVEL RANK MEDALLIONS (badge_lvl1..5) ====================

def build_badge_level(lvl: int) -> str:
    pal = {
        1: ('#593836', '#2e1918', '#b8945e', 'I'),
        2: ('#2e5463', '#162d38', '#cfa85c', 'II'),
        3: ('#1f6653', '#0e362b', '#e0bc66', 'III'),
        4: ('#1c755d', '#0b382c', '#f0d27d', 'IV'),
        5: ('#9c6b1c', '#4a2e07', '#fff0b8', 'V'),
    }[lvl]
    en_t, en_b, rim, roman = pal
    extra = f'<linearGradient id="bgE" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="{en_t}"/><stop offset="100%" stop-color="{en_b}"/></linearGradient>'
    body = f'''
    <polygon points="{octagon_points(64, 64, 56, 56, 0.28)}" fill="url(#brassDiag)" stroke="#36240a" stroke-width="2.6"/>
    <polygon points="{octagon_points(64, 64, 47, 47, 0.28)}" fill="url(#bgE)" stroke="{rim}" stroke-width="2"/>
    {sunburst_rays(64, 64, 20, 46, 12, rim, 0.24, 1.2)}
    <text x="64" y="76" text-anchor="middle" font-family="Georgia, serif" font-size="38" font-weight="bold" fill="#fff7dd" stroke="#261907" stroke-width="1">{roman}</text>
    '''
    return svg_doc(128, 128, body, extra)


def main() -> None:
    for lvl in range(1, 6):
        render_svg(build_lobby_level(lvl), f'lobby_lvl{lvl}.png', 320, 360)
        render_svg(build_facade_level(lvl), f'facade_lvl{lvl}.png', 512, 512)
        render_svg(build_crown_level(lvl), f'crown_lvl{lvl}.png', 512, 128)
        render_svg(build_badge_level(lvl), f'badge_lvl{lvl}.png', 128, 128)
    # Sync default baseline sprites to level 3
    render_svg(build_lobby_level(3), 'lobby_ground.png', 320, 360)
    render_svg(build_facade_level(3), 'facade.png', 512, 512)


if __name__ == '__main__':
    main()
