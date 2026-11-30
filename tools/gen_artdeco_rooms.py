#!/usr/bin/env python3
"""Generates all 20 bespoke 1925-1935 Art Deco apartment interiors (512x360):
   - room_0..7.png : redesigned base resident interiors
   - room_<pool_id>.png : 12 brand new interiors for residents_pool.json
"""
import math
from artdeco_common import PAL, deco_star, octagon_points, render_svg, sunburst_rays, svg_doc


# ==================== ROOM SHELL & SHARED FURNITURE ====================

def room_shell(wall_top: str, wall_bot: str, side_col: str, floor_top: str, floor_bot: str,
               motif: str = 'fan', motif_col: str = '#d4ad52', trim_col: str = '#e5c675',
               content: str = '', extra_defs: str = '') -> str:
    """512x360 architectural perspective room shell with Art Deco moldings & parquet."""
    defs = f"""
    <linearGradient id="wallG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{wall_top}"/>
      <stop offset="100%" stop-color="{wall_bot}"/>
    </linearGradient>
    <linearGradient id="ceilG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#1d140e"/>
      <stop offset="100%" stop-color="{side_col}"/>
    </linearGradient>
    <linearGradient id="flrG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="{floor_top}"/>
      <stop offset="100%" stop-color="{floor_bot}"/>
    </linearGradient>
    <clipPath id="backWallClip"><rect x="46" y="40" width="420" height="252"/></clipPath>
    <clipPath id="floorClip"><polygon points="46,292 466,292 512,360 0,360"/></clipPath>
    {extra_defs}
    """
    p = [
        # Ceiling trapezoid
        '<polygon points="0,0 512,0 466,40 46,40" fill="url(#ceilG)"/>',
        # Left & right perspective walls
        f'<polygon points="0,0 46,40 46,292 0,360" fill="{side_col}"/>',
        f'<polygon points="512,0 466,40 466,292 512,360" fill="{side_col}"/>',
        # Side wall subtle shadow gradient overlay
        '<polygon points="0,0 46,40 46,292 0,360" fill="#000" fill-opacity="0.16"/>',
        '<polygon points="512,0 466,40 466,292 512,360" fill="#000" fill-opacity="0.22"/>',
        # Back wall
        '<rect x="46" y="40" width="420" height="252" fill="url(#wallG)"/>',
    ]

    # Authentic Art Deco subtle geometric wallpaper pattern clipped to back wall
    p.append(f'<g clip-path="url(#backWallClip)" stroke="{motif_col}" stroke-opacity="0.18" fill="none" stroke-width="1.2">')
    if motif == 'fan':
        for row in range(5):
            for col in range(8):
                cx = 46 + col * 60 + (30 if row % 2 else 0)
                cy = 74 + row * 52
                for r in (14, 24, 34):
                    p.append(f'<path d="M{cx-r},{cy} A{r},{r} 0 0,1 {cx+r},{cy}"/>')
    elif motif == 'chevron':
        for y in range(44, 292, 34):
            pts = ' '.join(f'{46+i*28},{y + (0 if i%2==0 else 16)}' for i in range(16))
            p.append(f'<polyline points="{pts}"/>')
    elif motif == 'flute':
        for x in range(60, 464, 26):
            p.append(f'<line x1="{x}" y1="44" x2="{x}" y2="288"/>')
        p.append('<rect x="56" y="52" width="400" height="226" stroke-width="1.6"/>')
    elif motif == 'diamond':
        for row in range(5):
            for col in range(9):
                cx = 64 + col * 48
                cy = 68 + row * 52
                p.append(f'<polygon points="{cx},{cy-22} {cx+20},{cy} {cx},{cy+22} {cx-20},{cy}"/>')
    p.append('</g>')

    # Stepped Art Deco crown cornice & baseboard molding
    p.append(f'<rect x="44" y="38" width="424" height="7" fill="{trim_col}" stroke="#2b1e12" stroke-width="1.2"/>')
    p.append(f'<line x1="46" y1="50" x2="466" y2="50" stroke="{trim_col}" stroke-opacity="0.55" stroke-width="1.2"/>')
    # Chair rail / dado molding
    p.append(f'<line x1="46" y1="226" x2="466" y2="226" stroke="{trim_col}" stroke-opacity="0.38" stroke-width="1.5"/>')
    p.append('<rect x="46" y="227" width="420" height="65" fill="#0d0906" fill-opacity="0.14"/>')
    # Baseboard
    p.append(f'<rect x="44" y="282" width="424" height="11" fill="{trim_col}" stroke="#2b1e12" stroke-width="1.3"/>')
    p.append(f'<polygon points="0,350 46,282 46,293 0,360" fill="{trim_col}" stroke="#2b1e12" stroke-width="1"/>')
    p.append(f'<polygon points="512,350 466,282 466,293 512,360" fill="{trim_col}" stroke="#2b1e12" stroke-width="1"/>')

    # Perspective walnut/oak parquet floor
    p.append('<polygon points="46,292 466,292 512,360 0,360" fill="url(#flrG)"/>')
    p.append('<g clip-path="url(#floorClip)" stroke="#24150c" stroke-opacity="0.42" stroke-width="1.2">')
    for y in (306, 322, 340):
        p.append(f'<line x1="0" y1="{y}" x2="512" y2="{y}"/>')
    for i in range(11):
        xt = 46 + i * 42
        xb = -20 + i * 55
        p.append(f'<line x1="{xt}" y1="292" x2="{xb}" y2="360"/>')
    p.append('</g>')
    p.append('<line x1="46" y1="292" x2="466" y2="292" stroke="#1b120b" stroke-width="1.6"/>')
    p.append('<line x1="46" y1="40" x2="46" y2="292" stroke="#1b120b" stroke-width="1.4" stroke-opacity="0.6"/>')
    p.append('<line x1="466" y1="40" x2="466" y2="292" stroke="#1b120b" stroke-width="1.4" stroke-opacity="0.6"/>')

    p.append(content)
    return svg_doc(512, 360, '\n'.join(p), defs)


def deco_window(x: int, y: int, w: int = 104, h: int = 124, curtains: str | None = '#6e2830',
                sky: str = 'night', warm: bool = False) -> str:
    """Tall Parisian 1925 leaded-glass Art Deco window with stepped mullions & curtains."""
    pane_fill = 'url(#glassWarm)' if warm else 'url(#glassNight)'
    s = [
        f'<rect x="{x-4}" y="{y-4}" width="{w+8}" height="{h+8}" fill="#2b1c12" stroke="#c89f48" stroke-width="2"/>',
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{pane_fill}"/>',
    ]
    if not warm:
        # Distant Art Deco night silhouettes & stars visible outside
        s.append(f'<rect x="{x+8}" y="{y+h-52}" width="{w*0.34:.0f}" height="52" fill="#071316"/>')
        s.append(f'<rect x="{x+w*0.48:.0f}" y="{y+h-40}" width="{w*0.42:.0f}" height="40" fill="#09181b"/>')
        s.append(f'<rect x="{x+16}" y="{y+h-36}" width="8" height="11" fill="#f3cd74" fill-opacity="0.85"/>')
        s.append(f'<rect x="{x+w*0.64:.0f}" y="{y+h-26}" width="8" height="10" fill="#f3cd74" fill-opacity="0.85"/>')
        s.append(deco_star(x + w * 0.28, y + 26, 4.5, '#f8e9b8', 0.9))
        s.append(deco_star(x + w * 0.72, y + 36, 3.8, '#f8e9b8', 0.85))
    # Stepped Art Deco brass/wood window mullions
    mx = x + w / 2
    my = y + h * 0.54
    s.append(f'<line x1="{mx}" y1="{y}" x2="{mx}" y2="{y+h}" stroke="#d9b76a" stroke-width="2.6"/>')
    s.append(f'<line x1="{x}" y1="{my:.0f}" x2="{x+w}" y2="{my:.0f}" stroke="#d9b76a" stroke-width="2.6"/>')
    s.append(f'<polyline points="{x},{y+26} {mx},{y+6} {x+w},{y+26}" fill="none" stroke="#d9b76a" stroke-width="1.8"/>')
    # Curtains with brass rod & finials
    if curtains:
        s.append(f'<path d="M{x-6},{y-6} L{x+24},{y-6} Q{x+16},{y+h*0.55:.0f} {x+6},{y+h+6} L{x-6},{y+h+6} Z" fill="{curtains}" stroke="#1c1410" stroke-width="1.6"/>')
        s.append(f'<path d="M{x+w+6},{y-6} L{x+w-24},{y-6} Q{x+w-16},{y+h*0.55:.0f} {x+w-6},{y+h+6} L{x+w+6},{y+h+6} Z" fill="{curtains}" stroke="#1c1410" stroke-width="1.6"/>')
        s.append(f'<line x1="{x-14}" y1="{y-7}" x2="{x+w+14}" y2="{y-7}" stroke="#deb962" stroke-width="4.5" stroke-linecap="round"/>')
        s.append(f'<circle cx="{x-15}" cy="{y-7}" r="4.5" fill="url(#brassV)" stroke="#3b260a" stroke-width="1.2"/>')
        s.append(f'<circle cx="{x+w+15}" cy="{y-7}" r="4.5" fill="url(#brassV)" stroke="#3b260a" stroke-width="1.2"/>')
    # Window sill
    s.append(f'<rect x="{x-8}" y="{y+h+2}" width="{w+16}" height="8" rx="2" fill="url(#walnutH)" stroke="#1d120b" stroke-width="1.5"/>')
    return '\n'.join(s)


def deco_rug(x: int, y: int, w: int, h: int, bg: str, border: str, accent: str = '#e3be68') -> str:
    """Perspective geometric Art Deco woven carpet on the floor."""
    dx = 16
    pts = f'{x+dx},{y} {x+w-dx},{y} {x+w},{y+h} {x},{y+h}'
    in_pts = f'{x+dx+12},{y+7} {x+w-dx-12},{y+7} {x+w-14},{y+h-7} {x+14},{y+h-7}'
    return f'''
    <polygon points="{pts}" fill="{bg}" stroke="#1a120b" stroke-width="1.8"/>
    <polygon points="{in_pts}" fill="{border}" stroke="{accent}" stroke-width="1.5"/>
    <line x1="{x+dx+26}" y1="{y+h/2:.1f}" x2="{x+w-dx-26}" y2="{y+h/2:.1f}" stroke="{accent}" stroke-opacity="0.55" stroke-width="1.2"/>
    '''


def club_chair(x: int, y: int, col: str, dark: str, w: int = 84) -> str:
    """Ruhlmann-inspired 1925 scalloped velvet club armchair grounded at y."""
    h = 92
    top = y - h
    return f'''
    <g>
      <ellipse cx="{x+w/2}" cy="{y+2}" rx="{w*0.46}" ry="6" fill="#090705" fill-opacity="0.35"/>
      <!-- Walnut tapered legs with brass sabots -->
      <rect x="{x+10}" y="{y-16}" width="7" height="18" fill="#3a2214" stroke="#180e08" stroke-width="1.4"/>
      <rect x="{x+w-17}" y="{y-16}" width="7" height="18" fill="#3a2214" stroke="#180e08" stroke-width="1.4"/>
      <rect x="{x+10}" y="{y-4}" width="7" height="6" fill="#d4ad52"/>
      <rect x="{x+w-17}" y="{y-4}" width="7" height="6" fill="#d4ad52"/>
      <!-- Scalloped fluted backrest -->
      <path d="M{x+8},{y-34} L{x+10},{top+16} Q{x+w/2},{top-6} {x+w-10},{top+16} L{x+w-8},{y-34} Z"
            fill="{col}" stroke="#1b1410" stroke-width="2"/>
      <line x1="{x+w*0.32:.0f}" y1="{top+10}" x2="{x+w*0.32:.0f}" y2="{y-36}" stroke="{dark}" stroke-width="1.6" stroke-opacity="0.55"/>
      <line x1="{x+w*0.50:.0f}" y1="{top+6}" x2="{x+w*0.50:.0f}" y2="{y-36}" stroke="{dark}" stroke-width="1.6" stroke-opacity="0.55"/>
      <line x1="{x+w*0.68:.0f}" y1="{top+10}" x2="{x+w*0.68:.0f}" y2="{y-36}" stroke="{dark}" stroke-width="1.6" stroke-opacity="0.55"/>
      <!-- Seat cushion -->
      <rect x="{x+12}" y="{y-42}" width="{w-24}" height="24" rx="5" fill="{col}" stroke="#1b1410" stroke-width="1.8"/>
      <rect x="{x+14}" y="{y-24}" width="{w-28}" height="10" fill="{dark}" stroke="#1b1410" stroke-width="1.5"/>
      <!-- Curved arms -->
      <rect x="{x}" y="{y-50}" width="16" height="38" rx="6" fill="{dark}" stroke="#1b1410" stroke-width="1.8"/>
      <rect x="{x+w-16}" y="{y-50}" width="16" height="38" rx="6" fill="{dark}" stroke="#1b1410" stroke-width="1.8"/>
    </g>
    '''


def deco_sofa(x: int, y: int, w: int, col: str, dark: str, cushion: str = '#f2deb0') -> str:
    """1928 Parisian stepped-back velvet Art Deco sofa grounded at y."""
    top = y - 78
    return f'''
    <g>
      <ellipse cx="{x+w/2}" cy="{y+2}" rx="{w*0.48}" ry="7" fill="#090705" fill-opacity="0.34"/>
      <rect x="{x+12}" y="{y-14}" width="7" height="16" fill="#3a2214" stroke="#180e08" stroke-width="1.3"/>
      <rect x="{x+w-19}" y="{y-14}" width="7" height="16" fill="#3a2214" stroke="#180e08" stroke-width="1.3"/>
      <path d="M{x+10},{y-30} L{x+10},{top+14} L{x+28},{top+14} L{x+36},{top} L{x+w-36},{top} L{x+w-28},{top+14} L{x+w-10},{top+14} L{x+w-10},{y-30} Z"
            fill="{col}" stroke="#1a120d" stroke-width="2"/>
      <rect x="{x+14}" y="{y-38}" width="{w-28}" height="24" rx="4" fill="{col}" stroke="#1a120d" stroke-width="1.8"/>
      <rect x="{x+16}" y="{y-19}" width="{w-32}" height="9" fill="url(#brassH)" stroke="#38250b" stroke-width="1.2"/>
      <rect x="{x}" y="{y-50}" width="18" height="38" rx="6" fill="{dark}" stroke="#1a120d" stroke-width="1.8"/>
      <rect x="{x+w-18}" y="{y-50}" width="18" height="38" rx="6" fill="{dark}" stroke="#1a120d" stroke-width="1.8"/>
      <!-- Accent velvet pillows -->
      <rect x="{x+24}" y="{y-58}" width="24" height="22" rx="4" fill="{cushion}" stroke="#1a120d" stroke-width="1.5"/>
      <rect x="{x+w-48}" y="{y-58}" width="24" height="22" rx="4" fill="{cushion}" stroke="#1a120d" stroke-width="1.5"/>
    </g>
    '''


def deco_credenza(x: int, y: int, w: int = 86, h: int = 62) -> str:
    """Walnut & brass-inlaid Art Deco sideboard grounded at y."""
    top = y - h
    return f'''
    <g>
      <rect x="{x+8}" y="{y-10}" width="6" height="12" fill="#2b190e"/>
      <rect x="{x+w-14}" y="{y-10}" width="6" height="12" fill="#2b190e"/>
      <rect x="{x}" y="{top}" width="{w}" height="{h-8}" rx="3" fill="url(#walnutV)" stroke="#1b1008" stroke-width="2"/>
      <rect x="{x-3}" y="{top-4}" width="{w+6}" height="7" rx="2" fill="url(#brassH)" stroke="#38250b" stroke-width="1.4"/>
      <rect x="{x+7}" y="{top+8}" width="{w/2-10:.0f}" height="{h-24}" fill="#442919" stroke="#d4ad52" stroke-width="1.3"/>
      <rect x="{x+w/2+3:.0f}" y="{top+8}" width="{w/2-10:.0f}" height="{h-24}" fill="#442919" stroke="#d4ad52" stroke-width="1.3"/>
      <circle cx="{x+w/2-6:.0f}" cy="{top+h*0.44:.0f}" r="3" fill="url(#brassV)"/>
      <circle cx="{x+w/2+6:.0f}" cy="{top+h*0.44:.0f}" r="3" fill="url(#brassV)"/>
    </g>
    '''


def table_lamp(cx: float, base_y: float, scale: float = 1.0) -> str:
    """Glowing frosted-glass & brass 1925 Art Deco table lamp."""
    return f'''
    <g transform="translate({cx},{base_y}) scale({scale})">
      <circle cx="0" cy="-28" r="56" fill="url(#lampGlow)"/>
      <rect x="-12" y="-6" width="24" height="6" rx="2" fill="url(#brassH)" stroke="#2e1e09" stroke-width="1.4"/>
      <polygon points="-4,-6 4,-6 6,-22 -6,-22" fill="url(#brassV)" stroke="#2e1e09" stroke-width="1.4"/>
      <polygon points="-20,-20 20,-20 13,-42 -13,-42" fill="url(#glassWarm)" stroke="#4c3310" stroke-width="1.8"/>
      <line x1="-8" y1="-20" x2="-5" y2="-42" stroke="#c89f48" stroke-width="1.2"/>
      <line x1="8" y1="-20" x2="5" y2="-42" stroke="#c89f48" stroke-width="1.2"/>
    </g>
    '''


def floor_lamp(cx: float, base_y: float, h: int = 128) -> str:
    """Tall fluted brass Art Deco torchiere / floor lamp."""
    top = base_y - h
    return f'''
    <g>
      <circle cx="{cx}" cy="{top+14}" r="62" fill="url(#lampGlow)"/>
      <ellipse cx="{cx}" cy="{base_y}" rx="16" ry="5" fill="url(#brassH)" stroke="#2e1e09" stroke-width="1.5"/>
      <rect x="{cx-2.5}" y="{top+18}" width="5" height="{h-18}" fill="url(#brassH)" stroke="#2e1e09" stroke-width="1.2"/>
      <polygon points="{cx-22},{top+22} {cx+22},{top+22} {cx+14},{top-2} {cx-14},{top-2}" fill="url(#glassWarm)" stroke="#4c3310" stroke-width="1.8"/>
    </g>
    '''


def deco_palm(cx: float, base_y: float, scale: float = 1.0) -> str:
    """Potted kentia palm / fern in a stepped Art Deco brass-rimmed urn."""
    return f'''
    <g transform="translate({cx},{base_y}) scale({scale})">
      <ellipse cx="0" cy="2" rx="16" ry="4.5" fill="#090705" fill-opacity="0.32"/>
      <path d="M0,-32 Q-26,-60 -32,-44 Q-16,-44 0,-32 Z" fill="#1e5e49" stroke="#102b22" stroke-width="1.2"/>
      <path d="M0,-32 Q26,-60 32,-44 Q16,-44 0,-32 Z" fill="#2c7a5f" stroke="#102b22" stroke-width="1.2"/>
      <path d="M0,-32 Q-18,-76 -6,-74 Q-4,-52 0,-32 Z" fill="#256d54" stroke="#102b22" stroke-width="1.2"/>
      <path d="M0,-32 Q18,-76 6,-74 Q4,-52 0,-32 Z" fill="#378f70" stroke="#102b22" stroke-width="1.2"/>
      <path d="M0,-32 Q0,-82 4,-66 Q2,-48 0,-32 Z" fill="#42a380"/>
      <polygon points="-15,-34 15,-34 11,0 -11,0" fill="#133832" stroke="#0b1f1c" stroke-width="1.8"/>
      <rect x="-17" y="-38" width="34" height="6" rx="1.5" fill="url(#brassH)" stroke="#3a260a" stroke-width="1.4"/>
      <polyline points="-9,-10 0,-24 9,-10" fill="none" stroke="#e4c26c" stroke-width="1.5"/>
    </g>
    '''


def bookcase(x: int, y: int, w: int = 84, h: int = 152, palette=None) -> str:
    """Mahogany stepped Art Deco bookcase stocked with leather-bound volumes."""
    top = y - h
    cols = palette or ['#8f2930', '#1d564a', '#c9973b', '#2b4a6f', '#6b3b5b', '#a85a2a']
    s = [
        f'<rect x="{x}" y="{top}" width="{w}" height="{h}" rx="3" fill="url(#walnutV)" stroke="#1b1008" stroke-width="2"/>',
        f'<rect x="{x-4}" y="{top-5}" width="{w+8}" height="8" rx="2" fill="url(#brassH)" stroke="#36240a" stroke-width="1.4"/>',
    ]
    rows = 4
    rh = (h - 24) // rows
    for r in range(rows):
        sy = top + 10 + r * rh
        s.append(f'<rect x="{x+7}" y="{sy}" width="{w-14}" height="{rh-6}" fill="#2b190f" stroke="#78502e" stroke-width="1"/>')
        bx = x + 10
        idx = r * 5
        while bx < x + w - 18:
            bw = 9 + ((idx * 3) % 5)
            bh = rh - 12 - ((idx * 7) % 7)
            col = cols[idx % len(cols)]
            s.append(f'<rect x="{bx}" y="{sy+rh-6-bh}" width="{bw}" height="{bh}" fill="{col}" stroke="#160f0a" stroke-width="1"/>')
            s.append(f'<line x1="{bx+2}" y1="{sy+rh-4-bh}" x2="{bx+bw-2}" y2="{sy+rh-4-bh}" stroke="#ebd083" stroke-width="1"/>')
            bx += bw + 2
            idx += 1
    return '\n'.join(s)


def framed_art(x: int, y: int, w: int, h: int, bg: str, inner: str) -> str:
    return f'''
    <g>
      <rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#brassDiag)" stroke="#2e1e09" stroke-width="1.8"/>
      <rect x="{x+4}" y="{y+4}" width="{w-8}" height="{h-8}" fill="{bg}" stroke="#1c1510" stroke-width="1"/>
      {inner}
    </g>
    '''


def fireplace(x: int, y: int, w: int = 96, h: int = 98, marble: str = '#e6d8be', dark_marble: str = '#c9b490') -> str:
    """Stepped 1925 Art Deco marble fireplace with glowing hearth."""
    top = y - h
    return f'''
    <g>
      <rect x="{x-6}" y="{top}" width="{w+12}" height="10" rx="2" fill="{marble}" stroke="#241c14" stroke-width="1.8"/>
      <rect x="{x}" y="{top+10}" width="{w}" height="{h-10}" fill="{marble}" stroke="#241c14" stroke-width="1.8"/>
      <rect x="{x+10}" y="{top+20}" width="{w-20}" height="{h-20}" fill="{dark_marble}" stroke="#8a724e" stroke-width="1.4"/>
      <rect x="{x+18}" y="{top+30}" width="{w-36}" height="{h-30}" fill="#1a1412" stroke="#deb962" stroke-width="2"/>
      <!-- Warm glowing hearth flames -->
      <circle cx="{x+w/2}" cy="{y-22}" r="36" fill="url(#lampGlow)"/>
      <path d="M{x+w/2},{y-44} Q{x+w/2+16},{y-22} {x+w/2+11},{y-4} L{x+w/2-11},{y-4} Q{x+w/2-16},{y-22} {x+w/2},{y-44} Z" fill="#e87a24"/>
      <path d="M{x+w/2},{y-30} Q{x+w/2+9},{y-16} {x+w/2+6},{y-4} L{x+w/2-6},{y-4} Q{x+w/2-9},{y-16} {x+w/2},{y-30} Z" fill="#ffe180"/>
      <!-- Brass fireplace grate -->
      <line x1="{x+22}" y1="{y-4}" x2="{x+w-22}" y2="{y-4}" stroke="#deb962" stroke-width="3"/>
    </g>
    '''


def sunburst_mirror(cx: int, cy: int, r: int = 24) -> str:
    return (
        sunburst_rays(cx, cy, r - 2, r + 18, 16, '#e5c16a', 0.92, 2.0)
        + f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#brassDiag)" stroke="#36240a" stroke-width="2"/>'
        + f'<circle cx="{cx}" cy="{cy}" r="{r-5}" fill="#9ab8b4" fill-opacity="0.72" stroke="#f5df9c" stroke-width="1.2"/>'
        + f'<line x1="{cx-10}" y1="{cy+10}" x2="{cx+10}" y2="{cy-10}" stroke="#fff" stroke-opacity="0.55" stroke-width="3"/>'
    )


# ==================== 8 BASE INTERIORS (room_0..7 + room_<id>) ====================

def render_base_room(idx: int, res_id: str, svg: str) -> None:
    render_svg(svg, f'room_{idx}.png', 512, 360)
    render_svg(svg, f'room_{res_id}.png', 512, 360)


def gen_base_rooms() -> None:
    # 0. mme_dubois — Retired schoolmistress & council president (mid, home, normal)
    c0 = '\n'.join([
        deco_window(234, 66, 102, 120, curtains='#78222e'),
        framed_art(68, 72, 64, 66, '#f5ead0', '<text x="100" y="96" text-anchor="middle" font-family="Georgia,serif" font-size="8.5" font-weight="bold" fill="#2b1e12">RÈGLEMENT</text><line x1="80" y1="104" x2="120" y2="104" stroke="#8f2b34" stroke-width="1.5"/><line x1="82" y1="112" x2="118" y2="112" stroke="#59432d" stroke-width="1.2"/><line x1="82" y1="119" x2="114" y2="119" stroke="#59432d" stroke-width="1.2"/><line x1="82" y1="126" x2="110" y2="126" stroke="#59432d" stroke-width="1.2"/>'),
        framed_art(142, 74, 52, 64, '#f2e4c4', '<circle cx="168" cy="106" r="14" fill="#184d43"/><line x1="154" y1="106" x2="182" y2="106" stroke="#d4ad52" stroke-width="2"/>'),
        framed_art(374, 76, 56, 66, '#0f2e2a', '<rect x="384" y="88" width="16" height="42" fill="#c89f48"/><rect x="404" y="98" width="16" height="32" fill="#a8202c"/>'),
        deco_rug(106, 304, 300, 44, '#6e2028', '#8f3038'),
        club_chair(64, 298, '#9e2b36', '#6b1a22', 88),
        deco_credenza(168, 294, 86, 56),
        table_lamp(188, 234, 0.90),
        # Stacked council ledgers + porcelain teapot
        '<rect x="208" y="226" width="24" height="7" fill="#1b5448" stroke="#14100c" stroke-width="1"/>',
        '<rect x="210" y="219" width="22" height="7" fill="#9c2932" stroke="#14100c" stroke-width="1"/>',
        '<ellipse cx="242" cy="227" rx="8" ry="6" fill="#f7f0dd" stroke="#785e36" stroke-width="1.3"/><path d="M249,225 Q254,225 253,230" fill="none" stroke="#c89f48" stroke-width="1.5"/>',
        deco_palm(416, 298, 1.05),
    ])
    render_base_room(0, 'mme_dubois', room_shell('#c98e46', '#9a6328', '#6b4218', '#6c4223', '#3e2310', 'fan', '#f8e3a6', '#e6c575', c0))

    # 1. lucas — 3rd-year med student, pasta, coffee, failed playlists (poor, day, comique)
    c1 = '\n'.join([
        deco_window(314, 64, 114, 126, curtains='#495d70', warm=True),
        # Anatomical medical chart on wall
        framed_art(66, 68, 60, 78, '#f5ebd1', '''
          <ellipse cx="96" cy="96" rx="10" ry="12" fill="none" stroke="#7a2a2a" stroke-width="1.8"/>
          <line x1="96" y1="108" x2="96" y2="132" stroke="#2c3a47" stroke-width="2.4"/>
          <line x1="86" y1="114" x2="106" y2="114" stroke="#2c3a47" stroke-width="1.6"/>
          <line x1="88" y1="120" x2="104" y2="120" stroke="#2c3a47" stroke-width="1.6"/>
          <line x1="90" y1="126" x2="102" y2="126" stroke="#2c3a47" stroke-width="1.6"/>
        '''),
        framed_art(134, 80, 44, 54, '#1d2d3a', '<circle cx="156" cy="107" r="13" fill="#171717" stroke="#e6bd64" stroke-width="1.5"/><circle cx="156" cy="107" r="4" fill="#c44943"/>'),
        deco_rug(118, 304, 286, 42, '#2d4759', '#3f6278', '#b89a5a'),
        bookcase(194, 292, 86, 146),
        # Cluttered student desk: banker's lamp, open anatomy textbook, moka coffee pot, mug & pasta box!
        '''<g>
          <rect x="60" y="232" width="122" height="8" fill="url(#walnutH)" stroke="#1b1008" stroke-width="1.6"/>
          <rect x="66" y="240" width="8" height="54" fill="#3a2214" stroke="#1b1008" stroke-width="1.3"/>
          <rect x="144" y="240" width="32" height="54" fill="url(#walnutV)" stroke="#1b1008" stroke-width="1.5"/>
          <circle cx="84" cy="212" r="44" fill="url(#lampGlow)"/>
          <rect x="78" y="226" width="14" height="6" fill="url(#brassH)"/>
          <line x1="85" y1="226" x2="85" y2="210" stroke="#deb962" stroke-width="3"/>
          <polygon points="71,212 99,212 94,200 76,200" fill="#237a5b" stroke="#0d2b21" stroke-width="1.6"/>
          <!-- Open medical book -->
          <polygon points="104,232 126,227 148,232 126,234" fill="#fbf3dc" stroke="#36240a" stroke-width="1.3"/>
          <!-- Steaming coffee pot & mug -->
          <polygon points="154,232 166,232 164,218 156,218" fill="#c4ccd0" stroke="#2c353a" stroke-width="1.3"/>
          <path d="M160,214 Q157,208 161,203" fill="none" stroke="#fff8e0" stroke-opacity="0.7" stroke-width="1.3"/>
          <!-- Yellow pasta box stacked on right edge -->
          <rect x="170" y="216" width="12" height="16" fill="#e6b843" stroke="#593c0c" stroke-width="1.2"/>
          <line x1="173" y1="221" x2="179" y2="221" stroke="#a8202c" stroke-width="2"/>
        </g>''',
        # Modest worn sofa + stack of 78rpm records on floor
        deco_sofa(306, 296, 138, '#9c6238', '#6b3e1f', '#e8d5a8'),
        '<rect x="284" y="274" width="18" height="20" fill="#3a281c" stroke="#1a110b" stroke-width="1.4"/><circle cx="293" cy="272" r="7" fill="#181818" stroke="#d4ad52" stroke-width="1"/>',
    ])
    render_base_room(1, 'lucas', room_shell('#ad7c42', '#7d5225', '#543518', '#5c391e', '#331d0e', 'chevron', '#e6cf98', '#c4a45e', c1))

    # 2. martin — Camille & Théo + baby Rose, tidy family parlor (mid, day, normal)
    c2 = '\n'.join([
        deco_window(198, 64, 114, 124, curtains='#e6d5b3', warm=True),
        framed_art(72, 76, 52, 60, '#f7ecd4', '<rect x="84" y="88" width="28" height="36" fill="#5e7f6b"/>'),
        framed_art(364, 72, 50, 48, '#f7ecd4', '<circle cx="389" cy="96" r="12" fill="#c98e3e"/>'),
        framed_art(420, 72, 32, 42, '#f7ecd4', '<rect x="427" y="80" width="18" height="26" fill="#2d4c70"/>'),
        '<rect x="68" y="152" width="70" height="22" fill="url(#walnutV)" stroke="#1b1008" stroke-width="1.5"/>',
        '<rect x="74" y="156" width="9" height="15" fill="#8f2930"/><rect x="85" y="156" width="9" height="15" fill="#225949"/><rect x="96" y="156" width="9" height="15" fill="#d4a342"/><rect x="107" y="156" width="9" height="15" fill="#324f78"/>',
        deco_rug(96, 304, 320, 44, '#3f6356', '#588272'),
        club_chair(106, 296, '#2e4e73', '#1d334d', 82),
        # Baby Rose's 1920s wooden Art Deco crib with ivory canopy & hanging star mobile!
        '''<g>
          <path d="M294,218 Q336,196 378,218" fill="#f7eed8" fill-opacity="0.72" stroke="#c89f48" stroke-width="1.5"/>
          <line x1="336" y1="204" x2="336" y2="226" stroke="#d4ad52" stroke-width="1.5"/>
          <polygon points="336,224 339,230 333,230" fill="#f0c862"/>
          <rect x="296" y="242" width="80" height="44" rx="4" fill="#d9c6a3" stroke="#3b2614" stroke-width="1.8"/>
          <rect x="302" y="254" width="68" height="26" fill="#f5e6cc"/>
          <line x1="312" y1="242" x2="312" y2="286" stroke="#5e3a20" stroke-width="2.5"/>
          <line x1="324" y1="242" x2="324" y2="286" stroke="#5e3a20" stroke-width="2.5"/>
          <line x1="336" y1="242" x2="336" y2="286" stroke="#5e3a20" stroke-width="2.5"/>
          <line x1="348" y1="242" x2="348" y2="286" stroke="#5e3a20" stroke-width="2.5"/>
          <line x1="360" y1="242" x2="360" y2="286" stroke="#5e3a20" stroke-width="2.5"/>
          <rect x="300" y="286" width="6" height="12" fill="#3b2614"/><rect x="366" y="286" width="6" height="12" fill="#3b2614"/>
          <!-- Soft rose-pink baby blanket -->
          <rect x="306" y="264" width="60" height="14" rx="3" fill="#e69ca8" stroke="#9e5665" stroke-width="1.2"/>
        </g>''',
        '<ellipse cx="236" cy="264" rx="30" ry="8" fill="url(#walnutH)" stroke="#1b1008" stroke-width="1.8"/>',
        '<line x1="218" y1="270" x2="214" y2="296" stroke="#3d2415" stroke-width="4"/><line x1="254" y1="270" x2="258" y2="296" stroke="#3d2415" stroke-width="4"/>',
        floor_lamp(414, 296, 134),
        deco_palm(74, 296, 0.85),
    ])
    render_base_room(2, 'martin', room_shell('#c29855', '#966f34', '#63481e', '#694324', '#3b2412', 'flute', '#f8e6b4', '#e0be70', c2))

    # 3. karim — Bicycle courier & weekend DJ K-Rim (poor, night, comique)
    c3 = '\n'.join([
        deco_window(164, 70, 96, 114, curtains=None),
        framed_art(286, 74, 52, 62, '#14332f', '<circle cx="312" cy="105" r="16" fill="#181818" stroke="#d98c2b" stroke-width="2"/><circle cx="312" cy="105" r="5" fill="#d98c2b"/>'),
        framed_art(348, 66, 54, 56, '#f2e4c4', '<text x="375" y="96" text-anchor="middle" font-family="Georgia,serif" font-size="11" font-weight="bold" fill="#23495e">K-RIM</text><text x="375" y="109" text-anchor="middle" font-family="Georgia,serif" font-size="8" fill="#b5442b">JAZZ 78</text>'),
        # Vintage 1920s courier bicycle with rear delivery basket leaning on left!
        '''<g>
          <circle cx="88" cy="272" r="24" fill="none" stroke="#1f2529" stroke-width="4"/>
          <circle cx="88" cy="272" r="19" fill="none" stroke="#c89f48" stroke-width="1.2"/>
          <circle cx="164" cy="272" r="24" fill="none" stroke="#1f2529" stroke-width="4"/>
          <circle cx="164" cy="272" r="19" fill="none" stroke="#c89f48" stroke-width="1.2"/>
          <polyline points="88,272 114,236 154,236 124,272 88,272" fill="none" stroke="#a8322c" stroke-width="4" stroke-linejoin="round"/>
          <line x1="154" y1="236" x2="164" y2="272" stroke="#a8322c" stroke-width="4"/>
          <line x1="150" y1="224" x2="166" y2="222" stroke="#d4ad52" stroke-width="3.5"/>
          <rect x="104" y="228" width="18" height="6" rx="2" fill="#3a2214"/>
          <!-- Wicker delivery basket on rear rack -->
          <rect x="66" y="218" width="34" height="24" rx="2" fill="#c79a56" stroke="#472e12" stroke-width="1.8"/>
          <line x1="66" y1="226" x2="100" y2="226" stroke="#785020" stroke-width="1.3"/>
          <line x1="66" y1="234" x2="100" y2="234" stroke="#785020" stroke-width="1.3"/>
        </g>''',
        # Gramophone DJ console + stacked crate of 78rpm records
        deco_credenza(230, 294, 118, 56),
        '''<g transform="translate(274,234)">
          <rect x="-18" y="-12" width="36" height="12" fill="#5e321a" stroke="#1b1008" stroke-width="1.6"/>
          <ellipse cx="0" cy="-14" rx="14" ry="3" fill="#171717"/>
          <path d="M10,-12 Q18,-28 6,-38 L-10,-48 L-16,-24 L6,-22" fill="url(#brassDiag)" stroke="#382409" stroke-width="1.6"/>
        </g>''',
        '<rect x="308" y="214" width="32" height="20" fill="#5c381c" stroke="#1b1008" stroke-width="1.4"/><line x1="314" y1="216" x2="314" y2="232" stroke="#141414" stroke-width="2"/><line x1="320" y1="216" x2="320" y2="232" stroke="#141414" stroke-width="2"/><line x1="326" y1="216" x2="326" y2="232" stroke="#141414" stroke-width="2"/><line x1="332" y1="216" x2="332" y2="232" stroke="#141414" stroke-width="2"/>',
        club_chair(366, 296, '#d9bf8e', '#ab8f5c', 78),
        floor_lamp(208, 296, 126),
    ])
    render_base_room(3, 'karim', room_shell('#ba7c38', '#8a5520', '#593613', '#5c381d', '#331d0d', 'diamond', '#ebd094', '#c9a65c', c3))

    # 4. mamie — 82yo widow, owner since 1974, knits for everyone, feeds cat Minou (mid, home, comique)
    c4 = '\n'.join([
        deco_window(164, 66, 102, 118, curtains='#f2e5ca', warm=True),
        sunburst_mirror(342, 112, 22),
        '<rect x="330" y="172" width="24" height="20" rx="5" fill="url(#walnutV)" stroke="#1b1008" stroke-width="1.6"/>',
        '<circle cx="342" cy="182" r="7" fill="#faf0d8" stroke="#c89f48" stroke-width="1.4"/>',
        deco_rug(84, 304, 344, 46, '#7a2534', '#9e3b4b'),
        bookcase(64, 294, 76, 152),
        fireplace(292, 294, 100, 100),
        club_chair(156, 296, '#87638f', '#5d4063', 84),
        # Patchwork knitted throw + overflowing yarn basket with knitting needles
        '<rect x="178" y="216" width="38" height="26" rx="3" fill="#d97254" stroke="#361c14" stroke-width="1.4"/>',
        '<rect x="182" y="220" width="14" height="10" fill="#f0c862"/><rect x="198" y="220" width="14" height="10" fill="#3a7d66"/><rect x="182" y="231" width="14" height="8" fill="#466b94"/>',
        '<polygon points="244,296 274,296 278,274 240,274" fill="#b88446" stroke="#3d2410" stroke-width="1.6"/>',
        '<circle cx="252" cy="272" r="7" fill="#c94f59"/><circle cx="264" cy="271" r="7" fill="#46856e"/><circle cx="258" cy="264" r="6" fill="#e6be5a"/>',
        '<line x1="242" y1="258" x2="274" y2="274" stroke="#472b12" stroke-width="1.8"/><line x1="274" y1="256" x2="244" y2="274" stroke="#472b12" stroke-width="1.8"/>',
        floor_lamp(254, 296, 122),
        # Curled-up sleeping ginger cat MINOU on hearth cushion!
        '<ellipse cx="426" cy="292" rx="28" ry="10" fill="#d9b478" stroke="#2b1b0f" stroke-width="1.6"/>',
        '<ellipse cx="426" cy="282" rx="18" ry="11" fill="#d97a32" stroke="#3d1e0a" stroke-width="1.5"/>',
        '<circle cx="414" cy="278" r="8" fill="#e3883e" stroke="#3d1e0a" stroke-width="1.4"/>',
        '<polygon points="409,272 412,265 416,271" fill="#e3883e" stroke="#3d1e0a" stroke-width="1.1"/>',
        '<polygon points="416,271 420,265 422,272" fill="#e3883e" stroke="#3d1e0a" stroke-width="1.1"/>',
        '<path d="M442,282 Q450,274 442,270" fill="none" stroke="#c46622" stroke-width="3.5" stroke-linecap="round"/>',
    ])
    render_base_room(4, 'mamie', room_shell('#c29659', '#946b35', '#61431f', '#6b4223', '#3b2210', 'fan', '#f7e5b0', '#e3c478', c4))

    # 5. couple1a — Sarah & Jonas, young rich executives renovating on weekends (rich, day, normal)
    c5 = '\n'.join([
        deco_window(302, 68, 114, 126, curtains='#efe1c4'),
        framed_art(72, 68, 48, 62, '#f7ecd4', '<circle cx="96" cy="99" r="14" fill="#c44943"/>'),
        framed_art(128, 62, 54, 74, '#f7ecd4', '<ellipse cx="155" cy="99" rx="14" ry="22" fill="#296e57"/>'),
        framed_art(190, 72, 46, 56, '#f7ecd4', '<polygon points="213,82 226,114 200,114" fill="#d99f3c"/>'),
        framed_art(82, 140, 66, 44, '#0f2b27', '<polyline points="90,174 115,150 140,174" fill="none" stroke="#e5c16a" stroke-width="2.5"/>'),
        framed_art(156, 144, 64, 40, '#f7ecd4', '<line x1="166" y1="164" x2="210" y2="164" stroke="#a8202c" stroke-width="4"/>'),
        # Tiered Art Deco brass & frosted-glass chandelier
        '<circle cx="256" cy="134" r="68" fill="url(#lampGlow)"/>',
        '<line x1="256" y1="40" x2="256" y2="112" stroke="#deb962" stroke-width="3"/>',
        '<polygon points="222,126 290,126 276,112 236,112" fill="url(#brassH)" stroke="#38250b" stroke-width="1.8"/>',
        '<polygon points="232,126 280,126 268,140 244,140" fill="url(#glassWarm)" stroke="#4c3310" stroke-width="1.6"/>',
        deco_rug(110, 304, 292, 44, '#c9ab78', '#e3cca1', '#f0d586'),
        deco_sofa(136, 294, 178, '#bd5959', '#8a3939', '#f7e5bc'),
        '<rect x="188" y="272" width="76" height="8" rx="2" fill="url(#walnutH)" stroke="#1b1008" stroke-width="1.5"/>',
        '<line x1="198" y1="280" x2="194" y2="298" stroke="#2d1c12" stroke-width="4"/><line x1="254" y1="280" x2="258" y2="298" stroke="#2d1c12" stroke-width="4"/>',
        # Weekend DIY renovation props: wooden A-frame stepladder, cream paint tin & red toolbox!
        '''<g>
          <line x1="354" y1="296" x2="374" y2="206" stroke="#a87943" stroke-width="4.5"/>
          <line x1="404" y1="296" x2="384" y2="206" stroke="#8a6032" stroke-width="4.5"/>
          <rect x="370" y="202" width="18" height="6" fill="#c79558" stroke="#3d2410" stroke-width="1.3"/>
          <line x1="364" y1="230" x2="392" y2="230" stroke="#c79558" stroke-width="3.5"/>
          <line x1="360" y1="254" x2="396" y2="254" stroke="#c79558" stroke-width="3.5"/>
          <line x1="356" y1="276" x2="400" y2="276" stroke="#c79558" stroke-width="3.5"/>
          <rect x="328" y="274" width="20" height="22" fill="#e8e2d2" stroke="#36312a" stroke-width="1.5"/>
          <rect x="328" y="274" width="20" height="6" fill="#2e6b5c"/>
          <rect x="410" y="276" width="32" height="20" rx="2" fill="#9c2932" stroke="#2e0c10" stroke-width="1.6"/>
          <rect x="420" y="271" width="12" height="5" fill="#d4ad52"/>
        </g>''',
        deco_palm(86, 296, 1.02),
    ])
    render_base_room(5, 'couple1a', room_shell('#d1964f', '#9e692c', '#6b4219', '#6a4224', '#3d2210', 'flute', '#fae9ba', '#ebd083', c5))

    # 6. celeste — Astrophysics professor, telescope, alien signals from neighbors (rich, night, absurde)
    c6 = '\n'.join([
        deco_window(242, 62, 118, 128, curtains='#1d3659'),
        framed_art(72, 68, 72, 86, '#122138', '''
          <circle cx="108" cy="111" r="24" fill="none" stroke="#e5c16a" stroke-width="1.5" stroke-dasharray="4 3"/>
          <polyline points="94,104 114,98 110,124" fill="none" stroke="#f7e5a8" stroke-width="1.8"/>
          <circle cx="94" cy="104" r="3" fill="#fff3c4"/><circle cx="114" cy="98" r="3" fill="#fff3c4"/><circle cx="110" cy="124" r="3" fill="#fff3c4"/>
        '''),
        # Signal-frequency / UFO waveform chalk chart!
        framed_art(152, 74, 62, 62, '#102038', '''
          <polyline points="158,108 168,94 178,118 188,92 198,116 208,104" fill="none" stroke="#5cf2c2" stroke-width="1.8"/>
          <ellipse cx="183" cy="86" rx="12" ry="4" fill="#f0d27d"/>
          <path d="M177,86 A6,6 0 0,1 189,86" fill="#5cf2c2"/>
        '''),
        deco_rug(86, 304, 340, 44, '#1b3152', '#2b4a78', '#f0d586'),
        deco_credenza(74, 294, 108, 58),
        '<circle cx="104" cy="212" r="52" fill="url(#lampGlow)"/>',
        '<circle cx="104" cy="212" r="18" fill="url(#glassWarm)" stroke="#8c6823" stroke-width="1.6"/>',
        '<ellipse cx="104" cy="212" rx="28" ry="7" transform="rotate(-18 104 212)" fill="none" stroke="#deb962" stroke-width="3"/>',
        '<rect x="94" y="230" width="20" height="6" fill="url(#brassH)"/>',
        # Brass parabolic radio-signal coil on credenza
        '<path d="M148,224 Q162,210 162,232" fill="none" stroke="#deb962" stroke-width="2.5"/><line x1="158" y1="222" x2="170" y2="210" stroke="#5cf2c2" stroke-width="1.8"/><circle cx="171" cy="209" r="3" fill="#5cf2c2"/>',
        '''<g>
          <line x1="360" y1="226" x2="328" y2="300" stroke="#4f3018" stroke-width="5" stroke-linecap="round"/>
          <line x1="360" y1="226" x2="360" y2="304" stroke="#3b2210" stroke-width="5" stroke-linecap="round"/>
          <line x1="360" y1="226" x2="394" y2="300" stroke="#4f3018" stroke-width="5" stroke-linecap="round"/>
          <g transform="rotate(-24 360 220)">
            <rect x="312" y="210" width="84" height="18" rx="2" fill="url(#brassV)" stroke="#2b1b07" stroke-width="2"/>
            <rect x="386" y="206" width="24" height="26" rx="2" fill="url(#brassH)" stroke="#2b1b07" stroke-width="2"/>
            <rect x="302" y="213" width="12" height="12" fill="#9e7629" stroke="#2b1b07" stroke-width="1.6"/>
          </g>
          <circle cx="360" cy="224" r="7" fill="url(#brassDiag)" stroke="#2b1b07" stroke-width="1.8"/>
        </g>''',
        deco_palm(434, 298, 0.85),
    ])
    render_base_room(6, 'celeste', room_shell('#244369', '#142945', '#0e1d33', '#5c391f', '#331d0e', 'diamond', '#f5dca0', '#e5c16a', c6))

    # 7. leon — Inventor, robots, experimental copper espresso machines (mid, home, absurde)
    c7 = '\n'.join([
        deco_window(258, 72, 98, 118, curtains=None),
        framed_art(68, 72, 98, 66, '#23353d', '''
          <circle cx="104" cy="105" r="18" fill="none" stroke="#e6d9b8" stroke-width="1.6"/>
          <line x1="82" y1="105" x2="152" y2="105" stroke="#e6d9b8" stroke-width="1.2" stroke-dasharray="4 3"/>
          <line x1="104" y1="82" x2="104" y2="128" stroke="#e6d9b8" stroke-width="1.2"/>
          <rect x="130" y="90" width="24" height="30" fill="none" stroke="#e6d9b8" stroke-width="1.6"/>
        '''),
        '<circle cx="206" cy="108" r="20" fill="none" stroke="url(#brassDiag)" stroke-width="6" stroke-dasharray="7 4"/>',
        '<circle cx="206" cy="108" r="9" fill="none" stroke="#d4ad52" stroke-width="2"/>',
        '<circle cx="234" cy="134" r="13" fill="none" stroke="url(#brassDiag)" stroke-width="5" stroke-dasharray="5 3"/>',
        '<circle cx="152" cy="106" r="48" fill="url(#lampGlow)"/><line x1="152" y1="40" x2="152" y2="96" stroke="#2c1d0d" stroke-width="2.5"/><ellipse cx="152" cy="106" rx="10" ry="13" fill="url(#glassWarm)" stroke="#4c3310" stroke-width="1.6"/>',
        '<circle cx="348" cy="106" r="44" fill="url(#lampGlow)"/><line x1="348" y1="40" x2="348" y2="96" stroke="#2c1d0d" stroke-width="2.5"/><ellipse cx="348" cy="106" rx="10" ry="13" fill="url(#glassWarm)" stroke="#4c3310" stroke-width="1.6"/>',
        # Heavy walnut workbench with brass automaton + bubbling copper experimental espresso machine!
        '''<g>
          <rect x="64" y="214" width="166" height="12" rx="2" fill="url(#walnutH)" stroke="#1b1008" stroke-width="2"/>
          <rect x="74" y="226" width="12" height="68" fill="#472a18" stroke="#1b1008" stroke-width="1.8"/>
          <rect x="206" y="226" width="12" height="68" fill="#472a18" stroke="#1b1008" stroke-width="1.8"/>
          <rect x="86" y="266" width="120" height="8" fill="#3b2213" stroke="#1b1008" stroke-width="1.5"/>
          <!-- Brass clockwork automaton -->
          <rect x="88" y="176" width="38" height="32" rx="6" fill="url(#brassDiag)" stroke="#2e1e09" stroke-width="2"/>
          <line x1="107" y1="176" x2="107" y2="162" stroke="#2e1e09" stroke-width="2.5"/>
          <circle cx="107" cy="159" r="5" fill="#f7e19c" stroke="#2e1e09" stroke-width="1.5"/>
          <rect x="95" y="186" width="24" height="12" rx="3" fill="#182b27" stroke="#2e1e09" stroke-width="1.4"/>
          <circle cx="102" cy="192" r="3" fill="#63f2a8"/><circle cx="112" cy="192" r="3" fill="#63f2a8"/>
          <!-- Bubbling copper experimental coffee machine with glass coil & pressure gauge -->
          <rect x="148" y="176" width="32" height="38" rx="4" fill="#c76d34" stroke="#3b1d0b" stroke-width="1.8"/>
          <circle cx="164" cy="190" r="7" fill="#faf0d8" stroke="#3b1d0b" stroke-width="1.4"/>
          <line x1="164" y1="190" x2="168" y2="186" stroke="#a8202c" stroke-width="1.6"/>
          <path d="M180,188 Q194,188 194,200 L194,210" fill="none" stroke="#82c9c2" stroke-width="3"/>
          <rect x="188" y="204" width="12" height="10" fill="#fbf3dc" stroke="#3b1d0b" stroke-width="1.2"/>
          <path d="M164,174 Q168,166 162,160" fill="none" stroke="#fff8e0" stroke-opacity="0.72" stroke-width="1.6"/>
        </g>''',
        '''<g>
          <rect x="378" y="144" width="70" height="150" rx="3" fill="url(#walnutV)" stroke="#1b1008" stroke-width="2"/>
          <rect x="385" y="154" width="56" height="28" fill="#593722" stroke="#c89f48" stroke-width="1.3"/><circle cx="413" cy="168" r="3.5" fill="url(#brassV)"/>
          <rect x="385" y="188" width="56" height="28" fill="#593722" stroke="#c89f48" stroke-width="1.3"/><circle cx="413" cy="202" r="3.5" fill="url(#brassV)"/>
          <rect x="385" y="222" width="56" height="28" fill="#593722" stroke="#c89f48" stroke-width="1.3"/><circle cx="413" cy="236" r="3.5" fill="url(#brassV)"/>
          <rect x="385" y="256" width="56" height="28" fill="#593722" stroke="#c89f48" stroke-width="1.3"/><circle cx="413" cy="270" r="3.5" fill="url(#brassV)"/>
        </g>''',
        '<ellipse cx="268" cy="264" rx="22" ry="7" fill="url(#walnutH)" stroke="#1b1008" stroke-width="1.6"/>',
        '<line x1="256" y1="270" x2="250" y2="296" stroke="#24150c" stroke-width="4"/><line x1="280" y1="270" x2="286" y2="296" stroke="#24150c" stroke-width="4"/>',
    ])
    render_base_room(7, 'leon', room_shell('#bd7f38', '#8c541d', '#5c3411', '#613b1f', '#361f0e', 'chevron', '#f5dca0', '#dfb966', c7))


# ==================== 12 POOL RESIDENT INTERIORS ====================

def gen_pool_rooms() -> None:
    # 1. nina (26, poor, day, comique) — Community manager, posts building life online
    c_nina = '\n'.join([
        deco_window(296, 66, 112, 124, curtains='#1d6b5e'),
        # Corkboard of pinned building gossip photos connected by red string!
        framed_art(66, 66, 98, 74, '#b88f5a', '''
          <rect x="74" y="74" width="22" height="24" fill="#fbf3dc" stroke="#2e2418" stroke-width="1"/><rect x="77" y="77" width="16" height="14" fill="#2e8b7a"/>
          <rect x="104" y="78" width="22" height="24" fill="#fbf3dc" stroke="#2e2418" stroke-width="1"/><rect x="107" y="81" width="16" height="14" fill="#d97254"/>
          <rect x="134" y="74" width="22" height="24" fill="#fbf3dc" stroke="#2e2418" stroke-width="1"/><rect x="137" y="77" width="16" height="14" fill="#3a6b8c"/>
          <rect x="90" y="108" width="24" height="24" fill="#fbf3dc" stroke="#2e2418" stroke-width="1"/><rect x="93" y="111" width="18" height="14" fill="#d4ad52"/>
          <polyline points="85,86 115,90 145,86 102,120" fill="none" stroke="#b52630" stroke-width="1.3"/>
        '''),
        framed_art(174, 76, 54, 62, '#0f2f2b', '<polygon points="201,86 216,124 186,124" fill="#52b8a4"/>'),
        deco_rug(108, 304, 296, 44, '#1b574d', '#2b7a6c', '#c9a95e'),
        '<rect x="66" y="230" width="132" height="9" fill="#132e2a" stroke="#d4ad52" stroke-width="1.6"/>',
        '<rect x="72" y="239" width="10" height="55" fill="#132e2a" stroke="#d4ad52" stroke-width="1.2"/>',
        '<rect x="158" y="239" width="32" height="55" fill="#132e2a" stroke="#d4ad52" stroke-width="1.4"/>',
        # Vintage typewriter + bellows press camera on desk
        '<rect x="100" y="210" width="42" height="20" rx="3" fill="#1f2426" stroke="#d4ad52" stroke-width="1.4"/>',
        '<rect x="108" y="196" width="26" height="16" fill="#fbf5e4" stroke="#474038" stroke-width="1.2"/>',
        '<rect x="154" y="212" width="26" height="18" rx="2" fill="#23211e" stroke="#c89f48" stroke-width="1.3"/><circle cx="167" cy="221" r="5" fill="#5e7f8c" stroke="#e5c16a" stroke-width="1.2"/>',
        table_lamp(82, 230, 0.85),
        club_chair(356, 296, '#2b8273', '#19544a', 82),
        deco_palm(438, 296, 0.82),
    ])
    render_svg(room_shell('#6b9c8c', '#457365', '#2a4a41', '#694425', '#3b2412', 'fan', '#f0dcab', '#cfb068', c_nina), 'room_nina.png', 512, 360)

    # 2. roger (61, mid, home, normal) — Retired Parisian bus driver, watches lobby & neighborhood
    c_roger = '\n'.join([
        deco_window(204, 66, 104, 120, curtains='#785538', warm=True),
        # Brass binoculars sitting on the window sill to keep an eye on the street!
        '<rect x="242" y="180" width="9" height="11" rx="2" fill="#2b2620" stroke="#c89f48" stroke-width="1.2"/>',
        '<rect x="254" y="180" width="9" height="11" rx="2" fill="#2b2620" stroke="#c89f48" stroke-width="1.2"/>',
        '<line x1="251" y1="184" x2="254" y2="184" stroke="#deb962" stroke-width="2"/>',
        framed_art(72, 74, 96, 52, '#174538', '<rect x="80" y="84" width="80" height="32" fill="#f5ead2"/><text x="120" y="106" text-anchor="middle" font-family="Georgia,serif" font-size="14" font-weight="bold" fill="#174538">LIGNE 24</text>'),
        sunburst_mirror(388, 108, 20),
        deco_rug(98, 304, 316, 44, '#6e4526', '#8f5d36'),
        club_chair(68, 296, '#8f5129', '#5e3216', 86),
        deco_credenza(334, 294, 110, 62),
        # Vintage green-and-cream model Parisian autobus + peaked cap on credenza
        '<rect x="352" y="206" width="58" height="24" rx="4" fill="#1d6649" stroke="#122119" stroke-width="1.6"/>',
        '<rect x="358" y="211" width="12" height="10" fill="#f5e6c4"/><rect x="374" y="211" width="12" height="10" fill="#f5e6c4"/><rect x="390" y="211" width="12" height="10" fill="#f5e6c4"/>',
        '<circle cx="366" cy="230" r="5" fill="#1a1714"/><circle cx="398" cy="230" r="5" fill="#1a1714"/>',
        '<ellipse cx="426" cy="226" rx="14" ry="6" fill="#243a54" stroke="#111b29" stroke-width="1.4"/><rect x="415" y="229" width="22" height="3" fill="#121417"/>',
        floor_lamp(172, 296, 126),
    ])
    render_svg(room_shell('#ba8f5c', '#8c653a', '#593d20', '#633c20', '#38200e', 'flute', '#f7e5b4', '#deb966', c_roger), 'room_roger.png', 512, 360)

    # 3. sarah_jeune (33, rich, night, absurde) — Personal development coach, talking circles
    c_sarah = '\n'.join([
        deco_window(308, 66, 106, 122, curtains='#b86882', warm=True),
        # Sumptuous gilded Coromandel-style lotus screen (rich!)
        '''<g>
          <rect x="64" y="132" width="38" height="162" fill="#18332f" stroke="#f0d586" stroke-width="2.2"/>
          <rect x="104" y="124" width="40" height="170" fill="#1d3d38" stroke="#f0d586" stroke-width="2.2"/>
          <rect x="146" y="132" width="38" height="162" fill="#18332f" stroke="#f0d586" stroke-width="2.2"/>
          <circle cx="124" cy="184" r="18" fill="none" stroke="#f7e5a8" stroke-width="1.8"/>
          <polyline points="72,220 83,190 94,220" fill="none" stroke="#f7e5a8" stroke-width="1.6"/>
          <polyline points="154,220 165,190 176,220" fill="none" stroke="#f7e5a8" stroke-width="1.6"/>
        </g>''',
        sunburst_mirror(244, 114, 24),
        deco_rug(96, 304, 320, 44, '#9e4c68', '#c46c8a', '#f5df9c'),
        # Talking-circle velvet poufs + brass incense censer with rising mist!
        '<ellipse cx="204" cy="288" rx="24" ry="11" fill="#c77590" stroke="#3d1c28" stroke-width="1.6"/>',
        '<ellipse cx="258" cy="296" rx="26" ry="11" fill="#ebd083" stroke="#423010" stroke-width="1.6"/>',
        '<ellipse cx="312" cy="288" rx="24" ry="11" fill="#548c7a" stroke="#18362c" stroke-width="1.6"/>',
        '<rect x="234" y="252" width="48" height="12" rx="3" fill="url(#walnutH)" stroke="#1b1008" stroke-width="1.4"/>',
        table_lamp(246, 252, 0.82),
        # Incense burner with delicate smoke spiral
        '<ellipse cx="272" cy="250" rx="8" ry="4" fill="url(#brassH)" stroke="#38250a" stroke-width="1.2"/>',
        '<path d="M272,246 Q266,236 274,228 Q280,220 272,212" fill="none" stroke="#fff6d8" stroke-opacity="0.7" stroke-width="1.6"/>',
        deco_palm(426, 296, 1.12),
    ])
    render_svg(room_shell('#c78998', '#945768', '#5e3240', '#694426', '#3b2412', 'fan', '#fce9be', '#f0d27d', c_sarah), 'room_sarah_jeune.png', 512, 360)

    # 4. enzo (19, poor, day, comique, shady: true) — Culinary student, failed cakes + shady crates
    c_enzo = '\n'.join([
        deco_window(206, 66, 102, 114, curtains='#3b5f82'),
        '<line x1="68" y1="92" x2="184" y2="92" stroke="#2c241d" stroke-width="4"/>',
        '<circle cx="90" cy="126" r="14" fill="#c76e38" stroke="#3b1d0b" stroke-width="1.8"/><line x1="90" y1="92" x2="90" y2="112" stroke="#2c241d" stroke-width="2.5"/>',
        '<circle cx="126" cy="132" r="17" fill="#d98045" stroke="#3b1d0b" stroke-width="1.8"/><line x1="126" y1="92" x2="126" y2="115" stroke="#2c241d" stroke-width="2.5"/>',
        '<circle cx="164" cy="124" r="12" fill="#b8602c" stroke="#3b1d0b" stroke-width="1.8"/><line x1="164" y1="92" x2="164" y2="112" stroke="#2c241d" stroke-width="2.5"/>',
        # Pastry counter + lopsided slightly-charred student cake under glass dome!
        '<rect x="64" y="218" width="136" height="76" fill="#2c4359" stroke="#131f2b" stroke-width="2"/>',
        '<rect x="60" y="210" width="144" height="10" fill="#efe6d5" stroke="#3a332b" stroke-width="1.6"/>',
        '<path d="M96,210 A22,22 0 0,1 140,210 Z" fill="#fff3d1" fill-opacity="0.65" stroke="#8a7452" stroke-width="1.5"/>',
        '<polygon points="103,210 133,210 130,196 106,199" fill="#b86b35" stroke="#3d1e0a" stroke-width="1.3"/>',
        '<path d="M106,199 Q118,192 130,196" fill="none" stroke="#f7e5e8" stroke-width="3"/>',
        '<path d="M118,186 Q114,178 122,172" fill="none" stroke="#c8ccd0" stroke-opacity="0.65" stroke-width="1.6"/>',
        # Cast-iron oven + TWO shady padlocked smuggling crates & mysterious sealed parcel!
        '<rect x="344" y="212" width="102" height="82" fill="#222a33" stroke="#11151a" stroke-width="2"/>',
        '<rect x="360" y="232" width="52" height="36" fill="#15191f" stroke="#c89f48" stroke-width="1.8"/>',
        '<rect x="274" y="260" width="56" height="36" fill="#6b4426" stroke="#1f1108" stroke-width="2"/>',
        '<line x1="274" y1="260" x2="330" y2="296" stroke="#3d2410" stroke-width="2"/>',
        '<rect x="296" y="272" width="10" height="12" rx="1" fill="url(#brassV)" stroke="#241508" stroke-width="1.2"/>',
        '<rect x="288" y="238" width="38" height="22" fill="#825632" stroke="#1f1108" stroke-width="1.8"/>',
        '<text x="307" y="253" text-anchor="middle" font-family="Georgia,serif" font-size="11" font-weight="bold" fill="#26160a">???</text>',
        table_lamp(176, 210, 0.78),
    ])
    render_svg(room_shell('#546e85', '#364d61', '#223140', '#593820', '#301c0e', 'diamond', '#e6d39c', '#bf9e52', c_enzo), 'room_enzo.png', 512, 360)

    # 5. paul (35, mid, night, normal) — Volunteer firefighter, sleeps by day with curtains drawn
    c_paul = '\n'.join([
        # Heavy drawn blackout curtains (Paul sleeps during the day after night shifts!)
        deco_window(204, 64, 106, 124, curtains=None),
        '<rect x="200" y="60" width="56" height="132" fill="#52161d" stroke="#1c080a" stroke-width="1.8"/>',
        '<rect x="258" y="60" width="56" height="132" fill="#52161d" stroke="#1c080a" stroke-width="1.8"/>',
        '<line x1="192" y1="58" x2="322" y2="58" stroke="#deb962" stroke-width="4.5" stroke-linecap="round"/>',
        framed_art(72, 72, 62, 74, '#182433', '<polygon points="103,86 120,104 103,134 86,104" fill="#a8202c" stroke="#e5c16a" stroke-width="2"/>'),
        # Wall-mounted brass smoke-detector alarm bell!
        '<circle cx="384" cy="96" r="14" fill="url(#brassDiag)" stroke="#382409" stroke-width="1.8"/><circle cx="384" cy="96" r="4" fill="#a8202c"/>',
        deco_rug(106, 304, 300, 44, '#6e1c24', '#8f2932'),
        deco_credenza(70, 294, 96, 62),
        # Polished brass 1925 Parisian firefighter helmet displayed on credenza
        '<path d="M98,230 C98,208 136,208 136,230 Z" fill="url(#brassDiag)" stroke="#382409" stroke-width="1.8"/>',
        '<path d="M113,208 L121,208 L119,198 L115,198 Z" fill="url(#brassH)" stroke="#382409" stroke-width="1.4"/>',
        '<rect x="92" y="227" width="50" height="5" rx="2" fill="url(#brassH)" stroke="#382409" stroke-width="1.4"/>',
        # Vintage copper-and-red fire extinguisher standing neatly beside credenza
        '<rect x="176" y="252" width="18" height="42" rx="6" fill="#a8202c" stroke="#2e0a0e" stroke-width="1.6"/>',
        '<rect x="181" y="244" width="8" height="8" fill="url(#brassH)" stroke="#2e1e09" stroke-width="1.2"/>',
        deco_credenza(348, 294, 88, 56),
        '<path d="M372,238 L372,214 Q392,198 412,214 L412,238 Z" fill="url(#walnutV)" stroke="#1b1008" stroke-width="1.8"/>',
        '<circle cx="392" cy="222" r="9" fill="#e5c16a" fill-opacity="0.7" stroke="#382409" stroke-width="1.4"/>',
        floor_lamp(330, 296, 128),
    ])
    render_svg(room_shell('#9e5252', '#703236', '#4a1e22', '#5c381f', '#331d0e', 'flute', '#f5dca0', '#dfb966', c_paul), 'room_paul.png', 512, 360)

    # 6. ines (28, mid, night, normal) — ER nurse, tends neighbors' scrapes
    c_ines = '\n'.join([
        deco_window(200, 64, 110, 124, curtains='#e8dec8', warm=True),
        framed_art(72, 74, 52, 64, '#f7f0dc', '<path d="M98,126 L98,90 M98,104 L86,96 M98,112 L110,104" stroke="#2d705c" stroke-width="2.5" fill="none"/>'),
        framed_art(386, 74, 52, 64, '#f7f0dc', '<circle cx="412" cy="106" r="15" fill="none" stroke="#2d705c" stroke-width="2"/><line x1="412" y1="96" x2="412" y2="116" stroke="#b5333c" stroke-width="4"/><line x1="402" y1="106" x2="422" y2="106" stroke="#b5333c" stroke-width="4"/>'),
        deco_rug(98, 304, 316, 44, '#2e6b64', '#438c84'),
        '<rect x="66" y="150" width="84" height="144" rx="3" fill="#e8dfc8" stroke="#2a3836" stroke-width="2"/>',
        '<rect x="74" y="160" width="68" height="72" fill="#a8ccc5" fill-opacity="0.5" stroke="#2a3836" stroke-width="1.5"/>',
        '<rect x="82" y="180" width="12" height="18" fill="#2d705c"/><rect x="98" y="176" width="14" height="22" fill="#b87635"/><rect x="118" y="182" width="12" height="16" fill="#46769c"/>',
        '<rect x="74" y="242" width="68" height="44" fill="#d9ceb2" stroke="#2a3836" stroke-width="1.4"/>',
        # Vintage leather nurse's satchel with red-cross emblem beside chair
        '<rect x="274" y="268" width="38" height="26" rx="5" fill="#6e3c24" stroke="#24130a" stroke-width="1.8"/>',
        '<path d="M284,268 Q293,256 302,268" fill="none" stroke="#3b2012" stroke-width="3"/>',
        '<circle cx="293" cy="281" r="7" fill="#faf4e6"/><line x1="293" y1="277" x2="293" y2="285" stroke="#b52a34" stroke-width="2.5"/><line x1="289" y1="281" x2="297" y2="281" stroke="#b52a34" stroke-width="2.5"/>',
        club_chair(342, 296, '#d9cdb2', '#b5a688', 84),
        floor_lamp(324, 296, 124),
        deco_palm(434, 296, 0.85),
    ])
    render_svg(room_shell('#6b9c95', '#46736d', '#2b4a46', '#694629', '#3b2514', 'fan', '#f8ebd0', '#e3c782', c_ines), 'room_ines.png', 512, 360)

    # 7. leroy (52, mid, day, normal) — History-geography teacher, old Paris district
    c_leroy = '\n'.join([
        deco_window(296, 66, 108, 122, curtains='#632622'),
        framed_art(164, 68, 118, 78, '#efe0be', '''
          <text x="223" y="84" text-anchor="middle" font-family="Georgia,serif" font-size="9" font-weight="bold" fill="#5e241d">PARIS · 1925</text>
          <path d="M174,118 Q204,98 226,114 T272,102" fill="none" stroke="#325e7a" stroke-width="3.5"/>
          <circle cx="222" cy="110" r="17" fill="none" stroke="#8f3828" stroke-width="1.5" stroke-dasharray="3 2"/>
        '''),
        deco_rug(94, 304, 324, 44, '#5e241d', '#82362c'),
        bookcase(62, 294, 92, 158),
        # Antique brass-mounted terrestrial globe + stacked history folios
        '<line x1="186" y1="296" x2="186" y2="246" stroke="#5e3a22" stroke-width="6"/>',
        '<ellipse cx="186" cy="296" rx="16" ry="5" fill="#3a2214"/>',
        '<circle cx="186" cy="226" r="21" fill="#d9be82" stroke="#36240a" stroke-width="1.8"/>',
        '<path d="M174,218 Q186,214 196,224 Q188,236 176,232 Z" fill="#5e8058" fill-opacity="0.7"/>',
        '<path d="M186,200 A26,26 0 0,1 186,252" fill="none" stroke="#deb962" stroke-width="3"/>',
        '<rect x="218" y="284" width="32" height="10" fill="#782924" stroke="#1b1008" stroke-width="1.2"/><rect x="222" y="274" width="28" height="10" fill="#234a3e" stroke="#1b1008" stroke-width="1.2"/>',
        club_chair(350, 296, '#753f22', '#4a2512', 86),
        floor_lamp(334, 296, 128),
    ])
    render_svg(room_shell('#966844', '#6b4428', '#452a16', '#5c381f', '#331d0e', 'flute', '#f2d488', '#d4ad52', c_leroy), 'room_leroy.png', 512, 360)

    # 8. hugo (41, poor, night, comique) — Baker, up at 4am, warm baguettes & croissants
    c_hugo = '\n'.join([
        deco_window(204, 66, 102, 116, curtains='#c98e3e', warm=True),
        deco_rug(106, 304, 300, 44, '#9c5c26', '#bf7a3b', '#d9b562'),
        '<rect x="64" y="138" width="96" height="156" fill="url(#walnutV)" stroke="#1b1008" stroke-width="2"/>',
        '<rect x="72" y="152" width="80" height="34" fill="#382213"/><ellipse cx="96" cy="176" rx="18" ry="8" fill="#e0a64c" stroke="#5c3410" stroke-width="1.4"/><ellipse cx="132" cy="176" rx="18" ry="8" fill="#d49338" stroke="#5c3410" stroke-width="1.4"/>',
        '<rect x="72" y="196" width="80" height="34" fill="#382213"/><rect x="80" y="214" width="64" height="10" rx="5" fill="#e3aa4e" stroke="#5c3410" stroke-width="1.4"/>',
        '<rect x="72" y="240" width="80" height="44" fill="#382213"/>',
        # Wicker baguette basket overflowing with fresh crusty baguettes!
        '<polygon points="168,296 202,296 206,262 164,262" fill="#ba8947" stroke="#472e12" stroke-width="1.6"/>',
        '<rect x="172" y="226" width="9" height="40" rx="4" transform="rotate(-10 176 246)" fill="#e3a84a" stroke="#5c3410" stroke-width="1.3"/>',
        '<rect x="184" y="224" width="9" height="42" rx="4" transform="rotate(6 188 245)" fill="#d69436" stroke="#5c3410" stroke-width="1.3"/>',
        fireplace(344, 294, 96, 98, '#d9b589', '#b88f5e'),
        # Twin-bell vintage brass alarm clock set to 4:00 on mantel!
        '<circle cx="364" cy="184" r="10" fill="#faf0d8" stroke="#c89f48" stroke-width="2"/><line x1="364" y1="184" x2="364" y2="177" stroke="#241508" stroke-width="1.6"/><line x1="364" y1="184" x2="370" y2="187" stroke="#241508" stroke-width="1.6"/>',
        '<ellipse cx="322" cy="276" rx="18" ry="20" fill="#f2e6cc" stroke="#473a2b" stroke-width="1.6"/>',
        '<line x1="314" y1="260" x2="330" y2="260" stroke="#a8202c" stroke-width="3"/>',
        table_lamp(412, 196, 0.78),
    ])
    render_svg(room_shell('#c29452', '#94672b', '#634218', '#664022', '#38210f', 'chevron', '#f2e0b4', '#cfa95e', c_hugo), 'room_hugo.png', 512, 360)

    # 9. sofia (37, poor, night, absurde) — Violinist, rehearses at night, hears Léon's machines
    c_sofia = '\n'.join([
        deco_window(300, 64, 108, 124, curtains='#54245e'),
        framed_art(72, 70, 62, 82, '#1c1224', '<ellipse cx="103" cy="118" rx="12" ry="18" fill="#b5642c" stroke="#f2d488" stroke-width="1.5"/><line x1="103" y1="82" x2="103" y2="112" stroke="#f2d488" stroke-width="2.5"/>'),
        # Penciled acoustic-resonance note sheet pinned to wall (tracking Léon's machine rhythms!)
        framed_art(144, 78, 56, 58, '#f5ebd1', '<line x1="152" y1="94" x2="192" y2="94" stroke="#473c4a" stroke-width="1"/><line x1="152" y1="102" x2="192" y2="102" stroke="#473c4a" stroke-width="1"/><line x1="152" y1="110" x2="192" y2="110" stroke="#473c4a" stroke-width="1"/><circle cx="162" cy="102" r="3" fill="#2c1d30"/><circle cx="176" cy="94" r="3" fill="#2c1d30"/><circle cx="186" cy="110" r="3" fill="#2c1d30"/>'),
        deco_rug(94, 304, 324, 44, '#4f2259', '#733580', '#cfa85c'),
        '''<g>
          <rect x="64" y="182" width="118" height="112" rx="3" fill="#17141c" stroke="#deb962" stroke-width="2"/>
          <rect x="72" y="192" width="102" height="38" fill="#231d2b" stroke="#c89f48" stroke-width="1.3"/>
          <rect x="70" y="236" width="106" height="14" fill="#fbf5e4" stroke="#17141c" stroke-width="1.5"/>
          <line x1="82" y1="236" x2="82" y2="244" stroke="#17141c" stroke-width="3"/>
          <line x1="94" y1="236" x2="94" y2="244" stroke="#17141c" stroke-width="3"/>
          <line x1="112" y1="236" x2="112" y2="244" stroke="#17141c" stroke-width="3"/>
          <line x1="124" y1="236" x2="124" y2="244" stroke="#17141c" stroke-width="3"/>
          <line x1="142" y1="236" x2="142" y2="244" stroke="#17141c" stroke-width="3"/>
          <line x1="154" y1="236" x2="154" y2="244" stroke="#17141c" stroke-width="3"/>
        </g>''',
        # Open velvet-lined violin case resting by piano
        '<ellipse cx="222" cy="288" rx="30" ry="10" fill="#2b1724" stroke="#120910" stroke-width="1.8"/>',
        '<ellipse cx="222" cy="288" rx="22" ry="6" fill="#7d1c2e"/>',
        '<line x1="344" y1="296" x2="344" y2="226" stroke="#deb962" stroke-width="3.5"/>',
        '<line x1="344" y1="294" x2="332" y2="300" stroke="#deb962" stroke-width="3"/><line x1="344" y1="294" x2="356" y2="300" stroke="#deb962" stroke-width="3"/>',
        '<rect x="324" y="206" width="40" height="24" fill="#fbf3dc" stroke="#382409" stroke-width="1.5"/>',
        '<line x1="330" y1="214" x2="358" y2="214" stroke="#362838" stroke-width="1.2"/><line x1="330" y1="220" x2="358" y2="220" stroke="#362838" stroke-width="1.2"/>',
        club_chair(376, 296, '#70357d', '#491e52', 76),
        table_lamp(158, 182, 0.8),
    ])
    render_svg(room_shell('#754982', '#4c2b57', '#321b3b', '#5c3820', '#331d0e', 'fan', '#ebd094', '#cfaf63', c_sofia), 'room_sofia.png', 512, 360)

    # 10. amandine (34, poor, day, comique) — Florist, bouquets, kraft paper, grumbles about Minou
    c_aman = '\n'.join([
        deco_window(200, 62, 112, 128, curtains='#d98da8', warm=True),
        deco_rug(96, 304, 320, 44, '#366e57', '#4e9175', '#d9b562'),
        '<rect x="66" y="148" width="90" height="146" fill="none" stroke="#18382e" stroke-width="3"/>',
        '<line x1="66" y1="196" x2="156" y2="196" stroke="#deb962" stroke-width="3"/>',
        '<line x1="66" y1="244" x2="156" y2="244" stroke="#deb962" stroke-width="3"/>',
        deco_palm(94, 196, 0.56),
        deco_palm(132, 196, 0.50),
        '<circle cx="94" cy="166" r="5" fill="#e0658a"/><circle cx="132" cy="170" r="5" fill="#f7e19c"/>',
        deco_palm(112, 244, 0.62),
        # Florist buckets of lilacs & kraft wrapping counter right
        deco_credenza(338, 294, 108, 60),
        '<polygon points="354,234 374,234 370,206 358,206" fill="#d97a9b" stroke="#3b1d28" stroke-width="1.4"/>',
        '<circle cx="364" cy="198" r="11" fill="#b382cf"/><circle cx="355" cy="204" r="7" fill="#e8799e"/><circle cx="373" cy="204" r="7" fill="#f7e5b0"/>',
        # Kraft paper bouquet roll + brass florist shears
        '<rect x="386" y="220" width="24" height="10" rx="3" fill="#c99e63" stroke="#472e12" stroke-width="1.3"/>',
        '<polygon points="312,296 334,296 336,262 310,262" fill="#2c6e5c" stroke="#102b22" stroke-width="1.5"/>',
        '<circle cx="318" cy="256" r="7" fill="#e8799e"/><circle cx="328" cy="255" r="7" fill="#b382cf"/><circle cx="323" cy="249" r="6" fill="#f7e5b0"/>',
        table_lamp(422, 234, 0.85),
    ])
    render_svg(room_shell('#ba8295', '#875165', '#57303f', '#664023', '#38210f', 'fan', '#f5e0b4', '#d4b266', c_aman), 'room_amandine.png', 512, 360)

    # 11. bruno (45, mid, day, comique) — Sports coach, courtyard workouts, dumbbells & pennant
    c_bruno = '\n'.join([
        deco_window(204, 66, 104, 120, curtains='#22594d', warm=True),
        framed_art(70, 70, 68, 86, '#143831', '<circle cx="104" cy="100" r="14" fill="#e5c16a"/><line x1="82" y1="126" x2="126" y2="126" stroke="#f7eed8" stroke-width="4"/><circle cx="82" cy="126" r="6" fill="#f7eed8"/><circle cx="126" cy="126" r="6" fill="#f7eed8"/>'),
        '<polygon points="354,82 436,96 354,110" fill="#a8202c" stroke="#e5c16a" stroke-width="2"/>',
        deco_rug(106, 304, 300, 44, '#1e5246', '#2f7364'),
        '<rect x="66" y="176" width="84" height="118" fill="none" stroke="#5e3a22" stroke-width="5"/>',
        '<line x1="68" y1="196" x2="148" y2="196" stroke="#8a5a33" stroke-width="4"/>',
        '<line x1="68" y1="218" x2="148" y2="218" stroke="#8a5a33" stroke-width="4"/>',
        '<line x1="68" y1="240" x2="148" y2="240" stroke="#8a5a33" stroke-width="4"/>',
        '<line x1="68" y1="262" x2="148" y2="262" stroke="#8a5a33" stroke-width="4"/>',
        # Vintage cast-iron barbell + leather medicine ball + athletic bench
        '<line x1="176" y1="290" x2="236" y2="290" stroke="#2c3036" stroke-width="4"/>',
        '<circle cx="176" cy="290" r="10" fill="#1e2226" stroke="#d4ad52" stroke-width="1.4"/>',
        '<circle cx="236" cy="290" r="10" fill="#1e2226" stroke="#d4ad52" stroke-width="1.4"/>',
        '<rect x="334" y="256" width="106" height="16" rx="4" fill="#824624" stroke="#1c1008" stroke-width="1.8"/>',
        '<rect x="344" y="272" width="8" height="24" fill="#2e241d"/><rect x="422" y="272" width="8" height="24" fill="#2e241d"/>',
        '<circle cx="316" cy="284" r="12" fill="#8f4b26" stroke="#2b1508" stroke-width="1.6"/>',
        floor_lamp(434, 296, 126),
    ])
    render_svg(room_shell('#548778', '#346155', '#1f3d35', '#6b4626', '#3d2511', 'chevron', '#f5e1a8', '#dfb966', c_bruno), 'room_bruno.png', 512, 360)

    # 12. vandenberg (58, rich, day, normal) — International consultant, business dinners penthouse
    c_vdb = '\n'.join([
        deco_window(68, 62, 114, 134, curtains='#123630'),
        # Cassandre-inspired 1928 transatlantic ocean liner poster!
        framed_art(206, 68, 86, 114, '#0c1f24', '''
          <polygon points="216,154 249,108 282,154" fill="#182b30" stroke="#f0d586" stroke-width="1.5"/>
          <polygon points="228,154 249,122 270,154" fill="#a8202c"/>
          <rect x="242" y="90" width="14" height="20" fill="#d4ad52"/>
          <path d="M214,162 Q249,154 284,162" fill="none" stroke="#52b8a4" stroke-width="2.5"/>
        '''),
        sunburst_mirror(384, 108, 28),
        fireplace(326, 294, 106, 104, '#1b2626', '#101919'),
        deco_rug(94, 304, 324, 44, '#0f2b27', '#1a4740', '#f5df9c'),
        deco_sofa(110, 294, 166, '#184a40', '#0e2e28', '#f0d586'),
        '<rect x="282" y="246" width="38" height="4" fill="url(#brassH)"/><rect x="282" y="278" width="38" height="4" fill="url(#brassH)"/>',
        '<line x1="286" y1="246" x2="286" y2="294" stroke="#deb962" stroke-width="2.5"/><line x1="316" y1="246" x2="316" y2="294" stroke="#deb962" stroke-width="2.5"/>',
        '<rect x="290" y="226" width="11" height="20" fill="#e6a843" fill-opacity="0.85" stroke="#fff3c4" stroke-width="1"/>',
        '<polygon points="306,246 312,246 310,236 308,236" fill="#fff7dc" stroke="#deb962" stroke-width="1"/>',
        '<circle cx="286" cy="294" r="4" fill="#d4ad52"/><circle cx="316" cy="294" r="4" fill="#d4ad52"/>',
        floor_lamp(94, 296, 134),
        deco_palm(442, 296, 0.96),
    ])
    render_svg(room_shell('#244742', '#132b28', '#0c1d1b', '#52321b', '#2b190c', 'diamond', '#f5df9c', '#ebd083', c_vdb), 'room_vandenberg.png', 512, 360)


def gen_vacant_room() -> None:
    """Empty Parisian 1925 apartment awaiting a new tenant (bare plaster, moving crates, dust sheet)."""
    c_vac = '\n'.join([
        deco_window(200, 66, 112, 124, curtains=None),
        # Bare brass ceiling hook where chandelier will hang
        '<line x1="256" y1="40" x2="256" y2="70" stroke="#9e8348" stroke-width="2.5"/>',
        '<circle cx="256" cy="72" r="4" fill="none" stroke="#9e8348" stroke-width="2"/>',
        # Stacked wooden moving crates left
        '<rect x="78" y="246" width="64" height="48" fill="#8a643b" stroke="#2e1d0d" stroke-width="1.8"/>',
        '<line x1="78" y1="246" x2="142" y2="294" stroke="#593d1f" stroke-width="1.6"/>',
        '<rect x="92" y="210" width="44" height="36" fill="#9c7347" stroke="#2e1d0d" stroke-width="1.8"/>',
        # Rolled-up canvas drop-cloth right
        '<ellipse cx="384" cy="288" rx="34" ry="9" fill="#d4cab4" stroke="#474036" stroke-width="1.6"/>',
    ])
    render_svg(room_shell('#78857e', '#56635d', '#3a4540', '#5c432b', '#362414', 'flute', '#b8b09c', '#9c8c68', c_vac), 'room_vacant.png', 512, 360)


def main() -> None:
    gen_base_rooms()
    gen_pool_rooms()
    gen_vacant_room()


if __name__ == '__main__':
    main()
