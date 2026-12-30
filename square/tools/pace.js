// Only the square sees the smaller backing buffer. Keep the page and touch coordinates in CSS pixels.
(function() {
    const density = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    if (!density?.get || !density.configurable) return;
    Object.defineProperty(window, 'devicePixelRatio', { ...density, get() {
        const ratio = density.get.call(window);
        return window.parent.PracaHost?.eco?.() ? Math.min(1.5, ratio) : ratio;
    } });
})();
// Frames per second of the square, set by the game's page through PracaHost.rate(). Godot's own
// limit (max_fps) spins the processor until the next frame is due; here the page sleeps instead.
(function() {
    const next = window.requestAnimationFrame.bind(window);
    let last = 0, beat = 1000 / 60; // milliseconds between two frames of the screen
    const gaps = [];
    next(function measure(now) {
        if (last)
            gaps.push(now - last);
        last = now;
        if (gaps.length < 15)
            return next(measure);
        beat = Math.min(beat, Math.max(4, gaps.sort((a, b) => a - b)[7]));
    });
    const run = draw => next(now => {
        last = performance.now(); // the frame's own time may lag behind the clock
        draw(now);
    });
    window.requestAnimationFrame = draw => {
        const host = window.parent.PracaHost, rate = host && host.rate ? host.rate() : 60;
        // Wake half a beat early and let the screen place the frame.
        const wait = last + 1000 / rate - beat / 2 - performance.now();
        if (wait > 1)
            setTimeout(run, wait, draw);
        else
            run(draw);
    };
})();
// Godot asks WebGL after each frame whether the scissor test is on, and the answer makes the page
// wait for the graphics card. The page knows it already: it is what was last asked for.
(function() {
    const gl = window.WebGL2RenderingContext && window.WebGL2RenderingContext.prototype;
    if (!gl)
        return;
    const { enable, disable, getParameter } = gl, SCISSOR_TEST = 3089, on = new WeakMap();
    gl.enable = function(what) {
        if (what === SCISSOR_TEST)
            on.set(this, true);
        enable.call(this, what);
    };
    gl.disable = function(what) {
        if (what === SCISSOR_TEST)
            on.set(this, false);
        disable.call(this, what);
    };
    gl.getParameter = function(what) {
        return what === SCISSOR_TEST ? on.get(this) === true : getParameter.call(this, what);
    };
})();
