/* The square drawn by Godot. Godot runs in an iframe (square/index.html, made by the square project's tools/web.sh)
 * and pulls from window.PracaHost once per frame: the keys held, the state to draw and the clicks.
 * The game stays the authority. Cláudio walks freely there, lawns included; when he enters another
 * cell, step() walks the game's Cláudio to the closest cell its rules allow, one paid step at a time, past whoever
 * stands in between. */
(function(root) {
    'use strict';
    // A page opened from disk may not load WebAssembly: the player is told so.
    const served = /^(https?|app):$/.test(root.location.protocol);
    const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // A cell on the ground of the square, in pixels of its map.
    const CELL = [128, 115.2];
    /** Steps from one cell to the free cell closest to (gx, gy). `taken` tells where somebody stands: he slips past them,
     *  as he does in the picture, in one step that lands beyond, and never ends on such a cell. Only when that leaves him
     *  away from where he wants to be, on narrow ground, does he change places with whoever shuts it (`yields`). */
    function route(from, gx, gy, { yields, ...grid }) {
        const { taken = () => false } = grid, steps = search(from, gx, gy, { ...grid, taken });
        const [x, y] = steps.reduce(([x, y], [dx, dy]) => [x + dx, y + dy], [from.x, from.y]);
        return !yields || Math.max(Math.abs(x - gx), Math.abs(y - gy)) <= 1 ? steps
            : search(from, gx, gy, { ...grid, taken: (x, y) => taken(x, y) && !yields(x, y) });
    }
    function search(from, gx, gy, { W, H, canEnter, taken }) {
        const key = (x, y) => y * W + x, seen = new Map([[key(from.x, from.y), null]]), queue = [[from.x, from.y]];
        const gap = (x, y) => Math.hypot((x - gx) * CELL[0], (y - gy) * CELL[1]);
        let best = [from.x, from.y], least = gap(from.x, from.y);
        for (const [x, y] of queue) {
            // Only an unreachable destination needs the closest-cell fallback.
            const free = !taken(x, y);
            if (free && x === gx && y === gy) {
                best = [x, y];
                break;
            }
            if (free && gap(x, y) < least - .01) {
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
        let [x, y] = best;
        for (let back = seen.get(key(x, y)); back; back = seen.get(key(back[0], back[1]))) {
            const [px, py] = back;
            if (seen.get(key(px, py)) && taken(px, py))
                continue;
            steps.unshift([x - px, y - py]);
            [x, y] = [px, py];
        }
        return steps;
    }
    function mount(container, opts) {
        const { canMove, onStep, talking = () => null, onCell = () => {}, covered = () => false, side = () => 0, onEvent = () => {}, onStatus = () => {}, ready = () => true, tune = () => -1, language = 'pt-BR' } = opts;
        const box = document.createElement('div');
        box.className = 'world3d';
        box.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:#05060a;touch-action:none';
        let frame;
        function createFrame() {
            const element = document.createElement('iframe');
            element.title = 'Praça Coronel Pedro Osório';
            element.tabIndex = -1;
            element.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none';
            return element;
        }
        frame = createFrame();
        const cover = document.createElement('div');
        cover.textContent = 'Praça Coronel Pedro Osório…';
        cover.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;white-space:pre-line;background:#05060a;color:#edba76';
        box.append(frame, cover);
        container.append(box);
        const held = new Set();
        // The way the joystick is pushed, any angle, and whether he runs.
        let lead = null;
        // Tell how the loading goes: on a phone it is a long download, and it may fail.
        let listened = false, alive = false, stopped = false, destroyed = false, watch, timer;
        let retryAsset = false, broken = 0; // how many times in a row the engine gave up
        let pending = '', required = '', progress = 0, changed = Date.now(), attempt = 0;
        const loaded = new Set();
        const status = (what, detail = '') => onStatus(what, detail, text => { cover.textContent = text; });
        function fail(what, detail) {
            if (destroyed || stopped) return;
            stopped = true;
            clearInterval(watch);
            held.clear();
            lead = click = null;
            status(what, detail);
        }
        function check() {
            if (destroyed || stopped || !box.isConnected) return clearInterval(watch);
            if (pending) {
                if (Date.now() - changed > 30000) status('slow');
                return;
            }
            if (alive) return clearInterval(watch);
            let share = 0;
            try {
                const page = frame.contentDocument;
                const bar = page?.getElementById('status-progress'), note = page?.getElementById('status-notice');
                share = bar && bar.max > 1 ? bar.value / bar.max : 0;
                if (note?.style.display === 'block') {
                    broken++;
                    return fail('failed', note.textContent);
                }
            } catch { /* A network error page may be cross-origin. */ }
            if (share > progress) {
                progress = share;
                changed = Date.now();
            }
            const stalled = Date.now() - changed > (progress ? 45000 : 15000);
            status(stalled ? 'slow' : progress >= 1 ? 'building' : 'loading', Math.floor(progress * 100));
        }
        function startFrame(reload) {
            const current = frame;
            const fresh = () => current === frame && !destroyed;
            current.addEventListener('load', () => {
                if (!fresh() || alive) return;
                try {
                    const page = current.contentDocument;
                    if (page?.URL === 'about:blank') return;
                    if (!page?.querySelector('canvas') || !current.contentWindow.Engine)
                        return fail('unavailable');
                } catch { fail('unavailable'); }
            });
            current.addEventListener('error', () => { if (fresh()) fail('unavailable'); });
            changed = Date.now();
            // Often, or the page stops to put the square together before anybody says so.
            watch = setInterval(check, 100);
            // A new address, or the browser may repeat the page that failed.
            current.src = 'square/index.html' + (attempt ? (reload ? '?retry=' : '?again=') + attempt : '');
        }
        function loadPack(name) {
            const current = frame;
            pending = name;
            changed = Date.now();
            clearInterval(watch);
            watch = setInterval(check, 500);
            status('pack');
            Promise.resolve().then(() => current.contentWindow.loadSquarePack(name)).then(() => {
                if (destroyed || current !== frame) return;
                loaded.add(name);
                pending = '';
            }).catch(() => {
                if (!destroyed && current === frame && !stopped) {
                    retryAsset = true;
                    fail('pack_failed');
                }
            });
        }
        let state = null, revision = 0, click = null, zoom = 1, map = false, moving = true;
        // Events leave the iframe on the next turn. The player may already
        // have started a different night by then.
        function defer(handler, value) {
            const game = state?.game, generation = attempt;
            setTimeout(() => { if (!destroyed && generation === attempt && state?.game === game) handler(value); });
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
                if (stopped || destroyed || pending) return '';
                if (required && !loaded.has(required)) {
                    loadPack(required);
                    alive = false;
                    return '';
                }
                if (!alive) {
                    const current = frame;
                    const canvas = current.contentDocument?.querySelector('canvas');
                    if (canvas && !listened) {
                        listened = true;
                        // Heard on the way to the canvas: Godot's own answer there is an alert that stops the page.
                        current.contentWindow.addEventListener('webglcontextlost', e => {
                            e.preventDefault();
                            e.stopImmediatePropagation();
                            if (current === frame) { retryAsset = false; fail('lost'); }
                        }, { once: true, capture: true });
                        canvas.addEventListener('webglcontextrestored', () => {
                            if (!destroyed && current === frame && stopped) api.retry();
                        }, { once: true });
                    }
                    alive = true;
                    broken = 0;
                    status('ready');
                    if (state) cover.remove();
                }
                if (!state) return '';
                if (!canMove())
                    api.release();
                const on = k => held.has(k) ? 1 : 0, at = click || ['', ''];
                click = null;
                return [lead ? lead.x : on('right') - on('left'), lead ? lead.y : on('down') - on('up'), lead ? +lead.run : on('run'), talking() || '', revision, at[0], at[1], +zoom.toFixed(2), map ? 1 : 0, covered() ? 1 : 0, side().toFixed(3)].join() + (required ? ',' + required : '');
            },
            packError() { fail('pack_failed'); },
            eco: () => !!opts.eco?.(),
            state: () => JSON.stringify({ ...state, lang: language }),
            step(gx, gy) {
                let at = { x: state.me.x, y: state.me.y };
                for (const [dx, dy] of route(at, gx, gy, opts.grid ? opts.grid() : opts)) {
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
            rate: () => !state ? 60 : covered() || pending || stopped ? 15 : !opts.eco?.() && (moving || held.size || lead) ? 60 : 30,
            /** What has just been seen there: birds that cross, stir or burst out, the window of the hotel. */
            event(what) { defer(onEvent, what); },
            /** Where the song of Zé Pilintra is, in seconds, or -1 (square/ze.gd dances to it). */
            tune: () => tune(),
            click(x, y, item = false) { defer(onCell, { x, y, item }); },
        };
        // Putting the square together stops the page for a while: the music, which is small, goes first.
        const asked = Date.now(), load = () => {
            if (!served)
                return onStatus('disk', '', text => { cover.textContent = text; });
            if (!ready() && Date.now() - asked < 1500)
                return timer = setTimeout(load, 50);
            startFrame(false);
        };
        if (served) status('loading', 0);
        load();
        const api = {
            resize() {
                if (alive) frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('resize'));
            },
            retry() {
                if (destroyed || !served) return;
                if (retryAsset) {
                    retryAsset = stopped = false;
                    return loadPack(pending);
                }
                // What has been downloaded is good, unless the engine fails with it twice.
                const bypass = broken > 1;
                attempt++;
                clearTimeout(timer);
                clearInterval(watch);
                alive = stopped = listened = false;
                progress = 0;
                pending = '';
                loaded.clear();
                click = null;
                api.release();
                const previous = frame;
                frame = createFrame();
                previous.remove();
                box.append(frame, cover);
                status('retrying');
                startFrame(bypass);
            },
            sync(s) {
                if (s.game !== state?.game) {
                    click = null;
                    map = false;
                    api.release();
                }
                required = s.stroll ? 'walk' : s.film ? 'screening' :
                    ({ cult: 'cult', saucer: 'saucer', migo: 'finale', toads: 'cafe' })[s.omen?.kind] || '';
                state = JSON.parse(JSON.stringify(s));
                revision++;
            },
            hold(dir, on) { if (on) { map = false; held.add(dir); } else held.delete(dir); },
            /** The map of the square over the picture; walking puts it away. */
            map(on = !map) { map = on; return map; },
            /** The joystick, pushed towards (x, y); running when pushed to its edge. */
            steer(x, y, run) { map = false; lead = { x: +x.toFixed(3), y: +y.toFixed(3), run: !!run }; },
            release() { held.clear(); lead = null; },
            zoom(delta) { zoom = Math.max(0, Math.min(3, zoom - delta)); },
            destroy() { destroyed = true; clearTimeout(timer); clearInterval(watch); box.remove(); delete root.PracaHost; },
        };
        return api;
    }
    root.PracaWorld = { mount, route };
})(window);
