/* The music: a theme on the title screen, a song for the credits and, during a game, tracks drawn at random with a silence
 * between them, so that the square is heard too. Zé Pilintra has a song of his own, which takes over at once. Files are streamed, one at a time. */
(function(root) {
    'use strict';
    // The tracks are all at -18 LUFS. In a game they stay under the voices of the square.
    const LEVEL = { title: 0.6, credits: 0.6, ze: 0.42, game: 0.24 };
    const FROM = { ze: 12 }; // seconds: the drums of this one come in as he begins to dance (square/ze.gd)
    const FADE = 2.5; // seconds from one place to another
    function player(files, { make = src => new Audio(src), random = Math.random } = {}) {
        let place = null, share = 1, volume = 1, away = false, blocked = false;
        let now = null, leaving = [], rest = 0, bag = [], last = null, opening = true;
        const clamp = v => Math.max(0, Math.min(1, v));
        /** Every track once before any repeats, and never the same one twice in a row. */
        function draw() {
            if (!bag.length) {
                bag = files.game.map(f => [random(), f]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
                if (bag.length > 1 && bag[0] === last)
                    bag.push(bag.shift());
            }
            return last = bag.shift();
        }
        const stop = t => { t.el.pause(); t.el.removeAttribute?.('src'); };
        const silent = () => !volume || away;
        function pause() {
            leaving.forEach(stop);
            leaving = [];
            now?.el.pause();
        }
        /** Moves everything on by dt seconds. */
        function step(dt) {
            if (now && now.place !== place) {
                leaving.push(now);
                rest = place === 'ze' ? 0 : place === 'credits' || now.place === 'credits' ? 1 : 5;
                now = null;
            }
            if (silent())
                return;
            leaving = leaving.filter(t => {
                t.gain -= dt / FADE;
                t.el.volume = clamp(t.gain * t.level);
                return t.gain > 0 || stop(t);
            });
            if (!place)
                return void (rest = 0);
            if (now && (now.el.ended || now.el.error)) {
                // The credits have one song, once.
                rest = place === 'credits' ? Infinity : place === 'title' ? 6 : 40 + 50 * random();
                stop(now);
                now = null;
            }
            if (!now) {
                if (place === 'ze' && rest > 3)
                    rest = 0;
                if ((rest -= dt) > 0)
                    return;
                // The theme that opens the page is heard at once: a rise would stop while the square loads.
                now = { el: make(place === 'game' ? draw() : files[place]), place, gain: opening && place === 'title' ? 1 : 0, share, level: 0 };
                opening = false;
                now.el.volume = 0;
                if (FROM[place])
                    now.el.currentTime = FROM[place];
            }
            if (now.el.paused) {
                if (blocked)
                    return;
                // Until the player touches the page, a browser may refuse to play.
                now.el.play()?.catch(e => { if (e.name === 'NotAllowedError') blocked = true; });
            }
            now.gain = clamp(now.gain + dt / FADE);
            now.share += Math.max(-dt / 1.5, Math.min(dt / 6, share - now.share)); // steps back at once, returns slowly
            now.level = LEVEL[place] * volume * now.share;
            now.el.volume = clamp(now.gain * now.level);
        }
        return {
            step,
            /** where: 'title', 'credits', 'game', 'ze' or null. part, from 0 to 1: how much of its level it may take. */
            set(where, part = 1) {
                if (where !== place && (where === 'credits' || place === 'credits'))
                    rest = Math.min(rest, 1);
                place = where;
                share = part;
            },
            volume(v) { volume = v; if (silent()) pause(); },
            hide(yes) { away = yes; if (silent()) pause(); },
            /** The player has touched the page: what the browser refused is asked again at once, while the touch counts. */
            touched() {
                if (!blocked)
                    return;
                blocked = false;
                step(0);
            },
            /** Nothing more to wait for: the music is heard, may not play yet, or is off. */
            get settled() { return blocked || silent() || !!now && now.el.currentTime > 0; },
            get state() { return { place, track: now?.el.src || null, playing: !!now && !now.el.paused, volume: now?.el.volume ?? 0, at: now?.el.currentTime ?? 0, leaving: leaving.length, blocked, rest, over: rest === Infinity }; },
        };
    }
    /** The player of the page, or null in the versions that carry no music. */
    function open() {
        if (!root.MUSIC_FILES || !root.Audio)
            return null;
        const p = player(root.MUSIC_FILES);
        document.addEventListener('visibilitychange', () => p.hide(document.hidden));
        // A finger counts as a touch only when it is lifted.
        for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'])
            document.addEventListener(type, () => p.touched(), true);
        p.hide(document.hidden);
        // By the clock: the timer runs late while the square loads.
        let then = Date.now();
        setInterval(() => { const t = Date.now(); p.step(Math.min(1, (t - then) / 1000)); then = t; }, 100);
        return p;
    }
    const api = { LEVEL, player, open };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.Music = api;
})(typeof window !== 'undefined' ? window : globalThis);
