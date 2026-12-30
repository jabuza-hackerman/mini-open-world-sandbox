// Patrolling resident: waypoint walking, camera-facing 2D sprite and its own circle collider.
import * as THREE from 'three';
import { createCharacterTextureSet } from './CharacterSprite.js';

export class NPC {
  constructor(scene, world, def) {
    this.world = world;
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.textures = createCharacterTextureSet(def.palette);
    this.group = new THREE.Group();

    this.spriteMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 1.92).translate(0, 0.889, 0),
      new THREE.MeshStandardMaterial({
        map: this.textures.frontIdle, alphaTest: 0.45, side: THREE.DoubleSide,
        roughness: 0.85, emissive: 0x22262b, emissiveIntensity: 0.14,
      })
    );
    this.spriteMesh.castShadow = true;
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x16221b, transparent: true, opacity: 0.3, depthWrite: false })
    );
    disc.position.y = 0.02;
    this.group.add(this.spriteMesh, disc);
    scene.add(this.group);

    // Kept out of world.colliders so static collision and camera occlusion are untouched
    this.body = { x: 0, y: 0, z: 0, r: 0.34, height: 1.7 };
    world.dynamicColliders.push(this.body);
    this.reset();
  }

  reset() {
    const [x, z] = this.def.route[0];
    this.x = x;
    this.z = z;
    this.target = 1;
    this.wait = this.def.pause;
    this.heading = { x: 0, z: 1 };
    this.moving = false;
    this.anim = 0;
    this._place();
  }

  _place() {
    this.y = this.world.getGroundHeight(this.x, this.z);
    this.group.position.set(this.x, this.y, this.z);
    Object.assign(this.body, { x: this.x, y: this.y, z: this.z });
  }

  faceToward(pos) {
    const dx = pos.x - this.x;
    const dz = pos.z - this.z;
    const len = Math.hypot(dx, dz);
    if (len > 0.001) this.heading = { x: dx / len, z: dz / len };
    this.moving = false;
  }

  getInteractPosition() {
    return { x: this.x, y: this.y + 2.15, z: this.z };
  }

  _walk(dt, player) {
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    const [tx, tz] = this.def.route[this.target];
    const dx = tx - this.x;
    const dz = tz - this.z;
    const dist = Math.hypot(dx, dz);
    const step = this.def.speed * dt;
    const nx = dist <= step ? tx : this.x + (dx / dist) * step;
    const nz = dist <= step ? tz : this.z + (dz / dist) * step;

    // Wait instead of walking into the player
    const gap = Math.hypot(player.x - nx, player.z - nz);
    const blocked =
      Math.abs(player.y - this.y) < this.body.height &&
      gap < this.body.r + 0.6 &&
      gap < Math.hypot(player.x - this.x, player.z - this.z);
    // Also wait for vehicles parked or driving across the route
    const car = this.world.dynamicColliders.some((o) => o.r > 0.9 && Math.hypot(o.x - nx, o.z - nz) < o.r + this.body.r);
    if (blocked || car) return;

    if (dist > 0.001) this.heading = { x: dx / dist, z: dz / dist };
    this.x = nx;
    this.z = nz;
    this.moving = true;
    this.anim += dt * this.def.speed * 4;
    if (dist <= step) {
      this.target = (this.target + 1) % this.def.route.length;
      this.wait = this.def.pause;
    }
  }

  update(dt, { frozen, playerPos, camera }) {
    if (!frozen) {
      this.moving = false;
      this._walk(dt, playerPos);
      this._place();
    }

    // Pick side/front/back frame from heading relative to the camera
    let vx = this.x - camera.position.x;
    let vz = this.z - camera.position.z;
    const len = Math.hypot(vx, vz) || 1;
    vx /= len;
    vz /= len;
    const side = this.heading.x * -vz + this.heading.z * vx;
    const away = this.heading.x * vx + this.heading.z * vz;
    const facing = Math.abs(side) >= Math.abs(away) * 0.65 ? 'side' : away > 0 ? 'back' : 'front';
    const tex = this.moving
      ? this.textures[`${facing}Walk`][Math.floor(this.anim) % 4]
      : this.textures[`${facing}Idle`];
    if (this.spriteMesh.material.map !== tex) {
      this.spriteMesh.material.map = tex;
      this.spriteMesh.material.needsUpdate = true;
    }
    const s = this.def.scale;
    this.spriteMesh.scale.set((facing === 'side' && side < 0 ? -1 : 1) * s, s, 1);
    this.spriteMesh.rotation.y = Math.atan2(-vx, -vz);
  }
}
