import * as THREE from 'three';
import { contactShadow } from './contactShadow.js';
// Drivable vehicle: arcade physics, three collision circles, safe exit spots.
const LOCK = 0.6; // max front wheel angle, radians
const WHEELBASE = 1.9; // handling value, shorter than the model for tight turns
const AXLE = 1.35; // centre to rear axle

export class Vehicle {
  constructor(scene, world, def) {
    Object.assign(this, { world, def, id: def.id, name: def.name, mesh: def.build() });
    scene.add(this.mesh);
    this._rig();
    this.bodies = [-1.15, 0, 1.15].map((off) => ({ off, x: 0, y: 0, z: 0, r: 1.07, height: 1.85 }));
    world.dynamicColliders.push(...this.bodies);
    this.reset();
  }

  // Split into a leaning body and wheels that steer (front) and spin
  _rig() {
    this.wheels = this.mesh.userData.wheels;
    this.body = new THREE.Group();
    this.body.add(...this.mesh.children.filter((c) => !this.wheels.includes(c)));
    const spoke = new THREE.BoxGeometry(0.36, 0.4, 0.07);
    const spokeMat = new THREE.MeshStandardMaterial({ color: 0xcad1d8, roughness: 0.4 });
    for (const w of this.wheels) {
      const spin = new THREE.Group();
      spin.add(...w.children, new THREE.Mesh(spoke, spokeMat));
      w.add(spin);
      w.userData.spin = spin;
    }
    this.mesh.traverse((m) => m.isMesh && (m.receiveShadow = true));
    this.body.traverse((m) => m.isMesh && !m.material.transparent && (m.castShadow = true));
    this.mesh.add(this.body, contactShadow(3, 5.2, 0.42));
  }

  // Visual only: wheel angle, wheel roll and a slight body lean and pitch
  _animate(dt, distance, accel) {
    for (const w of this.wheels) {
      w.userData.spin.rotation.x += distance / 0.38;
      if (w.position.z > 0) w.rotation.y = -this.steer;
    }
    const k = 1 - Math.exp(-dt * 8);
    const lean = -0.07 * this.steer * (this.speed / this.def.max);
    const pitch = -0.0025 * Math.max(-20, Math.min(20, accel));
    this.body.rotation.z += (lean - this.body.rotation.z) * k;
    this.body.rotation.x += (pitch - this.body.rotation.x) * k;
  }

  reset(pose) {
    const p = pose && [pose.x, pose.z, pose.h].every(Number.isFinite) ? pose : this.def;
    this.speed = this.steer = this.lastSpeed = 0;
    this.body.rotation.set(0, 0, 0);
    for (const w of this.wheels) w.rotation.y = w.userData.spin.rotation.x = 0;
    this._pose(p.x, p.z, p.h);
  }

  _pose(x, z, h) {
    Object.assign(this, { x, z, h, y: this.world.getGroundHeight(x, z) });
    this.mesh.position.set(x, this.y, z);
    this.mesh.rotation.y = h;
    for (const b of this.bodies) Object.assign(b, { x: x + Math.sin(h) * b.off, z: z + Math.cos(h) * b.off, y: this.y });
  }

  get position() { return { x: this.x, y: this.y, z: this.z }; }

  getInteractPosition() { return { x: this.x, y: this.y + 2.15, z: this.z }; }

  // True if a circle overlaps the world edge, a solid box or another moving body
  blocked(x, z, r, y) {
    if (Math.abs(x) + r > 43 || z - r < -40.6 || z + r > 44.5) return true;
    for (const c of this.world.colliders) {
      if (c.maxY <= y + 0.25) continue;
      if (Math.hypot(x - Math.max(c.minX, Math.min(x, c.maxX)), z - Math.max(c.minZ, Math.min(z, c.maxZ))) < r) return true;
    }
    return this.world.dynamicColliders.some((o) => !this.bodies.includes(o) && Math.hypot(x - o.x, z - o.z) < r + o.r);
  }

  drive(dt, axes) {
    const d = this.def;
    const gas = -axes.z; // W = 1, S = -1
    if (gas > 0) this.speed = Math.min(d.max, this.speed + (this.speed < 0 ? d.brake : d.accel) * dt);
    else if (gas < 0) this.speed = Math.max(-d.reverse, this.speed - (this.speed > 0 ? d.brake : d.accel * 0.7) * dt);
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 4 * dt);

    // Steering eases toward the input; D points the front wheels right in both directions
    this.steer += (axes.x * LOCK - this.steer) * (1 - Math.exp(-dt * 10));
    const before = this.lastSpeed ?? 0;
    let distance = 0;
    const steps = Math.max(1, Math.ceil((Math.abs(this.speed) * dt) / 0.15));
    const t = dt / steps;
    for (let i = 0; i < steps; i++) {
      // Bicycle model pivoting on the rear axle, so the nose swings and the rear tracks like a car
      const yaw = (this.speed * Math.tan(this.steer)) / WHEELBASE;
      const h = this.h - Math.max(-d.turn, Math.min(d.turn, yaw)) * t;
      const x = this.x - Math.sin(this.h) * AXLE + Math.sin(this.h) * this.speed * t + Math.sin(h) * AXLE;
      const z = this.z - Math.cos(this.h) * AXLE + Math.cos(this.h) * this.speed * t + Math.cos(h) * AXLE;
      const y = this.world.getGroundHeight(x, z);
      if (this.bodies.some((b) => this.blocked(x + Math.sin(h) * b.off, z + Math.cos(h) * b.off, b.r, y))) {
        this.speed = 0;
        break;
      }
      this._pose(x, z, h);
      distance += this.speed * t;
    }
    this.lastSpeed = this.speed;
    this._animate(dt, distance, (this.speed - before) / dt);
  }

  // Driver side first, then passenger side, rear, front. Null if boxed in.
  exitSpot() {
    const f = [Math.sin(this.h), Math.cos(this.h)];
    const left = [Math.cos(this.h), -Math.sin(this.h)];
    for (const [s, a] of [[1.8, 0], [-1.8, 0], [0, -3], [0, 3]]) {
      const x = this.x + left[0] * s + f[0] * a;
      const z = this.z + left[1] * s + f[1] * a;
      const y = this.world.getGroundHeight(x, z);
      const hitsSelf = this.bodies.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + 0.44);
      if (!hitsSelf && !this.blocked(x, z, 0.46, y)) return { x, y, z };
    }
    return null;
  }
}
