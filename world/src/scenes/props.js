import * as THREE from 'three';
import * as K from './kit.js';
import { toon } from '../engine/materials.js';
import { person } from './kit-people.js';

// Everything that stands in the square: trees and palms, lamps, benches, bins, the fountain,
// the monuments, the newsstand and the popcorn cart. Sizes in units of about 2 m.

export const PEOPLE = 1.45; // scale of people
const BRONZE = '#4d5446', GRANITE = '#c3bcae', IRON = '#1f2426';

const VC = (o = {}) => toon('#ffffff', { vertexColors: true, noise: 0.1, ...o });
const PROP = VC();
export const CANOPY = VC({ ramp: 'foliage', wind: 0.1, noise: 0.3, noiseScale: 3.2 });
export const CANOPY_FADE = VC({ ramp: 'foliage', wind: 0.1, noise: 0.3, noiseScale: 3.2 });
CANOPY_FADE.alphaHash = true;
CANOPY_FADE.opacity = 0.13;

const box = (w, h, d, x, y, z, col) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return K.paint(g, col);
};
const cyl = (r, h, x, y, z, col, seg = 8, r2 = r) => {
  const g = new THREE.CylinderGeometry(r, r2, h, seg);
  g.translate(x, y + h / 2, z);
  return K.paint(g, col);
};
const sphere = (r, x, y, z, col, w = 8, h = 6) => {
  const g = new THREE.SphereGeometry(r, w, h);
  g.translate(x, y, z);
  return K.paint(g, col);
};
/** A cylinder from point a to point b (branches). */
function limb(a, b, r0, r1, col) {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r1, r0, len, 6);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return K.paint(g, col);
}

// leaf palettes per kind: dark, mid, light, sunlit
const SPECIES = {
  tipuana: { pal: ['#3f5a26', '#5b7a2f', '#7c9a3a', '#a3b84e'], wide: 1.35, flat: 0.55, moss: 1 },
  figueira: { pal: ['#1f3a28', '#2d4f33', '#3f6a3c', '#5f8a48'], wide: 1.1, flat: 0.75, moss: 1.4 },
  platano: { pal: ['#2f4f2c', '#46703a', '#5f8c45', '#86ad5a'], wide: 0.9, flat: 0.85, moss: 0.6 },
  jacaranda: { pal: ['#33502f', '#4d7340', '#6d6aa8', '#9f8fd2'], wide: 1.15, flat: 0.6, moss: 0.4, bloom: ['#8f78c8', '#b59fe0', '#7d66b4'] },
  red: { pal: ['#5e2a22', '#83372a', '#a5482f', '#c8673f'], wide: 1.0, flat: 0.7, moss: 0 },
};
export const SPECIES_NAMES = ['tipuana', 'figueira', 'platano', 'jacaranda'];

/**
 * A big old tree. The crown is hundreds of small leaf tufts on the skin of a few lumpy lobes,
 * lit from above, with a flat shaded underside; Spanish moss (barba-de-velho) hangs from the
 * limbs. Returns { trunk, crown, top, radius, crownY } in local space.
 */
export function bigTree(rand, { s = 1, kind = 'tipuana' } = {}) {
  const sp = SPECIES[kind] || SPECIES.tipuana;
  const trunkParts = [], crownParts = [];
  const bark = ['#4a3c30', '#5a4a3b', '#3e3630'][Math.floor(rand() * 3)];
  const h = (2.3 + rand() * 0.9) * s;
  trunkParts.push(cyl(0.3 * s, h, 0, 0, 0, bark, 7, 0.42 * s));
  // buttress roots
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand();
    trunkParts.push(limb(new THREE.Vector3(Math.cos(a) * 0.55 * s, 0, Math.sin(a) * 0.55 * s), new THREE.Vector3(0, 0.7 * s, 0), 0.1 * s, 0.2 * s, bark));
  }
  const R = (2.2 + rand() * 1.0) * s * sp.wide;
  const lobes = 4 + Math.floor(rand() * 3);
  const centers = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2 + rand() * 0.8;
    const d = i === 0 ? 0 : R * (0.45 + rand() * 0.25);
    const c = new THREE.Vector3(Math.cos(a) * d, h + (1.5 + rand() * 1.3) * s * (i === 0 ? 1.25 : 1), Math.sin(a) * d);
    trunkParts.push(limb(new THREE.Vector3(0, h * 0.8, 0), c.clone().setY(c.y - 0.6 * s), 0.2 * s, 0.07 * s, bark));
    centers.push(c);
  }
  let top = 0;
  const dir = new THREE.Vector3();
  for (const c of centers) {
    const rx = (1.2 + rand() * 0.6) * s * sp.wide, ry = rx * sp.flat;
    const n = Math.round(25 * (rx / s) ** 1.3);
    for (let i = 0; i < n; i++) {
      dir.set(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (dir.lengthSq() < 0.01) continue;
      dir.normalize();
      const k = 0.78 + rand() * 0.3;
      const y = Math.max(dir.y, -0.45);
      const p = new THREE.Vector3(c.x + dir.x * rx * k, c.y + y * ry * k, c.z + dir.z * rx * k);
      const g = new THREE.OctahedronGeometry((0.36 + rand() * 0.26) * s, 0);
      K.jitter(g, 0.12 * s, Math.floor(rand() * 1e6));
      g.rotateY(rand() * 3);
      g.scale(1, 0.78, 1);
      g.translate(p.x, p.y, p.z);
      // tufts on top catch the light, the underside stays dark
      const t = 0.45 + y * 0.5 + (rand() - 0.5) * 0.45;
      let colr = sp.pal[Math.max(0, Math.min(3, Math.floor(t * 4)))];
      if (sp.bloom && rand() < 0.42 && y > -0.2) colr = sp.bloom[Math.floor(rand() * sp.bloom.length)];
      crownParts.push(K.paint(g, colr));
      top = Math.max(top, p.y + 0.3 * s);
    }
    // a dark core so gaps between tufts read as shade, not sky
    const core = new THREE.IcosahedronGeometry(1, 1);
    core.scale(rx * 0.82, ry * 0.75, rx * 0.82);
    core.translate(c.x, c.y, c.z);
    crownParts.push(K.paint(core, sp.pal[0]));
  }
  // barba-de-velho: grey-green strands hanging under the crown
  const moss = Math.round((8 + rand() * 12) * sp.moss);
  for (let i = 0; i < moss; i++) {
    const c = centers[Math.floor(rand() * centers.length)];
    const a = rand() * Math.PI * 2, d = rand() * R * 0.5;
    const len = (0.5 + rand() * 1.0) * s;
    const y = c.y - 0.5 * s - rand() * 0.4 * s;
    crownParts.push(box(0.06 * s, len, 0.06 * s, c.x * 0.7 + Math.cos(a) * d, y - len / 2, c.z * 0.7 + Math.sin(a) * d, rand() < 0.5 ? '#94a088' : '#aab29a'));
  }
  return { trunk: K.merge(trunkParts), crown: K.merge(crownParts), top, radius: R + 1.2 * s, crownY: h + 2 * s };
}

/** A palm: fan palm (leque) or feather palm (jerivá). */
export function palm(rand, { s = 1, kind = rand() < 0.5 ? 'fan' : 'feather' } = {}) {
  const trunkParts = [], crownParts = [];
  const h = (4.2 + rand() * 2.6) * s;
  const lean = new THREE.Vector3((rand() - 0.5) * 0.6, 0, (rand() - 0.5) * 0.6);
  let prev = new THREE.Vector3();
  const segs = 5;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const p = new THREE.Vector3(lean.x * t * t, h * t, lean.z * t * t);
    trunkParts.push(limb(prev, p, (0.2 - 0.04 * t) * s, (0.18 - 0.04 * t) * s, kind === 'fan' ? '#6e5b45' : '#7b7a70'));
    prev = p;
  }
  const top = prev;
  const fronds = kind === 'fan' ? 16 : 12;
  const green = kind === 'fan' ? ['#5c7a38', '#4c6b31'] : ['#3d6b34', '#4e7d3c'];
  if (kind === 'fan') crownParts.push(cyl(0.36 * s, 1.1 * s, top.x, top.y - 1.2 * s, top.z, '#7a6447', 7, 0.3 * s));
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + rand() * 0.3;
    const up = kind === 'fan' ? (rand() - 0.3) * 0.9 : -0.25 - rand() * 0.35;
    const L = (kind === 'fan' ? 1.0 : 1.7) * s;
    const g = new THREE.BoxGeometry(L, 0.04 * s, (kind === 'fan' ? 0.55 : 0.32) * s);
    g.translate(L / 2, 0, 0);
    g.rotateZ(up);
    g.rotateY(-a);
    g.translate(top.x, top.y, top.z);
    crownParts.push(K.paint(g, green[i % 2]));
  }
  return { trunk: K.merge(trunkParts), crown: K.merge(crownParts), top: top.y + 0.5 * s, radius: 1.8 * s, crownY: top.y };
}

/** A tall dark conifer (the araucária the photos show among the broadleaves). */
export function conifer(rand, { s = 1 } = {}) {
  const parts = [cyl(0.18 * s, 2 * s, 0, 0, 0, '#4a3a2c', 6, 0.24 * s)];
  for (let i = 0; i < 5; i++) {
    const r = (1.8 - i * 0.3) * s;
    const c = new THREE.ConeGeometry(r, 1.8 * s, 8);
    c.translate(0, (2.2 + i * 1.1) * s, 0);
    parts.push(K.paint(K.jitter(c, 0.15 * s, i + 3), i % 2 ? '#24412f' : '#2b4c36'));
  }
  const crown = K.merge(parts.slice(1));
  return { trunk: parts[0], crown, top: 8 * s, radius: 2.2 * s, crownY: 4.5 * s };
}

/** The square's bench: concrete feet, wooden slats, facing +z. */
export function benchGeo() {
  const wood = '#7a5638', conc = '#cdc7ba';
  const parts = [];
  for (const x of [-0.42, 0.42]) parts.push(box(0.12, 0.36, 0.5, x, 0.18, 0, conc), box(0.12, 0.5, 0.1, x, 0.55, -0.2, conc));
  for (let i = 0; i < 3; i++) parts.push(box(1.1, 0.05, 0.13, 0, 0.385, -0.17 + i * 0.15, wood));
  for (let i = 0; i < 2; i++) {
    const g = new THREE.BoxGeometry(1.1, 0.12, 0.05);
    g.rotateX(-0.15);
    g.translate(0, 0.6 + i * 0.17, -0.23);
    parts.push(K.paint(g, wood));
  }
  return K.merge(parts);
}

export function binGeo() {
  return K.merge([cyl(0.15, 0.5, 0, 0, 0, '#2f5e4a', 8, 0.13), cyl(0.16, 0.04, 0, 0.5, 0, '#26473a', 8)]);
}

/** Lamp shapes, local space. Globes are returned apart so they can glow and go out. */
export function lampGeo(type) {
  const post = [], globes = [];
  if (type === 'globe') {
    post.push(cyl(0.12, 0.3, 0, 0, 0, IRON, 8, 0.16), cyl(0.05, 2.0, 0, 0.3, 0, IRON, 6, 0.065), cyl(0.09, 0.08, 0, 2.28, 0, IRON, 8));
    globes.push(sphere(0.2, 0, 2.52, 0, '#ffffff', 10, 8));
    return { post: K.merge(post), globes: K.merge(globes), lightY: 2.5 };
  }
  if (type === 'candelabra') {
    post.push(cyl(0.2, 0.5, 0, 0, 0, IRON, 8, 0.26), cyl(0.07, 2.4, 0, 0.5, 0, IRON, 8, 0.09));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      post.push(limb(new THREE.Vector3(0, 2.6, 0), new THREE.Vector3(Math.cos(a) * 0.5, 2.85, Math.sin(a) * 0.5), 0.035, 0.03, IRON));
      globes.push(sphere(0.17, Math.cos(a) * 0.5, 3.03, Math.sin(a) * 0.5, '#ffffff'));
    }
    globes.push(sphere(0.2, 0, 3.15, 0, '#ffffff'));
    return { post: K.merge(post), globes: K.merge(globes), lightY: 3.0 };
  }
  // street light: tall pole, arm over the street, sodium head; arm points +z
  post.push(cyl(0.09, 4.6, 0, 0, 0, '#6d7177', 6, 0.12), limb(new THREE.Vector3(0, 4.4, 0), new THREE.Vector3(0, 4.7, 1.6), 0.05, 0.04, '#6d7177'));
  post.push(box(0.3, 0.12, 0.6, 0, 4.72, 1.75, '#5d6166'));
  globes.push(box(0.24, 0.05, 0.5, 0, 4.64, 1.75, '#ffffff'));
  return { post: K.merge(post), globes: K.merge(globes), lightY: 4.5, lightZ: 1.75 };
}

/** The Fonte das Nereidas: octagonal ochre basin, cast-iron tiers, four amazons on sea horses. */
export function fountain() {
  const g = new THREE.Group();
  const parts = [];
  const ochre = '#d2a64e', ochreD = '#a88038', iron = '#3d4c42';
  const oct = (r, h, y, col, rTop = r) => {
    const c = new THREE.CylinderGeometry(rTop, r, h, 8);
    c.rotateY(Math.PI / 8);
    c.translate(0, y + h / 2, 0);
    return K.paint(c, col);
  };
  parts.push(oct(3.7, 0.12, 0, '#a59d90'), oct(3.45, 0.14, 0.12, '#b5ad9f'));
  // basin wall: outer moulded ring and inner lip
  parts.push(oct(3.1, 0.62, 0.2, ochre), oct(3.22, 0.1, 0.2, ochreD), oct(3.2, 0.1, 0.82, '#e2bf6a'));
  // central ironwork
  parts.push(cyl(0.95, 0.5, 0, 0.3, 0, iron, 8, 0.8));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    // pairs of nymphs in niches around the base
    for (const o of [-0.22, 0.22]) {
      const x = Math.cos(a) * 0.95 - Math.sin(a) * o, z = Math.sin(a) * 0.95 + Math.cos(a) * o;
      parts.push(cyl(0.09, 0.6, x, 0.75, z, iron, 6, 0.12), sphere(0.08, x, 1.43, z, iron));
    }
    parts.push(sphere(0.12, Math.cos(a + Math.PI / 4) * 0.85, 1.0, Math.sin(a + Math.PI / 4) * 0.85, iron));
  }
  parts.push(cyl(0.45, 1.0, 0, 0.8, 0, iron, 8, 0.6));
  parts.push(cyl(1.55, 0.28, 0, 1.8, 0, iron, 12, 0.35), cyl(1.6, 0.08, 0, 2.08, 0, '#4a5c50', 12));
  parts.push(cyl(0.2, 1.1, 0, 2.1, 0, iron, 8, 0.32));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    parts.push(cyl(0.08, 0.5, Math.cos(a) * 0.3, 2.3, Math.sin(a) * 0.3, iron, 5, 0.1));
  }
  parts.push(cyl(0.75, 0.18, 0, 3.15, 0, iron, 10, 0.2), cyl(0.8, 0.06, 0, 3.33, 0, '#4a5c50', 10));
  parts.push(cyl(0.1, 0.6, 0, 3.35, 0, iron, 6, 0.14));
  // the figure on top
  parts.push(cyl(0.11, 0.55, 0, 3.95, 0, iron, 6, 0.08), sphere(0.09, 0, 4.6, 0, iron), box(0.04, 0.5, 0.04, 0.1, 4.75, 0, iron));
  // amazons on sea horses, on the rim at the diagonals
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const r = 2.75;
    const horse = [];
    horse.push(box(0.9, 0.34, 0.3, 0, 1.15, 0, iron));
    const neck = new THREE.BoxGeometry(0.22, 0.6, 0.22);
    neck.rotateZ(-0.5);
    neck.translate(0.5, 1.45, 0);
    horse.push(K.paint(neck, iron), box(0.35, 0.18, 0.18, 0.72, 1.72, 0, iron));
    horse.push(box(0.12, 0.5, 0.1, 0.35, 0.82, 0.08, iron), box(0.12, 0.5, 0.1, 0.35, 0.82, -0.08, iron));
    const tail = new THREE.TorusGeometry(0.3, 0.07, 5, 8, Math.PI * 1.3);
    tail.translate(-0.55, 1.0, 0);
    horse.push(K.paint(tail, iron));
    horse.push(cyl(0.1, 0.5, -0.05, 1.3, 0, iron, 6, 0.12), sphere(0.09, -0.05, 1.9, 0, iron));
    horse.push(box(0.05, 0.45, 0.05, 0.1, 2.0, 0.1, iron));
    const hg = K.merge(horse);
    hg.rotateY(-a + Math.PI / 2 + Math.PI);
    hg.translate(Math.cos(a) * r, 0, Math.sin(a) * r);
    parts.push(hg);
  }
  g.add(K.mesh(K.merge(parts), PROP));
  // water in the basin, catching the lamps
  const water = new THREE.CylinderGeometry(2.95, 2.95, 0.05, 8);
  water.rotateY(Math.PI / 8);
  water.translate(0, 0.66, 0);
  g.add(K.mesh(water, toon('#2c5e6c', { noise: 0.1, emissive: '#0d2c38', emissiveIntensity: 0.5, wet: 0 }), { cast: false }));
  // falling water: thin bright sheets from the two bowls
  const jets = [];
  for (const [r, y0, y1, n] of [[1.5, 1.8, 0.7, 16], [0.75, 3.1, 2.15, 10]]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const j = new THREE.BoxGeometry(0.05, y0 - y1, 0.12);
      j.rotateY(-a);
      j.translate(Math.cos(a) * (r + 0.04), (y0 + y1) / 2, Math.sin(a) * (r + 0.04));
      jets.push(j);
    }
  }
  const jetMat = toon('#bfe9ff', { emissive: '#8fcff0', emissiveIntensity: 0.9, noise: 0 });
  jetMat.transparent = true;
  jetMat.opacity = 0.7;
  g.add(K.mesh(K.merge(jets), jetMat, { cast: false }));
  return g;
}

/** A bronze figure: a kit person in bronze. */
const bronzeMan = (rand, scale, pose = 'stand') => person(rand, { coat: BRONZE, pants: BRONZE, skin: BRONZE, hair: BRONZE, scale, pose });

/** Monuments and fixtures by kind, local space, facing +z. */
export function monument(rand, kind) {
  const g = new THREE.Group();
  const parts = [];
  if (kind === 'coronel') {
    for (let i = 0; i < 3; i++) parts.push(box(3.6 - i * 0.5, 0.2, 3.6 - i * 0.5, 0, 0.1 + i * 0.2, 0, i % 2 ? '#bdb6a8' : '#b0a99b'));
    parts.push(box(1.7, 2.8, 1.7, 0, 2.0, 0, GRANITE), box(2.0, 0.25, 2.0, 0, 0.72, 0, '#aaa395'), box(1.95, 0.2, 1.95, 0, 3.45, 0, '#d0c9bb'));
    parts.push(box(1.0, 0.7, 0.04, 0, 1.9, 0.87, BRONZE), box(0.7, 0.22, 0.04, 0, 2.7, 0.87, '#8f7a45'));
    const man = bronzeMan(rand, 2.4);
    man.position.y = 3.55;
    man.rotation.y = -Math.PI / 2;
    g.add(man);
  } else if (kind === 'maes') {
    parts.push(box(1.6, 1.0, 1.0, 0, 0.5, 0, GRANITE), box(0.8, 0.3, 0.04, 0, 0.55, 0.52, '#8f7a45'));
    const mom = bronzeMan(rand, 1.9);
    mom.position.set(0, 1.0, -0.1);
    mom.rotation.y = -Math.PI / 2;
    const kid = bronzeMan(rand, 1.05);
    kid.position.set(0.25, 1.0, 0.25);
    kid.rotation.y = -Math.PI / 2;
    g.add(mom, kid);
  } else if (kind === 'relogio') {
    parts.push(box(0.7, 0.9, 0.5, 0, 0.45, 0, '#b6ae94'));
    const disc = new THREE.CylinderGeometry(1.05, 1.05, 0.26, 20);
    disc.rotateX(Math.PI / 2 - 0.35);
    disc.translate(0, 1.55, 0.05);
    parts.push(K.paint(disc, '#c2b98f'));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const m = new THREE.BoxGeometry(0.05, 0.16, 0.03);
      m.rotateZ(-a);
      m.translate(Math.sin(a) * 0.85, 1.55 + Math.cos(a) * 0.85 * Math.cos(0.35), 0.2 + Math.cos(a) * 0.85 * Math.sin(0.35));
      parts.push(K.paint(m, '#4c4a3e'));
    }
    const gn = new THREE.BoxGeometry(0.06, 0.6, 0.06);
    gn.rotateX(0.9);
    gn.translate(0, 1.6, 0.35);
    parts.push(K.paint(gn, '#6a6450'));
  } else if (kind === 'brusque' || kind === 'urbano') {
    const base = kind === 'brusque' ? '#6e4c3d' : GRANITE;
    parts.push(box(1.6, 0.25, 1.6, 0, 0.12, 0, '#a59e90'), box(1.0, 1.7, 1.0, 0, 1.1, 0, base), box(1.15, 0.15, 1.15, 0, 2.0, 0, base));
    parts.push(box(0.6, 0.2, 0.03, 0, 1.4, 0.51, '#c8b273'));
    const man = bronzeMan(rand, 1.8);
    man.position.y = 2.07;
    man.rotation.y = -Math.PI / 2;
    g.add(man);
  } else if (kind === 'simoes') {
    parts.push(box(1.3, 0.06, 0.45, 0, 0.42, 0, BRONZE), box(1.3, 0.35, 0.06, 0, 0.7, -0.2, BRONZE));
    for (const x of [-0.55, 0.55]) parts.push(box(0.08, 0.42, 0.4, x, 0.21, 0, IRON));
    const man = bronzeMan(rand, PEOPLE, 'sit');
    man.position.set(-0.25, 0.12, 0.05);
    man.rotation.y = -Math.PI / 2;
    g.add(man);
  } else if (kind === 'amarante' || kind === 'busto') {
    parts.push(box(0.9, 0.2, 0.9, 0, 0.1, 0, '#a9a294'), cyl(0.28, 1.7, 0, 0.2, 0, kind === 'busto' ? '#d6d0c4' : GRANITE, 10), box(0.65, 0.12, 0.65, 0, 1.9, 0, '#d0c9bb'));
    parts.push(box(0.5, 0.32, 0.3, 0, 2.18, 0, BRONZE), box(0.2, 0.24, 0.2, 0, 2.46, 0.02, BRONZE), box(0.3, 0.2, 0.03, 0, 1.2, 0.29, '#8f7a45'));
  } else if (kind === 'yolanda') {
    parts.push(box(1.0, 0.3, 1.0, 0, 0.15, 0, '#bdb6a8'), cyl(0.3, 3.2, 0, 0.3, 0, '#e6e1d6', 12, 0.26), box(0.8, 0.22, 0.8, 0, 3.6, 0, '#ece8de'), box(0.6, 0.12, 0.6, 0, 3.45, 0, '#ece8de'));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2, r = 1.7 + (i % 2) * 0.4;
      const b = K.bushGeometry(rand, { r: 0.32, blobs: 2, leaf: '#3f6b3a' });
      b.translate(Math.cos(a) * r, 0, Math.sin(a) * r);
      parts.push(b);
      for (let k = 0; k < 3; k++) parts.push(sphere(0.07, Math.cos(a) * r + (rand() - 0.5) * 0.4, 0.42 + rand() * 0.15, Math.sin(a) * r + (rand() - 0.5) * 0.4, rand() < 0.5 ? '#e05a7a' : '#f0a0b8', 5, 4));
    }
  } else if (kind === 'banheiro') {
    parts.push(box(3.2, 2.0, 2.4, 0, 1.0, 0, '#d9d2c2'), box(3.5, 0.15, 2.7, 0, 2.07, 0, '#8d877a'), box(0.6, 1.4, 0.04, -0.7, 0.7, 1.21, '#4f5f6a'), box(0.6, 1.4, 0.04, 0.7, 0.7, 1.21, '#4f5f6a'));
    parts.push(box(3.2, 0.3, 0.04, 0, 1.75, 1.21, '#3f6e5a'));
  } else if (kind === 'parquinho') {
    // a ring of low concrete bench-wall round a sand pit, a play tower with a slide, swings
    const sand = new THREE.CylinderGeometry(3.7, 3.7, 0.04, 28);
    sand.translate(0, 0.02, 0);
    parts.push(K.paint(sand, '#c9b48a'));
    const N = 26;
    for (let i = 0; i < N; i++) {
      if (i === 0 || i === 13) continue; // two openings
      const a = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
      const r = 3.8, x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, x1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
      const b = new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0) + 0.05, 0.25, 0.32);
      b.rotateY(-Math.atan2(z1 - z0, x1 - x0));
      b.translate((x0 + x1) / 2, 0.125, (z0 + z1) / 2);
      parts.push(K.paint(b, i % 2 ? '#c4c0b6' : '#bab6ac'));
    }
    // play tower
    for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) parts.push(box(0.08, 1.5, 0.08, x - 0.8, 0.75, z, '#e0b437'));
    parts.push(box(1.1, 0.08, 1.1, -0.8, 0.75, 0, '#a3542e'));
    const roof = new THREE.ConeGeometry(0.85, 0.5, 4);
    roof.rotateY(Math.PI / 4);
    roof.translate(-0.8, 1.75, 0);
    parts.push(K.paint(roof, '#c8352e'));
    const slide = new THREE.BoxGeometry(1.5, 0.05, 0.45);
    slide.rotateZ(-0.48);
    slide.translate(0.35, 0.42, 0);
    parts.push(K.paint(slide, '#3f8fd0'));
    // swings
    for (const x of [-0.9, 0.9]) {
      const leg = new THREE.BoxGeometry(0.07, 1.6, 0.07);
      leg.rotateZ(x > 0 ? 0.15 : -0.15);
      leg.translate(x * 1.05, 0.78, 1.9);
      parts.push(K.paint(leg, '#c8352e'));
    }
    parts.push(box(2.0, 0.07, 0.07, 0, 1.56, 1.9, '#c8352e'));
    for (const x of [-0.45, 0.45]) {
      parts.push(box(0.02, 1.0, 0.02, x - 0.15, 1.05, 1.9, '#555'), box(0.02, 1.0, 0.02, x + 0.15, 1.05, 1.9, '#555'));
      parts.push(box(0.38, 0.05, 0.18, x, 0.55, 1.9, x < 0 ? '#2f8f5a' : '#e07b2e'));
    }
  } else if (kind === 'banca') {
    parts.push(box(2.4, 1.9, 1.8, 0, 0.95, 0, '#2f6a4f'), box(2.8, 0.1, 2.4, 0, 2.0, 0.15, '#24513d'), box(2.2, 0.32, 0.04, 0, 2.2, 0.95, '#f1e6c8'));
    for (let i = 0; i < 18; i++) parts.push(box(0.2, 0.28, 0.03, -0.95 + (i % 9) * 0.24, 0.7 + Math.floor(i / 9) * 0.36, 0.92, ['#d9473a', '#3c7bc0', '#f2c94c', '#e8e2d5', '#7a4ca0'][i % 5]));
  } else if (kind === 'pipoca') {
    parts.push(box(1.0, 0.7, 0.6, 0, 0.55, 0, '#c8352e'), box(1.02, 0.12, 0.62, 0, 0.92, 0, '#f2efe6'), box(0.8, 0.5, 0.5, 0, 1.23, 0, '#f6e7a8'));
    for (const x of [-0.4, 0.4]) parts.push(cyl(0.18, 0.06, x, 0.02, 0.32, '#222', 8));
    parts.push(cyl(0.025, 1.4, 0.45, 0.9, -0.2, '#ddd', 4));
    const um = new THREE.ConeGeometry(0.9, 0.35, 8);
    um.translate(0.45, 2.45, -0.2);
    parts.push(K.paint(um, '#e9d8c0'));
    const seller = person(rand, { coat: '#e8e2d5', pants: '#2a2c33', scale: PEOPLE });
    seller.position.set(0, 0, -0.75);
    seller.rotation.y = -Math.PI / 2;
    g.add(seller);
  }
  if (parts.length) g.add(K.mesh(K.merge(parts), PROP));
  return g;
}

/** A car at people scale, facing +x. */
export function carColor(rand) {
  return ['#c9c6bf', '#2b2e35', '#8a1f1f', '#3a5f8f', '#d8d4ca', '#6b6f75', '#2f4a3a', '#b8a77a'][Math.floor(rand() * 8)];
}

/** Christopher: a miniature schnauzer, salt and pepper, beard and eyebrows. Faces +x. */
export function dog() {
  const g = new THREE.Group();
  const M = (c) => toon(c, { noise: 0.08, noiseScale: 30 });
  const salt = M('#83827e'), pepper = M('#4a4a4a'), silver = M('#d2d1cb'), ink = M('#151515');
  const m = (w, h, d, mat, x, y, z) => { const o = K.mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); g.add(o); return o; };
  m(0.3, 0.14, 0.14, salt, 0, 0.21, 0);
  m(0.26, 0.035, 0.15, pepper, -0.02, 0.29, 0);
  m(0.08, 0.12, 0.13, silver, 0.13, 0.18, 0);
  m(0.12, 0.12, 0.12, salt, 0.2, 0.33, 0);
  m(0.1, 0.07, 0.085, silver, 0.29, 0.3, 0);
  m(0.075, 0.07, 0.08, silver, 0.3, 0.24, 0);
  m(0.03, 0.03, 0.04, ink, 0.345, 0.325, 0);
  m(0.05, 0.025, 0.115, silver, 0.255, 0.38, 0);
  const earL = m(0.05, 0.065, 0.03, pepper, 0.17, 0.41, 0.05);
  const earR = m(0.05, 0.065, 0.03, pepper, 0.17, 0.41, -0.05);
  earL.rotation.z = earR.rotation.z = -0.5;
  const tailGeo = new THREE.BoxGeometry(0.035, 0.09, 0.035);
  tailGeo.translate(0, 0.045, 0);
  const tail = K.mesh(tailGeo, pepper);
  tail.position.set(-0.15, 0.27, 0);
  g.add(tail);
  const legs = [];
  for (const [x, z] of [[0.11, 0.045], [0.11, -0.045], [-0.11, 0.045], [-0.11, -0.045]]) {
    const geo = new THREE.BoxGeometry(0.055, 0.15, 0.055);
    geo.translate(0, -0.075, 0);
    const leg = K.mesh(geo, silver);
    leg.position.set(x, 0.15, z);
    g.add(leg);
    legs.push(leg);
  }
  g.userData.dog = { legs, tail, tailBase: 0.2 };
  g.scale.setScalar(PEOPLE);
  return g;
}

/** The detective: a person in a belted trench coat to the knees, the collar up, a fedora. */
export function detective(rand, scale = PEOPLE) {
  const coat = '#a3895f';
  const p = person(rand, { coat, pants: '#2b2a2e', skin: '#e0ac85', hair: '#2b2018', scale: 1 });
  const add = (w, h, d, c, x, y, z) => { const o = K.mesh(new THREE.BoxGeometry(w, h, d), toon(c, { noise: 0.05 })); o.position.set(x, y, z); p.add(o); return o; };
  add(0.16, 0.17, 0.205, coat, 0, 0.16, 0);
  add(0.165, 0.03, 0.2, '#5a4632', 0, 0.3, 0);
  add(0.15, 0.06, 0.21, '#b59b6f', 0.005, 0.455, 0);
  add(0.02, 0.2, 0.012, '#8a7350', 0.072, 0.3, 0);
  add(0.215, 0.016, 0.215, '#3a2c22', 0, 0.582, 0);
  add(0.125, 0.07, 0.125, '#3a2c22', -0.005, 0.625, 0);
  add(0.128, 0.02, 0.128, '#18130f', -0.005, 0.6, 0);
  p.scale.setScalar(scale);
  return p;
}

/** A tiger turtle (tigre-d'água): shell, head and flippers, sized up so it reads. Faces +x. */
export function turtleGeo() {
  const shell = new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  shell.scale(1.15, 0.6, 0.95);
  const parts = [K.paint(shell, '#4b5a30'), box(0.36, 0.03, 0.3, 0, 0.015, 0, '#2f3a22'), box(0.1, 0.07, 0.08, 0.25, 0.04, 0, '#6f7f3f'), box(0.04, 0.02, 0.085, 0.26, 0.06, 0, '#d6a23a')];
  for (const [x, z] of [[0.13, 0.15], [0.13, -0.15], [-0.13, 0.14], [-0.13, -0.14]]) parts.push(box(0.09, 0.03, 0.07, x, 0.02, z, '#5f6f38'));
  parts.push(box(0.06, 0.03, 0.03, -0.22, 0.02, 0, '#5f6f38'));
  return K.merge(parts);
}

/** The pond: stone kerb round the water, the island with a rock and a shrub, water lilies. */
export function pond(P, rand) {
  const g = new THREE.Group();
  const parts = [];
  const N = 64;
  const pt = (t, k = 1) => {
    const u = Math.cos(t) * P.rx * k, v = Math.sin(t) * P.rz * k, c = Math.cos(P.rot), s = Math.sin(P.rot);
    return [u * c - v * s, u * s + v * c];
  };
  for (let i = 0; i < N; i++) {
    const [x0, z0] = pt((i / N) * Math.PI * 2, 1.03), [x1, z1] = pt(((i + 1) / N) * Math.PI * 2, 1.03);
    const len = Math.hypot(x1 - x0, z1 - z0) + 0.04;
    const b = new THREE.BoxGeometry(len, 0.3, 0.32);
    b.rotateY(-Math.atan2(z1 - z0, x1 - x0));
    b.translate((x0 + x1) / 2, 0.15, (z0 + z1) / 2);
    parts.push(K.paint(b, i % 2 ? '#a19a8c' : '#958e81'));
  }
  // the X-pattern iron fence just outside the kerb
  const FN = 80;
  for (let i = 0; i < FN; i++) {
    const [x0, z0] = pt((i / FN) * Math.PI * 2, 1.0), [x1, z1] = pt(((i + 1) / FN) * Math.PI * 2, 1.0);
    // push it out a fixed distance from the water's edge
    const out = (x, z) => { const l = Math.hypot(x, z); return [x + (x / l) * 0.42, z + (z / l) * 0.42]; };
    const [a0, b0] = out(x0, z0), [a1, b1] = out(x1, z1);
    const len = Math.hypot(a1 - a0, b1 - b0), ang = -Math.atan2(b1 - b0, a1 - a0), mx = (a0 + a1) / 2, mz = (b0 + b1) / 2;
    const post = new THREE.BoxGeometry(0.05, 0.6, 0.05);
    post.translate(a0, 0.6, b0);
    parts.push(K.paint(post, '#1f2624'));
    for (const y of [0.33, 0.88]) {
      const rail = new THREE.BoxGeometry(len + 0.02, 0.035, 0.035);
      rail.rotateY(ang);
      rail.translate(mx, y, mz);
      parts.push(K.paint(rail, '#1f2624'));
    }
    for (const sgn of [1, -1]) {
      const bar = new THREE.BoxGeometry(Math.hypot(len, 0.55), 0.025, 0.025);
      bar.rotateZ(sgn * Math.atan2(0.55, len));
      bar.rotateY(ang);
      bar.translate(mx, 0.605, mz);
      parts.push(K.paint(bar, '#1f2624'));
    }
  }
  // island: a low mound, a rock for basking and a shrub
  const c = Math.cos(P.rot), s = Math.sin(P.rot);
  const ix = P.island.x * c - P.island.z * s, iz = P.island.x * s + P.island.z * c;
  const mound = new THREE.SphereGeometry(P.island.r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  mound.scale(1, 0.25, 1);
  mound.translate(ix, 0, iz);
  parts.push(K.paint(mound, '#4c6a38'));
  const rock = K.rockGeometry(rand, 0.45, '#8a857a');
  rock.translate(ix + 0.5, 0.25, iz - 0.2);
  parts.push(rock);
  const bush = K.bushGeometry(rand, { r: 0.55, blobs: 3, leaf: '#3f6a34' });
  bush.translate(ix - 0.4, 0.15, iz + 0.3);
  parts.push(bush);
  for (let i = 0; i < 12; i++) {
    const t = rand() * Math.PI * 2, k = 0.55 + rand() * 0.38;
    const [x, z] = pt(t, k);
    if (Math.hypot(x - ix, z - iz) < P.island.r + 0.3) continue;
    const pad = new THREE.CylinderGeometry(0.22 + rand() * 0.12, 0.22, 0.02, 7, 1, false, 0.4, Math.PI * 1.8);
    pad.translate(x, 0.03, z);
    parts.push(K.paint(pad, rand() < 0.5 ? '#4f7f3a' : '#5f8f45'));
    if (rand() < 0.3) parts.push(sphere(0.06, x, 0.07, z, '#f2d7e6', 5, 4));
  }
  g.add(K.mesh(K.merge(parts), PROP));
  const water = new THREE.Shape();
  for (let i = 0; i <= N; i++) { const [x, z] = pt((i / N) * Math.PI * 2, 1.01); i ? water.lineTo(x, -z) : water.moveTo(x, -z); }
  const wg = new THREE.ShapeGeometry(water);
  wg.rotateX(-Math.PI / 2);
  wg.translate(0, 0.012, 0);
  g.add(K.mesh(wg, toon('#34553c', { mirror: true, reflect: 0.04, reflectWet: 0.05, noise: 0.2, noiseScale: 2, wet: 0 }), { cast: false }));
  g.position.set(P.x, 0, P.z);
  return { group: g, island: [P.x + ix, P.z + iz], pt: (t, k) => { const [x, z] = pt(t, k); return [P.x + x, P.z + z]; } };
}

/** A pigeon. */
export function pigeonGeo() {
  return K.merge([box(0.16, 0.09, 0.09, 0, 0.08, 0, '#8a8e96'), box(0.07, 0.07, 0.07, 0.09, 0.15, 0, '#6d7a86'), box(0.06, 0.03, 0.08, -0.1, 0.09, 0, '#5d6168')]);
}
export { PROP };
