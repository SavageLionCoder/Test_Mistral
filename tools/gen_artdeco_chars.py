#!/usr/bin/env python3
"""Generates all 20 cohesive 1925-1935 French Art Deco characters & portraits:
   - resident_<id>.png (256x320, transparent background, grounded at y=308)
   - portrait_<id>.png (160x160, Art Deco sunburst medallion bust)
   Covers all 8 base residents (residents.json) + all 12 pool residents (residents_pool.json).
"""
from artdeco_common import render_svg, sunburst_rays, svg_doc

INK = '#1c1612'


def shade_hex(hex_col: str, factor: float) -> str:
    h = hex_col.lstrip('#')
    r = max(0, min(255, int(int(h[0:2], 16) * factor)))
    g = max(0, min(255, int(int(h[2:4], 16) * factor)))
    b = max(0, min(255, int(int(h[4:6], 16) * factor)))
    return f'#{r:02x}{g:02x}{b:02x}'


def draw_person(spec: dict, cx: float = 128, foot_y: float = 308, scale: float = 1.0) -> str:
    """Draws a single coherent 1925 French Art Deco ligne-claire figure grounded at (cx, foot_y)."""
    skin = spec.get('skin', '#f0c8a8')
    skin_sh = shade_hex(skin, 0.87)
    hair = spec.get('hair', '#3b281c')
    hair_hi = shade_hex(hair, 1.25)
    top = spec.get('top', '#2a5a52')
    top_sh = shade_hex(top, 0.78)
    bot = spec.get('bot', '#1d2b36')
    bot_sh = shade_hex(bot, 0.78)
    accent = spec.get('accent', '#d4ad52')
    shoe = spec.get('shoe', '#261b14')
    gender = spec.get('gender', 'f')
    style = spec.get('hair_style', 'bob')
    age = spec.get('age', 35)
    garment = spec.get('garment', 'skirt' if gender == 'f' else 'trousers')
    smile = spec.get('smile', 'warm')
    glasses = spec.get('glasses', None)
    hat = spec.get('hat', None)
    mustache = spec.get('mustache', None)
    beard = spec.get('beard', False)
    neckwear = spec.get('neckwear', None)
    prop = spec.get('prop', None)
    apron = spec.get('apron', None)
    broad = spec.get('broad', False)
    wealth = spec.get('wealth', 'mid')
    shady = spec.get('shady', False)
    tired = spec.get('tired', False)
    stole = spec.get('stole', False)
    pocket_square = spec.get('pocket_square', False)
    earrings = spec.get('earrings', False)
    starry = spec.get('starry', False)
    flour_dust = spec.get('flour_dust', False)
    pencil_hair = spec.get('pencil_hair', False)
    cat_companion = spec.get('cat_companion', False)
    patched = spec.get('patched', False)

    # Anatomically balanced 1920s editorial proportions (~5.6 heads tall)
    # Youth (<=22) slightly slimmer, elderly (>=78) slightly more delicate
    age_sh = -2 if age <= 22 else (-1 if age >= 78 else 0)
    sh_w = (34 if (gender == 'm' and broad) else (29 if gender == 'm' else 24)) + age_sh
    waist_w = (24 if gender == 'm' else 19) + (age_sh if age <= 22 else 0)
    hip_w = 26 if gender == 'm' else 25

    s = [f'<g transform="translate({cx},{foot_y}) scale({scale})">']

    # --- Back hair layer (behind neck/shoulders) ---
    if style == 'bob':
        s.append(f'<path d="M-24,-226 C-28,-204 -26,-184 -18,-178 L18,-178 C26,-184 28,-204 24,-226 Z" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')
    elif style == 'waves':
        s.append(f'<path d="M-25,-228 C-30,-204 -32,-176 -22,-162 L22,-162 C32,-176 30,-204 25,-228 Z" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')
    elif style == 'chignon':
        s.append(f'<circle cx="-22" cy="-218" r="12" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')
        if pencil_hair:
            s.append(f'<line x1="-34" y1="-230" x2="-10" y2="-206" stroke="#e6b843" stroke-width="3" stroke-linecap="round"/>')
            s.append(f'<circle cx="-34" cy="-230" r="2.2" fill="#d97585"/>')
    elif style == 'curls':
        s.append(f'<circle cx="-20" cy="-214" r="10" fill="{hair}" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<circle cx="20" cy="-214" r="10" fill="{hair}" stroke="{INK}" stroke-width="2"/>')

    # --- Legs & 1920s Footwear ---
    if garment == 'skirt' or garment == 'dress':
        s.append(f'<path d="M-14,-82 L-11,-14 L-3,-14 L-3,-82 Z" fill="{skin_sh}" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<path d="M14,-82 L11,-14 L3,-14 L3,-82 Z" fill="{skin}" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<path d="M-16,-14 L-2,-14 L-1,-2 L-19,-2 Q-20,-10 -16,-14 Z" fill="{shoe}" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<path d="M2,-14 L16,-14 Q20,-10 19,-2 L1,-2 Z" fill="{shoe}" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<line x1="-13" y1="-15" x2="-3" y2="-15" stroke="{shoe}" stroke-width="2.2"/>')
        s.append(f'<line x1="3" y1="-15" x2="13" y2="-15" stroke="{shoe}" stroke-width="2.2"/>')
    else:
        s.append(f'<path d="M-{hip_w},-118 L-2,-118 L-4,-12 L-22,-12 Z" fill="{bot}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<path d="M2,-118 L{hip_w},-118 L22,-12 L4,-12 Z" fill="{bot_sh}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<line x1="-13" y1="-110" x2="-13" y2="-16" stroke="{INK}" stroke-opacity="0.28" stroke-width="1.3"/>')
        s.append(f'<line x1="13" y1="-110" x2="13" y2="-16" stroke="{INK}" stroke-opacity="0.28" stroke-width="1.3"/>')
        if patched:
            # Subtle stitched cloth knee patch on modest student/courier trousers
            s.append(f'<rect x="-18" y="-66" width="11" height="12" rx="1" fill="{shade_hex(bot, 1.25)}" stroke="{INK}" stroke-width="1.1" stroke-dasharray="2 1.5"/>')
        s.append(f'<path d="M-22,-12 L-4,-12 L-3,-1 L-27,-1 Q-28,-8 -22,-12 Z" fill="{shoe}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<path d="M4,-12 L22,-12 Q28,-8 27,-1 L3,-1 Z" fill="{shoe}" stroke="{INK}" stroke-width="2.2"/>')

    # --- Torso, Tailored Coat / Dress / Skirt ---
    if garment == 'skirt':
        s.append(f'<path d="M-{waist_w},-130 L{waist_w},-130 L32,-54 L-32,-54 Z" fill="{bot}" stroke="{INK}" stroke-width="2.2"/>')
        for px in (-14, 0, 14):
            s.append(f'<line x1="{px*0.6:.1f}" y1="-128" x2="{px}" y2="-56" stroke="{bot_sh}" stroke-width="1.6"/>')
        s.append(f'<path d="M-{sh_w},-182 Q0,-190 {sh_w},-182 L{waist_w+2},-122 L-{waist_w+2},-122 Z" fill="{top}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<path d="M2,-184 L{sh_w},-182 L{waist_w+2},-122 L2,-122 Z" fill="{top_sh}" fill-opacity="0.38"/>')
    elif garment == 'dress':
        s.append(f'<path d="M-{sh_w},-182 Q0,-190 {sh_w},-182 L{waist_w+2},-126 L30,-52 L-30,-52 L-{waist_w+2},-126 Z" fill="{top}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<path d="M4,-184 L{sh_w},-182 L{waist_w+2},-126 L30,-52 L4,-52 Z" fill="{top_sh}" fill-opacity="0.32"/>')
        if starry:
            # Tiny golden celestial constellations embroidered on Céleste's evening gown
            for sx, sy in [(-14, -92), (10, -76), (-6, -68), (15, -108), (0, -148)]:
                s.append(f'<circle cx="{sx}" cy="{sy}" r="1.8" fill="#f7e39c"/>')
        # Drop-waist belt (gold Art Deco buckle for mid/rich, simple cloth sash for poor)
        s.append(f'<rect x="-{waist_w+2}" y="-128" width="{(waist_w+2)*2}" height="7" fill="{accent}" stroke="{INK}" stroke-width="1.5"/>')
        if wealth != 'poor':
            s.append(f'<rect x="-5" y="-129" width="10" height="9" fill="#ebd083" stroke="{INK}" stroke-width="1.3"/>')
        if wealth == 'rich':
            # Subtle golden Art Deco hem piping for haute couture dresses
            s.append(f'<line x1="-28" y1="-58" x2="28" y2="-58" stroke="#f0d586" stroke-width="1.8"/>')
    elif garment == 'suit':
        s.append(f'<path d="M-{sh_w},-184 Q0,-192 {sh_w},-184 L{hip_w+2},-106 L-{hip_w+2},-106 Z" fill="{top}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<path d="M2,-188 L{sh_w},-184 L{hip_w+2},-106 L2,-106 Z" fill="{top_sh}" fill-opacity="0.36"/>')
        s.append(f'<polygon points="-10,-186 10,-186 0,-144" fill="#faf3e3" stroke="{INK}" stroke-width="1.6"/>')
        s.append(f'<polygon points="-3,-180 3,-180 5,-150 0,-144 -5,-150" fill="{accent}" stroke="{INK}" stroke-width="1.2"/>')
        s.append(f'<polygon points="-11,-186 -20,-168 -13,-164 -18,-154 0,-142" fill="{top_sh}" stroke="{INK}" stroke-width="1.5"/>')
        s.append(f'<polygon points="11,-186 20,-168 13,-164 18,-154 0,-142" fill="{top_sh}" stroke="{INK}" stroke-width="1.5"/>')
        if pocket_square or wealth == 'rich':
            s.append(f'<polygon points="11,-162 20,-162 17,-170 13,-168" fill="{accent if pocket_square else "#fbf3dc"}" stroke="{INK}" stroke-width="1"/>')
        btn_col = '#f5df9c' if wealth == 'rich' else '#c89f48'
        s.append(f'<circle cx="5" cy="-134" r="2.6" fill="{btn_col}" stroke="{INK}" stroke-width="1"/>')
        s.append(f'<circle cx="5" cy="-120" r="2.6" fill="{btn_col}" stroke="{INK}" stroke-width="1"/>')
    else:
        s.append(f'<path d="M-{sh_w},-184 Q0,-192 {sh_w},-184 L{waist_w+3},-114 L-{waist_w+3},-114 Z" fill="{top}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<path d="M3,-188 L{sh_w},-184 L{waist_w+3},-114 L3,-114 Z" fill="{top_sh}" fill-opacity="0.35"/>')
        s.append(f'<polygon points="-9,-186 9,-186 0,-168" fill="#faf3e3" stroke="{INK}" stroke-width="1.5"/>')
        if spec.get('stripes'):
            for sy in (-168, -154, -140, -126):
                s.append(f'<line x1="-{sh_w-4}" y1="{sy}" x2="{sh_w-4}" y2="{sy}" stroke="{accent}" stroke-width="4.5"/>')
        if spec.get('suspenders'):
            s.append(f'<line x1="-12" y1="-184" x2="-12" y2="-114" stroke="{accent}" stroke-width="4"/>')
            s.append(f'<line x1="12" y1="-184" x2="12" y2="-114" stroke="{accent}" stroke-width="4"/>')
        if spec.get('brass_buttons'):
            for by in (-170, -156, -142, -128):
                s.append(f'<circle cx="-7" cy="{by}" r="2.5" fill="#ebd083" stroke="{INK}" stroke-width="1"/>')
                s.append(f'<circle cx="7" cy="{by}" r="2.5" fill="#ebd083" stroke="{INK}" stroke-width="1"/>')

    # --- Optional Apron (Léon, Hugo, Amandine) ---
    if apron:
        s.append(f'<path d="M-15,-172 L15,-172 L22,-66 L-22,-66 Z" fill="{apron}" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<line x1="-18" y1="-126" x2="18" y2="-126" stroke="{INK}" stroke-width="1.6"/>')
        s.append(f'<rect x="-11" y="-114" width="22" height="16" rx="2" fill="{shade_hex(apron, 0.9)}" stroke="{INK}" stroke-width="1.4"/>')
        if flour_dust:
            s.append('<ellipse cx="-8" cy="-84" rx="7" ry="4" fill="#ffffff" fill-opacity="0.55"/>')
            s.append('<ellipse cx="10" cy="-98" rx="5" ry="3" fill="#ffffff" fill-opacity="0.48"/>')

    # --- Neckwear / Jewelry / Rich Fur Stole ---
    if stole:
        # 1925 Parisian haute-couture ivory/champagne fur stole draped over shoulders
        s.append(f'<path d="M-{sh_w+6},-176 Q0,-192 {sh_w+6},-176 Q{sh_w+8},-156 {sh_w-4},-150 Q0,-162 -{sh_w-4},-150 Q-{sh_w+8},-156 -{sh_w+6},-176 Z" fill="#f5ede0" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<path d="M-{sh_w+2},-170 Q0,-182 {sh_w+2},-170" fill="none" stroke="#d9ccb8" stroke-width="1.4" stroke-dasharray="4 3"/>')
    if neckwear == 'pearls':
        for px, py in [(-11, -182), (-6, -178), (0, -176), (6, -178), (11, -182)]:
            s.append(f'<circle cx="{px}" cy="{py}" r="3.2" fill="#fbf6e9" stroke="{INK}" stroke-width="1"/>')
    elif neckwear == 'scarf':
        s.append(f'<path d="M-15,-184 Q0,-170 15,-184 L12,-172 Q0,-162 -12,-172 Z" fill="{accent}" stroke="{INK}" stroke-width="1.6"/>')
        s.append(f'<polygon points="4,-174 14,-174 17,-144 6,-144" fill="{accent}" stroke="{INK}" stroke-width="1.6"/>')
    elif neckwear == 'pendant':
        s.append(f'<polyline points="-10,-184 0,-164 10,-184" fill="none" stroke="#ebd083" stroke-width="1.6"/>')
        s.append(f'<polygon points="0,-168 6,-160 0,-152 -6,-160" fill="#ebd083" stroke="{INK}" stroke-width="1.2"/>')
    elif neckwear == 'whistle':
        s.append(f'<polyline points="-10,-184 0,-156 10,-184" fill="none" stroke="#2a241e" stroke-width="1.5"/>')
        s.append(f'<rect x="-5" y="-158" width="10" height="6" rx="2" fill="#ebd083" stroke="{INK}" stroke-width="1.2"/>')
    elif neckwear == 'shawl':
        s.append(f'<path d="M-{sh_w+3},-182 Q0,-192 {sh_w+3},-182 L{sh_w+5},-148 Q0,-132 -{sh_w+5},-148 Z" fill="{accent}" stroke="{INK}" stroke-width="2"/>')
    elif neckwear == 'nurse_collar':
        s.append(f'<polygon points="-14,-186 0,-172 14,-186 8,-188 0,-180 -8,-188" fill="#fbf6e9" stroke="{INK}" stroke-width="1.4"/>')
        s.append(f'<circle cx="11" cy="-164" r="5" fill="#fbf6e9" stroke="{INK}" stroke-width="1.2"/>')
        s.append(f'<line x1="11" y1="-167" x2="11" y2="-161" stroke="#c42231" stroke-width="2"/><line x1="8" y1="-164" x2="14" y2="-164" stroke="#c42231" stroke-width="2"/>')
    elif neckwear == 'pocket_chain':
        s.append(f'<path d="M-12,-130 Q0,-118 14,-130" fill="none" stroke="#ebd083" stroke-width="2"/>')
    elif neckwear == 'strap':
        s.append(f'<line x1="-18" y1="-184" x2="18" y2="-118" stroke="#5c351a" stroke-width="6.5"/>')
        s.append(f'<line x1="-18" y1="-184" x2="18" y2="-118" stroke="#c89f48" stroke-width="1.2" stroke-dasharray="6 8"/>')

    # --- Arms & Hands ---
    arm_col = top
    if prop == 'teacup':
        s.append(f'<path d="M-{sh_w},-180 Q-{sh_w+10},-154 -14,-130 L-9,-138 L-{sh_w-2},-164 Z" fill="{arm_col}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<path d="M{sh_w},-180 Q{sh_w+10},-154 14,-130 L9,-138 L{sh_w-2},-164 Z" fill="{top_sh}" stroke="{INK}" stroke-width="2.2"/>')
    elif spec.get('rolled_sleeves'):
        s.append(f'<path d="M-{sh_w},-180 Q-{sh_w+10},-156 -{sh_w+4},-136 L-{sh_w-6},-138 L-{sh_w-2},-164 Z" fill="{arm_col}" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<path d="M{sh_w},-180 Q{sh_w+10},-156 {sh_w+4},-136 L{sh_w-6},-138 L{sh_w-2},-164 Z" fill="{top_sh}" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<path d="M-{sh_w+3},-138 L-{sh_w-1},-116 L-{sh_w-8},-118 L-{sh_w-7},-138 Z" fill="{skin}" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<path d="M{sh_w+3},-138 L{sh_w-1},-116 L{sh_w-8},-118 L{sh_w-7},-138 Z" fill="{skin_sh}" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<circle cx="-{sh_w-2}" cy="-115" r="6" fill="{skin}" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<circle cx="{sh_w-2}" cy="-115" r="6" fill="{skin_sh}" stroke="{INK}" stroke-width="1.8"/>')
    else:
        s.append(f'<path d="M-{sh_w},-180 Q-{sh_w+12},-150 -{sh_w+4},-118 L-{sh_w-7},-120 L-{sh_w-2},-164 Z" fill="{arm_col}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<path d="M{sh_w},-180 Q{sh_w+12},-150 {sh_w+4},-118 L{sh_w-7},-120 L{sh_w-2},-164 Z" fill="{top_sh}" stroke="{INK}" stroke-width="2.2"/>')
        s.append(f'<circle cx="-{sh_w-2}" cy="-115" r="6" fill="{skin}" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<circle cx="{sh_w-2}" cy="-115" r="6" fill="{skin_sh}" stroke="{INK}" stroke-width="1.8"/>')

    # --- Signature Period Props ---
    if prop == 'teacup':
        s.append(f'<path d="M-10,-136 L10,-136 L7,-122 L-7,-122 Z" fill="#fbf5e6" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<line x1="-13" y1="-122" x2="13" y2="-122" stroke="#d4ad52" stroke-width="2.5"/>')
        s.append(f'<circle cx="-12" cy="-130" r="5" fill="{skin}" stroke="{INK}" stroke-width="1.6"/>')
        s.append(f'<circle cx="12" cy="-130" r="5" fill="{skin}" stroke="{INK}" stroke-width="1.6"/>')
    elif prop == 'book_coffee':
        # Lucas: medical textbook in right hand + steaming coffee mug in left hand!
        s.append(f'<rect x="{sh_w-10}" y="-146" width="22" height="30" rx="2" fill="#7a242c" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<line x1="{sh_w-4}" y1="-144" x2="{sh_w-4}" y2="-118" stroke="#ebd083" stroke-width="1.6"/>')
        s.append(f'<rect x="-{sh_w+10}" y="-128" width="14" height="14" rx="2" fill="#fbf3dc" stroke="{INK}" stroke-width="1.6"/>')
        s.append(f'<path d="M-{sh_w+3},-130 Q-{sh_w+6},-138 -{sh_w+1},-144" fill="none" stroke="#fff7dc" stroke-opacity="0.75" stroke-width="1.4"/>')
    elif prop == 'book':
        s.append(f'<rect x="{sh_w-10}" y="-146" width="22" height="30" rx="2" fill="#7a242c" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<line x1="{sh_w-4}" y1="-144" x2="{sh_w-4}" y2="-118" stroke="#ebd083" stroke-width="1.6"/>')
    elif prop == 'scroll':
        # M. Leroy: rolled historical map of Paris
        s.append(f'<g transform="translate({sh_w+2},-128) rotate(-20)"><rect x="-6" y="-22" width="12" height="44" rx="3" fill="#f2e1ba" stroke="{INK}" stroke-width="1.8"/><rect x="-7" y="-3" width="14" height="6" fill="#9c2932" stroke="{INK}" stroke-width="1.1"/></g>')
    elif prop == 'drill':
        # Jonas (Couple 1A): vintage 1920s hand crank drill for weekend renovations!
        s.append(f'<g transform="translate({sh_w+4},-118) rotate(-14)"><rect x="-12" y="-5" width="20" height="9" rx="2" fill="#5e3a20" stroke="{INK}" stroke-width="1.6"/><circle cx="8" cy="-1" r="6" fill="url(#brassDiag)" stroke="{INK}" stroke-width="1.5"/><line x1="14" y1="-1" x2="28" y2="-1" stroke="#3b434a" stroke-width="2.5"/></g>')
    elif prop == 'fire_helmet':
        # Paul: gleaming brass Parisian firefighter helmet tucked under arm!
        s.append(f'<g transform="translate({sh_w+2},-124)"><path d="M-16,6 C-16,-14 16,-14 16,6 Z" fill="url(#brassDiag)" stroke="{INK}" stroke-width="1.8"/><rect x="-20" y="4" width="40" height="5" rx="2" fill="url(#brassH)" stroke="{INK}" stroke-width="1.4"/></g>')
    elif prop == 'med_bag':
        # Inès: leather ER medical bag with red cross emblem
        s.append(f'<g transform="translate({sh_w+2},-106)"><rect x="-14" y="-10" width="28" height="22" rx="4" fill="#6b3a22" stroke="{INK}" stroke-width="1.8"/><circle cx="0" cy="1" r="6" fill="#faf4e6"/><line x1="0" y1="-3" x2="0" y2="5" stroke="#c42231" stroke-width="2.4"/><line x1="-4" y1="1" x2="4" y2="1" stroke="#c42231" stroke-width="2.4"/></g>')
    elif prop == 'dumbbell':
        # Bruno: vintage cast-iron athletic dumbbell
        s.append(f'<g transform="translate({sh_w+4},-116) rotate(-18)"><line x1="-14" y1="0" x2="14" y2="0" stroke="#2c3036" stroke-width="4"/><circle cx="-14" cy="0" r="7" fill="#1e2226" stroke="#d4ad52" stroke-width="1.4"/><circle cx="14" cy="0" r="7" fill="#1e2226" stroke="#d4ad52" stroke-width="1.4"/></g>')
    elif prop == 'camera':
        # Nina: vintage 1920s bellows press camera
        s.append(f'<g transform="translate({sh_w+2},-124)"><rect x="-13" y="-10" width="26" height="20" rx="3" fill="#23211e" stroke="#c89f48" stroke-width="1.6"/><circle cx="0" cy="0" r="6" fill="#5e8a96" stroke="#ebd083" stroke-width="1.5"/><rect x="-5" y="-15" width="10" height="5" fill="#d4ad52" stroke="{INK}" stroke-width="1"/></g>')
    elif prop == 'binoculars':
        # Roger: vintage brass binoculars for watching the lobby & street
        s.append(f'<g transform="translate({sh_w+2},-120)"><rect x="-10" y="-6" width="9" height="14" rx="2" fill="#2b2620" stroke="#d4ad52" stroke-width="1.4"/><rect x="1" y="-6" width="9" height="14" rx="2" fill="#2b2620" stroke="#d4ad52" stroke-width="1.4"/></g>')
    elif prop == 'record':
        s.append(f'<circle cx="{sh_w+4}" cy="-126" r="18" fill="#18181a" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<circle cx="{sh_w+4}" cy="-126" r="6" fill="#d99a36"/>')
        s.append(f'<circle cx="{sh_w+4}" cy="-126" r="2" fill="#18181a"/>')
    elif prop == 'knitting':
        s.append(f'<circle cx="0" cy="-128" r="11" fill="#c97294" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<line x1="-18" y1="-140" x2="18" y2="-118" stroke="#ebd083" stroke-width="2.2"/>')
        s.append(f'<line x1="18" y1="-140" x2="-18" y2="-118" stroke="#ebd083" stroke-width="2.2"/>')
    elif prop == 'spyglass':
        s.append(f'<g transform="translate({sh_w-2},-132) rotate(-32)"><rect x="-18" y="-5" width="38" height="10" rx="2" fill="url(#brassV)" stroke="{INK}" stroke-width="1.8"/></g>')
    elif prop == 'gear':
        s.append(f'<circle cx="{sh_w+2}" cy="-126" r="13" fill="url(#brassDiag)" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<circle cx="{sh_w+2}" cy="-126" r="5" fill="#2b1e12"/>')
    elif prop == 'notepad':
        s.append(f'<rect x="{sh_w-10}" y="-142" width="18" height="24" rx="2" fill="#fbf3dc" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<line x1="{sh_w-6}" y1="-134" x2="{sh_w+4}" y2="-134" stroke="#364a47" stroke-width="1.4"/>')
        s.append(f'<line x1="{sh_w-6}" y1="-128" x2="{sh_w+4}" y2="-128" stroke="#364a47" stroke-width="1.4"/>')
    elif prop == 'baguette':
        s.append(f'<g transform="translate({sh_w-6},-146) rotate(18)"><rect x="-7" y="-28" width="14" height="58" rx="7" fill="#df9f44" stroke="{INK}" stroke-width="2"/><line x1="-4" y1="-14" x2="4" y2="-8" stroke="#7d4a14" stroke-width="1.6"/><line x1="-4" y1="0" x2="4" y2="6" stroke="#7d4a14" stroke-width="1.6"/><line x1="-4" y1="14" x2="4" y2="20" stroke="#7d4a14" stroke-width="1.6"/></g>')
    elif prop == 'violin':
        s.append(f'<g transform="translate({sh_w+2},-132) rotate(14)"><ellipse cx="0" cy="8" rx="11" ry="15" fill="#9c481e" stroke="{INK}" stroke-width="2"/><ellipse cx="0" cy="-7" rx="8" ry="9" fill="#9c481e" stroke="{INK}" stroke-width="2"/><rect x="-2" y="-34" width="4" height="24" fill="#2b170c" stroke="{INK}" stroke-width="1.2"/><line x1="-4" y1="6" x2="-4" y2="12" stroke="#1c120a" stroke-width="1.4"/><line x1="4" y1="6" x2="4" y2="12" stroke="#1c120a" stroke-width="1.4"/><line x1="-14" y1="-20" x2="14" y2="18" stroke="#ebd083" stroke-width="1.8"/></g>')
    elif prop == 'bouquet':
        s.append(f'<polygon points="{sh_w-14},-122 {sh_w+10},-122 {sh_w-2},-98" fill="#d9c298" stroke="{INK}" stroke-width="1.6"/>')
        s.append(f'<circle cx="{sh_w-8}" cy="-130" r="7" fill="#c972a4" stroke="{INK}" stroke-width="1.3"/><circle cx="{sh_w+4}" cy="-130" r="7" fill="#e894b2" stroke="{INK}" stroke-width="1.3"/><circle cx="{sh_w-2}" cy="-138" r="7" fill="#9f7ac9" stroke="{INK}" stroke-width="1.3"/>')
    elif prop == 'cane':
        s.append(f'<line x1="{sh_w+4}" y1="-116" x2="{sh_w+12}" y2="0" stroke="#241914" stroke-width="4" stroke-linecap="round"/>')
        s.append(f'<path d="M{sh_w-2},-116 Q{sh_w+4},-126 {sh_w+10},-116" fill="none" stroke="#fbf3dc" stroke-width="4.5" stroke-linecap="round"/>')
    elif prop == 'parcel_whisk':
        # Enzo (shady culinary student): mysterious sealed parcel in right hand + pastry whisk in left!
        s.append(f'<rect x="{sh_w-8}" y="-134" width="24" height="20" rx="2" fill="#a88052" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<line x1="{sh_w+4}" y1="-134" x2="{sh_w+4}" y2="-114" stroke="#6b241d" stroke-width="2.2"/>')
        s.append(f'<line x1="-{sh_w+4}" y1="-114" x2="-{sh_w+8}" y2="-136" stroke="#6e4422" stroke-width="3.2" stroke-linecap="round"/>')
        s.append(f'<ellipse cx="-{sh_w+10}" cy="-144" rx="6" ry="9" fill="none" stroke="#cfd5db" stroke-width="1.6"/>')
    elif prop == 'fan':
        s.append(f'<path d="M{sh_w-4},-120 L{sh_w+16},-140 A24,24 0 0,1 {sh_w+22},-112 Z" fill="url(#brassDiag)" stroke="{INK}" stroke-width="1.6"/>')
    elif prop == 'baby':
        s.append(f'<ellipse cx="0" cy="-140" rx="18" ry="11" fill="#f7ebd0" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<circle cx="-11" cy="-143" r="8" fill="{skin}" stroke="{INK}" stroke-width="1.6"/>')
        s.append(f'<circle cx="-13" cy="-144" r="1.4" fill="{INK}"/><circle cx="-8" cy="-144" r="1.4" fill="{INK}"/>')

    # --- Companion cat Minou sitting at Mamie's feet! ---
    if cat_companion:
        s.append(f'<g transform="translate(36,-2)">')
        s.append(f'<ellipse cx="0" cy="-12" rx="11" ry="13" fill="#d97a32" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<circle cx="0" cy="-27" r="8" fill="#e3883e" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<polygon points="-6,-32 -4,-40 0,-34" fill="#e3883e" stroke="{INK}" stroke-width="1.4"/>')
        s.append(f'<polygon points="0,-34 4,-40 6,-32" fill="#e3883e" stroke="{INK}" stroke-width="1.4"/>')
        s.append(f'<circle cx="-3" cy="-28" r="1.3" fill="{INK}"/><circle cx="3" cy="-28" r="1.3" fill="{INK}"/>')
        s.append(f'<path d="M10,-8 Q18,-18 14,-28" fill="none" stroke="#c46622" stroke-width="3.5" stroke-linecap="round"/>')
        s.append('</g>')

    # --- Neck & Head (refined 1925 Art Deco editorial proportions) ---
    s.append(f'<rect x="-7" y="-200" width="14" height="19" rx="5" fill="{skin_sh}" stroke="{INK}" stroke-width="2"/>')
    s.append(f'<circle cx="-20" cy="-218" r="4.8" fill="{skin}" stroke="{INK}" stroke-width="1.8"/>')
    s.append(f'<circle cx="20" cy="-218" r="4.8" fill="{skin_sh}" stroke="{INK}" stroke-width="1.8"/>')
    if earrings or (wealth == 'rich' and gender == 'f'):
        s.append('<polygon points="-20,-212 -17,-205 -20,-200 -23,-205" fill="#f5df9c" stroke="#38250a" stroke-width="1"/>')
        s.append('<polygon points="20,-212 23,-205 20,-200 17,-205" fill="#f5df9c" stroke="#38250a" stroke-width="1"/>')

    jaw_path = (
        'M-19,-224 C-19,-244 19,-244 19,-224 C19,-204 12,-194 0,-193 C-12,-194 -19,-204 -19,-224 Z'
        if gender == 'f'
        else 'M-20,-224 C-20,-245 20,-245 20,-224 C20,-206 14,-194 0,-193 C-14,-194 -20,-206 -20,-224 Z'
    )
    s.append(f'<path d="{jaw_path}" fill="{skin}" stroke="{INK}" stroke-width="2.2"/>')
    s.append(f'<path d="M6,-240 C16,-237 19,-226 19,-220 C19,-205 12,-195 2,-194 C10,-202 12,-220 6,-240 Z" fill="{skin_sh}" fill-opacity="0.45"/>')

    # Subtle age character lines (60+ gentle laugh lines, 78+ soft forehead/smile lines)
    if age >= 60:
        s.append(f'<path d="M-12,-206 Q-14,-202 -11,-199 M12,-206 Q14,-202 11,-199" fill="none" stroke="{skin_sh}" stroke-width="1.2" stroke-linecap="round"/>')
    if age >= 78:
        s.append(f'<path d="M-7,-233 Q0,-234 7,-233" fill="none" stroke="{skin_sh}" stroke-width="1.1"/>')

    # Cheek warmth
    s.append('<ellipse cx="-11" cy="-210" rx="4.2" ry="2.4" fill="#d9756c" fill-opacity="0.28"/>')
    s.append('<ellipse cx="11" cy="-210" rx="4.2" ry="2.4" fill="#d9756c" fill-opacity="0.28"/>')

    # Eyes, brows & delicate nose (shady -> crafty half-lidded gaze; tired -> subtle study circles)
    if shady:
        s.append(f'<path d="M-13,-225 L-4,-222" fill="none" stroke="{hair}" stroke-width="2.2" stroke-linecap="round"/>')
        s.append(f'<path d="M4,-224 Q9,-228 13,-224" fill="none" stroke="{hair}" stroke-width="2.2" stroke-linecap="round"/>')
        s.append(f'<ellipse cx="-8" cy="-219" rx="2.7" ry="2.2" fill="{INK}"/><line x1="-11.5" y1="-221" x2="-4.5" y2="-221" stroke="{INK}" stroke-width="1.8"/>')
        s.append(f'<ellipse cx="8" cy="-219" rx="2.7" ry="2.2" fill="{INK}"/><line x1="4.5" y1="-221" x2="11.5" y2="-221" stroke="{INK}" stroke-width="1.8"/>')
    else:
        s.append(f'<path d="M-12,-225 Q-8,-228 -4,-225" fill="none" stroke="{hair}" stroke-width="2" stroke-linecap="round"/>')
        s.append(f'<path d="M4,-225 Q8,-228 12,-225" fill="none" stroke="{hair}" stroke-width="2" stroke-linecap="round"/>')
        s.append(f'<ellipse cx="-8" cy="-219" rx="2.6" ry="3" fill="{INK}"/><circle cx="-8.8" cy="-220" r="0.9" fill="#fff"/>')
        s.append(f'<ellipse cx="8" cy="-219" rx="2.6" ry="3" fill="{INK}"/><circle cx="7.2" cy="-220" r="0.9" fill="#fff"/>')
    if tired:
        s.append('<path d="M-11,-214 Q-8,-212 -5,-214 M5,-214 Q8,-212 11,-214" fill="none" stroke="#8a6c7a" stroke-opacity="0.55" stroke-width="1.3"/>')
    s.append(f'<path d="M0,-220 L-1.5,-211 L1.5,-210" fill="none" stroke="{INK}" stroke-opacity="0.55" stroke-width="1.5" stroke-linecap="round"/>')

    # Beard / Mustache / Smile
    if beard:
        s.append(f'<path d="M-16,-210 C-15,-195 -6,-190 0,-190 C6,-190 15,-195 16,-210 C11,-204 6,-202 0,-202 C-6,-202 -11,-204 -16,-210 Z" fill="{hair}" stroke="{INK}" stroke-width="1.5"/>')
    if mustache == 'handlebar':
        s.append(f'<path d="M0,-207 Q-8,-210 -15,-204 Q-9,-201 0,-204 Q9,-201 15,-204 Q8,-210 0,-207 Z" fill="{hair}" stroke="{INK}" stroke-width="1.3"/>')
    elif mustache == 'neat':
        s.append(f'<path d="M-9,-206 Q0,-209 9,-206 Q0,-203 -9,-206 Z" fill="{hair}"/>')

    lip_col = '#b54552' if gender == 'f' else INK
    if smile == 'smirk':
        s.append(f'<path d="M-5,-202 Q2,-200 7,-205" fill="none" stroke="{lip_col}" stroke-width="2" stroke-linecap="round"/>')
    elif smile == 'serene':
        s.append(f'<path d="M-5,-202 Q0,-200 5,-202" fill="none" stroke="{lip_col}" stroke-width="2" stroke-linecap="round"/>')
    else:
        s.append(f'<path d="M-6,-203 Q0,-198 6,-203" fill="none" stroke="{lip_col}" stroke-width="2" stroke-linecap="round"/>')

    # --- Glasses / Monocle ---
    if glasses == 'round':
        s.append(f'<circle cx="-8" cy="-219" r="6.5" fill="#fff" fill-opacity="0.18" stroke="#3b2c1a" stroke-width="1.8"/>')
        s.append(f'<circle cx="8" cy="-219" r="6.5" fill="#fff" fill-opacity="0.18" stroke="#3b2c1a" stroke-width="1.8"/>')
        s.append('<line x1="-1.5" y1="-219" x2="1.5" y2="-219" stroke="#3b2c1a" stroke-width="1.8"/>')
    elif glasses == 'monocle':
        s.append('<circle cx="8" cy="-219" r="6.5" fill="#fff" fill-opacity="0.22" stroke="#d4ad52" stroke-width="1.8"/>')
        s.append('<path d="M14,-216 Q19,-202 15,-188" fill="none" stroke="#d4ad52" stroke-width="1.2"/>')

    # --- Front Hair Layer ---
    if style == 'chignon':
        s.append(f'<path d="M-20,-224 C-20,-247 20,-247 20,-224 C10,-234 -10,-234 -20,-224 Z" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')
    elif style == 'bob':
        s.append(f'<path d="M-21,-222 C-22,-248 22,-248 21,-222 C14,-234 4,-236 -8,-232 C-15,-230 -18,-226 -21,-222 Z" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')
        if spec.get('headband'):
            s.append(f'<path d="M-20,-233 Q0,-239 20,-233" fill="none" stroke="{accent}" stroke-width="3.6"/>')
    elif style == 'waves':
        s.append(f'<path d="M-21,-222 C-22,-248 22,-248 21,-222 C13,-234 3,-237 -6,-230 C-14,-226 -18,-228 -21,-222 Z" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')
    elif style == 'curls':
        s.append(f'<path d="M-21,-222 C-23,-246 -8,-250 0,-246 C8,-250 23,-246 21,-222 C12,-234 -12,-234 -21,-222 Z" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')
    elif style == 'tousled':
        s.append(f'<path d="M-21,-222 C-23,-246 -4,-252 6,-247 C18,-248 23,-238 21,-222 C12,-234 2,-234 -4,-230 C-10,-236 -16,-232 -21,-222 Z" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')
    elif style == 'slick':
        s.append(f'<path d="M-20,-224 C-21,-247 21,-247 20,-224 C14,-235 -4,-238 -20,-224 Z" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')
        if age >= 50:
            s.append('<path d="M-19,-225 L-15,-230 L-15,-222 Z" fill="#cbd2d6"/>')
            s.append('<path d="M19,-225 L15,-230 L15,-222 Z" fill="#cbd2d6"/>')
    else:
        s.append(f'<path d="M-20,-224 C-21,-248 21,-248 20,-224 C10,-235 -10,-235 -20,-224 Z" fill="{hair}" stroke="{INK}" stroke-width="2.2"/>')

    # --- Period Headgear ---
    if hat == 'flatcap':
        s.append(f'<path d="M-23,-233 Q0,-252 24,-235 L27,-229 L-22,-229 Z" fill="#6b5134" stroke="{INK}" stroke-width="2"/>')
    elif hat == 'peaked':
        s.append(f'<path d="M-21,-234 L-18,-250 Q0,-256 18,-250 L21,-234 Z" fill="#1e2d3b" stroke="{INK}" stroke-width="2"/>')
        s.append(f'<path d="M-23,-234 Q0,-228 23,-234 L21,-238 L-21,-238 Z" fill="#14181c" stroke="{INK}" stroke-width="1.6"/>')
        s.append('<circle cx="0" cy="-242" r="3.5" fill="#ebd083" stroke="#14181c" stroke-width="1"/>')
    elif hat == 'toque':
        rot = ' transform="rotate(-7 0 -244)"' if shady else ''
        s.append(f'<g{rot}><path d="M-16,-236 C-24,-256 -12,-268 0,-264 C12,-268 24,-256 16,-236 Z" fill="#fbf6ea" stroke="{INK}" stroke-width="2"/><rect x="-17" y="-240" width="34" height="8" rx="2" fill="#efe6d2" stroke="{INK}" stroke-width="1.8"/></g>')
    elif hat == 'goggles':
        s.append('<line x1="-21" y1="-235" x2="21" y2="-235" stroke="#4a2e16" stroke-width="5"/>')
        s.append('<circle cx="-9" cy="-235" r="7" fill="#7ec9c4" stroke="url(#brassDiag)" stroke-width="2.8"/>')
        s.append('<circle cx="9" cy="-235" r="7" fill="#7ec9c4" stroke="url(#brassDiag)" stroke-width="2.8"/>')
    elif hat == 'nurse_cap':
        s.append(f'<polygon points="-14,-240 -10,-254 10,-254 14,-240" fill="#fbf6ea" stroke="{INK}" stroke-width="1.8"/>')
        s.append('<line x1="0" y1="-250" x2="0" y2="-244" stroke="#c42231" stroke-width="2"/><line x1="-3" y1="-247" x2="3" y2="-247" stroke="#c42231" stroke-width="2"/>')

    s.append('</g>')
    return '\n'.join(s)


def build_resident_sprite(entry: dict) -> str:
    if 'couple' in entry:
        a, b = entry['couple']
        body = draw_person(a, cx=84, foot_y=308, scale=0.92) + '\n' + draw_person(b, cx=172, foot_y=308, scale=0.92)
    else:
        sc = 0.98 if entry.get('age', 35) >= 78 else (1.03 if entry.get('age', 35) <= 22 else 1.08)
        body = draw_person(entry, cx=128, foot_y=308, scale=sc)
    return svg_doc(256, 320, body)


def build_portrait_sprite(entry: dict) -> str:
    """160x160 Art Deco medallion portrait (exact same character bust on jewel sunburst)."""
    bg = entry.get('portrait_bg', '#123a34')
    bg_dark = shade_hex(bg, 0.55)
    wealth = entry.get('wealth', 'mid')
    rim_stroke = '#f7e5a8' if wealth == 'rich' else ('#deb962' if wealth == 'mid' else '#b59452')
    extra = f'''
    <radialGradient id="pBg" cx="50%" cy="42%" r="58%">
      <stop offset="0%" stop-color="{bg}"/>
      <stop offset="100%" stop-color="{bg_dark}"/>
    </radialGradient>
    <clipPath id="pClip"><circle cx="80" cy="80" r="72"/></clipPath>
    '''
    if 'couple' in entry:
        a, b = entry['couple']
        chars = (
            draw_person(a, cx=54, foot_y=350, scale=1.24)
            + '\n'
            + draw_person(b, cx=108, foot_y=350, scale=1.24)
        )
    else:
        chars = draw_person(entry, cx=80, foot_y=424, scale=1.62)

    rich_pips = ''
    if wealth == 'rich':
        rich_pips = (
            '<polygon points="80,2 84,7 80,12 76,7" fill="#fff3c4" stroke="#3a260a" stroke-width="0.9"/>'
            '<polygon points="80,148 84,153 80,158 76,153" fill="#fff3c4" stroke="#3a260a" stroke-width="0.9"/>'
        )

    body = f'''
    <circle cx="80" cy="80" r="78" fill="url(#brassDiag)" stroke="#3a260a" stroke-width="2"/>
    <circle cx="80" cy="80" r="72" fill="url(#pBg)"/>
    <g clip-path="url(#pClip)">
      {sunburst_rays(80, 74, 18, 76, 16, rim_stroke, 0.24, 1.5)}
      {chars}
    </g>
    <circle cx="80" cy="80" r="72" fill="none" stroke="{rim_stroke}" stroke-width="2"/>
    {rich_pips}
    '''
    return svg_doc(160, 160, body, extra)


# ==================== ALL 20 RESIDENTS (8 BASE + 12 POOL) ====================

RESIDENTS = [
    # --- 8 BASE RESIDENTS (residents.json) ---
    {
        'id': 'mme_dubois', 'portrait_bg': '#6e2c44', 'wealth': 'mid',
        'gender': 'f', 'age': 68, 'skin': '#f0cbb0', 'hair': '#bfc7d1', 'hair_style': 'chignon',
        'top': '#b8506c', 'bot': '#1e2c42', 'accent': '#f2d582', 'shoe': '#1c2433',
        'garment': 'skirt', 'glasses': 'round', 'neckwear': 'pearls', 'prop': 'teacup', 'smile': 'serene',
    },
    {
        'id': 'lucas', 'portrait_bg': '#1f3f6b', 'wealth': 'poor',
        'gender': 'm', 'age': 22, 'skin': '#f2cba9', 'hair': '#59361f', 'hair_style': 'tousled',
        'top': '#f2e8d2', 'bot': '#2b3e57', 'accent': '#9c2d38', 'shoe': '#3d2515',
        'garment': 'trousers', 'rolled_sleeves': True, 'suspenders': True, 'patched': True,
        'tired': True, 'prop': 'book_coffee', 'smile': 'warm',
    },
    {
        'id': 'martin', 'portrait_bg': '#25523d', 'wealth': 'mid',
        'couple': (
            {
                'gender': 'm', 'age': 32, 'wealth': 'mid', 'skin': '#efc6a6', 'hair': '#4a2f1d', 'hair_style': 'part',
                'top': '#3f6e52', 'bot': '#2c353d', 'accent': '#d4ad52', 'shoe': '#362112',
                'garment': 'trousers', 'tired': True, 'smile': 'warm',
            },
            {
                'gender': 'f', 'age': 31, 'wealth': 'mid', 'skin': '#f2ccb0', 'hair': '#6e3f24', 'hair_style': 'bob',
                'top': '#548768', 'bot': '#3d694f', 'accent': '#ebd083', 'shoe': '#2b1e14',
                'garment': 'dress', 'prop': 'baby', 'tired': True, 'smile': 'warm',
            },
        ),
    },
    {
        'id': 'karim', 'portrait_bg': '#6e4e18', 'wealth': 'poor',
        'gender': 'm', 'age': 29, 'skin': '#c99368', 'hair': '#1f1814', 'hair_style': 'part',
        'top': '#d49a35', 'bot': '#212b38', 'accent': '#7d3a1a', 'shoe': '#261a12',
        'garment': 'trousers', 'hat': 'flatcap', 'neckwear': 'strap', 'patched': True,
        'prop': 'record', 'smile': 'warm',
    },
    {
        'id': 'mamie', 'portrait_bg': '#4d3566', 'wealth': 'mid',
        'gender': 'f', 'age': 82, 'skin': '#f2d0ba', 'hair': '#d8dce3', 'hair_style': 'curls',
        'top': '#8f6ea8', 'bot': '#59426e', 'accent': '#c4a8d9', 'shoe': '#2a2233',
        'garment': 'skirt', 'glasses': 'round', 'neckwear': 'shawl', 'prop': 'knitting',
        'cat_companion': True, 'smile': 'warm',
    },
    {
        'id': 'couple1a', 'portrait_bg': '#753f1b', 'wealth': 'rich',
        'couple': (
            {
                'gender': 'm', 'age': 30, 'wealth': 'rich', 'skin': '#f0c8a8', 'hair': '#4d2e1b', 'hair_style': 'slick',
                'top': '#c46429', 'bot': '#1f2e42', 'accent': '#ebd083', 'shoe': '#3b2211',
                'garment': 'suit', 'pocket_square': True, 'prop': 'drill', 'smile': 'warm',
            },
            {
                'gender': 'f', 'age': 29, 'wealth': 'rich', 'skin': '#f2ccb0', 'hair': '#7d301d', 'hair_style': 'bob',
                'top': '#b33b32', 'bot': '#8a2922', 'accent': '#f2e4c4', 'shoe': '#2a1d2e',
                'garment': 'dress', 'stole': True, 'earrings': True, 'smile': 'warm',
            },
        ),
    },
    {
        'id': 'celeste', 'portrait_bg': '#1c2b5e', 'wealth': 'rich',
        'gender': 'f', 'age': 45, 'skin': '#ecc4aa', 'hair': '#27293b', 'hair_style': 'chignon',
        'top': '#2b3f78', 'bot': '#182447', 'accent': '#ebd083', 'shoe': '#141a2e',
        'garment': 'dress', 'starry': True, 'earrings': True, 'neckwear': 'pendant',
        'prop': 'spyglass', 'smile': 'serene',
    },
    {
        'id': 'leon', 'portrait_bg': '#693616', 'wealth': 'mid',
        'gender': 'm', 'age': 40, 'skin': '#ebc09e', 'hair': '#5c3318', 'hair_style': 'tousled',
        'top': '#e6d7b8', 'bot': '#362d26', 'accent': '#c46f2b', 'shoe': '#2b1b0f',
        'garment': 'trousers', 'hat': 'goggles', 'apron': '#7d4420', 'mustache': 'neat',
        'prop': 'gear', 'rolled_sleeves': True,
    },

    # --- 12 POOL RESIDENTS (residents_pool.json) ---
    {
        'id': 'nina', 'portrait_bg': '#195c52', 'wealth': 'poor',
        'gender': 'f', 'age': 26, 'skin': '#efc8aa', 'hair': '#1c181a', 'hair_style': 'bob',
        'top': '#2e8f7e', 'bot': '#163d37', 'accent': '#d9b562', 'shoe': '#1b2624',
        'garment': 'dress', 'headband': True, 'prop': 'camera', 'smile': 'warm',
    },
    {
        'id': 'roger', 'portrait_bg': '#5c422a', 'wealth': 'mid',
        'gender': 'm', 'age': 61, 'skin': '#e6bda0', 'hair': '#b8bec7', 'hair_style': 'part',
        'top': '#8f6944', 'bot': '#2b333d', 'accent': '#c43b35', 'shoe': '#241912',
        'garment': 'suit', 'hat': 'peaked', 'mustache': 'handlebar', 'neckwear': 'pocket_chain',
        'prop': 'binoculars',
    },
    {
        'id': 'sarah_jeune', 'portrait_bg': '#6b2d47', 'wealth': 'rich',
        'gender': 'f', 'age': 33, 'skin': '#f0cab0', 'hair': '#6e3322', 'hair_style': 'waves',
        'top': '#b85678', 'bot': '#7d344e', 'accent': '#ebd083', 'shoe': '#3d1c28',
        'garment': 'dress', 'stole': True, 'earrings': True, 'neckwear': 'pendant',
        'prop': 'fan', 'smile': 'serene',
    },
    {
        'id': 'enzo', 'portrait_bg': '#244566', 'wealth': 'poor', 'shady': True,
        'gender': 'm', 'age': 19, 'skin': '#e8be9c', 'hair': '#261c16', 'hair_style': 'tousled',
        'top': '#f2ead8', 'bot': '#273a4f', 'accent': '#3b6ea1', 'shoe': '#1f2329',
        'garment': 'trousers', 'hat': 'toque', 'neckwear': 'scarf', 'prop': 'parcel_whisk',
        'smile': 'smirk', 'brass_buttons': True,
    },
    {
        'id': 'paul', 'portrait_bg': '#661a20', 'wealth': 'mid',
        'gender': 'm', 'age': 35, 'skin': '#e8bfa0', 'hair': '#332218', 'hair_style': 'part',
        'top': '#1e2c42', 'bot': '#162030', 'accent': '#c42936', 'shoe': '#171412',
        'garment': 'trousers', 'broad': True, 'brass_buttons': True, 'neckwear': 'scarf',
        'prop': 'fire_helmet', 'smile': 'serene',
    },
    {
        'id': 'ines', 'portrait_bg': '#1b5752', 'wealth': 'mid',
        'gender': 'f', 'age': 28, 'skin': '#ddb08c', 'hair': '#211816', 'hair_style': 'chignon',
        'top': '#2c7d76', 'bot': '#1e5c57', 'accent': '#fbf6e9', 'shoe': '#2b2420',
        'garment': 'dress', 'hat': 'nurse_cap', 'neckwear': 'nurse_collar',
        'prop': 'med_bag', 'smile': 'warm',
    },
    {
        'id': 'leroy', 'portrait_bg': '#4d3324', 'wealth': 'mid',
        'gender': 'm', 'age': 52, 'skin': '#ebbda0', 'hair': '#594235', 'hair_style': 'slick',
        'top': '#6e4e38', 'bot': '#453124', 'accent': '#8f2930', 'shoe': '#2b1b12',
        'garment': 'suit', 'glasses': 'round', 'beard': True, 'prop': 'scroll', 'smile': 'serene',
    },
    {
        'id': 'hugo', 'portrait_bg': '#754e1d', 'wealth': 'poor',
        'gender': 'm', 'age': 41, 'skin': '#f0c5a3', 'hair': '#6b4122', 'hair_style': 'tousled',
        'top': '#f5ecd8', 'bot': '#4a3d33', 'accent': '#c98836', 'shoe': '#2e2015',
        'garment': 'trousers', 'broad': True, 'rolled_sleeves': True, 'apron': '#fbf5e6',
        'flour_dust': True, 'mustache': 'neat', 'prop': 'baguette',
    },
    {
        'id': 'sofia', 'portrait_bg': '#4f225c', 'wealth': 'poor',
        'gender': 'f', 'age': 37, 'skin': '#f0cbb2', 'hair': '#1d1621', 'hair_style': 'chignon',
        'top': '#753485', 'bot': '#4d1f59', 'accent': '#b88ca8', 'shoe': '#211226',
        'garment': 'dress', 'neckwear': 'scarf', 'pencil_hair': True, 'prop': 'violin', 'smile': 'serene',
    },
    {
        'id': 'amandine', 'portrait_bg': '#73364f', 'wealth': 'poor',
        'gender': 'f', 'age': 34, 'skin': '#f2ccb0', 'hair': '#87512c', 'hair_style': 'waves',
        'top': '#f5e8d0', 'bot': '#3b6652', 'accent': '#d97a9b', 'shoe': '#4a2e1d',
        'garment': 'skirt', 'apron': '#d97a9b', 'prop': 'bouquet', 'smile': 'warm',
    },
    {
        'id': 'bruno', 'portrait_bg': '#194d42', 'wealth': 'mid',
        'gender': 'm', 'age': 45, 'skin': '#e6b895', 'hair': '#38261a', 'hair_style': 'slick',
        'top': '#246b5c', 'bot': '#293330', 'accent': '#f2e4c4', 'shoe': '#241b15',
        'garment': 'trousers', 'broad': True, 'stripes': True, 'mustache': 'handlebar',
        'neckwear': 'whistle', 'prop': 'dumbbell',
    },
    {
        'id': 'vandenberg', 'portrait_bg': '#1d2d38', 'wealth': 'rich',
        'gender': 'm', 'age': 58, 'skin': '#edd0ba', 'hair': '#383d45', 'hair_style': 'slick',
        'top': '#2c3845', 'bot': '#1d2630', 'accent': '#a8202c', 'shoe': '#14171a',
        'garment': 'suit', 'glasses': 'monocle', 'mustache': 'neat', 'pocket_square': True,
        'neckwear': 'pocket_chain', 'prop': 'cane', 'smile': 'serene',
    },
]


def main() -> None:
    for r in RESIDENTS:
        render_svg(build_resident_sprite(r), f"resident_{r['id']}.png", 256, 320)
        render_svg(build_portrait_sprite(r), f"portrait_{r['id']}.png", 160, 160)


if __name__ == '__main__':
    main()
