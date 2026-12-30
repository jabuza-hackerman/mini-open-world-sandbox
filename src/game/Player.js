// 2D-inspired playable character controller with sliding collision, coyote time, jump buffer & sprint dust.
import * as THREE from 'three';
import { createCharacterTextureSet } from './CharacterSprite.js';

export class Player {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.position = new THREE.Vector3(-0.6, world.getGroundHeight(-0.6, 13.8), 13.8);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.radius = 0.44;
    this.height = 1.9;

    // Movement tuning
    this.walkSpeed = 6.2;
    this.sprintSpeed = 10.2;
    this.jumpSpeed = 8.4;
    this.gravity = 22.5;
    this.accel = 38;
    this.drag = 26;

    // State
    this.onGround = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.facingMode = 'side'; // 'side' | 'front' | 'back'
    this.facingSign = 1; // 1 = right, -1 = left
    this.animTime = 0;
    this.squashY = 1;
    this.moveYaw = Math.PI * 0.5; // Initial arrow angle for minimap (0=North -Z, PI/2=East +X)

    // Stats (Phase 1 starter values)
    this.health = 100;
    this.maxHealth = 100;
    this.money = 100;

    // Visuals: 2D cartoon inked sprite billboard plane + soft grounding shadow disc
    this.textures = createCharacterTextureSet(false);
    this.group = new THREE.Group();
    this.group.position.copy(this.position);

    const spriteMat = new THREE.MeshStandardMaterial({
      map: this.textures.sideIdle,
      alphaTest: 0.45,
      transparent: false,
      side: THREE.DoubleSide,
      roughness: 0.85,
      emissive: 0x22262b,
      emissiveIntensity: 0.14,
      metalness: 0.0,
    });
    const planeGeo = new THREE.PlaneGeometry(1.52, 2.04);
    planeGeo.translate(0, 0.944, 0); // Pivot cleanly at drawn shoe soles
    this.spriteMesh = new THREE.Mesh(planeGeo, spriteMat);
    this.spriteMesh.castShadow = true;
    this.spriteMesh.receiveShadow = false;
    this.group.add(this.spriteMesh);

    // Subtle dark contact shadow disc directly beneath feet
    const discGeo = new THREE.CircleGeometry(0.46, 16);
    discGeo.rotateX(-Math.PI / 2);
    this.contactShadow = new THREE.Mesh(
      discGeo,
      new THREE.MeshBasicMaterial({ color: 0x16221b, transparent: true, opacity: 0.34, depthWrite: false })
    );
    this.contactShadow.position.y = 0.02;
    this.group.add(this.contactShadow);

    this.scene.add(this.group);

    // Lightweight sprint dust puffs
    this.dustPool = [];
    this.dustCooldown = 0;
    const dustGeo = new THREE.IcosahedronGeometry(0.14, 0);
    const dustMat = new THREE.MeshBasicMaterial({ color: 0xf0ead6, transparent: true, opacity: 0.65 });
    for (let i = 0; i < 10; i++) {
      const p = new THREE.Mesh(dustGeo, dustMat.clone());
      p.visible = false;
      p.userData.life = 0;
      p.userData.vel = new THREE.Vector3();
      this.scene.add(p);
      this.dustPool.push(p);
    }
  }

  stopMotion() {
    this.velocity.x = 0;
    this.velocity.z = 0;
    this.jumpBufferTimer = 0;
    this.animTime = 0;
  }

  resetToSpawn() {
    this.position.set(-0.6, this.world.getGroundHeight(-0.6, 13.8), 13.8);
    this.velocity.set(0, 0, 0);
    this.onGround = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.facingMode = 'side';
    this.facingSign = 1;
    this.moveYaw = Math.PI * 0.5;
    this.health = 100;
    this.money = 100;
    this.syncVisuals(0);
  }

  setState({ x, y, z, money, health }) {
    if (typeof x === 'number' && typeof z === 'number') {
      const groundY = this.world.getGroundHeight(x, z);
      const nextY = typeof y === 'number' ? Math.max(y, groundY) : groundY;
      this.position.set(x, nextY, z);
    }
    if (typeof money === 'number') this.money = money;
    if (typeof health === 'number') this.health = Math.max(0, Math.min(this.maxHealth, health));
    this.velocity.set(0, 0, 0);
    this.jumpBufferTimer = 0;
    this.syncVisuals(0);
  }

  _spawnDust() {
    const p = this.dustPool.find((m) => m.userData.life <= 0);
    if (!p) return;
    p.visible = true;
    p.userData.life = 0.36;
    p.position.set(
      this.position.x + (Math.random() - 0.5) * 0.25,
      this.position.y + 0.14,
      this.position.z + (Math.random() - 0.5) * 0.25
    );
    p.userData.vel.set((Math.random() - 0.5) * 0.7, 0.75 + Math.random() * 0.5, (Math.random() - 0.5) * 0.7);
    p.scale.setScalar(0.8);
  }

  _resolveHorizontalCollisions(nextX, nextZ) {
    let x = nextX;
    let z = nextZ;

    // World outer bounds + beach shoreline safety (allow walking out onto pier!)
    const onPier = Math.abs(x) < 2.65 && z <= -40.5;
    const minZ = onPier ? -60.0 : -52.2;
    x = Math.max(-42.5, Math.min(42.5, x));
    z = Math.max(minZ, Math.min(44.0, z));

    // Push out of moving residents first, so static walls below always have the final say
    for (const n of this.world.dynamicColliders) {
      if (Math.abs(this.position.y - n.y) >= n.height) continue;
      const dx = x - n.x;
      const dz = z - n.z;
      const min = this.radius + n.r;
      const dist = Math.hypot(dx, dz);
      if (dist >= min) continue;
      x = n.x + (dist > 0.0001 ? (dx / dist) * min : 0);
      z = n.z + (dist > 0.0001 ? (dz / dist) * min : min);
    }

    // Circle-vs-AABB sliding collision against every world collider
    for (let i = 0; i < this.world.colliders.length; i++) {
      const c = this.world.colliders[i];
      // Allow jumping cleanly over fences or stepping up onto porch decks from steps
      const passOffset = typeof c.stepUp === 'number' ? c.stepUp : 0.22;
      if (this.position.y >= c.maxY - passOffset) continue;

      const closestX = Math.max(c.minX, Math.min(x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < this.radius * this.radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = this.radius - dist;
          x += (dx / dist) * push;
          z += (dz / dist) * push;
        } else {
          // Fallback if center slipped strictly inside AABB
          const penL = Math.abs(x - c.minX);
          const penR = Math.abs(c.maxX - x);
          const penT = Math.abs(z - c.minZ);
          const penB = Math.abs(c.maxZ - z);
          const m = Math.min(penL, penR, penT, penB);
          if (m === penL) x = c.minX - this.radius;
          else if (m === penR) x = c.maxX + this.radius;
          else if (m === penT) z = c.minZ - this.radius;
          else z = c.maxZ + this.radius;
        }
      }
    }

    return { x, z };
  }

  // Roofs are solid from the side too: a head above the underside cannot enter from outside
  _moveUnderRoofs(x, z) {
    const p = this.position;
    const head = p.y + this.height;
    const roofAt = (px, pz) => this.world.getCeilingHeight(px, pz, this.radius);
    const fits = (px, pz) => head <= roofAt(px, pz) + 0.001;
    const from = roofAt(p.x, p.z);
    const to = roofAt(x, z);
    // Already underneath and meeting the slope: duck along it instead of stopping dead
    const sliding = from < Infinity && head <= from + 0.1 && head - to <= 0.1;
    if (head <= to + 0.001) {
      p.x = x;
      p.z = z;
    } else if (sliding) {
      p.x = x;
      p.z = z;
      p.y = to - this.height;
      this.velocity.y = Math.min(0, this.velocity.y);
    } else if (fits(x, p.z)) {
      p.x = x;
      this.velocity.z = 0;
    } else if (fits(p.x, z)) {
      p.z = z;
      this.velocity.x = 0;
    }
  }

  _getSupportHeight(x, z) {
    let h = this.world.getGroundHeight(x, z);
    for (let i = 0; i < this.world.colliders.length; i++) {
      const c = this.world.colliders[i];
      if (c.maxY > 0.85) continue;
      if (
        x + this.radius * 0.6 > c.minX &&
        x - this.radius * 0.6 < c.maxX &&
        z + this.radius * 0.6 > c.minZ &&
        z - this.radius * 0.6 < c.maxZ
      ) {
        const supportTol = typeof c.stepUp === 'number' ? c.stepUp : 0.22;
        if (this.position.y >= c.maxY - supportTol && c.maxY > h) {
          h = c.maxY;
        }
      }
    }
    return h;
  }

  update(dt, controls, gameCameraOrCamera, allowInput = true) {
    const viewCamera = gameCameraOrCamera?.camera || gameCameraOrCamera || null;
    const basis = gameCameraOrCamera?.getPlanarBasis
      ? gameCameraOrCamera.getPlanarBasis()
      : { fwdX: 0, fwdZ: -1, rightX: 1, rightZ: 0 };

    const axes = allowInput ? controls.getMoveAxes() : { x: 0, z: 0 };
    const sprinting = allowInput && controls.isSprinting();
    const targetSpeed = sprinting ? this.sprintSpeed : this.walkSpeed;

    if (allowInput && controls.consumePress('Space')) {
      this.jumpBufferTimer = 0.12;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Camera-relative movement on the XZ plane (axes.z = -1 for forward / W)
    const moveFwd = -axes.z;
    const moveRight = axes.x;
    const worldDirX = basis.fwdX * moveFwd + basis.rightX * moveRight;
    const worldDirZ = basis.fwdZ * moveFwd + basis.rightZ * moveRight;
    const desiredVx = worldDirX * targetSpeed;
    const desiredVz = worldDirZ * targetSpeed;
    const hasInput = axes.x !== 0 || axes.z !== 0;
    const rate = (hasInput ? this.accel : this.drag) * dt;
    this.velocity.x += (desiredVx - this.velocity.x) * Math.min(1, rate);
    this.velocity.z += (desiredVz - this.velocity.z) * Math.min(1, rate);

    const speed = Math.hypot(this.velocity.x, this.velocity.z);

    // Substep horizontal movement so fast sprints cannot tunnel through thin fences
    const totalDx = this.velocity.x * dt;
    const totalDz = this.velocity.z * dt;
    const moveDist = Math.hypot(totalDx, totalDz);
    const steps = Math.max(1, Math.ceil(moveDist / 0.2));
    const stepDx = totalDx / steps;
    const stepDz = totalDz / steps;
    for (let s = 0; s < steps; s++) {
      const resolved = this._resolveHorizontalCollisions(this.position.x + stepDx, this.position.z + stepDz);
      this._moveUnderRoofs(resolved.x, resolved.z);
    }

    // Coyote time & jump trigger
    if (this.onGround) {
      this.coyoteTimer = 0.1;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.velocity.y = this.jumpSpeed;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squashY = 1.18;
      this._spawnDust();
    }

    // Vertical gravity & ground landing
    this.velocity.y -= this.gravity * dt;
    const headBefore = this.position.y + this.height;
    this.position.y += this.velocity.y * dt;
    if (this.velocity.y > 0) {
      // Block only a head arriving from below (tolerance covers walking along a sloped roof)
      const roof = this.world.getCeilingHeight(this.position.x, this.position.z, this.radius);
      if (headBefore <= roof + 0.1 && this.position.y + this.height > roof) {
        this.position.y = roof - this.height;
        this.velocity.y = 0;
      }
    }

    const supportY = this._getSupportHeight(this.position.x, this.position.z);
    if (this.position.y <= supportY) {
      if (!this.onGround && this.velocity.y < -3.5) {
        this.squashY = 0.84;
        this._spawnDust();
      }
      this.position.y = supportY;
      this.velocity.y = 0;
      this.onGround = true;
    } else if (this.position.y - supportY < 0.24 && this.velocity.y <= 0 && this.onGround) {
      // Seamless sidewalk curb & low step step-down
      this.position.y = supportY;
      this.velocity.y = 0;
    } else {
      this.onGround = false;
    }

    // Update world minimap heading & camera-relative sprite facing
    if (speed > 0.35) {
      this.moveYaw = Math.atan2(this.velocity.x, -this.velocity.z);
      const screenX = this.velocity.x * basis.rightX + this.velocity.z * basis.rightZ;
      const screenFwd = this.velocity.x * basis.fwdX + this.velocity.z * basis.fwdZ;
      if (Math.abs(screenX) >= Math.abs(screenFwd) * 0.65) {
        this.facingMode = 'side';
        this.facingSign = screenX >= 0 ? 1 : -1;
      } else {
        this.facingMode = screenFwd > 0 ? 'back' : 'front';
        this.facingSign = 1;
      }
      this.animTime += dt * (sprinting ? 12.5 : 8.2);
      if (sprinting && this.onGround) {
        this.dustCooldown -= dt;
        if (this.dustCooldown <= 0) {
          this.dustCooldown = 0.14;
          this._spawnDust();
        }
      }
    } else {
      this.animTime = 0;
    }

    // Smoothly return squash/stretch to 1
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 12);

    this._updateDust(dt);
    this.syncVisuals(speed, viewCamera);
  }

  _updateDust(dt) {
    for (const p of this.dustPool) {
      if (p.userData.life <= 0) continue;
      p.userData.life -= dt;
      if (p.userData.life <= 0) {
        p.visible = false;
        continue;
      }
      p.position.addScaledVector(p.userData.vel, dt);
      const t = p.userData.life / 0.36;
      p.scale.setScalar(0.55 + (1 - t) * 1.15);
      p.material.opacity = t * 0.55;
    }
  }

  syncVisuals(speed, camera = null) {
    this.group.position.copy(this.position);

    // Choose correct 2D inked animation frame
    const frameIdx = Math.floor(this.animTime) % 4;
    let tex = this.textures.sideIdle;
    if (!this.onGround) {
      tex = this.facingMode === 'back'
        ? this.textures.backJump
        : this.facingMode === 'front'
          ? this.textures.frontJump
          : this.textures.sideJump;
    } else if (speed > 0.4) {
      tex = this.facingMode === 'back'
        ? this.textures.backWalk[frameIdx]
        : this.facingMode === 'front'
          ? this.textures.frontWalk[frameIdx]
          : this.textures.sideWalk[frameIdx];
    } else {
      tex = this.facingMode === 'back'
        ? this.textures.backIdle
        : this.facingMode === 'front'
          ? this.textures.frontIdle
          : this.textures.sideIdle;
    }

    if (this.spriteMesh.material.map !== tex) {
      this.spriteMesh.material.map = tex;
      this.spriteMesh.material.needsUpdate = true;
    }

    const invSq = 1 / Math.sqrt(Math.max(0.7, this.squashY));
    this.spriteMesh.scale.set(this.facingSign * invSq, this.squashY, 1);

    // Keep 2D plane cleanly oriented toward camera yaw (never tilted backwards awkwardly)
    if (camera) {
      const dx = camera.position.x - this.position.x;
      const dz = camera.position.z - this.position.z;
      this.spriteMesh.rotation.y = Math.atan2(dx, dz);
    }

    // Contact shadow tracks ground directly below player & softens while airborne
    const gH = this._getSupportHeight(this.position.x, this.position.z);
    const alt = Math.max(0, this.position.y - gH);
    this.contactShadow.position.y = gH - this.position.y + 0.02;
    const sc = Math.max(0.45, 1 - alt * 0.14);
    this.contactShadow.scale.setScalar(sc);
    this.contactShadow.material.opacity = Math.max(0.1, 0.34 - alt * 0.07);
  }
}
