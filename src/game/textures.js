// Procedural minimal flat-color CanvasTextures for signs, vending machines & props.
import * as THREE from 'three';

function makeCanvas(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createMiniMartSignTexture() {
  return makeCanvas(512, 160, (ctx, w, h) => {
    // Cream sign backing
    ctx.fillStyle = '#f3ebd4';
    ctx.fillRect(0, 0, w, h);

    // Subtle orange/teal stripe accent along left/right edges
    ctx.fillStyle = '#36959d';
    ctx.fillRect(0, 0, w, 18);
    ctx.fillStyle = '#de7c3b';
    ctx.fillRect(0, h - 18, w, 18);

    // Crisp dark border
    ctx.strokeStyle = '#344148';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    // Bold storefront title
    ctx.fillStyle = '#2d7c84';
    ctx.font = '900 80px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MINI MART', w / 2, h / 2 + 3);
  });
}

export function createAwningStripeTexture(c1 = '#38979f', c2 = '#f3ead2', c3 = '#e07b3c') {
  return makeCanvas(256, 64, (ctx, w, h) => {
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, w, h * 0.42);
    ctx.fillStyle = c2;
    ctx.fillRect(0, h * 0.42, w, h * 0.24);
    ctx.fillStyle = c3;
    ctx.fillRect(0, h * 0.66, w, h * 0.34);
  });
}

export function createVendingTexture(accent = '#3593d3', body = '#dce6ef') {
  return makeCanvas(160, 260, (ctx, w, h) => {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, h);

    // Outer frame rim
    ctx.strokeStyle = '#2b3946';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    // Top display glass
    ctx.fillStyle = body;
    ctx.fillRect(18, 22, w - 36, 128);
    ctx.strokeStyle = '#324250';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 22, w - 36, 128);

    // Stylized rows of colorful low-poly drink cans
    const palette = accent === '#3593d3'
      ? ['#4ec4e8', '#3c8ce0', '#f4f8fc', '#7bd37b']
      : ['#f05f54', '#f2aa3d', '#f7ece6', '#e0713b'];

    for (let r = 0; r < 3; r++) {
      const y = 36 + r * 38;
      // Shelf line
      ctx.fillStyle = '#536270';
      ctx.fillRect(22, y + 26, w - 44, 5);
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = palette[(r + c) % palette.length];
        ctx.fillRect(28 + c * 27, y + 4, 18, 22);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(31 + c * 27, y + 6, 4, 16);
      }
    }

    // Coin panel
    ctx.fillStyle = '#293542';
    ctx.fillRect(104, 162, 34, 30);
    ctx.fillStyle = '#9ee295';
    ctx.fillRect(110, 168, 22, 8);

    // Pickup tray
    ctx.fillStyle = '#232e39';
    ctx.fillRect(20, 198, w - 40, 42);
    ctx.fillStyle = '#40505f';
    ctx.fillRect(28, 206, w - 56, 10);
  });
}

export function createGasSignTexture() {
  return makeCanvas(256, 96, (ctx, w, h) => {
    ctx.fillStyle = '#e07b3c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f3ebd3';
    ctx.fillRect(0, 18, w, h - 36);
    ctx.fillStyle = '#2d4558';
    ctx.font = '900 44px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUN GAS', w / 2, h / 2 + 2);
  });
}

export function createStopSignTexture() {
  return makeCanvas(192, 192, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = 82;
    const cx = w / 2;
    const cy = h / 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 8) + (i * Math.PI) / 4;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = '#cc413d';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#f7f8fa';
    ctx.stroke();

    ctx.fillStyle = '#f7f8fa';
    ctx.font = '900 48px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('STOP', cx, cy + 2);
  });
}

export function createParkSignTexture() {
  return makeCanvas(256, 112, (ctx, w, h) => {
    ctx.fillStyle = '#735035';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#4e3522';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#f3e5c3';
    ctx.font = '900 32px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OAK PARK', w / 2, h / 2);
  });
}

export function createBeachSignTexture() {
  return makeCanvas(288, 112, (ctx, w, h) => {
    ctx.fillStyle = '#38979f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f2e8cf';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px "Trebuchet MS", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUNSET BEACH', w / 2, h / 2);
  });
}

export function createStoreWindowTexture() {
  return makeCanvas(256, 160, (ctx, w, h) => {
    // Cool teal-slate reflective glass
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#4f6d7f');
    grad.addColorStop(1, '#314654');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle interior warm shelf silhouettes
    ctx.fillStyle = '#a4875e';
    ctx.fillRect(18, 92, 92, 60);
    ctx.fillStyle = '#c2a679';
    ctx.fillRect(138, 84, 96, 68);
    ctx.fillStyle = '#e07b3c';
    ctx.fillRect(26, 98, 22, 16);
    ctx.fillStyle = '#6ec37f';
    ctx.fillRect(54, 98, 22, 16);
    ctx.fillStyle = '#4aa3df';
    ctx.fillRect(82, 98, 20, 16);

    // Diagonal comic shine streak
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(68, 0);
    ctx.lineTo(18, h);
    ctx.lineTo(-10, h);
    ctx.closePath();
    ctx.fill();

    // Mullions
    ctx.strokeStyle = '#364147';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
  });
}

export function createGasPumpFrontTexture() {
  return makeCanvas(128, 192, (ctx, w, h) => {
    ctx.fillStyle = '#eee7d5';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#df7636';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#25323e';
    ctx.fillRect(18, 60, w - 36, 44);
    ctx.fillStyle = '#8fe0a1';
    ctx.font = '800 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('$3.49', w / 2, 88);
    ctx.fillStyle = '#475563';
    ctx.fillRect(28, 122, w - 56, 46);
  });
}
