/* The night of the shared dream: everybody is said to have had the same dream, and one of the five did not. Nobody is
 * accused. The five are asked, a statuette and four pages are found, the last page tells of an Ankh buried by the fire, and whoever is shown the statuette runs off and
 * comes back in a hood, to dance around a green fire. A class on top of the strange nights (strange.js); its texts
 * are in "strange.nights.sonho" of the locales, and the square draws the fire (square/fire.gd). */
(function(root) {
    'use strict';
    // The lawn beside the path, in the sector of the statue of Simões Lopes Neto, and that sector.
    const FIRE = { x: 11, y: 19 }, GROVE = 'Q2';
    // What it all costs, in sanity: finding the statuette, each page, each one who runs, and the dance, for each dancer, by the
    // second while he only looks and by the minute while he does something else.
    const COST = { statue: 8, page: 4, flight: 9, second: .3, minute: 1.2 };
    const RETURN = 5; // minutes until whoever ran is back among the dancers
    const TIRED = 12; // energy at which the page warns that the night ends with it
    const CHORUS = 3; // how many dance once the last page is found, and in the last picture, at the least
    const REACH = 6; // steps from which the dog smells the Ankh, and no farther
    const ROUND = 4; // steps from which the fire can be examined
    const PAGES = 4;

    /** The class of this night. */
    function dream(Night, { Localization, nm, fill, far, E, NPCS, NODES, NODE_IDS, GHOSTS, S }) {
        const PLACES = NODE_IDS.filter(n => n !== 'teatro');
        return class Dream extends Night {
            get X() { return this.c.texts; }
            /** A text of the night. What the companion says has a second version ("_claudio") for when that is Cláudio. */
            W(key, values) { return fill(Localization.lead === 'lu' && this.X[key + '_claudio'] || this.X[key], { me: nm('me'), lu: nm('lu'), ...values }); }
            start(seed) {
                const c = this.c, scenario = { id: this.tale, title: c.title, victim: '', context: c.blurb, sound: '', objects: [''], secrets: ['', '', '', '', ''], lu: [], motive: '' };
                const w = Object.assign(E.generate(seed >>> 0, { scenario }), { mode: 'mvp', start: 1 });
                // The lamps go out by the clock, but those of the grove are always the first, in time for the fire to be seen.
                const first = Object.keys(w.blackout).sort((a, b) => w.blackout[a] - w.blackout[b])[0];
                [w.blackout[first], w.blackout[GROVE]] = [w.blackout[GROVE], w.blackout[first]];
                for (const q in w.blackout)
                    w.blackout[q] = Math.round(w.blackout[q] * (q === GROVE ? .8 : 1.3));
                this.initWorld(w, 'mvp');
                this.found = { obj: true, peg: true, frg: true, odr: true };
                const dice = this.dice = E.RNG((w.seed ^ 0x1947) >>> 0);
                // Whoever is asked first has dreamt. The other is the first of this list who was not.
                this.story = { id: this.tale, step: 'gather', notes: [], told: {}, tries: 0, answers: {}, cleared: [], awake: dice.shuffle(NPCS), first: null, ran: {}, lit: false, clock: 0 };
                // Side by side on the path of the Theatro.
                this.p = { x: 16, y: 4 };
                this.dog = { x: 15, y: 4 };
                const occ = this.occupied();
                occ.add(this.k(this.p));
                occ.delete(this.k(this.ent.lu));
                this.ent.lu = this.beside(this.p, occ);
                this.npcNode.lu = E.nodeAt(this.ent.lu.x, this.ent.lu.y) || this.npcNode.lu;
                // Nothing lies under the dancers.
                for (let y = FIRE.y - 1; y <= FIRE.y + 1; y++)
                    for (let x = FIRE.x - 1; x <= FIRE.x + 1; x++)
                        occ.add(x + ',' + y);
                const path = dice.shuffle([6, 7, 8].flatMap(y => [16, 17].map(x => ({ x, y }))).filter(at => E.walkable(at.x, at.y) && !occ.has(this.k(at))))[0];
                occ.add(this.k(path));
                const places = dice.shuffle(PLACES);
                this.items = [{ id: 'statue', clue: 0, quest: true, kind: 'quest', how: 'ground', found: false, node: E.nodeAt(path.x, path.y), ...path },
                    ...Array.from({ length: PAGES }, (_, i) => ({ id: 'page' + i, clue: i + 1, quest: true, kind: 'quest', how: 'ground', found: false, node: places[i], ...this.cellIn(places[i], occ) }))];
                // Dr. Emi comes a little later.
                this.guests = { emi: { x: 0, y: 0, here: false } };
                return w;
            }
            /** Before the first step the two of them talk it over. */
            luArrive() {
                this.lu.rest = 2;
                this.scene('open');
            }
            /** A conversation of the two, line by line: "C" and "L" are Cláudio and Lu, "M" whoever is played and "O" the other. */
            scene(id, values) {
                const swapped = Localization.lead === 'lu', names = { C: nm(swapped ? 'lu' : 'me'), L: nm(swapped ? 'me' : 'lu'), M: nm('me'), O: nm('lu') };
                this.sceneLines((swapped && this.c.scenes[id + '_lu'] || this.c.scenes[id]).map(([token, line]) => (token ? names[token] + ': ' : '') + fill(line, { me: nm('me'), lu: nm('lu'), ...values })));
            }
            /** What the companion will have to say about the last thing that happened, once spoken to. Between the first
             *  conversation and the last one nobody interrupts the player. */
            remark(key) { this.story.news = key; }
            talkLu() {
                const { news } = this.story;
                if (news && !this.luText && this.lu.trust >= 45) {
                    this.luText = this.W(news, this.sleeper && this.asleep);
                    this.story.news = null;
                }
                super.talkLu();
            }
            /** What each of them says, by the name in the square: of the fire and of the dance too, once there are any. */
            get words() {
                const { lit } = this.story, dance = this.dancers > 0;
                return Object.fromEntries(Object.entries(this.c.passers).map(([who, base]) => {
                    const [dream, fire, dancing] = Localization.lead === 'lu' && this.c.passers_lu?.[who] || base;
                    return [who, [...dance ? [dancing] : [], ...lit ? [fire] : [], ...dream]];
                }));
            }
            ghostLines(x) { return this.words[GHOSTS[x]]; }
            visitorAsk(x) { return [this.W('ask'), this.c.visitors[x]]; }
            /** The man on the bench has a mind of his own: the next step, in his manner. */
            benchSays() {
                const B = this.c.bench;
                if (this.seeking)
                    return [B.ankh];
                return [...this.dancers ? [B.dance] : [], ...this.story.lit ? [B.fire] : [], ...B[this.stage], B.always];
            }
            /** Of the chanting he complains however the player feels. */
            get hints() { const said = super.hints; return said.length && this.seeking ? this.benchSays() : said; }
            // --- where the search stands
            get statue() { return !!this.items.find(i => i.id === 'statue')?.found; }
            get pages() { return this.items.filter(i => i.id.startsWith?.('page') && i.found); }
            /** The Ankh is there only from the moment the last page tells of it. */
            get ankh() { return this.items.find(i => i.id === 'ankh'); }
            get seeking() { return !!this.ankh && !this.ankh.found; }
            /** Who slept without the dream, known only once somebody has told it. */
            get sleeper() { return this.story.first && this.story.awake.find(x => x !== this.story.first); }
            get complete() { return !!this.story.first && !this.silent.length && this.statue && this.pages.length === PAGES && !!this.ankh?.found; }
            get stage() { return this.seeking ? 'ankh' : !this.story.first ? 'talk' : this.silent.length ? 'others' : this.complete ? 'tell' : 'search'; }
            get goal() { return this.W(this.stage === 'talk' ? 'goal' : 'goal_' + this.stage); }
            /** Only the way to the companion is ever pointed at: nobody says where anything lies. */
            nextLead() { return this.goal + (this.complete ? this.bearing(this.ent.lu) : ''); }
            get progress() {
                const heard = NPCS.filter(x => this.story.answers[x] && !this.left(x).length).length, n = this.pages.length;
                return { label: this.W('hud'), text: `${heard}/5` + (n ? ` · ${this.W('hud_pages', { n })}` : '') };
            }
            // --- the five
            questions(x) {
                const { first, answers } = this.story, all = [{ i: 'dream', ask: this.W('ask') }];
                return answers[x]?.includes('dream') && x !== first && x !== this.sleeper ? [...all, ...this.c.asks.map((ask, i) => ({ i, ask }))] : all;
            }
            answer(x, i) { return i !== 'dream' ? this.c.a[x][i] : this.c[x === this.story.first ? 'whole' : x === this.sleeper ? 'other' : 'yes'][x]; }
            menuNPC(x, text, q) {
                if (this.over)
                    return;
                const st = this.story, o = this.left(x).map(({ i, ask }) => ({ label: ask, cost: i === 'dream' ? 'topic' : 'question', hot: true, fn: () => this.hear(x, i, ask) }));
                if (st.answers[x] && !o.length && this.statue)
                    o.push({ label: this.W('show'), cost: 'trade', hot: true, fn: () => this.show(x) });
                o.push({ label: Localization.t('game.free_conversation_1377'), cost: 'free', fn: () => this.ui.freeAsk(x) }, this.leaving());
                this.ui.dialog({ who: x, q, text: text || this.opening(x), options: o });
            }
            hear(x, i, ask) {
                const st = this.story, said = st.answers[x] || [];
                if (!said.includes(i)) {
                    this.pay(i === 'dream' ? 'topic' : 'question');
                    if (this.over)
                        return;
                    st.answers[x] = [...said, i];
                    if (!st.first) {
                        st.first = x;
                        this.remark('lu_first');
                    }
                    else
                        this.remark(x === this.sleeper ? 'lu_sleeper' : null);
                }
                this.menuNPC(x, this.answer(x, i), ask);
                this.ui.update();
            }
            /** The one without the dream, in the middle of a sentence and at the start of one. */
            get asleep() { const who = this.the(this.sleeper); return { who, Who: who.replace(/^./, l => l.toUpperCase()) }; }
            /** Whoever sees the statuette runs. The first of them takes the lamps of the grove along. */
            show(x) {
                if (this.over || this.story.ran[x] != null)
                    return this.ui.closeDialog();
                this.pay('trade');
                if (this.over)
                    return;
                const st = this.story, occ = this.occupied();
                const first = !Object.keys(st.ran).length;
                st.ran[x] = this.min;
                this.fled[x] = true;
                if (this.lu.with === x || this.lu.goal?.x === x)
                    this.luLeave();
                // As far from him as the square goes; the page shows the way there, and nobody at its end.
                const to = NODE_IDS.map(n => NODES[n].c).map(([x, y]) => ({ x, y })).sort((a, b) => far(b, this.p) - far(a, this.p))[0];
                Object.assign(this.ent[x], this.beside(to, occ), { here: false });
                this.san -= COST.flight;
                this.ui.log(this.W('ran', { who: this.the(x), n: COST.flight }).replace(/^./, l => l.toUpperCase()), 'warn');
                this.ui.dialog({ who: x, q: this.W('show'), text: this.c.shown[x], options: [this.leaving()] });
                if (!this.isDark(GROVE)) {
                    this.w.blackout[GROVE] = this.min;
                    this.blackout(GROVE);
                }
                if (first)
                    this.remark('lu_ran');
                this.checkDeath();
                this.ui.update();
            }
            /** Whoever has run takes up no room. */
            occupied(exceptDog) {
                const all = this.ent, there = Object.fromEntries(Object.entries(all).filter(([, at]) => at.here !== false));
                this.ent = there;
                const taken = super.occupied(exceptDog);
                this.ent = all;
                return taken;
            }
            blackout(q) {
                super.blackout(q);
                if (q !== GROVE || this.story.lit)
                    return;
                this.story.lit = true;
                if (!this.over)
                    this.ui.log(this.W('fire'), 'warn');
            }
            // --- the dance
            get dancers() { return Math.max(this.story.called ? CHORUS : 0, Object.values(this.story.ran).filter(at => this.min - at >= RETURN).length); }
            get omen() {
                const { lit } = this.story, end = this.last === 'dance';
                return { ...super.omen, fire: lit || end, dancers: end ? Math.max(CHORUS, Object.keys(this.story.ran).length) : this.dancers };
            }
            /** The square tells when the dancers come into the picture and when they leave it. */
            behold(on) {
                this.seeing = on && !this.over;
                if (!this.seeing || this.story.seen || !this.dancers)
                    return;
                this.story.seen = true;
                this.ui.log(this.W('dance'), 'warn');
                this.remark('lu_dance');
                this.ui.update();
            }
            drain(much) {
                this.san -= much * this.dancers;
                this.checkDeath();
            }
            idle() {
                super.idle();
                this.sceneOver();
                if (this.over || this.busy || this.sceneBusy || !this.seeing || !this.dancers)
                    return;
                this.behold(true);
                this.drain(COST.second * .7);
                this.ui.update();
            }
            afterAdvance() {
                super.afterAdvance();
                const st = this.story, dt = this.min - st.clock;
                st.clock = this.min;
                const back = this.dancers;
                if (back > (st.back || 0))
                    this.ui.log(this.W(st.back ? 'back_more' : 'back'), 'warn');
                st.back = back;
                if (this.seeing) {
                    this.behold(true);
                    this.drain(COST.minute * dt);
                }
            }
            checkDeath() {
                super.checkDeath();
                if (this.over || !this.story)
                    return;
                if (this.en <= 0)
                    return this.lose('energy');
                if (this.en <= TIRED && !this.story.tired)
                    this.ui.log(this.W('tired'), 'warn');
                this.story.tired = this.en <= TIRED;
            }
            // --- what lies about
            clueText(item) { return this.W(item.id === 'statue' ? 'statue_got' : item.id === 'ankh' ? 'ankh_got' : 'page_got', { n: this.pages.length }); }
            get noScent() { return this.W('no_scent'); }
            things() {
                const list = super.things();
                if (this.story.lit && far(this.p, FIRE) <= ROUND)
                    list.unshift({ label: this.W('look_fire'), cost: 'examine', fn: () => this.lookAtFire() });
                return list;
            }
            /** The fire, and then whoever is around it. */
            lookAtFire() {
                this.ui.closeDialog();
                this.pay('examine');
                if (this.over)
                    return;
                this.sceneLines([this.W('fire_look'), this.W(this.seeking ? 'fire_chant' : this.dancers > 1 ? 'fire_many' : this.dancers ? 'fire_one' : 'fire_none')]);
                this.ui.update();
            }
            /** The last page shows the Ankh before it lets itself be read. From then on it lies buried two steps from
             *  the fire, and the fire has its ring, whoever was shown the statuette. */
            callAnkh() {
                const st = this.story, taken = new Set(this.items.filter(i => !i.found && i.x != null).map(i => this.k(i))), spots = [];
                for (let y = FIRE.y - 2; y <= FIRE.y + 2; y++)
                    for (let x = FIRE.x - 2; x <= FIRE.x + 2; x++)
                        if (far({ x, y }, FIRE) === 2 && E.walkable(x, y))
                            spots.push({ x, y });
                const free = spots.filter(at => !taken.has(this.k(at))), at = (free.length ? free : spots)[this.w.seed % (free.length || spots.length)];
                this.items.push({ id: 'ankh', clue: PAGES + 1, quest: true, kind: 'quest', how: 'dig', reach: REACH, found: false, node: 'lixo', ...at });
                if (!this.isDark(GROVE)) {
                    this.w.blackout[GROVE] = this.min;
                    this.blackout(GROVE);
                }
                st.called = true;
                st.back = this.dancers;
                this.remark(null);
                this.ui.log(this.W('chant'), 'warn');
                this.ui.paper({ title: this.W('ankh'), text: this.W('ankh_call'), vision: 'ankh' });
            }
            take(item) {
                if (item.clue == null)
                    return super.take(item);
                item.found = true;
                this.ui.log(this.clueText(item), 'clue');
                if (item.id === 'statue') {
                    this.san -= COST.statue;
                    this.ui.log(this.W('vision_log', { n: COST.statue }), 'warn');
                    this.checkDeath();
                    if (this.over)
                        return;
                    this.ui.paper({ title: this.W('statue'), text: `${this.W('statue_look')}\n\n${this.W('vision')}\n\n${this.W('vision_back')}`, vision: 'vision' }, item);
                }
                else if (item.id === 'ankh')
                    this.ui.paper({ title: this.W('ankh'), text: this.W('ankh_look') }, item);
                else {
                    this.san -= COST.page;
                    this.ui.log(this.W('page_log', { n: COST.page }), 'warn');
                    this.checkDeath();
                    if (this.over)
                        return;
                    if (this.pages.length === PAGES)
                        this.callAnkh();
                    this.ui.paper({ ...this.sheetOf(item), note: this.c.found[this.pages.length - 1] });
                }
                this.ui.update();
            }
            /** A page: a drawing, and under it signs that nobody reads tonight. */
            sheetOf({ clue }) { return { title: this.W('page'), text: this.c.pages[clue - 1] + (clue === 1 && this.statue ? ' ' + this.W('page_same') : ''), page: clue - 1 }; }
            // --- the companion
            luExtras() {
                const o = [];
                if (this.complete)
                    o.push({ label: this.W('tell'), hot: true, fn: () => this.tell() });
                if (this.seeking)
                    o.push({ label: this.W('ask_ankh'), cost: 'topic', hot: true, fn: () => {
                            this.pay('topic');
                            if (this.over)
                                return;
                            this.story.told.ankh = true;
                            this.luSay(this.W('ask_ankh'), this.W('hint_ankh'));
                        } });
                // What was found is talked over when the player brings it to the companion.
                const { told } = this.story, n = this.pages.length, bring = (label, scene, done) => o.push({ label: this.W(label), cost: 'topic', hot: !this.complete, fn: () => {
                        this.pay('topic');
                        if (this.over)
                            return;
                        done();
                        this.ui.closeDialog();
                        this.scene(scene);
                    } });
                if (this.statue && !told.statue)
                    bring('show', 'statue', () => { told.statue = true; });
                if (n > (told.pages || 0))
                    bring(n > 1 ? 'show_pages' : 'show_page', 'page' + n, () => { told.pages = n; });
                if (!this.story.told.lu)
                    o.push({ label: this.W('ask'), cost: 'topic', hot: !this.complete, fn: () => {
                            this.pay('topic');
                            if (this.over)
                                return;
                            this.story.told.lu = true;
                            this.luSay(this.W('ask'), this.W(Localization.lead === 'lu' ? 'dream_claudio' : 'dream_lu'));
                        } });
                return o;
            }
            /** What they make of it is said first, all of it; only then does the view go to the fire. */
            tell() {
                this.story.step = 'telling';
                this.ui.closeDialog();
                this.scene('tell', this.asleep);
                this.sceneOver();
            }
            /** The page calls it after the last line; a saved game in the middle of them goes on from there. */
            sceneOver() {
                if (this.over || this.story.step !== 'telling' || this.sceneBusy)
                    return;
                this.story.step = 'done';
                this.win('told');
            }
            /** Where the search stands for the two of them: what is said has to fit what has been heard so far. */
            get standing() {
                const { answers, first, told } = this.story, heard = NPCS.filter(x => answers[x]);
                if (this.stage === 'ankh' && told.ankh)
                    return 'ankh_more';
                if (this.stage === 'others')
                    return 'others_' + (heard.some(x => this.left(x).length) ? 'half' : heard.length === 1 ? 'one' : heard.some(x => x !== first && x !== this.sleeper) ? 'more' : 'sleeper');
                return this.stage === 'search' && this.pages.length && this.pages.length < PAGES ? 'search_more' : this.stage;
            }
            luGreeting() { return this.lu.trust < 45 ? super.luGreeting() : this.W('lu_' + this.standing, this.sleeper && this.asleep); }
            luNextText() { return this.seeking ? this.W('hint_ankh') : this.W('think_' + this.standing, this.sleeper && this.asleep); }
            // --- Dr. Emi, who has one just like it
            emiExtras() {
                return [...this.seeking ? [['ankh', this.W('ask_ankh'), () => this.c.emi.ankh]] : [], ...this.statue ? [['statue', this.W('show'), () => this.c.emi.statue]] : []];
            }
            // --- what is written down
            diary() {
                const { answers } = this.story, list = [];
                if (this.statue)
                    list.push({ title: this.W('statue'), lines: [], note: this.W('statue_look'), thing: true });
                if (this.ankh)
                    list.push({ title: this.W('ankh'), lines: [], note: this.W(this.seeking ? 'ankh_call' : 'ankh_look'), thing: true });
                list.push({ title: this.P('d_said'), lines: NPCS.filter(x => answers[x]).flatMap(x => answers[x].map(i => [nm(x), this.answer(x, i), this.questions(x).find(q => q.i === i).ask])) });
                for (const item of this.pages)
                    list.push({ title: `${this.W('page')} ${item.clue}`, lines: [], note: this.sheetOf(item).text, sheet: this.sheetOf(item) });
                return list;
            }
            /** The fire goes on burning on the lawn, with the dance around it. Whoever loses, in whatever way, sees what they
             *  were calling: nobody is accused tonight, so the wrong name that brings it up on other nights is never said. */
            lastPicture(win) { return win ? 'dance' : 'rise'; }
            finish(win, why) {
                this.seeing = false;
                super.finish(win, why);
            }
            ending(win, why) {
                return { face: win ? 'me' : 'lu', vision: this.last, title: win ? this.c.title : this.own('lost_title'), text: win ? this.c.end : [why === 'energy' ? this.W('lost_energy') : this.own('lost_' + why)] };
            }
        };
    }
    const api = { dream, FIRE, GROVE, COST, RETURN, PAGES, CHORUS, REACH };
    if (typeof module !== 'undefined' && module.exports)
        module.exports = api;
    else
        root.Dream = api;
})(typeof window !== 'undefined' ? window : globalThis);
