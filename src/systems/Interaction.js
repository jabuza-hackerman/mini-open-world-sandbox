// Proximity interaction system + projected 3D-to-2D diegetic prompt labels.
import * as THREE from 'three';

export class InteractionSystem {
  constructor(promptLayer) {
    this.promptLayer = promptLayer;
    this.targets = [];
    this.activeTarget = null;
    this.showWorldPrompts = true;
    this._projVec = new THREE.Vector3();
  }

  register(target) {
    const el = document.createElement('div');
    el.className = `world-tag ${target.style === 'light' ? 'world-tag-light' : 'world-tag-dark'}`;
    el.textContent = target.tagText;
    this.promptLayer.appendChild(el);
    this.targets.push({ ...target, el });
  }

  setShowWorldPrompts(visible) {
    this.showWorldPrompts = visible;
    this.promptLayer.classList.toggle('hidden', !visible);
  }

  update(playerPos, camera, width, height, hideAll = false) {
    let closest = null;
    let closestDist = Infinity;

    for (const t of this.targets) {
      const p = t.getPosition();
      const dist = Math.hypot(playerPos.x - p.x, playerPos.z - p.z);

      if (dist <= (t.radius ?? 3.6) && dist < closestDist) {
        closestDist = dist;
        closest = t;
      }

      // Project world position into viewport for floating diegetic prompt tags
      if (!this.showWorldPrompts || hideAll || (!t.alwaysVisible && dist > 11.5)) {
        t.el.style.display = 'none';
        continue;
      }

      this._projVec.set(p.x, p.y, p.z).project(camera);
      const inFront = this._projVec.z >= -1 && this._projVec.z <= 1;
      const sx = (this._projVec.x * 0.5 + 0.5) * width;
      const sy = (-this._projVec.y * 0.5 + 0.5) * height;
      const onScreen = inFront && sx > -80 && sx < width + 80 && sy > -40 && sy < height + 40;

      if (!onScreen) {
        t.el.style.display = 'none';
      } else {
        t.el.style.display = 'block';
        t.el.style.left = `${sx.toFixed(1)}px`;
        t.el.style.top = `${sy.toFixed(1)}px`;
        t.el.classList.toggle('active', dist <= (t.radius ?? 3.6));
      }
    }

    this.activeTarget = closest;
    return closest;
  }
}
