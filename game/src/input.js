// Keyboard + mouse input. Arrows/WASD drive, Shift/Space drifts (and tilts
// the circuit), E or click uses the held item, P pauses, M mutes.

export const keys = {};
export const mouse = { x: 0, y: 0, down: false, clicked: false };

export function initInput(canvas, onAny) {
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys[e.key.toLowerCase()]) onAny?.(e.key);
    keys[e.key.toLowerCase()] = true;
  });
  addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', () => { mouse.down = true; mouse.clicked = true; onAny?.('click'); });
  addEventListener('mouseup', () => { mouse.down = false; });
}

export const steerInput = () =>
  (keys['arrowleft'] || keys['a'] ? -1 : 0) + (keys['arrowright'] || keys['d'] ? 1 : 0);
export const throttleInput = () => (keys['arrowup'] || keys['w'] ? 1 : 0);
export const brakeInput = () => (keys['arrowdown'] || keys['s'] ? 1 : 0);
export const driftInput = () => !!(keys['shift'] || keys[' ']);
export const itemInput = () => !!(keys['e'] || keys['x']);
