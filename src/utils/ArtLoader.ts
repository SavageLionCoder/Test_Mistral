import * as THREE from 'three';

const texLoader = new THREE.TextureLoader();
const texCache = new Map<string, THREE.Texture>();

export class ArtLoader {
  static base(): string {
    return import.meta.env.BASE_URL;
  }

  static async texture(name: string): Promise<THREE.Texture> {
    const key = 'sprites/' + name + '.png';
    const cached = texCache.get(key);
    if (cached) return cached;
    const tex = await texLoader.loadAsync(ArtLoader.base() + key);
    tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, tex);
    return tex;
  }

  static async data<T>(file: string): Promise<T> {
    const res = await fetch(ArtLoader.base() + 'data/' + file);
    return (await res.json()) as T;
  }
}
