/* The computed sounds: levels, seams and the reach of the birds; and the recordings the build uses. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { RATE, SKIES, render, near } = require('../src/sound.js');
const rms = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
const loud = {};
for (const kind of [...SKIES, 'wings', 'blast']) {
    const sides = render(kind);
    assert.equal(sides.length, 2);
    for (const a of sides) {
        assert.ok(a.every(v => Math.abs(v) < 0.99), kind + ' clips');
        loud[kind] = rms(a);
        assert.ok(loud[kind] > 0.005, kind + ' is silent');
        if (kind === 'wings' || kind === 'blast')
            continue;
        // The loop meets its beginning: no jump larger than those inside it, no change of level.
        let step = 0;
        for (let i = 1; i < a.length; i++)
            step = Math.max(step, Math.abs(a[i] - a[i - 1]));
        assert.ok(Math.abs(a[0] - a.at(-1)) <= step, kind + ' clicks when it repeats');
        assert.ok(Math.abs(rms(a.slice(0, RATE)) / rms(a.slice(-RATE)) - 1) < 0.6, kind + ' jumps in level');
    }
}
assert.ok(loud.rain > 2 * loud.drizzle && loud.drizzle > 2 * loud.fog, 'rain over drizzle over a dry night');
assert.ok(near(0) === 1 && near(4) > 0.5 && near(12) < 0.25 && near(22) === 0 && near(40) === 0);
const dir = path.join(__dirname, '../src/sounds');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.mp3'));
assert.equal(files.length, 4);
assert.ok(files.reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0) < 300000);
console.log('PASS: sounds: levels, loops without a seam and the reach of the birds.');
