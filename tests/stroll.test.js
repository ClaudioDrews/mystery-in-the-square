/* Mystery 0, the walk: nothing to solve or to lose, the real clock until midnight, and only talk. */
const assert = require('node:assert/strict');
const Localization = require('../src/localization.js'), E = require('../src/engine.js'), Game = require('../src/game.js'), Stories = require('../src/stories.js'), Stroll = require('../src/stroll.js');
const { language, tale } = Localization, ID = Stroll.ID;
const bad = /[{}]|undefined|null|NaN/, crime = language === 'en' ? /murder|killer|culprit|blackout|victim/i : /assassin|culpad|apag(ão|ões)|v[ií]tima/i;
assert.ok(!Stories.STORIES.some(s => s.id === ID) && Stories.STROLL.id === ID, 'on the shelf, not in the draw');
let lines = 0, wet = 0;
for (const lead of ['claudio', 'lu']) {
    Localization.lead = lead;
    Game.load?.();
    const made = (seed = 7) => {
        const said = [], ui = { log(t) { said.push(t); }, update() {}, closeDialog() { this.last = null; }, dialog(d) { this.last = d; }, end(r) { this.result = r; }, freeAsk() {} };
        const g = Stories.create(ID, ui);
        g.start(seed);
        g.goLive();
        return { g, ui, said };
    };
    const good = text => { assert.ok(text && !bad.test(text) && !crime.test(text), text); lines++; };
    for (let seed = 1; seed <= 60; seed++) {
        const { g, ui, said } = made(seed);
        assert.equal(g.weather, 'clear');
        assert.ok(!g.items.length && !Object.keys(g.guests).length, 'nothing on the ground, nobody of a case');
        const rains = g.forecast.length > 0, before = [g.hp, g.san, g.en];
        wet += rains;
        if (rains) assert.equal(g.forecast.at(-1).sky, 'clear', 'the rain passes');
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) g.move(dx, dy);
        assert.equal(g.min, 0, 'steps take no time');
        for (let i = 0; i < Stroll.MIDNIGHT * 6 - 1; i++) { g.tick(10); g.idle(); }
        assert.ok(!g.over && !E.QUADS.some(q => g.isDark(q)), 'no lamp goes out');
        assert.equal(g.clock, '23:59');
        assert.deepEqual([g.hp, g.san, g.en], before, 'nothing wears anybody out');
        g.tick(60, true);
        assert.ok(!g.over, 'midnight waits for a conversation');
        g.tick(1);
        assert.ok(g.over && g.clock === '00:00' && ui.result.win);
        [ui.result.title, ...ui.result.text].forEach(good);
        said.forEach(t => assert.ok(!bad.test(t), t));
    }
    // Neither what is said in passing nor any answer belongs to a night with a case.
    const night = language === 'en' ? /blackout|footprint|crimes? |this case|back to work|lights failing|when this is over/i : /apag(ão|ões)|pegada|crimes? |este caso|ao trabalho|luzes falhando|quando isso acabar/i;
    for (let seed = 1; seed <= 12; seed++) {
        const { g } = made(seed), heard = new Set();
        for (let i = 0; i < 4000; i++) { g.luStroll(); if (g.chatter) heard.add(g.chatter.text); }
        for (let i = 0; i < 40; i++) heard.add(g.luWorry()).add(g.luGreeting());
        for (const x of [...E.NPCS, 'lu']) for (const t of [...Stroll.SUBJECTS, 'unknown']) for (let i = 0; i < 9; i++) if (x !== 'lu' || t !== 'love') heard.add(g.smallTalk(x, t));
        assert.ok(heard.size > 100);
        for (const t of heard) { good(t); assert.ok(!night.test(t), t); }
    }
    assert.equal(made().g.text('open'), tale(lead === 'lu' ? 'stroll.open_me' : 'stroll.open').replace('{lu}', Game.nm('lu')));
    // Everybody has something to say, and none of it is about a crime.
    const { g, ui } = made(), free = Localization.t('game.free_conversation_1377');
    for (const x of [...E.NPCS, 'lu']) {
        g.p = { ...g.ent[x] };
        x === 'lu' ? g.talkLu() : g.talk(x);
        for (let i = 0; i < 30; i++) {
            assert.equal(ui.last.who, x);
            assert.ok(!bad.test(ui.last.text) && ui.last.options.at(-1).leave && ui.last.options.every(o => !o.cost), ui.last.text);
            lines++;
            const o = ui.last.options.filter(o => !o.leave && o.label !== free);
            o[i % o.length].fn();
        }
        g[x === 'lu' ? 'luDiscuss' : 'askFree'](x === 'lu' ? 'Pelotas' : x, language === 'en' ? 'Do you like this square?' : 'Gostas desta praça?');
    }
    for (const [x, name] of Object.entries({ ...Game.VISITORS, ...Stroll.PASSERS })) {
        g.visitorNear(name);
        g.nearby().find(o => o.id === 'visitor').fn();
        for (let i = 0; i < 14; i++) { good(ui.last.text); const o = ui.last.options.filter(o => !o.leave); o[i % o.length].fn(); }
        assert.equal(ui.last.who, x);
        if (lead === 'lu' && language === 'pt-BR') assert.ok(!/meu filho/.test(ui.last.text));
    }
    g.visitorNear('');
    for (const name of Object.values(Game.GHOSTS)) {
        g.ghostNear(name);
        g.nearby().find(o => o.id === 'ghost').fn();
        for (let i = 0; i < 8; i++) { good(ui.last.text); ui.last.options[0].fn(); }
    }
    // The trees: every line is there for either lead, fits, and is reached by talking.
    const { trees } = Localization.walk, partner = lead === 'lu' ? 'claudio' : 'lu', other = lead === 'lu' ? 'lu' : 'claudio';
    for (const [x, { greetings, start, nodes }] of Object.entries(trees).filter(([x]) => x !== other)) {
        const who = x === partner ? 'lu' : x, asks = new Set(), reached = new Set();
        greetings.forEach(t => good(g.said({ text: t }, 'text')));
        const visit = id => { if (reached.has(id)) return; reached.add(id); assert.ok(nodes[id], `${x}.${id}`); (nodes[id].next || []).forEach(visit); };
        start.forEach(visit);
        assert.deepEqual([...reached].sort(), Object.keys(nodes).sort(), x + ': nothing out of reach');
        for (const [id, node] of Object.entries(nodes)) {
            const ask = g.said(node, 'ask'), text = g.said(node, 'text');
            good(ask);
            good(text);
            assert.ok(ask.length < 76 && text.length < 220, `${x}.${id} fits`);
            asks.add(ask);
            if (lead === 'lu' && language === 'pt-BR') assert.ok(!/meu filho|o senhor (é|está|faz|encontrou) /i.test(text), `${x}.${id}: ${text}`);
        }
        // Talking on takes one through all of it; of the rumours, only the one of the night.
        const heard = new Set(), day = made(3), talk = () => {
            if (who === 'lu') { day.g.p = { ...day.g.ent.lu }; return day.g.talkLu(); }
            if (E.NPCS.includes(who)) { day.g.p = { ...day.g.ent[who] }; return day.g.talk(who); }
            if (Game.GHOSTS[who]) { day.g.ghostNear(Game.GHOSTS[who]); return day.g.talkGhost(); }
            day.g.visitorNear(Game.VISITORS[who] || Stroll.PASSERS[who]);
            day.g.talkVisitor();
        };
        talk();
        assert.ok(day.g.roleOf(who) !== undefined);
        const taken = {};
        for (let i = 0; i < 600; i++) {
            const o = day.ui.last.options.filter(o => asks.has(o.label)).sort((a, b) => (taken[a.label] || 0) - (taken[b.label] || 0))[0];
            assert.ok(o && day.ui.last.options.at(-1).leave, x);
            taken[o.label] = (taken[o.label] || 0) + 1;
            heard.add(o.id);
            o.fn();
        }
        const silent = Object.keys(nodes).filter(id => !heard.has(id)), rumours = silent.filter(id => Stroll.RUMOURS.includes(id));
        assert.equal(rumours.length, who === 'lu' ? 3 : 0, x);
        if (who !== 'lu') assert.deepEqual(silent, [], x);
        else assert.ok(silent.every(id => rumours.some(r => r.split('_')[0] === id.split('_')[0])), silent.join());
        // Nobody praises a clear sky in the rain.
        const clear = trees[x].clear;
        if (clear) {
            day.g.setSky('rain');
            for (const id of clear.start || []) assert.ok(!day.g.starts(who).includes(id));
            for (const i of clear.greetings || []) for (let n = 0; n < 9; n++) assert.notEqual(day.g.welcome(who), day.g.said({ text: greetings[i] }, 'text'));
        }
    }
    // Antônio has the author, a few questions and himself to talk about at each monument, once.
    assert.deepEqual(Object.keys(g.guide), Stroll.WORKS);
    for (const id of Stroll.WORKS) {
        const [name, says, opening] = tale('stroll.work_' + id), asks = tale(`stroll.work_${id}_ask`), tells = tale(`stroll.work_${id}_tell`);
        assert.equal(asks.length, tells.length, id);
        [name, says, opening, ...asks, ...tells].forEach(good);
        assert.ok(says.length < 100 && [opening, ...tells].every(t => t.length < 420), id + ' fits');
        assert.equal(g.guide[id], says);
        g.guideCame(id);
        g.ghostNear('Antônio');
        assert.ok(!(id in g.guide), 'only once');
        assert.equal(g.ghost, 'antonio');
        g.p = { ...g.ent.lu };
        assert.equal(g.nearby()[0].id, 'ghost', 'he goes before Lu');
        g.act();
        assert.ok(ui.last.who === 'antonio' && ui.last.text === opening && ui.last.options.at(-1).leave);
        for (const told of tells) { ui.last.options[0].fn(); assert.equal(ui.last.text, told); }
        assert.equal(ui.last.options.length, 2, 'himself and goodbye are left');
        for (let i = 0; i < 4; i++) { ui.last.options[0].fn(); good(ui.last.text); }
        assert.deepEqual(g.diary()[0].lines.at(-1), [name, [opening, ...tells].join(' ')]);
        g.ghostNear('');
    }
    assert.equal(g.roleOf('antonio'), tale('stroll.antonio_role'));
    // The Coronel judges and answers until the Exu has come for him; then he is gone for the night.
    const c = g.coronel;
    [...c.you, ...c.them, c.fright, c.exu].forEach(t => { good(t); assert.ok(t.length < 100, t); });
    g.coronelScene('come');
    g.ghostNear('Coronel');
    g.act();
    good(ui.last.text);
    for (const told of tale('stroll.coronel_tell')) { ui.last.options[0].fn(); assert.equal(ui.last.text, told); good(told); }
    assert.ok(ui.last.who === 'coronel' && ui.last.options.length === 1 && ui.last.options[0].leave);
    g.visitorNear('Mãe Noemia');
    g.talkVisitor();
    assert.ok(!ui.last.options.some(o => o.label === tale('stroll.noemia_exu_ask')), 'nothing to ask yet');
    g.coronelScene('crack');
    assert.ok(!g.ghost && g.coronel, 'nobody talks to him now');
    g.coronelScene('exu');
    g.coronelScene('gone');
    assert.ok(g.coronel === null && g.lu.aside.text === tale('stroll.coronel_lu'));
    g.talkVisitor();
    // Zé Pilintra dances once, and Mãe Noemia knows him.
    const { talk, ...rest } = g.ze;
    [...Object.values(rest), ...Object.values(talk).flat().map(t => t[1])].forEach(t => { good(t); assert.ok(t.length < 95, t); });
    // Every line has its speaker, and there is time for all of them while he dances (LONG in square/ze.gd).
    const lasts = part => talk[part].reduce((s, [who, line]) => s + 1.65 + 0.042 * line.length, 0);
    assert.deepEqual(Object.values(talk).map(t => t.map(x => x[0][0]).join('')), ['clclcl', 'zlczlclzcl', 'clcl']);
    assert.ok(lasts('first') < 24.4 && lasts('second') < 41.5, `${lasts('first')} ${lasts('second')}`);
    for (const what of ['come', 'dance', 'petals', ...Object.entries(talk).flatMap(([part, t]) => t.map((x, i) => `say:${part}:${i}`)), 'gone']) g.zeScene(what);
    assert.equal(g.ze, null);
    g.talkVisitor();
    // Orlanda passes in black without stopping, comes back as a Miss, and Mãe Noemia knows her too.
    const all = x => typeof x === 'string' ? [x] : typeof x === 'object' && x ? Object.values(x).flatMap(all) : [], m = g.miss;
    all({ ...m, talk: 0 }).concat(Object.values(m.talk).flat().map(t => t[1])).forEach(t => { good(t); assert.ok(t.length < 95, t); });
    assert.deepEqual(Object.values(m.talk).map(t => t.map(x => x[0][0]).join('')), ['ocococo', 'lolcolcloo', 'lclcl', 'lolo', 'lclol']);
    g.missScene('come');
    g.ghostNear('Miss Orlanda');
    assert.ok(!g.nearby()[0].label.includes('Miss'), 'no title yet');
    ui.last = null;
    g.talkGhost();
    g.talkGhost();
    assert.ok(ui.last === null && g.miss.hails === 2 && !g.miss.passed, 'she has no time to talk');
    g.missScene('passed');
    assert.ok(g.miss.passed);
    for (const what of ['out', 'lambe', 'flash', ...Object.entries(m.talk).flatMap(([part, t]) => t.map((x, i) => `say:${part}:${i}`))]) g.missScene(what);
    g.talkGhost();
    good(ui.last.text);
    good(g.roleOf('orlanda'));
    assert.equal(ui.last.options.some(o => o.label.includes('Cláudio')), Localization.lead === 'lu', 'nobody asks about themselves by name');
    for (let i = 0; i < 5; i++) { ui.last.options[0].fn(); good(ui.last.text); }
    assert.equal(ui.last.options.length, 1, 'all asked');
    g.missScene('gone');
    g.ghost = null;
    assert.equal(g.miss, null);
    g.talkVisitor();
    for (let i = 0; i < 3; i++) { ui.last.options.find(o => o.label === tale('stroll.noemia_miss_ask')).fn(); good(ui.last.text); }
    for (let i = 0; i < 3; i++) { ui.last.options.find(o => o.label === tale('stroll.noemia_ze_ask')).fn(); good(ui.last.text); }
    for (let i = 0; i < 3; i++) { ui.last.options.find(o => o.label === tale('stroll.noemia_exu_ask')).fn(); good(ui.last.text); }
    g.visitorNear('');
    g.nearby = () => [];
    ui.log = t => { ui.logged = t; };
    g.act();
    assert.ok(/Christopher/.test(ui.logged), 'with nobody around there is the dog');
    delete g.nearby;
    assert.ok(g.nearby().every(o => o.id !== 'examine' && !o.cost));
    assert.deepEqual([g.min, g.san], [0, 78]);
    // It is saved and taken up again.
    g.tick(90);
    const back = Stories.restore(ID, ui, g.save());
    assert.ok(back.stroll && back.min === g.min && back.failing === null && back.nextLead() === tale('stroll.goal'));
    assert.deepEqual([Object.keys(back.guide), back.diary()[0].lines.length], [[], Stroll.WORKS.length], 'he remembers where he has been');
    assert.equal(back.coronel, null, 'and the Coronel does not come twice');
    assert.equal(back.ze, null, 'nor does Zé');
    assert.equal(back.miss, null, 'nor the Miss');
    back.tick(5);
    assert.ok(back.min > g.min);
}
assert.ok(wet > 12 && wet < 50, `some rain: ${wet} of 120`);
// Whoever comes from the cases has six lines and the weather in both languages. Seu Platão does not come.
const all = require('../square/lines.json');
const placed = require('node:fs').readFileSync(require('node:path').join(__dirname, '../square/guide.gd'), 'utf8');
for (const id of Stroll.WORKS) assert.ok(placed.includes(`"${id}": [`), id + ' has its place in the square');
for (const book of [all, all.en]) for (const name of Object.keys(Stroll.FIGURES)) {
    assert.ok(new Set(book[name]).size === 6, name);
    for (const sky of ['clear', 'drizzle', 'rain']) assert.ok(book.sky[sky][name], `${name}: ${sky}`);
}
assert.ok(!Object.values(Stroll.FIGURES).includes('catador'));
// The walk has balloons of its own, the same people in both languages; the cases keep theirs.
assert.deepEqual(Object.keys(all.walk), Object.keys(all.en.walk));
for (const book of [all, all.en]) for (const [name, own] of Object.entries(book.walk)) {
    assert.ok(book[name] && !book[name].includes(own.at(-1)) && new Set(own).size === own.length, name);
    own.forEach(t => assert.ok(t.length < 150 && !crime.test(t) && !/investiga/i.test(t), t));
}
// And in a case nobody speaks from the trees of the walk.
{
    const ui = { log() {}, update() {}, closeDialog() {}, dialog(d) { this.last = d; }, end() {} }, g = new Game.Game(ui);
    g.start('WALK', 'mvp', null, E.CASES[0].id);
    const own = new Set(Object.values(Localization.walk.trees).flatMap(t => [...t.greetings, ...Object.values(t.nodes).flatMap(n => [n.text, n.ask])]));
    for (const x of E.NPCS) {
        g.p = { ...g.ent[x] };
        g.menuNPC(x);
        assert.ok(!own.has(ui.last.text) && !ui.last.options.some(o => own.has(o.label)), x);
    }
}
console.log(`PASS: the walk (${language}): ${lines} lines without a crime, rain on ${wet} of 120 nights.`);
