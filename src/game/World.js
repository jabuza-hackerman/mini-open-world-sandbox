// Harborview Town — Complete interconnected low-poly 2.5D open-world builder + collisions + worldData.
import { contactShadow } from './contactShadow.js';
import * as THREE from 'three';
import {
  mat,
  createTree,
  createPalmTree,
  createGrassTuft,
  createFlowerPatch,
  createBush,
  createRockCluster,
  createSteppedHill,
  createMiniMart,
  createHouse,
  createCommercialBuilding,
  createGasStation,
  createStreetLamp,
  createFountain,
  createParkBench,
  createPicketFence,
  createChainFence,
  createMailbox,
  createStopSign,
  createParkSign,
  createBeachSign,
  createBeachUmbrella,
  createCloudCluster,
  createHiddenStar,
} from './worldProps.js';

export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = []; // { minX, maxX, minZ, maxZ, maxY, label }
    this.animatedClouds = [];
    this.fountainDrops = [];
    this.stars = [];
    this.interactiveObjects = {};
    this.oceanFoam = null;
    this.oceanFoamOuter = null;
    this.oceanPlane = null;
    this.oceanBaseCoords = null;
    this.dynamicColliders = []; // moving circles { x, y, z, r, height }, used by the player only
    this.ceilings = []; // roof undersides: footprint, height y at centre x, slope per metre of x
    this.elevatedSurfaces = []; // { minX, maxX, minZ, maxZ, height } or circular { cx, cz, r, height }

    // Single source of truth for Minimap & Full Map rendering
    this.bounds = { minX: -48, maxX: 48, minZ: -64, maxZ: 70 };
    this.mapData = {
      bounds: { minX: -48, maxX: 48, minZ: -64, maxZ: 70 },
      roads: [],
      buildings: [],
      waterRects: [],
      sandRects: [],
      parkRects: [],
      pierRects: [],
      trees: [],
      pois: [],
      carPos: { x: -10.9, z: 3.8 },
      npcPos: { x: 9.0, z: -3.2 },
    };

    this._buildTerrainAndWater();
    this._buildRoadsAndSidewalks();
    this._buildMiniMartDistrict();
    this._buildHeroHouseAndResidential();
    this._buildOakPark();
    this._buildCommercialAndGasStation();
    this._buildBeachAndBoardwalk();
    this._buildSouthernExtension();
    this._buildPerimeterScenery();
    this._buildClouds();
    this._buildHiddenSpots();
    this._buildContactShadows();
  }

  addBoxCollider(x, z, w, d, maxY = 10, label = '', opts = {}) {
    this.colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      maxY,
      label,
      occludesCamera: Boolean(opts.occludesCamera),
      stepUp: typeof opts.stepUp === 'number' ? opts.stepUp : null,
    });
  }

  addSurface(minX, maxX, minZ, maxZ, height) {
    this.elevatedSurfaces.push({ minX, maxX, minZ, maxZ, height });
  }

  addCircleSurface(cx, cz, r, height) {
    this.elevatedSurfaces.push({ cx, cz, r, height });
  }

  addCeiling(cx, cz, w, d, y, slope = 0) {
    this.ceilings.push({ cx, cz, hw: w / 2, hd: d / 2, y, slope });
  }

  // Lowest roof underside over a circle of radius r
  getCeilingHeight(x, z, r) {
    let h = Infinity;
    for (const c of this.ceilings) {
      const dx = Math.max(-c.hw, Math.min(c.hw, x - c.cx));
      const dz = Math.max(-c.hd, Math.min(c.hd, z - c.cz));
      if (Math.hypot(x - c.cx - dx, z - c.cz - dz) >= r) continue;
      const low = Math.max(-c.hw, Math.min(c.hw, x - c.cx - Math.sign(c.slope) * r));
      h = Math.min(h, c.y + c.slope * low);
    }
    return h;
  }

  _addHousePorchAndStep(x, z, ry, width, depth, label) {
    // Matches the tilted porch roof mesh in createHouse (2.4 x 0.22, rotation.z 0.16)
    const roof = -width / 2 - 1.05;
    this.addCeiling(x + roof * Math.cos(ry), z - roof * Math.sin(ry), 2.37, depth - 0.2, 2.94, 0.161 * Math.cos(ry));
    const cos = Math.cos(ry);
    const sin = Math.sin(ry);
    const rotXZ = (lx, lz) => ({
      wx: x + lx * cos + lz * sin,
      wz: z - lx * sin + lz * cos,
    });
    const isRot90 = Math.abs(sin) > 0.5;
    const porchW = 2.0;
    const porchD = depth - 0.6;
    const porch = rotXZ(-width / 2 - porchW / 2, 0);
    const pw = isRot90 ? porchD : porchW;
    const pd = isRot90 ? porchW : porchD;
    // Deck mesh: height 0.36 centered at y=0.36 -> top = 0.54. Step-up allows walking onto porch from the 0.20 step.
    this.addBoxCollider(porch.wx, porch.wz, pw, pd, 0.54, `${label} Porch`, { stepUp: 0.36 });

    const stepW = 0.7;
    const stepD = 1.8;
    const step = rotXZ(-width / 2 - porchW - 0.3, 0);
    const sw = isRot90 ? stepD : stepW;
    const sd = isRot90 ? stepW : stepD;
    // Step mesh: height 0.20 centered at y=0.10 -> top = 0.20.
    this.addSurface(step.wx - sw / 2, step.wx + sw / 2, step.wz - sd / 2, step.wz + sd / 2, 0.20);
  }

  // Ground occlusion around buildings, trees and posts, sized from their colliders
  _buildContactShadows() {
    for (const c of this.colliders) {
      const solid = c.occludesCamera;
      if (!solid && !/Tree|Streetlamp|Fountain|Bench|Pillar|Vending|Kiosk|Mailbox|Stop Sign/.test(c.label)) continue;
      const x = (c.minX + c.maxX) / 2;
      const z = (c.minZ + c.maxZ) / 2;
      const grow = solid ? 1.5 : 0.9;
      const m = contactShadow(c.maxX - c.minX + grow, c.maxZ - c.minZ + grow, solid ? 0.45 : 0.32);
      // Sample just outside the footprint so the decal sits on the surrounding surface
      m.position.set(x, this.getGroundHeight(c.minX - 0.2, z) + 0.025, z);
      this.scene.add(m);
    }
  }

  _buildFoamRibbon(width, segs, depth, amp, phaseOffset, opacity) {
    const geo = new THREE.PlaneGeometry(width, depth, segs, 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const wave = Math.sin(vx * 0.21 + phaseOffset) * amp + Math.cos(vx * 0.47 - phaseOffset) * (amp * 0.45);
      pos.setZ(i, vz + wave);
    }
    geo.computeVertexNormals();
    const foamMat = mat(0xeffaff, {
      transparent: true,
      opacity,
      roughness: 0.55,
      flatShading: true,
      unique: true,
    });
    const mesh = new THREE.Mesh(geo, foamMat);
    mesh.receiveShadow = false;
    return mesh;
  }

  _buildTerrainAndWater() {
    // Main lush stylized low-poly grass base with subtle flat-shaded vertex tonal facets
    const grassGeo = new THREE.PlaneGeometry(164, 132, 30, 24);
    grassGeo.rotateX(-Math.PI / 2);
    const gPos = grassGeo.attributes.position;
    const gColors = new Float32Array(gPos.count * 3);
    const cMeadowA = new THREE.Color(0x6ea94d);
    const cMeadowB = new THREE.Color(0x7fb957);
    const cMeadowC = new THREE.Color(0x8ac35f);
    const gTmp = new THREE.Color();
    for (let i = 0; i < gPos.count; i++) {
      const vx = gPos.getX(i);
      const vz = gPos.getZ(i);
      const wave = Math.sin(vx * 0.11 + vz * 0.08) * 0.5 + 0.5;
      const hashTone = Math.abs(Math.sin(vx * 12.9898 + vz * 78.233)) % 1;
      const t = Math.max(0, Math.min(1, wave * 0.65 + hashTone * 0.35));
      if (t < 0.5) gTmp.copy(cMeadowA).lerp(cMeadowB, t * 2);
      else gTmp.copy(cMeadowB).lerp(cMeadowC, (t - 0.5) * 2);
      gColors[i * 3] = gTmp.r;
      gColors[i * 3 + 1] = gTmp.g;
      gColors[i * 3 + 2] = gTmp.b;
    }
    grassGeo.setAttribute('color', new THREE.BufferAttribute(gColors, 3));
    const grass = new THREE.Mesh(
      grassGeo,
      mat(0xffffff, { roughness: 0.94, flatShading: true, vertexColors: true })
    );
    grass.position.set(0, 0, 12);
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Subtle tonal low-poly lawn pads (exact same footprint & top height y=0.02)
    const addLawnPatch = (x, z, w, d, colA, colB) => {
      const geo = new THREE.BoxGeometry(w, 0.04, d, 6, 1, 4);
      const lp = geo.attributes.position;
      const lc = new Float32Array(lp.count * 3);
      const ca = new THREE.Color(colA);
      const cb = new THREE.Color(colB);
      const lt = new THREE.Color();
      for (let i = 0; i < lp.count; i++) {
        const vx = lp.getX(i);
        const vz = lp.getZ(i);
        const mix = (Math.sin((vx + x) * 0.35) * Math.cos((vz + z) * 0.35) + 1) * 0.5;
        lt.copy(ca).lerp(cb, mix);
        lc[i * 3] = lt.r;
        lc[i * 3 + 1] = lt.g;
        lc[i * 3 + 2] = lt.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(lc, 3));
      const m = new THREE.Mesh(geo, mat(0xffffff, { roughness: 0.94, flatShading: true, vertexColors: true }));
      m.position.set(x, 0.0, z);
      m.receiveShadow = true;
      this.scene.add(m);
      this.addSurface(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.02);
    };
    addLawnPatch(20.5, -4.0, 24.5, 13.0, 0x64a34a, 0x76b454); // Oak park richer emerald
    addLawnPatch(19.5, 8.2, 23.5, 13.5, 0x7bb756, 0x8bc561);  // Hero house sunlit lawn
    addLawnPatch(-20.0, 4.0, 24.0, 22.0, 0x6da74d, 0x7db758); // Mini Mart yard

    // Stylized faceted ocean: pack rows tighter near shore for crisp coastal wave triangles
    const segX = 24;
    const segZ = 16;
    const oceanGeo = new THREE.PlaneGeometry(280, 175, segX, segZ);
    oceanGeo.rotateX(-Math.PI / 2);
    const oPos = oceanGeo.attributes.position;
    const oColors = new Float32Array(oPos.count * 3);
    const cShallow = new THREE.Color(0x5ed4e8);
    const cMid = new THREE.Color(0x3cb1da);
    const cDeep = new THREE.Color(0x2a86c2);
    const oTmp = new THREE.Color();

    this.oceanBaseCoords = new Float32Array(oPos.count * 3);
    for (let i = 0; i < oPos.count; i++) {
      const vx = oPos.getX(i);
      const origZ = oPos.getZ(i); // -87.5 (north horizon) to +87.5 (south shore)
      const u = (origZ + 87.5) / 175; // 0 = horizon, 1 = shore
      const packedZ = 87.5 - 175 * Math.pow(1 - u, 2.25);
      const shoreDist = 87.5 - packedZ; // 0 at shore (-50.5), 175 at horizon

      // Subtle low-poly coastal wave swell (gentler near shoreline edge)
      const amp = 0.02 + Math.min(1, shoreDist / 38) * 0.065;
      const vy = Math.sin(vx * 0.14 + packedZ * 0.22) * amp + Math.cos(vx * 0.23 - packedZ * 0.19) * (amp * 0.5);
      oPos.setXYZ(i, vx, vy, packedZ);
      this.oceanBaseCoords[i * 3] = vx;
      this.oceanBaseCoords[i * 3 + 1] = vy;
      this.oceanBaseCoords[i * 3 + 2] = packedZ;

      const depthT = Math.max(0, Math.min(1, shoreDist / 72));
      if (depthT < 0.3) oTmp.copy(cShallow).lerp(cMid, depthT / 0.3);
      else oTmp.copy(cMid).lerp(cDeep, (depthT - 0.3) / 0.7);
      oColors[i * 3] = oTmp.r;
      oColors[i * 3 + 1] = oTmp.g;
      oColors[i * 3 + 2] = oTmp.b;
    }
    oceanGeo.setAttribute('color', new THREE.BufferAttribute(oColors, 3));
    oceanGeo.computeVertexNormals();
    const ocean = new THREE.Mesh(
      oceanGeo,
      mat(0xffffff, { roughness: 0.22, metalness: 0.08, flatShading: true, vertexColors: true, unique: true })
    );
    ocean.position.set(0, -0.26, -138);
    ocean.receiveShadow = true;
    this.scene.add(ocean);
    this.oceanPlane = ocean;

    // Two-band stylized low-poly scalloped shoreline foam ribbons
    const foamInner = this._buildFoamRibbon(190, 48, 1.55, 0.42, 0.2, 0.78);
    foamInner.position.set(0, -0.195, -52.8);
    this.scene.add(foamInner);
    this.oceanFoam = foamInner;

    const foamOuter = this._buildFoamRibbon(190, 44, 1.1, 0.58, 2.1, 0.46);
    foamOuter.position.set(0, -0.205, -56.4);
    this.scene.add(foamOuter);
    this.oceanFoamOuter = foamOuter;

    // Sandy coastal beach sloping cleanly toward water (exact same height formula as getGroundHeight)
    const sandGeo = new THREE.PlaneGeometry(150, 16.5, 28, 8);
    sandGeo.rotateX(-Math.PI / 2);
    const pos = sandGeo.attributes.position;
    const sColors = new Float32Array(pos.count * 3);
    const cWetSand = new THREE.Color(0xcfb17b);
    const cWarmSand = new THREE.Color(0xedd59d);
    const cDrySand = new THREE.Color(0xf4e1af);
    const sTmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const z = pos.getZ(i); // -8.25 (north water) to +8.25 (south boardwalk)
      const t = (z + 8.25) / 16.5;
      const y = -0.34 + t * 0.42;
      pos.setY(i, y);

      const jitter = Math.sin(vx * 0.42 + z * 0.73) * 0.04;
      const ct = Math.max(0, Math.min(1, t + jitter));
      if (ct < 0.34) sTmp.copy(cWetSand).lerp(cWarmSand, ct / 0.34);
      else sTmp.copy(cWarmSand).lerp(cDrySand, (ct - 0.34) / 0.66);
      sColors[i * 3] = sTmp.r;
      sColors[i * 3 + 1] = sTmp.g;
      sColors[i * 3 + 2] = sTmp.b;
    }
    sandGeo.setAttribute('color', new THREE.BufferAttribute(sColors, 3));
    sandGeo.computeVertexNormals();
    const sand = new THREE.Mesh(
      sandGeo,
      mat(0xffffff, { roughness: 0.94, flatShading: true, vertexColors: true })
    );
    sand.position.set(0, 0, -48.5);
    sand.receiveShadow = true;
    this.scene.add(sand);

    this.mapData.waterRects.push({ x: -75, z: -130, w: 150, d: 78.5 });
    this.mapData.sandRects.push({ x: -55, z: -52, w: 110, d: 11.5 });
    this.mapData.parkRects.push({ x: 7.4, z: -10.0, w: 25.6, d: 12.0 });
  }

  _buildRoadsAndSidewalks() {
    const asphalt = mat(0x52565d, { roughness: 0.94 });
    const yellowLine = mat(0xedc64c, { roughness: 0.85 });
    const whiteLine = mat(0xebeef2, { roughness: 0.85 });
    const sidewalkMat = mat(0xd1d4d8, { roughness: 0.9 });
    const curbMat = mat(0xaeb3b8, { roughness: 0.92 });

    const addRoad = (x, z, w, d, y = 0.024) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), asphalt);
      r.position.set(x, y, z);
      r.receiveShadow = true;
      this.scene.add(r);
      this.mapData.roads.push({ x: x - w / 2, z: z - d / 2, w, d });
      this.addSurface(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + 0.02);
    };

    const addSidewalk = (x, z, w, d) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.18, d + 0.14), curbMat);
      curb.position.set(x, 0.08, z);
      curb.receiveShadow = true;
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), sidewalkMat);
      top.position.set(x, 0.16, z);
      top.receiveShadow = true;
      this.scene.add(curb, top);
      // Curb top sits at y=0.17 (0.07 wider each side), sidewalk slab top sits at y=0.19.
      this.addSurface(x - w / 2 - 0.07, x + w / 2 + 0.07, z - d / 2 - 0.07, z + d / 2 + 0.07, 0.17);
      this.addSurface(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.19);
    };

    const addDashLineNS = (x, zStart, zEnd, step = 3.2) => {
      for (let z = zStart; z < zEnd; z += step) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 1.75), yellowLine);
        dash.position.set(x, 0.048, z);
        dash.receiveShadow = true;
        this.scene.add(dash);
      }
    };

    const addDashLineEW = (z, xStart, xEnd, step = 3.2) => {
      for (let x = xStart; x < xEnd; x += step) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.02, 0.24), yellowLine);
        dash.position.set(x, 0.048, z);
        dash.receiveShadow = true;
        this.scene.add(dash);
      }
    };

    const addCrosswalkNS = (cx, cz, width = 9.0, depth = 2.6) => {
      const stripes = 6;
      const step = width / stripes;
      for (let i = 0; i < stripes; i++) {
        const sx = cx - width / 2 + step * (i + 0.5);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(step * 0.56, 0.02, depth), whiteLine);
        bar.position.set(sx, 0.05, cz);
        bar.receiveShadow = true;
        this.scene.add(bar);
      }
    };

    const addCrosswalkEW = (cx, cz, depth = 7.4, width = 2.4) => {
      const stripes = 5;
      const step = depth / stripes;
      for (let i = 0; i < stripes; i++) {
        const sz = cz - depth / 2 + step * (i + 0.5);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(width, 0.02, step * 0.56), whiteLine);
        bar.position.set(cx, 0.05, sz);
        bar.receiveShadow = true;
        this.scene.add(bar);
      }
    };

    // Main North-South Avenue (hero street looking straight toward ocean!)
    addRoad(0, 3.0, 10.0, 82.0, 0.022);
    // South Crossroad (foreground intersection directly in front of camera)
    addRoad(0, 19.5, 81.0, 8.0, 0.025);
    // North Crossroad (leading past gas station & park)
    addRoad(0, -13.8, 81.0, 7.6, 0.025);
    // West & East Loop Roads framing the compact town
    addRoad(-36.8, 3.0, 7.4, 78.0, 0.023);
    addRoad(36.8, 3.0, 7.4, 78.0, 0.023);
    // South Connector Road
    addRoad(0, 41.0, 81.0, 6.2, 0.023);

    // Yellow dashed lane centerlines
    addDashLineNS(0, -35.0, -19.5);
    addDashLineNS(0, -7.8, 12.2);
    addDashLineNS(0, 26.2, 37.5);
    addDashLineEW(19.5, -31.0, -7.8);
    addDashLineEW(19.5, 7.8, 31.0);
    addDashLineEW(-13.8, -31.0, -7.8);
    addDashLineEW(-13.8, 7.8, 31.0);

    // Crisp zebra crosswalks at South & North intersections (foreground match!)
    addCrosswalkNS(0, 13.8, 9.2, 2.7);
    addCrosswalkNS(0, 24.9, 9.2, 2.4);
    addCrosswalkEW(-6.2, 19.5, 6.8, 2.2);
    addCrosswalkEW(6.2, 19.5, 6.8, 2.2);

    addCrosswalkNS(0, -8.5, 9.2, 2.4);
    addCrosswalkNS(0, -19.1, 9.2, 2.4);
    addCrosswalkEW(-6.2, -13.8, 6.4, 2.1);
    addCrosswalkEW(6.2, -13.8, 6.4, 2.1);

    // Elevated sidewalks lining the hero avenue & central blocks
    // West foreground block (Mini Mart sidewalk)
    addSidewalk(-6.2, 2.8, 2.4, 25.4);
    addSidewalk(-20.2, 14.3, 25.6, 2.4);
    addSidewalk(-20.2, -8.8, 25.6, 2.4);
    // East foreground block (Hero House & Oak Park sidewalk)
    addSidewalk(6.2, 2.8, 2.4, 25.4);
    addSidewalk(20.2, 14.3, 25.6, 2.4);
    addSidewalk(20.2, -8.8, 25.6, 2.4);
    // North-west block (Gas station sidewalk)
    addSidewalk(-6.2, -27.5, 2.4, 19.5);
    addSidewalk(-20.2, -18.8, 25.6, 2.4);
    // North-east block (Coastal cottages sidewalk)
    addSidewalk(6.2, -27.5, 2.4, 19.5);
    addSidewalk(20.2, -18.8, 25.6, 2.4);
    // South blocks
    addSidewalk(-6.2, 31.0, 2.4, 14.0);
    addSidewalk(6.2, 31.0, 2.4, 14.0);

    // Streetlamps framing Main Ave (matching reference depth!)
    const lampPositions = [
      [-6.5, 11.8], [6.5, 11.8],
      [-6.5, -6.5], [6.5, -5.2],
      [6.5, 2.8], [-6.5, -22.5],
      [6.5, -22.5], [-6.5, 28.0],
      [6.5, 28.0], [10.6, -5.8], [24.2, -6.2],
    ];
    for (const [lx, lz] of lampPositions) {
      const lamp = createStreetLamp();
      lamp.position.set(lx, 0.16, lz);
      this.scene.add(lamp);
      this.addBoxCollider(lx, lz, 0.45, 0.45, 5.0, 'Streetlamp');
    }

    // Stop signs at key corners
    const stopNW = createStopSign();
    stopNW.position.set(-6.8, 0.16, -18.4);
    this.scene.add(stopNW);
    this.addBoxCollider(-6.8, -18.4, 0.35, 0.35, 3.0, 'Stop Sign');

    const stopSE = createStopSign();
    stopSE.position.set(6.8, 0.16, 13.8);
    stopSE.rotation.y = Math.PI;
    this.scene.add(stopSE);
    this.addBoxCollider(6.8, 13.8, 0.35, 0.35, 3.0, 'Stop Sign');
  }

  _buildMiniMartDistrict() {
    // Mini Mart paved parking lot in front of storefront (+X side facing Main Ave)
    const lot = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.06, 12.2), mat(0x63676e, { roughness: 0.94 }));
    lot.position.set(-11.0, 0.04, 3.8);
    lot.receiveShadow = true;
    this.scene.add(lot);
    this.addSurface(-14.6, -7.4, -2.3, 9.9, 0.07);

    // Parking stall painted stripes & bumpers
    const stripeMat = mat(0xe6eaee);
    for (const sz of [0.2, 3.6, 7.0]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.02, 0.16), stripeMat);
      line.position.set(-10.8, 0.075, sz);
      line.receiveShadow = true;
      this.scene.add(line);
    }
    for (const sz of [1.9, 5.3]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 1.9), mat(0xc4c8cc));
      bumper.position.set(-13.2, 0.12, sz);
      bumper.castShadow = true;
      bumper.receiveShadow = true;
      this.scene.add(bumper);
      this.addSurface(-13.34, -13.06, sz - 0.95, sz + 0.95, 0.20);
    }

    // Hero Mini Mart Building (matching reference left side!)
    const miniMart = createMiniMart();
    this.interactiveObjects.minimart = miniMart;
    miniMart.position.set(-18.6, 0.04, 3.8);
    this.scene.add(miniMart);
    this.addBoxCollider(-18.6, 3.8, 8.2, 11.2, 4.5, 'Mini Mart', { occludesCamera: true });
    this.addCeiling(-18.6, 3.8, 8.6, 11.6, 2.74); // wrap-around awning
    this.addCeiling(-14.1, 3.8, 1.3, 9.2, 2.7); // front porch canopy
    this.addCeiling(-13.48, 3.8, 0.15, 9.25, 2.64); // canopy trim
    // Vending machines collider pocket
    this.addBoxCollider(-14.18, 8.2, 1.1, 2.3, 2.2, 'Vending Machines');
    this.mapData.buildings.push({ x: -22.7, z: -1.8, w: 8.2, d: 11.2, color: '#e6dbc0', label: 'MINI MART' });
    this.mapData.pois.push({ x: -14.2, z: 4.1, name: 'Mini Mart' });

    // Chain-link fence behind Mini Mart edge (1.24m tall, world top 1.28m — solid when walking, cleanly jumpable!)
    const fenceBack = createChainFence(12.2, 1.24);
    fenceBack.position.set(-14.0, 0.04, -3.2);
    this.scene.add(fenceBack);
    this.addBoxCollider(-14.0, -3.2, 12.2, 0.3, 1.28, 'Mini Mart Fence');

    // Grass tufts, low-poly shrubs & greenery framing Mini Mart sidewalk
    const greenTreeLeft = createTree('green', 1.12, 3);
    greenTreeLeft.position.set(-23.2, 0, 11.2);
    this.scene.add(greenTreeLeft);
    this.addBoxCollider(-23.2, 11.2, 0.8, 0.8, 4, 'Tree');
    this.mapData.trees.push({ x: -23.2, z: 11.2, c: '#62a64b', r: 1.5 });

    const goldTreeLeft = createTree('gold', 0.96, 11);
    goldTreeLeft.position.set(-13.2, 0, -5.2);
    this.scene.add(goldTreeLeft);
    this.addBoxCollider(-13.2, -5.2, 0.7, 0.7, 4, 'Tree');
    this.mapData.trees.push({ x: -13.2, z: -5.2, c: '#e5b83b', r: 1.4 });

    for (const [gx, gz, s] of [[-8.6, 10.6, 2], [-12.2, 11.8, 4], [-18.5, 11.5, 6], [-9.2, -3.8, 8], [-22.4, -4.5, 10]]) {
      const tuft = createGrassTuft(s);
      tuft.position.set(gx, 0.02, gz);
      this.scene.add(tuft);
    }

    const mmBush = createBush(0x559642, 62);
    mmBush.position.set(-21.6, 0.02, 11.9);
    mmBush.scale.setScalar(0.95);
    this.scene.add(mmBush);

    // Layered Mid-Rise Commercial Buildings behind Mini Mart (matching reference skyline!)
    const tanTower = createCommercialBuilding({
      width: 8.6, depth: 7.4, height: 10.6,
      wallColor: 0xd5be96, trimColor: 0xb19b78, windowColor: 0x453b34,
      floors: 3, cols: 3, fireEscape: true,
    });
    tanTower.position.set(-27.8, 0, -2.5);
    this.scene.add(tanTower);
    this.addBoxCollider(-27.8, -2.5, 9.0, 7.6, 11, 'Harbor Apartments', { occludesCamera: true });
    this.mapData.buildings.push({ x: -32.3, z: -6.3, w: 9.0, d: 7.6, color: '#d5be96' });

    const terraShop = createCommercialBuilding({
      width: 7.4, depth: 7.8, height: 8.2,
      wallColor: 0xc26e58, trimColor: 0x9b5340, windowColor: 0x3b444f,
      floors: 2, cols: 2, awningColor: 0x38979f,
    });
    terraShop.position.set(-27.6, 0, 7.6);
    this.scene.add(terraShop);
    this.addBoxCollider(-27.6, 7.6, 7.6, 8.0, 9, 'Terracotta Shop', { occludesCamera: true });
    this.mapData.buildings.push({ x: -31.4, z: 3.6, w: 7.6, d: 8.0, color: '#c26e58' });

    // Palms peeking behind commercial roofs
    const palm1 = createPalmTree(1.08, 42);
    palm1.position.set(-23.2, 0, -6.2);
    this.scene.add(palm1);
    const palm2 = createPalmTree(0.95, 55);
    palm2.position.set(-31.8, 0, 12.2);
    this.scene.add(palm2);
  }

  _buildHeroHouseAndResidential() {
    // Hero Suburban House (right foreground — matching sage-green roof & cream siding!)
    const heroHouse = createHouse({
      wallColor: 0xede3c4, roofColor: 0x4c7f5a, doorColor: 0x466d85,
      width: 8.4, depth: 7.4, height: 3.8,
    });
    heroHouse.position.set(16.6, 0, 7.4);
    this.scene.add(heroHouse);
    this.addBoxCollider(16.6, 7.4, 8.6, 7.6, 7, 'Sage Cottage', { occludesCamera: true });
    this._addHousePorchAndStep(16.6, 7.4, 0, 8.4, 7.4, 'Sage Cottage');
    this.mapData.buildings.push({ x: 12.3, z: 3.6, w: 8.6, d: 7.6, color: '#4c7f5a', label: 'HOME' });

    // Picket fence framing the hero yard (open front gate aligned with porch steps!)
    const fenceNorth = createPicketFence(4.2);
    fenceNorth.position.set(8.2, 0.04, 4.1);
    fenceNorth.rotation.y = Math.PI / 2;
    this.scene.add(fenceNorth);
    this.addBoxCollider(8.2, 4.1, 0.3, 4.2, 1.22, 'Fence');

    const fenceSouth = createPicketFence(4.2);
    fenceSouth.position.set(8.2, 0.04, 10.6);
    fenceSouth.rotation.y = Math.PI / 2;
    this.scene.add(fenceSouth);
    this.addBoxCollider(8.2, 10.6, 0.3, 4.2, 1.22, 'Fence');

    const fenceFrontS = createPicketFence(13.8);
    fenceFrontS.position.set(15.2, 0.04, 12.7);
    this.scene.add(fenceFrontS);
    this.addBoxCollider(15.2, 12.7, 13.8, 0.3, 1.22, 'Fence');

    // Stone walkway stepping up to porch (top = 0.08)
    for (let i = 0; i < 3; i++) {
      const sx = 8.4 + i * 1.15;
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 1.15), mat(0xc7c3b8));
      stone.position.set(sx, 0.05, 7.4);
      stone.receiveShadow = true;
      this.scene.add(stone);
      this.addSurface(sx - 0.45, sx + 0.45, 7.4 - 0.575, 7.4 + 0.575, 0.08);
    }

    // Mailbox at gate edge
    const mb = createMailbox();
    mb.position.set(8.15, 0.16, 11.7);
    this.scene.add(mb);
    this.addBoxCollider(8.15, 11.7, 0.45, 0.65, 1.5, 'Mailbox');

    // Yard flowers, tufts & bushes
    const yardFlowers = [
      [10.2, 4.4, 0xf28b82], [10.4, 10.4, 0xf7d05e], [13.5, 11.8, 0xc792ea],
    ];
    for (const [fx, fz, col] of yardFlowers) {
      const fp = createFlowerPatch(col, fx + fz);
      fp.position.set(fx, 0.02, fz);
      this.scene.add(fp);
    }
    const bushA = createBush(0x5b9641, 14, { accentColor: 0xf4a4b8 });
    bushA.position.set(12.2, 0.02, 3.0);
    this.scene.add(bushA);
    const bushB = createBush(0x558e3d, 28);
    bushB.position.set(22.4, 0.02, 11.5);
    bushB.scale.setScalar(1.08);
    this.scene.add(bushB);
    for (const [gx, gz, s] of [[9.8, 11.4, 17], [15.4, 11.6, 21], [23.8, 4.0, 25]]) {
      const tuft = createGrassTuft(s);
      tuft.position.set(gx, 0.02, gz);
      this.scene.add(tuft);
    }

    // Additional Residential Neighborhood Houses (South-East & South-West & North-East)
    const addTownHouse = (x, z, ry, opts, label = '') => {
      const h = createHouse(opts);
      h.position.set(x, 0, z);
      h.rotation.y = ry;
      this.scene.add(h);
      const isRot = Math.abs(Math.sin(ry)) > 0.5;
      const bw = isRot ? opts.depth + 0.4 : opts.width + 0.4;
      const bd = isRot ? opts.width + 0.4 : opts.depth + 0.4;
      this.addBoxCollider(x, z, bw, bd, 7, label, { occludesCamera: true });
      this._addHousePorchAndStep(x, z, ry, opts.width, opts.depth, label);
      this.mapData.buildings.push({
        x: x - bw / 2,
        z: z - bd / 2,
        w: bw,
        d: bd,
        color: `#${opts.roofColor.toString(16).padStart(6, '0')}`,
      });
    };

    // North-East coastal cottages overlooking the boardwalk
    addTownHouse(15.2, -26.5, 0, { wallColor: 0xdbe8f0, roofColor: 0x5c7c99, doorColor: 0xd8764f, width: 7.8, depth: 6.8, height: 3.6 }, 'Blue Cottage');
    addTownHouse(27.0, -26.5, Math.PI, { wallColor: 0xf0e4ce, roofColor: 0xbc644b, doorColor: 0x3b7c7f, width: 7.4, depth: 6.6, height: 3.5 }, 'Coral Cottage');

    // South-East residential homes
    addTownHouse(16.2, 31.5, 0, { wallColor: 0xf2e4c7, roofColor: 0xc2654c, doorColor: 0x3f6f8e, width: 7.8, depth: 6.8, height: 3.6 }, 'South House E1');
    addTownHouse(27.8, 31.5, Math.PI, { wallColor: 0xe6ebd8, roofColor: 0x568259, doorColor: 0x9b5a3c, width: 7.4, depth: 6.4, height: 3.4 }, 'South House E2');

    // South-West residential homes
    addTownHouse(-16.2, 31.5, Math.PI, { wallColor: 0xebe0c7, roofColor: 0x5e7d9b, doorColor: 0xd98042, width: 7.8, depth: 6.8, height: 3.6 }, 'South House W1');
    addTownHouse(-27.8, 31.5, 0, { wallColor: 0xece3c4, roofColor: 0xc9963c, doorColor: 0x3c7d82, width: 7.4, depth: 6.4, height: 3.4 }, 'South House W2');

    // Neighborhood trees framing the hero house & cottages
    const residentialTrees = [
      [25.6, 8.8, 'green', 1.15, 7],
      [27.8, 2.2, 'orange', 0.92, 9],
      [21.8, -22.5, 'green', 0.95, 19],
      [30.5, -20.5, 'pink', 0.88, 23],
      [10.8, 34.8, 'orange', 0.9, 31],
      [-8.8, 37.2, 'green', 0.95, 37],
      [22.4, 26.8, 'gold', 0.9, 41],
      [-23.8, 24.8, 'green', 0.96, 43],
    ];
    for (const [tx, tz, type, sc, sd] of residentialTrees) {
      const t = createTree(type, sc, sd);
      t.position.set(tx, 0, tz);
      this.scene.add(t);
      this.addBoxCollider(tx, tz, 0.9, 0.9, 4.2, 'Tree');
      this.mapData.trees.push({ x: tx, z: tz, c: type === 'orange' ? '#ea8636' : type === 'pink' ? '#e084a4' : type === 'gold' ? '#e5b83b' : '#62a64b', r: 1.3 * sc });
    }
  }

  _buildOakPark() {
    // Sandy gravel cross paths inside Oak Park (x: 8 to 32, z: -8.5 to +2.0)
    const pathMat = mat(0xd8c69f, { roughness: 0.96 });
    const pEW = new THREE.Mesh(new THREE.BoxGeometry(23.2, 0.05, 2.1), pathMat);
    pEW.position.set(19.6, 0.04, -3.5);
    pEW.receiveShadow = true;
    this.addSurface(19.6 - 11.6, 19.6 + 11.6, -3.5 - 1.05, -3.5 + 1.05, 0.065);
    const pNS = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 10.6), pathMat);
    pNS.position.set(19.6, 0.04, -3.6);
    pNS.receiveShadow = true;
    this.addSurface(19.6 - 1.05, 19.6 + 1.05, -3.6 - 5.3, -3.6 + 5.3, 0.065);
    this.scene.add(pEW, pNS);

    // Central circular plaza under fountain (top = 0.08)
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.9, 0.06, 12), pathMat);
    plaza.position.set(19.6, 0.05, -3.5);
    plaza.receiveShadow = true;
    this.scene.add(plaza);
    this.addCircleSurface(19.6, -3.5, 3.85, 0.08);

    // Tiered stone fountain with animated droplets
    const fountain = createFountain();
    this.interactiveObjects.fountain = fountain;
    fountain.position.set(19.6, 0.05, -3.5);
    this.scene.add(fountain);
    this.fountainDrops = fountain.userData.drops || [];
    this.fountainWaterRipples = fountain.userData.waterRipples || [];
    this.addBoxCollider(19.6, -3.5, 4.7, 4.7, 2.8, 'Park Fountain');
    this.mapData.pois.push({ x: 19.6, z: -3.5, name: 'Oak Park' });

    // Wooden park sign welcoming visitors
    const sign = createParkSign();
    sign.position.set(9.4, 0.05, -1.5);
    sign.rotation.y = Math.PI * 0.35;
    this.scene.add(sign);
    this.addBoxCollider(9.4, -1.5, 1.5, 0.5, 1.8, 'Oak Park Sign');

    // Park benches
    for (const [bx, bz, ry] of [[15.2, -1.9, Math.PI], [24.2, -1.9, Math.PI], [19.6, -6.9, 0]]) {
      const bench = createParkBench();
      bench.position.set(bx, 0.05, bz);
      bench.rotation.y = ry;
      this.scene.add(bench);
      this.addBoxCollider(bx, bz, ry === 0 || ry === Math.PI ? 2.0 : 0.7, ry === 0 || ry === Math.PI ? 0.7 : 2.0, 1.1, 'Bench');
    }

    // Signature colorful low-poly faceted trees framing the park (orange, green, pink, gold!)
    const parkTrees = [
      [11.8, 0.4, 'orange', 1.18, 12], // Iconic autumn orange tree on the right!
      [14.2, -6.8, 'green', 1.14, 15],
      [25.8, -6.2, 'pink', 1.12, 22],  // Iconic cherry blossom pink tree!
      [29.4, -1.8, 'green', 1.2, 27],
      [23.2, 0.5, 'gold', 0.96, 33],
      [28.5, -7.2, 'orange', 1.0, 44],
    ];
    for (const [tx, tz, type, sc, sd] of parkTrees) {
      const t = createTree(type, sc, sd);
      t.position.set(tx, 0, tz);
      this.scene.add(t);
      this.addBoxCollider(tx, tz, 0.78, 0.78, 4.5, 'Tree');
      this.mapData.trees.push({ x: tx, z: tz, c: type === 'orange' ? '#ea8636' : type === 'pink' ? '#e084a4' : type === 'gold' ? '#e5b83b' : '#62a64b', r: 1.5 * sc });
    }

    // Park bushes & subtle mossy rocks strictly tucked around corner planters (clear of Toby's patrol!)
    for (const [bx, bz, col, sd, accent] of [
      [15.4, 0.9, 0x569640, 71, 0xf7d05e],
      [27.2, -1.0, 0x5e9c46, 77, 0xf2a7c0],
      [30.4, -6.0, 0x4f8d3b, 83, null],
    ]) {
      const b = createBush(col, sd, { accentColor: accent });
      b.position.set(bx, 0.02, bz);
      this.scene.add(b);
    }
    const parkStone = createRockCluster(0.62, 131, 'mossy');
    parkStone.position.set(30.4, 0.02, 0.5);
    this.scene.add(parkStone);

    // Park flower patches & crisp grass tufts
    for (const [fx, fz, col] of [[12.6, -5.2, 0xf28b82], [22.6, -1.2, 0xf6d55c], [16.8, 0.4, 0xd98fa8], [26.8, -4.6, 0x8fd3f4]]) {
      const fp = createFlowerPatch(col, fx * 2 + fz);
      fp.position.set(fx, 0.02, fz);
      this.scene.add(fp);
    }
    for (const [gx, gz, sd] of [[11.0, -0.8, 31], [16.0, -6.2, 35], [24.6, -7.2, 39], [28.2, 0.8, 43]]) {
      const tuft = createGrassTuft(sd);
      tuft.position.set(gx, 0.02, gz);
      this.scene.add(tuft);
    }
  }

  _buildCommercialAndGasStation() {
    // SUN GAS Station (visible straight ahead left down Main Ave!)
    const gas = createGasStation();
    this.interactiveObjects.gas = gas;
    gas.position.set(-14.6, 0.02, -24.2);
    this.scene.add(gas);
    // Concrete apron slab: BoxGeometry(12.2, 0.14, 9.2) at local y=0.07 in group at y=0.02 -> top = 0.16
    this.addSurface(-14.6 - 8.0, -14.6 + 8.0, -24.2 - 7.0, -24.2 + 7.0, 0.16);
    // Colliders for pillars, island, and booth (you can walk right under the canopy!)
    this.addBoxCollider(-14.6, -24.2, 9.0, 1.65, 2.2, 'Fuel Pumps');
    this.addBoxCollider(-16.2, -30.0, 5.4, 3.4, 3.4, 'Gas Kiosk', { occludesCamera: true });
    for (const [px, pz] of [[-20.4, -26.7], [-8.8, -26.7], [-20.4, -21.7], [-8.8, -21.7]]) {
      this.addBoxCollider(px, pz, 0.9, 0.9, 4.8, 'Canopy Pillar');
    }
    this.mapData.buildings.push({ x: -22.6, z: -31.2, w: 16.0, d: 14.0, color: '#e07b3c', label: 'SUN GAS' });
    this.mapData.pois.push({ x: -12.8, z: -22.8, name: 'Gas Station' });

    // North-west Commercial skyline framing the ocean corridor
    const slateTower = createCommercialBuilding({
      width: 8.6, depth: 8.0, height: 10.2,
      wallColor: 0x8f9aa3, trimColor: 0x6f7982, windowColor: 0x313e4b,
      floors: 3, cols: 3, fireEscape: false,
    });
    slateTower.position.set(-27.8, 0, -24.8);
    this.scene.add(slateTower);
    this.addBoxCollider(-27.8, -24.8, 8.8, 8.2, 10.6, 'Commercial Tower', { occludesCamera: true });
    this.mapData.buildings.push({ x: -32.2, z: -28.9, w: 8.8, d: 8.2, color: '#8f9aa3' });

    const coastalCafe = createCommercialBuilding({
      width: 7.8, depth: 6.2, height: 6.4,
      wallColor: 0x709ab8, trimColor: 0x567b96, windowColor: 0x2d4354,
      floors: 2, cols: 2, awningColor: 0xe68443,
    });
    coastalCafe.position.set(-27.4, 0, -33.6);
    this.scene.add(coastalCafe);
    this.addBoxCollider(-27.4, -33.6, 8.0, 6.4, 6.8, 'Corner Cafe', { occludesCamera: true });
    this.mapData.buildings.push({ x: -31.4, z: -36.8, w: 8.0, d: 6.4, color: '#709ab8' });

    // Commercial mid-rise on NE side framing avenue vista
    const creamBlock = createCommercialBuilding({
      width: 7.6, depth: 6.6, height: 8.8,
      wallColor: 0xcabca0, trimColor: 0xa4957a, windowColor: 0x45494e,
      floors: 3, cols: 3,
    });
    creamBlock.position.set(11.6, 0, -34.0);
    this.scene.add(creamBlock);
    this.addBoxCollider(11.6, -34.0, 7.8, 6.8, 9.2, 'Harbor Suites', { occludesCamera: true });
    this.mapData.buildings.push({ x: 7.7, z: -37.4, w: 7.8, d: 6.8, color: '#cabca0' });
  }

  _buildBeachAndBoardwalk() {
    const plankMat = mat(0xb38a5e, { roughness: 0.94 });
    const railMat = mat(0x7c5c3e, { roughness: 0.92 });

    // Wooden Beach Boardwalk running E-W facing the ocean
    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(84, 0.34, 4.2), plankMat);
    boardwalk.position.set(0, 0.17, -39.4);
    boardwalk.receiveShadow = true;
    boardwalk.castShadow = true;
    this.scene.add(boardwalk);
    this.addSurface(-42, 42, -41.5, -37.3, 0.34);

    // Boardwalk rail posts (open gap centered at x: -3.2 to +3.2 for the pier!)
    for (let x = -40; x <= 40; x += 4.0) {
      if (Math.abs(x) < 3.6) continue;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.0, 0.24), railMat);
      post.position.set(x, 0.84, -41.2);
      post.castShadow = true;
      this.scene.add(post);
    }
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(36.5, 0.12, 0.14), railMat);
    leftRail.position.set(-22.0, 1.24, -41.2);
    const rightRail = leftRail.clone();
    rightRail.position.x = 22.0;
    this.scene.add(leftRail, rightRail);
    // Beach/boardwalk fence colliders matching visual rails/posts (center pier gap x: -3.75..3.75 & outer ends stay open!)
    this.addBoxCollider(-22.0, -41.2, 36.5, 0.30, 1.34, 'Boardwalk Rail West');
    this.addBoxCollider(22.0, -41.2, 36.5, 0.30, 1.34, 'Boardwalk Rail East');

    // Wooden Ocean Pier extending out into the surf (z: -60.75 to -41.25, top = 0.45)
    const pier = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.38, 19.5), plankMat);
    this.interactiveObjects.pier = pier;
    pier.position.set(0, 0.26, -51.0);
    pier.receiveShadow = true;
    pier.castShadow = true;
    this.scene.add(pier);
    this.addSurface(-3.1, 3.1, -60.75, -41.25, 0.45);
    this.mapData.pierRects.push({ x: -3.1, z: -60.75, w: 6.2, d: 19.5 });
    this.mapData.pois.push({ x: 0, z: -48.0, name: 'Sunset Beach' });

    // Pier pilings & bollards
    for (const pz of [-45.5, -50.8, -56.0, -60.2]) {
      for (const px of [-2.85, 2.85]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 2.2, 6), railMat);
        piling.position.set(px, -0.05, pz);
        piling.castShadow = true;
        this.scene.add(piling);
        this.addBoxCollider(px, pz, 0.48, 0.48, 1.05, 'Pier Piling');
      }
    }

    // Sunset Beach welcome sign
    const bSign = createBeachSign();
    bSign.position.set(5.4, 0.34, -39.6);
    this.scene.add(bSign);
    this.addBoxCollider(5.4, -39.6, 1.7, 0.5, 2.1, 'Beach Sign');

    // Beach umbrellas & colorful towels
    for (const [ux, uz, cA, cB] of [
      [-14.0, -46.8, 0xe05d4e, 0xf5ecd9],
      [-22.5, -45.5, 0x38979f, 0xf5ecd9],
      [15.0, -46.2, 0xf0a83a, 0xf7f2e4],
      [25.5, -47.0, 0xe06d88, 0xf5ecd9],
    ]) {
      const umb = createBeachUmbrella(cA, cB);
      umb.position.set(ux, -0.06, uz);
      this.scene.add(umb);
      this.addBoxCollider(ux, uz, 0.45, 0.45, 2.6, 'Umbrella');
      const towel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 2.2), mat(cA));
      towel.position.set(ux + 1.35, -0.02, uz + 0.4);
      towel.rotation.y = 0.25;
      towel.receiveShadow = true;
      this.scene.add(towel);
    }

    // Coastal palm trees along the cove
    const palms = [
      [-34.0, -44.2, 1.15, 101], [-18.5, -43.0, 1.05, 102], [-9.2, -43.5, 1.12, 103],
      [9.5, -43.2, 1.08, 104], [20.5, -42.8, 1.18, 105], [33.5, -44.0, 1.1, 106],
    ];
    for (const [px, pz, sc, sd] of palms) {
      const p = createPalmTree(sc, sd);
      p.position.set(px, 0.0, pz);
      this.scene.add(p);
      this.addBoxCollider(px, pz, 0.72, 0.72, 5, 'Palm Tree');
      this.mapData.trees.push({ x: px, z: pz, c: '#5ba144', r: 1.5 });
    }
  }

  _buildSouthernExtension() {
    // A connected southern neighborhood extension beyond the original town connector.
    const roadMat = mat(0x52565d, { roughness: 0.94 });
    const sidewalkMat = mat(0xd1d4d8, { roughness: 0.9 });
    const addRoad = (x, z, w, d) => {
      const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), roadMat);
      road.position.set(x, 0.024, z);
      road.receiveShadow = true;
      this.scene.add(road);
      this.mapData.roads.push({ x: x - w / 2, z: z - d / 2, w, d });
      this.addSurface(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.044);
    };
    const addWalk = (x, z, w, d) => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), sidewalkMat);
      walk.position.set(x, 0.08, z);
      walk.receiveShadow = true;
      this.scene.add(walk);
      this.addSurface(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.16);
    };

    // Extend the existing north-south avenue and the two loop streets into the new district.
    addRoad(0, 54.0, 10.0, 26.0);
    addRoad(-36.8, 54.0, 7.4, 26.0);
    addRoad(36.8, 54.0, 7.4, 26.0);
    addRoad(0, 65.0, 81.0, 6.2);
    addRoad(0, 48.0, 81.0, 7.0);
    // Short paved garden paths connect the main avenue to each new front porch.
    addWalk(-10.0, 55.0, 10.0, 2.2);
    addWalk(10.0, 55.0, 10.0, 2.2);

    const homes = [
      { x: -20.0, z: 55.0, rotation: Math.PI, label: 'Southwest Garden Home', wallColor: 0xe9dfc8, roofColor: 0x6b8297, doorColor: 0xd77a4a },
      { x: 20.0, z: 55.0, rotation: 0, label: 'Southeast Garden Home', wallColor: 0xe5ead8, roofColor: 0x66845b, doorColor: 0x4c788e },
    ];
    for (const home of homes) {
      const house = createHouse({ ...home, width: 7.6, depth: 6.6, height: 3.5 });
      house.position.set(home.x, 0, home.z);
      house.rotation.y = home.rotation;
      this.scene.add(house);
      this.addBoxCollider(home.x, home.z, 8.0, 7.0, 7, home.label, { occludesCamera: true });
      this._addHousePorchAndStep(home.x, home.z, home.rotation, 7.6, 6.6, home.label);
      this.mapData.buildings.push({
        x: home.x - 4.0, z: home.z - 3.5, w: 8.0, d: 7.0,
        color: `#${home.roofColor.toString(16).padStart(6, '0')}`,
      });
    }

    // Low planting beds and trees define the new residential street without blocking porches.
    for (const [x, z, type, seed] of [
      [-31.0, 57.0, 'gold', 151], [-9.0, 57.0, 'orange', 157],
      [9.0, 57.0, 'green', 163], [31.0, 57.0, 'pink', 167],
    ]) {
      const tree = createTree(type, 0.88, seed);
      tree.position.set(x, 0, z);
      this.scene.add(tree);
      this.addBoxCollider(x, z, 0.85, 0.85, 4.2, 'Tree');
      this.mapData.trees.push({ x, z, c: type === 'gold' ? '#e5b83b' : type === 'orange' ? '#ea8636' : type === 'pink' ? '#e084a4' : '#62a64b', r: 1.25 });
    }
    this.mapData.pois.push({ x: 0, z: 55.0, name: 'Garden District' });
  }

  _buildPerimeterScenery() {
    // Stylized multi-stone low-poly coastal rock clusters framing cove corners
    const rockDefs = [
      [-45, -48, 2.3, 11],
      [44, -49, 2.55, 23],
      [-38, -51, 1.45, 37],
      [38, -52, 1.32, 49],
      [-41.8, -45.2, 1.05, 61],
      [41.5, -45.6, 1.12, 73],
    ];
    for (const [rx, rz, sc, sd] of rockDefs) {
      const cluster = createRockCluster(sc, sd, 'coastal');
      cluster.position.set(rx, -0.18, rz);
      this.scene.add(cluster);
    }

    // Two-tone low-poly stepped coastal bluffs along East & West flanks
    for (let z = -26; z <= 54; z += 16) {
      for (const side of [-1, 1]) {
        const bluff = createSteppedHill(1.18, 0.68, 1.58, z * side + 100);
        bluff.position.set(side * 51, -0.6, z);
        this.scene.add(bluff);

        const edgeTree = createTree(z % 32 === 0 ? 'orange' : 'green', 1.25, z * side);
        edgeTree.position.set(side * 44.5, 0.0, z + 3);
        this.scene.add(edgeTree);

        // Occasional non-blocking edge shrub tucked next to perimeter tree trunk
        if (Math.abs(z) % 32 === 10) {
          const edgeBush = createBush(0x528f3d, z + side * 19);
          edgeBush.position.set(side * 43.2, 0.0, z - 2.2);
          edgeBush.scale.setScalar(1.2);
          this.scene.add(edgeBush);
        }
      }
    }

    // Southern treeline border
    for (let x = -38; x <= 38; x += 12) {
      if (Math.abs(x) < 6) continue;
      const t = createTree(x % 24 === 0 ? 'gold' : 'green', 1.18, x + 200);
      t.position.set(x, 0, 69.0);
      this.scene.add(t);
    }
  }

  _buildClouds() {
    const cloudDefs = [
      [-28, 22, -48, 1.15, 1.4, 1],
      [6, 25, -56, 1.35, 1.0, 2],
      [34, 21, -42, 1.05, 1.2, 3],
      [-46, 19, -18, 0.95, 0.85, 4],
      [44, 24, -12, 1.1, 0.95, 5],
      [-8, 27, -78, 1.45, 0.65, 6],
    ];
    for (const [cx, cy, cz, sc, spd, sd] of cloudDefs) {
      const c = createCloudCluster(sd);
      c.position.set(cx, cy, cz);
      c.scale.setScalar(sc);
      c.userData.speed = spd;
      this.scene.add(c);
      this.animatedClouds.push(c);
    }
  }

  _buildHiddenSpots() {
    // Decorative exploration preview pickups (active collection & missions in Phase 4!)
    const spots = [
      { id: 'pier-star', x: 0.0, z: -58.8, y: 0.45, label: 'Pier Star' },
      { id: 'alley-star', x: -30.5, z: 12.2, y: 0.05, label: 'Alley Star' },
      { id: 'park-star', x: 26.8, z: -7.5, y: 0.05, label: 'Park Star' },
    ];
    for (const s of spots) {
      const star = createHiddenStar();
      star.position.set(s.x, s.y, s.z);
      star.userData.starId = s.id;
      this.scene.add(star);
      this.stars.push(star);
    }
  }

  getGroundHeight(x, z) {
    let h = 0.0;
    // Beach slope matches sand mesh bounds (z: -56.75 to -40.25)
    if (z < -40.25) {
      const t = Math.max(0, Math.min(1, (z + 56.75) / 16.5));
      h = -0.34 + t * 0.42;
    }
    // Check registered surfaces (lawns, roads, sidewalks/curbs, paths, plaza, steps, apron, boardwalk, pier)
    for (let i = 0; i < this.elevatedSurfaces.length; i++) {
      const s = this.elevatedSurfaces[i];
      if (typeof s.r === 'number') {
        const dx = x - s.cx;
        const dz = z - s.cz;
        if (dx * dx + dz * dz <= s.r * s.r && s.height > h) {
          h = s.height;
        }
      } else if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        if (s.height > h) h = s.height;
      }
    }
    return h;
  }

  getZoneName(x, z) {
    if (z > 47.0) return 'Garden District';
    if (z < -41.2) return 'Sunset Beach';
    if (z < -36.5) return 'Boardwalk';
    if (x < -7.4 && z < -17.0 && z > -36.5) return 'Gas Station';
    if (x < -7.4 && z >= -10.0 && z <= 14.0) return 'Mini Mart';
    if (x > 7.4 && z >= -10.0 && z <= 2.2) return 'Oak Park';
    if (x > 7.4 && z > 2.2 && z <= 15.0) return 'Residential Row';
    if (z > 23.0) return 'South Cottages';
    if (x < -21.0) return 'Commercial District';
    return 'Main Street';
  }

  update(dt, elapsed) {
    // Drift low-poly clouds gently across sky
    for (const c of this.animatedClouds) {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 78) c.position.x = -78;
    }

    // Animate the fountain's droplets and soft concentric water ripples.
    for (const d of this.fountainDrops) {
      const p = ((elapsed * 1.45 + d.userData.phase) % (Math.PI * 2)) / (Math.PI * 2);
      const ang = d.userData.phase;
      const r = p * 0.72;
      d.position.set(Math.cos(ang) * r, 2.52 + Math.sin(p * Math.PI) * 0.68, Math.sin(ang) * r);
    }
    if (this.fountainWaterRipples) {
      for (const ring of this.fountainWaterRipples) {
        const phase = (elapsed * 0.42 + ring.userData.phase) % (Math.PI * 2);
        const pulse = 0.82 + (Math.sin(phase) + 1) * 0.16;
        ring.scale.setScalar(pulse);
        ring.material.opacity = 0.28 + (Math.sin(phase) + 1) * 0.12;
      }
    }

    // Gentle low-poly ocean wave ripple (flatShading updates face normals automatically)
    if (this.oceanPlane && this.oceanBaseCoords) {
      const pos = this.oceanPlane.geometry.attributes.position;
      const base = this.oceanBaseCoords;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];
        const shoreFactor = Math.min(1, (87.5 - bz) / 36);
        const ripple = Math.sin(elapsed * 1.15 + bx * 0.14 + bz * 0.18) * (0.015 + shoreFactor * 0.045);
        pos.setY(i, by + ripple);
      }
      pos.needsUpdate = true;
    }

    // Two-band shoreline foam pulse
    if (this.oceanFoam) {
      this.oceanFoam.position.z = -52.8 + Math.sin(elapsed * 1.2) * 0.55;
      this.oceanFoam.material.opacity = 0.62 + Math.sin(elapsed * 1.7) * 0.16;
    }
    if (this.oceanFoamOuter) {
      this.oceanFoamOuter.position.z = -56.4 + Math.sin(elapsed * 0.95 + 1.5) * 0.7;
      this.oceanFoamOuter.material.opacity = 0.34 + Math.sin(elapsed * 1.4 + 1.2) * 0.12;
    }

    // Spin hidden star props
    for (const s of this.stars) {
      if (s.visible && s.userData.mesh) {
        s.userData.mesh.rotation.y = elapsed * 1.6;
        s.userData.mesh.position.y = 0.9 + Math.sin(elapsed * 2.5 + s.position.x) * 0.14;
      }
    }
  }
}
