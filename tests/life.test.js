'use strict';
/** The life of the square in the crimes: guests, interviews, papers, ghosts, finds and talk are all there, and none of
 *  them says anything of the case or changes whom the player can rule out. */
const assert = require('node:assert/strict');
const E = require('../src/engine.js'), Clear = require('../src/clear.js'), Stories = require('../src/stories.js'), Localization = require('../src/localization.js');
const { NPCS } = E, { language, t: L, tale: T } = Localization;
const page = () => { const ui = { logs: [], log(t) { this.logs.push(t); }, update() {}, closeDialog() { this.open = null; }, dialog(d) { this.open = d; }, end(r) { this.ended = r; }, active: () => true, paper(p) { this.sheet = p; }, read() {}, freeAsk(x) { this.asked = x; } }; return ui; };
const ok = t => assert.ok(typeof t === 'string' && t && !/undefined|\[object|\{\w+\}/.test(t), t);
const fresh = g => { g.hp = g.san = g.en = 100; for (const q of E.QUADS) g.w.blackout[q] = g.min + 500; };
const tick = () => new Promise(r => setImmediate(r));
const next = (g, at) => { const c = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: at.x + x, y: at.y + y })).find(c => E.walkable(c.x, c.y)); g.p = c || { ...at }; };
const facts = g => JSON.stringify([g.known, g.story.ruled, g.story.wrong, g.story.tries, g.out]);
const pick = (g, label) => { const o = g.ui.open?.options.find(o => o.label === label); assert.ok(o, `${g.story.id}: ${label} / ${g.ui.open?.options.map(o => o.label)}`); fresh(g); o.fn(); };
// The game draws with Math.random. Here it is always the same draw: a find comes in one game out of four, and by chance a run had none.
Math.random = E.RNG(1912).f;
(async () => {
    let said = 0, ghosts = 0, finds = 0;
    for (const [n, id] of Clear.CASES.entries()) for (const how of ['trust', 'press']) {
        const ui = page(), g = Stories.create(id, ui); g.start(n * 101 + how.length); g.goLive(null, how === 'trust' ? [0, 1, 2] : []);
        const [guest, ghost] = E.CAST[id], scene = Localization.interview(id), story = Localization.story(id), before = facts(g);
        finds += g.items.filter(i => g.isFind(i)).length;
        const cells = g.items.filter(i => i.x != null).map(i => i.x + ',' + i.y); assert.equal(new Set(cells).size, cells.length, 'one thing to a cell');
        // The guest: says first that they came later, then the interview, either way, and the rest of what they know.
        next(g, g.guests[guest]); g.talkGuest(guest);
        ok(ui.open.learn); assert.ok(ui.open.learn.includes(g.w.time));
        pick(g, scene.ask); assert.equal(ui.open.text, scene.answer); assert.ok(!ui.open.learn);
        pick(g, scene[how]); assert.equal(ui.open.text, how === 'trust' ? scene.after : scene.silence);
        for (let i = 0; i < 30; i++) {
            const o = ui.open?.options.find(o => o.hot && !o.leave); if (!o) break;
            fresh(g); o.fn(); if (!ui.open) g.talkGuest(guest); else ok(ui.open.text); said++;
        }
        // The papers: the one of the case and the torn note, which opens a secret and nothing about the night.
        for (const item of g.items.filter(i => i.kind === 'paper' && !i.found)) { fresh(g); g.take(item); }
        assert.ok(g.mended && ui.sheet); assert.ok(!g.searching || ui.logs.includes(g.X('not_it')));
        g.guests[guest].groundSig = null; g.menuGuest(guest); assert.equal(ui.open.options.some(o => o.label === T('case.ground')), !g.searching);
        for (const x of NPCS) {
            next(g, g.ent[x]); fresh(g); g.menuNPC(x);
            const papers = g.papersFor(x); assert.ok(papers.every(o => ui.open.options.some(p => p.label === o.label)));
            for (const { label } of papers) { pick(g, label); ok(ui.open.text); g.menuNPC(x); }
            for (let i = 0; i < 12; i++) {
                g.menuNPC(x); pick(g, L('game.more_subjects')); ok(ui.open.text);
                const o = ui.open.options.find(o => !o.leave); if (!o) break;
                fresh(g); o.fn(); await tick(); ok(ui.open.text);
                while (ui.open && !ui.open.options.some(o => o.label === L('game.more_subjects'))) { fresh(g); ui.open.options[0].fn(); await tick(); if (ui.open?.text) ok(ui.open.text); if (!ui.open) break; }
                said++;
            }
            g.menuNPC(x); pick(g, L('game.free_conversation_1377')); assert.equal(ui.asked, x);
            fresh(g); await g.askFree(x, language === 'en' ? 'Do you like the rain?' : 'O tempo está frio hoje?'); ok(ui.open.text);
        }
        assert.ok(g.torn.shown); assert.ok(!g.busy && !g.over && !Object.keys(g.refusing).length);
        g.guests[ghost].here || g.inTheDark(E.QUADS[n % E.QUADS.length]); if (g.guests[ghost].here) { ghosts++; next(g, g.guests[ghost]); fresh(g); g.talkGuest(ghost); ok(ui.open.text); }
        // Shoes are seen by standing near; nothing else has been learned.
        g.known.seen.length = 0; g.story.facts = []; assert.equal(facts(g).replace(/"seen":\[[^\]]*\]/, ''), before.replace(/"seen":\[[^\]]*\]/, ''), id);
        assert.ok(g.cards.length > 3 && g.cards.every(c => c.k === 'note' && c.text), 'no statement of the old kind');
        const back = Stories.restore(id, ui, g.save()); assert.equal(back.cards.length, g.cards.length); assert.equal(back.interview, how);
        // It is remembered at the end, with what the others were hiding.
        const k = g.truth.killer; NPCS.forEach(x => ['where', 'with'].forEach(f => g.learn(f, x)));
        g.prove(k, NPCS.find(y => y !== k && Clear.denies(g.truth, k, y))); assert.ok(ui.ended.win); ui.ended.text.forEach(ok);
        assert.deepEqual(ui.ended.met, { who: guest, how }); assert.ok(ui.ended.secrets.length >= 3 && ui.ended.secrets.every(s => s.who !== k));
    }
    assert.ok(ghosts > 30 && finds > 0, `${ghosts} ghosts, ${finds} finds`);
    // Asked in free words, the questions of the case get the same answers as from their buttons.
    for (let seed = 1; seed < 30; seed++) {
        const ui = page(), g = Stories.create('canal', ui), x = NPCS[seed % 5]; g.start(seed * 13); g.goLive(null, []); next(g, g.ent[x]); g.menuNPC(x);
        const q = language === 'en' ? ['Did you see anything?', 'Where were you?', 'Who was with you?'] : ['O senhor viu alguma coisa?', 'Onde o senhor estava?', 'Com quem?'];
        fresh(g); await g.askFree(x, q[0]); assert.deepEqual(g.known.saw, [x]); assert.equal(ui.open.text, g.answer('saw', x));
        g.unearth();
        fresh(g); await g.askFree(x, q[1]); assert.equal(ui.open.text, g.answer('where', x));
        fresh(g); await g.askFree(x, language === 'en' ? 'Who was with you there?' : q[2]); assert.equal(ui.open.text, g.answer('with', x));
        // With a model the words are its own, it is given no fact, and a failure leaves the written answer.
        const seen = []; g.voice = async (who, intent, d, fb) => { seen.push([who, intent, d]); if (seed % 3 === 0) throw Error('off'); return intent === 'free' ? { speech: 'MODEL', approach: 'respect', ids: [] } : { speech: 'MODEL', plans: ['next'] }; };
        const known = facts(g), hello = language === 'en' ? 'Tell me about football' : 'Me fala de futebol';
        fresh(g); await g.askFree(x, hello); assert.ok(!g.busy && (seed % 3 ? ui.open.text.includes('MODEL') : !ui.open.text.includes('MODEL')));
        assert.deepEqual([seen[0][1], seen[0][2].claims, seen[0][2].testimony], ['free', [], 'none']);
        next(g, g.ent.lu); fresh(g); if (g.luNear()) { await g.luDiscuss(hello); assert.ok(!g.busy); ok(ui.open.text); }
        assert.equal(facts(g), known);
    }
    // The visitors give advice that goes with where the case stands, and the lesson does without all of this.
    for (const x of ['menendez', 'noemia', 'flavio']) {
        const ui = page(), g = Stories.create('relogio', ui); g.start(77); g.goLive(null, []);
        for (const step of [() => {}, () => g.unearth(), () => g.learn('shoe'), () => g.learn('smell'), () => NPCS.forEach(n => { g.learn('where', n); g.learn('with', n); })]) {
            step(); g.visitor = x; g.met = {}; g.counsel = [];
            g.talkVisitor(); for (let i = 0; i < 6; i++) { const o = ui.open.options.filter(o => !o.leave); if (!o.length) break; fresh(g); o[i % o.length].fn(); ok(ui.open.text); }
        }
    }
    // Bento addresses Tereza in both the log and the speech bubble.
    {
        const g = Stories.create('relogio', page()); g.start(17); g.goLive();
        g.overhead = true; g.p = { x: 5, y: 3 };
        assert.equal(g.nearbyPair().key, 'bento:tereza');
        g.checkAmbient();
        const opening = g.lines[0].text;
        assert.doesNotMatch(opening, /\b(Son|Rapaz)\b/i);
        assert.ok(g.ui.logs.at(-1).includes(opening));
    }
    const g = Stories.create('relogio', page()); g.start(5); g.goLive(null, [0, 1]); g.guide();
    assert.ok(!g.items.some(i => i.id !== 'evidence') && !Object.keys(g.guests).length && !g.company.length); next(g, g.ent.bento); g.menuNPC('bento');
    assert.ok(!g.ui.open.options.some(o => o.label === L('game.free_conversation_1377')));
    console.log(`PASS ${language}: the life of the square in ${Clear.CASES.length} crimes, ${said} answers, ${ghosts} ghosts`);
})().catch(e => { console.error(e); process.exitCode = 1; });
