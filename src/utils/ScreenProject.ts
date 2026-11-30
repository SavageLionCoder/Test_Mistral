import * as THREE from 'three';

export type CameraLike = THREE.Camera;

export interface ScreenPoint {
  x: number;
  y: number;
}

const vec = new THREE.Vector3();

/** Projette une position monde sur l'écran (pixels CSS) via la caméra. */
export function projectToScreen(camera: CameraLike, worldPos: THREE.Vector3, dom: HTMLElement): ScreenPoint {
  vec.copy(worldPos).project(camera);
  const w = dom.clientWidth || window.innerWidth;
  const h = dom.clientHeight || window.innerHeight;
  return { x: (vec.x * 0.5 + 0.5) * w, y: (-vec.y * 0.5 + 0.5) * h };
}
