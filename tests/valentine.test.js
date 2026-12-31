/* Valentine's night, in this language: played to the end by people who read the ghost's gestures well, now and then or
 * never, with and without the gifts. Run by tests/run.js, once for each friend (LEAD=lu); WHY=1 prints how the nights went. */
const assert = require('node:assert/strict');
const Localization = require('../src/localization.js');
Localization.lead = process.env.LEAD;
const E = require('../src/engine.js');
const { nm, STATUE } = require('../src/game.js');
const Stories = require('../src/stories.js');
const V = require('../src/valentine.js');
const { language, tale, lead } = Localization;
globalThis.window = { location: { protocol: 'http:' } };
const { PracaWorld: { route } } = (require('../src/godot-square.js'), window);
delete globalThis.window;
const { NPCS } = E, ID = 'namorados', { DEEDS, WIN, LINE, ACTS, BOTTLES, LADY, GENT } = V, DEAR = lead === 'lu' ? GENT : LADY, OTHER = lead === 'lu' ? LADY : GENT;

const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), ok = t => assert.ok(t && !/undefined|\{\w+\}|NaN|null/.test(t), t);
const page = () => {
    const ui = { logs: [], log(t) { ok(t); ui.logs.push(t); }, update() {}, closeDialog() { ui.open = null; }, dialog(d) { ok(d.text); d.options.forEach(o => ok(o.label)); ui.open = d; },
        end(r) { ui.result = r; ok(r.title); r.text.forEach(ok); }, paper() {}, busy() {}, music() {}, freeAsk() {}, arrow: () => ' >', talking: () => ui.open?.who };
    return ui;
};
const begin = (seed, ui = page()) => { const g = Stories.create(ID, ui); g.start(seed); g.goLive(null, []); return g; };
const c = begin(1).c; // the texts of whoever plays
const pick = (g, label) => { const o = g.ui.open?.options.find(o => o.label === label); assert.ok(o, label + ' | ' + g.ui.open?.options.map(o => o.label).join(' / ')); o.fn(); };
/** Walks up to somebody or something as the page does, past whoever stands in between, changing places on narrow ground. */
function to(g, at) {
    for (let guard = 0; guard < 250 && !g.over && far(g.p, at()) > 1; guard++) {
        const people = g.occupied(true), edges = g.reachableEdges(people), [step] = route(g.p, at().x, at().y, { W: E.W, H: E.H, canEnter: E.walkable, taken: (x, y) => people.has(x + ',' + y), yields: (x, y) => g.shutsTheWay(x, y, edges) });
        if (step) g.move(...step);
        if (!g.over) g.idle();
    }
    assert.ok(g.over || far(g.p, at()) <= 1, 'never got there');
    return !g.over;
}
/** What holds at every moment of the night. */
function sound(g) {
    const { men, women, fallen, points } = g.story, cells = [...g.crowd, 'lu', LADY, GENT].map(x => g.k(g.at(x)));
    assert.equal(men.length, 6); assert.equal(women.length, 6);
    assert.equal(new Set(cells).size, 14 + 1, 'nobody shares a cell');
    assert.equal(fallen.length, Math.min(12, 2 * (V.FIRST + 4 - g.litCount())));
    assert.ok(g.crowd.every(x => g.visible(x)), 'candles hide nobody');
    if (!g.over) assert.ok(points >= WIN || g.best >= WIN, 'a night that cannot be won is over');
    ok(g.nextLead()); ok(g.progress.text); ok(g.luNextText()); ok(g.luGreeting());
    assert.ok(g.benchSays().length >= 2, g.hint);
}
/** The night is lost: step by step everybody but the two friends leaves, and only the man on the bench is still there. */
function left(g) {
    const all = [LADY, GENT, ...g.crowd]; let steps = 0;
    assert.equal(g.last, 'empty'); assert.notEqual(g.omen.show, 'alone');
    while (g.omen.show !== 'alone') {
        const before = all.map(x => ({ ...g.at(x) }));
        g.aftermath(); assert.ok(++steps <= V.EXIT.beat * V.EXIT.beats + 1);
        const now = all.filter(x => g.visible(x)).map(x => g.k(g.at(x)));
        assert.equal(new Set(now).size, now.length, 'nobody shares a cell');
        all.forEach((x, i) => assert.ok(Math.abs(g.at(x).x - before[i].x) + Math.abs(g.at(x).y - before[i].y) <= 1 && E.walkable(g.at(x).x, g.at(x).y)));
    }
    assert.ok(all.every(x => !g.visible(x)) && g.visible('lu') && steps > 8, 'all of them, and not at once');
}
let hurried = 0;
/** One night. `skill`: how often the gesture is read rightly; `gifts`: whether deeds beyond talk are done; `ask`: looks at the companion first. */
function play(seed, { skill = 1, gifts = true, ask = false, wrong = false, check = false }) {
    let ui = page(), g = begin(seed, ui);
    const dice = E.RNG(seed * 31 + 5);
    const again = () => { ui.closeDialog(); const s = g.save(); assert.ok(s); g = Stories.restore(ID, ui, s); };
    const person = (x, label) => { if (!to(g, () => g.at(x))) return false; NPCS.includes(x) ? g.talk(x) : g.talkGuest(x); pick(g, label); return !g.over; };
    const rest = () => { while (!g.over && g.en < 25 && g.monster) g.useItem('monster'); while (!g.over && g.san < 30 && g.cig) g.useItem('cig'); };
    const find = id => { const i = g.items.find(i => i.clue === id); if (i.found || !to(g, () => i)) return false; if (i.how !== 'dig') g.take(i); else while (!g.over && !i.found) { ui.closeDialog(); g.sniff(); } return !g.over; };
    for (let guard = 0; guard < 120 && !g.over; guard++) {
        rest(); if (g.over) break;
        sound(g);
        if (check && guard % 5 === 0) again();
        if (g.won) { if (to(g, () => g.at(DEAR))) { g.talkGuest(DEAR); pick(g, g.X('do_date')); }
            // The two of them leave; the companion hears of the date, they laugh, and only then is the night over.
            assert.ok(!g.over && g.step === 'after' && g.hint === 'tell'); ok(g.nextLead());
            g.san = 1; g.min = 500; g.advance(1); assert.ok(!g.over, 'nothing goes wrong any more');
            for (let i = 0; i < 40 && [LADY, GENT].some(x => g.at(x).here); i++) { ui.closeDialog(); g.idle(); }
            assert.ok([LADY, GENT].every(x => !g.at(x).here), 'both are gone');
            for (const x of g.story.fallen.slice(0, 3)) ok(g.wordOf(x)); assert.deepEqual(g.omen.sad, g.story.fallen);
            again(); assert.ok(to(g, () => g.ent.lu)); g.talkLu(); pick(g, g.X('tell'));
            assert.ok(!g.over && g.omen.show === 'laugh' && !g.omen.sad.length, 'heads up again'); for (let i = 0; i < 12 && !g.over; i++) g.idle(); assert.ok(ui.result.win);
            break; }
        const { done, promises, lost } = g.story;
        if (gifts && !g.did('perfume') && !lost.includes('perfume')) {
            // Those who are still free tell what she likes; two are enough to be sure.
            const x = g.crowd.filter(x => !g.fallen(x) && !g.story.asked['likes:' + x])[0];
            if (x && !g.story.asked.liked) { if (!person(x, g.X('ask_likes'))) break; assert.ok(c.likes[g.story.right].some(t => ui.open.text.includes(t))); g.story.asked.liked = true; continue; }
            const id = wrong ? BOTTLES.find(b => b !== g.story.right) : g.story.right, before = g.story.points;
            if (!find(id)) break;
            pick(g, g.X('wear')); ui.closeDialog();
            if (g.story.scents.length) assert.equal(g.story.points, before, 'nothing happens away from her');
            if (!to(g, () => g.at(DEAR))) break;
            if (g.story.scents.length) g.idle();
            if (g.over) break;
            assert.equal(g.story.points, wrong ? Math.max(0, before - V.STINK.points) : before + DEEDS.perfume);
            if (wrong) assert.ok(!g.holds(g.story.right) && !g.inSight(g.items.find(i => i.clue === g.story.right)), 'the right one is gone');
            continue;
        }
        if (gifts && !g.did('dog')) { if (!find('dog')) break; pick(g, g.X('wear_dog')); if (!g.did('dog')) { assert.ok(g.story.scents.includes('dog') && g.hint !== 'deed'); if (!to(g, () => g.at(DEAR))) break; ui.closeDialog(); g.idle(); } assert.ok(g.over || g.did('dog')); continue; }
        if (gifts && !g.did('dance') && !g.story.biscuit) { if (!to(g, () => g.ent.lu)) break; g.talkLu(); pick(g, g.X('ask_treat')); assert.ok(g.story.biscuit); ui.closeDialog(); continue; }
        const free = gifts && ['bouquet', 'note'].find(id => !g.holds(id) && !g.did(id));
        if (free) { if (!find(free)) break; ui.closeDialog(); continue; }
        const teller = g.story[lead === 'lu' ? 'women' : 'men'].find(x => g.fallen(x) && !promises.includes(x));
        if (gifts && !g.did('confront') && promises.length < V.PROMISES && teller) { if (!person(teller, g.X(lead === 'lu' ? 'denounce_gent' : 'denounce_lady'))) break; assert.ok(ui.open.text.includes(c.people[teller].defends)); ui.closeDialog(); continue; }
        if (!to(g, () => g.at(DEAR))) break;
        g.talkGuest(DEAR);
        const give = ['bouquet', 'note', 'dance', 'confront'].map(id => g.X('do_' + id)).find(l => ui.open.options.some(o => o.label === l));
        if (give) { const n = done.length; pick(g, give); assert.equal(g.story.done.length, n + 1); continue; }
        if (!g.canTalk) {
            if (gifts) {
                // Nothing left to do: the next lamp does not keep him waiting.
                assert.ok(g.stuck, 'something could still be done'); const lit = g.litCount(); hurried++;
                for (let i = 0; i <= V.HURRY.stuck.out && !g.over && g.litCount() === lit; i++) { ui.closeDialog(); g.idle(); }
                assert.ok(g.over || g.litCount() < lit); ui.closeDialog(); continue;
            }
            break;
        }
        g.converse();
        if (ask) { pick(g, g.X('signal')); if (g.over) break; assert.ok(ui.open.text.includes(nm('lu'))); }
        const { answers } = g.now, before = g.story.points, right = dice.f() < skill;
        pick(g, answers[right ? 0 : 1 + dice.int(0, 1)][0]);
        assert.ok(g.over || g.story.points === (right ? before + LINE : Math.max(0, before - V.WRONG.points)));
        ui.closeDialog();
    }
    if (g.over && !ui.result.win) left(g);
    return { win: !!ui.result?.win, why: ui.result?.why || 'stuck', min: g.min, san: g.san, en: g.en, points: g.story.points };
}

// What is drawn lies all over the square: each thing in a cell and a place of its own, seldom two around the fountain. The bouquet keeps its bed.
{
    let nights = 0, edges = 0, both = 0;
    for (let seed = 1; seed <= 200; seed++) {
        const g = begin(3000 + seed), things = g.items.filter(i => i.clue && i.clue !== 'bouquet'), bed = g.items.find(i => i.clue === 'bouquet');
        assert.deepEqual([bed.x, bed.y, things.length], [6, 6, 5]);
        assert.ok(things.every(i => E.MAP.T[i.y][i.x] === 'g' && E.NODES[i.node]), 'on the pavement');
        assert.equal(new Set(things.map(i => i.x + ',' + i.y)).size, 5); assert.equal(new Set(things.map(i => i.locationPhrase ?? E.NODES[i.node].locationPhrase)).size, 5);
        assert.ok(things.filter(i => i.node === 'monu').length <= 1);
        nights += things.some(i => i.node === 'monu'); edges += things.filter(i => i.locationPhrase).length;
        both += things.some(i => i.x < 6) && things.some(i => i.x > 27);
    }
    assert.ok(nights > 20 && nights < 80, 'around the fountain in ' + nights); assert.ok(edges > 300 && both > 40, [edges, both].join());
}

// Close to a ghost: a little sanity, once; again only after some minutes away, and never the last of it.
{
    const g = begin(11, page()), { NEAR } = V, away = { x: 0, y: 0 }, beside = x => ({ x: g.at(x).x + NEAR.cells, y: g.at(x).y });
    Object.assign(g.guests[LADY], { x: 10, y: 10 }); Object.assign(g.guests[GENT], { x: 25, y: 10 });
    const at = (p, min) => { const before = g.san; Object.assign(g.p, p); g.min = min; g.meetApparitions(); return before - g.san; };
    assert.equal(at(away, 10), 0);
    assert.equal(at(beside(LADY), 20), NEAR.san); assert.equal(at(beside(LADY), 40), 0, 'staying costs nothing more');
    assert.equal(at(away, 41), 0); assert.equal(at(beside(LADY), 42), 0); at(away, 43);
    assert.equal(at(beside(GENT), 44), 44 - 10 >= NEAR.rest ? NEAR.san : 0); assert.equal(at(beside(LADY), 43 + NEAR.rest), NEAR.san);
    at(away, 60); g.san = 1; assert.equal(at(beside(LADY), 90), 0); assert.ok(!g.over);
}
// Whoever was taken walks in a line behind their idol, step by step, wherever the two of them go; the player near stops them.
for (const seed of [21, 22, 23, 24, 25, 26]) {
    const g = begin(seed), { WALK } = V, all = () => [LADY, GENT, 'lu', ...g.crowd].map(x => ({ ...g.at(x) }));
    g.p = { x: 0, y: 0 }; g.dog = { x: 1, y: 0 };
    const places = { [LADY]: new Set(), [GENT]: new Set() }; let gaps = 0, wide = 0, seen = 0;
    for (let beat = 0; beat < 900; beat++) {
        if (beat % 250 === 249) { const q = Object.keys(g.dark).length ? E.QUADS.find(q => !g.dark[q]) : E.QUADS[0]; const line = g.story.fallen.map(x => ({ ...g.at(x) })); g.dark[q] = true; g.blackout(q); assert.ok(!g.over); assert.deepEqual(g.story.fallen.slice(0, line.length).map(x => ({ ...g.at(x) })), line, 'nobody leaves the line in the dark'); }
        const before = all();
        for (let i = 0; i < WALK.beat; i++) g.luStroll();
        const now = all();
        now.forEach((c, i) => assert.ok(Math.abs(c.x - before[i].x) + Math.abs(c.y - before[i].y) <= 1 && E.walkable(c.x, c.y), 'one cell at a time: ' + JSON.stringify([seed, beat, i, before[i], c])));
        assert.equal(new Set([...now, g.p].map(c => g.k(c))).size, now.length + 1, 'nobody shares a cell');
        for (const x of [LADY, GENT]) {
            places[x].add(E.nodeAt(g.at(x).x, g.at(x).y));
            [x, ...g.train(x)].reduce((a, b) => { seen++; const d = far(g.at(a), g.at(b)); if (d > 1) gaps++; if (d > 3) wide++; return b; });
        }
    }
    if (process.env.WHY) console.log('line', seed, gaps, wide, seen, ...[LADY, GENT].map(x => places[x].size));
    assert.ok(gaps < seen * .2, 'a line, not a crowd: ' + gaps / seen);
    assert.ok([LADY, GENT].every(x => places[x].size >= 5), 'they are seen everywhere');
    assert.deepEqual(g.train(OTHER).slice(0, 1), ['lu']); assert.ok(!g.train(DEAR).includes('lu'));
    const by = g.at(LADY), spot = { x: by.x, y: by.y };
    g.p = { x: by.x + WALK.waits, y: by.y };
    for (let i = 0; i < 90; i++) g.luStroll();
    assert.deepEqual({ x: by.x, y: by.y }, spot, 'she waits for him');
}
// The man of bronze has a passage for each mood and each moment, with a remark for either friend; only the first one rests.
{
    const ui = page(), g = begin(12, ui), keys = Object.keys(c.quotes);
    assert.deepEqual([...keys].sort(), [...Object.keys(c.moods), 'deed', 'date'].sort(), 'a passage for everything');
    for (const { by, text, says, says_lu } of Object.values(c.quotes).flat()) [by, text, says, says_lu].forEach(ok);
    Object.assign(g.p, STATUE); g.san = 50;
    const listen = () => { g.menuStatue(); pick(g, tale('statue.listen')); };
    const about = () => g.bench.passage.split('.')[0], read = () => { const [k, n] = g.bench.passage.split('.'); return c.quotes[k][n]; };
    assert.equal(about(), g.now.mood, 'he reads for the mood to come');
    const first = about(); g.menuStatue(); assert.equal(ui.open.text, c.bench_first); listen();
    assert.ok(ui.open.text.includes(read().text) && ui.open.text.includes(read()[lead === 'lu' ? 'says_lu' : 'says']) && g.san > 50);
    g.menuStatue(); assert.ok(!ui.open.options.some(o => o.label === tale('statue.listen')), 'once each');
    while (g.now.mood === first) g.story.round++;
    const san = g.san; listen(); assert.ok(ui.open.text.includes(read().text) && g.san <= san, 'only the first one rests');
    g.story.round = ACTS[0]; g.story.done = []; assert.equal(about(), 'deed'); const one = g.bench.passage; g.story.done = ['dog']; g.story.round += ACTS[1]; assert.equal(about(), 'deed'); assert.notEqual(g.bench.passage, one, 'another deed, another book'); g.story.points = WIN; assert.equal(about(), 'date');
    g.story.points = 4; g.story.round = g.story.rounds.length; assert.ok(read());
}
// The square is told of the dance while its scene is read, and of no other scene.
{
    const g = begin(13); let pages = [];
    Object.defineProperty(g, 'sceneBusy', { get: () => pages.length > 0 }); g.sceneLines = all => { pages = all; };
    g.playScene(g.c.scenes.dance, DEAR); assert.equal(g.omen.show, lead === 'lu' ? 'niri' : 'dance'); pages = []; assert.equal(g.omen.show, null);
    g.playScene(g.c.scenes.note, DEAR); assert.equal(g.omen.show, null);
}
// The flower bed is outside the named paths. Christopher points to the column.
{
    const g = begin(1);
    g.p = { x: 8, y: 8 };
    g.sniff();
    assert.match(g.ui.logs.at(-1), /Yolanda/);
}
// A scent works only close to the ghost; two bottles at once are a wrong one.
{
    const set = () => { const g = begin(14); Object.assign(g.guests[DEAR], { x: 10, y: 10 }); Object.assign(g.p, { x: 25, y: 20 }); [...BOTTLES, 'dog'].forEach(id => Object.assign(g.items.find(i => i.clue === id), { found: true })); return g; };
    let g = set(); g.wear('dog'); g.wear(g.story.right); g.idle();
    assert.ok(!g.story.done.length && g.story.points === V.START && g.hint === 'give', 'far away, nothing');
    Object.assign(g.p, { x: 10 + V.SCENT + 1, y: 10 }); g.idle(); assert.ok(!g.story.done.length, 'nor two steps away');
    Object.assign(g.p, { x: 10, y: 11 }); g.meetApparitions(); assert.ok(!g.story.done.length, 'nor in passing');
    g = Stories.restore(ID, page(), g.save()); Object.assign(g.p, { x: 10 + V.SCENT, y: 10 }); g.idle();
    assert.deepEqual([...g.story.done].sort(), ['dog', 'perfume']); assert.equal(g.story.points, V.START + DEEDS.dog + DEEDS.perfume);
    const wrong = BOTTLES.find(b => b !== g.story.right), points = g.story.points; g.wear(wrong);
    assert.ok(!g.did('perfume') && g.story.points === points - V.STINK.points - DEEDS.perfume, 'beside her, at once');
    g = set(); g.story.points = 40; g.wear(wrong); g.wear(g.story.right); Object.assign(g.p, { x: 10 + V.SCENT, y: 10 }); g.idle();
    assert.ok(g.story.lost.includes('perfume') && g.story.points === 40 - V.STINK.points);
    // The right bottle in the pocket breaks too, not only the one still on the ground.
    g = set(); g.story.points = 40; assert.ok(g.holds(g.story.right)); g.wear(wrong); Object.assign(g.p, { x: 10 + V.SCENT, y: 10 }); g.idle();
    assert.ok(g.story.lost.includes('perfume') && !g.holds(g.story.right) && !g.have.some(i => i.clue === g.story.right));
}
// Once the date is made, even a wrong perfume cannot cost the night while the ghost is leaving.
{
    const g = begin(14), wrong = BOTTLES.find(b => b !== g.story.right);
    g.items.find(i => i.clue === wrong).found = true;
    g.story.points = WIN;
    assert.ok(to(g, () => g.at(DEAR)));
    g.talkGuest(DEAR); pick(g, g.X('do_date'));
    g.san = V.STINK.san;
    g.bag.find(b => b.id === wrong).use();
    g.idle();
    assert.ok(!g.over && g.parted && g.won && g.san === V.STINK.san);
}
// The sums of the night: talk alone is not enough, and there is room for three mistakes and no more.
const lines = ACTS.reduce((a, b) => a + b), all = V.START + lines * LINE + Object.values(DEEDS).reduce((a, b) => a + b);
assert.ok(V.START + lines * LINE < WIN && all - 3 * (LINE + V.WRONG.points) >= WIN && all - 4 * (LINE + V.WRONG.points) < WIN);
// The texts: enough lines for each act, three answers to each, a gesture and a tip for each mood.
c.rounds.forEach((pool, act) => { assert.ok(pool.length > ACTS[act]); for (const r of pool) { assert.ok(c.moods[r.mood], r.mood); assert.equal(r.answers.length, 3); r.answers.flat().forEach(ok); } });
// The length of a line does not give the answer away: the right one is as often the longest as the shortest.
const ranks = c.rounds.flat().map(({ answers: [[right], ...others] }) => others.filter(([o]) => o.length > right.length).length);
for (const rank of [0, 2]) assert.ok(ranks.filter(r => r === rank).length < ranks.length * .5, 'the right answer stands out');
for (const x of [...V.MEN.always, ...V.MEN.drawn, ...V.WOMEN.always, ...V.WOMEN.drawn]) { const { call, knows, love, defends } = c.people[x]; [call, defends, ...love].forEach(ok); assert.ok(love.length > 1 && knows.includes('{clue}'), x); }

// The two friends begin side by side; then the companion goes to the ghost of his own, who waits.
for (let seed = 1; seed <= 40; seed++) {
    const g = begin(seed * 37); assert.ok(far(g.p, g.ent.lu) === 1 && !g.story.joined, 'side by side'); sound(g);
    g.ui.closeDialog(); let n = 0; while (!g.story.joined && n++ < 200) for (let i = 0; i < V.WALK.beat; i++) g.luStroll();
    assert.ok(g.story.joined && far(g.ent.lu, g.at(OTHER)) <= 4, 'and joins the line');
}
// A bottle kept for later is in the bag, and can be put on from there; what is given stays there until it is given.
{
    const g = begin(15), all = [...BOTTLES, 'dog', 'note']; Object.assign(g.p, { x: 25, y: 20 }); assert.deepEqual(g.bag, []);
    all.forEach(id => { g.items.find(i => i.clue === id).found = true; }); g.story.biscuit = true;
    assert.deepEqual(g.bag.map(b => b.id), [...all, lead === 'lu' ? 'churu' : 'biscuit']); g.bag.forEach(b => { ok(b.name); ok(b.use ? b.act : b.note); });
    assert.ok(!g.stuck); g.bag.find(b => b.id === g.story.right).use();
    assert.ok(g.story.scents.includes(g.story.right) && !g.bag.some(b => b.id === g.story.right));
}
// Only suggest digging if the player can still afford to sniff or recover the energy.
{
    const g = begin(1), tips = () => Object.keys(DEEDS).map(() => g.luNextText());
    g.en = 0; g.monster = 0;
    assert.ok(!tips().includes(g.X('tip_dog')));
    g.monster = 1;
    assert.ok(tips().includes(g.X('tip_dog')));
}
// With one person left to ask the goal says who, and the lamps do not stop; with nothing left the night is over by itself.
{
    const set = () => { const g = begin(16), st = g.story; g.ui.closeDialog(); g.items.forEach(i => { if (i.clue) i.found = true; }); [...BOTTLES, 'dog'].forEach(b => { st.asked['used:' + b] = true; });
        Object.assign(st, { biscuit: true, round: st.rounds.length, points: 80, done: Object.keys(DEEDS).filter(d => d !== 'confront') }); return g; };
    const lamps = (g, most) => { const lit = g.litCount(); for (let i = 0; i < most && !g.over && g.litCount() === lit; i++) { ui0(g); g.idle(); } return g.over || g.litCount() < lit; }, ui0 = g => g.ui.closeDialog();
    let g = set(); assert.ok(g.cornered && !g.stuck && g.goal.includes(nm(g.unasked)) && g.landmark.name === nm(g.unasked));
    for (let i = 0; i < 4; i++) assert.ok(lamps(g, V.HURRY.cornered.out + 1)); assert.ok(g.over && !g.ui.result.win, 'one lamp after the other');
    g = set(); g.story.done.pop(); g.story.points = 73; g.items.find(i => i.clue === 'dog').found = false; g.story.done = g.story.done.filter(d => d !== 'dog'); g.monster = 1; g.en = 0;
    ui0(g); g.idle(); assert.ok(!g.over && !g.cornered, 'there is still something to drink'); g.monster = 0; g.idle(); assert.ok(g.over && !g.ui.result.win, 'nothing left to hope for');
}
// Everything the player reads is spoken to the right friend, of the right ghost.
{
    const said = []; (function walk(v, key) { if (typeof v === 'string') v && said.push([key, v]); else if (v) Object.entries(v).forEach(([k, o]) => k !== 'lu' && k !== 'quotes' && walk(o, key + '.' + k)); })(c, '');
    const wrong = language === 'en' ? [/[ãõçêô]/i, lead === 'lu' ? /\bmy son\b|, son\b|\bson,|\bSon,|\b[Ss]ir\b|\bdear fellow\b|\bher gesture/ : /\bmy daughter\b|\b[Mm]iss[,.]|\bma'am\b|signorina|\bhis gesture/] : lead === 'lu' ? [/meu filho/, /\brapaz\b/i, /\bO senhor (?:está|queira|não o|não repita)/, /meu car[oa] senhor|meu caro\b/, /\bdela\b.*\bgesto|gesto dela/, /Leque dela/] : [/minha filha/, /signorina/, /\b[Mm]oça\b.*anos de portaria/, /gesto dele/];
    for (const [key, text] of said) { ok(text.replace(/\{\w+\}/g, '·')); for (const w of wrong) assert.ok(!w.test(text), key + ': ' + text); }
    if (lead === 'lu') assert.ok(Object.keys(c.people).every(x => c.lu.people[x]) && c.rounds !== Localization.campaign.cases[ID].rounds);
    // Companion tip after the date: the ghost just courted, not the other one.
    assert.match(c.x.lu_date, lead === 'lu' ? (language === 'en' ? /He's ready/ : /Ele tá pronto/) : (language === 'en' ? /She's ready/ : /Ela tá pronta/));
}
const ways = { perfect: { check: true }, good: { skill: .85 }, fair: { skill: .7 }, helped: { skill: .9, ask: true }, stinks: { wrong: true }, talker: { gifts: false }, guesser: { skill: 1 / 3 } }, tally = {};
for (const [way, how] of Object.entries(ways)) {
    const t = tally[way] = { win: 0, min: 0, san: 0, en: 0, whys: {} }, many = 60;
    for (let seed = 1; seed <= many; seed++) {
        const r = play(seed * 101, how);
        t.win += r.win / many; t.min += r.min / many; t.san += r.san / many; t.en += r.en / many; t.whys[r.why] = (t.whys[r.why] || 0) + 1;
    }
}
assert.ok(hurried > 0);
if (process.env.WHY) console.log(hurried, JSON.stringify(tally, null, 1));
assert.ok(tally.perfect.win > .95 && tally.helped.win > .6 && tally.good.win > .45 && tally.fair.win > .2 && tally.fair.win < .55, JSON.stringify(tally));
assert.ok(!tally.talker.win && tally.guesser.win < .02);
console.log(`PASS: Valentine's night (${language}, ${lead}): won by whoever reads the gestures ${Math.round(tally.perfect.win * 100)}%, mostly ${Math.round(tally.good.win * 100)}%, at times ${Math.round(tally.fair.win * 100)}%, never by talk alone.`);
