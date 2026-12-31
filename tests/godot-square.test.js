/* The page's side of the Godot square: routes over the game's own grid and the per-frame pull. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const E = require('../src/engine.js');
const code = fs.readFileSync(path.join(__dirname, '../src/godot-square.js'), 'utf8');
const heard = {};
const load = protocol => {
    const element = () => ({ style: {}, append() {}, remove() {}, addEventListener(type, does) { heard[type] = does; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) });
    const window = { location: { protocol } };
    vm.runInNewContext(code, { window, document: { createElement: element }, setTimeout, setInterval: () => 0, clearInterval() {} });
    return window;
};
{
    const said = [];
    load('file:').PracaWorld.mount({ append() {} }, { onStatus: what => said.push(what) });
    assert.deepEqual(said, ['disk'], 'opened from disk, the player is told that the square needs a server');
}
const window = load('http:'), { route, mount } = window.PracaWorld;
const canEnter = (x, y) => E.walkable(x, y), grid = { W: E.W, H: E.H, canEnter };
for (let gy = 3; gy <= 23; gy++)
    for (let gx = 0; gx < E.W; gx++) {
        const at = { ...E.START };
        for (const [dx, dy] of route(at, gx, gy, grid)) {
            at.x += dx;
            at.y += dy;
            assert.ok(E.walkable(at.x, at.y), 'a route only uses cells the rules allow');
        }
        if (E.walkable(gx, gy))
            assert.deepEqual(at, { x: gx, y: gy }, 'every walkable cell is reached');
    }
// Somebody in between is passed in one step, not walked around; nobody ends on his cell.
{
    const open = { W: 9, H: 9, canEnter: (x, y) => y === 4 || x === 0 || x === 8 || y === 0 }, at = (...cells) => (x, y) => cells.some(c => c[0] === x && c[1] === y);
    const go = (gx, gy, ...cells) => JSON.stringify(route({ x: 3, y: 4 }, gx, gy, { ...open, taken: at(...cells) }));
    assert.equal(go(5, 4, [4, 4]), '[[2,0]]');
    assert.equal(go(7, 4, [4, 4], [5, 4]), '[[3,0],[1,0]]', 'two of them');
    assert.equal(go(4, 4, [4, 4]), '[]', 'he waits before him');
    assert.equal(go(3, 4, [3, 4]), '[]');
    // Between two others on narrow ground: he changes places with the first, and only when that brings him closer.
    const shut = at([4, 4], [5, 4], [6, 4], [2, 4], [1, 4]), row = { W: 9, H: 9, canEnter: (x, y) => y === 4 && x > 0 && x < 7, taken: shut };
    assert.equal(JSON.stringify(route({ x: 3, y: 4 }, 5, 4, row)), '[]');
    assert.equal(JSON.stringify(route({ x: 3, y: 4 }, 5, 4, { ...row, yields: at([4, 4]) })), '[[1,0]]');
    assert.equal(JSON.stringify(route({ x: 3, y: 4 }, 4, 4, { ...row, yields: shut })), '[]', 'close enough to talk');
}
let probes = 0;
const next = route({ x: 3, y: 3 }, 4, 3, { ...grid, canEnter() { probes++; return true; } });
assert.equal(next.length, 1);
assert.equal(probes, 4, 'stop at the requested cell');
let eco = false;
let me = { ...E.START }, free = true, paid = 0;
const events = [], cells = [];
const api = mount({ append() {} }, { ...grid, eco: () => eco,
    onEvent: e => events.push(e), onCell: c => cells.push([c.x, c.y, c.item]),
    canMove: () => free, talking: () => 'lu', onStep(dx, dy) { paid++; me = { x: me.x + dx, y: me.y + dy }; api.sync({ me }); return me; } });
const host = window.PracaHost;
assert.equal(host.frame(), '', 'nothing to draw before the first state');
api.sync({ me });
api.hold('left', true);
assert.equal(host.frame(), '-1,0,0,lu,1,,,1,0,0,0.000');
assert.equal(host.step(me.x, me.y - 1), `${E.START.x},${E.START.y - 1}`);
assert.equal(paid, 1);
api.map();
assert.equal(host.frame().split(',')[8], '1', 'the map');
api.hold('up', true);
assert.equal(host.frame().split(',')[8], '0', 'walking puts the map away');
free = false;
assert.equal(host.frame().split(',')[0], '0', 'keys are let go while he may not walk');
host.step(me.x, me.y - 1);
assert.equal(paid, 1, 'no step while he may not walk');
free = true;
api.release();
assert.equal(host.rate(), 60);
eco = true;
assert.equal(host.rate(), 30);
eco = false;
host.moving(false);
assert.equal(host.rate(), 30, 'fewer frames while the view stands still');
api.hold('up', true);
assert.equal(host.rate(), 60, 'a key brings the pace back at once');
// The joystick: any angle, running when pushed to its edge, and nothing left behind when it is let go.
api.release();
api.steer(.6, -.8, true);
assert.deepEqual(host.frame().split(',').slice(0, 3), ['0.6', '-0.8', '1'], 'any angle, running');
api.steer(.6, -.8, false);
assert.equal(host.frame().split(',')[2], '0', 'and walking');
api.release();
assert.deepEqual(host.frame().split(',').slice(0, 3), ['0', '0', '0']);
api.steer(1, 0, true);
free = false;
assert.equal(host.frame().split(',')[0], '0', 'the joystick is let go while he may not walk');
free = true;
// Two fingers twice as far apart: twice as close, three levels.
const touch = (type, id, x) => heard[type]({ pointerType: 'touch', pointerId: id, clientX: x, clientY: 0 });
api.zoom(3);
assert.equal(host.frame().split(',')[7], '0');
touch('pointerdown', 1, 0);
touch('pointerdown', 2, 100);
touch('pointermove', 2, 150);
assert.equal(host.frame().split(',')[7], '1.75');
touch('pointermove', 2, 900);
assert.equal(host.frame().split(',')[7], '3', 'no closer than the last level');
touch('pointerup', 2, 900);
touch('pointermove', 1, 50);
assert.equal(host.frame().split(',')[7], '3', 'one finger does not zoom');
// A deferred click belongs to the game where it was made, even across frame updates.
api.sync({ me, game: 1 });
api.hold('left', true);
api.map(true);
host.event('speak:ghost');
host.click(1, 2);
api.sync({ me, game: 2 });
assert.equal(host.frame().split(',')[8], '0');
assert.equal(host.frame().split(',')[0], '0');
host.event('speak:visitor');
host.click(3, 4, true);
api.sync({ me, game: 2 });
setTimeout(() => {
    assert.deepEqual(events, ['speak:visitor']);
    assert.deepEqual(cells, [[3, 4, true]]);
    console.log('PASS: Godot square: routes, frame link and deferred clicks.');
});
