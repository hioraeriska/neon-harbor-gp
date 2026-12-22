// Neon Harbor GP — rendering: pseudo-3D marina circuit, detailed karts,
// layered night skyline, and the full HUD. Everything is drawn with
// canvas vector shapes; there are no image assets.

export const W = 1280, H = 720;
const HORIZON = 300;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
  return `rgb(${r},${g},${b})`;
}

// Deterministic pseudo-random from an integer seed (stable speckles/stars).
export function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawSky(ctx, t, curveShift) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 60);
  sky.addColorStop(0, '#0b1038');
  sky.addColorStop(0.45, '#27306e');
  sky.addColorStop(0.78, '#7a3b78');
  sky.addColorStop(1, '#e86a5e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HORIZON + 60);

  // Stars fading toward the sunset band.
  for (let i = 0; i < 130; i++) {
    const sx = hash(i * 3 + 1) * W;
    const sy = hash(i * 7 + 2) * 210;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.4 + i));
    ctx.fillStyle = `rgba(255,255,255,${(0.75 - sy / 320) * tw})`;
    const s = hash(i * 11) > 0.85 ? 2.4 : 1.4;
    ctx.fillRect(sx, sy, s, s);
  }

  // Moon with halo.
  const mx = 1055 - curveShift * 0.25, my = 86;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 95);
  halo.addColorStop(0, 'rgba(255,244,200,0.55)');
  halo.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 100, my - 100, 200, 200);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(230,205,150,0.7)';
  ctx.beginPath(); ctx.arc(mx - 11, my - 6, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 13, my + 12, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 6, my - 16, 4, 0, Math.PI * 2); ctx.fill();

  // Sunset sun low on the water, left of centre.
  const sunX = 330 - curveShift * 0.4, sunY = HORIZON - 26;
  const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  sun.addColorStop(0, 'rgba(255,190,110,0.95)');
  sun.addColorStop(0.35, 'rgba(255,130,90,0.55)');
  sun.addColorStop(1, 'rgba(255,110,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(sunX, sunY, 40, 0, Math.PI * 2); ctx.fill();

  // Clouds: layered soft ellipses with lit undersides.
  for (let i = 0; i < 9; i++) {
    const cx = ((hash(i * 13 + 5) * 1500 - t * (4 + i) - curveShift * (0.5 + i * 0.08)) % 1500 + 1500) % 1500 - 110;
    const cy = 34 + hash(i * 17) * 150;
    const s = 0.7 + hash(i * 19) * 1.1;
    ctx.fillStyle = 'rgba(58,52,110,0.85)';
    for (const [dx, dy, rx, ry] of [[0, 0, 74, 20], [-46, 6, 48, 15], [48, 5, 52, 16], [-8, -13, 44, 17]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,170,140,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 13 * s, 66 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawSkyline(ctx, t, curveShift) {
  // Far mountains.
  ctx.fillStyle = '#232a5e';
  ctx.beginPath();
  ctx.moveTo(0, HORIZON);
  for (let x = 0; x <= W; x += 64) {
    const peak = 60 + hash(Math.floor((x + curveShift * 0.6) / 64) * 3) * 95;
    ctx.lineTo(x + 32, HORIZON - peak);
    ctx.lineTo(x + 64, HORIZON - 18 - hash(x) * 26);
  }
  ctx.lineTo(W, HORIZON);
  ctx.closePath(); ctx.fill();

  // Harbor city: towers with lit windows.
  const base = HORIZON + 4;
  for (let i = 0; i < 26; i++) {
    const bw = 34 + hash(i * 23) * 46;
    const bx = i * 52 - (curveShift * 1.1 % 52) - 20;
    const bh = 52 + hash(i * 29 + 4) * 128;
    ctx.fillStyle = i % 3 ? '#161d49' : '#1c2560';
    ctx.fillRect(bx, base - bh, bw, bh);
    ctx.fillStyle = 'rgba(255,120,180,0.8)';
    if (hash(i * 31) > 0.55) ctx.fillRect(bx, base - bh, bw, 3);
    for (let wy = base - bh + 9; wy < base - 8; wy += 11) {
      for (let wx = bx + 5; wx < bx + bw - 6; wx += 10) {
        if (hash(wx * 3 + wy * 7 + i) > 0.52) {
          ctx.fillStyle = hash(wx + wy) > 0.3 ? 'rgba(255,214,140,0.95)' : 'rgba(140,240,255,0.95)';
          ctx.fillRect(wx, wy, 4.5, 6);
        }
      }
    }
  }

  // Ferris wheel, turning slowly, gondolas lit.
  const fx = 150 - curveShift * 0.9, fy = HORIZON - 92, fr = 78;
  ctx.strokeStyle = 'rgba(120,230,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(fx, fy, fr * 0.72, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = t * 0.12 + (i / 12) * Math.PI * 2;
    const gx = fx + Math.cos(a) * fr, gy = fy + Math.sin(a) * fr;
    ctx.strokeStyle = 'rgba(120,230,255,0.5)';
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(gx, gy); ctx.stroke();
    ctx.fillStyle = ['#ff5e8a', '#ffd166', '#5eeaff', '#9dff70'][i % 4];
    rr(ctx, gx - 7, gy - 2, 14, 11, 4); ctx.fill();
  }
  ctx.strokeStyle = '#2a3577'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(fx - 34, base); ctx.lineTo(fx, fy); ctx.lineTo(fx + 34, base); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(fx, fy, 7, 0, Math.PI * 2); ctx.fill();

  // Lighthouse with sweeping beam, right side.
  const lx = 1152 - curveShift * 1.2, ly = base;
  const beamA = Math.sin(t * 0.45) * 0.5 - 0.25;
  const beam = ctx.createLinearGradient(lx, ly - 148, lx + Math.cos(beamA) * -420, ly - 148 + Math.sin(beamA) * 160);
  beam.addColorStop(0, 'rgba(255,240,180,0.5)');
  beam.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 148);
  ctx.lineTo(lx - 430, ly - 205 + Math.sin(t * 0.45) * 90);
  ctx.lineTo(lx - 430, ly - 95 + Math.sin(t * 0.45) * 90);
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#f4f6ff' : '#e63950';
    const wTop = 17 - i * 1.6, wBot = 19 - i * 1.6;
    const yTop = ly - 30 - i * 24, yBot = ly - 6 - i * 24;
    ctx.beginPath();
    ctx.moveTo(lx - wBot, yBot); ctx.lineTo(lx - wTop, yTop);
    ctx.lineTo(lx + wTop, yTop); ctx.lineTo(lx + wBot, yBot);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#1b2450';
  ctx.fillRect(lx - 13, ly - 162, 26, 14);
  ctx.fillStyle = '#fff2b0';
  ctx.beginPath(); ctx.arc(lx, ly - 155, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e63950';
  ctx.beginPath(); ctx.moveTo(lx - 15, ly - 162); ctx.lineTo(lx, ly - 178); ctx.lineTo(lx + 15, ly - 162); ctx.closePath(); ctx.fill();
}

// One projected road slice: water/pier ground, rumble, tarmac, neon edges.
export function drawRoadSlice(ctx, p1, p2, seg) {
  const y1 = p1.y, y2 = p2.y;
  if (y2 >= y1) return;
  // Ground: harbor water with a boardwalk shoulder.
  const water = seg.alt ? '#123a5e' : '#103354';
  ctx.fillStyle = water;
  ctx.fillRect(0, y2, W, y1 - y2 + 1);
  // Water sparkle streaks.
  ctx.fillStyle = 'rgba(140,225,255,0.16)';
  for (let i = 0; i < 5; i++) {
    const sx = hash(seg.index * 41 + i * 7) * W;
    const sw = 26 + hash(seg.index * 13 + i) * 90 * p1.scale * 220;
    ctx.fillRect(sx, y2 + (y1 - y2) * hash(i + seg.index), Math.max(6, sw), Math.max(1, (y1 - y2) * 0.14));
  }
  const r1 = p1.w * 1.16, r2 = p2.w * 1.16;
  // Boardwalk shoulder (pier planks).
  ctx.fillStyle = seg.alt ? '#6b4a3a' : '#5f4033';
  poly(ctx, p1.x - r1, y1, p1.x + r1, y1, p2.x + r2, y2, p2.x - r2, y2);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  const plankStep = Math.max(8, p1.w * 0.16);
  for (let px = -r1; px < r1; px += plankStep) {
    const t2 = (px + r1) / (2 * r1);
    ctx.fillRect(p1.x + px, y2, 2, y1 - y2);
    void t2;
  }
  // Rumble strips.
  const rum1 = p1.w * 1.045, rum2 = p2.w * 1.045;
  ctx.fillStyle = seg.alt ? '#ff3860' : '#f6f8ff';
  poly(ctx, p1.x - rum1, y1, p1.x + rum1, y1, p2.x + rum2, y2, p2.x - rum2, y2);
  // Tarmac with a subtle centre sheen.
  const grad = ctx.createLinearGradient(p1.x - p1.w, 0, p1.x + p1.w, 0);
  grad.addColorStop(0, seg.alt ? '#2b3050' : '#272c48');
  grad.addColorStop(0.5, seg.alt ? '#3a4066' : '#343a5e');
  grad.addColorStop(1, seg.alt ? '#2b3050' : '#272c48');
  ctx.fillStyle = grad;
  poly(ctx, p1.x - p1.w, y1, p1.x + p1.w, y1, p2.x + p2.w, y2, p2.x - p2.w, y2);
  // Asphalt speckle.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 4; i++) {
    const fx = (hash(seg.index * 57 + i * 19) * 2 - 1) * p1.w * 0.92;
    ctx.fillRect(p1.x + fx, y2 + (y1 - y2) * hash(i * 3 + seg.index), Math.max(1.5, p1.w * 0.012), Math.max(1, (y1 - y2) * 0.2));
  }
  // Neon edge lines: cyan left, magenta right.
  const ew1 = Math.max(1.2, p1.w * 0.016), ew2 = Math.max(1, p2.w * 0.016);
  ctx.fillStyle = '#37e6ff';
  poly(ctx, p1.x - p1.w, y1, p1.x - p1.w + ew1, y1, p2.x - p2.w + ew2, y2, p2.x - p2.w, y2);
  ctx.fillStyle = '#ff4fd8';
  poly(ctx, p1.x + p1.w - ew1, y1, p1.x + p1.w, y1, p2.x + p2.w, y2, p2.x + p2.w - ew2, y2);
  // Lane dashes.
  if (seg.alt) {
    ctx.fillStyle = 'rgba(255,236,170,0.9)';
    for (const lane of [-0.34, 0.34]) {
      const lw1 = Math.max(1, p1.w * 0.014), lw2 = Math.max(0.8, p2.w * 0.014);
      poly(ctx, p1.x + lane * p1.w - lw1, y1, p1.x + lane * p1.w + lw1, y1,
        p2.x + lane * p2.w + lw2, y2, p2.x + lane * p2.w - lw2, y2);
    }
  }
  // Shortcut boardwalk lane glow on the right.
  if (seg.shortcut) {
    ctx.fillStyle = 'rgba(80,255,190,0.20)';
    poly(ctx, p1.x + p1.w * 0.55, y1, p1.x + p1.w * 1.14, y1,
      p2.x + p2.w * 1.14, y2, p2.x + p2.w * 0.55, y2);
    ctx.fillStyle = 'rgba(120,255,205,0.95)';
    const cw = Math.max(1.4, p1.w * 0.02);
    poly(ctx, p1.x + p1.w * 0.55, y1, p1.x + p1.w * 0.55 + cw, y1,
      p2.x + p2.w * 0.55 + cw, y2, p2.x + p2.w * 0.55, y2);
  }
  // Pier string-lights: glowing bulbs on posts along both edges.
  if (seg.index % 2 === 0 && p1.w > 26) {
    for (const side of [-1, 1]) {
      const bx = p1.x + side * p1.w * 1.13;
      const postH = Math.max(4, p1.w * 0.16);
      ctx.fillStyle = '#241a30';
      ctx.fillRect(bx - 1.5, y1 - postH, 3, postH);
      const bulbColors = ['#ffd166', '#ff5e8a', '#37e6ff', '#9dff70'];
      ctx.fillStyle = bulbColors[(seg.index / 2 + (side > 0 ? 2 : 0)) % 4];
      ctx.beginPath(); ctx.arc(bx, y1 - postH - 2, Math.max(2, p1.w * 0.018), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,230,170,0.35)';
      ctx.beginPath(); ctx.arc(bx, y1 - postH - 2, Math.max(4, p1.w * 0.042), 0, Math.PI * 2); ctx.fill();
    }
  }
  // Boost pad chevrons.
  if (seg.boost) {
    ctx.fillStyle = 'rgba(255,170,40,0.92)';
    for (const lane of [-0.45, 0, 0.45]) {
      const cx1 = p1.x + lane * p1.w, cx2 = p2.x + lane * p2.w;
      const hw1 = p1.w * 0.17, hw2 = p2.w * 0.17;
      ctx.beginPath();
      ctx.moveTo(cx1 - hw1, y1); ctx.lineTo(cx1, y1 - (y1 - y2) * 0.85);
      ctx.lineTo(cx1 + hw1, y1); ctx.lineTo(cx1 + hw1 * 0.55, y1);
      ctx.lineTo(cx2, y2 + (y1 - y2) * 0.3); ctx.lineTo(cx1 - hw1 * 0.55, y1);
      ctx.closePath(); ctx.fill();
      void cx2; void hw2;
    }
  }
  // Start/finish chequer band.
  if (seg.arch === 'start') {
    const cols = 10;
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = c % 2 ? '#10142e' : '#ffffff';
      const fx1 = p1.x - p1.w + (2 * p1.w * c) / cols;
      const fx2 = p2.x - p2.w + (2 * p2.w * c) / cols;
      poly(ctx, fx1, y1, fx1 + (2 * p1.w) / cols, y1,
        fx2 + (2 * p2.w) / cols, y2, fx2, y2);
    }
  }
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4) {
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

// Roadside props, scaled by projection. s = pixels per world unit factor.
export function drawProp(ctx, kind, x, y, s, t, seed) {
  const u = s; // ~ kart width in px at this depth
  if (u < 3) return;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'lamp') {
    ctx.fillStyle = '#1c2450';
    ctx.fillRect(-u * 0.03, -u * 1.5, u * 0.06, u * 1.5);
    ctx.fillRect(-u * 0.03, -u * 1.52, u * 0.34, u * 0.05);
    const glow = ctx.createRadialGradient(u * 0.3, -u * 1.44, 1, u * 0.3, -u * 1.44, u * 0.55);
    glow.addColorStop(0, 'rgba(255,220,150,0.85)');
    glow.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(u * 0.3 - u * 0.55, -u * 2.0, u * 1.1, u * 1.1);
    ctx.fillStyle = '#ffe6a3';
    ctx.beginPath(); ctx.arc(u * 0.3, -u * 1.44, u * 0.09, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'palm') {
    ctx.strokeStyle = '#4a3428'; ctx.lineWidth = Math.max(1.5, u * 0.09);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(u * 0.18, -u * 0.8, u * 0.42, -u * 1.35); ctx.stroke();
    ctx.strokeStyle = '#1e9e6a'; ctx.lineWidth = Math.max(1.2, u * 0.055);
    for (let i = 0; i < 7; i++) {
      const a = -0.3 - i * 0.42;
      ctx.beginPath();
      ctx.moveTo(u * 0.42, -u * 1.35);
      ctx.quadraticCurveTo(u * 0.42 + Math.cos(a) * u * 0.55, -u * 1.35 + Math.sin(a) * u * 0.4 - u * 0.18,
        u * 0.42 + Math.cos(a) * u * 0.95, -u * 1.35 + Math.sin(a) * u * 0.55 + u * 0.22);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.arc(u * 0.36, -u * 1.28, u * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(u * 0.5, -u * 1.3, u * 0.08, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'crate') {
    for (const [dx, dy, sz, c] of [[0, 0, 0.62, '#8a5a33'], [0.5, 0, 0.5, '#75502e'], [0.12, -0.6, 0.48, '#9a683c']]) {
      ctx.fillStyle = c;
      ctx.fillRect((dx - sz / 2) * u, (dy - sz) * u, sz * u, sz * u);
      ctx.strokeStyle = 'rgba(40,22,10,0.65)'; ctx.lineWidth = Math.max(1, u * 0.03);
      ctx.strokeRect((dx - sz / 2) * u, (dy - sz) * u, sz * u, sz * u);
      ctx.beginPath();
      ctx.moveTo((dx - sz / 2) * u, (dy - sz) * u); ctx.lineTo((dx + sz / 2) * u, dy * u);
      ctx.moveTo((dx + sz / 2) * u, (dy - sz) * u); ctx.lineTo((dx - sz / 2) * u, dy * u);
      ctx.stroke();
    }
  } else if (kind === 'barrel') {
    for (const [dx, c] of [[-0.22, '#c0392b'], [0.24, '#2471a3']]) {
      ctx.fillStyle = c;
      rr(ctx, (dx - 0.2) * u, -u * 0.62, u * 0.4, u * 0.62, u * 0.08); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillRect((dx - 0.2) * u, -u * 0.46, u * 0.4, u * 0.07);
      ctx.fillRect((dx - 0.2) * u, -u * 0.2, u * 0.4, u * 0.07);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect((dx - 0.13) * u, -u * 0.6, u * 0.09, u * 0.58);
    }
  } else if (kind === 'sign') {
    const labels = ['GO!', 'TURBO', 'GP', 'PIER 9', 'DRIFT'];
    const label = labels[Math.floor(hash(seed) * labels.length)];
    ctx.fillStyle = '#1c2450';
    ctx.fillRect(-u * 0.035, -u * 1.05, u * 0.07, u * 1.05);
    ctx.fillStyle = ['#ff3860', '#2979ff', '#00bfa5', '#ffb300'][Math.floor(hash(seed + 9) * 4)];
    rr(ctx, -u * 0.52, -u * 1.5, u * 1.04, u * 0.52, u * 0.09); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, u * 0.03);
    rr(ctx, -u * 0.47, -u * 1.45, u * 0.94, u * 0.42, u * 0.07); ctx.stroke();
    if (u > 26) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(u * 0.3)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, -u * 1.23);
    }
  } else if (kind === 'mast') {
    // Sailboat mast with a lit sail and hull.
    ctx.fillStyle = '#5d4037';
    ctx.beginPath();
    ctx.moveTo(-u * 0.75, 0); ctx.lineTo(u * 0.75, 0); ctx.lineTo(u * 0.45, -u * 0.24); ctx.lineTo(-u * 0.45, -u * 0.24);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d7dde8'; ctx.lineWidth = Math.max(1.2, u * 0.04);
    ctx.beginPath(); ctx.moveTo(0, -u * 0.2); ctx.lineTo(0, -u * 1.85); ctx.stroke();
    ctx.fillStyle = 'rgba(246,248,255,0.95)';
    ctx.beginPath(); ctx.moveTo(u * 0.05, -u * 1.8); ctx.lineTo(u * 0.72, -u * 0.3); ctx.lineTo(u * 0.05, -u * 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,170,0.9)';
    ctx.beginPath(); ctx.moveTo(-u * 0.05, -u * 1.65); ctx.lineTo(-u * 0.55, -u * 0.3); ctx.lineTo(-u * 0.05, -u * 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe6a3';
    ctx.beginPath(); ctx.arc(0, -u * 1.88, u * 0.06, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'buoy') {
    const bob = Math.sin(t * 2.2 + seed) * u * 0.05;
    ctx.fillStyle = '#e63950';
    ctx.beginPath();
    ctx.moveTo(-u * 0.3, bob); ctx.lineTo(-u * 0.16, -u * 0.55 + bob);
    ctx.lineTo(u * 0.16, -u * 0.55 + bob); ctx.lineTo(u * 0.3, bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-u * 0.24, -u * 0.34 + bob, u * 0.48, u * 0.13);
    ctx.fillStyle = '#ffe6a3';
    ctx.beginPath(); ctx.arc(0, -u * 0.66 + bob, u * 0.09, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'stand') {
    // Grandstand: tiered crowd under a striped canopy.
    const w = u * 2.5, h = u * 1.35;
    ctx.fillStyle = '#232c63';
    ctx.fillRect(-w / 2, -h, w, h);
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 22; i++) {
        const cx = -w / 2 + (i + 0.5) * (w / 22);
        const cy = -h + (row + 0.6) * (h / 4.6) + Math.sin(t * 6 + i * 1.7 + row) * u * 0.02;
        ctx.fillStyle = ['#ffd166', '#ff8fab', '#8be9fd', '#c3fa7c', '#f6f8ff'][Math.floor(hash(seed + row * 31 + i * 7) * 5)];
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.4, u * 0.045), 0, Math.PI * 2); ctx.fill();
      }
    }
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#f6f8ff' : '#ff3860';
      const sx = -w / 2 - u * 0.12 + i * ((w + u * 0.24) / 8);
      ctx.beginPath();
      ctx.moveTo(sx, -h - u * 0.3); ctx.lineTo(sx + (w + u * 0.24) / 8, -h - u * 0.3);
      ctx.lineTo(sx + (w + u * 0.24) / 8 - u * 0.06, -h); ctx.lineTo(sx + u * 0.06, -h);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#141b42';
    ctx.fillRect(-w / 2, -u * 0.16, w, u * 0.16);
  }
  ctx.restore();
}

// Start/finish gantry spanning the road.
export function drawGantry(ctx, cx, y, roadW, s, t, label) {
  const postH = s * 2.5;
  ctx.fillStyle = '#1c2450';
  ctx.fillRect(cx - roadW - s * 0.16, y - postH, s * 0.2, postH);
  ctx.fillRect(cx + roadW - s * 0.04, y - postH, s * 0.2, postH);
  // Chequer trim on posts.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#10142e' : '#ffffff';
    ctx.fillRect(cx - roadW - s * 0.16, y - postH + i * (postH / 8), s * 0.2, postH / 16);
    ctx.fillRect(cx + roadW - s * 0.04, y - postH + i * (postH / 8), s * 0.2, postH / 16);
  }
  const bw = roadW * 2 + s * 0.5, bh = s * 0.62;
  const grad = ctx.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
  grad.addColorStop(0, '#7c2bd8'); grad.addColorStop(0.5, '#e6398f'); grad.addColorStop(1, '#ff7043');
  ctx.fillStyle = grad;
  rr(ctx, cx - bw / 2, y - postH - bh * 0.4, bw, bh, s * 0.12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.4, s * 0.035);
  rr(ctx, cx - bw / 2 + 4, y - postH - bh * 0.4 + 4, bw - 8, bh - 8, s * 0.09); ctx.stroke();
  // Bunting flags under the banner.
  for (let i = 0; i < 16; i++) {
    const fx = cx - bw / 2 + (i + 0.5) * (bw / 16);
    const fy = y - postH + bh * 0.6 + Math.sin(i * 0.9) * s * 0.05;
    ctx.fillStyle = ['#ffd166', '#37e6ff', '#ff5e8a', '#9dff70'][i % 4];
    ctx.beginPath();
    ctx.moveTo(fx - s * 0.13, fy); ctx.lineTo(fx + s * 0.13, fy); ctx.lineTo(fx, fy + s * 0.3);
    ctx.closePath(); ctx.fill();
  }
  if (s > 30) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(s * 0.4)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.fillText(label, cx, y - postH + bh * 0.1);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  }
  void t;
}

// Floating item box: glowing cube with a bold question mark.
export function drawItemBox(ctx, x, y, s, t) {
  const bob = Math.sin(t * 3.2 + x * 0.01) * s * 0.1;
  const spin = Math.sin(t * 2.4 + x * 0.02);
  const w = s * (0.62 + Math.abs(spin) * 0.3), h = s * 0.92;
  const cy = y - s * 0.75 + bob;
  const glow = ctx.createRadialGradient(x, cy, 2, x, cy, s * 1.05);
  glow.addColorStop(0, 'rgba(255,205,80,0.55)');
  glow.addColorStop(1, 'rgba(255,205,80,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - s * 1.05, cy - s * 1.05, s * 2.1, s * 2.1);
  // Side face.
  ctx.fillStyle = '#e07b1f';
  ctx.beginPath();
  ctx.moveTo(x + w / 2, cy - h / 2); ctx.lineTo(x + w / 2 + s * 0.2, cy - h / 2 - s * 0.16);
  ctx.lineTo(x + w / 2 + s * 0.2, cy + h / 2 - s * 0.16); ctx.lineTo(x + w / 2, cy + h / 2);
  ctx.closePath(); ctx.fill();
  // Top face.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(x - w / 2, cy - h / 2); ctx.lineTo(x - w / 2 + s * 0.2, cy - h / 2 - s * 0.16);
  ctx.lineTo(x + w / 2 + s * 0.2, cy - h / 2 - s * 0.16); ctx.lineTo(x + w / 2, cy - h / 2);
  ctx.closePath(); ctx.fill();
  // Front face.
  const grad = ctx.createLinearGradient(x, cy - h / 2, x, cy + h / 2);
  grad.addColorStop(0, '#ffb340'); grad.addColorStop(1, '#f07f13');
  ctx.fillStyle = grad;
  rr(ctx, x - w / 2, cy - h / 2, w, h, s * 0.1); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = Math.max(1.4, s * 0.045);
  rr(ctx, x - w / 2 + 3, cy - h / 2 + 3, w - 6, h - 6, s * 0.08); ctx.stroke();
  if (s > 17) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(s * 0.66)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(120,50,0,0.6)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
    ctx.fillText('?', x, cy + s * 0.03);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  }
}

// A detailed kart seen from behind: tyres, bodywork, driver, spoiler,
// exhaust flames, number plate. s = kart width in px.
export function drawKart(ctx, x, y, s, racer, opts = {}) {
  const { steer = 0, flame = 0, shield = false, star = false, spin = 0, t = 0, namePlate = true } = opts;
  ctx.save();
  ctx.translate(x, y);
  if (spin) ctx.rotate(Math.sin(spin * Math.PI * 2) * 0.5);
  const bounce = Math.abs(Math.sin(t * 17 + racer.number * 2)) * s * 0.012;
  ctx.translate(0, -bounce);
  const lean = steer * s * 0.05;
  ctx.transform(1, 0, -lean / Math.max(1, s), 1, 0, 0);

  // Ground shadow.
  ctx.fillStyle = 'rgba(4,6,24,0.42)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.02, s * 0.58, s * 0.13, 0, 0, Math.PI * 2); ctx.fill();

  // Exhaust flames behind the kart.
  if (flame > 0) {
    for (const side of [-1, 1]) {
      const fl = s * (0.34 + flame * 0.5) * (0.85 + hash(Math.floor(t * 24) + side) * 0.4);
      const fg = ctx.createLinearGradient(0, -s * 0.16, 0, -s * 0.16 + fl);
      fg.addColorStop(0, 'rgba(140,240,255,0.95)');
      fg.addColorStop(0.45, 'rgba(60,150,255,0.85)');
      fg.addColorStop(1, 'rgba(60,90,255,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(side * s * 0.3 - s * 0.09, -s * 0.18);
      ctx.lineTo(side * s * 0.3 + s * 0.09, -s * 0.18);
      ctx.lineTo(side * s * 0.3, -s * 0.18 + fl);
      ctx.closePath(); ctx.fill();
    }
  }

  // Rear tyres with tread, hubs and shine.
  for (const side of [-1, 1]) {
    const tx = side * s * 0.44, tw = s * 0.24, th = s * 0.42;
    ctx.fillStyle = '#14161f';
    rr(ctx, tx - tw / 2, -th, tw, th, s * 0.07); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    for (let i = 0; i < 4; i++) ctx.fillRect(tx - tw / 2 + 2, -th + i * th * 0.26, tw - 4, th * 0.1);
    ctx.fillStyle = '#c8cfdd';
    ctx.beginPath(); ctx.arc(tx, -th * 0.42, s * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = racer.color;
    ctx.beginPath(); ctx.arc(tx, -th * 0.42, s * 0.04, 0, Math.PI * 2); ctx.fill();
    // Front tyre peeking out.
    ctx.fillStyle = '#1a1d29';
    rr(ctx, side * s * 0.4 - s * 0.07, -s * 0.52, s * 0.14, s * 0.3, s * 0.05); ctx.fill();
  }

  // Chassis and bodywork with gradient paint.
  const bodyGrad = ctx.createLinearGradient(-s * 0.45, 0, s * 0.45, 0);
  bodyGrad.addColorStop(0, shade(racer.color, 0.62));
  bodyGrad.addColorStop(0.32, racer.color);
  bodyGrad.addColorStop(0.55, shade(racer.color, 1.22));
  bodyGrad.addColorStop(1, shade(racer.color, 0.66));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-s * 0.46, -s * 0.08);
  ctx.quadraticCurveTo(-s * 0.5, -s * 0.42, -s * 0.3, -s * 0.5);
  ctx.lineTo(s * 0.3, -s * 0.5);
  ctx.quadraticCurveTo(s * 0.5, -s * 0.42, s * 0.46, -s * 0.08);
  ctx.quadraticCurveTo(0, s * 0.03, -s * 0.46, -s * 0.08);
  ctx.closePath(); ctx.fill();
  // Side pods.
  ctx.fillStyle = shade(racer.color, 0.8);
  rr(ctx, -s * 0.52, -s * 0.34, s * 0.18, s * 0.24, s * 0.07); ctx.fill();
  rr(ctx, s * 0.34, -s * 0.34, s * 0.18, s * 0.24, s * 0.07); ctx.fill();
  // Nose cone stripe.
  ctx.fillStyle = racer.accent;
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.5); ctx.lineTo(s * 0.1, -s * 0.5);
  ctx.lineTo(s * 0.16, -s * 0.14); ctx.lineTo(-s * 0.16, -s * 0.14);
  ctx.closePath(); ctx.fill();
  // Paint shine.
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.ellipse(-s * 0.24, -s * 0.4, s * 0.14, s * 0.05, -0.5, 0, Math.PI * 2); ctx.fill();

  // Seat back.
  ctx.fillStyle = '#20263f';
  rr(ctx, -s * 0.24, -s * 0.78, s * 0.48, s * 0.42, s * 0.1); ctx.fill();
  ctx.fillStyle = shade(racer.color, 0.9);
  rr(ctx, -s * 0.24, -s * 0.78, s * 0.48, s * 0.1, s * 0.05); ctx.fill();

  // Driver torso, arms to the wheel, gloves.
  ctx.fillStyle = shade(racer.color, 1.05);
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.42);
  ctx.quadraticCurveTo(-s * 0.22, -s * 0.78, 0, -s * 0.8);
  ctx.quadraticCurveTo(s * 0.22, -s * 0.78, s * 0.2, -s * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = racer.accent;
  ctx.fillRect(-s * 0.2, -s * 0.56, s * 0.4, s * 0.07);
  ctx.strokeStyle = shade(racer.color, 0.95);
  ctx.lineWidth = s * 0.11; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * s * 0.18, -s * 0.72);
    ctx.quadraticCurveTo(side * s * 0.34, -s * 0.62, side * s * 0.16 + steer * s * 0.06, -s * 0.52);
    ctx.stroke();
    ctx.fillStyle = '#f6f8ff';
    ctx.beginPath(); ctx.arc(side * s * 0.16 + steer * s * 0.06, -s * 0.52, s * 0.065, 0, Math.PI * 2); ctx.fill();
  }
  // Steering wheel.
  ctx.strokeStyle = '#14161f'; ctx.lineWidth = s * 0.045;
  ctx.beginPath(); ctx.ellipse(steer * s * 0.06, -s * 0.54, s * 0.17, s * 0.11, steer * 0.5, 0, Math.PI * 2); ctx.stroke();

  // Helmet: shell, centre stripe, visor glint, chin bar.
  const hx = steer * s * 0.04, hy = -s * 0.98, hr = s * 0.27;
  const helmGrad = ctx.createRadialGradient(hx - hr * 0.4, hy - hr * 0.5, hr * 0.2, hx, hy, hr * 1.25);
  helmGrad.addColorStop(0, shade(racer.color, 1.35));
  helmGrad.addColorStop(0.55, racer.color);
  helmGrad.addColorStop(1, shade(racer.color, 0.6));
  ctx.fillStyle = helmGrad;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.accent;
  ctx.beginPath();
  ctx.moveTo(hx - hr * 0.3, hy - hr * 0.95);
  ctx.quadraticCurveTo(hx, hy - hr * 1.08, hx + hr * 0.3, hy - hr * 0.95);
  ctx.lineTo(hx + hr * 0.22, hy + hr * 0.55);
  ctx.lineTo(hx - hr * 0.22, hy + hr * 0.55);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(16,24,52,0.92)';
  rr(ctx, hx - hr * 0.78, hy - hr * 0.28, hr * 1.56, hr * 0.42, hr * 0.2); ctx.fill();
  ctx.fillStyle = 'rgba(160,235,255,0.85)';
  ctx.beginPath(); ctx.ellipse(hx - hr * 0.34, hy - hr * 0.16, hr * 0.3, hr * 0.09, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(racer.color, 0.75);
  rr(ctx, hx - hr * 0.62, hy + hr * 0.42, hr * 1.24, hr * 0.34, hr * 0.16); ctx.fill();

  // Rear spoiler on struts, with end plates.
  ctx.fillStyle = '#20263f';
  ctx.fillRect(-s * 0.3, -s * 0.52, s * 0.07, s * 0.2);
  ctx.fillRect(s * 0.23, -s * 0.52, s * 0.07, s * 0.2);
  const wingGrad = ctx.createLinearGradient(-s * 0.55, 0, s * 0.55, 0);
  wingGrad.addColorStop(0, shade(racer.color, 0.7));
  wingGrad.addColorStop(0.5, shade(racer.color, 1.15));
  wingGrad.addColorStop(1, shade(racer.color, 0.7));
  ctx.fillStyle = wingGrad;
  rr(ctx, -s * 0.56, -s * 0.62, s * 1.12, s * 0.13, s * 0.05); ctx.fill();
  ctx.fillStyle = racer.accent;
  rr(ctx, -s * 0.56, -s * 0.62, s * 1.12, s * 0.045, s * 0.02); ctx.fill();
  ctx.fillStyle = shade(racer.color, 0.65);
  rr(ctx, -s * 0.6, -s * 0.7, s * 0.07, s * 0.3, s * 0.03); ctx.fill();
  rr(ctx, s * 0.53, -s * 0.7, s * 0.07, s * 0.3, s * 0.03); ctx.fill();

  // Exhaust pipes.
  ctx.fillStyle = '#9aa5bb';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * s * 0.3, -s * 0.16, s * 0.075, s * 0.055, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a2f42';
    ctx.beginPath(); ctx.ellipse(side * s * 0.3, -s * 0.16, s * 0.045, s * 0.032, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa5bb';
  }

  // Number plate.
  if (s > 34) {
    ctx.fillStyle = '#ffffff';
    rr(ctx, -s * 0.17, -s * 0.34, s * 0.34, s * 0.26, s * 0.05); ctx.fill();
    ctx.strokeStyle = '#20263f'; ctx.lineWidth = Math.max(1.2, s * 0.02);
    rr(ctx, -s * 0.17, -s * 0.34, s * 0.34, s * 0.26, s * 0.05); ctx.stroke();
    ctx.fillStyle = '#141b42';
    ctx.font = `900 ${Math.round(s * 0.21)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(racer.number), 0, -s * 0.2);
  }

  // Bubble shield.
  if (shield) {
    const sg = ctx.createRadialGradient(-s * 0.16, -s * 0.82, s * 0.08, 0, -s * 0.55, s * 0.76);
    sg.addColorStop(0, 'rgba(190,245,255,0.08)');
    sg.addColorStop(0.8, 'rgba(120,220,255,0.18)');
    sg.addColorStop(1, 'rgba(160,240,255,0.45)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(0, -s * 0.55, s * 0.74, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(200,250,255,0.8)'; ctx.lineWidth = Math.max(1.4, s * 0.022);
    ctx.beginPath(); ctx.arc(0, -s * 0.55, s * 0.74, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(0, -s * 0.55, s * 0.65, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
  }
  // Comet-star sparkles.
  if (star) {
    for (let i = 0; i < 7; i++) {
      const a = t * 5 + i * 0.9;
      const sx = Math.cos(a) * s * 0.62, sy = -s * 0.6 + Math.sin(a * 1.3) * s * 0.5;
      drawSparkle(ctx, sx, sy, s * 0.11, '#ffe66d');
    }
  }
  ctx.restore();

  // Name plate above the helmet (screen space, unleaned).
  if (namePlate && s > 52) {
    ctx.save();
    ctx.translate(x, y - s * 1.42 - bounce);
    ctx.font = `800 ${Math.max(11, Math.round(s * 0.17))}px system-ui, sans-serif`;
    const tw = ctx.measureText(racer.name).width + 16;
    ctx.fillStyle = 'rgba(10,14,40,0.78)';
    rr(ctx, -tw / 2, -13, tw, 24, 8); ctx.fill();
    ctx.fillStyle = racer.color;
    ctx.beginPath(); ctx.arc(-tw / 2 + 11, -1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(racer.name, 6, 0);
    ctx.restore();
  }
}

export function drawSparkle(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.18, -s * 0.18, s, 0);
  ctx.quadraticCurveTo(s * 0.18, s * 0.18, 0, s);
  ctx.quadraticCurveTo(-s * 0.18, s * 0.18, -s, 0);
  ctx.quadraticCurveTo(-s * 0.18, -s * 0.18, 0, -s);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Item icons for the HUD slot and roulette.
export function drawItemIcon(ctx, icon, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (icon === 'pepper') {
    ctx.fillStyle = '#e63950';
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.42);
    ctx.quadraticCurveTo(s * 0.5, -s * 0.3, s * 0.42, s * 0.18);
    ctx.quadraticCurveTo(s * 0.34, s * 0.52, -s * 0.05, s * 0.5);
    ctx.quadraticCurveTo(-s * 0.42, s * 0.44, -s * 0.38, s * 0.02);
    ctx.quadraticCurveTo(-s * 0.36, -s * 0.34, -s * 0.1, -s * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.ellipse(-s * 0.16, -s * 0.05, s * 0.1, s * 0.26, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e9e6a'; ctx.lineWidth = s * 0.11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.08, -s * 0.4);
    ctx.quadraticCurveTo(s * 0.05, -s * 0.62, s * 0.3, -s * 0.6); ctx.stroke();
    ctx.fillStyle = '#27ae60';
    ctx.beginPath(); ctx.ellipse(-s * 0.06, -s * 0.42, s * 0.24, s * 0.1, -0.3, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'bubble') {
    const g = ctx.createRadialGradient(-s * 0.2, -s * 0.25, s * 0.08, 0, 0, s * 0.58);
    g.addColorStop(0, 'rgba(220,250,255,0.25)');
    g.addColorStop(0.8, 'rgba(120,220,255,0.35)');
    g.addColorStop(1, 'rgba(160,240,255,0.75)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.56, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#bdf3ff'; ctx.lineWidth = s * 0.05;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.56, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.42, Math.PI * 1.05, Math.PI * 1.5); ctx.stroke();
  } else if (icon === 'star') {
    ctx.fillStyle = '#ffd93b';
    ctx.strokeStyle = '#e8a013'; ctx.lineWidth = s * 0.05; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? s * 0.28 : s * 0.58;
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a4d00';
    ctx.beginPath(); ctx.arc(-s * 0.14, -s * 0.06, s * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.14, -s * 0.06, s * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = s * 0.045;
    ctx.beginPath(); ctx.arc(0, s * 0.08, s * 0.16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  } else if (icon === 'jam') {
    ctx.fillStyle = '#8e44ad';
    ctx.beginPath(); ctx.ellipse(0, s * 0.28, s * 0.52, s * 0.24, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a55eea';
    ctx.beginPath(); ctx.ellipse(-s * 0.1, s * 0.2, s * 0.36, s * 0.17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(-s * 0.22, s * 0.14, s * 0.14, s * 0.06, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6c3483';
    rr(ctx, -s * 0.2, -s * 0.5, s * 0.4, s * 0.52, s * 0.08); ctx.fill();
    ctx.fillStyle = '#f6f8ff';
    rr(ctx, -s * 0.16, -s * 0.34, s * 0.32, s * 0.24, s * 0.04); ctx.fill();
    ctx.fillStyle = '#8e44ad';
    ctx.font = `900 ${Math.round(s * 0.2)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('JAM', 0, -s * 0.21);
  } else if (icon === 'gull') {
    ctx.fillStyle = '#f6f8ff';
    ctx.beginPath(); ctx.ellipse(0, s * 0.08, s * 0.34, s * 0.26, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.3, -s * 0.16, s * 0.19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb300';
    ctx.beginPath();
    ctx.moveTo(s * 0.46, -s * 0.2); ctx.lineTo(s * 0.72, -s * 0.1); ctx.lineTo(s * 0.46, -s * 0.02);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#141b42';
    ctx.beginPath(); ctx.arc(s * 0.34, -s * 0.2, s * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dbe4f5';
    ctx.beginPath();
    ctx.moveTo(-s * 0.05, -s * 0.05);
    ctx.quadraticCurveTo(-s * 0.55, -s * 0.62, -s * 0.78, -s * 0.5);
    ctx.quadraticCurveTo(-s * 0.45, -s * 0.08, -s * 0.3, s * 0.16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffb300'; ctx.lineWidth = s * 0.05; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.05, s * 0.32); ctx.lineTo(-s * 0.12, s * 0.52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.14, s * 0.3); ctx.lineTo(s * 0.1, s * 0.52); ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(s * 1.05)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, s * 0.04);
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h, accent) {
  ctx.fillStyle = 'rgba(9,13,38,0.82)';
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = accent || 'rgba(94,234,255,0.55)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
}

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}

export function fmtTime(sec) {
  if (!isFinite(sec)) return '--:--.--';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

// Full HUD: lap, position, item slot, standings, minimap, speed, drift.
export function drawHUD(ctx, st) {
  const { lap, laps, pos, total, time, item, roulette, speedKmh, drift, standings,
    minimap, muted, banner, bannerSub, t } = st;

  // Lap panel, top-left.
  panel(ctx, 18, 16, 196, 88, 'rgba(255,209,102,0.75)');
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 21px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('LAP', 36, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(`${lap}/${laps}`, 92, 62);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(fmtTime(time), 36, 92);

  // Position panel, top-right.
  panel(ctx, W - 214, 16, 196, 88, 'rgba(255,94,138,0.8)');
  ctx.fillStyle = '#ff8fab';
  ctx.font = '800 21px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('POS', W - 196, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(ordinal(pos), W - 138, 62);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`of ${total} karts`, W - 196, 92);

  // Item slot, top-centre.
  const slotX = W / 2 - 52, slotY = 14;
  panel(ctx, slotX, slotY, 104, 104, item || roulette ? 'rgba(255,205,80,0.95)' : 'rgba(255,255,255,0.35)');
  if (roulette) {
    const icons = ['pepper', 'bubble', 'star', 'jam', 'gull'];
    drawItemIcon(ctx, icons[Math.floor(t * 14) % icons.length], W / 2, slotY + 52, 62);
  } else if (item) {
    drawItemIcon(ctx, item.icon, W / 2, slotY + 46, 64);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(item.label, W / 2, slotY + 94);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = '900 58px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', W / 2, slotY + 54);
    ctx.textBaseline = 'alphabetic';
  }
  if (item) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('SPACE = USE ITEM', W / 2, slotY + 140);
  }

  // Standings ticker, right side.
  const sx = W - 214, sy = 118;
  panel(ctx, sx, sy, 196, 30 + standings.length * 25, 'rgba(255,255,255,0.28)');
  ctx.font = '800 17px system-ui, sans-serif'; ctx.textAlign = 'left';
  standings.forEach((r, i) => {
    const ry = sy + 30 + i * 25;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.28)';
      rr(ctx, sx + 6, ry - 18, 184, 23, 7); ctx.fill();
    }
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(sx + 22, ry - 6, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = r.isPlayer ? '#ffe9a8' : 'rgba(255,255,255,0.92)';
    ctx.fillText(`${i + 1}. ${r.name}`, sx + 38, ry);
  });

  // Minimap, bottom-left: circuit outline with live dots.
  const mx = 18, my = H - 178, mw = 216, mh = 132;
  panel(ctx, mx, my, mw, mh, 'rgba(94,234,255,0.55)');
  ctx.fillStyle = '#8be9fd';
  ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('MIDNIGHT MARINA', mx + 14, my + 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  minimap.outline.forEach(([px, py], i) => {
    const X = mx + 16 + px * (mw - 32), Y = my + 36 + py * (mh - 50);
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = 'rgba(55,230,255,0.85)'; ctx.lineWidth = 2;
  ctx.stroke();
  for (const d of minimap.dots) {
    const X = mx + 16 + d.x * (mw - 32), Y = my + 36 + d.y * (mh - 50);
    ctx.fillStyle = d.color;
    ctx.beginPath(); ctx.arc(X, Y, d.isPlayer ? 6 : 4.2, 0, Math.PI * 2); ctx.fill();
    if (d.isPlayer) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X, Y, 8.5, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // Drift meter above the minimap.
  if (drift > 0.02) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '800 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(drift >= 1 ? 'DRIFT BOOST READY — LET GO!' : 'DRIFTING…', mx + 2, my - 34);
    ctx.fillStyle = 'rgba(9,13,38,0.8)';
    rr(ctx, mx, my - 26, 216, 15, 7); ctx.fill();
    const dg = ctx.createLinearGradient(mx, 0, mx + 216, 0);
    dg.addColorStop(0, '#37e6ff'); dg.addColorStop(0.6, '#ffd166'); dg.addColorStop(1, '#ff5e3a');
    ctx.fillStyle = dg;
    rr(ctx, mx + 2, my - 24, 212 * Math.min(1, drift), 11, 5); ctx.fill();
  }

  // Speedometer, bottom-right.
  const cx = W - 112, cy = H - 104, cr = 82;
  ctx.fillStyle = 'rgba(9,13,38,0.82)';
  ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.stroke();
  const frac = Math.min(1, speedKmh / 210);
  ctx.strokeStyle = frac > 0.82 ? '#ff5e3a' : '#37e6ff';
  ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, cr - 9, Math.PI * 0.75, Math.PI * 0.75 + frac * Math.PI * 1.5); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(speedKmh)), cx, cy + 14);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('km/h', cx, cy + 40);

  // Centre banner (lap calls, countdown handled by caller).
  if (banner || bannerSub) {
    ctx.textAlign = 'center';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(10,14,40,0.55)';
    ctx.fillText(banner, W / 2 + 4, 252 + 4);
    const bg = ctx.createLinearGradient(0, 180, 0, 260);
    bg.addColorStop(0, '#aef4ff'); bg.addColorStop(1, '#37b6ff');
    ctx.fillStyle = bg;
    ctx.fillText(banner, W / 2, 252);
    if (bannerSub) {
      ctx.font = '800 27px system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
      ctx.fillText(bannerSub, W / 2, 292);
      ctx.shadowBlur = 0;
    }
  }

  // Controls footer.
  ctx.fillStyle = 'rgba(6,8,28,0.55)';
  ctx.fillRect(0, H - 30, W, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '700 16.5px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('A/D or ← → steer · W/↑ gas · S/↓ brake · SHIFT drift · SPACE item · mouse hold = gas · P pause · M mute' + (muted ? ' · MUTED' : ''), W / 2, H - 9);
}

export function drawTitle(ctx, t) {
  ctx.textAlign = 'center';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(8,10,34,0.6)';
  ctx.fillText('NEON HARBOR GP', W / 2 + 5, 158 + 5);
  const g = ctx.createLinearGradient(0, 80, 0, 165);
  g.addColorStop(0, '#aef4ff'); g.addColorStop(0.55, '#37e6ff'); g.addColorStop(1, '#ff4fd8');
  ctx.fillStyle = g;
  ctx.fillText('NEON HARBOR GP', W / 2, 158);
  ctx.font = '800 29px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 7;
  ctx.fillText('12 karts · 3 laps · items, drifts & a pier shortcut', W / 2, 202);
  ctx.shadowBlur = 0;
  const pulse = 0.72 + 0.28 * Math.sin(t * 4);
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, 640);
}

export function drawCountdown(ctx, n) {
  ctx.textAlign = 'center';
  // Start lights.
  const lx = W / 2, ly = 196;
  ctx.fillStyle = 'rgba(9,13,38,0.88)';
  rr(ctx, lx - 108, ly - 34, 216, 68, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
  rr(ctx, lx - 108, ly - 34, 216, 68, 16); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const lit = n === 0 ? true : i < 4 - n;
    ctx.fillStyle = n === 0 ? '#3dff7a' : lit ? '#ff3860' : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(lx - 62 + i * 62, ly, 24, 0, Math.PI * 2); ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(lx - 70 + i * 62, ly - 8, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillStyle = n === 0 ? '#3dff7a' : '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 14;
  ctx.fillText(n === 0 ? 'GO!' : String(n), W / 2 - 330, 452);
  ctx.shadowBlur = 0;
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(6,8,28,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 250, 210, 500, 300, 'rgba(94,234,255,0.7)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, 300);
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('P or ESC — resume', W / 2, 362);
  ctx.fillText('R — restart race', W / 2, 402);
  ctx.fillText('M — mute sound', W / 2, 442);
}

export function drawResults(ctx, results, playerPlace, t) {
  ctx.fillStyle = 'rgba(6,8,28,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(8,10,34,0.6)';
  ctx.fillText(playerPlace === 1 ? 'FINISH — 1st!' : `FINISH — ${ordinal(playerPlace)}`, W / 2 + 4, 132 + 4);
  const g = ctx.createLinearGradient(0, 60, 0, 140);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(1, '#ffb340');
  ctx.fillStyle = g;
  ctx.fillText(playerPlace === 1 ? 'FINISH — 1st!' : `FINISH — ${ordinal(playerPlace)}`, W / 2, 132);

  const px = W / 2 - 270, py = 168, pw = 540, rh = 33;
  panel(ctx, px, py, pw, 44 + results.length * rh + 14, 'rgba(255,209,102,0.8)');
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText('MIDNIGHT MARINA — FINAL STANDINGS', W / 2, py + 34);
  ctx.font = '800 21px system-ui, sans-serif';
  results.forEach((r, i) => {
    const ry = py + 44 + i * rh;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.3)';
      rr(ctx, px + 10, ry + 2, pw - 20, rh - 3, 8); ctx.fill();
    }
    ctx.fillStyle = i === 0 ? '#ffd93b' : 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.`, px + 34, ry + 24);
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(px + 92, ry + 16, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = r.isPlayer ? '#ffe9a8' : '#ffffff';
    ctx.fillText(r.name + (r.isPlayer ? '  (you)' : ''), px + 114, ry + 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(fmtTime(r.time), px + pw - 34, ry + 24);
    ctx.textAlign = 'center';
  });
  const pulse = 0.72 + 0.28 * Math.sin(t * 4);
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillText('ENTER — RACE AGAIN', W / 2, py + 44 + results.length * rh + 52);
}
