import * as THREE from 'three';

export class InputRaycaster {
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  constructor(
    camera: THREE.Camera,
    dom: HTMLElement,
    targets: THREE.Object3D[],
    onHit: (obj: THREE.Object3D) => void
  ) {
    dom.addEventListener('pointerdown', (e) => {
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, camera);
      const hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length > 0) onHit(hits[0].object);
    });
    dom.addEventListener('pointermove', (e) => {
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, camera);
      dom.style.cursor = this.raycaster.intersectObjects(targets, false).length > 0 ? 'pointer' : '';
    });
  }
}
