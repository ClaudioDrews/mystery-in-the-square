/* The strange nights: a cult that calls something up out of the water, and a saucer on the lawn. In all
 * but the last one of the five regulars is not what they seem. Every story is another puzzle with a single
 * answer: compare dreams, match three signs, put pages in order, spot who is not from here, and find
 * out that it is none of them. Texts are in the "strange" part of the locales. The page and Godot learn from "omen" how it looks. */
(function(root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports;
    const Localization = node ? require('./localization.js') : root.Localization;
    const E = node ? require('./engine.js') : root.Engine;
    const { nights: NIGHTS, greet: GREET } = Localization.strange;
    // Where the saucer lies: the lawn by the bust of Dr. Urbano, seen from the path next to it.
    const DISC = { x: 23, y: 17 };
    // Where the black cat may be sitting: open ground, with nothing in front. Their names are in "cat_spots".
    const SPOTS = [{ x: 7, y: 4 }, { x: 31, y: 5 }, { x: 13, y: 15 }, { x: 28, y: 13 }, { x: 1, y: 21 }, { x: 16, y: 6 }];
    // On the last night he sits between the saucer and the fountain, where everybody passes, and nothing says a word of it; and where the men in black stand when they cover it.
    const HOME = [{ x: 18, y: 15 }, { x: 18, y: 16 }, { x: 18, y: 14 }, { x: 19, y: 16 }];
    // When it is all over he comes closer, into the picture.
    const FAREWELL = [{ x: 22, y: 16 }, { x: 23, y: 16 }, { x: 21, y: 16 }, { x: 21, y: 15 }, { x: 20, y: 15 }];
    const GUARD = [{ x: 24, y: 17 }, { x: 25, y: 17 }, { x: 25, y: 18 }, { x: 24, y: 18 }, { x: 23, y: 16 }];
    // How the saucer looks when each of its nights is over: it leaves only on the third.
    const ENDS = { balao: ['hop', 'tarp'], homens: ['call', 'tarp'], sinais: ['leave', 'without'] };
    // The basin of the Fountain of the Nereids.
    const BASIN = { x0: 15, y0: 12, x1: 18, y1: 14 };
    // Which piece of the second night is round.
    const BALL = 2;
    // The last night: which of the five each page of the diary could be about. All of them fit the cat.
    const FITS = [['bento', 'leitor'], ['guri'], ['fiscal', 'leitor'], ['tereza', 'guri'], ['bento'], ['fiscal', 'tereza']];
    /** Three pages that no one of the five fits, though at least four fit one of them and somebody fits two. */
    const TRIPLES = FITS.flatMap((_, a) => FITS.flatMap((_, b) => FITS.map((_, c) => [a, b, c]))).filter(([a, b, c]) => a < b && b < c).filter(three => {
        const all = three.flatMap(i => FITS[i]), who = [...new Set(all)], most = Math.max(...who.map(x => all.filter(y => y === x).length));
        return who.length >= 4 && most === 2;
    });

    /** Every order of a list. */
    const orders = list => list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map(rest => [x, ...rest]));
    const RULES = {
        before: (at, a, b) => at(a) < at(b), next: (at, a, b) => at(b) === at(a) + 1,
        first: (at, a) => at(a) === 0, last: (at, a) => at(a) === 3, notfirst: (at, a) => at(a) !== 0, notlast: (at, a) => at(a) !== 3
    };
    const holds = (order, { rule, a, b }) => RULES[rule](x => order.indexOf(x), a, b);
    /** The orders in which exactly one of these statements is false, each with who made it. */
    function readings(said) {
        return orders([0, 1, 2, 3]).map(order => ({ order, liars: Object.keys(said).filter(x => !holds(order, said[x])) })).filter(r => r.liars.length === 1).map(r => ({ order: r.order, liar: r.liars[0] }));
    }
    /** Five statements about the order of four pages, one of them false, that leave one order and one liar. */
    function riddle(dice, cast, liar) {
        const all = Object.keys(RULES).flatMap(rule => [0, 1, 2, 3].flatMap(a => rule === 'before' || rule === 'next' ? [0, 1, 2, 3].filter(b => b !== a).map(b => ({ rule, a, b })) : [{ rule, a }]));
        for (;;) {
            const order = dice.shuffle([0, 1, 2, 3]), yes = dice.shuffle(all.filter(s => holds(order, s))), no = dice.shuffle(all.filter(s => !holds(order, s)));
            const said = Object.fromEntries(cast.map(x => [x, x === liar ? no.pop() : yes.pop()])), found = readings(said);
            // Nobody gives the whole answer away: the ends of the order are named at most twice.
            if (found.length === 1 && Object.values(said).filter(s => s.rule === 'first' || s.rule === 'last').length < 3)
                return { order, said };
        }
    }
    /** The classes, one for each story, on top of what all tales share. */
    function kinds(Tale, { nm, T, fill, far, topicOf, NPCS, NODES, NODE_IDS, S }) {
        const PLACES = NODE_IDS.filter(n => n !== 'teatro');
        // How much longer than usual the lamps last.
        const LAMPS = { dream: 1.1, signs: 1.3, rite: 1, local: 1.3, missing: 1.3 };
        const EMI_COMES = 3, EMI_CALMS = 12;
        const MEN = ['preto', 'preto2'], MEN_COME = [8, 15, 22], MEN_TAKE = 11, TIDE = 7;

        class Night extends Tale {
            constructor(ui, id) { super(ui); if (id) this.tale = id; }
            get c() { return NIGHTS[this.tale]; }
            get cult() { return this.c.kind === 'cult'; }
            P(key, values) { return fill(T('strange.' + key), { me: nm('me'), lu: nm('lu'), title: this.c.title, ...values }); }
            /** A text that differs between the cult and the saucer. */
            K(key, values) { return this.P(`${key}_${this.c.kind}`, values); }
            /** And one that belongs to this night alone, if it has one. */
            own(key, values) { return Localization.told(`strange.${key}_${this.tale}`) ? this.P(`${key}_${this.tale}`, values) : this.K(key, values); }
            text(key) { return key === 'context' ? this.c.blurb : key === 'title' ? this.c.title : key === 'open' ? fill(this.c.lead, { me: nm('me'), lu: nm('lu') }) : key === 'open_hint' ? this.c.hint : this.P(key); }
            get landmark() { return this.cult ? { x: 17, y: 11, name: NODES.monu.name } : { ...DISC, name: this.P('disc_name') }; }
            get progress() {
                const { play } = this.c, all = this.hunted.length;
                if (this.c.men && this.complete)
                    return { label: this.P('hud_local'), text: `${NPCS.filter(x => !this.left(x).length).length}/5` };
                if (this.story.step === 'cat')
                    return { label: this.P('hud_cat'), text: `${+!!this.story.churu}/2` };
                if (this.story.step === 'look' && !this.questions(NPCS[0]).length)
                    return { label: this.P(this.c.men ? 'hud_pieces' : 'hud_' + play), text: `0/${all || 5}` };
                const text = play === 'dream' || play === 'local' ? `${NPCS.filter(x => !this.left(x).length).length}/5` : `${this.have.length}/${all}`;
                return { label: this.P(this.c.men ? 'hud_pieces' : 'hud_' + play), text };
            }
            start(seed) {
                const c = this.c, scenario = { id: this.tale, title: c.title, victim: '', context: c.blurb, sound: '', objects: [''], secrets: ['', '', '', '', ''], lu: [], motive: '' };
                const w = Object.assign(E.generate(seed >>> 0, { scenario }), { mode: 'mvp', start: 1 });
                w.blackout = Object.fromEntries(Object.entries(w.blackout).map(([q, at]) => [q, Math.round(at * LAMPS[c.play])]));
                this.initWorld(w, 'mvp');
                this.found = { obj: true, peg: true, frg: true, odr: true };
                const dice = this.dice = E.RNG((w.seed ^ 0x1947) >>> 0), [drawn, ...others] = dice.shuffle(NPCS), culprit = c.play === 'missing' ? 'gato' : drawn;
                this.story = { id: this.tale, step: this.cult ? 'gather' : 'look', notes: [], told: {}, witnessAware: {}, tries: 0, culprit, answers: {}, cleared: [], ...this.plot(dice, culprit, others) };
                const occ = this.occupied(), places = dice.shuffle(PLACES), witness = dice.shuffle(NPCS), clues = this.clues, dig = dice.int(0, clues.length - 1);
                occ.add(this.k(this.p));
                for (let y = DISC.y - 1; y <= DISC.y + 1; y++)
                    for (let x = DISC.x - 1; x <= DISC.x + 1; x++)
                        occ.add(x + ',' + y);
                this.items = clues.map((clue, i) => ({ id: 'clue' + i, clue: i, quest: true, kind: clue.kind === 'odd' ? 'quest' : clue.kind, how: i === dig && !clue.tide ? 'dig' : 'ground', found: false, node: places[i], witness: witness[i], ...this.cellIn(places[i], occ) }));
                // What the water brings is not there yet.
                clues.forEach((clue, i) => { if (clue.tide) { const { x, y } = this.items[i]; Object.assign(this.items[i], { x: null, y: null, lands: { x, y } }); } });
                if (c.men)
                    // The round one is with the cat, and nobody but he gives it back.
                    Object.assign(this.items[BALL], { x: null, y: null, how: 'cat' });
                if (c.play === 'missing')
                    this.guests = { gato: { ...this.freeOf(HOME, occ), here: true, fed: true } };
                if (c.sheet || c.men) {
                    // Far enough from where he starts not to be the first thing he sees; two of the five have seen him.
                    const spot = dice.pick(SPOTS.map((at, i) => i).filter(i => !occ.has(this.k(SPOTS[i])) && far(SPOTS[i], this.p) > 5));
                    this.guests = { gato: { ...SPOTS[spot], here: true } };
                    occ.add(this.k(SPOTS[spot]));
                    Object.assign(this.story, { spot, sighted: dice.shuffle(NPCS).slice(0, 2), catAsked: [] });
                }
                if (c.emi) {
                    // He comes a little later; what he knows is true: one who has nothing to do with it.
                    this.guests = { emi: { x: 0, y: 0, here: false } };
                    this.story.friend = others[0];
                }
                if (c.men) {
                    this.items.push({ id: 'news', kind: 'paper', quest: true, how: 'ground', found: false, node: places.at(-1), ...this.cellIn(places.at(-1), occ) });
                    MEN.forEach((x, i) => { this.guests[x] = { ...this.placeIn(i ? 'farm' : 'monu', occ), here: true }; });
                }
                return w;
            }
            /** What this night decides by lot. */
            plot(dice, culprit, others) {
                const { play } = this.c;
                if (play === 'dream') {
                    // In each detail one person differs: twice the one who did not dream, once two of the others.
                    const d = dice.shuffle([0, 1, 2, 3]);
                    return { odd: { [culprit]: [d[0], d[1]], [others[0]]: [d[2]], [others[1]]: [d[3]] } };
                }
                if (play === 'signs') {
                    // Whoever it is fits all three; each of the others fails exactly one.
                    if (!this.c.men) {
                        const fails = dice.shuffle([0, 1, 2]);
                        return { odd: Object.fromEntries(others.map((x, i) => [x, [fails[i] ?? dice.int(0, 2)]])), forgot: {}, visits: 0, visited: dice.shuffle(NPCS) };
                    }
                    // All three know the pilot. One of them stirs for each of two others, by chance, and none for the rest.
                    const chance = dice.shuffle([0, 1, 2]);
                    return { odd: Object.fromEntries(others.map((x, i) => [x, [0, 1, 2].filter(n => i > 1 || n !== chance[i])])), forgot: {}, visits: 0, visited: dice.shuffle(NPCS) };
                }
                if (play === 'local') {
                    // Whoever learnt it all from the guide gives themselves away in two of the four things, and nobody else in any.
                    return { odd: { [culprit]: dice.shuffle([0, 1, 2, 3]).slice(0, 2) } };
                }
                if (play === 'rite')
                    return riddle(dice, NPCS, culprit);
                // Whose life the cat goes on being part of is only a matter of taste.
                return { pages: dice.shuffle(dice.pick(TRIPLES)), host: others[0] };
            }
            get clues() {
                const { play, clues } = this.c;
                if (play === 'missing')
                    return this.story.pages.map(i => clues[i]);
                return (clues || []).map((clue, i) => ({ ...clue, tide: this.tale === 'mare' && i > 0 }));
            }
            get hunted() { return this.items.filter(i => i.clue != null); }
            get have() { return this.hunted.filter(i => i.found); }
            get news() { return this.items.some(i => i.id === 'news' && i.found); }
            // --- the sky of these nights
            drawSky() {
                this.soaked = false;
                this.setSky(this.cult ? 'fog' : 'clear');
                this.forecast = [];
            }
            /** Nothing else is dropped where the water will leave something. */
            scatter(...args) {
                const wet = this.items.filter(i => i.lands);
                wet.forEach(i => Object.assign(i, i.lands));
                super.scatter(...args);
                wet.forEach(i => Object.assign(i, { x: null, y: null }));
            }
            /** What the page and the square show of it. */
            get omen() {
                const { kind } = this.c;
                return { kind, deep: 4 - this.litCount(), end: this.last || '' };
            }
            // --- what can be asked of each of the five
            questions(x) {
                const { play, details, topics, ask } = this.c, found = i => this.items.some(o => o.clue === i && o.found);
                if (this.story.step === 'look' || this.story.step === 'cat')
                    return [];
                if (play === 'dream')
                    return details.map((d, i) => ({ i, ask: d.ask })).filter(({ i }) => i < 2 || this.c.clues.some((clue, n) => clue.opens === i && found(n)));
                if (play === 'signs' || play === 'missing')
                    return this.clues.map((clue, i) => ({ i, ask: clue.ask })).filter(({ i }) => found(i));
                if (play === 'local')
                    return topics.map((t, i) => ({ i, ask: t.ask }));
                if (play === 'rite')
                    return this.have.length ? [{ i: 0, ask }] : [];
                return [{ i: 0, ask }];
            }
            answer(x, i) {
                const { play, a, details, pages, say } = this.c, odd = !!this.story.odd?.[x]?.includes(i);
                if (play === 'dream')
                    return this.capital(fill(a[x][i], { v: details[i][odd ? 'odd' : 'common'] }));
                if (play === 'rite') {
                    const { rule, a: p, b } = this.story.said[x];
                    return this.capital(fill(a[x], { s: fill(say[rule], { a: pages[p], b: pages[b] }) }));
                }
                return play === 'missing' ? a[x][this.story.pages[i]] : a[x][i][+odd];
            }
            /** A word put into a sentence may come to stand at the start of one. */
            capital(text) { return text.replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_, before, l) => before + l.toUpperCase()); }
            left(x) { return this.questions(x).filter(({ i }) => !this.story.answers[x]?.includes(i)); }
            /** Who still has something to answer. */
            get silent() { return NPCS.filter(x => !this.story.cleared.includes(x) && this.left(x).length); }
            get complete() { return !this.hunted.some(i => !i.found); }
            get goal() {
                const { step, churu } = this.story;
                if (step === 'cat')
                    return this.P(churu ? 'goal_churu' : 'goal_cat');
                if (step === 'gather' && this.c.men && (!this.complete || this.silent.length))
                    return this.nextPiece();
                // Everything has been found and asked: what is left is to compare.
                if (step === 'gather' && this.c.play !== 'rite' && this.complete && !this.silent.length)
                    return this.P(this.c.men ? 'done_pieces' : 'done_' + this.c.play + (this.c.play === 'missing' && this.story.tries ? '_again' : ''));
                return this.P('goal_' + (step === 'look' ? 'look' : step === 'name' ? 'name' : this.c.play));
            }
            /** The second night, one thing after another: the pieces, wherever they are, and then the five. */
            nextPiece() {
                const missing = this.hunted.filter(i => !i.found), who = this.silent.find(x => this.story.forgot[x]);
                if (missing.some(i => i.how === 'men'))
                    return this.P('goal_men');
                if (missing.some(i => i.x != null))
                    return this.P('goal_pieces');
                if (missing.length)
                    return this.P(this.story.churu ? 'goal_ball_churu' : 'goal_ball');
                return who ? this.P('goal_forgot', { who: nm(who) }) : this.P('goal_ask');
            }
            /** At the top: what to do, and with whom. */
            nextLead() {
                const { step, told, forgot, churu, sighted, catAsked } = this.story, item = this.witnessItem, { men, play } = this.c;
                if (this.courting && (!men || !item && !this.hunted.some(i => i.how === 'men' && !i.found))) {
                    if (!churu)
                        return this.goal + this.bearing(this.ent.lu);
                    if (sighted.some(x => catAsked.includes(x)))
                        return this.P('goal_cat_known', { place: T('strange.cat_spots')[this.story.spot] }) + this.bearing(this.guests.gato);
                    return this.goal;
                }
                if (step !== 'gather' || !men && play !== 'missing')
                    return super.nextLead();
                const at = x => this.bearing(this.at(x)), the = x => Localization.t('game.the_' + x);
                if (this.hunted.some(i => i.how === 'men' && !i.found))
                    return this.goal + at([...MEN].sort((a, b) => far(this.p, this.at(a)) - far(this.p, this.at(b)))[0]);
                if (item && forgot?.[item.witness])
                    return this.P('goal_forgot', { who: nm(item.witness) }) + at(item.witness);
                if (item)
                    return told[item.witness] ? this.itemLead(item) : this.P(men ? 'lead_piece' : 'lead_page', { who: the(item.witness) }) + at(item.witness);
                if (!this.complete)
                    return this.goal;
                const who = men && this.silent.find(x => forgot[x]) || this.silent[0];
                return !who ? this.goal : (men ? this.goal : this.P('lead_five', { who: the(who) })) + at(who);
            }
            /** Whether there is still something to be had from the cat, for a Churu. */
            get courting() { return this.story.step === 'cat' || this.story.step === 'gather' && this.hunted.some(i => i.how === 'cat' && !i.found); }
            // --- things to do here
            get atDisc() { return !this.cult && far(this.p, DISC) <= 1; }
            get atBasin() { const { x, y } = this.p; return this.cult && x >= BASIN.x0 - 1 && x <= BASIN.x1 + 1 && y >= BASIN.y0 - 1 && y <= BASIN.y1 + 1; }
            things() {
                const list = super.things();
                if (this.atDisc)
                    list[this.story.step === 'look' ? 'unshift' : 'push']({ main: this.story.step === 'look', label: this.P('disc'), cost: this.story.step === 'look' ? 'examine' : undefined, fn: () => this.lookAtDisc() });
                if (this.atBasin && this.c.play === 'rite' && this.complete)
                    list.unshift({ main: true, label: this.P(this.story.step === 'name' ? 'rite_name' : 'rite'), fn: () => this.story.step === 'name' ? this.askLiar() : this.recite([]) });
                else if (this.atBasin)
                    list.push({ label: this.P('water'), cost: 'topic', fn: () => this.lookAtWater() });
                return list;
            }
            lookAtDisc() {
                const { disc, sheet, play } = this.c, first = this.story.step === 'look';
                if (first) {
                    this.pay('examine');
                    if (this.over)
                        return;
                    this.story.step = sheet ? 'cat' : 'gather';
                    this.story.since = this.min;
                }
                this.ui.log(disc, first ? 'clue' : 'dim');
                if (first && !sheet)
                    this.ui.log(this.P('thought_' + play), 'hint');
                if (sheet) {
                    if (first)
                        this.ui.log(this.P('cat_book'), 'hint');
                    this.ui.paper(this.booklet);
                }
                this.ui.update();
            }
            // --- the booklet nobody can read, and the one who can
            /** In the writing of the saucer until the cat has been over it. */
            get booklet() { const { title, text } = this.c.sheet, runes = this.story.step === 'cat'; return { title: runes ? this.P('booklet') : title, text, runes }; }
            luExtras() {
                if (!this.courting || this.story.churu)
                    return [];
                return [{ label: this.P('churu_ask'), cost: 'topic', hot: true, fn: () => {
                            this.pay('topic');
                            if (this.over)
                                return;
                            this.story.churu = true;
                            this.ui.log(this.P('churu_got'), 'clue');
                            this.luText = this.P(Localization.lead === 'lu' ? 'churu_yes_lu' : 'churu_yes');
                            this.talkLu();
                            this.ui.update();
                        } }];
            }
            /** Two have seen the cat and say where; the others have only something to say about it. */
            askCat(x) {
                const st = this.story, saw = st.sighted.includes(x), text = this.capital(this.P(`${saw ? 'cat_saw' : 'cat_not'}.${x}`, { place: T('strange.cat_spots')[st.spot] }));
                st.catAsked.push(x);
                if (saw)
                    this.note(x, text);
                return text;
            }
            menuCat(text, q) {
                if (this.c.play === 'missing')
                    return this.menuStray(text, q);
                if (!this.c.sheet)
                    return this.menuBall(text, q);
                const st = this.story, o = [], say = (key, answer, cost, then) => o.push({ label: this.P(key), cost, hot: key === 'cat_give', fn: () => {
                        this.pay(cost);
                        if (this.over)
                            return;
                        then?.();
                        this.menuCat(answer(), this.P(key));
                    } });
                if (st.step === 'cat' && st.churu)
                    say('cat_give', () => this.P('cat_translates'), 'trade', () => {
                        st.step = 'gather';
                        this.guests.gato.fed = true;
                        this.ui.log(this.P('cat_done'), 'clue');
                    });
                else if (st.step === 'cat')
                    say('cat_show', () => this.P('cat_shown'), 'topic');
                else if (this.guests.gato.fed)
                    o.push({ label: this.P('cat_read'), hot: true, fn: () => { this.ui.closeDialog(); this.ui.paper(this.booklet); } });
                say('cat_pet', () => this.next('gato', T('chat.gato')), 'topic');
                o.push(this.leaving());
                this.ui.dialog({ who: 'gato', q, text: text || this.P(st.step === 'look' ? 'cat_before' : st.step === 'cat' ? st.churu ? 'cat_smells' : 'cat_waits' : 'cat_after'), options: o });
                this.ui.update();
            }
            /** On the last night he is only there. Nothing points to him; whoever asks him what the five were asked gets his answer. */
            menuStray(text, q) {
                const st = this.story, asked = st.answers.gato = st.answers.gato || [], o = [];
                const say = (label, answer, then) => o.push({ label, cost: 'topic', fn: () => {
                        this.pay('topic');
                        if (this.over)
                            return;
                        then?.();
                        this.menuStray(answer(), label);
                    } });
                for (const { i, ask } of this.questions('gato'))
                    if (!asked.includes(i))
                        say(ask, () => this.answer('gato', i), () => asked.push(i));
                say(this.P('cat_pet'), () => this.next('gato', T('chat.gato')));
                if (st.step === 'gather' && this.complete)
                    o.push({ label: this.P('accuse'), fn: () => this.confirm('gato') });
                o.push(this.leaving());
                this.ui.dialog({ who: 'gato', q, text: text || this.P('cat_idle'), options: o });
                this.ui.update();
            }
            /** On the second night he keeps the round piece. */
            menuBall(text, q) {
                const st = this.story, ball = this.hunted.find(i => i.how === 'cat'), o = [];
                const say = (key, answer, cost, then) => o.push({ label: this.P(key), cost, hot: key === 'ball_give', fn: () => {
                        this.pay(cost);
                        if (this.over)
                            return;
                        then?.();
                        this.menuBall(answer(), this.P(key));
                    } });
                if (ball && !ball.found && st.step === 'gather') {
                    if (st.churu)
                        say('ball_give', () => this.P('ball_given'), 'trade', () => { this.guests.gato.fed = true; this.take(ball); });
                    else
                        say('ball_ask', () => this.P('ball_asked'), 'topic');
                }
                if (ball?.found)
                    say('pieces_show', () => this.P('pieces_shown'), 'topic');
                say('cat_pet', () => this.next('gato', T('chat.gato')), 'topic');
                o.push(this.leaving());
                this.ui.dialog({ who: 'gato', q, text: text || this.P(ball.found ? 'cat_after' : 'cat_ball'), options: o });
                this.ui.update();
            }
            lookAtWater() {
                this.pay('topic');
                if (this.over)
                    return;
                this.ui.log(this.P('water_' + Math.min(3, 4 - this.litCount())), 'npc');
                this.ui.update();
            }
            clueText(item) {
                return `${this.clues[item.clue].name}. ${this.look(item.clue)}`;
            }
            take(item) {
                if (item.clue == null && item.id !== 'news')
                    return super.take(item);
                item.found = true;
                item.x ??= this.p.x;
                item.y ??= this.p.y;
                if (item.id === 'news') {
                    this.ui.log(`${this.P('news_name')}. ${this.P('news_look')}`, 'clue');
                    this.ui.paper({ title: this.P('news_name'), text: this.P('news_look') }, item);
                    return this.ui.update();
                }
                this.ui.log(this.clueText(item), 'clue');
                if (this.c.men && this.have.length === 1)
                    this.ui.log(this.P('piece_rule'), 'hint');
                if (this.c.play === 'missing' && this.have.length === 1)
                    this.ui.log(this.P('page_rule'), 'hint');
                this.ui.update();
            }
            look(i) { return this.clues[i].look; }
            // --- the night goes on
            afterAdvance() {
                if (this.tale === 'mare')
                    this.rise();
                if (this.c.men)
                    this.menAtWork();
                if (this.c.emi)
                    this.emiComes();
            }
            /** The water leaves the second thing after a while and the third with the first lamps that go out. */
            rise() {
                const due = 1 + (this.min >= TIDE) + (this.litCount() < 4);
                for (const item of this.hunted.slice(1, due))
                    if (item.x == null && !item.found) {
                        Object.assign(item, item.lands);
                        this.ui.log(this.capital(this.P('tide', { place: NODES[item.node].locationPhrase })), 'warn');
                    }
            }
            /** Dr. Emi, who has loved these myths for twenty years, on the nights they are true. */
            emiComes() {
                const { emi } = this.guests || {};
                if (!emi || emi.here || this.min < EMI_COMES)
                    return;
                const occ = this.occupied();
                occ.add(this.k(this.p));
                Object.assign(emi, this.beside({ x: BASIN.x0, y: BASIN.y1 + 1 }, occ), { here: true });
                this.ui.log(this.c.emi.arrives, 'npc');
            }
            emiText(text) {
                const who = Localization.t('game.the_' + this.story.friend);
                return text.replace(/(^|[.!?]\s|“)?\{who\}/g, (_, start) => start == null ? who : start + who[0].toUpperCase() + who.slice(1));
            }
            menuEmi(text, q) {
                const { emi } = this.c, st = this.story, asked = st.emi = st.emi || [], o = [];
                const say = (key, ask, answer, more) => asked.includes(key) || o.push({ label: ask, cost: 'topic', fn: () => {
                        this.pay('topic');
                        if (this.over)
                            return;
                        asked.push(key);
                        this.menuEmi(answer(), ask);
                    }, ...more });
                emi.asks.forEach(([ask, answer], i) => say(i, ask, () => {
                    const said = this.emiText(answer);
                    if (i === emi.fact)
                        this.note('emi', said);
                    return said;
                }, { hot: i === emi.fact }));
                say('calm', emi.calm[0], () => {
                    const san = Math.min(EMI_CALMS, 100 - Math.ceil(this.san));
                    this.san += san;
                    return `${emi.calm[1]} (+${san} ${Localization.t('game.unit_sanity')})`;
                }, { hot: this.san < 60 });
                if (this.litCount() < 3)
                    say('dark', emi.dark[0], () => this.emiText(emi.dark[1]));
                o.push(this.leaving());
                this.ui.dialog({ who: 'emi', q, text: text || this.emiText(this.c.emi.call), options: o });
                this.ui.update();
            }
            /** Over his head only the beginning of it. */
            callOf(x) { return x === 'emi' ? this.emiText(this.c.emi.call).match(/^.*?[.!?](?=\s|$)/)[0] : super.callOf(x); }
            roleOf(x) { return x === 'emi' ? Localization.campaign.common.role.emi : super.roleOf(x); }
            /** The men in black make one regular after another forget, and take what is left lying about. */
            menAtWork() {
                const st = this.story;
                if (st.step !== 'gather')
                    return;
                const since = this.min - (st.since ?? 0), holding = this.hunted.some(i => i.how === 'men' && !i.found);
                // They wait until nobody is with him; and with a piece in the briefcase they stay where they are, to be found.
                if (!holding && st.visits < MEN_COME.length && since >= MEN_COME[st.visits] && far(this.p, this.ent[st.visited[st.visits]]) > 1) {
                    const x = st.visited[st.visits++], occ = this.occupied();
                    st.forgot[x] = true;
                    occ.add(this.k(this.p));
                    for (const man of MEN)
                        Object.assign(this.guests[man], this.beside(this.ent[x], occ));
                    this.ui.log(this.P('men_in', { who: nm(x) }), 'warn');
                }
                if (!st.took && since >= MEN_TAKE) {
                    const item = this.hunted.find(i => !i.found && i.x != null);
                    st.took = true;
                    if (item) {
                        Object.assign(item, { x: null, y: null, how: 'men' });
                        this.ui.log(this.P('men_took', { name: this.clues[item.clue].name }), 'warn');
                    }
                }
            }
            /** The first of these cells where nobody stands. */
            freeOf(cells, occ) {
                const at = cells.find(c => E.walkable(c.x, c.y) && !occ.has(this.k(c)));
                if (!at)
                    return this.beside(cells[0], occ);
                occ.add(this.k(at));
                return { ...at };
            }
            /** The closest free cell to somebody. */
            beside(at, occ) {
                for (let r = 1; r < 9; r++)
                    for (let y = at.y - r; y <= at.y + r; y++)
                        for (let x = at.x - r; x <= at.x + r; x++)
                            if (E.walkable(x, y) && !occ.has(x + ',' + y)) {
                                occ.add(x + ',' + y);
                                return { x, y };
                            }
                return { x: at.x, y: at.y };
            }
            blackout(q) {
                super.blackout(q);
                const deep = 4 - this.litCount();
                if (this.cult && this.socialWorld && !this.over && deep < 4)
                    this.ui.log(this.P('omen_' + deep), 'warn');
            }
            move(dx, dy) {
                super.move(dx, dy);
                const q = this.quadAt(this.p), been = this.story.been = this.story.been || {};
                if (this.cult && !this.over && this.isDark(q) && !been[q]) {
                    been[q] = true;
                    this.ui.log(this.P('dark_step') + this.haunt(2), 'warn');
                    this.ui.update();
                }
            }
            get darkling() { return undefined; }
            // --- the men in black, up close
            menuGuest(x, text, q) {
                if (x === 'emi')
                    return this.menuEmi(text, q);
                if (x === 'gato')
                    return this.menuCat(text, q);
                const item = this.hunted.find(i => i.how === 'men' && !i.found), o = [];
                const give = (key, answer, pay) => ({ label: this.P(key), cost: 'trade', hot: true, fn: () => {
                        this.pay('trade');
                        if (this.over)
                            return;
                        pay();
                        this.take(item);
                        this.menuGuest(x, this.P(answer), this.P(key));
                    } });
                if (item) {
                    o.push(give('men_sign', 'men_signed', () => this.haunt(8)));
                    if (this.monster)
                        o.push(give('men_can', 'men_canned', () => { this.monster--; }));
                }
                o.push({ label: this.P('men_talk'), cost: 'topic', fn: () => {
                        this.pay('topic');
                        if (!this.over)
                            this.menuGuest(x, this.next(x, T('chat.' + x)), this.P('men_talk'));
                    } }, this.leaving());
                this.ui.dialog({ who: x, q, text: text || T('call.' + x), options: o });
            }
            // --- the five
            greeting(x) {
                const lines = GREET[this.c.kind][x];
                return lines && !this.story.told['hi ' + x] ? (this.story.told['hi ' + x] = true, lines[(this.w.seed + NPCS.indexOf(x)) % lines.length]) : super.greeting(x);
            }
            talk(x) { this.menuNPC(x, null); }
            menuNPC(x, text, q) {
                if (this.over)
                    return;
                const st = this.story, blank = st.forgot?.[x], o = [], asked = st.answers[x] = st.answers[x] || [];
                if (blank) {
                    const back = (key, cost) => ({ label: this.P(key), cost, hot: true, fn: () => {
                            this.pay(cost);
                            if (this.over)
                                return;
                            st.forgot[x] = false;
                            this.menuNPC(x, this.P('recall', { who: nm(x) }), this.P(key));
                        } });
                    if (this.news)
                        o.push(back('show_news', 'topic'));
                    o.push(back('insist', 'insist'));
                }
                else
                    for (const { i, ask } of this.questions(x)) {
                        if (asked.includes(i))
                            continue;
                        o.push({ label: ask, cost: 'topic', hot: true, fn: () => {
                                if (!asked.includes(i))
                                    this.pay('topic');
                                if (this.over)
                                    return;
                                if (!asked.includes(i))
                                    asked.push(i);
                                this.menuNPC(x, this.answer(x, i), ask);
                            } });
                    }
                const seenItem = !blank && this.hunted.find(i => i.witness === x && i.x != null && !i.found);
                const saw = blank ? [] : this.followWitness(x);
                if (seenItem && (!st.told[x] || (st.witnessAware || {})[x] !== seenItem.id))
                    saw.push({ label: this.witnessAsk(x), cost: 'topic', hot: !!this.c.men || this.c.play === 'missing', fn: () => {
                            if (!st.told[x] || (seenItem && (st.witnessAware || {})[x] !== seenItem.id))
                                this.pay('topic');
                            if (!this.over)
                                this.menuNPC(x, this.witnessed(x), this.witnessAsk(x));
                        } });
                const askCat = this.courting && !blank && !st.catAsked.includes(x) && { label: this.P('cat_ask'), cost: 'topic', hot: !this.witnessItem, fn: () => {
                            this.pay('topic');
                            if (!this.over)
                                this.menuNPC(x, this.askCat(x), this.P('cat_ask'));
                        } };
                // Where the line at the top sends one to a witness, what he saw comes before everything else.
                if (this.c.men || this.c.play === 'missing')
                    o.unshift(...saw);
                else
                    o.push(...saw);
                if (askCat)
                    o.push(askCat);
                o.push({ label: Localization.t('game.free_conversation_1377'), cost: 'free', fn: () => this.ui.freeAsk(x) });
                if (this.c.play !== 'rite' && asked.length && !blank && !st.cleared.includes(x))
                    o.push({ label: this.P('accuse'), fn: () => this.confirm(x) });
                o.push(this.leaving());
                this.ui.dialog({ who: x, q, text: text || (blank ? this.P('forgot') : this.opening(x)), options: o });
            }
            /** What to ask somebody who may have seen a piece: by its name where the night has one. */
            witnessAsk(x) { return this.c.men ? this.P('ask_piece') : this.c.play === 'missing' ? this.P('ask_page') : Localization.t('field.witness_' + x); }
            witnessed(x) {
                const item = this.hunted.find(i => i.witness === x && i.x != null);
                this.story.told[x] = true;
                (this.story.witnessAware = this.story.witnessAware || {})[x] = item && !item.found ? item.id : null;
                if (!item || item.found)
                    return this.P(item ? 'saw_found' : 'saw_none');
                const saw = this.P('saw.' + x, { place: NODES[item.node].locationPhrase });
                this.note(x, saw);
                return saw;
            }
            reply(x, q) {
                if (x === 'lu')
                    return this.luNextText();
                const topic = topicOf(x, q, '');
                return this.smallTalk(x, topic === 'victim' || !topic ? 'unknown' : topic);
            }
            // --- saying who it is
            confirm(x) {
                this.ui.dialog({ who: x, text: this.P('sure', { who: nm(x) }), options: [
                        { label: this.P('sure_yes'), hot: true, fn: () => this.nameOne(x) },
                        { label: this.P('sure_no'), fn: () => this.c.play === 'rite' ? this.askLiar() : x === 'gato' ? this.menuStray() : this.menuNPC(x, null) }
                    ] });
            }
            nameOne(x) {
                const st = this.story;
                if (this.over || st.cleared.includes(x))
                    return;
                if (x === st.culprit) {
                    st.step = 'done';
                    return this.win('named');
                }
                st.tries++;
                st.cleared.push(x);
                st.last = x;
                if (st.tries > 1)
                    return this.lose('wrong');
                this.san = Math.max(1, this.san - 25);
                const text = this.own('wrong', { who: nm(x) }), lit = E.QUADS.filter(q => !this.isDark(q)), q = lit.find(q => q !== this.quadAt(this.p));
                this.ui.log(text, 'warn');
                this.ui.dialog({ who: x, text, options: [this.leaving()] });
                if (q && lit.length > 1)
                    this.blackout(q);
                this.ui.update();
            }
            // --- the rite: four pages, one after another
            recite(done) {
                if (this.over || !this.atBasin)
                    return this.ui.closeDialog();
                const { pages } = this.c, left = [0, 1, 2, 3].filter(i => !done.includes(i));
                if (!left.length)
                    return this.recited(done);
                this.ui.dialog({ who: 'me', text: this.P('rite_pick', { done: done.length ? this.capital(done.map(i => pages[i]).join(', ')) + '.' : this.P('rite_start'), n: done.length + 1 }), options: [
                        ...left.map(i => ({ label: this.capital(pages[i]), fn: () => this.recite([...done, i]) })), this.leaving()
                    ] });
            }
            recited(done) {
                this.pay('examine');
                if (this.over)
                    return;
                if (done.some((p, i) => p !== this.story.order[i])) {
                    const text = this.P('rite_wrong');
                    this.san = Math.max(1, this.san - 15);
                    this.ui.log(text, 'warn');
                    this.ui.dialog({ who: 'me', text, options: [this.leaving()] });
                    return this.ui.update();
                }
                this.story.step = 'name';
                this.ui.log(this.P('rite_right'), 'clue');
                this.askLiar();
                this.ui.update();
            }
            askLiar() {
                this.ui.dialog({ who: 'me', text: this.P('rite_right'), options: [...NPCS.filter(x => !this.story.cleared.includes(x)).map(x => ({ label: nm(x), fn: () => this.confirm(x) })), this.leaving()] });
            }
            // --- the companion, who knows where the search stands
            luGreeting() { return this.lu.trust < 45 ? super.luGreeting() : this.luNextText(); }
            luNextText() {
                const { step } = this.story, [who] = this.silent, missing = this.hunted.filter(i => !i.found);
                const key = step === 'look' ? 'lu_look' : step === 'cat' ? this.story.churu ? 'lu_churu' : 'lu_cat' : step === 'name' ? 'lu_name' : missing.some(i => i.how === 'men') ? 'lu_men' : missing.some(i => i.x != null) ? 'lu_find' : missing.some(i => i.how === 'cat') ? this.story.churu ? 'lu_churu' : 'lu_ball' : who ? 'lu_ask' : missing.length ? 'lu_tide' : this.c.play === 'rite' ? 'lu_rite' : 'lu_say';
                if (key === 'lu_say' && this.c.play === 'missing')
                    return this.P(this.story.tries ? 'lu_say_again' : 'lu_say_missing');
                return (key === 'lu_find' && this.witnessHint()) || this.P(key, { who: who && nm(who) });
            }
            benchSays() { return [this.luNextText().replace(/^"|"$/g, '')]; }
            diary() {
                const { step } = this.story;
                const list = [{ title: this.P('d_clues'), lines: this.have.map(({ clue: i }) => [this.clues[i].name, this.look(i)]) }];
                if (this.c.sheet)
                    list.splice(0, 1, ...(step === 'look' ? [] : [{ title: this.booklet.title, lines: step === 'cat' && this.story.churu ? [[this.P('churu'), this.P('churu_look')]] : [], sheet: this.booklet }]));
                if (this.news)
                    list[0].lines.push([this.P('news_name'), this.P('news_look')]);
                const asks = new Map(NPCS.flatMap(x => this.questions(x)).map(({ i, ask }) => [i, ask]));
                list.push({ title: this.P('d_said'), lines: [...asks].flatMap(([i, ask]) => [...NPCS, 'gato'].filter(x => this.story.answers[x]?.includes(i)).map((x, n) => [nm(x), this.answer(x, i), n ? '' : ask])) });
                list.push({ title: S('d_notes'), lines: this.story.notes.map(n => [nm(n.x), n.text]) });
                return list;
            }
            finish(win, why) {
                // How the square looks behind the last page.
                if (!this.over)
                    this.last = ENDS[this.tale] ? ENDS[this.tale][+!win] : win ? 'calm' : why === 'blackout' || why === 'wrong' ? 'rise' : '';
                if (ENDS[this.tale])
                    this.gatherRound(win);
                super.finish(win, why);
            }
            /** Who stands by the saucer when the view goes there: the cat on every night, and the men with their tarpaulin. */
            gatherRound(win) {
                const occ = this.occupied(), come = (x, at) => { this.guests[x] = { ...this.guests[x], ...this.freeOf(at, occ), here: true }; };
                occ.add(this.k(this.p));
                // Whoever loses the last night is not told who it was.
                if (win || this.c.play !== 'missing')
                    come('gato', FAREWELL);
                if (!win && this.last === 'tarp')
                    MEN.forEach(x => come(x, GUARD));
            }
            ending(win, why) {
                const { culprit, last, host } = this.story, { reveal, end, coda } = this.c, who = nm(culprit), names = { who, lu: nm('lu'), me: nm('me') };
                return { face: !win ? 'lu' : culprit, vision: this.last, title: win ? this.P('end_title', { who }) : this.own('lost_title'),
                    text: win ? [host ? fill(reveal[culprit], names) : `${who}: ${reveal[culprit]}`, fill(end, names), fill(typeof coda === 'string' ? coda : coda[host || culprit], names)] : [this.own('lost_' + why, { who: last && Localization.t('game.the_' + last) })] };
            }
        }
        return Object.fromEntries(Object.keys(NIGHTS).map(id => [id, Night]));
    }
    const api = { load: () => load(root), NIGHTS, DISC, SPOTS, kinds, readings, FITS, TRIPLES };
    if (node)
        module.exports = api;
    else
        root.Strange = api;
})(typeof window !== 'undefined' ? window : globalThis);
