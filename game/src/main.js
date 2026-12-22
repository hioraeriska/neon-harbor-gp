// Neon Harbor GP — race logic: 12-kart grid, AI rivals with rubber-band
// catch-up, drift boosts, item roulette, pier shortcut, laps and results.
// Keyboard + mouse, menu / countdown / pause / finish states, and
// deterministic ?shot= states for screenshots plus ?auto=1 attract mode.

import { buildTrack, SEG_LEN, ROAD_HALF, LAPS, ITEM_LANES, RACERS, ITEMS } from './track.js';
import {
  W, H, drawSky, drawSkyline, drawRoadSlice, drawProp, drawGantry,
  drawItemBox, drawKart, drawSparkle, drawHUD, drawTitle, drawCountdown,
  drawPause, drawResults, hash,
} from './render.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const AUTO = params.get('auto') === '1';
const SEED = Number(params.get('seed') || 7);

const track = buildTrack();
const sound = new SoundBank();

const CAM_H = 1150;
const CAM_DEPTH = 0.84;
const DRAW_SEGS = 72;
const MAX_SPEED = SEG_LEN * 11.5;        // world units / second (~28s laps)
const PLAYER_START_Z = 6 * SEG_LEN;

// Seeded RNG so screenshot states and the sim test are reproducible.
let rngState = SEED * 2654435761 >>> 0;
function rng() {
  rngState ^= rngState << 13; rngState >>>= 0;
  rngState ^= rngState >> 17;
  rngState ^= rngState << 5; rngState >>>= 0;
  return rngState / 4294967296;
}

const keys = {};
let mouseGas = false, mouseSteer = 0, mouseDown = false;

const game = {
  state: 'menu',           // menu | countdown | racing | paused | finished
  t: 0,
  countdown: 3.2,
  lastCount: 4,
  raceTime: 0,
  banner: '', bannerSub: '', bannerUntil: 0,
  particles: [],
  slicks: [],
  seeker: null,
  confetti: [],
  curveShift: 0,
  shake: 0,
};

function makeKart(i, gridSlot) {
  const row = Math.floor(gridSlot / 2);
  const col = gridSlot % 2 === 0 ? -0.42 : 0.42;
  return {
    racer: RACERS[i], index: i, isPlayer: i === 0,
    // Total race distance (world units); z wraps around the circuit.
    dist: PLAYER_START_Z - row * SEG_LEN * 2.1,
    x: col, speed: 0, steerVis: 0,
    skill: 0.885 + rng() * 0.1,
    laneBias: (rng() * 2 - 1) * 0.55,
    wobble: rng() * Math.PI * 2,
    item: null, roulette: 0, rouletteItem: null,
    boost: 0, shield: 0, star: 0, spin: 0, drift: 0, drifting: false,
    finished: false, finishTime: 0, lap: 1, itemCooldown: 2 + rng() * 5,
  };
}

// Player starts last on the grid: the comeback is the game.
let karts = [];
function resetRace() {
  rngState = SEED * 2654435761 >>> 0;
  karts = RACERS.map((_, i) => makeKart(i, i === 0 ? 11 : i - 1));
  game.raceTime = 0;
  game.particles = []; game.slicks = []; game.seeker = null; game.confetti = [];
  game.banner = ''; game.shake = 0;
}
resetRace();

const player = () => karts[0];
const segAt = (dist) => {
  const idx = Math.floor(dist / SEG_LEN) % track.count;
  return track.segments[(idx + track.count) % track.count];
};
const wrapDist = (d) => ((d % track.length) + track.length) % track.length;
const lapOf = (k) => Math.min(LAPS, Math.max(1, Math.floor((k.dist - PLAYER_START_Z) / track.length) + 1));
const standings = () => [...karts].sort((a, b) => b.dist - a.dist);
const placeOf = (k) => standings().indexOf(k) + 1;

function setBanner(text, sub, dur = 2.2) {
  game.banner = text; game.bannerSub = sub || '';
  game.bannerUntil = game.t + dur;
}

function spawnParticles(x, y, n, colors, spread = 260, up = -160) {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      x, y, vx: (rng() * 2 - 1) * spread, vy: up * rng() - 40,
      life: 0.5 + rng() * 0.7, maxLife: 1.1, size: 3 + rng() * 6,
      color: colors[Math.floor(rng() * colors.length)],
    });
  }
}

// ---- Items ---------------------------------------------------------------

function grantItem(k) {
  if (k.item || k.roulette > 0) return;
  k.roulette = 0.85;
  // Comeback weighting: the further back, the stronger the draw.
  const place = placeOf(k);
  const pool = place >= 8
    ? ['star', 'seeker', 'turbo', 'turbo', 'shield']
    : place >= 4
      ? ['turbo', 'shield', 'seeker', 'slick', 'star']
      : ['turbo', 'shield', 'slick', 'slick'];
  const id = pool[Math.floor(rng() * pool.length)];
  k.rouletteItem = ITEMS.find((it) => it.id === id);
  if (k.isPlayer) sound.pickup();
}

function useItem(k) {
  if (!k.item || k.spin > 0) return;
  const id = k.item.id;
  k.item = null;
  if (id === 'turbo') {
    k.boost = Math.max(k.boost, 2.3);
    if (k.isPlayer) sound.boost();
  } else if (id === 'shield') {
    k.shield = 7;
    if (k.isPlayer) sound.shieldUp();
  } else if (id === 'star') {
    k.star = 5.5; k.boost = Math.max(k.boost, 1.2);
    if (k.isPlayer) sound.starJingle();
  } else if (id === 'slick') {
    game.slicks.push({ dist: k.dist - SEG_LEN * 1.4, x: k.x, owner: k.index, life: 14 });
    if (k.isPlayer) setBanner('', 'Slick jam dropped!', 1.1);
  } else if (id === 'seeker') {
    const ahead = standings().filter((o) => o !== k && o.dist > k.dist && !o.finished);
    const target = ahead.length ? ahead[ahead.length - 1] : null;
    if (target) {
      game.seeker = { from: k, target, t: 0, dur: 1.15 };
      if (k.isPlayer) { sound.seeker(); setBanner('', `Seagull seeker away — ${target.racer.name} incoming!`, 1.4); }
    } else {
      k.boost = Math.max(k.boost, 1.6);
    }
  }
}

function hitKart(k, cause) {
  if (k.star > 0 || k.finished) return false;
  if (k.shield > 0) {
    k.shield = 0;
    if (k.isPlayer) { setBanner('', 'Bubble shield saved you!', 1.4); sound.shieldUp(); }
    return false;
  }
  k.spin = 0.85;
  k.speed *= 0.45;
  if (k.isPlayer) { sound.spin(); game.shake = 0.35; setBanner('', cause || 'Spun out!', 1.4); }
  return true;
}

// ---- Simulation ----------------------------------------------------------

function updateKart(k, dt) {
  const seg = segAt(k.dist);
  const speedRatio = k.speed / MAX_SPEED;
  const offRoad = Math.abs(k.x) > 1.02 && !(seg.shortcut && k.x > 0.55 && k.x < 1.3);
  const onShortcut = seg.shortcut && k.x > 0.55 && k.x < 1.3;

  let throttle = 0, brake = 0, steer = 0, wantDrift = false;
  if (k.isPlayer && !AUTO) {
    throttle = (keys.ArrowUp || keys.KeyW || mouseGas) ? 1 : 0;
    brake = (keys.ArrowDown || keys.KeyS) ? 1 : 0;
    steer = ((keys.ArrowRight || keys.KeyD) ? 1 : 0) - ((keys.ArrowLeft || keys.KeyA) ? 1 : 0) + mouseSteer;
    wantDrift = !!(keys.ShiftLeft || keys.ShiftRight);
  } else {
    // AI: chase a racing line through the curve, dodge slicks, use items.
    const look = segAt(k.dist + SEG_LEN * 9);
    const lineX = Math.max(-0.78, Math.min(0.78, -look.curve * 0.16 + k.laneBias * 0.5));
    steer = Math.max(-1, Math.min(1, (lineX - k.x) * 2.4 + Math.sin(game.t * 0.7 + k.wobble) * 0.18));
    throttle = 1;
    if (Math.abs(look.curve) > 3.4 && speedRatio > 0.86) brake = 0.55;
    wantDrift = Math.abs(look.curve) > 2.6 && speedRatio > 0.62;
    // Rubber-banding keeps the pack honest but beatable.
    const gap = k.dist - player().dist;
    k.rubber = gap > SEG_LEN * 55 ? 0.94 : gap < -SEG_LEN * 55 ? 1.05 : 1;
    k.itemCooldown -= dt;
    if (k.item && k.itemCooldown <= 0) { useItem(k); k.itemCooldown = 4 + rng() * 6; }
    if (k.isPlayer && AUTO && k.item) useItem(k);
  }
  steer = Math.max(-1, Math.min(1, steer));
  k.steerVis += (steer - k.steerVis) * Math.min(1, dt * 9);

  if (k.spin > 0) {
    k.spin -= dt;
    k.speed = Math.max(0, k.speed - MAX_SPEED * 0.55 * dt);
    throttle = 0;
  }

  // Drift: hold steer + drift at speed to charge, release for boost.
  const canDrift = wantDrift && Math.abs(steer) > 0.35 && speedRatio > 0.45 && k.spin <= 0;
  if (canDrift) {
    if (!k.drifting) { k.drifting = true; k.drift = Math.max(k.drift, 0.12); }
    k.drift = Math.min(1.25, k.drift + dt * 0.62);
    if (k.isPlayer && Math.floor(game.t * 9) !== Math.floor((game.t - dt) * 9)) sound.drift();
  } else if (k.drifting) {
    k.drifting = false;
    if (k.drift >= 0.55) {
      k.boost = Math.max(k.boost, 0.7 + k.drift * 0.9);
      if (k.isPlayer) { sound.boost(); setBanner('', 'Drift boost!', 0.9); }
    }
    k.drift = 0;
  }

  const boostMul = k.boost > 0 ? 1.34 : k.star > 0 ? 1.16 : 1;
  const topSpeed = MAX_SPEED * (k.isPlayer ? 1.035 : k.skill * (k.rubber || 1)) * boostMul
    * (offRoad ? 0.42 : 1) * (k.drifting ? 0.94 : 1);
  if (throttle) k.speed += MAX_SPEED * 0.34 * dt * (k.boost > 0 ? 1.7 : 1);
  else k.speed -= MAX_SPEED * 0.16 * dt;
  if (brake) k.speed -= MAX_SPEED * 0.75 * brake * dt;
  if (k.speed > topSpeed) k.speed = Math.max(topSpeed, k.speed - MAX_SPEED * 0.5 * dt);
  k.speed = Math.max(0, k.speed);

  // Steering authority grows with speed; centrifugal push in curves.
  const steerRate = 2.15 * Math.min(1, speedRatio * 1.7 + 0.12) * (k.drifting ? 1.35 : 1);
  k.x += steer * steerRate * dt;
  k.x -= seg.curve * speedRatio * speedRatio * 0.34 * dt;
  k.x = Math.max(-1.85, Math.min(1.85, k.x));

  const prevLap = lapOf(k);
  k.dist += k.speed * dt * (onShortcut ? 1.13 : 1);
  const newLap = lapOf(k);
  if (newLap !== prevLap) {
    k.lap = newLap;
    if (k.isPlayer) {
      sound.lap();
      if (newLap === LAPS) setBanner('FINAL LAP!', 'The pier shortcut is glowing green — take it!', 2.4);
      else setBanner(`LAP ${newLap}/${LAPS}`, newLap === 2 ? 'Item boxes ahead — grab one!' : '', 2.2);
    }
  }

  // Finish: cross the line after the last lap.
  if (!k.finished && k.dist - PLAYER_START_Z >= track.length * LAPS) {
    k.finished = true;
    k.finishTime = game.raceTime;
    if (k.isPlayer) finishRace();
  }

  // Item box pickup.
  const here = segAt(k.dist);
  if (here.itemRow && !k.item && k.roulette <= 0) {
    for (const lane of ITEM_LANES) {
      if (Math.abs(k.x - lane) < 0.24) { grantItem(k); break; }
    }
  }
  if (here.boost && Math.abs(k.x) < 0.85 && k.boost < 0.4) {
    k.boost = Math.max(k.boost, 0.85);
    if (k.isPlayer) sound.boost();
  }

  // Slick jam.
  for (const s of game.slicks) {
    if (s.owner !== k.index && Math.abs(s.dist - k.dist) < SEG_LEN * 0.55 && Math.abs(s.x - k.x) < 0.3) {
      if (hitKart(k, 'Slick jam! Spun out!')) s.life = 0;
    }
  }

  k.boost = Math.max(0, k.boost - dt);
  k.shield = Math.max(0, k.shield - dt);
  k.star = Math.max(0, k.star - dt);
  if (k.roulette > 0) {
    k.roulette -= dt;
    if (k.isPlayer && Math.floor(game.t * 14) !== Math.floor((game.t - dt) * 14)) sound.rouletteTick();
    if (k.roulette <= 0) { k.item = k.rouletteItem; k.rouletteItem = null; }
  }
}

function updateCollisions(dt) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dd = Math.abs(a.dist - b.dist);
      if (dd < SEG_LEN * 0.85 && Math.abs(a.x - b.x) < 0.34) {
        const push = (0.34 - Math.abs(a.x - b.x)) * 1.6 * dt;
        const dir = a.x <= b.x ? -1 : 1;
        a.x += dir * push; b.x -= dir * push;
        if (a.star > 0 && b.star <= 0) hitKart(b, 'Comet star clobbered you!');
        else if (b.star > 0 && a.star <= 0) hitKart(a, 'Comet star clobbered you!');
        else {
          const slower = a.speed < b.speed ? a : b;
          const faster = slower === a ? b : a;
          faster.speed = Math.max(slower.speed * 0.96, faster.speed - MAX_SPEED * 0.22 * dt);
          if ((a.isPlayer || b.isPlayer) && Math.abs(a.speed - b.speed) > MAX_SPEED * 0.12) {
            sound.bump(); game.shake = Math.max(game.shake, 0.16);
          }
        }
      }
    }
  }
}

function finishRace() {
  game.state = 'finished';
  sound.stopEngine();
  sound.fanfare();
  const place = placeOf(player());
  for (let i = 0; i < 170; i++) {
    game.confetti.push({
      x: rng() * W, y: -30 - rng() * 260,
      vx: (rng() * 2 - 1) * 60, vy: 130 + rng() * 190,
      rot: rng() * Math.PI, vr: (rng() * 2 - 1) * 7,
      w: 7 + rng() * 8, h: 4 + rng() * 6,
      color: ['#ffd166', '#ff5e8a', '#37e6ff', '#9dff70', '#c39bff'][i % 5],
    });
  }
  void place;
}

function update(dt) {
  game.t += dt;
  game.shake = Math.max(0, game.shake - dt * 1.6);
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const c of game.confetti) {
    c.x += c.vx * dt + Math.sin(game.t * 3 + c.rot) * 40 * dt;
    c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > H + 30) { c.y = -30; c.x = rng() * W; }
  }

  if (game.state === 'countdown') {
    game.countdown -= dt;
    const n = Math.ceil(game.countdown);
    if (n !== game.lastCount && n >= 0) {
      game.lastCount = n;
      sound.countBeep(n === 0);
    }
    if (game.countdown <= -0.55) {
      game.state = 'racing';
      sound.startEngine();
      setBanner('GO!', 'Catch the pack — items and drifts win races', 1.5);
    }
    return;
  }
  if (game.state !== 'racing' && game.state !== 'finished') return;

  if (game.state === 'racing') game.raceTime += dt;
  for (const k of karts) {
    if (game.state === 'finished' && k.isPlayer) {
      k.speed = Math.max(0, k.speed - MAX_SPEED * 0.2 * dt);
      k.dist += k.speed * dt;
    } else {
      updateKart(k, dt);
    }
  }
  updateCollisions(dt);

  for (const s of game.slicks) s.life -= dt;
  game.slicks = game.slicks.filter((s) => s.life > 0);

  if (game.seeker) {
    game.seeker.t += dt;
    if (game.seeker.t >= game.seeker.dur) {
      const target = game.seeker.target;
      if (hitKart(target, 'A seagull seeker got you!') && game.seeker.from.isPlayer) {
        setBanner('', `${target.racer.name} spun by your seagull!`, 1.6);
      }
      game.seeker = null;
    }
  }

  const p = player();
  sound.setEngine(p.speed / MAX_SPEED, p.boost > 0);
  // Drift smoke + boost sparks at the player's kart.
  if (p.drifting && p.speed > MAX_SPEED * 0.3) {
    spawnParticles(W / 2 + (rng() * 2 - 1) * 90, H - 118, 2,
      p.drift >= 1 ? ['#ffb340', '#ff5e3a'] : ['rgba(230,240,255,0.9)', '#bcd8ff'], 90, -30);
  }
  if (p.boost > 0) {
    spawnParticles(W / 2 + (rng() * 2 - 1) * 70, H - 96, 2, ['#37e6ff', '#aef4ff'], 60, 60);
  }
}

// ---- Projection & scene rendering ---------------------------------------

function project(dist, x, camDist, camX, camY) {
  const dz = dist - camDist;
  const scale = CAM_DEPTH / Math.max(1, dz);
  return {
    x: W / 2 + scale * (x * ROAD_HALF - camX) * (W / 2),
    y: H / 2 - scale * (0 - camY) * (H / 2),
    w: scale * ROAD_HALF * (W / 2),
    scale, dz,
  };
}

function render() {
  const p = player();
  const camDist = p.dist - SEG_LEN * 5.2;
  const baseSeg = segAt(camDist);
  const camY = CAM_H + baseSeg.y1;
  const shakeX = game.shake > 0 ? (hash(Math.floor(game.t * 47)) * 2 - 1) * game.shake * 26 : 0;
  const shakeY = game.shake > 0 ? (hash(Math.floor(game.t * 53) + 9) * 2 - 1) * game.shake * 16 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, game.t, game.curveShift);
  drawSkyline(ctx, game.t, game.curveShift);

  // Project the visible segments front-to-back for curve accumulation,
  // then paint back-to-front.
  const baseIdx = Math.floor(camDist / SEG_LEN);
  const projected = [];
  let xOff = 0, dxOff = 0;
  let maxY = H;
  for (let n = 0; n < DRAW_SEGS; n++) {
    const idx = ((baseIdx + n) % track.count + track.count) % track.count;
    const seg = track.segments[idx];
    const looped = baseIdx + n >= track.count;
    const z1 = (baseIdx + n) * SEG_LEN;
    const z2 = z1 + SEG_LEN;
    const camX = p.x * ROAD_HALF * 0.82;
    const p1 = project(z1, 0, camDist, camX - xOff, camY - seg.y1);
    const p2 = project(z2, 0, camDist, camX - xOff - dxOff, camY - seg.y2);
    p1.y = H / 2 - p1.scale * (seg.y1 - camY) * (H / 2);
    p2.y = H / 2 - p2.scale * (seg.y2 - camY) * (H / 2);
    xOff += dxOff;
    dxOff += seg.curve * 0.32;
    projected.push({ seg, p1, p2, z1, clipY: maxY, looped });
    if (p2.y < maxY) maxY = p2.y;
  }
  game.curveShift += ((baseSeg.curve * 26) - game.curveShift) * 0.04;

  for (let n = DRAW_SEGS - 1; n >= 0; n--) {
    const { seg, p1, p2 } = projected[n];
    if (p1.dz <= 0 || p2.y >= p1.y) continue;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, projected[n].clipY); ctx.clip();
    drawRoadSlice(ctx, p1, p2, seg);
    ctx.restore();
  }

  // Sprites, item boxes, slicks and rival karts, far to near.
  const kartScreen = new Map();
  for (let n = DRAW_SEGS - 1; n >= 0; n--) {
    const { seg, p1, p2, z1 } = projected[n];
    if (p1.dz <= 0) continue;
    const s = p1.w * 0.2; // prop unit at this depth
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, Math.min(H, projected[n].clipY + s * 2.2)); ctx.clip();

    if (seg.arch === 'start' && n > 2) {
      drawGantry(ctx, p1.x, p1.y, p1.w, p1.w * 0.24, game.t, '★ NEON HARBOR GP ★');
    }
    for (const prop of seg.props) {
      const px = p1.x + prop.side * prop.off * p1.w;
      if (px > -s * 3 && px < W + s * 3) drawProp(ctx, prop.kind, px, p1.y, s, game.t, seg.index * 7 + prop.off * 10);
    }
    if (seg.itemRow) {
      for (const lane of ITEM_LANES) {
        drawItemBox(ctx, p1.x + lane * p1.w, p1.y, p1.w * 0.115, game.t);
      }
    }
    if (seg.shortcut && seg.index % 12 === 0 && s > 20) {
      // Shortcut sign over the pier lane.
      const sx = p1.x + p1.w * 0.95;
      ctx.fillStyle = '#0d7a52';
      const sw = s * 1.7, sh = s * 0.52;
      ctx.beginPath();
      ctx.roundRect(sx - sw / 2, p1.y - s * 1.85, sw, sh, s * 0.09);
      ctx.fill();
      ctx.strokeStyle = '#baffd9'; ctx.lineWidth = Math.max(1.2, s * 0.03);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(s * 0.3)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('SHORTCUT →', sx, p1.y - s * 1.58);
      ctx.fillStyle = '#1c2450';
      ctx.fillRect(sx - s * 0.035, p1.y - s * 1.33, s * 0.07, s * 1.33);
    }
    for (const slick of game.slicks) {
      if (Math.floor(slick.dist / SEG_LEN) % track.count === seg.index) {
        const sx = p1.x + slick.x * p1.w;
        ctx.fillStyle = 'rgba(142,68,173,0.9)';
        ctx.beginPath(); ctx.ellipse(sx, p1.y, s * 0.42, s * 0.13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath(); ctx.ellipse(sx - s * 0.14, p1.y - s * 0.03, s * 0.16, s * 0.05, -0.3, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Rival karts standing on this segment.
    for (const k of karts) {
      if (k.isPlayer) continue;
      const kSegIdx = Math.floor(wrapDist(k.dist) / SEG_LEN);
      if (kSegIdx !== seg.index) continue;
      const rel = (wrapDist(k.dist) - seg.index * SEG_LEN) / SEG_LEN;
      const kx = p1.x + (p2.x - p1.x) * rel + k.x * (p1.w + (p2.w - p1.w) * rel);
      const ky = p1.y + (p2.y - p1.y) * rel;
      const ks = p1.w * 0.22;
      kartScreen.set(k.index, { x: kx, y: ky, s: ks });
      if (ky > 0 && ky < H + ks) {
        drawKart(ctx, kx, ky, ks, k.racer, {
          steer: k.steerVis, flame: k.boost > 0 ? 1 : 0,
          shield: k.shield > 0, star: k.star > 0,
          spin: k.spin > 0 ? 1 - k.spin / 0.85 : 0, t: game.t,
          namePlate: ks > 58 && ks < 190,
        });
      }
    }
    void z1;
    ctx.restore();
  }

  // Seagull seeker in flight toward its target.
  if (game.seeker) {
    const target = kartScreen.get(game.seeker.target.index);
    const f = Math.min(1, game.seeker.t / game.seeker.dur);
    const sx = W / 2 + ((target ? target.x : W / 2) - W / 2) * f;
    const sy = (H - 190) + ((target ? target.y - 60 : 260) - (H - 190)) * f - Math.sin(f * Math.PI) * 130;
    const flap = Math.sin(game.t * 26) * 16;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#f6f8ff';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 15, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24, -10, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb300';
    ctx.beginPath(); ctx.moveTo(34, -13); ctx.lineTo(56, -6); ctx.lineTo(34, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dbe4f5';
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.quadraticCurveTo(-38, -34 - flap, -58, -26 - flap);
    ctx.quadraticCurveTo(-30, 2, -16, 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#141b42';
    ctx.beginPath(); ctx.arc(27, -13, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 3; i++) drawSparkle(ctx, sx - 34 - i * 22, sy + 8 + i * 5, 9, '#ffe66d');
  }

  // Speed lines at boost velocity.
  if (p.boost > 0 && game.state === 'racing') {
    ctx.strokeStyle = 'rgba(190,245,255,0.5)';
    ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = hash(i * 7 + Math.floor(game.t * 18)) * Math.PI * 2;
      const r0 = 330 + hash(i * 13) * 240;
      const x1 = W / 2 + Math.cos(a) * r0, y1 = H / 2 + Math.sin(a) * r0 * 0.62;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + Math.cos(a) * 74, y1 + Math.sin(a) * 46);
      ctx.stroke();
    }
  }

  // Player kart, big in the foreground.
  const playerScale = 242;
  const playerX = W / 2 + p.x * 130 + p.steerVis * 16;
  const playerY = H - 66;
  drawKart(ctx, playerX, playerY, playerScale, p.racer, {
    steer: p.steerVis, flame: p.boost > 0 ? 1 : p.star > 0 ? 0.55 : 0,
    shield: p.shield > 0, star: p.star > 0,
    spin: p.spin > 0 ? 1 - p.spin / 0.85 : 0, t: game.t, namePlate: false,
  });

  // Particles over the scene.
  for (const pt of game.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Confetti rain on the finish.
  for (const c of game.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
  ctx.restore();

  // HUD + state overlays (unshaken).
  const order = standings();
  const outline = [];
  for (let i = 0; i < track.count; i += 4) {
    const a = (i / track.count) * Math.PI * 2;
    const wob = 1 + Math.sin(a * 3 + 1.2) * 0.16 + Math.cos(a * 5) * 0.08;
    outline.push([0.5 + Math.cos(a) * 0.42 * wob, 0.5 + Math.sin(a) * 0.4 * wob]);
  }
  const dots = karts.map((k) => {
    const a = (wrapDist(k.dist) / track.length) * Math.PI * 2;
    const wob = 1 + Math.sin(a * 3 + 1.2) * 0.16 + Math.cos(a * 5) * 0.08;
    return {
      x: 0.5 + Math.cos(a) * 0.42 * wob, y: 0.5 + Math.sin(a) * 0.4 * wob,
      color: k.racer.color, isPlayer: k.isPlayer,
    };
  });

  if (game.state !== 'menu') {
    drawHUD(ctx, {
      lap: lapOf(p), laps: LAPS, pos: placeOf(p), total: karts.length,
      time: game.raceTime, item: p.item, roulette: p.roulette > 0,
      speedKmh: (p.speed / MAX_SPEED) * 196,
      drift: p.drifting ? p.drift : 0,
      standings: order.map((k) => ({ name: k.racer.name, color: k.racer.color, isPlayer: k.isPlayer })),
      minimap: { outline, dots },
      muted: sound.muted,
      banner: game.t < game.bannerUntil ? game.banner : '',
      bannerSub: game.t < game.bannerUntil ? game.bannerSub : '',
      t: game.t,
    });
  }

  if (game.state === 'menu') drawTitle(ctx, game.t);
  else if (game.state === 'countdown') drawCountdown(ctx, Math.max(0, Math.ceil(game.countdown)));
  else if (game.state === 'paused') drawPause(ctx);
  else if (game.state === 'finished') {
    const results = order.map((k) => ({
      name: k.racer.name, color: k.racer.color, isPlayer: k.isPlayer,
      time: k.finished ? k.finishTime : game.raceTime + (order[0].dist - k.dist) / MAX_SPEED,
    }));
    drawResults(ctx, results, placeOf(p), game.t);
  }
}

// ---- Input ---------------------------------------------------------------

function startRace() {
  sound.ensure();
  resetRace();
  game.state = 'countdown';
  game.countdown = 3.2;
  game.lastCount = 4;
}

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  sound.ensure();
  if (e.code === 'Enter') {
    if (game.state === 'menu' || game.state === 'finished') startRace();
  } else if (e.code === 'Space') {
    if (game.state === 'racing') useItem(player());
    else if (game.state === 'menu') startRace();
  } else if (e.code === 'KeyP' || e.code === 'Escape') {
    if (game.state === 'racing') { game.state = 'paused'; sound.setEngine(0, false); }
    else if (game.state === 'paused') game.state = 'racing';
  } else if (e.code === 'KeyR') {
    if (game.state === 'paused' || game.state === 'finished' || game.state === 'racing') startRace();
  } else if (e.code === 'KeyM') {
    sound.ensure(); sound.toggleMute();
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('pointerdown', (e) => {
  sound.ensure();
  mouseDown = true;
  if (game.state === 'menu' || game.state === 'finished') { startRace(); return; }
  if (e.detail === 2 && game.state === 'racing') useItem(player());
});
window.addEventListener('pointerup', () => { mouseDown = false; mouseGas = false; mouseSteer = 0; });
canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const fx = (e.clientX - rect.left) / rect.width;
  mouseSteer = mouseDown ? Math.max(-1, Math.min(1, (fx - 0.5) * 2.4)) : 0;
  mouseGas = mouseDown;
});

// ---- Screenshot states ---------------------------------------------------
// Deterministic staged scenes so the cover shows the whole game at a glance:
// grid with gantry + lights, mid-race item row, drift boost, and the finish.

function stageShot(name) {
  resetRace();
  game.state = 'racing';
  const p = player();
  if (name === 'grid') {
    game.state = 'countdown';
    game.countdown = 2.4; game.lastCount = 3;
    game.raceTime = 0;
    // Pull the whole grid into view ahead of the player, two columns.
    p.x = -0.04;
    karts.forEach((k, i) => {
      if (k.isPlayer) return;
      k.dist = p.dist + (13 - i) * SEG_LEN * 1.35;
      k.x = i % 2 ? -0.46 : 0.46;
    });
    setBanner('', '', 0);
  } else if (name === 'race') {
    // Lap 2, third place, item row and shortcut sign ahead, pepper ready.
    p.dist = PLAYER_START_Z + track.length + SEG_LEN * 30;
    p.x = -0.14; p.speed = MAX_SPEED * 0.82;
    p.item = ITEMS[0];
    game.raceTime = 34.62;
    const gaps = [0, 13, 7, -6, -12, -18, -25, -32, -39, -46, -53, -60];
    karts.forEach((k, i) => {
      if (k.isPlayer) return;
      k.dist = p.dist + gaps[i] * SEG_LEN;
      k.x = [-0.5, 0.42, 0, -0.62, 0.55, -0.3, 0.68, -0.72, 0.2, -0.45, 0.6, -0.15][i];
      k.speed = MAX_SPEED * 0.8;
    });
    setBanner('LAP 2/3', 'Item boxes ahead — SPACE fires your Turbo Pepper', 99);
  } else if (name === 'item') {
    // Shield up, comet star ready, drifting through the lighthouse bend.
    p.dist = PLAYER_START_Z + track.length + SEG_LEN * 118;
    p.x = 0.1; p.speed = MAX_SPEED * 0.88;
    p.shield = 6; p.item = ITEMS[2];
    p.drifting = true; p.drift = 1.05; p.steerVis = 0.85;
    game.raceTime = 47.18;
    const gaps = [0, 8, -6, -12, -18, -25, -32, -39, -46, -53, -60, -67];
    karts.forEach((k, i) => {
      if (k.isPlayer) return;
      k.dist = p.dist + gaps[i] * SEG_LEN;
      k.x = [0.45, 0, -0.55, 0.6, -0.35, 0.7, -0.68, 0.25, -0.5, 0.5, -0.2, 0.62][i];
      k.speed = MAX_SPEED * 0.84;
      if (i === 3) k.star = 4;
    });
    setBanner('', 'Bubble shield up — drift boost charged, let go!', 99);
  } else if (name === 'finish') {
    p.dist = PLAYER_START_Z + track.length * LAPS - SEG_LEN * 7;
    p.x = 0.05; p.speed = MAX_SPEED * 0.9; p.boost = 1.4;
    game.raceTime = 96.44;
    karts.forEach((k, i) => {
      if (k.isPlayer) return;
      k.dist = p.dist - (10 + i * 8) * SEG_LEN;
      k.x = [-0.55, 0.5, -0.3, 0.66, -0.7, 0.28, -0.45, 0.6, -0.2, 0.42, -0.62, 0.15][i];
      k.speed = MAX_SPEED * 0.82;
      k.finished = false;
    });
    game.state = 'finished';
    p.finished = true; p.finishTime = 96.44;
    karts.forEach((k, i) => {
      if (!k.isPlayer) { k.finished = true; k.finishTime = 96.44 + 1.3 + i * 1.7; }
    });
    for (let i = 0; i < 150; i++) {
      game.confetti.push({
        x: hash(i * 3) * W, y: hash(i * 7) * H * 0.72,
        vx: 0, vy: 60, rot: hash(i * 11) * Math.PI, vr: 2,
        w: 8 + hash(i * 13) * 8, h: 5 + hash(i * 17) * 6,
        color: ['#ffd166', '#ff5e8a', '#37e6ff', '#9dff70', '#c39bff'][i % 5],
      });
    }
    setBanner('', '', 0);
  }
  game.t = 12.5;
  render();
}

if (SHOT) {
  stageShot(SHOT);
} else if (AUTO) {
  startRace();
  game.countdown = 0.01;
  // Run the whole race synchronously: attract mode doubles as a logic test.
  for (let i = 0; i < 12000 && game.state !== 'finished'; i++) update(1 / 30);
  document.title = `auto:${game.state}:${placeOf(player())}:${game.raceTime.toFixed(1)}`;
}

// Exposed for the headless logic test.
window.__game = {
  game, karts: () => karts, player, placeOf, standings,
  startRace, useItem, update, render,
  get state() { return game.state; },
};

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (!SHOT && AUTO) {
    // Attract mode runs fast so a headless check can watch a full race.
    for (let i = 0; i < 90; i++) update(1 / 30);
    document.title = `auto:${game.state}:${placeOf(player())}:${game.raceTime.toFixed(1)}`;
  } else if (!SHOT) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
