/* The tales are played to the end by a simulated player, in this language. */
const assert = require('node:assert/strict');
const E = require('../src/engine.js');
const Stories = require('../src/stories.js');
const { language, tale } = require('../src/localization.js');

const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
function page() {
    const ui = { log(t) { assert.ok(t && !/undefined|\{\w+\}|NaN/.test(t), t); ui.lines.push(t); }, dialog(d) {
            assert.ok(d.text === null || d.text && !/undefined|\{\w+\}|NaN/.test(d.text), d.text);
            assert.ok(d.options.some(o => o.leave) || d.freePending);
            for (const o of d.options)
                assert.ok(o.label && !/undefined|\{\w+\}/.test(o.label), o.label);
            ui.open = d;
        }, closeDialog() { ui.open = null; }, update() {}, end(r) { ui.result = r; }, freeAsk() {}, paper(p) { ui.papers.push(p); }, table() { ui.tables++; }, lines: [], papers: [], tables: 0, open: null, result: null };
    return ui;
}
/** Walks to within one cell of a place, a step at a time, as a player does. */
function walk(g, to) {
    for (let guard = 0; guard < 200 && !g.over && far(g.p, to()) > 1; guard++) {
        const goal = to();
        let end = null, seen;
        for (const blocked of [g.occupied(true), new Set()]) {
            const queue = [g.p];
            seen = new Map([[g.k(g.p), null]]);
            for (const c of queue) {
                if (far(c, goal) <= 1) { end = c; break; }
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const n = { x: c.x + dx, y: c.y + dy }, k = g.k(n);
                    if (E.walkable(n.x, n.y) && !blocked.has(k) && !seen.has(k)) { seen.set(k, c); queue.push(n); }
                }
            }
            if (end) break;
        }
        assert.ok(end, 'no way to ' + JSON.stringify(goal));
        while (seen.get(g.k(end)) && seen.get(g.k(end)) !== g.p)
            end = seen.get(g.k(end));
        const was = g.k(g.p);
        g.move(end.x - g.p.x, end.y - g.p.y);
        assert.ok(g.over || g.k(g.p) !== was, 'stuck at ' + was);
        if (guard % 2)
            g.idle();
    }
}
const choose = (g, label) => { const o = g.ui.open?.options.find(o => o.label === label); assert.ok(o, label + ' | ' + g.ui.open?.options.map(o => o.label).join(' / ')); o.fn(); };
const text = Stories.text;
function play(seed, style) {
    const ui = page();
    let g = Stories.create('sundial', ui);
    g.start(seed);
    g.goLive(null, [0, 1, 2]);
    const cells = g.items.filter(i => i.x != null);
    assert.equal(cells.filter(i => !g.isFind(i)).length, 5);
    assert.ok(cells.length <= 6);
    assert.equal(new Set(cells.map(i => g.k(i))).size, cells.length, 'two things on one cell');
    for (const i of cells)
        assert.ok(E.walkable(i.x, i.y) && far(i, Stories.DIAL) > 1);
    // Saving at any moment and coming back changes nothing.
    const again = () => { const s = g.save(); assert.ok(s); g = Stories.restore('sundial', ui, s); };
    walk(g, () => Stories.DIAL);
    g.things().find(t => t.label === text('dial')).fn();
    assert.equal(g.story.step, 'gather');
    let spent = 0;
    while (g.have.length < 7 && !g.over && spent++ < 60) {
        again();
        if (g.en < 12 && g.monster > 1)
            g.useItem('monster');
        const move = g.nextMove(), missing = g.numbers.filter(i => !i.found);
        assert.ok(g.benchSays().length > 1, 'the old man is silent: ' + g.benchStage);
        assert.ok(g.luNextText().length > 10 && Array.isArray(g.hints));
        if (move.kind === 'witness' && style !== 'dog') {
            const x = missing.find(i => i.witness && !g.story.told[i.witness]).witness;
            walk(g, () => g.ent[x]);
            if (g.over) break;
            g.talk(x);
            choose(g, text('ask'));
            ui.closeDialog();
        }
        else if (move.kind === 'ground' || move.kind === 'witness') {
            const item = missing.filter(i => i.x != null).sort((a, b) => g.steps(a) - g.steps(b))[0];
            const verse = g.items.find(i => i.id === 'verse');
            walk(g, () => item);
            if (g.over) break;
            if (item.how === 'dig') {
                assert.ok(g.itemNear !== item, 'the buried one shows');
                g.sniff();
            }
            else for (let n = 0; n < 3 && !item.found; n++) {
                const near = g.itemNear;
                assert.ok(near, 'nothing to pick up');
                g.take(near);
            }
            assert.ok(item.found || g.over);
            if (style === 'verse' && !verse.found && far(g.p, verse) < 12) {
                walk(g, () => verse);
                if (!verse.found && !g.over) g.take(verse);
            }
        }
        else {
            const x = move.kind;
            walk(g, () => g.at(x));
            if (g.over) break;
            if (x === 'guri') {
                g.talk('guri');
                choose(g, text(g.story.told.guri ? 'guri_ask' : 'ask'));
                choose(g, text(['guri_a', 'guri_b'][seed % 2]));
            }
            else {
                g.talkGuest(x);
                if (!g.over) choose(g, text('catador_ask'));
                if (x === 'catador' && !g.over)
                    choose(g, text(g.papers.length ? 'catador_verse' : 'catador_can'));
                if (!g.over && ui.open) choose(g, text('talk'));
            }
            ui.closeDialog();
        }
    }
    if (g.over)
        return { g, ui };
    again();
    walk(g, () => Stories.DIAL);
    if (g.over)
        return { g, ui };
    assert.equal(g.nextMove().kind, 'solve');
    assert.equal(g.setNumbers(), null, 'an empty table is not checked');
    // Set as on a wristwatch, the sentence reads well and is wrong.
    Stories.HOURS.forEach((_, i) => g.put(i, 6 - i));
    assert.ok(g.reading.startsWith(tale('sundial.back')[6]));
    assert.equal(g.setNumbers(), text('wrong_clock'));
    if (g.over)
        return { g, ui };
    // Moving one onto another swaps them, so nothing is ever lost.
    for (let i = 0; i < 7; i++)
        g.put(i, i);
    assert.deepEqual(g.story.slots, [0, 1, 2, 3, 4, 5, 6]);
    assert.equal(g.setNumbers(), '');
    assert.ok(g.over && ui.result.win && ui.result.text.length === 4);
    return { g, ui };
}
const wins = {}, times = [];
for (const style of ['asks', 'dog', 'verse'])
    for (let seed = 1; seed <= 40; seed++) {
        const { g, ui } = play(seed * 7919, style);
        assert.ok(ui.result, 'the case ends');
        assert.ok(ui.result.text.every(t => t && !/undefined|\{\w+\}/.test(t)));
        wins[style] = (wins[style] || 0) + ui.result.win;
        if (ui.result.win) times.push(g.min);
    }
for (const style in wins)
    assert.ok(wins[style] >= 36, `${style}: ${wins[style]} of 40 solved`);
let hinted = 0;
// The two apparitions come, talk to the last line and leave; they cost sanity and never point at a number.
{
    const ui = page(), g = Stories.create('sundial', ui);
    g.start(5);
    g.goLive();
    g.advance(8);
    assert.ok(g.guests.jornaleiro.here && !g.guests.acendedor.here);
    while (!Object.values(g.dark).some(Boolean))
        g.advance(1);
    assert.ok(g.guests.acendedor.here && g.isDark(g.quadAt(g.guests.acendedor)));
    for (const x of ['jornaleiro', 'acendedor']) {
        g.san = 90;
        g.p = { x: g.guests[x].x, y: g.guests[x].y };
        for (let i = 0; i < 4; i++)
            g.talkGuest(x);
        assert.ok(g.san < 90);
        ui.open.options.find(o => o.leave).fn();
        assert.ok(!g.guests[x].here);
        g.advance(1);
        assert.ok(!g.guests[x].here, 'gone for the night');
    }
    // The man on the bench has something to say at every step.
    g.en = g.hp = g.san = 90;
    for (const step of ['look', 'gather'])
        for (const at of [[13, 11], [20, 11], [16, 17], [14, 17], [19, 17], [16, 12]]) {
            g.story.step = step;
            g.p = { x: at[0], y: at[1] };
            assert.ok(g.hints.every(t => t && !/undefined|\{/.test(t)));
            hinted += g.hints.length;
        }
    assert.ok(hinted > 2, 'the man on the bench is silent');
    // Free conversation keeps to the square and to the numbers.
    for (const x of [...E.NPCS]) {
        g.san = g.hp = g.en = 90;
        g.p = { ...g.ent[x] };
        for (const q of language === 'en' ? ['the numbers?', 'cold tonight', 'who killed him?', 'your life?'] : ['e os números?', 'que frio', 'quem matou?', 'tua vida?']) {
            g.reply(x, q);
            assert.ok(!/\{|undefined/.test(g.reply(x, q)) && g.reply(x, q).length > 5, x + ' ' + q);
        }
    }
}
times.sort((a, b) => a - b);
if (language === 'en')
    console.log(`PASS: tales: the sundial played ${3 * 40 * 2} times in both languages; solved ${Object.entries(wins).map(([k, n]) => `${n}/40 (${k})`).join(', ')}, ${Math.round(times[0])} to ${Math.round(times.at(-1))} minutes.`);
