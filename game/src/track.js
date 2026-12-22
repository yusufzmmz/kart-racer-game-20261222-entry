// Track building + pseudo-3D projection. A track is a loop of segments;
// each segment knows its curve, height and where its Tilt Gate sits.

export const SEG_LEN = 200;
export const ROAD_W = 2100;
export const CAM_H = 1150;
export const CAM_DEPTH = 0.84;
export const DRAW_DIST = 96;
export const PLAYER_Z = CAM_H * CAM_DEPTH;

export function buildTrack(def) {
  const segments = [];
  let y = 0;
  const add = (curve, dy) => {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { x: 0, y, z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { x: 0, y: y + dy, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], boxes: [], gate: 0, fog: 0, clip: 0, looped: false,
    });
    y += dy;
  };
  for (const [len, curve, hill] of def.sections) {
    const enter = Math.floor(len / 3), leave = len - enter * 2;
    for (let i = 0; i < enter; i++) add(curve * (i / enter), (hill * SEG_LEN / 18) * (i / enter));
    for (let i = 0; i < leave; i++) add(curve, hill * SEG_LEN / 18);
    for (let i = 0; i < enter; i++) add(curve * (1 - i / enter), (hill * SEG_LEN / 18) * (1 - i / enter));
  }
  // Close the height loop smoothly back to the start line.
  const drift = y / segments.length;
  let acc = 0;
  for (const s of segments) { s.p1.world.y -= acc; acc += drift; s.p2.world.y -= acc; }
  const total = segments.length;
  // Scenery + item rows + Tilt Gates, placed by rule so every track reads fair.
  let lastGate = -999;
  for (let i = 0; i < total; i++) {
    const s = segments[i];
    if (i % 4 === 0) s.sprites.push({ side: -1, off: 2.6 + ((i * 37) % 10) / 6, kind: i % 44 === 0 ? 'sign' : 'tree', seed: i });
    if (i % 4 === 2) s.sprites.push({ side: 1, off: 2.6 + ((i * 53) % 10) / 6, kind: i % 16 === 2 ? 'lamp' : 'tree', seed: i + 7 });
    if (i > 30 && i % 46 === 0) s.boxes.push(-0.55, 0, 0.55);
    if (i > 60 && Math.abs(s.curve) > 2.8 && i - lastGate > 78) {
      for (let k = 0; k < 3 && i + k < total; k++) segments[i + k].gate = s.curve > 0 ? 1 : -1;
      lastGate = i;
    }
  }
  segments[0].start = true; segments[1].start = true;
  return { def, segments, length: total * SEG_LEN, count: total };
}

export function segmentAt(track, z) {
  const n = track.count;
  const idx = Math.floor((((z % track.length) + track.length) % track.length) / SEG_LEN) % n;
  return track.segments[idx];
}

export function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + (p.screen.scale * p.camera.x * width) / 2);
  p.screen.y = Math.round(height / 2 - (p.screen.scale * p.camera.y * height) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_W * width) / 2);
}

export function overlap(x1, w1, x2, w2, pct = 1) {
  const half = pct / 2;
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const fmtTime = (s) => {
  if (!isFinite(s)) return '--:--.-';
  const m = Math.floor(s / 60), sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, '0')}`;
};
