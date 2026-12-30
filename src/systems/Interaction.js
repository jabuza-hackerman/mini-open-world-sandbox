// Mouse-aimed, proximity-gated interaction targeting with line-of-sight checks.
import * as THREE from 'three';

export class InteractionSystem {
  constructor(promptLayer, scene, canvas) {
    this.promptLayer = promptLayer;
    this.scene = scene;
    this.canvas = canvas;
    this.targets = [];
    this.activeTarget = null;
    this.showWorldPrompts = true;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(0, 0);
    this.pointerInside = false;
    this._projVec = new THREE.Vector3();
    this._onPointerMove = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerInside = event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
      this.pointer.set(
        ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
      );
    };
    this._onPointerLeave = () => { this.pointerInside = false; this.clear(); };
    window.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerleave', this._onPointerLeave);
  }

  register(target) {
    const el = document.createElement('div');
    el.className = `world-tag ${target.style === 'light' ? 'world-tag-light' : 'world-tag-dark'}`;
    el.textContent = target.tagText;
    el.style.display = 'none';
    this.promptLayer.appendChild(el);
    const entry = { ...target, el };
    if (entry.object3D) {
      entry.object3D.traverse((node) => {
        if (node.isMesh) node.userData.interactionTarget = entry;
      });
    }
    this.targets.push(entry);
  }

  setShowWorldPrompts(visible) {
    this.showWorldPrompts = visible;
    this.promptLayer.classList.toggle('hidden', !visible);
    if (!visible) this.clear();
  }

  clear() {
    this.activeTarget = null;
    for (const t of this.targets) t.el.style.display = 'none';
  }

  update(player, camera, width, height, hideAll = false) {
    if (!this.showWorldPrompts || hideAll || !this.pointerInside || !player || !camera) {
      this.clear();
      return null;
    }

    camera.updateMatrixWorld();
    this.scene.updateMatrixWorld(true);
    this.raycaster.setFromCamera(this.pointer, camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    let hitTarget = null;
    for (const hit of hits) {
      let node = hit.object;
      while (node && !node.userData.interactionTarget) node = node.parent;
      if (node?.userData.interactionTarget) {
        hitTarget = node.userData.interactionTarget;
        break;
      }
      // A nearer non-interactive mesh blocks the cursor ray.
      break;
    }

    if (!hitTarget) {
      this.clear();
      return null;
    }

    const p = hitTarget.getPosition();
    const dx = p.x - player.position.x;
    const dz = p.z - player.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > (hitTarget.radius ?? 3.6)) {
      this.clear();
      return null;
    }

    // Require the character to face the targeted object, not merely have it in camera view.
    const facingX = Math.sin(player.moveYaw || 0);
    const facingZ = -Math.cos(player.moveYaw || 0);
    const facingDot = (dx * facingX + dz * facingZ) / Math.max(0.001, dist);
    if (facingDot < 0.18) {
      this.clear();
      return null;
    }

    this.clear();
    this.activeTarget = hitTarget;
    this._projVec.set(p.x, p.y, p.z).project(camera);
    const sx = (this._projVec.x * 0.5 + 0.5) * width;
    const sy = (-this._projVec.y * 0.5 + 0.5) * height;
    const inFront = this._projVec.z >= -1 && this._projVec.z <= 1;
    if (!inFront || sx < 0 || sx > width || sy < 0 || sy > height) {
      this.clear();
      return null;
    }
    hitTarget.el.style.display = 'block';
    hitTarget.el.style.left = `${sx.toFixed(1)}px`;
    hitTarget.el.style.top = `${sy.toFixed(1)}px`;
    hitTarget.el.classList.add('active');
    return hitTarget;
  }

  dispose() {
    window.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerleave', this._onPointerLeave);
    this.clear();
  }
}
