// input.js — keyboard and mouse for STAR SALVAGE.
// One job: turn raw browser events into a small, frame-stable snapshot the
// world reads every update. Keys answer the same frame they are pressed.
// One-shot actions (confirm, restart, pause, a fire tap) are latched in a
// `tapped` set when the key goes down, so even a press-and-release inside
// a single frame is never lost; held movement stays on the live key set.

export function createInput(canvas) {
  const keys = new Set();
  const tapped = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false };

  const KEYMAP = {
    ArrowUp: 'up',
    KeyW: 'up',
    ArrowDown: 'down',
    KeyS: 'down',
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'fire',
    Enter: 'confirm',
    KeyR: 'restart',
    KeyP: 'pause',
    Escape: 'pause',
  };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (!event.repeat) {
      keys.add(action);
      tapped.add(action);
    }
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action !== undefined) keys.delete(action);
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onMouseMove(event) {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onMouseDown(event) {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
    event.preventDefault();
  }

  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  // Keep the tug still when the window loses focus mid-flight.
  window.addEventListener('blur', () => keys.clear());

  // Take one latched tap of `action` (or a still-held key) and forget it.
  function consume(action) {
    if (tapped.has(action)) {
      tapped.delete(action);
      return true;
    }
    if (keys.has(action)) {
      keys.delete(action);
      return true;
    }
    return false;
  }

  return {
    // Held actions, live this frame.
    held(action) {
      return keys.has(action);
    },
    get mouse() {
      return mouse;
    },
    // Steer vector from the held movement keys, normalised.
    steer() {
      let x = 0;
      let y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    // True while the fire key or the mouse button is held, or a tap landed.
    firing() {
      return keys.has('fire') || tapped.has('fire') || mouse.down;
    },
    // Forget a fire tap once its bolt has flown (held fire keeps firing).
    consumeFireTap() {
      tapped.delete('fire');
    },
    // True once after a click; cleared by endFrame().
    clicked() {
      return mouse.clicked;
    },
    // One-shot consumers: true once per press, even for a sub-frame tap.
    consumeRestart() {
      return consume('restart');
    },
    consumeConfirm() {
      return consume('confirm');
    },
    consumePause() {
      return consume('pause');
    },
    // Call at the end of every frame to clear one-shot state.
    endFrame() {
      mouse.clicked = false;
      tapped.clear();
    },
  };
}
