/* The crime with a stakeout: the reel of film the killer could not find is in the player's hands. It can be left in
 * sight as bait, and whoever comes for it is seen from a hiding place. Asked, they say who told them of the reel, and
 * that person confirms it or not. In this crime the killer lies about the reel too, and nobody else does: two who tell
 * the same story of it are both ruled out, and when they do not one of the two is lying. The rest of the crime is one
 * like the others (src/clear.js), and can be solved without the reel. Texts are "stakeout." in the tales of the locales. */
(function load(root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports;
    const Localization = node ? require('./localization.js') : root.Localization;
    const E = node ? require('./engine.js') : root.Engine;
    const { nm } = node ? require('./game.js') : root.GameAPI;
    const { NPCS, NODES, NODE_IDS, MAP, W, H } = E;
    const ID = 'sessao';
    const T = (key, values = {}) => Localization.tale('stakeout.' + key).replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
    const the = x => Localization.t('game.the_' + x);
    const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    const STEP = 0.2; // minutes a regular takes for one cell on the way to the reel, and one beat of the wait
    // What one sees from a hiding place fits in the picture, which is wider than it is tall.
    const CLOSE = 3, SIGHT = [7, 5], NIGHT_SIGHT = 3, NOTICE = 8;
    const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const stone = (x, y) => MAP.T[y]?.[x] === 'm' && MAP.G[y][x] !== '~';
    /** No monument stands between two cells; one sees over the beds and the pond. */
    function clear(a, b) {
        const n = far(a, b);
        for (let i = 1; i < n; i++)
            if (stone(Math.round(a.x + (b.x - a.x) * i / n), Math.round(a.y + (b.y - a.y) * i / n)))
                return false;
        return true;
    }
    const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    /** A monument at his side and nearer to the reel than he is: he looks past its edge. Behind his back it hides nothing. */
    const covered = (p, at) => [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => stone(p.x + dx, p.y + dy) && gap({ x: p.x + dx, y: p.y + dy }, at) < gap(p, at)));

    const night = (Clear, { who, cap }) => class Night extends Clear {
        /** What the diary keeps of the reel. */
        jot(key, values) { (this.story.reel = this.story.reel || []).push(cap(T(key, values))); }
        traces() { return [...super.traces(), ...(this.story.reel || [])]; }
        X(key, values) { return super.X(key === 'rule' ? 'rule_reel' : key, values); }
        goLive(...args) {
            super.goLive(...args);
            this.reelRng = E.RNG((this.w.seed ^ 0x2e5e55a1) >>> 0);
            // step: hidden, held, out (left as bait), his (taken in front of us), gone (taken unseen)
            this.reel = { step: 'hidden', came: [], caught: {}, holder: null, who: null, wait: 0, walked: 0, held: 0, last: 0, at: null };
            const occ = this.occupied(), cells = [];
            occ.add(this.k(this.p));
            this.items.forEach(i => occ.add(this.k(i)));
            const place = this.reelRng.pick(NODE_IDS.filter(n => n !== this.w.S && n !== 'teatro' && n !== this.node));
            const [x0, y0, x1, y1] = NODES[place].zone;
            for (let y = y0; y <= y1; y++)
                for (let x = x0; x <= x1; x++)
                    if (MAP.T[y][x] === 'g' && !occ.has(x + ',' + y))
                        cells.push({ x, y });
            this.items.push({ id: 'reel', kind: 'reel', found: false, node: place, ...this.reelRng.pick(cells) });
            this.ui.log(nm('lu') + ': ' + T('told', { where: NODES[place].locationPhrase }), 'npc');
        }
        get bait() { return this.items.find(i => i.id === 'reel'); }
        laid(item) { return item === this.bait && this.reel.step === 'out'; }
        // --- where one can watch from
        sees(at, from = this.p) {
            const near = this.isDark(this.quadAt(at)) ? far(from, at) <= NIGHT_SIGHT : Math.abs(from.x - at.x) <= SIGHT[0] && Math.abs(from.y - at.y) <= SIGHT[1];
            return near && clear(from, at);
        }
        /** Where the picture leans: to the reel during the wait, and to whoever took it until he moves or talks. */
        get lookout() { const r = this.reel; return r && (this.staking || r.step === 'his' && r.from === this.k(this.p)) ? r.at : null; }
        /** Why this cell is no hiding place for the reel at `at`, or null when it is one. */
        flaw(at, from = this.p) {
            if (far(from, at) < CLOSE) return 'near';
            if (!this.sees(at, from)) return 'blind';
            if (!this.isDark(this.quadAt(from)) && !covered(from, at)) return 'open';
            if (this.min < this.emberUntil) return 'ember';
            return null;
        }
        /** Whoever comes for the reel would see the player standing there. */
        get exposed() {
            const at = this.reel.at;
            return far(this.p, at) <= NOTICE && clear(this.p, at) && !['blind', null].includes(this.flaw(at));
        }
        /** The closest hiding place for a reel at `at`, on foot. */
        hideout(at) {
            const D = E.bfs(this.p.x, this.p.y);
            let best = null;
            for (let y = Math.max(0, at.y - SIGHT[1]); y <= Math.min(H - 1, at.y + SIGHT[1]); y++)
                for (let x = Math.max(0, at.x - SIGHT[0]); x <= Math.min(W - 1, at.x + SIGHT[0]); x++)
                    if (D[y][x] < (best ? best.d : Infinity) && [null, 'ember'].includes(this.flaw(at, { x, y })))
                        best = { x, y, d: D[y][x] };
            return best;
        }
        // --- the reel
        take(item) {
            if (item.id !== 'reel')
                return super.take(item);
            const first = this.reel.step === 'hidden';
            item.found = true;
            this.keepReel();
            if (first)
                this.jot('card_found');
            this.ui.log(T(first ? 'found' : 'back'), 'item');
            this.ui.update();
        }
        keepReel() { Object.assign(this.reel, { step: 'held', holder: null, who: null, at: null }); this.staking = null; }
        things() {
            const list = super.things(), { step } = this.reel || {};
            if (step === 'held' && !this.items.some(i => this.inSight(i) && far(i, this.p) === 0))
                list.push({ label: T('leave'), fn: () => this.leaveReel() });
            if (step === 'out' && far(this.p, this.reel.at) >= CLOSE && !this.staking)
                list.push({ label: T('stake'), fn: () => this.stake() });
            return list;
        }
        /** From a hiding place the wait comes first, before the people around. */
        atHand() {
            const all = super.atHand(), i = all.findIndex(o => o.id === T('stake'));
            return i > 0 && !this.flaw(this.reel.at) ? [all[i], ...all.filter((_, j) => j !== i)] : all;
        }
        leaveReel() {
            if (this.over || this.busy || this.reel.step !== 'held')
                return;
            const at = { x: this.p.x, y: this.p.y };
            Object.assign(this.bait, at, { found: false, node: this.node });
            Object.assign(this.reel, { step: 'out', at, who: null, wait: 1 + this.reelRng.f() * 1.5, walked: 0, held: 0, last: this.min });
            this.ui.log(T(this.hideout(at) ? 'left' : 'left_open'), 'hint');
            this.advance(0.25);
        }
        stake() {
            const flaw = this.flaw(this.reel.at);
            if (flaw) {
                this.ui.log(T('flaw_' + flaw), 'warn');
                return this.ui.update();
            }
            this.staking = this.k(this.p);
            this.ui.log(T('waiting'), 'dim');
            this.ui.update();
        }
        /** The wait passes by itself, a beat at a time, until he moves or something happens. */
        idle() {
            super.idle();
            if (!this.staking || this.over || this.busy)
                return;
            if (this.reel.step !== 'out' || this.staking !== this.k(this.p) || this.flaw(this.reel.at)) {
                this.staking = null;
                return this.ui.update();
            }
            this.advance(STEP);
        }
        afterAdvance() {
            super.afterAdvance();
            const r = this.reel;
            if (!r)
                return;
            const dt = this.min - r.last;
            r.last = this.min;
            if (r.step === 'gone' && !r.missed && far(this.p, r.at) <= CLOSE) {
                r.missed = true;
                this.ui.log(T('gone'), 'warn');
            }
            if (r.step !== 'out')
                return;
            if (!r.who) {
                // Nobody comes while the player is in plain sight of it.
                if (r.empty || this.exposed)
                    return;
                r.wait -= dt;
                if (r.wait <= 0)
                    this.callSomebody();
                return;
            }
            r.walked += dt / STEP;
            for (; r.walked >= 1 && r.step === 'out' && r.who; r.walked--)
                this.approach();
        }
        callSomebody() {
            const r = this.reel, pool = NPCS.filter(x => !r.came.includes(x) && !this.refusing[x]);
            if (!pool.length) {
                r.empty = true;
                return this.ui.log(T('nobody'), 'dim');
            }
            // The killer wants it more than the others, and is still mostly not the one who comes.
            r.who = this.reelRng.pick(pool.includes(this.w.A) ? [...pool, this.w.A] : pool);
            r.held = 0;
        }
        approach() {
            const r = this.reel, x = r.who, at = this.ent[x];
            if (this.refusing[x]) {
                r.who = null;
                return;
            }
            if (this.ui.talking?.() === x)
                return;
            if (this.exposed && far(at, r.at) <= NOTICE) {
                if (this.visible(x))
                    this.ui.log(T('turned', { who: nm(x) }), 'warn');
                Object.assign(r, { who: null, wait: 2 });
                this.staking = null;
                return;
            }
            if (far(at, r.at) > 1) {
                const D = E.bfs(r.at.x, r.at.y), occ = this.occupied();
                occ.add(this.k(this.p));
                const closer = c => SIDES.map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy })).filter(n => E.walkable(n.x, n.y) && D[n.y][n.x] < D[c.y][c.x]);
                const ways = closer(at);
                let next = ways.find(c => !occ.has(this.k(c)));
                // Whoever stands in the way for long is walked past, however many they are.
                if (!next && ++r.held > 3)
                    for (next = ways[0]; next && occ.has(this.k(next));)
                        next = closer(next).find(c => !occ.has(this.k(c))) || closer(next)[0];
                if (next) {
                    r.held = 0;
                    this.ent[x] = { x: next.x, y: next.y };
                    this.npcNode[x] = E.nodeAt(next.x, next.y) || this.npcNode[x];
                }
                if (this.lu.with === x)
                    this.luLeave();
                // The last ones may stand right by the reel.
                if (next || r.held <= 3)
                    return;
            }
            this.taken(x);
        }
        taken(x) {
            const r = this.reel, seen = this.sees(r.at) && !this.exposed;
            this.bait.found = true;
            this.staking = null;
            r.came.push(x);
            Object.assign(r, { step: seen ? 'his' : 'gone', holder: x, who: null, missed: false, scent: false, from: seen ? this.k(this.p) : null });
            if (seen) {
                this.catch(x);
                this.ui.log(T('caught', { who: nm(x) }), 'clue');
            }
        }
        /** The player knows who has it. What they will say of it is settled now. */
        catch(x) {
            const others = NPCS.filter(n => n !== x && !this.refusing[n]);
            const other = this.reelRng.pick(others.length ? others : NPCS.filter(n => n !== x));
            this.reel.caught[x] = { other, honest: x !== this.truth.killer && other !== this.truth.killer, told: false, answer: null };
            this.jot('card_caught', { who: who(x), where: this.placeOf(this.reel.at), clock: this.clock });
        }
        placeOf(at) { const n = E.nodeAt(at.x, at.y); return n ? NODES[n].locationPhrase : T('somewhere'); }
        sniff(target) {
            const r = this.reel;
            if (r?.step !== 'gone' || r.scent || !r.missed || target || far(this.p, r.at) > CLOSE || !this.affords('sniff') || this.over || this.busy)
                return super.sniff(target);
            this.pay('sniff');
            if (this.over)
                return;
            r.scent = this.truth.smells[r.holder];
            this.jot('card_scent', { smell: r.scent });
            this.ui.log(T('scent', { smell: r.scent }), 'clue');
            this.ui.update();
        }
        /** What the reel adds to a conversation with a regular. */
        extras(x) {
            const r = this.reel, o = [];
            if (!r)
                return o;
            const ask = (label, fn) => o.push({ label, cost: 'topic', hot: true, fn: () => {
                this.pay('topic');
                if (this.over)
                    return;
                const [line, learn] = [fn()].flat();
                this.ui.log(`${nm(x)}: ${line}`, 'npc');
                if (learn)
                    this.ui.log(learn, 'clue');
                this.menuNPC(x, line, label, learn);
            } });
            const own = r.caught[x];
            if (r.step === 'his' && r.holder === x && own)
                ask(T('ask'), () => {
                    own.told = true;
                    this.keepReel();
                    this.jot('card_told', { who: who(x), other: the(own.other) });
                    this.ui.log(T('returned'), 'item');
                    return T('why_' + x, { other: the(own.other) });
                });
            // The dog has the scent of whoever took it unseen; more than one person may smell of it.
            if (r.step === 'gone' && r.scent === this.truth.smells[x] && this.known.smelt.includes(x) && !(r.cleared || []).includes(x))
                ask(T('ask_scent', { smell: r.scent }), () => {
                    if (x !== r.holder) {
                        (r.cleared ||= []).push(x);
                        return T('not_me');
                    }
                    r.step = 'his';
                    this.catch(x);
                    return T('it_was_me');
                });
            for (const [y, c] of Object.entries(r.caught))
                if (c.told && c.other === x && !c.answer)
                    ask(T('check', { who: the(y) }), () => {
                        c.answer = c.honest ? 'yes' : 'no';
                        this.jot('card_' + c.answer, { who: who(x), other: the(y) });
                        return [T(c.answer + '_' + x), c.honest ? cap(T('card_yes', { who: who(x), other: the(y) })) : this.reelClash(y, x)];
                    });
            return o;
        }
        // --- the reel as a proof
        reelClash(x, y) { return this.X('clash_reel', { who: who(x), by: who(y) }); }
        get denied() { return Object.entries(this.reel?.caught || {}).filter(([, c]) => c.answer === 'no').map(([x, c]) => [x, c.other]); }
        get clashed() { return [...super.clashed, ...this.denied.map(p => this.reelClash(...p))]; }
        conflicts(x, y) { return super.conflicts(x, y) || this.denied.some(p => p.includes(x) && p.includes(y)); }
        reasons(x) {
            return [...super.reasons(x), ...Object.entries(this.reel?.caught || {}).filter(([y, c]) => c.answer && (y === x || c.other === x))
                .map(([y, c]) => ({ id: 'reel:' + y, text: cap(T('card_' + c.answer, { who: who(c.other), other: the(y) })) }))];
        }
        weigh(x, id) {
            if (!id.startsWith('reel:'))
                return super.weigh(x, id);
            const y = id.slice(5), c = this.reel.caught[y];
            return c.answer === 'yes' ? { why: 'reel', by: x === y ? c.other : y } : { no: 'reel' };
        }
        plan() {
            const r = this.reel, near = at => far(this.p, at) <= 1;
            if (!r || !this.known.smell || this.possible.length === 1 && r.step !== 'out')
                return super.plan();
            const ask = (text, x) => ({ stage: 'reel', text, at: this.ent[x], acts: this.adjacentAll().includes(x) ? [x] : [] });
            const pick = (text, at) => ({ stage: 'reel', text, at, acts: near(at) ? ['pick'] : [] });
            if (r.step === 'his' && !this.refusing[r.holder])
                return ask(T('lead_ask', { who: nm(r.holder) }), r.holder);
            if (r.step === 'out') {
                const flaw = this.flaw(r.at), spot = flaw && this.hideout(r.at);
                // Nowhere to watch it from, or nobody left to come: it is better taken elsewhere.
                if (r.empty || flaw && !spot)
                    return pick(T('lead_back'), r.at);
                return spot ? { stage: 'reel', text: T('lead_hide'), at: spot } : { stage: 'reel', text: T(this.staking ? 'lead_waiting' : 'lead_wait'), acts: [T('stake')] };
            }
            for (const [y, c] of Object.entries(r.caught))
                if (c.told && !c.answer)
                    return ask(T('lead_check', { who: nm(y), other: the(c.other) }), c.other);
            if (r.step === 'gone' && r.missed && !r.scent)
                return { stage: 'reel', text: T('lead_scent'), at: r.at, acts: far(this.p, r.at) <= CLOSE ? ['sniff'] : [] };
            if (r.step === 'hidden')
                return pick(T('lead_find', { where: NODES[this.bait.node].locationPhrase }), this.bait);
            if (r.step === 'held' && !r.came.length)
                return { stage: 'reel', text: T('lead_leave'), acts: this.hideout(this.p) ? [T('leave')] : [] };
            return super.plan();
        }
        // --- the show, or the blank wall
        ending(win, why) {
            const r = this.reel, A = this.truth.killer, end = super.ending(win, why);
            const ours = r && (['held', 'out', 'his'].includes(r.step) || r.holder === A);
            const coda = !r ? '' : !win ? T(ours ? 'end_lost' : 'end_lost_gone') : !ours ? T(r.step === 'hidden' ? 'end_unfound' : 'end_blank')
                : T('end_show') + '\n' + T(A === 'tereza' ? 'end_show_alone' : 'end_show_tereza');
            // What is seen on the wall of the Theatro before the last page (square/screening.gd), and by whom.
            const vision = !win || !r || r.step === 'hidden' && !ours ? undefined : ours ? 'film' : 'blank';
            this.screening = vision ? { kind: vision, crowd: [...NPCS.filter(x => x !== A), 'lu', 'me'] } : null;
            return { ...end, vision, text: [...end.text.slice(0, -1), ...coda.split('\n').filter(Boolean), end.text.at(-1)] };
        }
    };
    const api = { load: () => load(root), ID, night, STEP, stone, covered, clear };
    if (node)
        module.exports = api;
    else
        root.Stakeout = api;
})(typeof window !== 'undefined' ? window : globalThis);
