import * as THREE from 'three';
import { PixelEngine, defaultLook } from './engine/pixel-engine.js';
import { Environment } from './engine/environment.js';
import { person } from './scenes/kit-people.js';
import Praca, { dog as makeDog, detective, PEOPLE } from './scenes/praca.js';

// The game's square drawn as the pixel-art Praça Coronel Pedro Osório.
//
// The game stays the authority: it keeps its grid, its rules and its clock, and calls sync() with
// where everyone stands. This module only draws that state. The grid (W columns, rows `top` to
// `bottom` inside the square) is stretched over the square, north at the top, so the Theatro is
// to the north and the Farmácia to the south, as on the game's text map.

const HALF_X = 33, HALF_Z = 36;

// How the regulars look. Colours follow their biographies.
const LOOKS = {
  bento: { coat: '#5f6a5a', pants: '#2e2c2a', hair: '#bdb7ae', hat: '#3b3a36' },
  fiscal: { coat: '#2d3242', pants: '#24262e', hair: '#1f1a16' },
  tereza: { coat: '#8a6a9a', pants: '#3a3340', hair: '#e6e2dc', scale: 0.9 },
  guri: { coat: '#2f8a6a', pants: '#2b3a5a', hair: '#3a2416' },
  leitor: { coat: '#6e5238', pants: '#2c2a2a', hair: '#55504a', hat: '#2a2522' },
  lu: { coat: '#b8343a', pants: '#26242c', hair: '#3a2416', scale: 0.95 },
};

export function mount(container, { W, H, top = 3, bottom = 23, quadAt, onCell, onStep = () => null, canMove = () => true, canEnter = () => true }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'world3d';
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', imageRendering: 'pixelated', display: 'block' });
  const engine = new PixelEngine(canvas);
  const env = new Environment();
  const scene = new THREE.Scene();
  const world = Praca.create({ ambient: false });
  scene.add(world.root);

  // grid <-> world
  const toWorld = (gx, gy) => [-HALF_X + (gx / (W - 1)) * 2 * HALF_X, -HALF_Z + ((gy - top) / (bottom - top)) * 2 * HALF_Z];
  const toGrid = (x, z) => [Math.round(((x + HALF_X) / (2 * HALF_X)) * (W - 1)), Math.round(((z + HALF_Z) / (2 * HALF_Z)) * (bottom - top) + top)];
  const clampGrid = ([x, y]) => [Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y))];

  // name tags over the figures, so the regulars can be told apart in the dark (HTML, styled by the
  // game's CSS: .wlabel, .wlabel.near, .wlabel.sus)
  const tags = document.createElement('div');
  tags.className = 'wlabels';
  Object.assign(tags.style, { position: 'absolute', inset: '0', pointerEvents: 'none', overflow: 'hidden' });
  const tagEl = {};
  const pointer = document.createElement('span');
  pointer.className = 'wplayer';
  tags.append(pointer);
  // Project the same guests and objects as the text map. A marker selects its
  // own cell even when its label extends over a neighbouring suspect.
  const markers = new Map();
  function syncMarkers(s) {
    const wanted = new Set();
    function mark(id, cell, kind, text) {
      wanted.add(id);
      if (!markers.has(id)) {
        const el = document.createElement('span');
        el.className = 'wmarker ' + kind;
        const marker = { el, pos: new THREE.Vector3() };
        el.addEventListener('click', () => onCell?.(marker.cell));
        tags.append(el);
        markers.set(id, marker);
      }
      const marker = markers.get(id);
      marker.cell = cell;
      const [x, z] = toWorld(cell.x, cell.y);
      marker.pos.set(x, 0.2, z);
      if (marker.el.textContent !== text) marker.el.textContent = text;
    }
    for (const item of s.items) mark('item:' + item.x + ',' + item.y, item, 'item', '◆');
    const guests = Object.entries(s.guests);
    for (const [id, guest] of guests) mark(id, guest, 'guest', guest.icon + ' ' + guest.name);
    if (s.landmark && !guests.some(([, g]) => g.x === s.landmark.x && g.y === s.landmark.y))
      mark('landmark', s.landmark, 'landmark', s.landmark.name);
    for (const [id, marker] of markers) if (!wanted.has(id)) {
      marker.el.remove();
      markers.delete(id);
    }
  }

  // ---------------------------------------------------------------- figures
  const rand = Math.random;
  const figures = {};
  const addFigure = (id, obj, kind) => {
    obj.visible = false;
    scene.add(obj);
    figures[id] = { obj, kind, tgt: new THREE.Vector3(), placed: false, phase: 0, vis: false };
  };
  addFigure('me', detective(rand, PEOPLE * 1.2), 'person');
  // what Cláudio can make out around him in the dark: the game lets him see two cells away in a
  // blacked-out part of the square, so a faint cold light follows him with about that reach
  const sight = new THREE.PointLight('#a9bdd6', 5, 8, 1.4);
  sight.castShadow = false;
  scene.add(sight);
  const dogObj = makeDog();
  dogObj.scale.setScalar(PEOPLE * 1.15);
  addFigure('dog', dogObj, 'dog');
  for (const [id, look] of Object.entries(LOOKS)) addFigure(id, person(rand, { ...look, scale: PEOPLE * (look.scale || 1) }), 'person');
  const claudio = figures.me.obj, lu = figures.lu.obj;

  // ---------------------------------------------------------------- look and camera
  env.sky = { milky: 0, aurora: 0, moon: 0.9, moonPos: [0.8, 0.82], ...(Praca.sky || {}) };
  if (Praca.wind) env.windDir.set(Praca.wind[0], Praca.wind[1]).normalize();
  env.attach(scene, world.info);
  engine.mirror = { ...Praca.mirror };
  engine.prepareScene(scene);
  Object.assign(engine.look, defaultLook(), Praca.look);
  engine.applyLook();
  // the camera stands south of Cláudio looking north, so up on the keyboard is north on the grid
  Object.assign(engine.view, { size: 10, azimuth: 0, elevation: 36, zoom: 1, snap: true });
  env.setHour(21.72);
  env.setWeather('cloudy', true);
  let weather = 'cloudy';

  const fxMats = [];
  env.fx?.group.traverse((o) => { if (o.material?.uniforms?.uCenter) fxMats.push(o.material); });

  // which part of the square each lamp belongs to, as the game counts its blackouts
  const squareLamps = world.lamps.filter((l) => l.type !== 'street');
  for (const l of squareLamps) l.quad = quadAt(...clampGrid(toGrid(l.x, l.z)));

  const ZOOMS = [8, 11, 15, 21, 28];
  let zoomIdx = 2, shadowSize = 0;
  const camTarget = new THREE.Vector3();
  let camPlaced = false;

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    engine.setOutput(w, h);
    engine.look.pixelSize = h >= 1000 ? 4 : h >= 420 ? 3 : 2;
    engine.applyLook();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // ---------------------------------------------------------------- state from the game
  let state = null;
  function sync(s) {
    if (s.game !== state?.game || s.lead !== state?.lead) {
      figures.me.obj = s.lead === 'lu' ? lu : claudio;
      figures.lu.obj = s.lead === 'lu' ? claudio : lu;
      for (const f of Object.values(figures)) f.placed = false;
      camPlaced = false;
      held.clear();
    }
    state = s;
    syncMarkers(s);
    const place = (id, p, vis) => {
      const f = figures[id];
      f.vis = !!(p && vis);
      if (!p) return;
      const [x, z] = toWorld(p.x, p.y);
      f.tgt.set(x, 0, z);
      if (!f.placed) { f.obj.position.copy(f.tgt); f.placed = true; }
    };
    place('me', s.me, true);
    place('dog', s.dog, true);
    for (const id of Object.keys(LOOKS)) {
      place(id, s.ents[id], s.ents[id]?.vis);
      const e = s.ents[id];
      let el = tagEl[id];
      if (e?.name && !el) { el = tagEl[id] = document.createElement('div'); el.className = 'wlabel'; Object.assign(el.style, { position: 'absolute', transform: 'translate(-50%,-100%)', whiteSpace: 'nowrap' }); tags.append(el); }
      if (el) {
        if (el.textContent !== e.name) el.textContent = e.name;
        el.classList.toggle('near', !!e.near);
        el.classList.toggle('sus', !!e.suspect);
      }
    }
    for (const l of squareLamps) {
      const goal = s.dark[l.quad] ? 0 : 1;
      if (goal !== l.target) { l.target = goal; l.flick = goal ? 0.5 : 1.3; }
    }
    const want = s.rain ? 'drizzle' : 'cloudy';
    if (want !== weather) { weather = want; env.setWeather(want); }
    env.hour = 21 + 43 / 60 + s.minutes / 60;
  }

  // ---------------------------------------------------------------- loop
  const d = new THREE.Vector3();
  function animateLegs(obj, moving, phase) {
    const p = obj.userData.parts;
    if (!p) return;
    const sw = moving ? Math.sin(phase) * 0.6 : 0;
    p.legL.rotation.z = sw;
    p.legR.rotation.z = -sw;
    p.armL.rotation.z = -sw * 0.8;
    p.armR.rotation.z = sw * 0.8;
  }
  function turnTo(obj, ang, k) {
    let da = ang - obj.rotation.y;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    obj.rotation.y += da * k;
  }
  // Keyboard walking is continuous: the player moves freely and the game is
  // told of a step only when he crosses into another grid cell. A step the game refuses (a wall,
  // someone standing there) stops him at the edge of his cell.
  const held = new Set();
  const CELL_X = HALF_X / (W - 1), CELL_Z = HALF_Z / (bottom - top); // half a cell
  const inCell = (v, c, h) => Math.max(c - h + 0.02, Math.min(c + h - 0.02, v));
  function drive(dt) {
    const f = figures.me, o = f.obj;
    const mx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0), mz = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
    if ((!mx && !mz) || !f.placed || !state || !canMove()) return false;
    const len = Math.hypot(mx, mz), sp = (held.has('run') ? 4.6 : 2.6) * dt;
    let nx = o.position.x + (mx / len) * sp, nz = o.position.z + (mz / len) * sp;
    let cell = { x: state.me.x, y: state.me.y };
    const [gx, gy] = clampGrid(toGrid(nx, nz));
    if (gx !== cell.x || gy !== cell.y) {
      const dx = Math.sign(gx - cell.x), dy = Math.sign(gy - cell.y);
      const tries = dx && dy ? [[dx, dy], [dx, 0], [0, dy]] : [[dx, dy]];
      let moved = false;
      for (const [tx, ty] of tries) {
        const r = onStep(tx, ty);
        if (r && (r.x !== cell.x || r.y !== cell.y)) { cell = r; moved = true; break; }
        if (!canMove()) break;
      }
      // someone in the way on a straight walk: step aside to a free cell from which the way
      // ahead is open, on the side he is already leaning to
      if (!moved && canMove() && (!dx || !dy)) {
        const [ox, oz] = toWorld(cell.x, cell.y);
        const lean = dx ? (nz >= oz ? 1 : -1) : (nx >= ox ? 1 : -1);
        for (const s of [lean, -lean]) {
          const sx = dx ? 0 : s, sy = dx ? s : 0;
          if (canEnter(cell.x + sx, cell.y + sy) && canEnter(cell.x + sx + dx, cell.y + sy + dy)) {
            const r = onStep(sx, sy);
            if (r && (r.x !== cell.x || r.y !== cell.y)) { cell = r; break; }
          }
        }
      }
    }
    const [cx, cz] = toWorld(cell.x, cell.y);
    nx = inCell(nx, cx, CELL_X);
    nz = inCell(nz, cz, CELL_Z);
    const moved = Math.hypot(nx - o.position.x, nz - o.position.z) > 1e-4;
    o.position.x = nx;
    o.position.z = nz;
    f.tgt.set(nx, 0, nz);
    if (moved) {
      turnTo(o, Math.atan2(-(mz / len), mx / len), Math.min(1, dt * 14));
      f.phase += dt * (held.has('run') ? 15 : 11);
    }
    return moved;
  }

  function step(dt) {
    const me = figures.me.obj;
    const driving = drive(dt);
    for (const [id, f] of Object.entries(figures)) {
      const o = f.obj;
      o.visible = f.placed && (f.vis || id === 'me' || id === 'dog');
      if (!f.placed) continue;
      // Cláudio standing anywhere inside his cell is where the game says he is: no snapping
      if (id === 'me' && !driving && state) {
        const [gx, gy] = clampGrid(toGrid(o.position.x, o.position.z));
        if (gx === state.me.x && gy === state.me.y) f.tgt.copy(o.position);
      }
      d.subVectors(f.tgt, o.position);
      d.y = 0;
      const dist = d.length();
      const moving = (id === 'me' && driving) || dist > 0.08;
      if (id === 'me' && driving) {
        // already moved by drive()
      } else if (moving) {
        // walk, a little faster when behind; snap if the game teleported someone
        if (dist > 14) o.position.copy(f.tgt);
        else {
          const v = Math.min(dist, Math.max(2.4, Math.min(7, dist * 1.6)) * dt);
          o.position.addScaledVector(d.normalize(), v);
          turnTo(o, Math.atan2(-d.z, d.x), Math.min(1, dt * 10));
        }
        f.phase += dt * 11;
      } else if (id !== 'me' && id !== 'dog') {
        // the regulars turn to face Cláudio when he comes close
        const lx = me.position.x - o.position.x, lz = me.position.z - o.position.z;
        if (lx * lx + lz * lz < 30) turnTo(o, Math.atan2(-lz, lx), Math.min(1, dt * 3));
      }
      if (f.kind === 'person') {
        o.position.y = moving ? Math.abs(Math.sin(f.phase)) * 0.03 : 0;
        animateLegs(o, moving, f.phase);
      } else {
        const dd = o.userData.dog;
        dd.legs.forEach((l, i) => (l.rotation.z = moving ? Math.sin(f.phase * 1.4 + (i % 2) * Math.PI + (i > 1 ? Math.PI / 2 : 0)) * 0.6 : 0));
        dd.tail.rotation.z = -0.3 + Math.sin(env.time * (moving ? 18 : 6)) * 0.35;
      }
    }

    sight.position.set(me.position.x, 2.4, me.position.z);
    // stronger when the lamps nearby are out
    sight.intensity += ((env.lamps > 0.5 ? 2.5 : 4) * (state.anyDark ? 1.6 : 1) - sight.intensity) * Math.min(1, dt * 2);
    env.center.copy(camTarget);
    env.update(dt);
    world.update(env.time, dt, env);
    world.scare(me.position.x, me.position.z);
    world.scare(figures.dog.obj.position.x, figures.dog.obj.position.z);

    const v = engine.view;
    if (!camPlaced && figures.me.placed) { camTarget.copy(me.position); camPlaced = true; }
    camTarget.lerp(me.position, Math.min(1, dt * 3));
    camTarget.y = 0.6;
    v.target.copy(camTarget);
    v.size += (ZOOMS[zoomIdx] - v.size) * Math.min(1, dt * 4);

    // the shadow box covers all the ground in view: wide windows and a raised camera see more of it
    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    const sh = Math.max(16, v.size * 2.1 * Math.max(1, aspect));
    if (Math.abs(sh - shadowSize) > 0.5) {
      shadowSize = sh;
      Object.assign(env.key.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, near: 1, far: 140 });
      env.key.shadow.camera.updateProjectionMatrix();
    }
    for (const m of fxMats) {
      m.uniforms.uCenter.value.set(camTarget.x, camTarget.z);
      m.uniforms.uArea.value.setScalar(Math.max(46, v.size * 1.9));
    }
    world.lightsNear(camTarget.x, camTarget.z, env, env.time);
    engine._updateCamera();
    reveal.length = 0;
    for (const [id, f] of Object.entries(figures)) if (id !== 'me' && f.obj.visible && f.obj.position.distanceToSquared(me.position) < (v.size * 1.6) ** 2) reveal.push(f.obj.position);
    world.frame({ camera: engine.camera, view: v, player: me.position, far: false, reveal });

    const w = container.clientWidth, h = container.clientHeight;
    tagP.copy(me.position);
    tagP.y += 1.4;
    tagP.project(engine.camera);
    pointer.style.left = Math.round((tagP.x + 1) / 2 * w) + 'px';
    pointer.style.top = Math.round((1 - tagP.y) / 2 * h) + 'px';
    for (const { el, pos } of markers.values()) {
      tagP.copy(pos).project(engine.camera);
      el.style.left = Math.round((tagP.x + 1) / 2 * w) + 'px';
      el.style.top = Math.round((1 - tagP.y) / 2 * h) + 'px';
    }
    for (const [id, el] of Object.entries(tagEl)) {
      const f = figures[id];
      if (!f.obj.visible) { el.style.display = 'none'; continue; }
      tagP.copy(f.obj.position);
      tagP.y += 1.25 * f.obj.scale.y;
      tagP.project(engine.camera);
      const x = (tagP.x + 1) / 2 * w, y = (1 - tagP.y) / 2 * h;
      if (x < -60 || x > w + 60 || y < 0 || y > h + 20) { el.style.display = 'none'; continue; }
      el.style.display = '';
      el.style.left = Math.round(x) + 'px';
      el.style.top = Math.round(y) + 'px';
    }
  }
  const tagP = new THREE.Vector3();
  const reveal = [];

  let last = performance.now(), raf = 0, running = true;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!running || !state) return;
    step(dt);
    engine.render(scene, env);
  }
  // A failed WebGL setup must leave the text map free to receive clicks.
  container.append(canvas, tags);
  raf = requestAnimationFrame(frame);

  // the grid cell under a point on the screen (for click-to-walk)
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function pick(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, engine.camera);
    if (!ray.ray.intersectPlane(ground, hit)) return null;
    const [x, y] = clampGrid(toGrid(hit.x, hit.z));
    return { x, y };
  }

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomIdx = Math.max(0, Math.min(ZOOMS.length - 1, zoomIdx + Math.sign(e.deltaY)));
  }, { passive: false });

  return {
    canvas,
    sync,
    resize,
    pick,
    hold(dir, on) { if (on) held.add(dir); else held.delete(dir); },
    release() { held.clear(); },
    zoom(delta) { zoomIdx = Math.max(0, Math.min(ZOOMS.length - 1, zoomIdx + delta)); },
    show(on) { running = on; canvas.style.display = tags.style.display = on ? 'block' : 'none'; if (on) resize(); },
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); canvas.remove(); tags.remove(); },
  };
}
