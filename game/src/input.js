// VEIN RUSH — input.js
// Keyboard and mouse, kept separate from the game rules so the track logic
// never reads the DOM directly. The game polls `consume()` each frame for
// the actions that happened since the last frame.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    // Actions queued since the last consume(): 'left' | 'right' | 'pause' |
    // 'restart' | 'start' | 'steer' (with .rail) | 'mute'.
    this.queue = [];
    // Latest pointer x in canvas coordinates, or null when never moved.
    this.pointerX = null;
    // True while the pointer is held down over the canvas.
    this.pointerDown = false;
    this._attach();
  }

  _attach() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          this.queue.push({ type: 'left' });
          e.preventDefault();
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.queue.push({ type: 'right' });
          e.preventDefault();
          break;
        case 'KeyP':
          this.queue.push({ type: 'pause' });
          break;
        case 'KeyR':
          this.queue.push({ type: 'restart' });
          break;
        case 'Enter':
        case 'Space':
          this.queue.push({ type: 'start' });
          e.preventDefault();
          break;
        case 'KeyM':
          this.queue.push({ type: 'mute' });
          break;
        default:
          break;
      }
    });

    const toCanvasX = (clientX) => {
      const rect = this.canvas.getBoundingClientRect();
      return ((clientX - rect.left) / rect.width) * this.canvas.width;
    };

    this.canvas.addEventListener('pointermove', (e) => {
      this.pointerX = toCanvasX(e.clientX);
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDown = true;
      this.pointerX = toCanvasX(e.clientX);
      this.queue.push({ type: 'click', x: this.pointerX });
    });
    window.addEventListener('pointerup', () => {
      this.pointerDown = false;
    });
  }

  /** Take and clear the queued actions. */
  consume() {
    const out = this.queue;
    this.queue = [];
    return out;
  }
}
