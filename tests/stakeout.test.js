/* The crime with a stakeout (src/stakeout.js): the reel, the wait, whoever comes and what it is worth. */
const assert = require('node:assert/strict');
const E = require('../src/engine.js'), { GUESTS } = require('../src/game.js'), Clear = require('../src/clear.js'), Stories = require('../src/stories.js');
const { ID, stone, covered } = require('../src/stakeout.js'), Things = require('../src/things.js');
const { story, interview, tale, language } = require('../src/localization.js');
const page = () => { const p = { logs: [], last: null, end(r) { p.over = r; } }; return Object.assign(p, { log(t) { good(t); p.logs.push(t); }, update() {}, closeDialog() { p.last = null; }, dialog(d) { p.last = d; good(d.text); d.options.forEach(o => good(o.label)); }, paper() {} }); };
function good(t) { assert.ok(t && !/undefined|\{\w+\}|NaN|\[object/.test(t), t); }
const T = (key, values = {}) => tale('stakeout.' + key).replace(/\{(\w+)\}/g, (_, k) => values[k]);
const to = (g, at) => { g.p = { x: at.x, y: at.y }; };

// The case is whole and in the draw.
const c = E.CASES.find(c => c.id === ID), s = story(ID);
assert.ok(Array.from({ length: 1500 }, () => E.drawCase([], Stories.STORIES).caseId).includes(ID));
assert.deepEqual([c.objects.length, new Set(c.secrets).size, s.motives.length, c.lu.length, s.guest.length, Object.keys(s.says).sort().join()], [3, 5, 5, 3, 2, [...E.NPCS].sort().join()]);
assert.ok(c.context.includes(c.victim) && s.paper.text && interview(ID).answer && E.CAST[ID].slice(0, 2).every(x => GUESTS[x]));
for (const t of c.secrets) assert.ok(!/^[A-Z]|[.!?]$/.test(t), t);
assert.equal(new Set([...Things.CASES[ID], Things.of(null, { id: 'reel' })]).size, 5, 'nothing drawn twice');

const cells = [...Array(E.W * 19).keys()].map(i => ({ x: i % E.W, y: 4 + Math.floor(i / E.W) })).filter(p => E.walkable(p.x, p.y));
let moved = 0;
// Things are not laid one on the other.
const bare = (g, p) => !g.items.some(i => !i.found && i.x === p.x && i.y === p.y);
/** A night with the reel left at its place and the player in hiding. */
function watching(seed) {
    const ui = page(), g = Stories.create(ID, ui);
    const w = g.start(seed);
    assert.ok(w.scenario.id === ID);
    g.goLive(null, [0, 1]);
    good(g.text('open')); assert.ok(g.text('open').includes(g.X('rule_reel')), 'the rule of this crime is told');
    g.learn('shoe'); g.learn('smell');
    assert.ok(E.walkable(g.bait.x, g.bait.y) && g.bait.node !== w.S);
    good(g.nextLead());
    to(g, g.bait);
    assert.equal(g.nearby()[0].id, 'pick', 'the reel, before anybody around');
    g.act();
    if (g.reel.step === 'hidden') g.take(g.bait); // a paper lay closer to the hand
    assert.equal(g.reel.step, 'held');
    // Where nothing hides him the game says so, and the reel goes elsewhere.
    if (!g.hideout(g.p)) {
        g.act(T('leave'));
        assert.ok(ui.logs.includes(T('left_open')) && g.nextLead().startsWith(T('lead_back')));
        g.take(g.bait);
        const D = E.bfs(g.p.x, g.p.y);
        to(g, cells.filter(p => bare(g, p) && g.hideout(p)).sort((a, b) => D[a.y][a.x] - D[b.y][b.x])[0]);
        moved++;
    }
    g.act(T('leave'));
    assert.deepEqual([g.reel.step, g.inSight(g.bait)], ['out', true]);
    const spot = g.hideout(g.reel.at);
    assert.ok(spot, 'a place to hide');
    return { ui, g, w, spot };
}
const wait = (g, spot) => { to(g, spot); g.act(T('stake')); for (let i = 0; i < 150 && g.staking; i++) g.idle(); };

const tally = { came: 0, killer: 0, denied: 0, agreed: 0 };
for (let seed = 0; seed < 60; seed++) {
    let { ui, g, w, spot } = watching(seed);
    // In the middle of the wait the game can be closed and opened again.
    to(g, spot);
    const [now, next] = g.nearby().map(o => o.id);
    assert.ok(now === T('stake') || now === 'pick' && next === T('stake') && g.itemNear !== g.bait, 'the wait is the first thing at hand, and the reel is not taken back by mistake');
    g.act(T('stake'));
    assert.ok(g.staking);
    for (let i = 0; i < 4; i++) g.idle();
    g = Stories.restore(ID, ui, g.save());
    assert.ok(g.staking);
    for (let i = 0; i < 150 && g.staking; i++) g.idle();
    if (g.reel.step !== 'his') continue; // the lamps went out over the reel
    const x = g.reel.holder, deal = g.reel.caught[x];
    tally.came++;
    tally.killer += x === w.A;
    good(g.nextLead());
    assert.deepEqual(g.lookout, g.reel.at, 'the picture stays on the catch');
    assert.ok(g.bait.found && !g.inSight(g.bait) && deal.other !== x);
    assert.ok(g.traces().length > 3 && !ui.over); g.traces().forEach(good);
    // Why, who told them, whether that is so, and back.
    to(g, [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => ({ x: g.ent[x].x + a, y: g.ent[x].y + b })).find(c => E.walkable(c.x, c.y)));
    assert.equal(g.nearby().find(o => o.id !== 'pick').id, x, 'whoever has the reel comes first, after what lies there');
    const say = (who, label) => { g.san = g.hp = g.en = 100; g.menuNPC(who); const o = ui.last.options.find(o => o.label === label); assert.ok(o, label); o.fn(); return ui.last.text; };
    const the = n => require('../src/localization.js').t('game.the_' + n);
    say(x, T('ask'));
    assert.ok(g.reel.step === 'held' && !g.lookout);
    good(g.nextLead());
    say(deal.other, T('check', { who: the(x) }));
    assert.equal(deal.answer, deal.honest ? 'yes' : 'no');
    // Only the killer lies about the reel: two who agree are out of it, and when they do not one of them did it.
    const k = g.truth.killer, id = 'reel:' + x;
    assert.equal(deal.honest, x !== k && deal.other !== k);
    for (const n of [x, deal.other]) { const fact = g.reasons(n).find(r => r.id === id); good(fact.text); }
    if (deal.honest) {
        tally.agreed++;
        for (const n of [x, deal.other]) { const said = g.rule(n, id); assert.ok(said.ok && g.out[n]); good(said.text); good(g.reason(n)); }
    }
    else {
        tally.denied++;
        assert.ok(g.clashed.length === 1 && g.conflicts(x, deal.other)); good(g.clashed[0]); assert.ok(g.benchSays().length > 1, 'the old man is silent: ' + g.benchStage); good(g.luNextText());
        const said = g.rule(x, id); assert.ok(!said.ok && !g.out[x]); good(said.text);
    }
    g.menuNPC(x);
    assert.ok(!ui.last.options.some(o => o.label === T('ask')), 'each is said once');
    // The reel can be left again, and somebody else comes.
    if (!g.over && g.litCount() > 2) {
        ui.closeDialog();
        const free = cells.find(p => bare(g, p) && !g.isDark(g.quadAt(p)) && g.hideout(p));
        to(g, free);
        g.act(T('leave'));
        const again = g.hideout(g.reel.at);
        if (again) { wait(g, again); assert.ok(g.reel.holder !== x); }
    }
}
assert.ok(tally.came > 50 && tally.killer > 8 && tally.killer < tally.came / 2, 'mostly somebody else: ' + JSON.stringify(tally));
assert.ok(tally.denied > 10 && tally.agreed > 10, JSON.stringify(tally));

// In plain sight nobody comes, however long; too near or without cover is no hiding place, nor is a lit cigarette.
{
    const { ui, g, spot } = watching(3);
    const open = cells.find(p => Math.max(Math.abs(p.x - g.reel.at.x), Math.abs(p.y - g.reel.at.y)) <= 6 && g.flaw(g.reel.at, p) === 'open');
    to(g, open);
    g.act(T('stake'));
    assert.ok(!g.staking && ui.logs.at(-1) === T('flaw_open'));
    for (let i = 0; i < 40; i++) g.advance(.2);
    assert.deepEqual([g.reel.step, g.reel.who], ['out', null]);
    to(g, g.reel.at);
    assert.equal(g.flaw(g.reel.at), 'near');
    to(g, spot);
    g.emberUntil = g.min + 5;
    assert.equal(g.flaw(g.reel.at), 'ember');
    g.emberUntil = -1;
    // Moving ends the wait.
    g.act(T('stake'));
    assert.ok(g.staking);
    g.move(...[[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => E.walkable(g.p.x + dx, g.p.y + dy) && !g.occupied(true).has((g.p.x + dx) + ',' + (g.p.y + dy))));
    g.idle();
    assert.equal(g.staking, null);
}
// Left alone, it goes, and only its scent is left; the dog knows it on whoever took it.
let scents = 0;
for (let seed = 0; seed < 12; seed++) {
    const { ui, g, w } = watching(seed), at = g.reel.at;
    const D = E.bfs(at.x, at.y);
    to(g, [...cells].sort((a, b) => D[b.y][b.x] - D[a.y][a.x])[0]);
    for (let i = 0; i < 100 && g.reel.step === 'out' && !g.over; i++) g.advance(.2);
    assert.equal(g.reel.step, 'gone');
    assert.deepEqual(g.reel.caught, {});
    to(g, at);
    g.advance(.1);
    assert.equal(ui.logs.at(-1), T('gone'));
    good(g.nextLead());
    g.en = 100;
    g.sniff();
    assert.equal(g.reel.scent, g.truth.smells[g.reel.holder]);
    for (const x of E.NPCS.filter(n => g.truth.smells[n] === g.reel.scent).sort(a => a === g.reel.holder ? 1 : -1)) {
        g.learn('smelt', x);
        g.menuNPC(x);
        ui.last.options.find(o => o.label === T('ask_scent', { smell: g.reel.scent })).fn();
        assert.equal(g.reel.step, x === g.reel.holder ? 'his' : 'gone');
        scents++;
    }
}
assert.ok(scents > 12, 'more than one person may smell of it');
// The endings: the show, the show without her, the blank wall, and the reel nobody found.
for (let seed = 0, left = new Set(['tereza', 'other']); left.size; seed++) {
    const { ui, g, w } = watching(seed);
    const kind = w.A === 'tereza' ? 'tereza' : 'other';
    if (!left.delete(kind)) continue;
    const k = g.truth.killer; assert.equal(k, w.A);
    E.NPCS.forEach(x => { g.learn('where', x); g.learn('with', x); });
    g.prove(k, E.NPCS.find(y => Clear.denies(g.truth, k, y)));
    assert.ok(ui.over.win && ui.over.text.includes(T(kind === 'tereza' ? 'end_show_alone' : 'end_show_tereza')) && ui.over.text.at(-1) === g.explain());
    assert.equal(ui.over.vision, 'film'); ui.over.text.forEach(good);
    assert.deepEqual([...g.screening.crowd].sort(), [...E.NPCS.filter(x => x !== k), 'lu', 'me'].sort(), 'whoever did it does not see the film');
}
// The two stories of the reel are a proof as well.
for (let seed = 0, done = 0; done < 3; seed++) {
    const { ui, g } = watching(seed), k = g.truth.killer, other = E.NPCS.find(x => x !== k && !Clear.conflict(g.truth, k, x));
    if (!other) continue;
    E.NPCS.forEach(x => { g.learn('where', x); g.learn('with', x); });
    g.reel.caught[k] = { other, honest: false, told: true, answer: 'no' };
    g.prove(k, other); assert.ok(ui.over.win); ui.over.text.forEach(good); done++;
}
for (const [step, key, win] of [['gone', 'end_blank', true], ['hidden', 'end_unfound', true], ['held', 'end_lost', false], ['gone', 'end_lost_gone', false]]) {
    const { ui, g, w } = watching(7);
    g.reel.step = step;
    g.reel.holder = E.NPCS.find(n => n !== w.A);
    win ? g.win('named') : g.lose('blackout');
    assert.ok(ui.over.text.includes(T(key)));
    assert.equal(ui.over.vision, key === 'end_blank' ? 'blank' : undefined);
    assert.equal(g.screening?.kind, ui.over.vision);
}
// The other crimes know nothing of it.
{ const g = Stories.create('canal', page()); g.start(1); g.goLive(null, [0, 1]); assert.ok(!g.reel && !g.extras('bento').length); }
assert.ok(moved > 0);
assert.ok(stone(17, 5) && !stone(27, 9), 'a monument hides, the pond does not');
assert.ok(covered({ x: 17, y: 6 }, { x: 14, y: 4 }) && !covered({ x: 17, y: 4 }, { x: 14, y: 4 }), 'only from the side of whoever comes');
console.log(`PASS ${language}: stakeout, ${tally.came} catches, ${tally.killer} of them the killer; ${tally.agreed} stories agree, ${tally.denied} do not`);
