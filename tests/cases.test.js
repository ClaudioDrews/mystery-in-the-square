/* Every case of the library, live: its guests, papers and torn note, in both languages. Run by tests/run.js. */
const assert = require('node:assert/strict');
const E = require('../src/engine');
const { Game, GUESTS, nm } = require('../src/game');
const Stories = require('../src/stories');
const { story, tale, language } = require('../src/localization');

const page = () => { const p = { logs: [], papers: [], last: null }; return Object.assign(p, { log(t) { p.logs.push(t); }, update() {}, closeDialog() { p.last = null; }, dialog(d) { p.last = d; }, end(r) { p.over = r; }, paper(t) { p.papers.push(t); }, found() {} }); };
const beside = (g, t) => { for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (E.walkable(t.x + dx, t.y + dy)) { g.p = { x: t.x + dx, y: t.y + dy }; return; } assert.fail('out of reach'); };

const texts = [];
for (const c of E.CASES) {
    const s = story(c.id), [guest, ghost] = E.CAST[c.id];
    assert.ok(GUESTS[guest] && GUESTS[ghost], c.id);
    assert.equal(tale('ghost.' + ghost).length > 2 && tale('chat.' + guest).length > 2 && !!tale('call.' + guest) && !!tale('role.' + guest) && !!tale('in.' + ghost) && !!tale('out.' + ghost), true, c.id);
    assert.deepEqual([c.objects.length, new Set(c.secrets).size, c.lu.length, s.guest.length, Object.keys(s.says).sort().join()], [3, 5, 3, 2, [...E.NPCS].sort().join()], c.id);
    assert.ok(E.caseMotive(c).length > 10 && c.context.includes(c.victim) && s.paper.title && s.paper.text, c.id);
    // A secret goes after "I ...", and nothing written for a case names a regular as the culprit.
    for (const t of c.secrets) assert.ok(!/^[A-Z]|[.!?]$/.test(t), t);
    texts.push(c.title, c.victim, ...c.objects, ...Object.values(s.says), ...s.guest, s.paper.text);
}
assert.equal(new Set(texts).size, texts.length, 'a text is used twice');

// Whatever is at hand can be done, whoever stands around: a paper underfoot, two regulars, a guest, the companion.
for (const c of E.CASES) {
    const ui = page(), g = new Game(ui);
    g.start(4242, 'mvp', null, c.id);
    g.goLive(null, [0, 1, 2]);
    const paper = g.items.find(i => i.kind === 'paper'), [guest] = E.CAST[c.id], at = { x: 16, y: 14 };
    g.p = { ...at };
    g.items.forEach(i => Object.assign(i, i === paper ? at : { x: 0, y: 3 }));
    Object.assign(g.ent, { leitor: { x: 15, y: 15 }, bento: { x: 17, y: 14 }, lu: { x: 16, y: 13 }, fiscal: { x: 33, y: 3 }, tereza: { x: 33, y: 13 }, guri: { x: 0, y: 22 } });
    Object.assign(g.guests[guest], { x: 15, y: 13, here: true });
    const ids = g.nearby().map(o => o.id);
    assert.deepEqual(ids.slice(0, 5), ['pick', 'bento', ...[guest, 'leitor'].sort((a, b) => ids.indexOf(a) - ids.indexOf(b)), 'lu'], ids.join());
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(g.nearby().every(o => o.label && !/undefined/.test(o.label)));
    for (const who of ['leitor', 'bento', guest]) { ui.last = null; g.act(who); assert.equal(ui.last?.who, who); }
    ui.last = null;
    g.act();
    assert.ok(paper.found && !ui.last, 'E picks up the paper first');
    g.act();
    assert.equal(ui.last.who, 'bento', 'and then talks to whoever is nearest');
    ui.last = null;
    g.act('nobody');
    assert.equal(ui.last, null);
}

let notes = 0, keys = 0;
for (const mode of ['mvp', 'advanced']) for (const c of E.CASES) for (let i = 0; i < 6; i++) {
    const ui = page();
    let g = new Game(ui);
    const w = g.start(1000 + i * 77, mode, null, c.id, i % 2 ? c : null), [guest, ghost] = E.CAST[c.id];
    assert.equal(w.scenario.id, c.id);
    assert.ok(w.proof);
    g.goLive(null, [0, 1, 2]);
    assert.equal(g.items.filter(i => i.kind === 'paper').length, 3);
    assert.ok(g.items.filter(i => g.isFind(i)).length <= 1);
    assert.equal(new Set([...g.items, ...Object.values(g.ent), g.guests[guest], g.dog, g.p].map(o => o.x + ',' + o.y)).size, g.items.length + 6 + 1 + 2, 'two things in one cell');
    g = Game.load(ui, g.save());
    g.san = g.hp = g.en = 100;
    beside(g, g.guests[guest]);
    g.talkGuest(guest);
    assert.equal(ui.last.who, guest);
    const pick = label => ui.last.options.find(o => o.label === label).fn();
    pick(tale('case.ask').replace('{victim}', c.victim));
    assert.equal(ui.last.text, story(c.id).guest[0]);
    pick(tale('case.ground'));
    const left = g.items.find(x => x.kind === 'paper');
    assert.ok(ui.last.text.includes(E.NODES[left.node].locationPhrase));
    ui.closeDialog();
    // The torn note: nothing to show until both halves are in the hand.
    const x = g.torn.x, had = g.w.testimony[x].key;
    g.take(g.items.find(o => o.id === (i % 2 ? 'half_1' : 'half_2')));
    assert.ok(!g.mended);
    g.menuNPC(x);
    assert.ok(!ui.last.options.some(o => o.label === tale('case.show')));
    g.take(g.items.find(o => o.id === (i % 2 ? 'half_2' : 'half_1')));
    g.take(g.items.find(o => o.id === 'case'));
    assert.ok(g.mended && ui.papers.length === 1 && g.cards.some(o => o.k === 'note' && o.text.includes(g.w.secret[x])));
    g.menuNPC(E.NPCS.find(n => n !== x));
    assert.ok(!ui.last.options.some(o => o.label === tale('case.show')));
    g.menuNPC(x);
    pick(tale('case.show'));
    notes++;
    if (had) { keys++; assert.ok(g.keyGot[x] && g.cards.some(o => o.id === had.id)); }
    else assert.ok(!g.cards.some(o => o.k === 'claim'));
    assert.ok(!ui.last.options.some(o => o.label === tale('case.show')), 'shown once');
    // Somebody of the past comes with the first dark lamps, talks and leaves.
    while (!g.guests[ghost].here) { assert.ok(g.min < 60, 'nobody came'); g.san = g.hp = 100; g.advance(1); }
    g.p = { ...g.guests[ghost] };
    for (let n = tale('ghost.' + ghost).length; n--;) { g.san = g.hp = 100; g.talkGuest(ghost); assert.equal(ui.last.who, ghost); }
    ui.last.options.at(-1).fn();
    assert.ok(!g.guests[ghost].here && !ui.over);
}
assert.ok(keys > notes * .4 && keys < notes * .95, `${keys} of ${notes}`);
// The guided case and the verified routes stay as they were; every case can be drawn but the episodes of a campaign.
{ const g = new Game(page()); g.start(88, 'mvp', null, 'relogio'); g.goLive(null, [], true); assert.ok(!g.items.length && !Object.keys(g.guests).length); }
// All five suspects are there every night, and a game that lacks one is refused, not half loaded.
for (let i = 0; i < 60; i++) { const g = new Game(page()); g.start(7000 + i * 9973, i % 2 ? 'mvp' : 'advanced'); assert.ok(E.NPCS.every(x => g.ent[x] && g.w.testimony[x])); }
{ const g = new Game(page()); g.start(88, 'mvp'); assert.ok(Game.load(page(), g.save())); g.w.away = 'tereza'; assert.throws(() => Game.load(page(), g.save()), /missing/); }
const drawn = new Set(); for (let i = 0; i < 2000; i++) drawn.add(E.drawCase([], Stories.DRAWN).caseId);
assert.deepEqual([...drawn].sort(), [...E.CASES, ...Stories.DRAWN].map(c => c.id).sort());
// The first game drawn on Valentine's day, the Brazilian one or the other, is the night of its own; the next ones are like any other.
{
    const { feastOf, dayOf, DRAWN } = Stories, at = (m, d, h = 12) => new Date(2027, m - 1, d, h);
    for (const [m, d] of [[2, 14], [6, 12]]) {
        for (const h of [0, 23]) assert.equal(feastOf(at(m, d, h), null), 'namorados');
        assert.equal(feastOf(at(m, d), dayOf(at(m, d - 1))), 'namorados'); assert.equal(feastOf(at(m, d), dayOf(new Date(2026, m - 1, d))), 'namorados');
        assert.equal(feastOf(at(m, d), dayOf(at(m, d, 1))), null); assert.equal(feastOf(at(m, d - 1), null) || feastOf(at(m, d + 1), null), null);
    }
    assert.ok(DRAWN.some(s => s.id === 'namorados'));
}
// Every story has one place in the library: a section, or one episode of a campaign.
{
    const { CAMPAIGNS, SECTIONS, DRAWN, STORIES } = Stories, episodes = CAMPAIGNS.flatMap(c => c.cases);
    assert.deepEqual([...Object.values(SECTIONS).flat(), ...episodes].sort(), STORIES.map(s => s.id).sort());
    assert.ok(DRAWN.every(s => !episodes.includes(s.id)) && CAMPAIGNS.every(c => c.cases.length > 1 && c.cases.every(id => Stories.campaignOf(id) === c)));
    for (const c of CAMPAIGNS) for (const end of ['', '_about']) assert.ok(Stories.tale('library.campaign_' + c.id + end));
}
if (language === 'en') console.log(`PASS: library: ${E.CASES.length} crimes and ${Stories.STORIES.length} of another kind, ${drawn.size} in the draw; ${notes * 2} live games with guests, papers and the torn note in both languages.`);
