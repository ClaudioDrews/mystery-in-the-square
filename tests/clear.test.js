// The clear crimes: every night closes, nobody innocent is ever the only one left, and the player is told why.
const assert = require('node:assert/strict');
const E = require('../src/engine.js'), Clear = require('../src/clear.js'), Stories = require('../src/stories.js'), Localization = require('../src/localization.js'), Things = require('../src/things.js'), { language } = Localization;
const { NPCS } = E;
const KINDS = ['seen', 'smelt', 'where', 'with'];
// Whatever the order in which things are learned, the killer is never ruled out, and in the end only the killer is not.
const traces = new Set(), killers = new Set();
for (let seed = 1; seed <= 6000; seed++) {
    const dice = E.RNG(seed), truth = Clear.plot(dice, E.NODE_IDS[seed % E.NODE_IDS.length]), known = Clear.nothing(), k = truth.killer;
    assert.ok(Clear.sound(truth), 'seed ' + seed);
    traces.add(truth.shoe + truth.smell); killers.add(k);
    for (const x of NPCS) {
        assert.notEqual(truth.where[x], truth.scene);
        // The innocent agree with each other: only the killer's word can clash.
        for (const y of NPCS) if (x !== k && y !== k) assert.equal(truth.with[x].includes(y), truth.with[y].includes(x)), assert.ok(!Clear.denies(truth, x, y));
    }
    const facts = dice.shuffle([['shoe'], ['smell'], ...KINDS.flatMap(kind => NPCS.map(x => [kind, x]))]);
    let ruled = 0;
    for (const [kind, x] of facts) {
        if (x) known[kind].push(x); else known[kind] = true;
        const out = Clear.judge(truth, known);
        assert.ok(!out[k]);
        assert.ok(Object.keys(out).length >= ruled, 'a face came back');
        ruled = Object.keys(out).length;
        for (const pair of Clear.clashes(truth, known)) assert.ok(pair.includes(k));
    }
    assert.equal(ruled, 4);
    // What is seen and smelled leaves two: somebody's word has to be weighed.
    assert.equal(4 - Object.keys(Clear.judge(truth, { ...Clear.everything(), where: [], with: [] })).length, 1);
}
assert.equal(killers.size, 5); assert.ok(traces.size > 12);

// A game played by hand, as the page would: every text is there, the goal always says what to do, and the end explains.
const page = () => { const ui = { log: t => ok(t), update() {}, closeDialog() { ui.open = null; }, dialog(d) { ok(d.text); if (d.learn) ok(d.learn); d.options.forEach(o => ok(o.label)); ui.open = d; }, paper() {}, end(r) { ui.ended = r; }, freeAsk() {}, active: () => true }; return ui; };
// Two people at least "saw each other".
const ok = t => { assert.ok(!/^(DESCARTADOS|RULED OUT): [^,.]*?(se viram|saw each other)/m.test(t) || /^(DESCARTADOS|RULED OUT): .*( e | and ).*(se viram|saw each other)/m.test(t), t); assert.ok(typeof t === 'string' && t.trim(), 'empty text'); assert.ok(!/[{}]|undefined|null|NaN/.test(t), t); };
const beside = (g, at) => { const c = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: at.x + x, y: at.y + y })).find(c => E.walkable(c.x, c.y)); if (c) g.p = c; };
// Everybody is ruled out by hand, each for a reason that holds; the others are explained and leave things as they were.
const reason = g => {
    for (let more = true; more;) {
        more = false;
        for (const x of g.possible) for (const r of g.reasons(x)) {
            ok(r.text);
            const { no } = g.weigh(x, r.id);
            if (no) ok(g.X('no_' + no, { who: 'A', by: 'B' }));
            else if (!g.out[x]) { assert.notEqual(x, g.truth.killer, 'the killer is never ruled out'); const said = g.rule(x, r.id); assert.ok(said.ok && g.out[x]); ok(said.text); more = true; }
        }
    }
};
// Whoever is named by somebody is the next to be heard. They are told of it, and say something to it before the usual answer.
{
    const cited = Localization.tale('clear.cited'), lines = [], kinds = { named: 0, yes: 0, no: 0 };
    for (const x of NPCS) {
        assert.deepEqual(Object.keys(cited[x]).sort(), NPCS.filter(y => y !== x).sort());
        for (const y in cited[x]) { assert.deepEqual(Object.keys(cited[x][y]), ['named', 'yes', 'no']); lines.push(...Object.values(cited[x][y])); }
    }
    assert.equal(new Set(lines).size, 60);
    for (const t of lines) { ok(t); assert.ok(t.length <= 100 && /[.!?…]$/.test(t) && !/["“”—–]/.test(t) && !/\b(rapaz|moça|meu filho|minha filha|o senhor|a senhora|sir|madam)\b/i.test(t), t); }
    for (let seed = 1; seed <= 60; seed++) {
        const g = Stories.create('medalha', page()); g.start(seed); g.goLive(null, []); g.examine(g.truth.scene);
        const { truth, known } = g; Object.assign(known, { shoe: true, smell: true }); g.story.lesson = !!(seed % 2);
        assert.ok(!g.citer(g.unheard()[0]));
        const by = NPCS.find(x => truth.with[x].length), x = truth.with[by][0];
        known.where.push(by); known.with.push(by);
        const next = g.unheard()[0]; assert.ok(truth.with[by].includes(next) && g.citer(next) === by && !g.citer(by));
        if (g.story.lesson) assert.ok(g.goal.includes(Localization.tale('clear.names')[next]) && g.plan().at === g.ent[next]);
        for (const kind of ['where', 'with']) {
            g.en = g.san = g.hp = 100; beside(g, g.ent[x]); g.talk(x);
            const o = g.ui.open.options[0], said = cited[x][by][kind === 'where' ? 'named' : truth.with[x].includes(by) ? 'yes' : 'no'];
            assert.ok(o.label.toLowerCase().includes(Localization.tale('clear.names')[by].toLowerCase()), o.label); o.fn();
            assert.equal(g.ui.open.text, said + ' ' + g.answer(kind, x)); kinds[Object.keys(cited[x][by]).find(k => cited[x][by][k] === said)]++;
        }
    }
    assert.ok(Object.values(kinds).every(Boolean), JSON.stringify(kinds));
}
const follow = g => {
    for (let n = 0; n < 60 && !g.over; n++) {
        const { known, truth } = g; assert.ok(g.benchSays().length > 1, 'the old man is silent: ' + g.benchStage); ok(g.goal); ok(g.luNextText()); ok(g.question); g.faces().forEach(f => { ok(f.says); ok(f.state); if (f.out) ok(f.why); });
        g.en = g.san = g.hp = 100;
        if (!g.story.lesson) { if (known.with.length === 5) reason(g); else assert.equal(g.possible.length, 5, 'nobody is ruled out by the game'); }
        // The button for the goal is the first one, wherever it can be done; only what lies there to be picked up goes before it.
        const all = () => { const ids = g.nearby().map(o => o.id); assert.ok(ids.indexOf('pick') <= 0); return ids; }, first = () => all().find(id => id !== 'pick');
        if (g.searching) {
            // Nothing says where it lies until somebody who has seen it is asked; then the goal passes it on.
            const place = E.NODES[truth.scene].locationPhrase, x = NPCS.find(x => !known.saw.includes(x)), item = g.items.find(i => i.id === 'evidence');
            assert.ok(g.goal.includes(place) === g.told.length > 0 && !g.landmark && !g.question.includes(place) && !g.text('open').includes(place));
            assert.ok(g.inSight(item) && E.nodeAt(item.x, item.y) === truth.scene && E.walkable(item.x, item.y));
            if (g.w.seed % 3 && !g.told.length) {
                beside(g, g.ent[x]); assert.ok(!known.saw.includes(first())); assert.ok(NPCS.includes(first()) || all()[0] === 'pick'); g.talk(x); assert.ok(!g.ui.open.options.some(o => o.label === g.X('accuse', { who: 'x' }))); g.ui.open.options[0].fn();
                assert.equal(g.ui.open.text.includes(place), truth.saw.includes(x)); ok(g.goal);
            }
            else if (g.w.seed % 2) { g.p = { x: item.x, y: item.y }; assert.equal(all()[0], 'pick'); g.take(item); }
            else { const [x, y] = E.NODES[truth.scene].c; g.p = { x, y }; if (g.told.length && !g.itemNear) assert.equal(first(), 'examine'); g.examine(truth.scene); }
        }
        else if (!known.shoe) { const [x, y] = E.NODES[truth.scene].c; g.p = { x, y }; assert.equal(first(), 'examine'); assert.equal(g.nearby().filter(o => o.id === 'examine').length, 1); g.examine(truth.scene); }
        else if (!known.smell) { assert.equal(first(), 'sniff:ground'); ok(g.nearby()[0].label); g.act(first()); assert.ok(known.smell); }
        else {
            const x = NPCS.find(x => !known.with.includes(x)), y = g.possible.find(x => !known.smelt.includes(x));
            if (!x && !(g.possible.length > 1 && y)) return;
            beside(g, g.ent[x || y]);
            const { at } = g.plan(); // the stakeout may want its reel first
            if (x && at && at === g.ent[g.unheard()[0]]) assert.ok(NPCS.includes(first()) && !known.with.includes(first()), 'somebody who has not been asked');
            else if (!x && g.story.id !== 'sessao') assert.ok(first().startsWith('sniff:'));
            if (x) { g.talk(x); while (g.ui.open?.options[0].cost) g.ui.open.options[0].fn(); }
            else g.sniff(y);
        }
    }
};
// With the lamp of the place out the ground can still be read, for some sanity more; and the night can still be lost.
for (const id of E.CASES.map(c => c.id)) for (let seed = 1; seed <= 4; seed++) {
    const said = [], ui = page(), g = Stories.create(id, ui); ui.log = t => { ok(t); said.push(t); }; g.start(seed * 6007); g.goLive(null, []);
    const { scene } = g.truth, q = E.NODES[scene].q, other = E.NODE_IDS.find(n => n !== scene && E.NODES[n].q === q), there = n => { const [x, y] = E.NODES[n].c; g.p = { x, y }; };
    g.dark[q] = true; there(scene); const { san, min } = g; assert.equal(g.nearby().find(o => o.id === 'examine').cost, 'dark');
    if (g.searching) { g.examine(scene); assert.ok(!g.searching && !g.known.shoe); }
    g.examine(scene); assert.ok(g.known.shoe && said.includes(g.X('dark_look')) && g.san < san && g.min > min && g.plan().stage === 'sniff_scene');
    g.sniff('ground'); assert.ok(g.known.smell);
    if (other) { const before = JSON.stringify(g.known); there(other); g.examine(other); assert.ok(said.includes(g.X('dark_nothing')) && JSON.stringify(g.known) === before); }
    for (let i = 0; i < 400 && !g.over; i++) { g.san = g.hp = 100; g.advance(1); } assert.equal(ui.ended.why, 'blackout'); assert.ok(!ui.ended.win);
}
assert.deepEqual(Clear.CASES, E.CASES.map(c => c.id));
assert.ok(Clear.HERE.every(id => Clear.CASES.includes(id)));
const lead = Localization.lead;
for (const id of Clear.CASES) for (let seed = 1; seed <= 12; seed++) {
    Localization.lead = seed % 4 < 2 ? 'claudio' : 'lu';
    const ui = page(); let g = Stories.create(id, ui); g.start(seed * 7919); g.goLive(null, [0, 1]);
    for (const key of ['title', 'context', 'open', 'open_hint']) ok(g.text(key));
    assert.equal(g.items.filter(i => i.id === 'evidence').length, Clear.HERE.includes(id) ? 0 : 1); assert.ok(g.w.scenario.objects.includes(g.w.object) && g.text('context') === g.w.scenario.context);
    assert.ok(g.guests[E.CAST[id][0]].here && g.company.length > 1 && g.items.some(i => i.kind === 'paper'), 'the square has its own life');
    // The companion is always within two cells, and changes places with whoever walks into her.
    for (let i = 0, dice = E.RNG(seed); i < 60; i++) {
        const { p } = g, [dx, dy] = dice.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), lu = g.ent.lu, met = lu.x === p.x + dx && lu.y === p.y + dy;
        g.move(dx, dy); for (let j = 0; j < 3; j++) g.luStroll();
        assert.ok(g.apart <= 3 && g.apart > 0); if (met) assert.notDeepEqual(g.p, p);
    }
    g = Stories.create(id, ui); g.start(seed * 7919); g.goLive(null, [0, 1]);
    if (seed % 2) { g.guide(); assert.ok(g.guided && g.story.lesson); }
    follow(g);
    assert.ok(!g.over && g.min < Math.min(...Object.values(g.w.blackout)), id + ' ' + seed + ': all is known before the first lamp goes out');
    const { truth } = g, k = truth.killer; assert.deepEqual(g.possible, [k]);
    g = Stories.restore(id, ui, g.save()); assert.deepEqual(g.possible, [k]);
    const wrong = NPCS.find(y => y !== k && !Clear.conflict(truth, k, y)), right = NPCS.find(y => Clear.denies(truth, k, y));
    g.accuse(k); assert.equal(ui.open.options.length, 5);
    if (wrong) { g.prove(k, wrong); assert.ok(!g.over && !g.story.tries); }
    if (seed % 3) { g.prove(k, right); assert.ok(ui.ended.win); }
    else { const [a, b] = NPCS.filter(x => x !== k && Clear.conflict(truth, x, k)); g.prove(a, k); assert.equal(g.story.tries, 1); assert.ok(!g.over); if (b) { g.prove(b, k); assert.equal(ui.ended.why, 'wrong'); } else g.lose('blackout'); }
    assert.equal(ui.ended.face, k); ui.ended.text.forEach(ok); ok(ui.ended.title);
    if (process.env.SHOW && seed === +process.env.SHOW) console.log(ui.ended.title + '\n' + ui.ended.text.join('\n'));
}
Localization.lead = lead;
// Overheard: one of the two says what they have not told yet, and never more than they would answer.
(async () => { for (let seed = 1; seed <= 40; seed++) {
    const g = Stories.create('canal', page()); g.start(seed * 31); g.goLive(null, [0, 1]);
    const [a, b] = E.RNG(seed).shuffle(NPCS), [x, y] = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: g.p.x + x, y: g.p.y + y })).filter(c => E.walkable(c.x, c.y));
    if (!y) continue;
    NPCS.forEach(n => g.ent[n] = { x: g.p.x > 16 ? 0 : 33, y: g.p.y > 13 ? 4 : 22 }); g.ent[a] = x; g.ent[b] = y;
    assert.ok(g.nearbyPair()); await g.listenAmbient();
    const saw = g.truth.saw.filter(n => n === a || n === b); assert.deepEqual([g.known.saw.length, saw.includes(g.known.saw[0])], saw.length ? [1, true] : [0, false]);
    g.unearth(); g.ambientHeard.clear(); await g.listenAmbient(); assert.equal(g.known.where.length, 1); assert.ok([a, b].includes(g.known.where[0]) && g.over === false);
} })().catch(e => { console.error(e); process.exitCode = 1; });
// While the thing is not found the lamps wait, up to a point; every thing has a drawing.
{
    const g = Stories.create('relogio', page()); g.start(5); g.goLive(null, [0, 1]);
    const next = () => Math.min(...Object.values(g.w.blackout)) - g.min, before = next();
    for (let i = 0; i < 20; i++) { g.hp = g.san = g.en = 100; g.advance(1); } assert.ok(Math.abs(next() - before) < 1e-6);
    for (let i = 0; i < 20; i++) { g.hp = g.san = g.en = 100; g.advance(1); } assert.ok(next() < before - 5);
    for (const c of E.CASES) for (const object of c.objects) assert.notEqual(Things.of({ w: { scenario: c, object } }, { id: 'evidence' }), Things.PAPER);
}
// The lamps answer to what is done. A mistake costs its minutes for good; being stuck slows the lamps, and ruling somebody out does not.
{
    const night = () => { const g = Stories.create('relogio', page()); g.start(7919); g.goLive(null, [0, 1]); g.unearth(); return g; };
    const left = g => Math.min(...Object.keys(g.w.blackout).filter(q => !g.dark[q]).map(q => g.w.blackout[q])) - g.min;
    const g = night(), k = g.truth.killer;
    g.learn('shoe'); g.learn('smell'); NPCS.forEach(x => KINDS.forEach(kind => g.learn(kind, x)));
    g.hp = g.san = g.en = 100;
    g.blackout(Object.keys(g.w.blackout).sort((a, b) => g.w.blackout[a] - g.w.blackout[b])[0]);
    for (let i = 0; i < 6; i++) g.advance(1); // stuck: the lamps wait
    let before = left(g); g.advance(2); assert.ok(before - left(g) < 1, 'the lamps wait for whoever is stuck');
    for (const lose of [() => g.rule(k, 'shoe'), () => g.prove(k, NPCS.find(y => y !== k && !Clear.conflict(g.truth, k, y)))]) {
        const min = g.min; before = left(g); lose();
        assert.ok(Math.abs(g.min - min - 5) < 1e-9 && Math.abs(before - left(g) - 5) < 1e-9, 'the minutes of a mistake are lost'); assert.equal(g.possible.length, 5);
    }
    reason(g); assert.deepEqual(g.possible, [k]);
    before = left(g); g.advance(2); assert.ok(Math.abs(before - left(g) - 2) < 1e-9, 'ruling somebody out is getting somewhere');
    assert.deepEqual(Stories.restore('relogio', page(), g.save()).possible, [k]);
}
console.log(`PASS: clear crimes (${language}): 6000 nights close in any order; ${Clear.CASES.length * 12} games followed by hand.`);
