/* A crime told clearly. One question (who was at the scene at that minute?), one rule (only the killer lies, and
 * only about where they were) and five faces that are either still possible or ruled out, always with the reason.
 * Everything true of a night is in "truth", everything the player knows is in "known", and judge() draws from the
 * second what anybody could draw by hand. In the lesson (the tutorial) that is done for the player, face by face; in a
 * real night the player rules people out, and the game only checks the reason given. The night always closes: see
 * sound() and tests/clear.test.js. */
(function load(root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports;
    const E = node ? require('./engine.js') : root.Engine;
    const Localization = node ? require('./localization.js') : root.Localization;
    const { NPCS, NODES, NODE_IDS } = E;
    const { VOICES, chatOf, namedTargets, topicOf, localApproach, freshOpening } = node ? require('./game.js') : root.GameAPI;
    const Stakeout = node ? require('./stakeout.js') : root.Stakeout;
    /** The crimes of the library, and those whose victim died in the square itself. In the others somebody left a thing of
     *  the victim's there, and the case begins when it is found: nothing on the page says where it is. */
    const CASES = E.CASES.map(c => c.id), HERE = ['medalha', 'receita', 'galeria', 'serenata', 'rima', 'sessao'];
    const SEARCH = 30; // minutes of searching for which the lamps wait
    const MISTAKE = 5; // minutes lost to a reason or a proof that does not hold

    /** Who was where at the minute of the crime, and what each one wears and smells of. */
    function plot(dice, scene) {
        const [killer, p, q, r, t] = dice.shuffle(NPCS), [x, y, z] = dice.shuffle([q, r, t]);
        const [shoe, ...shoes] = dice.shuffle(E.SHOES), [smell, ...smells] = dice.shuffle(E.SMELLS);
        // The footprint leaves three people and the smell three, but only one innocent fits both: their word is needed.
        const truth = { scene, killer, shoe, smell, shoes: {}, smells: {}, where: {}, with: {} };
        for (const n of NPCS) {
            truth.shoes[n] = [killer, p, q].includes(n) ? shoe : dice.pick(shoes);
            truth.smells[n] = [killer, p, r].includes(n) ? smell : dice.pick(smells);
        }
        const groups = dice.pick([[[y], [p, x], [z]], [[y, z], [p, x]], [[y], [p, x, z]]]);
        const places = dice.shuffle(NODE_IDS.filter(n => n !== scene && n !== 'teatro'));
        groups.forEach((group, i) => group.forEach(n => {
            truth.where[n] = places[i];
            truth.with[n] = group.filter(m => m !== n);
        }));
        // The killer claims the place of the first group, alone or in their company. They were there, and know better.
        truth.where[killer] = places[0];
        truth.with[killer] = dice.pick([[], groups[0].slice()]);
        // Two of the innocent have seen the thing on the ground, and say where.
        truth.saw = dice.shuffle([p, q, r, t]).slice(0, 2);
        return truth;
    }
    const nothing = () => ({ shoe: false, smell: false, seen: [], smelt: [], where: [], with: [], saw: [] });
    const everything = () => ({ shoe: true, smell: true, seen: NPCS.slice(), smelt: NPCS.slice(), where: NPCS.slice(), with: NPCS.slice(), saw: NPCS.slice() });
    /** Whom the known facts rule out, in the order in which it can be explained: { who: { why, by } }. */
    function judge(truth, known) {
        const out = {}, says = x => known.with.includes(x) ? truth.with[x] : [];
        for (const x of NPCS) {
            if (known.shoe && known.seen.includes(x) && truth.shoes[x] !== truth.shoe)
                out[x] = { why: 'shoe' };
            else if (known.smell && known.smelt.includes(x) && truth.smells[x] !== truth.smell)
                out[x] = { why: 'smell' };
        }
        for (let more = true; more;) {
            more = false;
            for (const x of NPCS) {
                if (out[x])
                    continue;
                const pal = says(x).find(y => says(y).includes(x)), friend = NPCS.find(y => out[y] && says(y).includes(x));
                if (pal || friend) {
                    out[x] = pal ? { why: 'pair', by: pal } : { why: 'friend', by: friend };
                    more = true;
                }
            }
        }
        return out;
    }
    /** Whether what y says cannot be true together with what x says of themselves. */
    const denies = (truth, x, y) => x !== y && truth.where[x] === truth.where[y] && !truth.with[y].includes(x);
    /** The two cannot both be telling the truth. */
    const conflict = (truth, x, y) => denies(truth, x, y) || denies(truth, y, x);
    const heard = (known, x) => known.where.includes(x) && known.with.includes(x);
    /** Pairs that cannot both be telling the truth, as far as the player has heard them. */
    function clashes(truth, known) {
        const all = [];
        NPCS.forEach((x, i) => NPCS.slice(i + 1).forEach(y => {
            if (heard(known, x) && heard(known, y) && conflict(truth, x, y))
                all.push([x, y]);
        }));
        return all;
    }
    /** Whether a night closes: four people ruled out for a reason, and the killer caught by somebody beyond suspicion. */
    function sound(truth) {
        const out = judge(truth, everything());
        return !out[truth.killer] && NPCS.every(x => x === truth.killer || out[x]) && NPCS.some(y => out[y] && denies(truth, truth.killer, y));
    }

    function kinds(Tale, { nm, T, fill, NPCS: PEOPLE }) {
        const Game = Object.getPrototypeOf(Tale.prototype); // what the tales leave out and a crime still has
        const TEXT = T('clear.text'), VOICE = T('clear.voice'), NAME = T('clear.names'), CITED = T('clear.cited');
        const cap = s => s.replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase()), low = s => s[0].toLowerCase() + s.slice(1);
        const who = x => NAME[x], at = n => NODES[n].locationPhrase;
        const list = xs => xs.length < 2 ? xs.map(who).join('') : xs.slice(0, -1).map(who).join(', ') + TEXT.and + who(xs.at(-1));

        class Clear extends Tale {
            constructor(ui, id = CASES[0]) { super(ui); this.tale = id; }
            X(key, values) { return cap(fill(TEXT[key], { me: nm('me'), lu: nm('lu'), ...this.common, ...values })); }
            get common() {
                const { truth } = this.story;
                return { victim: this.w.scenario.victim, time: this.w.time, place: at(truth.scene), shoe: truth.shoe, smell: truth.smell, object: this.w.object };
            }
            get here() { return HERE.includes(this.tale); }
            get searching() { return this.story.step === 'search'; }
            /** Something in the square says where the thing lies: who has seen it, among those already asked. */
            get told() { return this.truth.saw.filter(x => this.known.saw.includes(x)); }
            get witnesses() { return this.near(this.truth.saw); }
            near(all) { return all.slice().sort((a, b) => this.steps(this.ent[a]) - this.steps(this.ent[b])); }
            /** A free cell of the place, off its middle. */
            spot() {
                const { zone: [x0, y0, x1, y1], c: [cx, cy] } = NODES[this.truth.scene], cells = [], taken = this.occupied();
                for (let y = y0; y <= y1; y++)
                    for (let x = x0; x <= x1; x++)
                        if (E.walkable(x, y) && (x !== cx || y !== cy) && !taken.has(x + ',' + y))
                            cells.push({ x, y, d: Math.hypot(x - cx, y - cy) });
                const { x, y } = cells.sort((a, b) => a.d - b.d)[this.w.seed % Math.min(4, cells.length)] || { x: cx, y: cy };
                return { x, y };
            }
            text(key) { return key === 'title' ? this.w.scenario.title : key === 'context' ? this.w.scenario.context : key === 'open' ? `${this.X(this.here ? 'open' : 'open_out')} ${this.X('rule')}` : this.X(key === 'open_hint' ? 'method' : key); }
            /** The pin on the map: not before it is known. */
            get landmark() { if (this.searching) return null; const n = this.story.truth.scene; return { x: NODES[n].c[0], y: NODES[n].c[1], name: NODES[n].name }; }
            get truth() { return this.story.truth; }
            get known() { return this.story.known; }
            /** Whom nobody has to think about any more: drawn by the game in the lesson, by the player otherwise. */
            get out() {
                const { story } = this, out = story.lesson ? judge(story.truth, story.known) : { ...story.ruled };
                for (const x of story.wrong)
                    out[x] = out[x] || { why: 'wrong' };
                return out;
            }
            get possible() { const { out } = this; return PEOPLE.filter(x => !out[x]); }
            get progress() { return { label: this.X('hud'), text: `${this.possible.length}/5` }; }
            get hunted() { return []; }
            get have() { return []; }
            start(seed) {
                const scenario = E.CASES.find(c => c.id === this.tale);
                const w = Object.assign(E.generate(seed >>> 0, { scenario }), { mode: 'mvp' });
                const truth = plot(E.RNG((w.seed ^ 0xC1EA) >>> 0), w.S);
                w.A = truth.killer;
                this.initWorld(w, 'mvp');
                this.found = { obj: !this.here, peg: true, frg: true, odr: true };
                this.guests = {};
                this.story = { id: this.tale, step: this.here ? 'scene' : 'search', notes: [], facts: [], tries: 0, wrong: [], ruled: {}, lesson: false, truth, known: nothing() };
                this.items = this.here ? [] : [{ id: 'evidence', kind: 'evidence', found: false, node: truth.scene, ...this.spot() }];
                return w;
            }
            /** The first night: clear weather, lamps that last, and the reasoning shown. The page tells the steps. */
            guide() {
                Game.guide.call(this); // a tale has no lesson of its own
                this.items = this.items.filter(i => i.kind !== 'paper');
                Object.assign(this, { guests: {}, company: [], torn: null });
                this.story.lesson = true;
            }
            /** Whoever is still to be heard, the nearest first; but before them those somebody has just named. */
            unheard() {
                const all = this.near(PEOPLE.filter(x => !heard(this.known, x)));
                return [...all.filter(x => this.citer(x)), ...all.filter(x => !this.citer(x))];
            }
            /** Who says they were with somebody, as the player last heard it. */
            citer(x) { return this.known.with.findLast(y => heard(this.known, y) && this.truth.with[y].includes(x)); }
            /** Told that somebody has named them, people have something to say to it before they answer. It proves nothing. */
            retort(kind, x) {
                const by = this.citer(x);
                return by && kind !== 'saw' ? CITED[x][by][kind === 'where' ? 'named' : this.truth.with[x].includes(by) ? 'yes' : 'no'] + ' ' : '';
            }
            get unsmelt() { return this.near(this.possible.filter(x => !this.known.smelt.includes(x))); }
            // The lamps wait for whoever is stuck, but not for the minutes lost to a mistake: those are lost.
            // The night proper begins when there is something to go by.
            pace(dt) {
                if (this.searching && (this.sought || 0) < SEARCH) {
                    this.sought = (this.sought || 0) + dt;
                    for (const q of E.QUADS)
                        if (!this.dark[q])
                            this.w.blackout[q] += dt;
                }
                else if (!this.strict)
                    super.pace(dt);
            }
            mistake() {
                this.strict = true;
                this.advance(MISTAKE);
                this.strict = false;
            }
            // --- the life of the square: who knew the victim, who is passing by, the papers, the finds and the dead.
            // None of it is needed, none of it rules anybody out, and the lesson does without.
            dress(dice) { if (!this.guided) Game.dress.call(this, dice); }
            gather(...args) { if (this.guided) this.company = []; else super.gather(...args); }
            ghostLines(x) { return Game.ghostLines.call(this, x); }
            arrival(x) { return this.X('came_later', { who: nm(x) }); }
            get noted() { return this.cards.length + this.story.facts.length; }
            read(item) {
                super.read(item);
                if (this.searching)
                    this.ui.log(this.X('not_it'), 'hint');
            }
            /** What the visitors go by when they are asked for advice. */
            nextMove() {
                const { known } = this, silent = this.unheard();
                if (this.searching) return { kind: 'find' };
                if (!known.shoe) return { kind: 'scene' };
                if (!known.smell) return { kind: 'sniff_scene' };
                if (silent.length) return { kind: silent.length > 1 ? 'people' : 'person', who: silent[0], n: silent.length };
                return this.possible.length > 1 && this.unsmelt.length ? { kind: 'sniff', who: this.unsmelt[0] } : { kind: 'tale' };
            }
            get counselKind() { return this.en < 15 ? 'energy' : Math.min(this.san, this.hp) < 35 ? 'rest' : this.nextMove().kind; }
            nearbyPair() { return this.story.lesson ? null : super.nearbyPair(); }
            /** Overheard: small talk, and then one of the two mentions something the player has not asked them yet. */
            async listenAmbient() {
                const e = this.nearbyPair();
                if (!e)
                    return;
                await super.listenAmbient();
                if (this.over)
                    return;
                const { known, truth } = this, kinds = this.searching ? ['saw'] : ['where', 'with'];
                for (const kind of kinds) {
                    const x = e.pair.find(x => PEOPLE.includes(x) && !known[kind].includes(x) && (kind !== 'saw' || truth.saw.includes(x)) && (kind !== 'with' || known.where.includes(x)));
                    if (!x)
                        continue;
                    const line = this.answer(kind, x);
                    if (this.overhead && this.visible(x))
                        this.say(x, line);
                    const learn = this.learn(kind, x);
                    this.ui.log(this.X('overheard', { who: who(x), says: kind === 'saw' ? this.X('says_saw') : low(this.says(x)) }), 'clue');
                    this.note(x, line);
                    if (!this.overhead)
                        this.show(`${nm(x)}: ${line}`, learn);
                    return this.ui.update();
                }
            }
            /** Asks the model, if there is one, and gives the written answer otherwise; null when the moment has passed. */
            async consult(x, intent, payload, fallback, q) {
                if (!this.voice)
                    return fallback;
                const revision = ++this.dialogRevision;
                this.busy = true;
                this.ui.dialog({ who: x, q, text: null, options: [], freePending: true });
                const reply = await Promise.race([Promise.resolve().then(() => this.voice(x, intent, payload, fallback)).catch(() => fallback),
                    new Promise(resolve => { this.skipFree = () => resolve(fallback); })]);
                if (this.over || revision !== this.dialogRevision)
                    return null;
                this.skipFree = null;
                this.busy = false;
                return reply || fallback;
            }
            /** Two regulars talking: the model may write the lines, but no fact goes into them. */
            async overhear(pair) {
                const lines = chatOf(pair, this.ambientHeard.size);
                if (!this.voice)
                    return lines;
                const reply = await Promise.resolve().then(() => this.voice(null, 'ambient', { pair, claims: [], lit: this.litCount(), relations: [] }, { lines })).catch(() => null);
                return reply?.lines?.length === 2 ? reply.lines : lines;
            }
            /** Which of the questions of the case is asked in free words, if any. */
            asksFact(x, q) {
                const z = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
                const place = /\b(onde|where)\b.*\b(estava|estavas|tava|tavas|andava|were|was)\b|\balibi\b/.test(z);
                const seen = /\b(viu|viste|vistes|achou|encontrou|reparou|see|seen|saw|notice|noticed|found)\b/.test(z);
                const company = /\b(com quem|quem estava|quem tava|sozinh[oa]|with whom|who was|who were you with|alone)\b/.test(z);
                if (this.searching)
                    return place || seen ? 'saw' : null;
                if (!place && !company && !(seen && namedTargets(q, x).length))
                    return null;
                return this.known.where.includes(x) && !(place && !namedTargets(q, x).length) ? 'with' : 'where';
            }
            /** Anything can be said to anybody. A question of the case gets the answer its button gives; the rest is talk. */
            async askFree(x, q) {
                q = String(q || '').trim().slice(0, 300);
                if (this.over || this.busy || !q || !PEOPLE.includes(x) || !this.adjacentAll().includes(x))
                    return;
                this.pay('free');
                if (this.over)
                    return;
                this.ui.log(`${nm('me')}: ${q}`, 'me');
                const kind = this.asksFact(x, q);
                if (kind) {
                    const line = this.retort(kind, x) + this.answer(kind, x);
                    this.note(x, line);
                    this.social.remember(x, q, line);
                    this.ui.log(`${nm(x)}: ${line}`, 'npc');
                    return this.menuNPC(x, line, q, this.learn(kind, x));
                }
                const approach = localApproach(q), rough = ['pressure', 'hostility'].includes(approach);
                const written = { speech: this.smallTalk(x, !rough && topicOf(x, q, this.w.scenario.victim) || 'unknown'), approach, ids: [] };
                const reply = await this.consult(x, 'free', { q, claims: [], testimony: 'none', tie: this.tie[x], social: this.social.context(x), strategy: this.strategy.context(x, q), scenario: this.w.scenario }, written, q);
                if (!reply)
                    return;
                const line = reply === written ? written.speech : freshOpening(String(reply.speech || written.speech), this.social.states[x].memory);
                this.social.apply(x, q, reply.approach || approach, this.litCount(), this.rapport());
                this.social.remember(x, q, line);
                this.ui.log(`${nm(x)}: ${line}`, 'npc');
                this.menuNPC(x, line, q);
            }
            /** What the regulars have to say besides the case: the victim, themselves and each other. */
            menuMore(x) {
                if (this.over || this.busy || !this.adjacentAll().includes(x))
                    return;
                const asked = this.asked[x] || (this.asked[x] = {}), o = [], echo = this.echoOf(x);
                if (!asked.victim)
                    o.push({ label: this.qtext(x, 'victim'), cost: 'victim', fn: () => this.askVictim(x) });
                if (echo)
                    o.push({ label: echo.ask, cost: 'topic', fn: () => this.hearEcho(x) });
                // Somebody who was treated well by the guest's account, or shown the paper, tells a secret of their own.
                if (!this.dealt[x] && (this.interview === 'trust' || asked.paper)) {
                    const label = Localization.t('field.trust_' + x);
                    o.push({ label, cost: 'topic', fn: () => {
                        this.pay('topic');
                        if (!this.over)
                            this.menuNPC(x, this.confession(x, label), label);
                    } });
                }
                if (this.opinionTargets(x).length)
                    o.push({ label: Localization.t('game.hear_impressions_of_others_1_min_1371'), fn: () => this.menuOpinions(x) });
                if (!asked.banter)
                    o.push({ label: VOICES[x].topic, cost: 'topic', fn: () => this.askBanter(x) });
                o.push({ label: Localization.t('game.back_1383'), leave: true, fn: () => this.menuNPC(x) });
                this.ui.dialog({ who: x, text: Localization.t('game.more_subjects_with') + nm(x) + '.', options: o });
            }
            /** The papers of the case, shown to whoever knows something about them. */
            papersFor(x) {
                const o = [], lead = this.paperLead;
                if (this.mended && this.torn.x === x && !this.torn.shown)
                    o.push({ label: T('case.show'), cost: 'trade', fn: () => this.showNote(x) });
                if (lead?.who === x)
                    o.push({ label: lead.ask, cost: 'topic', fn: () => this.askPaper(lead) });
                return o;
            }
            // --- the companion walks along, all night: no errands of her own, and never in the way
            get escort() { return true; }
            /** Her worries are hers: they come up now and then, and before the case when he turns to her. */
            luHail() { if (!this.guided) Game.luHail.call(this); }
            luOpening() { return this.guided ? this.luGreeting() : Game.luOpening.call(this); }
            async luDiscuss(q) {
                q = String(q || '').trim().slice(0, 300);
                if (!this.luNear() || !q)
                    return;
                this.pay('free');
                if (this.over)
                    return;
                const topic = namedTargets(q, 'lu').length ? null : topicOf('lu', q, this.w.scenario.victim), next = this.luNextText();
                const written = topic ? { speech: this.smallTalk('lu', topic), plans: [] } : { speech: '', plans: ['next'] };
                const notes = [...this.traces(), ...this.faces().map(f => `${f.name}: ${f.says}`)].map((text, i) => ({ n: i + 1, text }));
                const reply = await this.consult('lu', 'lu', { q, plans: [{ id: 'next', text: next, refs: [] }], notes, memory: this.lu.memory.slice(-5), trust: this.lu.trust, lit: this.litCount() }, written, q);
                if (reply)
                    this.luSay(q, [reply.speech, reply.plans?.includes('next') && next].filter(Boolean).join('\n\n'));
            }
            luStroll() {
                if (this.apart > 2) {
                    this.luArrive();
                    this.ui.update();
                }
            }
            get apart() { return Math.max(Math.abs(this.ent.lu.x - this.p.x), Math.abs(this.ent.lu.y - this.p.y)); }
            move(dx, dy) {
                const { p, dog } = this, lu = this.ent.lu;
                if (!this.over && !this.busy && lu.x === p.x + dx && lu.y === p.y + dy)
                    this.ent.lu = { ...p };
                super.move(dx, dy);
                // Two cells behind, where the dog has just been.
                if (this.apart > 2 && E.walkable(dog.x, dog.y) && this.k(dog) !== this.k(this.p) && !this.occupied().has(this.k(dog)))
                    this.ent.lu = { ...dog };
            }
            // --- what is learned
            /** What somebody answers, in their own voice. */
            answer(kind, x) {
                const { truth } = this, pals = truth.with[x], voice = VOICE[x];
                return cap(fill(kind === 'saw' ? voice[truth.saw.includes(x) ? 'saw' : 'none'] : kind === 'where' ? voice.where : pals.length ? voice[pals.length > 1 ? 'pals' : 'pal'] : voice.alone,
                    { place: at(kind === 'saw' ? truth.scene : truth.where[x]), object: this.w.object, who: list(pals) }));
            }
            /** What does not fit so far, in words. */
            get clashed() { return clashes(this.truth, this.known).map(p => this.clashText(p)); }
            /** Whether two people cannot both be telling the truth. */
            conflicts(x, y) { return conflict(this.truth, x, y); }
            /** Marks a fact as known and says what it changes, or nothing. */
            learn(kind, x) {
                const { known } = this, before = this.out, old = this.clashed;
                if (x ? known[kind].includes(x) : known[kind])
                    return '';
                if (x) known[kind].push(x); else known[kind] = true;
                this.story.facts.push(x ? kind + '.' + x : kind);
                const { out } = this, fresh = PEOPLE.filter(y => out[y] && !before[y]), lines = [];
                // People who confirm each other are ruled out together, in one line.
                const pairs = fresh.filter(y => out[y].why === 'pair'), together = pairs.length > 1 ? pairs : [];
                if (together.length)
                    lines.push(this.X('now_pair', { who: list(together), at: at(this.truth.where[together[0]]) }));
                lines.push(...fresh.filter(y => !together.includes(y)).map(y => this.X('now_out', { why: this.reason(y, out) })));
                lines.push(...this.clashed.filter(t => !old.includes(t)));
                if (this.story.lesson && !fresh.length && x && !out[x] && (kind === 'seen' && known.shoe || kind === 'smelt' && known.smell))
                    lines.push(this.X(kind === 'seen' ? 'same_shoe' : 'same_smell', { who: who(x) }));
                if (fresh.length)
                    lines.push(this.X(this.possible.length > 1 ? 'left' : 'left_one', { who: list(this.possible) }));
                lines.forEach(t => this.ui.log(t, 'clue'));
                return lines.join('\n');
            }
            reason(x, out = this.out) {
                const { why, by } = out[x];
                return this.X('why_' + why, { who: who(x), by: by && who(by), at: at(this.truth.where[x]), shoe_own: this.truth.shoes[x], smell_own: this.truth.smells[x] });
            }
            clashText([x, y]) {
                const { truth } = this, claims = truth.with[x].includes(y) ? [x, y] : truth.with[y].includes(x) ? [y, x] : null;
                return claims ? this.X('clash_with', { who: who(claims[0]), by: who(claims[1]) }) : this.X('clash', { who: who(x), by: who(y), at: at(truth.where[x]) });
            }
            /** What somebody has said of that minute, in one line. */
            says(x) {
                const { truth, known } = this, pals = truth.with[x];
                if (!known.where.includes(x))
                    return this.X('silent');
                return this.X(!known.with.includes(x) ? 'says_where' : pals.length ? 'says_with' : 'says_alone', { at: at(truth.where[x]), by: list(pals) });
            }
            /** The five faces: what the page draws in the corner and in the diary. */
            faces() {
                const { out, known, truth } = this;
                return PEOPLE.map(x => ({ who: x, name: nm(x), out: !!out[x], state: this.X(out[x] ? 'is_out' : 'is_possible'), why: out[x] ? this.reason(x, out) : '', says: this.says(x),
                    marks: [known.seen.includes(x) && this.X('wears', { shoe_own: truth.shoes[x] }), known.smelt.includes(x) && this.X('smells', { smell_own: truth.smells[x] })].filter(Boolean),
                    rule: !out[x] && !this.story.lesson, accuse: !out[x] && !this.story.wrong.includes(x) ? () => this.accuse(x) : null }));
            }
            /** What is known that might rule somebody out, side by side and without a verdict. */
            reasons(x) {
                const { known, truth } = this, own = { who: who(x), shoe_own: truth.shoes[x], smell_own: truth.smells[x] };
                return [known.shoe && known.seen.includes(x) && { id: 'shoe', text: this.X('fact_shoe', own) },
                    known.smell && known.smelt.includes(x) && { id: 'smell', text: this.X('fact_smell', own) },
                    ...PEOPLE.filter(y => y !== x && heard(known, y)).map(y => ({ id: y, text: this.X('fact_word', { by: who(y), says: low(this.says(y)) }) }))].filter(Boolean);
            }
            /** Whether a reason holds: { why, by } when it does, { no } with the name of the explanation when it does not. */
            weigh(x, id) {
                const { known, truth, out } = this;
                if (id === 'shoe' || id === 'smell')
                    return truth[id + 's'][x] !== truth[id] ? { why: id } : { no: id };
                if (!truth.with[id].includes(x))
                    return { no: 'word' };
                if (out[id])
                    return { why: 'friend', by: id };
                if (!known.with.includes(x))
                    return { no: 'trust' };
                return truth.with[x].includes(id) ? { why: 'pair', by: id } : { no: 'match' };
            }
            /** The player rules somebody out, for a reason: { ok, text }. A wrong one is explained and costs minutes. */
            rule(x, id) {
                if (this.over || this.busy || this.story.lesson || this.out[x] || !this.reasons(x).some(r => r.id === id))
                    return null;
                const { no, ...found } = this.weigh(x, id);
                if (no) {
                    const text = this.X('no_' + no, { who: who(x), by: PEOPLE.includes(id) ? who(id) : '' }) + ' ' + this.X('lost_minutes', { n: MISTAKE });
                    this.ui.log(text, 'hint');
                    this.mistake();
                    return { ok: false, text };
                }
                this.story.ruled[x] = found;
                const text = this.X('now_out', { why: this.reason(x) }) + (this.possible.length === 1 ? ' ' + this.X('left_one', { who: list(this.possible) }) : '');
                this.ui.log(text, 'clue');
                this.ui.update();
                return { ok: true, text };
            }
            get question() { return this.X(this.searching ? 'question_search' : 'question'); }
            traces() {
                const { known } = this;
                return [known.shoe && this.X('trace_shoe'), known.smell && this.X('trace_smell')].filter(Boolean);
            }
            // --- the scene and the dog
            // A lamp that is out makes it dearer and never impossible: the trace is what the rest of the night hangs on.
            get examineKind() { return this.node && this.isDark(NODES[this.node].q) ? 'dark' : 'examine'; }
            examine(n) {
                const dark = this.isDark(NODES[n].q), nothing = n !== this.truth.scene || this.known.shoe;
                if (nothing && !dark)
                    return super.examine(n);
                this.pay(dark ? 'dark' : 'examine');
                if (this.over)
                    return;
                if (dark)
                    this.ui.log(this.X(nothing ? 'dark_nothing' : 'dark_look'), 'dim');
                if (nothing)
                    return this.ui.update();
                if (this.searching)
                    return this.unearth();
                this.found.obj = true;
                this.learn('shoe');
                this.story.step = 'gather';
                this.show(this.X(this.here ? 'scene' : 'scene_out'), this.learnt(this.known.seen));
            }
            take(item) { return item.id === 'evidence' ? this.unearth() : super.take(item); }
            /** The thing of the victim's is found: from here on there is a place and a question. */
            unearth() {
                this.items.find(i => i.id === 'evidence').found = true;
                this.story.step = 'scene';
                this.show(this.X('found_it'));
            }
            /** After a trace is found, what it says of the people already met. */
            learnt(met) { return this.story.lesson && met.length ? this.X(this.possible.length > 1 ? 'left' : 'left_one', { who: list(this.possible) }) : ''; }
            /** Something found, told by the companion: the reading of it goes below. */
            show(text, learn = '') {
                this.ui.log(text, 'clue');
                this.ui.dialog({ who: 'lu', text, learn, options: [{ label: Localization.t('game.continue_1675'), leave: true, hot: true, fn: () => this.ui.closeDialog() }] });
                this.ui.update();
            }
            sniff(target) {
                if (this.over || this.busy)
                    return;
                if (!this.affords('sniff'))
                    return super.sniff('ground');
                const { known } = this, here = this.node === this.truth.scene && known.shoe && !known.smell;
                const near = this.adjacentAll().filter(x => PEOPLE.includes(x) && !known.smelt.includes(x));
                if (!target && here && near.length || !target && near.length > 1)
                    return this.ui.dialog({ who: null, text: this.X('sniff_whom'), options: [...(here ? [{ label: this.X('sniff_ground'), cost: 'sniff', hot: true, fn: () => this.sniff('ground') }] : []),
                        ...near.map(x => ({ label: nm(x), cost: 'sniff', fn: () => this.sniff(x) })), this.leaving()] });
                const x = target || (here ? 'ground' : near[0]);
                if (!x)
                    return this.ui.log(this.X(known.smell ? 'sniff_none' : this.node === this.truth.scene && !this.searching ? 'sniff_first' : 'sniff_go'), 'hint');
                this.pay('sniff');
                if (this.over)
                    return;
                if (x === 'ground') {
                    this.learn('smell');
                    return this.show(this.X('scent'), this.learnt(known.smelt));
                }
                const learn = this.learn('smelt', x);
                this.show(this.X('smells_of', { who: who(x), smell_own: this.truth.smells[x] }), learn);
            }
            // --- the five
            talk(x) { this.menuNPC(x, null); }
            menuNPC(x, text, q, learn = '') {
                if (this.over)
                    return;
                const { known, truth } = this, o = [], voice = VOICE[x];
                this.asked[x] = this.asked[x] || {};
                if (!known.seen.includes(x)) {
                    const shoes = this.learn('seen', x);
                    learn = [learn, this.X('you_see', { who: who(x), shoe_own: truth.shoes[x] }), shoes].filter(Boolean).join('\n');
                }
                const by = this.citer(x), asking = kind => cap(fill(voice['ask_' + kind + (by && kind !== 'saw' ? '_cited' : '')], { time: this.w.time, by: by && who(by) }));
                const ask = kind => ({ label: asking(kind), cost: 'topic', hot: true, fn: () => {
                    this.pay('topic');
                    if (this.over)
                        return;
                    const line = this.retort(kind, x) + this.answer(kind, x);
                    this.note(x, line);
                    this.ui.log(`${nm(x)}: ${line}`, 'npc');
                    this.menuNPC(x, line, asking(kind), this.learn(kind, x));
                } });
                if (this.searching) {
                    if (!known.saw.includes(x))
                        o.push(ask('saw'));
                }
                else if (!known.where.includes(x))
                    o.push(ask('where'));
                else if (!known.with.includes(x))
                    o.push(ask('with'));
                else if (!this.out[x] && !this.story.wrong.includes(x))
                    o.push({ label: this.X('accuse', { who: who(x) }), fn: () => this.accuse(x) });
                o.push(...this.extras(x));
                if (!this.guided)
                    o.push(...this.papersFor(x), { label: Localization.t('game.free_conversation_1377'), cost: 'free', fn: () => this.ui.freeAsk(x) },
                        { label: Localization.t('game.more_subjects'), fn: () => this.menuMore(x) });
                o.push(this.leaving());
                this.ui.dialog({ who: x, q, learn, text: text || (this.searching && known.saw.includes(x) ? this.answer('saw', x) : heard(known, x) ? this.X('nothing_more', { who: who(x) }) + ' ' + this.says(x) : this.opening(x)), options: o });
            }
            reply(x, q) { return x === 'lu' ? this.luNextText() : this.smallTalk(x, 'unknown'); }
            // --- the accusation is an explanation: who, and whose word breaks the alibi
            accuse(x) {
                if (this.over || this.busy)
                    return;
                const { known } = this;
                if (!heard(known, x))
                    return this.ui.dialog({ who: 'lu', text: this.X('accuse_early', { who: who(x) }), options: [this.leaving()] });
                const others = PEOPLE.filter(y => y !== x && heard(known, y));
                this.ui.dialog({ who: x, text: `${this.says(x)}\n\n${this.X('accuse_how', { who: who(x) })}`, options: [
                    ...others.map(y => ({ label: `${nm(y)}: ${this.says(y)}`, fn: () => this.prove(x, y) })),
                    { label: this.X('accuse_no'), leave: true, fn: () => this.ui.closeDialog() }] });
            }
            prove(x, y) {
                const { truth, story } = this;
                if (this.over || story.wrong.includes(x) || !heard(this.known, x) || !heard(this.known, y))
                    return;
                story.last = x;
                if (!this.conflicts(x, y)) {
                    this.mistake();
                    return this.over || this.show(this.X('prove_no', { who: who(x), by: who(y) }) + ' ' + this.X('lost_minutes', { n: MISTAKE }));
                }
                if (x === truth.killer) {
                    story.step = 'done';
                    story.proof = y;
                    return this.win('named');
                }
                story.tries++;
                story.wrong.push(x);
                if (story.tries > 1)
                    return this.lose('wrong');
                this.san = Math.max(1, this.san - 20);
                const text = this.X('prove_wrong', { who: who(x), by: who(y) });
                this.accelerate();
                if (!this.over)
                    this.show(text);
            }
            // --- where things stand, said by the goal, by the companion and by the old man on the bench
            get goal() { return this.nextLead(); }
            nextLead() { const { text, at } = this.plan(); return text + this.bearing(at); }
            aims() { return this.plan().acts || []; }
            /** The next step: its words, where it is done, and the actions that do it, if he is at the right place. */
            plan() {
                const { story, known, truth, possible } = this, there = this.node === truth.scene;
                const beside = all => all.filter(x => this.adjacentAll().includes(x));
                if (story.step === 'done')
                    return { text: '' };
                if (this.searching) {
                    const thing = this.itemNear?.id === 'evidence' ? ['pick'] : [];
                    if (this.told.length)
                        return { stage: 'search', text: this.X('do_look', { who: who(this.told[0]) }), acts: [...thing, ...(there ? ['examine'] : [])] };
                    return { stage: 'search', text: this.X('do_search'), acts: [...thing, ...beside(this.near(PEOPLE.filter(x => !known.saw.includes(x)))), 'examine'] };
                }
                if (!known.shoe)
                    return { stage: 'scene', text: this.X(this.here ? 'do_scene' : 'do_scene_out'), at: this.landmark, acts: there ? ['examine'] : [] };
                if (!known.smell)
                    return { stage: 'sniff_scene', text: this.X('do_scent'), at: this.landmark, acts: there ? ['sniff:ground'] : [] };
                // Once, so that nobody waits for the game to do it.
                if (!story.lesson && possible.length === 5 && PEOPLE.some(x => this.reasons(x).some(r => !this.weigh(x, r.id).no)))
                    return { stage: 'first', text: this.X('do_first') };
                const silent = this.unheard(), smell = beside(this.unsmelt).map(x => 'sniff:' + x);
                if (silent.length)
                    return { stage: silent.length > 1 ? 'people' : 'person', text: this.X(this.citer(silent[0]) ? 'do_cited' : 'do_ask', { who: who(silent[0]), by: who(this.citer(silent[0])) }), at: this.ent[silent[0]], acts: beside(silent) };
                if (!story.lesson && possible.length > 1)
                    return { stage: 'rule', text: this.X('do_rule'), acts: smell };
                if (possible.length > 1 && this.unsmelt.length)
                    return { stage: 'sniff', text: this.X('do_smell', { who: who(this.unsmelt[0]) }), at: this.ent[this.unsmelt[0]], acts: smell };
                return { stage: 'confront', text: this.X('do_accuse'), acts: possible.length === 1 ? beside(possible) : [] };
            }
            luNextText() { return this.searching ? this.nextLead() : [this.question, ...this.traces(), this.X(this.possible.length > 1 ? 'left' : 'left_one', { who: list(this.possible) }), ...this.clashed, this.nextLead()].join('\n'); }
            luGreeting() { return this.nextLead(); }
            get asides() { return Localization.bench.crime; }
            get benchStage() { return this.plan().stage; }
            benchSays() { return super.benchSays().length ? super.benchSays() : this.benchUsual(this.benchStage) || []; }
            diary() { return []; }
            /** Won or lost, the end tells how it could be known. */
            explain() {
                const { truth } = this, k = truth.killer, out = judge(truth, everything()), pals = truth.with[k];
                const by = PEOPLE.find(y => y === this.story.proof && denies(truth, k, y)) || PEOPLE.find(y => out[y] && denies(truth, k, y));
                return [this.X('end_how'), '1. ' + this.X('end_said', { who: who(k), says: low(this.X(pals.length ? 'says_with' : 'says_alone', { at: at(truth.where[k]), by: list(pals) })) }),
                    '2. ' + this.X('end_denied', { by: who(by), at: at(truth.where[by]), who: who(k) }),
                    '3. ' + this.X('end_trust', { by: who(by), why: this.reason(by, out) }), '', this.X('end_others'),
                    ...PEOPLE.filter(x => x !== k && x !== by).map(x => '• ' + this.reason(x, out))].join('\n');
            }
            ending(win, why) {
                const k = this.truth.killer, last = this.story.last, guest = E.CAST[this.tale]?.[0], met = !!this.guests[guest] && ['trust', 'press'].includes(this.interview);
                return { face: k, title: this.X(win ? 'win_title' : 'lost_title', { who: who(k) }),
                    text: [this.X(win ? 'win' : 'lost_' + why, { who: last && who(last) }),
                        win ? this.X('motive', { who: who(k), motive: E.motiveFor(this.w).replace(/[.\s]*$/, '') }) : this.X('lost_was', { who: who(k) }),
                        win && Localization.t('ui.end_fate_' + k), met && fill(Localization.t(this.interview === 'trust' ? 'field.confident' : 'field.cold'), { who: nm(guest) }),
                        this.explain()].filter(Boolean), lines: true,
                    // How the guest was treated is remembered on another night.
                    met: met ? { who: guest, how: this.interview } : null,
                    secrets: PEOPLE.filter(x => x !== k && this.w.secret[x]).map(x => ({ who: x, secret: this.w.secret[x] })) };
            }
        }
        const Night = Stakeout.night(Clear, { fill, who, list, cap });
        return Object.fromEntries(CASES.map(id => [id, id === Stakeout.ID ? Night : Clear]));
    }
    const api = { load: () => load(root), CASES, HERE, kinds, plot, judge, denies, conflict, clashes, sound, nothing, everything };
    if (node)
        module.exports = api;
    else
        root.Clear = api;
})(typeof window !== 'undefined' ? window : globalThis);
