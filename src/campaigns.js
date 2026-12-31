/* The campaigns of Carmen and the notaries, and the special nights: Dra. Samantha and her toads, the King in Yellow, Carmen, Dr. Emi's table, the datacenter of
 * the Mi-Go and the notaries' mafia. Whoever belongs to a campaign only exists in its cases. Each case has one
 * mechanic no other has, and one way to win that its own texts give away. Texts are in the "campaign" part of
 * the locales; the page and Godot learn from "omen" how the night looks. */
(function(root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports;
    const Localization = node ? require('./localization.js') : root.Localization;
    const E = node ? require('./engine.js') : root.Engine;
    const { valentine } = node ? require('./valentine.js') : root.Valentine;
    const { common: COMMON, cases: CASES } = Localization.campaign;
    /** Cells whose middle is open grass in the painting, with room for the whole thing: away from paths, water,
     *  lamps, monuments and the treetops that would hide it. Measured on the art; the grid does not know. */
    const LAWNS = {
        table: [[14, 4], [22, 4], [4, 5], [24, 5], [27, 5], [7, 6], [13, 6], [15, 6], [18, 6], [19, 6], [7, 7], [8, 7], [9, 8], [23, 8], [21, 9], [27, 12], [28, 12], [4, 14], [28, 14], [1, 15], [3, 15], [25, 16], [15, 17], [11, 18], [15, 18], [25, 19], [7, 20], [12, 21], [22, 21], [25, 21]],
        tent: [[19, 6], [8, 7], [9, 7], [11, 7], [23, 7], [20, 8], [6, 14], [25, 14], [2, 15], [3, 15], [12, 17], [11, 18], [10, 19], [11, 19], [23, 19], [24, 19], [10, 20], [22, 20]],
    };
    /** The hatches of the tunnels: on paved ground, with no tree, lamp or bench over them (square/check.gd looks). */
    const HATCHES = [{ x: 7, y: 4 }, { x: 31, y: 5 }, { x: 20, y: 13 }, { x: 2, y: 21 }];
    /** The island in the middle of the pond, where the datacenter grows. */
    const RACKS = { x: 30, y: 10 };
    const POSTER = { x: 9, y: 4 };
    const CORNERS = { nw: { x: 0, y: 4 }, ne: { x: 33, y: 4 }, se: { x: 33, y: 22 }, sw: { x: 0, y: 22 } };
    const FOUNTAIN = { x: 17, y: 15 };
    /** Dr. Brusque's statue: other nights leave the talking to the writer's. */
    const BRUSQUE = { x: 23, y: 5 };

    function kinds(Tale, { nm, T, fill, far, topicOf, NPCS, NODES, NODE_IDS, S }) {
        const PLACES = NODE_IDS.filter(n => n !== 'teatro');
        const place = n => NODES[n].locationPhrase, opens = n => place(n)[0].toUpperCase() + place(n).slice(1);

        /** What all of them share: texts, clues to find, people with things to say, facts for the diary. */
        class Act extends Tale {
            constructor(ui, id) { super(ui); if (id) this.tale = id; }
            get c() { return CASES[this.tale]; }
            /** A text of this case or of all of them; "_lu" when it differs for Lu as the player. */
            raw(key) {
                const all = this.c.x, own = Localization.lead === 'lu' && (all[key + '_lu'] ?? COMMON.x[key + '_lu']);
                const text = own || (all[key] ?? COMMON.x[key]);
                if (text == null)
                    throw Error(`Missing campaign text: ${this.tale}.${key}`);
                return text;
            }
            /** A question and its answer; "_lu" here too. */
            asks(key) { const { t } = this.c; return Localization.lead === 'lu' && t[key + '_lu'] || t[key]; }
            X(key, values) { return fill(this.raw(key), { me: nm('me'), lu: nm('lu'), clock: this.w ? this.clock : '', ...values }); }
            text(key) { return key === 'title' ? this.c.title : key === 'context' ? this.c.blurb : this.X(key === 'open' ? 'lead' : key === 'open_hint' ? 'hint' : key); }
            get landmark() { return { ...POSTER, name: NODES.teatro.name }; }
            get darkling() { return undefined; }
            get omen() { return { kind: this.look, deep: 4 - this.litCount(), end: this.last || '' }; }
            get step() { return this.story.step; }
            get goal() { return this.X('goal_' + this.step); }
            get progress() { return { label: this.X('hud'), text: this.tally }; }
            get tally() { return `${this.have.length}/${this.hunted.length}`; }
            get hunted() { return this.items.filter(i => i.clue != null); }
            get have() { return this.hunted.filter(i => i.found); }
            get complete() { return this.have.length === this.hunted.length; }
            holds(id) { return this.items.some(i => i.clue === id && i.found); }
            get stretch() { return 1.3; } // these nights are long already
            knows(fact) { return this.story.facts.includes(fact); }

            start(seed) {
                const c = this.c, scenario = { id: this.tale, title: c.title, victim: '', context: c.blurb, sound: '', objects: [''], secrets: ['', '', '', '', ''], lu: [], motive: '' };
                const w = Object.assign(E.generate(seed >>> 0, { scenario }), { mode: 'mvp', start: 1 });
                w.blackout = Object.fromEntries(Object.entries(w.blackout).map(([q, at]) => [q, Math.round(at * (this.lamps || 1.3))]));
                this.initWorld(w, 'mvp');
                this.found = { obj: true, peg: true, frg: true, odr: true };
                this.dice = E.RNG((w.seed ^ 0x2C9A) >>> 0);
                this.story = { id: this.tale, step: 'gather', notes: [], told: {}, facts: [], asked: {}, tries: 0 };
                this.occ = this.occupied();
                this.occ.add(this.k(this.p));
                HATCHES.forEach(h => this.occ.add(this.k(h)));
                this.setting(this.dice);
                delete this.occ;
                return w;
            }
            /** Clues on the ground, one of them buried; each regular may have seen one. */
            strew(ids, { dig = ids.length, kinds: art = {} } = {}) {
                const places = this.dice.shuffle(PLACES), witness = this.dice.shuffle(NPCS), deep = dig ? this.dice.int(0, dig - 1) : -1;
                ids.forEach((id, i) => {
                    const node = places[i % places.length], kind = art[id] || 'paper';
                    this.items.push({ id: 'clue_' + id, clue: id, quest: true, kind: kind === 'odd' ? 'quest' : kind, how: i === deep ? 'dig' : 'ground', found: false, node, witness: witness[i], ...this.cellIn(node, this.occ) });
                });
            }
            bring(x, node, more = {}) { this.guests[x] = { ...this.placeIn(node, this.occ), here: true, ...more }; }
            /** A guest goes to a free cell beside somebody or something. */
            join(x, at) {
                const occ = this.occupied(true), g = this.guests[x];
                occ.add(this.k(this.p));
                occ.delete(this.k(g));
                for (let r = 1; r < 9; r++)
                    for (let y = at.y - r; y <= at.y + r; y++)
                        for (let a = at.x - r; a <= at.x + r; a++)
                            if (E.walkable(a, y) && !occ.has(a + ',' + y))
                                return Object.assign(g, { x: a, y, here: true });
            }
            drawSky(...args) {
                if (!this.sky0)
                    return super.drawSky(...args);
                this.soaked = false;
                this.setSky(this.sky0);
                this.forecast = [];
            }
            /** Name and look of a clue; "clues_lu" holds the ones that differ for Lu as the player. */
            clueOf(id) { return Localization.lead === 'lu' && this.c.clues_lu?.[id] || this.c.clues[id]; }
            clueText(item) {
                const [name, look] = this.clueOf(item.clue);
                return `${name}. ${fill(look, this.names)}`;
            }
            take(item) {
                if (item.clue == null)
                    return super.take(item);
                item.found = true;
                item.x ??= this.p.x;
                item.y ??= this.p.y;
                this.ui.log(this.clueText(item), 'clue');
                const opened = this.gained(item.clue);
                this.ui.update();
                return opened;
            }
            gained() {}
            get names() { return { me: nm('me'), lu: nm('lu') }; }
            learn(fact, values) {
                if (this.knows(fact))
                    return;
                this.story.facts.push(fact);
                (this.story.with = this.story.with || {})[fact] = values || {};
            }
            fact(f) { return this.X('f_' + f, this.story.with?.[f]); }
            /** Sanity that really goes, unlike that of a ghost. */
            shake(much) {
                this.san = Math.max(0, this.san - much);
                if (this.san <= 0)
                    this.lose('sanity');
                return this.over;
            }
            /** One more mistake; the second one ends the night. With `counts` off it only costs sanity and a sector. */
            slip(why, text, { who, much = 25, counts = true } = {}) {
                if (counts && ++this.story.tries > 1)
                    return this.lose(why);
                this.san = Math.max(1, this.san - much);
                const lit = E.QUADS.filter(q => !this.isDark(q)), q = lit.find(q => q !== this.quadAt(this.p));
                this.ui.log(text, 'warn');
                this.ui.dialog({ who: who || 'me', text, options: [this.leaving()] });
                if (q && lit.length > 1)
                    this.blackout(q);
                this.ui.update();
            }
            /** Something to say or do in a conversation, paid for the first time only. */
            option(label, fn, more = {}) {
                const { cost, ...rest } = more;
                return { label, cost, ...rest, fn: () => {
                        if (cost)
                            this.pay(cost);
                        if (!this.over)
                            fn();
                    } };
            }
            /** The subjects somebody has: { k, cost, hot, then }. Each has a question and an answer in the texts. */
            subjects() { return []; }
            speak(x, menu) {
                return this.subjects(x).flatMap(({ k, say, cost = 'topic', then, key = `${x}.${k}`, values, askKey, again }) => {
                    const textKey = key, storeKey = askKey || (key.startsWith('npc.') ? x + ':' + key : key);
                    if (!again && this.story.asked[storeKey])
                        return [];
                    const [ask, answer] = this.asks(textKey) || ['', ''], label = fill(ask, this.names);
                    return [this.option(label, () => {
                        this.story.asked[storeKey] = true;
                        if (this.guests[x]) {
                            this.guests[x].asked = (this.guests[x].asked || 0) + 1; // the square shows how he takes it
                            this.ui.update();
                        }
                        const text = say ? say() : fill(answer, { ...this.names, clock: this.clock, ...values });
                        then?.();
                        if (!this.over)
                            menu.call(this, x, text, label);
                    }, { cost, hot: true })];
                });
            }
            menuGuest(x, text, q) {
                if (this.over)
                    return;
                const lines = COMMON.chat[x] || !COMMON.call[x] && T('chat.' + x), o = [...this.extras(x), ...this.speak(x, this.menuGuest)];
                if (lines)
                    o.push(this.option(this.X('talk'), () => this.menuGuest(x, fill(this.next(x, lines), this.names), this.X('talk')), { cost: 'topic' }));
                o.push(this.leaving());
                this.ui.dialog({ who: x, q, text: text || fill(this.hail0(x), this.names), options: o });
            }
            hail0(x) { return this.c.call?.[x] || COMMON.call[x] || T('call.' + x); }
            callOf(x) { return fill(this.hail0(x), this.names); }
            roleOf(x) { return this.guests[x] ? COMMON.role[x] || T('role.' + x) : super.roleOf(x); }
            /** What can be done with somebody besides asking. */
            extras() { return []; }
            talk(x) { this.menuNPC(x, null); }
            witnessAskable(x) {
                const st = this.story, item = this.hunted.find(i => i.witness === x && i.x != null && !i.found);
                if (!item)
                    return false;
                if (!st.told?.[x])
                    return true;
                return !!(item && (st.toldItem || {})[x] !== item.id);
            }
            menuNPC(x, text, q) {
                if (this.over)
                    return;
                const o = [...this.extras(x), ...this.speak(x, this.menuNPC)];
                o.push(...this.followWitness(x));
                if (this.witnessAskable(x))
                    o.push(this.option(Localization.t('field.witness_' + x), () => this.menuNPC(x, this.witnessed(x), Localization.t('field.witness_' + x)), { cost: 'topic' }));
                o.push({ label: Localization.t('game.free_conversation_1377'), cost: 'free', fn: () => this.ui.freeAsk(x) }, this.leaving());
                this.ui.dialog({ who: x, q, text: text || this.opening(x), options: o });
            }
            witnessed(x) {
                const item = this.hunted.find(i => i.witness === x && i.x != null);
                this.story.told[x] = true;
                (this.story.toldItem = this.story.toldItem || {})[x] = item && !item.found ? item.id : null;
                if (!item || item.found)
                    return this.X(item ? 'saw_found' : 'saw_none');
                const saw = fill(COMMON.saw[x], { place: place(item.node) });
                this.note(x, saw);
                return saw;
            }
            reply(x, q) {
                if (x === 'lu')
                    return this.luNextText();
                const topic = topicOf(x, q, '');
                return this.smallTalk(x, topic === 'victim' || !topic ? 'unknown' : topic);
            }
            confirm(x, then, text = this.X('sure', { who: nm(x) })) {
                this.ui.dialog({ who: x, text, options: [{ label: this.X('sure_yes'), hot: true, fn: then }, { label: this.X('sure_no'), leave: true, fn: () => this.ui.closeDialog() }] });
            }
            luGreeting() { return this.lu.trust < 45 ? super.luGreeting() : this.luNextText(); }
            /** The companion knows where the search stands. */
            get hint() { return this.hunted.some(i => !i.found && i.x != null) ? 'find' : this.step; }
            luNextText() { return (this.hint === 'find' && this.tale !== 'sapos' && this.witnessHint()) || this.X('lu_' + this.hint, this.hintValues); }
            get hintValues() { return {}; }
            get benchStage() { return this.hint; }
            diary() {
                return [
                    { title: this.X('d_clues'), lines: this.have.map(i => { const [name, look] = this.clueOf(i.clue); return [name, fill(look, this.names)]; }) },
                    ...this.pages(),
                    { title: this.X('d_facts'), lines: this.story.facts.map(f => [this.X('d_fact'), this.fact(f)]) },
                    { title: S('d_notes'), lines: this.story.notes.map(n => [nm(n.x), n.text]) },
                ].filter(p => p.lines.length);
            }
            pages() { return []; }
            /** What the five said to the same questions, for the diary. */
            said(asks, answer) {
                return { title: this.X('d_said'), lines: asks.flatMap((ask, i) => this.cast6.filter(x => this.story.answers[x]?.includes(i)).map((x, n) => [nm(x), answer(x, i), n ? '' : ask])) };
            }
            get cast6() { return NPCS; }
            finish(win, why) {
                if (!this.over)
                    this.last = this.fall?.(why, win) || (win ? 'calm' : '');
                super.finish(win, why);
            }
            get ends() { return {}; }
            ending(win, why) {
                const { end } = this.c, lu = Localization.lead === 'lu', page = (lu && end[why + '_lu']) || end[why] || end[win ? 'win' : 'blackout'];
                const [title, ...text] = page.map(t => fill(t, { ...this.names, clock: this.clock, ...this.ends }));
                return { face: this.face?.(win, why) || 'lu', vision: this.last, title, text, sheet: win && this.c.sheet ? { title: this.c.sheet[0], text: fill(this.c.sheet[1], this.names) } : undefined };
            }
        }

        /** The nights driven by talk: what was answered leaves the menu, a favour is asked in one of three ways,
         *  and a scene goes to the page as a list of lines, to be shown one at a time (g.sceneLines). */
        class Night extends Act {
            /** "L" and "C" are Lu and Cláudio, whoever of them is played; a line of nobody is what happens. */
            cast(token) { const lu = Localization.lead === 'lu'; return token === 'L' ? lu ? 'me' : 'lu' : token === 'C' ? lu ? 'lu' : 'me' : token; }
            lineOf([token, line]) { const text = fill(line, this.names); return token ? `${nm(this.cast(token))}: ${text}` : text; }
            /** A scene. The page plays it line by line; where it cannot, all of it stays in one dialogue. */
            playScene(lines, who) {
                const all = lines.map(line => this.lineOf(line));
                if (typeof this.sceneLines === 'function') {
                    this.ui.closeDialog();
                    this.sceneLines(all);
                }
                else {
                    all.forEach(text => this.ui.log(text, 'npc'));
                    this.ui.dialog({ who, text: all.join('\n\n'), options: [this.leaving()] });
                }
                this.ui.update();
            }
            /** Three ways to ask, in an order of this night; the first is the one that works. What failed is not offered again. */
            threeWays(x, id, { ask, hold, says, replies }, then) {
                const all = this.story.tried = this.story.tried || {}, tried = all[id] = all[id] || [];
                const order = E.RNG((this.w.seed + [...id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7)) >>> 0).shuffle([0, 1, 2]);
                this.ui.dialog({ who: x, q: fill(ask, this.names), text: fill(hold, this.names), options: [...order.filter(n => !tried.includes(n)).map(n => this.option(fill(says[n], this.names), () => {
                                if (n)
                                    tried.push(n);
                                then(n, fill(replies[n], this.names), fill(says[n], this.names));
                            }, { cost: 'topic', hot: true })), this.leaving()] });
            }
        }

        // --- Dra. Samantha: four claims, each undone by a thing she dropped or by what somebody tells in confidence
        const CHARM = 6; // how far she has got in seducing Cláudio; at this many he is hers
        class Toads extends Night {
            static load(ui, text) {
                const g = super.load(ui, text);
                if (!g.story.words)
                    Object.assign(g.story, { heard: [...g.story.fallen], words: [], candor: 0, probed: {}, walked: {}, shown: g.story.shown || {} });
                return g;
            }
            get look() { return 'toads'; }
            get lamps() { return 1.8; }
            get omen() { return { ...super.omen, deep: Math.min(6, 1 + this.story.charm), charm: this.story.charm / CHARM }; }
            get tally() { return `${this.story.fallen.length}/4 · ${this.X('hud_charm')} ${this.story.charm}/${CHARM}`; }
            get landmark() { const { x, y } = this.guests.samman; return { x, y, name: nm('samman') }; }
            setting() {
                Object.assign(this.story, { claims: [0, 1, 2, 3], fallen: [], heard: [], words: [], candor: 0, charm: 0, saves: 0, invites: 0, probed: {}, walked: {}, shown: {} });
                this.bring('samman', 'monu');
                this.bring('sapo', 'monu');
                this.strew(['letter', 'dye', 'toy', 'glitter', 'print'], { kinds: { dye: 'odd', toy: 'odd', glitter: 'odd', print: 'odd' } });
            }
            /** Which thing answers each claim; the footprint answers none of them. */
            static PROOFS = ['letter', 'dye', 'toy', 'glitter'];
            get claim() { return this.story.claims[this.story.fallen.length]; }
            /** Whether she has let slip, about a claim, the word that leads to somebody in the square. */
            slipped(claim) { return !!this.story.probed[claim]?.includes('ask'); }
            /** Whoever knows better about the claim at hand, once she has let the word slip. */
            get witness() { return this.step !== 'truth' && this.slipped(this.claim) && !this.story.words.includes(this.claim) ? this.c.witness[this.claim] : null; }
            warm(n) {
                const st = this.story;
                st.charm = Math.min(CHARM, Math.max(0, st.charm + n));
                if (st.charm >= CHARM)
                    return this.lose('charm');
                // The companion comes to the rescue, as many times as there are pretexts.
                if (Localization.lead !== 'lu' && n > 0 && st.charm >= 3 && st.saves < this.c.rescue.length) {
                    st.charm--;
                    this.ui.log(fill(this.c.rescue[st.saves++], this.names), 'npc');
                }
            }
            callOf(x) { return x === 'samman' ? fill(this.X('calls'), this.names) : super.callOf(x); }
            hail0(x) {
                if (x !== 'samman')
                    return super.hail0(x);
                if (this.step === 'truth')
                    return this.raw('truth');
                // To Lu she speaks with an eye on Cláudio.
                return this.c[!this.story.heard.includes(this.claim) ? 'claims' : Localization.lead === 'lu' ? 'again_lu' : 'again'][this.claim];
            }
            menuGuest(x, text, q) {
                if (!this.over && x === 'samman' && this.step !== 'truth' && !this.story.heard.includes(this.claim)) {
                    text ||= this.hail0(x);
                    this.story.heard.push(this.claim);
                }
                super.menuGuest(x, text, q);
            }
            subjects(x) {
                if (x === 'sapo')
                    return ['job', ...(this.story.fallen.length > 1 ? ['pay'] : [])].map(k => ({ k }));
                return NPCS.includes(x) ? [{ k: 'her', key: 'her.' + x }] : [];
            }
            extras(x) {
                const st = this.story, { witness } = this;
                // The assistant is always in the way; that must not cost anybody the conversation.
                if (x === 'sapo')
                    return [{ label: this.X('past_him'), hot: true, fn: () => this.menuGuest('samman') }];
                if (x === 'samman' && this.step === 'truth')
                    return ['laugh', 'coffee', 'no', ...(st.unmasked ? [] : ['toad'])].map(k => ({ label: this.X('last_' + k), hot: true, fn: () => {
                            if (k !== 'toad')
                                return this.win(k);
                            st.unmasked = true;
                            this.menuGuest(x, this.X('last_toad_a'), this.X('last_toad'));
                        } }));
                if (x === 'samman') {
                    const { claim } = this, invited = !!st.invite && Localization.lead === 'lu', tried = st.shown[claim] = st.shown[claim] || [], probed = st.probed[claim] = st.probed[claim] || [];
                    const o = invited ? this.pretexts() : [];
                    if (st.words.includes(claim))
                        o.push(this.option(fill(this.c.witness[claim].tell, this.names), () => this.undo('word'), { cost: 'topic', hot: true }));
                    this.have.filter(i => !tried.includes(i.clue)).forEach(i => o.push(this.option(this.X('show', { name: this.c.clues[i.clue][0] }), () => this.show(i.clue, tried), { cost: 'topic', hot: true })));
                    if (invited)
                        return o;
                    const probe = (k, label, fn) => probed.includes(k) || o.push(this.option(label, () => { probed.push(k); fn(label); }, { cost: 'topic', hot: k === 'ask' }));
                    const { ask, mock } = this.c.probes[claim];
                    probe('ask', fill(ask[0], this.names), q => { st.candor++; this.menuGuest(x, fill(ask[1], this.names), q); });
                    probe('play', this.X('play'), q => {
                        this.warm(2);
                        if (!this.over)
                            this.menuGuest(x, this.X('play_' + claim), q);
                    });
                    probe('mock', fill(mock[0], this.names), q => { st.candor = Math.max(0, st.candor - 1); this.warm(-1); this.menuGuest(x, fill(mock[1], this.names), q); });
                    if (!st.walked[claim])
                        o.push(this.option(this.X('dog'), () => {
                            st.walked[claim] = true;
                            this.warm(-1);
                            this.menuGuest(x, this.X('dog_a'), this.X('dog'));
                        }, { cost: 'wait' }));
                    return o;
                }
                if (witness?.who === x)
                    return [this.option(fill(witness.ask, this.names), () => this.threeWays(x, 'word' + this.claim, witness, (n, text, q) => this.hearOut(x, n, text, q)), { cost: 'topic', hot: true })];
                return [];
            }
            /** What somebody saw of the doctor, told to whoever asks without hurting her. */
            hearOut(x, n, text, q) {
                if (!n) {
                    this.story.words.push(this.claim);
                    this.learn('word' + this.claim);
                    this.note(x, text);
                    this.ui.log(`${nm(x)}: ${text}`, 'clue');
                }
                this.menuNPC(x, text, q);
                this.ui.update();
            }
            show(clue, tried) {
                tried.push(clue);
                if (Toads.PROOFS[this.claim] === clue)
                    return this.undo('thing');
                if (clue !== 'print')
                    this.warm(1);
                if (!this.over)
                    this.menuGuest('samman', this.X(clue === 'print' ? 'print_a' : 'wrong_a'), this.X('show', { name: this.c.clues[clue][0] }));
            }
            /** One claim less. The next one waits for whoever plays to speak to her again. */
            undo(how) {
                const st = this.story, { claim } = this, lines = [['', how === 'word' ? this.c.witness[claim].fall : this.raw('fall_' + claim)], ...this.c.scenes['fall' + claim]];
                if (how === 'word')
                    st.candor++;
                if (st.candor > 1)
                    lines.push(['samman', this.c.candid[claim]]);
                st.fallen.push(claim);
                st.invite = null;
                this.learn('claim' + claim);
                if (st.fallen.length === 2) {
                    this.join('samman', { x: RACKS.x - 5, y: RACKS.y + 2 });
                    this.join('sapo', this.guests.samman);
                    lines.push(['', this.raw('moves')]);
                }
                if (st.fallen.length === 4)
                    st.step = 'truth';
                this.playScene(lines, 'samman');
            }
            // As Lu one watches from outside: he is invited, and somebody has to have a reason.
            pretexts() {
                const { i } = this.story.invite, { ask, says, works } = this.c.invites[i], good = 0;
                const order = E.RNG((this.w.seed + i) >>> 0).shuffle([0, 1, 2]);
                return order.map(n => ({ label: says[n], hot: true, fn: () => {
                        this.story.invite = null;
                        this.warm(n === good ? -1 : 1);
                        if (this.over)
                            return;
                        const text = n === good ? `${works} ${this.X('saved')}` : this.X('not_saved');
                        this.ui.log(text, n === good ? 'clue' : 'warn');
                        this.ui.dialog({ who: 'samman', q: ask, text, options: [this.leaving()] });
                        this.ui.update();
                    } }));
            }
            talkLu(...args) {
                const { invite } = this.story;
                if (Localization.lead !== 'lu' || !invite || this.over)
                    return super.talkLu(...args);
                this.ui.dialog({ who: 'samman', text: this.c.invites[invite.i].ask, options: [...this.pretexts(), this.leaving()] });
            }
            afterAdvance() {
                const st = this.story;
                if (Localization.lead !== 'lu' || this.step === 'truth')
                    return;
                if (st.invite && this.min > st.invite.until) {
                    st.invite = null;
                    this.ui.log(this.X('missed'), 'warn');
                    this.warm(2);
                }
                else if (!st.invite && st.heard.length && st.invites < this.c.invites.length && this.min >= 7 + st.invites * 10) {
                    st.invite = { i: st.invites++, until: this.min + 8 };
                    this.ui.log(this.X('invited', { ask: this.c.invites[st.invite.i].ask }), 'warn');
                }
            }
            blackout(q) {
                super.blackout(q);
                const n = 4 - this.litCount();
                if (this.socialWorld && !this.over)
                    this.ui.log(this.X('croak_' + Math.min(3, n)), 'warn');
            }
            /** After a night of her stories the ear does the rest by itself. */
            opening(x) {
                const st = this.story;
                if (this.litCount() < 3 && !st.croaked) {
                    st.croaked = x;
                    this.san = Math.max(1, this.san - 5);
                    return this.X('person_croaks');
                }
                return super.opening(x);
            }
            get armed() { return this.story.words.includes(this.claim) || this.holds(Toads.PROOFS[this.claim]); }
            get hint() { return this.story.invite ? 'invite' : this.step === 'truth' ? 'truth' : !this.story.heard.includes(this.claim) ? 'listen' : this.armed ? 'show' : this.slipped(this.claim) ? 'ask' : 'probe'; }
            get hintValues() { return { who: nm(this.c.witness[this.claim]?.who || 'samman') }; }
            /** What answers her: somebody's word, or a thing in the bag. */
            get goal() { return this.X('goal_' + (this.hint === 'show' && this.story.words.includes(this.claim) ? 'tell' : this.hint), this.hintValues); }
            pages() { return [{ title: this.X('d_claims'), lines: this.story.claims.filter(i => this.story.heard.includes(i)).flatMap(i => {
                        const fell = this.story.fallen.includes(i), line = [this.X(fell ? 'd_fell' : 'd_stands'), this.c.claims[i]];
                        return fell || !this.slipped(i) ? [line] : [line, [this.X('d_slip'), fill(this.c.probes[i].ask[1], this.names)]];
                    }) }]; }
            /** Won or lost, whoever sits down with her is seen at a table of the Mercado (cafe.gd). */
            fall(why) { return why === 'charm' || why === 'coffee' ? 'cafe' : ''; }
            face(win, why) { return win || why === 'charm' ? 'samman' : 'sapo'; }
        }

        // --- The King in Yellow: a corner of the view not to look at, and a play better left unread
        class Yellow extends Act {
            get look() { return 'yellow'; }
            get sky0() { return 'fog'; }
            get omen() { const { king } = this.story; return { ...super.omen, king: king && !this.over ? king.side : 0 }; }
            setting(dice) {
                const [stranger, clear, ...taken] = dice.shuffle(NPCS);
                Object.assign(this.story, { stranger, clear, taken, cold: 0, seen: 0, king: null, next: 4, hours: {}, clocks: {}, read: [] });
                this.strew(['act1_mask', 'act1_hour', 'act1_curtain', 'act2_a', 'act2_b'], { dig: 3 });
            }
            get hunted() { return super.hunted.filter(i => i.clue.startsWith('act1')); }
            nextLead() {
                const { king } = this.story;
                if (king) {
                    const arrow = this.ui.arrow?.(-king.side, 0) || (king.side > 0 ? '←' : '→');
                    return this.X('escape', { arrow, n: Math.floor(king.away) });
                }
                if (this.step !== 'gather' || !this.complete) return super.nextLead();
                const who = NPCS.find(x => !this.story.hours[x]);
                return who ? this.leadTo(who, 'hour') : this.X('compare_hours');
            }
            get actTwo() { return this.items.filter(i => i.clue?.startsWith('act2')); }
            get tally() { return `${this.have.length}/3`; }
            /** Who already speaks the lines of the play: one more for each lamp that goes. */
            get lost() { return this.story.taken.slice(0, Math.min(3, 1 + (4 - this.litCount()) + (this.min > 10))); }
            // --- not to look
            move(dx, dy) {
                const st = this.story, { king } = st, before = this.p;
                super.move(dx, dy);
                // Only count actual steps taken after the warning appeared.
                if (!king || this.over || this.p === before)
                    return;
                // A step that passes somebody lands two cells away.
                if (Math.sign(dx) === king.side) {
                    king.away = 0;
                    st.cold++;
                    this.shake(2);
                    if (!this.over)
                        this.ui.log(this.X(st.cold < 3 ? 'looked' : 'looked_cold'), 'warn');
                }
                else if ((king.away += Math.abs(dx) || .5) >= 3) {
                    st.king = null;
                    st.next = this.min + 5;
                    this.ui.log(this.X('king_gone'), 'dim');
                }
                this.ui.update();
            }
            idle() {
                super.idle();
                const { king } = this.story;
                if (king && this.socialWorld && !this.over && !this.busy && ++king.stare % 6 === 0) {
                    this.haunt(1);
                    this.ui.update();
                }
            }
            afterAdvance() {
                const st = this.story;
                if (st.king || this.min < st.next)
                    return;
                // On the side with more room to walk away from.
                st.king = { side: this.p.x < 8 ? -1 : this.p.x > 25 ? 1 : this.dice.int(0, 1) ? 1 : -1, away: 0, stare: 0 };
                st.seen++;
                this.ui.log(this.X(st.seen === 1 ? 'king_first' : this.litCount() > 2 ? 'king_again' : 'king_again_solid'), 'warn');
            }
            blackout(q) {
                super.blackout(q);
                if (this.socialWorld && !this.over)
                    this.ui.log(this.X('omen_' + Math.min(3, 4 - this.litCount())), 'warn');
                // With half of the lamps out he is solid, for whoever has him in sight.
                if (this.socialWorld && !this.over && this.litCount() === 2 && this.story.king)
                    this.ui.log(this.X('king_turn'), 'warn');
            }
            // --- the pages
            take(item) {
                if (!item.clue?.startsWith('act2'))
                    return super.take(item);
                item.found = true;
                item.x ??= this.p.x;
                item.y ??= this.p.y;
                this.ui.log(this.X('act2_got'), 'warn');
                this.offer(item);
                this.ui.update();
            }
            offer(item) {
                this.ui.dialog({ who: 'me', text: this.X('act2_offer'), options: [{ label: this.X('act2_read'), hot: true, fn: () => this.readTwo(item) }, { label: this.X('act2_not'), leave: true, fn: () => this.ui.closeDialog() }] });
            }
            readTwo(item) {
                const [name, look] = this.c.clues[item.clue], st = this.story;
                const text = fill(look, { ...this.names, direction: this.c.directions[st.stranger] });
                st.read.push(item.clue);
                st.next = this.min;
                if (this.shake(18))
                    return;
                this.ui.log(`${name}. ${text}`, 'clue');
                this.ui.closeDialog();
                this.ui.paper({ title: name, text });
                this.ui.update();
            }
            things() {
                const list = super.things(), unread = this.actTwo.find(i => i.found && !this.story.read.includes(i.clue));
                if (unread)
                    list.push({ label: this.X('act2_read'), fn: () => this.offer(unread) });
                if (this.step === 'stage' && this.node === 'teatro')
                    list.unshift({ main: true, label: this.X('stage'), fn: () => this.stage() });
                return list;
            }
            // --- the five
            subjects(x) {
                const st = this.story, cost = st.cold > 2 ? 'insist' : 'topic';
                return [
                    // The leaf about the hour is what makes it worth asking.
                    ...(this.holds('act1_hour') ? [{ k: 'hour', key: 'npc.hour', askKey: `${x}.hour`, cost, say: () => this.hour(x) }] : []),
                    { k: 'play', key: 'npc.play', askKey: `${x}.play`, cost, say: () => this.aboutPlay(x) },
                ];
            }
            hour(x) {
                const st = this.story, gone = this.lost.includes(x);
                const text = x === st.stranger ? this.c.still[x] : gone ? this.next('line', this.c.lines) : fill(this.c.hour[x], { clock: this.clock });
                st.hours[x] = text;
                st.clocks[x] = this.clock;
                return text;
            }
            aboutPlay(x) {
                const st = this.story, page = this.hunted.find(i => !i.found && i.x != null);
                if (this.lost.includes(x))
                    return this.next('line', this.c.lines);
                if (x === st.stranger)
                    return this.X('stranger_play');
                return x === st.clear && page ? this.X('clear_play', { place: place(page.node) }) : this.X('npc_play');
            }
            greeting(x) { return this.lost.includes(x) ? this.next('line', this.c.lines) : this.story.cold > 2 ? this.X('cold') : super.greeting(x); }
            extras(x) {
                const st = this.story;
                if (!NPCS.includes(x) || this.step !== 'gather' || !st.hours[x] || st.cleared?.includes(x))
                    return [];
                return [{ label: this.X('accuse'), fn: () => this.confirm(x, () => {
                            if (x !== st.stranger) {
                                (st.cleared = st.cleared || []).push(x);
                                return this.slip('wrong', this.X('not_stranger', { who: nm(x) }), { who: x });
                            }
                            st.step = 'stage';
                            this.learn('stranger', { who: nm(x) });
                            const text = this.X('is_stranger', { who: nm(x) });
                            this.ui.log(text, 'clue');
                            this.ui.dialog({ who: x, text, options: [this.leaving()] });
                            this.ui.update();
                        }) }];
            }
            stage() {
                const out = this.story.out = this.story.out || [];
                this.ui.dialog({ who: this.story.stranger, text: this.X('stage_text', this.ends), options: [
                        ...['unmask', 'name', 'clap', 'run'].filter(k => !out.includes(k)).map(k => ({ label: this.X('stage_' + k), fn: () => {
                                if (k === 'clap')
                                    return this.win('win');
                                out.push(k);
                                this.slip('wrong', this.X('stage_' + k + '_a'), { counts: false });
                            } })), this.leaving()
                    ] });
            }
            pages() {
                const st = this.story;
                // The clock beside each answer: comparing them is up to whoever plays.
                const hours = Object.entries(st.hours).map(([x, t]) => [nm(x), `${t} (${this.X('square_clock', { clock: st.clocks[x] })})`]);
                const acts = st.read.map(id => { const [name, look] = this.c.clues[id]; return [name, fill(look, { ...this.names, direction: this.c.directions[st.stranger] })]; });
                return [{ title: this.X('d_hours'), lines: hours }, { title: this.X('d_act2'), lines: acts }];
            }
            get ends() {
                const x = this.story.stranger;
                return { who: nm(x), gesture: this.c.gestures[x], reply: this.c.replies[x] };
            }
            fall(why, win) { return win ? '' : 'king'; }
            face(win) { return win ? this.story.stranger : 'rei'; }
        }

        // --- Carmen, in all her cases: when she knows she is brief, when she invents she is beautiful
        class Fortune extends Night {
            get look() { return 'carmen'; }
            get omen() { return { ...super.omen, table: this.story.table }; }
            /** Whether the diary shows, in red, what wins the case. */
            get exposed() { return false; }
            /** The player has opened the diary: it counts once there is something in red to see. */
            diaryRead() { if (this.exposed) this.story.read = true; }
            /** The lawn nearest to a place that has room for her table (or tent), and a free cell beside it to
             *  stand and talk, to one side rather than in front of it. The lawns were chosen on the painted square, not on this grid: see LAWNS. */
            pitchSite(at, occupied, what = 'table') {
                const reach = what === 'tent' ? 2 : 1, near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
                for (const [x, y] of [...LAWNS[what]].sort((a, b) => near({ x: a[0], y: a[1] }, at) - near({ x: b[0], y: b[1] }, at))) {
                    const edges = [];
                    for (let dx = -reach; dx <= reach; dx++)
                        for (let dy = -reach; dy <= reach; dy++) {
                            const edge = { x: x + dx, y: y + dy }, steps = Math.abs(dx) + Math.abs(dy);
                            if (steps && steps <= reach && E.walkable(edge.x, edge.y) && !occupied.has(this.k(edge)) && far(this.p, edge) > 0)
                                edges.push({ edge, steps: steps + (dx ? 0 : .5) });
                        }
                    if (edges.length)
                        return { edge: edges.sort((a, b) => a.steps - b.steps)[0].edge, prop: { x, y } };
                }
            }
            bring(x, node, more) {
                super.bring(x, node, more);
                if (x !== 'carmen' || this.tale === 'tenda') return;
                const guest = this.guests[x];
                this.occ.delete(this.k(guest));
                const site = this.pitchSite(node === 'monu' ? FOUNTAIN : guest, this.occ);
                this.story.table = site.prop;
                Object.assign(guest, site.edge);
                this.occ.add(this.k(guest));
            }
        }
        /** Three predictions that come true with some help, one at a time: each happens in the square and leaves a
         *  clue to a trait of whoever did it. Each trait rules people out, and only those left are asked about the next. */
        class Fourth extends Fortune {
            static load(ui, text) {
                const g = super.load(ui, text);
                if (!g.story.calm)
                    throw Error('save of the old rules');
                return g;
            }
            get lamps() { return 1.6; }
            /** Red water in the fountain from the second prediction on. */
            get omen() { return { ...super.omen, blood: this.story.came > 1 }; }
            setting(dice) {
                const [culprit, ...others] = dice.shuffle(NPCS);
                Object.assign(this.story, { culprit, fails: Object.fromEntries(others.map((x, i) => [x, [0, 0, 1, 2][i]])), answers: {}, cleared: [], came: 0, calm: 1 });
                this.bring('carmen', 'monu');
                this.strew(['lamp', 'water', 'name'], { dig: 0, kinds: { lamp: 'odd', water: 'odd' } });
                this.items.forEach((i, n) => Object.assign(i, { turn: n, x: null, y: null }));
            }
            clue(n) { return this.hunted.find(i => i.turn === n); }
            fits(x, n) { return this.story.fails[x] !== n; }
            answer(x, n) { return this.c.a[x][n][+!this.fits(x, n)]; }
            /** Who is still in question when the clue n is found: whoever failed an earlier one is not. */
            suspects(n) { return NPCS.filter(x => !(this.story.fails[x] < n) && !this.story.cleared.includes(x)); }
            answered(x, n) { return !!this.story.answers[x]?.includes(n); }
            get left() { const n = this.story.came - 1; return n >= 0 && this.clue(n).found ? this.suspects(n).filter(x => !this.answered(x, n)) : []; }
            /** The next prediction waits until the last one has been followed up, and for a talk to end. */
            due() {
                const st = this.story;
                if (this.over || this.busy || !this.socialWorld || this.sceneBusy || st.came > 2 || this.ui.talking?.())
                    return;
                if (st.came ? this.clue(st.came - 1).found && !this.left.length : this.min >= 1 || st.calm > 6)
                    this.comeTrue(st.came++);
            }
            idle() {
                super.idle();
                if (!this.story.came && !this.sceneBusy)
                    this.story.calm++;
                this.due();
            }
            afterAdvance() { this.due(); }
            comeTrue(n) {
                const item = this.clue(n);
                let quad = null;
                if (n === 0) {
                    // Of the lamps still on, those that would go first; the fountain and the statue have their own turn, and need the light.
                    const lit = E.QUADS.filter(q => !this.isDark(q)), own = [NODES.monu.q, this.quadAt(BRUSQUE)], free = lit.filter(q => !own.includes(q));
                    quad = (free.length ? free : lit).reduce((a, b) => this.w.blackout[b] < this.w.blackout[a] ? b : a);
                    item.node = this.dice.pick(PLACES.filter(p => NODES[p].q === quad));
                    this.blackout(quad);
                    if (this.over)
                        return;
                }
                else
                    item.node = n === 2 ? 'bnorte' : 'monu';
                const [x, y] = NODES[item.node].c;
                this.drop(item, n === 2 ? BRUSQUE : { x, y });
                this.sceneLines([this.X('comes_' + n, { me: nm('me'), quad: quad && E.QUAD_OF[quad] }), this.X('after_' + n, { place: place(item.node) })]);
                this.ui.update();
            }
            /** Leaves a thing on the free cell nearest to a place. */
            drop(item, at) {
                const taken = this.occupied(), { table } = this.story;
                for (const o of [this.p, table, ...this.items.filter(i => !i.found && i.x != null)])
                    if (o)
                        taken.add(this.k(o));
                let best = null;
                for (let y = 0; y < E.H; y++)
                    for (let x = 0; x < E.W; x++) {
                        const d = Math.hypot(x - at.x, y - at.y);
                        if (d > 0 && E.walkable(x, y) && !taken.has(x + ',' + y) && (!best || d < best.d))
                            best = { x, y, d };
                    }
                Object.assign(item, { x: best.x, y: best.y });
            }
            /** The statue goes on calling, for whoever is near enough, until the recorder is found. */
            get chatter() {
                if (this.story.came > 2 && !this.over && !this.holds('name') && far(this.p, BRUSQUE) <= 7)
                    return { who: 'brusque', text: this.X('voice', { me: nm('me') }) };
                return super.chatter;
            }
            /** Carmen has eyes for Cláudio, and none too kind for Lu, his friend. None of it is a clue. */
            get heart() { return this.c.carmen[Localization.lead === 'lu' ? 'lu' : 'claudio']; }
            hail0(x) { return x === 'carmen' ? this.heart.call : super.hail0(x); }
            /** After the first words she asks for the player's hand, once in the night. */
            menuGuest(x, text, q) {
                if (x !== 'carmen' || this.over)
                    return super.menuGuest(x, text, q);
                const st = this.story, { heart } = this, o = [];
                if (st.palm === 'asked')
                    o.push(this.option(heart.give, () => this.readPalm(), { cost: 'topic' }), { label: heart.refuse, fn: () => {
                            st.palm = 'done';
                            this.menuGuest(x, heart.refused, heart.refuse);
                        } });
                o.push(this.option(this.X('talk'), () => {
                    const line = this.next(x, heart.chat), offer = st.palm ? '' : ' ' + heart.offer;
                    st.palm ||= 'asked';
                    this.menuGuest(x, line + offer, this.X('talk'));
                }, { cost: 'topic' }), this.leaving());
                this.ui.dialog({ who: x, q, text: text || (st.palm === 'asked' ? heart.offer : heart.call), options: o });
            }
            readPalm() {
                const { heart } = this, near = heart.aside && far(this.p, this.ent.lu) <= 3;
                this.story.palm = 'done';
                this.ui.dialog({ who: 'carmen', q: heart.give, text: heart.palm + (near ? ' ' + fill(heart.aside, this.names) : ''),
                    options: [{ label: heart.then, fn: () => this.menuGuest('carmen', heart.after, heart.then) }, this.leaving()] });
            }
            witnessAskable() { return false; }
            followWitness() { return []; }
            speak(x, menu) {
                return this.have.filter(i => this.suspects(i.turn).includes(x) && !this.answered(x, i.turn)).map(({ turn: n }) => {
                    const ask = this.c.questions[x]?.[n];
                    return this.option(ask, () => {
                        const answers = this.story.answers[x] ||= [];
                        if (!answers.includes(n))
                            answers.push(n);
                        menu.call(this, x, this.answer(x, n), ask);
                    }, { cost: 'topic', hot: true });
                });
            }
            extras(x) {
                return NPCS.includes(x) && this.holds('name') && !this.story.cleared.includes(x) ? [{ label: this.X('accuse'), fn: () => this.confirm(x, () => this.nameOne(x)) }] : [];
            }
            nameOne(x) {
                const st = this.story;
                if (x === st.culprit)
                    return this.win('win');
                st.cleared.push(x);
                this.slip('wrong', this.X('not_it', { who: nm(x) }), { who: x });
            }
            get hint() { const n = this.story.came - 1; return n < 0 ? 'wait' : !this.clue(n).found ? 'track' : this.left.length ? 'ask' : n < 2 ? 'wait' : 'say'; }
            get hintValues() { return { who: nm(this.next1) }; }
            /** Whoever is nearest among those still to be asked. */
            get next1() { return this.left.reduce((a, b) => a && far(this.p, this.ent[a]) <= far(this.p, this.ent[b]) ? a : b, null) || 'bento'; }
            get goal() { return this.X('goal_' + this.hint + (['track', 'ask'].includes(this.hint) ? '_' + (this.story.came - 1) : ''), this.hintValues); }
            nextLead() {
                const at = this.hint === 'track' ? this.clue(this.story.came - 1) : this.hint === 'ask' ? this.ent[this.next1] : null;
                return this.goal + (at ? this.bearing(at) : '');
            }
            pages() {
                const { answers } = this.story;
                return [{ title: this.X('d_said'), note: this.X('d_colors'), lines: NPCS.flatMap(x => [...answers[x] || []].sort().map(n => [nm(x), this.answer(x, n), this.c.questions[x][n], { parts: this.fits(x, n) ? [this.c.marks[n]] : [] }])) }];
            }
            get ends() { return { who: nm(this.story.culprit), why: this.c.reveal[this.story.culprit] }; }
            face(win) { return win ? this.story.culprit : 'carmen'; }
        }
        /** The whole square says it was her. Whoever only repeated it takes it back; whoever invents adapts.
         *  Why she will not defend herself belongs to somebody else, who tells it only to whoever earns it. */
        class Jewel extends Fortune {
            static MARKS = ['shoe', 'earring', 'deck'];
            static load(ui, text) {
                const g = super.load(ui, text);
                if (!g.story.done)
                    Object.assign(g.story, { done: [], sore: 0, vow: '', alibis: 0 });
                return g;
            }
            get look() { return 'carmen'; }
            get lamps() { return 1.6; }
            setting(dice) {
                const [liar, ...others] = dice.shuffle(NPCS), wrong = dice.shuffle([0, 1, 2, dice.int(0, 2)]);
                Object.assign(this.story, { liar, wrong: { [liar]: [0, 1, 2], ...Object.fromEntries(others.map((x, i) => [x, [wrong[i]]])) }, back: [], heard: [], shown: {}, cleared: [], done: [], sore: 0, vow: '', alibis: 0 });
                this.bring('carmen', 'monu');
                this.bring('doceira', dice.pick(['gurib', 'leitorb', 'farm']));
                this.strew(Jewel.MARKS, { kinds: { shoe: 'odd', earring: 'odd', deck: 'odd' } });
            }
            get tally() { return `${this.story.back.length}/4`; }
            account(x) { return fill(this.c.saw[x], Object.fromEntries([0, 1, 2].map(i => ['d' + i, this.c.marks[i][+this.story.wrong[x].includes(i)]]))); }
            /** What a witness got wrong, as far as the details are known: for the diary to mark. All three is a lie, but only
             *  once the witness was shown one of them and did not take it back: until then the player does the counting. */
            mistakes(x) {
                const parts = this.story.wrong[x].filter(i => this.certain(i)).map(i => this.c.marks[i][1]);
                return { parts, all: parts.length === Jewel.MARKS.length && !!this.story.shown[x]?.length };
            }
            /** A detail is known from the thing itself or from somebody who was there. */
            certain(i) { return this.holds(Jewel.MARKS[i]) || this.knows('mark' + i); }
            subjects(x) {
                const st = this.story, truth = this.knows('truth');
                if (x === 'doceira')
                    return [{ k: 'before' }, ...(this.holds('deck') ? [{ k: 'deck', then: () => this.earn('sign') }] : []), ...(truth ? [{ k: 'since' }] : [])];
                if (x === 'carmen')
                    return [{ k: 'where', again: st.alibis < this.c.alibis.length, say: () => this.c.alibis[st.alibis++ % this.c.alibis.length] }, { k: 'ring', then: () => this.learn('mark1') }, ...(st.alibis ? [{ k: 'calm' }] : []), ...(truth ? [{ k: 'truth' }] : [])];
                return [{ k: 'saw', key: 'npc.saw', say: () => { if (!st.heard.includes(x)) st.heard.push(x); return this.account(x); } },
                    ...(st.heard.includes(x) ? [{ k: 'source', key: 'source.' + x, then: () => { if (NPCS.every(n => st.asked['source.' + n])) this.learn('circle'); } }] : [])];
            }
            hail0(x) { return x === 'doceira' && this.min < this.story.sore ? this.raw('sore') : super.hail0(x); }
            /** What the sweet-seller is ready to speak of now. */
            get lesson() { return ['paper', 'sign', 'secret'].find(k => !this.story.done.includes(k)); }
            /** Her next lesson tells a detail that is still unknown. */
            get teaches() { return this.lesson === 'paper' ? !this.certain(0) : this.lesson === 'sign' && !this.certain(2); }
            earn(k) {
                const { done } = this.story;
                if (!done.includes(k))
                    done.push(k);
                this.learn({ paper: 'mark0', sign: 'mark2', secret: 'truth' }[k]);
            }
            extras(x) {
                const st = this.story;
                if (x === 'carmen')
                    return [{ label: this.X('accuse_carmen'), fn: () => this.confirm(x, () => this.lose('trap')) }];
                if (x === 'doceira') {
                    const k = this.lesson, lesson = this.c.lessons[k];
                    return !k || this.min < st.sore ? [] : [this.option(fill(lesson.ask, this.names), () => this.threeWays(x, k, lesson, (n, text, q) => this.lend(k, n, text, q)), { cost: 'topic', hot: true })];
                }
                if (!NPCS.includes(x) || !st.heard.includes(x))
                    return [];
                const shown = st.shown[x] = st.shown[x] || [], o = [];
                Jewel.MARKS.forEach((id, i) => {
                    const label = this.holds(id) ? this.X('show', { name: this.c.clues[id][0] }) : this.X('tell_' + i);
                    if (this.certain(i) && !shown.includes(i) && !st.back.includes(x))
                        o.push(this.option(label, () => this.show(x, i, label), { cost: 'topic', hot: true }));
                });
                // Somebody can be named once the story has been bent twice, when the diary shows it all wrong, or when nobody is left to hear.
                const caught = shown.filter(i => st.wrong[x].includes(i)).length > 1 || this.mistakes(x).all;
                if ((caught || st.heard.length === NPCS.length) && !st.cleared.includes(x) && !st.back.includes(x))
                    o.push({ label: this.X('accuse'), hot: caught, fn: () => this.confirm(x, () => this.nameOne(x)) });
                return o;
            }
            /** Time and tact with the sweet-seller. A clumsy word costs a few minutes, never the whole of it. */
            lend(k, n, text, q) {
                const st = this.story;
                if (n === 0 || k === 'secret' && n === 1) {
                    this.earn(k);
                    if (k === 'secret')
                        st.vow = n ? 'told' : 'kept';
                }
                else
                    st.sore = this.min + 3;
                this.note('doceira', text);
                this.menuGuest('doceira', text, q);
                this.ui.update();
            }
            show(x, i, q) {
                const st = this.story;
                st.shown[x].push(i);
                if (!st.wrong[x].includes(i))
                    return this.menuNPC(x, this.X('agrees'), q);
                if (x === st.liar) {
                    const text = this.c.adapts[i];
                    this.note(x, text);
                    return this.menuNPC(x, text, q);
                }
                st.back.push(x);
                this.note(x, this.c.recant[x]);
                this.ui.log(this.X('one_less', { who: nm(x), n: st.back.length }), 'clue');
                this.menuNPC(x, this.c.recant[x], q);
                this.ui.update();
            }
            nameOne(x) {
                if (x === this.story.liar)
                    return this.win(this.story.vow || 'win');
                this.story.cleared.push(x);
                this.slip('wrong', this.X('not_it', { who: nm(x) }), { who: x });
            }
            get hint() {
                const st = this.story, sure = [0, 1, 2].filter(i => this.certain(i)).length;
                return st.heard.length < NPCS.length ? 'hear' : sure < 3 ? this.teaches ? 'detail' : 'find' : 'show';
            }
            get goal() { return this.X('goal_' + this.hint); }
            /** Once the diary shows a lie in red, the screen sends the player there, and then to the liar. */
            nextLead() {
                const lead = super.nextLead();
                return this.exposed ? this.X(this.story.read ? 'name_liar' : 'look_diary') : lead;
            }
            get exposed() { return this.story.heard.some(x => this.mistakes(x).all); }
            pages() {
                const { heard, asked } = this.story;
                return [{ title: this.X('d_said'), note: this.X('d_colors'), lines: heard.flatMap(x => [[nm(x), this.account(x), '', this.mistakes(x)], ...(asked['source.' + x] ? [[nm(x), fill(this.c.t['source.' + x][1], this.names)]] : [])]) }];
            }
            get ends() { return { who: nm(this.story.liar), why: this.c.reveal[this.story.liar] }; }
            face(win) { return win ? 'carmen' : this.story.liar; }
        }
        /** Three small favours, and what they were for. Four of the five watch a corner each and the fifth is the
         *  reserve. Each favour draws a guard away; when the portrait goes, one of them is back, the reserve
         *  covers for another, and nobody is at the third corner. */
        class Favours extends Fortune {
            static load(ui, text) {
                const g = super.load(ui, text);
                if (!g.story.posts)
                    throw Error('save of the old rules');
                return g;
            }
            get lamps() { return 1.6; }
            setting(dice) {
                const [reserve, ...guards] = dice.shuffle(NPCS), corners = dice.shuffle(Object.keys(CORNERS));
                const posts = Object.fromEntries(guards.map((x, i) => [x, corners[i]])), who = dice.shuffle(guards).slice(0, 3), [back, covered, gone] = dice.shuffle(who);
                Object.assign(this.story, { step: 'favour', posts, reserve, who, back, covered, exit: posts[gone], mine: [], done: 0, since: 0, on: false, told: {}, heard: [], seen: [], missed: [] });
                for (const x of guards)
                    this.stand(x, CORNERS[posts[x]]);
                this.stand(reserve, FOUNTAIN);
                this.bring('carmen', 'monu');
            }
            /** Puts one of the five on the free cell nearest to a place. */
            stand(x, at) {
                const taken = this.occupied(), { table } = this.story, cells = [];
                taken.delete(this.k(this.ent[x]));
                taken.add(this.k(this.p));
                if (table)
                    taken.add(this.k(table));
                for (let y = 0; y < E.H; y++)
                    for (let x0 = 0; x0 < E.W; x0++)
                        if (E.walkable(x0, y) && !taken.has(x0 + ',' + y))
                            cells.push({ x: x0, y, d: Math.hypot(x0 - at.x, y - at.y) });
                const { x: cx, y: cy } = cells.reduce((a, b) => b.d < a.d ? b : a), node = NODE_IDS.reduce((a, b) => Math.hypot(NODES[b].c[0] - cx, NODES[b].c[1] - cy) < Math.hypot(NODES[a].c[0] - cx, NODES[a].c[1] - cy) ? b : a);
                this.occ?.delete(this.k(this.ent[x]));
                this.ent[x] = { x: cx, y: cy };
                this.npcNode[x] = node;
                this.occ?.add(this.k(this.ent[x]));
            }
            /** The dark sends people elsewhere, but tonight they are on watch: for that moment they count as far from it. */
            blackout(q) {
                const nodes = { ...this.npcNode }, away = NODE_IDS.find(n => NODES[n].q !== q);
                for (const x of NPCS)
                    this.npcNode[x] = away;
                super.blackout(q);
                for (const x of NPCS)
                    this.npcNode[x] = nodes[x];
            }
            get hunted() { return []; }
            /** The favours done, and after the theft how many of the three watched corners are known. */
            get progress() {
                return this.step === 'favour' ? { label: this.X('hud'), text: `${this.story.done}/3` } : { label: this.X('hud_hunt'), text: `${this.sure}/3` };
            }
            get target() { return this.story.who[this.story.done]; }
            get landmark() { const { x, y } = this.guests.carmen; return this.guests.carmen.here ? { x, y, name: nm('carmen') } : { x: 33, y: 11, name: this.X('museum') }; }
            hail0(x) { return x === 'carmen' && this.step === 'favour' ? this.raw(this.story.on ? 'waiting' : 'favour_' + this.story.done) : super.hail0(x); }
            /** Whose corner it was at the start, and who is there now, if anybody. */
            owner(k) { return Object.keys(this.story.posts).find(x => this.story.posts[x] === k); }
            left(x) { return this.story.who.indexOf(x) >= 0 && this.story.who.indexOf(x) < this.story.done; }
            guard(k) {
                const { back, covered, reserve } = this.story, x = this.owner(k);
                return !this.left(x) || this.step === 'hunt' && x === back ? x : this.step === 'hunt' && x === covered ? reserve : null;
            }
            /** Whether the player knows, from hearing or from seeing, that a corner is watched. */
            known(k) { return this.step === 'hunt' && !!this.guard(k) && (this.story.seen.includes(k) || this.story.heard.includes(this.guard(k))); }
            get sure() { return Object.keys(CORNERS).filter(k => this.known(k)).length; }
            /** Going by a corner is enough to see who is there. */
            look() {
                if (this.over || this.step !== 'hunt')
                    return;
                for (const k of Object.keys(CORNERS)) {
                    const x = this.guard(k);
                    if (!x || this.known(k) || !this.visible(x) || far(this.p, this.ent[x]) > 4)
                        continue;
                    this.story.seen.push(k);
                    this.ui.log(this.X('seen', { who: nm(x), place: this.c.spots[k] }), 'clue');
                    this.ui.update();
                }
            }
            move(dx, dy) {
                super.move(dx, dy);
                this.look();
            }
            extras(x) {
                const st = this.story;
                if (this.step !== 'favour')
                    return [];
                if (x === 'carmen' && !st.on) {
                    const offered = st.done;
                    return [
                        { label: this.X('accept'), hot: true, fn: () => { st.on = true; this.menuGuest(x, this.X('accepted_' + st.done, { who: nm(this.target), what: this.c.favours[st.done][0] }), this.X('accept')); this.ui.update(); } },
                        this.option(this.X('refuse'), () => {
                            // The minute spent answering may have made Carmen do it herself.
                            const text = this.X('refused', { who: nm(st.who[offered]) });
                            if (st.done === offered) this.did(false, text);
                            if (!this.over && this.step === 'favour') this.menuGuest(x, text, this.X('refuse'));
                        }, { cost: 'topic' }),
                    ];
                }
                if (st.on && x === this.target)
                    return [this.option(this.c.favours[st.done][1], () =>
                            this.did(true, `${nm(x)}: ${this.c.takes[x][st.done]} ${fill(this.c.goes[x], { place: this.c.spots[st.posts[x]] })}`), { cost: 'topic', hot: true })];
                return [];
            }
            /** Done by the player or by her: either way somebody leaves a corner. What the player sees of it is a
             *  scene, and so is the theft: in the log alone it went by under the conversation. */
            did(mine, text) {
                const st = this.story, n = st.done++, x = st.who[n];
                st.on = false;
                st.since = this.min;
                st.mine[n] = mine;
                st.helped = (st.helped || 0) + mine;
                this.learn('favour' + n, { who: nm(x), by: this.X(mine ? 'by_you' : 'by_her') });
                this.stand(x, FOUNTAIN);
                const pages = mine ? [text, this.next('prize', this.c.prizes)] : [];
                if (st.done === 3) {
                    if (!mine)
                        pages.push(text);
                    pages.push(this.X('theft'), this.X('theft_plan'));
                    st.step = 'hunt';
                    Object.assign(this.guests.carmen, { here: false });
                    this.stand(st.back, CORNERS[st.posts[st.back]]);
                    this.stand(st.reserve, CORNERS[st.posts[st.covered]]);
                }
                if (pages.length) {
                    this.ui.closeDialog();
                    this.sceneLines(pages);
                }
                this.ui.update();
            }
            afterAdvance() {
                if (this.step === 'favour' && !this.story.on && this.min > this.story.since + 12) {
                    const text = this.X('herself', { who: nm(this.target) });
                    if (this.story.done < 2)
                        this.ui.log(text, 'dim');
                    this.did(false, text);
                }
                this.look();
            }
            subjects(x) {
                if (this.step !== 'hunt' || x === 'carmen')
                    return [];
                const st = this.story;
                return [{ k: 'post', key: 'npc.post', askKey: `${x}.post`, say: () => {
                            if (!st.heard.includes(x))
                                st.heard.push(x);
                            return this.account(x);
                        } }];
            }
            /** Whoever left for good does not know whether somebody took the place: only the reserve can tell. */
            account(x) {
                const { who, mine, posts, reserve, covered, back } = this.story, n = who.indexOf(x), caller = this.X(mine[n] === false ? 'caller_her' : 'caller_you');
                if (x === reserve)
                    return fill(this.c.cover[x], { place: this.c.spots[posts[covered]], who: nm(covered) });
                const place = this.c.spots[posts[x]];
                return n < 0 ? fill(this.c.stayed[x], { place }) : fill(this.c[x === back ? 'back' : 'away'][x], { place, caller }) + ' ' + this.c.excuses[n];
            }
            nextLead() {
                return this.step === 'favour' ? this.story.on ? this.leadTo(this.target, 'deliver') : this.leadTo('carmen') : this.X('goal_' + this.hint);
            }
            get corner() { return Object.keys(CORNERS).find(k => far(this.p, CORNERS[k]) <= 1); }
            things() {
                const list = super.things(), at = this.corner;
                if (this.step === 'hunt' && at && !this.story.missed.includes(at))
                    list.unshift({ main: true, label: this.X('wait_here'), cost: 'examine', fn: () => {
                            this.pay('examine');
                            if (this.over)
                                return;
                            if (at === this.story.exit)
                                return this.win('win');
                            const who = this.guard(at);
                            this.story.missed.push(at);
                            if (!this.story.seen.includes(at))
                                this.story.seen.push(at);
                            this.slip('gone', this.X('nobody', { who: nm(who) }), { who });
                        } });
                return list;
            }
            get hint() { return this.step === 'favour' ? this.story.on ? 'deliver' : 'favour' : this.sure < 3 ? 'hunt' : 'corner'; }
            get hintValues() { return { who: nm(this.target || 'bento') }; }
            pages() {
                const { heard, reserve } = this.story, hunt = this.step === 'hunt';
                const corners = Object.keys(CORNERS).map(k => {
                    const x = this.owner(k), sure = this.known(k), text = this.X(sure ? 'd_known' : this.left(x) ? 'd_left' : 'd_guard', { who: nm(sure ? this.guard(k) : x) });
                    return [this.c.corners[k], text, '', { parts: sure ? [text] : [] }];
                });
                return [{ title: this.X('d_ways'), note: hunt ? this.X('d_colors') : '', lines: hunt ? corners : [...corners, [nm(reserve), this.X('d_reserve')]] },
                    { title: this.X('d_posts'), lines: heard.map(x => [nm(x), this.account(x)]) }];
            }
            get ends() { return { corner: this.c.corners[this.story.exit], helped: this.X(this.story.helped ? 'you_helped' : 'you_did_not') }; }
            face() { return 'carmen'; }
        }
        /** She is always where he said he would be. */
        class Tent extends Fortune {
            get look() { return 'tent'; }
            get lamps() { return 1.5; }
            get omen() { const { tent } = this.story; return { ...super.omen, tent: tent ? { x: tent.x, y: tent.y } : null }; }
            setting(dice) {
                Object.assign(this.story, { step: 'say', goal: null, cards: 0, tent: null, heard: [], order: dice.shuffle([0, 1, 2, 3, 4]), dog: null });
                this.bring('carmen', 'monu', { ghost: true });
            }
            get hunted() { return []; }
            get tally() { return `${this.story.cards}/3`; }
            fact(f) { return f.startsWith('rule') ? this.c.rules[+f.slice(4)] : super.fact(f); }
            nextLead() {
                const { cards, goal, dog } = this.story;
                if (this.step === 'last') {
                    const who = NPCS.find(x => !this.story.heard.includes(x));
                    return who ? this.leadTo(who, 'hear') : this.goal + this.bearing(this.at('carmen'));
                }
                if (dog) {
                    const [x, y] = NODES[dog].c;
                    return this.X('dog_leads', { place: place(dog), arrow: this.bearing({ x, y }) });
                }
                if (goal && cards < 2) {
                    const [x, y] = NODES[goal].c;
                    return this.X(cards ? 'said_again' : 'said_first', { place: place(goal) }) + (cards ? this.bearing({ x, y }) : '');
                }
                return this.goal;
            }
            extras(x) {
                if (this.step !== 'say' || !NPCS.includes(x))
                    return [];
                return [{ label: this.X('announce'), hot: this.story.goal == null, fn: () => this.announce(x) }];
            }
            announce(x) {
                this.ui.dialog({ who: x, text: this.X('announce_text'), options: [...PLACES.filter(n => n !== this.node).map(n => ({ label: NODES[n].name, fn: () => {
                                Object.assign(this.story, { goal: n, dog: null, from: { x: this.p.x, y: this.p.y, node: this.node }, caught: false, met: false, still: 0 });
                                this.haunts(n);
                                this.menuNPC(x, this.X('announced', { place: opens(n) }), NODES[n].name);
                                this.ui.update();
                            } })), this.leaving()] });
            }
            haunts(n) {
                const [x, y] = NODES[n].c;
                this.join('carmen', { x, y });
                this.guests.carmen.ghost = true;
            }
            subjects(x) {
                if (!NPCS.includes(x))
                    return [];
                const era = this.story.order[NPCS.indexOf(x)], { cards } = this.story;
                // Each card changes how she thinks: whoever has spoken of her can be asked again, until one tells.
                const anew = cards < 3 && !this.knows('rule' + cards) && this.story.heard.includes(x);
                return [...(anew ? [{ k: 'now', key: 'npc.now', askKey: `${x}.now${cards}`, say: () => { this.learn('rule' + cards); return this.c.rules[cards]; } }] : []), { k: 'her', key: 'npc.her', askKey: `${x}.her`, say: () => {
                            if (!this.story.heard.includes(x))
                                this.story.heard.push(x);
                            const text = fill(this.c.saw[x], { era: this.c.eras[era][0], dress: this.c.eras[era][1] });
                            this.note(x, text);
                            const rule = this.story.cards;
                            if (rule >= 3 || this.knows('rule' + rule)) return text;
                            this.learn('rule' + rule);
                            return text + ' ' + this.c.rules[rule];
                        } }];
            }
            sniff() {
                if (this.step !== 'say' || this.story.cards < 2 || this.over || this.busy)
                    return super.sniff();
                this.ui.closeDialog();
                this.pay('sniff');
                if (this.over)
                    return;
                const n = this.story.dog = this.story.dog || this.dice.pick(PLACES.filter(n => n !== this.node));
                this.story.goal = null;
                const [x, y] = NODES[n].c;
                this.ui.log(this.X('dog_leads', { place: place(n), arrow: this.ui.arrow?.(x - this.p.x, y - this.p.y) || '' }), 'hint');
                this.ui.update();
            }
            move(dx, dy) {
                const before = this.node;
                super.move(dx, dy);
                this.story.still = 0;
                if (this.over || this.step !== 'say' || this.node === before || !this.node || this.node === 'teatro')
                    return;
                const st = this.story, n = this.node, right = st.cards === 0 ? st.goal && n !== st.goal : st.cards === 1 ? n === st.goal : n === st.dog;
                if (right)
                    return this.pitch(n);
                // Where she waits, she is felt, and it costs sanity: where he said he would be or, after the first card,
                // wherever he goes without having said. With the third card to win, having said costs only once.
                const waits = st.cards ? !st.goal && !st.dog || n === st.goal && !st.met : n === st.goal;
                if (waits) {
                    st.met = true;
                    this.haunts(n);
                    this.ui.log(this.X('there_first') + this.haunt(4), 'warn');
                    this.ui.update();
                }
                else if (this.astray())
                    this.lieAgain();
            }
            /** After the first card, whether the place just reached is out of the way to the one that was named. */
            astray() {
                const { cards, goal, from, caught } = this.story;
                if (cards !== 1 || !goal || !from || caught)
                    return false;
                const [x0, y0, x1, y1] = NODES[goal].zone, start = E.bfs(from.x, from.y), here = E.bfs(this.p.x, this.p.y);
                const reach = D => Math.min(...D.slice(y0, y1 + 1).flatMap(row => row.slice(x0, x1 + 1)));
                return start[this.p.y][this.p.x] + reach(here) > reach(start) + 7;
            }
            /** A second lie surprises nobody. It costs nothing, and going where he said still counts. */
            lieAgain() {
                this.story.caught = true;
                this.join('carmen', this.p);
                this.ui.log(this.X('lied_again'), 'hint');
                this.ui.update();
            }
            /** Somebody who stops on the way, somewhere else, is not going where he said either. */
            idle() {
                super.idle();
                const st = this.story, { goal, from } = st, n = this.node;
                if (this.over || this.busy || this.sceneBusy || !this.socialWorld || this.ui.talking?.() || st.cards !== 1 || !goal || !from || st.caught || !n || [goal, from.node, 'teatro'].includes(n))
                    return;
                if (++st.still > 9)
                    this.lieAgain();
            }
            pitch(n) {
                const st = this.story, k = st.cards++;
                const [x, y] = NODES[n].c, site = this.pitchSite({ x, y }, this.occupied(true), 'tent');
                st.tent = site.prop;
                Object.assign(this.guests.carmen, site.edge, { here:true });
                st.goal = st.dog = null;
                this.learn('card' + k);
                this.san = Math.min(100, this.san + 6);
                // The lawn with room for it may be out of sight.
                const { prop } = site, there = far(this.p, prop) > 2 && this.ui.arrow?.(prop.x - this.p.x, prop.y - this.p.y);
                this.ui.log(this.X('tent_' + k, { place: opens(n) }) + (there ? ' ' + this.X('tent_way', { arrow: there.replace(/^[\s·]+/, '') }) : ''), 'clue');
                // The third card is won: she waits in the tent, alive.
                if (st.cards === 3) {
                    st.step = 'last';
                    this.guests.carmen.ghost = false;
                }
                this.ui.update();
            }
            talkGuest(x) {
                if (x !== 'carmen' || this.over || !this.guestNear(x))
                    return super.talkGuest(x);
                if (this.step !== 'last') {
                    const text = this.next('ghostly', this.c.whispers);
                    this.pay('topic');
                    return this.over || this.ui.dialog({ who: x, text, options: [this.leaving()] });
                }
                const out = this.story.out = this.story.out || [];
                this.ui.dialog({ who: x, text: this.X('which'), options: [...[0, 1, 2, 3, 4].filter(i => !out.includes(i)).map(i => ({ label: this.c.eras[i][0], fn: () => { out.push(i); this.slip('wrong', this.X('which_no'), { who: x }); } })),
                        { label: this.X('which_all'), fn: () => this.win('win') }, this.leaving()] });
            }
            things() { return super.things().map(t => t.who === 'carmen' ? { ...t, cost: this.step === 'last' ? undefined : 'topic' } : t); }
            get goal() { return this.X(this.step === 'last' ? 'goal_last' : 'goal_' + this.story.cards); }
            get hint() { return this.step === 'last' ? 'last' : String(this.story.cards); }
            meetApparitions() {}
            face() { return 'carmen'; }
        }

        // --- Dr. Emi's table: a sheet, a die of twenty, and one question asked by a professional
        class Table extends Act {
            get look() { return 'cult'; }
            get sky0() { return 'fog'; }
            setting(dice) {
                const [culprit, shy, ...others] = dice.shuffle(NPCS), fails = dice.shuffle([0, 1, 2]);
                // Two leave one question unanswered; for one of them, that is the answer that would clear.
                const hush = { [culprit]: dice.int(0, 2), [shy]: fails[0] };
                Object.assign(this.story, { culprit, fails: { [shy]: fails[0], ...Object.fromEntries(others.map((x, i) => [x, fails[i]])) }, hush, drawn: null, answers: {}, cleared: [], skills: { stop: 2, breathe: 2, watch: 2 }, wins: 0, rolls: [] });
                this.bring('emi', 'monu');
                this.strew(['page1', 'page2', 'page3']);
            }
            fits(x, i) { return this.story.fails[x] !== i; }
            answer(x, i) { return this.story.hush[x] === i && this.story.drawn !== x ? this.c.dodge[x] : this.c.a[x][i][+!this.fits(x, i)]; }
            get landmark() { return { x: 17, y: 11, name: NODES.monu.name }; }
            get left() { return NPCS.filter(x => !this.story.cleared.includes(x) && this.have.some(i => !this.story.answers[x]?.includes(this.turn(i)))); }
            turn(i) { return +i.clue.slice(4) - 1; }
            speak(x, menu) {
                if (x === 'emi')
                    return super.speak(x, menu);
                return this.have.flatMap(i => {
                    const n = this.turn(i), ask = this.c.questions[x][n], asked = this.story.answers[x] = this.story.answers[x] || [];
                    if (asked.includes(n))
                        return [];
                    return [this.option(ask, () => { if (!asked.includes(n)) asked.push(n); menu.call(this, x, this.answer(x, n), ask); }, { cost: 'topic', hot: true })];
                });
            }
            subjects(x) { return x === 'emi' ? [{ k: 'story' }, ...(this.step === 'finale' ? [{ k: 'end' }] : []), { k: 'dbt' }] : []; }
            extras(x) {
                const st = this.story;
                if (x === 'emi' && !st.drawn)
                    return NPCS.filter(y => st.answers[y]?.includes(st.hush[y])).map(y => this.option(this.X('emi_asks', { who: nm(y) }), () => {
                        st.drawn = y;
                        const text = this.X('emi_did', { who: nm(y), text: this.answer(y, st.hush[y]) });
                        this.ui.log(text, 'clue');
                        this.menuGuest(x, text, this.X('emi_asks', { who: nm(y) }));
                    }, { cost: 'question' }));
                if (NPCS.includes(x) && this.step === 'gather' && this.complete && st.answers[x]?.length === 3 && !st.cleared.includes(x))
                    return [{ label: this.X('accuse'), fn: () => this.confirm(x, () => {
                                if (x !== st.culprit) {
                                    st.cleared.push(x);
                                    return this.slip('wrong', this.X('not_it', { who: nm(x) }), { who: x });
                                }
                                st.step = 'finale';
                                const text = `${this.c.reveal[x]}\n\n${this.X('to_fountain')}`;
                                this.learn('leader', { who: nm(x) });
                                this.ui.log(text, 'clue');
                                this.ui.dialog({ who: x, text, options: [this.leaving()] });
                                this.ui.update();
                            }) }];
                return [];
            }
            /** Each page is a scene of the adventure, and a test. */
            gained(clue) { this.test(clue); return true; }
            nextLead() {
                if (this.hint === 'say') return this.X('goal_say');
                return this.hint === 'emi' ? this.X('goal_emi') + this.bearing(this.at('emi')) : super.nextLead();
            }
            test(clue) {
                const st = this.story;
                this.ui.dialog({ who: 'emi', text: this.X('test_' + clue), options: Object.keys(st.skills).filter(k => st.skills[k]).map(k => ({ label: this.X('skill_' + k, { n: st.skills[k] }), hot: true, fn: () => this.roll(clue, k) })) });
            }
            roll(clue, k) {
                const st = this.story, best = { page1: 'stop', page2: 'breathe', page3: 'watch' }[clue], bonus = k === best ? 8 : 2, need = 12, d = this.dice.int(1, 20), good = d + bonus >= need;
                st.skills[k]--;
                st.rolls.push(d);
                st.wins += good;
                if (good)
                    this.san = Math.min(100, this.san + 8);
                else if (this.shake(7))
                    return;
                const result = this.X(d === 1 ? 'roll_one' : d === 20 ? 'roll_twenty' : good ? 'roll_good' : 'roll_bad');
                const text = this.X('rolled', { d, bonus, sum: d + bonus, need }) + ' ' + this.c.outcomes[clue][+!good] + ' ' + result;
                this.ui.log(text, good ? 'clue' : 'warn');
                this.ui.dialog({ who: 'emi', text, options: [this.leaving()] });
                this.ui.update();
            }
            things() {
                const list = super.things();
                if (this.step === 'finale' && this.node === 'monu')
                    list.unshift({ main: true, label: this.X('finish'), fn: () => this.finale() });
                return list;
            }
            finale() {
                const out = this.story.out = this.story.out || [];
                this.ui.dialog({ who: 'emi', text: this.X('finale'), options: [...['hero', 'pact', 'dinner', 'dream'].filter(k => !out.includes(k)).map(k => ({ label: this.X('fin_' + k), fn: () => {
                                if (k === 'dinner')
                                    return this.win('win');
                                out.push(k);
                                this.slip('wrong', this.X('fin_' + k + '_a'), { who: 'emi', much: 25 - 4 * this.story.wins, counts: false });
                            } })), this.leaving()] });
            }
            blackout(q) {
                super.blackout(q);
                if (this.socialWorld && !this.over)
                    this.ui.log(this.X('omen_' + Math.min(3, 4 - this.litCount())), 'warn');
            }
            get hint() { return this.step === 'finale' ? 'finale' : this.hunted.some(i => !i.found) ? 'find' : this.left.length ? 'ask' : this.story.drawn ? 'say' : 'emi'; }
            get hintValues() { return { who: nm(this.left[0] || 'bento') }; }
            /** Everybody with their own answers together, to hold against the three scenes. */
            pages() {
                const { answers, asked } = this.story;
                const [ask, told] = this.asks('emi.end');
                return [...NPCS.map(x => ({ title: nm(x), lines: [0, 1, 2].filter(i => answers[x]?.includes(i)).map(i => [this.c.questions[x][i], this.answer(x, i)]) })), { title: nm('emi'), lines: asked['emi.end'] ? [[ask, fill(told, this.names)]] : [] }];
            }
            get ends() { return { who: nm(this.story.culprit), rolls: this.story.rolls.join(', ') }; }
            fall(why) { return why === 'blackout' || why === 'wrong' ? 'rise' : ''; }
            face(win) { return win ? 'emi' : 'lu'; }
        }

        // --- The datacenter of the Mi-Go: four questions about a plan, while people are carried off and come back in jars
        const PLAN = ['place', 'net', 'contract', 'minds'];
        class Jars extends Night {
            static load(ui, text) {
                const g = super.load(ui, text);
                if (!g.story.queue)
                    throw Error('save of the first datacenter');
                // Saves of 0.26.0 did not note when he came back.
                if (g.story.hensen === 'jar' && g.story.back === undefined)
                    g.story.back = g.min;
                return g;
            }
            get look() { return 'migo'; }
            get lamps() { return 2.3; }
            get sky0() { return 'clear'; }
            setting(dice) {
                Object.assign(this.story, { step: 'meet', queue: dice.shuffle(NPCS), jars: [], away: null, hensen: 'man', since: 0, next: 0, warned: [], word: null, flight: null, copies: 0, mark: 0 });
                for (const x of ['osiris', 'hensen', 'rosa', 'emi'])
                    this.guests[x] = { x: 0, y: 0, here: false };
                this.join('osiris', { x: this.p.x + 3, y: this.p.y + 1 });
                this.join('hensen', this.guests.osiris);
            }
            // --- what is known
            nextLead() {
                const { jars } = this.story;
                if (this.now === 'grass')
                    return this.X('watch_grass') + this.bearing(this.at('hensen'));
                if (this.now === 'emi')
                    return this.leadTo('emi');
                if (this.now === 'pitch')
                    return this.leadTo(this.talker);
                const target = { place: RACKS, net: RACKS, read: RACKS, loop: RACKS, contract: this.at(Localization.lead === 'lu' ? 'rosa' : 'lu'),
                    accuse: this.at('osiris'), word: this.at(jars[0]), test: this.guests.emi.here && this.at('emi'), wait: this.guests.emi.here && this.at('emi') };
                return this.goal + this.bearing(target[this.hint]);
            }
            /** Which of the two at the start still has something to tell. */
            get talker() { return ['osiris', 'hensen'].find(x => this.subjects(x).some(({ k }) => !this.story.asked[x + '.' + k])); }
            /** What presses at this moment: the goal and the companion both speak of it. */
            get now() {
                const { step, soil, asked, away } = this.story;
                if (step === 'sample' || step === 'pitch' && (soil || !this.talker))
                    return 'grass';
                return step === 'plan' && this.guests.emi.here && !asked['emi.who'] && away?.x === 'hensen' ? 'emi' : this.hint;
            }
            luNextText() { return this.X('lu_' + this.now); }
            get benchStage() { return this.now; }
            get proofs() { return PLAN.filter(f => this.knows(f)); }
            get tally() { return this.step === 'loop' ? `${this.story.copies}/${this.c.copies.length}` : `${this.proofs.length}/4`; }
            get progress() { return { label: this.X(this.step === 'loop' ? 'hud_loop' : 'hud'), text: this.tally }; }
            get landmark() { return this.step === 'meet' || this.step === 'pitch' ? { ...this.at('osiris'), name: nm('osiris') } : { ...RACKS, name: this.X('corner') }; }
            get hint() {
                const st = this.story;
                if (st.step !== 'plan')
                    return st.step === 'sample' ? 'pitch' : st.step;
                if (!this.knows('place')) return 'place';
                if (!this.knows('net')) return 'net';
                if (!this.knows('contract') && this.guests.rosa.here) return 'contract';
                if (this.proofs.length === 4) return 'accuse';
                if (!st.jars.length || this.knows('minds')) return 'wait';
                return st.word ? 'read' : st.asked['emi.test'] ? 'word' : 'test';
            }
            get goal() { return this.X('goal_' + (this.step === 'loop' && this.story.plugged ? 'feed' : this.hint)); }
            /** Nobody passes by in the middle of the first scenes. */
            get quiet() { return !this.story.laughed && this.step !== 'loop'; }
            get dear() { return Localization.lead === 'lu' ? this.p : this.ent.lu; }
            /** Everybody in a jar and on the ground, Hensen Juan too. */
            get potted() { return [...this.story.jars.filter(x => this.ent[x].here !== false), ...(this.guests.rosa.here ? ['rosa'] : [])]; }
            get omen() {
                const st = this.story, jars = st.jars.length;
                return { ...super.omen, deep: st.hensen === 'man' ? 0 : Math.min(7, 1 + jars + (st.hensen === 'jar') + (this.step === 'loop')), grow: Math.min(12, Math.floor(this.min / 2) + jars),
                    jars: st.jars, dear: this.guests.rosa.here ? Localization.lead === 'lu' ? 'me' : 'lu' : '', smitten: !!st.smitten, flight: st.flight, swarm: this.step === 'loop', haunted: st.hensen !== 'man',
                    wink: this.sceneBusy && this.pagesToRead[0] === this.lineOf(this.c.scenes.soil.at(-1)), says: this.last === 'jacket' ? this.X('singapore') : '' };
            }
            /** Whoever was carried off leaves the place free: nobody bumps into them. */
            occupied(exceptDog) {
                const all = super.occupied(exceptDog), gone = this.ent[this.story?.away?.x];
                if (gone) {
                    const others = [...Object.values(this.ent), ...Object.values(this.guests).filter(g => g.here), ...(exceptDog ? [] : [this.dog])];
                    if (!others.some(o => o !== gone && this.k(o) === this.k(gone)))
                        all.delete(this.k(gone));
                }
                return all;
            }
            // --- what is said out loud, over their heads and in the log
            speakUp(token, line) {
                const text = fill(line, this.names);
                if (!token)
                    return this.ui.log(text, 'warn');
                const x = this.cast(token);
                this.ui.log(`${nm(x)}: ${text}`, 'npc');
                if (this.overhead)
                    this.say(x, text);
            }
            /** Whoever plays has time to take one scene in before the next. */
            scene(id) {
                this.lines = [];
                this.story.mark = this.beat || 0;
                this.story.at = this.min;
                if (typeof this.sceneLines === 'function') {
                    if (id === 'meet')
                        this.story.smitten = true;
                    this.sceneLines(this.c.scenes[id].map(line => this.lineOf(line)));
                }
                else
                    this.c.scenes[id].forEach(line => this.speakUp(...line));
                this.ui.update();
            }
            settled(beats) { return !this.sceneBusy && (this.beat || 0) - (this.story.mark || 0) >= beats; }
            /** How many of their answers whoever plays has already heard. */
            get pitched() { return Object.keys(this.story.asked).filter(k => /^(osiris|hensen)\./.test(k)).length; }
            /** A scene once its flight has been seen; at once where nothing is drawn. */
            after(id, beats) {
                this.lines = [];
                if (!this.overhead)
                    return this.scene(id);
                this.cue = { id, left: beats };
            }
            sayNext() {
                super.sayNext();
                // The moment he looks up from his cards.
                if (this.lines?.[0]?.who === 'hensen' && this.lines[0].text === this.c.scenes.meet[2][1])
                    this.story.smitten = true;
            }
            // Nobody remarks on the weather while neighbours are being carried off.
            luSays() {}
            luHail() {}
            checkAmbient() {}
            greeting(x) { return this.story.jars.includes(x) ? this.c.hello[x] : super.greeting(x); }
            opening(x) { return this.story.jars.includes(x) ? this.c.hello[x] : super.opening(x); }
            hail() { if (this.step === 'plan' && !this.quiet) super.hail(); }
            /** The four of this night have their own scenes, and no need to call out besides. */
            passing(who, x, about) { return !(about === 'called' && this.guests[x] && !this.guests[x].ghost) && super.passing(who, x, about); }
            hail0(x) { return x === 'rosa' && Localization.lead === 'lu' ? COMMON.call.rosa_lu : super.hail0(x); }
            // --- what goes on by itself
            idle() {
                super.idle();
                if (this.over || this.busy || !this.socialWorld || this.sceneBusy)
                    return;
                this.beat = (this.beat || 0) + 1;
                // What is said about them waits for them to have come and gone.
                if (this.cue && --this.cue.left <= 0) {
                    const { id } = this.cue;
                    this.cue = null;
                    this.scene(id);
                }
                if (this.cue)
                    return;
                if (!this.lines?.length)
                    this.happen();
                if (!this.over && this.beat % (far(this.ent.lu, this.p) > 6 ? 2 : 3) === 0 && (!this.lines?.length || this.step === 'plan'))
                    this.companion();
            }
            afterAdvance() {
                // Whoever never stops talking is not spared.
                if (this.min > (this.late || 0)) {
                    this.late = this.min + 1;
                    this.happen(true);
                }
            }
            /** The night in order. Until the first neighbour goes, it waits for what whoever plays has heard, and
             *  nothing happens in the middle of a conversation; afterwards the clock presses. */
            happen(busy) {
                const st = this.story, { osiris, hensen, emi } = this.guests, m = this.min;
                if (st.step === 'meet') {
                    if (busy || far(this.p, osiris) > 5 || this.beat < 3)
                        return busy || this.beat % 3 || this.approach();
                    st.step = 'pitch';
                    st.since = m;
                    if (!this.overhead)
                        st.smitten = true;
                    return this.scene('meet');
                }
                if (st.step === 'pitch' || st.step === 'sample') {
                    if (busy || !this.settled(5))
                        return;
                    st.smitten = true;
                    if (far(this.p, hensen) > 3)
                        return this.beat % 3 || this.approach();
                    if (!st.sparked) {
                        if (this.pitched < 2 && m < st.since + 6)
                            return;
                        st.sparked = true;
                        return this.scene('spark');
                    }
                    if (!st.soil) {
                        if (this.pitched < 4 && m < st.since + 10)
                            return;
                        st.soil = true;
                        return this.scene('soil');
                    }
                    // A minute to look at the grass; whoever stands still gets it too.
                    if (st.step === 'pitch') {
                        if (m < st.at + 1 && !this.settled(30))
                            return;
                        st.step = 'sample';
                        return this.scene('sample');
                    }
                    if (!this.settled(8))
                        return;
                    return this.seize('hensen');
                }
                if (st.step !== 'plan')
                    return;
                if (!emi.here) {
                    if (busy || m < st.since + 1.5 || !this.settled(8))
                        return;
                    this.join('emi', this.p);
                    return this.scene('emi');
                }
                if (st.away) {
                    // Hensen Juan comes back when somebody has said what took him, or a good while later.
                    const known = st.away.x !== 'hensen' || st.asked['emi.who'] || m >= st.since + 10;
                    if (!busy && known && m >= st.away.until && this.settled(8))
                        this.giveBack();
                    return;
                }
                if (st.hensen === 'jar' && !st.laughed && m >= st.back + 1.5 && !busy && this.settled(8) && far(this.p, this.ent.lu) <= 3) {
                    st.laughed = true;
                    return this.scene('laugh');
                }
                if (!st.visited && st.jars.length && m >= st.next - 2 && !busy && this.settled(8)) {
                    st.visited = true;
                    st.mark = this.beat;
                    this.fly('me');
                    this.ui.log(this.X('visit'), 'warn');
                    this.shake(8);
                    return this.ui.update();
                }
                // The next one waits a little for the last one to have been spoken to.
                const last = st.jars[st.jars.length - 1], grace = last && !st.asked['jar.' + last] ? 4 : 0;
                if (st.queue.length && m >= st.next + grace + (busy ? 5 : 0) && (busy || this.settled(8))) {
                    // Nobody reads a list of names on the first one: whoever is nearest goes, and it is seen.
                    if (!this.knows('place') && !st.jars.length)
                        st.queue.sort((a, b) => far(this.p, this.ent[a]) - far(this.p, this.ent[b]));
                    const x = st.queue[0];
                    if (!busy || far(this.p, this.ent[x]) > 1)
                        this.seize(x);
                }
            }
            /** The two of them stroll over to whoever is playing. */
            approach() {
                for (const x of ['osiris', 'hensen']) {
                    const g = this.guests[x];
                    if (far(g, this.p) <= 2)
                        continue;
                    const step = this.stepTo(g, (a, b) => far({ x: a, y: b }, this.p) <= 2);
                    if (step)
                        Object.assign(g, { x: g.x + step[0], y: g.y + step[1] });
                }
                this.ui.update();
            }
            stepTo(from, done) {
                const lu = this.ent.lu;
                this.ent.lu = from;
                const way = this.luRoute(done);
                this.ent.lu = lu;
                return way?.first && (from === lu || this.k({ x: from.x + way.first[0], y: from.y + way.first[1] }) !== this.k(lu)) ? way.first : null;
            }
            fly(who, back = false) { const n = (this.story.flight?.n || 0) + 1; this.story.flight = { n, who, back }; }
            /** One of them comes down, takes somebody by the shoulders and leaves the picture. */
            seize(x) {
                const st = this.story, at = this.at(x), close = far(this.p, at) <= 5, first = x === 'hensen';
                at.here = false;
                st.away = { x, until: this.min + (first ? 5 : 2.5) };
                st.mark = this.beat || 0;
                this.fly(x);
                if (first) {
                    Object.assign(st, { step: 'plan', hensen: 'gone', since: this.min });
                    this.ui.log(this.X('taken_hensen'), 'warn');
                    this.after('taken', 5);
                }
                else {
                    st.queue = st.queue.filter(y => y !== x);
                    this.lines = [];
                    this.ui.log(this.X(close ? 'taken_near' : 'taken_far', { who: nm(x) }) + (close ? this.haunt(3) : ''), 'warn');
                }
                this.ui.update();
            }
            /** And brings back what is left of them, close enough to be seen. */
            giveBack() {
                const st = this.story, { x } = st.away, first = x === 'hensen';
                st.away = null;
                st.next = this.min + 5;
                st.mark = this.beat || 0;
                if (first) {
                    st.hensen = 'jar';
                    st.back = this.min;
                    Object.assign(this.guests.rosa, this.freeNear(this.dear, 1, 3), { here: true });
                    Object.assign(this.lu, { rest: 9, goal: null });
                    this.fly('rosa', true);
                    this.ui.log(this.X('back_rosa'), 'warn');
                    this.after('rosa', 4);
                }
                else {
                    Object.assign(this.ent[x], this.freeNear(this.p, 2, 4), { here: true });
                    this.npcNode[x] = E.nodeAt(this.ent[x].x, this.ent[x].y) || this.npcNode[x];
                    st.jars.push(x);
                    this.fly(x, true);
                    this.ui.log(this.X('back_' + Math.min(3, st.jars.length), { who: nm(x) }), 'warn');
                    if (st.step === 'plan' && [1, 3].includes(st.jars.length))
                        this.after(st.jars.length === 1 ? 'first' : 'third', 5);
                }
                this.ui.update();
            }
            /** A free cell not too close and not too far, under a lamp when there is one. */
            freeNear(at, from, to) {
                const occ = this.occupied();
                occ.add(this.k(this.p));
                for (; to < 34; to += 2) {
                    const cells = [];
                    for (let y = at.y - to; y <= at.y + to; y++)
                        for (let x = at.x - to; x <= at.x + to; x++)
                            if (far(at, { x, y }) >= from && E.walkable(x, y) && !occ.has(x + ',' + y))
                                cells.push({ x, y });
                    const lit = cells.filter(c => !this.isDark(this.quadAt(c)));
                    if (cells.length)
                        return this.luRng.pick(lit.length ? lit : cells);
                }
            }
            /** The companion keeps close, in short walks with long stops: somebody has flowers to offer. */
            luStroll() {}
            companion() {
                const lu = this.lu, at = this.ent.lu, st = this.story, quiet = !this.lines?.length;
                // Left behind, she comes along at once.
                if (lu.rest > 0 && far(at, this.p) <= 6) {
                    lu.rest--;
                    if (quiet && lu.rest === 3 && this.visible('lu') && far(at, this.p) <= 5)
                        this.remark();
                    return;
                }
                if (!quiet)
                    return;
                if (!lu.goal || far(at, this.p) > 6)
                    lu.goal = ['meet', 'pitch', 'sample'].includes(st.step) ? far(at, this.p) > 2 ? this.freeNear(this.p, 1, 2) : null : this.freeNear(this.p, 1, 4);
                const { x, y } = lu.goal || at, step = lu.goal && this.stepTo(at, (a, b) => a === x && b === y);
                if (!step) {
                    lu.goal = null;
                    lu.rest = 5;
                    return;
                }
                Object.assign(at, { x: at.x + step[0], y: at.y + step[1] });
                this.npcNode.lu = E.nodeAt(at.x, at.y) || this.npcNode.lu;
                this.court();
                this.ui.update();
            }
            /** What Lu, Cláudio and the pink jar have to say, always about what is going on. */
            remark() {
                const st = this.story, turn = st.turn = (st.turn || 0) + 1;
                if (this.guests.rosa.here && turn % 2)
                    this.next('duets', this.c.duets).forEach(line => this.speakUp(...line));
                else
                    this.speakUp('lu', this.next('says.' + this.mood, this.c.says[this.mood]));
                this.ui.update();
            }
            get mood() { const st = this.story; return st.step === 'loop' ? 'loop' : st.step !== 'plan' ? 'pitch' : st.jars.length ? 'jars' : 'taken'; }
            /** Hensen Juan, in his jar, is never far from Lu. */
            court() {
                if (this.guests.rosa.here && far(this.guests.rosa, this.dear) > 1)
                    this.join('rosa', this.dear);
            }
            move(dx, dy) {
                const { x, y } = this.dog || this.p, from = this.k(this.p);
                super.move(dx, dy);
                if (this.over || !this.guests.rosa.here || this.dear !== this.p || this.k(this.p) === from)
                    return;
                // Behind her, like Christopher.
                if (this.k({ x, y }) !== this.k(this.p) && !this.occupied(true).has(x + ',' + y))
                    Object.assign(this.guests.rosa, { x, y });
                else
                    this.court();
            }
            // --- the island
            get atRacks() { return ['plan', 'loop'].includes(this.step) && (this.overhead ? !!this.isle : far(this.p, RACKS) <= 3); }
            things() {
                const list = super.things();
                if (!this.atRacks)
                    return list;
                if (this.step === 'loop')
                    list.unshift({ main: true, label: this.X('loop'), hot: true, fn: () => this.loop() });
                else {
                    list.push({ label: this.X('screen'), cost: 'topic', hot: !this.knows('place') || !!this.story.word && !this.knows('minds'), fn: () => this.screen() });
                    if (this.knows('place'))
                        list.push({ label: this.X('voice'), fn: () => this.voiceBox() });
                }
                return list;
            }
            screen() {
                const st = this.story, next = st.queue[0];
                this.pay('topic');
                if (this.over)
                    return;
                let text;
                if (!this.knows('place')) {
                    text = this.X('screen_first', { next: next ? nm(next) : '—' });
                    this.solve('place');
                }
                else if (st.word && !this.knows('minds')) {
                    const { x, v } = st.word;
                    text = fill(this.c.echo[x], { v, n: st.jars.indexOf(x) + 1 });
                    this.solve('minds', { who: nm(x) });
                }
                else
                    text = next ? this.X('screen_queue', { n: st.jars.length, next: nm(next) }) : this.X('screen_full');
                this.ui.dialog({ who: 'terminal', text, options: [{ label: this.X('voice'), fn: () => this.voiceBox() }, this.leaving()] });
                this.ui.update();
            }
            solve(fact, values) {
                this.learn(fact, values);
                this.ui.log(this.X('got_' + fact, values), 'clue');
            }
            voiceBox(x, text, q) {
                if (this.over)
                    return;
                this.ui.dialog({ who: 'terminal', q, text: text || this.X('voice_hail'), options: [...this.speak('voice', this.voiceBox), { label: this.X('offer'), hot: !this.story.refused, fn: () => this.offer() }, this.leaving()] });
            }
            offer() {
                this.ui.dialog({ who: 'terminal', q: this.X('offer'), text: this.X('offer_a'), options: [
                    { label: this.X('offer_no'), hot: true, fn: () => { this.story.refused = true; this.voiceBox('voice', this.X('offer_no_a'), this.X('offer_no')); } },
                    { label: this.X('offer_yes'), fn: () => this.confirm('terminal', () => this.lose('accept'), this.X('offer_sure')) },
                ] });
            }
            sniff() {
                const x = this.potted.find(x => far(this.p, this.at(x)) <= 2);
                if (this.over || this.busy || !this.affords('sniff'))
                    return super.sniff();
                this.ui.closeDialog();
                this.pay('sniff');
                if (this.over)
                    return;
                if (this.step === 'plan' && !this.knows('net') && (x || this.atRacks))
                    this.solve('net');
                else
                    this.ui.log(this.X('sniff_none'), 'hint');
                this.ui.update();
            }
            // --- conversations
            subjects(x) {
                const st = this.story, { asked } = st, taken = st.hensen !== 'man', back = st.hensen === 'jar', jar = st.jars.includes(x);
                const all = {
                    osiris: ['plan', 'watts', 'data', ...(back ? ['master'] : []), ...(st.jars.length ? ['people', 'home'] : [])],
                    hensen: ['chips', ...(asked['osiris.watts'] ? ['brain'] : []), ...(asked['hensen.chips'] ? ['jacket'] : []), ...(st.smitten ? ['love'] : [])],
                    rosa: ['how', 'still', 'work'],
                    emi: ['who', 'evil', ...(asked['emi.who'] ? ['real'] : []), ...(back ? ['self'] : []), ...(this.knows('place') ? ['future', 'friend'] : []), ...(st.jars.length ? ['test'] : []), ...(NPCS.some(n => asked['ache.' + n]) ? ['cost'] : []), ...(this.proofs.length > 2 ? ['stop'] : [])],
                }[x];
                if (all)
                    return all.map(k => ({ k }));
                if (x === 'voice')
                    return ['who', 'brains', 'evil', 'future', 'friend'].map(k => ({ k, then: () => {
                            this.ui.log(this.X('voice_cost'), 'warn');
                            this.shake(2);
                        } }));
                if (x === 'lu')
                    return taken ? ['would', ...(back ? ['admirer'] : [])].map(k => ({ k, key: (Localization.lead === 'lu' ? 'her.' : 'lu.') + k })) : [];
                // First somebody with a bad knee and a dinner waiting; then the same voice, in glass.
                const kind = (jar ? ['jar', 'ache', 'idea'] : ['npc', 'self']).find(k =>
                    !asked[k === 'npc' ? x + ':npc.' + x : k + '.' + x]);
                return kind ? [{ k: kind, key: `${kind}.${x}` }] : [];
            }
            extras(x) {
                const st = this.story;
                if (x === 'rosa' && !this.knows('contract'))
                    return [Localization.lead === 'lu' ? this.option(this.X('flowers'), () => this.flowers(), { cost: 'topic', hot: true })
                        : { label: this.X('for_her'), hot: true, fn: () => this.menuGuest(x, this.X('for_her_a'), this.X('for_her')) }];
                if (x === 'osiris' && st.step === 'plan' && this.proofs.length === 4)
                    return [{ label: this.X('accuse_him'), hot: true, fn: () => this.charge() }];
                if (st.step === 'plan' && st.queue[0] === x && this.knows('place') && !st.warned.includes(x) && !st.away)
                    return [this.option(this.X('warn'), () => {
                            st.warned.push(x);
                            st.next = Math.max(st.next, this.min) + 4;
                            this.menuNPC(x, this.c.warned[x], this.X('warn'));
                        }, { cost: 'topic', hot: true })];
                if (st.step === 'plan' && st.jars.includes(x) && !this.knows('minds') && this.knows('place'))
                    return [{ label: this.X('say_word'), hot: true, fn: () => this.ui.dialog({ who: x, text: this.X('which_word'), options: [...this.c.words.map(v => this.option(`“${v}”`, () => {
                                    st.word = { x, v };
                                    this.ui.log(this.X('word_said', { v, who: nm(x) }), 'hint');
                                    this.menuNPC(x, fill(this.c.repeat[x], { v }), `“${v}”`);
                                    this.ui.update();
                                }, { cost: 'topic' })), this.leaving()] }) }];
                return [];
            }
            talkLu(x, text, q) {
                const o = this.speak('lu', this.talkLu);
                if (Localization.lead !== 'lu' && this.guests.rosa.here && !this.knows('contract') && far(this.guests.rosa, this.ent.lu) <= 1)
                    o.unshift(this.option(this.X('flowers'), () => this.flowers(), { cost: 'topic', hot: true }));
                this.lines = [];
                this.ui.dialog({ who: 'lu', q, text: text || this.luNextText(), options: [...o, { label: Localization.t('game.free_conversation_1377'), cost: 'free', fn: () => this.ui.freeAsk('lu') }, this.leaving()] });
            }
            flowers() {
                this.solve('contract');
                this.ui.dialog({ who: Localization.lead === 'lu' ? 'rosa' : 'lu', q: this.X('flowers'), text: this.X('flowers_a'), options: [this.leaving()] });
                this.ui.paper({ title: this.c.paper[0], text: this.c.paper[1] });
                this.ui.update();
            }
            // --- the plan, said to his face in three parts
            charge(i = 0, wrong = []) {
                const { ask, pick } = this.c.charge[i];
                this.ui.dialog({ who: 'osiris', text: ask, options: [...this.luRng.shuffle([0, 1, 2]).map(n => ({ label: pick[n], hot: true, fn: () => {
                                const missed = n ? [...wrong, this.c.charge[i].part] : wrong;
                                if (i < 2)
                                    return this.charge(i + 1, missed);
                                if (missed.length)
                                    return this.slip('early', this.X('charge_no', { parts: missed.join('; ') }), { who: 'osiris' });
                                this.unmask();
                            } })), this.leaving()] });
            }
            unmask() {
                const st = this.story;
                st.step = 'loop';
                // Whoever was up there is left where the others are.
                if (st.away)
                    this.giveBack();
                this.cue = null;
                this.join('emi', RACKS);
                this.lu.goal = null;
                this.ui.log(this.X('he_admits'), 'clue');
                if (typeof this.sceneLines === 'function')
                    this.playScene([['', this.raw('he_admits')], ...this.c.scenes.unmask], 'osiris');
                else {
                    this.scene('unmask');
                    this.ui.dialog({ who: 'osiris', text: this.X('he_admits'), options: [this.leaving()] });
                }
                this.ui.update();
            }
            /** A machine that only hears itself forgets everything: a copy of a copy of a copy. */
            loop(said) {
                // It asks for company in the voices it has. Whoever answers them feeds it.
                this.story.plugged = true;
                const st = this.story, n = st.copies, [voice, answer] = this.c.plead[st.jars[n % st.jars.length]];
                this.ui.dialog({ who: 'terminal', text: `${said || this.X('loop_text')}\n\n${this.X('loop_screen')}\n${this.c.copies[n]}\n\n${voice}`, options: [...this.luRng.shuffle([this.c.own[n], this.c.fresh[n], answer]).map(label => this.option(label, () => {
                                if (label === this.c.own[n]) {
                                    if (++st.copies === this.c.copies.length)
                                        return this.win('win');
                                    return this.loop(this.X('feed_right', { n: st.copies, all: this.c.copies.length }));
                                }
                                st.copies = Math.max(0, n - 1);
                                if (!this.shake(8))
                                    this.loop(this.X('feed_wrong'));
                            }, { cost: 'topic' })), this.leaving()] });
                this.ui.update();
            }
            blackout(q) {
                const { away } = this.story;
                super.blackout(q);
                if (!this.socialWorld || this.over)
                    return;
                if (away && this.ent[away.x])
                    this.ent[away.x].here = false;
                this.court();
                if (this.story.hensen !== 'man')
                    this.ui.log(this.X('omen_' + Math.min(3, 4 - this.litCount())), 'warn');
            }
            /** A question comes up only once something has been seen that asks it. */
            raises(f) {
                const { step, jars, hensen } = this.story;
                return ['plan', 'loop'].includes(step) && { place: true, net: this.knows('place'), contract: hensen === 'jar', minds: jars.length > 0 }[f];
            }
            // --- the diary: what the plan still lacks, and the ideas met on the way
            pages() {
                const seen = Object.keys(this.story.asked).filter(k => !/^(npc|jar|self)\./.test(k) && this.c.t[k]);
                const name = k => { const [x] = k.split('.'); return x === 'voice' ? this.X('voice_name') : x === 'idea' || x === 'ache' ? nm(k.split('.')[1]) : nm(x === 'her' ? 'lu' : x); };
                return [
                    { title: this.X('d_plan'), lines: PLAN.filter(f => this.knows(f) || this.raises(f)).map(f => [this.X('q_' + f), this.knows(f) ? this.fact(f) : this.X('d_open')]) },
                    { title: this.X('d_ideas'), lines: seen.map(k => [`${name(k)}: ${fill(this.asks(k)[0], this.names)}`, fill(this.asks(k)[1], this.names)]) },
                ];
            }
            diary() { return this.pages().filter(p => p.lines.length); }
            /** In a jar the three of them, or Hensen Juan with his jacket on (finale.gd). */
            fall(why, win) { return win ? 'jacket' : ['blackout', 'accept', 'early'].includes(why) ? 'grid' : ''; }
            face(win, why) { return win ? 'emi' : why === 'accept' ? 'terminal' : 'osiris'; }
        }

        // --- The notaries' mafia
        class Mafia extends Act {
            get look() { return 'mafia'; }
            get lamps() { return 1.5; }
            get omen() { return { ...super.omen, hatches: HATCHES.map(({ x, y }, i) => ({ x, y, open: this.story.open === i })) }; }
            hatch(at = this.p) { return HATCHES.findIndex(h => far(at, h) <= 1); }
            things() {
                const list = super.things(), i = this.hatch();
                if (i >= 0 && this.story.open === i && !this.story.up)
                    list.push({ label: this.X('hatch_open', { n: i + 1 }), cost: 'topic', main: true, fn: () => {
                            this.pay('topic');
                            if (this.over)
                                return;
                            this.story.open = null;
                            this.ui.dialog({ who: 'me', text: this.X(this.downKey), options: [this.leaving()] });
                            this.ui.update();
                        } });
                else if (i >= 0)
                    list.push({ label: this.X('hatch', { n: i + 1 }), cost: 'topic', fn: () => {
                            this.pay('topic');
                            if (!this.over)
                                this.ui.dialog({ who: 'me', text: this.next('locked', COMMON.locked), options: [this.leaving()] });
                        } });
                return list;
            }
            /** What is seen through a hatch that was left open, before it closes. */
            get downKey() { return 'hatch_down'; }
            /** Knocks under the ground, each account closer to where he stands. */
            knocks() { const n = this.story.knocks = (this.story.knocks || 0) + 1; return COMMON.knocks[Math.min(n, COMMON.knocks.length) - 1]; }
            /** Once: a hatch flies open beside him, and it is only the intern. */
            pop() {
                const i = this.hatch(), st = this.story;
                if (st.popped || i < 0 || this.guests.notarial?.here || this.min < 5 || this.guests.estagiario?.here)
                    return;
                st.popped = true;
                st.open = i;
                st.shuts = this.min + 10;
                this.join('estagiario', HATCHES[i]);
                this.ui.log(this.X('pop') + this.haunt(5), 'warn');
                this.ui.update();
            }
            move(dx, dy) { super.move(dx, dy); if (!this.over && this.socialWorld) this.pop(); }
        }
        /** Followed from afar, the henchman shows which hatch comes next. */
        class Routine extends Mafia {
            setting(dice) {
                Object.assign(this.story, { round: dice.shuffle([0, 1, 2, 3]), leg: 0, next: 3, out: null, seen: [], later: {}, told: {}, missed: [] });
                for (const x of ['notarial', 'capanga', 'estagiario'])
                    this.guests[x] = { x: 0, y: 0, here: false };
                this.bring('menendez', 'gurib');
                this.strew(['stamp', 'copy', 'ticket'], { dig: 0, kinds: { stamp: 'odd' } });
            }
            get tally() { return `${this.have.length}/3 · ${this.known.length}/4`; }
            /** The legs of the round that are known, seen or told: from one hatch to the next. */
            get known() { return this.story.seen; }
            from(leg) { return this.story.round[leg % 4]; }
            to(leg) { return this.story.round[(leg + 1) % 4]; }
            record(leg, how) {
                const k = leg % 4;
                if (!this.story.seen.includes(k) && this.story.seen.length < 4)
                    this.story.seen.push(k);
                this.learn('leg' + k, { a: this.from(k) + 1, b: this.to(k) + 1, how });
            }
            afterAdvance() {
                const st = this.story, man = this.guests.capanga;
                if (this.guests.notarial.here)
                    return;
                if (!man.here && this.min >= st.next) {
                    st.out = { at: this.min, stopped: false };
                    st.open = this.from(st.leg);
                    this.join('capanga', HATCHES[st.open]);
                    if (far(this.p, man) <= 8)
                        this.ui.log(this.X('comes_out', { n: st.open + 1 }), 'warn');
                }
                else if (man.here) {
                    const gap = far(this.p, man);
                    if (gap <= 2 && !st.out.stopped) {
                        st.out.stopped = true;
                        this.ui.log(this.X('noticed'), 'warn');
                    }
                    if (!st.out.half && this.min >= st.out.at + 1.5) {
                        st.out.half = true;
                        st.open = null;
                        this.join('capanga', HATCHES[this.to(st.leg)]);
                    }
                    else if (this.min >= st.out.at + 3) {
                        const n = this.to(st.leg);
                        man.here = false;
                        if (!st.out.stopped && gap <= 9) {
                            this.record(st.leg, this.X('by_you'));
                            this.ui.log(this.X('goes_in', { n: n + 1 }), 'clue');
                        }
                        st.leg++;
                        st.next = this.min + 2;
                    }
                }
            }
            subjects(x) {
                const i = NPCS.indexOf(x);
                if (x === 'menendez')
                    return [{ k: 'mafia' }, { k: 'intern' }];
                if (x === 'estagiario')
                    return [{ k: 'box' }, { k: 'job' }];
                if (x === 'capanga')
                    return [{ k: 'who' }];
                if (x === 'notarial')
                    return [];
                return i < 0 ? [] : [{ k: 'men', key: 'npc.men', askKey: `${x}.men`, say: () => {
                            // Three of the five each see one leg of the round, and can only tell once it is over.
                            const leg = (i + this.w.seed) % 5, st = this.story;
                            if (leg < 3 && st.leg <= leg) {
                                st.asked[x + '.men'] = false;
                                st.later[x] = st.leg;
                                return this.X('saw_later');
                            }
                            if (leg < 3) {
                                this.record(leg, nm(x));
                                return this.X('saw_leg_' + leg, { a: this.from(leg) + 1, b: this.to(leg) + 1 });
                            }
                            return this.knocks();
                        } }];
            }
            things() {
                const list = super.things(), i = this.hatch(), st = this.story;
                if (i >= 0 && this.complete && this.known.length >= 3 && !this.guests.notarial.here && !st.missed.includes(i))
                    list.unshift({ main: true, label: this.X('ambush', { n: i + 1 }), cost: 'examine', fn: () => {
                            this.pay('examine');
                            if (this.over)
                                return;
                            // The boss closes the round: he comes out where the fourth leg ends, back at the first hatch.
                            if (i === this.to(3))
                                return this.rise(i);
                            st.missed.push(i);
                            this.slip('wrong', this.X('not_here'));
                        } });
                return list;
            }
            /** O Notarial comes up in person; the last word is the player's. */
            rise(i) {
                this.story.open = i;
                this.story.up = true;
                this.guests.capanga.here = false;
                this.join('notarial', HATCHES[i]);
                const text = this.X('boss_up', { n: i + 1 });
                this.ui.log(text, 'clue');
                this.menuGuest('notarial', text);
                this.ui.update();
            }
            extras(x) { return x === 'notarial' ? [{ label: this.X('boss_ask'), hot: true, fn: () => this.win('win') }] : super.extras(x); }
            get hint() { return this.guests.notarial.here ? 'boss' : this.hunted.some(i => !i.found) ? 'find' : this.known.length < 3 ? 'follow' : 'wait'; }
            nextLead() {
                if (this.hint === 'find') return super.nextLead();
                // Whoever has seen nothing yet is worth another visit after the next outing.
                const st = this.story, who = NPCS.find(x => !st.asked[x + '.men'] && st.later[x] !== st.leg);
                return who && this.hint === 'follow' ? this.leadTo(who, 'patrol') : this.X('lu_' + this.hint);
            }
            face() { return 'notarial'; }
        }
        /** Only the way there: somebody is missing, and the contract to have them back has small print. */
        class Contract extends Mafia {
            static BAD = ['soul', 'silence', 'square', 'dog'];
            static FINE = ['tie', 'coffee', 'copies', 'smile'];
            /** What strikes each bad clause: an argument, and who has it. */
            static ARMS = { soul: 'expired', silence: 'tab', square: 'error', dog: 'dance' };
            get lamps() { return 1.8; }
            setting(dice) {
                const bad = dice.shuffle(Contract.BAD).slice(0, 3), fine = dice.shuffle(Contract.FINE).slice(0, 2);
                Object.assign(this.story, { step: 'before', clauses: dice.shuffle([...bad, ...fine]), state: {}, seen: {}, patience: 3 });
                this.bring('menendez', 'gurib');
                for (const x of ['notarial', 'capanga', 'estagiario'])
                    this.guests[x] = { x: 0, y: 0, here: false };
                this.strew(['white', 'yellow', 'pink'], { dig: 0 });
                this.items.forEach(i => Object.assign(i, { lands: { x: i.x, y: i.y }, x: null, y: null }));
            }
            scatter(...args) {
                const wait = this.items.filter(i => i.lands);
                wait.forEach(i => Object.assign(i, i.lands));
                super.scatter(...args);
                wait.forEach(i => Object.assign(i, { x: null, y: null }));
            }
            get tally() { return this.step === 'deal' ? `${Object.keys(this.story.state).length}/5` : `${this.have.length}/3`; }
            get progress() { return { label: this.X(this.step === 'deal' ? 'hud_deal' : 'hud'), text: this.tally }; }
            get goal() { return this.X('goal_' + this.hint); }
            get downKey() { return this.complete ? 'hatch_down_deal' : 'hatch_down'; }
            pop() { if (this.step !== 'before') super.pop(); }
            /** The shoe lies where the companion was last seen, until somebody picks it up. */
            get dropped() { const { shoe } = this.story; return shoe ? [{ ...shoe, art: 'tied_shoe' }] : []; }
            afterAdvance() {
                if (this.story.open != null && this.min >= this.story.shuts)
                    this.story.open = null;
                if (this.step !== 'before' || this.min < 3 || far(this.p, this.ent.lu) <= 1)
                    return;
                this.story.step = 'gather';
                this.story.shoe = { x: this.ent.lu.x, y: this.ent.lu.y };
                // Out of the square until the end: nobody sees, hears or meets the one who was taken.
                Object.assign(this.ent.lu, { x: 0, y: 0, here: false });
                Object.assign(this.lu, { goal: null, with: null, lines: null, aside: null });
                this.items.filter(i => i.lands).forEach(i => Object.assign(i, i.lands));
                this.sceneLines([this.X('gone'), this.X('gone_dog')]);
            }
            get taken() { return this.ent.lu.here === false; }
            luStroll() { if (!this.taken) super.luStroll(); }
            luSays(about) { if (!this.taken) super.luSays(about); }
            luNear() { return !this.taken && super.luNear(); }
            gained() {
                if (!this.complete)
                    return;
                this.story.step = 'who';
                this.askWho();
                return true;
            }
            askWho() {
                const out = this.story.out = this.story.out || [];
                this.ui.dialog({ who: 'me', text: this.X('who_text'), options: [...['saucer', 'cult', 'mafia', 'carmen'].filter(k => !out.includes(k)).map(k => ({ label: this.X('who_' + k), fn: () => {
                                if (k !== 'mafia') {
                                    out.push(k);
                                    this.san = Math.max(1, this.san - 6);
                                    this.ui.log(this.X('who_' + k + '_a'), 'warn');
                                    return this.askWho();
                                }
                                // He comes to whoever is looking for him, and speaks first.
                                this.story.step = 'meet';
                                this.join('notarial', this.p);
                                this.join('capanga', this.guests.notarial);
                                this.ui.log(this.X('who_mafia_a'), 'clue');
                                this.menuGuest('notarial', this.X('who_mafia_a'));
                                this.ui.update();
                            } })), this.leaving()] });
            }
            things() {
                const list = super.things();
                if (this.step === 'who')
                    list.unshift({ label: this.X('who_again'), fn: () => this.askWho() });
                const { shoe } = this.story;
                if (shoe && far(this.p, shoe) <= 1)
                    list.unshift({ label: this.X('shoe'), fn: () => {
                            this.story.shoe = null;
                            this.learn('shoe');
                            this.ui.dialog({ who: 'me', text: this.X('shoe_a'), options: [this.leaving()] });
                            this.ui.update();
                        } });
                return list;
            }
            subjects(x) {
                const arm = { fiscal: 'expired', menendez: 'tab', estagiario: 'error', tereza: 'dance' }[x];
                if (x === 'notarial' || x === 'capanga' || this.step === 'before')
                    return [];
                // Nobody is asked about the contract before it has been seen.
                const first = x === 'estagiario' ? [{ k: 'where' }, { k: 'shoe' }] : x === 'menendez' && this.step !== 'deal' ? [{ k: 'seen' }] : [];
                if (arm && this.step === 'deal')
                    return [...first, { k: arm, then: () => { this.learn(arm); if (x === 'menendez') this.call_(); } }];
                if (first.length)
                    return first;
                return NPCS.includes(x) ? [{ k: 'men', key: 'npc.men', askKey: `${x}.men`, say: () => this.knocks() }] : [];
            }
            /** Seu Menéndez knows how to make the intern come up: he orders something to eat in his name. */
            call_() {
                if (this.guests.estagiario.here)
                    return;
                this.join('estagiario', this.guests.menendez);
                this.story.popped = true;
                this.ui.log(this.X('intern_comes'), 'npc');
            }
            nextLead() {
                if (this.step === 'meet' || this.hint === 'read') return this.goal + this.bearing(this.at('notarial'));
                if (this.step !== 'deal') return super.nextLead();
                if (this.hint === 'deal') return this.leadTo('notarial', 'negotiate');
                const source = [['expired','fiscal'], ['tab','menendez'], ['error','estagiario'], ['dance','tereza']]
                    .find(([fact, who]) => !this.knows(fact) && this.at(who)?.here !== false);
                return source ? this.leadTo(source[1], 'argument') : this.leadTo('notarial', 'negotiate');
            }
            get arms() { return Object.values(Contract.ARMS).filter(a => this.knows(a)); }
            extras(x) {
                const st = this.story;
                if (x !== 'notarial')
                    return [];
                if (this.step === 'meet') {
                    const asked = st.met = st.met || [];
                    return [...['where', 'why'].filter(k => !asked.includes(k)).map(k => ({ label: this.X('meet_' + k), hot: true, fn: () => {
                                asked.push(k);
                                this.menuGuest('notarial', this.X('meet_' + k + '_a'), this.X('meet_' + k));
                            } })), { label: this.X('meet_read'), hot: true, fn: () => {
                                st.step = 'deal';
                                this.menuGuest('notarial', this.X('meet_read_a'), this.X('meet_read'));
                                this.ui.update();
                            } }];
                }
                const open = st.clauses.filter(k => !st.state[k]);
                return [...open.map(k => ({ label: this.c.clauses[k][0], hot: true, fn: () => this.clause(k) })),
                    ...(open.length ? [] : [{ label: this.X('sign'), hot: true, fn: () => this.sign() }])];
            }
            clause(k) {
                const [name, text, small] = this.c.clauses[k], st = this.story, back = t => this.menuGuest('notarial', t, name);
                const o = [];
                if (!st.seen[k])
                    o.push(this.option(this.X('small_print'), () => { st.seen[k] = true; this.clause(k); }, { cost: 'topic', hot: true }));
                o.push({ label: this.X('accept_clause'), fn: () => { st.state[k] = 'yes'; back(this.X('accepted_clause')); this.ui.update(); } });
                for (const a of this.arms)
                    o.push(this.option(this.X('strike', { arm: this.X('arm_' + a) }), () => {
                        if (Contract.ARMS[k] === a) {
                            st.state[k] = 'no';
                            this.ui.log(this.X('struck', { name }), 'clue');
                            back(this.X('struck_' + a));
                        }
                        else {
                            if (--st.patience <= 0)
                                return this.lose('signed');
                            back(this.X('annoyed', { n: st.patience }));
                        }
                        this.ui.update();
                    }, { cost: 'topic' }));
                o.push({ label: this.X('sure_no'), fn: () => back() });
                this.ui.dialog({ who: 'notarial', text: `${name}. ${fill(text, this.names)}${st.seen[k] ? `\n\n${this.X('in_small')} ${fill(small, this.names)}` : ''}`, options: o });
            }
            sign() {
                const st = this.story, bad = st.clauses.filter(k => Contract.BAD.includes(k) && st.state[k] === 'yes');
                if (bad.length > 1)
                    return this.lose('signed');
                Object.assign(this.ent.lu, { here: true }, this.join('estagiario', this.p) && { x: this.guests.estagiario.x, y: this.guests.estagiario.y });
                this.guests.estagiario.here = false;
                st.price = bad[0] ? this.c.price[bad[0]] : this.X('no_price');
                this.win('win');
            }
            /** The contract is read first; then come the arguments, in any order, until those that are needed are known. */
            get hint() {
                if (this.step !== 'deal')
                    return this.step;
                const st = this.story, open = st.clauses.filter(k => !st.state[k]);
                return open.some(k => !st.seen[k]) ? 'read' : open.some(k => Contract.ARMS[k] && !this.knows(Contract.ARMS[k])) ? 'arms' : 'deal';
            }
            luNextText() { return this.X('hint_' + this.hint, this.hintValues); }
            get ends() { return { price: this.story.price || '' }; }
            pages() { return this.step === 'deal' ? [{ title: this.X('d_contract'), lines: this.story.clauses.map(k => [this.c.clauses[k][0], [this.X(this.story.state[k] ? 'd_' + this.story.state[k] : 'd_open'), this.story.seen[k] && fill(this.c.clauses[k][2], this.names)].filter(Boolean).join('. ')]) }] : []; }
            face(win) { return win ? 'lu' : 'notarial'; }
        }
        return { sapos: Toads, amarelo: Yellow, quarta: Fourth, joia: Jewel, favores: Favours, tenda: Tent, mestre: Table, jarras: Jars, firma: Routine, maranhao: Contract,
            namorados: valentine(Night, { Localization, nm, fill, far, E, NPCS, NODES, NODE_IDS }) };
    }
    const api = { load: () => load(root), CASES, COMMON, LAWNS, HATCHES, RACKS, CORNERS, BRUSQUE, kinds };
    if (node)
        module.exports = api;
    else
        root.Campaigns = api;
})(typeof window !== 'undefined' ? window : globalThis);
