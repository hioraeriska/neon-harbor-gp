// Neon Harbor GP — track definition: the Midnight Marina circuit.
// A closed loop of fixed-length segments. Each segment carries a curve,
// a hill height, roadside props, and optional item / boost / shortcut data.

export const SEG_LEN = 200;          // world units per segment
export const ROAD_HALF = 2100;       // half road width in world units
export const LAPS = 3;

const PROP_KINDS = ['lamp', 'crate', 'barrel', 'palm', 'sign', 'mast', 'buoy'];

function addSection(segs, count, curve, hill, opts = {}) {
  const startY = segs.length ? segs[segs.length - 1].y2 : 0;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const ease = t * t * (3 - 2 * t);
    const y1 = startY + hill * ease;
    const t2 = (i + 1) / count;
    const y2 = startY + hill * (t2 * t2 * (3 - 2 * t2));
    const idx = segs.length;
    const seg = {
      index: idx, curve: curve * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5),
      y1, y2, props: [], itemRow: false, boost: false, shortcut: false,
      arch: null, zone: opts.zone || 'marina',
    };
    // Roadside dressing, deterministic so every render matches.
    if (idx % 3 === 0) seg.props.push({ kind: 'lamp', side: idx % 6 === 0 ? -1 : 1, off: 1.28 });
    if (idx % 5 === 2) seg.props.push({ kind: PROP_KINDS[idx % PROP_KINDS.length], side: -1, off: 1.45 + (idx % 3) * 0.3 });
    if (idx % 6 === 4) seg.props.push({ kind: PROP_KINDS[(idx + 3) % PROP_KINDS.length], side: 1, off: 1.5 + (idx % 4) * 0.28 });
    if (idx % 17 === 9) seg.props.push({ kind: 'stand', side: idx % 34 === 9 ? -1 : 1, off: 2.35 });
    if (opts.itemAt && i === opts.itemAt) seg.itemRow = true;
    if (opts.boostAt && i === opts.boostAt) seg.boost = true;
    if (opts.shortcut) seg.shortcut = true;
    segs.push(seg);
  }
}

export function buildTrack() {
  const segs = [];
  // Start straight under the gantry, past the grandstands.
  addSection(segs, 26, 0, 0, { zone: 'grid' });
  addSection(segs, 30, 1.6, 500, { itemAt: 14 });
  addSection(segs, 24, -2.4, -300, { boostAt: 10 });
  addSection(segs, 34, 3.2, 900, { itemAt: 18, zone: 'lighthouse' });
  addSection(segs, 22, 0, -900, { boostAt: 8 });
  // The pier shortcut: hold the right-hand boardwalk lane to skip the bend.
  addSection(segs, 30, -3.6, 200, { shortcut: true, zone: 'pier' });
  addSection(segs, 26, 2.2, 700, { itemAt: 12 });
  addSection(segs, 28, -1.4, -500, { boostAt: 16, zone: 'ferris' });
  addSection(segs, 24, 4.0, 400, { itemAt: 10 });
  addSection(segs, 26, -2.8, -600, {});
  addSection(segs, 22, 0, 0, { boostAt: 6, zone: 'finish' });
  // Close the loop smoothly back to height zero.
  const lastY = segs[segs.length - 1].y2;
  addSection(segs, 18, 0.8, -lastY, { zone: 'finish' });

  segs[2].arch = 'start';
  segs[3].props.push({ kind: 'stand', side: -1, off: 2.4 });
  segs[3].props.push({ kind: 'stand', side: 1, off: 2.4 });
  const total = segs.length;
  for (let i = 0; i < total; i++) {
    segs[i].z1 = i * SEG_LEN;
    segs[i].z2 = (i + 1) * SEG_LEN;
    segs[i].alt = Math.floor(i / 3) % 2 === 0;
  }
  return { segments: segs, length: total * SEG_LEN, count: total };
}

// Item box lateral positions (road units, -1..1 is the tarmac).
export const ITEM_LANES = [-0.72, -0.36, 0, 0.36, 0.72];

export const RACERS = [
  { name: 'YOU',    color: '#ff3b57', accent: '#ffd166', number: 7 },
  { name: 'Vega',   color: '#7c4dff', accent: '#b388ff', number: 1 },
  { name: 'Marlo',  color: '#00bfa5', accent: '#a7ffeb', number: 2 },
  { name: 'Suki',   color: '#ffb300', accent: '#ffe082', number: 3 },
  { name: 'Bram',   color: '#26a69a', accent: '#80cbc4', number: 4 },
  { name: 'Nixie',  color: '#2979ff', accent: '#82b1ff', number: 5 },
  { name: 'Petal',  color: '#ec407a', accent: '#f8bbd0', number: 6 },
  { name: 'Orin',   color: '#ff7043', accent: '#ffccbc', number: 8 },
  { name: 'Tide',   color: '#00acc1', accent: '#84ffff', number: 9 },
  { name: 'Juno',   color: '#ab47bc', accent: '#e1bee7', number: 10 },
  { name: 'Koda',   color: '#9ccc65', accent: '#dcedc8', number: 11 },
  { name: 'Rhea',   color: '#ef5350', accent: '#ffcdd2', number: 12 },
];

export const ITEMS = [
  { id: 'turbo',  label: 'TURBO PEPPER', icon: 'pepper' },
  { id: 'shield', label: 'BUBBLE SHIELD', icon: 'bubble' },
  { id: 'star',   label: 'COMET STAR', icon: 'star' },
  { id: 'slick',  label: 'SLICK JAM', icon: 'jam' },
  { id: 'seeker', label: 'SEAGULL SEEKER', icon: 'gull' },
];
