// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import { CameraController } from '../src/utils/CameraController';
import { projectToScreen } from '../src/utils/ScreenProject';
import { InputRaycaster } from '../src/utils/InputRaycaster';
import { ArtLoader } from '../src/utils/ArtLoader';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('CameraController', () => {
  it('constructeur : caméra perspective frontale + cadrage selon l’aspect (portrait étroit => cadrage vertical)', () => {
    const c = new CameraController(1.6);
    expect(c.camera).toBeInstanceOf(THREE.PerspectiveCamera);
    expect(c.halfH).toBeCloseTo(4.95, 5);
    expect(c.halfW).toBeCloseTo(4.95 * 1.6, 5);
    const portrait = new CameraController(0.5);
    expect(portrait.halfH).toBeCloseTo(Math.max(5.2, 3.28 / 0.5), 5); // 6.56
    expect(portrait.halfW).toBeCloseTo(3.28, 5);
    expect((portrait as any).home.y).toBeCloseTo(0.45 + 0.28, 5); // cadrage portrait + élévation frontale 3D
  });

  it('resize : met à jour aspect, distance et matrice de projection', () => {
    const c = new CameraController(1.6);
    const zBefore = c.camera.position.z;
    c.resize(0.6);
    expect(c.camera.aspect).toBeCloseTo(0.6, 5);
    expect(c.camera.position.z).toBeGreaterThan(zBefore);
  });

  it('zoomTo/resetZoom + update : la caméra converge vers la cible', () => {
    const c = new CameraController(1.6);
    c.zoomTo({ x: 2, y: 1, z: 12 }, 2.4);
    c.update(1); // k = 1 - e^-5 ~ 0.993
    expect(c.camera.zoom).toBeGreaterThan(2.3);
    expect(c.camera.position.x).toBeGreaterThan(1.9);
    c.resetZoom();
    c.update(1);
    expect(c.camera.zoom).toBeLessThan(1.05);
  });
});

describe('ScreenProject.projectToScreen', () => {
  it('projette le centre de la vue au centre de l’élément DOM (pixels CSS)', () => {
    const c = new CameraController(1.6);
    const dom = { clientWidth: 800, clientHeight: 600 } as HTMLElement;
    const p = projectToScreen(c.camera, new THREE.Vector3(0, 0.35, 0), dom);
    expect(p.x).toBeCloseTo(400, 0);
    expect(p.y).toBeCloseTo(300, 0);
  });

  it('repli sur window.innerWidth/innerHeight si l’élément n’a pas de taille', () => {
    const c = new CameraController(1.6);
    const dom = { clientWidth: 0, clientHeight: 0 } as HTMLElement;
    const p = projectToScreen(c.camera, new THREE.Vector3(0, 0.35, 0), dom);
    expect(p.x).toBeCloseTo(window.innerWidth / 2, 0);
    expect(p.y).toBeCloseTo(window.innerHeight / 2, 0);
  });
});

describe('InputRaycaster', () => {
  function setup() {
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.set(0, 0, 10);
    camera.lookAt(0, 0, 0);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshBasicMaterial());
    const dom = document.createElement('div');
    const onHit = vi.fn();
    new InputRaycaster(camera, dom, [mesh], onHit);
    return { dom, onHit, mesh };
  }

  it('pointerdown au centre => rayon qui touche la cible => onHit(objet)', () => {
    const { dom, onHit, mesh } = setup();
    dom.dispatchEvent(new window.MouseEvent('pointerdown', { clientX: window.innerWidth / 2, clientY: window.innerHeight / 2 }));
    expect(onHit).toHaveBeenCalledTimes(1);
    expect(onHit).toHaveBeenCalledWith(mesh);
  });

  it('pointerdown dans le coin (hors cible) => aucun hit', () => {
    const { dom, onHit } = setup();
    dom.dispatchEvent(new window.MouseEvent('pointerdown', { clientX: 0, clientY: 0 }));
    expect(onHit).not.toHaveBeenCalled();
  });
});

describe('ArtLoader', () => {
  it('base() : chaîne (BASE_URL vite)', () => {
    expect(typeof ArtLoader.base()).toBe('string');
    expect(ArtLoader.base().length).toBeGreaterThan(0);
  });

  it('data() : fetch du JSON sous data/', async () => {
    const fetchMock = vi.fn(async () => ({ json: async () => ({ hello: 'world' }) }));
    vi.stubGlobal('fetch', fetchMock);
    const out = await ArtLoader.data<{ hello: string }>('residents.json');
    expect(out).toEqual({ hello: 'world' });
    expect(fetchMock).toHaveBeenCalledWith(ArtLoader.base() + 'data/residents.json');
  });

  it('texture() : chargement + cache (loadAsync appelé une seule fois par clé)', async () => {
    const tex = new THREE.Texture();
    const spy = vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockResolvedValue(tex);
    const t1 = await ArtLoader.texture('room_0');
    const t2 = await ArtLoader.texture('room_0');
    expect(t1).toBe(tex);
    expect(t2).toBe(tex);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(ArtLoader.base() + 'sprites/room_0.png');
    expect(t1.colorSpace).toBe(THREE.SRGBColorSpace);
  });
});
