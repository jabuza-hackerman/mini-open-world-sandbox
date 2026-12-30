// Soft baked-style occlusion decal for ground contact (cheap stand-in for screen-space AO).
import * as THREE from 'three';

let texture;
function softRect() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  // Only the blurred shadow of an off-canvas square lands on the canvas
  g.shadowColor = '#000';
  g.shadowBlur = 28;
  g.shadowOffsetX = 256;
  g.fillRect(-256 + 26, 26, 76, 76);
  return new THREE.CanvasTexture(c);
}

export function contactShadow(width, depth, opacity) {
  texture ??= softRect();
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  m.position.y = 0.03;
  return m;
}
