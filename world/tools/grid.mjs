// Derive the game's walking grid (src/engine.js, PLAN) from the 3D plan of the square.
// Run: node tools/grid.mjs  (from world/), then paste the printed rows into src/engine.js.
//
// The grid keeps the game's shape: 34 columns, rows 4–22 inside the square, rows 3 and 23 the
// walkways along the north and south kerbs. A cell is walkable when enough of it is paved
// (perimeter walk, plaza, paths, niches, the ring round the pond). Lawn is a flower bed ('c'),
// water and monuments are 'm', and trunks of the big trees 't'.
import { zone } from '../src/scenes/ground.js';
import { MONUMENTS, POND } from '../src/scenes/layout.js';

const W = 34, top = 3, bottom = 23, HALF_X = 33, HALF_Z = 36;
const cx = (gx) => -HALF_X + (gx / (W - 1)) * 2 * HALF_X;
const cz = (gy) => -HALF_Z + ((gy - top) / (bottom - top)) * 2 * HALF_Z;
const hx = HALF_X / (W - 1), hz = HALF_Z / (bottom - top);
const PAVED = new Set(['walk', 'plaza', 'path']);
const rows = [];
for (let gy = top + 1; gy < bottom; gy++) {
  let row = '';
  for (let gx = 0; gx < W; gx++) {
    let paved = 0, n = 0, water = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const z = zone(cx(gx) + i * hx * 0.7, cz(gy) + j * hz * 0.7);
      n++;
      if (PAVED.has(z)) paved++;
      if (z === 'pond' || z === 'island') water++;
    }
    const x = cx(gx), z = cz(gy);
    const mon = Math.hypot(x, z) < 3.2 || MONUMENTS.some((m) => m.kind !== 'pipoca' && m.kind !== 'banca' && Math.abs(m.x - x) < hx * 1.1 && Math.abs(m.z - z) < hz * 0.9);
    row += water >= 5 ? '~' : mon ? 'm' : paved >= 3 ? 'g' : 'c';
  }
  rows.push(row);
}
console.log(rows.map((r) => `        '${r}',`).join('\n'));
