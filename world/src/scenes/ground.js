import * as THREE from 'three';
import * as K from './kit.js';
import { toon } from '../engine/materials.js';
import { S, RC, WALK, PLAZA, PATH, STREET, SIDEWALK, EDGE, CROSS, NICHES, POND } from './layout.js';

// The ground of the whole diorama is one flat plane with a painted texture: cobbled streets,
// sidewalks, zebra crossings, the paved paths and plaza, and the lawns. The texture's alpha says
// how much each spot reflects when wet, so stone shines in the rain and grass does not.

const R = S + STREET;

/** Signed distance to a rounded square of half size h and corner radius r. */
export function sdRound(x, z, h, r) {
  const qx = Math.abs(x) - (h - r), qz = Math.abs(z) - (h - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}

const D = Math.SQRT1_2;
/** Distance to the nearest of the eight paths (four lines through the centre). */
export function pathDist(x, z) {
  return Math.min(Math.abs(x), Math.abs(z), Math.abs(x - z) * D, Math.abs(x + z) * D);
}
export const inSquare = (x, z) => sdRound(x, z, S, RC) < 0;

/** The pond in its own frame: u along the long axis. e < 1 is water, ring < 1 the path round it. */
export function pondLocal(x, z) {
  const dx = x - POND.x, dz = z - POND.z, c = Math.cos(POND.rot), s = Math.sin(POND.rot);
  const u = dx * c + dz * s, v = -dx * s + dz * c;
  const e = (u / POND.rx) ** 2 + (v / POND.rz) ** 2;
  const ring = (u / (POND.rx + POND.ring)) ** 2 + (v / (POND.rz + POND.ring)) ** 2;
  const isl = Math.hypot(u - POND.island.x, v - POND.island.z) / POND.island.r;
  return { u, v, e, ring, isl };
}
const inNiche = (x, z) => NICHES.some((n) => Math.hypot(x - n.x, z - n.z) < n.r);
const inner = (x, z) => sdRound(x, z, S - WALK, RC - WALK * 0.7) < 0;

/** What lies at (x, z): 'lawn' | 'path' | 'plaza' | 'walk' | 'street' | 'sidewalk' | 'lot'. */
export function zone(x, z) {
  if (inSquare(x, z)) {
    if (!inner(x, z)) return 'walk';
    const r = Math.hypot(x, z);
    if (r < PLAZA) return 'plaza';
    const p = pondLocal(x, z);
    if (p.e < 1) return p.isl < 1 ? 'island' : 'pond';
    if (p.ring < 1) return 'path';
    if (pathDist(x, z) < PATH || inNiche(x, z)) return 'path';
    return 'lawn';
  }
  if (streetAt(x, z)) return 'street';
  return streetDist(x, z) < SIDEWALK ? 'sidewalk' : 'lot';
}

function streetAt(x, z) {
  const ax = Math.abs(x), az = Math.abs(z);
  if ((ax <= R && az <= R) || (ax >= S && ax <= R) || (az >= S && az <= R)) return true;
  for (const c of CROSS) {
    if (c.side === 'N' && z < -R && Math.abs(x - c.at) < c.w / 2) return true;
    if (c.side === 'S' && z > R && Math.abs(x - c.at) < c.w / 2) return true;
    if (c.side === 'E' && x > R && Math.abs(z - c.at) < c.w / 2) return true;
    if (c.side === 'W' && x < -R && Math.abs(z - c.at) < c.w / 2) return true;
  }
  return false;
}

/** Distance from a point on a block to the nearest street. */
export function streetDist(x, z) {
  const ax = Math.abs(x), az = Math.abs(z);
  let d = Math.min(ax < S ? S - ax : ax > R ? ax - R : 0, az < S ? S - az : az > R ? az - R : 0);
  for (const c of CROSS) {
    if ((c.side === 'N' && z < -R) || (c.side === 'S' && z > R)) d = Math.min(d, Math.abs(x - c.at) - c.w / 2);
    if ((c.side === 'E' && x > R) || (c.side === 'W' && x < -R)) d = Math.min(d, Math.abs(z - c.at) - c.w / 2);
  }
  return d;
}

/** Zebra crossings: across each street at the middle of each side and near each corner. */
function zebra(x, z) {
  const ax = Math.abs(x), az = Math.abs(z);
  const across = (along, cross) => {
    // `cross` runs across the street (inside [S, R]); `along` is the position along it
    for (const at of [0, S - 4.2, -(S - 4.2)]) {
      const d = along - at;
      if (Math.abs(d) < 1.5 && cross > S + 0.3 && cross < R - 0.3) return ((d + 1.5) / 0.75) % 1 < 0.5;
    }
    return false;
  };
  if (ax >= S && ax <= R && az < S) return across(z, ax);
  if (az >= S && az <= R && ax < S) return across(x, az);
  return false;
}

// cheap hashes and value noise for the painted texture
const hash = (a, b) => {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const COL = {
  setts: [rgb('#77736c'), rgb('#6a665f'), rgb('#827b70'), rgb('#5f5c57'), rgb('#7d766a')], mortar: rgb('#2a2826'),
  pond: rgb('#24382e'), island: rgb('#4c6a38'),
  zebra: rgb('#d9d6cc'),
  kerb: rgb('#b9b3a6'),
  sidewalk: rgb('#99948b'), sidewalkLine: rgb('#77736b'),
  walk: rgb('#9b8679'), walkLine: rgb('#7d6a5f'),
  path: rgb('#a08d7e'), pathEdge: rgb('#77675c'),
  plaza: rgb('#bdb6aa'), ring: rgb('#8d8679'),
  grassA: rgb('#3d6a33'), grassB: rgb('#5d8c44'), soil: rgb('#5b4a37'),
  lot: rgb('#34312e'),
};

export function groundTexture(res = 3072) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = res;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(res, res);
  const px = img.data;
  const k = (2 * EDGE) / res;
  for (let py = 0; py < res; py++) {
    const z = -EDGE + (py + 0.5) * k;
    for (let pxi = 0; pxi < res; pxi++) {
      const x = -EDGE + (pxi + 0.5) * k;
      let c, a = 230, f = 1;
      const zn = zone(x, z);
      if (zn === 'street') {
        if (zebra(x, z)) { c = COL.zebra; a = 200; f = 0.95 + hash(pxi >> 2, py >> 2) * 0.08; }
        else {
          // paralelepípedos: granite setts in rows across the street, each with a lit upper edge
          const ax = Math.abs(x), az = Math.abs(z);
          const alongZ = ax >= S && ax <= R && az < S + STREET;
          const p = alongZ ? z : x, q = alongZ ? x : z;
          const row = Math.floor(q / 0.17), off = row & 1 ? 0.13 : 0;
          const col = Math.floor((p + off) / 0.27);
          const fx = (p + off) / 0.27 - col, fz = q / 0.17 - row;
          if (fx < 0.13 || fz < 0.17) { c = COL.mortar; f = 0.9 + hash(col, row) * 0.2; }
          else {
            c = COL.setts[Math.floor(hash(col, row) * COL.setts.length)];
            f = (0.88 + hash(col * 7, row * 3) * 0.22) * (fz < 0.34 ? 1.16 : fz > 0.84 ? 0.8 : 1) * (fx < 0.26 ? 1.06 : fx > 0.9 ? 0.86 : 1);
          }
          a = 255;
        }
      } else if (zn === 'sidewalk') {
        const d = streetDist(x, z);
        if (d < 0.16) { c = COL.kerb; a = 160; }
        else {
          const fx = (x / 0.55) % 1, fz = (z / 0.55) % 1;
          c = Math.abs(fx) < 0.06 || Math.abs(fz) < 0.06 ? COL.sidewalkLine : COL.sidewalk;
          f = 0.92 + hash(Math.floor(x / 0.55), Math.floor(z / 0.55)) * 0.14;
          a = 190;
        }
      } else if (zn === 'lot') { c = COL.lot; a = 0; }
      else if (zn === 'pond') { c = COL.pond; a = 0; }
      else if (zn === 'island') { c = COL.island; a = 0; f = 0.85 + hash(pxi, py) * 0.3; }
      else if (zn === 'walk') {
        const sq = sdRound(x, z, S, RC);
        if (sq > -0.18) { c = COL.kerb; a = 160; }
        else {
          const row = Math.floor(z / 0.13), off = row & 1 ? 0.13 : 0;
          const col = Math.floor((x + off) / 0.26);
          c = ((x + off) / 0.26 - col) < 0.08 || (z / 0.13 - row) < 0.12 ? COL.walkLine : COL.walk;
          f = 0.9 + hash(col, row) * 0.18;
        }
      } else if (zn === 'plaza') {
        const r = Math.hypot(x, z);
        const ring = [4.1, 5.7, 7.2, PLAZA - 0.25].some((rr) => Math.abs(r - rr) < 0.12);
        const ang = Math.atan2(z, x) / (Math.PI / 16);
        const spoke = r > 4.1 && Math.abs(ang - Math.round(ang)) * (Math.PI / 16) * r < 0.05;
        c = ring || spoke ? COL.ring : COL.plaza;
        f = 0.94 + hash(Math.floor(x / 0.3), Math.floor(z / 0.3)) * 0.1;
      } else if (zn === 'path') {
        const pr = pondLocal(x, z);
        const onRing = pr.ring < 1 && pathDist(x, z) > PATH - 0.16;
        const edge = onRing ? pr.ring > 0.9 || pr.e < 1.1 : pathDist(x, z) > PATH - 0.16 && !NICHES.some((n) => Math.hypot(x - n.x, z - n.z) < n.r - 0.2);
        const nicheRim = NICHES.some((n) => Math.abs(Math.hypot(x - n.x, z - n.z) - (n.r - 0.12)) < 0.1);
        c = edge || nicheRim ? COL.pathEdge : COL.path;
        f = 0.9 + hash(Math.floor(x / 0.28), Math.floor(z / 0.14)) * 0.16;
      } else {
        // lawn: low patches of lighter and darker grass, worn earth near the path edges
        const n = vnoise(x * 0.35, z * 0.35) * 0.65 + vnoise(x * 1.3, z * 1.3) * 0.35;
        const worn = pathDist(x, z) < PATH + 0.35 && vnoise(x * 2.2, z * 2.2) > 0.45;
        const g = COL.grassA, h = COL.grassB;
        c = worn ? COL.soil : [g[0] + (h[0] - g[0]) * n, g[1] + (h[1] - g[1]) * n, g[2] + (h[2] - g[2]) * n];
        f = 0.9 + hash(pxi, py) * 0.18;
        a = 0;
      }
      const o = (py * res + pxi) * 4;
      px[o] = Math.min(255, c[0] * f);
      px[o + 1] = Math.min(255, c[1] * f);
      px[o + 2] = Math.min(255, c[2] * f);
      px[o + 3] = a;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.premultiplyAlpha = false;
  return tex;
}

/** The ground plane on the mirror plane, plus the dark slab under the diorama. */
export function ground() {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(2 * EDGE, 2 * EDGE);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.004, 0);
  const mat = toon('#ffffff', { map: groundTexture(), reflMask: true, noise: 0.08, noiseScale: 3, reflect: 0.03, reflectWet: 0.62, puddles: 0.72 });
  g.add(K.mesh(geo, mat, { cast: false }));
  const slab = new THREE.BoxGeometry(2 * EDGE, 3, 2 * EDGE);
  slab.translate(0, -1.5, 0);
  g.add(K.mesh(slab, toon('#2b2a2e', { noise: 0.2 }), { cast: false }));
  return g;
}

/** Grass tufts over the lawns, and a few flower beds. */
export function lawnDressing(rand) {
  const g = new THREE.Group();
  const place = () => {
    const x = (rand() * 2 - 1) * S, z = (rand() * 2 - 1) * S;
    return zone(x, z) === 'lawn' && pathDist(x, z) > PATH + 0.2 ? [x, 0, z] : null;
  };
  g.add(K.grass(rand, 9000, place, ['#4f7d3d', '#5e8c47', '#446f36', '#6a9650']));
  return g;
}
