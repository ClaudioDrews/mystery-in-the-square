/* The nights of the cult and of the saucer, in this language: played to the end by somebody who only knows
 * what the texts say, and checked for a single answer. Run by tests/run.js. */
const assert = require('node:assert/strict');
const E = require('../src/engine.js');
const { nm } = require('../src/game.js');
const Stories = require('../src/stories.js');
const Strange = require('../src/strange.js');
const { language, tale, t: translate } = require('../src/localization.js');
const { NPCS } = E;

const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), ok = t => assert.ok(t && !/undefined|\{\w+\}|NaN|null/.test(t), t);
const page = () => { const ui = { logs: [], log(t) { ok(t); ui.logs.push(t); }, update() {}, closeDialog() { ui.open = null; }, dialog(d) { ok(d.text); d.options.forEach(o => ok(o.label)); assert.ok(d.options.length <= 10); ui.open = d; }, end(r) { ui.result = r; }, read() {}, found() {}, freeAsk() {}, paper(p) { ok(p.title); ok(p.text); ui.sheet = p; } }; return ui; };
function walk(g, near) {
    for (let guard = 0; guard < 250 && !g.over && !near(g.p); guard++) {
        let end = null, seen;
        for (const way of [() => g.occupied(true), () => new Set([...g.occupied(true)].filter(k => !g.shutsTheWay(...k.split(',').map(Number))))]) {
            const blocked = way(); // the second only when the first has no way through
            const queue = [g.p];
            seen = new Map([[g.k(g.p), null]]);
            for (const c of queue) {
                if (near(c)) { end = c; break; }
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
const to = (g, at) => walk(g, p => at().x == null || far(p, at()) <= 1);
const choose = (g, label) => { const o = g.ui.open?.options.find(o => o.label === label); assert.ok(o, label + ' | ' + g.ui.open?.options.map(o => o.label).join(' / ')); o.fn(); };
const closest = (g, all, at) => all.sort((a, b) => far(g.p, at(a)) - far(g.p, at(b)))[0];
/** Who it must be, from the answers alone. */
function deduce(g) {
    const c = g.c, said = x => g.heard[x];
    if (c.play === 'dream') {
        // The same detail in the mouth of five people: whoever differs twice.
        const odd = Object.fromEntries(NPCS.map(x => [x, 0]));
        c.details.forEach((d, i) => { const other = NPCS.filter(x => said(x)[i].toLowerCase().includes(d.odd)), most = NPCS.filter(x => said(x)[i].toLowerCase().includes(d.common)); assert.deepEqual([other.length, most.length], [1, 4], d.ask); odd[other[0]]++; });
        return NPCS.filter(x => odd[x] > 1);
    }
    if (c.play === 'signs')
        return NPCS.filter(x => said(x).every((t, i) => t === c.a[x][i][0]));
    if (c.play === 'local') {
        const slips = x => said(x).filter((t, i) => t === c.a[x][i][1]).length;
        // Two things wrong, or nothing at all.
        assert.deepEqual(NPCS.map(slips).sort(), [0, 0, 0, 0, 2]);
        return NPCS.filter(x => slips(x) === 2);
    }
    if (c.play === 'rite') {
        const all = Strange.readings(g.story.said);
        assert.equal(all.length, 1);
        assert.deepEqual(all[0].order, g.story.order);
        return [all[0].liar];
    }
    // The three pages against each of the five: none fits them all, most fit one, and somebody comes close.
    const fits = x => g.story.pages.filter((page, i) => { assert.equal(said(x)[i], c.a[x][page]); return Strange.FITS[page].includes(x); }).length, score = NPCS.map(fits);
    assert.ok(Math.max(...score) === 2 && score.filter(Boolean).length >= 4, score.join());
    return ['gato'];
}

/** The booklet of the saucer: nobody reads it until the cat has had his Churu. */
// The booklet: every character has a sign of its own, and none of them is a letter anybody knows.
const { TEXT, SIGNS, html } = require('../src/runes.js'), written = new Set(TEXT.match(/[\u4e00-\u9fff]/g));
assert.deepEqual([...written].sort(), Object.keys(SIGNS).sort());
assert.equal(new Set(Object.values(SIGNS)).size, written.size);
assert.ok(!/undefined|[\u4e00-\u9fff]/.test(html()));
const pairs = new Set();
function fetchCat(g, ui, seed) {
    pairs.add([...g.story.odd[g.story.culprit]].sort().join());
    const P = (k, v) => g.P(k, v), { gato } = g.guests;
    assert.ok(g.story.step === 'cat' && ui.sheet.runes && ui.sheet.title === P('booklet') && g.diary()[0].sheet.runes);
    assert.ok(E.walkable(gato.x, gato.y) && far(gato, Strange.DISC) > 1);
    assert.equal(g.goal, P('goal_cat'));
    assert.equal(g.questions('bento').length, 0);
    ok(g.luNextText());
    if (seed % 2) {
        // With empty hands he only holds out a paw.
        to(g, () => gato); if (g.over) return;
        g.talkGuest('gato');
        assert.ok(!ui.open.options.some(o => o.label === P('cat_give')));
        choose(g, P('cat_show')); if (g.over) return;
        assert.equal(g.story.step, 'cat');
        ui.closeDialog();
    }
    to(g, () => g.ent.lu); if (g.over) return;
    g.talkLu();
    choose(g, P('churu_ask')); if (g.over) return;
    assert.ok(g.story.churu && !ui.open.options.some(o => o.label === P('churu_ask')));
    assert.equal(g.goal, P('goal_churu'));
    // The five are asked until somebody has seen him; two have.
    let place;
    const spots = tale('strange.cat_spots');
    for (const x of NPCS) {
        if (place || g.over) break;
        to(g, () => g.ent[x]); if (g.over) return;
        g.talk(x);
        choose(g, P('cat_ask')); if (g.over) return;
        place = spots.find(s => ui.open.text.toLowerCase().includes(s.toLowerCase()));
    }
    assert.ok(g.story.sighted.length === 2 && spots[g.story.spot].startsWith(place));
    to(g, () => gato); if (g.over) return;
    g.talkGuest('gato');
    choose(g, P('cat_give')); if (g.over) return;
    assert.ok(gato.fed && !g.diary()[0].sheet.runes && g.diary()[0].sheet.title === g.c.sheet.title);
    choose(g, P('cat_read'));
    assert.ok(!ui.sheet.runes);
}

/** The round piece of the second night: a Churu from the companion, and back to the cat. */
function fetchBall(g, ui, seed) {
    const P = (k, v) => g.P(k, v), { gato } = g.guests;
    if (seed % 2) {
        assert.equal(g.goal, P('goal_ball'));
        to(g, () => gato); if (g.over) return;
        g.talkGuest('gato');
        assert.ok(!ui.open.options.some(o => o.label === P('ball_give')));
        choose(g, P('ball_ask')); if (g.over) return;
        ui.closeDialog();
    }
    to(g, () => g.ent.lu); if (g.over) return;
    g.talkLu();
    choose(g, P('churu_ask')); if (g.over) return;
    assert.equal(g.goal, P('goal_ball_churu'));
    to(g, () => gato); if (g.over) return;
    g.talkGuest('gato');
    choose(g, P('ball_give')); if (g.over) return;
    assert.ok(g.hunted.every(i => i.how !== 'cat' || i.found) && gato.fed);
    choose(g, P('pieces_show'));
}

const ids = Object.keys(Strange.NIGHTS), tally = {};
assert.equal(ids.length, 6);
const chosen = ids.filter(id => !process.env.ONLY || id === process.env.ONLY);
assert.ok(chosen.length);
for (const [id, c] of Object.entries(Strange.NIGHTS).filter(([id]) => chosen.includes(id))) {
    assert.ok(Stories.STORIES.some(s => s.id === id) && !E.CASES.some(s => s.id === id));
    const cast = c.play === 'missing' ? [...NPCS, 'gato'] : NPCS;
    assert.deepEqual(Object.keys(c.reveal), c.play === 'missing' ? ['gato'] : NPCS);
    assert.deepEqual(Object.keys(c.a), cast);
    if (c.play === 'missing') {
        // It comes as a surprise: no text gives him away before he is named, nor to whoever loses.
        const quiet = [c.title, c.blurb, c.lead, c.hint, c.disc, ...c.clues.flatMap(q => [q.name, q.look, q.ask]), ...NPCS.flatMap(x => c.a[x]), ...Object.values(Strange.NIGHTS.homens.reveal),
            ...['goal_missing', 'done_missing', 'done_missing_again', 'thought_missing', 'page_rule', 'lead_page', 'lead_five', 'lu_say_missing', 'lu_say_again', 'wrong_sinais', ...['blackout', 'wrong', 'sanity', 'health'].map(k => `lost_${k}_sinais`)].map(k => tale('strange.' + k))];
        quiet.forEach(line => assert.ok(!/\b(gatos?|cats?|miau|meow|patas?|paws?|ronron\w*|purr\w*|cauda|tail|pequeno|small)\b/i.test(line), 'it gives him away: ' + line));
        assert.ok(c.clues.every(q => ok(q.look) === undefined) && c.a.gato.length === c.clues.length && NPCS.every(x => c.a[x].length === c.clues.length));
    }
    const t = tally[id] = { won: 0, played: 0, dark: 0, minutes: [], who: new Set() };
    for (let seed = 1; seed <= 20; seed++) for (const sure of [true, false]) {
        const ui = page();
        let g = Stories.create(id, ui);
        g.heard = {};
        g.start(seed * 104729 + 7);
        g.goLive(null, [0, 1, 2]);
        const again = () => { g.ui.closeDialog(); const s = g.save(); assert.ok(s); g = Stories.restore(id, ui, s); }, P = (k, v) => g.P(k, v);
        for (const k of ['context', 'open', 'open_hint', 'title']) ok(g.text(k));
        assert.equal(g.weather, c.kind === 'cult' ? 'fog' : 'clear');
        assert.ok(g.omen.kind === c.kind && g.omen.deep === 0);
        const cells = [...g.items.map(i => i.lands || i), ...NPCS.map(x => g.ent[x]), ...Object.values(g.guests).filter(o => o.here)];
        assert.equal(new Set(cells.map(o => g.k(o))).size, cells.length, 'two things on one cell');
        t.played++;
        if (c.kind === 'saucer') {
            to(g, () => Strange.DISC);
            assert.equal(g.questions('bento').length, 0);
            g.act(P('disc'));
            if (c.sheet) fetchCat(g, ui, seed);
            if (g.over) { t.dark++; continue; }
            assert.equal(g.story.step, 'gather');
        }
        again();
        // Things first when they are close, people as they come.
        for (let guard = 0; guard < 60 && !g.over; guard++) {
            ok(g.goal); ok(g.luNextText()); ok(g.nextLead()); ok(g.progress.text);
            const things = g.hunted.filter(i => !i.found && i.x != null), men = g.hunted.find(i => !i.found && i.how === 'men'), ball = g.hunted.find(i => !i.found && i.how === 'cat'), who = g.silent;
            if (!things.length && !men && !ball && !who.length) {
                if (g.complete) break;
                g.pay('wait');
                continue;
            }
            if (things.length) {
                const item = closest(g, things, i => i);
                to(g, () => item);
                if (g.over || item.found || item.x == null) continue;
                if (item.how === 'dig') { assert.ok(g.itemNear !== item, 'the buried one shows'); for (let n = 0; n < 3 && !item.found && !g.over; n++) g.sniff(); } else g.take(item);
                assert.ok(item.found || g.over || item.how === 'men', JSON.stringify([id, seed, item, g.p]));
            }
            else if (men) {
                to(g, () => g.guests.preto);
                if (g.over) break;
                g.talkGuest('preto');
                choose(g, P(seed % 2 && g.monster ? 'men_can' : 'men_sign'));
                assert.ok(men.found || g.over);
            }
            else if (ball) fetchBall(g, ui, seed);
            else {
                const x = closest(g, who, x => g.ent[x]);
                to(g, () => g.ent[x]);
                if (g.over) break;
                g.talk(x);
                if (g.story.forgot?.[x]) { assert.ok(!c.clues.some(q => ui.open.options.some(o => o.label === q.ask))); choose(g, P(g.news ? 'show_news' : 'insist')); }
                g.heard[x] = g.heard[x] || [];
                for (const { i, ask } of g.left(x)) if (!g.over) { choose(g, ask); g.heard[x][i] = ui.open?.text; }
                if (!g.over && seed % 4 === 0 && ui.open.options.some(o => o.label === g.witnessAsk(x))) choose(g, g.witnessAsk(x));
            }
            if (c.emi && seed % 3 === 0 && !g.over && g.guests.emi.here && !g.story.emi) {
                // Dr. Emi: what he vouches for is true, he is asked each thing once, and he does some good.
                assert.ok(g.story.friend !== g.story.culprit && !/\{/.test(g.callOf('emi')) && g.callOf('emi').length < 120);
                to(g, () => g.guests.emi);
                if (g.over) break;
                g.talkGuest('emi');
                for (const [ask] of c.emi.asks) if (!g.over) { choose(g, ask); assert.ok(!ui.open.options.some(o => o.label === ask)); }
                if (g.over) break;
                g.san = 40;
                choose(g, c.emi.calm[0]);
                assert.ok(g.over || g.san > 45, 'he calms nobody: ' + g.san);
                if (g.over) break;
                assert.equal(ui.open.options.some(o => o.label === c.emi.dark[0]), g.litCount() < 3);
                assert.ok(g.diary().some(d => d.lines.some(l => l[0] === nm('emi'))));
                t.emi = (t.emi || 0) + 1;
                again();
                assert.ok(g.guests.emi.here && g.story.emi.length === 5);
            }
            if (!g.over && guard % 5 === 0) again(), g.heard = g.heard || {};
            if (!g.over && g.en < 14 && g.monster) g.useItem('monster');
        }
        if (g.over) { t.dark++; ok(ui.result.title); ui.result.text.forEach(ok); continue; }
        const who = deduce(g);
        if (c.men) assert.deepEqual(NPCS.map(x => g.heard[x].filter((t, i) => t === c.a[x][i][0]).length).sort(), [0, 0, 1, 1, 3]);
        if (c.play === 'missing') {
            // He says nothing of himself, and nobody sends anyone to him; but he can be asked like the rest.
            assert.ok(!g.ui.logs.some(l => /\b(gato|cat)\b/i.test(l)), 'the square gives him away');
            assert.ok(!/\b(gato|cat)\b/i.test(g.nextLead() + g.luNextText()));
            if (seed % 2) {
                to(g, () => g.guests.gato); if (g.over) { t.dark++; continue; }
                g.talkGuest('gato');
                for (const q of g.questions('gato')) if (!g.over) choose(g, q.ask);
                if (g.over) { t.dark++; continue; }
                assert.ok(g.diary().some(d => d.lines.some(l => l[0] === nm('gato'))));
                ui.closeDialog();
            }
        }
        if (c.play !== 'rite') assert.equal(g.goal, P(c.men ? 'done_pieces' : 'done_' + c.play));
        assert.deepEqual(who, [g.story.culprit]);
        g.diary().forEach(s => { ok(s.title); s.lines.forEach(l => ok(l[1])); });
        const say = x => {
            if (c.play === 'rite') return choose(g, nm(x)), choose(g, P('sure_yes'));
            to(g, () => g.guests[x] || g.ent[x]);
            if (g.over) return;
            x === 'gato' ? g.talkGuest(x) : g.talk(x);
            if (g.story.forgot?.[x]) choose(g, P('insist'));
            if (!g.over) choose(g, P('accuse')), choose(g, P('sure_yes'));
        };
        if (c.play === 'rite') {
            walk(g, p => p.x >= 14 && p.x <= 19 && p.y >= 11 && p.y <= 15);
            if (g.over) { t.dark++; continue; }
            const read = order => { g.act(P('rite')); const names = c.pages; for (const i of order) choose(g, g.capital(names[i])); };
            if (!sure) { const san = g.san = 90; read([...g.story.order].reverse()); if (g.over) { t.dark++; continue; } assert.ok(g.san <= san - 15 && g.story.step === 'gather'); ui.closeDialog(); }
            read(g.story.order);
            if (g.over) { t.dark++; continue; }
            assert.equal(g.story.step, 'name');
        }
        if (!sure) {
            const wrong = NPCS.filter(x => x !== who[0]);
            g.san = 90;
            say(wrong[0]);
            if (g.over) { t.dark++; continue; }
            assert.ok(g.san <= 65 && g.story.cleared.length === 1);
            if (seed % 2) { if (c.play === 'rite') g.act(P('rite_name')); say(wrong[1]); assert.ok(g.over && !ui.result.win && ui.result.vision === (id === 'sinais' ? 'without' : c.kind === 'cult' ? 'rise' : 'tarp')); ui.result.text.forEach(ok); t.lost = (t.lost || 0) + 1; continue; }
            if (c.play === 'rite') g.act(P('rite_name'));
        }
        say(who[0]);
        if (g.over && !ui.result.win) { t.dark++; continue; }
        assert.ok(g.over && ui.result.win && ui.result.vision && ui.result.face === (id === 'sinais' ? 'gato' : who[0]) && ui.result.vision === ({ balao: 'hop', homens: 'call', sinais: 'leave' }[id] || 'calm'));
        if (id === 'sinais') assert.equal(ui.result.text.at(-1), c.coda[g.story.host]);
        ok(ui.result.title); ui.result.text.forEach(ok);
        t.won++; t.minutes.push(g.min); t.who.add(who[0]);
    }
    // Nothing done at all: the last lamp goes out, and the square shows it.
    const ui = page(), g = Stories.create(id, ui);
    g.start(5); g.goLive();
    for (let i = 0; i < 300 && !g.over; i++) { g.san = g.hp = 100; g.pay('wait'); }
    assert.ok(g.over && ui.result.why === 'blackout' && ui.result.text[0].length > 100 && g.omen.end === (c.kind === 'cult' ? 'rise' : id === 'sinais' ? 'without' : 'tarp'));
    for (const why of ['wrong', 'sanity', 'health']) { g.story.last = 'bento'; ok(g.ending(false, why).text[0]); }
    // The cat is there whatever happens, and the men come with the tarpaulin.
    if (c.kind === 'saucer') assert.ok(g.guests.gato.here && !!g.guests.preto === (id !== 'sinais') && far(g.guests.gato, Strange.DISC) < 6);
}
// The second and the third night by the line at the top alone: whoever it sends one to is there and has it to give, first in the list.
const led = { men: 0, done: 0 };
for (const id of ['homens', 'sinais'].filter(id => chosen.includes(id))) for (let seed = 1; seed <= 40; seed++) {
    const ui = page(), g = Stories.create(id, ui), P = (k, v) => g.P(k, v), seen = {};
    g.start(seed * 7919); g.goLive();
    to(g, () => Strange.DISC); g.act(P('disc'));
    for (let guard = 0; guard < 80 && !g.over && !(g.complete && !g.silent.length); guard++) {
        g.san = g.hp = g.en = 100;
        g.aimed = null;
        const lead = g.nextLead(), at = g.aimed && { x: g.aimed.x, y: g.aimed.y }, first = () => ui.open.options[0], why = JSON.stringify([seed, g.min, lead, at]);
        ok(lead);
        if (!at) {
            // Nobody in particular: anybody who has not been asked about the cat, or about the rest.
            const cat = g.courting, x = NPCS.find(x => g.story.forgot?.[x] || (cat ? !g.story.catAsked.includes(x) : g.left(x).length));
            assert.ok(x, why);
            to(g, () => g.ent[x]); if (g.over) break;
            g.talk(x);
            if (g.story.forgot?.[x]) choose(g, P(g.news ? 'show_news' : 'insist'));
            else choose(g, cat ? P('cat_ask') : g.left(x)[0].ask);
            continue;
        }
        to(g, () => at); if (g.over) break;
        // The night went on during the walk: the line may say something else by now.
        g.aimed = null; g.nextLead();
        if (!g.aimed || far(g.aimed, at) > 0) continue;
        const guest = ['preto', 'preto2', 'gato'].find(x => g.guests[x] && far(g.guests[x], at) === 0), x = NPCS.find(x => far(g.ent[x], at) === 0), item = g.hunted.find(i => !i.found && i.x === at.x && i.y === at.y);
        if (item) { if (item.how === 'dig') g.sniff(); else g.take(item); seen.item = 1; }
        else if (guest) {
            g.talkGuest(guest); assert.ok(ui.open && first().hot, why);
            if (guest === 'gato') choose(g, P('ball_give')); else first().fn();
            seen[guest === 'gato' ? 'cat' : 'men'] = 1;
        }
        else if (far(g.ent.lu, at) === 0) { g.talkLu(); choose(g, P('churu_ask')); seen.lu = 1; }
        else {
            assert.ok(x, why);
            g.talk(x);
            assert.ok(first().hot && first().label !== P('cat_ask'), why + first().label);
            if (!g.story.forgot?.[x] && g.witnessItem?.witness === x) { assert.equal(first().label, g.witnessAsk(x), why); seen.witness = 1; }
            first().fn();
        }
        ui.closeDialog();
    }
    assert.ok(g.over || g.complete && !g.silent.length, 'the line at the top leads nowhere: ' + JSON.stringify([seed, g.min, g.nextLead()]));
    if (!g.over) assert.ok(seen.witness && (id === 'sinais' ? !seen.cat : seen.lu && seen.cat), JSON.stringify([seed, seen]));
    led.men += seen.men || 0; led.done += !g.over && id === 'homens';
}
if (chosen.includes('homens')) assert.ok(led.men >= 5 && led.done >= 30, JSON.stringify(led));
if (process.env.WHY) console.log(tally, led);
for (const [id, t] of Object.entries(tally)) assert.ok(t.who.size === (id === 'sinais' ? 1 : 5) && t.won >= 22, `${id}: ${JSON.stringify({ ...t, who: [...t.who] })}`);
if (chosen.includes('balao')) assert.ok(pairs.size >= 5, 'always the same two mistakes: ' + [...pairs]);
console.log(`PASS: strange nights (${language}): ${chosen.length} of ${ids.length} stories, one answer each; ` + Object.entries(tally).map(([id, t]) => `${id} ${t.won}/${t.played - (t.lost || 0)} in ${Math.round(Math.min(...t.minutes))}-${Math.round(Math.max(...t.minutes))} min`).join(', ') + '.');
