// Entry point wiring Three.js, Harborview Town, Player, Camera, UI, SaveSystem & main loop.
import * as THREE from 'three';
import { Controls } from './game/Controls.js';
import { World } from './game/World.js';
import { Player } from './game/Player.js';
import { GameCamera } from './game/Camera.js';
import { Vehicle } from './game/Vehicle.js';
import { VEHICLES } from './data/vehicles.js';
import { NPC } from './game/NPC.js';
import { NPCS } from './data/npcs.js';
import { DialogueSystem } from './systems/Dialogue.js';
import { MissionSystem } from './game/Mission.js';
import { Inventory } from './systems/Inventory.js';
import { DayNight } from './systems/DayNight.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { InteractionSystem } from './systems/Interaction.js';
import { HUD } from './ui/HUD.js';
import { Menu } from './ui/Menu.js';

function boot() {
  const canvas = document.getElementById('game-canvas');
  const promptLayer = document.getElementById('world-prompts');

  // Renderer configured for crisp flat colors, soft PCF shadows & high-DPI clarity
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();

  // Systems & World
  const controls = new Controls(canvas);
  const dayNight = new DayNight(scene, renderer);
  const world = new World(scene);
  const gameCamera = new GameCamera(window.innerWidth / Math.max(1, window.innerHeight), world);
  const player = new Player(scene, world);
  const vehicles = VEHICLES.map((def) => new Vehicle(scene, world, def));
  world.mapData.cars = vehicles;
  let driving = null;
  const npcs = NPCS.map((def) => new NPC(scene, world, def));
  world.mapData.npcs = npcs; // maps read live x/z
  const inventory = new Inventory();
  const missionSystem = new MissionSystem();
  const interaction = new InteractionSystem(promptLayer, scene, canvas);
  const hud = new HUD(world.mapData);
  const dialogue = new DialogueSystem(hud);

  const syncCollectedStars = () => {
    const collected = new Set(missionSystem.collectedIds);
    for (const star of world.stars) star.visible = !collected.has(star.userData.starId);
  };

  // Register Phase 1 world interactions (diegetic prompts match reference composition!)
  const leaveVehicle = (spot) => {
    if (!driving) return;
    if (spot) player.position.set(spot.x, spot.y, spot.z);
    driving.speed = 0;
    driving = null;
    gameCamera.distScale = 1;
    player.group.visible = true;
    player.stopMotion();
  };

  for (const v of vehicles) {
    interaction.register({
      id: v.id,
      tagText: `[E] Drive ${v.name}`,
      style: 'dark',
      verb: `Drive ${v.name}`,
      radius: 3.2,
      alwaysVisible: v.id === 'sedan',
      object3D: v.mesh,
      getPosition: () => v.getInteractPosition(),
      onInteract: () => {
        driving = v;
        player.velocity.set(0, 0, 0);
        player.group.visible = false;
        gameCamera.distScale = 1.15;
        gameCamera.idle = 9;
        gameCamera.targetYaw = gameCamera.yaw + Math.atan2(Math.sin(v.h + Math.PI - gameCamera.yaw), Math.cos(v.h + Math.PI - gameCamera.yaw));
        hud.showToast('W/S drive & brake, A/D steer, E to get out');
      },
    });
  }

  for (const npc of npcs) {
    interaction.register({
      id: `npc-${npc.id}`,
      tagText: '[E] Talk',
      style: 'light',
      verb: 'Talk',
      radius: npc.id === 'toby' ? 3.4 : 2.6,
      alwaysVisible: Boolean(npc.def.alwaysVisible),
      object3D: npc.group,
      getPosition: () => npc.getInteractPosition(),
      onInteract: () => {
        npc.faceToward(player.position);
        dialogue.start(npc);
      },
    });
  }

  interaction.register({
    id: 'minimart',
    tagText: '[E] Mini Mart',
    style: 'dark',
    verb: 'Check Mini Mart',
    radius: 3.2,
    alwaysVisible: false,
    object3D: world.interactiveObjects.minimart,
    getPosition: () => ({ x: -14.2, y: 2.35, z: 4.15 }),
    onInteract: () => {
      hud.showDialogue(
        'Mini Mart',
        'Cold drinks, snacks, and late-night essentials. Interior access and shop purchases will unlock with the mission & inventory update in Phase 4.',
        'LOCATION'
      );
    },
  });

  interaction.register({
    id: 'gas',
    tagText: '[E] Gas Pumps',
    style: 'dark',
    verb: 'Inspect Pumps',
    radius: 3.4,
    alwaysVisible: false,
    object3D: world.interactiveObjects.gas,
    getPosition: () => ({ x: -14.6, y: 2.45, z: -24.2 }),
    onInteract: () => {
      hud.showDialogue(
        'Sun Gas Station',
        'Unleaded is $3.49 today. Drive carefully around the pumps.',
        'LOCATION'
      );
    },
  });

  interaction.register({
    id: 'fountain',
    tagText: '[E] Fountain',
    style: 'dark',
    verb: 'Admire Fountain',
    radius: 3.8,
    alwaysVisible: false,
    object3D: world.interactiveObjects.fountain,
    getPosition: () => ({ x: 19.6, y: 2.75, z: -3.5 }),
    onInteract: () => {
      hud.showDialogue(
        'Oak Park Fountain',
        'Cool mist drifting through the autumn and cherry-blossom trees. A quiet spot right in the center of town.',
        'LANDMARK'
      );
    },
  });

  interaction.register({
    id: 'pier',
    tagText: '[E] Sunset Pier',
    style: 'dark',
    verb: 'Look Out',
    radius: 3.4,
    alwaysVisible: false,
    object3D: world.interactiveObjects.pier,
    getPosition: () => ({ x: 0, y: 1.9, z: -58.8 }),
    onInteract: () => {
      hud.showDialogue(
        'Sunset Beach Pier',
        'A peaceful view over Harborview Bay. Keep exploring to find the town’s hidden treasures.',
        'LANDMARK'
      );
    },
  });

  // Load saved preferences
  let settings = SaveSystem.loadSettings();
  let mode = 'menu'; // 'menu' | 'playing' | 'paused'

  const applySettings = (next) => {
    settings = { ...settings, ...next };
    SaveSystem.saveSettings(settings);
    dayNight.setShadowQuality(settings.shadows);
    gameCamera.setMode(settings.cameraMode);
    gameCamera.setZoom(settings.zoom);
    hud.setShowFps(settings.showFps);
    interaction.setShowWorldPrompts(settings.showPrompts);
    menu.applySettingsUI(settings);
  };

  const resetInputState = () => {
    controls.reset();
    player.stopMotion();
  };

  const enterGame = () => {
    mode = 'playing';
    hud.setVisible(true);
    hud.setMapOpen(false);
    hud.hideDialogue();
    menu.setMode('playing');
    resetInputState();
    gameCamera.snapToPlayer(player);
  };

  const menu = new Menu({
    onNewGame: () => {
      leaveVehicle();
      vehicles.forEach((v) => v.reset());
      player.resetToSpawn();
      inventory.load([]);
      missionSystem.reset();
      syncCollectedStars();
      dialogue.load(null);
      npcs.forEach((n) => n.reset());
      gameCamera.resetOrbit();
      enterGame();
      hud.showToast('Welcome to Harborview Town! Right-click drag to rotate camera.');
    },
    onContinue: () => {
      const save = SaveSystem.loadGame();
      if (save && save.player) {
        leaveVehicle();
        vehicles.forEach((v) => v.reset(save.vehicles?.find?.((s) => s.id === v.id)));
        player.setState(save.player);
        inventory.load(save.inventory || []);
        missionSystem.load(save.missions);
        syncCollectedStars();
        dialogue.load(save.npcs);
        npcs.forEach((n) => n.reset());
        gameCamera.resetOrbit();
        enterGame();
        hud.showToast('Progress loaded from LocalStorage.');
      } else {
        hud.showToast('No saved game found.');
      }
    },
    onResume: () => {
      mode = 'playing';
      resetInputState();
      menu.setMode('playing');
    },
    onSave: () => {
      // While driving, store an on-foot spot beside the car
      const inCar = driving && player.position.clone();
      const spot = driving?.exitSpot();
      if (spot) player.position.set(spot.x, spot.y, spot.z);
      const ok = SaveSystem.saveGame(player, inventory, missionSystem, dialogue, vehicles);
      if (inCar) player.position.copy(inCar);
      menu.refreshSaveState();
      hud.showToast(ok ? 'Game saved locally!' : 'Could not save to LocalStorage.');
    },
    onReturnToMenu: () => {
      mode = 'menu';
      leaveVehicle(driving?.exitSpot());
      resetInputState();
      hud.setVisible(false);
      hud.setMapOpen(false);
      hud.hideDialogue();
      menu.refreshSaveState();
      menu.setMode('menu');
    },
    onSettingsChange: applySettings,
    onNotify: (msg) => hud.showToast(msg),
  });

  applySettings(settings);
  menu.setMode('menu');
  hud.setVisible(false);

  // Minimap button clicks toggle Full Map overlay
  hud.minimapBtn.addEventListener('click', () => {
    if (mode !== 'playing') return;
    const open = !hud.isMapOpen();
    hud.setMapOpen(open);
    resetInputState();
    if (open) hud.renderFullMap(player);
  });
  hud.mapCloseBtn.addEventListener('click', () => {
    hud.setMapOpen(false);
    resetInputState();
  });

  // Responsive resizing
  const handleResize = () => {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    renderer.setSize(w, h);
    gameCamera.resize(w, h);
  };
  window.addEventListener('resize', handleResize);

  // Main simulation & render loop
  let lastTime = performance.now();
  let elapsed = 0;
  let fpsTimer = 0;
  let fpsFrames = 0;
  let prevCanWalk = false;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;

    // Input checks for menus, map & interaction
    if (controls.consumePress('Escape')) {
      if (menu.hasSubModalOpen()) {
        menu.closeSubModals();
      } else if (hud.isMapOpen()) {
        hud.setMapOpen(false);
        resetInputState();
      } else if (hud.isDialogueOpen()) {
        hud.hideDialogue();
        resetInputState();
      } else if (mode === 'playing') {
        mode = 'paused';
        menu.setMode('paused');
        resetInputState();
      } else if (mode === 'paused') {
        mode = 'playing';
        menu.setMode('playing');
        resetInputState();
      }
    }

    if (mode === 'playing' && controls.consumePress('KeyM')) {
      hud.hideDialogue();
      const open = !hud.isMapOpen();
      hud.setMapOpen(open);
      resetInputState();
      if (open) hud.renderFullMap(player);
    }

    const canWalk = mode === 'playing' && !hud.isMapOpen() && !hud.isDialogueOpen();
    if (prevCanWalk && !canWalk) {
      resetInputState();
    }
    prevCanWalk = canWalk;
    controls.enabled = canWalk;

    if (canWalk) {
      const look = controls.consumeLookDelta();
      if (look.dx !== 0 || look.dy !== 0) {
        gameCamera.orbit(look.dx, look.dy);
      }
      const wheel = controls.consumeWheel();
      if (wheel !== 0) {
        const z = gameCamera.adjustZoom(wheel);
        settings.zoom = z;
        SaveSystem.saveSettings(settings);
        menu.applySettingsUI(settings);
      }
    } else {
      controls.consumeLookDelta();
      controls.consumeWheel();
    }

    // World & character updates
    world.update(dt, elapsed);
    if (mode === 'menu') {
      player.syncVisuals(0, gameCamera.camera);
      gameCamera.updateMenuShowcase(elapsed);
    } else if (mode === 'paused') {
      player.syncVisuals(0, gameCamera.camera);
    } else if (driving) {
      if (canWalk) {
        driving.drive(dt, controls.getMoveAxes());
        gameCamera.follow(dt, driving.h, driving.speed);
      }
      player.position.set(driving.x, driving.y, driving.z);
      player.moveYaw = Math.atan2(Math.sin(driving.h), -Math.cos(driving.h));
      gameCamera.update(dt, player);
    } else {
      player.update(dt, controls, gameCamera, canWalk);
      gameCamera.update(dt, player);
    }
    // Residents freeze on menu, pause, map and any open dialogue box
    const npcState = {
      frozen: mode !== 'playing' || hud.isMapOpen() || hud.isDialogueOpen(),
      playerPos: player.position,
      camera: gameCamera.camera,
    };
    for (const npc of npcs) npc.update(dt, npcState);
    dayNight.update(player.position);

    // Phase 4: collect hidden golden stars while exploring on foot.
    if (mode === 'playing' && !driving && !hud.isMapOpen() && !hud.isDialogueOpen()) {
      for (const star of world.stars) {
        if (!star.visible) continue;
        const dist = Math.hypot(player.position.x - star.position.x, player.position.z - star.position.z);
        if (dist <= 1.45 && missionSystem.collectStar(star.userData.starId)) {
          star.visible = false;
          inventory.add('golden-star');
          hud.showToast(`Golden Star found! +100 points (${missionSystem.collectedIds.length}/3)`, 2.8);
          if (missionSystem.collectedIds.length === 3) hud.showToast('Explorer mission complete! All 3 golden stars found. +300 points!', 4);
        }
      }
    }

    // Interactions & Diegetic Floating Tags
    const activeTarget = interaction.update(
      player,
      gameCamera.camera,
      window.innerWidth,
      window.innerHeight,
      mode !== 'playing' || hud.isMapOpen() || Boolean(driving)
    );

    if (mode === 'playing' && !hud.isMapOpen() && dialogue.active) {
      for (let i = 0; i < 3; i++) {
        if (controls.consumePress(`Digit${i + 1}`) || controls.consumePress(`Numpad${i + 1}`)) {
          dialogue.choose(i);
          break;
        }
      }
    }

    if (mode === 'playing' && controls.consumePress('KeyE')) {
      if (driving && !hud.isMapOpen()) {
        const spot = Math.abs(driving.speed) < 1 && driving.exitSpot();
        if (spot) leaveVehicle(spot);
        else hud.showToast(Math.abs(driving.speed) < 1 ? 'No room to get out here' : 'Stop before getting out');
      } else if (dialogue.active) {
        dialogue.advance();
      } else if (hud.isDialogueOpen()) {
        hud.hideDialogue();
      } else if (hud.isMapOpen()) {
        hud.setMapOpen(false);
      } else if (activeTarget && typeof activeTarget.onInteract === 'function') {
        resetInputState();
        activeTarget.onInteract();
      }
    }

    // HUD updates
    if (mode === 'playing') {
      hud.updateStats(player, world.getZoneName(player.position.x, player.position.z));
      hud.updateProgress(missionSystem, inventory);
      hud.setInteractPrompt(hud.isDialogueOpen() || hud.isMapOpen() ? null : driving ? { verb: 'Exit Vehicle' } : activeTarget);
      hud.renderMinimap(player);
      if (hud.isMapOpen()) {
        hud.renderFullMap(player);
      }
    }
    hud.tick(dt);

    // FPS counter
    fpsTimer += dt;
    fpsFrames += 1;
    if (fpsTimer >= 0.5) {
      hud.updateFps(fpsFrames / fpsTimer);
      fpsTimer = 0;
      fpsFrames = 0;
    }

    controls.clearFrame();
    renderer.render(scene, gameCamera.camera);
  }

  requestAnimationFrame(frame);
}

try {
  boot();
} catch (err) {
  console.error('Failed to initialize Mini Open-World Sandbox:', err);
  const el = document.createElement('div');
  el.style.cssText =
    'position:fixed;inset:24px;padding:20px;background:#1e2938;color:#fff;border:2px solid #de5754;border-radius:10px;font-family:sans-serif;z-index:99;';
  el.textContent = `WebGL initialization error: ${err?.message || err}`;
  document.body.appendChild(el);
}
