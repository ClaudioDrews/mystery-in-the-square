/* The campaigns, in this language: each of the ten cases played to the end many times, as either of the two,
 * by somebody who reasons from what the texts say. Run by tests/run.js. */
const assert = require('node:assert/strict');
const Localization = require('../src/localization.js');
const E = require('../src/engine.js');
const { nm } = require('../src/game.js');
const Stories = require('../src/stories.js');
const Campaigns = require('../src/campaigns.js');
const { NPCS, NODES } = E, { CASES, COMMON, HATCHES, CORNERS, RACKS, BRUSQUE } = Campaigns;

const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), ok = t => assert.ok(t && !/undefined|\{\w+\}|NaN|null|\[object/.test(t), t);
// The names are those of the lead at the time of loading, so a label that names the companion through "{lu}" says "Lu" here for either lead.
const companion = new Set(Object.values(CASES).flatMap(c => [...Object.values(c.x || {}), ...Object.values(c.t || {}).map(t => t[0])]).filter(t => /\{lu\}/.test(t)).flatMap(t => [1, 2, 3, 4].map(n => t.replaceAll('{lu}', nm('lu')).replace('{n}', n))));
const page = () => { const ui = { logs: [], papers: 0, open: null, log(t) { ok(t); ui.logs.push(t); }, update() {}, closeDialog() { ui.open = null; }, paper(p) { ok(p.title); ok(p.text); ui.papers++; },
    dialog(d) { ok(d.text); if (d.who) ok(nm(d.who)); d.options.forEach(o => { ok(o.label); assert.ok(companion.has(o.label) || !(Localization.lead === 'lu' ? /\bLu\b/ : /Cláudio/).test(o.label), 'the player speaks of themselves by name: ' + o.label); }); assert.ok(d.options.length <= 12, String(d.options.length)); assert.equal(new Set(d.options.map(o => o.label)).size, d.options.length, d.options.map(o => o.label).join(' / ')); ui.open = d; },
    end(r) { ok(r.title); assert.ok(r.text.length); r.text.forEach(ok); ok(nm(r.face)); ui.ended = r; }, overlay() {}, arrow: () => '→' }; return new Proxy(ui, { get: (o, k) => k in o ? o[k] : () => {} }); };

/** One step after another until it is near; the world moves meanwhile. */
function walk(g, near) {
    for (let guard = 0; guard < 250 && !g.over && !near(g.p); guard++) {
        let end = null, seen;
        for (const last of [false, true]) {
            const taken = g.occupied(true), blocked = last ? new Set([...taken].filter(k => !g.shutsTheWay(...k.split(',').map(Number)))) : taken;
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
const who = (g, x) => g.guests[x] || g.ent[x];
const inside = n => p => { const [x0, y0, x1, y1] = NODES[n].zone; return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1; };
const labels = g => g.ui.open?.options.map(o => o.label) || [];
const pick = (g, label) => { const o = g.ui.open?.options.find(o => o.label === label); assert.ok(o, `${label} | ${labels(g).join(' / ')}`); o.fn(); return g.ui.open?.text; };
const has = (g, label) => labels(g).includes(label);
/** Walks to somebody and opens the conversation. */
function meet(g, x) {
    for (let n = 0; n < 6 && !g.over; n++) {
        if (g.p && who(g, x).here === false) return false;
        walk(g, p => who(g, x).here === false || far(p, who(g, x)) <= 1);
        if (!g.over && far(g.p, who(g, x)) <= 1) { g.guests[x] ? g.talkGuest(x) : g.talk(x); return !!g.ui.open; }
    }
    return false;
}
const act = (g, label) => { const t = g.things().find(t => t.label === label); assert.ok(t, `${label} | ${g.things().map(t => t.label).join(' / ')}`); t.fn(); };
const sure = (g, label) => { pick(g, label); pick(g, g.X('sure_yes')); };
/** Picks up everything there is, asking and sniffing for what is buried. */
function gather(g, want = i => true) {
    for (let guard = 0; guard < 40 && !g.over; guard++) {
        const left = g.items.filter(i => i.clue && !i.found && i.x != null && want(i)).sort((a, b) => far(g.p, a) - far(g.p, b));
        if (!left.length) return;
        const item = left[0];
        walk(g, p => item.found || far(p, item) <= 1);
        if (g.over || item.found) continue;
        if (item.how === 'dig') { assert.ok(g.itemNear !== item, 'the buried one shows'); for (let n = 0; n < 4 && !item.found && !g.over; n++) g.sniff(); }
        else g.take(item);
        assert.ok(item.found || g.over);
        if (g.ui.open) g.bot?.(g);
    }
}
const nearest = (g, all) => [...all].sort((a, b) => far(g.p, who(g, a)) - far(g.p, who(g, b)))[0];
const each = (g, all, fn) => { const left = new Set(all); while (left.size && !g.over) { const x = nearest(g, left); left.delete(x); if (meet(g, x)) fn(x); } };

const BOTS = {
    sapos(g) {
        // She calls and answers the two of them differently: with Lu it is still Cláudio she is after.
        const lu = Localization.lead === 'lu', again = [...g.c.claims.keys()].map(i => { const h = g.story.heard; g.story.heard = [i]; g.story.claims.unshift(i); const text = g.hail0('samman'); g.story.claims.shift(); g.story.heard = h; return text; });
        assert.deepEqual(again, lu ? g.c.again_lu : g.c.again);
        assert.equal(/Cláudio/.test(g.callOf('samman')), lu);
        const help = () => {
            if (Localization.lead !== 'lu' || !g.story.invite || g.over) return;
            const says = g.c.invites[g.story.invite.i].says;
            walk(g, p => !g.story.invite || far(p, g.ent.lu) <= 1);
            if (g.over || !g.story.invite) return;
            g.talkLu();
            pick(g, says[0]);
        };
        // What undoes a claim is whatever is of the same matter: the texts below share it.
        const proof = { letter: /fung|cigar/i, dye: /verde|green/i, toy: /escuta|listen/i, glitter: /pele|skin/i };
        for (let guard = 0; guard < 30 && !g.over && g.step !== 'truth'; guard++) {
            help();
            if (g.over) return;
            const claim = g.c.claims[g.claim], right = Object.keys(proof).find(k => proof[k].test(claim.slice(0, 45)));
            assert.ok(right, claim);
            if (!g.holds(right)) { gather(g, i => i.clue === right); continue; }
            if (meet(g, 'samman')) pick(g, g.X('show', { name: g.c.clues[right][0] }));
        }
        if (g.over || !meet(g, 'samman')) return;
        pick(g, g.X('last_toad'));
        pick(g, g.X(g.w.seed % 2 ? 'last_laugh' : 'last_coffee'));
    },
    amarelo(g) {
        g.bot = () => { if (has(g, g.X('act2_not'))) pick(g, g.X('act2_not')); };
        // Nobody is asked the time, or accused, before the leaf that says why.
        if (meet(g, nearest(g, NPCS))) assert.ok(!has(g, g.c.t['npc.hour'][0]) && !has(g, g.X('accuse')));
        gather(g, i => i.clue.startsWith('act1'));
        const said = {}, clock = {};
        each(g, NPCS, x => { said[x] = pick(g, g.c.t['npc.hour'][0]); clock[x] = g.clock; if (!g.over) pick(g, g.c.t['npc.play'][0]); });
        if (g.over) return;
        // Whoever neither recites nor knows the time.
        const odd = NPCS.filter(x => !g.c.lines.includes(said[x]) && said[x] !== g.c.hour[x].replace('{clock}', clock[x]));
        assert.deepEqual(odd, [g.story.stranger]);
        // The diary sets the clock beside every answer, and marks nobody.
        const told = g.pages()[0].lines;
        assert.equal(told.length, 5);
        NPCS.forEach(x => assert.ok(told.some(([name, text]) => name === nm(x) && text === `${said[x]} (${g.X('square_clock', { clock: g.story.clocks[x] })})`)));
        if (!meet(g, odd[0])) return;
        sure(g, g.X('accuse'));
        walk(g, inside('teatro'));
        if (g.over) return;
        badEnding(g, g.X('stage'), g.X('stage_run'));
        act(g, g.X('stage'));
        pick(g, g.X('stage_clap'));
    },
    quarta(g) {
        const st = g.story, name = ['lamp', 'water', 'name'];
        for (let n = 0; n < 3; n++) {
            for (let k = 0; k < 12 && st.came <= n && !g.over; k++) g.idle();
            if (g.over) return;
            // It happens in the square: a sector goes dark, the water turns red, the statue speaks near its recorder.
            assert.equal(st.came, n + 1);
            const item = g.clue(n);
            assert.ok(item.x != null && g.ui.logs.some(t => t.startsWith(g.X('after_' + n, { place: NODES[item.node].locationPhrase }))));
            assert.equal(g.omen.blood, n > 0);
            if (n === 0) assert.ok(g.isDark(NODES[item.node].q) && NODES[item.node].q !== g.quadAt(BRUSQUE));
            if (n === 2) assert.ok(far(item, BRUSQUE) <= 2);
            assert.ok(g.nextLead().startsWith(g.X('goal_track_' + n)));
            walk(g, p => far(p, item) <= 1);
            if (g.over) return;
            if (n === 2) assert.deepEqual(g.chatter, { who: 'brusque', text: g.X('voice', { me: nm('me') }) });
            g.take(item);
            assert.ok(g.holds(name[n]) && g.chatter?.who !== 'brusque');
            // Only whoever fits what is known so far is asked: five, then three, then two.
            const left = [...g.left];
            assert.equal(left.length, [5, 3, 2][n]);
            each(g, left, x => {
                const text = pick(g, g.c.questions[x][n]);
                assert.equal(text.includes(g.c.marks[n]), g.fits(x, n), text);
            });
            if (g.over) return;
            assert.ok(st.came > n + 1 || !g.left.length);
        }
        // Carmen flirts with him and is jealous of her; she asks for the hand once, and it is no clue.
        if (!meet(g, 'carmen')) return;
        const { heart } = g, clues = JSON.stringify([g.goal, g.pages()]);
        assert.equal(heart, g.c.carmen[Localization.lead]);
        assert.equal(g.ui.open.text, heart.call);
        assert.ok(!has(g, heart.give));
        assert.equal(pick(g, g.X('talk')), heart.chat[0] + ' ' + heart.offer);
        if (g.over) return;
        if (g.w.seed % 2) {
            assert.ok(pick(g, heart.give).startsWith(heart.palm));
            if (g.over) return;
            assert.equal(pick(g, heart.then), heart.after);
        } else assert.equal(pick(g, heart.refuse), heart.refused);
        assert.ok(!has(g, heart.give));
        assert.equal(pick(g, g.X('talk')), heart.chat[1]);
        if (g.over) return;
        assert.equal(JSON.stringify([g.goal, g.pages()]), clues);
        // The diary alone says who fits all three.
        const lines = g.pages()[0].lines, fit = NPCS.filter(x => lines.filter(l => l[0] === nm(x) && l[3].parts.length).length === 3);
        assert.ok(lines.every(l => l[3].parts.every(p => l[1].includes(p))));
        assert.equal(lines.length, 10);
        assert.deepEqual(fit, [st.culprit]);
        assert.equal(g.nextLead(), g.X('goal_say'));
        if (meet(g, fit[0])) sure(g, g.X('accuse'));
    },
    joia(g) {
        gather(g);
        if (!meet(g, 'doceira')) return;
        pick(g, g.c.t['doceira.deck'][0]);
        let liar = null;
        each(g, NPCS, x => {
            if (liar) return;
            const seen = pick(g, g.c.t['npc.saw'][0]), wrong = [0, 1, 2].filter(i => seen.includes(g.c.marks[i][1]));
            assert.ok(wrong.length);
            for (const i of wrong) {
                if (g.over) return;
                const text = pick(g, g.X('show', { name: g.c.clues[['shoe', 'earring', 'deck'][i]][0] }));
                if (text === g.c.recant[x]) return;
                assert.equal(text, g.c.adapts[i]);
            }
            liar = x;
        });
        if (g.over) return;
        assert.ok(liar);
        // The diary marks what each one got wrong, and only the liar's three as a lie; nothing before the details are known.
        for (const x of g.story.heard) {
            const { parts, all } = g.mistakes(x);
            assert.ok(parts.every(p => g.account(x).includes(p)));
            assert.equal(parts.length, x === liar ? 3 : 1);
            assert.equal(all, x === liar);
            // Until a witness was shown something, the diary leaves the counting to the player.
            const { shown } = g.story; g.story.shown = {}; assert.ok(!g.mistakes(x).all && !g.exposed && g.mistakes(x).parts.length === parts.length); g.story.shown = shown;
        }
        assert.equal(g.nextLead(), g.X('look_diary'));
        g.diaryRead();
        assert.equal(g.nextLead(), g.X('name_liar'));
        // Whoever is in red can be accused, even before the others are heard; one thing shown is enough for that.
        const { heard, shown } = g.story;
        Object.assign(g.story, { heard: [liar], shown: {} });
        assert.ok(!g.extras(liar).some(o => o.label === g.X('accuse')));
        g.story.shown = { [liar]: [0] };
        assert.ok(g.extras(liar).some(o => o.label === g.X('accuse')));
        Object.assign(g.story, { heard, shown });
        g.certain = () => false;
        assert.deepEqual(g.mistakes(liar), { parts: [], all: false });
        assert.ok(![g.X('look_diary'), g.X('name_liar')].includes(g.nextLead()));
        // The sweet-seller is the way to go only while her next lesson tells something new.
        const { heard: all, done } = g.story, hint = (known, taught) => { g.certain = i => known.includes(i); g.story.done = taught; return g.hint; };
        g.story.heard = [...NPCS];
        assert.equal(hint([], []), 'detail'); assert.ok(g.nextLead().startsWith(g.X('goal_detail')));
        assert.equal(hint([0], []), 'find'); assert.equal(hint([0], ['paper']), 'detail'); assert.equal(hint([0, 2], ['paper']), 'find');
        Object.assign(g.story, { heard: all, done });
        delete g.certain;
        if (g.ui.open?.who !== liar && !meet(g, liar)) return;
        sure(g, g.X('accuse'));
    },
    favores(g) {
        const st = g.story, at = k => NPCS.filter(x => far(g.ent[x], CORNERS[k]) <= 2), corners = Object.keys(CORNERS);
        // At the start there is somebody at each corner, and one to spare.
        assert.ok(corners.every(k => at(k).length === 1));
        for (let guard = 0; guard < 20 && g.step === 'favour' && !g.over; guard++) {
            assert.equal(g.progress.text, st.done + '/3');
            if (!st.on) { if (meet(g, 'carmen') && !st.on && has(g, g.X('accept'))) pick(g, g.X(g.w.seed % 3 ? 'accept' : 'refuse')); continue; }
            const x = g.target, n = st.done;
            if (meet(g, x) && st.on) { pick(g, g.c.favours[n][1]); if (g.over) return; assert.equal(st.done, n + 1); if (g.step === 'favour') assert.equal(at(st.posts[x]).length, 0); }
        }
        if (g.over) return;
        // After the theft one corner alone is empty, whatever lamps go out.
        assert.ok(g.ui.logs.includes(g.X('theft')) && g.ui.logs.includes(g.X('theft_plan')));
        assert.deepEqual(corners.filter(k => !at(k).length), [st.exit]);
        assert.equal(g.nextLead(), g.X('goal_hunt'));
        // Reasoning only from what the five say: who is at a corner says so, and the corner nobody claims is hers.
        const said = {};
        each(g, NPCS, x => { said[x] = pick(g, g.c.t['npc.post'][0]); });
        if (g.over) return;
        const claimed = corners.filter(k => NPCS.some(x => said[x].includes(g.c.spots[k]) && ![g.c.away[x].split('{place}')[0]].some(t => said[x].startsWith(t) && said[x].includes(g.c.away[x].split('{caller}').at(-1)))));
        assert.equal(claimed.length, 3);
        const open = corners.filter(k => !claimed.includes(k));
        assert.deepEqual(open, [st.exit]);
        assert.equal(g.progress.text, '3/3');
        assert.equal(g.nextLead(), g.X('goal_corner')); // which one it is stays for the player to work out
        // The diary marks the three that are watched and leaves the fourth to the player.
        assert.deepEqual(g.pages()[0].lines.filter(l => !l[3].parts.length).map(l => l[0]), [g.c.corners[open[0]]]);
        for (const [i, x] of st.who.entries()) assert.ok(g.account(x).includes(g.X(st.mine[i] ? 'caller_you' : 'caller_her')));
        walk(g, p => far(p, CORNERS[open[0]]) <= 1);
        if (!g.over) act(g, g.X('wait_here'));
    },
    tenda(g) {
        const tell = place => { if (!meet(g, nearest(g, NPCS))) return; pick(g, g.X('announce')); pick(g, NODES[place(g.node)].name); };
        const other = n => Object.keys(NODES).filter(x => x !== 'teatro' && x !== n && x !== g.node);
        const heard = key => g.ui.logs.filter(t => t.startsWith(g.X(key).trim())).length, seed = g.w.seed;
        // Whoever speaks of her says how she thinks now, and again after each card.
        const rule = () => {
            const n = g.story.cards, x = nearest(g, NPCS);
            if (g.over || !meet(g, x)) return;
            const first = !g.story.heard.includes(x), text = pick(g, g.c.t[first ? 'npc.her' : 'npc.now'][0]);
            assert.ok(text.endsWith(g.c.rules[n]), text);
            assert.ok(!has(g, g.c.t['npc.now'][0]));
        };
        for (let guard = 0; guard < 30 && g.step === 'say' && !g.over; guard++) {
            const n = g.story.cards;
            assert.ok(g.guests.carmen.ghost);
            if (guard < 3 && n === guard) rule();
            if (g.over) return;
            if (n === 1 && guard === 1) {
                // Nobody was told: after the first card she waits wherever he goes, and it costs sanity.
                const felt = heard('there_first'), { san } = g;
                walk(g, inside(other(g.node)[0]));
                if (g.over) return;
                assert.ok(heard('there_first') > felt && g.san <= san - 4);
                // A second lie is answered, once, and the truth still counts.
                if (seed % 2) {
                    let said;
                    tell(here => said = other(here)[1]);
                    if (g.over) return;
                    const to = other(said).sort((a, b) => far({ x: NODES[b].c[0], y: NODES[b].c[1] }, { x: NODES[said].c[0], y: NODES[said].c[1] }) - far({ x: NODES[a].c[0], y: NODES[a].c[1] }, { x: NODES[said].c[0], y: NODES[said].c[1] }))[0];
                    walk(g, p => g.story.cards > n || inside(to)(p));
                    for (let k = 0; k < 12 && !g.over && g.story.cards === n; k++) g.idle();
                    if (g.over) return;
                    if (g.story.cards === n) {
                        assert.equal(heard('lied_again'), 1);
                        assert.ok(far(g.p, g.guests.carmen) <= 3);
                    }
                    walk(g, p => g.story.cards > n || inside(said)(p));
                    if (g.over) return;
                    assert.equal(g.story.cards, 2);
                    continue;
                }
            }
            if (n === 0) { let said; tell(here => said = other(here)[0]); if (g.over) return; const to = other(said).find(x => x !== g.node); walk(g, p => g.story.cards > n || inside(to)(p)); }
            else if (n === 1) { let said; tell(here => said = other(here)[1]); if (g.over) return; walk(g, p => g.story.cards > n || inside(said)(p)); }
            else { g.sniff(); const to = g.story.dog; if (to) walk(g, p => g.story.cards > n || inside(to)(p)); }
        }
        if (g.over) return;
        each(g, NPCS.filter(x => !g.story.heard.includes(x)), x => pick(g, g.c.t['npc.her'][0]));
        // In the tent she is alive, before she asks anything.
        assert.ok(!g.guests.carmen.ghost && g.omen.tent);
        if (meet(g, 'carmen')) pick(g, g.X('which_all'));
    },
    mestre(g) {
        const best = { page1: 'stop', page2: 'breathe', page3: 'watch' };
        g.bot = () => { const k = Object.keys(best).find(k => g.ui.open.text === g.X('test_' + k)), n = labels(g).find(l => l === g.X('skill_' + best[k], { n: g.story.skills[best[k]] })); pick(g, n); };
        gather(g);
        const said = {};
        each(g, NPCS, x => { said[x] = g.c.questions[x].map(a => g.over ? '' : pick(g, a)); });
        if (g.over) return;
        let fit = NPCS.filter(x => said[x].every((t, i) => t === g.c.a[x][i][0] || t === g.c.dodge[x]));
        assert.ok(fit.length === 2 && fit.includes(g.story.culprit), fit.join());
        assert.ok(g.nextLead().startsWith(g.X('goal_emi')));
        // The diary keeps the answers of each person together.
        assert.deepEqual(g.pages().slice(0, 5).map(p => [p.title, p.lines.length]), NPCS.map(x => [nm(x), 3]));
        if (!meet(g, 'emi')) return;
        assert.ok(!has(g, g.c.t['emi.end'][0]), 'the ending before its time');
        const x = fit[0], i = said[x].indexOf(g.c.dodge[x]), text = pick(g, g.X('emi_asks', { who: nm(x) }));
        if (g.over) return;
        fit = text.includes(g.c.a[x][i][0]) ? [x] : [fit[1]];
        if (!meet(g, fit[0])) return;
        sure(g, g.X('accuse'));
        walk(g, inside('monu'));
        if (g.over) return;
        if (meet(g, 'emi')) { pick(g, g.c.t['emi.end'][0]); assert.equal(g.pages()[5].lines.length, 1); }
        walk(g, inside('monu'));
        if (g.over) return;
        badEnding(g, g.X('finish'), g.X('fin_hero'));
        act(g, g.X('finish'));
        pick(g, g.X('fin_dinner'));
    },
    jarras(g) {
        const lu = Localization.lead === 'lu', until = (what, limit) => { for (let n = 0; n < 200 && !g.over && !what(); n++) { assert.ok(g.min < limit, 'waited too long: ' + g.clock + ' ' + g.hint); g.idle(); if (n % 5 === 4) g.pay('wait'); } };
        // They stroll over by themselves, and he falls for her in front of whoever plays.
        until(() => g.step === 'pitch', 3);
        assert.ok(far(g.p, g.guests.osiris) <= 5 && far(g.p, g.guests.hensen) <= 5 && g.omen.smitten);
        assert.ok(!has(g, g.X('flowers')) && !g.guests.rosa.here && !g.guests.emi.here);
        const early = k => labels(g).includes(g.asks(k)[0]);
        if (meet(g, 'hensen')) assert.ok(!early('hensen.brain'), 'twenty watts before anybody spoke of them');
        for (const [x, k] of [['osiris', 'plan'], ['osiris', 'watts'], ['hensen', 'chips'], ['hensen', 'love']]) if (meet(g, x)) pick(g, g.asks(`${x}.${k}`)[0]);
        g.ui.closeDialog();
        until(() => g.step === 'plan', 12);
        // Gone, by mistake and in sight; nobody is in a jar yet, so nobody talks of jars.
        assert.ok(g.over || !g.guests.hensen.here && !g.guests.rosa.here && g.omen.flight.who === 'hensen' && g.omen.jars.length === 0);
        until(() => g.guests.emi.here, 16);
        if (g.over) return;
        if (meet(g, 'emi')) { assert.ok(!labels(g).includes(g.c.t['emi.self'][0]) && !labels(g).includes(g.c.t['emi.test'][0]) || g.guests.rosa.here); assert.ok(!early('emi.real')); assert.equal(g.luNextText(), g.X('lu_emi')); pick(g, g.c.t['emi.who'][0]); assert.ok(early('emi.real')); }
        g.ui.closeDialog();
        walk(g, p => far(p, RACKS) <= 3);
        if (g.over) return;
        act(g, g.X('screen'));
        assert.ok(g.over || g.knows('place'));
        if (g.over) return;
        g.sniff();
        assert.ok(g.over || g.knows('net'));
        until(() => g.guests.rosa.here, 20);
        if (g.over) return;
        assert.ok(far(g.guests.rosa, g.dear) <= 3);
        // The flowers are for Lu, and only for her.
        if (!lu) {
            if (meet(g, 'rosa')) { assert.ok(!has(g, g.X('flowers'))); pick(g, g.X('for_her')); }
            for (let n = 0; n < 12 && !g.over && !g.knows('contract'); n++) { walk(g, p => far(p, g.ent.lu) <= 1); if (g.over) return; g.talkLu(); if (has(g, g.X('flowers'))) pick(g, g.X('flowers')); else { g.ui.closeDialog(); g.idle(); } }
        }
        else if (meet(g, 'rosa')) pick(g, g.X('flowers'));
        assert.ok(g.over || g.knows('contract'));
        // With three answers out of four there is nothing to tell him yet.
        if (g.over) return;
        assert.equal(g.proofs.length, 3);
        if (meet(g, 'osiris')) assert.ok(!has(g, g.X('accuse_him')) && (g.story.jars.length || !early('osiris.people')));
        g.ui.closeDialog();
        until(() => g.story.jars.length, 30);
        if (g.over) return;
        // Dr. Emi has the test; then the diary keeps what came out of it, not what it means.
        assert.equal(g.hint, 'test');
        if (!meet(g, 'emi')) return;
        pick(g, g.c.t['emi.test'][0]);
        assert.equal(g.hint, 'word');
        if (g.over) return;
        if (!meet(g, nearest(g, g.story.jars.filter(x => g.ent[x].here !== false)))) return;
        pick(g, g.X('say_word'));
        pick(g, `“${g.c.words[1]}”`);
        if (g.over) return;
        walk(g, p => far(p, RACKS) <= 3);
        if (g.over) return;
        act(g, g.X('screen'));
        if (g.over) return;
        assert.ok(g.ui.open.text.includes(g.c.words[1]) && g.proofs.length === 4);
        assert.ok(g.pages()[0].lines.some(([, text]) => text === g.X('f_minds', { who: nm(g.story.word.x) })));
        if (!meet(g, 'osiris')) return;
        // Accepting the upgrade asks once more, and there is a way back.
        g.offer();
        pick(g, g.X('offer_yes'));
        assert.equal(g.ui.open.text, g.X('offer_sure'));
        pick(g, g.X('sure_no'));
        assert.ok(!g.over);
        if (!meet(g, 'osiris')) return;
        // What was wrong is named, and only that.
        if (g.w.seed % 4 === 0) {
            pick(g, g.X('accuse_him'));
            g.c.charge.forEach(({ pick: [right, wrong] }, i) => pick(g, i === 1 ? wrong : right));
            assert.equal(g.ui.open.text, g.X('charge_no', { parts: g.c.charge[1].part }));
            if (!meet(g, 'osiris')) return;
        }
        pick(g, g.X('accuse_him'));
        for (const { pick: [right] } of g.c.charge) pick(g, right);
        assert.equal(g.step, 'loop');
        walk(g, p => far(p, RACKS) <= 3);
        if (g.over) return;
        // The rule is told before the first question, and the count shows; something new sets it back.
        assert.equal(g.goal, g.X('goal_loop'));
        act(g, g.X('loop'));
        assert.ok(g.ui.open.text.startsWith(g.X('loop_text')) && g.goal === g.X('goal_feed') && g.progress.text === '0/3');
        pick(g, g.c.own[0]);
        if (g.over) return;
        assert.equal(g.progress.text, '1/3');
        if (g.w.seed % 3 === 0) { pick(g, g.c.fresh[1]); if (g.over) return; assert.equal(g.progress.text, '0/3'); }
        for (let n = 0; n < 3 && !g.over; n++) pick(g, g.c.own[g.story.copies]);
    },
    firma(g) {
        gather(g);
        // Nobody tells of an outing that has not happened yet; whoever saw nothing can be asked again.
        for (let n = 0; n < 6 && g.known.length < 3 && !g.over; n++) {
            each(g, NPCS, x => {
                if (g.known.length > 2 || !has(g, g.c.t['npc.men'][0])) return;
                pick(g, g.c.t['npc.men'][0]);
                assert.ok(g.over || g.known.every(k => k < g.story.leg));
                if (!g.over && g.ui.open.text === g.X('saw_later')) assert.ok(has(g, g.c.t['npc.men'][0]));
            });
        }
        if (g.over) return;
        assert.equal(g.tally, `3/3 · ${g.known.length}/4`);
        // From the diary alone: the fourth outing closes the round, back where the first began, unless he was seen going in.
        const leg = k => g.knows('leg' + k) && g.fact('leg' + k).match(/\d/g).map(Number), all = [0, 1, 2, 3].map(leg);
        const used = all.filter(Boolean).map(l => l[1]), end = all[3] ? all[3][1] : [1, 2, 3, 4].find(n => !used.includes(n));
        assert.ok(all.every((l, k) => !l || !all[k + 1] || l[1] === all[k + 1][0]) && (!all[0] || all[0][0] === end));
        walk(g, p => far(p, HATCHES[end - 1]) <= 1);
        if (g.over) return;
        act(g, g.X('ambush', { n: end }));
        if (g.over) return;
        // The boss himself stands there, and waits even if he is left alone for a moment.
        assert.ok(g.guests.notarial.here && g.omen.hatches[end - 1].open && far(g.guests.notarial, HATCHES[end - 1]) <= 3);
        g.ui.closeDialog();
        if (!meet(g, 'notarial')) return;
        pick(g, g.X('boss_ask'));
        assert.ok(g.over && g.ui.ended.win);
    },
    maranhao(g) {
        for (let n = 0; n < 60 && g.step === 'before' && !g.over; n++) { const t = [1, 0, -1][n % 3]; walk(g, p => far(p, g.ent.lu) > 1); g.pay('wait'); }
        assert.ok(g.over || g.taken);
        g.bot = () => { if (has(g, g.X('who_mafia'))) { pick(g, g.X('who_carmen')); pick(g, g.X('who_mafia')); } };
        // The shoe stays on the ground until it is picked up, and nobody is asked yet about a contract nobody has seen.
        if (!g.over) {
            assert.equal(g.dropped.length, 1);
            if (g.w.seed % 2) {
                walk(g, p => far(p, g.story.shoe) <= 1);
                if (g.over) return;
                act(g, g.X('shoe'));
                assert.ok(!g.dropped.length && g.knows('shoe'));
            }
            for (const x of ['tereza', 'fiscal', 'menendez', 'estagiario']) assert.ok(!g.subjects(x).some(s => ['expired', 'tab', 'error', 'dance'].includes(s.k)), x);
        }
        // An open hatch is not locked: the companion answers, and it closes.
        if (!g.over && g.w.seed % 3 === 0) {
            while (g.min < 5 && !g.over) g.pay('wait');
            walk(g, p => far(p, HATCHES[0]) > 1);
            walk(g, p => far(p, HATCHES[0]) <= 1);
            if (g.over) return;
            if (g.story.open === 0) {
                assert.ok(!g.things().some(t => t.label === g.X('hatch', { n: 1 })));
                act(g, g.X('hatch_open', { n: 1 }));
                if (g.over) return;
                assert.equal(g.story.open, null);
                if (!meet(g, 'estagiario')) return;
                pick(g, g.asks('estagiario.where')[0].replace('{lu}', nm('lu')));
                if (g.over) return;
                pick(g, g.asks('estagiario.shoe')[0]);
            }
        }
        gather(g);
        if (g.over) return;
        // O Notarial comes to the player and speaks first; the contract is read before anything else is suggested.
        assert.ok(g.step === 'meet' && far(g.p, g.guests.notarial) <= 1 && g.goal === g.X('goal_meet'));
        if (!has(g, g.X('meet_read')) && !meet(g, 'notarial')) return;
        for (const k of ['meet_where', 'meet_why']) assert.equal(pick(g, g.X(k)), g.X(k + '_a'));
        pick(g, g.X('meet_read'));
        assert.ok(g.step === 'deal' && g.hint === 'read');
        for (const k of g.story.clauses) {
            pick(g, g.c.clauses[k][0]);
            pick(g, g.X('small_print'));
            if (g.over) return;
            pick(g, g.X('sure_no'));
        }
        assert.equal(g.hint, 'arms');
        each(g, ['fiscal', 'tereza', 'menendez'], x => pick(g, g.c.t[Object.keys(g.c.t).find(k => k.startsWith(x + '.'))][0]));
        if (g.over || !meet(g, 'estagiario')) return;
        pick(g, g.c.t['estagiario.error'][0]);
        if (!meet(g, 'notarial')) return;
        const arm = { soul: 'expired', silence: 'tab', square: 'error', dog: 'dance' };
        for (const k of g.story.clauses) {
            if (g.over) return;
            if (g.over) return;
            pick(g, g.c.clauses[k][0]);
            if (!g.over) pick(g, arm[k] ? g.X('strike', { arm: g.X('arm_' + arm[k]) }) : g.X('accept_clause'));
        }
        if (!g.over) pick(g, g.X('sign'));
        assert.ok(g.over && !g.taken);
    },
};
/** A wrong ending costs sanity and a sector, and does not lose the night, even after a wrong accusation. */
function badEnding(g, open, label) {
    if (g.w.seed % 4) return;
    const { san } = g, lit = g.litCount();
    g.story.tries = 1;
    act(g, open);
    pick(g, label);
    assert.ok(!g.over && g.san < san && (lit < 2 || g.litCount() < lit), label);
    g.ui.closeDialog();
}
/** Somebody who takes any option there is, and is never left without a way. */
function wander(g, dice) {
    for (let n = 0; n < 90 && !g.over; n++) {
        const people = [...NPCS, ...Object.keys(g.guests)].filter(x => who(g, x).here !== false), x = dice.pick(people), item = g.items.find(i => i.clue && !i.found && i.x != null && i.how !== 'dig');
        if (n % 3 === 0 && item) { walk(g, p => item.found || far(p, item) <= 1); if (!g.over && !item.found) g.take(item); }
        else if (n % 7 === 5) { const spot = dice.pick([...HATCHES, RACKS, ...Object.values(CORNERS)]); walk(g, p => far(p, spot) <= 2); }
        else meet(g, x);
        for (let k = 0; k < 4 && g.ui.open && !g.over; k++) {
            const o = dice.pick(g.ui.open.options.filter(o => o.label !== Localization.t('game.free_conversation_1377')));
            o.fn();
        }
        if (!g.over && !g.ui.open) { const t = g.things().filter(t => t.fn); if (t.length) dice.pick(t).fn(); }
        if (!g.over) { assert.ok(g.benchSays().length > 1, 'the old man is silent: ' + g.benchStage); ok(g.goal); ok(g.nextLead()); ok(g.luNextText()); ok(g.progress.text); g.diary().forEach(p => p.lines.forEach(([a, b]) => { ok(a); ok(b); })); JSON.stringify(g.omen); g.idle(); g.ui.closeDialog(); g.pay('wait'); }
    }
}
const ids = Object.keys(CASES).filter(id => id !== 'namorados'), tally = {};
assert.deepEqual(Object.keys(BOTS), ids);
assert.equal(ids.length, 10);
const SEEDS = +process.env.SEEDS || 12;
for (const id of ids.filter(id => !process.env.ONLY || id === process.env.ONLY)) {
    assert.ok(Stories.STORIES.some(s => s.id === id));
    const t = tally[id] = { won: 0, played: 0, minutes: 0, san: 0, lost: {}, wild: {} };
    for (let seed = 1; seed <= SEEDS; seed++) for (const lead of ['claudio', 'lu']) for (const wild of [false, true]) {
        Localization.lead = lead;
        const ui = page();
        let g = Stories.create(id, ui);
        g.start(seed * 104729 + 7);
        g.goLive(null, [0, 1, 2]);
        const at = `${id} ${seed} ${lead} ${wild}`;
        try {
            for (const k of ['context', 'open', 'open_hint', 'title']) ok(g.text(k));
            assert.equal(NPCS.filter(x => g.ent[x]).length, 5);
            const cells = [...g.items.filter(i => i.clue && (i.x != null || i.lands)).map(i => i.lands || i), ...NPCS.map(x => g.ent[x]), ...Object.values(g.guests).filter(o => o.here !== false)];
            assert.equal(new Set(cells.map(o => g.k(o))).size, cells.length, 'two things on one cell: ' + JSON.stringify([g.items, g.ent, g.guests]));
            const s = g.save();
            assert.ok(s);
            g = Stories.restore(id, ui, s);
            assert.equal(g.tale, id);
            if (wild) wander(g, E.RNG(seed * 31 + 5)); else BOTS[id](g);
            if (!g.over) { const again = Stories.restore(id, page(), g.save()); ok(again.goal); again.diary(); }
        } catch (e) { e.message = `${at}: ${e.message}`; throw e; }
        if (!g.over && !wild && process.env.TALLY) console.log(at, 'stopped at', g.clock, g.step, g.hint, JSON.stringify(g.guests), labels(g).join(' / '), JSON.stringify(g.p), g.story.jars);
        const why = g.over ? `${ui.ended.win ? '+' : '-'}${ui.ended.why}` : 'open';
        if (wild) { t.wild[why] = (t.wild[why] || 0) + 1; continue; }
        t.played++;
        if (ui.ended?.win) { t.won++; t.minutes += g.min; t.san += g.san; if (CASES[id].sheet) ok(ui.ended.sheet.title); }
        else t.lost[why] = (t.lost[why] || 0) + 1;
    }
    if (process.env.TALLY) console.log(id, `${t.won}/${t.played}`, 'min', Math.round(t.minutes / t.won), 'san', Math.round(t.san / t.won), JSON.stringify(t.lost), 'wild', JSON.stringify(t.wild));
    assert.ok(t.won >= t.played * .8, `${id}: ${t.won}/${t.played} ${JSON.stringify(t.lost)}`);
}
// The croaking: the square shows how far Cláudio has fallen, he is rescued twice, and with her or over a coffee it ends at the Mercado.
if (!process.env.ONLY || process.env.ONLY === 'sapos') for (const lead of ['claudio', 'lu']) {
    Localization.lead = lead;
    const start = () => { const ui = page(), g = Stories.create('sapos', ui); g.start(7919); g.goLive(null, [0, 1, 2]); return [g, ui]; };
    let [g, ui] = start(), times = 0, before = 0;
    assert.equal(g.omen.charm, 0);
    while (!g.over && times++ < 20) { g.warm(1); assert.ok(g.omen.charm >= before - 1e-9 && g.omen.charm <= 1); before = g.omen.charm; }
    assert.equal(g.story.saves, lead === 'lu' ? 0 : 2);
    assert.equal(times, lead === 'lu' ? 6 : 8);
    assert.ok(!ui.ended.win && ui.ended.vision === 'cafe' && g.omen.end === 'cafe' && g.omen.charm === 1);
    for (const [k, vision] of [['coffee', 'cafe'], ['laugh', 'calm'], ['no', 'calm']]) {
        [g, ui] = start();
        g.win(k);
        assert.ok(ui.ended.win && ui.ended.vision === vision && g.omen.end === vision, k);
    }
}
// The datacenter: in a jar the three of them are seen, won it is Hensen Juan, who speaks, and Lu has a last page of her own.
if (!process.env.ONLY || process.env.ONLY === 'jarras') for (const lead of ['claudio', 'lu']) {
    Localization.lead = lead;
    for (const [win, why, vision] of [[true, 'win', 'jacket'], [false, 'accept', 'grid'], [false, 'early', 'grid'], [false, 'blackout', 'grid'], [false, 'sanity', ''], [false, 'health', '']]) {
        const ui = page(), g = Stories.create('jarras', ui);
        g.start(7919);
        if (win) g.win(why); else g.lose(why);
        assert.ok(ui.ended.win === win && ui.ended.vision === vision && g.omen.end === vision, why);
        assert.equal(!!g.omen.says, win);
        ui.ended.text.forEach(ok);
        if (win) assert.equal(ui.ended.text.join(' ').includes(g.c.end.win_lu[3].slice(0, 60)), lead === 'lu');
    }
}
// Every text of every case is used by the rules, and none is missing.
const code = require('node:fs').readFileSync(require.resolve('../src/campaigns.js'), 'utf8');
for (const [, key] of code.matchAll(/this\.(?:X|raw)\('(\w+[a-z0-9])'[,)]/g))
    assert.ok(COMMON.x[key] || Object.values(CASES).some(c => c.x[key]), key);
console.log(`PASS campaigns (${Localization.language}): ${Object.entries(tally).map(([id, t]) => `${id} ${t.won}/${t.played}`).join(', ')}`);
