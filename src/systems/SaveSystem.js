// Browser LocalStorage persistence for player state & settings.

const SAVE_KEY = 'mini_open_world_sandbox_save_v1';
const SETTINGS_KEY = 'mini_open_world_sandbox_settings_v1';

export class SaveSystem {
  static hasSave() {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  static getSaveSummary() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  static saveGame(player, inventory, missionSystem, dialogue, vehicles = []) {
    try {
      const payload = {
        version: 1,
        savedAt: new Date().toISOString(),
        player: {
          x: Number(player.position.x.toFixed(2)),
          y: Number(player.position.y.toFixed(2)),
          z: Number(player.position.z.toFixed(2)),
          money: player.money,
          health: player.health,
        },
        inventory: inventory ? inventory.serialize() : [],
        missions: missionSystem ? missionSystem.getStatus() : { active: null, completed: [] },
        npcs: dialogue ? dialogue.serialize() : { met: [] },
        vehicles: vehicles.map((v) => ({ id: v.id, x: v.x, z: v.z, h: v.h })),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  static loadGame() {
    return this.getSaveSummary();
  }

  static clearSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  static saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }

  static loadSettings() {
    const defaults = {
      shadows: 'high',
      cameraMode: 'classic',
      zoom: 1.0,
      showFps: false,
      showPrompts: true,
    };
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaults;
      return { ...defaults, ...JSON.parse(raw) };
    } catch {
      return defaults;
    }
  }
}
