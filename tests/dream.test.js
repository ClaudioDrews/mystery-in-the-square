/* The night of the shared dream, in this language: played to the end by somebody who asks everybody, lets the dog
 * search and shows the statuette to nobody, to some or to all. Run by tests/run.js; WHY=1 prints how the nights went. */
const assert = require('node:assert/strict');
// Who is played is known before the rest is loaded, as in the page. LEAD=lu plays the night as Lu.
const lead = require('../src/localization.js').lead = process.env.LEAD === 'lu' ? 'lu' : 'claudio';
const E = require('../src/engine.js');
const { nm } = require('../src/game.js');
const Stories = require('../src/stories.js');
const { FIRE, GROVE, COST, RETURN, PAGES, CHORUS, REACH } = require('../src/dream.js');
const Runes = require('../src/runes.js');
const { language, strange, tale } = require('../src/localization.js');
const { NPCS } = E, ID = 'sonho', FIRE_SIDE = { x: 10, y: 17 }, c = strange.nights[ID], X = c.texts;

const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), ok = t => assert.ok(t && !/undefined|\{\w+\}|NaN|null/.test(t), t);
const page = () => {
    const ui = { logs: [], papers: [], log(t) { ok(t); ui.logs.push(t); }, update() {}, closeDialog() { ui.open = null; }, dialog(d) { ok(d.text); d.options.forEach(o => ok(o.label)); ui.open = d; },
        end(r) { ui.result = r; }, paper(p) { ok(p.title); ok(p.text); ui.papers.push(p); }, busy() {}, music() {}, freeAsk() {}, arrow: () => ' >' };
    return ui;
};
const begin = (seed, ui = page()) => { const g = Stories.create(ID, ui); g.start(seed); g.goLive(null, []); return g; };
const choose = (g, label) => { const o = g.ui.open?.options.find(o => o.label === label); assert.ok(o, label + ' | ' + g.ui.open?.options.map(o => o.label).join(' / ')); o.fn(); };
/** Everything found, the Ankh too, as if it had been dug up. */
const found = g => { if (!g.ankh) g.items.push({ id: 'ankh', clue: PAGES + 1, how: 'dig', x: 10, y: 17, node: 'lixo' }); g.items.forEach(i => { if (i.clue != null) i.found = true; }); };
const offers = (g, label) => !!g.ui.open?.options.some(o => o.label === label);
/** What the picture of a phone holds around the player. */
const look = g => { const on = Math.abs(g.p.x - FIRE.x) <= 2 && Math.abs(g.p.y - FIRE.y) <= 4 && g.omen.fire && g.omen.dancers > 0; if (on !== !!g.seeing) g.behold(on); };
function to(g, at) {
    for (let guard = 0; guard < 250 && !g.over && far(g.p, at()) > 1; guard++) {
        const blocked = g.occupied(true), queue = [g.p], seen = new Map([[g.k(g.p), null]]);
        let end = null;
        for (const free of [false, true]) {
            for (const c of queue) {
                if (far(c, at()) <= 1) { end = c; break; }
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const n = { x: c.x + dx, y: c.y + dy }, k = g.k(n);
                    if (E.walkable(n.x, n.y) && (!blocked.has(k) || free && g.shutsTheWay(n.x, n.y)) && !seen.has(k)) { seen.set(k, c); queue.push(n); }
                }
            }
            if (end) break;
        }
        assert.ok(end, 'no way');
        while (seen.get(g.k(end)) !== g.p) end = seen.get(g.k(end));
        g.move(end.x - g.p.x, end.y - g.p.y);
        look(g);
        if (!g.over) g.idle();
    }
}
const ask = (g, x) => { to(g, () => g.ent[x]); if (!g.over) { g.talk(x); g.ui.shown = true; } return !g.over; };

/** One night. `careful`: he rests with the companion and with Dr. Emi when his sanity is low. `show`: to how many the statuette is shown; `gaze`: for how many beats of .7 s he goes to look at the dance. */
function play(seed, show, gaze = 0, check = false, careful = false) {
    const ui = page();
    let g = begin(seed, ui), shown = 0;
    const again = () => { ui.closeDialog(); const s = g.save(); assert.ok(s); g = Stories.restore(ID, ui, s); look(g); };
    const quiet = () => { const lead = g.nextLead(); ok(lead); ok(g.progress.text); if (!g.complete) assert.ok(!/>|·/.test(lead), 'the line at the top points somewhere: ' + lead); };
    for (let guard = 0; guard < 90 && !g.over && !g.complete; guard++) {
        quiet();
        if (gaze && g.omen.dancers >= Math.min(3, show)) {
            to(g, () => FIRE_SIDE);
            for (; gaze > 0 && !g.over; gaze--) g.idle();
            gaze = 0;
            if (g.over) break;
        }
        if (g.en < 20 && g.monster) g.useItem('monster');
        if (careful && g.san < 60 && g.guests.emi.here && !g.story.emi?.includes('calm')) {
            to(g, () => g.guests.emi); if (g.over) break;
            g.talkGuest('emi'); choose(g, c.emi.calm[0]); ui.closeDialog();
        }
        const near = g.itemNear;
        if (near?.clue != null) { g.take(near); ui.closeDialog(); continue; }
        // The last page has told of the Ankh: to the fire, a look at it, and the dog.
        if (g.seeking && far(g.p, g.ankh) > 1) {
            to(g, () => FIRE_SIDE);
            for (let i = 0; i < 8 && !g.over; i++) g.idle();
            if (!g.over) g.act(X.look_fire);
            if (!g.over) g.sniff();
            if (!g.over) to(g, () => g.ankh);
            continue;
        }
        if (g.seeking) { g.sniff(); assert.ok(g.over || g.ankh.found); continue; }
        const left = g.silent.sort((a, b) => far(g.p, g.ent[a]) - far(g.p, g.ent[b]));
        // Things as Christopher finds them, people as they come.
        if (left.length && (guard % 3 || g.hunted.every(i => i.found))) {
            const x = left[0];
            if (!ask(g, x)) break;
            const first = !g.story.first;
            assert.ok(!offers(g, X.show), 'only after the answers');
            choose(g, X.ask); if (g.over) break;
            assert.equal(ui.open.text, c[first ? 'whole' : x === g.sleeper ? 'other' : 'yes'][x]);
            assert.equal(g.left(x).length, first || x === g.sleeper ? 0 : 4);
            for (const [i, q] of c.asks.entries()) if (!g.over && g.left(x).length) { choose(g, q); if (!g.over) assert.equal(ui.open.text, c.a[x][i]); }
            if (g.over) break;
            assert.equal(offers(g, X.show), g.statue);
        }
        else {
            g.sniff(); if (g.over) break;
            const item = g.hunted.filter(i => !i.found).sort((a, b) => far(g.p, a) - far(g.p, b))[0];
            if (item) to(g, () => item);
        }
        if (g.over) break;
        const ready = NPCS.find(x => g.story.answers[x] && !g.left(x).length && g.story.ran[x] == null && far(g.p, g.ent[x]) <= 1);
        if (ready && g.statue && shown < show) {
            g.talk(ready);
            const san = g.san, lit = g.litCount(), grove = g.isDark(GROVE);
            choose(g, X.show); shown++;
            if (g.over) break;
            assert.ok(g.san <= san - COST.flight + .01 && !g.visible(ready) && g.ent[ready].here === false);
            assert.ok(g.isDark(GROVE) && g.story.lit && g.omen.fire && g.litCount() >= lit - 1 && (!grove || g.litCount() >= lit - 1));
            assert.equal(ui.open.text, c.shown[ready]);
        }
        ui.closeDialog();
        if (check && guard % 4 === 0) again();
    }
    if (!g.over) {
        assert.ok(g.complete && g.nextLead().startsWith(g.W('goal_tell')) && />|·/.test(g.nextLead()), JSON.stringify([seed, show, g.min, g.nextLead(), g.silent, g.have.length]));
        to(g, () => g.ent.lu);
    }
    const seen = { min: g.min, san: g.san, en: g.en, shown };
    if (!g.over) {
        g.diary().forEach(d => { ok(d.title); d.lines.forEach(l => l.forEach(ok)); });
        assert.equal(g.diary().filter(d => d.sheet).length, PAGES);
        g.talkLu();
        choose(g, g.W('tell'));
        assert.ok(ui.result.win && g.omen.fire && g.omen.dancers >= 3 && ui.result.vision === 'dance' && ui.result.face === 'me');
        // They talk it over first, and only then comes the last page, with something else on it.
        const said = ui.logs.slice(-c.scenes.tell.length - 3).join('\n');
        assert.ok(said.includes('Cláudio: ') && said.includes('Lu: ') && said.includes(g.asleep.who) && !ui.result.text.some(t => said.includes(t)) && ui.result.text.length === 2);
    }
    else assert.ok(!ui.result.win && ui.result.vision === 'rise' && g.omen.end === 'rise', 'whoever loses sees it rise: ' + ui.result.why);
    ok(ui.result.title); ui.result.text.forEach(ok);
    return { ...seen, win: ui.result.win, why: ui.result.why };
}

// How it begins: side by side by the Theatro, the statuette on the path, four pages, and the lamps of the grove first.
const sleepers = new Set();
for (let seed = 1; seed <= 200; seed++) {
    const ui = page(), g = begin(seed * 7919, ui), things = g.items.filter(i => i.clue != null);
    assert.equal(far(g.p, g.ent.lu), 1);
    assert.ok(g.p.y === 4 && things.length === 1 + PAGES && things.every(i => E.walkable(i.x, i.y) && far(i, FIRE) > 1));
    assert.ok(far(things[0], g.p) <= 4 && things[0].y >= 6);
    assert.equal(things[0].node, E.nodeAt(things[0].x, things[0].y), 'the scent points to the path');
    const all = [...g.items, ...Object.values(g.ent), g.p].map(o => g.k(o));
    assert.equal(new Set(all).size, all.length, 'two things on one cell');
    assert.equal(Object.keys(g.w.blackout).sort((a, b) => g.w.blackout[a] - g.w.blackout[b])[0], GROVE);
    assert.ok(g.goal === X.goal && !NPCS.some(x => g.goal.includes(nm(x))) && !g.sleeper);
    // Whoever is asked first has dreamt, and exactly one of the others has not.
    const x = NPCS[seed % 5];
    g.menuNPC(x); choose(g, X.ask);
    assert.ok(g.story.first === x && g.sleeper !== x && ui.open.text === c.whole[x] && !g.questions(x).some(q => q.i !== 'dream'));
    sleepers.add(g.sleeper);
}
assert.equal(sleepers.size, 5);

// The clock alone: the grove goes dark, the fire lights with nobody around it, and the last lamp loses the night.
{
    const ui = page(), g = begin(5, ui);
    while (!g.isDark(GROVE)) { g.san = g.hp = 100; g.pay('wait'); }
    assert.ok(g.omen.fire && g.omen.dancers === 0 && ui.logs.includes(X.fire) && g.litCount() === 3);
    // With that sector already dark nobody who runs takes another.
    const san = g.san = 90; g.behold(true); g.idle(); assert.equal(g.san, san, 'an empty fire costs nothing');
    g.behold(false);
    g.take(g.items[0]); g.story.first = 'bento'; g.story.answers.bento = ['dream']; g.show('bento');
    assert.equal(g.litCount(), 3);
    // More of them, and longer, cost more.
    const loss = (n, beats) => { g.story.ran = Object.fromEntries(NPCS.slice(0, n).map(x => [x, g.min - RETURN])); g.san = 90; for (let i = 0; i < beats; i++) g.idle(); return 90 - g.san; };
    g.behold(true);
    assert.ok(loss(1, 10) > 0 && g.story.seen && ui.logs.includes(X.dance) && Math.abs(loss(4, 10) - 4 * loss(1, 10)) < .01 && Math.abs(loss(1, 40) - 4 * loss(1, 10)) < .01);
    loss(5, 300);
    assert.ok(g.over && ui.result.why === 'sanity' && !ui.result.win);
}
{
    const ui = page(), g = begin(6, ui);
    for (let i = 0; i < 300 && !g.over; i++) { g.san = g.hp = 100; g.pay('wait'); }
    assert.ok(ui.result.why === 'blackout' && g.omen.end === 'rise');
}
// No energy left: the night ends there and then, after a warning.
{
    const ui = page(), g = begin(7, ui);
    g.en = 5; g.pay('sniff');
    assert.ok(!g.over && ui.logs.includes(X.tired));
    g.pay('question');
    assert.ok(g.over && ui.result.why === 'energy' && ui.result.vision === 'rise' && ui.result.text[0] === X.lost_energy);
}
// The companion is asked once; whoever it is answers for themselves.
{
    const g = begin(8);
    g.talkLu(); choose(g, X.ask);
    assert.ok(g.ui.open.text.includes(X[lead === 'lu' ? 'dream_claudio' : 'dream_lu']) && !offers(g, X.ask) && !offers(g, g.W('tell')));
}
// The last conversation is read line by line, survives a saved game, and the night ends after its last line.
{
    const ui = page(); ui.scene = () => {};
    let g = begin(8, ui);
    assert.equal(g.pagesToRead.length, c.scenes.open.length);
    g.pagesToRead = [];
    for (const x of [...NPCS]) { g.story.first ||= x; g.story.answers[x] = ['dream', 0, 1, 2, 3]; }
    g.items.filter(i => i.clue != null).forEach((i, n) => { g.p = { x: 16, y: 4 }; g.take(i); ok(ui.papers.at(-1).text); if (n) assert.equal(ui.papers.at(-1).note, c.found[n - 1]); });
    g.take(g.ankh);
    g.pagesToRead = [];
    g.tell();
    g.idle();
    assert.ok(!g.over && g.sceneBusy);
    g.pagesToRead.shift();
    g = Stories.restore(ID, ui, g.save());
    assert.equal(g.pagesToRead.length, c.scenes.tell.length - 1);
    g.pagesToRead = [];
    g.sceneOver();
    assert.ok(g.over && ui.result.win && ui.result.vision === 'dance');
}
// Whoever is played, each of the two says their own lines at the beginning and at the end.
for (const id of ['open', 'tell']) {
    const g = begin(8); let lines; g.sceneLines = all => { lines = all; };
    g.story.first = NPCS.find(x => x !== g.story.awake[0]); g.scene(id, g.asleep);
    c.scenes[id].forEach(([token], i) => { ok(lines[i]); assert.ok(!token || lines[i].startsWith(token === 'C' ? 'Cláudio: ' : 'Lu: '), lines[i]); });
}
// The companion keeps up with what has been heard, in their own voice, and does not say the same thing twice in a row.
{
    const g = begin(11), said = [], now = state => { assert.equal(g.standing, state); for (const t of [g.luGreeting(), g.luNextText()]) { ok(t); said.push(t); } };
    const all = x => { g.story.answers[x] = ['dream', ...x === g.story.first || x === g.sleeper ? [] : [0, 1, 2, 3]]; };
    now('talk');
    g.story.first = g.story.awake[1]; all(g.story.first); now('others_one');
    const others = NPCS.filter(x => x !== g.story.first && x !== g.sleeper);
    all(g.sleeper); now('others_sleeper'); delete g.story.answers[g.sleeper];
    g.story.answers[others[0]] = ['dream']; now('others_half');
    all(others[0]); now('others_more');
    others.forEach(all); all(g.sleeper); now('search');
    g.items.find(i => i.id === 'page0').found = true; now('search_more');
    found(g); now('tell');
    assert.equal(new Set(said).size, said.length);
    for (const key of Object.keys(X).filter(k => /^(lu|think)_/.test(k) && !k.endsWith('_claudio'))) assert.ok(X[key + '_claudio'] && X[key + '_claudio'] !== X[key], key);
}
// Between the first conversation and the last one the companion speaks only when spoken to, and then of what has happened.
{
    const ui = page(), g = begin(12, ui); let scenes = 0; const plays = g.sceneLines;
    g.sceneLines = function (lines) { scenes++; return plays.call(this, lines); };
    const other = nm('lu') + ': ', count = () => ui.logs.filter(l => l.startsWith(other)).length, before = count(), beside = () => { g.p = g.beside(g.ent.lu, g.occupied()); ui.closeDialog(); g.talkLu(); };
    const x = g.story.awake[1], y = g.sleeper || g.story.awake[0];
    for (const who of [x, y]) { g.menuNPC(who); choose(g, X.ask); }
    g.items.filter(i => ['statue', 'page0', 'page1'].includes(i.id)).forEach(i => g.take(i));
    g.san = 100; g.show(x); g.story.ran[x] = g.min - RETURN; g.behold(true); g.behold(false);
    assert.ok(scenes === 0 && count() === before, 'nobody interrupts');
    beside(); assert.equal(ui.open.text, g.W('lu_dance'));
    choose(g, X.show); assert.equal(scenes, 1);
    beside(); assert.notEqual(ui.open.text, g.W('lu_dance')); assert.ok(!offers(g, X.show));
    choose(g, X.show_pages); beside();
    assert.ok(scenes === 2 && !offers(g, X.show_pages) && !offers(g, X.show_page));
}
// The fire can be examined from its edge: the fire itself, and then nobody, one of them or all of them.
{
    const ui = page(), g = begin(13, ui), offered = () => g.nearby().some(o => o.id === X.look_fire), look = () => { g.san = g.en = 100; g.act(X.look_fire); return ui.logs.at(-1); };
    g.p = { x: 10, y: 17 }; assert.ok(!offered());
    g.story.lit = true; assert.ok(offered());
    assert.equal(look(), X.fire_none); assert.ok(ui.logs.includes(X.fire_look));
    g.story.ran.bento = g.min - RETURN; assert.equal(look(), X.fire_one);
    g.story.ran.guri = g.min - RETURN; assert.equal(look(), X.fire_many);
    g.p = { x: 16, y: 5 }; assert.ok(!offered());
}
// Each page costs sanity. The last one shows the Ankh before it is read; the Ankh lies buried two steps from the fire,
// only the dog finds it and only from near, and whoever is asked about it says where without saying it.
for (let seed = 1; seed <= 30; seed++) {
    const ui = page(); let g = begin(seed * 31, ui);
    const pages = g.items.filter(i => i.id.startsWith?.('page'));
    g.story.first = 'bento'; g.story.answers.bento = ['dream'];
    pages.forEach((p, n) => {
        const san = g.san = 90; assert.ok(!g.ankh && !g.story.lit);
        g.take(p); assert.equal(g.san, san - COST.page); assert.equal(ui.papers.length, n < PAGES - 1 ? n + 1 : PAGES + 1);
    });
    const [vision, last] = ui.papers.slice(-2);
    assert.ok(vision.vision === 'ankh' && vision.text === X.ankh_call && last.page != null && last.note === c.found[PAGES - 1]);
    assert.ok(far(g.ankh, FIRE) === 2 && E.walkable(g.ankh.x, g.ankh.y) && !g.inSight(g.ankh) && g.isDark(GROVE) && g.omen.fire && g.omen.dancers === CHORUS);
    assert.equal(g.nextLead(), X.goal_ankh);
    g.items.find(i => i.id === 'statue').found = true;
    g = Stories.restore(ID, ui, g.save());
    g.p = { x: 16, y: 5 }; g.sniff(); assert.equal(ui.logs.at(-1), X.no_scent);
    g.p = { x: 14, y: 16 }; g.san = 20; assert.deepEqual(g.hints, [c.bench.ankh]); g.san = 90;
    g.talkLu(); choose(g, X.ask_ankh); assert.ok(ui.open.text.includes(X.hint_ankh) && g.luNextText() === X.hint_ankh && g.standing === 'ankh_more');
    g.guests.emi.here = true; g.menuEmi('...'); choose(g, X.ask_ankh); assert.equal(ui.open.text, c.emi.ankh);
    g.p = { x: 7, y: 18 }; assert.ok(far(g.p, g.ankh) <= REACH); g.sniff(); assert.ok(!g.ankh.found && !ui.logs.at(-1).includes(X.no_scent));
    g.p = { x: 10, y: 17 }; g.sniff();
    assert.ok(g.ankh.found && !g.seeking && ui.papers.at(-1).text === X.ankh_look && !g.hints.includes(c.bench.ankh) && g.stage === 'others');
    g.menuEmi('...'); assert.ok(!offers(g, X.ask_ankh));
}
// Dr. Emi says nothing of use, calms a little, and does not run from the statuette.
{
    const ui = page(), g = begin(9, ui);
    while (!g.guests.emi.here) g.pay('wait');
    g.p = g.beside(g.guests.emi, g.occupied());
    g.talkGuest('emi');
    assert.ok(!offers(g, X.show));
    g.take(g.items[0]);
    g.talkGuest('emi');
    for (const [q, a] of c.emi.asks) { choose(g, q); assert.equal(ui.open.text, a); }
    const san = g.san = 50;
    choose(g, c.emi.calm[0]);
    assert.ok(g.san > san + 8 && g.san <= san + c.emi.calms && !offers(g, c.emi.calm[0]));
    choose(g, X.show);
    assert.ok(ui.open.text === c.emi.statue && g.guests.emi.here && !g.story.lit);
}
// Whoever passes by speaks of the dream, then of the fire and of the dance too. The man on the bench gives his own
// opinion of the next step, which is never what the companion says, and tells nobody's name.
{
    const ui = page(), g = begin(10, ui), living = ['Ramiro Milonga', 'Perna de Pau', 'Gaudério', 'Herdeiro', 'Doceira', 'Vigia', 'Seu Menéndez', 'Mãe Noemia', 'Dr. Flávio'];
    assert.ok(g.company.length >= 2 && g.company.length <= 4 && g.company.every(x => x === 'window' || g.words[x]) && [...living, 'Atriz', 'Dama da Vela'].every(x => c.passers[x].flat().length === 5));
    const lines = Object.values(c.passers).flat(2);
    lines.forEach(ok); assert.equal(new Set(lines).size, lines.length);
    if (lead === 'lu') {
        const wrong = language === 'en' ? /\b(my son|sir|ma'am)\b/i : /meu filho|\bo senhor\b/i;
        Object.values(g.words).flat().forEach(t => assert.ok(!wrong.test(t), t));
    }
    const all = [], bench = () => { g.p = { x: 14, y: 16 }; const h = g.hints; h.forEach(ok); assert.ok(h.length >= 4 && new Set(h).size === h.length && !h.some(t => g.luNextText().includes(t) || NPCS.some(x => t.includes(nm(x))))); all.push(h[0]); return h; };
    bench();
    g.story.first = 'bento'; g.story.answers.bento = ['dream']; bench();
    for (const x of NPCS) g.story.answers[x] = ['dream', 0, 1, 2, 3];
    bench();
    found(g); bench();
    assert.equal(new Set(all).size, 4, 'he has kept up with it');
    const before = g.words.Doceira.length;
    g.story.lit = true;
    assert.ok(g.words.Doceira.length === before + 1 && bench().includes(c.bench.fire) && !g.hints.includes(c.bench.dance));
    g.story.ran.bento = g.min - RETURN;
    assert.ok(g.words.Doceira.length === before + 2 && bench().includes(c.bench.dance));
    // The three who stop to talk are asked about it once, and the ghosts answer with it.
    for (const [x, name] of [['menendez', 'Seu Menéndez'], ['noemia', 'Mãe Noemia'], ['flavio', 'Dr. Flávio']]) {
        g.san = g.en = g.hp = 100; g.visitorNear(name); g.talkVisitor(); choose(g, X.ask); ok(ui.open.text);
        assert.ok(ui.open.text.includes(c.visitors[x].split(/[,.]/)[0]) && !offers(g, X.ask));
    }
    g.san = g.en = 100; g.ghostNear('Dama da Vela'); g.talkGhost();
    assert.ok(g.words['Dama da Vela'].includes(ui.open.text));
}
// The pages: a sign for each syllable, none of them a letter anybody reads, and what they say is told nowhere.
assert.ok(Runes.PAGES.length === PAGES && c.pages.length === PAGES);
const syllables = new Set(Runes.PAGES.flatMap(Runes.syllables));
assert.deepEqual([...syllables].sort(), Object.keys(Runes.ROUND).sort());
assert.equal(new Set(Object.values(Runes.ROUND).map(String)).size, syllables.size);
for (let i = 0; i < PAGES; i++) assert.ok(!/undefined|NaN|[\u0b80-\u0bff]/.test(Runes.page(i)));

const tally = {};
for (const [name, show, gaze, careful] of [['nobody', 0, 0], ['two', 2, 15], ['all', 5, 0], ['all, and looks', 5, 20], ['one, with care', 1, 0, true], ['two, with care', 2, 0, true]]) {
    const all = tally[name] = Array.from({ length: 40 }, (_, i) => play((i + 1) * 104729 + 7, show, gaze, i < 10, careful));
    if (process.env.WHY) {
        const won = all.filter(r => r.win), mean = k => Math.round(won.reduce((n, r) => n + r[k], 0) / won.length), why = {};
        all.forEach(r => { if (!r.win) why[r.why] = (why[r.why] || 0) + 1; });
        console.log(`shown to ${name}: ${won.length}/40 won; minutes ${mean('min')}, sanity ${mean('san')}, energy ${mean('en')}`, why);
    }
}
const won = Object.values(tally).map(all => all.filter(r => r.win).length);
// Showing the statuette about is paid for: it takes rest to bear the ring at the end, and even so some nights are lost.
assert.ok(won[0] >= 38 && won.slice(1, 4).every(n => n >= 1 && n <= 16) && won[4] >= 34 && won[5] >= 22, JSON.stringify(won));
console.log(`PASS: the shared dream (${language}, as ${nm('me')}): of 40 nights won ${won.join(', ')}, with the statuette shown to ${Object.keys(tally).join('; ')}`);
