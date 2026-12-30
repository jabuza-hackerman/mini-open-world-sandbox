// Main Menu, Pause Menu, Settings & Controls modal manager.
import { SaveSystem } from '../systems/SaveSystem.js';

export class Menu {
  constructor(callbacks) {
    this.cb = callbacks;

    this.mainMenu = document.getElementById('main-menu');
    this.pauseMenu = document.getElementById('pause-menu');
    this.settingsModal = document.getElementById('settings-modal');
    this.controlsModal = document.getElementById('controls-modal');

    this.btnNewGame = document.getElementById('btn-new-game');
    this.btnContinue = document.getElementById('btn-continue');
    this.saveHint = document.getElementById('save-hint');

    this.inputShadows = document.getElementById('setting-shadows');
    this.inputCamera = document.getElementById('setting-camera');
    this.inputZoom = document.getElementById('setting-zoom');
    this.inputFps = document.getElementById('setting-fps');
    this.inputPrompts = document.getElementById('setting-prompts');

    this._bindEvents();
    this.refreshSaveState();
  }

  _bindEvents() {
    this.btnNewGame.addEventListener('click', () => this.cb.onNewGame());
    this.btnContinue.addEventListener('click', () => this.cb.onContinue());
    document.getElementById('btn-main-settings').addEventListener('click', () => this.openSettings());
    document.getElementById('btn-main-controls').addEventListener('click', () => this.openControls());

    document.getElementById('btn-resume').addEventListener('click', () => this.cb.onResume());
    document.getElementById('btn-save-game').addEventListener('click', () => this.cb.onSave());
    document.getElementById('btn-pause-settings').addEventListener('click', () => this.openSettings());
    document.getElementById('btn-pause-controls').addEventListener('click', () => this.openControls());
    document.getElementById('btn-return-menu').addEventListener('click', () => this.cb.onReturnToMenu());

    document.getElementById('settings-close-btn').addEventListener('click', () => this.closeSubModals());
    document.getElementById('btn-settings-done').addEventListener('click', () => this.closeSubModals());
    document.getElementById('controls-close-btn').addEventListener('click', () => this.closeSubModals());
    document.getElementById('btn-controls-done').addEventListener('click', () => this.closeSubModals());

    document.getElementById('btn-reset-save').addEventListener('click', () => {
      SaveSystem.clearSave();
      this.refreshSaveState();
      this.cb.onNotify('Saved progress cleared.');
    });

    const emitSettings = () => {
      this.cb.onSettingsChange({
        shadows: this.inputShadows.value,
        cameraMode: this.inputCamera.value,
        zoom: Number(this.inputZoom.value),
        showFps: this.inputFps.checked,
        showPrompts: this.inputPrompts.checked,
      });
    };

    this.inputShadows.addEventListener('change', emitSettings);
    this.inputCamera.addEventListener('change', emitSettings);
    this.inputZoom.addEventListener('input', emitSettings);
    this.inputFps.addEventListener('change', emitSettings);
    this.inputPrompts.addEventListener('change', emitSettings);
  }

  applySettingsUI(settings) {
    this.inputShadows.value = settings.shadows;
    this.inputCamera.value = settings.cameraMode;
    this.inputZoom.value = String(settings.zoom);
    this.inputFps.checked = Boolean(settings.showFps);
    this.inputPrompts.checked = Boolean(settings.showPrompts);
  }

  refreshSaveState() {
    const data = SaveSystem.getSaveSummary();
    if (data && data.player) {
      this.btnContinue.disabled = false;
      const dateStr = data.savedAt ? new Date(data.savedAt).toLocaleString() : 'Previous session';
      this.saveHint.textContent = `Saved: $${data.player.money} · ${dateStr}`;
    } else {
      this.btnContinue.disabled = true;
      this.saveHint.textContent = 'No local save found yet.';
    }
  }

  setMode(mode) {
    // mode: 'menu' | 'playing' | 'paused'
    this.mainMenu.classList.toggle('hidden', mode !== 'menu');
    this.pauseMenu.classList.toggle('hidden', mode !== 'paused');
    if (mode !== 'paused' && mode !== 'menu') {
      this.closeSubModals();
    }
  }

  openSettings() {
    this.controlsModal.classList.add('hidden');
    this.settingsModal.classList.remove('hidden');
  }

  openControls() {
    this.settingsModal.classList.add('hidden');
    this.controlsModal.classList.remove('hidden');
  }

  closeSubModals() {
    this.settingsModal.classList.add('hidden');
    this.controlsModal.classList.add('hidden');
  }

  hasSubModalOpen() {
    return (
      !this.settingsModal.classList.contains('hidden') ||
      !this.controlsModal.classList.contains('hidden')
    );
  }
}
