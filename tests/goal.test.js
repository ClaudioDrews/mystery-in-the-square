'use strict';
/** In every story, wherever the arrow of the goal ends, the first button is what the goal asks for. */
const assert = require('node:assert/strict');
const E = require('../src/engine.js'), Stories = require('../src/stories.js'), { language } = require('../src/localization.js');
const page = () => ({ log() {}, update() {}, closeDialog() {}, dialog() {}, end() {}, active: () => true, paper() {}, table() {} });
let stories = 0, arrived = 0;
for (const { id } of Stories.STORIES) for (let seed = 1; seed <= 6; seed++) {
    const g = Stories.create(id, page()); g.start(seed * 977); g.goLive(null, [0, 1]); stories++;
    for (let n = 0; n < 12 && !g.over; n++) {
        g.hp = g.san = g.en = 100; g.aimed = null; g.nextLead();
        const to = g.aimed; if (!to) break;
        const cells = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([x, y]) => ({ x: to.x + x, y: to.y + y }))
            .filter(c => E.walkable(c.x, c.y) && !g.occupied().has(c.x + ',' + c.y));
        if (!cells.length) break;
        g.p = cells[0];
        const all = g.nearby(), first = all[0], who = [...E.NPCS, 'lu', ...Object.keys(g.guests)].find(x => { const a = g.at(x); return a && a.here !== false && a.x === to.x && a.y === to.y; });
        assert.ok(first, id); assert.equal(new Set(all.map(o => o.id)).size, all.length, id + ': each action once');
        assert.ok(first.label && !/undefined|\{/.test(first.label), first.label);
        const item = g.items.find(i => !i.found && i.x === to.x && i.y === to.y);
        if (item) assert.equal(first.id, item.how === 'dig' ? 'sniff' : 'pick', id);
        else if (all.some(o => o.id === 'pick')) { assert.equal(first.id, 'pick', id); if (who) assert.equal(all[1].id, who, id); }
        else if (who) assert.equal(first.id, who, id);
        else if (all.some(o => o.thing)) assert.ok(first.thing, `${id}: ${first.id} at ${to.name}`);
        arrived++;
        if (process.env.SHOW && seed === 1) console.log(id, '|', g.nextLead(), '|', all.map(o => o.label).join(' / '));
        const before = g.nextLead(); first.fn(); if (g.nextLead() === before) break;
    }
}
assert.ok(arrived > stories, `${arrived} of ${stories}`);
console.log(`PASS ${language}: the goal comes first, ${arrived} goals reached in ${stories} nights`);
