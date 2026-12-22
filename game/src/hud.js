// HUD + screens: the tilt gauge is the hero — a big bank meter that reads at
// thumbnail size — plus lap/position, item slot, minimap, callouts, the
// garage menu (8 racers, 6 tracks, 4 modes, 12 trials) and results.

import { RACERS, TRACKS, MODES, TRIALS, SCALE_LINE } from './config.js';
import { clamp, fmtTime } from './track.js';
import { drawKart, shade } from './render.js';

function panel(ctx, x, y, w, h, fill = 'rgba(16,18,32,0.78)') {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui`; ctx.textAlign = align; ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawTiltGauge(ctx, W, tilt, curve, drifting) {
  const cx = W / 2, cy = 110, r = 70;
  panel(ctx, cx - 150, 14, 300, 128);
  text(ctx, 'CIRCUIT TILT', cx, 40, 17, '#ffd166', 'center');
  ctx.save(); ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, r, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  const banked = Math.abs(tilt) >= 10 && Math.sign(tilt) === Math.sign(curve) && Math.abs(curve) > 0.6;
  const danger = Math.abs(tilt) > 30 && Math.sign(tilt) !== Math.sign(curve) && Math.abs(curve) > 1.5;
  ctx.strokeStyle = danger ? '#ef476f' : banked ? '#2ee66b' : '#ffd166';
  const a0 = Math.PI * 1.5, a1 = a0 + (tilt / 40) * Math.PI * 0.42;
  ctx.beginPath(); ctx.arc(0, 0, r, Math.min(a0, a1), Math.max(a0, a1)); ctx.stroke();
  ctx.rotate((tilt * Math.PI) / 180);
  ctx.fillStyle = '#fff'; ctx.fillRect(-52, -4, 104, 8);
  ctx.fillStyle = '#e2543e'; ctx.beginPath(); ctx.arc(0, -13, 10, 0, 7); ctx.fill();
  ctx.restore();
  const label = danger ? 'OVER-TILT! SLIDE!' : banked ? 'BANKED! GRIP +' : Math.abs(tilt) >= 22 ? 'GATE OPEN!' : drifting ? 'TILTING…' : 'DRIFT TO TILT';
  text(ctx, `${tilt >= 0 ? '+' : ''}${Math.round(tilt)}°  ${label}`, cx, 136, 21,
    danger ? '#ff8fab' : banked || Math.abs(tilt) >= 22 ? '#2ee66b' : '#fff', 'center');
}

export function drawHud(ctx, W, H, s) {
  // Position + lap, top-left, huge.
  panel(ctx, 16, 14, 218, 118);
  text(ctx, `${s.rank}${['st', 'nd', 'rd'][s.rank - 1] || 'th'} / ${s.field}`, 34, 72, 52, s.rank === 1 ? '#ffd166' : '#fff');
  text(ctx, `LAP ${Math.min(s.lap, s.laps)} / ${s.laps}`, 34, 108, 27, '#a8dadc');
  // Clock + track, top-right.
  panel(ctx, W - 250, 14, 234, 118);
  text(ctx, fmtTime(s.raceTime), W - 34, 64, 40, '#fff', 'right');
  text(ctx, s.trackName.toUpperCase(), W - 34, 94, 19, '#ffd166', 'right');
  text(ctx, s.modeName, W - 34, 118, 17, '#cdd6f4', 'right', 'normal');
  drawTiltGauge(ctx, W, s.tilt, s.curve, s.drifting);
  // Speed, bottom-right.
  panel(ctx, W - 232, H - 116, 216, 100);
  text(ctx, `${Math.round(s.kmh)}`, W - 120, H - 44, 58, s.boosting ? '#2ee66b' : '#fff', 'right');
  text(ctx, 'km/h', W - 38, H - 44, 24, '#a8dadc', 'right');
  if (s.boosting) text(ctx, 'BOOST!', W - 38, H - 82, 22, '#2ee66b', 'right');
  // Item slot, bottom-left.
  panel(ctx, 16, H - 132, 216, 116);
  text(ctx, 'ITEM  [E / CLICK]', 34, H - 104, 16, '#ffd166');
  if (s.item) {
    ctx.fillStyle = s.item.color; ctx.beginPath(); ctx.roundRect(34, H - 94, 52, 52, 10); ctx.fill();
    text(ctx, s.item.icon, 60, H - 56, 34, '#fff', 'center');
    text(ctx, s.item.name, 98, H - 66, 20, '#fff');
    text(ctx, s.item.blurb, 34, H - 26, 14.5, '#cdd6f4', 'left', 'normal');
  } else {
    text(ctx, '— drive through a ? crate —', 34, H - 58, 17, '#8d99ae', 'left', 'normal');
  }
  if (s.shield) text(ctx, '⬟ SHIELD UP', 34, H - 140, 19, '#8ce0ff');
  if (s.kite > 0) text(ctx, `✦ KITE ${s.kite.toFixed(0)}s`, 150, H - 140, 19, '#4cc9f0');
  drawMinimap(ctx, W, H, s);
  if (s.trial) {
    panel(ctx, 16, 146, 330, 56);
    text(ctx, `★ ${s.trial.name}`, 32, 172, 19, '#ffd166');
    text(ctx, s.trial.goal + (s.trialDone ? '  ✓ DONE' : ''), 32, 194, 15.5, s.trialDone ? '#2ee66b' : '#e8eaf6', 'left', 'normal');
  }
  // Callouts stack, centre.
  s.callouts.forEach((c, i) => {
    const a = clamp(c.t / 0.5, 0, 1);
    ctx.globalAlpha = a;
    text(ctx, c.str, W / 2, H * 0.385 + i * 46, 40, c.color, 'center');
    ctx.globalAlpha = 1;
  });
  if (s.countdown > 0) {
    const n = Math.ceil(s.countdown);
    text(ctx, s.countdown <= 0.0 ? 'GO!' : String(n), W / 2, H * 0.52, 130, '#ffd166', 'center');
  }
  if (s.wrongWay) text(ctx, '⚠ WRONG WAY', W / 2, H * 0.62, 42, '#ef476f', 'center');
}

function drawMinimap(ctx, W, H, s) {
  const mx = W - 196, my = H - 300, mw = 164, mh = 164;
  panel(ctx, mx, my, mw, mh, 'rgba(16,18,32,0.66)');
  const pts = s.minimap;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { const x = mx + 14 + p[0] * (mw - 28), y = my + 14 + p[1] * (mh - 28); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.closePath(); ctx.stroke();
  for (const d of s.mapDots) {
    ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.arc(mx + 14 + d.x * (mw - 28), my + 14 + d.y * (mh - 28), d.you ? 7 : 5, 0, 7); ctx.fill();
    if (d.you) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  }
  text(ctx, s.trackName, mx + mw / 2, my + mh - 8, 13.5, '#cdd6f4', 'center');
}

export function drawMenu(ctx, W, H, s, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1d3557'); g.addColorStop(0.6, '#2a6f5e'); g.addColorStop(1, '#17301f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,244,200,0.9)'; ctx.beginPath(); ctx.arc(W * 0.88, 84, 40, 0, 7); ctx.fill();
  text(ctx, 'HEDGEHOG TILTWAY', W / 2, 74, 62, '#ffd166', 'center');
  text(ctx, 'Drift — and the whole circuit tilts. Bank corners for grip, open Tilt Gates, cross first.', W / 2, 110, 22, '#e8f6ff', 'center', 'normal');
  text(ctx, SCALE_LINE, W / 2, 140, 20, '#a8dadc', 'center');
  // Racer cards
  text(ctx, '1 · PICK YOUR RACER  (← →)', 44, 182, 20, '#fff');
  RACERS.forEach((r, i) => {
    const x = 44 + i * 150, y = 194, sel = i === s.racerIdx;
    panel(ctx, x, y, 138, 168, sel ? 'rgba(255,209,102,0.92)' : 'rgba(16,18,32,0.78)');
    drawKart(ctx, x + 69, y + 104, 92, r, { steer: Math.sin(time * 2 + i) * 0.4, face: true });
    text(ctx, r.name, x + 69, y + 132, 15.5, sel ? '#22223b' : '#fff', 'center');
    text(ctx, r.trait, x + 69, y + 154, 13.5, sel ? '#5a4a1f' : '#a8dadc', 'center', 'normal');
  });
  // Track + mode columns
  text(ctx, '2 · TRACK  (↑ ↓)', 44, 392, 20, '#fff');
  TRACKS.forEach((t, i) => {
    const x = 44 + (i % 4) * 226, y = 404 + Math.floor(i / 4) * 62, sel = i === s.trackIdx;
    panel(ctx, x, y, 214, 54, sel ? 'rgba(255,209,102,0.92)' : 'rgba(16,18,32,0.78)');
    ctx.fillStyle = t.sky[0]; ctx.beginPath(); ctx.roundRect(x + 8, y + 8, 40, 38, 8); ctx.fill();
    ctx.fillStyle = t.ground[0]; ctx.fillRect(x + 8, y + 30, 40, 16);
    text(ctx, t.name, x + 56, y + 27, 17.5, sel ? '#22223b' : '#fff');
    text(ctx, t.place, x + 56, y + 47, 13.5, sel ? '#5a4a1f' : '#a8dadc', 'left', 'normal');
  });
  text(ctx, '3 · MODE  (Tab / 1-5)', 980, 392, 20, '#fff');
  MODES.forEach((m, i) => {
    const y = 404 + i * 50, sel = i === s.modeIdx;
    panel(ctx, 980, y, 256, 44, sel ? 'rgba(255,209,102,0.92)' : 'rgba(16,18,32,0.78)');
    text(ctx, m.name, 996, y + 21, 18, sel ? '#22223b' : '#fff');
    text(ctx, m.blurb, 996, y + 38, 12.5, sel ? '#5a4a1f' : '#a8dadc', 'left', 'normal');
  });
  // Trials strip
  panel(ctx, 44, 540, 892, 104);
  text(ctx, '12 TILT TRIALS — pick one in Tilt Trials mode (Q / W):', 62, 568, 18, '#ffd166');
  TRIALS.forEach((t, i) => {
    const x = 62 + (i % 4) * 222, y = 596 + Math.floor(i / 4) * 24;
    const sel = s.modeIdx === 3 && i === s.trialIdx;
    text(ctx, `${sel ? '▶' : '★'} ${t.name}`, x, y, 16, sel ? '#2ee66b' : '#e8eaf6', 'left', sel ? 'bold' : 'normal');
  });
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'ENTER / CLICK — START RACE', W / 2, H - 14, 27, '#ffd166', 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'WASD drive · SHIFT drift-tilt', 980, 668, 15, '#cdd6f4', 'left', 'normal');
  text(ctx, 'E item · P pause · M mute', 980, 692, 15, '#cdd6f4', 'left', 'normal');
}

export function drawResults(ctx, W, H, s) {
  ctx.fillStyle = 'rgba(10,12,24,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 74, 660, 560, 'rgba(16,18,32,0.92)');
  const won = s.rank === 1;
  text(ctx, won ? '🏆 YOU CROSS FIRST!' : `FINISH — ${s.rank}${['st', 'nd', 'rd'][s.rank - 1] || 'th'} PLACE`, W / 2, 142, 44, won ? '#ffd166' : '#fff', 'center');
  text(ctx, `${s.trackName} · ${s.modeName} · ${fmtTime(s.raceTime)}`, W / 2, 180, 21, '#a8dadc', 'center', 'normal');
  s.standings.forEach((row, i) => {
    const y = 232 + i * 44;
    if (row.you) { ctx.fillStyle = 'rgba(255,209,102,0.2)'; ctx.beginPath(); ctx.roundRect(W / 2 - 300, y - 30, 600, 40, 10); ctx.fill(); }
    ctx.fillStyle = row.color; ctx.beginPath(); ctx.arc(W / 2 - 262, y - 10, 13, 0, 7); ctx.fill();
    text(ctx, `${i + 1}.  ${row.name}${row.you ? '  (YOU)' : ''}`, W / 2 - 232, y, 24, row.you ? '#ffd166' : '#fff');
    text(ctx, row.time ? fmtTime(row.time) : 'racing…', W / 2 + 282, y, 21, '#cdd6f4', 'right', 'normal');
  });
  const st = s.stats;
  text(ctx, `Drift boosts ${st.driftBoosts} · Tilt Gates ${st.gates} · Items ${st.items} · Spins caused ${st.spinsCaused} · Best bank ${Math.round(st.bestBank)}°`, W / 2, 604, 19, '#e8eaf6', 'center', 'normal');
  if (s.trial) text(ctx, `★ ${s.trial.name}: ${s.trialDone ? '✓ DONE' : 'not yet — ' + s.trial.goal}`, W / 2, 632, 19, s.trialDone ? '#2ee66b' : '#ff8fab', 'center');
  text(ctx, 'ENTER — race again · ESC — garage', W / 2, H - 30, 24, '#ffd166', 'center');
}

export function drawPause(ctx, W, H) {
  ctx.fillStyle = 'rgba(10,12,24,0.6)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 20, 64, '#ffd166', 'center');
  text(ctx, 'P resume · ESC garage · WASD drive · SHIFT drift-tilt · E item', W / 2, H / 2 + 30, 22, '#fff', 'center', 'normal');
}
export { shade };
