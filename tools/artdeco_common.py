#!/usr/bin/env python3
"""Shared SVG rendering utilities & 1925 Parisian Art Deco palette/defs."""
import math
import os
import subprocess
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SPRITES_DIR = os.path.join(ROOT, 'public', 'sprites')
os.makedirs(SPRITES_DIR, exist_ok=True)

# Authentic 1925-1935 Paris Art Deco palette (lacquer, emerald, brass, walnut, cream, ruby)
PAL = {
    'ink': '#161412',
    'ink_soft': '#2a241e',
    'obsidian': '#081313',
    'emerald_deep': '#0b2220',
    'emerald': '#113a34',
    'emerald_mid': '#1a564c',
    'emerald_light': '#2a7c6b',
    'brass_dark': '#7d5b20',
    'brass': '#c89f48',
    'brass_bright': '#ebd083',
    'brass_pale': '#f8e9b8',
    'cream': '#f4ead2',
    'cream_warm': '#e7d4ae',
    'cream_dark': '#cbb182',
    'walnut_dark': '#2d1c12',
    'walnut': '#4f3220',
    'walnut_mid': '#734a2e',
    'walnut_light': '#9b6a42',
    'mahogany': '#5c261d',
    'ruby_dark': '#6b121b',
    'ruby': '#a8202c',
    'ruby_bright': '#d93d4a',
    'sapphire': '#234a66',
    'sapphire_light': '#467ea3',
    'amber': '#d88c28',
    'amber_glow': '#ffcf6e',
    'plum': '#4a2b4f',
    'plum_light': '#784c80',
    'terracotta': '#b5523b',
    'sage': '#4b6e58',
    'ivory': '#fbf6e9',
}


def common_defs() -> str:
    """Reusable metallic brass, lacquer, wood, and warm lamp glow gradients."""
    return """
  <linearGradient id="brassV" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#f7e5a8"/>
    <stop offset="28%" stop-color="#d4ad52"/>
    <stop offset="68%" stop-color="#9e7629"/>
    <stop offset="100%" stop-color="#e3c06c"/>
  </linearGradient>
  <linearGradient id="brassH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0%" stop-color="#946e24"/>
    <stop offset="25%" stop-color="#f2dc96"/>
    <stop offset="55%" stop-color="#c69b40"/>
    <stop offset="85%" stop-color="#ebd284"/>
    <stop offset="100%" stop-color="#7c5a1c"/>
  </linearGradient>
  <linearGradient id="brassDiag" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#faeab5"/>
    <stop offset="40%" stop-color="#cfa54a"/>
    <stop offset="75%" stop-color="#87621d"/>
    <stop offset="100%" stop-color="#dfba63"/>
  </linearGradient>
  <linearGradient id="emeraldV" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#195248"/>
    <stop offset="55%" stop-color="#0e332e"/>
    <stop offset="100%" stop-color="#071d1b"/>
  </linearGradient>
  <linearGradient id="obsidianV" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#162222"/>
    <stop offset="100%" stop-color="#081010"/>
  </linearGradient>
  <linearGradient id="walnutV" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#784d30"/>
    <stop offset="50%" stop-color="#51321f"/>
    <stop offset="100%" stop-color="#311c11"/>
  </linearGradient>
  <linearGradient id="walnutH" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0%" stop-color="#3d2416"/>
    <stop offset="45%" stop-color="#6b442a"/>
    <stop offset="100%" stop-color="#341e12"/>
  </linearGradient>
  <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#fff4c4" stop-opacity="0.85"/>
    <stop offset="40%" stop-color="#ffd275" stop-opacity="0.34"/>
    <stop offset="100%" stop-color="#ffaa3b" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="softGlow" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#ffe7a3" stop-opacity="0.55"/>
    <stop offset="55%" stop-color="#f2b857" stop-opacity="0.16"/>
    <stop offset="100%" stop-color="#d49030" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="glassNight" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#091f24"/>
    <stop offset="65%" stop-color="#143a3d"/>
    <stop offset="100%" stop-color="#214d4a"/>
  </linearGradient>
  <linearGradient id="glassWarm" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#fff6d1"/>
    <stop offset="65%" stop-color="#f6d587"/>
    <stop offset="100%" stop-color="#d9a54a"/>
  </linearGradient>
  <linearGradient id="rubyGem" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ff7a84"/>
    <stop offset="35%" stop-color="#c42231"/>
    <stop offset="100%" stop-color="#5c0d16"/>
  </linearGradient>
  <filter id="softShadow" x="-15%" y="-15%" width="130%" height="130%">
    <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#090705" flood-opacity="0.45"/>
  </filter>
"""


def svg_doc(w: int, h: int, body: str, extra_defs: str = '') -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
        f'viewBox="0 0 {w} {h}">\n'
        f'<defs>\n{common_defs()}\n{extra_defs}\n</defs>\n'
        f'{body}\n'
        f'</svg>\n'
    )


def render_svg(svg_content: str, filename: str, w: int, h: int) -> None:
    out_path = os.path.join(SPRITES_DIR, filename)
    with tempfile.NamedTemporaryFile('w', suffix='.svg', delete=False, encoding='utf-8') as f:
        f.write(svg_content)
        tmp_svg = f.name
    try:
        subprocess.run(
            ['rsvg-convert', '-w', str(w), '-h', str(h), '-o', out_path, tmp_svg],
            check=True,
            capture_output=True,
        )
    finally:
        os.unlink(tmp_svg)
    print(f'ok {filename} ({w}x{h})')


def sunburst_rays(cx: float, cy: float, r_in: float, r_out: float, count: int,
                  color: str = '#d4ad52', opacity: float = 0.28, width: float = 1.6) -> str:
    lines = []
    for i in range(count):
        ang = (2 * math.pi * i) / count
        x1 = cx + math.cos(ang) * r_in
        y1 = cy + math.sin(ang) * r_in
        x2 = cx + math.cos(ang) * r_out
        y2 = cy + math.sin(ang) * r_out
        lines.append(
            f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" '
            f'stroke="{color}" stroke-width="{width}" stroke-opacity="{opacity}"/>'
        )
    return '\n'.join(lines)


def deco_star(cx: float, cy: float, r: float, fill: str = '#f8e9b8', opacity: float = 0.92) -> str:
    """Crisp 4-pointed Art Deco diamond star."""
    ir = r * 0.24
    pts = [
        (cx, cy - r), (cx + ir, cy - ir),
        (cx + r, cy), (cx + ir, cy + ir),
        (cx, cy + r), (cx - ir, cy + ir),
        (cx - r, cy), (cx - ir, cy - ir),
    ]
    d = ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts)
    return f'<polygon points="{d}" fill="{fill}" fill-opacity="{opacity}"/>'


def octagon_points(cx: float, cy: float, rx: float, ry: float, cut: float = 0.28) -> str:
    cx0, cy0 = cx - rx, cy - ry
    cx1, cy1 = cx + rx, cy + ry
    dx, dy = rx * 2 * cut, ry * 2 * cut
    pts = [
        (cx0 + dx, cy0), (cx1 - dx, cy0),
        (cx1, cy0 + dy), (cx1, cy1 - dy),
        (cx1 - dx, cy1), (cx0 + dx, cy1),
        (cx0, cy1 - dy), (cx0, cy0 + dy),
    ]
    return ' '.join(f'{x:.1f},{y:.1f}' for x, y in pts)
