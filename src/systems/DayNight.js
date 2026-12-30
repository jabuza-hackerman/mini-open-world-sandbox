// Daytime sky dome, atmospheric fog & dynamic shadow lighting (full Day/Night cycle expands in Phase 5).
import * as THREE from 'three';

export class DayNight {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;

    // Bright cerulean Terraria-inspired sky dome gradient
    const skyGeo = new THREE.SphereGeometry(210, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x3d98e0) },
        midColor: { value: new THREE.Color(0x81c8f6) },
        horizonColor: { value: new THREE.Color(0xd2edfb) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          vec3 col = mix(horizonColor, midColor, smoothstep(-0.02, 0.25, h));
          col = mix(col, topColor, smoothstep(0.22, 0.72, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    this.scene.fog = new THREE.Fog(0xc6e7f8, 78, 215);

    // Clean bright hemisphere bounce so shadows stay colorful and low-poly facets pop
    this.hemi = new THREE.HemisphereLight(0xd2f0ff, 0x72964f, 0.94);
    this.scene.add(this.hemi);

    // Warm crisp front-left directional sun casting shadows rightward across the crosswalk
    this.sun = new THREE.DirectionalLight(0xfff3d8, 1.78);
    this.sun.position.set(-36, 48, 30);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 5;
    this.sun.shadow.camera.far = 165;
    const d = 48;
    this.sun.shadow.camera.left = -d;
    this.sun.shadow.camera.right = d;
    this.sun.shadow.camera.top = d;
    this.sun.shadow.camera.bottom = -d;
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    // Subtle cool ocean rim light from the north horizon
    this.rim = new THREE.DirectionalLight(0xaad8ff, 0.38);
    this.rim.position.set(24, 18, -44);
    this.scene.add(this.rim);
  }

  setShadowQuality(quality) {
    if (quality === 'off') {
      this.sun.castShadow = false;
      this.renderer.shadowMap.enabled = false;
    } else {
      this.renderer.shadowMap.enabled = true;
      this.sun.castShadow = true;
      const size = quality === 'balanced' ? 1024 : 2048;
      if (this.sun.shadow.mapSize.x !== size) {
        this.sun.shadow.mapSize.set(size, size);
        if (this.sun.shadow.map) {
          this.sun.shadow.map.dispose();
          this.sun.shadow.map = null;
        }
      }
    }
  }

  // Follow player subtly with shadow frustum for razor-sharp shadows everywhere in town
  update(playerPos) {
    this.sun.position.set(playerPos.x - 36, 48, playerPos.z + 30);
    this.sun.target.position.set(playerPos.x, 0, playerPos.z);
    this.sun.target.updateMatrixWorld();
  }
}
