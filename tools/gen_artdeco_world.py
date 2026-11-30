#!/usr/bin/env python3
"""Generates all world, architectural, council works, logo & marker Art Deco sprites."""
import math
from artdeco_common import PAL, deco_star, octagon_points, render_svg, sunburst_rays, svg_doc


# ==================== 1. PANORAMAS (1280x720) ====================

def build_panorama(mode: str) -> str:
    """3 pixel-aligned Parisian 1928 Art Deco panoramas (night / dusk / day)."""
    if mode == 'night':
        sky = ('#041010', '#0a2624', '#13423b', '#1c5349')
        ray_col, ray_op = '#d6b05c', 0.34
        bldg_far, bldg_mid, bldg_near = '#0a2120', '#071918', '#051212'
        win_col, win_op = '#f4cb6e', 0.85
        river = ('#0e3030', '#184b47', '#081b1c')
        quay = '#1b2b29'
        road = '#091112'
        moon_fill, moon_halo = '#faf0cb', '#d4b05c'
        tree_d, tree_l = '#0c2b26', '#16453c'
    elif mode == 'dusk':
        sky = ('#182834', '#4d3240', '#a9553e', '#e5a45c')
        ray_col, ray_op = '#f2cc7c', 0.32
        bldg_far, bldg_mid, bldg_near = '#2d2433', '#201a28', '#15121c'
        win_col, win_op = '#ffe08a', 0.90
        river = ('#52394a', '#b56e4d', '#242230')
        quay = '#3e3336'
        road = '#16161d'
        moon_fill, moon_halo = '#fff1be', '#f0a64b'
        tree_d, tree_l = '#1f2c27', '#384734'
    else:  # day — 1925 French travel poster sky (jade-cerulean & champagne)
        sky = ('#1d596b', '#418996', '#9ec9c5', '#f1e4c6')
        ray_col, ray_op = '#f7e5b4', 0.38
        bldg_far, bldg_mid, bldg_near = '#678c94', '#466a73', '#2d4b54'
        win_col, win_op = '#f7ebd0', 0.55
        river = ('#3d7c8a', '#7db5b8', '#2c5b66')
        quay = '#c5b494'
        road = '#3a4547'
        moon_fill, moon_halo = '#fff9df', '#ffe699'
        tree_d, tree_l = '#23594a', '#3a7d66'

    extra = f"""
    <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{sky[0]}"/>
      <stop offset="38%" stop-color="{sky[1]}"/>
      <stop offset="72%" stop-color="{sky[2]}"/>
      <stop offset="100%" stop-color="{sky[3]}"/>
    </linearGradient>
    <linearGradient id="rivG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{river[0]}"/>
      <stop offset="48%" stop-color="{river[1]}"/>
      <stop offset="100%" stop-color="{river[2]}"/>
    </linearGradient>
    <radialGradient id="orbG" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="{moon_halo}" stop-opacity="0.55"/>
      <stop offset="45%" stop-color="{moon_halo}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="{moon_halo}" stop-opacity="0"/>
    </radialGradient>
    """

    p = [f'<rect width="1280" height="720" fill="url(#skyG)"/>']

    # Art Deco geometric chevron & architectural sunburst sky framing (inspired by Ref 1!)
    p.append(f'<g stroke="{ray_col}" stroke-opacity="{ray_op}" fill="none">')
    # Central radiating chevrons rising symmetrically behind the building
    for off, sw in [(0, 2.2), (24, 1.3), (52, 1.8), (84, 1.0)]:
        p.append(f'<polyline points="{-80+off},540 640,{20+off} {1360-off},540" stroke-width="{sw}"/>')
    # Outer vertical stepped Art Deco architectural shafts
    for x in (80, 118, 210, 236, 1044, 1070, 1162, 1200):
        p.append(f'<line x1="{x}" y1="0" x2="{x}" y2="575" stroke-width="1.2" stroke-opacity="{ray_op*0.75:.2f}"/>')
    # Diamond center lattice near top
    for r in (62, 96, 134):
        p.append(f'<polygon points="640,{96-r} {640+r},96 640,{96+r} {640-r},96" stroke-width="1.3"/>')
    # Flanking Art Deco stepped side-wing motifs (echoing Ref 1!)
    for side in (-1, 1):
        cx = 640 + side * 430
        for step, (dx, dy) in enumerate([(0, 220), (26, 260), (54, 305), (84, 355)]):
            x0 = cx + side * dx
            x1 = cx + side * (dx + 170)
            p.append(f'<polyline points="{x0},575 {x0},{dy} {x1},{dy+130}" stroke-width="{1.6 if step % 2 == 0 else 1.0}"/>')
    p.append('</g>')

    # Celestial orb (gilded Art Deco moon / sun)
    ox, oy = 1042, 136
    p.append(f'<circle cx="{ox}" cy="{oy}" r="118" fill="url(#orbG)"/>')
    p.append(sunburst_rays(ox, oy, 46, 86, 16, ray_col, 0.32 if mode != 'day' else 0.42, 1.2))
    p.append(f'<circle cx="{ox}" cy="{oy}" r="36" fill="{moon_fill}"/>')
    if mode == 'night':
        p.append(f'<circle cx="{ox+12}" cy="{oy-8}" r="30" fill="{sky[1]}" fill-opacity="0.22"/>')

    # Crisp 4-point Art Deco stars (night & dusk)
    if mode in ('night', 'dusk'):
        star_op = 0.9 if mode == 'night' else 0.55
        stars = [
            (172, 92, 9), (328, 66, 6), (480, 128, 11), (640, 56, 12),
            (796, 118, 9), (918, 72, 6), (1186, 94, 8), (244, 178, 5),
            (552, 82, 5), (724, 74, 5), (866, 166, 7), (412, 192, 6),
        ]
        for sx, sy, sr in stars:
            p.append(deco_star(sx, sy, sr, '#f7e6b2', star_op))

    # Stylized horizontal Art Deco travel-poster clouds in day/dusk
    if mode != 'night':
        c_col = '#fbf5e5' if mode == 'day' else '#f2b885'
        c_op = 0.52 if mode == 'day' else 0.28
        for cx, cy, cw in [(260, 152, 170), (540, 116, 210), (850, 182, 155)]:
            p.append(
                f'<g fill="{c_col}" fill-opacity="{c_op}">'
                f'<rect x="{cx-cw/2}" y="{cy}" width="{cw}" height="12" rx="6"/>'
                f'<rect x="{cx-cw*0.32}" y="{cy-11}" width="{cw*0.64}" height="12" rx="6"/>'
                f'<rect x="{cx-cw*0.16}" y="{cy-20}" width="{cw*0.32}" height="10" rx="5"/>'
                f'</g>'
            )

    # Distant Parisian Art Deco skyline (Eiffel Tower silhouette + stepped 1925 towers)
    # Far layer
    p.append(f'<g fill="{bldg_far}">')
    # Stylized Eiffel Tower silhouette left-background
    p.append(
        '<path d="M292,560 L306,460 L314,355 L320,250 L324,225 L328,250 L334,355 L342,460 L356,560 '
        'L340,560 Q324,515 308,560 Z"/>'
    )
    p.append('<rect x="303" y="454" width="42" height="7"/>')
    p.append('<rect x="311" y="362" width="26" height="6"/>')
    # Far stepped towers
    far_rects = [
        (0, 320, 95, 240), (95, 390, 82, 170), (177, 350, 74, 210),
        (365, 420, 90, 140), (850, 405, 88, 155), (938, 355, 80, 205),
        (1018, 385, 84, 175), (1102, 310, 92, 250), (1194, 345, 86, 215),
    ]
    for x, y, w, h in far_rects:
        p.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}"/>')
    p.append('</g>')

    # Mid Art Deco stepped skyscrapers with brass edge accents
    mid_towers = [
        # (x, base_y, w, h, has_spire)
        (14, 560, 110, 275, True),
        (134, 560, 86, 195, False),
        (228, 560, 68, 150, False),
        (984, 560, 76, 168, False),
        (1068, 560, 92, 224, True),
        (1168, 560, 108, 286, True),
    ]
    for tx, by, tw, th, spire in mid_towers:
        ty = by - th
        p.append(f'<rect x="{tx}" y="{ty}" width="{tw}" height="{th}" fill="{bldg_mid}"/>')
        # Stepped Art Deco crown
        p.append(f'<rect x="{tx+tw*0.14}" y="{ty-20}" width="{tw*0.72}" height="22" fill="{bldg_mid}"/>')
        p.append(f'<rect x="{tx+tw*0.30}" y="{ty-36}" width="{tw*0.40}" height="18" fill="{bldg_mid}"/>')
        if spire:
            p.append(f'<polygon points="{tx+tw*0.5-4},{ty-36} {tx+tw*0.5},{ty-68} {tx+tw*0.5+4},{ty-36}" fill="{bldg_mid}"/>')
        # Fine gold architectural vertical flute lines
        p.append(f'<line x1="{tx+tw*0.14}" y1="{ty-20}" x2="{tx+tw*0.14}" y2="{by}" stroke="{ray_col}" stroke-opacity="0.22" stroke-width="1"/>')
        p.append(f'<line x1="{tx+tw*0.86}" y1="{ty-20}" x2="{tx+tw*0.86}" y2="{by}" stroke="{ray_col}" stroke-opacity="0.22" stroke-width="1"/>')
        # Lit Art Deco windows in crisp vertical columns
        cols = max(2, int(tw // 22))
        rows = max(4, int(th // 28))
        pad_x = (tw - cols * 10 - (cols - 1) * 8) / 2
        for r in range(rows - 1):
            for c in range(cols):
                if (r * 7 + c * 13 + tx) % 5 == 0:
                    continue
                wx = tx + pad_x + c * 18
                wy = ty + 16 + r * 24
                if wy < by - 26:
                    p.append(f'<rect x="{wx:.1f}" y="{wy:.1f}" width="9" height="14" fill="{win_col}" fill-opacity="{win_op}"/>')

    # Seine river band & shimmering reflections
    p.append('<rect x="0" y="556" width="1280" height="58" fill="url(#rivG)"/>')
    p.append(f'<line x1="0" y1="556" x2="1280" y2="556" stroke="{ray_col}" stroke-opacity="0.45" stroke-width="1.5"/>')
    for rx, ry, rw in [(45, 570, 95), (170, 584, 70), (285, 574, 110), (920, 572, 120), (1040, 588, 95), (1150, 576, 85)]:
        p.append(f'<rect x="{rx}" y="{ry}" width="{rw}" height="3" rx="1.5" fill="{win_col}" fill-opacity="0.38"/>')

    # Limestone quay wall & Art Deco embankment
    p.append(f'<rect x="0" y="610" width="1280" height="28" fill="{quay}"/>')
    p.append(f'<rect x="0" y="610" width="1280" height="3" fill="{ray_col}" fill-opacity="0.5"/>')
    p.append(f'<rect x="0" y="638" width="1280" height="82" fill="{road}"/>')

    # Sculpted Art Deco cypress / chestnut trees flanking the river edges
    for tx, ty, sc in [(66, 594, 1.0), (1216, 598, 0.92)]:
        p.append(f'<g transform="translate({tx},{ty}) scale({sc})">')
        p.append('<rect x="-5" y="-12" width="10" height="46" fill="#2b1b12"/>')
        p.append(f'<polygon points="0,-108 -34,-36 -18,-36 -42,0 42,0 18,-36 34,-36" fill="{tree_d}"/>')
        p.append(f'<polygon points="0,-108 0,0 42,0 18,-36 34,-36" fill="{tree_l}" fill-opacity="0.65"/>')
        p.append(f'<line x1="0" y1="-102" x2="0" y2="0" stroke="{ray_col}" stroke-opacity="0.28" stroke-width="1.2"/>')
        p.append('</g>')

    return svg_doc(1280, 720, '\n'.join(p), extra)


# ==================== 2. LOGO (320x320) ====================

def build_logo() -> str:
    """Museum-grade 1925 Art Deco emerald & brushed-brass Concierge medallion."""
    cx, cy = 160, 160
    p = [
        # Outer drop shadow disc
        f'<circle cx="{cx}" cy="{cy+4}" r="146" fill="#050b0b" fill-opacity="0.55"/>',
        # Outer stepped brass ring
        f'<circle cx="{cx}" cy="{cy}" r="144" fill="url(#brassDiag)" stroke="#4c3510" stroke-width="3"/>',
        f'<circle cx="{cx}" cy="{cy}" r="134" fill="#0b2320" stroke="#f4dfa2" stroke-width="2"/>',
        f'<circle cx="{cx}" cy="{cy}" r="124" fill="url(#emeraldV)" stroke="url(#brassV)" stroke-width="3.5"/>',
        # Sunburst rays inside emerald enamel
        sunburst_rays(cx, cy, 34, 121, 24, '#e5c16a', 0.30, 1.8),
        # Inner geometric octagonal Art Deco hairline frame
        f'<polygon points="{octagon_points(cx, cy, 114, 114, 0.29)}" fill="none" stroke="#e8c771" stroke-width="1.5" stroke-opacity="0.72"/>',
        # Cardinal brass diamonds on bezel
    ]
    for ang in (0, 90, 180, 270):
        rad = math.radians(ang)
        dx, dy = cx + math.cos(rad) * 134, cy + math.sin(rad) * 134
        p.append(f'<polygon points="{dx},{dy-8} {dx+8},{dy} {dx},{dy+8} {dx-8},{dy}" fill="url(#brassV)" stroke="#3e2b0d" stroke-width="1.5"/>')

    # Ornate Art Deco Brass Key crossing diagonally behind/under the bell
    p.append('''
    <g transform="translate(160,164) rotate(-38)" filter="url(#softShadow)">
      <!-- Key bow (stepped Art Deco geometric head) -->
      <polygon points="48,-24 84,-24 98,-10 98,10 84,24 48,24 38,14 38,-14" fill="url(#brassV)" stroke="#3e2a0c" stroke-width="2.6"/>
      <polygon points="56,-14 78,-14 86,-6 86,6 78,14 56,14 50,8 50,-8" fill="#0d2c28" stroke="#f5e3a4" stroke-width="1.6"/>
      <polygon points="62,-6 74,-6 74,6 62,6" fill="url(#brassH)"/>
      <!-- Key shaft -->
      <rect x="-86" y="-6.5" width="128" height="13" rx="3" fill="url(#brassV)" stroke="#3e2a0c" stroke-width="2.4"/>
      <line x1="-80" y1="-2" x2="36" y2="-2" stroke="#fbf0c4" stroke-width="1.6" stroke-opacity="0.8"/>
      <!-- Key collar rings -->
      <rect x="26" y="-11" width="10" height="22" rx="2" fill="url(#brassV)" stroke="#3e2a0c" stroke-width="2"/>
      <!-- Stepped Art Deco key bit (teeth) -->
      <path d="M-82,6 L-82,30 L-68,30 L-68,20 L-58,20 L-58,30 L-44,30 L-44,6 Z" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="2.4"/>
    </g>
    ''')

    # Classic 1925 Hotel Concierge Desk Bell (sculpted brass dome + stepped base)
    p.append('''
    <g filter="url(#softShadow)">
      <!-- Plunger button -->
      <rect x="148" y="88" width="24" height="9" rx="3" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="2.4"/>
      <rect x="155" y="97" width="10" height="14" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="2.2"/>
      <!-- Stepped brass collar under plunger -->
      <rect x="142" y="108" width="36" height="8" rx="3" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="2.2"/>
      <!-- Bell dome -->
      <path d="M96,178 C96,130 122,112 160,112 C198,112 224,130 224,178 Z" fill="url(#brassDiag)" stroke="#3e2a0c" stroke-width="3"/>
      <!-- Specular Art Deco curved highlight on dome -->
      <path d="M116,166 C118,136 135,123 156,121" fill="none" stroke="#fff5cc" stroke-width="6" stroke-linecap="round" stroke-opacity="0.72"/>
      <path d="M108,173 L212,173" stroke="#7d5b20" stroke-width="2.5"/>
      <!-- Stepped Art Deco rim & dark obsidian plinth -->
      <rect x="86" y="176" width="148" height="14" rx="5" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="2.6"/>
      <path d="M96,190 L224,190 L232,208 L88,208 Z" fill="#162020" stroke="#3e2a0c" stroke-width="2.6"/>
      <rect x="82" y="206" width="156" height="12" rx="4" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="2.6"/>
      <!-- Engraved center diamond on plinth -->
      <polygon points="160,192 170,199 160,206 150,199" fill="url(#brassV)"/>
    </g>
    ''')

    # Crisp deco stars
    p.append(deco_star(96, 98, 12, '#faf0c8', 0.95))
    p.append(deco_star(224, 96, 10, '#faf0c8', 0.90))
    p.append(deco_star(160, 62, 13, '#f7e19c', 0.95))
    p.append(deco_star(114, 240, 8, '#f0d27d', 0.85))
    p.append(deco_star(206, 240, 8, '#f0d27d', 0.85))

    return svg_doc(320, 320, '\n'.join(p))


# ==================== 3. FACADE (512x512) ====================

def build_facade() -> str:
    """Art Deco limestone, deep emerald marble & fluted brass facade texture."""
    p = [
        '<rect width="512" height="512" fill="#182a29"/>',
        '<rect x="12" y="12" width="488" height="488" fill="#102120" stroke="url(#brassH)" stroke-width="4"/>',
        '<rect x="24" y="24" width="464" height="464" fill="none" stroke="#c89f48" stroke-width="1.5" stroke-opacity="0.6"/>',
    ]
    for x in range(44, 480, 32):
        p.append(f'<line x1="{x}" y1="24" x2="{x}" y2="488" stroke="#243f3d" stroke-width="6"/>')
        p.append(f'<line x1="{x+3}" y1="24" x2="{x+3}" y2="488" stroke="#c89f48" stroke-opacity="0.16" stroke-width="1"/>')
    # Stepped chevron frieze at top & bottom
    for y0 in (40, 444):
        pts = ' '.join(f'{28 + i*24},{y0 + (0 if i%2==0 else 22)}' for i in range(20))
        p.append(f'<polyline points="{pts}" fill="none" stroke="url(#brassH)" stroke-width="2.5"/>')
    return svg_doc(512, 512, '\n'.join(p))


# ==================== 4. LOBBY & STAIRWELLS (320x360) ====================

def build_lobby_ground() -> str:
    """Grand 1925 Art Deco entrance doors + Concierge Lodge ('LOGE') with key rack."""
    p = [
        # Warm emerald-lacquer hall walls
        '<rect width="320" height="360" fill="url(#emeraldV)"/>',
        # Subtle gilded geometric wallpaper frieze along upper wall
        '<rect x="0" y="0" width="320" height="34" fill="#091f1d"/>',
        '<line x1="0" y1="34" x2="320" y2="34" stroke="url(#brassH)" stroke-width="3"/>',
        '<line x1="0" y1="40" x2="320" y2="40" stroke="#c89f48" stroke-width="1" stroke-opacity="0.5"/>',
    ]
    # Geometric ceiling frieze diamonds
    for x in range(20, 320, 36):
        p.append(f'<polygon points="{x},8 {x+10},17 {x},26 {x-10},17" fill="none" stroke="#d4ad52" stroke-width="1.5" stroke-opacity="0.7"/>')

    # Black & cream checkered Art Deco marble floor at bottom
    p.append('<rect x="0" y="318" width="320" height="42" fill="#e7d6b3"/>')
    for i in range(10):
        c = '#141f1f' if i % 2 == 0 else '#e7d6b3'
        p.append(f'<polygon points="{i*32},318 {(i+1)*32},318 {(i+1)*36-18},360 {i*36-18},360" fill="{c}"/>')
    p.append('<line x1="0" y1="318" x2="320" y2="318" stroke="url(#brassH)" stroke-width="3"/>')

    # LEFT: Grand Art Deco Double Entrance Doors (emerald lacquer + brass chevron grille + warm frosted transom)
    p.append('''
    <g>
      <!-- Outer stepped brass architectural doorway surround -->
      <rect x="14" y="48" width="144" height="270" fill="#081615" stroke="url(#brassV)" stroke-width="4"/>
      <rect x="20" y="54" width="132" height="264" fill="#0f352f" stroke="#d4ad52" stroke-width="1.5"/>
      <!-- Luminous Art Deco frosted glass fanlight transom -->
      <rect x="26" y="60" width="120" height="36" fill="url(#glassWarm)" stroke="#8c6823" stroke-width="2"/>
      <!-- Sunburst ironwork in transom -->
      <line x1="86" y1="96" x2="86" y2="60" stroke="#162926" stroke-width="2.5"/>
      <line x1="86" y1="96" x2="46" y2="60" stroke="#162926" stroke-width="2"/>
      <line x1="86" y1="96" x2="126" y2="60" stroke="#162926" stroke-width="2"/>
      <line x1="86" y1="96" x2="26" y2="74" stroke="#162926" stroke-width="1.8"/>
      <line x1="86" y1="96" x2="146" y2="74" stroke="#162926" stroke-width="1.8"/>
      <path d="M58,96 A28,28 0 0,1 114,96" fill="none" stroke="#162926" stroke-width="2.5"/>

      <!-- Left & right door leaves -->
      <rect x="26" y="102" width="58" height="214" fill="#13453d" stroke="url(#brassV)" stroke-width="2.2"/>
      <rect x="88" y="102" width="58" height="214" fill="#13453d" stroke="url(#brassV)" stroke-width="2.2"/>
      <!-- Upper glazed panels with stepped brass mullions -->
      <rect x="34" y="112" width="42" height="122" fill="#0c2a25" stroke="#d9b45c" stroke-width="1.8"/>
      <rect x="96" y="112" width="42" height="122" fill="#0c2a25" stroke="#d9b45c" stroke-width="1.8"/>
      <polyline points="34,146 55,124 76,146" fill="none" stroke="#e4c26c" stroke-width="1.8"/>
      <polyline points="34,174 55,152 76,174" fill="none" stroke="#e4c26c" stroke-width="1.8"/>
      <polyline points="34,202 55,180 76,202" fill="none" stroke="#e4c26c" stroke-width="1.8"/>
      <line x1="55" y1="112" x2="55" y2="234" stroke="#e4c26c" stroke-width="1.4"/>
      <polyline points="96,146 117,124 138,146" fill="none" stroke="#e4c26c" stroke-width="1.8"/>
      <polyline points="96,174 117,152 138,174" fill="none" stroke="#e4c26c" stroke-width="1.8"/>
      <polyline points="96,202 117,180 138,202" fill="none" stroke="#e4c26c" stroke-width="1.8"/>
      <line x1="117" y1="112" x2="117" y2="234" stroke="#e4c26c" stroke-width="1.4"/>
      <!-- Lower solid fluted panels -->
      <rect x="34" y="244" width="42" height="62" fill="#0d312c" stroke="#c89f48" stroke-width="1.6"/>
      <rect x="96" y="244" width="42" height="62" fill="#0d312c" stroke="#c89f48" stroke-width="1.6"/>
      <polygon points="55,254 66,275 55,296 44,275" fill="none" stroke="#e0bc66" stroke-width="1.4"/>
      <polygon points="117,254 128,275 117,296 106,275" fill="none" stroke="#e0bc66" stroke-width="1.4"/>
      <!-- Long vertical Art Deco brass door pulls -->
      <rect x="77" y="186" width="5" height="44" rx="2" fill="url(#brassV)" stroke="#3e2a0c" stroke-width="1"/>
      <rect x="90" y="186" width="5" height="44" rx="2" fill="url(#brassV)" stroke="#3e2a0c" stroke-width="1"/>
    </g>
    ''')

    # RIGHT: Warm Walnut & Brass Concierge Lodge Booth ('LOGE') with warm glowing lamp
    p.append('''
    <g>
      <!-- Stepped walnut cornice & mahogany booth -->
      <rect x="168" y="88" width="140" height="12" fill="url(#brassH)" stroke="#3a250d" stroke-width="1.5"/>
      <rect x="174" y="100" width="128" height="218" fill="url(#walnutV)" stroke="#24140a" stroke-width="2.5"/>
      <rect x="180" y="106" width="116" height="206" fill="none" stroke="#d4ad52" stroke-width="1.4" stroke-opacity="0.7"/>
      <!-- Warm glowing concierge window & brass grille -->
      <rect x="188" y="118" width="60" height="84" fill="url(#glassWarm)" stroke="url(#brassV)" stroke-width="2.5"/>
      <circle cx="218" cy="158" r="56" fill="url(#lampGlow)"/>
      <!-- Tiny key board visible in lodge glow -->
      <rect x="196" y="128" width="44" height="40" fill="#5e3a1f" fill-opacity="0.35" stroke="#8a5e2b" stroke-width="1"/>
      <line x1="202" y1="140" x2="234" y2="140" stroke="#7d5320" stroke-width="1.4"/>
      <line x1="202" y1="154" x2="234" y2="154" stroke="#7d5320" stroke-width="1.4"/>
      <!-- Brass counter shelf -->
      <rect x="184" y="200" width="68" height="7" fill="url(#brassH)" stroke="#3d270c" stroke-width="1.2"/>
      <!-- Lodge paneled door on right -->
      <rect x="254" y="118" width="38" height="196" fill="#472b1a" stroke="#c89f48" stroke-width="1.8"/>
      <rect x="260" y="128" width="26" height="78" fill="#3a2113" stroke="#b58d3c" stroke-width="1.2"/>
      <rect x="260" y="216" width="26" height="86" fill="#3a2113" stroke="#b58d3c" stroke-width="1.2"/>
      <circle cx="261" cy="210" r="3.5" fill="url(#brassV)" stroke="#2c1c09" stroke-width="1"/>
      <!-- Lower inlaid walnut panel under window -->
      <rect x="188" y="218" width="60" height="86" fill="#3b2214" stroke="#c89f48" stroke-width="1.4"/>
      <polygon points="218,230 238,261 218,292 198,261" fill="none" stroke="#d4ad52" stroke-width="1.4" stroke-opacity="0.8"/>
      <!-- Brass Art Deco sconce beside lodge window -->
      <polygon points="163,144 175,144 172,162 166,162" fill="#fff2be" stroke="#9e7426" stroke-width="1.5"/>
      <rect x="165" y="139" width="8" height="5" fill="url(#brassH)" stroke="#3a250d" stroke-width="1"/>
      <!-- Engraved brass plaque above booth -->
      <rect x="200" y="69" width="76" height="19" rx="2" fill="#0b2320" stroke="url(#brassH)" stroke-width="1.8"/>
      <text x="238" y="83" text-anchor="middle" font-family="Georgia, serif" font-size="12" font-weight="bold" letter-spacing="3" fill="#f5df9c">LOGE</text>
    </g>
    ''')
    return svg_doc(320, 360, '\n'.join(p))


def build_stairwell(level: int) -> str:
    """Art Deco stairwell panels: level 0 (base) through level 3 (prestige, inspired by Ref 1)."""
    # Directly echo Reference Image 1's iconic emerald & gold geometric Art Deco staircase panel!
    if level == 0:
        wall_top, wall_bot = '#1a3634', '#102423'
        gold, gold_op = '#a88c52', 0.55
        step_col, step_edge = '#243c3b', '#877246'
        floor_col = '#382a1e'
        win_col = '#cbb37a'
    elif level == 1:
        wall_top, wall_bot = '#17423c', '#0e2c28'
        gold, gold_op = '#d1aa54', 0.78
        step_col, step_edge = '#2b4d46', '#c8a048'
        floor_col = '#5a3d24'
        win_col = '#f0d486'
    elif level == 2:
        wall_top, wall_bot = '#15463f', '#0c2a26'
        gold, gold_op = '#e2be69', 0.88
        step_col, step_edge = '#5c2420', '#e6c36c'
        floor_col = '#6e4526'
        win_col = '#fae096'
    else:  # level 3 — full luxury emerald lacquer, brass chevron ironwork & herringbone parquet
        wall_top, wall_bot = '#144c43', '#092622'
        gold, gold_op = '#f2d582', 0.96
        step_col, step_edge = '#7d2229', '#f7e19c'
        floor_col = '#8c5a30'
        win_col = '#fff0b3'

    extra = f"""
    <linearGradient id="stW" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{wall_top}"/>
      <stop offset="100%" stop-color="{wall_bot}"/>
    </linearGradient>
    <clipPath id="floorClip"><rect x="14" y="304" width="292" height="42"/></clipPath>
    """
    p = [
        '<rect width="320" height="360" fill="url(#stW)"/>',
        # Outer Art Deco gilded architectural border frame
        f'<rect x="8" y="8" width="304" height="344" fill="none" stroke="{gold}" stroke-opacity="{gold_op}" stroke-width="2.5"/>',
        f'<rect x="14" y="14" width="292" height="332" fill="none" stroke="{gold}" stroke-opacity="{gold_op*0.55:.2f}" stroke-width="1"/>',
    ]

    # Subtle background Art Deco chevron wall paneling (echoing Ref Image 1!)
    p.append(f'<g stroke="{gold}" stroke-opacity="{gold_op*0.35:.2f}" fill="none" stroke-width="1.6">')
    for y_off in (52, 128, 204):
        p.append(f'<polyline points="20,{y_off} 160,{y_off+68} 300,{y_off}"/>')
    p.append('<line x1="160" y1="16" x2="160" y2="300"/>')
    p.append('</g>')

    # Tall Art Deco arched/stepped stairwell window on upper-left
    p.append(f'''
    <g>
      <polygon points="34,54 48,38 110,38 124,54 124,158 34,158" fill="#0b1c1a" stroke="{gold}" stroke-width="2.2"/>
      <polygon points="40,58 51,45 107,45 118,58 118,152 40,152" fill="{win_col}" fill-opacity="{0.42 if level==0 else 0.72}"/>
      <line x1="79" y1="45" x2="79" y2="152" stroke="#17322e" stroke-width="2.2"/>
      <line x1="40" y1="98" x2="118" y2="98" stroke="#17322e" stroke-width="2.2"/>
      <polyline points="40,76 79,54 118,76" fill="none" stroke="#17322e" stroke-width="1.6"/>
    </g>
    ''')

    # Level 2+: mahogany wainscoting & gilded medallion/mirror
    if level >= 2:
        p.append('<rect x="14" y="236" width="292" height="68" fill="#3a2215" fill-opacity="0.85" stroke="#c89f48" stroke-width="1.5"/>')
        for px in (24, 96, 168, 240):
            p.append(f'<rect x="{px}" y="244" width="56" height="52" fill="none" stroke="#d4ad52" stroke-opacity="0.65" stroke-width="1.2"/>')
    if level == 3:
        # Octagonal beveled Art Deco mirror on upper-right wall
        p.append(f'<polygon points="{octagon_points(238, 92, 34, 46, 0.28)}" fill="#9ac4bf" fill-opacity="0.32" stroke="url(#brassV)" stroke-width="3"/>')
        p.append('<line x1="218" y1="116" x2="256" y2="66" stroke="#fff7d6" stroke-width="3.5" stroke-opacity="0.45"/>')

    # Landing floor (with clipped herringbone parquet at level 3)
    p.append(f'<rect x="14" y="304" width="292" height="42" fill="{floor_col}"/>')
    if level == 3:
        p.append('<g clip-path="url(#floorClip)">')
        for i in range(-2, 17):
            p.append(f'<line x1="{i*22}" y1="304" x2="{i*22+26}" y2="346" stroke="#4f3018" stroke-width="1.4"/>')
            p.append(f'<line x1="{i*22+22}" y1="304" x2="{i*22-4}" y2="346" stroke="#4f3018" stroke-width="1.4"/>')
        p.append('</g>')
    p.append(f'<line x1="14" y1="304" x2="306" y2="304" stroke="{gold}" stroke-width="2.5"/>')

    # Iconic diagonal Art Deco geometric staircase rising left-to-right (Ref Image 1 signature!)
    pts = [(16, 304), (112, 304)]
    for i in range(6):
        sx = 112 + i * 32
        sy = 304 - i * 24
        pts.append((sx, sy))
        pts.append((sx + 32, sy))
    pts.append((304, 160))
    pts.append((304, 304))
    poly_s = ' '.join(f'{x},{y}' for x, y in pts)
    p.append(f'<polygon points="{poly_s}" fill="{step_col}" stroke="#121e1d" stroke-width="2"/>')
    # Brass stair nosing + crimson runner edge for lvl 2-3
    for i in range(6):
        sx = 112 + i * 32
        sy = 304 - i * 24
        p.append(f'<line x1="{sx}" y1="{sy}" x2="{sx+32}" y2="{sy}" stroke="{step_edge}" stroke-width="3"/>')

    # Iconic Art Deco stepped chevron & vertical fluted gold ironwork balustrade (Ref Image 1!)
    p.append(f'<g stroke="{gold}" stroke-opacity="{gold_op}" fill="none">')
    # Diagonal top handrail + lower parallel rail
    p.append('<line x1="16" y1="244" x2="112" y2="244" stroke-width="4.5" stroke-linecap="round"/>')
    p.append('<line x1="112" y1="244" x2="304" y2="100" stroke-width="4.5" stroke-linecap="round"/>')
    p.append('<line x1="16" y1="256" x2="112" y2="256" stroke-width="2"/>')
    p.append('<line x1="112" y1="256" x2="304" y2="112" stroke-width="2"/>')
    # Vertical balusters + Art Deco geometric zig-zags inside balustrade
    for i in range(7):
        bx = 112 + i * 30
        by_top = 244 - i * 22.5
        by_bot = 304 - i * 22.5
        p.append(f'<line x1="{bx}" y1="{by_top:.1f}" x2="{bx}" y2="{by_bot:.1f}" stroke-width="2.2"/>')
        if level >= 1 and i < 6:
            mx = bx + 15
            p.append(f'<polyline points="{bx},{by_bot-12:.1f} {mx},{by_top+14:.1f} {bx+30},{by_bot-34:.1f}" stroke-width="1.6"/>')
    # Newel post crowned with brass Art Deco finial
    p.append('<rect x="108" y="236" width="8" height="68" fill="url(#brassV)" stroke="#2e2009" stroke-width="1.2"/>')
    p.append('<polygon points="112,222 120,232 112,240 104,232" fill="url(#brassV)" stroke="#2e2009" stroke-width="1.2"/>')
    p.append('</g>')

    # Level 1+: Potted Art Deco palm on left landing
    if level >= 1:
        p.append('''
        <g transform="translate(52,296)">
          <polygon points="-13,-24 13,-24 10,8 -10,8" fill="#0d2b27" stroke="url(#brassH)" stroke-width="1.8"/>
          <path d="M0,-24 Q-18,-44 -22,-30 Q-10,-32 0,-24 Z" fill="#2a735b"/>
          <path d="M0,-24 Q18,-44 22,-30 Q10,-32 0,-24 Z" fill="#358a6d"/>
          <path d="M0,-24 Q-10,-52 0,-56 Q10,-52 0,-24 Z" fill="#3e9c7c"/>
        </g>
        ''')

    return svg_doc(320, 360, '\n'.join(p), extra)


# ==================== 5. LIGHTING WORKS (transparent) ====================

def build_light_lvl1() -> str:
    """Lalique-style frosted scalloped glass & brass Art Deco wall sconce (96x96)."""
    body = '''
    <circle cx="48" cy="48" r="42" fill="url(#softGlow)"/>
    <polygon points="48,14 58,24 48,34 38,24" fill="url(#brassDiag)" stroke="#3b280b" stroke-width="2"/>
    <rect x="44" y="30" width="8" height="18" fill="url(#brassH)" stroke="#3b280b" stroke-width="1.8"/>
    <path d="M26,46 L70,46 L62,74 L54,82 L42,82 L34,74 Z" fill="url(#glassWarm)" stroke="#5c4215" stroke-width="2.2"/>
    <line x1="36" y1="46" x2="40" y2="80" stroke="#c89f48" stroke-width="1.6"/>
    <line x1="48" y1="46" x2="48" y2="82" stroke="#c89f48" stroke-width="1.6"/>
    <line x1="60" y1="46" x2="56" y2="80" stroke="#c89f48" stroke-width="1.6"/>
    <rect x="24" y="42" width="48" height="6" rx="2" fill="url(#brassH)" stroke="#3b280b" stroke-width="1.6"/>
    '''
    return svg_doc(96, 96, body)


def build_light_lvl2() -> str:
    """Stepped frosted glass & brushed brass Art Deco plafonnier (128x128)."""
    body = '''
    <circle cx="64" cy="70" r="56" fill="url(#lampGlow)"/>
    <rect x="46" y="4" width="36" height="10" rx="2" fill="url(#brassH)" stroke="#3b280b" stroke-width="2"/>
    <rect x="60" y="14" width="8" height="22" fill="url(#brassH)" stroke="#3b280b" stroke-width="2"/>
    <!-- Stepped Art Deco frosted glass tiers -->
    <polygon points="22,44 106,44 96,68 32,68" fill="url(#glassWarm)" stroke="#5c4215" stroke-width="2.4"/>
    <polygon points="34,68 94,68 84,92 44,92" fill="#fff3c4" stroke="#5c4215" stroke-width="2.4"/>
    <polygon points="48,92 80,92 64,108" fill="url(#brassV)" stroke="#3b280b" stroke-width="2.2"/>
    <rect x="18" y="38" width="92" height="8" rx="3" fill="url(#brassH)" stroke="#3b280b" stroke-width="2"/>
    <line x1="42" y1="46" x2="46" y2="90" stroke="#b88d36" stroke-width="1.8"/>
    <line x1="64" y1="46" x2="64" y2="92" stroke="#b88d36" stroke-width="1.8"/>
    <line x1="86" y1="46" x2="82" y2="90" stroke="#b88d36" stroke-width="1.8"/>
    '''
    return svg_doc(128, 128, body)


def build_light_lvl3() -> str:
    """Grand 1925 tiered crystal-prism & gilded brass Art Deco chandelier (160x160)."""
    p = [
        '<circle cx="80" cy="86" r="72" fill="url(#lampGlow)"/>',
        '<rect x="68" y="4" width="24" height="10" fill="url(#brassH)" stroke="#3b280b" stroke-width="2"/>',
        '<rect x="76" y="14" width="8" height="32" fill="url(#brassH)" stroke="#3b280b" stroke-width="2"/>',
        # Upper brass crown & arms
        '<polygon points="34,54 126,54 114,44 46,44" fill="url(#brassH)" stroke="#3b280b" stroke-width="2"/>',
    ]
    # Tier 1 glass prism rods
    for x in range(38, 126, 11):
        p.append(f'<rect x="{x}" y="54" width="8" height="34" rx="2" fill="url(#glassWarm)" stroke="#8c6823" stroke-width="1.4"/>')
    p.append('<rect x="30" y="50" width="100" height="7" rx="2" fill="url(#brassH)" stroke="#3b280b" stroke-width="1.8"/>')
    # Tier 2 glass prism rods
    for x in range(49, 115, 11):
        p.append(f'<rect x="{x}" y="88" width="8" height="28" rx="2" fill="#fff5cc" stroke="#8c6823" stroke-width="1.4"/>')
    p.append('<rect x="44" y="84" width="72" height="7" rx="2" fill="url(#brassH)" stroke="#3b280b" stroke-width="1.8"/>')
    # Tier 3 finial
    p.append('<polygon points="56,116 104,116 80,144" fill="url(#glassWarm)" stroke="#5c4215" stroke-width="2"/>')
    p.append('<polygon points="72,136 88,136 80,152" fill="url(#brassV)" stroke="#3b280b" stroke-width="1.8"/>')
    return svg_doc(160, 160, '\n'.join(p))


# ==================== 6. ROOFTOP WORKS (transparent) ====================

def build_roof_lvl1() -> str:
    """Stepped Art Deco limestone & brass planter urn with manicured bay & roses (192x112)."""
    body = '''
    <g>
      <!-- Foliage behind -->
      <ellipse cx="66" cy="48" rx="22" ry="20" fill="#1e5c48"/>
      <ellipse cx="96" cy="38" rx="26" ry="24" fill="#2c7a5e"/>
      <ellipse cx="126" cy="48" rx="22" ry="20" fill="#1a4f3e"/>
      <!-- Stylized Art Deco blossoms -->
      <circle cx="70" cy="40" r="6" fill="#d94e5a"/><circle cx="70" cy="40" r="2.2" fill="#f8e196"/>
      <circle cx="96" cy="28" r="6.5" fill="#f7ebd0"/><circle cx="96" cy="28" r="2.5" fill="#d99f3c"/>
      <circle cx="122" cy="42" r="6" fill="#e8b243"/><circle cx="122" cy="42" r="2.2" fill="#fff5d0"/>
      <!-- Stepped Art Deco stone & brass planter -->
      <polygon points="36,64 156,64 146,104 46,104" fill="#243836" stroke="#121e1d" stroke-width="2.5"/>
      <rect x="30" y="56" width="132" height="10" rx="2" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="2"/>
      <rect x="42" y="102" width="108" height="7" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="1.8"/>
      <polyline points="56,94 96,72 136,94" fill="none" stroke="#e4c26c" stroke-width="2"/>
    </g>
    '''
    return svg_doc(192, 112, body)


def build_roof_lvl2() -> str:
    """Fluted Art Deco planter + wrought-iron & mahogany 1925 terrace bench (224x144)."""
    body = '''
    <!-- Left planter -->
    <g>
      <ellipse cx="38" cy="60" rx="20" ry="20" fill="#1d5945"/>
      <ellipse cx="62" cy="48" rx="24" ry="24" fill="#2e8063"/>
      <ellipse cx="86" cy="60" rx="18" ry="18" fill="#184a39"/>
      <circle cx="52" cy="42" r="5.5" fill="#d94e5a"/><circle cx="72" cy="36" r="6" fill="#f8eed4"/>
      <polygon points="16,80 104,80 96,134 24,134" fill="#233735" stroke="#111c1b" stroke-width="2.4"/>
      <rect x="12" y="72" width="96" height="10" rx="2" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="2"/>
      <polyline points="28,122 60,92 92,122" fill="none" stroke="#e4c26c" stroke-width="2"/>
    </g>
    <!-- Right Art Deco mahogany & brass bench -->
    <g>
      <rect x="122" y="72" width="92" height="18" rx="3" fill="url(#walnutV)" stroke="#24140a" stroke-width="2.2"/>
      <line x1="126" y1="81" x2="210" y2="81" stroke="#d4ad52" stroke-width="1.6"/>
      <rect x="120" y="96" width="96" height="11" rx="2" fill="url(#walnutV)" stroke="#24140a" stroke-width="2.2"/>
      <rect x="126" y="72" width="7" height="64" fill="url(#brassV)" stroke="#2e2009" stroke-width="1.6"/>
      <rect x="203" y="72" width="7" height="64" fill="url(#brassV)" stroke="#2e2009" stroke-width="1.6"/>
      <path d="M120,96 Q116,84 128,84" fill="none" stroke="url(#brassV)" stroke-width="4"/>
      <path d="M216,96 Q220,84 208,84" fill="none" stroke="url(#brassV)" stroke-width="4"/>
    </g>
    '''
    return svg_doc(224, 144, body)


def build_roof_lvl3() -> str:
    """Grand Art Deco wrought-iron & brass stepped pergola with ivy & amber globes (288x192)."""
    p = [
        # Stepped Art Deco pergola crown beam
        '<rect x="14" y="28" width="260" height="14" rx="2" fill="#152b29" stroke="url(#brassH)" stroke-width="2.4"/>',
        '<rect x="52" y="16" width="184" height="12" rx="2" fill="#0f2321" stroke="url(#brassH)" stroke-width="2"/>',
        '<polygon points="144,4 166,16 122,16" fill="url(#brassH)" stroke="#3a260a" stroke-width="1.6"/>',
    ]
    # 4 fluted dark-iron & brass columns
    for px in (30, 96, 192, 258):
        p.append(f'<rect x="{px-5}" y="42" width="10" height="142" fill="#162a28" stroke="#0c1716" stroke-width="1.8"/>')
        p.append(f'<line x1="{px}" y1="44" x2="{px}" y2="182" stroke="#d4ad52" stroke-width="1.6"/>')
        p.append(f'<rect x="{px-9}" y="178" width="18" height="10" fill="url(#brassH)" stroke="#3a260a" stroke-width="1.5"/>')
    # Geometric chevron arch brackets
    for x0, x1 in ((35, 91), (101, 187), (197, 253)):
        mx = (x0 + x1) / 2
        p.append(f'<polyline points="{x0},66 {mx},44 {x1},66" fill="none" stroke="#d9b45c" stroke-width="2"/>')
    # Hanging botanical ivy garlands
    for vx, ln in ((50, 48), (122, 62), (168, 46), (236, 56)):
        for seg in range(ln // 8):
            y = 44 + seg * 8
            dx = 4 if seg % 2 == 0 else -4
            p.append(f'<ellipse cx="{vx+dx}" cy="{y}" rx="6" ry="3.5" fill="#2b7a5d"/>')
    # Warm glowing Art Deco festoon globes
    for x0, x1 in ((32, 94), (98, 190), (194, 256)):
        for i in range(4):
            t = (i + 0.5) / 4
            gx = x0 + (x1 - x0) * t
            gy = 54 + math.sin(t * math.pi) * 16
            p.append(f'<circle cx="{gx:.1f}" cy="{gy:.1f}" r="11" fill="url(#lampGlow)"/>')
            p.append(f'<circle cx="{gx:.1f}" cy="{gy:.1f}" r="4.5" fill="#fff2be" stroke="#b58932" stroke-width="1"/>')
    # Center Art Deco urn planter
    p.append('''
    <g transform="translate(144,158)">
      <ellipse cx="-16" cy="-22" rx="14" ry="14" fill="#1e5c48"/>
      <ellipse cx="0" cy="-30" rx="18" ry="16" fill="#2f8567"/>
      <ellipse cx="16" cy="-22" rx="14" ry="14" fill="#1a4f3e"/>
      <circle cx="0" cy="-36" r="5" fill="#d94e5a"/>
      <polygon points="-32,-8 32,-8 25,28 -25,28" fill="#223634" stroke="#111c1b" stroke-width="2"/>
      <rect x="-36" y="-14" width="72" height="8" fill="url(#brassH)" stroke="#3e2a0c" stroke-width="1.6"/>
    </g>
    ''')
    return svg_doc(288, 192, '\n'.join(p))


# ==================== 7. ART DECO ENAMEL MARKERS (128x128) ====================

def marker_shell(enamel_top: str, enamel_bot: str, inner_svg: str) -> str:
    """Cloisonné enamel & brushed-brass octagonal/circular Art Deco medallion."""
    extra = f"""
    <linearGradient id="enG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{enamel_top}"/>
      <stop offset="100%" stop-color="{enamel_bot}"/>
    </linearGradient>
    """
    body = f'''
    <circle cx="64" cy="67" r="54" fill="#060b0b" fill-opacity="0.45"/>
    <polygon points="{octagon_points(64, 64, 56, 56, 0.29)}" fill="url(#brassDiag)" stroke="#3e2a0c" stroke-width="2.8"/>
    <polygon points="{octagon_points(64, 64, 48, 48, 0.29)}" fill="url(#enG)" stroke="#f6e3a4" stroke-width="1.8"/>
    {sunburst_rays(64, 64, 16, 46, 12, '#f5df9c', 0.18, 1.2)}
    {inner_svg}
    '''
    return svg_doc(128, 128, body, extra)


def gen_markers() -> None:
    # 1. Fuite (sapphire enamel + stylized Art Deco golden-ivory water drop)
    render_svg(marker_shell('#2c6b8f', '#13354a', '''
      <path d="M64,26 C64,26 88,58 88,75 C88,89 77,98 64,98 C51,98 40,89 40,75 C40,58 64,26 64,26 Z"
            fill="#f7eed8" stroke="#162d3d" stroke-width="3"/>
      <path d="M54,74 C54,82 59,88 64,89" fill="none" stroke="#4ba1cc" stroke-width="4" stroke-linecap="round"/>
      <circle cx="54" cy="64" r="3" fill="#4ba1cc"/>
    '''), 'marker_fuite.png', 128, 128)

    # 2. Colis (warm amber-mahogany enamel + ribboned parcel)
    render_svg(marker_shell('#b56e28', '#5e320e', '''
      <polygon points="36,48 64,34 92,48 92,84 64,98 36,84" fill="#f2dfc0" stroke="#3b220d" stroke-width="2.8"/>
      <polygon points="36,48 64,62 92,48 64,34" fill="#faf0dc" stroke="#3b220d" stroke-width="2.2"/>
      <line x1="64" y1="62" x2="64" y2="98" stroke="#3b220d" stroke-width="2.4"/>
      <line x1="50" y1="41" x2="78" y2="55" stroke="#a8202c" stroke-width="5"/>
      <line x1="78" y1="55" x2="78" y2="91" stroke="#a8202c" stroke-width="5"/>
    '''), 'marker_colis.png', 128, 128)

    # 3. Dispute (ruby enamel + Art Deco exclamation / lightning crest)
    render_svg(marker_shell('#bd2b39', '#611019', '''
      <polygon points="56,30 72,30 68,74 60,74" fill="#faf0d8" stroke="#3d090f" stroke-width="2.6"/>
      <polygon points="64,80 73,89 64,98 55,89" fill="#f2d27a" stroke="#3d090f" stroke-width="2.4"/>
    '''), 'marker_dispute.png', 128, 128)

    # 4. Chat (royal plum enamel + sleek Egyptian/Art Deco stylized cat silhouette)
    render_svg(marker_shell('#6d3f78', '#33193b', '''
      <path d="M44,88 L44,54 L48,36 L58,48 L70,48 L80,36 L84,54 L84,88 Z"
            fill="#f7ecd4" stroke="#241029" stroke-width="2.8" stroke-linejoin="round"/>
      <polygon points="52,62 60,64 54,68" fill="#1a121f"/>
      <polygon points="76,62 68,64 74,68" fill="#1a121f"/>
      <polygon points="64,70 68,74 60,74" fill="#c44558"/>
      <line x1="36" y1="70" x2="50" y2="72" stroke="#241029" stroke-width="2"/>
      <line x1="36" y1="76" x2="50" y2="76" stroke="#241029" stroke-width="2"/>
      <line x1="92" y1="70" x2="78" y2="72" stroke="#241029" stroke-width="2"/>
      <line x1="92" y1="76" x2="78" y2="76" stroke="#241029" stroke-width="2"/>
    '''), 'marker_chat.png', 128, 128)

    # 5. Facture (emerald enamel + Art Deco ledger / franc coin emblem)
    render_svg(marker_shell('#1d7058', '#0d382c', '''
      <rect x="40" y="30" width="48" height="66" rx="3" fill="#faf0d7" stroke="#122b23" stroke-width="2.8"/>
      <line x1="49" y1="45" x2="79" y2="45" stroke="#18473a" stroke-width="3.5"/>
      <line x1="49" y1="57" x2="79" y2="57" stroke="#9e7629" stroke-width="3"/>
      <line x1="49" y1="69" x2="70" y2="69" stroke="#18473a" stroke-width="3"/>
      <circle cx="74" cy="82" r="10" fill="url(#brassV)" stroke="#3a270b" stroke-width="2"/>
    '''), 'marker_facture.png', 128, 128)

    # 6. Automate (copper-bronze enamel + Art Deco brass gear & automaton head)
    render_svg(marker_shell('#a85925', '#4f240c', '''
      <circle cx="64" cy="64" r="26" fill="url(#brassV)" stroke="#301808" stroke-width="2.8"/>
      <circle cx="64" cy="64" r="12" fill="#3a1c0a" stroke="#f6e3a4" stroke-width="2"/>
      <rect x="59" y="28" width="10" height="12" fill="url(#brassH)" stroke="#301808" stroke-width="2"/>
      <rect x="59" y="88" width="10" height="12" fill="url(#brassH)" stroke="#301808" stroke-width="2"/>
      <rect x="28" y="59" width="12" height="10" fill="url(#brassV)" stroke="#301808" stroke-width="2"/>
      <rect x="88" y="59" width="12" height="10" fill="url(#brassV)" stroke="#301808" stroke-width="2"/>
    '''), 'marker_automate.png', 128, 128)

    # 7. Telescope (midnight indigo enamel + brass spyglass & Art Deco star)
    render_svg(marker_shell('#243c6e', '#101d3b', '''
      <g transform="rotate(-26 64 64)">
        <rect x="30" y="56" width="56" height="14" rx="2" fill="url(#brassV)" stroke="#1b1407" stroke-width="2.4"/>
        <rect x="78" y="53" width="18" height="20" rx="2" fill="url(#brassH)" stroke="#1b1407" stroke-width="2.4"/>
        <rect x="24" y="58" width="10" height="10" fill="#d9b45c" stroke="#1b1407" stroke-width="2"/>
      </g>
      <line x1="60" y1="68" x2="44" y2="96" stroke="#f0d586" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="60" y1="68" x2="76" y2="96" stroke="#f0d586" stroke-width="3.5" stroke-linecap="round"/>
      ''' + deco_star(88, 38, 12, '#faf0c8', 0.96)), 'marker_telescope.png', 128, 128)


def main() -> None:
    render_svg(build_panorama('night'), 'background.png', 1280, 720)
    render_svg(build_panorama('dusk'), 'background_dusk.png', 1280, 720)
    render_svg(build_panorama('day'), 'background_day.png', 1280, 720)
    render_svg(build_facade(), 'facade.png', 512, 512)
    render_svg(build_logo(), 'logo.png', 320, 320)
    render_svg(build_lobby_ground(), 'lobby_ground.png', 320, 360)
    render_svg(build_stairwell(0), 'lobby_stair.png', 320, 360)
    render_svg(build_stairwell(1), 'stair_lvl1.png', 320, 360)
    render_svg(build_stairwell(2), 'stair_lvl2.png', 320, 360)
    render_svg(build_stairwell(3), 'stair_lvl3.png', 320, 360)
    render_svg(build_light_lvl1(), 'light_lvl1.png', 96, 96)
    render_svg(build_light_lvl2(), 'light_lvl2.png', 128, 128)
    render_svg(build_light_lvl3(), 'light_lvl3.png', 160, 160)
    render_svg(build_roof_lvl1(), 'roof_lvl1.png', 192, 112)
    render_svg(build_roof_lvl2(), 'roof_lvl2.png', 224, 144)
    render_svg(build_roof_lvl3(), 'roof_lvl3.png', 288, 192)
    gen_markers()


if __name__ == '__main__':
    main()
