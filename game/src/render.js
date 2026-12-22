// World rendering: sky, banked pseudo-3D road, scenery, item crates, Tilt
// Gates and karts. The whole frame rolls with the circuit tilt, so banking
// the world is something you see, not just a number.

import { SEG_LEN, DRAW_DIST, PLAYER_Z, CAM_H, ROAD_W, segmentAt, project, clamp } from './track.js';

export function drawSky(ctx, W, H, track, skyOffset, hillOffset) {
  const def = track.def;
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, def.sky[0]); g.addColorStop(1, def.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Sun / moon disc + drifting cloud puffs.
  ctx.fillStyle = 'rgba(255,244,200,0.95)';
  ctx.beginPath(); ctx.arc(W * 0.78 - skyOffset * 0.12, H * 0.16, 42, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 331 - skyOffset * (0.25 + i * 0.03)) % (W + 260) + W + 260) % (W + 260) - 130;
    const cy = 46 + (i % 3) * 44 + hillOffset * 0.1;
    for (const [dx, dy, r] of [[0, 0, 34], [36, 6, 26], [-36, 8, 24]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, 7); ctx.fill();
    }
  }
  // Far ridge silhouette, two layers.
  for (const [par, col, base, amp] of [[0.35, def.far, H * 0.52, 66], [0.6, shade(def.far, -22), H * 0.58, 44]]) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H * 0.62);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin((x + skyOffset * par) * 0.006)) * amp - Math.sin((x + skyOffset * par) * 0.017) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H * 0.62); ctx.closePath(); ctx.fill();
  }
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, W, H, def, seg, x1, y1, w1, x2, y2, w2) {
  const alt = Math.floor(seg.index / 6) % 2;
  ctx.fillStyle = def.ground[0]; ctx.fillRect(0, y2, W, y1 - y2);
  const r1 = w1 / 7, r2 = w2 / 7;
  poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, def.rumble[alt]);
  poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, def.rumble[alt]);
  poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, seg.start ? '#3a3a3a' : def.road[alt]);
  if (seg.start) { // chequered start / finish line
    const cells = 8;
    for (let i = 0; i < cells; i++) {
      ctx.fillStyle = i % 2 ? '#111' : '#fff';
      const ax1 = x1 - w1 + (2 * w1 * i) / cells, ax2 = x1 - w1 + (2 * w1 * (i + 1)) / cells;
      const bx1 = x2 - w2 + (2 * w2 * i) / cells, bx2 = x2 - w2 + (2 * w2 * (i + 1)) / cells;
      poly(ctx, ax1, y1, ax2, y1, bx2, y2, bx1, y2, ctx.fillStyle);
    }
  } else if (alt === 0) {
    for (const lane of [-0.34, 0.34]) {
      const lw1 = w1 * 0.018, lw2 = w2 * 0.018;
      poly(ctx, x1 + w1 * lane - lw1, y1, x1 + w1 * lane + lw1, y1,
        x2 + w2 * lane + lw2, y2, x2 + w2 * lane - lw2, y2, 'rgba(255,255,255,0.75)');
    }
  }
}

function drawScenery(ctx, kind, x, y, s, seed) {
  ctx.save(); ctx.translate(x, y);
  if (kind === 'pine') {
    ctx.fillStyle = '#6b4226'; ctx.fillRect(-0.05 * s, -0.5 * s, 0.1 * s, 0.5 * s);
    ctx.fillStyle = seed % 2 ? '#2d6a4f' : '#1b4332';
    for (const [ty, tw] of [[-1.5, 0.62], [-1.15, 0.8], [-0.78, 0.98]]) {
      ctx.beginPath(); ctx.moveTo(0, ty * s); ctx.lineTo(-tw * s / 2, (ty + 0.62) * s); ctx.lineTo(tw * s / 2, (ty + 0.62) * s); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'lantern') {
    ctx.fillStyle = '#3d405b'; ctx.fillRect(-0.035 * s, -1.25 * s, 0.07 * s, 1.25 * s);
    const g = ctx.createRadialGradient(0, -1.35 * s, 2, 0, -1.35 * s, 0.5 * s);
    g.addColorStop(0, 'rgba(255,209,102,0.95)'); g.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -1.35 * s, 0.5 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(-0.13 * s, -1.5 * s, 0.26 * s, 0.3 * s);
  } else if (kind === 'orchard') {
    ctx.fillStyle = '#7f4f24'; ctx.fillRect(-0.06 * s, -0.7 * s, 0.12 * s, 0.7 * s);
    ctx.fillStyle = seed % 2 ? '#588157' : '#74a35a';
    ctx.beginPath(); ctx.arc(0, -1.05 * s, 0.55 * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#e63946';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(Math.sin(seed + i * 2.4) * 0.4 * s, (-1.05 + Math.cos(seed + i * 1.9) * 0.35) * s, 0.055 * s, 0, 7); ctx.fill(); }
  } else if (kind === 'rock') {
    ctx.fillStyle = seed % 2 ? '#8d99ae' : '#6c757d';
    ctx.beginPath(); ctx.moveTo(-0.55 * s, 0); ctx.lineTo(-0.25 * s, -0.95 * s); ctx.lineTo(0.2 * s, -1.25 * s); ctx.lineTo(0.55 * s, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f1faee'; ctx.beginPath(); ctx.moveTo(-0.08 * s, -1.08 * s); ctx.lineTo(0.2 * s, -1.25 * s); ctx.lineTo(0.36 * s, -0.88 * s); ctx.closePath(); ctx.fill();
  } else if (kind === 'dune') {
    ctx.fillStyle = '#2a9d8f'; ctx.fillRect(-0.07 * s, -1.1 * s, 0.14 * s, 1.1 * s);
    ctx.fillRect(-0.34 * s, -0.85 * s, 0.12 * s, 0.45 * s); ctx.fillRect(-0.34 * s, -0.85 * s, 0.3 * s, 0.12 * s);
    ctx.fillRect(0.22 * s, -0.65 * s, 0.12 * s, 0.4 * s); ctx.fillRect(0.05 * s, -0.65 * s, 0.29 * s, 0.12 * s);
    ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(0, -1.16 * s, 0.09 * s, 0, 7); ctx.fill();
  } else if (kind === 'mushroom') {
    ctx.fillStyle = '#e9e4d8'; ctx.fillRect(-0.11 * s, -0.62 * s, 0.22 * s, 0.62 * s);
    ctx.fillStyle = seed % 2 ? '#9d4edd' : '#4361ee';
    ctx.beginPath(); ctx.arc(0, -0.6 * s, 0.58 * s, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(Math.sin(seed + i * 2.1) * 0.36 * s, (-0.78 - Math.abs(Math.cos(seed + i)) * 0.3) * s, 0.06 * s, 0, 7); ctx.fill(); }
  } else { // sign
    ctx.fillStyle = '#6b4226'; ctx.fillRect(-0.04 * s, -0.9 * s, 0.08 * s, 0.9 * s);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(-0.42 * s, -1.28 * s, 0.84 * s, 0.4 * s);
    ctx.fillStyle = '#22223b'; ctx.font = `bold ${Math.max(8, 0.26 * s)}px system-ui`; ctx.textAlign = 'center';
    ctx.fillText(seed % 3 === 0 ? 'TILT!' : seed % 3 === 1 ? 'BANK →' : '← BANK', 0, -0.98 * s);
  }
  ctx.restore();
}

export function drawKart(ctx, x, y, s, racer, opts = {}) {
  const { steer = 0, spin = 0, shield = false, boost = false, name = '', you = false, face = false } = opts;
  ctx.save(); ctx.translate(x, y);
  if (spin > 0) ctx.rotate(Math.sin(spin * 14) * 0.9);
  ctx.rotate(steer * 0.1);
  // shadow + wheels
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 0, 0.62 * s, 0.13 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#191919';
  for (const [wx, wy, wr] of [[-0.52, -0.1, 0.2], [0.52, -0.1, 0.2], [-0.42, -0.34, 0.14], [0.42, -0.34, 0.14]]) {
    ctx.beginPath(); ctx.arc(wx * s, wy * s, wr * s, 0, 7); ctx.fill();
    ctx.fillStyle = '#d9d9d9'; ctx.beginPath(); ctx.arc(wx * s, wy * s, wr * 0.45 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#191919';
  }
  if (boost) {
    ctx.fillStyle = 'rgba(255,150,40,0.9)';
    for (const fx of [-0.22, 0.22]) {
      ctx.beginPath(); ctx.moveTo((fx - 0.1) * s, -0.08 * s); ctx.lineTo(fx * s, 0.42 * s); ctx.lineTo((fx + 0.1) * s, -0.08 * s); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,230,120,0.95)';
    for (const fx of [-0.22, 0.22]) {
      ctx.beginPath(); ctx.moveTo((fx - 0.05) * s, -0.08 * s); ctx.lineTo(fx * s, 0.24 * s); ctx.lineTo((fx + 0.05) * s, -0.08 * s); ctx.closePath(); ctx.fill();
    }
  }
  // body
  ctx.fillStyle = racer.color;
  ctx.beginPath();
  ctx.moveTo(-0.55 * s, -0.12 * s); ctx.quadraticCurveTo(-0.58 * s, -0.52 * s, -0.3 * s, -0.56 * s);
  ctx.lineTo(0.3 * s, -0.56 * s); ctx.quadraticCurveTo(0.58 * s, -0.52 * s, 0.55 * s, -0.12 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = racer.trim; ctx.fillRect(-0.55 * s, -0.3 * s, 1.1 * s, 0.1 * s);
  ctx.fillStyle = shade(racer.color, -45); ctx.beginPath(); ctx.roundRect(-0.3 * s, -0.74 * s, 0.6 * s, 0.24 * s, 0.09 * s); ctx.fill(); // seat back
  // driver head with animal ears / spikes
  const hy = -0.92 * s;
  ctx.fillStyle = '#f2c99a';
  if (racer.animal === 'hedgehog') {
    ctx.fillStyle = '#7f4f24';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + i * 0.14);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 0.2 * s, hy - Math.sin(a) * 0.2 * s);
      ctx.lineTo(Math.cos(a) * 0.42 * s, hy - Math.sin(a) * 0.42 * s);
      ctx.lineTo(Math.cos(a + 0.18) * 0.2 * s, hy - Math.sin(a + 0.18) * 0.2 * s); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#f2c99a';
  } else {
    const ear = racer.animal === 'hare' ? 0.5 : racer.animal === 'fox' || racer.animal === 'ferret' ? 0.34 : 0.22;
    ctx.fillStyle = shade(racer.color, -20);
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 0.1 * s, hy - 0.14 * s);
      ctx.lineTo(side * 0.24 * s, hy - (0.14 + ear) * s); ctx.lineTo(side * 0.3 * s, hy - 0.1 * s); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#f2c99a';
  }
  ctx.beginPath(); ctx.arc(0, hy, 0.24 * s, 0, 7); ctx.fill();
  ctx.fillStyle = racer.color; // helmet band
  ctx.beginPath(); ctx.arc(0, hy - 0.03 * s, 0.25 * s, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(0.25 * s, hy - 0.05 * s); ctx.lineTo(-0.25 * s, hy - 0.05 * s); ctx.closePath(); ctx.fill();
  if (face) {
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(-0.09 * s, hy + 0.02 * s, 0.032 * s, 0, 7); ctx.arc(0.09 * s, hy + 0.02 * s, 0.032 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = Math.max(1.5, 0.03 * s);
    ctx.beginPath(); ctx.arc(0, hy + 0.07 * s, 0.1 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else { // back of the helmet: dome + centre stripe, as rivals see it
    ctx.fillStyle = racer.color;
    ctx.beginPath(); ctx.arc(0, hy, 0.25 * s, 0, 7); ctx.fill();
    ctx.fillStyle = racer.trim; ctx.fillRect(-0.055 * s, hy - 0.25 * s, 0.11 * s, 0.5 * s);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(-0.1 * s, hy - 0.12 * s, 0.07 * s, 0.11 * s, -0.5, 0, 7); ctx.fill();
  }
  if (shield) {
    ctx.strokeStyle = 'rgba(140,220,255,0.9)'; ctx.lineWidth = Math.max(2, 0.045 * s);
    ctx.beginPath(); ctx.arc(0, -0.55 * s, 0.68 * s, 0, 7); ctx.stroke();
    ctx.fillStyle = 'rgba(140,220,255,0.13)'; ctx.beginPath(); ctx.arc(0, -0.55 * s, 0.68 * s, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (name && s > 46) {
    ctx.font = `bold ${clamp(s * 0.19, 11, 22)}px system-ui`; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(name).width + 14;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 1.62 * s, w, clamp(s * 0.3, 17, 30), 8); ctx.fill();
    ctx.fillStyle = you ? '#ffd166' : '#fff';
    ctx.fillText(name, x, y - 1.62 * s + clamp(s * 0.22, 13, 22));
  }
}

function drawItemCrate(ctx, x, y, s, time, taken) {
  if (taken) return;
  const bob = Math.sin(time * 4 + x * 0.01) * 0.08 * s;
  ctx.save(); ctx.translate(x, y + bob); ctx.rotate(Math.sin(time * 2.2) * 0.16);
  const g = ctx.createRadialGradient(0, -0.4 * s, 2, 0, -0.4 * s, 0.85 * s);
  g.addColorStop(0, 'rgba(255,209,102,0.55)'); g.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -0.4 * s, 0.85 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff8fab'; ctx.fillRect(-0.34 * s, -0.78 * s, 0.68 * s, 0.68 * s);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, 0.07 * s); ctx.strokeRect(-0.34 * s, -0.78 * s, 0.68 * s, 0.68 * s);
  ctx.fillStyle = '#fff'; ctx.font = `bold ${0.52 * s}px system-ui`; ctx.textAlign = 'center';
  ctx.fillText('?', 0, -0.24 * s);
  ctx.restore();
}

function drawGate(ctx, x, y, w, side, open) {
  const gx = x + side * w * 1.28, gw = w * 0.62, gh = w * 0.85;
  ctx.save();
  ctx.strokeStyle = open ? '#2ee66b' : 'rgba(255,255,255,0.65)';
  ctx.lineWidth = Math.max(3, w * 0.045);
  if (open) { ctx.shadowColor = '#2ee66b'; ctx.shadowBlur = 24; }
  ctx.beginPath();
  ctx.moveTo(gx - gw / 2, y); ctx.lineTo(gx - gw / 2, y - gh);
  ctx.quadraticCurveTo(gx, y - gh * 1.32, gx + gw / 2, y - gh);
  ctx.lineTo(gx + gw / 2, y); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = open ? '#2ee66b' : 'rgba(20,20,30,0.72)';
  const label = open ? 'GATE OPEN!' : 'TILT GATE';
  ctx.font = `bold ${clamp(w * 0.16, 10, 30)}px system-ui`; ctx.textAlign = 'center';
  const tw = ctx.measureText(label).width + 16;
  ctx.beginPath(); ctx.roundRect(gx - tw / 2, y - gh * 1.52, tw, clamp(w * 0.24, 16, 40), 8); ctx.fill();
  ctx.fillStyle = open ? '#0b2e16' : '#fff';
  ctx.fillText(label, gx, y - gh * 1.52 + clamp(w * 0.18, 12, 29));
  ctx.restore();
}

// Renders the road + everything on it. Returns projected segment lookup.
export function renderWorld(ctx, W, H, state) {
  const { track, position, playerX, tilt } = state;
  const base = segmentAt(track, position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSeg = segmentAt(track, position + PLAYER_Z);
  const playerPct = ((position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  let maxY = H, x = 0, dx = -(base.curve * basePct);
  const projected = new Map();

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(base.index + n) % track.count];
    seg.looped = seg.index < base.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2) * 0.55;
    seg.clip = maxY;
    const camZ = position - (seg.looped ? track.length : 0);
    project(seg.p1, playerX * ROAD_W - x, playerY + CAM_H, camZ, W, H);
    project(seg.p2, playerX * ROAD_W - x - dx, playerY + CAM_H, camZ, W, H);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= PLAYER_Z || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawSegment(ctx, W, H, track.def, seg,
      seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w);
    projected.set(seg.index, seg);
    maxY = seg.p1.screen.y;
  }
  // Sprites, crates, gates and rival karts, far to near.
  for (let n = DRAW_DIST - 1; n > 0; n--) {
    const seg = track.segments[(base.index + n) % track.count];
    if (!projected.has(seg.index)) continue;
    const scale = seg.p1.screen.scale;
    const clipY = seg.clip;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, clipY); ctx.clip();
    for (const spr of seg.sprites) {
      const sx = seg.p1.screen.x + scale * spr.side * spr.off * ROAD_W * W / 2;
      drawScenery(ctx, spr.kind === 'tree' ? track.def.scenery : spr.kind, sx, seg.p1.screen.y, Math.min(seg.p1.screen.w * 0.8, 320), spr.seed);
    }
    if (seg.start && seg.p1.screen.w > 90 && seg.p1.screen.w < 760) {
      const gx = seg.p1.screen.x, gy = seg.p1.screen.y, gw = seg.p1.screen.w;
      ctx.fillStyle = '#22223b';
      ctx.fillRect(gx - gw * 1.12, gy - gw * 0.78, gw * 0.07, gw * 0.78);
      ctx.fillRect(gx + gw * 1.05, gy - gw * 0.78, gw * 0.07, gw * 0.78);
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.roundRect(gx - gw * 1.12, gy - gw * 0.98, gw * 2.24, gw * 0.24, 8); ctx.fill();
      ctx.fillStyle = '#22223b'; ctx.font = `bold ${Math.max(11, gw * 0.15)}px system-ui`; ctx.textAlign = 'center';
      ctx.fillText('★ ' + track.def.name.toUpperCase() + ' ★', gx, gy - gw * 0.8);
    }
    if (seg.gate && seg.p1.screen.w < 560) drawGate(ctx, seg.p1.screen.x, seg.p1.screen.y, Math.min(seg.p1.screen.w, 300), seg.gate, Math.abs(tilt) >= 22);
    for (const lane of seg.boxes) {
      const taken = state.takenBoxes.has(seg.index + ':' + lane);
      drawItemCrate(ctx, seg.p1.screen.x + lane * seg.p1.screen.w, seg.p1.screen.y, Math.min(seg.p1.screen.w * 0.3, 120), state.time, taken);
    }
    for (const hz of state.hazards) {
      if (hz.seg !== seg.index) continue;
      const hx = seg.p1.screen.x + hz.lane * seg.p1.screen.w, hw = seg.p1.screen.w * 0.3;
      ctx.fillStyle = hz.kind === 'honey' ? 'rgba(250,163,7,0.85)' : '#386641';
      ctx.beginPath(); ctx.ellipse(hx, seg.p1.screen.y, hw, hw * 0.3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `bold ${clamp(hw * 0.5, 9, 26)}px system-ui`; ctx.textAlign = 'center';
      ctx.fillText(hz.kind === 'honey' ? 'HONEY' : '▲', hx, seg.p1.screen.y - hw * 0.32);
    }
    ctx.restore();
  }
  // Rival karts sorted far to near by progress.
  const visible = state.rivals
    .map((rv) => ({ rv, dz: rv.progress - (state.playerProgress + PLAYER_Z) }))
    .filter((v) => v.dz > -SEG_LEN * 2 && v.dz < SEG_LEN * DRAW_DIST)
    .sort((a, b) => b.dz - a.dz);
  for (const { rv, dz } of visible) {
    const seg = segmentAt(track, rv.progress);
    const pct = ((rv.progress % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const src = projected.get(seg.index);
    if (!src) continue;
    const sx = src.p1.screen.x + (src.p2.screen.x - src.p1.screen.x) * pct + rv.lane * src.p1.screen.w;
    const sy = src.p1.screen.y + (src.p2.screen.y - src.p1.screen.y) * pct;
    const s = clamp(src.p1.screen.w * 0.3, 4, 190);
    if (sy > seg.clip + s) continue;
    drawKart(ctx, sx, sy, s, rv.racer, {
      spin: rv.spin > 0 ? rv.spin : 0,
      name: dz < SEG_LEN * 42 ? rv.racer.name.split(' ')[0] : '',
    });
  }
  return { playerSeg, playerY };
}
