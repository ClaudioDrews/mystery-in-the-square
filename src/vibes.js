/* Omarchy Game Vibes support. Game Vibes opens a game as index.html#palette=<the desktop theme as
 * JSON> and expects it to follow that palette and to offer the way back to its list (history.back()).
 * Everything here switches on only when the page was opened that way, so the web and offline
 * versions behave exactly as before. */
(function(root) {
    'use strict';
    let params;
    try {
        params = new URLSearchParams(root.location.hash.slice(1));
    } catch {
        params = new URLSearchParams();
    }
    const raw = root.location.hash.includes('=') ? params.get('palette') : null;
    const on = raw !== null;
    // Stand-in colours for keys the palette leaves out (the Game Vibes template's).
    const FALLBACK = { mode: 'dark', background: '#1a1b26', foreground: '#a9b1d6', accent: '#7aa2f7', muted: '#414868', red: '#f7768e', green: '#9ece6a', yellow: '#e0af68', blue: '#7aa2f7', magenta: '#ad8ee6', cyan: '#449dab', orange: '#eb927b' };
    const palette = { ...FALLBACK };
    if (on) {
        let given = {};
        try {
            given = JSON.parse(raw) || {};
        } catch {}
        for (const key of Object.keys(FALLBACK)) {
            const v = given[key];
            if (key === 'mode' ? v === 'light' || v === 'dark' : /^#[0-9a-f]{6}$/i.test(v || ''))
                palette[key] = v;
        }
    }
    const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
    /** Mixes colour a toward colour b by amount (0 = a, 1 = b). */
    const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
    const alpha = (c, a) => `rgba(${rgb(c).join(',')},${a})`;
    const p = palette, light = p.mode === 'light';
    // In a light theme the colours are darkened a little so they stay readable on the page.
    const ink = c => light ? mix(c, '#000000', .25) : c;
    const npcColors = { bento: ink(p.cyan), fiscal: ink(p.yellow), tereza: ink(p.magenta), guri: ink(p.orange), leitor: ink(p.blue), lu: ink(p.red) };
    /** True when there is a Game Vibes list to go back to: it opens the game with history. */
    const canLeave = () => on && root.history.length > 1;
    function leave() {
        if (!canLeave())
            return false;
        root.history.back();
        return true;
    }
    /** The hash for this page with one parameter changed, keeping the palette. */
    function hashWith(key, value) {
        const next = new URLSearchParams(params);
        next.set(key, value);
        return next.toString();
    }
    function css() {
        const warn = ink(p.yellow), bg = p.background, fg = p.foreground, acc = ink(p.accent);
        const glow = light ? 'none' : `0 0 4px ${alpha(p.accent, .45)}`;
        const shade = (c, t) => mix(bg, c, t);
        return `:root{--bg:${bg};--g0:${shade(fg, .18)};--g1:${shade(fg, .5)};--g2:${fg};--g3:${acc};--glow:${glow}}
html,body,.ov,#rot,input{background:var(--bg)}
#app::after{${light ? 'display:none' : `background:repeating-linear-gradient(0deg,${alpha('#000000', .22)} 0 1px,transparent 1px 3px)`}}
.e-me{color:${fg};text-shadow:${light ? 'none' : `0 0 6px ${fg}`}}
.e-dog{color:${ink(mix(p.yellow, p.orange, .5))}}
${Object.entries(npcColors).map(([k, c]) => `.e-${k}{color:${c};text-shadow:${light ? 'none' : `0 0 6px ${alpha(c, .6)}`}}`).join('\n')}
.card.sel{background:${shade(p.accent, .12)}}
#pad{background:radial-gradient(circle,${shade(fg, .2)},${shade(fg, .08)} 65%,${bg} 70%);box-shadow:inset 0 0 16px ${shade(fg, .18)}}
#stick{background:radial-gradient(circle at 35% 30%,${shade(fg, .45)},${shade(fg, .15)});box-shadow:${glow}}
#bDirectMap,#bAccuse,#bDirectDiary,#bDirectItems,#bDirectCfg,#bConfirmAccuse,#accuseWarning{color:${warn};border-color:${shade(warn, .6)}}
#directSuspects button.on{border-color:${warn};color:${warn};background:${shade(warn, .14)}}
.vibesLeave{color:var(--g3)}`;
    }
    /** Puts the palette into the page and marks it with the vibes class. */
    function apply() {
        if (!on)
            return;
        const style = document.createElement('style');
        style.id = 'vibes-palette';
        style.textContent = css();
        document.head.append(style);
        const html = document.documentElement;
        html.classList.add('vibes');
        html.classList.toggle('vibes-light', light);
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.background);
    }
    root.Vibes = { on, palette, mix, npcColors, canLeave, leave, hashWith, apply };
})(window);
