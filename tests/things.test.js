/* What lies on the ground: each thing of each case has its own drawing, and the drawing is on the sheet. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Things = require('../src/things.js');
const E = require('../src/engine.js');
const { Game } = require('../src/game.js');
const Stories = require('../src/stories.js');
const { language, tale, period, strange, campaign } = require('../src/localization.js');

const { names } = JSON.parse(fs.readFileSync(path.join(__dirname, '../src/things.json')));
for (const art of Things.all()) assert.ok(names.includes(art), `${art} is on the sheet`);
assert.deepEqual(names.filter(n => !Things.all().includes(n)), [], 'nothing on the sheet goes unused');
assert.equal(Things.ODDS.length, tale('odd.names').length);
assert.equal(new Set(Things.ODDS).size, Things.ODDS.length, 'every curiosity looks different');
assert.deepEqual(Object.keys(Things.CASES).sort(), E.CASES.map(c => c.id).sort());
for (const c of E.CASES) {
    assert.equal(Things.CASES[c.id].length, 1 + c.objects.length, c.id);
    assert.equal(new Set(Things.CASES[c.id]).size, 1 + c.objects.length, `${c.id}: nothing drawn twice`);
}
for (const [id, night] of [...Object.entries(period), ...Object.entries(strange.nights)])
    if (Things.CLUES[id]) {
        assert.equal(new Set(Things.CLUES[id]).size, Things.CLUES[id].length, `${id}: nothing drawn twice`);
        // Of the pages of the pilot's diary only three turn up in a night.
        if (night.clues) assert.equal(Things.CLUES[id].length, night.play === 'missing' ? 3 : night.clues.length, id);
    }
    else assert.ok(!night.clues, `${id} has clues without drawings`);
for (const [id, { clues }] of Object.entries(campaign.cases)) {
    assert.deepEqual(Object.keys(Things.CLUES[id] || {}).sort(), Object.keys(clues || {}).sort(), `${id}: each clue has its drawing`);
    const looks = Object.values(Things.CLUES[id] || {});
    assert.equal(new Set(looks).size, looks.length, `${id}: nothing drawn twice`);
}
// Whatever the tale, nothing on the ground falls back on the plain folded note, but for the one that is a note.
for (const { id } of Stories.STORIES) for (let seed = 1; seed <= 10; seed++) {
    const g = Stories.create(id, { log() {}, update() {}, closeDialog() {}, dialog() {}, end() {}, busy() {}, music() {}, paper() {} });
    g.start(seed);
    for (const i of g.items) assert.ok(Things.of(g, i) !== Things.PAPER || Object.values(Things.CLUES[id] || {}).includes(Things.PAPER), `${id}: ${JSON.stringify(i)}`);
}
// In a game: the crime leaves its proof in sight until it is examined, and the state of the game does not change.
for (let seed = 1; seed <= 60; seed++) {
    const g = new Game({ log() {}, update() {}, closeDialog() {}, dialog() {}, end() {}, busy() {}, music() {} });
    g.start(seed);
    g.goLive(null, Things.ODDS.map((_, i) => i));
    const before = JSON.stringify(g.items), looks = g.items.map(i => Things.of(g, i));
    assert.equal(new Set(looks).size, looks.length, `seed ${seed}: ${looks}`);
    assert.ok(names.includes(Things.evidence(g)), `seed ${seed}`);
    assert.equal(JSON.stringify(g.items), before);
    g.found.obj = true;
    assert.equal(Things.evidence(g), null);
}
console.log(`PASS ${language}: ${names.length} drawings, one for each thing on the ground`);

// Each find keeps a story, and belongs to one collection.
const stories = tale('odd.stories'), sets = tale('odd.sets');
assert.equal(stories.length, Things.ODDS.length);
assert.equal(new Set(stories).size, stories.length);
for (const s of stories) assert.ok(s.length > 200 && s.length < 520 && !/[<>{}]/.test(s), s.slice(0, 40));
assert.deepEqual(sets.flatMap(s => s.items).sort((a, b) => a - b), Things.ODDS.map((_, i) => i));
for (const s of sets) assert.ok(s.name && s.text.length > 150);
// What was found once is not laid again, whatever the case, and a night lays only what is left.
for (const id of ['canal', null]) for (let seed = 1; seed <= 20; seed++) {
    const g = new Game({ log() {}, update() {}, closeDialog() {}, dialog() {}, end() {} });
    g.start(seed, 'mvp', null, id);
    g.goLive(null, [4, 7, 9]);
    const odd = g.items.filter(i => i.kind === 'odd').map(i => i.id);
    assert.ok(odd.length <= 1 && odd.every(i => [4, 7, 9].includes(i)));
}
// The company of a night: never everybody, at most one that haunts, and mostly not the last one's.
{
    const HAUNTS = ['Atriz', 'Dama da Vela', 'window'], came = {}, nights = 600;
    let last = [], again = 0, total = 0;
    for (let n = 0; n < nights; n++) {
        const g = new Game({ log() {}, update() {}, closeDialog() {}, dialog() {}, end() {} });
        g.guests = n % 5 ? {} : { ramiro: { here: true } };
        g.gather(last);
        assert.ok(g.company.length >= 2 && g.company.length <= 4 && new Set(g.company).size === g.company.length);
        assert.ok(g.company.filter(x => HAUNTS.includes(x)).length <= 1);
        if (g.guests.ramiro) assert.ok(!g.company.includes('Ramiro Milonga'), 'nobody is there twice');
        again += g.company.filter(x => last.includes(x)).length;
        total += g.company.length;
        g.company.forEach(x => { came[x] = (came[x] || 0) + 1; });
        last = g.company;
    }
    assert.equal(Object.keys(came).length, 12, 'everybody has a night');
    for (const [x, n] of Object.entries(came)) assert.ok(n > nights * .12 && n < nights * .6, `${x}: ${n} of ${nights}`);
    assert.ok(again < total * .12, `${again} of ${total} were there the night before`);
    if (process.env.SHOW) console.log(came, again, total);
}
