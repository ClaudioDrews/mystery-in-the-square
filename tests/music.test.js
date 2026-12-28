/* The music, with pretended files and time: what plays where, the draw, the silences and the fades. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { LEVEL, player } = require('../src/music.js');
const made = [];
let refuse = false;
const make = src => {
    const el = { src, paused: true, ended: false, volume: 1, play() { if (refuse) return Promise.reject(Object.assign(new Error(), { name: 'NotAllowedError' })); el.paused = false; return Promise.resolve(); }, pause() { el.paused = true; } };
    made.push(el);
    return el;
};
const files = { title: 'theme', credits: 'song', ze: 'fever', game: ['a', 'b', 'c'] };
const run = (p, s) => { for (let i = 0; i < s * 10; i++) p.step(0.1); };
const sounding = () => made.filter(e => !e.paused);
(async () => {
    // The theme that opens the page is heard from its first moment, and after a refusal at the touch itself.
    const first = player(files, { make });
    first.set('title');
    first.step(0);
    assert.ok(Math.abs(first.state.volume - LEVEL.title) < 0.01);
    refuse = true;
    const late = player(files, { make });
    late.set('title');
    assert.equal(late.settled, false);
    late.step(0.1);
    await null; await null;
    assert.equal(late.settled, true, 'the square does not wait for a refused theme');
    refuse = false;
    late.touched();
    assert.ok(late.state.playing);
    made.length = 0;
    const p = player(files, { make });
    run(p, 5);
    assert.equal(made.length, 0, 'silent until a place is known');
    // A browser that refuses to play is asked again only after a touch.
    refuse = true;
    p.set('title');
    p.step(0.1);
    await null; await null;
    assert.equal(p.state.blocked, true);
    refuse = false;
    run(p, 2);
    assert.equal(sounding().length, 0);
    p.touched();
    run(p, 4);
    assert.equal(p.state.track, 'theme');
    assert.ok(Math.abs(p.state.volume - LEVEL.title) < 0.01);
    // Into the game: the theme fades out before the first track comes in.
    p.set('game');
    run(p, 1);
    assert.ok(sounding().length === 1 && sounding()[0].volume < LEVEL.title);
    run(p, 3);
    assert.equal(sounding().length, 0);
    run(p, 8);
    // Each track once per round, never twice in a row, with a silence after each.
    const heard = [];
    for (let i = 0; i < 30; i++) {
        assert.equal(sounding().length, 1);
        heard.push(p.state.track);
        sounding()[0].ended = true;
        run(p, 39);
        assert.equal(p.state.playing, false, 'a silence between tracks');
        run(p, 55);
    }
    for (let i = 0; i < 30; i += 3)
        assert.equal(new Set(heard.slice(i, i + 3)).size, 3);
    assert.ok(heard.every((t, i) => t !== heard[i - 1]));
    // It steps back for the birds, and stops when muted, hidden or at the end.
    const full = p.state.volume;
    assert.ok(Math.abs(full - LEVEL.game) < 0.01);
    p.set('game', 0.2);
    run(p, 2);
    assert.ok(p.state.volume < full * 0.25);
    p.set('game');
    run(p, 7);
    assert.ok(Math.abs(p.state.volume - full) < 0.01);
    p.volume(0);
    assert.equal(sounding().length, 0);
    p.volume(1);
    run(p, 1);
    assert.equal(sounding().length, 1);
    p.hide(true);
    run(p, 1);
    assert.equal(sounding().length, 0);
    p.hide(false);
    run(p, 1);
    assert.equal(sounding().length, 1);
    // The credits: their song soon after the theme, once, and then the theme again.
    p.set('title');
    run(p, 8);
    assert.equal(p.state.track, 'theme');
    p.set('credits');
    run(p, 4);
    assert.ok(p.state.track === 'song' && sounding().length === 1 && !p.state.over);
    sounding()[0].ended = true;
    run(p, 200);
    assert.ok(p.state.over && !p.state.playing);
    p.set('title');
    run(p, 2);
    assert.ok(p.state.track === 'theme' && !p.state.over);
    // Zé Pilintra's song crosses with whatever plays, from the bars before its drums, and leaves the same way.
    p.set('game');
    run(p, 9);
    p.set('ze');
    run(p, 1);
    assert.deepEqual([p.state.track, p.state.leaving, made.at(-1).currentTime], ['fever', 1, 12]);
    run(p, 3);
    assert.ok(sounding().length === 1 && Math.abs(p.state.volume - LEVEL.ze) < 0.01);
    p.set('game');
    run(p, 3);
    assert.equal(sounding().length, 0);
    run(p, 6);
    assert.ok(files.game.includes(p.state.track));
    p.set(null);
    run(p, 4);
    assert.equal(sounding().length, 0);
    const dir = path.join(__dirname, '../src/music'), tracks = fs.readdirSync(dir).filter(f => f.endsWith('.ogg'));
    assert.ok(tracks.includes('theme.ogg') && tracks.includes('credits.ogg') && tracks.length >= 4);
    assert.ok(tracks.every(f => fs.statSync(path.join(dir, f)).size < 5e6));
    console.log('PASS: music: places, random order, silences, fades and muting.');
})().catch(e => { console.error(e); process.exit(1); });
