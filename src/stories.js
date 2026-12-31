/* Cases that are not an accusation. They are drawn and listed like all the others, and use the square,
 * its people, its clock and its lamps, with goals of their own. Texts are in the "tale" part of the locales. */
(function load(root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports;
    const Localization = node ? require('./localization.js') : root.Localization;
    const E = node ? require('./engine.js') : root.Engine;
    const { Game, nm, topicOf, localApproach, STATUE, LU_TALK } = node ? require('./game.js') : root.GameAPI;
    const Strange = node ? require('./strange.js') : root.Strange;
    const Campaigns = node ? require('./campaigns.js') : root.Campaigns;
    const Clear = node ? require('./clear.js') : root.Clear;
    const Walk = node ? require('./stroll.js') : root.Stroll;
    const { NPCS, NODES, NODE_IDS, MAP } = E;
    const T = Localization.tale;
    const fill = (text, values = {}) => text.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
    const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    const S = (key, values) => fill(T('sundial.' + key), { me: nm('me'), lu: nm('lu'), ...values });

    /** The hours missing from the dial, in the order the shadow meets them. */
    const HOURS = ['VIII', 'IX', 'X', 'XI', 'XII', 'I', 'II'];
    const PERIOD = Localization.period;
    const STORIES = [{ id: 'sundial', title: T('sundial.title'), context: T('sundial.blurb'), sheet: 'sundial.sheet' },
        ...Object.entries(PERIOD).map(([id, c]) => ({ id, title: c.title, context: c.blurb })),
        ...Object.entries({ ...Strange.NIGHTS, ...Campaigns.CASES }).map(([id, c]) => ({ id, title: c.title, context: c.blurb }))];
    /** The campaigns, each with its episodes in order. An episode opens when the one before it is solved, so none is in the draw. */
    const CAMPAIGNS = [
        { id: 'carmen', cases: ['joia', 'favores', 'quarta', 'tenda'] },
        { id: 'notary', cases: ['firma', 'maranhao'] },
        { id: 'saucer', cases: ['balao', 'homens', 'sinais'] },
    ];
    /** The other stories, by the section of the library that has them. */
    const SECTIONS = { period: ['sundial', 'vestido', 'boitata', 'onca'], special: ['sapos', 'amarelo', 'mestre', 'jarras', 'sonho', 'namorados'] };
    const campaignOf = id => CAMPAIGNS.find(c => c.cases.includes(id)) || null;
    const DRAWN = STORIES.filter(c => !campaignOf(c.id));
    /** Valentine's day, there and here, by the clock of the device: the first game drawn that day is the night of its own. */
    const FEASTS = { '02-14': 'namorados', '06-12': 'namorados' };
    const dayOf = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    /** The story of the day, or null on any other day or once a game was drawn (`last` is the day of the last one). */
    const feastOf = (date, last) => dayOf(date) === last ? null : FEASTS[dayOf(date).slice(-5)] || null;
    // The walk is no mystery: it has a card of its own in the library and is not in the draw.
    const STROLL = { id: Walk.ID, title: T('stroll.title'), context: T('stroll.blurb') };
    const DIAL = { x: 18, y: 4 };
    /** Where things may lie besides the places of the plot: the corners and the two long sides of the square. Nobody is sent
     *  there by a clue; `node` is the closest place of the plot, `beside` the places too close to have something the same night. */
    const EDGES = {
        theatro: { zone: [6, 4, 21, 5], node: 'bnorte', beside: ['prefeitura_theatro', 'theatro_museu'] },
        hotel: { zone: [6, 21, 17, 22], node: 'lixo', beside: ['hotel_prefeitura', 'museu_hotel', 'farm'] },
        prefeitura_theatro: { zone: [0, 4, 4, 8], node: 'leitorb', beside: ['theatro'] },
        theatro_museu: { zone: [28, 4, 33, 8], node: 'gurib', beside: ['theatro'] },
        museu_hotel: { zone: [28, 17, 33, 22], node: 'farm', beside: ['hotel', 'farm'] },
        hotel_prefeitura: { zone: [0, 17, 5, 22], node: 'lixo', beside: ['hotel'] },
    };
    const MIDDLE = 'monu', IN_THE_MIDDLE = 0.25; // how often something lies around the fountain, where everybody goes by anyway
    const PRINTER_ASKS = 4;

    /** What the cases of another kind share: nobody of the square to accuse, things to find, a companion
     *  who knows where the search stands. Each one says what is hunted, nextMove() and how it ends. */
    class Tale extends Game {
        goLive(...args) {
            super.goLive(...args);
            this.forecast = this.forecast.slice(0, 1);
        }
        guide() {}
        /** Where the search stands, for the old man on the bench, and what he makes of it: short, sideways and never by name. */
        get benchStage() { return ''; }
        get asides() { return Localization.bench[this.tale]; }
        benchSays() { return this.asides?.[this.benchStage] || Localization.bench.common[this.benchStage] || []; }
        // In a tale nobody has been murdered. Use the same lines as on the walk.
        ghostLines(x) { return Walk.GHOST_LINES[x].map(i => Localization.t(`game.ghost_${x}_${i}`)); }
        // Follow one actionable lead. Do not point to a hidden clue until someone mentions it.
        get witnessItem() {
            if (this.story.step !== 'gather') return null;
            return this.hunted.find(i => i.witness && i.x != null && !i.found);
        }
        witnessHint() {
            const item = this.witnessItem;
            if (!item) return null;
            if (this.story.told[item.witness]) return this.itemLead(item);
            return fill(Localization.t('field.witness'), { who: nm(item.witness), where: NODES[item.node].locationPhrase });
        }
        itemLead(item) {
            return fill(Localization.t(item.how === 'dig' ? 'field.dig' : 'field.search'),
                { who: nm(item.witness), place: NODES[item.node].shortName }) + this.bearing(item);
        }
        nextLead() {
            const st = this.story;
            if (st.step === 'done') return '';
            if (st.step === 'sit' || st.step === 'look' || st.step === 'finale' || st.step === 'stage')
                return this.goal + this.bearing(this.landmark);
            if (this.tale === 'sapos')
                return this.hint === 'ask' ? this.goal : this.goal + this.bearing(this.at('samman')); // whom to ask is for the player to work out
            if (this.tale === 'joia') {
                if (this.hint === 'hear') return this.leadTo(NPCS.find(x => !st.heard.includes(x)), 'hear');
                if (this.hint === 'detail') return this.goal + this.bearing(this.at('doceira'));
                if (this.hint === 'find' && !this.certain(1)) return this.leadTo('carmen');
                return this.goal;
            }
            // Gather the available evidence before suggesting a tour of the cast.
            const item = this.witnessItem;
            if (item) return st.told[item.witness] ? this.itemLead(item) : this.leadTo(item.witness);
            if (this.unread?.length)
                return Localization.t('field.show_statue') + this.bearing(this.landmark);
            if (this.silent?.length && (this.have.length || this.tale === 'balao'))
                return this.leadTo(this.silent[0], 'hear');
            if (Array.isArray(this.left) && this.left.length && this.have.length)
                return this.leadTo(this.left[0], 'hear');
            if (this.tale === 'sundial') {
                if (this.have.length === 7) return this.goal + this.bearing(this.landmark);
                return this.luNextText() + this.bearing(this.at(this.nextMove().kind));
            }
            if (this.readings?.length === 3 && !this.toFace)
                return Localization.t('field.tell_statue') + this.bearing(this.landmark);
            return this.goal;
        }
        // A witness can help retrieve an accessible object. Buried, submerged and
        // plot-locked evidence still uses its own action. Time passes only on acceptance.
        followWitness(x) {
            const item = this.hunted.find(i => i.witness === x && !i.found && i.x != null && i.how === 'ground');
            if (!item || !this.story.told[x] || this.story.step !== 'gather' || this.tale === 'sapos') return [];
            const label = Localization.t('field.offer_' + x);
            return [{ label, hot: true, cost: 'question', fn: () => {
                if (this.over || item.found || item.x == null || !this.affords('question'))
                    return this.menuNPC(x, Localization.t('game.you_re_too_exhausted_a_monster_might_help_1393'));
                this.pay('question');
                if (this.over) return;
                // The men in black can take it during this very minute.
                if (item.x == null || item.found) return this.ui.closeDialog();
                // A recovered page can open a skill test or a decision of its own.
                const opened = this.take(item);
                if (!this.over && !opened) {
                    const line = this.clueText(item);
                    this.menuNPC(x, line, label);
                }
            } }];
        }
        /** A free paved cell of a place, away from whatever is already taken. */
        cellIn(place, occ, [x0, y0, x1, y1] = NODES[place].zone) {
            const cells = [];
            for (let y = y0; y <= y1; y++)
                for (let x = x0; x <= x1; x++)
                    if (MAP.T[y][x] === 'g' && !occ.has(x + ',' + y) && far({ x, y }, DIAL) > 1 && far({ x, y }, STATUE) > 1)
                        cells.push({ x, y });
            const cell = this.dice.pick(cells);
            occ.add(this.k(cell));
            return cell;
        }
        /** Cells for things that may lie anywhere, all over the square and each in a place of its own (at most five).
         *  What has a fixed place, or a witness who tells of it, does not come from here. */
        strewn(count, occ) {
            const { dice } = this, all = dice.shuffle([...NODE_IDS.filter(n => n !== 'teatro' && n !== MIDDLE), ...Object.keys(EDGES)]);
            const places = dice.f() < IN_THE_MIDDLE ? [MIDDLE] : [], close = (a, b) => EDGES[a]?.beside.includes(b) || EDGES[b]?.beside.includes(a);
            for (const place of all)
                if (places.length < count && !places.some(p => close(p, place)))
                    places.push(place);
            return dice.shuffle(places).map(place => {
                const edge = EDGES[place];
                return edge ? { node: edge.node, locationPhrase: Localization.t('place.' + place), ...this.cellIn(edge.node, occ, edge.zone) }
                    : { node: place, ...this.cellIn(place, occ) };
            });
        }
        /** A tale brings its own people and things. */
        dress() {}
        // --- things to find
        /** Not everything shines: what is buried only comes up with the dog. */
        inSight(item) { return !item.found && item.x != null && item.how !== 'dig'; }
        sniff() {
            if (this.over || this.busy)
                return;
            if (!this.affords('sniff'))
                return super.sniff('ground');
            this.ui.closeDialog();
            this.pay('sniff');
            if (this.over)
                return;
            const left = this.hunted.filter(i => !i.found), near = left.filter(i => i.x != null && (i.reach == null || this.steps(i) <= i.reach)).sort((a, b) => this.steps(a) - this.steps(b))[0];
            if (!near)
                return this.ui.log(left.length ? this.noScent : S('sniff_done'), 'dim');
            const n = this.steps(near), arrow = n ? this.ui.arrow?.(near.x - this.p.x, near.y - this.p.y) || '' : '';
            if (n <= 1) {
                if (near.how === 'dig')
                    this.ui.log(S('dug'), 'clue');
                return this.take(near);
            }
            this.ui.log(near.how === 'dig' && n <= (near.reach ?? 4) ? S('sniff_dig', { n, arrow }) : S('sniff_far', { place: near.locationPhrase ?? NODES[near.node].locationPhrase, n, arrow }), 'hint');
            this.ui.update();
        }
        /** What the dog says when something is still missing and he smells none of it. An item with a "reach" is smelt only from that near. */
        get noScent() { return S('sniff_none'); }
        steps(at) { return far(this.p, at); }
        note(x, text) { if (!this.story.notes.some(n => n.x === x && n.text === text)) this.story.notes.push({ x, text }); }
        // --- talk, without a model
        /** Talk about anything, without a model: the numbers, or the subjects each one always has. */
        async askFree(x, q) {
            q = String(q || '').trim().slice(0, 300);
            if (this.over || this.busy || !q || !this.adjacentAll().includes(x))
                return;
            this.pay('free');
            if (this.over)
                return;
            const reply = this.reply(x, q);
            this.social.apply(x, q, localApproach(q), this.litCount(), this.rapport());
            this.social.remember(x, q, reply);
            this.ui.log(`${nm('me')}: ${q}`, 'me');
            this.menuNPC(x, reply, q);
        }
        async luDiscuss(q) {
            q = String(q || '').trim().slice(0, 300);
            if (!this.luNear() || !q)
                return;
            this.pay('free');
            if (!this.over)
                this.luSay(q, this.reply('lu', q));
        }
        // --- the companion
        luThink() {
            if (!this.luNear())
                return;
            this.pay('think');
            if (this.over)
                return;
            this.luSay(Localization.t('game.lu_ask_think'), this.luNextText());
        }
        // Keep the opening and the companion's first reply in the world of this episode.
        luHail() {}
        luOpening() { return this.luGreeting(); }
        luNotice() {}
        // Nobody died: what people whisper to each other is only talk.
        knownBy() { return { claims: [], gap: null }; }
        async listenAmbient() {
            const e = this.nearbyPair();
            if (!e)
                return;
            // A blackout or a disappearance during this minute can end the conversation.
            const lines = e.pair[0] === 'lu' ? this.lu.lines.slice() : e.pair.map(x => Localization.talk(x, 'square')[this.w.seed % 2]);
            this.ambientHeard.add(e.key);
            this.pay('listen');
            if (this.over)
                return;
            const spoken = this.overhear ? await this.overhear(e.pair) : lines;
            if (this.over || this.ui.active?.(this) === false)
                return;
            spoken.forEach((text, i) => {
                const who = e.pair[i % 2];
                this.ui.log(`${nm(who)}: ${text}`, 'npc');
                if (this.overhead && this.visible(who)) this.say(who, text);
            });
            this.ui.closeDialog();
            this.ui.update();
        }
        directAccuse() { return { ok: false, reason: 'unavailable' }; }
        win(why) { this.finish(true, why); }
        lose(why) { this.finish(false, why); }
        /** The end, with what the page writes about it: title, text and what else this case has to show. */
        finish(win, why) {
            if (this.over)
                return;
            this.over = true;
            this.dialogRevision++;
            this.busy = false;
            this.ui.closeDialog();
            this.ui.end({ story: this.story.id, win, why, clock: this.clock, tries: this.story.tries, ...this.ending(win, why) });
        }
    }

    class Sundial extends Tale {
        constructor(ui) { super(ui); this.tale = 'sundial'; }
        start(seed) {
            const scenario = { id: 'sundial', title: T('sundial.title'), victim: '', context: S('context'), sound: '', objects: [''], secrets: ['', '', '', '', ''], lu: [], motive: '' };
            const w = Object.assign(E.generate(seed >>> 0, { scenario }), { mode: 'mvp', start: 1 });
            this.initWorld(w, 'mvp');
            // Nothing of the usual crime is on the ground.
            this.found = { obj: true, peg: true, frg: true, odr: true };
            const dice = this.dice = E.RNG((w.seed ^ 0x51d1a1) >>> 0);
            this.story = { id: 'sundial', step: 'look', slots: Array(7).fill(null), notes: [], told: {}, tries: 0 };
            const occ = this.occupied();
            occ.add(this.k(this.p));
            this.guests = {
                tipografo: { ...this.placeIn('leitorb', occ), here: true },
                catador: { ...this.placeIn('gurib', occ), here: true },
                acendedor: { x: 0, y: 0, here: false, ghost: true },
                jornaleiro: { ...this.placeIn('farm', occ), here: false, ghost: true },
            };
            // Three numbers lie about, one is buried, and three are in somebody's pocket.
            const order = dice.shuffle(HOURS.map((_, i) => i)), places = dice.shuffle(NODE_IDS.filter(n => n !== 'teatro'));
            const witness = dice.shuffle(NPCS.filter(x => x !== 'guri'));
            this.items = order.map((hour, i) => ({ id: 'n' + hour, kind: 'number', quest: true, hour, how: ['ground', 'ground', 'ground', 'dig', 'guri', 'catador', 'tipografo'][i], found: false }));
            this.items.slice(0, 4).forEach((item, i) => Object.assign(item, this.cellIn(places[i], occ), { node: places[i], witness: witness[i] }));
            this.items.push({ id: 'verse', kind: 'paper', quest: true, how: 'ground', found: false, node: places[4], ...this.cellIn(places[4], occ) });
            return w;
        }
        text(key, values) { return S(key, values); }
        get landmark() { return { ...DIAL, name: S('dial') }; }
        get progress() { return { label: S('hud'), text: this.have.length + '/7' }; }
        get hunted() { return this.numbers; }
        get numbers() { return this.items.filter(i => i.kind === 'number'); }
        get have() { return this.numbers.filter(i => i.found).sort((a, b) => a.hour - b.hour); }
        get atDial() { return far(this.p, DIAL) <= 1; }
        get papers() { return this.items.filter(i => i.kind === 'paper' && i.found && !i.given); }
        get backs() { return T('sundial.back'); }
        get goal() { return S(this.story.step === 'look' ? 'goal_look' : this.have.length < 7 ? 'goal_gather' : 'goal_solve'); }
        // --- things to do here
        things() {
            const list = super.things();
            if (this.atDial)
                list.push({ label: S('dial'), fn: () => this.lookAtDial(), hot: true });
            return list;
        }
        lookAtDial() {
            this.ui.closeDialog();
            if (this.story.step === 'look') {
                this.story.step = 'gather';
                this.pay('examine');
                if (this.over)
                    return;
                this.ui.log(S('look'), 'clue');
                this.ui.log(`${nm('lu')}: ${S('look_lu')}`, 'npc');
                this.ui.log(S('dog_hint'), 'hint');
                return this.ui.update();
            }
            if (!this.have.length)
                return this.ui.log(S('table_empty'), 'dim');
            this.ui.table();
        }
        clueText(item) {
            return S('got', { n: HOURS[item.hour], back: this.backs[item.hour], have: this.have.length });
        }
        take(item) {
            if (item.kind === 'odd')
                return super.take(item);
            item.found = true;
            if (item.kind === 'paper') {
                this.ui.log(S('verse_got'), 'clue');
                this.ui.paper({ title: S('verse_title'), text: S('verse') }, item);
                return this.ui.update();
            }
            this.ui.log(this.clueText(item), 'clue');
            if (this.story.step === 'look')
                this.story.step = 'gather';
            if (this.have.length === 7)
                this.ui.log(S('all'), 'hint');
            this.ui.update();
        }
        // --- the regulars: what each one saw, and the rest of their lives
        /** What a regular knows about the numbers. */
        witnessed(x) {
            const item = this.numbers.find(i => i.witness === x);
            if (!item)
                return '';
            const saw = S(`${item.how}.${x}`, { place: NODES[item.node].locationPhrase });
            if (item.found)
                return S('told_found');
            const text = this.story.told[x] ? S('told', { again: saw }) : saw + (x === 'tereza' ? '\n\n' + S('tereza_tip') : '');
            this.story.told[x] = true;
            this.note(x, saw);
            if (x === 'tereza')
                this.note(x, S('tereza_tip'));
            return text;
        }
        talk(x) { this.menuNPC(x, null); }
        menuNPC(x, text, q) {
            if (this.over)
                return;
            const guris = this.numbers.find(i => i.how === 'guri'), o = [...this.followWitness(x)];
            if (x === 'guri') {
                if (!guris.found)
                    o.push({ label: S(this.story.told.guri ? 'guri_ask' : 'ask'), hot: true, fn: () => this.askGuri() });
            }
            else if (!this.story.told[x])
                o.push({ label: S('ask'), hot: true, cost: 'question', fn: () => {
                        if (!this.story.told[x])
                            this.pay('question');
                        if (!this.over)
                            this.menuNPC(x, this.witnessed(x), S('ask'));
                    } });
            o.push({ label: Localization.t('game.free_conversation_1377'), cost: 'free', fn: () => this.ui.freeAsk(x) });
            o.push(this.leaving());
            this.ui.dialog({ who: x, q, text: text || this.opening(x), options: o });
        }
        askGuri() {
            const item = this.numbers.find(i => i.how === 'guri');
            if (item.found)
                return this.menuNPC('guri', S('guri_after'), S('ask'));
            this.story.told.guri = true;
            const text = S('guri', { n: HOURS[item.hour] });
            this.note('guri', text);
            const deal = (key, cost, then) => ({ label: S(key), cost, fn: () => {
                    this.pay(cost);
                    if (this.over)
                        return;
                    then?.();
                    this.take(item);
                    this.menuNPC('guri', S(key + '_ok'), S(key));
                } });
            this.ui.dialog({ who: 'guri', q: S('ask'), text, options: [
                    deal('guri_a', 'insist'),
                    deal('guri_b', 'question', () => { const s = this.social.states.guri; s.trust = Math.max(0, s.trust - 10); }),
                    ...(this.monster ? [deal('guri_c', 'trade', () => { this.monster--; })] : []),
                    this.leaving()
                ] });
        }
        reply(x, q) {
            if (Localization.regex('game.numbers_asked').test(q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())) {
                if (x === 'lu')
                    return this.luNextText();
                return x === 'guri' ? S(this.numbers.find(i => i.how === 'guri').found ? 'guri_after' : 'guri', { n: HOURS[this.numbers.find(i => i.how === 'guri').hour] }) : this.witnessed(x);
            }
            const topic = topicOf(x, q, '');
            return this.smallTalk(x, topic === 'victim' || !topic ? 'unknown' : topic);
        }
        // --- the companion
        /** She opens with where the search stands, once per number found. */
        luGreeting() {
            const n = this.have.length, fresh = n && this.story.read !== n;
            this.story.read = n;
            return this.lu.trust < 45 ? super.luGreeting() : this.story.step === 'look' ? S('lu_look') : fresh ? S('lu_fresh', { have: n }) : S('lu_again');
        }
        luNextText() {
            const { kind, ...values } = this.nextMove();
            return S('next.' + kind, values);
        }
        nextMove() {
            const left = this.numbers.filter(i => !i.found), by = how => left.find(i => i.how === how), told = this.story.told;
            if (this.story.step === 'look')
                return { kind: 'look' };
            if (!left.length)
                return { kind: 'solve' };
            const known = left.find(i => i.witness && told[i.witness]);
            if (known)
                return { kind: 'ground', place: NODES[known.node].locationPhrase };
            const silent = left.find(i => i.witness);
            if (silent)
                return { kind: 'witness', who: nm(silent.witness) };
            if (by('guri'))
                return { kind: 'guri' };
            if (by('catador'))
                return { kind: 'catador' };
            return { kind: 'tipografo' };
        }
        get benchStage() { return this.nextMove().kind; }
        // --- who only comes for this case
        menuGuest(x, text, q) {
            const item = this.numbers.find(i => i.how === x), o = [], verse = this.papers.find(i => i.id === 'verse');
            const give = (label, answer, then) => ({ label: S(label), hot: true, cost: 'trade', fn: () => {
                    this.pay('trade');
                    if (this.over)
                        return;
                    then?.();
                    this.take(item);
                    this.menuGuest(x, S(answer), S(label));
                } });
            if (!item.found) {
                if (x === 'catador' && this.story.told.catador) {
                    if (verse)
                        o.push(give('catador_verse', 'catador_verse_ok', () => { verse.given = true; }));
                    if (this.monster)
                        o.push(give('catador_can', 'catador_can_ok', () => { this.monster--; }));
                }
                if (!this.story.told[x] || (x === 'tipografo' && this.have.length >= PRINTER_ASKS))
                    o.push({ label: S('catador_ask'), cost: 'topic', hot: !this.story.told[x], fn: () => this.askGuest(x, item) });
            }
            o.push({ label: S('talk'), cost: 'topic', fn: () => {
                    this.pay('topic');
                    if (!this.over)
                        this.menuGuest(x, this.next(x, T('chat.' + x)), S('talk'));
                } });
            o.push(this.leaving());
            this.ui.dialog({ who: x, q, text: text || T('call.' + x), options: o });
        }
        askGuest(x, item) {
            this.pay('topic');
            if (this.over)
                return;
            const q = S('catador_ask'), first = !this.story.told[x];
            this.story.told[x] = true;
            if (x === 'tipografo' && this.have.length >= PRINTER_ASKS) {
                this.take(item);
                return this.menuGuest(x, S('tipografo_ok'), q);
            }
            const text = x === 'tipografo' && !first ? S('tipografo_wait', { have: this.have.length }) : S(x, { n: HOURS[item.hour] });
            if (first)
                this.note(x, text);
            this.menuGuest(x, text, q);
        }
        afterAdvance() {
            if (this.min >= 7)
                this.appear('jornaleiro');
        }
        /** The man who lit these lamps comes to see to the first ones that go out. */
        get darkling() { return 'acendedor'; }
        // --- the table: seven places, seven numbers
        put(slot, hour) {
            const slots = this.story.slots;
            if (hour != null && !this.have.some(i => i.hour === hour))
                return;
            const from = slots.indexOf(hour);
            if (hour != null && from >= 0)
                slots[from] = slots[slot]; // two numbers change places
            slots[slot] = hour;
        }
        clearTable() { this.story.slots = Array(7).fill(null); }
        /** What the backs say as they lie, from the morning to the afternoon. */
        get reading() { return this.story.slots.map(h => h == null ? '…' : this.backs[h]).join(' '); }
        /** Sets the numbers. Returns what is wrong with them, or nothing once they hold. */
        setNumbers() {
            const slots = this.story.slots;
            if (this.over || !this.atDial || slots.some(h => h == null))
                return null;
            if (slots.every((h, i) => h === i)) {
                this.story.step = 'done';
                this.ui.log(S('solved'), 'clue');
                this.win('solved');
                return '';
            }
            this.story.tries++;
            this.pay('examine');
            return this.over ? '' : S(slots.every((h, i) => h === 6 - i) ? 'wrong_clock' : 'wrong');
        }
        ending(win, why) {
            return { face: win ? 'tipografo' : 'lu', title: S(win ? 'end_title' : 'lost_title'), sheet: win && { title: S('sheet_title'), text: S('sheet') },
                text: win ? [S('solved'), S('end', { clock: this.clock }), S('end_thief'), S('end_hook')] : [S('lost_' + why)] };
        }
    }

    const PLACES = NODE_IDS.filter(n => n !== 'teatro');
    /** A crime of 1912 or 1913 that nobody solved. Four people of that night are back and do not remember
     *  which of them did it. Three things lie about the square; the bronze Simões Lopes Neto answers each
     *  with a passage of his own, and that is the question to ask the four. One person fits all three
     *  answers; each of the others fails exactly one, so no clue can be left out. */
    class Period extends Tale {
        constructor(ui, id) { super(ui); if (id) this.tale = id; }
        get c() { return PERIOD[this.tale]; }
        get cast() { return Object.keys(this.c.people); }
        P(key, values) { return fill(T('period.' + key), { me: nm('me'), lu: nm('lu'), year: this.c.year, title: this.c.title, victim: this.c.victim, ...values }); }
        text(key) { return key === 'context' ? this.c.blurb : key === 'title' ? this.c.title : this.P({ open: 'lead', open_hint: 'hint' }[key] || key); }
        get aliases() { return Object.fromEntries(this.cast.map(x => [x, this.c.people[x].name])); }
        roleOf(x) { return this.c.people[x]?.role || super.roleOf(x); }
        callOf(x) { return this.c.people[x].call; }
        get landmark() { return { ...STATUE, name: T('name.simoes') }; }
        /** In the case of the boitatá the culprit is accused to their face, and turns into it (square/snake.gd). In the
         *  others the name is said to the statue. There some of the four do not tell the truth; the companion says so once the clues are read, and in "onca" that nobody lies. */
        get toFace() { return this.tale === 'boitata'; }
        get omen() { return this.toFace ? { kind: 'snake', who: this.story.step === 'done' ? this.story.culprit : '' } : undefined; }
        get progress() { return { label: this.P('hud'), text: this.readings.length + '/3' }; }
        get stretch() { return 1.3; } // these nights are long already
        start(seed) {
            const c = this.c, scenario = { id: this.tale, title: c.title, victim: c.victim, context: c.blurb, sound: '', objects: [''], secrets: ['', '', '', '', ''], lu: [], motive: '' };
            const w = Object.assign(E.generate(seed >>> 0, { scenario }), { mode: 'mvp', start: 1 });
            // There is a lot of ground to cover and four people to hear: the lamps last longer.
            w.blackout = Object.fromEntries(Object.entries(w.blackout).map(([q, at]) => [q, Math.round(at * 1.5)]));
            this.initWorld(w, 'mvp');
            this.found = { obj: true, peg: true, frg: true, odr: true };
            const dice = this.dice = E.RNG((w.seed ^ 0x1912) >>> 0), [culprit, ...others] = dice.shuffle(this.cast), fails = dice.shuffle([0, 1, 2]);
            this.story = { id: this.tale, step: 'sit', notes: [], told: {}, asked: {}, tries: 0, culprit, fails: Object.fromEntries(others.map((x, i) => [x, fails[i]])), read: [], answers: {}, cleared: [] };
            const occ = this.occupied(), places = dice.shuffle(PLACES), witness = dice.shuffle(NPCS.filter(x => x !== 'guri')), dig = dice.int(0, 2);
            occ.add(this.k(this.p));
            this.items = c.clues.map((clue, i) => ({ id: 'clue' + i, clue: i, quest: true, kind: clue.kind === 'odd' ? 'quest' : clue.kind, how: i === dig ? 'dig' : 'ground', found: false, node: places[i], witness: witness[i], ...this.cellIn(places[i], occ) }));
            this.guests = Object.fromEntries(this.cast.map(x => [x, { x: 0, y: 0, here: false, shade: true }]));
            return w;
        }
        get hunted() { return this.items.filter(i => i.clue != null); }
        get have() { return this.hunted.filter(i => i.found); }
        get readings() { return this.story.read; }
        get unread() { return this.have.filter(i => !this.readings.includes(i.clue)); }
        /** Who has not answered all the questions there are. */
        get silent() { return this.cast.filter(x => !this.story.cleared.includes(x) && this.readings.some(i => this.story.answers[x]?.[i] == null)); }
        get goal() { return this.P(this.story.step === 'sit' ? 'goal_sit' : this.readings.length < 3 ? 'goal_gather' : this.toFace ? 'goal_face' : 'goal_ask'); }
        fits(x, i) { return this.story.fails[x] !== i; }
        clueText(item) {
            const { name, look } = this.c.clues[item.clue];
            return `${name}. ${this.P('got', { look })}`;
        }
        take(item) {
            if (item.clue == null)
                return super.take(item);
            item.found = true;
            this.ui.log(this.clueText(item), 'clue');
            this.ui.update();
        }
        // --- on the bench
        get statueSpeaks() { return true; }
        menuStatue(text) {
            if (this.over || this.busy || !this.statueNear)
                return this.ui.closeDialog();
            this.lines = [];
            if (this.story.step === 'sit')
                return this.begin();
            const o = this.unread.map(i => ({ label: this.P('show', { name: this.c.clues[i.clue].name }), cost: 'statue', hot: true, fn: () => this.showClue(i) }));
            if (this.readings.length === 3 && !this.toFace)
                o.push({ label: this.P('accuse'), hot: !this.silent.length, fn: () => this.askWho() });
            o.push({ label: this.P('again'), fn: () => this.menuStatue(this.opening0) }, this.leaving());
            this.ui.dialog({ who: 'simoes', text: text || this.P(this.readings.length < 3 ? 'wait' : this.toFace ? 'ready_face' : 'ready'), options: o });
        }
        get opening0() { return `${this.quote(this.c.start)}\n\n${this.c.open}`; }
        begin() {
            this.pay('statue');
            if (this.over)
                return;
            this.story.step = 'gather';
            const occ = this.occupied(), stands = this.dice.shuffle(PLACES);
            occ.add(this.k(this.p));
            this.items.forEach(i => occ.add(this.k(i)));
            this.cast.forEach((x, i) => this.appear(x, this.placeIn(stands[i], occ)));
            const text = this.opening0;
            this.ui.log(text, 'clue');
            this.menuStatue(text);
            this.ui.update();
        }
        showClue(item) {
            this.pay('statue');
            if (this.over)
                return;
            const { passage, reading, name } = this.c.clues[item.clue], text = `${this.quote(passage)}\n\n${nm('lu')}: ${reading}`;
            this.readings.push(item.clue);
            this.ui.log(`${name}. ${text}`, 'clue');
            const rule = { boitata: 'lu_lies', onca: 'lu_truth' }[this.tale], warning = rule && this.readings.length === 3 ? `${nm('lu')}: ${this.P(rule)}` : '';
            if (warning)
                this.ui.log(warning, 'hint');
            this.menuStatue(warning ? `${text}\n\n${warning}` : text);
            this.ui.update();
        }
        askWho() {
            this.ui.dialog({ who: 'simoes', text: this.P('accuse_text'), options: [
                    ...this.cast.filter(x => !this.story.cleared.includes(x)).map(x => ({ label: `${nm(x)} · ${this.roleOf(x)}`, fn: () => this.nameOne(x) })),
                    { label: this.P('not_yet'), leave: true, fn: () => this.ui.closeDialog() }
                ] });
        }
        /** Any of the four, to their face, once the three clues are read. */
        accusable(x) { return this.toFace && !this.over && this.readings.length === 3 && !this.story.cleared.includes(x) && this.guestNear(x); }
        accuseFace(x) {
            if (!this.accusable(x))
                return;
            if (x !== this.story.culprit)
                return this.mistake(x, 'wrong_face', text => this.menuGuest(x, text));
            this.story.step = 'done';
            this.guests[x].here = false;
            this.win('named');
        }
        nameOne(x) {
            if (this.over || this.toFace || !this.statueNear || this.readings.length < 3)
                return;
            if (x === this.story.culprit) {
                this.story.step = 'done';
                return this.win('named');
            }
            this.mistake(x, 'wrong', text => this.menuStatue(text));
        }
        /** The first one costs sanity and a sector; the second ends the night. */
        mistake(x, key, then) {
            this.story.tries++;
            this.story.cleared.push(x);
            this.story.last = x;
            if (this.story.tries > 1)
                return this.lose('wrong');
            this.san = Math.max(1, this.san - 25);
            const text = this.P(key, { who: nm(x) }), q = E.QUADS.find(q => !this.isDark(q) && q !== this.quadAt(STATUE));
            this.ui.log(text, 'warn');
            if (q)
                this.blackout(q);
            if (!this.over)
                then(text);
            this.ui.update();
        }
        // --- the four
        menuGuest(x, text, q) {
            const answers = this.story.answers[x] = this.story.answers[x] || {}, asked = this.story.asked = this.story.asked || {}, o = [];
            const say = (label, answer, more) => ({ label, cost: 'topic', ...more, fn: () => {
                    this.pay('topic');
                    if (!this.over)
                        this.menuGuest(x, answer(), label);
                } });
            for (const i of this.readings) {
                if (answers[i] != null)
                    continue;
                const { ask } = this.c.clues[i];
                o.push(say(ask, () => {
                    answers[i] = this.c.people[x].a[i][this.fits(x, i) ? 0 : 1];
                    return answers[i];
                }, { hot: true }));
            }
            // Only the questions that count take time.
            for (const [key, label, answer] of [['about', this.P('about'), this.c.people[x].about], ['who', this.P('who'), this.P('forget')]]) {
                if (asked[x + '.' + key])
                    continue;
                o.push({ label, fn: () => {
                        asked[x + '.' + key] = true;
                        this.menuGuest(x, answer, label);
                    } });
            }
            if (this.accusable(x))
                o.push({ label: this.P('accuse_face'), hot: !this.silent.length, fn: () => this.accuseFace(x) });
            o.push(this.leaving());
            this.ui.dialog({ who: x, q, text: text || this.callOf(x), options: o });
        }
        // --- the regulars, who saw something old lying about
        talk(x) { this.menuNPC(x, null); }
        menuNPC(x, text, q) {
            if (this.over)
                return;
            const told = this.story.told[x], o = [...this.followWitness(x)];
            if (!told && this.hunted.some(i => i.witness === x && !i.found))
                o.push({ label: Localization.t('field.witness_' + x), hot: true, cost: 'question', fn: () => {
                        if (!this.story.told[x])
                            this.pay('question');
                        if (!this.over)
                            this.menuNPC(x, this.witnessed(x), Localization.t('field.witness_' + x));
                    } });
            o.push({ label: Localization.t('game.free_conversation_1377'), cost: 'free', fn: () => this.ui.freeAsk(x) }, this.leaving());
            this.ui.dialog({ who: x, q, text: text || this.opening(x), options: o });
        }
        witnessed(x) {
            const item = this.hunted.find(i => i.witness === x), told = this.story.told[x];
            this.story.told[x] = true;
            if (!item)
                return x === 'guri' ? this.P('guri') : T('case.ground_no');
            if (item.found)
                return this.P('told_found');
            const saw = this.P('ground.' + x, { place: NODES[item.node].locationPhrase });
            this.note(x, saw);
            return told ? this.P('told', { again: saw }) : saw;
        }
        reply(x, q) {
            if (x === 'lu')
                return this.luNextText();
            const topic = topicOf(x, q, '');
            return this.smallTalk(x, topic === 'victim' || !topic ? 'unknown' : topic);
        }
        luGreeting() { return this.lu.trust < 45 ? super.luGreeting() : this.luNextText(); }
        luNextText() {
            const [who] = this.silent, stage = this.benchStage;
            return stage === 'find' && this.witnessHint() || this.P('lu_' + stage + (stage === 'say' && this.toFace ? '_face' : ''), { who: who && nm(who) });
        }
        get benchStage() { return this.story.step === 'sit' ? 'sit' : this.unread.length ? 'show' : this.readings.length < 3 ? 'find' : this.silent.length ? 'ask' : 'say'; }
        get asides() { return Localization.bench.period; }
        /** What the diary holds: the clues with what he answered, and what each of the four said. */
        diary() {
            const { clues, people } = this.c;
            return [
                { title: this.P('d_clues'), lines: this.have.map(({ clue: i }) => [clues[i].name, this.readings.includes(i) ? clues[i].reading : `${clues[i].look} ${this.P('unread')}`]) },
                { title: this.P('d_people'), lines: this.readings.flatMap(i => this.cast.filter(x => this.story.answers[x]?.[i]).map((x, n) => [people[x].name, this.story.answers[x][i], n ? '' : clues[i].ask])) },
                { title: S('d_notes'), lines: this.story.notes.map(n => [nm(n.x), n.text]) },
            ];
        }
        /** Nobody else comes out of the dark on these nights. */
        get darkling() { return undefined; }
        ending(win, why) {
            const { culprit, last } = this.story, { people, end, finish } = this.c;
            return { face: win ? culprit : 'simoes', vision: win && this.toFace ? 'snake' : undefined, title: this.P(win ? 'end_title' : 'lost_title', { who: nm(culprit) }),
                text: win ? [`${nm(culprit)}: ${people[culprit].end}`, fill(end, { lu: nm('lu') }), this.quote(finish)] : [this.P('lost_' + why, { who: last && nm(last) })] };
        }
    }
    const KINDS = { sundial: Sundial, ...Object.fromEntries(Object.keys(PERIOD).map(id => [id, Period])),
        ...[Strange, Campaigns, Walk, Clear].reduce((all, { kinds }) => ({ ...all, ...kinds(Tale, { nm, T, fill, far, topicOf, NPCS, NODES, NODE_IDS, S, LU_TALK }) }), {}) };
    const api = { load: () => load(root), STORIES, CLEAR: Clear.CASES, CAMPAIGNS, SECTIONS, DRAWN, campaignOf, dayOf, feastOf, STROLL, HOURS, DIAL, PERIOD, STRANGE: Strange.NIGHTS, text: S, tale: T, create: (id, ui) => new KINDS[id](ui, id), restore: (id, ui, text) => KINDS[id].load(ui, text) };
    if (node)
        module.exports = api;
    else
        root.Stories = api;
})(typeof window !== 'undefined' ? window : globalThis);
