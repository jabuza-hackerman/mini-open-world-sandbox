// Procedural 2D-inspired hand-inked character sprite sheets (matching Terraria-meets-2.5D style).
import * as THREE from 'three';

const DEFAULT_PALETTE = {
  outline: '#1d2228',
  hair: '#5c3c27',
  hairHi: '#7b5236',
  skin: '#f0c49b',
  shirt: '#3782c6',
  shirtDark: '#26619a',
  shirtTrim: '#d8e7f4',
  pack: '#353e47',
  packHi: '#4a5561',
  pants: '#303945',
  pantsHi: '#404c5b',
  shoe: '#e8ebef',
  sole: '#2e3338',
};

const NPC_PALETTE = {
  outline: '#1d2228',
  hair: '#69533f',
  hairHi: '#886e56',
  skin: '#ecc096',
  shirt: '#6e7e67',
  shirtDark: '#52614c',
  shirtTrim: '#e5e0c8',
  pack: null,
  packHi: null,
  pants: '#44484d',
  pantsHi: '#5a5f66',
  shoe: '#7a5a42',
  sole: '#2e2925',
};

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawLimb(ctx, x1, y1, x2, y2, width, fill, outline) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = width + 10;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawShoe(ctx, x, y, facingDir, pal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facingDir, 1);
  drawRoundRect(ctx, -10, -7, 30, 15, 6);
  ctx.fillStyle = pal.shoe;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = pal.outline;
  ctx.stroke();

  ctx.fillStyle = pal.sole;
  ctx.fillRect(-8, 4, 26, 4);
  ctx.restore();
}

function drawSideFrame(ctx, cx, baseY, phase, isJump, pal) {
  const swing = isJump ? 0.85 : Math.sin(phase * Math.PI * 2);
  const bob = isJump ? -12 : -Math.abs(Math.cos(phase * Math.PI * 2)) * 8;
  const hipX = cx;
  const hipY = baseY - 82 + bob;
  const shoulderX = cx + 2;
  const shoulderY = baseY - 142 + bob;

  // Back leg
  const legSpread = isJump ? 24 : 26;
  const bFootX = hipX - swing * legSpread;
  const bFootY = baseY - 10 - Math.max(0, -swing) * 14 + (isJump ? -10 : 0);
  drawLimb(ctx, hipX - 4, hipY, bFootX, bFootY - 4, 18, pal.pants, pal.outline);
  drawShoe(ctx, bFootX, bFootY, 1, pal);

  // Back arm
  const bHandX = shoulderX + swing * 24;
  const bHandY = shoulderY + 46 - Math.abs(swing) * 6;
  drawLimb(ctx, shoulderX + 4, shoulderY + 6, bHandX, bHandY, 14, pal.shirtDark, pal.outline);

  // Backpack (behind back on -X side)
  if (pal.pack) {
    drawRoundRect(ctx, shoulderX - 38, shoulderY + 2, 28, 52, 9);
    ctx.fillStyle = pal.pack;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = pal.outline;
    ctx.stroke();
    ctx.fillStyle = pal.packHi;
    drawRoundRect(ctx, shoulderX - 35, shoulderY + 12, 12, 20, 4);
    ctx.fill();
  }

  // Front leg
  const fFootX = hipX + swing * legSpread;
  const fFootY = baseY - 10 - Math.max(0, swing) * 14 + (isJump ? -18 : 0);
  drawLimb(ctx, hipX + 3, hipY, fFootX, fFootY - 4, 18, pal.pantsHi, pal.outline);
  drawShoe(ctx, fFootX, fFootY, 1, pal);

  // Torso jacket
  drawRoundRect(ctx, shoulderX - 18, shoulderY - 6, 36, 68, 12);
  ctx.fillStyle = pal.shirt;
  ctx.fill();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = pal.outline;
  ctx.stroke();

  // Jacket collar / zipper stripe
  ctx.fillStyle = pal.shirtTrim;
  ctx.fillRect(shoulderX + 8, shoulderY + 4, 6, 52);

  // Front arm
  const fHandX = shoulderX - swing * 24;
  const fHandY = shoulderY + 46 - Math.abs(swing) * 6;
  drawLimb(ctx, shoulderX - 2, shoulderY + 6, fHandX, fHandY, 15, pal.shirt, pal.outline);
  // Hand dot
  ctx.beginPath();
  ctx.arc(fHandX, fHandY + 2, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = pal.skin;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = pal.outline;
  ctx.stroke();

  // Head
  const headX = shoulderX + 3;
  const headY = shoulderY - 34;
  ctx.beginPath();
  ctx.arc(headX, headY, 27, 0, Math.PI * 2);
  ctx.fillStyle = pal.skin;
  ctx.fill();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = pal.outline;
  ctx.stroke();

  // Eye
  ctx.fillStyle = pal.outline;
  ctx.beginPath();
  ctx.ellipse(headX + 13, headY + 1, 3.6, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Messy cartoon hair silhouette
  ctx.beginPath();
  ctx.moveTo(headX - 26, headY + 4);
  ctx.quadraticCurveTo(headX - 31, headY - 22, headX - 10, headY - 31);
  ctx.lineTo(headX - 2, headY - 36);
  ctx.lineTo(headX + 8, headY - 29);
  ctx.lineTo(headX + 20, headY - 32);
  ctx.quadraticCurveTo(headX + 33, headY - 22, headX + 24, headY - 8);
  ctx.lineTo(headX + 12, headY - 12);
  ctx.lineTo(headX + 4, headY - 6);
  ctx.lineTo(headX - 7, headY - 10);
  ctx.lineTo(headX - 12, headY + 10);
  ctx.closePath();
  ctx.fillStyle = pal.hair;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = pal.outline;
  ctx.stroke();

  // Hair highlight tuft
  ctx.beginPath();
  ctx.moveTo(headX - 14, headY - 18);
  ctx.quadraticCurveTo(headX, headY - 26, headX + 12, headY - 19);
  ctx.strokeStyle = pal.hairHi;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawFrontBackFrame(ctx, cx, baseY, phase, isJump, isBack, pal) {
  const swing = isJump ? 0.65 : Math.sin(phase * Math.PI * 2);
  const bob = isJump ? -12 : -Math.abs(Math.cos(phase * Math.PI * 2)) * 7;
  const hipY = baseY - 82 + bob;
  const shoulderY = baseY - 142 + bob;

  // Legs
  const leftLift = Math.max(0, swing) * 14 + (isJump ? 14 : 0);
  const rightLift = Math.max(0, -swing) * 14 + (isJump ? 8 : 0);
  drawLimb(ctx, cx - 12, hipY, cx - 13, baseY - 12 - leftLift, 17, pal.pants, pal.outline);
  drawLimb(ctx, cx + 12, hipY, cx + 13, baseY - 12 - rightLift, 17, pal.pantsHi, pal.outline);
  drawShoe(ctx, cx - 14, baseY - 10 - leftLift, -1, pal);
  drawShoe(ctx, cx + 14, baseY - 10 - rightLift, 1, pal);

  // Arms
  const armOffset = swing * 10;
  drawLimb(ctx, cx - 26, shoulderY + 6, cx - 30, shoulderY + 46 + armOffset, 14, pal.shirtDark, pal.outline);
  drawLimb(ctx, cx + 26, shoulderY + 6, cx + 30, shoulderY + 46 - armOffset, 14, pal.shirt, pal.outline);
  ctx.fillStyle = pal.skin;
  ctx.strokeStyle = pal.outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx - 30, shoulderY + 48 + armOffset, 7, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 30, shoulderY + 48 - armOffset, 7, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Torso
  drawRoundRect(ctx, cx - 24, shoulderY - 6, 48, 68, 13);
  ctx.fillStyle = pal.shirt;
  ctx.fill();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = pal.outline;
  ctx.stroke();

  if (isBack && pal.pack) {
    // Backpack centered on back
    drawRoundRect(ctx, cx - 20, shoulderY + 2, 40, 52, 10);
    ctx.fillStyle = pal.pack;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = pal.outline;
    ctx.stroke();
    ctx.fillStyle = pal.packHi;
    drawRoundRect(ctx, cx - 14, shoulderY + 12, 28, 18, 5);
    ctx.fill();
  } else if (!isBack) {
    // Front shirt V / collar stripe
    ctx.fillStyle = pal.shirtTrim;
    ctx.fillRect(cx - 5, shoulderY + 2, 10, 54);
  }

  // Head
  const headY = shoulderY - 34;
  ctx.beginPath();
  ctx.arc(cx, headY, 27, 0, Math.PI * 2);
  ctx.fillStyle = isBack ? pal.hair : pal.skin;
  ctx.fill();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = pal.outline;
  ctx.stroke();

  if (isBack) {
    // Subtle spiky back hair bottom
    ctx.fillStyle = pal.hairHi;
    ctx.beginPath();
    ctx.arc(cx - 6, headY - 12, 8, 0, Math.PI * 2);
    ctx.arc(cx + 8, headY - 8, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Hair fringe across forehead
    ctx.beginPath();
    ctx.arc(cx, headY - 5, 27.5, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineTo(cx + 16, headY - 6);
    ctx.lineTo(cx + 4, headY - 12);
    ctx.lineTo(cx - 8, headY - 5);
    ctx.lineTo(cx - 20, headY - 10);
    ctx.closePath();
    ctx.fillStyle = pal.hair;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = pal.outline;
    ctx.stroke();

    // Eyes & smile
    ctx.fillStyle = pal.outline;
    ctx.beginPath();
    ctx.ellipse(cx - 9, headY + 2, 3.6, 5.2, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 9, headY + 2, 3.6, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, headY + 9, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
}

export function createCharacterTextureSet(npcPalette = null) {
  // No argument = player; an object overrides colors on the resident base palette
  const pal = npcPalette ? { ...NPC_PALETTE, ...npcPalette } : DEFAULT_PALETTE;
  const W = 192;
  const H = 256;

  const makeFrame = (drawFn) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    drawFn(ctx, W / 2, H - 10);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.needsUpdate = true;
    return tex;
  };

  const phases = [0, 0.25, 0.5, 0.75];

  return {
    sideIdle: makeFrame((ctx, cx, by) => drawSideFrame(ctx, cx, by, 0.0, false, pal)),
    sideWalk: phases.map((p) => makeFrame((ctx, cx, by) => drawSideFrame(ctx, cx, by, p, false, pal))),
    sideJump: makeFrame((ctx, cx, by) => drawSideFrame(ctx, cx, by, 0.25, true, pal)),
    frontIdle: makeFrame((ctx, cx, by) => drawFrontBackFrame(ctx, cx, by, 0.0, false, false, pal)),
    frontWalk: phases.map((p) => makeFrame((ctx, cx, by) => drawFrontBackFrame(ctx, cx, by, p, false, false, pal))),
    frontJump: makeFrame((ctx, cx, by) => drawFrontBackFrame(ctx, cx, by, 0.25, true, false, pal)),
    backIdle: makeFrame((ctx, cx, by) => drawFrontBackFrame(ctx, cx, by, 0.0, false, true, pal)),
    backWalk: phases.map((p) => makeFrame((ctx, cx, by) => drawFrontBackFrame(ctx, cx, by, p, false, true, pal))),
    backJump: makeFrame((ctx, cx, by) => drawFrontBackFrame(ctx, cx, by, 0.25, true, true, pal)),
  };
}
