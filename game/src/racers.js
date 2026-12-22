// Rival karts: each has a named driver, a lane habit and a temper. They slow
// for curves, hunt item rows, rubber-band gently, and spin exactly once when
// hit — then they are briefly untouchable, so a hit never chains.

import { RACERS, ITEMS } from './config.js';
import { SEG_LEN, segmentAt, clamp } from './track.js';

export const MAX_SPEED = SEG_LEN * 62;

export function makeRivals(playerIdx, count) {
  const rivals = [];
  let slot = 0;
  for (let i = 0; i < RACERS.length && rivals.length < count; i++) {
    if (i === playerIdx) continue;
    const r = RACERS[i];
    rivals.push({
      racer: r, idx: i,
      progress: -((slot % 4) * SEG_LEN * 3 + Math.floor(slot / 4) * SEG_LEN * 6) - SEG_LEN * 2,
      lane: slot % 2 === 0 ? -0.45 : 0.45,
      laneGoal: slot % 2 === 0 ? -0.45 : 0.45,
      speed: 0, topSpeed: MAX_SPEED * (0.86 + r.top * 0.1),
      spin: 0, immune: 0, wobble: slot * 1.7, finished: 0, itemTimer: 6 + slot * 3,
    });
    slot++;
  }
  return rivals;
}

export function updateRival(rv, dt, track, playerProgress, time) {
  if (rv.spin > 0) { rv.spin -= dt; rv.speed = Math.max(0, rv.speed - MAX_SPEED * dt * 1.6); }
  else {
    const seg = segmentAt(track, rv.progress + SEG_LEN * 14);
    const curveSlow = 1 - Math.min(0.34, Math.abs(seg.curve) * 0.045);
    const gap = playerProgress - rv.progress;
    const rubber = clamp(1 + gap / (SEG_LEN * 260), 0.93, 1.09);
    const goal = rv.topSpeed * curveSlow * rubber;
    rv.speed += clamp(goal - rv.speed, -MAX_SPEED * dt * 0.9, MAX_SPEED * dt * 0.32);
    if (Math.floor(time * 2 + rv.wobble) % 9 === 0) rv.laneGoal = Math.sin(time * 0.35 + rv.wobble) * 0.62;
    rv.lane += clamp(rv.laneGoal - rv.lane, -dt * 0.55, dt * 0.55);
  }
  if (rv.immune > 0) rv.immune -= dt;
  rv.progress += rv.speed * dt;
  rv.itemTimer -= dt;
}

// One spin, never a chain: returns true when the hit lands.
export function spinRival(rv) {
  if (rv.spin > 0 || rv.immune > 0) return false;
  rv.spin = 1.15; rv.immune = 2.6;
  return true;
}

export function rollItem(position, fieldSize, rand = Math.random) {
  // Comeback weighting: the back of the field draws the strong items.
  const back = fieldSize > 1 ? (position - 1) / (fieldSize - 1) : 0;
  const pool = ITEMS.map((it) => {
    let w = 10;
    if (it.id === 'star' || it.id === 'bell') w = 3 + back * 17;
    if (it.id === 'berry' || it.id === 'kite') w = 7 + back * 8;
    if (it.id === 'acorn' || it.id === 'leaf') w = 13 - back * 6;
    return { it, w };
  });
  let sum = pool.reduce((a, p) => a + p.w, 0), roll = rand() * sum;
  for (const p of pool) { roll -= p.w; if (roll <= 0) return p.it; }
  return ITEMS[0];
}

export function rankOf(progress, rivals) {
  let rank = 1;
  for (const rv of rivals) if (rv.progress > progress) rank++;
  return rank;
}

export function standings(player, rivals) {
  const rows = [{ name: player.racer.name, color: player.racer.color, progress: player.progress, you: true, time: player.finishTime }];
  for (const rv of rivals) rows.push({ name: rv.racer.name, color: rv.racer.color, progress: rv.progress, you: false, time: rv.finished });
  return rows.sort((a, b) => b.progress - a.progress);
}
