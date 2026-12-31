/* Player-visible contracts shared by both languages and renderers. */
const assert = require('node:assert/strict');
const E = require('../src/engine.js');
const { Game } = require('../src/game.js');
const S = require('../src/stories.js');
const C = require('../src/campaigns.js');
const L = require('../src/localization.js');
const ui = {
    dialog(d) { this.last = d; }, log(){}, update(){}, closeDialog(){this.last = null;},
    end(){}, paper(){}, scene(){}, arrow: (dx, dy) => ' ' + (dy < 0 ? '↑' : '↓'),
};
const choose = label => {
    const opt = ui.last.options.find(o => o.label === label);
    assert.ok(opt, label);
    return opt.fn();
};
const lead = g => {
    const text = g.nextLead();
    assert.ok(text && !/undefined|\{\w+\}|NaN|\[object/.test(text), g.w.scenario.id + ' ' + text);
};
for (const c of E.CASES) {
    const scene = L.interview(c.id);
    for (const k of ['ask','answer','trust','press','after','silence']) assert.ok(scene[k]?.trim(), c.id + '/' + k);
    let g = new Game(ui);
    g.start(4242, 'mvp', null, c.id);
    g.goLive();
    lead(g);
    const [guest] = E.CAST[c.id];
    g.menuGuest(guest);
    choose(scene.ask);
    assert.equal(ui.last.text, scene.answer);
    assert.ok(!ui.last.options.some(o => o.label === scene.ask));
    const saved = g.save();
    for (const choice of ['trust','press']) {
        g = Game.load(ui, saved);
        g.menuGuest(guest);
        choose(scene[choice]);
        assert.equal(ui.last.text, choice === 'trust' ? scene.after : scene.silence);
        assert.ok(!ui.last.options.some(o => [scene.trust,scene.press,scene.ask].includes(o.label)));
        const x = g.w.informants[0];
        g.talk(x);
        assert.ok(!g.has('vis'));
        g.sniff(x);
        assert.ok(!g.has('snf'));
        g.asked[x].self = true;
        g.menuNPC(x);
        const ask = L.t('field.trust_' + x);
        assert.equal(ui.last.options.some(o => o.label === ask), choice === 'trust');
        if (choice === 'trust') {
            choose(ask);
            assert.ok(g.dealt[x] && g.keyGot[x]);
            assert.ok(!ui.last.options.some(o => o.label === ask));
        }
        g.menuMore(x);
        assert.ok(!ui.last.options.some(o => o.label === g.qtext(x, 'self')));
        lead(g);
    }
}
for (const [seed,id] of [[655596080,'teatro'],[1361408047,'farmacia']])
    assert.ok(new Game(ui).start(seed,'advanced',null,id).proof);
for (const {id} of S.STORIES) {
    const g = S.create(id, ui);
    g.start(4242);
    g.goLive(null, [1,3,7]);
    lead(g);
    if (['quarta','favores','joia','tenda'].includes(id)) {
        if (id === 'tenda') g.pitch('monu');
        const prop = g.omen.table || g.omen.tent, edge = g.guests.carmen;
        // The props stand on lawns chosen on the painting, and she is beside them.
        assert.ok(C.LAWNS[id === 'tenda' ? 'tent' : 'table'].some(([x, y]) => x === prop.x && y === prop.y));
        assert.ok(E.walkable(edge.x,edge.y));
        const steps = Math.abs(prop.x-edge.x)+Math.abs(prop.y-edge.y);
        assert.ok(steps >= 1 && steps <= (id === 'tenda' ? 2 : 1));
    }
    if (id === 'amarelo') {
        g.story.king = { side: 1, away: 0, stare: 0 };
        const { arrow } = ui;
        ui.arrow = dx => dx < 0 ? '→' : '←'; // The painted map runs right to left.
        assert.ok(g.nextLead().includes('→'));
        ui.arrow = arrow;
        const san = g.san;
        g.p = { x: E.W - 1, y: 8 };
        g.move(1, 0);
        assert.equal(g.san, san);
        // Passing somebody lands two cells away: towards him it is still looking, and away from him it counts both.
        const free = (x, y) => E.walkable(x, y) && !g.occupied(true).has(x + ',' + y);
        const jump = dx => {
            for (let y = 0; y < E.H; y++)
                for (let x = 2; x < E.W - 2; x++)
                    if (free(x, y) && free(x + dx, y)) {
                        g.p = { x, y };
                        return g.move(dx, 0);
                    }
        };
        const { cold } = g.story;
        g.story.king = { side: 1, away: 1, stare: 0 };
        jump(2);
        assert.equal(g.story.cold, cold + 1);
        assert.equal(g.story.king.away, 0);
        jump(-2);
        assert.equal(g.story.king.away, 2);
    }
    if (id === 'mestre') {
        const i = g.hunted.find(i => i.how === 'ground');
        g.talk(i.witness);
        choose(L.t('field.witness_' + i.witness));
        choose(L.t('field.offer_' + i.witness));
        assert.ok(i.found);
        assert.equal(ui.last.who, 'emi');
        assert.equal(ui.last.text, g.X('test_' + i.clue));
        ui.last.options[0].fn();
        assert.equal(g.story.rolls.length, 1);
        assert.ok(ui.last.text.includes(g.c.outcomes[i.clue][+!g.story.wins]));
    }
    if (id === 'maranhao') {
        g.p = { x: 17, y: 16 };
        g.advance(4);
        assert.equal(g.step, 'gather');
        assert.deepEqual(S.restore(id,ui,g.save()).pagesToRead, [g.X('gone'), g.X('gone_dog')]);
        g.pagesToRead.length = 0;
        for (const i of g.hunted) {
            g.talk(i.witness);
            choose(L.t('field.witness_' + i.witness));
            choose(L.t('field.offer_' + i.witness));
            if (!g.complete) assert.equal(ui.last.text, g.clueText(i));
        }
        assert.equal(ui.last.text, g.X('who_text'));
        choose(g.X('who_mafia'));
        assert.ok(g.step === 'meet' && g.nextLead().startsWith(g.X('goal_meet')));
        choose(g.X('meet_read'));
        assert.ok(g.step === 'deal' && g.nextLead().startsWith(g.X('goal_read')));
        for (const k of g.story.clauses) g.story.seen[k] = true;
        lead(g);
    }
    if (id === 'jarras') {
        for (const x of E.NPCS) {
            g.talk(x);
            choose(g.c.t['npc.' + x][0]);
            choose(g.c.t['self.' + x][0]);
            assert.equal(g.subjects(x).length, 0);
        }
    }
    if (id === 'sapos') {
        // Resolve every claim through conversation alone, even after an unsuccessful approach.
        for (const n of [0, 1, 2, 3]) {
            g.menuGuest('samman');
            assert.equal(ui.last.text, g.c.claims[n]);
            // Whom to ask comes from what she lets slip, and the goal names nobody.
            const { who, ask, says, tell } = g.c.witness[n];
            assert.equal(g.hint, 'probe');
            lead(g);
            g.talk(who);
            assert.ok(!ui.last.options.some(o => o.label === ask));
            g.menuGuest('samman');
            choose(g.c.probes[n].ask[0]);
            assert.equal(g.hint, 'ask');
            assert.equal(g.nextLead(), g.X('goal_ask'));
            assert.ok(g.pages()[0].lines.some(([name]) => name === g.X('d_slip')));
            g.talk(who);
            choose(ask);
            choose(says[1]);
            choose(ask);
            assert.ok(!ui.last.options.some(o => o.label === says[1]));
            choose(says[0]);
            assert.equal(g.hint, 'show');
            g.menuGuest('samman');
            choose(tell);
            assert.ok(g.sceneBusy);
            g.pagesToRead.length = 0;
        }
        assert.equal(g.step, 'truth');
        assert.equal(g.have.length, 0);
    }
    g.pagesToRead = [];
    g.sceneLines(['A','B']);
    assert.deepEqual(S.restore(id,ui,g.save()).pagesToRead,['A','B']);
}
const base = new Game(ui);
base.start(4);
const save = base.save();
let seen = 0;
for (let i = 0; i < 100; i++) {
    const g = Game.load(ui, save);
    g.scatter([4,7], () => i / 100);
    g.scatter([7], () => 0);
    const extra = g.items.filter(o => g.isFind(o));
    assert.ok(extra.length <= 1);
    seen += extra.length;
}
assert.equal(seen,25);
base.goLive(null,[1,2],true);
assert.ok(!base.items.length);
console.log('PASS: interviews, testimony, challenge seeds, leads, props, witnesses, scene saves and finds ('+L.language+')');

// Exercise the actual dialogue callbacks, including the asynchronous local voice.
async function conversations() {
    const { VOICES, nm } = require('../src/game.js');
    for (const c of E.CASES) {
        const g = new Game(ui);
        g.start(23, 'mvp', null, c.id);
        g.goLive();
        const story = L.story(c.id), { who, ask, answer } = story.inquiry;
        assert.ok(E.NPCS.includes(who));
        for (const [i, x] of E.NPCS.entries()) {
            if (story.personal) assert.equal(g.w.secret[x], c.secrets[i]);
            assert.notEqual(g.qtext(x, 'scene'), g.qtext(x, 'other'));
            assert.ok(g.qtext(x, 'scene').includes(g.w.time));
        }
        g.p = { ...g.ent[who] };
        g.talk(who);
        assert.ok(!ui.last.options.some(o => o.label === ask));
        g.interview = 'press';
        g.take(g.items.find(i => i.id === 'case'));
        assert.ok(g.nextLead().includes(nm(who)));
        g.menuNPC(who);
        choose(ask);
        assert.equal(ui.last.text, answer);
        assert.ok(g.cards.some(c => c.k === 'note' && c.text === answer));
        assert.ok(!g.has('vis') && !g.has('claim'));
        assert.ok(!Game.load(ui, g.save()).paperLead);
        choose(g.qtext(who, 'victim'));
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(ui.last.text, story.says[who]);
        assert.ok(!ui.last.options.some(o => o.label === ask || o.label === g.qtext(who, 'victim')));
        choose(g.qtext(who, 'self'));
        await new Promise(resolve => setImmediate(resolve));
        assert.ok(g.has('vis') && g.has('claim'));
        assert.ok(ui.last.options.some(o => o.label === L.t('field.trust_' + who)));
        g.menuMore(who);
        choose(VOICES[who].topic);
        await new Promise(resolve => setImmediate(resolve));
        assert.ok(VOICES[who].banter.includes(ui.last.text));
        assert.ok(!g.busy);
    }
    console.log('PASS: document leads, private conversations and local replies (' + L.language + ')');
}
async function interruptions() {
    const play = (id, screen = ui) => {
        const g = id ? S.create(id, screen) : new Game(screen);
        g.start(23);
        g.goLive();
        return g;
    };
    const log = [];
    const tale = play('sundial', { ...ui, log: text => log.push(text) });
    tale.p = { ...tale.ent.bento };
    tale.ent.lu = { ...tale.p };
    Object.assign(tale.lu, { with: 'bento', lines: ['first line', 'second line'] });
    tale.w.blackout[E.NODES[tale.npcNode.lu].q] = .1;
    await tale.listenAmbient();
    assert.equal(tale.min, 1);
    assert.equal(tale.lu.lines, null);
    assert.ok(log.at(-2).endsWith('first line') && log.at(-1).endsWith('second line'));

    const favours = play('favores');
    favours.min = 10;
    favours.menuGuest('carmen');
    choose(favours.X('refuse'));
    assert.equal(favours.story.done, 1, 'the same favour cannot expire and be refused twice');

    {
        const g = play('homens', { ...ui });
        let shown;
        g.ui.update = () => { shown = g.hunted[0].x != null; };
        assert.ok(g.hunted[0].x != null);
        // The men in black only start once the saucer has been looked at.
        g.story.step = 'gather';
        g.advance(11);
        assert.equal(shown, false, 'the object must change on screen without another step');
    }
    const men = play('homens');
    const item = men.hunted[0];
    men.min = 10;
    men.story.step = 'gather';
    men.story.told[item.witness] = true;
    men.menuNPC(item.witness);
    choose(L.t('field.offer_' + item.witness));
    assert.equal(item.how, 'men');
    assert.equal(ui.last, null, 'close the offer when the item has been stolen');
    const round = play('firma');
    for (let leg = 0; leg < 4; leg++) round.record(leg, 'seen');
    assert.equal(round.known.length, 4);
    assert.ok(round.tally.endsWith('4/4'));
    const jars = play('jarras');
    jars.visitor = 'noemia';
    jars.isle = true;
    const back = S.restore('jarras', ui, jars.save());
    assert.ok(!back.visitor && !back.isle);
    const dress = play('vestido');
    dress.p = { x: 14, y: 16 };
    assert.deepEqual(dress.hints, dress.benchSays());
    assert.ok(tale.reply('lu', 'Seu Bento?'));
    const dial = play('sundial');
    dial.ghostNear('Atriz');
    dial.talkGhost();
    dial.talkGhost();
    assert.equal(ui.last.text, L.t('game.ghost_atriz_3'));

    const g = play(null, { ...ui, talking: () => 'bento', active: () => false });
    const witness = { ...g.ent.bento };
    g.blackout(E.NODES[g.npcNode.bento].q);
    assert.deepEqual(g.ent.bento, witness, 'the speaker stays within reach');
    g.overhead = true;
    g.voice = async (...args) => args.at(-1);
    g.ent.bento = { ...g.p };
    g.ent.fiscal = { ...g.p };
    const pair = g.nearbyPair();
    const pending = g.listenAmbient();
    assert.equal(g.nearbyPair(), null);
    assert.ok(!Game.load(ui, g.save()).ambientHeard.has(pair.key));
    await pending;
    assert.ok(!g.ambientHeard.has(pair.key), 'discard a late reply after changing games');
    console.log('PASS: interruptions, timed events, proximity and dialogue (' + L.language + ')');
}
interruptions().then(conversations).catch(e => { console.error(e); process.exitCode = 1; });
