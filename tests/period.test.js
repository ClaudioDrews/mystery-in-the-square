/* The bench of Simões Lopes Neto: a passage in the cases he has something to say about, and the nights of 1912 and 1913, which are only
 * solved with him. Played to the end by a simulated player, in this language. Run by tests/run.js. */
const assert = require('node:assert/strict');
const E = require('../src/engine.js');
const { Game, STATUE, nm } = require('../src/game.js');
const Stories = require('../src/stories.js');
const { language, tale, simoes, t } = require('../src/localization.js');
const pt = require('../locales/pt-BR.json').simoes;

const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), ok = t => assert.ok(t && !/undefined|\{\w+\}|NaN/.test(t), t);
const page = () => { const ui = { reads: new Set(), log: ok, update() {}, closeDialog() { ui.open = null; }, dialog(d) { ok(d.text); d.options.forEach(o => ok(o.label)); ui.open = d; }, end(r) { ui.result = r; }, read(id) { assert.ok(simoes.passages[id], id); ui.reads.add(id); }, found() {}, freeAsk() {}, paper() {} }; return ui; };
/** Walks to within one cell of a place, a step at a time. */
function walk(g, to) {
    // Somebody who shuts the only way changes places with the player; anybody else is walked around.
    for (let guard = 0; guard < 200 && !g.over && far(g.p, to()) > 1; guard++) {
        let end = null, seen;
        for (const way of [() => g.occupied(true), () => new Set([...g.occupied(true)].filter(k => !g.shutsTheWay(...k.split(',').map(Number))))]) {
            const blocked = way(); // the second only when the first has no way through
            const queue = [g.p];
            seen = new Map([[g.k(g.p), null]]);
            for (const c of queue) {
                if (far(c, to()) <= 1) { end = c; break; }
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const n = { x: c.x + dx, y: c.y + dy }, k = g.k(n);
                    if (E.walkable(n.x, n.y) && !blocked.has(k) && !seen.has(k)) { seen.set(k, c); queue.push(n); }
                }
            }
            if (end) break;
        }
        assert.ok(end, 'no way');
        while (seen.get(g.k(end)) && seen.get(g.k(end)) !== g.p) end = seen.get(g.k(end));
        g.move(end.x - g.p.x, end.y - g.p.y);
        if (guard % 2) g.idle();
    }
}
const choose = (g, label) => { const o = g.ui.open?.options.find(o => o.label === label); assert.ok(o, label + ' | ' + g.ui.open?.options.map(o => o.label).join(' / ')); o.fn(); };

// The same passages in both languages; a translation keeps the original beside it.
for (const [id, p] of Object.entries(simoes.passages)) {
    assert.ok(p.work && p.text && /\((1912|1913)\)$/.test(p.book), id);
    if (language === 'en') assert.equal(p.original, pt.passages[id].text);
}
assert.ok(E.walkable(STATUE.x, STATUE.y));
// He speaks only of the case at hand, once: every crime has its passage, and so have some of the tales.
const own = Object.values(simoes.cases).map(c => c.passage), sit = g => g.things().find(t => t.label === tale('statue.sit'));
assert.equal(new Set(own).size, own.length, 'each case has a passage of its own');
for (const c of E.CASES) assert.ok(simoes.cases[c.id], c.id);
const nights = Object.values(Stories.PERIOD).flatMap(c => [c.start, c.finish, ...c.clues.map(x => x.passage)]);
assert.deepEqual([...new Set([...own, ...nights])].sort(), Object.keys(simoes.passages).sort(), 'every passage is heard somewhere');
const all = [...E.CASES, Stories.STROLL, ...Stories.STORIES].map(c => c.id).filter(id => !Stories.PERIOD[id] && id !== 'namorados'); // on Valentine's night he reads from the books of others: see valentine.test.js
for (const id of Object.keys(simoes.cases)) assert.ok(all.includes(id), id);
for (const id of all) {
    const ui = page(), crime = E.CASES.some(c => c.id === id), g = crime ? new Game(ui) : Stories.create(id, ui), said = simoes.cases[id];
    if (crime) g.start(500, 'mvp', null, id); else g.start(500);
    assert.ok(!g.things().length || !g.statueNear, 'only in the live game');
    g.goLive(null, []);
    if (crime) walk(g, () => STATUE); else g.p = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]].map(([x, y]) => ({ x: STATUE.x + x, y: STATUE.y + y })).find(c => E.walkable(c.x, c.y));
    assert.ok(g.statueNear, id);
    if (!said) {
        assert.ok(!sit(g), id + ': he has nothing to say');
        ui.open = null; g.menuStatue(); assert.equal(ui.open, null);
        continue;
    }
    sit(g).fn();
    g.san = 50;
    choose(g, tale('statue.listen'));
    assert.ok(ui.open.text.includes(simoes.passages[said.passage].text) && ui.open.text.includes(said.says), id);
    assert.ok(g.san > 50 && g.san <= 58);
    // Sitting down again repeats it, and neither gives nor offers anything else.
    const { san, min } = g;
    sit(g).fn();
    assert.ok(ui.open.text.includes(said.says) && ui.open.options.length === 1);
    assert.deepEqual([g.san, g.min, [...ui.reads]], [san, min, [said.passage]]);
    g.ent.lu.here = false;
    g.menuStatue();
    assert.ok(!ui.open.text.includes(said.says), 'somebody who is not there says nothing');
}

// The companion steps over the things on the ground, but never stops on one to talk.
for (const id of Object.keys(Stories.PERIOD)) for (let seed = 1; seed <= 20; seed++) {
    const g = Stories.create(id, page());
    g.start(seed * 7919);
    g.goLive(null, [0, 1, 2]);
    for (let i = 0; i < 300; i++) {
        g.idle();
        assert.ok(!g.lu.with || !g.items.some(o => g.inSight(o) && g.k(o) === g.k(g.ent.lu)), `${id} ${seed}: she stops on a thing`);
    }
}

let won = 0, played = 0; const why = {}; const minutes = [], culprits = {};
const chosen = Object.keys(Stories.PERIOD).filter(id => !process.env.ONLY || id === process.env.ONLY);
assert.ok(chosen.length);
for (const id of chosen) for (let seed = 1; seed <= 24; seed++) for (const sure of [true, false]) {
    const ui = page(), c = Stories.PERIOD[id];
    let g = Stories.create(id, ui);
    g.start(seed * 7919);
    g.goLive(null, [0, 1, 2]);
    const again = () => { const s = g.save(); assert.ok(s); g = Stories.restore(id, ui, s); }, P = (k, v) => g.P(k, v);
    ok(g.text('context')); ok(g.text('open')); ok(g.text('open_hint'));
    assert.ok(g.cast.every(x => !g.guests[x].here) && nm(g.cast[0]) === c.people[g.cast[0]].name);
    walk(g, () => STATUE);
    g.things().find(t => t.label === tale('statue.sit')).fn();
    // The companion strolls, and may be stepping over a thing at this moment.
    const { lu, ...regulars } = g.ent, placed = [...g.items, ...Object.values(regulars), ...g.cast.map(x => g.guests[x])].map(o => g.k(o));
    assert.equal(new Set(placed).size, g.items.length + 5 + 4, 'two things on one cell');
    assert.ok(g.cast.every(x => g.k(g.guests[x]) !== g.k(lu)), 'somebody arrives where the companion is');
    assert.ok(g.cast.every(x => g.guests[x].here) && ui.open.text.includes(c.open));
    assert.ok(!ui.open.options.some(o => o.label === P('accuse')));
    again();
    for (let i = 0; g.have.length < 3 && !g.over && i < 12; i++) {
        const left = g.hunted.filter(x => !x.found).sort((a, b) => g.steps(a) - g.steps(b))[0];
        if (seed % 2 && !g.story.told[left.witness]) { walk(g, () => g.ent[left.witness]); if (g.over) break; g.talk(left.witness); choose(g, t('field.witness_' + left.witness)); ui.closeDialog(); }
        walk(g, () => left);
        if (g.over) break;
        if (left.how === 'dig') g.sniff(); else g.take(left);
        assert.ok(g.benchSays().length > 1, 'the old man is silent: ' + g.benchStage); ok(g.luNextText()); ok(g.goal);
    }
    // Without the statue there is nothing to ask.
    if (!g.over) { const x = g.cast[0]; g.p = { ...g.guests[x] }; g.talkGuest(x); assert.ok(!c.clues.some(q => ui.open.options.some(o => o.label === q.ask)) && !g.cast.some(y => { g.p = { ...g.guests[y] }; g.talkGuest(y); return ui.open.options.some(o => o.label === P('accuse_face')); })); ui.closeDialog(); }
    walk(g, () => STATUE);
    for (const i of g.over ? [] : [0, 1, 2]) { g.menuStatue(); choose(g, P('show', { name: c.clues[i].name })); if (g.over) break; assert.ok(ui.open.text.includes(c.clues[i].reading)); }
    // Nobody is accused before the three clues are read, and the companion warns that some lie.
    if (!g.over) assert.deepEqual(['lu_lies', 'lu_truth'].filter(k => ui.open.text.includes(P(k))), { boitata: ['lu_lies'], onca: ['lu_truth'] }[id] || []);
    if (!g.over) again();
    for (const x of g.cast) {
        if (g.over) break;
        walk(g, () => g.guests[x]);
        if (g.over) break;
        g.talkGuest(x);
        for (const q of c.clues) if (!g.over) choose(g, q.ask);
        if (!g.over) { choose(g, P('about')); }
        if (!g.over) { choose(g, P('who')); ui.closeDialog(); }
    }
    played++;
    if (g.over) { why[ui.result.why] = (why[ui.result.why] || 0) + 1; ok(ui.result.title); ui.result.text.forEach(ok); continue; }
    // From the answers alone exactly one person fits, and with any clue missing more than one does.
    const said = x => [0, 1, 2].map(i => c.people[x].a[i].indexOf(g.story.answers[x][i]) === 0);
    const fit = g.cast.filter(x => said(x).every(Boolean));
    assert.equal(fit.length, 1);
    for (const skip of [0, 1, 2]) assert.ok(g.cast.filter(x => said(x).every((v, i) => v || i === skip)).length === 2);
    g.diary().forEach(s => { ok(s.title); s.lines.forEach(l => ok(l[1])); });
    if (g.toFace) {
        // The statue takes no name; each of the four can be accused to their face, and the culprit turns into the snake.
        walk(g, () => STATUE);
        if (g.over) continue;
        g.menuStatue(); assert.ok(!ui.open.options.some(o => o.label === P('accuse'))); ui.closeDialog();
        assert.ok(g.benchSays().length > 1, 'the old man is silent: ' + g.benchStage); ok(g.goal); ok(g.nextLead()); ok(g.luNextText());
        const wrong = sure ? [] : g.cast.filter(x => x !== fit[0]).slice(0, seed % 3 === 0 ? 2 : 1);
        for (const x of [...wrong, fit[0]]) {
            walk(g, () => g.guests[x]);
            if (g.over) break;
            g.talkGuest(x);
            if (x === fit[0]) break;
            g.san = 90; choose(g, P('accuse_face'));
            if (g.over) break;
            assert.equal(g.san, 65);
            assert.ok(ui.open.text === P('wrong_face', { who: nm(x) }) && !ui.open.options.some(o => o.label === P('accuse_face')), 'nobody is accused twice');
        }
        if (g.over) { assert.ok(!ui.result.win && !ui.result.vision); ui.result.text.forEach(ok); if (wrong.length === 2 && ui.result.why === 'wrong') assert.equal(g.story.tries, 2); continue; }
        assert.equal(g.omen.who, '');
        choose(g, P('accuse_face'));
        assert.ok(g.over && ui.result.win && ui.result.vision === 'snake' && ui.result.face === fit[0]);
        assert.ok(g.omen.kind === 'snake' && g.omen.who === fit[0] && !g.guests[fit[0]].here);
        ok(ui.result.title); ui.result.text.forEach(ok);
        won++; minutes.push(g.min); (culprits[id] ||= new Set()).add(fit[0]);
        continue;
    }
    walk(g, () => STATUE);
    if (g.over) continue;
    if (!sure) {
        const wrong = g.cast.filter(x => x !== fit[0]);
        g.san = 90; g.menuStatue(); choose(g, P('accuse')); choose(g, `${nm(wrong[0])} · ${g.roleOf(wrong[0])}`);
        if (g.over) continue;
        assert.equal(g.san, 65);
        choose(g, P('accuse')); assert.equal(ui.open.options.length, 4);
        if (seed % 3 === 0) { choose(g, `${nm(wrong[1])} · ${g.roleOf(wrong[1])}`); assert.ok(g.over && !ui.result.win); ui.result.text.forEach(ok); continue; }
        ui.closeDialog();
    }
    g.menuStatue(); choose(g, P('accuse')); choose(g, `${nm(fit[0])} · ${g.roleOf(fit[0])}`);
    assert.ok(g.over && ui.result.win && ui.result.story === id && ui.result.face === fit[0]);
    ok(ui.result.title); ui.result.text.forEach(ok);
    assert.ok(ui.reads.size >= 5);
    won++; minutes.push(g.min); (culprits[id] ||= new Set()).add(fit[0]);
}
for (const id of chosen) assert.equal(culprits[id].size, 4, id + ': anyone may have done it');
// In another case the figures have their usual names back.
{ const g = new Game(page()); g.start(3, 'mvp', null, 'enterro'); g.goLive(); assert.equal(nm('gauderio'), tale('name.gauderio')); }
minutes.sort((a, b) => a - b);
console.log(`PASS: Simões Lopes Neto (${language}): ${Object.keys(simoes.passages).length} passages, each in its case; ${chosen.join(' and ')} solved in ${won} of ${played} games, ${Math.round(minutes[0])} to ${Math.round(minutes.at(-1))} minutes.`);
if (process.env.WHY) console.log(why);
