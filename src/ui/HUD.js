// HTML/CSS HUD controller + live world-driven circular Minimap & Full Map renderer.

export class HUD {
  constructor(mapData) {
    this.mapData = mapData;
    this.root = document.getElementById('hud');
    this.healthFill = document.getElementById('hud-health-fill');
    this.healthText = document.getElementById('hud-health-text');
    this.moneyEl = document.getElementById('hud-money');
    this.starsEl = document.getElementById('hud-stars');
    this.scoreEl = document.getElementById('hud-score');
    this.itemsEl = document.getElementById('hud-items');
    this.objectiveEl = document.getElementById('hud-objective');
    this.zoneEl = document.getElementById('hud-zone');
    this.fpsEl = document.getElementById('hud-fps');
    this.interactPill = document.getElementById('hud-interact-pill');
    this.interactVerb = document.getElementById('hud-interact-verb');
    this.dialogueBox = document.getElementById('dialogue-box');
    this.dialogueSpeaker = document.getElementById('dialogue-speaker');
    this.dialogueBadge = document.getElementById('dialogue-badge');
    this.dialogueText = document.getElementById('dialogue-text');
    this.toastEl = document.getElementById('toast');
    this.dialogueChoices = document.getElementById('dialogue-choices');
    this.dialogueHint = document.getElementById('dialogue-hint');

    this.miniCanvas = document.getElementById('minimap-canvas');
    this.miniCtx = this.miniCanvas.getContext('2d');
    this.fullCanvas = document.getElementById('fullmap-canvas');
    this.fullCtx = this.fullCanvas.getContext('2d');
    this.mapOverlay = document.getElementById('map-overlay');
    this.minimapBtn = document.getElementById('minimap-btn');
    this.mapCloseBtn = document.getElementById('map-close-btn');

    this.toastTimer = 0;
  }

  setVisible(show) {
    this.root.classList.toggle('hidden', !show);
  }

  setShowFps(show) {
    this.fpsEl.classList.toggle('hidden', !show);
  }

  updateFps(fps) {
    this.fpsEl.textContent = `${Math.round(fps)} FPS`;
  }

  updateStats(player, zoneName) {
    const pct = Math.max(0, Math.min(100, (player.health / player.maxHealth) * 100));
    this.healthFill.style.width = `${pct}%`;
    this.healthText.textContent = `${Math.round(player.health)}`;
    this.moneyEl.textContent = `$${player.money.toLocaleString()}`;
    if (this.zoneEl.textContent !== zoneName) {
      this.zoneEl.textContent = zoneName;
    }
  }

  updateProgress(missions, inventory) {
    const collected = missions?.collectedIds?.length || 0;
    if (this.starsEl) this.starsEl.textContent = `${collected}/3`;
    if (this.scoreEl) this.scoreEl.textContent = `${missions?.score || 0}`;
    if (this.itemsEl) this.itemsEl.textContent = `${inventory?.count('golden-star') || 0}`;
    if (this.objectiveEl) this.objectiveEl.textContent = collected >= 3 ? 'Explorer mission complete!' : `Objective: Find all 3 hidden golden stars (${collected}/3)`;
  }

  setInteractPrompt(target) {
    if (!target) {
      this.interactPill.classList.add('hidden');
      return;
    }
    this.interactVerb.textContent = target.verb || 'Interact';
    this.interactPill.classList.remove('hidden');
  }

  showDialogue(speaker, text, badge = 'PHASE 1', choices = [], onChoose = null) {
    this.dialogueChoices.replaceChildren(
      ...choices.map((label, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'game-btn dialogue-choice';
        btn.textContent = `${i + 1}. ${label}`;
        btn.addEventListener('click', () => onChoose(i));
        return btn;
      })
    );
    this.dialogueHint.textContent = choices.length ? `Click or press 1-${choices.length} · Esc to leave` : 'Press E or Esc to close';
    this.dialogueSpeaker.textContent = speaker;
    this.dialogueBadge.textContent = badge;
    this.dialogueText.textContent = text;
    this.dialogueBox.classList.remove('hidden');
  }

  hideDialogue() {
    this.dialogueBox.classList.add('hidden');
  }

  isDialogueOpen() {
    return !this.dialogueBox.classList.contains('hidden');
  }

  showToast(message, duration = 2.2) {
    this.toastEl.textContent = message;
    this.toastEl.classList.remove('hidden');
    this.toastTimer = duration;
  }

  tick(dt) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastEl.classList.add('hidden');
      }
    }
  }

  setMapOpen(open) {
    this.mapOverlay.classList.toggle('hidden', !open);
  }

  isMapOpen() {
    return !this.mapOverlay.classList.contains('hidden');
  }

  renderMinimap(player) {
    const ctx = this.miniCtx;
    const W = this.miniCanvas.width;
    const H = this.miniCanvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    // Circular clip
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2);
    ctx.clip();

    // Lush base terrain
    ctx.fillStyle = '#89bf68';
    ctx.fillRect(0, 0, W, H);

    // World-centered radar transform following player
    const scale = 2.8;
    ctx.translate(W / 2, H / 2);
    const toScreenX = (wx) => (wx - player.position.x) * scale;
    const toScreenY = (wz) => (wz - player.position.z) * scale;

    this._drawWorldGeometry(ctx, toScreenX, toScreenY, scale, false);

    // Directional white player arrow matching actual heading
    ctx.save();
    ctx.rotate(player.moveYaw);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#1b2838';
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  renderFullMap(player) {
    const ctx = this.fullCtx;
    const W = this.fullCanvas.width;
    const H = this.fullCanvas.height;
    ctx.clearRect(0, 0, W, H);

    // Background grass
    ctx.fillStyle = '#88be67';
    ctx.fillRect(0, 0, W, H);

    const b = this.mapData.bounds;
    const pad = 28;
    const sx = (W - pad * 2) / (b.maxX - b.minX);
    const sz = (H - pad * 2) / (b.maxZ - b.minZ);
    const scale = Math.min(sx, sz);
    const offsetX = (W - (b.maxX - b.minX) * scale) / 2;
    const offsetY = (H - (b.maxZ - b.minZ) * scale) / 2;

    const toScreenX = (wx) => offsetX + (wx - b.minX) * scale;
    const toScreenY = (wz) => offsetY + (wz - b.minZ) * scale;

    this._drawWorldGeometry(ctx, toScreenX, toScreenY, scale, true);

    // Player marker
    const px = toScreenX(player.position.x);
    const py = toScreenY(player.position.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(player.moveYaw);
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#1c2836';
    ctx.stroke();
    ctx.restore();
  }

  _drawWorldGeometry(ctx, toX, toY, scale, showLabels) {
    const d = this.mapData;

    // Water
    ctx.fillStyle = '#4baed9';
    for (const r of d.waterRects) {
      ctx.fillRect(toX(r.x), toY(r.z), r.w * scale, r.d * scale);
    }

    // Beach sand
    ctx.fillStyle = '#ebd49d';
    for (const r of d.sandRects) {
      ctx.fillRect(toX(r.x), toY(r.z), r.w * scale, r.d * scale);
    }

    // Park lawns
    ctx.fillStyle = '#6ba34a';
    for (const r of d.parkRects) {
      ctx.fillRect(toX(r.x), toY(r.z), r.w * scale, r.d * scale);
    }

    // Roads
    ctx.fillStyle = '#5c6169';
    for (const r of d.roads) {
      ctx.fillRect(toX(r.x), toY(r.z), r.w * scale, r.d * scale);
    }

    // Pier
    ctx.fillStyle = '#b48a5e';
    for (const r of d.pierRects) {
      ctx.fillRect(toX(r.x), toY(r.z), r.w * scale, r.d * scale);
    }

    // Buildings
    for (const b of d.buildings) {
      ctx.fillStyle = b.color || '#c5b89a';
      ctx.fillRect(toX(b.x), toY(b.z), b.w * scale, b.d * scale);
      ctx.strokeStyle = '#2d3740';
      ctx.lineWidth = showLabels ? 1.8 : 1.2;
      ctx.strokeRect(toX(b.x), toY(b.z), b.w * scale, b.d * scale);
    }

    // Trees
    for (const t of d.trees) {
      ctx.beginPath();
      ctx.arc(toX(t.x), toY(t.z), Math.max(2.6, t.r * scale * 0.9), 0, Math.PI * 2);
      ctx.fillStyle = t.c;
      ctx.fill();
    }

    // Vehicle markers (live positions)
    for (const v of d.cars || []) {
      ctx.fillStyle = v.def.color;
      ctx.fillRect(toX(v.x) - 5, toY(v.z) - 3, 10, 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(toX(v.x) - 5, toY(v.z) - 3, 10, 6);
    }

    // Resident markers (live positions)
    for (const n of d.npcs || []) {
      ctx.beginPath();
      ctx.arc(toX(n.x), toY(n.z), 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#f0b83e';
      ctx.fill();
      ctx.strokeStyle = '#1b2838';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Landmark labels on Full Map
    if (showLabels) {
      ctx.font = '800 12px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const poi of d.pois) {
        const px = toX(poi.x);
        const py = toY(poi.z);
        ctx.fillStyle = 'rgba(20, 31, 44, 0.85)';
        ctx.fillRect(px - 44, py - 10, 88, 20);
        ctx.fillStyle = '#eaf6ff';
        ctx.fillText(poi.name, px, py);
      }
    }
  }
}
