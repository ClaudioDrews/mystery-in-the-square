import * as THREE from 'three';
import * as K from './kit.js';
import { toon } from '../engine/materials.js';
import { building as modernBlock } from './kit-city.js';

// Façades in the Pelotas eclectic manner: stuccoed sobrados in pastel colours with white trim,
// a rusticated socle with cellar vents, pilasters, tall windows under pediments or segmental
// hoods, iron balconies, a balustraded parapet with urns and statues, and a tiled hip roof.
// Builders work in local space: the façade on the plane z = 0 facing +z, the building centred on
// x, running back to z = -d. Everything with the same material is merged into one mesh.

const WALL = toon('#ffffff', { vertexColors: true, noise: 0.13, noiseScale: 4 });
const DARK = toon('#252b36', { noise: 0, wet: 0.3 });
const LIT_WARM = K.glass('#ffc470', 2.3, '#262c38');
const LIT_COOL = K.glass('#a6c4ff', 1.7, '#262c38');
const IRON = '#262a31', WOOD = '#5b3b29', TILE = '#9c5438', SLATE = '#56646e', STONE = '#b9b2a4';

const shade = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();

const SHAPES = new Map();
/** Extruded profile, cached: 'tri' (pediment), 'seg' (segmental hood), 'arch' (half disc). */
function profile(kind) {
  if (SHAPES.has(kind)) return SHAPES.get(kind);
  const s = new THREE.Shape();
  if (kind === 'tri') { s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0, 0.32); s.closePath(); }
  else if (kind === 'seg') { s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.quadraticCurveTo(0, 0.5, -0.5, 0); }
  else { s.moveTo(-0.5, 0); s.absarc(0, 0, 0.5, 0, Math.PI, false); s.closePath(); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 8 });
  SHAPES.set(kind, g);
  return g;
}

class Builder {
  constructor(rand) {
    this.rand = rand;
    this.wall = [];
    this.dark = [];
    this.warm = [];
    this.cool = [];
  }
  add(geo, col) {
    this.wall.push(K.paint(geo, col));
    return geo;
  }
  box(w, h, d, x, y, z, col) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    return this.add(g, col);
  }
  /** A pane of glass: lit at night or not, by chance. */
  glass(w, h, x, y, z, p = 0.38) {
    const g = new THREE.BoxGeometry(w, h, 0.04);
    g.translate(x, y + h / 2, z);
    const r = this.rand();
    (r < p * 0.85 ? this.warm : r < p ? this.cool : this.dark).push(g);
  }
  shape(kind, w, h, depth, x, y, z, col) {
    const g = profile(kind).clone();
    g.scale(w, h * (kind === 'tri' ? 1 / 0.32 : 2), depth);
    g.translate(x, y, z);
    return this.add(g, col);
  }
  cyl(r, h, x, y, z, col, seg = 8, r2 = r) {
    const g = new THREE.CylinderGeometry(r, r2, h, seg);
    g.translate(x, y + h / 2, z);
    return this.add(g, col);
  }
  /** Small urn or statue on a parapet pedestal. */
  ornament(kind, x, y, z, col = '#f2efe8') {
    if (kind === 'urn') {
      this.cyl(0.07, 0.12, x, y, z, col, 6, 0.1);
      const b = new THREE.SphereGeometry(0.13, 8, 6);
      b.scale(1, 1.2, 1);
      b.translate(x, y + 0.26, z);
      this.add(b, col);
      this.cyl(0.03, 0.12, x, y + 0.36, z, col, 5);
    } else {
      this.cyl(0.11, 0.1, x, y, z, col, 6);
      const body = new THREE.CapsuleGeometry(0.09, 0.32, 2, 6);
      body.translate(x, y + 0.34, z);
      this.add(body, col);
      const head = new THREE.SphereGeometry(0.07, 6, 5);
      head.translate(x, y + 0.62, z);
      this.add(head, col);
    }
  }
  roof(w, d, h, x, y, z, col = TILE) {
    const g = hipRoof(w, d, h);
    g.translate(x, y, z);
    return this.add(g, col);
  }
  build() {
    const g = new THREE.Group();
    const put = (list, mat) => { if (list.length) g.add(K.mesh(K.merge(list), mat)); };
    put(this.wall, WALL);
    put(this.dark, DARK);
    put(this.warm, LIT_WARM);
    put(this.cool, LIT_COOL);
    return g;
  }
}

/** Hip roof over a w x d rectangle, ridge along the longer side. */
export function hipRoof(w, d, h) {
  const a = Math.min(w, d) / 2;
  const v = [];
  const P = (x, y, z) => v.push(x, y, z);
  const tri = (p, q, r) => { P(...p); P(...q); P(...r); };
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  if (w >= d) {
    const r0 = [x0 + a, h, 0], r1 = [x1 - a, h, 0];
    tri([x0, 0, z1], [x1, 0, z1], r1); tri([x0, 0, z1], r1, r0);
    tri([x1, 0, z0], [x0, 0, z0], r0); tri([x1, 0, z0], r0, r1);
    tri([x0, 0, z0], [x0, 0, z1], r0);
    tri([x1, 0, z1], [x1, 0, z0], r1);
  } else {
    const r0 = [0, h, z0 + a], r1 = [0, h, z1 - a];
    tri([x1, 0, z1], [x1, 0, z0], r0); tri([x1, 0, z1], r0, r1);
    tri([x0, 0, z0], [x0, 0, z1], r1); tri([x0, 0, z0], r1, r0);
    tri([x0, 0, z1], [x1, 0, z1], r1);
    tri([x1, 0, z0], [x0, 0, z0], r0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * A window opening on the front plane: glass, jambs, sill and a head (pediment, segmental hood,
 * flat cornice or round arch), with an iron balcony when asked.
 */
function opening(b, x, y, w, h, { head = 'pediment', trim, balcony = false, door = false, headCol } = {}) {
  const hc = headCol || trim;
  if (head === 'arch') {
    b.glass(w, h - w / 2, x, y, 0.03);
    const top = profile('arch').clone();
    top.scale(w, w, 0.04);
    top.translate(x, y + h - w / 2, 0.01);
    b.dark.push(top);
    b.shape('arch', w + 0.22, (w + 0.22) / 2, 0.06, x, y + h - w / 2, 0.0, trim);
  } else {
    if (door) {
      b.box(w, h, 0.05, x, y + h / 2, 0.03, WOOD);
      b.box(w * 0.8, 0.04, 0.06, x, y + h * 0.72, 0.04, shade(WOOD, 0.7));
    } else b.glass(w, h, x, y, 0.035);
  }
  b.box(0.09, h, 0.07, x - w / 2 - 0.045, y + h / 2, 0.035, trim);
  b.box(0.09, h, 0.07, x + w / 2 + 0.045, y + h / 2, 0.035, trim);
  if (!door && !balcony) b.box(w + 0.3, 0.07, 0.14, x, y - 0.035, 0.07, trim);
  const ty = y + h + 0.02;
  if (head === 'pediment') {
    b.box(w + 0.3, 0.08, 0.14, x, ty + 0.04, 0.07, hc);
    b.shape('tri', w + 0.36, 0.3, 0.12, x, ty + 0.08, 0.0, hc);
  } else if (head === 'seg') {
    b.box(w + 0.3, 0.08, 0.14, x, ty + 0.04, 0.07, hc);
    b.shape('seg', w + 0.36, 0.2, 0.12, x, ty + 0.08, 0.0, hc);
  } else if (head === 'cornice') {
    b.box(w + 0.18, 0.16, 0.06, x, ty + 0.08, 0.03, shade(trim, 0.92));
    b.box(w + 0.36, 0.07, 0.16, x, ty + 0.19, 0.08, hc);
  }
  if (balcony) {
    const bw = w + 0.5;
    b.box(bw, 0.08, 0.42, x, y - 0.02, 0.21, STONE);
    b.box(bw, 0.035, 0.035, x, y + 0.5, 0.41, IRON);
    for (let i = 0; i <= Math.round(bw / 0.11); i++) b.box(0.022, 0.48, 0.022, x - bw / 2 + (i * bw) / Math.round(bw / 0.11), y + 0.26, 0.41, IRON);
    for (const s of [-1, 1]) b.box(0.035, 0.48, 0.4, x + (s * bw) / 2, y + 0.26, 0.21, IRON);
    for (const s of [-1, 1]) b.box(0.07, 0.18, 0.3, x + s * (bw / 2 - 0.12), y - 0.15, 0.15, STONE);
  }
}

/** Plain windows on a side wall (corner buildings, side streets). sx = ±1 picks the wall. */
function sideWindows(b, w, d, sx, floors, trim) {
  const x = (sx * w) / 2;
  const n = Math.max(1, Math.floor((d - 1) / 1.7));
  for (const f of floors) {
    for (let i = 0; i < n; i++) {
      const z = -0.9 - i * 1.7 - 0.4;
      const g = new THREE.BoxGeometry(0.04, f.h, 0.66);
      g.translate(x + sx * 0.03, f.y + f.h / 2, z);
      const r = b.rand();
      (r < 0.3 ? b.warm : r < 0.36 ? b.cool : b.dark).push(g);
      b.box(0.07, 0.08, 0.95, x + sx * 0.05, f.y + f.h + 0.1, z, trim);
    }
  }
}

/**
 * The common sobrado. Options pick the details; the named buildings are sobrados with extras.
 */
export function sobrado(rand, o) {
  const b = new Builder(rand);
  const w = o.w, d = o.d ?? 10, color = o.color, trim = o.trim ?? '#f2eadb';
  const floors = o.floors ?? 2;
  const baseH = o.baseH ?? 0.5;
  const fh = [o.f0 ?? 2.3, ...Array(floors - 1).fill(o.f1 ?? 2.15)];
  const H = baseH + fh.reduce((a, c) => a + c, 0);
  const top = H + 0.42;
  const n = o.bays ?? Math.max(2, Math.round(w / 1.55));
  const bay = w / n;
  const head = o.head ?? (rand() < 0.5 ? 'pediment' : rand() < 0.5 ? 'seg' : 'cornice');
  const headUp = o.headUp ?? head;
  const parapet = o.parapet ?? (rand() < 0.6 ? 'balustrade' : 'solid');
  const pilCol = o.pilaster ?? shade(trim, 0.97);

  // body, socle, cornices
  b.box(w, top, d, 0, top / 2, -d / 2, color);
  b.box(w + 0.06, baseH, 0.08, 0, baseH / 2, 0.02, o.socle ?? shade(color, 0.78));
  if (o.rust) for (let y = baseH + 0.32; y < baseH + fh[0] - 0.1; y += 0.32) b.box(w + 0.01, 0.03, 0.02, 0, y, 0.006, shade(color, 0.82));
  let y = baseH;
  const floorList = [];
  fh.forEach((h, i) => {
    floorList.push({ y: y + 0.35, h: h - 0.8 });
    y += h;
    if (i < fh.length - 1) b.box(w + 0.1, 0.13, 0.14, 0, y, 0.06, trim);
  });
  b.box(w + 0.06, 0.3, 0.06, 0, H + 0.15, 0.02, shade(trim, 0.95));
  b.box(w + 0.34, 0.12, 0.32, 0, H + 0.36, 0.1, trim);
  // pilasters
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + i * bay + (i === 0 ? 0.08 : i === n ? -0.08 : 0);
    b.box(0.17, H - baseH, 0.07, x, baseH + (H - baseH) / 2, 0.035, pilCol);
  }
  // openings
  const mid = (n - 1) / 2;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + bay * (i + 0.5);
    const ww = Math.min(0.78, bay * 0.5);
    let fy = baseH;
    fh.forEach((h, f) => {
      if (f === 0) {
        const isDoor = o.door !== false && Math.abs(i - mid) < 0.6;
        if (isDoor) opening(b, x, fy, ww + 0.15, h - 0.5, { head: 'cornice', trim, door: true });
        else {
          opening(b, x, fy + 0.45, ww, h - 1.05, { head, trim, headCol: o.gold });
          if (o.vents !== false) b.box(0.36, 0.2, 0.03, x, baseH * 0.5, 0.07, IRON);
        }
      } else {
        const bal = o.balconies === 'all' || (o.balconies === 'center' && Math.abs(i - mid) < 1) || (o.balconies === true && (i + f) % 1 === 0);
        opening(b, x, fy + 0.12, ww, h - 0.65, { head: headUp, trim, balcony: bal, headCol: o.gold });
      }
      fy += h;
    });
  }
  // parapet
  if (parapet === 'balustrade') {
    b.box(w, 0.12, 0.32, 0, top + 0.06, -0.02, trim);
    b.box(w + 0.04, 0.07, 0.34, 0, top + 0.6, -0.02, trim);
    const cnt = Math.round(w / 0.2);
    for (let i = 0; i < cnt; i++) b.cyl(0.04, 0.42, -w / 2 + (i + 0.5) * (w / cnt), top + 0.12, -0.02, trim, 5, 0.055);
  } else {
    b.box(w, 0.62, 0.3, 0, top + 0.31, -0.02, color);
    b.box(w + 0.06, 0.07, 0.34, 0, top + 0.64, -0.02, trim);
    for (let i = 0; i < n; i++) b.box(bay * 0.6, 0.3, 0.02, -w / 2 + bay * (i + 0.5), top + 0.3, 0.135, shade(color, 0.9));
  }
  const pedestals = [];
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + i * bay + (i === 0 ? 0.13 : i === n ? -0.13 : 0);
    b.box(0.28, 0.72, 0.36, x, top + 0.36, -0.02, trim);
    pedestals.push(x);
  }
  const statues = o.statues ?? 0;
  pedestals.forEach((x, i) => {
    const center = Math.abs(i - n / 2) <= statues / 2 - 0.5;
    if (statues && center) b.ornament('statue', x, top + 0.72, -0.02, o.statueCol);
    else if (o.urns !== false) b.ornament('urn', x, top + 0.72, -0.02, o.statueCol ?? trim);
  });
  // centre piece over the parapet
  const cw = Math.min(w * 0.45, bay * 1.8);
  if (o.central === 'pediment') {
    b.box(cw, 0.5, 0.3, 0, top + 0.25, 0.02, color);
    b.shape('tri', cw + 0.3, 0.75, 0.34, 0, top + 0.68, -0.14, trim);
    b.shape('tri', cw - 0.2, 0.5, 0.36, 0, top + 0.72, -0.14, shade(color, 1.02));
  } else if (o.central === 'curve') {
    b.box(cw, 0.55, 0.3, 0, top + 0.27, 0.02, color);
    b.shape('seg', cw + 0.3, 0.6, 0.34, 0, top + 0.64, -0.14, trim);
    b.shape('seg', cw - 0.3, 0.42, 0.36, 0, top + 0.66, -0.14, color);
  }
  if (o.globe) {
    b.cyl(0.18, 0.4, 0, top + 1.3, -0.05, trim, 8);
    const s = new THREE.SphereGeometry(0.38, 12, 8);
    s.translate(0, top + 2.05, -0.05);
    b.add(s, '#6a8a8c');
  }
  if (o.flags) for (const s of [-1, 1]) { b.cyl(0.025, 1.6, s * w * 0.3, top + 0.7, -0.4, '#d8d8d8', 4); b.box(0.5, 0.32, 0.02, s * w * 0.3 + 0.27, top + 1.95, -0.4, s < 0 ? '#2f7a3f' : '#c83a2e'); }
  // pórtico: columns carrying a balcony over the central door
  if (o.portico) {
    const pw = Math.max(bay * 1.4, 2.2), py = baseH + fh[0];
    for (const s of [-1, 1]) for (const q of [0.25, 0.8]) b.cyl(0.11, fh[0] - 0.1, s * (pw / 2 - q * 0.4), 0.04, 0.9 - q * 0.3, o.portico === 'caryatid' ? '#e9e2d4' : trim, 8);
    b.box(pw + 0.3, 0.18, 1.3, 0, py, 0.6, trim);
    b.box(pw + 0.3, 0.07, 0.07, 0, py + 0.55, 1.22, trim);
    for (let i = 0; i <= 10; i++) b.cyl(0.035, 0.42, -pw / 2 - 0.1 + (i * (pw + 0.2)) / 10, py + 0.1, 1.2, trim, 5, 0.05);
    b.box(pw + 0.5, 0.12, 1.0, 0, 0.06, 0.55, STONE);
  }
  // camarinha: a small lookout room on the roof
  if (o.mirante) {
    const mw = 2.2, md = 2.2, mh = 1.5;
    b.box(mw, mh, md, 0, top + mh / 2, -d * 0.35, color);
    for (const s of [-1, 1]) b.glass(0.45, 0.8, s * 0.55, top + 0.35, -d * 0.35 + md / 2 + 0.02);
    b.box(mw + 0.2, 0.1, md + 0.2, 0, top + mh, -d * 0.35, trim);
    b.roof(mw + 0.2, md + 0.2, 0.8, 0, top + mh + 0.05, -d * 0.35);
  }
  // garden in front with an iron fence and a double stair (Casarão 6)
  if (o.stair) {
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.box(0.7, 0.14 * (k + 1), 0.28, s * (0.9 + k * 0.0), (0.14 * (k + 1)) / 2, 0.2 + (3 - k) * 0.28, '#e9e5dc');
  }
  if (o.roof !== false) b.roof(w - 0.5, d - 0.7, Math.min(1.5, Math.min(w, d) * 0.2), 0, top + 0.02, -d / 2 - 0.1, o.tile ?? TILE);
  if (o.sideL) sideWindows(b, w, d, -1, floorList, trim);
  if (o.sideR) sideWindows(b, w, d, 1, floorList, trim);
  const g = b.build();
  g.userData.height = top + 0.7;
  return g;
}

/** Theatro Sete de Abril: one tall hall, arched pediment with the name, iron and glass marquee. */
export function theatro(rand, { w, d = 14 }) {
  const b = new Builder(rand);
  const color = '#dca084', trim = '#f6ece0';
  const H = 6.0;
  b.box(w, H, d, 0, H / 2, -d / 2, color);
  b.box(w + 0.06, 0.5, 0.08, 0, 0.25, 0.02, shade(color, 0.78));
  for (let y = 0.82; y < 2.7; y += 0.32) b.box(w + 0.01, 0.03, 0.02, 0, y, 0.006, shade(color, 0.85));
  b.box(w + 0.1, 0.14, 0.16, 0, 2.9, 0.07, trim);
  b.box(w + 0.36, 0.14, 0.34, 0, H, 0.1, trim);
  for (const x of [-w / 2 + 0.1, -w / 6, w / 6, w / 2 - 0.1]) b.box(0.3, H - 0.5, 0.1, x, 0.5 + (H - 0.5) / 2, 0.05, trim);
  // three doors below, three tall arched windows above
  for (const x of [-w / 3, 0, w / 3]) {
    opening(b, x, 0.5, 1.1, 2.0, { head: 'cornice', trim, door: true });
    opening(b, x, 3.2, 1.05, 2.3, { head: 'arch', trim });
  }
  // marquee
  b.box(w * 0.86, 0.08, 1.6, 0, 2.75, 0.8, IRON);
  const roofG = new THREE.BoxGeometry(w * 0.84, 0.04, 1.5);
  roofG.translate(0, 2.81, 0.8);
  b.dark.push(roofG);
  for (const x of [-w * 0.4, 0, w * 0.4]) b.cyl(0.04, 2.7, x, 0, 1.5, IRON, 5);
  // arched pediment with the name plate
  const pw = w * 0.62;
  b.box(pw, 1.0, 0.3, 0, H + 0.5, 0.02, color);
  b.shape('seg', pw + 0.4, 1.0, 0.36, 0, H + 1.0, -0.14, trim);
  b.shape('seg', pw - 0.2, 0.74, 0.38, 0, H + 1.02, -0.14, color);
  b.box(pw * 0.6, 0.34, 0.04, 0, H + 0.55, 0.2, '#f9f1df');
  b.box(pw * 0.5, 0.08, 0.05, 0, H + 0.55, 0.22, '#3a2c26');
  b.box(w, 0.55, 0.3, 0, H + 0.27, -0.02, color);
  b.roof(w - 0.4, d - 0.6, 1.8, 0, H + 0.02, -d / 2 - 0.1);
  const g = b.build();
  g.userData.height = H + 2;
  return g;
}

/** Grande Hotel: five floors, balconies, and the round corner tower under a great dome. */
export function hotel(rand, { w, d = 13, corner = 'L' }) {
  const b = new Builder(rand);
  const color = '#e4d3a3', trim = '#fbf4e2';
  const f0 = 2.5, fu = 1.85, nf = 4;
  const H = f0 + fu * nf + 0.3;
  b.box(w, H, d, 0, H / 2, -d / 2, color);
  b.box(w + 0.06, 0.4, 0.08, 0, 0.2, 0.02, shade(color, 0.8));
  for (let y = 0.6; y < f0; y += 0.3) b.box(w + 0.01, 0.03, 0.02, 0, y, 0.006, shade(color, 0.85));
  b.box(w + 0.1, 0.16, 0.16, 0, f0, 0.07, trim);
  b.box(w + 0.1, 0.12, 0.12, 0, f0 + fu * 3, 0.06, trim);
  b.box(w + 0.4, 0.16, 0.36, 0, H, 0.12, trim);
  b.box(w, 0.6, 0.28, 0, H + 0.3, -0.02, color);
  b.box(w + 0.06, 0.08, 0.32, 0, H + 0.62, -0.02, trim);
  const s = corner === 'L' ? -1 : 1;
  const n = Math.round((w - 3) / 1.25);
  const x0 = s < 0 ? -w / 2 + 3.2 : -w / 2 + 0.6;
  const span = w - 3.8;
  for (let i = 0; i < n; i++) {
    const x = x0 + (span * (i + 0.5)) / n;
    opening(b, x, 0.45, 0.72, f0 - 0.75, { head: i % 3 === 1 ? 'cornice' : 'seg', trim, door: i === Math.floor(n / 2) });
    for (let f = 0; f < nf; f++) opening(b, x, f0 + 0.15 + f * fu, 0.62, fu - 0.6, { head: f === 3 ? 'seg' : 'cornice', trim, balcony: f < 3 && i % 2 === 0 });
  }
  // the round tower at the corner, with its dome, lantern and spire
  const tx = (s * w) / 2, tz = -0.6, r = 2.3;
  const tower = new THREE.CylinderGeometry(r, r, H + 1.0, 20);
  tower.translate(tx, (H + 1.0) / 2, tz);
  b.add(tower, color);
  for (let f = 0; f <= nf; f++) {
    for (let k = 0; k < 12; k++) {
      // windows all the way round the part of the tower that stands out of the block
      const ang = (s < 0 ? Math.PI * 0.25 : -Math.PI * 0.25) + (k / 11) * Math.PI * 1.0 * (s < 0 ? 1 : 1);
      const yy = f === 0 ? 0.6 : f0 + 0.2 + (f - 1) * fu;
      const hh = f === 0 ? f0 - 0.9 : fu - 0.6;
      const g = new THREE.BoxGeometry(0.5, hh, 0.06);
      g.rotateY(Math.PI / 2 - ang);
      g.translate(tx + Math.cos(ang) * (r + 0.02) * (s < 0 ? 1 : 1) * 1, yy + hh / 2, tz + Math.sin(ang) * (r + 0.02));
      const rr = rand();
      (rr < 0.4 ? b.warm : b.dark).push(g);
    }
  }
  const band = new THREE.CylinderGeometry(r + 0.16, r + 0.16, 0.2, 20);
  band.translate(tx, H + 1.0, tz);
  b.add(band, trim);
  const dome = new THREE.SphereGeometry(r + 0.05, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, 1.25, 1);
  dome.translate(tx, H + 1.1, tz);
  b.add(dome, '#7f918a');
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const rib = new THREE.BoxGeometry(0.08, 1.6, 0.08);
    rib.rotateZ(0); rib.translate(tx + Math.cos(a) * (r - 0.4), H + 1.9, tz + Math.sin(a) * (r - 0.4));
    b.add(rib, shade(SLATE, 1.25));
  }
  b.cyl(0.42, 0.7, tx, H + 3.85, tz, trim, 8);
  const cap = new THREE.ConeGeometry(0.5, 0.55, 8);
  cap.translate(tx, H + 4.83, tz);
  b.add(cap, SLATE);
  b.cyl(0.03, 0.8, tx, H + 5.1, tz, IRON, 4);
  // flat roof with a few boxes
  b.box(w - 1, 0.1, d - 1, 0, H + 0.05, -d / 2, '#6c6a66');
  b.box(1.6, 1.0, 1.2, 1.5, H + 0.5, -d * 0.6, '#9a978f');
  const g = b.build();
  g.userData.height = H + 5;
  return g;
}

/** Twin houses with one central entrance, curved gables and an oculus (casas nº 1 e 3). */
export function geminadas(rand, { w, d = 10 }) {
  const g = sobrado(rand, { w, d, color: '#d4bda0', trim: '#f5ecdc', floors: 2, head: 'seg', headUp: 'arch', parapet: 'solid', balconies: 'all', urns: false, bays: 6 });
  const b = new Builder(rand);
  const top = 0.5 + 2.3 + 2.15 + 0.42;
  for (const s of [-1, 1]) {
    const x = (s * w) / 4;
    b.box(w * 0.3, 1.0, 0.3, x, top + 0.5, 0.0, '#d4bda0');
    b.shape('arch', w * 0.3, w * 0.15, 0.32, x, top + 1.0, -0.16, '#f5ecdc');
    const ring = new THREE.TorusGeometry(0.28, 0.06, 6, 14);
    ring.translate(x, top + 1.1, 0.18);
    b.add(ring, '#f5ecdc');
    const pane = new THREE.CircleGeometry(0.26, 12);
    pane.translate(x, top + 1.1, 0.17);
    b.dark.push(pane);
  }
  g.add(b.build());
  return g;
}

/** Modern block of flats or offices: the engine's window-grid building plus shopfronts. */
export function tower(rand, { w, d, floors, color, x, z, face }) {
  const fh = 1.45;
  // world-aligned: the window shader works in world space
  const along = face === 'x' ? d : w, deep = face === 'x' ? w : d;
  void along; void deep;
  const bl = modernBlock({ w, d, h: floors * fh + 0.4, color, trim: '#cfcac0', floorH: fh, winW: 0.95, lit: 0.5, roofProps: true, rand, glassTint: '#2c3442' });
  bl.place(x, 0, z);
  return bl.group;
}

/** Shopfront awnings along a modern ground floor, local space like the sobrados. */
export function shopfront(rand, w) {
  const b = new Builder(rand);
  const cols = ['#b8372f', '#2f6a8a', '#e0b23a', '#3f7d4f', '#d9d4c8'];
  const n = Math.max(1, Math.round(w / 3));
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (w * (i + 0.5)) / n, sw = w / n - 0.3;
    b.glass(sw - 0.2, 1.5, x, 0.1, 0.06, 0.8);
    b.box(sw, 0.5, 0.06, x, 2.0, 0.06, cols[Math.floor(rand() * cols.length)]);
    const aw = new THREE.BoxGeometry(sw, 0.06, 0.9);
    aw.rotateX(0.25);
    aw.translate(x, 1.72, 0.45);
    b.add(aw, shade(cols[Math.floor(rand() * cols.length)], 0.9));
  }
  return b.build();
}

/** Back annexes and courtyards behind a front building, so the blocks read full from above. */
export function annex(rand, w, d) {
  const b = new Builder(rand);
  const h = 2.4 + rand() * 2.6;
  const col = ['#cfc3ad', '#bfae96', '#d8cdb8', '#a99d8a'][Math.floor(rand() * 4)];
  b.box(w - 0.4, h, d, 0, h / 2, -d / 2, col);
  if (rand() < 0.7) b.roof(w - 0.3, d + 0.1, Math.min(1.4, d * 0.25), 0, h, -d / 2, rand() < 0.7 ? TILE : '#7d7a72');
  else b.box(w - 0.6, 0.1, d - 0.2, 0, h + 0.05, -d / 2, '#6c6a66');
  return b.build();
}

/** The cut-down version shown when a building stands between the camera and the square. */
export function stub(w, d, color) {
  const b = new Builder(() => 0.5);
  b.box(w, 0.9, d, 0, 0.45, -d / 2, color);
  b.box(w - 0.3, 0.02, d - 0.3, 0, 0.91, -d / 2, '#3a3330');
  return b.build();
}
