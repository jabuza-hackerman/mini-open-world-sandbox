// Centralized keyboard, mouse-wheel & right-click camera-orbit input controller.

export class Controls {
  constructor(canvas = null) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.wheelDelta = 0;
    this.enabled = true;

    this.isRightDragging = false;
    this.activePointerId = null;
    this.lastPointerX = 0;
    this.lastPointerY = 0;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;

    const isEditableTarget = (el) => {
      if (!el || !el.tagName) return false;
      const tag = el.tagName.toUpperCase();
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
    };

    this._endDrag = () => {
      if (this.canvas && this.activePointerId !== null && typeof this.canvas.releasePointerCapture === 'function') {
        try {
          if (this.canvas.hasPointerCapture?.(this.activePointerId)) {
            this.canvas.releasePointerCapture(this.activePointerId);
          }
        } catch {
          // Ignore if capture already released
        }
      }
      this.isRightDragging = false;
      this.activePointerId = null;
    };

    this._onKeyDown = (e) => {
      const code = e.code;
      if (isEditableTarget(e.target)) return;

      // Modifier shortcuts (Ctrl/Cmd/Alt) can swallow keyup events — clear held movement keys safely
      if (code === 'MetaLeft' || code === 'MetaRight' || e.ctrlKey || e.metaKey || e.altKey) {
        this.keys.clear();
        this.justPressed.clear();
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!e.repeat && !this.keys.has(code)) {
        this.justPressed.add(code);
      }
      this.keys.add(code);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.reset();
    };

    this._onVisibilityChange = () => {
      if (document.hidden) {
        this.reset();
      }
    };

    this._onPageHide = () => {
      this.reset();
    };

    this._onContextMenu = (e) => {
      e.preventDefault();
    };

    this._onWindowContextMenu = (e) => {
      // If a browser context menu fires while movement keys are held outside the canvas, clear stale state
      if (this.canvas && e.target !== this.canvas && !isEditableTarget(e.target)) {
        this.reset();
      }
    };

    this._onPointerDown = (e) => {
      if (!this.enabled || e.button !== 2) return;
      if (this.canvas && e.target !== this.canvas) return;
      this.isRightDragging = true;
      this.activePointerId = e.pointerId;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (this.canvas && typeof this.canvas.setPointerCapture === 'function') {
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore environments disallowing capture
        }
      }
    };

    this._onPointerMove = (e) => {
      if (!this.isRightDragging) return;
      if (typeof e.buttons === 'number' && (e.buttons & 2) === 0) {
        this._endDrag();
        return;
      }
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      // Guard against huge OS pointer-warping spikes
      this.lookDeltaX += Math.max(-120, Math.min(120, dx));
      this.lookDeltaY += Math.max(-120, Math.min(120, dy));
    };

    this._onPointerUp = (e) => {
      if (this.isRightDragging && (e.button === 2 || e.pointerId === this.activePointerId)) {
        this._endDrag();
      }
    };

    this._onPointerCancel = () => {
      this._endDrag();
    };

    this._onWheel = (e) => {
      if (!this.enabled) return;
      this.wheelDelta += Math.sign(e.deltaY);
    };

    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    window.addEventListener('pagehide', this._onPageHide);
    window.addEventListener('contextmenu', this._onWindowContextMenu);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerCancel);
    window.addEventListener('wheel', this._onWheel, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibilityChange);

    if (this.canvas) {
      this.canvas.addEventListener('contextmenu', this._onContextMenu);
      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      this.canvas.addEventListener('lostpointercapture', this._onPointerCancel);
    }
  }

  reset() {
    this.keys.clear();
    this.justPressed.clear();
    this.wheelDelta = 0;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    this._endDrag();
  }

  isDown(code) {
    return this.keys.has(code);
  }

  consumePress(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  consumeWheel() {
    const d = this.wheelDelta;
    this.wheelDelta = 0;
    return d;
  }

  consumeLookDelta() {
    const dx = this.lookDeltaX;
    const dy = this.lookDeltaY;
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
    return { dx, dy };
  }

  getMoveAxes() {
    let x = 0;
    let z = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  isSprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  isJumpHeld() {
    return this.keys.has('Space');
  }

  clearFrame() {
    this.justPressed.clear();
    this.lookDeltaX = 0;
    this.lookDeltaY = 0;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    window.removeEventListener('pagehide', this._onPageHide);
    window.removeEventListener('contextmenu', this._onWindowContextMenu);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerCancel);
    window.removeEventListener('wheel', this._onWheel);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    if (this.canvas) {
      this.canvas.removeEventListener('contextmenu', this._onContextMenu);
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      this.canvas.removeEventListener('lostpointercapture', this._onPointerCancel);
    }
  }
}
