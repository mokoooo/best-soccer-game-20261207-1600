// input.js — keyboard and mouse state, kept as one small object the game loop
// reads each frame. Keys are tracked by their code (KeyW, ArrowUp, Space...)
// so WASD and the arrow keys both work, and the mouse gives a pass target.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseDownEdge: false, // true only on the frame the button went down
    mouseDownRight: false,
    mouseDownRightEdge: false,
    clicked: false, // any mouse click this frame (used by menus)
    pressed: new Set(), // keys pressed this frame only
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPoint(event);
    input.mouseX = point.x;
    input.mouseY = point.y;
    if (event.button === 0) {
      input.mouseDown = true;
      input.mouseDownEdge = true;
      input.clicked = true;
    }
    if (event.button === 2) {
      input.mouseDownRight = true;
      input.mouseDownRightEdge = true;
    }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
    if (event.button === 2) input.mouseDownRight = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

// Read the movement keys as a unit vector: WASD or the arrow keys.
export function readMoveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  const length = Math.hypot(x, y);
  if (length === 0) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
}

export function isSprinting(input) {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}

export function passPressed(input) {
  return input.pressed.has('Space') || input.mouseDownEdge;
}

export function shootPressed(input) {
  return input.pressed.has('KeyX') || input.mouseDownRightEdge;
}

export function tacklePressed(input) {
  return input.pressed.has('KeyC');
}

export function switchPressed(input) {
  return input.pressed.has('KeyQ') || input.pressed.has('Tab');
}

export function startPressed(input) {
  return input.pressed.has('Enter') || input.clicked;
}

export function restartPressed(input) {
  return input.pressed.has('KeyR') || input.clicked;
}

export function mutePressed(input) {
  return input.pressed.has('KeyM');
}

// Call at the end of every frame so edge-triggered presses fire exactly once.
export function endFrameInput(input) {
  input.pressed.clear();
  input.mouseDownEdge = false;
  input.mouseDownRightEdge = false;
  input.clicked = false;
}
