/* The sounds of the square: each weather, distant thunder and the birds that sleep by the playground.
 * Weather and wings are rendered on demand; the calls and the thunder are the recordings of
 * src/sounds/, which the build puts in window.SOUND_FILES. While playing it costs one loop and a few
 * short clips. render() is pure, so Node can write the computed sounds to a file. */
(function(root) {
    'use strict';
    const RATE = 32000, LOOP = 9, BLEND = 1;
    const dice = seed => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    /** A resonant filter over a whole clip, in place. */
    function filter(kind, a, freq, q = 0.7) {
        const w = 2 * Math.PI * freq / RATE, cos = Math.cos(w), alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
        const b = kind === 'low' ? [(1 - cos) / 2, 1 - cos, (1 - cos) / 2] : kind === 'high' ? [(1 + cos) / 2, -1 - cos, (1 + cos) / 2] : [alpha, 0, -alpha];
        const b0 = b[0] / a0, b1 = b[1] / a0, b2 = b[2] / a0, c1 = -2 * cos / a0, c2 = (1 - alpha) / a0;
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        for (let i = 0; i < a.length; i++) {
            const x = a[i], y = b0 * x + b1 * x1 + b2 * x2 - c1 * y1 - c2 * y2;
            x2 = x1; x1 = x; y2 = y1; y1 = y;
            a[i] = y;
        }
        return a;
    }
    const noise = (n, r) => Float32Array.from({ length: n }, () => r() * 2 - 1);
    /** Brings a clip to a level: its mean power for a loop, its peak for a call. */
    function level(sides, to, peak) {
        let most = 0, sum = 0;
        for (const a of sides)
            for (const v of a) {
                most = Math.max(most, Math.abs(v));
                sum += v * v;
            }
        const k = to / (peak ? most : Math.sqrt(sum / (sides.length * sides[0].length)) || 1);
        for (const a of sides)
            for (let i = 0; i < a.length; i++)
                a[i] = Math.max(-0.98, Math.min(0.98, a[i] * k));
        return sides;
    }
    /** The end of the clip fades into its beginning, so that it repeats without a seam. */
    function loop(a) {
        const n = LOOP * RATE, b = BLEND * RATE, out = a.slice(0, n);
        for (let i = 0; i < b; i++)
            out[i] = a[i] * Math.sqrt(i / b) + a[n + i] * Math.sqrt(1 - i / b);
        return out;
    }
    /** Drops on stone and leaves: ticks too short to ring. */
    function drops(sides, r, perSecond, loud, long = 1) {
        const n = sides[0].length;
        for (let k = perSecond * n / RATE; k > 0; k--) {
            const at = Math.floor(r() * n), f = 1200 + 3800 * r() * r(), pan = r(), v = loud * (0.2 + r() * r()), life = long * RATE * (0.0008 + 0.0022 * r());
            for (let i = 0; i < life * 5 && at + i < n; i++) {
                const s = v * Math.exp(-i / life) * Math.sin(2 * Math.PI * f * i / RATE);
                sides[0][at + i] += s * (1 - pan);
                sides[1][at + i] += s * pan;
            }
        }
    }
    const LEVEL = { clear: 0.012, fog: 0.014, drizzle: 0.032, rain: 0.1, deep: 0.026, hum: 0.016 };
    function weather(sky) {
        const r = dice({ clear: 11, fog: 23, drizzle: 37, rain: 53, deep: 71, hum: 89 }[sky]), n = (LOOP + BLEND) * RATE;
        const sides = [0, 1].map(side => {
            const hiss = noise(n, r), gust = 0.5 + r();
            if (sky === 'rain' || sky === 'drizzle') {
                filter('high', hiss, sky === 'rain' ? 600 : 1400);
                filter('low', hiss, 7500, 0.5);
                if (sky === 'rain') {
                    // The body of the rain on the ground, under the hiss.
                    const body = filter('low', noise(n, r), 520, 0.5);
                    for (let i = 0; i < n; i++)
                        hiss[i] += body[i] * 0.6;
                }
            }
            else
                filter('low', filter('low', hiss, 420, 0.6), sky === 'fog' ? 340 : 420, 0.6);
            const depth = sky === 'rain' ? 0.12 : sky === 'drizzle' ? 0.2 : sky === 'fog' || sky === 'deep' ? 0.8 : 0.5;
            for (let i = 0; i < n; i++) {
                const t = i / RATE;
                hiss[i] *= 1 + depth * Math.sin(2 * Math.PI * t * 0.13 * gust + side) * Math.sin(2 * Math.PI * t * 0.31 + side * 2);
            }
            return level([hiss], 0.1)[0];
        });
        if (sky === 'rain')
            drops(sides, r, 60, 0.6);
        if (sky === 'drizzle')
            drops(sides, r, 24, 0.9, 2.5);
        if (sky === 'deep') {
            // Something very large breathes under the water, and bubbles come up from it.
            for (const [f, v, pace] of [[46, 0.2, 0.111], [48.3, 0.16, 0.111], [69.5, 0.1, 0.222], [138.2, 0.022, 0.333], [146.6, 0.018, 0.222]])
                sides.forEach((a, side) => { for (let i = 0; i < n; i++) { const t = i / RATE; a[i] += v * (0.6 + 0.4 * Math.cos(2 * Math.PI * pace * t + side * 0.3)) * Math.sin(2 * Math.PI * (f + side * 0.3) * t); } });
            for (let t = 0.6; t < n / RATE - 1; t += 1.1 + 1.6 * r())
                for (let k = 0, at = t, side = r() < 0.5 ? 0 : 1; k < 2 + 3 * r(); k++, at += 0.09 + 0.08 * r())
                    for (let i = 0, from = Math.floor(at * RATE), f = 260 + 220 * r(), phase = 0, long = 0.07 * RATE; i < long; i++) {
                        phase += 2 * Math.PI * f * (1 + 1.1 * i / long) / RATE;
                        const s = 0.13 * Math.sin(Math.PI * i / long) ** 2 * Math.sin(phase);
                        sides[side][from + i] += s;
                        sides[1 - side][from + i] += s * 0.4;
                    }
        }
        if (sky === 'hum')
            // A machine that idles, a little out of tune, and swells slowly.
            for (const [f, v] of [[98, 0.11], [99.2, 0.09], [196.5, 0.05], [294, 0.022], [587, 0.012]])
                sides.forEach((a, side) => { for (let i = 0; i < n; i++) { const t = i / RATE; a[i] += v * (0.62 + 0.38 * Math.cos(2 * Math.PI * t / 3)) * Math.sin(2 * Math.PI * (f + side * 0.4) * t); } });
        if (sky === 'clear' || sky === 'hum')
            // Two crickets, one on each side, each with its own pitch and pace.
            for (const [side, f, every, v] of [[0, 4150, 0.62, 0.16], [1, 4480, 0.83, 0.1]])
                for (let t = 0.2 + side * 0.3; t < n / RATE - 0.2; t += every * (0.94 + 0.12 * r()))
                    for (let p = 0; p < 3; p++)
                        for (let i = 0, from = Math.floor((t + p * 0.045) * RATE); i < 0.032 * RATE; i++) {
                            const s = v * Math.sin(Math.PI * i / (0.032 * RATE)) ** 2 * Math.sin(2 * Math.PI * f * i / RATE);
                            sides[side][from + i] += s;
                            sides[1 - side][from + i] += s * 0.35;
                        }
        return level(sides.map(loop), LEVEL[sky]);
    }
    /** The clip again from the old houses around the square. */
    function echo(a, tail, much) {
        const out = [0, 1].map(() => new Float32Array(a.length + tail * RATE));
        for (const [wait, v] of [[0, 1], [0.083, 0.3], [0.171, 0.22], [0.262, 0.15], [0.391, 0.1], [0.53, 0.06]])
            out.forEach((o, side) => {
                const from = Math.floor((wait * (wait ? 1 + side * 0.07 : 1)) * RATE), k = wait ? v * much : 1;
                for (let i = 0; i < a.length && from + i < o.length; i++)
                    o[from + i] += a[i] * k;
            });
        return out;
    }
    const join = (parts, seconds) => {
        const out = new Float32Array(Math.ceil(seconds * RATE));
        for (const [at, clip, v] of parts)
            for (let i = 0, from = Math.floor(at * RATE); i < clip.length && from + i < out.length; i++)
                out[from + i] += clip[i] * v;
        return out;
    };
    /** A flock startled on its branches: the air of many wings at once, out of step, that settles again. */
    function wings(i) {
        const r = dice(307 + i), n = Math.floor(0.1 * RATE), parts = [];
        for (let bird = 0; bird < 14; bird++) {
            const v = bird ? 0.25 + 0.5 * r() : 1, pace = 0.1 * (0.9 + 0.3 * r()), beats = 9 + Math.floor(5 * r());
            for (let k = 0, t = bird ? 0.1 + 1.3 * r() : 0; k < beats; k++, t += pace * (0.96 + 0.08 * r())) {
                const beat = filter('low', filter('low', filter('high', noise(n, r), 140, 0.5), 1000 * (0.75 + 0.4 * r()), 0.5), 1800, 0.5);
                for (let j = 0; j < n; j++)
                    beat[j] *= Math.sin(Math.PI * Math.pow(j / n, 0.8)) ** 3;
                parts.push([t, beat, v * Math.min(1, 0.6 + k * 0.2) * Math.exp(-k * 0.16)]);
            }
        }
        return level(echo(join(parts, 3), 0.5, 0.5), 0.4, true);
    }
    /** Loose gunpowder: a fizz that runs along the ground, the puff of it all at once, and the houses that answer. */
    function blast() {
        const r = dice(411), n = Math.floor(2.4 * RATE), fizz = filter('high', noise(n, r), 2600), body = filter('low', filter('low', noise(n, r), 190, 0.6), 320, 0.6), air = filter('low', noise(n, r), 1500, 0.5), a = new Float32Array(n);
        for (let i = 0; i < n; i++) {
            const t = i / RATE, s = t - 0.42;
            a[i] = fizz[i] * (s < 0 ? 0.10 * (t / 0.42) * (0.6 + 0.4 * r()) : 0.16 * Math.exp(-s * 5));
            if (s >= 0) {
                const rise = Math.min(1, s / 0.012);
                a[i] += rise * (body[i] * 3.2 * Math.exp(-s * 3.2) + air[i] * 0.8 * Math.exp(-s * 7) + 0.5 * Math.sin(2 * Math.PI * (38 * s + 3.2 * (1 - Math.exp(-s * 9)))) * Math.exp(-s * 4.5));
            }
        }
        return level(echo(a, 1, 0.6), 0.6, true);
    }
    const SKIES = Object.keys(LEVEL), render = (kind, i = 0) => kind === 'wings' ? wings(i) : kind === 'blast' ? blast() : weather(kind);
    /** Loudness of the birds from so many cells away. */
    const near = far => Math.pow(Math.max(0, 1 - far / 22), 2.2);

    /** Plays the scene it is told about: { sky, roost: { far, side, dark }, quiet }. */
    function player(volume = 1) {
        const Context = root.AudioContext || root.webkitAudioContext;
        let ctx = null, out = null, scene = null, bed = null, timer = null, birds = 4, storm = 0, heard = [], failed = !Context;
        const made = {}, clips = { wings: [], roost: [], thunder: [], blast: [] };
        function buffer(sides) {
            const b = ctx.createBuffer(sides.length, sides[0].length, RATE);
            sides.forEach((a, k) => b.copyToChannel(a, k));
            return b;
        }
        // Only one weather loop is needed at a time. Prefer a newly requested sky to
        // effects still in the queue. Web Audio and autoplay stay on the page.
        let worker = null, rendering = null, local = !root.Worker;
        const effects = [['wings', 0], ['wings', 1], ['blast', 0]];
        function accept(sides) {
            const [kind, index] = rendering;
            rendering = null;
            if (SKIES.includes(kind)) {
                if (scene?.sky === kind) {
                    made[kind] = buffer(sides);
                    if (timer && !document.hidden && volume) change(kind);
                }
            } else clips[kind][index] = buffer(sides);
            pump();
        }
        function fallback() {
            worker?.terminate();
            worker = null;
            local = true;
            // Some embedded browsers disallow workers. Yield between individual clips.
            setTimeout(() => accept(render(...rendering)), 50);
        }
        function pump() {
            if (rendering) return;
            if (!ctx || !scene || !volume || document.hidden) {
                worker?.terminate();
                worker = null;
                return;
            }
            const sky = scene.sky;
            rendering = bed?.sky !== sky && !made[sky] ? [sky, 0] : effects.shift();
            if (!rendering) {
                worker?.terminate();
                worker = null;
                return;
            }
            if (local) return fallback();
            try {
                if (!worker) {
                    const thread = worker = new root.Worker('sound-worker.js');
                    thread.onmessage = e => { if (thread === worker) accept(e.data); };
                    thread.onerror = thread.onmessageerror = e => {
                        e.preventDefault();
                        if (thread === worker) fallback();
                    };
                }
                worker.postMessage(rendering);
            } catch { fallback(); }
        }
        async function prepare() {
            for (const kind of ['roost', 'thunder'])
                for (const url of root.SOUND_FILES?.[kind] || [])
                    clips[kind].push(await ctx.decodeAudioData(Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0)).buffer));
        }
        const loud = () => scene && !document.hidden ? volume * (scene.quiet ? 0.3 : 1) : 0;
        /** close, from 0 to 1, also takes the edge off what is far away. */
        function play(kind, gain, side = 0, { wait = 0, rate = 1, close = 1 } = {}) {
            if (!clips[kind].length)
                return;
            const source = ctx.createBufferSource(), g = ctx.createGain(), pan = ctx.createStereoPanner(), air = ctx.createBiquadFilter();
            source.buffer = clips[kind][Math.floor(Math.random() * clips[kind].length)];
            source.playbackRate.value = rate * (0.93 + 0.14 * Math.random());
            air.frequency.value = 600 + 7000 * close;
            g.gain.value = gain;
            pan.pan.value = Math.max(-0.8, Math.min(0.8, side));
            source.connect(air).connect(g).connect(pan).connect(out);
            source.onended = () => pan.disconnect();
            source.start(ctx.currentTime + wait);
            heard.push(kind);
        }
        function change(sky) {
            if (bed?.sky === sky)
                return;
            if (!made[sky]) return pump();
            const now = ctx.currentTime, old = bed, source = ctx.createBufferSource(), g = ctx.createGain();
            source.buffer = made[sky];
            delete made[sky];
            source.loop = true;
            g.gain.setValueAtTime(0, now);
            g.gain.linearRampToValueAtTime(1, now + 5);
            source.connect(g).connect(out);
            source.start();
            bed = { sky, source, g };
            if (old) {
                old.g.gain.cancelScheduledValues(now);
                old.g.gain.setTargetAtTime(0, now, 1.7);
                old.source.stop(now + 9);
                old.source.onended = () => old.g.disconnect();
            }
        }
        /** Every half second: what is due among the calls that come now and then. */
        function tick() {
            if (!scene || scene.quiet || !volume || ctx.state !== 'running')
                return;
            const { far, side, dark } = scene.roost, v = near(far), pan = side / 9;
            if ((birds -= 0.5) <= 0) {
                birds = dark ? 5 + 11 * Math.random() : 7 + 9 * Math.random();
                if (v > 0.01) {
                    // Under the lamps they chatter among themselves, softer than in the dark.
                    play('roost', v * (dark ? 0.9 : 0.42), pan, { rate: dark ? 1 : 0.94, close: dark ? v : v * 0.7 });
                    if (dark && Math.random() < 0.4)
                        play('wings', v * 0.45, pan * 0.6, { wait: 0.5 + Math.random(), close: v });
                }
            }
            if (scene.sky === 'rain' && (storm -= 0.5) <= 0) {
                storm = 45 + 75 * Math.random();
                play('thunder', 0.5, Math.random() - 0.5);
            }
        }
        function wake() {
            if (failed || !scene || !volume || document.hidden)
                return;
            try {
                if (!ctx) {
                    ctx = new Context();
                    out = ctx.createGain();
                    out.gain.value = 0;
                    out.connect(ctx.destination);
                    prepare().catch(() => {});
                }
                ctx.resume().catch(() => {});
                timer ||= setInterval(tick, 500);
                change(scene.sky);
                pump();
                out.gain.setTargetAtTime(loud(), ctx.currentTime, 0.4);
            }
            catch {
                failed = true; // the game goes on in silence
            }
        }
        function rest() {
            clearInterval(timer);
            timer = null;
            if (!ctx)
                return;
            out.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
            setTimeout(() => { if (!timer) ctx.suspend().catch(() => {}); }, 900);
        }
        document.addEventListener('visibilitychange', () => document.hidden ? rest() : wake());
        // A browser only lets a page sound after the player has touched it.
        for (const type of ['pointerdown', 'keydown'])
            document.addEventListener(type, () => { if (ctx && ctx.state === 'suspended') wake(); }, true);
        return {
            /** What is around Cláudio now, or null when no game is on. */
            set(next) {
                const before = scene;
                scene = next;
                if (!scene)
                    return before && rest();
                if (!before || !timer)
                    storm = 6 + 20 * Math.random();
                if (!before || !timer || before.sky !== scene.sky || before.quiet !== scene.quiet)
                    wake();
                // The lamps by the playground have just gone out: all of them wake at once.
                if (before && scene.roost.dark && !before.roost.dark && ctx && timer && !failed) {
                    const v = Math.max(0.16, near(scene.roost.far));
                    play('wings', v * 0.45, scene.roost.side / 9, { wait: 1.4, close: v });
                    for (let i = 0; i < 3; i++)
                        play('roost', v * (0.9 - i * 0.2), scene.roost.side / 9 + (Math.random() - 0.5) * 0.4, { wait: 1.7 + i * 0.7 + Math.random() * 0.4, close: v });
                    birds = 9;
                }
            },
            /** The flock takes wing in the picture: 'cross' over Cláudio, 'stir' by its trees, 'burst' above him. */
            flock(what) {
                if (!scene || scene.quiet || !volume || ctx?.state !== 'running')
                    return;
                if (what === 'blast')
                    return play('blast', 0.8);
                // Wings far too large for a bird, coming down and going up again.
                if (what === 'migo') {
                    play('wings', 0.8, -0.3, { rate: 0.42 });
                    return play('wings', 0.6, 0.3, { wait: 1.1, rate: 0.5 });
                }
                const over = what !== 'stir', v = over ? 0.75 : near(scene.roost.far) * 0.7, pan = over ? 0 : scene.roost.side / 9;
                if (v < 0.02)
                    return;
                play('wings', v * 0.45, pan, { close: v });
                play('roost', v, what === 'cross' ? 0.5 : pan, { wait: 0.1, close: v });
                if (over)
                    play('roost', v * 0.7, what === 'cross' ? -0.4 : -pan, { wait: what === 'cross' ? 2.2 : 0.7, close: v });
                birds = 6;
            },
            volume(v) { volume = v; v ? wake() : rest(); },
            /** One call of a bird, to judge the volume by. It may have to wait for the clips. */
            sample(tries = 20) {
                if (ctx?.state === 'running' && clips.roost.length && scene)
                    play('roost', 0.6);
                else if (tries && volume)
                    setTimeout(() => this.sample(tries - 1), 150);
            },
            /** For tests: what is going on. */
            get state() { return { on: !!timer && ctx?.state === 'running', sky: bed?.sky, volume, failed, out, heard, ready: !!bed && clips.wings.length > 1 && !!clips.blast.length }; },
        };
    }
    const api = { RATE, SKIES, render, near, player };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.Sound = api;
})(typeof window !== 'undefined' ? window : globalThis);
