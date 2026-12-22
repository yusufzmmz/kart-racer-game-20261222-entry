// HEDGEHOG TILTWAY — main loop and race state.
// The mechanic: drifting banks (tilts) the whole circuit. Tilt into a corner
// and the bank holds you — more grip, more speed. Tilt past 22° and the Tilt
// Gates open: shortcut ramps beside the road. Over-tilt past 30° against the
// corner and the bank throws you sideways. Every second is a banking choice.

import { RACERS, TRACKS, MODES, TRIALS, ITEMS } from './config.js';
import { SEG_LEN, PLAYER_Z, buildTrack, segmentAt, clamp } from './track.js';
import { initInput, keys, mouse, steerInput, throttleInput, brakeInput, driftInput, itemInput } from './input.js';
import { initAudio, engineSound, sfx, toggleMute } from './audio.js';
import { makeRivals, updateRival, spinRival, rollItem, rankOf, standings, MAX_SPEED } from './racers.js';
import { drawSky, renderWorld, drawKart } from './render.js';
import { drawHud, drawMenu, drawResults, drawPause } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const S = {
  screen: 'menu', racerIdx: 0, trackIdx: 0, modeIdx: 0, trialIdx: 0,
  time: 0, skyOffset: 0, hillOffset: 0, paused: false,
};
let race = null;

function minimapPoints(track) {
  // Integrate curve into a closed-ish loop outline for the minimap.
  let x = 0, y = 0, ang = -Math.PI / 2; const pts = [];
  for (const seg of track.segments) {
    ang += seg.curve * 0.0017;
    x += Math.cos(ang); y += Math.sin(ang);
    if (seg.index % 6 === 0) pts.push([x, y]);
  }
  const end = pts[pts.length - 1], start = pts[0];
  pts.forEach((p, i) => { const f = i / (pts.length - 1); p[0] -= (end[0] - start[0]) * f; p[1] -= (end[1] - start[1]) * f; });
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  return pts.map(([px, py]) => [(px - minX) / (maxX - minX || 1), (py - minY) / (maxY - minY || 1)]);
}

function startRace() {
  const mode = MODES[S.modeIdx];
  const def = mode.id === 'reverse'
    ? { ...TRACKS[S.trackIdx], name: TRACKS[S.trackIdx].name + ' (Reverse)',
        sections: [...TRACKS[S.trackIdx].sections].reverse().map(([len, curve, hill]) => [len, -curve, -hill]) }
    : TRACKS[S.trackIdx];
  const track = buildTrack(def);
  const racer = RACERS[S.racerIdx];
  race = {
    track, mode, racer, minimap: minimapPoints(track),
    position: 0, progress: -SEG_LEN * 18, playerX: -0.45, speed: 0,
    tilt: 0, drifting: false, driftCharge: 0, boost: 0, spin: 0, immune: 0,
    shield: false, kite: 0, gripBoost: 0, item: null, itemCooldown: 0,
    rivals: makeRivals(S.racerIdx, mode.rivals),
    takenBoxes: new Set(), hazards: [], callouts: [], particles: [],
    raceTime: 0, countdown: 3.2, lap: 1, lapStart: 0, lastLapTime: 0,
    rank: mode.rivals + 1, rankAtLapStart: mode.rivals + 1, finished: false, finishTime: 0,
    trial: mode.id === 'tilt' ? TRIALS[S.trialIdx] : null, trialDone: false,
    stats: { driftBoosts: 0, gates: 0, items: 0, spinsCaused: 0, bestBank: 0, bankHold: 0, cleanLap: true, blocked: false, honeyHit: false, topKmh: 0, placesGainedLap: 0 },
    gateCooldown: 0, prevSeg: -1, confetti: 0,
  };
  // Grid: player starts last row, rivals staggered ahead — karts on a grid.
  race.rivals.forEach((rv, i) => { rv.progress = -SEG_LEN * (3 + Math.floor(i / 2) * 4); rv.lane = i % 2 ? 0.45 : -0.45; });
  S.screen = 'race'; S.paused = false;
}

function callout(str, color = '#ffd166') {
  race.callouts.push({ str, color, t: 2.2 });
  if (race.callouts.length > 3) race.callouts.shift();
}

function useItem() {
  const r = race; if (!r.item || r.itemCooldown > 0 || r.spin > 0) return;
  const it = r.item; r.item = null; r.itemCooldown = 0.4;
  const seg = segmentAt(r.track, r.progress);
  if (it.id === 'berry') { r.boost = Math.max(r.boost, 1.6); callout('BERRY BOOST!', '#ef476f'); sfx.boost(); }
  if (it.id === 'star') { r.boost = Math.max(r.boost, 2.6); r.gripBoost = 2.6; callout('STARFRUIT SURGE!', '#ffea00'); sfx.boost(); }
  if (it.id === 'acorn') { r.shield = true; callout('ACORN SHIELD UP', '#8ce0ff'); sfx.pickup(); }
  if (it.id === 'kite') { r.kite = 4; callout('KITE SAIL — GLIDE!', '#4cc9f0'); sfx.gate(); }
  if (it.id === 'leaf') { r.tilt *= 0.25; r.gripBoost = 5; callout('LEAF UMBRELLA — STEADY', '#80b918'); sfx.pickup(); }
  if (it.id === 'pine' || it.id === 'honey') {
    r.hazards.push({ seg: ((seg.index - 4) % r.track.count + r.track.count) % r.track.count, lane: r.playerX, kind: it.id === 'pine' ? 'pine' : 'honey', life: 25 });
    callout(it.id === 'pine' ? 'PINECONE DROPPED!' : 'HONEY SLICK!', it.color); sfx.drift();
  }
  if (it.id === 'clover') {
    r.item = ITEMS.find((x) => x.id === (Math.random() < 0.5 ? 'star' : 'bell'));
    callout(`♣ CLOVER LUCK — ${r.item.name}!`, '#2ee66b'); sfx.pickup();
  }
  if (it.id === 'pebble') {
    const ahead = r.rivals.filter((rv) => rv.progress > r.progress && rv.progress - r.progress < SEG_LEN * 60)
      .sort((a, b) => a.progress - b.progress)[0];
    if (ahead && spinRival(ahead)) { r.stats.spinsCaused++; callout(`◎ PEBBLE HIT — ${ahead.racer.name.split(' ')[0]} SPINS!`, '#adb5bd'); }
    else callout('◎ PEBBLE MISSED', '#adb5bd');
    sfx.bump();
  }
  if (it.id === 'bell') {
    const ahead = r.rivals.filter((rv) => rv.progress > r.progress).sort((a, b) => a.progress - b.progress)[0];
    if (ahead && spinRival(ahead)) { r.stats.spinsCaused++; callout(`BELL CHIME — ${ahead.racer.name.split(' ')[0]} SPINS!`, '#ffd166'); }
    else callout('BELL CHIME — NO ONE AHEAD', '#ffd166');
    sfx.spin();
  }
}

function hitPlayer(why) {
  const r = race;
  if (r.spin > 0 || r.immune > 0) return;
  if (r.shield) { r.shield = false; r.immune = 2; r.stats.blocked = true; callout('SHIELD BLOCKED IT!', '#8ce0ff'); sfx.bump(); return; }
  r.spin = 1.15; r.immune = 2.6; r.stats.cleanLap = false;
  callout(why, '#ef476f'); sfx.spin();
}

function checkTrial() {
  const r = race; if (!r.trial || r.trialDone) return;
  const st = r.stats, id = r.trial.id;
  const done =
    (id === 'bank30' && st.bankHold >= 2) || (id === 'gate2' && st.gates >= 2) ||
    (id === 'drift5' && st.driftBoosts >= 5) || (id === 'item4' && st.items >= 4) ||
    (id === 'spin2' && st.spinsCaused >= 2) || (id === 'clean' && r.lap >= 2 && st.cleanLap) ||
    (id === 'speed' && st.topKmh >= 190) || (id === 'shield' && st.blocked) ||
    (id === 'slick' && st.honeyHit) || (id === 'comeback' && st.placesGainedLap >= 4) ||
    (id === 'podium' && r.finished && r.rank <= 3) || (id === 'winner' && r.finished && r.rank === 1);
  if (done) { r.trialDone = true; callout(`★ TRIAL DONE — ${r.trial.name}`, '#2ee66b'); sfx.gate(); }
}

function updateRace(dt) {
  const r = race;
  r.callouts.forEach((c) => { c.t -= dt; });
  r.callouts = r.callouts.filter((c) => c.t > 0);
  if (r.countdown > 0) {
    const before = Math.ceil(r.countdown);
    r.countdown -= dt;
    if (Math.ceil(r.countdown) !== before && r.countdown > 0) sfx.count(false);
    if (r.countdown <= 0) { r.countdown = 0; callout('GO!', '#2ee66b'); sfx.count(true); }
    return;
  }
  if (!r.finished) r.raceTime += dt;
  const seg = segmentAt(r.track, r.progress + PLAYER_Z);
  const curve = seg.curve;
  const steer = steerInput();
  const speedRatio = r.speed / MAX_SPEED;
  const offRoad = Math.abs(r.playerX) > 1 && r.kite <= 0;

  // --- THE TILT: drifting banks the circuit toward your steer. ---
  const wantDrift = driftInput() && steer !== 0 && speedRatio > 0.32 && r.spin <= 0;
  if (wantDrift) {
    if (!r.drifting) sfx.drift();
    r.drifting = true;
    r.tilt = clamp(r.tilt + steer * dt * 34 * r.racer.grip, -40, 40);
    r.driftCharge += dt;
  } else {
    if (r.drifting && r.driftCharge > 0.55 && r.spin <= 0) {
      r.boost = Math.max(r.boost, 0.7 + Math.min(1.3, r.driftCharge * 0.55));
      r.stats.driftBoosts++; callout('DRIFT BOOST!', '#2ee66b'); sfx.boost();
    }
    r.drifting = false; r.driftCharge = 0;
    r.tilt -= r.tilt * dt * 0.55; // the world settles back toward level
  }
  const banked = Math.abs(r.tilt) >= 10 && Math.sign(r.tilt) === Math.sign(curve) && Math.abs(curve) > 0.6;
  const overTilt = Math.abs(r.tilt) > 30 && Math.sign(r.tilt) !== Math.sign(curve) && Math.abs(curve) > 1.5;
  r.stats.bestBank = Math.max(r.stats.bestBank, Math.abs(r.tilt));
  if (Math.abs(r.tilt) >= 30) r.stats.bankHold += dt; else r.stats.bankHold = 0;

  // --- Speed: banked corners hold speed, off-road and over-tilt bleed it. ---
  let top = MAX_SPEED * r.racer.top * (banked ? 1.1 : 1) * (r.boost > 0 ? 1.28 : 1);
  if (offRoad) top *= 0.42;
  if (r.spin > 0) { r.spin -= dt; top = 0; }
  if (throttleInput() || r.boost > 0) r.speed += MAX_SPEED * dt * 0.34 * r.racer.accel * (r.boost > 0 ? 1.7 : 1);
  else r.speed -= MAX_SPEED * dt * 0.16;
  if (brakeInput()) r.speed -= MAX_SPEED * dt * 0.85;
  if (r.drifting) r.speed -= MAX_SPEED * dt * 0.045;
  r.speed = clamp(r.speed, 0, Math.max(top, r.speed - MAX_SPEED * dt * (offRoad ? 1.5 : 0.55)));
  if (r.boost > 0) r.boost -= dt;
  if (r.kite > 0) r.kite -= dt;
  if (r.gripBoost > 0) r.gripBoost -= dt;
  if (r.immune > 0) r.immune -= dt;
  if (r.itemCooldown > 0) r.itemCooldown -= dt;
  if (r.gateCooldown > 0) r.gateCooldown -= dt;

  // --- Steering: centrifugal push, cancelled by a matching bank. ---
  const grip = r.racer.grip * (banked ? 1.45 : 1) * (r.gripBoost > 0 ? 1.3 : 1);
  const dx = dt * 2.1 * speedRatio * grip;
  if (r.spin <= 0) r.playerX += steer * dx;
  const centrifugal = curve * speedRatio * dt * 0.62 * (banked ? 0.22 : 1);
  r.playerX -= centrifugal;
  if (overTilt) { r.playerX += Math.sign(r.tilt) * dt * 1.15; if (!r.warnedTilt) { callout('OVER-TILT — SLIDING!', '#ef476f'); r.warnedTilt = true; } }
  else r.warnedTilt = false;
  r.playerX = clamp(r.playerX, -2.4, 2.4);
  if (offRoad && speedRatio > 0.3 && Math.random() < 0.5) spawnParticle('dust');

  const prevProgress = r.progress;
  r.progress += r.speed * dt;
  r.position = ((r.progress % r.track.length) + r.track.length) % r.track.length;
  S.skyOffset += curve * speedRatio * dt * 900;
  S.hillOffset = seg.p1.world.y / 90;
  const kmh = (r.speed / MAX_SPEED) * 176 * (r.boost > 0 ? 1.14 : 1);
  r.stats.topKmh = Math.max(r.stats.topKmh, kmh);
  r.kmh = kmh;

  // --- Lap / finish ---
  const lapNow = Math.floor(Math.max(0, r.progress) / r.track.length) + 1;
  if (lapNow > r.lap && !r.finished) {
    r.lastLapTime = r.raceTime - r.lapStart; r.lapStart = r.raceTime;
    r.stats.placesGainedLap = Math.max(r.stats.placesGainedLap, r.rankAtLapStart - r.rank);
    r.rankAtLapStart = r.rank;
    if (lapNow > r.mode.laps) {
      r.finished = true; r.finishTime = r.raceTime; r.confetti = 3;
      sfx.finish();
      setTimeout(() => { if (race === r) S.screen = 'results'; }, 2600);
    } else {
      callout(lapNow === r.mode.laps ? 'FINAL LAP!' : `LAP ${lapNow} — ${r.lastLapTime.toFixed(1)}s`, '#a8dadc');
      r.takenBoxes.clear();
    }
    r.lap = lapNow;
  }

  // --- Item crates ---
  if (r.mode.items && !r.item) {
    for (const lane of seg.boxes) {
      const key = seg.index + ':' + lane;
      if (!r.takenBoxes.has(key) && Math.abs(r.playerX - lane) < 0.42 && speedRatio > 0.15) {
        r.takenBoxes.add(key);
        r.item = rollItem(r.rank, r.rivals.length + 1);
        r.stats.items++;
        callout(`${r.item.icon} ${r.item.name}!`, r.item.color); sfx.pickup();
      }
    }
  }
  if ((itemInput() || mouse.clicked) && S.screen === 'race') useItem();
  mouse.clicked = false;

  // --- Tilt Gates: bank hard, take the ramp, skip a chunk of road. ---
  if (seg.gate && r.gateCooldown <= 0 && Math.abs(r.tilt) >= 22 && Math.sign(r.playerX) === seg.gate && Math.abs(r.playerX) > 0.72) {
    r.progress += SEG_LEN * 26; r.gateCooldown = 6; r.stats.gates++;
    r.boost = Math.max(r.boost, 1.1);
    callout('TILT GATE SHORTCUT! +26', '#2ee66b'); sfx.gate();
    spawnParticle('stars');
  }

  // --- Hazards ---
  for (const hz of r.hazards) {
    hz.life -= dt;
    if (hz.seg === seg.index && Math.abs(r.playerX - hz.lane) < 0.4 && !hz.hitPlayer) {
      hz.hitPlayer = true;
      if (hz.kind === 'pine') hitPlayer('PINECONE — YOU SPIN!');
      else { r.speed *= 0.45; callout('HONEY — STUCK!', '#faa307'); }
    }
    for (const rv of r.rivals) {
      const rvSeg = segmentAt(r.track, rv.progress);
      if (rvSeg.index === hz.seg && Math.abs(rv.lane - hz.lane) < 0.4 && !hz['hit' + rv.idx]) {
        hz['hit' + rv.idx] = true;
        if (hz.kind === 'pine' && spinRival(rv)) { r.stats.spinsCaused++; callout(`${rv.racer.name.split(' ')[0]} HIT YOUR PINECONE!`, '#2ee66b'); }
        if (hz.kind === 'honey') { rv.speed *= 0.4; r.stats.honeyHit = true; callout(`${rv.racer.name.split(' ')[0]} STUCK IN HONEY!`, '#faa307'); }
      }
    }
  }
  r.hazards = r.hazards.filter((h) => h.life > 0);

  // --- Rivals + bumps ---
  for (const rv of r.rivals) {
    updateRival(rv, dt, r.track, r.progress, S.time);
    if (!rv.finished && rv.progress >= r.track.length * r.mode.laps) rv.finished = r.raceTime;
    const dz = rv.progress - r.progress;
    if (Math.abs(dz) < SEG_LEN * 0.9 && Math.abs(rv.lane - r.playerX) < 0.34 && speedRatio > 0.2) {
      if (r.speed > rv.speed * 1.12 && r.boost > 0) {
        if (spinRival(rv)) { r.stats.spinsCaused++; callout(`BOOST BUMP — ${rv.racer.name.split(' ')[0]} SPINS!`, '#2ee66b'); sfx.bump(); }
      } else if (r.spin <= 0) {
        r.speed = Math.min(r.speed, rv.speed * 0.92);
        r.playerX += (r.playerX < rv.lane ? -1 : 1) * dt * 2.4;
        if (!r.bumpWarned) { callout('BUMP!', '#ffd166'); sfx.bump(); r.bumpWarned = true; setTimeout(() => { r.bumpWarned = false; }, 900); }
      }
    }
  }
  r.rank = rankOf(r.progress, r.rivals);
  if (r.confetti > 0) { r.confetti -= dt; spawnParticle('confetti'); }
  updateParticles(dt);
  checkTrial();
  engineSound(speedRatio, r.tilt, true);
  void prevProgress;
}

function spawnParticle(kind) {
  const r = race; if (!r || r.particles.length > 220) return;
  r.particles.push({
    kind, x: W / 2 + (Math.random() - 0.5) * 260, y: H - 120 + Math.random() * 60,
    vx: (Math.random() - 0.5) * 160, vy: kind === 'confetti' ? -220 - Math.random() * 180 : -40 - Math.random() * 80,
    t: 1.4, color: ['#ffd166', '#ef476f', '#2ee66b', '#4cc9f0', '#ff8fab'][Math.floor(Math.random() * 5)],
  });
}
function updateParticles(dt) {
  for (const p of race.particles) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'confetti' ? 330 : -30) * dt; }
  race.particles = race.particles.filter((p) => p.t > 0);
}

function drawRace() {
  const r = race;
  ctx.save();
  // The frame itself rolls a few degrees with the bank.
  ctx.translate(W / 2, H / 2); ctx.rotate((-r.tilt * Math.PI) / 180 * 0.16); ctx.translate(-W / 2, -H / 2);
  drawSky(ctx, W, H, r.track, S.skyOffset, S.hillOffset);
  const state = {
    track: r.track, position: r.position, playerProgress: r.progress, playerX: r.playerX, tilt: r.tilt,
    rivals: r.rivals, takenBoxes: r.takenBoxes, hazards: r.hazards, time: S.time,
  };
  renderWorld(ctx, W, H, state);
  ctx.restore();
  // Player kart, big at bottom centre; bounce + drift smoke.
  const bounce = Math.sin(S.time * 22) * (r.speed / MAX_SPEED) * 3;
  if (r.drifting) {
    ctx.fillStyle = 'rgba(240,240,240,0.5)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.arc(W / 2 + (Math.random() - 0.5) * 300, H - 92 + Math.random() * 26, 16 + Math.random() * 22, 0, 7); ctx.fill();
    }
  }
  drawKart(ctx, W / 2, H - 44 + bounce, 228, r.racer, {
    steer: steerInput(), spin: r.spin > 0 ? r.spin : 0,
    shield: r.shield, boost: r.boost > 0,
  });
  for (const p of r.particles) {
    ctx.globalAlpha = clamp(p.t, 0, 1); ctx.fillStyle = p.kind === 'dust' ? 'rgba(210,190,150,0.7)' : p.color;
    if (p.kind === 'confetti') ctx.fillRect(p.x, p.y, 9, 13);
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'stars' ? 6 : 13, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  const seg = segmentAt(r.track, r.progress + PLAYER_Z);
  const mapDots = [{ x: 0, y: 0, color: r.racer.color, you: true }];
  const frac = ((r.progress % r.track.length) + r.track.length) % r.track.length / r.track.length;
  const at = (f) => r.minimap[Math.floor(f * r.minimap.length) % r.minimap.length];
  mapDots[0].x = at(frac)[0]; mapDots[0].y = at(frac)[1];
  for (const rv of r.rivals) {
    const f = ((rv.progress % r.track.length) + r.track.length) % r.track.length / r.track.length;
    mapDots.push({ x: at(f)[0], y: at(f)[1], color: rv.racer.color, you: false });
  }
  drawHud(ctx, W, H, {
    rank: r.rank, field: r.rivals.length + 1, lap: r.lap, laps: r.mode.laps,
    raceTime: r.raceTime, trackName: r.track.def.name, modeName: r.mode.name,
    tilt: r.tilt, curve: seg.curve, drifting: r.drifting, kmh: r.kmh || 0,
    boosting: r.boost > 0, item: r.item, shield: r.shield, kite: r.kite,
    minimap: r.minimap, mapDots, callouts: r.callouts, countdown: r.countdown,
    trial: r.trial, trialDone: r.trialDone, wrongWay: false,
  });
  if (r.finished && S.screen === 'race') {
    ctx.font = 'bold 54px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166';
    ctx.fillText(r.rank === 1 ? '🏁 FIRST ACROSS THE LINE!' : '🏁 FINISH!', W / 2, H * 0.3);
  }
  if (S.paused) drawPause(ctx, W, H);
}

// --- Menu input ---
let menuCooldown = 0;
function updateMenu(dt) {
  menuCooldown -= dt;
  if (menuCooldown > 0) return;
  const move = (fn) => { fn(); sfx.select(); menuCooldown = 0.16; };
  if (keys['arrowleft'] || keys['a']) move(() => { S.racerIdx = (S.racerIdx + RACERS.length - 1) % RACERS.length; });
  else if (keys['arrowright'] || keys['d']) move(() => { S.racerIdx = (S.racerIdx + 1) % RACERS.length; });
  else if (keys['arrowup']) move(() => { S.trackIdx = (S.trackIdx + TRACKS.length - 1) % TRACKS.length; });
  else if (keys['arrowdown']) move(() => { S.trackIdx = (S.trackIdx + 1) % TRACKS.length; });
  else if (keys['q']) move(() => { S.trialIdx = (S.trialIdx + TRIALS.length - 1) % TRIALS.length; });
  else if (keys['w']) move(() => { S.trialIdx = (S.trialIdx + 1) % TRIALS.length; });
  for (let i = 0; i < 5; i++) if (keys[String(i + 1)]) move(() => { S.modeIdx = i; });
  if (mouse.clicked) {
    // Click a racer card / track / mode, else start.
    const { x, y } = mouse; let hit = false;
    RACERS.forEach((_, i) => { if (x > 44 + i * 150 && x < 182 + i * 150 && y > 194 && y < 362) { S.racerIdx = i; hit = true; } });
    TRACKS.forEach((_, i) => { const tx = 44 + (i % 4) * 226, ty = 404 + Math.floor(i / 4) * 62; if (x > tx && x < tx + 214 && y > ty && y < ty + 54) { S.trackIdx = i; hit = true; } });
    MODES.forEach((_, i) => { const ty = 404 + i * 50; if (x > 980 && x < 1236 && y > ty && y < ty + 44) { S.modeIdx = i; hit = true; } });
    mouse.clicked = false;
    if (!hit) startRace(); else sfx.select();
  }
}

initInput(canvas, (key) => {
  initAudio();
  if (key === 'm' || key === 'M') toggleMute();
  if (S.screen === 'menu' && key === 'Enter') startRace();
  else if (S.screen === 'results' && key === 'Enter') startRace();
  else if ((S.screen === 'results' || S.screen === 'race') && key === 'Escape') { S.screen = 'menu'; engineSound(0, 0, false); }
  else if (S.screen === 'race' && (key === 'p' || key === 'P')) S.paused = !S.paused;
  else if (S.screen === 'menu' && key === 'Tab') { S.modeIdx = (S.modeIdx + 1) % MODES.length; }
});

// --- Staged screenshots (?shot=1..4): real renders of this game's own code. ---
function stageShot(n) {
  if (n === 3) { S.screen = 'menu'; S.modeIdx = 3; S.trialIdx = 1; return; }
  S.racerIdx = 0; S.trackIdx = n === 2 ? 1 : 0; S.modeIdx = 0;
  startRace();
  const r = race;
  r.countdown = 0;
  if (n === 1) { // Grid: 8 karts under the start gantry, lap counter live.
    r.progress = -SEG_LEN * 18; r.position = ((r.progress % r.track.length) + r.track.length) % r.track.length; r.speed = MAX_SPEED * 0.34; r.kmh = 60;
    r.raceTime = 0.4; r.rank = 8; r.item = ITEMS[0];
    callout('8 KARTS ON THE GRID — GO!', '#2ee66b');
  } else if (n === 2) { // Mid-race: hard bank, gate open, item held, rivals ahead.
    r.progress = SEG_LEN * 136; r.position = ((r.progress % r.track.length) + r.track.length) % r.track.length;
    r.speed = MAX_SPEED * 0.94; r.kmh = 188; r.tilt = 31; r.drifting = true; r.boost = 1;
    r.playerX = 0.55; r.raceTime = 74.6; r.lap = 2; r.rank = 3; r.item = ITEMS[5]; r.shield = true;
    r.rivals.forEach((rv, i) => { rv.progress = r.progress + SEG_LEN * [15, 27, 43, -18, -34, 62, -52][i]; rv.lane = [-0.4, 0.35, -0.1, 0.4, -0.5, 0.1, 0.5][i]; rv.speed = MAX_SPEED * 0.8; });
    callout('BANKED +31° — GATE OPEN!', '#2ee66b');
    callout('♪ BELL CHIME READY', '#ffd166');
  } else if (n === 4) { // Finish: crossing first, confetti, results ready.
    r.progress = r.track.length * 3 - SEG_LEN * 6; r.position = ((r.progress % r.track.length) + r.track.length) % r.track.length;
    r.speed = MAX_SPEED * 0.9; r.kmh = 172; r.tilt = 18; r.boost = 1;
    r.raceTime = 168.4; r.lap = 3; r.rank = 1; r.finished = true; r.finishTime = 168.4; r.confetti = 2;
    r.rivals.forEach((rv, i) => { rv.progress = r.progress - SEG_LEN * (14 + i * 11); rv.lane = [-0.4, 0.4, -0.15, 0.2, -0.5, 0.5, 0][i]; rv.finished = 171 + i * 3.2; });
    r.stats = { driftBoosts: 9, gates: 3, items: 6, spinsCaused: 2, bestBank: 36, bankHold: 0, cleanLap: true, blocked: true, honeyHit: true, topKmh: 196, placesGainedLap: 5 };
    for (let i = 0; i < 90; i++) spawnParticle('confetti');
    race.particles.forEach((p) => { p.y = 90 + Math.random() * 380; p.x = 140 + Math.random() * (W - 280); });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  S.time += dt;
  if (shot) {
    // Frozen staged scene: render once, signal readiness.
    if (!S.shotDone) {
      stageShot(Number(shot));
      if (S.screen === 'menu') drawMenu(ctx, W, H, S, 1.2); else drawRace();
      S.shotDone = true; window.__shotReady = true;
    }
    requestAnimationFrame(frame); return;
  }
  if (S.screen === 'menu') { updateMenu(dt); drawMenu(ctx, W, H, S, S.time); }
  else if (S.screen === 'race') { if (!S.paused) updateRace(dt); drawRace(); }
  else if (S.screen === 'results') {
    drawRace();
    drawResults(ctx, W, H, {
      rank: race.rank, trackName: race.track.def.name, modeName: race.mode.name,
      raceTime: race.finishTime || race.raceTime, standings: standings(race, race.rivals),
      stats: race.stats, trial: race.trial, trialDone: race.trialDone,
    });
  }
  requestAnimationFrame(frame);
}
window.__tiltway = { S, get race() { return race; }, startRace };
requestAnimationFrame(frame);
