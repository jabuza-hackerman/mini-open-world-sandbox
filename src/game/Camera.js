// Smooth third-person orbit & follow camera with building obstruction handling.
import * as THREE from 'three';

export class GameCamera {
  constructor(aspect, world = null) {
    this.camera = new THREE.PerspectiveCamera(50, aspect, 0.2, 320);
    this.world = world;
    this.mode = 'classic'; // 'classic' | 'high'
    this.zoom = 1.0;

    // Orbit angles (yaw=0 places camera south +Z looking north -Z down Main Street)
    this.yaw = 0;
    this.pitch = 0.34;
    this.targetYaw = 0;
    this.targetPitch = 0.34;
    this.minPitch = 0.14;
    this.maxPitch = 1.22;
    this.yawSpeed = 0.0055;
    this.pitchSpeed = 0.0045;
    this.minDist = 2.2;
    this.wallPadding = 0.45;
    this.currentDist = 14.0;

    this.currentPivot = new THREE.Vector3(-0.6, 1.45, 13.8);
    this.currentPos = new THREE.Vector3(0.4, 4.9, 26.8);
    this.currentLook = new THREE.Vector3(-0.6, 1.9, 2.2);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  setMode(mode) {
    const next = mode === 'high' ? 'high' : 'classic';
    if (next !== this.mode) {
      this.mode = next;
      this.targetPitch = next === 'high' ? 0.68 : 0.34;
    }
  }

  setZoom(zoom) {
    this.zoom = Math.max(0.72, Math.min(1.45, zoom));
  }

  adjustZoom(wheelDelta) {
    if (wheelDelta !== 0) {
      this.setZoom(this.zoom + wheelDelta * 0.08);
    }
    return this.zoom;
  }

  resetOrbit() {
    this.yaw = 0;
    this.targetYaw = 0;
    const defaultPitch = this.mode === 'high' ? 0.68 : 0.34;
    this.pitch = defaultPitch;
    this.targetPitch = defaultPitch;
  }

  orbit(dx, dy) {
    if (dx === 0 && dy === 0) return;
    this.idle = 0;
    // Right-drag right turns camera view clockwise (standard third-person orbit)
    this.targetYaw -= dx * this.yawSpeed;
    this.targetPitch = Math.max(
      this.minPitch,
      Math.min(this.maxPitch, this.targetPitch + dy * this.pitchSpeed)
    );
  }

  // Ease behind the car once the mouse has been idle; right-drag still orbits
  follow(dt, heading, speed) {
    this.idle = (this.idle ?? 9) + dt;
    if (this.idle < 1.5 || Math.abs(speed) < 0.5) return;
    const d = heading + Math.PI - this.targetYaw;
    this.targetYaw += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 3));
  }

  getPlanarBasis() {
    // Forward points from camera toward the horizon on the XZ plane
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    // Right = forward x up(0, 1, 0)
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    return { fwdX, fwdZ, rightX, rightZ };
  }

  _getDesiredDistance() {
    const baseDist = this.mode === 'high' ? 21.2 : 14.0;
    return baseDist * this.zoom * (this.distScale || 1);
  }

  _intersectSegmentAABB(ox, oy, oz, dx, dy, dz, minX, maxX, minY, maxY, minZ, maxZ) {
    let tMin = 0;
    let tMax = 1;

    const slab = (o, d, bMin, bMax) => {
      if (Math.abs(d) < 1e-6) {
        return o >= bMin && o <= bMax;
      }
      let t1 = (bMin - o) / d;
      let t2 = (bMax - o) / d;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      if (t1 > tMin) tMin = t1;
      if (t2 < tMax) tMax = t2;
      return tMin <= tMax;
    };

    if (!slab(ox, dx, minX, maxX)) return null;
    if (!slab(oy, dy, minY, maxY)) return null;
    if (!slab(oz, dz, minZ, maxZ)) return null;
    return tMin >= 0 && tMin <= 1 ? tMin : null;
  }

  _computeSafeDistance(pivot, dirX, dirY, dirZ, desiredDist) {
    if (!this.world || !Array.isArray(this.world.colliders)) return desiredDist;

    let safeDist = desiredDist;
    const endX = pivot.x + dirX * desiredDist;
    const endY = pivot.y + dirY * desiredDist;
    const endZ = pivot.z + dirZ * desiredDist;
    const dx = endX - pivot.x;
    const dy = endY - pivot.y;
    const dz = endZ - pivot.z;
    const pad = this.wallPadding;

    for (let i = 0; i < this.world.colliders.length; i++) {
      const c = this.world.colliders[i];
      if (!c.occludesCamera) continue;

      const minX = c.minX - pad;
      const maxX = c.maxX + pad;
      const minY = -0.2;
      const maxY = c.maxY + pad;
      const minZ = c.minZ - pad;
      const maxZ = c.maxZ + pad;

      // Ignore boxes already strictly enclosing the pivot point
      if (
        pivot.x > minX && pivot.x < maxX &&
        pivot.y > minY && pivot.y < maxY &&
        pivot.z > minZ && pivot.z < maxZ
      ) {
        continue;
      }

      const hitT = this._intersectSegmentAABB(
        pivot.x, pivot.y, pivot.z,
        dx, dy, dz,
        minX, maxX, minY, maxY, minZ, maxZ
      );
      if (hitT !== null) {
        const hitDist = Math.max(this.minDist, hitT * desiredDist - 0.12);
        if (hitDist < safeDist) {
          safeDist = hitDist;
        }
      }
    }

    return safeDist;
  }

  _computeDesiredState(player, yaw, pitch, distOverride = null) {
    const desiredDist = this._getDesiredDistance();
    const pivot = new THREE.Vector3(
      player.position.x,
      player.position.y + 1.48,
      player.position.z
    );

    // Direction vector pointing FROM pivot TO camera
    const cosP = Math.cos(pitch);
    const dirX = Math.sin(yaw) * cosP;
    const dirY = Math.sin(pitch);
    const dirZ = Math.cos(yaw) * cosP;

    const safeDist = this._computeSafeDistance(pivot, dirX, dirY, dirZ, desiredDist);
    const usedDist = distOverride !== null ? distOverride : safeDist;

    const pos = new THREE.Vector3(
      pivot.x + dirX * usedDist,
      pivot.y + dirY * usedDist,
      pivot.z + dirZ * usedDist
    );

    // Enforce ground clearance so low orbit never dips beneath terrain, sidewalks, or boardwalk
    const camGround = this.world ? this.world.getGroundHeight(pos.x, pos.z) : 0;
    const minCamY = Math.max(0.75, camGround + 0.65);
    if (pos.y < minCamY) {
      pos.y = minCamY;
    }

    // Look ahead slightly in view direction when unobstructed; lock onto player when pulled tight against a wall
    const forwardLead = this.mode === 'high' ? 1.8 : 4.2;
    const distRatio = Math.max(0, Math.min(1, (usedDist - this.minDist) / Math.max(0.1, desiredDist - this.minDist)));
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const look = new THREE.Vector3(
      pivot.x + fwdX * forwardLead * distRatio,
      pivot.y + (this.mode === 'high' ? -0.35 : 0.15) * distRatio,
      pivot.z + fwdZ * forwardLead * distRatio
    );

    return { pivot, pos, look, safeDist, desiredDist };
  }

  snapToPlayer(player) {
    this.yaw = this.targetYaw;
    this.pitch = this.targetPitch;
    const state = this._computeDesiredState(player, this.yaw, this.pitch);
    this.currentDist = state.safeDist;
    this.currentPivot.copy(state.pivot);
    this.currentPos.copy(state.pos);
    this.currentLook.copy(state.look);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  updateMenuShowcase(elapsed) {
    // Gentle postcard sway right around the iconic hero intersection view!
    const x = 0.6 + Math.sin(elapsed * 0.24) * 2.2;
    const y = 5.1 + Math.sin(elapsed * 0.31) * 0.35;
    const z = 26.8 + Math.cos(elapsed * 0.22) * 1.1;
    this.currentPos.set(x, y, z);
    this.currentLook.set(-0.5, 2.2, 1.5);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  update(dt, player) {
    const orbitLerp = 1 - Math.exp(-dt * 16);
    this.yaw += (this.targetYaw - this.yaw) * orbitLerp;
    this.pitch += (this.targetPitch - this.pitch) * orbitLerp;

    const targetPivot = new THREE.Vector3(
      player.position.x,
      player.position.y + 1.48,
      player.position.z
    );
    const pivotLerp = 1 - Math.exp(-dt * 10);
    this.currentPivot.lerp(targetPivot, pivotLerp);

    const probePlayer = { position: new THREE.Vector3(this.currentPivot.x, this.currentPivot.y - 1.48, this.currentPivot.z) };
    const probe = this._computeDesiredState(probePlayer, this.yaw, this.pitch);

    // Pull in fast when obstructed by a building; ease back out smoothly when clear
    const distRate = probe.safeDist < this.currentDist ? 18 : 7;
    this.currentDist += (probe.safeDist - this.currentDist) * (1 - Math.exp(-dt * distRate));

    const finalState = this._computeDesiredState(probePlayer, this.yaw, this.pitch, this.currentDist);
    this.currentPos.copy(finalState.pos);

    const lookLerp = 1 - Math.exp(-dt * 14);
    this.currentLook.lerp(finalState.look, lookLerp);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  resize(width, height) {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }
}
