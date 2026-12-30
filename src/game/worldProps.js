// Reusable stylized low-poly 3D building, tree, vehicle & prop builders.
import * as THREE from 'three';
import {
  createMiniMartSignTexture,
  createAwningStripeTexture,
  createVendingTexture,
  createGasSignTexture,
  createStopSignTexture,
  createParkSignTexture,
  createBeachSignTexture,
  createStoreWindowTexture,
  createGasPumpFrontTexture,
} from './textures.js';

// Shared material cache so repeated low-poly assets reuse GPU material state
const matCache = new Map();

// Shared material helper for clean flat-shaded low-poly look
export function mat(color, opts = {}) {
  const roughness = opts.roughness ?? 0.88;
  const metalness = opts.metalness ?? 0.04;
  const flatShading = opts.flatShading ?? true;
  const transparent = opts.transparent ?? false;
  const opacity = opts.opacity ?? 1;
  const side = opts.side ?? THREE.FrontSide;
  const emissive = opts.emissive ?? 0x000000;
  const emissiveIntensity = opts.emissiveIntensity ?? 0;
  const vertexColors = opts.vertexColors ?? false;

  if (!opts.unique) {
    const key = `${color}|${roughness}|${metalness}|${flatShading}|${transparent}|${opacity}|${side}|${emissive}|${emissiveIntensity}|${vertexColors}`;
    const cached = matCache.get(key);
    if (cached) return cached;
    const m = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      flatShading,
      transparent,
      opacity,
      side,
      emissive,
      emissiveIntensity,
      vertexColors,
    });
    matCache.set(key, m);
    return m;
  }

  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    flatShading,
    transparent,
    opacity,
    side,
    emissive,
    emissiveIntensity,
    vertexColors,
  });
}

function shadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

// Deterministic pseudo-random helper so town looks identical every run
function hash(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

// Assign vertical two-tone or three-tone vertex colors across a geometry's local Y span
function applyVerticalGradient(geometry, bottomHex, topHex, midHex = null, jitter = 0, seed = 1) {
  geometry.computeBoundingBox();
  const minY = geometry.boundingBox.min.y;
  const span = Math.max(0.001, geometry.boundingBox.max.y - minY);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cBot = new THREE.Color(bottomHex);
  const cTop = new THREE.Color(topHex);
  const cMid = midHex !== null ? new THREE.Color(midHex) : null;
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let t = (pos.getY(i) - minY) / span;
    if (jitter > 0) {
      t = Math.max(0, Math.min(1, t + (hash(seed + i * 2.13) - 0.5) * jitter));
    }
    if (cMid) {
      if (t < 0.5) tmp.copy(cBot).lerp(cMid, t * 2);
      else tmp.copy(cMid).lerp(cTop, (t - 0.5) * 2);
    } else {
      tmp.copy(cBot).lerp(cTop, t);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// Jitter an icosahedron slightly for crisp organic faceted foliage
function createFacetedBlob(radius, color, seed = 1, sx = 1, sy = 0.9, sz = 1, detail = 0) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.87 + hash(seed + i * 3.17 + vx * 1.3 + vz * 2.1) * 0.24;
    const squashY = vy < 0 ? 0.86 : 1.04;
    pos.setXYZ(i, vx * n * sx, vy * n * sy * squashY, vz * n * sz);
  }
  geo.computeVertexNormals();
  return shadow(new THREE.Mesh(geo, mat(color, { roughness: 0.9 })));
}

// Layered low-poly foliage puff with subtle sunlit-top to shaded-base color grading
function createGradedBlob(radius, botColor, topColor, seed = 1, sx = 1, sy = 0.9, sz = 1) {
  const geo = new THREE.IcosahedronGeometry(radius, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.88 + hash(seed + i * 3.41 + vx * 1.5 + vz * 1.9) * 0.22;
    const squashY = vy < 0 ? 0.82 : 1.05;
    pos.setXYZ(i, vx * n * sx, vy * n * sy * squashY, vz * n * sz);
  }
  applyVerticalGradient(geo, botColor, topColor, null, 0.14, seed + 17);
  geo.computeVertexNormals();
  return shadow(new THREE.Mesh(geo, mat(0xffffff, { roughness: 0.88, vertexColors: true })));
}

export function createTree(type = 'green', scale = 1, seed = 1) {
  const g = new THREE.Group();
  const trunkMat = mat(0x7c5438, { roughness: 0.94 });
  const rootMat = mat(0x66432c, { roughness: 0.96 });
  const trunkH = 2.05 + hash(seed) * 0.48;

  // Flared low-poly root base anchors the tree solidly into the grass
  const root = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.41, 0.48, 6), rootMat));
  root.position.y = 0.24;
  root.rotation.y = hash(seed + 4) * Math.PI;
  g.add(root);

  // Tapered main trunk with gentle organic lean
  const leanX = (hash(seed + 9) - 0.5) * 0.12;
  const leanZ = (hash(seed + 14) - 0.5) * 0.12;
  const trunk = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, trunkH, 6), trunkMat));
  trunk.position.set(leanX * trunkH * 0.25, trunkH * 0.5 + 0.12, leanZ * trunkH * 0.25);
  trunk.rotation.set(leanZ, hash(seed + 5) * Math.PI, -leanX);
  g.add(trunk);

  // Compact angled limb stub tucked into the underside of the crown
  const branchA = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 0.85, 5), trunkMat));
  const bAng = hash(seed + 19) * Math.PI * 2;
  branchA.position.set(Math.cos(bAng) * 0.28, trunkH - 0.05, Math.sin(bAng) * 0.28);
  branchA.rotation.order = 'YXZ';
  branchA.rotation.set(0, -bAng, -0.68);
  g.add(branchA);

  // Cohesive sunlit-to-shaded stylized palettes harmonized with sky & character sprite
  const palettes = {
    green: { dark: 0x45803b, mid: 0x62a64b, top: 0x84c65c },
    olive: { dark: 0x567939, mid: 0x769f4a, top: 0x99bf5c },
    orange: { dark: 0xc25d27, mid: 0xea8636, top: 0xf9b24e },
    gold: { dark: 0xbf8c24, mid: 0xe5b83b, top: 0xf8d762 },
    pink: { dark: 0xbd6083, mid: 0xe084a4, top: 0xf5acc4 },
  };
  const pal = palettes[type] || palettes.green;

  const crownX = leanX * trunkH * 0.45;
  const crownZ = leanZ * trunkH * 0.45;

  // Lower shaded canopy tier
  const main = createGradedBlob(1.36, pal.dark, pal.mid, seed + 1, 1.12, 0.82, 1.08);
  main.position.set(crownX, trunkH + 0.96, crownZ);
  g.add(main);

  // Flanking mid-tier foliage clusters with subtle alternating orientation
  const sideAng = hash(seed + 23) * Math.PI * 2;
  const sideA = createGradedBlob(0.9, pal.dark, pal.mid, seed + 7, 1.06, 0.84, 1.0);
  sideA.position.set(crownX + Math.cos(sideAng) * 0.78, trunkH + 0.68, crownZ + Math.sin(sideAng) * 0.62);
  g.add(sideA);

  const sideB = createGradedBlob(0.84, pal.mid, pal.top, seed + 13, 1.02, 0.86, 1.0);
  sideB.position.set(crownX - Math.cos(sideAng + 0.4) * 0.72, trunkH + 0.92, crownZ - Math.sin(sideAng + 0.4) * 0.56);
  g.add(sideB);

  // Sunlit crown cap giving unmistakable tiered silhouette against the cerulean sky
  const top = createGradedBlob(0.74, pal.mid, pal.top, seed + 21, 1.08, 0.78, 1.08);
  top.position.set(crownX + 0.06, trunkH + 1.84, crownZ - 0.04);
  g.add(top);

  g.scale.setScalar(scale);
  return g;
}

// Reusable V-folded arched low-poly palm frond geometry (sharp light/shadow ridge down spine)
let palmFrondGeoCache = null;
function getPalmFrondGeo() {
  if (palmFrondGeoCache) return palmFrondGeoCache;
  // Local +Z extends outward from crown, arched up then drooping cleanly toward tip
  const verts = [
    // Left half segment 0 -> 1
    0, 0.02, 0.0,      -0.36, 0.24, 0.92,   0, 0.36, 0.92,
    // Right half segment 0 -> 1
    0, 0.02, 0.0,       0, 0.36, 0.92,      0.36, 0.24, 0.92,
    // Left half segment 1 -> 2
    0, 0.36, 0.92,     -0.36, 0.24, 0.92,  -0.44, 0.08, 1.92,
    0, 0.36, 0.92,     -0.44, 0.08, 1.92,   0, 0.24, 1.92,
    // Right half segment 1 -> 2
    0, 0.36, 0.92,      0, 0.24, 1.92,      0.44, 0.08, 1.92,
    0, 0.36, 0.92,      0.44, 0.08, 1.92,   0.36, 0.24, 0.92,
    // Left tip segment 2 -> 3
    0, 0.24, 1.92,     -0.44, 0.08, 1.92,   0, -0.56, 2.95,
    // Right tip segment 2 -> 3
    0, 0.24, 1.92,      0, -0.56, 2.95,     0.44, 0.08, 1.92,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
  geo.computeVertexNormals();
  palmFrondGeoCache = geo;
  return geo;
}

export function createPalmTree(scale = 1, seed = 1) {
  const g = new THREE.Group();
  const trunkMatA = mat(0x9f764d, { roughness: 0.94 });
  const trunkMatB = mat(0x88613d, { roughness: 0.96 });
  const segCount = 5;
  const curveDir = hash(seed) * Math.PI * 2;
  const dx = Math.cos(curveDir) * 0.22;
  const dz = Math.sin(curveDir) * 0.22;

  // Grounded flared sand collar at palm base
  const collar = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.32, 6), trunkMatB));
  collar.position.y = 0.16;
  g.add(collar);

  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < segCount; i++) {
    const rTop = 0.21 - i * 0.02;
    const rBot = 0.27 - i * 0.022;
    const h = 1.05;
    const seg = shadow(new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, h, 6),
      i % 2 === 0 ? trunkMatA : trunkMatB
    ));
    seg.position.set(cx + dx * i * 0.45, cy + h * 0.5, cz + dz * i * 0.45);
    seg.rotation.z = -dx * 0.42 * (i + 1) * 0.5;
    seg.rotation.x = dz * 0.42 * (i + 1) * 0.5;
    g.add(seg);
    cx += dx * i * 0.26;
    cy += h * 0.93;
    cz += dz * i * 0.26;
  }

  // Crown of arched V-folded low-poly palm fronds (YXZ so pitch applies radially before yaw)
  const frondGeo = getPalmFrondGeo();
  const frondMatA = mat(0x5ba144, { side: THREE.DoubleSide, roughness: 0.84 });
  const frondMatB = mat(0x7bc257, { side: THREE.DoubleSide, roughness: 0.84 });
  const frondCount = 7;
  for (let i = 0; i < frondCount; i++) {
    const a = (i / frondCount) * Math.PI * 2 + hash(seed + i) * 0.28;
    const frond = shadow(new THREE.Mesh(frondGeo, i % 2 === 0 ? frondMatA : frondMatB));
    frond.position.set(cx, cy + 0.08, cz);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = a;
    frond.rotation.x = (i % 2 === 0 ? -0.1 : 0.14) + (hash(seed + i * 3) - 0.5) * 0.1;
    const fScale = i % 2 === 0 ? 1.0 : 0.86;
    frond.scale.set(fScale, fScale, fScale * 1.02);
    g.add(frond);
  }

  // Coconuts tucked cleanly beneath frond hub
  const nutMat = mat(0x69472c, { roughness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const a = i * ((Math.PI * 2) / 3) + 0.4;
    const nut = shadow(new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), nutMat));
    nut.position.set(cx + Math.cos(a) * 0.24, cy - 0.1, cz + Math.sin(a) * 0.24);
    g.add(nut);
  }

  g.scale.setScalar(scale);
  return g;
}

export function createGrassTuft(seed = 1) {
  const g = new THREE.Group();
  const mDark = mat(0x4f8a3c, { side: THREE.DoubleSide, roughness: 0.92 });
  const mBright = mat(hash(seed) > 0.45 ? 0x77ba52 : 0x88c75e, { side: THREE.DoubleSide, roughness: 0.9 });
  const bladeCount = 5;
  for (let i = 0; i < bladeCount; i++) {
    const h = (i % 2 === 0 ? 0.36 : 0.26) + hash(seed + i) * 0.14;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.068, h, 3), i % 2 === 0 ? mBright : mDark);
    const a = (i / bladeCount) * Math.PI * 2 + seed;
    blade.position.set(Math.cos(a) * 0.1, h * 0.44, Math.sin(a) * 0.1);
    blade.rotation.z = -Math.cos(a) * (0.28 + hash(seed + i * 2) * 0.18);
    blade.rotation.x = Math.sin(a) * (0.28 + hash(seed + i * 3) * 0.18);
    g.add(blade);
  }
  return g;
}

export function createFlowerPatch(color = 0xf28b82, seed = 1) {
  const g = new THREE.Group();
  const leafMat = mat(0x528d3e, { roughness: 0.92 });
  const stemMat = mat(0x4d8439, { roughness: 0.92 });
  const petalMat = mat(color, { roughness: 0.78 });
  const centerMat = mat(0xfad554, { roughness: 0.72 });

  // Grounded low-poly leaf pad base
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + seed;
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.08, 4), leafMat);
    leaf.position.set(Math.cos(a) * 0.22, 0.04, Math.sin(a) * 0.22);
    leaf.scale.set(1.2, 1, 0.75);
    leaf.rotation.y = a;
    g.add(leaf);
  }

  for (let i = 0; i < 5; i++) {
    const a = hash(seed + i) * Math.PI * 2;
    const r = 0.16 + hash(seed + i * 5) * 0.42;
    const fx = Math.cos(a) * r;
    const fz = Math.sin(a) * r;
    const stemH = 0.2 + hash(seed + i * 3) * 0.08;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.026, stemH, 4), stemMat);
    stem.position.set(fx, stemH * 0.5, fz);
    g.add(stem);

    // Flattened pentagonal low-poly bloom head
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.045, 0.065, 5), petalMat);
    head.position.set(fx, stemH + 0.025, fz);
    head.rotation.set((hash(seed + i * 7) - 0.5) * 0.3, a, (hash(seed + i * 11) - 0.5) * 0.3);
    g.add(head);

    const dot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.048, 0), centerMat);
    dot.position.set(fx, stemH + 0.06, fz);
    g.add(dot);
  }
  return g;
}

export function createBush(color = 0x5c963d, seed = 1, opts = {}) {
  const g = new THREE.Group();
  const baseCol = new THREE.Color(color);
  const darkCol = baseCol.clone().multiplyScalar(0.76).getHex();
  const topCol = baseCol.clone().offsetHSL(0.015, 0.05, 0.11).getHex();

  // Grounded layered low-poly hedge silhouette
  const main = createGradedBlob(0.56, darkCol, color, seed, 1.24, 0.72, 1.04);
  main.position.y = 0.34;
  g.add(main);

  const sideA = createGradedBlob(0.42, darkCol, topCol, seed + 5, 1.12, 0.68, 0.94);
  sideA.position.set(0.44, 0.27, 0.14);
  g.add(sideA);

  const sideB = createGradedBlob(0.38, darkCol, topCol, seed + 11, 1.05, 0.72, 0.96);
  sideB.position.set(-0.4, 0.25, -0.14);
  g.add(sideB);

  const crest = createGradedBlob(0.32, color, topCol, seed + 17, 1.12, 0.66, 0.98);
  crest.position.set(-0.02, 0.54, 0.04);
  g.add(crest);

  // Optional tiny stylized flower/berry facets on park & cottage shrubs
  if (opts.accentColor) {
    const accentMat = mat(opts.accentColor, { roughness: 0.75 });
    for (let i = 0; i < 4; i++) {
      const a = hash(seed + i * 9) * Math.PI * 2;
      const bud = new THREE.Mesh(new THREE.IcosahedronGeometry(0.068, 0), accentMat);
      bud.position.set(Math.cos(a) * 0.38, 0.42 + hash(seed + i * 4) * 0.18, Math.sin(a) * 0.28);
      g.add(bud);
    }
  }

  return g;
}

// Multi-stone flat-shaded low-poly rock cluster with grounded bases & cool-to-warm contrast
export function createRockCluster(scale = 1, seed = 1, variant = 'coastal') {
  const g = new THREE.Group();
  const isMossy = variant === 'mossy';
  const botHex = isMossy ? 0x6f797d : 0x7c8791;
  const topHex = isMossy ? 0x9aa4a4 : 0xb9c1c6;

  const makeStone = (r, sx, sy, sz, ox, oz, rotY, stSeed) => {
    const geo = new THREE.DodecahedronGeometry(r, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 0.86 + hash(stSeed + i * 2.71 + vx * 1.1 + vz * 1.7) * 0.26;
      // Flatten underside so rock seats crisply on sand/grass without hovering
      const fy = vy < -r * 0.15 ? -r * 0.34 : vy * n * sy;
      pos.setXYZ(i, vx * n * sx, fy, vz * n * sz);
    }
    applyVerticalGradient(geo, botHex, topHex, null, 0.15, stSeed + 3);
    geo.computeVertexNormals();
    const stone = shadow(new THREE.Mesh(geo, mat(0xffffff, { roughness: 0.92, vertexColors: true })));
    stone.position.set(ox, r * 0.28, oz);
    stone.rotation.y = rotY;
    return stone;
  };

  // Hero angular rock + flanking companion + base pebble
  g.add(makeStone(1.0, 1.32, 0.92, 1.12, 0, 0, hash(seed) * Math.PI, seed + 1));
  g.add(makeStone(0.62, 1.18, 0.78, 1.05, 0.96, 0.38, hash(seed + 5) * Math.PI, seed + 13));
  g.add(makeStone(0.46, 1.24, 0.65, 0.95, -0.78, 0.56, hash(seed + 11) * Math.PI, seed + 29));

  if (isMossy) {
    // Low-poly moss cap facet resting on top of the main boulder
    const mossCap = createGradedBlob(0.58, 0x5c9644, 0x82c05b, seed + 41, 1.35, 0.28, 1.12);
    mossCap.position.set(0.04, 0.92, -0.02);
    mossCap.castShadow = false;
    g.add(mossCap);
  }

  g.scale.setScalar(scale);
  return g;
}

// Two-tone stepped coastal bluff/hill (warm earth cliff base + sunlit grass plateau)
export function createSteppedHill(sx = 1.2, sy = 0.62, sz = 1.6, seed = 1) {
  const g = new THREE.Group();

  // Lower warm earthen/sandstone cliff frustum (kept clear of East/West loop roads)
  const baseGeo = new THREE.CylinderGeometry(5.2, 6.8, 5.2, 7, 1);
  const bPos = baseGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vz = bPos.getZ(i);
    const n = 0.9 + hash(seed + i * 1.9 + vx * 0.15 + vz * 0.19) * 0.2;
    bPos.setX(i, vx * n);
    bPos.setZ(i, vz * n);
  }
  applyVerticalGradient(baseGeo, 0x997f5c, 0xc2a87e, null, 0.1, seed + 7);
  baseGeo.computeVertexNormals();
  const base = shadow(new THREE.Mesh(baseGeo, mat(0xffffff, { roughness: 0.96, vertexColors: true })), false, true);
  base.position.y = 1.2;
  g.add(base);

  // Overhanging grassy plateau cap with bright sunlit rim
  const capGeo = new THREE.CylinderGeometry(4.4, 5.7, 2.4, 7, 1);
  const cPos = capGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vz = cPos.getZ(i);
    const n = 0.91 + hash(seed + 19 + i * 2.1 + vx * 0.18) * 0.18;
    cPos.setX(i, vx * n);
    cPos.setZ(i, vz * n);
  }
  applyVerticalGradient(capGeo, 0x629e47, 0x89c45d, null, 0.12, seed + 31);
  capGeo.computeVertexNormals();
  const cap = shadow(new THREE.Mesh(capGeo, mat(0xffffff, { roughness: 0.94, vertexColors: true })), false, true);
  cap.position.y = 4.6;
  g.add(cap);

  g.scale.set(sx, sy, sz);
  return g;
}

export function createMiniMart() {
  const g = new THREE.Group();
  const wallMat = mat(0xe6dbc0, { roughness: 0.9 });
  const trimMat = mat(0xc7b999, { roughness: 0.88 });
  const baseMat = mat(0x7d8387, { roughness: 0.95 });

  // Main body (width X=7.8, depth Z=10.8, height Y=3.8)
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.8, 10.8), wallMat));
  body.position.y = 1.9;
  g.add(body);

  // Foundation plinth
  const plinth = shadow(new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.42, 11.0), baseMat));
  plinth.position.y = 0.21;
  g.add(plinth);

  // Flat roof parapet lip
  const roofCap = shadow(new THREE.Mesh(new THREE.BoxGeometry(8.25, 0.46, 11.25), trimMat));
  roofCap.position.y = 3.92;
  g.add(roofCap);
  const roofRecess = shadow(new THREE.Mesh(new THREE.BoxGeometry(7.35, 0.14, 10.35), mat(0xa69b84)), false, true);
  roofRecess.position.y = 4.14;
  g.add(roofRecess);

  // Rooftop AC unit & vent pipe
  const ac = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.92, 1.35), mat(0xb2b9be)));
  ac.position.set(-0.6, 4.62, 1.8);
  g.add(ac);
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 8), mat(0x3a4249));
  fan.position.set(-0.6, 5.1, 1.8);
  g.add(fan);
  const duct = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.95, 6), mat(0x889197)));
  duct.position.set(1.2, 4.62, -2.5);
  g.add(duct);

  // Wrap-around teal / cream / orange fascia awning
  const awningTex = createAwningStripeTexture();
  const awningMat = new THREE.MeshStandardMaterial({
    map: awningTex,
    roughness: 0.72,
    metalness: 0.05,
  });
  const awning = shadow(new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.92, 11.6), awningMat));
  awning.position.y = 3.16;
  g.add(awning);

  // Front canopy projection over doorway (+X side)
  const canopy = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.18, 9.2), mat(0x38979f)));
  canopy.position.set(4.5, 2.75, 0);
  g.add(canopy);
  const canopyStripe = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 9.25), mat(0xe07b3c)));
  canopyStripe.position.set(5.12, 2.72, 0);
  g.add(canopyStripe);

  // Large "MINI MART" signs on both +Z (visible from spawn!) and +X (parking lot)
  const signMat = new THREE.MeshStandardMaterial({
    map: createMiniMartSignTexture(),
    roughness: 0.5,
  });
  const signZ = shadow(new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.25, 0.18), signMat));
  signZ.position.set(0.3, 3.68, 5.88);
  g.add(signZ);

  const signX = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.28, 4.8), signMat));
  signX.position.set(4.36, 3.68, 0.0);
  g.add(signX);

  // Storefront glass windows & door facing +X (parking lot)
  const winMat = new THREE.MeshStandardMaterial({
    map: createStoreWindowTexture(),
    roughness: 0.28,
    metalness: 0.18,
  });
  const winLeft = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.0), winMat);
  winLeft.position.set(3.92, 1.5, -2.5);
  winLeft.rotation.y = Math.PI / 2;
  g.add(winLeft);

  const winRight = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.0), winMat);
  winRight.position.set(3.92, 1.5, 2.9);
  winRight.rotation.y = Math.PI / 2;
  g.add(winRight);

  // South-side windows (+Z side facing intersection)
  const winSouth1 = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.75), winMat);
  winSouth1.position.set(-1.3, 1.55, 5.42);
  g.add(winSouth1);
  const winSouth2 = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.75), winMat);
  winSouth2.position.set(1.8, 1.55, 5.42);
  g.add(winSouth2);

  // Double glass entry door on +X side
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.32, 1.9), mat(0x2f3c46));
  doorFrame.position.set(3.88, 1.26, 0.35);
  g.add(doorFrame);
  const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 2.08), mat(0x3a647a, { roughness: 0.2, metalness: 0.3 }));
  doorGlass.position.set(3.97, 1.26, 0.35);
  doorGlass.rotation.y = Math.PI / 2;
  g.add(doorGlass);
  const doorBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 1.5), mat(0xe6ecf0));
  doorBar.position.set(4.02, 1.15, 0.35);
  g.add(doorBar);

  // Blue & Red vending machines tucked beside the +X / +Z corner (matching reference!)
  const blueVend = shadow(new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.85, 0.88),
    [
      new THREE.MeshStandardMaterial({ map: createVendingTexture('#3593d3'), roughness: 0.4 }),
      mat(0x2b7cb3),
      mat(0x2b7cb3),
      mat(0x20303f),
      mat(0x2e82bd),
      mat(0x2e82bd),
    ]
  ));
  blueVend.position.set(4.42, 0.94, 4.95);
  g.add(blueVend);

  const redVend = shadow(new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.85, 0.88),
    [
      new THREE.MeshStandardMaterial({ map: createVendingTexture('#d94e4a'), roughness: 0.4 }),
      mat(0xba3c38),
      mat(0xba3c38),
      mat(0x2b2222),
      mat(0xc9423e),
      mat(0xc9423e),
    ]
  ));
  redVend.position.set(4.42, 0.94, 3.88);
  g.add(redVend);

  // Outdoor sidewalk trash bin
  const bin = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.88, 0.58), mat(0x6c757d)));
  bin.position.set(4.4, 0.44, 2.35);
  g.add(bin);
  const binLid = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.64), mat(0x464e56)));
  binLid.position.set(4.4, 0.92, 2.35);
  g.add(binLid);

  return g;
}

export function createHouse(opts = {}) {
  const {
    wallColor = 0xece2c4,
    roofColor = 0x4c7f5a,
    trimColor = 0xf4f1e8,
    doorColor = 0x466d85,
    width = 8.4,
    depth = 7.4,
    height = 3.8,
  } = opts;

  const g = new THREE.Group();
  const wallMat = mat(wallColor, { roughness: 0.92 });
  const roofMat = mat(roofColor, { roughness: 0.84 });
  const trimMat = mat(trimColor, { roughness: 0.85 });

  // Raised stone foundation
  const found = shadow(new THREE.Mesh(new THREE.BoxGeometry(width + 0.25, 0.52, depth + 0.25), mat(0x888f91)));
  found.position.y = 0.26;
  g.add(found);

  // Main body
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat));
  body.position.y = 0.5 + height / 2;
  g.add(body);

  // Subtle horizontal clapboard accent band
  const band = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.14, depth + 0.08), trimMat);
  band.position.y = 0.5 + height * 0.96;
  g.add(band);

  // Pitched gable roof built with ExtrudeGeometry so gable walls match cleanly
  const roofPeak = 2.65;
  const shape = new THREE.Shape();
  shape.moveTo(-depth / 2 - 0.55, 0);
  shape.lineTo(0, roofPeak);
  shape.lineTo(depth / 2 + 0.55, 0);
  shape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: width + 0.9, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-(width + 0.9) / 2, 0.5 + height - 0.1, 0);
  const roof = shadow(new THREE.Mesh(roofGeo, roofMat));
  g.add(roof);

  // Gable siding triangles filling the ends cleanly
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-depth / 2, 0);
  gableShape.lineTo(0, roofPeak - 0.24);
  gableShape.lineTo(depth / 2, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: width + 0.04, bevelEnabled: false });
  gableGeo.rotateY(Math.PI / 2);
  gableGeo.translate(-(width + 0.04) / 2, 0.5 + height - 0.04, 0);
  g.add(shadow(new THREE.Mesh(gableGeo, wallMat)));

  // Roof ridge cap
  const ridge = shadow(new THREE.Mesh(new THREE.BoxGeometry(width + 0.98, 0.18, 0.26), trimMat));
  ridge.position.y = 0.5 + height + roofPeak - 0.08;
  g.add(ridge);

  // Brick chimney
  const chimney = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 0.9), mat(0xa36850)));
  chimney.position.set(1.2, 0.5 + height + 1.55, -1.5);
  g.add(chimney);
  const chimCap = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.18, 1.08), mat(0x7c4c39)));
  chimCap.position.set(1.2, 0.5 + height + 2.68, -1.5);
  g.add(chimCap);

  // Covered front porch facing -X (toward Main Ave)
  const porchW = 2.0;
  const porchDeck = shadow(new THREE.Mesh(new THREE.BoxGeometry(porchW, 0.36, depth - 0.6), mat(0xd3c4a6)));
  porchDeck.position.set(-width / 2 - porchW / 2, 0.36, 0);
  g.add(porchDeck);

  // Porch steps
  const step = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 1.8), mat(0xc4b596)));
  step.position.set(-width / 2 - porchW - 0.3, 0.1, 0);
  g.add(step);

  // Porch overhang roof
  const porchRoof = shadow(new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.4, 0.22, depth - 0.2), roofMat));
  porchRoof.position.set(-width / 2 - porchW / 2 - 0.05, 3.05, 0);
  porchRoof.rotation.z = 0.16;
  g.add(porchRoof);

  // Porch columns
  for (const cz of [-depth / 2 + 0.6, -1.1, 1.1, depth / 2 - 0.6]) {
    const col = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.55, 0.18), trimMat));
    col.position.set(-width / 2 - porchW + 0.22, 1.72, cz);
    g.add(col);
  }
  // Porch white railing bars
  for (const seg of [{ z: -2.15, len: 1.9 }, { z: 2.15, len: 1.9 }]) {
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, seg.len), trimMat);
    topRail.position.set(-width / 2 - porchW + 0.22, 1.25, seg.z);
    g.add(topRail);
    for (let k = -2; k <= 2; k++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), trimMat);
      post.position.set(-width / 2 - porchW + 0.22, 0.9, seg.z + k * 0.36);
      g.add(post);
    }
  }

  // Front paneled door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 1.12), mat(doorColor));
  door.position.set(-width / 2 - 0.03, 1.56, 0);
  g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), mat(0xeab543));
  knob.position.set(-width / 2 - 0.13, 1.48, 0.36);
  g.add(knob);

  // Windows helper with cross mullions
  const addWindow = (x, y, z, ry, w = 1.18, h = 1.28) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.12), trimMat);
    wg.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), mat(0x3f5b6b, { roughness: 0.22, metalness: 0.2 }));
    wg.add(glass);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.07, 0.17), trimMat);
    wg.add(hBar);
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, h + 0.06, 0.17), trimMat);
    wg.add(vBar);
    wg.position.set(x, y, z);
    wg.rotation.y = ry;
    g.add(wg);
  };

  // Front windows (-X)
  addWindow(-width / 2 - 0.04, 2.1, -2.15, -Math.PI / 2);
  addWindow(-width / 2 - 0.04, 2.1, 2.15, -Math.PI / 2);
  // South side windows (+Z)
  addWindow(-1.8, 2.15, depth / 2 + 0.04, 0, 1.2, 1.25);
  addWindow(1.8, 2.15, depth / 2 + 0.04, 0, 1.2, 1.25);
  // Attic window on south gable
  addWindow(0, 0.5 + height + 0.95, depth / 2 + 0.05, 0, 0.88, 0.98);
  // North side windows (-Z)
  addWindow(-1.6, 2.15, -depth / 2 - 0.04, Math.PI, 1.2, 1.25);
  addWindow(1.6, 2.15, -depth / 2 - 0.04, Math.PI, 1.2, 1.25);

  return g;
}

export function createCommercialBuilding(opts = {}) {
  const {
    width = 8.4,
    depth = 7.4,
    height = 9.8,
    wallColor = 0xd2bb96,
    trimColor = 0xab9674,
    windowColor = 0x453b36,
    floors = 3,
    cols = 3,
    fireEscape = false,
    awningColor = null,
  } = opts;

  const g = new THREE.Group();
  const body = shadow(new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat(wallColor, { roughness: 0.92 })));
  body.position.y = height / 2;
  g.add(body);

  // Parapet roof cap & dark recessed tar roof
  const parapet = shadow(new THREE.Mesh(new THREE.BoxGeometry(width + 0.45, 0.48, depth + 0.45), mat(trimColor)));
  parapet.position.y = height + 0.14;
  g.add(parapet);
  const tar = new THREE.Mesh(new THREE.BoxGeometry(width - 0.4, 0.12, depth - 0.4), mat(0x6f7377));
  tar.position.y = height + 0.35;
  g.add(tar);

  // Rooftop mechanical boxes
  const boxA = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 1.4), mat(0x9da4aa)));
  boxA.position.set(-width * 0.2, height + 0.72, -depth * 0.18);
  g.add(boxA);

  // Window grids on +Z, -Z, +X, -X
  const winMat = mat(windowColor, { roughness: 0.35, metalness: 0.15 });
  const frameMat = mat(trimColor);
  const placeWallWindows = (face) => {
    const isX = face === '+x' || face === '-x';
    const span = isX ? depth : width;
    const countX = isX ? Math.max(2, Math.floor(cols * (depth / width))) : cols;
    const spacingX = span / (countX + 0.7);
    const floorH = (height - 1.6) / floors;

    for (let f = 0; f < floors; f++) {
      const y = 2.0 + f * floorH;
      if (f === 0 && awningColor) continue;
      for (let c = 0; c < countX; c++) {
        const offset = (c - (countX - 1) / 2) * spacingX;
        const pane = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.12), winMat);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.24), frameMat);
        if (face === '+z') {
          pane.position.set(offset, y, depth / 2 + 0.03);
          sill.position.set(offset, y - 0.68, depth / 2 + 0.08);
        } else if (face === '-z') {
          pane.position.set(offset, y, -depth / 2 - 0.03);
          sill.position.set(offset, y - 0.68, -depth / 2 - 0.08);
        } else if (face === '+x') {
          pane.rotation.y = Math.PI / 2;
          sill.rotation.y = Math.PI / 2;
          pane.position.set(width / 2 + 0.03, y, offset);
          sill.position.set(width / 2 + 0.08, y - 0.68, offset);
        } else {
          pane.rotation.y = Math.PI / 2;
          sill.rotation.y = Math.PI / 2;
          pane.position.set(-width / 2 - 0.03, y, offset);
          sill.position.set(-width / 2 - 0.08, y - 0.68, offset);
        }
        g.add(pane, sill);
      }
    }
  };
  placeWallWindows('+z');
  placeWallWindows('-z');
  placeWallWindows('+x');
  placeWallWindows('-x');

  // Optional ground-floor awning
  if (awningColor) {
    const awning = shadow(new THREE.Mesh(new THREE.BoxGeometry(width - 0.8, 0.48, 1.4), mat(awningColor)));
    awning.position.set(0, 2.75, depth / 2 + 0.62);
    awning.rotation.x = 0.22;
    g.add(awning);
  }

  // Optional dark iron fire escape on +X side (matching tan building in reference!)
  if (fireEscape) {
    const iron = mat(0x30363c, { roughness: 0.7, metalness: 0.4 });
    const floorH = (height - 1.6) / floors;
    for (let f = 1; f < floors; f++) {
      const y = 1.4 + f * floorH;
      const plat = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 3.2), iron));
      plat.position.set(width / 2 + 0.55, y, 0);
      g.add(plat);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 3.2), iron);
      rail.position.set(width / 2 + 1.06, y + 0.4, 0);
      g.add(rail);
      // Diagonal stair stringer
      const stair = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, floorH * 1.15), iron);
      stair.position.set(width / 2 + 0.65, y - floorH * 0.5, f % 2 === 0 ? 0.4 : -0.4);
      stair.rotation.x = f % 2 === 0 ? 0.62 : -0.62;
      g.add(stair);
    }
  }

  return g;
}

export function createGasStation() {
  const g = new THREE.Group();
  const concrete = mat(0xc7c9cc, { roughness: 0.94 });
  const orange = mat(0xe07b3c, { roughness: 0.72 });
  const cream = mat(0xf2e9d2, { roughness: 0.85 });

  // Ground apron slab
  const slab = shadow(new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.14, 9.2), concrete), false, true);
  slab.position.y = 0.07;
  g.add(slab);

  // Orange & cream canopy roof
  const roofBottom = shadow(new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.46, 6.8), cream));
  roofBottom.position.set(0, 4.35, 0);
  g.add(roofBottom);
  const roofBand = shadow(new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.58, 7.0), orange));
  roofBand.position.set(0, 4.82, 0);
  g.add(roofBand);

  // Fascia sign
  const signMat = new THREE.MeshStandardMaterial({ map: createGasSignTexture(), roughness: 0.55 });
  const signF = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.05), signMat);
  signF.position.set(0, 4.82, 3.53);
  g.add(signF);
  const signE = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.05), signMat);
  signE.position.set(5.83, 4.82, 0);
  signE.rotation.y = Math.PI / 2;
  g.add(signE);

  // 4 chunky support columns
  for (const [px, pz] of [[-4.2, -2.0], [4.2, -2.0], [-4.2, 2.0], [4.2, 2.0]]) {
    const col = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.25, 0.55), cream));
    col.position.set(px, 2.2, pz);
    g.add(col);
    const colBase = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), orange));
    colBase.position.set(px, 0.44, pz);
    g.add(colBase);
  }

  // Pump island & 2 fuel pumps
  const island = shadow(new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.24, 1.25), mat(0xa8aeb3)));
  island.position.set(0, 0.24, 0);
  g.add(island);

  const pumpTex = new THREE.MeshStandardMaterial({ map: createGasPumpFrontTexture(), roughness: 0.5 });
  for (const px of [-2.0, 2.0]) {
    const pump = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.72, 0.58), [
      cream, cream, orange, mat(0x555c63), pumpTex, pumpTex,
    ]));
    pump.position.set(px, 1.18, 0);
    g.add(pump);
    const hose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), mat(0x282d33));
    hose.position.set(px + 0.5, 1.05, 0.05);
    g.add(hose);
  }

  // Small kiosk booth tucked behind
  const booth = shadow(new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.0, 3.2), cream));
  booth.position.set(-1.6, 1.56, -5.8);
  g.add(booth);
  const boothRoof = shadow(new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 3.6), orange));
  boothRoof.position.set(-1.6, 3.16, -5.8);
  g.add(boothRoof);
  const boothWin = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.45), mat(0x3a5d70, { roughness: 0.22 }));
  boothWin.position.set(-1.6, 1.72, -4.18);
  g.add(boothWin);

  return g;
}

export function createRedSedan() {
  const g = new THREE.Group();
  const bodyRed = mat(0xd84c45, { roughness: 0.42, metalness: 0.16 });
  const darkTrim = mat(0x2c343d, { roughness: 0.78 });
  const glass = mat(0x385469, { roughness: 0.18, metalness: 0.3 });
  const wheelMat = mat(0x25282c, { roughness: 0.9 });
  const rimMat = mat(0xcad1d8, { roughness: 0.4, metalness: 0.35 });

  // Lower chassis
  const chassis = shadow(new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 4.35), bodyRed));
  chassis.position.y = 0.66;
  g.add(chassis);

  // Subtle hood & trunk bevel slabs
  const hood = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.22, 1.35), bodyRed));
  hood.position.set(0, 1.05, 1.32);
  hood.rotation.x = 0.08;
  g.add(hood);

  // Cabin upper body
  const cabin = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.68, 2.25), bodyRed));
  cabin.position.set(0, 1.32, -0.2);
  g.add(cabin);

  // Windows wrap
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 0.12), glass);
  windshield.position.set(0, 1.3, 0.93);
  windshield.rotation.x = -0.32;
  g.add(windshield);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.12), glass);
  rearGlass.position.set(0, 1.3, -1.33);
  rearGlass.rotation.x = 0.32;
  g.add(rearGlass);
  const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 1.8), glass);
  sideGlassL.position.set(-0.88, 1.32, -0.2);
  g.add(sideGlassL);
  const sideGlassR = sideGlassL.clone();
  sideGlassR.position.x = 0.88;
  g.add(sideGlassR);

  // Side mirrors
  const mirL = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.18), bodyRed));
  mirL.position.set(-1.08, 1.12, 0.68);
  const mirR = mirL.clone();
  mirR.position.x = 1.08;
  g.add(mirL, mirR);

  // Bumpers
  const fBumper = shadow(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, 0.28), darkTrim));
  fBumper.position.set(0, 0.44, 2.15);
  const rBumper = fBumper.clone();
  rBumper.position.z = -2.15;
  g.add(fBumper, rBumper);

  // Headlights & Taillights
  const hlMat = mat(0xfff1b8, { emissive: 0xffe48f, emissiveIntensity: 0.45 });
  const tlMat = mat(0xee453d, { emissive: 0xcc2222, emissiveIntensity: 0.35 });
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.12), hlMat);
    hl.position.set(sx, 0.78, 2.16);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.12), tlMat);
    tl.position.set(sx, 0.78, -2.16);
    g.add(hl, tl);
  }

  // Wheels
  const wheels = [];
  for (const [wx, wz] of [[-1.02, 1.32], [1.02, 1.32], [-1.02, -1.32], [1.02, -1.32]]) {
    const wGroup = new THREE.Group();
    const tire = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12), wheelMat));
    tire.rotation.z = Math.PI / 2;
    wGroup.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 8), rimMat);
    rim.rotation.z = Math.PI / 2;
    wGroup.add(rim);
    wGroup.position.set(wx, 0.38, wz);
    g.add(wGroup);
    wheels.push(wGroup);
  }
  g.userData.wheels = wheels;

  return g;
}

export function createStreetLamp() {
  const g = new THREE.Group();
  const iron = mat(0x2d353d, { roughness: 0.65, metalness: 0.4 });
  const base = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.7, 6), iron));
  base.position.y = 0.35;
  g.add(base);
  const pole = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.1, 4.1, 6), iron));
  pole.position.y = 2.6;
  g.add(pole);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.42), iron);
  collar.position.y = 4.6;
  g.add(collar);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.17, 0.48, 6),
    mat(0xfff1c4, { emissive: 0xffe094, emissiveIntensity: 0.35, roughness: 0.25 })
  );
  glass.position.y = 4.88;
  g.add(glass);
  const cap = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 6), iron));
  cap.position.y = 5.22;
  g.add(cap);
  return g;
}

export function createFountain() {
  const g = new THREE.Group();
  const stone = mat(0xb8bcc0, { roughness: 0.92 });
  const stoneDark = mat(0x9ca2a8, { roughness: 0.94 });
  const water = mat(0x49c6e8, { roughness: 0.16, metalness: 0.08, transparent: true, opacity: 0.9 });
  const foamRingMat = mat(0xeaf9ff, { roughness: 0.65, transparent: true, opacity: 0.72 });

  const outer = shadow(new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.48, 0.65, 8), stone));
  outer.position.y = 0.32;
  g.add(outer);

  const rim = shadow(new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.38, 0.12, 8), stoneDark));
  rim.position.y = 0.64;
  g.add(rim);

  const basinWater = new THREE.Mesh(new THREE.CylinderGeometry(2.04, 2.04, 0.12, 8), water);
  basinWater.position.y = 0.61;
  g.add(basinWater);

  // Subtle low-poly splash ring around central pedestal
  const splash = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.88, 8).rotateX(-Math.PI / 2), foamRingMat);
  splash.position.y = 0.68;
  g.add(splash);

  const pedestal = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.58, 1.85, 8), stone));
  pedestal.position.y = 1.3;
  g.add(pedestal);

  const bowl = shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.04, 0.48, 0.36, 8), stone));
  bowl.position.y = 2.02;
  g.add(bowl);

  const topWater = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.1, 8), water);
  topWater.position.y = 2.18;
  g.add(topWater);

  // Bubbling spout droplets (animated in World.update)
  const drops = [];
  const dropMat = mat(0xd6f5ff, { transparent: true, opacity: 0.9 });
  for (let i = 0; i < 6; i++) {
    const d = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), dropMat);
    d.userData.phase = (i / 6) * Math.PI * 2;
    g.add(d);
    drops.push(d);
  }
  g.userData.drops = drops;
  return g;
}

export function createParkBench() {
  const g = new THREE.Group();
  const wood = mat(0x9b6d42, { roughness: 0.92 });
  const iron = mat(0x313840, { roughness: 0.65, metalness: 0.35 });
  const seat = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.55), wood));
  seat.position.y = 0.52;
  const back = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.48, 0.1), wood));
  back.position.set(0, 0.92, -0.24);
  back.rotation.x = -0.18;
  g.add(seat, back);
  for (const lx of [-0.78, 0.78]) {
    const leg = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.52), iron));
    leg.position.set(lx, 0.26, 0);
    g.add(leg);
  }
  return g;
}

export function createPicketFence(length = 4.0) {
  const g = new THREE.Group();
  const wood = mat(0xd8ccb2, { roughness: 0.92 });
  const railTop = shadow(new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.08), wood));
  railTop.position.y = 0.78;
  const railBot = shadow(new THREE.Mesh(new THREE.BoxGeometry(length, 0.1, 0.08), wood));
  railBot.position.y = 0.34;
  g.add(railTop, railBot);

  const count = Math.max(2, Math.floor(length / 0.42));
  for (let i = 0; i <= count; i++) {
    const x = -length / 2 + (i / count) * length;
    const picket = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.98, 0.06), wood));
    picket.position.set(x, 0.52, 0.04);
    g.add(picket);
    const tip = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.18, 4), wood));
    tip.position.set(x, 1.09, 0.04);
    tip.rotation.y = Math.PI / 4;
    g.add(tip);
  }
  return g;
}

export function createChainFence(length = 5.0, height = 1.65) {
  const g = new THREE.Group();
  const iron = mat(0x7c8791, { roughness: 0.6, metalness: 0.45 });
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(length, 0.08, 0.08), iron);
  topBar.position.y = height - 0.04;
  const midBar = new THREE.Mesh(new THREE.BoxGeometry(length, 0.05, 0.05), iron);
  midBar.position.y = height * 0.52;
  g.add(topBar, midBar);
  const posts = Math.max(2, Math.ceil(length / 2.2));
  for (let i = 0; i <= posts; i++) {
    const x = -length / 2 + (i / posts) * length;
    const p = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, height, 6), iron));
    p.position.set(x, height / 2, 0);
    g.add(p);
  }
  // Translucent stylized wire-mesh sheet
  const meshHeight = Math.max(0.2, height - 0.12);
  const meshPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(length, meshHeight),
    mat(0x98a4ad, { transparent: true, opacity: 0.25, side: THREE.DoubleSide })
  );
  meshPlane.position.y = meshHeight / 2 + 0.04;
  g.add(meshPlane);
  return g;
}

export function createMailbox() {
  const g = new THREE.Group();
  const post = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.12), mat(0x9b744d)));
  post.position.y = 0.52;
  const box = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.55), mat(0xdfe4e8)));
  box.position.y = 1.12;
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.08), mat(0xdc4a43));
  flag.position.set(0.19, 1.24, 0.08);
  g.add(post, box, flag);
  return g;
}

export function createStopSign() {
  const g = new THREE.Group();
  const pole = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 6), mat(0x7c858e)));
  pole.position.y = 1.35;
  g.add(pole);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.88, 0.88),
    new THREE.MeshStandardMaterial({
      map: createStopSignTexture(),
      transparent: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.5,
    })
  );
  face.position.y = 2.68;
  face.castShadow = true;
  g.add(face);
  return g;
}

export function createParkSign() {
  const g = new THREE.Group();
  const wood = mat(0x6e4f36);
  for (const px of [-0.65, 0.65]) {
    const p = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.14), wood));
    p.position.set(px, 0.72, 0);
    g.add(p);
  }
  const board = shadow(new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.75, 0.12),
    new THREE.MeshStandardMaterial({ map: createParkSignTexture(), roughness: 0.7 })
  ));
  board.position.y = 1.28;
  g.add(board);
  return g;
}

export function createBeachSign() {
  const g = new THREE.Group();
  const wood = mat(0x886445);
  for (const px of [-0.72, 0.72]) {
    const p = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.75, 0.14), wood));
    p.position.set(px, 0.88, 0);
    g.add(p);
  }
  const board = shadow(new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.78, 0.12),
    new THREE.MeshStandardMaterial({ map: createBeachSignTexture(), roughness: 0.6 })
  ));
  board.position.y = 1.56;
  g.add(board);
  return g;
}

export function createBeachUmbrella(colorA = 0xe05d4e, colorB = 0xf5ecd9) {
  const g = new THREE.Group();
  const pole = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.5, 6), mat(0xd8c8a8)));
  pole.position.y = 1.2;
  g.add(pole);
  const segs = 8;
  const canopy = new THREE.Group();
  canopy.position.y = 2.4;
  for (let i = 0; i < segs; i++) {
    const geo = new THREE.ConeGeometry(1.7, 0.68, segs, 1, true, (i / segs) * Math.PI * 2, (Math.PI * 2) / segs);
    const wedge = shadow(new THREE.Mesh(geo, mat(i % 2 === 0 ? colorA : colorB, { side: THREE.DoubleSide })));
    canopy.add(wedge);
  }
  canopy.rotation.z = 0.08;
  g.add(canopy);
  return g;
}

export function createCloudCluster(seed = 1) {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 0);
  // Subtle two-tone cloud grading: cool sunlit underside to crisp bright top
  const cTop = new THREE.Color(0xfdfeff);
  const cBot = new THREE.Color(0xdcf0ff);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < -0.25) pos.setY(i, -0.32); // clean flat low-poly cloud underside
    const t = Math.max(0, Math.min(1, (pos.getY(i) + 0.35) / 1.35));
    tmp.copy(cBot).lerp(cTop, t);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const cloudMat = mat(0xffffff, {
    roughness: 1.0,
    metalness: 0.0,
    flatShading: true,
    emissive: 0xdff0ff,
    emissiveIntensity: 0.2,
    vertexColors: true,
  });

  const count = 4 + Math.floor(hash(seed) * 2);
  for (let i = 0; i < count; i++) {
    const r = 2.0 + hash(seed + i * 3) * 1.9;
    const puff = new THREE.Mesh(geo, cloudMat);
    puff.scale.set(r * 1.5, r * 0.72, r * 1.05);
    puff.position.set((i - count / 2) * 3.1, hash(seed + i * 7) * 0.8, (hash(seed + i * 11) - 0.5) * 1.2);
    g.add(puff);
  }
  return g;
}

export function createHiddenStar() {
  const g = new THREE.Group();
  const star = shadow(new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    mat(0xf7c948, { emissive: 0xe6a11e, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.4 })
  ));
  star.position.y = 0.9;
  g.add(star);
  g.userData.mesh = star;
  return g;
}

export function createTealVan() {
  const g = new THREE.Group();
  const box = (w, h, d, color, x, y, z) => {
    const m = shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)));
    m.position.set(x, y, z);
    g.add(m);
  };
  box(2.1, 0.75, 4.4, 0x2fa39a, 0, 0.72, 0);
  box(2.0, 0.95, 3.2, 0xf1ead2, 0, 1.55, -0.5);
  box(1.8, 0.55, 0.08, 0x385469, 0, 1.6, 1.12);
  for (const sx of [-1.01, 1.01]) box(0.05, 0.5, 2.4, 0x385469, sx, 1.65, -0.3);
  for (const sx of [-0.7, 0.7]) box(0.36, 0.2, 0.06, 0xffefb0, sx, 0.82, 2.22);
  const tire = new THREE.CylinderGeometry(0.38, 0.38, 0.32, 12).rotateZ(Math.PI / 2);
  g.userData.wheels = [];
  for (const sx of [-0.98, 0.98]) for (const sz of [-1.45, 1.45]) {
    const w = new THREE.Group();
    w.add(shadow(new THREE.Mesh(tire, mat(0x25282c))));
    w.position.set(sx, 0.38, sz);
    g.add(w);
    g.userData.wheels.push(w);
  }
  return g;
}
