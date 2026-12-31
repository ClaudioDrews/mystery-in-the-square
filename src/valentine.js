/* Valentine's night: Casanova and Lady Cavendish take the whole square with them, and the two friends set out to win the
 * seducers before nobody is left. The player courts one of them while the companion deals with the other, and their score is the
 * same. The ghost shows in a gesture what mood it is in, and the mood decides which line works. Each sector that goes
 * dark takes one more man and one more woman. A class on top of the nights of campaigns.js; its texts are in
 * "campaign.cases.namorados" of the locales. */
(function(root) {
    'use strict';
    const START = 4, WIN = 90;
    // What each deed is worth, and what a mistake takes.
    const DEEDS = { dance: 12, confront: 10, bouquet: 7, note: 7, dog: 7, perfume: 5 };
    const LINE = 5, WRONG = { points: 4, san: 6, en: 4 }, STINK = { points: 7, san: 6, en: 4 };
    const NEAR = { cells: 2, san: 2, rest: 5 }; // what being close to one of the two ghosts costs, and minutes away before it costs again
    const SCENT = 1; // how close the ghost has to be to smell anything: side by side, as for talking
    // Lines in each act of the conversation, and how many deeds the ghost expects before the act begins.
    const ACTS = [4, 5, 5], NEEDS = [0, 1, 2];
    const PROMISES = 3; // how many have to repeat the same promise before the ghost can be told of it
    const FIRST = 2; // of each side, already taken when the night begins
    // The walk of the two ghosts: calls of idle() to a cell (as the companion's), how many cells from the player they stop and
    // wait, for how many steps they wait for whoever lags behind, for how many they rest in each place,
    // and how many they take before they vanish, once they leave.
    const WALK = { beat: 3, waits: 3, holds: 2, rest: [6, 12], away: 8 };
    const BOTTLES = ['violeta', 'laranja', 'tabaco'];
    // The regulars and who else is drawn: six men and six women in all.
    const MEN = { always: ['bento', 'fiscal', 'guri', 'leitor'], drawn: ['gauderio', 'vigia', 'herdeiro', 'ramiro', 'flavio', 'menendez'], many: 2 };
    const WOMEN = { always: ['tereza'], drawn: ['doceira', 'irma', 'carmen', 'noemia', 'atriz', 'soprano', 'vedete'], many: 5 };
    const SPIRITS = ['atriz', 'soprano', 'vedete']; // drawn as ghosts; tonight they cost nothing
    const LADY = 'cavendish', GENT = 'casanova';
    const EXIT = { beat: 2, beats: 10 }; // the lost night: calls of aftermath() to a cell, and until whoever is left is gone too
    // With nothing left to do but wait for more people to be taken, or with only one of them left to ask, the next lamp
    // hurries: calls of idle() (0.7 s each) until it flickers, and until it is out.
    const HURRY = { stuck: { flickers: 4, out: 12 }, cornered: { flickers: 30, out: 42 } };
    const LINGER = 4; // steps of the walk that the companion stays beside the player after the first scene
    const LAUGH = 9; // calls of idle() that the two friends go on laughing
    const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    /** The texts of Lu's version lie over those of Cláudio's: only what differs is there. */
    const isTable = v => v && typeof v === 'object' && !Array.isArray(v);
    const over = (all, own) => Object.fromEntries([...new Set([...Object.keys(all), ...Object.keys(own)])].map(k => [k, !(k in own) ? all[k] : isTable(own[k]) && isTable(all[k]) ? over(all[k], own[k]) : own[k]]));
    const beside = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
    const BED = { x: 6, y: 6 }; // beside the flower bed of the column of Yolanda

    /** The class of this night. */
    function valentine(Night, { Localization, nm, fill, far, E, NPCS, NODES, NODE_IDS }) {
        const PLACES = NODE_IDS.filter(n => n !== 'teatro');
        let texts = null;
        return class Valentine extends Night {
            get look() { return 'valentine'; }
            get c() { const all = super.c; return Localization.lead === 'lu' ? texts ??= over(all, all.lu) : all; }
            get asides() { return { ...super.asides, ...this.c.bench }; }
            get lamps() { return 1.5; }
            /** Whom the player courts, and whom the companion keeps busy. */
            get dear() { return Localization.lead === 'lu' ? GENT : LADY; }
            get other() { return Localization.lead === 'lu' ? LADY : GENT; }
            get names() { return { ...super.names, dear: nm(this.dear), other: nm(this.other), gato: nm('gato') }; }
            X(key, values) { return super.X(key, { dear: nm(this.dear), other: nm(this.other), ...values }); }
            /** Candles are lit where the lamps go out: the dark hides nobody and wears nobody down. */
            get candles() { return true; }
            at(x) { return x === 'me' ? this.p : super.at(x); }
            visible(x) { const at = this.at(x); return !!at && at.here !== false; }
            get omen() { return { ...super.omen, fallen: this.story.fallen, courted: Math.min(1, this.story.points / WIN), sad: this.parted && this.step !== 'laughing' ? this.story.fallen : [], show: this.emptied ? 'alone' : this.laughs ? 'laugh' : this.sceneBusy && this.story.show || null }; }
            /** Christopher dances around the Lady, Niri goes to and fro at the feet of Casanova: only while their scene is read. */
            playScene(lines, who) {
                this.story.show = lines !== this.c.scenes.dance ? null : this.dear === GENT ? 'niri' : 'dance';
                super.playScene(lines, who);
            }

            // --- how the night is set
            setting(dice) {
                const draw = ({ always, drawn, many }) => dice.shuffle([...always, ...dice.shuffle(drawn).slice(0, many)]);
                const pools = this.c.rounds, picked = ACTS.flatMap((n, act) => dice.shuffle(pools[act].map((_, i) => [act, i])).slice(0, n));
                this.sky0 = 'clear';
                Object.assign(this.story, { step: 'court', points: START, round: 0, rounds: picked, done: [], lost: [], promises: [], scents: [], biscuit: false, march: { [LADY]: { goal: null, rest: 5 }, [GENT]: { goal: null, rest: 2 } },
                    right: dice.pick(BOTTLES), men: draw(MEN), women: draw(WOMEN), fallen: [], tip: 0, joined: false, linger: LINGER, idle: 0 });
                this.besideMe();
                this.bring(LADY, 'monu');
                this.bring(GENT, 'bnorte');
                const rooms = dice.shuffle(PLACES);
                this.crowd.filter(x => !NPCS.includes(x)).forEach((x, i) => this.bring(x, rooms[i % rooms.length], SPIRITS.includes(x) ? { shade: true, walks: true } : {}));
                const at = dice.shuffle(PLACES);
                const lay = (id, how, node, cell) => this.items.push({ id: 'clue_' + id, clue: id, quest: true, kind: id === 'note' ? 'paper' : 'quest', how, found: false, node, ...(cell || this.cellIn(node, this.occ)) });
                BOTTLES.forEach((id, i) => lay(id, 'ground', at[i]));
                lay('note', 'ground', at[3]);
                lay('dog', 'dig', at[4]);
                lay('bouquet', 'ground', null, { ...BED, locationPhrase: this.X('flower_bed') });
                for (const side of ['men', 'women'])
                    this.story.fallen.push(...this.story[side].slice(0, FIRST));
                [LADY, GENT].forEach(x => this.fallIn(x));
            }
            /** The night opens with the two friends talking: the companion stands next to the player. */
            besideMe() {
                const full = this.occupied(), spot = SIDES.map(([dx, dy]) => ({ x: this.p.x + dx, y: this.p.y + dy })).find(c => E.walkable(c.x, c.y) && !full.has(this.k(c)));
                full.delete(this.k(this.ent.lu));
                this.stand('lu', spot || this.stepTo(this.p, c => this.k(c) !== this.k(this.p), full) || this.ent.lu);
                this.occ.add(this.k(this.ent.lu));
            }
            /** From the player to the ghost of the companion's own, who waits; from then on the first of the line. */
            joinLine() {
                const st = this.story, lu = this.ent.lu, ghost = this.at(this.other), near = c => far(c, ghost) <= 2;
                if (this.ui.talking?.() === 'lu' || st.linger-- > 0)
                    return;
                if (near(lu)) {
                    st.joined = true;
                    return;
                }
                const to = this.stepTo(lu, near, this.crowded) || this.stepTo(lu, near, this.without(this.crowded, this.free));
                if (to)
                    this.pass('lu', to);
            }
            get crowd() { return [...this.story.men, ...this.story.women]; }
            gather() { this.company = []; }
            luArrive() {
                this.lu.rest = 2;
                this.playScene(this.c.scenes.open, 'lu');
            }
            /** The companion goes with the ghost that is not the player's, first of the line. */
            luStroll() {
                if (++this.lu.beat % WALK.beat || this.sceneBusy || ['telling', 'laughing'].includes(this.step))
                    return;
                const before = this.whereabouts;
                this.eased = new Set(); // who has already made room in this step
                if (!this.story.joined && !this.parted)
                    this.joinLine();
                [LADY, GENT].forEach(x => this.parted ? this.depart(x) : this.march(x));
                if (this.whereabouts !== before)
                    this.ui.update();
            }
            /** Nobody whispers of anything else tonight. */
            nearbyPair() { return null; }

            // --- who has been taken
            fallen(x) { return this.story.fallen.includes(x); }
            /** The one somebody runs after: the men after the lady, the women after the gentleman. */
            idol(x) { return this.story.men.includes(x) ? LADY : GENT; }
            get whereabouts() { return [LADY, GENT, 'lu', ...this.crowd].map(x => this.k(this.at(x))).join(); }
            /** Who walks behind one of the two, in the order they were taken. */
            train(x) { return [...x === this.other && this.story.joined && !this.over ? ['lu'] : [], ...this.story.fallen.filter(o => this.idol(o) === x)]; }
            stand(x, { x: cx, y: cy }) {
                Object.assign(this.at(x), { x: cx, y: cy });
                if (NPCS.includes(x) || x === 'lu')
                    this.npcNode[x] = E.nodeAt(cx, cy) || this.npcNode[x];
            }
            /** Cells nobody can step on: people, the player and the dog. */
            get crowded() { return this.occupied().add(this.k(this.p)); }
            /** The first step from one cell to the closest that will do; null when there is none, or he is there already. */
            stepTo(from, done, full) {
                const queue = [[from, null]], seen = new Set([this.k(from)]);
                for (const [c, first] of queue) {
                    if (done(c))
                        return first;
                    for (const [dx, dy] of SIDES) {
                        const n = { x: c.x + dx, y: c.y + dy }, k = this.k(n);
                        if (E.walkable(n.x, n.y) && !full.has(k) && !seen.has(k)) {
                            seen.add(k);
                            queue.push([n, first || n]);
                        }
                    }
                }
                return null;
            }
            /** Without another way, somebody who still stands there free makes room. */
            without(full, people) { const rest = new Set(full); people.forEach(o => rest.delete(this.k(this.at(o)))); return rest; }
            get free() { return this.crowd.filter(x => (this.parted || !this.fallen(x)) && !this.eased.has(x)); }
            /** One of them steps to a cell, and whoever was there and is free changes places. */
            pass(x, to) {
                const at = this.at(x), from = { x: at.x, y: at.y }, other = this.free.find(o => this.k(this.at(o)) === this.k(to));
                this.stand(x, to);
                if (other) {
                    this.stand(other, from);
                    this.eased.add(other);
                }
                return other ? null : from;
            }
            /** How the night finds them: each in the free cell closest to whoever goes before. */
            fallIn(x) {
                let last = this.at(x);
                for (const o of this.train(x)) {
                    const full = this.crowded;
                    full.delete(this.k(this.at(o)));
                    const queue = [last], seen = new Set([this.k(last)]);
                    for (const c of queue) {
                        if (c !== last && !full.has(this.k(c))) {
                            this.stand(o, c);
                            break;
                        }
                        for (const [dx, dy] of SIDES) {
                            const n = { x: c.x + dx, y: c.y + dy };
                            if (E.walkable(n.x, n.y) && !seen.has(this.k(n))) {
                                seen.add(this.k(n));
                                queue.push(n);
                            }
                        }
                    }
                    last = this.at(o);
                }
            }
            /** One step of a ghost and of the line behind: each goes where the one before was. With the player near, or
             *  talking to any of them, the ghost stands still; whoever was left behind catches up. */
            march(x) {
                const state = this.story.march[x], talking = this.ui.talking?.(), line = this.train(x), me = this.at(x);
                if (talking === x || line.includes(talking))
                    return;
                let left = null, swapped = null; // the cell just left by whoever goes before; who changed places with the ghost
                // Somebody a little behind is waited for, a step or two; whoever is still far comes on his own.
                const gap = [x, ...line].some((o, i, all) => i && [2, 3].includes(far(this.at(o), this.at(all[i - 1]))));
                state.held = gap && (state.held || 0) < WALK.holds ? (state.held || 0) + 1 : 0;
                if ((x !== this.other || this.story.joined) && far(me, this.p) > WALK.waits && !state.held && --state.rest <= 0) {
                    state.goal ??= this.whereTo(x);
                    const [cx, cy] = NODES[state.goal].c, there = c => far(c, { x: cx, y: cy }) <= 2 && !this.items.some(i => !i.found && i.x === c.x && i.y === c.y);
                    if (there(me))
                        Object.assign(state, { goal: null, rest: this.luRng.int(...WALK.rest) });
                    else {
                        const full = this.crowded;
                        // Through the line only when there is no other way: it closes up behind.
                        const to = this.stepTo(me, there, full) || this.stepTo(me, there, this.without(full, [...line, ...this.free]));
                        if (!to)
                            Object.assign(state, { goal: null, rest: 2 });
                        else {
                            // Somebody of the line stands there: those before close up behind, or, with gaps between them, the two change places.
                            const met = line.findIndex(o => this.k(this.at(o)) === this.k(to)), chain = [x, ...line.slice(0, met + 1)].map(o => this.at(o));
                            const closed = chain.every((c, i) => !i || beside(c, chain[i - 1]));
                            left = this.pass(x, to);
                            if (met >= 0 && !closed) {
                                this.stand(swapped = line[met], left);
                                left = null;
                            }
                        }
                    }
                }
                let before = me;
                for (const o of line) {
                    const at = this.at(o), full = this.crowded;
                    full.delete(this.k(at));
                    let to = null;
                    const goal = left && !full.has(this.k(left)) ? left : null, near = goal ? c => c.x === goal.x && c.y === goal.y : c => far(c, before) <= 1;
                    if (o !== swapped && (goal || far(at, before) > 1))
                        to = goal && beside(at, goal) ? goal : this.stepTo(at, near, full) || this.stepTo(at, near, this.without(full, this.free));
                    left = to && this.pass(o, to);
                    before = at;
                }
            }
            /** With a date to keep, each of the two goes off alone to a side of its own, and fades on the way. */
            depart(x) {
                const g = this.guests[x], state = this.story.march[x], side = x === LADY ? 0 : E.W - 1;
                if (!g.here)
                    return;
                const to = (state.gone = (state.gone || 0) + 1) <= WALK.away && this.stepTo(g, c => c.x === side, this.without(this.crowded, this.free));
                if (to)
                    this.pass(x, to);
                else
                    g.here = false;
            }
            /** The next place to be seen at: with light, if there is any, and not where the other one is or goes. */
            whereTo(x) {
                const o = x === LADY ? GENT : LADY, at = this.guests, not = [E.nodeAt(at[x].x, at[x].y), E.nodeAt(at[o].x, at[o].y), this.story.march[o].goal];
                const free = PLACES.filter(n => !not.includes(n)), lit = free.filter(n => !this.isDark(NODES[n].q));
                return this.luRng.pick(lit.length ? lit : free);
            }
            /** Close to either of them the head goes light: a little sanity, and again only after some minutes away. */
            meetApparitions() {
                if (this.parted)
                    return;
                const left = this.story.left = this.story.left || {}; // when he went away from each; null beside it
                for (const x of [LADY, GENT]) {
                    if (far(this.guests[x], this.p) > NEAR.cells) {
                        left[x] ??= this.min;
                        continue;
                    }
                    if (left[x] !== null && this.min - (left[x] ?? -99) >= NEAR.rest)
                        this.ui.log(this.X('near_' + x) + this.haunt(NEAR.san), 'warn');
                    left[x] = null;
                }
            }
            /** A sector goes dark: one more man and one more woman, and the ghosts go where there is light. */
            blackout(q) {
                if (this.parted)
                    return;
                const gone = ['men', 'women'].map(side => this.story[side].find(x => !this.fallen(x))).filter(Boolean);
                this.story.fallen.push(...gone);
                super.blackout(q);
                if (this.over)
                    return;
                if (gone.length)
                    this.ui.log(this.X('taken', { who: gone.map(nm).join(this.X('and')) }), 'warn');
                // Away from the dark at once, if that is where they were or were going.
                for (const x of [LADY, GENT]) {
                    const state = this.story.march[x], to = state.goal || E.nodeAt(this.guests[x].x, this.guests[x].y);
                    if (!to || this.isDark(NODES[to].q))
                        Object.assign(state, { goal: null, rest: 0 });
                }
            }

            // --- the score
            score(n) { this.story.points = Math.max(0, this.story.points + n); }
            did(deed) { return this.story.done.includes(deed); }
            /** A deed of the night, once. */
            deed(id) {
                if (this.did(id))
                    return;
                this.story.done.push(id);
                this.score(DEEDS[id]);
                this.ui.log(this.X('up', { n: DEEDS[id] }), 'clue');
            }
            get linesLeft() { return this.story.rounds.length - this.story.round; }
            /** The most that can still be reached. */
            get best() {
                const { points, done, lost } = this.story;
                return points + this.linesLeft * LINE + Object.keys(DEEDS).filter(d => !done.includes(d) && !lost.includes(d) && !(d === 'dog' && this.tired)).reduce((n, d) => n + DEEDS[d], 0);
            }
            get won() { return this.story.points >= WIN; }
            /** A mistake costs charm, sanity and energy, and the night when it can no longer be won. */
            miss({ points, san, en }) {
                this.score(-points);
                this.en = Math.max(0, this.en - en);
                this.ui.log(this.X('down', { n: points, san, en }), 'warn');
                if (this.shake(san))
                    return true;
                if (this.best < WIN)
                    this.lose('cold');
                return this.over;
            }
            get chapter() { let n = 0, act = 0; while (act < ACTS.length && this.story.round >= n + ACTS[act]) n += ACTS[act++]; return act; }
            /** Between two acts the ghost wants to see something other than words. */
            get waits() { return this.chapter < ACTS.length && this.story.done.length < NEEDS[this.chapter]; }
            get canTalk() { return this.linesLeft > 0 && !this.waits; }
            get gifts() { return ['bouquet', 'note'].filter(d => this.holds(d) && !this.did(d)); }
            get offers() { return this.gifts.length > 0 || this.story.scents.length > 0 || this.story.biscuit && !this.did('dance') || this.story.promises.length >= PROMISES && !this.did('confront'); }

            /** What is buried stays there without the strength to hold the leash, and nothing left to drink. */
            get tired() { return !this.holds('dog') && !this.affords('sniff') && !this.monster; }
            /** Nothing left to say, to find or to give: only the same promise can still be heard once more. */
            get cornered() {
                const { lost, right, biscuit } = this.story;
                if (this.over || this.parted || this.won || this.offers || this.canTalk)
                    return false;
                const open = d => !this.did(d) && !lost.includes(d) && !(d === 'dog' && this.tired);
                return !['bouquet', 'note', 'dog', 'perfume'].some(open) && (biscuit || this.did('dance'));
            }
            /** Whoever is in the line and has not been asked yet, the closest one first. */
            get unasked() { return this.story.fallen.filter(x => this.idol(x) === this.dear && !this.story.asked['denounce:' + x]).sort((a, b) => far(this.at(a), this.p) - far(this.at(b), this.p))[0]; }
            /** Not even that: somebody else has to be taken first, once more lamps are out. */
            get stuck() { return this.cornered && (this.did('confront') || !this.unasked); }
            /** The lamps wait for whoever is not getting anywhere, but not for whoever has nearly nothing left to do. */
            pace(dt) { if (!this.cornered) super.pace(dt); }
            /** With one way left, or none, the lamps go out one after the other; and without any the night ends at once. */
            hurry() {
                const st = this.story, { blackout } = this.w, next = E.QUADS.filter(q => !this.dark[q]).sort((a, b) => blackout[a] - blackout[b])[0];
                if (!this.parted && !this.won && this.best < WIN)
                    return this.lose('cold');
                if (!this.cornered) {
                    st.idle = 0;
                    return;
                }
                const { flickers, out } = HURRY[this.stuck ? 'stuck' : 'cornered'];
                if (++st.idle === flickers) {
                    blackout[next] = Math.min(blackout[next], this.min + 2);
                    this.ui.log(this.X('hurry'), 'warn');
                    this.ui.update();
                }
                else if (st.idle >= out) {
                    st.idle = 0;
                    this.accelerate();
                    this.ui.update();
                }
            }

            // --- where the night stands
            get hint() { return this.parted ? 'tell' : this.won ? 'date' : this.offers ? 'give' : this.canTalk ? 'court' : 'deed'; }
            get goal() { return this.cornered ? this.stuck ? this.X('goal_wait') : this.X('goal_ask', { who: nm(this.unasked) }) : this.X('goal_' + this.hint); }
            get tally() { return `${this.story.points}/${WIN}`; }
            /** The man of bronze reads from the books of others tonight, and what he picks fits the mood the ghost will be in, or
             *  what the night asks for. Each of the readings can be listened to once; only the first one rests. */
            get bench() {
                const { rounds, round, done } = this.story, mood = ([act, i]) => this.c.rounds[act][i].mood;
                const about = this.hint === 'court' ? this.now.mood : { give: 'deed', tell: 'date' }[this.hint] || this.hint, pool = this.c.quotes[about];
                // The same mood again, or another deed: another book, if there is one.
                const past = about === 'deed' ? done.length : about === 'date' ? 0 : rounds.slice(0, round).filter(r => mood(r) === about).length;
                const n = (this.w.seed + past) % pool.length, { says, says_lu } = pool[n];
                return { passage: `${about}.${n}`, says: Localization.lead === 'lu' ? says_lu : says };
            }
            get benchFirst() { return this.heard?.length ? this.X('bench_again') : this.c.bench_first; }
            get benchCalm() { return this.heard?.length ? 0 : super.benchCalm; }
            quote(id) {
                const [about, n] = id.split('.'), { by, text } = this.c.quotes[about][n];
                if (!(this.heard = this.heard || []).includes(id))
                    this.heard.push(id);
                return `“${text}”\n— ${by}`;
            }
            nextLead() { return this.over || this.step === 'laughing' ? '' : this.goal + (this.hint === 'deed' && (!this.cornered || this.stuck) ? '' : this.bearing(this.goalAt)); }
            /** Whom the goal is about: the ghost and, when there is a date, the companion, who has to hear of it. */
            get goalOf() { return this.parted ? 'lu' : this.cornered && !this.stuck ? this.unasked : this.dear; }
            get goalAt() { return this.at(this.goalOf); }
            get landmark() { const { x, y } = this.goalAt; return { x, y, name: nm(this.goalOf) }; }
            get noScent() { return this.X('no_scent'); }

            // --- the conversation
            get now() {
                const [act, i] = this.story.rounds[this.story.round], round = this.c.rounds[act][i], all = this.c.moods[round.mood];
                return { ...round, gesture: all.gestures[(this.w.seed + this.story.round) % all.gestures.length], tip: all.tip };
            }
            /** One line of the ghost, and three ways to answer, in an order of this night. */
            converse(tip) {
                if (this.over)
                    return;
                const { gesture, says, answers, tip: help } = this.now, order = E.RNG((this.w.seed + 7919 * (this.story.round + 1)) >>> 0).shuffle([0, 1, 2]);
                this.ui.dialog({ who: this.dear, q: tip && this.X('signal'), text: `${gesture}\n\n${says}${tip ? `\n\n${nm('lu')}: ${fill(help, this.names)}` : ''}`, options: [
                    ...order.map(n => this.option(answers[n][0], () => this.answer(n), { cost: 'topic', hot: true })),
                    ...tip ? [] : [this.option(this.X('signal'), () => this.converse(true), { cost: 'topic' })],
                    this.leaving()] });
            }
            answer(n) {
                const { answers } = this.now, [line, reply] = answers[n], act = this.chapter;
                this.story.round++;
                if (n === 0) {
                    this.score(LINE);
                    this.ui.log(this.X('up', { n: LINE }), 'clue');
                }
                else if (this.miss(WRONG))
                    return;
                const moved = this.chapter !== act && !this.won && this.linesLeft > 0;
                this.menuGuest(this.dear, reply + (moved ? '\n\n' + this.X(this.waits ? 'pause' : 'next_act') : ''), line);
                this.ui.update();
            }
            menuGuest(x, text, q) {
                if (this.over)
                    return;
                if (this.parted && [LADY, GENT].includes(x))
                    return this.ui.dialog({ who: x, text: this.X('leaves_' + x), options: [this.leaving()] });
                if (x === this.dear)
                    return this.menuDear(text, q);
                if (x === this.other)
                    return this.ui.dialog({ who: x, q, text: text || this.next(x, this.c.rival), options: [this.option(this.X('talk'), () => this.menuGuest(x, this.next(x, this.c.rival), this.X('talk')), { cost: 'topic' }), this.leaving()] });
                this.menuPerson(x, text, q);
            }
            menuDear(text, q) {
                const o = [], give = id => this.option(this.X('do_' + id), () => { this.deed(id); this.ui.closeDialog(); this.playScene(this.c.scenes[id], this.dear); }, { cost: 'trade', hot: true });
                if (this.won)
                    o.push({ label: this.X('do_date'), hot: true, fn: () => this.date() });
                else {
                    if (this.canTalk)
                        o.push({ label: this.X(this.story.round ? 'go_on' : 'come_near'), hot: true, fn: () => this.converse() });
                    this.gifts.forEach(id => o.push(give(id)));
                    if (this.story.biscuit && !this.did('dance'))
                        o.push(give('dance'));
                    if (this.story.promises.length >= PROMISES && !this.did('confront'))
                        o.push(give('confront'));
                }
                o.push(this.leaving());
                this.ui.dialog({ who: this.dear, q, text: text || this.X(this.won ? 'dear_won' : this.waits ? 'dear_waits' : this.canTalk ? 'dear_open' : 'dear_silent'), options: o });
            }
            /** The date is made: the two ghosts leave, the companion hears of it, and they laugh. The page calls sceneOver()
             *  after the last line of a scene. */
            date() {
                this.story.step = 'leaving';
                this.ui.closeDialog();
                this.playScene(this.c.scenes.date, this.dear);
                this.sceneOver();
            }
            sceneOver() {
                if (this.over || this.sceneBusy)
                    return;
                if (this.step === 'leaving') {
                    this.story.step = 'after';
                    this.ui.log(this.X('they_leave'), 'npc');
                }
                else if (this.step === 'telling') {
                    Object.assign(this.story, { step: 'laughing', laugh: LAUGH });
                    this.lines = []; // nobody else has the word now
                    ['lu', 'me'].forEach(who => this.say(who, this.X('laugh_' + who)));
                }
                else
                    return;
                this.ui.update();
            }
            /** The date is made, and nothing can go wrong any more. */
            get parted() { return ['after', 'telling', 'laughing', 'done'].includes(this.step); }
            get laughs() { return this.step === 'laughing' || this.step === 'telling' && this.pagesToRead?.length <= 3; }
            get failing() { return this.parted ? null : super.failing; }
            checkDeath() {
                if (this.parted) {
                    this.hp = Math.max(1, this.hp);
                    this.san = Math.max(1, this.san);
                }
                super.checkDeath();
            }
            luHail() { if (!this.parted) super.luHail(); }
            talkLu(item) {
                if (!this.parted)
                    return super.talkLu(item);
                if (this.step === 'after')
                    this.ui.dialog({ who: 'lu', text: this.X('tell_open'), options: [{ label: this.X('tell'), hot: true, fn: () => this.tell() }, this.leaving()] });
            }
            tell() {
                this.story.step = 'telling';
                for (const x of [LADY, GENT])
                    this.guests[x].here = false;
                this.ui.closeDialog();
                this.playScene(this.c.scenes.tell, 'lu');
                this.sceneOver();
            }
            /** They laugh for a while in the square before the night ends. */
            laugh() {
                const st = this.story;
                if (st.laugh-- > 0)
                    return this.ui.update();
                st.step = 'done';
                this.win('win');
            }
            /** The scent waits for him to stand still: on the way around a line of people his cell may pass right by the ghost. */
            idle() {
                super.idle();
                this.sceneOver();
                if (this.step === 'laughing' && !this.over)
                    return this.laugh();
                if (!this.over && !this.sceneBusy && !this.ui.talking?.()) {
                    this.hurry();
                    if (this.over)
                        return;
                    const before = this.story.scents.length;
                    this.smelt();
                    if (before && !this.story.scents.length)
                        this.ui.update();
                }
            }

            // --- everybody else
            menuNPC(x, text, q) { if (!this.over) this.menuPerson(x, text, q); }
            greeting(x) { return this.crowd.includes(x) ? this.wordOf(x) : super.greeting(x); }
            callOf(x) { return x === this.dear || x === this.other ? this.X('call_' + x) : this.wordOf(x); }
            hail0(x) { return this.callOf(x); }
            /** What somebody says unasked: whoever was taken speaks of nothing else. */
            wordOf(x) { const { call, love } = this.c.people[x]; return !this.fallen(x) ? call : this.parted ? this.next(x, this.c.broken[this.idol(x)]) : this.next(x, love); }
            menuPerson(x, text, q) {
                const { knows, love, defends } = this.c.people[x], o = [], again = (label, answer) => this.option(label, () => this.menuPerson(x, answer(), label), { cost: 'topic', hot: true });
                if (this.parted)
                    o.push({ ...again(this.X('talk'), () => this.wordOf(x)), hot: false });
                else if (this.fallen(x)) {
                    if (!this.story.asked['denounce:' + x])
                        o.push(this.option(this.X(this.idol(x) === LADY ? 'denounce_lady' : 'denounce_gent'), () => {
                            this.story.asked['denounce:' + x] = true;
                            if (this.idol(x) === this.dear)
                                this.story.promises.push(x);
                            this.note(x, defends);
                            const all = this.story.promises.length === PROMISES && this.idol(x) === this.dear;
                            this.menuPerson(x, defends + (all ? '\n\n' + this.X('promises') : ''), this.X(this.idol(x) === LADY ? 'denounce_lady' : 'denounce_gent'));
                        }, { cost: 'question', hot: true }));
                    o.push({ ...again(this.X('talk'), () => this.next(x, love)), hot: false });
                }
                else if (!this.story.asked['likes:' + x])
                    o.push(again(this.X('ask_likes'), () => {
                        this.story.asked['likes:' + x] = true;
                        const all = this.c.likes[this.story.right], said = fill(knows, { clue: all[this.crowd.indexOf(x) % all.length] });
                        this.note(x, said);
                        return said;
                    }));
                o.push(this.leaving());
                this.ui.dialog({ who: x, q, text: text || (NPCS.includes(x) ? this.opening(x) : this.wordOf(x)), options: o });
            }

            // --- what lies about
            take(item) {
                if (item.clue == null)
                    return super.take(item);
                super.take(item);
                if (item.clue === 'dog' || BOTTLES.includes(item.clue)) {
                    this.offerBottle(item, this.clueText(item));
                    return true;
                }
                const [title, look] = this.clueOf(item.clue);
                this.ui.paper({ title, text: fill(look, this.names) }, item);
            }
            /** Bottles in the pocket that nobody has put on yet. */
            get bottles() { return [...BOTTLES, 'dog'].filter(id => this.holds(id) && !this.story.asked['used:' + id] && !(id === this.story.right && this.story.lost.includes('perfume'))); }
            /** What the bag holds tonight: a bottle can be put on at any time, the rest waits for the ghost. */
            get bag() {
                const treat = this.dear === GENT ? 'churu' : 'biscuit', wait = this.X('bag_wait');
                const thing = id => { const [name, look] = this.clueOf(id); return { id, item: { clue: id }, name, text: fill(look, this.names) }; };
                return [...this.bottles.map(id => ({ ...thing(id), act: this.X(id === 'dog' ? 'wear_dog' : 'wear'), use: () => this.wear(id) })),
                    ...this.gifts.map(id => ({ ...thing(id), note: wait })),
                    ...this.story.biscuit && !this.did('dance') ? [{ id: treat, item: { id: treat }, name: this.X('bag_treat'), text: '', note: wait }] : []];
            }
            offerBottle(item, text) {
                const id = item.clue;
                this.ui.dialog({ who: 'me', item, text, options: [this.option(this.X(id === 'dog' ? 'wear_dog' : 'wear'), () => this.wear(id), { cost: 'topic', hot: true }), { label: this.X('keep'), leave: true, fn: () => this.ui.closeDialog() }] });
            }
            /** To put it on is one thing; what it does is felt only close to the ghost. */
            wear(id) {
                this.story.asked['used:' + id] = true;
                this.story.scents.push(id);
                this.ui.closeDialog();
                this.playScene(this.c.scenes[id === 'dog' ? 'dog' : 'perfume'], 'me');
                this.smelt();
                this.ui.update();
            }
            /** Close enough, the ghost smells whatever is new on the two of them. One wrong bottle spoils any other. */
            smelt() {
                const st = this.story, all = st.scents, own = all.filter(id => id !== 'dog');
                if (!all.length || this.over || this.parted || far(this.guests[this.dear], this.p) > SCENT)
                    return;
                st.scents = [];
                if (all.includes('dog')) {
                    this.deed('dog');
                    this.playScene(this.c.scenes.dog_near, this.dear);
                }
                if (own.length && own.every(id => id === st.right)) {
                    this.deed('perfume');
                    this.playScene(this.c.scenes.perfume_near, this.dear);
                }
                else if (own.length) {
                    // The wrong one covers the right one, and the right one is nowhere to be found any more.
                    const had = this.did('perfume');
                    if (had)
                        st.done.splice(st.done.indexOf('perfume'), 1);
                    if (!st.lost.includes('perfume'))
                        st.lost.push('perfume');
                    const right = this.items.find(i => i.clue === st.right);
                    if (!right.found)
                        Object.assign(right, { found: true, gone: true });
                    if (!this.miss({ ...STINK, points: STINK.points + (had ? DEEDS.perfume : 0) }))
                        this.playScene(this.c.scenes.stink, this.dear);
                }
            }
            holds(id) { return this.items.some(i => i.clue === id && i.found && !i.gone); }
            get have() { return this.hunted.filter(i => i.found && !i.gone); }

            // --- the companion
            luExtras() {
                const o = this.bottles.map(id => this.option(this.X(id === 'dog' ? 'wear_dog_named' : 'wear_named', { name: this.clueOf(id)[0] }), () => this.wear(id), { cost: 'topic' }));
                if (!this.story.biscuit)
                    o.push(this.option(this.X('ask_treat'), () => {
                        this.story.biscuit = true;
                        this.luSay(this.X('ask_treat'), this.X('treat'), { id: this.dear === GENT ? 'churu' : 'biscuit' });
                    }, { cost: 'topic', hot: true }));
                return o;
            }
            /** How it goes on the other side: the two advance together. */
            luGreeting() {
                if (this.lu.trust < 45)
                    return super.luGreeting();
                const all = this.c.reports;
                return this.won ? this.X('lu_date') : all[Math.min(all.length - 1, Math.floor(this.story.points / (WIN / all.length)))];
            }
            luOpening() { return this.luGreeting(); }
            /** An idea not tried yet, another one each time. */
            luNextText() {
                if (this.won)
                    return this.X('lu_date');
                const open = Object.keys(DEEDS).filter(d => !this.did(d) && !this.story.lost.includes(d) && !this.story.scents.some(id => (id === 'dog' ? 'dog' : 'perfume') === d));
                return open.length ? this.X('tip_' + open[this.story.tip++ % open.length]) : this.X('tip_none');
            }

            // --- the end
            fall(why, win) { return win ? 'hearts' : 'empty'; }
            /** The night is lost: the two ghosts leave by the closest side of the square with everybody behind them, while the
             *  companion comes back to the player. Called by the page a step at a time; at last only the man on the bench is left. */
            aftermath() {
                const st = this.story, all = [LADY, GENT, ...this.crowd];
                if (this.emptied)
                    return;
                if (!st.out) {
                    st.out = { beats: 0, side: this.at(this.dear).x < E.W / 2 ? 0 : E.W - 1 };
                    st.fallen = [...st.fallen, ...this.crowd.filter(x => !this.fallen(x))];
                }
                if (st.out.beats >= EXIT.beats * EXIT.beat || all.every(x => !this.visible(x))) {
                    all.forEach(x => { this.at(x).here = false; });
                    this.emptied = true;
                    return;
                }
                if (st.out.beats++ % EXIT.beat)
                    return;
                const walks = (x, done) => { const at = this.at(x), full = this.crowded; full.delete(this.k(at)); return this.stepTo(at, done, full); };
                for (const x of [LADY, GENT]) {
                    let before = null, left = null; // whoever goes before, and the cell he has just left
                    for (const o of [x, ...this.train(x)]) {
                        const at = this.at(o), from = { x: at.x, y: at.y };
                        if (at.here === false)
                            continue;
                        if (at.x === st.out.side) {
                            at.here = false;
                            continue;
                        }
                        const out = c => c.x === st.out.side, near = c => far(c, before) <= 1;
                        const to = left && beside(at, left) && !this.crowded.has(this.k(left)) ? left : before && far(at, before) <= 1 ? null : before && walks(o, near) || walks(o, out);
                        if (to)
                            this.stand(o, to);
                        left = to && from;
                        before = at;
                    }
                }
                const to = far(this.ent.lu, this.p) > 1 && walks('lu', c => far(c, this.p) <= 1);
                if (to)
                    this.stand('lu', to);
            }
            face(win) { return win ? this.dear : 'lu'; }
        };
    }
    const api = { valentine, START, WIN, DEEDS, LINE, WRONG, STINK, NEAR, SCENT, WALK, HURRY, ACTS, NEEDS, PROMISES, FIRST, EXIT, BOTTLES, MEN, WOMEN, LADY, GENT, BED };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.Valentine = api;
})(typeof window !== 'undefined' ? window : globalThis);
