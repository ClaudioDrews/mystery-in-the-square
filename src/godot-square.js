/* The square drawn by Godot, in place of the three.js one (world/src/api.js) and with the same
 * interface. Godot runs in an iframe (square/index.html, made by the square project's tools/web.sh)
 * and pulls from window.PracaHost once per frame: the keys held, the state to draw and the clicks.
 * The game stays the authority. Cláudio walks freely there, lawns included; when he enters another
 * cell, step() walks the game's Cláudio to the closest cell its rules allow, one paid step at a time. */
(function(root) {
    'use strict';
    // A page opened from disk may not load WebAssembly; the other square is used there.
    if (!/^(https?|app):$/.test(root.location.protocol))
        return;
    const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // A cell on the ground of the square, in pixels of its map.
    const CELL = [128, 115.2];
    /** Steps from one cell to the free cell closest to (gx, gy). */
    function route(from, gx, gy, { W, H, canEnter }) {
        const key = (x, y) => y * W + x, seen = new Map([[key(from.x, from.y), null]]), queue = [[from.x, from.y]];
        const gap = (x, y) => Math.hypot((x - gx) * CELL[0], (y - gy) * CELL[1]);
        let best = [from.x, from.y], least = gap(from.x, from.y);
        for (const [x, y] of queue) {
            if (gap(x, y) < least - .01) {
                least = gap(x, y);
                best = [x, y];
            }
            for (const [dx, dy] of SIDES) {
                const nx = x + dx, ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(key(nx, ny)) || !canEnter(nx, ny))
                    continue;
                seen.set(key(nx, ny), [x, y, dx, dy]);
                queue.push([nx, ny]);
            }
        }
        const steps = [];
        for (let back = seen.get(key(...best)); back; back = seen.get(key(back[0], back[1])))
            steps.unshift([back[2], back[3]]);
        return steps;
    }
    function mount(container, opts) {
        const { canMove, onStep, talking = () => null, onCell = () => {}, covered = () => false, side = () => 0, onEvent = () => {}, onStatus = () => {}, ready = () => true, tune = () => -1, language = 'pt-BR' } = opts;
        const box = document.createElement('div');
        box.className = 'world3d';
        box.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:#05060a;touch-action:none';
        const frame = document.createElement('iframe');
        frame.title = 'Praça Coronel Pedro Osório';
        frame.tabIndex = -1;
        // The keyboard and the mouse stay with the game's page.
        frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none';
        const cover = document.createElement('div');
        cover.textContent = 'Praça Coronel Pedro Osório…';
        cover.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;white-space:pre-line;background:#05060a;color:#edba76';
        box.append(frame, cover);
        container.append(box);
        const held = new Set();
        // The way the joystick is pushed, any angle, and whether he runs.
        let lead = null;
        // Tell how the loading goes: on a phone it is a long download, and it may fail.
        let alive = false, full = 0;
        const watch = setInterval(() => {
            if (alive || !box.isConnected)
                return clearInterval(watch);
            let share = 0, notice = '';
            try {
                const page = frame.contentDocument, bar = page.getElementById('status-progress'), note = page.getElementById('status-notice');
                share = bar && bar.max > 1 ? bar.value / bar.max : 0;
                notice = note && note.style.display === 'block' ? note.textContent : '';
            }
            catch (e) { }
            full = share >= 1 ? full + 1 : 0;
            if (notice)
                clearInterval(watch);
            onStatus(notice ? 'failed' : full > 90 ? 'slow' : share >= 1 ? 'building' : 'loading', notice || Math.floor(share * 100), text => { cover.textContent = text; });
        }, 500);
        let state = null, revision = 0, click = null, zoom = 1, map = false, moving = true;
        // Events leave the iframe on the next turn. The player may already
        // have started a different night by then.
        function defer(handler, value) {
            const game = state?.game;
            setTimeout(() => { if (state?.game === game) handler(value); });
        }
        box.addEventListener('click', e => {
            if (Date.now() - pinched < 400)
                return;
            const r = box.getBoundingClientRect();
            if (map) {
                map = false;
                return;
            }
            click = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
        });
        // Two fingers bring the picture closer or take it away.
        const fingers = new Map();
        let apart = 0, from = 0, pinched = 0;
        const span = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
        box.addEventListener('pointerdown', e => {
            if (e.pointerType !== 'touch')
                return;
            fingers.set(e.pointerId, [e.clientX, e.clientY]);
            if (fingers.size === 2) {
                apart = span();
                from = zoom;
            }
        });
        box.addEventListener('pointermove', e => {
            if (!fingers.has(e.pointerId))
                return;
            fingers.set(e.pointerId, [e.clientX, e.clientY]);
            // Three levels are twice the size.
            if (fingers.size === 2 && apart > 0) {
                pinched = Date.now();
                zoom = Math.max(0, Math.min(3, from + 3 * Math.log2(span() / apart)));
            }
        });
        for (const end of ['pointerup', 'pointercancel', 'pointerleave'])
            box.addEventListener(end, e => { fingers.delete(e.pointerId); apart = 0; });
        box.addEventListener('wheel', e => { e.preventDefault(); api.zoom(Math.sign(e.deltaY)); }, { passive: false });
        root.PracaHost = {
            frame() {
                if (!alive) {
                    alive = true;
                    onStatus('ready');
                }
                if (!state)
                    return '';
                cover.remove();
                if (!canMove())
                    api.release();
                const on = k => held.has(k) ? 1 : 0, at = click || ['', ''];
                click = null;
                return [lead ? lead.x : on('right') - on('left'), lead ? lead.y : on('down') - on('up'), lead ? +lead.run : on('run'), talking() || '', revision, at[0], at[1], +zoom.toFixed(2), map ? 1 : 0, covered() ? 1 : 0, side().toFixed(3)].join();
            },
            state: () => JSON.stringify({ ...state, lang: language }),
            step(gx, gy) {
                let at = { x: state.me.x, y: state.me.y };
                for (const [dx, dy] of route(at, gx, gy, opts)) {
                    if (!canMove())
                        break;
                    const next = onStep(dx, dy);
                    if (!next || (next.x === at.x && next.y === at.y))
                        break;
                    at = next;
                }
                return at.x + ',' + at.y;
            },
            /** Godot tells when the view starts or stops moving. */
            moving(on) { moving = !!on; },
            /** Frames per second worth drawing (the square's tools/pace.js asks before each one). */
            rate: () => !state ? 60 : covered() ? 15 : moving || held.size || lead ? 60 : 30,
            /** What has just been seen there: birds that cross, stir or burst out, the window of the hotel. */
            event(what) { defer(onEvent, what); },
            /** Where the song of Zé Pilintra is, in seconds, or -1 (square/ze.gd dances to it). */
            tune: () => tune(),
            click(x, y, item = false) { defer(onCell, { x, y, item }); },
        };
        // Putting the square together stops the page for a while: the music, which is small, goes first.
        const asked = Date.now(), load = () => {
            if (!ready() && Date.now() - asked < 1500)
                return setTimeout(load, 50);
            frame.src = 'square/index.html';
        };
        load();
        const api = {
            canvas: box,
            visions: true,
            stepTime: 660,
            // The joystick holds a direction here, as the arrow keys do.
            free: true,
            sync(s) {
                if (s.game !== state?.game) {
                    click = null;
                    map = false;
                    api.release();
                }
                state = JSON.parse(JSON.stringify(s));
                revision++;
            },
            resize() {},
            // Godot finds the cell under a click and answers through onCell.
            pick: () => null,
            hold(dir, on) { if (on) { map = false; held.add(dir); } else held.delete(dir); },
            /** The map of the square over the picture; walking puts it away. */
            map(on = !map) { map = on; return map; },
            /** The joystick, pushed towards (x, y); running when pushed to its edge. */
            steer(x, y, run) { map = false; lead = { x: +x.toFixed(3), y: +y.toFixed(3), run: !!run }; },
            release() { held.clear(); lead = null; },
            zoom(delta) { zoom = Math.max(0, Math.min(3, zoom - delta)); },
            show(on) { box.style.display = on ? 'block' : 'none'; },
            destroy() { box.remove(); delete root.PracaHost; },
        };
        return api;
    }
    root.PracaWorld = { mount, route };
})(window);
