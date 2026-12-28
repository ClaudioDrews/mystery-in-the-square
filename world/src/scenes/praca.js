import * as THREE from 'three';
import * as K from './kit.js';
import { person, walker } from './kit-people.js';
import { car } from './kit-city.js';
import { toon, setGlow, fxMaterial } from '../engine/materials.js';
import * as L from './layout.js';
import { ground, lawnDressing, zone, pathDist, sdRound, pondLocal } from './ground.js';
import { sobrado, theatro, hotel, geminadas, tower, shopfront, annex, stub } from './facades.js';
import { PEOPLE, CANOPY, PROP, bigTree, palm, conifer, benchGeo, binGeo, lampGeo, fountain, monument, carColor, dog, detective, pigeonGeo, turtleGeo, pond, SPECIES_NAMES } from './props.js';

// Praça Coronel Pedro Osório at about 1:2, with the four streets around it and the blocks across
// them. See layout.js for the plan.

const { S, PLAZA, PATH, STREET, SIDEWALK, FRONT, EDGE, WALK } = L;
const ANG8 = [...Array(8)].map((_, i) => (i * Math.PI) / 4);

/** Points along the rounded square at signed distance `off` from the kerb (negative = inside). */
function ringPoints(off, spacing) {
  const pts = [];
  const h = S + off, r = Math.max(1, L.RC + off);
  const straight = 2 * (h - r), arc = (Math.PI / 2) * r;
  const per = 4 * (straight + arc);
  const n = Math.round(per / spacing);
  for (let i = 0; i < n; i++) {
    let s = (i / n) * per;
    for (let q = 0; q < 4; q++) {
      const rot = (q * Math.PI) / 2;
      const c = Math.cos(rot), sn = Math.sin(rot);
      const tf = (x, z) => [x * c - z * sn, x * sn + z * c];
      if (s < straight) { pts.push(tf(h, -(h - r) + s)); break; }
      s -= straight;
      if (s < arc) { const a = s / r; pts.push(tf(h - r + Math.cos(a) * r, h - r + Math.sin(a) * r)); break; }
      s -= arc;
    }
  }
  return pts;
}

/** Spatial hash of round obstacles for walking. */
class Colliders {
  constructor() { this.cells = new Map(); }
  key(x, z) { return Math.floor(x / 4) + ',' + Math.floor(z / 4); }
  add(x, z, r) {
    for (let i = Math.floor((x - r) / 4); i <= Math.floor((x + r) / 4); i++)
      for (let j = Math.floor((z - r) / 4); j <= Math.floor((z + r) / 4); j++) {
        const k = i + ',' + j;
        if (!this.cells.has(k)) this.cells.set(k, []);
        this.cells.get(k).push([x, z, r]);
      }
  }
  hit(x, z, pad = 0.18) {
    const list = this.cells.get(this.key(x, z));
    return !!list && list.some(([cx, cz, r]) => (cx - x) ** 2 + (cz - z) ** 2 < (r + pad) ** 2);
  }
}

// ---------------------------------------------------------------- lamps

const LAMP_TYPES = {
  globe: { color: '#f5e4c8', power: 7, distance: 10, pool: 3.3, poolI: 0.12, glow: '#f6f3ea', glowP: 4.0 },
  candelabra: { color: '#f5e6cc', power: 6, distance: 11, pool: 4.2, poolI: 0.12, glow: '#f8f4ea', glowP: 3.6 },
  street: { color: '#ffa24a', power: 26, distance: 17, pool: 7.5, poolI: 0.42, glow: '#ffae5c', glowP: 5.5 },
};
const GLOW = {}, OFF = toon('#c9ccd0', { noise: 0 });
for (const [k, t] of Object.entries(LAMP_TYPES)) {
  GLOW[k] = { on: K.glass(t.glow, t.glowP, '#dfe2e2'), flick: K.glass(t.glow, t.glowP, '#dfe2e2') };
}

const DECAL_VERT = /* glsl */`
varying vec2 vUv;
varying vec3 vCol;
void main() {
  vUv = uv;
  vCol = instanceColor;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const DECAL_FRAG = /* glsl */`
varying vec2 vUv;
varying vec3 vCol;
void main() {
  vec2 p = vUv - 0.5;
  float r = length(p) * 2.0;
  float a = pow(max(0.0, 1.0 - r), 1.6);
  a = floor(a * 6.0 + 0.5) / 6.0;
  gl_FragColor = vec4(vCol * a, 1.0);
  gNormal = vec4(0.0);
}`;

export default {
  name: 'Praça Coronel Pedro Osório',
  view: { size: 14, azimuth: 225, elevation: 34 },
  look: { pixelSize: 3, quantize: 'levels', palette: 'Pelotas', levels: 28, dither: 0.28, saturation: 0.92, contrast: 1.04, vignette: 0.24, bloom: 0.8, outline: 0.45, exposure: 1.1 },
  mirror: { y: 0.004 },
  sky: { moon: 0.5, milky: 0 },
  wind: [0.8, 0.6],
  create(opts = {}) {
    // ambient: passers-by and people on benches; the game turns them off so every figure in the
    // square is someone the player can talk to
    const ambient = opts.ambient !== false;
    const root = new THREE.Group();
    const rand = K.rng(1832);
    const col = new Colliders();

    const lawn = lawnDressing(rand);
    lawn.traverse((o) => o.layers.set(2));
    root.add(ground(), lawn);

    // ------------------------------------------------ fountain and monuments
    root.add(fountain());
    for (const m of L.MONUMENTS) {
      const o = monument(rand, m.kind);
      o.position.set(m.x, 0, m.z);
      o.rotation.y = THREE.MathUtils.degToRad(m.rot);
      root.add(o);
      if (m.kind === 'parquinho') {
        // the wall ring, leaving the two openings
        for (let i = 0; i < 26; i++) if (i !== 0 && i !== 13 && i !== 1 && i !== 12 && i !== 14 && i !== 25) { const a = (i / 26) * Math.PI * 2; col.add(m.x + Math.cos(a) * 3.8, m.z + Math.sin(a) * 3.8, 0.4); }
        col.add(m.x - 0.8, m.z, 0.8);
        continue;
      }
      const r = { coronel: 1.9, maes: 1.0, banheiro: 2.0, relogio: 0.8, brusque: 0.9, urbano: 0.9, simoes: 0.7, amarante: 0.5, yolanda: 0.6, busto: 0.5, banca: 1.5, pipoca: 0.7 }[m.kind] ?? 0.6;
      col.add(m.x, m.z, r);
    }

    // ------------------------------------------------ the turtle pond
    const P = pond(L.POND, rand);
    root.add(P.group);
    const turtleG = turtleGeo(), turtleM = toon('#ffffff', { vertexColors: true, noise: 0.08, wet: 0 });
    const turtles = [];
    for (let i = 0; i < 9; i++) {
      const o = K.mesh(turtleG, turtleM);
      o.scale.setScalar(1.3);
      root.add(o);
      if (i < 4) {
        // basking on the island and on the kerb
        const a = rand() * Math.PI * 2;
        const [x, z] = i < 2 ? [P.island[0] + Math.cos(a) * 0.7, P.island[1] + Math.sin(a) * 0.7] : P.pt(rand() * Math.PI * 2, 1.03);
        o.position.set(x, i < 2 ? 0.28 : 0.3, z);
        o.rotation.y = rand() * Math.PI * 2;
        turtles.push({ o, swim: false, ph: rand() * 10 });
      } else turtles.push({ o, swim: true, t0: rand() * Math.PI * 2, k: 0.55 + rand() * 0.3, sp: (0.05 + rand() * 0.05) * (rand() < 0.5 ? 1 : -1), ph: rand() * 10 });
    }

    // ------------------------------------------------ trees
    const trees = [];
    const near = (x, z, d) => trees.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < d * d);
    const clearOf = (x, z) => {
      if (zone(x, z) !== 'lawn') return false;
      if (pathDist(x, z) < PATH + 0.8 || Math.hypot(x, z) < PLAZA + 1.2) return false;
      if (sdRound(x, z, S, L.RC) > -(WALK + 0.8)) return false;
      if (L.NICHES.some((n) => Math.hypot(x - n.x, z - n.z) < n.r + 0.8)) return false;
      if (L.MONUMENTS.some((m) => Math.hypot(x - m.x, z - m.z) < (m.kind === 'parquinho' ? 5.4 : 2.6))) return false;
      if (pondLocal(x, z).ring < 1.35) return false;
      return true;
    };
    const treeAt = (x, z, kind) => {
      const t = kind === 'palm' ? palm(rand, { s: 0.9 + rand() * 0.3 }) : kind === 'conifer' ? conifer(rand, { s: 1 }) : bigTree(rand, { s: 0.85 + rand() * 0.35, kind: kind === 'red' ? 'red' : kind === 'jacaranda' ? 'jacaranda' : SPECIES_NAMES[Math.floor(rand() * 3)] });
      const trunk = K.mesh(t.trunk, PROP);
      const crown = K.mesh(t.crown, CANOPY);
      crown.userData.noMirror = true;
      trunk.position.set(x, 0, z);
      crown.position.set(x, 0, z);
      trunk.rotation.y = crown.rotation.y = rand() * Math.PI * 2;
      root.add(trunk, crown);
      trees.push({ x, z, crown, y: t.crownY, r: t.radius, top: t.top, faded: false });
      col.add(x, z, kind === 'palm' ? 0.25 : 0.4);
    };
    // rows along the eight paths make the shaded alamedas
    for (const a of ANG8) {
      const c = Math.cos(a), s = Math.sin(a);
      for (let r = PLAZA + 3.2; r < 31; r += 6 + rand() * 1.6) {
        for (const side of [-1, 1]) {
          const off = PATH + 1.5 + rand() * 0.6;
          const x = c * r - s * off * side, z = s * r + c * off * side;
          if (clearOf(x, z) && !near(x, z, 3.2)) treeAt(x, z, rand() < 0.12 ? 'palm' : 'tree');
        }
      }
    }
    // the rest of the lawns, thinner in the open lawn to the north-east
    for (let k = 0; k < 4000 && trees.length < 118; k++) {
      const x = (rand() * 2 - 1) * (S - 3), z = (rand() * 2 - 1) * (S - 3);
      if (!clearOf(x, z)) continue;
      const open = Math.hypot(x - 15, z + 19) < 7;
      if (near(x, z, open ? 10 : 4.4)) continue;
      const r = rand();
      treeAt(x, z, r < 0.16 ? 'palm' : r < 0.19 ? 'conifer' : r < 0.21 ? 'red' : r < 0.27 ? 'jacaranda' : 'tree');
    }
    // hedges and shrubs along some lawn edges
    const shrubs = [];
    for (let k = 0; k < 900 && shrubs.length < 140; k++) {
      const x = (rand() * 2 - 1) * (S - 3), z = (rand() * 2 - 1) * (S - 3);
      if (zone(x, z) !== 'lawn' || pathDist(x, z) > PATH + 0.9 || pathDist(x, z) < PATH + 0.35) continue;
      const g = K.bushGeometry(rand, { r: 0.42 + rand() * 0.3, blobs: 3, leaf: rand() < 0.5 ? '#3a6232' : '#4b7337' });
      g.translate(x, 0, z);
      shrubs.push(g);
    }
    const shrubMesh = K.mesh(K.merge(shrubs), CANOPY);
    shrubMesh.userData.noMirror = true;
    root.add(shrubMesh);

    // ------------------------------------------------ benches and bins
    const benches = [], bins = [];
    const benchAt = (x, z, faceAng) => {
      const g = benchGeo();
      g.rotateY(faceAng);
      g.translate(x, 0, z);
      benches.push(g);
      col.add(x, z, 0.5);
    };
    for (const a of ANG8) {
      const c = Math.cos(a), s = Math.sin(a);
      for (const r of [11.5, 17, 22.5, 28]) {
        for (const side of [-1, 1]) {
          if ((r === 28 && a % (Math.PI / 2) !== 0) || rand() < 0.15) continue;
          const off = (PATH + 0.45) * side;
          const x = c * r - s * off, z = s * r + c * off;
          if (pondLocal(x, z).ring < 1.15) continue;
          // face the path: the bench's front is +z, turn it toward the path line
          benchAt(x, z, Math.atan2(s * side, -c * side));
          if (rand() < 0.35) {
            const b = binGeo();
            b.translate(c * (r + 0.9) - s * off, 0, s * (r + 0.9) + c * off);
            bins.push(b);
          }
        }
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i * Math.PI) / 4, r = PLAZA - 0.9;
      benchAt(Math.cos(a) * r, Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a)));
    }
    for (const t of [1.1, 2.7, 4.2, 5.8]) {
      const [x, z] = P.pt(t, 1.36), [cx, cz] = P.pt(t, 0);
      benchAt(x, z, Math.atan2(cx - x, cz - z));
    }
    root.add(K.mesh(K.merge(benches), PROP), K.mesh(K.merge(bins), PROP));

    // ------------------------------------------------ lamps
    const lamps = [];
    const posts = { globe: [], candelabra: [], street: [] };
    const geos = { globe: lampGeo('globe'), candelabra: lampGeo('candelabra'), street: lampGeo('street') };
    const lampAt = (type, x, z, rotY = 0) => {
      const G = geos[type];
      const p = G.post.clone();
      p.rotateY(rotY);
      p.translate(x, 0, z);
      posts[type].push(p);
      const globe = K.mesh(G.globes, GLOW[type].on, { cast: false });
      globe.position.set(x, 0, z);
      globe.rotation.y = rotY;
      root.add(globe);
      const lz = G.lightZ || 0;
      const lx = x + Math.sin(rotY) * lz, lzz = z + Math.cos(rotY) * lz;
      lamps.push({ type, x: lx, z: lzz, y: G.lightY, globe, on: 1, target: 1, flick: 0, ...LAMP_TYPES[type] });
      col.add(x, z, type === 'street' ? 0.2 : 0.18);
    };
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      lampAt('candelabra', Math.cos(a) * 5.0, Math.sin(a) * 5.0);
    }
    for (const a of ANG8) {
      const c = Math.cos(a), s = Math.sin(a);
      [[13.8, 1], [19.8, -1], [25.8, 1]].forEach(([r, side]) => {
        const off = (PATH + 0.35) * side;
        if (pondLocal(c * r - s * off, s * r + c * off).ring > 1.1) lampAt('globe', c * r - s * off, s * r + c * off);
      });
    }
    // lamps round the pond, on the outer edge of its path
    for (const t of [0.4, 1.9, 3.5, 5.0]) {
      const [x, z] = P.pt(t, 1.33);
      lampAt('globe', x, z);
    }

    for (const [x, z] of ringPoints(-WALK + 0.45, 9.5)) if (pathDist(x, z) > PATH + 1 && !L.NICHES.some((n) => Math.hypot(x - n.x, z - n.z) < n.r + 0.5)) lampAt('globe', x, z);
    // street lights on the far kerb, arms over the street
    for (const side of ['W', 'E', 'N', 'S']) {
      for (let t = -S + 4; t <= S - 4; t += 11) {
        if (L.CROSS.some((c) => c.side === side && Math.abs(c.at - t) < c.w / 2 + 1.2)) continue;
        const d = S + STREET + 0.35;
        if (side === 'W') lampAt('street', -d, t, Math.PI / 2);
        if (side === 'E') lampAt('street', d, t, -Math.PI / 2);
        if (side === 'N') lampAt('street', t, -d, 0);
        if (side === 'S') lampAt('street', t, d, Math.PI);
      }
    }
    for (const k of Object.keys(posts)) if (posts[k].length) root.add(K.mesh(K.merge(posts[k]), PROP));

    // ------------------------------------------------ buildings
    const blds = [];
    const register = (full, stubG, side, cx, cz) => blds.push({ full, stub: stubG, side, cx, cz });
    const sideOf = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] };
    const transform = (side, c) => {
      if (side === 'W') return { p: [-FRONT, c], r: Math.PI / 2 };
      if (side === 'E') return { p: [FRONT, c], r: -Math.PI / 2 };
      if (side === 'N') return { p: [c, -FRONT], r: 0 };
      return { p: [c, FRONT], r: Math.PI };
    };
    for (const side of ['W', 'E', 'N', 'S']) {
      const crosses = L.CROSS.filter((c) => c.side === side).sort((a, b) => a.at - b.at);
      const segs = [];
      let a0 = -S + SIDEWALK;
      for (const c of crosses) { segs.push([a0, c.at - c.w / 2 - SIDEWALK]); a0 = c.at + c.w / 2 + SIDEWALK; }
      segs.push([a0, S - SIDEWALK]);
      const groups = [[]];
      for (const it of L.FRONTS[side]) if (it === '|') groups.push([]); else groups[groups.length - 1].push(it);
      groups.forEach((items, gi) => {
        const [s0, s1] = segs[gi] || segs[segs.length - 1];
        const total = items.reduce((a, it) => a + it.w, 0), k = (s1 - s0) / total;
        let at = s0;
        items.forEach((it, ii) => {
          const w = it.w * k, c = at + w / 2;
          at += w;
          const atMin = ii === 0, atMax = ii === items.length - 1;
          const leftEnd = side === 'W' || side === 'S' ? atMax : atMin;
          const rightEnd = side === 'W' || side === 'S' ? atMin : atMax;
          const d = it.kind === 'theatro' ? 14 : it.kind === 'hotel' ? 12.5 : it.kind === 'tower' ? 10.5 : 10;
          const T = transform(side, c);
          const put = (o) => { o.position.set(T.p[0], 0, T.p[1]); o.rotation.y = T.r; root.add(o); return o; };
          let full;
          const opts = { w: w - 0.06, d, sideL: leftEnd, sideR: rightEnd };
          if (it.kind === 'tower') {
            const [nx, nz] = sideOf[side];
            const cx = nx ? nx * (FRONT + d / 2) : c, cz = nz ? nz * (FRONT + d / 2) : c;
            const wx = nx ? d : w - 0.06, wz = nx ? w - 0.06 : d;
            full = new THREE.Group();
            full.add(tower(rand, { w: wx, d: wz, floors: it.floors, color: it.color, x: cx, z: cz }));
            const sf = shopfront(rand, w - 0.4);
            sf.position.set(T.p[0], 0, T.p[1]);
            sf.rotation.y = T.r;
            full.add(sf);
            root.add(full);
          } else {
            const make = {
              sobrado: () => sobrado(rand, { ...opts, color: it.color, floors: it.floors, balconies: rand() < 0.6 ? 'all' : 'center', statues: rand() < 0.3 ? 2 : 0, central: rand() < 0.35 ? 'pediment' : rand() < 0.3 ? 'curve' : null, rust: rand() < 0.5 }),
              paco: () => sobrado(rand, { ...opts, color: '#e3bb57', trim: '#fbf3df', head: 'seg', headUp: 'pediment', parapet: 'balustrade', central: 'curve', portico: true, flags: true, balconies: 'center', rust: true, f0: 2.5 }),
              bibliotheca: () => sobrado(rand, { ...opts, color: '#d99a94', trim: '#fbefe8', head: 'pediment', headUp: 'arch', central: 'pediment', globe: true, portico: 'caryatid', balconies: 'all', rust: true, f0: 2.4 }),
              caixeiral: () => sobrado(rand, { ...opts, color: '#d8c49a', trim: '#fff6e4', head: 'arch', headUp: 'arch', central: 'curve', statues: 6, balconies: 'all', rust: true, f0: 2.7, f1: 2.4 }),
              casarao8: () => sobrado(rand, { ...opts, color: '#c86f3d', trim: '#f6efe0', gold: '#d6a940', head: 'pediment', headUp: 'seg', parapet: 'balustrade', balconies: 'all', statues: 4, statueCol: '#f4f2ec', rust: true, baseH: 0.75 }),
              casarao6: () => sobrado(rand, { ...opts, color: '#dcbca6', trim: '#f7efe4', head: 'cornice', headUp: 'pediment', parapet: 'balustrade', central: 'pediment', balconies: 'center', rust: true, stair: true, baseH: 0.9 }),
              casarao2: () => sobrado(rand, { ...opts, color: '#e3d09c', trim: '#f8f0dc', head: 'seg', headUp: 'seg', parapet: 'balustrade', central: 'curve', mirante: true, balconies: 'all', baseH: 0.7 }),
              geminadas: () => geminadas(rand, opts),
              banco: () => sobrado(rand, { ...opts, color: '#cdbf9f', trim: '#f2ecdf', head: 'cornice', headUp: 'seg', parapet: 'solid', central: 'pediment', portico: true, balconies: 'center', rust: true, f0: 2.8, f1: 2.4 }),
              pompas: () => sobrado(rand, { ...opts, color: '#6f7d72', trim: '#e6e0d0', head: 'arch', headUp: 'pediment', parapet: 'balustrade', urns: true, balconies: 'all', rust: true, floors: 2 }),
              theatro: () => theatro(rand, opts),
              hotel: () => hotel(rand, { ...opts, corner: leftEnd ? 'L' : 'R' }),
            }[it.kind];
            full = put(make());
          }
          full.userData.label = `${side} ${it.name || it.kind} ${c.toFixed(1)}`;
          const stubG = put(stub(w - 0.06, d, it.color || '#d9cdb4'));
          stubG.visible = false;
          const back = EDGE - FRONT - d;
          if (back > 1.2) {
            const an = annex(rand, w, back);
            an.position.set(T.p[0], 0, T.p[1]);
            an.rotation.y = T.r;
            an.translateZ(-d);
            root.add(an);
            full.userData.annex = an;
          }
          const [nx, nz] = sideOf[side];
          register(full, stubG, side, nx ? nx * (FRONT + d / 2) : c, nz ? nz * (FRONT + d / 2) : c);
        });
      });
    }
    // the four corner lots across the intersections
    const lot = EDGE - FRONT;
    for (const [sx, sz, kind] of [[-1, -1, 'sobrado'], [1, -1, 'tower'], [-1, 1, 'tower'], [1, 1, 'sobrado']]) {
      const cx = sx * (FRONT + lot / 2), cz = sz * (FRONT + lot / 2);
      let full;
      if (kind === 'tower') {
        full = tower(rand, { w: lot - 0.5, d: lot - 0.5, floors: 9 + Math.floor(rand() * 5), color: '#e2ded6', x: cx, z: cz });
        root.add(full);
      } else {
        full = sobrado(rand, { w: lot - 0.4, d: lot - 0.4, color: sz < 0 ? '#d6b98a' : '#b9c4b0', floors: 2, sideL: sx > 0, sideR: sx < 0, balconies: 'all', central: 'pediment' });
        full.position.set(cx, 0, sz * FRONT);
        full.rotation.y = sz < 0 ? 0 : Math.PI;
        root.add(full);
      }
      const stubG = stub(lot - 0.4, lot - 0.4, '#d9cdb4');
      stubG.position.set(cx, 0, sz * FRONT);
      stubG.rotation.y = sz < 0 ? 0 : Math.PI;
      stubG.visible = false;
      root.add(stubG);
      register(full, stubG, (sz < 0 ? 'N' : 'S') + (sx < 0 ? 'W' : 'E'), cx, cz);
    }

    // ------------------------------------------------ cars
    const zebraClear = (t) => [0, S - 4.2, -(S - 4.2)].every((a) => Math.abs(t - a) > 2.4);
    const parked = [];
    for (const side of ['W', 'E', 'N', 'S']) {
      const perp = side === 'S';
      const step = perp ? 1.35 : 2.7;
      for (let t = -S + 9; t <= S - 9; t += step) {
        if (!zebraClear(t) || rand() < 0.25) continue;
        const c = car({ color: carColor(rand), kind: rand() < 0.12 ? 'van' : rand() < 0.1 ? 'taxi' : 'sedan' });
        c.scale.setScalar(2.3);
        const off = S + (perp ? 1.3 : 1.15);
        const [x, z] = side === 'W' ? [-off, t] : side === 'E' ? [off, t] : side === 'N' ? [t, -off] : [t, off];
        c.position.set(x, 0, z);
        c.rotation.y = perp ? Math.PI / 2 + (rand() < 0.5 ? Math.PI : 0) : side === 'W' || side === 'E' ? Math.PI / 2 : 0;
        root.add(c);
        parked.push(c);
        col.add(x, z, perp ? 0.6 : 1.0);
      }
    }
    const driving = [];
    const lane = ringPoints(STREET * 0.68, 2.5).reverse();
    for (let i = 0; i < 3; i++) {
      const c = car({ color: carColor(rand), kind: i === 1 ? 'taxi' : 'sedan' });
      c.scale.setScalar(2.3);
      root.add(c);
      driving.push({ obj: c, w: walker(c, lane, { speed: 3.6 + i * 0.4, y: 0, offset: i * 23 }) });
    }

    // ------------------------------------------------ people and pigeons
    const walkers = [];
    const loop = ringPoints(-1.3, 2.0);
    const addWalker = (opts, pts, wo) => {
      const p = person(rand, { scale: PEOPLE, ...opts });
      root.add(p);
      walkers.push(walker(p, pts, { y: 0, ...wo }));
      return p;
    };
    if (ambient) {
    addWalker({ coat: '#3d5b7a', umbrella: '#2b2f3a' }, loop, { speed: 0.9 });
    addWalker({ coat: '#7a4a3a', hat: '#2a2a2a' }, loop, { speed: 0.8, offset: 120 });
    addWalker({ coat: '#c9a24a' }, [[-9.5, -9.5], [-23, -23]], { speed: 0.7, mode: 'pingpong' });
    addWalker({ coat: '#5a6e8a', umbrella: '#7a2a32' }, [[9.6, 0.6], [30, 0.6]], { speed: 0.75, mode: 'pingpong', offset: 6 });
    const sitters = [[0.95, 11.5, Math.PI], [-PATH - 0.45, -17, Math.PI / 2], [PLAZA - 0.9, 0.6, Math.PI]];
    sitters.forEach(([x, z, r], i) => {
      const p = person(rand, { scale: PEOPLE, pose: 'sit', coat: ['#6a4a6a', '#2f4a3a', '#8a6a3a'][i] });
      p.position.set(x, 0.12, z);
      p.rotation.y = r;
      root.add(p);
    });
    }

    const pigeonG = pigeonGeo(), pigeonM = toon('#ffffff', { vertexColors: true, noise: 0.05 });
    const pigeons = [];
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2, r = 4.2 + rand() * 3.8;
      const o = K.mesh(pigeonG, pigeonM);
      o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      o.rotation.y = rand() * Math.PI * 2;
      root.add(o);
      pigeons.push({ o, vy: 0, fly: 0, tx: 0, tz: 0, hop: rand() * 2 });
    }

    // ------------------------------------------------ light pool and ground decals
    const POOL = 16;
    const pool = [];
    for (let i = 0; i < POOL; i++) {
      const l = new THREE.PointLight('#ffffff', 0, 10, 2);
      root.add(l);
      pool.push(l);
    }
    const extra = 3 * driving.length;
    const decalMat = fxMaterial({ vertexShader: DECAL_VERT, fragmentShader: DECAL_FRAG, blending: THREE.AdditiveBlending });
    const dgeo = new THREE.PlaneGeometry(1, 1);
    dgeo.rotateX(-Math.PI / 2);
    const decals = new THREE.InstancedMesh(dgeo, decalMat, lamps.length + extra);
    decals.frustumCulled = false;
    decals.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((lamps.length + extra) * 3), 3);
    root.add(decals);
    const dummy = new THREE.Object3D(), tmpC = new THREE.Color();
    const setDecal = (i, x, z, r, color, k, rotY = 0, sx = 1) => {
      dummy.position.set(x, 0.035 + i * 0.00002, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(r * 2 * sx, 1, r * 2);
      dummy.updateMatrix();
      decals.setMatrixAt(i, dummy.matrix);
      decals.setColorAt(i, tmpC.set(color).multiplyScalar(k));
    };

    // ------------------------------------------------ walking
    const blocked = (x, z) => {
      if (Math.abs(x) > EDGE - 0.6 || Math.abs(z) > EDGE - 0.6) return true;
      const zn = zone(x, z);
      if (zn === 'lot' || zn === 'island') return true;
      if (pondLocal(x, z).e < 1.12) return true;
      if (Math.hypot(x, z) < 3.7) return true;
      return col.hit(x, z);
    };

    let lastAz = null;
    const camDir = new THREE.Vector3(), v = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();

    return {
      root,
      lamps,
      blocked,
      surfaceAt: () => 0,
      info: { size: 2 * EDGE, top: 14, bottom: -3, surfaceAt: () => 0, isLand: () => true, weather: { cx: 0, cz: 0, w: 46, d: 46, top: 16, bottom: -1, splash: false } },
      /** Per frame: things that depend on where the camera and the player are. */
      frame({ camera, view, player, far, reveal = [] }) {
        // buildings between the camera and the square are cut down
        if (view.azimuth !== lastAz) {
          lastAz = view.azimuth;
          const az = THREE.MathUtils.degToRad(view.azimuth);
          const cx = Math.sin(az), cz = Math.cos(az);
          for (const b of blds) {
            let nx = 0, nz = 0;
            if (b.side.includes('W')) nx = -1;
            if (b.side.includes('E')) nx = 1;
            if (b.side.includes('N')) nz = -1;
            if (b.side.includes('S')) nz = 1;
            const len = Math.hypot(nx, nz);
            const cut = (nx * cx + nz * cz) / len > 0.3;
            b.full.visible = !cut;
            if (b.full.userData.annex) b.full.userData.annex.visible = !cut;
            b.stub.visible = cut;
          }
        }
        // tree crowns over the player fade to a dither
        camera.getWorldDirection(camDir).negate();
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        up.setFromMatrixColumn(camera.matrixWorld, 1);
        for (const t of trees) {
          // a hole in the canopy around the player, measured on screen
          v.set(t.x - player.x, t.y - 0.6, t.z - player.z);
          let dd = Math.hypot(v.dot(right), v.dot(up));
          // and over the other people the game wants seen (smaller hole)
          for (const p of reveal) {
            v.set(t.x - p.x, t.y - 0.6, t.z - p.z);
            dd = Math.min(dd, Math.hypot(v.dot(right), v.dot(up)) + 1.4);
          }
          // crowns over him are taken away, so the ground around him shows
          const hide = !far && dd < t.r * 0.8 + 2.8;
          if (hide !== t.faded) {
            t.faded = hide;
            t.crown.visible = !hide;
          }
        }
      },
      update(t, dt, env) {
        for (const w of walkers) w.update(t);
        for (const d of driving) d.w.update(t);
        for (const tu of turtles) {
          if (tu.swim) {
            const a = tu.t0 + t * tu.sp;
            const [x, z] = P.pt(a, tu.k);
            const [nx, nz] = P.pt(a + 0.05 * Math.sign(tu.sp), tu.k);
            tu.o.position.set(x, -0.05 + Math.sin(t * 1.3 + tu.ph) * 0.02, z);
            tu.o.rotation.y = Math.atan2(-(nz - z), nx - x);
          } else tu.o.rotation.y += Math.sin(t * 0.4 + tu.ph) * 0.002;
        }
        // pigeons peck about and take off when someone comes close
        for (const p of pigeons) {
          const o = p.o;
          if (p.fly > 0) {
            p.fly -= dt;
            o.position.x += (p.tx - o.position.x) * dt * 0.8;
            o.position.z += (p.tz - o.position.z) * dt * 0.8;
            o.position.y = Math.sin(Math.min(1, p.fly / 3) * Math.PI) * 2.2;
            if (p.fly <= 0) o.position.y = 0;
          } else {
            p.hop -= dt;
            if (p.hop <= 0) {
              p.hop = 0.6 + Math.random() * 2;
              o.rotation.y += (Math.random() - 0.5) * 2;
              o.position.x += Math.cos(o.rotation.y) * 0.12;
              o.position.z -= Math.sin(o.rotation.y) * 0.12;
            }
          }
        }
        // lamps: state, glow and decals
        lamps.forEach((Lp, i) => {
          if (Lp.flick > 0) {
            Lp.flick -= dt;
            Lp.on = Lp.flick > 0 ? (Math.sin(t * 47 + i) > 0.1 ? (Lp.target ? 0.25 : 1) : 0.08) : Lp.target;
          } else Lp.on += (Lp.target - Lp.on) * Math.min(1, dt * 5);
          const m = Lp.on > 0.98 ? GLOW[Lp.type].on : Lp.on < 0.02 ? OFF : GLOW[Lp.type].flick;
          if (Lp.globe.material !== m) Lp.globe.material = m;
          setDecal(i, Lp.x, Lp.z, Lp.pool, Lp.color, Lp.poolI * env.lamps * Lp.on);
        });
        for (const k of Object.keys(GLOW)) {
          const fl = lamps.find((Lp) => Lp.type === k && Lp.on > 0.02 && Lp.on < 0.98);
          setGlow(GLOW[k].flick, fl ? fl.on : 1);
        }
        // headlights on the street
        driving.forEach((d, j) => {
          const o = d.obj, a = o.rotation.y;
          const fx = Math.cos(a), fz = -Math.sin(a);
          const base = lamps.length + j * 3;
          setDecal(base, o.position.x + fx * 3.4, o.position.z + fz * 3.4, 2.0, '#fff1d0', 0.5 * env.lamps, a, 1.6);
          setDecal(base + 1, o.position.x - fx * 1.6, o.position.z - fz * 1.6, 0.7, '#ff3020', 0.45 * env.lamps);
          setDecal(base + 2, o.position.x, o.position.z, 0, '#000000', 0);
        });
        decals.instanceMatrix.needsUpdate = true;
        decals.instanceColor.needsUpdate = true;
      },
      /** Give the real point lights to the lamps nearest the point of interest. */
      lightsNear(cx, cz, env, t) {
        const ranked = lamps.filter((Lp) => Lp.on > 0.01).map((Lp) => ({ Lp, d: Math.hypot(Lp.x - cx, Lp.z - cz) })).sort((a, b) => a.d - b.d);
        const far = ranked.length > POOL ? ranked[POOL - 1].d : 1e9;
        const fadeFrom = far * 0.72;
        pool.forEach((l, i) => {
          const r = ranked[i];
          if (!r) { l.intensity = 0; return; }
          const { Lp, d } = r;
          const fade = d < fadeFrom ? 1 : Math.max(0, 1 - (d - fadeFrom) / (far - fadeFrom + 1e-3));
          l.position.set(Lp.x, Lp.y, Lp.z);
          l.color.set(Lp.color);
          l.distance = Lp.distance;
          const flicker = 1 + Math.sin(t * 9 + i) * 0.03;
          l.intensity = Lp.power * env.lamps * Lp.on * fade * flicker;
        });
      },
      scare(x, z) {
        for (const p of pigeons) {
          if (p.fly > 0) continue;
          const dx = p.o.position.x - x, dz = p.o.position.z - z;
          if (dx * dx + dz * dz < 4) {
            p.fly = 3;
            const a = Math.random() * Math.PI * 2, r = 4.5 + Math.random() * 3.5;
            p.tx = Math.cos(a) * r;
            p.tz = Math.sin(a) * r;
            p.o.rotation.y = Math.atan2(-(p.tz - p.o.position.z), p.tx - p.o.position.x);
          }
        }
      },
    };
  },
};

export { dog, detective, PEOPLE };
