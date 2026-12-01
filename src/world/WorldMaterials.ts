import * as THREE from 'three';

export type WallpaperMotif = 'fan' | 'chevron' | 'flute' | 'diamond';

const texCache = new Map<string, THREE.CanvasTexture>();
const matCache = new Map<string, THREE.MeshStandardMaterial>();

function makeCanvasTex(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const cached = texCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  texCache.set(key, tex);
  return tex;
}

/** Parquet point de Hongrie chaud verni (1925) généré en procédural. */
export function parquetTexture(baseHex = '#6e4526', darkHex = '#4a2c16'): THREE.CanvasTexture {
  return makeCanvasTex(`parquet_${baseHex}_${darkHex}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    const step = 16;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step * 2) {
        ctx.fillStyle = (x / step + y / step) % 2 === 0 ? baseHex : darkHex;
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + step, y + step * 0.5);
        ctx.lineTo(x + step, y + step * 1.5);
        ctx.lineTo(x, y + step);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalAlpha = 0.25;
    ctx.strokeStyle = '#1d1007';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

/** Papier peint géométrique Art Déco 1925 (éventails, chevrons, cannelures, losanges). */
export function wallpaperTexture(topHex: string, botHex: string, motif: WallpaperMotif, motifHex = '#ebd083'): THREE.CanvasTexture {
  return makeCanvasTex(`wp_${topHex}_${botHex}_${motif}_${motifHex}`, 256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, topHex);
    g.addColorStop(0.74, botHex);
    g.addColorStop(0.75, '#0c0805');
    g.addColorStop(1, botHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Boiserie basse (soubassement)
    ctx.fillStyle = 'rgba(10, 7, 5, 0.26)';
    ctx.fillRect(0, h * 0.74, w, h * 0.26);

    ctx.strokeStyle = motifHex;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1.4;
    if (motif === 'fan') {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const cx = c * 64 + (r % 2 ? 32 : 0);
          const cy = 48 + r * 44;
          for (const rad of [12, 20, 28]) {
            ctx.beginPath();
            ctx.arc(cx, cy, rad, Math.PI, 0);
            ctx.stroke();
          }
        }
      }
    } else if (motif === 'chevron') {
      for (let y = 16; y < h * 0.74; y += 28) {
        ctx.beginPath();
        for (let i = 0; i <= 10; i++) {
          const x = i * 28;
          const yy = y + (i % 2 === 0 ? 0 : 12);
          if (i === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    } else if (motif === 'flute') {
      for (let x = 16; x < w; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 8);
        ctx.lineTo(x, h * 0.72);
        ctx.stroke();
      }
    } else {
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 6; c++) {
          const cx = 24 + c * 44;
          const cy = 24 + r * 42;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 16);
          ctx.lineTo(cx + 15, cy);
          ctx.lineTo(cx, cy + 16);
          ctx.lineTo(cx - 15, cy);
          ctx.closePath();
          ctx.stroke();
        }
      }
    }

    // Moulures dorées (cimaise + corniche haute)
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = motifHex;
    ctx.fillRect(0, 4, w, 4);
    ctx.fillRect(0, h * 0.73, w, 3);
    ctx.globalAlpha = 1;
  });
}

/** Marbre damier noir & champagne Art Déco (hall d'entrée). */
export function marbleCheckerTexture(darkHex = '#0f1c1c', lightHex = '#e6d8ba'): THREE.CanvasTexture {
  return makeCanvasTex(`marble_${darkHex}_${lightHex}`, 128, 128, (ctx, w, h) => {
    const s = 32;
    for (let y = 0; y < h; y += s) {
      for (let x = 0; x < w; x += s) {
        ctx.fillStyle = ((x / s + y / s) % 2 === 0) ? lightHex : darkHex;
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.strokeStyle = 'rgba(205, 168, 86, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= w; i += s) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });
}

/** Dallage travertin parisien du trottoir. */
export function travertineTexture(): THREE.CanvasTexture {
  return makeCanvasTex('travertine_sidewalk', 256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#c2b69e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(54, 46, 36, 0.28)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.stroke();
  });
}

/** Matériau PBR mis en cache (bois verni, velours mat, laiton brossé, émail). */
export function pbrMat(
  color: number,
  opts: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number; flatShading?: boolean } = {}
): THREE.MeshStandardMaterial {
  const r = opts.roughness ?? 0.65;
  const m = opts.metalness ?? 0.06;
  const e = opts.emissive ?? 0x000000;
  const ei = opts.emissiveIntensity ?? 0;
  const fl = opts.flatShading ?? false;
  const key = `${color}_${r}_${m}_${e}_${ei}_${fl}`;
  const cached = matCache.get(key);
  if (cached) return cached;
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: r,
    metalness: m,
    emissive: new THREE.Color(e),
    emissiveIntensity: ei,
    flatShading: fl
  });
  matCache.set(key, mat);
  return mat;
}

export const MAT = {
  brass: () => pbrMat(0xd6b056, { roughness: 0.28, metalness: 0.82 }),
  brassBright: () => pbrMat(0xf0d68a, { roughness: 0.22, metalness: 0.86 }),
  brassDim: () => pbrMat(0x9a7834, { roughness: 0.42, metalness: 0.68 }),
  walnut: () => pbrMat(0x52311a, { roughness: 0.48, metalness: 0.05 }),
  mahogany: () => pbrMat(0x63281d, { roughness: 0.42, metalness: 0.06 }),
  oak: () => pbrMat(0x96673b, { roughness: 0.55, metalness: 0.04 }),
  iron: () => pbrMat(0x1a2424, { roughness: 0.45, metalness: 0.62 }),
  creamMarble: () => pbrMat(0xe8dcc2, { roughness: 0.34, metalness: 0.05 }),
  blackMarble: () => pbrMat(0x182424, { roughness: 0.24, metalness: 0.14 }),
  emeraldLacquer: () => pbrMat(0x12473e, { roughness: 0.32, metalness: 0.16 }),
  warmGlass: () => pbrMat(0xffe6a6, { roughness: 0.2, metalness: 0.0, emissive: 0xffc864, emissiveIntensity: 0.85 }),
  emeraldGlass: () => pbrMat(0x64e8b8, { roughness: 0.18, metalness: 0.0, emissive: 0x3ad19e, emissiveIntensity: 0.72 }),
  ivory: () => pbrMat(0xf5ebd2, { roughness: 0.7, metalness: 0.02 }),
  crimson: () => pbrMat(0x942230, { roughness: 0.75, metalness: 0.03 }),
  foliageDark: () => pbrMat(0x1e5c47, { roughness: 0.78, metalness: 0.02, flatShading: true }),
  foliageLight: () => pbrMat(0x328566, { roughness: 0.74, metalness: 0.02, flatShading: true })
};
